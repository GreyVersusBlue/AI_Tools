/* lb-draw.js — BenchDraw, the one drawing of each instrument for 147 Virtual Lab Bench (S19, AI-245).

       BenchDraw.drawInstrument(parent, id, value, opts)

   draws instrument `id` (a BenchModel id) set to `value` into `parent` (an <svg> or a <g> in a
   900 by 600 viewBox), from BenchModel.valueToGeometry, so what is drawn is exactly what the
   model reads back. The stage calls it, and the worksheet and the "How to read" card (part 3, AI-293)
   call the same function for each picture. opts:
     start    the ruler: where the object starts, in cm (default 0)
     guides   true: a line from the meniscus across the scale, or down from each end of the object
     prefix   a prefix for the clip-path ids, unique per drawing on one page (default 'lb')

   IT WRITES NO NUMBER BUT THE SCALE'S OWN. The reading is never in a <text>, a <title> or an
   attribute a screen reader reads: the page names the picture by its instrument alone until
   Reveal. Only the geometry (where the surface is drawn) carries the value.

   Part 1 (AI-245) drew the four cylinders and the ruler; part 2 (AI-276) the triple-beam balance and the
   thermometer, and put the unit on every scale (the cylinder's and the thermometer's close-ups are titled
   "Magnified (mL)" / "Magnified (°C)", the ruler says "cm" and its close-ups "(cm)", the balance "(g)").
   The balance takes opts.riders ({ r500, r100, front }, the page's "Set the riders yourself"), else
   BenchModel.ridersFor(value); BenchDraw.riderX(beam, grams) is where a rider is drawn, for the page's handles.
   WS12 (AI-426) adds five more kinds: the spring scale, the stopwatch (opts.digital turns its digital face on; until
   then it reads "--.--"), the beaker beside a cylinder, the displacement pair (opts.before is the first level, in mL)
   and the pH strip (a coloured pad over a printed scale, a number under each colour).
   drawInstrument returns the instrument's root <g>. Part 3 (AI-293) adds BenchDraw.drawEyeDemo(parent), the
   cylinder's eye-level demo, which has no number on it at all.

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
    el('text', { x: (C.WL + C.WR) / 2, y: C.TOP - 18, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'magnified' }, root, 'Magnified (' + I.unit + ')');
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
    return root;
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
    /* the unit, printed once on the ruler as on a real one, between the 0 and the 5 */
    el('text', { x: r2(ox(2.5)), y: R.BODY_B - 11, 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'unit' }, top, I.unit);
    el('rect', { x: r2(ox(xs)), y: R.OBJ_T, width: r2(ox(xe) - ox(xs)), height: R.OBJ_B - R.OBJ_T, rx: 3, 'class': 'lb-object', 'data-part': 'object' }, top);

    /* each end, magnified */
    [['Left end', xs, 0], ['Right end', xe, 1]].forEach(function (end) {
      var fx0 = R.IN[end[2]][0], fx1 = R.IN[end[2]][1], cx = (fx0 + fx1) / 2;
      function ix(cm) { return cx + (cm - end[1]) * 10 * R.IN_K * px; }
      var box = el('g', { 'class': 'lb-inset', 'data-part': end[2] ? 'right' : 'left' }, root);
      var clipId = pre + '-rulclip' + end[2];
      var cp = el('clipPath', { id: clipId }, el('defs', {}, box));
      el('rect', { x: fx0 + 2, y: R.I_OBJ_T - 4, width: fx1 - fx0 - 4, height: R.IN_B - R.I_OBJ_T + 2 }, cp);
      el('text', { x: fx0 + 14, y: R.IN_T + 38, 'class': 'lb-cap', 'data-part': 'inset-title' }, box, end[0] + ' (' + I.unit + ')');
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
    return root;
  }

  /* ── the triple-beam balance ──
     Top: the whole balance, the pan on the left with something on it, three beams (100 g notches, 10 g
     notches, and the front beam, 0-10 g with 0.1 g marks), a rider on each, balanced: the pointer at
     the zero mark on the right. Below: the front beam, magnified (20 px to the 0.1 g mark), centred on
     its rider, so the last two digits can be read. Numbers are printed on the beams' faces; the riders
     sit on top of the beams, so no rider ever covers a number. A back or middle rider's tip sits in its
     notch; the front rider is read at its centre line. */
  var BAL = { X0: 212, X1: 812, BAR_L: 176, BAR_R: 848,
    BEAMS: [
      { key: 'r500', max: 500, step: 100, top: 76, bottom: 124, base: 112 },
      { key: 'r100', max: 100, step: 10, top: 162, bottom: 210, base: 198 },
      { key: 'front', max: 10, step: 0.1, top: 250, bottom: 306, base: 294 }
    ],
    RIDER_H: 30, M_T: 332, M_B: 590, M_L: 20, M_R: 880, M_BAR_T: 440, M_BAR_B: 556, M_CX: 450 };

  /* where a rider on beam `key` set to `grams` is drawn (its tip, or its centre line), on the overview */
  function riderX(key, grams) {
    var b = BAL.BEAMS.filter(function (x) { return x.key === key; })[0];
    if (!b) throw new Error('BenchDraw: no beam "' + key + '"');
    return BAL.X0 + grams / b.max * (BAL.X1 - BAL.X0);
  }

  function drawBalance(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), B = BAL, px = M.PX_PER_DIV, pre = opts.prefix || 'lb';
    var rd = opts.riders || M.ridersFor(value);
    var root = el('g', { 'class': 'lb-balance', 'data-instrument': id }, parent);
    var ov = el('g', { 'class': 'lb-overview' }, root);
    el('text', { x: 30, y: 34, 'class': 'lb-cap', 'data-part': 'units' }, ov, 'Beams in grams');

    /* the pan, with a sample on it, and the stand */
    el('rect', { x: 76, y: 268, width: 18, height: 52, 'class': 'lb-metal' }, ov);
    el('path', { d: 'M18 262 Q85 290 152 262 Z', 'class': 'lb-metal' }, ov);
    el('rect', { x: 39, y: 196, width: 92, height: 62, rx: 8, 'class': 'lb-sample', 'data-part': 'sample' }, ov);
    el('rect', { x: 94, y: 306, width: B.BAR_L - 94, height: 14, 'class': 'lb-metal' }, ov);

    /* the beams: a frame joining them, notches, marks and the numbers on each face */
    el('rect', { x: B.BAR_L - 14, y: B.BEAMS[0].top, width: 14, height: B.BEAMS[2].bottom - B.BEAMS[0].top, 'class': 'lb-metal' }, ov);
    el('rect', { x: B.BAR_R, y: B.BEAMS[0].top, width: 14, height: B.BEAMS[2].bottom - B.BEAMS[0].top, 'class': 'lb-metal' }, ov);
    B.BEAMS.forEach(function (b) {
      var g = el('g', { 'class': 'lb-beam', 'data-part': 'beam-' + b.key }, ov);
      el('rect', { x: B.BAR_L, y: b.top, width: B.BAR_R - B.BAR_L, height: b.bottom - b.top, 'class': 'lb-beamface' }, g);
      if (b.key === 'front') {
        for (var t = 0; t <= 100; t++) {
          var xf = B.X0 + t / 100 * (B.X1 - B.X0), lf = t % 10 === 0 ? 18 : t % 5 === 0 ? 12 : 7;
          el('line', { x1: r2(xf), y1: b.top, x2: r2(xf), y2: b.top + lf, 'class': 'lb-tick lb-tick-fine' }, g);
          if (t % 10 === 0) el('text', { x: r2(xf), y: b.base, 'text-anchor': 'middle', 'class': 'lb-num lb-num-beam', 'data-part': 'scale' }, g, String(t / 10));
        }
      } else {
        for (var n = 0; n <= b.max / b.step; n++) {
          var xn = B.X0 + n / (b.max / b.step) * (B.X1 - B.X0);
          el('path', { d: 'M' + r2(xn - 7) + ' ' + b.top + ' L' + r2(xn) + ' ' + (b.top + 9) + ' L' + r2(xn + 7) + ' ' + b.top + ' Z', 'class': 'lb-notch' }, g);
          el('text', { x: r2(xn), y: b.base, 'text-anchor': 'middle', 'class': 'lb-num lb-num-beam', 'data-part': 'scale' }, g, String(n * b.step));
        }
      }
      /* the rider */
      var x = riderX(b.key, rd[b.key]), y0 = b.top - B.RIDER_H;
      var rg = el('g', { 'class': 'lb-rider', 'data-part': 'rider-' + b.key }, g);
      if (b.key === 'front') {
        el('rect', { x: r2(x - 14), y: y0, width: 28, height: B.RIDER_H - 4, rx: 3, 'class': 'lb-rider-body' }, rg);
        el('line', { x1: r2(x), y1: y0, x2: r2(x), y2: b.top + 4, 'class': 'lb-rider-line', 'data-part': 'pointer-' + b.key }, rg);
      } else {
        el('path', { d: 'M' + r2(x - 17) + ' ' + y0 + ' H' + r2(x + 17) + ' V' + (b.top - 12) + ' L' + r2(x) + ' ' + (b.top + 8) + ' L' + r2(x - 17) + ' ' + (b.top - 12) + ' Z', 'class': 'lb-rider-body' }, rg);
        el('line', { x1: r2(x), y1: y0 + 4, x2: r2(x), y2: b.top + 6, 'class': 'lb-rider-line', 'data-part': 'pointer-' + b.key }, rg);
      }
      if (opts.guides) el('line', { x1: r2(x), y1: y0 - 6, x2: r2(x), y2: b.top, 'class': 'lb-guide', 'data-part': 'guide' }, g);
    });

    /* the pointer, at zero: the riders balance what is on the pan */
    var py = (B.BEAMS[0].top + B.BEAMS[2].bottom) / 2;
    el('path', { d: 'M' + (B.BAR_R + 14) + ' ' + (py - 6) + ' L872 ' + py + ' L' + (B.BAR_R + 14) + ' ' + (py + 6) + ' Z', 'class': 'lb-metal', 'data-part': 'pointer' }, ov);
    el('rect', { x: 874, y: py - 34, width: 16, height: 68, 'class': 'lb-beamface' }, ov);
    el('line', { x1: 870, y1: py, x2: 894, y2: py, 'class': 'lb-tick lb-tick-long', 'data-part': 'zero-mark' }, ov);

    /* the front beam, magnified around its rider */
    var fv = rd.front, k = px / I.division;                    /* px per gram, magnified */
    function mx(gm) { return B.M_CX + (gm - fv) * k; }
    var mag = el('g', { 'class': 'lb-inset', 'data-part': 'front' }, root);
    el('text', { x: B.M_L + 14, y: B.M_T + 36, 'class': 'lb-cap', 'data-part': 'magnified' }, mag, 'Front beam, magnified (' + I.unit + ')');
    var clipId = pre + '-balclip';
    var cp = el('clipPath', { id: clipId }, el('defs', {}, mag));
    el('rect', { x: B.M_L + 2, y: B.M_T + 46, width: B.M_R - B.M_L - 4, height: B.M_B - B.M_T - 48 }, cp);
    var inner = el('g', { 'clip-path': 'url(#' + clipId + ')' }, mag);
    el('rect', { x: r2(mx(-0.3)), y: B.M_BAR_T, width: r2(mx(10.3) - mx(-0.3)), height: B.M_BAR_B - B.M_BAR_T, 'class': 'lb-beamface' }, inner);
    var lo = Math.max(0, Math.floor((fv - (B.M_CX - B.M_L) / k) * 10) - 1), hi = Math.min(100, Math.ceil((fv + (B.M_R - B.M_CX) / k) * 10) + 1);
    for (var t2 = lo; t2 <= hi; t2++) {
      var gx = t2 / 10, xx = mx(gx), l2 = t2 % 10 === 0 ? 64 : t2 % 5 === 0 ? 44 : 26;
      el('line', { x1: r2(xx), y1: B.M_BAR_T, x2: r2(xx), y2: B.M_BAR_T + l2, 'class': 'lb-tick' + (t2 % 10 === 0 ? ' lb-tick-long' : '') }, inner);
      if (t2 % 10 === 0 && xx - 30 >= B.M_L + 4 && xx + 30 <= B.M_R - 4) {
        el('text', { x: r2(xx), y: B.M_BAR_T + 64 + 38, 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'scale' }, mag, String(gx));
      }
    }
    var ry = B.M_BAR_T - 54;
    el('rect', { x: B.M_CX - 34, y: ry, width: 68, height: 44, rx: 5, 'class': 'lb-rider-body' }, inner);
    el('line', { x1: B.M_CX, y1: ry, x2: B.M_CX, y2: B.M_BAR_T + 18, 'class': 'lb-rider-line lb-rider-line-big', 'data-part': 'pointer-mag' }, inner);
    if (opts.guides) el('line', { x1: B.M_CX, y1: ry - 4, x2: B.M_CX, y2: B.M_BAR_B, 'class': 'lb-guide', 'data-part': 'guide' }, inner);
    el('rect', { x: B.M_L, y: B.M_T, width: B.M_R - B.M_L, height: B.M_B - B.M_T, rx: 6, 'class': 'lb-frame' }, mag);
    el('line', { x1: r2(riderX('front', fv)), y1: B.BEAMS[2].bottom + 2, x2: B.M_CX, y2: B.M_T, 'class': 'lb-zoomline' }, root);
    return root;
  }

  /* ── the thermometer ──
     Left: the whole thermometer, small (a red alcohol column, never mercury), with the part that is
     magnified boxed. Right: that part, magnified (20 px to the degree), the top of the column at its
     middle; it is read at the top of the column. */
  var THM = { TL: 92, TR: 108, BULB_Y: 534, BULB_R: 20, ZERO: 500, FULL: 150, TOP: 70, BOT: 560,
    GL: 400, GR: 460, COL_L: 416, COL_R: 444, TICK_X: 470, SHORT: 26, MID: 44, LONG: 64, FL: 270, FR: 690 };

  function drawThermometer(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), T = THM, px = M.PX_PER_DIV, pre = opts.prefix || 'lb';
    var g = M.valueToGeometry(id, value), cy = (T.TOP + T.BOT) / 2;
    function y(v) { return cy - (M.valueToGeometry(id, v).top - g.top); }
    function ty(v) { return T.ZERO - (v - I.min) / (I.max - I.min) * (T.ZERO - T.FULL); }
    var root = el('g', { 'class': 'lb-thermo', 'data-instrument': id }, parent);

    /* the whole thermometer, small */
    var th = el('g', { 'class': 'lb-thumb' }, root);
    el('text', { x: (T.TL + T.TR) / 2, y: 92, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'capacity' }, th, I.unit);
    el('rect', { x: T.TL - 6, y: 112, width: T.TR - T.TL + 12, height: T.BULB_Y - 112, rx: 14, 'class': 'lb-glass' }, th);
    el('rect', { x: T.TL + 3, y: r2(ty(value)), width: T.TR - T.TL - 6, height: r2(T.BULB_Y - ty(value)), 'class': 'lb-alcohol' }, th);
    el('rect', { x: T.TL - 6, y: 112, width: T.TR - T.TL + 12, height: T.BULB_Y - 112, rx: 14, 'class': 'lb-glass-line' }, th);
    el('circle', { cx: (T.TL + T.TR) / 2, cy: T.BULB_Y, r: T.BULB_R, 'class': 'lb-alcohol' }, th);
    for (var tv = I.min; tv <= I.max + 1e-9; tv += I.label) {
      el('line', { x1: T.TR + 6, y1: r2(ty(tv)), x2: T.TR + 22, y2: r2(ty(tv)), 'class': 'lb-tick' }, th);
    }
    var vTop = value + (cy - T.TOP) / px * I.division, vBot = value - (T.BOT - cy) / px * I.division;
    var bTop = Math.max(108, ty(Math.min(vTop, I.max + 4))), bBot = Math.min(T.BULB_Y, ty(Math.max(vBot, I.min - 6)));
    el('rect', { x: T.TL - 14, y: r2(bTop), width: T.TR - T.TL + 44, height: r2(Math.max(6, bBot - bTop)), 'class': 'lb-zoombox' }, th);
    el('line', { x1: T.TR + 30, y1: r2(bTop), x2: T.FL, y2: T.TOP, 'class': 'lb-zoomline' }, th);
    el('line', { x1: T.TR + 30, y1: r2(bBot), x2: T.FL, y2: T.BOT, 'class': 'lb-zoomline' }, th);

    /* the magnified view */
    var clipId = pre + '-thclip';
    var cp = el('clipPath', { id: clipId }, el('defs', {}, root));
    el('rect', { x: T.FL, y: T.TOP, width: T.FR - T.FL, height: T.BOT - T.TOP }, cp);
    el('text', { x: (T.FL + T.FR) / 2, y: T.TOP - 18, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'magnified' }, root, 'Magnified (' + I.unit + ')');
    var mag = el('g', { 'clip-path': 'url(#' + clipId + ')' }, root);
    el('rect', { x: T.GL, y: T.TOP - 10, width: T.GR - T.GL, height: T.BOT - T.TOP + 20, 'class': 'lb-glass' }, mag);
    el('rect', { x: T.COL_L, y: r2(cy), width: T.COL_R - T.COL_L, height: r2(T.BOT + 10 - cy), 'class': 'lb-alcohol', 'data-part': 'column' }, mag);
    el('rect', { x: T.GL, y: T.TOP - 10, width: T.GR - T.GL, height: T.BOT - T.TOP + 20, 'class': 'lb-glass-line' }, mag);
    var first = Math.ceil((vBot - I.division) / I.division), last = Math.floor((vTop + I.division) / I.division);
    for (var k = first; k <= last; k++) {
      var v = k * I.division;
      if (v < I.min - 1e-9 || v > I.max + 1e-9) continue;
      var yy = y(v), isLabel = onStep(v, I.label), isMid = onStep(v, I.mid);
      var len = isLabel ? T.LONG : isMid ? T.MID : T.SHORT;
      el('line', { x1: T.TICK_X, y1: r2(yy), x2: T.TICK_X + len, y2: r2(yy), 'class': 'lb-tick' + (isLabel ? ' lb-tick-long' : '') }, mag);
      if (isLabel && yy > T.TOP + 28 && yy < T.BOT - 26) {
        el('text', { x: T.TICK_X + T.LONG + 12, y: r2(yy + 11), 'class': 'lb-num', 'data-part': 'scale' }, root, numText(v));
      }
    }
    el('rect', { x: T.FL, y: T.TOP, width: T.FR - T.FL, height: T.BOT - T.TOP, 'class': 'lb-frame' }, root);
    if (opts.guides) el('line', { x1: T.FL, y1: r2(cy), x2: T.FR, y2: r2(cy), 'class': 'lb-guide', 'data-part': 'guide' }, root);
    return root;
  }

  /* ── the spring scale (WS12, AI-426) ──
     Left: the whole scale, small, hung with a hook at the foot, the part that is magnified boxed. Right: that part,
     magnified (20 px to the 0.2 N mark), the pointer (the lower edge of the red slider) at its middle. A real spring
     scale has its zero at the TOP and the slider moves DOWN as the pull grows, so the numbers get bigger going down. */
  var SPR = { TL: 92, TR: 108, TUBE_T: 112, TUBE_B: 520, ZERO_T: 150, FULL_T: 480, TOP: 70, BOT: 560,
    GL: 400, GR: 460, TICK_X: 470, SHORT: 26, LONG: 64, FL: 270, FR: 690 };

  function drawSpring(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), T = SPR, px = M.PX_PER_DIV, pre = opts.prefix || 'lb';
    var g = M.valueToGeometry(id, value), cy = (T.TOP + T.BOT) / 2;
    function y(v) { return cy + (M.valueToGeometry(id, v).pos - g.pos); }          /* bigger pull, lower down */
    function ty(v) { return T.ZERO_T + (v - I.min) / (I.max - I.min) * (T.FULL_T - T.ZERO_T); }
    var root = el('g', { 'class': 'lb-spring', 'data-instrument': id }, parent);

    /* the whole scale, small */
    var th = el('g', { 'class': 'lb-thumb' }, root);
    el('text', { x: (T.TL + T.TR) / 2, y: 92, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'capacity' }, th, I.unit);
    el('rect', { x: T.TL - 6, y: T.TUBE_T, width: T.TR - T.TL + 12, height: T.TUBE_B - T.TUBE_T, rx: 8, 'class': 'lb-glass' }, th);
    el('rect', { x: T.TL - 6, y: T.TUBE_T, width: T.TR - T.TL + 12, height: r2(ty(value) - T.TUBE_T), 'class': 'lb-coil' }, th);
    el('rect', { x: T.TL - 6, y: r2(ty(value) - 5), width: T.TR - T.TL + 12, height: 10, 'class': 'lb-slider' }, th);
    el('rect', { x: T.TL - 6, y: T.TUBE_T, width: T.TR - T.TL + 12, height: T.TUBE_B - T.TUBE_T, rx: 8, 'class': 'lb-glass-line' }, th);
    el('rect', { x: T.TL + 6, y: T.TUBE_B, width: 4, height: 14, 'class': 'lb-metal' }, th);
    el('circle', { cx: (T.TL + T.TR) / 2, cy: T.TUBE_B + 28, r: 14, 'class': 'lb-ring' }, th);
    for (var tv = I.min; tv <= I.max + 1e-9; tv += I.label) {
      el('line', { x1: T.TR + 6, y1: r2(ty(tv)), x2: T.TR + 22, y2: r2(ty(tv)), 'class': 'lb-tick' }, th);
    }
    var vA = value - (cy - T.TOP) / px * I.division, vB = value + (T.BOT - cy) / px * I.division;
    var bTop = Math.max(T.TUBE_T - 4, ty(Math.max(vA, I.min - 0.6))), bBot = Math.min(T.TUBE_B + 4, ty(Math.min(vB, I.max + 0.6)));
    el('rect', { x: T.TL - 14, y: r2(bTop), width: T.TR - T.TL + 44, height: r2(Math.max(6, bBot - bTop)), 'class': 'lb-zoombox' }, th);
    el('line', { x1: T.TR + 30, y1: r2(bTop), x2: T.FL, y2: T.TOP, 'class': 'lb-zoomline' }, th);
    el('line', { x1: T.TR + 30, y1: r2(bBot), x2: T.FL, y2: T.BOT, 'class': 'lb-zoomline' }, th);

    /* the magnified view */
    var clipId = pre + '-sprclip';
    var cp = el('clipPath', { id: clipId }, el('defs', {}, root));
    el('rect', { x: T.FL, y: T.TOP, width: T.FR - T.FL, height: T.BOT - T.TOP }, cp);
    el('text', { x: (T.FL + T.FR) / 2, y: T.TOP - 18, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'magnified' }, root, 'Magnified (' + I.unit + ')');
    var mag = el('g', { 'clip-path': 'url(#' + clipId + ')' }, root);
    el('rect', { x: T.GL, y: T.TOP - 10, width: T.GR - T.GL, height: T.BOT - T.TOP + 20, 'class': 'lb-glass' }, mag);
    /* the spring above the slider: a zig-zag, and the slider, whose lower edge is the pointer */
    var pts = [], zy, k0 = 0;
    for (zy = T.TOP - 10; zy < cy - 18; zy += 18, k0++) pts.push((T.GL + (k0 % 2 ? 46 : 14)) + ',' + r2(zy));
    pts.push((T.GL + 30) + ',' + r2(cy - 18));
    el('polyline', { points: pts.join(' '), 'class': 'lb-springline' }, mag);
    el('rect', { x: T.GL, y: r2(cy - 18), width: T.GR - T.GL, height: 18, 'class': 'lb-slider', 'data-part': 'slider' }, mag);
    el('line', { x1: T.GL, y1: r2(cy), x2: T.GR, y2: r2(cy), 'class': 'lb-pointer', 'data-part': 'pointer' }, mag);
    el('rect', { x: T.GL, y: T.TOP - 10, width: T.GR - T.GL, height: T.BOT - T.TOP + 20, 'class': 'lb-glass-line' }, mag);
    var first = Math.ceil((vA - I.division) / I.division), last = Math.floor((vB + I.division) / I.division);
    for (var k = first; k <= last; k++) {
      var v = Number((k * I.division).toFixed(4));
      if (v < I.min - 1e-9 || v > I.max + 1e-9) continue;
      var yy = y(v), isLabel = onStep(v, I.label), len = isLabel ? T.LONG : T.SHORT;
      el('line', { x1: T.TICK_X, y1: r2(yy), x2: T.TICK_X + len, y2: r2(yy), 'class': 'lb-tick' + (isLabel ? ' lb-tick-long' : '') }, mag);
      if (isLabel && yy > T.TOP + 28 && yy < T.BOT - 26) {
        el('text', { x: T.TICK_X + T.LONG + 12, y: r2(yy + 11), 'class': 'lb-num', 'data-part': 'scale' }, root, numText(v));
      }
    }
    el('rect', { x: T.FL, y: T.TOP, width: T.FR - T.FL, height: T.BOT - T.TOP, 'class': 'lb-frame' }, root);
    if (opts.guides) el('line', { x1: T.GL, y1: r2(cy), x2: T.FR, y2: r2(cy), 'class': 'lb-guide', 'data-part': 'guide' }, root);
    return root;
  }

  /* ── the stopwatch ──
     An analogue dial, one turn of the hand = 30 s (12 degrees a second), marks every 0.2 s, long every 5 s and
     numbered, mid every 1 s; the top is 30 (and 0). Beside it a digital face to 0.01 s, which is blank ("--.--") until
     opts.digital is true: the page turns it on at Reveal, so the face never gives the reading away. */
  var SW = { CX: 290, CY: 300, R: 240, LCD_X: 570, LCD_Y: 222, LCD_W: 310, LCD_H: 130 };
  function polar(r, deg) { var a = deg * Math.PI / 180; return { x: SW.CX + r * Math.sin(a), y: SW.CY - r * Math.cos(a) }; }

  function drawStopwatch(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), D = SW, g = M.valueToGeometry(id, value);
    var root = el('g', { 'class': 'lb-stopwatch', 'data-instrument': id }, parent);
    el('text', { x: 20, y: 44, 'class': 'lb-cap', 'data-part': 'unit' }, root, 'Dial (s)');
    el('circle', { cx: D.CX, cy: D.CY, r: D.R + 8, 'class': 'lb-dialrim' }, root);
    el('circle', { cx: D.CX, cy: D.CY, r: D.R, 'class': 'lb-dialface' }, root);
    if (opts.guides) {
      var e = polar(D.R - 6, g.angle), s0 = polar(D.R - 6, 0);
      el('path', { d: 'M' + D.CX + ' ' + D.CY + ' L' + r2(s0.x) + ' ' + r2(s0.y) + ' A' + (D.R - 6) + ' ' + (D.R - 6) + ' 0 ' + (g.angle > 180 ? 1 : 0) + ' 1 ' + r2(e.x) + ' ' + r2(e.y) + ' Z',
        'class': 'lb-wedge', 'data-part': 'guide' }, root);
    }
    var n, divs = Math.round((I.max - I.min) / I.division);                /* 150 marks */
    for (n = 0; n < divs; n++) {
      var ang = n * 360 / divs, five = n % 25 === 0, one = n % 5 === 0;
      var a = polar(D.R - 4, ang), b = polar(D.R - 4 - (five ? 36 : one ? 24 : 12), ang);
      el('line', { x1: r2(a.x), y1: r2(a.y), x2: r2(b.x), y2: r2(b.y), 'class': 'lb-tick' + (five ? ' lb-tick-long' : one ? '' : ' lb-tick-fine') }, root);
      if (five) {
        var tp = polar(D.R - 4 - 36 - 28, ang);
        el('text', { x: r2(tp.x), y: r2(tp.y + 11), 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'scale' }, root, String(n === 0 ? I.max : Math.round(n * I.division)));
      }
    }
    /* the hand: from a short tail through the hub to the marks */
    var tip = polar(D.R - 8, g.angle), tail = polar(-34, g.angle);
    el('line', { x1: r2(tail.x), y1: r2(tail.y), x2: r2(tip.x), y2: r2(tip.y), 'class': 'lb-hand', 'data-part': 'hand' }, root);
    el('circle', { cx: D.CX, cy: D.CY, r: 12, 'class': 'lb-hub' }, root);
    /* the digital face */
    el('text', { x: D.LCD_X + D.LCD_W / 2, y: D.LCD_Y - 18, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'digital-cap' }, root, 'Digital (s)');
    el('rect', { x: D.LCD_X, y: D.LCD_Y, width: D.LCD_W, height: D.LCD_H, rx: 10, 'class': 'lb-lcd' }, root);
    el('text', { x: D.LCD_X + D.LCD_W / 2, y: D.LCD_Y + 90, 'text-anchor': 'middle', 'class': 'lb-lcd-text', 'data-part': 'digital' }, root,
      opts.digital ? (Math.round(value * 100) / 100).toFixed(2) : '--.--');
    return root;
  }

  /* ── the beaker beside a cylinder, the same water in both ──
     The beaker has five marks, 50 mL apart (and is only good to about 5 mL); the 100 mL cylinder beside it has a mark
     every 1 mL, a long one every 10 mL and a number every 20 mL (30 px numbers 40 px apart would touch). Both are drawn whole, over the same 400 px of height, so the two surfaces line up on the page the way
     a teacher sets them side by side. */
  var BKR = { BASE: 520, BL: 120, BR: 360, TOPY: 96, CL: 560, CR: 680, TICK_NUM_X: 372, CYL_NUM_X: 692 };

  function drawBeaker(parent, id, value, opts) {
    var M = global.BenchModel, B = BKR, g = M.valueToGeometry(id, value), I = M.inst(id);
    var root = el('g', { 'class': 'lb-beaker', 'data-instrument': id }, parent);
    /* the beaker */
    var bk = el('g', { 'class': 'lb-beakerside', 'data-part': 'beaker' }, root);
    el('rect', { x: B.BL, y: B.TOPY, width: B.BR - B.BL, height: B.BASE - B.TOPY, 'class': 'lb-glass' }, bk);
    el('rect', { x: B.BL, y: r2(B.BASE - g.level), width: B.BR - B.BL, height: r2(g.level), 'class': 'lb-liquid', 'data-part': 'beaker-liquid' }, bk);
    el('line', { x1: B.BL, y1: r2(B.BASE - g.level), x2: B.BR, y2: r2(B.BASE - g.level), 'class': 'lb-surface', 'data-part': 'beaker-surface' }, bk);
    for (var m = I.label; m <= I.max + 1e-9; m += I.label) {
      var ym = B.BASE - m / I.max * M.BEAKER_H;
      el('line', { x1: B.BR - 56, y1: r2(ym), x2: B.BR, y2: r2(ym), 'class': 'lb-tick lb-tick-long' }, bk);
      el('text', { x: B.TICK_NUM_X, y: r2(ym + 11), 'class': 'lb-num', 'data-part': 'scale' }, bk, String(m));
    }
    el('path', { d: 'M' + (B.BL - 14) + ' ' + (B.TOPY - 6) + ' L' + B.BL + ' ' + B.TOPY + ' V' + B.BASE + ' H' + B.BR + ' V' + B.TOPY + ' L' + (B.BR + 14) + ' ' + (B.TOPY - 6), 'class': 'lb-glass-line' }, bk);
    el('rect', { x: B.BL - 12, y: B.BASE, width: B.BR - B.BL + 24, height: 14, rx: 4, 'class': 'lb-glass-edge' }, bk);
    el('text', { x: (B.BL + B.BR) / 2, y: 574, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'beaker-caption' }, bk, 'Beaker (' + I.unit + ')');
    /* the cylinder, the same water */
    var cl = el('g', { 'class': 'lb-cylside', 'data-part': 'cylinder' }, root);
    var yb = B.BASE - g.cyl, climb = 6;
    el('rect', { x: B.CL, y: B.TOPY, width: B.CR - B.CL, height: B.BASE - B.TOPY, 'class': 'lb-glass' }, cl);
    var curve = 'M' + B.CL + ' ' + r2(yb - climb) + ' C' + (B.CL + 4) + ' ' + r2(yb - 1) + ' ' + (B.CL + 24) + ' ' + r2(yb) + ' ' + (B.CL + 40) + ' ' + r2(yb) +
      ' H' + (B.CR - 40) + ' C' + (B.CR - 24) + ' ' + r2(yb) + ' ' + (B.CR - 4) + ' ' + r2(yb - 1) + ' ' + B.CR + ' ' + r2(yb - climb);
    el('path', { d: curve + ' V' + B.BASE + ' H' + B.CL + ' Z', 'class': 'lb-liquid', 'data-part': 'cyl-liquid' }, cl);
    el('path', { d: curve, 'class': 'lb-surface', 'data-part': 'cyl-surface' }, cl);
    for (var c = 1; c <= M.BEAKER_CYL_MAX; c++) {
      var yc = B.BASE - c / M.BEAKER_CYL_MAX * M.BEAKER_H, ten = c % 10 === 0, five = c % 5 === 0;
      el('line', { x1: B.CR - (ten ? 44 : five ? 28 : 14), y1: r2(yc), x2: B.CR, y2: r2(yc), 'class': 'lb-tick' + (ten ? ' lb-tick-long' : ' lb-tick-fine') }, cl);
      if (c % 20 === 0) el('text', { x: B.CYL_NUM_X, y: r2(yc + 11), 'class': 'lb-num', 'data-part': 'cyl-scale' }, cl, String(c));
    }
    el('path', { d: 'M' + B.CL + ' ' + B.TOPY + ' V' + B.BASE + ' H' + B.CR + ' V' + B.TOPY, 'class': 'lb-glass-line' }, cl);
    el('rect', { x: B.CL - 12, y: B.BASE, width: B.CR - B.CL + 24, height: 14, rx: 4, 'class': 'lb-glass-edge' }, cl);
    el('text', { x: (B.CL + B.CR) / 2, y: 574, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'cyl-caption' }, cl, 'Cylinder (' + I.unit + ')');
    if (opts.guides) el('line', { x1: B.BL - 20, y1: r2(B.BASE - g.level), x2: B.CR + 20, y2: r2(B.BASE - g.level), 'class': 'lb-guide', 'data-part': 'guide' }, root);
    return root;
  }

  /* ── the displacement pair: a 50 mL cylinder before, and after a stone goes in ──
     Both whole (8 px to the mL, a mark every 1 mL), so both levels are read on one picture; the stone's size is
     drawn to scale with the volume it displaces. The reading is the volume of the stone: after minus before. */
  var DSP = { BASE: 510, TOPY: 90, W: 110, CX: [215, 635] };

  function drawDisplacement(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), D = DSP, g = M.valueToGeometry(id, value, { before: opts.before || 0 });
    var root = el('g', { 'class': 'lb-displace', 'data-instrument': id }, parent);
    var lv = [g.b1, g.b2], names = ['Before', 'Stone in'];
    [0, 1].forEach(function (k) {
      var cx = D.CX[k], l = cx - D.W / 2, r = cx + D.W / 2, yb = D.BASE - lv[k], climb = 8;
      var grp = el('g', { 'class': 'lb-dtube', 'data-part': k ? 'after' : 'before' }, root);
      el('text', { x: cx, y: 56, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'tube-caption' }, grp, names[k]);
      el('rect', { x: l, y: D.TOPY, width: D.W, height: D.BASE - D.TOPY, 'class': 'lb-glass' }, grp);
      var curve = 'M' + l + ' ' + r2(yb - climb) + ' C' + (l + 5) + ' ' + r2(yb - 1) + ' ' + (l + 24) + ' ' + r2(yb) + ' ' + (l + 40) + ' ' + r2(yb) +
        ' H' + (r - 40) + ' C' + (r - 24) + ' ' + r2(yb) + ' ' + (r - 5) + ' ' + r2(yb - 1) + ' ' + r + ' ' + r2(yb - climb);
      el('path', { d: curve + ' V' + D.BASE + ' H' + l + ' Z', 'class': 'lb-liquid', 'data-part': 'liquid' }, grp);
      if (k) {
        /* the stone, to scale: its volume is (b2 - b1) / 8 mL, which is that many 8 px layers of the tube's width */
        var vol = (g.b2 - g.b1) / M.DISP_PX_PER_ML, ry = 880 * vol / (Math.PI * 44);
        el('ellipse', { cx: cx, cy: r2(D.BASE - ry - 2), rx: 44, ry: r2(ry), 'class': 'lb-stone', 'data-part': 'stone' }, grp);
      }
      el('path', { d: curve, 'class': 'lb-surface', 'data-part': 'surface' }, grp);
      for (var v = 1; v <= I.max; v++) {
        var yy = D.BASE - v * M.DISP_PX_PER_ML, ten = v % 10 === 0, five = v % 5 === 0;
        el('line', { x1: r - (ten ? 46 : five ? 30 : 16), y1: r2(yy), x2: r, y2: r2(yy), 'class': 'lb-tick' + (ten ? ' lb-tick-long' : five ? '' : ' lb-tick-fine') }, grp);
        if (ten) el('text', { x: r + 12, y: r2(yy + 11), 'class': 'lb-num', 'data-part': 'scale' }, grp, String(v));
      }
      el('path', { d: 'M' + l + ' ' + D.TOPY + ' V' + D.BASE + ' H' + r + ' V' + D.TOPY, 'class': 'lb-glass-line' }, grp);
      el('rect', { x: l - 12, y: D.BASE, width: D.W + 24, height: 14, rx: 4, 'class': 'lb-glass-edge' }, grp);
      el('text', { x: cx, y: 566, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'unit' }, grp, I.unit);
      if (opts.guides) el('line', { x1: l - 16, y1: r2(yb), x2: r + 6, y2: r2(yb), 'class': 'lb-guide', 'data-part': 'guide' }, grp);
    });
    return root;
  }

  /* ── the pH strip ──
     A test strip with one coloured pad, and the printed scale: fourteen colour swatches with the number under each
     (colour is never the only cue). The pad is the colour of the true pH. */
  var PHD = { X0: 44, SW_T: 290, SW_H: 100, NUM_Y: 448, WORD_Y: 526, STRIP_X: 60, STRIP_Y: 100, STRIP_W: 780, STRIP_H: 84, PAD_X: 84, PAD_S: 64 };

  function drawPh(parent, id, value, opts) {
    var M = global.BenchModel, I = M.inst(id), P = PHD, g = M.valueToGeometry(id, value), pitch = M.PH_PITCH;
    var root = el('g', { 'class': 'lb-ph', 'data-instrument': id }, parent);
    var swatch = Math.round(g.x / pitch);                                   /* 0..13, from the geometry */
    el('text', { x: P.STRIP_X, y: 76, 'class': 'lb-cap', 'data-part': 'strip-caption' }, root, 'Test strip');
    el('rect', { x: P.STRIP_X, y: P.STRIP_Y, width: P.STRIP_W, height: P.STRIP_H, rx: 6, 'class': 'lb-strip' }, root);
    el('rect', { x: P.PAD_X, y: P.STRIP_Y + (P.STRIP_H - P.PAD_S) / 2, width: P.PAD_S, height: P.PAD_S, 'class': 'lb-pad', 'data-part': 'pad',
      fill: M.PH_COLORS[swatch], 'data-swatch': swatch }, root);
    el('text', { x: 450, y: 586, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'scale-caption' }, root, 'Printed scale (' + I.unit + ')');
    for (var n = 0; n < 14; n++) {
      var x = P.X0 + n * pitch;
      el('rect', { x: x, y: P.SW_T, width: pitch, height: P.SW_H, 'class': 'lb-swatch', fill: M.PH_COLORS[n], 'data-part': 'swatch', 'data-n': n + 1 }, root);
      el('text', { x: r2(x + pitch / 2), y: P.NUM_Y, 'text-anchor': 'middle', 'class': 'lb-num', 'data-part': 'scale' }, root, String(n + 1));
    }
    el('text', { x: P.X0, y: P.WORD_Y, 'class': 'lb-cap', 'data-part': 'word' }, root, 'acid');
    el('text', { x: r2(P.X0 + 6 * pitch + pitch / 2), y: P.WORD_Y, 'text-anchor': 'middle', 'class': 'lb-cap', 'data-part': 'word' }, root, 'neutral');
    el('text', { x: P.X0 + 14 * pitch, y: P.WORD_Y, 'text-anchor': 'end', 'class': 'lb-cap', 'data-part': 'word' }, root, 'base');
    if (opts.guides) {
      var cxs = P.X0 + swatch * pitch + pitch / 2;
      el('line', { x1: P.PAD_X + P.PAD_S / 2, y1: P.STRIP_Y + P.STRIP_H, x2: r2(cxs), y2: P.SW_T - 4, 'class': 'lb-guide', 'data-part': 'guide' }, root);
      el('rect', { x: r2(P.X0 + swatch * pitch - 3), y: P.SW_T - 3, width: pitch + 6, height: P.SW_H + 6, 'class': 'lb-guide lb-guide-box', 'data-part': 'guide-box' }, root);
    }
    return root;
  }

  /* ── the eye-level demo (part 3, AI-293) ──
     A side view of a graduated cylinder, the scale printed on the near glass (on the right, towards the eyes),
     and three eyes beside it: above the surface, level with it and below it. Each line of sight runs from the
     eye's pupil to the bottom of the meniscus, which is in the middle of the liquid, behind the near glass; where
     it crosses the scale is the mark the eye sees the surface against (BenchModel.sightCross). From above that
     mark is higher than the surface, from below lower: parallax. Drawn the same for every cylinder and every
     reading: it has no number on it, so it can never give a reading away. The curve and the shift are
     exaggerated, and it says so. */
  var EYE = { FAR: 60, NEAR: 340, WALL: 12, TOP: 80, BOT: 540, MX: 206, MY: 320, CLIMB: 30,
    EX: 774, EYES: [{ key: 'above', y: 130, label: 'Above: too high', ly: 90 }, { key: 'level', y: 320, label: 'Level: correct', ly: 384 },
      { key: 'below', y: 510, label: 'Below: too low', ly: 572 }] };

  function drawEyeDemo(parent) {
    var M = global.BenchModel, E = EYE, wallX = E.NEAR + E.WALL;
    var root = el('g', { 'class': 'lb-eyedemo', 'data-part': 'eye-demo' }, parent);
    el('text', { x: 30, y: 46, 'class': 'lb-cap', 'data-part': 'eye-title' }, root, 'Side view');
    el('text', { x: 30, y: 586, 'class': 'lb-cap', 'data-part': 'eye-note' }, root, 'Shift exaggerated');
    /* the glass: far wall, near wall (the scale's side) and the base */
    el('rect', { x: E.FAR + E.WALL, y: E.TOP, width: E.NEAR - E.FAR - E.WALL, height: E.BOT - E.TOP, 'class': 'lb-glass' }, root);
    var yt = E.MY - E.CLIMB, l = E.FAR + E.WALL, r = E.NEAR;
    var curve = 'M' + l + ' ' + yt + ' C' + (l + 8) + ' ' + (E.MY - 3) + ' ' + (l + 50) + ' ' + E.MY + ' ' + E.MX + ' ' + E.MY +
      ' C' + (r - 50) + ' ' + E.MY + ' ' + (r - 8) + ' ' + (E.MY - 3) + ' ' + r + ' ' + yt;
    el('path', { d: curve + ' V' + E.BOT + ' H' + l + ' Z', 'class': 'lb-liquid' }, root);
    el('path', { d: curve, 'class': 'lb-surface', 'data-part': 'meniscus' }, root);
    el('rect', { x: E.FAR, y: E.TOP, width: E.WALL, height: E.BOT - E.TOP, 'class': 'lb-glass-edge' }, root);
    el('rect', { x: E.NEAR, y: E.TOP, width: E.WALL, height: E.BOT - E.TOP, 'class': 'lb-glass-edge', 'data-part': 'near-wall' }, root);
    el('rect', { x: E.FAR - 20, y: E.BOT, width: E.NEAR - E.FAR + E.WALL + 40, height: 14, rx: 4, 'class': 'lb-glass-edge' }, root);
    /* the scale on the near glass: a mark every 20 px, longer every fifth; no numbers */
    for (var k = 0; E.TOP + 20 + k * 20 <= E.BOT - 10; k++) {
      var ym = E.TOP + 20 + k * 20, long = (ym - E.MY) % 100 === 0;
      el('line', { x1: wallX, y1: ym, x2: wallX + (long ? 34 : 18), y2: ym, 'class': 'lb-tick' + (long ? ' lb-tick-long' : ''), 'data-part': 'eye-mark' }, root);
    }
    el('circle', { cx: E.MX, cy: E.MY, r: 6, 'class': 'lb-pupil', 'data-part': 'meniscus-bottom' }, root);
    /* the eyes, their lines of sight and the marks they see */
    E.EYES.forEach(function (e) {
      var g = el('g', { 'class': 'lb-eye', 'data-part': 'eye-' + e.key }, root);
      var cy = M.sightCross(E.EX, e.y, E.MX, E.MY, wallX);
      el('line', { x1: E.EX, y1: e.y, x2: E.MX, y2: E.MY, 'class': 'lb-guide lb-sight', 'data-part': 'sight-' + e.key }, g);
      el('path', { d: 'M760 ' + e.y + ' Q800 ' + (e.y - 28) + ' 846 ' + e.y + ' Q800 ' + (e.y + 28) + ' 760 ' + e.y + ' Z', 'class': 'lb-eyeball' }, g);
      el('circle', { cx: E.EX, cy: e.y, r: 9, 'class': 'lb-pupil' }, g);
      el('circle', { cx: wallX, cy: r2(cy), r: 8, 'class': 'lb-sight-dot', 'data-part': 'cross-' + e.key }, g);
      el('text', { x: 885, y: e.ly, 'text-anchor': 'end', 'class': 'lb-cap', 'data-part': 'eye-label' }, g, e.label);
    });
    return root;
  }

  function drawInstrument(parent, id, value, opts) {
    var M = global.BenchModel, kind = M.inst(id).kind;
    opts = opts || {};
    if (kind === 'cylinder') return drawCylinder(parent, id, value, opts);
    if (kind === 'ruler') return drawRuler(parent, id, value, opts);
    if (kind === 'balance') return drawBalance(parent, id, value, opts);
    if (kind === 'spring') return drawSpring(parent, id, value, opts);
    if (kind === 'stopwatch') return drawStopwatch(parent, id, value, opts);
    if (kind === 'beaker') return drawBeaker(parent, id, value, opts);
    if (kind === 'displacement') return drawDisplacement(parent, id, value, opts);
    if (kind === 'ph') return drawPh(parent, id, value, opts);
    return drawThermometer(parent, id, value, opts);
  }

  global.BenchDraw = { drawInstrument: drawInstrument, drawEyeDemo: drawEyeDemo, riderX: riderX, CYL: CYL, RUL: RUL, BAL: BAL, THM: THM, EYE: EYE, SPR: SPR, SW: SW, BKR: BKR, DSP: DSP, PHD: PHD };
})(typeof window !== 'undefined' ? window : globalThis);
