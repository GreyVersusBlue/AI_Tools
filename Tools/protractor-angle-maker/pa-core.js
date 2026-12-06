/* pa-core.js — AngleKit, the pure side of 125 Projector Protractor & Angle Maker (M23, AI-196).

   No DOM, no storage, no Math.random: every random choice takes an `rng` (a function returning a
   float in [0, 1)); `mulberry32(seed)` makes one, so the same seed gives the same sheet.

   Conventions (the page draws what these say):
   - An angle's directions are degrees, counter-clockwise from "east" (the way a protractor's outer
     scale counts), in [0, 360). The page flips y when it draws.
   - An angle is { deg, start, cw }: `deg` is its measure, a whole number from 1 to 179 (the
     protractor reads 0-180, so there are no reflex angles), `start` the direction of the first ray,
     and the second ray is `start + deg` (`cw` false) or `start - deg` (`cw` true).
   - measure() works from the two ray directions or points with atan2, rounds to a whole degree and
     is correct across the 0/360 wrap; the order of the two rays does not matter.
   - A protractor lying with its baseline along direction `rot` has its outer scale reading 0 at
     `rot` and counting counter-clockwise to 180 at `rot + 180`; its inner scale reads 0 at
     `rot + 180` and counts clockwise to 180 at `rot`. A ray outside the half the protractor covers
     is `on: false` and reads null.
   - The measure-and-draw sheet is laid out in inches (the page turns inches into an SVG whose
     width and height are those inches), so the print never depends on the screen's pixels.

   Exports (global `AngleKit`): mulberry32, rngFrom, norm360, makeAngle, rays, measure, snap,
   protractorReading, bbox, TYPES, PAPERS, RAY_IN, makeSheet, layoutSheet, classify. */
