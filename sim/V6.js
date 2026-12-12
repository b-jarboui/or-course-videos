// Try it: the bakery plan (two-variable linear program, solved with a graph).
// The learner picks a daily plan (x standard trays, y rich trays) on the graph or with - / + buttons.
// They see at once: allowed or not, which limit breaks, mixer slack, the profit with the full calculation,
// the profit line through the plan, random trials, and 3 self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const ORANGE = '#fb923c', RED = '#ff7a85';
  const MAX = 6, START = [2, 1];
  const CORNERS = [[0, 0], [4, 0], [4, 1], [2, 3], [0, 3]];
  let x = START[0], y = START[1];
  let trials = 0, okCount = 0, best = -1, bestAt = null, flash = '', flashT = 0;

  const profit = () => 3 * x + 2 * y;
  const slack = () => 5 - x - y;
  const breaks = () => {
    const b = [];
    if (x + y > 5) b.push(`Mixer: ${x} + ${y} = ${x + y} trays, but the mixer holds only 5`);
    if (x > 4) b.push(`Standard dough: ${x} trays, but there is dough for only 4`);
    if (y > 3) b.push(`Rich dough: ${y} trays, but there is dough for only 3`);
    return b;
  };

  // ---------- elements ----------
  const svg = s('svg', { viewBox: '0 0 560 470', role: 'img', 'aria-label': 'Graph of the daily plan: standard trays across, rich trays up' });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const statusEl = h('div', { style: { fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.35, marginBottom: '.6rem' } });
  const profitEl = h('div', { style: { font: '700 1.5rem/1.3 Consolas, monospace', color: C.amber, marginBottom: '.6rem' } });

  const valPill = col => h('span', { class: 'sim-pill', style: { fontSize: '1.25rem', minWidth: '3.4rem', textAlign: 'center', color: col, borderColor: col } });
  const xVal = valPill(C.cyan), yVal = valPill(ORANGE);
  const big = b => { b.style.minWidth = '3.4rem'; b.style.fontSize = '1.35rem'; return b; };
  const ctrl = (name, col, val, dec, inc) => h('div', { class: 'sim-row', style: { flexWrap: 'nowrap' } },
    h('span', { style: { minWidth: '7.4rem', fontWeight: 650, color: col } }, name),
    big(btn('−', dec)), val, big(btn('+', inc)));

  // the mixer: 5 spaces, filled by standard (cyan) and rich (orange) trays
  const mixerSlots = [];
  for (let i = 0; i < 7; i++) {
    mixerSlots.push(h('div', { style: { flex: '1', height: '26px', borderRadius: '6px', border: `1.5px solid ${C.violet}`, background: C.bg } }));
  }
  const mixerNum = h('span', { style: { font: '700 1rem Consolas, monospace', minWidth: '6.6rem', textAlign: 'right' } });
  const mixerEl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '.45rem', marginBottom: '.6rem' } },
    h('span', { style: { minWidth: '3.6rem', fontWeight: 650, color: C.violet } }, 'Mixer'),
    h('div', { style: { display: 'flex', gap: '4px', flex: '1', minWidth: 0 } }, mixerSlots), mixerNum);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: the best bakery plan'),
    h('p', { class: 'sub' }, 'Standard tray: 3 coins. Rich tray: 2 coins. The mixer holds at most 5 trays a day. Dough for at most 4 standard trays and 3 rich trays. Tap the graph, or use − and +.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        h('div', { class: 'sim-note' }, 'Gold dot = your plan. Green area = allowed plans. Dashed gold line = plans with the same profit.'),
        ctrl('Standard, x', C.cyan, xVal, () => change(-1, 0), () => change(1, 0)),
        ctrl('Rich, y', ORANGE, yVal, () => change(0, -1), () => change(0, 1)),
        h('div', { class: 'sim-row' },
          h('span', { style: { fontWeight: 650, color: C.muted } }, 'Video plans:'),
          btn('(2, 1)', () => setPlan(2, 1)),
          btn('(4, 3)', () => setPlan(4, 3)),
          btn('(5, 0)', () => setPlan(5, 0))),
        h('div', { class: 'sim-row' },
          btn('Random plan', randomPlan, 'go'),
          btn('Test all corners', testCorners),
          btn('Start again', () => { trials = 0; okCount = 0; best = -1; bestAt = null; setPlan(START[0], START[1]); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, profitEl, mixerEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Find a plan that obeys both dough limits, but breaks the mixer limit.',
      check: st => x <= 4 && y <= 3 && x + y > 5,
      why: 'Right! Like (4, 3): the dough is fine, but 4 + 3 = 7 trays, more than 5. One broken rule is enough to reject a plan.' },
    { text: 'Find an allowed plan with a mixer slack of exactly 2.',
      check: st => st.ok && st.slack === 2,
      why: 'Yes! 5 − x − y = 2, so the plan uses 3 trays, like (2, 1). Two mixer spaces stay empty.' },
    { text: 'Find the best allowed plan: the one that earns the most coins.',
      check: st => st.ok && st.profit === 14,
      why: 'Optimal! The corner (4, 1): 3×4 + 2×1 = 14 coins. No allowed plan earns more.' },
  ]);

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, VH = NARROW ? 410 : 470, F = NARROW ? 1.2 : 1;
  const X0 = NARROW ? 46 : 60, X1 = VW - 16, Y0 = VH - (NARROW ? 54 : 56), Y1 = 18;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const px = v => X0 + v * (X1 - X0) / MAX;
  const py = v => Y0 - v * (Y0 - Y1) / MAX;
  const poly = pts => pts.map(([a, b]) => `${px(a)},${py(b)}`).join(' ');
  const snap = v => Math.max(0, Math.min(MAX, Math.round(v)));

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0) return warn('No negative trays! Zero is the smallest amount.');
    if (nx > MAX || ny > MAX) return warn('This graph stops at 6 trays.');
    x = nx; y = ny; draw();
  }
  function setPlan(a, b) { x = a; y = b; flash = ''; draw(); }
  function record() {
    trials++;
    if (breaks().length === 0) {
      okCount++;
      if (profit() > best) { best = profit(); bestAt = [x, y]; }
    }
  }
  function randomPlan() {
    x = rnd(0, MAX); y = rnd(0, MAX);
    record(); flash = ''; draw();
  }
  let cornerTimer = 0;
  function testCorners() {
    clearTimeout(cornerTimer);
    let i = 0;
    const next = () => {
      const [a, b] = CORNERS[i];
      x = a; y = b; record(); flash = ''; draw();
      i++;
      if (i < CORNERS.length) cornerTimer = setTimeout(next, 900);
    };
    next();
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

  // the part of the line 3x + 2y = c inside the graph square
  function profitSeg(c) {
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
    const c = profit(), sl = slack(), br = breaks(), ok = br.length === 0;
    const mono = 'Consolas, monospace', sans = 'Segoe UI, Arial, sans-serif';
    const k = [];

    // feasible region
    k.push(s('polygon', { points: poly(CORNERS), fill: C.green, 'fill-opacity': 0.2, stroke: C.green, 'stroke-width': 2 }));

    // grid
    for (let g = 0; g <= MAX; g++) {
      k.push(s('line', { x1: px(g), x2: px(g), y1: py(0), y2: py(MAX), stroke: C.line }));
      k.push(s('line', { x1: px(0), x2: px(MAX), y1: py(g), y2: py(g), stroke: C.line }));
      k.push(s('text', { x: px(g), y: Y0 + 20 * F, fill: C.cyan, 'font-size': 14 * F, 'text-anchor': 'middle', 'font-family': mono }, g));
      if (g > 0) k.push(s('text', { x: X0 - 9, y: py(g) + 5, fill: ORANGE, 'font-size': 14 * F, 'text-anchor': 'end', 'font-family': mono }, g));
    }
    k.push(s('line', { x1: px(0), x2: px(MAX), y1: py(0), y2: py(0), stroke: C.cyan, 'stroke-width': 2.5 }));
    k.push(s('line', { x1: px(0), x2: px(0), y1: py(0), y2: py(MAX), stroke: ORANGE, 'stroke-width': 2.5 }));
    k.push(s('text', { x: X1, y: VH - 8, fill: C.cyan, 'font-size': 14 * F, 'text-anchor': 'end', 'font-family': sans, 'font-weight': 650 }, 'x = standard trays →'));
    const midY = (Y0 + Y1) / 2;
    const AX = NARROW ? 18 : 16;
    k.push(s('text', { x: AX, y: midY, fill: ORANGE, 'font-size': 14 * F, 'text-anchor': 'middle', 'font-family': sans, 'font-weight': 650, transform: `rotate(-90 ${AX} ${midY})` }, 'y = rich trays →'));

    // limit lines
    k.push(s('line', { x1: px(0), y1: py(5), x2: px(5), y2: py(0), stroke: C.violet, 'stroke-width': 3.5 }));
    k.push(s('line', { x1: px(4), y1: py(0), x2: px(4), y2: py(MAX), stroke: C.cyan, 'stroke-width': 3 }));
    k.push(s('line', { x1: px(0), y1: py(3), x2: px(MAX), y2: py(3), stroke: ORANGE, 'stroke-width': 3 }));
    const lab = (tx, ty, txt, col, anchor = 'start') => s('text', { x: tx, y: ty, fill: col, 'font-size': 15 * F, 'font-weight': 700, 'font-family': sans, 'text-anchor': anchor, stroke: C.bg, 'stroke-width': 4, 'paint-order': 'stroke' }, txt);
    k.push(lab(px(0.15), py(5.25), 'Mixer: x + y ≤ 5', C.violet));
    k.push(lab(px(4.1), py(5.6), 'x ≤ 4', C.cyan));
    k.push(lab(px(5.95), py(3.2), 'y ≤ 3', ORANGE, 'end'));

    // profit line through the plan
    const seg = c > 0 ? profitSeg(c) : null;
    if (seg) k.push(s('line', { x1: px(seg[0][0]), y1: py(seg[0][1]), x2: px(seg[1][0]), y2: py(seg[1][1]), stroke: C.amber, 'stroke-width': 2.5, 'stroke-dasharray': '9 7' }));

    // corner dots
    CORNERS.forEach(([a, b]) => k.push(s('circle', { cx: px(a), cy: py(b), r: 5 * F, fill: C.green })));

    // the plan
    const col = ok ? C.amber : RED;
    const cx = px(x), cy = py(y);
    k.push(s('circle', { cx, cy, r: 17 * F, fill: col, 'fill-opacity': 0.2 }));
    k.push(s('circle', { cx, cy, r: 9 * F, fill: col, stroke: C.bg, 'stroke-width': 2 }));
    const right = x <= 3;
    const ly = y > 5 ? cy + 30 * F : cy - 16 * F;
    k.push(lab(right ? cx + 15 * F : cx - 15 * F, ly, `(${x}, ${y}) · ${c} coins`, col, right ? 'start' : 'end'));
    svg.replaceChildren(...k);

    // status
    if (ok) {
      statusEl.style.color = C.green;
      statusEl.replaceChildren(h('div', {}, '✓ ALLOWED: every rule is obeyed'));
    } else {
      statusEl.style.color = RED;
      statusEl.replaceChildren(h('div', {}, '✗ NOT ALLOWED (infeasible)'), ...br.map(t => h('div', { style: { fontSize: '1rem' } }, t)));
    }
    profitEl.textContent = `Profit: ${c} coins`;

    // mixer picture
    const used = x + y;
    mixerSlots.forEach((sl2, i) => {
      sl2.style.display = i < Math.max(5, used) ? '' : 'none';
      sl2.style.background = i < x ? C.cyan : i < used ? ORANGE : C.bg;
      sl2.style.borderColor = i >= 5 ? RED : C.violet;
      sl2.style.opacity = i < used ? '0.85' : '1';
    });
    mixerNum.textContent = used <= 5 ? `slack ${sl}` : `${used - 5} too many`;
    mixerNum.style.color = used <= 5 ? C.green : RED;

    fbox(box, [
      [`Profit = 3×${x} + 2×${y} = ${3 * x} + ${2 * y} = ${c} coins`, C.amber],
      [`Mixer  = ${x} + ${y} = ${used}  ${used <= 5 ? '≤ 5 ✓' : '> 5 ✗'}`, C.violet],
      [`Slack  = 5 − ${x} − ${y} = ${sl}${sl < 0 ? '  (below zero: too many trays)' : ''}`, C.violet],
      [`Standard dough: ${x} ${x <= 4 ? '≤ 4 ✓' : '> 4 ✗'}`, C.cyan],
      [`Rich dough:     ${y} ${y <= 3 ? '≤ 3 ✓' : '> 3 ✗'}`, ORANGE],
    ]);

    note.style.color = flash ? RED : '';
    note.textContent = flash ? flash
      : ok && c === 14 ? 'Best possible! The corner (4, 1) earns 14 coins. No allowed plan earns more.'
      : ok ? 'Allowed. Can you find an allowed plan that earns more? Try the corners.'
      : c > 14 ? 'Many coins, but this plan breaks a rule.'
      : 'Move the dot into the green area.';
    stats.textContent = trials
      ? `Plans tested: ${trials} · allowed: ${okCount} · best allowed: ${best < 0 ? '—' : `${best} coins at (${bestAt[0]}, ${bestAt[1]})`}`
      : 'Press “Random plan” to test many plans fast, or “Test all corners”.';

    xVal.textContent = x;
    yVal.textContent = y;

    chal.update({ x, y, profit: c, slack: sl, ok, trials });
  }

  draw();
  return () => { clearTimeout(flashT); clearTimeout(cornerTimer); };
}
