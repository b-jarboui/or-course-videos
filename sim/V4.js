// Try it: build a roster with overlapping shifts (help desk + bakery, same numbers as the video).
// The learner sets E (early workers) and L (late workers) with - / + buttons.
// They see who is on duty in each block, which block is short, the full cost sum,
// random rosters, and 3 self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c';
  const MAX = 6;
  const CASES = {
    desk: { name: 'Help desk', needs: [2, 4, 3], pe: 6, pl: 5, start: [2, 3], best: 27 },
    bakery: { name: 'Bakery', needs: [1, 5, 2], pe: 4, pl: 3, start: [1, 2], best: 16 },
  };
  let key = 'desk';
  let E = 2, L = 3;
  let trials = 0, okCount = 0, best = Infinity, flash = '', flashT = 0;

  const cs = () => CASES[key];
  const cover = () => [E, E + L, L];                 // block 1, block 2 (overlap), block 3
  const cost = () => cs().pe * E + cs().pl * L;
  const allOk = () => cover().every((c, k) => c >= cs().needs[k]);

  // ---------- elements ----------
  const svg = s('svg', { viewBox: '0 0 560 470', role: 'img', 'aria-label': 'Workers on duty in each of the three blocks' });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const sub = h('p', { class: 'sub' });
  const statusEl = h('div', { style: { fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.35, marginBottom: '.6rem' } });
  const costEl = h('div', { style: { font: '700 1.5rem/1.3 Consolas, monospace', color: C.amber, marginBottom: '.6rem' } });

  const valPill = col => h('span', { class: 'sim-pill', style: { fontSize: '1.25rem', minWidth: '3.4rem', textAlign: 'center', color: col, borderColor: col } });
  const eVal = valPill(BLUE), lVal = valPill(ORANGE);
  const big = b => { b.style.minWidth = '3.4rem'; b.style.fontSize = '1.35rem'; return b; };
  const ctrl = (name, col, val, dec, inc) => h('div', { class: 'sim-row', style: { flexWrap: 'nowrap' } },
    h('span', { style: { minWidth: '7.4rem', fontWeight: 650, color: col } }, name),
    big(btn('−', dec)), val, big(btn('+', inc)));

  const deskBtn = btn('Help desk', () => setCase('desk'));
  const bakeryBtn = btn('Bakery', () => setCase('bakery'));

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: build the cheapest roster'),
    sub,
    h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.8rem' } },
      h('span', { style: { fontWeight: 650, color: C.muted } }, 'Case:'), deskBtn, bakeryBtn),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        h('div', { class: 'sim-note' }, 'Each column is one block. Blue = early workers, orange = late workers. The gold dashed line is the need.'),
        ctrl('Early, E', BLUE, eVal, () => change(-1, 0), () => change(1, 0)),
        ctrl('Late, L', ORANGE, lVal, () => change(0, -1), () => change(0, 1)),
        h('div', { class: 'sim-row' },
          btn('Random roster', randomRoster, 'go'),
          btn('Nobody', () => setRoster(0, 0)),
          btn('Start again', () => { trials = 0; okCount = 0; best = Infinity; setRoster(...cs().start); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, costEl, box, note, stats),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Help desk: find a roster where block 2 passes, but block 1 is short.',
      check: st => st.key === 'desk' && st.cov[1] >= 4 && st.cov[0] < 2,
      why: 'Right! Extra late workers cannot help block 1. They have not started yet. Every block must pass on its own.' },
    { text: 'Help desk: find the cheapest roster that covers every block.',
      check: st => st.key === 'desk' && st.ok && st.cost === 27,
      why: 'Yes! E = 2, L = 3: 2×6 + 3×5 = 27 coins. Removing any worker leaves an end block short.' },
    { text: 'Switch to the Bakery. Find the cheapest roster that covers every block.',
      check: st => st.key === 'bakery' && st.ok && st.cost === 16,
      why: 'Optimal! E = 1, L = 4: 4 + 12 = 16 coins. The middle gap is filled with the cheaper late shift.' },
  ]);

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, VH = NARROW ? 470 : 470, F = NARROW ? 1.15 : 1;
  const X0 = NARROW ? 8 : 12, X1 = VW - (NARROW ? 8 : 12);
  const colW = (X1 - X0) / 3;
  const colX = k => X0 + k * colW;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const BAR_TOP = 52, BAR_H = 26;                // shift bars strip
  const BASE = VH - 46;                          // bottom of the stacks
  const SLOT = Math.min(27, (BASE - (BAR_TOP + 2 * BAR_H + 30)) / 12);

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(de, dl) {
    const ne = E + de, nl = L + dl;
    if (ne < 0 || nl < 0) return warn('No negative workers! Zero is the smallest count.');
    if (ne > MAX || nl > MAX) return warn('This roster stops at 6 workers per shift.');
    E = ne; L = nl; flash = ''; draw();
  }
  function setRoster(e, l) { E = e; L = l; flash = ''; draw(); }
  function setCase(k) {
    key = k; trials = 0; okCount = 0; best = Infinity;
    E = CASES[k].start[0]; L = CASES[k].start[1]; flash = ''; draw();
  }
  function randomRoster() {
    E = rnd(0, MAX); L = rnd(0, MAX); trials++;
    if (allOk()) { okCount++; best = Math.min(best, cost()); }
    flash = ''; draw();
  }

  // ---------- draw ----------
  function draw() {
    const c = cs(), cov = cover(), ok = allOk(), total = cost();
    const mono = 'Consolas, monospace', sans = 'Segoe UI, Arial, sans-serif';
    const k = [];
    const txt = (x, y, t, col, size = 15, anchor = 'middle', weight = 700, font = sans) =>
      s('text', { x, y, fill: col, 'font-size': size * F, 'font-weight': weight, 'font-family': font, 'text-anchor': anchor }, t);

    sub.textContent = key === 'desk'
      ? 'Help desk: needs at least 2, 4 and 3 workers. Early shift (blocks 1 and 2): 6 coins. Late shift (blocks 2 and 3): 5 coins.'
      : 'Bakery: needs at least 1, 5 and 2 workers. Early shift (blocks 1 and 2): 4 coins. Late shift (blocks 2 and 3): 3 coins.';
    deskBtn.className = 'sim-btn ' + (key === 'desk' ? 'go' : 'ghost');
    bakeryBtn.className = 'sim-btn ' + (key === 'bakery' ? 'go' : 'ghost');

    // block columns + headers
    for (let b = 0; b < 3; b++) {
      const pass = cov[b] >= c.needs[b];
      k.push(s('rect', { x: colX(b) + 3, y: 4, width: colW - 6, height: VH - 8, rx: 12, fill: '#111a30',
        stroke: pass ? C.green : C.pink, 'stroke-width': 2 }));
      k.push(txt(colX(b) + colW / 2, 26, `Block ${b + 1}`, C.ink, 18));
    }

    // shift bars strip: one early bar (blocks 1-2), one late bar (blocks 2-3)
    const bar = (b0, y, col, label) => {
      k.push(s('rect', { x: colX(b0) + 10, y, width: 2 * colW - 20, height: BAR_H - 6, rx: 7, fill: col, 'fill-opacity': 0.28, stroke: col, 'stroke-width': 1.5 }));
      const t = txt(colX(b0) + colW, y + BAR_H - 11, label, col, 14);
      t.setAttribute('stroke', '#111a30'); t.setAttribute('stroke-width', 4); t.setAttribute('paint-order', 'stroke');
      k.push(t);
    };
    bar(0, BAR_TOP - 12, BLUE, `Early × ${E} · ${c.pe} coins`);
    bar(1, BAR_TOP + BAR_H - 8, ORANGE, `Late × ${L} · ${c.pl} coins`);

    // stacks: who is on duty in each block
    const chipW = colW - 36;
    for (let b = 0; b < 3; b++) {
      const x = colX(b) + 18;
      const people = [];
      if (b < 2) for (let i = 0; i < E; i++) people.push(BLUE);
      if (b > 0) for (let i = 0; i < L; i++) people.push(ORANGE);
      people.forEach((col, i) => {
        const y = BASE - (i + 1) * SLOT;
        k.push(s('rect', { x, y: y + 2, width: chipW, height: SLOT - 4, rx: 6, fill: col, 'fill-opacity': 0.22, stroke: col, 'stroke-width': 1.4 }));
        k.push(s('circle', { cx: x + 13, cy: y + SLOT / 2, r: Math.min(7, SLOT / 3), fill: col }));
        k.push(txt(x + chipW / 2 + 6, y + SLOT / 2 + 5, col === BLUE ? 'Early' : 'Late', col, 13));
      });
      // need line
      const ny = BASE - c.needs[b] * SLOT;
      k.push(s('line', { x1: x - 8, x2: x + chipW + 8, y1: ny, y2: ny, stroke: C.amber, 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }));
      // label above the line, or above the stack when workers fill the space above the line
      const ly = Math.min(ny, BASE - people.length * SLOT) - 5;
      k.push(s('text', { x: x + chipW + 6, y: ly, fill: C.amber, 'font-size': 13 * F, 'font-weight': 700, 'font-family': sans, 'text-anchor': 'end', stroke: '#111a30', 'stroke-width': 4, 'paint-order': 'stroke' }, `Need ${c.needs[b]}`));
      // count line
      const pass = cov[b] >= c.needs[b];
      k.push(txt(colX(b) + colW / 2, VH - 18, `${cov[b]} working ${pass ? '✓' : '✗'}`, pass ? C.green : C.pink, 16));
    }
    svg.replaceChildren(...k);

    // status
    if (ok) {
      statusEl.style.color = C.green;
      statusEl.replaceChildren(h('div', {}, '✓ WORKS: every block has enough workers'));
    } else {
      statusEl.style.color = C.pink;
      const why = [];
      cov.forEach((v, b) => { if (v < c.needs[b]) why.push(`Block ${b + 1} short: ${v} < ${c.needs[b]} (short by ${c.needs[b] - v})`); });
      statusEl.replaceChildren(h('div', {}, '✗ DOES NOT WORK'), ...why.map(t => h('div', { style: { fontSize: '1rem' } }, t)));
    }
    costEl.textContent = `Cost: ${total} coins`;
    fbox(box, [
      [`Block 1 = E     = ${E}  ${cov[0] >= c.needs[0] ? '≥' : '<'} ${c.needs[0]} ${cov[0] >= c.needs[0] ? '✓' : '✗'}`, BLUE],
      [`Block 2 = E + L = ${E} + ${L} = ${cov[1]}  ${cov[1] >= c.needs[1] ? '≥' : '<'} ${c.needs[1]} ${cov[1] >= c.needs[1] ? '✓' : '✗'}`, C.amber],
      [`Block 3 = L     = ${L}  ${cov[2] >= c.needs[2] ? '≥' : '<'} ${c.needs[2]} ${cov[2] >= c.needs[2] ? '✓' : '✗'}`, ORANGE],
      [`Cost = ${c.pe}E + ${c.pl}L = ${c.pe}×${E} + ${c.pl}×${L} = ${c.pe * E} + ${c.pl * L} = ${total} coins`, C.ink],
    ]);

    note.style.color = flash ? C.pink : '';
    note.textContent = flash ? flash
      : ok && total === c.best ? `Best possible! No roster that works costs less than ${c.best} coins.`
      : ok ? 'It works. Can you remove a worker and still cover every block?'
      : total < c.best ? 'Cheap, but some block is short.'
      : 'Start with the end blocks, then check the overlap in block 2.';
    stats.textContent = trials
      ? `Random rosters: ${trials} · working: ${okCount} · cheapest working: ${best === Infinity ? '—' : best + ' coins'}`
      : 'Press “Random roster” to test many rosters fast.';

    eVal.textContent = String(E);
    lVal.textContent = String(L);

    chal.update({ key, E, L, cov, cost: total, ok, trials });
  }

  draw();
  return () => { clearTimeout(flashT); };
}
