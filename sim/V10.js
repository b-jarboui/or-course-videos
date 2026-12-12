// Try it: solve simplex bases in the bakery and the print shop.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const bakery = {
    vars: ['x', 'y', 's1', 's2', 's3'],
    products: ['Standard trays', 'Rich trays'],
    limits: ['Standard dough', 'Rich dough', 'Mixer'],
    caps: [4, 3, 5],
    rates: [3, 2],
  };
  const printShop = {
    vars: ['p', 'q', 'u1', 'u2', 'u3'],
    products: ['Plain posters', 'Colour posters'],
    limits: ['Plain paper', 'Colour paper', 'Printer'],
    caps: [3, 2, 4],
    rates: [2, 3],
  };
  const pairs = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]];
  let model = bakery;
  let zero = [0, 1];
  let trials = 0;
  let allowed = 0;

  function solve() {
    const [a, b, total] = model.caps;
    // Setting a variable to zero places the plan on its boundary line.
    const lines = [[1, 0, 0], [0, 1, 0], [1, 0, a], [0, 1, b], [1, 1, total]];
    const [[ax, ay, ar], [bx, by, br]] = zero.map(i => lines[i]);
    const det = ax * by - ay * bx;
    if (det === 0) return null;

    const x = (ar * by - ay * br) / det;
    const y = (ax * br - ar * bx) / det;
    const slack = [a - x, b - y, total - (x + y)];
    const hotelShort = model === bakery && hotel.checked && x + y < 2;
    const feasible = x >= 0 && y >= 0 && slack.every(value => value >= 0) && !hotelShort;
    return { x, y, slack, hotelShort, feasible };
  }

  const select = label => h('select', {
    'aria-label': label,
    style: { minHeight: '44px', minWidth: '6rem', font: 'inherit', color: C.ink, background: C.bg, borderRadius: '.5rem', padding: '0 .5rem' },
  });
  const first = select('First variable to set to zero');
  const second = select('Second variable to set to zero');
  const hotel = h('input', { type: 'checkbox', onchange: draw, style: { width: '1.2rem', height: '1.2rem', accentColor: C.cyan, flexShrink: 0 } });
  const hotelRow = h('label', { class: 'sim-row', style: { minHeight: '44px', cursor: 'pointer' } }, hotel, 'Check hotel order (at least 2 trays)');
  const status = h('div', { role: 'status' });
  const basics = h('div', { class: 'sim-row' });
  const work = h('div', { style: { marginTop: '.8rem' } });
  const stats = h('div', { class: 'sim-note' });
  const challengeBox = h('div');
  const graph = s('svg', { viewBox: '0 0 360 310', role: 'img', style: { touchAction: 'auto', maxWidth: '490px', margin: '.5rem auto 0' } });

  function choose(next) {
    zero = next;
    draw();
  }

  first.addEventListener('change', () => choose([+first.value, zero[1]]));
  second.addEventListener('change', () => choose([zero[0], +second.value]));

  function changeCase(next) {
    model = next;
    hotel.checked = false;
    hotelRow.style.display = model === bakery ? '' : 'none';
    trials = 0;
    allowed = 0;
    choose([0, 1]);
  }

  function randomChoice() {
    zero = pairs[rnd(0, pairs.length - 1)];
    trials++;
    if (solve()?.feasible) allowed++;
    draw();
  }

  const bakeryButton = btn('Bakery', () => changeCase(bakery));
  const printButton = btn('Print shop', () => changeCase(printShop));
  const overloadButton = btn('', () => choose([2, 3]));
  const pivotButton = btn('', () => choose([1, 2]));
  const app = h('div', { class: 'sim' },
    h('h2', {}, 'Try it: solve a simplex basis'),
    h('p', { class: 'sub' }, 'Set two variables to zero. The other three are basic. Solve the equations, then check what fits.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', role: 'group', 'aria-label': 'Case' }, bakeryButton, printButton),
        h('div', { class: 'sim-row' }, h('strong', {}, 'Set to zero'), first, second),
        basics,
        h('div', { style: { marginTop: '.8rem' } }, status),
        h('div', { class: 'sim-row' },
          btn('All slack', () => choose([0, 1])),
          overloadButton, pivotButton),
        h('div', { class: 'sim-row' }, btn('Random choice', randomChoice, 'go')),
        hotelRow, stats),
      h('div', {},
        h('div', { class: 'sim-card' }, work),
        h('div', { class: 'sim-card' }, challengeBox),
        h('div', { class: 'sim-card' }, graph,
          h('div', { class: 'sim-note' }, 'Green area = feasible plans. The dot shows the result of your choice.')))));
  root.append(app);

  const chal = challenges(challengeBox, [
    { text: 'In the bakery, find a basis that meets both dough limits and overloads the mixer by 2 trays.',
      check: result => model === bakery && result?.slack[2] === -2 && result.slack[0] === 0 && result.slack[1] === 0,
      why: 'Right. Both dough slacks are zero. The mixer has room for 5, so 4 + 3 trays leave s3 = 5 − 7 = −2.' },
    { text: 'In the bakery, start with all slack. Swap x in and s1 out. Find the new feasible corner.',
      check: result => model === bakery && result?.feasible && result.x === 4 && result.y === 0,
      why: 'Yes. With y and s1 at zero, x = 4. Standard dough runs out first, and the mixer still has 1 space.' },
    { text: 'In the print shop, find a feasible basis that fills the printer and earns 10 coins.',
      check: result => model === printShop && result?.feasible && result.slack[2] === 0 && result.x * 2 + result.y * 3 === 10,
      why: 'Yes. Two plain and two colour posters fill the printer. They earn 2 × 2 + 3 × 2 = 10 coins.' },
  ]);
  challengeBox.addEventListener('click', () => chal.update(solve()));

  function drawGraph(result) {
    const [a, b, cap] = model.caps;
    const max = cap + 1;
    const px = x => 38 + 298 * x / max;
    const py = y => 260 - 232 * y / max;
    const hotelOn = model === bakery && hotel.checked;
    const line = (x1, y1, x2, y2, stroke, width = 1) => s('line', {
      x1: px(x1), y1: py(y1), x2: px(x2), y2: py(y2), stroke, 'stroke-width': width,
    });
    const label = (x, y, text, anchor = 'middle') => s('text', {
      x, y, fill: C.ink, 'font-size': 15, 'text-anchor': anchor,
    }, text);
    const corners = hotelOn
      ? [[2, 0], [a, 0], [a, cap - a], [cap - b, b], [0, b], [0, 2]]
      : [[0, 0], [a, 0], [a, cap - a], [cap - b, b], [0, b]];
    const nodes = [s('polygon', {
      points: corners.map(([x, y]) => `${px(x)},${py(y)}`).join(' '), fill: C.green, 'fill-opacity': .24,
    })];
    for (let i = 0; i <= max; i++) {
      nodes.push(line(i, 0, i, max, i === 0 ? C.muted : C.line), line(0, i, max, i, i === 0 ? C.muted : C.line),
        label(px(i), 280, i));
      if (i > 0) nodes.push(label(28, py(i) + 5, i, 'end'));
    }
    nodes.push(line(a, 0, a, max, C.cyan, 2), line(0, b, max, b, C.amber, 2),
      line(0, cap, cap, 0, C.violet, 2),
      label(px(max), 302, model.products[0], 'end'), label(px(0), 16, model.products[1], 'start'));
    if (hotelOn) nodes.push(line(0, 2, 2, 0, C.muted, 2));
    if (result) nodes.push(s('circle', {
      cx: px(result.x), cy: py(result.y), r: 8, fill: result.feasible ? C.green : C.pink, stroke: C.bg, 'stroke-width': 2,
    }));
    graph.setAttribute('aria-label', result
      ? `${model.products[0]} across, ${model.products[1]} up. Plan (${result.x}, ${result.y}), ${result.feasible ? 'feasible' : 'infeasible'}.`
      : 'Feasible region. This choice gives no point.');
    graph.replaceChildren(...nodes);
  }

  function draw() {
    const { vars, products, caps, limits, rates } = model;
    const [xName, yName, s1, s2, s3] = vars;
    const [a, b, cap] = caps;
    const [rateX, rateY] = rates;
    const result = solve();
    [[bakeryButton, bakery], [printButton, printShop]].forEach(([button, option]) => {
      const active = model === option;
      button.setAttribute('aria-pressed', active);
      button.classList.toggle('go', active);
    });
    [first, second].forEach((control, i) => {
      control.replaceChildren(...vars.map((name, j) => h('option', { value: j, disabled: j === zero[1 - i] }, name)));
      control.value = zero[i];
    });
    basics.replaceChildren(h('strong', {}, 'Basic variables'), ...vars.filter((_, i) => !zero.includes(i)).map(name => pill(name)));
    overloadButton.textContent = model === bakery ? 'Use both dough limits' : 'Use all the paper';
    pivotButton.textContent = `Pivot ${xName} in, ${s1} out`;
    stats.textContent = `Random choices: ${trials} tried, ${allowed} feasible when tested.`;
    drawGraph(result);

    const constraints = [`${xName} = 0`, `${yName} = 0`, `${xName} = ${a}`, `${yName} = ${b}`, `${xName} + ${yName} = ${cap}`];
    const fixed = zero.map(i => constraints[i]).join(' and ');
    const heading = (message, color) => h('strong', { style: { color, fontSize: '1.25rem' } }, message);
    if (!result) {
      status.replaceChildren(heading('No valid basis', C.pink), h('div', { class: 'sim-note' }, 'Choose a different pair.'));
      fbox(work, [`Your choice requires ${fixed}.`, 'These equations conflict, so there is no solution.']);
      return;
    }

    const { x, y, slack, feasible, hotelShort } = result;
    const total = x + y;
    const used = [x, y, total];
    const broken = limits.flatMap((name, i) => slack[i] < 0 ? [`${name}: ${used[i]} used, room for ${caps[i]}.`] : []);
    if (hotelShort) broken.push(`Hotel order: ${total} trays made, at least 2 needed.`);
    status.replaceChildren(heading(feasible ? 'Feasible' : 'Infeasible', feasible ? C.green : C.pink),
      h('div', {}, `${products[0]}: ${x} · ${products[1]}: ${y}`),
      h('div', { class: 'sim-note' }, feasible ? 'Every limit passes.' : broken.join(' ')));
    fbox(work, [
      `Fix ${fixed}.`,
      `Solve for ${xName} = ${x} and ${yName} = ${y}.`,
      ...slack.map((value, i) => {
        const use = i === 2 ? `(${x} + ${y})` : used[i];
        const equation = [`${xName} + ${s1}`, `${yName} + ${s2}`, `${xName} + ${yName} + ${s3}`][i];
        return [`${equation} = ${caps[i]}\n${vars[i + 2]} = ${caps[i]} − ${use} = ${value} (${value < 0 ? 'over limit' : 'unused'})`, value < 0 ? C.pink : C.ink];
      }),
      ...(model === bakery && hotel.checked ? [[`Hotel: ${x} + ${y} = ${total} ${hotelShort ? '<' : '≥'} 2`, hotelShort ? C.pink : C.green]] : []),
      [`Coins = ${rateX} × ${x} + ${rateY} × ${y} = ${rateX * x + rateY * y}`, C.amber],
    ]);
    chal.update(result);
  }

  draw();
  return () => { app.remove(); };
}
