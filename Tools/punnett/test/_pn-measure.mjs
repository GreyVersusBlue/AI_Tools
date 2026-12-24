// _pn-measure.mjs: what the Punnett suites measure in the page (WS10, AI-492): words under 24px, words outside their box
// or on top of each other, and what the class needs being inside the window. Not a suite itself.

/* ── measured in the page: words under 24px, words outside their box, words on words ── */
export async function stageReport(page) {
  return page.evaluate(() => {
    const stage = document.getElementById('stage');
    const sr = stage.getBoundingClientRect();
    const small = [], outside = [], rects = [];
    const w = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const text = n.nodeValue.trim();
      if (!text) continue;
      const e = n.parentElement;
      if (e.closest('.sim-sr, [hidden], title, caption')) continue;
      if (!e.getClientRects().length) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden') continue;
      let px = parseFloat(cs.fontSize);
      const svg = e.closest('svg');
      if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) px *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      const range = document.createRange(); range.selectNodeContents(n);
      if (px < 23.95) small.push(`${text.slice(0, 30)} ${px.toFixed(1)}px`);
      const box = e.closest('td, th, figure, .pn-exp, .pn-ped, .pn-scene');
      const b = box.getBoundingClientRect();
      /* one rectangle per line, and the ink, not the em box: a glyph's box is taller than its capitals */
      for (const full of range.getClientRects()) {
        if (!full.width) continue;
        const r = { left: full.left, right: full.right, top: full.top + full.height * 0.2, bottom: full.bottom - full.height * 0.24 };
        if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.right > sr.right + 1 || r.left < sr.left - 1 || r.bottom > sr.bottom + 1) {
          outside.push(`${text.slice(0, 30)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] in [${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)}]`);
        }
        rects.push({ text: text.slice(0, 20), el: e, l: r.left, t: r.top, r: r.right, b: r.bottom });
      }
    }
    const overlap = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], c = rects[j];
      if (a.el === c.el) continue;
      const ix = Math.min(a.r, c.r) - Math.max(a.l, c.l), iy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
      /* a raised letter shares its line with the base letter: ignore a sliver under 3px either way */
      if (ix > 3 && iy > 3) overlap.push(`${a.text} / ${c.text}`);
    }
    return { small, outside, overlap, words: rects.length };
  });
}
/* the stage, and a question that is open, whole inside the window; nothing the class needs is below the fold */
export async function fitReport(page) {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight, bad = [];
    const need = ['#stage'];
    const q = document.querySelector('.sim-predict');
    /* what the class reads of a question: the question, its choices, and after Reveal the answer and why (not the teacher's own "Add a question" form) */
    if (q && !q.hidden) ['[data-sim-part="question"]', '[data-sim-part="choice"]:last-of-type', '[data-sim-part="answer"]:not([hidden])', '[data-sim-part="explain"]:not([hidden])'].forEach(x => { if (q.querySelector(x)) need.push(['.sim-predict', x]); });
    need.forEach(sel => {
      const node = Array.isArray(sel) ? document.querySelector(sel[0]).querySelector(sel[1]) : document.querySelector(sel);
      sel = Array.isArray(sel) ? sel.join(' ') : sel;
      const r = node.getBoundingClientRect();
      if (r.bottom > vh + 0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.left < -0.5) bad.push(`${sel} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] in ${vw}x${vh}`);
    });
    return { bad, fullscreen: document.getElementById('simApp').classList.contains('is-fullscreen') };
  });
}

