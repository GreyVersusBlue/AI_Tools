/* gp-patterns.js — the 24 built-in patterns of 160 Growing Patterns & Sequences (wishlist WM05, AI-463).
   `window.GrowPatterns` (globalThis in Node). Pure data and drawing rules: no DOM, no storage. The mathematics (terms, texts, which
   figure) is gp-core.js (GrowCore); this file only says WHAT EACH FIGURE LOOKS LIKE. Held by Tools/growing-patterns/test/gp-core.test.mjs.

   A pattern is { id, name, kind, first, diff | ratio | quad, explicit?, draw(n) }.
     kind 'arithmetic': the count goes up by the same number each figure: term(n) = first + diff * (n - 1).
     kind 'geometric':  the count is multiplied by the same number:       term(n) = first * ratio^(n - 1).
     kind 'quadratic':  neither: term(n) = (A n^2 + B n + C) / 2, quad = [A, B, C]; the amount added grows by A each figure.
     dark: what the SOLID tiles are, and so what the page's key says: 'constant' (arithmetic: the same number of solid tiles in every figure) or
           'previous' (geometric and quadratic: figure n's solid tiles are exactly figure n - 1). The suite holds the field true.
     explicit (quadratic only): the way a class writes the rule, '^' marking an exponent ('n^2', 'n(n + 1) / 2').
   IDS ARE APPEND-ONLY: a saved or shared link names a pattern by its id.

   draw(n) gives the tiles of FIGURE n (n = 1, 2, 3 ...) as a list of { x, y, r } on a grid of unit cells, x to the right and y
   down, in ANY origin (GrowCore.cells moves it to 0,0). r says what the tile is for, and the page draws the two roles differently
   (a solid dark tile and an outlined light tile, so colour is never the only cue):
     'k'  arithmetic: the CONSTANT part, the tiles that are the same in every figure.
          geometric and quadratic: the tiles that were already in the figure before.
     'g'  arithmetic: the GROWING part (it gains the same number of tiles each figure).
          geometric and quadratic: the tiles that are new in this figure (every tile of figure 1).
   Every tile of every figure touches another along a whole side (the figure is one piece), no two tiles share a cell, and the number
   of tiles is exactly the pattern's term: the suite checks all of it for figures 1 to 8. Names say what the figure looks like and
   never what the rule is. */
