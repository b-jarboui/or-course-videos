// Try it: the flour blending problem (and the snack mix).
// The learner fills the sack with x kg of A and y kg of B (- / + buttons, swaps, video blends, random full sacks).
// At once they see the weight rule, the protein rule (gauge with the green mark), the cost with the full calculation,
// and 3 self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c';

  // the two cases of the video (shares in percent, prices in coins per kg)
  const CASES = {
    flour: { name: 'Flour sack', W: 10, need: 18, pa: 10, pb: 30, ca: 2, cb: 4, A: 'Flour A', B: 'Flour B',
      part: 'protein', Part: 'Protein', thing: 'sack', start: [0, 0], best: 28,
      blends: [[7, 3], [6, 4], [5, 5]] },
    snack: { name: 'Snack mix', W: 5, need: 28, pa: 20, pb: 40, ca: 1, cb: 3, A: 'Mix A', B: 'Mix B',
      part: 'nuts', Part: 'Nuts', thing: 'bag', start: [0, 0], best: 9,
      blends: [[4, 1], [3, 2], [2, 3]] },
  };
  let K = CASES.flour, x = K.start[0], y = K.start[1];
  let trials = 0, okCount = 0, best = Infinity, flash = '', flashT = 0;

  // all amounts are whole kilograms; part weights in hundredths of a kg (exact)
  const weight = () => x + y;
  const part100 = () => K.pa * x + K.pb * y;           // = 100 × kg of protein (or nuts)
  const need100 = () => K.need * K.W;                  // = 100 × kg needed
  const cost = () => K.ca * x + K.cb * y;
  const kg = v100 => fmt(v100 / 100);

  // ---------- elements ----------
  const svg = s('svg', { role: 'img', 'aria-label': 'The sack as 1 kg blocks, and the protein gauge with the green mark' });
  const titleEl = h('h2', {});
  const subEl = h('p', { class: 'sub' });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const statusEl = h('div', { style: { fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.35, marginBottom: '.6rem' } });
  const costEl = h('div', { style: { font: '700 1.5rem/1.3 Consolas, monospace', color: C.amber, marginBottom: '.6rem' } });

  const valPill = col => h('span', { class: 'sim-pill', style: { fontSize: '1.25rem', minWidth: '4.2rem', textAlign: 'center', color: col, borderColor: col } });
  const xVal = valPill(BLUE), yVal = valPill(ORANGE);
  const big = b => { b.style.minWidth = '3.4rem'; b.style.fontSize = '1.35rem'; return b; };
  const nameA = h('span', { style: { minWidth: '6.2rem', fontWeight: 650, color: BLUE } });
  const nameB = h('span', { style: { minWidth: '6.2rem', fontWeight: 650, color: ORANGE } });
  const ctrl = (nm, val, dec, inc) => h('div', { class: 'sim-row', style: { flexWrap: 'nowrap' } }, nm, big(btn('−', dec)), val, big(btn('+', inc)));
  const blendRow = h('div', { class: 'sim-row' });
  const caseBtns = {
    flour: btn('Flour sack', () => setCase('flour')),
    snack: btn('Snack mix', () => setCase('snack')),
  };

  root.append(h('div', { class: 'sim' },
    titleEl, subEl,
    h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '1rem' } },
      h('span', { style: { fontWeight: 650, color: C.muted } }, 'Product:'), caseBtns.flour, caseBtns.snack),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        ctrl(nameA, xVal, () => change(-1, 0), () => change(1, 0)),
        ctrl(nameB, yVal, () => change(0, -1), () => change(0, 1)),
        h('div', { class: 'sim-row' },
          btn('Swap 1 kg: A → B', () => change(-1, 1), 'go'),
          btn('Swap 1 kg: B → A', () => change(1, -1))),
        blendRow,
        h('div', { class: 'sim-row' },
          btn('Random full sack', randomSack, 'go'),
          btn('Start again', () => { trials = 0; okCount = 0; best = Infinity; setBlend(K.start[0], K.start[1]); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, costEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Flour sack: find a FULL 10 kg sack with some Flour B that still does NOT have enough protein.',
      check: st => st.flour && st.w === 10 && st.y > 0 && st.p100 < 180,
      why: 'Right! Like 7 kg A + 3 kg B: 0.7 + 0.9 = 1.6 kg of protein, less than 1.8. A full sack is not enough.' },
    { text: 'Flour sack: find a sack that passes every rule, but costs MORE than 28 coins.',
      check: st => st.flour && st.ok && st.cost > 28,
      why: 'Yes! Like 5 kg A + 5 kg B: 10 + 20 = 30 coins. It is allowed, but more Flour B costs more.' },
    { text: 'Flour sack: find the CHEAPEST sack that passes every rule.',
      check: st => st.flour && st.ok && st.cost === 28,
      why: 'Optimal! 6 kg A + 4 kg B = 12 + 16 = 28 coins. Just enough of the expensive flour. Now try the snack mix!' },
  ]);

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, VH = NARROW ? 330 : 300, F = NARROW ? 1.2 : 1;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const mono = 'Consolas, monospace', sans = 'Segoe UI, Arial, sans-serif';
  const lab = (tx, ty, txt, col, anchor = 'start', size = 15) => s('text', { x: tx, y: ty, fill: col, 'font-size': size * F,
    'font-weight': 700, 'font-family': sans, 'text-anchor': anchor, stroke: C.bg, 'stroke-width': 4, 'paint-order': 'stroke' }, txt);

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0) return warn('No negative weights! Zero kilograms is the smallest amount.');
    if (nx > K.W || ny > K.W) return warn(`One ${K === CASES.flour ? 'flour' : 'mix'} can be at most ${K.W} kg here.`);
    x = nx; y = ny; flash = ''; draw();
  }
  function setBlend(a, b) { x = a; y = b; flash = ''; draw(); }
  function randomSack() {
    x = rnd(0, K.W); y = K.W - x; trials++;
    if (part100() >= need100()) { okCount++; best = Math.min(best, cost()); }
    flash = ''; draw();
  }
  function setCase(id) {
    K = CASES[id]; trials = 0; okCount = 0; best = Infinity;
    x = K.start[0]; y = K.start[1]; flash = '';
    blendRow.replaceChildren(h('span', { style: { fontWeight: 650, color: C.muted } }, 'Video blends:'),
      ...K.blends.map(([a, b]) => btn(`${a} A + ${b} B`, () => setBlend(a, b))));
    for (const [k, b] of Object.entries(caseBtns)) b.className = 'sim-btn ' + (k === id ? 'go' : 'ghost');
    draw();
  }

  // ---------- draw ----------
  function draw() {
    const w = weight(), p = part100(), need = need100(), c = cost();
    const wOk = w === K.W, pOk = p >= need, ok = wOk && pOk;
    const k = [];

    titleEl.textContent = K === CASES.flour ? 'Try it: the cheapest flour sack' : 'Try it: the cheapest snack mix';
    subEl.textContent = `${K.A}: ${K.pa}% ${K.part}, ${K.ca} coin${K.ca > 1 ? 's' : ''}/kg. ${K.B}: ${K.pb}% ${K.part}, ${K.cb} coins/kg. ` +
      `The ${K.thing} must weigh exactly ${K.W} kg and hold at least ${K.need}% ${K.part}. Find the lowest cost.`;
    nameA.textContent = `${K.A}, x`;
    nameB.textContent = `${K.B}, y`;

    // --- the sack: one block per kilogram ---
    const slots = 2 * K.W, L0 = 20, gapB = 4;
    const bs = Math.min(46, (VW - 2 * L0 - (slots - 1) * gapB) / slots);
    const by = 46 * F;
    const bx = i => L0 + i * (bs + gapB);
    k.push(lab(L0, 22 * F, `The ${K.thing}: 1 block = 1 kg`, C.muted, 'start', 14));
    // the sack outline = exactly W kg
    const sackW = K.W * (bs + gapB) - gapB;
    k.push(s('rect', { x: L0 - 5, y: by - 5, width: sackW + 10, height: bs + 10, rx: 8, fill: 'none',
      stroke: wOk ? C.green : C.muted, 'stroke-width': 2.5, 'stroke-dasharray': wOk ? '' : '7 5' }));
    for (let i = 0; i < Math.max(w, K.W); i++) {
      const col = i < x ? BLUE : i < w ? ORANGE : null;
      const over = i >= K.W;
      k.push(s('rect', { x: bx(i), y: by, width: bs, height: bs, rx: 4,
        fill: col || 'none', 'fill-opacity': col ? 0.88 : 0, stroke: over ? C.pink : (col || C.line), 'stroke-width': over ? 3 : 1.5 }));
    }
    const wTxt = wOk ? 'full ✓' : (w > K.W ? `${w - K.W} kg too much ✗` : `${K.W - w} kg missing ✗`);
    k.push(lab(L0, by + bs + 26 * F, `${x} kg A + ${y} kg B = ${w} kg · ${wTxt}`, wOk ? C.green : C.pink, 'start', 15));

    // --- the protein (or nut) gauge ---
    const maxP = (K.pa + K.pb) * K.W;                 // in hundredths of a kg
    const gx0 = L0, gx1 = VW - L0, gy = 196 * F, gh = 30 * F;
    const gxv = v => gx0 + (gx1 - gx0) * v / maxP;
    k.push(lab(L0, gy - 40 * F, `${K.Part} in the ${K.thing} (kg)`, C.violet, 'start', 15));
    k.push(s('rect', { x: gx0, y: gy, width: gx1 - gx0, height: gh, rx: 6, fill: C.bg, stroke: C.line, 'stroke-width': 1.5 }));
    if (p > 0) k.push(s('rect', { x: gx0, y: gy, width: gxv(p) - gx0, height: gh, rx: 6, fill: C.violet, 'fill-opacity': 0.85 }));
    if (!pOk && wOk) k.push(s('rect', { x: gxv(p), y: gy, width: gxv(need) - gxv(p), height: gh, fill: C.amber, 'fill-opacity': 0.35 }));
    k.push(s('line', { x1: gxv(need), x2: gxv(need), y1: gy - 8, y2: gy + gh + 8, stroke: C.green, 'stroke-width': 4 }));
    k.push(lab(gxv(need), gy + gh + 26 * F, `need ${kg(need)} kg`, C.green, 'middle', 15));
    const pv = Math.min(Math.max(gxv(p), gx0 + 30), gx1 - 30);
    k.push(lab(pv, gy - 10 * F, `${kg(p)} kg`, pOk ? C.green : C.pink, 'middle', 16));
    svg.replaceChildren(...k);

    // --- status ---
    if (ok) {
      statusEl.style.color = C.green;
      statusEl.replaceChildren(h('div', {}, '✓ ALLOWED: every rule is met'));
    } else {
      statusEl.style.color = C.pink;
      const why = [];
      if (!wOk) why.push(`Weight rule broken: ${w} kg, must be exactly ${K.W} kg`);
      if (!pOk) why.push(`${K.Part} too low: ${kg(p)} kg < ${kg(need)} kg`);
      statusEl.replaceChildren(h('div', {}, '✗ NOT ALLOWED'), ...why.map(t => h('div', { style: { fontSize: '1rem' } }, t)));
    }
    costEl.textContent = `Cost: ${c} coins`;
    const sA = fmt(K.pa / 100), sB = fmt(K.pb / 100);
    fbox(box, [
      [`Weight  = ${x} + ${y} = ${w} kg  ${wOk ? '= ' + K.W + ' ✓' : '≠ ' + K.W + ' ✗'}`, wOk ? C.green : C.pink],
      [`${K.Part.padEnd(7)} = ${sA}×${x} + ${sB}×${y}`, C.violet],
      [`        = ${kg(K.pa * x)} + ${kg(K.pb * y)} = ${kg(p)} kg  ${pOk ? '≥ ' + kg(need) + ' ✓' : '< ' + kg(need) + ' ✗'}`, C.violet],
      [w > 0 ? `Share   = ${kg(p)} ÷ ${w} × 100 = ${fmt(p / w)}%` : `Share   = (empty ${K.thing})`, C.muted],
      [`Cost    = ${K.ca}×${x} + ${K.cb}×${y} = ${K.ca * x} + ${K.cb * y} = ${c} coins`, C.amber],
    ]);

    note.style.color = flash ? C.pink : '';
    note.textContent = flash ? flash
      : ok && c === K.best ? `Best possible! No allowed ${K.thing} costs less than ${K.best} coins.`
      : ok ? `Allowed. Swap 1 kg of B back to A: is it still allowed, and cheaper?`
      : wOk ? `Full, but not enough ${K.part}. Each swap A → B adds ${kg(K.pb - K.pa)} kg of ${K.part}.`
      : `First fill the ${K.thing}: x + y must be exactly ${K.W} kg.`;
    stats.textContent = trials
      ? `Random full ${K.thing}s: ${trials} · allowed: ${okCount} · cheapest allowed: ${best === Infinity ? '—' : best + ' coins'}`
      : `Press “Random full ${K.thing}” to test many blends fast.`;

    xVal.textContent = `${x} kg`;
    yVal.textContent = `${y} kg`;

    chal.update({ flour: K === CASES.flour, x, y, w, p100: p, ok, cost: c, trials });
  }

  setCase('flour');
  return () => { clearTimeout(flashT); };
}
