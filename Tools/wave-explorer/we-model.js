/* we-model.js — the arithmetic of 114 Wave Explorer (improvement list S05, AI-162).
   `window.WaveModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/wave-explorer/test/we-model.test.mjs (npm run test:wave-explorer).

   A traveling wave moving right along a line of dots (the medium):

       y(x, t) = A sin(2 pi (x / lambda - f t))      transverse: each dot moves up and down
       x'(x0, t) = x0 + D sin(2 pi (x0 / lambda - f t))   longitudinal: each dot moves back
                                                     and forth along the line

       v = f lambda      the wave speed, meters per second
       T = 1 / f         the period, seconds

   The page keeps the wave's phase as cycles elapsed (`cycles`, f t summed step by step), not
   as f times the clock, so a frequency change mid-run does not make the dots jump; the
   `*AtCycles` functions take that, and `displacement(x, t, A, f, lambda)` is the textbook
   form (it is `displacementAtCycles(x, f t, ...)`).

   The longitudinal display shift D: 0.05 A meters (exaggerated so it shows), the same at every
   wavelength, so changing the frequency or the wavelength never seems to change the swing;
   only at a short wavelength with a big amplitude is it held to 0.15 lambda. The gap between
   neighbours shrinks to no less than 1 - 2 pi D / lambda of its rest size (0.06 at D = 0.15
   lambda): the dots never cross. The spec (S05) fixed D at 0.12 lambda whatever the amplitude;
   that left the amplitude slider doing nothing in the longitudinal view and made the swing grow
   with the wavelength (the content check's finding), so D follows A, under the same ceiling.

   The relative energy index is (A / A0)^2 with A0 = 1.5, the default amplitude: twice the
   amplitude carries four times the energy AT THE SAME FREQUENCY (real wave energy also grows
   with the frequency squared; the page's label says "at the same frequency").

   The tone: audible(f) = 220 (f / 0.25) Hz, so 0.25 Hz is 220 Hz and 2 Hz is 1760 Hz (the
   wave's own frequency is far too low to hear; the pitch is scaled up and the page says so).
   Gain 0.04 + 0.2 (A / 3), never over 0.25.

   THE SCENES (wishlist WS17 part 1, AI-496, 2026-12-25). Two more pictures on the same line of dots, each with its
   own clock (`cycles` there is time / the scene's own period, so the phase slider and the eighth-step work as they do
   for the traveling wave). All of them are the string 0 to L = 6 m, a dot every 0.1 m.

     TWO PULSES. Two Gaussian pulses a(x, t) = A1 exp(-((x - 1.2 - v t) / w)^2) going right and
         b(x, t) = A2 exp(-((x - 7.8 + v t) / w)^2) going left, v = 1.5 m/s, w = 0.45 m, A1 and A2 signed (a negative
         one is a trough). They start outside the picture (-1.8 m and 7.8 m), meet at t = 3.2 s (half of the 6.4 s run)
         at x = 3 m and have left it again at the end, so a run wraps with nothing jumping. The page opens (and Reset returns) at 1.6 s,
         a quarter of the run: the pulses are at 0.6 m and 5.4 m, both wholly in the picture and apart. THE SHOWN CURVE IS a + b AT
         EVERY POINT AND TIME; neither pulse is changed by meeting the other, so after they pass each is again its own shape,
         size and speed.
     WALL. One pulse on a string fixed at BOTH ends (x = 0 and x = L): the exact solution by images,
         y(x, t) = sum over k of [ phi(x - v t + 2kL) - phi(-x - v t + 2kL) ], phi(u) = A exp(-((u - 1.2) / w)^2) (time taken modulo the period),
         v = 3 m/s. y(0, t) = y(L, t) = 0 always; at the right wall the pulse comes back upside down; at the left wall
         upside down again, so after 2L / v = 4 s it is as it began.
     STANDING WAVES on the same string: harmonic n has k = n pi / L, wavelength 2L / n, f = n v / (2L) = n f1 with
         f1 = v / 2L = 0.25 Hz, so f x wavelength = v = 3 m/s for every n. It is the SUM OF TWO TRAVELING WAVES of
         amplitude A, one going right and one going left: A sin(k x - w t) + A sin(k x + w t) (= 2 A sin(k x) cos(w t),
         which the tests check but the page does not use: the page draws the sum). n + 1 nodes (counting both ends),
         n antinodes, n loops. Only n = 1 to 4 are offered: between them no steady pattern fits the string. */
