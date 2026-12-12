// Try it: compare real costs and artificial units in the Big M examples.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, fmt, rnd, challenges } = kit;
  const MAX = 6;
  const STEP = 0.5;
  const orders = [
    { name: 'Mill · 3 kg', minimum: 3, paint: false, presets: [
      ['Empty bowl', 0, 0], ['First pivot', 0, 2.5], ['Second pivot', 1, 2], ['Video mix', 3, 1],
    ] },
    { name: 'Mill · 6 kg', minimum: 6, paint: false, presets: [
      ['Empty bowl', 0, 0], ['First pivot', 0, 2.5], ['Last pivot', 5, 0],
    ] },
    { name: 'Paint · 4 L', minimum: 4, paint: true, presets: [
      ['Empty bucket', 0, 0], ['After the pivot', 0, 4],
    ] },
  ];
  let order = orders[0];
  let x = 0, y = 0, trials = 0, feasibleTrials = 0, best = Infinity;

  function evaluate() {
    const total = x + y;
    const strength = x + 2 * y;
    const [priceX, priceY] = order.paint ? [5, 3] : [3, 2];
    const cost = priceX * x + priceY * y;
    // Use surplus for any excess in the minimum row and a for any shortage.
    const surplus = Math.max(0, total - order.minimum);
    const a = Math.max(0, order.minimum - total);
    const b = order.paint ? 0 : 5 - strength;
    return { total, strength, priceX, priceY, cost, surplus, a, b, feasible: a === 0 && b === 0 };
  }

  const verdict = h('div', { 'aria-live': 'polite', style: { fontWeight: 750, fontSize: '1.15rem' } });
  const rules = h('div', { class: 'sim-note', style: { marginBottom: '.75rem' } });
  const bill = h('div');
  const fine = h('div');
  const orderNote = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const presets = h('div', { class: 'sim-row' });
  const graph = s('svg', { viewBox: '0 0 360 334', role: 'img', style: { cursor: 'crosshair' } });
  const legend = h('div', { class: 'sim-note' });
  const challengeHost = h('div');
  const hint = h('div', { class: 'sim-note', 'aria-live': 'polite' });

  function setMix(nextX, nextY) {
    x = Math.max(0, Math.min(MAX, nextX));
    y = Math.max(0, Math.min(MAX, nextY));
    draw();
  }

  function control(letter, color, get, set) {
    const label = h('div', { style: { color, fontWeight: 700, marginTop: '.65rem' } });
    const value = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center' } });
    const slider = h('input', {
      type: 'range', min: 0, max: MAX, step: STEP,
      style: { flex: '1 1 7rem', minWidth: '0', height: '44px', accentColor: color },
      oninput: event => set(Number(event.target.value)),
    });
    const less = btn('−', () => set(get() - STEP));
    const more = btn('+', () => set(get() + STEP));
    for (const button of [less, more]) button.style.minWidth = '44px';
    return {
      element: h('div', {}, label, h('div', { class: 'sim-row', style: { marginTop: '.15rem' } }, less, value, more, slider)),
      sync(name, unit, price) {
        label.textContent = `${name} (${letter}) · ${price} coins/${unit}`;
        value.textContent = `${fmt(get())} ${unit}`;
        slider.value = get();
        slider.setAttribute('aria-label', `${name} (${unit})`);
        less.setAttribute('aria-label', `Decrease ${name} by 0.5 ${unit}`);
        more.setAttribute('aria-label', `Increase ${name} by 0.5 ${unit}`);
        less.disabled = get() === 0;
        more.disabled = get() === MAX;
      },
    };
  }

  const blue = control('x', C.cyan, () => x, value => setMix(value, y));
  const green = control('y', C.green, () => y, value => setMix(x, value));
  const orderButtons = orders.map(next => btn(next.name, () => selectOrder(next)));
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: Big M at the mill and paint shop'),
    h('p', { class: 'sub' }, 'Pick an order and change the amounts. Watch what happens to the bill and the temporary units that cost M each.'),
    h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Choose an order', style: { marginBottom: '1rem' } }, orderButtons),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, blue.element, green.element, presets,
        h('div', { class: 'sim-row' }, btn('Random trial', randomTrial, 'go')), stats, graph, legend),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, rules, bill, h('h3', {}, 'Big M calculation'), fine, orderNote),
        h('div', { class: 'sim-card' }, challengeHost, hint))));
  root.append(app);

  const tasks = [
    { text: 'In the 3 kg mill order, get exactly 5 strength units but leave the bowl half a kilogram short.',
      check: st => st.order === orders[0] && st.a === 0.5 && st.b === 0,
      why: 'Right! At (0, 2.5), b is zero and a is 0.5. The first pivot leaves half a kilogram to fill.' },
    { text: 'Fill the 3 kg mill order for just 7 coins.',
      check: st => st.order === orders[0] && st.feasible && st.cost === 7,
      why: 'Yes! One blue kilogram and two green kilograms cost 3 + 4 = 7 coins. Both artificial units are gone.' },
    { text: 'Switch to the 6 kg mill order. Reach exactly 5 strength units and get as close as you can to 6 kg.',
      check: st => st.order === orders[1] && st.a === 1 && st.b === 0,
      why: 'Right! Five blue kilograms give 5 strength units. The last kilogram is still missing, so a = 1 and the fine is M.' },
  ];
  const challenge = challenges(challengeHost, tasks);
  challengeHost.addEventListener('click', event => {
    if (event.target.closest('button')) checkChallenge(evaluate());
  });

  function checkChallenge(result) {
    challenge.update({ ...result, order });
    hint.textContent = challengeHost.querySelector('.sim-ch-why').textContent
      ? '' : 'Keep trying. Use the rule checks above to see what needs to change.';
  }

  function selectOrder(next) {
    order = next;
    trials = 0;
    feasibleTrials = 0;
    best = Infinity;
    orderButtons.forEach((button, index) => {
      const active = orders[index] === order;
      button.classList.toggle('go', active);
      button.setAttribute('aria-pressed', String(active));
    });
    presets.replaceChildren(...order.presets.map(([label, px, py]) => btn(label, () => setMix(px, py))));
    setMix(0, 0);
  }

  function randomTrial() {
    x = rnd(0, MAX / STEP) * STEP;
    y = rnd(0, MAX / STEP) * STEP;
    trials++;
    const result = evaluate();
    if (result.feasible) {
      feasibleTrials++;
      best = Math.min(best, result.cost);
    }
    draw();
  }

  const left = 32, top = 29, size = 282, bottom = top + size;
  const gx = amount => left + amount * size / MAX;
  const gy = amount => bottom - amount * size / MAX;
  const polygon = points => points.map(([px, py]) => `${gx(px)},${gy(py)}`).join(' ');
  const line = (x1, y1, x2, y2, color, width = 1) => s('line', {
    x1: gx(x1), y1: gy(y1), x2: gx(x2), y2: gy(y2), stroke: color, 'stroke-width': width,
  });
  const label = (tx, ty, text, color, anchor = 'middle') => s('text', {
    x: tx, y: ty, fill: color, 'font-size': 15, 'font-weight': 650, 'text-anchor': anchor,
  }, text);

  function drawGraph(feasible, nameX, nameY, unit) {
    const min = order.minimum;
    const grid = [s('polygon', { points: polygon([[min, 0], [MAX, 0], [MAX, MAX], [0, MAX], [0, min]]),
      fill: C.violet, 'fill-opacity': 0.16 })];
    for (let n = 0; n <= MAX; n++) {
      grid.push(line(n, 0, n, MAX, n === 0 ? C.muted : C.line),
        line(0, n, MAX, n, n === 0 ? C.muted : C.line), label(gx(n), bottom + 19, n, C.ink));
      if (n > 0) grid.push(label(left - 12, gy(n) + 5, n, C.ink));
    }
    grid.push(line(min, 0, 0, min, C.violet, 2),
      label(gx(MAX) + 12, bottom + 19, 'x', C.cyan), label(left, 17, 'y', C.green));
    if (!order.paint) {
      grid.push(line(0, 2.5, 5, 0, C.cyan, 3));
      if (min === 3) grid.push(line(1, 2, 5, 0, C.green, 5));
    }
    grid.push(s('circle', { cx: gx(x), cy: gy(y), r: 8, fill: C.amber, stroke: C.bg, 'stroke-width': 2.5 }));
    graph.replaceChildren(...grid);
    graph.setAttribute('aria-label', `${nameX} across, ${nameY} up. Your amounts are ${fmt(x)} and ${fmt(y)} ${unit}. ${feasible ? 'Order met.' : 'Order unmet.'}`);
    legend.textContent = order.paint
      ? 'Gold dot: your plan. Shading: at least 4 L.'
      : `Gold dot: your mix. Shading: at least ${min} kg. The line shows exactly 5 strength units.${min === 3 ? ' Its green part meets both rules.' : ''}`;
  }

  let pointer = null;
  function moveDot(event) {
    const point = graph.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const position = point.matrixTransform(graph.getScreenCTM().inverse());
    const snap = amount => Math.round(amount / STEP) * STEP;
    setMix(snap((position.x - left) * MAX / size), snap((bottom - position.y) * MAX / size));
  }
  graph.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    graph.setPointerCapture(pointer);
    moveDot(event);
  });
  graph.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) moveDot(event);
  });
  graph.addEventListener('lostpointercapture', () => { pointer = null; });

  function draw() {
    const result = evaluate();
    const { total, strength, priceX, priceY, cost, surplus, a, b, feasible } = result;
    const { minimum, paint } = order;
    const unit = paint ? 'L' : 'kg';
    const nameX = paint ? 'First shop' : 'Blue flour';
    const nameY = paint ? 'Second shop' : 'Green flour';
    blue.sync(nameX, unit, priceX);
    green.sync(nameY, unit, priceY);
    drawGraph(feasible, nameX, nameY, unit);

    verdict.textContent = feasible ? '✓ Feasible · order met' : '✗ Infeasible · order unmet';
    verdict.style.color = feasible ? C.green : C.pink;
    rules.replaceChildren(h('div', {},
      `${a === 0 ? '✓' : '✗'} Amount: ${fmt(x)} + ${fmt(y)} = ${fmt(total)} ${unit}. `,
      a === 0 ? `At least ${minimum} ${unit}.` : `${fmt(a)} ${unit} short of ${minimum}.`));
    if (!paint) rules.append(h('div', {},
      `${b === 0 ? '✓' : '✗'} Strength: ${fmt(x)} + 2 × ${fmt(y)} = ${fmt(strength)} units. `,
      b === 0 ? 'Exactly 5.' : `${fmt(Math.abs(b))} ${b > 0 ? 'below' : 'above'} 5.`));

    fbox(bill, [
      ['Real bill', C.amber],
      `${priceX} × ${fmt(x)} + ${priceY} × ${fmt(y)}`,
      `= ${fmt(priceX * x)} + ${fmt(priceY * y)} = ${fmt(cost)} coins`,
    ]);
    const calculation = [[`Surplus s = ${fmt(surplus)} ${unit}`, C.violet],
      `a = ${minimum} − ${fmt(total)} + ${fmt(surplus)} = ${fmt(a)}`];
    if (!paint) calculation.push([`b = 5 − ${fmt(strength)} = ${b < 0 ? '−' : ''}${fmt(Math.abs(b))}`, b < 0 ? C.pink : C.ink]);
    if (b < 0) {
      calculation.push(['b must be zero or above. Reduce the strength to use this Big M calculation.', C.pink]);
    } else {
      const artificial = a + b;
      const fineAmount = artificial === 1 ? 'M' : `${fmt(artificial)}M`;
      const fineTerms = paint ? `${fmt(a)} × M` : `${fmt(a)} × M + ${fmt(b)} × M`;
      calculation.push([`Fine = ${fineTerms} = ${artificial === 0 ? '0' : fineAmount}`, C.amber],
        [`Full cost = ${fmt(cost)}${artificial === 0 ? ' coins' : ` + ${fineAmount}`}`, C.amber]);
    }
    fbox(fine, calculation);

    orderNote.textContent = minimum === 6
      ? 'At exactly 5 strength units, the bowl weighs 5 − y kg. Even with all blue flour it reaches only 5 kg. The best plan still has a = 1.'
      : 'Big M compares the artificial units first. When they tie, compare the real bills.';
    stats.textContent = trials === 0 ? 'Try a random plan, tap the graph, or use the amount controls.'
      : `${trials} random trials · ${feasibleTrials} feasible${best === Infinity ? '' : ` · cheapest feasible trial: ${fmt(best)} coins`}`;
    checkChallenge(result);
  }

  selectOrder(order);
  return () => {
    if (pointer !== null && graph.hasPointerCapture(pointer)) graph.releasePointerCapture(pointer);
    app.remove();
  };
}
