/* gl-core.js — GeoLab, the pure side of 150 Geoboard & Area/Volume Lab (wishlist WM04, part 1: the geoboard; AI-396).

   No DOM, no storage, no Math.random. Every number the Geoboard tab shows comes from here.

   A PEG is [x, y], two whole numbers, x to the right and y UP (the page flips y when it draws). A BAND is an array of
   pegs in order; the last peg joins back to the first. All arithmetic is on whole numbers, so every area is exact:
   area2() is TWICE the area (a whole number for any lattice polygon, which is why it is the thing passed around), and
   a perimeter is kept as a whole number plus whole multiples of square roots (6 + 2√2), never as a rounded decimal.

   Functions:
     area2(poly)         twice the area by the shoelace formula (always >= 0); signed2(poly) keeps the sign (CCW > 0)
     boundary(poly)      B, the pegs ON the band: the sum over the sides of gcd(|dx|, |dy|)
     inside(poly)        the pegs strictly inside the band, found by testing each peg of the bounding box (exact)
     pick(poly)          { B, I, twice, area, pegsInside }: the area by Pick's theorem, I + B/2 - 1, from the pegs counted
                         (twice = 2I + B - 2; the suite checks it against the shoelace on 2,000 random bands)
     perimeter(poly)     { text: "6 + 2√2", value, whole, radicals: { m: coefficient }, sides: [{ i, from, to, len2, text, value }] }
     sideText(len2)      the length of a side whose squared length is len2: "5", "√5", "2√2"
     simple(poly)        { ok, reason }: false for fewer than 3 pegs, a repeated peg, all pegs on one line, two sides that
                         cross or touch (a peg on another side counts) or a side doubling back over the one before it
     canAdd(chain, p)    { ok, reason }: may peg p be added to an OPEN band (the chain so far)? The new side may not touch
                         an earlier one, and p may not be a peg the chain already uses
     decompose(poly)     { ok, mode, pieces, total2, reason }. The pieces of a figure, each { kind: 'rect' | 'tri', sign,
                         a2 (twice its area), formula, ... }. mode 'add': the pieces tile the band (cut by vertical lines
                         through its pegs, or by horizontal ones if that leaves whole-number sizes); mode 'enclose' (a
                         convex band that cannot be cut so): the bounding rectangle minus right triangles and trapezoids'
                         pieces at its corners (sign -1). total2 = the signed sum of a2 = area2(poly); ok is false, with a
                         reason, for a band that cannot be split into pieces with whole-number sizes (a concave band with
                         a side slanting across several cuts).
     countCells(poly)    for every unit square the band touches, the exact part of it the band covers as a fraction n/d;
                         { cells, full, half, other, none, total } with total the same exact area as area2/2
     fmtArea(a2)         "6", "4.5": twice-area as an area in text
     pickText(p)         the line "A = I + B/2 − 1 = 3 + 8/2 − 1 = 6"
     NETS, netAreas, iso are parts 2 and 3 (nets and volume) and are not here yet.

   Plain global script (the page loads it with <script src>); the suite loads it with createRequire. */
