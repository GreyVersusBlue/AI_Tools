/* nt-estimate.js — 024 Number Talks Board: the estimation picture
   (improvement list M10, cut A). `NtEstimate` is the only global. Pure: the
   same { count, seed } gives the same picture, and nothing here calls
   Math.random.

   generate({ count, seed }) → { count, dots: [{ x, y }], r } in a 100 x 100
   box. The box is cut into a grid with about 1.4 cells per dot, `count`
   different cells are chosen, and each dot sits within 0.2 of a cell of its
   cell's centre. So two centres are at least 0.6 of a cell apart, while the
   radius is 0.27 of a cell (the smaller side): no two dots touch, and every
   dot is wholly inside the box. NTDotImages (dot-images.js) is the other
   picture maker and is for 1 to 20 only. */
(function (root) {
  'use strict';

  var MIN = 20, MAX = 250;
  var SIZES = { small: [20, 50], medium: [51, 120], large: [121, 250] };

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Anything that is not a number becomes the smallest count. */
  function clampCount(n) {
    var v = Math.round(Number(n));
    if (!isFinite(v)) return MIN;
    return Math.max(MIN, Math.min(MAX, v));
  }

  /* A count in a size's range, from a number in [0, 1). */
  function countFor(size, unit) {
    var range = SIZES[size] || SIZES.medium;
    return range[0] + Math.floor(unit * (range[1] - range[0] + 1));
  }

  function generate(opts) {
    var count = clampCount(opts && opts.count);
    var random = mulberry32(opts && opts.seed);
    var cols = Math.ceil(Math.sqrt(1.4 * count));
    var rows = Math.ceil(1.4 * count / cols);
    var cw = 100 / cols, ch = 100 / rows;
    var cells = [];
    for (var i = 0; i < cols * rows; i++) cells.push(i);
    var dots = [];
    for (var k = 0; k < count; k++) {
      var j = k + Math.floor(random() * (cells.length - k));
      var cell = cells[j]; cells[j] = cells[k]; cells[k] = cell;
      dots.push({
        x: (cell % cols + 0.5 + (random() * 0.4 - 0.2)) * cw,
        y: (Math.floor(cell / cols) + 0.5 + (random() * 0.4 - 0.2)) * ch
      });
    }
    return { count: count, dots: dots, r: 0.27 * Math.min(cw, ch) };
  }

  root.NtEstimate = { MIN: MIN, MAX: MAX, SIZES: SIZES, clampCount: clampCount, countFor: countFor, generate: generate };
})(typeof window !== 'undefined' ? window : globalThis);
