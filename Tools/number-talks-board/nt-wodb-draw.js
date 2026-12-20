/* nt-wodb-draw.js — 024 Number Talks Board: draws the picture cards of the
   "Which one doesn't belong?" sets (wishlist WM24). `NtWodbDraw` is the only
   global.

   A picture card is a drawing spec, never markup:
     { kind: 'poly',    points: [[x, y], ...] in a 100 x 100 box,
                        ticks: [n per side], right: [vertex], arrows: [[side, n]] }
     { kind: 'graph',   fn: 'line', m, b }  or  { fn: 'parabola', a, h, k }   (y = a(x − h)² + k, window −5..5)
     { kind: 'numline', min, max, points: [{ at, open }], ray: { from, dir: 1 | −1, open } }
     { kind: 'tape',    total: text, rows: [{ parts: [units], shade: n, nums: bool }] }
   `shapes(spec)` is pure: it returns { w, h, items } where each item is a
   plain primitive ({ t: 'line' | 'poly' | 'path' | 'circle' | 'rect' | 'text', ... }),
   so a test can read the drawing without a browser. `draw(doc, spec, label)`
   turns that into an SVG element with role="img" and the text label; the
   colours come from CSS (currentColor, class "fill", "soft", "open", "grid").
   Text in a drawing is built with textContent only. */