(function (root) {
  'use strict';

  function t(x, y, r) { return { x: x, y: y, r: r }; }

  /* a w by h block of tiles from (x0, y0): the tiles of the figure before are 'k', the rest 'g'. A pattern that doubles or triples
     alternates which side it grows, anchored at the top left, so each figure contains the one before it. */
  function block(w, h, prevW, prevH) {
    var out = [];
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) out.push(t(x, y, prevW && x < prevW && y < prevH ? 'k' : 'g'));
    }
    return out;
  }
  /* dims(n): the width and height of figure n, from the starting block, a list of growth steps cycled: 'w' or 'h' and a factor */
  function grower(w0, h0, steps) {
    function dims(n) {
      var w = w0, h = h0;
      for (var i = 2; i <= n; i++) {
        var s = steps[(i - 2) % steps.length];
        if (s.axis === 'w') w *= s.f; else if (s.axis === 'h') h *= s.f; else { w *= s.f; h *= s.f; }
      }
      return { w: w, h: h };
    }
    return function (n) {
      var d = dims(n), pd = n > 1 ? dims(n - 1) : null;
      return block(d.w, d.h, pd && pd.w, pd && pd.h);
    };
  }
  /* columns whose heights are heights(i), i = 1..n, each w tiles wide, standing on one baseline; the last column is the new part */
  function columns(n, w, heightOf) {
    var out = [];
    for (var i = 1; i <= n; i++) {
      var hgt = heightOf(i);
      for (var cx = 0; cx < w; cx++) {
        for (var y = 0; y < hgt; y++) out.push(t((i - 1) * w + cx, -y, i === n ? 'g' : 'k'));
      }
    }
    return out;
  }
  /* an a by b rectangle, anchored at the bottom left; tiles of the figure before ((n-1) by prevB) are 'k' */
  function rect(w, h, pw, ph) {
    var out = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) out.push(t(x, -y, pw && x < pw && y < ph ? 'k' : 'g'));
    return out;
  }

  var PATTERNS = [
    /* ───── arithmetic (12) ───── */
    { id: 'cap-columns', name: 'Columns with a cap', kind: 'arithmetic', dark: 'constant', first: 4, diff: 3, draw: function (n) {
      var o = [t(0, -1, 'k')];
      for (var i = 0; i < n; i++) for (var y = 0; y < 3; y++) o.push(t(i, y, 'g'));
      return o;
    } },
    { id: 'l-shapes', name: 'L-shapes', kind: 'arithmetic', dark: 'constant', first: 3, diff: 2, draw: function (n) {
      var o = [t(0, 0, 'k')];
      for (var i = 1; i <= n; i++) { o.push(t(0, -i, 'g')); o.push(t(i, 0, 'g')); }
      return o;
    } },
    { id: 'plus-signs', name: 'Plus signs', kind: 'arithmetic', dark: 'constant', first: 5, diff: 4, draw: function (n) {
      var o = [t(0, 0, 'k')];
      for (var i = 1; i <= n; i++) { o.push(t(i, 0, 'g')); o.push(t(-i, 0, 'g')); o.push(t(0, i, 'g')); o.push(t(0, -i, 'g')); }
      return o;
    } },
    { id: 'square-frames', name: 'Square frames', kind: 'arithmetic', dark: 'constant', first: 8, diff: 4, draw: function (n) {
      var s = n + 1, o = [], e;
      [[0, 0], [s, 0], [0, s], [s, s]].forEach(function (c) { o.push(t(c[0], c[1], 'k')); });
      for (e = 1; e <= n; e++) { o.push(t(e, 0, 'g')); o.push(t(e, s, 'g')); o.push(t(0, e, 'g')); o.push(t(s, e, 'g')); }
      return o;
    } },
    { id: 'row-with-block', name: 'A row and a block', kind: 'arithmetic', dark: 'constant', first: 5, diff: 1, draw: function (n) {
      var o = [t(0, 0, 'k'), t(1, 0, 'k'), t(0, 1, 'k'), t(1, 1, 'k')];
      for (var i = 0; i < n; i++) o.push(t(2 + i, 0, 'g'));
      return o;
    } },
    { id: 'rows-of-five', name: 'Tall columns', kind: 'arithmetic', dark: 'constant', first: 5, diff: 5, draw: function (n) {
      var o = [];
      for (var i = 0; i < n; i++) for (var y = 0; y < 5; y++) o.push(t(i, y, 'g'));
      return o;
    } },
    { id: 'tables-and-seats', name: 'Tables and seats', kind: 'arithmetic', dark: 'constant', first: 5, diff: 3, draw: function (n) {
      var o = [t(-1, 0, 'k'), t(n, 0, 'k')];
      for (var i = 0; i < n; i++) { o.push(t(i, -1, 'g')); o.push(t(i, 0, 'g')); o.push(t(i, 1, 'g')); }
      return o;
    } },
    { id: 'zigzag-path', name: 'Zigzag path', kind: 'arithmetic', dark: 'constant', first: 1, diff: 2, draw: function (n) {
      var o = [t(0, 0, 'k')];
      for (var i = 0; i < n - 1; i++) { o.push(t(i + 1, i, 'g')); o.push(t(i + 1, i + 1, 'g')); }
      return o;
    } },
    { id: 'goalposts', name: 'Goalposts', kind: 'arithmetic', dark: 'constant', first: 5, diff: 2, draw: function (n) {
      var o = [t(1, 0, 'k'), t(2, 0, 'k'), t(3, 0, 'k')];
      for (var i = 0; i < n; i++) { o.push(t(0, i, 'g')); o.push(t(4, i, 'g')); }
      return o;
    } },
    { id: 'sideways-t', name: 'Sideways T-shapes', kind: 'arithmetic', dark: 'constant', first: 4, diff: 1, draw: function (n) {
      var o = [t(n, 0, 'k'), t(n, 1, 'k'), t(n, 2, 'k')];
      for (var i = 0; i < n; i++) o.push(t(i, 1, 'g'));
      return o;
    } },
    { id: 'towers', name: 'Towers on a base', kind: 'arithmetic', dark: 'constant', first: 7, diff: 3, draw: function (n) {
      var o = [t(0, 0, 'k'), t(1, 0, 'k'), t(2, 0, 'k'), t(3, 0, 'k')];
      for (var y = 1; y <= n; y++) for (var x = 0; x < 3; x++) o.push(t(x, -y, 'g'));
      return o;
    } },
    { id: 'blocks-on-legs', name: 'Blocks on legs', kind: 'arithmetic', dark: 'constant', first: 6, diff: 4, draw: function (n) {
      var o = [t(0, n, 'k'), t(3, n, 'k')];
      for (var y = 0; y < n; y++) for (var x = 0; x < 4; x++) o.push(t(x, y, 'g'));
      return o;
    } },

    /* ───── geometric (6): each figure is the one before it and one or more copies ───── */
    { id: 'blocks-two', name: 'Growing blocks (start: a pair)', kind: 'geometric', dark: 'previous', first: 2, ratio: 2,
      draw: grower(2, 1, [{ axis: 'h', f: 2 }, { axis: 'w', f: 2 }]) },
    { id: 'blocks-three-rows', name: 'Growing blocks (start: a row of three)', kind: 'geometric', dark: 'previous', first: 3, ratio: 2,
      draw: grower(3, 1, [{ axis: 'h', f: 2 }, { axis: 'w', f: 2 }]) },
    { id: 'blocks-one', name: 'Growing blocks (start: one tile)', kind: 'geometric', dark: 'previous', first: 1, ratio: 2,
      draw: grower(1, 1, [{ axis: 'h', f: 2 }, { axis: 'w', f: 2 }]) },
    { id: 'blocks-triple', name: 'Block bands (start: one tile)', kind: 'geometric', dark: 'previous', first: 1, ratio: 3,
      draw: grower(1, 1, [{ axis: 'w', f: 3 }, { axis: 'h', f: 3 }]) },
    { id: 'blocks-triple-two', name: 'Block bands (start: a pair)', kind: 'geometric', dark: 'previous', first: 2, ratio: 3,
      draw: grower(2, 1, [{ axis: 'h', f: 3 }, { axis: 'w', f: 3 }]) },
    { id: 'squares-of-four', name: 'Squares that grow', kind: 'geometric', dark: 'previous', first: 1, ratio: 4,
      draw: grower(1, 1, [{ axis: 'both', f: 2 }]) },

    /* ───── quadratic (6): neither arithmetic nor geometric ───── */
    { id: 'staircase', name: 'Staircase', kind: 'quadratic', dark: 'previous', first: 1, quad: [1, 1, 0], explicit: 'n(n + 1) ÷ 2', draw: function (n) {
      return columns(n, 1, function (i) { return i; });
    } },
    { id: 'squares', name: 'Growing squares', kind: 'quadratic', dark: 'previous', first: 1, quad: [2, 0, 0], explicit: 'n^2', draw: function (n) {
      return rect(n, n, n - 1, n - 1);
    } },
    { id: 'rectangles', name: 'Tall rectangles', kind: 'quadratic', dark: 'previous', first: 2, quad: [2, 2, 0], explicit: 'n(n + 1)', draw: function (n) {
      return rect(n, n + 1, n - 1, n);
    } },
    { id: 'wide-staircase', name: 'Wide staircase', kind: 'quadratic', dark: 'previous', first: 3, quad: [3, 3, 0], explicit: '3n(n + 1) ÷ 2', draw: function (n) {
      return columns(n, 3, function (i) { return i; });
    } },
    { id: 'rectangles-two', name: 'Taller rectangles', kind: 'quadratic', dark: 'previous', first: 3, quad: [2, 4, 0], explicit: 'n(n + 2)', draw: function (n) {
      return rect(n, n + 2, n - 1, n + 1);
    } },
    { id: 'double-squares', name: 'Wide rectangles', kind: 'quadratic', dark: 'previous', first: 2, quad: [4, 0, 0], explicit: '2n^2', draw: function (n) {
      return rect(2 * n, n, 2 * (n - 1), n - 1);
    } }
  ];

  var KINDS = [
    { id: 'arithmetic', label: 'Arithmetic: the same number is added each time' },
    { id: 'geometric', label: 'Geometric: the count is multiplied by the same number each time' },
    { id: 'quadratic', label: 'Neither: quadratic patterns' }
  ];

  root.GrowPatterns = {
    PATTERNS: PATTERNS,
    KINDS: KINDS,
    ids: function () { return PATTERNS.map(function (p) { return p.id; }); },
    byId: function (id) { for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i].id === id) return PATTERNS[i]; return null; },
    ofKind: function (kind) { return PATTERNS.filter(function (p) { return p.kind === kind; }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