(function (global) {
  'use strict';

  var TAU = 2 * Math.PI;
  var A0 = 1.5;
  var RANGES = {
    A: { min: 0.5, max: 3, step: 0.1, value: 1.5 },
    f: { min: 0.25, max: 2, step: 0.05, value: 0.5 },
    lambda: { min: 0.5, max: 4, step: 0.1, value: 2 }
  };
  var D_PER_A = 0.05;        // longitudinal shift per unit of amplitude, in meters
  var D_MAX = 0.15;          // the ceiling, in wavelengths
  var GAIN_MAX = 0.25;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function speed(f, lambda) { return f * lambda; }
  function period(f) { return 1 / f; }

  /* The phase angle (radians) at position x after `cycles` cycles. */
  function phaseAt(x, cycles, lambda) { return TAU * (x / lambda - cycles); }

  function displacementAtCycles(x, cycles, A, lambda) { return A * Math.sin(phaseAt(x, cycles, lambda)); }
  function displacement(x, t, A, f, lambda) { return displacementAtCycles(x, f * t, A, lambda); }

  /* The longitudinal display shift, meters: 0.05 A, never over 0.15 lambda. */
  function longShift(A, lambda) { return Math.min(D_PER_A * A, D_MAX * lambda); }
  function longPositionAtCycles(x0, cycles, A, lambda) {
    return x0 + longShift(A, lambda) * Math.sin(phaseAt(x0, cycles, lambda));
  }
  function longPosition(x0, t, A, f, lambda) { return longPositionAtCycles(x0, f * t, A, lambda); }

  /* Where the compressions and rarefactions are centred on [0, L]: a compression where the
     phase is pi (the dots either side lean in), a rarefaction where it is 0 (they lean out).
     The dot at the centre is not shifted, so the centre is at its rest position. */
  function centres(cycles, lambda, L) {
    var out = { compressions: [], rarefactions: [] };
    var frac = cycles - Math.floor(cycles);
    for (var n = -1; ; n++) {
      var r = lambda * (frac + n), c = lambda * (frac + n + 0.5);
      if (r > L && c > L) break;
      if (r >= 0 && r <= L) out.rarefactions.push(r);
      if (c >= 0 && c <= L) out.compressions.push(c);
    }
    return out;
  }

  /* Where the crests (highest points) of a transverse wave are on [0, L]: phase pi / 2. */
  function crests(cycles, lambda, L) {
    var out = [];
    var frac = cycles - Math.floor(cycles);
    for (var n = -1; ; n++) {
      var x = lambda * (frac + n + 0.25);
      if (x > L) break;
      if (x >= 0) out.push(x);
    }
    return out;
  }

  function energyIndex(A, A0given) { return Math.pow(A / (A0given || A0), 2); }

  /* Same medium: the speed is held, so lambda = v / f and f = v / lambda. */
  function lambdaFromF(f, v) { return v / f; }
  function fFromLambda(lambda, v) { return v / lambda; }

  /* The linked move. `which` is 'f' or 'lambda', `value` what that slider was set to, `v` the
     held speed. The other is worked out from v; when it would leave its slider's range it
     stops at the end and the moved one is worked back from it, so v stays exact. */
  function linked(which, value, v) {
    var R = RANGES, f, lambda;
    if (which === 'f') {
      f = clamp(value, R.f.min, R.f.max);
      lambda = v / f;
      if (lambda > R.lambda.max) { lambda = R.lambda.max; f = v / lambda; }
      else if (lambda < R.lambda.min) { lambda = R.lambda.min; f = v / lambda; }
    } else {
      lambda = clamp(value, R.lambda.min, R.lambda.max);
      f = v / lambda;
      if (f > R.f.max) { f = R.f.max; lambda = v / f; }
      else if (f < R.f.min) { f = R.f.min; lambda = v / f; }
    }
    return { f: f, lambda: lambda };
  }

  function audible(f) { return 220 * (f / 0.25); }
  function gain(A) { return Math.min(GAIN_MAX, 0.04 + 0.2 * (A / 3)); }

  /* ── the scenes ── */
  var SCENES = ['travelling', 'pulses', 'wall', 'sources'];
  var STRING = { L: 6, dx: 0.1 };
  var PULSES = { v: 1.5, w: 0.45, xL: -1.8, xR: 7.8, run: 6.4, openAt: 1.6, aMin: -2, aMax: 2, step: 0.5, left: 2, right: 2 };
  var WALL = { v: 3, w: 0.45, x0: 1.2, aMin: -2.5, aMax: 2.5, step: 0.5, size: 1.5, images: 3 };
  var HARMONICS = { min: 1, max: 4, value: 1 };

  function gauss(u, w) { var q = u / w; return Math.exp(-q * q); }

  /* The right-going and the left-going pulse alone, and what is seen: their sum. */
  function pulsePartsAt(x, t, a1, a2) {
    var a = a1 * gauss(x - PULSES.xL - PULSES.v * t, PULSES.w);
    var b = a2 * gauss(x - PULSES.xR + PULSES.v * t, PULSES.w);
    return { a: a, b: b, sum: a + b };
  }
  function pulsesSum(x, t, a1, a2) { return pulsePartsAt(x, t, a1, a2).sum; }
  /* when they are on top of each other: the centres are the same point */
  function pulsesMeetTime() { return (PULSES.xR - PULSES.xL) / (2 * PULSES.v); }
  function pulsesMeetX() { return (PULSES.xL + PULSES.xR) / 2; }
  /* what kind of meeting this is, in words the page can use */
  function pulsesKind(a1, a2) {
    if (a1 === 0 && a2 === 0) return 'none';
    if (a1 === 0 || a2 === 0) return 'one';
    if (a1 > 0 && a2 > 0) return a1 === a2 ? 'crest-crest-equal' : 'crest-crest';
    if (a1 < 0 && a2 < 0) return a1 === a2 ? 'trough-trough-equal' : 'trough-trough';
    return Math.abs(a1) === Math.abs(a2) ? 'crest-trough-equal' : 'crest-trough';
  }
  /* the biggest the string is away from rest, over the whole line (sampled every 0.02 m) */
  function peakOf(fn) {
    var m = 0;
    for (var x = 0; x <= STRING.L + 1e-9; x += 0.02) { var y = Math.abs(fn(x)); if (y > m) m = y; }
    return m;
  }
  /* are the two on top of each other (both more than a tenth of their size at some point)? */
  function pulsesOverlap(t, a1, a2) {
    if (a1 === 0 || a2 === 0) return false;
    var lim = 0.1 * Math.min(Math.abs(a1), Math.abs(a2));
    return peakOf(function (x) { var q = pulsePartsAt(x, t, a1, a2); return Math.min(Math.abs(q.a), Math.abs(q.b)) > lim ? 1 : 0; }) > 0;
  }
  function pulsesFlatNow(t, a1, a2) {
    if (pulsesKind(a1, a2) !== 'crest-trough-equal' || !pulsesOverlap(t, a1, a2)) return false;
    return peakOf(function (x) { return pulsesSum(x, t, a1, a2); }) < 0.05 * Math.max(Math.abs(a1), Math.abs(a2));
  }

  function wallPulse(x, t, amp) {
    var y = 0, K = WALL.images, L = STRING.L, v = WALL.v;
    /* the string is as it was after one period 2L / v: take the time modulo it, so any number of runs gives the same picture
       (the images below, k = -3 to 3, only reach three runs) */
    var per = 2 * L / v;
    t = t - per * Math.floor(t / per);
    for (var k = -K; k <= K; k++) {
      y += gauss(x - v * t + 2 * k * L - WALL.x0, WALL.w) - gauss(-x - v * t + 2 * k * L - WALL.x0, WALL.w);
    }
    return amp * y;
  }
  function wallPeriod() { return 2 * STRING.L / WALL.v; }

  function harmonic(n) {
    var L = STRING.L, v = WALL.v, nodes = [], anti = [], i;
    for (i = 0; i <= n; i++) nodes.push(i * L / n);
    for (i = 0; i < n; i++) anti.push((i + 0.5) * L / n);
    var f = n * v / (2 * L);
    return { n: n, lambda: 2 * L / n, f: f, T: 1 / f, v: v, loops: n, nodeCount: n + 1, antinodeCount: n, nodes: nodes, antinodes: anti };
  }
  function standingPartsAtCycles(x, cycles, n, A) {
    var k = n * Math.PI / STRING.L, wt = TAU * cycles;
    var right = A * Math.sin(k * x - wt), left = A * Math.sin(k * x + wt);
    return { right: right, left: left, sum: right + left };
  }
  function standingAtCycles(x, cycles, n, A) { return standingPartsAtCycles(x, cycles, n, A).sum; }
  /* how far from rest the string goes at x (the most): 2 A |sin(n pi x / L)| */
  function standingEnvelope(x, n, A) { return 2 * A * Math.abs(Math.sin(n * Math.PI * x / STRING.L)); }

  /* ── two sources, seen from above ── */
  var SOURCES = {
    W: 6, H: 4, cx: 3, cy: 2, v: 0.5,
    d: { min: 0.5, max: 3, step: 0.1, value: 2 },
    lambda: { min: 0.5, max: 1.6, step: 0.1, value: 0.8 },
    q: { x: 4.2, y: 0.8, step: 0.05 },      // the marked point opens here
    window: 5,                              // hundredths of a wavelength within which a point 'adds' or 'cancels'
    nx: 300, ny: 200                        // the most cells a frame draws
  };
  function sourceAt(i, d) { return { x: SOURCES.cx + (i === 0 ? -d / 2 : d / 2), y: SOURCES.cy }; }
  function dist(x, y, s) { return Math.sqrt((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y)); }
  function sourceDistances(x, y, d) { return { r1: dist(x, y, sourceAt(0, d)), r2: dist(x, y, sourceAt(1, d)) }; }
  /* the two ripples alone and what is seen: their sum (each ripple is 1 unit at every distance) */
  function twoSourceParts(x, y, c, d, lambda) {
    var r = sourceDistances(x, y, d);
    var a = Math.cos(TAU * (r.r1 / lambda - c)), b = Math.cos(TAU * (r.r2 / lambda - c));
    return { a: a, b: b, sum: a + b };
  }
  function twoSourceSum(x, y, c, d, lambda) { return twoSourceParts(x, y, c, d, lambda).sum; }
  function pathDifference(x, y, d) { var r = sourceDistances(x, y, d); return r.r1 - r.r2; }
  /* the most the water at (x, y) ever moves from rest: 2 |cos(pi delta / lambda)| (0 where the ripples cancel, 2 where they add) */
  function swing(x, y, d, lambda) { return 2 * Math.abs(Math.cos(Math.PI * pathDifference(x, y, d) / lambda)); }
  /* its average of h squared over a cycle: 1 + cos(2 pi delta / lambda) (what a still picture of the pool can show) */
  function meanSquare(x, y, d, lambda) { return 1 + Math.cos(TAU * pathDifference(x, y, d) / lambda); }
  /* whole hundredths of a meter: the counts and the verdicts are made in integers, so no float decides a line */
  function cents(v) { return Math.round(v * 100); }
  /* the lines that can exist, as multiples of half a wavelength: adds at even j = 2m, cancels at odd j, each for j * lambda / 2 <= d */
  function bandCounts(d, lambda) {
    var dC = cents(d), lC = cents(lambda);
    var jMax = Math.floor(2 * dC / lC), m = Math.floor(jMax / 2), oddMax = jMax % 2 === 1 ? jMax : jMax - 1;
    var oddN = oddMax >= 1 ? (oddMax + 1) / 2 : 0;
    return { addsMax: m, adds: 2 * m + 1, cancelsMax: oddN, cancels: 2 * oddN, jMax: jMax };
  }
  /* each line: { kind: 'adds'|'cancels', j: signed half-wavelengths (delta = j lambda / 2), delta (m), ray: |delta| = d }, left to right */
  function bandList(d, lambda) {
    var dC = cents(d), lC = cents(lambda), jMax = Math.floor(2 * dC / lC), out = [];
    for (var j = -jMax; j <= jMax; j++) {
      out.push({ kind: j % 2 === 0 ? 'adds' : 'cancels', j: j, delta: j * lambda / 2, ray: Math.abs(j) * lC === 2 * dC });
    }
    return out;
  }
  /* A line as points (x, y) over the pool (0 to W, 0 to H), step 0.02 m: the hyperbola |r1 - r2| = |delta|, foci the sources */
  function bandPoints(band, d, step) {
    var st = step > 0 ? step : 0.02, pts = [], delta = band.delta, a = Math.abs(delta) / 2, sg = delta < 0 ? -1 : 1, y;
    var S = SOURCES, xMin = 0, xMax = S.W;
    if (band.ray) {
      var x0 = S.cx + sg * d / 2, x1 = sg < 0 ? 0 : S.W;
      for (var x = x0; sg < 0 ? x >= x1 - 1e-9 : x <= x1 + 1e-9; x += sg * st) pts.push({ x: x, y: S.cy });
      return pts;
    }
    if (a === 0) { for (y = 0; y <= S.H + 1e-9; y += st) pts.push({ x: S.cx, y: y }); return pts; }
    var b = Math.sqrt(d * d / 4 - a * a);
    for (y = 0; y <= S.H + 1e-9; y += st) {
      var px = S.cx + sg * a * Math.sqrt(1 + (y - S.cy) * (y - S.cy) / (b * b));
      if (px >= xMin - 1e-9 && px <= xMax + 1e-9) pts.push({ x: px, y: y });
    }
    return pts;
  }
  /* The numbers the page shows for a marked point, made from the SHOWN (rounded to a centimeter) distances, so a student who
     subtracts them and divides gets exactly what is shown. kind: 'adds' / 'cancels' within `window` hundredths of a wavelength. */
  function readPoint(x, y, d, lambda) {
    var r = sourceDistances(x, y, d), r1c = cents(r.r1), r2c = cents(r.r2), lC = cents(lambda);
    var drc = Math.abs(r1c - r2c), dwc = Math.round(100 * drc / lC);
    var f = dwc % 100, kind = (f <= SOURCES.window || f >= 100 - SOURCES.window) ? 'adds' : (Math.abs(f - 50) <= SOURCES.window ? 'cancels' : 'between');
    return { r1c: r1c, r2c: r2c, drc: drc, dwc: dwc, kind: kind, r1: r1c / 100, r2: r2c / 100, dr: drc / 100, dw: dwc / 100 };
  }

  /* A point of the 0.05 m grid, right of the middle line, whose SHOWN difference is j half-wavelengths (j >= 0) as nearly as the grid allows,
     and (among those) closest to height yWant: where the page puts P to show a line. null if j half-wavelengths is more than the spacing. */
  function pointOnLine(j, d, lambda, yWant, tol) {
    var slack = tol > 0 ? tol : 2;
    var dC = cents(d), lC = cents(lambda);
    if (j * lC > 2 * dC) return null;
    var best = null, bestScore = Infinity;
    for (var xi = 60; xi <= 110; xi++) {
      for (var yi = 6; yi <= 74; yi++) {
        var x = xi * 0.05, y = yi * 0.05, r = readPoint(x, y, d, lambda);
        var score = Math.max(0, Math.abs(r.dwc - j * 50) - slack) * 1000 + Math.abs(y - yWant) * 10 + Math.abs(r.dwc - j * 50) * 0.05 + Math.abs(x - SOURCES.cx - 0.5) * 0.01;
        if (score < bestScore) { bestScore = score; best = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, read: r }; }
      }
    }
    return best;
  }

  /* The four points A to D of the printed sheet: one on the middle line (adds), one a quarter or a half wavelength off a line (in between), one on the first
     line where the ripples cancel and one on the second line where they add, each as near as the 0.05 m grid allows to its target; where a line cannot exist
     (the sources too close for it) the point is another in-between one. Their ORDER (and side of the pool) turns with the settings, so a sheet's answers do not
     run in the same order every time, and none of the four orders alternates (x, y, x, y). Each is { label, x, y, read, want }. */
  var SHEET_ORDERS = [[0, 1, 2, 3], [2, 3, 0, 1], [1, 0, 3, 2], [3, 2, 1, 0]];
  function sheetPoints(d, lambda) {
    var dC = cents(d), lC = cents(lambda);
    var has = function (j) { return j * lC <= 2 * dC; };
    var t = [{ j: 0, y: 0.8, side: 1 }, { j: 0.5, y: 1.5, side: 1 }, { j: has(1) ? 1 : 0.25, y: 3.3, side: -1 }, { j: has(2) ? 2 : 0.5, y: 2.7, side: 1 }];
    var made = t.map(function (q) {
      var P = pointOnLine(q.j, d, lambda, q.y, q.j % 1 === 0 ? 2 : (q.j === 0.5 ? 10 : 5));
      var x = q.side > 0 || q.j === 0 ? P.x : Math.round((SOURCES.W - P.x) * 100) / 100;
      return { x: x, y: P.y, read: readPoint(x, P.y, d, lambda), want: q.j };
    });
    var order = SHEET_ORDERS[(cents(d) / 10 * 7 + lC / 10 * 3) % 4];
    return order.map(function (k, i) { var m = made[k]; return { label: 'ABCD'.charAt(i), x: m.x, y: m.y, read: m.read, want: m.want }; });
  }

  /* One run of a scene, in seconds: what `cycles` counts. */
  function sceneSeconds(scene, wmode, n) {
    if (scene === 'pulses') return PULSES.run;
    if (scene === 'sources') return 1 / (SOURCES.v / (n > 0 ? n : SOURCES.lambda.value));
    if (scene === 'wall') return wmode === 'standing' ? harmonic(n).T : wallPeriod();
    return 0;
  }

  global.WaveModel = {
    SCENES: SCENES, STRING: STRING, PULSES: PULSES, WALL: WALL, HARMONICS: HARMONICS,
    pulsePartsAt: pulsePartsAt, pulsesSum: pulsesSum, pulsesMeetTime: pulsesMeetTime, pulsesMeetX: pulsesMeetX,
    pulsesKind: pulsesKind, pulsesFlatNow: pulsesFlatNow, pulsesOverlap: pulsesOverlap,
    wallPulse: wallPulse, wallPeriod: wallPeriod,
    SOURCES: SOURCES, sourceAt: sourceAt, sourceDistances: sourceDistances, twoSourceParts: twoSourceParts, twoSourceSum: twoSourceSum,
    pathDifference: pathDifference, swing: swing, meanSquare: meanSquare, bandCounts: bandCounts, bandList: bandList, bandPoints: bandPoints, readPoint: readPoint, pointOnLine: pointOnLine, sheetPoints: sheetPoints,
    harmonic: harmonic, standingPartsAtCycles: standingPartsAtCycles, standingAtCycles: standingAtCycles,
    standingEnvelope: standingEnvelope, sceneSeconds: sceneSeconds,
    A0: A0, RANGES: RANGES, D_MAX: D_MAX, GAIN_MAX: GAIN_MAX,
    speed: speed, period: period,
    displacement: displacement, displacementAtCycles: displacementAtCycles,
    longShift: longShift, longPosition: longPosition, longPositionAtCycles: longPositionAtCycles,
    centres: centres, crests: crests,
    energyIndex: energyIndex,
    lambdaFromF: lambdaFromF, fFromLambda: fFromLambda, linked: linked,
    audible: audible, gain: gain
  };
})(typeof window !== 'undefined' ? window : this);
