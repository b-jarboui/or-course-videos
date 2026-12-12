export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;

  // Same networks as the video. Campus: S, A, B, T (metres of cable). Farm: P, Q, R, U (metres of pipe).
  // Cables in both: [0-1], [0-2], [1-2], [1-3], [2-3].
  const E = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]];
  const NETS = {
    campus: { names: ['S', 'A', 'B', 'T'], w: [2, 5, 1, 6, 2], label: 'Campus cables', thing: 'cable', place: 'building' },
    farm:   { names: ['P', 'Q', 'R', 'U'], w: [3, 4, 5, 6, 7], label: 'Farm pipes', thing: 'pipe', place: 'station' },
  };
  const GOLD = '#ffd166', GROUP_COL = [C.cyan, C.violet, C.pink, C.amber];
  const MODES = { kruskal: "Kruskal's method", prim: "Prim's method", cut: 'Draw a cut' };

  let net = 'campus', w = NETS.campus.w.slice(), mode = 'kruskal', primStart = 0;
  let sel = 0, stepK = 0, msg = '', msgOk = true, cutSet = new Set([3]), timer = null;
  const N = () => NETS[net].names;
  const nm = e => N()[E[e][0]] + N()[E[e][1]];
  const isDefault = () => w.join() === NETS[net].w.join();

  // UI
  const svg = s('svg', { viewBox: '0 0 700 440', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const netBtns = Object.keys(NETS).map(k => { const b = btn(NETS[k].label, () => setNet(k)); b.dataset.k = k; return b; });
  const modeBtns = Object.keys(MODES).map(k => { const b = btn(MODES[k], () => setMode(k)); b.dataset.k = k; return b; });
  const cardsRow = h('div', { class: 'sim-row' });
  const stepRow = h('div', { class: 'sim-row' });
  const nextBtn = btn('Next step ›', next, 'go');
  const playBtn = btn('▶ Play', togglePlay);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  stepRow.append(nextBtn, playBtn, btn('Finish', () => { stop(); stepK = 99; msg = ''; draw(); }), btn('Reset steps', () => { stop(); stepK = 0; msg = ''; draw(); }), counter);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: connect everything with the least cable'),
    h('p', { class: 'sub' }, 'Lines work in both directions. Numbers are metres. Tap a number to change it, then grow the tree step by step.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...netBtns),
        h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...modeBtns),
        svg,
        cardsRow,
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' },
          btn('−1 m', () => bump(-1)), btn('+1 m', () => bump(1)),
          btn('Other line ›', () => { sel = (sel + 1) % E.length; draw(); })),
        stepRow,
        guessRow, guessFb,
        h('div', { class: 'sim-row' },
          btn('Random lengths', random), btn('Start again', () => setNet(net)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Campus, Kruskal: press "Next step" until all four buildings are connected.',
      check: st => st.net === 'campus' && st.mode === 'kruskal' && st.done && st.def,
      why: 'AB, SA and BT: 1 + 2 + 2 = 5 metres. Four buildings need exactly three cables.' },
    { text: 'Farm, Kruskal: keep stepping until one pipe is skipped.',
      check: st => st.net === 'farm' && st.mode === 'kruskal' && st.sawSkip,
      why: 'Its two stations are already in the same group, so that pipe would only close a cycle.' },
    { text: 'Campus, Prim: tap building T to start there, then step to the end. Is the total still 5 metres?',
      check: st => st.net === 'campus' && st.mode === 'prim' && st.primStart === 3 && st.done && st.def,
      why: 'Yes! From T, Prim picks BT, then AB, then SA. It is the same tree of 5 metres.' },
    { text: 'Campus, "Draw a cut": tap buildings until only A is gold. Which crossing cable is the shortest?',
      check: st => st.net === 'campus' && st.mode === 'cut' && st.def && st.cutKey === '1',
      why: 'AB (1 metre) is the shortest cable crossing the cut, so it belongs to a minimum spanning tree.' },
  ]);

  // Geometry (phone gets a narrower drawing so text stays big)
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = NARROW ? 420 : 420, FS = NARROW ? 1.1 : 1;
  const P = NARROW ? [[52, 210], [200, 90], [200, 330], [348, 210]] : [[90, 210], [350, 85], [350, 335], [610, 210]];
  const R = NARROW ? 26 : 30;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);

  // Kruskal: examine cables shortest first, stop after k examinations or when the tree is complete
  function kruskal(k) {
    const order = [0, 1, 2, 3, 4].sort((x, y) => w[x] - w[y] || x - y);
    const comp = [0, 1, 2, 3], find = i => { let g = 0; while (comp[i] !== i && g++ < 10) i = comp[i]; return i; };
    const tree = [], skip = [], log = [];
    let i = 0;
    while (i < order.length && tree.length < 3 && log.length < k) {
      const e = order[i++], ra = find(E[e][0]), rb = find(E[e][1]);
      if (ra !== rb) { comp[ra] = rb; tree.push(e); log.push({ e, ok: true }); }
      else { skip.push(e); log.push({ e, ok: false }); }
    }
    const done = tree.length === 3;
    return { order, tree, skip, log, last: log[log.length - 1] || null, done, next: done ? -1 : order[i], comp: [0, 1, 2, 3].map(find) };
  }
  // Prim: grow one group from primStart, always add the shortest cable leaving it
  function prim(k) {
    const inG = [false, false, false, false]; inG[primStart] = true;
    const tree = [], log = [];
    const crossing = () => E.map((_, e) => e).filter(e => inG[E[e][0]] !== inG[E[e][1]]);
    while (tree.length < 3 && log.length < k) {
      const cross = crossing();
      if (!cross.length) break;
      const best = cross.reduce((p, e) => (w[e] < w[p] ? e : p));
      log.push({ e: best, cross, group: [0, 1, 2, 3].filter(i => inG[i]) });
      tree.push(best); inG[E[best][0]] = inG[E[best][1]] = true;
    }
    return { tree, log, last: log[log.length - 1] || null, done: tree.length === 3, inG, cross: crossing() };
  }
  const sumLine = es => {
    if (!es.length) return '0 m';
    const t = es.reduce((a, e) => a + w[e], 0);
    return es.length === 1 ? `${t} m` : `${es.map(e => w[e]).join(' + ')} = ${t} m`;
  };

  // Actions
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '▶ Play'; }
  function setNet(k) { stop(); net = k; w = NETS[k].w.slice(); stepK = 0; msg = ''; primStart = 0; cutSet = new Set([3]); draw(); }
  function setMode(k) { stop(); mode = k; stepK = 0; msg = ''; draw(); }
  function edited() { stop(); stepK = 0; msg = ''; draw(); }
  function bump(d) { w[sel] = Math.max(1, Math.min(15, w[sel] + d)); edited(); }
  function random() { w = w.map(() => rnd(1, 9)); edited(); }
  function next() { if (mode === 'cut') return; const cur = mode === 'kruskal' ? kruskal(stepK) : prim(stepK); if (!cur.done) stepK++; msg = ''; draw(); }
  function togglePlay() {
    if (timer) { stop(); draw(); return; }
    if (mode === 'cut') return;
    const cur = mode === 'kruskal' ? kruskal(stepK) : prim(stepK);
    if (cur.done) stepK = 0;
    playBtn.textContent = '❚❚ Pause';
    timer = setInterval(() => {
      const c = mode === 'kruskal' ? kruskal(stepK) : prim(stepK);
      if (c.done) { stop(); return; }
      stepK++; msg = ''; draw();
    }, 1200);
    draw();
  }
  function tapNode(i) {
    if (mode === 'prim') {
      stop(); primStart = i; stepK = 0; msg = `Prim starts at ${N()[i]}.`; msgOk = true; draw();
    } else if (mode === 'cut') {
      const ns = new Set(cutSet);
      if (ns.has(i)) ns.delete(i); else ns.add(i);
      if (ns.size === 0 || ns.size === 4) { msg = `A cut needs ${NETS[net].place}s on both sides.`; msgOk = false; draw(); return; }
      cutSet = ns; msg = ''; draw();
    }
  }
  function guessK(install) {
    const cur = kruskal(stepK), e = cur.next, n = N();
    if (e < 0) return;
    const [a, b] = E[e], ok = cur.comp[a] !== cur.comp[b];
    if (install === ok) {
      msg = ok ? `Yes! ${n[a]} and ${n[b]} are in different groups, so ${nm(e)} joins them.`
        : `Yes! ${n[a]} and ${n[b]} are already connected. ${nm(e)} would make a cycle.`;
      msgOk = true; stepK++;
    } else {
      msg = ok ? `Look again: ${n[a]} and ${n[b]} are not connected yet. Try again.`
        : `Look again: ${n[a]} can already reach ${n[b]}. Try again.`;
      msgOk = false;
    }
    draw();
  }
  function guessP(e) {
    const cur = prim(stepK);
    const min = Math.min(...cur.cross.map(x => w[x]));
    if (w[e] === min) {
      const best = cur.cross.reduce((p, x) => (w[x] < w[p] ? x : p));
      msg = `Yes! ${nm(e)} is the shortest ${NETS[net].thing} leaving the group (${w[e]} m).` + (e !== best ? ` It is a tie: we take ${nm(best)} first.` : '');
      msgOk = true; stepK++;
    } else { msg = `Not ${nm(e)}: ${w[e]} m is not the shortest ${NETS[net].thing} leaving the group. Try again.`; msgOk = false; }
    draw();
  }

  function draw() {
    const n = N(), full = kruskal(99), thing = NETS[net].thing;
    const K = mode === 'kruskal' ? kruskal(stepK) : null, Pm = mode === 'prim' ? prim(stepK) : null;
    const cur = K || Pm;
    const treeSet = new Set(cur ? cur.tree : []), skipSet = new Set(K ? K.skip : []);
    const lastE = cur && cur.last ? cur.last.e : -1;
    const crossSet = new Set(mode === 'cut' ? E.map((_, e) => e).filter(e => cutSet.has(E[e][0]) !== cutSet.has(E[e][1])) : Pm && !Pm.done ? Pm.cross : []);
    const cutBest = mode === 'cut' && crossSet.size ? [...crossSet].reduce((p, e) => (w[e] < w[p] ? e : p)) : -1;
    const k = [];

    // Group halos
    P.forEach(([x, y], i) => {
      let col = null;
      if (K) { const size = K.comp.filter(c => c === K.comp[i]).length; if (size > 1) col = GROUP_COL[K.comp[i]]; }
      if (Pm && Pm.inG[i]) col = C.cyan;
      if (mode === 'cut' && cutSet.has(i)) col = GOLD;
      if (col) k.push(s('circle', { cx: x, cy: y, r: R + 16, fill: col, 'fill-opacity': .16, stroke: col, 'stroke-opacity': .5, 'stroke-dasharray': mode === 'cut' ? '6 5' : null }));
    });

    // Lines
    E.forEach(([a, b], e) => {
      const [x1, y1] = P[a], [x2, y2] = P[b];
      const inT = treeSet.has(e), sk = skipSet.has(e), cr = crossSet.has(e), isLast = e === lastE && mode !== 'cut';
      const col = inT ? C.green : sk ? C.pink : (e === cutBest) ? GOLD : cr ? C.amber : '#8fa0c8';
      const g = s('g', { style: 'cursor:pointer' });
      if (e === sel) g.append(s('line', { x1, y1, x2, y2, stroke: C.pink, 'stroke-opacity': .3, 'stroke-width': 20, 'stroke-linecap': 'round' }));
      if (isLast) g.append(s('line', { x1, y1, x2, y2, stroke: col, 'stroke-opacity': .3, 'stroke-width': 16, 'stroke-linecap': 'round' }));
      g.append(
        s('line', { x1, y1, x2, y2, stroke: C.bg, 'stroke-opacity': 0.01, 'stroke-width': 34 }),
        s('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': inT ? 7 : e === cutBest ? 6 : cr ? 4 : 3, 'stroke-dasharray': sk ? '8 7' : cr && !inT && e !== cutBest ? '10 6' : null, 'stroke-linecap': 'round' }));
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, PW = 50 * FS, PH = 34 * FS;
      const tc = inT ? C.green : sk ? C.pink : e === cutBest ? GOLD : cr ? C.amber : C.ink;
      g.append(
        s('rect', { x: mx - PW / 2, y: my - PH / 2, width: PW, height: PH, rx: PH / 2, fill: C.bg, stroke: e === sel ? C.pink : tc, 'stroke-width': e === sel ? 3 : 1.5 }),
        s('text', { x: mx, y: my + 7 * FS, fill: tc, 'font-size': 20 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' }, sk ? `✕${w[e]}` : String(w[e])));
      g.addEventListener('click', () => { sel = e; draw(); });
      k.push(g);
    });

    // Buildings
    P.forEach(([x, y], i) => {
      const inG = K ? K.comp.filter(c => c === K.comp[i]).length > 1 || (K.done) : Pm ? Pm.inG[i] : cutSet.has(i);
      const col = mode === 'cut' ? (cutSet.has(i) ? GOLD : C.ink) : inG ? C.green : C.muted;
      const g = s('g', { style: mode === 'kruskal' ? '' : 'cursor:pointer' });
      g.append(
        s('circle', { cx: x, cy: y, r: R, fill: C.card, stroke: col, 'stroke-width': inG ? 5 : 3 }),
        s('text', { x, y: y + 8 * FS, fill: C.ink, 'font-size': 24 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Segoe UI, Arial, sans-serif' }, n[i]));
      if (mode === 'prim' && i === primStart) g.append(s('text', { x, y: y - R - 22, fill: C.cyan, 'font-size': NARROW ? 14.3 : 15, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace', 'letter-spacing': 1 }, 'START'));
      g.addEventListener('click', () => tapNode(i));
      k.push(g);
    });
    svg.replaceChildren(...k);

    // Cards row
    if (K) {
      const state = e => K.tree.includes(e) ? ['✓', C.green] : K.skip.includes(e) ? ['✕ cycle', C.pink] : e === K.next ? ['next', C.amber] : ['', C.muted];
      cardsRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Cards, shortest first:'),
        ...K.order.map(e => { const [t, c] = state(e); return pill(`${nm(e)} ${w[e]} ${t}`.trim(), c); }));
    } else if (Pm) {
      cardsRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Group:'),
        ...[0, 1, 2, 3].filter(i => Pm.inG[i]).map(i => pill(n[i], C.cyan)),
        Pm.done ? '' : h('span', { class: 'sim-note', style: { marginTop: 0 } }, stepK === 0 ? `Tap a ${NETS[net].place} to start there.` : ''));
    } else {
      cardsRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Gold side:'),
        ...[0, 1, 2, 3].filter(i => cutSet.has(i)).map(i => pill(n[i], GOLD)),
        h('span', { class: 'sim-note', style: { marginTop: 0 } }, `Tap ${NETS[net].place}s to move them.`));
    }

    // Formula box
    const L = [], allSum = w.reduce((a, b) => a + b, 0);
    if (K) {
      if (!K.log.length) L.push([`Start: no ${thing}s installed.`, C.muted], `Cards: ${K.order.map(e => `${nm(e)} ${w[e]}`).join(', ')}`, 'Press "Next step".');
      else {
        const { e, ok } = K.last, [a, b] = E[e];
        L.push([`Step ${K.log.length}: check ${nm(e)} = ${w[e]} m`, C.cyan]);
        if (ok) L.push([`${n[a]} and ${n[b]} are in different groups`, C.green], [`→ install ${nm(e)}`, C.green]);
        else L.push([`${n[a]} and ${n[b]} are already connected`, C.pink], [`→ skip: it would make a cycle`, C.pink]);
        L.push(`Total: ${sumLine(K.tree)}`, `${thing[0].toUpperCase() + thing.slice(1)}s installed: ${K.tree.length} of 3`);
      }
    } else if (Pm) {
      if (!Pm.log.length) L.push([`Start: group = ${n[primStart]} only.`, C.muted], 'Press "Next step".');
      else {
        const { e, cross, group } = Pm.last, newB = E[e].find(i => !group.includes(i));
        L.push([`Step ${Pm.log.length}: group = ${group.map(i => n[i]).join(', ')}`, C.cyan], `${thing[0].toUpperCase() + thing.slice(1)}s leaving the group:`);
        cross.forEach(x => L.push([`  ${nm(x)}  ${w[x]} m${x === e ? '  ← shortest' : ''}`, x === e ? C.green : C.ink]));
        L.push([`→ install ${nm(e)}, add ${n[newB]}`, C.green], `Total: ${sumLine(Pm.tree)}`);
      }
    } else {
      const side = [0, 1, 2, 3].filter(i => cutSet.has(i)).map(i => n[i]).join(', ');
      const other = [0, 1, 2, 3].filter(i => !cutSet.has(i)).map(i => n[i]).join(', ');
      L.push(`Gold side: ${side}`, `Other side: ${other}`, 'Crossing the cut:');
      [...crossSet].forEach(x => L.push([`  ${nm(x)}  ${w[x]} m${x === cutBest ? '  ← shortest' : ''}`, x === cutBest ? GOLD : C.ink]));
      if (cutBest >= 0) {
        L.push([`${nm(cutBest)} is a safe choice.`, GOLD]);
        const ties = [...crossSet].filter(x => w[x] === w[cutBest]).length;
        if (ties > 1) L.push([`Tie: any shortest crossing ${thing} (${w[cutBest]} m) is safe.`, C.muted]);
        L.push(full.tree.includes(cutBest) ? [`It is in our minimum tree ✓`, C.green] : [`Our tree took the other ${w[cutBest]} m one.`, C.muted]);
      }
    }
    if (cur && cur.done) {
      const t = cur.tree.reduce((a, e) => a + w[e], 0);
      L.push(' ', ['Done! Every ' + NETS[net].place + ' is connected.', C.green],
        [`Tree: ${cur.tree.map(nm).join(', ')}`, GOLD], [`Total: ${sumLine(cur.tree)}`, GOLD],
        [`All 5 ${thing}s: ${w.join(' + ')} = ${allSum} m`, C.muted], [`The tree saves ${allSum} − ${t} = ${allSum - t} m`, C.muted]);
    }
    fbox(box, L);

    note.textContent = mode === 'kruskal' ? `Rule: take the shortest card that joins two different groups. Never join ${NETS[net].place}s that are already connected.`
      : mode === 'prim' ? 'Rule: add the shortest line leaving the highlighted group.'
      : 'Cut property: a shortest line crossing the cut belongs to at least one minimum spanning tree.';

    // Controls
    netBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === net ? 'go' : 'ghost'); });
    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === mode ? 'go' : 'ghost'); });
    selLabel.textContent = `${thing[0].toUpperCase() + thing.slice(1)} ${nm(sel)}: ${w[sel]} m`;
    stepRow.style.display = mode === 'cut' ? 'none' : '';
    nextBtn.disabled = !!(cur && cur.done);
    nextBtn.style.opacity = nextBtn.disabled ? .45 : 1;
    counter.textContent = cur ? `STEP ${cur.log.length} · ${cur.tree.length} OF 3 ${thing.toUpperCase()}S` : '';

    if (K && !K.done && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: install ${nm(K.next)} (${w[K.next]} m)?`),
        btn('Install it', () => guessK(true)), btn('Skip it', () => guessK(false)));
    } else if (Pm && !Pm.done && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: which line is added next?'),
        ...Pm.cross.map(e => btn(`${nm(e)} ${w[e]} m`, () => guessP(e))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({
      net, mode, def: isDefault(), done: !!(cur && cur.done), sawSkip: !!(K && K.skip.length > 0),
      primStart, cutKey: [...cutSet].sort().join(','),
    });
  }

  draw();
  return () => stop();
}
