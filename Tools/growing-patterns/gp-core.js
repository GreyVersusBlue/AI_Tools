/* gp-core.js — the mathematics of 160 Growing Patterns & Sequences (wishlist WM05, AI-463).
   `window.GrowCore` (globalThis in Node). Pure: no DOM, no storage, no clock. The patterns are gp-patterns.js (GrowPatterns).
   Held by Tools/growing-patterns/test/gp-core.test.mjs (npm run test:gp-core).

   term(p, n)            the number of tiles in figure n (n = 1, 2, 3 ...; figures are numbered from 1)
   termBig(p, n)         the same as a BigInt, exact however large
   explicitTokens(p)     the rule as pieces for the page: [{ t: '3 · 2' }, { sup: 'n − 1' }] (a real superscript on screen and paper)
   explicitText(p)       the same as plain text: '3n + 1', 'n + 4', '5n', '3 · 2^(n − 1)', 'n^2'. NEVER '1n + 4' or '5n + 0'
   recursiveText(p)      'Start at 4. Next = previous + 3.' / 'Start at 3. Next = 2 × previous.' / for a quadratic pattern the amount added
                         changes each time and the text says so; it never says "add the same"
   whichFigure(p, count) the figure that has exactly `count` tiles, or null when no figure does (exact: BigInt, no floating-point logs)
   whichInfo(p, text)    the full answer to "which figure has ... tiles?" for what a teacher typed: { ok, n, between, count } or { ok: false, message }
   whichWords(p, text)   that answer as a sentence a class can read
   table(p, from, to)    rows { n, count, change } with change null for figure 1 and { kind: 'add' | 'times', text: '+3' | '×2', value }
   cells(p, n)           the tiles of figure n, moved to start at 0,0: [{ x, y, r }], r 'k' (stays the same / was there before) or 'g'
   bounds(cells)         { w, h } of a list of tiles
   niceScale(max)        whole-number axis: { max, step, ticks }
   makeSheet({ seed, count })   a seeded worksheet and its key */
