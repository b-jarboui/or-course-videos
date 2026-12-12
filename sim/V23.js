// Try it: test stepping-stone loops in the two shipping cases from V23.
export default function mount(root, kit) {
  const { h, C, btn, pill, fbox, rnd, challenges } = kit;
  const cases = [
    {
      name: 'Depots and shops', from: 'Depot', to: 'Shop', unit: 'crate',
      supply: [5, 7], demand: [4, 3, 5], prices: [3, 5, 2, 4, 1, 6],
      start: [4, 1, 0, 0, 2, 5], verticalFirst: [0, 1],
    },
    {
      name: 'Bakeries and cafés', from: 'Bakery', to: 'Café', unit: 'box',
      supply: [4, 2], demand: [3, 3], prices: [6, 2, 3, 5],
      start: [3, 1, 0, 2], verticalFirst: [2, 3],
    },
  ];
  const sum = values => values.reduce((total, value) => total + value, 0);
  const signed = value => value < 0 ? `−${-value}` : `+${value}`;
  const number = value => value < 0 ? `−${-value}` : String(value);
  let current, plan, basic, selected, amount, tested, trials, feasibleTrials;

  const table = h('table', { 'aria-label': 'Trial shipments and totals', style: {
    width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'center',
    fontSize: 'clamp(.8rem, 2.5vw, 1rem)', lineHeight: 1.25,
  } });
  const routes = h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Empty routes to test' });
  const loopBox = h('div');
  const verdict = h('div', { role: 'status', style: { fontSize: '1.1rem', fontWeight: 700 } });
  const bill = h('div', { style: { margin: '.5rem 0', color: C.amber, fontWeight: 700 } });
  const receipt = h('div');
  const progress = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const caseButtons = cases.map(item => btn(item.name, () => reset(item)));
  const decrement = btn('−1', () => changeAmount(amount - 1));
  const increment = btn('+1', () => changeAmount(amount + 1));
  const slider = h('input', {
    type: 'range', min: 0, step: 1, 'aria-label': 'Amount to move',
    style: { display: 'block', width: '100%', height: '44px', margin: 0, accentColor: C.cyan },
    oninput: event => changeAmount(Number(event.target.value)),
  });
  const moveLabel = pill('');
  const amountControls = h('div', {}, h('div', { class: 'sim-row' }, decrement, moveLabel, increment), slider);
  const apply = btn('Apply saving move', applyMove, 'go');
  const applyHint = h('div', { class: 'sim-note' });
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: lower the shipping bill'),
    h('p', { class: 'sub' }, 'Pick an empty route. Follow the loop and try moving a few boxes or crates.'),
    h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Shipping case', style: { marginBottom: '1rem' } }, caseButtons),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, table,
        h('div', { class: 'sim-note' }, 'Gold shows coins per item. A hollow zero (○ 0) marks a basic route with no shipment.'),
        routes, h('div', { style: { marginTop: '.65rem' } }, loopBox), amountControls,
        h('div', { class: 'sim-row' }, apply, btn('Random trial', randomTrial), btn('Start again', () => reset(current))),
        applyHint),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, bill, receipt, progress, stats),
        h('div', { class: 'sim-card' }, ch))));

  const challenge = challenges(ch, [
    { text: 'In Depots and shops, choose A3 and try moving 2 crates. Which route breaks its limit?',
      check: st => st.item === cases[0] && st.route === 2 && st.amount === 2 && st.preview[1] === -1,
      why: 'A2 has only 1 crate. Taking away 2 gives −1, even though all row and column totals still match.' },
    { text: 'In Depots and shops, apply saving moves until the bill is 29 coins.',
      check: st => st.item === cases[0] && st.committedBill === 29,
      why: 'You saved 8 coins on A3 and 12 on B1. A1 left the plan, and B3 stayed basic with 0 crates.' },
    { text: 'In Bakeries and cafés, get the bill to 18 coins. Then test the empty route to see if you can save more.',
      check: st => st.item === cases[1] && st.committedBill === 18 && st.route === 3,
      why: 'B2 adds 6 coins per box. It is the only empty route you can open, so 18 coins is the lowest bill.' },
  ]);
  ch.addEventListener('click', updateChallenge);

  function routeName(index) {
    const columns = current.demand.length;
    return `${index < columns ? 'A' : 'B'}${index % columns + 1}`;
  }

  function cost(shipments) {
    return sum(shipments.map((quantity, route) => quantity * current.prices[route]));
  }

  function reset(item) {
    current = item;
    plan = [...item.start];
    basic = new Set(plan.flatMap((quantity, route) => quantity > 0 ? [route] : []));
    selected = null;
    amount = trials = feasibleTrials = 0;
    tested = new Set();
    draw();
  }

  function emptyRoutes() {
    return plan.map((_, route) => route).filter(route => !basic.has(route));
  }

  function findLoop(route) {
    const columns = current.demand.length;
    const row = Math.floor(route / columns);
    const otherRow = 1 - row;
    const across = otherRow * columns + route % columns;
    // With two rows, the loop turns in the one column with two basic routes.
    const column = current.demand.findIndex((_, col) => basic.has(col) && basic.has(col + columns));
    const sameRow = row * columns + column;
    const opposite = otherRow * columns + column;
    const corners = current.verticalFirst.includes(route)
      ? [route, across, opposite, sameRow]
      : [route, sameRow, opposite, across];
    const signs = new Map(corners.map((corner, i) => [corner, i % 2 === 0 ? 1 : -1]));
    const minus = corners.filter(corner => signs.get(corner) === -1);
    return {
      corners, signs, minus,
      delta: sum(corners.map(corner => signs.get(corner) * current.prices[corner])),
      limit: Math.min(...minus.map(corner => plan[corner])),
      trialMax: Math.max(...minus.map(corner => plan[corner])) + 1,
    };
  }

  function previewPlan(loop) {
    return loop ? plan.map((quantity, route) => quantity + amount * (loop.signs.get(route) ?? 0)) : plan;
  }

  function chooseRoute(route) {
    selected = route;
    tested.add(route);
    amount = 0;
    draw();
    routes.querySelector('[aria-pressed="true"]').focus();
  }

  function changeAmount(value) {
    const loop = findLoop(selected);
    amount = Math.max(0, Math.min(loop.trialMax, value));
    draw();
  }

  function randomTrial() {
    const available = emptyRoutes();
    selected = available[rnd(0, available.length - 1)];
    tested.add(selected);
    const loop = findLoop(selected);
    amount = rnd(1, loop.trialMax);
    trials++;
    if (amount <= loop.limit) feasibleTrials++;
    draw();
  }

  function applyMove() {
    const loop = findLoop(selected);
    if (loop.delta >= 0 || amount !== loop.limit) return;
    plan = previewPlan(loop);
    // On a tie, drop the first route in table order. This keeps B3 basic in the depot case.
    const leaving = Math.min(...loop.minus.filter(route => plan[route] === 0));
    basic.delete(leaving);
    basic.add(selected);
    selected = null;
    amount = 0;
    tested = new Set();
    draw();
    routes.querySelector('button').focus();
  }

  function drawTable(preview, loop) {
    const { from, to, supply, demand, prices } = current;
    const columns = demand.length;
    const rowShipments = supply.map((_, row) => preview.slice(row * columns, (row + 1) * columns));
    const heading = (label, scope) => h('th', { scope, style: { padding: '.45rem .1rem' } }, label);
    const total = (value, target, ok) => h('td', { style: { color: ok ? C.green : C.pink } }, `${number(value)} / ${target}`);
    const routeCell = (quantity, route) => {
      const sign = loop?.signs.get(route);
      const marker = basic.has(route) && plan[route] === 0 && quantity === 0 ? '○ ' : '';
      const edge = sign === 1 ? C.green : sign === -1 ? C.amber : C.line;
      return h('td', { style: {
        border: `1px solid ${edge}`, background: C.bg, padding: '.35rem .1rem',
      } },
      h('div', { style: { color: edge === C.line ? C.ink : edge, fontWeight: 700 } }, `${routeName(route)}${sign ? ` ${signed(sign).slice(0, 1)}` : ''}`),
      h('div', { style: { fontSize: '1.25rem', fontWeight: 750, color: quantity < 0 ? C.pink : C.cyan } }, `${marker}${number(quantity)}`),
      h('div', { style: { color: C.amber, fontSize: '.75rem' } }, `${prices[route]} coins`));
    };
    table.replaceChildren(
      h('thead', {}, h('tr', {}, heading('', 'col'), demand.map((_, i) => heading(`${to} ${i + 1}`, 'col')), heading('Sent / stock', 'col'))),
      h('tbody', {}, rowShipments.map((row, i) => h('tr', {},
        heading(`${from} ${i === 0 ? 'A' : 'B'}`, 'row'),
        row.map((quantity, col) => routeCell(quantity, i * columns + col)), total(sum(row), supply[i], sum(row) <= supply[i])))),
      h('tfoot', {}, h('tr', {}, heading('Got / need', 'row'), demand.map((target, col) => {
        const got = preview[col] + preview[col + columns];
        return total(got, target, got === target);
      }), h('td'))));
  }

  function drawReceipt(preview, loop, feasible) {
    const { from, demand, prices } = current;
    const columns = demand.length;
    const committedBill = cost(plan);
    const previewBill = cost(preview);
    const rows = [preview.slice(0, columns), preview.slice(columns)];
    const subtotals = rows.map((row, i) => sum(row.map((quantity, col) => quantity * prices[i * columns + col])));
    const lines = rows.map((row, i) => {
      const terms = row.map((quantity, col) => {
        const value = quantity < 0 ? `(${number(quantity)})` : quantity;
        return `${value} × ${prices[i * columns + col]}`;
      });
      return `${from} ${i === 0 ? 'A' : 'B'}: ${terms.join(' + ')} = ${number(subtotals[i])}`;
    });
    lines.push([`Total: ${number(subtotals[0])} ${signed(subtotals[1]).slice(0, 1)} ${Math.abs(subtotals[1])} = ${number(previewBill)} coins`, C.amber]);
    if (loop && amount > 0) {
      lines.push(`By the loop: ${committedBill} + (${amount} × ${number(loop.delta)}) = ${number(previewBill)}`);
    }
    bill.textContent = !feasible ? `Trial calculation: ${number(previewBill)} coins · invalid plan`
      : `${amount ? 'Trial bill' : 'Current bill'}: ${previewBill} coins`;
    fbox(receipt, lines);
  }

  function updateChallenge() {
    const loop = selected === null ? null : findLoop(selected);
    challenge.update({ item: current, route: selected, amount, preview: previewPlan(loop), committedBill: cost(plan) });
  }

  function draw() {
    const available = emptyRoutes();
    const loop = selected === null ? null : findLoop(selected);
    const preview = previewPlan(loop);
    const broken = preview.flatMap((quantity, route) => quantity < 0
      ? [`${routeName(route)} has ${number(quantity)} ${current.unit === 'box' ? 'boxes' : 'crates'}.`] : []);
    const feasible = broken.length === 0;
    const optimal = available.every(route => findLoop(route).delta >= 0);
    const units = current.unit === 'box' ? 'boxes' : 'crates';

    caseButtons.forEach((button, i) => {
      button.classList.toggle('go', cases[i] === current);
      button.setAttribute('aria-pressed', cases[i] === current);
    });
    routes.replaceChildren(...available.map(route => {
      const button = btn(`Test ${routeName(route)}`, () => chooseRoute(route), route === selected ? 'go' : '');
      button.setAttribute('aria-pressed', route === selected);
      return button;
    }));
    drawTable(preview, loop);
    verdict.style.color = feasible ? C.green : C.pink;
    verdict.textContent = feasible ? 'Feasible. All totals match.' : `Not feasible. ${broken.join(' ')} Shipments must be zero or more.`;
    drawReceipt(preview, loop, feasible);

    amountControls.hidden = !loop;
    apply.disabled = !loop || loop.delta >= 0 || amount !== loop.limit;
    if (loop) {
      const path = loop.corners.map(route => `${loop.signs.get(route) > 0 ? '+' : '−'}${routeName(route)}`);
      const terms = loop.corners.map(route => signed(loop.signs.get(route) * current.prices[route]));
      fbox(loopBox, [
        [path.concat(routeName(selected)).join(' → '), C.cyan],
        [`Loop cost: ${terms.join(' ')} = ${signed(loop.delta)} coins per ${current.unit}`, C.amber],
        `Move limit: min(${loop.minus.map(route => plan[route]).join(', ')}) = ${loop.limit}`,
      ]);
      slider.max = loop.trialMax;
      slider.value = amount;
      decrement.disabled = amount === 0;
      increment.disabled = amount === loop.trialMax;
      moveLabel.textContent = `Move ${amount} ${amount === 1 ? current.unit : units}`;
      applyHint.textContent = loop.delta > 0 ? `This loop adds ${loop.delta} coins per ${current.unit}.`
        : loop.delta === 0 ? 'This loop leaves the bill unchanged.'
        : `This loop saves ${-loop.delta} coins per ${current.unit}. Try the move limit to apply it.`;
    } else {
      fbox(loopBox, ['Choose an empty route to see its loop.']);
      applyHint.textContent = '';
    }
    progress.textContent = optimal && available.every(route => tested.has(route))
      ? `Lowest bill: ${cost(plan)} coins. Loop costs per ${current.unit}: ${available.map(route => `${routeName(route)} ${signed(findLoop(route).delta)}`).join(', ')}.`
      : `Saved on the current plan: ${cost(current.start) - cost(plan)} coins. Empty routes tested: ${tested.size} / ${available.length}.`;
    stats.textContent = trials ? `Random trials: ${trials} · feasible: ${feasibleTrials}` : 'Try a random route and move size.';
    updateChallenge();
  }

  reset(cases[0]);
  root.append(app);
  return () => {
    ch.removeEventListener('click', updateChallenge);
    app.remove();
  };
}
