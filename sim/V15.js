// Try it: signed variables in the store and library models.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const cases = [
    { name: 'Food store', cap: 3, target: 1, incoming: 'Buy', outgoing: 'Sell' },
    { name: 'Library', cap: 4, target: 2, incoming: 'Receive', outgoing: 'Send out' },
    { name: 'Library (1-book limit)', cap: 1, target: 2, incoming: 'Receive', outgoing: 'Send out' },
  ];
  const LOSS_MIN = -1, LOSS_MAX = 5, TRADE_MIN = -4, TRADE_MAX = 4;
  const STEP = 0.5;
  let caseIndex = 0, u = 0, t = cases[0].target;
  let trials = 0, feasibleTrials = 0;

  const num = value => fmt(value).replace('-', '−');
  const term = value => value < 0 ? `(${num(value)})` : num(value);
  const caseSelect = h('select', {
    style: { display: 'block', width: '100%', minHeight: '44px', marginTop: '.3rem', padding: '.4rem',
      font: 'inherit', color: C.ink, background: C.bg, border: `1px solid ${C.muted}`, borderRadius: '.5rem' },
    onchange: event => {
      caseIndex = Number(event.target.value);
      resetPlan();
    },
  }, cases.map(({ name }, i) => h('option', { value: i }, name)));
  const rules = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note', 'aria-live': 'polite' });
  const status = h('strong', { style: { fontSize: '1.2rem' } });
  const limits = h('div');
  const score = h('strong', { style: { color: C.amber } });
  const trade = h('div', { class: 'sim-note' });
  const formulas = h('div', { style: { marginTop: '.75rem' } });
  const challengePanel = h('div', { onclick: () => checkChallenge(evaluate()) });

  function control(label, symbol, min, max, color, get, set) {
    const value = h('strong', { style: { color, marginLeft: '.5rem' } });
    const slider = h('input', {
      type: 'range', min, max, step: STEP, value: get(), 'aria-label': label,
      style: { accentColor: color, minWidth: '0', height: '44px', flex: '1', margin: '0' },
      oninput: event => change(Number(event.target.value)),
    });
    const down = btn('−', () => change(get() - STEP));
    const up = btn('+', () => change(get() + STEP));
    down.setAttribute('aria-label', `Decrease ${label} by half a unit`);
    up.setAttribute('aria-label', `Increase ${label} by half a unit`);

    function change(next) {
      set(Math.max(min, Math.min(max, next)));
      draw();
    }

    return {
      element: h('div', { style: { marginTop: '.9rem' } },
        h('div', {}, `${label} (${symbol})`, value),
        h('div', { class: 'sim-row', style: { flexWrap: 'nowrap', marginTop: '.15rem' } }, down, slider, up)),
      sync() {
        value.textContent = num(get());
        slider.value = get();
        down.disabled = get() === min;
        up.disabled = get() === max;
      },
    };
  }

  const lossControl = control('Loss', 'u', LOSS_MIN, LOSS_MAX, C.cyan, () => u, value => { u = value; });
  const tradeControl = control('Net trade or transfer', 't', TRADE_MIN, TRADE_MAX, C.amber, () => t, value => { t = value; });

  const graph = s('svg', {
    viewBox: '0 0 360 234', role: 'img',
    style: { marginTop: '.8rem' },
  });
  const panel = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: signed variables'),
    h('p', { class: 'sub' }, 'Choose a loss and a net trade. Keep the balance and find the highest score.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('label', {}, 'Choose a case', caseSelect), rules,
        lossControl.element, tradeControl.element,
        h('div', { 'aria-live': 'polite', style: { marginTop: '.65rem' } }, status, limits, score, trade),
        h('div', { class: 'sim-row' },
          btn('Match the balance', () => { t = cases[caseIndex].target - u; draw(); }),
          btn('Random plan', randomPlan, 'go'),
          btn('Reset plan', resetPlan)), stats,
        graph, h('div', { class: 'sim-note' }, 'Green segment = feasible plans. Gold dot = your plan.')),
      h('div', {},
        h('div', { class: 'sim-card' },
          h('strong', {}, 'Check the plan'), formulas),
        h('div', { class: 'sim-card' }, challengePanel))));
  root.append(panel);

  const challenge = challenges(challengePanel, [
    { text: 'In the food store, sell one unit and keep the plan feasible.',
      check: state => state.caseIndex === 0 && state.feasible && state.t === -1,
      why: 'Yes. With u = 2 and t = −1, the balance is −1 + 2 = 1. The score is 2 − (−1) = 3.' },
    { text: 'Find the food store’s highest feasible score.',
      check: state => state.caseIndex === 0 && state.feasible && state.score === 5,
      why: 'Yes. Lose 3 and sell 2 for a score of 5. On the balance line the score is 2u − 1, so it is highest at u = 3.' },
    { text: 'Switch to the library with the 1-book limit. Find its highest feasible score.',
      check: state => state.caseIndex === 2 && state.feasible && state.score === 0,
      why: 'Yes. Lose 1 and receive 1 for a score of 0. The balanced score is 2u − 2, so it is highest at u = 1.' },
  ]);

  function evaluate() {
    const { cap, target } = cases[caseIndex];
    const d = -u, p = Math.max(t, 0), q = Math.max(-t, 0), slack = cap - u;
    const balance = t + u;
    const lossOK = u >= 0 && u <= cap;
    const balanceOK = balance === target;
    return { d, p, q, slack, balance, lossOK, balanceOK, feasible: lossOK && balanceOK, score: u - t };
  }

  function checkChallenge(result) {
    challenge.update({ caseIndex, t, ...result });
  }

  function resetPlan() {
    u = 0;
    t = cases[caseIndex].target;
    trials = 0;
    feasibleTrials = 0;
    draw();
  }

  function randomPlan() {
    u = rnd(LOSS_MIN / STEP, LOSS_MAX / STEP) * STEP;
    t = rnd(0, 1) ? cases[caseIndex].target - u : rnd(TRADE_MIN / STEP, TRADE_MAX / STEP) * STEP;
    trials++;
    if (evaluate().feasible) feasibleTrials++;
    draw();
  }

  function drawGraph({ cap, target }) {
    const x = value => 40 + (value - LOSS_MIN) * 50;
    const y = value => 112 - value * 20;
    const line = (a, b, c, d, stroke, width = 1, dash) => s('line', {
      x1: x(a), y1: y(b), x2: x(c), y2: y(d), stroke, 'stroke-width': width, 'stroke-dasharray': dash,
    });
    const label = (left, top, text, anchor = 'middle') => s('text', {
      x: left, y: top, fill: '#b2bdd9', 'font-size': 15, 'text-anchor': anchor,
    }, text);
    const grid = [];
    for (let i = LOSS_MIN; i <= LOSS_MAX; i++) {
      grid.push(line(i, TRADE_MIN, i, TRADE_MAX, i === 0 ? C.muted : C.line), label(x(i), 210, num(i)));
    }
    for (let i = TRADE_MIN; i <= TRADE_MAX; i += 2) {
      grid.push(line(LOSS_MIN, i, LOSS_MAX, i, i === 0 ? C.muted : C.line), label(28, y(i) + 5, num(i), 'end'));
    }
    graph.setAttribute('aria-label', `Balance line t = ${target} minus u. Feasible loss is 0 to ${cap}. Your plan is u = ${num(u)}, t = ${num(t)}.`);
    graph.replaceChildren(...grid,
      label(40, 18, 'Net trade or transfer (t)', 'start'), label(340, 225, 'Loss (u)', 'end'),
      line(LOSS_MIN, target - LOSS_MIN, LOSS_MAX, target - LOSS_MAX, C.muted, 2, '5 5'),
      line(0, target, cap, target - cap, C.green, 4),
      s('circle', { cx: x(u), cy: y(t), r: 7, fill: C.amber, stroke: C.bg, 'stroke-width': 2 }));
  }

  function draw() {
    const model = cases[caseIndex];
    const { cap, target, incoming, outgoing } = model;
    const result = evaluate();
    const { d, p, q, slack, balance, lossOK, balanceOK, feasible, score: total } = result;
    rules.textContent = `Loss limit ${cap} · Required balance ${target}`;
    status.textContent = feasible ? '✓ Feasible' : '✗ Infeasible';
    status.style.color = feasible ? C.green : C.pink;
    limits.replaceChildren(
      h('div', {}, lossOK ? 'Loss is within the limit.' : u < 0 ? 'Loss is below zero.' : `Loss is above the limit of ${cap}.`),
      h('div', {}, balanceOK ? 'Balance holds.' : `Balance breaks. It is ${num(balance)} and must equal ${target}.`));
    score.textContent = `Score ${num(total)}`;
    trade.textContent = t === 0 ? 'No net trade or transfer' : `${t > 0 ? incoming : outgoing} ${num(Math.abs(t))}`;

    fbox(formulas, [
      [`Loss check: 0 ≤ ${num(u)} ≤ ${cap} ${lossOK ? '✓' : '✗'}`, lossOK ? C.green : C.pink],
      `Stock change d = −u = −${term(u)} = ${num(d)}`,
      `${incoming} p = ${num(p)} · ${outgoing} q = ${num(q)}`,
      `Net amount t = p − q = ${num(p)} − ${num(q)} = ${num(t)}`,
      `Unused loss s = ${cap} − ${term(u)} = ${num(slack)}`,
      [`t − d = ${num(t)} − ${term(d)} = ${num(balance)}`, balanceOK ? C.green : C.pink],
      [`u + p − q = ${num(u)} + ${num(p)} − ${num(q)} = ${num(balance)}`, balanceOK ? C.green : C.pink],
      `u + s = ${num(u)} + ${term(slack)} = ${cap}`,
      ['Score = −d − t = u − p + q', C.amber],
      [`= −${term(d)} − ${term(t)} = ${num(u)} − ${num(p)} + ${num(q)} = ${num(total)}`, C.amber],
    ]);
    stats.textContent = trials ? `Random plans ${trials} · Feasible ${feasibleTrials}` : '';
    lossControl.sync();
    tradeControl.sync();
    drawGraph(model);
    checkChallenge(result);
  }

  draw();
  return () => panel.remove();
}
