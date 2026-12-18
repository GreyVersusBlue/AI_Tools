/* dcb-stats.js — the one-variable statistics behind 038's stats strip, box plot, histogram and dot plot
   (improvement list M16). Pure: no DOM, no storage. A plain global script publishing window.DcbStats, so
   the page loads it with a <script> tag and dcb-stats.test.mjs loads it with vm.

     DcbStats.median(sorted)
     DcbStats.quartiles(sorted)   -> { median, q1, q3 }   moved verbatim from the page (box plots use it)
     DcbStats.iqr(sorted)         Q3 - Q1
     DcbStats.mean(values)
     DcbStats.mad(values)         mean absolute deviation about the mean, population: sum |x - mean| / n
     DcbStats.autoWidth(values)   a round bin width (1, 2 or 5 x 10^k)
     DcbStats.bins(values, { width, start })
        -> { width, start, startMoved, edges, bins: [{ lo, hi, count }], n }  or { error } (no values,
           a width that is not positive, more than MAX_BINS bins)
     DcbStats.freqTable(built, n) -> { rows: [{ lo, hi, label, count, rel }], total: { count, rel } }
     DcbStats.dotStacks(values)   -> { decimals, stacks: [{ value, count }], dots }
     DcbStats.decimals(x)         digits after the point as written (0.25 -> 2)

   Two-variable work (wishlist WM09):
     DcbStats.twoWay(rows, colA, colB)
        -> { rowsLabels, colLabels, counts, rowTotals, colTotals, total, skipped }
     DcbStats.relFreq(t, by)      by 'row' | 'col' | 'total' -> { by, cells, rowTotals, colTotals, total }, percents
                                  to one decimal, each set that should add to 100 adding to exactly 100.0
     DcbStats.largestRowDiff(t)   the biggest gap between two rows' percents in one column, or null
     DcbStats.stemLeaf(values, leafUnit?)              -> { unit, rows, key, n, ... }
     DcbStats.stemLeafBack(valuesA, valuesB, leafUnit?) -> the same rows with leavesA and leavesB
     DcbStats.pearson(points)     -> { ok, r, r2, n } or { ok: false, why, n }
     DcbStats.describeR(r)        -> { strength, direction, text }   |r| >= 0.7 strong, >= 0.4 moderate, else weak

   QUARTILES are the exclusive median-of-halves method (the TI-84's 1-Var Stats, Moore & McCabe): split
   the sorted values at the median, leaving the middle value out when n is odd, and Q1 and Q3 are the
   medians of the lower and upper halves. One value: Q1 = Q3 = that value. Do not change it: box plots
   would move.

   BINS are left-closed, right-open, [lo, hi): a value on an edge goes in the higher bin. The start
   defaults to floor(min / width) x width, and there are floor((max - start) / width) + 1 bins, so the
   maximum always lands inside the last one. A start above the smallest value is moved down by whole
   widths until every value is counted (startMoved says so). Every edge is start + i x width rounded to
   the decimals of the width and the start, and a value is placed by comparing it with those rounded
   edges, never by floor((v - start) / width) alone, which puts 0.3 in [0.2, 0.3) when the width is 0.1. */
