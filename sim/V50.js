// V50 Try it: Markov chain with two bike docks (East, West).
// The learner sets the two nightly chances and the start, steps night by night (or plays),
// sees the expected counts, one real random run, the steady split and the two-night paths.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c', GOLD = '#ffd166', SOFT = '#b2bdd9';

  // Chances the learner can pick (exact fractions)
  const CHS = [[0, 1], [1, 8], [1, 4], [1, 3], [3, 8], [1, 2], [5, 8], [2, 3], [3, 4], [7, 8], [1, 1]];
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a) || 1);
  const red = ([n, d]) => { const g = gcd(n, d); return [n / g, d / g]; };
  const mul = (x, y) => red([x[0] * y[0], x[1] * y[1]]);
  const add = (x, y) => red([x[0] * y[1] + y[0] * x[1], x[1] * y[1]]);
  const rest = x => red([x[1] - x[0], x[1]]);
  const F = x => (x[0] === 0 ? '0' : x[0] === x[1] ? '1' : `${x[0]}/${x[1]}`);
  const V = x => x[0] / x[1];
  const N = x => fmt(Math.round(x * 100) / 100);
  const Q = x => (Math.abs(x * 100 - Math.round(x * 100)) < 1e-9 ? '=' : '≈');   // '≈' when the shown number is rounded
  const MAXN = 200, SPEEDS = [1000, 650, 400, 220, 110];

  let ai = 2, bi = 5, e0 = 40, w0 = 0;
  let ex = [], real = [], timer = null, speed = 2, msg = '', msgOk = true;
  const A = () => CHS[ai], B = () => CHS[bi];
  const night = () => ex.length - 1;
  const total = () => e0 + w0;

  const expNight = ([E, W]) => { const a = V(A()), b = V(B()); return [E * (1 - a) + W * b, E * a + W * (1 - b)]; };
  function rollNight([E, W]) {
    const a = V(A()), b = V(B()); let e = 0, w = 0;
    for (let i = 0; i < E; i++) { if (Math.random() < a) w++; else e++; }
    for (let i = 0; i < W; i++) { if (Math.random() < b) e++; else w++; }
    return [e, w];
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 500', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const counter = h('span', { class: 'sim-pill', style: { color: GOLD, borderColor: GOLD } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const stepBtn = btn('Step: next night ›', () => step(), 'go');
  const playBtn = btn('▶ Play', () => { if (timer) stop(); else play(); draw(); });
  const speedIn = h('input', { type: 'range', min: 1, max: 5, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });

  function stepper(label, onm, onp, color) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.2rem', textAlign: 'center', fontSize: '1rem' } });
    const m = btn('−', onm), p = btn('+', onp);
    m.style.minWidth = p.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, h('span', { style: { minWidth: '11rem', fontWeight: 600 } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, m, val, p)), val };
  }
  const stA = stepper('East → West chance', () => setA(-1), () => setA(1), BLUE);
  const stB = stepper('West → East chance', () => setB(-1), () => setB(1), ORANGE);
  const stE = stepper('Bikes at East at start', () => setStart(-1, 0), () => setStart(1, 0), BLUE);
  const stW = stepper('Bikes at West at start', () => setStart(0, -1), () => setStart(0, 1), ORANGE);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: predict bikes at two docks'),
    h('p', { class: 'sub' }, 'Each night a bike moves with the chance of the dock where it is now. Step night by night and watch the shares.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        svg,
        h('div', { class: 'sim-row' }, pill('big number = expected count', C.cyan), pill('dots = one real run', SOFT), pill('dashed = steady split', GOLD)),
        h('div', { class: 'sim-row' }, counter),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { reset(); draw(); })),
        h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
        guessRow, guessFb,
        stA.row, stB.row, stE.row, stW.row,
        h('div', { class: 'sim-row' },
          btn('Video rule', () => { ai = 2; bi = 5; e0 = 40; w0 = 0; reset(); draw(); }),
          btn('Switch rule (always move)', () => { ai = 10; bi = 10; reset(); draw(); }),
          btn('Switch rule, 20 and 20', () => { ai = 10; bi = 10; e0 = 20; w0 = 20; reset(); draw(); }),
          btn('Random chances', () => randomize()),
          btn('Roll the real run again', () => reroll(), 'ghost'))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Use the video rule (40 bikes at East). Step one night. How many bikes do we expect at West?',
      check: st => st.ai === 2 && st.bi === 5 && st.e0 === 40 && st.w0 === 0 && st.night >= 1,
      why: 'Yes! One quarter of 40 is 10 bikes to West, and three quarters, 30 bikes, stay at East.' },
    { text: 'Keep 1/4 and 1/2. Choose a start that is already the steady split, then step: the expected counts must not change.',
      check: st => st.ai === 2 && st.bi === 5 && st.w0 > 0 && st.e0 === 2 * st.w0 && st.night >= 1,
      why: 'Right! East is twice West, so a quarter of East equals half of West: the two flows are equal.' },
    { text: 'Change the two chances so the steady split is half East and half West.',
      check: st => st.ai === st.bi && st.ai > 0,
      why: 'Well done! With equal chances, equal shares send equal flows each night.' },
    { text: 'Start with all bikes at East. Find chances where they never settle, then step 3 nights.',
      check: st => st.ai === 10 && st.bi === 10 && st.w0 === 0 && st.e0 > 0 && st.night >= 3,
      why: 'Yes! Every bike switches every night. Fifty-fifty is stationary, but from all East the counts just swap sides.' },
  ]);

  // ---------- actions ----------
  function reset() { stop(); ex = [[e0, w0]]; real = [[e0, w0]]; msg = ''; }
  function step(keepMsg = false) {
    if (night() >= MAXN) { stop(); return; }
    ex.push(expNight(ex[night()]));
    real.push(rollNight(real[real.length - 1]));
    if (night() >= MAXN) stop();
    if (!keepMsg) msg = '';
    draw();
  }
  function play() { if (night() >= MAXN) return; timer = setInterval(step, SPEEDS[speed - 1]); playBtn.textContent = '❚❚ Pause'; }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function setA(d) { ai = Math.max(0, Math.min(CHS.length - 1, ai + d)); reset(); draw(); }
  function setB(d) { bi = Math.max(0, Math.min(CHS.length - 1, bi + d)); reset(); draw(); }
  function setStart(de, dw) {
    const ne = Math.max(0, e0 + de), nw = Math.max(0, w0 + dw);
    if (ne + nw < 1 || ne + nw > 60) return;
    e0 = ne; w0 = nw; reset(); draw();
  }
  function randomize() { ai = rnd(1, 9); bi = rnd(1, 9); e0 = rnd(10, 40); w0 = rnd(0, 20); reset(); draw(); }
  function reroll() {
    real = [[e0, w0]];
    for (let i = 0; i < night(); i++) real.push(rollNight(real[i]));
    draw();
  }

  function guessOptions() {
    const [E, W] = ex[night()], a = V(A()), b = V(B()), right = expNight([E, W])[1];
    const cand = [right, E * a, W + E * a, E * (1 - a), E * b, W * (1 - b)];
    const seen = new Set(), out = [];
    for (const v of cand) { const k = N(v); if (!seen.has(k) && v >= 0 && v <= total()) { seen.add(k); out.push(v); } if (out.length === 3) break; }
    return { right, opts: out.sort((x, y) => x - y) };
  }
  function guess(v) {
    const { right } = guessOptions(), [E, W] = ex[night()];
    if (N(v) === N(right)) { msg = `Yes! West keeps ${N(W)} × ${F(rest(B()))} and gains ${N(E)} × ${F(A())}: ${N(right)} bikes.`; msgOk = true; step(true); return; }
    msg = `Not ${N(v)}. West keeps the bikes that stay there and gains the bikes that come from East. Try again.`; msgOk = false; draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = NARROW ? 540 : 500, FS = NARROW ? 1.12 : 1;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const DW = NARROW ? 150 : 220, DY = 74, DH = 170;
  const WD = { x: NARROW ? 8 : 30, col: ORANGE, name: 'WEST' }, ED = { x: VW - (NARROW ? 8 : 30) - DW, col: BLUE, name: 'EAST' };
  const GL = WD.x + DW, GR = ED.x, MID = (GL + GR) / 2;
  const CT = DY + DH + 66, CB = VH - 40, X0 = NARROW ? 40 : 48, X1 = VW - 12;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 15) * FS, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || 'Consolas, monospace' }, txt);
  const label = (x, y, txt, col) => {
    const w = (txt.length * 9.2 + 16) * FS, hh = 26 * FS;
    return [s('rect', { x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: hh / 2, fill: C.bg, stroke: col, 'stroke-width': 1.6 }),
      T(x, y + 5.5 * FS, txt, { fill: col, size: 15 })];
  };
  const head = (x, y, dx, dy, col) => {
    const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, S = 13;
    const bx = x - ux * S, by = y - uy * S;
    return s('polygon', { points: `${x},${y} ${bx - uy * S * .55},${by + ux * S * .55} ${bx + uy * S * .55},${by - ux * S * .55}`, fill: col });
  };

  function drawDock(d, count, expected, k) {
    k.push(s('rect', { x: d.x, y: DY, width: DW, height: DH, rx: 16, fill: C.bg, stroke: d.col, 'stroke-width': 3 }),
      T(d.x + DW / 2, DY + 24 * FS, d.name, { fill: d.col, size: 15 }),
      T(d.x + DW / 2, DY + 60 * FS, N(expected), { fill: C.ink, size: 30 }));
    const per = NARROW ? 11 : 17, gap = 12, r = 4.2;
    const x0 = d.x + (DW - (per - 1) * gap) / 2, y0 = DY + 82 * FS;
    for (let i = 0; i < count; i++)
      k.push(s('circle', { cx: x0 + (i % per) * gap, cy: y0 + Math.floor(i / per) * gap, r, fill: d.col, 'fill-opacity': .85 }));
  }

  function draw() {
    const n = night(), [E, W] = ex[n], [rE, rW] = real[n], a = A(), b = B(), tot = total();
    const k = [];
    // self loops above each dock
    [[WD, rest(b)], [ED, rest(a)]].forEach(([d, c]) => {
      const x1 = d.x + DW * .3, x2 = d.x + DW * .7, y = DY;
      k.push(s('path', { d: `M${x1} ${y} C${x1} ${y - 52} ${x2} ${y - 52} ${x2} ${y - 4}`, fill: 'none', stroke: d.col, 'stroke-width': 3 }),
        head(x2, y - 1, 0, 1, d.col), ...label(d.x + DW / 2, y - 46, `stay ${F(c)}`, d.col));
    });
    // moves between docks
    const yT = DY + 40, yB = DY + DH - 40;
    k.push(s('path', { d: `M${GR} ${yT} Q${MID} ${yT - 70} ${GL + 6} ${yT}`, fill: 'none', stroke: BLUE, 'stroke-width': 3.5 }),
      head(GL + 2, yT, GL - MID, 70, BLUE), ...label(MID, yT - 34, F(a), BLUE),
      s('path', { d: `M${GL} ${yB} Q${MID} ${yB + 70} ${GR - 6} ${yB}`, fill: 'none', stroke: ORANGE, 'stroke-width': 3.5 }),
      head(GR - 2, yB, GR - MID, -70, ORANGE), ...label(MID, yB + 34, F(b), ORANGE));
    drawDock(WD, rW, W, k); drawDock(ED, rE, E, k);

    // chart of expected counts
    const n0 = Math.max(0, n - 30), n1 = Math.max(n0 + 10, n);
    const xs = i => X0 + (i - n0) / (n1 - n0) * (X1 - X0), ys = v => CB - v / tot * (CB - CT);
    k.push(T(X0, CT - 14, 'Expected bikes each night', { anchor: 'start', size: 14, fill: SOFT }),
      s('line', { x1: X0, y1: CB, x2: X1, y2: CB, stroke: C.muted, 'stroke-width': 1.5 }),
      s('line', { x1: X0, y1: CT, x2: X0, y2: CB, stroke: C.muted, 'stroke-width': 1.5 }),
      T(X0 - 10, CB + 5, '0', { anchor: 'end', size: 13, fill: C.muted, w: 400 }),
      T(X0 - 10, CT + 5, String(tot), { anchor: 'end', size: 13, fill: C.muted, w: 400 }),
      T(X0, CB + 22 * FS, `night ${n0}`, { anchor: 'start', size: 13, fill: C.muted, w: 400 }),
      T(X1, CB + 22 * FS, `night ${n1}`, { anchor: 'end', size: 13, fill: C.muted, w: 400 }));
    const sa = V(a) + V(b);
    if (sa > 0) {
      const stE = tot * V(b) / sa;
      [[stE, BLUE], [tot - stE, ORANGE]].forEach(([v, col]) =>
        k.push(s('line', { x1: X0, y1: ys(v), x2: X1, y2: ys(v), stroke: col, 'stroke-opacity': .7, 'stroke-dasharray': '7 6', 'stroke-width': 2 })));
    }
    const pts = j => ex.slice(n0, n + 1).map((p, i) => `${xs(n0 + i)},${ys(p[j])}`).join(' ');
    k.push(s('polyline', { points: pts(0), fill: 'none', stroke: BLUE, 'stroke-width': 3.5 }),
      s('polyline', { points: pts(1), fill: 'none', stroke: ORANGE, 'stroke-width': 3.5 }));
    real.slice(n0, n + 1).forEach((p, i) => k.push(
      s('circle', { cx: xs(n0 + i), cy: ys(p[0]), r: 3.5, fill: 'none', stroke: BLUE, 'stroke-opacity': .8, 'stroke-width': 1.5 }),
      s('circle', { cx: xs(n0 + i), cy: ys(p[1]), r: 3.5, fill: 'none', stroke: ORANGE, 'stroke-opacity': .8, 'stroke-width': 1.5 })));
    k.push(s('circle', { cx: xs(n), cy: ys(E), r: 6, fill: BLUE }), s('circle', { cx: xs(n), cy: ys(W), r: 6, fill: ORANGE }));
    svg.replaceChildren(...k);

    // formula box
    const L = [];
    if (n === 0) L.push([`Night 0 (start): East ${E}, West ${W}`, GOLD], 'Press "Step: next night".');
    else {
      const [pE, pW] = ex[n - 1], va = V(a), vb = V(b);
      L.push([`Night ${n}:`, GOLD],
        [`East = ${N(pE)} × ${F(rest(a))} + ${N(pW)} × ${F(b)}`, BLUE],
        [`     ${Q(pE * (1 - va))} ${N(pE * (1 - va))} + ${N(pW * vb)} ${Q(E)} ${N(E)}`, BLUE],
        [`West = ${N(pE)} × ${F(a)} + ${N(pW)} × ${F(rest(b))}`, ORANGE],
        [`     ${Q(pE * va)} ${N(pE * va)} + ${N(pW * (1 - vb))} ${Q(W)} ${N(W)}`, ORANGE],
        [`Total stays ${tot} bikes` + ([E, W, pE * va, pW * vb].some(x => Q(x) === '≈') ? ' (≈ means rounded)' : ''), C.muted],
        [`One real run: East ${rE}, West ${rW}`, SOFT]);
    }
    L.push(' ');
    if (sa === 0) L.push(['No bike ever moves, so every split stays.', C.muted]);
    else {
      const sum = add(a, b), shE = red([b[0] * sum[1], b[1] * sum[0]]), shW = rest(shE);
      L.push(['Steady split (equal flows):', GOLD],
        [`East share = ${F(b)} ÷ (${F(a)} + ${F(b)}) = ${F(shE)}`, BLUE],
        [`West share = ${F(shW)}`, ORANGE],
        [`Flows: ${F(shE)} × ${F(a)} = ${F(mul(shE, a))} = ${F(shW)} × ${F(b)}`, GOLD],
        [`Steady counts: East ${Q(tot * V(shE)) === '≈' ? '≈ ' : ''}${N(tot * V(shE))}, West ${Q(tot * V(shW)) === '≈' ? '≈ ' : ''}${N(tot * V(shW))}`, GOLD]);
    }
    const p1 = mul(rest(a), a), p2 = mul(a, rest(b));
    L.push(' ', ['One bike from East, at West after 2 nights:', C.ink],
      `stay, then move: ${F(rest(a))} × ${F(a)} = ${F(p1)}`,
      `move, then stay: ${F(a)} × ${F(rest(b))} = ${F(p2)}`,
      [`add the paths: ${F(p1)} + ${F(p2)} = ${F(add(p1, p2))}`, C.green]);
    fbox(box, L);

    const f = 1 - V(a) - V(b);
    if (sa === 0) note.textContent = 'Both chances are 0: nobody moves, so the counts never change.';
    else if (Math.abs(f + 1) < 1e-9) note.textContent = 'Every bike switches every night. From an uneven start the counts swap sides and never settle.';
    else note.textContent = 'Each night the gap between the expected counts and the steady split gets smaller, so the shares settle. The real run still varies.';

    counter.textContent = `NIGHT ${n}`;
    stA.val.textContent = F(a); stB.val.textContent = F(b); stE.val.textContent = e0; stW.val.textContent = w0;
    stepBtn.disabled = n >= MAXN;

    const g = guessOptions();
    if (!timer && n < MAXN && g.opts.length >= 2) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: expected bikes at West after the next night?'),
        ...g.opts.map(v => btn(N(v), () => guess(v))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ ai, bi, e0, w0, night: n });
  }

  reset();
  draw();
  return () => stop();
}
