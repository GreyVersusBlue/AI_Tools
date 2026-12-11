/* sm-particles.js — the particle picture of 139 States of Matter (improvement list S04 part 2, AI-261).
   `window.StatesParticles`. Pure: no DOM, no storage, no clock; every random number comes from a
   seeded generator, so the same seed and the same calls give the same picture. Held by
   Tools/states-of-matter/test/sm-particles.test.mjs (npm run test:states-of-matter-particles).

   THE PICTURE IS DRIVEN BY THE ENERGY MODEL AND NEVER THE OTHER WAY ROUND. sm-model.js's stateAt()
   gives the temperature T and the two fractions fMelt and fBoil; this file only decides how 96
   particles look at that T and those fractions. It has no energy of its own, no latent heat and no
   temperature of its own: a 2-D run of 96 particles cannot give clean flat parts on a heating curve
   and is not asked to. The page labels it "A model: 2-D, not to scale, nothing between the particles".

   WHICH PARTICLE IS IN WHICH STATE. Each particle has a fixed rank r_i in [0, 1): (k + 0.5) / 96 for
   its place k in a seeded order that puts the lattice's outside sites (top row and the two sides)
   ahead of its inside ones, with a seeded jitter, so a crystal melts from its surface in. Particle i
   is released from its lattice site when r_i < fMelt and is a gas particle when r_i < fBoil. So
   exactly counts(fMelt, fBoil) of the 96 are solid, liquid and gas, and a particle that melted first
   boils first.

   HOW EACH STATE MOVES (box W x H logical px, particle radius R, fixed dt 1/120 s, sealed box):
     solid   a damped spring to its home site in a 12 x 8 lattice sitting on the floor, kicked at random
             by an amount set by the target speed; its swing about the site is about speed / omega, so
             the rms displacement goes as sqrt(T in kelvin)
     liquid  short-range repulsion (no two particles overlap), weak cohesion to other liquid
             particles just beyond touching, mild gravity and the floor
     gas     walls only: no cohesion, no gravity; it still cannot overlap another particle. Against the liquid
             it bounces as off a solid and never moves it; one that is inside the liquid, below a liquid
             particle, rises through it as a bubble (gasOnLiquid, AI-271), so gas is never held under liquid
   A particle that freezes again while away from its site goes straight back to it at its own target
   speed (it passes through the others: the picture is not a collision model) and then joins the spring.
   THE SPEED LAW is the model's: every particle's target speed is S0 x speedRatio(T) x its own fixed
   factor (the 96 factors average exactly 1), with speedRatio(T) = sqrt(T_K / 273.15). After every
   step each state's particles are scaled by one factor so that their mean speed is the mean of their
   targets, so the mean speed of the picture at T is S0 x speedRatio(T) exactly, whatever the state:
   at a plateau the solid, liquid and gas particles move at the same average speed, which is the point
   of a flat curve. (The solid's spring is a damped one with random kicks; the scaling only trims the
   few percent its fixed step adds.)

   API
       StatesParticles.N, .COLS, .ROWS, .R, .S0, .DT
       StatesParticles.create({ w, h, seed })   a fresh picture, every particle solid on its site
       StatesParticles.rankOf(p)                the 96 ranks, in particle order
       StatesParticles.modeFor(r, fMelt, fBoil) 'solid' | 'liquid' | 'gas'
       StatesParticles.counts(fMelt, fBoil)     { solid, liquid, gas } as the ranks give them
       StatesParticles.targetSpeed(T)           S0 x speedRatio(T)
       StatesParticles.setState(p, st)          apply a stateAt() result (T, fMelt, fBoil); answers
                                                how many particles changed state
       StatesParticles.step(p, dt)              one fixed step of the motion
       StatesParticles.settle(p, n)             n steps, for a frame drawn without motion
       StatesParticles.holdSpeeds(p)            every state's speeds scaled to the target now (a jump, not a
                                                tween); step() does this every step
       StatesParticles.meanSpeed(p)             the mean speed of the 96, in px per second
       StatesParticles.inBounds(p)              true when every particle is wholly inside the box
       StatesParticles.rmsFromHome(p)           the rms distance of the solid particles from their sites
       StatesParticles.groupSpeeds(p)           each state's mean speed over the mean of its members' own
                                                factors (each is the target, a particle going back to its
                                                site counted with its state) */
