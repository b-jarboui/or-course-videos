// V35 Try it: crashing the critical path.
// The learner taps a job, buys one day at a time, and watches both paths, the opening day
// and the extra cost change at once. They can edit each rush quote, switch to the kitchen case,
// make random projects, and solve challenges that the sim checks itself.
export default function mount(root, kit) {
  const { h, s, C, btn, fbox, rnd, pill, challenges } = kit;
  const RED = '#ff4d6d', DARK = '#06202a', SOFT = '#b2bdd9';

  const LAB = {
    unit: 'day', units: 'days', paths: ['Wiring path', 'Bench path'],
    done: n => `The lab opens on day ${n}`, flag: n => `OPENS DAY ${n}`, was: n => `was day ${n}`,
    jobs: [
      { name: 'Layout', col: C.amber, days: 2, cut: 1, price: 9 },
      { name: 'Wiring', col: C.cyan, days: 4, cut: 2, price: 6 },
      { name: 'Benches', col: C.green, days: 3, cut: 1, price: 4 },
      { name: 'Inspection', col: C.violet, days: 1, cut: 0, price: 5 }]
  };
  const KITCHEN = {
    unit: 'hour', units: 'hours', paths: ['Soup path', 'Cake path'],
    done: n => `The meal is ready after ${n} hours`, flag: n => `READY AFTER ${n} H`, was: n => `was ${n} h`,
    jobs: [
      { name: 'Shopping', col: C.amber, days: 2, cut: 1, price: 8 },
      { name: 'Soup', col: '#fb923c', days: 3, cut: 2, price: 5 },
      { name: 'Cake', col: C.pink, days: 2, cut: 1, price: 2 },
      { name: 'Serving', col: '#2dd4bf', days: 1, cut: 0, price: 5 }]
  };
  const RANDOM = { ...LAB };

  let CS = LAB, J = [], sel = 1, hist = [], random = false;
  function load(cs, jobs) {
    CS = cs; J = (jobs || cs.jobs).map(j => ({ ...j, bought: 0 })); hist = []; sel = 1;
  }
  load(LAB);

  // ---------- maths ----------
  const dur = j => j.days - j.bought;
  const lensOf = ds => [ds[0] + ds[1] + ds[3], ds[0] + ds[2] + ds[3]];
  const openOf = ds => Math.max(...lensOf(ds));
  const openNow = () => openOf(J.map(dur));
  const un = n => (n === 1 ? CS.unit : CS.units);
  const paid = () => J.reduce((a, j) => a + j.bought * j.price, 0);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function cheapest(target, base) {
    let best = null;
    const b = [0, 0, 0, 0];
    const rec = i => {
      if (i === 4) {
        if (openOf(J.map((j, k) => j.days - b[k])) <= target) {
          const cost = b.reduce((a, x, k) => a + x * J[k].price, 0), n = b.reduce((a, x) => a + x, 0);
          if (!best || cost < best.cost || (cost === best.cost && n < best.n)) best = { cost, n, b: b.slice() };
        }
        return;
      }
      for (let x = base[i]; x <= J[i].cut; x++) { b[i] = x; rec(i + 1); }
    };
    rec(0);
    return best;
  }
  const isVideoLab = () => CS === LAB && J.every((j, i) =>
    j.days === LAB.jobs[i].days && j.cut === LAB.jobs[i].cut && j.price === LAB.jobs[i].price);
  function syncHist() {
    J.forEach((j, k) => {
      let c = hist.filter(x => x === k).length;
      for (let i = hist.length - 1; i >= 0 && c > j.bought; i--) if (hist[i] === k) { hist.splice(i, 1); c--; }
    });
  }

  // ---------- DOM ----------
  const svg = s('svg', { viewBox: '0 0 700 322', style: 'touch-action: manipulation' });
  const msg = h('div', { style: { marginTop: '.8rem', fontWeight: 650, fontSize: '1.05rem', lineHeight: 1.45, minHeight: '1.5em' } });
  const say = (t, col = C.ink) => { msg.textContent = t; msg.style.color = col; };
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div'), qbox = h('div');
  const editHead = h('div', { style: { fontWeight: 700, marginTop: '.9rem' } });

  const jobBtns = [0, 1, 2, 3].map(k => btn('', () => pick(k)));
  const buyBtn = btn('', () => buy(), 'go');

  function stepper(key) {
    const lab = h('span', { style: { minWidth: '9.5rem', fontWeight: 600 } });
    const val = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const minus = btn('−', () => edit(key, -1)), plus = btn('+', () => edit(key, 1));
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, minus, val, plus), lab, val };
  }
  const stDays = stepper('days'), stCut = stepper('cut'), stPrice = stepper('price');

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: crash the critical path'),
    h('p', { class: 'sub' }, 'Tap a job, then press Buy. Buy one day at a time. Watch both paths and the opening day.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' }, svg,
          h('div', { class: 'sim-row' }, ...jobBtns),
          h('div', { class: 'sim-row' }, buyBtn, btn('Undo last buy', () => undo()),
            btn('Give back all', () => giveBack()), btn('Hint', () => hint(), 'ghost')),
          msg,
          h('div', { class: 'sim-row' },
            btn('Lab (video)', () => { random = false; load(LAB); say(`Lab from the video. ${CS.done(openNow())}. Tap a job, then buy 1 day.`, C.cyan); draw(); }),
            btn('Kitchen (video)', () => { random = false; load(KITCHEN); say(`Kitchen from the video. ${CS.done(openNow())}. Tap a job, then buy 1 hour.`, C.cyan); draw(); }),
            btn('New project (random)', () => randomProject()))),
        h('div', { class: 'sim-card' }, box, note)),
      h('div', {},
        h('div', { class: 'sim-card' }, ch),
        h('div', { class: 'sim-card' },
          pill('RUSH QUOTES', C.amber),
          h('div', { style: { marginTop: '.6rem' } }, qbox),
          editHead, stDays.row, stCut.row, stPrice.row),
        h('div', { class: 'sim-card' },
          pill('THE RULE', C.cyan),
          h('ol', { style: { margin: '.6rem 0 0', paddingLeft: '1.3rem', lineHeight: 1.6 } },
            h('li', {}, 'Find the critical path (the longest).'),
            h('li', {}, 'On it, find the cheapest day.'),
            h('li', {}, 'Buy one day. Then check both paths again.')))))));

  const chal = challenges(ch, [
    { text: 'Lab from the video: open the lab on day 6 for only 6 coins.',
      check: st => st.video && st.open === 6 && st.paid === 6,
      why: 'Yes! Wiring is on the critical path and costs 6 per day. Benches (4) would move nothing. Layout (9) costs more.' },
    { text: 'Now open the lab on day 5. Total extra cost: exactly 15 coins.',
      check: st => st.video && st.open === 5 && st.paid === 15,
      why: 'Right! 6 for wiring + 9 for layout. One layout day shortens both paths, so it beats wiring + benches (10).' },
    { text: 'Press “New project (random)”. Make it finish 2 days earlier, at the lowest possible price.',
      check: st => st.random && st.open === st.normal - 2 && st.paid === st.cheap,
      why: 'Great! You found the critical path, bought its cheapest day, and checked both paths after each buy.' },
  ]);

  // ---------- actions ----------
  function pick(k) {
    sel = k;
    const j = J[k];
    if (j.cut === 0) say(`${j.name}: cannot be crashed.`, SOFT);
    else if (j.bought >= j.cut) say(`${j.name}: ${dur(j)} ${un(dur(j))} now. Nothing more to buy here.`, SOFT);
    else say(`${j.name}: ${dur(j)} ${un(dur(j))} now. You can buy ${j.cut - j.bought} more, ${j.price} coins each.`, SOFT);
    draw();
  }

  function buy() {
    const j = J[sel];
    if (j.cut === 0) return say(`${j.name} cannot be crashed. Pick another job.`, C.amber);
    if (j.bought >= j.cut) return say(`${j.name} cannot get shorter. Its crew can save only ${j.cut} ${un(j.cut)}.`, C.amber);
    const before = lensOf(J.map(dur)), o1 = Math.max(...before);
    j.bought++; hist.push(sel);
    const o2 = openNow();
    if (o2 < o1) say(`Good buy! ${j.name} −1 ${CS.unit} for ${j.price} coins. ${CS.done(o2)}.`, C.green);
    else {
      const mine = sel === 1 ? 0 : 1, other = 1 - mine;
      if (before[mine] < o1) say(`Wasted ${j.price} coins! ${j.name} is not on the critical path, so nothing moved. ${CS.done(o2)}.`, RED);
      else say(`No change yet: the ${CS.paths[other].toLowerCase()} is still ${before[other]} ${un(before[other])}. Both paths are critical, so cut both.`, C.amber);
    }
    draw();
  }

  function undo() {
    while (hist.length) {
      const k = hist.pop();
      if (J[k].bought > 0) {
        J[k].bought--; sel = k;
        say(`Undone: ${J[k].name} is back to ${dur(J[k])} ${un(dur(J[k]))}. ${CS.done(openNow())}.`, C.violet);
        return draw();
      }
    }
    say('Nothing to undo yet.', SOFT);
  }

  function giveBack() {
    J.forEach(j => { j.bought = 0; }); hist = [];
    say(`All ${CS.units} given back. ${CS.done(openNow())}.`, C.violet);
    draw();
  }

  function hint() {
    const o = openNow(), base = J.map(j => j.bought);
    const best = cheapest(o - 1, base);
    if (!best) return say(`No more ${CS.units} can be bought. ${CS.done(o)}. That is the earliest possible.`, C.amber);
    const names = [];
    J.forEach((j, k) => { for (let x = base[k]; x < best.b[k]; x++) names.push(j.name); });
    say(`Hint: to gain 1 more ${CS.unit}, the cheapest is ${names.join(' + ')} (${best.cost - paid()} coins).`, C.amber);
  }

  function edit(key, d) {
    const j = J[sel];
    if (key === 'days') { j.days = clamp(j.days + d, 1, 9); j.cut = Math.min(j.cut, j.days - 1); }
    if (key === 'cut') j.cut = clamp(j.cut + d, 0, Math.min(4, j.days - 1));
    if (key === 'price') j.price = clamp(j.price + d, 1, 20);
    j.bought = Math.min(j.bought, j.cut);
    syncHist();
    say(`New quote for ${j.name}. Look at both paths again.`, C.violet);
    draw();
  }

  function randomProject() {
    let jobs, saves, d1, d2;
    do {
      const d0 = rnd(1, 3), d3 = rnd(1, 2);
      d1 = rnd(2, 6); d2 = rnd(2, 6);
      jobs = [
        { ...LAB.jobs[0], days: d0, cut: rnd(0, Math.min(2, d0 - 1)), price: rnd(5, 12) },
        { ...LAB.jobs[1], days: d1, cut: rnd(1, Math.min(3, d1 - 1)), price: rnd(2, 10) },
        { ...LAB.jobs[2], days: d2, cut: rnd(1, Math.min(3, d2 - 1)), price: rnd(2, 10) },
        { ...LAB.jobs[3], days: d3, cut: 0, price: 5 }];
      saves = openOf(jobs.map(j => j.days)) - openOf(jobs.map(j => j.days - j.cut));
    } while (saves < 2 || d1 === d2);
    random = true; load(RANDOM, jobs);
    say(`New random project. ${CS.done(openNow())}. First find the critical path.`, C.cyan);
    draw();
  }

  // ---------- drawing ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = 322, F = NARROW ? 1.15 : 1;
  const X0 = 14, X1 = VW - 14, ROWS = [30, 140], BH = 46, RULER = 252;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const T = (x, y, txt, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'start', 'font-family': 'Consolas, monospace'
  }, txt);

  function drawSvg(ds, L, o, normal) {
    const u = (X1 - X0) / normal, k = [];
    for (let g = 0; g <= normal; g++) {
      const x = X0 + g * u;
      k.push(s('line', { x1: x, x2: x, y1: 26, y2: RULER, stroke: C.line }),
        T(x, RULER + 20, String(g), { fill: C.muted, size: 13, w: 400, anchor: g === 0 ? 'start' : g === normal ? 'end' : 'middle' }));
    }
    k.push(s('line', { x1: X0, x2: X1, y1: RULER, y2: RULER, stroke: C.muted, 'stroke-width': 2 }));

    [0, 1].forEach(r => {
      const top = ROWS[r], seq = [0, r ? 2 : 1, 3], crit = L[r] === o, by = top + 34;
      if (crit) k.push(s('rect', { x: 4, y: top - 2, width: VW - 8, height: 104, rx: 12, fill: RED, 'fill-opacity': .08, stroke: RED, 'stroke-opacity': .55 }));
      k.push(T(X0, top + 22, `${CS.paths[r]}: ${seq.map(i => ds[i]).join(' + ')} = ${L[r]}`, { fill: crit ? RED : C.ink, size: NARROW ? 14 : 16 }));
      if (crit) {
        const pw = 86 * F;
        k.push(s('rect', { x: X1 - pw, y: top + 4, width: pw, height: 22 * F, rx: 11 * F, fill: C.bg, stroke: RED }),
          T(X1 - pw / 2, top + 4 + 15.5 * F, 'CRITICAL', { fill: RED, size: 13, anchor: 'middle' }));
      }
      let x = X0;
      seq.forEach(i => {
        const j = J[i], d = ds[i], w = d * u;
        for (let b = 0; b < d; b++)
          k.push(s('rect', { x: x + b * u + 1.5, y: by, width: Math.max(1, u - 3), height: BH, rx: 5, fill: j.col, 'fill-opacity': .85 }));
        const fs = 14 * F, full = `${j.name} ${d}`;
        k.push(T(x + w / 2, by + BH / 2 + fs * 0.35, full.length * fs * 0.6 + 8 < w ? full : String(d), { fill: DARK, size: 14, anchor: 'middle' }));
        if (j.bought) {
          const t = `−${j.bought}` + (w > 70 * F ? ` ${un(j.bought)}` : '');
          k.push(T(x + w / 2, by + BH + 16 * F, t, { fill: j.col, size: 13, anchor: 'middle' }));
        }
        if (i === sel) k.push(s('rect', { x: x + .5, y: by - 3, width: w - 1, height: BH + 6, rx: 7, fill: 'none', stroke: '#ffffff', 'stroke-width': 3 }));
        const hit = s('rect', { x, y: by - 4, width: w, height: BH + 8, fill: '#000', 'fill-opacity': 0.001, style: 'cursor:pointer' });
        hit.addEventListener('click', () => pick(i));
        k.push(hit);
        x += w;
      });
      if (L[r] < o) {
        const gw = (o - L[r]) * u, ft = `${o - L[r]} free`;
        k.push(s('rect', { x: x + 2, y: by, width: Math.max(1, gw - 4), height: BH, rx: 5, fill: 'none', stroke: C.muted, 'stroke-dasharray': '6 5', 'stroke-width': 1.5 }),
          T(x + gw / 2, by + BH / 2 + 5 * F, ft.length * 8.4 * F < gw ? ft : String(o - L[r]), { fill: C.muted, size: 13, anchor: 'middle' }));
      }
    });

    const ox = X0 + o * u, ft = CS.flag(o), pw = ft.length * 13 * F * 0.62 + 22;
    const px = Math.max(X0, Math.min(X1 - pw, ox - pw / 2));
    k.push(s('line', { x1: ox, x2: ox, y1: 26, y2: RULER + 4, stroke: C.amber, 'stroke-width': 3, 'stroke-dasharray': '8 6' }),
      s('rect', { x: px, y: RULER + 28, width: pw, height: 26 * F, rx: 13 * F, fill: C.bg, stroke: C.amber }),
      T(px + pw / 2, RULER + 28 + 18 * F, ft, { fill: C.amber, size: 13, anchor: 'middle' }));
    if (o < normal) k.push(T(X1, 18, CS.was(normal), { fill: C.muted, size: 12, w: 400, anchor: 'end' }));
    svg.replaceChildren(...k);
  }

  function draw() {
    const ds = J.map(dur), L = lensOf(ds), o = Math.max(...L);
    const normal = openOf(J.map(j => j.days)), early = openOf(J.map(j => j.days - j.cut));
    drawSvg(ds, L, o, normal);

    // result box
    const p = paid(), prices = hist.map(k => J[k].price);
    const costText = prices.length > 1 ? `${prices.join(' + ')} = ${p} coins` : `${p} coins`;
    const row = r => {
      const seq = [0, r ? 2 : 1, 3];
      return [`${CS.paths[r]}: ${seq.map(i => ds[i]).join(' + ')} = ${L[r]}${L[r] === o ? '  ← critical' : ''}`, L[r] === o ? RED : C.ink];
    };
    const cheap = cheapest(o, [0, 0, 0, 0]).cost;
    const lines = [row(0), row(1), [CS.done(o), C.amber],
      `Earlier by : ${normal - o} ${un(normal - o)}`, `Extra cost : ${costText}`];
    if (p === 0) lines.push(['Nothing bought yet.', C.muted]);
    else if (p === cheap) lines.push([`✓ ${cheap} coins is the lowest price for this result.`, C.green]);
    else lines.push([`Lowest price for this result: ${cheap} coins. You paid ${p - cheap} too many.`, RED]);
    fbox(box, lines);

    // note: which path is critical
    let n;
    if (L[0] === L[1]) {
      const shared = [0, 3].filter(k => J[k].cut > J[k].bought).map(k => J[k].name);
      n = `Both paths are critical: no free ${CS.unit}. To gain 1 ${CS.unit}, shorten both: one job on each path` +
        (shared.length ? `, or one shared job (${shared.join(' or ')}).` : '.');
    } else {
      const r = L[0] > L[1] ? 0 : 1, free = o - L[1 - r];
      n = `Critical path: ${[0, r ? 2 : 1, 3].map(k => J[k].name).join(' → ')}. The ${CS.paths[1 - r].toLowerCase()} has ${free} free ${un(free)}. Buying there moves nothing.`;
    }
    if (o === early) n += ' This is the earliest possible finish.';
    note.textContent = n;

    // job buttons
    jobBtns.forEach((b, k) => {
      const j = J[k], on = k === sel;
      b.textContent = j.name;
      b.style.borderColor = j.col;
      b.style.background = on ? j.col : '#18213a';
      b.style.color = on ? DARK : j.col;
    });
    const js = J[sel];
    buyBtn.textContent = js.cut === 0 ? `${js.name}: cannot crash`
      : js.bought >= js.cut ? `${js.name}: nothing left to buy`
      : `Buy 1 ${CS.unit} of ${js.name} (+${js.price} coins)`;

    // quotes + editor
    fbox(qbox, [['Quote: coins ÷ ' + CS.units + ' saved', C.muted],
      ...J.map((j, k) => [`${k === sel ? '▸ ' : '  '}${j.name.padEnd(10)} ${j.cut ? `${j.price * j.cut} ÷ ${j.cut} = ${j.price} per ${CS.unit}` : 'cannot crash'}`, j.col])]);
    editHead.textContent = `Try your own values for ${js.name}:`;
    editHead.style.color = js.col;
    const U = CS.units[0].toUpperCase() + CS.units.slice(1);
    stDays.lab.textContent = `Normal ${CS.units}`; stDays.val.textContent = js.days;
    stCut.lab.textContent = `${U} it can save`; stCut.val.textContent = js.cut;
    stPrice.lab.textContent = `Coins per ${CS.unit}`; stPrice.val.textContent = js.price;

    chal.update({ video: isVideoLab(), open: o, paid: p, random, normal, cheap });
  }

  say(`${CS.done(openNow())}. Tap a job, then buy 1 day.`, C.cyan);
  draw();
  return () => {};
}