// fm-model.test.mjs — ForcesModel (Tools/forces-and-motion/fm-model.js), 140 Forces & Motion (S06 part 1, AI-234).
// The spec's "Done when" for the model: m 2, F 4, mu 0 gives a = 2 m/s^2, v(3 s) = 6.00 +/- 0.02, x(3 s) = 9.00 +/- 0.05;
// m 2, F 4, mu 0.1 gives fk = 1.96 and a = 1.02 (+/- 0.001); m 2, F 2, mu 0.1 stays at rest after 5 s (static limit
// 2.45 N); at v = 3, F = 0, mu 0.1 the cart stops after 3.06 +/- 0.03 s and travels 4.59 +/- 0.05 m, and the same for
// m = 5 (mass does not change the coasting distance); mu 0 and F 0 at v = 3 keeps v = 3 after 10 s; the end-of-track
// stop sets v = 0; the signs of Fnet and v match the status line. Then the surfaces, the clamps, the arrow scale and
// the words. Then each rule is run against a deliberately broken copy of the file (the spec's two mutants, friction
// in the direction of motion and static limit equal to kinetic, and more), which must fail it.
//   node Tools/forces-and-motion/test/fm-model.test.mjs   (npm run test:forces-motion)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/forces-and-motion/fm-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.ForcesModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* a small seeded generator for the random sweep, so a failure repeats */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const rest = { x: 0, v: 0, t: 0 };
  const P = (m, F, mu, pushing) => ({ m, F, mu, pushing: pushing !== false });

  // the constants, as the spec gives them
  eq([M.G, M.STATIC_RATIO, M.TRACK, M.DT, M.STEP_S, M.PX_PER_N], [9.8, 1.25, 12, 1 / 240, 1 / 20, 12], 'g 9.8, fs = 1.25 fk, a 12 m track, dt 1/240 s, Step 1/20 s, 12 px per N');
  eq(M.SURFACES.map(s => [s.label, s.mu]), [['No friction', 0], ['Ice', 0.03], ['Smooth floor', 0.1], ['Wood', 0.3], ['Carpet', 0.5]], 'the five surfaces and their friction coefficients');
  eq([M.LIMITS.m.min, M.LIMITS.m.max, M.LIMITS.m.step, M.LIMITS.m.value], [0.5, 5, 0.5, 2], 'mass 0.5 to 5.0 kg step 0.5, default 2.0');
  eq([M.LIMITS.F.min, M.LIMITS.F.max, M.LIMITS.F.step, M.LIMITS.F.value], [-10, 10, 0.5, 4], 'push -10 to 10 N step 0.5, default 4.0');
  eq([M.LIMITS.mu.min, M.LIMITS.mu.max, M.LIMITS.mu.step], [0, 0.8, 0.01], 'friction coefficient 0 to 0.8 step 0.01');

  // 1. m 2, F 4, mu 0: a = 2, v(3) = 6.00, x(3) = 9.00
  {
    const p = P(2, 4, 0);
    ok(near(M.forces(rest, p).a, 2, 1e-12), 'm 2, F 4, mu 0: a = 2 m/s^2 (got ' + M.forces(rest, p).a + ')');
    const r = M.run(rest, p, 3);
    ok(r.steps === 720, '3 s is 720 steps of 1/240 s (got ' + r.steps + ')');
    ok(near(r.state.t, 3, 1e-9), 'and the clock reads 3 s (got ' + r.state.t + ')');
    ok(near(r.state.v, 6, 0.02), 'v(3 s) = 6.00 +/- 0.02 (got ' + r.state.v.toFixed(4) + ')');
    ok(near(r.state.x, 9, 0.05), 'x(3 s) = 9.00 +/- 0.05 (got ' + r.state.x.toFixed(4) + ')');
    ok(near(M.forces(r.state, p).a, 2, 1e-12), 'and a is still 2 while it moves');
    // semi-implicit Euler, as the spec names it: after n steps x = a dt^2 n(n+1)/2 exactly (explicit Euler gives n(n-1)/2)
    ok(near(r.state.x, 2 * (1 / 240) ** 2 * 720 * 721 / 2, 1e-9), 'semi-implicit Euler: x(3 s) = a dt^2 x 720 x 721 / 2 = 9.0125 (got ' + r.state.x + ')');
  }

  // 2. m 2, F 4, mu 0.1: fk = 1.96, a = 1.02
  {
    const p = P(2, 4, 0.1);
    const f0 = M.forces(rest, p);
    ok(near(f0.fk, 1.96, 1e-9), 'm 2, mu 0.1: fk = 0.1 x 2 x 9.8 = 1.96 N (got ' + f0.fk + ')');
    ok(near(f0.weight, 19.6, 1e-9) && near(f0.normal, 19.6, 1e-9), 'weight = normal force = 19.6 N on a level track');
    ok(near(f0.fs, 2.45, 1e-9), 'the static limit is 1.25 x 1.96 = 2.45 N (got ' + f0.fs + ')');
    ok(f0.regime === 'starting' && near(f0.a, 1.02, 0.001) && near(f0.friction, -1.96, 1e-9), 'from rest a 4 N push beats 2.45 N: a = (4 - 1.96)/2 = 1.02, friction 1.96 N to the left: ' + JSON.stringify(f0));
    const r = M.run(rest, p, 1);
    const f1 = M.forces(r.state, p);
    ok(f1.regime === 'moving' && near(f1.a, 1.02, 0.001) && near(f1.net, 2.04, 1e-9), 'moving, a = 1.02 +/- 0.001 and Fnet = 2.04 N: ' + JSON.stringify(f1));
    ok(near(M.run(rest, p, 3).state.v, 3.06, 0.02), 'so v(3 s) = 3.06');
    // the same push to the left
    const L = M.run({ x: 12, v: 0, t: 0 }, P(2, -4, 0.1), 1);
    ok(near(M.forces(L.state, P(2, -4, 0.1)).a, -1.02, 0.001) && L.state.v < 0, 'a 4 N push to the left gives a = -1.02, the cart moving left');
  }

  // 3. m 2, F 2, mu 0.1: stays at rest after 5 s
  {
    const p = P(2, 2, 0.1);
    const f = M.forces(rest, p);
    ok(f.regime === 'static' && f.net === 0 && f.a === 0 && near(f.friction, -2, 1e-12), 'a 2 N push under the 2.45 N limit: static friction 2 N back, net 0: ' + JSON.stringify(f));
    const r = M.run({ x: 3, v: 0, t: 0 }, p, 5);
    ok(r.state.v === 0 && r.state.x === 3, 'm 2, F 2, mu 0.1 is still at rest, where it started, after 5 s: ' + JSON.stringify(r.state));
    const r0 = M.run(rest, p, 5);
    ok(r0.state.x === 0 && r0.state.v === 0, 'and from 0 m it stays at 0 m');
    ok(M.forces(rest, P(2, 2.5, 0.1)).regime === 'starting', 'a 2.5 N push beats the 2.45 N limit');
  }

  // 4. coasting: v 3, F 0, mu 0.1 stops after 3.06 s and 4.59 m, for any mass
  for (const m of [2, 5, 0.5]) {
    const p = P(m, 0, 0.1);
    const r = M.run({ x: 1, v: 3, t: 0 }, p, 10);
    ok(r.stopT !== null && near(r.stopT, 3.06, 0.03), `m ${m}, v 3, F 0, mu 0.1: stops after 3.06 +/- 0.03 s (3/0.98; got ${r.stopT})`);
    ok(near(r.state.x - 1, 4.59, 0.05), `and travels 4.59 +/- 0.05 m (9/1.96; got ${(r.state.x - 1).toFixed(4)})`);
    ok(r.state.v === 0, 'and then stays stopped: ' + r.state.v);
  }
  {
    const a = M.run({ x: 1, v: 3, t: 0 }, P(2, 0, 0.1), 10), b = M.run({ x: 1, v: 3, t: 0 }, P(5, 0, 0.1), 10);
    ok(near(a.state.x, b.state.x, 1e-9) && near(a.stopT, b.stopT, 1e-9), 'mass does not change the coasting distance or time: ' + a.state.x + ' / ' + b.state.x);
    const c = M.run({ x: 1, v: 3, t: 0 }, P(2, 0, 0.3), 10);
    ok(c.state.x < a.state.x, 'more friction coasts less far');
    const back = M.run({ x: 11, v: -3, t: 0 }, P(2, 0, 0.1), 10);
    ok(near(back.state.x, 11 - 4.59, 0.05) && back.state.v === 0, 'coasting to the left: the same 4.59 m, and it stops: ' + JSON.stringify(back.state));
  }
  {
    // a released push: the cart slows by friction only
    const p = P(2, 4, 0.1, false);
    const f = M.forces({ x: 2, v: 3, t: 0 }, p);
    ok(f.push === 0 && near(f.a, -0.98, 1e-9) && f.regime === 'moving', 'push released while moving right: a = -0.98 (friction only): ' + JSON.stringify(f));
    eq(M.status({ x: 2, v: 3, t: 0 }, p).text, 'Slowing down: friction only', 'and the status says friction only');
  }

  // 5. no friction, no push: v = 3 stays 3 (on a track long enough: the 12 m track would stop it at 4 s)
  {
    const r = M.run({ x: 0, v: 3, t: 0 }, P(2, 0, 0), 10, { track: false });
    ok(r.state.v === 3 && near(r.state.x, 30, 1e-6), 'mu 0 and F 0 at v = 3 keeps v = 3 after 10 s (and has gone 30 m): ' + JSON.stringify(r.state));
    eq(M.status({ x: 5, v: 3, t: 0 }, P(2, 0, 0)).text, 'Constant speed', 'and the status says constant speed');
    const r2 = M.run({ x: 0, v: 0, t: 0 }, P(2, 4, 0), 2);
    const coast = M.run(r2.state, P(2, 4, 0, false), 1);
    ok(near(coast.state.v, r2.state.v, 1e-12), 'push for 2 s, then release with no friction: the speed stays what it was (' + r2.state.v.toFixed(3) + ' m/s)');
  }

  // 6. the end of the track
  {
    const r = M.run(rest, P(2, 4, 0), 10);
    ok(r.state.x === 12 && r.state.v === 0 && r.state.end !== undefined, 'pushed for 10 s with no friction the cart stops dead at 12 m with v = 0: ' + JSON.stringify(r.state));
    const f = M.forces(r.state, P(2, 4, 0));
    ok(f.regime === 'end' && f.net === 0 && f.a === 0 && f.friction === 0, 'held at the end: net 0, a 0: ' + JSON.stringify(f));
    eq(M.status(r.state, P(2, 4, 0)).text, 'Stopped: the end of the track pushes back', 'and the status says the end of the track pushes back');
    eq(M.status(r.state, P(2, 4, 0, false)).text, 'Not moving: at the end of the track, no push', 'released there: at the end, no push');
    const hit = M.step({ x: 11.999, v: 2, t: 0 }, P(2, 0, 0), 1 / 240);
    ok(hit.x === 12 && hit.v === 0 && hit.end === 'right', 'the step that reaches 12 m sets x 12, v 0, end right: ' + JSON.stringify(hit));
    const left = M.step({ x: 0.001, v: -2, t: 0 }, P(2, 0, 0), 1 / 240);
    ok(left.x === 0 && left.v === 0 && left.end === 'left', 'and at 0 m going left, x 0, v 0, end left: ' + JSON.stringify(left));
    const away = M.run({ x: 12, v: 0, t: 0 }, P(2, -4, 0), 1);
    ok(away.state.x < 12 && away.state.v < 0, 'a push away from the end moves it off again');
    eq(M.status(rest, P(2, -4, 0.1)).id, 'end', 'at 0 m pushed to the left: held by the end');
  }

  // 7. the signs of Fnet and v match the status line, over a random sweep, and every status is reachable
  {
    const r = rng(20261207);
    const seen = new Set();
    let mism = 0, first = '';
    for (let i = 0; i < 20000; i++) {
      const m = 0.5 + Math.floor(r() * 10) * 0.5;
      const F = -10 + Math.floor(r() * 41) * 0.5;
      const mu = Math.floor(r() * 81) / 100;
      const pushing = r() < 0.8;
      const v = r() < 0.25 ? 0 : (r() * 12 - 6);
      const x = r() < 0.1 ? (r() < 0.5 ? 0 : 12) : r() * 12;
      const s = { x, v, t: 0 }, p = P(m, F, mu, pushing);
      const f = M.forces(s, p), st = M.status(s, p);
      seen.add(st.id);
      const sn = Math.sign(f.net), sv = Math.sign(v);
      let want;
      if (f.regime === 'end') want = 'end';
      else if (sv === 0 && M.push(p) === 0 && (x === 0 || x === 12)) want = 'endStill';
      else if (sv === 0 && sn === 0) want = M.push(p) === 0 ? 'still' : 'stuck';
      else if (sn === 0) want = 'constant';
      else if (sv === 0 || sn === sv) want = 'speeding';
      else want = 'slow';
      const got = st.id.startsWith('slow') ? 'slow' : st.id;
      if (got !== want) { mism++; if (!first) first = JSON.stringify({ s, p, f, st }); }
      // and the model agrees with its own status over the next step: speeding up raises |v|, slowing lowers it
      if (f.regime !== 'end' && sv !== 0) {
        const n = M.step(s, p, 1 / 240, { track: false });
        if (st.id === 'speeding' && !(Math.abs(n.v) > Math.abs(v))) { mism++; if (!first) first = 'speeding but |v| fell: ' + JSON.stringify({ s, p, n }); }
        /* slowing: |v| falls, or (a push beyond the limit against the motion) v goes through 0 within the step */
        if (st.id.startsWith('slow') && !(Math.abs(n.v) < Math.abs(v) || Math.sign(n.v) !== sv)) { mism++; if (!first) first = 'slowing but |v| rose: ' + JSON.stringify({ s, p, n }); }
        if (st.id === 'constant' && n.v !== v) { mism++; if (!first) first = 'constant but v changed: ' + JSON.stringify({ s, p, n }); }
      }
      // friction never points the same way as the motion
      if (sv !== 0 && f.regime === 'moving' && Math.sign(f.friction) === sv && f.friction !== 0) { mism++; if (!first) first = 'friction along the motion: ' + JSON.stringify({ s, p, f }); }
    }
    ok(mism === 0, 'over 20,000 random states the status line matches the signs of Fnet and v, and the next step agrees (' + mism + ' wrong; first ' + first + ')');
    eq([...seen].sort(), ['constant', 'end', 'endStill', 'slowAgainst', 'slowFriction', 'slowPushOnly', 'slowWeakPush', 'speeding', 'still', 'stuck'], 'every status comes up in the sweep');
  }
  eq(M.status({ x: 3, v: 0, t: 0 }, P(2, 0, 0.1)).text, 'Not moving: no push', 'at rest with no push: not moving, no push');
  eq(M.status(rest, P(2, 0, 0.1)).text, 'Not moving: at the end of the track, no push', 'at rest at 0 m with no push: says it is at the end');
  eq(M.status(rest, P(2, 2, 0.1)).text, 'Not moving: push is below the friction limit', 'the spec\'s status for a push under the limit');
  eq(M.status({ x: 3, v: 1, t: 0 }, P(2, 4, 0.1)).text, 'Speeding up', 'pushing harder than friction: speeding up');
  eq(M.status({ x: 3, v: 1, t: 0 }, P(2, 1, 0.1)).text, 'Slowing down: friction is bigger than the push', 'a push smaller than friction: slowing down');
  eq(M.status({ x: 3, v: 1, t: 0 }, P(2, -4, 0.1)).text, 'Slowing down: the push and friction both point against the motion', 'pushing against the motion');
  eq(M.status({ x: 3, v: 1, t: 0 }, P(2, -4, 0)).text, 'Slowing down: the push points against the motion', 'pushing against the motion with no friction: friction is not named');

  // a push against the motion, beyond the limit: it slows, turns round and speeds up the other way
  {
    const p = P(2, -6, 0.1);
    const r = M.run({ x: 6, v: 1, t: 0 }, p, 2);
    ok(r.state.v < 0, 'a 6 N push against a cart moving right turns it round: ' + JSON.stringify(r.state));
    const stick = M.run({ x: 6, v: 1, t: 0 }, P(2, -2, 0.1), 2);
    ok(stick.state.v === 0 && near(stick.stopT, 1 / ((2 + 1.96) / 2), 0.01), 'a 2 N push against it (under the 2.45 N limit) stops it and it stays: ' + JSON.stringify(stick));
  }

  // surfaces, clamps
  eq([M.surfaceFor(0), M.surfaceFor(0.03), M.surfaceFor(0.1), M.surfaceFor(0.3), M.surfaceFor(0.5), M.surfaceFor(0.11), M.surfaceFor(0.8)], ['none', 'ice', 'smooth', 'wood', 'carpet', 'custom', 'custom'], 'a coefficient names its surface, or Custom');
  eq(M.surfaceById('carpet').mu, 0.5, 'surfaceById');
  eq(M.clampParams({ m: 9, F: -30, mu: 2, pushing: true }), { m: 5, F: -10, mu: 0.8, pushing: true }, 'clampParams holds mass to 5, push to -10, mu to 0.8 (never above)');
  eq(M.clampParams({ m: 0.74, F: 3.3, mu: 0.123, pushing: false }), { m: 0.5, F: 3.5, mu: 0.12, pushing: false }, 'and rounds to the sliders\' steps');
  eq(M.clampParams({ m: 'x', F: NaN }), { m: 2, F: 4, mu: 0.1, pushing: true }, 'and puts junk back to the defaults');

  // the arrow scale
  ok(M.arrowScale(P(2, 4, 0.1), 130) === 12, 'the default settings draw arrows at 12 px per N');
  ok(near(M.arrowScale(P(5, 10, 0.8), 130), 130 / (10 + 39.2), 1e-9), 'a 10 N push on 5 kg at the largest coefficient (0.8) scales down so 49.2 N fits in 130 px');
  ok(M.arrowScale(P(2, 0, 0), 130) === 12, 'no force at all: 12 px per N');
  ok(M.arrowScale(P(2, 4, 0.1, false), 130) === M.arrowScale(P(2, 4, 0.1), 130), 'releasing the push does not change the scale');

  // words
  eq([M.forceWords(1.96), M.forceWords(-1.96), M.forceWords(0), M.forceWords(-0.001), M.vecWords(-3, 'm/s'), M.fmt(-1.5, 1), M.fmt(-0.004, 2)],
    ['1.96 N right', '1.96 N left', '0.00 N', '0.00 N', '3.00 m/s left', '−1.5', '0.00'], 'directions in words, never a bare minus on a force');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `model: ${base.length} failures` : 'model: every rule holds');

