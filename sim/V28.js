export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;

  // Same network shape as the video. Road map: S, A, B, T. Warehouse: P, R, Q, D.
  const E = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]];
  const NETS = {
    road: { names: ['S', 'A', 'B', 'T'], w: [2, 5, 1, 6, 2], label: 'Road map (S → T)', word: 'junction' },
    wh:   { names: ['P', 'R', 'Q', 'D'], w: [2, 4, 1, 6, 2], label: 'Warehouse (P → D)', word: 'station' },
  };
  const ROUTES = [[0, 1, 3], [0, 2, 3], [0, 1, 2, 3]];
  const INF = Infinity, L = x => (x === INF ? '∞' : String(x)), GOLD = '#ffd166';

  let net = 'road', w = NETS.road.w.slice(), closed = [false, false, false, false, false];
  let sel = 0, stepK = INF, msg = '', msgOk = true;
  const N = () => NETS[net].names;
  const edgeOf = (a, b) => E.findIndex(([x, y]) => x === a && y === b);

  // UI
  const svg = s('svg', { viewBox: '0 0 700 440', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const netBtns = Object.keys(NETS).map(k => { const b = btn(NETS[k].label, () => setNet(k)); b.dataset.k = k; return b; });
  const closeBtn = btn('Close road', () => { closed[sel] = !closed[sel]; edited(); });
  const nextBtn = btn('Next step ›', next, 'go');
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: find the quickest route'),
    h('p', { class: 'sub' }, 'Arrows are one-way roads. Numbers are minutes. Tap a number to change it.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...netBtns),
        svg,
        h('div', { class: 'sim-row' },
          pill('✓ final', C.green), pill('✎ can change', C.amber), pill('∞ not found yet', C.muted), pill('gold road = quickest', GOLD)),
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' },
          btn('−1 min', () => bump(-1)), btn('+1 min', () => bump(1)), closeBtn,
          btn('Other road ›', () => { sel = (sel + 1) % E.length; draw(); })),
        h('div', { class: 'sim-row' },
          btn('Step by step', startSteps), nextBtn,
          btn('Show the answer', () => { stepK = INF; msg = ''; draw(); })),
        guessRow, guessFb,
        h('div', { class: 'sim-row' },
          btn('Random times', random), btn('Start again', () => setNet(net)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Road map: change road times so that S → B → T is the quickest route (faster than the other two).',
      check: st => st.net === 'road' && st.rt[1].t < st.rt[0].t && st.rt[1].t < st.rt[2].t,
      why: 'Yes! The road through B now has the smallest total time. Look at "All routes": its time is the smallest.' },
    { text: 'Warehouse: workers repair R → Q. Make it 5 minutes. Then press "Step by step" and "Next step" until D is final.',
      check: st => st.net === 'wh' && st.nClosed === 0 && st.w.join() === '2,4,5,6,2' && st.viaSteps,
      why: 'Well done! 2 + 5 = 7 is not smaller than 4, so Q keeps 4 (from P). The new route P → Q → D takes 6 minutes.' },
    { text: 'Close exactly 2 roads so that the end (T or D) can never be reached.',
      check: st => st.nNotReach && st.nClosed === 2,
      why: 'Right! No arrow path leads to the end, so its label stays ∞. Dijkstra stops: no reachable junction is left.' },
  ]);

  // Geometry (phone gets a narrower drawing so text stays big)
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = NARROW ? 470 : 440, FS = NARROW ? 1.1 : 1;
  const P = NARROW ? [[36, 235], [200, 130], [200, 345], [364, 235]] : [[80, 225], [350, 120], [350, 330], [620, 225]];
  const R = NARROW ? 24 : 30, CW = NARROW ? 82 : 104, CH = NARROW ? 58 : 60;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const cardXY = i => {
    const [x, y] = P[i];
    if (i === 1) return [x - CW / 2, y - R - 10 - CH];
    if (i === 2) return [x - CW / 2, y + R + 10];
    const cx = Math.min(VW - CW / 2 - 3, Math.max(CW / 2 + 3, x));
    return [cx - CW / 2, y + R + (NARROW ? 22 : 18)];
  };

  // Dijkstra, stopped after maxSteps "settle" actions
  const pick = (lab, done) => {
    let u = -1;
    for (let i = 0; i < 4; i++) if (!done[i] && lab[i] < INF && (u < 0 || lab[i] < lab[u])) u = i;
    return u;
  };
  function run(maxSteps) {
    const lab = [0, INF, INF, INF], pred = [-1, -1, -1, -1], done = [false, false, false, false];
    let steps = 0, last = null, finished = false;
    for (;;) {
      const u = pick(lab, done);
      if (u < 0) { finished = true; break; }
      if (steps >= maxSteps) break;
      done[u] = true; steps++;
      const checks = [];
      E.forEach(([a, b], e) => {
        if (a !== u) return;
        if (closed[e]) { checks.push({ e, kind: 'closed' }); return; }
        if (done[b]) { checks.push({ e, kind: 'final' }); return; }
        const t = lab[u] + w[e], old = lab[b];
        if (t < old) { lab[b] = t; pred[b] = u; checks.push({ e, kind: 'better', t, old }); }
        else checks.push({ e, kind: 'keep', t, old });
      });
      last = { u, checks };
    }
    return { lab, pred, done, steps, finished, last };
  }
  const routeOf = res => {
    if (res.lab[3] === INF || !res.done[3]) return null;
    const r = [3];
    while (r[0] !== 0) r.unshift(res.pred[r[0]]);
    return r;
  };
  const routeTimes = () => ROUTES.map(r => {
    const parts = []; let ok = true;
    for (let j = 1; j < r.length; j++) { const e = edgeOf(r[j - 1], r[j]); if (closed[e]) ok = false; parts.push(w[e]); }
    return { r, parts, t: ok ? parts.reduce((a, b) => a + b, 0) : INF };
  });

  // Actions
  function setNet(k) { net = k; w = NETS[k].w.slice(); closed = closed.map(() => false); stepK = INF; msg = ''; draw(); }
  function edited() { if (stepK !== INF) stepK = 0; msg = ''; draw(); }
  function bump(d) { closed[sel] = false; w[sel] = Math.max(0, Math.min(15, w[sel] + d)); edited(); }
  function random() { w = w.map(() => rnd(1, 9)); closed = closed.map(() => false); edited(); }
  function startSteps() { stepK = 0; msg = ''; draw(); }
  function next() { stepK = stepK === INF ? 0 : stepK + 1; msg = ''; draw(); }
  function guess(i) {
    const cur = run(stepK), nx = pick(cur.lab, cur.done), n = N();
    if (cur.lab[i] < INF && cur.lab[i] === cur.lab[nx]) {
      msg = `Yes! ${n[i]} has the smallest label (${cur.lab[i]}).` + (i !== nx ? ` It is a tie: we settle ${n[nx]} first.` : '');
      msgOk = true; stepK++;
    } else {
      msg = cur.lab[i] === INF ? `Not ${n[i]}: ∞ means no route found yet. Try again.`
        : `Not ${n[i]}: ${cur.lab[i]} is not the smallest label. Try again.`;
      msgOk = false;
    }
    draw();
  }

  function resultLines(res, all) {
    const n = N(), t = res.lab[3], r = routeOf(res), out = [];
    if (t === INF) out.push([`No route ${n[0]} → ${n[3]}.`, C.pink], [`${n[3]} stays ∞.`, C.pink]);
    else out.push([`Quickest: ${t} min`, C.green], [`Route: ${r.map(i => n[i]).join(' → ')}`, GOLD]);
    if (all) {
      out.push('\u00a0', 'All routes:');
      routeTimes().forEach(x => {
        const name = x.r.map(i => n[i]).join('→');
        out.push(x.t === INF ? [`${name}  closed`, C.muted]
          : [`${name}  ${x.parts.join('+')} = ${x.t}${x.t === t ? ' ✓' : ''}`, x.t === t ? GOLD : C.ink]);
      });
    }
    return out;
  }

  function draw() {
    const n = N(), answer = stepK === INF;
    const full = run(INF), cur = answer ? full : run(stepK);
    const route = routeOf(cur);
    const routeEdges = new Set();
    if (route) for (let j = 1; j < route.length; j++) routeEdges.add(edgeOf(route[j - 1], route[j]));
    const checks = !answer && cur.last ? cur.last.checks : [];
    const checked = new Set(checks.map(c => c.e));
    const improved = new Set(checks.filter(c => c.kind === 'better').map(c => E[c.e][1]));
    const k = [];

    // Roads
    E.forEach(([a, b], e) => {
      const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const sx = x1 + ux * (R + 3), sy = y1 + uy * (R + 3), ex = x2 - ux * (R + 4), ey = y2 - uy * (R + 4), AH = 16 * FS;
      const bx = ex - ux * AH, by = ey - uy * AH;
      const onRoute = routeEdges.has(e), isChk = checked.has(e);
      const col = closed[e] ? '#4a5578' : onRoute ? GOLD : isChk ? C.cyan : '#8fa0c8';
      const g = s('g', { style: 'cursor:pointer' });
      if (e === sel) g.append(s('line', { x1: sx, y1: sy, x2: ex, y2: ey, stroke: C.pink, 'stroke-opacity': .35, 'stroke-width': 18, 'stroke-linecap': 'round' }));
      g.append(
        s('line', { x1: sx, y1: sy, x2: ex, y2: ey, stroke: C.bg, 'stroke-opacity': 0.01, 'stroke-width': 34 }),
        s('line', { x1: sx, y1: sy, x2: bx, y2: by, stroke: col, 'stroke-width': onRoute ? 7 : isChk ? 5 : 3, 'stroke-dasharray': closed[e] ? '8 7' : null, 'stroke-linecap': 'round' }),
        s('polygon', { points: `${ex},${ey} ${bx - uy * AH * .6},${by + ux * AH * .6} ${bx + uy * AH * .6},${by - ux * AH * .6}`, fill: col }));
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, PW = 48 * FS, PH = 34 * FS;
      const tc = closed[e] ? C.pink : onRoute ? GOLD : isChk ? C.cyan : C.ink;
      g.append(
        s('rect', { x: mx - PW / 2, y: my - PH / 2, width: PW, height: PH, rx: PH / 2, fill: C.bg, stroke: e === sel ? C.pink : tc, 'stroke-width': e === sel ? 3 : 1.5 }),
        s('text', { x: mx, y: my + 7 * FS, fill: tc, 'font-size': 20 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' }, closed[e] ? '✕' : String(w[e])));
      g.addEventListener('click', () => { sel = e; draw(); });
      k.push(g);
    });

    // A little car drives along the quickest route
    if (route) {
      const d = 'M' + route.map(i => P[i].join(' ')).join(' L');
      k.push(s('circle', { r: 9 * FS, fill: GOLD, stroke: C.bg, 'stroke-width': 3 },
        s('animateMotion', { dur: `${route.length}s`, repeatCount: 'indefinite', path: d })));
    }

    // Junctions and label cards
    P.forEach(([x, y], i) => {
      const st = cur.done[i] ? 'final' : cur.lab[i] < INF ? 'tent' : 'none';
      const col = st === 'final' ? C.green : st === 'tent' ? C.amber : C.muted;
      if (!answer && cur.last && cur.last.u === i) k.push(s('circle', { cx: x, cy: y, r: R + 10, fill: C.green, 'fill-opacity': .22 }));
      k.push(
        s('circle', { cx: x, cy: y, r: R, fill: C.card, stroke: col, 'stroke-width': st === 'final' ? 5 : 3 }),
        s('text', { x, y: y + 8 * FS, fill: C.ink, 'font-size': 24 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Segoe UI, Arial, sans-serif' }, n[i]));
      if (i === 0 || i === 3) k.push(s('text', { x, y: y - R - 10, fill: C.muted, 'font-size': NARROW ? 14.3 : 15, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace', 'letter-spacing': 1 }, i === 0 ? 'START' : 'END'));
      const [cx0, cy0] = cardXY(i), big = improved.has(i);
      if (big) k.push(s('rect', { x: cx0 - 4, y: cy0 - 4, width: CW + 8, height: CH + 8, rx: 15, fill: C.amber, 'fill-opacity': .18 }));
      k.push(
        s('rect', { x: cx0, y: cy0, width: CW, height: CH, rx: 12, fill: C.bg, stroke: col, 'stroke-width': big ? 3.5 : 1.8 }),
        s('text', { x: cx0 + CW / 2, y: cy0 + 28, fill: col, 'font-size': 24 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' },
          L(cur.lab[i]), s('tspan', { 'font-size': 15 * FS, dx: 5 }, st === 'final' ? '✓' : st === 'tent' ? '✎' : '')),
        s('text', { x: cx0 + CW / 2, y: cy0 + CH - 9, fill: C.muted, 'font-size': NARROW ? 13 * FS : 15, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' },
          cur.pred[i] >= 0 ? `from ${n[cur.pred[i]]}` : i === 0 ? 'start' : 'not found'));
    });
    svg.replaceChildren(...k);

    // Formula box
    const lines = [];
    if (answer) lines.push(...resultLines(full, true));
    else {
      if (cur.steps === 0) {
        lines.push([`Start: ${n[0]} = 0`, C.green], [`${n[1]}, ${n[2]}, ${n[3]} = ∞`, C.muted], 'Press "Next step".');
      } else {
        const { u } = cur.last;
        lines.push([`Step ${cur.steps}: settle ${n[u]} = ${cur.lab[u]}`, C.green]);
        if (!checks.length) lines.push([`No road leaves ${n[u]}.`, C.muted]);
        checks.forEach(c => {
          const [a, b] = E[c.e], tag = `${n[a]}→${n[b]}:`;
          if (c.kind === 'closed') lines.push([`${tag} road closed`, C.pink]);
          else if (c.kind === 'final') lines.push([`${tag} ${n[b]} is final`, C.muted]);
          else if (c.kind === 'better') lines.push([`${tag} ${cur.lab[a]} + ${w[c.e]} = ${c.t} < ${L(c.old)}`, C.amber], [`  new ${n[b]} = ${c.t}, from ${n[a]}`, C.amber]);
          else lines.push([`${tag} ${cur.lab[a]} + ${w[c.e]} = ${c.t} ≥ ${L(c.old)}`, C.cyan], [`  keep ${n[b]} = ${c.old}`, C.cyan]);
        });
      }
      if (cur.finished) lines.push('\u00a0', [`Done!`, C.green], ...resultLines(cur, false));
    }
    fbox(box, lines);

    // Short note
    if (!answer && !cur.finished) note.textContent = 'Rule: settle the smallest amber label. Amber labels can still change.';
    else if (route) note.textContent = `Read "from" backwards: ${route.slice().reverse().map(i => n[i]).join(' ← ')}. Turn it around to get the route.`;
    else note.textContent = `No arrows lead to ${n[3]}. Open a road or press +1 to fix it.`;

    // Controls
    netBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === net ? 'go' : 'ghost'); });
    const [a, b] = E[sel];
    selLabel.textContent = `Road ${n[a]} → ${n[b]}: ${closed[sel] ? 'closed' : w[sel] + ' min'}`;
    closeBtn.textContent = closed[sel] ? 'Open road' : 'Close road';
    nextBtn.disabled = !answer && cur.finished;
    nextBtn.style.opacity = nextBtn.disabled ? .45 : 1;

    if (!answer && !cur.finished) {
      guessRow.style.display = '';
      guessRow.replaceChildren(
        h('span', { style: { fontWeight: 650 } }, `Guess: which ${NETS[net].word} is settled next?`),
        ...[0, 1, 2, 3].filter(i => !cur.done[i]).map(i => btn(n[i], () => guess(i))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({
      net, w: w.slice(), nClosed: closed.filter(Boolean).length, rt: routeTimes(),
      nNotReach: full.lab[3] === INF, viaSteps: !answer && cur.finished,
    });
  }

  draw();
  return () => {};
}