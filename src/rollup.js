/* OnlyBANS: the numbers behind a card, with no Tableau or page code, so Node tests can run it. */
(function (root) {
  'use strict';

  // Period values that mark a row as the selected range or the range it's compared with. Case and spaces are ignored.
  const CURRENT = new Set(['current', 'selected', 'this period', 'true', 'yes']);
  const PRIOR = new Set(['prior', 'previous', 'prior period', 'previous period', 'comparison', 'compare']);

  function periodOf(v) {
    if (v == null) return null;
    const s = String(v).trim().toLowerCase();
    if (CURRENT.has(s)) return 'cur';
    if (PRIOR.has(s)) return 'pri';
    return null;
  }

  const finite = v => typeof v === 'number' && isFinite(v);

  // Only sums and counts can be added across rows. Anything else (AVG, CNTD, MEDIAN, AGG of a calculation...) is
  // never guessed: it is used only when one row holds it. Reads the aggregation from the field's name, like SUM(Sales).
  function canAdd(name) {
    return /^\s*(SUM|CNT)\s*\(/i.test(String(name == null ? '' : name));
  }

  // One part (top or bottom) of a set of rows: added when it can be, otherwise the single value or nothing.
  function part(rows, key, add) {
    let total = 0, n = 0;
    for (const r of rows) if (finite(r[key])) { total += r[key]; n++; }
    if (!n) return { v: null, blocked: false };
    if (add || n === 1) return { v: total, blocked: false };
    return { v: null, blocked: true };
  }

  // Adds up the parts of a set of rows. A ratio is always its parts' totals divided, never an average of row ratios.
  // add: { num, den }, false for a part that can't be added (see canAdd). Default: both can.
  function sumParts(rows, hasDen, add) {
    add = add || {};
    const a = part(rows, 'num', add.num !== false);
    const b = hasDen ? part(rows, 'den', add.den !== false) : { v: null, blocked: false };
    const out = { num: a.v, den: hasDen ? b.v : null, rows: rows.length, blocked: a.blocked || b.blocked };
    out.value = valueOf(out, hasDen);
    return out;
  }

  function valueOf(p, hasDen) {
    if (p.num == null) return null;
    if (!hasDen) return p.num;
    return p.den ? p.num / p.den : null;
  }

  // Groups rows by their Date value, in the order Tableau sent them, or by time when every date can be read as one.
  // The end of the period a trend point stands for (exclusive), counted on the calendar. Points are dated at the start
  // of their period; half a day of slack absorbs time zones. An unknown level counts the point as a single instant.
  const DAYMS = 86400000;
  function dateLevel(name) {
    const m = /^\s*(YEAR|QUARTER|MONTH|WEEK|DAY|MDY)\s*\(/i.exec(String(name || ''));
    return m ? (m[1].toUpperCase() === 'MDY' ? 'day' : m[1].toLowerCase()) : null;
  }
  function periodStart(t) {
    const d = new Date(t + DAYMS / 2);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  function periodEnd(t, level) {
    const d = new Date(t + DAYMS / 2);
    const y = d.getUTCFullYear(), mo = d.getUTCMonth(), day = d.getUTCDate();
    switch (level) {
      case 'day': return Date.UTC(y, mo, day + 1);
      case 'week': return Date.UTC(y, mo, day + 7);
      case 'month': return Date.UTC(y, mo + 1, day);
      case 'quarter': return Date.UTC(y, mo + 3, day);
      case 'year': return Date.UTC(y + 1, mo, day);
      default: return Date.UTC(y, mo, day) + 1;
    }
  }

  function datePoints(rows, hasDen, add) {
    const map = new Map();
    for (const r of rows) {
      if (!r.date) continue;
      let g = map.get(r.date.key);
      if (!g) { g = { key: r.date.key, label: r.date.label, t: r.date.t, rows: [] }; map.set(r.date.key, g); }
      g.rows.push(r);
    }
    let pts = Array.from(map.values());
    if (pts.length && pts.every(p => finite(p.t))) pts = pts.slice().sort((a, b) => a.t - b.t);
    return pts.map(p => {
      const s = sumParts(p.rows, hasDen, add);
      const curRows = p.rows.filter(r => r.period === 'cur');
      // curNum, curDen: the point's parts from its selected-range rows only, for a running total over the range.
      const c = curRows.length ? sumParts(curRows, hasDen, add) : null;
      return { key: p.key, label: p.label, t: p.t, num: s.num, den: s.den, value: s.value, blocked: s.blocked, cur: curRows.length > 0, curNum: c ? c.num : null, curDen: c ? c.den : null, rows: p.rows };
    });
  }

  /**
   * rows: [{ num, den, target, period: 'cur'|'pri'|null, date: { key, label, t } | null }]
   * opt: { hasDen, hasDate, hasPeriod, hasTarget, bigNumber: 'last'|'total', targetMode: 'single'|'sum', trendLast: n, multiply: n,
   *        numAdd, denAdd: false when that part can't be added across rows (see canAdd),
   *        target: a fixed target (a typed number or a parameter's value), used instead of the rows' targets,
   *        trendFrom: a time (ms); the trend leaves out points whose period ends before it, such as Prior rows from last year,
   *        dateLevel: 'day' | 'week' | 'month' | 'quarter' | 'year' | null, the Date field's level (see dateLevel),
   *        trendTo: a time (ms), the last day of the data, to find an unfinished last period,
   *        partial: 'show' | 'mark' | 'off', what to do with periods cut by trendFrom or trendTo }
   * Returns { mode, current, prior, target, targetMixed, points, blocked }. blocked: a part couldn't be added, so a value
   * was left empty. targetMixed: "one value" targets differ across the big number's rows, so no target is used.
   */
  function rollup(rows, opt) {
    opt = opt || {};
    const hasDen = !!opt.hasDen;
    const mult = finite(opt.multiply) && opt.multiply !== 0 ? opt.multiply : 1;
    const scale = p => { if (p && p.value != null) p.value *= mult; return p; };

    const add = { num: opt.numAdd !== false, den: opt.denAdd !== false };
    // Every date point; the big number and its comparison use all of them, and "show the last N" only trims the drawing.
    const all = opt.hasDate ? datePoints(rows, hasDen, add) : [];

    let current, prior = null, curRows, mode;
    if (opt.hasPeriod) {
      mode = 'period';
      curRows = rows.filter(r => r.period === 'cur');
      const priRows = rows.filter(r => r.period === 'pri');
      current = sumParts(curRows, hasDen, add);
      if (priRows.length) prior = sumParts(priRows, hasDen, add);
    } else if (opt.hasDate && all.length && opt.bigNumber !== 'total') {
      mode = 'last';
      const last = all[all.length - 1];
      curRows = last.rows;
      current = sumParts(curRows, hasDen, add);
      if (all.length > 1) prior = sumParts(all[all.length - 2].rows, hasDen, add);
      last.cur = true;
    } else {
      mode = 'total';
      curRows = rows;
      current = sumParts(rows, hasDen, add);
    }

    // What the trend draws. Only the drawing: the big number and its comparison above already used every row.
    let shown = all;
    if (finite(opt.trendFrom) && all.every(p => finite(p.t))) {
      // A point stays when its period reaches the start: a week that contains the start date stays. The period's
      // length comes from the Date field's level (WEEK, MONTH...), never from the gaps between points. With no known
      // level, only points dated on or after the start stay.
      shown = all.filter(p => periodEnd(p.t, opt.dateLevel) > opt.trendFrom);
    }
    // Partial periods: a point whose week (or month...) is cut by the trend's start or end date gets
    // partial = { from, to }, the days it actually holds. Needs a known level. opt.partial 'off' leaves them out.
    if (opt.dateLevel && (finite(opt.trendFrom) || finite(opt.trendTo)) && shown.every(p => finite(p.t))) {
      for (const p of shown) {
        const s0 = periodStart(p.t), e = periodEnd(p.t, opt.dateLevel);
        const from = finite(opt.trendFrom) && opt.trendFrom > s0 && opt.trendFrom < e ? opt.trendFrom : s0;
        const end = finite(opt.trendTo) && opt.trendTo + DAYMS > s0 && opt.trendTo + DAYMS < e ? opt.trendTo + DAYMS : e;
        if (from > s0 || end < e) p.partial = { from, to: end - DAYMS };
      }
      if (opt.partial === 'off') shown = shown.filter(p => !p.partial);
    }
    // A point that starts after the data's end date means the sheet's filter doesn't end there, so the days on
    // partial points (taken from the settings, not the data) may be wrong. Reported, never trimmed.
    const afterEnd = finite(opt.trendTo) && all.some(p => finite(p.t) && periodStart(p.t) > opt.trendTo);
    const n = Math.floor(Number(opt.trendLast) || 0);
    const points = n > 0 && shown.length > n ? shown.slice(shown.length - n) : shown;

    let target = null, targetMixed = false;
    if (finite(opt.target)) target = opt.target;
    else if (opt.hasTarget) {
      // Only the big number's own rows: a missing Current target stays missing, never borrowed from Prior.
      if (opt.targetMode === 'sum') {
        let t = 0, k = 0;
        for (const r of curRows) if (finite(r.target)) { t += r.target; k++; }
        target = k ? t : null;
      } else {
        // One value: every row should carry the same target. If they differ, there is no single answer to show.
        const vals = Array.from(new Set(curRows.filter(x => finite(x.target)).map(x => x.target)));
        if (vals.length > 1) targetMixed = true;
        target = vals.length === 1 ? vals[0] : null;
      }
    }

    // Multiply by changes units (such as per thousand), so the target, in the Value field's units, moves with it.
    scale(current);
    scale(prior);
    points.forEach(scale);
    if (target != null) target *= mult;
    const blocked = !!(current.blocked || (prior && prior.blocked) || points.some(p => p.blocked));
    // The prior range laid over the current one, point by point: the first prior point goes with the first point of
    // the big number's range, and so on. Each uses only its Prior rows, so a week the two ranges share counts each
    // part once. Taken from every point, so Starts at can't drop it. Only with the Period tile.
    const ghost = [];
    // range: every point of the big number's range, whatever the trend shows (Show the last N or Partial periods
    // off can hide some), with each point's in-range parts, and the prior range's parts point by point. A running
    // total over the range needs all of them.
    let range = null;
    if (mode === 'period') {
      const pri = all.filter(p => p.rows.some(r => r.period === 'pri')).map(p => {
        const s = sumParts(p.rows.filter(r => r.period === 'pri'), hasDen, add);
        return { label: p.label, num: s.num, den: s.den, value: s.value != null ? s.value * mult : null };
      });
      // Pair by place in each range (the first prior point with the first current point), then find where that
      // current point is in the trend shown, if it is shown.
      const curAll = all.filter(p => p.cur);
      for (let j = 0; j < Math.min(pri.length, curAll.length); j++) {
        const at = points.indexOf(curAll[j]);
        if (at >= 0) ghost.push({ at, label: pri[j].label, value: pri[j].value });
      }
      range = {
        points: curAll.map(p => ({ key: p.key, label: p.label, t: p.t, cur: true, curNum: p.curNum, curDen: p.curDen, partial: p.partial })),
        prior: pri.slice(0, curAll.length)
      };
    }
    return { mode, current, prior, target, targetMixed, blocked, afterEnd, ghost, range, points: points.map(p => { const o = Object.assign({}, p); delete o.rows; return o; }) };
  }

  // The change from a comparison value: pct is a fraction (0.124 = 12.4%), null when the comparison is 0 or missing.
  function change(cur, cmp) {
    if (!finite(cur) || !finite(cmp)) return null;
    const diff = cur - cmp;
    return { diff, pct: cmp === 0 ? null : diff / Math.abs(cmp), dir: diff > 0 ? 1 : diff < 0 ? -1 : 0 };
  }

  // Whether a change is better, worse or neither. The tolerance changes only this, never the change or its direction.
  // opt: { better: 'higher'|'lower'|'none', tolerance: n, points: true when the value is a percentage }.
  // The tolerance is in points (12.7% vs 11.9% is 0.8 pts) when points is set, else in percent of the comparison
  // value. The boundary counts as within. A missing change has no status; a change whose percent can't be worked out
  // (the comparison is 0) is never within a percent tolerance.
  // Returns { status: 'good'|'bad'|'neutral', within } or null.
  function classify(ch, opt) {
    if (!ch) return null;
    opt = opt || {};
    if (opt.better === 'none' || !opt.better || ch.dir === 0) return { status: 'neutral', within: false };
    const tol = Number(opt.tolerance);
    if (tol > 0 && isFinite(tol)) {
      const size = opt.points ? Math.abs(ch.diff) * 100 : ch.pct == null ? null : Math.abs(ch.pct) * 100;
      if (size != null && isFinite(size) && size <= tol * (1 + 1e-9) + 1e-12) return { status: 'neutral', within: true };
    }
    return { status: (ch.dir > 0) === (opt.better === 'higher') ? 'good' : 'bad', within: false };
  }

  // A trailing average over n points, one value per point (null until n points with values are in the window).
  // A ratio averages its parts, Σtop / Σbottom over the window, never the points' ratios; mult is Multiply by.
  function movingAverage(points, n, ratio, mult) {
    n = Math.floor(Number(n) || 0);
    const m = finite(mult) && mult !== 0 ? mult : 1;
    return (points || []).map((p, i) => {
      if (n < 2 || i < n - 1) return null;
      const win = points.slice(i - n + 1, i + 1);
      if (ratio) {
        if (!win.every(q => finite(q.num) && finite(q.den))) return null;
        const den = win.reduce((a, q) => a + q.den, 0);
        return den ? win.reduce((a, q) => a + q.num, 0) / den * m : null;
      }
      if (!win.every(q => finite(q.value))) return null;
      return win.reduce((a, q) => a + q.value, 0) / n;
    });
  }

  // The highest and lowest of the points given (the ones the trend shows), skipping missing values.
  // Returns { hi, lo, hiAt: [indexes], loAt: [indexes] }, or null with fewer than two values or when all are equal.
  function extremes(points) {
    const at = [];
    (points || []).forEach((p, i) => { if (p && finite(p.value)) at.push(i); });
    if (at.length < 2) return null;
    let hi = -Infinity, lo = Infinity;
    at.forEach(i => { const v = points[i].value; if (v > hi) hi = v; if (v < lo) lo = v; });
    if (hi === lo) return null;
    return { hi, lo, hiAt: at.filter(i => points[i].value === hi), loAt: at.filter(i => points[i].value === lo) };
  }

  // ---------- number formats ----------

  // Reads a Tableau formatted value such as "$1,234.56", "(1.234,5 €)", "12.5%" or "$18.9K" into a format to reuse.
  // native, when given, is the raw number behind it, used to settle "1.234": 1234 or 1.234?
  function detectFormat(s, native) {
    if (s == null) return null;
    s = String(s).trim();
    if (!s || !/\d/.test(s)) return null;
    let paren = false;
    if (/^\(.*\)$/.test(s)) { paren = true; s = s.slice(1, -1).trim(); }
    s = s.replace(/^[-\u2212]\s*/, '').replace(/([^\d])[-\u2212]\s*(?=\d)/, '$1');
    const m = s.match(/\d[\d.,\s\u00a0\u202f']*/);
    if (!m) return null;
    let core = m[0].replace(/[\s\u00a0\u202f']+$/, '');
    const prefix = s.slice(0, m.index);
    let suffix = s.slice(m.index + core.length);
    let abbrev = '';
    const am = suffix.match(/^\s?([KMB])(?![a-z])/);
    if (am) { abbrev = am[1]; suffix = suffix.slice(am[0].length); }
    const percent = /%/.test(suffix);
    const lastDot = core.lastIndexOf('.'), lastComma = core.lastIndexOf(',');
    let decimal = '.', group = ',', decimals = 0;
    const groupSpace = /[\s\u00a0\u202f']/.exec(core);
    if (lastDot >= 0 && lastComma >= 0) {
      decimal = lastDot > lastComma ? '.' : ',';
      group = decimal === '.' ? ',' : '.';
    } else if (lastDot >= 0 || lastComma >= 0) {
      const sep = lastDot >= 0 ? '.' : ',';
      const count = core.split(sep).length - 1;
      const after = core.length - core.lastIndexOf(sep) - 1;
      // One separator followed by exactly three digits reads as thousands ("1,234"); anything else as decimals.
      let asGroup = count > 1 || after === 3;
      // "1.234" or "1,234" alone is ambiguous: the raw number decides when there is one.
      if (count === 1 && after === 3 && finite(native)) {
        const scale = (percent ? 100 : 1) / (abbrev === 'K' ? 1e3 : abbrev === 'M' ? 1e6 : abbrev === 'B' ? 1e9 : 1);
        const want = Math.abs(native) * scale;
        const g = Number(core.split(sep).join('').replace(/[^\d]/g, ''));
        const d = Number(core.replace(/[^\d.,]/g, '').replace(sep, '.').replace(/[^\d.]/g, ''));
        const off = v => Math.abs(Math.log((v || 1e-12) / (want || 1e-12)));
        if (want > 0) asGroup = off(g) <= off(d);
      }
      if (asGroup) { group = sep; decimal = sep === '.' ? ',' : '.'; } else { decimal = sep; group = sep === '.' ? ',' : '.'; }
    }
    if (groupSpace) group = groupSpace[0];
    const di = core.lastIndexOf(decimal);
    if (di >= 0) decimals = core.length - di - 1;
    return { prefix, suffix, decimals, group, decimal, percent, abbrev, paren };
  }

  const UNITS = [['B', 1e9], ['M', 1e6], ['K', 1e3]];

  function groupDigits(intStr, sep) {
    return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  }

  /**
   * Formats a number. f: { prefix, suffix, decimals (number or null for auto), abbrev: 'auto'|'none'|'K'|'M'|'B',
   * group, decimal, percent, paren }. Returns '' for a missing value.
   */
  function formatNumber(v, f) {
    if (!finite(v)) return '';
    f = f || {};
    let x = f.percent ? v * 100 : v;
    let unit = '';
    const ab = f.abbrev || 'auto';
    if (!f.percent) {
      if (ab === 'auto') { for (const [u, n] of UNITS) if (Math.abs(x) >= Math.max(n, 1e4)) { unit = u; x /= n; break; } }
      else if (ab !== 'none') { const n = UNITS.find(u => u[0] === ab); if (n) { unit = ab; x /= n[1]; } }
    }
    let dec = f.decimals;
    if (dec == null || dec === '' || !isFinite(dec)) {
      if (unit) dec = Math.abs(x) < 100 ? 1 : (Math.abs(x) < 1000 ? 1 : 0);
      else if (f.percent) dec = 1;
      else if (f.autoDecimals != null) dec = f.autoDecimals;
      else dec = Number.isInteger(x) || Math.abs(x) >= 1000 ? 0 : 2;
    }
    dec = Math.max(0, Math.min(6, Math.floor(dec)));
    const neg = x < 0 && Number(Math.abs(x).toFixed(dec)) !== 0;
    const fixed = Math.abs(x).toFixed(dec);
    const [ip, fp] = fixed.split('.');
    const core = groupDigits(ip, f.group == null ? ',' : f.group) + (fp ? (f.decimal || '.') + fp : '');
    const body = (f.prefix || '') + core + unit + (f.suffix || '') + (f.percent && !/%/.test(f.suffix || '') ? '%' : '');
    if (!neg) return body;
    return f.paren ? '(' + body + ')' : '-' + body;
  }

  // "SUM(Sales)" -> "Sales", "AGG(Profit Ratio)" -> "Profit Ratio", "WEEK(Order Date)" -> "Order Date".
  function cleanName(n) {
    let s = String(n == null ? '' : n).trim();
    for (let i = 0; i < 3; i++) {
      const m = s.match(/^[A-Za-z_]+\((.*)\)$/);
      if (!m) break;
      s = m[1].trim();
    }
    return s;
  }

  /**
   * Facts about the trend's latest point, for a plain sentence under the change. points: [{ label, value, partial }].
   * The latest point is the last with a value that isn't a marked partial period. Returns, each only when it holds:
   *   record: { kind: 'high' | 'low', since: label of the last earlier point at least as high (or low), or null when
   *             no earlier point is: the highest in the trend. Only when it beats at least 3 earlier points. }
   *   streak: { dir: 1 | -1, n } n changes in a row the same way, n >= 3. A flat change ends a streak.
   *   unusual: { dir, times } the latest change is more than 2.5 times the usual change (the median size of the
   *             earlier point-to-point changes, at least 6 of them, and not 0).
   * at: the latest point's label. null when there are fewer than 2 points with values.
   */
  function insight(points, opt) {
    opt = opt || {};
    const ok = p => p && p.value != null && isFinite(p.value) && !(opt.skipPartial && p.partial);
    const idx = [];
    points.forEach((p, i) => { if (ok(p)) idx.push(i); });
    if (idx.length < 2) return null;
    const vals = idx.map(i => points[i].value);
    const n = vals.length, last = vals[n - 1];
    const out = { at: points[idx[n - 1]].label };
    // Record: walk back to the last earlier point that ties or beats it.
    for (const kind of ['high', 'low']) {
      const beats = v => (kind === 'high' ? last > v : last < v);
      let j = n - 2;
      while (j >= 0 && beats(vals[j])) j--;
      const beaten = n - 2 - j;
      if (beaten >= 3) { out.record = { kind, since: j >= 0 ? points[idx[j]].label : null, beaten }; break; }
    }
    // Streak of changes the same way, ending at the latest point.
    const d = [];
    for (let i = 1; i < n; i++) d.push(vals[i] - vals[i - 1]);
    const dir = Math.sign(d[d.length - 1]);
    if (dir) {
      let k = 0;
      for (let i = d.length - 1; i >= 0 && Math.sign(d[i]) === dir; i--) k++;
      if (k >= 3) out.streak = { dir, n: k };
    }
    // Unusual: against the median size of the earlier changes.
    const earlier = d.slice(0, -1).map(Math.abs).sort((a, b) => a - b);
    if (earlier.length >= 6 && dir) {
      const m = earlier.length % 2 ? earlier[(earlier.length - 1) / 2] : (earlier[earlier.length / 2 - 1] + earlier[earlier.length / 2]) / 2;
      const times = m > 0 ? Math.abs(d[d.length - 1]) / m : null;
      if (times != null && times > 2.5) out.unusual = { dir, times };
    }
    return out;
  }

  const api = { periodOf, canAdd, dateLevel, rollup, change, classify, extremes, movingAverage, insight, detectFormat, formatNumber, cleanName, sumParts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OBRollup = api;
})(this);
