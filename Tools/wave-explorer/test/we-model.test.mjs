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
  /* the unmutated model runs in this realm (a vm context is ten times slower, and the 312 settings of the words' rules would take minutes);
     a mutant runs in its own context, which is enough to be caught */
  if (!mutate) { const w = {}; new Function('window', src)(w); return w.WaveModel; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.WaveModel;
}

const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(W, heavy) {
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

  // ── the scenes (WS17 part 1, AI-496): tested against first principles, not against themselves ──
  const L = W.STRING.L, P = W.PULSES;
  const xs = []; for (let x = 0; x <= L + 1e-9; x += 0.1) xs.push(x);
  const wave2 = (f, x, t, v, h = 1e-3) => ((f(x, t + h) - 2 * f(x, t) + f(x, t - h)) / (h * h)) - v * v * ((f(x + h, t) - 2 * f(x, t) + f(x - h, t)) / (h * h));
  // two pulses: the curve is the exact sum, at every point and time, whatever the two sizes
  let sumErr = 0, linErr = 0;
  for (const [a1, a2] of [[1.5, 1.5], [1.5, -1.5], [2, -1], [-2.5, 0.5], [0, 1], [1, 0]]) {
    for (let t = 0; t <= 6.4; t += 0.13) for (const x of xs) {
      const p = W.pulsePartsAt(x, t, a1, a2);
      const ra = a1 * Math.exp(-(((x - P.xL - 1.5 * t) / 0.45) ** 2)), rb = a2 * Math.exp(-(((x - P.xR + 1.5 * t) / 0.45) ** 2));
      sumErr = Math.max(sumErr, Math.abs(p.sum - (ra + rb)), Math.abs(p.a - ra), Math.abs(p.b - rb));
      linErr = Math.max(linErr, Math.abs(W.pulsesSum(x, t, a1, a2) - (W.pulsesSum(x, t, a1, 0) + W.pulsesSum(x, t, 0, a2))));
    }
  }
  ok(sumErr < 1e-12, 'the pulses curve is the sum of the two pulses at every point and time: ' + sumErr);
  ok(linErr < 1e-12, 'superposition is linear: the sum of (a1, a2) is the sum of (a1, 0) and (0, a2): ' + linErr);
  ok(near(W.pulsesMeetTime(), 3.2, 1e-12) && near(W.pulsesMeetX(), 3, 1e-12) && near(W.pulsesMeetTime() * 2, P.run, 1e-12), 'the pulses meet at 3.2 s at 3 m, half way through the 6.4 s run');
  const tm = W.pulsesMeetTime();
  ok(near(W.pulsesSum(3, tm, 1.5, 1.5), 3, 1e-12), 'crest + crest: 3.0 where they meet (twice one crest)');
  ok(near(W.pulsesSum(3, tm, 1.5, -1.5), 0, 1e-12) && xs.every(x => Math.abs(W.pulsesSum(x, tm, 1.5, -1.5)) < 1e-12), 'crest + equal trough: flat everywhere at the meeting moment');
  ok(near(W.pulsesSum(3, tm, 2, -1), 1, 1e-12), 'unequal: 2 + (-1) = 1 where they meet');
  ok(W.pulsesFlatNow(tm, 1.5, -1.5) && !W.pulsesFlatNow(tm, 2, -1) && !W.pulsesFlatNow(tm, 1.5, 1.5) && !W.pulsesFlatNow(0, 1.5, -1.5) && !W.pulsesFlatNow(tm + 0.5, 1.5, -1.5), 'flat only at the moment an equal crest and trough overlap');
  ok(W.pulsesFlatNow(tm - 0.005, 1.5, -1.5), 'and a hair either side still counts as flat');
  ok(W.pulsesOverlap(tm + 0.3, 1.5, -1.5) && !W.pulsesFlatNow(tm + 0.3, 1.5, -1.5), 'a third of a second later they still overlap but it is not flat');
  ok(!W.pulsesOverlap(0, 1.5, 1.5) && W.pulsesOverlap(tm, 1.5, 1.5) && !W.pulsesOverlap(tm, 0, 1.5) && !W.pulsesOverlap(P.run, 2, 2) && W.pulsesOverlap(tm - 0.4, 2, -1), 'the pulses overlap around the meeting and not at the start or the end');
  eq([W.pulsesKind(1.5, 1.5), W.pulsesKind(1.5, -1.5), W.pulsesKind(2, -1), W.pulsesKind(-1, -2), W.pulsesKind(0, 1), W.pulsesKind(0, 0)], ['crest-crest-equal', 'crest-trough-equal', 'crest-trough', 'trough-trough', 'one', 'none'], 'pulsesKind names the meeting');
  // after passing, each has its old shape, size and speed: the left pulse alone, late, is the early one moved on by v t
  let passErr = 0;
  for (const x of xs) {
    const early = W.pulsePartsAt(x, 0, 1.5, -1).a, late = W.pulsePartsAt(x + 1.5 * 2.5, 2.5, 1.5, -1).a;
    passErr = Math.max(passErr, Math.abs(early - late));
    const e2 = W.pulsePartsAt(x, 0, 1.5, -1).b, l2 = W.pulsePartsAt(x - 1.5 * 2.5, 2.5, 1.5, -1).b;
    passErr = Math.max(passErr, Math.abs(e2 - l2));
  }
  ok(passErr < 1e-12, 'each pulse alone is the same shape, size and speed before and after the meeting: ' + passErr);
  { // well after: the string shows the right pulse's size at its own place (nothing was lost or changed)
    const xa = P.xL + 1.5 * P.run, xb = P.xR - 1.5 * P.run;
    const t2 = W.pulsesMeetTime() + 1.2, a = P.xL + 1.5 * t2, b = P.xR - 1.5 * t2;
    ok(near(W.pulsesSum(a, t2, 2, -1), 2, 1e-3) && near(W.pulsesSum(b, t2, 2, -1), -1, 1e-3), 'after passing: the string is 2 where the left pulse is and -1 where the right is: ' + W.pulsesSum(a, t2, 2, -1).toFixed(4) + ', ' + W.pulsesSum(b, t2, 2, -1).toFixed(4));
    ok(xa > L + 1 && xb < -1, 'and by the end of the run both have left the picture, and at its start they are outside it');
    ok(Math.abs(W.pulsesSum(0, 0, 2, 2)) < 1e-3 && Math.abs(W.pulsesSum(L, 0, 2, 2)) < 1e-3 && Math.abs(W.pulsesSum(0, P.run, 2, 2)) < 1e-3 && Math.abs(W.pulsesSum(L, P.run, 2, 2)) < 1e-3, 'so the string at the picture\'s edges is flat at the start and the end of the run: a wrap does not jump');
  }
  // the wall string is periodic for ever: any number of runs on gives the same string (the images reach only three runs)
  { let worstRun = 0;
    for (const k of [1, 3, 4, 10, 1000, 1e6]) for (let t = 0; t < 4; t += 0.37) for (const x of xs) worstRun = Math.max(worstRun, Math.abs(W.wallPulse(x, t + 4 * k, 1.5) - W.wallPulse(x, t, 1.5)));
    ok(worstRun < 1e-6, 'the wall pulse is the same after 1, 3, 4, 10, 1000 and a million runs: ' + worstRun);
    ok(Math.max(...xs.map(x => Math.abs(W.wallPulse(x, 4 * 1000 + 1.1, 1.5)))) > 1.3, 'and is still a full-size pulse after 1000 runs'); }
  // each pulse obeys the wave equation with its own speed (finite differences)
  let weqErr = 0;
  for (const t of [0.3, 0.9, 1.7]) for (const x of [1.4, 2.2, 3.1, 4.4]) weqErr = Math.max(weqErr, Math.abs(wave2((xx, tt) => W.pulsesSum(xx, tt, 1.5, -2), x, t, 1.5)));
  ok(weqErr < 5e-3, 'the sum of the pulses satisfies y_tt = v^2 y_xx at v = 1.5: ' + weqErr);
  eq([P.v, P.run], [1.5, 6.4], 'pulse speed 1.5 m/s, a run of 6.4 s');
  // the wall: fixed ends never move; the pulse comes back upside down; the wave equation holds; period 2L/v
  let endErr = 0;
  for (let t = 0; t <= 8; t += 0.07) { endErr = Math.max(endErr, Math.abs(W.wallPulse(0, t, 1.5)), Math.abs(W.wallPulse(L, t, 1.5)), Math.abs(W.wallPulse(0, t, -2)), Math.abs(W.wallPulse(L, t, -2))); }
  ok(endErr < 1e-12, 'the wall points never move: ' + endErr);
  ok(near(W.wallPeriod(), 4, 1e-12), 'the wall period 2 L / v = 4 s');
  let perErr = 0;
  for (let t = 0; t < 4; t += 0.31) for (const x of xs) perErr = Math.max(perErr, Math.abs(W.wallPulse(x, t, 1.5) - W.wallPulse(x, t + 4, 1.5)));
  ok(perErr < 1e-12, 'after 2 L / v the string is as it was: ' + perErr);
  { // the incident crest (at 1.2 + 3 t) and its upside-down return: the same size and shape, mirrored through the wall
    const tb = (L - 1.2) / 3;               // the crest reaches the wall
    const before = W.wallPulse(L - 1.0, tb - 1 / 3, 1.5), after = W.wallPulse(L - 1.0, tb + 1 / 3, 1.5);
    ok(near(before, 1.5, 1e-3), 'a crest is 1 m short of the wall, a third of a second before it arrives: ' + before.toFixed(4));
    ok(near(after, -before, 1e-9), 'and the trough 1 m back from the wall a third of a second after has exactly the opposite height: ' + after.toFixed(4));
    ok(Math.abs(W.wallPulse(L - 0.5, tb, 1.5)) < 1e-6 && Math.abs(W.wallPulse(L, tb, 1.5)) < 1e-12, 'at the moment the crest reaches the wall the string beside it is flat (the crest and its upside-down image cancel) and the wall point is at 0');
    ok(W.wallPulse(L - 1.0, tb + 1 / 3, -1.5) > 1.4, 'a trough sent in comes back a crest');
  }
  let weq2 = 0;
  for (const t of [0.3, 1.1, 1.67, 2.9, 3.7]) for (const x of [0.4, 1.3, 2.2, 5.1, 5.7]) weq2 = Math.max(weq2, Math.abs(wave2((xx, tt) => W.wallPulse(xx, tt, 1.5), x, t, 3)));
  ok(weq2 < 2e-2, 'the wall pulse satisfies y_tt = v^2 y_xx at v = 3: ' + weq2);
  // standing waves: nodes, antinodes, wavelength 2L/n, frequency n f1, f x lambda = v
  for (let n = 1; n <= 4; n++) {
    const h = W.harmonic(n);
    ok(near(h.lambda, 2 * L / n, 1e-12) && near(h.f, n * 0.25, 1e-12) && near(h.f * h.lambda, 3, 1e-12) && near(h.T * h.f, 1, 1e-12), `harmonic ${n}: wavelength 2L/n, f = n f1 (${h.f}), f x lambda = 3 m/s`);
    eq([h.loops, h.nodeCount, h.antinodeCount, h.nodes.length, h.antinodes.length], [n, n + 1, n, n + 1, n], `harmonic ${n}: ${n} loops, ${n + 1} nodes, ${n} antinodes`);
    ok(near(h.nodes[0], 0, 1e-12) && near(h.nodes[n], L, 1e-12), `harmonic ${n}: nodes at both ends`);
    let still = 0, closed = 0, bounds = 0;
    for (let c = 0; c < 1; c += 0.0625) {
      h.nodes.forEach(x => { still = Math.max(still, Math.abs(W.standingAtCycles(x, c, n, 1.5))); });
      for (const x of xs) { closed = Math.max(closed, Math.abs(W.standingAtCycles(x, c, n, 1.5) - 2 * 1.5 * Math.sin(n * Math.PI * x / L) * Math.cos(2 * Math.PI * c))); bounds = Math.max(bounds, Math.abs(W.standingAtCycles(x, c, n, 1.5)) - W.standingEnvelope(x, n, 1.5)); }
    }
    ok(still < 1e-12, `harmonic ${n}: every node stays still at every moment: ${still}`);
    ok(closed < 1e-12, `harmonic ${n}: the sum of the two travelling waves is 2A sin(n pi x / L) cos(2 pi f t): ${closed}`);
    ok(bounds < 1e-12, `harmonic ${n}: the string is never beyond its envelope`);
    h.antinodes.forEach(x => ok(near(W.standingEnvelope(x, n, 1.5), 3, 1e-12) && near(Math.abs(W.standingAtCycles(x, 0, n, 1.5)), 3, 1e-12), `harmonic ${n}: an antinode at ${x} swings by 2A = 3`));
    // the two travelling waves each have amplitude A and the sum is exactly right + left, with the right one going right
    const q = W.standingPartsAtCycles(1.1, 0.2, n, 1.5);
    ok(near(q.sum, q.right + q.left, 1e-15) && Math.max(Math.abs(q.right), Math.abs(q.left)) <= 1.5 + 1e-12, `harmonic ${n}: the sum is right + left, each no more than A`);
    const k = n * Math.PI / L, vph = 3;   // a crest of `right` moves right at v: right(x + v dt, t + dt) = right(x, t)
    const r0 = W.standingPartsAtCycles(1.1, 0.2, n, 1.5).right, r1 = W.standingPartsAtCycles(1.1 + vph * 0.05, 0.2 + h.f * 0.05, n, 1.5).right;
    ok(near(r0, r1, 1e-9), `harmonic ${n}: the right-going part moves right at v`);
    const l0 = W.standingPartsAtCycles(1.1, 0.2, n, 1.5).left, l1 = W.standingPartsAtCycles(1.1 - vph * 0.05, 0.2 + h.f * 0.05, n, 1.5).left;
    ok(near(l0, l1, 1e-9), `harmonic ${n}: the left-going part moves left at v (k = ${k.toFixed(3)})`);
    let w3 = 0;
    for (const t of [0.2, 0.7]) for (const x of [0.5, 1.7, 3.3, 5.2]) w3 = Math.max(w3, Math.abs(wave2((xx, tt) => W.standingAtCycles(xx, tt * h.f, n, 1.5), x, t, 3, 1e-3)));
    ok(w3 < 5e-2, `harmonic ${n}: satisfies y_tt = v^2 y_xx: ${w3}`);
  }
  eq([W.harmonic(1).f, W.harmonic(2).f / W.harmonic(1).f, W.harmonic(3).f / W.harmonic(1).f, W.harmonic(4).f / W.harmonic(1).f], [0.25, 2, 3, 4], 'frequency is n times the first');
  eq([W.sceneSeconds('pulses'), W.sceneSeconds('wall', 'pulse', 1), W.sceneSeconds('wall', 'standing', 2), W.sceneSeconds('wall', 'standing', 4), W.sceneSeconds('travelling')], [6.4, 4, 2, 1, 0], 'one run of each scene');
  eq([W.SCENES, W.HARMONICS.min, W.HARMONICS.max], [['travelling', 'pulses', 'wall', 'sources', 'spectrum'], 1, 4], 'five scenes; harmonics 1 to 4 only');
  // the travelling wave is untouched by all of this
  ok(near(W.displacement(0, 0.5, 1, 0.5, 4), -1, 1e-9), 'the travelling wave is as it was');
  // ── two sources, from above (AI-498): first principles, not the model's own words ──
  {
    const D = (x1, y1, x2, y2) => Math.hypot(x1 - x2, y1 - y2);
    // the picture's height is the exact sum of two circular waves, written out here from the coordinates
    let worst = 0;
    for (let i = 0; i < 400; i++) {
      const x = (i * 37 % 600) / 100, y = (i * 91 % 400) / 100, c = (i * 13 % 100) / 100, d = 0.5 + (i % 26) / 10, lam = 0.5 + (i % 12) / 10;
      const r1 = D(x, y, 3 - d / 2, 2), r2 = D(x, y, 3 + d / 2, 2);
      const want = Math.cos(2 * Math.PI * (r1 / lam - c)) + Math.cos(2 * Math.PI * (r2 / lam - c));
      worst = Math.max(worst, Math.abs(W.twoSourceSum(x, y, c, d, lam) - want));
      const q = W.twoSourceParts(x, y, c, d, lam);
      worst = Math.max(worst, Math.abs(q.a + q.b - q.sum));
    }
    ok(worst < 1e-9, 'the two-source height is the sum of the two circular waves: ' + worst);
    ok(near(W.sourceAt(0, 2).x, 2, 1e-12) && near(W.sourceAt(1, 2).x, 4, 1e-12) && W.sourceAt(0, 2).y === 2, 'the sources sit either side of the middle, 3 m across, 2 m up');
    // the swing over a whole cycle, found by looking at 64 moments, is 2 |cos(pi delta / lambda)|
    const envelope = (x, y, d, lam) => { let m = 0; for (let k = 0; k < 64; k++) m = Math.max(m, Math.abs(W.twoSourceSum(x, y, k / 64, d, lam))); return m; };
    let envWorst = 0;
    for (let i = 0; i < 300; i++) {
      const x = (i * 53 % 600) / 100, y = (i * 29 % 400) / 100, d = 0.5 + (i % 26) / 10, lam = 0.5 + (i % 12) / 10;
      envWorst = Math.max(envWorst, Math.abs(envelope(x, y, d, lam) - W.swing(x, y, d, lam)));
    }
    ok(envWorst < 0.03, 'the most the water moves is 2 |cos(pi delta / lambda)| (found by looking at 64 moments): ' + envWorst);
    ok(near(W.meanSquare(1, 1, 2, 0.8), (() => { let t = 0; for (let k = 0; k < 400; k++) t += W.twoSourceSum(1, 1, k / 400, 2, 0.8) ** 2; return t / 400; })(), 1e-6), 'the average of h squared over a cycle is 1 + cos(2 pi delta / lambda)');
    // the line halfway between always adds, at every spacing and wavelength
    let mid = 0;
    for (let d = 0.5; d <= 3.0001; d += 0.1) for (let lam = 0.5; lam <= 1.6001; lam += 0.1) for (const y of [0, 0.7, 2, 3.9]) mid = Math.max(mid, Math.abs(envelope(3, y, d, lam) - 2));
    ok(mid < 0.01, 'the line halfway between the sources adds (swing 2) at every setting: ' + mid);
    // every line drawn is where the path difference is what it says, adds lines swing 2, cancels lines swing 0, and
    // the counts are what the spacing and the wavelength allow (from the slider grid, in tenths, and from the pool itself)
    let lines = 0, lineBad = 0, countBad = '', pts = 0;
    for (let dT = 5; dT <= 30; dT++) {
      for (let lT = 5; lT <= 16; lT++) {
        const d = dT / 10, lam = lT / 10;
        const list = W.bandList(d, lam), cnt = W.bandCounts(d, lam);
        // first principles: the path difference runs from -d to d (triangle inequality, reached on the line through the sources),
        // so m lambda is possible if and only if |m| lambda <= d, and (m + 1/2) lambda if and only if |m + 1/2| lambda <= d
        let addsWant = 0, cancWant = 0;
        for (let m = -40; m <= 40; m++) { if (Math.abs(m) * lT <= dT) addsWant++; if (Math.abs(2 * m + 1) * lT <= 2 * dT) cancWant++; }
        if (cnt.adds !== addsWant || cnt.cancels !== cancWant) countBad += ` d=${d} lambda=${lam}: ${cnt.adds}/${cnt.cancels} want ${addsWant}/${cancWant};`;
        if (list.filter(b => b.kind === 'adds').length !== addsWant || list.filter(b => b.kind === 'cancels').length !== cancWant) countBad += ` list d=${d} lambda=${lam};`;
        // no point of the pool has a path difference beyond d; the lines at d are the rays on the line through the sources
        let maxDelta = 0;
        for (let i = 0; i <= 60; i += 3) for (let j = 0; j <= 40; j += 4) maxDelta = Math.max(maxDelta, Math.abs(W.pathDifference(i / 10, j / 10, d)));
        if (maxDelta > d + 1e-9) countBad += ` reach d=${d};`;
        list.forEach(b => {
          const line = W.bandPoints(b, d, 0.02);
          lines++;
          if (line.length < 10) { lineBad++; return; }
          for (let k = 0; k < line.length; k += 7) {
            pts++;
            const P = line[k], r1 = D(P.x, P.y, 3 - d / 2, 2), r2 = D(P.x, P.y, 3 + d / 2, 2);
            if (Math.abs((r1 - r2) - b.delta) > 1e-6) lineBad++;
            if (P.x < -1e-9 || P.x > 6 + 1e-9 || P.y < -1e-9 || P.y > 4 + 1e-9) lineBad++;
            // the swing found by looking, at a point of a line that is not a ray
            if (!b.ray && k % 63 === 0 && (dT + lT) % 3 === 0) {
              const e = envelope(P.x, P.y, d, lam);
              if (b.kind === 'adds' ? e < 1.98 : e > 0.03) lineBad++;
            }
          }
        });
      }
    }
    ok(countBad === '', 'the number of lines is what the spacing and wavelength allow, at every slider setting:' + countBad.slice(0, 200));
    ok(lineBad === 0 && lines > 1000 && pts > 3000, 'every drawn line is a path difference of m or m + 1/2 wavelengths, inside the pool: bad ' + lineBad + ' of ' + pts);
    eq([W.bandCounts(2, 0.8).adds, W.bandCounts(2, 0.8).cancels, W.bandCounts(2.4, 0.8).adds, W.bandCounts(2.4, 0.8).cancels], [5, 6, 7, 6], 'd = 2, lambda = 0.8 has 5 + 6 lines (d / lambda = 2.5, the last cancels line is a ray); d = 2.4 has 7 + 6');
    eq([W.bandCounts(0.5, 1.6).adds, W.bandCounts(0.5, 1.6).cancels], [1, 0], 'sources much closer than a wavelength: only the middle line, and no cancels line at all');
    eq([W.bandCounts(0.5, 0.5).adds, W.bandCounts(0.5, 0.5).cancels, W.bandCounts(3, 0.5).adds], [3, 2, 13], 'exactly one wavelength apart: the two rays add; 3 m / 0.5 m: 13 adds lines');
    // the numbers beside a marked point, made from the shown distances: a student who subtracts and divides gets what is shown
    let rp = 0, kinds = { adds: 0, cancels: 0, between: 0 }, swingBad = 0;
    for (let i = 0; i < 6000; i++) {
      const x = (i * 7 % 121) * 0.05, y = (i * 11 % 81) * 0.05, d = 0.5 + (i % 26) / 10, lam = 0.5 + (i * 3 % 12) / 10;
      const r = W.readPoint(x, y, d, lam);
      const r1 = D(x, y, 3 - d / 2, 2), r2 = D(x, y, 3 + d / 2, 2);
      if (Math.abs(r.r1 - Math.round(r1 * 100) / 100) > 1e-9 || Math.abs(r.r2 - Math.round(r2 * 100) / 100) > 1e-9) rp++;
      if (Math.abs(r.dr - Math.abs(r.r1 - r.r2)) > 1e-9) rp++;
      if (Math.abs(r.dw - Math.round(100 * Math.round(r.dr * 100) / Math.round(lam * 100)) / 100) > 1e-9) rp++;
      kinds[r.kind]++;
      const sw = W.swing(x, y, d, lam);
      if (r.kind === 'adds' && sw < 1.9) swingBad++;
      if (r.kind === 'cancels' && sw > 0.5) swingBad++;
      if (r.kind === 'between' && (sw < 0.2 || sw > 1.99)) swingBad++;
    }
    ok(rp === 0, 'the shown difference is the difference of the shown distances, and the shown wavelengths their quotient: ' + rp);
    ok(swingBad === 0, 'adds, cancels and in between agree with how much the water moves, 6000 points: ' + swingBad);
    ok(kinds.adds > 100 && kinds.cancels > 100 && kinds.between > 1000, 'every kind of point turns up: ' + JSON.stringify(kinds));
    ok([0, 0.7, 2, 3.9].every(y => W.readPoint(3, y, 2, 0.8).kind === 'adds'), 'every point of the line halfway between the sources reads: adds')
    ok(W.readPoint(3, 1.2, 1, 1).kind === 'adds' && W.readPoint(3, 1.2, 1, 1).dr === 0 && W.readPoint(3, 1.2, 1, 1).dw === 0, 'the middle line reads 0 m and 0 wavelengths');
    ok(W.readPoint(2.5, 2, 1, 1).kind === 'adds' && W.readPoint(2.5, 2, 1, 1).dw === 1, 'on the line through the sources, right at the left source: d = 1 m and 1 wavelength apart: 1.00 wavelengths, adds');
    ok(W.readPoint(2.5, 2, 1, 1.6).kind === 'between', 'sources 1 m apart and lambda 1.6: at a source the difference is 0.63 wavelengths: in between');
    // a point to put P on a line: for every spacing and wavelength it can be on, the shown difference is exactly j half-wavelengths
    let onBad = '', onN = 0;
    if (heavy) for (const dT of [5, 10, 15, 20, 25, 30]) for (const lT of [5, 8, 11, 14, 16]) {
      const d = dT / 10, lam = lT / 10;
      for (let j = 0; j <= 5; j++) {
        const P = W.pointOnLine(j, d, lam, 1);
        if ((j * lT > 2 * dT) !== (P === null)) { onBad += ` exists d=${d} l=${lam} j=${j};`; continue; }
        if (!P) continue;
        onN++;
        const kind = j % 2 === 0 ? 'adds' : 'cancels';
        if (P.read.kind !== kind || Math.abs(P.read.dwc - j * 50) > 4) onBad += ` d=${d} l=${lam} j=${j}: ${P.read.kind} ${P.read.dw};`;
        if (W.swing(P.x, P.y, d, lam) !== undefined && (kind === 'adds' ? W.swing(P.x, P.y, d, lam) < 1.9 : W.swing(P.x, P.y, d, lam) > 0.5)) onBad += ` swing d=${d} l=${lam} j=${j};`;
      }
    }
    ok(onBad === '' && (!heavy || onN > 50), 'a point can be put on any line that exists, and only on those: ' + onBad.slice(0, 160));
    // the words 'adds' and 'cancels' and the source numbers (fix pass 1): at all 312 settings, by distances to the drawn points of the lines
    {
      const o = { num: { w: 30, h: 34, up: 28 }, word: { w: 100, h: 32, up: 28 }, clear: 7, touch: 16 };
      const gap = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
      const nearest = (b, lines) => { let m = 1e9; for (const pts of lines) for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[i + 1] || p, n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) * 100)); for (let k = 0; k <= n; k++) m = Math.min(m, gap(b, (p.x + (q.x - p.x) * k / n) * 100, (p.y + (q.y - p.y) * k / n) * 100)); } return m; };
      let wBad = '', wN = 0, out = 0, numOn = 0;
      for (let dT = 5; dT <= 30; dT++) for (let lT = 5; lT <= 16; lT++) {
        if (!heavy && (dT * 12 + lT) % 61 !== 0) continue;
        const d = dT / 10, lam = lT / 10, r = W.wordSpots(d, lam, o), by = { adds: [], cancels: [] };
        W.bandList(d, lam).forEach(b => { by[b.kind].push(W.bandPoints(b, d, 0.01)); });
        const boxes = {};
        for (const k of ['adds', 'cancels']) {
          const w = r[k]; if (!w) { out++; continue; }
          const b = boxes[k] = { x0: w.x, y0: w.y, x1: w.x + w.w, y1: w.y + w.h }, other = k === 'adds' ? 'cancels' : 'adds'; wN++;
          if (!(nearest(b, by[k]) <= o.touch)) wBad += ` ${d}/${lam} ${k} not at its line;`;
          if (!(nearest(b, by[other]) >= o.clear - 0.5)) wBad += ` ${d}/${lam} ${k} on a ${other} line;`;
          { const own = nearest(b, by[k]), oth = by[other].length ? nearest(b, by[other]) : 1e9; if (!(oth >= own * 1.8 && oth >= own + 10)) wBad += ` ${d}/${lam} ${k}: its own line is not clearly the nearest (${own.toFixed(0)} against ${oth.toFixed(0)});`; }
          if (b.x0 < 0 || b.y0 < 0 || b.x1 > 600 || b.y1 > 400) wBad += ` ${d}/${lam} ${k} outside;`;
          for (let i = 0; i < 2; i++) { const s = W.sourceAt(i, d), n = r.numbers[i]; if (gap(b, s.x * 100, s.y * 100) < 12) wBad += ` ${d}/${lam} ${k} on source ${i + 1};`; if (b.x0 < n.x + n.w && b.x1 > n.x && b.y0 < n.y + n.h && b.y1 > n.y) wBad += ` ${d}/${lam} ${k} on number ${i + 1};`; }
        }
        if (boxes.adds && boxes.cancels && boxes.adds.x0 < boxes.cancels.x1 && boxes.adds.x1 > boxes.cancels.x0 && boxes.adds.y0 < boxes.cancels.y1 && boxes.adds.y1 > boxes.cancels.y0) wBad += ` ${d}/${lam} the words overlap;`;
        r.numbers.forEach(n => { if (!n.clear) numOn++; else if (nearest({ x0: n.x, y0: n.y, x1: n.x + n.w, y1: n.y + n.h }, by.adds.concat(by.cancels)) < o.clear - 0.5) wBad += ` ${d}/${lam} a number marked clear is on a line;`; });
      }
      ok(wBad === '' && wN > (heavy ? 450 : 50), `the words stand at their own line and clear of all else at 312 settings (${wN} words, ${out} left out): ${wBad.slice(0, 200)}`);
      ok(heavy ? (out < 80 && numOn < 90) : true, `few words are left out (${out}) and few numbers stand on a line (${numOn})`);
      // the marked point on a word moves the word
      const w0 = W.wordSpots(2, 0.8, o).cancels, w1 = W.wordSpots(2, 0.8, Object.assign({ avoid: [{ x0: w0.x, y0: w0.y, x1: w0.x + w0.w, y1: w0.y + w0.h }] }, o)).cancels;
      ok(!w1 || w1.x !== w0.x || w1.y !== w0.y, 'a marked point on the word moves it (or leaves it out)');
      // the lines are thinner as they crowd, and the edging covers at most 42% of the gap between neighbors
      let wid = '';
      for (let lT = 5; lT <= 16; lT++) { const w = W.lineWidths(lT / 10); if (!(w.under <= 0.42 * w.gap + 0.1 && w.adds >= 2 && w.cancels >= 2 && w.under > w.adds && w.adds >= w.cancels)) wid += ` ${lT / 10}:${JSON.stringify(w)}`; }
      ok(wid === '' && W.lineWidths(1.6).under === 8 && W.lineWidths(1.6).adds === 3.5, 'line widths: ' + wid);
    }
    eq(W.SCENES, ['travelling', 'pulses', 'wall', 'sources', 'spectrum'], 'the scenes');
    ok(W.sceneSeconds('sources', 'pulse', 0.8) === 1.6, 'one run of the sources is one period, lambda / v = 1.6 s');
  }
  return bad;
}

