// Try it: follow the best bakery plan as standard stock changes.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const MIXER = 5, RICH_STOCK = 3, STANDARD_PROFIT = 3, RICH_PROFIT = 2;
  const START_STOCK = 4, MIN = -1, MAX = 6, STEP = 0.5;
  let stock = START_STOCK, x = 4, y = 1;
  let trials = 0, allowedTrials = 0;

  const profit = (a, b) => STANDARD_PROFIT * a + RICH_PROFIT * b;
  const signed = value => value < 0 ? `−${fmt(-value)}` : fmt(value);
  const factor = value => value < 0 ? `(${signed(value)})` : fmt(value);
  const coins = value => `${fmt(value)} ${value === 1 ? 'coin' : 'coins'}`;
  const snap = value => Math.max(MIN, Math.min(MAX, Math.round(value / STEP) * STEP));

  function bestPlan(limit) {
    const standard = Math.min(limit, MIXER);
    const rich = Math.min(RICH_STOCK, MIXER - standard);
    return { standard, rich, coins: profit(standard, rich) };
  }

  function profitLine(a, b) {
    return `${STANDARD_PROFIT} × ${factor(a)} + ${RICH_PROFIT} × ${factor(b)} = `
      + `${signed(STANDARD_PROFIT * a)} + ${factor(RICH_PROFIT * b)} = ${signed(profit(a, b))} coins`;
  }

  function evaluate() {
    const total = x + y;
    const limits = [
      { label: 'Standard stock', ok: x <= stock, used: x, max: stock },
      { label: 'Rich stock', ok: y <= RICH_STOCK, used: y, max: RICH_STOCK },
      { label: 'Mixer', ok: total <= MIXER, used: total, max: MIXER },
    ];
    return { limits, feasible: x >= 0 && y >= 0 && limits.every(limit => limit.ok) };
  }

  function changeStock(value) {
    stock = value;
    useBestPlan();
  }

  function useBestPlan() {
    const best = bestPlan(stock);
    setPlan(best.standard, best.rich);
  }

  function setPlan(standard, rich) {
    x = standard;
    y = rich;
    draw();
  }

  function randomTrial() {
    stock = rnd(0, MAX / STEP) * STEP;
    x = rnd(0, MAX / STEP) * STEP;
    y = rnd(0, MIXER / STEP) * STEP;
    trials++;
    if (evaluate().feasible) allowedTrials++;
    draw();
  }

  function control(label, color, min, get, set) {
    const value = h('span', { class: 'sim-pill', style: { color, borderColor: color, fontSize: '1rem' } });
    const slider = h('input', {
      type: 'range', min, max: MAX, step: STEP, 'aria-label': label,
      style: { width: '100%', height: '44px', margin: 0, accentColor: color },
      oninput: event => set(Number(event.target.value)),
    });
    const minus = btn('−0.5', () => set(get() - STEP));
    const plus = btn('+0.5', () => set(get() + STEP));
    minus.setAttribute('aria-label', `Decrease ${label.toLowerCase()} by half`);
    plus.setAttribute('aria-label', `Increase ${label.toLowerCase()} by half`);
    const row = h('div', { class: 'sim-row' },
      h('span', { style: { color, fontWeight: 700, flexBasis: '100%' } }, label),
      minus, value, plus, slider);
    return {
      row,
      sync() {
        const current = get();
        slider.value = current;
        value.textContent = signed(current);
        minus.disabled = current <= min;
        plus.disabled = current >= MAX;
      },
    };
  }

  const standardColor = C.cyan, richColor = '#d898d8';
  const stockControl = control('Standard stock (b)', standardColor, 0, () => stock, changeStock);
  const standardControl = control('Standard trays (x)', standardColor, MIN, () => x, value => setPlan(value, y));
  const richControl = control('Rich trays (y)', richColor, MIN, () => y, value => setPlan(x, value));
  const stockResult = h('div', { class: 'sim-note', 'aria-live': 'polite' });
  const summary = h('div');
  const verdict = h('div', { 'aria-live': 'polite', style: { fontWeight: 700, marginBottom: '.5rem' } });
  const planBox = h('div');
  const stats = h('div', { class: 'sim-note' });
  const challengeBox = h('div');
  const feedback = h('div', { class: 'sim-note', 'aria-live': 'polite' });
  const graph = s('svg', {
    viewBox: '0 0 380 295', role: 'img', 'aria-label': 'Bakery plans, with standard trays across and rich trays up',
    style: { cursor: 'crosshair', touchAction: 'pan-y' },
  });

  const tasks = [
    { text: 'Set stock to 4.5 and try the best mix. Can you earn 14.5 coins?',
      check: st => st.stock === 4.5 && st.x === 4.5 && st.y === 0.5,
      hint: 'Set stock to 4.5. Fill the mixer with standard trays first.',
      why: 'Yes! 4.5 × 3 + 0.5 × 2 = 14.5. Half a stock unit adds half a coin.' },
    { text: 'Set stock to 1. Try to fill all five mixer spaces using one standard tray. Which limit breaks?',
      check: st => st.stock === 1 && st.x === 1 && st.y === 4,
      hint: 'Set stock and standard trays to 1. How many rich trays would fill the other spaces?',
      why: 'Right. Four rich trays need four units of rich stock. Only three are available.' },
    { text: 'Set stock to 6. Find a plan that earns 15 coins and leaves one unit of standard stock unused.',
      check: st => st.stock === 6 && st.x === 5 && st.y === 0,
      hint: 'Set stock to 6. The mixer has only five spaces, and standard trays earn more.',
      why: 'Yes! Five standard trays earn 15 coins. The sixth unit adds zero coins.' },
  ];
  const challenge = challenges(challengeBox, tasks);
  challengeBox.addEventListener('click', () => { feedback.textContent = ''; });
  const checkButton = btn('Check my plan', () => {
    const task = tasks[challenge.index];
    const state = { stock, x, y };
    feedback.textContent = task.check(state) ? '' : task.hint;
    challenge.update(state);
  }, 'go');

  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: what is extra stock worth?'),
    h('p', { class: 'sub' }, 'Move standard stock below 2, from 2 to 5, and above 5. The bakery picks its best mix. Then try your own plan. Half trays are allowed.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' }, stockControl.row, stockResult, summary,
          h('div', { class: 'sim-note' }, 'Within each range, one more unit is worth 3 coins below 2, 1 coin from 2 to 5, and 0 coins above 5. At 2 and 5, check both directions.')),
        h('div', { class: 'sim-card' }, graph,
          h('div', { class: 'sim-note' }, 'Blue area: allowed plans. Gold ring: best plan. Dot: your plan. Tap the graph or use the controls.'),
          standardControl.row, richControl.row,
          h('div', { class: 'sim-row' },
            btn('Use best mix', useBestPlan),
            btn('Try (b, 5 − b)', () => setPlan(stock, MIXER - stock)),
            btn('Random trial', randomTrial, 'go')),
          stats)),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, planBox),
        h('div', { class: 'sim-card' }, challengeBox,
          h('div', { class: 'sim-row' }, checkButton), feedback))));
  root.append(app);

  const px = value => 47 + (value - MIN) * 44;
  const py = value => 245 - (value - MIN) * 31;
  const line = (a, b, c, d, color, width = 1) => s('line', {
    x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke: color, 'stroke-width': width,
  });
  const label = (left, top, content, color = C.ink, transform) => s('text', {
    x: left, y: top, fill: color, transform, 'font-size': 14, 'text-anchor': 'middle', 'font-family': 'Segoe UI, Arial, sans-serif',
  }, content);

  function drawGraph(best, feasible) {
    const corner = Math.min(stock, MIXER);
    const flatEnd = Math.min(corner, MIXER - RICH_STOCK);
    const allowed = [[0, 0], [corner, 0], [corner, best.rich], [flatEnd, RICH_STOCK], [0, RICH_STOCK]];
    const points = allowed.map(([a, b]) => `${px(a)},${py(b)}`).join(' ');
    const elements = [s('polygon', { points, fill: '#60a5fa', 'fill-opacity': 0.28 })];
    for (let tick = MIN; tick <= MAX; tick++) {
      elements.push(line(tick, MIN, tick, MAX, C.line), line(MIN, tick, MAX, tick, C.line),
        label(px(tick), 264, signed(tick), C.muted), label(33, py(tick) + 5, signed(tick), C.muted));
    }
    elements.push(
      line(0, MIN, 0, MAX, C.muted, 2), line(MIN, 0, MAX, 0, C.muted, 2),
      line(stock, 0, stock, MAX, standardColor, 2), line(0, RICH_STOCK, MAX, RICH_STOCK, richColor, 2),
      line(MIN, MAX, MAX, MIN, C.violet, 2),
      label(200, 286, 'Standard trays (x)'),
      label(15, 137, 'Rich trays (y)', C.ink, 'rotate(-90 15 137)'),
      s('circle', { cx: px(best.standard), cy: py(best.rich), r: 10, fill: 'none', stroke: C.amber, 'stroke-width': 3 }),
      s('circle', { cx: px(x), cy: py(y), r: 5, fill: feasible ? C.ink : C.pink, stroke: C.bg, 'stroke-width': 1.5 }));
    graph.replaceChildren(...elements);
  }

  graph.addEventListener('click', event => {
    const matrix = graph.getScreenCTM();
    if (!matrix) return;
    const point = graph.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    if (local.x >= px(MIN) && local.x <= px(MAX) && local.y >= py(MAX) && local.y <= py(MIN)) {
      setPlan(snap((local.x - px(0)) / 44), snap((py(0) - local.y) / 31));
    }
  });

  function draw() {
    const best = bestPlan(stock);
    const next = bestPlan(stock + 1);
    const previous = stock >= 1 ? bestPlan(stock - 1) : null;
    const { limits, feasible } = evaluate();
    stockControl.sync();
    standardControl.sync();
    richControl.sync();
    stockResult.textContent = `Best mix: ${fmt(best.standard)} standard and ${fmt(best.rich)} rich. `
      + `Best profit: ${fmt(best.coins)} coins.`;
    fbox(summary, [
      [profitLine(best.standard, best.rich), C.amber],
      `Add 1 unit (b = ${fmt(stock + 1)}): ${fmt(next.coins)} − ${fmt(best.coins)} = ${coins(next.coins - best.coins)} gained`,
      ...(previous ? [`Remove 1 unit (b = ${fmt(stock - 1)}): ${fmt(best.coins)} − ${fmt(previous.coins)} = ${coins(best.coins - previous.coins)} lost`] : []),
      ...(stock !== START_STOCK ? [`Change from b = 4: ${fmt(best.coins)} − 14 = ${signed(best.coins - bestPlan(START_STOCK).coins)} coins`] : []),
      `Unused standard stock: ${fmt(stock)} − ${fmt(best.standard)} = ${fmt(stock - best.standard)}`,
      `Unused rich stock: ${RICH_STOCK} − ${fmt(best.rich)} = ${fmt(RICH_STOCK - best.rich)}`,
    ]);
    const breaks = limits.filter(limit => !limit.ok).map(limit => limit.label.toLowerCase());
    if (x < 0) breaks.push('negative standard trays');
    if (y < 0) breaks.push('negative rich trays');
    verdict.textContent = feasible ? 'Your plan fits all limits' : `Plan breaks: ${breaks.join(', ')}`;
    verdict.style.color = feasible ? C.green : C.pink;
    fbox(planBox, [
      [feasible ? 'Your profit' : 'Profit calculation for this plan', C.amber],
      [profitLine(x, y), C.amber],
      ...limits.map(({ label, ok, used, max }) => [
        `${ok ? '✓' : '✗'} ${label}: ${label === 'Mixer' ? `${signed(x)} + ${factor(y)} = ` : ''}${signed(used)} ${ok ? '≤' : '>'} ${fmt(max)}`,
        ok ? C.green : C.pink,
      ]),
      ...(x < 0 || y < 0 ? [['✗ Tray counts must be zero or more.', C.pink]] : []),
    ]);
    stats.textContent = trials ? `Random trials: ${trials} · Allowed plans: ${allowedTrials}` : '';
    feedback.textContent = '';
    drawGraph(best, feasible);
  }

  draw();
  return () => app.remove();
}
