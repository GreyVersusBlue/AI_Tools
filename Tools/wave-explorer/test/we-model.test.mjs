// we-model.test.mjs — WaveModel (Tools/wave-explorer/we-model.js), 114 Wave Explorer (S05, AI-162).
// The spec's "Done when" for the model: speed(0.5, 2) = 1, speed(1, 2) = 2; with A = 1, f = 0.5,
// lambda = 4, y(0, 0.5) = -1 and y(1, 0) = 1 to 1e-9; period(0.25) = 4; energyIndex(3, 1.5) = 4;
// linked lambdaFromF(1, 2) = 2 and lambdaFromF(2, 2) = 1; audible(0.25) = 220 and audible(2) = 1760;
// the gain never over 0.25; the longitudinal shift never over 0.15 lambda. Then: dots never cross,
// the same-medium move holds v at the slider ends, and where compressions and crests are. Then each
// rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/wave-explorer/test/we-model.test.mjs   (npm run test:wave-explorer)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/wave-explorer/we-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.WaveModel;
}

const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(W) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // speed and period
  eq([W.speed(0.5, 2), W.speed(1, 2)], [1, 2], 'speed(0.5, 2) = 1 and speed(1, 2) = 2');
  eq(W.period(0.25), 4, 'period(0.25) = 4');
  eq(W.period(2), 0.5, 'period(2) = 0.5');

  // the travelling wave, A = 1, f = 0.5, lambda = 4
  ok(near(W.displacement(0, 0.5, 1, 0.5, 4), -1, 1e-9), 'y(0, 0.5) = -1: ' + W.displacement(0, 0.5, 1, 0.5, 4));
  ok(near(W.displacement(1, 0, 1, 0.5, 4), 1, 1e-9), 'y(1, 0) = 1: ' + W.displacement(1, 0, 1, 0.5, 4));
  ok(near(W.displacement(0, 0, 1, 0.5, 4), 0, 1e-9), 'y(0, 0) = 0');
  // it moves right: the crest at x = 1 when t = 0 is at x = 1 + v t later
  ok(near(W.displacement(1 + 2 * 0.7, 0.7, 1, 0.5, 4), 1, 1e-9), 'the crest moves right at v = f lambda');
  ok(near(W.displacement(2.3, 1.3, 2.5, 0.75, 1.7), W.displacementAtCycles(2.3, 0.75 * 1.3, 2.5, 1.7), 1e-12), 'displacement is displacementAtCycles at cycles = f t');
  ok(near(W.displacement(0.4, 0, 1, 0.5, 2), W.displacement(0.4, 2, 1, 0.5, 2), 1e-9), 'one period later the dot is back where it was');

  // energy
  eq(W.energyIndex(3, 1.5), 4, 'energyIndex(3, 1.5) = 4');
  eq(W.energyIndex(1.5), 1, 'energyIndex(1.5) = 1 at the default A0');
  eq(W.A0, 1.5, 'A0 is 1.5');

  // same medium
  eq([W.lambdaFromF(1, 2), W.lambdaFromF(2, 2)], [2, 1], 'lambdaFromF(1, 2) = 2 and lambdaFromF(2, 2) = 1');
  eq(W.fFromLambda(4, 2), 0.5, 'fFromLambda(4, 2) = 0.5');
  eq(W.linked('f', 1, 2), { f: 1, lambda: 2 }, 'linked: v = 2, f to 1 gives lambda 2');
  eq(W.linked('lambda', 1, 2), { f: 2, lambda: 1 }, 'linked: v = 2, lambda to 1 gives f 2');
  const top = W.linked('f', 0.25, 2);           // lambda would be 8: it stops at 4 and f follows
  eq(top, { f: 0.5, lambda: 4 }, 'linked: lambda stops at its top end and f is worked back');
  const low = W.linked('lambda', 0.5, 2);       // f would be 4: it stops at 2
  eq(low, { f: 2, lambda: 1 }, 'linked: f stops at its top end and lambda is worked back');
  for (const v of [0.125, 0.5, 1, 2, 3.3, 8]) {
    for (const [which, val] of [['f', 0.25], ['f', 0.6], ['f', 2], ['lambda', 0.5], ['lambda', 2.7], ['lambda', 4]]) {
      const r = W.linked(which, val, v);
      const inRange = r.f >= 0.25 - 1e-9 && r.f <= 2 + 1e-9 && r.lambda >= 0.5 - 1e-9 && r.lambda <= 4 + 1e-9;
      const reachable = v >= 0.25 * 0.5 - 1e-9 && v <= 2 * 4 + 1e-9;
      if (reachable) ok(inRange && near(r.f * r.lambda, v, 1e-9), `linked keeps v = ${v} with both in range (${which} ${val} gave f ${r.f}, lambda ${r.lambda})`);
    }
  }

  // the tone
  eq([W.audible(0.25), W.audible(2)], [220, 1760], 'audible(0.25) = 220 and audible(2) = 1760');
  eq(W.audible(0.5), 440, 'audible(0.5) = 440');
  let gmax = 0;
  for (let a = 0; a <= 10; a += 0.05) gmax = Math.max(gmax, W.gain(a));
  ok(gmax <= 0.25 + 1e-12, 'the gain is never over 0.25: ' + gmax);
  ok(near(W.gain(0.5), 0.04 + 0.2 / 6, 1e-12) && near(W.gain(3), 0.24, 1e-12), 'gain is 0.04 + 0.2 (A / 3)');

  // longitudinal: the shift never over 0.15 lambda, and the dots never cross
  let worst = 0, crossed = false;
  for (let A = 0.5; A <= 3 + 1e-9; A += 0.1) {
    for (let lambda = 0.5; lambda <= 4 + 1e-9; lambda += 0.1) {
      for (let c = 0; c < 1; c += 0.05) {
        let prev = -Infinity;
        for (let i = 0; i < 60; i++) {
          const x0 = i * 0.1, x = W.longPositionAtCycles(x0, c, A, lambda);
          worst = Math.max(worst, Math.abs(x - x0) / lambda);
          if (x <= prev) crossed = true;
          prev = x;
        }
      }
    }
  }
  ok(worst <= 0.15 + 1e-12, 'the longitudinal shift is never over 0.15 lambda: ' + worst.toFixed(4));
  ok(!crossed, 'the dots never cross in the longitudinal view');
  ok(Math.abs(W.longShift(3, 2) - 0.15) < 1e-12 && W.longShift(3, 0.5) === 0.15 * 0.5, 'longShift is 0.05 A metres, held to 0.15 lambda');
  eq(W.longShift(1.5, 2), W.longShift(1.5, 4), 'longShift does not grow with the wavelength');
  ok(W.longShift(1, 2) < W.longShift(2, 2), 'longShift grows with the amplitude');
  ok(near(W.longPosition(1.3, 0.4, 1.5, 0.5, 2), W.longPositionAtCycles(1.3, 0.2, 1.5, 2), 1e-12), 'longPosition is longPositionAtCycles at cycles = f t');

  // compressions (phase pi) and rarefactions (phase 0), crests (phase pi/2)
  const cs = W.centres(0, 2, 5.9);
  eq(cs.rarefactions.map(x => +x.toFixed(6)), [0, 2, 4], 'rarefactions at 0, 2, 4 (lambda 2, cycles 0)');
  eq(cs.compressions.map(x => +x.toFixed(6)), [1, 3, 5], 'compressions at 1, 3, 5');
  const crowd = x => { // spacing of the neighbours either side: smaller at a compression
    const L = W.longPositionAtCycles(x - 0.05, 0, 1.5, 2), Rt = W.longPositionAtCycles(x + 0.05, 0, 1.5, 2);
    return Rt - L;
  };
  ok(crowd(1) < 0.1 && crowd(2) > 0.1, `dots crowd at a compression (${crowd(1).toFixed(4)}) and spread at a rarefaction (${crowd(2).toFixed(4)})`);
  eq(W.crests(0, 4, 5.9).map(x => +x.toFixed(6)), [1, 5], 'crests at 1 and 5 for lambda 4');
  ok(W.crests(0.3, 2, 5.9).every(x => near(W.displacementAtCycles(x, 0.3, 1, 2), 1, 1e-9)), 'every crest is a highest point');
  ok(W.centres(0.25, 2, 5.9).compressions.every(x => near(Math.cos(2 * Math.PI * (x / 2 - 0.25)), -1, 1e-9)), 'every compression is at phase pi');

  // the ranges are the spec's
  eq(W.RANGES, { A: { min: 0.5, max: 3, step: 0.1, value: 1.5 }, f: { min: 0.25, max: 2, step: 0.05, value: 0.5 }, lambda: { min: 0.5, max: 4, step: 0.1, value: 2 } }, 'the slider ranges and defaults');
  return bad;
}