let failed = 0;
const real = check(load(), true);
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
  ['period is f', s => s.replace('return 1 / f;', 'return f;')],
  ['the pulse sum drops the second pulse', s => s.replace('return { a: a, b: b, sum: a + b };', 'return { a: a, b: b, sum: a };')],
  ['the left pulse goes right too', s => s.replace('x - PULSES.xR + PULSES.v * t', 'x - PULSES.xR - PULSES.v * t')],
  ['the pulse speed is 3', s => s.replace('var PULSES = { v: 1.5,', 'var PULSES = { v: 3,')],
  ['the wall does not turn the pulse over', s => s.replace('- gauss(-x - v * t + 2 * k * L - WALL.x0, WALL.w)', '+ gauss(-x - v * t + 2 * k * L - WALL.x0, WALL.w)')],
  ['a wall that lets the end move', s => s.replace('2 * k * L - WALL.x0, WALL.w);\n    }\n    return amp * y;', '2 * k * L - WALL.x0, WALL.w) * 0.9;\n    }\n    return amp * y;')],
  ['the standing wave has one travelling part', s => s.replace('sum: right + left', 'sum: 2 * right')],
  ['the nodes are every half n', s => s.replace('nodes.push(i * L / n)', 'nodes.push(i * L / (n + 1))')],
  ['the antinodes are at the nodes', s => s.replace('anti.push((i + 0.5) * L / n)', 'anti.push(i * L / n)')],
  ['the frequency is the same for every n', s => s.replace('var f = n * v / (2 * L);', 'var f = v / (2 * L);')],
  ['the wavelength is L over n', s => s.replace('lambda: 2 * L / n,', 'lambda: L / n,')],
  ['the wave moves the wrong way in the standing parts', s => s.replace('A * Math.sin(k * x - wt), left', 'A * Math.sin(k * x + wt), left')],
  ['the wall pulse is not taken modulo its period', s => s.replace('t = t - per * Math.floor(t / per);', '')],
  ['the second source is left out of the sum', s => s.replace('return { a: a, b: b, sum: a + b };\n  }\n  function twoSourceSum', 'return { a: a, b: b, sum: a };\n  }\n  function twoSourceSum')],
  ['the second source is in the wrong place', s => s.replace('(i === 0 ? -d / 2 : d / 2)', '(i === 0 ? -d / 2 : d / 3)')],
  ['the sources are not in step', s => s.replace('Math.cos(TAU * (r.r2 / lambda - c))', 'Math.cos(TAU * (r.r2 / lambda - c) + 0.5)')],
  ['adds and cancels swapped', s => s.replace("kind: j % 2 === 0 ? 'adds' : 'cancels'", "kind: j % 2 === 0 ? 'cancels' : 'adds'")],
  ['one more line than can exist', s => s.replace('var dC = cents(d), lC = cents(lambda), jMax = Math.floor(2 * dC / lC), out = [];', 'var dC = cents(d), lC = cents(lambda), jMax = Math.floor(2 * dC / lC) + 1, out = [];')],
  ['the counts forget the ray', s => s.replace('var jMax = Math.floor(2 * dC / lC), m', 'var jMax = Math.floor((2 * dC - 1) / lC), m')],
  ['the hyperbola is too wide', s => s.replace('var b = Math.sqrt(d * d / 4 - a * a);', 'var b = Math.sqrt(d * d / 3 - a * a);')],
  ['the difference is of the unrounded distances', s => s.replace('drc = Math.abs(r1c - r2c)', 'drc = Math.round(Math.abs(r.r1 - r.r2) * 100 + 0.4)')],
  ['a window twice as wide', s => s.replace('window: 5,', 'window: 12,')],
  ['the swing is not halved', s => s.replace('Math.cos(Math.PI * pathDifference(x, y, d) / lambda)', 'Math.cos(Math.PI * pathDifference(x, y, d) / lambda / 2)')],
  ['a word is not kept off the other kind of line', s => s.replace('markPoints(gOther, by[other], c);', 'markPoints(gOther, by[other], 0);')],
  ['the edging stays as wide as it was', s => s.replace('under: r1(Math.min(8, 0.42 * gapU))', 'under: 8')],
  ['flat is declared at any moment', s => s.replace('< 0.05 * Math.max', '< 5 * Math.max')]
];
for (const [name, fn] of MUTANTS) {
  const got = check(load(fn));
  if (got.length === 0) { failed++; console.log('  FAIL the mutant "' + name + '" passed every rule'); }
}

if (failed) { console.log(`we-model: ${failed} failure(s)`); process.exit(1); }
console.log(`we-model: all rules pass, and all ${MUTANTS.length} mutants are caught`);
