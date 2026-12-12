// Follow the video's two MODI pivots, then try the same six routes with new numbers.
export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, challenges } = kit;
  const sites = ['Depot A', 'Depot B', 'Shop 1', 'Shop 2', 'Shop 3'];
  const routes = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ends = routes.map((_, i) => [Math.floor(i / 3), 2 + i % 3]);
  const videoTargets = [5, 7, 4, 3, 5];
  const videoPrices = [3, 5, 2, 4, 1, 6];
  const videoCrates = [4, 1, 0, 0, 2, 5];
  let targets = [...videoTargets], prices = [...videoPrices], crates = [...videoCrates];
  let basis = [0, 1, 4, 5], lastMove = '', trials = 0;

  const sum = values => values.reduce((total, value) => total + value, 0);
  const whole = value => Number.isSafeInteger(value) && value >= 0 && value <= 999;
  const billOf = () => sum(crates.map((value, i) => value * prices[i]));
  const original = () => targets.every((value, i) => value === videoTargets[i])
    && prices.every((value, i) => value === videoPrices[i]);
  const showNumber = value => value < 0 ? `(${value})` : String(value);
  const signed = value => value > 0 ? `+${value}` : String(value);

  // In a tree there is only one path between two sites. Return its route indices.
  function path(tree, from, to, previous = -1) {
    if (from === to) return [];
    for (const route of tree) {
      const [a, b] = ends[route];
      const next = a === from ? b : b === from ? a : -1;
      if (next < 0 || next === previous) continue;
      const tail = path(tree, next, to, from);
      if (tail) return [route, ...tail];
    }
    return null;
  }

  // Start with the positive routes, then add zero-crate links that keep the graph a tree.
  function buildBasis() {
    const tree = [];
    for (const i of [...crates.keys()].sort((a, b) => Number(crates[b] > 0) - Number(crates[a] > 0))) {
      if (path(tree, ...ends[i])) {
        if (crates[i] > 0) return null;
      } else {
        tree.push(i);
      }
    }
    return tree;
  }

  function evaluate() {
    const quantitiesOK = crates.every(whole), targetsOK = targets.every(whole);
    const pricesOK = prices.every(whole);
    const totals = sites.map((_, site) => sum(crates.filter((_, i) => ends[i].includes(site))));
    const feasible = quantitiesOK && targetsOK && totals.every((value, i) => value === targets[i]);
    const bill = crates.every(Number.isSafeInteger) && pricesOK ? billOf() : null;
    if (!feasible || !pricesOK || !basis) return { totals, quantitiesOK, targetsOK, pricesOK, feasible, bill };

    const potentials = [0];
    const pending = new Set(basis);
    while (pending.size) {
      for (const route of pending) {
        const [a, b] = ends[route];
        if (potentials[a] === undefined && potentials[b] === undefined) continue;
        if (potentials[a] === undefined) potentials[a] = prices[route] - potentials[b];
        else potentials[b] = prices[route] - potentials[a];
        pending.delete(route);
      }
    }
    const reduced = ends.map(([a, b], i) => prices[i] - potentials[a] - potentials[b]);
    // First negative route and first tied leaving route in route order (Bland's rule).
    const enter = reduced.findIndex(value => value < 0);
    if (enter < 0) {
      const bound = sum(targets.map((value, i) => value * potentials[i]));
      return { totals, quantitiesOK, targetsOK, pricesOK, feasible, bill, potentials, reduced, bound };
    }
    const loop = [enter, ...path(basis, ...ends[enter])];
    const minus = loop.filter((_, i) => i % 2 === 1);
    const amount = Math.min(...minus.map(i => crates[i]));
    const leave = Math.min(...minus.filter(i => crates[i] === amount));
    return { totals, quantitiesOK, targetsOK, pricesOK, feasible, bill, potentials, reduced,
      pivot: { enter, loop, amount, leave } };
  }

  function startPlan() {
    if (!targets.every(whole) || sum(targets.slice(0, 2)) !== sum(targets.slice(2))) return;
    const remaining = [...targets];
    crates = ends.map(([a, b]) => {
      const amount = Math.min(remaining[a], remaining[b]);
      remaining[a] -= amount;
      remaining[b] -= amount;
      return amount;
    });
    basis = buildBasis();
    lastMove = '';
    syncInputs();
    draw();
  }

  function pivot() {
    const { bill, pivot: move, reduced } = evaluate();
    if (!move) return;
    const { enter, loop, amount, leave } = move;
    loop.forEach((route, i) => { crates[route] += i % 2 === 0 ? amount : -amount; });
    basis = basis.map(route => route === leave ? enter : route);
    lastMove = `${routes[enter]} entered and ${routes[leave]} left. Bill: ${bill} + ${amount} × ${showNumber(reduced[enter])} = ${billOf()} coins.`;
    syncInputs();
    draw();
  }

  function reset() {
    targets = [...videoTargets];
    prices = [...videoPrices];
    crates = [...videoCrates];
    basis = [0, 1, 4, 5];
    lastMove = '';
    syncInputs();
    draw();
  }

  function randomTrial() {
    // Split the same total twice so the random case always has balanced targets.
    const total = rnd(6, 18), a = rnd(1, total - 1), first = rnd(1, total - 2);
    const second = rnd(1, total - first - 1);
    targets = [a, total - a, first, second, total - first - second];
    prices = routes.map(() => rnd(1, 9));
    trials++;
    startPlan();
  }

  const inputStyle = {
    display: 'block', boxSizing: 'border-box', width: '100%', minWidth: '0', minHeight: '44px',
    padding: '.35rem', border: '1px solid #536485', borderRadius: '.5rem',
    background: C.bg, color: C.ink, font: 'inherit',
  };
  function field(label, value, change) {
    return h('input', { type: 'number', min: 0, max: 999, step: 1, value,
      'aria-label': label, style: inputStyle, oninput: event => {
        change(event.currentTarget.valueAsNumber);
        lastMove = '';
        draw();
      },
    });
  }

  const targetInputs = sites.map((site, i) => field(`${site} ${i < 2 ? 'supply' : 'demand'}`, targets[i],
    value => { targets[i] = value; }));
  const crateInputs = routes.map((route, i) => field(`${route} crates`, crates[i], value => {
    crates[i] = value;
    basis = buildBasis();
  }));
  const priceInputs = routes.map((route, i) => field(`${route} coins per crate`, prices[i],
    value => { prices[i] = value; }));
  function syncInputs() {
    [[targetInputs, targets], [crateInputs, crates], [priceInputs, prices]].forEach(([inputs, values]) => {
      inputs.forEach((input, i) => { input.value = Number.isNaN(values[i]) ? '' : values[i]; });
    });
  }

  const rowStyle = { display: 'grid', gridTemplateColumns: 'minmax(2.7rem, .7fr) repeat(2, minmax(0, 1fr))',
    gap: '.5rem', alignItems: 'center', marginTop: '.4rem' };
  const siteFields = h('div', { style: { display: 'grid', gap: '.5rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(5rem, 1fr))' } },
  sites.map((site, i) => h('label', {}, site, targetInputs[i])));
  const routeFields = h('div', {},
    h('div', { style: rowStyle }, h('strong', {}, 'Route'), h('strong', {}, 'Crates'), h('strong', {}, 'Coins per crate')),
    routes.map((route, i) => h('div', { style: rowStyle },
      h('strong', { style: { color: i < 3 ? C.cyan : C.violet } }, route), crateInputs[i], priceInputs[i])));
  const startBtn = btn('Build starting plan', startPlan);
  const pivotBtn = btn('Make pivot', pivot, 'go');
  const status = h('div', { style: { fontSize: '1.15rem', fontWeight: 750 } });
  const billLabel = h('div', { style: { fontSize: '1.15rem', fontWeight: 750, color: C.amber } });
  const trialNote = h('div', { class: 'sim-note' });
  const limits = h('div');
  const billBox = h('div');
  const proofBox = h('div');
  const moveNote = h('div', { class: 'sim-note', 'aria-live': 'polite' });
  const challengeRoot = h('div');
  const challengeFeedback = h('div', { class: 'sim-note', 'aria-live': 'polite' });

  const panel = h('div', { class: 'sim' },
    h('h2', {}, 'Try it – prove the lowest shipping cost'),
    h('p', { class: 'sub' }, 'Send all crates from both depots and give each shop exactly what it needs. Use MODI to improve the plan and prove the lowest bill.'),
    h('div', { class: 'sim-card', 'aria-live': 'polite' }, status, billLabel),
    h('div', { class: 'sim-grid', style: { marginTop: '1rem' } },
      h('div', { class: 'sim-card' },
        h('h3', { style: { marginTop: 0 } }, 'Supplies and demands'),
        siteFields, h('div', { class: 'sim-row' }, startBtn),
        h('h3', {}, 'Route amounts and prices'), routeFields,
        h('div', { class: 'sim-row' }, btn('Video starting plan', reset), btn('Random trial', randomTrial)),
        trialNote),
      h('div', {},
        h('div', { class: 'sim-card' },
          h('h3', { style: { marginTop: 0 } }, 'MODI check'), proofBox,
          h('div', { class: 'sim-row' }, pivotBtn), moveNote),
        h('div', { class: 'sim-card' }, challengeRoot,
          h('div', { class: 'sim-row' }, btn('Check my plan', checkChallenge)), challengeFeedback),
        h('div', { class: 'sim-card' },
          h('h3', { style: { marginTop: 0 } }, 'Limits and bill'), limits,
          h('div', { style: { marginTop: '.65rem' } }, billBox)))));
  root.append(panel);

  const tasks = [
    { text: 'From the video start, move crates to reach a feasible bill of 41 coins.',
      check: state => state.video && state.feasible && state.bill === 41,
      why: 'Yes. One crate around the A3 loop saves 8 coins.',
      hint: 'Load the video starting plan and look for a route that saves 8 coins per crate.' },
    { text: 'Reach the proven minimum of 29 coins with the video supplies, demands and prices.',
      check: state => state.video && state.bound === 29 && state.bill === 29,
      why: 'Yes. The bill matches the lower bound of 29 coins.',
      hint: 'Follow the MODI pivot prompts until the reduced costs are all zero or positive.' },
    { text: 'Keep the proven 29-coin plan. Raise the A2 price so its reduced cost is +9.',
      check: state => state.fixedPrices && state.bound === 29 && state.reduced[1] === 9 && prices[1] === 6,
      why: 'Yes. A2 carries 0 crates, so its higher price changes the reduced cost and leaves the bill at 29.',
      hint: 'Work from the proven video plan and change only the A2 price by one coin.' },
  ];
  const challenge = challenges(challengeRoot, tasks);
  const challengeState = state => ({
    ...state, video: original(),
    fixedPrices: targets.every((value, i) => value === videoTargets[i])
      && prices.every((value, i) => i === 1 || value === videoPrices[i]),
  });
  function checkChallenge() {
    const state = challengeState(evaluate());
    const task = tasks[challenge.index];
    challenge.update(state);
    challengeFeedback.textContent = task.check(state) ? 'Your current plan passes.' : task.hint;
  }
  challengeRoot.addEventListener('click', () => { challengeFeedback.textContent = ''; });

  function draw() {
    const state = evaluate();
    const { totals, quantitiesOK, targetsOK, pricesOK, feasible, bill, potentials, reduced, bound, pivot: move } = state;
    const supply = sum(targets.slice(0, 2)), demand = sum(targets.slice(2));
    const balanced = targetsOK && supply === demand;
    const failures = sites.filter((_, i) => totals[i] !== targets[i]);
    status.textContent = !targetsOK ? 'Use whole numbers from 0 to 999 for supplies and demands.'
      : !quantitiesOK ? 'Not feasible. Route amounts must be whole numbers from 0 to 999.'
      : !balanced ? `Not feasible. Total supply is ${supply} and total demand is ${demand}.`
      : feasible ? 'Feasible. Every depot and shop total matches.'
      : `Not feasible. Check ${failures.join(', ')}.`;
    status.style.color = feasible ? C.green : C.pink;
    billLabel.textContent = bill === null ? 'Enter valid amounts and prices to see the bill.' : `Shipping bill: ${bill} coins`;
    startBtn.disabled = !balanced;
    pivotBtn.disabled = !move;
    trialNote.textContent = trials ? `Random trials: ${trials}` : '';
    challengeFeedback.textContent = '';
    fbox(limits, sites.map((site, i) => {
      const values = crates.filter((_, route) => ends[route].includes(i));
      const valid = values.every(whole) && whole(targets[i]);
      const ok = valid && totals[i] === targets[i];
      return [valid ? `${site}: ${values.join(' + ')} = ${totals[i]} of ${targets[i]} ${ok ? '✓' : '✗'}`
        : `${site}: enter whole amounts from 0 to 999.`, ok ? C.green : C.pink];
    }));
    fbox(billBox, bill === null ? ['The bill adds crates × price on all six routes.'] : [
      ...routes.map((route, i) => `${route}: ${showNumber(crates[i])} × ${prices[i]} = ${crates[i] * prices[i]}`),
      [`${crates.map((value, i) => showNumber(value * prices[i])).join(' + ')} = ${bill} coins`, C.amber],
    ]);

    const steps = [];
    if (!pricesOK) steps.push('Use whole prices from 0 to 999.');
    if (!feasible) steps.push('Match the depot and shop totals before using MODI.');
    if (feasible && !basis) steps.push('Your positive routes form a loop. Build a starting plan to get a tree.');
    if (potentials) {
      steps.push(['Potentials (u for depots, v for shops)', C.cyan],
        `uA = ${potentials[0]}, uB = ${potentials[1]}`,
        `v1 = ${potentials[2]}, v2 = ${potentials[3]}, v3 = ${potentials[4]}`,
        ['Reduced cost = price − u − v', C.cyan]);
      ends.forEach(([a, b], i) => {
        const tag = basis.includes(i) ? (crates[i] === 0 ? 'basic, 0 crates' : 'basic') : 'outside tree';
        steps.push([`${routes[i]} (${tag}): ${prices[i]} − ${showNumber(potentials[a])} − ${showNumber(potentials[b])} = ${signed(reduced[i])}`,
          reduced[i] < 0 ? C.pink : C.ink]);
      });
    }
    if (move) {
      const minus = move.loop.filter((_, i) => i % 2 === 1);
      steps.push([`Pivot loop: ${move.loop.map((route, i) => `${i % 2 === 0 ? '+' : '−'}${routes[route]}`).join(' ')}`, C.amber],
        `Move min(${minus.map(route => crates[route]).join(', ')}) = ${move.amount} ${move.amount === 1 ? 'crate' : 'crates'}.`,
        move.amount ? `Bill falls by ${move.amount} × ${-reduced[move.enter]} = ${-move.amount * reduced[move.enter]} coins.`
          : 'A zero-crate pivot changes the tree and keeps the bill the same.',
        'A negative reduced cost keeps this tree from proving a lower bound.');
    }
    if (bound !== undefined) {
      const terms = targets.map((value, i) => `${value} × ${showNumber(potentials[i])}`);
      const depotBound = sum(targets.slice(0, 2).map((value, i) => value * potentials[i]));
      const shopBound = bound - depotBound;
      steps.push(['All reduced costs are zero or positive.', C.green],
        `Depots: ${terms.slice(0, 2).join(' + ')} = ${depotBound}`,
        `Shops: ${terms.slice(2).join(' + ')} = ${shopBound}`,
        `Lower bound: ${depotBound} + ${showNumber(shopBound)} = ${bound} coins`,
        [`Bill = lower bound = ${bound} coins. Lowest cost proved.`, C.green]);
    }
    fbox(proofBox, steps);
    moveNote.textContent = lastMove;
    challenge.update(challengeState(state));
  }

  draw();
  return () => { panel.remove(); };
}
