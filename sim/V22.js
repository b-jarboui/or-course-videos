// Try it: compare the starting plans from the two transportation examples.
export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, challenges } = kit;
  const cases = [
    {
      name: 'Crates', unit: 'crate', from: 'Warehouse', to: 'Shop', rows: ['A', 'B'],
      supply: [5, 7], demand: [4, 3, 5], prices: [[3, 5, 2], [4, 1, 6]],
      methods: [
        { shipments: [[4, 1, 0], [0, 2, 5]], note: 'Start at A1. Move right when a shop is full and down when a warehouse is empty. A1 → A2 → B2 → B3.' },
        { shipments: [[0, 0, 5], [4, 3, 0]], note: 'Fill the cheapest open route first. B2 at 1 coin → A3 at 2 coins → B1 at 4 coins.' },
        { shipments: [[0, 0, 5], [4, 3, 0]], note: 'Shops 2 and 3 tie with a penalty of 4. A3 can take 5 crates and B2 can take 3, so start at A3. Then only B1 and B2 are open.' },
      ],
    },
    {
      name: 'Books', unit: 'book', from: 'Classroom', to: 'Room', rows: ['1', '2'],
      supply: [2, 2], demand: [2, 2], prices: [[4, 1], [1, 4]],
      methods: [
        { shipments: [[2, 0], [0, 2]], note: 'Start at the top left. Classroom 1 and Room 1 finish together. Then fill the bottom-right route.' },
        { shipments: [[0, 2], [2, 0]], note: 'Fill both crossing routes. Each carries 2 books at 1 coin per book.' },
        { shipments: [[0, 2], [2, 0]], note: 'Every row and column has the same penalty, 4 − 1 = 3. Fill either 1-coin route first, then fill the other.' },
      ],
    },
  ];
  const methodNames = ['Northwest Corner', 'Least Cost', 'Vogel'];
  const sum = values => values.reduce((total, value) => total + value, 0);
  const emptyPlan = ({ prices }) => prices.map(row => row.map(() => 0));
  let active = 0, plan = emptyPlan(cases[0]);
  let trials = 0, feasibleTrials = 0;
  let controls = [];

  const table = h('table', { 'aria-label': 'Shipping routes', style: { width: '100%', tableLayout: 'fixed', textAlign: 'center' } });
  const caseNote = h('p', { class: 'sim-note' });
  const methodNote = h('p', { class: 'sim-note' });
  const randomNote = h('p', { class: 'sim-note' });
  const verdict = h('strong', { role: 'status', style: { fontSize: '1.2rem' } });
  const checks = h('ul', { style: { paddingInlineStart: '1.2rem', marginBlock: '.55rem .85rem' } });
  const bill = h('div');
  const challengeBox = h('div');
  const feedback = h('p', { class: 'sim-note', role: 'status' });
  const caseButtons = cases.map(({ name }, index) => btn(name, () => {
    if (index !== active) selectCase(index);
  }));
  const sim = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: plan the shipments'),
    h('p', { class: 'sub' }, 'Choose how many to send on each route. Check the limits and compare the bills.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, caseButtons),
        caseNote, table,
        h('div', { class: 'sim-row' }, btn('Random plan', randomPlan, 'go'), btn('Empty plan', () => setPlan(emptyPlan(cases[active])))),
        randomNote,
        h('p', { class: 'sim-note' }, 'Load a plan from the video.'),
        h('div', { class: 'sim-row' }, methodNames.map((name, index) => btn(name, () => loadMethod(index)))),
        methodNote),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, checks, bill),
        h('div', { class: 'sim-card' }, challengeBox,
          h('div', { class: 'sim-row' }, btn('Check my plan', checkChallenge, 'go')), feedback))));
  root.append(sim);

  const tasks = [
    {
      text: 'Crates: fill all three shops, but send too many crates from Warehouse A.',
      check: state => state.active === 0 && state.sent[0] > 5 && state.received.every((value, j) => value === cases[0].demand[j]),
      why: 'All three shops are full, but Warehouse A would need more than its 5 crates.',
      hint: 'Use the shop totals to fill each shop exactly. Then check that A sends more than 5 crates.',
    },
    {
      text: 'Crates: find a feasible plan that costs 29 coins.',
      check: state => state.active === 0 && state.feasible && state.cost === 29,
      why: 'All five limits hold. The bill is 5 × 2 + 4 × 4 + 3 × 1 = 29 coins.',
      hint: 'Try filling Shop 3 from A and Shop 2 from B. Then see which warehouse can fill Shop 1.',
    },
    {
      text: 'Books: fill both rooms for only 4 coins. Use all the books.',
      check: state => state.active === 1 && state.feasible && state.cost === 4,
      why: 'Both crossing routes carry 2 books at 1 coin each. The bill is 2 + 2 = 4 coins.',
      hint: 'Look for the two routes that cost 1 coin per book.',
    },
  ];
  const challenge = challenges(challengeBox, tasks);
  challengeBox.addEventListener('click', () => { feedback.textContent = ''; });

  function evaluate() {
    const { supply, demand, prices } = cases[active];
    const sent = plan.map(sum);
    const received = demand.map((_, j) => sum(plan.map(row => row[j])));
    const rowCosts = plan.map((row, i) => sum(row.map((value, j) => value * prices[i][j])));
    const feasible = sent.every((value, i) => value === supply[i]) && received.every((value, j) => value === demand[j]);
    return { active, sent, received, rowCosts, cost: sum(rowCosts), feasible };
  }

  function checkChallenge() {
    const task = tasks[challenge.index];
    const state = evaluate();
    feedback.textContent = task.check(state) ? '' : task.hint;
    challenge.update(state);
  }

  function loadMethod(index) {
    const { shipments, note } = cases[active].methods[index];
    setPlan(shipments.map(row => [...row]), `${methodNames[index]}. ${note}`);
  }

  function setPlan(next, note = '') {
    plan = next;
    methodNote.textContent = note;
    feedback.textContent = '';
    draw();
  }

  function randomPlan() {
    const { supply, demand } = cases[active];
    const next = emptyPlan(cases[active]);
    if (rnd(0, 1) === 0) {
      // Shuffle by drawing each shipped item from the remaining stock.
      let a = supply[0], b = supply[1];
      demand.forEach((need, j) => {
        for (let item = 0; item < need; item++) {
          if (rnd(1, a + b) <= a) {
            next[0][j]++;
            a--;
          } else {
            next[1][j]++;
            b--;
          }
        }
      });
    } else {
      next.forEach((row, i) => row.forEach((_, j) => { row[j] = rnd(0, supply[i]); }));
    }
    trials++;
    setPlan(next, '');
    if (evaluate().feasible) feasibleTrials++;
    showTrials();
  }

  function showTrials() {
    randomNote.textContent = trials ? `Random plans tried: ${trials}. Feasible: ${feasibleTrials}.` : '';
  }

  function selectCase(index) {
    active = index;
    trials = 0;
    feasibleTrials = 0;
    const { unit, from, to, rows, supply, demand, prices } = cases[active];
    caseButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === active));
      button.classList.toggle('go', i === active);
    });
    caseNote.textContent = `Send all ${sum(supply)} ${unit}s. Each ${to.toLowerCase()} must get exactly what it needs. Gold numbers show coins per ${unit}.`;
    controls = prices.map((row, i) => row.map((_, j) => h('select', {
      'aria-label': `${unit}s from ${from} ${rows[i]} to ${to} ${j + 1}`,
      style: { width: '100%', minHeight: '44px', font: 'inherit', color: C.ink, background: C.bg, border: '1px solid #536485', borderRadius: '.45rem' },
      onchange: event => {
        plan[i][j] = Number(event.target.value);
        methodNote.textContent = '';
        feedback.textContent = '';
        draw();
      },
    }, Array.from({ length: supply[i] + 1 }, (_, value) => h('option', { value }, value)))));
    table.replaceChildren(
      h('thead', {}, h('tr', {}, h('td'), demand.map((need, j) => h('th', { scope: 'col' }, `${to} ${j + 1}`, h('div', { style: { fontWeight: 400 } }, `Need ${need}`))))),
      h('tbody', {}, rows.map((row, i) => h('tr', {},
        h('th', { scope: 'row', style: { fontSize: '.875rem' } }, `${from} ${row}`, h('div', { style: { fontWeight: 400 } }, `Has ${supply[i]}`)),
        controls[i].map((control, j) => h('td', {},
          h('div', { style: { color: C.amber, fontWeight: 700 } }, prices[i][j]), control))))));
    showTrials();
    setPlan(emptyPlan(cases[active]));
  }

  function draw() {
    const { unit, from, to, rows, supply, demand, prices } = cases[active];
    const { sent, received, rowCosts, cost, feasible } = evaluate();
    const limit = (label, value, target, under) => {
      const ok = value === target;
      const difference = Math.abs(value - target);
      const detail = ok ? ' ✓' : ` (${difference} ${value < target ? under : 'too many'})`;
      return h('li', { style: { color: ok ? C.green : C.pink } }, `${label} ${value} of ${target}${detail}`);
    };
    verdict.textContent = feasible ? 'Feasible plan' : 'Plan is not feasible';
    verdict.style.color = feasible ? C.green : C.pink;
    checks.replaceChildren(
      ...sent.map((value, i) => limit(`${from} ${rows[i]} sends`, value, supply[i], 'left over')),
      ...received.map((value, j) => limit(`${to} ${j + 1} gets`, value, demand[j], 'short')));
    fbox(bill, [
      `Bill in coins (${unit}s × price)`,
      ...plan.map((row, i) => `${from} ${rows[i]}: ${row.map((value, j) => `${value} × ${prices[i][j]}`).join(' + ')} = ${rowCosts[i]}`),
      [`Total = ${rowCosts.join(' + ')} = ${cost} coins`, C.amber],
    ]);
    controls.forEach((row, i) => row.forEach((control, j) => { control.value = plan[i][j]; }));
  }

  selectCase(0);
  return () => { sim.remove(); };
}
