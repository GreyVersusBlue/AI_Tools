/* ns-model.js — the model behind 146 Natural Selection. `window.SelectionModel` (and module.exports for the
   Node suite). Improvement list S10, part 1: the moths; part 2: the finch beaks; part 3: mutation, presets, the predictions' answers. Pure: no DOM, no storage, and no Math.random (every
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

   MUTATION (part 3, AI-290; the switch "A few newborns are the other colour (mutation)", off by default). Each
   newborn is the other colour from its parent with chance MUTATION = 0.01, the same chance either way and whatever
   the bark is like: the bark decides who survives, never which colour is born. With chance events off the next dark
   share is exactly p'' = p' (1 - u) + (1 - p') u; with them on each young moth is a draw for its parent's colour (dark
   with chance p') and then a draw for the flip. With the switch off the draws are exactly part 1's, so a seeded run
   replays as it did.

   THE BARK OVER TIME (part 3): `soot` may be a schedule, { from, at, to }: soot `from` before generation `at` and
   `to` from it on (the preset "Clean-up: bark recovers" is { from: 1, at: 15, to: 0 }). sootAt() reads it.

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

  /* the chance that a newborn is the other colour from its parent, with the mutation switch on */
  var MUTATION = 0.01;
  /* the dark share among the young once each has flipped colour with chance u (either way, the same chance) */
  function mutate(p, u) { return p * (1 - u) + (1 - p) * u; }

  /* one generation: { p, N } and soot s -> the next dark share and the numbers behind it.
     randomness: true draws the young (rng required); false gives exactly p' (p'' with mutation).
     mutation: true gives each newborn a MUTATION chance of being the other colour; with it off (or left out) the
     draws are exactly what they were before the switch existed. toDark / toLight count the young that are the
     other colour from their parent (exact expected numbers, not whole moths, with chance events off). */
  function generation(p, N, s, randomness, rng, mutation) {
    var sv = survival(s);
    var pNext = nextFreq(p, sv.dark, sv.light);
    var u = mutation ? MUTATION : 0;
    var dark, toDark = 0, toLight = 0;
    if (!randomness) {
      toDark = (1 - pNext) * u * N; toLight = pNext * u * N;
      dark = mutate(pNext, u) * N;
    } else if (!u) {
      dark = binomial(N, pNext, rng);
    } else {
      dark = 0;
      for (var i = 0; i < N; i++) {
        var d = rng() < pNext;
        if (rng() < u) { if (d) toLight++; else toDark++; d = !d; }
        if (d) dark++;
      }
    }
    return { sD: sv.dark, sL: sv.light, pSurvivors: pNext, dark: dark, p: dark / N, N: N, toDark: toDark, toLight: toLight };
  }

  /* the soot in generation g: a number, a function of g, or a schedule { from, at, to } */
  function sootAt(soot, g) {
    if (typeof soot === 'function') return soot(g);
    if (soot && typeof soot === 'object') return g < soot.at ? soot.from : soot.to;
    return soot;
  }

  /* a whole run, generation 0 first: [p0, p1, ...]. soot is a number (0..1), a function of the generation or a
     schedule { from, at, to }. */
  function run(opts) {
    var p = opts.p0, out = [p];
    for (var g = 0; g < opts.generations; g++) {
      p = generation(p, opts.N, sootAt(opts.soot, g), !!opts.randomness, opts.rng, !!opts.mutation).p;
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
  /* g: the generation result, when the mutation switch is on, to say how many young are the other colour */
  function reproductionWords(gen, p, g) {
    return 'Reproduction: the survivors’ young are generation ' + gen + ', ' + pct1(p) + ' percent dark.' + (g ? ' ' + mutationWords(g) : '');
  }
  /* how many of the young are the other colour from their parent (the mutation switch) */
  function mutationWords(g) {
    var whole = Math.round(g.toDark) === g.toDark && Math.round(g.toLight) === g.toLight;
    if (!whole) return 'With chance events off, exactly 1 in 100 of the young is a different colour from its parent.';
    var n = g.toDark + g.toLight;
    if (!n) return 'None of the young are a different colour from their parent this time.';
    return (n === 1 ? '1 young moth is a different colour from its parent' : n + ' young moths are a different colour from their parent') + ' (' + g.toDark + ' born dark, ' + g.toLight + ' born light).';
  }
  /* once one colour is gone, nothing more can change, unless the mutation switch is on */
  function fixedWords(p, mutation) {
    if (mutation) {
      if (p <= 0) return 'Every moth is now light. With the mutation switch on, a newborn can still be dark now and then.';
      if (p >= 1) return 'Every moth is now dark. With the mutation switch on, a newborn can still be light now and then.';
      return '';
    }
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

  /* ── the presets (part 3) ──
     Each sets the whole setup; whatever it does not name is the control's default. `expect` is what the preset is
     for, checked by the pure suite over many seeds: dir +1 the trait (percent dark, or the mean beak) goes up, -1
     down, 0 no push either way (and `drift`: a small population wanders, and can lose a colour, by chance). The
     clean-up's bark is a schedule: sooty for 15 generations, then clean. */
  var PRESETS = [
    { id: 'clean', label: 'Clean bark', example: 'moths', soot: 0, start: 0.5,
      say: 'Clean bark, with half the moths dark to start.',
      expect: { dir: -1, generations: 10 } },
    { id: 'factories', label: 'Factories arrive', example: 'moths', soot: 1, start: 0.1,
      say: 'Factories arrive: from generation 0 the bark is sooty, and 10 percent of the moths are dark.',
      expect: { dir: 1, generations: 10 } },
    { id: 'cleanup', label: 'Clean-up: bark recovers', example: 'moths', soot: { from: 1, at: 15, to: 0 }, start: 0.9, mutation: true,
      say: 'Sooty bark with 90 percent of the moths dark; at generation 15 the air is cleaned up and the bark is clean from then on. The mutation switch is on.',
      expect: { dir: 1, generations: 15, then: { dir: -1, generations: 30 } } },
    { id: 'nodiff', label: 'No difference', example: 'moths', soot: 0.5, start: 0.5,
      say: 'Bark halfway between clean and sooty: dark and light moths survive equally often.',
      expect: { dir: 0, generations: 20 } },
    { id: 'small', label: 'Small population, big luck', example: 'moths', soot: 0.5, start: 0.5, size: 20,
      say: 'Only 20 moths, on bark where both colours survive equally often: any change in the mix is down to chance.',
      expect: { dir: 0, drift: true, generations: 30 } },
    { id: 'drought', label: 'Drought: hard seeds', example: 'finches', hardness: 0.8,
      say: 'A drought: most of the seeds left are large and hard (80 percent hard; the best beak is 11.0 mm).',
      expect: { dir: 1, generations: 10 } },
    { id: 'wet', label: 'Wet year: small soft seeds', example: 'finches', hardness: 0.1,
      say: 'A wet year: most of the seeds are small and soft (10 percent hard; the best beak is 7.5 mm).',
      expect: { dir: -1, generations: 10 } }
  ];
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  /* a preset's whole setup, every field filled in from the defaults */
  function presetSetup(pr) {
    var moths = pr.example !== 'finches';
    return {
      example: moths ? 'moths' : 'finches',
      soot: pr.soot === undefined ? LIMITS.soot.value / 100 : pr.soot,
      start: pr.start === undefined ? LIMITS.start.value / 100 : pr.start,
      size: pr.size === undefined ? LIMITS.size.value : pr.size,
      randomness: pr.randomness === undefined ? true : pr.randomness,
      mutation: !!pr.mutation,
      hardness: pr.hardness === undefined ? FINCH.hardness.value / 100 : pr.hardness,
      fsize: pr.fsize === undefined ? FINCH.size.value : pr.fsize,
      vary: pr.vary === undefined ? FINCH.vary.value : pr.vary
    };
  }

  /* ── the predictions' answers, worked out from the model (part 3) ──
     (a) the bark turns sooty: dark moths after 10 generations, chance events off, from the share p now. */
  function predictSoot(p, mutation, generations) {
    var n = generations || 10, out = run({ p0: p, N: 1000, soot: 1, generations: n, randomness: false, mutation: !!mutation });
    var end = out[n], d = end - p;
    return { from: p, to: end, answer: d > 1e-6 ? 'more' : d < -1e-6 ? 'less' : 'same' };
  }
  /* (c) the seeds turn hard (H): the mean beak expected next generation, from the beaks now. Each bird survives with
     chance w(b), so the survivors' expected mean is sum(b w(b)) / sum(w(b)); the young's beaks centre on their
     parents', so that is the young's expected mean too. */
  function predictBeak(beaks, H) {
    var best = bestBeak(H), sw = 0, sbw = 0;
    for (var i = 0; i < beaks.length; i++) { var w = beakSurvival(beaks[i], best); sw += w; sbw += w * beaks[i]; }
    var now = mean(beaks), next = sw > 0 ? sbw / sw : now, d = next - now;
    return { from: now, to: next, best: best, answer: d > 0.005 ? 'deeper' : d < -0.005 ? 'shallower' : 'same' };
  }

  var api = {
    SHOWN: SHOWN, LIMITS: LIMITS, PHASES: PHASES, PHASE_NAMES: PHASE_NAMES,
    clamp: clamp, survival: survival, nextFreq: nextFreq, binomial: binomial, generation: generation, run: run,
    MUTATION: MUTATION, mutate: mutate, sootAt: sootAt, mutationWords: mutationWords,
    PRESETS: PRESETS, presetById: presetById, presetSetup: presetSetup, predictSoot: predictSoot, predictBeak: predictBeak,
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
