/* fm-model.js — ForcesModel, the physics of 140 Forces & Motion (improvement list S06, AI-234).

   A cart on a straight, level track, in one dimension. Right is +, left is -. Pure: no DOM, no storage, no
   clock; the page keeps the state and calls step() at a fixed dt. Held by test/fm-model.test.mjs.

   THE RULES (the spec's, science.md "### S06" item 2):
     - g = 9.8 m/s^2. The track runs from x = 0 to x = 12 m; x is where the cart's middle is. At an end the cart
       stops dead (v = 0): "end of track".
     - Weight W = m*g, down. The track pushes up with the normal force N, equal to W on a level track.
     - Kinetic friction fk = mu*N, against the motion.
     - The static friction limit fs = 1.25*fk. A TEACHING SIMPLIFICATION: real surfaces have a static coefficient of
       their own, often (not always) larger than the kinetic one; one fixed ratio keeps a single "friction
       coefficient" slider while still showing that a push has to beat a limit before a resting cart moves.
     - At rest: if |F| <= fs the cart stays put (static friction matches the push, so the net force is 0);
       otherwise Fnet = F - sign(F)*fk.
     - Moving: Fnet = F - sign(v)*fk. If a step would take v through 0 (or to 0) and |F| <= fs, the cart sticks:
       v = 0.
     - a = Fnet/m, then semi-implicit Euler at dt = 1/240 s: v += a*dt, then x += v*dt.
   F is the push when "Pushing" is on and 0 when the push is released.

   API (window.ForcesModel):
     G, STATIC_RATIO, TRACK, DT, STEP_S, LIMITS, SURFACES
     sign(v)
     surfaceById(id), surfaceFor(mu)      'custom' when mu matches no surface
     clampParams(p)                       { m, F, mu, pushing } held to the sliders' ranges and steps
     push(p)                              the push acting now (0 when pushing is off)
     forces(s, p)                         { push, weight, normal, fk, fs, friction, net, a, regime }
                                          regime: 'static' | 'starting' | 'moving' | 'end'
     step(s, p, dt)                       the next state { x, v, t, end }; end is 'left' | 'right' | null
     run(s, p, seconds, opts)             many steps; opts { dt, track, untilStop } -> { state, steps, stopT }
     status(s, p)                         { id, text } the status line
     arrowScale(p, room)                  px per N for the arrows: 12, or less so the longest one fits in room
     fmt(v, d), forceWords(v), vecWords(v, unit)
   Part 3 (AI-269):
     releaseDue(p, t, releaseAt)          true when a timed release is due: pushing, releaseAt set, t >= releaseAt
     run(s, p, seconds, { release })      a run whose push is released at `release` seconds (a preset's)
     PRESETS, presetById(id)              the six setups, each { id, label, m, F, mu, release, say }
     PREDICT                              the three questions, each { id, question, choices, explain }
     answer(id)                           a predict question's answer, worked out by running this model:
                                          'mass' -> 'half' | 'double' | 'same', 'coast' -> 'slower' | 'same' |
                                          'faster', 'small' -> 'yes' | 'no'
*/
(function (root) {
  'use strict';

  var G = 9.8;
  var STATIC_RATIO = 1.25;          /* fs = 1.25 * fk, the teaching simplification above */
  var TRACK = 12;                   /* metres */
  var DT = 1 / 240;                 /* seconds per step */
  var STEP_S = 1 / 20;              /* what one press of Step advances */
  var EPS = 1e-9;
  var PX_PER_N = 12;

  var LIMITS = {
    m:  { min: 0.5, max: 5, step: 0.5, value: 2 },
    F:  { min: -10, max: 10, step: 0.5, value: 4 },
    mu: { min: 0, max: 0.8, step: 0.01, value: 0.10 }
  };

  var SURFACES = [
    { id: 'none', label: 'No friction', mu: 0 },
    { id: 'ice', label: 'Ice', mu: 0.03 },
    { id: 'smooth', label: 'Smooth floor', mu: 0.10 },
    { id: 'wood', label: 'Wood', mu: 0.30 },
    { id: 'carpet', label: 'Carpet', mu: 0.50 }
  ];

  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function isZero(v) { return Math.abs(v) < EPS; }

  function surfaceById(id) {
    for (var i = 0; i < SURFACES.length; i++) if (SURFACES[i].id === id) return SURFACES[i];
    return null;
  }
  function surfaceFor(mu) {
    for (var i = 0; i < SURFACES.length; i++) if (Math.abs(SURFACES[i].mu - mu) < 1e-6) return SURFACES[i].id;
    return 'custom';
  }

  function snap(v, L) {
    var n = Number(v);
    if (!isFinite(n)) n = L.value;
    n = Math.min(L.max, Math.max(L.min, n));
    var k = Math.round((n - L.min) / L.step);
    return Math.round((L.min + k * L.step) * 1e6) / 1e6;
  }
  function clampParams(p) {
    p = p || {};
    return {
      m: snap(p.m, LIMITS.m),
      F: snap(p.F, LIMITS.F),
      mu: snap(p.mu, LIMITS.mu),
      pushing: p.pushing !== false
    };
  }

  function push(p) { return p.pushing === false ? 0 : p.F; }

  /* where the cart is held by an end of the track: at an end, not moving, and pushed into it */
  function heldAtEnd(s, F, track) {
    if (!track || !isZero(s.v)) return null;
    if (s.x >= TRACK - EPS && F > 0) return 'right';
    if (s.x <= EPS && F < 0) return 'left';
    return null;
  }

  function forces(s, p, opts) {
    var track = !(opts && opts.track === false);
    var F = push(p);
    var weight = p.m * G;
    var normal = weight;
    var fk = p.mu * normal;
    var fs = STATIC_RATIO * fk;
    var friction, regime;
    if (heldAtEnd(s, F, track)) {
      /* the end of the track holds the cart: it pushes back as hard as the push, so nothing slides */
      friction = 0; regime = 'end';
      return { push: F, weight: weight, normal: normal, fk: fk, fs: fs, friction: 0, net: 0, a: 0, regime: regime };
    }
    if (isZero(s.v)) {
      if (Math.abs(F) <= fs) { friction = -F; regime = 'static'; }
      else { friction = -sign(F) * fk; regime = 'starting'; }
    } else {
      friction = -sign(s.v) * fk; regime = 'moving';
    }
    var net = regime === 'static' ? 0 : F + friction;
    return { push: F, weight: weight, normal: normal, fk: fk, fs: fs, friction: friction, net: net, a: net / p.m, regime: regime };
  }

  function step(s, p, dt, opts) {
    dt = dt || DT;
    var track = !(opts && opts.track === false);
    var f = forces(s, p, opts);
    var t = s.t + dt;
    if (f.regime === 'static' || f.regime === 'end') return { x: s.x, v: 0, t: t, end: f.regime === 'end' ? heldAtEnd(s, f.push, track) : null };
    var v = s.v + f.a * dt;
    /* a step that would carry v through 0, or to it: the cart sticks if the push cannot beat the friction limit */
    if (!isZero(s.v) && (isZero(v) || sign(v) !== sign(s.v)) && Math.abs(f.push) <= f.fs) v = 0;
    var x = s.x + v * dt;
    var end = null;
    if (track) {
      /* it stops dead at an end */
      if (x >= TRACK && v > 0) { x = TRACK; v = 0; end = 'right'; }
      else if (x <= 0 && v < 0) { x = 0; v = 0; end = 'left'; }
    }
    return { x: x, v: v, t: t, end: end };
  }

  /* a preset's timed release: the push is let go at the first step that starts at or after releaseAt */
  function releaseDue(p, t, releaseAt) {
    return p.pushing !== false && typeof releaseAt === 'number' && isFinite(releaseAt) && t >= releaseAt - EPS;
  }

  function run(s, p, seconds, opts) {
    opts = opts || {};
    var dt = opts.dt || DT;
    var n = Math.round(seconds / dt);
    var cur = { x: s.x, v: s.v, t: s.t || 0, end: null };
    var stopT = null, steps = 0;
    for (var i = 0; i < n; i++) {
      var was = cur.v;
      if (releaseDue(p, cur.t, opts.release)) p = { m: p.m, F: p.F, mu: p.mu, pushing: false };
      cur = step(cur, p, dt, opts);
      steps++;
      if (stopT === null && !isZero(was) && isZero(cur.v)) {
        stopT = cur.t;
        if (opts.untilStop) break;
      }
    }
    return { state: cur, steps: steps, stopT: stopT };
  }

  var STATUS = {
    end: 'Stopped: the end of the track pushes back',
    endStill: 'Not moving: at the end of the track, no push',
    still: 'Not moving: no push',
    stuck: 'Not moving: push is below the friction limit',
    speeding: 'Speeding up',
    constant: 'Constant speed',
    slowFriction: 'Slowing down: friction only',
    slowWeakPush: 'Slowing down: friction is bigger than the push',
    slowAgainst: 'Slowing down: the push and friction both point against the motion',
    slowPushOnly: 'Slowing down: the push points against the motion'
  };
  function status(s, p, opts) {
    var f = forces(s, p, opts);
    var id;
    if (f.regime === 'end') id = 'end';
    else if (isZero(s.v) && isZero(f.push) && (s.x <= EPS || s.x >= TRACK - EPS) && !(opts && opts.track === false)) id = 'endStill';
    else if (isZero(s.v) && isZero(f.net)) id = isZero(f.push) ? 'still' : 'stuck';
    else if (isZero(f.net)) id = 'constant';
    else if (isZero(s.v) || sign(f.net) === sign(s.v)) id = 'speeding';
    else if (isZero(f.push)) id = 'slowFriction';
    else if (sign(f.push) === sign(s.v)) id = 'slowWeakPush';
    else id = isZero(f.fk) ? 'slowPushOnly' : 'slowAgainst';
    return { id: id, text: STATUS[id] };
  }

  /* 12 px per newton, as the spec says, unless the longest arrow these settings can make would not fit in
     `room` px; then smaller, the same for every arrow. The longest possible is the push and kinetic friction
     together (a push against the motion), so the scale stays put while the cart runs and when the push is
     released, and changes only when a slider does. */
  function arrowScale(p, room) {
    var most = Math.abs(p.F) + p.mu * p.m * G;
    if (!room || most <= 0) return PX_PER_N;
    return Math.min(PX_PER_N, room / most);
  }

  /* ── part 3: the presets and the predict answers ──
     Each preset's `say` is checked against this model by test/fm-lesson.test.mjs (every number in it), so a change
     to the rules that makes a sentence untrue fails there. Where these differ from the spec's list (science.md
     S06 item 6) HISTORY.md says why: "Carpet" there (2 kg, 6 N) and "Heavier cart" both sit under the friction
     limit; Carpet is moved to 1.5 kg and 10 N so it shows a big friction force on a moving cart, and Heavier cart
     keeps the spec's numbers and says why it does not move. */
  var PRESETS = [
    { id: 'smooth', label: 'Push on a smooth floor', m: 2, F: 4, mu: 0.10, release: null,
      say: 'A 4 N push on a 2 kg cart on a smooth floor. Friction is 1.96 N, so the net force is 2.04 N and the cart speeds up at 1.02 m/s².' },
    { id: 'heavier', label: 'Heavier cart, same push', m: 4, F: 4, mu: 0.10, release: null,
      say: 'The same 4 N push on a 4 kg cart on the same floor. Twice the mass presses down twice as hard on the floor, so the most friction can hold back is twice as big: it takes more than 4.90 N to start this cart, and it does not move. Choose No friction to see the mass alone: 1.00 m/s², half the 2 kg cart\'s 2.00 m/s².' },
    { id: 'small', label: 'Push too small', m: 2, F: 2, mu: 0.10, release: null,
      say: 'A 2 N push on a 2 kg cart on a smooth floor. It takes more than 2.45 N to start this cart, so it does not move: static friction is exactly as big as the push, pointing the other way, and the net force is 0 N.' },
    { id: 'ice', label: 'Ice, release the push', m: 2, F: 4, mu: 0.03, release: 3,
      say: 'A 4 N push on a 2 kg cart on ice, let go at 3 s. Friction on ice is only 0.59 N. After the push is released friction is the only force along the track, so the cart slows only a little, from 5.12 m/s to about 4.86 m/s, before it reaches the end of the track.' },
    { id: 'coast', label: 'No friction: push, then coast', m: 2, F: 2, mu: 0, release: 2,
      say: 'A 2 N push on a 2 kg cart with no friction, let go at 2 s. After that the net force is 0 N, so the cart keeps the same speed, 2.00 m/s, until it reaches the end of the track at 7 s.' },
    { id: 'carpet', label: 'Carpet', m: 1.5, F: 10, mu: 0.50, release: null,
      say: 'A 10 N push on a 1.5 kg cart on carpet. Friction is 7.35 N, so the net force is only 2.65 N and the cart speeds up at 1.77 m/s². The friction limit is 9.19 N, so a 9 N push would not start it at all.' }
  ];
  /* the predict questions (science.md S06 item 7). Their answers come from answer() below, never from here; their
     explanations' numbers are checked against the model by test/fm-lesson.test.mjs. */
  var PREDICT = [
    { id: 'mass', question: 'No friction. The same 4 N push, but the cart has double the mass: 4 kg instead of 2 kg. The acceleration becomes:',
      choices: [{ id: 'double', label: 'Double' }, { id: 'half', label: 'Half' }, { id: 'same', label: 'The same' }],
      explain: 'Half: 1.00 m/s² instead of 2.00 m/s². The acceleration is the net force divided by the mass, so the same net force on twice the mass gives half the acceleration.' },
    { id: 'coast', question: 'The cart rolls at 2.00 m/s with no friction at all, and the push is released. The cart will:',
      choices: [{ id: 'slower', label: 'Slow down' }, { id: 'same', label: 'Keep its speed' }, { id: 'faster', label: 'Speed up' }],
      explain: 'It keeps its speed, 2.00 m/s. With no push and no friction the net force is 0 N, so nothing changes the motion: a moving object needs no push to keep moving.' },
    { id: 'small', question: 'A 2 N push on a 2 kg cart on a smooth floor (friction limit 2.45 N). Does it move?',
      choices: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }],
      explain: 'No. The 2 N push is less than the 2.45 N friction limit, so static friction is exactly as big as the push, pointing the other way: the net force is 0 N and the cart stays at 0 m.' }
  ];

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  /* the predict questions' answers, from running the model, never typed */
  function answer(id) {
    var rest = { x: 0, v: 0, t: 0 };
    if (id === 'mass') {
      /* the same 4 N push with no friction, on 2 kg and on 4 kg */
      var a1 = forces(rest, { m: 2, F: 4, mu: 0, pushing: true }).a, a2 = forces(rest, { m: 4, F: 4, mu: 0, pushing: true }).a;
      var r = a2 / a1;
      return Math.abs(r - 0.5) < 1e-9 ? 'half' : Math.abs(r - 2) < 1e-9 ? 'double' : Math.abs(r - 1) < 1e-9 ? 'same' : null;
    }
    if (id === 'coast') {
      /* rolling at 2 m/s with no friction, the push released: its speed 2 s later */
      var c = run({ x: 2, v: 2, t: 0 }, { m: 2, F: 2, mu: 0, pushing: false }, 2).state.v;
      return Math.abs(c - 2) < 1e-9 ? 'same' : c < 2 ? 'slower' : 'faster';
    }
    if (id === 'small') {
      /* a 2 N push on a 2 kg cart on a smooth floor, for 5 s */
      return run(rest, { m: 2, F: 2, mu: 0.10, pushing: true }, 5).state.x > 0 ? 'yes' : 'no';
    }
    return null;
  }

  function fmt(v, d) {
    var s = (Math.round(Math.abs(v) * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
    return (v < 0 && Number(s) !== 0 ? '−' : '') + s;
  }
  /* a force or another arrow-like quantity as a size and a direction, never a bare minus sign */
  function vecWords(v, unit, d) {
    d = d === undefined ? 2 : d;
    var mag = fmt(Math.abs(v), d);
    if (Number(mag) === 0) return fmt(0, d) + ' ' + unit;
    return mag + ' ' + unit + (v > 0 ? ' right' : ' left');
  }
  function forceWords(v, d) { return vecWords(v, 'N', d); }

  root.ForcesModel = {
    G: G, STATIC_RATIO: STATIC_RATIO, TRACK: TRACK, DT: DT, STEP_S: STEP_S, PX_PER_N: PX_PER_N,
    LIMITS: LIMITS, SURFACES: SURFACES, STATUS: STATUS, PRESETS: PRESETS, PREDICT: PREDICT,
    presetById: presetById, answer: answer, releaseDue: releaseDue,
    sign: sign, surfaceById: surfaceById, surfaceFor: surfaceFor, clampParams: clampParams, push: push,
    forces: forces, step: step, run: run, status: status, arrowScale: arrowScale,
    fmt: fmt, vecWords: vecWords, forceWords: forceWords
  };
})(typeof window !== 'undefined' ? window : globalThis);
