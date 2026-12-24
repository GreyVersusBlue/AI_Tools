// _line-geometry.mjs — what 080's number line overlay really drew, read back from the page, and the rules a label must meet.
// Shared by smoke-number-line-tools.mjs. Everything is in page pixels.

/** Label boxes, arc points, dots, tick numbers and the card, as drawn. */
export function pageGeometry() {
  const ov = document.getElementById('nlOverlay'), ovr = ov.getBoundingClientRect();
  const sc = ovr.width / (ov.viewBox.baseVal.width || ovr.width);
  // The path's points every ~3 px, worked out from its own M L Q C Z commands (getPointAtLength is slow); any other command: ask the page
  const slow = (p) => {
    const len = p.getTotalLength(), out = [];
    for (let l = 0; l <= len; l += 3) { const q = p.getPointAtLength(l); out.push([ovr.left + q.x * sc, ovr.top + q.y * sc]); }
    const q = p.getPointAtLength(len); out.push([ovr.left + q.x * sc, ovr.top + q.y * sc]);
    return out;
  };
  const pts = (p) => {
    const d = p.getAttribute('d'), toks = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
    if (toks.some(t => /^[A-Za-z]$/.test(t) && !'MLCQZ'.includes(t))) return slow(p);
    const out = [], P = (x, y) => out.push([ovr.left + x * sc, ovr.top + y * sc]);
    let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
    const num = () => +toks[i++];
    while (i < toks.length) {
      if (/^[A-Za-z]$/.test(toks[i])) cmd = toks[i++];
      if (cmd === 'M') { cx = sx = num(); cy = sy = num(); P(cx, cy); cmd = 'L'; }
      else if (cmd === 'L') { const x = num(), y = num(), n = Math.max(1, Math.ceil(Math.hypot(x - cx, y - cy) * sc / 3)); for (let k = 1; k <= n; k++) P(cx + (x - cx) * k / n, cy + (y - cy) * k / n); cx = x; cy = y; }
      else if (cmd === 'Z') { const n = Math.max(1, Math.ceil(Math.hypot(sx - cx, sy - cy) * sc / 3)); for (let k = 1; k <= n; k++) P(cx + (sx - cx) * k / n, cy + (sy - cy) * k / n); cx = sx; cy = sy; }
      else if (cmd === 'Q') { const x1 = num(), y1 = num(), x = num(), y = num(), n = Math.max(2, Math.ceil((Math.hypot(x1 - cx, y1 - cy) + Math.hypot(x - x1, y - y1)) * sc / 3));
        for (let k = 1; k <= n; k++) { const u = k / n, v = 1 - u; P(v * v * cx + 2 * v * u * x1 + u * u * x, v * v * cy + 2 * v * u * y1 + u * u * y); } cx = x; cy = y; }
      else if (cmd === 'C') { const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num(), n = Math.max(2, Math.ceil((Math.hypot(x1 - cx, y1 - cy) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2)) * sc / 3));
        for (let k = 1; k <= n; k++) { const u = k / n, v = 1 - u; P(v * v * v * cx + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x, v * v * v * cy + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y); } cx = x; cy = y; }
      else return slow(p);
    }
    return out;
  };
  const labels = [...ov.querySelectorAll('text')].map(t => {
    const r = t.getBoundingClientRect(), j = t.getAttribute('data-jump');
    return { text: t.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom, size: +t.getAttribute('font-size') * sc, h: r.height, jump: j === null ? null : +j, forced: t.getAttribute('data-forced') === '1' };
  });
  const shapes = [...ov.querySelectorAll('path')].map(p => ({ pts: pts(p), d: p.getAttribute('d'), w: parseFloat(p.style.strokeWidth) || 0, dashed: !!p.style.strokeDasharray }));
  const arcs = shapes.filter(p => / [AC]/.test(p.d)).map(p => ({ pts: p.pts, d: p.d, w: p.w, dashed: p.dashed, from: p.pts[0][0], to: p.pts[p.pts.length - 1][0] }));
  const circles = [...ov.querySelectorAll('circle')].map(c => { const r = c.getBoundingClientRect(); return { cx: (r.left + r.right) / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, fill: getComputedStyle(c).fill, stroke: getComputedStyle(c).stroke }; });
  const lineR = document.getElementById('nlLine').getBoundingClientRect();
  const ticks = [...document.querySelectorAll('.nl-tick-label')].map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom, cx: (r.left + r.right) / 2, shown: e.offsetParent !== null }; });
  const w = document.getElementById('numberLineWrap').getBoundingClientRect();
  return { labels, arcs, shapes, circles, dots: circles, line: { l: lineR.left, r: lineR.right, y: lineR.top + lineR.height / 2 }, ticks, card: { l: w.left, r: w.right, t: w.top, b: w.bottom },
    full: document.getElementById('pane-numberline').classList.contains('is-fullscreen') };
}
export const geometry = (page) => page.evaluate(pageGeometry);

/** Every way a label may not sit; returns the problems found. A jump label belongs to its own arc: it must touch or break it,
    that arc must be the nearest to its middle, and no other arc may touch it. Other labels (ray, brace) touch nothing. */
