// _line-geometry.mjs — what 080's number line overlay really drew, read back from the page, and the rules a label must meet.
// Shared by smoke-number-line-tools.mjs. Everything is in page pixels.

/** Label boxes, arc points, dots, tick numbers and the card, as drawn. */
export const geometry = (page) => page.evaluate(() => {
  const ov = document.getElementById('nlOverlay'), ovr = ov.getBoundingClientRect();
  const sc = ovr.width / (ov.viewBox.baseVal.width || ovr.width);
  const pts = (p) => {
    const len = p.getTotalLength(), out = [];
    for (let l = 0; l <= len; l += 2) { const q = p.getPointAtLength(l); out.push([ovr.left + q.x * sc, ovr.top + q.y * sc]); }
    const q = p.getPointAtLength(len); out.push([ovr.left + q.x * sc, ovr.top + q.y * sc]);
    return out;
  };
  const labels = [...ov.querySelectorAll('text')].map(t => {
    const r = t.getBoundingClientRect(), j = t.getAttribute('data-jump');
    return { text: t.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom, size: +t.getAttribute('font-size') * sc, h: r.height, jump: j === null ? null : +j, forced: t.getAttribute('data-forced') === '1' };
  });
  const arcs = [...ov.querySelectorAll('path')].filter(p => / [AC]/.test(p.getAttribute('d'))).map(p => {
    const a = pts(p);
    return { pts: a, d: p.getAttribute('d'), w: parseFloat(p.style.strokeWidth) || 0, dashed: !!p.style.strokeDasharray, from: a[0][0], to: a[a.length - 1][0] };
  });
  const shapes = [...ov.querySelectorAll('path')].map(p => ({ pts: pts(p), d: p.getAttribute('d'), w: parseFloat(p.style.strokeWidth) || 0 }));
  const circles = [...ov.querySelectorAll('circle')].map(c => { const r = c.getBoundingClientRect(); return { cx: (r.left + r.right) / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, fill: getComputedStyle(c).fill, stroke: getComputedStyle(c).stroke }; });
  const lineR = document.getElementById('nlLine').getBoundingClientRect();
  const ticks = [...document.querySelectorAll('.nl-tick-label')].map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom, cx: (r.left + r.right) / 2, shown: e.offsetParent !== null }; });
  const w = document.getElementById('numberLineWrap').getBoundingClientRect();
  return { labels, arcs, shapes, circles, dots: circles, line: { l: lineR.left, r: lineR.right, y: lineR.top + lineR.height / 2 }, ticks, card: { l: w.left, r: w.right, t: w.top, b: w.bottom },
    full: document.getElementById('pane-numberline').classList.contains('is-fullscreen') };
});

const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const shrink = (x, n = 1) => ({ l: x.l + n, r: x.r - n, t: x.t + n, b: x.b - n });
const inBox = ([x, y], A, pad = 0) => x > A.l - pad && x < A.r + pad && y > A.t - pad && y < A.b + pad;
const distTo = (poly, [cx, cy]) => { let best = Infinity; for (const [x, y] of poly) best = Math.min(best, Math.hypot(x - cx, y - cy)); return best; };

/** Every way a label may not sit; returns the problems found. A jump label belongs to its own arc: it must touch or break it,
    that arc must be the nearest to its middle, and no other arc may touch it. Other labels (ray, brace) touch nothing. */
export const clashes = (g) => {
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
};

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
