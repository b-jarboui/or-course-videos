// V53 Try it: queue length and waiting time (one clerk, first come first served).
// The learner moves arrivals, changes the service time, runs the service clock minute by minute,
// and watches the gold waiting area build up. The formula box shows each wait, the average queue
// length and Little's law with the real numbers.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = C.amber, TEAL = '#2dd4bf', BLUE = C.cyan, SOFT = '#b2bdd9';

  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const fr = (n, d) => { if (!d) return '—'; const g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : `${n}/${d}`; };
  const frr = (n, d) => (d && n && gcd(n, d) > 1 ? `${n}/${d} = ${fr(n, d)}` : fr(n, d));

  const CASES = {
    desk: { arr: [0, 1, 3], svc: 2, one: 'customer', unit: 'person', many: 'customers', tag: 'C', place: 'desk', label: 'Desk (video)' },
    print: { arr: [0, 1], svc: 2, one: 'job', unit: 'job', many: 'jobs', tag: 'J', place: 'printer', label: 'Print shop (video)' },
  };
  let cs = 'desk', W = CASES.desk, arr = W.arr.slice(), svc = W.svc, sel = 1, t = 0;
  let timer = null, speed = 3, acc = 0, msg = '', msgOk = true, own = false, guessed = false;

  // ---------- maths ----------
  function sched() {
    const rows = [];
    let free = arr.length ? arr[0] : 0;
    arr.forEach(a => { const st = Math.max(a, free), en = st + svc; rows.push({ a, st, en, w: st - a, v: en - a }); free = en; });
    const t0 = 0, end = rows.length ? rows[rows.length - 1].en : 0;
    const Wsum = rows.reduce((x, r) => x + r.w, 0);
    return { rows, t0, end, Wsum, T: end - t0 };
  }
  const waitingAt = (rows, m) => rows.filter(r => r.a <= m && m + 1 <= r.st).length; // people waiting during minute m..m+1
  const areaTo = (S, tt) => { let a = 0; for (let m = S.t0; m < tt; m++) a += waitingAt(S.rows, m); return a; };

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 360', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => setCase(k)); b.dataset.k = k; return b; });
  const selPill = h('span', { class: 'sim-pill', style: { color: BLUE, borderColor: BLUE } });
  const svcPill = h('span', { class: 'sim-pill', style: { color: TEAL, borderColor: TEAL } });
  const clockPill = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const playBtn = btn('▶ Play', () => togglePlay());
  const stepBtn = btn('Step +1 minute', () => step(), 'go');
  const speedIn = h('input', { type: 'range', min: 1, max: 10, value: speed, 'aria-label': 'speed',
    oninput: e => { speed = +e.target.value; } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: measure the queue and the waits'),
    h('p', { class: 'sub' }, 'Gold = waiting, teal = service, blue mark = arrival. Tap a row to pick someone, tap the same row again to move the arrival there.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        h('div', { class: 'sim-row' }, selPill),
        h('div', { class: 'sim-row' },
          btn('Arrive −1 min', () => moveSel(-1)), btn('Arrive +1 min', () => moveSel(1)),
          btn('Next person ›', () => { sel = (sel + 1) % arr.length; draw(); })),
        h('div', { class: 'sim-row' }, svcPill, btn('Service −1', () => setSvc(-1)), btn('Service +1', () => setSvc(1))),
        h('div', { class: 'sim-row' }, btn('+ Add a person', () => addOne()), btn('− Remove picked', () => removeSel())),
        h('div', { class: 'sim-row' }, clockPill),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Reset clock', () => { stop(); t = sched().t0; draw(); })),
        h('div', { class: 'sim-row' }, h('span', { style: { fontWeight: 600 } }, 'Speed'), speedIn),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, btn('New data (random)', () => randomData()))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Press Step or Play until the clock reaches the last departure.',
      check: st => st.atEnd,
      why: 'Yes! At the end, the gold area under the graph equals all the waits added together.' },
    { text: 'Move arrivals so that nobody waits (keep at least 3 people).',
      check: st => st.n >= 3 && st.Wsum === 0,
      why: 'Right! Each person arrives after the one before has left the desk, so the gold area is zero.' },
    { text: 'Make the average queue length exactly one half.',
      check: st => st.Wsum > 0 && st.Wsum * 2 === st.T,
      why: 'Well done! Total waiting is half of the watch time, so waiting ÷ time = 1/2.' },
    { text: 'Use 4 or more people and make the total waiting exactly 4 minutes.',
      check: st => st.n >= 4 && st.Wsum === 4,
      why: 'Great! The gold area is 4 person-minutes, and Little\'s law still gives the same average queue.' },
  ]);

  // ---------- actions ----------
  function changed() { stop(); t = sched().t0; msg = ''; guessed = false; draw(); }
  function setCase(k) { cs = k; W = CASES[k]; own = false; arr = W.arr.slice(); svc = W.svc; sel = 1; changed(); }
  function resort() {
    const items = arr.map((a, i) => ({ a, i }));
    items.sort((x, y) => x.a - y.a || x.i - y.i);
    sel = Math.max(0, items.findIndex(x => x.i === sel));
    arr = items.map(x => x.a);
  }
  function moveSel(d) { arr[sel] = Math.max(0, Math.min(12, arr[sel] + d)); own = true; resort(arr[sel]); changed(); }
  function setArrival(i, m) { arr[i] = Math.max(0, Math.min(12, m)); sel = i; own = true; resort(arr[i]); changed(); }
  function setSvc(d) { svc = Math.max(1, Math.min(4, svc + d)); own = true; changed(); }
  function addOne() {
    if (arr.length >= 6) { msg = 'Six people is the most here.'; msgOk = false; return draw(); }
    const v = Math.min(12, arr[arr.length - 1] + 1); arr.push(v); sel = arr.length - 1; own = true; resort(v); changed();
  }
  function removeSel() {
    if (arr.length <= 2) { msg = 'Keep at least two people.'; msgOk = false; return draw(); }
    arr.splice(sel, 1); sel = Math.min(sel, arr.length - 1); own = true; changed();
  }
  function randomData() {
    const n = rnd(3, 5); arr = Array.from({ length: n }, () => rnd(0, 8)).sort((a, b) => a - b);
    svc = rnd(1, 3); sel = 0; own = true; changed();
  }
  function step() { const S = sched(); if (t < S.end) { t++; msg = ''; } if (t >= S.end) stop(); draw(); }
  function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
  function togglePlay() {
    if (timer) return stop();
    const S = sched(); if (t >= S.end) t = S.t0;
    playBtn.textContent = '❚❚ Pause'; acc = 0;
    timer = setInterval(() => { acc += speed; if (acc >= 10) { acc = 0; step(); } }, 100);
  }
  function guess(i) {
    const S = sched(), mx = Math.max(...S.rows.map(r => r.w));
    const right = i < 0 ? mx === 0 : (mx > 0 && S.rows[i].w === mx);
    guessed = true;
    if (right) { msg = mx === 0 ? `Yes! Nobody waits: the ${W.place} is always free on arrival.` : `Yes! ${W.tag}${i + 1} waits ${mx} min, the longest. Press Play to see it.`; msgOk = true; }
    else { msg = i < 0 ? `Not quite: someone finds the ${W.place} busy. Look at who arrives before the ${W.place} is free.` : `Not ${W.tag}${i + 1}: it waits ${S.rows[i].w} min. Try again.`; msgOk = false; }
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1, LX = NARROW ? 46 : 58, RX = VW - 16;
  const RH = NARROW ? 42 : 36, TOP = 34, GH = NARROW ? 96 : 90;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F,
    'font-weight': o.w || 700, 'text-anchor': o.anchor || 'start', 'font-family': 'Consolas, monospace' }, txt);

  function drawSvg(S) {
    const n = arr.length, span = Math.max(6, S.end), u = (RX - LX) / span, X = m => LX + m * u;
    const yA = TOP + n * RH + 6, gTop = yA + 52, gBot = gTop + GH, VH = gBot + 34;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const k = [];
    const every = span > 12 ? 2 : 1;
    k.push(T(LX, 20, 'Timeline (minutes)', { fill: C.muted, size: 13 }));
    for (let m = 0; m <= span; m++) {
      k.push(s('line', { x1: X(m), x2: X(m), y1: TOP - 4, y2: yA, stroke: C.line }));
      k.push(s('line', { x1: X(m), x2: X(m), y1: gTop, y2: gBot, stroke: C.line }));
      if (m % every === 0) {
        k.push(T(X(m), yA + 18, String(m), { fill: C.muted, size: 13, w: 400, anchor: 'middle' }));
        k.push(T(X(m), gBot + 18, String(m), { fill: C.muted, size: 13, w: 400, anchor: 'middle' }));
      }
    }
    // rows
    S.rows.forEach((r, i) => {
      const y = TOP + i * RH, bh = RH - 12, by = y + 6, on = i === sel;
      if (on) k.push(s('rect', { x: 2, y: y + 1, width: VW - 4, height: RH - 2, rx: 8, fill: BLUE, 'fill-opacity': .08, stroke: BLUE, 'stroke-opacity': .5 }));
      k.push(T(8, by + bh / 2 + 5 * F, `${W.tag}${i + 1}`, { fill: on ? BLUE : C.ink, size: 15 }));
      if (r.w > 0) k.push(s('rect', { x: X(r.a), y: by, width: r.w * u, height: bh, rx: 4, fill: GOLD, 'fill-opacity': .18 }));
      k.push(s('rect', { x: X(r.st), y: by, width: svc * u, height: bh, rx: 4, fill: TEAL, 'fill-opacity': .18 }));
      const gw = Math.max(0, Math.min(r.st, t) - r.a), sw = Math.max(0, Math.min(r.en, t) - r.st);
      if (gw > 0) k.push(s('rect', { x: X(r.a), y: by, width: gw * u, height: bh, rx: 4, fill: GOLD }));
      if (sw > 0) k.push(s('rect', { x: X(r.st), y: by, width: sw * u, height: bh, rx: 4, fill: TEAL }));
      const seen = r.a <= t;
      k.push(s('line', { x1: X(r.a), x2: X(r.a), y1: y + 2, y2: y + RH - 2, stroke: BLUE, 'stroke-width': 4, 'stroke-opacity': seen ? 1 : .35 }));
      if (r.en <= t) k.push(T(X(r.en) + 4, by + bh / 2 + 5 * F, '✓', { fill: C.green, size: 14 }));
      const hit = s('rect', { x: 0, y, width: VW, height: RH, fill: '#000', 'fill-opacity': .001, style: 'cursor:pointer' });
      hit.addEventListener('click', e => {
        if (i !== sel) { sel = i; return draw(); }
        const bb = svg.getBoundingClientRect();
        const vx = bb.width ? (e.clientX - bb.left) / bb.width * VW : X(r.a);
        if (vx < LX - u / 2 || vx > RX + u / 2) return;
        setArrival(i, Math.round((vx - LX) / u));
      });
      k.push(hit);
    });
    // queue graph
    let qmax = 1;
    for (let m = S.t0; m < S.end; m++) qmax = Math.max(qmax, waitingAt(S.rows, m));
    const qh = GH / qmax, area = areaTo(S, t);
    k.push(T(LX + 8, gTop - 12, `${W.many[0].toUpperCase() + W.many.slice(1)} waiting`, { fill: GOLD, size: 13 }));
    k.push(T(RX, gTop - 12, `gold area = ${area}`, { fill: GOLD, size: 13, anchor: 'end' }));
    for (let q = 0; q <= qmax; q++) k.push(T(LX - 8, gBot - q * qh + 5, String(q), { fill: C.muted, size: 12, w: 400, anchor: 'end' }));
    for (let m = S.t0; m < S.end; m++) {
      const q = waitingAt(S.rows, m);
      if (!q) continue;
      k.push(s('rect', { x: X(m), y: gBot - q * qh, width: u, height: q * qh, fill: GOLD, 'fill-opacity': m < t ? .9 : .15, stroke: GOLD, 'stroke-opacity': .6 }));
      if (m < t && u > 22 * F) for (let j = 0; j < q; j++) k.push(T(X(m) + u / 2, gBot - j * qh - qh / 2 + 5, '1', { fill: '#06202a', size: 12, anchor: 'middle' }));
    }
    k.push(s('line', { x1: LX, x2: RX, y1: gBot, y2: gBot, stroke: C.muted, 'stroke-width': 2 }));
    // clock line
    const cx = X(t);
    k.push(s('line', { x1: cx, x2: cx, y1: TOP - 6, y2: gBot, stroke: C.pink, 'stroke-width': 3, 'stroke-dasharray': '7 5', 'pointer-events': 'none' }));
    svg.replaceChildren(...k);
  }

  function draw() {
    const S = sched(), n = arr.length, area = areaTo(S, t), atEnd = t >= S.end && S.end > S.t0;
    drawSvg(S);

    // formula box
    const tag = i => `${W.tag}${i + 1}`;
    const lines = [[`Service: ${svc} min each, first come first served`, TEAL]];
    const reveal = guessed || t > S.t0;
    if (reveal) S.rows.forEach((r, i) => lines.push([`${tag(i)}: wait ${r.st} − ${r.a} = ${r.w}, visit ${r.w} + ${svc} = ${r.v}`, r.w ? GOLD : C.ink]));
    else lines.push(['Guess first (or press Step) to see each wait.', C.muted]);
    lines.push(' ');
    const nowW = S.rows.filter(r => r.a <= t && t < r.st).length, nowS = S.rows.find(r => r.st <= t && t < r.en);
    lines.push([`Clock: minute ${t}. In service: ${nowS ? tag(S.rows.indexOf(nowS)) : 'nobody'}. Waiting: ${nowW}.`, C.pink]);
    lines.push([`Gold area so far: ${area} ${W.unit}-minute${area === 1 ? '' : 's'}`, GOLD]);
    if (atEnd) lines.push([`All waits: ${S.rows.map(r => r.w).join(' + ')} = ${S.Wsum} = gold area ✓`, C.green]);
    lines.push(' ');
    if (reveal) {
      lines.push(`Watch time: ${S.end} − ${S.t0} = ${S.T} min`);
      lines.push([`Average queue: ${S.Wsum} ÷ ${S.T} = ${frr(S.Wsum, S.T)} ${W.unit}`, GOLD]);
      lines.push(`Throughput: ${n} ÷ ${S.T} = ${frr(n, S.T)} per min`);
      lines.push(`Mean wait: ${S.Wsum} ÷ ${n} = ${frr(S.Wsum, n)} min`);
      lines.push([`Little's law: ${fr(n, S.T)} × ${fr(S.Wsum, n)} = ${fr(S.Wsum, S.T)} ✓`, C.green]);
    }
    fbox(box, lines);

    note.textContent = atEnd
      ? 'Average queue length = throughput × mean waiting time. Change an arrival and check again.'
      : t === S.t0 ? `Press Step to move the clock one minute. The gold graph counts only people waiting, not the one at the ${W.place}.`
      : `Minute ${t - 1} to ${t}: ${waitingAt(S.rows, t - 1)} waiting, so the gold area grows by ${waitingAt(S.rows, t - 1)}.`;

    // controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (!own && b.dataset.k === cs ? 'go' : 'ghost'); });
    const r = S.rows[sel];
    selPill.textContent = `Picked: ${tag(sel)} arrives at minute ${r.a}`;
    svcPill.textContent = `Service time: ${svc} min`;
    clockPill.textContent = `Clock: minute ${t} of ${S.end}`;
    stepBtn.disabled = t >= S.end; stepBtn.style.opacity = stepBtn.disabled ? .45 : 1;

    if (t === S.t0) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess before you run: who waits the longest? (Any one tied for longest counts.)'),
        ...S.rows.map((_, i) => btn(tag(i), () => guess(i))), btn('Nobody waits', () => guess(-1)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ atEnd, n, Wsum: S.Wsum, T: S.T });
  }

  t = sched().t0;
  draw();
  return () => stop();
}
