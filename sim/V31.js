export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;

  // Same cases as the video. Arc 0 = direct (start → end), arc 1 = start → middle, arc 2 = middle → end.
  const NETS = {
    freight: { names: ['Depot', 'Hub', 'Shop'], cost: [5, 1, 2], cap: 3, supply: 4, label: 'Freight', unit: 'crates', one: 'crate' },
    medical: { names: ['Warehouse', 'Centre', 'Clinic'], cost: [6, 2, 1], cap: 1, supply: 2, label: 'Medical supplies', unit: 'boxes', one: 'box' },
  };
  const ARCS = [[0, 2], [0, 1], [1, 2]];
  const GOLD = '#ffd166', BLUE = '#60a5fa', ORANGE = '#fb923c', REV = C.violet;
  const sg = v => (v < 0 ? '−' + (-v) : v > 0 ? '+' + v : '0');

  let net = 'freight', cost = NETS.freight.cost.slice(), hubCap = NETS.freight.cap, supply = NETS.freight.supply;
  let xd = supply, y = 0, hist = [], view = 'plan', sel = 0, msg = '', msgOk = true;
  const N = () => NETS[net].names;
  const isDefault = () => cost.join() === NETS[net].cost.join() && hubCap === NETS[net].cap && supply === NETS[net].supply;
  const bill = (d, m) => cost[0] * d + cost[1] * m + cost[2] * m;

  // The two possible cycles in the residual network
  function cycles() {
    const A = { key: 'A', cost: cost[1] + cost[2] - cost[0], parts: [hubCap - y, hubCap - y, xd],
      text: `${cost[1]} + ${cost[2]} − ${cost[0]}`,
      arcs: [[1, true], [2, true], [0, false]] };
    const B = { key: 'B', cost: cost[0] - cost[2] - cost[1], parts: [y, y],
      text: `${cost[0]} − ${cost[2]} − ${cost[1]}`,
      arcs: [[0, true], [2, false], [1, false]] };
    [A, B].forEach(c => { c.room = Math.max(0, Math.min(...c.parts)); });
    const pending = [A, B].find(c => c.cost < 0 && c.room > 0) || null;
    return { A, B, pending };
  }

  // UI
  const svg = s('svg', { viewBox: '0 0 700 440', style: 'touch-action: manipulation' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink } });
  const capLabel = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber } });
  const supLabel = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const netBtns = Object.keys(NETS).map(k => { const b = btn(NETS[k].label, () => setNet(k)); b.dataset.k = k; return b; });
  const viewBtns = [['plan', 'Delivery plan'], ['res', 'Residual network']].map(([k, t]) => { const b = btn(t, () => { view = k; draw(); }); b.dataset.k = k; return b; });
  const nextBtn = btn('Next step ›', next, 'go');
  const counter = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan } });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: deliver at the lowest cost'),
    h('p', { class: 'sub' }, 'Start by sending everything direct. Then look for a negative cycle and move goods around it until no saving is left.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0 } }, ...netBtns),
        h('div', { class: 'sim-row', style: { marginBottom: '.6rem' } }, ...viewBtns),
        svg,
        h('div', { class: 'sim-row' }, nextBtn, btn('Reset steps', resetFlow), counter),
        guessRow, guessFb,
        h('div', { class: 'sim-row' }, capLabel, btn('− place', () => { hubCap = Math.max(0, hubCap - 1); resetFlow(); }), btn('+ place', () => { hubCap = Math.min(6, hubCap + 1); msg = ''; draw(); })),
        h('div', { class: 'sim-row' }, supLabel, btn('− 1', () => { supply = Math.max(1, supply - 1); resetFlow(); }), btn('+ 1', () => { supply = Math.min(6, supply + 1); resetFlow(); })),
        h('div', { class: 'sim-row' }, selLabel),
        h('div', { class: 'sim-row' },
          btn('−1 coin', () => { cost[sel] = Math.max(0, cost[sel] - 1); resetFlow(); }), btn('+1 coin', () => { cost[sel] = Math.min(9, cost[sel] + 1); resetFlow(); }),
          btn('Other arc ›', () => { sel = (sel + 1) % 3; draw(); })),
        h('div', { class: 'sim-row' }, btn('Random costs', random), btn('Start again', () => setNet(net)))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Freight: press "Next step" until no negative cycle is left. What is the cheapest bill?',
      check: st => st.net === 'freight' && st.def && st.done,
      why: 'Fourteen coins: 3 crates through the hub (3 × 3 = 9) and 1 crate direct (5).' },
    { text: 'Freight: raise the hub capacity to 4. Find the new cheapest bill.',
      check: st => st.net === 'freight' && st.costDef && st.supply === 4 && st.hubCap === 4 && st.done,
      why: 'All 4 crates use the hub: 4 × 1 + 4 × 2 = 12 coins, two coins less than before.' },
    { text: 'Now make the hub capacity 5. Does the bill go down again?',
      check: st => st.net === 'freight' && st.costDef && st.supply === 4 && st.hubCap === 5 && st.done,
      why: 'No, it stays 12. No direct crate is left to cancel, so the negative cycle has no room.' },
    { text: 'Medical: change the costs so that sending both boxes direct is already the cheapest plan.',
      check: st => st.net === 'medical' && st.supply === 2 && st.done && st.steps === 0 && st.directBest,
      why: 'The cycle through the centre is no longer negative, so no change can lower the bill.' },
  ]);

  // Geometry (phone gets a narrower drawing so text stays big)
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const VW = NARROW ? 400 : 700, VH = 440, FS = NARROW ? 1.1 : 1;
  const P = NARROW ? [[58, 315], [200, 105], [342, 315]] : [[110, 320], [350, 105], [590, 320]];
  const BW = NARROW ? 106 : 132, BH = 54;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);

  const edgeT = (ux, uy) => Math.min(Math.abs(ux) > 1e-6 ? (BW / 2 + 4) / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? (BH / 2 + 4) / Math.abs(uy) : 1e9);
  function arrow(a, b, off, col, wd, dash) {
    const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const t = edgeT(ux, uy), AH = 15 * FS;
    const sx = x1 + ux * t + nx * off, sy = y1 + uy * t + ny * off, ex = x2 - ux * t + nx * off, ey = y2 - uy * t + ny * off;
    const bx = ex - ux * AH, by = ey - uy * AH;
    return {
      els: [s('line', { x1: sx, y1: sy, x2: bx, y2: by, stroke: col, 'stroke-width': wd, 'stroke-dasharray': dash, 'stroke-linecap': 'round' }),
        s('polygon', { points: `${ex},${ey} ${bx - uy * AH * .6},${by + ux * AH * .6} ${bx + uy * AH * .6},${by - ux * AH * .6}`, fill: col })],
      mid: (o, t = .5) => [x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o], d: `M${sx} ${sy} L${ex} ${ey}`,
    };
  }
  const T = (x, yy, t, col, size, extra = {}) => s('text', Object.assign({ x, y: yy, fill: col, 'font-size': size * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Consolas, monospace' }, extra), t);
  function tag2(x, yy, top, bottom, col, strong) {
    const W = 92 * FS, H = 48 * FS;
    return [s('rect', { x: x - W / 2, y: yy - H / 2, width: W, height: H, rx: 12, fill: C.bg, stroke: col, 'stroke-width': strong ? 3 : 1.5 }),
      T(x, yy - 3 * FS, top, col, 18), T(x, yy + 17 * FS, bottom, C.muted, NARROW ? 13 : 15)];
  }
  function crates(x, yy, count, col) {
    const out = [], sz = 13 * FS, gap = 4, shown = Math.min(count, 6), w0 = shown * (sz + gap) - gap;
    for (let i = 0; i < shown; i++) out.push(s('rect', { x: x - w0 / 2 + i * (sz + gap), y: yy - sz / 2, width: sz, height: sz, rx: 2, fill: col, stroke: C.bg, 'stroke-width': 1.5 }));
    if (count > 6) out.push(T(x + w0 / 2 + 18, yy + 5, `×${count}`, col, 14));
    return out;
  }

  // Actions
  function resetFlow() { xd = supply; y = 0; hist = []; msg = ''; draw(); }
  function setNet(k) { net = k; cost = NETS[k].cost.slice(); hubCap = NETS[k].cap; supply = NETS[k].supply; resetFlow(); }
  function random() { cost = [rnd(3, 9), rnd(0, 4), rnd(0, 4)]; hubCap = rnd(1, supply); resetFlow(); }
  function move(c) {
    const before = bill(xd, y), d = c.room;
    if (c.key === 'A') { xd -= d; y += d; } else { xd += d; y -= d; }
    hist.push({ c, d, before, after: bill(xd, y) });
  }
  function next() { const { pending } = cycles(); if (pending) move(pending); msg = ''; draw(); }
  function guess(v) {
    const { pending } = cycles(); if (!pending) return;
    if (v === pending.room) { msg = `Yes! ${v} is the smallest room on the cycle, so ${v} ${v === 1 ? NETS[net].one : NETS[net].unit} can move.`; msgOk = true; move(pending); }
    else { msg = v > pending.room ? `Too many: one arrow on the cycle has room for only ${pending.room}.` : `Not ${v}: take the smallest room on the cycle.`; msgOk = false; }
    draw();
  }

  function draw() {
    const n = N(), unit = NETS[net].unit, cy = cycles(), pend = cy.pending, done = !pend;
    const hl = (a, fw) => !!pend && pend.arcs.some(([e, f]) => e === a && f === fw);
    const flowOf = a => (a === 0 ? xd : y);
    const k = [];

    ARCS.forEach(([a, b], e) => {
      const g = s('g', { style: 'cursor:pointer' }), base = e === 0 ? BLUE : ORANGE, fl = flowOf(e);
      if (view === 'plan') {
        const A = arrow(a, b, 0, base, 3 + 1.5 * Math.min(fl, 4), fl > 0 ? null : '8 7');
        if (e === sel) g.append(arrow(a, b, 0, C.pink, 20, null).els[0]);
        g.append(...A.els);
        if (fl > 0) g.append(s('rect', { width: 12 * FS, height: 12 * FS, x: -6 * FS, y: -6 * FS, rx: 2, fill: base }, s('animateMotion', { dur: '2.4s', repeatCount: 'indefinite', path: A.d })));
        const [mx, my] = A.mid(e === 0 ? 34 : -46);
        g.append(...tag2(mx, my, `${cost[e]} coin${cost[e] === 1 ? '' : 's'}`, `flow ${fl}`, e === sel ? C.pink : base, e === sel));
        const [cx2, cy2] = A.mid(e === 0 ? -26 : 26);
        if (fl > 0) g.append(...crates(cx2, cy2, fl, base));
      } else {
        const room = e === 0 ? null : hubCap - y;
        if (room === null || room > 0) {
          const F = arrow(a, b, 11, hl(e, true) ? GOLD : base, hl(e, true) ? 6 : 3, null);
          g.append(...F.els);
          // direct: both labels below the line (forward at 30 %, undo at 70 %); hub arcs: forward label inside the triangle
          const [fx, fy] = e === 0 ? F.mid(40, .3) : F.mid(40, e === 1 ? .4 : .6);
          g.append(...tag2(fx, fy, sg(cost[e]), room === null ? 'no limit' : `room ${room}`, hl(e, true) ? GOLD : base, e === sel));
        }
        if (fl > 0) {
          const B = arrow(b, a, 11, hl(e, false) ? GOLD : REV, hl(e, false) ? 6 : 3, '9 6');
          g.append(...B.els);
          const [bx, by] = e === 0 ? B.mid(-40, .3) : B.mid(40);
          g.append(...tag2(bx, by, sg(-cost[e]), `cancel ${fl}`, hl(e, false) ? GOLD : REV, false));
        }
      }
      g.addEventListener('click', () => { sel = e; draw(); });
      k.push(g);
    });

    // Locations, net outflow, hub places
    const netOut = [supply, 0, -supply];
    P.forEach(([x, yy], i) => {
      k.push(s('rect', { x: x - BW / 2, y: yy - BH / 2, width: BW, height: BH, rx: 12, fill: C.card, stroke: i === 1 ? ORANGE : C.cyan, 'stroke-width': 3 }),
        s('text', { x, y: yy + 6 * FS, fill: C.ink, 'font-size': 17 * FS, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Segoe UI, Arial, sans-serif' }, n[i]));
      const ty = i === 1 ? yy - BH / 2 - 10 : yy + BH / 2 + 30;
      k.push(T(x, ty, sg(netOut[i]), netOut[i] > 0 ? C.green : netOut[i] < 0 ? C.pink : C.muted, 20));
    });
    const [hx, hy] = P[1], sz = 16 * FS, gap = 5, wAll = Math.max(1, hubCap) * (sz + gap) - gap;
    for (let i = 0; i < hubCap; i++) k.push(s('rect', { x: hx - wAll / 2 + i * (sz + gap), y: hy - BH / 2 - 34 - sz, width: sz, height: sz, rx: 3, fill: i < y ? ORANGE : 'none', stroke: ORANGE, 'stroke-width': 2 }));
    if (hubCap === 0) k.push(T(hx, hy - BH / 2 - 38, 'closed', C.pink, 14));
    svg.replaceChildren(...k);

    // Formula box
    const L = [];
    if (hist.length) {
      const hs = hist[hist.length - 1];
      L.push([`Step ${hist.length}: move ${hs.d} around the cycle`, C.cyan],
        [`Saving: ${hs.d} × ${-hs.c.cost} = ${hs.d * -hs.c.cost}`, C.green], [`Bill: ${hs.before} − ${hs.d * -hs.c.cost} = ${hs.after}`, C.green], ' ');
    }
    L.push(`Plan: ${xd} direct, ${y} through ${n[1]}`, [`Bill: ${cost[0]}×${xd} + ${cost[1]}×${y} + ${cost[2]}×${y} = ${bill(xd, y)} coins`, C.amber]);
    if (pend) {
      const names = pend.key === 'A' ? `${n[0]}→${n[1]}→${n[2]}, reverse direct` : `direct, reverse ${n[1]}→${n[2]}, reverse ${n[0]}→${n[1]}`;
      L.push(' ', [`Negative cycle: ${names}`, GOLD], [`Cycle cost: ${pend.text} = ${sg(pend.cost)}`, GOLD],
        [`Room: smallest of ${pend.parts.join(', ')} = ?`, C.amber]);
    } else {
      const say = (c, label) => {
        if (c.cost < 0) {
          const why = c.key === 'A' ? (hubCap - y <= 0 ? `${n[1].toLowerCase()} full` : `no direct ${NETS[net].one} left`) : `nothing to cancel`;
          return [`${label}: ${c.text} = ${sg(c.cost)}, but room 0 (${why})`, C.muted];
        }
        return [`${label}: ${c.text} = ${sg(c.cost)} → no saving`, C.muted];
      };
      L.push(' ', 'Check every cycle:', say(cy.A, `Via ${n[1]}`), say(cy.B, 'Back to direct'));
      if (xd > 0) L.push([`Direct + its reverse: ${cost[0]} − ${cost[0]} = 0`, C.muted]);
      if (y > 0 && hubCap > y) L.push([`Each ${n[1].toLowerCase()} arc + its reverse: 0`, C.muted]);
      L.push([`No negative cycle → cheapest plan ✓`, C.green], [`Minimum cost: ${bill(xd, y)} coins`, C.green]);
    }
    if (hist.length) L.push(['Bill so far: ' + [hist[0].before, ...hist.map(x => x.after)].join(' → '), C.muted]);
    fbox(box, L);

    note.textContent = view === 'res'
      ? 'Solid arrows can carry more (cost +). Dashed arrows are reverse arcs: they cancel goods already planned (cost −). Gold arrows show the negative cycle. Nothing travels backwards.'
      : `Net outflow = leaving − entering. ${n[0]} ${sg(supply)}, ${n[1]} 0, ${n[2]} ${sg(-supply)}. Orange squares above the ${n[1].toLowerCase()} are its places.`;

    // Controls
    netBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === net ? 'go' : 'ghost'); });
    viewBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === view ? 'go' : 'ghost'); });
    const [a, b] = ARCS[sel];
    selLabel.textContent = `Arc ${n[a]} → ${n[b]}: ${cost[sel]} coin${cost[sel] === 1 ? '' : 's'} per ${NETS[net].one}`;
    capLabel.textContent = `${n[1]} capacity: ${hubCap}`;
    supLabel.textContent = `${unit[0].toUpperCase() + unit.slice(1)} to deliver: ${supply}`;
    nextBtn.disabled = done; nextBtn.style.opacity = done ? .45 : 1;
    counter.textContent = `STEP ${hist.length} · BILL ${bill(xd, y)}`;
    if (pend) {
      guessRow.style.display = '';
      guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, `Guess: how many ${unit} can move around the cycle?`),
        ...[...new Set(pend.parts)].sort((p, q) => p - q).map(v => btn(String(v), () => guess(v))));
    } else guessRow.style.display = 'none';
    guessFb.textContent = msg;
    guessFb.style.color = msgOk ? C.green : C.pink;
    guessFb.style.display = msg ? '' : 'none';

    chal.update({ net, def: isDefault(), costDef: cost.join() === NETS[net].cost.join(), supply, hubCap, done, steps: hist.length,
      directBest: cost[0] <= cost[1] + cost[2] });
  }

  draw();
  return () => { svg.replaceChildren(); };
}
