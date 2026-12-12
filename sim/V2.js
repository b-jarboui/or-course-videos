// Try it: the cheapest healthy bowl (diet linear program).
// The learner moves one bowl (x lentil scoops, y oat scoops) on the graph or with - / + buttons.
// They see the cost, the protein and fibre checks, the limit that breaks, random trials, and 3 self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const MAX = 6, STEP = 0.5, START = [1, 3];
  let x = START[0], y = START[1];
  let trials = 0, okCount = 0, best = Infinity, flash = '', flashT = 0;

  const cost = () => 3 * x + 2 * y;
  const protein = () => 2 * x + y;
  const fibre = () => x + 2 * y;

  // ---------- elements ----------
  const svg = s('svg', { viewBox: '0 0 560 470', role: 'img', 'aria-label': 'Graph of the bowl: lentil scoops across, oat scoops up' });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const statusEl = h('div', { style: { fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.35, marginBottom: '.6rem' } });
  const costEl = h('div', { style: { font: '700 1.5rem/1.3 Consolas, monospace', color: C.amber, marginBottom: '.6rem' } });

  const valPill = () => h('span', { class: 'sim-pill', style: { fontSize: '1.25rem', minWidth: '3.4rem', textAlign: 'center', color: C.cyan, borderColor: C.cyan } });
  const xVal = valPill(), yVal = valPill();
  const big = b => { b.style.minWidth = '3.4rem'; b.style.fontSize = '1.35rem'; return b; };
  const ctrl = (name, val, dec, inc) => h('div', { class: 'sim-row', style: { flexWrap: 'nowrap' } },
    h('span', { style: { minWidth: '6.2rem', fontWeight: 650 } }, name),
    big(btn('−', dec)), val, big(btn('+', inc)));

  function makeMeter(name, col) {
    const slots = [], fills = [];
    for (let i = 0; i < 6; i++) {
      const f = h('div', { style: { height: '100%', width: '0%', background: col, borderRadius: '3px' } });
      const sl = h('div', { style: { flex: '1', height: '22px', border: `1.5px solid ${col}`, borderRadius: '5px', overflow: 'hidden', background: C.bg } }, f);
      slots.push(sl); fills.push(f);
    }
    const num = h('span', { style: { font: '700 1rem Consolas, monospace', minWidth: '5.2rem', textAlign: 'right' } });
    const el = h('div', { style: { display: 'flex', alignItems: 'center', gap: '.45rem', marginBottom: '.5rem' } },
      h('span', { style: { minWidth: '4.2rem', fontWeight: 650, color: col } }, name),
      h('div', { style: { display: 'flex', gap: '4px', flex: '1', minWidth: 0 } }, slots), num);
    return {
      el,
      set(v) {
        fills.forEach((f, i) => { f.style.width = (Math.max(0, Math.min(1, v - i)) * 100) + '%'; });
        slots.forEach((sl, i) => { sl.style.borderColor = (v < 6 && i >= Math.floor(v) && i === Math.floor(v)) ? C.pink : col; });
        num.textContent = `${fmt(v)} / 6 ${v >= 6 ? '✓' : '✗'}`;
        num.style.color = v >= 6 ? C.green : C.pink;
      }
    };
  }
  const pMeter = makeMeter('Protein', C.violet);
  const fMeter = makeMeter('Fibre', C.green);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: the cheapest healthy bowl'),
    h('p', { class: 'sub' }, 'Lentils: 3 coins a scoop. Oats: 2 coins a scoop. The bowl needs at least 6 protein and 6 fibre. Tap the graph, or use − and +.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        h('div', { class: 'sim-note' }, 'Gold dot = your bowl. Dashed line = bowls with the same cost.'),
        ctrl('Lentils, x', xVal, () => change(-STEP, 0), () => change(STEP, 0)),
        ctrl('Oats, y', yVal, () => change(0, -STEP), () => change(0, STEP)),
        h('div', { class: 'sim-row' },
          h('span', { style: { fontWeight: 650, color: C.muted } }, 'Video bowls:'),
          btn('(2, 2)', () => setBowl(2, 2)),
          btn('(1, 3)', () => setBowl(1, 3)),
          btn('(3, 1)', () => setBowl(3, 1))),
        h('div', { class: 'sim-row' },
          btn('Random bowl', randomBowl, 'go'),
          btn('Empty bowl', () => setBowl(0, 0)),
          btn('Start again', () => { trials = 0; okCount = 0; best = Infinity; setBowl(START[0], START[1]); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, costEl, pMeter.el, fMeter.el, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Find a bowl with enough protein, but NOT enough fibre.',
      check: st => st.p >= 6 && st.f < 6,
      why: 'Right! Like bowl (3, 1): protein yes, fibre no. Passing one test is not enough.' },
    { text: 'Find a bowl that meets both targets and costs 12 coins.',
      check: st => st.ok && st.cost === 12,
      why: 'Yes! Many bowls meet both targets. But is 12 coins the cheapest?' },
    { text: 'Find a bowl that meets both targets for only 10 coins.',
      check: st => st.ok && st.cost === 10,
      why: 'Optimal! Two scoops of each, 10 coins. No allowed bowl costs less than 10.' },
  ]);

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, VH = NARROW ? 410 : 470, F = NARROW ? 1.2 : 1;
  const X0 = NARROW ? 46 : 60, X1 = VW - 16, Y0 = VH - (NARROW ? 54 : 56), Y1 = 18;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const px = v => X0 + v * (X1 - X0) / MAX;
  const py = v => Y0 - v * (Y0 - Y1) / MAX;
  const poly = pts => pts.map(([a, b]) => `${px(a)},${py(b)}`).join(' ');
  const snap = v => Math.max(0, Math.min(MAX, Math.round(v / STEP) * STEP));

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0) return warn('No negative scoops! Zero is the smallest amount.');
    if (nx > MAX || ny > MAX) return warn('This graph stops at 6 scoops.');
    x = nx; y = ny; draw();
  }
  function setBowl(a, b) { x = a; y = b; flash = ''; draw(); }
  function randomBowl() {
    x = rnd(0, MAX * 2) / 2; y = rnd(0, MAX * 2) / 2; trials++;
    if (protein() >= 6 && fibre() >= 6) { okCount++; best = Math.min(best, cost()); }
    flash = ''; draw();
  }

  // drag / tap on the graph
  let dragging = false;
  const toSvg = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const place = e => {
    const p = toSvg(e);
    const nx = snap((p.x - X0) / (X1 - X0) * MAX), ny = snap((Y0 - p.y) / (Y0 - Y1) * MAX);
    if (nx !== x || ny !== y) { x = nx; y = ny; draw(); }
  };
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); flash = ''; place(e); });
  svg.addEventListener('pointermove', e => { if (dragging) place(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  function costSeg(c) {
    const pts = [];
    const add = (a, b) => {
      if (a < -1e-9 || a > MAX + 1e-9 || b < -1e-9 || b > MAX + 1e-9) return;
      if (pts.some(q => Math.abs(q[0] - a) < 1e-6 && Math.abs(q[1] - b) < 1e-6)) return;
      pts.push([a, b]);
    };
    add(0, c / 2); add(c / 3, 0); add(MAX, (c - 3 * MAX) / 2); add((c - 2 * MAX) / 3, MAX);
    return pts.length >= 2 ? pts : null;
  }

  // ---------- draw ----------
  function draw() {
    const c = cost(), p = protein(), f = fibre(), ok = p >= 6 && f >= 6;
    const mono = 'Consolas, monospace', sans = 'Segoe UI, Arial, sans-serif';
    const k = [];

    // allowed sides
    k.push(s('polygon', { points: poly([[3, 0], [6, 0], [6, 6], [0, 6]]), fill: C.violet, 'fill-opacity': 0.16 }));
    k.push(s('polygon', { points: poly([[0, 3], [0, 6], [6, 6], [6, 0]]), fill: C.green, 'fill-opacity': 0.13 }));

    // grid
    for (let g = 0; g <= MAX; g += STEP) {
      const major = Number.isInteger(g);
      k.push(s('line', { x1: px(g), x2: px(g), y1: py(0), y2: py(MAX), stroke: C.line, 'stroke-opacity': major ? 1 : 0.45 }));
      k.push(s('line', { x1: px(0), x2: px(MAX), y1: py(g), y2: py(g), stroke: C.line, 'stroke-opacity': major ? 1 : 0.45 }));
      if (major) {
        k.push(s('text', { x: px(g), y: Y0 + 20 * F, fill: C.muted, 'font-size': 14 * F, 'text-anchor': 'middle', 'font-family': mono }, g));
        if (g > 0) k.push(s('text', { x: X0 - 9, y: py(g) + 5, fill: C.muted, 'font-size': 14 * F, 'text-anchor': 'end', 'font-family': mono }, g));
      }
    }
    k.push(s('line', { x1: px(0), x2: px(MAX), y1: py(0), y2: py(0), stroke: C.muted, 'stroke-width': 2.5 }));
    k.push(s('line', { x1: px(0), x2: px(0), y1: py(0), y2: py(MAX), stroke: C.muted, 'stroke-width': 2.5 }));
    k.push(s('text', { x: X1, y: VH - 8, fill: C.ink, 'font-size': 14 * F, 'text-anchor': 'end', 'font-family': sans, 'font-weight': 650 }, 'Lentils, x (scoops) →'));
    const midY = (Y0 + Y1) / 2;
    const AX = NARROW ? 18 : 16;
    k.push(s('text', { x: AX, y: midY, fill: C.ink, 'font-size': 14 * F, 'text-anchor': 'middle', 'font-family': sans, 'font-weight': 650, transform: `rotate(-90 ${AX} ${midY})` }, 'Oats, y (scoops) →'));

    // target lines
    k.push(s('line', { x1: px(0), y1: py(6), x2: px(3), y2: py(0), stroke: C.violet, 'stroke-width': 3.5 }));
    k.push(s('line', { x1: px(0), y1: py(3), x2: px(6), y2: py(0), stroke: C.green, 'stroke-width': 3.5 }));
    const lab = (tx, ty, txt, col, anchor = 'start') => s('text', { x: tx, y: ty, fill: col, 'font-size': 15 * F, 'font-weight': 700, 'font-family': sans, 'text-anchor': anchor, stroke: C.bg, 'stroke-width': 4, 'paint-order': 'stroke' }, txt);
    k.push(lab(px(0.2), py(5.7), 'Protein ≥ 6', C.violet));
    k.push(lab(px(5.95), py(0.3), 'Fibre ≥ 6', C.green, 'end'));
    k.push(lab(px(4.3), py(4.4), 'BOTH MET', C.ink, 'middle'));

    // same-cost line through the bowl
    const seg = costSeg(c);
    if (seg) k.push(s('line', { x1: px(seg[0][0]), y1: py(seg[0][1]), x2: px(seg[1][0]), y2: py(seg[1][1]), stroke: C.amber, 'stroke-width': 2.5, 'stroke-dasharray': '9 7' }));

    // the bowl
    const col = ok ? C.amber : C.pink;
    const cx = px(x), cy = py(y);
    k.push(s('circle', { cx, cy, r: 17 * F, fill: col, 'fill-opacity': 0.2 }));
    k.push(s('circle', { cx, cy, r: 9 * F, fill: col, stroke: C.bg, 'stroke-width': 2 }));
    const right = x <= 3;
    const ly = y > 5.2 ? cy + 30 * F : cy - 16 * F;
    k.push(lab(right ? cx + 15 * F : cx - 15 * F, ly, `(${fmt(x)}, ${fmt(y)}) · ${fmt(c)} coins`, col, right ? 'start' : 'end'));
    svg.replaceChildren(...k);

    // status
    if (ok) {
      statusEl.style.color = C.green;
      statusEl.replaceChildren(h('div', {}, '✓ ALLOWED: both targets met'));
    } else {
      statusEl.style.color = C.pink;
      const why = [];
      if (p < 6) why.push(`Protein too low: ${fmt(p)} < 6`);
      if (f < 6) why.push(`Fibre too low: ${fmt(f)} < 6`);
      statusEl.replaceChildren(h('div', {}, '✗ NOT ALLOWED'), ...why.map(t => h('div', { style: { fontSize: '1rem' } }, t)));
    }
    costEl.textContent = `Cost: ${fmt(c)} coins`;
    pMeter.set(p); fMeter.set(f);
    fbox(box, [
      [`Cost    = 3×${fmt(x)} + 2×${fmt(y)} = ${fmt(c)} coins`, C.amber],
      [`Protein = 2×${fmt(x)} + 1×${fmt(y)} = ${fmt(p)}  ${p >= 6 ? '≥ 6 ✓' : '< 6 ✗'}`, C.violet],
      [`Fibre   = 1×${fmt(x)} + 2×${fmt(y)} = ${fmt(f)}  ${f >= 6 ? '≥ 6 ✓' : '< 6 ✗'}`, C.green],
    ]);

    note.style.color = flash ? C.pink : '';
    note.textContent = flash ? flash
      : ok && c === 10 ? 'Best possible! No allowed bowl costs less than 10 coins.'
      : ok ? 'Allowed. Can you find a cheaper allowed bowl?'
      : c < 10 ? 'Cheap, but not healthy enough.'
      : 'Move the dot to where both colours meet.';
    stats.textContent = trials
      ? `Random bowls: ${trials} · allowed: ${okCount} · cheapest allowed: ${best === Infinity ? '—' : fmt(best) + ' coins'}`
      : 'Press “Random bowl” to test many bowls fast.';

    xVal.textContent = fmt(x);
    yVal.textContent = fmt(y);

    chal.update({ x, y, cost: c, p, f, ok, trials });
  }

  draw();
  return () => { clearTimeout(flashT); };
}