// V51 Try it: absorbing Markov chain (bike inspection: cleared, scrapped, retest).
// The learner sets the pass and retest chances, steps round by round (blue share shrinks),
// sees the first-step answers p and t, and sends many random bikes to check them.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const BLUE = '#60a5fa', RED = '#ff4d6d', GREEN = C.green, GOLD = '#ffd166', SOFT = '#b2bdd9';
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a) || 1);
  const red = ([n, d]) => { const g = gcd(n, d); return [n / g, d / g]; };
  const F = x => (x[0] === 0 ? '0' : x[0] === x[1] ? '1' : `${x[0]}/${x[1]}`);
  const V = x => x[0] / x[1];
  const pct = x => (x > 0 && x < 0.00005 ? 'under 0.01%' : x < 1 && x > 0.99995 ? 'over 99.99%' : `${(Math.round(x * 10000) / 100).toFixed(2)}%`);
  const MAXR = 12, SPEEDS = [1200, 800, 500, 300, 150], BINS = 7;

  const CASES = {
    bike: { stand: 'Inspection', ok: 'Cleared', bad: 'Scrapped', back: 'Retest', thing: 'bike', things: 'bikes', test: 'inspection', tests: 'inspections', pass: 4, retest: 2 },
    lamp: { stand: 'Test bench', ok: 'Accepted', bad: 'Rejected', back: 'Sent back', thing: 'lamp', things: 'lamps', test: 'test', tests: 'tests', pass: 2, retest: 4 },
  };
  // chances are counted in eighths
  let cs = 'bike', pass8 = 4, ret8 = 2, rounds = 0, timer = null, speed = 2;
  let guessed = false, msg = '', msgOk = true;
  let sent = 0, cleared = 0, sumTests = 0, bins = new Array(BINS).fill(0), lastPath = [];
  const CS = () => CASES[cs];
  const scrap8 = () => 8 - pass8 - ret8;
  const P = () => red([pass8, 8]), S = () => red([scrap8(), 8]), R = () => red([ret8, 8]), notR = () => red([8 - ret8, 8]);
  const pFr = () => red([pass8, 8 - ret8]);          // p = pass / (1 - retest)
  const tFr = () => red([8, 8 - ret8]);              // t = 1 / (1 - retest)
  const isVideoBike = () => cs === 'bike' && pass8 === 4 && ret8 === 2;

  // share fractions after k rounds (exact while small)
  const powFr = k => red([ret8 ** k, 8 ** k]);
  const show = (num, den) => (den <= 100000 ? F(red([num, den])) : pct(num / den));
  const eq = den => (den <= 100000 ? '=' : '≈');   // '≈' when show() gives a rounded percent
  const shares = k => {
    const r = ret8 / 8, blue = r ** k, gone = 1 - blue, q = 1 - r;
    return { blue, ok: q > 0 ? gone * (pass8 / 8) / q : 0, bad: q > 0 ? gone * (scrap8() / 8) / q : 0 };
  };

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 430', style: 'touch-action: manipulation' });
  const hsvg = s('svg', { viewBox: '0 0 700 250' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), mbox = h('div');
  const counter = h('span', { class: 'sim-pill', style: { color: GOLD, borderColor: GOLD } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const stepBtn = btn('Next round ›', () => step(), 'go');
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()));
  const speedIn = h('input', { type: 'range', min: 1, max: 5, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(k === 'bike' ? 'Bike (video)' : 'Lamps (video)', () => setCase(k)); b.dataset.k = k; return b; });

  function stepper(onm, onp, color) {
    const lab = h('span', { style: { minWidth: '10rem', fontWeight: 600 } });
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.2rem', textAlign: 'center', fontSize: '1rem' } });
    const m = btn('−', onm), p = btn('+', onp);
    m.style.minWidth = p.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, m, val, p)), lab, val };
  }
  const stP = stepper(() => setChance(-1, 0), () => setChance(1, 0), GREEN);
  const stR = stepper(() => setChance(0, -1), () => setChance(0, 1), BLUE);
  const scrapLine = h('div', { class: 'sim-note' });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: will the bike pass, and how many inspections?'),
    h('p', { class: 'sub' }, 'Each inspection has three arrows. Step round by round, then send many bikes and compare with the first-step answers.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('Random chances', () => randomize())),
          svg,
          h('div', { class: 'sim-row' }, counter),
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset rounds', () => { stop(); rounds = 0; draw(); })),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
          guessRow, guessFb,
          stP.row, stR.row, scrapLine),
        h('div', { class: 'sim-card' },
          pill('MANY RANDOM RUNS, ONE AT A TIME', C.amber),
          hsvg,
          h('div', { class: 'sim-row' },
            btn('Send 1', () => sendMany(1)), btn('Send 100', () => sendMany(100), 'go'), btn('Clear', () => { clearRuns(); draw(); }, 'ghost')),
          h('div', { style: { marginTop: '.8rem' } }, mbox))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Bike case: press "Next round" until less than one sixtieth of the bikes still need inspection.',
      check: st => st.videoBike && st.rounds >= 3,
      why: 'Yes! 1/4 × 1/4 × 1/4 = 1/64, and 1/64 is less than 1/60.' },
    { text: 'Change the chances so a bike eventually clears with chance exactly 3/4.',
      check: st => st.cs === 'bike' && st.pass8 * 4 === 3 * (8 - st.ret8),
      why: 'Right! p = pass ÷ (1 − retest), and your numbers give 3/4. Many settings work.' },
    { text: 'Make the average number of inspections exactly 2.',
      check: st => st.cs === 'bike' && st.ret8 === 4,
      why: 'Well done! With retest 1/2, t = 1 + 1/2 × t, so 1/2 × t = 1 and t = 2.' },
    { text: 'Send at least 300 bikes. Compare the cleared share and the average with the first-step answers.',
      check: st => st.sent >= 300,
      why: 'Each bike is random, so the results wander a little, but with more bikes they usually get closer to p and t.' },
  ]);

  // ---------- actions ----------
  function clearRuns() { sent = 0; cleared = 0; sumTests = 0; bins = new Array(BINS).fill(0); lastPath = []; }
  function changed() { stop(); rounds = 0; guessed = false; msg = ''; clearRuns(); draw(); }
  function setCase(k) { cs = k; pass8 = CASES[k].pass; ret8 = CASES[k].retest; changed(); }
  function setChance(dp, dr) {
    const np = pass8 + dp, nr = ret8 + dr;
    if (np < 0 || nr < 0 || nr > 7 || np + nr > 8) {
      msg = nr > 7 ? 'Retest cannot be 1: the bike would never leave.' : 'The three chances must add to 1. Lower the other one first.';
      msgOk = false; draw(); return;
    }
    pass8 = np; ret8 = nr; changed();
  }
  function randomize() {
    do { pass8 = rnd(1, 6); ret8 = rnd(1, 5); } while (pass8 + ret8 > 8);
    changed();
  }
  function step() { if (rounds >= MAXR) { stop(); return; } rounds++; draw(); if (rounds >= MAXR) stop(); }
  function play() { if (rounds >= MAXR) return; timer = setInterval(step, SPEEDS[speed - 1]); playBtn.textContent = '❚❚ Pause'; }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }

  function oneBike() {
    const path = [];
    for (let i = 0; i < 500; i++) {
      const u = Math.floor(Math.random() * 8);
      if (u < pass8) { path.push('ok'); break; }
      if (u < pass8 + scrap8()) { path.push('bad'); break; }
      path.push('back');
    }
    return path;
  }
  function sendMany(m) {
    for (let i = 0; i < m; i++) {
      const p = oneBike();
      sent++; sumTests += p.length; if (p[p.length - 1] === 'ok') cleared++;
      bins[Math.min(BINS, p.length) - 1]++;
      lastPath = p;
    }
    draw();
  }

  function guessOpts() {
    const raw = [P(), pFr(), red([Math.min(8, pass8 + ret8), 8])];
    const seen = new Set(), out = [];
    raw.forEach(f => { const k = F(f); if (!seen.has(k)) { seen.add(k); out.push(f); } });
    return out.sort((x, y) => V(x) - V(y));
  }
  function guess(f) {
    const c = CS();
    if (F(f) === F(pFr())) { msg = `Yes! p = ${F(P())} ÷ ${F(notR())} = ${F(pFr())}. It counts the passes after retests too.`; msgOk = true; guessed = true; }
    else if (F(f) === F(P()) && ret8 > 0) { msg = `${F(f)} is only the first ${c.test}. ${c.things[0].toUpperCase() + c.things.slice(1)} that come back can still pass. Try again.`; msgOk = false; }
    else { msg = `Not ${F(f)}: a returning ${c.thing} faces the same three chances again, so not all of them pass. Try again.`; msgOk = false; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = NARROW ? 510 : 430, FS = NARROW ? 1.12 : 1;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  hsvg.setAttribute('viewBox', `0 0 ${VW} 250`);
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 15) * FS, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': 'Consolas, monospace' }, txt);
  const label = (x, y, txt, col) => {
    const w = (txt.length * 9.2 + 16) * FS, hh = 26 * FS;
    return [s('rect', { x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: hh / 2, fill: C.bg, stroke: col, 'stroke-width': 1.6 }),
      T(x, y + 5.5 * FS, txt, { fill: col, size: 15 })];
  };
  const head = (x, y, dx, dy, col) => {
    const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, S = 13;
    const bx = x - ux * S, by = y - uy * S;
    return s('polygon', { points: `${x},${y} ${bx - uy * S * .55},${by + ux * S * .55} ${bx + uy * S * .55},${by - ux * S * .55}`, fill: col });
  };
  const SB = NARROW ? { x: 8, y: 92, w: 140, h: 76 } : { x: 40, y: 92, w: 190, h: 80 };
  const NW = NARROW ? 120 : 170, NH = 56;
  const OK = { x: VW - NW - (NARROW ? 52 : 70), y: 20 }, BAD = { x: OK.x, y: 186 };

  function drawDiagram(k) {
    const c = CS(), sx = SB.x + SB.w, cy = SB.y + SB.h / 2;
    // stand
    k.push(s('rect', { x: SB.x, y: SB.y, width: SB.w, height: SB.h, rx: 14, fill: C.bg, stroke: BLUE, 'stroke-width': 3 }),
      T(SB.x + SB.w / 2, SB.y + 30 * FS, c.stand, { size: 16 }),
      T(SB.x + SB.w / 2, SB.y + 58 * FS, `round ${rounds}`, { size: 14, fill: GOLD, w: 600 }));
    // end boxes with self-loops
    [[OK, c.ok, GREEN], [BAD, c.bad, RED]].forEach(([b, name, col]) => {
      k.push(s('rect', { x: b.x, y: b.y, width: NW, height: NH, rx: 14, fill: C.bg, stroke: col, 'stroke-width': 3 }),
        T(b.x + NW / 2, b.y + 35 * FS, name, { fill: col, size: 16 }));
      const lx = b.x + NW, y1 = b.y + 14, y2 = b.y + NH - 14;
      k.push(s('path', { d: `M${lx} ${y1} C${lx + 42} ${y1 - 8} ${lx + 42} ${y2 + 8} ${lx + 4} ${y2}`, fill: 'none', stroke: col, 'stroke-width': 2.5 }),
        head(lx + 1, y2, -1, 0, col), T(lx + 40, b.y + NH / 2 + 5, '1', { fill: col, size: 15, anchor: 'start' }));
    });
    // arrows from stand
    [[OK, P(), GREEN], [BAD, S(), RED]].forEach(([b, f, col]) => {
      const ex = b.x - 4, ey = b.y + NH / 2;
      k.push(s('line', { x1: sx + 4, y1: cy, x2: ex - 8, y2: ey, stroke: col, 'stroke-width': 3.5, 'stroke-opacity': f[0] ? 1 : .3 }),
        head(ex, ey, ex - sx, ey - cy, col), ...label((sx + ex) / 2, (cy + ey) / 2, F(f), col));
    });
    // blue retest loop under the stand
    const x1 = SB.x + SB.w * .25, x2 = SB.x + SB.w * .75, yb = SB.y + SB.h;
    k.push(s('path', { d: `M${x2} ${yb} C${x2} ${yb + 70} ${x1} ${yb + 70} ${x1} ${yb + 6}`, fill: 'none', stroke: BLUE, 'stroke-width': 3.5, 'stroke-opacity': ret8 ? 1 : .3 }),
      head(x1, yb + 2, 0, -1, BLUE), ...label(SB.x + SB.w / 2, yb + 54, `${c.back} ${F(R())}`, BLUE));
  }

  function drawStrip(k) {
    const c = CS(), y = NARROW ? 300 : 290, X0 = 14, X1 = VW - 14, W = X1 - X0, BH = 46;
    const sh = shares(rounds), q = 1 - ret8 / 8, pv = q > 0 ? (pass8 / 8) / q : 0;
    k.push(T(X0, y - 14, `All starting ${c.things}, after round ${rounds}:`, { anchor: 'start', size: 14, fill: SOFT }));
    const segs = [[sh.ok, GREEN], [sh.bad, RED], [sh.blue, BLUE]];
    let x = X0;
    segs.forEach(([v, col]) => {
      const w = v * W;
      if (w > .5) k.push(s('rect', { x, y, width: w, height: BH, fill: col, 'fill-opacity': .85 }));
      x += w;
    });
    k.push(s('rect', { x: X0, y, width: W, height: BH, rx: 4, fill: 'none', stroke: '#536485', 'stroke-width': 1.5 }));
    const px = X0 + pv * W;
    k.push(s('line', { x1: px, y1: y - 6, x2: px, y2: y + BH + 6, stroke: GOLD, 'stroke-width': 3, 'stroke-dasharray': '6 5' }),
      T(Math.min(X1 - 95 * FS, Math.max(X0 + 95 * FS, px)), y + BH + 24 * FS, `eventual ${c.ok.toLowerCase()}: ${F(pFr())}`, { fill: GOLD, size: 14 }));
    const ly = y + BH + 52 * FS;
    const lg = (word, v) => `■ ${word} ${pct(v)}`;
    if (NARROW) k.push(T(X0, ly, lg(c.ok.toLowerCase(), sh.ok), { anchor: 'start', fill: GREEN, size: 14 }),
      T(X0, ly + 22 * FS, lg(c.bad.toLowerCase(), sh.bad), { anchor: 'start', fill: RED, size: 14 }),
      T(X0, ly + 44 * FS, lg('still in', sh.blue), { anchor: 'start', fill: BLUE, size: 14 }));
    else k.push(T(X0, ly, lg(c.ok.toLowerCase(), sh.ok), { anchor: 'start', fill: GREEN, size: 14 }),
      T(X0 + W / 2, ly, lg(c.bad.toLowerCase(), sh.bad), { fill: RED, size: 14 }),
      T(X1, ly, lg('still in', sh.blue), { anchor: 'end', fill: BLUE, size: 14 }));
  }

  function drawHist() {
    const c = CS(), k = [], X0 = 14, X1 = VW - 14, top = 34, bot = 196, bw = (X1 - X0) / BINS;
    const mx = Math.max(1, ...bins);
    k.push(T(X0, 20, `${c.tests[0].toUpperCase() + c.tests.slice(1)} per ${c.thing} (${sent} sent)`, { anchor: 'start', size: 14, fill: SOFT }),
      s('line', { x1: X0, y1: bot, x2: X1, y2: bot, stroke: C.muted, 'stroke-width': 1.5 }));
    bins.forEach((v, i) => {
      const hh = v / mx * (bot - top), x = X0 + i * bw;
      k.push(s('rect', { x: x + 4, y: bot - hh, width: bw - 8, height: hh, rx: 4, fill: C.cyan, 'fill-opacity': .8 }),
        T(x + bw / 2, bot + 22 * FS, i === BINS - 1 ? `${BINS}+` : String(i + 1), { size: 15 }));
      if (v) k.push(T(x + bw / 2, bot - hh - 6, String(v), { size: 13, fill: C.ink, w: 600 }));
    });
    hsvg.replaceChildren(...k);
  }

  function draw() {
    const c = CS(), k = [];
    drawDiagram(k); drawStrip(k);
    svg.replaceChildren(...k);
    drawHist();

    // formula box
    const L = [[`Check: ${F(P())} + ${F(S())} + ${F(R())} = 1`, C.muted], ' '];
    if (rounds === 0) L.push([`Round 0: all ${c.things} wait (share 1).`, BLUE], 'Press "Next round".');
    else {
      const k1 = rounds - 1, inN = ret8 ** k1, inD = 8 ** k1, d = inD * 8;
      L.push([k1 === 0 ? `Round 1: all the ${c.things} (share 1) face it` : `Round ${rounds}: ${show(inN, inD)} of the ${c.things} face it`, GOLD],
        [`${c.ok.toLowerCase()} now: ${show(inN, inD)} × ${F(P())} ${eq(d)} ${show(inN * pass8, d)}`, GREEN],
        [`${c.bad.toLowerCase()} now: ${show(inN, inD)} × ${F(S())} ${eq(d)} ${show(inN * scrap8(), d)}`, RED],
        [`${c.back.toLowerCase()}: ${show(inN, inD)} × ${F(R())} ${eq(d)} ${show(inN * ret8, d)}`, BLUE]);
    }
    L.push(' ', [`Clear chance p (first step):`, C.ink],
      [`p = ${F(P())} + ${F(R())} × p`, GREEN],
      [`${F(notR())} × p = ${F(P())}`, GREEN],
      [`p = ${F(P())} ÷ ${F(notR())} = ${F(pFr())}`, GREEN],
      ' ', [`Average ${c.tests} t:`, C.ink],
      [`t = 1 + ${F(R())} × t`, C.cyan],
      [`${F(notR())} × t = 1`, C.cyan],
      [`t = 1 ÷ ${F(notR())} = ${F(tFr())}` + (tFr()[1] > 1 ? ` ≈ ${fmt(V(tFr()))}` : ''), C.cyan]);
    fbox(box, L);
    note.textContent = rounds === 0
      ? `${c.ok} and ${c.bad.toLowerCase()} have a self-loop of 1: once there, a ${c.thing} stays. Only the blue arrow brings another ${c.test}.`
      : `Each round keeps ${F(R())} of the blue share, so it shrinks toward zero. The green part grows toward ${F(pFr())}.`;

    // many bikes box
    if (!sent) fbox(mbox, [[`No ${c.things} sent yet. Press "Send 1" or "Send 100".`, C.muted]]);
    else {
      const names = { ok: c.ok.toLowerCase(), bad: c.bad.toLowerCase(), back: c.back.toLowerCase() };
      const lp = lastPath.length <= 8 ? lastPath.map(x => names[x]).join(', ') : `${lastPath.length - 1} × ${names.back}, then ${names[lastPath[lastPath.length - 1]]}`;
      fbox(mbox, [[`Last ${c.thing}: ${lp} → ${lastPath.length} ${lastPath.length === 1 ? c.test : c.tests}`, SOFT],
        [`${c.ok}: ${cleared} of ${sent} ≈ ${pct(cleared / sent)}`, GREEN],
        [`  first-step p = ${F(pFr())} = ${pct(V(pFr()))}`, GREEN],
        [`Average ${c.tests}: ${sumTests} ÷ ${sent} ≈ ${fmt(sumTests / sent)}`, C.cyan],
        [`  first-step t = ${F(tFr())} ≈ ${fmt(V(tFr()))}`, C.cyan]]);
    }

    // controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    counter.textContent = `ROUND ${rounds}`;
    stepBtn.disabled = rounds >= MAXR;
    stP.lab.textContent = `${c.ok} chance`; stP.val.textContent = F(P());
    stR.lab.textContent = `${c.back} chance`; stR.val.textContent = F(R());
    scrapLine.textContent = `${c.bad} chance = what is left: 1 − ${F(P())} − ${F(R())} = ${F(S())}`;

    if (!guessed) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess first: the chance a ${c.thing} is ${c.ok.toLowerCase()} in the end?`),
        ...guessOpts().map(f => btn(F(f), () => guess(f))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ videoBike: isVideoBike(), rounds, cs, pass8, ret8, sent });
  }

  draw();
  return () => stop();
}
