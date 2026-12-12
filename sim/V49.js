// V49 Try it: backtest two-week reserve decisions.
// Tab 1 Backtest: move the cutoff week by week, forecast = average of the latest two completed weeks,
//   placed at the horizon (2 weeks ahead), reveal the actual demand, record the error; mean error and MAE grow.
// Tab 2 Demand range: ten ordered past errors, pick the 20% / 80% positions, add them to a new forecast.
// Tab 3 Reserve costs: two reserve rules (forecast + extra) priced with shortage and leftover costs on the same weeks.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', BLUE = C.cyan, RA = C.cyan, RB = C.green;
  const VIDEO_ERR = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
  const CASES = {
    parts: { key: 'parts', label: 'Parts counter (video)', unit: 'parts', dem: [10, 14, 10, 15, 9], exA: 0, exB: 2, fc: 12 },
    clinic: { key: 'clinic', label: 'Clinic (video)', unit: 'packs', dem: [7, 9, 7, 10, 6], exA: 0, exB: 1, fc: 8 },
  };
  const r2 = x => Math.round(x * 100) / 100;
  const f2 = x => fmt(r2(x));
  const sg = x => (x > 0 ? '+' + f2(x) : x < 0 ? '−' + f2(-x) : '0');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  let P, dem, H, ph, sel, errs, lowP, highP, newFc, exA, exB, cs, cl, tab = 'bt', timer = null, speed = 3, msg = '', msgOk = true;
  function load(key) {
    P = CASES[key]; dem = P.dem.slice(); H = 2; ph = 0; sel = 0; errs = VIDEO_ERR.slice(); lowP = 20; highP = 80;
    newFc = P.fc; exA = P.exA; exB = P.exB; cs = 4; cl = 1; msg = '';
  }
  load('parts');

  // ---------- the backtest ----------
  function tests(hz = H) { // every cutoff from end of week 2 that still has a target week inside the data
    const out = [];
    for (let c = 2; c + hz <= dem.length; c++) {
      const fc = (dem[c - 1] + dem[c - 2]) / 2, t = c + hz, act = dem[t - 1];
      out.push({ cut: c, a: dem[c - 2], b: dem[c - 1], fc, target: t, act, err: act - fc });
    }
    return out;
  }
  const costOf = (raw, d) => { const R = Math.max(0, Math.round(raw)), sh = Math.max(0, d - R), lo = Math.max(0, R - d); return { R, sh, lo, cost: sh * cs + lo * cl }; };
  function compute() {
    const all = tests(), n = all.length, maxPh = Math.max(0, 2 * n - 1);
    ph = clamp(ph, 0, maxPh);
    const j = n ? Math.min(Math.floor(ph / 2), n - 1) : -1, shown = n && ph % 2 === 1;
    const done = all.slice(0, n ? Math.floor((ph + 1) / 2) : 0);
    const sum = done.reduce((a, t) => a + t.err, 0), asum = done.reduce((a, t) => a + Math.abs(t.err), 0);
    const me = done.length ? sum / done.length : 0, mae = done.length ? asum / done.length : 0;
    // range
    const sorted = errs.slice().sort((a, b) => a - b), N = sorted.length;
    const kLo = clamp(Math.round(lowP / 100 * N), 1, N), kHi = clamp(Math.round(highP / 100 * N), 1, N);
    const lo = newFc + sorted[kLo - 1], hi = newFc + sorted[kHi - 1];
    // costs on every target week of the full backtest, always 2 weeks ahead (the supplier's wait)
    const weeks = tests(2).map(t => ({ t, A: costOf(t.fc + exA, t.act), B: costOf(t.fc + exB, t.act) }));
    const totA = weeks.reduce((a, w) => a + w.A.cost, 0), totB = weeks.reduce((a, w) => a + w.B.cost, 0);
    return { all, n, maxPh, j, cur: j >= 0 ? all[j] : null, shown, done, sum, asum, me, mae, sorted, N, kLo, kHi, lo, hi, weeks, totA, totB };
  }

  // ---------- UI ----------
  const svg = s('svg', { viewBox: '0 0 700 520', role: 'img', 'aria-label': 'Demand, forecasts, errors and costs', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => { stop(); load(k); draw(); }); b.dataset.k = k; return b; });
  const TABS = [['bt', '1 Backtest'], ['range', '2 Demand range'], ['cost', '3 Reserve costs']];
  const tabBtns = TABS.map(([k, l]) => { const b = btn(l, () => { stop(); tab = k; msg = ''; draw(); }); b.dataset.k = k; return b; });

  const stepper = (color, get, set, min, max, step = 1, show = v => String(v)) => {
    const lab = h('span', { style: { flex: '1 1 8.5rem', fontWeight: 650, color } });
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.4rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = d => { const b = btn(d < 0 ? '−' : '+', () => { stop(); set(clamp(get() + d * step, min, max)); msg = ''; draw(); }); b.style.minWidth = '48px'; return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, lab, mk(-1), val, mk(1));
    return { row, lab, sync: () => { val.textContent = show(get()); } };
  };
  // tab 1 controls
  const selLabel = h('span', { class: 'sim-pill', style: { color: GOLD, borderColor: GOLD } });
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const hBtns = [1, 2].map(v => { const b = btn(v === 1 ? '1 week ahead' : '2 weeks ahead', () => { stop(); H = v; ph = 0; msg = ''; draw(); }); b.dataset.v = v; return b; });
  const stepBtn = btn('Step ›', () => { stop(); step(); }, 'go');
  const playBtn = btn('▶ Play', () => { if (timer) { stop(); draw(); } else play(); });
  const spSlider = h('input', {
    type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Play speed',
    style: { flex: '1 1 7rem', minWidth: '0', accentColor: C.amber, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } },
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const btCtl = h('div', {},
    h('div', { class: 'sim-row' }, ...hBtns),
    h('div', { class: 'sim-row' }, selLabel, btn('−1', () => bumpWeek(-1)), btn('+1', () => bumpWeek(1)),
      btn('Other week ›', () => { sel = (sel + 1) % dem.length; draw(); })),
    h('div', { class: 'sim-row' }, counter),
    h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { stop(); ph = 0; msg = ''; draw(); })),
    h('div', { class: 'sim-row' }, h('span', { style: { color: C.muted, fontWeight: 650 } }, 'Speed'), spSlider),
    guessRow, guessFb);
  // tab 2 controls
  const stLow = stepper(C.violet, () => lowP, v => { lowP = Math.min(v, highP - 10); }, 10, 90, 10, v => v + '%');
  const stHigh = stepper(C.amber, () => highP, v => { highP = Math.max(v, lowP + 10); }, 20, 100, 10, v => v + '%');
  const stFc = stepper(BLUE, () => newFc, v => { newFc = v; }, 5, 40);
  stLow.lab.textContent = 'Lower position'; stHigh.lab.textContent = 'Upper position';
  const rangeCtl = h('div', {}, stLow.row, stHigh.row, stFc.row,
    h('div', { class: 'sim-row' }, btn('New past errors', () => { errs = Array.from({ length: 10 }, () => rnd(-5, 7)); draw(); }),
      btn('Video errors', () => { errs = VIDEO_ERR.slice(); draw(); })));
  // tab 3 controls
  const stA = stepper(RA, () => exA, v => { exA = v; }, -3, 6, 1, v => (v >= 0 ? '+' : '') + v);
  const stB = stepper(RB, () => exB, v => { exB = v; }, -3, 6, 1, v => (v >= 0 ? '+' : '') + v);
  const stCs = stepper(C.pink, () => cs, v => { cs = v; }, 0, 10);
  const stCl = stepper(C.violet, () => cl, v => { cl = v; }, 0, 10);
  stCs.lab.textContent = 'Shortage cost (coins)'; stCl.lab.textContent = 'Leftover cost (coins)';
  const costCtl = h('div', {}, stA.row, stB.row, stCs.row, stCl.row);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: backtest a reserve decision'),
    h('p', { class: 'sub' }, 'Test forecasts on past demand as if you were there, build a demand range from past errors, then price two reserve rules on the same weeks.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...caseBtns),
        h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...tabBtns),
        svg, btCtl, rangeCtl, costCtl,
        h('div', { class: 'sim-row' }, btn('New data', newData), btn('Start again', () => { stop(); load(P.key); draw(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const isVideo = st => st.key === 'parts' && st.dem === '10,14,10,15,9';
  const chal = challenges(ch, [
    { text: 'Backtest the parts counter at two weeks: press Step until both errors are found. Read the mean error.',
      check: st => isVideo(st) && st.H === 2 && st.done === 2,
      why: 'Plus 3 and minus 3 cancel, so the mean error is 0. The mean absolute error, 3 parts, shows the real size of the mistakes.' },
    { text: 'Demand range: with a forecast of 12, choose positions so the range runs from 9 to 18 parts.',
      check: st => st.videoErrors && st.newFc === 12 && st.lo === 9 && st.hi === 18,
      why: 'With the video errors, 10% of ten is the 1st error (−3) and 100% is the 10th (+6): 12 − 3 = 9 and 12 + 6 = 18.' },
    { text: 'Parts counter: find an extra for rule B that costs less than 9 coins over the two weeks.',
      check: st => isVideo(st) && st.H === 2 && st.cs === 4 && st.cl === 1 && st.totB < 9,
      why: 'For example plus 3 reserves 15: no shortage in week 4 and 6 leftovers in week 5, so 6 coins. Two weeks are still not proof.' },
    { text: 'Parts counter: lower the shortage cost to 1 coin. Does reserving extra still save money?',
      check: st => isVideo(st) && st.H === 2 && st.cs === 1 && st.cl === 1 && st.exA === 0 && st.exB === 2,
      why: 'No. When a shortage costs the same as a leftover, both rules cost 6 coins here: the best rule depends on the costs.' },
  ]);

  // ---------- actions ----------
  function bumpWeek(d) { stop(); dem[sel] = clamp(dem[sel] + d, 0, 40); ph = 0; msg = ''; draw(); }
  function newData() {
    stop();
    if (tab === 'range') { errs = Array.from({ length: 10 }, () => rnd(-5, 7)); newFc = rnd(6, 20); }
    else { const n = rnd(9, 12), mid = rnd(8, 16); dem = Array.from({ length: n }, () => Math.max(0, mid + rnd(-5, 5))); ph = 0; sel = 0; }
    msg = ''; draw();
  }
  function step() { const c = compute(); if (ph < c.maxPh) { ph++; msg = ''; draw(); } }
  function play() {
    const c = compute(); if (ph >= c.maxPh) ph = 0;
    msg = '';
    timer = setInterval(() => { const m = compute().maxPh; if (ph < m) ph++; if (ph >= m) stop(); draw(); }, [1600, 1200, 850, 550, 300][speed - 1]);
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '▶ Play'; }
  function guess(g) {
    stop();
    const c = compute(); if (!c.cur || c.shown) return;
    const e = c.cur.err, real = e > 0 ? 'above' : e < 0 ? 'below' : 'equal';
    ph++;
    if (g === real) { msg = `Yes! Week ${c.cur.target} needed ${c.cur.act} ${P.unit}: error ${sg(e)}.`; msgOk = true; }
    else { msg = `Not this time: week ${c.cur.target} needed ${c.cur.act} ${P.unit}, so the error is ${sg(e)}.`; msgOk = false; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const L0 = NARROW ? 36 : 48, R0 = VW - (NARROW ? 12 : 20);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO,
  }, str);
  const grid = (k, Y, YM, x0, x1) => {
    const stp = YM > 30 ? 10 : 5;
    for (let v = 0; v <= YM; v += stp) k.push(s('line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: C.line }), T(x0 - 6, Y(v) + 4, v, { fill: C.muted, size: 12, anchor: 'end' }));
  };

  function drawBacktest(c, k) {
    const TOP = 40, BOT = NARROW ? 290 : 280, ET = BOT + 74, EB = ET + 110, VH = EB + 40;
    const n = dem.length, SW = (R0 - L0) / n, X = i => L0 + SW * (i + .5), bw = Math.min(42, SW * .6);
    const YM = Math.max(20, Math.ceil(Math.max(...dem) / 5) * 5 + 5), Y = v => BOT - clamp(v, 0, YM) / YM * (BOT - TOP);
    grid(k, Y, YM, L0, R0);
    k.push(T(L0 - 6, 22, P.unit, { fill: C.muted, size: 12, anchor: 'start', font: SANS }));
    const cur = c.cur, cut = cur ? cur.cut : 2;
    dem.forEach((v, i) => {
      const wk = i + 1, known = wk <= cut, isT = cur && wk === cur.target, g = s('g', { style: 'cursor:pointer' });
      if (i === sel) g.append(s('rect', { x: X(i) - bw / 2 - 5, y: TOP - 4, width: bw + 10, height: BOT - TOP + 8, rx: 8, fill: C.pink, 'fill-opacity': .12 }));
      g.append(s('rect', { x: X(i) - SW / 2, y: TOP, width: SW, height: BOT - TOP, fill: C.bg, 'fill-opacity': .01 }));
      if (known) g.append(s('rect', { x: X(i) - bw / 2, y: Y(v), width: bw, height: BOT - Y(v), rx: 4, fill: BLUE, 'fill-opacity': cur && (wk === cur.cut || wk === cur.cut - 1) ? .95 : .5 }),
        T(X(i), Y(v) - 6, v, { fill: C.ink, size: 14, weight: 700 }));
      g.addEventListener('click', () => { stop(); sel = i; draw(); });
      k.push(g);
      if (!NARROW || n <= 8 || i % 2 === 0 || isT) k.push(T(X(i), BOT + 18, (NARROW ? '' : 'W') + wk, { fill: isT ? GOLD : C.muted, size: 12 }));
    });
    // dark screen over the future
    const cx = L0 + SW * cut;
    if (cx < R0) k.push(s('rect', { x: cx, y: TOP - 6, width: R0 - cx, height: BOT - TOP + 6, fill: '#000', 'fill-opacity': .42, 'pointer-events': 'none' }));
    if (cur) {
      const tx = X(cur.target - 1), yf = Y(cur.fc);
      if (c.shown) k.push(s('rect', { x: tx - bw / 2, y: Y(cur.act), width: bw, height: BOT - Y(cur.act), rx: 4, fill: GOLD, 'fill-opacity': .9, 'pointer-events': 'none' }),
        T(tx, Y(cur.act) - 6, cur.act, { fill: GOLD, size: 14, weight: 700 }));
      else k.push(T(tx, BOT - 12, '?', { fill: GOLD, size: 22, weight: 700 }));
      k.push(s('rect', { x: tx - bw / 2 - 3, y: yf, width: bw + 6, height: BOT - yf, rx: 4, fill: 'none', stroke: BLUE, 'stroke-width': 3, 'stroke-dasharray': '6 4', 'pointer-events': 'none' }),
        T(tx + bw / 2 + 6 + 40 * F < R0 ? tx + bw / 2 + 6 : tx - bw / 2 - 6, yf + 5, f2(cur.fc), { fill: BLUE, size: 14, weight: 700, anchor: tx + bw / 2 + 6 + 40 * F < R0 ? 'start' : 'end' }));
      // arrow from cutoff to target: the horizon
      const ay = TOP + 6;
      k.push(s('line', { x1: cx + 4, x2: tx - 6, y1: ay, y2: ay, stroke: C.amber, 'stroke-width': 2.5 }),
        s('polygon', { points: `${tx - 2},${ay} ${tx - 12},${ay - 6} ${tx - 12},${ay + 6}`, fill: C.amber }),
        T((cx + tx) / 2, ay - 8, `${H} week${H > 1 ? 's' : ''} ahead`, { fill: C.amber, size: 12, weight: 700 }));
    }
    k.push(s('line', { x1: L0, x2: R0, y1: BOT, y2: BOT, stroke: C.muted, 'stroke-width': 1.5 }),
      s('line', { x1: cx, x2: cx, y1: TOP - 14, y2: BOT + 4, stroke: BLUE, 'stroke-width': 3 }),
      T(cx, TOP - 18, 'cutoff', { fill: BLUE, size: 12, weight: 700 }));
    // errors chart
    k.push(T(L0 - 6, ET - 22, 'Backtest errors (actual − forecast)', { fill: C.ink, size: 13, weight: 700, anchor: 'start', font: SANS }));
    const em = Math.max(4, ...c.done.map(t => Math.abs(t.err))), YE = v => (ET + EB) / 2 - v / em * (EB - ET) / 2;
    const n2 = Math.max(c.n, 1), EX = i => L0 + (R0 - L0) * (i + .5) / n2, ebw = Math.min(34, (R0 - L0) / n2 * .55);
    k.push(s('line', { x1: L0, x2: R0, y1: YE(0), y2: YE(0), stroke: C.muted, 'stroke-width': 1.5 }), T(L0 - 6, YE(0) + 4, 0, { fill: C.muted, size: 12, anchor: 'end' }),
      T(L0 - 6, YE(em) + 4, '+' + f2(em), { fill: C.muted, size: 11, anchor: 'end' }), T(L0 - 6, YE(-em) + 4, '−' + f2(em), { fill: C.muted, size: 11, anchor: 'end' }));
    c.done.forEach((t, i) => {
      const col = t.err >= 0 ? C.pink : C.violet, y0 = YE(0), y1 = YE(t.err);
      k.push(s('rect', { x: EX(i) - ebw / 2, y: Math.min(y0, y1), width: ebw, height: Math.max(1.5, Math.abs(y1 - y0)), rx: 3, fill: col, 'fill-opacity': .85 }));
      if (c.n <= 8 || !NARROW) k.push(T(EX(i), t.err >= 0 ? y1 - 6 : y1 + 16, sg(t.err), { fill: col, size: 12, weight: 700 }));
    });
    if (!c.done.length) k.push(T((L0 + R0) / 2, YE(0) - 10, 'Press Step: errors build up here', { fill: C.muted, size: 13, font: SANS }));
    k.push(T((L0 + R0) / 2, EB + 22, c.done.length ? `Mean error ${sg(c.me)}   MAE ${f2(c.mae)}` : 'No errors recorded yet', { fill: C.amber, size: 15, weight: 700 }));
    return VH;
  }

  function drawRange(c, k) {
    const TOP = 30, N = c.N, SW = (R0 - L0) / N, X = i => L0 + SW * (i + .5);
    const cw = Math.min(54, SW * .82), CH = 46, cy = TOP + 30;
    k.push(T(L0 - 6, TOP, 'Ten past two-week errors, smallest to largest', { fill: C.ink, size: 13, weight: 700, anchor: 'start', font: SANS }));
    c.sorted.forEach((e, i) => {
      const isLo = i === c.kLo - 1, isHi = i === c.kHi - 1, col = isLo ? C.violet : isHi ? C.amber : C.muted;
      k.push(s('rect', { x: X(i) - cw / 2, y: cy, width: cw, height: CH, rx: 8, fill: isLo || isHi ? col : C.bg, 'fill-opacity': isLo || isHi ? .9 : 1, stroke: col, 'stroke-width': 1.5 }),
        T(X(i), cy + 30, sg(e), { fill: isLo || isHi ? '#06202a' : (e < 0 ? C.violet : e > 0 ? C.pink : C.ink), size: NARROW ? 14 : 17, weight: 700 }),
        T(X(i), cy + CH + 18, i + 1, { fill: col, size: 12, weight: isLo || isHi ? 700 : 400 }));
    });
    k.push(T(L0 - 6, cy + CH + 36, 'position', { fill: C.muted, size: 11, anchor: 'start', font: SANS }));
    // demand axis
    const AT = cy + CH + 120, lo = c.lo, hi = c.hi;
    const vmin = Math.min(0, lo - 2), vmax = Math.max(newFc + 8, hi + 3, 20), DX = v => L0 + (R0 - L0) * (v - vmin) / (vmax - vmin);
    k.push(T(L0 - 6, AT - 80, `Estimated demand range around the new forecast`, { fill: C.ink, size: 13, weight: 700, anchor: 'start', font: SANS }));
    k.push(s('rect', { x: DX(Math.min(lo, hi)), y: AT - 30, width: Math.max(2, DX(Math.max(lo, hi)) - DX(Math.min(lo, hi))), height: 46, rx: 6, fill: GOLD, 'fill-opacity': .25, stroke: GOLD, 'stroke-width': 1.5 }),
      s('line', { x1: L0, x2: R0, y1: AT + 24, y2: AT + 24, stroke: C.muted, 'stroke-width': 1.5 }));
    const stp = vmax - vmin > 30 ? 5 : 2;
    for (let v = Math.ceil(vmin / stp) * stp; v <= vmax; v += stp) k.push(s('line', { x1: DX(v), x2: DX(v), y1: AT + 24, y2: AT + 30, stroke: C.muted }), T(DX(v), AT + 46, v, { fill: C.muted, size: 12 }));
    k.push(s('line', { x1: DX(newFc), x2: DX(newFc), y1: AT - 40, y2: AT + 24, stroke: BLUE, 'stroke-width': 4 }),
      T(DX(newFc), AT - 46, `forecast ${newFc}`, { fill: BLUE, size: 14, weight: 700 }),
      T(DX(lo), AT + 68, f2(lo), { fill: C.violet, size: 16, weight: 700 }), T(DX(hi), AT + 68, f2(hi), { fill: C.amber, size: 16, weight: 700 }),
      T(L0 - 4, AT + 92, P.unit, { fill: C.muted, size: 12, anchor: 'start', font: SANS }));
    return AT + 104;
  }

  function drawCost(c, k) {
    const TOP = 40, BOT = NARROW ? 280 : 270, W = c.weeks, n = Math.max(W.length, 1);
    const ds = W.flatMap(w => [w.t.act, w.A.R, w.B.R]);
    const YM = Math.max(20, Math.ceil(Math.max(0, ...ds) / 5) * 5 + 5), Y = v => BOT - clamp(v, 0, YM) / YM * (BOT - TOP);
    const SW = (R0 - L0) / n, X = i => L0 + SW * (i + .5), bw = Math.min(46, SW * .45);
    grid(k, Y, YM, L0, R0);
    k.push(T(L0 - 6, 22, `${P.unit}: gold = demand, lines = reserve`, { fill: C.muted, size: 12, anchor: 'start', font: SANS }),
      s('line', { x1: L0, x2: R0, y1: BOT, y2: BOT, stroke: C.muted, 'stroke-width': 1.5 }));
    W.forEach((w, i) => {
      const x = X(i);
      k.push(s('rect', { x: x - bw / 2, y: Y(w.t.act), width: bw, height: BOT - Y(w.t.act), rx: 4, fill: GOLD, 'fill-opacity': .85 }),
        T(x, BOT + 18, (NARROW ? 'W' : 'Week ') + w.t.target, { fill: C.muted, size: 12 }));
      [[w.A, RA, -1], [w.B, RB, 1]].forEach(([p, col, o]) => {
        const yy = Y(p.R) + o * 1.5;
        k.push(s('line', { x1: x - bw / 2 - 8, x2: x + bw / 2 + 8, y1: yy, y2: yy, stroke: col, 'stroke-width': 3.5, 'stroke-dasharray': o < 0 ? '8 4' : null }));
      });
      if (!NARROW || n <= 5) {
        k.push(T(x, BOT + 36, `A ${f2(w.A.cost)}`, { fill: RA, size: 12, weight: 700 }), T(x, BOT + 52, `B ${f2(w.B.cost)}`, { fill: RB, size: 12, weight: 700 }));
      }
    });
    // total cost bars
    const BT = BOT + 92, max = Math.max(1, c.totA, c.totB), BW = R0 - L0 - 80 * F;
    k.push(T(L0 - 6, BT - 10, 'Total cost over the same weeks (coins)', { fill: C.ink, size: 13, weight: 700, anchor: 'start', font: SANS }));
    [['A', c.totA, RA, exA], ['B', c.totB, RB, exB]].forEach(([nm, v, col, ex], i) => {
      const y = BT + i * 40;
      k.push(T(L0 - 6, y + 21, `${nm} ${ex >= 0 ? '+' : ''}${ex}`, { fill: col, size: 13, weight: 700, anchor: 'start' }),
        s('rect', { x: L0 + 46 * F, y: y + 4, width: Math.max(2, BW * v / max), height: 26, rx: 5, fill: col, 'fill-opacity': .8 }),
        T(L0 + 46 * F + Math.max(2, BW * v / max) + 6, y + 23, f2(v), { fill: col, size: 15, weight: 700, anchor: 'start' }));
    });
    return BT + 92;
  }

  // ---------- draw ----------
  function draw() {
    const c = compute(), k = [], U = P.unit;
    const VH = tab === 'bt' ? drawBacktest(c, k) : tab === 'range' ? drawRange(c, k) : drawCost(c, k);
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(...k);

    // formula box
    const lines = [];
    if (tab === 'bt') {
      const cur = c.cur;
      if (!cur) lines.push(['Need more weeks for this horizon.', C.pink]);
      else {
        lines.push([`Cutoff: end of week ${cur.cut}`, BLUE],
          [`Forecast = (${cur.a} + ${cur.b}) ÷ 2 = ${f2(cur.a + cur.b)} ÷ 2 = ${f2(cur.fc)}`, BLUE],
          [`for week ${cur.target} (${H} week${H > 1 ? 's' : ''} ahead)`, BLUE]);
        if (c.shown) lines.push([`Actual week ${cur.target}: ${cur.act}`, GOLD], [`Error = ${cur.act} − ${f2(cur.fc)} = ${sg(cur.err)}`, cur.err >= 0 ? C.pink : C.violet]);
        else lines.push(['Actual: hidden until we move forward', C.muted]);
      }
      if (c.done.length) {
        const es = c.done.map((t, i) => (i === 0 ? sg(t.err) : (t.err < 0 ? '− ' + f2(-t.err) : '+ ' + f2(t.err)))), ab = c.done.map(t => f2(Math.abs(t.err)));
        lines.push(' ', [`Mean error = (${es.join(' ')}) ÷ ${c.done.length}`, C.ink], [`   = ${f2(c.sum)} ÷ ${c.done.length} = ${sg(c.me)}`, C.ink],
          [`MAE = (${ab.join(' + ')}) ÷ ${c.done.length}`, C.amber], [`   = ${f2(c.asum)} ÷ ${c.done.length} = ${f2(c.mae)}`, C.amber]);
      }
    } else if (tab === 'range') {
      lines.push([`Lower: ${lowP}% of ${c.N} = ${f2(lowP / 100 * c.N)} → error no. ${c.kLo} = ${sg(c.sorted[c.kLo - 1])}`, C.violet],
        [`Upper: ${highP}% of ${c.N} = ${f2(highP / 100 * c.N)} → error no. ${c.kHi} = ${sg(c.sorted[c.kHi - 1])}`, C.amber],
        [`Low end:  ${newFc} ${c.sorted[c.kLo - 1] < 0 ? '−' : '+'} ${Math.abs(c.sorted[c.kLo - 1])} = ${f2(c.lo)}`, C.violet],
        [`High end: ${newFc} ${c.sorted[c.kHi - 1] < 0 ? '−' : '+'} ${Math.abs(c.sorted[c.kHi - 1])} = ${f2(c.hi)}`, C.amber],
        [`Range: ${f2(c.lo)} to ${f2(c.hi)} ${U}`, GOLD]);
    } else {
      const lineFor = (nm, p, w) => {
        if (p.sh > 0) return `${nm} ${f2(p.R)}: short ${f2(p.sh)} × ${cs} = ${f2(p.cost)}`;
        if (p.lo > 0) return `${nm} ${f2(p.R)}: left ${f2(p.lo)} × ${cl} = ${f2(p.cost)}`;
        return `${nm} ${f2(p.R)}: exact, 0`;
      };
      const show = c.weeks.slice(0, 4);
      show.forEach(w => lines.push([`Week ${w.t.target}: forecast ${f2(w.t.fc)}, demand ${w.t.act}`, GOLD],
        [`  ${lineFor('A', w.A, w)}`, RA], [`  ${lineFor('B', w.B, w)}`, RB]));
      if (c.weeks.length > 4) lines.push([`... and ${c.weeks.length - 4} more weeks`, C.muted]);
      lines.push(' ', [`Total A = ${c.weeks.map(w => f2(w.A.cost)).join(' + ')} = ${f2(c.totA)}`, RA],
        [`Total B = ${c.weeks.map(w => f2(w.B.cost)).join(' + ')} = ${f2(c.totB)}`, RB],
        [c.totA === c.totB ? 'Same cost' : `${c.totB < c.totA ? 'B' : 'A'} saves ${f2(Math.abs(c.totA - c.totB))} coins`, C.green]);
    }
    fbox(box, lines);
    note.textContent = tab === 'bt'
      ? 'Each forecast uses only demand known at its cutoff, including that week. Never use future demand to prepare a past forecast.'
      : tab === 'range' ? 'The range is an estimate from past errors, not a guarantee. Demand can still fall outside it.'
        : `Rule = forecast + extra, always 2 weeks ahead, rounded to whole ${U}. Each missing one costs ${cs} coins, each unused one ${cl}. Equal mistakes can cost very different amounts.`;

    // controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === P.key ? 'go' : 'ghost'); });
    tabBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === tab ? 'go' : 'ghost'); });
    btCtl.style.display = tab === 'bt' ? '' : 'none';
    rangeCtl.style.display = tab === 'range' ? '' : 'none';
    costCtl.style.display = tab === 'cost' ? '' : 'none';
    hBtns.forEach(b => { b.className = 'sim-btn ' + (+b.dataset.v === H ? 'go' : 'ghost'); });
    const hid = c.cur && sel + 1 > c.cur.cut && !(c.shown && sel + 1 === c.cur.target);
    selLabel.textContent = `Week ${sel + 1}: ${hid ? 'hidden' : dem[sel] + ' ' + U}`;
    counter.textContent = `TESTS DONE: ${c.done.length} OF ${c.n}`;
    stepBtn.textContent = c.cur && !c.shown ? 'Step: reveal actual ›' : 'Step: move cutoff ›';
    stepBtn.disabled = ph >= c.maxPh; stepBtn.style.opacity = stepBtn.disabled ? .45 : 1;
    playBtn.textContent = timer ? '⏸ Pause' : '▶ Play';
    if (c.cur && !c.shown && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: will week ${c.cur.target} need more or fewer than ${f2(c.cur.fc)}?`),
        btn('More', () => guess('above')), btn('Fewer', () => guess('below')), btn('Exactly', () => guess('equal')));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';
    stA.lab.textContent = 'Rule A extra'; stB.lab.textContent = 'Rule B extra';
    for (const st of [stLow, stHigh, stFc, stA, stB, stCs, stCl]) st.sync();
    stFc.lab.textContent = `New forecast (${U})`;

    chal.update({ key: P.key, dem: dem.join(), H, done: c.done.length, newFc, lo: c.lo, hi: c.hi, totA: c.totA, totB: c.totB, cs, cl, exA, exB, videoErrors: errs.join() === VIDEO_ERR.join() });
  }

  draw();
  return () => stop();
}
