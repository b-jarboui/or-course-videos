// V52 Try it: random arrivals and a queue model built from hourly rates.
// The learner sets the arrival rate, the average service time and the window length,
// steps through random events (blue dot moves on the count circles), and counts many
// random windows and gaps to check the exp rule and memorylessness.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const BLUE = '#60a5fa', GREEN = C.green, GOLD = '#ffd166', SOFT = '#b2bdd9', DARK = '#06202a';
  const D4 = x => String(Math.round(x * 10000) / 10000);
  const P4 = x => (Math.round(x * 10000) / 10000).toFixed(4);
  const PC = x => `${(x * 100).toFixed(2)}%`;
  const EQ = x => (Math.abs(x * 10000 - Math.round(x * 10000)) < 1e-6 ? '=' : '≈');   // '≈' when D4 rounds
  const WINS = [5, 10, 15, 20, 30, 60], SPEEDS = [1300, 850, 500, 280, 140], MAXE = 3000, HB = 11;
  const CASES = { desk: { lam: 6, m: 7.5, wi: 4, what: 'request', whats: 'requests' }, print: { lam: 4, m: 5, wi: 4, what: 'job', whats: 'jobs' } };

  let cs = 'desk', lam = 6, m = 7.5, wi = 4;
  let t = 0, n = 0, nextA = 0, nextF = Infinity, events = [], back = false, timer = null, speed = 2;
  let st = null, guessed = false, msg = '', msgOk = true;
  const mu = () => 60 / m;
  const W = () => WINS[wi];
  const gap = rate => -Math.log(1 - Math.random()) * 60 / rate;   // minutes
  const word = () => CASES[cs].what, words = () => CASES[cs].whats;

  function newRun() { stop(); t = 0; n = 0; back = false; events = []; nextA = gap(lam); nextF = Infinity; }
  function clearStats() { st = { win: 0, zero: 0, hist: new Array(HB).fill(0), gaps: 0, g5: 0, g10: 0 }; }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 420', style: 'touch-action: manipulation' });
  const hsvg = s('svg', { viewBox: '0 0 700 240' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), mbox = h('div');
  const counter = h('span', { class: 'sim-pill', style: { color: GOLD, borderColor: GOLD } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const stepBtn = btn('Step: next event ›', () => step(), 'go');
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()));
  const speedIn = h('input', { type: 'range', min: 1, max: 5, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(k === 'desk' ? 'Bike desk (video)' : 'Print shop (video)', () => setCase(k)); b.dataset.k = k; return b; });

  function stepper(label, onm, onp, color) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.4rem', textAlign: 'center', fontSize: '1rem' } });
    const mm = btn('−', onm), p = btn('+', onp);
    mm.style.minWidth = p.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, h('span', { style: { minWidth: '11rem', fontWeight: 600 } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, mm, val, p)), val };
  }
  const stL = stepper('Arrivals per hour', () => setLam(-1), () => setLam(1), BLUE);
  const stM = stepper('Average service (min)', () => setM(-0.5), () => setM(0.5), GREEN);
  const stW = stepper('Window length (min)', () => setW(-1), () => setW(1), GOLD);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: random arrivals and a queue'),
    h('p', { class: 'sub' }, 'Blue marks are arrivals, green marks are finished requests. Step through the events and watch the count change.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New run (random)', () => { newRun(); draw(); })),
          svg,
          h('div', { class: 'sim-row' }, counter),
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { newRun(); draw(); })),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
          stL.row, stM.row, stW.row),
        h('div', { class: 'sim-card' },
          pill('COUNT MANY RANDOM WINDOWS', C.amber),
          guessRow, guessFb,
          hsvg,
          h('div', { class: 'sim-row' },
            btn('Count 100 windows', () => countMany(100), 'go'), btn('Count 1000', () => countMany(1000)), btn('Clear', () => { clearStats(); draw(); }, 'ghost')),
          h('div', { style: { marginTop: '.8rem' } }, mbox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Make the mean gap between arrivals exactly 15 minutes.',
      check: x => x.lam === 4,
      why: 'Yes! 60 ÷ 4 = 15. Fewer arrivals per hour means longer gaps on average.' },
    { text: 'At 6 arrivals per hour, choose the window whose empty chance is about 60.65%.',
      check: x => x.lam === 6 && x.w === 5,
      why: 'Right! 6 × 5/60 = 0.5, and exp(−0.5) ≈ 0.6065, the quiet five minutes from the video.' },
    { text: 'Print shop: 4 jobs per hour, 5 minutes per job. Step until the count goes up and back to zero.',
      check: x => x.cs === 'print' && x.lam === 4 && x.m === 5 && x.back,
      why: 'Well done! The busy rate is 60 ÷ 5 = 12 per hour. Each job adds one and each finish takes one away.' },
    { text: 'Count at least 1000 windows and compare the empty percentage with the exp answer.',
      check: x => x.win >= 1000,
      why: 'Single windows vary, so the two percentages can differ a little, but over many windows they usually come close.' },
  ]);

  // ---------- actions ----------
  function changed() { newRun(); clearStats(); back = false; guessed = false; msg = ''; draw(); }
  function setCase(k) { cs = k; lam = CASES[k].lam; m = CASES[k].m; wi = CASES[k].wi; changed(); }
  function setLam(d) { lam = Math.max(1, Math.min(12, lam + d)); changed(); }
  function setM(d) { m = Math.max(2, Math.min(15, m + d)); changed(); }
  function setW(d) { wi = Math.max(0, Math.min(WINS.length - 1, wi + d)); changed(); }

  function step() {
    if (events.length >= MAXE) { stop(); return; }
    if (n > 0 && nextF < nextA) {
      t = nextF; n--; events.push({ t, type: 'f', n });
      nextF = n > 0 ? t + gap(mu()) : Infinity;
      if (n === 0) back = true;
    } else {
      t = nextA; n++; events.push({ t, type: 'a', n });
      nextA = t + gap(lam);
      if (n === 1) nextF = t + gap(mu());
    }
    draw();
  }
  function play() { timer = setInterval(step, SPEEDS[speed - 1]); playBtn.textContent = '❚❚ Pause'; }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }

  function countMany(k) {
    const w = W();
    for (let i = 0; i < k; i++) {
      let c = 0, x = gap(lam);
      while (x < w && c < 500) { c++; x += gap(lam); }
      st.win++; if (c === 0) st.zero++; st.hist[Math.min(HB - 1, c)]++;
      const g = gap(lam);
      st.gaps++; if (g > 5) { st.g5++; if (g > 10) st.g10++; }
    }
    draw();
  }

  const avgW = () => lam * W() / 60, pEmpty = () => Math.exp(-avgW());
  function guessOpts() {
    const right = Math.round(100 * pEmpty()), out = [right];
    for (const c of [0, 50, 25, 75, 10, 90]) { if (out.length === 3) break; if (out.every(o => Math.abs(o - c) >= 5)) out.push(c); }
    return { right, opts: out.sort((a, b) => a - b) };
  }
  function guess(v) {
    const { right } = guessOpts();
    if (v === right) { msg = `Yes! exp(−${D4(avgW())}) ≈ ${PC(pEmpty())}, about ${right} in 100. Now count windows and see.`; msgOk = true; guessed = true; }
    else if (v === 0) { msg = `Not 0: ${D4(avgW())} is only the average, so some windows still get no ${words()}. Try again.`; msgOk = false; }
    else { msg = `Not ${v}. Work out exp of minus the average for this window, then try again.`; msgOk = false; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = NARROW ? 440 : 420, FS = NARROW ? 1.12 : 1;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  hsvg.setAttribute('viewBox', `0 0 ${VW} 240`);
  const X0 = NARROW ? 16 : 40, X1 = VW - (NARROW ? 16 : 20), TY = 78;
  const SY = NARROW ? 196 : 190, SR = NARROW ? 18 : 22, SX0 = NARROW ? 28 : 64, SP = NARROW ? 62 : 102, KS = 6;
  const CY0 = NARROW ? 282 : 272, CY1 = VH - 34;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 15) * FS, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': 'Consolas, monospace' }, txt);
  const head = (x, y, dir, col) => s('polygon', { points: `${x},${y} ${x - dir * 10},${y - 5.5} ${x - dir * 10},${y + 5.5}`, fill: col });

  function draw() {
    const k = [], hs = Math.floor(t / 60) * 60, xm = mm => X0 + (mm - hs) / 60 * (X1 - X0);
    const inHour = events.filter(e => e.t >= hs && e.t < hs + 60);
    const w = W(), nw = 60 / w;

    // timeline of this hour
    k.push(T(X0, 22, `Hour ${hs / 60 + 1}, minute ${(t - hs).toFixed(1)}`, { anchor: 'start', size: 14, fill: SOFT }),
      s('line', { x1: X0, y1: TY, x2: X1, y2: TY, stroke: C.muted, 'stroke-width': 2 }),
      T(X0, TY + 40, '0', { size: 13, fill: C.muted, w: 400 }), T(X1, TY + 40, '60 min', { size: 13, fill: C.muted, w: 400, anchor: 'end' }));
    for (let j = 0; j < nw; j++) {
      const a = hs + j * w, b = a + w, started = t >= a;
      const c = inHour.filter(e => e.type === 'a' && e.t >= a && e.t < b).length;
      if (j > 0) k.push(s('line', { x1: xm(a), y1: TY - 36, x2: xm(a), y2: TY + 22, stroke: GOLD, 'stroke-opacity': .55, 'stroke-dasharray': '4 4' }));
      if (started) k.push(T((xm(a) + xm(b)) / 2, TY - 40, String(c), { fill: c === 0 && t >= b ? GOLD : BLUE, size: nw > 6 ? 13 : 16 }));
    }
    inHour.forEach(e => k.push(e.type === 'a'
      ? s('line', { x1: xm(e.t), y1: TY - 26, x2: xm(e.t), y2: TY, stroke: BLUE, 'stroke-width': 3.5, 'stroke-linecap': 'round' })
      : s('line', { x1: xm(e.t), y1: TY + 2, x2: xm(e.t), y2: TY + 20, stroke: GREEN, 'stroke-width': 3, 'stroke-linecap': 'round' })));
    k.push(s('line', { x1: xm(t), y1: TY - 34, x2: xm(t), y2: TY + 24, stroke: C.amber, 'stroke-width': 2.5 }));

    // count circles with rate arrows
    const ml = `${Math.round(mu() * 10) / 10}/h`, ll = `${lam}/h`;
    for (let i = 0; i < KS; i++) {
      const cx = SX0 + i * SP;
      if (i < KS - 1) {
        const a = cx + SR + 3, b = cx + SP - SR - 3;
        k.push(s('line', { x1: a, y1: SY - 9, x2: b - 8, y2: SY - 9, stroke: BLUE, 'stroke-width': 2.5 }), head(b, SY - 9, 1, BLUE),
          T((a + b) / 2, SY - 18, ll, { fill: BLUE, size: 13 }),
          s('line', { x1: b, y1: SY + 9, x2: a + 8, y2: SY + 9, stroke: GREEN, 'stroke-width': 2.5 }), head(a, SY + 9, -1, GREEN),
          T((a + b) / 2, SY + 30, ml, { fill: GREEN, size: 13 }));
      }
      const on = n === i;
      k.push(s('circle', { cx, cy: SY, r: SR, fill: on ? BLUE : C.bg, stroke: BLUE, 'stroke-width': on ? 4 : 2.5 }),
        T(cx, SY + 6 * FS, String(i), { fill: on ? DARK : C.ink, size: 17 }));
    }
    k.push(T(SX0 + (KS - 1) * SP + SR + 8, SY + 6, '…', { anchor: 'start', size: n >= KS ? 24 : 18, fill: n >= KS ? BLUE : C.muted }),
      T(X0, SY - 44, n >= KS ? `count now: ${n}` : 'count now (waiting + being served)', { anchor: 'start', size: 13, fill: SOFT, w: 600 }));

    // count over this hour
    const before = events.filter(e => e.t < hs), n0 = before.length ? before[before.length - 1].n : 0;
    const top = Math.max(3, n0, ...inHour.map(e => e.n)), ys = v => CY1 - v / top * (CY1 - CY0);
    k.push(T(X0, CY0 - 10, 'Count during this hour', { anchor: 'start', size: 13, fill: SOFT, w: 600 }),
      s('line', { x1: X0, y1: CY1, x2: X1, y2: CY1, stroke: C.muted, 'stroke-width': 1.5 }),
      T(X1, CY0 - 10, `top = ${top}`, { anchor: 'end', size: 13, fill: C.muted, w: 400 }));
    let d = `M${X0} ${ys(n0)}`, cur = n0;
    inHour.forEach(e => { d += ` H${xm(e.t)} V${ys(e.n)}`; cur = e.n; });
    d += ` H${xm(t)}`;
    k.push(s('path', { d, fill: 'none', stroke: BLUE, 'stroke-width': 3 }), s('circle', { cx: xm(t), cy: ys(cur), r: 6, fill: C.amber }));
    svg.replaceChildren(...k);

    // formula box
    const L = [];
    const last = events[events.length - 1];
    if (!last) L.push([`Start: count 0, the desk is empty.`, GOLD], 'Press "Step: next event".');
    else if (last.type === 'a') L.push([`Event ${events.length} at minute ${last.t.toFixed(1)}:`, GOLD], [`a ${word()} arrives: ${last.n - 1} + 1 = ${last.n}`, BLUE]);
    else L.push([`Event ${events.length} at minute ${last.t.toFixed(1)}:`, GOLD], [`the worker finishes: ${last.n + 1} − 1 = ${last.n}`, GREEN]);
    const a5 = lam * 5 / 60, q5 = Math.exp(-a5);
    L.push(' ',
      [`Right arrows: ${lam} per hour`, BLUE],
      [`Busy rate: 60 ÷ ${m} ${EQ(mu())} ${D4(mu())} per hour`, GREEN],
      [`Mean gap: 60 ÷ ${lam} ${EQ(60 / lam)} ${D4(60 / lam)} min`, C.ink],
      ' ',
      [`Window ${w} min: average = ${lam} × ${w}/60 ${EQ(avgW())} ${D4(avgW())}`, GOLD],
      [`Empty window: exp(−${D4(avgW())}) ≈ ${P4(pEmpty())} ≈ ${PC(pEmpty())}`, GOLD],
      ' ',
      [`Quiet 5 min: average = ${lam} × 5/60 ${EQ(a5)} ${D4(a5)}`, C.cyan],
      [`exp(−${D4(a5)}) ≈ ${P4(q5)} ≈ ${PC(q5)}`, C.cyan],
      [`After 5 quiet minutes, the next 5: still ${PC(q5)}`, C.cyan]);
    fbox(box, L);
    if (n === 0) note.textContent = `At 0 there is no ${word()} to finish, so there is no left arrow: the worker waits for an arrival.`;
    else if (lam >= mu()) note.textContent = `${words()[0].toUpperCase() + words().slice(1)} arrive at least as fast as the worker finishes, so the count tends to grow.`;
    else note.textContent = `Right arrow: one more ${word()}. Left arrow: one ${word()} finished. The count changes by one each time.`;

    // many windows
    drawHist();
    if (!st.win) fbox(mbox, [[`No windows counted yet.`, C.muted]]);
    else fbox(mbox, [
      [`Windows of ${w} min counted: ${st.win}`, C.ink],
      [`Empty: ${st.zero} of ${st.win} = ${PC(st.zero / st.win)}`, GOLD],
      [`  exp rule: ${PC(pEmpty())}`, GOLD],
      [`Gaps longer than 5 min: ${st.g5} of ${st.gaps} = ${PC(st.g5 / st.gaps)}`, C.cyan],
      [`  of those, also longer than 10 min: ${st.g10} of ${st.g5} = ${st.g5 ? PC(st.g10 / st.g5) : '–'}`, C.cyan],
      [`  exp rule for both: ${PC(q5)}`, C.cyan]]);

    // controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    counter.textContent = `EVENT ${events.length} · COUNT ${n}`;
    stepBtn.disabled = events.length >= MAXE;
    stL.val.textContent = lam; stM.val.textContent = m; stW.val.textContent = w;
    if (!guessed) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess first: in 100 windows of ${w} minutes, about how many get no ${words()}?`),
        ...guessOpts().opts.map(v => btn(String(v), () => guess(v))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ cs, lam, m, w, back, win: st.win });
  }

  function drawHist() {
    const k = [], H0 = 14, H1 = VW - 14, top = 30, bot = 190, bw = (H1 - H0) / HB, tot = Math.max(1, st.win);
    const mx = Math.max(.05, pEmpty(), ...st.hist.map(v => v / tot));
    k.push(T(H0, 18, `${words()[0].toUpperCase() + words().slice(1)} per window (share of windows)`, { anchor: 'start', size: 13, fill: SOFT, w: 600 }),
      s('line', { x1: H0, y1: bot, x2: H1, y2: bot, stroke: C.muted, 'stroke-width': 1.5 }));
    st.hist.forEach((v, i) => {
      const hh = v / tot / mx * (bot - top), x = H0 + i * bw;
      k.push(s('rect', { x: x + 3, y: bot - hh, width: Math.max(1, bw - 6), height: hh, rx: 3, fill: i === 0 ? GOLD : C.cyan, 'fill-opacity': .85 }),
        T(x + bw / 2, bot + 20 * FS, i === HB - 1 ? `${HB - 1}+` : String(i), { size: 13 }));
    });
    const ey = bot - pEmpty() / mx * (bot - top);
    if (ey >= top - 2) k.push(s('line', { x1: H0, y1: ey, x2: H0 + bw, y2: ey, stroke: '#ffffff', 'stroke-width': 2.5, 'stroke-dasharray': '5 4' }),
      T(H0 + bw + 6, ey + 5, `exp rule ${PC(pEmpty())}`, { anchor: 'start', size: 13, fill: C.ink, w: 600 }));
    hsvg.replaceChildren(...k);
  }

  newRun(); clearStats();
  draw();
  return () => stop();
}
