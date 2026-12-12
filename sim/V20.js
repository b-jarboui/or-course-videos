// Try it: repair the bakery and print shop plans with dual simplex.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, challenges } = kit;
  const cases = [
    { name: 'Bakery', xName: 'Standard trays', yName: 'Rich trays', stockName: 'Standard stock',
      richName: 'Rich stock', machine: 'Mixer', oldStock: 4, richStock: 3, capacity: 5, rate: 3 },
    { name: 'Print shop', xName: 'Plain posters', yName: 'Colour posters', stockName: 'Plain paper',
      richName: 'Colour paper', machine: 'Printer', oldStock: 3, richStock: 4, capacity: 6, rate: 5 },
  ];
  const MAX = 6;
  let caseIndex = 0, model = cases[0];
  let stock = model.oldStock, x = stock, y = model.capacity - stock;
  let plan = 'kept', trials = 0, feasibleTrials = 0;

  function evaluate() {
    const { stockName, richName, machine, richStock, capacity, rate } = model;
    const checks = [
      { name: stockName, calc: `s₁ = ${stock} − ${x}`, left: stock - x },
      { name: richName, calc: `s₂ = ${richStock} − ${y}`, left: richStock - y },
      { name: `${machine} space`, calc: `s₃ = ${capacity} − (${x} + ${y})`, left: capacity - x - y },
    ];
    const negative = [];
    if (x < 0) negative.push(`${model.xName} must be ≥ 0`);
    if (y < 0) negative.push(`${model.yName} must be ≥ 0`);
    const broken = [...checks.filter(check => check.left < 0).map(check => check.name), ...negative];
    return { caseIndex, stock, plan, checks, negative, broken, profit: rate * x + 2 * y };
  }

  function keepBasis() {
    x = stock;
    y = model.capacity - stock;
    plan = 'kept';
    draw();
  }

  function makeSlider(change, color) {
    const title = h('span', { style: { color, fontWeight: '700' } });
    const value = h('strong');
    const input = h('input', {
      type: 'range', min: -1, step: 1,
      oninput: event => change(Number(event.target.value)),
      style: { display: 'block', width: '100%', height: '44px', margin: '0', accentColor: color },
    });
    const el = h('label', { style: { display: 'block', marginTop: '.45rem' } }, title, ' ', value, input);
    return {
      el,
      sync(name, current, max) {
        title.textContent = `${name} =`;
        value.textContent = current;
        input.setAttribute('aria-label', name);
        input.max = max;
        input.value = current;
      },
    };
  }

  const stockControl = makeSlider(value => { stock = value; keepBasis(); }, C.cyan);
  const xControl = makeSlider(value => { x = value; plan = 'manual'; draw(); }, C.cyan);
  const yControl = makeSlider(value => { y = value; plan = 'manual'; draw(); }, C.amber);
  const caseButtons = cases.map((item, index) => btn(item.name, () => {
    caseIndex = index;
    model = item;
    stock = model.oldStock;
    keepBasis();
  }));
  const stockButtons = h('div', { class: 'sim-row' },
    btn('Original stock', () => { stock = model.oldStock; keepBasis(); }),
    btn('Drop to 1', () => { stock = 1; keepBasis(); }),
    btn('Set to −1', () => { stock = -1; keepBasis(); }));
  const graph = s('svg', { viewBox: '0 0 335 268', role: 'img' });
  // The graph is read-only, so swiping over it still scrolls the panel.
  graph.style.touchAction = 'auto';
  const graphNote = h('div', { class: 'sim-note' });
  const status = h('div', { role: 'status', style: { fontWeight: '750', fontSize: '1.15rem', marginTop: '.8rem' } });
  const formula = h('div');
  const basis = h('div', { class: 'sim-note', role: 'status' });
  const pivotFeedback = h('div', { class: 'sim-note', role: 'status' });
  const pivotButtons = h('div', { class: 'sim-row' },
    btn('Try s₁', () => {
      pivotFeedback.textContent = 'Try again. Increasing s₁ lowers s₂ and makes the shortage worse.';
    }),
    btn('Try s₃', () => {
      y = model.richStock;
      plan = 'pivoted';
      draw();
    }, 'go'));
  const stats = h('div', { class: 'sim-note' });
  const challengeHost = h('div');
  const challenge = challenges(challengeHost, [
    { text: 'In the bakery, drop standard stock to 1. Pivot to a feasible plan that earns 9 coins.',
      check: st => st.caseIndex === 0 && st.stock === 1 && st.plan === 'pivoted' && !st.broken.length && st.profit === 9,
      why: 'Correct. s₃ enters and s₂ leaves. One rich tray comes out, so (1, 3) earns 9 coins.' },
    { text: 'Switch to the print shop. Drop plain paper to 1 and pivot to earn 13 coins.',
      check: st => st.caseIndex === 1 && st.stock === 1 && st.plan === 'pivoted' && !st.broken.length && st.profit === 13,
      why: 'Correct. The same pivot frees one printer space. (1, 4) earns 13 coins.' },
    { text: 'Back at the bakery, set a standard stock limit that makes every plan impossible.',
      check: st => st.caseIndex === 0 && st.stock < 0,
      why: 'Correct. With stock at −1, x + s₁ = −1 has no solution with x and s₁ both zero or more.' },
  ]);
  challengeHost.addEventListener('click', () => challenge.update(evaluate()));

  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: repair a plan after stock falls'),
    h('p', { class: 'sub' }, 'Lower the stock limit to test the old basis. Then pick a variable to repair the broken row, or try your own plan.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: '0' } }, caseButtons),
        stockControl.el, stockButtons, status, basis, pivotButtons, pivotFeedback,
        xControl.el, yControl.el,
        h('div', { class: 'sim-row' },
          btn('Random plan', () => {
            x = rnd(0, MAX);
            y = rnd(0, MAX);
            plan = 'manual';
            trials++;
            if (!evaluate().broken.length) feasibleTrials++;
            draw();
          }, 'go'),
          btn('Keep old basis', keepBasis)), stats),
      h('div', {},
        h('div', { class: 'sim-card' }, formula, graph, graphNote),
        h('div', { class: 'sim-card' }, challengeHost))));
  root.append(app);

  function drawGraph(feasible) {
    const { capacity, richStock, xName, yName } = model;
    const lo = -1, hi = 7;
    const px = v => 35 + (v - lo) * 35;
    const py = v => 219 - (v - lo) * 25;
    const line = (a, b, c, d, stroke, width = 1) =>
      s('line', { x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke, 'stroke-width': width });
    const label = (tx, ty, text, fill = C.ink, anchor = 'start') =>
      s('text', { x: tx, y: ty, fill, 'font-size': 14, 'text-anchor': anchor }, text);
    const shapes = [];
    for (let n = lo; n <= hi; n++) {
      shapes.push(line(n, lo, n, hi, n === 0 ? C.muted : C.line),
        line(lo, n, hi, n, n === 0 ? C.muted : C.line),
        label(px(n), 240, n, C.ink, 'middle'), label(27, py(n) + 5, n, C.ink, 'end'));
    }
    if (stock >= 0) {
      const points = [[0, 0], [stock, 0], [stock, Math.min(richStock, capacity - stock)],
        [Math.min(stock, capacity - richStock), richStock], [0, richStock]];
      shapes.push(s('polygon', {
        points: points.map(([a, b]) => `${px(a)},${py(b)}`).join(' '),
        fill: C.green, 'fill-opacity': .25, stroke: C.green, 'stroke-width': stock === 0 ? 6 : 3,
      }));
    }
    shapes.push(line(stock, lo, stock, hi, C.cyan, 2), line(lo, richStock, hi, richStock, C.amber, 2),
      line(lo, capacity + 1, capacity + 1, lo, C.violet, 2),
      label(35, 14, `${yName} (y)`, C.amber), label(315, 262, `${xName} (x)`, C.cyan, 'end'),
      s('circle', { cx: px(x), cy: py(y), r: 8, fill: feasible ? C.green : C.pink, stroke: C.bg, 'stroke-width': 2 }));
    graph.setAttribute('aria-label', `Plan (${x}, ${y}). ${stock < 0 ? 'No feasible region.' : 'Green marks feasible plans.'}`);
    graph.replaceChildren(...shapes);
  }

  function draw() {
    const { xName, yName, stockName, oldStock, capacity, richStock, rate, machine } = model;
    const state = evaluate();
    const { checks, negative, broken, profit } = state;
    const feasible = !broken.length;
    const keptY = capacity - stock;
    const richSlack = richStock - keptY;
    const canPivot = plan === 'kept' && stock >= 0 && richSlack < 0;

    stockControl.sync(`${stockName} limit`, stock, oldStock);
    xControl.sync(`${xName} (x)`, x, MAX);
    yControl.sync(`${yName} (y)`, y, capacity + 1);
    caseButtons.forEach((button, index) => {
      button.classList.toggle('go', index === caseIndex);
      button.setAttribute('aria-pressed', index === caseIndex);
    });

    status.style.color = feasible ? C.green : C.pink;
    const verdict = stock < 0 ? 'No feasible plan' : feasible ? 'Feasible' : 'Infeasible';
    status.textContent = `${verdict} · (${x}, ${y}) · ${feasible ? 'Profit' : 'Calculated profit'} ${profit} coins`;
    fbox(formula, [
      [`Profit = ${rate} × (${x}) + 2 × (${y})`, C.amber],
      [`= (${rate * x}) + (${2 * y}) = ${profit} coins`, C.amber],
      ...checks.map(({ name, calc, left }) =>
        [`${left >= 0 ? '✓' : '✗'} ${name}: ${calc} = ${left}${left >= 0 ? '' : ' (over limit)'}`, left >= 0 ? C.green : C.pink]),
      ...negative.map(reason => [reason, C.pink]),
    ]);

    if (stock < 0) {
      basis.textContent = `The old basis gives x = ${stock}. The row x + s₁ = ${stock} has only a +1 entry for s₁. No variable can enter, so no plan exists.`;
    } else if (canPivot) {
      const keptProfit = rate * stock + 2 * keptY;
      basis.textContent = `Broken row: s₂ + s₁ − s₃ = ${richSlack}. s₂ must leave. Profit = ${keptProfit} − ${rate - 2 === 1 ? '' : rate - 2}s₁ − 2s₃. Both gains are below zero. Which variable can enter?`;
    } else if (plan === 'pivoted') {
      basis.textContent = `s₃ enters with ratio (−2) ÷ (−1) = 2. s₂ leaves. The pivot frees ${checks[2].left} ${machine.toLowerCase()} ${checks[2].left === 1 ? 'space' : 'spaces'}. Profit = ${profit} − ${rate}s₁ − 2s₂. Both gains are below zero, so ${profit} coins is best.`;
    } else if (plan === 'kept') {
      basis.textContent = `Old basis: s₁ = s₃ = 0. All limits hold. Profit = ${profit} − ${rate - 2 === 1 ? '' : rate - 2}s₁ − 2s₃, so ${profit} coins is best.`;
    } else {
      basis.textContent = feasible ? 'Every limit holds.' : `Broken limits: ${broken.join(', ')}.`;
    }
    // The shared row style sets display explicitly, so hide this row with an inline style.
    pivotButtons.style.display = canPivot ? '' : 'none';
    pivotFeedback.textContent = '';
    stats.textContent = trials ? `Random plans: ${trials} tried, ${feasibleTrials} feasible.` : '';
    graphNote.textContent = stock < 0 ? 'The feasible region is empty.' : 'Green area or line = feasible plans.';
    drawGraph(feasible);
    challenge.update(state);
  }

  draw();
  return () => app.remove();
}
