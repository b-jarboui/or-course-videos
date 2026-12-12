// V42 Try it: solve a zero-sum game.
// The learner edits Row's gains, sees maximin, minimax, saddle points and dominated cards,
// moves the spinner chance p on the two-line graph, and plays many rounds to watch the average settle.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', ORANGE = '#fb923c', BLUE = '#60a5fa';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    cards: { key: 'cards', label: 'Cards (video)', rowP: 'Row', colP: 'Column', unit: 'coins',
      rows: ['Row A', 'Row B', 'Row C'], cols: ['Column A', 'Column B'], short: ['A', 'B', 'C'], cshort: ['A', 'B'],
      M: [[3, 0], [1, 2]], extra: [0, -1] },
    drill: { key: 'drill', label: 'Penalty drill (video)', rowP: 'Kicker', colP: 'Keeper', unit: 'tokens',
      rows: ['Shoot left', 'Shoot right'], cols: ['Guard left', 'Guard right'], short: ['left', 'right'], cshort: ['left', 'right'],
      M: [[0, 4], [4, 0]], extra: null },
  };

  let K, M, sel, p, showBest, mode, gains, sum, timer = null, speed = 2, msg = '', msgOk = true, guessed = false;
  function load(key) { K = CASES[key]; M = K.M.map(r => r.slice()); sel = [0, 0]; p = 0.5; showBest = false; mode = 'smart'; resetRounds(); msg = ''; guessed = false; }
  function resetRounds() { stop(); gains = []; sum = 0; }
  const N = x => { const r = Math.round(x * 1000) / 1000; return r < 0 ? '−' + fmt(-r) : fmt(r); };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const frac = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); n /= g; d /= g; return d === 1 ? N(n) : `${n < 0 ? '−' : ''}${Math.abs(n)}/${d}`; };
  const same = (A, B) => A.length === B.length && A.every((r, i) => r.every((x, j) => x === B[i][j]));

  // ---------- the method ----------
  function analyse() {
    const R = M.length;
    const rowMin = M.map(r => Math.min(...r)), colMax = [0, 1].map(j => Math.max(...M.map(r => r[j])));
    const maximin = Math.max(...rowMin), minimax = Math.min(...colMax);
    const bestRow = rowMin.indexOf(maximin), bestCol = colMax.indexOf(minimax);
    const saddles = [];
    M.forEach((r, i) => r.forEach((x, j) => { if (x === rowMin[i] && x === colMax[j]) saddles.push([i, j]); }));
    // a card is dominated when another card pays Row more against every Column card;
    // if several do, name the one with the best guarantee (as in the video: C is beaten by B)
    const domBy = M.map((r, i) => {
      let by = -1;
      M.forEach((q, k) => { if (k !== i && q.every((x, j) => x > r[j]) && (by < 0 || rowMin[k] > rowMin[by])) by = k; });
      return by;
    });
    const active = M.map((_, i) => i).filter(i => domBy[i] < 0);
    let mix = null;
    if (active.length === 2) {
      const [a, b] = active, gA = q => q * M[a][0] + (1 - q) * M[b][0], gB = q => q * M[a][1] + (1 - q) * M[b][1];
      let num = M[b][1] - M[b][0], den = (M[a][0] - M[b][0]) - (M[a][1] - M[b][1]);
      if (den < 0) { num = -num; den = -den; }
      const cands = [{ q: 0, n: 0, d: 1 }, { q: 1, n: 1, d: 1 }];
      if (den !== 0 && num / den > 0 && num / den < 1) cands.push({ q: num / den, n: num, d: den });
      let best = cands[0];
      cands.forEach(c => { const v = Math.min(gA(c.q), gB(c.q)), bv = Math.min(gA(best.q), gB(best.q)); if (v > bv + 1e-9 || (Math.abs(v - bv) < 1e-9 && c.d !== 1)) best = c; });
      const vn = best.n * M[a][0] + (best.d - best.n) * M[b][0], vn2 = best.n * M[a][1] + (best.d - best.n) * M[b][1];
      mix = { a, b, gA, gB, best, vFrac: frac(Math.min(vn, vn2), best.d), v: Math.min(gA(best.q), gB(best.q)) };
    }
    return { R, rowMin, colMax, maximin, minimax, bestRow, bestCol, saddles, domBy, active, mix };
  }

  // ---------- actions ----------
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function edited() { resetRounds(); msg = ''; guessed = false; showBest = false; draw(); }
  function bump(d) { const [i, j] = sel; M[i][j] = Math.max(-5, Math.min(9, M[i][j] + d)); edited(); }
  function nextCell() { let [i, j] = sel; j++; if (j > 1) { j = 0; i = (i + 1) % M.length; } sel = [i, j]; draw(); }
  function toggleC() {
    if (!K.extra) return;
    if (M.length === 2) { M = [K.M[0].slice(), K.M[1].slice(), K.extra.slice()]; sel = [2, 0]; } else { M = M.slice(0, 2); sel = [0, 0]; }
    edited();
  }
  function random() { M = M.map(r => r.map(() => rnd(-1, 6))); edited(); }
  function setP(q) { p = Math.max(0, Math.min(1, Math.round(q * 100) / 100)); resetRounds(); draw(); }
  function playRounds(n) {
    const A = analyse();
    if (!A.active.length || A.active.length > 2) return;
    for (let t = 0; t < n && gains.length < 5000; t++) {
      const r = A.active.length === 1 ? A.active[0] : (Math.random() < p ? A.active[0] : A.active[1]);
      let c;
      if (mode === 'smart') {
        const ex = [0, 1].map(j => (A.active.length === 1 ? M[r][j] : p * M[A.active[0]][j] + (1 - p) * M[A.active[1]][j]));
        c = Math.abs(ex[0] - ex[1]) < 1e-9 ? (Math.random() < 0.5 ? 0 : 1) : ex[0] < ex[1] ? 0 : 1;
      } else c = mode;
      gains.push(M[r][c]); sum += M[r][c];
    }
    if (gains.length >= 5000) stop();
    draw();
  }
  const BATCH = [1, 2, 5, 10, 25];
  function play() {
    if (timer) { stop(); draw(); return; }
    timer = setInterval(() => playRounds(BATCH[speed - 1]), 120);
    draw();
  }
  function guess(i) {
    const A = analyse();
    if (A.rowMin[i] === A.maximin) { msg = `Yes! ${K.rows[i]}'s smallest gain is ${N(A.rowMin[i])}, the largest of the smallest gains.`; msgOk = true; guessed = true; }
    else { msg = `Not quite: ${K.rows[i]} can fall to ${N(A.rowMin[i])}. Find the smallest gain in each row, then pick the largest.`; msgOk = false; }
    draw();
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 560', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(key => { const b = btn(CASES[key].label, () => { stop(); load(key); draw(); }); b.dataset.k = key; return b; });
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const cBtn = btn('', toggleC), saddleBtn = btn('Saddle example', () => { M = [[3, 0], [1, 1]]; sel = [1, 1]; edited(); });
  const pLabel = h('span', { style: { fontWeight: 650, color: C.cyan } });
  const pSlider = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0.5, 'aria-label': 'Chance p',
    style: { flex: '1 1 9rem', minWidth: 0, accentColor: C.cyan, height: '2rem' }, oninput: e => setP(+e.target.value) });
  const bestBtn = btn('', () => { showBest = !showBest; draw(); });
  const modeBtns = [['smart', 'the lower average'], [0, 'always A'], [1, 'always B']].map(([m, t]) => { const b = btn(t, () => { mode = m; resetRounds(); draw(); }); b.dataset.m = String(m); return b; });
  const playBtn = btn('▶ Play', play), stepBtn = btn('Play 1 round', () => playRounds(1), 'go');
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const spd = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 7rem', minWidth: 0, accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const modeHead = h('span', { style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: solve a zero-sum game'),
    h('p', { class: 'sub' }, 'Each cell is what Row gains and Column pays. Tap a cell to change it, then find the guarantees and the best mix.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' }, btn('− 1', () => bump(-1)), btn('+ 1', () => bump(1)), btn('Next cell ›', nextCell)),
        h('div', { class: 'sim-row' }, cBtn, saddleBtn, btn('Random gains', random), btn('Start again', () => { stop(); load(K.key); draw(); })),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, pLabel, pSlider),
        h('div', { class: 'sim-row' }, btn('− 0.05', () => setP(p - 0.05)), btn('+ 0.05', () => setP(p + 0.05)), bestBtn),
        h('div', { style: { marginTop: '1rem', fontWeight: 700 } }, 'Play many rounds'),
        h('div', { class: 'sim-row' }, modeHead, ...modeBtns),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, h('span', { style: { color: C.muted } }, 'speed'), spd),
        h('div', { class: 'sim-row' }, counter, btn('Reset rounds', () => { resetRounds(); draw(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Change one cell so that the two guarantees meet: a saddle point.',
      check: st => st.saddle && st.oneCellChanged,
      why: 'Row’s best smallest gain now equals Column’s smallest largest payment, so one card each is enough.' },
    { text: 'Cards: add card C. Then change one of C’s gains so that C is no longer dominated.',
      check: st => st.key === 'cards' && st.rows === 3 && !st.cDominated,
      why: 'No other card now pays more than C against every Column card, so C cannot simply be removed.' },
    { text: 'Cards (video gains): move the spinner to the best mix.',
      check: st => st.cardsVideo && Math.abs(st.p - 0.25) < 0.001,
      why: 'At p = 0.25 both lines give 1.5 coins: the highest point of the lower line.' },
    { text: 'Penalty drill: set p = 0.5, let the keeper play the lower average, and play at least 200 rounds.',
      check: st => st.drillVideo && Math.abs(st.p - 0.5) < 0.001 && st.mode === 'smart' && st.rounds >= 200,
      why: 'The average settles near 2 tokens, the value of the drill. Any other p lets the keeper push it lower.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, F = NARROW ? 1.1 : 1;
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, str);

  function draw() {
    const A = analyse(), R = M.length, mix = A.mix, kids = [];
    if (sel[0] >= R) sel = [0, 0];

    // --- payoff table ---
    const LX = NARROW ? 100 : 130, cw = NARROW ? 84 : 112, chh = 46, TY = 40, MW = NARROW ? 70 : 96;
    const col = j => (j === 0 ? BLUE : ORANGE);
    [0, 1].forEach(j => kids.push(T(LX + j * cw + cw / 2, TY - 12, NARROW ? K.cols[j].replace('Column', 'Col') : K.cols[j], { fill: col(j), weight: 700, size: 13, font: SANS })));
    kids.push(T(LX + 2 * cw + MW / 2, TY - 12, 'smallest', { fill: C.cyan, size: 13, font: SANS }));
    M.forEach((r, i) => {
      const y = TY + i * chh, dom = A.domBy[i] >= 0;
      kids.push(T(LX - 10, y + chh / 2 + 5, K.rows[i], { anchor: 'end', weight: 700, size: 13, font: SANS, fill: dom ? C.muted : C.ink }));
      r.forEach((x, j) => {
        const isSel = sel[0] === i && sel[1] === j, isSad = A.saddles.some(([a, b]) => a === i && b === j);
        const g = s('g', { style: 'cursor:pointer' });
        g.append(s('rect', { x: LX + j * cw + 2, y: y + 2, width: cw - 4, height: chh - 4, rx: 7, fill: isSad ? '#3a3215' : C.bg,
          stroke: isSel ? C.pink : isSad ? GOLD : '#536485', 'stroke-width': isSel || isSad ? 3 : 1.2 }),
        T(LX + j * cw + cw / 2, y + chh / 2 + 7, N(x), { weight: 700, size: 20, fill: dom ? C.muted : x < 0 ? C.pink : C.ink }));
        g.addEventListener('click', () => { sel = [i, j]; draw(); });
        kids.push(g);
      });
      const best = A.rowMin[i] === A.maximin;
      kids.push(T(LX + 2 * cw + MW / 2, y + chh / 2 + 6, N(A.rowMin[i]), { weight: 700, size: 17, fill: best ? C.cyan : C.muted }));
      if (best) kids.push(s('rect', { x: LX + 2 * cw + 8, y: y + 6, width: MW - 16, height: chh - 12, rx: 8, fill: 'none', stroke: C.cyan, 'stroke-width': 2 }));
      if (dom) kids.push(s('line', { x1: LX - 4, x2: LX + 2 * cw - 4, y1: y + chh / 2, y2: y + chh / 2, stroke: C.pink, 'stroke-width': 2.5 }),
        T(LX + 2 * cw + MW + 4, y + chh / 2 + 5, NARROW ? '' : `beaten by ${K.short[A.domBy[i]]}`, { anchor: 'start', size: 13, fill: C.pink, font: SANS }));
    });
    const by = TY + R * chh + 6;
    kids.push(T(LX - 10, by + 22, 'largest', { anchor: 'end', size: 13, fill: C.amber, font: SANS }));
    [0, 1].forEach(j => {
      const best = A.colMax[j] === A.minimax, x = LX + j * cw;
      kids.push(T(x + cw / 2, by + 24, N(A.colMax[j]), { weight: 700, size: 17, fill: best ? C.amber : C.muted }));
      if (best) kids.push(s('rect', { x: x + 12, y: by + 3, width: cw - 24, height: 30, rx: 8, fill: 'none', stroke: C.amber, 'stroke-width': 2 }));
    });

    // --- mix graph ---
    const GT = by + 74, GH = NARROW ? 150 : 140, GL = NARROW ? 46 : 60, GR = VW - 18, GB = GT + GH;
    const vals = M.flat(), lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
    const X = q => GL + q * (GR - GL), Y = v => GB - (v - lo) / (hi - lo || 1) * GH;
    kids.push(T(GL - 30, GT - 18, mix ? `Average gain vs p (p = chance of ${K.rows[mix.a]})` : 'Average gain vs p', { anchor: 'start', font: SANS, weight: 700, size: 13, fill: C.cyan }));
    kids.push(s('line', { x1: GL, x2: GR, y1: Y(0), y2: Y(0), stroke: '#536485' }), s('line', { x1: GL, x2: GL, y1: GT, y2: GB, stroke: '#536485' }));
    for (let v = Math.ceil(lo); v <= hi; v += hi - lo > 6 ? 2 : 1) kids.push(T(GL - 8, Y(v) + 4, N(v), { anchor: 'end', size: 13, fill: C.muted }));
    [0, 0.25, 0.5, 0.75, 1].forEach(q => kids.push(T(X(q), GB + 18, fmt(q), { size: 13, fill: C.muted })));
    if (mix) {
      const { gA, gB } = mix;
      kids.push(s('line', { x1: X(0), y1: Y(gA(0)), x2: X(1), y2: Y(gA(1)), stroke: BLUE, 'stroke-width': 2.5, 'stroke-opacity': .7 }),
        s('line', { x1: X(0), y1: Y(gB(0)), x2: X(1), y2: Y(gB(1)), stroke: ORANGE, 'stroke-width': 2.5, 'stroke-opacity': .7 }));
      let d = '';
      for (let t = 0; t <= 100; t++) { const q = t / 100; d += (t ? ' L' : 'M') + `${X(q)},${Y(Math.min(gA(q), gB(q)))}`; }
      kids.push(s('path', { d, fill: 'none', stroke: C.green, 'stroke-width': 5, 'stroke-opacity': .55 }));
      // labels sit above their line end; the lower one goes below only when the ends are close
      const close = Math.abs(Y(gA(1)) - Y(gB(1))) < 22 * F;
      kids.push(T(X(1) - 4, Y(gA(1)) + (gA(1) >= gB(1) || !close ? -8 : 16), `vs ${K.cshort[0]}`, { anchor: 'end', size: 13, fill: BLUE, weight: 700, font: SANS }),
        T(X(1) - 4, Y(gB(1)) + (gB(1) > gA(1) || !close ? -8 : 16), `vs ${K.cshort[1]}`, { anchor: 'end', size: 13, fill: ORANGE, weight: 700, font: SANS }));
      kids.push(s('line', { x1: X(p), x2: X(p), y1: GT, y2: GB, stroke: C.pink, 'stroke-width': 2, 'stroke-dasharray': '5 4' }),
        s('circle', { cx: X(p), cy: Y(gA(p)), r: 6, fill: BLUE }), s('circle', { cx: X(p), cy: Y(gB(p)), r: 6, fill: ORANGE }));
      if (showBest) kids.push(s('circle', { cx: X(mix.best.q), cy: Y(mix.v), r: 9, fill: GOLD, stroke: C.bg, 'stroke-width': 2 }));
    } else kids.push(T((GL + GR) / 2, (GT + GB) / 2, A.active.length === 1 ? `${K.rows[A.active[0]]} beats the others: no mix needed` : 'No card is beaten: remove card C to mix two cards', { size: 13, fill: C.muted, font: SANS }));

    // --- rounds chart ---
    const RT = GB + 52, RH = 96, RB = RT + RH, n = gains.length;
    kids.push(T(GL - 30, RT - 14, `Average after ${n} round${n === 1 ? '' : 's'}`, { anchor: 'start', font: SANS, weight: 700, size: 13, fill: C.amber }));
    const RY = v => RB - (v - lo) / (hi - lo || 1) * RH;
    kids.push(s('line', { x1: GL, x2: GR, y1: RB, y2: RB, stroke: '#536485' }), s('line', { x1: GL, x2: GL, y1: RT, y2: RB, stroke: '#536485' }),
      T(GL - 8, RY(hi) + 4, N(hi), { anchor: 'end', size: 13, fill: C.muted }), T(GL - 8, RY(lo) + 4, N(lo), { anchor: 'end', size: 13, fill: C.muted }));
    const expect = expected(A);
    if (expect != null) kids.push(s('line', { x1: GL, x2: GR, y1: RY(expect), y2: RY(expect), stroke: C.green, 'stroke-dasharray': '6 5', 'stroke-width': 1.5 }));
    if (n) {
      const xmax = Math.max(n, 50), stepI = Math.max(1, Math.floor(n / 300));
      let d = '', run = 0, k2 = 0;
      for (let i = 0; i < n; i++) { run += gains[i]; if (i % stepI === 0 || i === n - 1) { d += (k2++ ? ' L' : 'M') + `${GL + (i + 1) / xmax * (GR - GL)},${RY(run / (i + 1))}`; } }
      kids.push(s('path', { d, fill: 'none', stroke: C.amber, 'stroke-width': 2.5 }));
    } else kids.push(T((GL + GR) / 2, (RT + RB) / 2 + 4, 'Press "Play 1 round" or "Play"', { size: 13, fill: C.muted, font: SANS }));
    svg.setAttribute('viewBox', `0 0 ${VW} ${RB + 12}`);
    svg.replaceChildren(...kids);

    // --- formula box ---
    const lines = [];
    M.forEach((r, i) => lines.push([`${K.rows[i]}: smaller of ${r.map(N).join(', ')} = ${N(A.rowMin[i])}`, A.domBy[i] >= 0 ? C.muted : C.ink]));
    lines.push([`maximin = ${N(A.maximin)}  (${K.rowP} picks ${K.short[A.bestRow]})`, C.cyan]);
    [0, 1].forEach(j => lines.push(`${K.cols[j]}: ${R === 3 ? 'largest' : 'larger'} of ${M.map(r => N(r[j])).join(', ')} = ${N(A.colMax[j])}`));
    lines.push([`minimax = ${N(A.minimax)}  (${K.colP} picks ${K.cshort[A.bestCol]})`, C.amber]);
    if (A.saddles.length) { const [i, j] = A.saddles[0]; lines.push([`${N(A.maximin)} = ${N(A.minimax)}: saddle point at ${K.short[i]}, ${K.cshort[j]}. Value ${N(A.maximin)}.`, GOLD]); }
    else lines.push([`${N(A.maximin)} < ${N(A.minimax)}: a gap, no saddle point`, C.pink]);
    A.domBy.forEach((k, i) => { if (k >= 0) lines.push([`${K.rows[i]} is dominated by ${K.rows[k]}: ${M[k].map((x, j) => `${N(x)} > ${N(M[i][j])}`).join(', ')}`, C.pink]); });
    if (mix) {
      const { a, b, gA, gB } = mix, q = N(p), q1 = N(1 - p);
      lines.push(' ', [`p = ${q}, chance of ${K.rows[b]} = 1 − ${q} = ${q1}`, C.cyan],
        [`vs ${K.cols[0]}: ${N(M[a][0])}×${q} + ${N(M[b][0])}×${q1} = ${N(gA(p))}`, BLUE],
        [`vs ${K.cols[1]}: ${N(M[a][1])}×${q} + ${N(M[b][1])}×${q1} = ${N(gB(p))}`, ORANGE],
        [`${K.rowP} can count on the smaller: ${N(Math.min(gA(p), gB(p)))} ${N(Math.min(gA(p), gB(p))) === '1' ? K.unit.slice(0, -1) : K.unit}`, C.green]);
      if (showBest) lines.push([`Best p = ${frac(mix.best.n, mix.best.d)}, value ${mix.vFrac}${mix.vFrac.includes('/') ? (Math.abs(mix.v * 1000 - Math.round(mix.v * 1000)) < 1e-9 ? ' = ' : ' ≈ ') + N(mix.v) : ''}`, GOLD]);
    }
    if (n) lines.push(' ', [`${n} rounds: total ${N(sum)}, average ${N(sum / n)}`, C.amber]);
    fbox(box, lines);
    note.textContent = mix
      ? `${K.colP} can choose the card that gives ${K.rowP} less, so follow the lower (green) line. Its highest point is the best mix.`
      : 'Find the smallest gain in each row and the largest payment in each column.';

    // --- controls ---
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === K.key ? 'go' : 'ghost'); });
    selLabel.textContent = `Cell ${K.rows[sel[0]]} vs ${K.cols[sel[1]]}: ${N(M[sel[0]][sel[1]])} ${Math.abs(M[sel[0]][sel[1]]) === 1 ? K.unit.slice(0, -1) : K.unit}`;
    cBtn.style.display = K.extra ? '' : 'none'; saddleBtn.style.display = K.key === 'cards' ? '' : 'none';
    cBtn.textContent = R === 3 ? 'Remove card C' : 'Add card C (video gains)';
    pLabel.textContent = mix ? `p = ${N(p)}` : 'p (needs two cards)';
    pSlider.value = p; pSlider.disabled = !mix;
    bestBtn.textContent = showBest ? 'Hide best mix' : 'Show best mix';
    modeHead.textContent = `${K.colP} plays:`;
    modeBtns.forEach((b, i) => { b.className = 'sim-btn ' + (String(mode) === b.dataset.m ? 'go' : 'ghost'); if (i) b.textContent = `always ${K.cshort[i - 1]}`; });
    counter.textContent = `ROUNDS ${n}`;
    const canPlay = A.active.length === 1 || A.active.length === 2;
    [stepBtn, playBtn].forEach(b => { b.disabled = !canPlay; b.style.opacity = canPlay ? 1 : .45; });
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';

    if (!guessed) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: which card gives ${K.rowP} the best guarantee?`),
        ...M.map((_, i) => btn(K.short[i], () => guess(i))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ key: K.key, rows: R, saddle: A.saddles.length > 0, cDominated: R === 3 && A.domBy[2] >= 0,
      cardsVideo: K.key === 'cards' && same(M, CASES.cards.M), drillVideo: K.key === 'drill' && same(M, CASES.drill.M),
      p, mode, rounds: n,
      oneCellChanged: R === 2 && M.flat().filter((x, i) => x !== K.M.flat()[i]).length === 1 });
  }
  function expected(A) {
    if (A.active.length === 1) { const r = M[A.active[0]]; return mode === 'smart' ? Math.min(...r) : r[mode]; }
    if (!A.mix) return null;
    const a = A.mix.gA(p), b = A.mix.gB(p);
    return mode === 'smart' ? Math.min(a, b) : mode === 0 ? a : b;
  }

  load('cards');
  draw();
  return () => stop();
}
