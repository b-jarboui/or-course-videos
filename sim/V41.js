// V41 Try it: Johnson's rule for two machines.
// The learner changes job times and the job order, watches the two timelines and the makespan,
// runs Johnson's rule one step at a time (with a Front / Back guess), and compares all orders.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', ORANGE = '#fb923c', BLUE = '#60a5fa';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const COLS = [BLUE, ORANGE, C.violet, C.green, C.pink];

  const CASES = {
    print: { key: 'print', label: 'Print shop (video)', m1: 'Press', m2: 'Binder', start: [0, 2, 1],
      jobs: [{ n: 'A', p: 2, b: 5 }, { n: 'B', p: 4, b: 1 }, { n: 'C', p: 3, b: 4 }], extra: ['D', 'E'] },
    laundry: { key: 'laundry', label: 'Laundry (video)', m1: 'Washer', m2: 'Dryer', start: [1, 0],
      jobs: [{ n: 'Towels', p: 3, b: 1 }, { n: 'Shirts', p: 2, b: 4 }], extra: ['Sheets', 'Jeans', 'Socks'] },
  };

  let K, jobs, order, sel, js, timer = null, speed = 2, msg = '', msgOk = true, showAll = false, moved = false;
  function load(key) { K = CASES[key]; jobs = K.jobs.map(j => ({ ...j })); order = K.start.slice(); sel = 0; js = 0; msg = ''; moved = false; stop(); }
  const nm = i => jobs[i].n;
  const mm = m => (m === 0 ? K.m1 : K.m2);
  const isVideo = () => jobs.length === K.jobs.length && jobs.every((j, i) => j.n === K.jobs[i].n && j.p === K.jobs[i].p && j.b === K.jobs[i].b);

  // ---------- the method ----------
  function sched(ord) {
    let pf = 0, bf = 0; const rows = [];
    for (const j of ord) {
      const ps = pf, pe = ps + jobs[j].p, bs = Math.max(pe, bf), be = bs + jobs[j].b;
      rows.push({ j, ps, pe, prev: bf, bs, be, wait: bs - pe, idle: bs - bf });
      pf = pe; bf = be;
    }
    return { rows, ms: bf };
  }
  function perms(a) {
    if (a.length <= 1) return [a.slice()];
    const out = [];
    a.forEach((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).forEach(p => out.push([x, ...p])));
    return out;
  }
  function johnson() {
    const n = jobs.length, slots = Array(n).fill(-1), left = new Set(jobs.map((_, i) => i)), steps = [];
    let lo = 0, hi = n - 1;
    while (left.size && steps.length < 10) {
      let best = null;
      for (const m of [0, 1]) for (const i of left) { const t = m ? jobs[i].b : jobs[i].p; if (!best || t < best.t) best = { i, m, t }; }
      const slot = best.m === 0 ? lo++ : hi--;
      slots[slot] = best.i; left.delete(best.i);
      steps.push({ ...best, slot, slots: slots.slice(), left: [...left] });
    }
    return steps;
  }

  // ---------- actions ----------
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function changed() { js = 0; msg = ''; stop(); draw(); }
  function step() { if (js < jobs.length) { js++; msg = ''; } if (js >= jobs.length) stop(); draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (js >= jobs.length) js = 0;
    timer = setInterval(step, Math.round(1800 / speed));
    draw();
  }
  function bump(key, d) { const j = jobs[sel]; j[key] = Math.max(1, Math.min(9, j[key] + d)); changed(); }
  function move(d) {
    const pos = order.indexOf(sel), to = pos + d;
    if (pos < 0 || to < 0 || to >= order.length) return;
    [order[pos], order[to]] = [order[to], order[pos]]; moved = true; msg = ''; draw();
  }
  function addJob() {
    if (jobs.length >= 5) return;
    const name = [...K.jobs.map(j => j.n), ...K.extra].find(x => !jobs.some(j => j.n === x)) || 'F';
    jobs.push({ n: name, p: rnd(1, 7), b: rnd(1, 7) }); order.push(jobs.length - 1); sel = jobs.length - 1; changed();
  }
  function removeJob() {
    if (jobs.length <= 2) return;
    jobs.splice(sel, 1);
    order = order.filter(i => i !== sel).map(i => (i > sel ? i - 1 : i));
    sel = Math.min(sel, jobs.length - 1); changed();
  }
  function random() { jobs.forEach(j => { j.p = rnd(1, 8); j.b = rnd(1, 8); }); changed(); }
  function useJohnson() { const st = johnson(); order = st[st.length - 1].slots.slice(); js = jobs.length; msg = ''; stop(); draw(); }
  function guess(front) {
    if (js >= jobs.length) return;
    const st = johnson()[js];
    if ((st.m === 0) === front) {
      msg = `Yes! The smallest time left is the ${mm(st.m).toLowerCase()} time of ${nm(st.i)}: ${st.t}. ${mm(st.m)} time → ${st.m === 0 ? 'first' : 'last'} open slot.`;
      msgOk = true; js++;
    } else {
      msg = `Not quite. Find the smallest time left: it is ${st.t}, on the ${mm(st.m).toLowerCase()}. ${K.m1} time → first slot, ${K.m2} time → last slot.`;
      msgOk = false;
    }
    draw();
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 360', style: 'touch-action: manipulation' });
  const box = h('div'), jbox = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(key => { const b = btn(CASES[key].label, () => { load(key); draw(); }); b.dataset.k = key; return b; });
  const orderRow = h('div', { class: 'sim-row' });
  const selLabel = h('span', { class: 'sim-pill' });
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const stepBtn = btn('Step ›', step, 'go'), playBtn = btn('▶ Play', play), useBtn = btn('Use Johnson’s order', useJohnson);
  const spd = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 7rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); timer = setInterval(step, Math.round(1800 / speed)); } } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const pBtns = [btn('', () => bump('p', -1)), btn('', () => bump('p', 1))];
  const bBtns = [btn('', () => bump('b', -1)), btn('', () => bump('b', 1))];
  const allBtn = btn('Compare all orders', () => { showAll = !showAll; draw(); });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: Johnson’s rule for two machines'),
    h('p', { class: 'sub' }, 'Every job uses the first machine, then the second, in the same order. Change the order or the times and watch the makespan.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        orderRow,
        h('div', { class: 'sim-row' }, btn('◀ Earlier', () => move(-1)), btn('Later ▶', () => move(1))),
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' }, ...pBtns, ...bBtns),
        h('div', { class: 'sim-row' }, btn('+ Add job', addJob), btn('− Remove job', removeJob), btn('Random times', random), btn('Start again', () => { load(K.key); draw(); })),
        h('div', { style: { marginTop: '1rem', fontWeight: 700 } }, 'Johnson’s rule, step by step'),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, h('span', { style: { color: C.muted } }, 'speed'), spd),
        h('div', { class: 'sim-row' }, counter, btn('Reset rule', () => { js = 0; msg = ''; stop(); draw(); }), useBtn),
        guessRow, guessFb,
        h('div', { style: { marginTop: '.8rem' } }, jbox)),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note, h('div', { class: 'sim-row' }, allBtn)),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Print shop: put the jobs in the order A, B, C. What is the makespan?',
      check: st => st.key === 'print' && st.video && st.order === 'A,B,C',
      why: 'A, B, C takes 13 minutes: the binder sits idle from 8 to 9 waiting for C. A, C, B takes only 12.' },
    { text: 'Print shop: move the jobs until you find the shortest makespan of all orders.',
      check: st => st.key === 'print' && st.video && st.moved && st.ms === st.best,
      why: 'A, C, B finishes at 12, the smallest of all six orders. Johnson’s rule finds it without testing every order.' },
    { text: 'Complete Johnson’s rule until every slot is filled.',
      check: st => st.jDone,
      why: 'Each step takes the smallest time left: a first-machine time goes to the front, a second-machine time to the back.' },
    { text: 'Print shop: change one time so that Johnson’s rule puts B first.',
      check: st => st.key === 'print' && st.jFirst === 'B',
      why: 'B’s press time is now the smallest time left, so B goes into the first open slot. (When a press time ties a binder time, this app picks the press.)' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 560, F = NARROW ? 1.1 : 1;
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, str);

  function draw() {
    const n = jobs.length, steps = johnson(), sc = sched(order);
    js = Math.min(js, n); sel = Math.min(sel, n - 1);
    const all = perms(jobs.map((_, i) => i)).map(p => ({ p, ms: sched(p).ms }));
    const best = Math.min(...all.map(a => a.ms)), nBest = all.filter(a => a.ms === best).length;
    const last = js > 0 ? steps[js - 1] : null, slots = last ? last.slots : Array(n).fill(-1);
    const placed = new Set(slots.filter(x => x >= 0));
    const kids = [];

    // --- job cards ---
    const gap = 8, cw = Math.min(118, (VW - 32 - gap * (n - 1)) / n), ch0 = 26, chH = 66;
    kids.push(T(16, 18, 'Jobs (minutes)', { anchor: 'start', font: SANS, weight: 700, size: 14, fill: C.cyan }));
    jobs.forEach((j, i) => {
      const x = 16 + i * (cw + gap), on = i === sel, done = placed.has(i);
      const hiP = last && last.i === i && last.m === 0, hiB = last && last.i === i && last.m === 1;
      const g = s('g', { style: 'cursor:pointer', opacity: done && !(last && last.i === i) ? .45 : 1 });
      g.append(s('rect', { x, y: ch0, width: cw, height: chH, rx: 8, fill: COLS[i], 'fill-opacity': .18, stroke: on ? C.pink : COLS[i], 'stroke-width': on ? 3.5 : 2 }),
        T(x + cw / 2, ch0 + 20, j.n, { fill: COLS[i], weight: 700, size: 15, font: SANS }),
        T(x + cw / 2, ch0 + 39, `${NARROW ? K.m1.slice(0, 1) : K.m1} ${j.p}`, { size: 13, fill: hiP ? GOLD : C.ink, weight: hiP ? 700 : 400 }),
        T(x + cw / 2, ch0 + 57, `${NARROW ? K.m2.slice(0, 1) : K.m2} ${j.b}`, { size: 13, fill: hiB ? GOLD : C.ink, weight: hiB ? 700 : 400 }));
      g.addEventListener('click', () => { sel = i; draw(); });
      kids.push(g);
    });

    // --- Johnson slots ---
    const sy = ch0 + chH + 32, sw = Math.min(90, (VW - 32 - gap * (n - 1)) / n), sh = 38;
    kids.push(T(16, sy - 8, 'Johnson’s open slots', { anchor: 'start', font: SANS, weight: 700, size: 14, fill: GOLD }));
    for (let k = 0; k < n; k++) {
      const x = 16 + k * (sw + gap), j = slots[k], fresh = last && last.slot === k;
      kids.push(s('rect', { x, y: sy, width: sw, height: sh, rx: 7, fill: j >= 0 ? COLS[j] : C.bg, 'fill-opacity': j >= 0 ? .85 : 1,
        stroke: fresh ? GOLD : '#536485', 'stroke-width': fresh ? 3.5 : 1.5, 'stroke-dasharray': j >= 0 ? null : '5 4' }),
        T(x + sw / 2, sy + 25, j >= 0 ? nm(j) : String(k + 1), { fill: j >= 0 ? '#06202a' : C.muted, weight: 700, size: j >= 0 ? 15 : 13, font: SANS }));
    }

    // --- two timelines ---
    const GY = sy + sh + 44, LW = NARROW ? 64 : 76, LH = 40, X1 = VW - 14;
    const XM = Math.max(sc.ms + 1, 10), X = t => LW + t / XM * (X1 - LW);
    const tick = XM > (NARROW ? 16 : 28) ? 5 : XM > (NARROW ? 8 : 14) ? 2 : 1;
    kids.push(T(16, GY - 12, `Your order: ${order.map(nm).join(', ')}`, { anchor: 'start', font: SANS, weight: 700, size: 14, fill: C.cyan }));
    const lanes = [GY, GY + LH + 34];
    [K.m1, K.m2].forEach((m, i) => {
      kids.push(T(LW - 8, lanes[i] + LH / 2 + 5, m, { anchor: 'end', font: SANS, weight: 700, size: 13 }),
        s('rect', { x: LW, y: lanes[i], width: X1 - LW, height: LH, fill: C.bg, stroke: '#26305a' }));
    });
    let nWait = 0;
    sc.rows.forEach(r => {
      const col = COLS[r.j];
      if (r.idle > 0) kids.push(s('rect', { x: X(r.prev), y: lanes[1] + 6, width: X(r.bs) - X(r.prev), height: LH - 12, fill: 'none', stroke: C.muted, 'stroke-dasharray': '3 4' }));
      [[r.ps, r.pe, 0], [r.bs, r.be, 1]].forEach(([a, b, L]) => {
        const wd = X(b) - X(a);
        kids.push(s('rect', { x: X(a) + 1, y: lanes[L] + 4, width: Math.max(2, wd - 2), height: LH - 8, rx: 5, fill: col, 'fill-opacity': .85 }));
        if (wd > 18) kids.push(T(X(a) + wd / 2, lanes[L] + LH / 2 + 5, nm(r.j).slice(0, wd > 50 ? 6 : 1), { fill: '#06202a', weight: 700, size: 13, font: SANS }));
      });
      if (r.wait > 0) {
        const y = lanes[1] - 5 - (nWait++ % 2) * 14; // waits that follow each other sit on two levels
        kids.push(s('line', { x1: X(r.pe), x2: X(r.bs), y1: y, y2: y, stroke: col, 'stroke-width': 3, 'stroke-dasharray': '4 3' }),
          T((X(r.pe) + X(r.bs)) / 2, y - 4, `waits ${r.wait}`, { fill: col, size: 13, font: SANS }));
      }
    });
    const AY = lanes[1] + LH;
    for (let t = 0; t <= XM; t += tick) kids.push(s('line', { x1: X(t), x2: X(t), y1: AY, y2: AY + 5, stroke: C.muted }), T(X(t), AY + 19, t, { fill: C.muted, size: 13 }));
    kids.push(s('line', { x1: X(sc.ms), x2: X(sc.ms), y1: GY - 4, y2: AY + 4, stroke: GOLD, 'stroke-width': 2.5, 'stroke-dasharray': '5 4' }));
    const mx = Math.min(X(sc.ms), VW - 70 * F);
    kids.push(T(mx, AY + 40, `makespan ${sc.ms}`, { fill: GOLD, weight: 700, size: 14 }));
    svg.setAttribute('viewBox', `0 0 ${VW} ${AY + 50}`);
    svg.replaceChildren(...kids);

    // --- schedule formula box ---
    const lines = [[`Order ${order.map(nm).join(', ')}`, C.cyan]];
    sc.rows.forEach(r => {
      const j = jobs[r.j];
      lines.push([`${j.n}: ${K.m1.toLowerCase()} ${r.ps} + ${j.p} = ${r.pe}`, COLS[r.j]],
        `  ${K.m2.toLowerCase()} starts at later of ${r.pe}, ${r.prev} = ${r.bs}`,
        `  ${r.bs} + ${j.b} = ${r.be}${r.wait > 0 ? `  (waited ${r.wait})` : ''}`);
    });
    lines.push([`Makespan = ${sc.ms} minutes`, GOLD], [`Shortest possible: ${best}${sc.ms === best ? '  ✓ you have it' : ''}`, sc.ms === best ? C.green : C.muted]);
    if (showAll) {
      const shown = all.slice().sort((a, b) => a.ms - b.ms).slice(0, 8);
      lines.push(' ', shown.length === all.length ? `All ${all.length} orders:` : `Best ${shown.length} of ${all.length} orders:`);
      shown.forEach(a => lines.push([`${a.p.map(nm).join(', ')}  ${a.ms}`, a.ms === best ? GOLD : C.ink]));
      if (all.length > shown.length) lines.push([`… ${all.length - shown.length} more (${nBest} reach ${best})`, C.muted]);
    }
    fbox(box, lines);
    note.textContent = 'A job starts on the second machine at the later of: its own first-machine finish, and the previous job’s second-machine finish.';
    allBtn.textContent = showAll ? 'Hide all orders' : 'Compare all orders';

    // --- Johnson box ---
    const jl = [];
    if (js === 0) jl.push('Find the smallest time among jobs', 'without a slot.', [`${K.m1} time → first open slot.`, C.cyan], [`${K.m2} time → last open slot.`, C.amber]);
    steps.slice(0, js).forEach((st, k) => jl.push([`${k + 1}. smallest left: ${nm(st.i)} ${mm(st.m).toLowerCase()} ${st.t}`, st.m === 0 ? C.cyan : C.amber],
      `   → ${st.m === 0 ? 'first' : 'last'} open slot (slot ${st.slot + 1})`));
    if (js === n) {
      const jo = steps[n - 1].slots;
      jl.push(' ', [`Johnson order: ${jo.map(nm).join(', ')}`, GOLD], [`Makespan ${sched(jo).ms} = shortest ${best}`, C.green]);
    }
    fbox(jbox, jl);

    // --- controls ---
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === K.key ? 'go' : 'ghost'); });
    orderRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Order:'),
      ...order.map(i => { const b = btn(nm(i), () => { sel = i; draw(); }, i === sel ? 'go' : 'ghost'); b.style.borderColor = COLS[i]; return b; }),
      pill(`MAKESPAN ${sc.ms}`, GOLD));
    const j = jobs[sel];
    selLabel.textContent = `Job ${j.n}: ${K.m1.toLowerCase()} ${j.p} min, ${K.m2.toLowerCase()} ${j.b} min`;
    selLabel.style.color = COLS[sel]; selLabel.style.borderColor = COLS[sel];
    pBtns[0].textContent = `− ${K.m1.toLowerCase()}`; pBtns[1].textContent = `+ ${K.m1.toLowerCase()}`;
    bBtns[0].textContent = `− ${K.m2.toLowerCase()}`; bBtns[1].textContent = `+ ${K.m2.toLowerCase()}`;
    counter.textContent = `STEP ${js} OF ${n}`;
    stepBtn.disabled = js >= n; stepBtn.style.opacity = stepBtn.disabled ? .45 : 1;
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';

    if (js < n && !timer) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: find the smallest time left. First or last open slot?'),
        btn('First slot', () => guess(true)), btn('Last slot', () => guess(false)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ key: K.key, video: isVideo(), moved, order: order.map(nm).join(','), ms: sc.ms, best,
      jDone: js === n, jFirst: nm(steps[n - 1].slots[0]) });
  }

  load('print');
  draw();
  return () => stop();
}
