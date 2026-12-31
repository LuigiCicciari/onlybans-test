/* global tableau, OBRollup, OBData */
(function () {
  'use strict';

  const R = window.OBRollup;
  const SETTINGS_KEY = 'ob-config';
  // Semantic version (MAJOR.MINOR.PATCH); see CHANGELOG.md. The ?v= tags in the HTML are only for browser caches.
  const VERSION = '1.3.1';
  // Colorblind-safe good/bad colors from Totals Table's conditional formatting, distinct under protan, deutan and
  // tritan simulation. The green text is a shade darker here so it reads 5:1 or better on the green pill.
  const CF = {
    bg: { bad: '#F6CDB6', good: '#BFE6D8', neutral: '#E6EAEF' },
    text: { bad: '#9E2A2B', good: '#006246', neutral: '#3D4652' },
    word: { bad: 'worse', good: 'better', neutral: '' }
  };
  const FONTS = {
    system: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    georgia: 'Georgia, "Times New Roman", serif',
    tahoma: 'Tahoma, Geneva, sans-serif',
    trebuchet: '"Trebuchet MS", Helvetica, sans-serif'
  };
  const HEX = /^#[0-9a-f]{6}$/i;
  const ICONS = {
    gear: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M2 4h12M2 8h12M2 12h12"/><circle cx="5" cy="4" r="1.7" fill="#fff" stroke="currentColor" stroke-width="1.4"/><circle cx="11" cy="8" r="1.7" fill="#fff" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="12" r="1.7" fill="#fff" stroke="currentColor" stroke-width="1.4"/></svg>',
    info: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path fill="currentColor" d="M7.3 7h1.4v4.5H7.3zM8 4.2a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z"/></svg>'
  };

  function defaults() {
    return {
      v: 1,
      // preset only records which gallery tile was picked last; the settings below are what draw the card.
      // change: how the change vs the prior period or target looks, a colored pill or colored text (both keep the arrow).
      // numColor: the big number in the text color, or in the first comparison's status color (the change keeps its arrow).
      // stripe: a bar down the card's left edge, in the accent color or the first comparison's status color.
      style: { preset: 'card', layout: 'stacked', frame: 'card', align: 'left', accent: '#4e79a7', text: '#1f2328', muted: '#5b6470', background: '#ffffff', font: 'system', numberSize: 0, change: 'pill', numColor: 'text', stripe: 'none', goodAt: '', badAt: '' },
      // sub: a smaller line under the label, such as "{Start Date} to {End Date}".
      label: { show: true, text: '', sub: '' },
      number: { format: 'auto', symbol: '$', decimals: '', abbrev: 'auto', prefix: '', suffix: '', multiply: 1, valueAdds: 'auto', divideAdds: 'auto', valueAddsFor: '', divideAddsFor: '', separators: 'auto' },
      // Target: none, a typed number, a parameter's value, or a field on the Tooltip tile (by its exact name).
      // tolerance: a change this small or smaller is neither better nor worse (0 is off). One value for every comparison
      // for now; toleranceFor(kind) is the one place that reads it, so separate prior and target values can come later.
      // showValue: the value compared with, after the words: "vs prior period ($55.7K)".
      // details: hovering or focusing the card's text lists the numbers behind it.
      compare: { to: 'auto', better: 'higher', show: 'auto', text: '', targetFrom: 'none', targetNumber: 0, targetParam: '', targetField: '', targetMode: 'single', bigNumber: 'last', tolerance: 0, showValue: false, details: false },
      // startParam: a date parameter the trend starts at (blank: every row the sheet keeps).
      // level: what each trend point covers; 'auto' reads it from the Date field's name, like WEEK(Order Date).
      // extremes: mark the highest and lowest of the points the trend shows.
      // zero: the trend's scale starts at zero instead of at its lowest point. Bars always start at zero.
      // avg: a trailing average over this many points (0 is off). ghost: the prior range laid over the current one.
      // targetLine: the target as a line, only where one target fits every point (a ratio or a value that doesn't add).
      trend: { kind: 'area', fill: 'gradient', shade: true, dot: true, last: 0, startParam: '', level: 'auto', endParam: '', partial: 'show', extremes: false, zero: false, avg: 0, ghost: false, targetLine: false, cumulative: false, gaps: 'join' },
      // change: the second line also shows its own change vs the prior period, in gray (more or less of a base part
      // isn't good or bad by itself).
      parts: { show: 'none', text: '', change: false },
      // Progress toward the target: a bar and "74% of $25.0K target". With the range's start and end date parameters,
      // a pace mark shows where a steady pace would be by now (asOf: a date parameter, blank for today), and a value
      // that adds up gets "On pace for $33.9K".
      progress: { show: false, startParam: '', endParam: '', asOfParam: '' },
      // One card per member of a Detail field (field: its exact name; blank is off). sort: by the big number, by name or
      // in the sheet's order. max: at most this many cards. sameScale: every trend on one scale, so heights compare.
      // total: an "All" card first, from every row.
      // select: clicking a card selects its marks in Tableau, so the dashboard's actions (a filter on Select, say) run.
      // rank: "#2 of 4" (by the big number; #1 is the best, so the lowest when lower is better). share: "29% of all",
      // for a value that adds up.
      multi: { field: '', sort: 'value-desc', max: 12, sameScale: true, total: false, select: false, rank: false, share: false },
      // Plain lines about the trend's latest point: a record or a streak (sentence), and an unusual change (unusual).
      insight: { sentence: false, unusual: false }
    };
  }

  const ENUMS = {
    'style.layout': ['stacked', 'behind', 'row'],
    'style.frame': ['card', 'none'],
    'style.align': ['left', 'center'],
    'style.font': Object.keys(FONTS),
    'style.change': ['pill', 'text'],
    'style.numColor': ['text', 'status', 'rule'],
    'style.stripe': ['none', 'accent', 'status'],
    'number.format': ['auto', 'number', 'currency', 'percent'],
    'number.abbrev': ['auto', 'none', 'K', 'M', 'B'],
    'number.valueAdds': ['auto', 'yes', 'no'],
    'number.separators': ['auto', 'tableau', 'comma-dot', 'dot-comma', 'space-comma', 'apostrophe-dot'],
    'number.divideAdds': ['auto', 'yes', 'no'],
    'compare.targetFrom': ['none', 'number', 'parameter', 'tooltip'],
    'compare.to': ['auto', 'prior', 'target', 'both', 'none'],
    'compare.better': ['higher', 'lower', 'none'],
    'compare.show': ['auto', 'pct', 'diff', 'both'],
    'compare.targetMode': ['single', 'sum'],
    'compare.bigNumber': ['last', 'total'],
    'trend.kind': ['area', 'line', 'bar', 'updown', 'none'],
    'trend.gaps': ['join', 'break'],
    'trend.fill': ['gradient', 'solid', 'none'],
    'trend.level': ['auto', 'day', 'week', 'month', 'quarter', 'year'],
    'trend.partial': ['show', 'mark', 'off'],
    'parts.show': ['none', 'divide', 'value'],
    'multi.sort': ['value-desc', 'value-asc', 'name', 'data']
  };

  // Saved settings are checked field by field: anything unknown or the wrong type falls back to its default.
  function mergeConfig(saved) {
    const out = defaults();
    if (!saved || typeof saved !== 'object') return out;
    for (const sec of Object.keys(out)) {
      if (sec === 'v' || !saved[sec] || typeof saved[sec] !== 'object') continue;
      for (const k of Object.keys(out[sec])) {
        const v = saved[sec][k];
        const d = out[sec][k];
        if (v === undefined || v === null) continue;
        const en = ENUMS[sec + '.' + k];
        if (en) { if (en.indexOf(v) >= 0) out[sec][k] = v; continue; }
        if (typeof d === 'boolean') { if (typeof v === 'boolean') out[sec][k] = v; continue; }
        if (typeof d === 'number') { if (typeof v === 'number' && isFinite(v)) out[sec][k] = v; continue; }
        if (typeof d === 'string') {
          if (typeof v !== 'string') continue;
          if (/^#/.test(d) && !HEX.test(v)) continue;
          out[sec][k] = v.slice(0, 200);
        }
      }
    }
    if (out.style.numberSize < 0 || out.style.numberSize > 200) out.style.numberSize = 0;
    if (!(out.number.multiply > 0 || out.number.multiply < 0)) out.number.multiply = 1;
    if (out.number.decimals !== '' && !/^[0-6]$/.test(out.number.decimals)) out.number.decimals = '';
    if (!(out.trend.last >= 0)) out.trend.last = 0;
    out.trend.avg = out.trend.avg >= 2 ? Math.min(52, Math.floor(out.trend.avg)) : 0;
    out.multi.max = out.multi.max >= 1 ? Math.min(60, Math.floor(out.multi.max)) : 12;
    if (!(out.compare.tolerance > 0)) out.compare.tolerance = 0;
    if (out.compare.tolerance > 1000) out.compare.tolerance = 1000;
    return out;
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const srOnly = t => '<span class="ob-sr">' + esc(t) + '</span>';
  let uid = 0;

  // Days as "Sep 9 to 13", "Sep 28 to Oct 2" or "Sep 9" (times at 00:00 UTC).
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dayRange(a, b) {
    const A = new Date(a), B = new Date(b);
    const da = MON[A.getUTCMonth()] + ' ' + A.getUTCDate();
    if (b <= a) return da;
    return da + ' to ' + (A.getUTCMonth() === B.getUTCMonth() && A.getUTCFullYear() === B.getUTCFullYear() ? '' : MON[B.getUTCMonth()] + ' ') + B.getUTCDate();
  }

  // A date parameter's value as a time (ms, the date at 00:00 UTC, like the trend's points), or null.
  function dateParamTime(v) {
    if (v instanceof Date) return isFinite(v.getTime()) ? Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) : null;
    const s = String(v == null ? '' : v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[ T])/.exec(s);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|[ T])/.exec(s); // m/d/yyyy
    return m ? Date.UTC(+m[3], +m[1] - 1, +m[2]) : null;
  }

  // WCAG contrast ratio of two #rrggbb colors (1 to 21).
  function contrast(a, b) {
    const lum = h => {
      const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  class Card {
    constructor(root) {
      this.root = root;
      this.cfg = defaults();
      this.data = null;
      this.params = [];
      this.gen = 0;
      this.paramUnsub = [];
    }

    // A card in a grid of members (isChild) shows author notes only when it is told to (the first card), never tools.
    get authoring() {
      if (this.isChild) return !!this.showNotes;
      return !!tableau.extensions.environment && tableau.extensions.environment.mode === 'authoring';
    }
    get ws() { return tableau.extensions.worksheetContent.worksheet; }

    async start() {
      await tableau.extensions.initializeAsync({ configure: () => this.openFormat() });
      this.loadConfig();
      this.ws.addEventListener(tableau.TableauEventType.SummaryDataChanged, () => this.reload());
      tableau.extensions.settings.addEventListener(tableau.TableauEventType.SettingsChanged, () => { this.loadConfig(); this.loadParams().then(() => this.reload()); });
      let raf = 0;
      window.addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => this.render()); });
      await this.loadParams();
      await this.reload();
    }

    loadConfig() {
      let saved = null;
      try { saved = JSON.parse(tableau.extensions.settings.get(SETTINGS_KEY) || 'null'); } catch (e) { saved = null; }
      this.cfg = mergeConfig(saved);
    }

    // Parameters are read only when a text uses one, like {Region Parameter}, or the target is a parameter.
    async loadParams() {
      const text = this.cfg.label.text + ' ' + this.cfg.label.sub + ' ' + this.cfg.parts.text + ' ' + this.cfg.compare.text;
      this.paramUnsub.forEach(f => { try { f(); } catch (e) { /* gone */ } });
      this.paramUnsub = [];
      const pg = this.cfg.progress;
      if (!/\{[^}]+\}/.test(text) && this.cfg.compare.targetFrom !== 'parameter' && !this.cfg.trend.startParam && !this.cfg.trend.endParam && !(pg.show && (pg.startParam || pg.endParam || pg.asOfParam)) && !this.formatOpen) { this.params = []; return; }
      const read = list => list.map(p => ({ name: p.name, value: p.currentValue ? p.currentValue.formattedValue : '', raw: p.currentValue ? p.currentValue.value : null }));
      try {
        const ps = await this.ws.getParametersAsync();
        this.params = read(ps);
        for (const p of ps) {
          const off = p.addEventListener(tableau.TableauEventType.ParameterChanged, async () => {
            const fresh = await this.ws.getParametersAsync().catch(() => []);
            this.params = read(fresh);
            this.render();
          });
          if (typeof off === 'function') this.paramUnsub.push(off);
        }
      } catch (e) { this.params = []; }
    }

    fill(text) {
      return String(text || '').replace(/\{([^}]+)\}/g, (m, n) => {
        const p = this.params.find(x => x.name.toLowerCase() === n.trim().toLowerCase());
        return p ? p.value : m;
      });
    }

    async reload() {
      const gen = ++this.gen;
      let data;
      try {
        const tc = this.cfg.compare;
        data = await OBData.load(this.ws, { targetField: tc.targetFrom === 'tooltip' ? tc.targetField : '', groupField: this.cfg.multi.field });
      } catch (e) {
        if (gen !== this.gen) return;
        this.data = null;
        this.error = e && e.message ? e.message : String(e);
        this.render();
        return;
      }
      if (gen !== this.gen) return;
      this.error = null;
      this.data = data;
      this.render();
    }

    // ---------- numbers ----------

    compute() {
      const d = this.data;
      const c = this.cfg;
      const has = d.has;
      const r = R.rollup(d.rows, {
        hasDen: has.divide, hasDate: has.date, hasPeriod: has.period, hasTarget: has.target,
        bigNumber: c.compare.bigNumber, targetMode: c.compare.targetMode, trendLast: c.trend.last, multiply: c.number.multiply,
        numAdd: has.value ? this.adds(c.number.valueAdds, c.number.valueAddsFor, d.fields.value.name) : true,
        denAdd: has.divide ? this.adds(c.number.divideAdds, c.number.divideAddsFor, d.fields.divide.name) : true,
        target: this.fixedTarget(),
        trendFrom: this.trendFrom(),
        dateLevel: this.dateLevel(),
        trendTo: this.trendTo(),
        partial: c.trend.partial
      });
      // A tile holds a field the sheet's data doesn't have. Leaving it out would change the number (a ratio becomes its
      // top part, a missing Period widens the range), so the card shows a dash instead.
      if (this.lostTiles().length) {
        const none = { value: null, num: null, den: null };
        return { r: Object.assign({}, r, { current: none, prior: null, target: null, points: [] }), to: 'none', cmp: null, ch: null, comps: [] };
      }
      let to = c.compare.to;
      if (to === 'auto') to = r.prior && r.prior.value != null ? 'prior' : r.target != null ? 'target' : 'none';
      // Each comparison stands on its own: one that can't be worked out is left out, never the other with it.
      const kinds = to === 'both' ? ['prior', 'target'] : to === 'none' ? [] : [to];
      const comps = kinds.map(kind => {
        const cmp = kind === 'prior' ? (r.prior ? r.prior.value : null) : r.target;
        return { kind, cmp, ch: R.change(r.current.value, cmp) };
      }).filter(x => x.ch);
      const first = comps[0];
      return { r, to, cmp: first ? first.cmp : null, ch: first ? first.ch : null, comps };
    }

    // The tolerance for a comparison. One shared value for now; kind ('prior' or 'target') is there so each can have
    // its own later without touching the callers.
    toleranceFor(kind) {
      return kind ? this.cfg.compare.tolerance : 0;
    }

    // Whether a part can be added across rows: the author's choice, else only SUM and CNT fields (see canAdd).
    // Whether a field's rows can be added. An Adds up choice applies only to the field it was set for (forName):
    // swap another field onto the tile and it goes back to Automatic, so a setting can't carry over by mistake.
    adds(choice, forName, name) {
      if (choice === 'auto' || !forName || forName !== name) return R.canAdd(name);
      return choice === 'yes';
    }

    // The last day of the data, from a date parameter such as End Date, to find an unfinished last period.
    trendTo() {
      const name = this.cfg.trend.endParam;
      if (!name) return null;
      const p = this.params.find(x => x.name === name);
      return p ? dateParamTime(p.raw) : null;
    }

    // What each trend point covers: picked in Format, else read from the Date field's name. null when unknown.
    dateLevel() {
      const lv = this.cfg.trend.level;
      return lv && lv !== 'auto' ? lv : (this.data && this.data.dateLevel) || null;
    }

    // Tiles whose field can't be found in the sheet's data and would change the big number if left out.
    lostTiles() {
      return ((this.data && this.data.unresolved) || []).filter(k => k === 'divide' || k === 'period' || k === 'date');
    }

    // A target that doesn't come from the rows: a typed number, or a parameter's current value. null otherwise.
    fixedTarget() {
      const tc = this.cfg.compare;
      if (tc.targetFrom === 'number') return isFinite(tc.targetNumber) ? tc.targetNumber : null;
      if (tc.targetFrom !== 'parameter') return null;
      const p = this.params.find(x => x.name === tc.targetParam);
      const v = p ? (typeof p.raw === 'number' ? p.raw : Number(String(p.raw).replace(/,/g, ''))) : NaN;
      return p && p.raw !== null && p.raw !== '' && isFinite(v) ? v : null;
    }

    // The trend's start from a date parameter, as a time in ms. null when none is set or it can't be read.
    trendFrom() {
      const name = this.cfg.trend.startParam;
      if (!name) return null;
      const p = this.params.find(x => x.name === name);
      return p ? dateParamTime(p.raw) : null;
    }

    // The number format: picked in Format, or read from Tableau's own formatting of the Value field.
    // fmt: a number format to use in place of the saved one (Format asks what Automatic would give).
    valueFormat(fmt) {
      const n = Object.assign({}, this.cfg.number, fmt ? { format: fmt } : {});
      const ab = n.abbrev;
      const dec = n.decimals === '' ? null : Number(n.decimals);
      const base = Object.assign({ abbrev: ab, decimals: dec, prefix: n.prefix, suffix: n.suffix }, this.seps());
      if (n.format === 'number') return base;
      if (n.format === 'currency') return Object.assign(base, { prefix: n.prefix + n.symbol });
      if (n.format === 'percent') return Object.assign(base, { percent: true });
      // Auto: a ratio has no Tableau format of its own; otherwise reuse the Value field's.
      const f = !this.data.has.divide && R.detectFormat(this.data.samples.value, (this.data.natives || {}).value);
      if (!f) return base;
      return Object.assign({}, f, n.separators && n.separators !== 'auto' ? this.seps() : {}, {
        abbrev: ab, decimals: dec, autoDecimals: f.abbrev ? null : f.decimals,
        prefix: n.prefix + f.prefix, suffix: f.suffix + n.suffix
      });
    }

    partFormat(key) {
      const f = R.detectFormat(this.data.samples[key], (this.data.natives || {})[key]);
      const sep = this.cfg.number.separators && this.cfg.number.separators !== 'auto' ? this.seps() : null;
      return f ? Object.assign({}, f, sep || {}, { abbrev: 'auto', decimals: null, autoDecimals: f.abbrev ? null : f.decimals }) : Object.assign({ abbrev: 'auto' }, this.seps());
    }

    fmt(v) { return R.formatNumber(v, this.valueFormat()); }

    // Thousands and decimal separators. Automatic (the default) keeps what 1.2 did: the Automatic number format
    // follows Tableau's format for Value, everything else uses 1,234.5. 'tableau' takes Tableau's format for Value
    // (a workbook in German gives 1.234,5) for every number on the card, else 1,234.5. Or one picked in Format.
    seps() {
      const SEPS = { 'comma-dot': [',', '.'], 'dot-comma': ['.', ','], 'space-comma': ['\u202f', ','], 'apostrophe-dot': ['\u2019', '.'] };
      const pick = SEPS[this.cfg.number.separators];
      if (pick) return { group: pick[0], decimal: pick[1] };
      if (this.cfg.number.separators !== 'tableau') return { group: ',', decimal: '.' };
      const f = this.data && this.data.samples && R.detectFormat(this.data.samples.value, (this.data.natives || {}).value);
      return f ? { group: f.group, decimal: f.decimal } : { group: ',', decimal: '.' };
    }

    // A percent change or share, in the card's separators: "36.6%" or "36,6%".
    pct(v, decimals) { return R.formatNumber(v, Object.assign({ percent: true, decimals }, this.seps())); }

    // ---------- render ----------

    // A field's name as words on the card. Measure Values is Tableau's container, not a measure: inside one card per
    // measure it is that card's measure (Sales), elsewhere nothing, so viewers never see the setup's name.
    fieldWord(f) {
      const n = R.cleanName(f.name);
      return /^measure values$/i.test(n) ? (this.isChild ? this.memberName : '') : n;
    }

    defaultLabel() {
      const f = this.data && this.data.fields;
      if (!f || !f.value) return '';
      const top = this.fieldWord(f.value);
      return f.divide ? top + ' per ' + R.cleanName(f.divide.name) : top;
    }

    // below: compact row only. When the change pills or the second line don't fit beside the number, they go under
    // it instead (see the end).
    render(below) {
      const c = this.cfg;
      const s = c.style;
      const el = this.root;
      el.className = 'ob ob-' + s.layout + ' ob-frame-' + s.frame + ' ob-align-' + s.align + (s.change === 'text' ? ' ob-change-text' : '') + (this.authoring ? ' ob-authoring' : '') + (below ? ' ob-row-below' : '');
      el.style.setProperty('--ob-accent', s.accent);
      el.style.setProperty('--ob-text', s.text);
      el.style.setProperty('--ob-muted', s.muted);
      el.style.setProperty('--ob-bg', s.background);
      el.style.fontFamily = FONTS[s.font] || FONTS.system;

      // The card's own box: the whole extension, or its cell in a grid of members.
      const W = Math.max(40, this.isChild ? el.clientWidth : window.innerWidth), H = Math.max(30, this.isChild ? el.clientHeight : window.innerHeight);
      // Authors only: the version, and how the card read the sheet (fields matched by id or by name, the Date level).
      const about = 'OnlyBANS ' + VERSION + (this.data ? '\nFields matched by ' + this.data.matchedBy +
        (this.data.has.date ? '\nDate level: ' + (this.dateLevel() || 'not recognized') + (this.cfg.trend.level !== 'auto' ? ', set in Format' : '') + ' (' + this.data.fields.date.name + ')' : '') : '');
      const tools = this.authoring && !this.isChild
        ? '<div class="ob-tools"><span class="ob-icon ob-info" title="' + esc(about) + '" aria-label="' + esc(about.replace(/\n/g, ', ')) + '" role="img">' + ICONS.info + '</span><button type="button" class="ob-icon ob-gear" title="Format OnlyBANS" aria-label="Format OnlyBANS">' + ICONS.gear + '</button></div>'
        : '';

      if (this.error) { el.innerHTML = this.message(this.authoring ? 'Could not read the worksheet: ' + this.error : '') + tools; return this.wire(); }
      if (!this.data) { el.innerHTML = tools; return this.wire(); }
      if (this.data.has.value && this.data.has.group && c.multi.field && !this.isChild) return this.renderMulti(tools);
      if (!this.data.has.value) {
        const lost = this.data.unresolved && this.data.unresolved.indexOf('value') >= 0;
        el.innerHTML = this.message(this.authoring ? (lost ? 'The field on Value wasn\'t found in the sheet\'s data. Remove it and drag it back on.' : 'Drag a number to Value on the Marks card to start. Add a date to Date for a trend.') : '') + tools;
        return this.wire();
      }

      const { r, to, comps } = this.compute();
      this.extras = null;
      // A card in a grid is labeled with its member, as is: a member's name is data, never a {parameter} to fill.
      const label = this.isChild ? this.memberName : c.label.show ? (this.fill(c.label.text) || this.defaultLabel()) : '';
      const sub = this.isChild ? this.memberSub || '' : this.fill(c.label.sub).trim();
      const big = r.current.value != null ? this.fmt(r.current.value) : '–';
      const notes = [];

      // Change pills, one per comparison: symbol, color and words, so meaning never rests on color alone.
      const pills = comps.map(x => this.pill(x, to, r));
      // One comparison keeps 1.0's markup; two stack, each on its own line.
      const pill = pills.length === 1 ? pills[0].html : pills.map(x => '<div class="ob-cmp">' + x.html + '</div>').join('');
      const changeCls = 'ob-change' + (pills.length > 1 ? ' ob-two' : '');

      // Second line: the bottom (or top) part of a ratio, for scale.
      let parts = '', partsSr = '', partsNote = '';
      if (c.parts.show !== 'none') {
        const key = c.parts.show === 'divide' ? 'divide' : 'value';
        const f = this.data.fields[key];
        const v = key === 'divide' ? r.current.den : r.current.num;
        if (f && v != null) {
          const words = this.fill(c.parts.text) || this.fieldWord(f);
          const num = R.formatNumber(v, this.partFormat(key));
          const pc = c.parts.change ? this.partChange(key, r, to) : null;
          if (pc && pc.note) partsNote = pc.note;
          parts = '<div class="ob-parts"><b>' + esc(num) + '</b> ' + esc(words) + (pc && pc.html ? pc.html : '') + '</div>';
          // Screen readers hear the second line only when its change is on, so cards without it read as before.
          if (pc && pc.html) partsSr = num + ' ' + words + ', ' + pc.sr;
        }
      }

      // Progress toward the target, with pacing when the range's dates are known.
      const prog = c.progress.show ? this.progressInfo(r) : null;
      const progress = (prog && prog.html ? prog.html : '') + this.insightHtml(r);

      // The trend is on but has fewer than two points to draw. Authors get a note saying why; viewers get a plain line.
      const drawable = r.points.filter(p => p.value != null && isFinite(p.value)).length;
      const trendGone = c.trend.kind !== 'none' && this.data.has.date && !!this.data.rowCount && !this.lostTiles().length && drawable < 2;
      const noTrend = trendGone && !this.authoring ? 'No trend data for these dates' : '';

      if (this.authoring) {
        const d = this.data;
        if (!d.rowCount) notes.push('The worksheet has no rows. Check its filters.');
        else if (d.has.period && !d.rows.some(x => x.period === 'cur')) notes.push('No rows are marked Current on Period' + (d.unknownPeriods.length ? ' (found: ' + d.unknownPeriods.join(', ') + ')' : '') + '. Use the words Current and Prior.');
        if (r.blocked) {
          const n = c.number;
          const which = [['Value', d.fields.value, n.valueAdds, n.valueAddsFor], ['Divide by', d.has.divide ? d.fields.divide : null, n.divideAdds, n.divideAddsFor]]
            .filter(([, f, a, w]) => f && !this.adds(a, w, f.name));
          notes.push(which.map(x => x[1].name).join(' and ') + (which.length > 1 ? ' span' : ' spans') + ' several rows here and can\'t be added up, so it shows a dash. If it is a sum (like SUM times a fixed number), set Format → Number → Adding up rows → ' + which.map(x => x[0]).join(' and ') + ': Adds up. Otherwise use a calculation that gives one value per range.');
        }
        (d.unresolved || []).filter(k => k !== 'value').forEach(k => notes.push('The field on ' + ({ divide: 'Divide by', date: 'Date', period: 'Period', target: 'Target', group: 'Detail' })[k] + ' wasn\'t found in the sheet\'s data' + (k === 'target' ? '' : k === 'group' ? ', so the card shows every row as one' : ', so the card shows a dash') + '. Remove it and drag it back on.'));
        if (r.afterEnd && c.trend.partial !== 'show' && c.trend.kind !== 'none') notes.push('Some trend points come after ' + c.trend.endParam + ', so the sheet\'s filter doesn\'t end there. The days on partial points come from Starts at and Data ends at, so they may be wrong: make the filter end at ' + c.trend.endParam + '.');
        if (c.trend.startParam && d.has.date && c.trend.kind !== 'none' && !this.dateLevel()) notes.push('The trend starts at ' + c.trend.startParam + ', but the card can\'t tell what each point covers from ' + d.fields.date.name + '. Pick it in Format → Trend → Each point covers, so the week or month that holds the start date stays.');
        const tc = c.compare;
        if ((tc.to === 'target' || tc.to === 'both') && tc.targetFrom === 'none') notes.push('Compare to Target needs a target: set one in Format → Comparison.');
        else if (tc.targetFrom === 'parameter' && r.target == null) notes.push('The target parameter ' + (tc.targetParam || '(none picked)') + ' has no number to compare with.');
        else if (tc.targetFrom === 'tooltip' && !d.has.target) notes.push('The target field ' + (tc.targetField || '(none picked)') + ' isn\'t on the Tooltip tile.');
        else if (r.targetMixed) notes.push('The target is set to one value, but it differs across the rows the big number uses. Pick "Added up" in Format, or a target that is the same on every row.');
        else if (tc.targetFrom === 'tooltip' && tc.to !== 'prior' && tc.to !== 'none' && r.target == null) notes.push('Target has no value for the rows the big number uses, so there is no comparison.');
        if ((c.compare.to === 'prior' || c.compare.to === 'both') && !r.prior) notes.push(d.has.period ? 'No rows are marked Prior on Period.' : 'Compare to prior needs Period, or Date with two or more points.');
        if (d.has.divide && c.number.format === 'auto') notes.push('Ratio: pick its number format in Format.');
        if (partsNote) notes.push(partsNote);
        if (prog && prog.note) notes.push(prog.note);
        if (c.trend.cumulative && c.trend.kind !== 'none' && c.trend.kind !== 'updown' && d.has.value && !this.canRun()) notes.push('A running total needs a value that adds up or a ratio. ' + R.cleanName(d.fields.value.name) + ' doesn\'t add up, so the trend shows each point instead. If it is a sum, set Format → Number → Adding up rows → Value: Adds up.');
        if (c.multi.field && !d.has.group && !this.isChild && !(d.unresolved || []).includes('group')) notes.push('One card per member: ' + c.multi.field + ' isn\'t on the Detail tile. Put it back on Detail, or turn it off in Format → Style.');
        if (c.trend.kind !== 'none' && d.has.date) {
          if (c.trend.ghost && !d.has.period) notes.push('The prior period on the trend needs Period, so the card knows which rows are Prior.');
          else if (c.trend.ghost && r.ghost && !r.ghost.length) notes.push('The prior period on the trend has nothing to line up: the trend shows no points of the big number\'s range, or there are no Prior rows.');
          if (c.trend.targetLine && !this.targetFitsPoints()) notes.push('The target is for the whole range, so it isn\'t drawn against each point of a total. The target line shows for a ratio (Divide by) or a value that doesn\'t add up.');
          else if (c.trend.targetLine && r.target == null) notes.push('The target line needs a target: set one in Format → Comparison.');
        }
        // A trend that is on but has fewer than two points isn't drawn; say why, instead of leaving the space empty.
        if (trendGone) {
          const has = drawable ? 'only one point' : 'no points';
          const sp = c.trend.startParam && this.trendFrom() != null ? this.params.find(x => x.name === c.trend.startParam) : null;
          if (sp) notes.push('The trend has ' + has + ' from ' + sp.name + ' (' + sp.value + ') on, so it isn\'t drawn. Move that date earlier, or set Format → Trend → Starts at to Every row the sheet keeps.');
          else notes.push('The trend has ' + has + ', so it isn\'t drawn. It needs two or more dates' + (c.trend.last === 1 ? ': Format → Trend → Show the last is set to 1.' : '. Check the sheet\'s filters.'));
        }
      }

      const showTrend = c.trend.kind !== 'none' && r.points.length > 1;
      const layout = s.layout;
      // Sizes follow the card's size unless the author fixed the number size.
      let numPx;
      if (s.numberSize) numPx = s.numberSize;
      else if (layout === 'row') numPx = Math.min(H * 0.42, W * 0.12);
      else numPx = Math.min(H * (showTrend ? 0.26 : 0.38), W * 0.17);
      numPx = Math.max(14, Math.min(120, numPx));
      const labelPx = Math.max(11, Math.min(20, numPx * 0.36));
      const pillPx = Math.max(10.5, Math.min(16, numPx * 0.3));
      el.style.setProperty('--ob-num', numPx.toFixed(1) + 'px');
      el.style.setProperty('--ob-label', labelPx.toFixed(1) + 'px');
      el.style.setProperty('--ob-pill', pillPx.toFixed(1) + 'px');
      const pad = layout === 'row' ? Math.max(6, Math.min(14, H * 0.14)) : Math.max(8, Math.min(18, Math.min(W, H) * 0.09));
      el.style.setProperty('--ob-pad', pad.toFixed(0) + 'px');

      const ruleSr = c.style.numColor === 'rule' ? (this.ruleStatus(r.current.value) || {}).sr : '';
      // Details on hover: screen readers hear them with the card (its text is inside role="img", so the tip alone says nothing).
      const details = c.compare.details ? this.detailLines(r, comps, label, big) : null;
      const aria = [label, sub, big + (ruleSr ? ', ' + ruleSr : '')].concat(pills.map(x => x.sr), [partsSr, prog && prog.sr, this.insightText, noTrend]).filter(Boolean).join(', ') +
        (details && details.length > 1 ? '. Details: ' + details.slice(1).join('; ') : '');
      // The big number and the stripe can take the first comparison's status color; the change keeps its arrow and
      // words, so the color is never the only sign.
      const status = s.numColor === 'status' || s.stripe === 'status' ? this.firstStatus(comps) : null;
      const rule = s.numColor === 'rule' ? this.ruleStatus(r.current.value) : null;
      const numStyle = (s.numColor === 'status' && status && status !== 'neutral') ? ' style="color:' + this.statusColor(status) + '"'
        : rule && rule.status !== 'neutral' ? ' style="color:' + this.statusColor(rule.status) + '"' : '';
      // The rule's mark: ✓ at or past the good level, ! at or past the warning level, so color is never the only sign.
      const ruleMark = rule && rule.status !== 'neutral' ? '<span class="ob-rule ob-rule-' + rule.status + '" aria-hidden="true" style="color:' + this.statusColor(rule.status) + '">' + (rule.status === 'good' ? '✓' : '!') + '</span>' : '';
      const stripeColor = s.stripe === 'accent' ? s.accent : s.stripe === 'status' ? (status && status !== 'neutral' ? CF.text[status] : s.muted) : '';
      const text = '<div class="ob-text' + (notes.length ? ' ob-has-note' : '') + '"' + (details ? ' tabindex="0"' : '') + '>' +
        (label ? '<div class="ob-label">' + esc(label) + '</div>' : '') +
        (sub ? '<div class="ob-sub">' + esc(sub) + '</div>' : '') +
        '<div class="ob-num" aria-hidden="true"' + numStyle + '>' + esc(big) + ruleMark + '</div>' +
        ((layout !== 'row' || below) && pill ? '<div class="' + changeCls + '">' + pill + '</div>' : '') +
        (layout !== 'row' || below ? parts + progress : '') +
        // Long notes scroll inside a capped box, so they can't push the trend out of a small card.
        (notes.length ? '<div class="ob-note" tabindex="0" title="' + esc(notes.join('\n')) + '">' + notes.map(esc).join('<br>') + '</div>' : '') +
        '</div>';
      // Several points but fewer than two values (the rest missing) also count as nothing to draw.
      const trend = showTrend && !trendGone ? '<div class="ob-trend"></div>' : noTrend ? '<div class="ob-trend-empty" aria-hidden="true">' + esc(noTrend) + '</div>' : '';
      const right = layout === 'row' && !below && (pill || parts || progress) ? '<div class="ob-right' + (pills.length > 1 ? ' ob-two-right' : '') + '">' + (pill ? '<div class="' + changeCls + '">' + pill + '</div>' : '') + parts + progress + '</div>' : '';
      const stripe = stripeColor ? '<div class="ob-stripe" style="background:' + stripeColor + '"></div>' : '';
      el.innerHTML = '<div class="ob-card' + (stripe ? ' ob-has-stripe' : '') + '" role="img" aria-label="' + esc(aria) + '">' + stripe + text + trend + right + '</div><div class="ob-tip" role="tooltip" hidden></div><div class="ob-sr ob-live" aria-live="polite"></div>' + tools;
      this.fitNumber();
      if (layout === 'row' && (pill || parts || progress) && !below && this.pillsCrowded()) return this.render(true);
      if (showTrend && !trendGone) this.drawTrend(c.trend.cumulative && c.trend.kind !== 'updown' ? this.cumulate(r) : r);
      if (details) this.hoverDetails(details);
      this.wire();
    }

    // One card per member of the Detail field picked in Format: a header with the card's label and subtitle, then a
    // grid of cards, each a full card (same settings) over its member's rows. Columns are picked so cards keep a
    // card-like shape; when they would get too small, fewer show and the grid says how many of how many.
    renderMulti(tools) {
      const c = this.cfg, s = c.style, d = this.data, el = this.root;
      el.className = 'ob ob-multi ob-align-' + s.align + (this.authoring ? ' ob-authoring' : '');
      el.style.setProperty('--ob-accent', s.accent);
      el.style.setProperty('--ob-text', s.text);
      el.style.setProperty('--ob-muted', s.muted);
      el.style.setProperty('--ob-bg', s.background);
      // The picked card's ✓ sits on the accent: the background color if it reads at 4.5:1, else black or white.
      const hex = v => /^#[0-9a-f]{6}$/i.test(v);
      if (hex(s.accent)) el.style.setProperty('--ob-pick-fg', hex(s.background) && contrast(s.background, s.accent) >= 4.5 ? s.background : contrast('#ffffff', s.accent) >= contrast('#000000', s.accent) ? '#ffffff' : '#000000');
      el.style.fontFamily = FONTS[s.font] || FONTS.system;
      this.extras = null;
      const groups = new Map();
      for (const row of d.rows) {
        if (!groups.has(row.group)) groups.set(row.group, []);
        groups.get(row.group).push(row);
      }
      const make = (name, rows) => {
        const k = new Card(null);
        k.isChild = true;
        k.params = this.params;
        k.cfg = JSON.parse(JSON.stringify(c));
        k.cfg.label = Object.assign(k.cfg.label, { show: true, sub: '' });
        k.memberName = name;
        // Each card's own number format, from its own rows: one card per measure (Measure Names on Detail) keeps
        // Sales in dollars and Quantity as a count.
        const own = rows.find(x => x.fmt != null);
        const samples = own ? Object.assign({}, d.samples, { value: own.fmt }) : d.samples;
        const natives = own ? Object.assign({}, d.natives, { value: own.num }) : d.natives;
        k.data = Object.assign({}, d, { rows, rowCount: rows.length, samples, natives, has: Object.assign({}, d.has, { group: false }) });
        k.tuples = rows.map(x => x.tuple).filter(t => t != null);
        const out = k.compute();
        k.sortValue = out.r.current.value;
        k.points = out.r.points;
        k.name = name;
        return k;
      };
      let kids = Array.from(groups.entries()).map(([name, rows]) => make(name, rows));
      const val = k => (k.sortValue != null && isFinite(k.sortValue) ? k.sortValue : null);
      const sort = c.multi.sort;
      if (sort === 'name') kids.sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
      else if (sort !== 'data') kids.sort((a, b) => (val(a) == null) - (val(b) == null) || (sort === 'value-asc' ? val(a) - val(b) : val(b) - val(a)));
      const totalCount = kids.length;
      // Measures (Measure Names on Detail) are in different units: no All card, rank or share, which would add or
      // compare dollars with counts.
      const measures = /^measure names$/i.test(String(c.multi.field).trim());
      // Rank and share, over every member (not only those shown).
      if ((c.multi.rank || c.multi.share) && !measures) {
        const lower = c.compare.better === 'lower';
        const ranked = kids.filter(k => val(k) != null).slice().sort((a, b) => lower ? val(a) - val(b) : val(b) - val(a));
        const n = this.cfg.number;
        const adds = !d.has.divide && this.adds(n.valueAdds, n.valueAddsFor, d.fields.value.name);
        const whole = ranked.reduce((t, k) => t + val(k), 0);
        const canShare = c.multi.share && adds && whole > 0 && ranked.every(k => val(k) >= 0);
        kids.forEach(k => {
          const bits = [];
          // Ties share a rank: 1 more than the number of members strictly better.
          const i = ranked.indexOf(k);
          // Values within rounding noise (a billionth of the larger) count as equal.
          const beats = (o, x) => { const gap = lower ? val(x) - val(o) : val(o) - val(x); return gap > 1e-9 * Math.max(Math.abs(val(o)), Math.abs(val(x))); };
          const better = i < 0 ? 0 : ranked.filter(o => beats(o, k)).length;
          if (c.multi.rank && i >= 0) bits.push('#' + (better + 1) + ' of ' + ranked.length);
          if (canShare && val(k) != null) bits.push(this.pct(val(k) / whole, val(k) / whole < 0.1 ? 1 : 0) + ' of all');
          k.memberSub = bits.join(' · ');
        });
      }
      const withAll = c.multi.total && !measures;
      if (withAll) { const all = make('All', d.rows); all.isAllCard = true; kids.unshift(all); }
      const label = c.label.show ? (this.fill(c.label.text) || this.defaultLabel()) : '';
      const sub = this.fill(c.label.sub).trim();
      const header = label || sub ? '<div class="ob-multi-head">' + (label ? '<div class="ob-label">' + esc(label) + '</div>' : '') + (sub ? '<div class="ob-sub">' + esc(sub) + '</div>' : '') + '</div>' : '';
      const notes = [];
      if (this.authoring && d.unresolved && d.unresolved.length) notes.push('A field on the Marks card wasn\'t found in the sheet\'s data. The first card lists which.');
      el.innerHTML = '<div class="ob-multi-wrap">' + header + '<div class="ob-grid" role="' + (c.multi.select ? 'group' : 'list') + '" aria-label="' + esc(label || 'Cards') + '"></div><div class="ob-more" hidden></div><div class="ob-sr ob-multi-live" aria-live="polite"></div></div><div class="ob-tip" role="tooltip" hidden></div>' + tools;
      const grid = el.querySelector('.ob-grid');
      const more = el.querySelector('.ob-more');
      const GAP = 8, row = s.layout === 'row';
      // Cards keep their layout's shape: a compact row is wide and short, the others about 1.7 wide per 1 high.
      const MINW = row ? 170 : 100, MINH = row ? 56 : 84, SHAPE = row ? 4 : 1.7;
      // The layout for n cards: the column count whose cards come closest to the shape, all big enough, with few
      // empty places in the last row (4 cards make 2 by 2, not 3 and 1).
      const fit = n => {
        const GW = grid.clientWidth, GH = grid.clientHeight;
        let best = null;
        for (let cols = 1; cols <= n; cols++) {
          const rows = Math.ceil(n / cols);
          const cw = (GW - GAP * (cols - 1)) / cols, ch = (GH - GAP * (rows - 1)) / rows;
          if (cw < MINW || ch < MINH) continue;
          const score = Math.abs(Math.log((cw / ch) / SHAPE)) + 0.5 * (rows * cols - n) / cols;
          if (!best || score < best.score) best = { cols, rows, cw, ch, score };
        }
        return best;
      };
      const want = Math.min(kids.length, c.multi.max + (withAll ? 1 : 0));
      let members = k => k - (withAll ? 1 : 0);
      let n = want, lay = fit(n);
      while (!lay && n > 1) lay = fit(--n);
      // Fewer than all: the "Showing" line takes room too, so fit again with it in place.
      if (members(n) < totalCount) {
        more.hidden = false;
        more.textContent = 'Showing ' + members(n) + ' of ' + totalCount;
        lay = fit(n);
        while (!lay && n > 1) lay = fit(--n);
        more.textContent = 'Showing ' + Math.max(0, members(n)) + ' of ' + totalCount;
      }
      // Room for one card only: a member, not All alone ("Showing 0 of 4" says nothing).
      if (withAll && n === 1 && totalCount > 0) {
        kids.shift();
        members = k => k;
        more.textContent = 'Showing 1 of ' + totalCount;
        more.hidden = totalCount === 1;
      }
      if (!lay) lay = { cols: 1, rows: 1, cw: grid.clientWidth, ch: grid.clientHeight };
      kids = kids.slice(0, n);
      grid.style.gridTemplateColumns = 'repeat(' + lay.cols + ', minmax(0, 1fr))';
      grid.style.gridAutoRows = Math.floor(lay.ch) + 'px';
      // Every trend on one scale, so a taller line means a bigger number across the cards.
      let shared = null;
      // Measures are in different units, so each trend keeps its own scale.
      if (c.multi.sameScale && !measures) {
        const vals = [];
        kids.forEach(k => k.points.forEach(p => { if (p.value != null && isFinite(p.value)) vals.push(p.value); }));
        if (vals.length) shared = { lo: Math.min.apply(null, vals), hi: Math.max.apply(null, vals) };
      }
      const pick = c.multi.select;
      const isAll = k => !!k.isAllCard;
      this.picked = this.picked || new Set();
      // Members no longer in the data can't stay picked.
      for (const name of Array.from(this.picked)) if (!groups.has(name)) this.picked.delete(name);
      grid.innerHTML = kids.map(k => '<div class="ob-cell' + (pick ? ' ob-pickable' : '') + (pick && this.picked.has(k.name) && !isAll(k) ? ' ob-picked' : '') + '" role="' + (pick ? 'button' : 'listitem') + '"' +
        (pick ? ' tabindex="0" aria-pressed="' + (this.picked.has(k.name) && !isAll(k)) + '"' : '') + '><div class="ob-cellroot"></div></div>').join('');
      const roots = grid.querySelectorAll('.ob-cellroot');
      kids.forEach((k, i) => {
        k.root = roots[i];
        k.shared = shared;
        // Author notes go on the first card only, so a setup problem shows once.
        k.showNotes = this.authoring && i === 0;
        k.render();
      });
      if (notes.length && this.authoring) more.insertAdjacentHTML('beforebegin', '<div class="ob-note">' + notes.map(esc).join('<br>') + '</div>');
      this.kids = kids;
      if (pick) this.wirePick(grid, kids, isAll);
      this.wire();
    }

    // Clicking a card in the grid selects its marks in Tableau, which runs the dashboard's actions. Click it again, the
    // All card, or the empty space to clear. Ctrl or Cmd adds or removes a card. Enter or Space does the same as a
    // click; Escape clears.
    wirePick(grid, kids, isAll) {
      const cells = Array.from(grid.querySelectorAll('.ob-cell'));
      const send = () => {
        const ids = [];
        kids.forEach(k => { if (!isAll(k) && this.picked.has(k.name)) ids.push(...k.tuples); });
        const opt = (tableau.SelectOptions && tableau.SelectOptions.Simple) || 'select-options-simple';
        cells.forEach((el, i) => { const on = !isAll(kids[i]) && this.picked.has(kids[i].name); el.classList.toggle('ob-picked', on); el.setAttribute('aria-pressed', on); });
        const live = this.root.querySelector('.ob-multi-live');
        if (live) live.textContent = this.picked.size ? 'Selected: ' + Array.from(this.picked).join(', ') : 'Selection cleared';
        try {
          const p = this.ws.selectTuplesAsync(ids, opt);
          if (p && p.catch) p.catch(() => {});
        } catch (e) { /* this Tableau can't select from an extension */ }
      };
      const toggle = (i, add) => {
        const k = kids[i];
        if (isAll(k)) this.picked.clear();
        else if (add) { if (this.picked.has(k.name)) this.picked.delete(k.name); else this.picked.add(k.name); }
        else if (this.picked.has(k.name) && this.picked.size === 1) this.picked.clear();
        else { this.picked.clear(); this.picked.add(k.name); }
        send();
      };
      cells.forEach((el, i) => {
        el.addEventListener('click', e => toggle(i, e.ctrlKey || e.metaKey));
        el.addEventListener('keydown', e => {
          if (e.target !== el) return;
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i, e.ctrlKey || e.metaKey); }
          else if (e.key === 'Escape' && this.picked.size) { this.picked.clear(); send(); }
        });
      });
      grid.addEventListener('click', e => { if (e.target === grid && this.picked.size) { this.picked.clear(); send(); } });
    }

    // Compact row: whether the change pills, their words or the second line run past the card's edge or into the number.
    pillsCrowded() {
      const card = this.root.querySelector('.ob-card').getBoundingClientRect();
      const num = this.root.querySelector('.ob-num').getBoundingClientRect();
      return Array.from(this.root.querySelectorAll('.ob-right .ob-pill, .ob-right .ob-ctx, .ob-right .ob-parts, .ob-right .ob-progress-text, .ob-right .ob-insight > div')).some(p => {
        const b = p.getBoundingClientRect();
        return b.right > card.right + 0.5 || b.left < num.right - 0.5;
      });
    }

    // One change pill: { html, sr }. x is a comparison from compute(). The tolerance can turn the color neutral, but the
    // arrow and amount always show the real change; screen readers hear "within 2%" so the gray has words too.
    pill(x, to, r) {
      const c = this.cfg;
      const ch = x.ch;
      const vf = this.valueFormat();
      const tol = this.toleranceFor(x.kind);
      const cls = R.classify(ch, { better: c.compare.better, tolerance: tol, points: !!vf.percent });
      const status = cls.status;
      const sym = ch.dir > 0 ? '▲' : ch.dir < 0 ? '▼' : '–';
      const pctTxt = ch.pct == null ? '' : this.pct(Math.abs(ch.pct), Math.abs(ch.pct) < 0.1 ? 1 : (Math.abs(ch.pct) >= 10 ? 0 : 1));
      // A percentage KPI changes by points: 12.7% vs 9.1% is "+3.6 pts", not "+39.6%".
      // The arrow carries the sign, so the amounts are shown without one.
      const ad = Math.abs(ch.diff);
      const diffTxt = vf.percent ? R.formatNumber(ad, Object.assign({}, vf, { suffix: '' })).replace(/%$/, '') + ' pts' : this.fmt(ad);
      const show = c.compare.show === 'auto' ? (vf.percent ? 'diff' : 'pct') : c.compare.show;
      const txt = show === 'diff' || !pctTxt ? diffTxt : show === 'both' ? pctTxt + ' (' + diffTxt + ')' : pctTxt;
      // The author's words go on the only comparison, or on the prior period's when both show.
      const own = to !== 'both' || x.kind === 'prior' ? this.fill(c.compare.text) : '';
      const ctx = (own || (x.kind === 'target' ? 'vs target' : r.mode === 'last' ? 'vs previous' : 'vs prior period')) +
        (c.compare.showValue && x.cmp != null ? ' (' + this.fmt(x.cmp) + ')' : '');
      const word = ch.dir > 0 ? 'up' : ch.dir < 0 ? 'down' : 'no change';
      const within = cls.within ? ', within ' + (vf.percent ? tol + ' pts' : tol + '%') : '';
      const sr = word + (ch.dir ? ' ' + txt : '') + ' ' + ctx + within + (CF.word[status] ? ', ' + CF.word[status] : '');
      const fg = c.style.change === 'text' ? this.statusColor(status) : CF.text[status];
      const html = '<span class="ob-pill ob-' + status + (cls.within ? ' ob-within' : '') + '" style="--ob-pill-bg:' + CF.bg[status] + ';--ob-pill-fg:' + fg + '"><span aria-hidden="true">' + sym + ' ' + esc(ch.dir ? txt : (show === 'diff' ? diffTxt : '0%')) + '</span></span>' +
        (ctx ? '<span class="ob-ctx" aria-hidden="true">' + esc(ctx) + '</span>' : '') + srOnly(sr);
      return { html, sr };
    }

    // The second line's own change vs the prior period: { html, sr } in gray with an arrow, or { note } for authors
    // when it can't show. It follows the comparison the card makes, so it shows only when that is the prior period.
    partChange(key, r, to) {
      if (to !== 'prior' && to !== 'both') return { note: this.authoring ? 'The second line\'s change compares with the prior period, so it shows only when Compare to is the prior period.' : '' };
      if (!r.prior) return null;
      const ch = R.change(key === 'divide' ? r.current.den : r.current.num, key === 'divide' ? r.prior.den : r.prior.num);
      if (!ch || ch.pct == null) return null;
      const a = Math.abs(ch.pct);
      const pct = this.pct(a, a < 0.1 ? 1 : (a >= 10 ? 0 : 1));
      const sym = ch.dir > 0 ? '▲' : ch.dir < 0 ? '▼' : '–';
      const word = ch.dir > 0 ? 'up ' + pct : ch.dir < 0 ? 'down ' + pct : 'no change';
      const ctx = r.mode === 'last' ? 'vs previous' : 'vs prior period';
      return { html: '<span class="ob-part-ch" aria-hidden="true">' + sym + ' ' + esc(ch.dir ? pct : '0%') + '</span>', sr: word + ' ' + ctx };
    }

    // Progress toward the target: { html, sr } or { note } for authors. Days are whole days, the range's start and end
    // included; "now" is the As of date parameter, else today (in the viewer's time zone).
    progressInfo(r) {
      const pg = this.cfg.progress;
      const cur = r.current.value, tgt = r.target;
      if (cur == null || !isFinite(cur)) return null;
      if (tgt == null || !isFinite(tgt) || tgt === 0) return { note: this.authoring ? 'Progress toward the target needs a target that isn\'t 0: set one in Format → Comparison.' : '' };
      const share = cur / tgt;
      const pctTxt = v => this.pct(v, 0);
      const fill = Math.max(0, Math.min(1, share));
      // Pacing: how far through the range "now" is.
      let pace = null, paceNote = '';
      const p = name => this.params.find(x => x.name === name);
      const n = this.cfg.number;
      const adds = !this.data.has.divide && this.adds(n.valueAdds, n.valueAddsFor, this.data.fields.value.name);
      if (pg.startParam || pg.endParam) {
        const s0 = pg.startParam && p(pg.startParam) ? dateParamTime(p(pg.startParam).raw) : null;
        const s1 = pg.endParam && p(pg.endParam) ? dateParamTime(p(pg.endParam).raw) : null;
        let now;
        if (pg.asOfParam) now = p(pg.asOfParam) ? dateParamTime(p(pg.asOfParam).raw) : null;
        else { const d = new Date(); now = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
        if (s0 == null || s1 == null || now == null) paceNote = 'Pacing needs the range\'s start and end date parameters' + (pg.asOfParam ? ' and the As of date parameter' : '') + ', and each must hold a date.';
        else if (s1 < s0) paceNote = 'Pacing: the range ends before it starts.';
        else {
          const DAY = 86400000;
          const total = Math.round((s1 - s0) / DAY) + 1;
          const done = Math.max(0, Math.min(total, Math.round((now - s0) / DAY) + 1));
          pace = { total, done, expected: done / total };
        }
      }
      if (pace && !adds) paceNote = 'Pacing is for a total that builds up over the range, so a ratio or a value that doesn\'t add up gets no pace mark.';
      // A projection only makes sense for a total: a ratio or an average doesn't grow with the days.
      let proj = null;
      if (pace && adds && pace.done > 0 && pace.done < pace.total) proj = cur * pace.total / pace.done;
      const line = pctTxt(share) + ' of ' + this.fmt(tgt) + ' target';
      const sr = [pctTxt(share) + ' of the ' + this.fmt(tgt) + ' target'];
      let projTxt = '';
      if (proj != null) {
        const ch = R.change(proj, tgt);
        const sym = ch.dir > 0 ? '▲' : ch.dir < 0 ? '▼' : '–';
        const a = ch.pct == null ? '' : this.pct(Math.abs(ch.pct), 0);
        projTxt = 'On pace for ' + this.fmt(proj) + (a ? ' (' + sym + ' ' + a + ' vs target)' : '');
        sr.push('on pace for ' + this.fmt(proj) + (a ? ', ' + a + (ch.dir > 0 ? ' above' : ch.dir < 0 ? ' below' : ' at') + ' target' : ''));
      }
      // The pace mark is for a total too: a ratio isn't expected to build up over the days.
      if (pace && adds) sr.push(pctTxt(pace.expected) + ' of the range has passed');
      const mark = pace && adds ? '<span class="ob-pace" style="left:' + (pace.expected * 100).toFixed(2) + '%"></span>' : '';
      const html = '<div class="ob-progress">' +
        '<div class="ob-track" aria-hidden="true"><span class="ob-fill" style="width:' + (fill * 100).toFixed(2) + '%"></span>' + mark + '</div>' +
        '<div class="ob-progress-text" aria-hidden="true">' + esc(line) + (projTxt ? '<br>' + esc(projTxt) : '') + '</div></div>';
      return { html, sr: sr.join(', '), note: this.authoring ? paceNote : '', pace, proj, share };
    }

    // The big number against the levels set in Format: { status: 'good' | 'bad' | 'neutral', sr }. With Higher is
    // better, good is at or above Good at and bad at or below Warn at; with Lower is better, the other way round. The
    // levels are in the units the card shows (a percentage as 12 for 12%).
    ruleStatus(v) {
      const s = this.cfg.style;
      if (v == null || !isFinite(v)) return null;
      const lvl = x => (x === '' || x == null || !isFinite(Number(x)) ? null : Number(x) / (this.valueFormat().percent ? 100 : 1));
      const good = lvl(s.goodAt), bad = lvl(s.badAt);
      const lower = this.cfg.compare.better === 'lower';
      const past = (a, b) => (lower ? a <= b : a >= b);
      const under = (a, b) => (lower ? a >= b : a <= b);
      if (good != null && past(v, good)) return { status: 'good', sr: 'at or past the good level, ' + this.fmt(good) };
      if (bad != null && under(v, bad)) return { status: 'bad', sr: 'at or past the warning level, ' + this.fmt(bad) };
      return { status: 'neutral', sr: '' };
    }

    // The lines about the latest point, as HTML; their words go to screen readers through this.insightText.
    // "Dec 20, 2020 was the lowest since Aug 30, 2020." / "Dec 20, 2020: 3rd drop in a row." /
    // "! Dec 20, 2020: an unusual drop, about 4 times the usual change." The ! and the words carry the meaning.
    insightHtml(r) {
      this.insightText = '';
      const o = this.cfg.insight;
      if (!(o.sentence || o.unusual) || !this.data.has.date) return '';
      // About the big number's range: with Period, the trend up to its last point in the selected range, never the
      // weeks after it. A period known to be partial (cut by the range) is skipped: a short week isn't a real low.
      let pts = r.points;
      if (this.data.has.period) {
        let lastCur = -1;
        pts.forEach((p, i) => { if (p.cur) lastCur = i; });
        if (lastCur >= 0) pts = pts.slice(0, lastCur + 1);
      }
      const ins = R.insight(pts, { skipPartial: true });
      if (!ins) return '';
      const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
      const lines = [];
      if (o.sentence) {
        if (ins.record) {
          const w = ins.record.kind === 'high' ? 'highest' : 'lowest';
          lines.push({ text: ins.at + ' was the ' + w + (ins.record.since ? ' since ' + ins.record.since : ' in the trend') + '.' });
        } else if (ins.streak) lines.push({ text: ins.at + ': ' + ord(ins.streak.n) + (ins.streak.dir > 0 ? ' rise' : ' drop') + ' in a row.' });
      }
      if (o.unusual && ins.unusual) {
        const t = ins.unusual.times;
        lines.push({ flag: true, text: ins.at + ': an unusual ' + (ins.unusual.dir > 0 ? 'rise' : 'drop') + ', about ' + (t >= 10 ? String(Math.round(t)) : t.toFixed(1).replace(/\.0$/, '').replace('.', this.seps().decimal)) + ' times the usual change.' });
      }
      if (!lines.length) return '';
      this.insightText = lines.map(l => (l.flag ? 'Unusual: ' : '') + l.text).join(' ');
      return '<div class="ob-insight" aria-hidden="true">' + lines.map(l => '<div' + (l.flag ? ' class="ob-flag"><b>!</b> ' : '>') + esc(l.text) + '</div>').join('') + '</div>';
    }

    // Whether one target fits every trend point: a ratio, or a value that doesn't add up across rows. A total's target
    // is for the whole range, so it would mislead next to each week.
    targetFitsPoints() {
      const d = this.data, n = this.cfg.number;
      if (!d || !d.has.value) return false;
      return !!d.has.divide || !this.adds(n.valueAdds, n.valueAddsFor, d.fields.value.name);
    }

    // A status color to use on the card's own background: the dark text color when it reads 4.5:1 there, else the
    // light pill color (a dark background), else the card's text color.
    statusColor(status) {
      const bgc = this.cfg.style.background;
      const fg = CF.text[status];
      return contrast(fg, bgc) >= 4.5 ? fg : contrast(CF.bg[status], bgc) >= 4.5 ? CF.bg[status] : this.cfg.style.text;
    }

    // The first comparison's status ('good', 'bad', 'neutral') or null when there is none.
    firstStatus(comps) {
      const x = comps[0];
      if (!x) return null;
      const cls = R.classify(x.ch, { better: this.cfg.compare.better, tolerance: this.toleranceFor(x.kind), points: !!this.valueFormat().percent });
      return cls ? cls.status : null;
    }

    // The numbers behind the card, one line each, for Show details on hover. Only words the card already shows or
    // plain words like "Prior period": never field or parameter names.
    detailLines(r, comps, label, big) {
      const out = [(label ? label + ': ' : '') + big];
      const vf = this.valueFormat();
      comps.forEach(x => {
        const name = x.kind === 'target' ? 'Target' : r.mode === 'last' ? 'Previous' : 'Prior period';
        const ch = x.ch;
        const sign = ch.dir > 0 ? '+' : ch.dir < 0 ? '−' : '';
        const diff = vf.percent ? R.formatNumber(Math.abs(ch.diff), Object.assign({}, vf, { suffix: '' })).replace(/%$/, '') + ' pts' : this.fmt(Math.abs(ch.diff));
        const pct = ch.pct == null || vf.percent ? '' : ' (' + sign + this.pct(Math.abs(ch.pct), 1) + ')';
        out.push(name + ': ' + this.fmt(x.cmp) + ', change ' + sign + diff + pct);
      });
      if (this.cfg.parts.show !== 'none') {
        const key = this.cfg.parts.show === 'divide' ? 'divide' : 'value';
        const f = this.data.fields[key];
        const v = key === 'divide' ? r.current.den : r.current.num;
        const pv = r.prior ? (key === 'divide' ? r.prior.den : r.prior.num) : null;
        if (f && v != null) out.push((this.fill(this.cfg.parts.text) || this.fieldWord(f) || 'Value') + ': ' + R.formatNumber(v, this.partFormat(key)) + (pv != null ? ', prior ' + R.formatNumber(pv, this.partFormat(key)) : ''));
      }
      return out;
    }

    // Shows the detail lines while the pointer is on the card's text, or it has keyboard focus.
    hoverDetails(lines) {
      const tip = this.root.querySelector('.ob-tip');
      const area = this.root.querySelector('.ob-text');
      if (!tip || !area) return;
      const show = () => {
        tip.innerHTML = lines.map(esc).join('<br>');
        tip.classList.add('ob-tip-details');
        tip.hidden = false;
        const a = area.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = Math.max(4, Math.min(window.innerWidth - tw - 4, a.left));
        let top = a.bottom + 6;
        if (top + th > window.innerHeight - 4) top = Math.max(4, a.top - th - 6);
        tip.style.left = left + 'px'; tip.style.top = top + 'px';
      };
      const hide = () => { tip.hidden = true; tip.classList.remove('ob-tip-details'); };
      area.addEventListener('pointerenter', show);
      area.addEventListener('pointerleave', hide);
      area.addEventListener('focus', show);
      area.addEventListener('blur', hide);
    }

    message(t) {
      return '<div class="ob-card ob-empty"><div class="ob-msg">' + esc(t) + '</div></div>';
    }

    // Shrinks the big number until it fits the card's width.
    fitNumber() {
      const n = this.root.querySelector('.ob-num');
      if (!n) return;
      for (let i = 0; i < 6 && n.scrollWidth > n.clientWidth + 1; i++) {
        const cur = parseFloat(getComputedStyle(n).fontSize);
        n.style.fontSize = Math.max(10, cur * (n.clientWidth / n.scrollWidth) * 0.98) + 'px';
      }
      // Height: the size follows the card's height, but extra lines (progress, a second line, a sentence) can still
      // push the text past the card's bottom. Then the number shrinks until they fit. Not when the author fixed the
      // size, and not in the compact row, whose text sits side by side.
      const card = this.root.querySelector('.ob-card'), text = this.root.querySelector('.ob-text');
      if (!card || !text || this.cfg.style.numberSize || this.cfg.style.layout === 'row') return;
      // With a trend below, it fills to the edge; without one, the text keeps about the card's top padding as a margin.
      const cs = getComputedStyle(card);
      const room = card.querySelector('.ob-trend') ? parseFloat(cs.paddingBottom || 0) : Math.max(parseFloat(cs.paddingBottom || 0), parseFloat(cs.paddingTop || 0) * 0.75);
      const bottom = () => card.getBoundingClientRect().bottom - parseFloat(cs.borderBottomWidth || 0) - room;
      for (let i = 0; i < 6; i++) {
        const over = text.getBoundingClientRect().bottom - bottom();
        if (over <= 0.5) break;
        const cur = parseFloat(getComputedStyle(n).fontSize);
        if (cur <= 14) break;
        // The number's line takes about 1.34 times its font size (line height and margins).
        n.style.fontSize = Math.max(14, cur - over / 1.3) + 'px';
      }
    }

    wire() {
      const g = this.root.querySelector('.ob-gear');
      if (g) g.addEventListener('click', () => this.openFormat());
    }

    // ---------- trend ----------

    drawTrend(r) {
      const box = this.root.querySelector('.ob-trend');
      const card = this.root.querySelector('.ob-card');
      if (!box || !card) return;
      const t = this.cfg.trend;
      const s = this.cfg.style;
      const behind = s.layout === 'behind';
      const pts = r.points;
      const cb = card.getBoundingClientRect();
      let w, h, top = 0;
      if (behind) {
        w = cb.width; h = cb.height;
        const num = this.root.querySelector('.ob-num').getBoundingClientRect();
        // The area starts under the big number and fills the rest of the card, behind the change and parts.
        top = Math.min(h * 0.7, Math.max(h * 0.3, num.bottom - cb.top + 2));
      } else {
        const bb = box.getBoundingClientRect();
        w = bb.width; h = bb.height;
      }
      if (w < 30 || h < 14) { box.remove(); return; }
      const vals = pts.map(p => p.value).filter(v => v != null && isFinite(v));
      if (vals.length < 2) { box.remove(); return; }
      // Extra lines: a trailing average, the prior range laid over the current one, and the target. They widen the
      // scale only when they are on, so they are never cut off.
      const ok = v => v != null && isFinite(v);
      if (t.kind === 'updown') return this.drawUpDown(box, pts, w, h, top, s);
      const avgVals = t.avg >= 2 && !r.cumulative ? R.movingAverage(pts, t.avg, this.data.has.divide, this.cfg.number.multiply) : null;
      const ghost = t.ghost ? (r.ghost || []).filter(g => ok(g.value) && g.at < pts.length) : [];
      // A running total ends at the range's total, so a total's target fits it as a line too.
      const tgt = t.targetLine && (r.cumulative ? !!this.data.has.value : this.targetFitsPoints()) && ok(r.target) ? r.target : null;
      const extra = (avgVals || []).filter(ok).concat(ghost.map(g => g.value), tgt != null ? [tgt] : []);
      // A legend strip above the trend names the extra lines, when the trend is tall enough to spare it.
      const keys = [];
      const sample = (stroke, dash, op) => '<svg width="14" height="4" aria-hidden="true"><line x1="0" x2="14" y1="2" y2="2" style="stroke:' + stroke + '" stroke-width="1.8" stroke-opacity="' + op + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/></svg>';
      if (ghost.length) keys.push('<span class="ob-key">' + sample(s.accent, '2 2', 0.8) + 'Prior period</span>');
      if (avgVals && avgVals.some(ok)) keys.push('<span class="ob-key">' + sample('var(--ob-muted)', '', 0.9) + t.avg + '-point average</span>');
      if (tgt != null) keys.push('<span class="ob-key">' + sample('var(--ob-muted)', '4 3', 1) + 'Target</span>');
      // No legend in the compact row: its trend is too small. Hovering and screen readers still name each line.
      const legendH = keys.length && !behind && s.layout !== 'row' && h >= 50 ? 15 : 0;
      if (legendH) top = legendH;
      const bars = t.kind === 'bar';
      // Bars always start at zero: a bar's length is its value, so a cut-off scale would mislead.
      const zero = bars || t.zero;
      let lo = Math.min.apply(null, vals.concat(extra)), hi = Math.max.apply(null, vals.concat(extra));
      // In a grid of members with one scale, every card's trend spans the same range.
      if (this.shared) { lo = Math.min(lo, this.shared.lo); hi = Math.max(hi, this.shared.hi); }
      if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      const edge = s.frame === 'card' && s.layout !== 'row';
      let padX = t.dot || t.extremes ? 6 : (edge ? 0 : 4);
      const padY = Math.max(3, Math.min(8, h * 0.08));
      // Points sit by date when every point has one, so a missing week leaves a wider gap; otherwise evenly.
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      const byTime = pts.every(p => typeof p.t === 'number' && isFinite(p.t)) && t1 > t0;
      // Bars: each is 68% of the narrowest gap between points (at most 40px), and the first and last stay whole.
      let bw = 0;
      if (bars) {
        let gap = 1 / (pts.length - 1);
        if (byTime) for (let i = 1; i < pts.length; i++) gap = Math.min(gap, (pts[i].t - pts[i - 1].t) / (t1 - t0));
        bw = Math.min(40, 0.68 * gap * w / (1 + 0.68 * gap));
        // Clear of the frame's rounded corners when the trend runs to the card's edges.
        padX = Math.max(padX, bw / 2 + (edge ? 6 : 1));
        bw = Math.min(bw, 0.68 * gap * (w - 2 * padX));
      }
      const span = w - 2 * padX;
      const x = byTime ? i => padX + span * (pts[i].t - t0) / (t1 - t0) : i => padX + i * span / (pts.length - 1);
      const half = i => (i > 0 ? (x(i) - x(i - 1)) / 2 : (x(1) - x(0)) / 2);
      // With zero on and every value 0 or above, the scale's bottom is the card's edge, so bars and the area rest on it.
      const floor = zero && lo === 0 ? 0 : padY;
      const y = v => top + padY + (h - top - padY - floor) * (1 - (v - lo) / ((hi - lo) || 1));
      const id = 'obg' + (++uid);
      const accent = s.accent;
      let path = '', dash = '', area = '', prev = -1, first = -1, last = -1;
      const mark = t.partial === 'mark';
      const xy = i => x(i).toFixed(1) + ',' + y(pts[i].value).toFixed(1);
      // A missing value breaks the line rather than dropping to zero. With Mark partial periods, a line into or out
      // of a partial point is dashed, so the shape doesn't rest on color.
      // Break at long gaps: when on, a point more than 1.5 times the usual step after the one before starts a new line
      // (no data for the weeks between, rather than a straight line drawn across them). Needs dates on every point.
      const gapAt = new Set();
      if (t.gaps === 'break' && byTime && pts.length > 2) {
        const steps = [];
        for (let i = 1; i < pts.length; i++) steps.push(pts[i].t - pts[i - 1].t);
        const sorted = steps.slice().sort((a, b) => a - b);
        const med = sorted[Math.floor((sorted.length - 1) / 2)];
        steps.forEach((st, k) => { if (med > 0 && st > 1.5 * med) gapAt.add(k + 1); });
      }
      pts.forEach((p, i) => {
        if (p.value == null || !isFinite(p.value)) { prev = -1; return; }
        if (gapAt.has(i)) prev = -1;
        if (prev >= 0) {
          const seg = ' M' + xy(prev) + ' L' + xy(i);
          if (mark && (pts[prev].partial || p.partial)) dash += seg; else path += seg;
        }
        prev = i;
        if (first < 0) first = i;
        last = i;
      });
      if (t.kind === 'area' && t.fill !== 'none') {
        let seg = '';
        let segStart = -1;
        // The area fills down to the card's edge, or to zero when the scale starts at zero (below it, values dip under).
        const base = zero ? y(0).toFixed(1) : h;
        const close = (a, b) => ' L' + x(b).toFixed(1) + ',' + base + ' L' + x(a).toFixed(1) + ',' + base + ' Z';
        pts.forEach((p, i) => {
          const ok = p.value != null && isFinite(p.value);
          // A run of one point has no area to fill.
          if (ok && gapAt.has(i) && segStart >= 0) { if (i - 1 > segStart) area += seg + close(segStart, i - 1); seg = ''; segStart = -1; }
          if (ok) { seg += (segStart < 0 ? ' M' : ' L') + x(i).toFixed(1) + ',' + y(p.value).toFixed(1); if (segStart < 0) segStart = i; }
          if ((!ok || i === pts.length - 1) && segStart >= 0) { const end = ok ? i : i - 1; if (end > segStart || !gapAt.size) area += seg + close(segStart, end); seg = ''; segStart = -1; }
        });
      }
      let svg = '<svg class="ob-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" focusable="false">';
      svg += '<defs><linearGradient id="' + id + '" x1="0" y1="' + top + '" x2="0" y2="' + h + '" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + accent + '" stop-opacity="0.34"/><stop offset="1" stop-color="' + accent + '" stop-opacity="0"/></linearGradient></defs>';
      if (t.shade) {
        const cur = pts.map((p, i) => p.cur ? i : -1).filter(i => i >= 0);
        if (cur.length && cur.length < pts.length) {
          const i0 = cur[0], i1 = cur[cur.length - 1];
          const a = Math.max(0, x(i0) - half(i0)), b = Math.min(w, x(i1) + (i1 < pts.length - 1 ? half(i1 + 1) : half(i1)));
          svg += '<rect class="ob-shade" x="' + a.toFixed(1) + '" y="' + top + '" width="' + (b - a).toFixed(1) + '" height="' + (h - top) + '" fill="' + accent + '" opacity="0.09"/>';
        }
      }
      if (area) svg += '<path class="ob-area" d="' + area.trim() + '" fill="' + (t.fill === 'gradient' ? 'url(#' + id + ')' : accent) + '"' + (t.fill === 'solid' ? ' fill-opacity="0.2"' : '') + '/>';
      const sw = behind ? 1.6 : 2;
      if (bars) {
        // One bar per point from zero; a missing value has no bar. Marked partial periods are outlined and dashed, so
        // the difference is in the shape, not only the shade. With Mark the last point, the last bar is full strength.
        const y0 = y(0);
        if (lo < 0) svg += '<line class="ob-zero" x1="0" x2="' + w + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="' + accent + '" stroke-opacity="0.45" stroke-width="1"/>';
        pts.forEach((p, i) => {
          if (p.value == null || !isFinite(p.value)) return;
          const yv = y(p.value), yt = Math.min(yv, y0), bh = Math.max(1, Math.abs(y0 - yv));
          const part = mark && p.partial;
          // Behind the number the bars are faint, like the area there, so the text on top stays readable.
          const op = (part ? 0.12 : (t.dot && i === last) || !t.dot ? 0.85 : 0.5) * (behind ? 0.4 : 1);
          svg += '<rect class="ob-bar' + (part ? ' ob-partial' : '') + (i === last ? ' ob-last' : '') + '" x="' + (x(i) - bw / 2).toFixed(1) + '" y="' + yt.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="' + Math.min(2, bw / 4).toFixed(1) + '" fill="' + accent + '" fill-opacity="' + op + '"' +
            (part ? ' stroke="' + accent + '" stroke-width="1.2" stroke-dasharray="3 2"' : '') + '/>';
        });
      }
      // The prior range under the main line, faint and dashed; the target as a gray dashed line.
      if (tgt != null) svg += '<line class="ob-target-line" x1="0" x2="' + w + '" y1="' + y(tgt).toFixed(1) + '" y2="' + y(tgt).toFixed(1) + '" style="stroke:var(--ob-muted)" stroke-width="1.2" stroke-dasharray="5 4"/>';
      if (ghost.length > 1) svg += '<path class="ob-ghost" d="' + ghost.map((g, j) => (j ? 'L' : 'M') + x(g.at).toFixed(1) + ',' + y(g.value).toFixed(1)).join(' ') + '" fill="none" stroke="' + accent + '" stroke-opacity="0.55" stroke-width="1.6" stroke-dasharray="2 3" stroke-linecap="round"/>';
      else if (ghost.length === 1) svg += '<circle class="ob-ghost" cx="' + x(ghost[0].at).toFixed(1) + '" cy="' + y(ghost[0].value).toFixed(1) + '" r="2.5" fill="none" stroke="' + accent + '" stroke-opacity="0.7" stroke-width="1.4"/>';
      if (path && !bars) svg += '<path class="ob-line" d="' + path.trim() + '" fill="none" stroke="' + accent + '" stroke-width="' + sw + '" stroke-linejoin="round" stroke-linecap="round"/>';
      if (dash && !bars) svg += '<path class="ob-line ob-partial" d="' + dash.trim() + '" fill="none" stroke="' + accent + '" stroke-width="' + sw + '" stroke-dasharray="3 4" stroke-linecap="round"/>';
      if (mark && !bars) pts.forEach((p, i) => {
        if (p.partial && p.value != null && isFinite(p.value) && !(t.dot && i === last)) svg += '<circle class="ob-partial-dot" cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="3" style="fill:var(--ob-bg)" stroke="' + accent + '" stroke-width="1.5"/>';
      });
      // Highest and lowest: small dots in the muted text color, so they don't read as good or bad. With ties, the most
      // recent one gets the dot; hovering any tied point still says so. The last point keeps its own dot instead.
      const ext = t.extremes ? R.extremes(pts) : null;
      if (ext) [ext.hiAt[ext.hiAt.length - 1], ext.loAt[ext.loAt.length - 1]].forEach((i, k) => {
        if (t.dot && i === last) return;
        svg += '<circle class="ob-extreme ' + (k ? 'ob-lo' : 'ob-hi') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(pts[i].value).toFixed(1) + '" r="2.5" style="fill:var(--ob-muted)" opacity="0.85"/>';
      });
      // The average over the main line, in the muted color, so it reads as context.
      if (avgVals) {
        let ap = '', pen = false;
        avgVals.forEach((v, i) => { if (ok(v)) { ap += (pen ? ' L' : ' M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; } else pen = false; });
        if (ap) svg += '<path class="ob-avg" d="' + ap.trim() + '" fill="none" style="stroke:var(--ob-muted)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>';
      }
      // A point cut off on both sides by gaps would draw nothing: it gets a small dot of its own.
      if (gapAt.size && !bars) pts.forEach((p, i) => {
        const has = j => j >= 0 && j < pts.length && pts[j].value != null && isFinite(pts[j].value);
        if (has(i) && (gapAt.has(i) || !has(i - 1)) && (gapAt.has(i + 1) || !has(i + 1)) && (i !== last || !t.dot)) svg += '<circle class="ob-lone" cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="2" fill="' + accent + '"/>';
      });
      if (t.dot && last >= 0 && !bars) svg += '<circle class="ob-dot" cx="' + x(last).toFixed(1) + '" cy="' + y(pts[last].value).toFixed(1) + '" r="3.5" style="fill:var(--ob-bg)" stroke="' + accent + '" stroke-width="2"/>';
      svg += '<circle class="ob-hover" r="4" fill="' + accent + '" visibility="hidden"/></svg>';
      // Behind the number the legend sits at the bottom corner; on a short trend it is left out (hover still names them).
      box.innerHTML = svg + (keys.length && (legendH || (behind && h >= 50)) ? '<div class="ob-legend" aria-hidden="true">' + keys.join('') + '</div>' : '');
      if (behind) { box.style.position = 'absolute'; box.style.inset = '0'; }
      this.extras = { avg: avgVals, ghost, tgt };
      this.hoverTrend(box, pts, x, y, ext);
    }

    // The running total over the big number's range: with Period, every point of the selected range (even ones the
    // trend hides with Show the last N or Partial periods off), each counting only its days in the range, so the line
    // ends at the big number; otherwise every point shown. A ratio runs as its parts (total top so far over total
    // bottom so far), and so does its prior period. A value that doesn't add up (an average) has no running total:
    // r comes back as is, and authors get a note. Returns a copy of r with cumulative: true.
    canRun() {
      const d = this.data, n = this.cfg.number;
      return !!d.has.value && (!!d.has.divide || this.adds(n.valueAdds, n.valueAddsFor, d.fields.value.name));
    }

    cumulate(r) {
      if (!this.canRun()) return r;
      const mult = this.cfg.number.multiply;
      const ratio = this.data.has.divide;
      const fin = v => v != null && isFinite(v);
      const run = (list, numOf, denOf) => {
        let n = 0, d = 0;
        return list.map(p => {
          if (fin(numOf(p))) n += numOf(p);
          if (ratio && fin(denOf(p))) d += denOf(p);
          return ratio ? (d ? n / d * mult : null) : n * mult;
        });
      };
      if (this.data.has.period && r.range && r.range.points.length) {
        const vals = run(r.range.points, p => p.curNum, p => p.curDen);
        const points = r.range.points.map((p, i) => Object.assign({}, p, { value: vals[i] }));
        const pv = run(r.range.prior, p => p.num, p => p.den);
        const ghost = r.range.prior.map((p, i) => ({ at: i, label: p.label, value: pv[i] }));
        return Object.assign({}, r, { points, ghost, cumulative: true });
      }
      const vals = run(r.points, p => p.num, p => p.den);
      return Object.assign({}, r, { points: r.points.map((p, i) => Object.assign({}, p, { value: vals[i] })), ghost: [], cumulative: true });
    }

    // Up and down blocks: one per point after the first, above the middle line when the point went up from the one
    // before, below when it went down, a short dash when flat. Position carries the direction; green or red (following
    // Higher is better) only repeats it. Hover and the keyboard read each change.
    drawUpDown(box, pts, w, h, top, s) {
      const ok = v => v != null && isFinite(v);
      const edge = s.frame === 'card' && s.layout !== 'row';
      const padX = edge ? 6 : 2;
      const slot = (w - 2 * padX) / pts.length;
      const bw = Math.max(2, Math.min(24, slot * 0.7));
      const mid = top + (h - top) / 2;
      const bh = Math.max(3, Math.min(14, (h - top) / 2 - 3));
      const x = i => padX + slot * (i + 0.5);
      const tol = this.toleranceFor('prior');
      const vf = this.valueFormat();
      let svg = '<svg width="' + w + '" height="' + h + '" aria-hidden="true"><line class="ob-mid" x1="' + padX + '" x2="' + (w - padX) + '" y1="' + mid.toFixed(1) + '" y2="' + mid.toFixed(1) + '" style="stroke:var(--ob-muted)" stroke-width="1" stroke-opacity="0.45"/>';
      const moves = [];
      let up = 0, down = 0;
      for (let i = 1; i < pts.length; i++) {
        if (!ok(pts[i].value) || !ok(pts[i - 1].value)) continue;
        const ch = R.change(pts[i].value, pts[i - 1].value);
        const cls = R.classify(ch, { better: this.cfg.compare.better, tolerance: tol, points: !!vf.percent });
        const color = this.statusColor(cls.status);
        const xi = (x(i) - bw / 2).toFixed(1);
        if (ch.dir > 0) { up++; svg += '<rect class="ob-ud ob-up" x="' + xi + '" y="' + (mid - bh - 1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.5" fill="' + color + '"/>'; }
        else if (ch.dir < 0) { down++; svg += '<rect class="ob-ud ob-down" x="' + xi + '" y="' + (mid + 1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.5" fill="' + color + '"/>'; }
        else svg += '<rect class="ob-ud ob-flat" x="' + xi + '" y="' + (mid - 1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="2" fill="' + color + '"/>';
        moves[i] = ch;
      }
      svg += '<circle class="ob-hover" r="3" fill="' + s.accent + '" visibility="hidden"/></svg>';
      box.innerHTML = svg;
      this.extras = { updown: moves };
      this.hoverTrend(box, pts, x, () => mid, null);
      const n = up + down;
      if (box.getAttribute('aria-label')) box.setAttribute('aria-label', box.getAttribute('aria-label').replace(/^Trend, \d+ points\. /, 'Trend as up and down blocks: up ' + up + ' time' + (up === 1 ? '' : 's') + ', down ' + down + ' of ' + n + '. '));
    }

    // What hovering or the keyboard says about a point: "partial: Dec 9 to 12", "highest", "tied lowest".
    pointNotes(p, i, ext) {
      const out = [];
      if (this.cfg.trend.partial === 'mark' && p.partial) out.push('partial: ' + dayRange(p.partial.from, p.partial.to));
      if (ext && ext.hiAt.indexOf(i) >= 0) out.push((ext.hiAt.length > 1 ? 'tied ' : '') + 'highest');
      if (ext && ext.loAt.indexOf(i) >= 0) out.push((ext.loAt.length > 1 ? 'tied ' : '') + 'lowest');
      const xs = this.extras || {};
      const ud = xs.updown && xs.updown[i];
      if (ud) out.push(ud.dir > 0 ? 'up' + (ud.pct != null ? ' ' + this.pct(Math.abs(ud.pct), 1) : '') : ud.dir < 0 ? 'down' + (ud.pct != null ? ' ' + this.pct(Math.abs(ud.pct), 1) : '') : 'no change');
      if (this.cfg.trend.cumulative && this.cfg.trend.kind !== 'updown' && this.canRun()) out.push('running total');
      const g = (xs.ghost || []).find(q => q.at === i);
      if (g) out.push('prior period ' + g.label + ': ' + this.fmt(g.value));
      if (xs.avg && xs.avg[i] != null && isFinite(xs.avg[i])) out.push(this.cfg.trend.avg + '-point average ' + this.fmt(xs.avg[i]));
      return out;
    }

    // "Highest $5.2K, week of Dec 6 (partial: Dec 9 to 12). Lowest $1.1K, Nov 1, and 2 other points." for screen readers.
    extremesText(pts, ext) {
      if (!ext) return '';
      const one = (word, v, at) => {
        const i = at[at.length - 1];
        const extra = this.cfg.trend.partial === 'mark' && pts[i].partial ? ' (partial: ' + dayRange(pts[i].partial.from, pts[i].partial.to) + ')' : '';
        return word + ' ' + this.fmt(v) + ', ' + pts[i].label + extra + (at.length > 1 ? ', and ' + (at.length - 1) + ' other point' + (at.length > 2 ? 's' : '') : '') + '.';
      };
      return one('Highest', ext.hi, ext.hiAt) + ' ' + one('Lowest', ext.lo, ext.loAt);
    }

    // Hovering the trend shows the point's date and value. With the keyboard: Tab to the trend, then the arrow keys,
    // Home and End move between points, and screen readers hear each one.
    hoverTrend(box, pts, x, y, ext) {
      const svg = box.querySelector('svg');
      const tip = this.root.querySelector('.ob-tip');
      const live = this.root.querySelector('.ob-live');
      const dot = svg.querySelector('.ob-hover');
      const target = this.cfg.style.layout === 'behind' ? this.root.querySelector('.ob-card') : svg;
      const valid = pts.map((p, i) => (p.value != null && isFinite(p.value) ? i : -1)).filter(i => i >= 0);
      let at = -1;
      const hide = () => { tip.hidden = true; dot.setAttribute('visibility', 'hidden'); at = -1; };
      const show = (i, speak) => {
        const p = pts[i];
        at = i;
        const sb = svg.getBoundingClientRect();
        dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.value)); dot.setAttribute('visibility', 'visible');
        const pn = this.pointNotes(p, i, ext);
        tip.textContent = p.label + ': ' + this.fmt(p.value) + (pn.length ? ' (' + pn.join('; ') + ')' : '');
        tip.hidden = false;
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = sb.left + x(i) - tw / 2, topPx = sb.top + y(p.value) - th - 10;
        left = Math.max(4, Math.min(window.innerWidth - tw - 4, left));
        if (topPx < 4) topPx = sb.top + y(p.value) + 12;
        tip.style.left = left + 'px'; tip.style.top = topPx + 'px';
        if (speak && live) live.textContent = tip.textContent + ' (' + (valid.indexOf(i) + 1) + ' of ' + valid.length + ')';
      };
      target.addEventListener('pointermove', e => {
        // Behind the number, the card's text shows the details on hover instead, when they are on.
        if (this.cfg.compare.details && e.target.closest && e.target.closest('.ob-text')) return;
        const px = e.clientX - svg.getBoundingClientRect().left;
        let best = -1, bd = Infinity;
        valid.forEach(i => { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } });
        if (best < 0) hide(); else show(best, false);
      });
      target.addEventListener('pointerleave', hide);
      if (!valid.length) return;
      box.tabIndex = 0;
      box.setAttribute('role', 'group');
      const xs = this.extras || {};
      const also = [xs.ghost && xs.ghost.length ? 'the prior period' : '', xs.avg && xs.avg.some(v => v != null) ? 'a ' + this.cfg.trend.avg + '-point average' : '', xs.tgt != null ? 'the target, ' + this.fmt(xs.tgt) : ''].filter(Boolean);
      box.setAttribute('aria-label', 'Trend, ' + valid.length + ' points. ' + (ext ? this.extremesText(pts, ext) + ' ' : '') + (also.length ? 'Also shows ' + also.join(', ') + '. ' : '') + 'Use the left and right arrow keys to hear each one.');
      box.addEventListener('focus', () => show(valid[valid.length - 1], true));
      box.addEventListener('blur', hide);
      box.addEventListener('keydown', e => {
        const k = valid.indexOf(at);
        let n = null;
        if (e.key === 'ArrowLeft') n = Math.max(0, k - 1);
        else if (e.key === 'ArrowRight') n = Math.min(valid.length - 1, k + 1);
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = valid.length - 1;
        if (n == null) return;
        e.preventDefault();
        show(valid[n], true);
      });
    }

    // ---------- format dialog ----------

    async openFormat() {
      this.formatOpen = true;
      await this.loadParams();
      this.formatOpen = false;
      const d = this.data;
      const payload = JSON.stringify({
        config: this.cfg,
        version: VERSION,
        sheet: this.ws.name,
        params: this.params.map(p => p.name),
        // Only number parameters can be a target.
        numParams: this.params.filter(p => typeof p.raw === 'number').map(p => p.name),
        dateParams: this.params.filter(p => dateParamTime(p.raw) != null).map(p => p.name),
        dateLevel: this.data ? this.data.dateLevel : null,
        has: d ? d.has : {},
        fields: d ? Object.fromEntries(Object.entries(d.fields).map(([k, f]) => [k, R.cleanName(f.name)])) : {},
        rawFields: d ? Object.fromEntries(Object.entries(d.fields).map(([k, f]) => [k, f.name])) : {},
        tooltip: d ? d.tooltip || [] : [],
        detail: d ? d.detail || [] : [],
        // Whether Automatic number format gives a percentage (Tableau's own format on Value), so Format shows the
        // tolerance in the same unit the card uses.
        autoPercent: d && d.has.value ? !!this.valueFormat('auto').percent : false,
        defaultLabel: this.defaultLabel()
      });
      const url = new URL('format.html' + window.location.search, window.location.href).href;
      return tableau.extensions.ui.displayDialogAsync(url, payload, { width: 760, height: 640 })
        .then(() => { this.loadConfig(); return this.loadParams(); })
        .then(() => this.render())
        .catch(err => {
          if (!(tableau.ErrorCodes && err && err.errorCode === tableau.ErrorCodes.DialogClosedByUser)) console.warn(err);
        });
    }
  }

  window.OBDefaults = defaults;
  window.OBMergeConfig = mergeConfig;
  window.OBFonts = FONTS;
  if (document.getElementById('ob-root')) {
    const app = new Card(document.getElementById('ob-root'));
    window.__obApp = app;
    app.start().catch(e => { app.error = e && e.message ? e.message : String(e); app.render(); });
  }
})();
