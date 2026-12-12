// V62 Try it: production, stock and overtime over three months.
// The learner sets regular and overtime lots per month. The monthly stock balance and the cost update
// at once; Step walks through the months one balance at a time. Orders, capacity, stock cost and
// overtime cost can be changed, and the sim finds the cheapest plan to compare with.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', BLUE = '#60a5fa', ORANGE = '#fb923c';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    fact: { key: 'fact', name: 'Factory (video)', item: 'lots', one: 'lot', d: [4, 8, 5], cap: 6, hc: 1, ot: 3, R: [6, 6, 6], O: [0, 0, 0] },
    bake: { key: 'bake', name: 'Bakery (video)', item: 'batches', one: 'batch', d: [2, 5, 2], cap: 3, hc: 2, ot: 5, R: [3, 3, 3], O: [0, 0, 0] },
  };
  let cs, d, cap, hc, ot, R, O, stepIdx = 0, timer = null;
  function load(k) { cs = CASES[k]; d = cs.d.slice(); cap = cs.cap; hc = cs.hc; ot = cs.ot; R = cs.R.slice(); O = cs.O.slice(); stepIdx = 0; }
  load('fact');
  const base = k => cs.key === k && cap === CASES[k].cap && ot === CASES[k].ot;

  // ---------- maths ----------
  function balance(Rr, Oo) {
    let I = 0, ok = true, cost = 0; const rows = [];
    for (let t = 0; t < 3; t++) {
      const start = I; I = start + Rr[t] + Oo[t] - d[t];
      if (I < 0) ok = false;
      const c = Math.max(0, I) * hc + Oo[t] * ot;
      cost += c; rows.push({ start, end: I, c });
      if (I < 0) I = 0; // what is still due is late; the next month starts from an empty shelf
    }
    return { rows, ok, cost };
  }
  function best() {
    const tot = d.reduce((a, x) => a + x, 0);
    let states = new Map([[0, { cost: 0, R: [], O: [] }]]);
    for (let t = 0; t < 3; t++) {
      const rest = d.slice(t + 1).reduce((a, x) => a + x, 0), next = new Map();
      for (const [I0, st] of states) for (let r = 0; r <= cap; r++) for (let o = 0; o <= tot; o++) {
        const I = I0 + r + o - d[t];
        if (I < 0) continue;
        if (I > rest) break;
        const c = st.cost + I * hc + o * ot, old = next.get(I);
        if (!old || c < old.cost - 1e-9) next.set(I, { cost: c, R: [...st.R, r], O: [...st.O, o] });
      }
      states = next;
    }
    return states.get(0) || { cost: Infinity, R: [0, 0, 0], O: [0, 0, 0] };
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 420', role: 'img', 'aria-label': 'Three months of production, stock and orders' });
  const mkStep = (color, label, get, set, min, max) => {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = sg => { const b = btn(sg > 0 ? '+' : '−', () => { const nv = get() + sg; if (nv >= min() && nv <= max()) { set(nv); edited(); } }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus 1' : ' minus 1')); return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label), mk(-1), val, mk(1));
    return { row, sync: () => { val.textContent = String(get()); } };
  };
  const c0 = x => () => x;
  const planSteps = [0, 1, 2].flatMap(t => [
    mkStep(BLUE, `Month ${t + 1}: regular`, () => R[t], x => { R[t] = x; }, c0(0), () => cap),
    mkStep(ORANGE, `Month ${t + 1}: overtime`, () => O[t], x => { O[t] = x; }, c0(0), c0(15))]);
  const dataSteps = [
    ...[0, 1, 2].map(t => mkStep(C.ink, `Month ${t + 1} order`, () => d[t], x => { d[t] = x; }, c0(0), c0(15))),
    mkStep(BLUE, 'Regular hours: most per month', () => cap, x => { cap = x; R = R.map(r => Math.min(r, x)); }, c0(1), c0(10)),
    mkStep(GOLD, 'Stock cost: one lot or batch, one month', () => hc, x => { hc = x; }, c0(0), c0(8)),
    mkStep(ORANGE, 'Extra cost of one overtime lot or batch', () => ot, x => { ot = x; }, c0(0), c0(10))];
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { stop(); load(k); guessMsg = ''; draw(); }); b.dataset.k = k; return b; });
  const playBtn = btn('▶ Play', play);
  const counter = h('div', { class: 'sim-row' });
  const box = h('div'), log = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: stock or overtime?'),
    h('p', { class: 'sub' }, 'Choose how many lots (or batches) to make in regular hours and on overtime each month. Every order must be ready in its own month. Find the cheapest plan.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('saved from last month', GOLD), pill('regular hours', BLUE), pill('overtime', ORANGE), pill('order', C.ink)),
          counter,
          h('div', { class: 'sim-row' }, btn('Step: next month ›', step, 'go'), playBtn, btn('Start again', () => { stop(); stepIdx = 0; draw(); }))),
        h('div', { class: 'sim-card' },
          h('div', { style: { fontWeight: 700, color: C.cyan } }, 'Your plan'), ...planSteps.map(x => x.row),
          h('div', { class: 'sim-row' }, btn('Show cheapest plan', () => { const b = best(); if (b.cost < Infinity) { R = b.R.slice(); O = b.O.slice(); } edited(); }),
            btn('Regular hours full', () => { R = [cap, cap, cap]; O = [0, 0, 0]; edited(); }))),
        h('div', { class: 'sim-card' },
          h('div', { style: { fontWeight: 700, color: C.cyan } }, 'The case'), ...dataSteps.map(x => x.row),
          h('div', { class: 'sim-row' }, btn('New random case', randomCase)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, log), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function step() { stop(); stepIdx = stepIdx >= 3 ? 1 : stepIdx + 1; draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (stepIdx >= 3) stepIdx = 0;
    timer = setInterval(() => { stepIdx++; if (stepIdx >= 3) stop(); draw(); }, 1300);
    draw();
  }
  function edited() { stop(); guessMsg = ''; draw(); }
  function randomCase() {
    stop();
    cap = rnd(3, 8); d = [rnd(1, cap), rnd(cap + 1, cap + 4), rnd(1, cap)]; hc = rnd(1, 3); ot = rnd(2, 6);
    R = [cap, cap, cap]; O = [0, 0, 0]; cs = { ...cs, key: 'rand' }; stepIdx = 0; guessMsg = ''; draw();
  }
  function guess(i, ans) {
    guessOk = i === ans;
    const early = `Making one ${cs.one} a month early costs ${hc}`, over = `one overtime ${cs.one} costs ${ot}`;
    guessMsg = (guessOk ? 'Yes! ' : 'Not quite. ') + `${early}; ${over}.` + (hc < ot ? ' Stock is cheaper.' : hc > ot ? ' Overtime is cheaper.' : ' They cost the same.');
    draw();
  }

  const chal = challenges(ch, [
    { text: 'Factory: build a plan with every order on time that costs two coins.',
      check: st => st.fact && st.d === '4,8,5' && st.hc === 1 && st.ok && st.cost === 2,
      why: 'Make 6, 6 and 5. Two lots wait one month for the busy month: 2 × 1 = 2 coins, and no overtime.' },
    { text: 'Factory: raise the month 2 order to 9. Find the cheapest plan.',
      check: st => st.fact && st.d === '4,9,5' && st.hc === 1 && st.ok && st.cost === st.best,
      why: 'Only two lots can be saved in month 1, so one lot must be overtime: 2 + 3 = 5 coins.' },
    { text: 'Factory: set the stock cost to 4 coins. Find the cheapest plan now.',
      check: st => st.fact && st.d === '4,8,5' && st.hc === 4 && st.ok && st.cost === st.best,
      why: 'Now one saved lot costs 4 but one overtime lot costs 3, so overtime wins: 2 × 3 = 6 coins.' },
    { text: 'Bakery: find the cheapest plan.',
      check: st => st.bake && st.d === '2,5,2' && st.hc === 2 && st.ok && st.cost === st.best,
      why: 'Save one batch from month 1 (2 coins) and bake one on overtime in month 2 (5 coins): 7 coins.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const Tx = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);

  function draw() {
    const B = balance(R, O), bp = best(), k = [];
    const top = Math.max(...d, ...B.rows.map((r, t) => r.start + R[t] + O[t]), cap, 1);
    const T1 = 70, B1 = NARROW ? 300 : 290, colW = (VW - 16) / 3, bw = Math.min(80, colW * 0.38);
    const Y = v => B1 - v / top * (B1 - T1);
    k.push(Tx(8, 24, B.ok ? `Plan cost: ${B.cost} coins` : 'Some orders are late!', { font: SANS, size: 16, weight: 700, fill: B.ok ? C.green : C.pink }));
    // legend for the dashed line sits in the header row, so it never covers the bar labels
    const limLab = `regular limit ${cap}`, limW = limLab.length * 7.2 * F;
    k.push(s('line', { x1: 8, x2: VW - 8, y1: Y(cap), y2: Y(cap), stroke: BLUE, 'stroke-opacity': .5, 'stroke-dasharray': '6 6' }),
      s('line', { x1: VW - 10 - limW - 30, x2: VW - 10 - limW - 6, y1: 20, y2: 20, stroke: BLUE, 'stroke-width': 2, 'stroke-dasharray': '6 4' }),
      Tx(VW - 10, 24, limLab, { fill: BLUE, size: 12, anchor: 'end' }));
    for (let t = 0; t < 3; t++) {
      const r = B.rows[t], cx = 8 + colW * (t + 0.5), x = cx - bw - 4, active = stepIdx === t + 1, seen = stepIdx === 0 || t < stepIdx;
      k.push(s('rect', { x: 8 + colW * t + 3, y: 36, width: colW - 6, height: B1 + 64 - 36, rx: 12, fill: active ? C.pink : C.bg, 'fill-opacity': active ? 0.08 : 0.01, stroke: active ? C.pink : C.line }));
      // supply stack: saved + regular + overtime
      let y0 = 0;
      [[r.start, GOLD], [R[t], BLUE], [O[t], ORANGE]].forEach(([v, col]) => {
        if (v > 0) {
          k.push(s('rect', { x, y: Y(y0 + v), width: bw, height: Y(y0) - Y(y0 + v), rx: 4, fill: col, 'fill-opacity': seen ? 0.85 : 0.3, stroke: C.bg, 'stroke-width': 1.5 }));
          if (Y(y0) - Y(y0 + v) > 16 * F) k.push(Tx(x + bw / 2, (Y(y0) + Y(y0 + v)) / 2 + 5, String(v), { fill: '#06202a', size: 13, weight: 700, anchor: 'middle' }));
        }
        y0 += v;
      });
      // order bar
      k.push(s('rect', { x: cx + 4, y: Y(d[t]), width: bw, height: B1 - Y(d[t]), rx: 4, fill: 'none', stroke: C.ink, 'stroke-width': 2.5, 'stroke-dasharray': seen ? null : '4 4' }),
        Tx(cx + 4 + bw / 2, Y(d[t]) - 6, `order ${d[t]}`, { fill: C.ink, size: 12, weight: 700, anchor: 'middle' }),
        Tx(x + bw / 2, Y(y0) - 6, `${y0}`, { fill: C.cyan, size: 13, weight: 700, anchor: 'middle' }),
        Tx(cx, B1 + 20, `month ${t + 1}`, { fill: C.muted, size: 13, anchor: 'middle', font: SANS }),
        Tx(cx, B1 + 44, r.end < 0 ? `${-r.end} late!` : `left ${r.end}`, { fill: r.end < 0 ? C.pink : r.end > 0 ? GOLD : C.muted, size: 13, weight: 700, anchor: 'middle' }));
      if (t < 2 && r.end > 0) k.push(s('path', { d: `M${cx + bw / 2 + 10},${B1 + 40} L${8 + colW * (t + 1) + colW / 2 - bw - 8},${B1 + 40}`, stroke: GOLD, 'stroke-width': 2, fill: 'none' }),
        Tx(8 + colW * (t + 1), B1 + 34, '→', { fill: GOLD, size: 16, weight: 700, anchor: 'middle' }));
    }
    k.push(s('line', { x1: 8, x2: VW - 8, y1: B1, y2: B1, stroke: C.muted }));
    svg.setAttribute('viewBox', `0 0 ${VW} ${B1 + 60}`);
    svg.replaceChildren(...k);

    // --- formula box: the balance for every month ---
    const lines = [['End stock = start + regular + overtime − order', C.muted]];
    for (let t = 0; t < 3; t++) {
      const r = B.rows[t], col = r.end < 0 ? C.pink : stepIdx === t + 1 ? C.amber : C.ink;
      if (stepIdx && t >= stepIdx) { lines.push([`Month ${t + 1}: …`, C.muted]); continue; }
      lines.push([`Month ${t + 1}: ${r.start} + ${R[t]} + ${O[t]} − ${d[t]} = ${r.end}`, col],
        r.end < 0 ? [`  ${-r.end} still due: not allowed`, C.pink] : [`  cost ${r.end}×${hc} + ${O[t]}×${ot} = ${r.c}`, C.muted]);
    }
    if (!stepIdx || stepIdx >= 3) {
      lines.push(B.ok ? [`Total = ${B.rows.map(r => r.c).join(' + ')} = ${B.cost} coins`, C.green] : ['This plan is not allowed: some orders are late. Fix the late months first.', C.pink],
        [`Cheapest possible: ${bp.cost === Infinity ? '—' : bp.cost + ' coins'}`, GOLD]);
    }
    fbox(box, lines);
    if (stepIdx) {
      const t = stepIdx - 1, r = B.rows[t];
      fbox(log, [[`Month ${t + 1}`, C.pink], `Start with what was left: ${r.start}.`, `Add what we make: ${R[t]} regular + ${O[t]} overtime.`,
        `Take away the order: ${d[t]}.`, r.end < 0 ? [`${r.start + R[t] + O[t]} − ${d[t]} = ${r.end}: ${-r.end} ${cs.item} late!`, C.pink] : [`${r.start + R[t] + O[t]} − ${d[t]} = ${r.end} left on the shelf.`, C.green]]);
    } else fbox(log, ['Press "Step" to follow the months one by one.']);
    log.style.borderColor = C.line;
    note.textContent = 'Carry stock when it costs less than overtime. A lot kept two months costs the stock cost twice. Use overtime for any shortage that is left.';
    counter.replaceChildren(pill(stepIdx ? `MONTH ${stepIdx} OF 3` : 'ALL MONTHS', C.cyan), pill(B.ok ? 'ALL ON TIME' : 'LATE ORDERS', B.ok ? C.green : C.pink), pill(B.ok && B.cost === bp.cost ? 'CHEAPEST ✓' : `BEST ${bp.cost}`, GOLD));
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    planSteps.forEach(x => x.sync()); dataSteps.forEach(x => x.sync());
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs.key ? 'go' : 'ghost'); });

    const peak = d.findIndex((x, i) => i > 0 && x > cap);
    if (peak > 0) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: month ${peak + 1} needs ${d[peak] - cap} more than regular hours give. Cheaper per ${cs.one}?`),
        btn('one month early', () => guess(0, hc < ot ? 0 : hc > ot ? 1 : 2)), btn('overtime', () => guess(1, hc < ot ? 0 : hc > ot ? 1 : 2)), btn('the same', () => guess(2, hc < ot ? 0 : hc > ot ? 1 : 2)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ fact: base('fact'), bake: base('bake'), d: d.join(), hc, ok: B.ok, cost: B.cost, best: bp.cost });
  }

  draw();
  return () => stop();
}
