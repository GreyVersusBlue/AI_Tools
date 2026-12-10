/* fm-graphs.js — ForcesGraphs, what 140 Forces & Motion's live graphs draw (improvement list S06 part 2, AI-262).

   Pure: no DOM, no storage, no clock. The page draws with SimKit.plot (the kit's canvas plot, which takes its
   round axis tops from _shared/chart-svg.js) and keeps its samples in a SimKit.recorder; this file decides what a
   sample is, when one is kept and which of them a graph is given. Held by test/fm-graphs.test.mjs.

   A SAMPLE IS THE MODEL'S OWN STATE, never a second sum: after model step n (n steps of 1/240 s since Reset) the
   page keeps { x, v, a, n } where x and v are exactly what ForcesModel.step returned and a is
   ForcesModel.forces(state, params).a, the acceleration acting on the cart in that state (0 once it is stuck or
   held at an end). Its time is n * ForcesModel.DT, so a sample can be checked by replaying n steps.

   RECORD_MAX points are kept, 2 minutes; past that the oldest go, so the whole run under reduced motion then starts
   later than 0 s.

   Kept: every KEEP_EVERY-th step (1/60 s), and the step on which the cart stops (stuck by friction, or at an end
   of the track), so the corner of a velocity graph is where the model put it. When the graphs are drawn the
   cart's present state is added as the last point, so a graph always ends where the readouts are.

   API (window.ForcesGraphs):
     KEEP_EVERY, WINDOW, MAX_POINTS, RECORD_MAX
     sample(s, p, n)              { x, v, a, n }
     keep(prev, next, n)          whether sample n is kept (prev and next are the states either side of the step)
     view(data, now, opts)        the points to give SimKit.plot: the last `window` seconds of `data` (all of it
                                  when window is 0), thinned to about MAX_POINTS (the first, the last and every
                                  point where the cart stopped or the acceleration changed kept), the
                                  present sample `now` added last, and an empty point at the next whole second
                                  (at least `window`, or WINDOW when the whole run is shown), so the time axis reads in whole seconds. opts { window }
     series(showAccel)            the graphs to draw: [{ id, key, label, yLabel, name, xLabel }]
*/
(function (root) {
  'use strict';

  var KEEP_EVERY = 4;               /* 1/60 s */
  var WINDOW = 10;                  /* seconds on the time axis while the cart runs */
  var MAX_POINTS = 300;             /* per graph, per frame */
  var RECORD_MAX = 7200;            /* 2 minutes at 1/60 s: the whole run under reduced motion */
  var EPS = 1e-9;

  var M = root.ForcesModel;

  function sample(s, p, n) {
    var f = M.forces(s, p);
    return { x: s.x, v: s.v, a: f.a, n: n };
  }

  function keep(prev, next, n) {
    if (n % KEEP_EVERY === 0) return true;
    /* the step it stopped on: stuck by friction or stopped dead at an end */
    return Math.abs(prev.v) > EPS && Math.abs(next.v) <= EPS;
  }

  /* at most MAX_POINTS evenly taken, the first and the last kept, and every point where the cart stopped (so a
     thinned velocity graph still turns its corner at the model's own step) */
  function isStop(list, i) {
    var a = list[i - 1] && list[i - 1].vals, b = list[i].vals;
    return !!(a && b && typeof a.v === 'number' && typeof b.v === 'number' && Math.abs(a.v) > EPS && Math.abs(b.v) <= EPS);
  }
  /* where the acceleration changes (a stop, a push released or reversed, a setting changed): kept as a corner */
  function isTurn(list, i) {
    var a = list[i - 1] && list[i - 1].vals, b = list[i].vals;
    return !!(a && b && a.a !== b.a);
  }
  function thin(list) {
    var pick = {}, out = [], k, i;
    for (k = 0; k < MAX_POINTS; k++) pick[Math.round(k * (list.length - 1) / (MAX_POINTS - 1))] = true;
    for (i = 1; i < list.length; i++) if (isStop(list, i) || isTurn(list, i)) { pick[i] = true; pick[i - 1] = true; }
    for (i = 0; i < list.length; i++) if (pick[i]) out.push(list[i]);
    return out;
  }

  function sameVals(a, b) { return a.x === b.x && a.v === b.v && a.a === b.a; }

  function view(data, now, opts) {
    var win = opts && opts.window > 0 ? Number(opts.window) : 0;
    var list = (data || []).slice();
    var t = now ? now.t : (list.length ? list[list.length - 1].t : 0);
    /* the present state, once, at the end: a kept point at that time that says the same goes; one that differs
       (the acceleration before a setting changed while paused) stays, so the graph shows the jump */
    while (list.length && list[list.length - 1].t >= t - EPS && (!now || sameVals(list[list.length - 1].vals, now.vals))) list.pop();
    if (now) list.push(now);
    var top = Math.max(Math.ceil(t - EPS), win || WINDOW);
    if (win > 0) {
      var from = top - win;
      /* SimKit.plot draws nothing before the window's left edge, so nothing before it is given */
      list = list.filter(function (r) { return r.t >= from - EPS; });
    }
    if (list.length > MAX_POINTS) list = thin(list);
    /* an empty point: SimKit.plot's time axis ends at the last point's time, and an empty one draws nothing */
    list.push({ t: top, vals: {} });
    return list;
  }

  var ALL = [
    { id: 'pos', key: 'x', label: 'x', yLabel: 'Position (m)', name: 'position' },
    { id: 'vel', key: 'v', label: 'v', yLabel: 'Velocity (m/s)', name: 'velocity' },
    { id: 'acc', key: 'a', label: 'a', yLabel: 'Accel. (m/s²)', name: 'acceleration' }
  ];
  /* Two graphs are 450 logical px wide each, three are 300: at the 28 px the page draws them in (24 px as drawn on a
     1280x720 projector), "Time (s)" under a 300 px graph runs into the axis numbers either side of it in DejaVu
     Sans, so three graphs label the axis "t (s)". Measured by the smoke suite, both fonts. */
  function series(showAccel) {
    var xLabel = showAccel ? 't (s)' : 'Time (s)';
    return ALL.slice(0, showAccel ? 3 : 2).map(function (s) {
      return { id: s.id, key: s.key, label: s.label, yLabel: s.yLabel, name: s.name, xLabel: xLabel };
    });
  }

  root.ForcesGraphs = {
    KEEP_EVERY: KEEP_EVERY, WINDOW: WINDOW, MAX_POINTS: MAX_POINTS, RECORD_MAX: RECORD_MAX,
    sample: sample, keep: keep, view: view, series: series
  };
})(typeof window !== 'undefined' ? window : globalThis);
