/* Daily Editing / DOL Warm-Up Generator — the no-repeat rotation (E02, Path 12 part 1).

   Pure: no DOM, no storage, no clock, no Math.random of its own (a caller passes the rng, or none and
   the first unseen sentence in pool order is taken, which is the tool's old order). A sentence is
   "seen" once the teacher presses Next away from it or builds it into a worksheet; the projector then
   never shows it again until every sentence in the pool being shown has been seen, and then a new
   cycle starts. What is remembered is sentence ids only, never anything about a student:

     state = { ids: [sentence id, ...], cycles: n, by?: { list: n } }     stored as `deg_seen_v1`

   `ids` spans every filter: a sentence seen under "Homophones" is also seen under "All error types",
   so changing the Error type menu starts from *that pool's* unseen set and leaves the rest alone.
   Each list counts its own cycles: `cycles` is the unfiltered list's, and `by[list]` a filtered one's
   (`list` is whatever string the caller names the filter with, '' or none for the unfiltered list).
   `by` is present only once a filtered list has run out, so an older stored state reads as it was.

     DegRotation.clean(raw, knownIds?)         -> state     never throws; drops junk, repeats and (when
                                                            knownIds is given) ids no sentence has
     DegRotation.unseen(pool, ids)             -> [id]      pool order, repeats in the pool dropped
     DegRotation.next(pool, seen, rng?)        -> { id, seen, cycleDone }
         The pool's next sentence. When the whole pool is already seen, `cycleDone` is true and the
         pool's ids are taken out of `seen` first (a new cycle) before one is chosen. `seen` is the
         list to keep; it does not yet hold `id` (that sentence is on show, not yet seen).
     DegRotation.mark(state, id)               -> state     adds id (once)
     DegRotation.restart(pool, state)          -> state     takes the pool's ids out; cycle counts unchanged
     DegRotation.order(pool, state, rng?, list?) -> { order, state, cycleDone }
         The pool's unseen ids in pool order (shuffled when an rng is given), wrapping to a new cycle
         (that list's count + 1, the pool's ids cleared) when none is unseen. This is what the projector walks.
     DegRotation.pick(pool, state, n, rng?, list?) -> { ids, state, cycleDone }
         n distinct ids (n capped at the pool's size) for a worksheet or a week, each marked seen,
         unseen ones first and a new cycle begun mid-pick if the unseen run out. No id twice in one pick.
     DegRotation.progress(pool, state, list?)  -> { seen, total, cycle }
     DegRotation.label(progress)               -> "Seen 12 of 40 · cycle 2"

   Nothing here knows what a sentence says. */