(function (global) {
  'use strict';

  var MAX_BINS = 50;

  function medianOf(arr) {
    var m = arr.length;
    if (!m) return NaN;
    return m % 2 ? arr[(m - 1) / 2] : (arr[m / 2 - 1] + arr[m / 2]) / 2;
  }
  function quartiles(sorted) {
    var n = sorted.length;
    var median = medianOf(sorted);
    if (n < 2) return { median: median, q1: sorted[0], q3: sorted[0] };
    var mid = Math.floor(n / 2);
    var lowerHalf = sorted.slice(0, mid);
    var upperHalf = n % 2 ? sorted.slice(mid + 1) : sorted.slice(mid);
    return { median: median, q1: medianOf(lowerHalf), q3: medianOf(upperHalf) };
  }
  function iqr(sorted) { var q = quartiles(sorted); return q.q3 - q.q1; }

  function mean(values) {
    if (!values.length) return NaN;
    var s = 0;
    for (var i = 0; i < values.length; i++) s += values[i];
    return s / values.length;
  }
  function mad(values) {
    if (!values.length) return NaN;
    var m = mean(values), s = 0;
    for (var i = 0; i < values.length; i++) s += Math.abs(values[i] - m);
    return s / values.length;
  }

  /* Digits after the decimal point as the number prints (1e-7 and the like included). */
  function decimals(x) {
    if (!isFinite(x)) return 0;
    var s = String(Math.abs(x));
    var e = /e-(\d+)$/.exec(s);
    if (e) {
      var mant = s.split('e')[0], d = mant.indexOf('.');
      return parseInt(e[1], 10) + (d === -1 ? 0 : mant.length - d - 1);
    }
    var dot = s.indexOf('.');
    return dot === -1 ? 0 : s.length - dot - 1;
  }
  function roundTo(x, d) { var f = Math.pow(10, Math.min(d, 12)); return Math.round(x * f) / f; }

  function extent(values) {
    var lo = Infinity, hi = -Infinity;
    for (var i = 0; i < values.length; i++) { if (values[i] < lo) lo = values[i]; if (values[i] > hi) hi = values[i]; }
    return [lo, hi];
  }

  /* raw = (max - min) / ceil(sqrt(n)); the smallest of 1, 2, 5 x 10^k that is at least raw. */
  function autoWidth(values) {
    if (!values.length) return 1;
    var ex = extent(values);
    var raw = (ex[1] - ex[0]) / Math.ceil(Math.sqrt(values.length));
    if (!(raw > 0)) return 1;
    var k = Math.floor(Math.log(raw) / Math.LN10) - 1;
    for (var tries = 0; tries < 4; tries++, k++) {
      var steps = [1, 2, 5];
      for (var j = 0; j < steps.length; j++) {
        var w = roundTo(steps[j] * Math.pow(10, k), Math.max(0, -k));
        if (w >= raw * (1 - 1e-12)) return w;
      }
    }
    return Math.pow(10, k);
  }

  function bins(values, o) {
    o = o || {};
    if (!values.length) return { error: 'no values' };
    var width = o.width == null || o.width === '' ? autoWidth(values) : Number(o.width);
    if (!(width > 0) || !isFinite(width)) return { error: 'The bin width has to be a number above 0.' };
    var ex = extent(values), min = ex[0], max = ex[1];
    var start, startMoved = false;
    var given = o.start != null && o.start !== '' && isFinite(Number(o.start));
    var d;
    if (given) {
      start = Number(o.start);
      d = Math.max(decimals(width), decimals(start));
      if (start > min) {
        start = roundTo(start - Math.ceil(roundTo((start - min) / width, 9)) * width, d);
        startMoved = true;
      }
    } else {
      d = decimals(width);
      start = roundTo(Math.floor(roundTo(min / width, 9)) * width, d);
    }
    var edge = function (i) { return roundTo(start + i * width, d); };
    var nb = Math.floor((max - start) / width) + 1;
    /* Refused before the edge walk below: a width like 1e-20 would otherwise step nb down from 1e20 one at a time. */
    if (!isFinite(nb) || nb > MAX_BINS + 2) return { error: 'That bin width makes ' + (isFinite(nb) ? nb : 'too many') + ' bins; the most is ' + MAX_BINS + '. Try a wider bin.', binCount: nb };
    while (nb > 1 && max < edge(nb - 1)) nb--;
    while (max >= edge(nb)) nb++;
    if (nb > MAX_BINS) return { error: 'That bin width makes ' + nb + ' bins; the most is ' + MAX_BINS + '. Try a wider bin.', binCount: nb };
    var edges = [];
    for (var i = 0; i <= nb; i++) edges.push(edge(i));
    var out = [];
    for (i = 0; i < nb; i++) out.push({ lo: edges[i], hi: edges[i + 1], count: 0 });
    for (i = 0; i < values.length; i++) {
      var v = values[i];
      var k = Math.floor((v - start) / width);
      if (k < 0) k = 0;
      if (k > nb - 1) k = nb - 1;
      while (k + 1 < nb && v >= edges[k + 1]) k++;
      while (k > 0 && v < edges[k]) k--;
      out[k].count++;
    }
    return { width: width, start: start, startMoved: startMoved, edges: edges, bins: out, n: values.length };
  }

  function fmt(x) {
    var r = roundTo(x, 10);
    return String(r === 0 ? 0 : r);
  }

  /* Relative frequency in percent, to one decimal. The total row is the sum of the counts and 100. */
  function freqTable(built, n) {
    n = n == null ? built.n : n;
    var rows = built.bins.map(function (b) {
      return { lo: b.lo, hi: b.hi, label: fmt(b.lo) + ' ≤ x < ' + fmt(b.hi), count: b.count, rel: n ? Math.round(b.count / n * 1000) / 10 : 0 };
    });
    var total = rows.reduce(function (a, r) { return a + r.count; }, 0);
    return { rows: rows, total: { count: total, rel: n ? Math.round(total / n * 1000) / 10 : 0 } };
  }

  /* Values rounded to one decimal (whole numbers when every value is whole); equal values stack. */
  function dotStacks(values) {
    var whole = values.every(function (v) { return Math.round(v) === v; });
    var dec = whole ? 0 : 1;
    var map = {};
    values.forEach(function (v) {
      var r = roundTo(v, dec);
      if (r === 0) r = 0;
      map[r] = (map[r] || 0) + 1;
    });
    var stacks = Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).map(function (v) { return { value: v, count: map[v] }; });
    return { decimals: dec, stacks: stacks, dots: values.length };
  }

  /* ── Two-way tables ─────────────────────────────────────────────────────────────────────────────────
     Every row of the data is one observation with a value in each of two columns; a row missing either
     value is left out (and counted in `skipped`). Labels are matched ignoring case and surrounding
     spaces and shown as first written. They are listed in the order they first appear, unless every
     label is a number, when they are listed in number order (grades 6, 7, 8 stay in order however the
     rows were typed). */
  function labelKey(s) { return String(s).trim().toLowerCase(); }
  function orderLabels(list) {
    var allNum = list.length > 0 && list.every(function (l) { return l.text !== '' && isFinite(Number(l.text)); });
    if (allNum) list.sort(function (a, b) { return Number(a.text) - Number(b.text); });
    return list;
  }
  function twoWay(rows, colA, colB) {
    var ra = {}, ca = {}, rl = [], cl = [], pairs = [], skipped = 0;
    (rows || []).forEach(function (r) {
      var a = r[colA] == null ? '' : String(r[colA]).trim(), b = r[colB] == null ? '' : String(r[colB]).trim();
      if (a === '' || b === '') { skipped++; return; }
      var ka = labelKey(a), kb = labelKey(b);
      if (!ra.hasOwnProperty(ka)) { ra[ka] = { text: a }; rl.push(ra[ka]); }
      if (!ca.hasOwnProperty(kb)) { ca[kb] = { text: b }; cl.push(ca[kb]); }
      pairs.push([ka, kb]);
    });
    orderLabels(rl); orderLabels(cl);
    rl.forEach(function (l, i) { l.i = i; });
    cl.forEach(function (l, i) { l.i = i; });
    var counts = rl.map(function () { return cl.map(function () { return 0; }); });
    pairs.forEach(function (p) { counts[ra[p[0]].i][ca[p[1]].i]++; });
    var rowTotals = counts.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); });
    var colTotals = cl.map(function (_, j) { return counts.reduce(function (a, r) { return a + r[j]; }, 0); });
    return {
      rowsLabels: rl.map(function (l) { return l.text; }),
      colLabels: cl.map(function (l) { return l.text; }),
      counts: counts, rowTotals: rowTotals, colTotals: colTotals, total: pairs.length, skipped: skipped
    };
  }

  /* Percents in tenths that add to exactly 1000: each share is floored, then the leftover tenths go to the
     largest remainders (the earlier one on a tie). Integer arithmetic only, so 1/3 + 1/3 + 1/3 is 33.4,
     33.3, 33.3 and never 99.9. A zero base gives zeros. */
  function shares(counts, base) {
    if (!(base > 0)) return counts.map(function () { return 0; });
    var q = [], rem = [], used = 0;
    counts.forEach(function (c, i) {
      var f = Math.floor(c * 1000 / base);
      var r = c * 1000 - f * base;
      if (r < 0) { f--; r += base; } else if (r >= base) { f++; r -= base; }
      q.push(f); rem.push(r); used += f;
    });
    var order = counts.map(function (_, i) { return i; }).sort(function (a, b) { return rem[b] - rem[a] || a - b; });
    for (var k = 0; k < 1000 - used; k++) q[order[k % order.length]]++;
    return q.map(function (v) { return v / 10; });
  }
  function relFreq(t, by) {
    var nr = t.rowsLabels.length, nc = t.colLabels.length, i, j;
    var cells = [], rowTotals, colTotals;
    if (by === 'row') {
      cells = t.counts.map(function (r, ii) { return shares(r, t.rowTotals[ii]); });
      rowTotals = t.rowTotals.map(function (n) { return n > 0 ? 100 : 0; });
      colTotals = shares(t.colTotals, t.total);
    } else if (by === 'col') {
      var cols = [];
      for (j = 0; j < nc; j++) cols.push(shares(t.counts.map(function (r) { return r[j]; }), t.colTotals[j]));
      for (i = 0; i < nr; i++) cells.push(cols.map(function (c) { return c[i]; }));
      colTotals = t.colTotals.map(function (n) { return n > 0 ? 100 : 0; });
      rowTotals = shares(t.rowTotals, t.total);
    } else {
      var flat = [];
      t.counts.forEach(function (r) { r.forEach(function (c) { flat.push(c); }); });
      var sh = shares(flat, t.total);
      for (i = 0; i < nr; i++) cells.push(sh.slice(i * nc, (i + 1) * nc));
      rowTotals = shares(t.rowTotals, t.total);
      colTotals = shares(t.colTotals, t.total);
      by = 'total';
    }
    return { by: by, cells: cells, rowTotals: rowTotals, colTotals: colTotals, total: t.total > 0 ? 100 : 0 };
  }

  /* The biggest gap between two rows' percents (row-percent view) in any one column. Rows with no
     observations are not compared. null with fewer than two rows to compare. */
  function largestRowDiff(t) {
    var rf = relFreq(t, 'row'), best = null;
    var live = [];
    t.rowTotals.forEach(function (n, i) { if (n > 0) live.push(i); });
    if (live.length < 2) return null;
    for (var j = 0; j < t.colLabels.length; j++) {
      for (var x = 0; x < live.length; x++) for (var y = x + 1; y < live.length; y++) {
        var a = rf.cells[live[x]][j], b = rf.cells[live[y]][j];
        var d = Math.round(Math.abs(a - b) * 10) / 10;
        if (!best || d > best.diff) {
          best = a >= b
            ? { diff: d, col: j, rowHi: live[x], rowLo: live[y], hi: a, lo: b }
            : { diff: d, col: j, rowHi: live[y], rowLo: live[x], hi: b, lo: a };
        }
      }
    }
    return best;
  }

  /* ── Stem-and-leaf ──────────────────────────────────────────────────────────────────────────────────
     A value is cut at the LEAF UNIT u: q = round(|v| / u), the leaf is the last digit of q and the stem is
     the rest (q div 10), so with u = 1, 47 is stem 4 leaf 7 and the key reads "4 | 7 means 47"; with
     u = 0.1, 4.7 is stem 4 leaf 7 ("4 | 7 means 4.7"); with u = 10, 470 is stem 4 leaf 7 ("4 | 7 means
     470"). Values with more digits than the unit are ROUNDED to it (half up on the size), which `rounded`
     reports. The unit is chosen from the data when not given: 0.1 when any value has a decimal, else 1,
     then times 10 while that would take more than 40 stems.
     Negatives keep their sign on the stem: -4.7 is stem -4 leaf 7, and -0.3 is stem -0 leaf 3, so the rows
     read upward in value from top to bottom: ..., -1, -0, 0, 1, ... A value that rounds to 0 is just 0.
     Every stem from the lowest to the highest is kept, empty ones included. Leaves within a stem go
     in order of size (for a negative stem, the biggest leaf first, which is the smallest value first). */
  var MAX_STEMS = 40, STEM_CAP = 1000;
  function posOf(neg, stem) { return neg ? -stem - 0.5 : stem; }
  function cutOf(v, u) {
    var q = Math.round(roundTo(Math.abs(v) / u, 6));
    return { neg: v < 0 && q > 0, q: q, stem: Math.floor(q / 10), leaf: q % 10 };
  }
  /* Every stem from position lo to hi, in value order, or null when that is more than STEM_CAP of them. */
  function stemList(lo, hi) {
    var mStart = Math.max(0, Math.ceil(-hi - 0.5 - 1e-9)), mEnd = Math.floor(-lo - 0.5 + 1e-9);
    var kStart = Math.max(0, Math.ceil(lo - 1e-9)), kEnd = Math.floor(hi + 1e-9);
    var count = Math.max(0, mEnd - mStart + 1) + Math.max(0, kEnd - kStart + 1);
    if (count > STEM_CAP) return null;
    var out = [], m, k;
    for (m = mEnd; m >= mStart; m--) out.push({ neg: true, stem: m });
    for (k = kStart; k <= kEnd; k++) out.push({ neg: false, stem: k });
    return out;
  }
  function spanOf(values, u) {
    var lo = Infinity, hi = -Infinity;
    values.forEach(function (v) { var c = cutOf(v, u), p = posOf(c.neg, c.stem); if (p < lo) lo = p; if (p > hi) hi = p; });
    return { lo: lo, hi: hi };
  }
  function unitFor(values) {
    var u = 1, i;
    for (i = 0; i < values.length; i++) if (Math.round(values[i]) !== values[i]) { u = 0.1; break; }
    for (var guard = 0; guard < 12; guard++) {
      var sp = spanOf(values, u), list = stemList(sp.lo, sp.hi);
      if (list && list.length <= MAX_STEMS) break;
      u = roundTo(u * 10, 6);
    }
    return u;
  }
  function stemRows(lists, unit) {
    var all = [];
    lists.forEach(function (l) { all = all.concat(l); });
    var u = unit != null && unit !== '' && Number(unit) > 0 && isFinite(Number(unit)) ? Number(unit) : unitFor(all);
    var sp = spanOf(all, u), stems = stemList(sp.lo, sp.hi);
    if (!stems) return { error: 'That leaf unit makes more than ' + STEM_CAP + ' stems. Try a bigger one.' };
    var rounded = all.some(function (v) {
      var c = cutOf(v, u);
      return Math.abs(roundTo(c.q * u, 9) * (c.neg ? -1 : 1) - v) > 1e-9;
    });
    var rows = stems.map(function (st) {
      return {
        stem: (st.neg ? '-' : '') + st.stem, neg: st.neg,
        leaves: lists.map(function (l) {
          var out = [];
          l.forEach(function (v) { var c = cutOf(v, u); if (c.neg === st.neg && c.stem === st.stem) out.push(c.leaf); });
          return out.sort(function (a, b) { return st.neg ? b - a : a - b; });
        })
      };
    });
    var key = '4 | 7 means ' + fmt(roundTo(47 * u, 6));
    if (rows.some(function (r) { return r.neg; })) key += '; -4 | 7 means -' + fmt(roundTo(47 * u, 6));
    return { unit: u, rows: rows, rounded: rounded, key: key, n: all.length };
  }
  function cleanList(values) { return (values || []).filter(function (v) { return typeof v === 'number' && isFinite(v); }); }
  function stemLeaf(values, leafUnit) {
    var v = cleanList(values);
    if (!v.length) return { error: 'no values' };
    var r = stemRows([v], leafUnit);
    if (r.error) return r;
    return { unit: r.unit, rows: r.rows.map(function (x) { return { stem: x.stem, neg: x.neg, leaves: x.leaves[0], count: x.leaves[0].length }; }), key: r.key, rounded: r.rounded, n: v.length };
  }
  function stemLeafBack(a, b, leafUnit) {
    var va = cleanList(a), vb = cleanList(b);
    if (!va.length && !vb.length) return { error: 'no values' };
    var r = stemRows([va, vb], leafUnit);
    if (r.error) return r;
    return {
      unit: r.unit, key: r.key, rounded: r.rounded, nA: va.length, nB: vb.length,
      rows: r.rows.map(function (x) { return { stem: x.stem, neg: x.neg, leavesA: x.leaves[0], leavesB: x.leaves[1] }; })
    };
  }

  /* ── Pearson's r ────────────────────────────────────────────────────────────────────────────────────
     r = sum((x - mx)(y - my)) / sqrt(sum((x - mx)^2) x sum((y - my)^2)), two passes over the points. Fewer
     than 3 points (two points always make r = +1 or -1, which says nothing) and a column that does not
     vary are refused with the reason. r is held inside [-1, 1]. */
  function pearson(points) {
    var pts = (points || []).filter(function (p) { return p && isFinite(p.x) && isFinite(p.y); });
    var n = pts.length;
    if (n < 3) return { ok: false, why: 'it needs at least 3 points', n: n };
    var mx = 0, my = 0, i;
    for (i = 0; i < n; i++) { mx += pts[i].x; my += pts[i].y; }
    mx /= n; my /= n;
    var sxx = 0, syy = 0, sxy = 0;
    for (i = 0; i < n; i++) {
      var dx = pts[i].x - mx, dy = pts[i].y - my;
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    }
    if (sxx === 0) return { ok: false, why: 'every x is the same, so there is no spread to correlate', n: n };
    if (syy === 0) return { ok: false, why: 'every y is the same, so there is no spread to correlate', n: n };
    var r = sxy / Math.sqrt(sxx * syy);
    if (r > 1) r = 1; if (r < -1) r = -1;
    return { ok: true, r: r, r2: r * r, n: n };
  }
  function strengthOf(r) {
    var a = Math.abs(r);
    return a >= 0.7 ? 'strong' : a >= 0.4 ? 'moderate' : 'weak';
  }
  /* "r = 0.87, a strong positive correlation". Two decimals, unless rounding to two would show a number
     on the other side of a threshold from the word beside it (0.696 is moderate, so it prints 0.696). */
  function describeR(r) {
    var strength = strengthOf(r);
    var shown = (Math.round(r * 100) / 100);
    if (strengthOf(shown) !== strength) shown = Math.round(r * 1000) / 1000;
    var s = String(shown === 0 ? 0 : shown);
    var direction = r > 0 ? 'positive' : r < 0 ? 'negative' : '';
    return { r: r, shown: s, strength: strength, direction: direction, text: 'r = ' + s + ', a ' + strength + (direction ? ' ' + direction : '') + ' correlation' };
  }

  global.DcbStats = {
    MAX_BINS: MAX_BINS,
    median: medianOf,
    quartiles: quartiles,
    iqr: iqr,
    mean: mean,
    mad: mad,
    decimals: decimals,
    autoWidth: autoWidth,
    bins: bins,
    freqTable: freqTable,
    dotStacks: dotStacks,
    twoWay: twoWay,
    relFreq: relFreq,
    largestRowDiff: largestRowDiff,
    stemLeaf: stemLeaf,
    stemLeafBack: stemLeafBack,
    pearson: pearson,
    describeR: describeR,
    fmt: fmt
  };
})(typeof window !== 'undefined' ? window : this);
