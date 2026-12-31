/* global OBRollup */
/* OnlyBANS: reads the worksheet's Marks card tiles and summary data into plain rows for OBRollup. */
(function (root) {
  'use strict';

  const R = root.OBRollup;
  // The Marks card tiles declared in the .trex, by id. Tableau allows four. A target can come from a field on the
  // built-in Tooltip tile, picked in Format, so it doesn't need a tile of its own.
  const TILES = ['value', 'divide', 'date', 'period'];
  const PAGE_ROWS = 10000;

  // Which field sits on each tile: { value: { name, id }, ..., tooltip: [{ name, id }], detail: [{ name, id }] }.
  // Missing tiles are left out.
  async function tileFields(ws) {
    const out = { tooltip: [], detail: [] };
    try {
      const spec = await ws.getVisualSpecificationAsync();
      const i = spec.activeMarksSpecificationIndex;
      const ms = spec.marksSpecifications && spec.marksSpecifications[i >= 0 ? i : 0];
      for (const e of (ms && ms.encodings) || []) {
        if (!e.field) continue;
        if (TILES.indexOf(e.id) >= 0 && !out[e.id]) out[e.id] = { name: e.field.name, id: e.field.id };
        else if (e.id === 'tooltip') out.tooltip.push({ name: e.field.name, id: e.field.id });
        else if (e.id === 'detail') out.detail.push({ name: e.field.name, id: e.field.id });
      }
    } catch (e) { /* older Tableau: no tiles */ }
    return out;
  }

  async function openReader(ws) {
    const base = { ignoreSelection: true, includeDataValuesOption: 'all-values' };
    try { return await ws.getSummaryDataReaderAsync(PAGE_ROWS, Object.assign({ applyWorksheetFormatting: true }, base)); } catch (e) { /* older Tableau */ }
    return ws.getSummaryDataReaderAsync(PAGE_ROWS, base);
  }

  async function readTable(ws) {
    const reader = await openReader(ws);
    let columns = null;
    const data = [];
    try {
      for (let p = 0; p < reader.pageCount; p++) {
        const page = await reader.getPageAsync(p);
        if (!columns) columns = page.columns;
        for (const r of page.data) data.push(r);
      }
    } finally {
      try { await reader.releaseAsync(); } catch (e) { /* already released */ }
    }
    if (!columns) {
      try { const r = await ws.getSummaryColumnsInfoAsync(); columns = Array.isArray(r) ? r : (r && r.columns) || []; } catch (e) { columns = []; }
    }
    return { columns, data };
  }

  // The summary-data column for a tile's field: the one with its exact id; failing that, the only column with its name.
  // Two columns sharing a name and neither matching the id is ambiguous, so nothing is picked.
  // idsWork: this Tableau's column ids can be compared with tile field ids (at least one matched). Then a field with an
  // id must match by id: a column of the same name but another id is a different field, so nothing is picked.
  function matchColumn(columns, f, idsWork) {
    if (f.id) {
      const byId = columns.find(c => c.fieldId != null && String(c.fieldId) === String(f.id));
      if (byId) return byId;
      if (idsWork) return null;
    }
    const named = columns.filter(c => String(c.fieldName) === String(f.name));
    return named.length === 1 ? named[0] : null;
  }

  function num(dv) {
    if (!dv) return null;
    const v = dv.nativeValue !== undefined && dv.nativeValue !== null ? dv.nativeValue : dv.value;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string' && v !== '' && v !== '%null%' && isFinite(Number(v))) return Number(v);
    return null;
  }

  const isNull = dv => !dv || dv.value === null || dv.value === '%null%' || dv.nativeValue === null && dv.value == null;

  function dateOf(dv) {
    if (isNull(dv)) return null;
    const v = dv.nativeValue !== undefined && dv.nativeValue !== null ? dv.nativeValue : dv.value;
    let t = null;
    if (v instanceof Date) t = v.getTime();
    else if (typeof v === 'number') t = v;
    else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) { const x = Date.parse(v.length === 10 ? v + 'T00:00:00Z' : v.replace(' ', 'T')); t = isFinite(x) ? x : null; }
    const key = v instanceof Date ? String(v.getTime()) : String(dv.value);
    return { key, label: dv.formattedValue != null ? String(dv.formattedValue) : String(dv.value), t };
  }

  // Reads everything a card needs. Returns { fields, tooltip, detail, has, unresolved, rows, samples, natives, unknownPeriods, rowCount }.
  // opt.targetField: the exact name of a Tooltip-tile field to read as each row's target, like "SUM(Sales Target)".
  // opt.groupField: the exact name of a Detail-tile field; each row's group is its value, for one card per member.
  async function load(ws, opt) {
    opt = opt || {};
    const [tiles, table] = await Promise.all([tileFields(ws), readTable(ws)]);
    const tooltip = tiles.tooltip;
    const detail = tiles.detail;
    const fields = Object.assign({}, tiles);
    delete fields.tooltip;
    delete fields.detail;
    if (opt.groupField) {
      const g = detail.find(f => String(f.name) === String(opt.groupField));
      if (g) fields.group = g;
    }
    if (opt.targetField) {
      const t = tooltip.find(f => String(f.name) === String(opt.targetField));
      if (t) fields.target = t;
    }
    // Names are a fallback only for a Tableau whose ids can't be compared: if any field matches a column by id, all must.
    const idsWork = Object.values(fields).concat(tooltip, detail).some(f => f && f.id != null &&
      table.columns.some(c => c.fieldId != null && String(c.fieldId) === String(f.id)));
    const idx = {};
    for (const k of Object.keys(fields)) {
      const c = matchColumn(table.columns, fields[k], idsWork);
      if (c) idx[k] = c.index != null ? c.index : table.columns.indexOf(c);
    }
    const has = { value: idx.value != null, divide: idx.divide != null, date: idx.date != null, period: idx.period != null, target: idx.target != null, group: idx.group != null };
    // Tiles that hold a field whose column couldn't be found, so authors aren't told to add a field that's already there.
    const unresolved = Object.keys(fields).filter(k => idx[k] == null);
    const samples = {};
    const natives = {};
    const unknownPeriods = new Set();
    const rows = [];
    for (let i = 0; i < table.data.length; i++) {
      const r = table.data[i];
      const row = {
        // The row's mark in Tableau: its place in the sheet's data, from 1. Selecting it runs the dashboard's actions.
        tuple: i + 1,
        num: has.value ? num(r[idx.value]) : null,
        den: has.divide ? num(r[idx.divide]) : null,
        target: has.target ? num(r[idx.target]) : null,
        date: has.date ? dateOf(r[idx.date]) : null,
        period: null,
        group: has.group ? (isNull(r[idx.group]) ? 'Null' : String(r[idx.group].formattedValue != null ? r[idx.group].formattedValue : r[idx.group].value)) : null
      };
      if (has.period) {
        const dv = r[idx.period];
        row.period = isNull(dv) ? null : R.periodOf(dv.value != null ? dv.value : dv.formattedValue);
        if (!row.period && !isNull(dv) && unknownPeriods.size < 6) unknownPeriods.add(String(dv.formattedValue != null ? dv.formattedValue : dv.value));
      }
      // Its own formatted value, so a card made from some rows (one per member) can use those rows' number format.
      if (has.value && !isNull(r[idx.value]) && r[idx.value].formattedValue != null) row.fmt = String(r[idx.value].formattedValue);
      for (const k of ['value', 'divide', 'target']) {
        if (has[k] && samples[k] == null && !isNull(r[idx[k]]) && r[idx[k]].formattedValue != null) { samples[k] = String(r[idx[k]].formattedValue); natives[k] = num(r[idx[k]]); }
      }
      rows.push(row);
    }
    const dateLevel = has.date ? R.dateLevel(fields.date.name) : null;
    return { fields, tooltip: tooltip.map(f => f.name), detail: detail.map(f => f.name), has, unresolved, matchedBy: idsWork ? 'id' : 'name', dateLevel, rows, samples, natives, unknownPeriods: Array.from(unknownPeriods), rowCount: rows.length };
  }

  root.OBData = { load, tileFields, matchColumn, TILES };
})(this);
