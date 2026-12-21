/* global tableau, OBRollup, OBData */
(function () {
  'use strict';

  const R = window.OBRollup;
  const SETTINGS_KEY = 'ob-config';
  // Semantic version (MAJOR.MINOR.PATCH); see CHANGELOG.md. The ?v= tags in the HTML are only for browser caches.
  const VERSION = '1.1.0';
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
      style: { preset: 'card', layout: 'stacked', frame: 'card', align: 'left', accent: '#4e79a7', text: '#1f2328', muted: '#5b6470', background: '#ffffff', font: 'system', numberSize: 0 },
      label: { show: true, text: '' },
      number: { format: 'auto', symbol: '$', decimals: '', abbrev: 'auto', prefix: '', suffix: '', multiply: 1, valueAdds: 'auto', divideAdds: 'auto', valueAddsFor: '', divideAddsFor: '' },
      // Target: none, a typed number, a parameter's value, or a field on the Tooltip tile (by its exact name).
      // tolerance: a change this small or smaller is neither better nor worse (0 is off). One value for every comparison
      // for now; toleranceFor(kind) is the one place that reads it, so separate prior and target values can come later.
      compare: { to: 'auto', better: 'higher', show: 'auto', text: '', targetFrom: 'none', targetNumber: 0, targetParam: '', targetField: '', targetMode: 'single', bigNumber: 'last', tolerance: 0 },
      // startParam: a date parameter the trend starts at (blank: every row the sheet keeps).
      // level: what each trend point covers; 'auto' reads it from the Date field's name, like WEEK(Order Date).
      // extremes: mark the highest and lowest of the points the trend shows.
      trend: { kind: 'area', fill: 'gradient', shade: true, dot: true, last: 0, startParam: '', level: 'auto', endParam: '', partial: 'show', extremes: false },
      parts: { show: 'none', text: '' }
    };
  }

  const ENUMS = {
    'style.layout': ['stacked', 'behind', 'row'],
    'style.frame': ['card', 'none'],
    'style.align': ['left', 'center'],
    'style.font': Object.keys(FONTS),
    'number.format': ['auto', 'number', 'currency', 'percent'],
    'number.abbrev': ['auto', 'none', 'K', 'M', 'B'],
    'number.valueAdds': ['auto', 'yes', 'no'],
    'number.divideAdds': ['auto', 'yes', 'no'],
    'compare.targetFrom': ['none', 'number', 'parameter', 'tooltip'],
    'compare.to': ['auto', 'prior', 'target', 'both', 'none'],
    'compare.better': ['higher', 'lower', 'none'],
    'compare.show': ['auto', 'pct', 'diff', 'both'],
    'compare.targetMode': ['single', 'sum'],
    'compare.bigNumber': ['last', 'total'],
    'trend.kind': ['area', 'line', 'none'],
    'trend.fill': ['gradient', 'solid', 'none'],
    'trend.level': ['auto', 'day', 'week', 'month', 'quarter', 'year'],
    'trend.partial': ['show', 'mark', 'off'],
    'parts.show': ['none', 'divide', 'value']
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

  class Card {
    constructor(root) {
      this.root = root;
      this.cfg = defaults();
      this.data = null;
      this.params = [];
      this.gen = 0;
      this.paramUnsub = [];
    }

    get authoring() { return !!tableau.extensions.environment && tableau.extensions.environment.mode === 'authoring'; }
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
      const text = this.cfg.label.text + ' ' + this.cfg.parts.text + ' ' + this.cfg.compare.text;
      this.paramUnsub.forEach(f => { try { f(); } catch (e) { /* gone */ } });
      this.paramUnsub = [];
      if (!/\{[^}]+\}/.test(text) && this.cfg.compare.targetFrom !== 'parameter' && !this.cfg.trend.startParam && !this.cfg.trend.endParam && !this.formatOpen) { this.params = []; return; }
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
        data = await OBData.load(this.ws, { targetField: tc.targetFrom === 'tooltip' ? tc.targetField : '' });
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

    // The last day of the data, from a date parameter such as End Date, to spot an unfinished last period.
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
      const base = { abbrev: ab, decimals: dec, group: ',', decimal: '.', prefix: n.prefix, suffix: n.suffix };
      if (n.format === 'number') return base;
      if (n.format === 'currency') return Object.assign(base, { prefix: n.prefix + n.symbol });
      if (n.format === 'percent') return Object.assign(base, { percent: true });
      // Auto: a ratio has no Tableau format of its own; otherwise reuse the Value field's.
      const f = !this.data.has.divide && R.detectFormat(this.data.samples.value, (this.data.natives || {}).value);
      if (!f) return base;
      return Object.assign({}, f, {
        abbrev: ab, decimals: dec, autoDecimals: f.abbrev ? null : f.decimals,
        prefix: n.prefix + f.prefix, suffix: f.suffix + n.suffix
      });
    }

    partFormat(key) {
      const f = R.detectFormat(this.data.samples[key], (this.data.natives || {})[key]);
      return f ? Object.assign({}, f, { abbrev: 'auto', decimals: null, autoDecimals: f.abbrev ? null : f.decimals }) : { abbrev: 'auto' };
    }

    fmt(v) { return R.formatNumber(v, this.valueFormat()); }

    // ---------- render ----------

    defaultLabel() {
      const f = this.data && this.data.fields;
      if (!f || !f.value) return '';
      const top = R.cleanName(f.value.name);
      return f.divide ? top + ' per ' + R.cleanName(f.divide.name) : top;
    }

    // below: compact row only. When the change pills or the second line don't fit beside the number, they go under
    // it instead (see the end).
    render(below) {
      const c = this.cfg;
      const s = c.style;
      const el = this.root;
      el.className = 'ob ob-' + s.layout + ' ob-frame-' + s.frame + ' ob-align-' + s.align + (this.authoring ? ' ob-authoring' : '') + (below ? ' ob-row-below' : '');
      el.style.setProperty('--ob-accent', s.accent);
      el.style.setProperty('--ob-text', s.text);
      el.style.setProperty('--ob-muted', s.muted);
      el.style.setProperty('--ob-bg', s.background);
      el.style.fontFamily = FONTS[s.font] || FONTS.system;

      const W = Math.max(40, window.innerWidth), H = Math.max(30, window.innerHeight);
      // Authors only: the version, and how the card read the sheet (fields matched by id or by name, the Date level).
      const about = 'OnlyBANS ' + VERSION + (this.data ? '\nFields matched by ' + this.data.matchedBy +
        (this.data.has.date ? '\nDate level: ' + (this.dateLevel() || 'not recognized') + (this.cfg.trend.level !== 'auto' ? ', set in Format' : '') + ' (' + this.data.fields.date.name + ')' : '') : '');
      const tools = this.authoring
        ? '<div class="ob-tools"><span class="ob-icon ob-info" title="' + esc(about) + '" aria-label="' + esc(about.replace(/\n/g, ', ')) + '" role="img">' + ICONS.info + '</span><button type="button" class="ob-icon ob-gear" title="Format OnlyBANS" aria-label="Format OnlyBANS">' + ICONS.gear + '</button></div>'
        : '';

      if (this.error) { el.innerHTML = this.message(this.authoring ? 'Could not read the worksheet: ' + this.error : '') + tools; return this.wire(); }
      if (!this.data) { el.innerHTML = tools; return this.wire(); }
      if (!this.data.has.value) {
        const lost = this.data.unresolved && this.data.unresolved.indexOf('value') >= 0;
        el.innerHTML = this.message(this.authoring ? (lost ? 'The field on Value wasn\'t found in the sheet\'s data. Remove it and drag it back on.' : 'Drag a number to Value on the Marks card to start. Add a date to Date for a trend.') : '') + tools;
        return this.wire();
      }

      const { r, to, comps } = this.compute();
      const label = c.label.show ? (this.fill(c.label.text) || this.defaultLabel()) : '';
      const big = r.current.value != null ? this.fmt(r.current.value) : '–';
      const notes = [];

      // Change pills, one per comparison: symbol, color and words, so meaning never rests on color alone.
      const pills = comps.map(x => this.pill(x, to, r));
      // One comparison keeps 1.0's markup; two stack, each on its own line.
      const pill = pills.length === 1 ? pills[0].html : pills.map(x => '<div class="ob-cmp">' + x.html + '</div>').join('');
      const changeCls = 'ob-change' + (pills.length > 1 ? ' ob-two' : '');

      // Second line: the bottom (or top) part of a ratio, for scale.
      let parts = '';
      if (c.parts.show !== 'none') {
        const key = c.parts.show === 'divide' ? 'divide' : 'value';
        const f = this.data.fields[key];
        const v = key === 'divide' ? r.current.den : r.current.num;
        if (f && v != null) parts = '<div class="ob-parts"><b>' + esc(R.formatNumber(v, this.partFormat(key))) + '</b> ' + esc(this.fill(c.parts.text) || R.cleanName(f.name)) + '</div>';
      }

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
        (d.unresolved || []).filter(k => k !== 'value').forEach(k => notes.push('The field on ' + ({ divide: 'Divide by', date: 'Date', period: 'Period', target: 'Target' })[k] + ' wasn\'t found in the sheet\'s data' + (k === 'target' ? '' : ', so the card shows a dash') + '. Remove it and drag it back on.'));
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

      const aria = [label, big].concat(pills.map(x => x.sr), [noTrend]).filter(Boolean).join(', ');
      const text = '<div class="ob-text">' +
        (label ? '<div class="ob-label">' + esc(label) + '</div>' : '') +
        '<div class="ob-num" aria-hidden="true">' + esc(big) + '</div>' +
        ((layout !== 'row' || below) && pill ? '<div class="' + changeCls + '">' + pill + '</div>' : '') +
        (layout !== 'row' || below ? parts : '') +
        (notes.length ? '<div class="ob-note">' + notes.map(esc).join('<br>') + '</div>' : '') +
        '</div>';
      // Several points but fewer than two values (the rest missing) also count as nothing to draw.
      const trend = showTrend && !trendGone ? '<div class="ob-trend"></div>' : noTrend ? '<div class="ob-trend-empty" aria-hidden="true">' + esc(noTrend) + '</div>' : '';
      const right = layout === 'row' && !below && (pill || parts) ? '<div class="ob-right' + (pills.length > 1 ? ' ob-two-right' : '') + '">' + (pill ? '<div class="' + changeCls + '">' + pill + '</div>' : '') + parts + '</div>' : '';
      el.innerHTML = '<div class="ob-card" role="img" aria-label="' + esc(aria) + '">' + text + trend + right + '</div><div class="ob-tip" role="tooltip" hidden></div><div class="ob-sr ob-live" aria-live="polite"></div>' + tools;
      this.fitNumber();
      if (layout === 'row' && (pill || parts) && !below && this.pillsCrowded()) return this.render(true);
      if (showTrend && !trendGone) this.drawTrend(r);
      this.wire();
    }

    // Compact row: whether the change pills, their words or the second line run past the card's edge or into the number.
    pillsCrowded() {
      const card = this.root.querySelector('.ob-card').getBoundingClientRect();
      const num = this.root.querySelector('.ob-num').getBoundingClientRect();
      return Array.from(this.root.querySelectorAll('.ob-right .ob-pill, .ob-right .ob-ctx, .ob-right .ob-parts')).some(p => {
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
      const pctTxt = ch.pct == null ? '' : R.formatNumber(Math.abs(ch.pct), { percent: true, decimals: Math.abs(ch.pct) < 0.1 ? 1 : (Math.abs(ch.pct) >= 10 ? 0 : 1) });
      // A percentage KPI changes by points: 12.7% vs 9.1% is "+3.6 pts", not "+39.6%".
      // The arrow carries the sign, so the amounts are shown without one.
      const ad = Math.abs(ch.diff);
      const diffTxt = vf.percent ? R.formatNumber(ad, Object.assign({}, vf, { suffix: '' })).replace(/%$/, '') + ' pts' : this.fmt(ad);
      const show = c.compare.show === 'auto' ? (vf.percent ? 'diff' : 'pct') : c.compare.show;
      const txt = show === 'diff' || !pctTxt ? diffTxt : show === 'both' ? pctTxt + ' (' + diffTxt + ')' : pctTxt;
      // The author's words go on the only comparison, or on the prior period's when both show.
      const own = to !== 'both' || x.kind === 'prior' ? this.fill(c.compare.text) : '';
      const ctx = own || (x.kind === 'target' ? 'vs target' : r.mode === 'last' ? 'vs previous' : 'vs prior period');
      const word = ch.dir > 0 ? 'up' : ch.dir < 0 ? 'down' : 'no change';
      const within = cls.within ? ', within ' + (vf.percent ? tol + ' pts' : tol + '%') : '';
      const sr = word + (ch.dir ? ' ' + txt : '') + ' ' + ctx + within + (CF.word[status] ? ', ' + CF.word[status] : '');
      const html = '<span class="ob-pill ob-' + status + (cls.within ? ' ob-within' : '') + '" style="--ob-pill-bg:' + CF.bg[status] + ';--ob-pill-fg:' + CF.text[status] + '"><span aria-hidden="true">' + sym + ' ' + esc(ch.dir ? txt : (show === 'diff' ? diffTxt : '0%')) + '</span></span>' +
        (ctx ? '<span class="ob-ctx" aria-hidden="true">' + esc(ctx) + '</span>' : '') + srOnly(sr);
      return { html, sr };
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
      const lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      const edge = s.frame === 'card' && s.layout !== 'row';
      const padX = t.dot || t.extremes ? 6 : (edge ? 0 : 4), padY = Math.max(3, Math.min(8, h * 0.08));
      // Points sit by date when every point has one, so a missing week leaves a wider gap; otherwise evenly.
      const span = w - 2 * padX;
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      const byTime = pts.every(p => typeof p.t === 'number' && isFinite(p.t)) && t1 > t0;
      const x = byTime ? i => padX + span * (pts[i].t - t0) / (t1 - t0) : i => padX + i * span / (pts.length - 1);
      const half = i => (i > 0 ? (x(i) - x(i - 1)) / 2 : (x(1) - x(0)) / 2);
      const y = v => top + padY + (h - top - 2 * padY) * (1 - (v - lo) / ((hi - lo) || 1));
      const id = 'obg' + (++uid);
      const accent = s.accent;
      let path = '', dash = '', area = '', prev = -1, first = -1, last = -1;
      const mark = t.partial === 'mark';
      const xy = i => x(i).toFixed(1) + ',' + y(pts[i].value).toFixed(1);
      // A missing value breaks the line rather than dropping to zero. With Mark partial periods, a line into or out
      // of a partial point is dashed, so the shape doesn't rest on color.
      pts.forEach((p, i) => {
        if (p.value == null || !isFinite(p.value)) { prev = -1; return; }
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
        const close = (a, b) => ' L' + x(b).toFixed(1) + ',' + h + ' L' + x(a).toFixed(1) + ',' + h + ' Z';
        pts.forEach((p, i) => {
          const ok = p.value != null && isFinite(p.value);
          if (ok) { seg += (segStart < 0 ? ' M' : ' L') + x(i).toFixed(1) + ',' + y(p.value).toFixed(1); if (segStart < 0) segStart = i; }
          if ((!ok || i === pts.length - 1) && segStart >= 0) { const end = ok ? i : i - 1; area += seg + close(segStart, end); seg = ''; segStart = -1; }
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
      if (path) svg += '<path class="ob-line" d="' + path.trim() + '" fill="none" stroke="' + accent + '" stroke-width="' + sw + '" stroke-linejoin="round" stroke-linecap="round"/>';
      if (dash) svg += '<path class="ob-line ob-partial" d="' + dash.trim() + '" fill="none" stroke="' + accent + '" stroke-width="' + sw + '" stroke-dasharray="3 4" stroke-linecap="round"/>';
      if (mark) pts.forEach((p, i) => {
        if (p.partial && p.value != null && isFinite(p.value) && !(t.dot && i === last)) svg += '<circle class="ob-partial-dot" cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="3" style="fill:var(--ob-bg)" stroke="' + accent + '" stroke-width="1.5"/>';
      });
      // Highest and lowest: small dots in the muted text color, so they don't read as good or bad. With ties, the most
      // recent one gets the dot; hovering any tied point still says so. The last point keeps its own dot instead.
      const ext = t.extremes ? R.extremes(pts) : null;
      if (ext) [ext.hiAt[ext.hiAt.length - 1], ext.loAt[ext.loAt.length - 1]].forEach((i, k) => {
        if (t.dot && i === last) return;
        svg += '<circle class="ob-extreme ' + (k ? 'ob-lo' : 'ob-hi') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(pts[i].value).toFixed(1) + '" r="2.5" style="fill:var(--ob-muted)" opacity="0.85"/>';
      });
      if (t.dot && last >= 0) svg += '<circle class="ob-dot" cx="' + x(last).toFixed(1) + '" cy="' + y(pts[last].value).toFixed(1) + '" r="3.5" style="fill:var(--ob-bg)" stroke="' + accent + '" stroke-width="2"/>';
      svg += '<circle class="ob-hover" r="4" fill="' + accent + '" visibility="hidden"/></svg>';
      box.innerHTML = svg;
      if (behind) { box.style.position = 'absolute'; box.style.inset = '0'; }
      this.hoverTrend(box, pts, x, y, ext);
    }

    // What hovering or the keyboard says about a point: "partial: Dec 9 to 12", "highest", "tied lowest".
    pointNotes(p, i, ext) {
      const out = [];
      if (this.cfg.trend.partial === 'mark' && p.partial) out.push('partial: ' + dayRange(p.partial.from, p.partial.to));
      if (ext && ext.hiAt.indexOf(i) >= 0) out.push((ext.hiAt.length > 1 ? 'tied ' : '') + 'highest');
      if (ext && ext.loAt.indexOf(i) >= 0) out.push((ext.loAt.length > 1 ? 'tied ' : '') + 'lowest');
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
        const px = e.clientX - svg.getBoundingClientRect().left;
        let best = -1, bd = Infinity;
        valid.forEach(i => { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } });
        if (best < 0) hide(); else show(best, false);
      });
      target.addEventListener('pointerleave', hide);
      if (!valid.length) return;
      box.tabIndex = 0;
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Trend, ' + valid.length + ' points. ' + (ext ? this.extremesText(pts, ext) + ' ' : '') + 'Use the left and right arrow keys to hear each one.');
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
