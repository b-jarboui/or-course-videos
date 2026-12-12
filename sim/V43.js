// V43 Try it: five rules for choosing a tent without crowd chances.
// The learner edits the profit table (tap a cell, then -1 / +1), picks a rule, guesses which
// tent it books, then sees the full working. Hurwicz weight slider, regret table built live,
// the poster case from the video, random tables and four self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', GOLD = '#ffd166', MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const ROWC = [BLUE, GOLD], COLS = ['Quiet', 'Busy'];

  const CASES = {
    tent: { label: 'Tents (video)', rows: ['Small tent', 'Large tent'], short: ['Small', 'Large'], p: [[4, 6], [-2, 12]], thing: 'tent' },
    poster: { label: 'Posters (video)', rows: ['Small batch', 'Large batch'], short: ['Small', 'Large'], p: [[3, 7], [1, 11]], thing: 'batch' },
  };
  const RULES = [
    { k: 'max', name: 'Maximax', head: 'Best', tip: 'Maximax looks only at the best profit in each row. It is the hopeful rule.' },
    { k: 'min', name: 'Maximin', head: 'Worst', tip: 'Maximin looks only at the worst profit in each row. It protects us on a bad day.' },
    { k: 'hur', name: 'Hurwicz', head: 'Score', tip: 'Hurwicz mixes the best and the worst profit. The weight says how much we favour the best.' },
    { k: 'reg', name: 'Minimax regret', head: 'Worst', tip: 'Regret = best profit in that column − our profit. Compare the worst regret of each whole row.' },
    { k: 'lap', name: 'Laplace', head: 'Average', tip: 'Laplace gives Quiet and Busy equal weight: add the row and divide by 2.' },
  ];
  const RN = Object.fromEntries(RULES.map(r => [r.k, r]));

  let cs = 'tent', P, sel = [1, 0], rule = 'max', a10 = 7, revealed = new Set(), right = '', msg = '', msgOk = true;
  const load = k => { cs = k; a10 = 7; P = CASES[k].p.map(r => r.slice()); revealed = new Set(); right = ''; msg = ''; };
  load('tent');
  const K = () => CASES[cs];

  // ---------- maths ----------
  const nf = x => (x < 0 ? '−' : '') + fmt(Math.abs(x));
  const par = x => (x < 0 ? `(−${fmt(-x)})` : fmt(x));
  const plusT = x => (x < 0 ? ` − ${fmt(-x)}` : ` + ${fmt(x)}`);
  const hi = v => (v[0] > v[1] ? 0 : v[1] > v[0] ? 1 : -1);
  const lo = v => (v[0] < v[1] ? 0 : v[1] < v[0] ? 1 : -1);
  function calc() {
    const best = P.map(r => Math.max(...r)), worst = P.map(r => Math.min(...r));
    const colBest = [0, 1].map(j => Math.max(P[0][j], P[1][j]));
    const R = P.map(r => r.map((v, j) => colBest[j] - v));
    const worstR = R.map(r => Math.max(...r));
    const hur10 = [0, 1].map(i => a10 * best[i] + (10 - a10) * worst[i]);
    const sum = P.map(r => r[0] + r[1]);
    return {
      best, worst, colBest, R, worstR, hur10, sum,
      val: { max: best, min: worst, hur: hur10.map(x => x / 10), reg: worstR, lap: sum.map(x => x / 2) },
      pick: { max: hi(best), min: hi(worst), hur: hi(hur10), reg: lo(worstR), lap: hi(sum) },
    };
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 420', style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Profit table and regret table' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => { load(k); draw(); }); b.dataset.k = k; return b; });
  const ruleBtns = RULES.map(r => { const b = btn(r.name, () => { rule = r.k; msg = ''; draw(); }); b.dataset.k = r.k; return b; });
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink, fontSize: '1rem' } });
  const wLabel = h('span', { style: { fontWeight: 650, color: C.violet, flex: '1 1 14rem' } });
  const wSlider = h('input', {
    type: 'range', min: 0, max: 10, step: 1, value: a10, 'aria-label': 'Hurwicz weight on the best profit',
    style: { flex: '1 1 10rem', minWidth: '0', accentColor: C.violet, cursor: 'pointer', height: '2rem' },
    oninput: e => { a10 = +e.target.value; msg = ''; draw(); },
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const sumRow = h('div', { class: 'sim-row' });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: five rules for choosing a tent'),
    h('p', { class: 'sub' }, 'We must book before we know the crowd size, and we do not know how likely Quiet or Busy is. Tap a profit, then use −1 or +1 to change it. Pick a rule, guess, then check the working.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data (random)', random)),
        svg,
        h('div', { class: 'sim-row' }, selLabel, btn('−1 coin', () => bump(-1)), btn('+1 coin', () => bump(1))),
        h('div', { class: 'sim-row' }, ...ruleBtns),
        h('div', { class: 'sim-row' }, wLabel, wSlider),
        guessRow, guessFb, sumRow),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Tents: move the Hurwicz weight until the Hurwicz rule books the small tent.',
      check: st => st.cs === 'tent' && st.video && st.pick.hur === 0,
      why: 'Yes! Below 0.5 the worst profit counts more, so the small tent\'s safe 4 coins wins. At 0.5 both scores are 5.' },
    { text: 'Tents: change just one profit so that the Laplace rule books the large tent.',
      check: st => st.cs === 'tent' && st.nDiff === 1 && st.pick.lap === 1,
      why: 'Right! Laplace only compares the row averages. They were tied at 5, so one coin more for large (or less for small) decides it.' },
    { text: 'Posters: choose Minimax regret, guess which batch it books, and get it right.',
      check: st => st.cs === 'poster' && st.video && st.right === 'reg',
      why: 'Yes! Small misses 11 − 7 = 4 coins on a busy day, large misses only 3 − 1 = 2 on a quiet day, so large has the smaller worst regret.' },
    { text: 'Change the profits so that all five rules book the same choice, with no tie.',
      check: st => ['max', 'min', 'hur', 'reg', 'lap'].every(k => st.pick[k] !== -1 && st.pick[k] === st.pick.max),
      why: 'Well done! All five rules now choose the same option. This is sure to happen when one choice is better in both crowds.' },
  ]);

  // ---------- actions ----------
  function bump(d) { const [i, j] = sel; P[i][j] = Math.max(-9, Math.min(20, P[i][j] + d)); msg = ''; right = ''; draw(); }
  function random() {
    const s0 = [rnd(1, 8), rnd(2, 10)];     // small wins Quiet, large wins Busy (no loop needed)
    P = [s0, [rnd(-5, Math.min(4, s0[0] - 1)), rnd(Math.max(6, s0[1] + 1), 16)]];
    revealed = new Set(); right = ''; msg = 'New table. Guess first, then check.'; msgOk = true; cs = 'random'; draw();
  }
  function guess(g) {
    const c = calc(), p = c.pick[rule], k = K();
    const word = p === -1 ? 'a tie' : `the ${k.rows[p].toLowerCase()}`;
    if (g === p) { msg = `Yes! ${RN[rule].name} gives ${word}.`; msgOk = true; revealed.add(rule); right = rule; }
    else { msg = `Not quite. Look at the highlighted cells and compare the rows again.`; msgOk = false; }
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const F = NARROW ? 1.15 : 1, VW = NARROW ? 400 : 700, VH = NARROW ? 440 : 420;
  const LX = 6, CX = NARROW ? [96, 196] : [190, 340], CW = NARROW ? 96 : 146, RX = NARROW ? 298 : 506, RW = NARROW ? 98 : 186;
  const T1 = 34, H1 = 34, ROW1 = [T1 + H1 + 6, T1 + H1 + 6 + 66], RH1 = 60;
  const T2 = NARROW ? 268 : 262, ROW2 = [T2 + 44, T2 + 44 + 56], RH2 = 50;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, txt);

  function draw() {
    const k = K(), c = calc(), shown = revealed.has(rule), out = [];
    const hl = (i, j) => (rule === 'max' && P[i][j] === c.best[i]) || (rule === 'min' && P[i][j] === c.worst[i])
      || rule === 'hur' && (P[i][j] === c.best[i] || P[i][j] === c.worst[i]) || rule === 'lap';
    const tag = (i, j) => {
      if (rule === 'max' && P[i][j] === c.best[i]) return 'best';
      if (rule === 'min' && P[i][j] === c.worst[i]) return 'worst';
      if (rule === 'hur') {
        if (P[i][0] === P[i][1]) return '×' + fmt((j === 1 ? a10 : 10 - a10) / 10);
        return P[i][j] === c.best[i] ? '×' + fmt(a10 / 10) : '×' + fmt((10 - a10) / 10);
      }
      if (rule === 'lap') return '×½';
      return '';
    };

    // table 1: profits
    out.push(T(LX, 22, NARROW ? 'PROFIT (coins)' : 'PROFIT TABLE (coins)', { anchor: 'start', fill: C.muted, size: 15 }));
    COLS.forEach((n, j) => out.push(T(CX[j] + CW / 2, T1 + 24, n, { fill: C.ink, size: 16, font: SANS })));
    if (rule !== 'reg') out.push(T(RX + RW / 2, T1 + 24, RN[rule].head, { fill: C.violet, size: 15 }));
    const valueCell = (i, y, rh, v) => {
      const p = c.pick[rule], win = shown && (p === i || p === -1);
      out.push(s('rect', { x: RX, y, width: RW, height: rh, rx: 10, fill: C.bg, stroke: win ? (p === -1 ? C.amber : C.green) : C.violet, 'stroke-width': win ? 4 : 1.5 }),
        T(RX + RW / 2, y + rh / 2 + (win ? 2 : 7) * F, shown ? nf(v) : '?', { fill: win ? (p === -1 ? C.amber : C.green) : C.violet, size: 22 }));
      if (win) out.push(T(RX + RW / 2, y + rh - 7, p === -1 ? 'TIE' : '✓ BOOK', { fill: p === -1 ? C.amber : C.green, size: 14 }));
    };
    [0, 1].forEach(i => {
      const y = ROW1[i];
      out.push(T(LX, y + RH1 / 2 + 6, NARROW ? k.short[i] : k.rows[i], { anchor: 'start', fill: ROWC[i], size: 17, font: SANS }));
      [0, 1].forEach(j => {
        const x = CX[j], isSel = sel[0] === i && sel[1] === j, lit = hl(i, j), tg = tag(i, j);
        const g = s('g', { style: 'cursor:pointer' });
        g.append(
          s('rect', { x, y, width: CW, height: RH1, rx: 10, fill: lit ? ROWC[i] : C.bg, 'fill-opacity': lit ? .2 : 1, stroke: isSel ? C.pink : ROWC[i], 'stroke-width': isSel ? 4 : 1.5 }),
          T(x + CW / 2, y + RH1 / 2 + 8 * F, nf(P[i][j]), { fill: P[i][j] < 0 ? C.pink : C.ink, size: 24 }));
        if (tg) g.append(T(x + CW - 6, y + 15 * F, tg, { anchor: 'end', fill: C.cyan, size: 14 }));
        g.addEventListener('click', () => { sel = [i, j]; draw(); });
        out.push(g);
      });
      if (rule !== 'reg') valueCell(i, y, RH1, c.val[rule][i]);
    });

    // table 2: regret
    const rOn = rule === 'reg';
    const g2 = s('g', { opacity: rOn ? 1 : .5 });
    g2.append(T(LX, T2 + 4, NARROW ? 'REGRET (coins missed)' : 'REGRET = best in the column − our profit', { anchor: 'start', fill: C.muted, size: 15 }));
    COLS.forEach((n, j) => g2.append(T(CX[j] + CW / 2, T2 + 32, `best ${nf(c.colBest[j])}`, { fill: C.cyan, size: 15 })));
    [0, 1].forEach(i => {
      const y = ROW2[i];
      g2.append(T(LX, y + RH2 / 2 + 6, k.short[i], { anchor: 'start', fill: ROWC[i], size: 16, font: SANS }));
      [0, 1].forEach(j => {
        const v = c.R[i][j], lit = rOn && v === c.worstR[i];
        g2.append(s('rect', { x: CX[j], y, width: CW, height: RH2, rx: 9, fill: lit ? ROWC[i] : C.bg, 'fill-opacity': lit ? .2 : 1, stroke: ROWC[i], 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }),
          T(CX[j] + CW / 2, y + RH2 / 2 + 7 * F, nf(v), { fill: C.ink, size: 20 }));
        if (lit) g2.append(T(CX[j] + CW - 6, y + 14 * F, 'worst', { anchor: 'end', fill: C.cyan, size: 14 }));
      });
    });
    out.push(g2);
    if (rOn) {
      out.push(T(RX + RW / 2, T2 + 32, 'Worst', { fill: C.violet, size: 15 }));
      [0, 1].forEach(i => valueCell(i, ROW2[i], RH2, c.worstR[i]));
    }
    svg.replaceChildren(...out);

    // formula box
    const p = c.pick[rule], L = [[`${RN[rule].name}`, C.cyan]];
    const end = (v, more) => {
      if (p === -1) return [`${nf(v[0])} = ${nf(v[1])} → tie: either ${k.thing}`, C.amber];
      const o = 1 - p;
      return [`${nf(v[p])} ${more ? '>' : '<'} ${nf(v[o])} → book the ${k.rows[p].toLowerCase()}`, C.green];
    };
    if (!shown) {
      L.push(`Guess first: which ${k.thing} does ${RN[rule].name} book?`, ['Or press "Show the working".', C.muted]);
    } else if (rule === 'max' || rule === 'min') {
      const v = rule === 'max' ? c.best : c.worst, w = rule === 'max' ? 'best' : 'worst';
      L.push(`Find the ${w} profit in each row:`);
      [0, 1].forEach(i => L.push([`${k.short[i]}: ${w} of ${nf(P[i][0])} and ${nf(P[i][1])} = ${nf(v[i])}`, ROWC[i]]));
      L.push(`Pick the row with the larger ${w}:`, end(v, true));
    } else if (rule === 'hur') {
      const a = fmt(a10 / 10), b = fmt((10 - a10) / 10);
      L.push(`Score = ${a} × best + ${b} × worst`);
      [0, 1].forEach(i => {
        const t1 = a10 * c.best[i] / 10, t2 = (10 - a10) * c.worst[i] / 10;
        L.push([`${k.short[i]}: ${a} × ${par(c.best[i])} + ${b} × ${par(c.worst[i])}`, ROWC[i]],
          [`  = ${nf(t1)}${plusT(t2)} = ${nf(c.hur10[i] / 10)}`, ROWC[i]]);
      });
      L.push(end(c.val.hur, true));
    } else if (rule === 'reg') {
      L.push(`Best in Quiet = ${nf(c.colBest[0])}, best in Busy = ${nf(c.colBest[1])}`);
      [0, 1].forEach(i => {
        L.push([`${k.short[i]}: ${nf(c.colBest[0])} − ${par(P[i][0])} = ${nf(c.R[i][0])},  ${nf(c.colBest[1])} − ${par(P[i][1])} = ${nf(c.R[i][1])}`, ROWC[i]],
          [`  worst regret = ${nf(c.worstR[i])}`, ROWC[i]]);
      });
      L.push('Pick the smaller worst regret:', end(c.worstR, false));
    } else {
      [0, 1].forEach(i => L.push([`${k.short[i]}: (${nf(P[i][0])}${plusT(P[i][1])}) ÷ 2 = ${nf(c.sum[i])} ÷ 2 = ${nf(c.sum[i] / 2)}`, ROWC[i]]));
      L.push('Pick the higher average:', end(c.val.lap, true));
    }
    fbox(box, L);
    note.textContent = RN[rule].tip;

    // controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    ruleBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === rule ? 'go' : ''); });
    selLabel.textContent = `${k.rows[sel[0]]}, ${COLS[sel[1]]}: ${nf(P[sel[0]][sel[1]])} coins`;
    wLabel.textContent = `Hurwicz weight on the best: ${fmt(a10 / 10)} (worst gets ${fmt((10 - a10) / 10)})`;
    wSlider.value = a10;
    guessRow.replaceChildren(
      h('span', { style: { fontWeight: 650 } }, `Guess: what does ${RN[rule].name} book?`),
      btn(k.short[0], () => guess(0)), btn(k.short[1], () => guess(1)), btn('Tie', () => guess(-1)),
      shown ? '' : btn('Show the working', () => { revealed.add(rule); msg = ''; draw(); }, 'ghost'));
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';
    sumRow.replaceChildren(...RULES.map(r => {
      const q = c.pick[r.k], open = revealed.has(r.k);
      return pill(`${r.name}: ${!open ? '?' : q === -1 ? 'tie' : k.short[q]}`, !open ? C.muted : q === -1 ? C.amber : ROWC[q]);
    }));

    const def = CASES[cs] ? CASES[cs].p : null;
    const nDiff = def ? [0, 1].reduce((a, i) => a + [0, 1].filter(j => P[i][j] !== def[i][j]).length, 0) : 4;
    chal.update({ cs, video: nDiff === 0, nDiff, pick: c.pick, right, a10 });
  }

  // random tables use the tent words
  CASES.random = { label: 'Random', rows: ['Small tent', 'Large tent'], short: ['Small', 'Large'], p: null, thing: 'tent' };
  draw();
  return () => {};
}