(function (root) {
  'use strict';

  var TYPES = ['acute', 'right', 'obtuse', 'any'];
  var RAY_IN = 2.5;                  /* a printed measure ray, in inches */
  var PAPERS = {                     /* printable area, in inches (half-inch margins) */
    letter: { name: 'US Letter', w: 8.5, h: 11 },
    a4:     { name: 'A4', w: 8.2677, h: 11.6929 }
  };
  var MARGIN_IN = 0.5;

  /* ---------- randomness ---------- */
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* an rng from a number or a string seed */
  function rngFrom(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return mulberry32(Math.floor(Math.abs(seed)));
    var h = 2166136261, s = String(seed);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return mulberry32(h >>> 0);
  }
  function int(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }   /* inclusive */

  /* ---------- angles ---------- */
  function norm360(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  function rad(d) { return d * Math.PI / 180; }

  function degFor(type, rng) {
    if (type === 'right') return 90;
    if (type === 'acute') return 5 * int(rng, 2, 16);        /* 10 .. 80 */
    if (type === 'obtuse') return 5 * int(rng, 20, 34);      /* 100 .. 170 */
    return int(rng, 10, 170);                                /* any whole degree */
  }

  /* the box (in the same units as `len`, y up) holding the vertex and both ray tips */
  function bbox(angle, len) {
    var r = rays(angle), xs = [0], ys = [0];
    [r.a, r.b].forEach(function (d) { xs.push(len * Math.cos(rad(d))); ys.push(len * Math.sin(rad(d))); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    return { x0: x0, x1: x1, y0: y0, y1: y1, w: x1 - x0, h: y1 - y0 };
  }

  /* makeAngle(type, rng[, fit]): `fit` { len, maxW, maxH } picks a start (a multiple of 5) whose
     box fits, which is what a printed sheet needs; without it the start is any whole degree 0-359. */
  function makeAngle(type, rng, fit) {
    if (TYPES.indexOf(type) < 0) type = 'any';
    var deg = degFor(type, rng);
    var cw = rng() < 0.5;
    var start;
    if (fit) {
      var ok = [], best = null, bestArea = Infinity;
      for (var s = 0; s < 360; s += 5) {
        var b = bbox({ deg: deg, start: s, cw: cw }, fit.len);
        if (b.w <= fit.maxW && b.h <= fit.maxH) ok.push(s);
        if (b.w * b.h < bestArea) { bestArea = b.w * b.h; best = s; }
      }
      start = ok.length ? ok[Math.floor(rng() * ok.length)] : best;
    } else {
      start = int(rng, 0, 359);
    }
    return { deg: deg, start: start, cw: cw };
  }

  function rays(angle) {
    var a = norm360(angle.start);
    return { a: a, b: norm360(angle.cw ? angle.start - angle.deg : angle.start + angle.deg) };
  }

  function classify(deg) { return deg === 90 ? 'right' : deg < 90 ? 'acute' : deg === 180 ? 'straight' : 'obtuse'; }

  /* the angle between the two rays from `vertex` to p1 and to p2, 0 to 180, whole degrees */
  function measure(vertex, p1, p2) {
    var a1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
    var a2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
    var d = Math.abs(a1 - a2) * 180 / Math.PI;
    if (d > 180) d = 360 - d;
    return Math.round(d);
  }
  /* the same from two directions in degrees */
  measure.dirs = function (d1, d2) {
    var d = Math.abs(norm360(d1) - norm360(d2));
    if (d > 180) d = 360 - d;
    return Math.round(d);
  };

  function snap(deg, step) { step = step > 0 ? step : 1; return Math.round(deg / step) * step; }

  /* what a protractor with its baseline along `rot` reads under a ray in direction `rayDeg` */
  function protractorReading(rot, rayDeg) {
    var r = norm360(rayDeg - rot);
    if (r > 180) return { outer: null, inner: null, on: false };
    var outer = Math.round(r);
    return { outer: outer, inner: 180 - outer, on: true };
  }

  /* ---------- the measure-and-draw sheet ---------- */
  function clampInt(v, lo, hi, dflt) { v = Math.round(Number(v)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; }

  /* makeSheet({ seed, nMeasure, nDraw, kinds }) -> { seed, measure: [angle], draw: [deg] }.
     `kinds` is a list of 'acute' | 'right' | 'obtuse' (default all three); no angle repeats
     within a sheet when there is a way to avoid it. */
  function makeSheet(opts) {
    opts = opts || {};
    var seed = opts.seed === undefined || opts.seed === '' ? 1 : opts.seed;
    var rng = rngFrom(seed);
    var nM = clampInt(opts.nMeasure, 4, 8, 6), nD = clampInt(opts.nDraw, 4, 8, 6);
    var kinds = (opts.kinds || ['acute', 'right', 'obtuse']).filter(function (k) { return ['acute', 'right', 'obtuse'].indexOf(k) >= 0; });
    if (!kinds.length) kinds = ['acute', 'right', 'obtuse'];
    var seenM = {}, seenD = {}, measureList = [], drawList = [], i, tries, a, k;
    var fit = { len: RAY_IN, maxW: 5.0, maxH: 2.6 };
    for (i = 0; i < nM; i++) {
      for (tries = 0; tries < 30; tries++) {
        k = kinds[Math.floor(rng() * kinds.length)];
        a = makeAngle(k, rng, fit);
        if (!seenM[a.deg]) break;
      }
      seenM[a.deg] = true; measureList.push(a);
    }
    for (i = 0; i < nD; i++) {
      var d;
      for (tries = 0; tries < 30; tries++) {
        k = kinds[Math.floor(rng() * kinds.length)];
        d = degFor(k, rng);
        if (!seenD[d]) break;
      }
      seenD[d] = true; drawList.push(d);
    }
    return { seed: seed, measure: measureList, draw: drawList };
  }

  /* shelf packing: items { w, h, full?, head? } in order; a `full` item takes a row to itself and a
     `head` is kept with the item after it. Returns pages of { item, x, y } inside areaW x [top, bottom). */
  function pack(items, areaW, tops, bottoms, gap) {
    var pages = [{ placed: [] }];
    var pg = 0, y = tops(0), rowX = 0, rowH = 0;
    function endRow() { if (rowH > 0) y += rowH + gap; rowX = 0; rowH = 0; }
    function newPage() { endRow(); pg++; pages.push({ placed: [] }); y = tops(pg); }
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.full || rowX + it.w > areaW + 1e-9) endRow();
      var need = Math.max(rowH, it.h) + (it.head && items[i + 1] ? items[i + 1].h + gap : 0);
      if (y + need > bottoms(pg) + 1e-9 && pages[pg].placed.length) newPage();
      pages[pg].placed.push({ item: it, x: rowX, y: y });
      rowX += it.w + gap; rowH = Math.max(rowH, it.h);
      if (it.full) endRow();
    }
    return pages;
  }

  /* A draw item: its vertex is centred across the item, so a ray at any angle from 0 to 180 degrees has the
     same room on the page. The baseline is DRAW_BASE_IN and the key's answer ray DRAW_ANS_IN long, each
     short of the item's half-width (at most 1.79 in, on A4) and of its height above the vertex. The
     label sits at the top left; no ray reaches it (checked for every whole degree in the core test). */
  var DRAW_H = 2.45, DRAW_BASE_IN = 1.75, DRAW_ANS_IN = 1.7, DRAW_VY_FROM_BOTTOM = 0.4;
  var LABEL_X = 0.05, LABEL_BASE = 0.24, LABEL_SIZE = 0.18;
  function drawGeometry(it) {
    var vx = it.w / 2, vy = it.h - DRAW_VY_FROM_BOTTOM;
    var r = rad(it.deg);
    return {
      vx: vx, vy: vy,
      baseEnd: { x: vx + DRAW_BASE_IN, y: vy },
      ansEnd: { x: vx + DRAW_ANS_IN * Math.cos(r), y: vy - DRAW_ANS_IN * Math.sin(r) },
      /* the label's box, from its widest plausible text ("8. Draw 170°" at 0.6 em a character) */
      label: { x: LABEL_X, base: LABEL_BASE, size: LABEL_SIZE, x1: LABEL_X + 0.6 * LABEL_SIZE * (String(it.n || 1).length + 12), y0: LABEL_BASE - LABEL_SIZE, y1: LABEL_BASE + 0.05 }
    };
  }

  /* layoutSheet(sheet, paper) -> { W, H, pages: [{ placed: [{ item, x, y }] }] }, W x H the printable
     area in inches. An item is { kind: 'head'|'measure'|'draw', n?, w, h, angle?|deg? }. */
  function layoutSheet(sheet, paper) {
    var P = PAPERS[paper] || PAPERS.letter;
    var W = P.w - 2 * MARGIN_IN, H = P.h - 2 * MARGIN_IN - 0.04;
    var TOP1 = 0.8, FOOT = 0.55, PAD = 0.15, LABEL = 0, ANS = 0.34, GAP = 0.1;
    var items = [];
    items.push({ kind: 'head', text: 'Measure each angle', w: W, h: 0.34, full: true, head: true });
    sheet.measure.forEach(function (a, i) {
      var b = bbox(a, RAY_IN);
      items.push({ kind: 'measure', n: i + 1, angle: a, box: b, w: Math.max(b.w + 2 * PAD, 1.9), h: b.h + 2 * PAD + LABEL + ANS });
    });
    items.push({ kind: 'head', text: 'Draw each angle above its ray', w: W, h: 0.34, full: true, head: true });
    var DW = (W - GAP) / 2;     /* two draw items to a row, each as wide as half the page */
    sheet.draw.forEach(function (d, i) {
      items.push({ kind: 'draw', n: i + 1, deg: d, w: DW, h: DRAW_H });
    });
    var pages = pack(items, W, function (p) { return p === 0 ? TOP1 : 0.1; }, function () { return H - FOOT; }, GAP);
    return { W: W, H: H, pages: pages, foot: FOOT, pad: PAD, label: LABEL, ans: ANS };
  }

  root.AngleKit = {
    TYPES: TYPES, PAPERS: PAPERS, RAY_IN: RAY_IN, MARGIN_IN: MARGIN_IN, DRAW_BASE_IN: DRAW_BASE_IN, DRAW_ANS_IN: DRAW_ANS_IN, DRAW_H: DRAW_H, drawGeometry: drawGeometry,
    mulberry32: mulberry32, rngFrom: rngFrom, norm360: norm360,
    makeAngle: makeAngle, rays: rays, measure: measure, snap: snap, protractorReading: protractorReading,
    bbox: bbox, classify: classify, makeSheet: makeSheet, layoutSheet: layoutSheet
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