(function (root) {
  'use strict';

  var MINUS = '−', SQRT = '√', HALF = '½', TIMES = '×';

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
  function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }

  /* ---------- area, pegs, Pick ---------- */
  function signed2(poly) {
    var s = 0;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s;
  }
  function area2(poly) { return Math.abs(signed2(poly)); }

  function boundary(poly) {
    var b = 0;
    for (var i = 0; i < poly.length; i++) {
      var d = sub(poly[(i + 1) % poly.length], poly[i]);
      b += gcd(d[0], d[1]);
    }
    return b;
  }
  function onSegment(a, b, p) {
    return cross(a, b, p) === 0 &&
      p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
      p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
  }
  /* 'on' | 'in' | 'out': exact, by the crossing-number rule with the half-open edge convention */
  function locate(poly, p) {
    var inside = false, n = poly.length;
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n];
      if (onSegment(a, b, p)) return 'on';
      if ((a[1] > p[1]) !== (b[1] > p[1])) {
        /* the edge crosses the horizontal line through p: is the crossing to the right of p? */
        var c = cross(a, b, p);
        if (b[1] > a[1] ? c > 0 : c < 0) inside = !inside;
      }
    }
    return inside ? 'in' : 'out';
  }
  function bbox(poly) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    poly.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }
  /* every peg of the bounding box, sorted into on the band, inside it */
  function pegs(poly) {
    var r = { on: [], inside: [] };
    if (!poly.length) return r;
    var b = bbox(poly);
    for (var x = b.x0; x <= b.x1; x++) for (var y = b.y0; y <= b.y1; y++) {
      var w = locate(poly, [x, y]);
      if (w === 'on') r.on.push([x, y]); else if (w === 'in') r.inside.push([x, y]);
    }
    return r;
  }
  function inside(poly) { return pegs(poly).inside; }
  function pick(poly) {
    var p = pegs(poly), B = p.on.length, I = p.inside.length;
    /* B counted peg by peg must equal the sum of gcds along the sides; a disagreement means the band is not simple */
    return { B: B, I: I, twice: 2 * I + B - 2, area: (2 * I + B - 2) / 2, pegsInside: p.inside, pegsOn: p.on, boundarySum: boundary(poly) };
  }
  function fmtArea(a2) { return a2 % 2 === 0 ? String(a2 / 2) : String((a2 - 1) / 2) + '.5'; }
  function pickText(p) {
    return 'A = I + B/2 ' + MINUS + ' 1 = ' + p.I + ' + ' + p.B + '/2 ' + MINUS + ' 1 = ' + fmtArea(p.twice);
  }

  /* ---------- lengths and perimeter ---------- */
  function radical(n) {   /* n = s*s*m with m square-free */
    var s = 1, m = n;
    for (var f = 2; f * f <= m; f++) while (m % (f * f) === 0) { m /= f * f; s *= f; }
    return { k: s, m: m };
  }
  function termText(k, m) {
    if (m === 1) return String(k);
    return (k === 1 ? '' : String(k)) + SQRT + m;
  }
  function sideText(len2) { var r = radical(len2); return termText(r.k, r.m); }
  function perimeter(poly) {
    var whole = 0, rad = {}, value = 0, sides = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], d = sub(b, a);
      var len2 = d[0] * d[0] + d[1] * d[1], r = radical(len2);
      if (r.m === 1) whole += r.k; else rad[r.m] = (rad[r.m] || 0) + r.k;
      var v = Math.sqrt(len2); value += v;
      sides.push({ i: i, from: a, to: b, len2: len2, text: termText(r.k, r.m), value: v });
    }
    var parts = [];
    if (whole > 0 || Object.keys(rad).length === 0) parts.push(String(whole));
    Object.keys(rad).map(Number).sort(function (p, q) { return p - q; }).forEach(function (m) { parts.push(termText(rad[m], m)); });
    return { text: parts.join(' + '), value: value, whole: whole, radicals: rad, sides: sides };
  }

  /* ---------- simple bands ---------- */
  /* do segments ab and cd share any point? (touching counts) */
  function meet(a, b, c, d) {
    var d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    return onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b);
  }
  /* two sides that share the peg b (ab then bc): do they overlap beyond b? (c on the ray from b back along ba, or a on bc) */
  function foldsBack(a, b, c) {
    return cross(a, b, c) === 0 && ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) < 0;
  }
  var WHY = {
    few: 'A band needs at least three pegs.',
    repeat: 'A peg can only be a corner once.',
    flat: 'Those pegs are all in one line, so the band has no area.',
    cross: 'The band crosses itself.',
    touch: 'The band touches itself.',
    back: 'The band doubles back over a side.'
  };
  function simple(poly) {
    var n = poly.length;
    if (n < 3) return { ok: false, reason: 'few', text: WHY.few };
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (same(poly[i], poly[j])) return { ok: false, reason: 'repeat', text: WHY.repeat };
    if (signed2(poly) === 0) {
      var line = true;
      for (var k = 2; k < n; k++) if (cross(poly[0], poly[1], poly[k]) !== 0) { line = false; break; }
      if (line) return { ok: false, reason: 'flat', text: WHY.flat };
    }
    for (var s = 0; s < n; s++) {
      var a = poly[s], b = poly[(s + 1) % n], c = poly[(s + 2) % n];
      if (foldsBack(a, b, c)) return { ok: false, reason: 'back', text: WHY.back };
      for (var t = s + 2; t < n; t++) {
        if (s === 0 && t === n - 1) continue;           /* the last side is next to the first */
        var e = poly[t], f = poly[(t + 1) % n];
        if (meet(a, b, e, f)) {
          /* two sides that merely share no peg and still meet: crossing when the meeting is not at a peg of both */
          return { ok: false, reason: (cross(a, b, e) !== 0 && cross(a, b, f) !== 0 && cross(e, f, a) !== 0 && cross(e, f, b) !== 0) ? 'cross' : 'touch', text: (cross(a, b, e) !== 0 && cross(a, b, f) !== 0 && cross(e, f, a) !== 0 && cross(e, f, b) !== 0) ? WHY.cross : WHY.touch };
        }
      }
    }
    /* a flat band (zero area) whose sides did not meet cannot occur for n >= 3 distinct pegs, but keep the guard exact */
    if (signed2(poly) === 0) return { ok: false, reason: 'flat', text: WHY.flat };
    return { ok: true };
  }
  /* may p be added to the open band `chain` (at least one peg)? */
  function canAdd(chain, p) {
    var n = chain.length;
    for (var i = 0; i < n; i++) if (same(chain[i], p)) return { ok: false, reason: 'repeat', text: WHY.repeat };
    if (n < 2) return { ok: true };
    var last = chain[n - 1];
    if (foldsBack(chain[n - 2], last, p)) return { ok: false, reason: 'back', text: WHY.back };
    for (var s = 0; s + 2 < n; s++) {     /* every side but the one ending at `last` */
      if (meet(chain[s], chain[s + 1], last, p)) {
        var crossing = cross(chain[s], chain[s + 1], last) !== 0 && cross(chain[s], chain[s + 1], p) !== 0 &&
          cross(last, p, chain[s]) !== 0 && cross(last, p, chain[s + 1]) !== 0;
        return { ok: false, reason: crossing ? 'cross' : 'touch', text: crossing ? WHY.cross : WHY.touch };
      }
    }
    return { ok: true };
  }

  /* ---------- decompose ---------- */
  function rectPiece(x0, y0, x1, y1) {
    var w = x1 - x0, h = y1 - y0;
    return { kind: 'rect', sign: 1, x0: x0, y0: y0, x1: x1, y1: y1, w: w, h: h, a2: 2 * w * h, formula: w + ' ' + TIMES + ' ' + h + ' = ' + (w * h) };
  }
  function hasRightAngle(pts) {
    for (var i = 0; i < 3; i++) {
      var p = pts[i], q = pts[(i + 1) % 3], r = pts[(i + 2) % 3];
      if ((q[0] - p[0]) * (r[0] - p[0]) + (q[1] - p[1]) * (r[1] - p[1]) === 0) return true;
    }
    return false;
  }
  function triPiece(pts, a, b) {
    var right = hasRightAngle(pts), a2 = a * b;
    return { kind: 'tri', sign: 1, right: right, pts: pts, base: a, height: b, a2: a2, formula: HALF + ' ' + TIMES + ' ' + a + ' ' + TIMES + ' ' + b + ' = ' + fmtArea(a2) };
  }
  /* the pieces of the slab between the vertical lines x = xl and x = xr, for every stretch of the band in it; null if a
     height at either line is not a whole number */
  function slabPieces(poly) {
    var xs = [], n = poly.length, edges = [], i;
    poly.forEach(function (p) { if (xs.indexOf(p[0]) < 0) xs.push(p[0]); });
    xs.sort(function (a, b) { return a - b; });
    for (i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n];
      if (a[0] === b[0]) continue;
      edges.push(a[0] < b[0] ? { x1: a[0], y1: a[1], x2: b[0], y2: b[1] } : { x1: b[0], y1: b[1], x2: a[0], y2: a[1] });
    }
    var pieces = [];
    for (var s = 0; s + 1 < xs.length; s++) {
      var xl = xs[s], xr = xs[s + 1], w = xr - xl, span = [];
      for (i = 0; i < edges.length; i++) {
        var e = edges[i];
        if (e.x1 <= xl && e.x2 >= xr) {
          var dx = e.x2 - e.x1, dy = e.y2 - e.y1;
          var nl = e.y1 * dx + dy * (xl - e.x1), nr = e.y1 * dx + dy * (xr - e.x1);
          if (nl % dx !== 0 || nr % dx !== 0) return null;
          span.push({ yl: nl / dx, yr: nr / dx });
        }
      }
      span.sort(function (p, q) { return (p.yl + p.yr) - (q.yl + q.yr); });
      if (span.length % 2 !== 0) return null;
      for (var k = 0; k < span.length; k += 2) {
        var lo = span[k], hi = span[k + 1], h1 = hi.yl - lo.yl, h2 = hi.yr - lo.yr, m;
        if (lo.yl === lo.yr) {                      /* flat bottom: the rectangle sits on it */
          m = Math.min(h1, h2);
          if (m > 0) pieces.push(rectPiece(xl, lo.yl, xr, lo.yl + m));
          if (h1 > h2) pieces.push(triPiece([[xl, hi.yl], [xl, lo.yl + m], [xr, lo.yl + m]], h1 - h2, w));
          else if (h2 > h1) pieces.push(triPiece([[xr, hi.yr], [xr, lo.yl + m], [xl, lo.yl + m]], h2 - h1, w));
        } else if (hi.yl === hi.yr) {               /* flat top: the rectangle hangs from it */
          m = Math.min(h1, h2);
          if (m > 0) pieces.push(rectPiece(xl, hi.yl - m, xr, hi.yl));
          if (h1 > h2) pieces.push(triPiece([[xl, lo.yl], [xl, hi.yl - m], [xr, hi.yl - m]], h1 - h2, w));
          else if (h2 > h1) pieces.push(triPiece([[xr, lo.yr], [xr, hi.yl - m], [xl, hi.yl - m]], h2 - h1, w));
        } else {                                    /* both slanted: cut along a diagonal into two triangles with a vertical side */
          if (h1 > 0) pieces.push(triPiece([[xl, lo.yl], [xl, hi.yl], [xr, hi.yr]], h1, w));
          if (h2 > 0) pieces.push(triPiece([[xl, lo.yl], [xr, hi.yr], [xr, lo.yr]], h2, w));
        }
      }
    }
    return mergeRects(pieces);
  }
  /* neighbouring rectangles of the same height make one */
  function mergeRects(pieces) {
    var again = true;
    while (again) {
      again = false;
      outer:
      for (var i = 0; i < pieces.length; i++) for (var j = 0; j < pieces.length; j++) {
        var a = pieces[i], b = pieces[j];
        if (i !== j && a.kind === 'rect' && b.kind === 'rect' && a.y0 === b.y0 && a.y1 === b.y1 && a.x1 === b.x0) {
          pieces.splice(Math.max(i, j), 1); pieces.splice(Math.min(i, j), 1);
          pieces.push(rectPiece(a.x0, a.y0, b.x1, a.y1));
          again = true; break outer;
        }
      }
    }
    pieces.sort(function (p, q) { return (p.x0 !== undefined ? p.x0 : Math.min.apply(null, p.pts.map(function (v) { return v[0]; }))) - (q.x0 !== undefined ? q.x0 : Math.min.apply(null, q.pts.map(function (v) { return v[0]; }))); });
    return pieces;
  }
  function swapPiece(p) {
    if (p.kind === 'rect') return rectPiece(p.y0, p.x0, p.y1, p.x1);
    return triPiece(p.pts.map(function (v) { return [v[1], v[0]]; }), p.base, p.height);
  }
  function sortPieces(pieces) {   /* left to right, then bottom to top: the order the page numbers them in */
    function key(p) {
      var pts = p.kind === 'rect' ? [[p.x0, p.y0], [p.x1, p.y1]] : p.pts;
      return [Math.min.apply(null, pts.map(function (v) { return v[0]; })), Math.min.apply(null, pts.map(function (v) { return v[1]; }))];
    }
    return pieces.slice().sort(function (p, q) { var a = key(p), b = key(q); return a[0] - b[0] || a[1] - b[1]; });
  }
  function isConvex(poly) {
    var sign = 0, n = poly.length;
    for (var i = 0; i < n; i++) {
      var c = cross(poly[i], poly[(i + 1) % n], poly[(i + 2) % n]);
      if (c !== 0) { if (sign === 0) sign = c > 0 ? 1 : -1; else if ((c > 0 ? 1 : -1) !== sign) return false; }
    }
    return true;
  }
  /* the bottom-left corner of the bounding box of a convex band in counterclockwise order: the pieces that fill the corner
     between the box and the band, or null */
  function cornerBL(ccw, b) {
    var n = ccw.length, iPb = -1, iPl = -1, i;
    for (i = 0; i < n; i++) {
      var p = ccw[i];
      if (p[1] === b.y0 && (iPb < 0 || p[0] < ccw[iPb][0])) iPb = i;
      if (p[0] === b.x0 && (iPl < 0 || p[1] < ccw[iPl][1])) iPl = i;
    }
    var C = [b.x0, b.y0], chain = [];
    for (i = iPb; ; i = (i - 1 + n) % n) { chain.push(ccw[i]); if (i === iPl) break; }
    var region = [C].concat(chain);
    /* drop a peg that lies on a straight run (it only adds cuts) */
    if (same(ccw[iPb], C) || same(ccw[iPl], C)) return [];
    return slabPieces(region);
  }
  function reflectPieces(pieces, fx, fy) {
    return pieces.map(function (p) {
      if (p.kind === 'rect') {
        var x0 = fx ? -p.x1 : p.x0, x1 = fx ? -p.x0 : p.x1, y0 = fy ? -p.y1 : p.y0, y1 = fy ? -p.y0 : p.y1;
        return rectPiece(x0, y0, x1, y1);
      }
      return triPiece(p.pts.map(function (v) { return [fx ? -v[0] : v[0], fy ? -v[1] : v[1]]; }), p.base, p.height);
    });
  }
  function decompose(poly) {
    var s = simple(poly);
    if (!s.ok) return { ok: false, reason: s.text, pieces: [], total2: 0 };
    var want = area2(poly), best = null, pieces, tr;
    function oddTris(ps) { return ps.filter(function (x) { return x.kind === 'tri' && !x.right; }).length; }
    /* prefer pieces that are all rectangles and right triangles, then fewer pieces */
    function better(a, b) { return oddTris(a) < oddTris(b) || (oddTris(a) === oddTris(b) && a.length < b.length); }
    pieces = slabPieces(poly);
    if (pieces) best = { mode: 'add', pieces: pieces };
    tr = slabPieces(poly.map(function (p) { return [p[1], p[0]]; }));
    if (tr) {
      tr = tr.map(swapPiece);
      if (!best || better(tr, best.pieces)) best = { mode: 'add', pieces: tr };
    }
    if (!best && isConvex(poly)) {
      var b = bbox(poly), ccw = signed2(poly) > 0 ? poly : poly.slice().reverse(), box = rectPiece(b.x0, b.y0, b.x1, b.y1), out = [box], okAll = true;
      /* the four corners: reflect the band so the corner is bottom-left, take its pieces, reflect them back */
      [[false, false], [true, false], [false, true], [true, true]].forEach(function (f) {
        if (!okAll) return;
        var r = ccw.map(function (v) { return [f[0] ? -v[0] : v[0], f[1] ? -v[1] : v[1]]; });
        if (f[0] !== f[1]) r.reverse();               /* one reflection turns counterclockwise into clockwise */
        var rb = bbox(r), cp = cornerBL(r, rb);
        if (!cp) { okAll = false; return; }
        reflectPieces(cp, f[0], f[1]).forEach(function (p) { p.sign = -1; out.push(p); });
      });
      if (okAll) best = { mode: 'enclose', pieces: out };
    }
    if (!best) return { ok: false, reason: 'Decompose can’t cut this band into pieces with whole-number sides. Count it and Pick’s theorem still work.', pieces: [], total2: 0 };
    var total2 = best.pieces.reduce(function (t, p) { return t + p.sign * p.a2; }, 0);
    if (total2 !== want) return { ok: false, reason: 'The pieces did not add up to the band.', pieces: [], total2: total2 };
    best.pieces = best.mode === 'add' ? sortPieces(best.pieces) : [best.pieces[0]].concat(sortPieces(best.pieces.slice(1)));
    return { ok: true, mode: best.mode, pieces: best.pieces, total2: total2 };
  }

  /* ---------- Count it: the exact part of every unit square the band covers ---------- */
  var SC = 2520;        /* lcm(1..10): every point where a side meets a grid line is a whole number at this scale */
  function clipHalf(poly, axis, c, keepGreater) {
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n];
      var ia = keepGreater ? a[axis] >= c : a[axis] <= c, ib = keepGreater ? b[axis] >= c : b[axis] <= c;
      if (ia) out.push(a);
      if (ia !== ib) {
        var o = 1 - axis, num = a[o] * (b[axis] - a[axis]) + (b[o] - a[o]) * (c - a[axis]), den = b[axis] - a[axis];
        var v = num / den;
        if (!Number.isInteger(v)) throw new Error('countCells: a grid crossing is not a whole number at scale ' + SC);
        var q = [0, 0]; q[axis] = c; q[o] = v; out.push(q);
      }
    }
    return out;
  }
  function frac(n, d) { var g = gcd(n, d) || 1; return { n: n / g, d: d / g }; }
  function countCells(poly) {
    var res = { cells: [], full: 0, half: 0, other: 0, none: 0, total: null };
    if (!poly.length) return res;
    var b = bbox(poly), big = poly.map(function (p) { return [p[0] * SC, p[1] * SC]; });
    var sumNum = 0;
    for (var x = b.x0; x < b.x1; x++) for (var y = b.y0; y < b.y1; y++) {
      var c = clipHalf(big, 0, x * SC, true);
      c = c.length ? clipHalf(c, 0, (x + 1) * SC, false) : c;
      c = c.length ? clipHalf(c, 1, y * SC, true) : c;
      c = c.length ? clipHalf(c, 1, (y + 1) * SC, false) : c;
      var a2 = c.length >= 3 ? Math.abs(signed2(c)) : 0;          /* twice the area, at scale SC squared */
      var f = frac(a2, 2 * SC * SC);
      var kind = f.n === 0 ? 'none' : (f.n === f.d ? 'full' : (2 * f.n === f.d ? 'half' : 'other'));
      res[kind]++;
      if (kind !== 'none') res.cells.push({ x: x, y: y, n: f.n, d: f.d, kind: kind, pts: c.map(function (v) { return [v[0] / SC, v[1] / SC]; }) });
      sumNum += a2;
    }
    res.total = frac(sumNum, 2 * SC * SC);
    return res;
  }

  root.GeoLab = {
    MINUS: MINUS, SQRT: SQRT, MAX_PEGS: 11, MAX_BANDS: 6, MAX_CORNERS: 12,
    area2: area2, signed2: signed2, boundary: boundary, locate: locate, pegs: pegs, inside: inside, pick: pick, pickText: pickText,
    perimeter: perimeter, sideText: sideText, radical: radical, simple: simple, canAdd: canAdd, meet: meet,
    decompose: decompose, countCells: countCells, fmtArea: fmtArea, bbox: bbox, isConvex: isConvex, gcd: gcd
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
