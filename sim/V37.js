// V37 Try it: branch and bound, one step at a time.
// Each Step either solves one branch with fractions allowed (its upper bound and gold point) or
// applies the decision: close (no plan / cannot beat the incumbent / whole-number answer) or branch.
// The learner can tap an open box in the tree to choose which branch to solve next, guess each
// decision first, change profits and hours, switch to the gift workshop, or make new random data.
// A small chart shows the overall upper bound and the incumbent meeting (the gap closing to zero).
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', RED = '#ff4d6d', BLUE = '#60a5fa', ORANGE = '#fb923c', SOFT = '#b2bdd9';
  const MONO = 'Consolas, monospace';
  const INF = Infinity;

  const CASES = {
    factory: { key: 'factory', title: 'Factory (video)', v: ['x', 'y'], n: ['blue', 'orange'], c1: BLUE, c2: ORANGE,
      p: [5, 4], cons: [{ a: [2, 1], c: 7, name: 'Machine 1' }, { a: [1, 2], c: 7, name: 'Machine 2' }] },
    gift: { key: 'gift', title: 'Gift workshop (video)', v: ['a', 'b'], n: ['large', 'small'], c1: C.violet, c2: C.green,
      p: [5, 2], cons: [{ a: [2, 1], c: 5, name: 'Packing table' }] },
  };
  const clone = cs => ({ ...cs, p: cs.p.slice(), cons: cs.cons.map(k => ({ ...k, a: k.a.slice() })) });

  let P = clone(CASES.factory), caseKey = 'factory';
  let nodes, stack, inc, pending, chosen, viewId, steps, hist, timer = null, speed = 2;
  let guessedId = -1, guessMsg = '', guessOk = true, guessRight = 0, msgText = '', msgCol = C.ink, anyInfeasible = false;

  // ---------- maths ----------
  const near = (a, b) => Math.abs(a - b) < 1e-7;
  const snap = v => (near(v, Math.round(v)) ? Math.round(v) : v);
  const isInt = v => near(v, Math.round(v));
  function fr(v) {
    if (isInt(v)) return String(Math.round(v));
    for (let d = 2; d <= 24; d++) { const n = v * d; if (near(n, Math.round(n))) return `${Math.round(n)}/${d}`; }
    return v.toFixed(2);
  }
  const val = pt => P.p[0] * pt[0] + P.p[1] * pt[1];
  function lp(nd) {
    const all = P.cons.map(k => [k.a[0], k.a[1], k.c]);
    for (let i = 0; i < 2; i++) {
      all.push([i === 0 ? -1 : 0, i === 1 ? -1 : 0, -nd.lo[i]]);
      if (nd.hi[i] < INF) all.push([i === 0 ? 1 : 0, i === 1 ? 1 : 0, nd.hi[i]]);
    }
    const V = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [a1, b1, c1] = all[i], [a2, b2, c2] = all[j], det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-12) continue;
      const x = snap((c1 * b2 - c2 * b1) / det), y = snap((a1 * c2 - a2 * c1) / det);
      if (all.every(([a, b, c]) => a * x + b * y <= c + 1e-9) && !V.some(v => near(v[0], x) && near(v[1], y))) V.push([x, y]);
    }
    if (!V.length) return null;
    const cx = V.reduce((t, v) => t + v[0], 0) / V.length, cy = V.reduce((t, v) => t + v[1], 0) / V.length;
    V.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
    let best = null;
    for (const v of V) {
      if (!best || val(v) > val(best) + 1e-9 || (near(val(v), val(best)) && isInt(v[0]) && isInt(v[1]) && !(isInt(best[0]) && isInt(best[1])))) best = v;
    }
    return { V, pt: best, val: val(best) };
  }
  const fitsAll = (x, y) => P.cons.every(k => k.a[0] * x + k.a[1] * y <= k.c + 1e-9);

  function reset() {
    stop();
    nodes = [{ id: 0, parent: -1, lo: [0, 0], hi: [INF, INF], rule: 'root', status: 'open', res: null, kids: [], depth: 0 }];
    stack = [0]; inc = null; pending = -1; chosen = -1; viewId = 0; steps = 0; anyInfeasible = false;
    guessMsg = ''; guessRight = 0;
    hist = [];
    say('Press Step: first we allow fractions and solve the whole problem.', C.cyan);
  }
  // what the decision for a solved node should be
  function decision(nd) {
    if (!nd.res) return { kind: 'none' };
    const [x, y] = nd.res.pt;
    // as in the video: a bound below the incumbent closes the branch; a whole best point solves it
    if (inc && nd.res.val < inc.val - 1e-9) return { kind: 'bound' };
    if (isInt(x) && isInt(y)) return { kind: 'whole' };
    if (inc && nd.res.val <= inc.val + 1e-9) return { kind: 'bound' };
    return { kind: 'branch', i: isInt(x) ? 1 : 0 };
  }
  const openIds = () => nodes.filter(n => n.status === 'open').map(n => n.id);
  function upper() {
    let ub = inc ? inc.val : -INF;
    nodes.forEach(n => {
      if (n.status === 'open') ub = Math.max(ub, n.parent < 0 ? INF : nodes[n.parent].res.val);
      if (n.status === 'solved' && n.res) ub = Math.max(ub, n.res.val);
    });
    return ub;
  }
  const finished = () => nodes.every(n => n.status === 'closed' || n.status === 'branched');

  function step() {
    if (finished()) { say('Every branch is closed. The gap is zero: the incumbent is the best plan.', C.green); draw(); return false; }
    if (pending < 0) {
      // solve one open branch
      let id = chosen >= 0 && nodes[chosen].status === 'open' ? chosen : -1;
      while (id < 0 && stack.length) { const t = stack.pop(); if (nodes[t].status === 'open') id = t; }
      if (id < 0) id = openIds()[0];
      if (id == null || id < 0) { draw(); return false; }
      stack = stack.filter(t => t !== id);
      const nd = nodes[id];
      nd.res = lp(nd); nd.status = 'solved'; pending = id; chosen = -1; viewId = id; guessMsg = ''; guessedId = -1;
      if (!nd.res) say(`Branch ${nd.rule}: no point fits all the limits.`, RED);
      else say(`Branch ${nd.rule}: best with fractions is (${fr(nd.res.pt[0])}, ${fr(nd.res.pt[1])}), ${fr(nd.res.val)} coins. Close or branch?`, GOLD);
    } else {
      const nd = nodes[pending], d = decision(nd);
      viewId = nd.id;
      if (d.kind === 'none') {
        nd.status = 'closed'; nd.why = 'none'; anyInfeasible = true;
        say(`Closed: no possible plan in ${nd.rule}. Pruned without more work.`, RED);
      } else if (d.kind === 'bound') {
        nd.status = 'closed'; nd.why = 'bound';
        say(`Closed: ${fr(nd.res.val)} cannot beat the incumbent ${inc.val}.`, C.amber);
      } else if (d.kind === 'whole') {
        nd.status = 'closed'; nd.why = 'whole';
        const old = inc ? inc.val : null, pt = nd.res.pt.slice(), v = nd.res.val;
        if (old == null || v > old + 1e-9) {
          inc = { pt, val: v };
          say(`Whole-number answer! (${pt.join(', ')}) earns ${v} coins. ${old == null ? 'It is our first incumbent.' : `It replaces the incumbent ${old}.`}`, C.green);
        } else {
          const same = near(inc.pt[0], pt[0]) && near(inc.pt[1], pt[1]);
          say(`Whole-number answer: (${pt.join(', ')}) earns ${v} coins. This branch is solved. ${same ? 'It is already our incumbent.' : `The incumbent ${old} stays.`}`, C.green);
        }
      } else {
        const i = d.i, v = nd.res.pt[i], lo = Math.floor(v), up = lo + 1, name = P.v[i];
        // a screen limit must never close a branch: we just stop and leave it open (no false proof)
        if (nodes.length > 60) { say('Too many branches for this screen. The search is not finished. Press New data.', RED); draw(); return false; }
        const mk = (rule, l, hi) => {
          const c = { id: nodes.length, parent: nd.id, lo: nd.lo.slice(), hi: nd.hi.slice(), rule, status: 'open', res: null, kids: [], depth: nd.depth + 1 };
          c.lo[i] = Math.max(c.lo[i], l); c.hi[i] = Math.min(c.hi[i], hi);
          nodes.push(c); nd.kids.push(c.id); return c.id;
        };
        const a = mk(`${name} ≤ ${lo}`, -INF, lo), b = mk(`${name} ≥ ${up}`, up, INF);
        nd.status = 'branched';
        let extra = '';
        if (caseKey === 'factory' && isVideo()) {
          // follow the video: left branch first, and save (3, 1) as the incumbent right after the first split
          stack.push(b, a);
          if (nd.id === 0 && !inc && fitsAll(3, 1)) { inc = { pt: [3, 1], val: val([3, 1]) }; extra = ` Save (3, 1): both machines fit, ${inc.val} coins = incumbent.`; }
        } else stack.push(a, b);
        say(`Branch on ${name} = ${fr(v)}: left ${name} ≤ ${lo}, right ${name} ≥ ${up}. No whole plan is lost.${extra}`, C.cyan);
      }
      pending = -1;
    }
    steps++;
    hist.push({ ub: upper(), inc: inc ? inc.val : null });
    draw();
    return !finished();
  }
  function play() { if (timer) return; timer = setInterval(() => { if (!step()) { stop(); draw(); } }, 1800 / speed); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function guess(kind) {
    if (pending < 0 || guessedId === pending) return;
    guessedId = pending;
    const d = decision(nodes[pending]).kind, [x, y] = nodes[pending].res ? nodes[pending].res.pt : [0.5, 0.5];
    const alsoWhole = d === 'bound' && isInt(x) && isInt(y);
    const alsoBound = d === 'whole' && inc && nodes[pending].res.val <= inc.val + 1e-9;
    guessOk = kind === d || (alsoWhole && kind === 'whole') || (alsoBound && kind === 'bound');
    if (guessOk) guessRight++;
    const right = { none: 'close it: no plan fits', bound: 'close it: it cannot beat the incumbent', whole: 'close it: its best point is whole numbers', branch: 'branch: its best point has a fraction' }[d];
    guessMsg = guessOk ? `Yes! We ${right}.` : `Not quite: we ${right}. Press Step to see it.`;
    draw();
  }
  function say(t, col) { msgText = t; msgCol = col || C.ink; }

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const GW = NARROW ? 400 : 620, GH = NARROW ? 360 : 360, F = NARROW ? 1.15 : 1;
  const graph = s('svg', { viewBox: `0 0 ${GW} ${GH}`, role: 'img', 'aria-label': 'Graph of the current branch' });
  const tree = s('svg', { viewBox: '0 0 620 200', style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Branching tree' });
  const chart = s('svg', { viewBox: '0 0 320 150', role: 'img', 'aria-label': 'Upper bound and incumbent per step' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const msg = h('div', { style: { marginTop: '.7rem', fontWeight: 650, minHeight: '1.4em' } });
  const stepBtn = btn('Step', () => { stop(); step(); }, 'go');
  const playBtn = btn('Play', () => { if (timer) stop(); else play(); draw(); });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].title, () => load(k)); b.dataset.k = k; return b; });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const edits = h('div');

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: branch and bound'),
    h('p', { class: 'sub' }, 'Press Step. Allow fractions to get a bound, branch around a fraction, save the incumbent, close branches safely.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data (random)', () => load('random'))),
          graph,
          h('div', { class: 'sim-row' }, pill('★ gold = best with fractions', GOLD), pill('★ green = incumbent', C.green), pill('● whole plan', C.muted)),
          msg,
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { reset(); draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { color: SOFT } }, 'Speed'), speedIn),
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          pill('THE TREE: TAP AN OPEN BOX TO SOLVE IT NEXT', C.cyan),
          tree),
        h('div', { class: 'sim-card' }, pill('CHANGE THE NUMBERS', C.violet), edits)),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, pill('UPPER BOUND AND INCUMBENT', C.amber), chart),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Factory: press Step until the gap is zero.',
      check: st => st.key === 'factory' && st.video && st.done,
      why: 'Done! Every branch is closed. Three blue and one orange batch, 19 coins, is proved best.' },
    { text: 'Before each decision, guess it. Get 3 guesses right.',
      check: st => st.guessRight >= 3,
      why: 'Great! Close when no plan fits, when the bound cannot beat the incumbent, or when the answer is whole. Otherwise branch.' },
    { text: 'Gift workshop: solve it, and watch for a branch with no possible plan.',
      check: st => st.key === 'gift' && st.video && st.done && st.anyInfeasible,
      why: 'Yes! Three large boxes need 6 hours, more than 5, so that branch closes at once. Best: 2 large + 1 small, 12 coins.' },
    { text: 'Press New data and solve it until the gap is zero.',
      check: st => st.key === 'random' && st.done,
      why: 'Well done! The story changed, but the method did not: bound, branch, incumbent, close.' },
  ]);

  function load(k) {
    caseKey = k;
    if (k === 'random') {
      let tries = 0, r;
      do {
        P = { key: 'random', title: 'Random', v: ['x', 'y'], n: ['blue', 'orange'], c1: BLUE, c2: ORANGE, p: [rnd(3, 8), rnd(2, 7)],
          cons: [{ a: [rnd(1, 3), rnd(1, 3)], c: rnd(5, 11), name: 'Machine 1' }, { a: [rnd(1, 3), rnd(1, 3)], c: rnd(5, 11), name: 'Machine 2' }] };
        r = lp({ lo: [0, 0], hi: [INF, INF] });
        tries++;
      } while (tries < 80 && (!r || (isInt(r.pt[0]) && isInt(r.pt[1])) || P.cons.some(k2 => k2.c / k2.a[0] > 8 || k2.c / k2.a[1] > 8)));
    } else P = clone(CASES[k]);
    buildEdits(); reset();
    if (k === 'random') say('New random problem. Press Step.', C.cyan);
    draw();
  }
  const isVideo = () => caseKey !== 'random' && JSON.stringify(P.p) === JSON.stringify(CASES[caseKey].p)
    && P.cons.every((k, i) => k.c === CASES[caseKey].cons[i].c);
  function stepper(label, color, get, set, min, max) {
    const v = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1rem' } });
    const m = btn('−', () => { set(Math.max(min, get() - 1)); changed(); }), p = btn('+', () => { set(Math.min(max, get() + 1)); changed(); });
    m.style.minWidth = p.style.minWidth = '48px';
    v.textContent = get();
    return h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } }, label), h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, m, v, p));
  }
  function changed() { buildEdits(); reset(); say('New numbers: the tree starts again. Press Step.', C.violet); draw(); }
  function buildEdits() {
    edits.replaceChildren(
      stepper(`Coins per ${P.n[0]} (${P.v[0]})`, P.c1, () => P.p[0], v => { P.p[0] = v; }, 1, 9),
      stepper(`Coins per ${P.n[1]} (${P.v[1]})`, P.c2, () => P.p[1], v => { P.p[1] = v; }, 1, 9),
      ...P.cons.map(k => stepper(`${k.name} hours`, C.cyan, () => k.c, v => { k.c = v; }, 3, 12)));
  }

  // ---------- drawing ----------
  const T = (svgF, x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * svgF, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': MONO }, txt);

  function drawGraph() {
    const nd = nodes[viewId] || nodes[0];
    const GX = Math.max(3, Math.min(13, Math.ceil(Math.max(...P.cons.map(k => k.c / k.a[0])) + 0.4)));
    const GY = Math.max(3, Math.min(13, Math.ceil(Math.max(...P.cons.map(k => k.c / k.a[1])) + 0.4)));
    const ox = 44, oy = GH - 40, u = Math.min((GW - ox - 16) / GX, (oy - 16) / GY);
    const px = x => ox + x * u, py = y => oy - y * u, k = [];
    for (let i = 0; i <= GX; i++) k.push(s('line', { x1: px(i), x2: px(i), y1: py(0), y2: py(GY), stroke: C.line }), T(F, px(i), oy + 22 * F, String(i), { fill: C.muted, size: 13, w: 400 }));
    for (let j = 0; j <= GY; j++) k.push(s('line', { x1: px(0), x2: px(GX), y1: py(j), y2: py(j), stroke: C.line }), T(F, ox - 14, py(j) + 5, String(j), { fill: C.muted, size: 13, w: 400 }));
    k.push(T(F, ox + 6, 14, `↑ ${P.n[1]} ${P.v[1]}`, { fill: P.c2, size: 13, anchor: 'start' }),
      T(F, px(GX), oy - 8, `${P.n[0]} ${P.v[0]} →`, { fill: P.c1, size: 13, anchor: 'end' }));
    const rootR = lp(nodes[0]);
    if (rootR) k.push(s('polygon', { points: rootR.V.map(v => `${px(v[0])},${py(v[1])}`).join(' '), fill: C.cyan, 'fill-opacity': 0.07, stroke: C.cyan, 'stroke-opacity': 0.25 }));
    const cur = lp(nd);
    if (cur && nd.id !== 0) k.push(s('polygon', { points: cur.V.map(v => `${px(v[0])},${py(v[1])}`).join(' '), fill: C.amber, 'fill-opacity': 0.2, stroke: C.amber, 'stroke-width': 2 }));
    P.cons.forEach((c, ci) => {
      const col = ci ? C.pink : C.cyan;
      k.push(s('line', { x1: px(c.c / c.a[0]), y1: py(0), x2: px(0), y2: py(c.c / c.a[1]), stroke: col, 'stroke-width': 2.5 }));
    });
    // branch rules of the viewed node
    for (let i = 0; i < 2; i++) {
      const lines = [];
      if (nd.lo[i] > 0) lines.push([nd.lo[i], ORANGE]);
      if (nd.hi[i] < INF) lines.push([nd.hi[i], BLUE]);
      lines.forEach(([v, col]) => {
        if (i === 0) k.push(s('line', { x1: px(v), x2: px(v), y1: py(0), y2: py(GY), stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }));
        else k.push(s('line', { x1: px(0), x2: px(GX), y1: py(v), y2: py(v), stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }));
      });
    }
    // whole plans
    for (let x = 0; x <= GX; x++) for (let y = 0; y <= GY; y++) {
      const ok = fitsAll(x, y), inside = ok && x >= nd.lo[0] && x <= nd.hi[0] && y >= nd.lo[1] && y <= nd.hi[1];
      k.push(ok ? s('circle', { cx: px(x), cy: py(y), r: inside ? 6.5 : 5, fill: inside ? C.ink : C.muted, 'fill-opacity': inside ? 0.95 : 0.55 })
        : s('circle', { cx: px(x), cy: py(y), r: 3, fill: 'none', stroke: C.muted, 'stroke-opacity': 0.5 }));
    }
    if (nd.id === 0 || nd.status !== 'open') {
      if (!cur && nd.status !== 'open') {
        k.push(T(F, (px(0) + px(GX)) / 2, py(GY / 2), '✕ no plan fits', { fill: RED, size: 26 }));
      }
    }
    const incHere = inc && nd.res && near(inc.pt[0], nd.res.pt[0]) && near(inc.pt[1], nd.res.pt[1]);
    if (inc) {
      k.push(s('text', { x: px(inc.pt[0]), y: py(inc.pt[1]) + 10 * F, fill: C.green, 'font-size': 30 * F, 'text-anchor': 'middle' }, '★'));
    }
    if (nd.res) {
      const [bx, by] = nd.res.pt;
      // when the gold point is the incumbent, keep the green star visible and only add the gold label
      if (!incHere) k.push(s('text', { x: px(bx), y: py(by) + 9 * F, fill: GOLD, 'font-size': 26 * F, 'text-anchor': 'middle' }, '★'));
      const lab = `(${fr(bx)}, ${fr(by)}) ${fr(nd.res.val)}`, lw = lab.length * 8.2 * F + 14;
      const lx = Math.min(GW - lw - 4, Math.max(ox, px(bx) + 14)), ly = Math.max(2, py(by) - 42 * F);
      k.push(s('rect', { x: lx, y: ly, width: lw, height: 24 * F, rx: 12 * F, fill: C.bg, stroke: GOLD }), T(F, lx + lw / 2, ly + 17 * F, lab, { fill: GOLD, size: 13 }));
    }
    graph.replaceChildren(...k);
  }

  function drawTree() {
    // leaf slots
    let slot = 0;
    const pos = {};
    const place = id => {
      const n = nodes[id];
      if (!n.kids.length) { pos[id] = slot++; return pos[id]; }
      const xs = n.kids.map(place);
      pos[id] = (xs[0] + xs[xs.length - 1]) / 2; return pos[id];
    };
    place(0);
    const depth = Math.max(...nodes.map(n => n.depth)), TF = NARROW ? 1.25 : 1, BW = 136 * TF, BH = 70 * TF, GAPX = 14, GAPY = 34;
    const W = Math.max(NARROW ? 300 : 620, slot * (BW + GAPX) + GAPX), H = (depth + 1) * (BH + GAPY) + 10;
    tree.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const off = (W - slot * (BW + GAPX) + GAPX) / 2;
    const cx = id => off + pos[id] * (BW + GAPX) + BW / 2 - GAPX / 2, cy = id => 8 + nodes[id].depth * (BH + GAPY);
    const k = [];
    nodes.forEach(n => n.kids.forEach(c => k.push(s('line', { x1: cx(n.id), y1: cy(n.id) + BH, x2: cx(c), y2: cy(c), stroke: '#8fa0c8', 'stroke-width': 2 }))));
    nodes.forEach(n => {
      const x = cx(n.id) - BW / 2, y = cy(n.id);
      let col = C.muted, l2 = 'not solved', l3 = n.id === chosen ? 'next ▶' : 'open';
      if (n.status === 'solved') { col = GOLD; l2 = n.res ? `bound ${fr(n.res.val)}` : 'no plan'; l3 = 'decide…'; }
      if (n.status === 'branched') { col = C.cyan; l2 = `bound ${fr(n.res.val)}`; l3 = 'branched'; }
      if (n.status === 'closed') {
        if (n.why === 'none') { col = RED; l2 = 'no plan'; l3 = '✕ infeasible'; }
        else if (n.why === 'bound') { col = C.amber; l2 = `bound ${fr(n.res.val)}`; l3 = `✕ ≤ ${inc ? inc.val : ''}`; }
        else if (n.why === 'whole') { col = C.green; l2 = `bound ${fr(n.res.val)}`; l3 = '✓ whole'; }
        else { col = RED; l2 = ''; l3 = 'stopped'; }
      }
      const g = s('g', { style: 'cursor:pointer' });
      if (n.id === viewId) g.append(s('rect', { x: x - 5, y: y - 5, width: BW + 10, height: BH + 10, rx: 14, fill: col, 'fill-opacity': 0.18 }));
      g.append(s('rect', { x, y, width: BW, height: BH, rx: 11, fill: C.bg, stroke: col, 'stroke-width': n.id === chosen ? 4 : 2.2, 'stroke-dasharray': n.status === 'open' ? '6 4' : null }),
        T(TF, x + BW / 2, y + 22 * TF, n.rule, { fill: C.ink, size: 17 }),
        T(TF, x + BW / 2, y + 43 * TF, l2, { fill: col, size: 15 }),
        T(TF, x + BW / 2, y + 62 * TF, l3, { fill: col, size: 14, w: 600 }));
      g.addEventListener('click', () => {
        if (pending >= 0 && n.id !== pending) { say('First decide the gold branch (guess, then press Step).', C.amber); draw(); return; }
        viewId = n.id;
        if (n.status === 'open' && pending < 0) { chosen = n.id; say(`Next Step solves the branch ${n.rule}.`, C.cyan); }
        else if (n.status === 'open') say('First decide the gold branch (press Step), then choose.', C.amber);
        draw();
      });
      k.push(g);
    });
    tree.replaceChildren(...k);
  }

  function drawChart() {
    const k = [], X0 = 34, X1 = 312, Y0 = 122, Y1 = 14;
    const vals = hist.flatMap(p => [p.ub, p.inc]).filter(v => v != null && isFinite(v));
    if (!vals.length) { chart.replaceChildren(T(1, 160, 78, 'Press Step to start the chart', { fill: C.muted, size: 14, w: 500 })); return; }
    let lo = Math.floor(Math.min(...vals)) - 1, hi = Math.ceil(Math.max(...vals)) + 1;
    if (hi - lo < 2) hi = lo + 2;
    const n = Math.max(2, hist.length), xs = i => X0 + (i / (n - 1)) * (X1 - X0), ys = v => Y0 - ((v - lo) / (hi - lo)) * (Y0 - Y1);
    k.push(s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, stroke: C.muted }), s('line', { x1: X0, x2: X0, y1: Y0, y2: Y1, stroke: C.muted }),
      T(1, X0 - 4, ys(hi) + 5, String(hi), { fill: C.muted, size: 12, w: 400, anchor: 'end' }), T(1, X0 - 4, ys(lo) + 5, String(lo), { fill: C.muted, size: 12, w: 400, anchor: 'end' }),
      T(1, (X0 + X1) / 2, 144, 'step', { fill: C.muted, size: 12, w: 400 }));
    const path = key => {
      const pts = hist.map((p, i) => (p[key] != null && isFinite(p[key]) ? `${xs(i)},${ys(p[key])}` : null)).filter(Boolean);
      return pts.length ? s('polyline', { points: pts.join(' '), fill: 'none', stroke: key === 'ub' ? GOLD : C.green, 'stroke-width': 3 }) : null;
    };
    k.push(path('ub'), path('inc'));
    const last = hist[hist.length - 1];
    if (last && isFinite(last.ub)) k.push(T(1, X1, ys(last.ub) - 6, `bound ${fr(last.ub)}`, { fill: GOLD, size: 13, anchor: 'end' }));
    if (last && last.inc != null) k.push(T(1, X1, ys(last.inc) + 17, `incumbent ${last.inc}`, { fill: C.green, size: 13, anchor: 'end' }));
    chart.replaceChildren(...k.filter(Boolean));
  }

  function draw() {
    drawGraph(); drawTree(); drawChart();
    msg.textContent = msgText; msg.style.color = msgCol;
    const nd = nodes[viewId] || nodes[0], L = [];
    const rules = [];
    for (let i = 0; i < 2; i++) { if (nd.lo[i] > 0) rules.push(`${P.v[i]} ≥ ${nd.lo[i]}`); if (nd.hi[i] < INF) rules.push(`${P.v[i]} ≤ ${nd.hi[i]}`); }
    const ex = (a, b) => `${a === 1 ? '' : a}${P.v[0]} + ${b === 1 ? '' : b}${P.v[1]}`;
    L.push([`Goal: most ${ex(P.p[0], P.p[1])}`, C.ink]);
    P.cons.forEach((c, ci) => L.push([`${c.name}: ${ex(c.a[0], c.a[1])} ≤ ${c.c}`, ci ? C.pink : C.cyan]));
    L.push([`Branch: ${nd.id === 0 ? 'root (no extra rule)' : rules.join(', ')}`, C.amber]);
    if (nd.res) {
      const [x, y] = nd.res.pt;
      L.push([`Best with fractions: ${P.v[0]} = ${fr(x)}, ${P.v[1]} = ${fr(y)}`, GOLD],
        [`${P.p[0]}×${fr(x)} + ${P.p[1]}×${fr(y)} = ${fr(nd.res.val)}  (bound)`, GOLD]);
      P.cons.forEach(c => { const u = c.a[0] * x + c.a[1] * y; L.push([`  ${c.name}: ${fr(u)} ≤ ${c.c} ✓`, C.muted]); });
    } else if (nd.status !== 'open') L.push(['No point fits all the rules.', RED]);
    else L.push(['Not solved yet.', C.muted]);
    if (nd.status === 'closed') {
      const w = { none: 'Closed: infeasible (no plan).', bound: `Closed: ${fr(nd.res ? nd.res.val : 0)} ≤ incumbent ${inc ? inc.val : ''}.`, whole: 'Closed: best point is whole (integral).', cap: 'Stopped.' }[nd.why];
      L.push([w, nd.why === 'whole' ? C.green : nd.why === 'bound' ? C.amber : RED]);
    }
    const ub = upper();
    L.push(' ');
    L.push(inc ? [`Incumbent: (${inc.pt.join(', ')}) = ${inc.val} coins`, C.green] : ['Incumbent: none yet', C.muted]);
    L.push([`Upper bound: ${isFinite(ub) ? fr(ub) : 'not known yet'}`, GOLD]);
    if (inc && isFinite(ub)) L.push([`Gap: ${fr(ub)} − ${inc.val} = ${fr(ub - inc.val)}${near(ub, inc.val) ? '  ✓ proved best' : ''}`, near(ub, inc.val) ? C.green : C.ink]);
    fbox(box, L);
    note.textContent = finished()
      ? `Every branch is closed. Best plan: ${P.v[0]} = ${inc ? inc.pt[0] : '?'}, ${P.v[1]} = ${inc ? inc.pt[1] : '?'}.`
      : 'Close a branch when: no plan fits, its bound is not above the incumbent, or its best point is whole. Otherwise branch.';

    counter.textContent = `step ${steps}`;
    playBtn.textContent = timer ? 'Pause' : 'Play';
    stepBtn.disabled = finished(); stepBtn.style.opacity = stepBtn.disabled ? 0.45 : 1;
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === caseKey ? 'go' : 'ghost'); });

    if (pending >= 0 && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650, flexBasis: '100%' } }, 'Guess: what do we do with the gold branch?'),
        btn('Close: no plan', () => guess('none')), btn('Close: cannot beat incumbent', () => guess('bound')),
        btn('Close: whole answer', () => guess('whole')), btn('Branch', () => guess('branch')));
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.amber;
    guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ key: caseKey, video: isVideo(), done: finished(), guessRight, anyInfeasible });
  }

  buildEdits(); reset(); draw();
  return () => stop();
}
