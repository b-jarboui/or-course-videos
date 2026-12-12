const outcomes = [
  'Normal limits', '1. No feasible solution', '2. Unbounded profit',
  '2. Endless region, capped profit', '3. Multiple best plans',
  '4. Redundant rule', '4. Stricter rule', '5. Degenerate corner',
  '6. Line segment', '7. Single feasible point',
];

// Each preset gives the stock limits, shared capacity, order, extra cap and prices.
const bakery = {
  title: 'Bakery', names: ['Standard trays', 'Rich trays'],
  stocks: ['Standard dough', 'Rich dough'], shared: 'Mixer',
  plans: [[4, 3], [2, 3], [3, 2], [4, 1]],
  presets: [
    [4, 3, 5, 'off', null, null, 3, 2],
    [4, 3, 5, 'min', 6, null, 3, 2],
    [null, 3, null, 'off', null, null, 3, 2],
    [null, 3, null, 'off', null, null, 0, 2],
    [4, 3, 5, 'off', null, null, 2, 2],
    [4, 3, 5, 'off', null, 7, 2, 2],
    [4, 3, 5, 'off', null, 4, 2, 2],
    [4, 1, 5, 'off', null, null, 2, 2],
    [4, 3, 5, 'exact', 5, null, 2, 2],
    [4, 1, 5, 'exact', 5, null, 2, 2],
  ],
};

const workshop = {
  title: 'Furniture workshop', names: ['Chairs', 'Tables'],
  stocks: ['Chair wood', 'Tabletops'], shared: 'Work time',
  plans: [[2, 2], [3, 2], [1, 3], [3, 1]],
  presets: [
    [null, null, 4, 'off', null, null, 4, 4],
    [null, null, 4, 'min', 5, null, 4, 4],
    [null, null, null, 'off', null, null, 5, 0],
    null,
    [null, null, 4, 'off', null, null, 4, 4],
    [null, null, 4, 'off', null, 6, 4, 4],
    null,
    [3, 1, 4, 'off', null, null, 4, 4],
    [3, 2, 4, 'exact', 4, null, 4, 4],
    [3, 1, 4, 'exact', 4, null, 4, 4],
  ],
};

const fields = ['xCap', 'yCap', 'capacity', 'order', 'target', 'extra', 'xPrice', 'yPrice'];
const cap = value => value ?? Infinity;

function corners(width, height, low, high) {
  const points = [];
  function add(x, y) {
    if (x < 0 || x > width || y < 0 || y > height || x + y < low || x + y > high) return;
    if (!points.some(([a, b]) => a === x && b === y)) points.push([x, y]);
  }
  for (const x of [0, width]) {
    for (const y of [0, height, low - x, high - x]) add(x, y);
  }
  for (const y of [0, height]) {
    for (const x of [low - y, high - y]) add(x, y);
  }
  if (points.length < 3) return points;
  const cx = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const cy = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
  return points.sort(([a, b], [x, y]) => Math.atan2(b - cy, a - cx) - Math.atan2(y - cy, x - cx));
}

