// V60 Try it: reorder trigger, safety stock and service level.
// The learner moves the trigger (or the target level with fixed review days), the service goal and
// the demand chances. The staircase of cycle service updates at once. Random cycles run one by one
// (Step / Play) and the cycle service and fill rate build up on a growing chart.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', GREY = '#8b9bd0', ORANGE = '#fb923c';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const r2 = x => fmt(Math.round(x * 100) / 100);
  const pc = x => fmt(Math.round(x * 10000) / 100) + '%';

  const CASES = {
    clinic: { key: 'clinic', name: 'Clinic (video)', item: 'kits', who: 'nurses', vals: [2, 3, 4], pr: [25, 50, 25], r: 3, T: 6 },
    cafe: { key: 'cafe', name: 'Café (video)', item: 'cartons', who: 'café', vals: [5, 6, 7], pr: [10, 80, 10], r: 5, T: 11 },
  };
  let cs, vals, pr, r, T, target = 90, mode = 'cont', Q = 5, shelf = 3, onway = 2, owed = 1;
  function load(k) { cs = CASES[k]; vals = cs.vals.slice(); pr = cs.pr.slice(); r = cs.r; T = cs.T; target = 90; }
  load('clinic');
  const core = k => cs.key === k && vals.join() === CASES[k].vals.join() && pr.join() === CASES[k].pr.join() && target === 90;

  // ---------- maths: demand in one interval, or in two intervals added together ----------
  function dist() {
    if (mode === 'cont') return { list: vals.map((d, i) => ({ d, w: pr[i] })), W: 100 };
    const m = new Map();
    vals.forEach((a, i) => vals.forEach((b, j) => m.set(a + b, (m.get(a + b) || 0) + pr[i] * pr[j])));
    return { list: [...m.entries()].sort((x, y) => x[0] - y[0]).map(([d, w]) => ({ d, w })), W: 10000 };
  }
  const lev = () => (mode === 'cont' ? r : T);
  const setLev = x => { if (mode === 'cont') r = x; else T = x; };
  const csOf = (D, L) => D.list.reduce((a, x) => a + (x.d <= L ? x.w : 0), 0) / D.W;
  const frOf = (D, L) => { const ask = D.list.reduce((a, x) => a + x.w * x.d, 0); return ask ? D.list.reduce((a, x) => a + x.w * Math.min(x.d, L), 0) / ask : 1; };
  const meanOf = D => D.list.reduce((a, x) => a + x.w * x.d, 0) / D.W;
  const smallest = D => { for (const x of D.list) if (csOf(D, x.d) * 100 >= target - 1e-9) return x.d; return D.list[D.list.length - 1].d; };

  // ---------- random cycles ----------
  let n = 0, outs = 0, asked = 0, given = 0, histS = [], last = null, timer = null, speed = 3;
  function resetRun() { stop(); n = 0; outs = 0; asked = 0; given = 0; histS = []; last = null; }
  const draw1 = () => { let x = Math.random() * 100; for (let i = 0; i < vals.length; i++) { x -= pr[i]; if (x < 0) return vals[i]; } return vals[vals.length - 1]; };
  function cycle() {
    const parts = mode === 'cont' ? [draw1()] : [draw1(), draw1()], d = parts.reduce((a, x) => a + x, 0), L = lev();
    n++; asked += d; given += Math.min(d, L); if (d > L) outs++;
    last = { parts, d, L };
    if (n <= 400 || n % Math.ceil(n / 400) === 0) histS.push([n, 1 - outs / n, given / asked]);
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function step() { stop(); cycle(); draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    timer = setInterval(() => { for (let i = 0; i < speed; i++) cycle(); if (n >= 20000) stop(); draw(); }, 70);
    draw();
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 540', role: 'img', 'aria-label': 'Cycle service staircase and service chart' });
  const stepper = (color, label, get, set, d, min, max) => {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = sg => { const b = btn(sg > 0 ? '+' : '−', () => { const nv = get() + sg * d; if (nv >= min() && nv <= max()) { set(nv); edited(); } }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus' : ' minus')); return b; };
    const lab = h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label);
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, lab, mk(-1), val, mk(1));
    return { row, lab, sync: () => { val.textContent = String(get()); } };
  };
  const stL = stepper(C.pink, 'Trigger r', lev, setLev, 1, () => Math.max(0, dist().list[0].d - 1), () => dist().list[dist().list.length - 1].d);
  const stG = stepper(GOLD, 'Service goal (%)', () => target, x => { target = x; }, 5, () => 50, () => 100);
  const stQ = stepper(C.cyan, 'Order size Q', () => Q, x => { Q = x; }, 1, () => 1, () => 12);
  const stSh = stepper(C.green, 'On the shelf', () => shelf, x => { shelf = x; }, 1, () => 0, () => 12);
  const stOn = stepper(C.cyan, 'On the way', () => onway, x => { onway = x; }, 1, () => 0, () => 12);
  const stOw = stepper(ORANGE, 'Owed to waiting people', () => owed, x => { owed = x; }, 1, () => 0, () => 6);
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { load(k); guessMsg = ''; edited(); }); b.dataset.k = k; return b; });
  const modeBtns = [['cont', 'Watch all the time'], ['review', 'Review on fixed days']].map(([m, lab]) => { const b = btn(lab, () => { mode = m; guessMsg = ''; edited(); }); b.dataset.m = m; return b; });
  const playBtn = btn('▶ Play', play);
  const spSlider = h('input', { type: 'range', min: 1, max: 20, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: '0', accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; } });
  const counter = h('div', { class: 'sim-row' }), posBox = h('div');
  const box = h('div'), log = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: trigger, safety stock and service'),
    h('p', { class: 'sub' }, 'Move the trigger and watch the share of cycles with no stockout. Tap a step to choose it. Then run many random cycles: each one starts with the trigger amount and draws the demand while we wait. The position counter below is a separate exercise.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...caseBtns),
          h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...modeBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('cycle service', C.cyan), pill('fill rate', C.green), pill('gold line = goal', GOLD)),
          counter,
          h('div', { class: 'sim-row' }, btn('Run 1 cycle ›', step, 'go'), playBtn, h('span', { style: { color: C.muted } }, 'speed'), spSlider,
            btn('Reset cycles', () => { resetRun(); draw(); })),
          stL.row, stG.row,
          h('div', { class: 'sim-row' }, btn('New random chances', randomCase))),
        h('div', { class: 'sim-card' },
          h('div', { style: { fontWeight: 700, color: C.cyan } }, 'Count what we really have'),
          stSh.row, stOn.row, stOw.row, stQ.row, h('div', { style: { marginTop: '.7rem' } }, posBox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, log), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function edited() { guessMsg = ''; resetRun(); draw(); }
  function randomCase() {
    const lo = rnd(1, 6), m = rnd(3, 4);
    vals = Array.from({ length: m }, (_, i) => lo + i);
    const w = vals.map(() => rnd(1, 6)), tot = w.reduce((a, x) => a + x, 0);
    pr = w.map(x => 5 * Math.max(1, Math.round(x / tot * 20)));
    let diff = 100 - pr.reduce((a, x) => a + x, 0), i = 0;
    while (diff !== 0 && i < 200) { const j = i % m; if (diff > 0) { pr[j] += 5; diff -= 5; } else if (pr[j] > 5) { pr[j] -= 5; diff += 5; } i++; }
    r = lo + 1; T = 2 * lo + 2; cs = { ...cs, key: 'rand' }; guessMsg = ''; edited();
  }
  function guess(x) {
    const D = dist(), sm = smallest(D);
    guessOk = x === sm;
    guessMsg = guessOk ? `Yes! ${x} is the first step that reaches ${target}%: ${pc(csOf(D, x))}.`
      : csOf(D, x) * 100 < target - 1e-9 ? `Not enough: ${x} covers only ${pc(csOf(D, x))} of cycles.` : `${x} works, but a smaller one also reaches ${target}%. Extra kits wait on the shelf.`;
    draw();
  }

  const chal = challenges(ch, [
    { text: 'Clinic: find the smallest trigger that gives at least 90% cycle service.',
      check: st => st.clinic && st.mode === 'cont' && st.r === 4,
      why: 'Trigger 3 covers 25% + 50% = 75% of cycles. Trigger 4 covers all of them: 100%.' },
    { text: 'Clinic: set the trigger to 3 and run at least 100 cycles. Compare the two service numbers.',
      check: st => st.clinic && st.mode === 'cont' && st.r === 3 && st.n >= 100,
      why: 'Cycle service stays near 75%, but fill rate is near 92%: one missing kit spoils a whole cycle, but it is only one kit of many.' },
    { text: 'Clinic, fixed review days: find the smallest target level for 90%.',
      check: st => st.clinic && st.mode === 'review' && st.T === 7,
      why: 'The order must last two intervals. Level 6 covers 11/16 ≈ 69%; level 7 covers 15/16 ≈ 94%.' },
    { text: 'Café: find the trigger for 90% cycle service. How much safety stock is that?',
      check: st => st.cafe && st.mode === 'cont' && st.r === 6,
      why: '10% + 80% = 90%, so the trigger is 6. The average is also 6, so the safety stock is 0: the demand is very steady.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const X0 = NARROW ? 52 : 64, X1 = VW - 16;
  const T1 = 50, B1 = NARROW ? 236 : 220, T2 = B1 + 86, B2 = T2 + (NARROW ? 190 : 170), VH = B2 + 44;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const Tx = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);

  function draw() {
    const D = dist(), L = lev(), sm = smallest(D), mean = meanOf(D), cS = csOf(D, L), fR = frOf(D, L), k = [];
    const word = mode === 'cont' ? 'Trigger' : 'Target level', it = cs.item;
    stL.lab.textContent = mode === 'cont' ? 'Trigger r' : 'Target level';

    // --- staircase of cycle service ---
    const lo = D.list[0].d - 1, hi = D.list[D.list.length - 1].d, levels = [];
    for (let x = Math.max(0, lo); x <= hi; x++) levels.push(x);
    const slot = (X1 - X0) / levels.length, bw = slot * 0.62, Y = f => B1 - f * (B1 - T1);
    k.push(Tx(8, 24, `Cycle service for each ${word.toLowerCase()}`, { font: SANS, size: 15, weight: 700, fill: C.cyan }));
    [0, 0.5, 1].forEach(f => k.push(s('line', { x1: X0, x2: X1, y1: Y(f), y2: Y(f), stroke: C.line }), Tx(X0 - 6, Y(f) + 4, `${f * 100}%`, { fill: C.muted, size: 12, anchor: 'end' })));
    levels.forEach((x, i) => {
      const f = csOf(D, x), sel = x === L, ok = f * 100 >= target - 1e-9, col = sel ? C.pink : ok ? C.cyan : GREY, bx = X0 + slot * i + (slot - bw) / 2;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('rect', { x: X0 + slot * i, y: T1 - 10, width: slot, height: B1 - T1 + 40, fill: C.bg, 'fill-opacity': 0.01 }),
        s('rect', { x: bx, y: Y(f), width: bw, height: Math.max(1, B1 - Y(f)), rx: 6, fill: col, 'fill-opacity': sel ? 0.85 : 0.45, stroke: col, 'stroke-width': 2 }),
        Tx(bx + bw / 2, Y(f) - 6, pc(f), { fill: col, size: levels.length > 6 ? 11 : 13, weight: 700, anchor: 'middle' }),
        Tx(bx + bw / 2, B1 + 20, String(x), { fill: sel ? C.pink : C.muted, size: 14, weight: 700, anchor: 'middle' }));
      g.addEventListener('click', () => { setLev(x); edited(); });
      k.push(g);
    });
    k.push(s('line', { x1: X0, x2: X1, y1: Y(target / 100), y2: Y(target / 100), stroke: GOLD, 'stroke-width': 3, 'stroke-dasharray': '9 5' }),
      Tx(X0 + 4, Y(target / 100) - 6, `goal ${target}%`, { fill: GOLD, size: 12, weight: 700, anchor: 'start' }),
      s('line', { x1: X0, x2: X1, y1: B1, y2: B1, stroke: C.muted }),
      Tx(X1, B1 + 38, word.toLowerCase() + ` (${it})`, { fill: C.muted, size: 12, anchor: 'end', font: SANS }));

    // --- growing chart of the random cycles ---
    const nMax = Math.max(20, n), XC = x => X0 + x / nMax * (X1 - X0), YC = f => B2 - f * (B2 - T2);
    k.push(Tx(8, T2 - 28, n ? `Random cycles so far: ${n}` : 'Random cycles (press Run)', { font: SANS, size: 15, weight: 700, fill: C.green }));
    [0, 0.5, 1].forEach(f => k.push(s('line', { x1: X0, x2: X1, y1: YC(f), y2: YC(f), stroke: C.line }), Tx(X0 - 6, YC(f) + 4, `${f * 100}%`, { fill: C.muted, size: 12, anchor: 'end' })));
    k.push(s('line', { x1: X0, x2: X1, y1: YC(cS), y2: YC(cS), stroke: C.cyan, 'stroke-opacity': .6, 'stroke-dasharray': '6 5' }),
      s('line', { x1: X0, x2: X1, y1: YC(fR), y2: YC(fR), stroke: C.green, 'stroke-opacity': .6, 'stroke-dasharray': '6 5' }));
    if (histS.length) {
      const path = idx => histS.map((p, i) => (i ? 'L' : 'M') + XC(p[0]).toFixed(1) + ',' + YC(p[idx]).toFixed(1)).join(' ');
      k.push(s('path', { d: path(1), fill: 'none', stroke: C.cyan, 'stroke-width': 2.5 }), s('path', { d: path(2), fill: 'none', stroke: C.green, 'stroke-width': 2.5 }));
    }
    k.push(s('line', { x1: X0, x2: X1, y1: B2, y2: B2, stroke: C.muted }), Tx(X1, B2 + 20, `cycles (0 to ${nMax})`, { fill: C.muted, size: 12, anchor: 'end', font: SANS }),
      Tx(X0, B2 + 20, 'dashed = from the chances', { fill: C.muted, size: 12, font: SANS }));
    svg.replaceChildren(...k);

    // --- formula box ---
    const lines = [];
    if (mode === 'review') lines.push([`Demand over two intervals (${vals[0] * 2} to ${vals[vals.length - 1] * 2})`, C.muted]);
    lines.push([`Chances: ` + D.list.map(x => `${x.d}: ${pc(x.w / D.W)}`).join(', '), C.muted]);
    const safe = D.list.filter(x => x.d <= L);
    lines.push([`${word} ${L}: safe when demand ≤ ${L}`, C.pink],
      [`Cycle service = ${safe.length ? safe.map(x => pc(x.w / D.W)).join(' + ') : '0'} = ${pc(cS)}`, C.cyan],
      [`Fill rate = kits given at once ÷ kits asked = ${pc(fR)}`.replace('kits', it).replace('kits', it), C.green],
      [`Average demand = ${D.list.map(x => `${x.d}×${x.w / D.W}`).join(' + ')} = ${r2(mean)}`, C.ink],
      [`Safety stock = ${L} − ${r2(mean)} = ${r2(L - mean)}${L < mean - 1e-9 ? ' (below the average: no spare)' : ''}`, ORANGE],
      cS * 100 < target - 1e-9 ? [`${pc(cS)} is below the goal of ${target}%`, C.pink]
        : L === sm ? [`${word} ${L} is the smallest for ${target}% ✓`, GOLD] : [`Enough, but a smaller ${word.toLowerCase()} also reaches ${target}%`, C.amber]);
    fbox(box, lines);
    if (last) {
      const w = last.parts.length > 1 ? `Two intervals: ${last.parts.join(' + ')} = ${last.d} ${it}.` : `The ${cs.who} take ${last.d} ${it}.`;
      fbox(log, [[`Cycle ${n}: ${w}`, C.cyan], `${word} ${last.L}: ${Math.min(last.d, last.L)} given at once.`,
        last.d > last.L ? [`${last.d - last.L} must wait: a stockout.`, C.pink] : [`No stockout.`, C.green],
        `So far: ${n - outs} of ${n} cycles clean, ${given} of ${asked} given at once.`]);
    } else fbox(log, [mode === 'cont' ? 'Press "Run 1 cycle" to draw the demand during one lead time.' : 'Press "Run 1 cycle" to draw the demand during two intervals.']);
    log.style.borderColor = C.line;
    note.textContent = mode === 'cont' ? 'Each cycle has one lead time, so one chance of a stockout.'
      : 'With one review per lead time, the order must last until the next review plus one more lead time: two intervals.';

    const pos = shelf + onway - owed, orderNow = mode === 'cont' && pos <= r;
    fbox(posBox, [
      [`Position = ${shelf} + ${onway} − ${owed} = ${pos}`, C.cyan],
      mode === 'cont'
        ? (orderNow ? [`${pos} ≤ r = ${r}: order ${Q}. New position ${pos} + ${Q} = ${pos + Q}.`, C.amber] : [`${pos} > r = ${r}: no order yet.`, C.green])
        : (pos < T ? [`Review: order ${T} − ${pos} = ${T - pos} to reach level ${T}.`, C.amber] : [`Review: position is at level ${T} or above: no order.`, C.green]),
    ]);

    counter.replaceChildren(pill(`CYCLES ${n}`, C.cyan), pill(`CYCLE SERVICE ${n ? pc(1 - outs / n) : '—'}`, C.cyan), pill(`FILL RATE ${asked ? pc(given / asked) : '—'}`, C.green));
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    for (const st of [stL, stG, stQ, stSh, stOn, stOw]) st.sync();
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs.key ? 'go' : 'ghost'); });
    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.m === mode ? 'go' : 'ghost'); });
    if (!timer) guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: the smallest ${word.toLowerCase()} for ${target}%?`),
      ...levels.filter(x => x >= D.list[0].d).map(x => btn(String(x), () => guess(x))));
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ clinic: core('clinic'), cafe: core('cafe'), mode, r, T, n });
  }

  draw();
  return () => stop();
}
