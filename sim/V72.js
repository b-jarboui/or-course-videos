export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;

  // Video numbers: one clerk run means 6, 7, 8; two clerks 4, 4, 4 (same days, matched).
  // Practice desk: about 6 arrivals per hour (Poisson 6), mean service 5.6 minutes, open day and night.
  // Plain plans: one clerk, or two clerks serving from the start. Only the service time is tuned (one clerk about 7).
  const VIDEO_ONE = [6, 7, 8], VIDEO_TWO = [4, 4, 4];
  const RATE = 6, SERVICE = 5.6, MAXPAIRS = 40;
  const T95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131,
    2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042,
    2.040, 2.037, 2.035, 2.032, 2.030, 2.028, 2.026, 2.024, 2.023, 2.021];
  const SANS = 'Segoe UI, Arial, sans-serif', MONO = 'Consolas, monospace';
  const ONE = C.pink, TWO = C.cyan, SAVE = C.green;

  let mode = 'video', one = VIDEO_ONE.slice(), two = VIDEO_TWO.slice(), selRun = 0;
  let warm = 2, start = 'carry', seeds = [], baseSeed = 101, pairs = [];
  let playing = false, timer = null, speed = 3, msg = '', msgOk = true, pendingGuess = null;

  // ---------- practice desk ----------
  function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const expo = (r, m) => -m * Math.log(1 - r());
  function runPair(seed) {
    // Separate streams: arrivals, service times, and the queue carried over midnight.
    const ra = mulberry(Math.imul(seed, 2654435761)), rs = mulberry(Math.imul(seed, 1597334677)), END = (warm + 24) * 60;
    const people = [];
    // Queue carried over midnight: one person with the clerk, two already waiting (not counted).
    const rc = mulberry(Math.imul(seed, 668265263));
    const carried = start === 'carry' ? [{ a: -1, s: expo(rc, SERVICE) }, { a: -1, s: expo(rc, SERVICE) }, { a: -1, s: expo(rc, SERVICE) }] : [];
    for (let t = expo(ra, 60 / RATE), g = 0; t < END && g < 5000; t += expo(ra, 60 / RATE), g++) people.push({ a: t, s: expo(rs, SERVICE) });
    const res = {};
    for (const c of [1, 2]) {
      const free = new Array(c).fill(0);
      const all = carried.concat(people), waits = [];
      all.forEach((p, i) => {
        let j = 0, st = Infinity;
        for (let q = 0; q < c; q++) { const t = Math.max(p.a, 0, free[q]); if (t < st) { st = t; j = q; } }
        free[j] = st + p.s;
        if (i >= carried.length) waits.push(st - p.a);
      });
      const hours = warm + 24, sum = new Array(hours).fill(0), cnt = new Array(hours).fill(0);
      let tot = 0, n = 0;
      people.forEach((p, i) => { const hr = Math.floor(p.a / 60); sum[hr] += waits[i]; cnt[hr]++;
        if (p.a >= warm * 60) { tot += waits[i]; n++; } });
      res[c] = { mean: n ? tot / n : 0, n, total: tot, hourly: sum.map((x, i) => cnt[i] ? x / cnt[i] : null), cnt };
    }
    const counts = res[1].cnt.slice(warm);
    const m = counts.reduce((a, b) => a + b, 0) / counts.length;
    const v = counts.reduce((a, b) => a + (b - m) ** 2, 0) / (counts.length - 1);
    return { seed, one: res[1].mean, two: res[2].mean, n: res[1].n, total: res[1].total, h1: res[1].hourly, h2: res[2].hourly, am: m, av: v };
  }
  const rebuild = () => { pairs = seeds.map(runPair); };

  // ---------- statistics ----------
  function stats(x) {
    const n = x.length;
    if (n < 2) return null;
    const mean = x.reduce((a, b) => a + b, 0) / n;
    const d = x.map(v => v - mean), sq = d.map(v => v * v), ss = sq.reduce((a, b) => a + b, 0);
    const sd = Math.sqrt(ss / (n - 1)), se = sd / Math.sqrt(n), t = T95[Math.min(n - 1, T95.length - 1)], m = t * se;
    return { n, mean, d, sq, ss, sd, se, t, m, lo: mean - m, hi: mean + m };
  }
  const r2 = v => fmt(+v.toFixed(2)), r3 = v => String(+v.toFixed(3)), r4 = v => String(+v.toFixed(4));
  const cur = () => mode === 'video' ? { one, two } : { one: pairs.map(p => p.one), two: pairs.map(p => p.two) };

  // ---------- UI ----------
  const svg = s('svg', { viewBox: '0 0 700 400', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const modeBtns = [['video', 'Video\'s three runs'], ['sim', 'Simulate the desk']].map(([k, l]) => { const b = btn(l, () => setMode(k)); b.dataset.k = k; return b; });
  const runRow = h('div', { class: 'sim-row' }), runLabel = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const videoCtl = h('div', {}, runRow, h('div', { class: 'sim-row' }, runLabel),
    h('div', { class: 'sim-row' }, btn('One clerk −1', () => edit(one, -1)), btn('One clerk +1', () => edit(one, 1)),
      btn('Two clerks −1', () => edit(two, -1)), btn('Two clerks +1', () => edit(two, 1))),
    h('div', { class: 'sim-row' }, btn('Video numbers', () => { one = VIDEO_ONE.slice(); two = VIDEO_TWO.slice(); msg = ''; draw(); })));
  const warmLabel = h('span', { class: 'sim-pill', style: { color: C.violet, borderColor: C.violet } });
  const startBtn = btn('', () => { start = start === 'carry' ? 'empty' : 'carry'; rebuild(); msg = ''; draw(); });
  const playBtn = btn('▶ Play', togglePlay);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 8, step: 1, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (playing) { stop(); togglePlay(); } } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const simCtl = h('div', {},
    h('div', { class: 'sim-row' }, warmLabel, btn('Warm-up −1 h', () => setWarm(warm - 1)), btn('Warm-up +1 h', () => setWarm(warm + 1))),
    h('div', { class: 'sim-row' }, startBtn),
    h('div', { class: 'sim-row' }, counter, btn('Step: run one more pair', () => { stop(); addPairs(1); }, 'go'), playBtn),
    h('div', { class: 'sim-row' }, h('span', { class: 'sim-note', style: { marginTop: 0 } }, 'Speed'), speedIn),
    guessRow, guessFb,
    h('div', { class: 'sim-row' }, btn('Clear runs', () => { stop(); seeds = []; pairs = []; msg = ''; draw(); }), btn('New seeds', newSeeds)));

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: does a second clerk reduce waits?'),
    h('p', { class: 'sub' }, 'Keep one mean wait per run. Both plans face the same arrivals in each pair. Then put a 95% range around the average.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...modeBtns),
        svg, videoCtl, simCtl),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Video\'s runs: make the three one-clerk means all the same. What happens to the range?',
      check: st => st.mode === 'video' && st.s1 && st.s1.sd === 0,
      why: 'With no spread between runs, the standard deviation is 0, so the range shrinks to a single point.' },
    { text: 'Video\'s runs: change the two-clerk means so the saving range dips below zero.',
      check: st => st.mode === 'video' && st.sv && st.sv.lo < 0 && st.twoChanged,
      why: 'The range is no longer fully above zero, so we cannot be sure the second clerk reduces waits.' },
    { text: 'Simulate: set the warm-up to 0 hours with an empty start, then run one pair. Look at the first hours.',
      check: st => st.mode === 'sim' && st.warm === 0 && st.start === 'empty' && st.n >= 1,
      why: 'Starting empty can make early waits too short. A warm-up helps reduce this effect.' },
    { text: 'Simulate with a 2-hour warm-up and the queue carried over: run at least 10 pairs.',
      check: st => st.mode === 'sim' && st.warm === 2 && st.start === 'carry' && st.n >= 10,
      why: 'More runs usually make the standard error smaller and the range narrower. Matched pairs measure the saving fairly.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.12 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 600,
    'text-anchor': o.a || 'middle', 'font-family': o.f || SANS }, txt);

  function draw() {
    const { one: o1, two: o2 } = cur(), sv = o1.map((v, i) => v - o2[i]);
    const s1 = stats(o1), ss = stats(sv), n = o1.length, k = [];
    const X0 = NARROW ? 40 : 52, X1 = VW - 14;

    // 1) Dots: one mean per run, matched pairs joined by a line
    const DY0 = 30, DY1 = 190;
    const top = Math.max(10, Math.ceil(Math.max(0, ...o1, ...o2) + 1));
    const Y = v => DY1 - (v / top) * (DY1 - DY0);
    k.push(T(X0 - 6, 18, 'Mean wait per run (minutes)', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    k.push(s('line', { x1: X0, x2: X1, y1: DY1, y2: DY1, stroke: C.line, 'stroke-width': 2 }), s('line', { x1: X0, x2: X0, y1: DY0, y2: DY1, stroke: C.line, 'stroke-width': 2 }));
    const yt = top > 20 ? 5 : 2;
    for (let v = 0; v <= top; v += yt) k.push(T(X0 - 8, Y(v) + 5, String(v), { a: 'end', fill: C.muted, size: 13, f: MONO }),
      s('line', { x1: X0, x2: X1, y1: Y(v), y2: Y(v), stroke: C.line, 'stroke-opacity': .4 }));
    const slots = Math.max(n, 3), XR = i => X0 + (i + 0.5) * (X1 - X0) / slots, big = n <= 12;
    for (let i = 0; i < n; i++) {
      const x = XR(i), sel = mode === 'video' && i === selRun;
      if (sel) k.push(s('rect', { x: x - 22, y: DY0 - 8, width: 44, height: DY1 - DY0 + 8, rx: 8, fill: C.amber, 'fill-opacity': .1, stroke: C.amber, 'stroke-opacity': .5 }));
      k.push(s('line', { x1: x, x2: x, y1: Y(o1[i]), y2: Y(o2[i]), stroke: SAVE, 'stroke-width': big ? 3 : 2, 'stroke-opacity': .7 }),
        s('circle', { cx: x, cy: Y(o1[i]), r: big ? 9 : 5, fill: ONE }), s('circle', { cx: x, cy: Y(o2[i]), r: big ? 9 : 5, fill: TWO }));
      if (big) k.push(T(x, DY1 + 20, `${mode === 'video' ? 'run ' : ''}${i + 1}`, { fill: sel ? C.amber : C.muted, size: 13, f: MONO }));
      if (big && n <= 6 && Math.abs(Y(o1[i]) - Y(o2[i])) >= 20) k.push(T(x + 14, Y(o1[i]) + 5, r2(o1[i]), { a: 'start', fill: ONE, size: 14, f: MONO, w: 700 }), T(x + 14, Y(o2[i]) + 5, r2(o2[i]), { a: 'start', fill: TWO, size: 14, f: MONO, w: 700 }));
      if (mode === 'video') { const g = s('rect', { x: x - 24, y: DY0 - 10, width: 48, height: DY1 - DY0 + 30, fill: C.bg, 'fill-opacity': .01, style: 'cursor:pointer' });
        g.addEventListener('click', () => { selRun = i; draw(); }); k.push(g); }
    }
    if (!n) k.push(T((X0 + X1) / 2, (DY0 + DY1) / 2, 'No runs yet: press "Step: run one more pair"', { fill: C.muted, size: 15 }));
    if (s1) k.push(s('line', { x1: X0, x2: X1, y1: Y(s1.mean), y2: Y(s1.mean), stroke: ONE, 'stroke-width': 1.5, 'stroke-dasharray': '6 6' }));
    const LGY = DY1 + 42;
    k.push(s('circle', { cx: X0 + 6, cy: LGY - 5, r: 7, fill: ONE }), T(X0 + 20, LGY, 'one clerk', { a: 'start', fill: ONE, size: 14 }),
      s('circle', { cx: X0 + 126, cy: LGY - 5, r: 7, fill: TWO }), T(X0 + 140, LGY, 'two clerks', { a: 'start', fill: TWO, size: 14 }),
      s('line', { x1: X0 + 246, x2: X0 + 246, y1: LGY - 13, y2: LGY + 3, stroke: SAVE, 'stroke-width': 3 }), T(X0 + 256, LGY, 'saving', { a: 'start', fill: SAVE, size: 14 }));

    // 2) The two 95% ranges on one number line
    const IY = LGY + 34;
    k.push(T(X0 - 6, IY, '95% ranges (minutes)', { a: 'start', fill: C.muted, size: 14, f: MONO }));
    const rows = [['one clerk avg', s1, ONE], ['saving', ss, SAVE]];
    let lo = 0, hi = 10;
    rows.forEach(([, st]) => { if (st) { lo = Math.min(lo, st.lo); hi = Math.max(hi, st.hi); } });
    lo = Math.floor(lo); hi = Math.ceil(hi);
    const LX0 = X0 + (NARROW ? 70 : 110), NX = v => LX0 + (v - lo) / (hi - lo) * (X1 - LX0);
    rows.forEach(([lab, st, col], r) => {
      const y = IY + 30 + r * 40;
      k.push(T(LX0 - 10, y + 5, lab, { a: 'end', fill: col, size: NARROW ? 12 : 14, w: 700 }));
      if (!st) { k.push(T(LX0 + 6, y + 5, 'needs 2 runs', { a: 'start', fill: C.muted, size: 14 })); return; }
      const xa = NX(st.lo), xb = NX(st.hi);
      k.push(s('line', { x1: xa, x2: xb, y1: y, y2: y, stroke: col, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-opacity': .6 }),
        s('line', { x1: xa, x2: xa, y1: y - 10, y2: y + 10, stroke: col, 'stroke-width': 3 }), s('line', { x1: xb, x2: xb, y1: y - 10, y2: y + 10, stroke: col, 'stroke-width': 3 }),
        s('circle', { cx: NX(st.mean), cy: y, r: 7, fill: col }));
    });
    const AY = IY + 30 + 2 * 40 - 8;
    k.push(s('line', { x1: LX0, x2: X1, y1: AY, y2: AY, stroke: C.muted, 'stroke-width': 1.5 }));
    const st = [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(n => (hi - lo) / n <= (NARROW ? 5 : 8)) || 2000; // fewer ticks on a phone
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) k.push(T(NX(v), AY + 18, String(v), { fill: v === 0 ? C.ink : C.muted, size: 13, f: MONO }));
    if (lo <= 0) k.push(s('line', { x1: NX(0), x2: NX(0), y1: IY + 12, y2: AY, stroke: C.ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }));
    let VH = AY + 34;

    // 3) Waits by arrival hour for the last simulated pair
    if (mode === 'sim' && pairs.length) {
      const p = pairs[pairs.length - 1], HY0 = VH + 22, HY1 = HY0 + 140, H = p.h1.length;
      const hmax = Math.max(4, Math.ceil(Math.max(...p.h1.filter(v => v != null), 0)));
      const HX = i => X0 + i * (X1 - X0) / H, bw = (X1 - X0) / H, HYv = v => HY1 - (v / hmax) * (HY1 - HY0 - 10);
      k.push(T(X0 - 6, HY0 - 4, `Last pair: mean wait by arrival hour`, { a: 'start', fill: C.muted, size: 14, f: MONO }));
      if (warm > 0) k.push(s('rect', { x: HX(0), y: HY0 + 4, width: HX(warm) - HX(0), height: HY1 - HY0 - 4, fill: C.muted, 'fill-opacity': .14 }),
        T((HX(0) + HX(warm)) / 2, HY0 + 24, 'warm-up', { fill: C.muted, size: 13, w: 700 }));
      p.h1.forEach((v, i) => { if (v != null) k.push(s('rect', { x: HX(i) + bw * .1, y: HYv(v), width: bw * .8, height: HY1 - HYv(v), fill: ONE, 'fill-opacity': i < warm ? .35 : .85 })); });
      p.h2.forEach((v, i) => { if (v != null) k.push(s('rect', { x: HX(i) + bw * .3, y: HYv(v), width: bw * .4, height: HY1 - HYv(v), fill: TWO, 'fill-opacity': i < warm ? .4 : .95 })); });
      k.push(s('line', { x1: X0, x2: X1, y1: HY1, y2: HY1, stroke: C.muted, 'stroke-width': 1.5 }));
      for (let i = 0; i <= H; i += (NARROW ? 6 : 4)) k.push(T(HX(i), HY1 + 18, `${i}h`, { fill: C.muted, size: 12, f: MONO }));
      k.push(T(X0 - 8, HYv(hmax) + 5, String(hmax), { a: 'end', fill: C.muted, size: 12, f: MONO }), T(X0 - 8, HY1 + 4, '0', { a: 'end', fill: C.muted, size: 12, f: MONO }));
      VH = HY1 + 32;
    }
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const L = [], list = x => x.length <= 6 ? x.map(r2).join(', ') : x.slice(0, 5).map(r2).join(', ') + `, … (${x.length})`;
    const plus = x => x.map(r2).join(' + '), eq = v => v === +v.toFixed(2) ? '=' : '≈', q3 = v => v === +v.toFixed(3) ? '=' : '≈', q4 = v => v === +v.toFixed(4) ? '=' : '≈';
    if (!s1) L.push([n ? 'One run so far. A range needs at least 2 runs.' : 'No runs yet.', C.muted]);
    else {
      const sum = o1.reduce((a, b) => a + b, 0);
      L.push([`One clerk, run means: ${list(o1)}`, ONE],
        n <= 4 ? `average = (${plus(o1)}) ÷ ${n} = ${r2(sum)} ÷ ${n} ${eq(s1.mean)} ${r2(s1.mean)}` : `average = ${r2(sum)} ÷ ${n} ${eq(s1.mean)} ${r2(s1.mean)}`);
      if (n <= 4) L.push(`differences: ${s1.d.map(r2).join(', ')}`, `squared: ${s1.sq.map(r2).join(', ')}, total ${r2(s1.ss)}`);
      else L.push(`squared differences add to ${r2(s1.ss)}`);
      L.push(`${r2(s1.ss)} ÷ (${n} − 1) ${q3(s1.ss / (n - 1))} ${r3(s1.ss / (n - 1))}`,
        `standard deviation = √${r3(s1.ss / (n - 1))} ${q3(s1.sd)} ${r3(s1.sd)}`,
        `standard error = ${r3(s1.sd)} ÷ √${n} ${q4(s1.se)} ${r4(s1.se)}`,
        `margin = ${s1.t} × ${r4(s1.se)} ${q3(s1.m)} ${r3(s1.m)}  (t, ${n - 1} degrees of freedom)`,
        [`range: ${r2(s1.mean)} ± ${r3(s1.m)} ≈ ${r2(s1.lo)} to ${r2(s1.hi)}`, ONE], ' ',
        [`Savings (one − two): ${list(sv)}`, SAVE],
        `average saving ${eq(ss.mean)} ${r2(ss.mean)}, margin = ${ss.t} × ${r4(ss.se)} ${q3(ss.m)} ${r3(ss.m)}`,
        [`range ≈ ${r2(ss.lo)} to ${r2(ss.hi)}  ${ss.lo > 0 ? '✓ all above zero' : ss.hi < 0 ? '✗ all below zero' : '✗ includes zero'}`, ss.lo > 0 ? SAVE : C.amber],
        ['Under the calculation\u2019s assumptions, about 95% of ranges made this way cover the true simulated average.', C.muted]);
    }
    if (mode === 'sim' && pairs.length) {
      const p = pairs[pairs.length - 1];
      L.push(' ', [`Last pair (seed ${p.seed}): ${p.n} people after warm-up`, C.violet],
        `one clerk: ${r2(p.total)} ÷ ${p.n} = ${r2(p.one)} min`,
        `arrivals per hour: mean ${r2(p.am)}, variance ${r2(p.av)}`, ['(Poisson 6: mean 6 and variance 6)', C.muted]);
    }
    if (mode === 'video') L.push('\u00a0', ['Warm-up check in the video: first two hours 2 min (empty start) vs 6 min (longer run), 6 − 2 = 4 min lower, so leave out the first 2 hours.', C.muted], ['From the video: run 1 had 864 minutes of waiting for 144 people, 864 ÷ 144 = 6.', C.muted],
      ['Logs: mean 6 arrivals per hour, variance 5.8 (Poisson 6: both 6).', C.muted]);
    fbox(box, L);
    note.textContent = mode === 'video'
      ? 'Tap a run in the picture, then change its means. The ranges update at once.'
      : `Practice desk (simplified, so single runs differ from the video): about ${RATE} arrivals per hour, ${SERVICE} minutes of service on average. Both clerks serve from the start, so two clerks wait much less here than in the video. Only people who arrive after the warm-up count.`;

    // ---------- controls ----------
    modeBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === mode ? 'go' : 'ghost'); });
    videoCtl.style.display = mode === 'video' ? '' : 'none';
    simCtl.style.display = mode === 'sim' ? '' : 'none';
    runRow.replaceChildren(...[0, 1, 2].map(i => { const b = btn(`Run ${i + 1}`, () => { selRun = i; draw(); }); b.className = 'sim-btn ' + (i === selRun ? 'go' : 'ghost'); return b; }));
    runLabel.textContent = `Run ${selRun + 1}: one clerk ${one[selRun]} min, two clerks ${two[selRun]} min`;
    warmLabel.textContent = `Warm-up: ${warm} hour${warm === 1 ? '' : 's'}`;
    startBtn.textContent = start === 'carry' ? 'Start: queue carried over midnight' : 'Start: empty desk';
    counter.textContent = `${pairs.length} pair${pairs.length === 1 ? '' : 's'}`;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
    if (mode === 'sim' && !playing && pairs.length >= 3 && pairs.length + 5 <= MAXPAIRS && !pendingGuess) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: after 5 more pairs, the one-clerk range will be…'),
        btn('Narrower', () => guess('narrower')), btn('Wider', () => guess('wider')));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ mode, s1, sv: ss, twoChanged: two.some((v, i) => v !== VIDEO_TWO[i]), warm, start, n: mode === 'sim' ? pairs.length : n });
  }

  // ---------- actions ----------
  function setMode(m) { stop(); mode = m; msg = ''; draw(); }
  function edit(arr, d) { arr[selRun] = Math.max(0, Math.min(20, arr[selRun] + d)); msg = ''; draw(); }
  function setWarm(w) { w = Math.max(0, Math.min(4, w)); if (w === warm) return; warm = w; rebuild(); msg = ''; draw(); }
  function addPairs(m) {
    for (let i = 0; i < m && seeds.length < MAXPAIRS; i++) { const sd = baseSeed + seeds.length; seeds.push(sd); pairs.push(runPair(sd)); }
    if (seeds.length >= MAXPAIRS) stop();
    if (!pendingGuess) msg = '';
    draw();
  }
  function guess(g) {
    const before = stats(pairs.map(p => p.one));
    if (!before || mode !== 'sim' || pairs.length + 5 > MAXPAIRS) return;
    pendingGuess = g; addPairs(5); pendingGuess = null;
    const after = stats(pairs.map(p => p.one));
    const w0 = 2 * before.m, w1 = 2 * after.m, res = w1 < w0 ? 'narrower' : 'wider';
    msgOk = res === g;
    msg = `${res === 'narrower' ? 'Narrower' : 'Wider'}: width ${r2(w0)} → ${r2(w1)} minutes. ` +
      (res === 'narrower' ? 'More runs usually shrink the standard error and the t value.' : 'This time the new runs were spread out. Run more: the range usually shrinks.');
    draw();
  }
  function newSeeds() { stop(); baseSeed = rnd(200, 99999); seeds = []; pairs = []; msg = ''; draw(); }
  function stop() { playing = false; if (timer) { clearInterval(timer); timer = null; } }
  function togglePlay() {
    if (playing) { stop(); draw(); return; }
    if (seeds.length >= MAXPAIRS) return;
    playing = true; msg = '';
    timer = setInterval(() => { if (seeds.length >= MAXPAIRS) { stop(); draw(); return; } addPairs(1); }, 1600 / speed);
    draw();
  }

  draw();
  return () => stop();
}