(function (root) {
  'use strict';

  var f = function (n) { return Math.round(n * 100) / 100; };

  function poly(spec) {
    var P = spec.points, n = P.length, out = [];
    out.push({ t: 'poly', pts: P.map(function (p) { return [p[0], p[1]]; }), cls: 'shape' });
    var dir = function (i) {
      var a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy);
      return { x: dx / len, y: dy / len, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
    };
    (spec.ticks || []).forEach(function (cnt, i) {
      var d = dir(i);
      for (var k = 0; k < cnt; k++) {
        var o = (k - (cnt - 1) / 2) * 5, cx = d.mx + d.x * o, cy = d.my + d.y * o;
        out.push({ t: 'line', x1: f(cx - d.y * 5), y1: f(cy + d.x * 5), x2: f(cx + d.y * 5), y2: f(cy - d.x * 5), cls: 'mark' });
      }
    });
    (spec.arrows || []).forEach(function (a) {
      var d = dir(a[0]);
      /* every arrow points the same way along parallel sides, and clears the tick marks */
      if (d.x < -1e-9 || (Math.abs(d.x) < 1e-9 && d.y > 0)) { d.x = -d.x; d.y = -d.y; }
      if ((spec.ticks || [])[a[0]] > 0) { var A = P[a[0]], B = P[(a[0] + 1) % n]; d.mx = (A[0] + B[0]) / 2 + (B[0] - A[0]) * 0.28; d.my = (A[1] + B[1]) / 2 + (B[1] - A[1]) * 0.28; }
      for (var k = 0; k < a[1]; k++) {
        var o = (k - (a[1] - 1) / 2) * 6, cx = d.mx + d.x * o, cy = d.my + d.y * o;
        var tx = cx + d.x * 3.2, ty = cy + d.y * 3.2;
        out.push({ t: 'path', d: 'M' + f(cx - d.x * 3.2 - d.y * 4.4) + ' ' + f(cy - d.y * 3.2 + d.x * 4.4) + 'L' + f(tx) + ' ' + f(ty) + 'L' + f(cx - d.x * 3.2 + d.y * 4.4) + ' ' + f(cy - d.y * 3.2 - d.x * 4.4), cls: 'mark' });
      }
    });
    (spec.right || []).forEach(function (v) {
      var p = P[v], a = P[(v + 1) % n], b = P[(v + n - 1) % n];
      var ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - p[0], vy = b[1] - p[1];
      var ul = Math.sqrt(ux * ux + uy * uy), vl = Math.sqrt(vx * vx + vy * vy), s = 9;
      ux = ux / ul * s; uy = uy / ul * s; vx = vx / vl * s; vy = vy / vl * s;
      out.push({ t: 'path', d: 'M' + f(p[0] + ux) + ' ' + f(p[1] + uy) + 'L' + f(p[0] + ux + vx) + ' ' + f(p[1] + uy + vy) + 'L' + f(p[0] + vx) + ' ' + f(p[1] + vy), cls: 'mark' });
    });
    return { w: 100, h: 100, items: out };
  }

  /* y = f(x) on the window −5..5, 10 units to a grid square */
  function graph(spec) {
    var out = [], X = function (x) { return f(50 + 10 * x); }, Y = function (y) { return f(50 - 10 * y); };
    for (var g = -5; g <= 5; g++) {
      out.push({ t: 'line', x1: X(g), y1: 0, x2: X(g), y2: 100, cls: g ? 'grid' : 'axis' });
      out.push({ t: 'line', x1: 0, y1: Y(g), x2: 100, y2: Y(g), cls: g ? 'grid' : 'axis' });
    }
    out.push({ t: 'rect', x: 0, y: 0, w: 100, h: 100, cls: 'frame' });
    var at = spec.fn === 'line'
      ? function (x) { return spec.m * x + spec.b; }
      : function (x) { return spec.a * (x - spec.h) * (x - spec.h) + spec.k; };
    var d = '', pen = false;
    for (var i = 0; i <= 200; i++) {
      var x = -5 + i * 0.05, y = at(x);
      if (y < -5 || y > 5) { pen = false; continue; }
      d += (pen ? 'L' : 'M') + X(x) + ' ' + Y(y);
      pen = true;
    }
    out.push({ t: 'path', d: d, cls: 'curve' });
    return { w: 100, h: 100, items: out };
  }

  function numline(spec) {
    var out = [], lo = spec.min, hi = spec.max, step = 200 / (hi - lo), Y = 26;
    var X = function (v) { return f(10 + (v - lo) * step); };
    out.push({ t: 'line', x1: 4, y1: Y, x2: 216, y2: Y, cls: 'axis' });
    for (var v = lo; v <= hi; v++) {
      out.push({ t: 'line', x1: X(v), y1: Y - 5, x2: X(v), y2: Y + 5, cls: 'axis' });
      out.push({ t: 'text', x: X(v), y: 52, s: String(v).replace('-', '−'), size: 13, anchor: 'middle' });
    }
    if (spec.ray) {
      var r = spec.ray, end = r.dir > 0 ? 214 : 6;
      out.push({ t: 'line', x1: X(r.from), y1: Y, x2: end, y2: Y, cls: 'curve' });
      out.push({ t: 'poly', pts: [[end, Y], [end - r.dir * 9, Y - 6], [end - r.dir * 9, Y + 6]], cls: 'fill' });
      out.push({ t: 'circle', cx: X(r.from), cy: Y, r: 6, cls: r.open ? 'open' : 'fill' });
    }
    (spec.points || []).forEach(function (p) {
      out.push({ t: 'circle', cx: X(p.at), cy: Y, r: 6, cls: p.open ? 'open' : 'fill' });
    });
    return { w: 220, h: 60, items: out };
  }

  function tape(spec) {
    var out = [], rows = spec.rows, top = spec.total ? 28 : 8, H = 26, G = 8;
    var most = Math.max.apply(null, rows.map(function (r) { return r.parts.reduce(function (a, b) { return a + b; }, 0); }));
    var unit = 200 / most;
    if (spec.total) {
      out.push({ t: 'path', d: 'M10 ' + (top - 4) + 'L10 ' + (top - 10) + 'L' + f(10 + most * unit) + ' ' + (top - 10) + 'L' + f(10 + most * unit) + ' ' + (top - 4), cls: 'axis' });
      out.push({ t: 'text', x: 110, y: top - 13, s: String(spec.total), size: 13, anchor: 'middle' });
    }
    rows.forEach(function (r, i) {
      var x = 10, y = top + i * (H + G);
      r.parts.forEach(function (u, j) {
        out.push({ t: 'rect', x: f(x), y: y, w: f(u * unit), h: H, cls: j < (r.shade || 0) ? 'soft' : 'frame' });
        if (r.nums) out.push({ t: 'text', x: f(x + u * unit / 2), y: y + 19, s: String(u), size: 13, anchor: 'middle' });
        x += u * unit;
      });
    });
    return { w: 220, h: top + rows.length * H + (rows.length - 1) * G + 8, items: out };
  }

  function shapes(spec) {
    return spec.kind === 'poly' ? poly(spec) : spec.kind === 'graph' ? graph(spec) : spec.kind === 'numline' ? numline(spec) : tape(spec);
  }

  var NS = 'http://www.w3.org/2000/svg';
  function draw(doc, spec, label) {
    var s = shapes(spec), svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'wodb-pic wodb-pic-' + spec.kind);
    svg.setAttribute('viewBox', '0 0 ' + s.w + ' ' + s.h);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    s.items.forEach(function (it) {
      var el;
      if (it.t === 'line') {
        el = doc.createElementNS(NS, 'line');
        ['x1', 'y1', 'x2', 'y2'].forEach(function (k) { el.setAttribute(k, it[k]); });
      } else if (it.t === 'poly') {
        el = doc.createElementNS(NS, 'polygon');
        el.setAttribute('points', it.pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '));
      } else if (it.t === 'path') {
        el = doc.createElementNS(NS, 'path'); el.setAttribute('d', it.d);
      } else if (it.t === 'circle') {
        el = doc.createElementNS(NS, 'circle');
        ['cx', 'cy', 'r'].forEach(function (k) { el.setAttribute(k, it[k]); });
      } else if (it.t === 'rect') {
        el = doc.createElementNS(NS, 'rect');
        ['x', 'y'].forEach(function (k) { el.setAttribute(k, it[k]); });
        el.setAttribute('width', it.w); el.setAttribute('height', it.h);
      } else {
        el = doc.createElementNS(NS, 'text');
        el.setAttribute('x', it.x); el.setAttribute('y', it.y);
        el.setAttribute('font-size', it.size); el.setAttribute('text-anchor', it.anchor);
        el.textContent = it.s;
      }
      if (it.cls) el.setAttribute('class', it.cls);
      svg.appendChild(el);
    });
    return svg;
  }

  root.NtWodbDraw = { shapes: shapes, draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);
