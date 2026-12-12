// V36 Try it: whole batches, fractions, the opening fee and extra hours.
// The learner taps whole-number points on the workshop graph and sees both machine checks and the
// money kept. "Allow fractions" shows the gold best point and its upper bound. "Round down" and the
// guess show that rounding can lose money. "Check every x" walks through the blue amounts one by one.
// The opening fee adds the switch b with the rule x <= M x b; extra hours h move machine A's line.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', RED = '#ff4d6d', BLUE = '#60a5fa', ORANGE = '#fb923c';
  const MONO = 'Consolas, monospace';
  const FEE = 2, HPRICE = 2, HMAX = 0.5;
  const VIDEO = { p: [5, 4], A: [2, 1, 7], B: [1, 2, 7] };
  const copy = d => ({ p: d.p.slice(), A: d.A.slice(), B: d.B.slice() });

  let D = copy(VIDEO), isRandom = false;
  let frac = false, fee = false, sw = 1, hx = 0, sel = [2, 2];
  let enumK = 0, timer = null, speed = 2;
  let guessMsg = '', guessOk = true, guessDone = false;

  // ---------- maths ----------
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const snap = v => (near(v, Math.round(v)) ? Math.round(v) : v);
  const num = v => (near(v, Math.round(v)) ? String(Math.round(v)) : String(+v.toFixed(2)));
  function fr(v) {
    if (near(v, Math.round(v))) return String(Math.round(v));
    for (let d = 2; d <= 36; d++) { const n = v * d; if (near(n, Math.round(n))) return `${Math.round(n)}/${d}`; }
    return v.toFixed(2);
  }
  const isVideo = () => !isRandom && D.p.join() === '5,4' && D.A.join() === '2,1,7' && D.B.join() === '1,2,7';
  const capA = () => D.A[2] + hx;
  const needA = (x, y) => D.A[0] * x + D.A[1] * y;
  const needB = (x, y) => D.B[0] * x + D.B[1] * y;
  const M = () => Math.max(0, Math.floor(Math.min((D.A[2] + HMAX) / D.A[0], D.B[2] / D.B[0]) + 1e-9));
  const fits = (x, y) => needA(x, y) <= capA() + 1e-9 && needB(x, y) <= D.B[2] + 1e-9;
  const okSwitch = x => !fee || x <= M() * sw;
  const valid = (x, y) => fits(x, y) && okSwitch(x);
  const earn = (x, y) => D.p[0] * x + D.p[1] * y;
  const keep = (x, y) => earn(x, y) - (fee ? FEE * sw : 0) - HPRICE * hx;

  function lp(cons, obj) {
    const all = cons.concat([[-1, 0, 0], [0, -1, 0]]), V = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [a1, b1, c1] = all[i], [a2, b2, c2] = all[j], det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-12) continue;
      const x = snap((c1 * b2 - c2 * b1) / det), y = snap((a1 * c2 - a2 * c1) / det);
      if (all.every(([a, b, c]) => a * x + b * y <= c + 1e-9) && !V.some(v => near(v[0], x) && near(v[1], y))) V.push([x, y]);
    }
    if (!V.length) return null;
    const cx = V.reduce((t, v) => t + v[0], 0) / V.length, cy = V.reduce((t, v) => t + v[1], 0) / V.length;
    V.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
    const val = v => obj[0] * v[0] + obj[1] * v[1];
    let best = V[0];
    for (const v of V) if (val(v) > val(best) + 1e-9) best = v;
    return { V, best, val: val(best) };
  }
  // with the fee on, the switch rule x <= M x b also limits the region (b = 0 closes the blue line)
  const relax = () => lp([[D.A[0], D.A[1], capA()], [D.B[0], D.B[1], D.B[2]]].concat(fee ? [[1, 0, M() * sw]] : []), D.p);

  // best over every decision (whole batches, switch chosen well, only the extra time that is needed)
  function bestPlan() {
    let best = null;
    for (let x = 0; x <= 14; x++) for (let y = 0; y <= 14; y++) {
      const need = needA(x, y) - D.A[2];
      if (need > HMAX + 1e-9 || needB(x, y) > D.B[2] + 1e-9) continue;
      const hh = Math.max(0, need), k = earn(x, y) - (fee && x > 0 ? FEE : 0) - HPRICE * hh;
      if (!best || k > best.k + 1e-9) best = { x, y, k, h: hh };
    }
    return best;
  }
  // "check every x": for each blue amount, the largest orange amount that fits (current extra hours)
  function rows() {
    const out = [];
    for (let x = 0; x <= 14; x++) {
      const ra = (capA() - D.A[0] * x) / D.A[1], rb = (D.B[2] - D.B[0] * x) / D.B[1];
      if (ra < -1e-9 || rb < -1e-9) break;
      const y = Math.floor(Math.min(ra, rb) + 1e-9);
      out.push({ x, y, e: earn(x, y), k: earn(x, y) - (fee && x > 0 ? FEE : 0) - HPRICE * hx });
    }
    return out;
  }
  const bestAtSwitch0 = () => { // fee on, line closed: x must be 0
    let b = -Infinity;
    for (let y = 0; y <= 14; y++) if (fits(0, y)) b = Math.max(b, keep(0, y));
    return b;
  };

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 620, VH = NARROW ? 420 : 430, F = NARROW ? 1.15 : 1;
  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Workshop graph with whole-number plans' });
  const chart = s('svg', { viewBox: '0 0 320 150', role: 'img', 'aria-label': 'Money for each blue amount' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const msg = h('div', { style: { marginTop: '.7rem', fontWeight: 650, minHeight: '1.4em' } });
  const say = (t, col = C.ink) => { msg.textContent = t; msg.style.color = col; };

  const fracBtn = btn('', () => { frac = !frac; say(frac ? 'Fractions allowed: the whole shaded area counts. The gold point is the best.' : 'Back to whole batches only.', C.cyan); draw(); });
  const roundBtn = btn('Round down the gold point', () => {
    const r = relax(); if (!r) return;
    sel = [Math.floor(r.best[0] + 1e-9), Math.floor(r.best[1] + 1e-9)];
    if (!frac) frac = true;
    say(`Rounded down: ${fr(r.best[0])} → ${sel[0]}, ${fr(r.best[1])} → ${sel[1]}. It earns ${earn(sel[0], sel[1])} coins.`, GOLD);
    draw();
  });
  const feeBtn = btn('', () => { fee = !fee; sw = 1; enumK = 0; stop(); guessMsg = ''; guessDone = false; say(fee ? `Opening fee on: an open blue line costs ${FEE} coins a day.` : 'Opening fee off.', C.amber); draw(); });
  const swBtn = btn('', () => { sw = 1 - sw; say(sw ? 'Switch on: b = 1, the blue line is open.' : 'Switch off: b = 0, the blue line is closed.', C.amber); draw(); });
  const hPill = h('span', { class: 'sim-pill', style: { color: C.violet, borderColor: C.violet, fontSize: '1rem' } });
  const hMinus = btn('− ¼ hour', () => setH(hx - 0.25)), hPlus = btn('+ ¼ hour', () => setH(hx + 0.25));
  const stepBtn = btn('Step: next x', () => { stop(); stepEnum(); }, 'go');
  const playBtn = btn('Play', () => { if (timer) stop(); else play(); draw(); });
  const speedIn = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  function stepper(label, color, get, set, min, max, stepv = 1) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1rem' } });
    const minus = btn('−', () => { set(Math.max(min, get() - stepv)); edited(); });
    const plus = btn('+', () => { set(Math.min(max, get() + stepv)); edited(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)),
      sync: () => { val.textContent = num(get()); } };
  }
  const steppers = [
    stepper('Coins per blue batch', BLUE, () => D.p[0], v => { D.p[0] = v; }, 1, 9),
    stepper('Coins per orange batch', ORANGE, () => D.p[1], v => { D.p[1] = v; }, 1, 9),
    stepper('Machine A hours', C.cyan, () => D.A[2], v => { D.A[2] = v; }, 3, 9, 0.5),
    stepper('Machine B hours', C.pink, () => D.B[2], v => { D.B[2] = v; }, 3, 9, 0.5),
  ];

  // ---------- second workshop from the video: chair repair (q chairs, switch b, extra hours h) ----------
  let cq = 1, cb = 1, chh = 0;
  const chairSvg = s('svg', { viewBox: '0 0 400 96', role: 'img', 'aria-label': 'Working time and chairs' });
  const chairBox = h('div'), chairNote = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const chairStep = (label, color, get, set, min, max, d) => {
    const v = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1rem' } });
    const m = btn('−', () => { set(Math.max(min, Math.round((get() - d) * 4) / 4)); drawChair(); });
    const p = btn('+', () => { set(Math.min(max, Math.round((get() + d) * 4) / 4)); drawChair(); });
    m.style.minWidth = p.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, m, v, p)), sync: () => { v.textContent = num(get()); } };
  };
  const cs1 = chairStep('Chairs q', C.amber, () => cq, v => { cq = v; }, 0, 2, 1);
  const cs2 = chairStep('Switch b (0 or 1)', C.green, () => cb, v => { cb = v; }, 0, 1, 1);
  const cs3 = chairStep('Extra hours h', C.violet, () => chh, v => { chh = v; }, 0, 0.5, 0.25);
  const chairCard = h('div', { class: 'sim-card' }, pill('CHAIR REPAIR (VIDEO)', C.amber),
    h('div', { class: 'sim-note' }, 'One chair: 1.5 hours, 5 coins. 2.5 regular hours. Opening fee 2 coins. Extra time 2 coins per hour, up to 0.5.'),
    chairSvg, cs1.row, cs2.row, cs3.row, h('div', { style: { marginTop: '.7rem' } }, chairBox), chairNote);
  function drawChair() {
    const need = 1.5 * cq, have = 2.5 + chh, okT = need <= have + 1e-9, okS = cq <= 2 * cb, profit = 5 * cq - 2 * cb - 2 * chh;
    const u = 380 / 3, k = [];
    k.push(s('rect', { x: 10, y: 10, width: 2.5 * u, height: 30, rx: 6, fill: C.cyan, 'fill-opacity': 0.15, stroke: C.cyan }));
    if (chh) k.push(s('rect', { x: 10 + 2.5 * u, y: 10, width: chh * u, height: 30, rx: 6, fill: C.violet, 'fill-opacity': 0.3, stroke: C.violet }));
    for (let i = 0; i < cq; i++) k.push(s('rect', { x: 12 + i * 1.5 * u, y: 48, width: 1.5 * u - 4, height: 30, rx: 6, fill: (i + 1) * 1.5 <= have + 1e-9 ? C.amber : RED, 'fill-opacity': 0.75 }),
      s('text', { x: 10 + (i + 0.5) * 1.5 * u, y: 69, fill: '#06202a', 'font-size': 15, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': MONO }, `chair ${i + 1}`));
    k.push(s('text', { x: 16, y: 31, fill: C.ink, 'font-size': 14, 'font-weight': 700, 'font-family': MONO }, `time ${num(have)} h`));
    chairSvg.replaceChildren(...k);
    let best = null;
    for (let q = 0; q <= 2; q++) for (let b = 0; b <= 1; b++) for (const hh of [0, 0.25, 0.5]) {
      if (1.5 * q > 2.5 + hh + 1e-9 || q > 2 * b) continue;
      const p = 5 * q - 2 * b - 2 * hh;
      if (best == null || p > best + 1e-9) best = p;
    }
    fbox(chairBox, [
      [`Time: 1.5 × ${cq} = ${num(need)} ${okT ? '≤' : '>'} 2.5 + ${num(chh)} = ${num(have)} ${okT ? '✓' : '✗'}`, okT ? C.cyan : RED],
      [`Rule q ≤ 2 × b: ${cq} ${okS ? '≤' : '>'} 2 × ${cb} = ${2 * cb} ${okS ? '✓' : '✗'}`, okS ? C.green : RED],
      okT && okS ? [`Profit: 5×${cq} − 2×${cb} − 2×${num(chh)} = ${num(profit)} coins`, C.amber] : ['✗ Not an allowed plan.', RED]]);
    chairNote.textContent = okT && okS && near(profit, best) ? `Best plan: ${num(profit)} coins.${chh ? ' Here the extra half hour pays!' : ''}` : '';
    chairNote.style.color = C.green;
    cs1.sync(); cs2.sync(); cs3.sync();
  }

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: whole batches, fees and extra hours'),
    h('p', { class: 'sub' }, 'Tap a dot to choose a plan: blue batches across, orange batches up. Green dots are allowed plans.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          svg,
          h('div', { class: 'sim-row' }, pill('● allowed plan', C.green), pill('○ not allowed', C.muted), pill('◎ your plan', C.amber), pill('★ best with fractions', GOLD)),
          msg,
          h('div', { class: 'sim-row' }, fracBtn, roundBtn),
          guessRow, guessFb,
          h('div', { class: 'sim-row' }, feeBtn, swBtn),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 650, color: C.violet } }, 'Extra hours for machine A:'), hMinus, hPill, hPlus),
          h('div', { class: 'sim-row' },
            btn('Workshop (video)', () => { stop(); D = copy(VIDEO); isRandom = false; resetAll(); say('The workshop from the video.', C.cyan); draw(); }),
            btn('New data (random)', () => newData()))),
        h('div', { class: 'sim-card' },
          pill('CHECK EVERY BLUE AMOUNT', C.cyan),
          h('div', { class: 'sim-note' }, 'For each x, use the largest orange amount that fits. Then compare.'),
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { stop(); enumK = 0; draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { color: SOFT() } }, 'Speed'), speedIn),
          chart),
        h('div', { class: 'sim-card' }, pill('CHANGE THE NUMBERS', C.violet), ...steppers.map(t => t.row)),
        chairCard),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));
  function SOFT() { return '#b2bdd9'; }

  const chal = challenges(ch, [
    { text: 'Workshop: tap a whole plan that earns more than the rounded plan (2, 2).',
      check: st => st.video && !st.fee && st.hx === 0 && st.valid && st.earn > st.roundEarn,
      why: 'Yes! (3, 1) earns 19 coins, more than 18. Rounding the fractional answer can lose money.' },
    { text: 'Turn on the opening fee. Tap the plan that keeps the most coins.',
      check: st => st.video && st.fee && st.valid && st.keep >= st.best - 1e-9,
      why: 'Right! 19 − 2 = 17 coins. The fee is paid once, so three blue batches still win.' },
    { text: 'No extra hours. Switch the blue line off (b = 0). Tap the best plan that is still allowed.',
      check: st => st.video && st.fee && st.hx === 0 && st.sw === 0 && st.valid && st.keep >= st.best0 - 1e-9,
      why: 'Yes! x ≤ 3 × 0 forces x = 0. The best is three orange batches: 12 coins, no fee.' },
    { text: 'Press New data. Press Step until every x is checked, then tap the best plan.',
      check: st => st.random && st.enumDone && st.valid && st.keep >= st.enumBest - 1e-9,
      why: 'Well done! You checked every blue amount with its largest orange amount and picked the largest.' },
  ]);

  // ---------- actions ----------
  function resetAll() { frac = false; fee = false; sw = 1; hx = 0; sel = [2, 2]; enumK = 0; guessMsg = ''; guessDone = false; }
  function edited() { stop(); isRandom = false; enumK = 0; guessMsg = ''; guessDone = false; say('New numbers. Look at the dots again.', C.violet); draw(); }
  function setH(v) {
    stop(); guessMsg = ''; guessDone = false;
    hx = Math.max(0, Math.min(HMAX, Math.round(v * 4) / 4)); enumK = 0;
    say(hx ? `Machine A now has ${num(D.A[2])} + ${num(hx)} = ${num(capA())} hours. Did any new dot turn green?` : 'No extra hours bought.', C.violet);
    draw();
  }
  function newData() {
    stop();
    let d, r, tries = 0;
    do {
      const half = () => (Math.random() < 0.3 ? 0.5 : 0);
      d = { p: [rnd(3, 7), rnd(2, 6)], A: [rnd(1, 3), rnd(1, 3), rnd(4, 8) + half()], B: [rnd(1, 3), rnd(1, 3), rnd(4, 8) + half()] };
      D = d; hx = 0;
      r = relax();
      tries++;
    } while (tries < 60 && (!r || near(r.best[0], Math.round(r.best[0])) && near(r.best[1], Math.round(r.best[1]))
      || (d.A[2] + HMAX) / d.A[0] > 8 || (d.A[2] + HMAX) / d.A[1] > 8 || d.B[2] / d.B[0] > 8 || d.B[2] / d.B[1] > 8));
    isRandom = true; resetAll();
    say('New random workshop. Find the best whole plan.', C.cyan);
    draw();
  }
  function stepEnum() {
    const R = rows();
    if (enumK >= R.length) { say('Every blue amount is checked. Press Reset to start again.', C.muted); draw(); return false; }
    const r = R[enumK]; enumK++;
    sel = [r.x, r.y]; if (fee) sw = r.x > 0 ? 1 : 0;
    say(`x = ${r.x}: the largest orange amount that fits is ${r.y}.${fee ? ` Switch b = ${sw}.` : ''} Money kept: ${num(r.k)} coins.`, C.cyan);
    draw();
    return enumK < R.length;
  }
  function play() {
    if (timer) return;
    timer = setInterval(() => { if (!stepEnum()) { stop(); draw(); } }, 1600 / speed);
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function guess(sayBest) {
    const r = relax(); if (!r) return;
    const rx = Math.floor(r.best[0] + 1e-9), ry = Math.floor(r.best[1] + 1e-9), re = earn(rx, ry);
    let bw = -Infinity;
    for (let x = 0; x <= 14; x++) for (let y = 0; y <= 14; y++) if (fits(x, y)) bw = Math.max(bw, earn(x, y));
    const roundIsBest = re >= bw - 1e-9;
    guessOk = sayBest === roundIsBest; guessDone = true;
    guessMsg = roundIsBest
      ? (guessOk ? `Yes! Here rounding down gives ${re} coins, and no whole plan earns more. Lucky this time!` : `Not this time: rounding gives ${re} coins and no whole plan earns more. Rounding works sometimes, but not always.`)
      : (guessOk ? `Yes! Rounding gives ${re} coins, but a better whole plan earns ${bw}. Can you find it?` : `Careful: rounding gives ${re} coins, but a whole plan earns ${bw}. Try to find it.`);
    draw();
  }

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': MONO,
    stroke: C.card, 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, txt);

  function drawGraph(r) {
    const GX = Math.max(3, Math.min(9, Math.ceil(Math.max((D.A[2] + HMAX) / D.A[0], D.B[2] / D.B[0]) + 0.4)));
    const GY = Math.max(3, Math.min(9, Math.ceil(Math.max((D.A[2] + HMAX) / D.A[1], D.B[2] / D.B[1]) + 0.4)));
    const ox = 46, oy = VH - 44, u = Math.min((VW - ox - 18) / GX, (oy - 18) / GY);
    const px = x => ox + x * u, py = y => oy - y * u, k = [];
    for (let i = 0; i <= GX; i++) k.push(s('line', { x1: px(i), x2: px(i), y1: py(0), y2: py(GY), stroke: C.line }), T(px(i), oy + 22 * F, String(i), { fill: C.muted, size: 13, w: 400 }));
    for (let j = 0; j <= GY; j++) k.push(s('line', { x1: px(0), x2: px(GX), y1: py(j), y2: py(j), stroke: C.line }), T(ox - 14, py(j) + 5, String(j), { fill: C.muted, size: 13, w: 400 }));
    k.push(T(px(GX) - 4, oy + 40 * F > VH - 2 ? VH - 3 : oy + 40 * F, 'blue x →', { fill: BLUE, size: 13, anchor: 'end' }),
      T(ox + 6, 14, '↑ orange y', { fill: ORANGE, size: 13, anchor: 'start' }));
    if (r) k.push(s('polygon', { points: r.V.map(v => `${px(v[0])},${py(v[1])}`).join(' '), fill: C.cyan, 'fill-opacity': frac ? 0.22 : 0.1, stroke: 'none' }));
    // machine lines
    const line = (a, b, c, col, name, at) => {
      const x1 = c / a, y2 = c / b;
      k.push(s('line', { x1: px(x1), y1: py(0), x2: px(0), y2: py(y2), stroke: col, 'stroke-width': 3 }));
      const lx = x1 * at, ly = y2 * (1 - at);
      k.push(T(px(lx) + 8, py(ly) - 8, name, { fill: col, size: 13, anchor: 'start' }));
    };
    const ex = (a, b) => `${a === 1 ? '' : a}x + ${b === 1 ? '' : b}y`;
    line(D.A[0], D.A[1], capA(), C.cyan, NARROW ? 'Machine A' : `A: ${ex(D.A[0], D.A[1])} ≤ ${num(capA())}`, 0.15);
    line(D.B[0], D.B[1], D.B[2], C.pink, NARROW ? 'Machine B' : `B: ${ex(D.B[0], D.B[1])} ≤ ${num(D.B[2])}`, 0.85);
    if (hx > 0) {
      const c = D.A[2];
      k.push(s('line', { x1: px(c / D.A[0]), y1: py(0), x2: px(0), y2: py(c / D.A[1]), stroke: C.cyan, 'stroke-width': 1.5, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.6 }));
    }
    if (fee) {
      const xm = M() * sw;
      k.push(s('line', { x1: px(xm), x2: px(xm), y1: py(0), y2: py(GY), stroke: C.amber, 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }),
        T(px(xm) + 6, py(GY) + 18, `x ≤ ${M()} × ${sw}`, { fill: C.amber, size: 13, anchor: 'start' }));
    }
    // dots
    const R0 = NARROW ? 8 : 7;
    for (let x = 0; x <= GX; x++) for (let y = 0; y <= GY; y++) {
      const ok = valid(x, y), isSel = sel[0] === x && sel[1] === y;
      if (isSel) k.push(s('circle', { cx: px(x), cy: py(y), r: R0 + 8, fill: 'none', stroke: C.amber, 'stroke-width': 3.5 }));
      k.push(ok ? s('circle', { cx: px(x), cy: py(y), r: R0, fill: C.green })
        : s('circle', { cx: px(x), cy: py(y), r: R0 - 3, fill: 'none', stroke: C.muted, 'stroke-width': 1.5 }));
      const hit = s('circle', { cx: px(x), cy: py(y), r: Math.max(14, u * 0.45), fill: '#000', 'fill-opacity': 0.001, style: 'cursor:pointer' });
      hit.addEventListener('click', () => { sel = [x, y]; say(valid(x, y) ? `Plan (${x}, ${y}) is allowed.` : `Plan (${x}, ${y}) breaks a rule. See the box.`, valid(x, y) ? C.green : RED); draw(); });
      k.push(hit);
    }
    if (frac && r) {
      const [bx, by] = r.best;
      k.push(s('text', { x: px(bx), y: py(by) + 9 * F, fill: GOLD, 'font-size': 28 * F, 'text-anchor': 'middle' }, '★'));
      const lab = `(${fr(bx)}, ${fr(by)})  ${fr(r.val)} coins`, lw = lab.length * 8.2 * F + 14;
      const lx = Math.min(VW - lw - 4, Math.max(ox, px(bx) + 14)), ly = Math.max(2, py(by) - 44 * F);
      k.push(s('rect', { x: lx, y: ly, width: lw, height: 24 * F, rx: 12 * F, fill: C.bg, stroke: GOLD }),
        T(lx + lw / 2, ly + 17 * F, lab, { fill: GOLD, size: 13 }));
    }
    svg.replaceChildren(...k);
  }

  function drawChart(R) {
    const k = [], n = Math.max(1, R.length), bw = 300 / n, maxV = Math.max(1, ...R.map(r => r.k));
    const shown = R.slice(0, enumK), best = shown.length ? Math.max(...shown.map(r => r.k)) : null;
    R.forEach((r, i) => {
      const x = 10 + i * bw, done = i < enumK;
      const hgt = done ? Math.max(0, (r.k / maxV) * 92) : 0;
      k.push(s('rect', { x: x + 4, y: 118 - 92, width: bw - 8, height: 92, rx: 6, fill: 'none', stroke: C.line, 'stroke-dasharray': '4 4' }));
      if (done) {
        const top = near(r.k, best);
        k.push(s('rect', { x: x + 4, y: 118 - hgt, width: bw - 8, height: hgt, rx: 6, fill: top ? C.green : C.cyan, 'fill-opacity': top ? 0.9 : 0.55 }),
          s('text', { x: x + bw / 2, y: 112 - hgt, fill: top ? C.green : C.ink, 'font-size': 15, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': MONO }, num(r.k)));
      }
      k.push(s('text', { x: x + bw / 2, y: 138, fill: C.muted, 'font-size': 13, 'text-anchor': 'middle', 'font-family': MONO }, `x=${r.x}`));
    });
    chart.replaceChildren(...k);
  }

  function draw() {
    const r = relax(), [x, y] = sel, R = rows();
    if (enumK > R.length) enumK = R.length;
    drawGraph(r); drawChart(R);

    // formula box
    const L = [];
    const ok = valid(x, y);
    L.push([`Plan: x = ${x} blue, y = ${y} orange`, C.amber]);
    const nA = needA(x, y), nB = needB(x, y);
    const capTxt = hx ? `${num(D.A[2])} + ${num(hx)}` : num(D.A[2]);
    L.push([`Machine A: ${D.A[0]}×${x} + ${D.A[1]}×${y} = ${num(nA)} ${nA <= capA() + 1e-9 ? '≤' : '>'} ${capTxt} ${nA <= capA() + 1e-9 ? '✓' : '✗'}`, nA <= capA() + 1e-9 ? C.cyan : RED]);
    L.push([`Machine B: ${D.B[0]}×${x} + ${D.B[1]}×${y} = ${num(nB)} ${nB <= D.B[2] + 1e-9 ? '≤' : '>'} ${num(D.B[2])} ${nB <= D.B[2] + 1e-9 ? '✓' : '✗'}`, nB <= D.B[2] + 1e-9 ? C.pink : RED]);
    if (fee) {
      const okS = okSwitch(x);
      L.push([`Switch b = ${sw} (${sw ? 'open' : 'closed'})`, C.amber],
        [`Rule x ≤ ${M()} × b: ${x} ${okS ? '≤' : '>'} ${M()} × ${sw} = ${M() * sw} ${okS ? '✓' : '✗'}`, okS ? C.amber : RED]);
    }
    const e = earn(x, y), cuts = [];
    L.push(`Batches earn: ${D.p[0]}×${x} + ${D.p[1]}×${y} = ${e}`);
    if (fee) { L.push(`Opening fee: ${FEE} × ${sw} = ${FEE * sw}`); cuts.push(FEE * sw); }
    if (hx) { L.push(`Extra hours: ${HPRICE} × ${num(hx)} = ${num(HPRICE * hx)}`); cuts.push(HPRICE * hx); }
    if (ok) L.push([`Workshop keeps: ${cuts.length ? [e, ...cuts].map(num).join(' − ') + ' = ' : ''}${num(keep(x, y))} coins`, C.green]);
    else L.push(['✗ Not an allowed plan.', RED]);
    if (frac && r) {
      L.push(' ', ['Fractions allowed (relaxation):', GOLD],
        [`best x = ${fr(r.best[0])}, y = ${fr(r.best[1])}`, GOLD],
        [`${D.p[0]}×${fr(r.best[0])} + ${D.p[1]}×${fr(r.best[1])} = ${fr(r.val)}`, GOLD]);
      // proof from the two machine limits, when both are full at the gold point
      const tA = near(needA(...r.best), capA()), tB = near(needB(...r.best), D.B[2]);
      if (tA && tB) {
        const det = D.A[0] * D.B[1] - D.A[1] * D.B[0];
        if (Math.abs(det) > 1e-12) {
          const u1 = (D.p[0] * D.B[1] - D.p[1] * D.B[0]) / det, u2 = (D.A[0] * D.p[1] - D.A[1] * D.p[0]) / det;
          if (u1 >= -1e-9 && u2 >= -1e-9)
            L.push([`Check: ${fr(u1)} × (A) + ${fr(u2)} × (B) gives`, GOLD], [`${D.p[0]}x + ${D.p[1]}y ≤ ${fr(u1)}×${num(capA())} + ${fr(u2)}×${num(D.B[2])} = ${fr(r.val)}`, GOLD]);
        }
      }
      L.push([`Upper bound: no plan earns more than ${fr(r.val)}.`, GOLD]);
    }
    const shown = R.slice(0, enumK);
    if (enumK) {
      L.push(' ', ['Every blue amount, largest orange:', C.cyan]);
      shown.forEach(q => L.push([`x=${q.x}, y=${q.y}: ${num(q.k)} coins`, C.cyan]));
      if (enumK === R.length) {
        const b = shown.reduce((a, q) => (q.k > a.k + 1e-9 ? q : a));
        L.push([`Best whole plan: (${b.x}, ${b.y}), ${num(b.k)} coins`, C.green]);
      }
    }
    fbox(box, L);

    // note
    if (fee && sw === 0 && x > 0) note.textContent = 'A closed line cannot make blue batches: x must be 0 when b = 0.';
    else if (hx > 0) note.textContent = 'Every whole plan uses a whole number of machine A hours. Extra time helps only if it reaches the next whole hour.';
    else if (frac) note.textContent = 'Allowing fractions gives an upper bound: no whole-number plan can earn more than the gold point.';
    else note.textContent = 'Only whole numbers of batches. A plan must fit both machines.';

    // controls
    fracBtn.textContent = frac ? 'Fractions: allowed' : 'Allow fractions';
    fracBtn.className = 'sim-btn ' + (frac ? 'go' : '');
    feeBtn.textContent = fee ? `Opening fee: on (${FEE} coins)` : 'Add opening fee';
    feeBtn.className = 'sim-btn ' + (fee ? 'go' : '');
    swBtn.style.display = fee ? '' : 'none';
    swBtn.textContent = sw ? 'Switch b = 1 (open)' : 'Switch b = 0 (closed)';
    hPill.textContent = `h = ${num(hx)} hour`;
    hMinus.disabled = hx <= 0; hPlus.disabled = hx >= HMAX;
    hMinus.style.opacity = hMinus.disabled ? 0.45 : 1; hPlus.style.opacity = hPlus.disabled ? 0.45 : 1;
    playBtn.textContent = timer ? 'Pause' : 'Play';
    counter.textContent = `checked ${enumK} of ${R.length}`;
    steppers.forEach(t => t.sync());

    if (frac && r && !guessDone) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: is rounding the gold point down the best whole plan?'),
        btn('Yes, best', () => guess(true)), btn('No, a better one exists', () => guess(false)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.amber;
    guessFb.style.display = guessMsg ? '' : 'none';

    const bp = bestPlan();
    const enumBest = R.length ? Math.max(...R.map(q => q.k)) : -Infinity;
    let roundEarn = Infinity;
    if (r) roundEarn = earn(Math.floor(r.best[0] + 1e-9), Math.floor(r.best[1] + 1e-9));
    chal.update({ video: isVideo(), random: isRandom, fee, sw, hx, valid: ok, earn: e, keep: keep(x, y), roundEarn,
      best: bp ? bp.k : Infinity, best0: fee ? bestAtSwitch0() : Infinity, enumDone: R.length > 0 && enumK === R.length, enumBest });
  }

  say('Start: plan (2, 2). Tap other dots, or press "Allow fractions".', C.cyan);
  drawChair();
  draw();
  return () => stop();
}
