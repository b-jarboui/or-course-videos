export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, challenges } = kit;
  const firstPlan = [[4, 1, 0], [0, 2, 5]];
  const secondPlan = [[0, 0, 5], [4, 3, 0]];
  const fruit = {
    unit: 'crates', rows: ['Depot A', 'Depot B'], columns: ['Shop 1', 'Shop 2', 'Shop 3'],
    supply: [5, 7], demand: [4, 3, 5], prices: [[3, 5, 2], [4, 1, 6]], plan: firstPlan,
  };
  const cases = [
    fruit,
    { ...fruit, supply: [6, 7] },
    { ...fruit, demand: [4, 3, 6] },
    {
      unit: 'meals', rows: ['Kitchen 1', 'Kitchen 2'], columns: ['Classroom 1', 'Classroom 2'],
      supply: [2, 3], demand: [1, 4], prices: [[2, 4], [5, 1]], plan: [[1, 1], [0, 3]],
    },
  ];
  const caseNames = ['Fruit depots', 'One extra crate', 'One missing crate', 'School meals'];
  const copy = rows => rows.map(row => [...row]);
  const sum = numbers => numbers.reduce((total, number) => total + number, 0);
  let caseIndex, example, supply, demand, amounts, prices, dummy, trials, feasibleTrials, tableTotals;

  const scenario = h('select', {
    'aria-label': 'Video case', onchange: e => loadCase(Number(e.target.value)),
  }, caseNames.map((name, i) => h('option', { value: i }, name)));
  const table = h('table', { 'aria-label': 'Transportation table' });
  const legend = h('p', { class: 'sim-note' });
  const targets = h('div', { class: 'v21-targets' });
  const balance = h('div', { class: 'sim-note' });
  const verdict = h('div', { role: 'status', style: { fontSize: '1.25rem', fontWeight: 750 } });
  const checks = h('ul', { class: 'v21-checks' });
  const costBox = h('div');
  const stats = h('p', { class: 'sim-note' });
  const challengeBox = h('div');
  const randomButton = btn('Random trial', randomTrial, 'go');
  const otherPlan = btn('Load plan 2', () => {
    amounts = copy(secondPlan);
    if (dummy === 'shop') amounts.forEach(row => row.push(0));
    if (dummy === 'depot') amounts.push([0, 0, 0]);
    drawTable();
    render();
  });
  const panel = h('div', { class: 'sim v21-transport' },
    h('style', {}, `
      .v21-transport table { width: 100%; table-layout: fixed; border-spacing: .2rem; }
      .v21-transport th { overflow-wrap: anywhere; font-size: .875rem; line-height: 1.15; }
      .v21-transport td, .v21-transport th[scope="row"] { padding: .12rem; border-radius: .35rem; background: #18213a; }
      .v21-transport .v21-dummy { background: #292347; color: ${C.violet}; }
      .v21-transport :is(input, select) { box-sizing: border-box; font: inherit; color: ${C.ink};
        background: ${C.bg}; border: 1px solid #637498; border-radius: .35rem; min-height: 44px; }
      .v21-transport input { width: 100%; min-width: 0; margin: .08rem 0; padding: .15rem .05rem;
        text-align: center; appearance: textfield; }
      .v21-transport input::-webkit-inner-spin-button,
      .v21-transport input::-webkit-outer-spin-button { appearance: none; margin: 0; }
      .v21-transport input.v21-price { color: ${C.amber}; }
      .v21-transport :is(input, select):focus-visible { outline: 2px solid ${C.cyan}; outline-offset: 1px; }
      .v21-transport input[aria-invalid="true"] { border-color: ${C.pink}; }
      .v21-transport select { max-width: 100%; padding: .25rem .45rem; }
      .v21-transport .v21-targets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .8rem; }
      .v21-transport .v21-targets label { display: grid; grid-template-columns: minmax(0, 1fr) minmax(2.6rem, 3.6rem);
        align-items: center; gap: .2rem; margin-block: .15rem; }
      .v21-transport .v21-total { display: block; font-size: .8125rem; margin-block: .3rem; }
      .v21-transport .v21-checks { padding-inline-start: 1.2rem; margin-block: .55rem; }
    `),
    h('h2', {}, 'Try it: build a transportation table'),
    h('p', { class: 'sub' }, 'Choose a case from the video. Change the amounts and see if every row and column matches. Can you lower the cost?'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('label', {}, 'Video case ', scenario),
          legend, table, verdict,
          h('div', { class: 'sim-row' }, randomButton, otherPlan,
            btn('Reset case', () => loadCase(caseIndex))),
          stats),
        h('div', { class: 'sim-card' }, targets, balance)),
      h('div', {},
        h('div', { class: 'sim-card' }, h('strong', {}, 'Row and column checks'), checks, costBox),
        h('div', { class: 'sim-card' }, challengeBox))));
  root.append(panel);

  const challenge = challenges(challengeBox, [
    {
      text: 'Use Fruit depots. With the video supplies, demands and prices, make a feasible plan for 29 coins.',
      check: state => state.original && caseIndex === 0 && state.cost === 29,
      why: 'Yes! A sends 5 to Shop 3. B sends 4 to Shop 1 and 3 to Shop 2. The cost is 10 + 16 + 3 = 29 coins.',
    },
    {
      text: 'Use One extra crate. Keep the real deliveries and prices from plan 1. Where can Depot A put its extra crate?',
      check: state => state.original && caseIndex === 1 && state.first && amounts[0][3] === 1 && state.cost === 51,
      why: 'Yes! A stores 1 crate in the dummy shop. Storage adds 2 coins, so the plan costs 49 + 2 = 51 coins.',
    },
    {
      text: 'Use One missing crate. Keep the real deliveries and prices from plan 1. Show the missing crate in the table.',
      check: state => state.original && caseIndex === 2 && state.first && amounts[2][2] === 1 && state.cost === 58,
      why: 'Yes! The dummy depot records 1 missing crate at Shop 3. The penalty brings the cost to 49 + 9 = 58 coins.',
    },
  ]);

  function numberInput(label, value, max, set, className) {
    return h('input', {
      type: 'number', inputmode: 'numeric', min: 0, max, step: 1, value: value ?? '',
      class: className, 'aria-label': label, 'aria-invalid': String(value === null),
      oninput: e => {
        const input = e.target;
        const number = input.valueAsNumber;
        const valid = Number.isInteger(number) && number >= 0 && number <= max;
        input.setAttribute('aria-invalid', String(!valid));
        set(valid ? number : null);
        render();
      },
    });
  }

  function loadCase(index) {
    caseIndex = index;
    example = cases[index];
    supply = [...example.supply];
    demand = [...example.demand];
    amounts = copy(example.plan);
    prices = copy(example.prices);
    dummy = '';
    trials = 0;
    feasibleTrials = 0;
    otherPlan.hidden = index !== 0;
    legend.textContent = `Top box: ${example.unit} sent. Gold box: coins per ${example.unit === 'crates' ? 'crate' : 'meal'}. Totals show assigned / required.`;
    drawTargets();
    updateDummy();
    drawTable();
    render();
  }

  function changeTarget(values, index, value) {
    values[index] = value;
    if (updateDummy()) drawTable();
  }

  function drawTargets() {
    const group = (title, names, values) => h('div', {},
      h('strong', {}, title),
      names.map((name, i) => h('label', {}, name,
        numberInput(`${name} ${title.toLowerCase()}`, values[i], 99, value => changeTarget(values, i, value)))));
    targets.replaceChildren(group('Supply', example.rows, supply), group('Demand', example.columns, demand));
  }

  function updateDummy() {
    if ([...supply, ...demand].includes(null)) return false;
    const difference = sum(supply) - sum(demand);
    const next = difference > 0 ? 'shop' : difference < 0 ? 'depot' : '';
    if (next === dummy) return false;

    for (const matrix of [amounts, prices]) {
      if (dummy === 'shop') matrix.forEach(row => row.pop());
      if (dummy === 'depot') matrix.pop();
    }
    if (next === 'shop') {
      amounts.forEach(row => row.push(0));
      prices.forEach(row => row.push(2));
    }
    if (next === 'depot') {
      amounts.push(example.columns.map(() => 0));
      prices.push(example.columns.map(() => 9));
    }
    dummy = next;
    return true;
  }

  function rowNames() {
    return dummy === 'depot' ? [...example.rows, 'Dummy depot'] : example.rows;
  }

  function columnNames() {
    return dummy === 'shop' ? [...example.columns, 'Dummy shop'] : example.columns;
  }

  function drawTable() {
    const rows = rowNames();
    const columns = columnNames();
    tableTotals = [];
    const totalLabel = () => {
      const label = h('span', { class: 'v21-total' });
      tableTotals.push(label);
      return label;
    };
    const heading = h('tr', {}, h('th', { scope: 'col' }, 'From'),
      columns.map((name, j) => h('th', {
        scope: 'col', class: j >= example.columns.length ? 'v21-dummy' : '',
      }, name)));
    const body = rows.map((from, i) => {
      const rowClass = i >= example.rows.length ? 'v21-dummy' : '';
      return h('tr', {}, h('th', { scope: 'row', class: rowClass }, from, totalLabel()),
        columns.map((to, j) => {
          const route = `${from} to ${to}`;
          return h('td', { class: j >= example.columns.length ? 'v21-dummy' : rowClass },
            numberInput(`${route}, ${example.unit}`, amounts[i][j], 297, value => { amounts[i][j] = value; }),
            numberInput(`${route}, price per unit`, prices[i][j], 99, value => { prices[i][j] = value; }, 'v21-price'));
        }));
    });
    const footer = h('tr', {}, h('th', { scope: 'row' }, 'Demand'),
      columns.map(() => h('td', { style: { textAlign: 'center' } }, totalLabel())));
    table.replaceChildren(h('thead', {}, heading), h('tbody', {}, body), h('tfoot', {}, footer));
  }

  function limits() {
    const gap = sum(supply) - sum(demand);
    return {
      gap,
      rowTargets: dummy === 'depot' ? [...supply, -gap] : supply,
      columnTargets: dummy === 'shop' ? [...demand, gap] : demand,
    };
  }

  function checkTotals(rowTargets, columnTargets) {
    const check = (name, values, target, short, excess) => {
      if (values.includes(null)) return { ok: false, summary: `? / ${target}`, line: `${name}: enter every amount.` };
      const total = sum(values);
      const difference = total - target;
      const detail = difference < 0 ? short : excess;
      return {
        ok: difference === 0,
        summary: `${total} / ${target}`,
        line: `${name}: ${values.join(' + ')} = ${total} of ${target}`
          + (difference === 0 ? ' ✓' : ` · ${Math.abs(difference)} ${detail}`),
      };
    };
    return [
      ...rowNames().map((name, i) => check(name, amounts[i], rowTargets[i], 'left to assign', 'over supply')),
      ...columnNames().map((name, j) => check(name, amounts.map(row => row[j]), columnTargets[j], 'short', 'over demand')),
    ];
  }

  function randomTrial() {
    const { rowTargets, columnTargets } = limits();
    const left = [...columnTargets];
    const last = columnTargets.length - 1;
    amounts = rowTargets.map(supplyLeft => {
      const row = [];
      for (let j = 0; j < last; j++) {
        const count = rnd(Math.max(0, supplyLeft - sum(left.slice(j + 1))), Math.min(supplyLeft, left[j]));
        row.push(count);
        left[j] -= count;
        supplyLeft -= count;
      }
      left[last] -= supplyLeft;
      return [...row, supplyLeft];
    });
    if (rnd(0, 1)) amounts[rnd(0, amounts.length - 1)][rnd(0, last)]++;
    trials++;
    if (checkTotals(rowTargets, columnTargets).every(check => check.ok)) feasibleTrials++;
    drawTable();
    render();
  }

  function render() {
    const validTargets = ![...supply, ...demand].includes(null);
    const { gap, rowTargets, columnTargets } = limits();
    const rows = rowNames();
    const columns = columnNames();
    const validPrices = !prices.flat().includes(null);
    const completeCost = validPrices && !amounts.flat().includes(null);
    const results = validTargets ? checkTotals(rowTargets, columnTargets) : [];
    const feasible = validTargets && results.every(check => check.ok);
    randomButton.disabled = !validTargets;

    const totals = `Supply ${supply.join(' + ')} = ${sum(supply)}. Demand ${demand.join(' + ')} = ${sum(demand)}.`;
    const dummyNote = gap > 0 ? `Dummy shop demand: ${gap} for storage.`
      : `Dummy depot supply: ${-gap} for unmet demand.`;
    balance.textContent = !validTargets ? 'Enter whole supply and demand numbers from 0 to 99.'
      : gap === 0 ? `${totals} Balanced.`
      : `${totals} ${dummyNote} Both totals are now ${Math.max(sum(supply), sum(demand))}.`;
    const status = !validTargets ? 'Check supply and demand'
      : !feasible ? 'Not feasible'
      : gap > 0 ? 'Feasible with storage'
      : gap < 0 ? 'Feasible with unmet demand'
      : 'Feasible';
    tableTotals.forEach((label, i) => {
      const check = results[i];
      label.textContent = check?.summary ?? '';
      label.style.color = check?.ok ? C.green : C.pink;
    });
    checks.replaceChildren(...results.map(check => h('li', {
      style: { color: check.ok ? C.green : C.pink },
    }, check.line)));

    const subtotals = [];
    const lines = [];
    let cost = null;
    if (completeCost) {
      amounts.forEach((row, i) => row.forEach((amount, j) => {
        const price = prices[i][j];
        const subtotal = amount * price;
        subtotals.push(subtotal);
        lines.push(`${rows[i]} → ${columns[j]}: ${amount} × ${price} = ${subtotal}`);
      }));
      cost = sum(subtotals);
      lines.unshift([`${feasible ? 'Total cost' : 'Cost of entered amounts'}: ${cost} coins`, C.amber]);
      lines.push([`${subtotals.join(' + ')} = ${cost} coins`, C.amber]);
    } else {
      lines.push('Use whole numbers from 0 to 297 for amounts and 0 to 99 for prices.');
    }
    verdict.textContent = cost === null ? status : `${status} · ${cost} coins`;
    verdict.style.color = feasible ? C.green : C.pink;
    fbox(costBox, lines);
    stats.textContent = trials ? `Random trials: ${trials} · feasible: ${feasibleTrials}` : '';

    const original = feasible && validPrices
      && supply.every((value, i) => value === example.supply[i])
      && demand.every((value, j) => value === example.demand[j])
      && prices.every((row, i) => row.every((price, j) => price === (example.prices[i]?.[j] ?? (dummy === 'shop' ? 2 : 9))));
    const first = firstPlan.every((row, i) => row.every((amount, j) => amounts[i]?.[j] === amount));
    challenge.update({ original, first, cost });
  }

  // The shared challenge widget checks the active challenge when it receives state.
  challengeBox.addEventListener('click', render);
  loadCase(0);
  return () => { panel.remove(); };
}
