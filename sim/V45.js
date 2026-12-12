// V45 Try it: what is the demand bulletin worth?
// The learner sets the busy days, the flags on busy and quiet days and the bulletin fee with
// sliders, then folds the decision tree back step by step (count flags, Bayes' rule, choose after
// a flag, choose after no flag, fold back, value without the bulletin, perfect forecast).
// Every number is computed from the counts. Guess moment, random data, four challenges.
export default function mount(root, kit) {
  const { h, s, C, btn, pill, fbox, rnd, challenges } = kit;
  const BLUE = '#60a5fa', GOLD = '#ffd166', SM = C.cyan, LG = C.violet;
  const MONO = 'Consolas, monospace', SANS = 'Segoe UI, Arial, sans-serif';
  const PS = [4, 6], PL = [-2, 12];                 // profit [quiet, busy] for small and large
  const STEPS = ['Start', 'Count the flagged days', 'Bayes\' rule', 'Choose after a flag', 'Choose after no flag',
    'Fold the tree back', 'Compare with no bulletin', 'Price a perfect forecast'];

  let busy, fb, fq, fee100, k, msg = '', msgOk = true, right = false;
  const loadVideo = () => { busy = 40; fb = 30; fq = 10; fee100 = 0; k = 0; msg = ''; right = false; };
  loadVideo();

  // ---------- maths (exact, from counts) ----------
  const num = x => { const v = Math.round(x * 10000) / 10000; return (v < 0 ? '−' : '') + String(Math.abs(v)); };
  const par = x => (x < 0 ? `(${num(x)})` : num(x));
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const nice = (n, d) => d !== 0 && (n * 10000) % d === 0;
  const q = (n, d) => {                                   // n ÷ d as "0.75" or "13/3 ≈ 4.33"
    if (!d) return '—';
    if (nice(n, d)) return num(n / d);
    const g = gcd(n, d), sg = (n < 0) !== (d < 0) ? '−' : '';
    return `${sg}${Math.abs(n) / g}/${Math.abs(d) / g} ≈ ${num(Math.round(n / d * 100) / 100)}`;
  };
  const qf = (n, d) => {                                  // n ÷ d as "0.75" or "13/3" (no rounding)
    if (!d) return '—';
    if (nice(n, d)) return num(n / d);
    const g = gcd(n, d);
    return `${n < 0 ? '−' : ''}${Math.abs(n) / g}/${d / g}`;
  };
  function calc() {
    const quiet = 100 - busy, nf = fb + fq, nb0 = busy - fb, nq0 = quiet - fq, nn = nb0 + nq0;
    const SF = PS[1] * fb + PS[0] * fq, LF = PL[1] * fb + PL[0] * fq;
    const SN = PS[1] * nb0 + PS[0] * nq0, LN = PL[1] * nb0 + PL[0] * nq0;
    const S0 = PS[1] * busy + PS[0] * quiet, L0 = PL[1] * busy + PL[0] * quiet;
    const pick = (a, b) => (b > a ? 1 : a > b ? 0 : -1);
    const bestF = Math.max(SF, LF), bestN = Math.max(SN, LN), best0 = Math.max(S0, L0);
    const perf = Math.max(PS[1], PL[1]) * busy + Math.max(PS[0], PL[0]) * quiet;
    return { quiet, nf, nb0, nq0, nn, SF, LF, SN, LN, S0, L0, cF: pick(SF, LF), cN: pick(SN, LN), c0: pick(S0, L0),
      bestF, bestN, best0, withB: bestF + bestN, vsi: bestF + bestN - best0, perf, evpi: perf - best0 };   // all × 100
  }

  // ---------- DOM ----------
  const NARROW = (root.clientWidth || innerWidth) < 600;
  const F = NARROW ? 1.15 : 1, VW = NARROW ? 400 : 700, VH = NARROW ? 640 : 370, UP = NARROW ? 0 : 3;   // laptop: the 700-wide picture is drawn smaller, so small labels grow
  const svg = s('svg', { viewBox: `0 0 ${VW} ${VH}`, role: 'img', 'aria-label': '100 day cards and the booking tree' });
  const box = h('div'), note = h('div', { class: 'sim-note' }), ch = h('div');
  const stepPill = h('span', { class: 'sim-pill', style: { color: C.amber, borderColor: C.amber, fontSize: '1rem' } });
  const backBtn = btn('‹ Back', () => { if (k > 0) k--; draw(); });
  const nextBtn = btn('Next step ›', () => { if (k < 7) k++; draw(); }, 'go');
  const slider = (label, color, min, max, step, get, set) => {
    const lab = h('span', { style: { fontWeight: 650, color, flex: '1 1 13rem' } });
    const inp = h('input', { type: 'range', min, max, step, value: get(), 'aria-label': label,
      style: { flex: '1 1 10rem', minWidth: '0', accentColor: color, cursor: 'pointer', height: '2rem' },
      oninput: e => { set(+e.target.value); msg = ''; right = false; draw(); } });
    return { row: h('div', { class: 'sim-row' }, lab, inp), lab, inp };
  };
  const slBusy = slider('Busy days', BLUE, 0, 100, 1, () => busy, v => { busy = v; fb = Math.min(fb, busy); fq = Math.min(fq, 100 - busy); });
  const slFb = slider('Flags on busy days', BLUE, 0, 40, 1, () => fb, v => { fb = Math.min(v, busy); });
  const slFq = slider('Flags on quiet days', GOLD, 0, 60, 1, () => fq, v => { fq = Math.min(v, 100 - busy); });
  const slFee = slider('Bulletin fee', C.amber, 0, 300, 5, () => fee100, v => { fee100 = v; });
  const guessRow = h('div', { class: 'sim-row' });
  const guessFb = h('div', { class: 'sim-note', style: { fontWeight: 650 } });

  root.append(h('div', { class: 'sim' },
    h('h2', {}, 'Try it: what is the bulletin worth?'),
    h('p', { class: 'sub' }, 'A bulletin flags some days before we book. Fold the tree back one step at a time, then decide the highest fee worth paying.'),
    h('div', { class: 'sim-grid' },
      h('div', { class: 'sim-card' },
        svg,
        h('div', { class: 'sim-row' }, stepPill, backBtn, nextBtn, btn('Show all', () => { k = 7; draw(); }), btn('Reset', () => { k = 0; draw(); }, 'ghost')),
        guessRow, guessFb,
        slBusy.row, slFb.row, slFq.row, slFee.row,
        h('div', { class: 'sim-row' }, btn('New data (random)', random), btn('Back to the video numbers', () => { loadVideo(); draw(); }))),
      h('div', {},
        h('div', { class: 'sim-card' }, box, note),
        h('div', { class: 'sim-card' }, ch)))));

  const chal = challenges(ch, [
    { text: 'Video numbers: guess which tent to book after a flag, and get it right.',
      check: st => st.right && st.video,
      why: 'Yes! After a flag a busy day is likely, and the large tent earns 12 coins on busy days.' },
    { text: 'Video numbers: find the highest fee that leaves us at least as well off as without the bulletin.',
      check: st => st.video && st.vsi > 0 && st.fee100 === st.vsi,
      why: 'Yes! 6 − 1.2 = 4.8, the same as booking small without the bulletin. Any lower fee leaves us better off.' },
    { text: 'Keep 40 busy days. Change the flags so that the bulletin is worth nothing.',
      check: st => st.busy === 40 && st.vsi === 0,
      why: 'Right! If the bulletin never changes our booking, it adds nothing: we book the small tent with or without it.' },
    { text: 'Make the bulletin perfect: flag every busy day and no quiet day. Then compare with step 7.',
      check: st => st.busy > 0 && st.busy < 100 && st.fb === st.busy && st.fq === 0,
      why: 'Well done! A perfect bulletin is worth exactly the perfect-forecast gain (2.4 coins with 40 busy days). No bulletin can be worth more.' },
  ]);

  // ---------- actions ----------
  function random() {
    busy = rnd(25, 60); fb = rnd(Math.ceil(busy * .5), busy - 1); fq = rnd(1, Math.floor((100 - busy) * .3));
    fee100 = 0; k = 0; right = false; msg = 'New bulletin. Guess first: which tent after a flag?'; msgOk = true; draw();
  }
  function guess(g) {
    const c = calc();
    if (!c.nf) { msg = 'There are no flagged days. Add some flags first.'; msgOk = false; return draw(); }
    if (g === c.cF) { right = true; msg = c.cF === -1 ? 'Yes! After a flag both tents average the same.' : `Yes! After a flag the ${c.cF ? 'large' : 'small'} tent pays more on average.`; msgOk = true; if (k < 3) k = 3; }
    else { right = false; msg = 'Not quite. Among the flagged days, count how many are busy, then compare the averages.'; msgOk = false; }
    draw();
  }

  // ---------- drawing ----------
  const T = (x, y, txt, o = {}) => s('text', { x, y, fill: o.fill || C.ink, 'font-size': (o.size || 16) * F, 'font-weight': o.w || 700,
    'text-anchor': o.anchor || 'middle', 'font-family': o.font || MONO }, txt);

  function drawSvg(c) {
    const out = [];
    // 100 day cards: busy (flagged first), then quiet (flagged first)
    const cs = 24, gx = NARROW ? (VW - 240) / 2 : 12, gy = 30;
    out.push(T(gx, 20, '100 MARKET DAYS', { anchor: 'start', fill: C.muted, size: 13 + UP }));
    for (let i = 0; i < 100; i++) {
      const isB = i < busy, flag = isB ? i < fb : i - busy < fq, col = isB ? BLUE : GOLD;
      const x = gx + (i % 10) * cs, y = gy + Math.floor(i / 10) * cs;
      const dim = k >= 1 && k <= 3 ? !flag : k === 4 ? flag : false;
      out.push(s('rect', { x: x + 1, y: y + 1, width: cs - 3, height: cs - 3, rx: 4, fill: col, 'fill-opacity': dim ? .12 : .75 }));
      if (flag) out.push(s('polygon', { points: `${x + 6},${y + 5} ${x + 6},${y + 18} ${x + 8},${y + 18} ${x + 8},${y + 12} ${x + 17},${y + 8.5} ${x + 8},${y + 5}`, fill: C.bg, 'fill-opacity': dim ? .4 : 1 }));
    }
    const ly = gy + 10 * cs + 20;
    out.push(T(gx, ly, `■ busy ${busy}`, { anchor: 'start', fill: BLUE, size: 13 + UP }),
      T(gx + (NARROW ? 92 * F : 112), ly, `■ quiet ${c.quiet}`, { anchor: 'start', fill: GOLD, size: 13 + UP }),
      T(gx, ly + 18 * F + UP * 2, `⚑ flagged: ${fb} + ${fq} = ${c.nf}`, { anchor: 'start', fill: C.ink, size: 13 + UP }));

    // tree
    const R0 = NARROW ? [34, 460] : [300, 190], SQ = NARROW ? [[150, 370], [150, 530]] : [[430, 100], [430, 280]];
    const LX = NARROW ? 196 : 478, OFF = NARROW ? 26 : 34;
    const v100 = x => num(x / 100);
    // root (chance of flag)
    [0, 1].forEach(b => {
      const [sx, sy] = SQ[b];
      out.push(s('line', { x1: R0[0], y1: R0[1], x2: sx - 16, y2: sy, stroke: b ? C.muted : C.amber, 'stroke-width': 2.5 }));
      // each label sits on the open side of its line, so the line never crosses it
      const mx = (R0[0] + sx) / 2, my = (R0[1] + sy) / 2;
      const lx = NARROW ? (b ? 6 : mx - 4) : mx - (b ? 0 : 8), lyy = my + (NARROW ? (b ? 32 : -10) : (b ? 24 : -8));
      out.push(T(lx, lyy, b ? `no flag ${k >= 5 ? q(c.nn, 100) : ''}` : `flag ${k >= 5 ? q(c.nf, 100) : ''}`, { fill: b ? C.muted : C.amber, size: 13 + UP, anchor: NARROW && b ? 'start' : 'end' }));
    });
    out.push(s('circle', { cx: R0[0], cy: R0[1], r: 16, fill: C.card, stroke: C.amber, 'stroke-width': 3 }));
    // phone: no room beside the root, so the value goes in the list under the tree
    if (k >= 5) out.push(NARROW ? T(14, 580, `With the bulletin: ${v100(c.withB)} coins`, { anchor: 'start', fill: C.green, size: 14 })
      : T(R0[0], R0[1] + 36, `${v100(c.withB)} coins`, { fill: C.green, size: 14 + UP }));
    const branch = (b, show, S, L, n, choice, busyN) => {
      const [sx, sy] = SQ[b];
      out.push(s('rect', { x: sx - 16, y: sy - 16, width: 32, height: 32, rx: 4, fill: C.card, stroke: C.ink, 'stroke-width': 2.5 }));
      if (k >= (b ? 4 : 1)) out.push(T(sx, sy - 40, n ? `busy ${qf(busyN, n)}` : 'no days', { fill: BLUE, size: 12 + UP }));
      [[0, S, SM, 'Small'], [1, L, LG, 'Large']].forEach(([t, tot, col, name]) => {
        const ty = sy + (t ? OFF : -OFF) + (t ? 0 : 8), win = show && n && (choice === t || choice === -1);
        out.push(s('line', { x1: sx + 16, y1: sy, x2: LX - 4, y2: ty - 5, stroke: win ? C.green : col, 'stroke-width': win ? 4 : 2 }),
          T(LX, ty, `${name} ${show && n ? qf(tot, n) : '?'}${win ? ' ✓' : ''}`, { anchor: 'start', fill: win ? C.green : col, size: 15 + UP }));
      });
    };
    branch(0, k >= 3, c.SF, c.LF, c.nf, c.cF, fb);
    branch(1, k >= 4, c.SN, c.LN, c.nn, c.cN, c.nb0);
    if (k >= 6) out.push(T(NARROW ? 14 : 290, NARROW ? 604 : 342, `No bulletin: ${v100(c.best0)} coins`, { anchor: 'start', fill: C.muted, size: 14 + UP }));
    if (k >= 7) out.push(T(NARROW ? 14 : 290, NARROW ? 628 : 362, `Perfect forecast: ${v100(c.perf)} coins`, { anchor: 'start', fill: C.pink, size: 14 + UP }));
    svg.replaceChildren(...out);
  }

  function draw() {
    const c = calc(), L = [[`Step ${k}: ${STEPS[k]}`, C.cyan]], v = x => num(x / 100), fee = fee100 / 100;
    const tname = t => (t === -1 ? 'either tent' : t === 1 ? 'large' : 'small');
    if (k === 0) {
      L.push([`Busy days: ${busy} of 100, quiet days: ${c.quiet}`, C.ink],
        [`Flags on busy days: ${fb} of ${busy}`, BLUE], [`Flags on quiet days: ${fq} of ${c.quiet}`, GOLD],
        ['Small: 4 coins if quiet, 6 if busy.', SM], ['Large: loses 2 if quiet, earns 12 if busy.', LG],
        ['The tree shows each tent\'s average profit after a flag or no flag.', C.muted], 'Press "Next step".');
    }
    if (k === 1) {
      L.push(`Flagged days: ${fb} + ${fq} = ${c.nf}`);
      if (c.nf) L.push([`Busy after a flag: ${fb} ÷ ${c.nf} = ${q(fb, c.nf)}`, BLUE], [`Quiet after a flag: ${fq} ÷ ${c.nf} = ${q(fq, c.nf)}`, GOLD]);
      else L.push(['No flagged days: a flag never appears.', C.pink]);
    }
    if (k === 2) {
      L.push([busy ? `Busy chance ${q(busy, 100)} × flag rate ${qf(fb, busy)}` : 'No busy days: nothing to add', BLUE], [`  = ${q(fb, 100)}  (busy days with a flag)`, BLUE],
        [c.quiet ? `Quiet chance ${q(c.quiet, 100)} × flag rate ${qf(fq, c.quiet)}` : 'No quiet days: nothing to add', GOLD], [`  = ${q(fq, 100)}  (quiet days with a flag)`, GOLD],
        `Any flag: ${q(fb, 100)} + ${q(fq, 100)} = ${q(c.nf, 100)}`);
      if (c.nf) L.push([`Busy after a flag: ${q(fb, 100)} ÷ ${q(c.nf, 100)} = ${q(fb, c.nf)}`, C.green]);
    }
    const avgLines = (n, nb, nq, S, Lr, choice, when) => {
      if (!n) return [[`No days ${when}.`, C.pink]];
      const out = [];
      if (nice(nb, n)) {
        const pb = nb / n, pq = nq / n;
        out.push([`Large: ${num(pb)} × 12 + ${num(pq)} × (−2)`, LG], [`  = ${num(pb * 12)} − ${num(pq * 2)} = ${q(Lr, n)}`, LG],
          [`Small: ${num(pb)} × 6 + ${num(pq)} × 4`, SM], [`  = ${num(pb * 6)} + ${num(pq * 4)} = ${q(S, n)}`, SM]);
      } else {
        out.push([`Large: (12 × ${nb} + (−2) × ${nq}) ÷ ${n}`, LG], [`  = ${Lr} ÷ ${n} = ${q(Lr, n)}`, LG],
          [`Small: (6 × ${nb} + 4 × ${nq}) ÷ ${n}`, SM], [`  = ${S} ÷ ${n} = ${q(S, n)}`, SM]);
      }
      out.push(choice === -1 ? ['Same average: either tent.', C.amber] : [`Book ${tname(choice)} ${when}.`, C.green]);
      return out;
    };
    if (k === 3) L.push(`${fb} busy and ${fq} quiet flagged days`, ...avgLines(c.nf, fb, fq, c.SF, c.LF, c.cF, 'after a flag'));
    if (k === 4) L.push(`No flag: ${busy} − ${fb} = ${c.nb0} busy, ${c.quiet} − ${fq} = ${c.nq0} quiet`, ...avgLines(c.nn, c.nb0, c.nq0, c.SN, c.LN, c.cN, 'after no flag'));
    if (k >= 5) {
      const fT = c.nf ? `${q(c.nf, 100)} × ${qf(c.bestF, c.nf)} = ${v(c.bestF)}` : '0';
      const nT = c.nn ? `${q(c.nn, 100)} × ${qf(c.bestN, c.nn)} = ${v(c.bestN)}` : '0';
      if (k === 5) L.push(`Keep ${c.nf ? tname(c.cF) : '—'} after a flag, ${c.nn ? tname(c.cN) : '—'} after no flag.`,
        ['Flag: ' + fT, C.amber], ['No flag: ' + nT, C.muted], [`With the bulletin: ${v(c.bestF)} + ${v(c.bestN)} = ${v(c.withB)} coins`, C.green]);
      if (k >= 6) {
        L.push([`With the bulletin: ${v(c.withB)} coins per day`, C.green],
          [`No bulletin, small: ${q(c.quiet, 100)} × 4 + ${q(busy, 100)} × 6 = ${v(c.S0)}`, SM],
          [`No bulletin, large: ${q(c.quiet, 100)} × (−2) + ${q(busy, 100)} × 12 = ${v(c.L0)}`, LG],
          [`Best without it: ${v(c.best0)} (${tname(c.c0)})`, C.ink],
          [`Value of sample information: ${v(c.withB)} − ${v(c.best0)} = ${v(c.vsi)} coins per day`, C.amber],
          [`Fee ${num(fee)}: ${v(c.withB)} − ${num(fee)} = ${num(c.withB / 100 - fee)}  vs  ${v(c.best0)}`, C.ink],
          fee100 < c.vsi ? ['→ buy the bulletin: we gain on average', C.green]
            : fee100 === c.vsi ? ['→ break even: same as no bulletin', C.amber] : ['→ do not buy: the fee is too high', C.pink]);
      }
      if (k === 7) L.push(' ', [`Perfect: ${q(c.quiet, 100)} × 4 + ${q(busy, 100)} × 12 = ${v(c.perf)}`, C.pink],
        [`Gain: ${v(c.perf)} − ${v(c.best0)} = ${v(c.evpi)} coins per day`, C.pink], ['No bulletin can be worth more than this.', C.muted]);
    }
    fbox(box, L);
    note.textContent = k === 2 ? 'Careful: the flag rate asks which busy days get flags. The updated chance asks which flagged days are busy.'
      : k >= 5 ? 'Fold back: at each square keep the better tent, then weight each branch by its chance.'
      : 'Blue = busy, gold = quiet, the flag mark = a day the bulletin flagged.';

    drawSvg(c);
    stepPill.textContent = `Step ${k} of 7`;
    backBtn.disabled = k === 0; nextBtn.disabled = k === 7;
    backBtn.style.opacity = k === 0 ? .45 : 1; nextBtn.style.opacity = k === 7 ? .45 : 1;
    slBusy.lab.textContent = `Busy days: ${busy} of 100`; slBusy.inp.value = busy;
    slFb.inp.max = busy; slFb.lab.textContent = `Flags on busy days: ${fb} of ${busy}`; slFb.inp.value = fb;
    slFq.inp.max = c.quiet; slFq.lab.textContent = `Flags on quiet days: ${fq} of ${c.quiet}`; slFq.inp.value = fq;
    slFee.lab.textContent = `Bulletin fee: ${num(fee100 / 100)} coins per day`; slFee.inp.value = fee100;
    guessRow.replaceChildren(h('span', { style: { fontWeight: 650 } }, 'Guess: which tent pays more after a flag?'),
      btn('Small', () => guess(0)), btn('Large', () => guess(1)), btn('Same', () => guess(-1)));
    guessFb.textContent = msg; guessFb.style.color = msgOk ? C.green : C.pink; guessFb.style.display = msg ? '' : 'none';

    chal.update({ busy, fb, fq, fee100, vsi: c.vsi, right, video: busy === 40 && fb === 30 && fq === 10 });
  }

  draw();
  return () => {};
}
