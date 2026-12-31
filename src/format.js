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
  // Each preset sets the look: the layout, the change's style, the stripe and the kind of trend. Picking one again
  // after another always gives the same change style, number color and stripe. Data and analysis choices (target,
  // Period, second line text, average, prior period, target line, running total, gaps) stay as they are.
  const LOOK = { change: 'pill', numColor: 'text', stripe: 'none' };
  const PRESETS = [
    { id: 'minimal', name: 'Minimal', set: { style: Object.assign({ layout: 'stacked', frame: 'none' }, LOOK), trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'card', name: 'Card', set: { style: Object.assign({ layout: 'stacked', frame: 'card' }, LOOK), trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'behind', name: 'Trend behind', set: { style: Object.assign({ layout: 'behind', frame: 'card' }, LOOK), trend: { kind: 'area', fill: 'gradient', dot: false } } },
    { id: 'row', name: 'Compact row', set: { style: Object.assign({ layout: 'row', frame: 'card' }, LOOK), trend: { kind: 'area', fill: 'gradient', dot: true } } },
    { id: 'parts', name: 'Card + second line', set: { style: Object.assign({ layout: 'stacked', frame: 'card' }, LOOK), trend: { kind: 'area', fill: 'gradient', dot: true }, parts: { show: 'divide' } } },
    { id: 'bars', name: 'Bars', set: { style: Object.assign({ layout: 'stacked', frame: 'card' }, LOOK), trend: { kind: 'bar', dot: true } } },
    { id: 'stripe', name: 'Stripe', set: { style: Object.assign({ layout: 'stacked', frame: 'card' }, LOOK, { change: 'text', stripe: 'status' }), trend: { kind: 'line', dot: true } } },
    { id: 'progress', name: 'Progress', set: { style: Object.assign({ layout: 'stacked', frame: 'card' }, LOOK), trend: { kind: 'none' }, progress: { show: true } } }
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
    if (id === 'bars') {
      const bars = [10, 14, 11, 17, 15, 20, 22].map((h, i) => '<rect x="' + (6 + i * 10) + '" y="' + (53 - h) + '" width="6" height="' + h + '" rx="1" fill="#4e79a7" fill-opacity="' + (i === 6 ? 0.85 : 0.5) + '"/>').join('');
      return '<svg viewBox="0 0 80 56" width="96" height="67" aria-hidden="true">' + card + bars + body + '</svg>';
    }
    if (id === 'stripe') {
      const tx = '<rect x="9" y="7" width="18" height="4" rx="1" fill="#8c959f"/><rect x="9" y="14" width="34" height="9" rx="1.5" fill="#1f2328"/><rect x="9" y="26" width="12" height="4" rx="1" fill="#006246"/>';
      return '<svg viewBox="0 0 80 56" width="96" height="67" aria-hidden="true">' + card + '<rect x="2" y="3" width="3.5" height="50" rx="1.75" fill="#006246"/><path d="' + line + '" fill="none" stroke="#4e79a7" stroke-width="1.6"/>' + tx + '</svg>';
    }
    if (id === 'progress') {
      return '<svg viewBox="0 0 80 56" width="96" height="67" aria-hidden="true">' + card + body + '<rect x="7" y="38" width="64" height="4" rx="2" fill="#d8dee4"/><rect x="7" y="38" width="44" height="4" rx="2" fill="#4e79a7"/><rect x="40" y="35" width="1.6" height="10" fill="#1f2328"/><rect x="7" y="46" width="30" height="3" rx="1" fill="#8c959f"/></svg>';
    }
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

  // Color sets. Each passes 7:1 for the number on its background, 4.5:1 for the label and 3:1 for the trend.
  const THEMES = [
    { id: 'light', name: 'Light', c: { accent: '#4e79a7', text: '#1f2328', muted: '#5b6470', background: '#ffffff' } },
    { id: 'tableau', name: 'Tableau', c: { accent: '#4e79a7', text: '#333333', muted: '#5f5f5f', background: '#ffffff' } },
    { id: 'dark', name: 'Dark', c: { accent: '#7fb2e5', text: '#f0f3f6', muted: '#aab4bf', background: '#1f2328' } },
    { id: 'contrast', name: 'High contrast', c: { accent: '#1d4f91', text: '#000000', muted: '#333a42', background: '#ffffff' } }
  ];

  function renderThemes() {
    $('themes').innerHTML = THEMES.map(t => '<button type="button" class="theme" data-theme="' + t.id + '" style="background:' + t.c.background + ';color:' + t.c.text + '">' +
      '<span class="theme-dot" style="background:' + t.c.accent + '"></span>' + esc(t.name) + '</button>').join('');
  }

  function onColor(e) {
    const th = e.target.closest('.theme');
    if (th) { const t = THEMES.find(x => x.id === th.dataset.theme); if (t) { Object.assign(cfg.style, t.c); renderColors(); } return; }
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
    $('partsChange').checked = cfg.parts.change;
    $('changeStyle').value = cfg.style.change;
    $('numColor').value = cfg.style.numColor;
    $('stripe').value = cfg.style.stripe;
    $('labelSub').value = cfg.label.sub;
    $('showValue').checked = cfg.compare.showValue;
    $('details').checked = cfg.compare.details;
    $('trendZero').checked = cfg.trend.zero;
    delete $('trendZero').dataset.own;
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
    $('trendAvg').value = cfg.trend.avg;
    $('progressShow').checked = cfg.progress.show;
    fillOptions('multiField', info.detail, cfg.multi.field, '');
    $('multiField').insertAdjacentHTML('afterbegin', '<option value="">Off: one card</option>');
    $('multiField').value = cfg.multi.field;
    $('multiSort').value = cfg.multi.sort;
    $('multiMax').value = cfg.multi.max;
    $('multiScale').checked = cfg.multi.sameScale;
    $('multiTotal').checked = cfg.multi.total;
    $('multiSelect').checked = cfg.multi.select;
    $('separators').value = cfg.number.separators;
    $('goodAt').value = cfg.style.goodAt;
    $('badAt').value = cfg.style.badAt;
    $('multiRank').checked = cfg.multi.rank;
    $('multiShare').checked = cfg.multi.share;
    [['progStart', 'startParam', 'Not set'], ['progEnd', 'endParam', 'Not set'], ['progAsOf', 'asOfParam', 'Today']].forEach(([id, key, blank]) => {
      fillOptions(id, info.dateParams, cfg.progress[key], '');
      if (!$(id).options[0] || $(id).options[0].value !== '') $(id).insertAdjacentHTML('afterbegin', '<option value=""></option>');
      $(id).options[0].textContent = blank;
      $(id).value = cfg.progress[key];
    });
    $('trendGhost').checked = cfg.trend.ghost;
    $('trendCumulative').checked = cfg.trend.cumulative;
    $('trendGaps').value = cfg.trend.gaps;
    $('insightSentence').checked = cfg.insight.sentence;
    $('insightUnusual').checked = cfg.insight.unusual;
    $('trendTarget').checked = cfg.trend.targetLine;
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
    renderThemes();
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
    cfg.parts.change = $('partsChange').checked;
    s.change = $('changeStyle').value;
    s.numColor = $('numColor').value;
    s.stripe = $('stripe').value;
    cfg.label.sub = $('labelSub').value.trim();
    cfg.compare.showValue = $('showValue').checked;
    cfg.compare.details = $('details').checked;
    cfg.trend.zero = $('trendZero').dataset.own !== undefined ? $('trendZero').dataset.own === '1' : $('trendZero').checked;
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
    const av = Math.floor(Number($('trendAvg').value));
    cfg.trend.avg = av >= 2 ? Math.min(av, 52) : 0;
    cfg.trend.ghost = $('trendGhost').checked;
    cfg.trend.cumulative = $('trendCumulative').checked;
    cfg.trend.gaps = $('trendGaps').value;
    cfg.insight.sentence = $('insightSentence').checked;
    cfg.insight.unusual = $('insightUnusual').checked;
    cfg.progress.show = $('progressShow').checked;
    cfg.multi.field = $('multiField').value;
    cfg.multi.sort = $('multiSort').value;
    const mx = Math.floor(Number($('multiMax').value));
    cfg.multi.max = mx >= 1 ? Math.min(mx, 60) : 12;
    cfg.multi.sameScale = $('multiScale').checked;
    cfg.multi.total = $('multiTotal').checked;
    cfg.multi.select = $('multiSelect').checked;
    cfg.number.separators = $('separators').value;
    cfg.style.goodAt = $('goodAt').value.trim();
    cfg.style.badAt = $('badAt').value.trim();
    cfg.multi.rank = $('multiRank').checked;
    cfg.multi.share = $('multiShare').checked;
    cfg.progress.startParam = $('progStart').value;
    cfg.progress.endParam = $('progEnd').value;
    cfg.progress.asOfParam = $('progAsOf').value;
    cfg.trend.targetLine = $('trendTarget').checked;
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
    const bars = $('trendKind').value === 'bar';
    // Up and down blocks only show direction: fill, zero, shading, dots and the extra lines don't apply.
    const ud = $('trendKind').value === 'updown';
    set('trendFill', noTrend || $('trendKind').value === 'line' || bars || ud);
    set('partsChange', $('partsShow').value === 'none');
    // Bars always start at zero: the box shows ticked, and the author's own choice comes back for line and area.
    const z = $('trendZero');
    if (bars && z.dataset.own === undefined) { z.dataset.own = z.checked ? '1' : ''; z.checked = true; }
    else if (!bars && z.dataset.own !== undefined) { z.checked = z.dataset.own === '1'; delete z.dataset.own; }
    set('trendZero', noTrend || bars || ud);
    ['trendShade', 'trendDot', 'trendExtremes', 'trendAvg'].forEach(id => set(id, noTrend || ud));
    ['trendLast', 'trendStart', 'trendLevel', 'trendPartial'].forEach(id => set(id, noTrend));
    set('trendGhost', noTrend || ud || !info.has.period);
    ['goodAt', 'badAt'].forEach(id => set(id, $('numColor').value !== 'rule'));
    set('trendCumulative', noTrend || $('trendKind').value === 'updown');
    set('trendGaps', noTrend || ['bar', 'updown'].includes($('trendKind').value));
    ['insightSentence', 'insightUnusual'].forEach(id => set(id, !info.has.date));
    set('trendTarget', noTrend || ud || $('targetFrom').value === 'none');
    set('progressShow', $('targetFrom').value === 'none');
    ['multiSort', 'multiMax', 'multiScale', 'multiTotal', 'multiSelect', 'multiRank', 'multiShare'].forEach(id => set(id, !$('multiField').value));
    ['progStart', 'progEnd', 'progAsOf'].forEach(id => set(id, $('targetFrom').value === 'none' || !$('progressShow').checked));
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
    set('showValue', $('compareTo').value === 'none');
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
    info = { has: p.has || {}, fields: p.fields || {}, rawFields: p.rawFields || {}, tooltip: p.tooltip || [], detail: p.detail || [], numParams: p.numParams || [], dateParams: p.dateParams || [], dateLevel: p.dateLevel || null, defaultLabel: p.defaultLabel || '', params: p.params || [], autoPercent: !!p.autoPercent };
    cfg = OBMergeConfig(p.config);
    $('ver').textContent = 'OnlyBANS ' + (p.version || '');
    wire();
    fillForm();
  });
})();
