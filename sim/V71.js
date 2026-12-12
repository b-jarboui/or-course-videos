export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;

  // Same case as the video: one clerk, one waiting space.
  // Job 1 arrives at 1 (3 min), job 2 at 2 (2 min), job 3 at 7 (4 min).
  const CASES = {
    desk: { label: 'Service desk', jobs: [[1, 3], [2, 2], [7, 4]], who: 'job', Who: 'Job', place: 'chair', server: 'CLERK' },
    car:  { label: 'Car wash',     jobs: [[2, 3]],                 who: 'car', Who: 'Car', place: 'bay',   server: 'WASH BAY' },
  };
  const CAP = 1, SANS = 'Segoe UI, Arial, sans-serif', MONO = 'Consolas, monospace';
  const BLUE = C.cyan, DEP = C.pink, WAITC = C.amber;

  let cs = 'desk', jobs = [], rule = 'dep', k = 0, sel = 0, msg = '', msgOk = true;
  let playing = false, timer = null, speed = 2;
  const W = () => CASES[cs].who, Wc = () => CASES[cs].Who;

  function setCase(c) { stop(); cs = c; rule = 'dep'; jobs = CASES[c].jobs.map(([a, sv], i) => ({ id: i + 1, a, s: sv })); sel = 0; k = 0; msg = ''; draw(); }
  const isOriginal = () => cs === 'desk' && jobs.map(j => j.a + ':' + j.s).join() === '1:3,2:2,7:4';

  // Run the whole calendar once; keep a picture of the desk after every event.
  function simulate() {
    const order = jobs.slice().sort((x, y) => x.a - y.a || x.id - y.id);
    const cal = order.length ? [{ t: order[0].a, kind: 'arr', job: order[0] }] : [];
    let chair = null, queue = [], arrived = 0, departed = 0, turned = 0, nextIdx = 1, clock = 0;
    const info = {}; jobs.forEach(j => { info[j.id] = { start: null, end: null, wait: null, away: false, qFrom: null }; });
    const snap = (ev, lines) => ({ ev, lines, clock, cal: cal.slice().sort((x, y) => x.t - y.t || pri(x) - pri(y)), chair, queue: queue.slice(),
      arrived, departed, turned, info: JSON.parse(JSON.stringify(info)) });
    const pri = c => rule === 'dep' ? (c.kind === 'dep' ? 0 : 1) : (c.kind === 'arr' ? 0 : 1);
    const snaps = [snap(null, [])];
    for (let guard = 0; guard < 60 && cal.length; guard++) {
      cal.sort((x, y) => x.t - y.t || pri(x) - pri(y));
      const tie = cal.length > 1 && cal[0].t === cal[1].t;
      const ev = cal.shift(); clock = ev.t;
      const j = ev.job, lines = [];
      if (ev.kind === 'arr') {
        arrived++;
        if (!chair) {
          chair = { job: j, end: clock + j.s }; Object.assign(info[j.id], { start: clock, wait: 0, end: clock + j.s });
          lines.push([`The ${CASES[cs].place} is free: ${W()} ${j.id} starts at once.`, C.green],
            `wait = ${clock} − ${j.a} = 0`, [`leaves at ${clock} + ${j.s} = ${clock + j.s}`, DEP]);
          cal.push({ t: clock + j.s, kind: 'dep', job: j });
        } else if (queue.length < CAP) {
          queue.push(j); info[j.id].qFrom = clock;
          lines.push([`Busy until ${chair.end}: ${W()} ${j.id} goes to the waiting space.`, WAITC], `Write its arrival time ${j.a} on its card.`);
        } else {
          turned++; info[j.id].away = true;
          lines.push([`${CASES[cs].place[0].toUpperCase() + CASES[cs].place.slice(1)} and waiting space are full:`, DEP], [`${W()} ${j.id} is turned away.`, DEP]);
        }
        if (nextIdx < order.length) { const nj = order[nextIdx++]; cal.push({ t: nj.a, kind: 'arr', job: nj }); lines.push([`New card: ${W()} ${nj.id} arrives at ${nj.a}.`, BLUE]); }
      } else {
        departed++; chair = null;
        lines.push([`${Wc()} ${j.id} leaves at minute ${clock}.`, DEP]);
        if (queue.length) {
          const p = queue.shift(), w = clock - p.a;
          chair = { job: p, end: clock + p.s }; Object.assign(info[p.id], { start: clock, wait: w, end: clock + p.s });
          lines.push([`${Wc()} ${p.id} moves from the queue to the ${CASES[cs].place}.`, C.green],
            [`wait = ${clock} − ${p.a} = ${w}`, WAITC], [`leaves at ${clock} + ${p.s} = ${clock + p.s}`, DEP]);
          cal.push({ t: clock + p.s, kind: 'dep', job: p });
        } else lines.push([`Nobody is waiting: the ${CASES[cs].place} is empty.`, C.muted]);
      }
      if (tie) lines.unshift([`Two cards at minute ${clock}: ${rule === 'dep' ? 'departure' : 'arrival'} first.`, C.violet]);
      snaps.push(snap(ev, lines));
    }
    return snaps;
  }

  // UI
  const svg = s('svg', { viewBox: '0 0 700 520', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(c => { const b = btn(CASES[c].label, () => setCase(c)); b.dataset.k = c; return b; });
  const jobRow = h('div', { class: 'sim-row' });
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const ruleBtn = btn('', () => { stop(); rule = rule === 'dep' ? 'arr' : 'dep'; k = 0; msg = ''; draw(); });
  const stepBtn = btn('Step: next event ›', () => { stop(); next(); }, 'go');
  const playBtn = btn('▶ Play', togglePlay);
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 6, step: 1, value: speed, 'aria-label': 'Speed',
    oninput: e => { speed = +e.target.value; if (playing) { stop(); togglePlay(); } } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: run the desk from event to event'),
    h('p', { class: 'sub' }, 'Always jump to the earliest card on the calendar. Change arrival and service times, then step through.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        h('div', { class: 'sim-row' }, counter, stepBtn, playBtn, btn('Reset to minute 0', () => { stop(); k = 0; msg = ''; draw(); })),
        h('div', { class: 'sim-row' }, h('span', { class: 'sim-note', style: { marginTop: 0 } }, 'Speed'), speedIn),
        guessRow, guessFb,
        jobRow,
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' }, btn('Arrival −1', () => edit('a', -1)), btn('Arrival +1', () => edit('a', 1)),
          btn('Service −1', () => edit('s', -1)), btn('Service +1', () => edit('s', 1))),
        h('div', { class: 'sim-row' }, ruleBtn),
        h('div', { class: 'sim-row' }, btn('Random times', random), btn('Video times', () => setCase(cs)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Service desk, video times: step through every event until the calendar is empty.',
      check: st => st.original && st.rule === 'dep' && st.finished,
      why: 'Job 2 waited 4 − 2 = 2 minutes, jobs 1 and 3 waited 0, and the last job left at minute 11.' },
    { text: 'Move job 3\'s arrival to minute 4 (departure first) and step to the end.',
      check: st => st.cs === 'desk' && st.key === '1:3,2:2,4:4' && st.rule === 'dep' && st.finished,
      why: 'Job 1 leaves first, job 2 takes the chair, job 3 takes the free waiting space: it waits 6 − 4 = 2 and leaves at 10.' },
    { text: 'With job 3 at minute 4, switch to "arrival first" and step to the end. What happens to job 3?',
      check: st => st.cs === 'desk' && st.key === '1:3,2:2,4:4' && st.rule === 'arr' && st.finished && st.turned === 1,
      why: 'Handling the arrival first finds the chair and the waiting space both full, so job 3 is turned away.' },
    { text: 'Change the times so that one job waits 3 minutes or more, and nobody is turned away. Step to the end.',
      check: st => st.finished && st.turned === 0 && st.maxWait >= 3,
      why: 'A job waits from its arrival until the chair frees up: wait = start − arrival.' },
  ]);

  // Geometry
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.12 : 1;
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 600,
    'text-anchor': o.a || 'middle', 'font-family': o.f || SANS }, txt);

  function draw() {
    const snaps = simulate(), n = snaps.length - 1;
    if (k > n) k = n;
    const cur = snaps[k], finished = k >= n, kd = [];
    const X0p = NARROW ? 14 : 20;

    // Clock
    kd.push(T(X0p, 26, `Minute ${cur.clock}`, { a: 'start', fill: C.ink, size: 22, w: 700, f: MONO }));
    if (cur.ev) kd.push(T(VW - 14, 26, `${cur.ev.kind === 'arr' ? 'arrival' : 'departure'} of ${W()} ${cur.ev.job.id}`, { a: 'end', fill: cur.ev.kind === 'arr' ? BLUE : DEP, size: 15, f: MONO }));

    // Desk: chair + waiting space
    const BW = NARROW ? 176 : 200, BH = 104, BY = 44, gap = NARROW ? 20 : 24;
    const chairX = X0p, qX = X0p + BW + gap;
    const boxDraw = (x, title, col, content) => {
      kd.push(s('rect', { x, y: BY, width: BW, height: BH, rx: 14, fill: C.bg, stroke: col, 'stroke-width': 2.5 }),
        T(x + 12, BY + 22, title, { a: 'start', fill: C.muted, size: 13, f: MONO, w: 700 }));
      content(x);
    };
    boxDraw(chairX, CASES[cs].server, cur.chair ? C.green : C.muted, x => {
      if (cur.chair) kd.push(s('circle', { cx: x + 40, cy: BY + 64, r: 22, fill: C.green, 'fill-opacity': .2, stroke: C.green, 'stroke-width': 2.5 }),
        T(x + 40, BY + 71, String(cur.chair.job.id), { fill: C.green, size: 20, w: 700 }),
        T(x + 72, BY + 60, 'busy until', { a: 'start', fill: C.ink, size: 14 }), T(x + 72, BY + 82, `minute ${cur.chair.end}`, { a: 'start', fill: DEP, size: 15, w: 700, f: MONO }));
      else kd.push(T(x + BW / 2, BY + 70, 'free', { fill: C.muted, size: 20, w: 700 }));
    });
    boxDraw(qX, 'WAITING SPACE', cur.queue.length ? WAITC : C.muted, x => {
      if (cur.queue.length) { const q = cur.queue[0];
        kd.push(s('rect', { x: x + 14, y: BY + 38, width: BW - 28, height: 54, rx: 10, fill: WAITC, 'fill-opacity': .15, stroke: WAITC, 'stroke-width': 2 }),
          T(x + BW / 2, BY + 60, `${W()} ${q.id}`, { fill: WAITC, size: 17, w: 700 }), T(x + BW / 2, BY + 83, `arrived ${q.a}`, { fill: C.ink, size: 14, f: MONO })); }
      else kd.push(T(x + BW / 2, BY + 70, 'empty', { fill: C.muted, size: 20, w: 700 }));
    });
    if (!NARROW) kd.push(T(qX + BW + 20, BY + 40, 'turned', { a: 'start', fill: C.muted, size: 14 }), T(qX + BW + 20, BY + 58, 'away', { a: 'start', fill: C.muted, size: 14 }),
      T(qX + BW + 44, BY + 92, String(cur.turned), { fill: cur.turned ? DEP : C.muted, size: 26, w: 700, f: MONO }));
    else kd.push(T(VW - 14, BY + BH + 20, `turned away: ${cur.turned}`, { a: 'end', fill: cur.turned ? DEP : C.muted, size: 14, f: MONO }));

    // Calendar cards
    const CY = BY + BH + (NARROW ? 34 : 26);
    kd.push(T(X0p, CY + 4, 'FUTURE-EVENT CALENDAR', { a: 'start', fill: C.muted, size: 13, f: MONO, w: 700 }));
    const CW = NARROW ? 176 : 200, CHh = 56;
    if (!cur.cal.length) kd.push(T(X0p, CY + 40, 'No cards left: the run is over.', { a: 'start', fill: C.green, size: 16 }));
    cur.cal.forEach((c, i) => {
      const x = X0p + i * (CW + gap), y = CY + 14, col = c.kind === 'arr' ? BLUE : DEP, first = i === 0;
      kd.push(s('rect', { x, y, width: CW, height: CHh, rx: 10, fill: col, 'fill-opacity': first ? .22 : .1, stroke: col, 'stroke-width': first ? 3.5 : 1.8 }),
        T(x + 12, y + 25, `minute ${c.t}`, { a: 'start', fill: col, size: 18, w: 700, f: MONO }),
        T(x + 12, y + 46, `${W()} ${c.job.id} ${c.kind === 'arr' ? 'arrives' : 'leaves'}`, { a: 'start', fill: C.ink, size: 14 }));
      if (first && !finished) kd.push(T(x + CW - 10, y + 25, 'next', { a: 'end', fill: col, size: 13, f: MONO, w: 700 }));
    });

    // Timeline
    const TY = CY + 14 + CHh + 34;
    const maxEnd = Math.max(12, ...snaps.map(sn => Math.max(sn.clock, ...Object.values(sn.info).map(v => v.end || 0))), ...jobs.map(j => j.a + 1));
    const LX = NARROW ? 50 : 66, RX = VW - 14, X = t => LX + (t / maxEnd) * (RX - LX), RH = 34;
    jobs.forEach((j, r) => {
      const y = TY + r * RH, inf = cur.info[j.id], col = sel === r ? C.amber : C.ink;
      kd.push(T(LX - 8, y + 18, `${Wc()} ${j.id}`, { a: 'end', fill: col, size: 14, w: 700 }));
      kd.push(s('line', { x1: LX, x2: RX, y1: y + 13, y2: y + 13, stroke: C.line, 'stroke-width': 1 }));
      const seen = j.a <= cur.clock && (cur.arrived > 0) && (inf.start != null || inf.away || cur.queue.some(q => q.id === j.id));
      if (!seen) { kd.push(s('circle', { cx: X(j.a), cy: y + 13, r: 5, fill: 'none', stroke: BLUE, 'stroke-width': 2 })); return; }
      kd.push(s('circle', { cx: X(j.a), cy: y + 13, r: 6, fill: BLUE }));
      if (inf.away) { const rt = X(j.a) + 130 > RX; kd.push(T(X(j.a) + (rt ? -12 : 12), y + 19, '✕ turned away', { a: rt ? 'end' : 'start', fill: DEP, size: 14, w: 700 })); return; }
      const st = inf.start != null ? inf.start : cur.clock;
      if (st > j.a) kd.push(s('line', { x1: X(j.a), x2: X(st), y1: y + 13, y2: y + 13, stroke: WAITC, 'stroke-width': 5, 'stroke-dasharray': '6 5' }));
      if (inf.start != null) {
        const end = Math.min(inf.end, cur.clock);
        if (end > inf.start) kd.push(s('rect', { x: X(inf.start), y: y + 3, width: X(end) - X(inf.start), height: 20, rx: 5, fill: C.green, 'fill-opacity': .55 }));
        if (inf.end <= cur.clock && !(cur.chair && cur.chair.job.id === j.id)) kd.push(s('circle', { cx: X(inf.end), cy: y + 13, r: 6, fill: DEP }));
      }
    });
    const AY = TY + jobs.length * RH + 6;
    kd.push(s('line', { x1: LX, x2: RX, y1: AY, y2: AY, stroke: C.muted, 'stroke-width': 1.5 }));
    const tick = maxEnd > (NARROW ? 12 : 16) ? 2 : 1;
    for (let t = 0; t <= maxEnd; t += tick) kd.push(s('line', { x1: X(t), x2: X(t), y1: AY, y2: AY + 5, stroke: C.muted }),
      T(X(t), AY + 21, String(t), { fill: C.muted, size: 13, f: MONO }));
    kd.push(s('line', { x1: X(cur.clock), x2: X(cur.clock), y1: TY - 8, y2: AY, stroke: C.violet, 'stroke-width': 2.5 }));
    const VH = AY + 52;
    kd.push(s('text', { x: X0p, y: VH - 6, 'font-size': 13 * F, 'font-weight': 600, 'font-family': MONO },
      s('tspan', { fill: BLUE }, '● arrives  '), s('tspan', { fill: WAITC }, '▬ waits  '), s('tspan', { fill: C.green }, '■ served  '), s('tspan', { fill: DEP }, '● leaves')));
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(...kd);

    // Formula box
    const inSys = (cur.chair ? 1 : 0) + cur.queue.length, chk = cur.arrived - cur.departed - cur.turned;
    const L = [];
    if (!cur.ev) {
      L.push([`Minute 0: the ${cs === 'car' ? 'bay' : 'desk'} is empty.`, C.ink]);
      if (cur.cal.length) L.push([`Calendar: ${W()} ${cur.cal[0].job.id} arrives at ${cur.cal[0].t}.`, BLUE], `Jump straight to minute ${cur.cal[0].t}.`);
    } else {
      L.push([`Event ${k} of ${n}, minute ${cur.clock}`, C.violet], ...cur.lines);
    }
    L.push(' ', `In ${CASES[cs].place}: ${cur.chair ? 1 : 0}   in queue: ${cur.queue.length}   total: ${inSys}`,
      [`arrivals − departures${cur.turned ? ' − turned away' : ''}`, C.ink],
      [`= ${cur.arrived} − ${cur.departed}${cur.turned ? ' − ' + cur.turned : ''} = ${chk} ${chk === inSys ? '✓' : '✗'}`, chk === inSys ? C.green : DEP]);
    if (finished) {
      L.push(' ', ['Run over. Waits:', C.green]);
      jobs.forEach(j => { const v = cur.info[j.id];
        L.push(v.away ? [`${Wc()} ${j.id}: turned away`, DEP] : [`${Wc()} ${j.id}: ${v.start} − ${j.a} = ${v.wait} min, leaves at ${v.end}`, v.wait ? WAITC : C.ink]); });
    }
    fbox(box, L);
    note.textContent = finished ? `Change a time, or move an arrival onto a departure time, then press Reset and step again.`
      : `Jump to the earliest card. If two cards share the same minute, ${rule === 'dep' ? 'the departure goes first' : 'the arrival goes first'}.`;

    // Controls
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    jobRow.replaceChildren(...jobs.map((j, i) => { const b = btn(`${Wc()} ${j.id}`, () => { sel = i; draw(); }); b.className = 'sim-btn ' + (i === sel ? 'go' : 'ghost'); return b; }));
    jobRow.style.display = jobs.length > 1 ? '' : 'none';
    const sj = jobs[sel];
    selLabel.textContent = `${Wc()} ${sj.id}: arrives at ${sj.a}, needs ${sj.s} min`;
    ruleBtn.textContent = rule === 'dep' ? 'Same minute: departure first' : 'Same minute: arrival first';
    ruleBtn.className = 'sim-btn ' + (rule === 'dep' ? 'ghost' : 'go');
    counter.textContent = `Event ${k} of ${n}`;
    stepBtn.disabled = finished; stepBtn.style.opacity = finished ? .45 : 1;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';

    if (!finished && !playing && cur.cal.length > 1) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: which card comes next?'),
        ...cur.cal.map((c, i) => btn(`${c.kind === 'arr' ? 'Arrival' : 'Departure'} at ${c.t}`, () => guess(i, cur))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    const last = snaps[n];
    chal.update({ cs, original: isOriginal(), key: jobs.map(j => j.a + ':' + j.s).join(), rule, finished,
      turned: last.turned, maxWait: Math.max(0, ...Object.values(last.info).map(v => v.wait || 0)) });
  }

  function guess(i, cur) {
    const c = cur.cal[i];
    if (i === 0) { msg = cur.cal[1].t === c.t ? `Yes! Same minute, and the rule says ${rule === 'dep' ? 'departure' : 'arrival'} first.` : `Yes! Minute ${c.t} is the earliest card.`; msgOk = true; k++; }
    else { msg = cur.cal[0].t === c.t ? `Same minute ${c.t}, but the rule says ${rule === 'dep' ? 'departure' : 'arrival'} first. Try again.` : `Not yet: minute ${cur.cal[0].t} comes before minute ${c.t}. Try again.`; msgOk = false; }
    draw();
  }
  function next() { k++; msg = ''; draw(); }
  function edit(f, d) {
    const j = jobs[sel]; if (!j) return;
    if (f === 'a') j.a = Math.max(0, Math.min(15, j.a + d)); else j.s = Math.max(1, Math.min(8, j.s + d));
    stop(); k = 0; msg = ''; draw();
  }
  function random() {
    stop();
    const as = jobs.map(() => rnd(0, 9)).sort((x, y) => x - y);
    jobs.forEach((j, i) => { j.a = as[i]; j.s = rnd(1, 5); });
    k = 0; msg = ''; draw();
  }
  function stop() { playing = false; if (timer) { clearInterval(timer); timer = null; } }
  function togglePlay() {
    if (playing) { stop(); draw(); return; }
    const n = simulate().length - 1;
    if (k >= n) k = 0;
    playing = true; msg = '';
    timer = setInterval(() => { const nn = simulate().length - 1; if (k >= nn) { stop(); draw(); return; } k++; draw(); }, 1800 / speed);
    draw();
  }

  setCase('desk');
  return () => stop();
}
