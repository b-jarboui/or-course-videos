// V57 Try it: how much to order (EOQ) and when to order (reorder point).
// The learner changes the order size Q, demand, order cost, holding cost, lead time and trigger R.
// Top: the sawtooth stock graph runs week by week (Step / Play). Bottom: the three weekly cost curves.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c', GOLD = '#ffd166';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const CID = 'v57c' + Math.floor(Math.random() * 1e6);

  const CASES = {
    shop: { key: 'shop', name: 'Filter shop (video)', item: 'filters', one: 'filter', D: 100, K: 8, h: 1, Lc: 20, Q0: 20 },
    cafe: { key: 'cafe', name: 'Cafe (video)', item: 'cups', one: 'cup', D: 50, K: 4, h: 1, Lc: 10, Q0: 40 },
  };
  let cs, D, K, hc, Lc, Q, R; // Lc = lead time in hundredths of a week
  const eoq = () => Math.sqrt(2 * D * K / hc);
  const idealR = () => D * Lc / 100;
  function load(k) {
    cs = CASES[k]; D = cs.D; K = cs.K; hc = cs.h; Lc = cs.Lc; Q = cs.Q0; R = Math.ceil(idealR() - 1e-9);
  }
  load('shop');
  const isVideo = k => cs.key === k && D === CASES[k].D && K === CASES[k].K && hc === CASES[k].h;

  // ---------- run of the shop, in steps of 0.01 week; stock kept in hundredths (integers) ----------
  let t, S, pipe, hist, marks, shortT, orders, missed, emptyNow, done, msgs, Ht, timer = null, speed = 3;
  const u = x => fmt(Math.round(x) / 100), W = x => fmt(x / 100);
  function reorder(m) {
    let pos = S + pipe.reduce((a, o) => a + o.q * 100, 0), n = 0;
    while (pos <= R * 100 && n < 1000) {
      pipe.push({ at: t + Lc, q: Q }); pos += Q * 100; orders++; n++;
      marks.push({ t, at: t + Lc, S });
      m.push([`Week ${W(t)}: stock ${u(S)} ≤ R = ${R} → order ${Q}`, C.amber], [`  It arrives at week ${W(t + Lc)}.`, C.amber]);
    }
  }
  function reset() {
    stop();
    Ht = Math.max(100, Math.min(400, Math.round(Q / D * 500)));
    t = 0; S = Q * 100; pipe = []; hist = [[0, S]]; marks = []; shortT = []; orders = 0; missed = 0;
    emptyNow = false; done = false;
    msgs = [`Week 0: the shelf starts with ${Q} ${cs.item}.`];
    reorder(msgs);
    msgs.push('Press "Step" or "Play".');
  }
  function tick() {
    if (done) return [];
    const m = [];
    S -= D;
    if (S < 0) {
      missed += -S; S = 0; shortT.push(t);
      if (!emptyNow) { emptyNow = true; m.push([`Week ${W(t)}: shelf empty! Customers leave with nothing.`, C.pink]); }
    }
    t++; hist.push([t, S]);
    const arr = pipe.filter(o => o.at === t);
    if (arr.length) {
      pipe = pipe.filter(o => o.at !== t);
      const b = S, add = arr.reduce((a, o) => a + o.q, 0);
      S += add * 100; hist.push([t, S]); emptyNow = false;
      m.push([`Week ${W(t)}: delivery arrives: ${u(b)} + ${add} = ${u(S)}`, C.green]);
    }
    reorder(m);
    if (t >= Ht) { done = true; m.push([`Week ${W(t)}: end. Orders: ${orders}. Turned away: ${u(missed)}.`, C.cyan]); }
    return m;
  }
  function step() {
    stop();
    let m = [], n = 0;
    while (!done && !m.length && n < 1000) { m = tick(); n++; }
    if (m.length) msgs = m;
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (done) reset();
    timer = setInterval(() => {
      for (let i = 0; i < speed && !done; i++) { const m = tick(); if (m.length) msgs = m; }
      if (done) stop();
      draw();
    }, 60);
    draw();
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 560', role: 'img', 'aria-label': 'Stock graph and weekly cost curves' });
  const stepper = (color, label, get, set, d, min, max, show) => {
    const lab = h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label);
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.4rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = (sg) => { const b = btn(sg > 0 ? '+' : '−', () => { set(Math.max(min, Math.min(max, Math.round((get() + sg * d) * 100) / 100))); edited(); }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus' : ' minus')); return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, mk(-1), val, mk(1)));
    return { row, sync: () => { val.textContent = show ? show(get()) : String(get()); } };
  };
  const stQ = stepper(C.pink, 'Order size Q', () => Q, v => { Q = v; }, 1, 1, 200);
  const stD = stepper(C.cyan, 'Demand per week D', () => D, v => { D = v; }, 10, 10, 300);
  const stK = stepper(ORANGE, 'Cost of one order K', () => K, v => { K = v; }, 1, 1, 30);
  const stH = stepper(BLUE, 'Holding cost h (one item, one week)', () => hc, v => { hc = v; }, 1, 1, 5);
  const stL = stepper(C.violet, 'Lead time (weeks)', () => Lc, v => { Lc = v; }, 5, 5, 80, x => fmt(x / 100));
  const stR = stepper(GOLD, 'Reorder point R', () => R, v => { R = v; }, 1, 0, 300);
  const qSlider = h('input', { type: 'range', min: 1, max: 200, step: 1, value: Q, 'aria-label': 'Order size Q',
    style: { flex: '1 1 10rem', minWidth: '0', accentColor: C.pink, cursor: 'pointer', height: '2rem' },
    oninput: e => { Q = +e.target.value; edited(); } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { load(k); edited(); }); b.dataset.k = k; return b; });
  const playBtn = btn('▶ Play', play);
  const spSlider = h('input', { type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: '0', accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; } });
  const counter = h('div', { class: 'sim-row' });
  const box = h('div'), log = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: how much and when to order'),
    h('p', { class: 'sub' }, 'Change the order size and watch the two weekly costs. Then run the shop week by week and see when the next order must go out. Tap the cost graph to pick Q.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('ordering cost', ORANGE), pill('holding cost', BLUE), pill('total', GOLD), pill('R = reorder point', GOLD)),
          counter,
          h('div', { class: 'sim-row' }, btn('Step ›', step, 'go'), playBtn, h('span', { style: { color: C.muted } }, 'speed'), spSlider,
            btn('Reset run', () => { reset(); draw(); }))),
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0 } }, h('span', { style: { fontWeight: 650, color: C.pink } }, 'Q'), qSlider),
          stQ.row, stD.row, stK.row, stH.row, stL.row, stR.row,
          h('div', { class: 'sim-row' },
            btn('New random shop', randomCase),
            btn('Q = EOQ', () => { Q = Math.max(1, Math.round(eoq())); edited(); }),
            btn('R = D × lead time', () => { R = Math.ceil(idealR() - 1e-9); edited(); })))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, log), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function randomCase() {
    D = 20 * rnd(2, 10); K = rnd(2, 12); hc = rnd(1, 2); Lc = 5 * rnd(2, 8);
    Q = Math.max(1, Math.round(eoq() * (rnd(0, 1) ? 0.5 : 1.6))); R = Math.ceil(idealR() - 1e-9);
    guessMsg = ''; edited();
  }
  function edited() { guessMsg = ''; reset(); draw(); }
  function guess(k) {
    guessOk = k === 1;
    guessMsg = guessOk ? 'Yes! The EOQ formula has D, K and h, but no lead time. Press "Lead time +" and watch: only the reorder point in the formula box moves.'
      : 'Not quite. Look at the EOQ formula: it has D, K and h only. Press "Lead time +" and watch the EOQ line.';
    draw();
  }

  const chal = challenges(ch, [
    { text: 'Filter shop: find the order size Q with the lowest total weekly cost.',
      check: st => st.shop && st.Q === 40,
      why: 'At Q = 40 the ordering cost and the holding cost are both 20 coins, so the total of 40 coins is the lowest.' },
    { text: 'Filter shop: set the reorder point R below 20 and press Play. Watch the shelf run empty.',
      check: st => st.shop && st.Lc === 20 && st.R < 20 && st.missed > 0,
      why: 'Customers buy 100 × 0.2 = 20 filters while the truck comes. A smaller R leaves the shelf empty before it arrives.' },
    { text: 'Filter shop with Q = 40: change the lead time to 0.4 weeks. Set R so nobody is turned away and no extra stock waits. Then Play to the end.',
      check: st => st.shop && st.Q === 40 && st.Lc === 40 && st.R === 40 && st.done && st.missed === 0,
      why: '100 × 0.4 = 40. Each delivery arrives just as the shelf empties, and the EOQ is still 40.' },
    { text: 'Cafe: find the order size where the ordering cost equals the holding cost.',
      check: st => st.cafe && st.Q === 20,
      why: '50 ÷ 20 × 4 = 10 coins and 20 ÷ 2 × 1 = 10 coins. Equal costs give the EOQ: 20 cups.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const X0 = NARROW ? 50 : 60, X1 = VW - 16;
  const T1 = 44, B1 = NARROW ? 250 : 236, T2 = B1 + 86, B2 = T2 + (NARROW ? 210 : 190), VH = B2 + 44;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);

  let qMaxC = 100;
  const toSvg = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  let dragging = false;
  const setQAt = e => {
    const p = toSvg(e), nq = Math.max(1, Math.min(200, Math.round((p.x - X0) / (X1 - X0) * qMaxC)));
    if (nq !== Q) { Q = nq; edited(); }
  };
  svg.addEventListener('pointerdown', e => { const p = toSvg(e); if (p.y < T2 - 30 || p.x < X0 - 10) return; dragging = true; svg.setPointerCapture(e.pointerId); setQAt(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  function draw() {
    const E = eoq(), ordC = K * D / Q, avg = Q / 2, holdC = hc * avg, tot = ordC + holdC;
    const minTot = Math.sqrt(2 * D * K * hc), k = [];

    // --- sawtooth ---
    let smax = Q;
    for (const [, v] of hist) smax = Math.max(smax, v / 100);
    const ymax = Math.max(smax, R, 1) * 1.15;
    const X = tt => X0 + tt / Ht * (X1 - X0), Y = v => B1 - v / ymax * (B1 - T1);
    k.push(T(8, 22, `Stock of ${cs.item} (week ${W(t)})`, { font: SANS, size: 15, weight: 700, fill: C.cyan }));
    const tk = Ht > 200 ? 50 : 20;
    for (let x = 0; x <= Ht; x += tk) k.push(s('line', { x1: X(x), x2: X(x), y1: T1, y2: B1, stroke: C.line }), T(X(x), B1 + 18, W(x), { fill: C.muted, size: 12, anchor: 'middle' }));
    k.push(T(X1, B1 + 36, 'weeks', { fill: C.muted, size: 12, anchor: 'end', font: SANS }));
    for (const tt of shortT) k.push(s('rect', { x: X(tt), y: B1 - 8, width: Math.max(1, X(tt + 1) - X(tt)), height: 8, fill: C.pink, 'fill-opacity': .8 }));
    // lead-time bars
    marks.forEach(mk => {
      const a = X(mk.t), b = X(Math.min(mk.at, Ht));
      k.push(s('line', { x1: a, x2: Math.max(a + 2, b), y1: B1 + 4, y2: B1 + 4, stroke: C.violet, 'stroke-width': 4, 'stroke-linecap': 'round' }),
        s('circle', { cx: a, cy: Y(mk.S / 100), r: 6 * F, fill: C.amber, stroke: C.bg, 'stroke-width': 2 }));
    });
    k.push(s('line', { x1: X0, x2: X1, y1: Y(avg), y2: Y(avg), stroke: C.cyan, 'stroke-opacity': .5, 'stroke-dasharray': '3 6' }),
      T(X1 - 4, Y(avg) - 5, `average ${fmt(avg)}`, { fill: C.cyan, size: 12, anchor: 'end' }));
    k.push(s('line', { x1: X0, x2: X1, y1: Y(R), y2: Y(R), stroke: GOLD, 'stroke-width': 2, 'stroke-dasharray': '8 5' }),
      T(X0 + 12, Y(R) - 6, `R = ${R}`, { fill: GOLD, size: 13, weight: 700 }));
    k.push(s('line', { x1: X0, x2: X0, y1: T1, y2: B1, stroke: C.muted }), s('line', { x1: X0, x2: X1, y1: B1, y2: B1, stroke: C.muted }),
      T(X0 - 9, Y(Q) + 5, String(Q), { fill: C.muted, size: 12, anchor: 'end' }), T(X0 - 9, B1 + 4, '0', { fill: C.muted, size: 12, anchor: 'end' }));
    const d = hist.map(([tt, v], i) => (i ? 'L' : 'M') + X(tt).toFixed(1) + ',' + Y(v / 100).toFixed(1)).join(' ');
    k.push(s('path', { d, fill: 'none', stroke: BLUE, 'stroke-width': 3, 'stroke-linejoin': 'round' }),
      s('circle', { cx: X(t), cy: Y(S / 100), r: 5 * F, fill: C.ink }));

    // --- cost curves ---
    qMaxC = Math.max(10, Math.ceil(Math.max(2.6 * E, Q * 1.15) / 10) * 10);
    const yM = 2.6 * minTot, XQ = q => X0 + q / qMaxC * (X1 - X0), YC = v => B2 - v / yM * (B2 - T2);
    k.push(T(8, T2 - 26, 'Weekly costs (coins) for each Q', { font: SANS, size: 15, weight: 700, fill: GOLD }));
    k.push(s('clipPath', { id: CID }, s('rect', { x: X0, y: T2, width: X1 - X0, height: B2 - T2 })));
    const curve = (f, col, w) => {
      let p = '';
      for (let i = 1; i <= 160; i++) { const q = qMaxC * i / 160; p += (i > 1 ? ' L' : 'M') + XQ(q).toFixed(1) + ',' + YC(f(q)).toFixed(1); }
      return s('path', { d: p, fill: 'none', stroke: col, 'stroke-width': w, 'clip-path': `url(#${CID})` });
    };
    const qt = qMaxC > 120 ? 40 : qMaxC > 60 ? 20 : 10;
    for (let q = 0; q <= qMaxC; q += qt) k.push(T(XQ(q), B2 + 18, q, { fill: C.muted, size: 12, anchor: 'middle' }));
    k.push(T(X1, B2 + 36, 'order size Q', { fill: C.muted, size: 12, anchor: 'end', font: SANS }),
      s('line', { x1: X0, x2: X1, y1: B2, y2: B2, stroke: C.muted }), s('line', { x1: X0, x2: X0, y1: T2, y2: B2, stroke: C.muted }),
      curve(q => K * D / q, ORANGE, 2.5), curve(q => hc * q / 2, BLUE, 2.5), curve(q => K * D / q + hc * q / 2, GOLD, 3.5));
    k.push(s('line', { x1: XQ(E), x2: XQ(E), y1: T2, y2: B2, stroke: C.green, 'stroke-dasharray': '4 5' }),
      T(XQ(E) + 4, T2 + 14, `EOQ ${fmt(Math.round(E * 100) / 100)}`, { fill: C.green, size: 12, weight: 700 }));
    const qx = XQ(Q);
    k.push(s('line', { x1: qx, x2: qx, y1: T2, y2: B2, stroke: C.pink, 'stroke-width': 2 }));
    [[ordC, ORANGE], [holdC, BLUE], [tot, GOLD]].forEach(([v, col]) => { if (v <= yM) k.push(s('circle', { cx: qx, cy: YC(v), r: 6 * F, fill: col, stroke: C.bg, 'stroke-width': 2 })); });
    const right = qx < X1 - 120 * F;
    k.push(T(right ? qx + 8 : qx - 8, Math.max(T2 + 34, Math.min(B2 - 8, YC(Math.min(tot, yM)) - 10)), `total ${fmt(Math.round(tot * 100) / 100)}`, { fill: GOLD, size: 14, weight: 700, anchor: right ? 'start' : 'end' }));
    svg.replaceChildren(...k);

    // --- formula box ---
    const r2 = x => fmt(Math.round(x * 100) / 100);
    const idR = idealR();
    fbox(box, [
      [`Orders per week = D ÷ Q = ${D} ÷ ${Q} = ${r2(D / Q)}`, C.ink],
      [`Ordering cost = ${D} × ${K} ÷ ${Q} = ${r2(ordC)} coins`, ORANGE],
      [`Average stock = Q ÷ 2 = ${Q} ÷ 2 = ${r2(avg)}`, C.cyan],
      [`Holding cost = ${r2(avg)} × ${hc} = ${r2(holdC)} coins`, BLUE],
      [`Total = ${r2(ordC)} + ${r2(holdC)} = ${r2(tot)} coins/week`, GOLD],
      ' ',
      [`EOQ = √(2 × D × K ÷ h)`, C.muted],
      [`    = √(2 × ${D} × ${K} ÷ ${hc}) = √${r2(2 * D * K / hc)} = ${r2(E)}`, C.green],
      [`Reorder point = D × lead time = ${D} × ${W(Lc)} = ${r2(idR)}`, GOLD],
    ]);
    fbox(log, msgs.length ? msgs : [' ']);
    log.style.borderColor = C.line;
    note.textContent = Q < idR - 1e-9 ? `Q = ${Q} is smaller than the ${r2(idR)} ${cs.item} sold while the truck comes, so the shelf runs empty at the start.`
      : R < idR - 1e-9 ? `R = ${R} is too low: customers buy ${r2(idR)} ${cs.item} while the truck comes, so the shelf empties.`
      : R >= idR + 1 ? `R = ${R} is higher than needed: about ${r2(R - idR)} ${cs.item} are still on the shelf when the truck comes.`
        : `R = ${R} is just right: the truck arrives as the shelf reaches zero.`;
    note.style.color = Q < idR - 1e-9 || R < idR - 1e-9 ? C.pink : R >= idR + 1 ? C.amber : C.green;

    counter.replaceChildren(pill(`WEEK ${W(t)} OF ${W(Ht)}`, C.cyan), pill(`ORDERS ${orders}`, C.amber), pill(`TURNED AWAY ${u(missed)}`, missed ? C.pink : C.green));
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    qSlider.value = Q;
    for (const st of [stQ, stD, stK, stH, stL, stR]) st.sync();
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs.key && isVideo(cs.key) ? 'go' : 'ghost'); });

    guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: the lead time doubles. The EOQ…'),
      btn('gets bigger', () => guess(0)), btn('stays the same', () => guess(1)), btn('gets smaller', () => guess(2)));
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ shop: isVideo('shop'), cafe: isVideo('cafe'), Q, R, Lc, idealR: idR, missed, done });
  }

  reset();
  draw();
  return () => { stop(); dragging = false; };
}
