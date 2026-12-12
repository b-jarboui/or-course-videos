// Try it: the bakery and print-shop simplex cases from V12.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const EPS = 1e-8;
  const bakery = {
    names: ['Standard trays', 'Rich trays'],
    limits: [
      { name: 'Standard dough', uses: [1, 0] },
      { name: 'Rich dough', uses: [0, 1] },
      { name: 'Mixer', uses: [1, 1] },
    ],
  };
  const shop = {
    names: ['Posters', 'Cards'],
    limits: [{ name: 'Paper', uses: [1, 0] }, { name: 'Printer', uses: [1, 1] }],
  };
  const examples = [
    { label: 'Bakery: original', case: bakery, caps: [4, 3, 5], coins: [3, 2] },
    { label: 'Bakery: unbounded profit', case: bakery, caps: [null, 3, null], coins: [3, 2] },
    { label: 'Bakery: best profit is 6', case: bakery, caps: [null, 3, null], coins: [0, 2] },
    { label: 'Bakery: ratio tie', case: bakery, caps: [4, 3, 4], coins: [3, 2] },
    { label: 'Bakery: same profit along an edge', case: bakery, caps: [4, 3, 5], coins: [3, 3] },
    { label: 'Print shop: ratio tie', case: shop, caps: [2, 2], coins: [3, 1] },
  ];
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const clean = value => Math.abs(value) < EPS ? 0 : value;
  const num = value => fmt(clean(value));
  const pn = value => clean(value) < 0 ? `(${num(value)})` : num(value);   // brackets only for negative numbers
  const row = (...children) => h('div', { class: 'sim-row' }, ...children);
  const card = (...children) => h('section', { class: 'sim-card' }, ...children);
  const heading = label => h('h3', { style: { margin: '0 0 .55rem' } }, label);
  const note = () => h('div', { class: 'sim-note' });
  const live = () => h('div', { role: 'status' });
  const selectStyle = { width: '100%', minHeight: '44px', textAlign: 'left' };
  const select = label => h('select', { class: 'sim-btn', 'aria-label': label, style: selectStyle });
  const option = (value, label) => h('option', { value }, label);
  const fillSelect = (el, options, value) => {
    el.replaceChildren(...options.map(([id, label]) => option(id, label)));
    el.value = value;
    el.disabled = options.length === 1 && options[0][0] === '';
  };

  let example, model, caps, savedCaps, coins, active, variables, rows;
  let trial, trials, feasibleTrials, entering, leaving, last;
  const exampleEl = select('Video setup');
  const settings = h('div');
  const trialControls = h('div');
  const verdict = live();
  const math = h('div');
  const stats = note();
  const svg = s('svg', { viewBox: '0 0 360 306', role: 'img' });
  const legend = note();
  const simplexStatus = live();
  const pivotResult = live();
  const tableWrap = h('div', { style: { overflowX: 'auto', marginTop: '.75rem' } });
  const enterEl = select('Entering variable');
  const leaveEl = select('Leaving variable');
  const ratioBox = h('div', { style: { marginTop: '.65rem' } });
  const challengePanel = h('div');
  const pivotBtn = btn('Pivot', () => applyPivot(entering, leaving), 'go');
  const blandBtn = btn('Step with Bland’s rule', blandStep);

  const sim = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: simplex surprises'),
    h('p', { class: 'sub' }, 'Choose a video setup or change its limits and coins. Test a plan, or use the tableau to move the simplex point.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        card(heading('Setup'), exampleEl, h('p', { class: 'sim-note' }, 'Changing a limit or profit restarts simplex at (0, 0).'), settings),
        card(heading('Plans on the graph'), svg, legend, trialControls,
          row(btn('Random plan', randomPlan, 'go'), btn('Try the simplex plan', () => setTrial(point()))),
          verdict, math, stats)),
      h('div', {},
        card(heading('Simplex tableau'), simplexStatus, tableWrap,
          h('label', {}, 'Entering variable', enterEl),
          h('label', {}, 'Leaving variable', leaveEl),
          ratioBox,
          row(pivotBtn, blandBtn, btn('Restart simplex', () => { resetTableau(); draw(); })),
          pivotResult),
        card(challengePanel))));
  root.append(sim);

  const chal = challenges(challengePanel, [
    {
      text: 'With only the rich dough limit and 3 coins per standard tray, try 20 standard trays and 0 rich trays. Can the profit keep growing?',
      check: st => st.model === bakery && st.unbounded && st.feasible &&
        st.trial[0] === 20 && st.trial[1] === 0 && st.profit === 60 &&
        st.caps[0] === null && st.caps[1] === 3 && st.caps[2] === null && st.coins[1] === 2,
      why: 'Yes. The plan earns 20 × 3 = 60 coins. Every extra standard tray adds 3 coins, and rich dough uses 0 per standard tray.',
    },
    {
      text: 'Set the bakery mixer to 4 with the original dough limits and coins. Use Bland’s rule to break the tie, then make a pivot that keeps the plan at (4, 0).',
      check: st => st.model === bakery && st.caps.join() === '4,3,4' && st.coins.join() === '3,2' &&
        st.last?.amount === 0 && st.last.enter === 1 && st.last.leave === 4 &&
        st.last.from.join() === '4,0' && st.last.fromBasis.includes(0) && st.last.fromBasis.includes(4),
      why: 'Correct. Standard dough slack (#3) leaves first. Then the mixer’s ratio is 0 ÷ 1 = 0, so rich trays enter at zero. Profit stays at 12 coins.',
    },
    {
      text: 'Give both bakery trays 3 coins and restore the 5-tray mixer. Reach (4, 1), then use a zero-gain pivot to reach (2, 3).',
      check: st => st.model === bakery && st.caps.join() === '4,3,5' && st.coins.join() === '3,3' &&
        st.last?.gain === 0 && st.last.from.join() === '4,1' && st.last.to.join() === '2,3',
      why: 'Both plans earn 15 coins. Each standard tray you swap for a rich tray keeps the mixer full and the profit the same.',
    },
  ]);

  function stepper(label, min, max, get, set, color = C.cyan) {
    const slider = h('input', {
      type: 'range', min, max, 'aria-label': label,
      style: { width: '100%', margin: 0, minHeight: '44px', accentColor: color },
      oninput: e => set(+e.target.value),
    });
    const value = h('strong', { style: { minWidth: '2rem', textAlign: 'center', color } });
    const down = btn('−', () => set(Math.max(min, get() - 1)));
    const up = btn('+', () => set(Math.min(max, get() + 1)));
    down.setAttribute('aria-label', `Decrease ${label}`);
    up.setAttribute('aria-label', `Increase ${label}`);
    const wrapper = h('div', {}, row(h('span', { style: { flex: '1 1 7rem' } }, label), down, value, up), slider);
    return { wrapper, sync(disabled = false) {
      slider.value = get();
      value.textContent = disabled ? 'Off' : num(get());
      slider.disabled = disabled;
      down.disabled = disabled || get() <= min;
      up.disabled = disabled || get() >= max;
    } };
  }

  let syncControls;
  function buildControls() {
    const colors = [C.cyan, C.amber];
    const rates = model.names.map((name, i) =>
      stepper(`${name}: coins each`, 0, 6, () => coins[i], v => {
        coins[i] = v; modelChanged();
      }, colors[i]));
    const limits = model.limits.map(({ name }, i) => {
      const toggle = h('input', {
        type: 'checkbox', style: { width: '1.3rem', height: '1.3rem', accentColor: C.cyan },
        onchange: e => {
          caps[i] = e.target.checked ? savedCaps[i] : null;
          modelChanged();
        },
      });
      const control = stepper(`${name} limit`, 0, 10, () => caps[i] ?? savedCaps[i], v => {
        caps[i] = savedCaps[i] = v; modelChanged();
      });
      const wrapper = h('div', {}, control.wrapper,
        h('label', { class: 'sim-row', style: { marginTop: 0, minHeight: '44px' } }, toggle, `Use ${name.toLowerCase()} limit`));
      return { wrapper, sync() { toggle.checked = caps[i] !== null; control.sync(!toggle.checked); } };
    });
    const plan = model.names.map((name, i) =>
      stepper(name, -1, 24, () => trial[i], v => {
        const next = [...trial];
        next[i] = v;
        setTrial(next);
      }, colors[i]));
    settings.replaceChildren(...[...rates, ...limits].map(control => control.wrapper));
    trialControls.replaceChildren(...plan.map(control => control.wrapper));
    syncControls = () => [...rates, ...limits, ...plan].forEach(control => control.sync());
  }

  function chooseExample(index) {
    example = index;
    ({ case: model } = examples[index]);
    caps = [...examples[index].caps];
    coins = [...examples[index].coins];
    savedCaps = caps.map((cap, i) => cap ?? examples[0].caps[i]);
    trial = [0, 0];
    buildControls();
    modelChanged();
  }

  function modelChanged() {
    trials = feasibleTrials = 0;
    resetTableau();
    draw();
  }

  function resetTableau() {
    active = model.limits.map((limit, i) => ({ ...limit, cap: caps[i], id: i + 2 }))
      .filter(limit => limit.cap !== null);
    variables = [
      { id: 0, symbol: 'x', name: model.names[0], cost: coins[0] },
      { id: 1, symbol: 'y', name: model.names[1], cost: coins[1] },
      ...active.map(limit => ({ id: limit.id, symbol: `s${limit.id - 1}`, name: `${limit.name} slack`, cost: 0 })),
    ];
    rows = active.map(limit => ({
      basic: limit.id, value: limit.cap,
      coefficients: [...limit.uses, ...active.map(other => Number(other.id === limit.id))],
    }));
    last = null;
    entering = leaving = null;
  }

  const variable = id => variables.find(v => v.id === id);
  const label = id => {
    const v = variable(id);
    return `#${id + 1} ${v.name} (${v.symbol})`;
  };
  const point = () => [0, 1].map(id => clean(rows.find(r => r.basic === id)?.value ?? 0));
  const gains = () => variables.map((v, j) => ({
    ...v, gain: clean(v.cost - rows.reduce((sum, r) => sum + variable(r.basic).cost * r.coefficients[j], 0)),
  })).filter(v => !rows.some(r => r.basic === v.id));

  function ratioTest(id) {
    const column = variables.findIndex(v => v.id === id);
    const tests = rows.map(r => {
      const entry = clean(r.coefficients[column]);
      return { ...r, entry, ratio: entry > 0 ? clean(r.value / entry) : Infinity };
    });
    const minimum = Math.min(...tests.map(test => test.ratio));
    const tied = tests.filter(test => Math.abs(test.ratio - minimum) < EPS)
      .sort((a, b) => a.basic - b.basic);
    return { tests, minimum, tied };
  }

  function applyPivot(id, out) {
    const { minimum, tied } = ratioTest(id);
    if (!tied.some(test => test.basic === out)) return;
    const from = point();
    const fromBasis = rows.map(r => r.basic);
    const gain = gains().find(v => v.id === id).gain;
    const column = variables.findIndex(v => v.id === id);
    const leavingRow = rows.find(r => r.basic === out);
    const pivot = leavingRow.coefficients[column];
    const normalized = leavingRow.coefficients.map(value => value / pivot);
    rows = rows.map(r => {
      if (r === leavingRow) return { basic: id, value: minimum, coefficients: normalized };
      const factor = r.coefficients[column];
      return {
        basic: r.basic,
        value: clean(r.value - factor * minimum),
        coefficients: r.coefficients.map((value, i) => clean(value - factor * normalized[i])),
      };
    });
    last = { enter: id, leave: out, amount: minimum, gain, from, fromBasis, to: point() };
    entering = leaving = null;
    draw();
  }

  function blandStep() {
    const first = gains().find(v => v.gain > 0);
    if (!first) return;
    const { tied } = ratioTest(first.id);
    if (tied.length) applyPivot(first.id, tied[0].basic);
  }

  function checks(plan) {
    return [
      ...active.map(limit => ({ name: limit.name, cap: limit.cap, used: dot(limit.uses, plan),
        expression: limit.uses.join() === '1,1' ? `x + y = ${num(plan[0])} + ${pn(plan[1])} = ` : `${limit.uses[0] ? 'x' : 'y'} = `,
      })).map(limit => ({ ...limit, ok: limit.used <= limit.cap + EPS })),
      ...plan.map((used, i) => ({ name: `${model.names[i]} minimum`, used, cap: 0, lower: true,
        expression: `${i === 0 ? 'x' : 'y'} = `, ok: used >= -EPS })),
    ];
  }

  function setTrial(plan) {
    trial = plan;
    draw();
  }

  function randomPlan() {
    trials++;
    trial = [rnd(0, Math.max(6, caps[0] ?? 24)), rnd(0, Math.max(4, caps[1] ?? 6))];
    if (checks(trial).every(check => check.ok)) feasibleTrials++;
    draw();
  }

  function drawTrial() {
    const results = checks(trial);
    const broken = results.filter(check => !check.ok);
    const profit = dot(coins, trial);
    verdict.style.color = broken.length ? C.pink : C.green;
    verdict.style.margin = '.75rem 0 .4rem';
    verdict.textContent = broken.length
      ? `Not feasible. Broken limits: ${broken.map(check => check.name).join(', ')}.`
      : 'Feasible. All active limits pass.';
    fbox(math, [
      [`Profit = ${coins[0]} × ${pn(trial[0])} + ${coins[1]} × ${pn(trial[1])}`, C.amber],
      [`= ${num(coins[0] * trial[0])} + ${pn(coins[1] * trial[1])} = ${num(profit)} coins`, C.amber],
      ...results.map(({ name, cap, used, expression, ok, lower }) => [
        `${ok ? '✓' : '✗'} ${name}: ${expression}${num(used)} ${lower ? (ok ? '≥' : '<') : (ok ? '≤' : '>')} ${cap}`,
        ok ? C.green : C.pink,
      ]),
    ]);
    stats.textContent = trials ? `Random plans: ${trials} tried, ${feasibleTrials} feasible.` : '';
    return { feasible: broken.length === 0, profit };
  }

  function drawTable() {
    const candidates = gains();
    const improving = candidates.filter(v => v.gain > 0);
    const unbounded = improving.some(v => !ratioTest(v.id).tied.length);
    const eligible = improving.length ? improving : candidates.filter(v => v.gain === 0);
    if (!eligible.some(v => v.id === entering)) entering = eligible[0]?.id ?? null;
    const { tests, tied } = ratioTest(entering);
    if (!tied.some(test => test.basic === leaving)) leaving = tied[0]?.basic ?? null;
    fillSelect(enterEl, eligible.length ? eligible.map(v => [v.id, label(v.id)]) : [['', 'No entering variable']], entering ?? '');
    fillSelect(leaveEl, tied.length ? tied.map(test => [test.basic, label(test.basic)]) : [['', 'No leaving row']], leaving ?? '');
    pivotBtn.disabled = leaving === null;
    blandBtn.disabled = !improving.length || !ratioTest(improving[0].id).tied.length;

    const plan = point();
    const profit = dot(coins, plan);
    simplexStatus.textContent = `Simplex plan: (${plan.map(num).join(', ')}). ${num(profit)} coins. ` +
      (unbounded ? 'Profit is unbounded.' : improving.length ? 'A positive gain is available.' : 'No positive gain. This profit is best.');
    simplexStatus.style.color = unbounded ? C.amber : C.ink;

    const cell = (tag, value, attrs = {}, selected = false) => h(tag, {
      ...attrs, style: {
        padding: '.32rem', borderBottom: `1px solid ${C.line}`, textAlign: 'center',
        color: selected ? C.cyan : C.ink, background: selected ? C.bg : '',
      },
    }, value);
    tableWrap.replaceChildren(h('table', { style: { width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', overflowWrap: 'normal', wordBreak: 'normal' },
      'aria-label': 'Simplex tableau with fixed variable numbers' },
      h('thead', {}, h('tr', {}, cell('th', 'Basic', { scope: 'col' }),
        ...variables.map(v => cell('th', `${v.symbol} · #${v.id + 1}`, { scope: 'col', title: v.name }, v.id === entering)),
        cell('th', 'Value', { scope: 'col' }))),
      h('tbody', {},
        ...rows.map(r => h('tr', {}, cell('th', variable(r.basic).symbol, { scope: 'row', title: variable(r.basic).name }),
          ...r.coefficients.map((a, j) => cell('td', num(a), {}, variables[j].id === entering)), cell('td', num(r.value)))),
        h('tr', {}, cell('th', 'Gain', { scope: 'row' }),
          ...variables.map(v => cell('td', num(candidates.find(candidate => candidate.id === v.id)?.gain ?? 0), {}, v.id === entering)),
          cell('td', num(profit))))));

    const zeros = rows.filter(r => clean(r.value) === 0);
    const gain = eligible.find(v => v.id === entering)?.gain;
    const lines = entering === null ? [] : [
      [`${label(entering)}: gain ${gain > 0 ? '+' : ''}${num(gain)}`, C.cyan],
      ...tests.map(test => [
        `${variable(test.basic).name}: ` + (test.entry > 0
          ? `${num(test.value)} ÷ ${num(test.entry)} = ${num(test.ratio)}`
          : `entry ${num(test.entry)}, skip`),
        tied.includes(test) ? C.green : C.ink,
      ]),
      ...(tied.length > 1 ? [[`Tie. Bland’s rule picks #${tied[0].basic + 1}.`, C.amber]] : []),
      ...(tied.length ? [] : [[gain > 0 ? 'No positive entry can stop this gain.' : 'No row stops the move. Profit stays level.', C.amber]]),
    ];
    if (zeros.length) lines.push([`Degenerate: ${zeros.map(r => variable(r.basic).name).join(', ')} basic at 0.`, C.amber]);
    ratioBox.hidden = lines.length === 0;
    fbox(ratioBox, lines);
    pivotResult.className = 'sim-note';
    pivotResult.textContent = last
      ? `${variable(last.enter).name} entered. ${variable(last.leave).name} left. ` +
        (last.amount === 0 ? `Degenerate pivot: the plan stays at (${last.to.map(num).join(', ')}), earning ${num(profit)} coins.`
          : `The plan moved to (${last.to.map(num).join(', ')}). Profit ${last.gain === 0 ? 'stayed at' : 'rose to'} ${num(profit)} coins.`)
      : 'Bland’s rule uses the lowest variable number for entry and breaks a tie the same way.';
    return unbounded;
  }

  function drawGraph(feasible, unbounded) {
    const plan = point();
    const maxX = Math.max(6, trial[0] + 1, (caps[0] ?? 0) + 1, (active.find(limit => limit.uses.join() === '1,1')?.cap ?? 0) + 1);
    const maxY = Math.max(6, trial[1] + 1, (model === bakery ? (caps[1] ?? 0) + 1 : 0),
      (active.find(limit => limit.uses.join() === '1,1')?.cap ?? 0) + 1);
    const px = x => 40 + (x + 1) / (maxX + 1) * 300;
    const py = y => 264 - (y + 1) / (maxY + 1) * 238;
    const line = (a, b, color, width = 1) =>
      s('line', { x1: px(a[0]), y1: py(a[1]), x2: px(b[0]), y2: py(b[1]), stroke: color, 'stroke-width': width });
    const text = (x, y, label, color, anchor = 'middle') =>
      s('text', { x, y, fill: color, 'font-size': 14, 'text-anchor': anchor, 'font-family': 'Segoe UI, sans-serif' }, label);
    const positions = points => points.map(([x, y]) => `${px(x)},${py(y)}`).join(' ');
    let area = [[0, 0], [maxX, 0], [maxX, maxY], [0, maxY]];
    for (const { cap, uses } of active) {
      area = area.flatMap((a, i) => {
        const b = area[(i + 1) % area.length];
        const da = dot(a, uses) - cap, db = dot(b, uses) - cap;
        const kept = da <= 0 ? [a] : [];
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          kept.push(a.map((v, j) => v + (b[j] - v) * da / (da - db)));
        }
        return kept;
      });
    }
    const graphic = [s('polygon', { points: positions(area), fill: C.green, 'fill-opacity': .2,
      stroke: C.green, 'stroke-width': 2 })];
    const ticks = (max, vertical) => {
      const step = Math.ceil(max / 6);
      for (let i = 0; i <= max; i += step) {
        graphic.push(vertical ? line([-1, i], [maxX, i], C.line) : line([i, -1], [i, maxY], C.line));
        graphic.push(vertical ? text(34, py(i) + 4, i, C.ink, 'end') : text(px(i), 281, i, C.ink));
      }
    };
    ticks(maxX, false);
    ticks(maxY, true);
    graphic.push(line([-1, 0], [maxX, 0], C.muted, 2), line([0, -1], [0, maxY], C.muted, 2));
    const noXLimit = active.every(limit => !limit.uses[0]);
    const noYLimit = active.every(limit => !limit.uses[1]);
    const arrowColor = unbounded ? C.amber : C.green;
    if (noXLimit) graphic.push(text(348, py(noYLimit ? 1 : (caps[1] ?? 0) / 2) + 4, '→', arrowColor));
    if (noYLimit) graphic.push(text(px(noXLimit ? 1 : (caps[0] ?? 0) / 2), 23, '↑', arrowColor));
    if (last?.amount > 0) graphic.push(line(last.from, last.to, last.gain === 0 ? C.amber : C.cyan, 3));
    graphic.push(
      s('circle', { cx: px(plan[0]), cy: py(plan[1]), r: 10, fill: 'none', stroke: C.cyan, 'stroke-width': 3 }),
      s('circle', { cx: px(trial[0]), cy: py(trial[1]), r: 5, fill: feasible ? C.amber : C.pink }),
      text(340, 302, `x · ${model.names[0]}`, C.cyan, 'end'),
      text(40, 15, `y · ${model.names[1]}`, C.amber, 'start'));
    svg.replaceChildren(...graphic);
    svg.setAttribute('aria-label', `Plan graph. Simplex at (${plan.map(num).join(', ')}). Trial at (${trial.map(num).join(', ')}).`);
    legend.textContent = `Green = feasible plans. Blue ring = simplex. ${feasible ? 'Gold' : 'Pink'} dot = your trial.` +
      (noXLimit || noYLimit ? ' An arrow shows where feasible plans keep going.' : '');
  }

  function draw() {
    exampleEl.value = example;
    syncControls();
    const { feasible, profit } = drawTrial();
    const unbounded = drawTable();
    drawGraph(feasible, unbounded);
    chal.update({ model, caps, coins, trial, feasible, profit, unbounded, last });
  }

  fillSelect(exampleEl, examples.map(({ label }, i) => [i, label]), 0);
  exampleEl.addEventListener('change', () => chooseExample(+exampleEl.value));
  enterEl.addEventListener('change', () => { entering = +enterEl.value; leaving = null; draw(); });
  leaveEl.addEventListener('change', () => { leaving = +leaveEl.value; draw(); });
  chooseExample(0);
  return () => sim.remove();
}