let failed = 0;
const real = check(load());
real.forEach(m => console.log('  FAIL ' + m));
failed += real.length;

const MUTANTS = [
  ['speed is f / lambda', s => s.replace('return f * lambda;', 'return f / lambda;')],
  ['the wave moves left', s => s.replace('x / lambda - cycles', 'x / lambda + cycles')],
  ['the energy is linear', s => s.replace('Math.pow(A / (A0given || A0), 2)', 'A / (A0given || A0)')],
  ['the shift has no ceiling', s => s.replace('Math.min(D_PER_A * A, D_MAX * lambda)', '(D_PER_A * A * 1.6)')],
  ['the gain has no cap', s => s.replace('Math.min(GAIN_MAX, 0.04 + 0.2 * (A / 3))', '0.04 + 0.4 * (A / 3)')],
  ['the pitch is not scaled', s => s.replace('220 * (f / 0.25)', '220 * f')],
  ['linked does not stop at the end', s => s.replace('if (lambda > R.lambda.max) {', 'if (false) {')],
  ['compressions at phase 0', s => s.replace('c = lambda * (frac + n + 0.5)', 'c = lambda * (frac + n)')],
  ['period is f', s => s.replace('return 1 / f;', 'return f;')]
];
for (const [name, fn] of MUTANTS) {
  const got = check(load(fn));
  if (got.length === 0) { failed++; console.log('  FAIL the mutant "' + name + '" passed every rule'); }
}

if (failed) { console.log(`we-model: ${failed} failure(s)`); process.exit(1); }
console.log(`we-model: all rules pass, and all ${MUTANTS.length} mutants are caught`);
