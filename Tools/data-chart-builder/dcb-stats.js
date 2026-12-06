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
    fmt: fmt
  };
})(typeof window !== 'undefined' ? window : this);
