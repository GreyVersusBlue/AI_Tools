/* NoRepeat: the one no-repeat rule behind 055 Daily Editing, 132 Mentor Sentence, 133 Figurative Language Lab,
   135 Context Clues and 162 ELA Warm-up of the Day (WE12, AI-483). Pure: no DOM, no storage, no clock, and no
   Math.random of its own (a caller passes the rng). What is remembered is item ids only, never anything about a
   student:

     seen = { ids: [id, ...], cycles: n, by?: { list: n } }       stored as deg_seen_v1, ms_seen_v1, fll_seen_v1, ccp_seen_v1

   An item is "seen" once it has been shown; the picker then never offers it again until every item in the pool
   being drawn from has been seen, and a new cycle starts. `ids` spans every filter: an item seen under one filter
   is seen under all of them, and a new cycle of one pool takes only that pool's ids out. `cycles` is the whole
   list's count, and `by[list]` a filtered list's (`list` is whatever string the caller names the filter with).

   This file is the union of two rules that grew apart and are now one (closes the [BL] "merge MsPick with
   DegRotation"). They read their stored shapes slightly differently, so each keeps its own profile:

     'deg'  055's: a count read with Number() and capped at 99999, at most 5000 ids, no empty id, `by` kept.
     'ms'   132's: a count only when it already is a number (floored), no cap on either, an empty id allowed,
            `by` dropped (it has none).

   Both profiles read what was stored before this file existed byte for byte; DegRotation and MsPick are thin
   wrappers (bind('deg'), bind('ms')) and Tools/no-repeat/test/wrapper-compat.test.mjs holds them equal to the
   frozen originals over random histories.

   NoRepeat.bind(profile) -> the functions below with that profile fixed; NoRepeat itself is bind('deg') with
   `bind` added, so a page that wants 132's reading of ms_seen_v1 asks for NoRepeat.bind('ms').

     clean(raw, knownIds?)                -> seen        never throws; drops junk, repeats and (with knownIds) unknown ids
     unseen(pool, ids)                    -> [id]        pool order, repeats in the pool dropped
     next(pool, seen, rng?)               -> { id, seen, cycleDone }
     mark(seen, id)                       -> seen        adds id once
     restart(pool, seen)                  -> seen        takes the pool's ids out; cycle counts unchanged
     order(pool, seen, rng?, list?)       -> { order, state, cycleDone }
     pick(pool, seen, n, rng?, list?)     -> { ids, state, cycleDone }    n distinct ids, each marked, new cycle mid-pick if needed
     progress(pool, seen, list?)          -> { seen, total, cycle };  label(progress) -> "Seen 12 of 40 · cycle 2"
     forDate(pool, seen, date, rng, state, opt?) -> { id, seen, state, picked, restarted } or null
         The date-stable draw: the same date with the stored id still in the pool gives that id and changes nothing;
         otherwise one unseen id (a new cycle when none is, never the id shown last when there is another).
         opt = { list: '' }: the name of the filter, which counts its own cycles (the 'deg' profile only).
     plan(pool, seen, dates, rngOf, state, opt?) -> [{ date, id, today, restarted }]
         What forDate would give on each of `dates` in turn, each day's choice standing as the next day's `state`
         (so a new cycle never opens with the id before it), nothing stored; rngOf(date) is that day's rng.
     upcoming(pool, seen, dates, state, groupOf) -> [{ date, id, today, restarted }]   132's calendar plan
     merge(stored, mine, base) -> seen   two tabs, one record: this tab's change applied to what is stored (see mergeSeen)
     cleanState(v) -> { date, id } | null;  today(d) -> 'YYYY-MM-DD';  schoolDates(from, to, isSchool);
     startOver(seen) -> { ids: [], cycles + 1 };  usedIn(pool, seen) -> n

   Nothing here knows what an item says. */
