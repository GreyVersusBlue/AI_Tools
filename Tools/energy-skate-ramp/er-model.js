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

   THE TRACK is y(x) through 6 control points (metres; x increasing, so no overhangs, loops or
   jumps), joined by a monotone cubic (Fritsch and Carlson, 1980): between two equal heights it is
   flat, and it never overshoots a point, so it has no wiggles of its own. track(points) also keeps a
   table of arc length s against x (4000 intervals, Simpson's rule in each), so the motion can be
   worked along the track and turned back into a place.

   THE MOTION, along arc length s (spec S17 item 2):
       s'' = -g sin(th) - mu g cos(th) sign(s')        th = the slope angle at the skater
   by symplectic Euler at dt = 1/480 s: v += a dt, then s += v dt. Friction uses the slope only
   (no extra push into a curved track): the spec's simplification. A skater at rest where
   |tan(th)| <= mu sticks; a skater that friction would carry past standing still stops there
   instead (friction slows, it never pushes back). At either end of the track there is a bumper
   that sends the skater back at the same speed, so energy is never lost at an end; the shipped
   tracks are shaped so that a skater released on them cannot reach an end.

   THE ENERGIES (joules), with h = y - yRef (the reference line "h = 0"; by default the track's
   lowest point, so h is never negative):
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
       RampModel.restart(run, x0)       back to rest at x0, time 0, no thermal energy
       RampModel.xAtHeight(track, h, side)   where the track is at height h (above yRef = lowest)
                                        on the 'left' or 'right' of its lowest point, or null
       RampModel.climb(track, x, dh)    the x reached by going dh metres up (or down) the track
                                        from x, on the same side of the lowest point
       RampModel.bottomSpeed(g, h)      sqrt(2 g h)
       RampModel.pe(m, g, h), RampModel.ke(m, v)
       RampModel.fmt(v, d)              d decimals, a true minus sign, never -0
*/
(function (root) {
  'use strict';

  var DT = 1 / 480;
  var TABLE_N = 4000;
  var STOP_V = 1e-9;

  var PLACES = {
    earth:   { id: 'earth',   name: 'Earth',   g: 9.81 },
    moon:    { id: 'moon',    name: 'the Moon', g: 1.62 },
    mars:    { id: 'mars',    name: 'Mars',    g: 3.71 },
    jupiter: { id: 'jupiter', name: 'Jupiter', g: 24.79 }
  };

  /* The shipped tracks, 6 points each, in metres. The half-pipe's lowest stretch is y = 0 from
     x = 4.5 to 7.5 and its two rims are 6 m up, so a skater released anywhere on it stays on it.
     The other two are part 2 of the page's split; they are here because the pure suite holds the
     model on them (friction on the hill, a 10 m flat run). */
  var TRACKS = {
    halfpipe: { id: 'halfpipe', name: 'Half-pipe',
      points: [[0, 6], [2, 2.2], [4.5, 0], [7.5, 0], [10, 2.2], [12, 6]] },
    hill: { id: 'hill', name: 'Hill and valley',
      points: [[0, 6], [2.4, 0.4], [5, 3.5], [7.6, 0], [10, 2], [12, 6]] },
    rampflat: { id: 'rampflat', name: 'Ramp then flat',
      points: [[0, 5], [1.5, 2.2], [3, 0], [8, 0], [13, 0], [18, 0]] }
  };

  var LIMITS = {
    mass: { min: 20, max: 100, step: 5, value: 50 },
    mu:   { min: 0, max: 0.3, step: 0.01, value: 0 }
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
      lowest: low, highest: high };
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

  function step(r, dt) {
    dt = dt === undefined ? DT : dt;
    var tr = r.track, x = tr.xAt(r.s), q = tr.slope(x);
    var root1 = Math.sqrt(1 + q * q), sin = q / root1, cos = 1 / root1;
    var aG = -r.g * sin, fr = r.mu * r.g * cos;
    var v = r.v;
    if (Math.abs(v) <= STOP_V) {
      /* at rest: it stays put if friction can hold it, |tan th| <= mu */
      if (Math.abs(q) <= r.mu) { r.v = 0; r.stuck = true; r.t += dt; return r; }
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
    r.s = s; r.v = v; r.t += dt;
    return r;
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

  /* where the track is at height h above its lowest point, on one side of that point */
  function xAtHeight(tr, h, side) {
    var target = tr.lowest.y + h;
    var a, b, n = 2000, i, prevX, prevY, x, yy;
    if (side === 'right') { a = tr.lowest.xTo; b = tr.xMax; } else { a = tr.lowest.xFrom; b = tr.xMin; }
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
  /* dh metres up (or down, dh < 0) the track from x, staying on the same side of the lowest point;
     at the end of the track or at the bottom it stops there */
  function climb(tr, x, dh) {
    var low = tr.lowest;
    var side = x > low.xTo ? 'right' : x < low.xFrom ? 'left' : null;
    var h = tr.y(x) - low.y + dh;
    if (!side) { if (dh <= 0) return x; side = x >= low.x ? 'right' : 'left'; }
    if (h <= 0) return side === 'right' ? low.xTo : low.xFrom;
    var got = xAtHeight(tr, h, side);
    if (got === null) return side === 'right' ? tr.xMax : tr.xMin;
    return got;
  }

  function bottomSpeed(g, h) { return Math.sqrt(2 * g * h); }
  function pe(m, g, h) { return m * g * h; }
  function ke(m, v) { return 0.5 * m * v * v; }
  function fmt(v, d) {
    var s = (+v).toFixed(d);
    if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
    return s.replace('-', '−');
  }

  root.RampModel = {
    DT: DT, PLACES: PLACES, TRACKS: TRACKS, LIMITS: LIMITS,
    track: track, named: named, run: run, step: step, advance: advance, state: state,
    setMass: setMass, restart: restart, xAtHeight: xAtHeight, climb: climb,
    bottomSpeed: bottomSpeed, pe: pe, ke: ke, fmt: fmt
  };
})(typeof window !== 'undefined' ? window : globalThis);
