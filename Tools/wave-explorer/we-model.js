/* we-model.js — the arithmetic of 114 Wave Explorer (improvement list S05, AI-162).
   `window.WaveModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/wave-explorer/test/we-model.test.mjs (npm run test:wave-explorer).

   A travelling wave moving right along a line of dots (the medium):

       y(x, t) = A sin(2 pi (x / lambda - f t))      transverse: each dot moves up and down
       x'(x0, t) = x0 + D sin(2 pi (x0 / lambda - f t))   longitudinal: each dot moves back
                                                     and forth along the line

       v = f lambda      the wave speed, metres per second
       T = 1 / f         the period, seconds

   The page keeps the wave's phase as cycles elapsed (`cycles`, f t summed step by step), not
   as f times the clock, so a frequency change mid-run does not make the dots jump; the
   `*AtCycles` functions take that, and `displacement(x, t, A, f, lambda)` is the textbook
   form (it is `displacementAtCycles(x, f t, ...)`).

   The longitudinal display shift D: 0.05 A metres (exaggerated so it shows), the same at every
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
   Gain 0.04 + 0.2 (A / 3), never over 0.25. */
(function (global) {
  'use strict';

  var TAU = 2 * Math.PI;
  var A0 = 1.5;
  var RANGES = {
    A: { min: 0.5, max: 3, step: 0.1, value: 1.5 },
    f: { min: 0.25, max: 2, step: 0.05, value: 0.5 },
    lambda: { min: 0.5, max: 4, step: 0.1, value: 2 }
  };
  var D_PER_A = 0.05;        // longitudinal shift per unit of amplitude, in metres
  var D_MAX = 0.15;          // the ceiling, in wavelengths
  var GAIN_MAX = 0.25;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function speed(f, lambda) { return f * lambda; }
  function period(f) { return 1 / f; }

  /* The phase angle (radians) at position x after `cycles` cycles. */
  function phaseAt(x, cycles, lambda) { return TAU * (x / lambda - cycles); }

  function displacementAtCycles(x, cycles, A, lambda) { return A * Math.sin(phaseAt(x, cycles, lambda)); }
  function displacement(x, t, A, f, lambda) { return displacementAtCycles(x, f * t, A, lambda); }

  /* The longitudinal display shift, metres: 0.05 A, never over 0.15 lambda. */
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

  global.WaveModel = {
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
