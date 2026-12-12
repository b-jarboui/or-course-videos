// V44 Try it: which tent pays on average?
// The learner flips the ten day cards (busy chance p), edits profits or utility scores, and sees
// the expected profit, the two profit lines with their tie point, and the spread (variance).
// A day-by-day simulation (Step, Play/Pause, speed, Reset) grows the running average of each
// tent, so the learner sees it settle at the expected profit. Four self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const BLUE = '#60a5fa', GOLD = '#ffd166', SM = C.cyan, LG = C.violet, TC = [SM, LG];
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const VP = [[4, 6], [-2, 12]], VU = [[6, 7], [0, 9]], NAMES = ['Small tent', 'Large tent'], SHORT = ['Small', 'Large'];

  let cards, P, U, mode = 'coins', sel = [1, 0], shown = false, msg = '', msgOk = true;
  let days = 0, tot = [0, 0], hist = [[], []], last = null, timer = null, speed = 5, simMode = 'coins';
  const resetSim = () => { days = 0; tot = [0, 0]; hist = [[], []]; last = null; simMode = mode; };
  const loadVideo = () => { cards = [true, false, true, false, false, true, false, false, true, false]; P = VP.map(r => r.slice()); U = VU.map(r => r.slice()); resetSim(); };
  loadVideo();

  // ---------- maths ----------
  const num = x => { const v = Math.round(x * 10000) / 10000; return (v < 0 ? '−' : '') + String(Math.abs(v)); };
  const par = x => (x < 0 ? `(${num(x)})` : num(x));
  const plusT = x => (x < 0 ? ` − ${num(-x)}` : ` + ${num(x)}`);
  const NB = () => cards.filter(Boolean).length;
  const V = () => (mode === 'coins' ? P : U);
  const e10 = (T, i, nb) => T[i][0] * (10 - nb) + T[i][1] * nb;     // expected value × 10, exact
  const tieP = T => {                                                // p where the two lines meet
    const d = (T[0][1] - T[0][0]) - (T[1][1] - T[1][0]);
    if (d === 0) return null;
    const p = (T[1][0] - T[0][0]) / d;
    return p >= 0 && p <= 1 ? p : null;
  };
  const same = (A, B) => A.every((r, i) => r.every((v, j) => v === B[i][j]));

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const F = NARROW ? 1.15 : 1, VW = NARROW ? 400 : 700, VH = NARROW ? 496 : 320, UP = NARROW ? 0 : 3;   // laptop: the 700-wide picture is drawn smaller, so small labels grow
  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Day cards, profit table and expected profit lines' });
  const SW = VW, SH = NARROW ? 250 : 220;
  const svg2 = s('svg', { viewBox: `0 0 ${SW} ${SH}`, role: 'img', 'aria-label': 'Running average profit over many days' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink, fontSize: '1rem' } });
  const modeBtns = [['coins', 'Coins (profit)'], ['util', 'Utility points']].map(([k, t]) => {
    const b = btn(t, () => { mode = k; stop(); resetSim(); msg = ''; draw(); }); b.dataset.k = k; return b;
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()), 'go');
  const spLabel = h('span', { style: { fontWeight: 650, flex: '1 1 9rem' } });
  const spSlider = h('input', {
    type: 'range', min: 1, max: 50, step: 1, value: speed, 'aria-label': 'Days per tick',
    style: { flex: '1 1 10rem', minWidth: '0', accentColor: C.cyan, cursor: 'pointer', height: '2rem' },
    oninput: e => { speed = +e.target.value; spLabel.textContent = `Speed: ${speed} days per update`; },
  });
  const dayNote = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: which tent pays on average?'),
    h('p', { class: 'sub' }, 'Tap a day card to switch it between busy and quiet. Tap a profit, then use −1 or +1 to change it. Press Play to watch the average profit over many days.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          svg,
          h('div', { class: 'sim-row' }, selLabel, btn('−1', () => bump(-1)), btn('+1', () => bump(1))),
          h('div', { class: 'sim-row' }, ...modeBtns),
          guessRow, guessFb,
          h('div', { class: 'sim-row' }, btn('New data (random)', random), btn('Back to the video numbers', () => { stop(); loadVideo(); msg = ''; draw(); }))),
        h('div', { class: 'sim-card' },
          pill('RUN MANY MARKET DAYS', C.amber),
          svg2,
          h('div', { class: 'sim-row' }, btn('Step: 1 day', () => { stop(); addDays(1); draw(); }), playBtn, btn('Reset', () => { stop(); resetSim(); draw(); })),
          h('div', { class: 'sim-row' }, spLabel, spSlider),
          dayNote)),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));
  spLabel.textContent = `Speed: ${speed} days per update`;

  const chal = challenges(ch, [
    { text: 'Flip day cards until both tents have the same expected profit.',
      check: st => st.videoP && st.eS === st.eL,
      why: 'Yes! With 5 busy cards p = 0.5: small 4 + 2 × 0.5 = 5 and large −2 + 14 × 0.5 = 5.' },
    { text: 'With 4 busy cards and the video profits, run at least 200 days in coins.',
      check: st => st.videoP && st.nb === 4 && st.simMode === 'coins' && st.days >= 200,
      why: 'Single days jump between −2 and 12, but the averages settle near 4.8 (small) and 3.6 (large). That is what expected profit means.' },
    { text: 'Keep 4 busy cards. Change one large tent profit so both tents have the same expected profit.',
      check: st => st.nb === 4 && st.nDiff === 1 && st.diffRow === 1 && st.eS === st.eL,
      why: 'Right! Now the two lines cross exactly at p = 0.4, so both tents average the same.' },
    { text: 'Video numbers: find a busy chance where large has the higher expected profit, but small has the higher expected utility.',
      check: st => st.videoP && st.videoU && st.eL > st.eS && st.uS > st.uL,
      why: 'Well done! At p = 0.6 or 0.7 large earns more coins on average, but its loss scores 0 points, so a seller who fears a loss still prefers small.' },
  ]);

  // ---------- actions ----------
  function changed() { stop(); resetSim(); msg = ''; draw(); }
  function flip(i) { cards[i] = !cards[i]; changed(); }
  function bump(d) { const T = V(), [i, j] = sel; T[i][j] = Math.max(mode === 'coins' ? -9 : 0, Math.min(20, T[i][j] + d)); changed(); }
  function random() {
    stop();
    const nb = rnd(2, 8); cards = Array.from({ length: 10 }, (_, i) => i < nb).sort(() => Math.random() - .5);
    do { P = [[rnd(2, 7), rnd(3, 9)], [rnd(-5, 1), rnd(8, 16)]]; } while (P[0][0] === P[0][1]);
    U = [[rnd(4, 7), rnd(5, 8)], [0, rnd(7, 10)]];
    resetSim(); shown = false; msg = 'New data. Guess first: which tent pays more on average?'; msgOk = true; draw();
  }
  function guess(g) {
    const T = V(), nb = NB(), a = e10(T, 0, nb), b = e10(T, 1, nb), win = a > b ? 0 : b > a ? 1 : -1;
    if (g === win) { shown = true; msg = win === -1 ? 'Yes! They tie at this chance.' : `Yes! The ${NAMES[win].toLowerCase()} pays more on average.`; msgOk = true; }
    else { msg = 'Not quite. Multiply each number by its chance, then add.'; msgOk = false; }
    draw();
  }
  function addDays(n) {
    const T = simMode === 'coins' ? P : U, p = NB() / 10;
    for (let k = 0; k < n && days < 2000; k++) {
      const busy = Math.random() < p, j = busy ? 1 : 0;
      days++; tot[0] += T[0][j]; tot[1] += T[1][j];
      hist[0].push(tot[0] / days); hist[1].push(tot[1] / days);
      last = { busy, v: [T[0][j], T[1][j]] };
    }
  }
  function play() { if (days >= 2000) resetSim(); timer = setInterval(() => { addDays(speed); if (days >= 2000) stop(); draw(); }, 120); playBtn.textContent = '⏸ Pause'; }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, txt);

  function drawMain(nb) {
    const out = [], Tb = V(), p = nb / 10;
    // day cards
    const cw = NARROW ? 70 : 56, chh = NARROW ? 46 : 58, gap = NARROW ? 6 : 8, per = NARROW ? 5 : 10;
    const x0 = (VW - (per * cw + (per - 1) * gap)) / 2;
    cards.forEach((b, i) => {
      const x = x0 + (i % per) * (cw + gap), y = 6 + Math.floor(i / per) * (chh + 6), col = b ? BLUE : GOLD;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('rect', { x, y, width: cw, height: chh, rx: 8, fill: col, 'fill-opacity': .22, stroke: col, 'stroke-width': 2 }),
        T(x + cw / 2, y + chh / 2 + 6, b ? 'busy' : 'quiet', { fill: col, size: 14 + (UP ? 1 : 0) }));
      g.addEventListener('click', () => flip(i));
      out.push(g);
    });
    // table
    const ty = NARROW ? 112 : 84, lx = NARROW ? 8 : 14, cx = NARROW ? [110, 255] : [106, 206], cww = NARROW ? 135 : 92, rh = 50;
    out.push(T(cx[0] + cww / 2, ty + 18, `Quiet ×${num(1 - p)}`, { fill: GOLD, size: 14 + (UP ? 1 : 0) }),
      T(cx[1] + cww / 2, ty + 18, `Busy ×${num(p)}`, { fill: BLUE, size: 14 + (UP ? 1 : 0) }));
    [0, 1].forEach(i => {
      const y = ty + 28 + i * (rh + 8);
      out.push(T(lx, y + rh / 2 + 6, SHORT[i], { anchor: 'start', fill: TC[i], size: 17, font: SANS }));
      [0, 1].forEach(j => {
        const on = sel[0] === i && sel[1] === j, g = s('g', { style: 'cursor:pointer' });
        g.append(s('rect', { x: cx[j], y, width: cww, height: rh, rx: 9, fill: C.bg, stroke: on ? C.pink : TC[i], 'stroke-width': on ? 4 : 1.5 }),
          T(cx[j] + cww / 2, y + (mode === 'util' ? 25 : 32) * F, mode === 'coins' ? num(P[i][j]) : `${U[i][j]} pts`, { fill: Tb[i][j] < 0 ? C.pink : C.ink, size: mode === 'util' ? 19 : 22 }));
        if (mode === 'util') g.append(T(cx[j] + cww / 2, y + rh - 6, `for ${num(P[i][j])} coins`, { fill: C.muted, size: 12, w: 400 }));
        g.addEventListener('click', () => { sel = [i, j]; draw(); });
        out.push(g);
      });
    });
    // graph: value against busy chance p
    const gx0 = NARROW ? 52 : 372, gx1 = VW - 16, gy0 = NARROW ? 282 : 92, gy1 = NARROW ? 446 : 280;
    const all = Tb.flat(), lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = hi - lo || 1;
    const X = q => gx0 + q * (gx1 - gx0), Y = v => gy1 - (v - lo) / span * (gy1 - gy0);
    out.push(s('line', { x1: gx0, y1: gy1, x2: gx1, y2: gy1, stroke: C.muted, 'stroke-width': 1.5 }),
      s('line', { x1: gx0, y1: gy0, x2: gx0, y2: gy1, stroke: C.muted, 'stroke-width': 1.5 }));
    if (lo < 0) out.push(s('line', { x1: gx0, y1: Y(0), x2: gx1, y2: Y(0), stroke: C.line, 'stroke-dasharray': '4 4' }), T(gx0 - 6, Y(0) + 5, '0', { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 }));
    [lo, hi].forEach(v => out.push(T(gx0 - 6, Y(v) + 5, num(v), { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 })));
    [0, 0.5, 1].forEach(q => out.push(T(X(q), gy1 + 18, num(q), { fill: C.muted, size: 12 + UP, w: 400 })));
    out.push(T((gx0 + gx1) / 2, gy1 + 36 * F, 'busy chance p →', { fill: BLUE, size: 13 + UP }));
    const tp = tieP(Tb);
    if (tp !== null) {
      const tv = Tb[0][0] + (Tb[0][1] - Tb[0][0]) * tp;
      out.push(s('line', { x1: X(tp), y1: gy0, x2: X(tp), y2: gy1, stroke: C.amber, 'stroke-dasharray': '5 5' }),
        T(X(tp), gy0 - 6, `tie at p = ${num(tp)}`, { fill: C.amber, size: 12 + UP, anchor: tp > .7 ? 'end' : tp < .3 ? 'start' : 'middle' }),
        s('circle', { cx: X(tp), cy: Y(tv), r: 4, fill: C.amber }));
    }
    [0, 1].forEach(i => out.push(s('line', { x1: X(0), y1: Y(Tb[i][0]), x2: X(1), y2: Y(Tb[i][1]), stroke: TC[i], 'stroke-width': 3.5 })));
    out.push(s('line', { x1: X(p), y1: gy0, x2: X(p), y2: gy1, stroke: BLUE, 'stroke-width': 2 }));
    const upM = e10(Tb, 0, nb) >= e10(Tb, 1, nb) ? 0 : 1;   // the higher value's label goes above, the lower one below
    [0, 1].forEach(i => {
      const v = e10(Tb, i, nb) / 10;
      out.push(s('circle', { cx: X(p), cy: Y(v), r: 7, fill: TC[i], stroke: C.bg, 'stroke-width': 2 }));
      if (shown) out.push(T(X(p) + (p > .6 ? -10 : 10), Y(v) + (i === upM ? -8 : 18), num(v), { anchor: p > .6 ? 'end' : 'start', fill: TC[i], size: 15 }));
    });
    svg.replaceChildren(...out);
  }

  function drawSim(nb) {
    const out = [], Tb = simMode === 'coins' ? P : U;
    const x0 = 48, x1 = SW - 12, y0 = 14, y1 = SH - 34;
    const all = Tb.flat(), lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = hi - lo || 1;
    const Y = v => y1 - (v - lo) / span * (y1 - y0), maxD = Math.max(50, days), X = d => x0 + d / maxD * (x1 - x0);
    out.push(s('line', { x1: x0, y1, x2: x1, y2: y1, stroke: C.muted }), s('line', { x1: x0, y1: y0, x2: x0, y2: y1, stroke: C.muted }),
      T(x0 - 6, Y(hi) + 5, num(hi), { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 }), T(x0 - 6, Y(lo) + 5, num(lo), { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 }),
      T(x1, y1 + 18, `day ${maxD}`, { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 }), T(x0, y1 + 18, '0', { anchor: 'start', fill: C.muted, size: 12 + UP, w: 400 }),
      T((x0 + x1) / 2, y1 + 18, 'days →', { fill: C.muted, size: 12 + UP }));
    const upS = e10(Tb, 0, nb) >= e10(Tb, 1, nb) ? 0 : 1;
    [0, 1].forEach(i => {
      const ev = e10(Tb, i, nb) / 10;
      out.push(s('line', { x1: x0, y1: Y(ev), x2: x1, y2: Y(ev), stroke: TC[i], 'stroke-dasharray': '6 5', 'stroke-opacity': .7 }),
        T(x1 - 4, Y(ev) + (i === upS ? -6 : 16), shown ? `expected ${num(ev)}` : 'expected ?', { anchor: 'end', fill: TC[i], size: 12 + UP }));
      const H = hist[i];
      if (H.length) {
        const stepN = Math.max(1, Math.floor(H.length / 300)), pts = [];
        for (let d = 0; d < H.length; d += stepN) pts.push(`${X(d + 1).toFixed(1)},${Y(H[d]).toFixed(1)}`);
        pts.push(`${X(H.length).toFixed(1)},${Y(H[H.length - 1]).toFixed(1)}`);
        out.push(s('polyline', { points: pts.join(' '), fill: 'none', stroke: TC[i], 'stroke-width': 2.5 }));
      }
    });
    svg2.replaceChildren(...out);
    const unit = simMode === 'coins' ? 'coins' : 'points';
    dayNote.textContent = !days ? `Day 0. Press Step or Play. Each day is busy with chance ${num(nb / 10)}.`
      : `Day ${days}: ${last.busy ? 'busy' : 'quiet'} → small ${num(last.v[0])}, large ${num(last.v[1])} ${unit}. Running averages: small ${num(tot[0] / days)}, large ${num(tot[1] / days)}.` + (days >= 2000 ? ' (2000 days: stop.)' : '');
  }

  function draw() {
    const nb = NB(), p = nb / 10, q = (10 - nb) / 10, Tb = V(), unit = mode === 'coins' ? 'coins' : 'points';
    drawMain(nb); drawSim(nb);

    const L = [[`Busy chance p = ${nb} ÷ 10 = ${num(p)}`, BLUE], [`Quiet chance = 1 − ${num(p)} = ${num(q)}`, GOLD]];
    const what = mode === 'coins' ? 'Expected profit' : 'Expected utility';
    L.push(' ', [`${what} = quiet chance × quiet ${mode === 'coins' ? 'profit' : 'points'} + busy chance × busy ${mode === 'coins' ? 'profit' : 'points'}`, C.muted]);
    const ev = [0, 1].map(i => e10(Tb, i, nb));
    [0, 1].forEach(i => {
      const t1 = q * Tb[i][0], t2 = p * Tb[i][1];
      L.push([`${SHORT[i]}: ${num(q)} × ${par(Tb[i][0])} + ${num(p)} × ${par(Tb[i][1])}`, TC[i]],
        [`  = ${num(t1)}${plusT(t2)} = ${shown ? num(ev[i] / 10) + ' ' + unit : '?'}`, TC[i]]);
    });
    if (shown) L.push(ev[0] === ev[1] ? ['Same average: a tie.', C.amber]
      : [`${num(Math.max(...ev) / 10)} > ${num(Math.min(...ev) / 10)} → the ${NAMES[ev[0] > ev[1] ? 0 : 1].toLowerCase()} has the higher ${mode === 'coins' ? 'expected profit' : 'expected utility'}`, C.green]);
    else L.push(['Guess first, or press "Show the working".', C.muted]);
    if (mode === 'coins' && shown) {
      L.push(' ', ['Spread (variance) = chance × (profit − average)², added', C.muted]);
      [0, 1].forEach(i => {
        const m = ev[i] / 10, d0 = Tb[i][0] - m, d1 = Tb[i][1] - m, v0 = q * d0 * d0, v1 = p * d1 * d1;
        L.push([`${SHORT[i]}: ${num(q)} × ${par(d0)}² + ${num(p)} × ${par(d1)}²`, TC[i]],
          [`  = ${num(v0)} + ${num(v1)} = ${num(v0 + v1)} squared coins`, TC[i]]);
      });
    }
    const tp = tieP(Tb);
    if (tp !== null) L.push(' ', [`Lines meet at p = ${num(tp)}.`
      + (tp > 0 ? ` Below it ${Tb[0][0] > Tb[1][0] ? 'small' : 'large'} leads.` : '')
      + (tp < 1 ? ` Above it ${Tb[0][1] > Tb[1][1] ? 'small' : 'large'} leads.` : ''), C.amber]);
    fbox(box, L);
    note.textContent = mode === 'coins'
      ? 'Variance measures how far daily profits swing around the average. A bigger number means a bumpier ride.'
      : 'Utility is the seller\'s own score for each profit. A loss can score very low, so a risky tent can lose on utility.';

    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === mode ? 'go' : 'ghost'); });
    selLabel.textContent = mode === 'coins' ? `${NAMES[sel[0]]}, ${sel[1] ? 'busy' : 'quiet'}: ${num(P[sel[0]][sel[1]])} coins`
      : `${NAMES[sel[0]]}, ${sel[1] ? 'busy' : 'quiet'}: ${U[sel[0]][sel[1]]} points`;
    guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: which tent has the higher ${mode === 'coins' ? 'expected profit' : 'expected utility'}?`),
      btn('Small', () => guess(0)), btn('Large', () => guess(1)), btn('Same', () => guess(-1)),
      shown ? '' : btn('Show the working', () => { shown = true; msg = ''; draw(); }, 'ghost'));
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    let nDiff = 0, diffRow = -1;
    P.forEach((r, i) => r.forEach((v, j) => { if (v !== VP[i][j]) { nDiff++; diffRow = i; } }));
    chal.update({ nb, videoP: same(P, VP), videoU: same(U, VU), nDiff, diffRow,
      eS: e10(P, 0, nb), eL: e10(P, 1, nb), uS: e10(U, 0, nb), uL: e10(U, 1, nb), days, simMode });
  }

  draw();
  return () => stop();
}
