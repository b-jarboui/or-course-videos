// V47 Try it: forecast next week's workload.
// Three forecasts for the next week: copy the latest count (naive), the three-week moving average,
// and exponential smoothing with a weight. The learner edits the counts, the earlier forecast and the weight,
// then reveals new weeks one at a time (Step / Play) and compares how far each forecast missed.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const COPY = C.amber, AVG = C.violet, SMO = C.green, BAR = C.cyan;
  const MAXR = 8;

  const CASES = {
    repair: { key: 'repair', label: 'Repair counter (video)', unit: 'jobs', base: [8, 12, 10, 14], f0: 10, wi: 50 },
    library: { key: 'library', label: 'Library (video)', unit: 'boxes', base: [6, 6, 6], f0: 6, wi: 50 },
  };
  const r2 = x => Math.round(x * 100) / 100;
  const f2 = x => fmt(r2(x));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  let P, base, f0, wi, fut, r, sel, msg = '', msgOk = true, timer = null, speed = 3;
  function makeFuture() {
    const out = []; let v = base[base.length - 1];
    for (let i = 0; i < MAXR; i++) {
      v = P.key === 'library' ? rnd(4, 9) : clamp(v + rnd(-4, 4), 4, 24);
      out.push(v);
    }
    return out;
  }
  function load(key) {
    P = CASES[key]; base = P.base.slice(); f0 = P.f0; wi = P.wi; r = 0; sel = base.length - 1; msg = '';
    fut = makeFuture();
  }
  load('repair');

  // ---------- the three methods ----------
  function compute() {
    const w = wi / 100, n0 = base.length;
    const known = base.concat(fut.slice(0, r)), n = known.length;
    // smoothing chain: f0 is the earlier forecast for week n0
    const sm = [f0]; // sm[k] = smoothing forecast for week n0 + k
    for (let i = n0 - 1; i < n; i++) { const prev = sm[sm.length - 1]; sm.push(prev + w * (known[i] - prev)); }
    const ma = m => (m >= 3 ? (known[m - 1] + known[m - 2] + known[m - 3]) / 3 : null); // average of weeks m-2..m
    const past = [];
    let tot = { copy: 0, avg: 0, smo: 0 };
    for (let k = 0; k < r; k++) {
      const m = n0 + k; // weeks known before this target
      const fc = { copy: known[m - 1], avg: ma(m), smo: sm[k + 1] }, act = fut[k];
      const miss = { copy: Math.abs(act - fc.copy), avg: fc.avg == null ? 0 : Math.abs(act - fc.avg), smo: Math.abs(act - fc.smo) };
      tot = { copy: tot.copy + miss.copy, avg: tot.avg + miss.avg, smo: tot.smo + miss.smo };
      past.push({ week: m + 1, fc, act, miss, tot: { ...tot } });
    }
    const next = { copy: known[n - 1], avg: ma(n), smo: sm[sm.length - 1], prevS: sm[sm.length - 2], last: known[n - 1] };
    return { w, known, n, n0, next, past, tot };
  }

  // ---------- UI ----------
  const svg = s('svg', { viewBox: '0 0 700 520', role: 'img', 'aria-label': 'Weekly counts and three forecasts' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => { stop(); load(k); draw(); }); b.dataset.k = k; return b; });
  const selLabel = h('span', { class: 'sim-pill', style: { color: BAR, borderColor: BAR } });
  const fLabel = h('span', { class: 'sim-pill', style: { color: SMO, borderColor: SMO } });
  const wLabel = h('span', { style: { fontWeight: 650, color: SMO, flex: '1 1 9rem' } });
  const wSlider = h('input', {
    type: 'range', min: 5, max: 100, step: 5, value: wi, 'aria-label': 'Smoothing weight',
    style: { flex: '1 1 10rem', minWidth: '0', accentColor: SMO, height: '2rem', cursor: 'pointer' },
    oninput: e => { stop(); wi = +e.target.value; r = 0; msg = ''; draw(); },
  });
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const stepBtn = btn('Step: reveal next week ›', () => { stop(); reveal(); }, 'go');
  const playBtn = btn('▶ Play', () => { if (timer) { stop(); draw(); } else play(); });
  const spLabel = h('span', { style: { color: C.muted, fontWeight: 650 } }, 'Speed');
  const spSlider = h('input', {
    type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Play speed',
    style: { flex: '1 1 7rem', minWidth: '0', accentColor: C.amber, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } },
  });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: forecast next week'),
    h('p', { class: 'sub' }, 'Blue bars are counts we know. Tap a bar and change it. Then reveal the next weeks one at a time and see which forecast lands closest.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        h('div', { class: 'sim-row' }, pill('copy (naïve)', COPY), pill('3-week average', AVG), pill('smoothing', SMO)),
        h('div', { class: 'sim-row' }, selLabel, btn('−1', () => bumpWeek(-1)), btn('+1', () => bumpWeek(1)),
          btn('Other week ›', () => { sel = (sel + 1) % base.length; draw(); })),
        h('div', { class: 'sim-row' }, fLabel, btn('−1', () => bumpF(-1)), btn('+1', () => bumpF(1))),
        h('div', { class: 'sim-row' }, wLabel, wSlider),
        h('div', { class: 'sim-row' }, counter),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset (hide new weeks)', () => { stop(); r = 0; msg = ''; draw(); })),
        h('div', { class: 'sim-row' }, spLabel, spSlider),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, btn('New data', newData), btn('Start again', () => { stop(); load(P.key); draw(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const isVideo = st => st.key === 'repair' && st.base === '8,12,10,14' && st.f0 === 10;
  const chal = challenges(ch, [
    { text: 'Repair counter: set the weight to 0.25. Smoothing should now plan for 11 jobs in week five.',
      check: st => isVideo(st) && st.r === 0 && st.wi === 25,
      why: 'The gap is 14 − 10 = 4. One quarter of 4 is 1, and 10 + 1 = 11 jobs.' },
    { text: 'Repair counter: change one week so that copying and the 3-week average give the same forecast.',
      check: st => st.key === 'repair' && st.r === 0 && st.same,
      why: 'Now the latest count equals the average of the last three weeks, so both methods agree.' },
    { text: 'Set the weight to 1. Which method does smoothing now match?',
      check: st => st.wi === 100,
      why: 'With weight 1 we move the whole gap, so we land on the latest count: smoothing copies it, like the naïve forecast.' },
    { text: 'Reveal all 8 new weeks with Step or Play, then read the total misses.',
      check: st => st.r === MAXR,
      why: 'The smallest total miss shows which method did best on these weeks. Methods can also tie. Press New data and compare again.' },
  ]);

  // ---------- actions ----------
  function bumpWeek(d) { stop(); base[sel] = clamp(base[sel] + d, 0, 30); r = 0; msg = ''; draw(); }
  function bumpF(d) { stop(); f0 = clamp(f0 + d, 0, 30); r = 0; msg = ''; draw(); }
  function newData() {
    stop();
    if (P.key === 'library') { const v = rnd(4, 9); base = [v, rnd(4, 9), rnd(4, 9)]; f0 = rnd(4, 9); }
    else { base = [rnd(6, 16), rnd(6, 16), rnd(6, 16), rnd(6, 16)]; f0 = rnd(6, 16); }
    fut = makeFuture(); r = 0; msg = ''; draw();
  }
  function reveal() { if (r < MAXR) { r++; msg = ''; draw(); } }
  function play() {
    if (r >= MAXR) r = 0;
    msg = '';
    timer = setInterval(() => { if (r < MAXR) r++; if (r >= MAXR) stop(); draw(); }, [1600, 1200, 850, 550, 300][speed - 1]);
    draw();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '▶ Play'; }
  function guess(key) {
    stop();
    const c = compute(), fc = c.next;
    if (r >= MAXR) return;
    const act = fut[r];
    const miss = { copy: Math.abs(act - fc.copy), avg: fc.avg == null ? Infinity : Math.abs(act - fc.avg), smo: Math.abs(act - fc.smo) };
    const best = Math.min(miss.copy, miss.avg, miss.smo);
    const name = { copy: 'Copy', avg: 'The average', smo: 'Smoothing' };
    r++;
    if (Math.abs(miss[key] - best) < 1e-9) { msg = `Yes! Week ${c.n + 1} had ${act} ${P.unit}. ${name[key]} missed by only ${f2(miss[key])}.`; msgOk = true; }
    else {
      const win = Object.keys(miss).filter(k => Math.abs(miss[k] - best) < 1e-9).map(k => name[k].toLowerCase()).join(' and ');
      msg = `Not this time. Week ${c.n + 1} had ${act} ${P.unit}: ${win} came closest (miss ${f2(best)}). One week can surprise any method.`; msgOk = false;
    }
    draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1, UP = NARROW ? 0 : 3;   // laptop: the 700-wide picture is drawn smaller, so small labels grow
  const L0 = NARROW ? 34 : 44, R0 = VW - 10;
  const TOP = 40, BOT = NARROW ? 300 : 290, C2T = BOT + 70 + UP * 3, C2B = C2T + (NARROW ? 120 : 110), VH = C2B + 40;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO,
  }, str);

  // ---------- draw ----------
  function draw() {
    const c = compute(), { known, n, n0, next } = c, w = c.w, U = P.unit;
    const slots = n0 + MAXR + 1, SW = (R0 - L0) / slots;
    const X = i => L0 + SW * i + SW / 2; // centre of week i+1
    const vals = known.concat([next.copy, next.smo, next.avg == null ? 0 : next.avg, f0]);
    const YM = Math.max(16, Math.ceil(Math.max(...vals, ...fut.slice(0, r)) / 4) * 4 + 4);
    const Y = v => BOT - (v / YM) * (BOT - TOP);
    const k = [];

    // axis and grid
    for (let v = 0; v <= YM; v += YM > 24 ? 8 : 4) {
      k.push(s('line', { x1: L0, x2: R0, y1: Y(v), y2: Y(v), stroke: C.line }), T(L0 - 6, Y(v) + 4, v, { fill: C.muted, size: 12 + UP, anchor: 'end' }));
    }
    k.push(T(L0 - 6, 22, U, { fill: C.muted, size: 12 + UP, anchor: 'start', font: SANS }));

    // bars of known weeks
    const bw = Math.min(40, SW * 0.62);
    known.forEach((v, i) => {
      const isNew = i >= n0, g = s('g', { style: i < n0 ? 'cursor:pointer' : '' });
      if (i === sel && i < n0) g.append(s('rect', { x: X(i) - bw / 2 - 5, y: TOP - 4, width: bw + 10, height: BOT - TOP + 8, rx: 8, fill: C.pink, 'fill-opacity': .14 }));
      g.append(s('rect', { x: X(i) - SW / 2, y: TOP, width: SW, height: BOT - TOP, fill: C.bg, 'fill-opacity': .01 }),
        s('rect', { x: X(i) - bw / 2, y: Y(v), width: bw, height: Math.max(0, BOT - Y(v)), rx: 4, fill: BAR, 'fill-opacity': isNew ? .55 : .9 }),
        T(X(i), Y(v) - 6, v, { fill: C.ink, size: 14, weight: 700 }));
      if (i < n0) g.addEventListener('click', () => { stop(); sel = i; draw(); });
      k.push(g);
    });
    // past forecasts for revealed weeks: small marks
    c.past.forEach((p, j) => {
      const x = X(n0 + j);
      [['copy', COPY, -1], ['avg', AVG, 0], ['smo', SMO, 1]].forEach(([key, col, o]) => {
        if (p.fc[key] == null) return;
        k.push(s('line', { x1: x - bw / 2 - 2, x2: x + bw / 2 + 2, y1: Y(p.fc[key]) + o, y2: Y(p.fc[key]) + o, stroke: col, 'stroke-width': 2.5 }));
      });
    });
    // week labels
    for (let i = 0; i < Math.min(slots, n + 1); i++) {
      k.push(T(X(i), BOT + 18, (NARROW ? '' : 'W') + (i + 1), { fill: i === n ? C.amber : C.muted, size: 12 + UP }));
    }
    k.push(s('line', { x1: L0, x2: R0, y1: BOT, y2: BOT, stroke: C.muted, 'stroke-width': 1.5 }));
    // cutoff line
    const cx = X(n - 1) + SW / 2;
    k.push(s('line', { x1: cx, x2: cx, y1: TOP - 14, y2: BOT + 4, stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
      T(cx, TOP - 18, 'cutoff', { fill: C.ink, size: 12 + UP, font: SANS }));
    // bracket over the last three weeks
    if (next.avg != null) {
      const top = Math.min(...known.slice(n - 3).map(Y)) - 26, a = X(n - 3) - bw / 2, b = X(n - 1) + bw / 2;
      k.push(s('path', { d: `M${a},${top + 8} L${a},${top} L${b},${top} L${b},${top + 8}`, fill: 'none', stroke: AVG, 'stroke-width': 2 }));
    }
    // the forecast slot for next week
    const nx = X(n);
    if (n < slots) {
      const sw3 = Math.min(13, (SW - 6) / 3);
      [['copy', COPY, -1], ['avg', AVG, 0], ['smo', SMO, 1]].forEach(([key, col, o]) => {
        const v = next[key]; if (v == null) return;
        k.push(s('rect', { x: nx + o * sw3 - sw3 / 2, y: Y(v), width: sw3 - 1, height: Math.max(0, BOT - Y(v)), fill: col, 'fill-opacity': .18, stroke: col, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      });
      k.push(T(nx, BOT + 36, '?', { fill: C.amber, size: 15, weight: 700 }));
    }
    // smoothing picture: earlier forecast on the last bar and the move
    const lx = X(n - 1), yp = Y(next.prevS), ya = Y(next.last), yn = Y(next.smo);
    k.push(s('line', { x1: lx - bw / 2 - 4, x2: lx + bw / 2 + 4, y1: yp, y2: yp, stroke: SMO, 'stroke-width': 3, 'stroke-dasharray': '5 3' }));
    if (Math.abs(ya - yp) > 6) {
      k.push(s('line', { x1: lx + bw / 2 + 6, x2: lx + bw / 2 + 6, y1: yp, y2: yn, stroke: SMO, 'stroke-width': 3 }),
        s('circle', { cx: lx + bw / 2 + 6, cy: yn, r: 4, fill: SMO }));
    }

    // ----- second chart: total miss so far -----
    k.push(T(L0 - 6, C2T - 18, 'Total miss so far (how far off, added up)', { fill: C.ink, size: 13 + UP, weight: 700, anchor: 'start', font: SANS }));
    const tm = Math.max(4, ...c.past.map(p => Math.max(p.tot.copy, p.tot.avg, p.tot.smo)));
    const XX = j => L0 + (R0 - L0 - 70) * j / MAXR, YY = v => C2B - v / tm * (C2B - C2T);
    k.push(s('line', { x1: L0, x2: R0 - 70, y1: C2B, y2: C2B, stroke: C.muted }), s('line', { x1: L0, x2: L0, y1: C2T, y2: C2B, stroke: C.muted }),
      T(L0 - 6, C2T + 4, f2(tm), { fill: C.muted, size: 11 + UP, anchor: 'end' }), T(L0 - 6, C2B + 4, 0, { fill: C.muted, size: 11 + UP, anchor: 'end' }));
    for (let j = 0; j <= MAXR; j += 2) k.push(T(XX(j), C2B + 16, j, { fill: C.muted, size: 11 + UP }));
    k.push(T((L0 + R0 - 70) / 2, C2B + 32, 'new weeks revealed', { fill: C.muted, size: 11 + UP, font: SANS }));
    [['copy', COPY], ['avg', AVG], ['smo', SMO]].forEach(([key, col]) => {
      if (!c.past.length) return;
      const pts = [[XX(0), YY(0)], ...c.past.map((p, j) => [XX(j + 1), YY(p.tot[key])])];
      k.push(s('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: col, 'stroke-width': 3 }));
      const [ex, ey] = pts[pts.length - 1];
      k.push(s('circle', { cx: ex, cy: ey, r: 4, fill: col }));
    });
    if (c.past.length) {
      const t = c.tot, list = [['copy', COPY, t.copy], ['avg', AVG, t.avg], ['smo', SMO, t.smo]].sort((a, b) => b[2] - a[2]);
      list.forEach(([, col, v], i) => k.push(T(R0 - 2, C2T + 14 + i * 22 * F, f2(v), { fill: col, size: 14, weight: 700, anchor: 'end' })));
    } else k.push(T((L0 + R0 - 70) / 2, (C2T + C2B) / 2, 'Press Step or Play', { fill: C.muted, size: 13 + UP, font: SANS }));
    svg.replaceChildren(...k);

    // ----- formula box -----
    const N = n + 1, lines = [[`Forecast for week ${N} (cutoff: end of week ${n})`, C.ink]];
    lines.push([`Copy (naïve): latest count = ${next.copy}`, COPY]);
    if (next.avg != null) {
      const a = known.slice(n - 3), sum = a[0] + a[1] + a[2];
      lines.push([`3-week average: (${a.join(' + ')}) ÷ 3`, AVG], [`   = ${sum} ÷ 3 = ${f2(next.avg)}`, AVG]);
    } else lines.push(['3-week average: needs 3 weeks', C.muted]);
    const gap = next.last - next.prevS;
    const exact = [next.prevS, gap, w * gap, next.smo].every(v => Math.abs(v - r2(v)) < 1e-9), eq = exact ? '=' : '≈';
    lines.push([`Smoothing: error = ${next.last} − ${f2(next.prevS)} ${eq} ${f2(gap)}`, SMO],
      [`   ${f2(next.prevS)} + ${fmt(w)} × ${f2(gap)} ${eq} ${f2(next.prevS)} + ${f2(w * gap)} ${eq} ${f2(next.smo)}`, SMO]);
    if (!exact) lines.push(['   (≈: rounded to 2 decimals)', C.muted]);
    if (c.past.length) {
      const p = c.past[c.past.length - 1];
      lines.push(' ', [`Week ${p.week}: actual ${p.act} ${U}`, BAR],
        [`miss: copy ${f2(p.miss.copy)}, average ${p.fc.avg == null ? '–' : f2(p.miss.avg)}, smoothing ${f2(p.miss.smo)}`, C.ink],
        [`total: copy ${f2(c.tot.copy)}, average ${f2(c.tot.avg)}, smoothing ${f2(c.tot.smo)}`, C.amber]);
    }
    fbox(box, lines);
    note.textContent = r === 0
      ? `The dashed green line on week ${n} is the earlier forecast (${f2(next.prevS)}). Smoothing moves it ${fmt(w)} of the way toward the actual count.`
      : r < MAXR ? 'Small marks on revealed weeks show the forecasts made before each count appeared.'
        : 'All weeks revealed. The smallest total miss did best on these weeks.';

    // ----- controls -----
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === P.key ? 'go' : 'ghost'); });
    selLabel.textContent = `Week ${sel + 1}: ${base[sel]} ${U}`;
    fLabel.textContent = `Earlier forecast for week ${n0}: ${f0}`;
    wSlider.value = wi;
    wLabel.textContent = `Smoothing weight: ${fmt(w)}`;
    counter.textContent = `NEW WEEKS REVEALED: ${r} OF ${MAXR}`;
    stepBtn.disabled = r >= MAXR; stepBtn.style.opacity = r >= MAXR ? .45 : 1;
    playBtn.textContent = timer ? '⏸ Pause' : '▶ Play';
    if (r < MAXR && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: which forecast lands closest in week ${N}?`),
        btn('Copy', () => guess('copy')), ...(next.avg != null ? [btn('Average', () => guess('avg'))] : []), btn('Smoothing', () => guess('smo')));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ key: P.key, base: base.join(), f0, wi, r, same: next.avg != null && Math.abs(next.copy - next.avg) < 1e-9 });
  }

  draw();
  return () => stop();
}
