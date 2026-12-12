// Try it: prove a plan is best with a matching bid.
export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, fmt, challenges } = kit;
  const bakery = {
    name: 'Bakery',
    intro: 'Standard trays earn 3 coins each. Rich trays earn 2. Each tray uses its own stock and one mixer slot.',
    products: [
      { name: 'Standard trays', unit: 'Standard tray', letter: 'x', profit: 3, color: C.cyan },
      { name: 'Rich trays', unit: 'Rich tray', letter: 'y', profit: 2, color: C.pink },
    ],
    resources: [
      { name: 'Standard stock', letter: 'u', limit: 4, uses: [1, 0], color: C.cyan },
      { name: 'Rich stock', letter: 'v', limit: 3, uses: [0, 1], color: C.pink },
      { name: 'Mixer slots', letter: 'w', limit: 5, uses: [1, 1], color: C.violet },
    ],
    plans: [[2, 2], [4, 1], [3, 2], [4, 0]],
    bids: [[1, 0, 2], [2, 1, 1]],
  };
  const unlimited = {
    name: 'Bakery with one limit',
    intro: 'Standard stock and mixer slots never run out. Only rich stock is limited. Try more standard trays and see what happens to profit.',
    products: [{ ...bakery.products[0], max: 100 }, bakery.products[1]],
    resources: [bakery.resources[1]],
    plans: [[5, 0], [6, 0], [100, 0]],
    bids: [[0]],
    unbounded: true,
  };
  const printShop = {
    name: 'Print shop',
    intro: 'Each poster earns 2 coins and uses one sheet of paper and one printer slot.',
    products: [{ name: 'Posters', unit: 'Poster', letter: 'p', profit: 2, color: C.cyan }],
    resources: [
      { name: 'Paper', limit: 3, uses: [1], color: C.cyan },
      { name: 'Printer slots', limit: 4, uses: [1], color: C.violet },
    ],
    plans: [[3]],
    bids: [[2, 0], [0, 2]],
  };
  const cases = [bakery, printShop, unlimited];
  const MIN = -1, MAX = 6;
  const signed = value => value < 0 ? `−${fmt(-value)}` : fmt(value);
  const term = value => value < 0 ? `(${signed(value)})` : fmt(value);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const tuple = values => values.length === 1 ? fmt(values[0]) : `(${values.map(fmt).join(', ')})`;
  const equation = (factors, values) => {
    const parts = factors.map((factor, i) => factor * values[i]);
    const products = factors.map((factor, i) => `${factor} × ${term(values[i])}`).join(' + ');
    const total = `${signed(sum(parts))} coins`;
    return parts.length === 1 ? `${products} = ${total}` : `${products} = ${parts.map(term).join(' + ')} = ${total}`;
  };

  let shop, plan, bid, planControls, bidControls;
  let planTrials, allowedTrials, bidTrials, feasibleTrials;
  const caseIntro = h('p', { class: 'sub' });
  const planInputs = h('div');
  const bidInputs = h('div');
  const planPresets = h('div', { class: 'sim-row' });
  const bidPresets = h('div', { class: 'sim-row' });
  const planResult = h('div');
  const bidResult = h('div');
  const planBox = h('div');
  const bidBox = h('div');
  const totals = h('div');
  const gapSummary = h('p', { 'aria-live': 'polite', style: { fontWeight: 700, margin: '.55rem 0 0' } });
  const randomStats = h('div', { class: 'sim-note' });
  const challengeBox = h('div');
  const headingStyle = { fontSize: '1.15rem', margin: '0 0 .6rem' };
  const caseSelect = h('select', {
    'aria-label': 'Shop', class: 'sim-btn',
    onchange: event => openCase(cases[Number(event.target.value)]),
  }, cases.map((item, i) => h('option', { value: i }, item.name)));

  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: prove the plan is best'),
    h('p', { class: 'sub' }, 'Change the plan and the buyer’s prices. Can you make an allowed plan earn exactly what a feasible bid pays?'),
    h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } },
      caseSelect, btn('Reset this case', () => openCase(shop))),
    caseIntro,
    h('div', { class: 'sim-grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))', marginBottom: '1rem' } },
      h('section', { class: 'sim-card' },
        h('h3', { style: headingStyle }, 'Production plan'),
        planInputs, planPresets,
        h('div', { class: 'sim-row' }, btn('Random plan', () => randomTrial('plan'), 'go')),
        planResult, planBox),
      h('section', { class: 'sim-card', style: { marginTop: 0 } },
        h('h3', { style: headingStyle }, 'Buyer’s bid'),
        bidInputs, bidPresets,
        h('div', { class: 'sim-row' }, btn('Random bid', () => randomTrial('bid'), 'go')),
        bidResult, bidBox)),
    h('section', { class: 'sim-card' },
      h('h3', { style: headingStyle }, 'Compare profit and bid'), totals, gapSummary, randomStats),
    h('section', { class: 'sim-card' }, challengeBox));
  root.append(app);

  const challenge = challenges(challengeBox, [
    {
      text: 'In the bakery, find an allowed plan and a feasible bid with a zero gap.',
      check: state => shop === bakery && state.match,
      why: 'Yes! Four standard trays and one rich tray earn 14 coins. The prices (1, 0, 2) give a 14-coin ceiling, so this plan is best.',
    },
    {
      text: 'Keep the bakery’s 14-coin plan. Set rich stock to 1 coin. Can you adjust the other prices to get a 2-coin gap with a feasible bid?',
      check: state => shop === bakery && state.validPair && state.profit === 14 && state.gap === 2
        && bid[1] === 1,
      why: 'Yes! The two unused rich-stock units cost one coin each. The tray charges still cover their earnings, and the full bid rises to 16 coins.',
    },
    {
      text: 'Switch to the print shop. Find a feasible bid that puts the ceiling at 8 coins when the shop makes three posters.',
      check: state => shop === printShop && state.validPair && plan[0] === 3 && state.bidTotal === 8,
      why: 'Yes! An 8-coin bid leaves a 2-coin gap. The video’s bid of 2 coins per sheet and 0 per printer slot gives a 6-coin ceiling and proves the plan is best.',
    },
  ]);
  // The shared challenge widget checks the active challenge when given the current state.
  challengeBox.addEventListener('click', event => {
    if (event.composedPath().some(node => node.classList?.contains('sim-ch-nav'))) challenge.update(evaluate());
  });

  function makeControl(item, values, index, label) {
    const max = item.max ?? MAX;
    const name = item.letter ? `${item.name} (${item.letter})` : item.name;
    const accessibleName = `${name}, ${label}`;
    const value = h('strong', { style: { color: item.color, fontVariantNumeric: 'tabular-nums' } });
    const update = next => {
      values[index] = Math.max(MIN, Math.min(max, next));
      draw();
    };
    const stepButton = (text, amount, action) => {
      const button = btn(text, () => update(values[index] + amount));
      button.setAttribute('aria-label', `${action} ${accessibleName} by one`);
      return button;
    };
    const minus = stepButton('−1', -1, 'Decrease');
    const plus = stepButton('+1', 1, 'Increase');
    const slider = h('input', {
      type: 'range', min: MIN, max, step: 0.5, 'aria-label': accessibleName,
      style: { width: '100%', margin: 0, height: '44px', accentColor: item.color },
      oninput: event => update(Number(event.target.value)),
    });
    return {
      row: h('div', { style: { marginBottom: '.45rem' } },
        h('div', { style: { display: 'flex', gap: '.5rem', justifyContent: 'space-between' } },
          h('span', {}, name), value),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: '.55rem' } },
          minus, slider, plus)),
      sync() {
        value.textContent = `${signed(values[index])} ${values[index] === 1 ? label.replace('coins', 'coin') : label}`;
        slider.value = values[index];
        minus.disabled = values[index] <= MIN;
        plus.disabled = values[index] >= max;
      },
    };
  }

  function setValues(target, values) {
    target.splice(0, target.length, ...values);
    draw();
  }

  function openCase(nextShop) {
    shop = nextShop;
    plan = [...shop.plans[0]];
    bid = [...shop.bids[0]];
    planTrials = allowedTrials = bidTrials = feasibleTrials = 0;
    caseIntro.textContent = shop.intro;
    planControls = shop.products.map((item, i) => makeControl(item, plan, i, 'per day'));
    bidControls = shop.resources.map((item, i) => makeControl(item, bid, i, 'coins each'));
    planInputs.replaceChildren(...planControls.map(item => item.row));
    bidInputs.replaceChildren(...bidControls.map(item => item.row));
    planPresets.replaceChildren(...shop.plans.map(values => btn(`Plan ${tuple(values)}`, () => setValues(plan, values))));
    bidPresets.replaceChildren(...shop.bids.map(values => btn(`Bid ${tuple(values)}`, () => setValues(bid, values))));
    draw();
  }

  function evaluate() {
    const used = shop.resources.map(resource => sum(resource.uses.map((units, i) => units * plan[i])));
    const charges = shop.products.map((_, i) => sum(shop.resources.map((resource, j) => resource.uses[i] * bid[j])));
    const planOK = plan.every(amount => amount >= 0) && used.every((amount, i) => amount <= shop.resources[i].limit);
    const bidOK = bid.every(price => price >= 0) && charges.every((charge, i) => charge >= shop.products[i].profit);
    const profit = sum(shop.products.map((product, i) => product.profit * plan[i]));
    const bidTotal = sum(shop.resources.map((resource, i) => resource.limit * bid[i]));
    const gap = bidTotal - profit;
    const validPair = planOK && bidOK;
    return { used, charges, planOK, bidOK, profit, bidTotal, gap, validPair, match: validPair && gap === 0 };
  }

  function randomTrial(kind) {
    if (kind === 'plan') {
      const values = shop.products.map(item => rnd(0, 2 * (item.max ?? MAX)) / 2);
      plan.splice(0, plan.length, ...values);
      planTrials++;
      allowedTrials += Number(evaluate().planOK);
    } else {
      const values = shop.resources.map(() => rnd(0, 6) / 2);
      bid.splice(0, bid.length, ...values);
      bidTrials++;
      feasibleTrials += Number(evaluate().bidOK);
    }
    draw();
  }

  const rule = (ok, text) => [`${ok ? '✓' : '✗'} ${text}`, ok ? C.green : C.pink];
  const verdict = (el, ok, pass, fail) => {
    el.textContent = ok ? pass : fail;
    Object.assign(el.style, { color: ok ? C.green : C.pink, fontWeight: 700, margin: '.75rem 0 .4rem' });
  };

  function draw() {
    const state = evaluate();
    [...planControls, ...bidControls].forEach(control => control.sync());
    verdict(planResult, state.planOK, 'Allowed plan', 'Plan breaks a limit');
    verdict(bidResult, state.bidOK, 'Feasible bid', 'Bid breaks a rule');
    fbox(planBox, [
      ...shop.resources.map((resource, i) => {
        const used = state.used[i];
        const ok = used <= resource.limit;
        const quantities = plan.filter((_, j) => resource.uses[j]);
        const usage = quantities.length > 1 ? `${quantities.map(term).join(' + ')} = ` : '';
        const slack = state.planOK ? ` (${fmt(resource.limit - used)} unused)` : '';
        return rule(ok, `${resource.name}: ${usage}${signed(used)} ${ok ? '≤' : '>'} ${resource.limit}${slack}`);
      }),
      ...shop.products.map((product, i) => rule(plan[i] >= 0,
        `${product.name}: ${signed(plan[i])} ${plan[i] >= 0 ? '≥' : '<'} 0`)),
    ]);
    fbox(bidBox, [
      ...shop.products.map((product, i) => {
        const prices = bid.filter((_, j) => shop.resources[j].uses[i]);
        const charge = state.charges[i];
        const ok = charge >= product.profit;
        const addition = prices.length > 1 ? `${prices.map(term).join(' + ')} = ` : '';
        return rule(ok, `${product.unit} charge: ${addition}${signed(charge)} ${ok ? '≥' : '<'} ${product.profit}`);
      }),
      ...shop.resources.map((resource, i) => rule(bid[i] >= 0,
        `${resource.name} price: ${signed(bid[i])} ${bid[i] >= 0 ? '≥' : '<'} 0`)),
    ]);
    fbox(totals, [
      [`Profit = ${equation(shop.products.map(product => product.profit), plan)}`, C.amber],
      [`Full bid = ${equation(shop.resources.map(resource => resource.limit), bid)}`, C.cyan],
      [`Gap = ${signed(state.bidTotal)} − ${term(state.profit)} = ${signed(state.gap)} coins`, state.match ? C.green : C.ink],
    ]);

    gapSummary.style.color = state.match ? C.green : C.ink;
    if (shop.unbounded) {
      gapSummary.textContent = 'No bid can cover a standard tray: it uses no limited resource. Every extra standard tray adds 3 coins, so profit has no ceiling.';
    } else if (state.match) {
      gapSummary.textContent = 'Proof! The allowed plan reaches the bid’s ceiling, so the plan is best.';
    } else if (state.validPair) {
      const unusedCost = sum(shop.resources.map((resource, i) => (resource.limit - state.used[i]) * bid[i]));
      const extraCharge = sum(shop.products.map((product, i) => plan[i] * (state.charges[i] - product.profit)));
      gapSummary.textContent = `The bid sets a ${fmt(state.bidTotal)}-coin ceiling. The gap comes from ${fmt(unusedCost)} coins for unused resources and ${fmt(extraCharge)} coins in charges above what the products earn. Try to reach the ceiling.`;
    } else {
      gapSummary.textContent = 'To use the gap as a test, make the plan allowed and the bid feasible.';
    }
    randomStats.textContent = planTrials || bidTrials
      ? `Random trials · Plans allowed: ${allowedTrials} of ${planTrials} · Bids feasible: ${feasibleTrials} of ${bidTrials}`
      : '';
    challenge.update(state);
  }

  openCase(bakery);
  return () => app.remove();
}
