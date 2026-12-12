// V54 Try it: the one-clerk desk (M M 1).
// The learner changes arrivals per hour, services per busy hour and the cost of waiting.
// Busy share, steady state, chances of each customer count, mean visit, mean wait, average queue
// and cost update live. A random simulation (Step / Play) builds the running average queue and
// compares it with the formula.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, challenges } = kit;
  const GOLD = C.amber, TEAL = '#2dd4bf', BLUE = C.cyan, RED = '#ff4d6d';
  const nf = (x, d = 2) => (Number.isFinite(x) ? (+x.toFixed(d)).toString() : '∞');

  const CASES = {
    desk: { lam: 6, mu: 8, cost: 4, one: 'customer', many: 'customers', worker: 'clerk', label: 'Desk (video)' },
    bike: { lam: 2, mu: 4, cost: 4, one: 'rider', many: 'riders', worker: 'mechanic', label: 'Bike shop (video)' },
  };
  let cs = 'desk', K = CASES.desk, lam = 6, mu = 8, cost = 4;
  let msg = '', msgOk = true, timer = null, speed = 3;

  // ---------- maths ----------
  const model = (l, m, c) => {
    const rho = l / m, steady = l < m;
    if (!steady) return { rho, steady };
    const visitH = 1 / (m - l), svcH = 1 / m, waitH = visitH - svcH, Lq = l * waitH;
    return { rho, steady, p0: 1 - rho, visitH, svcH, waitH, Lq, cost: Lq * c };
  };

  // ---------- simulation (random arrivals and services, event by event) ----------
  let sim;
  const expo = r => -Math.log(Math.max(Number.EPSILON, 1 - Math.random())) / r || 1e-9 / r;
  function simReset() { sim = { t: 0, n: 0, ev: 0, area: 0, busy: 0, served: 0, last: null, hist: [], stride: 1 }; }
  function simStep() {
    const rate = lam + (sim.n > 0 ? mu : 0);
    if (rate <= 0) { sim.last = { kind: 'none' }; return; }
    const dt = expo(rate), before = sim.n;
    sim.area += Math.max(0, sim.n - 1) * dt; if (sim.n > 0) sim.busy += dt;
    sim.t += dt; sim.ev++;
    const arrival = Math.random() < lam / rate;
    if (arrival) sim.n++; else { sim.n--; sim.served++; }
    sim.last = { kind: arrival ? 'arrival' : 'done', before, after: sim.n, dt };
    if (sim.ev % sim.stride === 0 && sim.t > 0) {
      sim.hist.push(sim.area / sim.t);
      if (sim.hist.length > 400) { sim.hist = sim.hist.filter((_, i) => i % 2 === 1); sim.stride *= 2; }
    }
  }
  simReset();

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 330', style: 'touch-action: manipulation' });
  const chart = s('svg', { viewBox: '0 0 700 220' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), simBox = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => setCase(k)); b.dataset.k = k; return b; });
  function stepper(label, color, get, set, lo, hi) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const minus = btn('−', () => { set(Math.max(lo, get() - 1)); changed(); }), plus = btn('+', () => { set(Math.min(hi, get() + 1)); changed(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, h('span', { style: { minWidth: '11rem', fontWeight: 600, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), val };
  }
  const stL = stepper('Arrivals per hour', BLUE, () => lam, v => { lam = v; }, 0, 12);
  const stM = stepper('Services per busy hour', TEAL, () => mu, v => { mu = v; }, 1, 12);
  const stC = stepper('Coins per person-hour waiting', GOLD, () => cost, v => { cost = v; }, 1, 10);
  const playBtn = btn('▶ Play', () => togglePlay());
  const speedIn = h('input', { type: 'range', min: 1, max: 10, value: speed, 'aria-label': 'speed', oninput: e => { speed = +e.target.value; } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: predict the wait at a one-clerk desk'),
    h('p', { class: 'sub' }, 'Change the two rates. Watch the busy share, the chances for each count, the wait and the cost. Then run random customers and compare.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg, stL.row, stM.row, stC.row, guessRow, guessFb),
        h('div', { class: 'sim-card' },
          pill('RANDOM CUSTOMERS', BLUE), chart,
          h('div', { class: 'sim-row' }, btn('Step: next event', () => { simStep(); draw(); }, 'go'), playBtn,
            btn('Reset', () => { stop(); simReset(); draw(); }), btn('New run', () => { stop(); simReset(); togglePlay(); })),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
          h('div', { style: { marginTop: '.8rem' } }, simBox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Make the clerk busy exactly half of the time.',
      check: st => st.lam > 0 && st.lam * 2 === st.mu,
      why: 'Yes! Busy share = arrival rate ÷ service rate, and that gives one half.' },
    { text: 'Set the arrivals equal to the service rate. What happens to the line?',
      check: st => st.lam === st.mu,
      why: 'Right: zero spare capacity, so there is no steady state. Press Play: the line keeps drifting up.' },
    { text: 'Keep 6 arrivals and 4 coins. Find the slowest service rate that keeps the waiting cost at or below 4 coins per hour.',
      check: st => st.lam === 6 && st.cost === 4 && st.ok && st.cur <= 4 && !(st.prevOk && st.prev <= 4),
      why: 'Well done! One service less per hour and the cost jumps above 4: waiting grows fast as the clerk gets busier.' },
    { text: 'Keep arrivals below services. Press Play and run at least 300 events. Is the running average close to the formula line?',
      check: st => st.ok && st.ev >= 300,
      why: 'One run wanders, but over a long time the average number waiting settles near the formula.' },
  ]);

  // ---------- actions ----------
  function changed() { stop(); simReset(); msg = ''; cs = ''; draw(); }
  function setCase(k) { K = CASES[k]; lam = K.lam; mu = K.mu; cost = K.cost; stop(); simReset(); msg = ''; cs = k; draw(); }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function togglePlay() {
    if (timer) return stop();
    playBtn.textContent = '❚❚ Pause';
    timer = setInterval(() => {
      const n = Math.max(1, Math.round(speed * speed / 4));
      for (let i = 0; i < n && sim.ev < 20000; i++) simStep();
      if (sim.ev >= 20000 || (sim.last && sim.last.kind === 'none')) stop();
      draw();
    }, 120);
  }
  function category(r) { return r < 1.75 ? 0 : r <= 2.25 ? 1 : 2; }
  function guess(g) {
    const a = model(lam, mu, cost), b = model(lam + 1, mu, cost);
    const r = b.waitH / a.waitH, right = category(r);
    const tail = `Mean wait goes from ${nf(a.waitH * 60)} to ${nf(b.waitH * 60)} min (${nf(r)} times). Press + to see it.`;
    msg = (g === right ? 'Yes! ' : 'Not quite. ') + tail; msgOk = g === right;
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F,
    'font-weight': o.w || 700, 'text-anchor': o.anchor || 'start', 'font-family': 'Consolas, monospace' }, txt);

  function drawDesk(M) {
    const k = [], VH = NARROW ? 360 : 330;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    // desk with clerk, line of customers (from the simulation)
    const deskX = VW - (NARROW ? 70 : 100), y0 = 58;
    k.push(T(10, 22, `Now: ${sim.n} at the desk`, { fill: C.muted, size: 13 }));
    k.push(s('rect', { x: deskX - 4, y: y0 - 30, width: NARROW ? 66 : 90, height: 60, rx: 10, fill: C.bg, stroke: TEAL, 'stroke-width': 2 }),
      T(deskX + (NARROW ? 29 : 41), y0 + 48, K.worker, { fill: TEAL, size: 12, anchor: 'middle' }));
    if (sim.n > 0) k.push(s('circle', { cx: deskX + (NARROW ? 29 : 41), cy: y0, r: 15, fill: TEAL }));
    const waiting = Math.max(0, sim.n - 1), gap = NARROW ? 30 : 36, show = Math.min(waiting, NARROW ? 8 : 14);
    for (let i = 0; i < show; i++) k.push(s('circle', { cx: deskX - 26 - i * gap, cy: y0, r: 13, fill: GOLD }));
    if (waiting > show) k.push(T(deskX - 26 - show * gap, y0 + 5, `+${waiting - show}`, { fill: GOLD, size: 15, anchor: 'middle' }));
    k.push(s('line', { x1: 10, x2: deskX - 10, y1: y0 + 24, y2: y0 + 24, stroke: C.line, 'stroke-width': 2 }));
    // busy share bar
    const by = 128, bw = VW - 20;
    k.push(T(10, by - 8, `Busy share: ${M.steady ? nf(M.rho * 100, 1) + '%' : 'full'}`, { fill: TEAL, size: 14 }));
    k.push(s('rect', { x: 10, y: by, width: bw, height: 18, rx: 9, fill: C.bg, stroke: C.line }));
    k.push(s('rect', { x: 10, y: by, width: bw * Math.min(1, M.rho), height: 18, rx: 9, fill: TEAL }));
    // chance of each count
    const cy0 = by + 56, nb = NARROW ? 6 : 8, cw = (VW - 20) / nb, chH = VH - cy0 - 34;
    k.push(T(10, cy0 - 8, M.steady ? 'Chance of each count at the desk' : 'No steady state: no lasting chances', { fill: M.steady ? C.ink : RED, size: 14 }));
    for (let n = 0; n < nb; n++) {
      const p = M.steady ? M.p0 * Math.pow(M.rho, n) : 0, x = 10 + n * cw, bh = M.steady && M.p0 > 0 ? Math.max(0, p) / M.p0 * (chH - 20) : 0;
      k.push(s('rect', { x: x + 4, y: cy0 + chH - bh, width: cw - 8, height: Math.max(1, bh), rx: 4, fill: n === 0 ? C.green : BLUE, 'fill-opacity': M.steady ? .85 : .2 }));
      if (M.steady) k.push(T(x + cw / 2, cy0 + chH - bh - 6, nf(p, NARROW ? 2 : 3), { fill: C.ink, size: 12, w: 400, anchor: 'middle' }));
      k.push(T(x + cw / 2, cy0 + chH + 18, String(n), { fill: C.muted, size: 13, anchor: 'middle' }));
    }
    svg.replaceChildren(...k);
  }

  function drawChart(M) {
    const W = VW, H = NARROW ? 240 : 220, L = 46, R = W - 12, top = 26, bot = H - 30, k = [];
    chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const hs = sim.hist, theo = M.steady ? M.Lq : null;
    let ymax = Math.max(1, ...(hs.length ? hs : [0]), theo ? theo * 1.6 : 0);
    ymax = Math.ceil(ymax);
    const Y = v => bot - (v / ymax) * (bot - top);
    k.push(T(L, 16, `Running average number waiting (${K.many})`, { fill: GOLD, size: 13 }));
    for (let g = 0; g <= 4; g++) {
      const v = ymax * g / 4;
      k.push(s('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: C.line }), T(L - 6, Y(v) + 5, nf(v, 1), { fill: C.muted, size: 12, w: 400, anchor: 'end' }));
    }
    if (theo !== null) k.push(s('line', { x1: L, x2: R, y1: Y(theo), y2: Y(theo), stroke: C.green, 'stroke-width': 2, 'stroke-dasharray': '8 6' }),
      T(R, Y(theo) - 6, `formula ${nf(theo)}`, { fill: C.green, size: 13, anchor: 'end' }));
    if (hs.length > 1) {
      const pts = hs.map((v, i) => `${L + (R - L) * i / (hs.length - 1)},${Y(Math.min(v, ymax))}`).join(' ');
      k.push(s('polyline', { points: pts, fill: 'none', stroke: GOLD, 'stroke-width': 2.5 }));
    }
    k.push(T((L + R) / 2, H - 8, `events: ${sim.ev}`, { fill: C.muted, size: 13, w: 400, anchor: 'middle' }));
    chart.replaceChildren(...k);
  }

  function draw() {
    const M = model(lam, mu, cost);
    drawDesk(M); drawChart(M);

    const lines = [[M.steady ? `Busy share = ${lam} ÷ ${mu} = ${nf(M.rho, 4)} (${nf(M.rho * 100, 2)}%)` : 'Busy share: 100% in the long run', TEAL]];
    if (!M.steady) {
      lines.push([`Spare capacity: ${mu} − ${lam} = ${mu - lam} per hour`, RED],
        [`Arrivals are not below services, so there is no steady state.`, RED],
        ['No long-run average wait. The line can grow and shrink, but has no lasting pattern.', RED]);
    } else {
      const p1 = M.p0 * M.rho;
      lines.push([`Spare capacity: ${mu} − ${lam} = ${mu - lam} per hour ✓`, C.green],
        `Empty desk: 1 − ${nf(M.rho, 4)} = ${nf(M.p0, 4)}`,
        `Chance of 1: ${nf(M.p0, 4)} × ${nf(M.rho, 4)} = ${nf(p1, 4)}`,
        ' ',
        [`Mean visit = 1 ÷ (${mu} − ${lam}) = ${nf(M.visitH, 4)} h = ${nf(M.visitH * 60)} min`, BLUE],
        [`Mean service = 60 ÷ ${mu} = ${nf(60 / mu)} min`, TEAL],
        [`Mean wait = ${nf(M.visitH * 60)} − ${nf(60 / mu)} = ${nf(M.waitH * 60)} min`, GOLD],
        `           = ${nf(M.waitH * 60)} ÷ 60 = ${nf(M.waitH, 4)} h`,
        [`Average waiting = ${lam} × ${nf(M.waitH, 4)} = ${nf(M.Lq, 4)} ${K.many}`, GOLD],
        [`Cost = ${nf(M.Lq, 4)} × ${cost} = ${nf(M.cost)} coins per hour`, C.amber]);
    }
    fbox(box, lines);
    note.textContent = M.steady
      ? `Each count's chance is ${nf(M.rho, 4)} times the one before. A common mistake: 1 ÷ ${mu} is only the service time, not the whole visit.`
      : 'We can use steady-state averages only when the arrival rate is strictly below the service rate.';

    // simulation box
    const sl = [];
    if (!sim.last) sl.push(['Press Step to see one random event.', C.muted]);
    else if (sim.last.kind === 'none') sl.push(['No arrivals at 0 per hour. Raise the arrivals.', C.muted]);
    else {
      const L0 = sim.last;
      sl.push([`Event ${sim.ev}: after ${nf(L0.dt * 60, 1)} min, ${L0.kind === 'arrival' ? 'an arrival' : 'a service ends'}`, L0.kind === 'arrival' ? BLUE : TEAL],
        `Count at the desk: ${L0.before} ${L0.kind === 'arrival' ? '+' : '−'} 1 = ${L0.after}`);
    }
    if (sim.t > 0) sl.push(`Clock: ${nf(sim.t * 60, 1)} min, served ${sim.served}`,
      [`Busy so far: ${nf(sim.busy / sim.t, 3)} (formula ${M.steady ? nf(M.rho, 3) : '1'})`, TEAL],
      [`Average waiting so far: ${nf(sim.area / sim.t, 2)} (formula ${M.steady ? nf(M.Lq, 2) : 'none'})`, GOLD]);
    fbox(simBox, sl);

    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    stL.val.textContent = lam; stM.val.textContent = mu; stC.val.textContent = cost;

    const canGuess = lam >= 1 && lam + 1 < mu;
    if (canGuess) {
      guessRow.style.display = '';
      if (guessRow.dataset.key !== `${lam}/${mu}`) guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Predict: with ${lam + 1} arrivals per hour instead of ${lam}, the mean wait will be…`),
        btn('less than double', () => guess(0)), btn('about double', () => guess(1)), btn('more than double', () => guess(2)));
      guessRow.dataset.key = `${lam}/${mu}`;
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    const prev = model(lam, mu - 1, cost);
    chal.update({ lam, mu, cost, ok: M.steady, cur: M.cost, prevOk: mu > 1 && prev.steady, prev: prev.cost, ev: sim.ev });
  }

  draw();
  return () => stop();
}
