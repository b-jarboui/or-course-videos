// V48 Try it: predict June bike rentals.
// Four forecasts for June: trend (May level + trend), seasonal naive (copy last June),
// seasonal factor (May level x June factor) and a fitted line with the booked events.
// The booking calendar has a cutoff (plan day): only events booked by then count.
// Step / Play moves the plan day through May; the cinema case from the video uses the same events rule.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', BLUE = C.cyan;
  const MONTHS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
  const METHODS = [
    { key: 'trend', label: 'Trend' },
    { key: 'same', label: 'Same month' },
    { key: 'factor', label: 'Seasonal factor' },
    { key: 'events', label: 'Booked events' },
  ];
  const CASES = {
    bike: { key: 'bike', label: 'Bike shop (video)', unit: 'rentals', ev: 'events', evOne: 'event',
      level: 20, trend: 2, lastJune: 23, fi: 120, a0: 18, per: 3, book: [8, 15, 21], cut: 20 },
    cinema: { key: 'cinema', label: 'Cinema (video)', unit: 'snack orders', ev: 'school visits', evOne: 'visit',
      level: 20, trend: 2, lastJune: 23, fi: 120, a0: 30, per: 5, book: [12, 24], cut: 20 },
  };
  const r2 = x => Math.round(x * 100) / 100;
  const f2 = x => fmt(r2(x));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const dayName = d => (d <= 0 ? 'before May 1' : `May ${d}`);

  let P, level, trend, lastJune, fi, a0, per, book, cut, method = 'trend', timer = null, msg = '', msgOk = true;
  function load(key) {
    P = CASES[key];
    ({ level, trend, lastJune, fi, a0, per } = P);
    book = P.book.slice(); cut = P.cut; msg = '';
    method = key === 'cinema' ? 'events' : 'trend';
  }
  load('bike');

  function compute() {
    const known = book.filter(d => d <= cut).length;
    return {
      trend: level + trend, same: lastJune, factor: level * fi / 100,
      events: a0 + per * known, known, total: book.length, finalEv: a0 + per * book.length,
    };
  }
  function history() { // Jun last year ... May this year (12 months), ends at lastJune ... level
    const out = [];
    for (let i = 0; i < 12; i++) {
      if (i === 0) { out.push(lastJune); continue; }
      if (i === 11) { out.push(level); continue; }
      const lin = lastJune + (level - trend - lastJune) * (i / 10);
      out.push(Math.max(0, Math.round(lin - 6 * Math.sin(Math.PI * i / 10))));
    }
    return out;
  }

  // ---------- UI ----------
  const svg = s('svg', { viewBox: '0 0 700 560', role: 'img', 'aria-label': 'Monthly rentals, forecasts and booking calendar', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => { stop(); load(k); draw(); }); b.dataset.k = k; return b; });
  const methodRow = h('div', { class: 'sim-row' });
  const methodBtns = METHODS.map(m => { const b = btn(m.label, () => { method = m.key; draw(); }); b.dataset.k = m.key; return b; });
  methodRow.append(...methodBtns);

  const stepper = (color, get, set, min, max, step = 1, show = v => String(v)) => {
    const lab = h('span', { style: { flex: '1 1 8.5rem', fontWeight: 650, color } });
    const val = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '3.4rem', textAlign: 'center', fontSize: '1.05rem' } });
    const mk = d => { const b = btn(d < 0 ? '−' : '+', () => { set(clamp(r2(get() + d * step), min, max)); msg = ''; draw(); }); b.style.minWidth = '48px'; return b; };
    const row = h('div', { class: 'sim-row', style: { marginTop: '.45rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, mk(-1), val, mk(1)));
    return { row, lab, sync: () => { val.textContent = show(get()); } };
  };
  const stLevel = stepper(BLUE, () => level, v => { level = v; }, 0, 60);
  const stTrend = stepper(GOLD, () => trend, v => { trend = v; }, -10, 10, 1, v => (v > 0 ? '+' : '') + v);
  const stJune = stepper(BLUE, () => lastJune, v => { lastJune = v; }, 0, 60);
  const stFac = stepper(GOLD, () => fi, v => { fi = v; }, 50, 200, 5, v => fmt(v / 100));
  const stA0 = stepper(GOLD, () => a0, v => { a0 = v; }, 0, 60);
  const stPer = stepper(GOLD, () => per, v => { per = v; }, 0, 15);
  stLevel.lab.textContent = 'May level';
  stTrend.lab.textContent = 'Trend per month';
  stJune.lab.textContent = 'Last June count';
  stFac.lab.textContent = 'June factor';
  const bikeRows = h('div', {}, stLevel.row, stTrend.row, stJune.row, stFac.row);

  const dayPill = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const stepBtn = btn('Step: next day ›', () => { stop(); if (cut < 31) { cut++; msg = ''; draw(); } }, 'go');
  const playBtn = btn('▶ Play the month', () => { if (timer) { stop(); draw(); } else play(); });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: forecast June'),
    h('p', { class: 'sub' }, 'Change the numbers and compare the June forecasts. Tap the booking calendar to move the plan day: only bookings made by then count.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          methodRow,
          svg,
          h('div', { class: 'sim-row' }, pill('blue = counted', BLUE), pill('gold = forecast', GOLD), pill('grey card = booked after plan day', C.muted)),
          h('div', { class: 'sim-row' }, dayPill),
          h('div', { class: 'sim-row' },
            btn('− 1 day', () => { stop(); cut = Math.max(0, cut - 1); msg = ''; draw(); }),
            btn('+ 1 day', () => { stop(); cut = Math.min(31, cut + 1); msg = ''; draw(); })),
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Before May 1',() => { stop(); cut = 0; msg = ''; draw(); })),
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          bikeRows, stA0.row, stPer.row,
          h('div', { class: 'sim-row' }, btn('New data', newData), btn('Start again', () => { stop(); load(P.key); draw(); })))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Bike shop: set June\'s factor so the seasonal factor forecast is 25 rentals.',
      check: st => st.key === 'bike' && Math.abs(st.factorF - 25) < 1e-9,
      why: 'The level times the factor gives the forecast, for example 20 × 1.25 = 25.' },
    { text: 'Bike shop: change the trend so the trend forecast equals last June\'s count.',
      check: st => st.key === 'bike' && st.trendF === st.sameF,
      why: 'May\'s level plus one month of trend now lands on last June\'s count, so both methods give the same June.' },
    { text: 'Bike shop (18 + 3 per event): move the plan day so all three events count. What does the line predict?',
      check: st => st.key === 'bike' && st.a0 === 18 && st.per === 3 && st.total === 3 && st.known === 3,
      why: '18 + 3 × 3 = 27. But that only holds if the plan is really made after the third booking.' },
    { text: 'Cinema: move the plan day until the plan shows 40 snack orders.',
      check: st => st.key === 'cinema' && st.a0 === 30 && st.per === 5 && st.total === 2 && st.known === 2 && st.eventsF === 40,
      why: '30 + 5 × 2 = 40, but the second school booked after the real plan day, so the original plan stays 35.' },
  ]);

  // ---------- actions ----------
  function play() {
    if (cut >= 31) cut = 0;
    msg = '';
    timer = setInterval(() => { if (cut < 31) cut++; if (cut >= 31) stop(); draw(); }, 450);
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '▶ Play the month'; }
  function newData() {
    stop();
    if (P.key === 'bike') {
      level = rnd(12, 30); trend = rnd(-2, 4); lastJune = level + rnd(-3, 6); fi = 100 + 5 * rnd(0, 8);
      a0 = rnd(10, 22); per = rnd(1, 5);
    } else { a0 = rnd(20, 40); per = rnd(2, 8); }
    const pool = Array.from({ length: 29 }, (_, i) => i + 2);
    book = Array.from({ length: rnd(2, 4) }, () => pool.splice(rnd(0, pool.length - 1), 1)[0]).sort((a, b) => a - b);
    cut = rnd(5, 28); msg = '';
    draw();
  }
  function guess(g) {
    const c = compute();
    if (g === c.known) { msg = `Yes! On ${dayName(cut)} the shop can see ${c.known} booking${c.known === 1 ? '' : 's'}.`; msgOk = true; }
    else if (g > c.known) { msg = `Too many: ${g - c.known} of those were booked after ${dayName(cut)}. The plan cannot know them yet.`; msgOk = false; }
    else { msg = `Too few: count every card booked on or before ${dayName(cut)}.`; msgOk = false; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1, UP = NARROW ? 0 : 3;   // laptop: the 700-wide picture is drawn smaller, so small labels grow
  const L0 = NARROW ? 36 : 48, R0 = VW - (NARROW ? 12 : 20);
  const TOP = 44, BOT = NARROW ? 300 : 290;
  const CT = BOT + 96, CB = CT + 150, VH = CB + 46; // booking calendar band (its title sits clear of the axis labels)
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO,
  }, str);
  const DX = d => L0 + (R0 - L0) * d / 31;

  svg.addEventListener('click', e => {
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM(); if (!m) return;
    const p = pt.matrixTransform(m.inverse());
    if (p.y < CT - 30 || p.y > CB + 30) return;
    stop(); cut = clamp(Math.round((p.x - L0) / (R0 - L0) * 31), 0, 31); msg = ''; draw();
  });

  // ---------- draw ----------
  function draw() {
    trend = Math.max(-level, trend); // no forecast below zero rentals
    const c = compute(), U = P.unit, k = [];
    const showLine = method === 'events' || P.key === 'cinema';

    if (!showLine) {
      // ----- monthly chart -----
      const hist = history(), fc = { trend: c.trend, same: c.same, factor: c.factor };
      const YM = Math.max(30, Math.ceil(Math.max(...hist, c.trend, c.same, c.factor, level) / 5) * 5 + 5);
      const Y = v => BOT - clamp(v, 0, YM) / YM * (BOT - TOP), SW = (R0 - L0) / 13, X = i => L0 + SW * (i + .5);
      for (let v = 0; v <= YM; v += YM > 40 ? 10 : 5) k.push(s('line', { x1: L0, x2: R0, y1: Y(v), y2: Y(v), stroke: C.line }), T(L0 - 6, Y(v) + 4, v, { fill: C.muted, size: 12 + UP, anchor: 'end' }));
      k.push(T(L0 - 6, 24, U, { fill: C.muted, size: 12 + UP, anchor: 'start', font: SANS }),
        s('line', { x1: L0, x2: R0, y1: BOT, y2: BOT, stroke: C.muted, 'stroke-width': 1.5 }));
      MONTHS.forEach((m, i) => { if (!NARROW || i % 2 === 0 || i >= 11) k.push(T(X(i), BOT + 18, m, { fill: i === 12 ? GOLD : C.muted, size: 12 + UP })); });
      k.push(T(R0, 24, '12 of 24 months; middle ones are examples', { fill: C.muted, size: 11 + UP, anchor: 'end', font: SANS }));
      k.push(T(X(0), BOT + 34, 'last yr', { fill: C.muted, size: 11 + UP, font: SANS }), T(X(12), BOT + 34, 'this yr', { fill: GOLD, size: 11 + UP, font: SANS }));
      k.push(s('polyline', { points: hist.map((v, i) => `${X(i)},${Y(v)}`).join(' '), fill: 'none', stroke: BLUE, 'stroke-opacity': .35, 'stroke-width': 2 }));
      hist.forEach((v, i) => k.push(s('circle', { cx: X(i), cy: Y(v), r: (i === 0 || i === 11) ? 7 : 5, fill: BLUE, 'fill-opacity': (i === 0 || i === 11) ? 1 : .6 })));
      k.push(T(X(0) + 2, Y(lastJune) - 12, lastJune, { fill: BLUE, size: 14, weight: 700 }), T(X(11), Y(level) + 24, level, { fill: BLUE, size: 14, weight: 700 }));
      const xj = X(12), yf = Y(fc[method]);
      if (method === 'trend') {
        k.push(s('line', { x1: X(11), y1: Y(level), x2: xj, y2: Y(level), stroke: GOLD, 'stroke-width': 2, 'stroke-dasharray': '4 4' }),
          s('line', { x1: xj, y1: Y(level), x2: xj, y2: yf, stroke: GOLD, 'stroke-width': 3 }),
          T(xj - 14, (Y(level) + yf) / 2 + 5, (trend >= 0 ? '+' : '') + trend, { fill: GOLD, size: 13 + UP, weight: 700, anchor: 'end' }));
      } else if (method === 'same') {
        k.push(s('line', { x1: X(0), y1: Y(lastJune), x2: xj, y2: Y(lastJune), stroke: GOLD, 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
      } else {
        const bw = Math.min(26, SW * .7);
        k.push(s('rect', { x: xj - bw / 2, y: Y(level), width: bw, height: BOT - Y(level), fill: BLUE, 'fill-opacity': .45 }),
          s('rect', { x: xj - bw / 2, y: Math.min(yf, Y(level)), width: bw, height: Math.abs(Y(level) - yf), fill: fi < 100 ? C.muted : GOLD, 'fill-opacity': .85 }),
          s('line', { x1: X(11), y1: Y(level), x2: xj - bw / 2, y2: Y(level), stroke: BLUE, 'stroke-width': 2, 'stroke-dasharray': '4 4' }));
      }
      k.push(s('circle', { cx: xj, cy: yf, r: 9, fill: GOLD, stroke: C.bg, 'stroke-width': 3 }),
        T(xj - 14, yf - 12, f2(fc[method]), { fill: GOLD, size: 17, weight: 700, anchor: 'end' }));
    } else {
      // ----- fitted line chart: events across, rentals up -----
      const XMX = 5, YM = Math.max(30, Math.ceil((a0 + per * XMX + 4) / 5) * 5);
      const X = e => L0 + 10 + (R0 - L0 - 20) * e / XMX, Y = v => BOT - clamp(v, 0, YM) / YM * (BOT - TOP);
      for (let v = 0; v <= YM; v += YM > 40 ? 10 : 5) k.push(s('line', { x1: L0, x2: R0, y1: Y(v), y2: Y(v), stroke: C.line }), T(L0 - 6, Y(v) + 4, v, { fill: C.muted, size: 12 + UP, anchor: 'end' }));
      for (let e = 0; e <= XMX; e++) k.push(T(X(e), BOT + 18, e, { fill: e === c.known ? GOLD : C.muted, size: 13 + UP, weight: e === c.known ? 700 : 400 }));
      k.push(T((L0 + R0) / 2, BOT + 36, `${P.ev} booked in the month`, { fill: C.muted, size: 12 + UP, font: SANS }),
        T(L0 - 6, 24, U, { fill: C.muted, size: 12 + UP, anchor: 'start', font: SANS }),
        s('line', { x1: L0, x2: R0, y1: BOT, y2: BOT, stroke: C.muted, 'stroke-width': 1.5 }));
      // two past months per event count, balanced around the line (never below zero)
      for (let e = 0; e <= XMX; e++) for (const d of [-2, 2]) {
        const v = a0 + per * e;
        k.push(s('circle', { cx: X(e), cy: Y(Math.max(0, v + (d < 0 ? -Math.min(2, v) : 2))), r: 6, fill: BLUE, 'fill-opacity': .7 }));
      }
      k.push(s('line', { x1: X(0), y1: Y(a0), x2: X(XMX), y2: Y(a0 + per * XMX), stroke: GOLD, 'stroke-width': 3 }),
        T(X(0) + 8, Y(a0) + 22, `start ${a0}`, { fill: GOLD, size: 13 + UP, weight: 700, anchor: 'start' }));
      const ex = X(c.known), ey = Y(c.events);
      k.push(s('line', { x1: ex, x2: ex, y1: BOT, y2: ey, stroke: GOLD, 'stroke-width': 2, 'stroke-dasharray': '4 4' }),
        s('line', { x1: L0, x2: ex, y1: ey, y2: ey, stroke: GOLD, 'stroke-width': 2, 'stroke-dasharray': '4 4' }),
        s('circle', { cx: ex, cy: ey, r: 9, fill: GOLD, stroke: C.bg, 'stroke-width': 3 }),
        T(ex + (c.known > 3 ? -14 : 14), ey - 12, c.events, { fill: GOLD, size: 17, weight: 700, anchor: c.known > 3 ? 'end' : 'start' }));
    }

    // ----- booking calendar -----
    k.push(T(L0 - 4, CT - 34, `Booking calendar (May): ${P.ev} for June`, { fill: C.ink, size: 13 + UP, weight: 700, anchor: 'start', font: SANS }));
    k.push(s('rect', { x: L0, y: CT, width: DX(cut) - L0, height: CB - CT, fill: C.green, 'fill-opacity': .07 }),
      s('rect', { x: DX(cut), y: CT, width: R0 - DX(cut), height: CB - CT, fill: '#000', 'fill-opacity': .25 }),
      s('line', { x1: L0, x2: R0, y1: CB, y2: CB, stroke: C.muted, 'stroke-width': 1.5 }),
      s('rect', { x: L0, y: CT - 12, width: R0 - L0, height: CB - CT + 40, fill: C.bg, 'fill-opacity': .01, style: 'cursor:pointer' }));
    for (let d = 1; d <= 31; d += NARROW ? 5 : 3) k.push(s('line', { x1: DX(d), x2: DX(d), y1: CB, y2: CB + 5, stroke: C.muted }), T(DX(d), CB + 19, d, { fill: C.muted, size: 11 + UP }));
    book.forEach((d, i) => {
      const inn = d <= cut, x = DX(d), cw = NARROW ? 34 : 38, y = CT + 10 + i * 34;
      k.push(s('rect', { x: x - cw / 2, y, width: cw, height: 26, rx: 6, fill: inn ? C.green : C.bg, 'fill-opacity': inn ? .85 : 1, stroke: inn ? C.green : C.muted, 'stroke-width': 1.5, 'stroke-dasharray': inn ? null : '4 3' }),
        T(x, y + 18, `E${i + 1}`, { fill: inn ? '#06202a' : C.muted, size: 13 + UP, weight: 700 }));
    });
    const lx = DX(cut), lr = lx < R0 - 120;
    k.push(s('line', { x1: lx, x2: lx, y1: CT - 16, y2: CB + 4, stroke: C.amber, 'stroke-width': 3 }),
      T(lr ? lx + 6 : lx - 6, CT - 6, `plan: ${dayName(cut)}`, { fill: C.amber, size: 12 + UP, weight: 700, anchor: lr ? 'start' : 'end' }));
    svg.replaceChildren(...k);

    // ----- formula box -----
    const ev = c.known, lines = [];
    const evLines = [
      [`Booked ${P.ev}: ${ev} known on ${dayName(cut)} (of ${c.total})`, C.green],
      [`Line: ${a0} + ${per} × ${ev} = ${a0} + ${per * ev} = ${c.events}`, method === 'events' ? GOLD : C.ink],
    ];
    if (P.key === 'bike') {
      const sel = key => (method === key ? GOLD : C.ink);
      lines.push(['June forecasts (bike shop)', C.muted],
        [`Trend: ${level} ${trend < 0 ? '−' : '+'} ${Math.abs(trend)} = ${c.trend}`, sel('trend')],
        [`Same month: last June = ${c.same}`, sel('same')],
        [`Factor: ${level} × ${fmt(fi / 100)} = ${f2(c.factor)}`, sel('factor')]);
      if (fi === 120) lines.push([`  (one fifth of ${level} = ${f2(level / 5)}, ${level} + ${f2(level / 5)})`, C.muted]);
      lines.push(...evLines);
    } else {
      lines.push(['June snack orders (cinema)', C.muted], ...evLines);
    }
    if (ev < c.total) lines.push([`Final calendar would say ${c.finalEv}: too late to use`, C.pink]);
    fbox(box, lines);
    note.textContent = P.key === 'cinema'
      ? 'The cinema counts only school visits booked by the plan day.'
      : method === 'trend' ? 'Trend: start at May\'s level and add the change for one month.'
        : method === 'same' ? 'Seasonal naïve: copy the count from the same month last year, not the latest month.'
          : method === 'factor' ? 'Seasonal factor: multiply May\'s level by June\'s factor. Above 1 adds rentals; below 1 takes some away.'
            : 'Fitted line: start value plus the rise for each event known at the plan day.';

    // ----- controls -----
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === P.key ? 'go' : 'ghost'); });
    methodRow.style.display = P.key === 'bike' ? '' : 'none';
    methodBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === method ? 'go' : 'ghost'); });
    bikeRows.style.display = P.key === 'bike' ? '' : 'none';
    stA0.lab.textContent = `Line start (0 ${P.ev})`;
    stPer.lab.textContent = `Rise per ${P.evOne}`;
    for (const st of [stLevel, stTrend, stJune, stFac, stA0, stPer]) st.sync();
    dayPill.textContent = `PLAN DAY: ${dayName(cut).toUpperCase()} · ${P.ev.toUpperCase()} KNOWN: ${ev}`;
    stepBtn.disabled = cut >= 31; stepBtn.style.opacity = cut >= 31 ? .45 : 1;
    playBtn.textContent = timer ? '⏸ Pause' : '▶ Play the month';
    guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: how many ${P.ev} belong in the plan made on ${dayName(cut)}?`),
      ...Array.from({ length: c.total + 1 }, (_, g) => btn(String(g), () => guess(g))));
    guessRow.style.display = timer ? 'none' : '';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ key: P.key, factorF: c.factor, trendF: c.trend, sameF: c.same, eventsF: c.events, known: ev, total: c.total, a0, per });
  }

  draw();
  return () => stop();
}
