// V68 Try it: build a two-week keep-or-replace policy for a van.
// The learner fills the table backward: average resale, week 2 rows, the average of the week 2 winners,
// then week 1 rows. Before each keep-or-replace choice they guess. Inputs (earnings, cost, wear chance,
// resale) update every number live. Van and pump cases from the video, plus random data.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', SOFT = '#b2bdd9', MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    van: { key: 'van', label: 'Van (video)', thing: 'van', Es: 6, Ew: 2, c: 5, pt: 5, Rs: 3, Rw: 0 },
    pump: { key: 'pump', label: 'Pump (video)', thing: 'pump', Es: 8, Ew: 3, c: 7, pt: 5, Rs: 2, Rw: 0 },
  };
  let P = { ...CASES.van }, random = false, step = 0;
  let msg = '', msgOk = true, spoiled = false, goodGuesses = 0;

  // ---------- maths ----------
  const R3 = x => Math.round(x * 1000) / 1000;
  const p = () => P.pt / 10, q = () => (10 - P.pt) / 10;
  const half = () => P.pt === 5;
  const avg = (a, b) => half() ? `(${fmt(a)} + ${fmt(b)}) ÷ 2` : `(${10 - P.pt} × ${fmt(a)} + ${P.pt} × ${fmt(b)}) ÷ 10`;
  const chance = x10 => (x10 === 5 ? '1 in 2' : `${x10} in 10`);
  function V() {
    const A = R3(q() * P.Rs + p() * P.Rw);
    const K2s = R3(P.Es + A), R2 = R3(P.Es - P.c + A), K2w = R3(P.Ew + P.Rw);
    const V2s = Math.max(K2s, R2), V2w = Math.max(K2w, R2);
    const F = R3(q() * V2s + p() * V2w);
    const K1s = R3(P.Es + F), R1 = R3(P.Es - P.c + F), K1w = R3(P.Ew + V2w);
    const V1s = Math.max(K1s, R1), V1w = Math.max(K1w, R1);
    return { A, K2s, R2, K2w, V2s, V2w, F, K1s, R1, K1w, V1s, V1w };
  }
  // decision steps: which cell, keep value, replace value
  const DEC = {
    2: v => ({ week: 2, row: 'sound', k: v.K2s, r: v.R2 }),
    3: v => ({ week: 2, row: 'worn', k: v.K2w, r: v.R2 }),
    5: v => ({ week: 1, row: 'sound', k: v.K1s, r: v.R1 }),
    6: v => ({ week: 1, row: 'worn', k: v.K1w, r: v.R1 }),
  };
  const winner = d => (d.r > d.k + 1e-9 ? 'replace' : d.k > d.r + 1e-9 ? 'keep' : 'tie');
  const isVideo = () => !random && ['Es', 'Ew', 'c', 'pt', 'Rs', 'Rw'].every(k => P[k] === CASES[P.key][k]);

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const svg = s('svg', { role: 'img', 'aria-label': 'Two-week table of keep and replace values' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' });
  const fb = h('div', { style: { marginTop: '.7rem', fontWeight: 650, lineHeight: 1.45 } });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const caseBtns = Object.values(CASES).map(c => { const b = btn(c.label, () => loadCase(c.key)); b.dataset.k = c.key; return b; });
  const stepBtn = btn('Next step ›', () => next(), 'go');

  const stepper = (color, name, key, min, max) => {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } }, name);
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const minus = btn('−', () => { P[key] = Math.max(min, P[key] - 1); edited(); });
    const plus = btn('+', () => { P[key] = Math.min(max, P[key] + 1); edited(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), val, key };
  };
  const steppers = [
    stepper(C.cyan, 'Sound earns', 'Es', 0, 15), stepper(C.amber, 'Worn earns', 'Ew', 0, 15),
    stepper(C.pink, 'Replace cost', 'c', 1, 15), stepper(C.violet, 'Chance to wear', 'pt', 0, 10),
    stepper(C.cyan, 'Sound resale', 'Rs', 0, 15), stepper(C.amber, 'Worn resale', 'Rw', 0, 15)];

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: keep or replace the van?'),
    h('p', { class: 'sub' }, 'Work backward: fill the last week first, then carry the best totals into week 1. Guess each choice before it is shown.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data', () => newData())),
          svg,
          h('div', { class: 'sim-row' }, counter, stepBtn, btn('Fill all', () => { if (step < 6) spoiled = true; step = 6; msg = ''; draw(); }),
            btn('Reset', () => { if (random) newData(); else restart(); }, 'ghost')),
          guessRow, fb),
        h('div', { class: 'sim-card' },
          pill('CHANGE THE NUMBERS', C.amber), ...steppers.map(x => x.row))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Van: fill the table step by step until every row shows a choice.',
      check: st => st.video && st.key === 'van' && st.step >= 6,
      why: 'In both weeks we keep a sound van and replace a worn one. That rule for each condition and week is the policy.' },
    { text: 'Van: change the wear chance or a resale price so that keeping a worn van wins in week 2.',
      check: st => st.key === 'van' && !st.random && st.keepWornW2,
      why: 'Replacing pays only when the new van brings more later money. More wear or a lower sound resale shrinks that gain.' },
    { text: 'Pump: fill the table. Which row gives different advice in the two weeks?',
      check: st => st.video && st.key === 'pump' && st.step >= 6,
      why: 'A worn pump is replaced in week 1 but kept in week 2. With less work left, the 7-coin payment does not pay back.' },
    { text: 'Press "New data" and guess all four choices right the first time.',
      check: st => st.random && st.step >= 6 && st.perfect,
      why: 'You worked backward: last week first, then the average of the winning totals for week 1.' },
  ]);

  // ---------- actions ----------
  function loadCase(k) { P = { ...CASES[k] }; random = false; restart(); }
  function newData() {
    const Es = rnd(4, 10), Ew = rnd(0, Es - 2), c = rnd(2, Es), Rs = rnd(1, 6);
    P = { ...CASES.van, key: 'van', label: '', Es, Ew, c, pt: rnd(2, 8), Rs, Rw: rnd(0, Math.min(2, Rs - 1)) };
    random = true; restart();
  }
  function restart() { step = 0; msg = ''; spoiled = false; goodGuesses = 0; draw(); }
  function edited() { if (step > 0) spoiled = true; msg = ''; draw(); }
  const where = d => `week ${d.week}, ${d.row} ${P.thing}`;
  function next() {
    if (step >= 6) return;
    if (DEC[step + 1]) {
      spoiled = true;
      const d = DEC[step + 1](V()), w = winner(d);
      msg = w === 'tie' ? `It is a tie at ${fmt(d.k)}: either choice is fine. We keep.`
        : `${w === 'keep' ? 'Keep' : 'Replace'} wins: ${fmt(Math.max(d.k, d.r))} > ${fmt(Math.min(d.k, d.r))}.`;
      msgOk = true;
    } else msg = '';
    step++; draw();
  }
  function guess(choice) {
    if (!DEC[step + 1]) return;
    const d = DEC[step + 1](V()), w = winner(d);
    if (w === 'tie' || w === choice) {
      msg = (w === 'tie' ? `Both give ${fmt(d.k)}, so either is right.` : `Yes! ${choice === 'keep' ? 'Keep' : 'Replace'}: ${fmt(Math.max(d.k, d.r))} beats ${fmt(Math.min(d.k, d.r))}.`);
      msgOk = true; goodGuesses++; step++;
    } else {
      msg = `Not this time. ${choice === 'keep' ? 'Keep' : 'Replace'} gives ${fmt(choice === 'keep' ? d.k : d.r)}, the other gives ${fmt(choice === 'keep' ? d.r : d.k)}. Look at both totals and try again.`;
      msgOk = false; spoiled = true;
    }
    draw();
  }

  // ---------- picture ----------
  const F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': Math.max(o.size || 15, NARROW ? 14 : 0) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO,
  }, txt);
  const G = NARROW
    ? { VW: 400, VH: 400, cw: 120, chh: 128, c1: 2, n1: 142, c2: 160, n2: 297, sx: 316, sw: 82, rows: [56, 246], nr: 17 }
    : { VW: 700, VH: 380, cw: 180, chh: 120, c1: 8, n1: 228, c2: 270, n2: 494, sx: 540, sw: 150, rows: [56, 236], nr: 24 };
  svg.setAttribute('viewBox', `0 0 ${G.VW} ${G.VH}`);

  function arrow(x1, y1, x2, y2, col, dash, label, lpos) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, A = 11;
    if (len < 24) return [s('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': dash ? '4 3' : null })];
    const bx = x2 - ux * A, by = y2 - uy * A, out = [
      s('line', { x1, y1, x2: bx, y2: by, stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': dash ? '6 5' : null }),
      s('polygon', { points: `${x2},${y2} ${bx - uy * A * .55},${by + ux * A * .55} ${bx + uy * A * .55},${by - ux * A * .55}`, fill: col })];
    if (label) out.push(T(x1 + dx * (lpos || .5) + 4, y1 + dy * (lpos || .5) + (dy < 0 ? -6 : 16), label, { fill: col, size: 13 }));
    return out;
  }

  function cell(x, y, week, row, v) {
    const k = [], sound = row === 'sound', col = sound ? C.cyan : C.amber;
    const decStep = week === 2 ? (sound ? 2 : 3) : (sound ? 5 : 6), shown = step >= decStep;
    const d = DEC[decStep](v), w = winner(d), isNext = step + 1 === decStep;
    k.push(s('rect', { x, y, width: G.cw, height: G.chh, rx: 12, fill: C.bg, stroke: isNext ? C.pink : col, 'stroke-width': isNext ? 3 : 1.6 }));
    k.push(T(x + 10, y + 24, sound ? 'SOUND' : 'WORN', { fill: col, size: 14 }));
    [['Keep', d.k, 'keep'], [NARROW ? 'Repl.' : 'Replace', d.r, 'replace']].forEach(([lab, val, kind], i) => {
      const ly = y + 52 + i * 34, win = shown && (w === kind || (w === 'tie' && kind === 'keep'));
      if (win) k.push(s('rect', { x: x + 5, y: ly - 22, width: G.cw - 10, height: 30, rx: 8, fill: GOLD, 'fill-opacity': .18, stroke: GOLD }));
      const fs = NARROW ? 14 : 15;
      k.push(T(x + 10, ly, lab, { fill: win ? GOLD : C.ink, size: fs, w: 650 }),
        T(x + G.cw - 10, ly, (shown || isNext) ? fmt(val) + (win && !NARROW ? ' ✓' : '') : '?', { fill: win ? GOLD : (shown || isNext) ? C.ink : C.muted, size: fs, anchor: 'end' }));
    });
    return k;
  }

  function node(x, y, val, shown, label) {
    return [s('circle', { cx: x, cy: y, r: G.nr, fill: C.card, stroke: C.violet, 'stroke-width': 2.5 }),
      T(x, y + 5, shown ? fmt(val) : '?', { fill: shown ? C.violet : C.muted, size: NARROW ? 12 : 14, anchor: 'middle' }),
      T(x, y + G.nr + 15, label, { fill: C.violet, size: 12, anchor: 'middle', w: 600 })];
  }

  function drawPic(v) {
    const k = [], [ys, yw] = G.rows, my = (ys + G.chh + yw) / 2;
    const midS = ys + G.chh / 2, midW = yw + G.chh / 2;
    k.push(T(G.c1 + G.cw / 2, 30, 'WEEK 1', { fill: SOFT, size: 14, anchor: 'middle' }),
      T(G.c2 + G.cw / 2, 30, 'WEEK 2', { fill: SOFT, size: 14, anchor: 'middle' }),
      T(G.sx + G.sw / 2, 30, 'SALE', { fill: SOFT, size: 14, anchor: 'middle' }));
    const pTxt = half() ? '½' : `${P.pt}/10`, qTxt = half() ? '½' : `${10 - P.pt}/10`;
    // week 1 -> node 1 -> week 2
    k.push(...arrow(G.c1 + G.cw, midS, G.n1 - G.nr, my - 6, C.cyan));
    k.push(...arrow(G.c1 + G.cw, midW - 22, G.n1 - G.nr + 2, my + 8, C.pink, true));
    k.push(...arrow(G.c1 + G.cw, midW + 20, G.c2, midW + 20, C.amber, false, NARROW ? '' : 'keep', .45));
    // phone: a long chance like "6/10" has no room before the week 2 cells (the note below states it)
    const tight = NARROW && !half();
    k.push(...arrow(G.n1 + 6, my - G.nr + 2, G.c2, midS + 10, C.cyan, false, tight ? '' : qTxt, .35));
    k.push(...arrow(G.n1 + 6, my + G.nr - 2, G.c2, midW - 10, C.amber, false, tight ? '' : pTxt, .35));
    // week 2 -> node 2 -> sale
    k.push(...arrow(G.c2 + G.cw, midS, G.n2 - G.nr, my - 6, C.cyan));
    k.push(...arrow(G.c2 + G.cw, midW - 22, G.n2 - G.nr + 2, my + 8, C.pink, true));
    const tagH = 54, tS = midS - tagH / 2, tW = midW - tagH / 2;
    k.push(...arrow(G.c2 + G.cw, midW + 20, G.sx, tW + tagH - 8, C.amber));
    k.push(...arrow(G.n2 + 6, my - G.nr + 2, G.sx, tS + tagH - 6, C.cyan, false, NARROW ? '' : qTxt, .4));
    k.push(...arrow(G.n2 + 6, my + G.nr - 2, G.sx, tW + 8, C.amber, false, NARROW ? '' : pTxt, .4));
    k.push(...node(G.n1, my, v.F, step >= 4, 'avg'), ...node(G.n2, my, v.A, step >= 1, 'avg'));
    // sale tags
    [[tS, P.Rs, C.cyan, 'sound'], [tW, P.Rw, C.amber, 'worn']].forEach(([ty, val, col, lab]) => {
      k.push(s('rect', { x: G.sx, y: ty, width: G.sw, height: tagH, rx: 10, fill: C.bg, stroke: col, 'stroke-width': 2 }),
        T(G.sx + G.sw / 2, ty + 24, String(val), { fill: col, size: 20, anchor: 'middle' }),
        T(G.sx + G.sw / 2, ty + 44, lab, { fill: col, size: 12, anchor: 'middle', w: 600 }));
    });
    k.push(...cell(G.c1, ys, 1, 'sound', v), ...cell(G.c1, yw, 1, 'worn', v), ...cell(G.c2, ys, 2, 'sound', v), ...cell(G.c2, yw, 2, 'worn', v));
    k.push(T(G.VW / 2, G.VH - 8, 'pink dashed = replace (starts the work sound)', { fill: C.pink, size: 12, anchor: 'middle', w: 600, font: SANS }));
    svg.replaceChildren(...k);
  }

  const STEP_NAME = ['Start', 'Average resale', 'Week 2, sound', 'Week 2, worn', 'Average of week 2 winners', 'Week 1, sound', 'Week 1, worn'];

  function draw() {
    const v = V();
    drawPic(v);
    const th = P.thing, cmp = d => winner(d) === 'tie' ? 'tie, keep' : winner(d);
    const lines = [];
    if (step === 0) lines.push(['Week 2 is the last choice, so we solve it first.', C.muted], 'Press "Next step".');
    const cur = n => (n === step ? GOLD : C.ink);
    if (step >= 1) lines.push([`Average resale after sound work:`, cur(1)], [`  ${avg(P.Rs, P.Rw)} = ${fmt(v.A)}`, cur(1)]);
    if (step >= 2) lines.push([`Week 2 sound: keep ${P.Es} + ${fmt(v.A)} = ${fmt(v.K2s)}`, cur(2)],
      [`  replace ${P.Es} − ${P.c} + ${fmt(v.A)} = ${fmt(v.R2)}; best: ${cmp(DEC[2](v))}`, cur(2)]);
    if (step >= 3) lines.push([`Week 2 worn: keep ${P.Ew} + ${P.Rw} = ${fmt(v.K2w)}`, cur(3)],
      [`  replace ${P.Es} − ${P.c} + ${fmt(v.A)} = ${fmt(v.R2)}; best: ${cmp(DEC[3](v))}`, cur(3)]);
    if (step >= 4) lines.push([`Average of week 2 winners:`, cur(4)], [`  ${avg(v.V2s, v.V2w)} = ${fmt(v.F)}`, cur(4)]);
    if (step >= 5) lines.push([`Week 1 sound: keep ${P.Es} + ${fmt(v.F)} = ${fmt(v.K1s)}`, cur(5)],
      [`  replace ${P.Es} − ${P.c} + ${fmt(v.F)} = ${fmt(v.R1)}; best: ${cmp(DEC[5](v))}`, cur(5)]);
    if (step >= 6) {
      lines.push([`Week 1 worn: keep ${P.Ew} + ${fmt(v.V2w)} = ${fmt(v.K1w)}`, cur(6)],
        [`  replace ${P.Es} − ${P.c} + ${fmt(v.F)} = ${fmt(v.R1)}; best: ${cmp(DEC[6](v))}`, cur(6)]);
      const act = n => (winner(DEC[n](v)) === 'replace' ? 'replace' : 'keep');
      lines.push(' ', ['Policy:', C.green],
        [`  Week 1: sound → ${act(5)}, worn → ${act(6)}`, C.green],
        [`  Week 2: sound → ${act(2)}, worn → ${act(3)}`, C.green],
        [`Best totals in week 1: ${fmt(v.V1s)} sound, ${fmt(v.V1w)} worn`, C.green]);
    }
    fbox(box, lines);
    note.textContent = step < 4
      ? `A ${th} that starts the work sound stays sound with chance ${chance(10 - P.pt)}. A kept worn ${th} stays worn.`
      : `Starting the work sound uses the average of the two best week 2 totals. Keeping a worn ${th} uses only the worn total.`;
    if (!half()) note.textContent += ' Chances are not equal: multiply each amount by its chance, then add the results.';

    counter.textContent = `STEP ${step} OF 6 · ${STEP_NAME[step].toUpperCase()}`;
    stepBtn.disabled = step >= 6; stepBtn.style.opacity = step >= 6 ? .45 : 1;
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (!random && b.dataset.k === P.key ? 'go' : 'ghost'); });
    steppers.forEach(x => { x.val.textContent = x.key === 'pt' ? chance(P.pt) : String(P[x.key]); });

    if (step < 6 && DEC[step + 1]) {
      const d = DEC[step + 1](v);
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: ${where(d)}, keep or replace?`),
        btn('Keep', () => guess('keep')), btn('Replace', () => guess('replace')));
    } else guessRow.style.display = 'none';
    fb.textContent = msg; fb.style.color = msgOk ? C.green : C.pink; fb.style.display = msg ? '' : 'none';

    chal.update({ video: isVideo(), key: P.key, random, step, keepWornW2: P.Es === 6 && P.Ew === 2 && P.c === 5 && v.K2w > v.R2 + 1e-9, perfect: !spoiled && goodGuesses >= 4 });
  }

  draw();
  return () => {};
}
