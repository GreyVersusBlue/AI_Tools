/* fdp-sheets.js — 061's two other sheets and its pictures (improvement M14, AI-185).
   Publishes window.FdpSheets (globalThis in Node; the pure suite reads it from a vm).

   061's Convert sheet is the page's own makeRow(), and nothing here touches it.
   This file is the rest:

     Compare and order   makeOrderSet(rng, opts) -> five distinct values, each shown as a
                         fraction, a decimal or a percent, with the sorted key and the
                         number line they go on. lineSvg(set, key) draws that line.
     Percent of / change makeOfRow(rng), makeWholeRow(rng), makeChangeRow(rng) and the
                         exact constructors ofRow(p, n), wholeRow(a, p), changeRow(from, to).
                         makePercentRows(rng, count) is a sheet of them.
     Pictures            barSvg(num, den) and gridSvg(num, den) for a Convert row, with the
                         count each shades (barCount, gridCount).

   Every value is a whole-number ratio and every comparison is a cross-multiplication;
   no float decides an order, an answer or a count. The rows come from the rng the page
   passes in (Rng.make(seed)), never an unseeded draw, so a seed reprints the sheet.

   Every string this file returns is digits, signs, "/", ".", "%" and the fixed words in
   it, so the page may put it in innerHTML: no text a teacher typed reaches here. Pure:
   no DOM, no storage. */
