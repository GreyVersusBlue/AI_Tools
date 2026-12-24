// _probe.mjs — what smoke-trade-ppf.mjs measures on the page (164 Trade & Opportunity Cost). `probe(page)` runs in the
// page and returns plain numbers: whether the board fits the window, whether any text spills out of its box, the
// smallest type the class reads, and, in each graph, whether any label lies on a line, a point, another label or
// outside the plot. Written so a failure names the element.
export function probe(page) {
  return page.evaluate(() => {
    const out = { problems: [], minFont: 1e9, minFontWhere: '', labels: 0, svgTextMin: 1e9, board: {} };
    const win = { w: window.innerWidth, h: window.innerHeight };
    const board = document.getElementById('board');
    const br = board.getBoundingClientRect();
    out.board = { sh: board.scrollHeight, ch: board.clientHeight, sw: board.scrollWidth, cw: board.clientWidth, top: Math.round(br.top), bottom: Math.round(br.bottom), win };
    const stageOn = board.classList.contains('is-fullscreen');
    const vis = e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ' "' + (e.textContent || '').trim().slice(0, 24) + '"';
    if (stageOn) {
      if (board.scrollHeight > board.clientHeight + 1) out.problems.push('the board is taller than the window: ' + board.scrollHeight + ' > ' + board.clientHeight);
      if (board.scrollWidth > board.clientWidth + 1) out.problems.push('the board is wider than the window: ' + board.scrollWidth + ' > ' + board.clientWidth);
    }
    const all = board.querySelectorAll('*');
    all.forEach(e => {
      if (!vis(e) || e.classList.contains('sr-only') || e.closest('.sr-only')) return;
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return;
      const r = e.getBoundingClientRect();
      if (stageOn && (r.left < -0.5 || r.top < -0.5 || r.right > win.w + 0.5 || r.bottom > win.h + 0.5)) out.problems.push('outside the window: ' + name(e) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
      const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (own) {
        const fs = parseFloat(getComputedStyle(e).fontSize);
        if (stageOn && fs < out.minFont) { out.minFont = fs; out.minFontWhere = name(e); }
        if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !/^(SELECT|OPTION)$/.test(e.tagName)) out.problems.push('text wider than its box: ' + name(e) + ' ' + e.scrollWidth + ' > ' + e.clientWidth);
        if (e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow !== 'visible') out.problems.push('text taller than its box: ' + name(e));
      }
    });
    // the graphs
    [0, 1].forEach(i => {
      const svg = document.getElementById('svg' + i), box = document.getElementById('box' + i);
      if (!svg || !vis(svg)) return;
      const sr = svg.getBoundingClientRect(), bx = box.getBoundingClientRect();
      if (Math.abs(sr.width - box.clientWidth) > 1.5 || Math.abs(sr.height - box.clientHeight) > 1.5) out.problems.push('graph ' + i + ' is not drawn at the size of its box');
      const vb = svg.viewBox.baseVal, scale = sr.width / vb.width;
      svg.querySelectorAll('text').forEach(t => { if (t.getAttribute('visibility') === 'hidden') return; const fs = parseFloat(t.getAttribute('font-size')) * scale; if (fs < out.svgTextMin) out.svgTextMin = fs; });
      // inside the svg: texts must be inside the svg and not on lines or each other
      const labs = Array.from(svg.querySelectorAll('.ppf-lab')), lines = [];
      svg.querySelectorAll('line.ppf-frontier, line.ppf-trade, line.ppf-leader').forEach(l => lines.push({ k: l.getAttribute('class'), el: l, a: [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')] }));
      svg.querySelectorAll('polygon.ppf-gain').forEach(p => { const pts = p.getAttribute('points').split(' ').map(s => s.split(',').map(Number)); for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; lines.push({ k: 'gain-edge', a: [a[0], a[1], b[0], b[1]] }); } });
      const marks = Array.from(svg.querySelectorAll('.ppf-start, .ppf-spec, .ppf-after')).map(m => { const b = m.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height, k: m.getAttribute('class') }; });
      const boxes = labs.map(t => { const b = t.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height, t: t.textContent }; });
      const hit = (s, r) => { let t0 = 0, t1 = 1; const dx = s[2] - s[0], dy = s[3] - s[1]; const p = [-dx, dx, -dy, dy], q = [s[0] - r.x, r.x + r.w - s[0], s[1] - r.y, r.y + r.h - s[1]]; for (let k = 0; k < 4; k++) { if (p[k] === 0) { if (q[k] < 0) return false; } else { const t = q[k] / p[k]; if (p[k] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } } return true; };
      const overlap = (a, b) => !(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5);
      const ax = svg.querySelector('line.ppf-axis');
      boxes.forEach((b, k) => {
        out.labels++;
        if (b.x < 0 || b.y < 0 || b.x + b.w > vb.width || b.y + b.h > vb.height) out.problems.push('graph ' + i + ': label outside the graph: ' + b.t);
        const own = labs[k].previousElementSibling;
        lines.forEach(l => { if (l.el !== own && hit(l.a, { x: b.x + 1, y: b.y + 2, w: b.w - 2, h: b.h - 4 })) out.problems.push('graph ' + i + ': label "' + b.t + '" lies on a line (' + l.k + ')'); });
        marks.forEach(m => { if (overlap(b, m)) out.problems.push('graph ' + i + ': label "' + b.t + '" lies on a point (' + m.k + ')'); });
        boxes.forEach((c, j) => { if (j > k && overlap(b, c)) out.problems.push('graph ' + i + ': labels overlap: "' + b.t + '" and "' + c.t + '"'); });
        if (labs[k].getAttribute('data-crowded')) out.problems.push('graph ' + i + ': no clear place for "' + b.t + '"');
      });
      // ticks and axis titles must not overlap each other
      const ticks = Array.from(svg.querySelectorAll('.ppf-tick, .ppf-axis-title')).map(t => { const b = t.getBoundingClientRect(); return { x: b.left - sr.left, y: b.top - sr.top, w: b.width, h: b.height, t: t.textContent, k: t.getAttribute('class') }; });
      ticks.forEach((a, k) => { ticks.forEach((c, j) => { if (j > k && overlap(a, c)) out.problems.push('graph ' + i + ': axis text overlaps: "' + a.t + '" and "' + c.t + '"'); }); if (a.x < -0.5 || a.y < -0.5 || a.x + a.w > vb.width + 0.5 || a.y + a.h > vb.height + 0.5) out.problems.push('graph ' + i + ': axis text outside: "' + a.t + '"'); });
    });
    return out;
  });
}
