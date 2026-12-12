// V58 Try it: production lots, quantity discounts and backorders.
// Three views of the same filter shop (plus the notebook shop). The stock graph runs cycle by cycle
// with Step / Play, the cost graph below reacts to every change, and the formula box shows every number.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c', GOLD = '#ffd166';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const CID = 'v58c' + Math.floor(Math.random() * 1e6);
  const r2 = x => fmt(Math.round(x * 100) / 100);
  const share = (a, b) => { const v = a / b; return Math.abs(Math.round(v * 100) / 100 - v) < 1e-9 ? fmt(v) : `${a}/${b}`; };

  const CASES = {
    prod: { key: 'prod', mode: 'prod', name: 'Production (video)', item: 'filters', D: 100, P: 200, K: 8, hc: 1, Q: 60 },
    disc: { key: 'disc', mode: 'disc', name: 'Discount (video)', item: 'filters', D: 100, K: 8, hc: 1, Q: 40, p0: 50, p1: 49, th: 60 },
    back: { key: 'back', mode: 'back', name: 'Backorders (video)', item: 'filters', D: 100, K: 8, hc: 1, Q: 40, B: 10, b: 2, p0: 50 },
    note: { key: 'note', mode: 'back', name: 'Notebook shop (video)', item: 'notebooks', D: 80, K: 4, hc: 1, Q: 40, B: 8, b: 3, p0: 30 },
  };
  let V; // current values; prices are kept in tenths of a coin
  const load = k => { V = { P: 200, p0: 50, p1: 49, th: 60, B: 0, b: 2, ...CASES[k] }; };
  load('prod');
  const same = k => { const c = CASES[k]; return V.key === k && Object.keys(c).every(x => c[x] === V[x] || ['Q', 'B', 'name', 'item'].includes(x) || (k === 'disc' && ['p1', 'th'].includes(x))); };
  const sameCore = k => { const c = CASES[k]; return V.key === k && V.D === c.D && V.K === c.K && V.hc === c.hc; };

  // ---------- maths ----------
  const prodM = () => V.Q * (1 - V.D / V.P);                               // largest stock while producing
  const prodCost = q => ({ setup: V.K * V.D / q, hold: V.hc * q * (1 - V.D / V.P) / 2 });
  const epq = () => Math.sqrt(2 * V.D * V.K / (V.hc * (1 - V.D / V.P)));
  const eoq = () => Math.sqrt(2 * V.D * V.K / V.hc);
  const priceAt = q => (q >= V.th ? V.p1 : V.p0) / 10;
  const discTot = q => priceAt(q) * V.D + V.K * V.D / q + V.hc * q / 2;
  function discBest() {
    const E = eoq();
    const pickInt = (lo, hi) => { let best = null; for (const q of [Math.floor(E), Math.ceil(E), lo, hi]) { if (q < lo || q > hi || q < 1) continue; if (!best || discTot(q) < discTot(best) - 1e-9) best = q; } return best; };
    const qN = V.th > 1 ? pickInt(1, V.th - 1) : null;
    const qD = pickInt(Math.max(1, V.th), Math.max(V.th, Math.ceil(E) + 1, 1));
    return { qN, qD };
  }
  const backCost = B => { const Q = V.Q; return { hold: V.hc * (Q - B) * (Q - B) / (2 * Q), wait: V.b * B * B / (2 * Q) }; };
  const bestB = () => { let bb = 0; for (let B = 0; B <= V.Q; B++) { const a = backCost(B), c = backCost(bb); if (a.hold + a.wait < c.hold + c.wait - 1e-9) bb = B; } return bb; };
  const bestProdQ = () => { let bq = 1, bc = Infinity; for (let q = 1; q <= 1000; q++) { const c = prodCost(q), v = c.setup + c.hold; if (v < bc - 1e-12) { bc = v; bq = q; } } return bq; };

  // ---------- the cycle timeline ----------
  const cyc = () => V.Q / V.D;
  function events() {
    const L = cyc(), ev = [], D = V.D, Q = V.Q, it = V.item;
    for (let c = 0; c < 3; c++) {
      const t0 = c * L;
      if (V.mode === 'prod') {
        const tp = Q / V.P, M = prodM();
        ev.push({ t: t0, m: [[`Week ${r2(t0)}: production starts.`, C.cyan], `Stock grows at ${V.P} − ${D} = ${V.P - D} per week.`] });
        ev.push({ t: t0 + tp, m: [[`Week ${r2(t0 + tp)}: lot done: ${Q} ÷ ${V.P} = ${r2(tp)} weeks.`, C.cyan], `Customers took ${D} × (${Q} ÷ ${V.P}) = ${r2(D * tp)}.`, [`Largest stock = ${Q} − ${r2(D * tp)} = ${r2(M)}`, C.green]] });
      } else if (V.mode === 'disc') {
        ev.push({ t: t0, m: [[`Week ${r2(t0)}: ${Q} ${it} arrive at once.`, C.cyan], `Stock = ${Q}.`] });
      } else {
        const B = V.B;
        ev.push({ t: t0, m: [[`Week ${r2(t0)}: ${Q} ${it} arrive.`, C.cyan], c === 0 && B ? `First serve the ${B} waiting orders.` : `Serve the ${B} waiting orders first.`, [`${Q} − ${B} = ${Q - B} stay on the shelf.`, C.green]] });
        if (B > 0 && B < Q) ev.push({ t: t0 + (Q - B) / D, m: [[`Week ${r2(t0 + (Q - B) / D)}: shelf empty after ${Q - B} ÷ ${D} = ${r2((Q - B) / D)} weeks.`, C.pink], 'Customers now wait: backorders.'] });
      }
    }
    ev.push({ t: 3 * L, m: [[`Week ${r2(3 * L)}: three cycles of ${r2(L)} weeks done.`, C.cyan]] });
    return ev;
  }
  function stockAt(t) {
    const L = cyc(), x = (Math.min(t, 3 * L - 1e-7) + 1e-9) % L, D = V.D;
    if (V.mode === 'prod') { const tp = V.Q / V.P; return x < tp ? (V.P - D) * x : prodM() - D * (x - tp); }
    if (V.mode === 'disc') return V.Q - D * x;
    return V.Q - V.B - D * x;
  }
  let tc = 0, timer = null, speed = 3, lastEv = 0;
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function resetRun() { stop(); tc = 0; lastEv = 0; }
  function step() {
    stop();
    const ev = events(), nx = ev.find(e => e.t > tc + 1e-9);
    if (nx) tc = nx.t;
    draw();
  }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (tc >= 3 * cyc() - 1e-9) tc = 0;
    timer = setInterval(() => {
      tc = Math.min(3 * cyc(), tc + cyc() / 120 * speed);
      if (tc >= 3 * cyc() - 1e-9) stop();
      draw();
    }, 50);
    draw();
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 560', role: 'img', 'aria-label': 'Stock graph and weekly cost graph' });
  const stepper = (color, label, get, set, d, min, max, show) => {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.4rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = sg => { const b = btn(sg > 0 ? '+' : '−', () => { set(Math.max(min(), Math.min(max(), get() + sg * d))); edited(); }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus' : ' minus')); return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, mk(-1), val, mk(1)));
    return { row, sync: () => { val.textContent = show ? show(get()) : String(get()); } };
  };
  const c = (x) => () => x;
  const ST = {
    Q: stepper(C.pink, 'Lot / order size Q', () => V.Q, v => { V.Q = v; if (V.B > v) V.B = v; }, 1, c(1), c(1000)),
    D: stepper(C.cyan, 'Demand per week', () => V.D, v => { V.D = v; if (V.P <= v) V.P = v + 20; }, 10, c(10), c(300)),
    P: stepper(C.violet, 'Machine makes per week', () => V.P, v => { V.P = v; }, 20, () => V.D + 20, c(1000)),
    K: stepper(BLUE, 'Cost to start one run / order', () => V.K, v => { V.K = v; }, 1, c(1), c(30)),
    hc: stepper(ORANGE, 'Holding: one item, one week', () => V.hc, v => { V.hc = v; }, 1, c(1), c(5)),
    p0: stepper(C.ink, 'Normal price', () => V.p0, v => { V.p0 = v; if (V.p1 > v) V.p1 = v; }, 1, c(1), c(200), x => fmt(x / 10)),
    p1: stepper(C.green, 'Discount price', () => V.p1, v => { V.p1 = v; }, 1, c(1), () => V.p0, x => fmt(x / 10)),
    th: stepper(C.green, 'Discount from (items)', () => V.th, v => { V.th = v; }, 5, c(5), c(200)),
    b: stepper(ORANGE, 'Waiting cost: one item, one week', () => V.b, v => { V.b = v; }, 1, c(1), c(10)),
    B: stepper(C.pink, 'Waiting orders allowed B', () => V.B, v => { V.B = v; }, 1, c(0), () => V.Q),
  };
  const ROWS = { prod: ['Q', 'P', 'D', 'K', 'hc'], disc: ['Q', 'p0', 'p1', 'th', 'D', 'K', 'hc'], back: ['B', 'Q', 'b', 'D', 'K', 'hc'] };
  const rowsEl = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { load(k); guessMsg = ''; edited(); }); b.dataset.k = k; return b; });
  const playBtn = btn('▶ Play', play);
  const spSlider = h('input', { type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: '0', accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; } });
  const counter = h('div', { class: 'sim-row' }), legend = h('div', { class: 'sim-row' });
  const box = h('div'), log = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: production, discounts and waiting customers'),
    h('p', { class: 'sub' }, 'Pick a case. Change the numbers and watch the stock picture and the weekly costs. Step through three cycles. Tap the cost graph to change Q (or B for backorders).'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg, legend, counter,
          h('div', { class: 'sim-row' }, btn('Step ›', step, 'go'), playBtn, h('span', { style: { color: C.muted } }, 'speed'), spSlider,
            btn('Reset run', () => { resetRun(); draw(); }))),
        h('div', { class: 'sim-card' }, rowsEl,
          h('div', { class: 'sim-row' }, btn('New random numbers', randomCase), btn('Best choice', bestChoice)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, log), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function edited() { guessMsg = ''; resetRun(); draw(); }
  function bestChoice() {
    if (V.mode === 'prod') V.Q = bestProdQ();
    else if (V.mode === 'disc') { const { qN, qD } = discBest(); V.Q = qN != null && discTot(qN) <= discTot(qD) ? qN : qD; }
    else V.B = bestB();
    edited();
  }
  function randomCase() {
    V.D = 20 * rnd(2, 8); V.K = rnd(2, 12); V.hc = rnd(1, 3);
    if (V.mode === 'prod') { V.P = V.D + 20 * rnd(1, 10); V.Q = rnd(10, 120); }
    else if (V.mode === 'disc') { V.p0 = 10 * rnd(3, 9); V.p1 = V.p0 - rnd(1, 3); V.th = 5 * rnd(4, 20); V.Q = rnd(10, 80); }
    else { V.Q = rnd(20, 80); V.b = rnd(1, 6); V.B = rnd(0, Math.floor(V.Q / 2)); }
    V.key = 'rand'; guessMsg = ''; edited();
  }
  function guess(i, ans, okMsg, noMsg) { guessOk = i === ans; guessMsg = guessOk ? okMsg : noMsg; draw(); }

  const chal = challenges(ch, [
    { text: 'Production: find the lot Q with the lowest weekly cost.',
      check: st => st.prodVideo && st.Q === st.bestProdQ,
      why: 'Q × Q = 3200, so the best lot is about 56.6. Each weekly cost is about 14.14 coins there; 57 is the closest whole lot.' },
    { text: 'Production: make the machine produce 400 filters per week. Then find the new best lot.',
      check: st => st.mode === 'prod' && st.core && st.P === 400 && st.Q === st.bestProdQ,
      why: 'A faster machine leaves more filters in stock, so holding costs more and the best lot drops to about 46.' },
    { text: 'Discount: change the discount so that 40 filters at the normal price become the cheaper order.',
      check: st => st.mode === 'disc' && st.core && st.normalWins,
      why: 'If the discount is too small or needs too big an order, the extra holding cost is larger than the purchase saving.' },
    { text: 'Backorders, filter shop, Q = 40: find the number of waiting filters B with the lowest cost.',
      check: st => st.backVideo && st.Q === 40 && st.B === st.bestB,
      why: 'At B = 13, holding plus waiting is about 13.34 coins, the lowest. B = 12 gives 13.4 and B = 14 gives 13.35.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const X0 = NARROW ? 50 : 60, X1 = VW - 16;
  const T1 = 44, B1 = NARROW ? 250 : 236, T2 = B1 + 86, B2 = T2 + (NARROW ? 210 : 190), VH = B2 + 44;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);
  let xMaxC = 100;
  const toSvg = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  let dragging = false;
  const setAt = e => {
    const p = toSvg(e), v = Math.round((p.x - X0) / (X1 - X0) * xMaxC);
    if (V.mode === 'back') { const nb = Math.max(0, Math.min(V.Q, v)); if (nb !== V.B) { V.B = nb; edited(); } }
    else { const nq = Math.max(1, Math.min(1000, v)); if (nq !== V.Q) { V.Q = nq; edited(); } }
  };
  svg.addEventListener('pointerdown', e => { const p = toSvg(e); if (p.y < T2 - 30 || p.x < X0 - 10) return; dragging = true; svg.setPointerCapture(e.pointerId); setAt(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  function costPanel(k, title, curves, xLabel, xCur, yLo, yHi, marks) {
    const XQ = q => X0 + q / xMaxC * (X1 - X0), YC = v => B2 - (v - yLo) / (yHi - yLo) * (B2 - T2);
    k.push(T(8, T2 - 26, title, { font: SANS, size: 15, weight: 700, fill: GOLD }),
      s('clipPath', { id: CID }, s('rect', { x: X0, y: T2, width: X1 - X0, height: B2 - T2 })));
    const qt = Math.max(1, Math.ceil(xMaxC / (NARROW ? 5 : 10)));
    for (let q = 0; q <= xMaxC; q += qt) k.push(T(XQ(q), B2 + 18, q, { fill: C.muted, size: 12, anchor: 'middle' }));
    k.push(T(X1, B2 + 36, xLabel, { fill: C.muted, size: 12, anchor: 'end', font: SANS }),
      T(X0 - 6, B2 + 4, r2(yLo), { fill: C.muted, size: 11, anchor: 'end' }), T(X0 - 6, T2 + 10, r2(yHi), { fill: C.muted, size: 11, anchor: 'end' }),
      s('line', { x1: X0, x2: X1, y1: B2, y2: B2, stroke: C.muted }), s('line', { x1: X0, x2: X0, y1: T2, y2: B2, stroke: C.muted }));
    for (const cv of curves) {
      let p = '', prev = null;
      for (let i = 0; i <= 200; i++) {
        const q = Math.max(cv.from != null ? cv.from : 0.5, xMaxC * i / 200), y = cv.f(q);
        const jump = cv.jumpAt != null && prev != null && prev < cv.jumpAt && q >= cv.jumpAt;
        p += (p && !jump ? ' L' : ' M') + XQ(q).toFixed(1) + ',' + YC(y).toFixed(1); prev = q;
      }
      k.push(s('path', { d: p, fill: 'none', stroke: cv.col, 'stroke-width': cv.w || 2.5, 'stroke-dasharray': cv.dash || null, 'clip-path': `url(#${CID})` }));
    }
    for (const m of marks) {
      const fits = XQ(m.x) + 4 + m.label.length * 12 * F * 0.62 <= X1;
      k.push(s('line', { x1: XQ(m.x), x2: XQ(m.x), y1: T2, y2: B2, stroke: m.col, 'stroke-dasharray': '4 5' }),
        T(fits ? XQ(m.x) + 4 : XQ(m.x) - 4, T2 + 14 + (m.dy || 0), m.label, { fill: m.col, size: 12, weight: 700, anchor: fits ? 'start' : 'end' }));
    }
    const qx = XQ(xCur);
    k.push(s('line', { x1: qx, x2: qx, y1: T2, y2: B2, stroke: C.pink, 'stroke-width': 2 }));
    for (const cv of curves) if (!cv.dash) { const y = cv.f(Math.max(cv.from != null ? cv.from : 0.5, xCur)); if (y >= yLo && y <= yHi) k.push(s('circle', { cx: qx, cy: YC(y), r: 6 * F, fill: cv.col, stroke: C.bg, 'stroke-width': 2 })); }
  }

  function draw() {
    const k = [], L = cyc(), D = V.D, Q = V.Q, it = V.item, mode = V.mode;
    // --- stock graph ---
    const top = mode === 'prod' ? Q : mode === 'disc' ? Q : Math.max(Q - V.B, 1);
    const bot = mode === 'back' ? -V.B : 0;
    const yHiS = top * 1.12, yLoS = bot < 0 ? bot * 1.25 : 0;
    const X = t => X0 + t / (3 * L) * (X1 - X0), Y = v => B1 - (v - yLoS) / (yHiS - yLoS) * (B1 - T1);
    k.push(T(8, 22, `Stock of ${it} over three cycles`, { font: SANS, size: 15, weight: 700, fill: C.cyan }));
    for (let cI = 0; cI <= 3; cI++) k.push(s('line', { x1: X(cI * L), x2: X(cI * L), y1: T1, y2: B1, stroke: C.line }), T(X(cI * L), B1 + 18, r2(cI * L), { fill: C.muted, size: 12, anchor: 'middle' }));
    k.push(T(X1, B1 + 36, 'weeks', { fill: C.muted, size: 12, anchor: 'end', font: SANS }));
    // shapes per cycle
    for (let cI = 0; cI < 3; cI++) {
      const t0 = cI * L;
      if (mode === 'prod') {
        const tp = Q / V.P, M = prodM();
        k.push(s('polygon', { points: `${X(t0)},${Y(0)} ${X(t0 + tp)},${Y(M)} ${X(t0 + L)},${Y(0)}`, fill: ORANGE, 'fill-opacity': .18 }),
          s('rect', { x: X(t0), y: B1 + 2, width: Math.max(1, X(t0 + tp) - X(t0)), height: 6, fill: C.violet, rx: 3 }));
      } else if (mode === 'disc') {
        k.push(s('polygon', { points: `${X(t0)},${Y(0)} ${X(t0)},${Y(Q)} ${X(t0 + L)},${Y(0)}`, fill: ORANGE, 'fill-opacity': .18 }));
      } else {
        const te = t0 + (Q - V.B) / D;
        k.push(s('polygon', { points: `${X(t0)},${Y(0)} ${X(t0)},${Y(Q - V.B)} ${X(te)},${Y(0)}`, fill: BLUE, 'fill-opacity': .22 }),
          s('polygon', { points: `${X(te)},${Y(0)} ${X(t0 + L)},${Y(-V.B)} ${X(t0 + L)},${Y(0)}`, fill: ORANGE, 'fill-opacity': .3 }));
      }
    }
    // the line, drawn up to the cursor
    let d = '';
    const N = 300;
    for (let i = 0; i <= N; i++) {
      const t = 3 * L * i / N; if (t > tc + 1e-9) break;
      d += (d ? ' L' : 'M') + X(t).toFixed(1) + ',' + Y(stockAt(t)).toFixed(1);
      const tn = 3 * L * (i + 1) / N;
      if (mode !== 'prod' && Math.floor(tn / L + 1e-9) > Math.floor(t / L + 1e-9) && tn <= tc + 1e-9) { const tj = Math.floor(tn / L + 1e-9) * L; d += ` L${X(tj).toFixed(1)},${Y(mode === 'disc' ? 0 : -V.B).toFixed(1)}`; }
    }
    if (tc > 0) d += ` L${X(tc).toFixed(1)},${Y(stockAt(tc)).toFixed(1)}`;
    k.push(s('line', { x1: X0, x2: X1, y1: Y(0), y2: Y(0), stroke: C.muted, 'stroke-width': 1.5 }),
      s('line', { x1: X0, x2: X0, y1: T1, y2: B1, stroke: C.muted }),
      T(X0 - 10, Y(0) + 4, '0', { fill: C.muted, size: 12, anchor: 'end' }));
    if (mode === 'prod') k.push(s('line', { x1: X0, x2: X1, y1: Y(Q), y2: Y(Q), stroke: C.pink, 'stroke-opacity': .6, 'stroke-dasharray': '6 6' }),
      T(X1 - 4, Y(Q) - 6, `lot Q = ${Q}`, { fill: C.pink, size: 12, anchor: 'end' }),
      T(X0 - 6, Y(prodM()) + 4, r2(prodM()), { fill: C.green, size: 12, anchor: 'end' }));
    else k.push(T(X0 - 6, Y(top) + 4, String(top), { fill: C.muted, size: 12, anchor: 'end' }));
    if (mode === 'back' && V.B) k.push(T(X0 - 6, Y(-V.B) + 4, `−${V.B}`, { fill: ORANGE, size: 12, anchor: 'end' }), T(X1 - 4, Y(-V.B) + 18 * F > B1 ? Y(-V.B) - 6 : Y(-V.B) + 16, 'waiting orders', { fill: ORANGE, size: 12, anchor: 'end', font: SANS }));
    k.push(s('path', { d: d || `M${X0},${Y(stockAt(0))}`, fill: 'none', stroke: C.cyan, 'stroke-width': 3, 'stroke-linejoin': 'round' }),
      s('circle', { cx: X(tc), cy: Y(stockAt(tc)), r: 6 * F, fill: C.ink }));

    // --- cost panel ---
    let fl = [], legendPills = [], gq = null;
    if (mode === 'prod') {
      const E = epq(), pc = prodCost(Q), tot = pc.setup + pc.hold, mn = 2 * Math.sqrt(V.D * V.K * V.hc * (1 - V.D / V.P) / 2);
      xMaxC = Math.max(20, Math.ceil(Math.max(2.6 * E, Q * 1.15) / 10) * 10);
      costPanel(k, 'Weekly costs (coins) for each lot Q', [
        { f: q => V.K * V.D / q, col: BLUE }, { f: q => V.hc * q * (1 - V.D / V.P) / 2, col: ORANGE },
        { f: q => V.hc * q / 2, col: ORANGE, dash: '3 6', w: 1.5 },
        { f: q => V.K * V.D / q + V.hc * q * (1 - V.D / V.P) / 2, col: GOLD, w: 3.5 }], 'lot Q', Q, 0, 2.6 * mn,
      [{ x: E, col: C.green, label: `best ≈ ${r2(E)}` }]);
      legendPills = [pill('setup cost', BLUE), pill('holding cost', ORANGE), pill('dashed: all at once', ORANGE), pill('total', GOLD)];
      const tp = Q / V.P, M = prodM();
      fl = [
        `Time to make the lot = ${Q} ÷ ${V.P} = ${r2(tp)} weeks`,
        `Taken meanwhile = ${D} × (${Q} ÷ ${V.P}) = ${r2(D * tp)}`,
        [`Largest stock = ${Q} − ${r2(D * tp)} = ${r2(M)}`, C.green],
        [`Average stock = ${r2(M)} ÷ 2 = ${r2(M / 2)}`, C.cyan],
        [`Holding cost = ${r2(M / 2)} × ${V.hc} = ${r2(pc.hold)} coins`, ORANGE],
        [`Setup cost = ${D} ÷ ${Q} × ${V.K} = ${r2(pc.setup)} coins`, BLUE],
        [`Total = ${r2(tot)} coins per week`, GOLD],
        ' ',
        [`Best lot: setup cost = holding cost`, C.muted],
        [`Q × Q = 2 × ${D} × ${V.K} ÷ (${V.hc} × (1 − ${D} ÷ ${V.P}))`, C.muted],
        [`      = ${r2(E * E)} → Q ≈ ${r2(E)}, total ≈ ${r2(mn)}`, C.green],
      ];
      gq = { q: `We make ${Q}. What is the largest stock?`, opts: [String(Q), r2(M), r2(M / 2)], ans: 1,
        ok: `Yes! Customers take ${r2(D * tp)} while we make the lot, so the top is ${r2(M)}.`, no: `Not quite. Production and demand happen at the same time. Look at the top of the triangle.` };
    } else if (mode === 'disc') {
      const { qN, qD } = discBest(), E = eoq();
      const tN = qN != null ? discTot(qN) : Infinity, tD = discTot(qD), best = Math.min(tN, tD), tq = discTot(Q);
      xMaxC = Math.max(20, Math.ceil(Math.max(2 * E, V.th * 1.3, Q * 1.15) / 10) * 10);
      const yLo = Math.floor(best - 8), yHi = Math.ceil(best + Math.max(30, (Math.max(tN === Infinity ? tD : tN, tD) - best) * 2 + 12));
      const mk = [{ x: V.th, col: C.green, label: `discount from ${V.th}` }];
      costPanel(k, 'Full weekly cost (coins) for each order size', [{ f: discTot, col: GOLD, w: 3.5, from: 1, jumpAt: V.th }], 'order size Q', Q, yLo, yHi, mk);
      legendPills = [pill('full weekly cost', GOLD), pill('green line: discount starts', C.green)];
      const part = (q, label) => {
        const pr = priceAt(q), pu = pr * D, o = V.K * D / q, ho = V.hc * q / 2;
        return [[`${label}: Q = ${q}, price ${fmt(pr)}`, C.cyan], `  purchase ${D} × ${fmt(pr)} = ${r2(pu)}`, `  ordering ${D * V.K} ÷ ${q} = ${r2(o)}`, `  holding ${q} ÷ 2 × ${V.hc} = ${r2(ho)}`, [`  total = ${r2(pu + o + ho)}`, GOLD]];
      };
      fl = [...(qN != null ? part(qN, 'Best at normal price') : [['No order is below the discount line.', C.muted]]), ...part(qD, 'Best at discount price'),
        ' ', tN < tD - 1e-9 ? [`Normal price wins by ${r2(tD - tN)} coins.`, C.green] : tD < tN - 1e-9 ? [`Discount wins by ${r2(tN - tD)} coins.`, C.green] : ['Both cost the same.', C.green],
        [`Your Q = ${Q}: total ${r2(tq)} coins`, C.pink]];
      gq = qN != null ? { q: 'Which order is cheaper per week?', opts: [`${qN} at ${fmt(V.p0 / 10)}`, `${qD} at ${fmt(V.p1 / 10)}`, 'both cost the same'], ans: Math.abs(tN - tD) < 1e-9 ? 2 : tN < tD ? 0 : 1,
        ok: `Yes! Compare full weekly costs: ${r2(tN)} and ${r2(tD)}.`, no: `Not this time. Add purchase, ordering and holding: ${r2(tN)} and ${r2(tD)}.` } : null;
    } else {
      const bc = backCost(V.B), b0 = backCost(0), ord = V.K * D / Q, pu = V.p0 / 10 * D, Bs = bestB();
      xMaxC = Math.max(1, Q);
      const all = B => { const x = backCost(B); return x.hold + x.wait; };
      costPanel(k, 'Holding + waiting cost (coins) for each B', [
        { f: B => backCost(B).hold, col: BLUE, from: 0 }, { f: B => backCost(B).wait, col: ORANGE, from: 0 }, { f: all, col: GOLD, w: 3.5, from: 0 }],
      'waiting orders allowed B', V.B, 0, Math.max(all(0), all(Q)) * 1.08, [{ x: Bs, col: C.green, label: `best B = ${Bs}` }]);
      legendPills = [pill('holding cost', BLUE), pill('waiting cost', ORANGE), pill('holding + waiting', GOLD)];
      const tS = (Q - V.B) / D, tW = V.B / D;
      const full = pu + ord + bc.hold + bc.wait, full0 = pu + ord + b0.hold;
      fl = [
        `On the shelf after delivery = ${Q} − ${V.B} = ${Q - V.B}`,
        `With stock ${Q - V.B} ÷ ${D} = ${r2(tS)}, waiting ${V.B} ÷ ${D} = ${r2(tW)}`,
        `Cycle = ${r2(tS)} + ${r2(tW)} = ${r2(L)} weeks`,
        [`Avg stock = ${Q - V.B} ÷ 2 × ${share(Q - V.B, Q)} = ${r2(bc.hold / V.hc)}`, BLUE],
        [`Holding = ${r2(bc.hold / V.hc)} × ${V.hc} = ${r2(bc.hold)} coins`, BLUE],
        [`Avg waiting = ${V.B} ÷ 2 × ${share(V.B, Q)} = ${r2(bc.wait / V.b)}`, ORANGE],
        [`Waiting = ${r2(bc.wait / V.b)} × ${V.b} = ${r2(bc.wait)} coins`, ORANGE],
        `Ordering = ${D} ÷ ${Q} × ${V.K} = ${r2(ord)}; purchase = ${r2(pu)}`,
        [`Full weekly cost = ${r2(full)} coins`, GOLD],
        [`With no waiting (B = 0): ${r2(full0)} coins`, C.muted],
      ];
      gq = V.B > 0 ? { q: `Allowing ${V.B} waiting orders: the full cost compared with none is…`, opts: ['lower', 'higher', 'the same'],
        ans: Math.abs(full - full0) < 1e-9 ? 2 : full < full0 ? 0 : 1,
        ok: `Yes! ${r2(full)} against ${r2(full0)} coins per week.`, no: `Not quite: ${r2(full)} against ${r2(full0)} coins per week. Compare the areas.` } : null;
    }
    svg.replaceChildren(...k);
    legend.replaceChildren(...legendPills);
    fbox(box, fl);

    // event log
    const ev = events(), past = ev.filter(e => e.t <= tc + 1e-9), cur = past[past.length - 1];
    const lg = cur ? cur.m.slice() : ['Press "Step" or "Play".'];
    lg.push([`Now: week ${r2(tc)}, stock ${r2(stockAt(tc))}`, C.ink]);
    fbox(log, lg); log.style.borderColor = C.line;
    const cycNo = Math.min(3, Math.floor(tc / L + 1e-9) + 1);
    counter.replaceChildren(pill(`CYCLE ${tc >= 3 * L - 1e-9 ? 3 : cycNo} OF 3`, C.cyan), pill(`WEEK ${r2(tc)}`, C.amber));
    note.textContent = mode === 'prod' ? 'Gradual production: the stock grows slowly, so the largest stock is smaller than the lot.'
      : mode === 'disc' ? 'All-units discount: the lower price counts for the whole order, once Q reaches the minimum.'
        : 'Below zero = customers waiting, not filters. Both areas are averaged over the whole cycle.';
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    if (!timer) rowsEl.replaceChildren(...ROWS[mode].map(x => ST[x].row));
    for (const x of ROWS[mode]) ST[x].sync();
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === V.key ? 'go' : 'ghost'); });
    if (timer) { /* keep the controls still while playing */ } else if (gq) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: ' + gq.q), ...gq.opts.map((o, i) => btn(o, () => guess(i, gq.ans, gq.ok, gq.no))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    const db = mode === 'disc' ? discBest() : null;
    chal.update({
      mode, Q, P: V.P, B: V.B, core: sameCore(mode === 'back' ? 'back' : mode),
      prodVideo: same('prod'), bestProdQ: mode === 'prod' ? bestProdQ() : -1,
      normalWins: !!db && db.qN === 40 && discTot(40) < discTot(db.qD) - 1e-9,
      backVideo: same('back'), bestB: mode === 'back' ? bestB() : -1,
    });
  }

  draw();
  return () => { stop(); dragging = false; };
}
