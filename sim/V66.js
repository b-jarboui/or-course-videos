// V66 Try it: change lamps on failure, or all together?
// The learner sets the number of lamps, the chance a lamp lasts only one shift, the two costs and the
// date of the group change (gold line). The formula box counts the average separate changes at every
// line, including failures of fresh replacements, and compares coins per shift with "change on failure".
// "Next shift" and Play run random lamps: blue bars are first lamps, orange bars are replacements,
// and a chart shows the running cost per shift of both plans. Guess, random case, four challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', BLUE = '#60a5fa', ORANGE = '#fb923c';
  const CASES = {
    workshop: { label: 'Workshop lamps (video)', item: 'lamp', items: 'lamps', unit: 'shift', units: 'shifts', N: 10, p: 50, c: 3, G: 10, T: 3 },
    radios: { label: 'Hall radios (video)', item: 'battery', items: 'batteries', unit: 'work period', units: 'work periods', N: 6, p: 50, c: 2, G: 12, T: 2 },
  };
  const MAXSHIFTS = 3000;
  let key = 'workshop', W = CASES.workshop, v = {}, sim, msg = '', msgOk = true, timer = null, speed = 4;
  const load0 = k => { key = k; W = CASES[k]; v = { N: W.N, p: W.p, c: W.c, G: W.G, T: W.T }; };
  load0('workshop');

  // ---------- maths ----------
  const r2 = x => Math.round(x * 100) / 100;
  const ex = (x, d) => Math.abs(x * 10 ** d - Math.round(x * 10 ** d)) < 1e-6;
  const n2 = x => fmt(r2(x)), eq = x => (ex(x, 2) ? '=' : '≈');
  const x5 = x => String(Number(x.toFixed(5))), eq5 = x => (ex(x, 5) ? '=' : '≈'); // in-between counts, not rounded to 2
  const tie = (x, y) => Math.abs(x - y) < 1e-9;
  const show2 = (x, y) => (r2(x) === r2(y) && !tie(x, y) ? x.toFixed(4) : n2(x));
  function calc() {
    const p = v.p / 100, q = 1 - p, mean = p * 1 + q * 2;
    const failPer = v.N * v.c / mean;
    const m = [v.N], n = [0];
    for (let k = 1; k < v.T; k++) { n[k] = p * m[k - 1] + q * (k >= 2 ? m[k - 2] : 0); m[k] = n[k]; }
    const sep = n.slice(1).reduce((a, b) => a + b, 0);
    const total = sep * v.c + v.G, groupPer = total / v.T;
    return { p, q, mean, failPer, m, n, sep, total, groupPer };
  }

  // ---------- simulation ----------
  const life = () => (Math.random() * 100 < v.p ? 1 : 2);
  function newSim() {
    sim = { shifts: 0, gCoins: 0, fCoins: 0, gHist: [], fHist: [], round: null, fo: [], last: [] };
    for (let i = 0; i < v.N; i++) sim.fo.push(life());
    newRound();
  }
  function newRound() {
    sim.round = { now: 0, counts: [], segs: Array.from({ length: v.N }, () => [{ s: 0, e: life(), kind: 'orig' }]) };
  }
  function stepShift() {
    if (sim.shifts >= MAXSHIFTS) { stop(); return; }
    if (sim.round.now >= v.T) newRound();
    const R = sim.round, now = ++R.now;
    sim.shifts++;
    const failed = [];
    R.segs.forEach((sg, i) => {
      const cur = sg[sg.length - 1];
      if (cur.e === now) {
        failed.push(i);
        if (now < v.T) { sim.gCoins += v.c; sg.push({ s: now, e: now + life(), kind: 'new' }); }
      }
    });
    R.counts[now] = failed.length;
    if (now === v.T) sim.gCoins += v.G;
    sim.last = failed;
    // change-on-failure plan, same number of shifts
    sim.fo = sim.fo.map(e => { if (e === sim.shifts) { sim.fCoins += v.c; return sim.shifts + life(); } return e; });
    sim.gHist.push(sim.gCoins / sim.shifts); sim.fHist.push(sim.fCoins / sim.shifts);
  }
  newSim();

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 600', role: 'img', 'aria-label': 'Lamps, their lives before the group change, and running cost per shift' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => load(k)); b.dataset.k = k; return b; });
  const steppers = [];
  function stepper(nameFn, col, field, step, min, max, show = x => String(x)) {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color: col } });
    const val = h('span', { class: 'sim-pill', style: { color: col, borderColor: col, minWidth: '3.2rem', textAlign: 'center', fontSize: '1.05rem' } });
    const set = d => { v[field] = Math.max(min, Math.min(max, v[field] + d)); edited(); };
    const minus = btn(`−${step}`, () => set(-step)), plus = btn(`+${step}`, () => set(step));
    for (const b of [minus, plus]) b.style.minWidth = '52px';
    steppers.push(() => { lab.textContent = nameFn(); val.textContent = show(v[field]); });
    return h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus));
  }
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()), 'go');
  const stepBtn = btn('', () => { stop(); stepShift(); draw(); });
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber, fontSize: '1rem' } });
  const speedIn = h('input', {
    type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 8rem', minWidth: 0, accentColor: C.cyan, height: '2rem', cursor: 'pointer' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } },
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const sub = h('p', { class: 'sub' });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: change on failure or all together?'),
    sub,
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('blue = first', BLUE), pill('orange = replacement', ORANGE), pill('✕ failed', C.pink), pill('gold = group change', GOLD)),
          h('div', { class: 'sim-row' }, stepBtn, playBtn, counter),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 650 } }, 'Speed'), speedIn),
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          stepper(() => `Number of ${W.items}`, C.cyan, 'N', 1, 2, 12),
          stepper(() => `Chance a ${W.item} lasts only 1 ${W.unit}`, BLUE, 'p', 10, 0, 100, x => `${x}%`),
          stepper(() => 'Cost of one separate change', C.pink, 'c', 1, 0, 20),
          stepper(() => 'Cost of the group change', GOLD, 'G', 1, 0, 80),
          stepper(() => `Group change at end of ${W.unit}`, GOLD, 'T', 1, 1, 6),
          h('div', { class: 'sim-row' }, btn('New random case', random), btn('Clear the run', () => { stop(); newSim(); draw(); }), btn('Start again', () => load(key))))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const same = (st, f) => f.every(x => st[x] === CASES[st.key][x]);
  const chal = challenges(ch, [
    { text: 'Workshop: move the gold line to the end of shift 2. What does the group plan cost per shift?',
      check: st => st.key === 'workshop' && same(st, ['N', 'p', 'c', 'G']) && st.T === 2,
      why: 'We expect 5 separate changes at line 1 on average: 5 × 3 + 10 = 25 coins, and 25 ÷ 2 = 12.5 coins per shift.' },
    { text: 'Run at least 30 shifts. Do both running lines settle near their dashed lines?',
      check: st => st.shifts >= 30,
      why: 'Single rounds vary, but over many rounds the cost per shift settles near the average we worked out.' },
    { text: 'Hall radios, video numbers: lower only the group cost until the group change every two work periods beats 8 coins.',
      check: st => st.key === 'radios' && same(st, ['N', 'p', 'c', 'T']) && st.groupPer < st.failPer - 1e-9,
      why: 'At 9 coins or less, 6 + 9 = 15 and 15 ÷ 2 = 7.5, which is below 8 coins per work period.' },
    { text: 'Workshop: make every lamp last two shifts (chance 0%). Then find the cheapest group date.',
      check: st => st.key === 'workshop' && same(st, ['N', 'c', 'G']) && st.p === 0 && st.T === 2,
      why: 'No lamp fails at line 1, so a group change at line 2 costs only 10 ÷ 2 = 5 coins per shift.' },
  ]);
  ch.addEventListener('click', () => draw());

  // ---------- actions ----------
  function load(k) { stop(); load0(k); newSim(); msg = ''; draw(); }
  function edited() { stop(); newSim(); msg = ''; draw(); }
  function random() {
    v.N = rnd(4, 12); v.p = rnd(2, 8) * 10; v.c = rnd(1, 6); v.G = rnd(Math.ceil(v.N / 2), v.N * v.c); v.T = rnd(2, 5);
    edited();
  }
  function play() {
    if (sim.shifts >= MAXSHIFTS) newSim();
    const per = speed <= 5 ? 1 : (speed - 5) * 3, ms = speed <= 5 ? 900 - speed * 150 : 110;
    timer = setInterval(() => { for (let i = 0; i < per; i++) stepShift(); draw(); }, ms);
    playBtn.textContent = '❚❚ Pause';
  }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function guess(g) {
    const c = calc(), truth = tie(c.failPer, c.groupPer) ? 'same' : c.failPer < c.groupPer ? 'fail' : 'group';
    const txt = `on failure ${show2(c.failPer, c.groupPer)}, group at ${v.T}: ${show2(c.groupPer, c.failPer)} coins per ${W.unit}`;
    if (g === truth) { msgOk = true; msg = `Yes! ${txt}.`; }
    else { msgOk = false; msg = `Not quite: ${txt}.`; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const GX0 = NARROW ? 50 : 70, GX1 = VW - 34;
  const T_ = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || SANS,
  }, str);

  function draw() {
    const c = calc(), R = sim.round, k = [];
    const N = v.N, RH = NARROW ? 20 : 19;
    const lampY = 40, gTop = 100, gBot = gTop + N * RH, labY = gBot + 22;
    const chT = labY + 64, chB = chT + (NARROW ? 150 : 130), VH = chB + 48;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const X = t => GX0 + t / v.T * (GX1 - GX0);

    // lamps row
    const sp = (GX1 - GX0) / N, br = Math.min(13, sp / 3);
    const lastSet = new Set(sim.last);
    // phone: shorter words so the line fits inside the picture
    k.push(T_(NARROW ? 10 : GX0, 19, R.now === 0 ? `All ${N} ${W.items} fresh` : `Line ${R.now}: ${sim.last.length} failed (dark)${R.now === v.T ? (NARROW ? ', all changed' : ', all changed together') : (NARROW ? ', changed' : ', changed before the next ' + W.unit)}`,
      { size: 13, weight: 700, anchor: 'start', fill: R.now === v.T ? GOLD : C.ink }));
    for (let i = 0; i < N; i++) {
      const x = GX0 + (i + 0.5) * sp, off = lastSet.has(i) && R.now > 0;
      if (!off) k.push(s('circle', { cx: x, cy: lampY + 6, r: br * 1.8, fill: GOLD, 'fill-opacity': 0.18 }));
      k.push(s('circle', { cx: x, cy: lampY + 6, r: br, fill: off ? '#2a3150' : GOLD, stroke: off ? C.pink : GOLD, 'stroke-width': 2 }),
        s('rect', { x: x - br * 0.5, y: lampY + 6 + br * 0.8, width: br, height: br * 0.7, fill: C.muted }));
      if (off) k.push(T_(x, lampY + 11, '✕', { size: 13, weight: 700, fill: C.pink }));
    }

    // grid of lives in this round
    for (let t = 0; t <= v.T; t++) {
      const gold = t === v.T;
      k.push(s('line', { x1: X(t), x2: X(t), y1: gTop - 10, y2: gBot + 4, stroke: gold ? GOLD : C.line, 'stroke-width': gold ? 4 : 1.5, 'stroke-dasharray': gold || t === 0 ? null : '4 4' }));
      if (t > 0) k.push(T_((X(t - 1) + X(t)) / 2, gTop - 14, (NARROW && (v.T > 3 || W.unit.length > 5)) || v.T > 4 ? `${t}` : `${W.unit} ${t}`, { size: 12, fill: C.muted, font: MONO }));
    }
    R.segs.forEach((sg, i) => {
      const y = gTop + i * RH;
      for (const g of sg) {
        if (g.s >= R.now) continue;
        const e = Math.min(g.e, R.now, v.T), col = g.kind === 'orig' ? BLUE : ORANGE;
        k.push(s('rect', { x: X(g.s) + 2, y: y + 3, width: Math.max(2, X(e) - X(g.s) - 4), height: RH - 6, rx: 4, fill: col, 'fill-opacity': 0.88 }));
        if (g.e <= R.now && g.e <= v.T) k.push(T_(X(g.e), y + RH - 5, '✕', { size: 13, weight: 700, fill: g.e === v.T ? GOLD : C.pink }));
      }
    });
    // average and actual counts at each line
    k.push(T_(GX0 - 6, labY, NARROW ? 'avg' : 'average', { size: 12, fill: C.amber, anchor: 'end', font: MONO }),
      T_(GX0 - 6, labY + 18, NARROW ? 'now' : 'this run', { size: 12, fill: C.cyan, anchor: 'end', font: MONO }));
    for (let t = 1; t <= v.T; t++) {
      const gold = t === v.T;
      k.push(T_(X(t), labY, gold ? 'group' : (ex(c.n[t], 2) ? '' : '≈') + n2(c.n[t]), { size: 13, weight: 700, fill: gold ? GOLD : C.amber, font: MONO }));
      if (R.now >= t) k.push(T_(X(t), labY + 18, gold ? `all ${N}` : String(R.counts[t]), { size: 13, weight: 700, fill: gold ? GOLD : C.cyan, font: MONO }));
    }

    // running cost per shift chart
    const n = sim.shifts, hs = [sim.fHist, sim.gHist];
    const all = [c.failPer, c.groupPer, ...hs[0], ...hs[1]];
    let yMax = Math.max(...all) * 1.12, yMin = Math.min(...all) * 0.85;
    if (!(yMax > yMin)) { yMax = (yMax || 1) + 1; yMin = Math.max(0, yMin - 1); }
    const cX0 = NARROW ? 64 : 70, cX1 = VW - 14;
    const Yc = y => chB - (y - yMin) / (yMax - yMin) * (chB - chT);
    const maxN = Math.max(30, n), Xc = i => cX0 + i / maxN * (cX1 - cX0);
    k.push(T_(10, chT - 12, `Running cost per ${W.unit} (coins)`, { size: 14, weight: 700, anchor: 'start' }));
    for (const t of [yMin, (yMin + yMax) / 2, yMax]) {
      k.push(s('line', { x1: cX0, x2: cX1, y1: Yc(t), y2: Yc(t), stroke: C.line }),
        T_(cX0 - 6, Yc(t) + 4, n2(t), { size: 12, fill: C.muted, anchor: 'end', font: MONO }));
    }
    [[c.failPer, C.pink], [c.groupPer, GOLD]].forEach(([val, col]) =>
      k.push(s('line', { x1: cX0, x2: cX1, y1: Yc(val), y2: Yc(val), stroke: col, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'stroke-opacity': 0.8 })));
    hs.forEach((hh, i) => {
      if (!hh.length) return;
      const step = Math.max(1, Math.ceil(hh.length / 300));
      let d = '';
      for (let j = 0; j < hh.length; j += step) d += (d ? ' L' : 'M') + `${Xc(j + 1)},${Yc(hh[j])}`;
      d += ` L${Xc(hh.length)},${Yc(hh[hh.length - 1])}`;
      k.push(s('path', { d, fill: 'none', stroke: i ? GOLD : C.pink, 'stroke-width': 2.5 }));
    });
    k.push(T_(cX1, chB + 18, `${maxN} ${W.units}`, { size: 12, fill: C.muted, anchor: 'end', font: MONO }),
      T_(cX0, chB + 36, 'pink = on failure, gold = group', { size: 12, fill: C.muted, anchor: 'start', font: MONO }));
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const P = fmt(c.p), Q = fmt(r2(c.q)), L = [];
    L.push(['Change on failure', C.pink],
      v.p === 50 ? '  average life = (1 + 2) ÷ 2 = 1.5' : `  average life = ${P}×1 + ${Q}×2 = ${n2(c.mean)}`,
      `  ${N} × ${v.c} = ${N * v.c} coins per average life`,
      [`  ${N * v.c} ÷ ${n2(c.mean)} ${eq(c.failPer)} ${show2(c.failPer, c.groupPer)} per ${W.unit}`, C.pink], ' ',
      [`Group change at end of ${W.unit} ${v.T}`, GOLD]);
    for (let t = 1; t < v.T; t++) {
      if (t === 1) L.push(`  line 1: ${N} × ${P} = ${x5(c.n[1])} changes`);
      else {
        const a = c.q * c.m[t - 2], b = c.p * c.m[t - 1];
        L.push(`  line ${t}: ${t === 2 ? 'first' : 'from line ' + (t - 2)} ${x5(c.m[t - 2])} × ${Q} ${eq5(a)} ${x5(a)}`,
          `          new from line ${t - 1}: ${x5(c.m[t - 1])} × ${P} ${eq5(b)} ${x5(b)}`,
          `          ${x5(a)} + ${x5(b)} ${eq5(c.n[t])} ${x5(c.n[t])} changes`);
      }
    }
    L.push(`  line ${v.T}: group change covers all`);
    if (v.T > 1) L.push(`  separate: ${x5(c.sep)} × ${v.c} ${eq5(c.sep * v.c)} ${x5(c.sep * v.c)} coins`);
    L.push(`  total: ${x5(c.sep * v.c)} + ${v.G} ${eq5(c.total)} ${x5(c.total)} coins`,
      [`  ${x5(c.total)} ÷ ${v.T} ${eq(c.groupPer)} ${show2(c.groupPer, c.failPer)} per ${W.unit}`, GOLD], ' ');
    L.push([tie(c.failPer, c.groupPer) ? 'Both plans cost the same.' : `Cheaper: ${c.failPer < c.groupPer ? 'change on failure' : 'group change'}`, C.green]);
    if (n) L.push(' ', [`Run of ${n} ${W.units}:`, C.amber],
      [`  on failure ${sim.fCoins} ÷ ${n} ≈ ${n2(sim.fCoins / n)}`, C.amber],
      [`  group      ${sim.gCoins} ÷ ${n} ≈ ${n2(sim.gCoins / n)}`, C.amber]);
    fbox(box, L);
    note.textContent = v.T === 1 && c.groupPer < c.failPer - 1e-9
      ? `Cheaper than changing on failure here, but it means throwing away every working ${W.item} each ${W.unit}. The video's plan keeps ${W.items} longer.`
      : v.T >= 3
      ? `Common mistake: forgetting the orange bars. A fresh ${W.item} can fail again before the gold line, and that change is paid too.`
      : `A ${W.item} that fails exactly at the gold line costs nothing extra: the group change covers it.`;

    // ---------- controls ----------
    sub.textContent = `A fresh ${W.item} lasts 1 or 2 ${W.units}. Failed ${W.items} are changed before the next ${W.unit}. Move the gold line and compare the cost per ${W.unit}. Average counts can be fractional; real failures are always whole.`;
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === key ? 'go' : 'ghost'); });
    steppers.forEach(f => f());
    stepBtn.textContent = n >= MAXSHIFTS ? 'Run complete' : `Next ${W.unit}`;
    stepBtn.disabled = n >= MAXSHIFTS;
    counter.textContent = `${W.units.toUpperCase()}: ${n}`;
    if (guessRow.dataset.k !== `${key}-${v.N}-${v.p}-${v.c}-${v.G}-${v.T}`) guessRow.dataset.k = `${key}-${v.N}-${v.p}-${v.c}-${v.G}-${v.T}`, guessRow.replaceChildren(
      h('span', { style: { fontWeight: 650 } }, `Predict: which plan costs less per ${W.unit}?`),
      btn('Change on failure', () => guess('fail')), btn(`Group at ${v.T}`, () => guess('group')), btn('Same', () => guess('same')));
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ key, ...v, shifts: n, failPer: c.failPer, groupPer: c.groupPer });
  }

  draw();
  return () => stop();
}
