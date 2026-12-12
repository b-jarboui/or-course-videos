// Try the two plans and work through the simplex pivots from V11.
const BAKERY = {
  name: 'Bakery',
  names: ['Standard trays', 'Rich trays'],
  columns: ['x', 'y', 's₁', 's₂', 's₃'],
  pay: [3, 2, 0, 0, 0],
  limits: [
    { name: 'Standard dough', cap: 4, terms: [1, 0] },
    { name: 'Rich dough', cap: 3, terms: [0, 1] },
    { name: 'Mixer', cap: 5, terms: [1, 1] },
  ],
  step: 0.5,
};

const PRINT_SHOP = {
  name: 'Printing shop',
  names: ['Posters', 'Greeting cards'],
  columns: ['a', 'b', 's'],
  pay: [5, 3, 0],
  limits: [{ name: 'Paper', cap: 4, terms: [1, 1] }],
  step: 1,
};

export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, fmt, challenges } = kit;
  const MIN = -1, MAX = 6;
  let model = BAKERY;
  let plan = [0, 0], trials = 0, feasibleTrials = 0;
  let rows, entering, stopped;

  const note = () => h('div', { class: 'sim-note' });
  const live = () => h('div', { class: 'sim-note', role: 'status' });
  const coins = values => values[0] * model.pay[0] + values[1] * model.pay[1];
  const factor = n => n < 0 ? `(${fmt(n)})` : fmt(n);
  const profitLine = ([a, b]) =>
    `Profit = ${model.pay[0]} × ${factor(a)} + ${model.pay[1]} × ${factor(b)} = ${fmt(coins([a, b]))} coins`;
  const quantities = values => `(${values.map(fmt).join(', ')})`;

  const caseButtons = [BAKERY, PRINT_SHOP].map(item => btn(item.name, () => selectCase(item)));
  const caseNote = h('p', { class: 'sub' });
  const tableau = h('div');
  const simplexPlan = h('div', { style: { color: C.amber, fontWeight: 700 } });
  const instruction = h('p', { style: { marginBottom: '.35rem' } });
  const choices = h('div', { class: 'sim-row' });
  const feedback = live();
  const pivotWork = note();
  const inputs = h('div');
  const verdict = h('div', { role: 'status', style: { fontWeight: 700, marginTop: '.8rem' } });
  const checks = h('div');
  const stats = note();
  const challengeBox = h('div', { role: 'status' });

  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it · From first tableau to best plan'),
    h('div', { class: 'sim-row', 'aria-label': 'Choose a case', style: { marginBottom: '.8rem' } }, caseButtons),
    caseNote,
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('h3', { style: { marginTop: 0 } }, 'Work through simplex'),
          simplexPlan, tableau,
          h('div', { class: 'sim-note' }, 'RHS is the right-hand side. Gain is the reduced cost.'),
          instruction, choices, feedback, pivotWork,
          h('div', { class: 'sim-row' },
            btn('Restart simplex', () => { resetSimplex(); renderSimplex(); }),
            btn('Test this plan', () => { plan = currentPlan(); renderPlan(); })))),
      h('div', {},
        h('div', { class: 'sim-card' },
          h('h3', { style: { marginTop: 0 } }, 'Test your own plan'),
          inputs,
          h('div', { class: 'sim-row' }, btn('Random plan', randomPlan, 'go')),
          verdict, checks, stats),
        h('div', { class: 'sim-card' }, challengeBox))));
  root.append(app);

  const tasks = challenges(challengeBox, [
    {
      text: 'In the bakery, make the first simplex pivot. Which column enters and which row leaves?',
      check: state => state.model === BAKERY && state.basis.includes(0),
      why: 'Right! x gains 3 coins per tray. The standard dough runs out after 4 trays, so s₁ leaves.',
    },
    {
      text: 'Finish the bakery tableau. Stop when no column has a positive gain.',
      check: state => state.model === BAKERY && state.stopped,
      why: 'Optimal! The mixer lets you add 1 rich tray. Four standard trays and one rich tray earn 14 coins.',
    },
    {
      text: 'Switch to the printing shop and use simplex to find its best plan.',
      check: state => state.model === PRINT_SHOP && state.stopped,
      why: 'Optimal! Four posters use all 4 sheets and earn 20 coins. A card would take a sheet from a poster and lose 2 coins.',
    },
  ]);
  challengeBox.addEventListener('click', updateChallenges);

  function selectCase(item) {
    model = item;
    caseButtons.forEach((button, i) => {
      const active = [BAKERY, PRINT_SHOP][i] === item;
      button.className = active ? 'sim-btn go' : 'sim-btn ghost';
      button.setAttribute('aria-pressed', String(active));
    });
    caseNote.textContent = item === BAKERY
      ? 'Earn 3 coins per standard tray and 2 per rich tray. You have dough for 4 standard and 3 rich trays, and 5 mixer slots.'
      : 'Earn 5 coins per poster and 3 per card. Each uses 1 sheet, and you have 4 sheets.';
    plan = [0, 0];
    trials = 0;
    feasibleTrials = 0;
    buildControls();
    resetSimplex();
    renderSimplex();
    renderPlan();
  }

  function buildControls() {
    inputs.replaceChildren(...model.names.map((name, i) => {
      const label = `${name} (${model.columns[i]})`;
      const value = h('span', { class: 'sim-pill', style: { minWidth: '2.4rem', textAlign: 'center', color: i === 0 ? C.cyan : C.amber } });
      const slider = h('input', {
        type: 'range', min: MIN, max: MAX, step: model.step, 'aria-label': label,
        style: { width: '100%', height: '44px', margin: 0, accentColor: i === 0 ? C.cyan : C.amber },
        oninput: e => changePlan(i, Number(e.target.value)),
      });
      const less = btn(`−${model.step}`, () => changePlan(i, plan[i] - model.step));
      const more = btn(`+${model.step}`, () => changePlan(i, plan[i] + model.step));
      less.setAttribute('aria-label', `Decrease ${name.toLowerCase()}`);
      more.setAttribute('aria-label', `Increase ${name.toLowerCase()}`);
      return h('div', { style: { marginTop: '.6rem' } }, h('strong', {}, label),
        h('div', { class: 'sim-row', style: { marginTop: '.25rem' } }, less, value, more), slider);
    }));
  }

  function changePlan(i, value) {
    plan[i] = Math.max(MIN, Math.min(MAX, value));
    renderPlan();
  }

  function randomPlan() {
    plan = plan.map(() => rnd(0, MAX / model.step) * model.step);
    trials++;
    if (planChecks().every(check => check.ok)) feasibleTrials++;
    renderPlan();
  }

  function planChecks() {
    const resourceChecks = model.limits.map(({ name, cap, terms }, i) => {
      const used = terms[0] * plan[0] + terms[1] * plan[1];
      const work = terms.every(Boolean) ? `${fmt(plan[0])} + ${factor(plan[1])} = ` : '';
      const slack = model.columns[i + 2];
      return {
        ok: used <= cap,
        line: `${name} · ${work}${fmt(used)} ${used <= cap ? '≤' : '>'} ${cap}`,
        slack: `${slack} = ${cap} − ${factor(used)} = ${fmt(cap - used)}`,
      };
    });
    return [...resourceChecks, ...plan.map((value, i) => ({
      ok: value >= 0,
      line: `${model.columns[i]} · ${fmt(value)} ${value >= 0 ? '≥' : '<'} 0`,
    }))];
  }

  function renderPlan() {
    Array.from(inputs.children).forEach((control, i) => {
      control.querySelector('span').textContent = fmt(plan[i]);
      control.querySelector('input').value = plan[i];
    });
    const results = planChecks();
    const feasible = results.every(check => check.ok);
    verdict.textContent = feasible ? 'Feasible · all limits pass' : 'Not feasible · see the broken limits';
    verdict.style.color = feasible ? C.green : C.pink;
    fbox(checks, [
      [profitLine(plan), feasible ? C.amber : C.muted],
      ...results.map(({ ok, line, slack }) => [
        `${ok ? '✓' : '✗'} ${line}${feasible && slack ? `\n  ${slack} left` : ''}`,
        ok ? C.green : C.pink,
      ]),
    ]);
    stats.textContent = trials ? `Random plans · ${trials} tried, ${feasibleTrials} feasible` : '';
    updateChallenges();
  }

  function resetSimplex() {
    rows = model.limits.map(({ terms, cap }, i) => ({
      basic: i + 2,
      values: [...terms, ...model.limits.map((_, j) => Number(i === j)), cap],
    }));
    entering = null;
    stopped = false;
    feedback.textContent = '';
    pivotWork.textContent = '';
  }

  const rhs = row => row.values.at(-1);
  function currentPlan() {
    return [0, 1].map(col => {
      const row = rows.find(item => item.basic === col);
      return row ? rhs(row) : 0;
    });
  }

  function gains() {
    return model.pay.map((pay, col) =>
      pay - rows.reduce((sum, row) => sum + model.pay[row.basic] * row.values[col], 0));
  }

  function updateChallenges() {
    tasks.update({ model, basis: rows.map(row => row.basic), stopped });
  }

  function drawTable(gain) {
    const base = { padding: '.35rem .15rem', borderBottom: `1px solid ${C.line}`, textAlign: 'center' };
    const cell = (tag, value, props = {}, style = {}) => h(tag, { ...props, style: { ...base, ...style } }, value);
    const active = { color: C.cyan, background: '#182744' };
    const table = h('table', {
      'aria-label': 'Current simplex tableau',
      style: { width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', marginTop: '.5rem' },
    },
    h('thead', {}, h('tr', {},
      ...['Basic', ...model.columns, 'RHS'].map((name, i) =>
        cell('th', name, { scope: 'col' }, entering === i - 1 ? active : {})))),
    h('tbody', {},
      ...rows.map(row => h('tr', {}, cell('th', model.columns[row.basic], { scope: 'row' }),
        ...row.values.map((value, i) => cell('td', fmt(value), {}, entering === i ? active : {})))),
      h('tr', {}, cell('th', 'Gain', { scope: 'row' }),
        ...gain.map((value, i) => cell('td', value > 0 ? `+${fmt(value)}` : fmt(value), {},
          entering === i ? active : { color: value > 0 ? C.green : C.muted })),
        cell('td', '—'))));
    tableau.replaceChildren(table);
  }

  function renderSimplex() {
    const current = currentPlan();
    const gain = gains();
    simplexPlan.textContent = `Plan ${quantities(current)} · ${profitLine(current)}`;
    drawTable(gain);
    if (stopped) {
      instruction.textContent = 'Optimal · every gain is zero or below.';
      choices.replaceChildren();
    } else if (entering === null) {
      instruction.textContent = 'Pick the column with the biggest positive gain, or stop if there is none.';
      choices.replaceChildren(...model.columns.map((name, col) => btn(name, () => chooseColumn(col))),
        btn('Stop', () => {
          if (gain.some(value => value > 0)) {
            feedback.textContent = 'A positive gain remains. Another pivot can raise the profit.';
            return;
          }
          stopped = true;
          feedback.textContent = 'Correct! The current plan gives the best possible profit.';
          renderSimplex();
          instruction.tabIndex = -1;
          instruction.focus();
        }));
    } else {
      instruction.textContent = 'Pick the row with the smallest valid ratio. Skip entries of zero or less.';
      choices.replaceChildren(...rows.map(row => {
        const entry = row.values[entering];
        const name = model.columns[row.basic];
        const hint = entry > 0 ? `${fmt(rhs(row))} ÷ ${fmt(entry)} = ${fmt(rhs(row) / entry)}` : 'skip';
        return btn(`${name} · ${hint}`, () => chooseRow(row));
      }), btn('Back', () => {
        const previous = entering;
        entering = null;
        feedback.textContent = '';
        renderSimplex();
        choices.children[previous].focus();
      }, 'ghost'));
    }
    updateChallenges();
  }

  function chooseColumn(col) {
    const gain = gains();
    const rowProfits = rows.map(row => model.pay[row.basic]);
    const products = rows.map((row, i) => `${rowProfits[i]} × ${factor(row.values[col])}`);
    const work = `Gain for ${model.columns[col]} = ${model.pay[col]} − (${products.join(' + ')}) = ${fmt(gain[col])}.`;
    if (gain[col] <= 0) {
      feedback.textContent = `${work} Look for a positive gain, or stop if there is none.`;
    } else if (gain[col] < Math.max(...gain)) {
      feedback.textContent = `${work} This walkthrough uses the largest positive gain. Try the column with +${fmt(Math.max(...gain))}.`;
    } else {
      entering = col;
      feedback.textContent = work;
      renderSimplex();
      choices.firstElementChild.focus();
    }
  }

  function chooseRow(row) {
    const col = entering;
    const pivot = row.values[col];
    if (pivot <= 0) {
      feedback.textContent = 'Skip this row. The ratio test only uses entries above zero.';
      return;
    }
    const smallest = Math.min(...rows.filter(item => item.values[col] > 0)
      .map(item => rhs(item) / item.values[col]));
    if (rhs(row) / pivot > smallest) {
      feedback.textContent = `A smaller ratio of ${fmt(smallest)} reaches a limit first. Pick that row.`;
      return;
    }

    const name = model.columns[col];
    const leaving = model.columns[row.basic];
    const normalized = row.values.map(value => value / pivot);
    const work = [`${name} enters and ${leaving} leaves. Divide the ${leaving} row by ${fmt(pivot)}, including RHS.`];
    rows = rows.map(item => {
      if (item === row) return { basic: col, values: normalized };
      const multiple = item.values[col];
      if (multiple === 0) return item;
      work.push(`Subtract ${fmt(multiple)} × the new ${name} row from the ${model.columns[item.basic]} row.`);
      return { basic: item.basic, values: item.values.map((value, i) => value - multiple * normalized[i]) };
    }).sort((a, b) => a.basic - b.basic);
    entering = null;
    feedback.textContent = `Correct! ${fmt(smallest)} is the smallest valid ratio.`;
    pivotWork.textContent = work.join(' ');
    renderSimplex();
    choices.firstElementChild.focus();
  }

  selectCase(BAKERY);
  return () => { app.remove(); };
}
