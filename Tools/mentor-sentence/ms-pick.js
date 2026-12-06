/* Mentor Sentence of the Day (132): the no-repeat rule for "Use today's sentence", pure.

   Publishes window.MsPick = { forDate(pool, seen, date, rng, state), restart(seen), cleanSeen(v),
   cleanState(v), usedIn(pool, seen), today(d) }. A plain script that needs nothing; ms-pick.test.mjs
   runs it in a vm. E22 asks for E02's DegRotation (deg_seen_v1) if it had landed; it had not, so
   the rule is written again here, and a later row may merge the two.

   forDate(pool, seen, date, rng, state) -> { id, seen, state, picked, restarted } or null
     pool    the ids the teacher's filters allow, in bank order (an empty pool gives null)
     seen    { ids: [...], cycles: n } — ms_seen_v1, every id used since its cycle began
     date    'YYYY-MM-DD', the local day
     rng     () => [0, 1)
     state   { date, id } — ms_state_v1, today's choice so far (optional)
   The rule:
     - the same date with today's id still in the pool returns that id, nothing changed
       (a refresh, a second visit, a tab switch);
     - otherwise the next id is drawn from the pool's unseen ids, so no id in this pool comes
       back until every one of them has been used;
     - when the pool has no unseen id left, a new cycle starts for this pool: its ids leave
       `seen` (ids outside the pool stay), `cycles` goes up by one, and the draw is from the
       whole pool, never the id shown last when there is another to choose;
     - a changed filter is a different pool, so it draws from that pool's unseen ids.
   The returned `seen` and `state` are new objects; the inputs are not changed. `picked` is false
   when the day's id was returned as it was. */
(function (global) {
  'use strict';

  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  function cleanSeen(v) {
    var ids = v && Array.isArray(v.ids) ? v.ids.filter(function (x) { return typeof x === 'string'; }) : [];
    var out = [];
    ids.forEach(function (x) { if (out.indexOf(x) === -1) out.push(x); });
    var c = v && typeof v.cycles === 'number' && isFinite(v.cycles) && v.cycles >= 0 ? Math.floor(v.cycles) : 0;
    return { ids: out, cycles: c };
  }
  function cleanState(v) {
    return v && isDate(v.date) && typeof v.id === 'string' ? { date: v.date, id: v.id } : null;
  }

  function forDate(pool, seen, date, rng, state) {
    if (!Array.isArray(pool) || !pool.length || !isDate(date)) return null;
    var s = cleanSeen(seen);
    var st = cleanState(state);
    if (st && st.date === date && pool.indexOf(st.id) !== -1) {
      return { id: st.id, seen: s, state: st, picked: false, restarted: false };
    }
    var unseen = pool.filter(function (id) { return s.ids.indexOf(id) === -1; });
    var restarted = false;
    if (!unseen.length) {
      s = { ids: s.ids.filter(function (id) { return pool.indexOf(id) === -1; }), cycles: s.cycles + 1 };
      restarted = true;
      var last = st ? st.id : null;
      unseen = pool.length > 1 ? pool.filter(function (id) { return id !== last; }) : pool.slice();
    }
    var r = Number(rng());
    if (!(r >= 0 && r < 1)) r = 0;
    var id = unseen[Math.floor(r * unseen.length)];
    s.ids.push(id);
    return { id: id, seen: s, state: { date: date, id: id }, picked: true, restarted: restarted };
  }

  /* "Start the cycle over": every id is unseen again, and the cycle count goes up. */
  function restart(seen) { var s = cleanSeen(seen); return { ids: [], cycles: s.cycles + 1 }; }

  /* How many of the pool's ids this cycle has used. */
  function usedIn(pool, seen) {
    var s = cleanSeen(seen);
    return (pool || []).filter(function (id) { return s.ids.indexOf(id) !== -1; }).length;
  }

  /* The local day as 'YYYY-MM-DD'. */
  function today(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  global.MsPick = { forDate: forDate, restart: restart, cleanSeen: cleanSeen, cleanState: cleanState, usedIn: usedIn, today: today };
})(typeof window !== 'undefined' ? window : globalThis);
