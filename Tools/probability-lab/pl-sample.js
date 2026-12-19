/* pl-sample.js — the model of 121 Probability Lab's Sampling tab (WM08, AI-424). Publishes ProbSample on
   window (globalThis in Node). Pure: no DOM, no storage; every draw takes an `rng` (a function returning
   floats in [0, 1): Math.random, or Rng.make(seed) from _shared/rng.js).

     ProbSample.population({ size, pct })  the hidden bag: { size, red, pct }. size is a whole number 100-10,000,
                                           red = round(size x pct / 100) and pct is then exactly red / size x 100
                                           (so 30% of 1,001 is 300 red = 29.97%, and the page says what it is)
     ProbSample.pick(size, rng)            a bag whose percent red the generator chooses: a whole percent 5-95
     ProbSample.sample(pop, n, rng)        the number of red marbles in one handful of n taken out of the bag and
                                           NOT put back (n a whole number 1-100, never more than the bag holds).
                                           Each pull takes a red one with chance (red left) / (marbles left), which
                                           is exactly the hypergeometric draw a partial shuffle makes, in n steps
                                           instead of a shuffle of up to 10,000
     ProbSample.percent(red, n)            a sample's percent red, a number (not rounded)
     ProbSample.estimate(percents)         { n, mean, median, min, max } of the sample percents; null when empty
     ProbSample.bins(percents)             101 counts: how many sample percents round to 0, 1, ... 100 (the dot
                                           plot's stacks, bins of 1 percentage point)
     ProbSample.fmt(v)                     a percent to one decimal with a trailing .0 dropped: 30 -> "30", 29.97 -> "30"
     ProbSample.SIZE_MIN, SIZE_MAX, N_MIN, N_MAX, SAMPLES_MAX   the limits the page enforces

   Nothing here stores the bag's percent: a Population record lives only in the page's memory. */
(function (root) {
  'use strict';

  var SIZE_MIN = 100, SIZE_MAX = 10000, N_MIN = 5, N_MAX = 100, SAMPLES_MAX = 200;

  function whole(v, lo, hi, def) {
    v = Math.round(Number(v));
    if (!isFinite(v)) v = def;
    return Math.min(hi, Math.max(lo, v));
  }
  function clampSize(v) { return whole(v, SIZE_MIN, SIZE_MAX, 1000); }
  function clampN(v) { return whole(v, N_MIN, N_MAX, 25); }

  function population(spec) {
    spec = spec || {};
    var size = clampSize(spec.size);
    var p = Number(spec.pct);
    if (!isFinite(p)) p = 50;
    p = Math.min(100, Math.max(0, p));
    var red = Math.round(size * p / 100);
    return { size: size, red: red, pct: red * 100 / size };
  }

  function pick(size, rng) {
    return population({ size: size, pct: 5 + Math.floor(rng() * 91) });
  }

  function sample(pop, n, rng) {
    n = whole(n, 1, Math.min(N_MAX, pop.size), 25);
    var redLeft = pop.red, left = pop.size, got = 0, i;
    for (i = 0; i < n; i++) {
      if (rng() * left < redLeft) { got++; redLeft--; }
      left--;
    }
    return got;
  }

  function percent(red, n) { return n > 0 ? red / n * 100 : 0; }

  function estimate(percents) {
    var n = percents.length;
    if (!n) return null;
    var s = percents.slice().sort(function (a, b) { return a - b; });
    var sum = 0, i;
    for (i = 0; i < n; i++) sum += s[i];
    var median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
    return { n: n, mean: sum / n, median: median, min: s[0], max: s[n - 1] };
  }

  function bins(percents) {
    var b = [], i;
    for (i = 0; i <= 100; i++) b.push(0);
    for (i = 0; i < percents.length; i++) b[Math.min(100, Math.max(0, Math.round(percents[i])))]++;
    return b;
  }

  function fmt(v) {
    var r = Math.round(v * 10) / 10;
    return (r === Math.floor(r) ? String(r) : r.toFixed(1));
  }

  root.ProbSample = {
    population: population, pick: pick, sample: sample, percent: percent, estimate: estimate, bins: bins, fmt: fmt,
    clampSize: clampSize, clampN: clampN,
    SIZE_MIN: SIZE_MIN, SIZE_MAX: SIZE_MAX, N_MIN: N_MIN, N_MAX: N_MAX, SAMPLES_MAX: SAMPLES_MAX
  };
})(typeof window !== 'undefined' ? window : globalThis);