(function (global) {
  'use strict';

  var MAX_IDS = 5000;

  var PROFILES = {
    deg: { by: true, maxIds: MAX_IDS, maxCycles: 99999, coerce: true, emptyIds: false },
    ms: { by: false, maxIds: Infinity, maxCycles: Infinity, coerce: false, emptyIds: true }
  };
  function profileOf(p) { return p === 'ms' || p === PROFILES.ms ? PROFILES.ms : PROFILES.deg; }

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
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  function withBy(ids, cycles, by) {
    var s = { ids: ids, cycles: cycles };
    if (by) s.by = by;
    return s;
  }

  function cleanWith(P, raw, knownIds) {
    if (!P.by) {
      var ids0 = raw && Array.isArray(raw.ids) ? raw.ids.filter(function (x) { return typeof x === 'string'; }) : [];
      var out = [];
      ids0.forEach(function (x) { if (out.indexOf(x) === -1) out.push(x); });
      var c0 = raw && typeof raw.cycles === 'number' && isFinite(raw.cycles) && raw.cycles >= 0 ? Math.floor(raw.cycles) : 0;
      if (knownIds) {
        var known0 = {};
        dedupe(knownIds).forEach(function (id) { known0[id] = true; });
        out = out.filter(function (id) { return known0[id] === true; });
      }
      return { ids: out, cycles: c0 };
    }
    var ids = [], cycles = 0;
    if (raw && typeof raw === 'object') {
      ids = dedupe(raw.ids).slice(0, P.maxIds);
      var c = Math.floor(Number(raw.cycles));
      cycles = isFinite(c) && c > 0 ? Math.min(c, P.maxCycles) : 0;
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

  function cyclesOf(s, list) {
    if (!list) return s.cycles;
    return s.by && Object.prototype.hasOwnProperty.call(s.by, list) ? s.by[list] : 0;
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

  /* The state with `list` one cycle further on and the pool's ids cleared. */
  function wrapped(pool, s, list) {
    var by = s.by ? Object.assign({}, s.by) : null;
    var cycles = s.cycles;
    if (list) { by = by || {}; by[list] = cyclesOf(s, list) + 1; }
    else cycles += 1;
    return withBy(withoutPool(pool, s.ids), cycles, by);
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

  function cleanState(v) {
    return v && isDate(v.date) && typeof v.id === 'string' ? { date: v.date, id: v.id } : null;
  }

  /* The local day as 'YYYY-MM-DD'. */
  function today(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  /* Every date from `from` to `to`, both 'YYYY-MM-DD' and both counted, for which isSchool(date)
     is true; with no isSchool, Monday to Friday. Local calendar days, no clock read. */
  function schoolDates(from, to, isSchool) {
    if (!isDate(from) || !isDate(to)) return [];
    var test = typeof isSchool === 'function' ? isSchool : function (iso) {
      var dow = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay();
      return dow !== 0 && dow !== 6;
    };
    var out = [];
    var d = new Date(Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10)));
    for (var n = 0; n < 800; n++) {
      var iso = d.toISOString().slice(0, 10);
      if (iso > to) break;
      if (test(iso)) out.push(iso);
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return out;
  }

  function bind(profile) {
    var P = profileOf(profile);

    function clean(raw, knownIds) { return cleanWith(P, raw, knownIds); }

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

    /* The date-stable draw (132's "Use today's sentence", 162's four). The inputs are not changed. */
    function forDate(pool, seen, date, rng, state, opt) {
      if (!Array.isArray(pool) || !pool.length || !isDate(date)) return null;
      var list = opt && opt.list ? String(opt.list) : '';
      var s = clean(seen);
      var st = cleanState(state);
      if (st && st.date === date && pool.indexOf(st.id) !== -1) {
        return { id: st.id, seen: s, state: st, picked: false, restarted: false };
      }
      var left = pool.filter(function (id) { return s.ids.indexOf(id) === -1; });
      var restarted = false;
      if (!left.length) {
        if (P.by) s = wrapped(pool, s, list);
        else s = { ids: s.ids.filter(function (id) { return pool.indexOf(id) === -1; }), cycles: s.cycles + 1 };
        restarted = true;
        var last = st ? st.id : null;
        left = pool.length > 1 ? pool.filter(function (id) { return id !== last; }) : pool.slice();
      }
      var r = Number(rng());
      if (!(r >= 0 && r < 1)) r = 0;
      var id = left[Math.floor(r * left.length)];
      s.ids.push(id);
      return { id: id, seen: s, state: { date: date, id: id }, picked: true, restarted: restarted };
    }

    /* What forDate would give on each date in turn if each were visited in order: the forecast. Stores
       nothing. `state` is today's stored choice, if any (it is dates[0]'s when the dates match). */
    function plan(pool, seen, dates, rngOf, state, opt) {
      if (!Array.isArray(pool) || !pool.length || !Array.isArray(dates)) return [];
      var out = [], s = clean(seen), st = cleanState(state);
      dates.forEach(function (date) {
        var res = forDate(pool, s, date, typeof rngOf === 'function' ? rngOf(date) : Math.random, st, opt);
        if (!res) return;
        out.push({ date: date, id: res.id, today: !res.picked, restarted: res.restarted });
        s = res.seen;
        st = res.state;
      });
      return out;
    }

    function interleave(ids, groupOf) {
      if (typeof groupOf !== 'function') return ids.slice();
      var keys = [], groups = {};
      ids.forEach(function (id) {
        var k = String(groupOf(id));
        if (!Object.prototype.hasOwnProperty.call(groups, k)) { groups[k] = []; keys.push(k); }
        groups[k].push(id);
      });
      var out = [];
      for (var round = 0; out.length < ids.length; round++) {
        keys.forEach(function (k) { if (round < groups[k].length) out.push(groups[k][round]); });
      }
      return out;
    }
    /* 132's month calendar: which item each of `dates` would get if the teacher used one every day in a fixed
       order instead of the real draw. Pure, stores nothing; holds forDate's rule (today's first, never one twice
       in a cycle, a new cycle never opening with the id planned last, interleaved by groupOf when given). */
    function upcoming(pool, seen, dates, state, groupOf) {
      if (!Array.isArray(pool) || !pool.length || !Array.isArray(dates)) return [];
      var used = clean(seen).ids.filter(function (id) { return pool.indexOf(id) !== -1; });
      var st = cleanState(state), out = [], queue, last = null;
      queue = interleave(pool.filter(function (id) { return used.indexOf(id) === -1; }), groupOf);
      dates.forEach(function (date, i) {
        if (i === 0 && st && st.date === date && pool.indexOf(st.id) !== -1) {
          out.push({ date: date, id: st.id, today: true, restarted: false });
          queue = queue.filter(function (id) { return id !== st.id; });
          last = st.id;
          return;
        }
        var restarted = false;
        if (!queue.length) {
          queue = interleave(pool, groupOf);
          if (queue.length > 1 && queue[0] === last) queue.push(queue.shift());
          restarted = true;
        }
        var id = queue.shift();
        out.push({ date: date, id: id, today: false, restarted: restarted });
        last = id;
      });
      return out;
    }

    /* "Start the cycle over": every id is unseen again, and the cycle count goes up. */
    function startOver(seen) { var s = clean(seen); return { ids: [], cycles: s.cycles + 1 }; }

    /* How many of the pool's ids this cycle has used. */
    function usedIn(pool, seen) {
      var s = clean(seen);
      return (pool || []).filter(function (id) { return s.ids.indexOf(id) !== -1; }).length;
    }

    /* Two tabs write one seen record (055 open in one, 162 in another): before a write, read what is stored and
       merge what this tab changed into it. `base` is what this tab last read or wrote, `mine` what it now wants to
       write. With the stored record still equal to `base` (one tab), the result is `mine` unchanged. Otherwise:
       a record whose cycle has moved on wins (its count, or a filtered list's count, is higher); within the same
       cycle this tab's additions and removals are applied to the stored ids, so neither tab's marks are lost. */
    function mergeSeen(stored, mine, base) {
      var st = clean(stored), mi = clean(mine), ba = clean(base);
      if (JSON.stringify(st) === JSON.stringify(ba)) return mi;
      function rank(x) {
        var n = x.cycles * 1000;
        if (x.by) Object.keys(x.by).forEach(function (k) { n += x.by[k]; });
        return n;
      }
      if (rank(st) !== rank(mi)) return rank(st) > rank(mi) ? st : mi;
      var gone = {}, added = [];
      ba.ids.forEach(function (id) { if (mi.ids.indexOf(id) === -1) gone[id] = true; });
      mi.ids.forEach(function (id) { if (ba.ids.indexOf(id) === -1) added.push(id); });
      var ids = st.ids.filter(function (id) { return gone[id] !== true; });
      added.forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
      var by = null;
      if (st.by || mi.by) {
        by = {};
        [st.by, mi.by].forEach(function (b) { if (b) Object.keys(b).forEach(function (k) { by[k] = Math.max(by[k] || 0, b[k]); }); });
      }
      return withBy(ids, Math.max(st.cycles, mi.cycles), by);
    }

    return {
      merge: mergeSeen, clean: clean, unseen: unseen, next: next, mark: mark, restart: restart, order: order, pick: pick,
      progress: progress, label: label, forDate: forDate, plan: plan, upcoming: upcoming, startOver: startOver,
      usedIn: usedIn, cleanState: cleanState, today: today, schoolDates: schoolDates, MAX_IDS: MAX_IDS
    };
  }

  var api = bind('deg');
  api.bind = bind;
  global.NoRepeat = api;
})(typeof window !== 'undefined' ? window : globalThis);