export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const blue = '#7fb4ff', orange = '#ffab70';
  const maxInput = 10;
  const large = { minHeight: '44px', font: 'inherit', color: C.ink, background: C.bg,
    border: '1px solid #536485', borderRadius: '.65rem', padding: '.4rem .6rem',
    boxSizing: 'border-box', width: '100%' };
  let venue = bakery, preset = 0, model;
  let x = 2, y = 2, randomCount = 0, feasibleCount = 0;
  let graphMax = 7, pointerId = null;
  const snap = value => Math.min(maxInput, Math.max(0, Math.round(value * 2) / 2));
  const profit = (a, b) => model.xPrice * a + model.yPrice * b;
  const option = (value, label) => h('option', { value }, label);
  const label = (name, input) => h('label', { style: { display: 'grid', gap: '.25rem' } }, name, input);
  const venueSelect = h('select', { style: large, onchange: () => {
    venue = venueSelect.value === 'bakery' ? bakery : workshop;
    loadPreset(0);
  } }, option('bakery', bakery.title), option('workshop', workshop.title));
  const presetSelect = h('select', { style: large, onchange: () => loadPreset(+presetSelect.value) });

  function choices(key, allowOff = false) {
    const options = allowOff ? [option('', 'No limit')] : [];
    for (let n = 0; n <= maxInput; n += 0.5) options.push(option(n, fmt(n)));
    return h('select', { style: large, onchange: e => {
      model[key] = e.target.value === '' ? null : +e.target.value;
      modelChanged();
    } }, options);
  }

  const settings = {
    xCap: choices('xCap', true), yCap: choices('yCap', true), capacity: choices('capacity', true),
    order: h('select', { style: large, onchange: e => {
      model.order = e.target.value;
      model.target ??= venue === bakery ? 5 : 4;
      modelChanged();
    } }, option('off', 'No order'), option('min', 'At least'), option('exact', 'Exactly')),
    target: choices('target'), extra: choices('extra', true),
    xPrice: choices('xPrice'), yPrice: choices('yPrice'),
  };
  const settingGrid = h('div', { style: { display: 'grid', gap: '.65rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', marginTop: '.5rem' } });
  const planButtons = h('div', { class: 'sim-row' });

  function amount(axis) {
    const name = h('span');
    const value = h('span', { class: 'sim-pill', style: { fontSize: '1rem', minWidth: '2.5rem', textAlign: 'center' } });
    const change = delta => axis === 0 ? setPlan(x + delta, y) : setPlan(x, y + delta);
    const less = btn('− 0.5', () => change(-0.5));
    const more = btn('+ 0.5', () => change(0.5));
    const slider = h('input', { type: 'range', min: 0, max: maxInput, step: 0.5,
      style: { width: '100%', minHeight: '44px', accentColor: axis === 0 ? blue : orange },
      oninput: e => axis === 0 ? setPlan(+e.target.value, y) : setPlan(x, +e.target.value) });
    return {
      row: h('div', { style: { marginTop: '.6rem' } },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, name, less, value, more), slider),
      sync(n) {
        const product = venue.names[axis];
        name.textContent = product;
        value.textContent = fmt(n);
        slider.value = n;
        slider.setAttribute('aria-label', product);
        less.setAttribute('aria-label', `Decrease ${product.toLowerCase()} by half`);
        more.setAttribute('aria-label', `Increase ${product.toLowerCase()} by half`);
        less.disabled = n === 0;
        more.disabled = n === maxInput;
      },
    };
  }

  const standard = amount(0), rich = amount(1);
  const svg = s('svg', { viewBox: '0 0 360 365', role: 'img',
    style: { cursor: 'crosshair' } });
  const legend = h('div', { class: 'sim-note' });
  const result = h('div', { 'aria-live': 'polite', style: { fontWeight: 700, fontSize: '1.15rem' } });
  const details = h('div', { class: 'sim-note', style: { marginBottom: '.65rem' } });
  const box = h('div');
  const region = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const challengeRoot = h('div');
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: seven linear programming outcomes'),
    h('p', { class: 'sub' }, 'Pick a case from the video. Move the dot or use the controls to try a plan. Then change the limits or prices and see what happens.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { style: { display: 'grid', gap: '.65rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))' } },
          label('Business', venueSelect), label('Video case', presetSelect)),
        h('details', { style: { marginTop: '.55rem' } },
          h('summary', { style: { padding: '.65rem 0', cursor: 'pointer', fontWeight: 650 } }, 'Change limits and prices'),
          settingGrid),
        svg, legend, standard.row, rich.row,
        planButtons,
        h('div', { class: 'sim-row' },
          btn('Random plan', randomPlan, 'go'),
          btn('Reset case', () => loadPreset(preset)))),
      h('div', {},
        h('div', { class: 'sim-card' }, result, details, box, region, stats),
        h('div', { class: 'sim-card' }, challengeRoot))));
  root.append(app);

  const challenge = challenges(challengeRoot, [
    {
      text: 'In the bakery’s “No feasible solution” case, fill the mixer and break only the six-tray order.',
      check: state => venue === bakery && model.capacity === 5 && model.order === 'min' &&
        model.target === 6 && x + y === 5 && state.failed.length === 1 && state.failed[0].name === 'Order',
      why: 'The mixer is full at 5, so the order for at least 6 is still one tray short. No plan can meet both rules.',
    },
    {
      text: 'In the workshop’s “Multiple best plans” case, make both chairs and tables and earn the best profit of 16 coins.',
      check: state => venue === workshop && model.xPrice === 4 && model.yPrice === 4 &&
        state.feasible && state.best === 16 && state.earnings === 16 && x > 0 && y > 0,
      why: 'Any allowed mix that uses all four work slots earns 4 × 4 = 16 coins.',
    },
    {
      text: 'In the bakery’s “Line segment” case, keep the order at exactly 5. Lower the rich dough limit until just one plan is left, then try that plan.',
      check: state => venue === bakery && model.order === 'exact' && model.target === 5 &&
        model.xCap === 4 && model.yCap === 1 && state.feasible && x === 4 && y === 1,
      why: 'Exactly 5 trays with at most 4 standard and 1 rich means the only plan is 4 standard and 1 rich.',
    },
  ]);

  function loadPreset(index) {
    preset = index;
    model = Object.fromEntries(fields.map((key, i) => [key, venue.presets[index][i]]));
    presetSelect.replaceChildren(...outcomes.flatMap((name, i) => venue.presets[i] ? [option(i, name)] : []));
    presetSelect.value = index;
    settingGrid.replaceChildren(
      label(venue.stocks[0] + ' limit', settings.xCap), label(venue.stocks[1] + ' limit', settings.yCap),
      label(venue.shared + ' limit', settings.capacity), label('Order rule', settings.order),
      label('Order size', settings.target), label('Extra total limit', settings.extra),
      label(venue.names[0] + ' · coins each', settings.xPrice), label(venue.names[1] + ' · coins each', settings.yPrice));
    planButtons.replaceChildren(...venue.plans.map(([a, b]) => btn(`(${a}, ${b})`, () => setPlan(a, b))),
      btn('(10, 0)', () => setPlan(10, 0)));
    x = 2;
    y = 2;
    modelChanged();
  }

  function modelChanged() {
    for (const key of fields) settings[key].value = model[key] ?? (key === 'target' ? (venue === bakery ? 5 : 4) : '');
    settings.target.disabled = model.order === 'off';
    randomCount = 0;
    feasibleCount = 0;
    draw();
  }

  function setPlan(a, b) {
    x = snap(a);
    y = snap(b);
    draw();
  }

  function randomPlan() {
    x = rnd(0, graphMax * 2) / 2;
    y = rnd(0, graphMax * 2) / 2;
    randomCount++;
    if (checks().every(rule => rule.ok)) feasibleCount++;
    draw();
  }

  function checks() {
    const total = `${fmt(x)} + ${fmt(y)} = ${fmt(x + y)}`;
    const tests = [];
    function test(name, symbol, value, limit, expression, color) {
      if (limit == null) return;
      const ok = symbol === '≤' ? value <= limit : symbol === '≥' ? value >= limit : value === limit;
      tests.push({ name, ok, line: `${expression} ${symbol} ${fmt(limit)}`, color });
    }
    test(venue.stocks[0], '≤', x, model.xCap, fmt(x), blue);
    test(venue.stocks[1], '≤', y, model.yCap, fmt(y), orange);
    test(venue.shared, '≤', x + y, model.capacity, total, C.green);
    if (model.order !== 'off') test('Order', model.order === 'min' ? '≥' : '=', x + y, model.target, total, C.pink);
    test('Extra rule', '≤', x + y, model.extra, total, C.violet);
    return tests;
  }

  const left = 41, right = 344, top = 14, bottom = 317;
  const px = n => left + n * (right - left) / graphMax;
  const py = n => bottom - n * (bottom - top) / graphMax;

  function drawGraph(vertices, bestPoints, feasible) {
    const elements = [];
    const line = (a, b, c, d, color, width = 1, dash) =>
      s('line', { x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke: color,
        'stroke-width': width, 'stroke-dasharray': dash });
    const number = (a, b, text, anchor) =>
      s('text', { x: a, y: b, fill: C.ink, 'font-size': 14, 'text-anchor': anchor }, text);
    const polygon = (points, color, opacity) => s('polygon', {
      points: points.map(([a, b]) => `${px(a)},${py(b)}`).join(' '), fill: color, 'fill-opacity': opacity,
    });
    const dot = (a, b, color, radius) => s('circle', {
      cx: px(a), cy: py(b), r: radius, fill: color, stroke: C.bg, 'stroke-width': 2,
    });
    const diagonal = (n, color, dash) => {
      if (n == null) return;
      const a = Math.max(0, n - graphMax), b = Math.min(n, graphMax);
      elements.push(line(a, n - a, b, n - b, color, 2.5, dash));
    };

    for (let n = 0; n <= graphMax; n++) {
      elements.push(line(n, 0, n, graphMax, n ? C.line : C.muted));
      elements.push(line(0, n, graphMax, n, n ? C.line : C.muted));
      elements.push(number(px(n), bottom + 17, n, 'middle'));
      if (n) elements.push(number(left - 7, py(n) + 4, n, 'end'));
    }
    if (vertices.length >= 3) elements.push(polygon(vertices, C.cyan, 0.25));
    if (model.xCap != null) elements.push(line(model.xCap, 0, model.xCap, graphMax, blue, 2.5));
    if (model.yCap != null) elements.push(line(0, model.yCap, graphMax, model.yCap, orange, 2.5));
    diagonal(model.capacity, C.green);
    diagonal(model.order === 'off' ? null : model.target, C.pink, '6 5');
    diagonal(model.extra, C.violet, '3 5');
    if (vertices.length === 2) elements.push(line(...vertices[0], ...vertices[1], C.cyan, 6));
    if (vertices.length === 1) elements.push(dot(...vertices[0], C.cyan, 6));
    if (bestPoints.length === 2) elements.push(line(...bestPoints[0], ...bestPoints[1], C.amber, 3));
    elements.push(dot(x, y, feasible ? C.ink : C.pink, 7));
    const middle = (bottom + top) / 2;
    elements.push(number((left + right) / 2, 354, `${venue.names[0]} (x)`, 'middle'));
    const vertical = number(17, middle, `${venue.names[1]} (y)`, 'middle');
    vertical.setAttribute('transform', `rotate(-90 17 ${middle})`);
    elements.push(vertical);
    svg.setAttribute('aria-label', `${venue.names[0]} across, ${venue.names[1]} up. Current plan: ${fmt(x)}, ${fmt(y)}.`);
    svg.replaceChildren(...elements);
  }

  function draw() {
    const rules = checks();
    const failed = rules.filter(rule => !rule.ok);
    const feasible = failed.length === 0;
    const earnings = profit(x, y);
    const exact = model.order === 'exact';
    const low = model.order === 'off' ? 0 : model.target;
    const highWithoutExtra = Math.min(cap(model.capacity), exact ? model.target : Infinity);
    const high = Math.min(highWithoutExtra, cap(model.extra));
    const xCap = cap(model.xCap), yCap = cap(model.yCap);
    const endlessX = xCap === Infinity && high === Infinity;
    const endlessY = yCap === Infinity && high === Infinity;
    const unbounded = (endlessX && model.xPrice > 0) || (endlessY && model.yPrice > 0);
    if (pointerId === null) {
      graphMax = Math.ceil(Math.max(7, x, y, model.xCap, model.yCap, model.capacity, model.extra,
        model.order === 'off' ? 0 : model.target));
    }
    const vertices = corners(Math.min(xCap, graphMax), Math.min(yCap, graphMax), low, high);
    const best = vertices.length && !unbounded ? Math.max(...vertices.map(([a, b]) => profit(a, b))) : null;
    const bestPoints = best === null ? [] : vertices.filter(([a, b]) => profit(a, b) === best);
    drawGraph(vertices, bestPoints, feasible);

    result.textContent = feasible ? '✓ Feasible plan' : '✗ Infeasible plan';
    result.style.color = feasible ? C.green : C.pink;
    details.textContent = feasible ? 'This plan meets every rule.' : `Limits broken: ${failed.map(rule => rule.name).join(', ')}.`;
    fbox(box, [
      ...rules.map(rule => [`${rule.ok ? '✓' : '✗'} ${rule.name}: ${rule.line}`, rule.color]),
      [`Profit = ${fmt(model.xPrice)} × ${fmt(x)} + ${fmt(model.yPrice)} × ${fmt(y)}`, C.amber],
      [`= ${fmt(model.xPrice * x)} + ${fmt(model.yPrice * y)} = ${fmt(earnings)} coins`, C.amber],
    ]);
    legend.textContent = 'Teal shows allowed plans. The dot is your plan.' +
      (bestPoints.length === 2 ? ' Gold marks a line of best plans.' : '');
    const notes = [];
    if (!vertices.length) notes.push('Empty region. No plan meets every rule.');
    else if (unbounded) notes.push('Unbounded profit. Making more of a product with a positive price keeps earning more.');
    else {
      if (endlessX || endlessY) notes.push('The allowed region continues beyond the graph.');
      else if (vertices.length === 1) notes.push('Only one plan meets every rule.');
      else if (vertices.length === 2) notes.push('Every allowed plan lies on a line segment.');
      notes.push(`Best profit: ${fmt(best)} coins.`);
      if (bestPoints.length > 1) notes.push('Several plans earn that amount.');
    }
    if (model.extra != null && vertices.length && model.extra >= Math.min(xCap + yCap, highWithoutExtra)) {
      notes.push('The extra rule is redundant. The other rules already enforce it.');
    }
    if (feasible && model.xCap === x && model.yCap === y && model.capacity === x + y) {
      notes.push('Three limit lines meet at this corner. It is a degenerate corner.');
    }
    region.textContent = notes.join(' ');
    stats.textContent = randomCount ? `Random plans: ${randomCount} tried, ${feasibleCount} feasible.` : '';
    standard.sync(x);
    rich.sync(y);
    challenge.update({ feasible, failed, earnings, best });
  }

  function place(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const p = point.matrixTransform(matrix.inverse());
    const limit = graphMax;
    setPlan(Math.min(limit, (p.x - left) * limit / (right - left)),
      Math.min(limit, (bottom - p.y) * limit / (bottom - top)));
  }

  function stopDrag(event) {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    draw();
  }

  svg.addEventListener('pointerdown', event => {
    if (pointerId !== null || event.button !== 0) return;
    pointerId = event.pointerId;
    svg.setPointerCapture(pointerId);
    place(event);
  });
  svg.addEventListener('pointermove', event => { if (pointerId === event.pointerId) place(event); });
  svg.addEventListener('lostpointercapture', stopDrag);

  loadPreset(0);
  return () => {
    const activePointer = pointerId;
    pointerId = null;
    if (activePointer !== null && svg.hasPointerCapture(activePointer)) svg.releasePointerCapture(activePointer);
    app.remove();
  };
}
