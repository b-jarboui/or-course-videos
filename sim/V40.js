// V40 Try it: fill the knapsack table backward, then trace forward.
// The learner changes parcel weights, earnings and the van capacity, then fills the table
// one cell at a time (Step / Play), guesses Take or Leave, and traces the winning parcels.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', ORANGE = '#fb923c', BLUE = '#60a5fa';
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const COLS = [BLUE, ORANGE, C.violet];

  const CASES = {
    van: { key: 'van', label: 'Van (video)', items: [{ n: 'A', w: 2, v: 3 }, { n: 'B', w: 3, v: 4 }, { n: 'C', w: 4, v: 6 }], cap: 5,
      unit: 'unit', units: 'units', thing: 'parcel', things: 'parcels', capName: 'Van capacity', wName: 'weight' },
    shop: { key: 'shop', label: 'Workshop (video)', items: [{ n: 'Small', w: 1, v: 2 }, { n: 'Large', w: 3, v: 5 }], cap: 3,
      unit: 'hour', units: 'hours', thing: 'job', things: 'jobs', capName: 'Hours available', wName: 'time' },
  };

  let K = CASES.van, items = [], cap = 5, sel = 0, k = 0, timer = null, speed = 2, msg = '', msgOk = true;
  function load(key) { K = CASES[key]; items = K.items.map(x => ({ ...x })); cap = K.cap; sel = 0; k = 0; msg = ''; stop(); }
  const un = x => (x === 1 ? K.unit : K.units);
  const isVideo = () => cap === K.cap && items.every((it, i) => it.w === K.items[i].w && it.v === K.items[i].v);

  // ---------- the method ----------
  function solve() {
    const n = items.length;
    const V = Array.from({ length: n + 1 }, () => Array(cap + 1).fill(0));
    const T = Array.from({ length: n }, () => Array(cap + 1).fill(false));
    for (let r = n - 1; r >= 0; r--) for (let c = 0; c <= cap; c++) {
      const it = items[r], leave = V[r + 1][c];
      const take = it.w <= c ? it.v + V[r + 1][c - it.w] : -1;
      if (take > leave) { V[r][c] = take; T[r][c] = true; } else V[r][c] = leave;
    }
    const path = [];
    let c = cap;
    for (let r = 0; r < n; r++) { const t = T[r][c]; path.push({ r, c, take: t }); if (t) c -= items[r].w; }
    return { V, T, path };
  }
  const cells = () => { const out = []; for (let r = items.length - 1; r >= 0; r--) for (let c = 0; c <= cap; c++) out.push([r, c]); return out; };
  const fillN = () => items.length * (cap + 1);
  const total = () => fillN() + items.length;
  function greedy() {
    const idx = items.map((_, i) => i).sort((a, b) => items[b].v - items[a].v || items[a].w - items[b].w);
    let left = cap; const pick = [];
    for (const i of idx) if (items[i].w <= left) { pick.push(i); left -= items[i].w; }
    return pick.sort((a, b) => a - b);
  }

  // ---------- actions ----------
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function edited() { k = 0; msg = ''; stop(); draw(); }
  function step() { if (k < total()) { k++; msg = ''; } if (k >= total()) stop(); draw(); }
  function play() {
    if (timer) { stop(); draw(); return; }
    if (k >= total()) k = 0;
    timer = setInterval(step, Math.round(1500 / speed));
    draw();
  }
  function bumpW(d) { const it = items[sel]; it.w = Math.max(1, Math.min(6, it.w + d)); edited(); }
  function bumpV(d) { const it = items[sel]; it.v = Math.max(1, Math.min(9, it.v + d)); edited(); }
  function bumpCap(d) { cap = Math.max(1, Math.min(8, cap + d)); edited(); }
  function random() {
    items.forEach(it => { it.w = rnd(1, K.key === 'van' ? 4 : 3); it.v = rnd(1, 9); });
    cap = K.key === 'van' ? rnd(4, 7) : rnd(3, 5);
    edited();
  }
  function guess(take) {
    if (k >= fillN()) return;
    const { V, T } = solve(), [r, c] = cells()[k], it = items[r];
    const leave = V[r + 1][c], tk = it.w <= c ? it.v + V[r + 1][c - it.w] : null;
    if (take === T[r][c] || tk === leave) {
      msg = tk === leave ? `Yes! Both give ${leave} coins. When they are equal, this table marks Leave.` : take ?`Yes! Take gives ${tk}, more than Leave (${leave}).`
        : tk == null ? `Yes! ${it.n} does not fit in ${c}, so we leave it.` : `Yes! Leave gives ${leave}, Take gives ${tk}. Keep ${leave}.`;
      msgOk = true; k++;
    } else {
      msg = tk == null ? `Not this time: ${it.n} needs ${it.w}, only ${c} left. It cannot fit.`
        : `Not this time: compare Leave = ${leave} with Take = ${it.v} + ${V[r + 1][c - it.w]} = ${tk}.`;
      msgOk = false;
    }
    draw();
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 420', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(key => { const b = btn(CASES[key].label, () => { load(key); draw(); }); b.dataset.k = key; return b; });
  const selLabel = h('span', { class: 'sim-pill' });
  const capLabel = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const stepBtn = btn('Step ›', step, 'go');
  const playBtn = btn('▶ Play', play);
  const spd = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 7rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); timer = setInterval(step, Math.round(1500 / speed)); } } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const wBtns = [btn('− weight', () => bumpW(-1)), btn('+ weight', () => bumpW(1))];

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: fill the table backward'),
    h('p', { class: 'sub' }, 'Each cell keeps the best future earnings. Fill it backward with Step, then trace the winning choices forward.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
        svg,
        h('div', { class: 'sim-row' }, pill('T = Take', C.green), pill('L = Leave', C.muted), pill('gold = winning trace', GOLD), counter),
        h('div', { class: 'sim-row' }, stepBtn, playBtn, h('span', { style: { color: C.muted } }, 'speed'), spd),
        h('div', { class: 'sim-row' }, btn('Fill all', () => { k = total(); stop(); msg = ''; draw(); }), btn('Reset table', () => { k = 0; stop(); msg = ''; draw(); })),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' }, ...wBtns, btn('− coins', () => bumpV(-1)), btn('+ coins', () => bumpV(1)),
          btn('Next ›', () => { sel = (sel + 1) % items.length; draw(); })),
        h('div', { class: 'sim-row' }, capLabel, btn('− capacity', () => bumpCap(-1)), btn('+ capacity', () => bumpCap(1))),
        h('div', { class: 'sim-row' }, btn('Random data', random), btn('Start again', () => { load(K.key); draw(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Van: press Step, Play or Fill all until the table is full and the winning parcels are traced.',
      check: st => st.key === 'van' && st.video && st.done,
      why: 'Seven coins: A and B together (3 + 4) beat C alone (6). The table compares totals, not single parcels.' },
    { text: 'Van: change the capacity to 4, fill and trace the table. Which parcels win now?',
      check: st => st.key === 'van' && st.itemsVideo && st.cap === 4 && st.done,
      why: 'A and B need 5 units, so they no longer fit together. C alone, with 6 coins, is now the best load.' },
    { text: 'Van, capacity 5: change one parcel’s earnings so that C alone becomes the best load. Trace it to check.',
      check: st => st.key === 'van' && st.cap === 5 && st.wVideo && st.load === 'C' && st.done,
      why: 'Now C alone earns at least as much as A and B together, so leaving A and B and taking C wins.' },
    { text: 'Workshop: change one number so that the worker completes both jobs. Trace it to check.',
      check: st => st.key === 'shop' && st.load === 'Small+Large' && st.done,
      why: 'Both jobs fit once their total time is not more than the hours available, and then both earn money.' },
  ]);

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.1 : 1, SM = NARROW ? 13 : 15;
  const T = (x, y, str, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, str);

  function draw() {
    const n = items.length, { V, T: TK, path } = solve(), list = cells(), FN = fillN(), TOT = total();
    k = Math.min(k, TOT); sel = Math.min(sel, n - 1);
    const filled = i => i < k; // index in fill order
    const idxOf = (r, c) => (n - 1 - r) * (cap + 1) + c;
    const traced = Math.max(0, k - FN);
    const cur = k > 0 && k <= FN ? list[k - 1] : null;
    const loadNow = path.slice(0, traced).filter(p => p.take).map(p => p.r);
    const kids = [];

    // --- van / workday picture ---
    const slotW = Math.min(56, (VW - 140) / cap), vx = 16, vy = 30, vh = 56;
    const bodyW = cap * slotW + 16;
    const used = loadNow.reduce((a, r) => a + items[r].w, 0);
    kids.push(T(vx, 20, K.key === 'van' ? `Van: ${cap} ${un(cap)} of space, ${used} used` : `Workday: ${cap} ${un(cap)}, ${used} used`,
      { anchor: 'start', font: SANS, weight: 700, size: 15, fill: C.cyan }));
    kids.push(s('rect', { x: vx, y: vy, width: bodyW, height: vh, rx: 8, fill: C.bg, stroke: '#8fa0c8', 'stroke-width': 2 }));
    if (K.key === 'van') {
      kids.push(s('path', { d: `M${vx + bodyW} ${vy + 14} h30 l18 18 v${vh - 32} h-48 z`, fill: '#18213a', stroke: '#8fa0c8', 'stroke-width': 2 }),
        s('circle', { cx: vx + 26, cy: vy + vh + 6, r: 9, fill: '#26305a', stroke: '#8fa0c8', 'stroke-width': 2 }),
        s('circle', { cx: vx + bodyW + 20, cy: vy + vh + 6, r: 9, fill: '#26305a', stroke: '#8fa0c8', 'stroke-width': 2 }));
    }
    for (let i = 0; i < cap; i++) kids.push(s('rect', { x: vx + 8 + i * slotW + 2, y: vy + 8, width: slotW - 4, height: vh - 16, rx: 5, fill: 'none', stroke: '#344264', 'stroke-dasharray': '4 4' }));
    let px = vx + 8;
    loadNow.forEach(r => {
      const it = items[r], wd = it.w * slotW;
      kids.push(s('rect', { x: px + 2, y: vy + 8, width: wd - 4, height: vh - 16, rx: 6, fill: COLS[r], 'fill-opacity': .85 }),
        T(px + wd / 2, vy + vh / 2 + 6, it.n, { fill: '#06202a', weight: 700, size: 16, font: SANS }));
      px += wd;
    });
    const left = cap - used;
    kids.push(T(vx + bodyW + (K.key === 'van' ? 62 : 14), vy + vh / 2 + 4, `${left}`, { anchor: 'start', fill: C.amber, weight: 700, size: 26 }),
      T(vx + bodyW + (K.key === 'van' ? 62 : 14), vy + vh / 2 + 22, 'left', { anchor: 'start', fill: C.amber, size: SM, font: SANS }));

    // parcel cards
    const cy0 = 112, chH = 62, gap = 8, avail = VW - 32 - gap * (n - 1), minW = NARROW ? 76 : 92;
    let ws = items.map(it => Math.max(minW, it.w * slotW));
    const sum = ws.reduce((a, b) => a + b, 0);
    // too wide: every card keeps minW, the rest of the room is shared by weight
    if (sum > avail) { const extra = Math.max(0, avail - n * minW), ex = ws.map(x => x - minW), es = ex.reduce((a, b) => a + b, 0) || 1; ws = ex.map(x => minW + x * extra / es); }
    let cx = 16;
    items.forEach((it, r) => {
      const inVan = loadNow.includes(r), on = r === sel;
      const g = s('g', { style: 'cursor:pointer' });
      g.append(s('rect', { x: cx, y: cy0, width: ws[r], height: chH, rx: 8, fill: inVan ? C.bg : COLS[r], 'fill-opacity': inVan ? 1 : .22,
        stroke: on ? C.pink : COLS[r], 'stroke-width': on ? 3.5 : 2, 'stroke-dasharray': inVan ? '5 4' : null }),
      T(cx + ws[r] / 2, cy0 + 20, it.n, { fill: COLS[r], weight: 700, size: 16, font: SANS }),
      T(cx + ws[r] / 2, cy0 + 39, `${it.w} ${un(it.w)}`, { size: SM }),
      T(cx + ws[r] / 2, cy0 + 57, `${it.v} coins`, { size: SM, fill: C.amber }));
      g.addEventListener('click', () => { sel = r; draw(); });
      kids.push(g);
      cx += ws[r] + gap;
    });

    // --- table ---
    const TY = cy0 + chH + 30, LW = NARROW ? 70 : 118, RH = 44, cw = (VW - LW - 8) / (cap + 1);
    kids.push(T(LW - 8, TY - 8, 'capacity', { anchor: 'end', size: SM, fill: C.muted, font: SANS }));
    for (let c = 0; c <= cap; c++) kids.push(T(LW + c * cw + cw / 2, TY - 8, c, { fill: C.cyan, weight: 700, size: 15 }));
    const readA = cur ? [cur[0] + 1, cur[1]] : null;
    const readB = cur && items[cur[0]].w <= cur[1] ? [cur[0] + 1, cur[1] - items[cur[0]].w] : null;
    for (let r = 0; r <= n; r++) {
      const y = TY + r * RH;
      const lab = r < n ? items[r].n : 'none left';
      kids.push(T(LW - 8, y + RH / 2 + 5, lab, { anchor: 'end', size: r < n ? 15 : SM, weight: 700, font: SANS, fill: r < n ? COLS[r] : C.muted }));
      for (let c = 0; c <= cap; c++) {
        const x = LW + c * cw;
        const isFilled = r === n || filled(idxOf(r, c));
        const onPath = r < n && path.slice(0, traced).some(p => p.r === r && p.c === c);
        const isCur = cur && cur[0] === r && cur[1] === c;
        const isA = readA && readA[0] === r && readA[1] === c, isB = readB && readB[0] === r && readB[1] === c;
        const stroke = onPath ? GOLD : isCur ? C.pink : isB ? C.amber : isA ? C.cyan : '#344264';
        kids.push(s('rect', { x: x + 2, y: y + 2, width: cw - 4, height: RH - 4, rx: 6, fill: isCur ? '#2a1830' : C.bg, stroke, 'stroke-width': stroke === '#344264' ? 1 : 3 }));
        if (isFilled) {
          const tk = r < n && TK[r][c];
          kids.push(T(x + cw / 2, y + (r < n ? 24 : 28), V[r][c], { weight: 700, size: 18, fill: onPath ? GOLD : r === n ? C.muted : C.ink }));
          if (r < n) kids.push(T(x + cw / 2, y + (NARROW ? 38 : 39), cw < 46 ? (tk ? 'T' : 'L') : (tk ? 'Take' : 'Leave'), { size: SM, fill: tk ? C.green : C.muted, font: SANS }));
        }
      }
    }
    if (traced > 0) {
      for (let j = 0; j < traced - 1; j++) {
        const a = path[j], b = path[j + 1];
        kids.push(s('line', { x1: LW + a.c * cw + cw / 2, y1: TY + a.r * RH + RH - 2, x2: LW + b.c * cw + cw / 2, y2: TY + b.r * RH + 2, stroke: GOLD, 'stroke-width': 2.5 }));
      }
    }
    const VH = TY + (n + 1) * RH + 8;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(...kids);

    // --- formula box ---
    const lines = [];
    const best = V[0][cap];
    if (k === 0) {
      lines.push([`Row "none left": no ${K.things} remain.`, C.muted], 'Every cell = 0: nothing more to earn.', 'Press "Step" to fill the next row,', `starting with ${items[n - 1].n}.`);
    } else if (k <= FN) {
      const [r, c] = cur, it = items[r], below = V[r + 1];
      lines.push([`Just filled: ${it.n}, capacity ${c}  (${it.w} ${un(it.w)}, ${it.v} coins)`, C.cyan]);
      if (it.w > c) {
        lines.push([`${it.n} needs ${it.w}, only ${c} left: cannot fit.`, C.pink], `Leave: copy the value below = ${below[c]}`, [`Write ${V[r][c]}, mark Leave`, C.green]);
      } else {
        const tk = it.v + below[c - it.w], lv = below[c];
        lines.push([`Leave ${it.n}: value below at ${c} = ${lv}`, C.cyan],
          [`Take ${it.n}: ${c} − ${it.w} = ${c - it.w} ${un(c - it.w)} left`, C.amber],
          [`  ${it.v} + value below at ${c - it.w} = ${it.v} + ${below[c - it.w]} = ${tk}`, C.amber],
          tk > lv ? [`${tk} > ${lv}: write ${tk}, mark Take`, C.green]
            : tk === lv ? [`${tk} = ${lv}: equal, write ${lv}, mark Leave`, C.green] : [`${lv} > ${tk}: write ${lv}, mark Leave`, C.green]);
      }
      if (k === FN) lines.push(' ', [`Start cell (${items[0].n}, ${cap}): best = ${best} coins`, GOLD], 'Now Step traces the choices forward.');
    } else {
      lines.push([`Trace from ${items[0].n}, capacity ${cap}:`, GOLD]);
      path.slice(0, traced).forEach(p => {
        const it = items[p.r];
        lines.push(p.take ? [`${it.n}, cap ${p.c}: Take → ${p.c} − ${it.w} = ${p.c - it.w} left`, C.green] : [`${it.n}, cap ${p.c}: Leave → ${p.c} left`, C.muted]);
      });
      if (traced === n) {
        const ld = path.filter(p => p.take).map(p => items[p.r]);
        lines.push(' ');
        if (!ld.length) lines.push([`Nothing fits: 0 coins.`, C.pink]);
        else {
          const tw = ld.reduce((a, it) => a + it.w, 0), tv = ld.reduce((a, it) => a + it.v, 0);
          const many = ld.length > 1;
          lines.push(`${K.wName}: ${many ? ld.map(it => it.w).join(' + ') + ' = ' : ''}${tw} ≤ ${cap}`,
            [`coins: ${many ? ld.map(it => it.v).join(' + ') + ' = ' : ''}${tv}`, GOLD], [`Load ${ld.map(it => it.n).join(' and ')}: ${tv} coins`, C.green]);
        }
      }
    }
    fbox(box, lines);

    if (k >= TOT) {
      const g = greedy(), gv = g.reduce((a, i) => a + items[i].v, 0);
      note.textContent = `Highest earnings first would load ${g.length ? g.map(i => items[i].n).join(' + ') : 'nothing'} = ${gv} coins. ` +
        (gv < best ? `Worse than ${best}! The table looks at future choices.` : `Here it also gets ${best}, but not always.`);
    } else if (k >= FN) note.textContent = 'Values were found backward. Now trace forward: follow Take or Leave from the start cell.';
    else note.textContent = 'Leave = value below at the same capacity. Take = earnings + value below at the reduced capacity. Keep the larger.';

    // --- controls ---
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === K.key ? 'go' : 'ghost'); });
    const it = items[sel];
    selLabel.textContent = `${K.thing[0].toUpperCase() + K.thing.slice(1)} ${it.n}: ${it.w} ${un(it.w)}, ${it.v} coins`;
    selLabel.style.color = COLS[sel]; selLabel.style.borderColor = COLS[sel];
    wBtns[0].textContent = `− ${K.wName}`; wBtns[1].textContent = `+ ${K.wName}`;
    capLabel.textContent = `${K.capName}: ${cap}`;
    counter.textContent = k <= FN ? `CELL ${k} OF ${FN}` : `TRACE ${traced} OF ${n}`;
    stepBtn.disabled = k >= TOT; stepBtn.style.opacity = stepBtn.disabled ? .45 : 1;
    playBtn.textContent = timer ? '❚❚ Pause' : '▶ Play';

    if (k < FN && !timer) {
      const [r, c] = list[k];
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess the next cell (${items[r].n}, capacity ${c}): Take or Leave?`),
        btn('Take', () => guess(true)), btn('Leave', () => guess(false)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    const wVideo = items.every((x, i) => x.w === K.items[i].w);
    const itemsVideo = wVideo && items.every((x, i) => x.v === K.items[i].v);
    chal.update({ key: K.key, video: isVideo(), itemsVideo, wVideo, cap, done: k >= TOT,
      load: path.filter(p => p.take).map(p => items[p.r].n).join('+') });
  }

  load('van');
  draw();
  return () => stop();
}
