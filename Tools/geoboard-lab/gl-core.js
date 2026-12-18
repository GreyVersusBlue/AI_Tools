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

   PART 2 (the Nets tab, AI-400): flat nets of six solids, each with every face's exact area.
     NETS, NET_ORDER     the six solids: prism (rectangular), cube, triprism (a right triangular prism), sqpyr (square
                         pyramid), tripyr (regular triangular pyramid), cyl (cylinder: one rectangle and two circles); each with
                         its inputs { id, label, hint }, a default and a one-line formula
     netAreas(kind, dims)  { ok, reason, name, dims, faces, groups, total, totalText, formula, substituted, result, sumText,
                         consistent }. faces: [{ id, name, group, formula, area, text, value }]; an area is an exact Q (below).
                         total is the sum of the faces' areas, and `consistent` says it equals the textbook surface-area
                         formula worked out separately. ok is false, with a reason, for a bad input (not a whole number
                         from 1 to 20, a slant height too short for the base, a triangle that is not a right triangle's legs).
     netLayout(kind, dims) { ok, faces: [{ id, shape, pts | cx, cy, r, labels, label }], folds, marks (the lengths to write beside edges), width, height }: the flat
                         net in net units, x to the right and y DOWN, origin at its top left, every face counterclockwise
                         as seen from outside the solid, with the solid's corners named so foldCheck can prove it closes
     foldCheck(layout)   { ok, V, E, F, problems }: every edge of every face is named by its two corners; each directed
                         edge must occur once and its reverse once (so no face is mirrored), the two copies must be
                         the same length, and V - E + F must be 2: the faces close up into the solid. Not for the cylinder.
     qText(q), qValue(q) an exact area as text ("48π", "25√3/4", "45 + 9√3") and as a number
     A Q is { w: [n, d], c: [n, d], x: null | 'pi' | m }: w + c·X where X is nothing, π, or √m. All inputs are whole numbers,
     so every coefficient is an exact fraction; π is never turned into a decimal until it is shown beside the exact form.

   PART 3 (the Volume tab, AI-403): a rectangular prism built of unit cubes, drawn flat in isometric projection.
     iso(x, y, z)        [sx, sy]: where the point (x across to the lower right, y across to the lower left, z up) lands on the
                         page, sy DOWN: sx = (x − y)·√3/2, sy = (x + y)/2 − z. A viewer above and in front sees the top faces
                         (z up), the faces that face +x (shaded darkest) and the faces that face +y (shaded middle)
     cubes(l, w, h, s)   every unit cube of the first s layers of an l by w by h prism, [i, j, k]; the count is the length of this list
     volumeInfo(l, w, h, s)  { ok, reason, l, w, h, shown, layerCount, count, total, visible, hidden, formula, ... }: each size a
                         whole number from 1 to VOL_MAX (10), s (layers shown, default h) from 1 to h. count is the cubes in the
                         s layers (counted by listing them); total the whole prism (l × w × h). visible is the number of cubes of
                         the shown layers that have a face you can see, hidden = count − visible: the count is NEVER only what is seen
     isoFaces(l, w, h, s)  [{ kind: 'top' | 'left' | 'right', i, j, k, pts: 4 iso points }]: only the faces a viewer can see
                         (a face is hidden when a cube lies against it); no two overlap, so no painter's order is needed
     isoBounds(l, w, h)  { minX, maxX, minY, maxY, width, height } of the whole prism in iso units
     fitScale(l, w, h, boxW, boxH)  the size of a cube edge that fits the whole prism in the box
     rng(seed), sheet(seed)  { ok, seed, prisms: [{ l, w, h, count, layer, text }] }: the six prisms of a "count the cubes" sheet.
                         The same seed (a whole number 0 to 999999) gives the same sheet. l and w are 2 to 5, h is 2 or 3, so a
                         cube edge prints at least a quarter inch (0.25) in a cell 3.26 by 2.07 inches; the six volumes are all different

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


  /* ---------- part 2: nets ---------- */
  var PI = 'π', MAXDIM = 20;
  function rat(n, d) { d = d === undefined ? 1 : d; if (d < 0) { n = -n; d = -d; } var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function radd(a, b) { return rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); }
  function req(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function rzero(a) { return a[0] === 0; }
  function Q(w, c, x) { return { w: w || [0, 1], c: c || [0, 1], x: x === undefined || x === null ? null : x }; }
  function qadd(a, b) {
    if (!rzero(a.c) && !rzero(b.c) && a.x !== b.x) throw new Error('qadd: two different irrational parts');
    return Q(radd(a.w, b.w), radd(a.c, b.c), rzero(a.c) ? b.x : a.x);
  }
  function qeq(a, b) { return req(a.w, b.w) && req(a.c, b.c) && (rzero(a.c) || a.x === b.x); }
  function qValue(q) { return q.w[0] / q.w[1] + (rzero(q.c) ? 0 : (q.c[0] / q.c[1]) * (q.x === 'pi' ? Math.PI : Math.sqrt(q.x))); }
  function qIrrational(q) { return !rzero(q.c); }
  function rText(r) {
    if (r[1] === 1) return String(r[0]);
    var d = r[1]; while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5;
    return d === 1 ? String(Math.round(r[0] / r[1] * 1e6) / 1e6) : r[0] + '/' + r[1];
  }
  function cText(c, x) {
    var sym = x === 'pi' ? PI : SQRT + x, top = (c[0] === 1 ? '' : String(c[0])) + sym;
    return c[1] === 1 ? top : top + '/' + c[1];
  }
  function qText(q) {
    var parts = [];
    if (!rzero(q.w) || rzero(q.c)) parts.push(rText(q.w));
    if (!rzero(q.c)) parts.push(cText(q.c, q.x));
    return parts.join(' + ');
  }
  function approx(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  /* the exact form, then (only when it has π or a root in it) the decimal: "48π ≈ 150.80" */
  function qShow(q) { return qIrrational(q) ? qText(q) + ' ≈ ' + approx(qValue(q)) : qText(q); }
  function qSum(list) { return list.reduce(qadd, Q()); }
  function intQ(n) { return Q(rat(n)); }
  function halfQ(n) { return Q(rat(n, 2)); }

  var NET_ORDER = ['prism', 'cube', 'triprism', 'sqpyr', 'tripyr', 'cyl'];
  var NETS = {
    prism: { name: 'Rectangular prism', inputs: [{ id: 'l', label: 'length l' }, { id: 'w', label: 'width w' }, { id: 'h', label: 'height h' }], def: { l: 6, w: 4, h: 5 },
      formula: 'S = 2(lw + lh + wh)' },
    cube: { name: 'Cube', inputs: [{ id: 's', label: 'edge s' }], def: { s: 5 }, formula: 'S = 6s²' },
    triprism: { name: 'Triangular prism', inputs: [{ id: 'a', label: 'triangle leg a', hint: 'the two sides that meet at the right angle' }, { id: 'b', label: 'triangle leg b' }, { id: 'L', label: 'prism length L', hint: 'the distance between the two triangles' }],
      def: { a: 3, b: 4, L: 6 }, formula: 'S = 2 × (½ab) + L(a + b + c)' },
    sqpyr: { name: 'Square pyramid', inputs: [{ id: 's', label: 'base edge s' }, { id: 'sl', label: 'slant height ℓ', hint: 'the height of a side face, measured along the face' }],
      def: { s: 6, sl: 5 }, formula: 'S = s² + 4 × (½sℓ)' },
    tripyr: { name: 'Triangular pyramid', inputs: [{ id: 's', label: 'base edge s', hint: 'the base is an equilateral triangle' }, { id: 'sl', label: 'slant height ℓ', hint: 'the height of a side face, measured along the face' }],
      def: { s: 6, sl: 5 }, formula: 'S = (√3/4)s² + 3 × (½sℓ)' },
    cyl: { name: 'Cylinder', inputs: [{ id: 'r', label: 'radius r' }, { id: 'h', label: 'height h' }], def: { r: 3, h: 5 }, formula: 'S = 2πr² + 2πrh' }
  };

  /* the short name a face carries on a printed net, and the name of each group of equal faces in the table */
  var SHORT = { top: 'top', bottom: 'bottom', front: 'front', back: 'back', left: 'left', right: 'right', sideA: 'a side', sideB: 'b side', sideC: 'c side',
    topT: 'top end', botT: 'bottom end', base: 'base', s1: 'side', s2: 'side', s3: 'side', s4: 'side', topC: 'top', curved: 'curved', botC: 'bottom' };
  var GNAMES = {
    prism: { tb: 'top and bottom', fb: 'front and back', lr: 'left and right' },
    cube: { sq: 'each of the 6 faces' },
    triprism: { sa: 'side a (a rectangle)', sb: 'side b (a rectangle)', sc: 'side c (the long rectangle)', tt: 'the two triangle ends' },
    sqpyr: { base: 'the square base', side: 'the four side faces' },
    tripyr: { base: 'the triangle base', side: 'the three side faces' },
    cyl: { circ: 'the two circles', curved: 'the curved side (a rectangle)' }
  };

  function cleanDims(kind, dims) {
    var def = NETS[kind], out = {}, bad = null;
    def.inputs.forEach(function (inp) {
      var v = dims && dims[inp.id];
      if (typeof v === 'string' && v.trim() !== '') v = Number(v);
      if (typeof v !== 'number' || !isFinite(v) || Math.floor(v) !== v || v < 1 || v > MAXDIM) { if (!bad) bad = 'Each size is a whole number from 1 to ' + MAXDIM + ': check ' + inp.label + '.'; return; }
      out[inp.id] = v;
    });
    return { dims: out, reason: bad };
  }
  function times(list) { return list.join(' ' + TIMES + ' '); }

  /* a face: id, name, group; geometry (pts, or cx cy r); the corner names; the exact area and how it is found */
  function poly(id, name, group, pts, labels, area, formula) {
    return { id: id, name: name, group: group, shape: 'poly', pts: pts, labels: labels, area: area, formula: formula };
  }
  function disc(id, name, group, cx, cy, r, area, formula) {
    return { id: id, name: name, group: group, shape: 'circle', cx: cx, cy: cy, r: r, area: area, formula: formula };
  }
  function rectPts(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }   /* TL TR BR BL on the paper */
  function signedDown(pts) { var s = 0; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
  /* every face is listed counterclockwise as seen on the paper (y up), which is clockwise in these y-down numbers */
  function orient(f) {
    if (f.shape === 'poly' && signedDown(f.pts) > 0) { f.pts = f.pts.slice().reverse(); if (f.labels) f.labels = f.labels.slice().reverse(); }
    return f;
  }
  function areaLine(parts, area) { return times(parts) + ' = ' + qShow(area); }

  /* prism and cube: the cross of four side faces with the top above the front and the bottom below it, seen from outside */
  function boxNet(l, w, h, cube) {
    var faces = [], fl = areaLine([l, w], intQ(l * w)), fh = areaLine([l, h], intQ(l * h)), fw = areaLine([w, h], intQ(w * h));
    if (cube) { fl = fh = fw = areaLine([l, l], intQ(l * l)); }
    faces.push(poly('top', 'top', 'tb', rectPts(0, 0, l, w), ['H', 'G', 'F', 'E'], intQ(l * w), fl));
    faces.push(poly('front', 'front', 'fb', rectPts(0, w, l, w + h), ['E', 'F', 'B', 'A'], intQ(l * h), fh));
    faces.push(poly('right', 'right', 'lr', rectPts(l, w, l + w, w + h), ['F', 'G', 'C', 'B'], intQ(w * h), fw));
    faces.push(poly('back', 'back', 'fb', rectPts(l + w, w, 2 * l + w, w + h), ['G', 'H', 'D', 'C'], intQ(l * h), fh));
    faces.push(poly('left', 'left', 'lr', rectPts(2 * l + w, w, 2 * l + 2 * w, w + h), ['H', 'E', 'A', 'D'], intQ(w * h), fw));
    faces.push(poly('bottom', 'bottom', 'tb', rectPts(0, w + h, l, 2 * w + h), ['A', 'B', 'C', 'D'], intQ(l * w), fl));
    var X = 2 * l + 2 * w, Y = 2 * w + h, dims;
    if (cube) faces.forEach(function (f) { f.group = 'sq'; });
    if (cube) dims = [{ text: 's = ' + l, a: [0, 0], b: [l, 0], face: 0 }];
    else dims = [{ text: 'l = ' + l, a: [0, 0], b: [l, 0], face: 0 }, { text: 'w = ' + w, a: [0, 0], b: [0, w], face: 0 }, { text: 'h = ' + h, a: [X, w], b: [X, w + h], face: 4 }];
    return { faces: faces, width: X, height: Y, dims: dims };
  }

  function triPrismNet(a, b, L) {
    var c2 = a * a + b * b, rd = radical(c2), c = Math.sqrt(c2), cWhole = rd.m === 1;
    var yt = a * b / c, xa = a + b, xf = xa + b * b / c, X = a + b + c;
    var area = function (n) { return intQ(n); };
    var rectC = cWhole ? intQ(L * rd.k) : Q(null, rat(L * rd.k), rd.m);
    var cName = cWhole ? String(rd.k) : termText(rd.k, rd.m);
    var cFormula = cWhole ? times([L, rd.k]) + ' = ' + (L * rd.k) : times([L, cName]) + ' = ' + qShow(rectC);
    var faces = [
      poly('sideA', 'side (a)', 'sa', rectPts(0, yt, a, yt + L), ['E', 'F', 'C', 'B'], area(L * a), areaLine([L, a], area(L * a))),
      poly('sideB', 'side (b)', 'sb', rectPts(a, yt, xa, yt + L), ['F', 'D', 'A', 'C'], area(L * b), areaLine([L, b], area(L * b))),
      poly('sideC', 'side (c, the long one)', 'sc', rectPts(xa, yt, X, yt + L), ['D', 'E', 'B', 'A'], rectC, cFormula),
      poly('topT', 'top triangle', 'tt', [[xa, yt], [X, yt], [xf, 0]], ['D', 'E', 'F'], halfQ(a * b), HALF + ' ' + TIMES + ' ' + a + ' ' + TIMES + ' ' + b + ' = ' + qShow(halfQ(a * b))),
      poly('botT', 'bottom triangle', 'tt', [[xa, yt + L], [X, yt + L], [xf, yt + L + yt]], ['A', 'B', 'C'], halfQ(a * b), HALF + ' ' + TIMES + ' ' + a + ' ' + TIMES + ' ' + b + ' = ' + qShow(halfQ(a * b)))
    ];
    return { faces: faces, width: X, height: 2 * yt + L, c: { whole: cWhole, rd: rd, name: cName, value: c },
      notes: ['The long side is c = ' + SQRT + '(' + a + '² + ' + b + '²) = ' + (cWhole ? String(rd.k) : cName + ' ' + '≈ ' + approx(c)) + '.'],
      dims: [{ text: 'a = ' + a, a: [0, yt], b: [a, yt], face: 0 }, { text: 'b = ' + b, a: [a, yt], b: [xa, yt], face: 1 },
        { text: 'c = ' + cName, a: [xa, yt], b: [X, yt], face: 2, inside: true }, { text: 'L = ' + L, a: [0, yt], b: [0, yt + L], face: 0 }] };
  }

  function sqPyrNet(s, sl) {
    var e = qShow(halfQ(s * sl)), X = 2 * sl + s, mid = sl + s / 2;
    var side = function (id, name, pts, labels) { return poly(id, name, 'side', pts, labels, halfQ(s * sl), HALF + ' ' + TIMES + ' ' + s + ' ' + TIMES + ' ' + sl + ' = ' + e); };
    var faces = [
      poly('base', 'base', 'base', rectPts(sl, sl, sl + s, sl + s), ['A', 'B', 'C', 'D'], intQ(s * s), areaLine([s, s], intQ(s * s))),
      side('s1', 'side face', [[sl, sl], [sl + s, sl], [mid, 0]], ['A', 'B', 'E']),
      side('s2', 'side face', [[sl + s, sl], [sl + s, sl + s], [X, mid]], ['B', 'C', 'E']),
      side('s3', 'side face', [[sl + s, sl + s], [sl, sl + s], [mid, X]], ['C', 'D', 'E']),
      side('s4', 'side face', [[sl, sl + s], [sl, sl], [0, mid]], ['D', 'A', 'E'])
    ];
    return { faces: faces, width: X, height: X,
      dims: [{ text: 's = ' + s, a: [sl, sl + s], b: [sl + s, sl + s], face: 0, inside: true }, { text: 'ℓ = ' + sl, a: [mid, 0], b: [mid, sl], face: 1, alt: true }] };
  }

  function triPyrNet(s, sl) {
    var hh = s * Math.sqrt(3) / 2, cx = 0, T = [cx, 0], BL = [-s / 2, hh], BR = [s / 2, hh];
    /* a flap on the side P-Q with its apex ℓ out from the side's middle, away from the base's centre */
    var cen = [0, hh * 2 / 3];
    function flap(P, Qp) {
      var m = [(P[0] + Qp[0]) / 2, (P[1] + Qp[1]) / 2], dx = m[0] - cen[0], dy = m[1] - cen[1], len = Math.hypot(dx, dy);
      return { m: m, apex: [m[0] + dx / len * sl, m[1] + dy / len * sl] };
    }
    var fl = flap(BL, T), fb = flap(BR, BL), fr = flap(T, BR);
    var nodes = [T, BL, BR, fl.apex, fb.apex, fr.apex], x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    nodes.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    function sh(p) { return [p[0] - x0, p[1] - y0]; }
    var baseQ = Q(null, rat(s * s, 4), 3), sideQ = halfQ(s * sl), e = qShow(sideQ);
    var side = function (id, P, Qp, apex, labels) { return poly(id, 'side face', 'side', [sh(P), sh(Qp), sh(apex)], labels, sideQ, HALF + ' ' + TIMES + ' ' + s + ' ' + TIMES + ' ' + sl + ' = ' + e); };
    var faces = [
      poly('base', 'base (equilateral)', 'base', [sh(T), sh(BL), sh(BR)], ['A', 'B', 'C'], baseQ, '(' + SQRT + '3/4) ' + TIMES + ' ' + s + '² = ' + qShow(baseQ)),
      side('s1', BL, T, fl.apex, ['B', 'A', 'D']), side('s2', BR, BL, fb.apex, ['C', 'B', 'D']), side('s3', T, BR, fr.apex, ['A', 'C', 'D'])
    ];
    var bm = sh(fb.m), ba = sh(fb.apex);
    return { faces: faces, width: x1 - x0, height: y1 - y0,
      dims: [{ text: 's = ' + s, a: sh(BL), b: sh(BR), face: 0, inside: true }, { text: 'ℓ = ' + sl, a: bm, b: ba, face: 2, alt: true }] };
  }

  function cylNet(r, h) {
    var W = 2 * Math.PI * r, wq = Q(null, rat(2 * r), 'pi'), circ = Q(null, rat(r * r), 'pi'), rect = Q(null, rat(2 * r * h), 'pi');
    var faces = [
      disc('topC', 'top circle', 'circ', W / 2, r, r, circ, PI + ' ' + TIMES + ' ' + r + '² = ' + qShow(circ)),
      poly('curved', 'curved side (a rectangle)', 'curved', rectPts(0, 2 * r, W, 2 * r + h), null, rect, times(['2' + PI, r, h]) + ' = ' + qShow(rect)),
      disc('botC', 'bottom circle', 'circ', W / 2, 3 * r + h, r, circ, PI + ' ' + TIMES + ' ' + r + '² = ' + qShow(circ))
    ];
    return { faces: faces, width: W, height: 4 * r + h, circumference: wq,
      notes: ['The rectangle is as wide as the distance around a circle (its circumference): 2' + PI + ' ' + TIMES + ' ' + r + ' = ' + qShow(wq) + ' wide, and ' + h + ' tall.'],
      dims: [{ text: 'r = ' + r, a: [W / 2, r], b: [W / 2 + r, r], face: 0, alt: true }, { text: 'h = ' + h, a: [W, 2 * r], b: [W, 2 * r + h], face: 1 }] };
  }

  /* the textbook surface-area formula, worked out on its own from the sizes (not from the faces) */
  function surface(kind, d) {
    switch (kind) {
      case 'prism': return { q: intQ(2 * (d.l * d.w + d.l * d.h + d.w * d.h)), sub: '2(' + d.l + ' ' + TIMES + ' ' + d.w + ' + ' + d.l + ' ' + TIMES + ' ' + d.h + ' + ' + d.w + ' ' + TIMES + ' ' + d.h + ')' };
      case 'cube': return { q: intQ(6 * d.s * d.s), sub: '6 ' + TIMES + ' ' + d.s + '²' };
      case 'triprism': {
        var rd = radical(d.a * d.a + d.b * d.b), whole = d.a * d.b + d.L * (d.a + d.b), cWhole = rd.m === 1;
        var q = cWhole ? intQ(whole + d.L * rd.k) : Q(rat(whole), rat(d.L * rd.k), rd.m);
        return { q: q, sub: d.a + ' ' + TIMES + ' ' + d.b + ' + ' + d.L + ' ' + TIMES + ' (' + d.a + ' + ' + d.b + ' + ' + (cWhole ? rd.k : termText(rd.k, rd.m)) + ')' };
      }
      case 'sqpyr': return { q: intQ(d.s * d.s + 2 * d.s * d.sl), sub: d.s + '² + 2 ' + TIMES + ' ' + d.s + ' ' + TIMES + ' ' + d.sl };
      case 'tripyr': return { q: Q(rat(3 * d.s * d.sl, 2), rat(d.s * d.s, 4), 3), sub: '(' + SQRT + '3/4) ' + TIMES + ' ' + d.s + '² + 3 ' + TIMES + ' (' + HALF + ' ' + TIMES + ' ' + d.s + ' ' + TIMES + ' ' + d.sl + ')' };
      case 'cyl': return { q: Q(null, rat(2 * d.r * d.r + 2 * d.r * d.h), 'pi'), sub: '2' + PI + ' ' + TIMES + ' ' + d.r + ' ' + TIMES + ' (' + d.r + ' + ' + d.h + ')' };
    }
    return null;
  }
  var FORMULAS = {
    prism: 'S = 2(lw + lh + wh)', cube: 'S = 6s²', triprism: 'S = ab + L(a + b + c)', sqpyr: 'S = s² + 2sℓ',
    tripyr: 'S = (√3/4)s² + 3 × (½sℓ)', cyl: 'S = 2πr² + 2πrh = 2πr(r + h)'
  };

  NET_ORDER.forEach(function (k) { NETS[k].formula = FORMULAS[k]; });

  function build(kind, dims) {
    var def = NETS[kind];
    if (!def) return { ok: false, reason: 'Unknown solid.' };
    var cd = cleanDims(kind, dims);
    if (cd.reason) return { ok: false, reason: cd.reason };
    var d = cd.dims, net;
    switch (kind) {
      case 'prism': net = boxNet(d.l, d.w, d.h, false); break;
      case 'cube': net = boxNet(d.s, d.s, d.s, true); break;
      case 'triprism': net = triPrismNet(d.a, d.b, d.L); break;
      case 'sqpyr':
        if (2 * d.sl <= d.s) return { ok: false, reason: 'The slant height ℓ must be more than half the base edge (more than ' + rText(rat(d.s, 2)) + '), or the side faces cannot meet at a point above the base.' };
        net = sqPyrNet(d.s, d.sl); break;
      case 'tripyr':
        if (12 * d.sl * d.sl <= d.s * d.s) return { ok: false, reason: 'The slant height ℓ is too short: it must be more than ' + approx(d.s * Math.sqrt(3) / 6) + ' (the distance from the middle of the base to a side) for the side faces to meet above the base.' };
        net = triPyrNet(d.s, d.sl); break;
      case 'cyl': net = cylNet(d.r, d.h); break;
    }
    net.faces.forEach(orient);
    var sf = surface(kind, d), total = qSum(net.faces.map(function (f) { return f.area; }));
    return { ok: true, kind: kind, name: def.name, dims: d, net: net, surf: sf, total: total, formula: FORMULAS[kind] };
  }

  function netAreas(kind, dims) {
    var b = build(kind, dims);
    if (!b.ok) return b;
    var faces = b.net.faces.map(function (f) {
      return { id: f.id, name: f.name, short: SHORT[f.id], group: f.group, formula: f.formula, area: f.area, text: qText(f.area), show: qShow(f.area), value: qValue(f.area) };
    });
    var groups = [], seen = {};
    faces.forEach(function (f) {
      if (!(f.group in seen)) { seen[f.group] = { group: f.group, name: GNAMES[kind][f.group], formula: f.formula, area: f.area, show: f.show, count: 0, subtotal: Q() }; groups.push(seen[f.group]); }
      var g = seen[f.group]; g.count++; g.subtotal = qadd(g.subtotal, f.area);
    });
    groups.forEach(function (g) { g.subtotalShow = qShow(g.subtotal); });
    return {
      ok: true, kind: kind, name: b.name, dims: b.dims, faces: faces, groups: groups,
      total: b.total, totalText: qText(b.total), totalShow: qShow(b.total), totalValue: qValue(b.total),
      notes: b.net.notes || [], formula: b.formula, substituted: 'S = ' + b.surf.sub, result: qShow(b.surf.q), surfaceQ: b.surf.q,
      consistent: qeq(b.total, b.surf.q),
      sumText: faces.map(function (f) { return f.text; }).join(' + ') + ' = ' + qText(b.total) + (qIrrational(b.total) ? ' ≈ ' + approx(qValue(b.total)) : '')
    };
  }

  function netLayout(kind, dims) {
    var b = build(kind, dims);
    if (!b.ok) return b;
    var faces = b.net.faces, out = [];
    faces.forEach(function (f) {
      var o = { id: f.id, name: f.name, short: SHORT[f.id], group: f.group, shape: f.shape, label: qText(f.area) };
      if (f.shape === 'poly') { o.pts = f.pts; o.labels = f.labels; } else { o.cx = f.cx; o.cy = f.cy; o.r = f.r; }
      out.push(o);
    });
    /* folds: the stretches where two polygon faces share an edge (the dashed lines of a cut-out) */
    var folds = [], P = out.filter(function (f) { return f.shape === 'poly'; });
    function close(p, q) { return Math.abs(p[0] - q[0]) < 1e-7 && Math.abs(p[1] - q[1]) < 1e-7; }
    for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
      for (var u = 0; u < P[i].pts.length; u++) for (var v = 0; v < P[j].pts.length; v++) {
        var a1 = P[i].pts[u], a2 = P[i].pts[(u + 1) % P[i].pts.length], b1 = P[j].pts[v], b2 = P[j].pts[(v + 1) % P[j].pts.length];
        if ((close(a1, b1) && close(a2, b2)) || (close(a1, b2) && close(a2, b1))) folds.push([a1, a2]);
      }
    }
    return { ok: true, kind: kind, name: b.name, dims: b.dims, faces: out, folds: folds, marks: b.net.dims, width: b.net.width, height: b.net.height };
  }

  /* does the net close up into a solid? Each edge is named by its two corner letters. */
  function foldCheck(layout) {
    var problems = [], dir = {}, names = {}, E = 0, F = 0, i;
    var polys = layout.faces.filter(function (g) { return g.shape === 'poly'; });
    polys.forEach(function (g) {
      F++;
      if (!g.labels || g.labels.length !== g.pts.length) { problems.push(g.id + ': corners are not all named'); return; }
      if (signedDown(g.pts) >= 0) problems.push(g.id + ': not counterclockwise as seen from outside');
      for (i = 0; i < g.pts.length; i++) {
        var j = (i + 1) % g.pts.length, k = g.labels[i] + '>' + g.labels[j], len = Math.hypot(g.pts[j][0] - g.pts[i][0], g.pts[j][1] - g.pts[i][1]);
        names[g.labels[i]] = true; names[g.labels[j]] = true;
        if (dir[k]) problems.push(g.id + ': edge ' + k + ' used twice the same way (a mirrored face)'); else dir[k] = { len: len, face: g.id };
      }
    });
    Object.keys(dir).forEach(function (k) {
      var parts = k.split('>'), r = parts[1] + '>' + parts[0];
      if (!dir[r]) problems.push('edge ' + k + ' has no partner ' + r);
      else if (Math.abs(dir[r].len - dir[k].len) > 1e-7) problems.push('edge ' + k + ' is ' + dir[k].len.toFixed(4) + ' long but its partner is ' + dir[r].len.toFixed(4));
      else if (k < r) E++;
    });
    var V = Object.keys(names).length;
    if (V - E + F !== 2) problems.push('V - E + F = ' + (V - E + F) + ', not 2');
    return { ok: problems.length === 0, V: V, E: E, F: F, problems: problems };
  }

  /* ================= PART 3: the Volume tab ================= */
  var VOL_MAX = 10, ISO_C = Math.sqrt(3) / 2;
  function iso(x, y, z) { return [(x - y) * ISO_C, (x + y) / 2 - z]; }
  function wholeIn(n, lo, hi) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= lo && n <= hi; }
  function cubes(l, w, h, s) {
    var out = [], i, j, k;
    s = s === undefined ? h : s;
    for (k = 0; k < s; k++) for (j = 0; j < w; j++) for (i = 0; i < l; i++) out.push([i, j, k]);
    return out;
  }
  function volumeInfo(l, w, h, s) {
    var shown = s === undefined || s === null ? h : s;
    var names = [['length l', l], ['width w', w], ['height h', h]];
    for (var q = 0; q < 3; q++) {
      if (!wholeIn(names[q][1], 1, VOL_MAX)) return { ok: false, reason: 'The ' + names[q][0] + ' must be a whole number from 1 to ' + VOL_MAX + '.' };
    }
    if (!wholeIn(shown, 1, h)) return { ok: false, reason: 'The layers shown must be a whole number from 1 to ' + h + '.' };
    var count = cubes(l, w, h, shown).length, total = cubes(l, w, h, h).length;
    var visible = 0;
    cubes(l, w, h, shown).forEach(function (c) { if (c[0] === l - 1 || c[1] === w - 1 || c[2] === shown - 1) visible++; });
    return {
      ok: true, l: l, w: w, h: h, shown: shown, layerCount: l * w, count: count, total: total, visible: visible, hidden: count - visible,
      formula: 'V = l ' + TIMES + ' w ' + TIMES + ' h', worked: l + ' ' + TIMES + ' ' + w + ' ' + TIMES + ' ' + h + ' = ' + total
    };
  }
  /* the faces a viewer above and in front sees: the top of each stack, the +x side of the last column, the +y side of the last row */
  function isoFaces(l, w, h, s) {
    var out = [];
    s = s === undefined ? h : s;
    function P(x, y, z) { return iso(x, y, z); }
    cubes(l, w, h, s).forEach(function (c) {
      var i = c[0], j = c[1], k = c[2];
      if (k === s - 1) out.push({ kind: 'top', i: i, j: j, k: k, pts: [P(i, j, k + 1), P(i + 1, j, k + 1), P(i + 1, j + 1, k + 1), P(i, j + 1, k + 1)] });
      if (i === l - 1) out.push({ kind: 'right', i: i, j: j, k: k, pts: [P(i + 1, j, k), P(i + 1, j + 1, k), P(i + 1, j + 1, k + 1), P(i + 1, j, k + 1)] });
      if (j === w - 1) out.push({ kind: 'left', i: i, j: j, k: k, pts: [P(i, j + 1, k), P(i, j + 1, k + 1), P(i + 1, j + 1, k + 1), P(i + 1, j + 1, k)] });
    });
    return out;
  }
  function isoBounds(l, w, h) {
    return { minX: -w * ISO_C, maxX: l * ISO_C, minY: -h, maxY: (l + w) / 2, width: (l + w) * ISO_C, height: (l + w) / 2 + h };
  }
  function fitScale(l, w, h, boxW, boxH) { var b = isoBounds(l, w, h); return Math.min(boxW / b.width, boxH / b.height); }
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  var SHEET_N = 6, SHEET_L = [2, 5], SHEET_W = [2, 5], SHEET_H = [2, 3], SEED_MAX = 999999;
  function sheet(seed) {
    if (!wholeIn(seed, 0, SEED_MAX)) return { ok: false, reason: 'The sheet number must be a whole number from 0 to ' + SEED_MAX + '.' };
    var r = rng(seed), prisms = [], used = {}, tries = 0, l, w, h, v;
    function pick(lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
    function add(l, w, h) { var c = cubes(l, w, h, h).length; used[c] = true; prisms.push({ l: l, w: w, h: h, count: c, layer: l * w, text: l + ' ' + TIMES + ' ' + w + ' ' + TIMES + ' ' + h + ' = ' + c }); }
    while (prisms.length < SHEET_N && tries < 500) {
      tries++;
      l = pick(SHEET_L[0], SHEET_L[1]); w = pick(SHEET_W[0], SHEET_W[1]); h = pick(SHEET_H[0], SHEET_H[1]);
      v = l * w * h;
      if (!used[v]) add(l, w, h);
    }
    /* never reached in practice (many different volumes are possible); a fixed fill keeps the sheet whole if it ever is */
    for (l = SHEET_L[0]; prisms.length < SHEET_N && l <= SHEET_L[1]; l++) for (w = SHEET_W[0]; prisms.length < SHEET_N && w <= SHEET_W[1]; w++) for (h = SHEET_H[0]; prisms.length < SHEET_N && h <= SHEET_H[1]; h++) if (!used[l * w * h]) add(l, w, h);
    return { ok: true, seed: seed, prisms: prisms };
  }

  root.GeoLab = {
    VOL_MAX: VOL_MAX, SEED_MAX: SEED_MAX, SHEET_L: SHEET_L, SHEET_W: SHEET_W, SHEET_H: SHEET_H, iso: iso, cubes: cubes, volumeInfo: volumeInfo, isoFaces: isoFaces, isoBounds: isoBounds,
    fitScale: fitScale, rng: rng, sheet: sheet, ISO_C: ISO_C,
    MINUS: MINUS, SQRT: SQRT, MAX_PEGS: 11, MAX_BANDS: 6, MAX_CORNERS: 12,
    area2: area2, signed2: signed2, boundary: boundary, locate: locate, pegs: pegs, inside: inside, pick: pick, pickText: pickText,
    perimeter: perimeter, sideText: sideText, radical: radical, simple: simple, canAdd: canAdd, meet: meet,
    decompose: decompose, countCells: countCells, fmtArea: fmtArea, bbox: bbox, isConvex: isConvex, gcd: gcd,
    NETS: NETS, NET_ORDER: NET_ORDER, MAXDIM: MAXDIM, netAreas: netAreas, netLayout: netLayout, foldCheck: foldCheck, qText: qText, qValue: qValue,
    qShow: qShow, qIrrational: qIrrational, approx: approx, rText: rText
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
