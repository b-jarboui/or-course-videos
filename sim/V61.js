// V61 Try it: Wagner–Whitin production lots.
// The learner taps weeks to build a plan and sees its cost. Then the last-setup table fills one
// candidate at a time (Step / Play) and the winning plan is traced back. Orders, setup cost and
// storage cost can be changed, and random orders test the method.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', GREY = '#8b9bd0', ORANGE = '#fb923c';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    work: { key: 'work', name: 'Workshop (video)', item: 'kits', d: [2, 5, 1], K: 4, hc: 1 },
    print: { key: 'print', name: 'Print shop (video)', item: 'shirts', d: [3, 1, 4], K: 6, hc: 2 },
  };
  let cs, d, K, hc, setups, stepIdx = 0, timer = null, speed = 2;
  function load(k) { cs = CASES[k]; d = cs.d.slice(); K = cs.K; hc = cs.hc; setups = d.map((_, i) => i === 0); stepIdx = 0; }
  load('work');
  const isVideo = k => cs.key === k && d.join() === CASES[k].d.join() && K === CASES[k].K && hc === CASES[k].hc;
  const sameOrders = k => cs.key === k && d.join() === CASES[k].d.join() && hc === CASES[k].hc;

  // ---------- maths ----------
  function solve() {
    const n = d.length, F = [0], arg = [0], cells = [];
    for (let t = 1; t <= n; t++) {
      cells[t] = [];
      for (let j = 1; j <= t; j++) {
        let st = 0; const parts = [];
        for (let i = j + 1; i <= t; i++) if (d[i - 1] > 0) { st += d[i - 1] * (i - j) * hc; parts.push({ q: d[i - 1], w: i - j, i }); }
        cells[t][j] = { before: F[j - 1], st, parts, tot: F[j - 1] + K + st };
      }
      let bj = 1;
      for (let j = 2; j <= t; j++) if (cells[t][j].tot < cells[t][bj].tot) bj = j;
      F[t] = cells[t][bj].tot; arg[t] = bj;
    }
    const lots = [];
    for (let t = n; t > 0;) { const j = arg[t]; lots.unshift({ j, t }); t = j - 1; }
    const seq = [];
    for (let t = 1; t <= n; t++) for (let j = 1; j <= t; j++) seq.push({ type: 'c', t, j });
    for (let i = lots.length - 1; i >= 0; i--) seq.push({ type: 'tr', ...lots[i] });
    return { n, F, arg, cells, lots, seq };
  }
  function planOf(sets) {
    const n = d.length, lots = [];
    for (let j = 0; j < n; j++) if (sets[j]) { let e = j; while (e + 1 < n && !sets[e + 1]) e++; lots.push({ j: j + 1, t: e + 1 }); }
    let st = 0; const shelf = [];
    lots.forEach(l => { for (let i = l.j; i <= l.t; i++) st += d[i - 1] * (i - l.j) * hc; });
    for (let i = 1; i <= n; i++) { const l = lots.find(x => x.j <= i && i <= x.t); let c = 0; for (let m = i + 1; m <= l.t; m++) c += d[m - 1]; shelf.push(c); }
    return { lots, st, cost: K * lots.length + st, shelf };
  }
  const sumD = (a, b) => d.slice(a - 1, b).reduce((x, y) => x + y, 0);

  // ---------- step control ----------
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function step() { stop(); const S = solve(); if (stepIdx < S.seq.length) stepIdx++; draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (stepIdx >= solve().seq.length) stepIdx = 0;
    timer = setInterval(() => { const S = solve(); if (stepIdx < S.seq.length) stepIdx++; if (stepIdx >= S.seq.length) stop(); draw(); }, 1400 / speed);
    draw();
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 560', role: 'img', 'aria-label': 'Weekly orders, your plan and the last-setup table' });
  const mkStep = (color, label, get, set, min, max) => {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = sg => { const b = btn(sg > 0 ? '+' : '−', () => { const nv = get() + sg; if (nv >= min && nv <= max) { set(nv); edited(); } }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus 1' : ' minus 1')); return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label), mk(-1), val, mk(1));
    return { row, sync: () => { val.textContent = String(get()); } };
  };
  const stK = mkStep(GOLD, 'Setup cost (coins)', () => K, x => { K = x; }, 1, 30);
  const stH = mkStep(ORANGE, 'Storage: one item, one week', () => hc, x => { hc = x; }, 0, 10);
  const demandRows = h('div');
  let dSteps = [];
  function buildDemandRows() {
    dSteps = d.map((_, i) => mkStep(C.cyan, `Week ${i + 1} orders`, () => d[i], x => { d[i] = x; }, 1, 9));
    demandRows.replaceChildren(...dSteps.map(x => x.row));
  }
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { stop(); load(k); buildDemandRows(); guessMsg = ''; draw(); }); b.dataset.k = k; return b; });
  const playBtn = btn('▶ Play', play);
  const spSlider = h('input', { type: 'range', min: 1, max: 8, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: '0', accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const counter = h('div', { class: 'sim-row' });
  const box = h('div'), planBox = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: the cheapest production plan'),
    h('p', { class: 'sub' }, 'Tap a week to add or remove a setup and see your plan\'s cost. Then fill the last-setup table one candidate at a time and trace the winner back.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('gold coin = setup in your plan', GOLD), pill('green = best so far', C.green), pill('pink = now', C.pink)),
          counter,
          h('div', { class: 'sim-row' }, btn('Step ›', step, 'go'), playBtn, h('span', { style: { color: C.muted } }, 'speed'), spSlider,
            btn('Fill all', () => { stop(); stepIdx = solve().seq.length; draw(); }), btn('Reset table', () => { stop(); stepIdx = 0; draw(); }))),
        h('div', { class: 'sim-card' }, demandRows, stK.row, stH.row,
          h('div', { class: 'sim-row' },
            btn('+ week', () => { if (d.length < (NARROW ? 5 : 6)) { d.push(rnd(1, 6)); setups.push(false); buildDemandRows(); edited(); } }),
            btn('− week', () => { if (d.length > 2) { d.pop(); setups.pop(); buildDemandRows(); edited(); } }),
            btn('New random orders', randomCase),
            btn('Copy best plan', () => { const S = solve(); setups = d.map((_, i) => S.lots.some(l => l.j === i + 1)); draw(); })))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, planBox), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function edited() { stop(); stepIdx = 0; guessMsg = ''; draw(); }
  function randomCase() { d = d.map(() => rnd(1, 9)); K = rnd(2, 12); hc = rnd(1, 3); cs = { ...cs, key: 'rand' }; buildDemandRows(); guessMsg = ''; edited(); }
  function guess(j) {
    const S = solve(), n = S.n, row = S.cells[n], m = Math.min(...row.slice(1).map(c => c.tot));
    guessOk = row[j].tot === m;
    guessMsg = guessOk ? `Yes! Last setup in week ${j} gives ${row[j].tot} coins, the smallest. Fill the table to check.`
      : `Not this time: week ${j} gives ${row[j].tot} coins. Fill the last row and compare.`;
    draw();
  }

  const chal = challenges(ch, [
    { text: 'Workshop: tap the weeks to build a plan that costs exactly nine coins.',
      check: st => st.workVideo && st.planCost === 9,
      why: 'Make 2 kits in week 1 and 6 in week 2: two setups (8 coins) plus one kit waiting one week (1 coin).' },
    { text: 'Workshop: raise the setup cost until one big lot in week 1 is a cheapest plan.',
      check: st => st.workOrders && st.best === st.oneLot,
      why: 'One lot costs setup + 7. Setups in weeks 1 and 2 cost 2 × setup + 1. From a setup cost of 6, one lot is as cheap or cheaper.' },
    { text: 'Print shop: fill the whole table with Step or Play, and trace the winning plan back.',
      check: st => st.printVideo && st.allDone,
      why: 'Fourteen coins: print 4 shirts in week 1 and 4 in week 3. Storing 4 shirts costs more than a new setup.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const Tx = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);

  function draw() {
    const S = solve(), n = S.n, seq = S.seq, total = seq.length, it = cs.item;
    if (stepIdx > total) stepIdx = total;
    const done = seq.slice(0, stepIdx), cur = done[done.length - 1];
    const shown = new Set(done.filter(x => x.type === 'c').map(x => x.t + ',' + x.j));
    const rowDone = t => shown.has(t + ',' + t);
    const traced = done.filter(x => x.type === 'tr');
    const plan = planOf(setups);
    const k = [];

    // --- weeks and your plan ---
    const X0 = 8, X1 = VW - 8, colW = (X1 - X0) / n, T1 = 70, B1 = T1 + 130, unit = Math.min(13, 120 / Math.max(1, ...d)) ;
    k.push(Tx(8, 22, `Orders and your plan: ${plan.cost} coins`, { font: SANS, size: 15, weight: 700, fill: C.cyan }));
    for (let i = 0; i < n; i++) {
      const cx = X0 + colW * (i + 0.5), g = s('g', { style: 'cursor:pointer' }), lot = plan.lots.find(l => l.j === i + 1);
      const bw = Math.min(70, colW * 0.6);
      g.append(s('rect', { x: X0 + colW * i + 2, y: 30, width: colW - 4, height: B1 + 56 - 30, rx: 10, fill: setups[i] ? GOLD : C.bg, 'fill-opacity': setups[i] ? 0.07 : 0.01, stroke: setups[i] ? GOLD : C.line, 'stroke-opacity': setups[i] ? 0.5 : 1 }));
      for (let u = 0; u < d[i]; u++) g.append(s('rect', { x: cx - bw / 2, y: B1 - (u + 1) * unit + 1, width: bw, height: unit - 2, rx: 2, fill: C.cyan, 'fill-opacity': 0.75 }));
      g.append(Tx(cx, B1 + 20, `week ${i + 1}`, { fill: C.muted, size: 12, anchor: 'middle', font: SANS }),
        Tx(cx, B1 - d[i] * unit - 6, `${d[i]}`, { fill: C.cyan, size: 15, weight: 700, anchor: 'middle' }),
        Tx(cx, B1 + 40, `shelf ${plan.shelf[i]}`, { fill: plan.shelf[i] ? ORANGE : C.muted, size: colW < 80 ? 10.5 : 12, anchor: 'middle' }));
      if (lot) g.append(s('circle', { cx: cx - 22 * F, cy: 44, r: 9 * F, fill: GOLD }),
        Tx(cx - 9 * F, 49, (colW > 95 ? 'make ' : '') + sumD(lot.j, lot.t), { fill: GOLD, size: 13, weight: 700 }));
      if (i > 0) g.addEventListener('click', () => { setups[i] = !setups[i]; draw(); });
      else g.addEventListener('click', () => { guessMsg = 'Week 1 always needs a setup: its order cannot be late.'; guessOk = false; draw(); });
      k.push(g);
    }

    // --- the last-setup table ---
    const TT = B1 + 84, labW = NARROW ? 66 : 110, bestW = NARROW ? 54 : 90, cw = (VW - 8 - labW - bestW - 8) / n, rh = NARROW ? 38 : 34;
    k.push(Tx(8, TT - 12, 'Last-setup table (coins)', { font: SANS, size: 15, weight: 700, fill: C.green }));
    for (let j = 1; j <= n; j++) k.push(Tx(8 + labW + cw * (j - 0.5), TT + 18, NARROW ? `s${j}` : `setup ${j}`, { fill: C.muted, size: 12, anchor: 'middle', font: SANS }));
    k.push(Tx(VW - 8 - bestW / 2, TT + 18, 'best', { fill: C.green, size: 12, weight: 700, anchor: 'middle', font: SANS }));
    const trCells = new Set(traced.map(x => x.t + ',' + x.j));
    for (let t = 1; t <= n; t++) {
      const y = TT + 26 + (t - 1) * rh;
      k.push(Tx(8, y + rh / 2 + 5, NARROW ? `w1-${t}` : `weeks 1–${t}`, { fill: C.ink, size: 12, font: SANS }));
      for (let j = 1; j <= n; j++) {
        const x = 8 + labW + cw * (j - 1), key = t + ',' + j;
        if (j > t) { k.push(s('rect', { x: x + 2, y: y + 2, width: cw - 4, height: rh - 4, rx: 6, fill: C.bg, 'fill-opacity': .4 })); continue; }
        const isCur = cur && cur.type === 'c' && cur.t === t && cur.j === j, isBest = rowDone(t) && S.arg[t] === j, isTr = trCells.has(key);
        const col = isTr ? GOLD : isCur ? C.pink : isBest ? C.green : shown.has(key) ? C.ink : C.muted;
        k.push(s('rect', { x: x + 2, y: y + 2, width: cw - 4, height: rh - 4, rx: 6, fill: isTr ? GOLD : isBest ? C.green : C.bg, 'fill-opacity': isTr || isBest ? 0.16 : 1, stroke: col, 'stroke-width': isCur || isTr ? 3 : 1.2 }),
          Tx(x + cw / 2, y + rh / 2 + 6, shown.has(key) ? String(S.cells[t][j].tot) : '?', { fill: col, size: 15, weight: 700, anchor: 'middle' }));
      }
      const bx = VW - 8 - bestW;
      k.push(s('rect', { x: bx + 2, y: y + 2, width: bestW - 4, height: rh - 4, rx: 6, fill: C.bg, stroke: rowDone(t) ? C.green : C.line, 'stroke-width': 2 }),
        Tx(bx + bestW / 2, y + rh / 2 + 6, rowDone(t) ? String(S.F[t]) : '…', { fill: C.green, size: 15, weight: 700, anchor: 'middle' }));
    }
    const VH = TT + 26 + n * rh + 12;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(...k);

    // --- formula box: the current step ---
    const lines = [[`Setup ${K} coins, storage ${hc} per ${it.slice(0, -1)}-week`, C.muted]];
    if (!cur) lines.push('Press "Step" to try the first candidate.', ['Candidate = best before + one setup + storage', C.muted]);
    else if (cur.type === 'c') {
      const c = S.cells[cur.t][cur.j];
      lines.push([`Weeks 1–${cur.t}, last setup in week ${cur.j}`, C.pink],
        `Lot makes ${sumD(cur.j, cur.t)} ${sumD(cur.j, cur.t) === 1 ? it.slice(0, -1) : it}`,
        cur.j === 1 ? 'Best before week 1 = 0' : `Best before = best for weeks 1–${cur.j - 1} = ${c.before}`,
        `One setup = ${K}`,
        c.parts.length ? `Storage = ${c.parts.map(p => `${p.q}×${p.w}×${hc}`).join(' + ')} = ${c.st}` : 'Storage = 0 (nothing waits)',
        [`Candidate = ${c.before} + ${K} + ${c.st} = ${c.tot}`, C.amber]);
      if (cur.j === cur.t) {
        const row = S.cells[cur.t].slice(1).map(x => x.tot);
        lines.push([`Best for weeks 1–${cur.t} = smallest of ${row.join(', ')} = ${S.F[cur.t]}`, C.green]);
      }
    } else {
      lines.push([`Trace back: last setup in week ${cur.j}`, GOLD], `It makes ${sumD(cur.j, cur.t)} ${it} for weeks ${cur.j}–${cur.t}.`,
        cur.j > 1 ? `Before it: look at the row for weeks 1–${cur.j - 1}.` : 'Nothing comes before week 1. Done!');
      if (stepIdx === total) lines.push([`Best plan: ${d.map((_, i) => { const l = S.lots.find(x => x.j === i + 1); return l ? sumD(l.j, l.t) : 0; }).join(', ')} → ${S.F[n]} coins`, C.green]);
    }
    fbox(box, lines);
    fbox(planBox, [[`Your plan: ${d.map((_, i) => { const l = plan.lots.find(x => x.j === i + 1); return l ? sumD(l.j, l.t) : 0; }).join(', ')}`, GOLD],
      `${plan.lots.length} setup${plan.lots.length > 1 ? 's' : ''} × ${K} = ${plan.lots.length * K}; storage ${plan.st}`,
      [`Cost = ${plan.lots.length * K} + ${plan.st} = ${plan.cost} coins`, plan.cost === S.F[n] ? C.green : C.amber],
      plan.cost === S.F[n] ? ['This is a cheapest plan!', C.green] : [`Cheapest possible: ${S.F[n]} (fill the table to see it)`, C.muted]]);
    planBox.style.borderColor = GOLD;
    note.textContent = 'Make items early only when storing them is cheaper than a new setup. If both cost the same, both plans are equally cheap.';
    counter.replaceChildren(pill(`STEP ${stepIdx} OF ${total}`, C.cyan), pill(stepIdx > S.seq.filter(x => x.type === 'c').length ? 'TRACING BACK' : 'FILLING THE TABLE', C.amber));
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    stK.sync(); stH.sync(); dSteps.forEach(x => x.sync());
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs.key ? 'go' : 'ghost'); });
    guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: for weeks 1–${n}, which week for the last setup wins?`),
      ...d.map((_, i) => btn(String(i + 1), () => guess(i + 1))));
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    const oneLot = S.cells[n][1].tot;
    chal.update({ workVideo: isVideo('work'), workOrders: sameOrders('work'), printVideo: isVideo('print'), planCost: plan.cost, best: S.F[n], oneLot, allDone: stepIdx === total });
  }

  buildDemandRows();
  draw();
  return () => stop();
}
