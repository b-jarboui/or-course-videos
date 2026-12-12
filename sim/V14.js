// Try it: explore the flour and bag orders from the two-phase simplex lesson.
const ORDERS = [
  { label: 'Mill · 3 kg', min: 3, exact: 5 },
  { label: 'Mill · 5 kg', min: 5, exact: 5 },
  { label: 'Mill · 6 kg', min: 6, exact: 5 },
  { label: 'Mill · copy of score rule', min: 3, exact: 5, copy: true },
  { label: 'Shop · 5 bags', min: 5, exact: 8, shop: true },
];

export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  let order = ORDERS[0], x = 0, y = 0, guide = -1, repriced = false;
  let trials = 0, allowed = 0;

  const row = (...children) => h('div', { class: 'sim-row' }, children);
  const note = () => h('div', { class: 'sim-note' });
  const orderNote = note(), stats = note(), guideNote = note();
  const outcome = h('div', { role: 'status', style: { fontWeight: 700, fontSize: '1.15rem' } });
  const math = h('div'), phaseMath = h('div'), challengeBox = h('div');
  const feedback = h('div', { class: 'sim-note', role: 'status' });
  const graph = s('svg', { viewBox: '0 0 360 315', role: 'img', style: { cursor: 'crosshair', touchAction: 'pan-y' } });
  const legend = note();
  const extra = h('input', {
    type: 'range', min: 0, style: { width: '100%', height: '44px', accentColor: C.amber },
    oninput: () => {
      const value = +extra.value;
      x = 2 * order.min - order.exact + 2 * value;
      y = order.exact - order.min - value;
      draw();
    },
  });
  const extraText = h('span');
  const extraControl = h('label', {}, extraText, extra);
  const priceA = () => order.shop ? 4 : 3;
  const priceB = () => order.shop ? 3 : 2;
  const first = () => [2 * order.min - order.exact, order.exact - order.min];
  const stepSize = () => order.shop ? 1 : 0.5;
  const names = () => order.shop ? ['Small bags', 'Large bags'] : ['Blue flour', 'Gold flour'];
  const unit = () => order.shop ? 'bags' : 'kg';
  const secondUnit = () => order.shop ? 'items' : 'score units';

  function evaluate() {
    const total = x + y, exact = x + 2 * y;
    return {
      total, exact,
      gap: Math.max(0, order.min - total),
      short: order.exact - exact,
      cost: priceA() * x + priceB() * y,
      feasible: total >= order.min && exact === order.exact,
    };
  }

  function setMix(a, b) {
    x = a;
    y = b;
    guide = -1;
    repriced = false;
    draw();
  }

  function amountControl(index, color) {
    const input = h('input', {
      type: 'range', min: 0, style: { width: '100%', height: '44px', accentColor: color },
      oninput: () => index === 0 ? setMix(+input.value, y) : setMix(x, +input.value),
    });
    const label = h('span', { style: { fontWeight: 700, color } });
    const change = direction => {
      const value = Math.max(0, Math.min(order.exact, (index === 0 ? x : y) + direction * stepSize()));
      if (index === 0) setMix(value, y);
      else setMix(x, value);
    };
    const down = btn('−', () => change(-1));
    const up = btn('+', () => change(1));
    return {
      element: h('div', {}, row(down, label, up), input),
      sync(value) {
        const name = names()[index];
        label.textContent = `${name}: ${fmt(value)}${order.shop ? '' : ' kg'}`;
        input.setAttribute('aria-label', name);
        input.max = order.exact;
        input.step = stepSize();
        input.value = value;
        down.setAttribute('aria-label', `Use less ${name.toLowerCase()}`);
        up.setAttribute('aria-label', `Use more ${name.toLowerCase()}`);
        down.disabled = value === 0;
        up.disabled = value === order.exact;
      },
    };
  }

  const aControl = amountControl(0, C.cyan), bControl = amountControl(1, C.amber);
  const orderButtons = ORDERS.map(option => btn(option.label, () => {
    if (order === option) return;
    order = option;
    trials = allowed = 0;
    setMix(0, 0);
  }, 'ghost'));

  function randomMix() {
    const step = stepSize(), last = order.exact / step;
    y = rnd(0, last) * step;
    // Sample the exact line on half the draws so learners also encounter allowed mixes.
    const onLine = order.exact - 2 * y;
    x = rnd(0, 1) && onLine >= 0 ? onLine : rnd(0, last) * step;
    trials++;
    if (evaluate().feasible) allowed++;
    setMix(x, y);
  }

  function walk() {
    feedback.textContent = '';
    if (guide < 0) {
      x = y = 0;
      guide = 0;
    } else if (order.min > order.exact) {
      x = order.exact;
      guide = 1;
    } else if (guide === 0) {
      const tie = order.min === order.exact;
      x = tie ? order.exact : 0;
      y = tie ? 0 : order.exact / 2;
      guide = 1;
    } else if (guide === 1 && order.min < order.exact) {
      [x, y] = first();
      guide = 2;
    } else if ((order.copy && guide === 2) || (order.min === order.exact && guide === 1)) {
      guide = 3;
    } else {
      repriced = true;
    }
    draw();
  }

  const walkButton = btn('Start Phase One', walk, 'go');

  function drawGuide(ev) {
    let action = '', message = '';
    if (guide < 0) {
      action = 'Start Phase One';
      message = 'Start from empty and follow the pivots from the video.';
    } else if (guide === 0) {
      if (order.min >= order.exact) {
        action = 'Pivot in blue flour';
        message = `Blue flour closes each gap by 1 per kg. The ratios are ${order.min} ÷ 1 = ${order.min} and ${order.exact} ÷ 1 = ${order.exact} kg.`
          + (order.min === order.exact ? ' Both gaps close together. Let blue replace b.' : ' The score gap closes first.');
      } else {
        const amount = fmt(order.exact / 2);
        action = `Pivot in ${names()[1].toLowerCase()}`;
        message = `The ratios are ${order.min} ÷ 1 = ${order.min} and ${order.exact} ÷ 2 = ${amount}. Stop at ${amount}, when the exact gap closes.`
          + (order.copy ? ' The copied score gap also closes.' : '');
      }
    } else if (order.min > order.exact) {
      message = 'Phase One stops at 1. Each kilogram adds at least one score unit, so a score of 5 allows at most 5 kg. This order needs 6 kg.';
    } else if (order.min === order.exact && guide === 1) {
      action = 'Pivot out a';
      message = 'The total is zero and a is still basic. The row gives y + s = 0 when the artificials are zero. Pivot on the 1 in front of y. The mix stays put.';
    } else if (guide === 1) {
      action = `Pivot in ${names()[0].toLowerCase()}`;
      message = `Add ${fmt(2 * ev.gap)} to the first amount and remove ${fmt(ev.gap)} from the second. The exact total stays at ${order.exact} and the minimum gap closes.`;
    } else if (order.copy && guide === 2) {
      action = 'Remove the copied row';
      message = 'The total is zero and c is still basic. Subtract the original score row from the copy. Only c − b = 0 remains, so remove the copy.';
    } else if (!repriced) {
      action = 'Restore prices for Phase Two';
      message = 'Both rules pass and all artificials have left the basis. Bring back the real prices.';
    } else {
      message = `Phase Two keeps both rules satisfied. Try adding ${order.shop ? 'bags' : 'weight'} and watch what happens to the cost.`;
      if (order.min === order.exact) message = 'Phase Two has just one allowed mix. It costs 15 coins.';
    }
    walkButton.hidden = !action;
    walkButton.textContent = action;
    guideNote.textContent = message;

    extraControl.hidden = !repriced || order.min === order.exact;
    phaseMath.hidden = !repriced;
    if (repriced) {
      const above = ev.total - order.min;
      const [a, b] = first(), base = priceA() * a + priceB() * b;
      const rate = 2 * priceA() - priceB();
      extra.max = order.exact - order.min;
      extra.step = stepSize();
      extra.value = above;
      extraText.textContent = `Extra ${unit()} (s): ${fmt(above)}`;
      fbox(phaseMath, [
        `${names()[0]} = ${a} + 2 × ${fmt(above)} = ${fmt(x)}`,
        `${names()[1]} = ${b} − ${fmt(above)} = ${fmt(y)}`,
        ...(order.min === order.exact ? [] : [`Each extra ${order.shop ? 'bag' : 'kg'} adds 2 × ${priceA()} − ${priceB()} = ${rate} coins.`]),
        [`Cost = ${base} + ${rate} × ${fmt(above)} = ${fmt(ev.cost)} coins`, C.amber],
        `Cheapest at s = 0: ${base} coins`,
      ]);
    }
  }

  const challengesList = [
    { text: 'For the 3 kg mill order, hit score 5 and fall exactly 0.5 kg short.',
      check: st => st.order === ORDERS[0] && st.gap === 0.5 && st.short === 0,
      why: 'Yes. With 0 kg blue and 2.5 kg gold, the score is 5 and the weight is 2.5 kg.' },
    { text: 'For the 5 kg mill order, follow Phase One and remove the artificial variable that is still basic at zero.',
      check: st => st.order === ORDERS[1] && st.guide === 3,
      why: 'Right. Gold replaces a at zero. The mix stays at 5 kg blue and 0 kg gold.' },
    { text: 'Fill the shop order for exactly 17 coins. Both order rules must pass.',
      check: st => st.order.shop && st.feasible && st.cost === 17,
      why: 'Yes. Two small and three large bags hold 8 items in 5 bags. The cost is 8 + 9 = 17 coins.' },
  ];
  const challenge = challenges(challengeBox, challengesList);
  const checkButton = btn('Check my answer', () => {
    const state = { ...evaluate(), order, guide };
    const task = challengesList[challenge.index];
    const correct = task.check(state);
    feedback.textContent = correct ? '' : 'Try again. Check the order, the rule results, and what the challenge asks for.';
    challenge.update(state);
  });
  challengeBox.addEventListener('click', () => { feedback.textContent = ''; });

  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: find a mix, then cut its cost'),
    h('p', { class: 'sub' }, 'Pick an order and change the amounts. Phase One tries to close the gaps. Phase Two looks for the cheapest allowed mix.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          row(...orderButtons), orderNote, aControl.element, bControl.element,
          row(btn('Random trial', randomMix), btn('Start again', () => {
            trials = allowed = 0;
            setMix(0, 0);
          })), stats),
        h('div', { class: 'sim-card' }, outcome, math),
        h('div', { class: 'sim-card' }, graph, legend)),
      h('div', {},
        h('div', { class: 'sim-card' }, h('strong', {}, 'Follow the simplex steps'),
          guideNote, row(walkButton), extraControl, phaseMath),
        h('div', { class: 'sim-card' }, challengeBox, row(checkButton), feedback))));
  root.append(app);

  const px = value => 40 + 300 * value / order.exact;
  const py = value => 273 - 244 * value / order.exact;
  const line = (a, b, c, d, stroke, width = 1) => s('line', {
    x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke, 'stroke-width': width,
  });

  graph.addEventListener('click', event => {
    const matrix = graph.getScreenCTM();
    if (!matrix) return;
    const point = graph.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const pos = point.matrixTransform(matrix.inverse());
    const snap = value => Math.max(0, Math.min(order.exact, Math.round(value / stepSize()) * stepSize()));
    setMix(snap((pos.x - 40) * order.exact / 300), snap((273 - pos.y) * order.exact / 244));
  });

  function drawGraph(feasible) {
    const max = order.exact, border = Math.min(order.min, max);
    const label = (tx, ty, value, fill = '#b2bdd9', anchor = 'middle') => s('text', {
      x: tx, y: ty, fill, 'text-anchor': anchor, 'font-size': 14,
    }, value);
    const nodes = [];
    for (let i = 0; i <= max; i++) {
      nodes.push(line(i, 0, i, max, C.line), line(0, i, max, i, C.line),
        label(px(i), 292, i), label(30, py(i) + 5, i, '#b2bdd9', 'end'));
    }
    nodes.push(line(0, 0, max, 0, C.muted, 2), line(0, 0, 0, max, C.muted, 2),
      line(order.min - border, border, border, order.min - border, C.pink, 3),
      line(0, max / 2, max, 0, C.green, 2));
    if (order.min < max) nodes.push(line(...first(), max, 0, C.green, 6));
    if (order.min === max) nodes.push(s('circle', { cx: px(max), cy: py(0), r: 6, fill: C.green }));
    nodes.push(label(40, 17, names()[1], C.amber, 'start'), label(340, 311, names()[0], C.cyan, 'end'),
      s('circle', { cx: px(x), cy: py(y), r: 8, fill: feasible ? C.green : C.ink, stroke: C.bg, 'stroke-width': 2 }));
    graph.setAttribute('aria-label', `${names()[0]} across, ${names()[1]} up. Current point: (${fmt(x)}, ${fmt(y)}).`);
    graph.replaceChildren(...nodes);
  }

  function draw() {
    const ev = evaluate();
    aControl.sync(x);
    bControl.sync(y);
    orderButtons.forEach((button, index) => {
      const active = order === ORDERS[index];
      button.className = 'sim-btn ' + (active ? 'go' : 'ghost');
      button.setAttribute('aria-pressed', active);
    });
    orderNote.textContent = `Order: at least ${order.min} ${unit()} and exactly ${order.exact} ${secondUnit()}.`
      + (order.copy ? ' The score rule appears twice.' : '');
    stats.textContent = trials ? `Random trials: ${trials} · allowed: ${allowed}` : '';
    feedback.textContent = '';
    outcome.textContent = ev.feasible ? '✓ Feasible mix' : '✗ Infeasible mix';
    outcome.style.color = ev.feasible ? C.green : C.pink;

    const a = fmt(x), b = fmt(y);
    const minimum = ev.gap ? `short by ${fmt(ev.gap)} ${unit()}` : 'passes';
    const exact = ev.short > 0 ? `short by ${fmt(ev.short)}`
      : ev.short < 0 ? `over by ${fmt(-ev.short)}` : 'passes';
    const hasCopy = order.copy && guide < 3;
    const total = ev.gap + ev.short * (hasCopy ? 2 : 1);
    const gaps = `${fmt(ev.gap)} + ${fmt(ev.short)}${hasCopy ? ` + ${fmt(ev.short)}` : ''}`;
    const phaseOne = ev.short < 0
      ? 'Phase One: the exact rule is over its target. An artificial amount cannot be negative.'
      : `Phase One total: ${gaps} = ${fmt(total)}`;
    fbox(math, [
      [`${order.shop ? 'Bags' : 'Weight'}: ${a} + ${b} = ${fmt(ev.total)} ${unit()} · ${minimum}`, ev.gap ? C.pink : C.green],
      [`${order.shop ? 'Items' : 'Score'}: ${a} + 2 × ${b} = ${fmt(ev.exact)} · ${exact}`, ev.short ? C.pink : C.green],
      [`Cost: ${priceA()} × ${a} + ${priceB()} × ${b} = ${fmt(priceA() * x)} + ${fmt(priceB() * y)} = ${fmt(ev.cost)} coins`, C.amber],
      ...(repriced ? [] : [[phaseOne, C.violet]]),
    ]);
    legend.textContent = 'Pink line: minimum boundary. Green line: exact rule. '
      + (order.min < order.exact ? 'Thick green: allowed mixes. '
        : order.min === order.exact ? 'Green endpoint: the only allowed mix. ' : 'No point on the green line meets the minimum. ')
      + 'Tap the graph to try a mix.';
    drawGraph(ev.feasible);
    drawGuide(ev);
  }

  draw();
  return () => { app.remove(); };
}
