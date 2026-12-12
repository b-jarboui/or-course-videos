export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const BLUE = '#60a5fa', ORANGE = '#fb923c';
  const LAB = [
    { k: 'L', name: 'Layout', col: BLUE, d: 2 },
    { k: 'W', name: 'Wiring', col: ORANGE, d: 4 },
    { k: 'B', name: 'Benches', col: C.green, d: 3 },
    { k: 'I', name: 'Inspection', col: C.violet, d: 1 }];
  const PRINT = [
    { k: 'D', name: 'Design', col: BLUE, d: 1 },
    { k: 'P', name: 'Pages', col: ORANGE, d: 2 },
    { k: 'C', name: 'Covers', col: C.green, d: 4 },
    { k: 'A', name: 'Binding', col: C.violet, d: 2 }];
  const DIAMOND = ['0>1', '0>2', '1>3', '2>3'];
  const CHAIN = ['0>1', '1>2', '2>3'];
  const N = 4, ALL = [0, 1, 2, 3];

  let acts = LAB.map(a => ({ ...a })), rules = new Set(DIAMOND), view = 'aon', pick = -1, msg = '';

  // geometry
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, NH = 340, F = NARROW ? 1.15 : 1;
  const BW = NARROW ? 92 : 132, BH = 76, FS = NARROW ? 16 : 17;
  const TLH = 262;

  // elements
  const net = s('svg', { viewBox: `0 0 ${VW} ${NH}`, style: 'touch-action: manipulation' });
  const tl = s('svg', { viewBox: `0 0 ${VW} ${TLH}`, style: 'touch-action: pan-y' });
  const hint = h('div', { class: 'sim-note' });
  const statusEl = h('div', { style: { marginBottom: '.6rem' } });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const durBox = h('div'), durVals = [];
  const ruleList = h('div', { class: 'sim-row', style: { marginTop: '.4rem' } });
  const msgEl = h('div', { class: 'sim-note' });
  const selStyle = { font: 'inherit', minHeight: '44px', background: '#18213a', color: C.ink, border: '1px solid #536485', borderRadius: '.65rem', padding: '0 .5rem', maxWidth: '100%' };
  const selWait = h('select', { style: selStyle, 'aria-label': 'Job that must wait' });
  const selBefore = h('select', { style: selStyle, 'aria-label': 'Job that must finish first' });
  const viewBtns = {
    aon: btn('Jobs in boxes', () => setView('aon')),
    aoa: btn('Jobs on arrows', () => setView('aoa')),
  };
  const head = t => h('div', { style: { fontWeight: 700, fontSize: '1.05rem' } }, t);

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: the job network'),
    h('p', { class: 'sub' }, 'Change the job times and the waiting rules. See at once when each job starts and when the project is ready.'),
    h('div', { class: 'sim-grid' },
      h('div', {},
        h('div', { class: 'sim-card' },
          h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, viewBtns.aon, viewBtns.aoa),
          net, hint,
          h('div', { class: 'sim-row' },
            btn('Laboratory (video)', () => load(LAB, DIAMOND), 'go'),
            btn('Benches after wiring', () => load(LAB, CHAIN)),
            btn('Print shop (video)', () => load(PRINT, DIAMOND)),
            btn('Random project', randomProject))),
        h('div', { class: 'sim-card' }, head('Time chart (days since the start)'), tl)),
      h('div', {},
        h('div', { class: 'sim-card' }, statusEl, box, note),
        h('div', { class: 'sim-card' }, head('Job times'), durBox),
        h('div', { class: 'sim-card' }, head('Waiting rules'), ruleList,
          h('div', { class: 'sim-row' }, selWait, h('span', {}, 'waits for'), selBefore, btn('Add rule', addRule, 'go')),
          msgEl),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Laboratory: change ONE job time so the lab is ready at day 8.',
      check: st => st.lab && st.labRules && st.changed === 1 && st.finish === 8,
      why: 'Yes! The end moved from day 7 to day 8. The inspection always waits for the latest finish.' },
    { text: 'Laboratory: make the benches (B) take MORE than 3 days, but keep the lab ready at day 7.',
      check: st => st.lab && st.labRules && st.d[0] === 2 && st.d[1] === 4 && st.d[3] === 1 && st.d[2] > 3 && st.finish === 7,
      why: 'Right! With 4 days, B ends at day 6, together with W. B had 1 spare day, so the end did not move.' },
    { text: 'Laboratory with times 2, 4, 3, 1: add ONE waiting rule so the lab needs 10 days.',
      check: st => st.lab && st.changed === 0 && DIAMOND.every(r => st.rules.has(r)) && st.rules.size === 5 && st.finish === 10,
      why: 'Yes! The new arrow puts W and B one after the other. No job got longer, but the project grew by 10 − 7 = 3 days.' },
  ]);

  // ---------- rules logic ----------
  const has = (a, b) => rules.has(a + '>' + b);
  const preds = x => ALL.filter(a => a !== x && has(a, x));
  const succs = x => ALL.filter(b => b !== x && has(x, b));
  function reach(a, b) {
    const seen = new Set(), st = succs(a).slice();
    while (st.length) {
      const v = st.pop();
      if (v === b) return true;
      if (!seen.has(v)) { seen.add(v); st.push(...succs(v)); }
    }
    return false;
  }
  const redundant = (a, b) => has(a, b) && preds(b).some(q => q !== a && reach(a, q));

  function schedule() {
    const ES = [], EF = [], order = [], done = ALL.map(() => false);
    while (order.length < N) {
      let moved = false;
      for (const x of ALL) {
        if (done[x] || !preds(x).every(p => done[p])) continue;
        const ps = preds(x);
        ES[x] = ps.length ? Math.max(...ps.map(p => EF[p])) : 0;
        EF[x] = ES[x] + acts[x].d;
        done[x] = true; order.push(x); moved = true;
      }
      if (!moved) return null;
    }
    return { ES, EF, order, finish: Math.max(...EF) };
  }

  // activity-on-arrow: events, real arrows and dummies
  function buildAoa(sch) {
    const red = x => { const p = preds(x); return p.filter(a => !p.some(q => q !== a && reach(a, q))); };
    const sinks = ALL.filter(x => !succs(x).length);
    const ev = [], byKey = new Map();
    const evFor = set => {
      const key = set.slice().sort().join(',');
      if (!byKey.has(key)) { byKey.set(key, ev.length); ev.push({ set }); }
      return byKey.get(key);
    };
    evFor([]);
    const startOf = ALL.map(x => evFor(red(x)));
    ev.push({ set: sinks });
    const groups = ev.map((e, i) => ({ i, set: e.set })).filter(g => g.set.length);
    const inGroups = x => groups.filter(g => g.set.includes(x)).length;
    const endOf = ALL.map(() => -1);
    groups.forEach(g => { if (g.set.length === 1) endOf[g.set[0]] = g.i; });
    groups.forEach(g => {
      if (g.set.length < 2) return;
      const c = g.set.filter(x => endOf[x] < 0 && inGroups(x) === 1).sort((a, b) => sch.EF[b] - sch.EF[a] || a - b);
      if (c.length) endOf[c[0]] = g.i;
    });
    ALL.forEach(x => { if (endOf[x] < 0) { endOf[x] = ev.length; ev.push({ set: null, own: true }); } });
    const arrows = ALL.map(x => ({ from: startOf[x], to: endOf[x], x, d: acts[x].d }));
    groups.forEach(g => g.set.forEach(x => { if (endOf[x] !== g.i) arrows.push({ from: endOf[x], to: g.i, x: -1, d: 0 }); }));
    const T = ev.map(() => 0), LV = ev.map(() => 0);
    for (let p = 0; p < ev.length; p++) arrows.forEach(a => {
      T[a.to] = Math.max(T[a.to], T[a.from] + a.d);
      LV[a.to] = Math.max(LV[a.to], LV[a.from] + 1);
    });
    const ord = ev.map((_, i) => i).sort((a, b) => LV[a] - LV[b] || T[a] - T[b] || a - b);
    const num = []; ord.forEach((e, r) => { num[e] = r + 1; });
    return { ev, arrows, T, LV, ord, num, dummies: arrows.filter(a => a.x < 0).length };
  }

  // ---------- actions ----------
  function load(list, r) {
    acts = list.map(a => ({ ...a })); rules = new Set(r); pick = -1; msg = '';
    fillSelects(); buildDur(); draw();
  }
  function randomProject() {
    const base = acts.map(a => ({ ...a, d: rnd(1, 6) })), r = [];
    for (let b = 1; b < N; b++) {
      const ps = [];
      for (let a = 0; a < b; a++) if (Math.random() < 0.5) ps.push(a);
      if (!ps.length) ps.push(rnd(0, b - 1));
      ps.forEach(a => r.push(a + '>' + b));
    }
    load(base, r);
  }
  function setView(v) { view = v; pick = -1; draw(); }
  function setD(i, dd) { acts[i].d = Math.max(1, Math.min(9, acts[i].d + dd)); draw(); }
  function addRule() {
    const w = +selWait.value, b = +selBefore.value;
    if (w === b) msg = 'A job cannot wait for itself.';
    else if (has(b, w)) msg = 'This rule is already there.';
    else { rules.add(b + '>' + w); msg = ''; }
    pick = -1; draw();
  }
  function tapNode(x) {
    if (pick < 0) pick = x;
    else if (pick === x) pick = -1;
    else {
      const key = pick + '>' + x;
      if (rules.has(key)) rules.delete(key); else rules.add(key);
      pick = -1; msg = '';
    }
    draw();
  }
  function fillSelects() {
    const opts = () => acts.map((a, i) => h('option', { value: i }, `${a.k} ${a.name}`));
    selWait.replaceChildren(...opts()); selBefore.replaceChildren(...opts());
    selWait.value = 2; selBefore.value = 1;
  }
  function buildDur() {
    durVals.length = 0;
    durBox.replaceChildren(...acts.map((a, i) => {
      const v = h('span', { style: { font: '700 1.1rem Consolas, monospace', minWidth: '4.8rem', textAlign: 'center', color: a.col } });
      durVals.push(v);
      const minus = btn('−', () => setD(i, -1)), plus = btn('+', () => setD(i, 1));
      minus.style.minWidth = plus.style.minWidth = '48px';
      minus.setAttribute('aria-label', `${a.name} one day less`);
      plus.setAttribute('aria-label', `${a.name} one day more`);
      return h('div', { class: 'sim-row', style: { marginTop: '.5rem', flexWrap: 'nowrap' } },
        h('span', { style: { flex: '1', minWidth: 0, color: a.col, fontWeight: 700 } }, `${a.k} · ${a.name}`),
        minus, v, plus);
    }));
  }

  // ---------- drawing helpers ----------
  const tx = (x, y, str, o = {}) => s('text', {
    x, y, fill: o.fill || C.ink, 'font-size': o.size || 14, 'font-weight': o.w || 400,
    'text-anchor': o.a || 'middle', 'font-family': o.mono ? 'Consolas, monospace' : 'Segoe UI, Arial, sans-serif',
    'paint-order': o.halo ? 'stroke' : null, stroke: o.halo ? C.card : null, 'stroke-width': o.halo ? 5 : null,
    'stroke-linejoin': o.halo ? 'round' : null }, str);
  const normal = (p, q) => { const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1; return { x: dy / L, y: -dx / L }; };
  const ctrl = (p, q, c) => { const n = normal(p, q); return { x: (p.x + q.x) / 2 + n.x * c, y: (p.y + q.y) / 2 + n.y * c }; };
  const bez = (p, c, q, t) => ({
    x: (1 - t) * (1 - t) * p.x + 2 * (1 - t) * t * c.x + t * t * q.x,
    y: (1 - t) * (1 - t) * p.y + 2 * (1 - t) * t * c.y + t * t * q.y });
  function route(p, q, obs, hit, first) {
    const cands = first ? [first, first * 2.2, -first] : [0, 60, -60, 110, -110];
    for (const c of cands) {
      const cp = ctrl(p, q, c);
      let ok = true;
      for (let t = 0.12; t < 0.9 && ok; t += 0.04) { const m = bez(p, cp, q, t); if (obs.some(o => hit(o, m))) ok = false; }
      if (ok) return c;
    }
    return cands[1];
  }
  const clipBox = (c, to) => {
    const dx = to.x - c.x, dy = to.y - c.y;
    const t = Math.min(dx ? (BW / 2 + 3) / Math.abs(dx) : 1e9, dy ? (BH / 2 + 3) / Math.abs(dy) : 1e9);
    return { x: c.x + dx * t, y: c.y + dy * t };
  };
  const clipCirc = (c, to, r) => {
    const dx = to.x - c.x, dy = to.y - c.y, L = Math.hypot(dx, dy) || 1;
    return { x: c.x + dx / L * r, y: c.y + dy / L * r };
  };
  function arrowEl(p, q, cp, col, dash, w = 3, op = 1) {
    const ux = q.x - cp.x, uy = q.y - cp.y, L = Math.hypot(ux, uy) || 1, dx = ux / L, dy = uy / L;
    const hb = { x: q.x - dx * 13, y: q.y - dy * 13 };
    return [
      s('path', { d: `M${p.x} ${p.y} Q${cp.x} ${cp.y} ${hb.x} ${hb.y}`, fill: 'none', stroke: col, 'stroke-width': w,
        'stroke-dasharray': dash || null, 'stroke-linecap': 'round', opacity: op }),
      s('polygon', { points: `${q.x},${q.y} ${hb.x - dy * 7},${hb.y + dx * 7} ${hb.x + dy * 7},${hb.y - dx * 7}`, fill: col, opacity: op })];
  }

  // ---------- activity on node ----------
  let nodePos = [];
  function aonPositions(sch) {
    if (!sch) return [[0.14, 0.5], [0.5, 0.24], [0.5, 0.76], [0.86, 0.5]].map(([fx, fy]) => ({ x: fx * VW, y: fy * NH }));
    const lv = [];
    sch.order.forEach(x => { const p = preds(x); lv[x] = p.length ? 1 + Math.max(...p.map(q => lv[q])) : 0; });
    const nL = Math.max(...lv) + 1, colW = (VW - 16) / nL, pos = [];
    for (let l = 0; l < nL; l++) {
      const g = ALL.filter(x => lv[x] === l), k = g.length;
      const gap = k > 1 ? Math.min(120, (NH - 24 - BH) / (k - 1)) : 0;
      g.forEach((x, j) => {
        let y = NH / 2 + (j - (k - 1) / 2) * gap;
        if (k === 1 && nL >= 4) y += (l % 2 ? 1 : -1) * (NARROW ? 58 : 48);
        pos[x] = { x: 8 + colW * (l + 0.5), y };
      });
    }
    return pos;
  }
  function drawAon(sch, k) {
    const pos = aonPositions(sch);
    nodePos = pos;
    const hit = (o, p) => Math.abs(o.x - p.x) < BW / 2 + 4 && Math.abs(o.y - p.y) < BH / 2 + 4;
    for (const r of rules) {
      const [a, b] = r.split('>').map(Number);
      const loop = reach(b, a), extra = !loop && redundant(a, b);
      const obs = pos.filter((_, i) => i !== a && i !== b);
      const c = route(pos[a], pos[b], obs, hit, has(b, a) ? 32 : 0);
      const cp = ctrl(pos[a], pos[b], c);
      k.push(...arrowEl(clipBox(pos[a], cp), clipBox(pos[b], cp), cp, loop ? C.pink : acts[a].col,
        extra ? '7 6' : null, loop ? 4 : 3, extra ? 0.55 : 1));
    }
    ALL.forEach(x => {
      const p = pos[x], a = acts[x];
      if (pick === x) k.push(s('rect', { x: p.x - BW / 2 - 7, y: p.y - BH / 2 - 7, width: BW + 14, height: BH + 14, rx: 16,
        fill: 'none', stroke: C.amber, 'stroke-width': 3, 'stroke-dasharray': '6 5' }));
      k.push(s('rect', { x: p.x - BW / 2, y: p.y - BH / 2, width: BW, height: BH, rx: 12, fill: C.bg, stroke: a.col, 'stroke-width': pick === x ? 4 : 2.5 }),
        tx(p.x, p.y - 15, a.name, { fill: a.col, size: NARROW ? 14 : 15 }),
        tx(p.x, p.y + 6, `${a.k} · ${a.d} day${a.d === 1 ? '' : 's'}`, { fill: C.ink, size: FS, w: 700 }),
        tx(p.x, p.y + 27, sch ? `day ${sch.ES[x]} → ${sch.EF[x]}` : 'cannot start', { fill: sch ? C.cyan : C.pink, size: NARROW ? 14 : 15, mono: true }));
    });
  }

  // ---------- activity on arrow ----------
  function drawAoa(A, k) {
    const R = NARROW ? 19 : 22, nL = Math.max(...A.LV) + 1, mid = NH / 2 - 14, pos = [];
    for (let l = 0; l < nL; l++) {
      const g = A.ord.filter(e => A.LV[e] === l), n = g.length;
      const gap = n > 1 ? Math.min(110, (NH - 100) / (n - 1)) : 0;
      g.forEach((e, j) => {
        pos[e] = { x: 34 + l * (VW - 68) / Math.max(1, nL - 1), y: n === 1 && A.ev[e].own ? mid + 72 : mid + (j - (n - 1) / 2) * gap };
      });
    }
    const hit = (o, p) => Math.hypot(o.x - p.x, o.y - p.y) < R + 8;
    const labels = [];
    A.arrows.forEach(a => {
      const p1 = pos[a.from], p2 = pos[a.to], obs = pos.filter((_, i) => i !== a.from && i !== a.to);
      const c = route(p1, p2, obs, hit), cp = ctrl(p1, p2, c);
      const dummy = a.x < 0, col = dummy ? C.amber : acts[a.x].col;
      k.push(...arrowEl(clipCirc(p1, cp, R + 2), clipCirc(p2, cp, R + 2), cp, col, dummy ? '8 6' : null, dummy ? 2.5 : 3.5));
      const m = bez(p1, cp, p2, 0.5), n = normal(p1, p2);
      const sg = c !== 0 ? Math.sign(c) : (Math.abs(p2.y - p1.y) > 1 ? (n.y > 0 ? 1 : -1) : 1);
      labels.push(tx(m.x + n.x * 17 * sg, m.y + n.y * 17 * sg + 5, dummy ? 'dummy · 0' : `${acts[a.x].k} · ${a.d}`,
        { fill: col, size: NARROW ? (dummy ? 13 : 15) * F : (dummy ? 15 : 16), w: 700, halo: true }));
    });
    A.ev.forEach((_, e) => {
      const p = pos[e];
      k.push(s('circle', { cx: p.x, cy: p.y, r: R, fill: C.bg, stroke: C.cyan, 'stroke-width': 2.5 }),
        tx(p.x, p.y + 6, A.num[e], { fill: C.cyan, size: 17, w: 700, mono: true }),
        tx(p.x, p.y + R + 17, `day ${A.T[e]}`, { fill: C.amber, size: NARROW ? 13 * F : 15, w: 700, mono: true, halo: true }));
    });
    k.push(...labels);
  }

  // ---------- time chart ----------
  function drawTimeline(sch, sum) {
    const F = NARROW ? 1.15 : 1.25; // the time chart is drawn smaller on a laptop, so its text is scaled up
    const X0 = NARROW ? 40 : 56, X1 = VW - 20, TOP = 42, RH = 42, AX = TOP + N * RH + 2, k = [];
    if (!sch) {
      k.push(tx(VW / 2, 120, 'No time chart:', { fill: C.pink, size: 18 * F, w: 700 }),
        tx(VW / 2, 150, 'the jobs wait for each other in a loop.', { fill: C.pink, size: 15 * F }));
      tl.replaceChildren(...k); return;
    }
    const maxD = Math.max(10, sum), u = (X1 - X0) / maxD;
    const step = maxD <= (NARROW ? 12 : 16) ? 1 : maxD <= 28 ? 2 : 4;
    for (let g = 0; g <= maxD; g += step) {
      const x = X0 + g * u;
      k.push(s('line', { x1: x, x2: x, y1: TOP - 8, y2: AX, stroke: C.line }),
        tx(x, AX + 18, g, { fill: C.muted, size: 13 * F, mono: true }));
    }
    k.push(s('line', { x1: X0, x2: X1, y1: AX, y2: AX, stroke: C.muted, 'stroke-width': 2 }));
    ALL.forEach(i => {
      const a = acts[i], y = TOP + i * RH, x = X0 + sch.ES[i] * u, w = a.d * u;
      k.push(tx(X0 - 10, y + RH / 2 + 6, a.k, { fill: a.col, size: 17 * F, w: 700, a: 'end' }));
      const sc = succs(i), next = sc.length ? Math.min(...sc.map(b => sch.ES[b])) : sch.finish, spare = next - sch.EF[i];
      if (spare > 0) {
        k.push(s('rect', { x: x + w, y: y + 9, width: spare * u, height: RH - 18, rx: 5, fill: 'none', stroke: a.col, 'stroke-dasharray': '5 4', opacity: 0.7 }));
        k.push(tx(x + w + spare * u / 2, y + RH / 2 + 5, spare * u >= 64 ? `spare ${spare}` : `+${spare}`, { fill: a.col, size: 13 * F }));
      }
      k.push(s('rect', { x, y: y + 6, width: w, height: RH - 12, rx: 5, fill: a.col, 'fill-opacity': 0.88 }));
      const lab = `${sch.ES[i]}–${sch.EF[i]}`;
      if (w >= 48) k.push(tx(x + w / 2, y + RH / 2 + 5, lab, { fill: '#06202a', size: 14 * F, w: 700, mono: true }));
      else if (spare <= 0) {
        const fits = x + w + 5 + lab.length * 13 * F * 0.6 <= VW - 2; // no room on the right: put it before the bar
        k.push(tx(fits ? x + w + 5 : x - 5, y + RH / 2 + 5, lab, { fill: a.col, size: 13 * F, w: 700, mono: true, a: fits ? 'start' : 'end' }));
      }
    });
    const fx = X0 + sch.finish * u;
    k.push(s('line', { x1: fx, x2: fx, y1: TOP - 10, y2: AX, stroke: C.amber, 'stroke-width': 3 }),
      tx(Math.min(Math.max(fx, X0 + 70), X1 - 70), TOP - 18, `READY: DAY ${sch.finish}`, { fill: C.amber, size: 14 * F, w: 700, mono: true }));
    if (sum > sch.finish) {
      const sx = X0 + sum * u, right = sx > VW * 0.6;
      k.push(s('line', { x1: sx, x2: sx, y1: TOP - 4, y2: AX, stroke: C.pink, 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
        tx(right ? sx : sx + 4, AX + 40, `one after another: ${sum}`, { fill: C.pink, size: 13 * F, w: 700, a: right ? 'end' : 'start' }));
    }
    tl.replaceChildren(...k);
  }

  // ---------- text ----------
  function explain(sch, sum, A) {
    if (!sch) return 'The pink arrows make a loop. Each job in the loop waits for another one, so no job can ever start. Remove one pink rule.';
    const parts = [];
    sch.order.forEach(x => {
      const p = preds(x);
      if (p.length < 2) return;
      const late = Math.max(...p.map(q => sch.EF[q]));
      const win = p.filter(q => sch.EF[q] === late).map(q => acts[q].k);
      const lose = p.filter(q => sch.EF[q] < late).map(q => `${acts[q].k} (day ${sch.EF[q]})`);
      parts.push(`${acts[x].k} waits for the latest finish: ${win.join(' and ')} at day ${late}` + (lose.length ? `, not ${lose.join(', ')}.` : '.'));
    });
    const extra = [...rules].map(r => r.split('>').map(Number)).find(([a, b]) => redundant(a, b));
    if (extra) parts.push(`The dashed arrow ${acts[extra[0]].k} → ${acts[extra[1]].k} is not needed: ${acts[extra[1]].k} already waits for ${acts[extra[0]].k}.`);
    parts.push(sum > sch.finish
      ? `Teams working at the same time save ${sum} − ${sch.finish} = ${sum - sch.finish} days.`
      : `All jobs run one after another, so the project takes all ${sum} days.`);
    if (view === 'aoa' && A) parts.push(A.dummies
      ? `Dashed amber arrows are dummies: 0 days, they only keep a waiting rule.`
      : 'This drawing needs no dummy.');
    return parts.join(' ');
  }

  function draw() {
    const sch = schedule();
    const sum = acts.reduce((t, a) => t + a.d, 0);
    const A = sch ? buildAoa(sch) : null;

    // network
    const k = [];
    if (view === 'aoa' && !A) {
      k.push(tx(VW / 2, NH / 2 - 10, 'No arrow drawing:', { fill: C.pink, size: 18 * F, w: 700 }),
        tx(VW / 2, NH / 2 + 20, 'the rules make a loop.', { fill: C.pink, size: 15 * F }));
    } else if (view === 'aoa') drawAoa(A, k);
    else drawAon(sch, k);
    net.replaceChildren(...k);

    drawTimeline(sch, sum);

    // view buttons + hint
    viewBtns.aon.className = 'sim-btn ' + (view === 'aon' ? 'go' : 'ghost');
    viewBtns.aoa.className = 'sim-btn ' + (view === 'aoa' ? 'go' : 'ghost');
    hint.style.color = pick >= 0 ? C.amber : '';
    hint.textContent = view === 'aoa'
      ? 'Circles are events (moments). Arrows are jobs. Change rules in “Waiting rules”.'
      : pick >= 0 ? `Now tap the job that must wait for ${acts[pick].k}. Tap ${acts[pick].k} again to cancel.`
        : 'Tap a box, then another box, to add or remove a waiting arrow.';

    // result box
    statusEl.replaceChildren(sch ? pill(`READY AT DAY ${sch.finish}`, C.green) : pill('IMPOSSIBLE: LOOP', C.pink));
    const lines = [];
    if (!sch) {
      lines.push(['Impossible plan', C.pink], 'The jobs wait in a circle.', 'Nobody can start first.');
    } else if (view === 'aoa') {
      A.ord.forEach(e => {
        const inc = A.arrows.filter(a => a.to === e), name = `Event ${A.num[e]}`;
        if (!inc.length) lines.push(`${name}: day 0 (start)`);
        else if (inc.length === 1) {
          const a = inc[0];
          lines.push([`${name}: ${A.T[a.from]} + ${a.d} = ${A.T[e]} (${a.x < 0 ? 'dummy' : acts[a.x].k})`, a.x < 0 ? C.amber : acts[a.x].col]);
        } else lines.push([`${name}: max(${inc.map(a => `${A.T[a.from]}+${a.d}`).join(', ')}) = ${A.T[e]}`, C.cyan]);
      });
      lines.push([`Ready at day ${sch.finish}`, C.amber]);
    } else {
      sch.order.forEach(x => {
        const a = acts[x], p = preds(x), st = sch.ES[x];
        let t;
        if (!p.length) t = `${a.k} start:   0 + ${a.d} = ${sch.EF[x]}`;
        else if (p.length === 1) t = `${a.k} after ${acts[p[0]].k}: ${st} + ${a.d} = ${sch.EF[x]}`;
        else t = `${a.k} after ${p.map(q => acts[q].k).join(',')}: max(${p.map(q => sch.EF[q]).join(', ')}) = ${st}\n  ${st} + ${a.d} = ${sch.EF[x]}`;
        lines.push([t, a.col]);
      });
      lines.push([`Ready at day ${sch.finish}`, C.amber],
        [`All days added: ${acts.map(a => a.d).join(' + ')} = ${sum}`, C.muted]);
    }
    fbox(box, lines);
    note.textContent = explain(sch, sum, A);

    // durations
    acts.forEach((a, i) => { if (durVals[i]) durVals[i].textContent = `${a.d} day${a.d === 1 ? '' : 's'}`; });

    // rules list
    const list = [...rules].map(r => r.split('>').map(Number)).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    ruleList.replaceChildren(...(list.length ? list.map(([a, b]) => {
      const e = btn(`${acts[b].k} waits for ${acts[a].k}  ✕`, () => { rules.delete(a + '>' + b); msg = ''; pick = -1; draw(); }, 'ghost');
      const bad = reach(b, a);
      e.style.color = bad ? C.pink : acts[b].col;
      e.style.borderColor = bad ? C.pink : '#536485';
      e.setAttribute('aria-label', `Remove rule: ${acts[b].name} waits for ${acts[a].name}`);
      return e;
    }) : [h('span', { class: 'sim-note', style: { margin: 0 } }, 'No rules: every job can start at day 0.')]));
    msgEl.style.color = msg ? C.pink : '';
    msgEl.textContent = msg || 'Tap a rule to remove it. Each rule is one arrow in the drawing.';

    // challenges
    const d = acts.map(a => a.d);
    chal.update({
      lab: acts.map(a => a.k).join('') === 'LWBI',
      labRules: [...rules].sort().join(',') === DIAMOND.slice().sort().join(','),
      d, changed: d.filter((v, i) => v !== LAB[i].d).length,
      finish: sch ? sch.finish : -1,
      rules: new Set(rules),
    });
  }

  // tap boxes in the node drawing
  const toSvg = e => { const p = net.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(net.getScreenCTM().inverse()); };
  const onDown = e => {
    if (view !== 'aon') return;
    const p = toSvg(e);
    const x = ALL.find(i => nodePos[i] && Math.abs(p.x - nodePos[i].x) <= BW / 2 + 6 && Math.abs(p.y - nodePos[i].y) <= BH / 2 + 6);
    if (x != null) tapNode(x);
    else if (pick >= 0) { pick = -1; draw(); }
  };
  net.addEventListener('pointerdown', onDown);

  load(LAB, DIAMOND);
  return () => { net.removeEventListener('pointerdown', onDown); };
}