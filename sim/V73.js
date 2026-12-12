export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;

  // Video numbers. Campus desk: target mean wait below 5 minutes; extra clerk for the busy hour costs 12 coins;
  // 12 expected arrivals; held-out days: base 7, 8, 6 and extra 4, 4, 4. Bike rental: 9 renters, 6 coins, 6 vs 4.
  const CASES = {
    campus: { label: 'Campus desk', who: 'students', coins: 12, arrivals: 12, days: [[7, 4], [8, 4], [6, 4]], service: 4.3 },
    bike:   { label: 'Bike rental', who: 'renters',  coins: 6,  arrivals: 9,  days: [[6, 4]],                 service: 5 },
  };
  const TARGET = 5, MAXDAYS = 40, SHOWROWS = 8;
  const T95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131,
    2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042,
    2.040, 2.037, 2.035, 2.032, 2.030, 2.028, 2.026, 2.024, 2.023, 2.021];
  const SANS = 'Segoe UI, Arial, sans-serif', MONO = 'Consolas, monospace';
  const BASE = C.cyan, EXTRA = C.amber, TGT = C.pink, SAVE = C.green;

  let cs = 'campus', mode = 'video', vdays = [], sel = 0;
  let arrivals = 12, seeds = [], sdays = [], baseSeed = 501;
  let playing = false, timer = null, speed = 3, msg = '', msgOk = true;
  const CS = () => CASES[cs];

  // ---------- practice model of one busy hour ----------
  function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const expo = (r, m) => -m * Math.log(1 - r());
  // Same arrival times and service times for both rosters (separate streams for arrivals and service times).
  // At the start of the busy hour one person is already with the clerk. The extra clerk is paid for exactly the
  // busy hour, so it only takes someone it can finish before minute 60. Plain model: only the service time is tuned
  // so the base roster at 12 arrivals waits about 7 minutes, like the video.
  function simDay(seed) {
    const ra = mulberry(Math.imul(seed, 2654435761)), rs = mulberry(Math.imul(seed, 1597334677)), r0 = mulberry(Math.imul(seed, 668265263));
    const N = arrivals, svc = CS().service;
    const arr = []; for (let i = 0; i < N; i++) arr.push(ra() * 60);
    arr.sort((a, b) => a - b);
    const sv = arr.map(() => expo(rs, svc)), rem = expo(r0, svc);
    const res = { seed, N, arr };
    for (const c of [1, 2]) {
      const free = c === 2 ? [rem, 0] : [rem];
      let tot = 0; const st0 = [];
      arr.forEach((a, i) => {
        let best = 0, bs = Infinity;
        for (let j = 0; j < free.length; j++) {
          const st = Math.max(a, free[j]);
          if (j === 1 && st + sv[i] > 60) continue;
          if (st < bs) { bs = st; best = j; }
        }
        free[best] = bs + sv[i]; tot += bs - a; st0.push(bs);
      });
      res[c === 1 ? 'base' : 'extra'] = N ? tot / N : 0;
      if (c === 1) { res.baseTot = tot; res.firstStart = st0[0]; } else res.extraTot = tot;
    }
    return res;
  }
  const rebuild = () => { sdays = seeds.map(simDay); };

  // ---------- statistics ----------
  const avg = x => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0;
  function range(x) {
    const n = x.length; if (n < 2) return null;
    const m = avg(x), ss = x.reduce((a, v) => a + (v - m) ** 2, 0), sd = Math.sqrt(ss / (n - 1)), se = sd / Math.sqrt(n);
    const t = T95[Math.min(n - 1, T95.length - 1)];
    return { m, sd, se, t, mg: t * se, lo: m - t * se, hi: m + t * se };
  }
  const r2 = v => fmt(+v.toFixed(2)), rt = v => (+v.toFixed(2) === TARGET && v !== TARGET) ? String(v) : r2(v), r3 = v => String(+v.toFixed(3)), r4 = v => String(+v.toFixed(4));
  const rows = () => mode === 'video' ? vdays.map(([b, e]) => ({ base: b, extra: e })) : sdays;

  // ---------- UI ----------
  const svg = s('svg', { viewBox: '0 0 700 460', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => setCase(k)); b.dataset.k = k; return b; });
  const modeBtns = [['video', 'Video\'s test days'], ['sim', 'Simulate test days']].map(([k, l]) => { const b = btn(l, () => setMode(k)); b.dataset.k = k; return b; });
  const dayRow = h('div', { class: 'sim-row' }), dayLabel = h('span', { class: 'sim-pill', style: { color: C.violet, borderColor: C.violet } });
  const videoCtl = h('div', {}, dayRow, h('div', { class: 'sim-row' }, dayLabel),
    h('div', { class: 'sim-row' }, btn('Base −1', () => edit(0, -1)), btn('Base +1', () => edit(0, 1)), btn('Extra −1', () => edit(1, -1)), btn('Extra +1', () => edit(1, 1))),
    h('div', { class: 'sim-row' }, btn('Video numbers', () => { vdays = CS().days.map(r => r.slice()); sel = 0; msg = ''; draw(); })));
  const arrLabel = h('span', { class: 'sim-pill', style: { color: C.violet, borderColor: C.violet } });
  const playBtn = btn('▶ Play', togglePlay);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 8, step: 1, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (playing) { stop(); togglePlay(); } } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const simCtl = h('div', {},
    h('div', { class: 'sim-row' }, arrLabel, btn('− 1 arrival', () => setArr(arrivals - 1)), btn('+ 1 arrival', () => setArr(arrivals + 1)), btn('+ 3', () => setArr(arrivals + 3))),
    h('div', { class: 'sim-row' }, counter, btn('Step: test one more day', () => { stop(); addDays(1); }, 'go'), playBtn),
    h('div', { class: 'sim-row' }, h('span', { class: 'sim-note', style: { marginTop: 0 } }, 'Speed'), speedIn),
    guessRow, guessFb,
    h('div', { class: 'sim-row' }, btn('Clear days', () => { stop(); seeds = []; sdays = []; msg = ''; draw(); }), btn('New seeds', newSeeds)));

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: choose a roster for the five-minute target'),
    h('p', { class: 'sub' }, 'Both rosters face the same arrivals and service times each day. The target is a mean wait below 5 minutes.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...caseBtns),
        h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...modeBtns),
        svg, videoCtl, simCtl),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Video\'s test days: make the extra roster\'s mean exactly 5 minutes. Does it meet the target?',
      check: st => st.mode === 'video' && st.cs === 'campus' && st.n === 3 && Math.abs(st.extra - 5) < 1e-9,
      why: 'No. The target says below five, so a mean of exactly 5 misses it.' },
    { text: 'Video\'s test days: change the base roster so it meets the target on its own.',
      check: st => st.mode === 'video' && st.cs === 'campus' && st.n === 3 && st.base < TARGET,
      why: 'Now the base mean is below 5, so paying 12 coins for the extra clerk is not needed to meet the target.' },
    { text: 'Simulate the campus desk at 12 arrivals for at least 10 days. Is the saving range above zero?',
      check: st => st.mode === 'sim' && st.cs === 'campus' && st.N === 12 && st.n >= 10 && st.sv && st.sv.lo > 0,
      why: 'Yes. Matched days give a fair saving, and the whole 95% range sits above zero minutes.' },
    { text: 'Simulate: raise the arrivals above the forecast, in steps, until the extra roster misses the target (at least 10 days).',
      check: st => st.mode === 'sim' && st.N > CASES[st.cs].arrivals && st.n >= 10 && st.extra >= TARGET,
      why: 'Every roster has a limit. Past it, even two clerks miss the target, so we watch real waits during the trial.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.12 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 600,
    'text-anchor': o.a || 'middle', 'font-family': o.f || SANS }, txt);

  function draw() {
    const R = rows(), n = R.length, k = [];
    const bm = avg(R.map(r => r.base)), em = avg(R.map(r => r.extra)), sv = R.map(r => r.base - r.extra), sr = range(sv);
    const LX = NARROW ? 84 : 110, RX = VW - 16;

    // 1) The two rosters around the busy hour (12:00 to 13:00) and the expected arrivals
    const HX = hr => LX + (hr - 11) / 3 * (RX - LX);
    k.push(T(14, 20, 'Rosters', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    k.push(s('rect', { x: HX(12), y: 28, width: HX(13) - HX(12), height: 98, fill: C.amber, 'fill-opacity': .07 }),
      T((HX(12) + HX(13)) / 2, 22, 'busy hour', { fill: C.amber, size: 13, w: 700 }));
    [['Base', 46, false], ['Extra', 80, true]].forEach(([lab, y, ex]) => {
      k.push(T(LX - 10, y + 6, lab, { a: 'end', fill: ex ? EXTRA : BASE, size: 15, w: 700 }),
        s('rect', { x: HX(11), y: y - 8, width: HX(14) - HX(11), height: 14, rx: 7, fill: BASE, 'fill-opacity': .75 }));
      if (ex) k.push(s('rect', { x: HX(12), y: y + 8, width: HX(13) - HX(12), height: 14, rx: 7, fill: EXTRA }),
        T(HX(13) + 8, y + 20, `+${CS().coins} coins`, { a: 'start', fill: EXTRA, size: 13, w: 700 }));
    });
    const N = mode === 'sim' ? arrivals : CS().arrivals;
    const lastArr = mode === 'sim' && sdays.length ? sdays[sdays.length - 1].arr : null;
    for (let i = 0; i < N; i++) {
      const m = lastArr ? lastArr[i] : (i + 0.5) * 60 / N, x = HX(12) + m / 60 * (HX(13) - HX(12));
      k.push(s('circle', { cx: x, cy: 116, r: N > 24 ? 3 : 4.5, fill: C.violet }));
    }
    k.push(T(HX(12) - 8, 121, `${N} ${CS().who}`, { a: 'end', fill: C.violet, size: 13, w: 700 }));
    [11, 12, 13, 14].forEach(hr => k.push(T(HX(hr), 144, `${hr}:00`, { a: hr === 14 ? 'end' : hr === 11 ? 'start' : 'middle', fill: C.muted, size: 12, f: MONO })));

    // 2) Test days: base and extra mean wait per day, joined by the saving
    const DY = 176, RH = 34, shown = R.slice(-SHOWROWS), off = n - shown.length;
    const vmax = Math.max(10, Math.ceil(Math.max(0, ...R.map(r => r.base), ...R.map(r => r.extra)) + 1));
    const MX = v => LX + (v / vmax) * (RX - LX);
    k.push(T(14, DY - 14, n > SHOWROWS ? `Test days (last ${SHOWROWS} of ${n})` : 'Test days: mean wait (minutes)', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    // rows start a little lower so the "target: below 5" label does not touch the first day's row
    const rowY = i => DY + 24 + i * RH, avgY = rowY(Math.max(shown.length, 1)) + 10;
    shown.forEach((r, i) => {
      const y = rowY(i), idx = off + i, isSel = mode === 'video' && idx === sel;
      if (isSel) k.push(s('rect', { x: 4, y: y - 15, width: VW - 8, height: RH - 4, rx: 8, fill: C.violet, 'fill-opacity': .12, stroke: C.violet, 'stroke-opacity': .5 }));
      k.push(T(LX - 10, y + 5, `day ${idx + 1}`, { a: 'end', fill: isSel ? C.violet : C.muted, size: 14, f: MONO }),
        s('line', { x1: MX(r.extra), x2: MX(r.base), y1: y, y2: y, stroke: SAVE, 'stroke-width': 4, 'stroke-opacity': .7 }),
        s('circle', { cx: MX(r.base), cy: y, r: 8, fill: BASE }), s('circle', { cx: MX(r.extra), cy: y, r: 8, fill: EXTRA }));
      if (mode === 'video') { const g = s('rect', { x: 0, y: y - 16, width: VW, height: RH, fill: C.bg, 'fill-opacity': .01, style: 'cursor:pointer' });
        g.addEventListener('click', () => { sel = idx; draw(); }); k.push(g); }
    });
    if (!n) k.push(T((LX + RX) / 2, rowY(0) + 5, 'No test days yet: press "Step"', { fill: C.muted, size: 15 }));
    if (n) {
      k.push(s('line', { x1: LX, x2: RX, y1: avgY - 18, y2: avgY - 18, stroke: C.line, 'stroke-width': 1.5 }),
        T(LX - 10, avgY + 5, 'average', { a: 'end', fill: C.ink, size: 14, w: 700 }),
        s('line', { x1: MX(em), x2: MX(bm), y1: avgY, y2: avgY, stroke: SAVE, 'stroke-width': 6 }),
        s('rect', { x: MX(bm) - 9, y: avgY - 9, width: 18, height: 18, rx: 3, fill: BASE }), s('rect', { x: MX(em) - 9, y: avgY - 9, width: 18, height: 18, rx: 3, fill: EXTRA }));
    }
    const AY = avgY + 22;
    k.push(s('line', { x1: LX, x2: RX, y1: AY, y2: AY, stroke: C.muted, 'stroke-width': 1.5 }));
    const st = Math.max(1, Math.ceil(vmax / (NARROW ? 6 : 10)));
    for (let v = 0; v <= vmax; v += st) k.push(T(MX(v), AY + 18, String(v), { fill: v === TARGET ? TGT : C.muted, size: 13, f: MONO }));
    k.push(s('line', { x1: MX(TARGET), x2: MX(TARGET), y1: DY, y2: AY, stroke: TGT, 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }),
      T(MX(TARGET) + 6, DY + 2, 'target: below 5', { a: 'start', fill: TGT, size: 13, w: 700 }));
    const LG = AY + 44;
    k.push(s('circle', { cx: 20, cy: LG - 5, r: 7, fill: BASE }), T(32, LG, 'base roster', { a: 'start', fill: BASE, size: 14 }),
      s('circle', { cx: 150, cy: LG - 5, r: 7, fill: EXTRA }), T(162, LG, 'extra roster', { a: 'start', fill: EXTRA, size: 14 }),
      s('line', { x1: 286, x2: 306, y1: LG - 5, y2: LG - 5, stroke: SAVE, 'stroke-width': 4 }), T(312, LG, 'saved', { a: 'start', fill: SAVE, size: 14 }));
    svg.setAttribute('viewBox', `0 0 ${VW} ${LG + 14}`);
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const L = [], eq = v => v === +v.toFixed(2) ? '=' : '≈', pass = v => v < TARGET, dv = m => n > 1 ? `, ÷ ${n} ${eq(m)} ${rt(m)}` : '';
    const E = mode === 'sim' ? '≈' : '=';
    const sumTxt = x => x.length === 1 ? r2(x[0]) : x.length <= 4 ? `${x.map(r2).join(' + ')} ${E} ${r2(x.reduce((a, b) => a + b, 0))}` : `sum of ${x.length} days ${E} ${r2(x.reduce((a, b) => a + b, 0))}`;
    if (mode === 'sim' && sdays.length) {
      const d = sdays[sdays.length - 1];
      L.push([`Day ${sdays.length} (seed ${d.seed}): ${d.N} ${CS().who}`, C.violet]);
      if (d.N) L.push(`base roster: first one joins at minute ${r2(d.arr[0])}, help at ${r2(d.firstStart)}`, `wait = ${r2(d.firstStart)} − ${r2(d.arr[0])} ≈ ${r2(d.firstStart - d.arr[0])}`,
        `base mean ≈ ${r2(d.baseTot)} ÷ ${d.N} ≈ ${rt(d.base)}`, `extra mean ≈ ${r2(d.extraTot)} ÷ ${d.N} ≈ ${rt(d.extra)}`, ['Numbers are rounded: ≈ means about equal.', C.muted]);
      L.push(' ');
    }
    if (!n) L.push(['No test days yet.', C.muted]);
    else {
      L.push([`Base: ${sumTxt(R.map(r => r.base))}${dv(bm)}`, BASE], [`  ${rt(bm)} < 5? ${pass(bm) ? 'yes: meets the target' : 'no: misses the target'}`, pass(bm) ? C.green : TGT],
        [`Extra: ${sumTxt(R.map(r => r.extra))}${dv(em)}`, EXTRA], [`  ${rt(em)} < 5? ${pass(em) ? 'yes: meets the target' : 'no: misses the target'}`, pass(em) ? C.green : TGT]);
      if (n <= 4) L.push([`Saved: ${R.map(r => `${r2(r.base)} − ${r2(r.extra)} ${E} ${r2(r.base - r.extra)}`).join(', ')}`, SAVE]);
      L.push([`Average saving: ${sumTxt(sv)}${dv(avg(sv))}`, SAVE]);
      if (sr) L.push(`95% range: ${r2(sr.m)} ± ${sr.t} × ${r4(sr.se)}`, [`≈ ${r2(sr.lo)} to ${r2(sr.hi)} minutes saved ${sr.lo > 0 ? '✓ above zero' : sr.hi < 0 ? '✗ below zero' : '✗ includes zero'}`, sr.lo > 0 ? SAVE : C.amber]);
      else L.push(['A 95% range needs at least 2 days.', C.muted]);
    }
    L.push(' ', `Extra clerk: 1 clerk × 1 hour = 1 clerk-hour`, [`1 × ${CS().coins} coins = ${CS().coins} coins per busy hour`, EXTRA]);
    if (mode === 'video' && cs === 'campus') L.push('\u00a0', ['From the video:', C.muted],
      ['Model check, busiest hour: 7 − 6.8 = 0.2 min.', C.muted],
      ['Busier hour: 12 + 3 = 15 students, extra mean 5.2.', C.muted],
      ['5.2 − 5 = 0.2 above the target: misses.', C.muted],
      ['Trial 2 weeks; review if the real mean is 5 or more.', C.muted]);
    fbox(box, L);
    note.textContent = mode === 'video'
      ? 'Tap a day in the picture, then change its waits. Each day is one row: subtract within the row first.'
      : `Practice model (simplified, so single days differ from the video): ${arrivals} ${CS().who} at random times in the busy hour, about ${CS().service} minutes of help each. At the start one person is already being helped. The extra clerk works only the paid busy hour, so it takes only someone it can finish by the end of that hour.`;

    // ---------- controls ----------
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === mode ? 'go' : 'ghost'); });
    videoCtl.style.display = mode === 'video' ? '' : 'none';
    simCtl.style.display = mode === 'sim' ? '' : 'none';
    dayRow.replaceChildren(...vdays.map((_, i) => { const b = btn(`Day ${i + 1}`, () => { sel = i; draw(); }); b.className = 'sim-btn ' + (i === sel ? 'go' : 'ghost'); return b; }));
    dayRow.style.display = vdays.length > 1 ? '' : 'none';
    if (vdays[sel]) dayLabel.textContent = `Day ${sel + 1}: base ${vdays[sel][0]} min, extra ${vdays[sel][1]} min`;
    arrLabel.textContent = `Arrivals in the busy hour: ${arrivals}`;
    counter.textContent = `${sdays.length} day${sdays.length === 1 ? '' : 's'}`;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
    if (mode === 'sim' && !playing && sdays.length + 10 <= MAXDAYS) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: with ${arrivals} arrivals, will the extra roster meet the target over 10 more days?`),
        btn('Yes, below 5', () => guess(true)), btn('No, 5 or more', () => guess(false)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ mode, cs, n, N: arrivals, base: bm, extra: em, sv: sr });
  }

  // ---------- actions ----------
  function setCase(k) { stop(); cs = k; vdays = CS().days.map(r => r.slice()); sel = 0; arrivals = CS().arrivals; rebuild(); msg = ''; draw(); }
  function setMode(m) { stop(); mode = m; msg = ''; draw(); }
  function edit(j, d) { const r = vdays[sel]; if (!r) return; r[j] = Math.max(0, Math.min(20, r[j] + d)); msg = ''; draw(); }
  function setArr(v) { v = Math.max(1, Math.min(36, v)); if (v === arrivals) return; arrivals = v; rebuild(); msg = ''; draw(); }
  function addDays(m, keepMsg) {
    for (let i = 0; i < m && seeds.length < MAXDAYS; i++) { const sd = baseSeed + seeds.length; seeds.push(sd); sdays.push(simDay(sd)); }
    if (seeds.length >= MAXDAYS) stop();
    if (!keepMsg) msg = '';
    draw();
  }
  function guess(yes) {
    const start = sdays.length; addDays(10, true);
    const e = avg(sdays.slice(start).map(d => d.extra)), meets = e < TARGET;
    msgOk = meets === yes;
    msg = `${msgOk ? 'Right!' : 'Not this time.'} Over those 10 days the extra roster averaged ${rt(e)} minutes: ${meets ? 'below 5, it meets the target' : '5 or more, it misses the target'}.`;
    draw();
  }
  function newSeeds() { stop(); baseSeed = rnd(1000, 99999); seeds = []; sdays = []; msg = ''; draw(); }
  function stop() { playing = false; if (timer) { clearInterval(timer); timer = null; } }
  function togglePlay() {
    if (playing) { stop(); draw(); return; }
    if (seeds.length >= MAXDAYS) return;
    playing = true; msg = '';
    timer = setInterval(() => { if (seeds.length >= MAXDAYS) { stop(); draw(); return; } addDays(1); }, 1600 / speed);
    draw();
  }

  setCase('campus');
  return () => stop();
}
