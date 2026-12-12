// V59 Try it: how many rolls to order when leftovers lose value (critical fractile).
// The learner changes price, cost, salvage value and the order. The staircase of covered days and the
// gold critical-fractile line update at once. Then random days run one by one (Step / Play) and the
// average profit of every order builds up, so the learner sees the rule hold.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', RED = '#ff4d6d', GREY = '#8b9bd0';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const r2 = x => fmt(Math.round(x * 100) / 100);

  const CASES = {
    lunch: { key: 'lunch', name: 'Lunch stand (video)', item: 'rolls', one: 'roll', c: 2, p: 5, v: 1, pr: [25, 25, 25, 25], q: 2 },
    kiosk: { key: 'kiosk', name: 'Newspaper kiosk (video)', item: 'papers', one: 'paper', c: 1, p: 3, v: 0, pr: [20, 20, 20, 20, 20], q: 2 },
  };
  let cs, c, p, v, pr, q;
  function load(k) { cs = CASES[k]; c = cs.c; p = cs.p; v = cs.v; pr = cs.pr.slice(); q = cs.q; }
  load('lunch');
  const N = () => pr.length;
  const eqPr = k => pr.join() === CASES[k].pr.join();
  const isCore = k => cs.key === k && eqPr(k);
  const isVideo = k => isCore(k) && c === CASES[k].c && p === CASES[k].p && v === CASES[k].v;

  // ---------- maths ----------
  const profit = (o, d) => p * Math.min(o, d) + v * Math.max(o - d, 0) - c * o;
  const expProfit = o => pr.reduce((a, x, i) => a + x / 100 * profit(o, i + 1), 0);
  const cover = o => pr.slice(0, o).reduce((a, x) => a + x, 0); // percent of days with demand ≤ o
  function ruleOrder(u, ov) {                                       // smallest o with cover(o) ≥ u ÷ (u + ov)
    for (let o = 1; o <= N(); o++) if (cover(o) * (u + ov) >= 100 * u) return o;
    return N();
  }
  const bestSet = () => { const e = pr.map((_, i) => expProfit(i + 1)), m = Math.max(...e); return e.map((x, i) => (Math.abs(x - m) < 1e-9 ? i + 1 : 0)).filter(Boolean); };

  // ---------- days ----------
  let days = 0, sums = [], counts = [], lastD = null, timer = null, speed = 3;
  function resetDays() { stop(); days = 0; sums = pr.map(() => 0); counts = pr.map(() => 0); lastD = null; }
  function drawDemand() { let r = Math.random() * 100; for (let i = 0; i < N(); i++) { r -= pr[i]; if (r < 0) return i + 1; } return N(); }
  function oneDay() { const d = drawDemand(); days++; counts[d - 1]++; for (let o = 1; o <= N(); o++) sums[o - 1] += profit(o, d); lastD = d; }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function step() { stop(); oneDay(); draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    timer = setInterval(() => { for (let i = 0; i < speed * speed; i++) oneDay(); if (days >= 100000) stop(); draw(); }, 80);
    draw();
  }

  // ---------- controls ----------
  const svg = s('svg', { viewBox: '0 0 700 520', role: 'img', 'aria-label': 'Staircase of covered days and average profit per order' });
  const stepper = (color, label, get, set, min, max, onEdit) => {
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = sg => { const b = btn(sg > 0 ? '+' : '−', () => { const nv = get() + sg; if (nv >= min() && nv <= max()) { set(nv); (onEdit || edited)(); } }); b.style.minWidth = '48px'; b.setAttribute('aria-label', label + (sg > 0 ? ' plus 1' : ' minus 1')); return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, h('span', { style: { flex: '1 1 8rem', fontWeight: 650, color } }, label), mk(-1), val, mk(1));
    return { row, sync: () => { val.textContent = String(get()); } };
  };
  const stQ = stepper(C.pink, 'Order (items)', () => q, x => { q = x; }, () => 1, () => N(), () => { guessMsg = ''; draw(); });
  const stP = stepper(C.green, 'Selling price', () => p, x => { p = x; }, () => c + 1, () => 20);
  const stC = stepper(C.cyan, 'Purchase cost', () => c, x => { c = x; }, () => v + 1, () => p - 1);
  const stV = stepper(GREY, 'Salvage value', () => v, x => { v = x; }, () => 0, () => c - 1);
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].name, () => { load(k); guessMsg = ''; resetDays(); draw(); }); b.dataset.k = k; return b; });
  const playBtn = btn('▶ Play', play);
  const spSlider = h('input', { type: 'range', min: 1, max: 6, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: '0', accentColor: C.cyan, height: '2rem' }, oninput: e => { speed = +e.target.value; } });
  const counter = h('div', { class: 'sim-row' });
  const box = h('div'), log = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  let guessMsg = '', guessOk = true;
  svg.addEventListener('pointerdown', () => { if (timer) { stop(); draw(); } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: how many to order when leftovers lose value'),
    h('p', { class: 'sub' }, 'Change the prices. Watch the gold line move on the staircase. Tap a step to choose the order. Then run random days and compare the average profit of every order.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('share of days covered', C.cyan), pill('gold line = critical fractile', GOLD), pill('your order', C.pink)),
          counter,
          h('div', { class: 'sim-row' }, btn('Run 1 day ›', step, 'go'), playBtn, h('span', { style: { color: C.muted } }, 'speed'), spSlider,
            btn('Reset days', () => { resetDays(); draw(); }))),
        h('div', { class: 'sim-card' }, stQ.row, stP.row, stC.row, stV.row,
          h('div', { class: 'sim-row' }, btn('New random prices and chances', randomCase), btn('Equal chances', () => { pr = equal(N()); edited(); })))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, h('div', { style: { marginTop: '.6rem' } }, log), note, guessRow, guessFb),
        h('div', { class: 'sim-card' }, ch)))));

  function equal(n) { const b = Math.floor(100 / n), a = pr.map(() => b); a[n - 1] += 100 - b * n; return a; }
  function edited() { guessMsg = ''; if (q > N()) q = N(); resetDays(); draw(); }
  function randomCase() {
    c = rnd(1, 6); p = c + rnd(1, 6); v = rnd(0, c - 1);
    const n = rnd(4, 5), w = Array.from({ length: n }, () => rnd(1, 6)), tot = w.reduce((a, x) => a + x, 0);
    pr = w.map(x => 5 * Math.max(1, Math.round(x / tot * 20)));
    let diff = 100 - pr.reduce((a, x) => a + x, 0), i = 0;
    while (diff !== 0 && i < 200) { const j = i % n; if (diff > 0) { pr[j] += 5; diff -= 5; } else if (pr[j] > 5) { pr[j] -= 5; diff += 5; } i++; }
    cs = { ...cs, key: 'rand' }; guessMsg = ''; edited();
  }
  function guess(o) {
    const b = bestSet();
    guessOk = b.includes(o);
    guessMsg = guessOk ? (b.length > 1 ? `Yes! Orders ${b.join(' and ')} tie for the best average.` : `Yes! Order ${o} earns the most on average.`) + ' Run days to see it.'
      : `Not this one: order ${o} averages ${r2(expProfit(o))} coins. Try other orders with the Order buttons, or run days and watch the bars.`;
    draw();
  }

  const chal = challenges(ch, [
    { text: 'Lunch stand: set the selling price to 6 coins. What is the critical fractile now?',
      check: st => st.lunchCore && st.c === 2 && st.v === 1 && st.p === 6,
      why: 'A missed sale now costs 6 − 2 = 4 coins, a leftover 1 coin: 4 ÷ (4 + 1) = 0.8. Three rolls cover only 0.75 of days, so now order 4 rolls.' },
    { text: 'Lunch stand: make a missed sale cost exactly the same as a leftover.',
      check: st => st.lunchCore && st.u === st.o,
      why: 'Equal costs give a critical fractile of one half: both mistakes hurt the same, so cover half of the days.' },
    { text: 'Newspaper kiosk: choose the order with the highest average profit.',
      check: st => st.kioskVideo && st.q === 4,
      why: 'Two thirds is about 0.67. Three papers cover 0.6, four cover 0.8, so four papers is the first order that reaches it.' },
    { text: 'Lunch stand with the video prices: run at least 200 days and watch orders 3 and 4.',
      check: st => st.lunchVideo && st.days >= 200,
      why: 'Both averages come close to 6 coins. The fourth roll gains 3 coins on one day in four and loses 1 coin on three days.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.25 : 1;
  const X0 = NARROW ? 50 : 64, X1 = VW - 16;
  const T1 = 50, B1 = NARROW ? 236 : 220, T2 = B1 + 86, B2 = T2 + (NARROW ? 190 : 170), VH = B2 + 44;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F,
    'font-weight': o.weight || 400, 'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO }, str);

  function draw() {
    const n = N(), u = p - c, o = c - v, cf = u / (u + o), ro = ruleOrder(u, o), k = [];
    const slot = (X1 - X0) / n, bw = slot * 0.62;
    const bx = i => X0 + slot * i + (slot - bw) / 2;

    // --- staircase ---
    const Y = f => B1 - f * (B1 - T1);
    k.push(T(8, 24, `Share of days each order covers`, { font: SANS, size: 15, weight: 700, fill: C.cyan }));
    [0, 0.25, 0.5, 0.75, 1].forEach(f => k.push(s('line', { x1: X0, x2: X1, y1: Y(f), y2: Y(f), stroke: C.line }), T(X0 - 6, Y(f) + 4, `${f * 100}%`, { fill: C.muted, size: 12, anchor: 'end' })));
    for (let i = 0; i < n; i++) {
      const cv = cover(i + 1) / 100, sel = i + 1 === q, reach = cover(i + 1) * (u + o) >= 100 * u;
      const col = sel ? C.pink : reach ? C.cyan : GREY;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('rect', { x: X0 + slot * i, y: T1 - 10, width: slot, height: B1 - T1 + 40, fill: C.bg, 'fill-opacity': 0.01 }),
        s('rect', { x: bx(i), y: Y(cv), width: bw, height: Math.max(1, B1 - Y(cv)), rx: 6, fill: col, 'fill-opacity': sel ? 0.85 : 0.45, stroke: col, 'stroke-width': 2 }),
        T(bx(i) + bw / 2, Y(cv) - 6, `${cover(i + 1)}%`, { fill: col, size: 13, weight: 700, anchor: 'middle' }),
        T(bx(i) + bw / 2, B1 + 20, `order ${i + 1}`, { fill: sel ? C.pink : C.muted, size: 12, weight: sel ? 700 : 400, anchor: 'middle', font: SANS }));
      g.addEventListener('click', () => { q = i + 1; draw(); });
      k.push(g);
    }
    // fractile tag: on the left, above the low steps that stay under the line (on the right if step 1 already reaches it)
    const tagX = cover(1) / 100 >= cf ? X1 - 128 * F : X0 + 4;
    k.push(s('line', { x1: X0, x2: X1, y1: Y(cf), y2: Y(cf), stroke: GOLD, 'stroke-width': 3, 'stroke-dasharray': '9 5' }),
      s('rect', { x: tagX, y: Y(cf) - 24 * F, width: 126 * F, height: 20 * F, rx: 10, fill: C.bg, stroke: GOLD }),
      T(tagX + 63 * F, Y(cf) - 9 * F, `fractile ${r2(cf)}`, { fill: GOLD, size: 12, weight: 700, anchor: 'middle' }),
      s('line', { x1: X0, x2: X1, y1: B1, y2: B1, stroke: C.muted }));

    // --- average profit per order, from the random days ---
    const ex = pr.map((_, i) => expProfit(i + 1)), av = sums.map(x => (days ? x / days : null));
    const vals = ex.concat(av.filter(x => x != null)).concat([0]);
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(1, (hi - lo) * 0.15);
    const yLo = lo - (lo < 0 ? pad : 0), yHi = hi + pad;
    const YP = x => B2 - (x - yLo) / (yHi - yLo) * (B2 - T2);
    k.push(T(8, T2 - 28, days ? `Average profit per day after ${days} day${days > 1 ? 's' : ''}` : 'Average profit per day (run some days)', { font: SANS, size: 15, weight: 700, fill: C.green }));
    k.push(s('line', { x1: X0, x2: X1, y1: YP(0), y2: YP(0), stroke: C.muted }), T(X0 - 6, YP(0) + 4, '0', { fill: C.muted, size: 12, anchor: 'end' }));
    for (let i = 0; i < n; i++) {
      const sel = i + 1 === q, col = sel ? C.pink : C.cyan;
      if (av[i] != null) k.push(s('rect', { x: bx(i), y: Math.min(YP(0), YP(av[i])), width: bw, height: Math.max(1, Math.abs(YP(av[i]) - YP(0))), rx: 5, fill: col, 'fill-opacity': sel ? 0.8 : 0.4 }),
        T(bx(i) + bw / 2, av[i] >= 0 ? YP(av[i]) - 6 : YP(av[i]) + 16 * F, r2(av[i]), { fill: col, size: 13, weight: 700, anchor: 'middle' }));
      k.push(s('line', { x1: bx(i) - 4, x2: bx(i) + bw + 4, y1: YP(ex[i]), y2: YP(ex[i]), stroke: GOLD, 'stroke-width': 3, 'stroke-dasharray': '5 3' }),
        T(bx(i) + bw / 2, B2 + 20, `order ${i + 1}`, { fill: sel ? C.pink : C.muted, size: 12, anchor: 'middle', font: SANS }));
    }
    k.push(T(X1, B2 + 38, 'gold dash = average from the chances', { fill: GOLD, size: 12, anchor: 'end', font: SANS }));
    svg.replaceChildren(...k);

    // --- formula box ---
    const it = cs.item, lines = [
      [`Missed sale = price − cost = ${p} − ${c} = ${u}`, RED],
      [`Leftover = cost − salvage = ${c} − ${v} = ${o}`, GREY],
      [`Critical fractile = ${u} ÷ (${u} + ${o}) ${Math.abs(Math.round(cf * 100) / 100 - cf) < 1e-9 ? '=' : '≈'} ${r2(cf)}`, GOLD],
      [`Rule: smallest order covering ≥ ${r2(cf)}` + (q === ro ? ' ✓' : ''), GOLD],
      ' ',
      [`Order ${q}: costs ${q} × ${c} = ${q * c}`, C.pink],
    ];
    for (let d = 1; d <= n; d++) {
      const sold = Math.min(q, d), left = Math.max(q - d, 0);
      lines.push(`demand ${d} (${pr[d - 1]}%): ${p}×${sold} + ${v}×${left} − ${q * c} = ${profit(q, d)}`);
    }
    lines.push([`Average profit = ${r2(expProfit(q))} coins`, C.green]);
    const sells = 100 - cover(q - 1), gain = u * sells / 100, loss = o * (100 - sells) / 100;
    lines.push([' '], [`Item ${q} sells on ${sells}% of days:`, C.cyan], [`${u} × ${r2(sells / 100)} − ${o} × ${r2(1 - sells / 100)} = ${r2(gain - loss)}`, gain - loss > 1e-9 ? C.green : gain - loss < -1e-9 ? RED : C.amber]);
    fbox(box, lines);
    note.textContent = Math.abs(gain - loss) < 1e-9 ? `Item ${q} gains and loses the same on average: a tie with order ${q - 1}.`
      : gain > loss ? `Item ${q} earns ${r2(gain - loss)} on average: it is worth adding.` : `Item ${q} loses ${r2(loss - gain)} on average: order fewer.`;
    if (lastD != null) {
      const sold = Math.min(q, lastD), left = Math.max(q - lastD, 0), miss = Math.max(lastD - q, 0);
      fbox(log, [[`Day ${days}: ${lastD} customer${lastD > 1 ? 's' : ''} came.`, C.cyan],
        `Order ${q}: sold ${sold}, left ${left}, missed ${miss}.`, [`Profit today = ${profit(q, lastD)} coins`, C.green]]);
    } else fbox(log, ['Press "Run 1 day" to draw a random day.']);
    log.style.borderColor = C.line;
    counter.replaceChildren(pill(`DAYS ${days}`, C.cyan), pill(`ORDER ${q}: AVERAGE ${r2(expProfit(q))} COINS`, C.pink));
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';
    for (const st of [stQ, stP, stC, stV]) st.sync();
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs.key ? 'go' : 'ghost'); });
    if (!timer) guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: which order of ${it} earns the most on average?`),
      ...pr.map((_, i) => btn(String(i + 1), () => guess(i + 1))));
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.pink; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ lunchCore: isCore('lunch'), lunchVideo: isVideo('lunch'), kioskVideo: isVideo('kiosk'), c, p, v, u, o, q, days });
  }

  resetDays();
  draw();
  return () => stop();
}
