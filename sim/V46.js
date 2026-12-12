// V46 Try it: choose a service roster with two goals.
// The learner moves the rosters on the wages / calls graph (tap a dot, then ± buttons), picks a
// method (efficient choices, weighted scores, penalty points, missed calls first), guesses the
// winner and reads the full working. Weight blocks and penalty points are knobs. The print shop
// case from the video, random rosters and three self-checking challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const GREY = '#6b7699', RED = '#ff6b8a', MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const COLS = [C.cyan, C.amber, C.violet];

  const CASES = {
    roster: { label: 'Service desk (video)', kind: 'roster', thing: 'calls', one: 'call', money: 'wages', tw: 30, tc: 20,
      opts: [['A', 24, 16], ['B', 30, 20], ['C', 34, 19]] },
    print: { label: 'Print shop (video)', kind: 'supplier', thing: 'copies', one: 'copy', money: 'cost', tw: 10, tc: 50,
      opts: [['D', 8, 49], ['E', 13, 50]] },
  };
  const METHODS = [
    { k: 'eff', name: 'Efficient choices', tip: 'A choice is beaten when another is at least as good on both goals and better on one. Beaten choices are set aside.' },
    { k: 'wt', name: 'Weighted scores', tip: 'Put both goals on a shared 0-to-1 scale. AHP sets the weights by comparing the goals. Multiply each score by its weight and add.' },
    { k: 'pen', name: 'Penalty points', tip: 'Only unwanted gaps count: missing calls and wages over the target. Wages below target cost nothing.' },
    { k: 'pri', name: 'Missed first', tip: 'First keep only the fewest missed calls. Compare wages over the target only among those.' },
  ];
  const MN = Object.fromEntries(METHODS.map(m => [m.k, m]));

  let cs, K, O, sel, method = 'eff', bc = 3, bs = 1, pm = 2, pe = 1, revealed, right, msg = '', msgOk = true;
  const load = key => {
    cs = key; K = CASES[key]; O = K.opts.map(([n, w, c]) => ({ n, w, c })); sel = 0;
    revealed = new Set(); right = ''; msg = ''; bc = 3; bs = 1; pm = 2; pe = 1;
  };
  load('roster');

  // ---------- maths ----------
  const num = x => { const v = Math.round(x * 100) / 100; return (v < 0 ? '−' : '') + String(Math.abs(v)); };
  const exact = x => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9;
  const eq = x => (exact(x) ? '=' : '≈');
  const beats = (p, o) => p.w <= o.w && p.c >= o.c && (p.w < o.w || p.c > o.c);
  function calc() {
    const beatBy = O.map(o => O.find(p => p !== o && beats(p, o)) || null);
    const eff = O.filter((o, i) => !beatBy[i]);
    const wMax = Math.max(...eff.map(o => o.w)), wMin = Math.min(...eff.map(o => o.w));
    const cMax = Math.max(...eff.map(o => o.c)), cMin = Math.min(...eff.map(o => o.c));
    const tb = bc + bs, wc = tb ? bc / tb : .5, ws = tb ? bs / tb : .5;
    const sav = o => (wMax === wMin ? 1 : (wMax - o.w) / (wMax - wMin));
    const cov = o => (cMax === cMin ? 1 : (o.c - cMin) / (cMax - cMin));
    const score = O.map((o, i) => (beatBy[i] ? null : ws * sav(o) + wc * cov(o)));
    const miss = O.map(o => Math.max(0, K.tc - o.c)), over = O.map(o => Math.max(0, o.w - K.tw));
    const pen = O.map((o, i) => pm * miss[i] + pe * over[i]);
    const winners = (vals, better) => {
      const ok = vals.map((v, i) => [v, i]).filter(([v]) => v !== null);
      const best = ok.reduce((a, [v]) => (better(v, a) ? v : a), ok[0][0]);
      return ok.filter(([v]) => Math.abs(v - best) < 1e-9).map(([, i]) => i);
    };
    const minMiss = Math.min(...miss), keep = O.map((o, i) => i).filter(i => miss[i] === minMiss);
    const minOver = Math.min(...keep.map(i => over[i]));
    return {
      beatBy, eff, wMax, wMin, cMax, cMin, wc, ws, sav, cov, score, miss, over, pen, keep, minMiss, minOver,
      win: {
        eff: O.map((o, i) => i).filter(i => !beatBy[i]),
        wt: winners(score, (v, a) => v > a + 1e-9),
        pen: winners(pen, (v, a) => v < a - 1e-9),
        pri: keep.filter(i => over[i] === minOver),
      },
    };
  }

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const F = NARROW ? 1.15 : 1, VW = NARROW ? 400 : 700, VH = NARROW ? 420 : 400, UP = NARROW ? 0 : 3;   // laptop: the 700-wide picture is drawn smaller, so labels grow
  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, style: 'touch-action: manipulation', role: 'img', 'aria-label': 'Wages and calls graph' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const caseBtns = Object.keys(CASES).map(k => { const b = btn(CASES[k].label, () => { load(k); draw(); }); b.dataset.k = k; return b; });
  const mBtns = METHODS.map(m => { const b = btn(m.name, () => { method = m.k; msg = ''; draw(); }); b.dataset.k = m.k; return b; });
  const selLabel = h('span', { class: 'sim-pill', style: { color: C.pink, borderColor: C.pink, fontSize: '1rem' } });
  const optBtns = h('div', { class: 'sim-row' });
  const stepper = (get, set, min, max) => {
    const lab = h('span', { style: { fontWeight: 650, flex: '1 1 12rem' } });
    const val = h('span', { class: 'sim-pill', style: { color: C.cyan, borderColor: C.cyan, minWidth: '2.6rem', textAlign: 'center', fontSize: '1rem' } });
    const minus = btn('−', () => { set(Math.max(min, get() - 1)); changed(); }), plus = btn('+', () => { set(Math.min(max, get() + 1)); changed(); });
    minus.style.minWidth = plus.style.minWidth = '48px';
    return { row: h('div', { class: 'sim-row' }, lab, h('span', { style: { display: 'inline-flex', gap: '.4rem', alignItems: 'center', flexWrap: 'nowrap', marginLeft: 'auto' } }, minus, val, plus)), lab, sync: () => { val.textContent = String(get()); } };
  };
  const stW = stepper(() => O[sel].w, v => { O[sel].w = v; }, 1, 60);
  const stC = stepper(() => O[sel].c, v => { O[sel].c = v; }, 1, 90);
  const stBc = stepper(() => bc, v => { bc = v; if (!bc && !bs) bs = 1; }, 0, 6);
  const stBs = stepper(() => bs, v => { bs = v; if (!bc && !bs) bc = 1; }, 0, 6);
  const stPm = stepper(() => pm, v => { pm = v; }, 0, 9);
  const stPe = stepper(() => pe, v => { pe = v; }, 0, 9);
  const knobs = h('div');
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: choose a roster with two goals'),
    h('p', { class: 'sub' }, 'Each dot is one choice: wages across, calls served up. Tap a dot to select it, then use − or + to change its numbers. Pick a method, guess the winner, then read the working.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        h('div', { class: 'sim-row', style: { marginTop: 0, marginBottom: '.6rem' } }, ...caseBtns, btn('New data (random)', random)),
        svg,
        optBtns, stW.row, stC.row,
        h('div', { class: 'sim-row' }, ...mBtns),
        knobs,
        guessRow, guessFb),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Service desk: change roster C so that no other roster beats it.',
      check: st => st.cs === 'roster' && st.cEff,
      why: 'Yes! No other roster beats C now, so C is efficient too.' },
    { text: 'Service desk (video rosters): move the weight blocks so the weighted score picks A.',
      check: st => st.cs === 'roster' && st.video && st.win.wt.length === 1 && st.win.wt[0] === 0,
      why: 'Right! With more blocks on savings than on coverage, A\'s full savings score counts more than B\'s full coverage score.' },
    { text: 'Print shop (video): change the penalty points so the penalty rule picks E, like "Missed first" does.',
      check: st => st.cs === 'print' && st.video && st.win.pen.length === 1 && st.win.pen[0] === 1,
      why: 'Well done! E is 3 coins over and D misses 1 copy. When that missing copy costs more points than E\'s extra coins, both rules pick E.' },
  ]);

  // ---------- actions ----------
  function changed() { msg = ''; right = ''; draw(); }
  function random() {
    const tw = rnd(20, 40), tc = rnd(15, 40);
    O = ['A', 'B', 'C'].map(n => ({ n, w: tw + rnd(-7, 5), c: tc + rnd(-5, 3) }));
    K = { ...CASES.roster, label: 'Random', tw, tc }; cs = 'random'; sel = 0;
    revealed = new Set(); right = ''; msg = 'New rosters. Guess first, then check.'; msgOk = true; draw();
  }
  function guess(g) {
    const c = calc(), W = c.win[method];
    if (method === 'eff') {
      const beaten = O.map((o, i) => i).filter(i => c.beatBy[i]);
      const ok = g === -1 ? beaten.length === 0 : beaten.includes(g);
      if (ok) { msg = g === -1 ? 'Yes! Nothing is beaten here: every choice is efficient.' : `Yes! ${O[g].n} is beaten by ${c.beatBy[g].n}.`; msgOk = true; revealed.add(method); right = method; }
      else { msg = 'Not quite. Look for a dot with another dot up and to the left of it (or level with it).'; msgOk = false; }
    } else {
      const ok = g === -1 ? W.length > 1 : W.length === 1 && W[0] === g;
      if (ok) { msg = g === -1 ? 'Yes! It is a tie.' : `Yes! ${MN[method].name} picks ${O[g].n}.`; msgOk = true; revealed.add(method); right = method; }
      else { msg = revealed.has(method) ? 'Not quite. Compare the numbers in the box again.' : 'Not quite. Try again, or tap "Show the working" to see the calculations.'; msgOk = false; }
    }
    draw();
  }

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, txt);

  function drawSvg(c, shown) {
    const out = [];
    const ws = [...O.map(o => o.w), K.tw], cs2 = [...O.map(o => o.c), K.tc];
    const xa = Math.min(...ws) - 3, xb = Math.max(...ws) + 3, ya = Math.min(...cs2) - 2, yb = Math.max(...cs2) + 2;
    const x0 = NARROW ? 52 : 70, x1 = VW - 20, y0 = 26, y1 = VH - 56;
    const X = w => x0 + (w - xa) / (xb - xa) * (x1 - x0), Y = v => y1 - (v - ya) / (yb - ya) * (y1 - y0);
    // good corner: within budget and at least the target
    out.push(s('rect', { x: x0, y: y0, width: X(K.tw) - x0, height: Y(K.tc) - y0, fill: C.green, 'fill-opacity': .07 }));
    out.push(s('line', { x1: x0, y1, x2: x1, y2: y1, stroke: C.muted, 'stroke-width': 1.5 }), s('line', { x1: x0, y1: y0, x2: x0, y2: y1, stroke: C.muted, 'stroke-width': 1.5 }));
    const stepX = Math.max(1, Math.ceil((xb - xa) / (NARROW ? 5 : 8))), stepY = Math.max(1, Math.ceil((yb - ya) / 6));
    for (let w = Math.ceil(xa); w <= xb; w += stepX) out.push(T(X(w), y1 + 18, String(w), { fill: C.muted, size: 12 + UP, w: 400 }));
    for (let v = Math.ceil(ya); v <= yb; v += stepY) out.push(T(x0 - 8, Y(v) + 4, String(v), { anchor: 'end', fill: C.muted, size: 12 + UP, w: 400 }));
    out.push(T((x0 + x1) / 2, y1 + 40 * F, `${K.money} (coins) →`, { fill: C.muted, size: 13 + UP }),
      T(x0 + 4, y0 - 10, `↑ ${K.thing} served`, { anchor: 'start', fill: C.muted, size: 13 + UP }));
    out.push(s('line', { x1: X(K.tw), y1: y0, x2: X(K.tw), y2: y1, stroke: C.green, 'stroke-dasharray': '6 5', 'stroke-width': 2 }),
      s('line', { x1: x0, y1: Y(K.tc), x2: x1, y2: Y(K.tc), stroke: C.green, 'stroke-dasharray': '6 5', 'stroke-width': 2 }),
      T(X(K.tw) + 6, y1 - 8, `target ${K.tw}`, { anchor: 'start', fill: C.green, size: 12 + UP }),
      T(x1, Y(K.tc) - 6, `target ${K.tc}`, { anchor: 'end', fill: C.green, size: 12 + UP }));
    const W = c.win[method];
    O.forEach((o, i) => {
      const x = X(o.w), y = Y(o.c), beaten = shown && method !== 'pen' && method !== 'pri' && c.beatBy[i], col = beaten ? GREY : COLS[i % 3];
      if (shown && method === 'eff' && c.beatBy[i]) {
        const p = c.beatBy[i];
        out.push(s('line', { x1: x, y1: y, x2: X(p.w), y2: Y(p.c), stroke: GREY, 'stroke-dasharray': '4 4', 'stroke-width': 2 }));
      }
      if (shown && method === 'pen') {
        if (c.miss[i]) out.push(s('line', { x1: x, y1: y, x2: x, y2: Y(K.tc), stroke: RED, 'stroke-width': 4 }));
        if (c.over[i]) out.push(s('line', { x1: x, y1: y, x2: X(K.tw), y2: y, stroke: RED, 'stroke-width': 4 }));
      }
      const win = shown && method !== 'eff' && W.includes(i);
      const g = s('g', { style: 'cursor:pointer' });
      if (i === sel) g.append(s('circle', { cx: x, cy: y, r: 20, fill: C.pink, 'fill-opacity': .22 }));
      if (win) g.append(s('circle', { cx: x, cy: y, r: 17, fill: 'none', stroke: W.length > 1 ? C.amber : C.green, 'stroke-width': 4 }));
      g.append(s('circle', { cx: x, cy: y, r: 11, fill: beaten ? C.card : col, stroke: col, 'stroke-width': 3 }),
        s('circle', { cx: x, cy: y, r: 26, fill: '#000', 'fill-opacity': 0.001 }));
      let lab = NARROW ? o.n : `${o.n} (${o.w}, ${o.c})`;
      if (shown && method === 'eff') lab += beaten ? ` beaten by ${c.beatBy[i].n}` : ' efficient';
      if (shown && method === 'wt' && c.score[i] !== null) lab += `  score ${num(c.score[i])}`;
      if (shown && method === 'pen') lab += `  ${c.pen[i]} pts`;
      if (win) lab += W.length > 1 ? ' tie' : ' ✓';
      const onRight = x > (x0 + x1) / 2;
      g.append(T(x + (onRight ? -18 : 18), y - 14, lab, { anchor: onRight ? 'end' : 'start', fill: win ? C.green : col, size: 14 + UP }));
      g.addEventListener('click', () => { sel = i; draw(); });
      out.push(g);
    });
    svg.replaceChildren(...out);
  }

  function draw() {
    if (sel >= O.length) sel = 0;
    const c = calc(), shown = revealed.has(method), th = K.thing, one = K.one;
    drawSvg(c, shown);
    const L = [[MN[method].name, C.cyan]];
    const names = W => W.map(i => O[i].n).join(' and ');
    if (!shown) {
      L.push(method === 'eff' ? 'Guess first: which choice is beaten?' : `Guess first: which ${K.kind} does it pick?`, ['Or press "Show the working".', C.muted]);
    } else if (method === 'eff') {
      O.forEach((o, i) => {
        const p = c.beatBy[i];
        if (p) L.push([`${p.n} vs ${o.n}: ${o.w} − ${p.w} = ${o.w - p.w} coins less, ${p.c} − ${o.c} = ${p.c - o.c} more ${th}`, COLS[i % 3]], [`  → ${o.n} is beaten by ${p.n}`, GREY]);
      });
      L.push([`Efficient: ${names(c.win.eff)}`, C.green]);
      if (c.eff.length > 1) {
        const [a, b] = [...c.eff].sort((u, v) => u.w - v.w);
        if (b.c > a.c) L.push(`${a.n} → ${b.n}: ${b.w} − ${a.w} = ${b.w - a.w} extra coins buy ${b.c} − ${a.c} = ${b.c - a.c} extra ${th}`);
      }
    } else if (method === 'wt') {
      const bt = bc + bs || 2;
      L.push([c.wMax === c.wMin ? 'Equal wages: savings score = 1 for each efficient choice' : `Savings = (${c.wMax} − ${K.money}) ÷ ${c.wMax - c.wMin}`, C.muted],
        [c.cMax === c.cMin ? `Equal ${th}: coverage score = 1 for each efficient choice` : `Coverage = (${th} − ${c.cMin}) ÷ ${c.cMax - c.cMin}`, C.muted],
        [`Weights (AHP blocks): coverage ${bc} ÷ ${bt} ${eq(c.wc)} ${num(c.wc)}, savings ${bs} ÷ ${bt} ${eq(c.ws)} ${num(c.ws)}`, C.amber]);
      const rounded = !exact(c.wc) || !exact(c.ws)
        || O.some((o, i) => !c.beatBy[i] && (!exact(c.sav(o)) || !exact(c.cov(o)) || !exact(c.score[i])));
      O.forEach((o, i) => {
        if (c.beatBy[i]) { L.push([`${o.n}: set aside (beaten by ${c.beatBy[i].n})`, GREY]); return; }
        const sv = c.sav(o), cv = c.cov(o);
        L.push([`${o.n}: savings ${eq(sv) === '=' ? '' : '≈ '}${num(sv)}, coverage ${eq(cv) === '=' ? '' : '≈ '}${num(cv)}`, COLS[i % 3]],
          [`  ${num(c.ws)} × ${num(sv)} + ${num(c.wc)} × ${num(cv)} ${rounded ? '≈' : '='} ${num(c.score[i])}`, COLS[i % 3]]);
      });
      if (rounded) L.push(['≈ means rounded for display. The winner uses the full numbers.', C.muted]);
      L.push(c.win.wt.length > 1 ? [`Tie: ${names(c.win.wt)}`, C.amber] : [`Highest score → ${names(c.win.wt)}`, C.green]);
    } else if (method === 'pen') {
      L.push([`${pm} points per missing ${one}, ${pe} per coin over ${K.tw}`, C.amber]);
      O.forEach((o, i) => {
        L.push([`${o.n}: missing ${Math.max(0, K.tc - o.c)}, over ${Math.max(0, o.w - K.tw)}`, COLS[i % 3]],
          [`  ${c.miss[i]} × ${pm} + ${c.over[i]} × ${pe} = ${c.pen[i]} points`, COLS[i % 3]]);
      });
      L.push(c.win.pen.length > 1 ? [`Tie: ${names(c.win.pen)}`, C.amber] : [`Fewest points → ${names(c.win.pen)}`, C.green]);
    } else {
      L.push(`1. Missing ${th}: ` + O.map((o, i) => `${o.n} ${c.miss[i]}`).join(', '));
      L.push([`   fewest = ${c.minMiss} → keep ${names(c.keep)}`, C.amber]);
      L.push(`2. Coins over ${K.tw}: ` + c.keep.map(i => `${O[i].n} ${c.over[i]}`).join(', '));
      L.push(c.win.pri.length > 1 ? [`Tie: ${names(c.win.pri)}`, C.amber] : [`→ pick ${names(c.win.pri)}`, C.green]);
    }
    if (method !== 'eff' && shown) {
      L.push(' ', [`Gap check: ${K.thing} + shortfall − surplus = ${K.tc}`, C.muted]);
      O.forEach((o, i) => L.push([`${o.n}: ${o.c} + ${Math.max(0, K.tc - o.c)} − ${Math.max(0, o.c - K.tc)} = ${K.tc}`, C.muted]));
      L.push([`${K.money} + savings − excess = ${K.tw}`, C.muted]);
      O.forEach(o => L.push([`${o.n}: ${o.w} + ${Math.max(0, K.tw - o.w)} − ${Math.max(0, o.w - K.tw)} = ${K.tw}`, C.muted]));
    }
    fbox(box, L);
    note.textContent = method === 'pen' ? `Count missing ${th} and coins over the target (goal programming). Spending below the target adds no penalty points.`
      : method === 'pri' ? `First compare missing ${th}. Compare coins over the target only if tied.`
      : MN[method].tip;

    caseBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === cs ? 'go' : 'ghost'); });
    mBtns.forEach(b => { b.className = 'sim-btn ' + (b.dataset.k === method ? 'go' : ''); });
    optBtns.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Move:'), ...O.map((o, i) => {
      const b = btn(o.n, () => { sel = i; draw(); });
      b.style.borderColor = COLS[i % 3]; b.style.background = i === sel ? COLS[i % 3] : '#18213a'; b.style.color = i === sel ? '#06202a' : COLS[i % 3];
      return b;
    }), selLabel);
    selLabel.textContent = `${K.kind} ${O[sel].n}: ${O[sel].w} coins, ${O[sel].c} ${th}`;
    stW.lab.textContent = `${O[sel].n}: ${K.money} (coins)`; stW.sync();
    stC.lab.textContent = `${O[sel].n}: ${th} served`; stC.sync();
    stBc.lab.textContent = 'Blocks for coverage'; stBc.sync();
    stBs.lab.textContent = 'Blocks for savings'; stBs.sync();
    stPm.lab.textContent = `Points per missing ${one}`; stPm.sync();
    stPe.lab.textContent = 'Points per coin over'; stPe.sync();
    knobs.replaceChildren(...(method === 'wt' ? [stBc.row, stBs.row] : method === 'pen' ? [stPm.row, stPe.row] : []));
    guessRow.replaceChildren(
      h('span', { style: { fontWeight: 650 } }, method === 'eff' ? 'Guess: which one is beaten?' : `Guess: which ${K.kind} wins?`),
      ...O.map((o, i) => btn(o.n, () => guess(i))), btn(method === 'eff' ? 'None' : 'Tie', () => guess(-1)),
      shown ? '' : btn('Show the working', () => { revealed.add(method); msg = ''; draw(); }, 'ghost'));
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    const def = CASES[cs];
    const video = !!def && def.opts.every(([n, w, cc], i) => O[i] && O[i].w === w && O[i].c === cc);
    const abVideo = O[0].w === 24 && O[0].c === 16 && O[1].w === 30 && O[1].c === 20;
    chal.update({ cs, video, win: c.win, cEff: cs === 'roster' && abVideo && !c.beatBy[2], right });
  }

  draw();
  return () => {};
}
