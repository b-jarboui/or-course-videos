export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;

  // Same networks as the video. Water: pump S, valves A and B, tank T. Boxes: warehouse S, stations C and D, shop T.
  // One-way pipes in both: S→1, S→2, 1→2, 1→3, 2→3.
  const E = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]];
  const NETS = {
    water: { names: ['S', 'A', 'B', 'T'], cap: [3, 2, 2, 2, 3], label: 'Water pipes', unit: 'units per minute', thing: 'pipe' },
    boxes: { names: ['S', 'C', 'D', 'T'], cap: [4, 2, 2, 2, 1], label: 'Box deliveries', unit: 'boxes per hour', thing: 'road' },
  };
  const GOLD = '#ffd166', FWD = C.green, REV = C.violet;

  let net = 'water', cap = NETS.water.cap.slice(), f = [0, 0, 0, 0, 0];
  let view = 'flow', sel = 0, path = null, hist = [], msg = '', msgOk = true, timer = null;
  const N = () => NETS[net].names;
  const total = () => f[0] + f[1];
  const isDefault = () => cap.join() === NETS[net].cap.join();

  // Residual arcs: forward = capacity − flow, reverse (undo) = flow
  const arcsOf = fl => {
    const out = [];
    E.forEach(([a, b], e) => { out.push({ e, fw: true, from: a, to: b, r: cap[e] - fl[e] }); out.push({ e, fw: false, from: b, to: a, r: fl[e] }); });
    return out;
  };
  function pathsOf(fl) {
    const A = arcsOf(fl).filter(x => x.r > 0), res = [];
    const dfs = (u, seen, p) => {
      if (res.length > 30) return;
      if (u === 3) { res.push(p.slice()); return; }
      for (const x of A) if (x.from === u && !seen.has(x.to)) { seen.add(x.to); p.push(x); dfs(x.to, seen, p); p.pop(); seen.delete(x.to); }
    };
    dfs(0, new Set([0]), []);
    return res;
  }
  const bottleneck = p => Math.min(...p.map(x => x.r));
  const pathName = p => [p[0].from, ...p.map(x => x.to)].map(i => N()[i]).join('→');
  const sameArc = (x, y) => x.e === y.e && x.fw === y.fw;
  function reachOf(fl) {
    const A = arcsOf(fl).filter(x => x.r > 0), seen = new Set([0]), q = [0];
    while (q.length) { const u = q.shift(); for (const x of A) if (x.from === u && !seen.has(x.to)) { seen.add(x.to); q.push(x.to); } }
    return seen;
  }
  function maxFlowOf() {
    const fl = [0, 0, 0, 0, 0];
    for (let g = 0; g < 60; g++) {
      const ps = pathsOf(fl); if (!ps.length) break;
      const p = ps.reduce((a, b) => (b.length < a.length ? b : a)), d = bottleneck(p);
      p.forEach(x => { fl[x.e] += x.fw ? d : -d; });
    }
    return fl[0] + fl[1];
  }

  // UI
  const svg = s('svg', { viewBox: '0 0 700 420', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const netBtns = Object.keys(NETS).map(k => { const b = btn(NETS[k].label, () => setNet(k)); b.dataset.k = k; return b; });
  const viewBtns = [['flow', 'Flow picture'], ['res', 'Residual network']].map(([k, t]) => { const b = btn(t, () => { view = k; draw(); }); b.dataset.k = k; return b; });
  const pathRow = h('div', { class: 'sim-row' });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const autoBtn = btn('Auto step', autoStep, 'go');
  const playBtn = btn('▶ Play', togglePlay);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: send the most flow'),
    h('p', { class: 'sub' }, 'Arrows are one-way. The flow picture shows flow / capacity; the residual network shows how much you can still send or undo. Pick a path, find its bottleneck, and send more until no path reaches T.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...netBtns),
        h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...viewBtns),
        svg,
        h('div', { class: 'sim-row' }, pill('green = spare forward', FWD), pill('purple = undo arrow', REV), pill('gold = chosen path / cut', GOLD)),
        pathRow, guessRow, guessFb,
        h('div', { class: 'sim-row' }, autoBtn, playBtn, btn('Start again', resetFlow), counter),
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' },
          btn('−1', () => bump(-1)), btn('+1', () => bump(1)),
          btn('Other pipe ›', () => { sel = (sel + 1) % E.length; draw(); }), btn('Random capacities', random))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Water: send flow until no path reaches T. How much water arrives?',
      check: st => st.net === 'water' && st.def && st.done,
      why: 'Five units. The cut around S has capacity 3 + 2 = 5, so no flow can be larger.' },
    { text: 'Use a purple undo arrow in one of your paths.',
      check: st => st.usedRev,
      why: 'The undo arrow moved earlier flow to a better pipe, so the total flow grew.' },
    { text: 'Boxes: send boxes until no path is left. Where is the cut this time?',
      check: st => st.net === 'boxes' && st.def && st.done,
      why: 'Near the shop: C→T 2 + D→T 1 = 3, the same as the 3 boxes delivered.' },
    { text: 'Water: change capacities so the maximum flow is 6. Then send all 6 units.',
      check: st => st.net === 'water' && st.done && st.total === 6,
      why: 'Your flow of 6 equals a cut of capacity 6, so 6 is the maximum.' },
  ]);

  // Geometry (phone gets a narrower drawing so text stays big)
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = 420, FS = NARROW ? 1.1 : 1;
  const P = NARROW ? [[46, 210], [200, 80], [200, 340], [354, 210]] : [[80, 210], [350, 80], [350, 340], [620, 210]];
  const R = NARROW ? 24 : 30;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);

  function arrow(a, b, off, col, wd, dash) {
    const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const sx = x1 + ux * (R + 4) + nx * off, sy = y1 + uy * (R + 4) + ny * off, ex = x2 - ux * (R + 5) + nx * off, ey = y2 - uy * (R + 5) + ny * off, AH = 15 * FS;
    const bx = ex - ux * AH, by = ey - uy * AH;
    return {
      els: [s('line', { x1: sx, y1: sy, x2: bx, y2: by, stroke: col, 'stroke-width': wd, 'stroke-dasharray': dash, 'stroke-linecap': 'round' }),
        s('polygon', { points: `${ex},${ey} ${bx - uy * AH * .6},${by + ux * AH * .6} ${bx + uy * AH * .6},${by - ux * AH * .6}`, fill: col })],
      mid: (o) => [(x1 + x2) / 2 + nx * o, (y1 + y2) / 2 + ny * o], d: `M${sx} ${sy} L${ex} ${ey}`,
    };
  }
  const tag = (x, y, text, col, strong, wide) => {
    const PW = (wide ? 62 : 38) * FS, PH = 32 * FS;
    return [s('rect', { x: x - PW / 2, y: y - PH / 2, width: PW, height: PH, rx: PH / 2, fill: C.bg, stroke: col, 'stroke-width': strong ? 3 : 1.5 }),
      s('text', { x, y: y + 7 * FS, fill: col, 'font-size': 19 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' }, text)];
  };

  // Actions
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '▶ Play'; }
  function resetFlow() { stop(); f = [0, 0, 0, 0, 0]; hist = []; path = null; msg = ''; draw(); }
  function setNet(k) { net = k; cap = NETS[k].cap.slice(); resetFlow(); }
  function bump(d) { cap[sel] = Math.max(0, Math.min(9, cap[sel] + d)); resetFlow(); }
  function random() { cap = cap.map(() => rnd(1, 6)); resetFlow(); }
  function choose(p) { stop(); path = p; msg = ''; view = 'res'; draw(); }
  function send(p) {
    if (!p || !p.length) return;
    const d = bottleneck(p), before = total(), changes = p.map(x => ({ x, old: f[x.e] }));
    p.forEach(x => { f[x.e] += x.fw ? d : -d; });
    hist.push({ name: pathName(p), d, before, after: total(), changes, rev: p.some(x => !x.fw) });
    path = null;
  }
  function autoStep() {
    const ps = pathsOf(f);
    if (!ps.length) { stop(); draw(); return; }
    // With the video's numbers, follow the video's paths; otherwise take a shortest path
    const demo = net === 'water' ? ['S→A→B→T', 'S→B→T', 'S→B→A→T', 'S→A→T'] : ['S→C→D→T', 'S→D→C→T', 'S→C→T'];
    send((isDefault() && ps.find(p => pathName(p) === demo[hist.length])) || ps.reduce((a, b) => (b.length < a.length ? b : a)));
    msg = ''; draw();
  }
  function togglePlay() {
    if (timer) { stop(); draw(); return; }
    if (!pathsOf(f).length) resetFlow();
    playBtn.textContent = '❚❚ Pause';
    timer = setInterval(() => { if (!pathsOf(f).length) { stop(); draw(); return; } autoStep(); }, 1300);
    draw();
  }
  function guess(v) {
    if (!path) return;
    const d = bottleneck(path);
    if (v === d) { msg = `Yes! ${d} is the smallest spare number, so the path carries ${d} more.`; msgOk = true; send(path); }
    else { msg = v > d ? `Too big: one arrow on this path has only ${d} spare.` : `Not ${v}: look for the smallest number on the path.`; msgOk = false; }
    draw();
  }

  function draw() {
    const n = N(), unit = NETS[net].unit, ps = pathsOf(f), done = ps.length === 0;
    if (path && !ps.some(p => p.length === path.length && p.every((x, i) => sameArc(x, path[i])))) path = null;
    const reach = done ? reachOf(f) : null;
    const cutEdges = done ? E.map((_, e) => e).filter(e => reach.has(E[e][0]) && !reach.has(E[e][1])) : [];
    const onPath = (e, fw) => !!path && path.some(x => x.e === e && x.fw === fw);
    const k = [];

    // Cut halo: points still reachable from S
    if (done) P.forEach(([x, y], i) => { if (reach.has(i)) k.push(s('circle', { cx: x, cy: y, r: R + 16, fill: GOLD, 'fill-opacity': .14, stroke: GOLD, 'stroke-opacity': .6, 'stroke-dasharray': '6 5' })); });

    E.forEach(([a, b], e) => {
      const g = s('g', { style: 'cursor:pointer' });
      if (view === 'flow') {
        const full = f[e] >= cap[e] && cap[e] > 0, gp = onPath(e, true) || onPath(e, false), isCut = cutEdges.includes(e);
        const col = gp || isCut ? GOLD : full ? C.pink : f[e] > 0 ? C.cyan : '#8fa0c8';
        const A = arrow(a, b, 0, col, 3 + 2 * Math.min(f[e], 4), null);
        if (e === sel) g.append(arrow(a, b, 0, C.pink, 20, null).els[0]);
        g.append(...A.els);
        if (f[e] > 0) g.append(s('circle', { r: 6 * FS, fill: C.ink, 'fill-opacity': .85 }, s('animateMotion', { dur: `${Math.max(.8, 2.6 - .4 * f[e])}s`, repeatCount: 'indefinite', path: A.d })));
        const [mx, my] = A.mid(0);
        g.append(...tag(mx, my, `${f[e]}/${cap[e]}`, e === sel ? C.pink : col, e === sel, true));
      } else {
        const fr = cap[e] - f[e], rv = f[e];
        const F = arrow(a, b, 10, fr > 0 ? (onPath(e, true) ? GOLD : FWD) : '#3b4566', onPath(e, true) ? 6 : 3, fr > 0 ? null : '5 6');
        g.append(...F.els);
        const [fx, fy] = F.mid(30);
        g.append(...tag(fx, fy, String(fr), fr > 0 ? (onPath(e, true) ? GOLD : FWD) : C.muted, e === sel));
        if (rv > 0) {
          const B = arrow(b, a, 10, onPath(e, false) ? GOLD : REV, onPath(e, false) ? 6 : 3, '9 6');
          g.append(...B.els);
          const [bx, by] = B.mid(30);
          g.append(...tag(bx, by, String(rv), onPath(e, false) ? GOLD : REV, false));
        }
      }
      g.addEventListener('click', () => { sel = e; draw(); });
      k.push(g);
    });

    P.forEach(([x, y], i) => {
      const col = i === 0 || i === 3 ? C.cyan : C.ink;
      k.push(s('circle', { cx: x, cy: y, r: R, fill: C.card, stroke: col, 'stroke-width': 3 }),
        s('text', { x, y: y + 8 * FS, fill: C.ink, 'font-size': 24 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Segoe UI, Arial, sans-serif' }, n[i]));
      if (i === 0 || i === 3) k.push(s('text', { x, y: y - R - 12, fill: C.muted, 'font-size': NARROW ? 14.3 : 15, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace', 'letter-spacing': 1 }, i === 0 ? 'SOURCE' : 'END'));
    });
    svg.replaceChildren(...k);

    // Paths the learner can pick
    if (!done) {
      pathRow.style.display = '';
      pathRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Pick a path:'),
        ...ps.map(p => { const b = btn(pathName(p) + (p.some(x => !x.fw) ? ' ↩' : ''), () => choose(p)); if (path && p.length === path.length && p.every((x, i) => sameArc(x, path[i]))) b.className = 'sim-btn go'; return b; }));
    } else pathRow.style.display = 'none';
    if (path && !timer) {
      const vals = [...new Set(path.map(x => x.r))].sort((a, b) => a - b);
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess the bottleneck:'), ...vals.map(v => btn(String(v), () => guess(v))),
        btn('Just send it', () => { send(path); msg = ''; draw(); }, 'ghost'));
    } else guessRow.style.display = 'none';

    // Formula box
    const L = [], arcName = x => `${n[x.from]}→${n[x.to]}`;
    if (path) {
      L.push([`Path ${pathName(path)}`, GOLD], 'Spare on each arrow:');
      path.forEach(x => L.push(x.fw ? [`  ${arcName(x)}: ${cap[x.e]} − ${f[x.e]} = ${x.r}`, FWD] : [`  ${arcName(x)} undo: flow ${f[x.e]} = ${x.r}`, REV]));
      L.push(['Bottleneck = smallest number = ?', C.amber]);
    } else if (hist.length) {
      const hs = hist[hist.length - 1];
      L.push([`Step ${hist.length}: send ${hs.d} on ${hs.name}`, C.cyan]);
      hs.changes.forEach(({ x, old }) => {
        const nb = x.fw ? old + hs.d : old - hs.d, [a, b] = E[x.e];
        L.push(x.fw ? [`  ${n[a]}→${n[b]}: ${old} + ${hs.d} = ${nb}`, FWD] : [`  ${n[a]}→${n[b]}: ${old} − ${hs.d} = ${nb} (undo)`, REV]);
      });
      L.push([`Total flow: ${hs.before} + ${hs.d} = ${hs.after}`, C.green]);
      [1, 2].forEach(v => {
        const inn = E.reduce((t, [a, b], e) => t + (b === v ? f[e] : 0), 0), out = E.reduce((t, [a, b], e) => t + (a === v ? f[e] : 0), 0);
        L.push([`  At ${n[v]}: in ${inn}, out ${out}${inn === out ? ' ✓' : ''}`, C.muted]);
      });
    } else L.push(['Flow now: 0', C.muted], 'Pick a path, or press "Auto step".');
    if (done) {
      const cutCap = cutEdges.reduce((t, e) => t + cap[e], 0);
      L.push(' ', [`No path reaches ${n[3]}.`, C.pink], `Reached from S: ${[...reach].sort().map(i => n[i]).join(', ')}`,
        [`Cut: ${cutEdges.map(e => `${n[E[e][0]]}→${n[E[e][1]]} ${cap[e]}`).join(' + ') || 'none'} = ${cutCap}`, GOLD],
        [`Flow ${total()} = cut ${cutCap} → maximum ✓`, C.green]);
    }
    if (hist.length) L.push(['Flow so far: 0 → ' + hist.map(x => x.after).join(' → '), C.muted]);
    fbox(box, L);

    note.textContent = done ? 'Cut capacity uses the original capacities of arrows leaving the gold side. A flow equal to a cut is the maximum.'
      : view === 'res' ? 'Green = capacity − flow (room to send more). Purple = flow already sent (room to undo). Undo arrows change earlier choices; nothing travels backwards.'
      : `At ${n[1]} and ${n[2]}, the amount arriving must equal the amount leaving. Pink ${NETS[net].thing}s are full.`;

    // Controls
    netBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === net ? 'go' : 'ghost'); });
    viewBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === view ? 'go' : 'ghost'); });
    const [a, b] = E[sel];
    selLabel.textContent = `${NETS[net].thing[0].toUpperCase() + NETS[net].thing.slice(1)} ${n[a]} → ${n[b]}: capacity ${cap[sel]} ${unit} (changing it starts again)`;
    autoBtn.disabled = done; autoBtn.style.opacity = done ? .45 : 1;
    counter.textContent = `STEP ${hist.length} · FLOW ${total()} ${unit.toUpperCase()}`;
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ net, def: isDefault(), done, total: total(), usedRev: hist.some(x => x.rev), max: maxFlowOf() });
  }

  draw();
  return () => stop();
}
