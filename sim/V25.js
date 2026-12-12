// Try it: ship the crates (transportation part 5: zero routes and two cheapest plans).
// Same case as the video: depots A (5 crates) and B (7), shops 1, 2, 3 need 4, 3, 5.
// Costs per crate: A = 3, 5, 2 and B = 4, 1, 6. Optional free shipping on A1 (3 -> 0).
// The learner sets the six route loads, sees every depot and shop check, the full bill,
// zero routes in the tree, random plans, and three self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const DEP = ['A', 'B'], SUP = [5, 7], DEM = [4, 3, 5], MAXC = 7;
  const START = [[0, 0, 5], [4, 3, 0]];
  let q = START.map(r => r.slice());
  let free = false, tries = 0, best = Infinity, flash = '', flashT = 0;

  const costs = () => [[free ? 0 : 3, 5, 2], [4, 1, 6]];
  const rname = (i, j) => DEP[i] + (j + 1);

  function evaluate() {
    const c = costs();
    const rows = q.map(r => r[0] + r[1] + r[2]);
    const cols = [0, 1, 2].map(j => q[0][j] + q[1][j]);
    const checks = [
      ...DEP.map((d, i) => ({
        ok: rows[i] === SUP[i],
        line: `Depot ${d}: ${q[i].join(' + ')} = ${rows[i]} ${rows[i] === SUP[i] ? '=' : '≠'} ${SUP[i]}`,
        why: rows[i] > SUP[i] ? `Depot ${d} sends ${rows[i]}, but has only ${SUP[i]} crates.` : `Depot ${d} sends ${rows[i]}, but must send all ${SUP[i]} crates.` })),
      ...DEM.map((n, j) => ({
        ok: cols[j] === n,
        line: `Shop ${j + 1}:  ${q[0][j]} + ${q[1][j]} = ${cols[j]} ${cols[j] === n ? '=' : '≠'} ${n}`,
        why: cols[j] > n ? `Shop ${j + 1} gets ${cols[j]}, but needs only ${n}.` : `Shop ${j + 1} gets ${cols[j]}, but needs ${n}.` })),
    ];
    let bill = 0, used = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { bill += q[i][j] * c[i][j]; if (q[i][j] > 0) used++; }
    return { c, rows, cols, checks, feasible: checks.every(k => k.ok), bill, used };
  }

  // ---------- elements ----------
  const svg = s('svg', { viewBox: '0 0 560 380', role: 'img', 'aria-label': 'Freight map: two depots on the left, three shops on the right, six routes' });
  const verdict = h('div', { 'aria-live': 'polite', style: { font: '800 1.4rem/1.2 "Segoe UI", Arial, sans-serif' } });
  const broke = h('div', { class: 'sim-note', style: { fontSize: '1rem', marginTop: '.3rem' } });
  const billEl = h('div', { style: { font: '800 1.3rem/1.35 Consolas, monospace', margin: '.55rem 0 .4rem', color: C.amber } });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const freeBtn = btn('', () => { free = !free; draw(); });

  // load table: 2 rows x 3 shops, each cell = cost tag, big value, − and +
  const cellEls = [[], []];
  const small = b => { b.style.minWidth = '2.6rem'; b.style.padding = '.3rem .5rem'; b.style.fontSize = '1.2rem'; return b; };
  const grid = h('div', { style: { display: 'grid', gridTemplateColumns: '1.8rem repeat(3, minmax(0, 1fr))', gap: '.4rem', marginTop: '.8rem', alignItems: 'stretch' } });
  grid.append(h('span'));
  DEM.forEach((n, j) => grid.append(h('div', { style: { textAlign: 'center', fontWeight: 700, color: C.amber } }, `Shop ${j + 1}`)));
  for (let i = 0; i < 2; i++) {
    grid.append(h('div', { style: { alignSelf: 'center', fontWeight: 800, fontSize: '1.3rem', color: i ? C.violet : C.cyan } }, DEP[i]));
    for (let j = 0; j < 3; j++) {
      const tag = h('div', { style: { fontSize: '.85rem', color: C.muted } });
      const val = h('div', { style: { font: '800 1.6rem/1.2 Consolas, monospace' } });
      const cell = h('div', { style: { background: C.bg, border: '1.5px solid #344264', borderRadius: '.6rem', padding: '.35rem .2rem', textAlign: 'center' } },
        tag, val,
        h('div', { style: { display: 'flex', justifyContent: 'center', gap: '.3rem', marginTop: '.25rem' } },
          small(btn('−', () => change(i, j, -1))), small(btn('+', () => change(i, j, 1)))));
      cellEls[i][j] = { cell, tag, val };
      grid.append(cell);
    }
  }

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: ship the crates for the smallest bill'),
    h('p', { class: 'sub' }, 'Depot A has 5 crates, depot B has 7. Shops 1, 2, 3 need 4, 3 and 5. Choose how many crates go on each route with − and +. Every depot must send all its crates, and every shop must get exactly what it needs.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg, grid,
        h('div', { class: 'sim-row' },
          h('span', { style: { color: C.muted, fontWeight: 600 } }, 'Plans from the video:'),
          btn('29-coin plan', () => setPlan([[0, 0, 5], [4, 3, 0]])),
          btn('Earlier plan', () => setPlan([[4, 0, 1], [0, 3, 4]]))),
        h('div', { class: 'sim-row' },
          btn('🎲 Random plan', randomPlan, 'go'),
          freeBtn,
          btn('Start again', () => { tries = 0; best = Infinity; free = false; setPlan(START); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, broke, billEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Build the earlier plan from the video: a feasible plan that costs 41 coins. (Hint: A1 = 4.)',
      check: st => !st.free && st.feasible && st.bill === 41,
      why: 'Yes: 12 + 2 + 3 + 24 = 41 coins. Route B1 has reduced cost −3, so each crate moved onto B1 saves 3 coins.' },
    { text: 'Find the cheapest feasible plan with normal prices: 29 coins.',
      check: st => !st.free && st.feasible && st.bill === 29,
      why: 'Right! A3 5, B1 4, B2 3. Only 3 routes carry crates, so B3 stays in the tree with zero crates: a degenerate basis.' },
    { text: 'Turn ON free shipping on A1. Find a DIFFERENT 29-coin plan that sends crates on A1.',
      check: st => st.free && st.feasible && st.bill === 29 && st.q[0][0] > 0,
      why: 'Excellent! Two different plans, the same lowest bill: alternative optimal solutions. A1 now has reduced cost 0, so crates on A1 do not change the bill.' },
  ]);

  // ---------- map geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600, F = NARROW ? 1.4 : 1;
  const DP = [[92, 112], [92, 272]], SP = [[468, 70], [468, 190], [468, 310]];
  const T = (tx, ty, str, fill, size = 14, weight = 700, anchor = 'middle', mono = false) =>
    s('text', { x: tx, y: ty, fill, 'font-size': size * F, 'font-weight': weight, 'text-anchor': anchor,
      'font-family': mono ? 'Consolas, monospace' : '"Segoe UI", Arial, sans-serif',
      stroke: C.card, 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, str);

  function drawMap(ev) {
    const k = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const [x1, y1] = DP[i], [x2, y2] = SP[j], v = q[i][j], col = i ? C.violet : C.cyan;
      k.push(s('line', { x1, y1, x2, y2, stroke: v > 0 ? col : C.muted, 'stroke-width': v > 0 ? 3 + v * 1.4 : 2,
        'stroke-opacity': v > 0 ? 0.9 : 0.45, 'stroke-dasharray': v > 0 ? null : '7 6', 'stroke-linecap': 'round' }));
    }
    // route labels: A at 30 % of the way, B at 70 %, so they never collide
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const t = i ? 0.7 : 0.3, [x1, y1] = DP[i], [x2, y2] = SP[j], v = q[i][j];
      const lx = x1 + t * (x2 - x1), ly = y1 + t * (y2 - y1) + 5;
      const col = v > 0 ? (i ? C.violet : C.cyan) : C.muted;
      k.push(T(lx, ly, `${rname(i, j)}: ${v}×${ev.c[i][j]}`, col, 14, 700, 'middle', true));
    }
    DP.forEach(([x, y], i) => {
      const col = i ? C.violet : C.cyan, ok = ev.rows[i] === SUP[i];
      k.push(s('circle', { cx: x, cy: y, r: 34, fill: C.bg, stroke: col, 'stroke-width': 3 }),
        T(x, y + 9, DEP[i], col, 26, 800),
        T(x, y - 44, `has ${SUP[i]}`, C.ink, 14, 700),
        T(x, y + 58, `sends ${ev.rows[i]} ${ok ? '✓' : '✗'}`, ok ? C.green : C.pink, 14, 700));
    });
    SP.forEach(([x, y], j) => {
      const ok = ev.cols[j] === DEM[j];
      k.push(s('rect', { x: x - 8, y: y - 30, width: 84, height: 60, rx: 10, fill: C.bg, stroke: C.amber, 'stroke-width': 2.5 }),
        T(x + 34, y - 8, `Shop ${j + 1}`, C.amber, 14, 800),
        T(x + 34, y + 12, `needs ${DEM[j]}`, C.ink, 14, 600),
        T(x + 34, y + 46, `gets ${ev.cols[j]} ${ok ? '✓' : '✗'}`, ok ? C.green : C.pink, 14, 700));
    });
    svg.replaceChildren(...k);
  }

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(i, j, d) {
    const v = q[i][j] + d;
    if (v < 0) return warn('No negative crates! Zero is the smallest load.');
    if (v > MAXC) return warn('No route can carry more than 7 crates here.');
    q[i][j] = v; flash = ''; draw();
  }
  function setPlan(p) { q = p.map(r => r.slice()); flash = ''; draw(); }
  function randomPlan() {
    const a = rnd(0, 4), b = rnd(0, Math.min(3, 5 - a));
    q = [[a, b, 5 - a - b], [4 - a, 3 - b, a + b]];
    tries++;
    const ev = evaluate();
    best = Math.min(best, ev.bill);
    flash = ''; draw();
  }

  function draw() {
    const ev = evaluate();
    drawMap(ev);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const e = cellEls[i][j], v = q[i][j], isFree = free && i === 0 && j === 0;
      e.tag.textContent = `${rname(i, j)} · ${ev.c[i][j]} coin${ev.c[i][j] === 1 ? '' : 's'}${isFree ? ' (free)' : ''}`;
      e.tag.style.color = isFree ? C.green : C.muted;
      e.val.textContent = v;
      e.val.style.color = v > 0 ? (i ? C.violet : C.cyan) : C.muted;
      e.cell.style.borderColor = v > 0 ? (i ? C.violet : C.cyan) : '#344264';
    }
    freeBtn.textContent = `Free shipping on A1: ${free ? 'ON' : 'OFF'}`;
    freeBtn.style.borderColor = free ? C.green : '';
    freeBtn.style.color = free ? C.green : '';

    verdict.textContent = ev.feasible ? '✓ FEASIBLE' : '✗ NOT FEASIBLE';
    verdict.style.color = ev.feasible ? C.green : C.pink;
    const bad = ev.checks.filter(k => !k.ok).map(k => k.why);
    broke.textContent = ev.feasible ? 'Every depot sends all its crates, and every shop gets exactly what it needs.' : bad.join(' ');
    broke.style.color = ev.feasible ? '#b2bdd9' : C.pink;
    billEl.textContent = ev.feasible ? `Bill: ${ev.bill} coins` : `Bill: ${ev.bill} coins, but this plan breaks a limit`;
    billEl.style.color = ev.feasible ? C.amber : C.muted;

    const lines = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++)
      lines.push([`${rname(i, j)}: ${q[i][j]} × ${ev.c[i][j]} = ${q[i][j] * ev.c[i][j]}`, q[i][j] > 0 ? C.amber : C.muted]);
    const parts = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) parts.push(q[i][j] * ev.c[i][j]);
    lines.push([`Bill = ${parts.join(' + ')} = ${ev.bill}`, C.amber]);
    lines.push(...ev.checks.map(k => [`${k.ok ? '✓' : '✗'} ${k.line}`, k.ok ? C.green : C.pink]));
    if (ev.feasible) lines.push([`Shortcut: 29 + ${free ? 0 : 3}×A1 + 8×A2 = 29 + ${(free ? 0 : 3) * q[0][0]} + ${8 * q[0][1]} = ${ev.bill}`, C.violet]);
    fbox(box, lines);

    note.style.color = flash ? C.pink : '';
    if (flash) note.textContent = flash;
    else if (!ev.feasible) note.textContent = 'Fix the red checks first. A plan must satisfy every depot and every shop.';
    else {
      let t = ev.bill === 29
        ? 'Cheapest possible: 29 coins! No unused route has a negative reduced cost (A1: ' + (free ? '0' : '+3') + ', A2: +8).'
        : `Allowed, but not cheapest. Each crate on A1 adds ${free ? 0 : 3} coins, each crate on A2 adds 8 coins.`;
      if (ev.used < 4) t += ` Only ${ev.used} routes carry crates, but a tree for 5 sites needs 4 links: one basic route stays at zero (degenerate basis).`;
      if (free && ev.bill === 29 && q[0][0] > 0) t += ' This is a second cheapest plan: same bill, different routes.';
      note.textContent = t;
    }
    stats.textContent = tries
      ? `Random plans: ${tries} · cheapest found: ${best} coins.`
      : 'Press “Random plan” to try many feasible plans fast.';

    chal.update({ q, free, feasible: ev.feasible, bill: ev.bill });
  }

  draw();
  return () => { clearTimeout(flashT); };
}
