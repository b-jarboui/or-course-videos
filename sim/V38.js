// V38 Try it: cutting planes.
// The learner builds a cut: take some copies of each limit, add them, divide, and round the right
// side down (only when the left side has whole numbers). The sim checks that the cut removes the
// fractional winner and keeps every whole plan, then finds the new best corner and proves it.
// Step / Play runs the same rounds by itself; the profit line slider shows the last point touched.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GOLD = '#ffd166', RED = '#ff4d6d', BLUE = '#60a5fa', ORANGE = '#fb923c', SOFT = '#b2bdd9';
  const MONO = 'Consolas, monospace';

  const CASES = {
    workshop: { key: 'workshop', title: 'Workshop (video)', v: ['x', 'y'], n: ['blue', 'orange'], c1: BLUE, c2: ORANGE, unit: 'batches',
      p: [5, 4], rows: [{ a: [2, 1], c: 7, name: 'Machine 1' }, { a: [1, 2], c: 7, name: 'Machine 2' }] },
    packing: { key: 'packing', title: 'Packing centre (video)', v: ['a', 'b'], n: ['food', 'clothing'], c1: BLUE, c2: ORANGE, unit: 'boxes',
      p: [4, 3], rows: [{ a: [2, 1], c: 8, name: 'Packing' }, { a: [1, 2], c: 8, name: 'Checking' }] },
  };
  const clone = cs => ({ ...cs, p: cs.p.slice(), rows: cs.rows.map(r => ({ ...r, a: r.a.slice() })) });

  let P = clone(CASES.workshop), caseKey = 'workshop';
  let m1 = 1, m2 = 1, dv = 3, cuts = [], stage = 0, rounds = 0, timer = null, speed = 2, level = 0;
  let guessMsg = '', guessOk = true, guessAsked = false, msgText = '', msgCol = C.ink;

  // ---------- maths ----------
  const near = (a, b) => Math.abs(a - b) < 1e-7;
  const isInt = v => near(v, Math.round(v));
  const snap = v => (isInt(v) ? Math.round(v) : v);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  function fr(v) {
    if (isInt(v)) return String(Math.round(v));
    for (let d = 2; d <= 36; d++) { const n = v * d; if (near(n, Math.round(n))) { const g = gcd(Math.round(n), d); return `${Math.round(n) / g}/${d / g}`; } }
    return v.toFixed(2);
  }
  function mixed(v) {
    if (isInt(v) || v < 1) return fr(v);
    const w = Math.floor(v + 1e-9); return `${w} ${fr(v - w)}`;
  }
  const val = pt => P.p[0] * pt[0] + P.p[1] * pt[1];
  const allRows = () => P.rows.map(r => [r.a[0], r.a[1], r.c]).concat(cuts.map(c => [c.a[0], c.a[1], c.c]));
  function lp(rowsList) {
    const all = rowsList.concat([[-1, 0, 0], [0, -1, 0]]), V = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [a1, b1, c1] = all[i], [a2, b2, c2] = all[j], det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-12) continue;
      const x = snap((c1 * b2 - c2 * b1) / det), y = snap((a1 * c2 - a2 * c1) / det);
      if (all.every(([a, b, c]) => a * x + b * y <= c + 1e-9) && !V.some(v => near(v[0], x) && near(v[1], y))) V.push([x, y]);
    }
    if (!V.length) return null;
    const cx = V.reduce((t, v) => t + v[0], 0) / V.length, cy = V.reduce((t, v) => t + v[1], 0) / V.length;
    V.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
    let best = V[0];
    for (const v of V) if (val(v) > val(best) + 1e-9 || (near(val(v), val(best)) && isInt(v[0]) && isInt(v[1]) && !(isInt(best[0]) && isInt(best[1])))) best = v;
    return { V, pt: best, val: val(best) };
  }
  const whole = pt => isInt(pt[0]) && isInt(pt[1]);
  // build a cut from the two original limits
  function build(a, b, d) {
    const r1 = P.rows[0], r2 = P.rows[1];
    const sx = a * r1.a[0] + b * r2.a[0], sy = a * r1.a[1] + b * r2.a[1], sc = a * r1.c + b * r2.c;
    const cx = sx / d, cy = sy / d, cc = sc / d, ok = a + b > 0 && isInt(cx) && isInt(cy);
    return { sx, sy, sc, cx: snap(cx), cy: snap(cy), cc: snap(cc), ok, rhs: ok ? Math.floor(cc + 1e-9) : null };
  }
  const wholePlans = () => {
    const out = [];
    for (let x = 0; x <= 14; x++) for (let y = 0; y <= 14; y++) if (P.rows.every(r => r.a[0] * x + r.a[1] * y <= r.c + 1e-9)) out.push([x, y]);
    return out;
  };
  // best automatic cut: whole left side, most violated by the current winner
  function autoCut() {
    const cur = lp(allRows());
    if (!cur || whole(cur.pt)) return null;
    let best = null;
    for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let d = 2; d <= 8; d++) {
      const c = build(a, b, d);
      if (!c.ok || (c.cx === 0 && c.cy === 0)) continue;
      const viol = (c.cx * cur.pt[0] + c.cy * cur.pt[1] - c.rhs) / Math.hypot(c.cx, c.cy);
      if (viol <= 1e-7) continue;
      if (!best || viol > best.viol + 1e-9) best = { a, b, d, viol };
    }
    return best;
  }
  // multipliers proving the bound at the winner (two full limits)
  function proof(cur) {
    const rows = allRows().map((r, i) => ({ r, i })).filter(({ r }) => near(r[0] * cur.pt[0] + r[1] * cur.pt[1], r[2]));
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const [a1, b1, c1] = rows[i].r, [a2, b2, c2] = rows[j].r, det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-12) continue;
      const u1 = (P.p[0] * b2 - P.p[1] * a2) / det, u2 = (a1 * P.p[1] - b1 * P.p[0]) / det;
      if (u1 >= -1e-9 && u2 >= -1e-9) return { u: [snap(u1), snap(u2)], r: [rows[i].r, rows[j].r], n: [rows[i].i, rows[j].i] };
    }
    return null;
  }
  const rowName = i => (i < P.rows.length ? P.rows[i].name : `cut ${i - P.rows.length + 1}`);
  const expr = (a, b) => {
    const t = [];
    if (a) t.push(`${a === 1 ? '' : fr(a)}${P.v[0]}`);
    if (b) t.push(`${b === 1 ? '' : fr(b)}${P.v[1]}`);
    return t.join(' + ') || '0';
  };

  // ---------- actions ----------
  function say(t, col) { msgText = t; msgCol = col || C.ink; }
  function resetCase() { stop(); cuts = []; stage = 0; rounds = 0; m1 = 1; m2 = 1; dv = 3; guessMsg = ''; guessAsked = false; const r = lp(allRows()); level = r ? Math.floor(r.val * 0.6) : 0; }
  function load(k) {
    caseKey = k;
    if (k === 'random') {
      let tries = 0, okData = false;
      while (!okData && tries < 200) {
        tries++;
        const A = [rnd(1, 3), rnd(1, 3)], B = [rnd(1, 3), rnd(1, 3)];
        P = { key: 'random', title: 'Random', v: ['x', 'y'], n: ['blue', 'orange'], c1: BLUE, c2: ORANGE, unit: 'batches', p: [rnd(3, 8), rnd(2, 7)],
          rows: [{ a: A, c: rnd(5, 11), name: 'Machine 1' }, { a: B, c: rnd(5, 11), name: 'Machine 2' }] };
        if (P.rows.some(r => r.c / r.a[0] > 8 || r.c / r.a[1] > 8)) continue;
        cuts = [];
        let r = lp(allRows());
        if (!r || whole(r.pt)) continue;
        for (let i = 0; i < 4 && r && !whole(r.pt); i++) {
          const c = autoCut(); if (!c) break;
          const b = build(c.a, c.b, c.d); cuts.push({ a: [b.cx, b.cy], c: b.rhs });
          r = lp(allRows());
        }
        okData = r && whole(r.pt);
      }
      if (!okData) { // safe fallback: 2x + y <= 5, x + 2y <= 5 is finished by one cut
        P = clone(CASES.workshop); P.key = 'random'; P.title = 'Random'; P.rows.forEach(r => { r.c = 5; });
      }
    } else P = clone(CASES[k]);
    resetCase();
    say(k === 'random' ? 'New random problem. Build a cut, or press Step.' : `${CASES[k].title}: the best corner has fractions. Build a cut, or press Step.`, C.cyan);
    draw();
  }
  function addCut(byStep) {
    const c = build(m1, m2, dv), cur = lp(allRows());
    if (!c.ok) { say('The left side has a fraction, so we may not round. Change the copies or the divisor.', RED); draw(); return false; }
    if (isInt(c.cc)) { say(`${fr(c.cc)} is already whole: rounding down changes nothing, so this limit removes no point.`, C.amber); draw(); return false; }
    if (cuts.some(q => q.a[0] === c.cx && q.a[1] === c.cy && q.c === c.rhs)) { say('This cut is already on the graph.', C.amber); draw(); return false; }
    if (cuts.length >= 5) { say('Five cuts is enough for this screen. Press Remove cuts.', C.amber); draw(); return false; }
    const removes = cur && c.cx * cur.pt[0] + c.cy * cur.pt[1] > c.rhs + 1e-9;
    cuts.push({ a: [c.cx, c.cy], c: c.rhs });
    const nw = lp(allRows());
    rounds++; guessMsg = ''; guessAsked = false;
    if (!removes) say(`Cut ${expr(c.cx, c.cy)} ≤ ${c.rhs} added. It is valid, but the old winner still fits it.`, C.amber);
    else if (nw && whole(nw.pt)) say(`Cut ${expr(c.cx, c.cy)} ≤ ${c.rhs} removes the old winner. New best corner (${nw.pt.join(', ')}) is whole!`, C.green);
    else say(`Cut ${expr(c.cx, c.cy)} ≤ ${c.rhs} removes the old winner. The new corner still has a fraction.`, C.cyan);
    if (nw) level = Math.min(level, nw.val);
    if (!byStep) stage = 0;
    return true;
  }
  // step-by-step rounds: 0 show winner, 1 add limits, 2 divide, 3 round down, 4 add cut
  function step() {
    const cur = lp(allRows());
    if (!cur) return false;
    if (whole(cur.pt) && stage === 0) { say(`The best corner (${cur.pt.join(', ')}) is whole. Done!`, C.green); draw(); return false; }
    if (stage === 0) {
      say(`Best corner now: (${fr(cur.pt[0])}, ${fr(cur.pt[1])}), ${fr(cur.val)} coins. It has a fraction, so we build a cut.`, GOLD);
      const c = autoCut();
      if (!c) { say('No simple cut from these two limits. Other methods, like branch and bound, would finish it.', C.amber); draw(); return false; }
      m1 = c.a; m2 = c.b; dv = c.d; stage = 1; guessAsked = false; guessMsg = '';
    } else if (stage === 1) {
      const c = build(m1, m2, dv);
      say(`Add ${m1} × (${P.rows[0].name}) and ${m2} × (${P.rows[1].name}): ${expr(c.sx, c.sy)} ≤ ${c.sc}.`, C.cyan); stage = 2;
    } else if (stage === 2) {
      const c = build(m1, m2, dv);
      say(`Divide by ${dv}: ${expr(c.cx, c.cy)} ≤ ${mixed(c.cc)}.`, C.cyan); stage = 3;
    } else if (stage === 3) {
      const c = build(m1, m2, dv);
      say(`The left side is a whole number, so round down: ${expr(c.cx, c.cy)} ≤ ${c.rhs}.`, C.green); stage = 4;
    } else {
      const added = addCut(true); stage = 0;
      if (!added) { draw(); return false; }
    }
    draw();
    return true;
  }
  function play() { if (timer) return; timer = setInterval(() => { if (!step()) { stop(); draw(); } }, 1900 / speed); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function guess(yes) {
    if (guessAsked) return;
    guessAsked = true;
    const c = build(m1, m2, dv);
    if (!c.ok || isInt(c.cc)) { guessMsg = 'First build a cut that changes something.'; guessOk = false; guessAsked = false; draw(); return; }
    const test = lp(allRows().concat([[c.cx, c.cy, c.rhs]]));
    const isW = Boolean(test && whole(test.pt));
    guessOk = yes === isW;
    guessMsg = (guessOk ? 'Good guess! ' : 'Not this time. ') + (isW ? 'After this cut the best corner is whole.' : 'After this cut the best corner still has a fraction.') + ' Add the cut to see it.';
    draw();
  }

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const GW = NARROW ? 400 : 620, GH = NARROW ? 400 : 400, F = NARROW ? 1.15 : 1;
  const graph = s('svg', { viewBox: `0 0 ${GW} ${GH}`, role: 'img', 'aria-label': 'Graph with the cut' });
  const box = h('div'), builder = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const msg = h('div', { style: { marginTop: '.7rem', fontWeight: 650, minHeight: '1.4em' } });
  const stepBtn = btn('Step', () => { stop(); step(); }, 'go');
  const playBtn = btn('Play', () => { if (timer) stop(); else play(); draw(); });
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const speedIn = h('input', { type: 'range', min: 1, max: 5, step: 1, value: speed, 'aria-label': 'Speed',
    style: { flex: '1 1 6rem', minWidth: 0, accentColor: C.cyan, height: '2rem' },
    oninput: e => { speed = +e.target.value; if (timer) { stop(); play(); } } });
  const levelIn = h('input', { type: 'range', min: 0, max: 30, step: 0.05, value: 0, 'aria-label': 'Profit line',
    style: { flex: '1 1 8rem', minWidth: 0, accentColor: GOLD, height: '2rem' },
    oninput: e => { level = +e.target.value; draw(); } });
  const levelLab = h('span', { style: { fontWeight: 650, color: GOLD } });
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].title, () => load(k)); b.dataset.k = k; return b; });
  const guessRow = h('div', { class: 'sim-row' }), guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });
  const st = (label, get, set, min, max, color) => {
    const v = h('span', { class: 'sim-pill', style: { color, borderColor: color, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const m = btn('−', () => { stop(); set(Math.max(min, get() - 1)); stage = 0; guessAsked = false; guessMsg = ''; draw(); });
    const p = btn('+', () => { stop(); set(Math.min(max, get() + 1)); stage = 0; guessAsked = false; guessMsg = ''; draw(); });
    m.style.minWidth = p.style.minWidth = '48px';
    const lab = h('span', { style: { flex: '1 1 9rem', fontWeight: 650, color } });
    return { row: h('div', { class: 'sim-row', style: { marginTop: '.4rem' } }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, m, v, p)), sync: () => { v.textContent = get(); lab.textContent = label(); } };
  };
  const st1 = st(() => `Copies of ${P.rows[0].name}`, () => m1, v => { m1 = v; }, 0, 4, C.cyan);
  const st2 = st(() => `Copies of ${P.rows[1].name}`, () => m2, v => { m2 = v; }, 0, 4, C.pink);
  const st3 = st(() => 'Divide by', () => dv, v => { dv = v; }, 1, 8, C.violet);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: cut away the fractions'),
    h('p', { class: 'sub' }, 'Add the limits, divide, round the right side down. A good cut removes the fractional winner and keeps every whole plan.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data (random)', () => load('random'))),
          graph,
          h('div', { class: 'sim-row' }, pill('★ best corner', GOLD), pill('— cut', C.green), pill('cut away', RED), pill('● whole plan', C.ink)),
          h('div', { class: 'sim-row' }, levelLab, levelIn),
          msg,
          h('div', { class: 'sim-row' }, stepBtn, playBtn, btn('Remove cuts', () => { resetCase(); say('All cuts removed.', C.violet); draw(); }), counter),
          h('div', { class: 'sim-row' }, h('span', { style: { color: SOFT } }, 'Speed'), speedIn)),
        h('div', { class: 'sim-card' },
          pill('BUILD A CUT', C.green),
          st1.row, st2.row, st3.row,
          h('div', { style: { marginTop: '.7rem' } }, builder),
          guessRow, guessFb,
          h('div', { class: 'sim-row' }, btn('Add this cut', () => { stop(); addCut(false); draw(); }, 'go')))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Workshop: build x + y ≤ 4 yourself (1 copy of each machine, divide by 3) and add it.',
      check: s2 => s2.key === 'workshop' && s2.cutsTxt.includes('1,1,4'),
      why: 'Yes! 3x + 3y ≤ 14, so x + y ≤ 4 2/3, and whole batches give x + y ≤ 4. The point (7/3, 7/3) is cut away.' },
    { text: 'Slide the gold profit line to the last point it touches.',
      check: s2 => s2.best != null && s2.level <= s2.best + 1e-9 && s2.level >= s2.best - 0.3,
      why: 'Right! The last point the profit line touches is the best corner of the region.' },
    { text: 'Packing centre: add a cut so the best corner is whole. How many coins?',
      check: s2 => s2.key === 'packing' && s2.whole && s2.cuts > 0 && near(s2.best, 18),
      why: 'Yes! a + b ≤ 5. The corner (3, 2) earns 18, and 2 × cut + packing proves no plan earns more.' },
    { text: 'Press New data. Add cuts until the best corner is whole.',
      check: s2 => s2.key === 'random' && s2.whole && s2.cuts > 0,
      why: 'Well done! Every cut kept all whole plans, so the whole corner is the best whole plan.' },
  ]);

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 14) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': MONO }, txt);

  function drawGraph(orig, cur) {
    const GX = Math.max(3, Math.min(9, Math.ceil(Math.max(...P.rows.map(r => r.c / r.a[0])) + 0.4)));
    const GY = Math.max(3, Math.min(9, Math.ceil(Math.max(...P.rows.map(r => r.c / r.a[1])) + 0.4)));
    const ox = 44, oy = GH - 40, u = Math.min((GW - ox - 16) / GX, (oy - 16) / GY);
    const px = x => ox + x * u, py = y => oy - y * u, k = [];
    for (let i = 0; i <= GX; i++) k.push(s('line', { x1: px(i), x2: px(i), y1: py(0), y2: py(GY), stroke: C.line }), T(px(i), oy + 22 * F, String(i), { fill: C.muted, size: 13, w: 400 }));
    for (let j = 0; j <= GY; j++) k.push(s('line', { x1: px(0), x2: px(GX), y1: py(j), y2: py(j), stroke: C.line }), T(ox - 14, py(j) + 5, String(j), { fill: C.muted, size: 13, w: 400 }));
    k.push(T(ox + 6, 14, `↑ ${P.n[1]} ${P.v[1]}`, { fill: P.c2, size: 13, anchor: 'start' }), T(px(GX), oy - 8, `${P.n[0]} ${P.v[0]} →`, { fill: P.c1, size: 13, anchor: 'end' }));
    const poly = (r, attrs) => s('polygon', { points: r.V.map(v => `${px(v[0])},${py(v[1])}`).join(' '), ...attrs });
    if (orig) k.push(poly(orig, { fill: RED, 'fill-opacity': cuts.length ? 0.28 : 0, stroke: 'none' }));
    if (cur) k.push(poly(cur, { fill: C.cyan, 'fill-opacity': 0.2, stroke: C.cyan, 'stroke-opacity': 0.4 }));
    P.rows.forEach((r, i) => k.push(s('line', { x1: px(r.c / r.a[0]), y1: py(0), x2: px(0), y2: py(r.c / r.a[1]), stroke: i ? C.pink : C.cyan, 'stroke-width': 2.5 })));
    // clip a line a x + b y = c to the plot box
    const seg = (a, b, c) => {
      const pts = [];
      if (b) { pts.push([0, c / b]); pts.push([GX, (c - a * GX) / b]); }
      if (a) { pts.push([c / a, 0]); pts.push([(c - b * GY) / a, GY]); }
      const inn = pts.filter(([x, y]) => x >= -1e-9 && x <= GX + 1e-9 && y >= -1e-9 && y <= GY + 1e-9);
      return inn.length >= 2 ? [inn[0], inn[inn.length - 1]] : null;
    };
    cuts.forEach((c, i) => {
      const sg = seg(c.a[0], c.a[1], c.c);
      if (!sg) return;
      k.push(s('line', { x1: px(sg[0][0]), y1: py(sg[0][1]), x2: px(sg[1][0]), y2: py(sg[1][1]), stroke: C.green, 'stroke-width': 3.5 }));
      const mx = (sg[0][0] * 0.35 + sg[1][0] * 0.65), my = (sg[0][1] * 0.35 + sg[1][1] * 0.65);
      k.push(T(px(mx) + 8, py(my) - 8 - i * 18, `${expr(c.a[0], c.a[1])} ≤ ${c.c}`, { fill: C.green, size: 14, anchor: 'start' }));
    });
    // the cut being built (dashed preview)
    const b = build(m1, m2, dv);
    if (b.ok && !isInt(b.cc)) {
      const sg = seg(b.cx, b.cy, b.rhs);
      if (sg) k.push(s('line', { x1: px(sg[0][0]), y1: py(sg[0][1]), x2: px(sg[1][0]), y2: py(sg[1][1]), stroke: C.green, 'stroke-width': 2, 'stroke-dasharray': '7 6' }));
    }
    // profit line
    const pl = seg(P.p[0], P.p[1], level);
    if (pl && level > 0) k.push(s('line', { x1: px(pl[0][0]), y1: py(pl[0][1]), x2: px(pl[1][0]), y2: py(pl[1][1]), stroke: GOLD, 'stroke-width': 3, 'stroke-dasharray': '12 6' }));
    // whole plans
    for (let x = 0; x <= GX; x++) for (let y = 0; y <= GY; y++) {
      const ok = P.rows.every(r => r.a[0] * x + r.a[1] * y <= r.c + 1e-9);
      k.push(ok ? s('circle', { cx: px(x), cy: py(y), r: NARROW ? 7 : 6, fill: C.ink })
        : s('circle', { cx: px(x), cy: py(y), r: 3, fill: 'none', stroke: C.muted, 'stroke-opacity': 0.5 }));
    }
    if (orig && cuts.some(c => c.a[0] * orig.pt[0] + c.a[1] * orig.pt[1] > c.c + 1e-9)) {
      k.push(s('text', { x: px(orig.pt[0]), y: py(orig.pt[1]) + 9 * F, fill: RED, 'font-size': 24 * F, 'text-anchor': 'middle', 'fill-opacity': 0.8 }, '✕'));
    }
    if (cur) {
      const [bx, by] = cur.pt;
      k.push(s('text', { x: px(bx), y: py(by) + 10 * F, fill: GOLD, 'font-size': 28 * F, 'text-anchor': 'middle' }, '★'));
      const lab = `(${fr(bx)}, ${fr(by)}) ${fr(cur.val)}`, lw = lab.length * 8.2 * F + 14;
      const lx = Math.min(GW - lw - 4, Math.max(ox, px(bx) + 14)), ly = Math.max(2, py(by) - 42 * F);
      k.push(s('rect', { x: lx, y: ly, width: lw, height: 24 * F, rx: 12 * F, fill: C.bg, stroke: GOLD }), T(lx + lw / 2, ly + 17 * F, lab, { fill: GOLD, size: 13 }));
    }
    graph.replaceChildren(...k);
  }

  function draw() {
    const orig = lp(P.rows.map(r => [r.a[0], r.a[1], r.c])), cur = lp(allRows());
    drawGraph(orig, cur);
    msg.textContent = msgText; msg.style.color = msgCol;

    // cut builder
    const b = build(m1, m2, dv), r1 = P.rows[0], r2 = P.rows[1];
    const BL = [
      [`${m1} × (${expr(r1.a[0], r1.a[1])} ≤ ${r1.c})`, C.cyan],
      [`${m2} × (${expr(r2.a[0], r2.a[1])} ≤ ${r2.c})`, C.pink],
      [`add: ${expr(b.sx, b.sy)} ≤ ${b.sc}`, C.ink],
      [`÷ ${dv}: ${expr(snap(b.sx / dv), snap(b.sy / dv))} ≤ ${mixed(snap(b.sc / dv))}`, C.violet]];
    if (m1 + m2 === 0) BL.push(['Take at least one copy of a limit.', RED]);
    else if (!b.ok) BL.push(['The left side has a fraction: we may not round.', RED]);
    else if (isInt(b.cc)) BL.push([`${fr(b.cc)} is already whole: nothing to round.`, C.amber]);
    else {
      BL.push([`left side is whole → round down: ${expr(b.cx, b.cy)} ≤ ${b.rhs}`, C.green]);
      if (cur) {
        const t = b.cx * cur.pt[0] + b.cy * cur.pt[1], cutOff = t > b.rhs + 1e-9;
        BL.push([`best point now: ${b.cx}×${fr(cur.pt[0])} + ${b.cy}×${fr(cur.pt[1])} = ${fr(t)} ${cutOff ? '>' : '≤'} ${b.rhs} ${cutOff ? '→ removed ✓' : '→ still fits'}`, cutOff ? C.green : C.amber]);
      }
      const W = wholePlans(), kept = W.filter(([x, y]) => b.cx * x + b.cy * y <= b.rhs + 1e-9).length;
      BL.push([`whole plans kept: ${kept} of ${W.length} ${kept === W.length ? '✓' : '✗'}`, kept === W.length ? C.green : RED]);
    }
    fbox(builder, BL);

    // main formula box
    const L = [[`Goal: most ${expr(P.p[0], P.p[1])}`, C.ink]];
    P.rows.forEach((r, i) => L.push([`${r.name}: ${expr(r.a[0], r.a[1])} ≤ ${r.c}`, i ? C.pink : C.cyan]));
    cuts.forEach((c, i) => L.push([`Cut ${i + 1}: ${expr(c.a[0], c.a[1])} ≤ ${c.c}`, C.green]));
    if (orig) L.push(' ', [`Before cuts: (${fr(orig.pt[0])}, ${fr(orig.pt[1])}) earns ${fr(orig.val)}`, C.muted]);
    if (cur) {
      L.push([`Best corner now: (${fr(cur.pt[0])}, ${fr(cur.pt[1])})`, GOLD],
        [`${P.p[0]}×${fr(cur.pt[0])} + ${P.p[1]}×${fr(cur.pt[1])} = ${fr(cur.val)}`, GOLD]);
      const pr = proof(cur);
      if (pr) {
        const parts = pr.u.map((u, i) => (u ? `${fr(u)} × ${rowName(pr.n[i])}` : null)).filter(Boolean);
        const rhs = pr.u.map((u, i) => (u ? `${fr(u)}×${pr.r[i][2]}` : null)).filter(Boolean);
        L.push([`Proof: ${parts.join(' + ')}`, C.violet], [`gives ${expr(P.p[0], P.p[1])} ≤ ${rhs.join(' + ')} = ${fr(cur.val)}`, C.violet]);
      }
      if (whole(cur.pt)) L.push([cuts.length ? `Whole corner! Best whole plan: ${fr(cur.val)} coins.` : 'Whole corner: no cut needed.', C.green]);
      else L.push(['It has a fraction: build a cut.', C.amber]);
      if (orig && cuts.length) L.push([`Bound fell: ${fr(orig.val)} → ${fr(cur.val)}`, C.ink]);
    }
    fbox(box, L);
    note.textContent = 'Round the right side down only when the left side is whole numbers. Never round the corner itself.';

    // controls
    st1.sync(); st2.sync(); st3.sync();
    const maxLevel = orig ? Math.ceil(orig.val * 1.15) : 30;
    levelIn.max = maxLevel; if (level > maxLevel) level = maxLevel; levelIn.value = level;
    const touches = cur && level <= cur.val + 1e-9;
    levelLab.textContent = `Profit line = ${fr(Math.round(level * 20) / 20)} ${touches ? '' : '(misses the region)'}`;
    counter.textContent = `cuts ${cuts.length}${stage ? ` · stage ${stage} of 4` : ''}`;
    playBtn.textContent = timer ? 'Pause' : 'Play';
    caseBtns.forEach(bb => { bb.className = 'sim-btn ' + (bb.dataset.k === caseKey ? 'go' : 'ghost'); });

    const canGuess = b.ok && !isInt(b.cc) && cur && !whole(cur.pt) && !guessAsked;
    if (canGuess) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650, flexBasis: '100%' } }, 'Guess: after this cut, is the best corner whole?'),
        btn('Yes, whole', () => guess(true)), btn('No, still a fraction', () => guess(false)));
    } else guessRow.style.display = 'none';
    guessFb.textContent = guessMsg; guessFb.style.color = guessOk ? C.green : C.amber; guessFb.style.display = guessMsg ? '' : 'none';

    chal.update({ key: caseKey, cutsTxt: cuts.map(c => `${c.a[0]},${c.a[1]},${c.c}`), cuts: cuts.length,
      whole: !!(cur && whole(cur.pt)), best: cur ? cur.val : null, level });
  }

  resetCase();
  say('Start: the best corner has fractions. Press Step, or build a cut below.', C.cyan);
  draw();
  return () => stop();
}
