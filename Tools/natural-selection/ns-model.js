/* ns-model.js — the model behind 146 Natural Selection. `window.SelectionModel` (and module.exports for the
   Node suite). Improvement list S10, part 1: the moths. Pure: no DOM, no storage, and no Math.random (every
   chance event draws from a generator the caller passes in, which is Grouping.rng(seed) on the page).

   THE MOTHS (inspired by the peppered moth; simplified so that a moth's young look like it). Soot s runs 0
   (clean bark) to 1 (sooty bark). A moth's chance of surviving the birds until it breeds:

       dark  sD = 0.4 + 0.4 s          light  sL = 0.8 - 0.4 s

   so at s = 0.5 both are 0.6 and colour makes no difference. If p is the share of dark moths in a generation,
   the share of dark moths among the survivors, which is the share of dark young, is

       p' = p sD / (p sD + (1 - p) sL)

   With chance events off the next generation's dark share is exactly p'. With them on, the next generation of
   N moths is N draws, each young moth dark with chance p' (Binomial(N, p')): which survivors happen to leave
   more young is a matter of chance, so two runs with the same settings differ, and a small population drifts.

   No moth ever changes colour. The population changes because of which moths survive to breed.

   THE PICTURE (also pure, so the suite can hold it): at most SHOWN moths are drawn; when N is larger each drawn
   moth stands for N / SHOWN. place() lays moths on the bark in a jittered grid, taken() picks which drawn moths
   the birds take (the counts are the drawn counts times 1 - survival, rounded; which ones is chance), and
   words for every sentence the page says. */
