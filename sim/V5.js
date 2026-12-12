// Try it: split the fund between two projects (budget allocation with an exposure limit).
// The learner places x tokens in Project One and y tokens in Project Two (graph tap, - / + buttons, one-token moves).
// They see the budget check, the exposure-limit check, the projected gain with the full calculation,
// can change the two gain rates and the limit, run random splits, and solve 3 self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, fmt, challenges } = kit;
  const RED = '#fb7185';
  const FUND = 100, START = [60, 40], DEF = { r1: 4, r2: 7, lim: 40 };
  let x = START[0], y = START[1];
  let r1 = DEF.r1, r2 = DEF.r2, lim = DEF.lim;          // rates in %, limit in % of the fund
  let trials = 0, okCount = 0, bestFound = -1, flash = '', flashT = 0;

  // gains in hundredths of a token, so every sum is exact
  const gainH = (a, b) => r1 * a + r2 * b;
  const limTokens = () => lim * FUND / 100;
  const bestSplit = () => (r2 > r1 ? [FUND - limTokens(), limTokens()] : [FUND, 0]);
  const bestH = () => { const [a, b] = bestSplit(); return gainH(a, b); };
  const dec = r => fmt(r / 100);                        // 4 -> 0.04
  const tok = v => fmt(v / 100);                        // hundredths -> tokens

  // ---------- elements ----------
  const svg = s('svg', { viewBox: '0 0 560 470', role: 'img', 'aria-label': 'Graph of the split: Project One tokens across, Project Two tokens up' });
  const box = h('div');
  const note = h('div', { class: 'sim-note' });
  const stats = h('div', { class: 'sim-note' });
  const ch = h('div');
  const statusEl = h('div', { style: { fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.35, marginBottom: '.6rem' } });
  const gainEl = h('div', { style: { font: '700 1.5rem/1.3 Consolas, monospace', color: C.amber, marginBottom: '.6rem' } });

  const valPill = col => h('span', { class: 'sim-pill', style: { fontSize: '1.25rem', minWidth: '3.6rem', textAlign: 'center', color: col, borderColor: col } });
  const xVal = valPill(C.cyan), yVal = valPill(C.pink);
  const r1Val = valPill(C.cyan), r2Val = valPill(C.pink), limVal = valPill(C.amber);
  const big = b => { b.style.minWidth = '3rem'; b.style.fontSize = '1.15rem'; return b; };
  const ctrl = (name, col, val, steps) => h('div', { class: 'sim-row', style: { flexWrap: 'wrap' } },
    h('span', { style: { minWidth: '7.4rem', fontWeight: 650, color: col } }, name),
    h('span', { style: { display: 'inline-flex', flexWrap: 'nowrap', alignItems: 'center', gap: '.4rem', marginLeft: 'auto' } },
      ...steps.slice(0, steps.length / 2).map(([t, f]) => big(btn(t, f))), val,
      ...steps.slice(steps.length / 2).map(([t, f]) => big(btn(t, f)))));

  // two holding meters: 100 slots each, the limit marked on Project Two
  function makeMeter(name, col, withLimit) {
    const fill = h('div', { style: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '0%', background: col, opacity: 0.85, borderRadius: '4px' } });
    const over = h('div', { style: { position: 'absolute', top: 0, bottom: 0, background: RED, opacity: 0.9, borderRadius: '0 4px 4px 0', display: 'none' } });
    const mark = h('div', { style: { position: 'absolute', top: '-5px', bottom: '-5px', width: '3px', background: C.amber, display: withLimit ? 'block' : 'none' } });
    const bar = h('div', { style: { position: 'relative', flex: '1', minWidth: 0, height: '24px', border: `1.5px solid ${col}`, borderRadius: '6px', background: C.bg } }, fill, over, mark);
    const num = h('span', { style: { font: '700 1rem Consolas, monospace', minWidth: '4.6rem', textAlign: 'right', color: col } });
    const el = h('div', { style: { display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.55rem' } },
      h('span', { style: { minWidth: '6.6rem', fontWeight: 650, color: col } }, name), bar, num);
    return {
      el,
      set(v, cap) {
        const okPart = withLimit ? Math.min(v, cap) : v;
        fill.style.width = okPart + '%';
        if (withLimit) {
          mark.style.left = `calc(${cap}% - 1px)`;
          over.style.display = v > cap ? 'block' : 'none';
          over.style.left = cap + '%';
          over.style.width = Math.max(0, v - cap) + '%';
        }
        num.textContent = `${v} tok`;
      }
    };
  }
  const m1 = makeMeter('Project One', C.cyan, false);
  const m2 = makeMeter('Project Two', C.pink, true);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: split the fund'),
    h('p', { class: 'sub' }, 'The fund has 100 tokens. Project One earns 4%, Project Two earns 7%. Project Two may hold at most 40% of the fund. Place the tokens and find the largest projected gain. Then try a new rate or a new limit.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' }, svg,
        h('div', { class: 'sim-note' }, 'Gold dot = your split. Blue diagonal = all 100 tokens used. Pink dashed line = the limit. Green = feasible splits. Tap the graph to move the dot.'),
        ctrl('Project One, x', C.cyan, xVal, [['−10', () => change(-10, 0)], ['−1', () => change(-1, 0)], ['+1', () => change(1, 0)], ['+10', () => change(10, 0)]]),
        ctrl('Project Two, y', C.pink, yVal, [['−10', () => change(0, -10)], ['−1', () => change(0, -1)], ['+1', () => change(0, 1)], ['+10', () => change(0, 10)]]),
        h('div', { class: 'sim-row' },
          btn('Move 1 token: One → Two', () => change(-1, 1)),
          btn('Move 1 token: Two → One', () => change(1, -1))),
        h('div', { class: 'sim-row' },
          h('span', { style: { fontWeight: 650, color: C.muted } }, 'Video splits:'),
          btn('60, 40', () => setSplit(60, 40)),
          btn('70, 30', () => setSplit(70, 30)),
          btn('80, 20', () => setSplit(80, 20)),
          btn('100, 0', () => setSplit(100, 0)),
          btn('55, 45', () => setSplit(55, 45))),
        h('div', { class: 'sim-row' },
          btn('Random split', randomSplit, 'go'),
          btn('Start again', () => { trials = 0; okCount = 0; bestFound = -1; setSplit(START[0], START[1]); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, gainEl, m1.el, m2.el, box, note, stats),
        h('div', { class: 'sim-card' },
          h('div', { style: { fontWeight: 700, marginBottom: '.2rem' } }, 'Change the numbers'),
          ctrl('Rate One', C.cyan, r1Val, [['−', () => setRule('r1', -1)], ['+', () => setRule('r1', 1)]]),
          ctrl('Rate Two', C.pink, r2Val, [['−', () => setRule('r2', -1)], ['+', () => setRule('r2', 1)]]),
          ctrl('Limit on Two', C.amber, limVal, [['−10', () => setRule('lim', -10)], ['+10', () => setRule('lim', 10)]]),
          h('div', { class: 'sim-row' }, btn('Video numbers: 4%, 7%, 40%', () => { r1 = DEF.r1; r2 = DEF.r2; lim = DEF.lim; bestFound = -1; draw(); }))),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Use all 100 tokens, but break the exposure limit.',
      check: st => st.total === FUND && st.y > st.limT,
      why: `Right! The total is fine, but Project Two holds more than its limit. Like 55, 45: 45 > 40. Not feasible.` },
    { text: 'With the video numbers (4%, 7%, limit 40%), find the feasible split with the largest projected gain.',
      check: st => st.r1 === 4 && st.r2 === 7 && st.lim === 40 && st.x === 60 && st.y === 40,
      why: 'Yes! 0.04 × 60 + 0.07 × 40 = 2.4 + 2.8 = 5.2 tokens. The better rate is filled up to its limit.' },
    { text: 'Change the limit to 30% (keep 4% and 7%). Find the new best split.',
      check: st => st.r1 === 4 && st.r2 === 7 && st.lim === 30 && st.x === 70 && st.y === 30,
      why: 'Correct! 0.04 × 70 + 0.07 × 30 = 2.8 + 2.1 = 4.9 tokens. A smaller limit stops us earlier.' },
  ]);

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, VH = NARROW ? 410 : 470, F = NARROW ? 1.2 : 1;
  const X0 = NARROW ? 50 : 62, X1 = VW - 18, Y0 = VH - (NARROW ? 56 : 58), Y1 = 18;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const px = v => X0 + v * (X1 - X0) / FUND;
  const py = v => Y0 - v * (Y0 - Y1) / FUND;
  const clamp = v => Math.max(0, Math.min(FUND, Math.round(v)));

  // ---------- actions ----------
  function warn(msg) {
    flash = msg; clearTimeout(flashT);
    flashT = setTimeout(() => { flash = ''; draw(); }, 2600);
    draw();
  }
  function change(dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0) return warn('No negative holdings! Zero is the smallest holding.');
    if (nx > FUND || ny > FUND) return warn('The fund has only 100 tokens.');
    x = nx; y = ny; flash = ''; draw();
  }
  function setSplit(a, b) { x = a; y = b; flash = ''; draw(); }
  function setRule(which, d) {
    if (which === 'r1') r1 = Math.max(1, Math.min(10, r1 + d));
    if (which === 'r2') r2 = Math.max(1, Math.min(10, r2 + d));
    if (which === 'lim') lim = Math.max(0, Math.min(100, lim + d));
    bestFound = -1; draw();
  }
  function randomSplit() {
    x = rnd(0, FUND); y = FUND - x; trials++;
    if (y <= limTokens()) { okCount++; bestFound = Math.max(bestFound, gainH(x, y)); }
    flash = ''; draw();
  }

  // drag / tap on the graph
  let dragging = false;
  const toSvg = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const place = e => {
    const p = toSvg(e);
    const nx = clamp((p.x - X0) / (X1 - X0) * FUND), ny = clamp((Y0 - p.y) / (Y0 - Y1) * FUND);
    if (nx !== x || ny !== y) { x = nx; y = ny; draw(); }
  };
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); flash = ''; place(e); });
  svg.addEventListener('pointermove', e => { if (dragging) place(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });

  // ---------- draw ----------
  function draw() {
    const L = limTokens(), total = x + y;
    const budgetOk = total === FUND, limitOk = y <= L, ok = budgetOk && limitOk;
    const g = gainH(x, y), best = bestH();
    const mono = 'Consolas, monospace', sans = 'Segoe UI, Arial, sans-serif';
    const k = [];
    const lab = (tx, ty, txt, col, anchor = 'start') => s('text', { x: tx, y: ty, fill: col, 'font-size': 15 * F, 'font-weight': 700, 'font-family': sans, 'text-anchor': anchor, stroke: C.bg, 'stroke-width': 4, 'paint-order': 'stroke' }, txt);

    // allowed band under the limit
    k.push(s('rect', { x: px(0), y: py(L), width: px(FUND) - px(0), height: py(0) - py(L), fill: C.green, 'fill-opacity': 0.07 }));

    // grid
    for (let v = 0; v <= FUND; v += 10) {
      const major = v % 20 === 0 || !NARROW;
      k.push(s('line', { x1: px(v), x2: px(v), y1: py(0), y2: py(FUND), stroke: C.line }));
      k.push(s('line', { x1: px(0), x2: px(FUND), y1: py(v), y2: py(v), stroke: C.line }));
      if (major) {
        k.push(s('text', { x: px(v), y: Y0 + 20 * F, fill: C.cyan, 'font-size': 13 * F, 'text-anchor': 'middle', 'font-family': mono }, v));
        if (v > 0) k.push(s('text', { x: X0 - 8, y: py(v) + 5, fill: C.pink, 'font-size': 13 * F, 'text-anchor': 'end', 'font-family': mono }, v));
      }
    }
    k.push(s('line', { x1: px(0), x2: px(FUND), y1: py(0), y2: py(0), stroke: C.cyan, 'stroke-width': 2.5 }));
    k.push(s('line', { x1: px(0), x2: px(0), y1: py(0), y2: py(FUND), stroke: C.pink, 'stroke-width': 2.5 }));
    k.push(s('text', { x: X1, y: VH - 8, fill: C.cyan, 'font-size': 14 * F, 'text-anchor': 'end', 'font-family': sans, 'font-weight': 650 }, 'x = Project One (tokens) →'));
    const midY = (Y0 + Y1) / 2;
    const AX = NARROW ? 18 : 16;
    k.push(s('text', { x: AX, y: midY, fill: C.pink, 'font-size': 14 * F, 'text-anchor': 'middle', 'font-family': sans, 'font-weight': 650, transform: `rotate(-90 ${AX} ${midY})` }, 'y = Project Two (tokens) →'));

    // budget diagonal, limit line, feasible segment
    k.push(s('line', { x1: px(0), y1: py(FUND), x2: px(FUND), y2: py(0), stroke: C.cyan, 'stroke-width': 2.5, 'stroke-opacity': 0.75 }));
    k.push(s('line', { x1: px(0), y1: py(L), x2: px(FUND), y2: py(L), stroke: C.pink, 'stroke-width': 2.5, 'stroke-dasharray': '9 7' }));
    k.push(s('line', { x1: px(FUND), y1: py(0), x2: px(FUND - L), y2: py(L), stroke: C.green, 'stroke-width': 7, 'stroke-linecap': 'round' }));
    // limit label just under the dashed line, on the left (away from the dot and its label)
    k.push(lab(px(2), L >= 12 ? py(Math.min(90, L)) + 20 * F : py(L) - 8, `y = ${L} (limit)`, C.pink));
    k.push(lab(px(7), py(97), 'x + y = 100', C.cyan));

    // the best split for these numbers (shown once the learner has reached it)
    const [ba, bb] = bestSplit();
    if (ok && g === best) {
      k.push(s('circle', { cx: px(ba), cy: py(bb), r: 24 * F, fill: 'none', stroke: C.amber, 'stroke-width': 2.5, 'stroke-dasharray': '4 4' }));
    }

    // the split
    const col = ok ? C.amber : RED;
    const cx = px(x), cy = py(y);
    k.push(s('circle', { cx, cy, r: 17 * F, fill: col, 'fill-opacity': 0.2 }));
    k.push(s('circle', { cx, cy, r: 9 * F, fill: col, stroke: C.bg, 'stroke-width': 2 }));
    const right = NARROW ? x <= 50 : x <= 55;
    const lx = right ? cx + 15 * F : cx - 15 * F, anc = right ? 'start' : 'end';
    if (NARROW) {                                   // two short lines, so the label fits the phone graph
      const l1 = y > 88 ? cy + 30 * F : cy - 22 * F;
      k.push(lab(lx, l1, `(${x}, ${y})`, col, anc), lab(lx, l1 + 18 * F, `gain ${tok(g)}`, col, anc));
    } else {
      const ly = y > 88 ? cy + 30 * F : cy - 16 * F;
      k.push(lab(lx, ly, `(${x}, ${y}) · gain ${tok(g)}`, col, anc));
    }
    svg.replaceChildren(...k);

    // status
    if (ok) {
      statusEl.style.color = C.green;
      statusEl.replaceChildren(h('div', {}, '✓ FEASIBLE: every rule is followed'));
    } else {
      statusEl.style.color = RED;
      const why = [];
      if (total > FUND) why.push(`Budget broken: ${total} tokens, ${total - FUND} too many`);
      if (total < FUND) why.push(`Budget broken: ${FUND - total} tokens left in the tray`);
      if (!limitOk) why.push(`Limit broken: y = ${y} > ${L}`);
      statusEl.replaceChildren(h('div', {}, '✗ NOT FEASIBLE'), ...why.map(t => h('div', { style: { fontSize: '1rem' } }, t)));
    }
    gainEl.textContent = `Projected gain: ${tok(g)} tokens`;
    m1.set(x, FUND); m2.set(y, L);

    const per = r2 - r1;
    fbox(box, [
      [`Budget: x + y = ${x} + ${y} = ${total}  ${budgetOk ? '✓' : '≠ 100 ✗'}`, budgetOk ? C.green : RED],
      [`Limit:  ${lim}% of 100 = ${dec(lim)} × 100 = ${L} tokens`, C.amber],
      [`        y = ${y}  ${limitOk ? `≤ ${L} ✓` : `> ${L} ✗`}`, limitOk ? C.green : RED],
      [`Gain = ${dec(r1)} × ${x} + ${dec(r2)} × ${y}`, C.ink],
      [`     = ${tok(r1 * x)} + ${tok(r2 * y)} = ${tok(g)} tokens`, C.amber],
      [`1 token One → Two: ${dec(r2)} − ${dec(r1)} = ${per >= 0 ? '+' : '−'}${dec(Math.abs(per))}`, per > 0 ? C.green : per < 0 ? RED : C.muted],
    ]);

    note.style.color = flash ? RED : '';
    note.textContent = flash ? flash
      : ok && g === best ? `Best possible with these numbers! ${r2 > r1 ? 'The better rate is filled up to its limit.' : r2 < r1 ? 'Project One has the better rate, so it gets every token.' : 'The rates are equal, so every feasible split earns the same.'}`
      : ok ? `Feasible. Can you earn more? Each token moved to Project Two changes the gain by ${per >= 0 ? '+' : '−'}${dec(Math.abs(per))}.`
      : !budgetOk ? 'Use the whole fund: x + y must be exactly 100.'
      : `Too much in Project Two: the limit is ${L} tokens.`;
    stats.textContent = trials
      ? `Random splits: ${trials} · feasible: ${okCount} · best feasible gain found: ${bestFound < 0 ? '—' : tok(bestFound) + ' tokens'}`
      : 'Press “Random split” to test many splits of the 100 tokens fast.';

    xVal.textContent = x; yVal.textContent = y;
    r1Val.textContent = r1 + '%'; r2Val.textContent = r2 + '%'; limVal.textContent = lim + '%';

    chal.update({ x, y, r1, r2, lim, total, limT: L, ok, gain: g });
  }

  draw();
  return () => { clearTimeout(flashT); };
}
