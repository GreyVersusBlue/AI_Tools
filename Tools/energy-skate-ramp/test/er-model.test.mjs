// er-model.test.mjs — RampModel (Tools/energy-skate-ramp/er-model.js), 144 Energy Skate Ramp (S17, AI-238).
// The spec's "Done when" for the model, with g = 9.81: released from rest at h = 5 m the skater reaches the bottom at
// v = 9.905 +/- 0.01; m = 50: PE(top) = 2452.5 J and KE(bottom) = 2452.5 J (+/- 0.5); the same bottom speed for m = 100;
// on the Moon v = sqrt(2 x 1.62 x 5) = 4.02; on the frictionless half-pipe the total drifts under 0.5 percent over 10 s
// (3 or more passes) and the far side's rise reaches 5.0 m within 1 percent; with mu = 0.1 on a 10 m flat run
// Eth = 0.1 x 50 x 9.81 x 10 = 490.5 J +/- 1; a skater at rest on a slope with tan(th) < mu sticks; PE + KE + Eth stays
// within 0.5 percent with friction on the hill. Then: the skater never rises above its start; the track has no
// wiggles; the bumpers keep energy; mass changes nothing in the motion; the helpers and the words. Then each rule is
// run against deliberately broken copies of the file (the spec's three mutants and more), each of which must fail.
// Part 2 (AI-266) adds: the h = 0 line (setRef), friction and place changed mid-run, atRest, climb along the hill's
// ups and downs, low starts on Jupiter (the part 1 verifier found 0.9 percent drift from 2 cm), every shipped track
// keeping the skater on it (its normal force never below zero), and THE SWEEP, run once on the real file: every
// track x place x friction (0, 0.05, 0.15, 0.3) x start (1 cm to the rim, on each side, h = 0 at the lowest point and
// 2 m below it), 6 s each: without friction the total moves under 0.5 percent; with it, PE + KE + thermal stays
// within 0.5 percent of the start (the thermal energy accounts for what the other two lost) and the thermal energy
// only grows; the skater stays on the track (inside its ends, never above its start, pressed onto it); no energy is
// negative.
// Part 3 (AI-287) adds: drawn tracks (keepsOn refuses a shape that would need the track to pull the skater on, and
// accepts the shipped ones and the default; cleanDrawn and movePoint hold a shape to the 14 x 6 m frame, the 1 m gap,
// the 0.1 m grid and ends no lower than their neighbours; movePoint stops a point where the track last kept the
// skater on; the share text round-trips and refuses anything else), the six presets (their settings; the hill
// preset turns back below the hilltop; the flat run stops after 10 m of flat with 490.5 J made there), and THE DRAWN
// SWEEP, once on the real file: 60 random drawn tracks keepsOn accepts, 4 starts, friction 0, 0.1 and 0.3, Earth
// and Jupiter, 6 s each, checked against an INDEPENDENT CHECKER (the work-energy theorem worked by hand on the track's
// own shape, not the model's stepping): the speed on first reaching the lowest point is sqrt(2 g (y0 - y) - 2 mu g
// |x - x0|) within 0.5 percent, a frictionless skater turns back at its starting height (within 1 percent) and a
// rubbing one where y0 - y = mu |x - x0|; without friction the total moves under 0.5 percent, with it PE + KE +
// thermal stays within 0.5 percent; the normal force never goes below zero.
//   node Tools/energy-skate-ramp/test/er-model.test.mjs   (npm run test:energy-skate-ramp)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/energy-skate-ramp/er-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.RampModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* run until pred(state) or the time runs out; the state at that step */
function until(M, r, pred, maxT = 30) {
  while (r.t < maxT) { M.step(r); const s = M.state(r); if (pred(s)) return s; }
  return null;
}

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the constants, as the spec gives them
  eq(M.DT, 1 / 480, 'dt = 1/480 s');
  eq(['earth', 'moon', 'mars', 'jupiter'].map(k => M.PLACES[k].g), [9.81, 1.62, 3.71, 24.79], 'g: Earth 9.81, Moon 1.62, Mars 3.71, Jupiter 24.79');
  eq([M.LIMITS.mass.min, M.LIMITS.mass.max, M.LIMITS.mass.step, M.LIMITS.mass.value], [20, 100, 5, 50], 'mass 20-100 kg, step 5, default 50');
  eq([M.LIMITS.mu.min, M.LIMITS.mu.max, M.LIMITS.mu.step, M.LIMITS.mu.value], [0, 0.3, 0.01, 0], 'friction 0-0.3, step 0.01, default 0');
  eq(Object.values(M.TRACKS).map(t => t.points.length), [6, 6, 6], 'every track has 6 control points');

  const H = M.named('halfpipe');
  eq([H.lowest.y, H.lowest.xFrom, H.lowest.xTo, H.highest.y], [0, 4.5, 7.5, 6], 'the half-pipe: lowest y 0 from x 4.5 to 7.5, rims 6 m');
  const x5 = M.xAtHeight(H, 5, 'left');
  ok(x5 !== null && near(H.y(x5), 5, 1e-9) && x5 < 2, 'xAtHeight(5, left) is on the left wall at 5 m: ' + x5);
  ok(near(H.y(M.xAtHeight(H, 5, 'right')), 5, 1e-9) && M.xAtHeight(H, 5, 'right') > 10, 'and xAtHeight(5, right) on the right wall');
  eq(M.xAtHeight(H, 7, 'left'), null, 'there is no point 7 m up');

  // 1. release from rest at 5 m (g = 9.81, the default): the speed at the bottom
  const want = Math.sqrt(2 * 9.81 * 5);
  ok(near(want, 9.905, 0.001), 'sqrt(2 x 9.81 x 5) = 9.905');
  ok(near(M.bottomSpeed(9.81, 5), 9.905, 0.001), 'bottomSpeed(9.81, 5) = 9.905');
  {
    const r = M.run({ track: 'halfpipe', x0: x5 });
    eq([r.g, r.m, r.mu], [9.81, 50, 0], 'a run is on Earth, 50 kg, no friction unless told');
    const top = M.state(r);
    ok(near(top.h, 5, 1e-9) && top.speed === 0, 'it starts at h = 5 m, at rest');
    ok(near(top.pe, 2452.5, 0.5), 'm = 50: PE(top) = m g h = 2452.5 J (got ' + top.pe + ')');
    eq([top.ke, top.eth], [0, 0], 'no KE and no thermal energy at the start');
    const bottom = until(M, r, s => s.x >= H.lowest.x);
    ok(bottom && near(bottom.speed, 9.905, 0.01), 'v at the bottom = 9.905 +/- 0.01 (got ' + (bottom && bottom.speed) + ')');
    ok(bottom && near(bottom.ke, 2452.5, 0.5), 'KE(bottom) = 1/2 m v^2 = 2452.5 J +/- 0.5 (got ' + (bottom && bottom.ke) + ')');
    ok(bottom && near(bottom.pe, 0, 1e-9) && near(bottom.h, 0, 1e-9), 'PE at the bottom is 0: h = 0 there');
    ok(bottom && near(bottom.ke, M.ke(50, bottom.speed), 1e-9) && near(top.pe, M.pe(50, 9.81, 5), 1e-9), 'the page\'s formulas: pe(m, g, h) and ke(m, v)');
  }
  // 2. the same bottom speed for m = 100, with double the energies
  {
    const r = M.run({ track: 'halfpipe', x0: x5, m: 100 });
    const top = M.state(r);
    const bottom = until(M, r, s => s.x >= H.lowest.x);
    ok(bottom && near(bottom.speed, 9.905, 0.01), 'm = 100: the same speed at the bottom, 9.905 (got ' + (bottom && bottom.speed) + ')');
    ok(near(top.pe, 4905, 0.5) && bottom && near(bottom.ke, 4905, 0.5), 'm = 100: PE(top) and KE(bottom) both 4905 J, double');
  }
  // 3. the Moon
  {
    const r = M.run({ track: 'halfpipe', x0: x5, g: M.PLACES.moon.g });
    const bottom = until(M, r, s => s.x >= H.lowest.x);
    ok(near(Math.sqrt(2 * 1.62 * 5), 4.02, 0.005), 'sqrt(2 x 1.62 x 5) = 4.02');
    ok(bottom && near(bottom.speed, 4.02, 0.01), 'on the Moon v at the bottom = 4.02 (got ' + (bottom && bottom.speed) + ')');
  }
  // 4. frictionless half-pipe for 10 s: drift, passes, the far side's rise
  {
    const r = M.run({ track: 'halfpipe', x0: x5 });
    let drift = 0, rise = 0, passes = 0, side = -1, top = 0;
    while (r.t < 10 - 1e-9) {
      M.step(r);
      const s = M.state(r);
      drift = Math.max(drift, Math.abs(s.drift));
      if (s.x > H.lowest.xTo) rise = Math.max(rise, s.h);
      top = Math.max(top, s.h);
      const now = s.x > H.lowest.x ? 1 : -1;
      if (now !== side) { passes++; side = now; }
    }
    ok(passes >= 3, 'over 10 s it crosses the half-pipe 3 or more times (got ' + passes + ')');
    ok(drift < 0.5, 'the total energy drifts under 0.5 percent over 10 s (got ' + drift.toFixed(4) + ' percent)');
    ok(near(rise, 5, 0.05), 'the far side\'s rise reaches 5.0 m within 1 percent (got ' + rise.toFixed(4) + ')');
    ok(top <= 5 + 1e-3, 'it never rises above its start height, 5 m (top ' + top.toFixed(5) + ')');
  }
  // 5. friction on a 10 m flat run: Eth = mu m g d = 490.5 J
  {
    const F = M.track([[0, 0], [10, 0], [20, 0], [30, 0], [40, 0], [50, 0]]);
    ok(near(0.1 * 50 * 9.81 * 10, 490.5, 1e-9), '0.1 x 50 x 9.81 x 10 = 490.5');
    const r = M.run({ track: F, mu: 0.1, x0: 5, v0: 8 });
    const s10 = until(M, r, s => s.x >= 15);
    ok(s10 && near(s10.eth, 490.5, 1), 'mu = 0.1, 10 m of flat run: Eth = 490.5 J +/- 1 (got ' + (s10 && s10.eth) + ')');
    ok(s10 && near(s10.ke, 0.5 * 50 * 64 - 490.5, 1.5), 'and the kinetic energy fell by the same 490.5 J');
    // started just fast enough for 10 m: it stops after 10 m with all its KE turned to thermal energy
    const r2 = M.run({ track: F, mu: 0.1, x0: 5, v0: Math.sqrt(2 * 0.1 * 9.81 * 10) });
    M.advance(r2, 5);
    const end = M.state(r2);
    ok(end.stuck && end.speed === 0 && near(end.x, 15, 0.02), 'from 4.43 m/s it slides 10 m and stops (x ' + end.x.toFixed(4) + ')');
    ok(near(end.eth, 490.5, 1) && near(end.total, end.e0, end.e0 * 0.005), 'and all 490.5 J of its KE is thermal energy, the total unchanged');
  }
  // 6. sticking: at rest with tan(th) < mu it stays; with tan(th) > mu it slides down, never up
  {
    const shallow = M.track([[0, 1], [4, 0.8], [8, 0.6], [12, 0.4], [16, 0.2], [20, 0]]);   // tan = 0.05
    const steep = M.track([[0, 4], [4, 3.2], [8, 2.4], [12, 1.6], [16, 0.8], [20, 0]]);      // tan = 0.2
    ok(near(shallow.slope(6), -0.05, 1e-9) && near(steep.slope(6), -0.2, 1e-9), 'straight ramps of slope 0.05 and 0.2 (collinear points give a straight track)');
    const a = M.run({ track: shallow, mu: 0.1, x0: 6 });
    M.advance(a, 2);
    const sa = M.state(a);
    ok(sa.stuck && sa.x === 6 && sa.speed === 0 && sa.eth === 0, 'tan(th) = 0.05 < mu = 0.1: it sticks (x ' + sa.x + ')');
    const b = M.run({ track: steep, mu: 0.1, x0: 6 });
    M.advance(b, 2);
    const sb = M.state(b);
    // a = g (sin - mu cos) = 9.81 (0.196116 - 0.098058) = 0.96195 m/s^2 along the slope; in 2 s, s = 1/2 a t^2 = 1.9239 m
    const along = 0.5 * 9.81 * (0.2 - 0.1) / Math.sqrt(1.04) * 4;
    ok(!sb.stuck && sb.x > 6 && near(M.state(b).s - steep.sAt(6), along, 0.01), 'tan(th) = 0.2 > mu: it slides down, 1.924 m in 2 s (got ' + (sb.s - steep.sAt(6)).toFixed(4) + ')');
    ok(near(sb.total, sb.e0, sb.e0 * 0.005), 'and the total holds while it slides');
    const c = M.run({ track: shallow, mu: 0, x0: 6 });
    M.advance(c, 1);
    ok(M.state(c).x > 6, 'with no friction it slides even on the shallow ramp');
  }
  // 7. friction on the hill: PE + KE + Eth within 0.5 percent the whole way, and it ends up stopped
  {
    const r = M.run({ track: 'hill', mu: 0.1, x0: 0.2 });
    let drift = 0;
    for (let i = 0; i < 480 * 30; i++) { M.step(r); drift = Math.max(drift, Math.abs(M.state(r).drift)); }
    const s = M.state(r);
    ok(drift < 0.5, 'hill with mu = 0.1: PE + KE + Eth within 0.5 percent of the start over 30 s (worst ' + drift.toFixed(4) + ')');
    ok(s.eth > 0.5 * s.e0, 'and most of the energy has become thermal (' + Math.round(s.eth) + ' of ' + Math.round(s.e0) + ' J)');
    ok(s.pe >= 0 && s.ke >= 0 && s.eth >= 0, 'no energy is negative');
  }
  // 8. never above the start, for every start on the half-pipe and the hill, with and without friction
  {
    const worst = [];
    for (const [id, mus] of [['halfpipe', [0, 0.05]], ['hill', [0, 0.1]]]) {
      const T = M.named(id);
      for (let x0 = T.xMin; x0 <= T.xMax + 1e-9; x0 += (T.xMax - T.xMin) / 23) {
        for (const mu of mus) {
          const r = M.run({ track: id, mu, x0 });
          const h0 = M.state(r).h;
          let top = h0;
          for (let i = 0; i < 480 * 8; i++) { M.step(r); const h = M.state(r).h; if (h > top) top = h; }
          if (top > h0 + 1e-3) worst.push(`${id} mu ${mu} x0 ${x0.toFixed(2)}: ${h0.toFixed(4)} -> ${top.toFixed(4)}`);
        }
      }
    }
    eq(worst.slice(0, 4), [], 'from any start, with or without friction, the skater never rises above its start height');
  }
  // 9. the track: no wiggles (between two control points it stays between their heights), flat between equal heights
  {
    const wig = [];
    for (const id of Object.keys(M.TRACKS)) {
      const T = M.named(id), P = T.points;
      for (let k = 0; k < P.length - 1; k++) {
        const lo = Math.min(P[k][1], P[k + 1][1]), hi = Math.max(P[k][1], P[k + 1][1]);
        for (let i = 0; i <= 200; i++) {
          const y = T.y(P[k][0] + (P[k + 1][0] - P[k][0]) * i / 200);
          if (y < lo - 1e-9 || y > hi + 1e-9) { wig.push(`${id} segment ${k}: ${y}`); break; }
        }
      }
      P.forEach(p => { if (!near(T.y(p[0]), p[1], 1e-12)) wig.push(`${id} misses ${p}`); });
    }
    eq(wig, [], 'every track passes through its points and never overshoots between them');
    ok([4.6, 5, 6, 7, 7.4].every(x => H.y(x) === 0 && H.slope(x) === 0), 'the half-pipe is flat along its bottom');
    let smooth = true;
    for (let x = 0.01; x < 12; x += 0.01) if (Math.abs(H.slope(x) - H.slope(x - 0.01)) > 0.05) smooth = false;
    ok(smooth, 'the half-pipe\'s slope has no kinks (it changes by under 0.05 per cm)');
    ok(near(H.sAt(H.xAt(7.3)), 7.3, 1e-6) && near(H.xAt(H.sAt(3.3)), 3.3, 1e-6), 'arc length and x invert each other');
    ok(near(H.sAt(7.5) - H.sAt(4.5), 3, 1e-9), 'the flat bottom is 3 m of track');
    const F = M.track([[0, 0], [3, 4], [6, 8], [9, 12], [12, 16], [15, 20]]);
    ok(near(F.length, 25, 1e-6), 'a straight 3-4-5 ramp from (0,0) to (15,20) is 25 m of track (got ' + F.length + ')');
  }
  // 10. the bumpers: a skater that reaches an end comes back at the same speed, with no energy lost
  {
    const r = M.run({ track: 'rampflat', x0: 0 });
    let drift = 0, hitEnd = false, back = false;
    for (let i = 0; i < 480 * 8; i++) { M.step(r); const s = M.state(r); drift = Math.max(drift, Math.abs(s.drift)); if (s.x > 17.99) hitEnd = true; if (hitEnd && s.v < -9) back = true; }
    ok(hitEnd && drift < 0.5, 'no friction on the ramp then flat: it reaches the far end and the bumper keeps the energy (worst drift ' + drift.toFixed(4) + ')');
    ok(back, 'and it comes back the other way at full speed');
  }
  // 11. mass is not in the motion; setMass rescales the energies
  {
    const a = M.run({ track: 'halfpipe', x0: x5, m: 20 }), b = M.run({ track: 'halfpipe', x0: x5, m: 100 });
    M.advance(a, 3.3); M.advance(b, 3.3);
    eq(M.state(a).x, M.state(b).x, 'a 20 kg and a 100 kg skater are in the same place after 3.3 s');
    const before = M.state(a);
    M.setMass(a, 40);
    const after = M.state(a);
    ok(near(after.ke, before.ke * 2, 1e-9) && near(after.pe, before.pe * 2, 1e-9) && near(after.e0, before.e0 * 2, 1e-9) && after.x === before.x, 'doubling the mass mid-run doubles every energy and moves nothing');
    eq([M.setMass(a, 5).m, M.setMass(a, 500).m], [20, 100], 'mass is held to 20-100 kg');
    eq(M.run({ mu: 0.9 }).mu, 0.3, 'mu is held to 0.3 at most');
  }
  // 12. restart and climb
  {
    const r = M.run({ track: 'halfpipe', x0: x5, mu: 0.05 });
    M.advance(r, 2);
    M.restart(r, 11);
    const s = M.state(r);
    ok(s.speed === 0 && r.t === 0 && s.eth === 0 && near(s.x, 11, 1e-6) && near(s.total, s.e0, 1e-9), 'restart: at rest at the new place, time 0, no thermal energy');
    ok(near(H.y(M.climb(H, x5, 0.1)), 5.1, 1e-9) && M.climb(H, x5, 0.1) < x5, 'climb 0.1 m up the left wall');
    ok(near(H.y(M.climb(H, 11, -0.5)), H.y(11) - 0.5, 1e-9) && M.climb(H, 11, -0.5) < 11, 'climb 0.5 m down the right wall');
    eq(M.climb(H, 1, -9), 4.5, 'down past the bottom stops at the bottom\'s near end');
    eq(M.climb(H, 11.5, 3), 12, 'up past the rim stops at the rim');
    ok(near(H.y(M.climb(H, 6.5, 0.1)), 0.1, 1e-9) && M.climb(H, 6.5, 0.1) > 7.5, 'from the bottom, up goes up the nearer wall');
    eq(M.climb(H, 6, -1), 6, 'down from the bottom stays put');
  }
  // 14. the h = 0 line: down to 2 m under the lowest point, never above it; moving it shifts PE and the total alike
  {
    const r = M.run({ track: 'halfpipe', x0: x5 });
    M.advance(r, 0.7);
    const a = M.state(r);
    M.setRef(r, -1.5);
    const b = M.state(r);
    ok(near(b.h, a.h + 1.5, 1e-9) && near(b.pe, a.pe + 50 * 9.81 * 1.5, 1e-6) && near(b.e0, a.e0 + 50 * 9.81 * 1.5, 1e-6), 'h = 0 moved 1.5 m down: h, PE and the starting total all go up by m g 1.5 = 735.75 J');
    ok(near(b.ke, a.ke, 1e-12) && near(b.drift, a.drift * a.e0 / b.e0, 1e-9) && b.x === a.x, 'and the kinetic energy, the place and the joules of drift do not change');
    eq([M.setRef(r, 3).yRef, M.setRef(r, -9).yRef], [0, -2], 'the line is held between the lowest point and 2 m under it, so h is never negative');
    const c = M.run({ track: 'hill', yRef: -2, x0: 0 });
    eq(c.yRef, -2, 'a run can start with the line 2 m down');
    let low = 1e9; for (let i = 0; i < 480 * 4; i++) { M.step(c); low = Math.min(low, M.state(c).pe); }
    ok(low >= 50 * 9.81 * 2 - 1e-6 && low <= 50 * 9.81 * 2 + 1, 'and then the potential energy never falls below m g 2 m, and reaches it at the bottom (' + low.toFixed(2) + ')');
    eq(M.LIMITS.ref, { below: 2, step: 0.1 }, 'LIMITS.ref: 2 m below, 0.1 m steps');
  }
  // 15. friction mid-run keeps the thermal energy so far; place restarts with the new g
  {
    const r = M.run({ track: 'halfpipe', x0: x5, mu: 0.1 });
    M.advance(r, 1.2);
    const a = M.state(r);
    M.setFriction(r, 0);
    const b = M.state(r);
    ok(a.eth > 0 && b.eth === a.eth && b.total === a.total, 'friction turned off mid-run: the thermal energy so far stays, the total too');
    M.advance(r, 2);
    ok(near(M.state(r).eth, a.eth, 1e-12), 'and no more thermal energy is made');
    eq([M.setFriction(r, 0.9).mu, M.setFriction(r, -1).mu, M.setFriction(r, 'x').mu], [0.3, 0, 0], 'friction is held to 0..0.3');
    const shallow = M.track([[0, 1], [4, 0.8], [8, 0.6], [12, 0.4], [16, 0.2], [20, 0]]);
    const st = M.run({ track: shallow, mu: 0.1, x0: 6 });
    M.step(st);
    ok(st.stuck && M.atRest(st), 'held by friction on a slope of 0.05: stuck, at rest');
    M.setFriction(st, 0.02);
    ok(!st.stuck && !M.atRest(st), 'friction lowered below the slope: no longer stuck');
    M.step(st);
    ok(M.state(st).speed > 0, 'and it slides');
    const pl = M.run({ track: 'halfpipe', x0: x5 });
    M.advance(pl, 0.5);
    M.setPlace(pl, 'jupiter', x5);
    const ps = M.state(pl);
    ok(pl.g === 24.79 && ps.speed === 0 && pl.t === 0 && near(ps.pe, 50 * 24.79 * 5, 1e-6) && near(ps.total, ps.e0, 1e-9), 'setPlace jupiter: g 24.79, back at rest at the start, PE m g h = 6197.5 J');
    M.setPlace(pl, 1.62, x5);
    eq(pl.g, 1.62, 'setPlace takes a g too');
    ok(!M.atRest(M.run({ track: 'halfpipe', x0: x5 })) && M.atRest(M.run({ track: 'halfpipe', x0: 6 })), 'atRest: not on the wall with no friction; yes on the flat bottom');
    const top = M.run({ track: 'hill', x0: 5.6, mu: 0.01 });
    ok(M.atRest(top), 'and yes on the hill\'s top, where the track is level, with a little friction (with none, the top is a balance point it slides off)');
  }
  // 16. climb follows the hill's ups and downs
  {
    const Hl = M.named('hill');
    const v = 1.7, t = 5.6;
    const up = M.climb(Hl, v, 0.1);
    ok(near(Hl.y(up), 0.85, 1e-9) && Math.abs(up - v) < 1, 'from the valley floor, Up goes 0.1 m up the nearer side of the valley, not across the hill (x ' + up.toFixed(3) + ')');
    const side = M.climb(Hl, 3, 0.3);
    ok(near(Hl.y(side), Hl.y(3) + 0.3, 1e-9) && side > 3 && side < t, 'on the hill\'s left slope, Up goes towards the top');
    eq(M.climb(Hl, 4.9, 2), t, 'past the top it stops at the top');
    eq(M.climb(Hl, t, 0.1), t, 'at the top, Up has nowhere to go');
    const dn = M.climb(Hl, t, -0.1);
    ok(near(Hl.y(dn), 2.2, 1e-9) && Math.abs(dn - t) < 1.5, 'from the top, Down goes 0.1 m down the nearer side');
    eq(M.climb(Hl, 4, -3), v, 'down the left slope past the valley floor stops on the floor');
    ok(near(Hl.y(M.climb(Hl, 12, 0.5)), Hl.y(12) + 0.5, 1e-9) && M.climb(Hl, 12, 0.5) > 12, 'up the right wall');
    eq(M.climb(Hl, 13.9, 5), 14, 'and up past the rim stops at the rim');
    eq(M.climb(H, 3, 0), 3, 'no change, no move');
  }
  // 17. low starts on Jupiter: the part 1 verifier's 0.9 percent, now under 0.5 on every track
  {
    const worst = [];
    for (const id of Object.keys(M.TRACKS)) {
      const T = M.named(id);
      for (const h of [0.01, 0.02]) {
        const x0 = M.xAtHeight(T, h, 'left');
        const r = M.run({ track: id, g: M.PLACES.jupiter.g, x0 });
        let d = 0;
        for (let i = 0; i < 480 * 2; i++) { M.step(r); d = Math.max(d, Math.abs(M.state(r).drift)); }
        if (!(d < 0.5)) worst.push(`${id} ${h} m: ${d.toFixed(3)} percent`);
      }
    }
    eq(worst, [], 'Jupiter, released 1 cm and 2 cm up each track: the total moves under 0.5 percent');
    eq(M.SUB, 8, 'each step is 8 substeps');
  }
  // 18. every shipped track keeps the skater on it: cos th + 2 (highest - y) k >= 0 everywhere, each side of every point
  {
    const off = [];
    for (const id of Object.keys(M.TRACKS)) {
      const T = M.named(id), Hy = T.highest.y;
      let w = 1e9, at = 0;
      for (let i = 1; i < 2400; i++) {
        const x0 = T.xMin + (T.xMax - T.xMin) * i / 2400;
        for (const e of [-1e-5, 1e-5]) {
          const x = x0 + e, q = T.slope(x), d = 1e-6;
          const k = (T.slope(x + d) - T.slope(x - d)) / (2 * d) / Math.pow(1 + q * q, 1.5);
          const m = 1 / Math.sqrt(1 + q * q) + 2 * (Hy - T.y(x)) * k;
          if (m < w) { w = m; at = x; }
        }
      }
      if (!(w > 0.05)) off.push(`${id}: ${w.toFixed(3)} at x ${at.toFixed(2)}`);
    }
    eq(off, [], 'on every shipped track, from any start, the track can hold the skater on (normal force above 0.05 m g)');
    ok(M.named('hill').highest.y - M.named('hill').points[2][1] >= 0.5, 'the hill\'s top is at least 0.5 m under its rims, so a skater can go over it');
  }
  // 14. drawn tracks (part 3, AI-287)
  {
    const D = M.DRAW;
    eq([D.xMin, D.xMax, D.yMin, D.yMax, D.gap, D.step], [0, 14, 0, 6, 1, 0.1], 'the drawing frame: 0-14 m across, 0-6 m up, points 1 m apart, 0.1 m steps');
    for (const id of Object.keys(M.TRACKS)) ok(M.keepsOn(M.named(id)).ok, `keepsOn accepts the shipped ${id} (margin ${M.keepsOn(M.named(id)).margin.toFixed(3)})`);
    ok(M.keepsOn(M.track(D.points)).ok, 'and the default drawn track');
    const peaked = [[0, 5], [2.5, 1], [5.5, 0], [8, 0.6], [10.5, 0], [14, 4]];
    const kp = M.keepsOn(M.track(peaked));
    ok(!kp.ok && kp.margin < -1 && near(kp.x, 8, 0.1), 'it refuses a hump a skater from 5 m would fly off, at the hump (x ' + kp.x.toFixed(2) + ', margin ' + kp.margin.toFixed(2) + ')');
    /* and that refusal is real: let go near the top, the skater would need the track to pull it on at the hump */
    {
      const T = M.track(peaked), r = M.run({ track: T, x0: 0.05 });
      let minN = Infinity;
      const curv = x => { const q = T.slope(x), d = 1e-6; return (T.slope(x + d) - T.slope(x - d)) / (2 * d) / Math.pow(1 + q * q, 1.5); };
      for (let i = 0; i < 480 * 3; i++) { M.step(r); const st = M.state(r); minN = Math.min(minN, 9.81 / Math.sqrt(1 + st.slope * st.slope) + st.v * st.v * curv(st.x)); }
      ok(minN < 0, 'which a run confirms: N goes to ' + minN.toFixed(1) + ' m/s² x m over the hump');
    }
    eq(M.cleanDrawn([[0.3, 5], [3.04, 1], [3.5, -2], [8, 0.66], [10.5, 9], [13, 4]]), [[0, 5], [3, 1], [4, 0], [8, 0.7], [10.5, 6], [14, 6]],
      'cleanDrawn: ends pinned to 0 and 14, inner points 1 m apart, heights 0-6 to 0.1 m, an end raised to its neighbour');
    eq(M.cleanDrawn([[0, 1], [3, 2], [6, 0], [9, 0.3], [12, 1.5], [14, 4]])[0], [0, 2], 'and the left end raised to its neighbour too');
    eq([M.cleanDrawn(null), M.cleanDrawn([[0, 1]]), M.cleanDrawn(D.points.map((p, i) => i === 2 ? [NaN, 1] : p)), M.cleanDrawn(D.points.map((p, i) => i === 2 ? ['3', 1] : p))], [null, null, null, null], 'and refuses anything but six pairs of numbers');
    eq(M.pointsText(D.points), '0,4 3,0.5 6,0 9,0.3 12,1.5 14,4', 'pointsText');
    eq(M.parsePoints(M.pointsText(D.points)), D.points, 'parsePoints reads it back');
    eq(['0,4 3,0.5', '0,4 3,0.5 6,0 9,0.3 12,1.5 14,4 15,1', 'a,4 3,0.5 6,0 9,0.3 12,1.5 14,4', '1e1,4 3,0.5 6,0 9,0.3 12,1.5 14,4', '0,4 3,0.5 6,0 9,0.3 12,1.5 14,4'.padEnd(130, ' '), 42, '<b>,1 3,0.5 6,0 9,0.3 12,1.5 14,4']
      .map(t => M.parsePoints(t)), [null, null, null, null, null, null, null], 'and refuses short, long, lettered, exponent, overlong and non-text points');
    // movePoint, on a gentle valley (the default track is near its limit, so most moves of it are stopped short)
    const P = [[0, 3], [3, 1], [6, 0], [9, 0], [12, 1], [14, 3]];
    ok(M.keepsOn(M.track(P)).ok, 'the valley used here keeps the skater on');
    const mv = (i, x, y) => M.movePoint(P, i, x, y);
    { const r = mv(2, 1, 0).points; ok(r[2][0] - r[1][0] >= 1 - 1e-9 && M.keepsOn(M.track(r)).ok, 'an inner point pulled past its neighbour stays 1 m from it (at ' + r[2][0] + ')'); }
    eq(mv(2, 6.04, 0.26), { points: P.map((p, k) => k === 2 ? [6, 0.3] : p), limited: false }, 'a point lands on the 0.1 m grid, the others stay where they are');
    eq([mv(0, 5, 2.5).points[0], mv(0, -3, 2.5).points[0], mv(5, 9, 3.5).points[5]], [[0, 2.5], [0, 2.5], [14, 3.5]], 'an end moves up and down only');
    ok(mv(0, 0, 0).points[0][1] >= P[1][1], 'and no lower than the point next to it (' + mv(0, 0, 0).points[0][1] + ')');
    eq(mv(1, 3, 5.5).points[1], [3, 3], 'a point next to an end no higher than the end');
    const up = mv(3, 9, 2.5);
    ok(up.limited && M.keepsOn(M.track(up.points)).ok && up.points[3][1] < 2.5 && up.points[3][1] > 0, 'raising point 4 into a hump stops where the track still keeps the skater on (at ' + up.points[3][1] + ' m)');
    ok(!M.keepsOn(M.track(P.map((p, k) => k === 3 ? [9, Math.round((up.points[3][1] + 0.3) * 10) / 10] : p))).ok, 'and 0.3 m higher would not');
    eq(mv(3, 9, 0.5).limited, false, 'a move that keeps it on is not limited');
  }
  // 15. the presets (spec S17 item 6)
  {
    eq(M.PRESETS.map(p => p.id), ['halfpipe', 'double', 'friction', 'moon', 'flat', 'hill'], 'six presets');
    eq(M.PRESETS.map(p => [p.track, p.m, p.mu, p.place]), [['halfpipe', 50, 0, 'earth'], ['halfpipe', 100, 0, 'earth'], ['halfpipe', 50, 0.1, 'earth'], ['halfpipe', 50, 0, 'moon'], ['rampflat', 50, 0.1, 'earth'], ['hill', 50, 0, 'earth']],
      'their track, mass, friction and place');
    const st = id => { const p = M.presetById(id); return M.run({ track: p.track, m: p.m, mu: p.mu, g: M.PLACES[p.place].g, x0: M.presetStart(p) }); };
    for (const id of ['halfpipe', 'double', 'friction', 'moon']) ok(near(M.state(st(id)).h, 5, 1e-6), `${id} starts 5 m up`);
    const H = M.named('halfpipe');
    const bot = id => { const r = st(id); return until(M, r, s => s.x >= H.lowest.x); };
    ok(near(bot('double').speed, bot('halfpipe').speed, 1e-9) && near(bot('double').ke, 2 * bot('halfpipe').ke, 1e-6), 'Double the mass: the same speed at the bottom, twice the kinetic energy');
    ok(near(bot('moon').speed, Math.sqrt(2 * 1.62 * 5), 0.01), 'On the Moon: ' + bot('moon').speed.toFixed(3) + ' m/s at the bottom');
    {
      const p = M.presetById('hill'), x0 = M.presetStart(p), Hl = M.named('hill');
      ok(x0 < 1.7 && near(Hl.y(x0) - Hl.lowest.y, 2, 1e-6), 'Hill: not high enough starts 2 m up the left rim (x ' + x0.toFixed(2) + ')');
      const r = st('hill'); let maxX = 0;
      for (let i = 0; i < 480 * 12; i++) { M.step(r); maxX = Math.max(maxX, M.state(r).x); }
      ok(maxX < 5.6 && maxX > 3, 'and turns back before the 2.3 m hilltop at x 5.6 (furthest ' + maxX.toFixed(2) + ')');
    }
    {
      const p = M.presetById('flat'), r = st('flat'), R = M.named('rampflat');
      ok(near(p.startH, M.flatStart(), 1e-12) && p.startH > 1 && p.startH < 1.5, 'Flat run with friction is let go ' + p.startH.toFixed(3) + ' m up');
      const atFlat = until(M, r, s => s.x >= R.lowest.xFrom);
      const end = until(M, r, s => s.stuck, 40);
      ok(atFlat && end && near(end.x - R.lowest.xFrom, 10, 0.05), 'it slides 10 m along the flat and stops (' + (end && (end.x - R.lowest.xFrom).toFixed(3)) + ' m)');
      ok(atFlat && end && near(end.eth - atFlat.eth, 490.5, 1), 'friction made 490.5 J +/- 1 of thermal energy on the flat (' + (end && (end.eth - atFlat.eth).toFixed(2)) + ')');
      ok(end && near(end.eth, end.e0, end.e0 * 0.005) && end.ke === 0, 'and in the end all of its energy is thermal');
    }
  }
  // 13. words
  eq([M.fmt(2452.5, 1), M.fmt(-0.004, 2), M.fmt(-3.14159, 2), M.fmt(0, 0)], ['2452.5', '0.00', '−3.14', '0'], 'fmt: decimals, a true minus sign, no -0');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `model: ${base.length} failures` : 'model: every rule holds');