(function (global) {
  'use strict';

  var MAX_IDS = 5000;

  function dedupe(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (id) {
      if (typeof id !== 'string' || !id || seen[id] === true) return;
      seen[id] = true;
      out.push(id);
    });
    return out;
  }
  function has(list, id) { return list.indexOf(id) !== -1; }

  function clean(raw, knownIds) {
    var ids = [], cycles = 0;
    if (raw && typeof raw === 'object') {
      ids = dedupe(raw.ids).slice(0, MAX_IDS);
      var c = Math.floor(Number(raw.cycles));
      cycles = isFinite(c) && c > 0 ? Math.min(c, 99999) : 0;
    }
    var by = {}, any = false;
    if (raw && raw.by && typeof raw.by === 'object') {
      Object.keys(raw.by).slice(0, 200).forEach(function (k) {
        var n = Math.floor(Number(raw.by[k]));
        if (!k || k === '__proto__' || !isFinite(n) || n <= 0) return;
        by[k] = Math.min(n, 99999);
        any = true;
      });
    }
    if (knownIds) {
      var known = {};
      dedupe(knownIds).forEach(function (id) { known[id] = true; });
      ids = ids.filter(function (id) { return known[id] === true; });
    }
    return withBy(ids, cycles, any ? by : null);
  }

  function withBy(ids, cycles, by) {
    var s = { ids: ids, cycles: cycles };
    if (by) s.by = by;
    return s;
  }
  function cyclesOf(s, list) {
    if (!list) return s.cycles;
    return s.by && Object.prototype.hasOwnProperty.call(s.by, list) ? s.by[list] : 0;
  }
  /* The state with `list` one cycle further on and the pool's ids cleared. */
  function wrapped(pool, s, list) {
    var by = s.by ? Object.assign({}, s.by) : null;
    var cycles = s.cycles;
    if (list) { by = by || {}; by[list] = cyclesOf(s, list) + 1; }
    else cycles += 1;
    return withBy(withoutPool(pool, s.ids), cycles, by);
  }

  function unseen(pool, ids) {
    var gone = {};
    (Array.isArray(ids) ? ids : []).forEach(function (id) { gone[id] = true; });
    return dedupe(pool).filter(function (id) { return gone[id] !== true; });
  }

  function choose(list, rng) {
    if (!list.length) return null;
    if (typeof rng !== 'function') return list[0];
    var i = Math.floor(rng() * list.length);
    if (!(i >= 0)) i = 0;
    if (i >= list.length) i = list.length - 1;
    return list[i];
  }

  function withoutPool(pool, ids) {
    var p = {};
    dedupe(pool).forEach(function (id) { p[id] = true; });
    return ids.filter(function (id) { return p[id] !== true; });
  }

  function next(pool, seen, rng) {
    var ids = dedupe(seen);
    var p = dedupe(pool);
    if (!p.length) return { id: null, seen: ids, cycleDone: false };
    var left = unseen(p, ids), cycleDone = false;
    if (!left.length) {
      cycleDone = true;
      ids = withoutPool(p, ids);
      left = p;
    }
    return { id: choose(left, rng), seen: ids, cycleDone: cycleDone };
  }

  function mark(state, id) {
    var s = clean(state);
    if (typeof id === 'string' && id && !has(s.ids, id)) s.ids.push(id);
    return s;
  }

  function restart(pool, state) {
    var s = clean(state);
    return withBy(withoutPool(pool, s.ids), s.cycles, s.by);
  }

  function shuffled(list, rng) {
    var a = list.slice();
    if (typeof rng !== 'function') return a;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      if (!(j >= 0)) j = 0;
      if (j > i) j = i;
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function order(pool, state, rng, list) {
    var s = clean(state), p = dedupe(pool), cycleDone = false;
    var left = unseen(p, s.ids);
    if (!p.length) return { order: [], state: s, cycleDone: false };
    if (!left.length) {
      cycleDone = true;
      s = wrapped(p, s, list);
      left = p;
    }
    return { order: shuffled(left, rng), state: s, cycleDone: cycleDone };
  }

  function pick(pool, state, n, rng, list) {
    var s = clean(state), p = dedupe(pool);
    var want = Math.max(0, Math.min(Math.floor(Number(n)) || 0, p.length));
    var ids = [], cycleDone = false;
    while (ids.length < want) {
      var left = unseen(p, s.ids).filter(function (id) { return !has(ids, id); });
      if (!left.length) {
        /* the unseen run out: begin a new cycle, but keep this pick's own ids out of the draw */
        cycleDone = true;
        s = wrapped(p, s, list);
        left = p.filter(function (id) { return !has(ids, id); });
      }
      var id = choose(left, rng);
      ids.push(id);
      s = mark(s, id);
    }
    return { ids: ids, state: s, cycleDone: cycleDone };
  }

  function progress(pool, state, list) {
    var s = clean(state), p = dedupe(pool);
    return { seen: p.length - unseen(p, s.ids).length, total: p.length, cycle: cyclesOf(s, list) + 1 };
  }

  function label(pr) {
    if (!pr || !pr.total) return '';
    return 'Seen ' + pr.seen + ' of ' + pr.total + ' · cycle ' + pr.cycle;
  }

  global.DegRotation = {
    clean: clean, unseen: unseen, next: next, mark: mark, restart: restart,
    order: order, pick: pick, progress: progress, label: label, MAX_IDS: MAX_IDS
  };
})(typeof window !== 'undefined' ? window : globalThis);
