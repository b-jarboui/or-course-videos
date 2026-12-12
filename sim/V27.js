// Try it: assignment problems with extra workers, extra jobs, points, forbidden pairs and ties.
// Same table as the video: A 4,1,3 · B 2,0,5 · C 3,2,2. Six cases from the video, one per button.
// The learner taps cells to place cards, sees the rules, the real total with its sum, the best total
// (found by checking every plan), random bids for new trials, and three self-checking challenges.
export default function mount(root, kit) {
  const { h, C, btn, fbox, rnd, challenges } = kit;
  const BIG = 100;
  const VIDEO = [[4, 1, 3], [2, 0, 5], [3, 2, 2]];

  // each mode builds its square table from the 3 x 3 real bids b
  const MODES = {
    worker: { title: 'Extra worker', unit: 'hours', rows: ['A', 'B', 'C', 'D'], cols: ['Job 1', 'Job 2', 'Job 3', 'Job 4 (dummy)'],
      dummyCol: 3, build: b => [...b.map(r => [...r, 0]), [1, 3, 3, 0]],
      say: 'Technician D joins. 4 people, 3 jobs: we add a dummy job 4 that costs 0. Whoever gets it stays idle.' },
    job: { title: 'Extra job', unit: 'hours', rows: ['A', 'B', 'C', 'Wait'], cols: ['Job 1', 'Job 2', 'Job 3', 'Job 4'],
      dummyRow: 3, build: b => [[...b[0], 2], [...b[1], 4], [...b[2], 3], [6, 6, 6, 6]],
      say: 'A fourth job arrives. 3 people, 4 jobs: a dummy worker “Wait” takes the job that waits. Deferral cost = 6 hours.' },
    max: { title: 'Max points', unit: 'points', rows: ['A', 'B', 'C'], cols: ['Job 1', 'Job 2', 'Job 3'], max: true,
      build: b => b.map(r => r.slice()),
      say: 'The numbers are now service points (0 to 5). We want the MOST points. Cost = 5 − score, then minimize.' },
    forbid: { title: 'Forbidden pair', unit: 'hours', rows: ['A', 'B', 'C'], cols: ['Job 1', 'Job 2', 'Job 3'], locks: ['1,0'],
      build: b => b.map(r => r.slice()),
      say: 'B lacks the tool for job 1. Cell B1 is locked: we write 100 there, so no good plan uses it.' },
    strict: { title: 'Strict rule', unit: 'hours', rows: ['A', 'B', 'C'], cols: ['Job 1', 'Job 2', 'Job 3'], locks: ['0,0', '0,1', '2,0', '2,1'],
      build: b => b.map(r => r.slice()),
      say: 'Only B may do jobs 1 and 2. A1, A2, C1 and C2 are locked. Two jobs, one eligible worker…' },
    tie: { title: 'Two best answers', unit: 'hours', rows: ['A', 'B', 'C'], cols: ['Job 1', 'Job 2', 'Job 3'],
      build: b => b.map((r, i) => i === 0 && !custom ? [3, r[1], r[2]] : r.slice()),
      say: 'A gets faster at job 1: 4 hours become 3. Look for more than one best plan.' },
  };

  let modeKey = 'worker', bids = VIDEO.map(r => r.slice()), custom = false;
  let cards = [], found = new Set(), tries = 0;
  const md = () => MODES[modeKey];
  const table = () => md().build(bids);
  const n = () => md().rows.length;
  const locked = (i, j) => (md().locks || []).includes(`${i},${j}`);
  const methodCost = (m, i, j) => locked(i, j) ? BIG : md().max ? 5 - m[i][j] : m[i][j];

  function perms(k) {
    if (k === 1) return [[0]];
    const out = [];
    for (const p of perms(k - 1)) for (let at = 0; at <= p.length; at++) out.push([...p.slice(0, at), k - 1, ...p.slice(at)]);
    return out;
  }
  function solve() {
    const m = table(), all = perms(n());
    let bestMethod = Infinity, bestFeas = Infinity;
    for (const p of all) {
      const c = p.reduce((a, j, i) => a + methodCost(m, i, j), 0);
      bestMethod = Math.min(bestMethod, c);
      if (!p.some((j, i) => locked(i, j))) bestFeas = Math.min(bestFeas, c);
    }
    const optimal = all.filter(p => !p.some((j, i) => locked(i, j)) && p.reduce((a, j, i) => a + methodCost(m, i, j), 0) === bestFeas);
    return { bestMethod, bestFeas, optimal };
  }

  function evaluate() {
    const m = table(), k = n();
    const placed = cards.filter(c => c >= 0).length;
    const colCount = Array(k).fill(0);
    cards.forEach(c => { if (c >= 0) colCount[c]++; });
    const clash = colCount.map((v, j) => v > 1 ? j : -1).filter(j => j >= 0);
    const complete = placed === k && !clash.length;
    const usesLock = cards.some((c, i) => c >= 0 && locked(i, c));
    const methodTotal = cards.reduce((a, c, i) => a + (c >= 0 ? methodCost(m, i, c) : 0), 0);
    const realTotal = cards.reduce((a, c, i) => a + (c >= 0 && !locked(i, c) ? m[i][c] : 0), 0);
    return { m, k, placed, clash, complete, usesLock, methodTotal, realTotal };
  }

  // ---------- elements ----------
  const modeRow = h('div', { class: 'sim-row', style: { marginTop: 0 } });
  const modeNote = h('div', { class: 'sim-note', style: { marginTop: '.5rem', fontSize: '1rem' } });
  const grid = h('div', { style: { display: 'grid', gap: '.4rem', marginTop: '.7rem' } });
  const verdict = h('div', { 'aria-live': 'polite', style: { font: '800 1.4rem/1.2 "Segoe UI", Arial, sans-serif' } });
  const broke = h('div', { class: 'sim-note', style: { fontSize: '1rem', marginTop: '.3rem' } });
  const totalEl = h('div', { style: { font: '800 1.3rem/1.35 Consolas, monospace', margin: '.55rem 0 .4rem' } });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: change the table, keep the method'),
    h('p', { class: 'sub' }, 'Pick a case. Tap a cell to place a card: that row does that job. One card in every row and every column. Then compare your total with the best one.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, modeRow, modeNote, grid,
        h('div', { class: 'sim-row' },
          btn('🎲 Random bids', randomBids, 'go'),
          btn('Video bids', () => { bids = VIDEO.map(r => r.slice()); custom = false; resetCards(); }),
          btn('Show a best plan', showBest),
          btn('Clear cards', resetCards))),
      h('div', {},
        h('div', { class: 'sim-card' }, verdict, broke, totalEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Extra worker, video bids: find the best plan. Who stays idle?',
      check: st => st.modeKey === 'worker' && !st.custom && st.complete && st.real === 3,
      why: 'Yes! D on job 1, B on job 2, C on job 3: 1 + 0 + 2 = 3 hours. A gets the dummy job and stays idle.' },
    { text: 'Extra job, video bids: find the best plan. Which job waits?',
      check: st => st.modeKey === 'job' && !st.custom && st.complete && st.real === 10,
      why: 'Right! Job 1 waits: A4 + B2 + C3 = 2 + 0 + 2 = 4, plus 6 for waiting = 10 hours. Not the newest job!' },
    { text: 'Two best answers, video bids: find BOTH 5-hour plans.',
      check: st => st.modeKey === 'tie' && !st.custom && st.foundOpt >= 2,
      why: 'Excellent! A1 + B2 + C3 = 3 + 0 + 2 and A2 + B1 + C3 = 1 + 2 + 2. A tie: a second rule (like fairness) chooses.' },
  ]);

  // ---------- actions ----------
  function resetCards() { cards = Array(n()).fill(-1); found = new Set(); draw(); }
  function setMode(key) { modeKey = key; tries = 0; resetCards(); }
  function tap(i, j) { if (i >= n() || j >= n()) return; cards[i] = cards[i] === j ? -1 : j; draw(); }
  function randomBids() {
    bids = [0, 1, 2].map(() => [0, 1, 2].map(() => rnd(0, 5)));
    custom = true; tries++; resetCards();
  }
  function showBest() {
    const sol = solve();
    cards = (sol.optimal[0] || perms(n())[0]).slice();
    draw();
  }

  function cellText(ev, i, j) {
    const v = ev.m[i][j];
    if (locked(i, j)) return ['🔒 100', 'locked'];
    if (md().max) return [String(v), `cost ${5 - v}`];
    if (md().dummyCol === j) return ['0', 'idle'];
    if (md().dummyRow === i) return [String(v), 'waits'];
    return [String(v), ''];
  }

  function draw() {
    const M = md(), ev = evaluate(), sol = solve(), k = ev.k;

    modeRow.replaceChildren(...Object.entries(MODES).map(([key, m]) => btn(m.title, () => { if (key !== modeKey) setMode(key); }, key === modeKey ? 'go' : '')));
    modeNote.textContent = M.say + (custom ? ' (Random bids: your own new table.)' : '');

    // table
    grid.style.gridTemplateColumns = `3.4rem repeat(${k}, minmax(0, 1fr))`;
    const kids = [h('span')];
    M.cols.forEach((c, j) => kids.push(h('div', { style: { textAlign: 'center', fontWeight: 700, fontSize: '.9rem', alignSelf: 'end', color: M.dummyCol === j ? C.muted : C.amber } }, c)));
    for (let i = 0; i < k; i++) {
      const dummyR = M.dummyRow === i;
      kids.push(h('div', { style: { alignSelf: 'center', fontWeight: 800, fontSize: dummyR ? '1rem' : '1.35rem', color: dummyR ? C.muted : C.cyan } }, M.rows[i]));
      for (let j = 0; j < k; j++) {
        const [big, small] = cellText(ev, i, j);
        const card = cards[i] === j, clash = card && ev.clash.includes(j), lock = locked(i, j);
        const dummy = dummyR || M.dummyCol === j;
        const edge = clash || (card && lock) ? C.pink : card ? C.amber : lock ? '#9f1239' : '#344264';
        kids.push(h('button', {
          class: 'sim-btn', onclick: () => tap(i, j), 'aria-label': `${M.rows[i]} on ${M.cols[j]}: ${big}`,
          style: { minHeight: '60px', width: '100%', padding: '.2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            font: `800 ${lock ? '1.05rem' : '1.55rem'}/1.1 Consolas, monospace`,
            color: clash || (card && lock) ? C.pink : card ? C.amber : lock ? '#fda4af' : dummy ? C.muted : C.ink,
            background: card ? (clash || lock ? 'rgba(244,114,182,.2)' : 'rgba(251,191,36,.18)') : lock ? 'rgba(159,18,57,.35)' : C.bg,
            border: `${card ? 3 : 1.5}px ${dummy && !card ? 'dashed' : 'solid'} ${edge}` } },
          h('span', {}, big),
          small || card ? h('span', { style: { font: '700 .78rem/1.2 "Segoe UI", Arial, sans-serif', letterSpacing: '.03em' } }, card ? (clash ? 'CLASH' : 'CARD') + (small ? ' · ' + small : '') : small) : null));
      }
    }
    grid.replaceChildren(...kids);

    // verdict
    const infeasible = sol.bestFeas === Infinity;
    if (ev.clash.length) {
      verdict.textContent = '✗ BREAKS THE COLUMN RULE'; verdict.style.color = C.pink;
      broke.textContent = ev.clash.map(j => `${M.cols[j]} has two cards.`).join(' ') + ' One card per column!';
    } else if (ev.placed < k) {
      verdict.textContent = `${ev.placed} of ${k} cards placed`; verdict.style.color = C.muted;
      broke.textContent = `Place one card in each of the ${k} rows.`;
    } else if (ev.usesLock) {
      verdict.textContent = '✗ USES A LOCKED CELL'; verdict.style.color = C.pink;
      broke.textContent = 'This plan gives someone a job they may not do. It is not a real plan.';
    } else {
      verdict.textContent = '✓ COMPLETE ASSIGNMENT'; verdict.style.color = C.green;
      broke.textContent = 'One card in every row and every column, and no locked cell.';
    }
    broke.style.color = ev.clash.length || ev.usesLock ? C.pink : '#b2bdd9';

    // total and full calculation
    const lines = [], terms = [];
    cards.forEach((c, i) => {
      if (c < 0) return;
      const v = ev.m[i][c], lock = locked(i, c);
      let txt;
      if (lock) txt = `${M.rows[i]} on ${M.cols[c]}: 🔒 ${BIG} (not allowed)`;
      else if (M.dummyCol === c) txt = `${M.rows[i]} on dummy job: 0 → ${M.rows[i]} is idle`;
      else if (M.dummyRow === i) txt = `${M.cols[c]} waits: deferral ${v}`;
      else if (M.max) txt = `${M.rows[i]} on ${M.cols[c]}: ${v} points (cost 5 − ${v} = ${5 - v})`;
      else txt = `${M.rows[i]} on ${M.cols[c]}: ${v} ${M.unit}`;
      lines.push([txt, lock ? C.pink : M.dummyRow === i || M.dummyCol === c ? C.muted : C.cyan]);
      terms.push(lock ? BIG : v);
    });
    if (terms.length) {
      const sum = terms.reduce((a, b) => a + b, 0);
      lines.push([`Total = ${terms.join(' + ')} = ${sum} ${M.unit}`, ev.usesLock ? C.pink : C.amber]);
      if (M.max) lines.push([`Cost = ${terms.map(v => 5 - v).join(' + ')} = ${ev.methodTotal}, and 15 − ${ev.methodTotal} = ${15 - ev.methodTotal} points`, C.violet]);
    } else lines.push(['Tap a cell to place the first card.', C.muted]);
    fbox(box, lines);

    const shownTotal = ev.usesLock ? ev.methodTotal : M.max ? ev.realTotal : ev.realTotal;
    totalEl.textContent = ev.placed ? `Your total: ${shownTotal} ${M.unit}` : `Your total: —`;
    totalEl.style.color = ev.complete && !ev.usesLock ? C.amber : C.muted;

    // compare with the best
    const bestShown = M.max ? 3 * 5 - sol.bestFeas : sol.bestFeas;
    let t;
    if (infeasible) {
      t = `No plan follows every rule: INFEASIBLE. The method’s best total is ${sol.bestMethod} hours, and it uses a locked cell. Fix: train another technician, or let a job wait.`;
    } else if (ev.complete && !ev.usesLock) {
      const mine = M.max ? 15 - ev.methodTotal : ev.realTotal;
      const isOpt = sol.optimal.some(p => p.every((j, i) => cards[i] === j));
      if (isOpt) { found.add(cards.join(',')); t = `Best possible: ${bestShown} ${M.unit}!`; }
      else t = M.max ? `${bestShown - mine} points fewer than the best (${bestShown}).` : `${mine - bestShown} ${M.unit} more than the best (${bestShown}).`;
      if (M.max && mine === 5 && !custom) t += ' Careful: this is the plan you get by minimizing the points directly. It is the worst one!';
      if (M.dummyCol !== undefined) { const idle = cards.indexOf(M.dummyCol); t += ` ${M.rows[idle]} stays idle.`; }
      if (M.dummyRow !== undefined) t += ` ${M.cols[cards[M.dummyRow]]} waits.`;
    } else t = `Best possible here: ${bestShown} ${M.unit}. Can you reach it?`;
    if (!infeasible && sol.optimal.length > 1) t += ` There are ${sol.optimal.length} best plans (a tie). You found ${found.size}.`;
    note.textContent = t;
    note.style.color = infeasible ? C.pink : '';
    stats.textContent = tries
      ? `Random tables tried: ${tries}. Each time, the best plan is found by checking all ${perms(k).length} plans.`
      : 'Press “Random bids” to try the same case with new numbers.';

    chal.update({ modeKey, custom, complete: ev.complete && !ev.usesLock, real: ev.realTotal, foundOpt: found.size });
  }

  resetCards();
  return () => {};
}