/* THE SWEEP: once, on the real file (too slow to run per mutant; the quick rules above carry the mutants) */
function sweep(M) {
  const bad = [];
  let runs = 0;
  const curv = (T, x) => { const q = T.slope(x), d = 1e-6; return (T.slope(x + d) - T.slope(x - d)) / (2 * d) / Math.pow(1 + q * q, 1.5); };
  for (const id of Object.keys(M.TRACKS)) {
    const T = M.named(id);
    for (const place of Object.values(M.PLACES)) {
      for (const mu of [0, 0.05, 0.15, 0.3]) {
        for (const below of [0, 2]) {
          const hs = below ? [0.01, 0.5, 2] : [0.01, 0.03, 0.1, 0.15, 0.5, 1, 2, 3, 5, T.highest.y - T.lowest.y];
          for (const h of hs) for (const sideName of ['left', 'right']) {
            const x0 = M.xAtHeight(T, h, sideName);
            if (x0 === null) continue;
            runs++;
            const r = M.run({ track: id, g: place.g, mu, x0, yRef: T.lowest.y - below });
            const s0 = M.state(r), tag = `${id} ${place.id} mu ${mu} h0 ${h} ${sideName}${below ? ' ref -2' : ''}`;
            let worst = 0, ethPrev = 0, top = s0.y, minN = 1e9, out = false, neg = false, back = false;
            for (let i = 0; i < 480 * 6; i++) {
              M.step(r);
              const s = M.state(r);
              worst = Math.max(worst, Math.abs(s.drift));
              if (s.eth < ethPrev - 1e-9) back = true;
              ethPrev = s.eth;
              top = Math.max(top, s.y);
              if (s.x < T.xMin - 1e-9 || s.x > T.xMax + 1e-9 || r.s < -1e-9 || r.s > T.length + 1e-9) out = true;
              if (s.pe < -1e-9 || s.ke < 0 || s.eth < 0) neg = true;
              const N = place.g / Math.sqrt(1 + s.slope * s.slope) + s.v * s.v * curv(T, s.x);
              minN = Math.min(minN, N / place.g);
            }
            const end = M.state(r);
            if (!(worst < 0.5)) bad.push(`${tag}: ${mu ? 'PE + KE + thermal' : 'the total'} moved ${worst.toFixed(3)} percent`);
            if (back) bad.push(`${tag}: the thermal energy went down`);
            if (mu > 0 && Math.abs(s0.slope) > mu && !(end.eth > 0)) bad.push(`${tag}: it slid with friction and made no thermal energy`);
            if (mu > 0 && Math.abs(s0.slope) <= mu && !(end.eth === 0 && end.x === s0.x)) bad.push(`${tag}: friction should have held it`);
            if (top > s0.y + 1e-3) bad.push(`${tag}: rose ${(top - s0.y).toFixed(4)} m above its start`);
            if (out) bad.push(`${tag}: left the ends of the track`);
            if (neg) bad.push(`${tag}: a negative energy`);
            if (!(minN > 0)) bad.push(`${tag}: the track would have to pull the skater on (N ${minN.toFixed(3)} m g)`);
          }
        }
      }
    }
  }
  return { bad, runs };
}
{
  const t0 = Date.now();
  const { bad, runs } = sweep(load());
  if (bad.length) { failed += bad.length; bad.slice(0, 20).forEach(m => console.log('  FAIL sweep: ' + m)); }
  else passed++;
  console.log(`sweep: ${runs} runs (3 tracks x 4 places x 4 frictions x starts), ${bad.length} problems, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (runs < 500) { failed++; console.log('  FAIL sweep: too few runs, ' + runs); }
}

/* THE DRAWN SWEEP: random drawn tracks, once on the real file, against an independent checker */
function drawnSweep(M) {
  const bad = [];
  let seed = 20261210, tried = 0, kept = 0, runs = 0, refused = 0, turns = 0, bottoms = 0;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const curv = (T, x) => { const q = T.slope(x), d = 1e-6; return (T.slope(Math.min(T.xMax, x + d)) - T.slope(Math.max(T.xMin, x - d))) / (Math.min(T.xMax, x + d) - Math.max(T.xMin, x - d)) / Math.pow(1 + q * q, 1.5); };
  while (kept < 60 && tried < 4000) {
    tried++;
    const xs = [0]; for (let i = 1; i < 5; i++) xs.push(i * 14 / 5 + (rnd() - 0.5) * 1.4); xs.push(14);
    const P = M.cleanDrawn(xs.map(x => [x, rnd() * 6]));
    if (!P) continue;
    const T = M.track(P);
    if (!M.keepsOn(T).ok) { refused++; continue; }
    kept++;
    const lowX = T.lowest.x;
    const starts = [T.xMin, T.xMax, M.xAtHeight(T, (T.highest.y - T.lowest.y) / 2, 'left'), M.xAtHeight(T, (T.highest.y - T.lowest.y) * 0.8, 'right')]
      .filter(x => x !== null && T.y(x) - T.lowest.y >= 0.05);
    for (const x0 of starts) for (const mu of [0, 0.1, 0.3]) for (const g of [9.81, 24.79]) {
      const r = M.run({ track: T, mu, g, x0 });
      const s0 = M.state(r), y0 = s0.y, tag = `${M.pointsText(P)} from x ${x0.toFixed(2)} mu ${mu} g ${g}`;
      if (mu > 0 && Math.abs(s0.slope) <= mu) continue;     /* friction holds it: covered by the sweep above */
      runs++;
      const dir = Math.sign(-s0.slope) || 1;
      let worst = 0, minN = Infinity, prev = s0, firstTurn = null, firstBottom = null, hitEnd = false;
      for (let i = 0; i < 480 * 6; i++) {
        M.step(r);
        const s = M.state(r);
        worst = Math.max(worst, Math.abs(s.drift));
        minN = Math.min(minN, (g / Math.sqrt(1 + s.slope * s.slope) + s.v * s.v * curv(T, s.x)) / g);
        if (!firstTurn && !hitEnd) {
          /* a bumper sends it back inside a substep, so it never sits at the end: a turn within 5 cm of an end
             (or with speed to spare) is a bounce, not a turn on the track */
          const nearEnd = Math.min(s.x - T.xMin, T.xMax - s.x) < 0.05;
          if (Math.sign(s.x - prev.x) === -dir || s.stuck) {
            if (nearEnd && !s.stuck) hitEnd = true;
            else firstTurn = Math.abs(s.x - x0) > 1e-3 ? s : null;
          }
          if (!firstBottom && (s.x - lowX) * (prev.x - lowX) <= 0 && Math.abs(prev.x - x0) > 1e-6) firstBottom = s;
        }
        prev = s;
      }
      if (!(worst < 0.5)) bad.push(`${tag}: ${mu ? 'PE + KE + thermal' : 'the total'} moved ${worst.toFixed(3)} percent`);
      if (!(minN > 0)) bad.push(`${tag}: the normal force went to ${minN.toFixed(3)} m g`);
      /* the independent checker: the work-energy theorem on the track's own shape. Friction work is mu m g |dx|, so
         while the skater has gone one way only, v^2 = 2 g (y0 - y) - 2 mu g |x - x0| */
      if (firstBottom) {
        bottoms++;
        const want2 = 2 * g * (y0 - T.y(firstBottom.x)) - 2 * mu * g * Math.abs(firstBottom.x - x0);
        if (want2 > 0.05 * g && !near(firstBottom.speed * firstBottom.speed, want2, want2 * 0.005)) bad.push(`${tag}: at the lowest point v^2 ${(firstBottom.speed ** 2).toFixed(4)}, the work-energy theorem says ${want2.toFixed(4)}`);
      }
      if (firstTurn) {
        turns++;
        const rubbed = mu * Math.abs(firstTurn.x - x0), fell = y0 - firstTurn.y;
        const tol = Math.max(0.01 * (y0 - T.lowest.y), 0.004);
        if (!near(fell, rubbed, tol)) bad.push(`${tag}: it turned back ${fell.toFixed(4)} m below its start, where ${mu ? 'friction over ' + Math.abs(firstTurn.x - x0).toFixed(3) + ' m accounts for ' + rubbed.toFixed(4) : 'it should be at its starting height'}`);
      }
    }
  }
  if (kept < 60) bad.push(`only ${kept} drawn tracks were kept from ${tried}`);
  return { bad, runs, kept, tried, refused, turns, bottoms };
}
{
  const t0 = Date.now();
  const res = drawnSweep(load());
  if (res.bad.length) { failed += res.bad.length; res.bad.slice(0, 20).forEach(m => console.log('  FAIL drawn sweep: ' + m)); }
  else passed++;
  console.log(`drawn sweep: ${res.kept} drawn tracks kept of ${res.tried} drawn (${res.refused} refused by keepsOn), ${res.runs} runs, ${res.bottoms} lowest-point and ${res.turns} turning checks, ${res.bad.length} problems, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (res.runs < 600 || res.turns < 300 || res.bottoms < 300) { failed++; console.log('  FAIL drawn sweep: too few runs or checks'); }
}

const MUTANTS = {
  // the spec's three
  'friction proportional to speed squared': s => s.replace('var vNew = v + (aG - sign(v) * fr) * dt;', 'var vNew = v + (aG - sign(v) * fr * v * v) * dt;'),
  'g of 10': s => s.replace("earth:   { id: 'earth',   name: 'Earth',   g: 9.81 }", "earth:   { id: 'earth',   name: 'Earth',   g: 10 }"),
  'omit the thermal term': s => s.replace('r.ethKg += r.mu * r.g * Math.abs(xNew - x);', ''),
  // and more
  'KE without the 1/2': s => s.replace('ke = 0.5 * r.m * r.v * r.v', 'ke = r.m * r.v * r.v'),
  'explicit Euler (s moved with the old v)': s => s.replace('var s = r.s + v * dt;', 'var s = r.s + r.v * dt;'),
  'no sticking': s => s.replace('if (Math.abs(q) <= r.mu) {', 'if (false) {'),
  'friction pushes back': s => s.replace('if (vNew * v < 0 && Math.abs(aG) <= fr) vNew = 0;', ''),
  'thermal counted along the track, not across': s => s.replace('Math.abs(xNew - x)', 'Math.abs(s - r.s)'),
  'reference at the highest point': s => s.replace('yRef: o.yRef === undefined ? tr.lowest.y : +o.yRef', 'yRef: o.yRef === undefined ? tr.highest.y : +o.yRef'),
  'a bumper that stops the skater': s => s.replace('if (s > tr.length) { s = 2 * tr.length - s; v = -v; }', 'if (s > tr.length) { s = tr.length; v = 0; }'),
  'no cap on mu': s => s.replace('mu: clamp(o.mu === undefined ? 0 : +o.mu, LIMITS.mu.min, LIMITS.mu.max)', 'mu: o.mu === undefined ? 0 : +o.mu'),
  'gravity along the track as g cos(th)': s => s.replace('var aG = -r.g * sin,', 'var aG = -r.g * cos * sign(q),'),
  'arithmetic-mean tangents (wiggles)': s => s.replace('m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);', 'm[i] = 3 * (d[i - 1] + d[i]);'),
  'Moon g 1.6': s => s.replace("moon:    { id: 'moon',    name: 'the Moon', g: 1.62 }", "moon:    { id: 'moon',    name: 'the Moon', g: 1.6 }"),
  // part 2 (AI-266)
  'one step, no substeps': s => s.replace('var SUB = 8;', 'var SUB = 1;'),
  'setRef leaves the starting total': s => s.replace('r.e0Kg += r.g * (r.yRef - y);', ''),
  'the h = 0 line may go above the lowest point': s => s.replace('clamp(+yRef, low - REF_BELOW, low)', 'clamp(+yRef, low - REF_BELOW, low + 2)'),
  'setPlace does not restart': s => s.replace('return restart(r, x0 === undefined ? r.track.xAt(r.s) : x0);', 'return r;'),
  'a friction change clears the thermal energy': s => s.replace('r.mu = clamp(+mu || 0, LIMITS.mu.min, LIMITS.mu.max);', 'r.mu = clamp(+mu || 0, LIMITS.mu.min, LIMITS.mu.max); r.ethKg = 0;'),
  'a friction change leaves it stuck': s => s.replace('if (r.stuck && !atRest(r)) r.stuck = false;', ''),
  'climb does not cross level pieces': s => s.replace('else if (Math.abs(yb - yc) > 1e-12) return { x: best, reached: false };', 'else return { x: best, reached: false };'),
  'climb only one way': s => s.replace('var a = walk(1), c = walk(-1);', 'var a = walk(1), c = { x: x, reached: false };'),
  'part 1\'s hill, peaked': s => s.replace('[[0, 3], [1.7, 0.75], [5.6, 2.3], [11, 0], [13, 1], [14, 3]]', '[[0, 6], [2.4, 0.4], [5, 3.5], [7.6, 0], [10, 2], [12, 6]]'),
  'part 1\'s ramp, kinked': s => s.replace('[[0, 5], [0.6, 4.2], [5, 0], [10, 0], [14, 0], [18, 0]]', '[[0, 5], [1.5, 2.2], [3, 0], [8, 0], [13, 0], [18, 0]]'),
  // part 3 (AI-287)
  'keepsOn without the speed term': s => s.replace('2 * (top - tr.y(x)) * tr.bendOn(k, t)', '0 * tr.bendOn(k, t)'),
  'keepsOn with no reserve': s => s.replace('var KEEP_MARGIN = 0.05;', 'var KEEP_MARGIN = -5;'),
  'a drawn end may slope down into its bumper': s => s.replace('P[0][1] = Math.max(P[0][1], P[1][1]);', ''),
  'movePoint takes any shape': s => s.replace('if (keepsOn(track(full)).ok) return { points: full, limited: false };', 'return { points: full, limited: false };'),
  'movePoint lets an end move sideways': s => s.replace("var lo = i === 0 ? DRAW.xMin", "var lo = i === 0 ? DRAW.xMin - 5"),
  'the flat run let go from 1.5 m': s => s.replace('PRESETS[4].startH = flatStart();', 'PRESETS[4].startH = 1.5;'),
  'the hill preset found from the lowest point': s => s.replace("startH: 2, side: 'first'", 'startH: 2'),
  'parsePoints without the length cap': s => s.replace("text.length > 120 || ", '')
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nenergy-skate-ramp model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
