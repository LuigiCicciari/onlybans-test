/* global tableau, OBDefaults, OBMergeConfig */
(function () {
  'use strict';

  const SETTINGS_KEY = 'ob-config';
  const $ = id => document.getElementById(id);
  const HEX = /^#[0-9a-f]{6}$/i;
  let cfg, info;

  const SWATCHES = {
    accent: ['#4e79a7', '#1f6feb', '#59a14f', '#f28e2b', '#b07aa1', '#76b7b2', '#e15759', '#5b6470'],
    text: ['#1f2328', '#3d4652', '#4e79a7', '#ffffff'],
    muted: ['#5b6470', '#3d4652', '#8c959f', '#c9d1d9'],
    background: ['#ffffff', '#f6f8fa', '#eef3f9', '#1d2430']
  };

  // Gallery: each style sets only the options it's about.
  const PRESETS = [
    { id: 'minimal', name: 'Minimal', set: { style: { layout: 'stacked', frame: 'none' }, trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'card', name: 'Card', set: { style: { layout: 'stacked', frame: 'card' }, trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'behind', name: 'Trend behind', set: { style: { layout: 'behind', frame: 'card' }, trend: { kind: 'area', fill: 'gradient', dot: false } } },
    { id: 'row', name: 'Compact row', set: { style: { layout: 'row', frame: 'card' }, trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'parts', name: 'Card + second line', set: { style: { layout: 'stacked', frame: 'card' }, trend: { kind: 'area', fill: 'gradient', dot: true }, parts: { show: 'divide' } } }
  ];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  function thumb(id) {
    const line = 'M4,46 L16,40 L28,43 L40,33 L52,37 L64,28 L76,30';
    const area = line + ' L76,56 L4,56 Z';
    const g = '<defs><linearGradient id="tg' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4e79a7" stop-opacity=".35"/><stop offset="1" stop-color="#4e79a7" stop-opacity="0"/></linearGradient></defs>';
    const card = id === 'minimal' ? '' : '<rect x="1" y="1" width="78" height="54" rx="6" fill="#fff" stroke="#d1d9e0"/>';
    if (id === 'row') {
      return '<svg viewBox="0 0 80 56" width="96" height="67" aria-hidden="true">' + g + '<rect x="1" y="16" width="78" height="24" rx="5" fill="#fff" stroke="#d1d9e0"/><rect x="6" y="22" width="18" height="4" rx="1" fill="#8c959f"/><rect x="6" y="29" width="22" height="6" rx="1" fill="#1f2328"/><path d="M32,34 L38,30 L44,32 L50,25 L56,28" fill="none" stroke="#4e79a7" stroke-width="1.6"/><rect x="61" y="25" width="14" height="6" rx="3" fill="#BFE6D8"/></svg>';
    }
    let body = '<rect x="7" y="7" width="18" height="4" rx="1" fill="#8c959f"/><rect x="7" y="14" width="34" height="9" rx="1.5" fill="#1f2328"/><rect x="7" y="26" width="14" height="5" rx="2.5" fill="#BFE6D8"/>';
    if (id === 'parts') body += '<rect x="7" y="34" width="24" height="3" rx="1" fill="#8c959f"/>';
    const tr = id === 'behind' ? 'M2,42 L16,34 L28,38 L40,24 L52,30 L64,20 L78,24' : line;
    const ar = (id === 'behind' ? tr + ' L78,55 L2,55 Z' : area);
    return '<svg viewBox="0 0 80 56" width="96" height="67" aria-hidden="true">' + g + card + '<path d="' + ar + '" fill="url(#tg' + id + ')"/><path d="' + tr + '" fill="none" stroke="#4e79a7" stroke-width="1.6"/>' + body + '</svg>';
  }

  function renderGallery() {
    $('gallery').innerHTML = PRESETS.map(p => '<button type="button" class="preset" data-id="' + p.id + '" aria-pressed="' + (cfg.style.preset === p.id) + '">' + thumb(p.id) + '<span>' + esc(p.name) + '</span></button>').join('');
  }

  function applyPreset(id) {
    const p = PRESETS.find(x => x.id === id);
    if (!p) return;
    readForm();
    for (const sec of Object.keys(p.set)) Object.assign(cfg[sec], p.set[sec]);
    cfg.style.preset = id;
    fillForm();
  }

  // ---------- color controls ----------

  function renderColors() {
    document.querySelectorAll('.colorctl').forEach(el => {
      const k = el.dataset.key;
      const cur = cfg.style[k];
      el.innerHTML = SWATCHES[k].map(c => '<button type="button" class="swatch" data-c="' + c + '" style="background:' + c + '" aria-label="' + c + '" aria-pressed="' + (c.toLowerCase() === String(cur).toLowerCase()) + '"></button>').join('') +
        '<input type="text" value="' + esc(cur) + '" maxlength="7" aria-label="Color code" spellcheck="false">';
    });
  }

  function onColor(e) {
    const ctl = e.target.closest('.colorctl');
    if (!ctl) return;
    const k = ctl.dataset.key;
    if (e.target.classList.contains('swatch')) { cfg.style[k] = e.target.dataset.c; renderColors(); }
  }

  function onColorInput(e) {
    const ctl = e.target.closest('.colorctl');
    if (!ctl || e.target.tagName !== 'INPUT') return;
    const v = e.target.value.trim();
    const ok = HEX.test(v);
    e.target.classList.toggle('bad', !ok);
    if (ok) { cfg.style[ctl.dataset.key] = v; ctl.querySelectorAll('.swatch').forEach(s => s.setAttribute('aria-pressed', String(s.dataset.c.toLowerCase() === v.toLowerCase()))); }
  }

  // ---------- form ----------

  function fillForm() {
    const s = cfg.style;
    $('layout').value = s.layout;
    $('frame').value = s.frame;
    $('align').value = s.align;
    $('font').value = s.font;
    $('numberSizeMode').value = s.numberSize ? 'fixed' : 'auto';
    $('numberSize').value = s.numberSize || 40;
    $('labelShow').checked = cfg.label.show;
    $('labelText').value = cfg.label.text;
    $('labelText').placeholder = info.defaultLabel || 'Field name';
    $('numFormat').value = cfg.number.format;
    $('symbol').value = cfg.number.symbol;
    $('decimals').value = cfg.number.decimals;
    $('abbrev').value = cfg.number.abbrev;
    $('prefix').value = cfg.number.prefix;
    $('suffix').value = cfg.number.suffix;
    $('multiply').value = cfg.number.multiply;
    $('partsShow').value = cfg.parts.show;
    $('partsText').value = cfg.parts.text;
    $('partsText').placeholder = (cfg.parts.show === 'value' ? info.fields.value : info.fields.divide) || '';
    $('compareTo').value = cfg.compare.to;
    $('better').value = cfg.compare.better;
    $('show').value = cfg.compare.show;
    $('compareText').value = cfg.compare.text;
    $('tolerance').value = cfg.compare.tolerance;
    // A choice applies only to the field it was set for; for any other field the card is back on Automatic.
    const was = [];
    [['valueAdds', 'value', 'Value'], ['divideAdds', 'divide', 'Divide by']].forEach(([id, tile, label]) => {
      const choice = cfg.number[id], forName = cfg.number[id + 'For'], now = info.rawFields[tile];
      const applies = choice !== 'auto' && forName && forName === now;
      $(id).value = applies ? choice : 'auto';
      if (choice !== 'auto' && forName && now && !applies) was.push(label + ' was set for ' + forName + ', so it is back on Automatic.');
      else if (choice !== 'auto' && !forName && now) was.push(label + ': pick again. A choice now applies only to the field it was set for.');
    });
    $('addsWas').textContent = was.join(' ');
    $('addsWas').hidden = !was.length;
    $('valueAddsName').textContent = 'Value: ' + (info.rawFields.value || 'no field yet');
    $('divideAddsName').textContent = 'Divide by: ' + (info.rawFields.divide || 'no field yet');
    $('targetFrom').value = cfg.compare.targetFrom;
    $('targetNumber').value = cfg.compare.targetNumber;
    fillOptions('targetParam', info.numParams, cfg.compare.targetParam, 'No number parameters in this workbook');
    fillOptions('targetField', info.tooltip, cfg.compare.targetField, 'Put the target field on the Tooltip tile first');
    $('targetMode').value = cfg.compare.targetMode;
    $('bigNumber').value = cfg.compare.bigNumber;
    $('trendKind').value = cfg.trend.kind;
    $('trendFill').value = cfg.trend.fill;
    $('trendShade').checked = cfg.trend.shade;
    $('trendDot').checked = cfg.trend.dot;
    $('trendExtremes').checked = cfg.trend.extremes;
    $('trendLast').value = cfg.trend.last;
    fillOptions('trendStart', info.dateParams, cfg.trend.startParam, '');
    // fillOptions leaves one blank option when there are no date parameters; the "every row" choice replaces it.
    if (!$('trendStart').options[0] || $('trendStart').options[0].value !== '') $('trendStart').insertAdjacentHTML('afterbegin', '<option value=""></option>');
    $('trendStart').options[0].textContent = 'Every row the sheet keeps';
    $('trendStart').value = cfg.trend.startParam;
    $('trendLevel').value = cfg.trend.level;
    $('trendPartial').value = cfg.trend.partial;
    fillOptions('trendEnd', info.dateParams, cfg.trend.endParam, '');
    if (!$('trendEnd').options[0] || $('trendEnd').options[0].value !== '') $('trendEnd').insertAdjacentHTML('afterbegin', '<option value=""></option>');
    $('trendEnd').options[0].textContent = 'Not set';
    $('trendEnd').value = cfg.trend.endParam;
    const lvName = info.rawFields.date || '';
    $('trendLevelHint').textContent = !lvName ? 'Needs a field on Date.'
      : info.dateLevel ? 'Automatic reads ' + lvName + ' as one ' + info.dateLevel + ' per point.'
      : 'Automatic can\'t tell from ' + lvName + ' (a calculation, for example). Pick it here so the period that holds the start date stays.';
    renderGallery();
    renderColors();
    dim();
  }

  function readForm() {
    const s = cfg.style;
    s.layout = $('layout').value;
    s.frame = $('frame').value;
    s.align = $('align').value;
    s.font = $('font').value;
    const size = Math.round(Number($('numberSize').value));
    s.numberSize = $('numberSizeMode').value === 'fixed' && size >= 10 && size <= 200 ? size : 0;
    cfg.label.show = $('labelShow').checked;
    cfg.label.text = $('labelText').value.trim();
    cfg.number.format = $('numFormat').value;
    cfg.number.symbol = $('symbol').value;
    cfg.number.decimals = $('decimals').value;
    cfg.number.abbrev = $('abbrev').value;
    cfg.number.prefix = $('prefix').value;
    cfg.number.suffix = $('suffix').value;
    const m = Number($('multiply').value);
    cfg.number.multiply = isFinite(m) && m !== 0 ? m : 1;
    cfg.parts.show = $('partsShow').value;
    cfg.parts.text = $('partsText').value.trim();
    cfg.compare.to = $('compareTo').value;
    cfg.compare.better = $('better').value;
    cfg.compare.show = $('show').value;
    cfg.compare.text = $('compareText').value.trim();
    const tol = Number($('tolerance').value);
    cfg.compare.tolerance = $('tolerance').value !== '' && isFinite(tol) && tol > 0 ? Math.min(tol, 1000) : 0;
    cfg.number.valueAdds = $('valueAdds').value;
    cfg.number.divideAdds = $('divideAdds').value;
    cfg.number.valueAddsFor = cfg.number.valueAdds === 'auto' ? '' : (info.rawFields.value || '');
    cfg.number.divideAddsFor = cfg.number.divideAdds === 'auto' ? '' : (info.rawFields.divide || '');
    cfg.compare.targetFrom = $('targetFrom').value;
    const tn = Number($('targetNumber').value);
    cfg.compare.targetNumber = $('targetNumber').value !== '' && isFinite(tn) ? tn : 0;
    cfg.compare.targetParam = $('targetParam').value;
    cfg.compare.targetField = $('targetField').value;
    cfg.compare.targetMode = $('targetMode').value;
    cfg.compare.bigNumber = $('bigNumber').value;
    cfg.trend.kind = $('trendKind').value;
    cfg.trend.fill = $('trendFill').value;
    cfg.trend.shade = $('trendShade').checked;
    cfg.trend.dot = $('trendDot').checked;
    cfg.trend.extremes = $('trendExtremes').checked;
    const n = Math.floor(Number($('trendLast').value));
    cfg.trend.last = n > 0 ? Math.min(n, 999) : 0;
    cfg.trend.startParam = $('trendStart').value;
    cfg.trend.level = $('trendLevel').value;
    cfg.trend.partial = $('trendPartial').value;
    cfg.trend.endParam = $('trendEnd').value;
  }

  // Settings that only apply with another one are greyed out (their values are kept).
  function dim() {
    const set = (id, off) => { $(id).disabled = off; const l = $(id).closest('label'); if (l) l.classList.toggle('dim', off); };
    $('numberSize').disabled = $('numberSizeMode').value !== 'fixed';
    set('symbol', $('numFormat').value !== 'currency');
    set('labelText', !$('labelShow').checked);
    set('partsText', $('partsShow').value === 'none');
    const noTrend = $('trendKind').value === 'none';
    set('trendFill', noTrend || $('trendKind').value === 'line');
    ['trendShade', 'trendDot', 'trendExtremes', 'trendLast', 'trendStart', 'trendLevel', 'trendPartial'].forEach(id => set(id, noTrend));
    set('trendEnd', noTrend || $('trendPartial').value === 'show');
    const tf = $('targetFrom').value;
    $('targetNumberRow').hidden = tf !== 'number';
    $('targetParamRow').hidden = tf !== 'parameter';
    $('targetFieldRow').hidden = tf !== 'tooltip';
    $('targetModeRow').hidden = tf !== 'tooltip';
    $('targetHint').hidden = tf === 'none';
    $('targetHint').textContent = tf === 'number' ? 'In the same units as Value, before Multiply by.'
      : tf === 'parameter' ? 'Its current value is the target, in the same units as Value. The card follows it when it changes.'
      : 'Put the target field on the Tooltip tile, then pick it here.';
    set('valueAdds', !info.rawFields.value);
    set('divideAdds', !info.rawFields.divide);
    const f = $('numFormat').value;
    set('bigNumber', !info.has.date || !!info.has.period);
    // The tolerance only decides better or worse, so it has nothing to do without a comparison or a better side.
    set('tolerance', $('compareTo').value === 'none' || $('better').value === 'none');
    // Points when the number is a percentage: picked as Percentage, or Automatic on a Value Tableau formats as one.
    $('toleranceUnit').textContent = f === 'percent' || (f === 'auto' && info.autoPercent) ? 'pts' : '%';
    $('numFormatHint').textContent = f === 'auto' ? (info.has.divide ? 'A ratio has no Tableau format of its own: pick Number, Currency or Percentage.' : 'Uses the Value field\'s format from the worksheet.') : '';
  }

  // A drop-down of names; a saved choice that's gone stays listed, marked, so it isn't silently replaced.
  function fillOptions(id, names, current, emptyText) {
    const list = (names || []).slice();
    if (current && list.indexOf(current) < 0) list.unshift(current);
    $(id).innerHTML = list.length
      ? list.map(n => '<option value="' + esc(n) + '"' + (n === current ? ' selected' : '') + '>' + esc(n) + ((names || []).indexOf(n) < 0 ? ' (not found)' : '') + '</option>').join('')
      : '<option value="">' + esc(emptyText) + '</option>';
  }

  // ---------- copy / paste style ----------

  function styleCode() {
    readForm();
    return JSON.stringify({ onlybans: 'style', v: 1, style: cfg.style, trend: cfg.trend });
  }

  async function copyStyle() {
    const code = styleCode();
    $('pasteBox').hidden = false;
    $('pasteText').value = code;
    $('pasteText').select();
    let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
    $('pasteMsg').textContent = ok ? 'Copied. Paste it into Format on another card.' : 'Select the text above and copy it (Ctrl+C).';
  }

  function applyPaste() {
    let obj = null;
    try { obj = JSON.parse($('pasteText').value); } catch (e) { obj = null; }
    if (!obj || obj.onlybans !== 'style' || typeof obj.style !== 'object') { $('pasteMsg').textContent = 'That is not a copied OnlyBANS style.'; return; }
    readForm();
    const merged = OBMergeConfig(Object.assign({}, cfg, { style: Object.assign({}, cfg.style, obj.style), trend: Object.assign({}, cfg.trend, obj.trend || {}) }));
    cfg.style = merged.style;
    cfg.trend = merged.trend;
    fillForm();
    $('pasteMsg').textContent = 'Style applied. Save to keep it.';
  }

  function showTab(name) {
    document.querySelectorAll('[role="tab"]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    document.querySelectorAll('[role="tabpanel"]').forEach(p => { p.hidden = p.id !== 'tab-' + name; });
  }

  async function save() {
    readForm();
    const clean = OBMergeConfig(cfg);
    $('save').disabled = true;
    try {
      tableau.extensions.settings.set(SETTINGS_KEY, JSON.stringify(clean));
      await tableau.extensions.settings.saveAsync();
      tableau.extensions.ui.closeDialog('saved');
    } catch (e) {
      $('save').disabled = false;
      alert('Could not save: ' + (e && e.message ? e.message : e));
    }
  }

  function wire() {
    document.querySelector('nav').addEventListener('click', e => { const t = e.target.closest('[role="tab"]'); if (t) showTab(t.dataset.tab); });
    $('gallery').addEventListener('click', e => { const b = e.target.closest('.preset'); if (b) applyPreset(b.dataset.id); });
    document.addEventListener('click', onColor);
    document.addEventListener('input', onColorInput);
    document.querySelector('main').addEventListener('change', () => { dim(); if (document.activeElement && document.activeElement.id === 'partsShow') { readForm(); $('partsText').placeholder = (cfg.parts.show === 'value' ? info.fields.value : info.fields.divide) || ''; } });
    $('copyStyle').addEventListener('click', copyStyle);
    $('pasteToggle').addEventListener('click', () => { $('pasteBox').hidden = false; $('pasteText').value = ''; $('pasteText').focus(); $('pasteMsg').textContent = ''; });
    $('applyPaste').addEventListener('click', applyPaste);
    $('reset').addEventListener('click', () => { cfg = OBDefaults(); fillForm(); });
    $('cancel').addEventListener('click', () => tableau.extensions.ui.closeDialog(''));
    $('save').addEventListener('click', save);
  }

  tableau.extensions.initializeDialogAsync().then(payload => {
    let p = {};
    try { p = JSON.parse(payload || '{}'); } catch (e) { p = {}; }
    info = { has: p.has || {}, fields: p.fields || {}, rawFields: p.rawFields || {}, tooltip: p.tooltip || [], numParams: p.numParams || [], dateParams: p.dateParams || [], dateLevel: p.dateLevel || null, defaultLabel: p.defaultLabel || '', params: p.params || [], autoPercent: !!p.autoPercent };
    cfg = OBMergeConfig(p.config);
    $('ver').textContent = 'OnlyBANS ' + (p.version || '');
    wire();
    fillForm();
  });
})();
