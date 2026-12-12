export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const MAX = 10;
  const TARGET = 6;
  const RAY_START = 2;
  const COST_TICKS_PER_COIN = 6; // Includes half-coin bowls and corner costs in thirds.
  const lentilColor = '#fb923c';
  let x = 3, y = 3, proteinTarget = TARGET, fibreTarget = TARGET;
  let lineCost = 15, trials = 0, feasibleTrials = 0;
  let dragPointer = null;
  const events = new AbortController();

  function slider(label, color, min, max, step, change) {
    const value = h('strong', { style: { color, textAlign: 'right' } });
    const input = h('input', {
      type: 'range', min, max, step, 'aria-label': label,
      style: { width: '100%', height: '44px', margin: 0, accentColor: color },
      oninput: e => change(Number(e.target.value)),
    });
    const row = h('label', { style: { display: 'grid', gridTemplateColumns: '1fr auto', columnGap: '.4rem' } },
      h('span', {}, label), value, input);
    input.style.gridColumn = '1 / -1';
    return {
      row,
      sync(n, display = `${fmt(n)}`) {
        input.value = n;
        value.textContent = display;
        input.setAttribute('aria-valuetext', display);
      },
    };
  }

  const lentils = slider('Lentil scoops (x)', lentilColor, 0, MAX, .5, n => setBowl(n, y));
  const oats = slider('Oat scoops (y)', C.cyan, 0, MAX, .5, n => setBowl(x, n));
  const protein = slider('Protein target', C.violet, 1, MAX, 1, n => setTargets(n, fibreTarget));
  const fibre = slider('Fibre target', C.green, 1, MAX, 1, n => setTargets(proteinTarget, n));
  const costLine = slider('Cost line', C.amber, 0, 5 * MAX * COST_TICKS_PER_COIN, 1, n => {
    lineCost = n / COST_TICKS_PER_COIN;
    draw();
  });
  const ray = slider('Extra lentil scoops (t)', C.cyan, 0, MAX - RAY_START, .5, n => setBowl(RAY_START + n, RAY_START));

  const svg = s('svg', { viewBox: '0 0 380 344', role: 'img', 'aria-label': 'Graph of bowls, the feasible region, the cost line and the video ray',
    style: { cursor: 'crosshair' } });
  const verdict = h('div', { role: 'status', style: { fontSize: '1.1rem', fontWeight: 700 } });
  const bowlMath = h('div');
  const lineNote = h('div', { class: 'sim-note' });
  const rayNote = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const challengePanel = h('div');
  const preset = (a, b) => btn(`(${a}, ${b})`, () => setBowl(a, b));
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: find the cheapest school lunch'),
    h('p', { class: 'sub' }, 'Lentils cost 3 coins a scoop and oats cost 2. Drag the bowl or use the sliders to meet both targets for as few coins as possible.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, svg,
          h('p', { class: 'sim-note' }, 'Mint shows allowed bowls and continues past the graph. The gold dashes show equal cost. The blue arrow is the video ray.'),
          lentils.row, oats.row,
          h('div', { class: 'sim-row' }, h('strong', {}, 'Video bowls'),
            preset(1, 3), preset(3, 3), preset(0, 6), preset(2, 2), preset(6, 0)),
          h('div', { class: 'sim-row' }, btn('Random bowl', randomBowl, 'go')),
          stats),
        h('div', { class: 'sim-card' }, h('h3', { style: { marginTop: 0 } }, 'Your bowl'), bowlMath)),
      h('div', {},
        h('div', { class: 'sim-card' },
          protein.row, fibre.row,
          btn('Restore video targets', () => setTargets(TARGET, TARGET)),
          h('hr', { style: { border: 0, borderTop: `1px solid ${C.line}`, margin: '1rem 0' } }),
          costLine.row, lineNote),
        h('div', { class: 'sim-card' },
          h('h3', { style: { marginTop: 0 } }, 'Follow the video ray'),
          h('p', { class: 'sim-note' }, 'Start at (2, 2). Keep 2 oat scoops and add lentils. The arrow keeps going past the graph.'),
          btn('Start at (2, 2)', () => setBowl(RAY_START, RAY_START)), ray.row, rayNote),
        h('div', { class: 'sim-card' }, challengePanel))));
  root.append(app);

  const challenge = challenges(challengePanel, [
    { text: 'With both targets at 6, find a bowl that has enough fibre but too little protein.',
      check: st => st.videoTargets && st.fibre >= TARGET && st.protein < TARGET,
      why: 'Yes! For example, (1, 3) has 7 fibre units and only 5 protein units.' },
    { text: 'With both targets at 6, slide the gold line down to the lowest cost that still touches the mint region.',
      check: st => st.videoTargets && st.lineCost === 10,
      why: 'Yes! The 10-coin line touches at (2, 2). Slide lower and the line misses every allowed bowl.' },
    { text: 'With both targets at 6, move along the video ray to a bowl that costs 16 coins.',
      check: st => st.videoTargets && st.t === 2,
      why: 'Right! Two extra lentil scoops give (4, 2). Both targets still pass and 10 + 3 × 2 = 16 coins.' },
  ]);

  function evaluate() {
    const p = 2 * x + y;
    const f = x + 2 * y;
    const cost = 3 * x + 2 * y;
    return { protein: p, fibre: f, cost, feasible: p >= proteinTarget && f >= fibreTarget,
      videoTargets: proteinTarget === TARGET && fibreTarget === TARGET,
      t: y === RAY_START && x >= RAY_START ? x - RAY_START : null, lineCost };
  }

  function setBowl(a, b, random = false) {
    x = a;
    y = b;
    lineCost = 3 * x + 2 * y;
    if (random) {
      trials++;
      if (evaluate().feasible) feasibleTrials++;
    }
    draw();
  }

  function setTargets(p, f) {
    proteinTarget = p;
    fibreTarget = f;
    trials = 0;
    feasibleTrials = 0;
    draw();
  }

  function randomBowl() {
    setBowl(rnd(0, MAX * 2) / 2, rnd(0, MAX * 2) / 2, true);
  }

  const LEFT = 38, RIGHT = 357, TOP = 33, BOTTOM = 291;
  const px = a => LEFT + a / MAX * (RIGHT - LEFT);
  const py = b => BOTTOM - b / MAX * (BOTTOM - TOP);
  const points = coords => coords.map(([a, b]) => `${px(a)},${py(b)}`).join(' ');
  const line = (a, b, c, d, stroke, attrs = {}) =>
    s('line', { x1: px(a), y1: py(b), x2: px(c), y2: py(d), stroke, ...attrs });
  const label = (a, b, text, fill = C.ink, anchor = 'middle') =>
    s('text', { x: a, y: b, fill, 'text-anchor': anchor, 'font-size': 15, 'font-weight': 650 }, text);

  function corners() {
    const a = (2 * proteinTarget - fibreTarget) / 3;
    const b = (2 * fibreTarget - proteinTarget) / 3;
    const edge = [[0, Math.max(proteinTarget, fibreTarget / 2)]];
    if (a > 0 && b > 0) edge.push([a, b]);
    edge.push([Math.max(proteinTarget / 2, fibreTarget), 0]);
    return edge;
  }

  function drawGraph(edge, feasible) {
    const graph = [s('polygon', { points: points([...edge, [MAX, 0], [MAX, MAX], [0, MAX]]),
      fill: C.green, 'fill-opacity': .20 })];

    for (let i = 0; i <= MAX; i += 2) {
      graph.push(line(0, i, MAX, i, i ? C.line : C.muted), line(i, 0, i, MAX, i ? C.line : C.muted));
      graph.push(label(px(i), BOTTOM + 20, i, C.ink));
      if (i) graph.push(label(LEFT - 9, py(i) + 5, i, C.ink, 'end'));
    }
    graph.push(
      label(LEFT, 19, '↑ Oat scoops (y)', C.cyan, 'start'),
      label(RIGHT, 336, 'Lentil scoops (x) →', lentilColor, 'end'),
      line(0, proteinTarget, proteinTarget / 2, 0, C.violet, { 'stroke-width': 2.5 }),
      line(0, fibreTarget / 2, fibreTarget, 0, C.green, { 'stroke-width': 2.5 }),
      s('polyline', { points: points(edge), fill: 'none', stroke: C.green, 'stroke-width': 4 }),
      ...edge.map(([a, b]) => s('circle', { cx: px(a), cy: py(b), r: 4.5, fill: C.green, stroke: C.bg })),
      line(RAY_START, RAY_START, MAX, RAY_START, C.cyan, { 'stroke-width': 2, 'stroke-dasharray': '3 4' }),
      s('path', { d: `M ${RIGHT - 7} ${py(RAY_START) - 5} l 9 5 -9 5`, fill: 'none', stroke: C.cyan, 'stroke-width': 2 }));

    const from = Math.max(0, (lineCost - 2 * MAX) / 3);
    const to = Math.min(MAX, lineCost / 3);
    if (from < to) {
      graph.push(line(from, (lineCost - 3 * from) / 2, to, (lineCost - 3 * to) / 2, C.amber,
        { 'stroke-width': 2.5, 'stroke-dasharray': '8 5' }));
    } else {
      graph.push(s('circle', { cx: px(from), cy: py((lineCost - 3 * from) / 2), r: 11,
        fill: 'none', stroke: C.amber, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
    }
    graph.push(s('circle', { cx: px(x), cy: py(y), r: 7, fill: feasible ? C.amber : C.pink, stroke: C.ink, 'stroke-width': 2 }));
    svg.replaceChildren(...graph);
  }

  const snap = n => Math.max(0, Math.min(MAX, Math.round(n * 2) / 2));
  function placeBowl(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    const a = snap((local.x - LEFT) * MAX / (RIGHT - LEFT));
    const b = snap((BOTTOM - local.y) * MAX / (BOTTOM - TOP));
    setBowl(a, b);
  }

  const listener = { signal: events.signal };
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || dragPointer !== null) return;
    dragPointer = event.pointerId;
    svg.setPointerCapture(dragPointer);
    placeBowl(event);
  }, listener);
  svg.addEventListener('pointermove', event => {
    if (event.pointerId === dragPointer) placeBowl(event);
  }, listener);
  svg.addEventListener('lostpointercapture', event => {
    if (event.pointerId === dragPointer) dragPointer = null;
  }, listener);
  challengePanel.addEventListener('click', () => challenge.update(evaluate()), listener);

  function draw() {
    const st = evaluate();
    const edge = corners();
    const minimum = Math.min(...edge.map(([a, b]) => 3 * a + 2 * b));
    const proteinOk = st.protein >= proteinTarget;
    const fibreOk = st.fibre >= fibreTarget;
    const missed = [proteinOk ? null : 'protein', fibreOk ? null : 'fibre'].filter(Boolean);

    drawGraph(edge, st.feasible);
    verdict.style.color = st.feasible ? C.green : C.pink;
    verdict.textContent = st.feasible ? `Feasible · ${fmt(st.cost)} coins` : `Not feasible · ${missed.join(' and ')} too low · ${fmt(st.cost)} coins`;
    fbox(bowlMath, [
      [`Cost = 3 × ${fmt(x)} + 2 × ${fmt(y)}`, C.amber],
      [`     = ${fmt(3 * x)} + ${fmt(2 * y)} = ${fmt(st.cost)} coins`, C.amber],
      [`Protein = 2 × ${fmt(x)} + ${fmt(y)} = ${fmt(st.protein)}`, C.violet],
      [`${fmt(st.protein)} ${proteinOk ? '≥' : '<'} ${proteinTarget} · ${proteinOk ? 'Target met' : 'Too low'}`, proteinOk ? C.green : C.pink],
      [`Fibre = ${fmt(x)} + 2 × ${fmt(y)} = ${fmt(st.fibre)}`, C.green],
      [`${fmt(st.fibre)} ${fibreOk ? '≥' : '<'} ${fibreTarget} · ${fibreOk ? 'Target met' : 'Too low'}`, fibreOk ? C.green : C.pink],
    ]);

    const gap = lineCost - minimum;
    lineNote.textContent = Math.abs(gap) < 1e-9 ? 'The line just touches the region. This is the lowest cost.'
      : gap < 0 ? 'The line misses the region. No allowed bowl costs this little.'
      : 'The line crosses the region. Try sliding it lower.';
    rayNote.textContent = st.t === null ? 'Use the ray slider to put your bowl on the arrow.'
      : `Cost on the ray = 10 + 3 × ${fmt(st.t)} = ${fmt(st.cost)} coins.`;

    lentils.sync(x);
    oats.sync(y);
    protein.sync(proteinTarget);
    fibre.sync(fibreTarget);
    costLine.sync(Math.round(lineCost * COST_TICKS_PER_COIN), `${fmt(lineCost)} coins`);
    ray.sync(st.t ?? 0, st.t === null ? 'Bowl off ray' : fmt(st.t));
    stats.textContent = trials ? `Random bowls at these targets: ${feasibleTrials} of ${trials} allowed.` : '';
    challenge.update(st);
  }

  draw();
  return () => {
    events.abort();
    app.remove();
  };
}
