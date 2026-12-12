// V69 Try it: when should we replace the van? (week after week, with a discount)
// The learner picks keep or replace for each condition, sees what that fixed policy is worth,
// then presses "Update both values" round by round: each round compares keep and replace for each
// condition with the old pair and keeps the larger. A chart shows both values settling.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', SOFT = '#b2bdd9', MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    van: { key: 'van', label: 'Van (video)', thing: 'van', good: 'sound', bad: 'worn', time: 'week', Es: 6, Ew: 2, c: 5, pt: 5, dd: 90 },
    bat: { key: 'bat', label: 'Battery (video)', thing: 'battery', good: 'fresh', bad: 'weak', time: 'day', Es: 5, Ew: 1, c: 3, pt: 10, dd: 50 },
  };
  let P = { ...CASES.van }, random = false, pol = { S: 'keep', W: 'keep' };
  let hist = [], logs = [], timer = null, speed = 2, msg = '', msgOk = true;
  const MAXR = 200;

  // ---------- maths ----------
  const R3 = x => Math.round(x * 1000) / 1000;
  const n2 = x => { const r = Math.round(x * 100) / 100; return Number.isInteger(r) ? String(r) : r.toFixed(2); };
  const p = () => P.pt / 10, q = () => (10 - P.pt) / 10, d = () => P.dd / 100;
  const dq = () => R3(d() * q()), dp = () => R3(d() * p());
  function evalPolicy(aS, aW) {
    const gS = P.Es - (aS === 'replace' ? P.c : 0);
    if (aW === 'keep') {
      const W = P.Ew / (1 - d());
      return { S: (gS + d() * p() * W) / (1 - d() * q()), W };
    }
    const D = gS - (P.Es - P.c), W = (P.Es - P.c + d() * q() * D) / (1 - d());
    return { S: W + D, W };
  }
  function bestPolicy() {
    let b = null;
    for (const aS of ['keep', 'replace']) for (const aW of ['keep', 'replace']) {
      const v = evalPolicy(aS, aW);
      if (!b || v.S + v.W > b.v.S + b.v.W + 1e-9) b = { aS, aW, v };
    }
    return b;
  }
  function round(o) {
    const nx = d() * (q() * o.S + p() * o.W);
    const kS = P.Es + nx, rep = P.Es - P.c + nx, kW = P.Ew + d() * o.W;
    return { o, nx, kS, rep, kW, S: Math.max(kS, rep), W: Math.max(kW, rep), cS: rep > kS + 1e-9 ? 'replace' : 'keep', cW: rep > kW + 1e-9 ? 'replace' : 'keep' };
  }
  const nextText = o => P.pt === 5 ? `${fmt(dq())} × (${n2(o.S)} + ${n2(o.W)})`
    : P.pt === 10 ? `${fmt(d())} × ${n2(o.W)}` : P.pt === 0 ? `${fmt(d())} × ${n2(o.S)}`
    : `${fmt(dq())} × ${n2(o.S)} + ${fmt(dp())} × ${n2(o.W)}`;
  const chanceOf = v => (v === 5 ? '1 in 2' : v === 10 ? 'certain' : v === 0 ? 'never' : `${v} in 10`);
  const chanceText = () => chanceOf(P.pt);
  const isVideo = () => !random && ['Es', 'Ew', 'c', 'pt', 'dd'].every(k => P[k] === CASES[P.key][k]);
  const cur = () => hist[hist.length - 1];

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const svg = s('svg', { role: 'img', 'aria-label': 'Sound and worn van, their actions and values', style: 'touch-action: manipulation' });
  const chart = s('svg', { role: 'img', 'aria-label': 'Both values round after round' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' });
  const fb = h('div', { style: { marginTop: '.7rem', fontWeight: 650, lineHeight: 1.45 } });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const caseBtns = Object.values(CASES).map(c => { const b = btn(c.label, () => loadCase(c.key)); b.dataset.k = c.key; return b; });
  const polRowS = h('div', { class: 'sim-row' }), polRowW = h('div', { class: 'sim-row' });
  const playBtn = btn('▶ Play', () => togglePlay());
  const speedLab = h('span', { style: { fontWeight: 650, color: SOFT } });
  const speedIn = h('input', {
    type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Rounds per second',
    style: { flex: '1 1 8rem', minWidth: '0', accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); togglePlay(); } else drawSmall(); },
  });

  const stepper = (color, name, key, min, max, inc, show) => {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } }, name);
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const minus = btn('−', () => { P[key] = Math.max(min, P[key] - inc); edited(); });
    const plus = btn('+', () => { P[key] = Math.min(max, P[key] + inc); edited(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), lab, val, key, show };
  };
  const steppers = [
    stepper(C.cyan, 'Sound earns', 'Es', 0, 15, 1, v => v), stepper(C.amber, 'Worn earns', 'Ew', 0, 15, 1, v => v),
    stepper(C.pink, 'Replace cost', 'c', 0, 15, 1, v => v), stepper(C.violet, 'Chance to wear', 'pt', 0, 10, 1, v => chanceOf(v)),
    stepper(GOLD, 'Discount', 'dd', 5, 95, 5, v => fmt(v / 100))];

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: when should we replace the van?'),
    h('p', { class: 'sub' }, 'Choose keep or replace for each condition and see what that policy is worth. Then update both values, one round at a time.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data', () => newData())),
          svg, polRowS, polRowW),
        h('div', { class: 'sim-card' },
          pill('UPDATE BOTH VALUES', C.cyan),
          chart,
          h('div', { class: 'sim-row' }, counter, btn('Update both values ›', () => {
            stop(); msg = '';
            if (hist.length > MAXR) { msg = 'Round limit reached. Press Reset to start again.'; msgOk = false; } else doRound();
            draw();
          }, 'go'), playBtn,
            btn('Reset', () => { stop(); restart(); draw(); }, 'ghost')),
          h('div', { class: 'sim-row' }, speedLab, speedIn),
          guessRow, fb),
        h('div', { class: 'sim-card' },
          pill('CHANGE THE NUMBERS', C.amber), ...steppers.map(x => x.row))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Van: start from "keep" for both, then update both values once. Does replacing a worn van beat keeping it?',
      check: st => st.video && st.key === 'van' && st.start === 'keep/keep' && st.rounds >= 1,
      why: 'Yes: about 22.27 beats 20. The better chance of a sound van next week pays for the five coins.' },
    { text: 'Van: from "keep" for both, update both values twice and read the new pair.',
      check: st => st.video && st.key === 'van' && st.start === 'keep/keep' && st.rounds >= 2,
      why: 'About 28.30 for sound and 23.30 for worn. Each round keeps the better total for each condition.' },
    { text: 'Van: change only the discount until keeping a worn van becomes the best choice.',
      check: st => st.key === 'van' && !st.random && st.otherVideo && st.bestW === 'keep',
      why: 'With a small discount, money in later weeks counts for little, so paying five coins today does not pay back.' },
    { text: 'Battery: choose keep or replace for each condition so that both values are as high as they can be.',
      check: st => st.video && st.key === 'bat' && st.isBest,
      why: 'Keep a fresh battery and replace a weak one: no other policy gives more for either start.' },
  ]);

  // ---------- actions ----------
  function loadCase(k) { stop(); P = { ...CASES[k] }; random = false; pol = { S: 'keep', W: 'keep' }; restart(); draw(); }
  function newData() {
    stop();
    const Es = rnd(4, 10);
    P = { ...CASES.van, label: '', Es, Ew: rnd(0, Es - 2), c: rnd(1, Es), pt: rnd(2, 8), dd: rnd(10, 19) * 5 };
    random = true; pol = { S: 'keep', W: 'keep' }; restart(); draw();
  }
  function restart() { hist = [evalPolicy(pol.S, pol.W)]; logs = []; msg = ''; }
  function edited() { stop(); restart(); draw(); }
  function setPol(k, a) { stop(); pol[k] = a; restart(); draw(); }
  function doRound() {
    if (hist.length > MAXR) { stop(); return; }
    const r = round(cur()); logs.push(r); hist.push({ S: r.S, W: r.W });
  }
  function togglePlay() {
    if (timer) { stop(); draw(); return; }
    msg = '';
    if (hist.length > MAXR) { msg = 'Round limit reached. Press Reset to start again.'; msgOk = false; draw(); return; }
    timer = setInterval(() => {
      doRound();
      if (hist.length > MAXR) { stop(); msg = 'Round limit reached. Press Reset to start again.'; msgOk = false; }
      draw();
    }, Math.round(1000 / speed));
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function guess(a) {
    const r = round(cur());
    if (r.cW === a || Math.abs(r.kW - r.rep) < 1e-9) {
      msg = `Yes! For a ${P.bad} ${P.thing}, ${a} gives ${n2(a === 'keep' ? r.kW : r.rep)} against ${n2(a === 'keep' ? r.rep : r.kW)}.`;
      msgOk = true; doRound();
    } else {
      msg = `Not this time: ${a} gives ${n2(a === 'keep' ? r.kW : r.rep)}, less than ${n2(a === 'keep' ? r.rep : r.kW)}. Include the next ${P.time} too, and try again.`;
      msgOk = false;
    }
    draw();
  }

  // ---------- picture ----------
  const F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': Math.max(o.size || 15, NARROW ? 14 : 0) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO,
  }, txt);
  const G = NARROW
    ? { VW: 400, VH: 440, bS: [6, 40, 186, 170], bW: [208, 40, 186, 170], node: [200, 300], nr: 40, foot: [395, 420] }
    : { VW: 700, VH: 350, bS: [20, 40, 230, 160], bW: [450, 40, 230, 160], node: [350, 262], nr: 44, foot: [334] };
  svg.setAttribute('viewBox', `0 0 ${G.VW} ${G.VH}`);

  function arrow(x1, y1, x2, y2, col, dash, label, lx, ly) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, A = 12;
    const bx = x2 - ux * A, by = y2 - uy * A, out = [
      s('line', { x1, y1, x2: bx, y2: by, stroke: col, 'stroke-width': 3, 'stroke-dasharray': dash ? '7 5' : null }),
      s('polygon', { points: `${x2},${y2} ${bx - uy * A * .55},${by + ux * A * .55} ${bx + uy * A * .55},${by - ux * A * .55}`, fill: col })];
    if (label) out.push(T(lx, ly, label, { fill: col, size: 13, anchor: 'middle' }));
    return out;
  }

  function vanBox(b, key, v) {
    const [x, y, w, hh] = b, k = [], good = key === 'S', col = good ? C.cyan : C.amber;
    k.push(s('rect', { x, y, width: w, height: hh, rx: 14, fill: C.bg, stroke: col, 'stroke-width': 2.5 }));
    k.push(T(x + 12, y + 24, `${(good ? P.good : P.bad).toUpperCase()} ${P.thing.toUpperCase()}`, { fill: col, size: 14 }));
    k.push(T(x + 12, y + 62, `${key} = ${n2(v[key])}`, { fill: GOLD, size: 22 }));
    k.push(T(x + 12, y + 86, pol[key] === 'replace' ? `earns ${P.Es}, costs ${P.c}` : `earns ${good ? P.Es : P.Ew} a ${P.time}`, { fill: SOFT, size: 13, w: 600, font: SANS }));
    if (NARROW) k.push(T(x + 12, y + 108, logs.length ? `after round ${logs.length}` : 'policy value', { fill: C.muted, size: 12, w: 600, font: SANS }));
    else k.push(T(x + w - 10, y + 24, logs.length ? `round ${logs.length}` : 'policy value', { fill: C.muted, size: 12, w: 600, anchor: 'end', font: SANS }));
    ['keep', 'replace'].forEach((a, i) => {
      const bw = (w - 30) / 2, bx = x + 10 + i * (bw + 10), by = y + hh - 52, on = pol[key] === a;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('rect', { x: bx, y: by, width: bw, height: 42, rx: 10, fill: on ? col : C.card, stroke: col, 'stroke-width': 2 }),
        T(bx + bw / 2, by + 27, a === 'keep' ? 'Keep' : 'Replace', { fill: on ? C.bg : col, size: 15, anchor: 'middle' }));
      g.addEventListener('click', () => setPol(key, a));
      k.push(g);
    });
    return k;
  }

  function drawPic() {
    const k = [], v = cur(), [nx, ny] = G.node, R = G.nr;
    const [sx, sy, sw, sh] = G.bS, [wx, wy, ww, wh] = G.bW;
    const pT = P.pt === 5 ? '½' : fmt(p()), qT = P.pt === 5 ? '½' : fmt(q());
    // work node
    k.push(s('circle', { cx: nx, cy: ny, r: R, fill: C.card, stroke: C.cyan, 'stroke-width': 3 }),
      T(nx, ny - 4, `${P.good}`, { fill: C.cyan, size: 13, anchor: 'middle' }),
      T(nx, ny + 14, `work +${P.Es}`, { fill: C.cyan, size: 13, anchor: 'middle' }));
    // sound box -> node (keep or replace both start the work sound), node -> sound (stays), node -> worn (wears)
    const sB = [sx + sw * .3, sy + sh], sB2 = [sx + sw * .7, sy + sh];
    k.push(...arrow(sB[0], sB[1], nx - R * .9, ny - R * .2, C.cyan, pol.S === 'replace'));
    if (P.pt < 10) k.push(...arrow(nx - R * .6, ny - R * .8, sB2[0], sB2[1] + 2, C.cyan, false, qT, (nx + sB2[0]) / 2 - 14, (ny + sB2[1]) / 2 - 2));
    const wB = [wx + ww * .3, wy + wh], wB2 = [wx + ww * .7, wy + wh];
    if (P.pt > 0) k.push(...arrow(nx + R * .6, ny - R * .8, wB[0], wB[1] + 2, C.amber, false, pT, (nx + wB[0]) / 2 + 14, (ny + wB[1]) / 2 - 2));
    if (pol.W === 'replace') k.push(...arrow(wB2[0], wB2[1], nx + R * .9, ny - R * .1, C.pink, true, `−${P.c}`, (wB2[0] + nx) / 2 + 22, (wB2[1] + ny) / 2 + 18));
    else {
      // keep worn: loop over the top of the worn box
      const lx1 = wx + ww * .35, lx2 = wx + ww * .65, top = wy - 2;
      k.push(s('path', { d: `M${lx1} ${top} C ${lx1} ${top - 34}, ${lx2} ${top - 34}, ${lx2} ${top - 8}`, fill: 'none', stroke: C.amber, 'stroke-width': 3 }),
        s('polygon', { points: `${lx2},${top} ${lx2 - 6},${top - 11} ${lx2 + 6},${top - 11}`, fill: C.amber }),
        T(lx2 + 10, top - 16, 'stays', { fill: C.amber, size: 12 }));
    }
    k.push(...vanBox(G.bS, 'S', v), ...vanBox(G.bW, 'W', v));
    // discount strip
    const D1 = R3(P.Es * d()), D2 = R3(P.Ew * d() * d());
    const t1 = `${P.Es} next ${P.time} = ${P.Es} × ${fmt(d())} = ${fmt(D1)} today`;
    const t2 = `${P.Ew} in two ${P.time}s = ${P.Ew} × ${fmt(d())} × ${fmt(d())} = ${fmt(D2)} today`;
    if (G.foot.length === 1) k.push(T(G.VW / 2, G.foot[0], `${t1}  ·  ${t2}`, { fill: GOLD, size: 12, anchor: 'middle', w: 600 }));
    else { k.push(T(G.VW / 2, G.foot[0], t1, { fill: GOLD, size: 12, anchor: 'middle', w: 600 }), T(G.VW / 2, G.foot[1], t2, { fill: GOLD, size: 12, anchor: 'middle', w: 600 })); }
    svg.replaceChildren(...k);
  }

  // ---------- chart ----------
  const CV = NARROW ? { VW: 400, VH: 250 } : { VW: 700, VH: 220 };
  chart.setAttribute('viewBox', `0 0 ${CV.VW} ${CV.VH}`);
  function drawChart(best) {
    const k = [], x0 = 46, x1 = CV.VW - 70, y0 = 20, y1 = CV.VH - 30;
    const vals = hist.flatMap(v => [v.S, v.W]).concat([best.v.S, best.v.W]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 1) { hi += .5; lo -= .5; }
    const pad = (hi - lo) * .12; lo -= pad; hi += pad;
    const span = Math.max(8, hist.length - 1);
    const X = i => x0 + i / span * (x1 - x0), Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0);
    k.push(s('line', { x1: x0, x2: x1, y1, y2: y1, stroke: C.muted }), s('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: C.muted }));
    [lo, (lo + hi) / 2, hi].forEach(v => k.push(T(x0 - 6, Y(v) + 4, fmt(Math.round(v * 10) / 10), { fill: C.muted, size: 12, w: 400, anchor: 'end' })));
    k.push(T(x0, y1 + 20, 'round 0', { fill: C.muted, size: 12, w: 400 }), T(x1, y1 + 20, `round ${span}`, { fill: C.muted, size: 12, w: 400, anchor: 'end' }));
    const lastV = hist[hist.length - 1];
    [['S', C.cyan, best.v.S], ['W', C.amber, best.v.W]].forEach(([key, col, b]) => {
      k.push(s('line', { x1: x0, x2: x1, y1: Y(b), y2: Y(b), stroke: col, 'stroke-dasharray': '5 5', 'stroke-opacity': .55 }));
      const pts = hist.map((v, i) => `${X(i)},${Y(v[key])}`).join(' ');
      k.push(s('polyline', { points: pts, fill: 'none', stroke: col, 'stroke-width': 2.5 }));
      hist.forEach((v, i) => { if (hist.length < 40 || i === hist.length - 1) k.push(s('circle', { cx: X(i), cy: Y(v[key]), r: 3.5, fill: col })); });
      // the higher value gets its label above its point, the lower one below, so they never cover each other
      const lv = lastV[key], ov = lastV[key === 'S' ? 'W' : 'S'], above = lv > ov + 1e-9 || (Math.abs(lv - ov) <= 1e-9 && key === 'S');
      k.push(T(X(hist.length - 1) + 8, Y(lv) + (above ? -4 : 14), `${key} ${n2(lv)}`, { fill: col, size: 12 }));
    });
    k.push(T((x0 + x1) / 2, y1 + 20, 'dashed = best', { fill: C.muted, size: 12, w: 400, anchor: 'middle' }));
    chart.replaceChildren(...k);
  }

  function drawSmall() {
    speedLab.textContent = `Speed: ${speed} ${speed === 1 ? 'round' : 'rounds'} per second`;
    playBtn.textContent = timer ? '⏸ Pause' : '▶ Play';
    counter.textContent = `ROUND ${hist.length - 1}`;
  }

  function draw() {
    drawPic();
    const best = bestPolicy();
    drawChart(best);
    drawSmall();
    const v0 = hist[0], Dd = fmt(d()), g = P.good, b = P.bad;
    const lines = [[`Policy: ${g} → ${pol.S}, ${b} → ${pol.W}`, C.cyan], 'Value of this policy (S, W):'];
    const gS = P.Es - (pol.S === 'replace' ? P.c : 0), gTxt = pol.S === 'replace' ? `${P.Es} − ${P.c}` : `${P.Es}`;
    const terms = () => [dq() ? `${fmt(dq())} × S` : '', dp() ? `${fmt(dp())} × W` : ''].filter(Boolean).map(t => ' + ' + t).join('');
    const times = (c, x) => (c === 1 ? x : `${fmt(c)} ${x}`);
    if (pol.W === 'keep') {
      lines.push(`  W = ${P.Ew} + ${Dd} × W`, `  ${times(R3(1 - d()), 'W')} = ${P.Ew}  →  W = ${n2(v0.W)}`);
      lines.push(`  S = ${gTxt}${terms()}`);
      lines.push(`  ${times(R3(1 - dq()), 'S')} = ${fmt(gS)} + ${n2(dp() * v0.W)}  →  S = ${n2(v0.S)}`);
    } else {
      lines.push(`  S = ${gTxt}${terms()}`, `  W = ${P.Es} − ${P.c}${terms()}`);
      lines.push(`  Solved together: S = ${n2(v0.S)}, W = ${n2(v0.W)}`);
    }
    const r = logs[logs.length - 1];
    if (r) {
      lines.push(' ', [`Round ${logs.length} (old pair ${n2(r.o.S)}, ${n2(r.o.W)}):`, GOLD],
        `  next ${P.time}: ${nextText(r.o)} ≈ ${n2(r.nx)}`,
        [`  ${g}: keep ${P.Es} + ${n2(r.nx)} = ${n2(r.kS)}`, r.cS === 'keep' ? C.green : C.ink],
        [`     replace ${fmt(P.Es - P.c)} + ${n2(r.nx)} = ${n2(r.rep)}`, r.cS === 'replace' ? C.green : C.ink],
        [`  ${b}: keep ${P.Ew} + ${Dd} × ${n2(r.o.W)} = ${n2(r.kW)}`, r.cW === 'keep' ? C.green : C.ink],
        [`     replace ${n2(r.rep)}`, r.cW === 'replace' ? C.green : C.ink],
        [`  New pair: S = ${n2(r.S)}, W = ${n2(r.W)}`, GOLD]);
    }
    if (r) lines.push(['  (worked with unrounded values; shown rounded)', C.muted]);
    const bestNow = Math.abs(v0.S - best.v.S) < 1e-6 && Math.abs(v0.W - best.v.W) < 1e-6;
    lines.push(' ', bestNow ? ['✓ Your policy: no other gives more for either start.', C.green]
      : ['Can another choice do better? Update the values and see.', C.muted]);
    fbox(box, lines);
    note.textContent = `S = value of a ${g} start, W = value of a ${b} start. Discount ${Dd}: money one ${P.time} away counts ${Dd} of today's money. A ${g} ${P.thing}'s chance to wear: ${chanceText()}; a kept ${b} one stays ${b}.`;

    caseBtns.forEach(bt => { bt.className = 'sim-btn ' + (!random && bt.dataset.k === P.key ? 'go' : 'ghost'); });
    steppers.forEach(x => {
      x.val.textContent = String(x.show(P[x.key]));
      if (x.key === 'Es') x.lab.textContent = `${g[0].toUpperCase() + g.slice(1)} earns`;
      if (x.key === 'Ew') x.lab.textContent = `${b[0].toUpperCase() + b.slice(1)} earns`;
    });
    const polRow = (row, key, name) => row.replaceChildren(h('span', { style: { fontWeight: 650, flex: '1 1 8rem' } }, `${name} ${P.thing}:`),
      ...['keep', 'replace'].map(a => btn(a === 'keep' ? 'Keep' : 'Replace', () => setPol(key, a), pol[key] === a ? 'go' : 'ghost')));
    polRow(polRowS, 'S', g[0].toUpperCase() + g.slice(1)); polRow(polRowW, 'W', b[0].toUpperCase() + b.slice(1));

    if (!timer && hist.length <= MAXR) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: in the next round, what wins for a ${b} ${P.thing}?`),
        btn('Keep', () => guess('keep')), btn('Replace', () => guess('replace')));
    } else guessRow.style.display = 'none';
    fb.textContent = msg; fb.style.color = msgOk ? C.green : C.pink; fb.style.display = msg ? '' : 'none';

    const other = !random && ['Es', 'Ew', 'c', 'pt'].every(k => P[k] === CASES[P.key][k]);
    const bv = best.v, isBest = Math.abs(v0.S - bv.S) < 1e-6 && Math.abs(v0.W - bv.W) < 1e-6;
    chal.update({ video: isVideo(), otherVideo: other, key: P.key, random, start: `${pol.S}/${pol.W}`, rounds: logs.length, bestW: best.aW, isBest });
  }

  restart();
  draw();
  return () => stop();
}
