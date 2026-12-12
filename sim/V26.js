// Try it: assign every repair in the least time (Hungarian method).
// Same cases as the video. Repairs: A 4,1,3 · B 2,0,5 · C 3,2,2 hours (best 5, diagonal 6).
// Deliveries: D 5,8,6 · E 7,4,9 · F 6,7,3 minutes (best 12).
// The learner taps cells to place name cards, sees the row/column rules, the real total with its sum,
// steps through the reduced tables (rows, columns, shift), tries random plans and solves 3 challenges.
export default function mount(root, kit) {
  const { h, C, btn, fbox, challenges } = kit;

  const CASES = {
    repairs: {
      title: 'Repairs', people: ['A', 'B', 'C'], who: 'Technician', task: 'Repair', unit: 'hours', best: 5,
      rowCol: [C.cyan, C.pink, C.violet],
      stages: [
        { name: 'Original bids', removed: 0, m: [[4, 1, 3], [2, 0, 5], [3, 2, 2]],
          say: 'The original bids, in hours.' },
        { name: 'After rows', removed: 3, m: [[3, 0, 2], [2, 0, 5], [1, 0, 0]],
          say: 'Each row lost its smallest bid: A −1, B −0, C −2. Every plan lost 3 hours.' },
        { name: 'After columns', removed: 4, m: [[2, 0, 2], [1, 0, 5], [0, 0, 0]],
          say: 'Column 1 lost its smallest number, 1. Columns 2 and 3 already had a zero. Removed 3 + 1 = 4.' },
        { name: 'After shift', removed: 5, m: [[1, 0, 1], [0, 0, 4], [0, 1, 0]],
          say: 'Lines on row C and column 2. Smallest uncovered = 1: subtract it from uncovered cells, add it at C2. Removed 4 + 1 = 5.' },
      ],
    },
    deliveries: {
      title: 'Deliveries', people: ['D', 'E', 'F'], who: 'Driver', task: 'Delivery', unit: 'minutes', best: 12,
      rowCol: [C.cyan, C.pink, C.violet],
      stages: [
        { name: 'Original times', removed: 0, m: [[5, 8, 6], [7, 4, 9], [6, 7, 3]],
          say: 'The original driving times, in minutes.' },
        { name: 'After rows', removed: 12, m: [[0, 3, 1], [3, 0, 5], [3, 4, 0]],
          say: 'Each row lost its smallest time: D −5, E −4, F −3. Every plan lost 12 minutes.' },
        { name: 'After columns', removed: 12, m: [[0, 3, 1], [3, 0, 5], [3, 4, 0]],
          say: 'Every column already had a zero, so nothing changed. Zeros D1, E2, F3 are independent: no lines needed.' },
      ],
    },
  };

  let caseKey = 'repairs', stage = 0, cards = [-1, -1, -1];
  let tries = 0, bestFound = Infinity, seen = new Set();
  const cs = () => CASES[caseKey];
  const orig = () => cs().stages[0].m;

  function evaluate() {
    const k = cs(), placed = cards.filter(c => c >= 0).length;
    const colCount = [0, 0, 0];
    cards.forEach(c => { if (c >= 0) colCount[c]++; });
    const clash = colCount.map((n, j) => n > 1 ? j : -1).filter(j => j >= 0);
    const complete = placed === 3 && clash.length === 0;
    const total = cards.reduce((a, c, i) => a + (c >= 0 ? orig()[i][c] : 0), 0);
    const st = k.stages[stage];
    const reduced = cards.reduce((a, c, i) => a + (c >= 0 ? st.m[i][c] : 0), 0);
    return { placed, clash, complete, total, reduced, removed: st.removed };
  }

  // ---------- elements ----------
  const caseRow = h('div', { class: 'sim-row' });
  const stageRow = h('div', { class: 'sim-row' });
  const table = h('div', { style: { display: 'grid', gridTemplateColumns: '3.2rem repeat(3, minmax(0, 1fr))', gap: '.45rem', marginTop: '.4rem' } });
  const stageNote = h('div', { class: 'sim-note' });
  const verdict = h('div', { 'aria-live': 'polite', style: { font: '800 1.4rem/1.2 "Segoe UI", Arial, sans-serif' } });
  const broke = h('div', { class: 'sim-note', style: { fontSize: '1rem', marginTop: '.3rem' } });
  const totalEl = h('div', { style: { font: '800 1.3rem/1.35 Consolas, monospace', margin: '.55rem 0 .4rem' } });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: give every job to one person'),
    h('p', { class: 'sub' }, 'Tap a cell to place a name card: that person does that job. One card in every row, one card in every column. Find the smallest total time.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, caseRow, table, stageRow, stageNote,
        h('div', { class: 'sim-row' },
          btn('Diagonal plan', () => setCards([0, 1, 2])),
          btn('🎲 Random plan', randomPlan, 'go'),
          btn('Clear cards', () => setCards([-1, -1, -1])))),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, broke, totalEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Try the smallest-bid trick on the repairs: put A and B each on their own smallest bid. What breaks?',
      check: st => st.caseKey === 'repairs' && st.cards[0] === 1 && st.cards[1] === 1,
      why: 'Both land on repair 2: two cards in one column. Taking each row’s smallest bid can break the column rule.' },
    { text: 'Find the best plan for the repairs: a complete assignment of 5 hours.',
      check: st => st.caseKey === 'repairs' && st.complete && st.total === 5,
      why: 'Yes! A on repair 2, B on repair 1, C on repair 3: 1 + 2 + 2 = 5 hours. The method removed 5 hours, so no plan can cost less.' },
    { text: 'Switch to Deliveries. Find the plan of 12 minutes.',
      check: st => st.caseKey === 'deliveries' && st.complete && st.total === 12,
      why: 'Excellent! D on 1, E on 2, F on 3: 5 + 4 + 3 = 12 minutes. The row step alone made three independent zeros.' },
  ]);

  // ---------- actions ----------
  function setCase(key) { caseKey = key; stage = 0; cards = [-1, -1, -1]; draw(); }
  function setCards(p) { cards = p.slice(); draw(); }
  function tap(i, j) { cards[i] = cards[i] === j ? -1 : j; draw(); }
  function randomPlan() {
    const p = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [p[i], p[r]] = [p[r], p[i]]; }
    cards = p; tries++;
    seen.add(p.join(''));
    bestFound = Math.min(bestFound, p.reduce((a, c, i) => a + orig()[i][c], 0));
    draw();
  }

  function draw() {
    stage = Math.min(stage, cs().stages.length - 1);
    const key0 = caseKey;
    const k = cs(), st = k.stages[stage], ev = evaluate();

    caseRow.replaceChildren(
      h('span', { style: { color: C.muted, fontWeight: 600 } }, 'Case:'),
      ...Object.entries(CASES).map(([key, c]) => btn(c.title, () => { if (key !== caseKey) { tries = 0; bestFound = Infinity; seen = new Set(); setCase(key); } }, key === caseKey ? 'go' : '')));

    // table
    const kids = [h('span')];
    for (let j = 0; j < 3; j++) kids.push(h('div', { style: { textAlign: 'center', fontWeight: 700, color: C.amber, fontSize: '.95rem', alignSelf: 'end' } }, `${k.task} ${j + 1}`));
    for (let i = 0; i < 3; i++) {
      kids.push(h('div', { style: { alignSelf: 'center', fontWeight: 800, fontSize: '1.35rem', color: k.rowCol[i] } }, k.people[i]));
      for (let j = 0; j < 3; j++) {
        const v = st.m[i][j], card = cards[i] === j, clash = card && ev.clash.includes(j);
        const zero = stage > 0 && v === 0;
        const col = clash ? C.pink : card ? C.amber : zero ? C.green : C.ink;
        const b = h('button', {
          class: 'sim-btn', 'aria-label': `${k.who} ${k.people[i]}, ${k.task.toLowerCase()} ${j + 1}: ${v}`,
          onclick: () => tap(i, j),
          style: { minHeight: '64px', width: '100%', padding: '.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            font: '800 1.7rem/1.1 Consolas, monospace', color: col,
            background: clash ? 'rgba(244,114,182,.18)' : card ? 'rgba(251,191,36,.18)' : zero ? 'rgba(134,239,172,.12)' : C.bg,
            border: `${card ? 3 : 1.5}px solid ${clash ? C.pink : card ? C.amber : zero ? C.green : '#344264'}` } },
          h('span', {}, String(v)),
          card ? h('span', { style: { font: '700 .75rem/1.2 "Segoe UI", Arial, sans-serif', letterSpacing: '.05em' } }, clash ? 'CLASH' : 'CARD') : null);
        kids.push(b);
      }
    }
    table.replaceChildren(...kids);

    stageRow.replaceChildren(
      h('span', { style: { color: C.muted, fontWeight: 600 } }, 'Table:'),
      ...k.stages.map((sg, n) => btn(sg.name, () => { if (caseKey === key0) { stage = n; draw(); } }, n === stage ? 'go' : '')));
    stageNote.textContent = st.say + (stage > 0 ? ` Lower bound: no plan can cost less than ${st.removed} ${k.unit}.` : '');

    // verdict
    if (ev.clash.length) {
      verdict.textContent = '✗ BREAKS THE COLUMN RULE';
      verdict.style.color = C.pink;
      broke.textContent = ev.clash.map(j => `${k.task} ${j + 1} has two ${k.who.toLowerCase()}s.`).join(' ') + ' One card per column!';
    } else if (ev.placed < 3) {
      verdict.textContent = `${ev.placed} of 3 cards placed`;
      verdict.style.color = C.muted;
      broke.textContent = `Every ${k.who.toLowerCase()} needs exactly one card. Tap a cell in each row.`;
    } else {
      verdict.textContent = '✓ COMPLETE ASSIGNMENT';
      verdict.style.color = C.green;
      broke.textContent = 'One card in every row and in every column.';
    }
    broke.style.color = ev.clash.length ? C.pink : '#b2bdd9';
    totalEl.textContent = `Real total: ${ev.total} ${k.unit}`;
    totalEl.style.color = ev.complete ? C.amber : C.muted;

    const lines = [];
    const terms = [];
    cards.forEach((c, i) => {
      if (c < 0) return;
      lines.push([`${k.people[i]} on ${k.task.toLowerCase()} ${c + 1}: ${orig()[i][c]} ${k.unit}`, k.rowCol[i]]);
      terms.push(orig()[i][c]);
    });
    if (terms.length) lines.push([`Real total = ${terms.join(' + ')} = ${ev.total}`, C.amber]);
    if (stage > 0 && ev.complete) {
      const red = cards.map((c, i) => c >= 0 ? st.m[i][c] : null).filter(v => v !== null);
      lines.push([`In this table: ${red.join(' + ')} = ${ev.reduced}`, C.green]);
      lines.push([`Reduced + removed = ${ev.reduced} + ${st.removed} = ${ev.reduced + st.removed}`, C.green]);
    }
    if (!lines.length) lines.push(['Tap a cell to place the first card.', C.muted]);
    fbox(box, lines);

    let t = '';
    if (ev.complete) {
      if (ev.total === k.best) t = `Best possible: ${k.best} ${k.unit}! It equals the ${k.unit} the method removed, so no plan beats it.`;
      else t = `${ev.total - k.best} ${k.unit} more than the best plan (${k.best}). Can you find it?`;
      if (stage > 0 && ev.reduced === 0) t += ' All cards sit on zeros.';
      if (stage > 0) t += ' Always add the ORIGINAL numbers, never the reduced ones.';
    } else if (stage > 0) t = 'Tip: look for three zeros in different rows and different columns.';
    else t = 'Tip: switch the table view to see the zeros the method creates.';
    note.textContent = t;
    stats.textContent = tries
      ? `Random plans: ${tries} · different plans seen: ${seen.size} of 6 · best seen: ${bestFound} ${k.unit}.`
      : 'There are 3 × 2 × 1 = 6 complete plans. Press “Random plan” to try them.';

    chal.update({ caseKey, cards, complete: ev.complete, total: ev.total });
  }

  draw();
  return () => {};
}
