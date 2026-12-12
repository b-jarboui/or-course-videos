// V56 Try it: choose a model for the repair hall.
// Three models from the video: a space limit (M/M/1/2), fixed vs exponential repair times,
// and jobs that come from a fixed set of machines. The learner sets spaces, the repair pattern,
// the machines and the rates; throughput, visit and wait update live with the full calculation.
// A random run (Step / Play) of the chosen model builds the average wait and compares it with the formula.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, challenges } = kit;
  const GOLD = C.amber, TEAL = '#2dd4bf', BLUE = C.cyan, RED = '#ff4d6d', GREEN = C.green;
  const nf = (x, d = 2) => (Number.isFinite(x) ? (+x.toFixed(d)).toString() : '∞');
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const fr = (n, d) => { if (!d) return '—'; const g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : `${n}/${d}`; };

  let mode = 'limit', lam = 6, mu = 8, K = 2, pat = 'fixed', N = 4, f = 1.5, hosp = false;
  let msg = '', msgOk = true, timer = null, speed = 3;
  const unitWord = () => (hosp ? 'scanner' : 'machine');

  // ---------- maths ----------
  function limitModel() {
    const g = gcd(lam, mu), p = lam / g, q = mu / g;
    const nums = []; for (let n = 0; n <= K; n++) nums.push(Math.pow(p, n) * Math.pow(q, K - n));
    const sum = nums.reduce((a, b) => a + b, 0), full = nums[K], get = sum - full;
    const Lnum = nums.reduce((a, v, n) => a + n * v, 0);
    const thr = lam * get / sum, visitH = Lnum / (lam * get);
    return { p, q, nums, sum, full, get, Lnum, turned: full / sum, thr, L: Lnum / sum, visitH, waitH: visitH - 1 / mu, ok: true };
  }
  function spreadModel(which = pat, l = lam, m = mu) {
    const k = which === 'fixed' ? 1 : 2, ok = l < m, rho = l / m;
    if (!ok) return { k, ok, rho };
    const waitH = l * k / (2 * m * (m - l));
    return { k, ok, rho, idle: 1 - rho, waitH, thr: l, visitH: waitH + 1 / m, turned: 0 };
  }
  function machineModel() {
    const w = [1]; for (let n = 1; n <= N; n++) w.push(w[n - 1] * (N - n + 1) * f / mu);
    const sum = w.reduce((a, b) => a + b, 0), P = w.map(x => x / sum);
    const thr = mu * (1 - P[0]), L = P.reduce((a, x, n) => a + n * x, 0);
    const visitH = thr > 0 ? L / thr : 0;
    return { P, thr, L, visitH, waitH: visitH - 1 / mu, ok: true, turned: 0 };
  }
  const current = () => (mode === 'limit' ? limitModel() : mode === 'spread' ? spreadModel() : machineModel());

  // ---------- random run ----------
  let sim;
  const expo = r => -Math.log(Math.max(Number.EPSILON, 1 - Math.random())) / r || 1e-9 / r;
  const cap = () => (mode === 'limit' ? K : mode === 'machines' ? N : Infinity);
  const arrRate = n => (mode === 'machines' ? (N - n) * f : lam);
  const service = () => (mode === 'spread' && pat === 'fixed' ? 1 / mu : expo(mu));
  let downIds = [];
  function simReset(n0 = 0) {
    if (n0 === 0) downIds = [];
    sim = { t: 0, n: n0, q: [], next: Infinity, ev: 0, att: 0, turned: 0, done: 0, wsum: 0, started: 0, last: null, hist: [], stride: 1 };
    if (n0 > 0) { sim.next = service(); for (let i = 1; i < n0; i++) sim.q.push(0); }
  }
  function simStep() {
    const rate = arrRate(sim.n), tA = rate > 0 ? sim.t + expo(rate) : Infinity;
    if (tA === Infinity && sim.next === Infinity) { sim.last = { kind: 'none' }; return; }
    sim.ev++;
    if (tA < sim.next) {
      sim.t = tA; sim.att++;
      if (sim.n < cap()) {
        sim.n++;
        if (mode === 'machines') { const up = []; for (let i = 0; i < N; i++) if (!downIds.includes(i)) up.push(i); if (up.length) downIds.push(up[Math.floor(Math.random() * up.length)]); }
        if (sim.n === 1) { sim.next = sim.t + service(); sim.started++; } else sim.q.push(sim.t);
        sim.last = { kind: 'in', rate };
      } else { sim.turned++; sim.last = { kind: 'away', rate }; }
    } else {
      sim.t = sim.next; sim.done++; sim.n--;
      if (mode === 'machines') downIds.shift();
      let w = null;
      if (sim.n > 0) { const a = sim.q.shift(); w = sim.t - a; sim.wsum += w; sim.started++; sim.next = sim.t + service(); }
      else sim.next = Infinity;
      sim.last = { kind: 'done', w };
    }
    if (sim.ev % sim.stride === 0 && sim.started > 0) {
      sim.hist.push(sim.wsum / sim.started * 60);
      if (sim.hist.length > 400) { sim.hist = sim.hist.filter((_, i) => i % 2); sim.stride *= 2; }
    }
  }
  simReset();

  // sample repair times for the "exponential" picture (average stays 1/mu)
  let expSample = [];
  const newSample = () => { expSample = Array.from({ length: 14 }, () => expo(mu)); };
  newSample();

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 330', style: 'touch-action: manipulation' });
  const chart = s('svg', { viewBox: '0 0 700 220' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), simBox = h('div');
  const MODES = { limit: 'Space limit', spread: 'Repair spread', machines: 'Machines' };
  const modeBtns = Object.keys(MODES).map(k => { const b = btn(MODES[k], () => setMode(k)); b.dataset.k = k; return b; });
  function stepper(label, color, get, set, lo, hi, st = 1) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const lab = h('span', { style: { minWidth: '11rem', fontWeight: 600, color } }, label);
    const minus = btn('−', () => { set(Math.max(lo, get() - st)); changed(); }), plus = btn('+', () => { set(Math.min(hi, get() + st)); changed(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), val, lab };
  }
  const stL = stepper('Jobs arriving per hour', BLUE, () => lam, v => { lam = v; }, 1, 12);
  const stM = stepper('Repairs per busy hour', TEAL, () => mu, v => { mu = v; }, 1, 12);
  const stK = stepper('Spaces (bench + waiting)', GOLD, () => K, v => { K = v; }, 1, 6);
  const stN = stepper('Machines', GREEN, () => N, v => { N = v; }, 1, 6);
  const stF = stepper('Failures per running machine per hour', RED, () => f, v => { f = v; }, 0.5, 4, 0.5);
  const fixBtn = btn('Fixed repair times', () => { pat = 'fixed'; changed(); });
  const expBtn = btn('Exponential repair times', () => { pat = 'exp'; changed(); });
  const patRow = h('div', { class: 'sim-row' }, fixBtn, expBtn);
  const caseRow = h('div', { class: 'sim-row' },
    btn('Repair hall (video)', () => { hosp = false; lam = 6; mu = 8; K = 2; N = 4; f = 1.5; changed(); }),
    btn('Hospital scanners (video)', () => { hosp = true; N = 3; f = 2; mu = 4; mode = 'machines'; changed(); }));
  const playBtn = btn('▶ Play', () => togglePlay());
  const speedIn = h('input', { type: 'range', min: 1, max: 10, value: speed, 'aria-label': 'speed', oninput: e => { speed = +e.target.value; } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: choose a model for the repair hall'),
    h('p', { class: 'sub' }, 'Pick a model. Set a space limit, change the spread of repair times, or tap machines to break or repair them. Compare jobs per hour and the wait.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...modeBtns),
          svg, guessRow, guessFb, stL.row, stM.row, stK.row, patRow, stN.row, stF.row, caseRow),
        h('div', { class: 'sim-card' },
          pill('RANDOM JOBS', BLUE), chart,
          h('div', { class: 'sim-row' }, btn('Step: next event', () => { simStep(); draw(); }, 'go'), playBtn,
            btn('Reset', () => { stop(); simReset(mode === 'machines' ? sim.n : 0); draw(); }),
            btn('New run', () => { stop(); simReset(); newSample(); togglePlay(); })),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
          h('div', { style: { marginTop: '.8rem' } }, simBox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Space limit: keep 6 jobs and 8 repairs per hour. Change the spaces so that fewer than 1 in 10 jobs are turned away.',
      check: st => st.mode === 'limit' && st.lam === 6 && st.mu === 8 && st.turned < 0.1,
      why: 'Yes! Each extra space adds a picture with smaller weight, so the full hall gets a smaller share.' },
    { text: 'Repair spread: with fixed repairs and 6 jobs per hour, find the slowest repair rate that keeps the wait under 5 minutes.',
      check: st => st.mode === 'spread' && st.pat === 'fixed' && st.lam === 6 && st.ok && st.waitMin < 5 && !(st.prevOk && st.prevMin < 5),
      why: 'Well done! One repair less per hour and the wait is 5 minutes or more: less idle time means longer waits.' },
    { text: 'Machines: tap the lights until new repair jobs arrive at exactly 3 per hour.',
      check: st => st.mode === 'machines' && Math.abs(st.rateNow - 3) < 1e-9,
      why: 'Right! Count the running machines, then multiply by the failure rate of one machine.' },
    { text: 'In any model, press Play and run at least 500 events. Does the average wait settle near the formula?',
      check: st => st.ok && st.ev >= 500,
      why: 'One run wanders, but over many jobs the simulated wait comes close to the formula. Try a longer run to see it settle.' },
  ]);

  // ---------- actions ----------
  function changed() { stop(); simReset(); newSample(); msg = ''; draw(); }
  function setMode(k) {
    if (k !== 'machines' && hosp) { hosp = false; N = 4; f = 1.5; mu = 8; lam = 6; }
    mode = k; changed();
  }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function togglePlay() {
    if (timer) return stop();
    playBtn.textContent = '❚❚ Pause';
    timer = setInterval(() => {
      const n = Math.max(1, Math.round(speed * speed / 4));
      for (let i = 0; i < n && sim.ev < 20000; i++) simStep();
      if (sim.ev >= 20000) stop();
      draw();
    }, 120);
  }
  function tapMachine(i) {
    stop();
    const ids = downIds.includes(i) ? downIds.filter(x => x !== i) : [...downIds, i];
    simReset(ids.length); downIds = ids;
    msg = ''; draw();
  }
  function guess(g) {
    const a = spreadModel('fixed'), b = spreadModel('exp');
    msgOk = g === 'exp';
    msg = (msgOk ? 'Yes! ' : 'Not quite. ') + `Fixed: ${nf(a.waitH * 60)} min, exponential: ${nf(b.waitH * 60)} min. Same average repair, but long repairs make many jobs wait.`;
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F,
    'font-weight': o.w || 700, 'text-anchor': o.anchor || 'start', 'font-family': 'Consolas, monospace' }, txt);

  function drawLimit(M, k) {
    const VH = NARROW ? 330 : 300; svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    k.push(T(10, 22, `The hall: ${K} space${K > 1 ? 's' : ''}. Turned away so far: ${sim.turned}`, { fill: C.muted, size: 13 }));
    const bw = Math.min(70, (VW - 110) / K), y = 44, x0 = VW - 20 - K * bw;
    k.push(s('rect', { x: 14, y: y - 6, width: 34, height: 64, rx: 4, fill: 'none', stroke: BLUE, 'stroke-width': 2 }), T(31, y + 76, 'door', { fill: BLUE, size: 12, anchor: 'middle' }));
    for (let i = 0; i < K; i++) {
      const slot = K - 1 - i, x = x0 + i * bw, bench = slot === 0, filled = sim.n > slot;
      k.push(s('rect', { x: x + 4, y, width: bw - 8, height: 52, rx: 8, fill: filled ? (bench ? TEAL : GOLD) : C.bg, 'fill-opacity': filled ? .85 : 1, stroke: bench ? TEAL : GOLD, 'stroke-width': 2 }));
      k.push(T(x + bw / 2, y + 72, bench ? 'bench' : 'wait', { fill: bench ? TEAL : GOLD, size: 12, w: 400, anchor: 'middle' }));
    }
    if (sim.last && sim.last.kind === 'away') k.push(T(60, y + 32, '✕ turned away', { fill: RED, size: 14 }));
    // weight bars
    const gy = 150, gh = VH - gy - 40, cw = (VW - 20) / (K + 1), mx = Math.max(...M.nums);
    const wt = `Weights: ${M.nums.join(' + ')} = ${M.sum}`;
    k.push(T(10, gy - 12, wt.length * 8.5 * F < VW - 20 ? wt : `Total weight: ${M.sum}`, { size: 14 }));
    M.nums.forEach((v, n) => {
      const bh = (gh - 24) * v / mx, x = 10 + n * cw, full = n === K;
      k.push(s('rect', { x: x + 6, y: gy + gh - bh, width: cw - 12, height: Math.max(1, bh), rx: 5, fill: full ? C.pink : BLUE, 'fill-opacity': .85 }));
      const lab = String(v);
      if (lab.length * 8 * F < cw) k.push(T(x + cw / 2, gy + gh - bh - 6, lab, { fill: C.ink, size: 13, anchor: 'middle' }));
      k.push(T(x + cw / 2, gy + gh + 18, `${n} job${n === 1 ? '' : 's'}`, { fill: full ? C.pink : C.muted, size: 12, w: 400, anchor: 'middle' }));
    });
  }

  function drawSpread(M, k) {
    const VH = NARROW ? 340 : 310; svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const L0 = NARROW ? 122 : 120, R0 = VW - 12, span = 60, u = (R0 - L0) / span;
    k.push(T(10, 20, 'Repair times over one busy hour (minutes)', { fill: C.muted, size: 13 }));
    [['fixed', 'Fixed', 40], ['exp', 'Exponential', 92]].forEach(([key, lab, y]) => {
      const on = pat === key;
      if (on) k.push(s('rect', { x: 2, y: y - 8, width: VW - 4, height: 46, rx: 8, fill: TEAL, 'fill-opacity': .08, stroke: TEAL, 'stroke-opacity': .6 }));
      k.push(T(10, y + 20, lab, { fill: on ? TEAL : C.ink, size: 14 }));
      let x = 0, i = 0;
      while (x < span && i < 40) {
        const d = key === 'fixed' ? 60 / mu : expSample[i % expSample.length] * 60, w = Math.min(d, span - x);
        k.push(s('rect', { x: L0 + x * u + 1, y, width: Math.max(1, w * u - 2), height: 30, rx: 4, fill: TEAL, 'fill-opacity': on ? .9 : .35 }));
        x += d; i++;
      }
    });
    k.push(T(VW - 12, 150, `both average ${nf(60 / mu)} min`, { fill: C.muted, size: 13, anchor: 'end' }));
    // wait comparison
    const a = spreadModel('fixed'), b = spreadModel('exp'), gy = 186;
    k.push(T(10, gy - 8, 'Average wait before repair', { size: 14 }));
    const mxw = Math.max(1, a.ok ? b.waitH * 60 : 1), avail = VW - L0 - 90;
    [['Fixed', a, 'fixed'], ['Exponential', b, 'exp']].forEach(([lab, m, key], i) => {
      const y = gy + 8 + i * 48, on = pat === key;
      k.push(T(10, y + 22, lab, { fill: on ? GOLD : C.ink, size: 14 }));
      if (!m.ok) { k.push(T(L0, y + 22, 'no steady state', { fill: RED, size: 14 })); return; }
      const w = avail * (m.waitH * 60) / mxw;
      k.push(s('rect', { x: L0, y, width: Math.max(1, w), height: 32, rx: 6, fill: GOLD, 'fill-opacity': on ? .9 : .35 }),
        T(L0 + w + 8, y + 22, `${nf(m.waitH * 60)} min`, { fill: on ? GOLD : C.muted, size: 14 }));
    });
    k.push(T(10, VH - 10, `Waiting now in the random run: ${Math.max(0, sim.n - 1)}`, { fill: C.muted, size: 13 }));
  }

  function drawMachines(M, k) {
    const VH = NARROW ? 300 : 270; svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const down = sim.n, run = N - down, rate = run * f, w = unitWord();
    k.push(T(10, 22, `Tap a light to break or repair a ${w}`, { fill: C.muted, size: 13 }));
    const gx = (VW - 20) / N, r = Math.min(34, gx / 2 - 8), y = 80;
    for (let i = 0; i < N; i++) {
      const x = 10 + gx * i + gx / 2, isDown = downIds.includes(i);
      const g = s('g', { style: 'cursor:pointer' });
      if (!isDown) g.append(s('circle', { cx: x, cy: y, r: r + 8, fill: GREEN, 'fill-opacity': .18 }));
      g.append(s('circle', { cx: x, cy: y, r, fill: isDown ? '#2a3150' : GREEN, stroke: isDown ? C.muted : GREEN, 'stroke-width': 3 }),
        T(x, y + 6, isDown ? '✕' : '', { fill: C.pink, size: 18, anchor: 'middle' }),
        T(x, y + r + 24, isDown ? 'down' : 'running', { fill: isDown ? C.pink : GREEN, size: 12, w: 400, anchor: 'middle' }),
        s('circle', { cx: x, cy: y, r: r + 12, fill: '#000', 'fill-opacity': .001 }));
      g.addEventListener('click', () => tapMachine(i));
      k.push(g);
    }
    k.push(T(VW / 2, 176, `${run} running × ${f} = ${nf(rate)} jobs per hour`, { fill: BLUE, size: 16, anchor: 'middle' }));
    k.push(T(VW / 2, 206, down === 0 ? 'Bench idle' : `Bench: 1 in repair, ${down - 1} waiting`, { fill: down ? TEAL : C.muted, size: 14, anchor: 'middle' }));
    if (rate === 0) k.push(T(VW / 2, 236, 'All down: a repair must finish first.', { fill: RED, size: 14, anchor: 'middle' }));
  }

  function drawChart(M) {
    const W = VW, H = NARROW ? 240 : 220, L = 46, R = W - 12, top = 26, bot = H - 30, k = [];
    chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const th = M.ok ? Math.max(0, M.waitH * 60) : null;
    let ymax = Math.max(1, ...sim.hist, th !== null ? th * 1.5 : 0);
    ymax = Math.ceil(ymax / 5) * 5;
    const Y = v => bot - (Math.min(v, ymax) / ymax) * (bot - top);
    k.push(T(L, 16, 'Average wait so far (minutes)', { fill: GOLD, size: 13 }));
    for (let g = 0; g <= 4; g++) { const v = ymax * g / 4; k.push(s('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: C.line }), T(L - 6, Y(v) + 5, nf(v, 1), { fill: C.muted, size: 12, w: 400, anchor: 'end' })); }
    if (th !== null) k.push(s('line', { x1: L, x2: R, y1: Y(th), y2: Y(th), stroke: GREEN, 'stroke-width': 2, 'stroke-dasharray': '8 6' }), T(R, Y(th) - 6, `formula ${nf(th)}`, { fill: GREEN, size: 13, anchor: 'end' }));
    const hs = sim.hist;
    if (hs.length > 1) k.push(s('polyline', { points: hs.map((v, i) => `${L + (R - L) * i / (hs.length - 1)},${Y(v)}`).join(' '), fill: 'none', stroke: GOLD, 'stroke-width': 2.5 }));
    k.push(T((L + R) / 2, H - 8, `events: ${sim.ev}`, { fill: C.muted, size: 13, w: 400, anchor: 'middle' }));
    chart.replaceChildren(...k);
  }

  function draw() {
    const M = current(), svc = 60 / mu, k = [];
    if (mode === 'limit') drawLimit(M, k); else if (mode === 'spread') drawSpread(M, k); else drawMachines(M, k);
    svg.replaceChildren(...k);
    drawChart(M);

    const L = [];
    if (mode === 'limit') {
      const terms = M.nums.map((v, n) => `${n}×${v}`).join(' + ');
      L.push([`Model M/M/1/${K}: ${K} space${K > 1 ? 's' : ''} in all`, C.muted],
        `Each picture: × ${lam}/${mu}${M.q !== mu ? ` = ${M.p}/${M.q}` : ''} of the one before`,
        `Weights (in ${Math.pow(M.q, K)}ths): ${M.nums.join(', ')}, total ${M.sum}`,
        [`Full hall: ${M.full}/${M.sum} = ${nf(M.turned, 3)} of attempts turned away`, C.pink],
        `Get in: ${M.sum} − ${M.full} = ${M.get} of ${M.sum}`,
        [`Throughput: ${lam} × ${M.get}/${M.sum} = ${lam * M.get}/${M.sum} ≈ ${nf(M.thr)} per hour`, GREEN],
        `Average inside: (${terms}) ÷ ${M.sum} = ${M.Lnum}/${M.sum} ≈ ${nf(M.L)}`,
        [`Visit: ${M.Lnum} ÷ ${lam * M.get} h = ${fr(M.Lnum, lam * M.get)} h ≈ ${nf(M.visitH * 60)} min`, BLUE],
        [`Wait: ${nf(M.visitH * 60)} − ${nf(svc)} ≈ ${nf(M.waitH * 60)} min`, GOLD]);
    } else if (mode === 'spread') {
      L.push([`Room for every job. ${pat === 'fixed' ? 'Fixed' : 'Exponential'} repairs, average ${nf(svc)} min`, C.muted],
        M.ok ? `Busy share: ${lam} ÷ ${mu} = ${nf(M.rho, 4)}` : 'Busy share: 100% in the long run');
      if (!M.ok) L.push([`${lam} is not below ${mu}: no steady state`, RED]);
      else {
        const other = spreadModel(pat === 'fixed' ? 'exp' : 'fixed');
        L.push(`Idle share: 1 − ${nf(M.rho, 4)} = ${nf(M.idle, 4)}`,
          `Average square: ${M.k === 2 ? '2 × ' : ''}1/${mu} × 1/${mu} = ${M.k}/${mu * mu} h²`,
          `Wait = ${lam} × ${M.k}/${mu * mu} ÷ (2 × ${nf(M.idle, 4)})`,
          [`     = ${lam * M.k}/${mu * mu} ÷ ${nf(2 * M.idle, 4)} = ${nf(M.waitH, 4)} h = ${nf(M.waitH * 60)} min`, GOLD],
          [`Throughput: all ${lam} per hour get in and are repaired`, GREEN],
          [`Visit: ${nf(M.waitH * 60)} + ${nf(svc)} ≈ ${nf(M.visitH * 60)} min`, BLUE],
          [`The other pattern would wait ${nf(other.waitH * 60)} min`, C.muted]);
      }
    } else {
      const down = sim.n, run = N - down, w = unitWord();
      L.push([`Finite source: ${N} ${w}s, ${f} failures per running ${w} per hour`, C.muted],
        `Running now: ${N} − ${down} = ${run}`,
        [`New repair jobs now: ${run} × ${f} = ${nf(run * f)} per hour`, BLUE],
        ' ', ['Long run, averaged over all states:', C.muted],
        `Bench busy share: 1 − ${nf(M.P[0], 3)} = ${nf(1 - M.P[0], 3)}`,
        [`Throughput: ${mu} × ${nf(1 - M.P[0], 3)} = ${nf(M.thr)} per hour`, GREEN],
        `Average ${w}s down: ${nf(M.L)}`,
        [`Visit: ${nf(M.L)} ÷ ${nf(M.thr)} h ≈ ${nf(M.visitH * 60)} min`, BLUE],
        [`Wait: ${nf(M.visitH * 60)} − ${nf(svc)} ≈ ${nf(M.waitH * 60)} min`, GOLD]);
    }
    fbox(box, L);
    note.textContent = mode === 'limit' ? 'Common mistake: the jobs you count and the jobs you time must be the same group. Use the rate of jobs that get in.'
      : mode === 'spread' ? 'Same average repair time, different spread: an arrival is more likely to land during a long repair.'
      : 'The arrival rate follows the number still at work: count the running ones, multiply by one failure rate.';

    // random run box
    const sl = [], l = sim.last;
    if (!l) sl.push(['Press Step to see one random event.', C.muted]);
    else if (l.kind === 'none') sl.push(['Nothing can happen.', C.muted]);
    else if (l.kind === 'in') sl.push([`Event ${sim.ev}: a job gets in (now ${sim.n} inside)`, BLUE]);
    else if (l.kind === 'away') sl.push([`Event ${sim.ev}: hall full, a job is turned away`, RED]);
    else sl.push([`Event ${sim.ev}: a repair ends (now ${sim.n} inside)${l.w !== null ? `, next job waited ${nf(l.w * 60, 1)} min` : ''}`, TEAL]);
    if (sim.t > 0) {
      sl.push(`Clock: ${nf(sim.t * 60, 1)} min, repaired ${sim.done}`,
        [`Jobs per hour so far: ${nf(sim.done / sim.t)} (formula ${M.ok ? nf(M.thr) : '—'})`, GREEN]);
      if (mode === 'limit') sl.push([`Turned away: ${sim.turned} of ${sim.att} (formula ${nf(M.turned, 3)})`, C.pink]);
      if (sim.started) sl.push([`Average wait so far: ${nf(sim.wsum / sim.started * 60, 1)} min`, GOLD]);
    }
    fbox(simBox, sl);

    // controls
    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === mode ? 'go' : 'ghost'); });
    stL.row.style.display = mode === 'machines' ? 'none' : '';
    stK.row.style.display = mode === 'limit' ? '' : 'none';
    patRow.style.display = mode === 'spread' ? '' : 'none';
    stN.row.style.display = stF.row.style.display = mode === 'machines' ? '' : 'none';
    stN.lab.textContent = hosp ? 'Scanners' : 'Machines';
    stF.lab.textContent = `Failures per running ${unitWord()} per hour`;
    fixBtn.className = 'sim-btn ' + (pat === 'fixed' ? 'go' : 'ghost'); expBtn.className = 'sim-btn ' + (pat === 'exp' ? 'go' : 'ghost');
    stL.val.textContent = lam; stM.val.textContent = mu; stK.val.textContent = K; stN.val.textContent = N; stF.val.textContent = f;

    if (mode === 'spread' && lam < mu) {
      guessRow.style.display = '';
      if (!guessRow.children.length) guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Predict: same average repair time. Which pattern makes jobs wait longer?'),
        btn('Fixed', () => guess('fixed')), btn('Exponential', () => guess('exp')), btn('The same', () => guess('same')));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    const prevM = mu > 1 ? spreadModel(pat, lam, mu - 1) : { ok: false };
    chal.update({ mode, turned: M.turned, pat, lam, mu, ok: M.ok, waitMin: M.ok ? M.waitH * 60 : Infinity,
      prevOk: prevM.ok, prevMin: prevM.ok ? prevM.waitH * 60 : Infinity, rateNow: (N - sim.n) * f, ev: sim.ev });
  }

  draw();
  return () => stop();
}
