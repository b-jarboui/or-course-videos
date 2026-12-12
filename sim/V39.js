// V39 Try it: prove the cheapest courier circuit.
// The learner taps arrows to choose trips (1 = chosen, 0 = left out) and sees the in/out checks,
// the cost, and whether the courier can really reach every site. Tapping sites draws the blue
// circle; "Add cut" requires at least one chosen exit from it. The lower bound is the cheapest plan
// that passes every check so far. Step repeats the method: cheapest plan, circle a loop, add its cut.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', RED = '#ff4d6d', BLUE = '#60a5fa', SOFT = '#b2bdd9';
  const MONO = 'Consolas, monospace';
  const N = 4, IDX = [0, 1, 2, 3];

  const mkCost = (near, far) => IDX.map(i => IDX.map(j => (i === j ? 0 : ((i < 2) === (j < 2) ? near : far))));
  const CASES = {
    courier: { key: 'courier', title: 'Courier (video)', names: ['A', 'B', 'C', 'D'], unit: 'coins', one: 'coin', word: 'site', cost: mkCost(1, 4) },
    library: { key: 'library', title: 'Library cart (video)', names: ['P', 'Q', 'R', 'S'], unit: 'minutes', one: 'minute', word: 'room', cost: mkCost(2, 5) },
  };
  let P = CASES.courier, caseKey = 'courier';
  let sel, group, cuts, phase, rounds, hist, timer = null, speed = 2;
  let guessMsg = '', guessOk = true, guessFor = '', msgText = '', msgCol = C.ink;

  // ---------- maths ----------
  const PERMS = [];
  (function gen(a, used) {
    if (a.length === N) { PERMS.push(a.slice()); return; }
    for (let j = 0; j < N; j++) if (!used[j]) { used[j] = true; a.push(j); gen(a, used); a.pop(); used[j] = false; }
  })([], []);
  const DERANG = PERMS.filter(p => p.every((j, i) => j !== i));
  const permCost = p => p.reduce((t, j, i) => t + P.cost[i][j], 0);
  const inMask = (m, i) => (m >> i) & 1;
  const passesCut = (p, m) => IDX.some(i => inMask(m, i) && !inMask(m, p[i]));
  const loopsOf = p => {
    const seen = [], out = [];
    IDX.forEach(i => { if (seen[i]) return; const L = []; let k = i; while (!seen[k]) { seen[k] = true; L.push(k); k = p[k]; } out.push(L); });
    return out;
  };
  function cheapest(cutList) {
    let best = null;
    for (const p of DERANG) if (cutList.every(m => passesCut(p, m))) {
      const c = permCost(p);
      if (!best || c < best.c || (c === best.c && loopsOf(p).length < loopsOf(best.p).length)) best = { p, c };
    }
    return best;
  }
  const bestCircuit = () => {
    let b = null;
    for (const p of DERANG) if (loopsOf(p).length === 1) { const c = permCost(p); if (!b || c < b) b = c; }
    return b;
  };
  const ins = () => IDX.map(j => IDX.reduce((t, i) => t + sel[i][j], 0));
  const outs = () => IDX.map(i => sel[i].reduce((t, v) => t + v, 0));
  const succOf = () => {
    const I = ins(), O = outs();
    if (!IDX.every(i => I[i] === 1 && O[i] === 1)) return null;
    return IDX.map(i => sel[i].indexOf(1));
  };
  const chosenList = () => { const L = []; IDX.forEach(i => IDX.forEach(j => { if (sel[i][j]) L.push([i, j]); })); return L; };
  const reach = () => {
    const seen = [true, false, false, false], q = [0];
    while (q.length) { const i = q.shift(); IDX.forEach(j => { if (sel[i][j] && !seen[j]) { seen[j] = true; q.push(j); } }); }
    return seen;
  };
  const exitsOf = m => {
    const L = [];
    IDX.forEach(i => IDX.forEach(j => { if (inMask(m, i) && !inMask(m, j)) L.push([i, j]); }));
    return L;
  };
  const maskOf = set => [...set].reduce((t, i) => t | (1 << i), 0);
  const nm = i => P.names[i];
  const setName = m => '{' + IDX.filter(i => inMask(m, i)).map(nm).join(', ') + '}';
  const lowerBound = () => { const b = cheapest(cuts); return b ? b.c : 0; };
  // quick reason for a group: 2 crossings and 2 other arrows, each at its lowest price
  function quickReason(m) {
    const cross = [], other = [];
    IDX.forEach(i => IDX.forEach(j => { if (i !== j) (inMask(m, i) !== inMask(m, j) ? cross : other).push(P.cost[i][j]); }));
    const c = Math.min(...cross), o = Math.min(c, other.length ? Math.min(...other) : c);  // remaining arrows: cheapest of all
    return { c, o, total: 2 * c + 2 * o };
  }

  // ---------- actions ----------
  function say(t, col) { msgText = t; msgCol = col || C.ink; }
  function blank() { sel = IDX.map(() => [0, 0, 0, 0]); }
  function reset() {
    stop(); blank(); group = new Set(); cuts = []; phase = 0; rounds = 0; hist = []; guessMsg = ''; guessFor = '';
  }
  function load(k) {
    caseKey = k;
    if (k === 'random') {
      const c = IDX.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) c[i][j] = c[j][i] = rnd(1, 9);
      P = { key: 'random', title: 'Random', names: ['A', 'B', 'C', 'D'], unit: 'coins', one: 'coin', word: 'site', cost: c };
    } else P = CASES[k];
    reset();
    say(k === 'courier' ? 'Courier from the video. Tap arrows to choose trips, or press Step.'
      : k === 'library' ? 'Library cart from the video. Times are minutes. Tap arrows, or press Step.'
      : 'New random prices (same both ways). Press Step, or build your own plan.', C.cyan);
    draw();
  }
  function toggleArrow(i, j) {
    stop(); sel[i][j] = 1 - sel[i][j]; phase = 0; guessMsg = '';
    say(`${nm(i)} → ${nm(j)} = ${sel[i][j]} (${P.cost[i][j]} ${P.cost[i][j] === 1 ? P.one : P.unit}).`, sel[i][j] ? GOLD : C.muted);
    draw();
  }
  function toggleSite(i) {
    stop(); if (group.has(i)) group.delete(i); else group.add(i); phase = 0; guessMsg = '';
    say(group.size ? `Blue circle: ${setName(maskOf(group))}. Count the chosen arrows that leave it.` : 'Blue circle is empty.', BLUE);
    draw();
  }
  function addCut() {
    const m = maskOf(group);
    if (!group.size || group.size === N) { say('Circle some sites, but not all of them.', C.amber); draw(); return false; }
    const comp = (~m) & 15;
    if (cuts.includes(m) || cuts.includes(comp)) { say('This cut is already in the model.', C.amber); draw(); return false; }
    const before = lowerBound();
    if (!hist.length) hist.push(before);
    cuts.push(m); rounds++;
    const after = lowerBound();
    hist.push(after);
    say(`Cut added: exits from ${setName(m)} must add up to at least 1. Lower bound ${before} → ${after} ${P.unit}.`, C.green);
    return true;
  }
  // repeat: 0 cheapest plan passing the checks, 1 circle a loop, 2 add its cut
  function step() {
    if (phase === 0) {
      const b = cheapest(cuts);
      if (!b) return false;
      blank(); b.p.forEach((j, i) => { sel[i][j] = 1; });
      group = new Set();
      if (!hist.length) hist.push(b.c);
      const L = loopsOf(b.p);
      if (L.length === 1) {
        say(`Cheapest plan that passes every check: ${L[0].concat(L[0][0]).map(nm).join(' → ')}, ${b.c} ${P.unit}. It is one circuit and it matches the lower bound. Proved!`, C.green);
        draw(); return false;
      }
      say(`Cheapest plan that passes every check costs ${b.c} ${P.unit}, but it has ${L.length} separate loops.`, C.amber);
      phase = 1;
    } else if (phase === 1) {
      const p = succOf(), L = p ? loopsOf(p) : [];
      const loop = L.find(l => l.includes(0)) || L[0];
      group = new Set(loop);
      say(`Circle the loop ${setName(maskOf(group))}: zero chosen arrows leave it. Guess the new lower bound.`, BLUE);
      phase = 2; stop();   // pause so the learner can answer the guess
    } else {
      addCut(); phase = 0;
    }
    draw();
    return true;
  }
  function play() { if (timer) return; timer = setInterval(() => { if (!step()) { stop(); draw(); } }, 2000 / speed); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function guess(v, key) {
    if (guessFor === key + ':done' || !group.size || group.size === N || key !== `${caseKey}|${maskOf(group)}|${cuts.join(',')}`) return;
    const m = maskOf(group), nbp = cheapest(cuts.concat([m]));
    if (!nbp) return;
    const nb = nbp.c;
    guessOk = v === nb; guessFor = key + ':done';
    const r = quickReason(m);
    guessMsg = (guessOk ? `Yes! ${nb} ${P.unit}. ` : `Not quite: it is ${nb} ${P.unit}. `) +
      `Leaving the circle needs a way back: 2 crossings ≥ ${r.c} + ${r.c}, 2 other trips ≥ ${r.o} + ${r.o}.`;
    if (r.total < nb) guessMsg += ` That quick check gives at least ${r.total}. Checking all allowed plans raises it to ${nb}.`;
    draw();
  }

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 640, VH = NARROW ? 505 : 400, F = NARROW ? 1.15 : 1, R = NARROW ? 30 : 32;
  const POS = NARROW ? [[90, 80], [310, 80], [310, 400], [90, 400]] : [[120, 90], [120, 310], [520, 310], [520, 90]];
  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Map of four sites with one-way trips' });
  const chart = s('svg', { viewBox: '0 0 320 140', role: 'img', 'aria-label': 'Lower bound per round' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const msg = h('div', { style: { marginTop: '.7rem', fontWeight: 650, minHeight: '1.4em' } });
  const stepBtn = btn('Step', () => { stop(); step(); }, 'go');
  const playBtn = btn('Play', () => { if (timer) stop(); else play(); draw(); });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].title, () => load(k)); b.dataset.k = k; return b; });
  const cutBtn = btn('Add cut for the blue circle', () => { stop(); addCut(); phase = 0; draw(); }, 'go');
  const arrowRow = h('div', { class: 'sim-row' });   // phone: big buttons for every arrow
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: prove the cheapest circuit'),
    h('p', { class: 'sub' }, 'Numbers on arrows are travel prices. Tap an arrow: gold means chosen (1), grey means left out (0). Tap a site to put it in the blue circle.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data (random)', () => load('random'))),
          svg, arrowRow,
          h('div', { class: 'sim-row' }, pill('gold = chosen (1)', GOLD), pill('grey = left out (0)', C.muted), pill('blue = circle', BLUE), pill('cyan dashes = exits', C.cyan)),
          msg,
          h('div', { class: 'sim-row' }, cutBtn, btn('Clear circle', () => { stop(); group = new Set(); phase = 0; draw(); }), btn('Clear arrows', () => { stop(); blank(); phase = 0; draw(); })),
          guessRow, guessFb,
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset', () => { reset(); say('Start again: no arrows, no cuts.', C.violet); draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { color: SOFT } }, 'Speed'), speedIn)),
        h('div', { class: 'sim-card' }, pill('LOWER BOUND AFTER EACH CUT', C.amber), chart)),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Courier: choose the four 1-coin arrows. Every site passes its checks. Can the courier reach C?',
      check: st => st.key === 'courier' && st.degOK && st.cost === 4 && st.loops === 2,
      why: 'No! Four coins buys two separate loops (subtours). Each site passes its own checks, but C is never reached.' },
    { text: 'Tap A and B to circle them, then add the cut. Watch the lower bound.',
      check: st => st.key === 'courier' && (st.cuts.includes(3) || st.cuts.includes(12)),
      why: 'Ten coins: an exit needs a return, so 2 crossings cost 4 + 4, and 2 other trips cost at least 1 + 1.' },
    { text: 'Build one complete circuit that matches the lower bound.',
      check: st => st.key === 'courier' && st.circuit && st.cost === st.bound,
      why: 'Proved! A → B → C → D → A costs 1 + 4 + 1 + 4 = 10, and no circuit can cost less than 10.' },
    { text: 'Library cart: prove the fastest circuit (circuit = lower bound).',
      check: st => st.key === 'library' && st.circuit && st.cost === st.bound,
      why: 'Yes! 2 + 5 + 2 + 5 = 14 minutes, and the cut raised the lower bound to 14. Nothing is faster.' },
  ]);

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, txt);

  function drawMap() {
    const k = [], m = maskOf(group), exitSet = new Set(group.size && group.size < N ? exitsOf(m).map(([i, j]) => i * 4 + j) : []);
    // blue circle halos
    if (group.size) {
      const mem = [...group];
      if (mem.length > 1) {
        for (let a = 0; a < mem.length; a++) for (let b = a + 1; b < mem.length; b++) {
          const [x1, y1] = POS[mem[a]], [x2, y2] = POS[mem[b]];
          if (Math.hypot(x2 - x1, y2 - y1) < 260 * (NARROW ? 1.3 : 1)) k.push(s('line', { x1, y1, x2, y2, stroke: BLUE, 'stroke-opacity': 0.18, 'stroke-width': 2 * (R + 16), 'stroke-linecap': 'round' }));
        }
      }
      mem.forEach(i => k.push(s('circle', { cx: POS[i][0], cy: POS[i][1], r: R + 16, fill: BLUE, 'fill-opacity': 0.18, stroke: BLUE, 'stroke-width': 2.5, 'stroke-dasharray': '7 5' })));
    }
    // arrows
    IDX.forEach(i => IDX.forEach(j => {
      if (i === j) return;
      const [x1, y1] = POS[i], [x2, y2] = POS[j], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const off = 11 * F, nx = -uy * off, ny = ux * off;   // keep each direction on its own side
      const sx = x1 + ux * (R + 4) + nx, sy = y1 + uy * (R + 4) + ny, ex = x2 - ux * (R + 6) + nx, ey = y2 - uy * (R + 6) + ny;
      const on = sel[i][j] === 1, isExit = exitSet.has(i * 4 + j), AH = 14 * F;
      const col = on ? GOLD : isExit ? C.cyan : '#56648c';
      const bx = ex - ux * AH, by = ey - uy * AH;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('line', { x1: sx, y1: sy, x2: ex, y2: ey, stroke: '#000', 'stroke-opacity': 0.001, 'stroke-width': 26 }),
        s('line', { x1: sx, y1: sy, x2: bx, y2: by, stroke: col, 'stroke-width': on ? 6 : isExit ? 3 : 2, 'stroke-dasharray': isExit && !on ? '7 5' : null, 'stroke-linecap': 'round' }),
        s('polygon', { points: `${ex},${ey} ${bx - uy * AH * 0.6},${by + ux * AH * 0.6} ${bx + uy * AH * 0.6},${by - ux * AH * 0.6}`, fill: col }));
      const t = 0.3, lx = sx + (ex - sx) * t + nx * 1.9, ly = sy + (ey - sy) * t + ny * 1.9, PW = 30 * F, PH = 24 * F;
      g.append(s('rect', { x: lx - PW / 2, y: ly - PH / 2, width: PW, height: PH, rx: PH / 2, fill: C.bg, stroke: col, 'stroke-width': 1.5 }),
        T(lx, ly + 6 * F, String(P.cost[i][j]), { fill: on ? GOLD : C.ink, size: 16 }));
      g.addEventListener('click', () => toggleArrow(i, j));
      k.push(g);
    }));
    // courier drives the circuit
    const p = succOf();
    if (p && loopsOf(p).length === 1) {
      const order = [0]; while (order.length < N) order.push(p[order[order.length - 1]]);
      const d = 'M' + order.concat(0).map(i => POS[i].join(' ')).join(' L');
      k.push(s('circle', { r: 9 * F, fill: GOLD, stroke: C.bg, 'stroke-width': 3 }, s('animateMotion', { dur: '4s', repeatCount: 'indefinite', path: d })));
    }
    // sites
    const I = ins(), O = outs(), rc = reach();
    IDX.forEach(i => {
      const [x, y] = POS[i], ok = I[i] === 1 && O[i] === 1;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('circle', { cx: x, cy: y, r: R, fill: C.card, stroke: ok ? C.green : C.muted, 'stroke-width': ok ? 4 : 2.5 }),
        T(x, y + 9 * F, nm(i), { size: 26, font: 'Segoe UI, Arial, sans-serif' }));
      const top = y < VH / 2;
      g.append(T(x, top ? y - R - 12 : y + R + 24 * F, `in ${I[i]} · out ${O[i]}`, { fill: ok ? C.green : C.amber, size: 14 }));
      if (i === 0) g.append(T(x, top ? y - R - 32 * F : y + R + 44 * F, 'START', { fill: C.muted, size: 13 }));
      else if (chosenList().length && !rc[i]) g.append(T(x, top ? y - R - 32 * F : y + R + 44 * F, 'not reached', { fill: RED, size: 13 }));
      g.addEventListener('click', () => toggleSite(i));
      k.push(g);
    });
    svg.replaceChildren(...k);
  }

  function drawChart(best) {
    const k = [], X0 = 36, X1 = 312, Y0 = 108, Y1 = 14;
    if (!hist.length) { chart.replaceChildren(T(160, 72, 'Press Step to start', { fill: C.muted, size: 14, w: 500 })); return; }
    const hi = Math.max(best, ...hist) + 2, ys = v => Y0 - (v / hi) * (Y0 - Y1), n = hist.length, bw = Math.min(70, (X1 - X0) / Math.max(n, 3));
    k.push(s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, stroke: C.muted }),
      s('line', { x1: X0, x2: X1, y1: ys(best), y2: ys(best), stroke: C.green, 'stroke-dasharray': '6 5', 'stroke-width': 2 }),
      T(X1, ys(best) - 6, `cheapest circuit ${best}`, { fill: C.green, size: 12, anchor: 'end' }));
    hist.forEach((v, i) => {
      const x = X0 + 8 + i * bw;
      k.push(s('rect', { x, y: ys(v), width: bw - 14, height: Y0 - ys(v), rx: 5, fill: v === best ? C.green : C.amber, 'fill-opacity': 0.75 }),
        T(x + (bw - 14) / 2, ys(v) - 6, String(v), { fill: C.ink, size: 14 }),
        T(x + (bw - 14) / 2, Y0 + 18, i === 0 ? 'start' : `cut ${i}`, { fill: C.muted, size: 12, w: 400 }));
    });
    chart.replaceChildren(...k);
  }

  function draw() {
    drawMap();
    if (NARROW) arrowRow.replaceChildren(...IDX.flatMap(i => IDX.filter(j => j !== i).map(j => {
      const b = btn(`${nm(i)}→${nm(j)}: ${sel[i][j]}`, () => toggleArrow(i, j), sel[i][j] ? 'go' : 'ghost');
      return b;
    })));
    const best = bestCircuit(), bound = lowerBound();
    drawChart(best);
    msg.textContent = msgText; msg.style.color = msgCol;

    const I = ins(), O = outs(), L = [];
    IDX.forEach(i => { const ok = I[i] === 1 && O[i] === 1; L.push([`${nm(i)}: in ${I[i]}, out ${O[i]} ${ok ? '✓' : '✗ needs 1 and 1'}`, ok ? C.green : C.amber]); });
    const ch0 = chosenList(), cost = ch0.reduce((t, [i, j]) => t + P.cost[i][j], 0);
    L.push([`Cost: ${ch0.length ? ch0.map(([i, j]) => P.cost[i][j]).join(' + ') + ' = ' : ''}${cost} ${P.unit}`, GOLD]);
    const p = succOf();
    let circuit = false, loops = 0;
    if (p) {
      const LS = loopsOf(p); loops = LS.length;
      if (LS.length === 1) {
        circuit = true;
        const order = [0]; while (order.length < N) order.push(p[order[order.length - 1]]);
        L.push([`One circuit: ${order.concat(0).map(nm).join(' → ')} ✓`, C.green]);
      } else L.push([`${LS.length} separate loops (subtours):`, RED], ...LS.map(l => [`  ${l.concat(l[0]).map(nm).join(' → ')}`, RED]));
    } else if (ch0.length) L.push(['Not every site has 1 in and 1 out yet.', C.amber]);
    if (group.size && group.size < N) {
      const m = maskOf(group), ex = exitsOf(m), sum = ex.reduce((t, [i, j]) => t + sel[i][j], 0);
      L.push(' ', [`Blue circle ${setName(m)}: exits`, BLUE],
        [`${ex.map(([i, j]) => `${nm(i)}→${nm(j)} ${sel[i][j]}`).join(', ')}`, C.cyan],
        [`sum = ${ex.map(([i, j]) => sel[i][j]).join(' + ')} = ${sum} ${sum >= 1 ? '≥ 1 ✓' : '< 1 ✗'}`, sum >= 1 ? C.green : RED]);
    }
    L.push(' ');
    if (cuts.length) {
      cuts.forEach((m, i) => {
        const r = quickReason(m), sum = exitsOf(m).reduce((t, [a, b]) => t + sel[a][b], 0);
        L.push([`Cut ${i + 1}: exits from ${setName(m)} = ${sum}, needs ≥ 1 ${sum >= 1 ? '✓' : '✗'}`, sum >= 1 ? C.green : RED],
          [`  quick check: at least ${r.c} + ${r.c} + ${r.o} + ${r.o} = ${r.total}`, C.muted]);
      });
    }
    L.push([`Lower bound: ${bound} ${P.unit}`, C.amber], ['(cheapest plan passing every check)', C.muted]);
    if (circuit) L.push(cost === bound ? [`Circuit ${cost} = lower bound ${bound}: proved cheapest!`, C.green] : [`Circuit ${cost} > lower bound ${bound}: not proved yet.`, C.ink]);
    fbox(box, L);
    note.textContent = circuit && cost === bound ? 'The circuit matches the bound, so no circuit can be cheaper.'
      : loops > 1 ? 'Every site passes its own checks, but the courier is stuck in a loop. Circle that loop and add its cut.'
      : 'Rules: one arrow in and one out at every site. Then make sure the courier can reach every site.';

    counter.textContent = `cuts ${cuts.length}`;
    playBtn.textContent = timer ? 'Pause' : 'Play';
    const m = maskOf(group);
    cutBtn.disabled = !group.size || group.size === N; cutBtn.style.opacity = cutBtn.disabled ? 0.45 : 1;
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === caseKey ? 'go' : 'ghost'); });

    // guess the new bound when the circle has no chosen exit
    const key = `${caseKey}|${m}|${cuts.join(',')}`;
    const canGuess = group.size && group.size < N && !cuts.includes(m) && !cuts.includes((~m) & 15) && p && loops > 1
      && exitsOf(m).every(([i, j]) => !sel[i][j]);
    if (canGuess && guessFor !== key + ':done') {
      const nb = cheapest(cuts.concat([m])).c, r = quickReason(m);
      const opts = [...new Set([bound, nb, nb + r.c])].sort((a, b) => a - b);
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650, flexBasis: '100%' } }, 'Guess: after this cut, the lower bound becomes…'),
        ...opts.map(v => btn(`${v} ${P.unit}`, () => guess(v, key))));
      if (guessFor !== key) { guessFor = key; guessMsg = ''; }
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.amber; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ key: caseKey, degOK: !!p, cost, loops, circuit, bound, cuts: cuts.slice() });
  }

  reset();
  say('Courier from the video. Tap arrows to choose trips, or press Step.', C.cyan);
  draw();
  return () => stop();
}