const MUTANTS = {
  'friction in the direction of motion': s => s.replace('friction = -sign(s.v) * fk; regime = \'moving\';', 'friction = sign(s.v) * fk; regime = \'moving\';'),
  'static limit equal to kinetic': s => s.replace('var STATIC_RATIO = 1.25;', 'var STATIC_RATIO = 1;'),
  'friction from rest along the push': s => s.replace('friction = -sign(F) * fk; regime = \'starting\';', 'friction = sign(F) * fk; regime = \'starting\';'),
  'no sticking: friction carries v through 0': s => s.replace('&& Math.abs(f.push) <= f.fs) v = 0;', '&& false) v = 0;'),
  'explicit Euler (x moves with the old v)': s => s.replace('var x = s.x + v * dt;', 'var x = s.x + s.v * dt;'),
  'friction from weight in kg (no g)': s => s.replace('var weight = p.m * G;', 'var weight = p.m;'),
  'a = F/m ignoring friction': s => s.replace('a: net / p.m, regime: regime };', 'a: F / p.m, regime: regime };'),
  'no end-of-track stop': s => s.replace('if (x >= TRACK && v > 0) { x = TRACK; v = 0; end = \'right\'; }', 'if (false) {}'),
  'the end of the track does not hold': s => s.replace("if (s.x >= TRACK - EPS && F > 0) return 'right';", ''),
  'g = 10': s => s.replace('var G = 9.8;', 'var G = 10;'),
  'status ignores the sign of v': s => s.replace("else if (isZero(s.v) || sign(f.net) === sign(s.v)) id = 'speeding';", "else if (true) id = 'speeding';"),
  'status names friction when there is none': s => s.replace("else id = isZero(f.fk) ? 'slowPushOnly' : 'slowAgainst';", "else id = 'slowAgainst';"),
  'status: slowing words swapped': s => s.replace("else if (sign(f.push) === sign(s.v)) id = 'slowWeakPush';", "else if (sign(f.push) !== sign(s.v)) id = 'slowWeakPush';"),
  'pushing off still pushes': s => s.replace("function push(p) { return p.pushing === false ? 0 : p.F; }", 'function push(p) { return p.F; }'),
  'mu allowed above 0.8': s => s.replace('mu: { min: 0, max: 0.8, step: 0.01', 'mu: { min: 0, max: 1, step: 0.01'),
  'arrow scale not capped at 12': s => s.replace('return Math.min(PX_PER_N, room / most);', 'return room / most;'),
  'forces with a bare minus': s => s.replace("return mag + ' ' + unit + (v > 0 ? ' right' : ' left');", "return fmt(v, d) + ' ' + unit;")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nforces-and-motion model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
