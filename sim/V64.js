// V64 Try it: pump uptime and planned replacement.
// The learner changes the two lifetimes, the service time, the two bills and the replacement age.
// The formula box shows availability and cost per elapsed hour for "wait for failure" and for
// "replace at age T". A run flips a coin for each new pump life and follows both plans side by side
// on the same lives, so the running cost per hour settles near the formula. Four self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', BLUE = '#60a5fa', ORANGE = '#fb923c';
  const CASES = {
    greenhouse: { label: 'Greenhouse pump (video)', thing: 'pump', a: 10, b: 26, d: 2, cf: 60, cp: 20, T: 12 },
    bakery: { label: 'Bakery oven (video)', thing: 'heating part', a: 18, b: 18, d: 2, cf: 60, cp: 20, T: 8 },
  };
  const MAXLIVES = 2000;
  let key = 'greenhouse', v = {}, sim, msg = '', msgOk = true, timer = null, speed = 4;
  const load0 = k => { key = k; const c = CASES[k]; v = { a: c.a, b: c.b, d: c.d, cf: c.cf, cp: c.cp, T: c.T }; };
  const newSim = () => { sim = { n: 0, lanes: [lane(), lane()] }; };
  const lane = () => ({ cyc: [], hours: 0, up: 0, coins: 0, hist: [] });
  load0('greenhouse'); newSim();

  // ---------- maths ----------
  const r2 = x => Math.round(x * 100) / 100;
  const pc1 = x => `${Math.round(x * 1000) / 10}%`;
  const div = (p, q) => (q > 0 ? p / q : 0);
  const tie = (x, y) => Math.abs(x - y) < 1e-9;
  // two-decimal number, or four decimals when rounding would hide a real difference
  const show2 = (x, y) => (r2(x) === r2(y) && !tie(x, y) ? x.toFixed(4) : fmt(r2(x)));
  const exact = (x, d) => Math.abs(x * 10 ** d - Math.round(x * 10 ** d)) < 1e-6;
  function life(L, T) { // one cycle under "replace at age T" (T = Infinity means wait)
    return L <= T ? { work: L, cost: v.cf, failed: true } : { work: T, cost: v.cp, failed: false };
  }
  function plan(T) {
    const c1 = life(v.a, T), c2 = life(v.b, T);
    const up = (c1.work + c2.work) / 2, cyc = (c1.work + c2.work + 2 * v.d) / 2, cost = (c1.cost + c2.cost) / 2;
    return { c1, c2, up, cyc, cost, avail: div(up, cyc), perH: div(cost, cyc) };
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 420', role: 'img', 'aria-label': 'Renewal cycles of two plans and running cost per hour' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => load(k)); b.dataset.k = k; return b; });
  const steppers = [];
  function stepper(name, col, field, step, min, max, fix) {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color: col } }, name);
    const val = h('span', { class: 'sim-pill', style: { color: col, borderColor: col, minWidth: '3.2rem', textAlign: 'center', fontSize: '1.05rem' } });
    const set = d => { v[field] = Math.max(min, Math.min(max, v[field] + d)); if (fix) fix(); edited(); };
    const minus = btn(`−${step}`, () => set(-step)), plus = btn(`+${step}`, () => set(step));
    for (const b of [minus, plus]) b.style.minWidth = '52px';
    steppers.push(() => { val.textContent = String(v[field]); });
    return h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus));
  }
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()), 'go');
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber, fontSize: '1rem' } });
  const speedIn = h('input', {
    type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 8rem', minWidth: 0, accentColor: C.cyan, height: '2rem', cursor: 'pointer' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } },
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: wait for failure or replace early?'),
    h('p', { class: 'sub' }, 'Each new life is short or long, each about half the time. Change the numbers, then run many lives and compare the two plans on the same lives.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('blue = working', BLUE), pill('amber = stopped', C.amber), pill('● fresh start', C.green), pill('gold = replacement age', GOLD)),
          h('div', { class: 'sim-row' }, btn('Next life', () => { stop(); stepLife(); draw(); }), playBtn,
            btn('+50 lives', () => { stop(); for (let i = 0; i < 50; i++) stepLife(); draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 650 } }, 'Speed'), speedIn),
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          stepper('Short life (hours)', BLUE, 'a', 1, 1, 60, () => { if (v.b < v.a) v.b = v.a; }),
          stepper('Long life (hours)', BLUE, 'b', 1, 1, 80, () => { if (v.a > v.b) v.a = v.b; }),
          stepper('Service time (hours)', C.amber, 'd', 1, 0, 12),
          stepper('Bill after failure', C.pink, 'cf', 5, 0, 200),
          stepper('Planned bill', GOLD, 'cp', 5, 0, 200),
          stepper('Replacement age (hours)', GOLD, 'T', 1, 1, 80),
          h('div', { class: 'sim-row' }, btn('New random case', random), btn('Clear the run', () => { stop(); newSim(); draw(); }), btn('Start again', () => load(key))))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const isVideo = st => { const c = CASES[st.key]; return st.a === c.a && st.b === c.b && st.d === c.d && st.cf === c.cf && st.cp === c.cp; };
  const chal = challenges(ch, [
    { text: 'Make the service time 0 hours. What share of the time is it working if we wait for failure?',
      check: st => st.d === 0,
      why: 'With no stopped hours, every hour on the clock is a working hour, so availability is 100%.' },
    { text: 'Run at least 50 lives. Keep running and watch both running lines move toward their dashed lines.',
      check: st => st.lives >= 50,
      why: 'Over many cycles, total bills ÷ total hours gets close to average bill ÷ average cycle.' },
    { text: 'Greenhouse pump, video numbers: find a replacement age that costs less per hour than waiting.',
      check: st => st.key === 'greenhouse' && isVideo(st) && st.ageH < st.waitH - 1e-9,
      why: 'The 20-coin bill can win when it does not come too often, so the bills are spread over enough hours.' },
    { text: 'Bakery oven, video numbers: keep 85% or more working time and still pay less per hour than waiting.',
      check: st => st.key === 'bakery' && isVideo(st) && st.ageA >= 0.85 - 1e-9 && st.ageH < st.waitH - 1e-9,
      why: 'A later change age (12 to 17 hours) cuts the stopped share, while the 20-coin bill still beats 60.' },
  ]);
  ch.addEventListener('click', () => draw());

  // ---------- actions ----------
  function load(k) { stop(); load0(k); newSim(); msg = ''; draw(); }
  function edited() { stop(); newSim(); msg = ''; draw(); }
  function random() {
    v.a = rnd(4, 20); v.b = v.a + rnd(4, 24); v.d = rnd(1, 4);
    v.cf = rnd(6, 16) * 5; v.cp = rnd(1, Math.max(1, v.cf / 5 - 2)) * 5; v.T = Math.max(1, rnd(v.a - 2, v.b - 1));
    edited();
  }
  function stepLife() {
    if (sim.n >= MAXLIVES) { stop(); return; }
    const L = Math.random() < 0.5 ? v.a : v.b;
    [Infinity, v.T].forEach((T, i) => {
      const ln = sim.lanes[i], c = life(L, T);
      ln.cyc.push({ ...c, L, start: ln.hours });
      if (ln.cyc.length > 400) ln.cyc.shift();
      ln.hours += c.work + v.d; ln.up += c.work; ln.coins += c.cost;
      ln.hist.push(div(ln.coins, ln.hours));
    });
    sim.n++;
  }
  function play() {
    if (sim.n >= MAXLIVES) { newSim(); draw(); }
    const per = speed <= 5 ? 1 : (speed - 5) * 3, ms = speed <= 5 ? 900 - speed * 150 : 110;
    timer = setInterval(() => { for (let i = 0; i < per; i++) stepLife(); draw(); }, ms);
    playBtn.textContent = '❚❚ Pause';
  }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function guess(g) {
    const W = plan(Infinity), A = plan(v.T), w = show2(W.perH, A.perH), a = show2(A.perH, W.perH);
    const truth = tie(W.perH, A.perH) ? 'same' : W.perH < A.perH ? 'wait' : 'age';
    if (g === truth) { msgOk = true; msg = `Yes! Waiting ${w} coins per hour, replacing at age ${v.T}: ${a}.`; }
    else { msgOk = false; msg = `Not quite: waiting costs ${w} coins per hour, replacing at age ${v.T} costs ${a}.`; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const X0 = 12, X1 = VW - 12, BH = 30;
  const laneY = [64, 172], chT = 282, chB = NARROW ? 440 : 410, VH = chB + 34;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'start', 'font-family': o.font || SANS,
  }, str);

  function draw() {
    const W = plan(Infinity), A = plan(v.T), k = [];
    const example = sim.n === 0;
    // window of hours shown for each lane
    const win = Math.max(NARROW ? 50 : 80, 3 * (v.b + v.d));
    const X = hh => X0 + hh / win * (X1 - X0);
    const lanes = [0, 1].map(i => {
      if (!example) return sim.lanes[i];
      const T0 = i ? v.T : Infinity, c1 = life(v.a, T0), c2 = life(v.b, T0);
      return { cyc: [{ ...c1, L: v.a, start: 0 }, { ...c2, L: v.b, start: c1.work + v.d }], hours: c1.work + c2.work + 2 * v.d };
    });
    const titles = NARROW
      ? [`Wait: ${fmt(r2(W.perH))} coins/h, ${pc1(W.avail)}`, `Age ${v.T}: ${fmt(r2(A.perH))} coins/h, ${pc1(A.avail)}`]
      : [`Wait for failure: ${fmt(r2(W.perH))} coins/h, ${pc1(W.avail)} working`,
        `Replace at age ${v.T}: ${fmt(r2(A.perH))} coins/h, ${pc1(A.avail)} working`];
    [0, 1].forEach(i => {
      const ln = lanes[i], y = laneY[i], end = ln.hours, from = Math.max(0, end - win);
      const col = i ? GOLD : C.cyan;
      k.push(T(X0, y - 36, titles[i], { size: 14, weight: 700, fill: col }));
      k.push(s('rect', { x: X0, y, width: X1 - X0, height: BH, rx: 6, fill: C.bg, stroke: C.line }));
      for (const c of ln.cyc) {
        const st = c.start - from, wEnd = st + c.work, dEnd = wEnd + v.d;
        if (dEnd < 0) continue;
        const cx = (a, b) => [X(Math.max(0, a)), Math.max(0, X(b) - X(Math.max(0, a)))];
        const [ux, uw] = cx(st, wEnd), [dx, dw] = cx(wEnd, dEnd);
        if (uw > 0) k.push(s('rect', { x: ux, y: y + 3, width: uw, height: BH - 6, rx: 4, fill: BLUE, 'fill-opacity': 0.85 }));
        if (dw > 0) k.push(s('rect', { x: dx, y: y + 3, width: dw, height: BH - 6, rx: 3, fill: C.amber, 'fill-opacity': 0.9 }));
        if (st >= 0) k.push(s('circle', { cx: X(st), cy: y + BH / 2, r: 6, fill: C.green, stroke: C.bg, 'stroke-width': 2 }));
        if (i === 1 && st + v.T >= 0 && v.T <= c.L + 1e-9) {
          const gx = X(st + v.T);
          k.push(s('line', { x1: gx, x2: gx, y1: y - 6, y2: y + BH + 6, stroke: GOLD, 'stroke-width': 3 }));
        }
        const cw = X(c.work + v.d) - X(0);
        if (wEnd >= 0 && cw > 34 * F) {
          const tx = X(wEnd), tc = c.failed ? C.pink : GOLD;
          k.push(s('rect', { x: tx - 17 * F, y: y - 24, width: 34 * F, height: 18, rx: 9, fill: C.bg, stroke: tc, 'stroke-width': 1.5 }),
            T(tx, y - 10, String(c.cost), { size: 12, weight: 700, fill: tc, anchor: 'middle', font: MONO }));
          if (uw > 28 * F) k.push(T(ux + uw / 2, y + BH / 2 + 5, String(c.work), { size: 13, weight: 700, fill: '#06202a', anchor: 'middle', font: MONO }));
        }
      }
      if (end - from >= 0) k.push(s('circle', { cx: X(end - from), cy: y + BH / 2, r: 6, fill: C.green, stroke: C.bg, 'stroke-width': 2 }));
      k.push(T(X1, y + BH + 18, example ? (v.a === v.b ? 'example: two lives' : 'example: one short and one long life') : `hour ${fmt(r2(end))}`, { size: 12, fill: C.muted, anchor: 'end', font: MONO }));
    });

    // running cost per hour chart
    const n = sim.n, hs = sim.lanes.map(l => l.hist);
    const all = [W.perH, A.perH, ...hs[0], ...hs[1]];
    let yMax = Math.max(...all) * 1.15, yMin = Math.min(...all) * 0.85;
    if (!(yMax > yMin)) { yMax = (yMax || 1) + 1; yMin = Math.max(0, yMin - 1); }
    const cX0 = NARROW ? 44 : 50, cX1 = VW - 14;
    const Yc = y => chB - (y - yMin) / (yMax - yMin) * (chB - chT);
    const maxN = Math.max(50, n), Xc = i => cX0 + i / maxN * (cX1 - cX0);
    k.push(T(X0, chT - 12, 'Running cost per hour (coins)', { size: 14, weight: 700 }));
    for (const t of [yMin, (yMin + yMax) / 2, yMax]) {
      k.push(s('line', { x1: cX0, x2: cX1, y1: Yc(t), y2: Yc(t), stroke: C.line }),
        T(cX0 - 6, Yc(t) + 4, fmt(r2(t)), { size: 11, fill: C.muted, anchor: 'end', font: MONO }));
    }
    [[W.perH, C.cyan], [A.perH, GOLD]].forEach(([val, col]) => k.push(s('line', { x1: cX0, x2: cX1, y1: Yc(val), y2: Yc(val), stroke: col, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'stroke-opacity': 0.8 })));
    hs.forEach((hh, i) => {
      if (!hh.length) return;
      const step = Math.max(1, Math.ceil(hh.length / 300));
      let d = '';
      for (let j = 0; j < hh.length; j += step) d += (d ? ' L' : 'M') + `${Xc(j + 1)},${Yc(hh[j])}`;
      d += ` L${Xc(hh.length)},${Yc(hh[hh.length - 1])}`;
      k.push(s('path', { d, fill: 'none', stroke: i ? GOLD : C.cyan, 'stroke-width': 2.5 }));
    });
    k.push(T(cX1, chB + 18, `${maxN} lives`, { size: 11, fill: C.muted, anchor: 'end', font: MONO }),
      T(cX0, chB + 18, 'dashed = formula', { size: 11, fill: C.muted, font: MONO }));
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const planLines = (P, name, col, T0) => {
      const out = [[name, col]];
      [[P.c1, v.a], [P.c2, v.b]].forEach(([c, L]) => {
        const how = T0 === Infinity ? `life ${L}` : c.failed ? `fails at ${L}` : `replaced at ${T0}`;
        out.push(`  ${how}: ${c.work}+${v.d} = ${c.work + v.d} h, ${c.cost} coins`);
      });
      out.push(`  working (${P.c1.work} + ${P.c2.work}) ÷ 2 = ${fmt(P.up)} h`,
        `  clock   (${P.c1.work + v.d} + ${P.c2.work + v.d}) ÷ 2 = ${fmt(P.cyc)} h`,
        `  bill    (${P.c1.cost} + ${P.c2.cost}) ÷ 2 = ${fmt(P.cost)} coins`,
        [`  available ${fmt(P.up)} ÷ ${fmt(P.cyc)} ${P.cyc ? (exact(P.avail, 3) ? '=' : '≈') + ' ' + pc1(P.avail) : '—'}`, col],
        [`  per hour  ${fmt(P.cost)} ÷ ${fmt(P.cyc)} ${P.cyc ? (exact(P.perH, 2) ? '=' : '≈') + ' ' + fmt(r2(P.perH)) : '—'} coins`, col]);
      return out;
    };
    const hidden = r2(W.perH) === r2(A.perH) && !tie(W.perH, A.perH);
    const L = [...planLines(W, 'Wait for failure', C.cyan, Infinity), ' ', ...planLines(A, `Replace at age ${v.T}`, GOLD, v.T), ' ',
      [tie(W.perH, A.perH) ? 'Same cost per hour.' : `Cheaper per hour: ${W.perH < A.perH ? 'waiting' : 'replacing at age ' + v.T}`
        + (hidden ? ` (${W.perH.toFixed(4)} vs ${A.perH.toFixed(4)})` : ''), C.green]];
    if (n) {
      const l0 = sim.lanes[0], l1 = sim.lanes[1];
      L.push(' ', [`Run of ${n} lives (bills ÷ hours):`, C.amber],
        [`  wait ${l0.coins} ÷ ${l0.hours} ≈ ${fmt(r2(div(l0.coins, l0.hours)))}`, C.amber],
        [`  age ${v.T}  ${l1.coins} ÷ ${l1.hours} ≈ ${fmt(r2(div(l1.coins, l1.hours)))}`, C.amber]);
    }
    fbox(box, L);
    const sa = v.a + v.d > 0 ? v.a / (v.a + v.d) : 0, sb = v.b + v.d > 0 ? v.b / (v.b + v.d) : 0;
    note.textContent = v.a === v.b
      ? `Every life is ${v.a} hours here, so each cycle looks the same.`
      : `Common mistake: averaging the two cycle percentages, (${pc1(sa)} + ${pc1(sb)}) ÷ 2 ≈ ${pc1((sa + sb) / 2)}. The long cycle covers more hours, so use ${fmt(W.up)} ÷ ${fmt(W.cyc)} ${exact(W.avail, 3) ? '=' : '≈'} ${pc1(W.avail)}.`;

    // ---------- controls ----------
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === key ? 'go' : 'ghost'); });
    steppers.forEach(f => f());
    counter.textContent = `LIVES: ${n}`;
    if (guessRow.dataset.age !== String(v.T)) {
      guessRow.dataset.age = String(v.T);
      guessRow.replaceChildren(
        h('span', { style: { fontWeight: 650 } }, 'Predict: which plan costs less per hour?'),
        btn('Wait for failure', () => guess('wait')), btn(`Replace at age ${v.T}`, () => guess('age')), btn('Same', () => guess('same')));
    }
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ key, ...v, lives: n, waitH: W.perH, ageH: A.perH, ageA: A.avail });
  }

  draw();
  return () => stop();
}