(function (global) {
  'use strict';

  var COLS = 12, ROWS = 8, N = COLS * ROWS;
  var R = 8;                 /* particle radius, logical px */
  var GAP = 24;              /* lattice spacing: 2R + 8 */
  var S0 = 150;              /* px per second at 0 C */
  var DT = 1 / 120;
  /* the most a gas particle is pushed off one liquid particle in one of the step's four overlap passes (AI-278): pushed the
     whole overlap, up to 2R, by each of several neighbours in each pass, a gas particle with the heater on sometimes jumped
     38 px in one step; at 3 px a pass a full overlap (2R) still clears inside the four passes, and the biggest step is
     about 14 px (2 px a pass left a landing particle short of clear) */
  var GAS_PUSH = 3;
  var OMEGA = 50;            /* the solid's spring, rad/s: a swing of S0 / OMEGA, about 3 px, at 0 C */
  var GRAVITY = 1200;        /* px/s^2, liquid only: enough that the liquid lies flat across the floor */
  var COHESION = 1200;       /* px/s^2 at full pull, liquid to liquid only */
  var COHESION_RANGE = 2 * R + 10;
  var DAMP = 20;             /* the solid's damping, per second */
  var SQRT_HALF_PI = Math.sqrt(Math.PI / 2);   /* mean speed over the rms of one component, in 2-D */

  /* mulberry32: small, seedable, the same on every engine */
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* a standard normal number (Box-Muller), from the picture's own generator */
  function gauss(p) {
    var u = p.rand() || 1e-12, v = p.rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function speedRatio(T) { return Math.sqrt(Math.max(0, T + 273.15) / 273.15); }
  function targetSpeed(T) { return S0 * speedRatio(T); }

  function modeFor(r, fMelt, fBoil) { return r < fBoil ? 'gas' : r < fMelt ? 'liquid' : 'solid'; }

  /* how many of the ranks (k + 0.5) / N fall below f: the k with k + 0.5 < f N */
  function below(f) {
    var n = Math.ceil(f * N - 0.5 - 1e-9);
    return n < 0 ? 0 : n > N ? N : n;
  }
  function counts(fMelt, fBoil) {
    var released = below(fMelt), gas = Math.min(released, below(fBoil));
    return { solid: N - released, liquid: released - gas, gas: gas };
  }

  function create(opts) {
    var o = opts || {};
    var W = o.w || 380, H = o.h || 380, seed = o.seed === undefined ? 139 : o.seed;
    var rand = rng(seed);
    var p = { w: W, h: H, seed: seed, rand: rand, T: -20, v0: targetSpeed(-20), fMelt: 0, fBoil: 0,
      x: new Float64Array(N), y: new Float64Array(N), vx: new Float64Array(N), vy: new Float64Array(N),
      hx: new Float64Array(N), hy: new Float64Array(N), rank: new Float64Array(N), k: new Float64Array(N),
      mode: [], ret: [] };
    var left = (W - (COLS - 1) * GAP) / 2, floor = H - R - 1;
    var depth = [];
    for (var i = 0; i < N; i++) {
      var c = i % COLS, row = Math.floor(i / COLS);         /* row 0 is the top of the crystal */
      p.hx[i] = left + c * GAP;
      p.hy[i] = floor - (ROWS - 1 - row) * GAP;
      p.x[i] = p.hx[i]; p.y[i] = p.hy[i];
      p.mode.push('solid'); p.ret.push(false);
      depth.push({ i: i, d: Math.min(row, c, COLS - 1 - c) + rand() * 1.5 });
    }
    depth.sort(function (a, b) { return a.d - b.d || a.i - b.i; });
    depth.forEach(function (e, k) { p.rank[e.i] = (k + 0.5) / N; });
    /* each particle's own speed factor, spread 0.6 to 1.4, then scaled so the 96 average exactly 1 */
    var sum = 0;
    for (i = 0; i < N; i++) { p.k[i] = 0.6 + 0.8 * rand(); sum += p.k[i]; }
    for (i = 0; i < N; i++) p.k[i] *= N / sum;
    for (i = 0; i < N; i++) kick(p, i);
    return p;
  }

  /* a fresh velocity in a random direction, at the particle's target speed */
  function kick(p, i, upward) {
    var a = p.rand() * Math.PI * 2, s = p.v0 * p.k[i];
    p.vx[i] = Math.cos(a) * s;
    p.vy[i] = upward ? -Math.abs(Math.sin(a)) * s : Math.sin(a) * s;
  }

  function rankOf(p) { return Array.prototype.slice.call(p.rank); }

  function setState(p, st) {
    p.T = st.T; p.fMelt = st.fMelt; p.fBoil = st.fBoil; p.v0 = targetSpeed(st.T);
    var changed = 0;
    for (var i = 0; i < N; i++) {
      var m = modeFor(p.rank[i], st.fMelt, st.fBoil), was = p.mode[i];
      if (m === was) continue;
      changed++;
      p.mode[i] = m;
      p.ret[i] = m === 'solid';                              /* freezing: it first goes back to its site */
      if (m === 'gas' && was !== 'gas') kick(p, i, true);   /* leaves the surface going up */
      else if (was === 'solid') kick(p, i);                  /* off its site */
    }
    return changed;
  }

  function step(p, dt) {
    var h = dt || DT, W = p.w, H = p.h, i, j;
    var x = p.x, y = p.y, vx = p.vx, vy = p.vy, mode = p.mode;
    /* forces: the solid's spring, the liquid's gravity and cohesion */
    for (i = 0; i < N; i++) {
      var m = mode[i];
      if (m === 'solid' && p.ret[i]) {
        /* frozen again away from its site: it goes straight back at its own target speed, and joins the
           spring once it is there (a spring pulling from across the box would fling it far faster than the
           speed law allows) */
        var rx = p.hx[i] - x[i], ry = p.hy[i] - y[i], rd = Math.sqrt(rx * rx + ry * ry), rs = p.v0 * p.k[i];
        if (rd <= rs * h) { x[i] = p.hx[i]; y[i] = p.hy[i]; p.ret[i] = false; kick(p, i); }
        else { vx[i] = rx / rd * rs; vy[i] = ry / rd * rs; }
      } else if (m === 'solid') {
        /* a Langevin spring: pulled to its site, damped, and kicked at random by an amount set by the temperature */
        var sig = p.v0 * p.k[i] / SQRT_HALF_PI * Math.sqrt(2 * DAMP * h);
        vx[i] += (-OMEGA * OMEGA * (x[i] - p.hx[i]) - DAMP * vx[i]) * h + sig * gauss(p);
        vy[i] += (-OMEGA * OMEGA * (y[i] - p.hy[i]) - DAMP * vy[i]) * h + sig * gauss(p);
      } else if (m === 'liquid') {
        vy[i] += GRAVITY * h;
        for (j = 0; j < N; j++) {
          if (j === i || mode[j] !== 'liquid') continue;
          var dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
          if (d2 > COHESION_RANGE * COHESION_RANGE || d2 < 4 * R * R) continue;
          var d = Math.sqrt(d2);
          vx[i] += COHESION * dx / d * h; vy[i] += COHESION * dy / d * h;
        }
      }
    }
    /* the speed law: each state's particles together are scaled to their share of the target */
    holdSpeeds(p);
    for (i = 0; i < N; i++) { x[i] += vx[i] * h; y[i] += vy[i] * h; }
    /* no overlaps: push pairs apart. A solid particle is never pushed (a liquid or gas particle is pushed off it and
       bounces); two solid particles are left to their springs, whose swing is well inside the lattice's gap */
    for (var pass = 0; pass < 4; pass++) {
      for (i = 0; i < N; i++) {
        for (j = i + 1; j < N; j++) {
          var si = mode[i] === 'solid', sj = mode[j] === 'solid';
          if (si && sj) continue;
          var ex = x[j] - x[i], ey = y[j] - y[i], e2 = ex * ex + ey * ey, min = 2 * R;
          if (e2 >= min * min) continue;
          var e = Math.sqrt(e2) || 1e-6, push = (min - e);
          if (e2 === 0) { ex = 1; ey = 0; e = 1; }
          var ux = ex / e, uy = ey / e;
          if (si) { x[j] += ux * push; y[j] += uy * push; bounce(vx, vy, j, ux, uy); }
          else if (sj) { x[i] -= ux * push; y[i] -= uy * push; bounce(vx, vy, i, -ux, -uy); }
          else if (mode[i] === 'gas' && mode[j] === 'liquid') gasOnLiquid(x, y, vx, vy, i, -ux, -uy, push);
          else if (mode[i] === 'liquid' && mode[j] === 'gas') gasOnLiquid(x, y, vx, vy, j, ux, uy, push);
          else { x[i] -= ux * push / 2; y[i] -= uy * push / 2; x[j] += ux * push / 2; y[j] += uy * push / 2; }
        }
      }
    }
    /* the walls: reflect, and never let a particle past one */
    for (i = 0; i < N; i++) {
      if (x[i] < R) { x[i] = R; if (vx[i] < 0) vx[i] = -vx[i]; }
      else if (x[i] > W - R) { x[i] = W - R; if (vx[i] > 0) vx[i] = -vx[i]; }
      if (y[i] < R) { y[i] = R; if (vy[i] < 0) vy[i] = -vy[i]; }
      else if (y[i] > H - R) { y[i] = H - R; if (vy[i] > 0) vy[i] = -vy[i]; }
    }
  }

  /* every state's group of particles is scaled by one factor so its mean speed is v0 times the mean of its members'
     own factors; the 96 together then average exactly v0. One factor per group, not per particle, so gravity can
     still slow a liquid particle that is climbing (another one is sped up to pay for it). */
  function holdSpeeds(p) {
    var groups = { solid: [0, 0], liquid: [0, 0], gas: [0, 0] }, i, g;
    for (i = 0; i < N; i++) {
      g = p.ret[i] ? null : groups[p.mode[i]];
      if (!g) continue;
      g[0] += Math.sqrt(p.vx[i] * p.vx[i] + p.vy[i] * p.vy[i]); g[1] += p.k[i];
    }
    for (i = 0; i < N; i++) {
      g = p.ret[i] ? null : groups[p.mode[i]];
      if (!g) continue;
      if (g[0] < 1e-6) { kick(p, i); continue; }
      var f = p.v0 * g[1] / g[0];
      p.vx[i] *= f; p.vy[i] *= f;
    }
  }

  /* a particle pushed off a solid: its velocity's part into the solid is turned round */
  function bounce(vx, vy, i, ux, uy) {
    var into = vx[i] * ux + vy[i] * uy;
    if (into < 0) { vx[i] -= 2 * into * ux; vy[i] -= 2 * into * uy; }
  }

  /* a gas particle g touching a liquid one; (ux, uy) is the unit vector from the liquid particle to g. The liquid is not
     moved: its gravity and cohesion hold it. (Before AI-271 the push was shared and only a solid turned a velocity round,
     so the liquid's gravity pressed the gas down through it until the gas covered the floor under the liquid.) Two cases:
       g is below the liquid particle's centre (uy > 0): g is a bubble inside the liquid. It is not pushed out (that would
         press it back down) and it is sent upward, so it rises through the liquid and leaves at the surface, as a bubble
         does; for that moment it is drawn over the liquid particle.
       g is level with it or above: g is pushed clear and bounces off the liquid's surface, as off a solid.
     So a gas particle is among the liquid only on its way up, and is never held under it. */
  function gasOnLiquid(x, y, vx, vy, g, ux, uy, push) {
    if (uy > 0) { if (vy[g] > 0) vy[g] = -vy[g]; return; }
    if (push > GAS_PUSH) push = GAS_PUSH;
    x[g] += ux * push; y[g] += uy * push;
    bounce(vx, vy, g, ux, uy);
  }

  function settle(p, n) { for (var i = 0; i < n; i++) step(p, DT); }

  function meanSpeed(p) {
    var s = 0;
    for (var i = 0; i < N; i++) s += Math.sqrt(p.vx[i] * p.vx[i] + p.vy[i] * p.vy[i]);
    return s / N;
  }

  function groupSpeeds(p) {
    var g = { solid: [0, 0], liquid: [0, 0], gas: [0, 0] }, out = {};
    for (var i = 0; i < N; i++) { var e = g[p.mode[i]]; e[0] += Math.sqrt(p.vx[i] * p.vx[i] + p.vy[i] * p.vy[i]); e[1] += p.k[i]; }
    Object.keys(g).forEach(function (m) { if (g[m][1] > 0) out[m] = g[m][0] / g[m][1]; });
    return out;
  }

  function inBounds(p) {
    for (var i = 0; i < N; i++) {
      if (!(p.x[i] >= R - 1e-9 && p.x[i] <= p.w - R + 1e-9 && p.y[i] >= R - 1e-9 && p.y[i] <= p.h - R + 1e-9)) return false;
    }
    return true;
  }

  function rmsFromHome(p) {
    var s = 0, n = 0;
    for (var i = 0; i < N; i++) {
      if (p.mode[i] !== 'solid') continue;
      var dx = p.x[i] - p.hx[i], dy = p.y[i] - p.hy[i];
      s += dx * dx + dy * dy; n++;
    }
    return n ? Math.sqrt(s / n) : 0;
  }

  global.StatesParticles = {
    N: N, COLS: COLS, ROWS: ROWS, R: R, S0: S0, DT: DT, OMEGA: OMEGA,
    create: create, rankOf: rankOf, modeFor: modeFor, counts: counts, targetSpeed: targetSpeed,
    setState: setState, step: step, settle: settle, holdSpeeds: holdSpeeds,
    meanSpeed: meanSpeed, groupSpeeds: groupSpeeds, inBounds: inBounds, rmsFromHome: rmsFromHome
  };
})(typeof window !== 'undefined' ? window : globalThis);
