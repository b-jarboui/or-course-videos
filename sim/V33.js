// V33 Try it: Project scheduling part 2. Critical path and float.
// The learner uses the same laboratory as the video (L=2, W=4, B=3, I=1) and the school hall (H=1, D=2, S=1, T=5, C=1).
// They can change durations, make a team start late (with buttons or by dragging a bar), reveal the passes step by step,
// run random trials, and solve three self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, challenges } = kit;
  const ORANGE = '#fb923c', BLUE = '#60a5fa', WHITE = '#dfe6ff';
  const MONO = 'Consolas, monospace', SANS = '"Segoe UI", Arial, sans-serif';

  const CASES = {
    lab: { first: 'B', jobs: [
      { id: 'L', name: 'layout',     short: 'layout',  d: 2, preds: [],         col: WHITE,  gx: 0, gy: 1 },
      { id: 'W', name: 'wiring',     short: 'wiring',  d: 4, preds: ['L'],      col: BLUE,   gx: 1, gy: 0 },
      { id: 'B', name: 'benches',    short: 'benches', d: 3, preds: ['L'],      col: ORANGE, gx: 1, gy: 2 },
      { id: 'I', name: 'inspection', short: 'inspect', d: 1, preds: ['W', 'B'], col: WHITE,  gx: 2, gy: 1 },
    ] },
    school: { first: 'D', jobs: [
      { id: 'H', name: 'prepare hall', short: 'hall',     d: 1, preds: [],         col: WHITE,  gx: 0,   gy: 1 },
      { id: 'D', name: 'decorate',     short: 'decorate', d: 2, preds: ['H'],      col: ORANGE, gx: 1,   gy: 0 },
      { id: 'S', name: 'signs',        short: 'signs',    d: 1, preds: ['D'],      col: ORANGE, gx: 2,   gy: 0 },
      { id: 'T', name: 'sound (tech)', short: 'sound',    d: 5, preds: ['H'],      col: BLUE,   gx: 1.5, gy: 2 },
      { id: 'C', name: 'final check',  short: 'check',    d: 1, preds: ['S', 'T'], col: WHITE,  gx: 3,   gy: 1 },
    ] },
  };

  let caseId = 'lab', dur = {}, late = {}, sel = 'B', level = 3;
  const jobs = () => CASES[caseId].jobs;
  const days = n => `${n} day${n === 1 ? '' : 's'}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, BW = NARROW ? 120 : 150, BH = 108;
  const LBL = NARROW ? 14 : 15, TS = NARROW ? 14 : 15.6, TB = NARROW ? 14 : 16.8; // small labels, kept at least 12 px on screen
  const uid = 'v33' + Math.random().toString(36).slice(2, 7);

  const net = s('svg', { viewBox: `0 0 ${VW} 360`, role: 'img', 'aria-label': 'Project network' });
  const gan = s('svg', { viewBox: `0 0 ${VW} 260`, role: 'img', 'aria-label': 'Time line of the jobs' });
  net.style.touchAction = 'pan-y';
  gan.style.touchAction = 'pan-y';

  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const durLabel = h('span', { class: 'sim-note', style: { margin: 0, fontWeight: 650 } });
  const lateLabel = h('span', { class: 'sim-note', style: { margin: 0, fontWeight: 650 } });
  const picker = h('div', { class: 'sim-row' });
  let pickBtns = [];

  const caseBtns = {
    lab: btn('Laboratory (video)', () => setCase('lab')),
    school: btn('School hall (video)', () => setCase('school')),
  };
  const LEVELS = ['Hide times', 'Forward pass →', '← Backward pass', 'Float & critical path'];
  const lvBtns = LEVELS.map((t, i) => btn(t, () => { level = i; draw(); }));

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: critical path and float'),
    h('p', { class: 'sub' }, 'Tap a job. Change its days, or make its team start late. The opening day, the float and the critical path change at once.'),
    h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.8rem' } }, caseBtns.lab, caseBtns.school),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' }, net,
          h('div', { class: 'sim-note' }, 'ES / EF = earliest start / finish. LS / LF = latest start / finish. TF = total float. FF = free float.'),
          picker,
          h('div', { class: 'sim-row' },
            btn('− 1 day', () => chDur(-1)), btn('+ 1 day', () => chDur(1)), durLabel),
          h('div', { class: 'sim-row' },
            btn('Start sooner', () => chLate(-1)), btn('Start 1 day later', () => chLate(1)), lateLabel),
          h('div', { class: 'sim-row' }, ...lvBtns)),
        h('div', { class: 'sim-card' },
          h('div', { style: { fontWeight: 700, marginBottom: '.4rem' } }, 'Time line in days. Drag a bar to the right to start it late.'),
          gan,
          h('div', { class: 'sim-row' },
            btn('Random durations', randomDur),
            btn('A team is late (random)', randomLate),
            btn('Video question: B = 5 days', videoQuestion, 'go'),
            btn('Start again', () => setCase(caseId))))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Laboratory: make the bench team (B) start late, as late as you can. The lab must still open on day 7.',
      check: st => st.caseId === 'lab' && st.durs === '2,4,3,1' && st.lates === '0,0,1,0' && st.opening === 7,
      why: 'Yes! B can start 1 day late, because its total float is 3 − 2 = 1. With 2 days late, the lab opens on day 8.' },
    { text: 'Laboratory: change only the bench duration (B) to make TWO critical paths.',
      check: st => st.caseId === 'lab' && st.durs === '2,4,4,1' && st.noLate,
      why: 'Right! With B = 4 days, both paths take 2 + 4 + 1 = 7 days. Both are critical, and no team has spare time.' },
    { text: 'Press “School hall”. Make decorating (D) start late, so the signs team (S) must wait. The hall must still open on day 7.',
      check: st => st.caseId === 'school' && st.durs === '1,2,1,5,1' && st.lateD >= 1 && st.pushedS && st.opening === 7,
      why: 'Well done! D has 0 free float, so S is pushed later. But D has 2 days of total float, so the opening stays on day 7.' },
  ]);

  // ---------- calculations ----------
  function compute() {
    const J = jobs(), r = {};
    for (const j of J) r[j.id] = { j, d: dur[j.id], succ: J.filter(k => k.preds.includes(j.id)).map(k => k.id) };
    for (const j of J) {
      const x = r[j.id];
      x.ES = j.preds.length ? Math.max(...j.preds.map(p => r[p].EF)) : 0;
      x.EF = x.ES + x.d;
      x.ready = j.preds.length ? Math.max(...j.preds.map(p => r[p].aF)) : 0;
      x.aS = x.ready + late[j.id];
      x.aF = x.aS + x.d;
    }
    const end = Math.max(...J.map(j => r[j.id].EF));
    const opening = Math.max(...J.map(j => r[j.id].aF));
    for (const j of [...J].reverse()) {
      const x = r[j.id];
      x.LF = x.succ.length ? Math.min(...x.succ.map(k => r[k].LS)) : end;
      x.LS = x.LF - x.d;
      x.TF = x.LS - x.ES;
      x.nextES = x.succ.length ? Math.min(...x.succ.map(k => r[k].ES)) : end;
      x.FF = x.nextES - x.EF;
    }
    const raw = [];
    const walk = (id, acc) => { const a = acc.concat(id); if (!r[id].succ.length) raw.push(a); else r[id].succ.forEach(n => walk(n, a)); };
    J.filter(j => !j.preds.length).forEach(j => walk(j.id, []));
    const critEdges = new Set();
    const paths = raw.map(ids => {
      const len = ids.reduce((t, id) => t + r[id].d, 0), crit = len === end;
      if (crit) ids.forEach((id, i) => { if (i) critEdges.add(ids[i - 1] + '>' + id); });
      return { ids, len, crit };
    });
    return { r, end, opening, paths, critEdges };
  }

  // ---------- actions ----------
  function setCase(id) {
    caseId = id; dur = {}; late = {};
    jobs().forEach(j => { dur[j.id] = j.d; late[j.id] = 0; });
    sel = CASES[id].first; level = 3;
    buildPicker(); draw();
  }
  function buildPicker() {
    pickBtns = jobs().map(j => btn(`${j.id} · ${j.name}`, () => { sel = j.id; draw(); }));
    picker.replaceChildren(...pickBtns);
  }
  function chDur(d) { dur[sel] = clamp(dur[sel] + d, 1, 8); draw(); }
  function chLate(d) { late[sel] = clamp(late[sel] + d, 0, 8); draw(); }
  function randomDur() {
    jobs().forEach(j => { dur[j.id] = rnd(1, 6); late[j.id] = 0; });
    draw();
  }
  function randomLate() {
    const J = jobs();
    J.forEach(j => { late[j.id] = 0; });
    const j = J[rnd(0, J.length - 1)];
    late[j.id] = rnd(1, 3); sel = j.id;
    draw();
  }
  function videoQuestion() {
    if (caseId !== 'lab') { caseId = 'lab'; buildPicker(); }
    dur = { L: 2, W: 4, B: 5, I: 1 }; late = { L: 0, W: 0, B: 0, I: 0 };
    sel = 'B'; level = 0; draw();
  }

  // ---------- pointer helpers ----------
  const toSvg = (svg, e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  let netPos = [], G = null, drag = null;

  net.addEventListener('pointerdown', e => {
    const p = toSvg(net, e);
    const hit = netPos.find(q => Math.abs(p.x - q.x) <= BW / 2 + 4 && Math.abs(p.y - q.y) <= BH / 2 + 4);
    if (hit) { sel = hit.id; draw(); }
  });

  gan.addEventListener('pointerdown', e => {
    if (!G) return;
    const p = toSvg(gan, e), i = Math.floor((p.y - G.top) / G.row), J = jobs();
    if (i < 0 || i >= J.length) return;
    sel = J[i].id;
    const x = G.m.r[sel], day = (p.x - G.x0) / G.dw;
    if (day >= x.aS - 0.4 && day <= x.aF + 0.4) { drag = { id: sel, grab: day - x.aS }; gan.setPointerCapture(e.pointerId); }
    draw();
  });
  gan.addEventListener('pointermove', e => {
    if (!drag || !G) return;
    const p = toSvg(gan, e), day = (p.x - G.x0) / G.dw, x = G.m.r[drag.id];
    const nl = clamp(Math.round(day - drag.grab) - x.ready, 0, 8);
    if (nl !== late[drag.id]) { late[drag.id] = nl; draw(); }
  });
  const stop = () => { drag = null; };
  gan.addEventListener('pointerup', stop);
  gan.addEventListener('pointercancel', stop);

  // ---------- network drawing ----------
  function drawNet(m) {
    const J = jobs(), maxGx = Math.max(...J.map(j => j.gx));
    const VH = NARROW ? 70 + maxGx * 140 + 64 : 360;
    net.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const pos = j => NARROW ? { x: 72 + j.gy * 128, y: 70 + j.gx * 140 } : { x: 80 + j.gx * (540 / maxGx), y: 72 + j.gy * 108 };
    const mk = (id, col) => s('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 13, markerHeight: 13, markerUnits: 'userSpaceOnUse', orient: 'auto' },
      s('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }));
    const k = [s('defs', {}, mk(uid + 'm', C.muted), mk(uid + 'g', C.amber))];
    const crit = level >= 3;

    for (const j of J) for (const pId of j.preds) {
      const a = pos(m.r[pId].j), b = pos(j), ce = crit && m.critEdges.has(pId + '>' + j.id);
      const e = NARROW
        ? { x1: a.x, y1: a.y + BH / 2, x2: b.x, y2: b.y - BH / 2 - 2 }
        : { x1: a.x + BW / 2, y1: a.y, x2: b.x - BW / 2 - 2, y2: b.y };
      k.push(s('line', { ...e, stroke: ce ? C.amber : C.muted, 'stroke-width': ce ? 4.5 : 2, 'marker-end': `url(#${uid}${ce ? 'g' : 'm'})` }));
    }

    const cell = (cx, y, lab, val, col, on) => s('text', { x: cx, y, 'text-anchor': 'middle', 'font-family': MONO },
      s('tspan', { fill: C.muted, 'font-size': LBL }, lab + ' '),
      s('tspan', { fill: on ? col : C.muted, 'font-size': 18, 'font-weight': 700 }, on ? String(val) : '?'));

    for (const j of J) {
      const x = m.r[j.id], p = pos(j), x0 = p.x - BW / 2, y0 = p.y - BH / 2;
      const isC = crit && x.TF === 0, isSel = j.id === sel, c1 = x0 + BW / 4, c2 = x0 + 3 * BW / 4;
      if (isSel) k.push(s('rect', { x: x0 - 6, y: y0 - 6, width: BW + 12, height: BH + 12, rx: 16, fill: '#ffffff', 'fill-opacity': .08, stroke: '#ffffff', 'stroke-opacity': .55, 'stroke-width': 1.5 }));
      k.push(
        s('rect', { x: x0, y: y0, width: BW, height: BH, rx: 12, fill: C.bg, stroke: isC ? C.amber : j.col, 'stroke-width': isC ? 3.5 : 1.6 }),
        s('text', { x: x0 + 9, y: y0 + 21, 'font-family': SANS },
          s('tspan', { fill: j.col, 'font-size': 18, 'font-weight': 800 }, j.id),
          NARROW ? null : s('tspan', { fill: C.muted, 'font-size': 14, dx: 5 }, j.short)),
        s('text', { x: x0 + BW - 9, y: y0 + 21, 'text-anchor': 'end', fill: C.ink, 'font-size': 15, 'font-weight': 700, 'font-family': MONO }, days(x.d)),
        s('line', { x1: x0 + 6, x2: x0 + BW - 6, y1: y0 + 30, y2: y0 + 30, stroke: C.line }),
        cell(c1, y0 + 54, 'ES', x.ES, C.cyan, level >= 1), cell(c2, y0 + 54, 'EF', x.EF, C.cyan, level >= 1),
        cell(c1, y0 + 79, 'LS', x.LS, C.amber, level >= 2), cell(c2, y0 + 79, 'LF', x.LF, C.amber, level >= 2),
        s('line', { x1: x0 + 6, x2: x0 + BW - 6, y1: y0 + 86, y2: y0 + 86, stroke: C.line }),
        cell(c1, y0 + 103, 'TF', x.TF, C.green, level >= 3), cell(c2, y0 + 103, 'FF', x.FF, C.green, level >= 3));
    }
    net.replaceChildren(...k);
    netPos = J.map(j => ({ id: j.id, ...pos(j) }));
  }

  // ---------- time line drawing ----------
  function drawGantt(m) {
    const J = jobs(), n = J.length, ROW = 40, TOP = 30, X0 = NARROW ? 46 : 64, X1 = VW - 14;
    const VH = TOP + n * ROW + 34;
    gan.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const k = [];
    if (level < 1) {
      G = null;
      k.push(s('text', { x: VW / 2, y: VH / 2, 'text-anchor': 'middle', fill: C.muted, 'font-size': NARROW ? 16 : 18, 'font-family': SANS },
        'Press “Forward pass →” to see the time line.'));
      gan.replaceChildren(...k);
      return;
    }
    const maxDay = Math.max(8, m.opening + 2);
    const dw = (X1 - X0) / maxDay, X = d => X0 + d * dw, yb = TOP + n * ROW;
    const tick = maxDay > 24 ? 5 : maxDay > 13 ? 2 : 1;
    for (let d = 0; d <= maxDay; d++) {
      k.push(s('line', { x1: X(d), x2: X(d), y1: TOP, y2: yb, stroke: C.line }));
      if (d % tick === 0) k.push(s('text', { x: X(d), y: yb + 20, fill: C.muted, 'font-size': TB, 'text-anchor': 'middle', 'font-family': MONO }, d));
    }
    k.push(s('text', { x: X0 - 10, y: yb + 20, fill: C.muted, 'font-size': TS, 'text-anchor': 'end', 'font-family': SANS }, 'day'));

    J.forEach((j, i) => {
      const x = m.r[j.id], y = TOP + i * ROW, cy = y + ROW / 2, bh = 24, w = x.d * dw;
      if (j.id === sel) k.push(s('rect', { x: 4, y: y + 2, width: VW - 8, height: ROW - 4, rx: 8, fill: '#ffffff', 'fill-opacity': .06 }));
      k.push(s('text', { x: X0 - 12, y: cy + 6, fill: j.col, 'font-size': 17, 'font-weight': 800, 'text-anchor': 'end', 'font-family': SANS }, j.id));
      if (level >= 3 && x.TF > 0)
        k.push(s('rect', { x: X(x.ES), y: cy - bh / 2 - 4, width: (x.LF - x.ES) * dw, height: bh + 8, rx: 6, fill: j.col, 'fill-opacity': .1, stroke: j.col, 'stroke-opacity': .6, 'stroke-dasharray': '5 4' }));
      if (x.aS !== x.ES)
        k.push(s('rect', { x: X(x.ES), y: cy - bh / 2, width: w, height: bh, rx: 5, fill: 'none', stroke: C.muted, 'stroke-dasharray': '4 4', 'stroke-width': 1.5 }));
      k.push(s('rect', { x: X(x.aS), y: cy - bh / 2, width: w, height: bh, rx: 5, fill: j.col, 'fill-opacity': .88 }));
      const lbl = `${x.aS}–${x.aF}`;
      k.push(w >= 34
        ? s('text', { x: X(x.aS) + w / 2, y: cy + 5, fill: '#06202a', 'font-size': TS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': MONO }, lbl)
        : s('text', { x: X(x.aF) + 4, y: cy + 5, fill: j.col, 'font-size': TS, 'font-weight': 700, 'font-family': MONO }, lbl));
    });

    const late7 = m.opening > m.end;
    if (late7) {
      k.push(s('line', { x1: X(m.end), x2: X(m.end), y1: TOP - 8, y2: yb, stroke: C.muted, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
        s('text', { x: X(m.end) - 4, y: TOP - 12, fill: C.muted, 'font-size': TS, 'text-anchor': 'end', 'font-family': MONO }, `plan ${m.end}`));
    }
    const oc = late7 ? C.pink : C.green;
    k.push(s('line', { x1: X(m.opening), x2: X(m.opening), y1: TOP - 8, y2: yb, stroke: oc, 'stroke-width': 3 }),
      s('text', { x: X(m.opening) + 4, y: TOP - 12, fill: oc, 'font-size': TB, 'font-weight': 700, 'font-family': MONO }, `OPEN ${m.opening}`));
    gan.replaceChildren(...k);
    G = { m, x0: X0, dw, top: TOP, row: ROW };
  }

  // ---------- messages ----------
  const HINT = [
    'Times are hidden. Do the forward pass on paper: add each duration, take the LARGEST time when arrows meet. Then press “Forward pass →”.',
    'Now the backward pass: start at the opening day, subtract each duration, take the SMALLEST time when arrows split. Then press “← Backward pass”.',
    'Last step: total float = LS − ES. Free float = next ES − EF. Then press “Float & critical path”.',
  ];
  function status(m) {
    const J = jobs(), r = m.r, lateJ = J.filter(j => late[j.id] > 0);
    const crit = m.paths.filter(p => p.crit).map(p => p.ids.join('→')).join(' and ');
    if (!lateJ.length) return [C.green, `Opening day: ${m.end}.`,
      `Critical path${m.paths.filter(p => p.crit).length > 1 ? 's' : ''}: ${crit}. These jobs have 0 total float.`];
    if (m.opening > m.end) {
      const over = lateJ.filter(j => late[j.id] > r[j.id].TF);
      return [C.pink, `✗ Too late! The opening moves from day ${m.end} to day ${m.opening}.`,
        over.length ? over.map(j => `${j.id} starts ${days(late[j.id])} late, but its total float is only ${days(r[j.id].TF)}.`).join(' ')
          : 'Each late start fits its own float, but they add up on one branch. The spare time is shared.'];
    }
    const pushed = J.filter(j => r[j.id].ready > r[j.id].ES);
    if (pushed.length) return [C.amber, `✓ Still opens on day ${m.end}, but ${pushed.map(j => j.id).join(', ')} must wait.`,
      pushed.map(j => `${j.id} can start only on day ${r[j.id].ready}, not day ${r[j.id].ES}.`).join(' ') +
      ' A late start used more than its free float, but not more than its total float.'];
    return [C.green, `✓ Safe: no other team moves. Still opens on day ${m.end}.`,
      lateJ.map(j => `${j.id} used ${late[j.id]} of its ${days(r[j.id].FF)} of free float.`).join(' ')];
  }

  // ---------- main draw ----------
  function draw() {
    const m = compute(), J = jobs(), r = m.r, x = r[sel], j = x.j;
    drawNet(m); drawGantt(m);

    Object.entries(caseBtns).forEach(([id, b]) => { b.className = 'sim-btn ' + (id === caseId ? 'go' : 'ghost'); });
    lvBtns.forEach((b, i) => { b.className = 'sim-btn ' + (i === level ? 'go' : i < level ? '' : 'ghost'); });
    pickBtns.forEach((b, i) => { b.className = 'sim-btn ' + (J[i].id === sel ? 'go' : ''); });
    durLabel.textContent = `${j.id} (${j.name}) takes ${days(dur[sel])}.`;
    lateLabel.textContent = late[sel] ? `${j.id} starts ${days(late[sel])} late.` : `${j.id} starts on time.`;

    const lines = [[`Job ${j.id} · ${j.name} · ${days(x.d)}`, j.col]];
    if (level < 1) lines.push(['ES = ?   EF = ?', C.muted], ['Opening day = ?', C.muted]);
    else {
      lines.push([j.preds.length === 0 ? 'ES = 0 (first job)' : j.preds.length === 1 ? `ES = EF(${j.preds[0]}) = ${x.ES}`
        : `ES = max(${j.preds.map(p => r[p].EF).join(', ')}) = ${x.ES}`, C.cyan],
        [`EF = ${x.ES} + ${x.d} = ${x.EF}`, C.cyan]);
      if (level >= 2) lines.push(
        [!x.succ.length ? `LF = opening = ${m.end}` : x.succ.length === 1 ? `LF = LS(${x.succ[0]}) = ${x.LF}`
          : `LF = min(${x.succ.map(q => r[q].LS).join(', ')}) = ${x.LF}`, C.amber],
        [`LS = ${x.LF} − ${x.d} = ${x.LS}`, C.amber]);
      if (level >= 3) lines.push(
        [`TF = LS − ES = ${x.LS} − ${x.ES} = ${x.TF}`, C.green],
        [!x.succ.length ? `FF = ${m.end} − ${x.EF} = ${x.FF}` : x.succ.length === 1 ? `FF = ES(${x.succ[0]}) − EF = ${x.nextES} − ${x.EF} = ${x.FF}`
          : `FF = min(${x.succ.map(q => r[q].ES).join(', ')}) − ${x.EF} = ${x.FF}`, C.green]);
      if (late[sel]) lines.push([`Late ${days(late[sel])}: starts day ${x.aS}`, ORANGE]);
      lines.push(' ');
      if (level >= 3) {
        lines.push('Paths:');
        m.paths.forEach(p => lines.push([`${p.ids.join('→')} = ${p.ids.map(id => r[id].d).join('+')} = ${p.len}${p.crit ? ' ★' : ''}`, p.crit ? C.amber : C.ink]));
        lines.push(['★ = critical path (longest)', C.muted]);
      } else lines.push([`Opening day = ${m.end}`, C.cyan]);
      if (J.some(q => late[q.id] > 0)) lines.push([`With late starts: open day ${m.opening}`, m.opening > m.end ? C.pink : C.green]);
    }
    fbox(box, lines);

    let head, detail, col;
    if (level < 1) { col = C.muted; head = 'Opening day: ?'; detail = HINT[0]; }
    else {
      const st = status(m);
      col = st[0]; head = st[1]; detail = level >= 3 ? st[2] : HINT[level];
    }
    note.replaceChildren(
      h('div', { style: { color: col, fontWeight: 700, fontSize: '1.05rem' } }, head),
      h('div', { style: { marginTop: '.3rem' } }, detail));

    chal.update({
      caseId,
      durs: J.map(q => dur[q.id]).join(),
      lates: J.map(q => late[q.id]).join(),
      noLate: J.every(q => late[q.id] === 0),
      lateD: late.D || 0,
      pushedS: caseId === 'school' && r.S.ready > r.S.ES,
      opening: m.opening,
      end: m.end,
    });
  }

  setCase('lab');
  return () => { drag = null; };
}