(function (root) {
  'use strict';
  var MINUS = '−', DOT = '·', TIMES = '×', DIV = '÷';
  var MAX_DIGITS = 30;

  function grp(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function tilesWord(c) { return (String(c) === '1' ? '1 tile' : grp(c) + ' tiles'); }

  /* ── terms ── */
  function term(p, n) {
    if (p.kind === 'arithmetic') return p.first + p.diff * (n - 1);
    if (p.kind === 'geometric') return p.first * Math.pow(p.ratio, n - 1);
    return (p.quad[0] * n * n + p.quad[1] * n + p.quad[2]) / 2;
  }
  function termBig(p, n) {
    var N = BigInt(n);
    if (p.kind === 'arithmetic') return BigInt(p.first) + BigInt(p.diff) * (N - 1n);
    if (p.kind === 'geometric') return BigInt(p.first) * (BigInt(p.ratio) ** (N - 1n));
    return (BigInt(p.quad[0]) * N * N + BigInt(p.quad[1]) * N + BigInt(p.quad[2])) / 2n;
  }

  /* ── the rule, in the form a US middle or algebra 1 class writes it ── */
  function linearText(a, b) {
    var s = a === 1 ? 'n' : a + 'n';
    if (b > 0) s += ' + ' + b; else if (b < 0) s += ' ' + MINUS + ' ' + (-b);
    return s;
  }
  function quadStep(p) { return { a: p.quad[0], d: (p.quad[0] + p.quad[1]) / 2 }; }   /* the amount added going from figure n to n + 1 is a n + d */
  function expTokens(s) {
    var out = [], re = /\^(\([^)]*\)|\d+|n)/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ t: s.slice(last, m.index) });
      out.push({ sup: m[1].charAt(0) === '(' ? m[1].slice(1, -1) : m[1] });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ t: s.slice(last) });
    return out;
  }
  function explicitTokens(p) {
    if (p.kind === 'arithmetic') return [{ t: linearText(p.diff, p.first - p.diff) }];
    if (p.kind === 'geometric') {
      if (p.first === 1) return [{ t: String(p.ratio) }, { sup: 'n ' + MINUS + ' 1' }];
      if (p.first === p.ratio) return [{ t: String(p.ratio) }, { sup: 'n' }];
      return [{ t: p.first + ' ' + DOT + ' ' + p.ratio }, { sup: 'n ' + MINUS + ' 1' }];
    }
    return expTokens(p.explicit);
  }
  function explicitText(p) {
    return explicitTokens(p).map(function (k) {
      if (k.t !== undefined) return k.t;
      return /^[n\d]$/.test(k.sup) ? '^' + k.sup : '^(' + k.sup + ')';
    }).join('');
  }
  function recursiveText(p) {
    if (p.kind === 'arithmetic') return 'Start at ' + p.first + '. Next = previous + ' + p.diff + '.';
    if (p.kind === 'geometric') return 'Start at ' + p.first + '. Next = ' + p.ratio + ' ' + TIMES + ' previous.';
    var q = quadStep(p);
    return 'Start at ' + p.first + '. From figure n to n + 1, add ' + linearText(q.a, q.d) + '.';
  }
  /* the rule as words a screen reader says */
  function speak(text) {
    return String(text).replace(/\^\(([^)]*)\)/g, ' to the power of ($1)').replace(/\^2\b/g, ' squared').replace(/\^(\w)/g, ' to the power of $1').replace(/(\w)\(/g, '$1 times (')
      .replace(new RegExp(DOT, 'g'), 'times').replace(new RegExp(TIMES, 'g'), 'times').replace(new RegExp(DIV, 'g'), 'divided by')
      .replace(new RegExp(MINUS, 'g'), 'minus').replace(/\+/g, 'plus').replace(/\s+/g, ' ').trim();
  }
  /* the kind in words: short for the stage, long for a screen reader and the teacher */
  function kindShort(p) { return p.kind === 'arithmetic' ? 'Arithmetic: add the same each time' : p.kind === 'geometric' ? 'Geometric: multiply by the same each time' : 'Neither arithmetic nor geometric'; }
  function kindWords(p) {
    return p.kind === 'arithmetic' ? 'An arithmetic pattern: the same number is added each time.'
      : p.kind === 'geometric' ? 'A geometric pattern: the count is multiplied by the same number each time.'
        : 'Neither arithmetic nor geometric: the amount added is not the same each time, and the count is not multiplied by the same number.';
  }

  /* ── which figure has this many tiles? ── */
  function parseCount(raw) {
    var s = String(raw === undefined || raw === null ? '' : raw).replace(/^\s+|\s+$/g, '');
    if (s === '') return { ok: false, message: 'Type a number of tiles first.' };
    if (/^\d{1,3}(,\d{3})+$/.test(s) || /^\d{1,3}( \d{3})+$/.test(s)) s = s.replace(/[, ]/g, '');
    if (/^[-−–]/.test(s)) return { ok: false, message: 'A figure cannot have a negative number of tiles. Type a whole number of 1 or more.' };
    if (/^\d+(,\d+)+$/.test(s)) return { ok: false, message: 'Commas must group the digits in threes, like 1,000,000. Type the number without commas, or with them in the right places.' };
    if (/^\d*[.]\d*$/.test(s) && /\d/.test(s)) return { ok: false, message: 'Tiles come whole, so a figure cannot have a part of a tile. Type a whole number.' };
    if (!/^\d+$/.test(s)) return { ok: false, message: 'Type a whole number of tiles, such as 100.' };
    if (s.length > MAX_DIGITS) return { ok: false, message: 'That number is too big for this page. Try one with ' + MAX_DIGITS + ' digits or fewer.' };
    var v = BigInt(s);
    if (v === 0n) return { ok: false, message: 'No figure has 0 tiles. Type a whole number of 1 or more.' };
    return { ok: true, value: v };
  }
  function small(b) { return b <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(b) : b; }
  /* the answer for a count (BigInt): { n, between } with n a BigInt or null, and between [a, b] (a may be 0) when no figure has it */
  function search(p, c) {
    var n, t;
    if (p.kind === 'arithmetic') {
      var first = BigInt(p.first), d = BigInt(p.diff);
      if (c < first) return { n: null, between: [0n, 1n] };
      var q = (c - first) / d, r = (c - first) % d;
      if (r === 0n) return { n: q + 1n, between: null };
      return { n: null, between: [q + 1n, q + 2n] };
    }
    if (p.kind === 'geometric') {
      n = 1n; t = BigInt(p.first);
      if (c < t) return { n: null, between: [0n, 1n] };
      var ratio = BigInt(p.ratio);
      while (t < c) { t *= ratio; n += 1n; }
      if (t === c) return { n: n, between: null };
      return { n: null, between: [n - 1n, n] };
    }
    if (c < termBig(p, 1)) return { n: null, between: [0n, 1n] };
    var lo = 1n, hi = 1n;
    while (termBig(p, hi) < c) hi *= 2n;
    while (lo < hi) { var mid = (lo + hi) / 2n; if (termBig(p, mid) < c) lo = mid + 1n; else hi = mid; }
    if (termBig(p, lo) === c) return { n: lo, between: null };
    return { n: null, between: [lo - 1n, lo] };
  }
  function whichInfo(p, raw) {
    var pc = typeof raw === 'bigint' ? { ok: raw > 0n, value: raw, message: 'A figure has at least 1 tile.' } : parseCount(raw);
    if (!pc.ok) return { ok: false, message: pc.message };
    var s = search(p, pc.value);
    return { ok: true, count: pc.value, n: s.n === null ? null : small(s.n), between: s.between, nBig: s.n };
  }
  function whichFigure(p, count) {
    var info = whichInfo(p, typeof count === 'number' ? (Number.isInteger(count) && count > 0 ? String(count) : '') : count);
    return info.ok ? info.n : null;
  }
  function whichWords(p, raw) {
    var info = whichInfo(p, raw);
    if (!info.ok) return info.message;
    var c = grp(info.count);
    if (info.n !== null) return 'Figure ' + grp(info.n) + ' has ' + tilesWord(info.count) + '.';
    var a = info.between[0], b = info.between[1];
    if (a === 0n) return 'No figure has ' + tilesWord(info.count) + ': figure 1 already has ' + tilesWord(termBig(p, 1)) + '.';
    return 'No figure has ' + tilesWord(info.count) + '. Figure ' + grp(a) + ' has ' + tilesWord(termBig(p, a)) + ' and figure ' + grp(b) + ' has ' + tilesWord(termBig(p, b)) + ', so ' + c + ' falls between them.';
  }

  /* ── the table ── */
  function table(p, from, to) {
    var rows = [];
    for (var n = from; n <= to; n++) {
      var c = term(p, n), prev = n > 1 ? term(p, n - 1) : null, change = null;
      if (prev !== null) {
        if (p.kind === 'geometric') change = { kind: 'times', text: TIMES + p.ratio, value: p.ratio };
        else change = { kind: 'add', text: '+' + (c - prev), value: c - prev };
      }
      rows.push({ n: n, count: c, change: change });
    }
    return rows;
  }

  /* ── the picture ── */
  function cells(p, n) {
    var raw = p.draw(n), minX = Infinity, minY = Infinity;
    raw.forEach(function (c) { if (c.x < minX) minX = c.x; if (c.y < minY) minY = c.y; });
    return raw.map(function (c) { return { x: c.x - minX, y: c.y - minY, r: c.r }; }).sort(function (a, b) { return a.y - b.y || a.x - b.x; });
  }
  function bounds(list) {
    var w = 0, h = 0;
    list.forEach(function (c) { if (c.x + 1 > w) w = c.x + 1; if (c.y + 1 > h) h = c.y + 1; });
    return { w: w, h: h };
  }

  /* ── a whole-number axis from 0 to at least `max`, with at most 6 steps ── */
  function niceScale(max) {
    var m = Math.max(1, Math.ceil(max)), mag = 1, steps = [1, 2, 5], step = 1, found = false;
    while (!found) {
      for (var i = 0; i < steps.length; i++) {
        if (Math.ceil(m / (steps[i] * mag)) <= 6) { step = steps[i] * mag; found = true; break; }
      }
      if (!found) mag *= 10;
    }
    var top = Math.ceil(m / step) * step, ticks = [];
    for (var v = 0; v <= top; v += step) ticks.push(v);
    return { max: top, step: step, ticks: ticks };
  }

  /* what the solid and the outlined tiles are, true for each pattern (see `dark` in gp-patterns.js) */
  function legendOf(p) {
    return p.dark === 'constant' ? { k: 'the part that stays the same', g: 'the part that grows' } : { k: 'the figure before', g: 'new tiles' };
  }
  function legendSentence(p) {   /* a pattern with no solid tiles at all (Tall columns) is not told about them */
    var l = legendOf(p), solid = cells(p, 3).some(function (c) { return c.r === 'k'; });
    return (solid ? 'Solid tiles: ' + l.k + '. ' : '') + 'Outlined tiles: ' + l.g + '.';
  }

  /* ── the printed worksheet: figures 1 to 3 in 1.25 inch boxes (130 units, 104 to the inch), figure 4 in a box 3.2 inches wide ── */
  var PRINT_B = 130, PRINT_FIG4_W = 325, PRINT_FIG4_H = 122, PRINT_MAX_HAND = 40;
  function printCell(p, figs) {
    var s = 26;
    figs.forEach(function (n) { var b = bounds(cells(p, n)); s = Math.min(s, (PRINT_B - 12) / b.w, (PRINT_B - 12) / b.h); });
    return Math.floor(s * 2) / 2;
  }
  /* the one tile size of a problem on the sheet: figures 1 to 3 fit their boxes AND figure 4 fits the wide box the student draws it in */
  function sheetCell(p) {
    var s = printCell(p, [1, 2, 3]), b = bounds(cells(p, 4));
    return Math.floor(Math.min(s, PRINT_FIG4_W / b.w, PRINT_FIG4_H / b.h) * 2) / 2;
  }
  /* a pattern goes on a sheet only when a student can draw figure 4 by hand: at most 40 tiles, and tiles of at least 14 units (about 0.13 inch) */
  var PRINT_MIN_CELL = 14;
  function printable(p) { return term(p, 4) <= PRINT_MAX_HAND && sheetCell(p) >= PRINT_MIN_CELL; }

  /* ── the worksheet ── */
  function rngOf(seed) {
    var a = (seed >>> 0) || 1;
    return function () {   /* mulberry32 */
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeSheet(opts) {
    var P = root.GrowPatterns.PATTERNS;
    var seed = Math.max(1, Math.min(9999, Math.round(opts && opts.seed) || 1));
    var count = Math.max(2, Math.min(8, Math.round(opts && opts.count) || 4));
    var rng = rngOf(seed * 7919 + 17), pool = [], problems = [];
    /* one pattern at most once a sheet; kinds taken in turn so every sheet mixes them */
    var kindOrder = ['arithmetic', 'geometric', 'arithmetic', 'quadratic', 'arithmetic', 'geometric', 'arithmetic', 'quadratic'];
    var bag = {};
    ['arithmetic', 'geometric', 'quadratic'].forEach(function (k) {
      var list = P.filter(function (p) { return p.kind === k && printable(p); });
      for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), x = list[i]; list[i] = list[j]; list[j] = x; }
      bag[k] = list;
    });
    for (var n = 0; n < count; n++) pool.push(bag[kindOrder[n]].shift());
    /* WHICH problems have a "no figure does" answer comes from the seed alone, whatever the position or the kind: half of them (the
       odd one out chosen by the seed), in an order the seed shuffles */
    var flags = [], nNone = Math.floor(count / 2) + (count % 2 ? Math.floor(rng() * 2) : 0);
    for (n = 0; n < count; n++) flags.push(n < nNone);
    for (n = count - 1; n > 0; n--) { var jj = Math.floor(rng() * (n + 1)), tt = flags[n]; flags[n] = flags[jj]; flags[jj] = tt; }
    pool.forEach(function (p, i) {
      var lo = p.kind === 'geometric' ? 5 : p.kind === 'quadratic' ? 6 : 8, hi = p.kind === 'geometric' ? 8 : p.kind === 'quadratic' ? 12 : 30;
      var target = lo + Math.floor(rng() * (hi - lo + 1)), tc = term(p, target), none = flags[i];
      if (none) {
        var gap = term(p, target + 1) - tc - 1;   /* the counts strictly between figure target and the next */
        if (gap >= 1) tc = tc + 1 + Math.floor(rng() * gap);
        else if (term(p, 1) > 1) tc = 1 + Math.floor(rng() * (term(p, 1) - 1));   /* a pattern that goes up by 1 has no gaps: ask for fewer tiles than figure 1 has */
        else none = false;
      }
      var info = whichInfo(p, String(tc));
      var rows = table(p, 1, 6);
      problems.push({
        n: i + 1, pattern: p, ask: tc, answerFigure: info.n, between: info.between,
        fig4: term(p, 4), fig5: term(p, 5), fig6: term(p, 6), table: rows,
        answerWords: whichWords(p, String(tc)), rule: explicitText(p), tokens: explicitTokens(p), recursive: recursiveText(p)
      });
    });
    return { seed: seed, count: count, problems: problems };
  }

  root.GrowCore = {
    MINUS: MINUS, DOT: DOT, TIMES: TIMES, MAX_DIGITS: MAX_DIGITS,
    term: term, termBig: termBig, explicitTokens: explicitTokens, explicitText: explicitText, recursiveText: recursiveText, speak: speak, kindWords: kindWords, kindShort: kindShort,
    linearText: linearText, quadStep: quadStep, whichFigure: whichFigure, whichInfo: whichInfo, whichWords: whichWords, parseCount: parseCount,
    table: table, cells: cells, bounds: bounds, niceScale: niceScale, makeSheet: makeSheet, legendOf: legendOf, legendSentence: legendSentence, printCell: printCell, sheetCell: sheetCell, PRINT_MIN_CELL: PRINT_MIN_CELL, printable: printable, PRINT_B: PRINT_B, PRINT_FIG4_W: PRINT_FIG4_W, PRINT_FIG4_H: PRINT_FIG4_H, PRINT_MAX_HAND: PRINT_MAX_HAND, grp: grp, tilesWord: tilesWord
  };
})(typeof window !== 'undefined' ? window : globalThis);
