// V55 Try it: does a second clerk pay?
// The learner changes arrivals, the service rate, the cost of one waiting hour and the second
// clerk's wage. The state circles, the 20-15-9 piece bar, the delay chance, the waits and the two
// hourly cost bars update live (cost bars stay hidden until the learner predicts the answer).
// A random run sends the SAME customers through one clerk and two clerks, one customer per step.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, challenges } = kit;
  const GOLD = C.amber, TEAL = '#2dd4bf', BLUE = C.cyan, RED = '#ff4d6d', VIO = C.violet;
  const nf = (x, d = 2) => (Number.isFinite(x) ? (+x.toFixed(d)).toString() : '∞');
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const fr = (n, d) => { if (!d) return '—'; const g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : `${n}/${d}`; };

  const CASES = {
    desk: { lam: 6, mu: 8, cost: 4, wage: 8, one: 'customer', worker: 'clerk', workers: 'clerks', label: 'Desk (video)' },
    bike: { lam: 6, mu: 8, cost: 3, wage: 8, one: 'renter', worker: 'attendant', workers: 'attendants', label: 'Bike counter (video)' },
  };
  let cs = 'desk', K = CASES.desk, lam = 6, mu = 8, cost = 4, wage = 8;
  let guessed = false, msg = '', msgOk = true, timer = null, speed = 3;

  // ---------- maths (exact fractions from whole-number rates) ----------
  function model() {
    const M = { lam, mu, ok1: lam < mu, ok2: lam < 2 * mu, two: 2 * mu - lam };
    if (M.ok1) {
      M.wait1H = lam / (mu * (mu - lam));                 // 1/(mu-lam) - 1/mu
      M.hours1 = [lam * lam, mu * (mu - lam)];            // waiting hours per hour (fraction)
      M.cost1 = lam * M.wait1H * cost;
    }
    if (M.ok2) {
      let p0 = mu * M.two, p1 = lam * M.two, pg = lam * lam;
      const g = gcd(gcd(p0, p1), pg); p0 /= g; p1 /= g; pg /= g;
      Object.assign(M, { p0, p1, pg, tot: p0 + p1 + pg });
      M.delay = pg / M.tot;
      M.waitIfH = 1 / M.two;                              // wait of those who must wait
      M.wait2H = M.delay * M.waitIfH;                     // pg / (tot * two)
      M.hours2 = [lam * pg, M.tot * M.two];
      M.wcost2 = lam * M.wait2H * cost;
      M.cost2 = M.wcost2 + wage;
    }
    return M;
  }

  // ---------- random run: same customers, one desk with 1 clerk and one with 2 ----------
  let sim;
  const expo = r => -Math.log(Math.max(Number.EPSILON, 1 - Math.random())) / r || 1e-9 / r;
  function simReset() { sim = { n: 0, clock: 0, w1: 0, f2: [0, 0], free1: 0, sum1: 0, sum2: 0, last: null, h1: [], h2: [], stride: 1 }; }
  function simStep() {
    if (lam <= 0) return;
    const gap = expo(lam), sv = expo(mu);
    sim.clock += gap;
    const a = sim.clock;
    const st1 = Math.max(a, sim.free1), w1 = st1 - a; sim.free1 = st1 + sv;
    const kf = sim.f2[0] <= sim.f2[1] ? 0 : 1, st2 = Math.max(a, sim.f2[kf]), w2 = st2 - a; sim.f2[kf] = st2 + sv;
    sim.n++; sim.sum1 += w1; sim.sum2 += w2;
    sim.last = { a, sv, w1, w2 };
    if (sim.n % sim.stride === 0) {
      sim.h1.push(sim.sum1 / sim.n * 60); sim.h2.push(sim.sum2 / sim.n * 60);
      if (sim.h1.length > 400) { sim.h1 = sim.h1.filter((_, i) => i % 2); sim.h2 = sim.h2.filter((_, i) => i % 2); sim.stride *= 2; }
    }
  }
  simReset();

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 400', style: 'touch-action: manipulation' });
  const chart = s('svg', { viewBox: '0 0 700 220' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), simBox = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => setCase(k)); b.dataset.k = k; return b; });
  function stepper(label, color, get, set, lo, hi) {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const minus = btn('−', () => { set(Math.max(lo, get() - 1)); changed(); }), plus = btn('+', () => { set(Math.min(hi, get() + 1)); changed(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, h('span', { style: { minWidth: '11rem', fontWeight: 600, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), val };
  }
  const stL = stepper('Arrivals per hour', BLUE, () => lam, v => { lam = v; }, 1, 24);
  const stM = stepper('Services per busy hour', TEAL, () => mu, v => { mu = v; }, 1, 12);
  const stC = stepper('Coins per person-hour waiting', GOLD, () => cost, v => { cost = v; }, 1, 10);
  const stW = stepper('Wage of 2nd worker', VIO, () => wage, v => { wage = v; }, 0, 20);
  const playBtn = btn('▶ Play', () => togglePlay());
  const speedIn = h('input', { type: 'range', min: 1, max: 10, value: speed, 'aria-label': 'speed', oninput: e => { speed = +e.target.value; } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: does a second clerk pay?'),
    h('p', { class: 'sub' }, 'One shared line feeds the clerks. Change the rates, the waiting cost and the wage. Predict first, then see the hourly costs.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg, guessRow, guessFb, stL.row, stM.row, stC.row, stW.row),
        h('div', { class: 'sim-card' },
          pill('SAME CUSTOMERS, ONE CLERK vs TWO', BLUE), chart,
          h('div', { class: 'sim-row' }, btn('Step: next customer', () => { simStep(); draw(); }, 'go'), playBtn,
            btn('Reset', () => { stop(); simReset(); draw(); }), btn('New run', () => { stop(); simReset(); togglePlay(); })),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
          h('div', { style: { marginTop: '.8rem' } }, simBox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Make the chance that an arrival finds both clerks busy smaller than one tenth.',
      check: st => st.ok2 && st.delay < 0.1,
      why: 'Yes! With more spare capacity, both clerks are busy less often, so fewer people wait at all.' },
    { text: 'Bike counter (3 coins per waiting hour): lower the wage until the second attendant pays for itself.',
      check: st => st.lam === 6 && st.mu === 8 && st.cost === 3 && st.ok1 && st.ok2 && st.cost2 < st.cost1,
      why: 'Right! The hourly waiting savings must cover the added wage. At 3 coins they cover about 6.38 coins.' },
    { text: 'Find arrivals where one clerk cannot keep up, but two clerks can.',
      check: st => !st.ok1 && st.ok2,
      why: 'Well done! Arrivals are at least one clerk\'s rate but below two clerks\' rate, so only the shared line has a steady state.' },
  ]);

  // ---------- actions ----------
  function changed() { stop(); simReset(); guessed = false; msg = ''; cs = ''; draw(); }
  function setCase(k) { K = CASES[k]; ({ lam, mu, cost, wage } = K); stop(); simReset(); guessed = false; msg = ''; cs = k; draw(); }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function togglePlay() {
    if (timer) return stop();
    playBtn.textContent = '❚❚ Pause';
    timer = setInterval(() => {
      const n = Math.max(1, Math.round(speed * speed / 4));
      for (let i = 0; i < n && sim.n < 20000; i++) simStep();
      if (sim.n >= 20000) stop();
      draw();
    }, 120);
  }
  function guess(yes) {
    const M = model();
    guessed = true;
    if (!M.ok2) { msg = `Neither plan keeps up: even two ${K.workers} cannot serve faster than customers arrive.`; msgOk = true; return draw(); }
    if (M.ok1 && Math.abs(M.cost2 - M.cost1) < 1e-9) { msg = 'Both plans cost the same: neither is cheaper.'; msgOk = !yes; return draw(); }
    const pays = !M.ok1 || M.cost2 < M.cost1;
    msgOk = yes === pays;
    msg = (msgOk ? 'Yes! ' : 'Not this time. ') + (pays ? `Two ${K.workers} cost less per hour.` : `One ${K.worker} costs less per hour.`) + ' Look at the cost bars.';
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F,
    'font-weight': o.w || 700, 'text-anchor': o.anchor || 'start', 'font-family': 'Consolas, monospace' }, txt);

  function drawMain(M) {
    const k = [], VH = NARROW ? 430 : 400;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    // state circles 0..4
    const ns = NARROW ? 4 : 5, R = NARROW ? 20 : 22, gx = (VW - 40) / ns, cy = 62;
    k.push(T(10, 20, 'Customers at the desk (state)', { fill: C.muted, size: 13 }));
    for (let i = 0; i < ns; i++) {
      const x = 20 + gx * i + gx / 2, both = i >= 2;
      k.push(s('circle', { cx: x, cy, r: R, fill: C.card, stroke: both ? C.pink : i === 1 ? TEAL : C.green, 'stroke-width': 3 }),
        T(x, cy + 6 * F, String(i), { size: 18, anchor: 'middle' }));
      if (i < ns - 1) {
        const x2 = x + gx;
        k.push(s('line', { x1: x + R + 4, x2: x2 - R - 8, y1: cy - 12, y2: cy - 12, stroke: BLUE, 'stroke-width': 2.5 }),
          s('polygon', { points: `${x2 - R - 4},${cy - 12} ${x2 - R - 12},${cy - 17} ${x2 - R - 12},${cy - 7}`, fill: BLUE }),
          T((x + x2) / 2, cy - 22, String(lam), { fill: BLUE, size: 13, anchor: 'middle' }));
        const back = i === 0 ? mu : 2 * mu;
        k.push(s('line', { x1: x2 - R - 4, x2: x + R + 8, y1: cy + 12, y2: cy + 12, stroke: TEAL, 'stroke-width': 2.5 }),
          s('polygon', { points: `${x + R + 4},${cy + 12} ${x + R + 12},${cy + 7} ${x + R + 12},${cy + 17}`, fill: TEAL }),
          T((x + x2) / 2, cy + 32, String(back), { fill: TEAL, size: 13, anchor: 'middle' }));
      }
    }
    k.push(T(VW - 10, cy + 6, '…', { fill: C.muted, size: 18, anchor: 'end' }));

    // piece bar
    const py = 140, bw = VW - 20;
    if (M.ok2) {
      k.push(T(10, py - 10, `Time shares in pieces: ${M.p0} + ${M.p1} + ${M.pg} = ${M.tot}`, { size: 14 }));
      let x = 10;
      [[M.p0, 'empty', C.green], [M.p1, 'one busy', TEAL], [M.pg, 'both busy', C.pink]].forEach(([p, lab, col]) => {
        const w = bw * p / M.tot;
        k.push(s('rect', { x: x + 1, y: py, width: Math.max(1, w - 2), height: 34, rx: 6, fill: col, 'fill-opacity': .85 }));
        if (w > 34 * F) k.push(T(x + w / 2, py + 23 * F * .95, String(p), { fill: '#06202a', size: 15, anchor: 'middle' }));
        if (w > lab.length * 7 * F) k.push(T(x + w / 2, py + 54, lab, { fill: col, size: 12, w: 400, anchor: 'middle' }));
        x += w;
      });
    } else k.push(T(10, py + 20, `Two ${K.workers} cannot keep up.`, { fill: RED, size: 14 }));

    // cost bars
    const cy0 = NARROW ? 248 : 232, bh = 38;
    k.push(T(10, cy0 - 12, 'Hourly cost that changes (coins)', { size: 14 }));
    const rows = [
      { name: `1 ${K.worker}`, parts: M.ok1 ? [[M.cost1, GOLD, 'waiting']] : null },
      { name: `2 ${K.workers}`, parts: M.ok2 ? [[M.wcost2, GOLD, 'waiting'], [wage, VIO, 'wage']] : null },
    ];
    const tot = r => (r.parts ? r.parts.reduce((a, p) => a + p[0], 0) : Infinity);
    const maxv = Math.max(1, ...rows.map(tot).filter(Number.isFinite));
    const LB = NARROW ? 120 : 140, avail = VW - LB - (NARROW ? 70 : 90);
    rows.forEach((r, i) => {
      const y = cy0 + i * (bh + 30);
      k.push(T(10, y + bh / 2 + 5, r.name, { size: 14 }));
      if (!guessed) {
        k.push(s('rect', { x: LB, y, width: avail, height: bh, rx: 8, fill: C.bg, stroke: C.line, 'stroke-dasharray': '6 5' }),
          T(LB + avail / 2, y + bh / 2 + 6, '? predict first', { fill: C.muted, size: 14, anchor: 'middle' }));
        return;
      }
      if (!r.parts) { k.push(T(LB, y + bh / 2 + 5, 'line grows without limit', { fill: RED, size: 14 })); return; }
      let x = LB;
      r.parts.forEach(([v, col]) => { const w = avail * v / maxv; k.push(s('rect', { x, y, width: Math.max(0, w), height: bh, rx: 6, fill: col, 'fill-opacity': .9 })); x += w; });
      k.push(T(x + 8, y + bh / 2 + 5, nf(tot(r)), { fill: C.ink, size: 15 }));
    });
    const legY = cy0 + 2 * (bh + 30) + 6;
    k.push(s('rect', { x: 10, y: legY, width: 14, height: 14, rx: 3, fill: GOLD }), T(30, legY + 12, 'waiting cost', { fill: GOLD, size: 12, w: 400 }),
      s('rect', { x: 150, y: legY, width: 14, height: 14, rx: 3, fill: VIO }), T(170, legY + 12, 'added wage', { fill: VIO, size: 12, w: 400 }));
    svg.replaceChildren(...k);
  }

  function drawChart(M) {
    const W = VW, H = NARROW ? 240 : 220, L = 46, R = W - 12, top = 26, bot = H - 30, k = [];
    chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const th1 = M.ok1 ? M.wait1H * 60 : null, th2 = M.ok2 ? M.wait2H * 60 : null;
    let ymax = Math.max(1, ...sim.h1, ...sim.h2, th1 ? th1 * 1.4 : 0, th2 ? th2 * 1.4 : 0);
    ymax = Math.ceil(ymax / 5) * 5;
    const Y = v => bot - (Math.min(v, ymax) / ymax) * (bot - top);
    k.push(T(L, 16, 'Average wait so far (minutes)', { fill: C.ink, size: 13 }));
    for (let g = 0; g <= 4; g++) { const v = ymax * g / 4; k.push(s('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: C.line }), T(L - 6, Y(v) + 5, nf(v, 1), { fill: C.muted, size: 12, w: 400, anchor: 'end' })); }
    [[th1, GOLD, '1'], [th2, BLUE, '2']].forEach(([v, col, lab]) => {
      if (v === null) return;
      k.push(s('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: col, 'stroke-width': 1.5, 'stroke-dasharray': '7 6', 'stroke-opacity': .8 }),
        T(R, Y(v) - 6, `formula ${lab}: ${nf(v)}`, { fill: col, size: 12, anchor: 'end' }));
    });
    [[sim.h1, GOLD], [sim.h2, BLUE]].forEach(([hs, col]) => {
      if (hs.length < 2) return;
      k.push(s('polyline', { points: hs.map((v, i) => `${L + (R - L) * i / (hs.length - 1)},${Y(v)}`).join(' '), fill: 'none', stroke: col, 'stroke-width': 2.5 }));
    });
    k.push(T((L + R) / 2, H - 8, `customers: ${sim.n} | gold: 1 | cyan: 2`, { fill: C.muted, size: 13, w: 400, anchor: 'middle' }));
    chart.replaceChildren(...k);
  }

  function draw() {
    const M = model();
    drawMain(M); drawChart(M);

    const L = [];
    if (M.ok1) L.push([`One ${K.worker}: chance to find it busy = ${lam} ÷ ${mu} = ${fr(lam, mu)}`, TEAL]);
    if (M.ok1) L.push(`Visit = 1 ÷ (${mu} − ${lam}) = ${fr(1, mu - lam)} h; wait = ${nf(1 / (mu - lam) * 60)} − ${nf(60 / mu)} = ${nf(M.wait1H * 60)} min`);
    else L.push([`One ${K.worker}: ${lam} is not below ${mu}, no steady state`, RED]);
    L.push(' ');
    if (M.ok2) {
      L.push(`Two ${K.workers}: left arrows ${mu}, then ${mu} + ${mu} = ${2 * mu}`,
        `State 1 = ${lam}/${mu} of state 0; next = ${lam}/${2 * mu} of the one before`,
        `Pieces: ${M.p0} + ${M.p1} + ${M.pg} = ${M.tot}`,
        [`Both busy (must wait): ${M.pg}/${M.tot} = ${nf(M.delay, 4)}`, C.pink],
        `People ahead A = ${fr(lam, M.two)}; completions needed 1 + A = ${fr(2 * mu, M.two)}`,
        `Those who wait: ${fr(2 * mu, M.two)} × 1/${2 * mu} h = ${fr(1, M.two)} h = ${nf(60 / M.two)} min`,
        [`Everyone: ${M.pg}/${M.tot} × ${nf(60 / M.two)} ≈ ${nf(M.wait2H * 60)} min`, BLUE]);
    } else L.push([`Two ${K.workers}: ${lam} is not below ${2 * mu}, no steady state`, RED]);
    L.push(' ');
    if (!guessed) L.push(['Predict first to see the hourly costs.', C.muted]);
    else {
      if (M.ok1) L.push([`1 ${K.worker}: ${lam} × ${nf(M.wait1H, 4)} h = ${fr(...M.hours1)} h of waiting per hour × ${cost} = ${nf(M.cost1)} coins`, GOLD]);
      else L.push([`1 ${K.worker}: waiting cost grows without limit`, RED]);
      if (M.ok2) L.push([`2 ${K.workers}: ${M.hours2[0]}/${M.hours2[1]} h × ${cost} = ${nf(M.wcost2)} + wage ${wage} = ${nf(M.cost2)} coins`, VIO]);
      if (M.ok1 && M.ok2) {
        const save = M.cost1 - M.wcost2, n0 = save - wage, net = Math.abs(n0) < 1e-9 ? 0 : n0;
        L.push(`Waiting saved: ${nf(M.cost1)} − ${nf(M.wcost2)} = ${nf(save)}; minus wage ${wage} = ${nf(net)}`,
          [net > 0 ? `✓ The second ${K.worker} pays: saves ${nf(net)} coins per hour.` : net < 0 ? `✗ The second ${K.worker} costs ${nf(-net)} coins more per hour.` : 'Both plans cost the same.', net > 0 ? C.green : net < 0 ? RED : C.ink]);
      } else if (M.ok2) L.push([`✓ A second ${K.worker} is needed: one alone cannot keep up.`, C.green]);
    }
    fbox(box, L);
    note.textContent = 'A common mistake is to use the wait of those who must wait for everyone. Include those who start at once in the average.';

    const sl = [], l = sim.last;
    if (!l) sl.push(['Press Step: one random customer goes to both desks.', C.muted]);
    else sl.push([`Customer ${sim.n} arrives at ${nf(l.a * 60, 1)} min, service ${nf(l.sv * 60, 1)} min`, BLUE],
      [`1 ${K.worker}: waits ${nf(l.w1 * 60, 1)} min`, GOLD],
      [`2 ${K.workers}: waits ${nf(l.w2 * 60, 1)} min${l.w2 === 0 ? ' (a clerk was free)' : ''}`, BLUE],
      `Average so far: ${nf(sim.sum1 / sim.n * 60, 1)} vs ${nf(sim.sum2 / sim.n * 60, 1)} min`);
    fbox(simBox, sl);

    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    stL.val.textContent = lam; stM.val.textContent = mu; stC.val.textContent = cost; stW.val.textContent = wage;
    if (guessRow.dataset.key !== K.worker) guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Predict: does the second ${K.worker} pay for itself here?`),
      btn('Yes, it pays', () => guess(true)), btn('No, it does not', () => guess(false)));
    guessRow.dataset.key = K.worker;
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ lam, mu, cost, ok1: M.ok1, ok2: M.ok2, delay: M.delay, cost1: M.cost1, cost2: M.cost2 });
  }

  draw();
  return () => stop();
}