(function (root) {
  'use strict';

  var Rng = root.Rng;
  function int(rng, a, b) { return Rng.int(rng, a, b); }
  function pick(rng, arr) { return Rng.pick(rng, arr); }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  /* ---------- values ---------------------------------------------------- */

  /* Denominators whose decimal and percent end: 1/8 = 0.125 = 12.5%. */
  var EXACT_DENOMS = [2, 4, 5, 8, 10, 20, 25];
  /* Medium and hard add these, shown only as fractions. */
  var FRACTION_ONLY_DENOMS = [3, 6, 12];

  /* A value: sign, numerator and denominator in lowest terms (den > 0). */
  function value(num, den) {
    var g = gcd(num, den) || 1;
    return { num: num / g, den: den / g };
  }
  /* a < b, exactly. */
  function less(a, b) { return a.num * b.den < b.num * a.den; }
  function same(a, b) { return a.num * b.den === b.num * a.den; }

  /* Whether the decimal of num/den ends (its reduced denominator has only 2s and 5s). */
  function terminates(v) {
    var d = v.den;
    while (d % 2 === 0) d /= 2;
    while (d % 5 === 0) d /= 5;
    return d === 1;
  }

  /* The exact decimal of a terminating value, scaled by 1 or 100, as text. */
  function exactText(v, scale) {
    var neg = v.num < 0, n = Math.abs(v.num) * scale, d = v.den;
    var whole = Math.floor(n / d), r = n % d, digits = '';
    while (r !== 0 && digits.length < 12) { r *= 10; digits += Math.floor(r / d); r %= d; }
    return (neg ? '-' : '') + whole + (digits ? '.' + digits : '');
  }
  function fractionText(v, mixed) {
    var neg = v.num < 0, n = Math.abs(v.num), d = v.den;
    if (d === 1) return (neg ? '-' : '') + n;
    if (mixed && n > d) return (neg ? '-' : '') + Math.floor(n / d) + ' ' + (n % d) + '/' + d;
    return (neg ? '-' : '') + n + '/' + d;
  }
  /* A value in one form: 'fraction', 'decimal' or 'percent'. */
  function show(v, form, mixed) {
    if (form === 'decimal') return exactText(v, 1);
    if (form === 'percent') return exactText(v, 100) + '%';
    return fractionText(v, mixed);
  }

  /* An item as the order sheet shows it. Exported so the suite can build a set by hand. */
  function item(num, den, form, mixed) {
    var v = value(num, den);
    if (form !== 'fraction' && !terminates(v)) form = 'fraction';
    return { num: v.num, den: v.den, form: form, mixed: !!mixed, text: show(v, form, mixed) };
  }

  /* Items least to greatest, by cross-multiplication. */
  function sortItems(items) {
    return items.slice().sort(function (a, b) { return less(a, b) ? -1 : less(b, a) ? 1 : 0; });
  }

  /* ---------- compare and order ----------------------------------------- */

  var ORDER_SIZE = 5;
  /* No two values closer than this share of the line, so their marks do not collide. */
  var MIN_GAP = 0.04;

  /* The line a set goes on. 'proper' is 0 to 1; any "above 1" range is 0 to 3; negatives
     mirror it to the left of zero. */
  function lineRange(opts) {
    var hi = opts.range && opts.range !== 'proper' ? 3 : 1;
    return { lo: opts.negatives ? -hi : 0, hi: hi };
  }

  /* |a - b| >= MIN_GAP * span, exactly: |a.num*b.den - b.num*a.den| * 100 >= 4 * span * a.den * b.den. */
  function farEnough(a, b, span) {
    var diff = Math.abs(a.num * b.den - b.num * a.den);
    return diff * 100 >= MIN_GAP * 100 * span * a.den * b.den;
  }

  /* opts: { difficulty, range ('proper'|'improper'|'mixed'|'both'), negatives }.
     Returns { items (in the order shown), sorted, line: {lo, hi} }. */
  function makeOrderSet(rng, opts) {
    opts = opts || {};
    var line = lineRange(opts), span = line.hi - line.lo;
    var above = line.hi > 1;
    var pool = EXACT_DENOMS.slice();
    if (opts.difficulty === 'medium' || opts.difficulty === 'hard') pool = pool.concat(FRACTION_ONLY_DENOMS);
    var items = [];
    var sawNegative = false;
    for (var tries = 0; items.length < ORDER_SIZE && tries < 1000; tries++) {
      var den = pick(rng, pool);
      var rem = int(rng, 1, den - 1);
      var whole = above ? int(rng, 1, line.hi - 1) : 0;
      var num = whole * den + rem;
      var last = items.length === ORDER_SIZE - 1;
      var negative = opts.negatives ? (last && !sawNegative ? true : rng() < 0.5) : false;
      if (negative) num = -num;
      var form = pick(rng, ['fraction', 'decimal', 'percent']);
      var mixed = above && (opts.range === 'mixed' || (opts.range === 'both' && rng() < 0.5));
      var it = item(num, den, form, mixed);
      var ok = items.every(function (o) { return !same(o, it) && farEnough(o, it, span); });
      if (!ok) continue;
      items.push(it);
      if (negative) sawNegative = true;
    }
    return { items: items, sorted: sortItems(items), line: line };
  }

  /* opts as makeOrderSet; count sets, each from the one rng in turn. */
  function makeOrderSets(rng, count, opts) {
    var sets = [];
    for (var i = 0; i < count; i++) sets.push(makeOrderSet(rng, opts));
    return sets;
  }

  /* How many sets a sheet of rowCount rows holds: three rows to a set. */
  function setsFor(rowCount) { return Math.max(2, Math.min(8, Math.ceil(rowCount / 3))); }

  /* ---------- the number line ------------------------------------------- */

  var LINE_W = 720, PAD = 30;
  function xOf(v, line) {
    return PAD + (LINE_W - 2 * PAD) * (v.num / v.den - line.lo) / (line.hi - line.lo);
  }
  function fmtX(x) { return Math.round(x * 10) / 10; }

  /* The key's label centres. A label sits over its point unless the label before it on
     the same side (every other one) would touch it; then the two move apart by half the
     overlap each, kept inside the line's box. Widths are estimated generously (bold 14px,
     9px a character) so a wider font still clears. The points themselves never move. */
  var LABEL_CH = 9, LABEL_GAP = 6;
  function labelWidth(text) { return text.length * LABEL_CH; }
  function keyLabelX(sorted, line) {
    var xs = sorted.map(function (it) { return xOf(it, line); });
    [0, 1].forEach(function (side) {
      var ks = [];
      for (var k = side; k < sorted.length; k += 2) ks.push(k);
      for (var pass = 0; pass < 4; pass++) {
        for (var j = 1; j < ks.length; j++) {
          var a = ks[j - 1], b = ks[j];
          var need = (labelWidth(sorted[a].text) + labelWidth(sorted[b].text)) / 2 + LABEL_GAP;
          var over = need - (xs[b] - xs[a]);
          if (over > 0) { xs[a] -= over / 2; xs[b] += over / 2; }
        }
        ks.forEach(function (k) {
          var half = labelWidth(sorted[k].text) / 2;
          xs[k] = Math.max(half, Math.min(LINE_W - half, xs[k]));
        });
      }
    });
    return xs;
  }

  /* The line for a set. key false: blank, ticks every 0.1 and labels at 0, 0.5, 1 (or the
     wholes). key true: each value marked, labelled in the form given, above and below the
     line in turn so neighbours never share a side. */
  function lineSvg(set, key) {
    var line = set.line, h = key ? 104 : 64, y = key ? 52 : 26;
    var out = ['<svg class="fdp-line" viewBox="0 0 ' + LINE_W + ' ' + h + '" width="100%" role="img" aria-label="' +
      (key ? 'Number line from ' + line.lo + ' to ' + line.hi + ' with the five values marked' : 'Blank number line from ' + line.lo + ' to ' + line.hi) +
      '" fill="currentColor" stroke="currentColor">'];
    out.push('<line x1="' + (PAD - 8) + '" y1="' + y + '" x2="' + (LINE_W - PAD + 8) + '" y2="' + y + '" stroke-width="2"/>');
    var tenths = (line.hi - line.lo) * 10;
    var wide = line.hi - line.lo > 2;
    for (var i = 0; i <= tenths; i++) {
      var t = line.lo * 10 + i; /* tenths from zero */
      var x = fmtX(xOf({ num: t, den: 10 }, line));
      var major = t % 10 === 0, half = t % 5 === 0;
      var len = major ? 10 : half ? 7 : 4;
      out.push('<line x1="' + x + '" y1="' + (y - len) + '" x2="' + x + '" y2="' + (y + len) + '" stroke-width="' + (major ? 2 : 1) + '"/>');
      if (major || (half && !wide)) {
        var label = major ? String(t / 10) : exactText({ num: t, den: 10 }, 1);
        out.push('<text x="' + x + '" y="' + (key ? h - 4 : y + 26) + '" font-size="13" text-anchor="middle" stroke="none">' + label + '</text>');
      }
    }
    if (key) {
      var lx = keyLabelX(set.sorted, line);
      set.sorted.forEach(function (it, k) {
        var px = fmtX(xOf(it, line));
        var up = k % 2 === 0;
        out.push('<circle cx="' + px + '" cy="' + y + '" r="5" stroke="none"/>');
        out.push('<text x="' + fmtX(lx[k]) + '" y="' + (up ? y - 14 : y + 24) + '" font-size="14" font-weight="700" text-anchor="middle" stroke="none">' + it.text + '</text>');
      });
    }
    out.push('</svg>');
    return out.join('');
  }

  /* ---------- percent of and percent change ----------------------------- */

  var OF_PERCENTS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80];
  var WHOLE_PERCENTS = [10, 20, 25, 50, 75];
  var DOWN_PERCENTS = [10, 20, 25, 50, 75];
  var UP_PERCENTS = [10, 20, 25, 50, 75, 100];

  /* p% of n. */
  function ofRow(p, n) {
    return { kind: 'of', p: p, n: n, answer: p * n / 100, problem: p + '% of ' + n + ' =', key: String(p * n / 100) };
  }
  /* a is p% of what number? */
  function wholeRow(a, p) {
    var whole = a * 100 / p;
    return { kind: 'whole', a: a, p: p, answer: whole, problem: a + ' is ' + p + '% of what number?', key: String(whole) };
  }
  /* From `from` to `to`: the percent and its direction. */
  function changeRow(from, to) {
    var p = Math.abs(to - from) * 100 / from;
    var dir = to > from ? 'increase' : 'decrease';
    return { kind: 'change', from: from, to: to, p: p, dir: dir, answer: p,
      problem: 'From ' + from + ' to ' + to + ': percent increase or decrease?', key: p + '% ' + dir };
  }

  function makeOfRow(rng) { return ofRow(pick(rng, OF_PERCENTS), 20 * int(rng, 1, 10)); }
  function makeWholeRow(rng) {
    var p = pick(rng, WHOLE_PERCENTS), whole = 20 * int(rng, 1, 10);
    return wholeRow(p * whole / 100, p);
  }
  function makeChangeRow(rng) {
    var from = 20 * int(rng, 1, 10);
    var up = rng() < 0.5;
    var p = pick(rng, up ? UP_PERCENTS : DOWN_PERCENTS);
    return changeRow(from, from * (100 + (up ? p : -p)) / 100);
  }

  /* A sheet of count rows: a third percent-of, a third find-the-whole, the rest percent
     change, in that order; no problem twice on a sheet. */
  function makePercentRows(rng, count) {
    var makers = { of: makeOfRow, whole: makeWholeRow, change: makeChangeRow };
    var rows = [], seen = {};
    var ofEnd = Math.ceil(count / 3), wholeEnd = Math.ceil(2 * count / 3);
    for (var i = 0; i < count; i++) {
      var kind = i < ofEnd ? 'of' : i < wholeEnd ? 'whole' : 'change';
      var row = makers[kind](rng);
      for (var t = 0; seen[row.problem] && t < 50; t++) row = makers[kind](rng);
      seen[row.problem] = true;
      rows.push(row);
    }
    return rows;
  }

  /* ---------- pictures beside a Convert row ----------------------------- */

  /* "3/4", "7/4", "1 3/4", with a leading minus on any -> { num, den, negative } or null. */
  function parseFraction(text) {
    var m = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(text);
    if (m) return { negative: m[1] === '-', num: +m[2] * +m[4] + +m[3], den: +m[4] };
    m = /^(-?)(\d+)\/(\d+)$/.exec(text);
    if (m) return { negative: m[1] === '-', num: +m[2], den: +m[3] };
    return null;
  }

  /* The bar picture: one full bar per whole, then the remainder bar. Returns the shaded
     segments of each bar, [d, d, n]. */
  function barCount(num, den) {
    var out = [];
    for (var w = 0; w < Math.floor(num / den); w++) out.push(den);
    if (num % den) out.push(num % den);
    return out;
  }
  /* The grid picture: one full grid per whole, then floor(100 * remainder) squares.
     exact is false when the percent is not a whole number (the key says "about"). */
  function gridCount(num, den) {
    var out = [];
    for (var w = 0; w < Math.floor(num / den); w++) out.push(100);
    var rem = num % den;
    if (rem) out.push(Math.floor(100 * rem / den));
    return { grids: out, exact: (100 * num) % den === 0 };
  }

  var BAR_W = 150, BAR_H = 16;
  /* Parts between dividers: 1 up to 25 parts, a tenth when den is a multiple of 10, else
     den (no dividers). */
  function barDividerStep(den) {
    if (den <= 25) return 1;
    return den % 10 === 0 ? den / 10 : den;
  }
  function barSvg(num, den) {
    var bars = barCount(num, den), gap = 4;
    var h = bars.length * BAR_H + (bars.length - 1) * gap;
    var seg = BAR_W / den;
    /* One divider per part up to 25 parts. Past that the lines merge (99 of them in 150px
       print as a solid black bar), so a bar in tenths (den 100, 50, 30...) gets a divider
       at each tenth and any other gets none; the shading stays exact either way. */
    var step = barDividerStep(den);
    var out = ['<svg class="fdp-pic" viewBox="0 0 ' + (BAR_W + 2) + ' ' + (h + 2) + '" width="' + (BAR_W + 2) + '" height="' + (h + 2) +
      '" role="img" aria-label="Fraction bar: ' + bars.map(function (n) { return n + ' of ' + den; }).join(', ') + ' parts shaded" stroke="currentColor" fill="none">'];
    bars.forEach(function (n, b) {
      var y = 1 + b * (BAR_H + gap);
      if (n) out.push('<rect x="1" y="' + y + '" width="' + fmtX(seg * n) + '" height="' + BAR_H + '" fill="currentColor" fill-opacity="0.4" stroke="none"/>');
      for (var i = step; i < den; i += step) out.push('<line x1="' + fmtX(1 + seg * i) + '" y1="' + y + '" x2="' + fmtX(1 + seg * i) + '" y2="' + (y + BAR_H) + '" stroke-width="1"/>');
      out.push('<rect x="1" y="' + y + '" width="' + BAR_W + '" height="' + BAR_H + '" stroke-width="1.5"/>');
    });
    out.push('</svg>');
    return out.join('');
  }

  var CELL = 5;
  function gridSvg(num, den) {
    var g = gridCount(num, den), side = 10 * CELL, gap = 8;
    var w = g.grids.length * side + (g.grids.length - 1) * gap;
    var out = ['<svg class="fdp-pic" viewBox="0 0 ' + (w + 2) + ' ' + (side + 2) + '" width="' + (w + 2) + '" height="' + (side + 2) +
      '" role="img" aria-label="Percent grid: ' + g.grids.map(function (n) { return n + ' of 100'; }).join(', ') + ' squares shaded" stroke="currentColor" fill="none">'];
    g.grids.forEach(function (n, k) {
      var ox = 1 + k * (side + gap);
      /* Shaded down the columns, a full column (ten) at a time, then the rest of the next. */
      for (var s = 0; s < n; s++) {
        var c = Math.floor(s / 10), r = s % 10;
        out.push('<rect x="' + (ox + c * CELL) + '" y="' + (1 + r * CELL) + '" width="' + CELL + '" height="' + CELL + '" fill="currentColor" fill-opacity="0.4" stroke="none"/>');
      }
      for (var i = 1; i < 10; i++) {
        out.push('<line x1="' + (ox + i * CELL) + '" y1="1" x2="' + (ox + i * CELL) + '" y2="' + (1 + side) + '" stroke-width="0.5"/>');
        out.push('<line x1="' + ox + '" y1="' + (1 + i * CELL) + '" x2="' + (ox + side) + '" y2="' + (1 + i * CELL) + '" stroke-width="0.5"/>');
      }
      out.push('<rect x="' + ox + '" y="1" width="' + side + '" height="' + side + '" stroke-width="1.5"/>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* "1 full bar + " / "2 full grids + " before the remainder's count, or nothing. */
  function fullPart(n, noun) { return n ? n + ' full ' + noun + (n > 1 ? 's' : '') + ' + ' : ''; }
  /* 100 * rem / den exactly: "37.5", "16 2/3". */
  function exactPercent(rem, den) {
    var v = value(100 * rem, den);
    return terminates(v) ? exactText(v, 1) : fractionText(v, true);
  }

  /* The picture cell for a Convert row: kind 'bar' or 'grid'. Negative rows have none.
     key true adds the count under it. A grid that cannot shade the percent exactly says
     "about" and gives the exact value beside the squares it shades (floor), so 1/6's
     "16" is not read as a rounding slip. */
  function pictureHtml(fractionText, kind, key) {
    var f = parseFraction(fractionText);
    if (!f || f.negative) return { html: 'n/a', none: true };
    var wholes = Math.floor(f.num / f.den), rem = f.num % f.den;
    if (kind === 'grid') {
      var g = gridCount(f.num, f.den);
      var last = g.grids[g.grids.length - 1];
      var tail = g.exact ? last + ' of 100' : 'about ' + exactPercent(rem, f.den) + ' of 100 (' + last + ' squares shaded)';
      var note = key ? '<div class="pic-note">' + fullPart(wholes, 'grid') + tail + '</div>' : '';
      return { html: gridSvg(f.num, f.den) + note, none: false };
    }
    var bnote = key ? '<div class="pic-note">' + fullPart(wholes, 'bar') + rem + ' of ' + f.den + '</div>' : '';
    return { html: barSvg(f.num, f.den) + bnote, none: false };
  }

  /* ---------- "Add to question bank" (WM21, AI-474) ----------------------
     The sheet on screen as bank questions: plain text that stands alone (the directions are in the prompt, no blank
     to fill in), the answer in the form the key prints. A decimal's repeating block is drawn on the sheet with a bar
     over it; as text it is the block written twice and "…", with the block named after it: "0.1666… (the 6 repeats)".
     `data` is { sheet, rows, orderSets, percentRows, range }: what the page holds. Pure; nothing here changes a sheet. */
  function plainValue(html) {
    var rep = '';
    var t = String(html).replace(/<span class="rep">(\d+)<\/span><span class="sr-only"> repeating<\/span>/, function (m, r) { rep = r; return r + r + '…'; });
    t = t.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
    return { text: t + (rep ? ' (the ' + rep + ' repeats)' : ''), approx: t.indexOf('≈') !== -1 };
  }
  function bankItems(data) {
    var out = [], sheet = data && data.sheet || 'convert', tags = ['math', 'fraction-decimal-percent', sheet];
    function push(prompt, answer, unit) { if (prompt && answer) out.push({ prompt: prompt, answer: answer, unit: unit, tags: tags }); }
    if (sheet === 'order') {
      (data.orderSets || []).forEach(function (set) {
        push('Write these numbers from least to greatest: ' + set.items.map(function (it) { return it.text; }).join(', '),
          set.sorted.map(function (it) { return it.text; }).join(' < '), 'Compare and order');
      });
    } else if (sheet === 'percent') {
      (data.percentRows || []).forEach(function (r) {
        var prompt = r.kind === 'of' ? 'Find ' + r.p + '% of ' + r.n
          : r.kind === 'change' ? 'Find the percent change from ' + r.from + ' to ' + r.to + ', and say whether it is an increase or a decrease'
          : r.problem;
        push(prompt, r.key, 'Percent of and percent change');
      });
    } else {
      (data.rows || []).forEach(function (r) {
        var d = plainValue(r.decimal), pc = plainValue(r.percent), approx = d.approx || pc.approx;
        var f = String(r.fraction), frac = r.mixed || /\d \d/.test(f) ? 'a mixed number'
          : (fr && Math.abs(+fr[1]) > +fr[2] ? 'an improper fraction' : 'a fraction');
        var fr = /^-?(\d+)\/(\d+)$/.exec(f);
        var round = approx ? ' (round the decimal to three decimal places and the percent to one)' : '';
        if (r.given === 'fraction') push('Write ' + f + ' as a decimal and a percent' + round, d.text + ' and ' + pc.text, 'Fraction, decimal, percent');
        else if (r.given === 'decimal') push('Write ' + d.text + ' as ' + frac + ' and a percent', f + ' and ' + pc.text, 'Fraction, decimal, percent');
        else push('Write ' + pc.text + ' as ' + frac + ' and a decimal', f + ' and ' + d.text, 'Fraction, decimal, percent');
      });
    }
    return out;
  }

  root.FdpSheets = {
    EXACT_DENOMS: EXACT_DENOMS, FRACTION_ONLY_DENOMS: FRACTION_ONLY_DENOMS, ORDER_SIZE: ORDER_SIZE, MIN_GAP: MIN_GAP,
    OF_PERCENTS: OF_PERCENTS, WHOLE_PERCENTS: WHOLE_PERCENTS, DOWN_PERCENTS: DOWN_PERCENTS, UP_PERCENTS: UP_PERCENTS,
    item: item, sortItems: sortItems, lineRange: lineRange, makeOrderSet: makeOrderSet, makeOrderSets: makeOrderSets,
    setsFor: setsFor, lineSvg: lineSvg,
    ofRow: ofRow, wholeRow: wholeRow, changeRow: changeRow,
    makeOfRow: makeOfRow, makeWholeRow: makeWholeRow, makeChangeRow: makeChangeRow, makePercentRows: makePercentRows,
    parseFraction: parseFraction, barCount: barCount, gridCount: gridCount, barSvg: barSvg, barDividerStep: barDividerStep, keyLabelX: keyLabelX, labelWidth: labelWidth, gridSvg: gridSvg,
    pictureHtml: pictureHtml, bankItems: bankItems
  };
})(typeof window !== 'undefined' ? window : globalThis);
