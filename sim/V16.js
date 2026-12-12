export default function mount(root, kit) {
  const { h, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const cases = [
    { name: 'Bakery', first: 'Standard trays', second: 'Rich trays', firstStock: 'Standard stock',
      secondStock: 'Rich stock', slots: 'Mixer slots', limits: [4, 3, 5], earnings: [3, 2] },
    { name: 'Printing shop', first: 'Posters', second: 'Cards', firstStock: 'Poster stock',
      secondStock: 'Card stock', slots: 'Printer slots', limits: [2, 4, 3], earnings: [4, 2] },
  ];
  const start = [1, 1, 1, 1, 1];
  const min = -1, max = 6, step = 0.5;
  let selected = 0, values = [...start], trials = 0, validPairs = 0;

  const number = value => value < 0 ? `−${fmt(-value)}` : fmt(value);
  const term = value => value < 0 ? `(${number(value)})` : number(value);
  const heading = label => h('h3', { style: { margin: '0 0 .35rem', fontSize: '1.15rem' } }, label);
  const note = label => h('div', { class: 'sim-note' }, label);
  const priceStatus = h('div', { role: 'status', style: { fontWeight: 750, margin: '.8rem 0 .45rem' } });
  const planStatus = h('div', { role: 'status', style: { fontWeight: 750, margin: '.8rem 0 .45rem' } });
  const planBox = h('div'), offerBox = h('div'), stats = note(''), comparison = note('');
  const challengeRoot = h('div');

  function setValue(index, value) {
    values[index] = Math.max(min, Math.min(max, value));
    draw();
  }

  function control(index, letter, color, unit) {
    const title = h('span', { style: { color, fontWeight: 700 } });
    const value = pill('', color);
    const less = btn('−', () => setValue(index, values[index] - step));
    const more = btn('+', () => setValue(index, values[index] + step));
    const slider = h('input', {
      type: 'range', min, max, step,
      style: { flex: '1 1 7rem', minWidth: 0, height: '44px', margin: 0, accentColor: color },
      oninput: event => setValue(index, Number(event.target.value)),
    });
    for (const button of [less, more]) {
      button.style.minWidth = '44px';
      button.style.fontSize = '1.25rem';
    }
    const row = h('div', { style: { marginTop: '.75rem' } },
      h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '.4rem' } }, title, value),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '.45rem', marginTop: '.2rem' } }, less, slider, more));
    return {
      row,
      sync(name) {
        title.textContent = `${name} (${letter})`;
        value.textContent = number(values[index]);
        slider.value = values[index];
        slider.setAttribute('aria-label', `${name} (${letter}), ${unit}`);
        less.setAttribute('aria-label', `Lower ${letter} by ${step}`);
        more.setAttribute('aria-label', `Raise ${letter} by ${step}`);
      },
    };
  }

  const controls = [
    control(0, 'x', C.cyan, 'items'), control(1, 'y', C.amber, 'items'),
    control(2, 'u', C.cyan, 'coins per unit'), control(3, 'v', C.amber, 'coins per unit'),
    control(4, 'w', C.violet, 'coins per slot'),
  ];

  function reset() {
    values = [...start];
    trials = 0;
    validPairs = 0;
    draw();
  }

  const caseButtons = cases.map(({ name }, index) => btn(name, () => {
    if (selected === index) return;
    selected = index;
    reset();
  }));

  function meter(label, color) {
    const caption = h('div', { style: { fontWeight: 700 } });
    const fill = h('div', { style: { background: color, height: '100%', borderRadius: '999px' } });
    const track = h('div', { 'aria-hidden': 'true', style: {
      height: '.65rem', background: C.bg, border: `1px solid ${C.line}`, borderRadius: '999px',
    } }, fill);
    return {
      row: h('div', { style: { marginTop: '.55rem' } }, caption, track),
      sync(amount, scale, valid) {
        caption.textContent = `${label} · ${number(amount)} coins${valid ? '' : ' (invalid)'}`;
        fill.style.width = `${Math.max(0, amount) / scale * 100}%`;
        fill.style.opacity = valid ? '1' : '.45';
      },
    };
  }

  const earned = meter('Plan earnings', C.cyan), paid = meter('Offer cost', C.violet);
  const sim = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: price the resources'),
    h('p', { class: 'sub' }, 'Make a production plan, then price the stock and slots. Can a valid offer cost exactly what an allowed plan earns?'),
    h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Choose a case', style: { marginBottom: '1rem' } }, caseButtons),
    h('div', { class: 'sim-grid', style: { marginBottom: '1rem' } },
      h('section', { class: 'sim-card' }, heading('Production plan (primal)'),
        note('Choose item amounts to earn as much as possible.'), controls[0].row, controls[1].row, planStatus, planBox),
      h('section', { class: 'sim-card' }, heading('Buyer’s offer (dual)'),
        note('Set prices in coins per unit. The buyer pays for all available stock and slots.'),
        controls[2].row, controls[3].row, controls[4].row, priceStatus, offerBox)),
    h('section', { class: 'sim-card' }, heading('Compare the two totals'), earned.row, paid.row, comparison,
      h('div', { class: 'sim-row' }, btn('Random trial', randomTrial, 'go'), btn('Reset values', reset)), stats),
    h('section', { class: 'sim-card' }, challengeRoot));
  root.append(sim);

  const practice = challenges(challengeRoot, [
    { text: 'In the bakery, set prices of zero or more that cover a standard tray but fall short for a rich tray.',
      check: ({ standard, rich, nonnegative }) => selected === 0 && nonnegative && standard && !rich,
      why: 'The standard tray is covered, but v + w is less than 2. A valid offer must cover both trays.' },
    { text: 'In the bakery, find an allowed plan and a valid offer that meet at 14 coins.',
      check: ({ planOk, offerOk, income, cost }) => selected === 0 && planOk && offerOk && income === 14 && cost === 14,
      why: 'Strong duality! The plan earns 14 and the offer costs 14. Both are best possible.' },
    { text: 'Switch to the printing shop. Find an allowed plan and a valid offer that meet at 10 coins.',
      check: ({ planOk, offerOk, income, cost }) => selected === 1 && planOk && offerOk && income === 10 && cost === 10,
      why: 'Strong duality again! The plan earns 10 and the offer costs 10. Both are best possible.' },
  ]);

  function evaluate() {
    const [x, y, u, v, w] = values;
    const [a, b, slots] = cases[selected].limits;
    const [p, q] = cases[selected].earnings;
    const standard = u + w >= p, rich = v + w >= q;
    const nonnegative = u >= 0 && v >= 0 && w >= 0;
    return {
      standard, rich, nonnegative,
      planOk: x >= 0 && y >= 0 && x <= a && y <= b && x + y <= slots,
      offerOk: standard && rich && nonnegative,
      income: p * x + q * y,
      cost: a * u + b * v + slots * w,
    };
  }

  function randomTrial() {
    values = start.map(() => rnd(0, 8) / 2);
    const { planOk, offerOk } = evaluate();
    trials++;
    if (planOk && offerOk) validPairs++;
    draw();
  }

  const check = (label, ok, expression) => [`${ok ? '✓' : '✗'} ${label}: ${expression}`, ok ? C.green : C.pink];
  const nonnegativeCheck = (letter, value) => check(`${letter} ≥ 0`, value >= 0, `${number(value)} ${value >= 0 ? '≥' : '<'} 0`);
  function totalLines(label, equation, rates, amounts, total) {
    const products = rates.map((rate, index) => rate * amounts[index]);
    return [
      [label, C.amber], [equation, C.amber],
      [rates.map((rate, index) => `${rate} × ${term(amounts[index])}`).join(' + '), C.amber],
      [`= ${products.map((value, index) => index === 0 ? number(value) : term(value)).join(' + ')} = ${number(total)} coins`, C.amber],
    ];
  }

  function draw() {
    const { first, second, firstStock, secondStock, slots, limits, earnings } = cases[selected];
    const [x, y, u, v, w] = values;
    const [a, b, capacity] = limits, [p, q] = earnings;
    const result = evaluate();
    const { planOk, offerOk, income, cost, standard, rich } = result;
    caseButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selected));
      button.classList.toggle('go', index === selected);
    });
    [first, second, `${firstStock} price`, `${secondStock} price`, `${slots.slice(0, -1)} price`].forEach((name, index) => controls[index].sync(name));

    planStatus.textContent = planOk ? '✓ Allowed plan' : '✗ Plan breaks a limit';
    planStatus.style.color = planOk ? C.green : C.pink;
    priceStatus.textContent = offerOk ? '✓ Valid offer' : '✗ Offer breaks a rule';
    priceStatus.style.color = offerOk ? C.green : C.pink;

    fbox(planBox, [
      ...totalLines('Plan earnings', `${p}x + ${q}y`, earnings, [x, y], income),
      check(firstStock, x <= a, `${number(x)} ${x <= a ? '≤' : '>'} ${a}`),
      check(secondStock, y <= b, `${number(y)} ${y <= b ? '≤' : '>'} ${b}`),
      check(slots, x + y <= capacity, `${number(x)} + ${term(y)} = ${number(x + y)} ${x + y <= capacity ? '≤' : '>'} ${capacity}`),
      nonnegativeCheck('x', x), nonnegativeCheck('y', y),
    ]);
    fbox(offerBox, [
      ...totalLines('Offer cost', `${a}u + ${b}v + ${capacity}w`, limits, [u, v, w], cost),
      check(`${first} need u + w ≥ ${p}`, standard, `${number(u)} + ${term(w)} = ${number(u + w)} ${standard ? '≥' : '<'} ${p}`),
      check(`${second} need v + w ≥ ${q}`, rich, `${number(v)} + ${term(w)} = ${number(v + w)} ${rich ? '≥' : '<'} ${q}`),
      nonnegativeCheck('u', u), nonnegativeCheck('v', v), nonnegativeCheck('w', w),
    ]);

    const scale = Math.max(1, income, cost);
    earned.sync(income, scale, planOk);
    paid.sync(cost, scale, offerOk);
    comparison.textContent = !planOk || !offerOk ? 'For a fair comparison, use an allowed plan and a valid offer.'
      : cost === income ? 'Strong duality. The totals match, so both are best possible.'
      : `Weak duality. The valid offer costs ${fmt(cost - income)} coins more than the allowed plan earns.`;
    stats.textContent = `Random trials: ${trials} · Both sides valid: ${validPairs}`;
    practice.update(result);
  }

  draw();
  return () => sim.remove();
}
