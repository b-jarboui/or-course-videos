// Try it: plan the bakery (Linear Programming, first model).
// Same case as the video: maximize 3x + 2y with x + y ≤ 5 (mixer), x ≤ 4 (blue stock), y ≤ 3 (orange stock), x ≥ 0, y ≥ 0.
// The learner drags the plan on the graph (or uses buttons and sliders), sees every limit pass or break at once,
// tries random plans, and solves three challenges that the sim checks itself.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const MIN = -1, MAX = 6;
  let x = 2, y = 2, tries = 0, triesOk = 0, best = null;

  const snap = v => Math.max(MIN, Math.min(MAX, Math.round(v * 2) / 2));
  const sv = v => (v < 0 ? '−' + fmt(-v) : fmt(v));            // signed value
  const pv = v => (v < 0 ? '(−' + fmt(-v) + ')' : fmt(v));      // value inside a formula

  function evaluate() {
    const sum = x + y, margin = 3 * x + 2 * y;
    const checks = [
      { name: 'mixer', long: 'the mixer (x + y ≤ 5)', ok: sum <= 5,
        line: `${sv(x)} + ${pv(y)} = ${sv(sum)} ${sum <= 5 ? '≤' : '>'} 5` },
      { name: 'blue stock', long: 'the blue stock (x ≤ 4)', ok: x <= 4,
        line: `${sv(x)} ${x <= 4 ? '≤' : '>'} 4` },
      { name: 'orange stock', long: 'the orange stock (y ≤ 3)', ok: y <= 3,
        line: `${sv(y)} ${y <= 3 ? '≤' : '>'} 3` },
      { name: 'x ≥ 0', long: 'x ≥ 0 (no negative trays)', ok: x >= 0,
        line: `${sv(x)} ${x >= 0 ? '≥' : '<'} 0` },
      { name: 'y ≥ 0', long: 'y ≥ 0 (no negative trays)', ok: y >= 0,
        line: `${sv(y)} ${y >= 0 ? '≥' : '<'} 0` },
    ];
    return { sum, margin, checks, feasible: checks.every(c => c.ok) };
  }

  // ---------- controls ----------
  function control(letter, col, label, get, set) {
    const val = h('span', { class: 'sim-pill', style: { color: col, borderColor: col, fontSize: '1.05rem', minWidth: '4.6rem', textAlign: 'center' } });
    const slider = h('input', {
      type: 'range', min: MIN, max: MAX, step: 0.5, value: get(), 'aria-label': label,
      style: { flex: '1 1 140px', minWidth: '140px', accentColor: col, cursor: 'pointer', height: '34px' },
      oninput: e => { set(snap(+e.target.value)); draw(); },
    });
    const row = h('div', { class: 'sim-row' },
      h('span', { style: { color: col, fontWeight: 700, minWidth: '8.5rem' } }, label),
      btn('−1', () => { set(snap(get() - 1)); draw(); }),
      val,
      btn('+1', () => { set(snap(get() + 1)); draw(); }),
      slider);
    return { row, sync() { val.textContent = `${letter} = ${sv(get())}`; slider.value = get(); } };
  }
  const cx = control('x', C.cyan, 'Standard trays (x)', () => x, v => { x = v; });
  const cy = control('y', C.amber, 'Rich trays (y)', () => y, v => { y = v; });

  const preset = (a, b) => btn(`(${a}, ${b})`, () => { x = a; y = b; draw(); });
  const randomPlan = () => {
    x = rnd(0, 10) / 2; y = rnd(0, 10) / 2; tries++;
    if (evaluate().feasible) triesOk++;
    draw();
  };
  const reset = () => { x = 2; y = 2; tries = 0; triesOk = 0; best = null; draw(); };

  const svg = s('svg', { viewBox: '0 0 480 480', role: 'img', 'aria-label': 'Graph of the plan: standard trays across, rich trays up', style: { cursor: 'crosshair' } });
  const meters = s('svg', { viewBox: '0 0 360 204', role: 'img', 'aria-label': 'Mixer and stock meters' });
  const verdict = h('div', { 'aria-live': 'polite', style: { font: '800 1.45rem/1.2 "Segoe UI", Arial, sans-serif', letterSpacing: '.02em' } });
  const broke = h('div', { class: 'sim-note', style: { marginTop: '.3rem', fontSize: '1rem' } });
  const marginEl = h('div', { style: { font: '800 1.2rem/1.35 Consolas, monospace', margin: '.55rem 0 .4rem' } });
  const box = h('div', { style: { marginTop: '.6rem' } });
  const note = h('div', { class: 'sim-note' });
  const ch = h('div');

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: plan the bakery'),
    h('p', { class: 'sub' }, 'You are the baker. Choose how many trays to make each day. Drag the dot, or use the buttons. Watch the limits and the coins.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        cx.row, cy.row,
        h('div', { class: 'sim-note' }, 'Half trays are allowed (0.5). Negative trays are not: try one and see!'),
        h('div', { class: 'sim-row' },
          h('span', { style: { color: C.muted, fontWeight: 600 } }, 'Plans from the video:'),
          preset(2, 2), preset(1, 3), preset(3, 2), preset(4, 2), preset(4, 3)),
        h('div', { class: 'sim-row' },
          btn('🎲 Random plan', randomPlan, 'go'),
          btn('Start again', reset))),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, broke, marginEl, meters, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'The video’s plan (2, 2) earns 10 coins. Find a feasible plan that earns 12 coins.',
      check: st => st.feasible && st.margin === 12,
      why: 'Yes! All five limits hold, and 3x + 2y = 12. There is more than one answer: (4, 0), (2, 3) and (3, 1.5) all work.' },
    { text: 'Find a plan that both containers allow, but the mixer does not. (Hint: the mistake from the video.)',
      check: st => st.x >= 0 && st.y >= 0 && st.x <= 4 && st.y <= 3 && st.x + st.y > 5,
      why: 'Right! Each container has enough, but x + y is more than 5. A plan must obey every limit at the same time.' },
    { text: 'Find a feasible plan that earns 14 coins. (Hint: standard trays earn more, but the mixer is shared.)',
      check: st => st.feasible && st.margin === 14,
      why: 'Excellent! (4, 1) earns 3×4 + 2×1 = 14 coins. The mixer and the blue container are both full. No feasible plan earns more. Later you will learn how to prove it.' },
  ]);

  // ---------- graph geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600, F = NARROW ? 1.25 : 1;
  const VW = 480, VH = 480;
  const GX0 = NARROW ? 40 : 46, GX1 = VW - 14, GY1 = 36, GY0 = VH - (NARROW ? 60 : 52);
  const px = v => GX0 + (v - MIN) / (MAX - MIN) * (GX1 - GX0);
  const py = v => GY0 - (v - MIN) / (MAX - MIN) * (GY0 - GY1);
  const ux = p => MIN + (p - GX0) / (GX1 - GX0) * (MAX - MIN);
  const uy = p => MIN + (GY0 - p) / (GY0 - GY1) * (MAX - MIN);

  const T = (tx, ty, str, fill, size = 14, weight = 600, anchor = 'middle', mono = false) =>
    s('text', { x: tx, y: ty, fill, 'font-size': size, 'font-weight': weight, 'text-anchor': anchor,
      'font-family': mono ? 'Consolas, monospace' : '"Segoe UI", Arial, sans-serif',
      stroke: C.card, 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, str);

  // drag or tap on the graph to set the plan
  let dragging = false;
  const toSvg = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const fromPointer = e => {
    const p = toSvg(e), nx = snap(ux(p.x)), ny = snap(uy(p.y));
    if (nx !== x || ny !== y) { x = nx; y = ny; draw(); }
  };
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); fromPointer(e); });
  svg.addEventListener('pointermove', e => { if (dragging) fromPointer(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  function drawGraph(ev) {
    const k = [], [mix, blue, orange] = ev.checks;
    // negative zones: not allowed
    k.push(s('rect', { x: GX0, y: GY1, width: px(0) - GX0, height: GY0 - GY1, fill: C.pink, 'fill-opacity': .07 }),
      s('rect', { x: GX0, y: py(0), width: GX1 - GX0, height: GY0 - py(0), fill: C.pink, 'fill-opacity': .07 }));
    for (let i = MIN; i <= MAX; i++) {
      const axis = i === 0;
      k.push(
        s('line', { x1: px(i), x2: px(i), y1: GY1, y2: GY0, stroke: axis ? C.muted : C.line, 'stroke-width': axis ? 2 : 1 }),
        s('line', { x1: GX0, x2: GX1, y1: py(i), y2: py(i), stroke: axis ? C.muted : C.line, 'stroke-width': axis ? 2 : 1 }),
        T(px(i), GY0 + 20 * F, sv(i), C.muted, 13 * F, 400, 'middle', true),
        T(GX0 - 8, py(i) + 5, sv(i), C.muted, 13 * F, 400, 'end', true));
    }
    k.push(T(GX1, VH - 8, 'x = standard trays a day →', C.cyan, 14 * F, 700, 'end'),
      T(8, 22, '↑ y = rich trays a day', C.amber, 14 * F, 700, 'start'));
    // feasible area
    const poly = [[0, 0], [4, 0], [4, 1], [2, 3], [0, 3]].map(([a, b]) => `${px(a)},${py(b)}`).join(' ');
    k.push(s('polygon', { points: poly, fill: C.green, 'fill-opacity': ev.feasible ? .2 : .12, stroke: C.green, 'stroke-opacity': .5 }),
      T(px(0.12), py(0.3), 'feasible plans', C.green, 13 * F, 700, 'start'));
    // limit lines (thick when broken)
    const ln = (a1, b1, a2, b2, col, ok) => s('line', { x1: px(a1), y1: py(b1), x2: px(a2), y2: py(b2), stroke: col,
      'stroke-width': ok ? 2.5 : 5, 'stroke-opacity': ok ? .9 : 1, 'stroke-linecap': 'round' });
    k.push(ln(-1, 6, 6, -1, C.violet, mix.ok), ln(4, -1, 4, 6, C.cyan, blue.ok), ln(-1, 3, 6, 3, C.amber, orange.ok),
      T(px(0.75), py(4.55), 'mixer: x + y ≤ 5', mix.ok ? C.violet : C.pink, 14 * F, 700, 'start'),
      T(px(4) + 6, py(5.6), 'x ≤ 4', blue.ok ? C.cyan : C.pink, 14 * F, 700, 'start'),
      T(px(4) + 6, py(5.6) + 17 * F, 'blue stock', blue.ok ? C.cyan : C.pink, 13 * F, 600, 'start'),
      T(GX1 - 4, py(3) - 8, 'y ≤ 3', orange.ok ? C.amber : C.pink, 14 * F, 700, 'end'),
      T(GX1 - 4, py(3) + 20 * F, 'orange stock', orange.ok ? C.amber : C.pink, 13 * F, 600, 'end'));
    // the plan
    const X = px(x), Y = py(y), col = ev.feasible ? C.green : C.pink;
    k.push(
      s('line', { x1: px(0), x2: X, y1: Y, y2: Y, stroke: C.amber, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
      s('line', { x1: X, x2: X, y1: py(0), y2: Y, stroke: C.cyan, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
      s('circle', { cx: X, cy: Y, r: 22, fill: col, 'fill-opacity': .2 }),
      s('circle', { cx: X, cy: Y, r: 11, fill: col, stroke: C.ink, 'stroke-width': 2.5 }));
    const right = X > GX1 - 120, below = Y < GY1 + 56;
    const lx = right ? X - 18 : X + 18, ly = below ? Y + 36 : Y - 32, anc = right ? 'end' : 'start';
    k.push(T(lx, ly, `(${sv(x)}, ${sv(y)})`, col, 16 * F, 700, anc, true),
      T(lx, ly + 18 * F, `${sv(ev.margin)} coins`, ev.feasible ? C.amber : C.muted, 14 * F, 700, anc, true));
    svg.replaceChildren(...k);
  }

  // ---------- meters: mixer and the two containers ----------
  const MX = 12, MU = (360 - 24) / 12;
  function drawMeters(ev) {
    const rows = [
      { title: `Mixer: x + y = ${sv(ev.sum)} of 5`, cap: 5, ok: ev.checks[0].ok, parts: [[Math.max(0, x), C.cyan], [Math.max(0, y), C.amber]] },
      { title: `Blue stock: x = ${sv(x)} of 4`, cap: 4, ok: ev.checks[1].ok, parts: [[Math.max(0, x), C.cyan]] },
      { title: `Orange stock: y = ${sv(y)} of 3`, cap: 3, ok: ev.checks[2].ok, parts: [[Math.max(0, y), C.amber]] },
    ];
    const k = [];
    rows.forEach((r, i) => {
      const y0 = 20 + i * 66, by = y0 + 12, bh = 28;
      k.push(T(MX, y0, r.title + (r.ok ? '  ✓' : '  ✗ too much'), r.ok ? C.green : C.pink, 15, 700, 'start'));
      for (let c = 0; c < r.cap; c++)
        k.push(s('rect', { x: MX + c * MU + 1, y: by, width: MU - 2, height: bh, rx: 4, fill: C.bg, stroke: '#3a4770' }));
      let at = 0;
      r.parts.forEach(([v, col]) => {
        if (v > 0) {
          k.push(s('rect', { x: MX + at * MU + 1, y: by + 3, width: Math.max(0, v * MU - 2), height: bh - 6, rx: 3, fill: col, 'fill-opacity': .85 }));
          at += v;
        }
      });
      for (let c = 1; c < at; c++)
        k.push(s('line', { x1: MX + c * MU, x2: MX + c * MU, y1: by + 3, y2: by + bh - 3, stroke: C.card, 'stroke-width': 2 }));
      if (at > r.cap)
        k.push(s('rect', { x: MX + r.cap * MU, y: by - 3, width: (at - r.cap) * MU, height: bh + 6, rx: 4, fill: C.pink, 'fill-opacity': .35, stroke: C.pink, 'stroke-width': 2 }));
      k.push(s('line', { x1: MX + r.cap * MU, x2: MX + r.cap * MU, y1: by - 6, y2: by + bh + 6, stroke: C.ink, 'stroke-width': 3 }));
    });
    meters.replaceChildren(...k);
  }

  function draw() {
    const ev = evaluate();
    if (ev.feasible && (!best || ev.margin > best.m)) best = { x, y, m: ev.margin };
    drawGraph(ev);
    drawMeters(ev);

    verdict.textContent = ev.feasible ? '✓ FEASIBLE' : '✗ NOT FEASIBLE';
    verdict.style.color = ev.feasible ? C.green : C.pink;
    const broken = ev.checks.filter(c => !c.ok).map(c => c.long);
    broke.textContent = ev.feasible
      ? 'The bakery can make this plan. All 5 limits are OK.'
      : 'This plan breaks ' + broken.join(' and ') + '.';
    broke.style.color = ev.feasible ? '#b2bdd9' : C.pink;
    marginEl.textContent = ev.feasible
      ? `Margin: ${sv(ev.margin)} coins a day`
      : `Margin: ${sv(ev.margin)} coins, but the bakery cannot make this plan`;
    marginEl.style.color = ev.feasible ? C.amber : C.muted;

    fbox(box, [
      ['Maximize 3x + 2y', C.amber],
      ...ev.checks.map(c => [`${c.ok ? '✓' : '✗'} ${c.name.padEnd(12)} ${c.line}`, c.ok ? C.green : C.pink]),
      [`margin = 3×${pv(x)} + 2×${pv(y)}`, C.amber],
      [`       = ${sv(3 * x)} + ${pv(2 * y)} = ${sv(ev.margin)}`, C.amber],
    ]);

    note.textContent = (tries
      ? `Random plans: ${tries} tried, ${triesOk} feasible. `
      : 'Press “Random plan” to test many plans fast. ')
      + (best ? `Best feasible plan so far: (${sv(best.x)}, ${sv(best.y)}) = ${sv(best.m)} coins.` : '');

    cx.sync();
    cy.sync();
    chal.update({ x, y, feasible: ev.feasible, margin: ev.margin });
  }

  draw();
  return () => { dragging = false; };
}