export function clashes(g) {
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const shrink = (x, n = 1) => ({ l: x.l + n, r: x.r - n, t: x.t + n, b: x.b - n });
  const inBox = ([x, y], A, pad = 0) => x > A.l - pad && x < A.r + pad && y > A.t - pad && y < A.b + pad;
  const distTo = (poly, [cx, cy]) => { let best = Infinity; for (const [x, y] of poly) best = Math.min(best, Math.hypot(x - cx, y - cy)); return best; };
  const bad = [];
  g.labels.forEach((a, i) => {
    const A = shrink(a);
    if (a.l < g.card.l || a.r > g.card.r || a.t < g.card.t) bad.push(`"${a.text}" leaves the card`);
    g.labels.forEach((b, j) => { if (j > i && hit(A, shrink(b))) bad.push(`"${a.text}" overlaps "${b.text}"`); });
    const own = a.jump !== null ? g.arcs[a.jump] : null;
    if (a.jump !== null && !own) bad.push(`"${a.text}" names jump ${a.jump}, which has no arc`);
    g.shapes.forEach((sh, k) => {
      if (a.forced || (own && sh.d === own.d)) return;
      if (sh.pts.some(pt => inBox(pt, A, sh.w / 2))) bad.push(`"${a.text}" sits on another shape ${k} (${sh.d.slice(0, 28)})`);
    });
    if (own && !a.forced) {
      if (!own.pts.some(pt => inBox(pt, a, 2))) bad.push(`"${a.text}" does not touch its own arc`);
      const c = [(a.l + a.r) / 2, (a.t + a.b) / 2], dOwn = distTo(own.pts, c);
      g.arcs.forEach((o, k) => { if (o !== own && distTo(o.pts, c) < dOwn - 0.5) bad.push(`"${a.text}" is nearer arc ${k} than its own (${dOwn.toFixed(0)} vs ${distTo(o.pts, c).toFixed(0)})`); });
    }
    g.dots.forEach(d => { if (hit(A, d)) bad.push(`"${a.text}" sits on a point`); });
    if (A.b > g.line.y - 10 && A.t < g.line.y + 10) bad.push(`"${a.text}" sits on the line`);
    g.ticks.filter(t => t.shown).forEach(t => { if (hit(A, t)) bad.push(`"${a.text}" sits on the number ${t.text}`); });
  });
  return bad;
}

/** Sets a range and jumps in the page the quick way (no clicks) and lets it draw. */
export const setProblem = async (page, c) => {
  await page.evaluate((c) => {
    const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
    set('nlMin', c.lo); set('nlMax', c.hi);
    document.getElementById('nlClearJumps').click(); set('nlStart', c.start);
    c.steps.forEach(a => { set('nlStep', a); document.getElementById('nlAddJump').click(); });
  }, c);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
};

/** A seeded random problem of n jumps that stay on the line. */
export const randomProblem = (rnd, n, lo, hi) => {
  let cur = lo + Math.floor(rnd() * (hi - lo + 1)); const start = cur, steps = [];
  let guard = 0;
  while (steps.length < n && guard++ < 400) {
    const a = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * Math.min(9, hi - lo)));
    if (cur + a < lo || cur + a > hi) continue;
    steps.push(a); cur += a;
  }
  return { lo, hi, start, steps };
};
export const seeded = (seed) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

/** Many problems measured inside ONE evaluate (no round trip per problem): for each, the labels kept, the first clash, whether the
    last jump has its label and whether the pane's "left off" line is right. Returns one small record per problem. */
export const sweep = (page, problems) => page.evaluate(async ([gsrc, csrc, problems]) => {
  const geometry = (0, eval)('(' + gsrc + ')'), clashes = (0, eval)('(' + csrc + ')');
  const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const out = [];
  for (const c of problems) {
    set('nlMin', c.lo); set('nlMax', c.hi);
    document.getElementById('nlClearJumps').click(); set('nlStart', c.start);
    c.steps.forEach(a => { set('nlStep', a); document.getElementById('nlAddJump').click(); });
    const g = geometry(), cl = clashes(g), n = c.steps.length;
    // the note counts only if it can be SEEN: a box, displayed, visible, with the words (not merely a hidden attribute)
    const nt = document.getElementById('nlOffNote'), ncs = getComputedStyle(nt), nb = nt.getBoundingClientRect();
    const noteShown = ncs.display !== 'none' && ncs.visibility === 'visible' && nb.width > 0 && nb.height > 0 && /left off/.test(nt.textContent);
    const card = document.getElementById('numberLineWrap'), h0 = card.getBoundingClientRect().height, y0 = card.getBoundingClientRect().top, nh = nt.hidden;
    nt.hidden = true; const h1 = card.getBoundingClientRect().height, y1 = card.getBoundingClientRect().top; nt.hidden = nh;
    const noteSize = parseFloat(ncs.fontSize), noteBelow = nb.bottom <= innerHeight + 0.5 || !document.getElementById('pane-numberline').classList.contains('is-fullscreen');
    out.push({ c, n, arcs: g.arcs.length, labels: g.labels.length, bad: cl[0] || '', lastMissing: !g.labels.some(l => l.jump === n - 1),
      noteWrong: noteShown === (g.labels.length === n), noteMoves: Math.abs(h0 - h1) > 0.5 || Math.abs(y0 - y1) > 0.5, noteSize: noteShown ? noteSize : 99, noteOnScreen: noteShown ? noteBelow : true, minSize: g.labels.reduce((m, l) => Math.min(m, l.size), 99) });
  }
  return out;
}, [pageGeometry.toString(), clashes.toString(), problems]);
