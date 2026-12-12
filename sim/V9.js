// Try it: put the bakery order in equality form.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, challenges } = kit;
  const max = 6;
  let x = 3, y = 2, trials = 0, allowed = 0;
  let loss = 1, bought = 1, sold = 3;

  const signed = n => n < 0 ? `−${-n}` : String(n);
  const term = n => n < 0 ? `(${signed(n)})` : String(n);
  const clamp = (n, limit = max) => Math.max(0, Math.min(limit, n));
  const button = (label, action, kind) => {
    const el = btn(label, action, kind);
    el.type = 'button';
    return el;
  };

  function control(label, color, get, set, refresh, limit = max) {
    const value = h('output', { 'aria-label': label, style: { color, minWidth: '2ch', textAlign: 'center', fontWeight: 700 } });
    const step = (symbol, name, delta) => {
      const el = button(symbol, () => { set(clamp(get() + delta, limit)); refresh(); });
      el.setAttribute('aria-label', `${name} ${label}`);
      el.style.minWidth = '44px';
      return el;
    };
    const minus = step('−', 'Decrease', -1);
    const plus = step('+', 'Increase', 1);
    return {
      row: h('div', { class: 'sim-row', role: 'group', 'aria-label': label },
        h('span', { style: { flex: '1 1 8rem', color, fontWeight: 700 } }, label), minus, value, plus),
      sync() {
        value.textContent = get();
        minus.disabled = get() === 0;
        plus.disabled = get() === limit;
      },
    };
  }

  const standard = control('Standard trays (x)', C.amber, () => x, n => { x = n; }, draw);
  const rich = control('Rich trays (y)', C.cyan, () => y, n => { y = n; }, draw);
  const verdict = h('strong');
  const broken = h('div');
  const costLine = h('div', { style: { color: C.amber, fontWeight: 700 } });
  const scoreLine = h('div');
  const rulesBox = h('div');
  const stats = h('div', { class: 'sim-note', 'aria-live': 'polite' });
  const challengeBox = h('div');
  const graph = s('svg', {
    viewBox: '0 0 330 290', role: 'img',
    'aria-label': 'Bakery plans, with standard trays across and rich trays up. Tap to choose a plan, or use the tray buttons.',
    style: { cursor: 'crosshair', touchAction: 'pan-y' },
  });

  const setPlan = (a, b) => { x = a; y = b; draw(); };
  const preset = (a, b) => button(`(${a}, ${b})`, () => setPlan(a, b));

  const lossCtrl = control('Damaged trays (u)', C.cyan, () => loss, n => { loss = n; }, drawStock, 5);
  const buyCtrl = control('Trays bought (p)', C.green, () => bought, n => { bought = n; }, drawStock);
  const sellCtrl = control('Trays sold (q)', C.amber, () => sold, n => { sold = n; }, drawStock);
  const lossBox = h('div');
  const tradeBox = h('div');

  const sim = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: the bakery order'),
    h('p', { class: 'sub' }, 'Fill an order for exactly five trays. Change the tray counts to see how each rule becomes an equation and how the cost becomes a score.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, standard.row, rich.row,
        h('div', { class: 'sim-note' }, 'Video plans (standard, rich)'),
        h('div', { class: 'sim-row' }, preset(3, 2), preset(2, 3), preset(4, 1), preset(3, 1)),
        h('div', { class: 'sim-row' }, button('Random plan', randomPlan, 'go'), button('Reset plan', () => {
          trials = 0;
          allowed = 0;
          setPlan(3, 2);
        })),
        h('div', { 'aria-live': 'polite', style: { marginTop: '.8rem' } }, verdict, broken, costLine, scoreLine),
        stats,
        graph,
        h('div', { class: 'sim-note' }, 'Green dots mark the three allowed whole-tray plans. Tap the graph or use the buttons.')),
      h('div', {},
        h('div', { class: 'sim-card' }, h('h3', { style: { marginTop: 0 } }, 'Rules in equality form'), rulesBox,
          h('p', { class: 'sim-note' }, 'Slack counts unused space. Surplus counts trays above the promise. A negative slack or surplus means that rule fails.')),
        h('div', { class: 'sim-card' }, challengeBox))),
    h('details', { class: 'sim-card', style: { marginTop: '1rem' } },
      h('summary', {}, 'Try the bakery stock and trade examples'),
      h('p', { class: 'sim-note' }, 'Start with five trays on the shelf. Use u to count the loss and d to show the change.'),
      lossCtrl.row, lossBox,
      h('p', { class: 'sim-note' }, 'Buy and sell trays. See how the same net trade can come from different pairs.'),
      buyCtrl.row, sellCtrl.row, tradeBox),
    h('details', { class: 'sim-card' },
      h('summary', {}, 'Review the library examples'),
      h('ul', {},
        h('li', {}, 'Shelf with 4 of 6 spaces filled: add slack of 6 − 4 = 2.'),
        h('li', {}, 'Front display with 5 small books and a minimum of 3: subtract surplus of 5 − 3 = 2, or count 2 extra books above the minimum.'),
        h('li', {}, 'Window with 4 small and 3 large books: keep the equation 4 + 3 = 7.'),
        h('li', {}, 'Two damaged books: loss is 2, so the stock change is −2.'),
        h('li', {}, 'Buy 5 and sell 2: net trade is 5 − 2 = 3.'))));

  const task = challenges(challengeBox, [
    { text: 'Fill the order and use every standard-tray space. What happens to slack s?',
      check: st => st.feasible && st.slack === 0,
      why: 'Yes! Four standard trays and one rich tray fill the order. Slack is 4 − 4 = 0.' },
    { text: 'Choose exactly five trays with too few standard trays. Which other limit breaks?',
      check: st => st.sum === 5 && st.surplus < 0 && st.cream < 0,
      why: 'Yes! With fewer than two standard trays, you need more than three rich trays to fill the order. That breaks the cream limit too.' },
    { text: 'Find the lowest-cost allowed plan. What is its score?',
      check: st => st.feasible && st.cost === 12,
      why: 'Yes! Two standard trays and three rich trays cost 6 + 6 = 12 coins. The score is −12, the largest allowed score.' },
  ]);

  function evaluate() {
    const sum = x + y, slack = 4 - x, surplus = x - 2, cream = 3 - y;
    const cost = 3 * x + 2 * y;
    const feasible = slack >= 0 && surplus >= 0 && cream >= 0 && sum === 5;
    return { sum, slack, surplus, cream, cost, feasible };
  }

  function randomPlan() {
    x = rnd(0, max);
    y = rnd(0, max);
    trials++;
    if (evaluate().feasible) allowed++;
    draw();
  }

  const px = n => 32 + 43 * n;
  const py = n => 244 - 36 * n;
  const line = (a, b, c, d, stroke, width = 1, dash) => s('line', {
    x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke, 'stroke-width': width, 'stroke-dasharray': dash,
  });
  const label = (a, b, text, color, anchor = 'middle') => s('text', {
    x: a, y: b, fill: color, 'font-size': 14, 'font-weight': 600, 'text-anchor': anchor,
  }, text);

  function drawGraph(feasible) {
    const marks = [];
    for (let i = 0; i <= max; i++) {
      marks.push(line(i, 0, i, max, i === 0 ? C.muted : C.line),
        line(0, i, max, i, i === 0 ? C.muted : C.line), label(px(i), 263, i, C.muted));
      if (i > 0) marks.push(label(23, py(i) + 5, i, C.muted, 'end'));
    }
    graph.replaceChildren(s('rect', { width: 330, height: 290, fill: 'transparent' }), ...marks,
      label(32, 17, 'Rich trays (y) ↑', C.cyan, 'start'),
      label(290, 284, 'Standard trays (x) →', C.amber, 'end'),
      line(0, 5, 5, 0, C.muted, 2, '5 4'),
      line(2, 3, 4, 1, C.green, 5),
      ...[2, 3, 4].map(n => s('circle', { cx: px(n), cy: py(5 - n), r: 4.5, fill: C.green })),
      s('circle', { cx: px(x), cy: py(y), r: 10, fill: C.card, stroke: feasible ? C.green : C.pink, 'stroke-width': 3 }),
      s('circle', { cx: px(x), cy: py(y), r: 4, fill: feasible ? C.green : C.pink }));
  }

  function choosePoint(event) {
    const matrix = graph.getScreenCTM();
    if (!matrix) return;
    const point = graph.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const spot = point.matrixTransform(matrix.inverse());
    if (spot.x < px(0) - 12 || spot.x > px(max) + 12 || spot.y < py(max) - 12 || spot.y > py(0) + 12) return;
    setPlan(clamp(Math.round((spot.x - px(0)) / 43)), clamp(Math.round((py(0) - spot.y) / 36)));
  }

  function draw() {
    const st = evaluate();
    const { sum, slack, surplus, cream, cost, feasible } = st;
    const failures = [];
    if (slack < 0) failures.push('counter holds at most 4 standard trays');
    if (surplus < 0) failures.push('promise needs at least 2 standard trays');
    if (sum !== 5) failures.push(`order needs exactly 5 trays (${sum} chosen)`);
    if (cream < 0) failures.push('cream makes at most 3 rich trays');
    verdict.textContent = feasible ? '✓ Feasible plan' : '✗ Plan breaks a rule';
    verdict.style.color = feasible ? C.green : C.pink;
    broken.textContent = failures.length ? `${failures.join(' · ')}.` : 'All bakery rules pass.';
    costLine.textContent = `Cost = 3 × ${x} + 2 × ${y} = ${3 * x} + ${2 * y} = ${cost} coins`;
    scoreLine.textContent = `Score = −(3x + 2y) = −(${cost}) = ${signed(-cost)}. A higher score means a lower cost.`;

    fbox(rulesBox, [
      [`${slack >= 0 ? '✓' : '✗'} Counter: x ≤ 4 → x + s = 4`, slack >= 0 ? C.cyan : C.pink],
      `s = 4 − ${x} = ${signed(slack)}`,
      [`${surplus >= 0 ? '✓' : '✗'} Promise: x ≥ 2 → x − e = 2`, surplus >= 0 ? C.violet : C.pink],
      `e = ${x} − 2 = ${signed(surplus)}`,
      [`${sum === 5 ? '✓' : '✗'} Order: x + y = 5`, sum === 5 ? C.green : C.pink],
      `${x} + ${y} = ${sum}`,
      [`${cream >= 0 ? '✓' : '✗'} Cream: y ≤ 3 → y + r = 3`, cream >= 0 ? C.cyan : C.pink],
      `Cream slack r = 3 − ${y} = ${signed(cream)}`,
      'x, y, s, e and r must be ≥ 0.',
      '',
      ['Multiply by −1: −x ≤ −2 → x ≥ 2', C.violet],
      `Shift the minimum: x = 2 + h, h ≥ 0`,
      `h = ${x} − 2 = ${signed(surplus)}`,
      `Order: h + y = 3 → ${signed(surplus)} + ${y} = ${sum - 2}`,
      `Counter: h + s = 2 → ${signed(surplus)} + ${term(slack)} = 2`,
    ]);
    stats.textContent = trials ? `Random plans: ${trials} tried · ${allowed} allowed` : '';
    standard.sync();
    rich.sync();
    drawGraph(feasible);
    task.update(st);
  }

  function drawStock() {
    lossCtrl.sync();
    buyCtrl.sync();
    sellCtrl.sync();
    fbox(lossBox, [
      `d ≤ 0 → d = −u, u ≥ 0`,
      [`Change d = ${signed(-loss)}`, C.pink],
      [`Usable trays = 5 + d = 5 − ${loss} = ${5 - loss}`, C.cyan],
    ]);
    fbox(tradeBox, [
      'Net trade t = p − q, p and q ≥ 0',
      `${bought} − ${sold} = ${signed(bought - sold)}`,
    ]);
  }

  const checkCurrentPlan = () => task.update(evaluate());
  graph.addEventListener('click', choosePoint);
  challengeBox.addEventListener('click', checkCurrentPlan);
  root.append(sim);
  draw();
  drawStock();

  return () => {
    graph.removeEventListener('click', choosePoint);
    challengeBox.removeEventListener('click', checkCurrentPlan);
    sim.remove();
  };
}
