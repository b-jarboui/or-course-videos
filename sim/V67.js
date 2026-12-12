// V67 Try it: how many kits should we reserve?
// The learner picks how many kits to reserve before the order is known, sees both possible bills,
// the expected cost and the perfect-foresight price. A day-by-day simulation builds the average bill.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const GOLD = '#ffd166', ORANGE = '#fb923c', SOFT = '#b2bdd9';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';

  const CASES = {
    shop: { key: 'shop', label: 'Workshop (video)', item: 'kit', items: 'kits', small: 1, large: 3, today: 2, later: 5, pt: 5 },
    stall: { key: 'stall', label: 'Flower stall (video)', item: 'bunch', items: 'bunches', small: 1, large: 2, today: 2, later: 3, pt: 5 },
  };
  let P = { ...CASES.shop }, r = 2, random = false;
  let seen = new Set([r]), guessed = false, gmsg = '', gok = true;
  let days = 0, total = 0, avgs = [], last = null, timer = null, speed = 5;
  const MAXDAYS = 5000;

  // ---------- maths ----------
  const R3 = x => Math.round(x * 1000) / 1000;
  const p = () => P.pt / 10, q = () => (10 - P.pt) / 10;
  const maxR = () => P.large + 1;
  const miss = (res, n) => Math.max(0, n - res);
  const bill = (res, n) => res * P.today + miss(res, n) * P.later;
  const exp = res => R3(q() * bill(res, P.small) + p() * bill(res, P.large));
  const ks = () => Array.from({ length: maxR() + 1 }, (_, k) => k);
  const minE = () => Math.min(...ks().map(exp));
  const isBest = res => exp(res) <= minE() + 1e-9;
  const bestList = () => ks().filter(isBest);
  const fore = () => R3(q() * P.small * P.today + p() * P.large * P.today);
  const half = () => P.pt === 5;
  const avgText = (b1, b2) => half() ? `(${fmt(b1)} + ${fmt(b2)}) ÷ 2` : `(${10 - P.pt} × ${fmt(b1)} + ${P.pt} × ${fmt(b2)}) ÷ 10`;
  const chanceText = x10 => x10 === 5 ? '1 in 2' : `${x10} in 10`;
  const isVideo = () => !random && ['small', 'large', 'today', 'later', 'pt'].every(k => P[k] === CASES[P.key][k]);
  const un = n => (n === 1 ? P.item : P.items);

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const svg = s('svg', { role: 'img', 'aria-label': 'Reserved kits and the two possible orders', style: 'touch-action: manipulation' });
  const chart = s('svg', { role: 'img', 'aria-label': 'Average cost of each reservation and the running average of daily bills' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const dayFb = h('div', { class: 'sim-note' });
  const caseBtns = Object.values(CASES).map(c => { const b = btn(c.label, () => loadCase(c.key)); b.dataset.k = c.key; return b; });
  const playBtn = btn('▶ Play days', () => togglePlay(), 'go');
  const speedLab = h('span', { style: { fontWeight: 650, color: SOFT } });
  const speedIn = h('input', {
    type: 'range', min: 1, max: 50, step: 1, value: speed, 'aria-label': 'Days at a time',
    style: { flex: '1 1 8rem', minWidth: '0', accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; drawCounts(); },
  });

  const stepper = (color, get, set, min, max, onChange = () => { stop(); afterLoad(); }) => {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } });
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3rem', textAlign: 'center', fontSize: '1.05rem' } });
    const minus = btn('−', () => { set(Math.max(min(), get() - 1)); onChange(); });
    const plus = btn('+', () => { set(Math.min(max(), get() + 1)); onChange(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), lab, val };
  };
  const stR = stepper(C.cyan, () => r, v => { r = v; seen.add(r); }, () => 0, () => maxR(), () => changed());
  // The lesson's case: buying today is always cheaper than buying tomorrow.
  const stToday = stepper(C.cyan, () => P.today, v => { P.today = v; }, () => 1, () => Math.min(9, P.later - 1));
  const stLater = stepper(ORANGE, () => P.later, v => { P.later = v; }, () => P.today + 1, () => 12);
  const stSmall = stepper(C.ink, () => P.small, v => { P.small = v; }, () => 0, () => P.large - 1);
  const stLarge = stepper(C.ink, () => P.large, v => { P.large = v; r = Math.min(r, maxR()); }, () => P.small + 1, () => 6);
  const stP = stepper(C.violet, () => P.pt, v => { P.pt = v; }, () => 1, () => 9);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: how many kits should we reserve?'),
    h('p', { class: 'sub' }, 'Reserve kits today, before the order envelope opens. Missing kits cost more tomorrow. Spare kits are worth nothing.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data', () => newData())),
          svg,
          stR.row,
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          pill('MANY DAYS', C.cyan),
          chart,
          h('div', { class: 'sim-row' }, btn('Simulate 1 day', () => { stop(); simDay(1); draw(); }), playBtn,
            btn('Reset days', () => { stop(); resetDays(); draw(); }, 'ghost')),
          h('div', { class: 'sim-row' }, speedLab, speedIn),
          dayFb),
        h('div', { class: 'sim-card' },
          pill('CHANGE THE NUMBERS', C.amber),
          stToday.row, stLater.row, stSmall.row, stLarge.row, stP.row)),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Workshop: find the number of kits with the lowest expected cost.',
      check: st => st.video && st.key === 'shop' && st.best,
      why: 'Yes! Three kits cover every order at two coins each: six coins on average, the lowest of all.' },
    { text: 'Workshop: reserve 2 kits and simulate at least 200 days. Watch the average.',
      check: st => st.video && st.key === 'shop' && st.r === 2 && st.days >= 200,
      why: 'Each day costs 4 or 9 coins, yet the average of many days settles near 6.5, the expected cost.' },
    { text: 'Flower stall: find the best reservation.',
      check: st => st.video && st.key === 'stall' && st.best,
      why: 'One bunch costs 3.5 coins on average. Perfect foresight would cost 3, so knowing the order early saves at most half a coin.' },
    { text: 'Press "New data" and find the cheapest reservation again.',
      check: st => st.random && st.best,
      why: 'Same rule every time: find both bills, weight each by its chance, add, and pick the smallest average.' },
  ]);

  // ---------- actions ----------
  function loadCase(k) { stop(); P = { ...CASES[k] }; random = false; r = 2; afterLoad(); }
  function newData() {
    stop();
    const small = rnd(0, 2), large = small + rnd(1, 3), today = rnd(1, 4);
    P = { ...CASES.shop, key: 'shop', small, large, today, later: today + rnd(1, 5), pt: rnd(2, 8) };
    random = true; r = rnd(0, large + 1); afterLoad();
  }
  function afterLoad() { seen = new Set([r]); guessed = false; gmsg = ''; resetDays(); draw(); }
  function changed() { stop(); resetDays(); draw(); }
  function resetDays() { days = 0; total = 0; avgs = []; last = null; }
  function simDay(n) {
    for (let i = 0; i < n && days < MAXDAYS; i++) {
      const big = Math.random() < p(), o = big ? P.large : P.small, b = bill(r, o);
      days++; total += b; avgs.push(total / days); last = { o, b };
    }
    if (days >= MAXDAYS) stop();
  }
  function togglePlay() {
    if (timer) { stop(); draw(); return; }
    if (days >= MAXDAYS) resetDays();
    timer = setInterval(() => { simDay(speed); draw(); }, 120);
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function guess(k) {
    if (isBest(k)) {
      stop();
      if (r !== k) { r = k; resetDays(); }
      seen.add(k);
      const b = bestList();
      gmsg = `Yes! Reserving ${k} gives ${fmt(exp(k))} coins on average, the lowest.` + (b.length > 1 ? ` It is a tie with ${b.filter(x => x !== k).join(', ')}.` : '');
      gok = true; guessed = true;
    } else {
      gmsg = `Not quite: reserving ${k} averages ${fmt(exp(k))} coins. Look at the bars and try again.`;
      gok = false; seen.add(k);
    }
    draw();
  }

  // ---------- picture ----------
  const F = NARROW ? 1.15 : 1;
  const T = (x, y, txt, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': Math.max(o.size || 15, NARROW ? 14 : 0) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'start', 'font-family': o.font || MONO,
  }, txt);
  const L = NARROW
    ? { VW: 400, VH: 590, shelf: [20, 30, 360, 140], from: [200, 170], cards: [[10, 210, 380, 175], [10, 405, 380, 175]], I: 38 }
    : { VW: 700, VH: 350, shelf: [14, 90, 200, 170], from: [214, 175], cards: [[262, 12, 426, 155], [262, 183, 426, 155]], I: 36 };
  svg.setAttribute('viewBox', `0 0 ${L.VW} ${L.VH}`);

  function boxIcon(x, y, sz, kind, label) {
    const g = [];
    const col = kind === 'buy' ? ORANGE : C.cyan;
    g.push(s('rect', { x, y, width: sz, height: sz, rx: 6, fill: kind === 'spare' ? 'none' : col, 'fill-opacity': kind === 'spare' ? 1 : .85,
      stroke: col, 'stroke-width': 2, 'stroke-dasharray': kind === 'spare' ? '5 4' : null }));
    g.push(s('line', { x1: x + 4, x2: x + sz - 4, y1: y + sz * .38, y2: y + sz * .38, stroke: kind === 'spare' ? col : C.bg, 'stroke-width': 2, 'stroke-opacity': .7 }));
    if (label) g.push(T(x + sz / 2, y + sz * .82, label, { fill: kind === 'spare' ? col : C.bg, size: 13, anchor: 'middle' }));
    return g;
  }

  function drawPic() {
    const k = [], [sx, sy, sw, shh] = L.shelf, sz = L.I;
    // shelf
    k.push(s('rect', { x: sx, y: sy, width: sw, height: shh, rx: 12, fill: C.bg, stroke: C.cyan, 'stroke-width': 1.5 }));
    k.push(T(sx + 10, sy - 10, `TODAY: reserve ${r} ${un(r)}`, { fill: C.cyan, size: 14 }));
    const per = NARROW ? 7 : 4, gap = 6;
    if (r === 0) k.push(T(sx + sw / 2, sy + shh / 2, 'shelf is empty', { fill: C.muted, size: 14, anchor: 'middle', w: 400 }));
    for (let i = 0; i < r; i++) {
      const col = i % per, row = Math.floor(i / per), rowN = Math.min(per, r - row * per);
      const x0 = sx + (sw - (rowN * sz + (rowN - 1) * gap)) / 2;
      k.push(...boxIcon(x0 + col * (sz + gap), sy + 14 + row * (sz + gap), sz, 'kit', String(P.today)));
    }
    k.push(T(sx + sw / 2, sy + shh - 14, `${r} × ${P.today} = ${r * P.today} coins`, { fill: C.cyan, size: 15, anchor: 'middle' }));

    // the two paths
    [[P.small, q(), 10 - P.pt], [P.large, p(), P.pt]].forEach(([n, ch10, x10], j) => {
      const [cx, cy, cw, chh] = L.cards[j];
      const [fx, fy] = L.from;
      const tx = NARROW ? cx + cw / 2 : cx, ty = NARROW ? cy : cy + chh / 2;
      const mid = NARROW ? `M${fx} ${fy} C ${fx} ${fy + 20}, ${tx} ${ty - 30}, ${tx} ${ty}` : `M${fx} ${fy} C ${fx + 30} ${fy}, ${tx - 30} ${ty}, ${tx} ${ty}`;
      if (!NARROW || j === 0) k.push(s('path', { d: mid, fill: 'none', stroke: '#8fa0c8', 'stroke-width': 3 }));
      // phone: the second path also starts at the shelf, running down the left edge
      if (NARROW && j === 1) k.push(s('path', { d: `M${fx} ${fy} V${fy + 18} H4 V${cy + chh / 2} H${cx}`, fill: 'none', stroke: '#8fa0c8', 'stroke-width': 3 }));
      const m = miss(r, n), b = bill(r, n), spare = Math.max(0, r - n), hot = last && last.o === n && (timer || days > 0);
      k.push(s('rect', { x: cx, y: cy, width: cw, height: chh, rx: 12, fill: C.bg, stroke: hot ? GOLD : '#344264', 'stroke-width': hot ? 3 : 1.5 }));
      // envelope
      const ex = cx + 12, ey = cy + 12;
      k.push(s('rect', { x: ex, y: ey, width: 40, height: 28, rx: 3, fill: '#1c2747', stroke: C.ink, 'stroke-width': 1.5 }),
        s('path', { d: `M${ex} ${ey} L${ex + 20} ${ey + 15} L${ex + 40} ${ey}`, fill: 'none', stroke: C.ink, 'stroke-width': 1.5 }));
      k.push(T(ex + 50, ey + 20, `${n} ${n === 1 ? 'order' : 'orders'}  ·  chance ${chanceText(x10)}`, { size: 15 }));
      // icons
      const cnt = Math.max(r, n), g2 = 5, isz = Math.min(sz, (cw - 24 - (cnt - 1) * g2) / Math.max(1, cnt));
      for (let i = 0; i < cnt; i++) {
        const kind = i < n ? (i < r ? 'kit' : 'buy') : 'spare';
        k.push(...boxIcon(cx + 12 + i * (isz + g2), cy + 52, isz, kind, kind === 'buy' ? String(P.later) : kind === 'spare' ? '0' : '✓'));
      }
      if (cnt === 0) k.push(T(cx + 12, cy + 75, 'no order, nothing to do', { fill: C.muted, size: 14, w: 400 }));
      const info = [];
      if (m) info.push([`buy ${m} more at ${P.later}`, ORANGE]);
      if (spare) info.push([`${spare} spare, worth 0`, C.muted]);
      if (!m && !spare && n) info.push(['exactly enough', C.green]);
      let ix = cx + 12;
      info.forEach(([t, c]) => { k.push(T(ix, cy + 52 + isz + 22, t, { fill: c, size: 13, w: 600 })); ix += t.length * (NARROW ? 9 : 8) * F + 16; });
      k.push(T(cx + 12, cy + chh - 14, `Bill: ${r * P.today} + ${m} × ${P.later} = ${b} coins`, { fill: GOLD, size: 16 }));
    });
    svg.replaceChildren(...k);
  }

  // ---------- chart: bars + running average ----------
  const CL = NARROW ? { VW: 400, VH: 470, A: [10, 10, 380, 200], B: [10, 250, 380, 200] } : { VW: 700, VH: 240, A: [10, 10, 330, 215], B: [360, 10, 330, 215] };
  chart.setAttribute('viewBox', `0 0 ${CL.VW} ${CL.VH}`);
  function drawChart() {
    const k = [], all = ks(), E = all.map(exp), show = i => guessed || seen.has(i);
    const top = Math.max(1, ...E, bill(r, P.large), fore());
    // bars
    {
      const [x, y, w, hh] = CL.A, base = y + hh - 26, H = hh - 62, bw = Math.min(52, (w - 20) / all.length - 10);
      k.push(T(x, y + 14, 'Average cost per reservation', { fill: SOFT, size: 13, font: SANS }));
      const fy = base - fore() / top * H;
      k.push(s('line', { x1: x, x2: x + w, y1: fy, y2: fy, stroke: C.green, 'stroke-dasharray': '6 5', 'stroke-width': 2 }),
        T(x + w, fy - 5, `foresight ${fmt(fore())}`, { fill: C.green, size: 12, anchor: 'end' }));
      all.forEach((i, j) => {
        const bx = x + 14 + j * ((w - 20) / all.length), bh = show(i) ? E[i] / top * H : 0;
        const col = i === r ? C.cyan : (guessed && isBest(i)) ? GOLD : '#536485';
        if (show(i)) k.push(s('rect', { x: bx, y: base - bh, width: bw, height: Math.max(1, bh), rx: 5, fill: col, 'fill-opacity': i === r ? .95 : .7 }),
          T(bx + bw / 2, base - bh - 6, fmt(E[i]), { fill: col, size: 13, anchor: 'middle' }));
        else k.push(s('rect', { x: bx, y: base - 30, width: bw, height: 30, rx: 5, fill: 'none', stroke: '#536485', 'stroke-dasharray': '4 4' }),
          T(bx + bw / 2, base - 9, '?', { fill: C.muted, size: 15, anchor: 'middle' }));
        k.push(T(bx + bw / 2, base + 18, String(i), { fill: i === r ? C.cyan : C.ink, size: 14, anchor: 'middle' }));
        const hit = s('rect', { x: bx - 4, y: y + 20, width: bw + 8, height: hh - 20, fill: '#000', 'fill-opacity': 0.001, style: 'cursor:pointer' });
        hit.addEventListener('click', () => { stop(); r = i; seen.add(i); resetDays(); draw(); });
        k.push(hit);
      });
      k.push(s('line', { x1: x, x2: x + w, y1: base, y2: base, stroke: C.muted }));
    }
    // running average
    {
      const [x, y, w, hh] = CL.B, x0 = x + 34, base = y + hh - 22, H = hh - 50, W = w - 44;
      const Ex = exp(r), yTop = Math.max(1, bill(r, P.large), bill(r, P.small)) * 1.1;
      const Y = v => base - v / yTop * H;
      k.push(T(x, y + 14, `Average bill after ${days} ${days === 1 ? 'day' : 'days'}`, { fill: SOFT, size: 13, font: SANS }));
      k.push(s('line', { x1: x0, x2: x0 + W, y1: base, y2: base, stroke: C.muted }), s('line', { x1: x0, x2: x0, y1: y + 24, y2: base, stroke: C.muted }));
      [0, Math.round(yTop / 2), Math.floor(yTop)].forEach(v => k.push(T(x0 - 5, Y(v) + 4, String(v), { fill: C.muted, size: 11, w: 400, anchor: 'end' })));
      k.push(s('line', { x1: x0, x2: x0 + W, y1: Y(Ex), y2: Y(Ex), stroke: C.cyan, 'stroke-dasharray': '6 5', 'stroke-width': 2 }),
        T(x0 + W, Y(Ex) - 6, `expected ${fmt(Ex)}`, { fill: C.cyan, size: 12, anchor: 'end' }));
      const n = avgs.length, span = Math.max(50, n);
      if (n) {
        const stepN = Math.max(1, Math.ceil(n / 220)), pts = [];
        for (let i = 0; i < n; i += stepN) pts.push(`${x0 + (i + 1) / span * W},${Y(avgs[i])}`);
        pts.push(`${x0 + n / span * W},${Y(avgs[n - 1])}`);
        k.push(s('polyline', { points: pts.join(' '), fill: 'none', stroke: GOLD, 'stroke-width': 2.5 }));
        k.push(s('circle', { cx: x0 + n / span * W, cy: Y(avgs[n - 1]), r: 4.5, fill: GOLD }));
      }
      k.push(T(x0 + W, base + 16, `${span} days`, { fill: C.muted, size: 11, w: 400, anchor: 'end' }));
    }
    chart.replaceChildren(...k);
  }

  function drawCounts() {
    speedLab.textContent = `Speed: ${speed} ${speed === 1 ? 'day' : 'days'} at a time`;
    playBtn.textContent = timer ? '⏸ Pause' : '▶ Play days';
    if (!days) dayFb.textContent = 'Each simulated day opens a random envelope with the chances above.';
    else {
      const avg = total / days;
      dayFb.textContent = `Day ${days}: ${last.o} ${last.o === 1 ? 'order' : 'orders'}, bill ${last.b} coins. Average so far: ${fmt(Math.round(avg * 100) / 100)} (expected ${fmt(exp(r))}).`;
    }
  }

  function draw() {
    drawPic(); drawChart(); drawCounts();
    const b1 = bill(r, P.small), b2 = bill(r, P.large), E = exp(r), mE = minE(), bl = bestList(), fo = fore();
    const lines = [
      [`Reserve ${r} today: ${r} × ${P.today} = ${r * P.today} coins`, C.cyan],
      `${P.small} ${P.small === 1 ? 'order' : 'orders'}: ${r * P.today} + ${miss(r, P.small)} × ${P.later} = ${b1}`,
      `${P.large} orders: ${r * P.today} + ${miss(r, P.large)} × ${P.later} = ${b2}`,
      [`Expected cost: ${avgText(b1, b2)} = ${fmt(E)}`, GOLD],
      ' '];
    if (guessed) {
      lines.push([`Lowest average: reserve ${bl.join(' or ')} → ${fmt(mE)}`, C.green]);
      lines.push([`Perfect foresight: ${avgText(P.small * P.today, P.large * P.today)} = ${fmt(fo)}`, C.green]);
      lines.push([`Knowing the order early saves: ${fmt(mE)} − ${fmt(fo)} = ${fmt(R3(mE - fo))}`, C.green]);
    } else lines.push(['Lowest average: ? (make a guess)', C.muted]);
    fbox(box, lines);
    note.textContent = r > P.large && P.today > 0
      ? `${r} ${un(r)} already cover every order. Each extra one adds ${P.today} coins and saves nothing.`
      : `Each bill counts with its chance: ${half() ? 'half each' : `${chanceText(10 - P.pt)} and ${chanceText(P.pt)}`}. One day's bill is never ${fmt(E)} unless both bills match.`;

    caseBtns.forEach(b => { b.className = 'sim-btn ' + (!random && b.dataset.k === P.key ? 'go' : 'ghost'); });
    stR.lab.textContent = `${P.items[0].toUpperCase() + P.items.slice(1)} reserved today`; stR.val.textContent = r;
    stToday.lab.textContent = 'Price today'; stToday.val.textContent = P.today;
    stLater.lab.textContent = 'Price tomorrow'; stLater.val.textContent = P.later;
    stSmall.lab.textContent = 'Small order'; stSmall.val.textContent = P.small;
    stLarge.lab.textContent = 'Large order'; stLarge.val.textContent = P.large;
    stP.lab.textContent = 'Chance of large order'; stP.val.textContent = chanceText(P.pt);

    if (!guessed) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: which reservation has the lowest average cost?'),
        ...ks().map(i => btn(String(i), () => guess(i))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = gmsg;
    guessFb.style.color = gok ? C.green : C.pink;
    guessFb.style.display = gmsg ? '' : 'none';

    chal.update({ video: isVideo(), key: P.key, r, best: isBest(r), days, random });
  }

  draw();
  return () => stop();
}
