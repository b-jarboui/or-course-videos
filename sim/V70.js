export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;

  // Same case as the video: rolls cost 2, sell for 5, leftovers bring back 1.
  // Demand 1, 3 or 5 with chances 1/4, 1/2, 1/4 -> strip cuts at 0.25 and 0.75.
  // Café blender: repair 0 or 4 coins, equal chances -> cut at 0.5.
  const PRICE = 5, COST = 2, BACK = 1;
  const VIDEO_DRAWS = [0.10, 0.40, 0.82];
  const SANS = 'Segoe UI, Arial, sans-serif', MONO = 'Consolas, monospace', GOLD = '#ffd166';
  const MAXDAYS = 2000;

  let kind = 'stall', order = 3, seed = 1;
  let days = [];            // {draw, demand, sold, left, recv, paid, profit} or {draw, cost}
  let gen = null, playing = false, timer = null, speed = 5, acc = 0;
  let replayed = false, prevDraws = null;
  let msg = '', msgOk = true;

  // Seeded draws. Seed 1 starts with the video's three draws.
  function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function makeGen(sd) {
    const r = mulberry(sd * 7919 + 13); let k = 0;
    return () => { const v = sd === 1 && k < VIDEO_DRAWS.length ? VIDEO_DRAWS[k] : Math.floor(r() * 100) / 100; k++; return v; };
  }
  let peek = null;
  const nextDraw = () => { if (peek == null) peek = gen(); return peek; };
  const takeDraw = () => { const v = nextDraw(); peek = null; return v; };

  const demandOf = d => d < 0.25 ? 1 : d < 0.75 ? 3 : 5;
  const dayOf = (draw, q) => {
    if (kind === 'blender') return { draw, cost: draw < 0.5 ? 0 : 4 };
    const demand = demandOf(draw), sold = Math.min(demand, q), left = q - sold;
    const recv = PRICE * sold + BACK * left, paid = COST * q;
    return { draw, demand, sold, left, recv, paid, profit: recv - paid };
  };
  const val = d => kind === 'blender' ? d.cost : d.profit;
  const exact = () => kind === 'blender' ? (0 + 4) / 2
    : (dayOf(0.1, order).profit + 2 * dayOf(0.5, order).profit + dayOf(0.9, order).profit) / 4;
  const total = () => days.reduce((a, d) => a + val(d), 0);
  const runAvg = () => days.length ? total() / days.length : 0;

  // UI
  const svg = s('svg', { viewBox: '0 0 700 520', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = [['stall', 'Roll stall'], ['blender', 'Café blender']].map(([k, l]) => { const b = btn(l, () => setKind(k)); b.dataset.k = k; return b; });
  const orderLabel = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const seedLabel = h('span', { class: 'sim-pill', style: { color: C.violet, borderColor: C.violet } });
  const orderRow = h('div', { class: 'sim-row' }, orderLabel, btn('− 1 roll', () => setOrder(order - 1)), btn('+ 1 roll', () => setOrder(order + 1)));
  const playBtn = btn('▶ Play', togglePlay);
  const speedIn = h('input', { type: 'range', min: 1, max: 60, step: 1, value: speed, 'aria-label': 'Days per second',
    oninput: e => { speed = +e.target.value; speedTxt.textContent = `${speed} days / s`; } });
  const speedTxt = h('span', { class: 'sim-note', style: { marginTop: 0 } }, `${speed} days / s`);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: estimate the average with random days'),
    h('p', { class: 'sub' }, 'Each draw on the strip makes one day. Watch the running average move toward the exact average as days pile up.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        orderRow,
        h('div', { class: 'sim-row' }, counter, btn('Step: one day', () => { stop(); step(1); }, 'go'), playBtn, btn('+100 days', () => { stop(); step(100); })),
        h('div', { class: 'sim-row' }, speedIn, speedTxt),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, seedLabel, btn('Replay same seed', replay), btn('New seed', newSeed), btn('Seed 1 (video)', () => { seed = 1; restart(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Roll stall, order 3, seed 1: step three days and get the video\'s average of about 6.33 coins.',
      check: st => st.kind === 'stall' && st.order === 3 && st.seed === 1 && st.n === 3,
      why: 'Profits 1, 9 and 9 add to 19, and 19 ÷ 3 ≈ 6.33. That is the estimate from the video.' },
    { text: 'Step a few days, then press "Replay same seed" and step again: the same draws come back.',
      check: st => st.replayed,
      why: 'Same seed, same starting point: the generator gives the same draws in the same order.' },
    { text: 'Café blender, seed 1: replay the video\'s three draws and get an average repair cost of about 1.33.',
      check: st => st.kind === 'blender' && st.seed === 1 && st.n === 3,
      why: 'Draws 0.10 and 0.40 give 0, 0.82 gives 4. Then 4 ÷ 3 ≈ 1.33, while the exact average is 2.' },
    { text: 'Run at least 200 days and get the running average within 0.3 of the exact average.',
      check: st => st.n >= 200 && Math.abs(st.avg - st.exact) <= 0.3,
      why: 'With many draws, every band gets close to its fair share, so the average settles near the exact one.' },
  ]);

  // Geometry
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const SX0 = NARROW ? 20 : 40, SX1 = VW - (NARROW ? 20 : 40);
  const STRIP_Y = 46, STRIP_H = 54;
  const DAY_Y = 150, CH_Y = NARROW ? 330 : 312, CH_H = NARROW ? 170 : 170;
  const VH = CH_Y + CH_H + 44;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 600,
    'text-anchor': o.a || 'middle', 'font-family': o.f || SANS }, txt);
  const SX = v => SX0 + v * (SX1 - SX0);

  function bands() {
    return kind === 'blender'
      ? [{ a: 0, b: 0.5, lab: '0 coins', col: C.green }, { a: 0.5, b: 1, lab: '4 coins', col: C.pink }]
      : [{ a: 0, b: 0.25, lab: 'demand 1', col: C.violet }, { a: 0.25, b: 0.75, lab: 'demand 3', col: C.cyan }, { a: 0.75, b: 1, lab: 'demand 5', col: C.amber }];
  }

  function draw() {
    const k = [], last = days[days.length - 1], ex = exact(), n = days.length;
    // 1) The strip
    k.push(T(SX0, 24, kind === 'blender' ? 'Repair strip (equal halves)' : 'Demand strip', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    bands().forEach(bd => {
      k.push(s('rect', { x: SX(bd.a), y: STRIP_Y, width: SX(bd.b) - SX(bd.a), height: STRIP_H, fill: bd.col, 'fill-opacity': .18, stroke: bd.col, 'stroke-width': 2 }),
        T((SX(bd.a) + SX(bd.b)) / 2, STRIP_Y + 34, bd.lab, { fill: bd.col, size: NARROW ? 15 : 18, w: 700 }));
    });
    const cuts = kind === 'blender' ? [0, 0.5, 1] : [0, 0.25, 0.75, 1];
    cuts.forEach(c => k.push(T(SX(c), STRIP_Y + STRIP_H + 20, fmt(c), { fill: C.muted, size: 14, f: MONO })));
    // earlier draws as small ticks, the last one as a big dot
    days.slice(-30, -1).forEach(d => k.push(s('line', { x1: SX(d.draw), x2: SX(d.draw), y1: STRIP_Y + 4, y2: STRIP_Y + 14, stroke: C.ink, 'stroke-opacity': .5, 'stroke-width': 2 })));
    if (last) {
      k.push(s('line', { x1: SX(last.draw), x2: SX(last.draw), y1: STRIP_Y - 8, y2: STRIP_Y + STRIP_H + 4, stroke: GOLD, 'stroke-width': 3 }),
        s('circle', { cx: SX(last.draw), cy: STRIP_Y - 8, r: 9 * F, fill: GOLD, stroke: C.bg, 'stroke-width': 3 }));
      k.push(T(SX1, 24, `Draw ${last.draw.toFixed(2)}`, { a: 'end', fill: GOLD, size: 16, w: 700, f: MONO }));
    }

    // 2) Today's day
    k.push(T(SX0, DAY_Y - 10, n ? `Day ${n}` : 'No days yet: press Step', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    if (kind === 'stall') {
      const RW = NARROW ? 46 : 56, gap = NARROW ? 10 : 14, x0 = SX0;
      for (let i = 0; i < order; i++) {
        const sold = last && i < last.sold, x = x0 + i * (RW + gap);
        k.push(s('rect', { x, y: DAY_Y + 6, width: RW, height: 38, rx: 19, fill: sold ? C.bg : '#c08a4a', 'fill-opacity': sold ? 1 : .9,
          stroke: sold ? C.green : '#f0c27b', 'stroke-width': 2, 'stroke-dasharray': sold ? '5 4' : null }),
          T(x + RW / 2, DAY_Y + 31, sold ? 'sold' : last ? 'left' : 'roll', { fill: sold ? C.green : '#2a1606', size: 13, w: 700 }));
      }
      if (last) {
        const lines = [
          [`Buyers ${last.demand}, sold ${last.sold}, left ${last.left}`, C.ink],
          [`Got ${last.sold}×5 + ${last.left}×1 = ${last.recv}`, C.cyan],
          [`Paid ${order}×2 = ${last.paid}`, C.cyan],
          [`Profit ${last.recv} − ${last.paid} = ${last.profit}`, last.profit >= 0 ? C.green : C.pink],
        ];
        lines.forEach((l, i) => k.push(T(SX0, DAY_Y + 70 + i * (NARROW ? 24 : 22), l[0], { a: 'start', fill: l[1], size: 16, f: MONO })));
      }
    } else {
      const ok = last && last.cost === 0;
      k.push(s('rect', { x: SX0, y: DAY_Y + 6, width: 120, height: 70, rx: 12, fill: C.bg, stroke: last ? (ok ? C.green : C.pink) : C.muted, 'stroke-width': 2.5 }),
        T(SX0 + 60, DAY_Y + 48, last ? (ok ? 'smooth' : 'repair') : 'blender', { fill: last ? (ok ? C.green : C.pink) : C.muted, size: 18, w: 700 }));
      if (last) k.push(T(SX0 + 140, DAY_Y + 48, `Repair today: ${last.cost} coins`, { a: 'start', fill: ok ? C.green : C.pink, size: NARROW ? 14 : 17, f: MONO }));
    }

    // 3) Running average chart
    const X0 = NARROW ? 40 : 52, X1 = VW - 14, Y0 = CH_Y + CH_H, Y1 = CH_Y + 14;
    const vals = kind === 'blender' ? [0, 4] : [ex - 3, ex + 3];
    let lo = Math.min(ex, vals[0]), hi = Math.max(ex, vals[1]);
    let run = 0; const pts = days.map((d, i) => { run += val(d); return run / (i + 1); });
    pts.forEach(p => { lo = Math.min(lo, p); hi = Math.max(hi, p); });
    lo = Math.floor(lo); hi = Math.ceil(hi); if (hi - lo < 2) hi = lo + 2;
    const NX = Math.max(10, n), X = i => X0 + (i / NX) * (X1 - X0), Y = v => Y0 - (v - lo) / (hi - lo) * (Y0 - Y1);
    k.push(T(X0 - 6, CH_Y, kind === 'blender' ? 'Running average cost' : 'Running average profit', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    k.push(s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, stroke: C.line, 'stroke-width': 2 }), s('line', { x1: X0, x2: X0, y1: Y1, y2: Y0, stroke: C.line, 'stroke-width': 2 }));
    const step = hi - lo > 10 ? 4 : hi - lo > 5 ? 2 : 1;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) k.push(T(X0 - 8, Y(v) + 5, String(v), { a: 'end', fill: C.muted, size: 13, f: MONO }));
    k.push(T(X1, Y0 + 22, `${NX} days`, { a: 'end', fill: C.muted, size: 13, f: MONO }));
    k.push(s('line', { x1: X0, x2: X1, y1: Y(ex), y2: Y(ex), stroke: C.green, 'stroke-width': 2, 'stroke-dasharray': '7 6' }),
      T(X1, Y(ex) - 8, `exact ${fmt(ex)}`, { a: 'end', fill: C.green, size: 14, f: MONO, w: 700 }));
    if (pts.length) {
      const stride = Math.max(1, Math.floor(pts.length / 400));
      let d = '';
      pts.forEach((p, i) => { if (i % stride === 0 || i === pts.length - 1) d += (d ? ' L' : 'M') + X(i + 1).toFixed(1) + ' ' + Y(p).toFixed(1); });
      k.push(s('path', { d, fill: 'none', stroke: GOLD, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
      if (pts.length <= 40) pts.forEach((p, i) => k.push(s('circle', { cx: X(i + 1), cy: Y(p), r: 4, fill: GOLD })));
      k.push(T(Math.min(X1 - 50, X(pts.length) + 6), Y(pts[pts.length - 1]) + (pts[pts.length - 1] > ex ? -10 : 22), fmt(+pts[pts.length - 1].toFixed(2)), { a: 'start', fill: GOLD, size: 15, f: MONO, w: 700 }));
    }
    svg.replaceChildren(...k);

    // Formula box
    const L = [];
    if (last) {
      const bd = bands().find(b => last.draw >= b.a && last.draw < b.b) || bands()[bands().length - 1];
      L.push([`Day ${n}: draw ${last.draw.toFixed(2)} is in ${fmt(bd.a)}–${fmt(bd.b)}`, GOLD]);
      if (kind === 'stall') {
        L.push(`demand ${last.demand}, rolls ${order}`,
          `sold = smaller of ${last.demand} and ${order} = ${last.sold}`,
          `leftover = ${order} − ${last.sold} = ${last.left}`,
          [`received = ${last.sold} × 5 + ${last.left} × 1 = ${last.recv}`, C.cyan],
          [`paid = ${order} × 2 = ${last.paid}`, C.cyan],
          [`profit = ${last.recv} − ${last.paid} = ${last.profit}`, C.green]);
      } else L.push([`repair cost = ${last.cost}`, last.cost ? C.pink : C.green]);
      const shown = days.slice(0, 6).map(val).join(' + ') + (n > 6 ? ' + …' : '');
      L.push(' ', [`Running average after ${n} day${n === 1 ? '' : 's'}:`, C.ink], [n <= 6 ? `${shown} = ${total()}` : `sum of ${n} days = ${total()}`, C.ink],
        [`${total()} ÷ ${n} ${runAvg() === +runAvg().toFixed(2) ? '=' : '≈'} ${fmt(+runAvg().toFixed(2))}`, GOLD]);
    } else L.push(['No days yet.', C.muted], 'Press "Step: one day".');
    L.push(' ');
    if (kind === 'stall') {
      const p = [dayOf(0.1, order).profit, dayOf(0.5, order).profit, dayOf(0.9, order).profit];
      L.push([`Exact average (four equal quarters):`, C.ink], [`(${p[0]} + ${p[1]} + ${p[1]} + ${p[2]}) ÷ 4 = ${fmt(ex)}`, C.green]);
    } else L.push([`Exact average (two equal halves):`, C.ink], [`(0 + 4) ÷ 2 = 2`, C.green]);
    fbox(box, L);
    note.textContent = n === 0 ? 'Band width shows chance. A random draw on the strip picks what happens that day.'
      : n < 20 ? 'A few days can be far from the exact average. Keep going and watch the gold line.'
      : `After ${n} days the estimate is ${fmt(+Math.abs(runAvg() - ex).toFixed(2))} away from the exact average.`;

    // Controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === kind ? 'go' : 'ghost'); });
    orderRow.style.display = kind === 'stall' ? '' : 'none';
    orderLabel.textContent = `Order: ${order} roll${order === 1 ? '' : 's'}`;
    seedLabel.textContent = `Seed ${seed}` + (seed === 1 ? ' (first 3 draws match video)' : '');
    counter.textContent = `Day ${n}`;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';

    // Guess the next day before it happens
    if (!playing && n < MAXDAYS) {
      const nd = nextDraw();
      guessRow.style.display = '';
      const opts = kind === 'blender' ? [[0, '0 coins'], [4, '4 coins']] : [[1, '1'], [3, '3'], [5, '5']];
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Next draw is ${nd.toFixed(2)}. Guess: ${kind === 'blender' ? 'repair cost' : 'how many buyers'}?`),
        ...opts.map(([v, l]) => btn(l, () => guess(v))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ kind, order, seed, n, avg: runAvg(), exact: ex, replayed });
  }

  // Actions
  function step(m) {
    for (let i = 0; i < m && days.length < MAXDAYS; i++) days.push(dayOf(takeDraw(), order));
    if (prevDraws && days.length >= Math.min(3, prevDraws.length) && days.slice(0, Math.min(3, prevDraws.length)).every((d, i) => d.draw === prevDraws[i])) replayed = true;
    if (days.length >= MAXDAYS) stop();
    if (m) msg = '';
    draw();
  }
  function guess(v) {
    const nd = nextDraw(), right = kind === 'blender' ? (nd < 0.5 ? 0 : 4) : demandOf(nd);
    if (v === right) { msg = `Yes! ${nd.toFixed(2)} is in that band.`; msgOk = true; step(1); msg = `Yes! ${nd.toFixed(2)} is in that band.`; draw(); }
    else { msg = `Not quite: look where ${nd.toFixed(2)} falls on the strip. Try again.`; msgOk = false; draw(); }
  }
  function restart() { stop(); days = []; gen = makeGen(seed); peek = null; msg = ''; draw(); }
  function replay() { if (days.length) prevDraws = days.map(d => d.draw); restart(); }
  function newSeed() { let ns = seed; while (ns === seed) ns = rnd(2, 999); seed = ns; prevDraws = null; restart(); }
  function setKind(k) { kind = k; prevDraws = null; restart(); }
  function setOrder(q) { q = Math.max(1, Math.min(5, q)); if (q === order) return; order = q; prevDraws = null; restart(); }
  function stop() { playing = false; if (timer) { clearInterval(timer); timer = null; } }
  function togglePlay() {
    if (playing) { stop(); draw(); return; }
    playing = true; acc = 0;
    timer = setInterval(() => { acc += speed / 10; const m = Math.floor(acc); if (m > 0) { acc -= m; step(m); } }, 100);
    draw();
  }

  gen = makeGen(seed);
  draw();
  return () => stop();
}
