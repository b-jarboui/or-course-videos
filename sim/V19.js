// Try it: change a bakery margin, then test a new tray or a calendar.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const bakery = {
    products: ['Standard trays', 'Rich trays', 'New trays'],
    limits: ['Standard dough', 'Rich dough', 'Mixer'],
    caps: [4, 3, 5], margins: [3, 2], original: [4, 1, 0], shadow: [1, 0, 2],
  };
  const shop = {
    products: ['Posters', 'Cards', 'Calendars'],
    limits: ['Poster resources', 'Card resources', 'Printing machine'],
    caps: [2, 2, 3], margins: [5, 3], original: [2, 1, 0], shadow: [2, 0, 3],
  };
  const modes = [
    { label: 'Bakery margin', data: bakery, variable: 0, start: 3, max: 6, marginLabel: 'Standard tray margin' },
    { label: 'New bakery tray', data: bakery, variable: 2, start: 4, max: 6, marginLabel: 'New tray margin' },
    { label: 'Print shop calendar', data: shop, variable: 2, start: 6, max: 8, marginLabel: 'Calendar margin' },
  ];
  const colors = [C.cyan, C.amber, C.green];
  const total = values => values.reduce((sum, value) => sum + value, 0);
  const signed = value => value > 0 ? `+${fmt(value)}` : fmt(value);
  let modeIndex = 0;
  let plan = [...bakery.original], margin = modes[0].start;
  let trials = 0, feasibleTrials = 0;

  const modeButtons = modes.map(({ label }, index) => btn(label, () => selectMode(index)));
  const controls = h('div');
  const status = h('div', { 'aria-live': 'polite', style: { fontWeight: 750, fontSize: '1.15rem' } });
  const profitBox = h('div', { style: { marginTop: '.65rem' } });
  const lessonBox = h('div', { style: { marginTop: '.65rem' } });
  const stats = h('div', { class: 'sim-note' });
  const graph = s('svg', { viewBox: '0 0 320 295', role: 'img', 'aria-label': 'Bakery plans and the profit line through (4, 1)' });
  const graphCard = h('div', { class: 'sim-card' }, graph,
    h('div', { class: 'sim-note' }, 'Blue area = feasible plans. Dashed gold line = plans that earn the same as (4, 1). The dot shows your plan.'));
  const challengePanel = h('div');
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it — bakery margins and new products'),
    h('p', { class: 'sub' }, 'Change one margin at a time. Test a plan to see which limits it meets and how many coins it earns.'),
    h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Choose an exercise', style: { marginBottom: '1rem' } }, modeButtons),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, controls, stats),
      h('div', {},
        h('div', { class: 'sim-card' }, status, profitBox, lessonBox),
        graphCard,
        h('div', { class: 'sim-card' }, challengePanel))));
  root.append(app);

  const chal = challenges(challengePanel, [
    { text: 'In Bakery margin, make (3, 2) tie with (4, 1) and (2, 3). What standard margin makes this happen?',
      check: st => st.mode === 0 && st.margin === 2 && st.plan[0] === 3 && st.plan[1] === 2,
      why: 'Yes. Both trays earn 2 coins each. All plans that fill the mixer earn 5 × 2 = 10 coins.' },
    { text: 'In New bakery tray, set the new tray margin to 4. Swap one standard tray for one new tray and keep one rich tray.',
      check: st => st.mode === 1 && st.margin === 4 && st.feasible && st.plan[0] === 3 && st.plan[1] === 1 && st.plan[2] === 1,
      why: 'Yes. All limits hold. The swap earns 9 + 2 + 4 = 15 coins, one more than the original plan.' },
    { text: 'In Print shop calendar, set the calendar margin to 6. Swap one poster for one calendar and keep one card.',
      check: st => st.mode === 2 && st.margin === 6 && st.feasible && st.plan[0] === 1 && st.plan[1] === 1 && st.plan[2] === 1,
      why: 'Yes. All limits hold. The swap earns 5 + 3 + 6 = 14 coins, one more than the original plan.' },
  ]);

  function slider(label, color, max, step, get, set) {
    const value = pill(fmt(get()), color);
    const input = h('input', {
      type: 'range', min: 0, max, step, value: get(), 'aria-label': label,
      style: { display: 'block', width: '100%', margin: 0, height: '44px', accentColor: color, cursor: 'pointer' },
      oninput: e => { set(Number(e.target.value)); draw(); },
    });
    const el = h('label', { style: { display: 'block', marginBottom: '.35rem' } },
      h('span', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '.5rem', fontWeight: 650 } }, label, value), input);
    return { el, sync() { input.value = get(); value.textContent = fmt(get()); } };
  }

  let sliders;
  function setPlan(next) {
    plan = [...next];
    draw();
  }

  function selectMode(index) {
    if (index === modeIndex && sliders) return;
    modeIndex = index;
    const { data, start, max, marginLabel, variable } = modes[index];
    const adding = variable === 2;
    plan = [...data.original];
    margin = start;
    trials = feasibleTrials = 0;
    modeButtons.forEach((button, i) => {
      button.classList.toggle('go', i === index);
      button.setAttribute('aria-pressed', String(i === index));
    });
    const range = data.caps[2] + 1;
    sliders = [slider(`${marginLabel} (coins)`, colors[variable], max, 0.5, () => margin, v => { margin = v; })];
    data.products.slice(0, adding ? 3 : 2).forEach((name, i) => {
      sliders.push(slider(name, colors[i], range, 1, () => plan[i], v => { plan[i] = v; }));
    });
    const summary = adding
      ? `${data.products[0]} earn ${data.margins[0]} coins each. ${data.products[1]} earn ${data.margins[1]} each. The new product uses one unit of each resource.`
      : 'Rich trays earn 2 coins each. Change the standard tray margin and compare the plans along the full mixer edge.';
    controls.replaceChildren(h('p', { class: 'sub', style: { marginBottom: '.8rem' } }, summary),
      ...sliders.map(control => control.el),
      h('div', { class: 'sim-row' },
        btn('Original plan', () => setPlan(data.original)),
        ...(adding
          ? [btn('Swap one', () => setPlan([data.original[0] - 1, data.original[1], 1]))]
          : [btn('Try (3, 2)', () => setPlan([3, 2, 0])), btn('Try (2, 3)', () => setPlan([2, 3, 0]))]),
        btn('Random plan', () => {
          plan = [rnd(0, data.caps[0] + 1), rnd(0, data.caps[1] + 1), adding ? rnd(0, Math.min(...data.caps)) : 0];
          trials++;
          if (evaluate().feasible) feasibleTrials++;
          draw();
        }, 'go')));
    graphCard.hidden = adding;
    draw();
  }

  function evaluate() {
    const { data, variable } = modes[modeIndex];
    const [x, y, z] = plan;
    const amounts = [[x, z], [y, z], [x, y, z]];
    const checks = data.caps.map((cap, i) => {
      const parts = variable === 2 ? amounts[i] : amounts[i].slice(0, -1);
      const used = total(parts);
      return { cap, parts, used, ok: used <= cap, name: data.limits[i] };
    });
    const margins = [...data.margins, 0];
    margins[variable] = margin;
    const earnings = plan.slice(0, variable === 2 ? 3 : 2).map((qty, i) => qty * margins[i]);
    return { checks, margins, earnings, profit: total(earnings), feasible: checks.every(check => check.ok) };
  }

  function drawGraph(feasible) {
    const px = x => 34 + 44 * x;
    const py = y => 245 - 35 * y;
    const line = (x1, y1, x2, y2, stroke, width, dash) => s('line', {
      x1: px(x1), y1: py(y1), x2: px(x2), y2: py(y2), stroke, 'stroke-width': width, 'stroke-dasharray': dash,
    });
    const label = (x, y, text, fill = C.ink) => s('text', {
      x, y, fill, 'font-size': 13, 'font-family': 'Segoe UI, Arial, sans-serif', 'text-anchor': 'middle',
    }, text);
    const marks = [];
    for (let i = 0; i <= 6; i++) {
      marks.push(line(i, 0, i, 6, C.line, 1), line(0, i, 6, i, C.line, 1), label(px(i), 264, i));
      if (i > 0) marks.push(label(21, py(i) + 4, i));
    }
    const polygon = [[0, 0], [4, 0], [4, 1], [2, 3], [0, 3]];
    const left = margin === 0 ? 0 : Math.max(0, 4 - 10 / margin);
    const right = margin === 0 ? 6 : Math.min(6, 4 + 2 / margin);
    const lineY = x => 1 + (4 - x) * margin / 2;
    graph.replaceChildren(...marks,
      s('polygon', { points: polygon.map(([x, y]) => `${px(x)},${py(y)}`).join(' '), fill: C.cyan, 'fill-opacity': .2, stroke: C.cyan }),
      line(0, 0, 6, 0, C.muted, 2), line(0, 0, 0, 6, C.muted, 2),
      line(left, lineY(left), right, lineY(right), C.amber, 2.5, '7 5'),
      ...[[2, 3], [4, 1]].map(([x, y]) => s('circle', { cx: px(x), cy: py(y), r: 5, fill: C.card, stroke: C.amber, 'stroke-width': 2 })),
      s('circle', { cx: px(plan[0]), cy: py(plan[1]), r: 7, fill: feasible ? C.ink : C.pink, stroke: C.bg, 'stroke-width': 2 }),
      label(70, 20, 'Rich trays', C.amber), label(165, 285, 'Standard trays', C.cyan));
  }

  function draw() {
    const { data, variable } = modes[modeIndex];
    const { checks, margins, earnings, profit, feasible } = evaluate();
    const broken = checks.filter(check => !check.ok).map(check => check.name);
    status.style.color = feasible ? C.green : C.pink;
    status.textContent = feasible ? `Feasible plan · ${fmt(profit)} coins` : `Not feasible · ${broken.join(', ')} over the limit`;
    fbox(profitBox, [
      [`Profit = ${earnings.map((_, i) => `${plan[i]} × ${fmt(margins[i])}`).join(' + ')}`, C.amber],
      [`= ${earnings.map(fmt).join(' + ')} = ${fmt(profit)} coins${feasible ? '' : ' on paper'}`, C.amber],
      ...checks.map(({ name, parts, used, cap, ok }) => [
        `${ok ? '✓' : '✗'} ${name}: ${parts.length > 1 ? `${parts.join(' + ')} = ` : ''}${used} ${ok ? '≤' : '>'} ${cap}`,
        ok ? C.green : C.pink,
      ]),
    ]);

    if (variable === 0) {
      const first = 4 * margin + 2, second = 2 * margin + 6;
      const best = margin > 2 ? 'Best plan is (4, 1).'
        : margin === 2 ? 'Every plan from (2, 3) to (4, 1) ties for best.'
          : margin === 0 ? 'Any feasible plan with 3 rich trays is best.' : 'Best plan is (2, 3).';
      fbox(lessonBox, [
        [`(4, 1) earns 4 × ${fmt(margin)} + 2 = ${fmt(first)}`, C.amber],
        [`(2, 3) earns 2 × ${fmt(margin)} + 6 = ${fmt(second)}`, C.amber],
        best,
        'Safe range for (4, 1): 2 coins or more.',
        'From 3 coins, the margin can fall by 1 coin or rise by any amount.',
      ]);
      drawGraph(feasible);
    } else {
      const charge = total(data.shadow);
      const reduced = margin - charge;
      const baseline = total(data.original.slice(0, 2).map((qty, i) => qty * data.margins[i]));
      const decision = reduced > 0 ? 'Adding the product can improve profit.'
        : reduced === 0 ? 'One swap keeps the same profit.' : 'Adding the product cannot improve the original best profit.';
      fbox(lessonBox, [
        `Shadow prices: ${data.limits.map((name, i) => `${name} ${data.shadow[i]}`).join(', ')}`,
        `Resource charge = ${data.shadow.join(' + ')} = ${charge} coins`,
        [`Reduced cost = ${fmt(margin)} − ${charge} = ${signed(reduced)} coins`, C.amber],
        decision,
        `Original best profit: ${baseline} coins`,
        ...(feasible ? [`Change from original = ${fmt(profit)} − ${baseline} = ${signed(profit - baseline)} coins`] : []),
      ]);
    }
    stats.textContent = trials ? `Random plans · ${trials} tried, ${feasibleTrials} feasible.` : '';
    sliders.forEach(control => control.sync());
    chal.update({ mode: modeIndex, margin, plan, feasible });
  }

  selectMode(0);
  return () => app.remove();
}
