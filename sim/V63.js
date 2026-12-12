// V63 Try it: series, parallel and shared failures at the water station.
// The learner switches the spare pump, the valve and the shared power feed on or off, taps a piece
// to change its one-shift reliability, and sees the full calculation at once. "Run shifts" plays
// random shifts: each tile on the wall is one shift (green = water kept flowing), and a line shows
// the share of good shifts getting close to the formula. Four challenges check themselves.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', BLUE = '#60a5fa', GREY = '#4a5578';
  const NAMES = { pump: 'Main pump', spare: 'Spare pump', valve: 'Valve', power: 'Power feed' };
  const BASE = { pump: 90, spare: 90, valve: 90, power: 95 };
  const CASES = {
    series: { label: 'Pump + valve (video)', on: { spare: false, valve: true, power: false } },
    parallel: { label: 'Two pumps (video)', on: { spare: true, valve: false, power: false } },
    shared: { label: 'Shared power (video)', on: { spare: true, valve: false, power: true } },
  };
  const MAXRUN = 5000;

  let key = 'series', r = { ...BASE }, on = { ...CASES.series.on }, sel = 'pump';
  let runs = [], good = 0, hist = [], msg = '', msgOk = true, timer = null, speed = 4;

  // ---------- exact maths with whole numbers ----------
  const dec = (n, p) => {
    if (p <= 0) return String(n);
    const t = String(n).padStart(p + 1, '0'), i = t.slice(0, -p), f = t.slice(-p).replace(/0+$/, '');
    return f ? `${i}.${f}` : i;
  };
  const d2 = x => dec(x, 2); // 90 -> 0.9
  function calc() {
    let num, pl;
    if (on.spare) { num = 10000 - (100 - r.pump) * (100 - r.spare); pl = 4; } else { num = r.pump; pl = 2; }
    const pumpsNum = num, pumpsPl = pl;
    if (on.power) { num *= r.power; pl += 2; }
    if (on.valve) { num *= r.valve; pl += 2; }
    const pctStr = dec(num, pl - 2), frac = (pctStr.split('.')[1] || '');
    const R = num / 10 ** pl;
    const pctShow = frac.length > 2 ? `≈ ${(Math.round(R * 10000) / 100).toFixed(2)}%` : `= ${pctStr}%`;
    return { num, pl, R, pumpsNum, pumpsPl, pctShow, valStr: dec(num, pl) };
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 500', role: 'img', 'aria-label': 'Water station and wall of shifts', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => load(k)); b.dataset.k = k; return b; });
  const togSpare = btn('', () => toggle('spare')), togValve = btn('', () => toggle('valve')), togPower = btn('', () => toggle('power'));
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink, fontSize: '1rem' } });
  const bump = d => () => { r[sel] = Math.max(0, Math.min(100, r[sel] + d)); edited(); };
  const playBtn = btn('▶ Play', () => (timer ? stop() : play()), 'go');
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber, fontSize: '1rem' } });
  const speedIn = h('input', {
    type: 'range', min: 1, max: 10, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 8rem', minWidth: 0, accentColor: C.cyan, height: '2rem', cursor: 'pointer' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } },
  });
  const guessRow = h('div', { class: 'sim-row' });
  let condAns = null, guessKey = null;
  const condFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const condAsk = a => { condAns = a; draw(); };
  const condRow = h('div', { class: 'sim-row' },
    h('span', { style: { fontWeight: 650 } }, 'Two shifts: 90 of 100 pieces survive shift one, then 9 of those 90 fail in shift two. Divide 9 by which count?'),
    btn('90', () => condAsk(90)), btn('100', () => condAsk(100)));
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: will the water keep flowing?'),
    h('p', { class: 'sub' }, 'Switch pieces on or off, tap a piece to change its chance of working for one shift, then run many shifts and watch the wall fill.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('blue pipe = water flows', BLUE), pill('✕ failed this shift', C.pink), pill('gold = shared power', GOLD)),
          h('div', { class: 'sim-row' }, togSpare, togValve, togPower),
          h('div', { class: 'sim-row' }, selLabel),
          h('div', { class: 'sim-row' }, btn('−5%', bump(-5)), btn('−1%', bump(-1)), btn('+1%', bump(1)), btn('+5%', bump(5)),
            btn('Next piece ›', () => { const a = active(); sel = a[(a.indexOf(sel) + 1) % a.length]; draw(); })),
          guessRow, guessFb),
        h('div', { class: 'sim-card' }, condRow, condFb),
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0 } },
            btn('Run 1 shift', () => { stop(); shift(); draw(); }), playBtn, btn('+100 shifts', () => { stop(); for (let i = 0; i < 100; i++) shift(); draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 650 } }, 'Speed'), speedIn),
          h('div', { class: 'sim-row' }, btn('Random chances', random), btn('Clear the wall', () => { stop(); clearRuns(); draw(); }), btn('Start again', () => load(key))))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Two shifts: answer the question under the picture. Which count goes under the 9?',
      check: st => st.condAns === 90,
      why: 'Only the 90 pieces that began shift two could fail in it: 9 ÷ 90 = 0.1. After both shifts, 81 of the 100 still work.' },
    { text: 'Series (pump then valve, no spare, no shared power): keep the pump at 90% and lower the valve to 80%.',
      check: st => !st.on.spare && st.on.valve && !st.on.power && st.r.pump === 90 && st.r.valve === 80,
      why: 'Both pieces are needed, so we multiply: 0.9 × 0.8 = 0.72. A weaker piece pulls the whole station down.' },
    { text: 'Reading lamps: two pieces in parallel, each failing one time in five (works 80%). Get 96%.',
      check: st => st.on.spare && !st.on.valve && !st.on.power && st.r.pump === 80 && st.r.spare === 80,
      why: 'Both fail with 0.2 × 0.2 = 0.04, so at least one works with 1 − 0.04 = 0.96.' },
    { text: 'Shared power at 95%: make both pumps perfect (100%). Can the station pass 95%?',
      check: st => st.on.power && st.r.power === 95 && st.on.spare && st.r.pump === 100 && st.r.spare === 100 && !st.on.valve,
      why: 'No. The power feed is needed by both pumps, so the station can never be more reliable than the feed: 95%.' },
  ]);
  ch.addEventListener('click', () => draw());

  // ---------- actions ----------
  const active = () => ['pump', ...(on.spare ? ['spare'] : []), ...(on.valve ? ['valve'] : []), ...(on.power ? ['power'] : [])];
  function clearRuns() { runs = []; good = 0; hist = []; }
  function load(k) { stop(); key = k; r = { ...BASE }; on = { ...CASES[k].on }; sel = 'pump'; clearRuns(); msg = ''; draw(); }
  function edited() { stop(); clearRuns(); msg = ''; if (!active().includes(sel)) sel = 'pump'; draw(); }
  function toggle(k) { on[k] = !on[k]; if (on[k]) sel = k; edited(); }
  function random() { for (const k of Object.keys(r)) r[k] = rnd(60, 99); edited(); }
  function shift() {
    if (runs.length >= MAXRUN) { stop(); return; }
    const ok = {};
    for (const k of Object.keys(r)) ok[k] = Math.random() * 100 < r[k];
    const pumps = ok.pump || (on.spare && ok.spare);
    const flow = pumps && (!on.valve || ok.valve) && (!on.power || ok.power);
    runs.push({ ok, flow });
    if (flow) good++;
    hist.push(good / runs.length);
  }
  function play() {
    if (runs.length >= MAXRUN) clearRuns();
    const per = speed <= 5 ? 1 : (speed - 5) * 5, ms = speed <= 5 ? 760 - speed * 130 : 90;
    timer = setInterval(() => { for (let i = 0; i < per; i++) shift(); draw(); }, ms);
    playBtn.textContent = '❚❚ Pause';
  }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function guess(g) {
    const R = calc().R, one = r.pump / 100, truth = Math.abs(R - one) < 1e-12 ? 'same' : R > one ? 'more' : 'less';
    const pc = calc().pctShow.replace(/^= /, '');
    if (g === truth) { msgOk = true; msg = `Yes! The station works ${pc} of shifts, one pump alone ${r.pump}%.`; }
    else { msgOk = false; msg = `Not quite. Look at the formula box: the station works ${pc} of shifts, one pump ${r.pump}%.`; }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1, RR = NARROW ? 24 : 30;
  const sx = x => x * VW / 700;
  const xs = sx(40), xSplit = sx(140), xP = sx(250), xJoin = sx(360), xV = sx(490), xF = sx(660);
  const Y = 140, yT = 82, yB = 200, yPlug = 24, yGoldLow = 256;
  const TOP = 290, CELL = NARROW ? 22 : 20;
  const tilesX = NARROW ? (VW - CELL * 10) / 2 : 20;
  const chX0 = NARROW ? 44 : 290, chX1 = VW - 14;
  const chT = NARROW ? TOP + CELL * 10 + 60 : TOP + 22, chB = NARROW ? chT + 160 : TOP + CELL * 10;
  const VH = chB + 40;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || SANS,
  }, str);

  function draw() {
    const c = calc(), last = runs.length ? runs[runs.length - 1] : null;
    const failed = k => last && !last.ok[k];
    const flowing = !last || last.flow;
    const k = [];
    const pipe = (d, live = flowing) => {
      k.push(s('path', { d, fill: 'none', stroke: live ? BLUE : GREY, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-opacity': live ? 0.35 : 0.7 }));
      if (live) k.push(s('path', { d, fill: 'none', stroke: BLUE, 'stroke-width': 4, 'stroke-dasharray': '12 10', 'stroke-linecap': 'round' },
        s('animate', { attributeName: 'stroke-dashoffset', from: 22, to: 0, dur: '0.8s', repeatCount: 'indefinite' })));
    };
    const pumpY = on.spare ? yT : Y;

    // gold power lines (behind)
    if (on.power) {
      const g = { stroke: failed('power') ? GREY : GOLD, 'stroke-width': 3, fill: 'none', 'stroke-dasharray': failed('power') ? '6 6' : null };
      k.push(s('path', { ...g, d: `M${sx(150)},${yPlug} L${xP},${yPlug} L${xP},${pumpY - RR}` }));
      if (on.spare) k.push(s('path', { ...g, d: `M${sx(30)},${yPlug} L${sx(12)},${yPlug} L${sx(12)},${yGoldLow} L${xP},${yGoldLow} L${xP},${yB + RR}` }));
    }
    // pipes
    if (on.spare) {
      pipe(`M${xs},${Y} L${xSplit},${Y}`);
      pipe(`M${xSplit},${Y} L${xSplit},${yT} L${xJoin},${yT} L${xJoin},${Y}`, flowing && !failed('pump'));
      pipe(`M${xSplit},${Y} L${xSplit},${yB} L${xJoin},${yB} L${xJoin},${Y}`, flowing && !failed('spare'));
      pipe(`M${xJoin},${Y} L${xF},${Y}`);
    } else pipe(`M${xs},${Y} L${xF},${Y}`);

    // start / finish
    k.push(s('circle', { cx: xs, cy: Y, r: 12, fill: C.card, stroke: BLUE, 'stroke-width': 3 }),
      T(xs, Y + 36, 'START', { size: 12, fill: C.muted, weight: 700, font: MONO, anchor: 'start' }),
      s('circle', { cx: xF, cy: Y, r: 12, fill: flowing ? BLUE : C.card, stroke: flowing ? BLUE : GREY, 'stroke-width': 3 }),
      T(xF + 12, Y + 36, 'FINISH', { size: 12, fill: flowing ? BLUE : C.pink, weight: 700, font: MONO, anchor: 'end' }));

    const halo = (x, y, rad) => k.push(s('circle', { cx: x, cy: y, r: rad, fill: C.pink, 'fill-opacity': 0.22, stroke: C.pink, 'stroke-width': 2 }));
    const tap = (g, name) => { g.style.cursor = 'pointer'; g.addEventListener('click', () => { sel = name; draw(); }); k.push(g); };
    const pumpAt = (name, x, y, labelAbove) => {
      if (sel === name) halo(x, y, RR + 10);
      const f = failed(name), g = s('g');
      g.append(
        s('circle', { cx: x, cy: y, r: RR + 12, fill: C.bg, 'fill-opacity': 0.01 }),
        s('circle', { cx: x, cy: y, r: RR, fill: f ? '#2a3150' : C.card, stroke: f ? C.pink : C.cyan, 'stroke-width': 3 }),
        T(x, y + 6 * F, `${r[name]}%`, { size: 16, weight: 700, fill: f ? C.pink : C.cyan, font: MONO }),
        T(x, labelAbove ? y - RR - 10 : y + RR + 20 * F, NAMES[name], { size: 14, weight: 650, fill: f ? C.pink : C.ink }));
      if (f) g.append(T(x + RR * 0.9, y - RR * 0.6, '✕', { size: 22, weight: 700, fill: C.pink }));
      tap(g, name);
    };
    pumpAt('pump', xP, pumpY, false);
    if (on.spare) pumpAt('spare', xP, yB, true);
    if (on.valve) {
      if (sel === 'valve') halo(xV, Y, RR + 10);
      const f = failed('valve'), col = f ? C.pink : C.violet, w = RR * 1.1, g = s('g');
      g.append(
        s('rect', { x: xV - w - 10, y: Y - RR - 10, width: 2 * w + 20, height: 2 * RR + 20, fill: C.bg, 'fill-opacity': 0.01 }),
        s('polygon', { points: `${xV - w},${Y - RR * 0.8} ${xV},${Y} ${xV - w},${Y + RR * 0.8}`, fill: f ? '#2a3150' : C.card, stroke: col, 'stroke-width': 3 }),
        s('polygon', { points: `${xV + w},${Y - RR * 0.8} ${xV},${Y} ${xV + w},${Y + RR * 0.8}`, fill: f ? '#2a3150' : C.card, stroke: col, 'stroke-width': 3 }),
        T(xV, Y - RR - 8, `Valve ${r.valve}%`, { size: 14, weight: 650, fill: col }));
      if (f) g.append(T(xV, Y + RR + 22 * F, '✕ blocked', { size: 14, weight: 700, fill: C.pink }));
      tap(g, 'valve');
    }
    if (on.power) {
      if (sel === 'power') k.push(s('rect', { x: sx(30) - 6, y: yPlug - 20, width: sx(120) + 12, height: 40, rx: 12, fill: C.pink, 'fill-opacity': 0.22, stroke: C.pink, 'stroke-width': 2 }));
      const f = failed('power'), g = s('g');
      g.append(
        s('rect', { x: sx(30), y: yPlug - 14, width: sx(120), height: 28, rx: 8, fill: C.bg, stroke: f ? C.pink : GOLD, 'stroke-width': 2.5 }),
        T(sx(90), yPlug + 6, `${f ? '✕ ' : '⚡'}Power ${r.power}%`, { size: 13, weight: 700, fill: f ? C.pink : GOLD, font: MONO }));
      tap(g, 'power');
    }
    k.push(T(VW - 8, yPlug + 6, last ? (last.flow ? 'Last shift: water flowed' : 'Last shift: water stopped') : '',
      { size: 15, weight: 700, fill: last && !last.flow ? C.pink : BLUE, anchor: 'end' }));

    // wall of tiles: current block of 100 shifts
    const n = runs.length, b0 = n ? Math.floor((n - 1) / 100) * 100 : 0, block = runs.slice(b0, b0 + 100);
    const g100 = block.filter(x => x.flow).length;
    k.push(T(tilesX, TOP - 10, n ? `Shifts ${b0 + 1}-${b0 + 100}: ${g100} green of ${block.length}` : 'Wall of 100 shifts',
      { size: 13, weight: 700, fill: C.ink, anchor: 'start' }));
    for (let i = 0; i < 100; i++) {
      const x = tilesX + (i % 10) * CELL, y = TOP + Math.floor(i / 10) * CELL, run = block[i];
      k.push(s('rect', { x: x + 1, y: y + 1, width: CELL - 2, height: CELL - 2, rx: 3,
        fill: run ? (run.flow ? C.green : '#5b6584') : 'none', 'fill-opacity': run ? 0.9 : 1, stroke: run ? 'none' : C.line }));
    }

    // running share chart
    const yMin = c.R >= 0.6 && (!hist.length || Math.min(...hist) >= 0.5) ? 50 : 0;
    const Yc = v => chB - (v * 100 - yMin) / (100 - yMin) * (chB - chT);
    const maxN = Math.max(100, n), Xc = i => chX0 + i / maxN * (chX1 - chX0);
    k.push(T(chX0, chT - 10, 'Share of good shifts', { size: 13, weight: 700, anchor: 'start' }));
    for (const v of [yMin, (yMin + 100) / 2, 100]) {
      k.push(s('line', { x1: chX0, x2: chX1, y1: Yc(v / 100), y2: Yc(v / 100), stroke: C.line }),
        T(chX0 - 6, Yc(v / 100) + 4, `${v}%`, { size: 11, fill: C.muted, anchor: 'end', font: MONO }));
    }
    k.push(s('line', { x1: chX0, x2: chX1, y1: Yc(c.R), y2: Yc(c.R), stroke: C.amber, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
      T(chX1, Yc(c.R) + (c.R > 0.93 ? 16 : -6), `formula ${c.pctShow.replace(/^= /, '')}`, { size: 12, fill: C.amber, anchor: 'end', font: MONO, weight: 700 }),
      T(chX1, chB + 18, `${maxN} shifts`, { size: 11, fill: C.muted, anchor: 'end', font: MONO }),
      T(chX0, chB + 18, '0', { size: 11, fill: C.muted, anchor: 'start', font: MONO }));
    if (n) {
      const step = Math.max(1, Math.ceil(n / 300));
      let d = '';
      for (let i = 0; i < n; i += step) d += (d ? ' L' : 'M') + `${Xc(i + 1)},${Yc(Math.max(yMin / 100, hist[i]))}`;
      d += ` L${Xc(n)},${Yc(Math.max(yMin / 100, hist[n - 1]))}`;
      k.push(s('path', { d, fill: 'none', stroke: C.green, 'stroke-width': 2.5 }),
        s('circle', { cx: Xc(n), cy: Yc(Math.max(yMin / 100, hist[n - 1])), r: 4.5, fill: C.green }));
    }
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const L = [];
    if (on.spare) {
      const fa = 100 - r.pump, fb = 100 - r.spare;
      L.push(['Two pumps in parallel (one is enough)', C.muted],
        `Both fail = (1 − ${d2(r.pump)}) × (1 − ${d2(r.spare)})`,
        `          = ${d2(fa)} × ${d2(fb)} = ${dec(fa * fb, 4)}`,
        [`At least one pump = 1 − ${dec(fa * fb, 4)} = ${dec(c.pumpsNum, 4)}`, C.cyan]);
    } else L.push(['One pump', C.muted], [`Pump works = ${d2(r.pump)}`, C.cyan]);
    const parts = [];
    if (on.power) parts.push(`power ${d2(r.power)}`);
    parts.push(`pumps ${dec(c.pumpsNum, c.pumpsPl)}`);
    if (on.valve) parts.push(`valve ${d2(r.valve)}`);
    if (parts.length > 1) {
      L.push(' ', ['All needed in series: multiply', C.muted], `${parts.join(' × ')}`);
    } else L.push(' ');
    L.push([`Station works = ${c.valStr}`, C.green], [`               ${c.pctShow}`, C.green]);
    if (n) {
      L.push(' ', [`Run: ${good} good of ${n} shifts`, C.amber],
        [`     ${good} ÷ ${n} ${good * 1000 % n === 0 ? '=' : '≈'} ${(good / n).toFixed(3)}`, C.amber]);
    }
    fbox(box, L);
    note.textContent = [
      on.spare ? 'At least one pump must work.' : 'The pump must work.',
      on.valve ? 'The valve must also work.' : '',
      on.power ? 'The shared power feed must also work: when it fails, both pumps stop.' : '',
      'We assume the pieces fail independently.',
    ].filter(Boolean).join(' ');

    // ---------- controls ----------
    caseBtns.forEach(b => {
      const match = Object.keys(on).every(q => on[q] === CASES[b.dataset.k].on[q]) && Object.keys(BASE).every(q => r[q] === BASE[q]);
      b.className = 'sim-btn ' + (match ? 'go' : 'ghost');
    });
    togSpare.textContent = `Spare pump: ${on.spare ? 'ON' : 'OFF'}`;
    togValve.textContent = `Valve: ${on.valve ? 'ON' : 'OFF'}`;
    togPower.textContent = `Shared power: ${on.power ? 'ON' : 'OFF'}`;
    selLabel.textContent = `Selected: ${NAMES[sel]} works ${r[sel]}% of shifts`;
    counter.textContent = `SHIFTS: ${n}`;
    if (guessKey !== r.pump) {
      guessKey = r.pump;
      guessRow.replaceChildren(
        h('span', { style: { fontWeight: 650 } }, `Predict: is this station more or less reliable than one pump alone (${r.pump}%)?`),
        btn('More', () => guess('more')), btn('Less', () => guess('less')), btn('Same', () => guess('same')));
    }
    condFb.textContent = condAns == null ? '' : condAns === 90
      ? 'Yes! 9 ÷ 90 = 0.1, so 10% of the pieces that reached shift two fail. 90 − 9 = 81 survive both shifts.'
      : 'Not quite: the 10 pieces that failed in shift one never reached shift two. Count only the 90 that started it.';
    condFb.style.color = condAns === 90 ? C.green : C.pink;
    condFb.style.display = condAns == null ? 'none' : '';
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ on: { ...on }, r: { ...r }, num: c.num, pl: c.pl, shifts: n, condAns });
  }

  draw();
  return () => stop();
}
