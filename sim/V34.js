// V34 Try it: PERT and the deadline chance.
// The learner changes the three time estimates, the fixed parallel activity and the deadline.
// The sim shows the PERT mean, standard deviation, z-score and chance at once.
// A slider sets the actual uncertain time, so the learner sees which path controls the finish.
// Random rolls test the estimate, and three small challenges check themselves.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const ORANGE = '#fb923c', GREY = '#8b9bd0';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    workshop: { key: 'workshop', first: 'Layout', L: 2, unc: 'Wiring', est: [2, 4, 6], fixed: 'Benches', B: 3, last: 'Inspection', I: 1, D: 8 },
    printing: { key: 'printing', first: 'Design', L: 1, unc: 'Printing', est: [3, 6, 9], fixed: 'Stands', B: 2, last: 'Packing', I: 1, D: 9 },
  };
  let P, o, m, p, B, D, w, rolls;
  const load = key => { P = CASES[key]; [o, m, p] = P.est; B = P.B; D = P.D; w = m; rolls = []; };
  load('workshop');

  // math helpers
  const r2 = x => Math.round(x * 100) / 100;
  const r4 = x => Math.round(x * 10000) / 10000;
  const pct = x => Math.round(x * 10000) / 100;
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const frac = (n, d) => { const g = gcd(n, d) || 1; n /= g; d /= g; return d === 1 ? String(n) : `${n}/${d}`; };
  const withDec = (n, d) => frac(n, d) + (n % d ? ` ≈ ${fmt(r2(n / d))}` : '');
  function Phi(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 500', role: 'img', 'aria-label': 'Project timeline and chance curve' });

  const bigBox = title => {
    const t = h('div', { style: { color: C.muted, fontSize: '.9rem', fontWeight: 650 } }, title);
    const num = h('div', { style: { font: '700 clamp(1.5rem, 5vw, 2rem)/1.2 Consolas, monospace' } });
    const el = h('div', { style: { border: '1px solid #344264', borderRadius: '.65rem', padding: '.5rem .7rem', background: C.bg, minWidth: 0 } }, t, num);
    return { el, t, num };
  };
  const boxA = bigBox('One path only'), boxB = bigBox('Both paths');
  const bigRow = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '.6rem', marginTop: '.8rem' } }, boxA.el, boxB.el);
  const warn = h('div', { class: 'sim-note' });

  const wLabel = h('span', { style: { fontWeight: 650, color: C.cyan } });
  const wSlider = h('input', {
    type: 'range', min: o, max: p, step: 0.1, value: w, 'aria-label': 'Actual time of the uncertain activity',
    style: { flex: '1 1 10rem', minWidth: '0', accentColor: C.cyan, cursor: 'pointer', height: '2rem' },
    oninput: e => { w = +e.target.value; draw(); },
  });
  const statusRow = h('div', { class: 'sim-row' });

  const stepper = (color, name, get, set, min, max) => {
    const lab = h('span', { style: { flex: '1 1 7.5rem', fontWeight: 650, color } });
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const minus = btn('−', () => { set(Math.max(min, get() - 1)); draw(); });
    const plus = btn('+', () => { set(Math.min(max, get() + 1)); draw(); });
    for (const b of [minus, plus]) b.style.minWidth = '48px';
    minus.setAttribute('aria-label', name + ' minus 1');
    plus.setAttribute('aria-label', name + ' plus 1');
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, lab, minus, val, plus);
    return { row, lab, sync: () => { val.textContent = String(get()); } };
  };
  const newEst = () => { rolls = []; w = Math.min(p, Math.max(o, w)); };
  const stO = stepper(C.green, 'Optimistic', () => o, v => { o = v; if (m < o) m = o; if (p < m) p = m; newEst(); }, 1, 12);
  const stM = stepper(C.violet, 'Most likely', () => m, v => { m = v; if (o > m) o = m; if (p < m) p = m; newEst(); }, 1, 12);
  const stP = stepper(C.pink, 'Pessimistic', () => p, v => { p = v; if (m > p) m = p; if (o > m) o = m; newEst(); }, 1, 12);
  const stB = stepper(ORANGE, 'Fixed activity', () => B, v => { B = v; }, 1, 12);
  const stD = stepper(C.amber, 'Deadline', () => D, v => { D = v; }, 1, 20);
  stO.lab.textContent = 'Optimistic';
  stM.lab.textContent = 'Most likely';
  stP.lab.textContent = 'Pessimistic';
  stD.lab.textContent = 'Deadline (day)';
  const estHead = h('div', { style: { fontWeight: 700 } });

  const bWork = btn('Workshop (video)', () => { load('workshop'); draw(); });
  const bPrint = btn('Printing shop (video)', () => { load('printing'); draw(); });

  function sample() {
    const mu = (o + 4 * m + p) / 6, sd = (p - o) / 6;
    let z = 0;
    if (sd > 0) { const u1 = 1 - Math.random(), u2 = Math.random(); z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
    return Math.min(p, Math.max(o, Math.round((mu + sd * z) * 10) / 10));
  }
  function roll(n) {
    for (let i = 0; i < n; i++) rolls.push({ x: sample(), j: Math.random() });
    if (rolls.length > 1000) rolls = rolls.slice(-1000);
    w = rolls[rolls.length - 1].x;
    draw();
  }
  function randomCase() {
    o = rnd(1, 5); m = o + rnd(0, 3); p = m + rnd(1, 4); B = rnd(1, 8);
    D = rnd(P.L + P.I + o, Math.min(20, P.L + P.I + p + 1));
    w = m; rolls = [];
    draw();
  }

  const box = h('div'), note = h('div', { class: 'sim-note' });
  const trials = h('div', { class: 'sim-note', style: { color: C.amber } });
  const ch = h('div'), hint = h('div', { class: 'sim-note' });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: PERT and the deadline chance'),
    h('p', { class: 'sub' }, 'Change the three time estimates and the deadline. The chance updates at once. Tap or drag the drawing to move the deadline. Remember: a chance is an estimate, not a promise.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' }, svg, bigRow, warn,
          h('div', { class: 'sim-row' }, wLabel, wSlider),
          statusRow),
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0 } }, bWork, bPrint),
          h('div', { style: { marginTop: '.9rem' } }, estHead),
          stO.row, stM.row, stP.row, stB.row, stD.row,
          h('div', { class: 'sim-row' },
            btn('Roll 1 project (random)', () => roll(1), 'go'),
            btn('Roll 100 projects', () => roll(100)),
            btn('New random case', randomCase),
            btn('Start again', () => { load(P.key); draw(); })))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note, trials),
        h('div', { class: 'sim-card' }, ch, hint)))));

  // ---------- challenges ----------
  const isVideo = st => st.key === 'workshop' && st.est === '2,4,6' && st.B === 3;
  const LIST = [
    { text: 'Workshop: move the deadline from day 8 to day 7. What chance do you get?',
      check: st => isVideo(st) && st.D === 7,
      why: 'z = (7 − 7) ÷ 2/3 = 0. The deadline is at the centre of the curve, so half the area is on the left: 50%.' },
    { text: 'Workshop: make the wiring so fast that the benches control the project.',
      check: st => isVideo(st) && st.w < 3,
      why: 'Inspection must wait for the benches (day 5). The finish is 2 + 3 + 1 = 6. The critical path changed!' },
    { text: 'Find a deadline where “one path only” is above 0%, but “both paths” is 0%.',
      check: st => st.pSel > 0 && st.pBoth === 0,
      why: 'The other path needs more days than the deadline. One path alone gives false hope. Always check every path!' },
  ];
  const chal = challenges(ch, LIST);
  const doneLocal = new Set();
  const hintFor = (i, st) => {
    if (i < 2 && !isVideo(st)) return st.key !== 'workshop' ? 'Press “Workshop (video)” first.' : 'Press “Start again” to get the video numbers.';
    if (i === 0) return `Deadline now: day ${st.D}. Use Deadline − / +, or tap the drawing.`;
    if (i === 1) return `Move the “Actual Wiring time” slider. Now: wiring ${fmt(st.w)} days, benches ${st.B} days.`;
    return `Try earlier deadlines. Now: one path only ${fmt(st.pSel)}%, both paths ${fmt(st.pBoth)}%.`;
  };

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const X0 = NARROW ? 88 : 104, X1 = VW - 16;
  const GT = 58, RH = NARROW ? 34 : 32, GAX = GT + 4 * RH + 6;
  const CB = GAX + 226, CT = CB - 150, VH = CB + 72;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, opt = {}) => s('text', {
    x, y, fill: opt.fill || C.ink, 'font-size': (opt.size || 13) * F, 'font-weight': opt.weight || 400,
    'text-anchor': opt.anchor || 'start', 'font-family': opt.font || MONO,
    stroke: opt.halo ? C.card : null, 'stroke-width': opt.halo ? 4 : null, 'paint-order': opt.halo ? 'stroke' : null, 'stroke-linejoin': opt.halo ? 'round' : null,
  }, str);

  let XM = 12, XB = 12, dragging = false;
  const toSvg = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const setDeadlineAt = e => {
    const pt = toSvg(e);
    const nd = Math.max(1, Math.min(XB - 1, Math.round((pt.x - X0) / (X1 - X0) * XM)));
    if (nd !== D) { D = nd; draw(); }
  };
  svg.addEventListener('pointerdown', e => {
    if (toSvg(e).x < X0 - 12) return;
    dragging = true; svg.setPointerCapture(e.pointerId); setDeadlineAt(e);
  });
  svg.addEventListener('pointermove', e => { if (dragging) setDeadlineAt(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  // ---------- draw ----------
  function draw() {
    const L = P.L, I = P.I;
    w = Math.min(p, Math.max(o, w));
    const S6 = o + 4 * m + p, mean = S6 / 6, sd = (p - o) / 6;
    const pmU = L + mean + I, pmF = L + B + I, uSel = pmU >= pmF - 1e-9;
    const zx = p > o ? (6 * (D - L - I) - S6) / (p - o) : null;
    const zr = zx == null ? null : r2(zx);
    const probU = zx == null ? (D >= pmU - 1e-9 ? 1 : 0) : r4(Phi(zr));
    const fixedOk = D >= pmF;
    const pU = pct(probU);
    const pSel = pct(uSel ? probU : (fixedOk ? 1 : 0));
    const pBoth = pct(fixedOk ? probU : 0);
    const uEnd = r2(L + w), fEnd = L + B, start = Math.max(uEnd, fEnd), fin = r2(start + I);
    const onTime = fin <= D + 1e-9, uCtrl = uEnd >= fEnd, fCtrl = fEnd >= uEnd;

    XB = Math.max(12, Math.ceil(Math.max(L + p + I, pmF, pmU + 3.2 * sd)) + 2);
    XM = Math.max(XB, D + 1);
    const X = d => X0 + d / XM * (X1 - X0);
    const tick = XM > (NARROW ? 13 : 20) ? 2 : 1;
    const k = [];

    // --- timeline (Gantt) ---
    k.push(T(8, 20, `${P.unc} takes ${fmt(w)} days → finish day ${fmt(fin)}`, { font: SANS, size: 14, weight: 700, fill: onTime ? C.green : C.pink }));
    for (let d = 0; d <= XM; d += tick) {
      k.push(s('line', { x1: X(d), x2: X(d), y1: GT, y2: GAX, stroke: C.line }),
        T(X(d), GAX + 18, d, { fill: C.muted, size: 12, anchor: 'middle' }));
    }
    k.push(s('line', { x1: X0, x2: X1, y1: GAX, y2: GAX, stroke: C.muted, 'stroke-width': 1.5 }),
      T(X0 - 8, GAX + 18, 'day', { fill: C.muted, size: 12, anchor: 'end', font: SANS }));
    const rows = [
      { name: P.first, a: 0, b: L, col: GREY, on: true },
      { name: P.unc, a: L, b: uEnd, col: C.cyan, on: uCtrl },
      { name: P.fixed, a: L, b: fEnd, col: ORANGE, on: fCtrl },
      { name: P.last, a: start, b: start + I, col: GREY, on: true },
    ];
    rows.forEach((r, i) => {
      const y = GT + i * RH, cy = y + RH / 2, bw = Math.max(2, X(r.b) - X(r.a));
      k.push(T(X0 - 8, cy + 5, r.name, { fill: r.col, size: 13, weight: 650, anchor: 'end', font: SANS }),
        s('rect', { x: X(r.a), y: y + 5, width: bw, height: RH - 10, rx: 5, fill: r.col, 'fill-opacity': r.on ? 0.9 : 0.3, stroke: r.col, 'stroke-width': 1.5 }));
      if (bw > 28) k.push(T(X(r.a) + bw / 2, cy + 5, fmt(r2(r.b - r.a)), { fill: r.on ? '#06202a' : C.ink, size: 13, weight: 700, anchor: 'middle' }));
      if ((i === 1 || i === 2) && r.b < start - 1e-9) {
        k.push(s('line', { x1: X(r.b) + 3, x2: X(start), y1: cy, y2: cy, stroke: r.col, 'stroke-width': 2, 'stroke-dasharray': '4 4' }));
        if (X(start) - X(r.b) > 46) k.push(T((X(r.b) + X(start)) / 2, cy - 5, 'waits', { fill: r.col, size: 12, anchor: 'middle', font: SANS }));
      }
    });
    k.push(s('line', { x1: X(fin), x2: X(fin), y1: GT, y2: GAX, stroke: onTime ? C.green : C.pink, 'stroke-width': 2, 'stroke-dasharray': '4 4' }));

    // --- chance curve ---
    k.push(T(8, GAX + 44, `Chance curve: ${P.unc} path`, { font: SANS, size: 14, weight: 700, fill: C.cyan }));
    for (let d = 0; d <= XM; d += tick) {
      k.push(s('line', { x1: X(d), x2: X(d), y1: CB, y2: CB + 5, stroke: C.muted }),
        T(X(d), CB + 18, d, { fill: C.muted, size: 12, anchor: 'middle' }));
    }
    k.push(T(X0 - 8, CB + 18, 'day', { fill: C.muted, size: 12, anchor: 'end', font: SANS }));
    if (sd > 0) {
      const peak = CB - CT, a0 = Math.max(0, pmU - 4 * sd), a1 = Math.min(XM, pmU + 4 * sd);
      const yAt = x => CB - peak * Math.exp(-0.5 * ((x - pmU) / sd) ** 2);
      const area = (from, to, col, op) => {
        if (to <= from) return;
        let d = `M${X(from)},${CB}`;
        for (let i = 0; i <= 60; i++) { const x = from + (to - from) * i / 60; d += ` L${X(x)},${yAt(x)}`; }
        k.push(s('path', { d: d + ` L${X(to)},${CB} Z`, fill: col, 'fill-opacity': op }));
      };
      area(a0, Math.min(D, a1), C.cyan, 0.38);
      area(Math.max(D, a0), a1, C.pink, 0.14);
      let d = '';
      for (let i = 0; i <= 120; i++) { const x = a0 + (a1 - a0) * i / 120; d += (i ? ' L' : 'M') + `${X(x)},${yAt(x)}`; }
      k.push(s('path', { d, fill: 'none', stroke: C.cyan, 'stroke-width': 2.5 }));
    } else {
      k.push(s('line', { x1: X(pmU), x2: X(pmU), y1: CB, y2: CT, stroke: C.cyan, 'stroke-width': 4 }),
        s('circle', { cx: X(pmU), cy: CT, r: 5, fill: C.cyan }));
    }
    k.push(s('line', { x1: X(0), x2: X1, y1: CB, y2: CB, stroke: C.muted, 'stroke-width': 1.5 }),
      s('line', { x1: X(pmU), x2: X(pmU), y1: CT, y2: CB, stroke: C.ink, 'stroke-opacity': 0.5, 'stroke-dasharray': '5 5' }),
      T(X(pmU), CT - 8, 'mean ' + fmt(r2(pmU)), { fill: C.cyan, size: 13, weight: 700, anchor: 'middle' }));
    // the fixed parallel path
    const fx = X(pmF), fRight = fx + 4 + 90 * F < VW;
    k.push(s('line', { x1: fx, x2: fx, y1: CT + 10, y2: CB, stroke: ORANGE, 'stroke-width': 2, 'stroke-dasharray': '3 5' }),
      T(fRight ? fx + 4 : fx - 4, CB - 8, `${P.fixed} ${pmF}`, { fill: ORANGE, size: 12, weight: 700, anchor: fRight ? 'start' : 'end', halo: true }));
    // percent next to the deadline, on the side away from the peak of the curve
    const roomL = X(D) - 8 > 70 * F, roomR = X(D) + 8 + 70 * F < VW;
    const left = D >= pmU ? !roomR : roomL;
    k.push(T(left ? X(D) - 8 : X(D) + 8, CT + 26, `${fmt(pU)}%`, { fill: C.cyan, size: 17, weight: 700, anchor: left ? 'end' : 'start', halo: true }),
      T(left ? X(D) - 8 : X(D) + 8, CT + 42, 'on time', { fill: C.cyan, size: 12, anchor: left ? 'end' : 'start', font: SANS, halo: true }));
    // random rolls: project finish days
    if (rolls.length) {
      k.push(T(X0 - 8, CB + 50, 'rolls', { fill: C.muted, size: 12, anchor: 'end', font: SANS }));
      for (const r of rolls.slice(-300)) {
        const f = L + Math.max(r.x, B) + I;
        k.push(s('circle', { cx: X(f), cy: CB + 32 + r.j * 28, r: 2.6 * F, fill: f <= D + 1e-9 ? C.green : C.pink, 'fill-opacity': 0.75 }));
      }
    }
    // deadline line and label
    const pw = NARROW ? 122 : 112, px = Math.max(4, Math.min(VW - pw - 4, X(D) - pw / 2));
    k.push(s('line', { x1: X(D), x2: X(D), y1: 50, y2: rolls.length ? CB + 64 : CB + 6, stroke: C.amber, 'stroke-width': 3 }),
      s('rect', { x: px, y: 28, width: pw, height: 22, rx: 11, fill: C.bg, stroke: C.amber, 'stroke-width': 1.5 }),
      T(px + pw / 2, 44, `DEADLINE ${D}`, { fill: C.amber, size: 13, weight: 700, anchor: 'middle' }));
    svg.replaceChildren(...k);

    // --- big answers ---
    const selName = uSel ? P.unc : P.fixed;
    boxA.t.textContent = `${selName} path only`;
    boxA.num.textContent = `${fmt(pSel)}%`;
    boxA.num.style.color = C.cyan;
    boxB.t.textContent = 'Both paths';
    boxB.num.textContent = `${fmt(pBoth)}%`;
    const differ = pSel !== pBoth;
    boxB.num.style.color = differ ? C.pink : C.green;
    boxB.el.style.borderColor = differ ? C.pink : '#344264';
    if (!differ) { warn.style.color = '#b2bdd9'; warn.textContent = 'Same answer: the other path is short enough.'; }
    else if (!fixedOk) { warn.style.color = C.pink; warn.textContent = `Careful! The ${P.fixed} path always needs ${pmF} days. That is after day ${D}, so the project cannot be on time.`; }
    else { warn.style.color = C.pink; warn.textContent = `Careful! The ${P.unc} path can also finish late. Both paths count.`; }

    // --- actual run ---
    wSlider.max = p; wSlider.min = o; wSlider.value = w; wSlider.disabled = o === p;
    wLabel.textContent = `Actual ${P.unc} time: ${fmt(w)} days`;
    statusRow.replaceChildren(
      pill(`FINISH: DAY ${fmt(fin)}`, onTime ? C.green : C.pink),
      pill(onTime ? 'ON TIME' : 'LATE', onTime ? C.green : C.pink),
      pill(`CONTROLS: ${(uCtrl ? P.unc : P.fixed).toUpperCase()}`, uCtrl ? C.cyan : ORANGE));

    // --- controls text ---
    estHead.textContent = `${P.unc}: three time estimates (days)`;
    stB.lab.textContent = `${P.fixed} (fixed days)`;
    for (const st of [stO, stM, stP, stB, stD]) st.sync();
    bWork.className = 'sim-btn ' + (P.key === 'workshop' ? 'go' : 'ghost');
    bPrint.className = 'sim-btn ' + (P.key === 'printing' ? 'go' : 'ghost');

    // --- formula box ---
    const nU = `${P.unc} path`, nF = `${P.fixed} path`, len = Math.max(nU.length, nF.length);
    const pmUS = fmt(r2(pmU));
    fbox(box, [
      ['mean = (opt + 4×likely + pess) ÷ 6', C.muted],
      `     = (${o} + 4×${m} + ${p}) ÷ 6 = ${fmt(r2(mean))}`,
      `sd   = (${p} − ${o}) ÷ 6 = ${p > o ? withDec(p - o, 6) : '0'}`,
      `var  = sd × sd = ${withDec((p - o) ** 2, 36)}`,
      [`${nU.padEnd(len)} = ${L} + ${fmt(r2(mean))} + ${I} = ${pmUS}`, C.cyan],
      [`${nF.padEnd(len)} = ${L} + ${B} + ${I} = ${pmF}`, ORANGE],
      [`Longest mean: ${selName} path`, uSel ? C.cyan : ORANGE],
      zx == null
        ? [`sd = 0: no doubt, ${probU ? 'always on time' : 'always late'}`, C.cyan]
        : [`z = (${D} − ${pmUS}) ÷ ${frac(p - o, 6)} = ${fmt(zr)}`, C.cyan],
      zx == null
        ? [`chance = ${fmt(pU)}%`, C.amber]
        : [`table ${probU.toFixed(4)} → ${fmt(pU)}%`, C.amber],
    ]);
    note.textContent = uCtrl
      ? `${P.unc} ends at day ${fmt(uEnd)}, ${P.fixed} at day ${fEnd}. ${P.last} waits for both. Finish = ${L} + max(${fmt(w)}, ${B}) + ${I} = ${fmt(fin)}.`
      : `${P.unc} ends at day ${fmt(uEnd)}, but ${P.fixed} ends at day ${fEnd}. ${P.last} must wait, so ${P.fixed} controls. Finish = ${fmt(fin)}. The ${P.unc} path alone would say day ${fmt(r2(uEnd + I))}: wrong!`;
    if (rolls.length) {
      const n = rolls.length, ok = rolls.filter(r => L + Math.max(r.x, B) + I <= D + 1e-9).length;
      trials.textContent = `Rolled ${n} projects: ${ok} on time (${fmt(r2(100 * ok / n))}%). PERT estimate (both paths): ${fmt(pBoth)}%.`;
    } else trials.textContent = 'Press “Roll” to try random real times. Dots show each finish day.';

    // --- challenges ---
    const st = { key: P.key, est: `${o},${m},${p}`, B, D, w, pSel, pBoth };
    const idx = chal.index;
    chal.update(st);
    if (LIST[idx].check(st)) doneLocal.add(idx);
    hint.textContent = doneLocal.has(idx) ? '' : '💡 ' + hintFor(idx, st);
    hint.style.display = doneLocal.has(idx) ? 'none' : '';
  }

  ch.addEventListener('click', () => draw());
  draw();
  return () => { dragging = false; };
}