(function (root) {
  'use strict';

  var SHOWN = 200;
  var LIMITS = {
    soot: { min: 0, max: 100, step: 5, value: 0 },          /* percent */
    start: { min: 10, max: 90, step: 5, value: 10 },        /* percent dark at generation 0 */
    size: { min: 20, max: 500, step: 10, value: 200 }       /* moths */
  };
  var PHASES = ['predation', 'survivors', 'reproduction'];
  var PHASE_NAMES = { predation: 'Predation', survivors: 'Survivors', reproduction: 'Reproduction' };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* chance of surviving to breed, for soot s in 0..1 */
  function survival(s) {
    s = clamp(Number(s) || 0, 0, 1);
    return { dark: 0.4 + 0.4 * s, light: 0.8 - 0.4 * s };
  }

  /* the dark share among the survivors (and so among their young) */
  function nextFreq(p, sD, sL) {
    var d = p * sD, l = (1 - p) * sL;
    if (d + l === 0) return p;
    return d / (d + l);
  }

  /* n draws, each a success with chance p */
  function binomial(n, p, rng) {
    var k = 0;
    for (var i = 0; i < n; i++) if (rng() < p) k++;
    return k;
  }

  /* one generation: { p, N } and soot s -> the next dark share and the numbers behind it.
     randomness: true draws the young (rng required); false gives exactly p'. */
  function generation(p, N, s, randomness, rng) {
    var sv = survival(s);
    var pNext = nextFreq(p, sv.dark, sv.light);
    var dark = randomness ? binomial(N, pNext, rng) : pNext * N;
    return { sD: sv.dark, sL: sv.light, pSurvivors: pNext, dark: dark, p: dark / N, N: N };
  }

  /* a whole run, generation 0 first: [p0, p1, ...]. soot is a number (0..1) or a function of the generation. */
  function run(opts) {
    var p = opts.p0, out = [p], sootAt = typeof opts.soot === 'function' ? opts.soot : function () { return opts.soot; };
    for (var g = 0; g < opts.generations; g++) {
      p = generation(p, opts.N, sootAt(g), !!opts.randomness, opts.rng).p;
      out.push(p);
    }
    return out;
  }

  /* how many of a population of N at share p are drawn, and how many of those are dark */
  function shownCounts(p, N) {
    var shown = Math.min(N, SHOWN);
    var dark = clamp(Math.round(p * shown), 0, shown);
    return { shown: shown, dark: dark, light: shown - dark, each: N / shown };
  }

  /* Fisher-Yates on a copy, from the end, rng-driven */
  function shuffle(a, rng) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* moth positions on a w x h tile: a jittered grid of cells, `count` of them chosen at random.
     Each moth is { x, y, angle } (its centre and a tilt of up to 15 degrees). mothW x mothH is a drawn moth's footprint
     with that tilt and its outline (the page draws it at 0.9 scale, about 33 x 25), so moths never overlap or leave the tile. */
  function place(count, w, h, rng, cell) {
    cell = cell || { w: 36, h: 36, mothW: 34, mothH: 26 };
    var cols = Math.floor(w / cell.w), rows = Math.floor(h / cell.h);
    var cells = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) cells.push([c, r]);
    if (count > cells.length) throw new Error('place: ' + count + ' moths do not fit ' + cells.length + ' cells');
    var ox = (w - cols * cell.w) / 2, oy = (h - rows * cell.h) / 2;
    var jx = Math.max(0, cell.w - cell.mothW), jy = Math.max(0, cell.h - cell.mothH);
    return shuffle(cells, rng).slice(0, count).map(function (rc) {
      return {
        x: ox + rc[0] * cell.w + cell.mothW / 2 + rng() * jx,
        y: oy + rc[1] * cell.h + cell.mothH / 2 + rng() * jy,
        angle: Math.round((rng() * 2 - 1) * 15)
      };
    });
  }

  /* a drawn generation: `dark` dark moths and the rest light, colours given out to positions at random */
  function population(p, N, w, h, rng) {
    var c = shownCounts(p, N);
    var colours = [];
    for (var i = 0; i < c.shown; i++) colours.push(i < c.dark);
    colours = shuffle(colours, rng);
    return place(c.shown, w, h, rng).map(function (pos, i) {
      return { x: pos.x, y: pos.y, angle: pos.angle, dark: colours[i], taken: false };
    });
  }

  /* which drawn moths the birds take: of each colour, round(count x (1 - survival)), chosen at random.
     Returns a new array of moths with `taken` set, and the counts. */
  function taken(moths, s, rng) {
    var sv = survival(s);
    var dark = [], light = [];
    moths.forEach(function (m, i) { (m.dark ? dark : light).push(i); });
    var nD = Math.round(dark.length * (1 - sv.dark)), nL = Math.round(light.length * (1 - sv.light));
    var hit = {};
    shuffle(dark, rng).slice(0, nD).forEach(function (i) { hit[i] = true; });
    shuffle(light, rng).slice(0, nL).forEach(function (i) { hit[i] = true; });
    return {
      moths: moths.map(function (m, i) { return { x: m.x, y: m.y, angle: m.angle, dark: m.dark, taken: !!hit[i] }; }),
      takenDark: nD, takenLight: nL, dark: dark.length, light: light.length
    };
  }

  /* ── words ── */
  function pct1(p) { return (Math.round(p * 1000) / 10).toFixed(1); }
  function pct0(v) { return String(Math.round(v * 100)); }
  function sootWords(s) {
    s = clamp(s, 0, 1);
    if (s === 0) return 'Clean (0% soot)';
    if (s === 1) return 'Sooty (100% soot)';
    return pct0(s) + '% soot';
  }
  function genWords(gen, p) { return 'Generation ' + gen + ': ' + pct1(p) + ' percent dark.'; }
  function predationWords(t) {
    return 'Predation: birds took ' + t.takenDark + ' of the ' + t.dark + ' dark moths and ' + t.takenLight +
      ' of the ' + t.light + ' light moths shown.';
  }
  function survivorWords(t) {
    var d = t.dark - t.takenDark, l = t.light - t.takenLight;
    return 'Survivors: ' + d + ' dark and ' + l + ' light moths are left to breed.';
  }
  function reproductionWords(gen, p) {
    return 'Reproduction: the survivors’ young are generation ' + gen + ', ' + pct1(p) + ' percent dark.';
  }
  /* once one colour is gone, nothing more can change (until part 3's mutation switch) */
  function fixedWords(p) {
    if (p <= 0) return 'Every moth is now light. With no dark moths left to have dark young, the mix can no longer change.';
    if (p >= 1) return 'Every moth is now dark. With no light moths left to have light young, the mix can no longer change.';
    return '';
  }
  /* which colour the birds find more easily, from the survival chances */
  function advantageWords(s) {
    var sv = survival(s);
    if (Math.abs(sv.dark - sv.light) < 1e-9) return 'Dark and light moths survive equally often on this bark.';
    return (sv.dark > sv.light ? 'Dark' : 'Light') + ' moths are harder for the birds to see on this bark, so they survive more often.';
  }

  var api = {
    SHOWN: SHOWN, LIMITS: LIMITS, PHASES: PHASES, PHASE_NAMES: PHASE_NAMES,
    clamp: clamp, survival: survival, nextFreq: nextFreq, binomial: binomial, generation: generation, run: run,
    shownCounts: shownCounts, shuffle: shuffle, place: place, population: population, taken: taken,
    pct1: pct1, pct0: pct0, sootWords: sootWords, genWords: genWords, predationWords: predationWords,
    survivorWords: survivorWords, fixedWords: fixedWords, reproductionWords: reproductionWords, advantageWords: advantageWords
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SelectionModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
