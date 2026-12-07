/* lb-draw.js — BenchDraw, the one drawing of each instrument for 147 Virtual Lab Bench (S19, AI-245).

       BenchDraw.drawInstrument(parent, id, value, opts)

   draws instrument `id` (a BenchModel id) set to `value` into `parent` (an <svg> or a <g> in a
   900 by 600 viewBox), from BenchModel.valueToGeometry, so what is drawn is exactly what the
   model reads back. The stage calls it, and the worksheet (part 3) will call the same function
   for each item. opts:
     start    the ruler: where the object starts, in cm (default 0)
     guides   true: a line from the meniscus across the scale, or down from each end of the object
     prefix   a prefix for the clip-path ids, unique per drawing on one page (default 'lb')

   IT WRITES NO NUMBER BUT THE SCALE'S OWN. The reading is never in a <text>, a <title> or an
   attribute a screen reader reads: the page names the picture by its instrument alone until
   Reveal. Only the geometry (where the surface is drawn) carries the value.

   Part 1 draws the four cylinders and the ruler; the balance and the thermometer are part 2.

   Every element carries an `lb-` class and no colour of its own: the page's stylesheet paints
   them (the snapshot copies the computed paint). Stage text is 30 logical px or more, which is
   26 px as drawn at 1280 by 720. */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function el(name, attrs, parent, text) {
    var n = global.document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function r2(v) { return String(Math.round(v * 100) / 100); }
  /* is v a whole multiple of step (to float noise)? */
  function onStep(v, step) { var k = v / step; return Math.abs(k - Math.round(k)) < 1e-6; }
  function numText(v) { return String(Math.round(v * 1000) / 1000); }

  /* ── the graduated cylinder ──
     Left: the whole cylinder, small, with the part that is magnified boxed. Right: that part,
     magnified (20 px between two smallest marks), with the surface at its middle. */
  var CYL = { WL: 330, WR: 610, WALL: 12, TOP: 70, BOT: 560, TICK_X: 345, SHORT: 26, MID: 44, LONG: 64,
    TH_L: 72, TH_R: 128, TH_TOP: 120, TH_ZERO: 500, TH_FULL: 150, TH_BASE: 520 };

  function drawCylinder(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), g = M.valueToGeometry(id, value), px = M.PX_PER_DIV;
    var C = CYL, cy = (C.TOP + C.BOT) / 2, pre = opts.prefix || 'lb';
    /* y on the magnified scale of a value v: the surface's bottom sits at cy */
    function y(v) { return cy - (M.valueToGeometry(id, v).bottom - g.bottom); }
    var root = el('g', { 'class': 'lb-cylinder', 'data-instrument': id }, parent);

    /* the whole cylinder, small */
    var th = el('g', { 'class': 'lb-thumb' }, root);
    function ty(v) { return C.TH_ZERO - (v - I.min) / (I.max - I.min) * (C.TH_ZERO - C.TH_FULL); }
    el('text', { x: (C.TH_L + C.TH_R) / 2, y: 92, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'capacity' }, th, I.max + ' ' + I.unit);
    el('rect', { x: C.TH_L - 22, y: C.TH_BASE, width: C.TH_R - C.TH_L + 44, height: 14, rx: 4, 'class': 'lb-glass-edge' }, th);
    el('rect', { x: C.TH_L, y: r2(ty(value)), width: C.TH_R - C.TH_L, height: r2(C.TH_BASE - ty(value)), 'class': 'lb-liquid' }, th);
    el('path', { d: 'M' + C.TH_L + ' ' + C.TH_TOP + ' V' + C.TH_BASE + ' H' + C.TH_R + ' V' + C.TH_TOP, 'class': 'lb-glass-line' }, th);
    for (var tv = I.min; tv <= I.max + 1e-9; tv += I.label) {
      el('line', { x1: C.TH_L, y1: r2(ty(tv)), x2: C.TH_L + 14, y2: r2(ty(tv)), 'class': 'lb-tick' }, th);
    }
    /* the part the right-hand view shows, boxed, with lines to it */
    var vTop = value + (cy - C.TOP) / px * I.division, vBot = value - (C.BOT - cy) / px * I.division;
    var bTop = Math.max(C.TH_TOP - 6, ty(Math.min(vTop, I.max + (I.max - I.min) * 0.08))), bBot = Math.min(C.TH_BASE, ty(Math.max(vBot, I.min)));
    el('rect', { x: C.TH_L - 8, y: r2(bTop), width: C.TH_R - C.TH_L + 16, height: r2(Math.max(6, bBot - bTop)), 'class': 'lb-zoombox' }, th);
    el('line', { x1: C.TH_R + 8, y1: r2(bTop), x2: C.WL - C.WALL - 18, y2: C.TOP, 'class': 'lb-zoomline' }, th);
    el('line', { x1: C.TH_R + 8, y1: r2(bBot), x2: C.WL - C.WALL - 18, y2: C.BOT, 'class': 'lb-zoomline' }, th);

    /* the magnified view */
    var clipId = pre + '-cylclip';
    var defs = el('defs', {}, root);
    var cp = el('clipPath', { id: clipId }, defs);
    el('rect', { x: C.WL - C.WALL - 18, y: C.TOP, width: C.WR - C.WL + 2 * C.WALL + 36, height: C.BOT - C.TOP }, cp);
    el('text', { x: (C.WL + C.WR) / 2, y: C.TOP - 18, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'magnified' }, root, 'Magnified');
    var mag = el('g', { 'clip-path': 'url(#' + clipId + ')' }, root);
    el('rect', { x: C.WL, y: C.TOP, width: C.WR - C.WL, height: C.BOT - C.TOP, 'class': 'lb-glass' }, mag);
    /* the liquid, with its surface curving up where it meets the glass (the meniscus) */
    var yb = cy, yt = cy - (g.top - g.bottom);
    var d = 'M' + C.WL + ' ' + r2(yt) +
      ' C' + (C.WL + 6) + ' ' + r2(yb - 2) + ' ' + (C.WL + 40) + ' ' + r2(yb) + ' ' + (C.WL + 70) + ' ' + r2(yb) +
      ' H' + (C.WR - 70) +
      ' C' + (C.WR - 40) + ' ' + r2(yb) + ' ' + (C.WR - 6) + ' ' + r2(yb - 2) + ' ' + C.WR + ' ' + r2(yt) +
      ' V' + (C.BOT + 10) + ' H' + C.WL + ' Z';
    el('path', { d: d, 'class': 'lb-liquid', 'data-part': 'liquid' }, mag);
    el('path', { d: 'M' + C.WL + ' ' + r2(yt) +
      ' C' + (C.WL + 6) + ' ' + r2(yb - 2) + ' ' + (C.WL + 40) + ' ' + r2(yb) + ' ' + (C.WL + 70) + ' ' + r2(yb) +
      ' H' + (C.WR - 70) +
      ' C' + (C.WR - 40) + ' ' + r2(yb) + ' ' + (C.WR - 6) + ' ' + r2(yb - 2) + ' ' + C.WR + ' ' + r2(yt), 'class': 'lb-surface', 'data-part': 'meniscus' }, mag);
    /* the marks, over the liquid; numbers beside the long ones */
    var first = Math.ceil((vBot - I.division) / I.division), last = Math.floor((vTop + I.division) / I.division);
    for (var k = first; k <= last; k++) {
      var v = Number((k * I.division).toFixed(4));
      if (v < I.min - 1e-9 || v > I.max + 1e-9) continue;
      var yy = y(v), isLabel = onStep(v, I.label), isMid = onStep(v, I.mid);
      var len = isLabel ? C.LONG : isMid ? C.MID : C.SHORT;
      el('line', { x1: C.TICK_X, y1: r2(yy), x2: C.TICK_X + len, y2: r2(yy), 'class': 'lb-tick' + (isLabel ? ' lb-tick-long' : '') }, mag);
      if (isLabel && yy > C.TOP + 28 && yy < C.BOT - 26) {
        el('text', { x: C.TICK_X + C.LONG + 12, y: r2(yy + 11), 'class': 'lb-num', 'data-part': 'scale' }, root, numText(v));
      }
    }
    /* the glass walls, and the window's frame */
    el('rect', { x: C.WL - C.WALL, y: C.TOP, width: C.WALL, height: C.BOT - C.TOP, 'class': 'lb-glass-edge' }, mag);
    el('rect', { x: C.WR, y: C.TOP, width: C.WALL, height: C.BOT - C.TOP, 'class': 'lb-glass-edge' }, mag);
    el('rect', { x: C.WL - C.WALL - 18, y: C.TOP, width: C.WR - C.WL + 2 * C.WALL + 36, height: C.BOT - C.TOP, 'class': 'lb-frame' }, root);
    if (opts.guides) {
      el('line', { x1: C.WL - C.WALL - 18, y1: r2(yb), x2: C.WR + C.WALL + 18, y2: r2(yb), 'class': 'lb-guide', 'data-part': 'guide' }, root);
    }
  }

  /* ── the ruler ──
     Top: the whole 30 cm ruler with the object on it. Below: each end of the object, magnified
     (16 px to the millimetre), so both ends can be read and, off zero, subtracted. */
  var RUL = { Z0: 44, PXCM: 26.4, BODY_T: 96, BODY_B: 162, OBJ_T: 58, OBJ_B: 94,
    IN_T: 222, IN_B: 506, IN: [[30, 440], [460, 870]], IN_K: 0.8, I_OBJ_T: 284, I_OBJ_B: 332, I_BODY_T: 336, I_BODY_B: 478 };

  function drawRuler(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), R = RUL, pre = opts.prefix || 'lb';
    var start = opts.start || 0, g = M.valueToGeometry(id, value, { start: start }), px = M.PX_PER_DIV;
    var cmPerGeo = I.division / px;                          /* cm per geometry px */
    var root = el('g', { 'class': 'lb-ruler', 'data-instrument': id }, parent);
    function ox(cm) { return R.Z0 + cm * R.PXCM; }
    var xs = g.x0 * cmPerGeo, xe = g.x1 * cmPerGeo;           /* the object's ends, in cm, from the geometry */

    /* the whole ruler */
    var top = el('g', { 'class': 'lb-overview' }, root);
    el('rect', { x: r2(ox(-0.5)), y: R.BODY_T, width: r2(31.5 * R.PXCM), height: R.BODY_B - R.BODY_T, rx: 4, 'class': 'lb-rulerbody' }, top);
    for (var mm = 0; mm <= 300; mm++) {
      var cm = mm / 10, len = mm % 10 === 0 ? 22 : mm % 5 === 0 ? 14 : 8;
      el('line', { x1: r2(ox(cm)), y1: R.BODY_T, x2: r2(ox(cm)), y2: R.BODY_T + len, 'class': 'lb-tick lb-tick-fine' }, top);
      if (mm % 50 === 0) el('text', { x: r2(ox(cm)), y: R.BODY_B - 11, 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'scale' }, top, String(cm));
    }
    el('rect', { x: r2(ox(xs)), y: R.OBJ_T, width: r2(ox(xe) - ox(xs)), height: R.OBJ_B - R.OBJ_T, rx: 3, 'class': 'lb-object', 'data-part': 'object' }, top);

    /* each end, magnified */
    [['Left end', xs, 0], ['Right end', xe, 1]].forEach(function (end) {
      var fx0 = R.IN[end[2]][0], fx1 = R.IN[end[2]][1], cx = (fx0 + fx1) / 2;
      function ix(cm) { return cx + (cm - end[1]) * 10 * R.IN_K * px; }
      var box = el('g', { 'class': 'lb-inset', 'data-part': end[2] ? 'right' : 'left' }, root);
      var clipId = pre + '-rulclip' + end[2];
      var cp = el('clipPath', { id: clipId }, el('defs', {}, box));
      el('rect', { x: fx0 + 2, y: R.I_OBJ_T - 4, width: fx1 - fx0 - 4, height: R.IN_B - R.I_OBJ_T + 2 }, cp);
      el('text', { x: fx0 + 14, y: R.IN_T + 38, 'class': 'lb-cap', 'data-part': 'inset-title' }, box, end[0]);
      var inner = el('g', { 'clip-path': 'url(#' + clipId + ')' }, box);
      el('rect', { x: r2(ix(-0.5)), y: R.I_BODY_T, width: r2(ix(31.0) - ix(-0.5)), height: R.I_BODY_B - R.I_BODY_T, rx: 6, 'class': 'lb-rulerbody' }, inner);
      var lo = Math.floor((end[1] - (cx - fx0) / (10 * R.IN_K * px)) * 10) - 1, hi = Math.ceil((end[1] + (fx1 - cx) / (10 * R.IN_K * px)) * 10) + 1;
      for (var m2 = Math.max(0, lo); m2 <= Math.min(300, hi); m2++) {
        var c2 = m2 / 10, x = ix(c2), l2 = m2 % 10 === 0 ? 64 : m2 % 5 === 0 ? 44 : 26;
        el('line', { x1: r2(x), y1: R.I_BODY_T, x2: r2(x), y2: R.I_BODY_T + l2, 'class': 'lb-tick' + (m2 % 10 === 0 ? ' lb-tick-long' : '') }, inner);
        if (m2 % 10 === 0 && x - 30 >= fx0 + 4 && x + 30 <= fx1 - 4) {
          el('text', { x: r2(x), y: R.I_BODY_T + 64 + 40, 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'scale' }, box, String(c2));
        }
      }
      el('rect', { x: r2(ix(xs)), y: R.I_OBJ_T, width: r2(ix(xe) - ix(xs)), height: R.I_OBJ_B - R.I_OBJ_T, 'class': 'lb-object' }, inner);
      if (opts.guides) el('line', { x1: r2(ix(end[1])), y1: R.I_OBJ_T - 2, x2: r2(ix(end[1])), y2: R.I_BODY_B, 'class': 'lb-guide', 'data-part': 'guide' }, inner);
      el('rect', { x: fx0, y: R.IN_T, width: fx1 - fx0, height: R.IN_B - R.IN_T, rx: 6, 'class': 'lb-frame' }, box);
      el('line', { x1: r2(ox(end[1])), y1: R.BODY_B + 2, x2: cx, y2: R.IN_T, 'class': 'lb-zoomline' }, root);
    });
  }

  function drawInstrument(parent, id, value, opts) {
    var M = global.BenchModel, kind = M.inst(id).kind;
    opts = opts || {};
    if (kind === 'cylinder') return drawCylinder(parent, id, value, opts);
    if (kind === 'ruler') return drawRuler(parent, id, value, opts);
    throw new Error('BenchDraw: the ' + M.inst(id).name.toLowerCase() + ' is drawn in part 2 of this tool');
  }

  global.BenchDraw = { drawInstrument: drawInstrument, CYL: CYL, RUL: RUL };
})(typeof window !== 'undefined' ? window : globalThis);
