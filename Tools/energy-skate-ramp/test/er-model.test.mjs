// er-model.test.mjs — RampModel (Tools/energy-skate-ramp/er-model.js), 144 Energy Skate Ramp (S17, AI-238).
// The spec's "Done when" for the model, with g = 9.81: released from rest at h = 5 m the skater reaches the bottom at
// v = 9.905 +/- 0.01; m = 50: PE(top) = 2452.5 J and KE(bottom) = 2452.5 J (+/- 0.5); the same bottom speed for m = 100;
// on the Moon v = sqrt(2 x 1.62 x 5) = 4.02; on the frictionless half-pipe the total drifts under 0.5 percent over 10 s
// (3 or more passes) and the far side's rise reaches 5.0 m within 1 percent; with mu = 0.1 on a 10 m flat run
// Eth = 0.1 x 50 x 9.81 x 10 = 490.5 J +/- 1; a skater at rest on a slope with tan(th) < mu sticks; PE + KE + Eth stays
// within 0.5 percent with friction on the hill. Then: the skater never rises above its start; the track has no
// wiggles; the bumpers keep energy; mass changes nothing in the motion; the helpers and the words. Then each rule is
// run against deliberately broken copies of the file (the spec's three mutants and more), each of which must fail.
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
  // 13. words
  eq([M.fmt(2452.5, 1), M.fmt(-0.004, 2), M.fmt(-3.14159, 2), M.fmt(0, 0)], ['2452.5', '0.00', '−3.14', '0'], 'fmt: decimals, a true minus sign, no -0');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `model: ${base.length} failures` : 'model: every rule holds');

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
  'Moon g 1.6': s => s.replace("moon:    { id: 'moon',    name: 'the Moon', g: 1.62 }", "moon:    { id: 'moon',    name: 'the Moon', g: 1.6 }")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nenergy-skate-ramp model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
