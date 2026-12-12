// V65 Try it: when to replace the van.
// The learner changes the price, the two upkeep payments, the two resale prices and the discount rate.
// Two timelines show every payment (red, down) and resale (green, up). "Next step" walks the method
// like the video: simple count, discount to today, totals today, annuity factors, equal annual cost.
// A guess, a random case and four self-checking challenges complete it.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, fmt, challenges } = kit;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const GOLD = '#ffd166', RED = '#ff6b81', GREY = '#8b9bd0';
  const CASES = {
    van: { label: 'Delivery van (video)', thing: 'van', P: 100, u1: 6, u2: 18, s1: 80, s2: 60, i: 10 },
    cart: { label: 'Market cart (video)', thing: 'cart', P: 50, u1: 1, u2: 3, s1: 40, s2: 40, i: 10 },
  };
  const STEPS = ['Count the coins', 'Discount to today', 'Totals in today\'s coins', 'Annuity factors', 'Equal annual cost'];
  let key = 'van', v = {}, stage = 0, msg = '', msgOk = true;
  const load0 = k => { key = k; const c = CASES[k]; v = { P: c.P, u1: c.u1, u2: c.u2, s1: c.s1, s2: c.s2, i: c.i }; };
  load0('van');

  // ---------- maths ----------
  const r2 = x => Math.round(x * 100) / 100;
  const ex = (x, d) => Math.abs(x * 10 ** d - Math.round(x * 10 ** d)) < 1e-6;
  const n2 = x => fmt(r2(x));                       // 67.27
  const n5 = x => String(Math.round(x * 1e5) / 1e5); // 0.90909
  const inw = x => (x >= 0 ? `${x} received` : `${-x} paid`);
  const eq2 = x => (ex(x, 2) ? '=' : '≈'), eq5 = x => (ex(x, 5) ? '=' : '≈');
  function calc() {
    const g = 1 + v.i / 100, g2 = g * g;
    const simple1 = v.P + v.u1 - v.s1, simple2 = (v.P + v.u1 + v.u2 - v.s2) / 2;
    const in1 = v.s1 - v.u1, in1T = in1 / g, pv1 = v.P - in1T;
    const up1T = v.u1 / g, in2 = v.s2 - v.u2, in2T = in2 / g2, pv2 = v.P + up1T - in2T;
    const f1 = 1 / g, f2a = 1 / g2, af2 = f1 + f2a;
    return { g, g2, simple1, simple2, in1, in1T, pv1, up1T, in2, in2T, pv2, f1, f2a, af2, e1: pv1 / f1, e2: pv2 / af2 };
  }
  const gStr = () => fmt(Math.round((1 + v.i / 100) * 1e4) / 1e4), g2Str = () => fmt(Math.round((1 + v.i / 100) ** 2 * 1e4) / 1e4);

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 540', role: 'img', 'aria-label': 'Cash flow timelines and yearly cost bars' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => load(k)); b.dataset.k = k; return b; });
  const steppers = [];
  function stepper(name, col, field, step, min, max) {
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color: col } }, name);
    const val = h('span', { class: 'sim-pill', style: { color: col, borderColor: col, minWidth: '3.2rem', textAlign: 'center', fontSize: '1.05rem' } });
    const set = d => { v[field] = Math.max(min, Math.min(max, v[field] + d)); edited(); };
    const minus = btn(`−${step}`, () => set(-step)), plus = btn(`+${step}`, () => set(step));
    for (const b of [minus, plus]) b.style.minWidth = '52px';
    steppers.push(() => { val.textContent = field === 'i' ? `${v.i}%` : String(v[field]); });
    return h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus));
  }
  const counter = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber, fontSize: '1rem' } });
  const nextBtn = btn('Next step ›', () => { stage = Math.min(4, stage + 1); draw(); }, 'go');
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: replace every year or keep two years?'),
    h('p', { class: 'sub' }, 'Red arrows are money paid, green arrows are money from the sale. Change the numbers and walk through the steps.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns),
          svg,
          h('div', { class: 'sim-row' }, pill('↓ paid', RED), pill('↑ resale', C.green), pill('● equal yearly coin', GOLD)),
          h('div', { class: 'sim-row' }, btn('‹ Back', () => { stage = Math.max(0, stage - 1); draw(); }), nextBtn,
            btn('Show all', () => { stage = 4; draw(); }), counter),
          guessRow, guessFb),
        h('div', { class: 'sim-card' },
          stepper('Price today', RED, 'P', 5, 0, 400),
          stepper('Upkeep, end of year 1', RED, 'u1', 1, 0, 200),
          stepper('Upkeep, end of year 2', RED, 'u2', 1, 0, 200),
          stepper('Resale after 1 year', C.green, 's1', 5, 0, 400),
          stepper('Resale after 2 years', C.green, 's2', 5, 0, 400),
          stepper('Discount rate', C.cyan, 'i', 1, 0, 30),
          h('div', { class: 'sim-row' }, btn('New random case', random), btn('Start again', () => load(key))))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const same = (st, fields) => fields.every(f => st[f] === CASES[st.key][f]);
  const chal = challenges(ch, [
    { text: 'Van: set the discount rate to 0%. Do the yearly costs now match the simple count, 26 and 32?',
      check: st => st.key === 'van' && same(st, ['P', 'u1', 'u2', 's1', 's2']) && st.i === 0,
      why: 'At 0% money does not grow, so every factor is 1 and a coin later is worth a coin today.' },
    { text: 'Van: change any numbers so that keeping the van two years costs less per year.',
      check: st => st.key === 'van' && r2(st.e2) < r2(st.e1),
      why: 'Now the second year adds less cost than buying a new van again, so keeping it wins.' },
    { text: 'Market cart, video numbers: raise only the year-two upkeep until replacing every year wins.',
      check: st => st.key === 'cart' && same(st, ['P', 'u1', 's1', 's2', 'i']) && r2(st.e1) < r2(st.e2),
      why: 'A big upkeep bill in year two makes the second year costly, so a fresh cart every year is cheaper.' },
    { text: 'Van, video numbers: change only the resale after two years so both plans cost the same per year.',
      check: st => st.key === 'van' && same(st, ['P', 'u1', 'u2', 's1', 'i']) && Math.abs(st.e1 - st.e2) < 0.005,
      why: 'At 70 coins resale, keeping two years also costs 36 per year, so both plans are equally good.' },
  ]);
  ch.addEventListener('click', () => draw());

  // ---------- actions ----------
  function load(k) { load0(k); stage = 0; msg = ''; draw(); }
  function edited() { msg = ''; draw(); }
  function random() {
    v.P = rnd(8, 30) * 5; v.u1 = rnd(1, 15); v.u2 = v.u1 + rnd(2, 25);
    v.s1 = Math.round(v.P * rnd(50, 90) / 500) * 5; v.s2 = Math.round(v.s1 * rnd(40, 95) / 500) * 5; v.i = rnd(3, 15);
    stage = 0; edited();
  }
  function guess(g) {
    const c = calc(), a = r2(c.e1), b = r2(c.e2), truth = a === b ? 'same' : a < b ? 'one' : 'two';
    const txt = `every year ${n2(c.e1)}, two years ${n2(c.e2)} coins per year`;
    if (g === truth) { msgOk = true; msg = `Yes! In today's coins: ${txt}.`; }
    else { msgOk = false; msg = `Not this time. In today's coins: ${txt}.`; }
    stage = 4; draw();
  }

  // ---------- geometry ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, F = NARROW ? 1.15 : 1;
  const XD = NARROW ? [64, 218, 360] : [130, 390, 640];
  const AX = [112, 332], BT = 462, VH = BT + 104;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 13) * F, 'font-weight': o.weight || 400,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || SANS,
  }, str);

  function draw() {
    const c = calc(), k = [];
    const m = Math.max(v.P, v.u1, v.u2, v.s1, v.s2, 1), len = a => 14 + 52 * Math.abs(a) / m;
    const arrow = (x, y0, amt, up, col, label) => {
      if (amt === 0) return;
      const L = len(amt), y1 = up ? y0 - L : y0 + L, dir = up ? -1 : 1, AH = 9;
      k.push(s('line', { x1: x, x2: x, y1: y0, y2: y1 - dir * AH, stroke: col, 'stroke-width': 4 }),
        s('polygon', { points: `${x},${y1} ${x - 7},${y1 - dir * AH} ${x + 7},${y1 - dir * AH}`, fill: col }),
        T(x, up ? y1 - 6 : y1 + 16 * F, label, { size: 14, weight: 700, fill: col, font: MONO }));
    };
    const plans = [
      { name: 'Replace every year', years: 1, flows: [[0, -v.P], [1, -v.u1], [1, v.s1]] },
      { name: 'Keep two years', years: 2, flows: [[0, -v.P], [1, -v.u1], [2, -v.u2], [2, v.s2]] },
    ];
    plans.forEach((p, pi) => {
      const y = AX[pi], xEnd = XD[p.years];
      k.push(T(10, y - 90, p.name, { size: 15, weight: 700, anchor: 'start', fill: pi ? C.violet : C.cyan }));
      k.push(s('line', { x1: XD[0] - 30, x2: xEnd + 26, y1: y, y2: y, stroke: C.muted, 'stroke-width': 2 }));
      for (let t = 0; t <= p.years; t++) {
        k.push(s('line', { x1: XD[t], x2: XD[t], y1: y - 6, y2: y + 6, stroke: C.muted, 'stroke-width': 2 }));
        k.push(T(XD[t], y + 104, t === 0 ? 'today' : NARROW ? `year ${t}` : `end of year ${t}`, { size: 12, fill: C.muted, font: MONO }));
      }
      if (p.years === 2) k.push(T(XD[1], y - 14, 'no sale', { size: 12, fill: C.muted, font: MONO }));
      p.flows.forEach(([t, a]) => {
        const both = p.flows.filter(f => f[0] === t).length > 1;
        const x = XD[t] + (both ? (a > 0 ? -16 : 16) : 0);
        arrow(x, y, a, a > 0, a > 0 ? C.green : RED, (a > 0 ? '+' : '−') + Math.abs(a));
      });
      if (stage >= 1) for (let t = 1; t <= p.years; t++) {
        const mx = (XD[t - 1] + XD[t]) / 2, w = 52 * F;
        k.push(s('rect', { x: mx - w / 2, y: y - 26, width: w, height: 20, rx: 10, fill: C.bg, stroke: C.cyan, 'stroke-width': 1.5 }),
          T(mx, y - 11, `÷${gStr()}`, { size: 12, weight: 700, fill: C.cyan, font: MONO }));
      }
      if (stage >= 3) for (let t = 1; t <= p.years; t++) {
        k.push(s('circle', { cx: XD[t] - 38, cy: y, r: 9, fill: GOLD, stroke: C.bg, 'stroke-width': 2 }));
      }
    });

    // bars: cost per year
    const vals = [[c.simple1, c.e1], [c.simple2, c.e2]];
    const top = Math.max(1, ...vals.flat());
    // a negative cost (the shop gains money) gets no bar, only its number
    const bx0 = NARROW ? 112 : 170, bx1 = VW - 80, BW = x => Math.max(2, Math.max(0, x) / top * (bx1 - bx0));
    k.push(T(10, BT - 8, stage >= 4 ? 'Cost per year (gold = in today\'s coins)' : 'Cost per year, simple count', { size: 14, weight: 700, anchor: 'start' }));
    const win = r2(c.e1) === r2(c.e2) ? -1 : r2(c.e1) < r2(c.e2) ? 0 : 1;
    ['Every year', 'Two years'].forEach((nm, j) => {
      const y = BT + 10 + j * 46, [sv, ev] = vals[j];
      k.push(T(bx0 - 8, y + 21, nm, { size: 14, weight: 650, anchor: 'end', fill: j ? C.violet : C.cyan }));
      if (stage >= 4) {
        k.push(s('rect', { x: bx0, y, width: BW(ev), height: 22, rx: 5, fill: GOLD, 'fill-opacity': win === j ? 0.95 : 0.55 }),
          s('rect', { x: bx0, y: y + 25, width: BW(sv), height: 7, rx: 3, fill: GREY, 'fill-opacity': 0.6 }),
          T(bx0 + BW(ev) + 6, y + 17, `${n2(ev)}${win === j ? ' ✓' : ''}`, { size: 14, weight: 700, fill: GOLD, anchor: 'start', font: MONO }));
      } else {
        k.push(s('rect', { x: bx0, y, width: BW(sv), height: 22, rx: 5, fill: GREY, 'fill-opacity': 0.8 }),
          T(bx0 + BW(sv) + 6, y + 17, n2(sv), { size: 14, weight: 700, fill: GREY, anchor: 'start', font: MONO }));
      }
    });
    svg.replaceChildren(...k);

    // ---------- formula box ----------
    const g = gStr(), g2 = g2Str(), L = [[`Step ${stage + 1}: ${STEPS[stage]}`, C.amber]];
    const A = [['Every year (one-year cycle)', C.cyan]], B = [['Keep two years (two-year cycle)', C.violet]];
    A.push(`  simple: (${v.P} + ${v.u1} − ${v.s1}) ÷ 1 = ${n2(c.simple1)}`);
    B.push(`  simple: (${v.P} + ${v.u1} + ${v.u2} − ${v.s2}) ÷ 2 = ${n2(c.simple2)}`);
    if (stage >= 1) {
      A.push(`  year 1: ${v.s1} − ${v.u1} = ${inw(c.in1)}`, `    ${c.in1} ÷ ${g} ${eq2(c.in1T)} ${n2(c.in1T)} today`);
      B.push(`  year 1 upkeep: ${v.u1} ÷ ${g} ${eq2(c.up1T)} ${n2(c.up1T)}`,
        `  year 2: ${v.s2} − ${v.u2} = ${inw(c.in2)}`, `    ${c.in2} ÷ ${g2} ${eq2(c.in2T)} ${n2(c.in2T)} today`);
    }
    if (stage >= 2) {
      A.push([`  today: ${v.P} − ${n2(c.in1T)} ${ex(c.in1T, 2) ? eq2(c.pv1) : '≈'} ${n2(c.pv1)}`, C.cyan]);
      B.push([`  today: ${v.P} + ${n2(c.up1T)} − ${n2(c.in2T)} ${ex(c.up1T, 2) && ex(c.in2T, 2) ? eq2(c.pv2) : '≈'} ${n2(c.pv2)}`, C.violet]);
    }
    if (stage >= 3) {
      A.push(`  factor: 1 ÷ ${g} ${eq5(c.f1)} ${n5(c.f1)}`);
      B.push(`  factor: ${n5(c.f1)} + 1 ÷ ${g2}`, `        ${eq5(c.af2)} ${n5(c.af2)}`);
    }
    if (stage >= 4) {
      A.push([`  per year: ${n2(c.pv1)} ÷ ${n5(c.f1)} ${ex(c.pv1, 2) && ex(c.f1, 5) ? eq2(c.e1) : '≈'} ${n2(c.e1)}`, GOLD]);
      B.push([`  per year: ${n2(c.pv2)} ÷ ${n5(c.af2)} ${ex(c.pv2, 2) && ex(c.af2, 5) ? eq2(c.e2) : '≈'} ${n2(c.e2)}`, GOLD]);
    }
    L.push(...A, ' ', ...B);
    if (stage >= 2) L.push(' ', ['We use the full values and round only the answers.', C.muted]);
    if (stage >= 4) L.push(' ', [win < 0 ? 'Both plans cost the same per year.' : `Lower cost per year: ${win === 0 ? 'replace every year' : 'keep two years'}`, C.green]);
    fbox(box, L);
    note.textContent = [
      'First count the coins without time: paid minus resale, divided by the years.',
      `Money one year away: divide by ${g}. Two years away: divide by ${g} × ${g} = ${g2}.`,
      'Now each cycle total is in today\'s coins. The two-year total covers more years, so do not compare totals.',
      `The annuity factor is what 1 coin paid at each year-end is worth today. Two years: ${n5(c.af2)}${v.i ? ', not 2' : ''}.`,
      v.i === 0
        ? 'At 0%, dividing by 2 is right: money keeps the same value, so the factor is exactly 2.'
        : `Common mistake: ${n2(c.pv2)} ÷ 2 = ${n2(c.pv2 / 2)}. Dividing by 2 counts both payments at full value today.`,
    ][stage];

    // ---------- controls ----------
    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === key ? 'go' : 'ghost'); });
    steppers.forEach(f => f());
    counter.textContent = `STEP ${stage + 1} OF 5`;
    nextBtn.disabled = stage >= 4; nextBtn.style.opacity = stage >= 4 ? 0.45 : 1;
    guessRow.replaceChildren(
      h('span', { style: { fontWeight: 650 } }, 'Predict: which plan costs less per year in today\'s coins?'),
      btn('Every year', () => guess('one')), btn('Two years', () => guess('two')), btn('Same', () => guess('same')));
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ key, ...v, e1: c.e1, e2: c.e2 });
  }

  draw();
  return () => {};
}
