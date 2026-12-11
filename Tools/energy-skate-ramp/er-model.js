/* er-model.js — the physics of 144 Energy Skate Ramp (improvement list S17, AI-238).
   `window.RampModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/energy-skate-ramp/test/er-model.test.mjs (npm run test:energy-skate-ramp).

   THE IDEA (NGSS MS-PS3-1, kinetic energy depends on mass and speed; MS-PS3-2, potential energy
   depends on height; MS-PS3-5, energy is transferred to or from an object). A skater slides on a
   track. Going down, potential energy becomes kinetic energy; going up, kinetic becomes potential;
   with friction some becomes thermal energy (the track and the skater warm up). Kinetic + potential
   + thermal stays the same: the total is conserved, and nothing is "used up".

   A SLIDING SKATER, NOT A ROLLING BALL. The skater does not spin. A solid ball rolling without
   slipping would keep 2/7 of its energy in its spin and arrive at the bottom slower (sqrt(10/7 g h)); this model is a sliding
   point, so the speed at the bottom is sqrt(2 g h) and the page says so.

   PART 3 (AI-287): the teacher's own track (DRAW, keepsOn, cleanDrawn), the six presets and their starts.

   THE TRACK is y(x) through 6 control points (metres; x increasing, so no overhangs, loops or
   jumps), joined by a monotone cubic (Fritsch and Carlson, 1980): between two equal heights it is
   flat, and it never overshoots a point, so it has no wiggles of its own. track(points) also keeps a
   table of arc length s against x (4000 intervals, Simpson's rule in each), so the motion can be
   worked along the track and turned back into a place.

   THE MOTION, along arc length s (spec S17 item 2):
       s'' = -g sin(th) - mu g cos(th) sign(s')        th = the slope angle at the skater
   by symplectic Euler at dt = 1/480 s: v += a dt, then s += v dt. Each step of 1/480 s is taken as
   SUB = 8 equal substeps (AI-266): the energy error of symplectic Euler is in proportion to the step,
   and at one step a skater started a few centimetres up a Jupiter track drifted 0.9 percent; at
   eight it is about 0.12 percent at 2 cm on every track and place (the suite holds it under 0.5 percent
   from 1 cm up). The loop and every caller still step 1/480 s at a time. Friction uses the slope only
   (no extra push into a curved track): the spec's simplification. A skater at rest where
   |tan(th)| <= mu sticks; a skater that friction would carry past standing still stops there
   instead (friction slows, it never pushes back). At either end of the track there is a bumper
   that sends the skater back at the same speed, so energy is never lost at an end. The half-pipe and
   the hill end at their highest points, so a skater released on them cannot reach an end; on Ramp
   then flat it can reach the far end of the flat, and the page draws the bumper there.

   THE ENERGIES (joules), with h = y - yRef (the reference line "h = 0"; by default the track's
   lowest point). The line can be moved down to REF_BELOW = 2 m under the lowest point and never above
   it (setRef), so h, and the potential energy, are never negative: where zero is put is a choice,
   and moving it changes every potential energy by the same amount and the motion not at all.
       PE = m g h          KE = 1/2 m v^2          Eth = mu m g (horizontal distance travelled)
   The friction work mu m g cos(th) ds is mu m g dx, which is why the thermal energy is counted
   from the horizontal distance. total = PE + KE + Eth; drift is how far the total has moved from
   the starting total, in percent. Everything is kept per kilogram inside the run, so changing the
   mass mid-run changes every energy in proportion and the motion not at all (mass is not in s'').

   g BY PLACE (m/s^2): Earth 9.81, Moon 1.62, Mars 3.71, Jupiter 24.79.

   API
       RampModel.DT, RampModel.PLACES, RampModel.TRACKS, RampModel.LIMITS
       RampModel.track(points)          { points, xMin, xMax, length, y(x), slope(x), sAt(x), xAt(s),
                                          lowest, highest }
       RampModel.run(opts)              a run: { track, m, g, mu, yRef, s, v, t, ethKg, e0Kg, stuck }
           opts: { track (a track or a TRACKS name), m, g, mu, yRef, x0 (or s0), v0 }
       RampModel.step(run, dt)          one step (mutates the run and returns it)
       RampModel.advance(run, seconds)  whole steps of DT for that long
       RampModel.state(run)             { x, y, h, s, v, speed, pe, ke, eth, total, e0, drift, stuck, slope }
       RampModel.setMass(run, m)        mass held to its limits
       RampModel.setFriction(run, mu)   mu held to 0..0.3, mid-run: the thermal energy so far stays
       RampModel.setRef(run, yRef)      the h = 0 line, held to [lowest - 2 m, lowest]; the starting
                                        total moves with it, so the drift in joules stays what it was
                                        (the percent is of the new, larger total, so it shrinks)
       RampModel.setPlace(run, id | g, x0)  a new g, and back to rest at x0, or where the skater is now
                                        if x0 is left out (a new g mid-run would change the total, so
                                        it restarts; the page always passes its start)
       RampModel.atRest(run)            at rest where friction (or a level spot) holds it, so a step
                                        would not move it
       RampModel.restart(run, x0)       back to rest at x0, time 0, no thermal energy
       RampModel.xAtHeight(track, h, side)   where the track is at height h (above yRef = lowest)
                                        on the 'left' or 'right' of its lowest point, or null
       RampModel.climb(track, x, dh)    the x reached by going dh metres up (or down) the track
                                        from x along the track: it stops at a hill top, a dip or an
                                        end it cannot get past, and from a level spot it takes the
                                        nearer way that reaches the height
       RampModel.keepsOn(track)         { ok, margin, x }: whether every start keeps the skater pressed onto
                                        the track (see the function); a drawn track must pass
       RampModel.DRAW                   the frame a drawn track lives in, and its default six points
       RampModel.cleanDrawn(points)     six points held to that frame, or null
       RampModel.movePoint(P, i, x, y)  { points, limited }: one point dragged, held to the frame and as far
                                        as the track keeps the skater on
       RampModel.pointsText(P), RampModel.parsePoints(text)   a drawn track as "x,y x,y ..." and back
       RampModel.PRESETS, presetById(id), presetStart(p)   the six setups and where each lets go
       RampModel.bottomSpeed(g, h)      sqrt(2 g h)
       RampModel.pe(m, g, h), RampModel.ke(m, v)
       RampModel.fmt(v, d)              d decimals, a true minus sign, never -0
*/
(function (root) {
  'use strict';

  var DT = 1 / 480;
  var SUB = 8;
  var REF_BELOW = 2;
  var TABLE_N = 4000;
  var STOP_V = 1e-9;

  var PLACES = {
    earth:   { id: 'earth',   name: 'Earth',   g: 9.81 },
    moon:    { id: 'moon',    name: 'the Moon', g: 1.62 },
    mars:    { id: 'mars',    name: 'Mars',    g: 3.71 },
    jupiter: { id: 'jupiter', name: 'Jupiter', g: 24.79 }
  };

  /* The shipped tracks, 6 points each, in metres. The half-pipe's lowest stretch is y = 0 from
     x = 4.5 to 7.5 and its two rims are 6 m up. EVERY SHIPPED TRACK KEEPS THE SKATER ON IT (AI-266):
     a sliding skater presses on the track with N = m (g cos th + v^2 k), k the track's curvature, and
     a convex bend taken too fast would need N below zero, which is a skater leaving the track. The
     fastest a skater can be at height y is v^2 = 2 g (highest - y) (released from the highest point,
     no friction), and g cancels, so a track is safe for every start and every place when
     cos th + 2 (highest - y) k >= 0 everywhere; the suite holds that. Part 1's hill (a 3.5 m peak
     between 6 m rims) failed it 14 times over at its peak, and the ramp's knee failed it too, so
     both were reshaped: the hill is a broad 2.3 m hump between 3 m rims, 14 m wide, and the ramp
     curves into a 13 m flat. */
  var TRACKS = {
    halfpipe: { id: 'halfpipe', name: 'Half-pipe',
      points: [[0, 6], [2, 2.2], [4.5, 0], [7.5, 0], [10, 2.2], [12, 6]] },
    hill: { id: 'hill', name: 'Hill and valley',
      points: [[0, 3], [1.7, 0.75], [5.6, 2.3], [11, 0], [13, 1], [14, 3]] },
    rampflat: { id: 'rampflat', name: 'Ramp then flat',
      points: [[0, 5], [0.6, 4.2], [5, 0], [10, 0], [14, 0], [18, 0]] }
  };

  /* DRAW YOUR OWN (part 3, AI-287): six points the teacher drags, inside a fixed frame so the picture never moves
     under the pointer: x from 0 to 14 m, the two ends held at x = 0 and x = 14, each inner point at least GAP = 1 m
     from its neighbours, every height from 0 to 6 m, and each END NO LOWER THAN THE POINT NEXT TO IT, so the track
     never slopes down into a bumper (a skater let go there would sit pressed against the bumper, which this model
     cannot hold still: it jitters and gains energy, 13 percent from 10 cm on Jupiter in AI-287's first sweep). A
     drawn track is only taken if it keeps the skater on it (keepsOn, below); the default is one that does. */
  var DRAW = { xMin: 0, xMax: 14, yMin: 0, yMax: 6, gap: 1, step: 0.1,
    points: [[0, 4], [3, 0.5], [6, 0], [9, 0.3], [12, 1.5], [14, 4]] };
  var KEEP_MARGIN = 0.05;

  var LIMITS = {
    mass: { min: 20, max: 100, step: 5, value: 50 },
    mu:   { min: 0, max: 0.3, step: 0.01, value: 0 },
    ref:  { below: REF_BELOW, step: 0.1 }
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

  /* ── the track ── */
  function track(points) {
    var P = points.map(function (p) { return [+p[0], +p[1]]; });
    var n = P.length, i;
    if (n < 2) throw new Error('a track needs at least 2 points');
    for (i = 1; i < n; i++) if (!(P[i][0] > P[i - 1][0])) throw new Error('track x must increase');
    var h = [], d = [], m = [];
    for (i = 0; i < n - 1; i++) { h[i] = P[i + 1][0] - P[i][0]; d[i] = (P[i + 1][1] - P[i][1]) / h[i]; }
    /* Fritsch-Carlson tangents: zero at a peak, a valley or a flat; a weighted harmonic mean
       elsewhere; one-sided at the ends, held to 3 times the end secant */
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else {
        var w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    function endSlope(h0, h1, d0, d1) {
      var t = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (sign(t) !== sign(d0)) return 0;
      if (sign(d0) !== sign(d1) && Math.abs(t) > Math.abs(3 * d0)) return 3 * d0;
      return t;
    }
    if (n === 2) { m[0] = m[1] = d[0]; }
    else {
      m[0] = endSlope(h[0], h[1], d[0], d[1]);
      m[n - 1] = endSlope(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
    }
    var xMin = P[0][0], xMax = P[n - 1][0];

    function seg(x) {
      var k = 0;
      while (k < n - 2 && x > P[k + 1][0]) k++;
      return k;
    }
    function y(x) {
      x = clamp(x, xMin, xMax);
      var k = seg(x), t = (x - P[k][0]) / h[k], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * P[k][1] + (t3 - 2 * t2 + t) * h[k] * m[k] +
        (-2 * t3 + 3 * t2) * P[k + 1][1] + (t3 - t2) * h[k] * m[k + 1];
    }
    function slope(x) {
      x = clamp(x, xMin, xMax);
      var k = seg(x), t = (x - P[k][0]) / h[k], t2 = t * t;
      return ((6 * t2 - 6 * t) * P[k][1] + (3 * t2 - 4 * t + 1) * h[k] * m[k] +
        (-6 * t2 + 6 * t) * P[k + 1][1] + (3 * t2 - 2 * t) * h[k] * m[k + 1]) / h[k];
    }
    /* y'' on piece k at t (0..1): the bend, which jumps at a control point, so keepsOn asks for both sides */
    function bendOn(k, t) {
      return ((12 * t - 6) * P[k][1] + (6 * t - 4) * h[k] * m[k] +
        (-12 * t + 6) * P[k + 1][1] + (6 * t - 2) * h[k] * m[k + 1]) / (h[k] * h[k]);
    }
    /* arc length against x: Simpson's rule on each of TABLE_N intervals */
    var xs = new Float64Array(TABLE_N + 1), ss = new Float64Array(TABLE_N + 1);
    var dx = (xMax - xMin) / TABLE_N;
    function ds(x) { var q = slope(x); return Math.sqrt(1 + q * q); }
    xs[0] = xMin; ss[0] = 0;
    for (i = 1; i <= TABLE_N; i++) {
      var a = xMin + (i - 1) * dx, b = xMin + i * dx;
      xs[i] = b;
      ss[i] = ss[i - 1] + dx / 6 * (ds(a) + 4 * ds((a + b) / 2) + ds(b));
    }
    var length = ss[TABLE_N];
    function sAt(x) {
      x = clamp(x, xMin, xMax);
      var k = Math.min(TABLE_N - 1, Math.floor((x - xMin) / dx));
      var f = (x - xs[k]) / dx;
      return ss[k] + f * (ss[k + 1] - ss[k]);
    }
    function xAt(s) {
      if (s <= 0) return xMin;
      if (s >= length) return xMax;
      var lo = 0, hi = TABLE_N;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (ss[mid] <= s) lo = mid; else hi = mid; }
      var f = (s - ss[lo]) / (ss[hi] - ss[lo]);
      return xs[lo] + f * (xs[hi] - xs[lo]);
    }
    /* the lowest and highest points, to a millimetre: the control points bound a monotone cubic */
    var lo = P[0], hi = P[0];
    P.forEach(function (p) { if (p[1] < lo[1]) lo = p; if (p[1] > hi[1]) hi = p; });
    var low = { x: lo[0], y: lo[1] }, high = { x: hi[0], y: hi[1] };
    /* the middle of the lowest stretch, when the lowest height is held across more than one point */
    var lows = P.filter(function (p) { return Math.abs(p[1] - lo[1]) < 1e-12; });
    low.x = (lows[0][0] + lows[lows.length - 1][0]) / 2;
    low.xFrom = lows[0][0]; low.xTo = lows[lows.length - 1][0];
    return { points: P, xMin: xMin, xMax: xMax, length: length, y: y, slope: slope, sAt: sAt, xAt: xAt,
      lowest: low, highest: high, pieces: n - 1, bendOn: bendOn, pieceX: function (k, t) { return P[k][0] + t * h[k]; } };
  }

  /* DOES THE TRACK KEEP THE SKATER ON IT? A sliding skater presses on the track with N = m (g cos th + v^2 k),
     k = y'' / (1 + y'^2)^(3/2) the curvature, and over a hump taken fast N would have to go below zero: a real skater
     would leave the track there, and this model has no flight. The fastest the skater can be at height y is
     v^2 = 2 g (highest - y) (let go from the highest point, no friction; friction only slows it, and the bumpers keep
     the speed), so g cancels and the track is safe for every start, place and friction when
         cos th + 2 (highest - y) k  >=  KEEP_MARGIN (a small reserve over 0)
     at every point. The bend jumps at a control point, so each piece is read up to both of its ends. Answers
     { ok, margin, x }: the worst value and where it is. The shipped tracks all pass; a drawn shape that fails is
     refused (the page keeps the point where the track last kept the skater on, and says why). */
  function keepsOn(tr) {
    var worst = Infinity, wx = tr.xMin, top = tr.highest.y, N = 120;
    for (var k = 0; k < tr.pieces; k++) {
      for (var i = 0; i <= N; i++) {
        var t = i / N, x = tr.pieceX(k, t), q = tr.slope(x), r1 = 1 + q * q;
        var c = 1 / Math.sqrt(r1) + 2 * (top - tr.y(x)) * tr.bendOn(k, t) / Math.pow(r1, 1.5);
        if (c < worst) { worst = c; wx = x; }
      }
    }
    return { ok: worst >= KEEP_MARGIN, margin: worst, x: wx };
  }
  /* a drawn shape held to the frame: ends at x = 0 and 14, inner points in order GAP apart, heights 0 to 6, to the
     0.1 m step. Six points of two finite numbers each, or null. */
  function cleanDrawn(points) {
    if (!Array.isArray(points) || points.length !== 6) return null;
    var P = [], i;
    for (i = 0; i < 6; i++) {
      var p = points[i];
      if (!Array.isArray(p) || p.length !== 2 || !isFinite(p[0]) || !isFinite(p[1]) || typeof p[0] !== 'number' || typeof p[1] !== 'number') return null;
      P.push([Math.round(p[0] * 10) / 10, Math.round(clamp(p[1], DRAW.yMin, DRAW.yMax) * 10) / 10]);
    }
    P[0][0] = DRAW.xMin; P[5][0] = DRAW.xMax;
    for (i = 1; i < 5; i++) {
      var lo = DRAW.xMin + i * DRAW.gap, hi = DRAW.xMax - (5 - i) * DRAW.gap;
      P[i][0] = Math.round(clamp(Math.max(P[i][0], P[i - 1][0] + DRAW.gap), lo, hi) * 10) / 10;
    }
    for (i = 1; i < 6; i++) if (P[i][0] - P[i - 1][0] < DRAW.gap - 1e-9) return null;
    P[0][1] = Math.max(P[0][1], P[1][1]);
    P[5][1] = Math.max(P[5][1], P[4][1]);
    return P;
  }
  /* point i of a drawn track moved toward (x, y), the others left where they are: held to the frame (the ends'
     x fixed, inner points GAP from their neighbours, an end no lower than its neighbour and a neighbour of an end
     no higher than it), on the 0.1 m grid, and then only as far as the track still keeps the skater on. Answers
     { points, limited }: limited when keepsOn stopped it short of where the frame allowed. */
  function movePoint(points, i, x, y) {
    var P = points.map(function (p) { return [p[0], p[1]]; });
    function snap(v) { return Math.round(v * 10) / 10; }
    function at(t) {
      var Q = P.map(function (p) { return [p[0], p[1]]; });
      var nx = P[i][0] + t * (tx - P[i][0]), ny = P[i][1] + t * (ty - P[i][1]);
      Q[i] = [snap(nx), snap(ny)];
      return Q;
    }
    var lo = i === 0 ? DRAW.xMin : i === 5 ? DRAW.xMax : P[i - 1][0] + DRAW.gap;
    var hi = i === 0 ? DRAW.xMin : i === 5 ? DRAW.xMax : P[i + 1][0] - DRAW.gap;
    var ylo = DRAW.yMin, yhi = DRAW.yMax;
    if (i === 0) ylo = Math.max(ylo, P[1][1]);
    if (i === 5) ylo = Math.max(ylo, P[4][1]);
    if (i === 1) yhi = Math.min(yhi, P[0][1]);
    if (i === 4) yhi = Math.min(yhi, P[5][1]);
    var tx = snap(clamp(+x, lo, hi)), ty = snap(clamp(+y, ylo, yhi));
    var full = at(1);
    if (keepsOn(track(full)).ok) return { points: full, limited: false };
    var a = 0, b = 1;                     /* a: still keeps it on (where it is now); b: does not */
    for (var k = 0; k < 24; k++) { var m = (a + b) / 2; if (keepsOn(track(at(m))).ok) a = m; else b = m; }
    var best = at(a);
    if (!keepsOn(track(best)).ok) best = P;
    return { points: best, limited: true };
  }
  /* a drawn track as text for a share link ("0,4 3,0.5 ..."), and back (null if it is not six clean points) */
  function pointsText(P) { return P.map(function (p) { return fmtN(p[0]) + ',' + fmtN(p[1]); }).join(' '); }
  function fmtN(v) { return String(Math.round(v * 10) / 10); }
  function parsePoints(text) {
    if (typeof text !== 'string' || text.length > 120 || !/^[0-9.,\- ]+$/.test(text)) return null;
    var parts = text.trim().split(/\s+/);
    if (parts.length !== 6) return null;
    var P = [];
    for (var i = 0; i < 6; i++) {
      var xy = parts[i].split(',');
      if (xy.length !== 2 || !/^-?\d+(\.\d+)?$/.test(xy[0]) || !/^-?\d+(\.\d+)?$/.test(xy[1])) return null;
      P.push([+xy[0], +xy[1]]);
    }
    return cleanDrawn(P);
  }

  var built = {};
  function named(id) {
    if (!TRACKS[id]) throw new Error('no track ' + id);
    if (!built[id]) built[id] = track(TRACKS[id].points);
    return built[id];
  }

  /* ── a run ── */
  function run(o) {
    o = o || {};
    var tr = typeof o.track === 'string' ? named(o.track) : (o.track || named('halfpipe'));
    var r = {
      track: tr,
      m: clamp(o.m === undefined ? LIMITS.mass.value : +o.m, LIMITS.mass.min, LIMITS.mass.max),
      g: o.g === undefined ? PLACES.earth.g : +o.g,
      mu: clamp(o.mu === undefined ? 0 : +o.mu, LIMITS.mu.min, LIMITS.mu.max),
      yRef: o.yRef === undefined ? tr.lowest.y : +o.yRef,
      s: 0, v: 0, t: 0, ethKg: 0, e0Kg: 0, stuck: false
    };
    r.s = o.s0 !== undefined ? clamp(+o.s0, 0, tr.length) : tr.sAt(o.x0 === undefined ? tr.xMin : +o.x0);
    r.v = o.v0 === undefined ? 0 : +o.v0;
    r.e0Kg = mechKg(r);
    return r;
  }
  function mechKg(r) { return r.g * (r.track.y(r.track.xAt(r.s)) - r.yRef) + 0.5 * r.v * r.v; }

  function restart(r, x0) {
    r.s = r.track.sAt(x0); r.v = 0; r.t = 0; r.ethKg = 0; r.stuck = false;
    r.e0Kg = mechKg(r);
    return r;
  }
  function setMass(r, m) { r.m = clamp(+m, LIMITS.mass.min, LIMITS.mass.max); return r; }
  function setFriction(r, mu) {
    r.mu = clamp(+mu || 0, LIMITS.mu.min, LIMITS.mu.max);
    if (r.stuck && !atRest(r)) r.stuck = false;
    return r;
  }
  function setRef(r, yRef) {
    var low = r.track.lowest.y, y = clamp(+yRef, low - REF_BELOW, low);
    /* PE per kg is g (y - yRef): lowering the line by d adds g d to it, and to the starting total */
    r.e0Kg += r.g * (r.yRef - y);
    r.yRef = y;
    return r;
  }
  function setPlace(r, place, x0) {
    var g = typeof place === 'number' ? place : (PLACES[place] || PLACES.earth).g;
    r.g = g;
    return restart(r, x0 === undefined ? r.track.xAt(r.s) : x0);
  }
  function atRest(r) {
    return Math.abs(r.v) <= STOP_V && Math.abs(r.track.slope(r.track.xAt(r.s))) <= r.mu;
  }

  function step(r, dt) {
    dt = dt === undefined ? DT : dt;
    for (var i = 0; i < SUB; i++) substep(r, dt / SUB);
    r.t += dt;
    return r;
  }
  function substep(r, dt) {
    var tr = r.track, x = tr.xAt(r.s), q = tr.slope(x);
    var root1 = Math.sqrt(1 + q * q), sin = q / root1, cos = 1 / root1;
    var aG = -r.g * sin, fr = r.mu * r.g * cos;
    var v = r.v;
    if (Math.abs(v) <= STOP_V) {
      /* at rest: it stays put if friction can hold it, |tan th| <= mu */
      if (Math.abs(q) <= r.mu) { r.v = 0; r.stuck = true; return; }
      r.stuck = false;
      v = (aG - sign(aG) * fr) * dt;
    } else {
      r.stuck = false;
      var vNew = v + (aG - sign(v) * fr) * dt;
      /* friction slows the skater; it never sends it back. If this step would reverse it and
         gravity alone could not have, it stops here. */
      if (vNew * v < 0 && Math.abs(aG) <= fr) vNew = 0;
      v = vNew;
    }
    var s = r.s + v * dt;
    /* the bumpers at the ends: back at the same speed */
    if (s < 0) { s = -s; v = -v; }
    if (s > tr.length) { s = 2 * tr.length - s; v = -v; }
    var xNew = tr.xAt(s);
    r.ethKg += r.mu * r.g * Math.abs(xNew - x);
    r.s = s; r.v = v;
  }
  function advance(r, seconds) {
    var k = Math.round(seconds / DT);
    for (var i = 0; i < k; i++) step(r, DT);
    return r;
  }

  function state(r) {
    var tr = r.track, x = tr.xAt(r.s), y = tr.y(x), h = y - r.yRef;
    var pe = r.m * r.g * h, ke = 0.5 * r.m * r.v * r.v, eth = r.m * r.ethKg;
    var total = pe + ke + eth, e0 = r.m * r.e0Kg;
    return { x: x, y: y, h: h, s: r.s, v: r.v, speed: Math.abs(r.v), slope: tr.slope(x),
      pe: pe, ke: ke, eth: eth, total: total, e0: e0,
      drift: e0 > 0 ? (total - e0) / e0 * 100 : 0, stuck: r.stuck, t: r.t };
  }

  /* where the track is at height h above its lowest point, on one side of that point ('left', 'right'), or the
     first place it is at that height going right from its left end ('first') */
  function xAtHeight(tr, h, side) {
    var target = tr.lowest.y + h;
    var a, b, n = 2000, i, prevX, prevY, x, yy;
    if (side === 'right') { a = tr.lowest.xTo; b = tr.xMax; }
    else if (side === 'first') { a = tr.xMin; b = tr.xMax; }      /* the first place from the left end */
    else { a = tr.lowest.xFrom; b = tr.xMin; }
    prevX = a; prevY = tr.y(a);
    if (Math.abs(prevY - target) < 1e-12) return a;
    for (i = 1; i <= n; i++) {
      x = a + (b - a) * i / n; yy = tr.y(x);
      if ((prevY - target) * (yy - target) <= 0) {
        var lo = prevX, hi = x;
        for (var k = 0; k < 60; k++) {
          var mid = (lo + hi) / 2;
          if ((tr.y(lo) - target) * (tr.y(mid) - target) <= 0) hi = mid; else lo = mid;
        }
        return (lo + hi) / 2;
      }
      prevX = x; prevY = yy;
    }
    return null;
  }
  /* dh metres up (or down, dh < 0) along the track from x. Between two control points the track is
     monotone (that is what the monotone cubic is for), so the walk goes point to point: it bisects
     inside the piece that holds the height, crosses level pieces, and stops at the last point that
     got it nearer (a hill top, the start of a level stretch, an end) when the track turns away. From
     a level spot or a peak both ways are tried, and the nearer one that reaches the height wins. */
  function climb(tr, x, dh) {
    x = clamp(x, tr.xMin, tr.xMax);
    if (!dh) return x;
    var P = tr.points, y0 = tr.y(x), target = y0 + dh, up = dh > 0;
    function nearer(a, b) { return up ? b > a + 1e-12 : b < a - 1e-12; }
    function walk(d) {
      var cur = x, yc = y0, best = x;
      for (;;) {
        var b = d > 0 ? tr.xMax : tr.xMin, k;
        for (k = 0; k < P.length; k++) {
          var px = P[d > 0 ? k : P.length - 1 - k][0];
          if (d > 0 ? px > cur + 1e-12 : px < cur - 1e-12) { b = px; break; }
        }
        if (Math.abs(b - cur) < 1e-12) return { x: best, reached: false };
        var yb = tr.y(b);
        if ((up && yb >= target) || (!up && yb <= target)) {
          var lo = cur, hi = b;
          for (var n = 0; n < 60; n++) {
            var mid = (lo + hi) / 2, ym = tr.y(mid);
            if (up ? ym >= target : ym <= target) hi = mid; else lo = mid;
          }
          return { x: Math.abs(tr.y(b) - target) < 1e-12 ? b : (lo + hi) / 2, reached: true };
        }
        if (nearer(yc, yb)) { best = b; }
        else if (Math.abs(yb - yc) > 1e-12) return { x: best, reached: false };
        cur = b; yc = yb;
      }
    }
    var a = walk(1), c = walk(-1);
    if (a.reached && c.reached) return Math.abs(a.x - x) <= Math.abs(c.x - x) ? a.x : c.x;
    if (a.reached) return a.x;
    if (c.reached) return c.x;
    /* neither way reaches it: the way that got nearer in height, then the shorter way, else stay */
    var ya = tr.y(a.x), yb = tr.y(c.x), ga = nearer(y0, ya), gb = nearer(y0, yb);
    if (ga && gb) {
      if (Math.abs(ya - yb) > 1e-12) return nearer(yb, ya) ? a.x : c.x;
      return Math.abs(a.x - x) <= Math.abs(c.x - x) ? a.x : c.x;
    }
    return ga ? a.x : gb ? c.x : x;
  }

  /* THE PRESETS (spec S17 item 6): a setup, the skater at rest at its start, paused. startH is metres above the
     track's lowest point, found on `side`. "Flat run with friction" is let go from the height h that makes it slide
     exactly 10 m along the flat: friction turns m g h into thermal energy over a horizontal distance h / mu (the
     friction work is mu m g dx), so h / mu = (the ramp's horizontal run from the start) + 10 m; flatStart() solves
     it. On the flat alone that is 0.1 x m x 9.81 x 10 J of thermal energy, 490.5 J at 50 kg. */
  function flatStart() {
    var tr = named('rampflat'), mu = 0.1, lo = 0.2, hi = 4, flatX = tr.lowest.xFrom;
    for (var i = 0; i < 80; i++) {
      var hh = (lo + hi) / 2, x = xAtHeight(tr, hh, 'left');
      if (hh / mu - ((flatX - x) + 10) > 0) hi = hh; else lo = hh;
    }
    return (lo + hi) / 2;
  }
  var PRESETS = [
    { id: 'halfpipe', label: 'Half-pipe, no friction', track: 'halfpipe', m: 50, mu: 0, place: 'earth', startH: 5,
      say: 'A 50 kg skater let go 5 m up a half-pipe with no friction. Watch the total bar.' },
    { id: 'double', label: 'Double the mass', track: 'halfpipe', m: 100, mu: 0, place: 'earth', startH: 5,
      say: 'The same half-pipe with a 100 kg skater. Every energy is twice as big; compare the speed at the bottom.' },
    { id: 'friction', label: 'Friction on', track: 'halfpipe', m: 50, mu: 0.1, place: 'earth', startH: 5,
      say: 'The half-pipe with friction 0.1. Watch the thermal bar, and the total.' },
    { id: 'moon', label: 'On the Moon', track: 'halfpipe', m: 50, mu: 0, place: 'moon', startH: 5,
      say: 'The half-pipe on the Moon, g = 1.62 m/s². Less potential energy at the start, and a slower ride.' },
    { id: 'flat', label: 'Flat run with friction', track: 'rampflat', m: 50, mu: 0.1, place: 'earth', startH: null,
      say: 'Friction 0.1 on a ramp that runs onto a flat. It is let go just high enough to slide 10 m along the flat before it stops.' },
    { id: 'hill', label: 'Hill: not high enough', track: 'hill', m: 50, mu: 0, place: 'earth', startH: 2, side: 'first',
      say: 'Let go at h = 2 m, lower than the 2.3 m hilltop, with no friction. Can it get over?' }
  ];
  PRESETS[4].startH = flatStart();
  function presetById(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; }
  /* where a preset lets go: the x on its track */
  function presetStart(p) { return xAtHeight(named(p.track), p.startH, p.side || 'left'); }

  function bottomSpeed(g, h) { return Math.sqrt(2 * g * h); }
  function pe(m, g, h) { return m * g * h; }
  function ke(m, v) { return 0.5 * m * v * v; }
  function fmt(v, d) {
    var s = (+v).toFixed(d);
    if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
    return s.replace('-', '−');
  }

  root.RampModel = {
    DT: DT, SUB: SUB, PLACES: PLACES, TRACKS: TRACKS, LIMITS: LIMITS,
    track: track, named: named, run: run, step: step, advance: advance, state: state,
    setMass: setMass, setFriction: setFriction, setRef: setRef, setPlace: setPlace, atRest: atRest, restart: restart, xAtHeight: xAtHeight, climb: climb,
    DRAW: DRAW, KEEP_MARGIN: KEEP_MARGIN, keepsOn: keepsOn, cleanDrawn: cleanDrawn, movePoint: movePoint, pointsText: pointsText, parsePoints: parsePoints,
    PRESETS: PRESETS, presetById: presetById, presetStart: presetStart, flatStart: flatStart,
    bottomSpeed: bottomSpeed, pe: pe, ke: ke, fmt: fmt
  };
})(typeof window !== 'undefined' ? window : globalThis);
