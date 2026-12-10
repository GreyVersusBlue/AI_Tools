/* ns-model.js — the model behind 146 Natural Selection. `window.SelectionModel` (and module.exports for the
   Node suite). Improvement list S10, part 1: the moths; part 2: the finch beaks. Pure: no DOM, no storage, and no Math.random (every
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

   THE FINCH BEAKS (part 2, AI-275; inspired by the Galapagos ground finches, simplified). Every bird is modelled
   one by one (N is at most 500). Generation 0's beak depths b (mm) are drawn from N(9.0, 1.0). Seed hardness H runs
   0 (small soft seeds) to 1 (large hard seeds) and sets the beak that does best on that food, bopt = 7 + 5 H mm, so
   at H = 0.4 the best beak is 9.0 mm and the population starts with no push either way. A bird's chance of getting
   enough food to survive and breed is

       w(b) = exp(-(b - bopt)^2 / (2 * 1.5^2))

   and whether it does is one draw (starve()). Each young bird has a parent picked at random from the survivors, and
   its beak is the parent's plus N(0, v), v = 0.3 mm by default (breed()); the young refill the population to N. If
   no bird survives there are no young, and the run is over (it can happen with 20 birds on the hardest seeds).
   No bird's beak changes in its life: the mean beak moves because of which birds survive to breed.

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
  /* the finches: the same three steps; nothing eats them, so the first is named for what takes them */
  var FINCH_PHASE_NAMES = { predation: 'Starvation', survivors: 'Survivors', reproduction: 'Reproduction' };
  var FINCH = {
    mean: 9.0, sd: 1.0, width: 1.5,                           /* N(9.0, 1.0) at generation 0; w's width 1.5 mm */
    hardness: { min: 0, max: 100, step: 5, value: 40 },       /* percent */
    vary: { min: 0.1, max: 0.6, step: 0.1, value: 0.3 },      /* mm, parent to child */
    size: { min: 20, max: 500, step: 10, value: 200 },        /* birds */
    bins: { lo: 5, hi: 15, width: 0.5 }                       /* the histogram's bars, mm */
  };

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

  /* ── the finches ── */
  /* the beak that does best on seeds of hardness H (0..1) */
  function bestBeak(H) { return 7 + 5 * clamp(Number(H) || 0, 0, 1); }
  /* a bird's chance of getting enough food to survive and breed */
  function beakSurvival(b, bopt) { var d = b - bopt; return Math.exp(-(d * d) / (2 * FINCH.width * FINCH.width)); }
  /* one draw from N(0, 1), Box-Muller on two of the generator's numbers (1 - u keeps log away from 0) */
  function normal(rng) {
    var u = 1 - rng(), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  /* generation 0: N beaks from N(9.0, 1.0) */
  function founders(N, rng) {
    var out = [];
    for (var i = 0; i < N; i++) out.push(FINCH.mean + FINCH.sd * normal(rng));
    return out;
  }
  /* who survives: one draw per bird, in order, with chance w(b). Returns alive[] and the survivors' beaks. */
  function starve(beaks, H, rng) {
    var bopt = bestBeak(H), alive = [], survivors = [];
    for (var i = 0; i < beaks.length; i++) {
      var live = rng() < beakSurvival(beaks[i], bopt);
      alive.push(live);
      if (live) survivors.push(beaks[i]);
    }
    return { alive: alive, survivors: survivors, died: beaks.length - survivors.length, bopt: bopt };
  }
  /* the young: N of them, each from a parent picked at random among the survivors, beak = parent + N(0, v).
     No survivors, no young. */
  function breed(survivors, N, v, rng) {
    var out = [];
    if (!survivors.length) return out;
    for (var i = 0; i < N; i++) {
      var parent = survivors[Math.floor(rng() * survivors.length)];
      out.push(parent + v * normal(rng));
    }
    return out;
  }
  function mean(a) {
    if (!a.length) return NaN;
    var t = 0;
    for (var i = 0; i < a.length; i++) t += a[i];
    return t / a.length;
  }
  /* one generation of finches: beaks, hardness H (0..1), parent-to-child spread v -> the next beaks and the numbers */
  function finchGeneration(beaks, H, v, rng) {
    var st = starve(beaks, H, rng);
    var young = breed(st.survivors, beaks.length, v, rng);
    return { beaks: young, survivors: st.survivors.length, died: st.died, survivorMean: mean(st.survivors),
      mean: mean(young), N: young.length, bopt: st.bopt };
  }
  /* a whole finch run, generation 0 first: [mean0, mean1, ...]; stops early if no bird survives.
     hardness is a number (0..1) or a function of the generation. */
  function finchRun(opts) {
    var hAt = typeof opts.hardness === 'function' ? opts.hardness : function () { return opts.hardness; };
    var beaks = opts.beaks || founders(opts.N, opts.rng), out = [mean(beaks)];
    for (var g = 0; g < opts.generations; g++) {
      var r = finchGeneration(beaks, hAt(g), opts.vary, opts.rng);
      if (!r.N) break;
      beaks = r.beaks;
      out.push(r.mean);
    }
    return out;
  }
  /* counts per bar of FINCH.bins (5 to 15 mm, 0.5 mm wide); a beak past either end is counted in the end bar.
     alive (optional): counts only the birds with alive[i] true. */
  function histogram(beaks, alive) {
    var B = FINCH.bins, n = Math.round((B.hi - B.lo) / B.width), out = [];
    for (var k = 0; k < n; k++) out.push(0);
    for (var i = 0; i < beaks.length; i++) {
      if (alive && !alive[i]) continue;
      out[clamp(Math.floor((beaks[i] - B.lo) / B.width), 0, n - 1)]++;
    }
    return out;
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

  function mm2(b) { return (Math.round(b * 100) / 100).toFixed(2); }
  function mm1(b) { return (Math.round(b * 10) / 10).toFixed(1); }
  function hardnessWords(H) {
    H = clamp(H, 0, 1);
    if (H === 0) return 'Soft (0% hard)';
    if (H === 1) return 'Hard (100% hard)';
    return pct0(H) + '% hard';
  }
  function finchGenWords(gen, m) { return 'Generation ' + gen + ': mean beak depth ' + mm2(m) + ' mm.'; }
  function starveWords(died, N) {
    return 'Starvation: ' + died + ' of the ' + N + ' finches did not get enough food from these seeds and died.';
  }
  function finchSurvivorWords(left, m) {
    if (!left) return 'Survivors: no finch is left to breed.';
    return 'Survivors: ' + left + (left === 1 ? ' finch is' : ' finches are') + ' left to breed. Their mean beak depth is ' + mm2(m) + ' mm.';
  }
  function finchReproductionWords(gen, m) {
    return 'Reproduction: the survivors’ young are generation ' + gen + ', mean beak depth ' + mm2(m) + ' mm.';
  }
  function finchAdvantageWords(H) {
    return 'On these seeds, finches with beaks near ' + mm1(bestBeak(H)) + ' mm get the most food, so they survive more often.';
  }
  var GONE_WORDS = 'No finch survived, so there are no young: this run is over. Press Reset or New random run to start again.';

  var api = {
    SHOWN: SHOWN, LIMITS: LIMITS, PHASES: PHASES, PHASE_NAMES: PHASE_NAMES,
    clamp: clamp, survival: survival, nextFreq: nextFreq, binomial: binomial, generation: generation, run: run,
    shownCounts: shownCounts, shuffle: shuffle, place: place, population: population, taken: taken,
    pct1: pct1, pct0: pct0, sootWords: sootWords, genWords: genWords, predationWords: predationWords,
    survivorWords: survivorWords, fixedWords: fixedWords, reproductionWords: reproductionWords, advantageWords: advantageWords,
    FINCH: FINCH, FINCH_PHASE_NAMES: FINCH_PHASE_NAMES, bestBeak: bestBeak, beakSurvival: beakSurvival, normal: normal,
    founders: founders, starve: starve, breed: breed, mean: mean, finchGeneration: finchGeneration, finchRun: finchRun,
    histogram: histogram, mm2: mm2, mm1: mm1, hardnessWords: hardnessWords, finchGenWords: finchGenWords,
    starveWords: starveWords, finchSurvivorWords: finchSurvivorWords, finchReproductionWords: finchReproductionWords,
    finchAdvantageWords: finchAdvantageWords, GONE_WORDS: GONE_WORDS
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SelectionModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
