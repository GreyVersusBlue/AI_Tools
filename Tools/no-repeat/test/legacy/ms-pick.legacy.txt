/* Mentor Sentence of the Day (132): the no-repeat rule for "Use today's sentence", pure.

   Publishes window.MsPick = { forDate(pool, seen, date, rng, state), upcoming(pool, seen, dates,
   state, groupOf), schoolDates(from, to, isSchool), restart(seen), cleanSeen(v), cleanState(v),
   usedIn(pool, seen), today(d) }. A plain script that needs nothing; ms-pick.test.mjs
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

  /* The month calendar's plan (E22 session 2): which sentence each of `dates` would get if the
     teacher pressed "Use today's sentence" every day, in a fixed order instead of the real draw.
     Pure, and it stores nothing: the calendar must not touch ms_seen_v1. The real draw on the day
     is random among the unseen, so this is a plan, not a promise; it holds the same rule:
       - dates[0] is today's when it matches `state` and today's id is in the pool: that id first;
       - then the pool's unseen ids, never one twice in a cycle;
       - when they run out, a new cycle of the whole pool (that entry has `restarted: true`), never
         opening with the id planned last when there is another;
       - the order inside a cycle is the pool's, interleaved by groupOf(id) when it is given (one of
         each craft in turn), so a month with every craft does not plan eight of one in a row.
     Returns [{ date, id, today, restarted }], one per date; [] for an empty pool. */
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
  function upcoming(pool, seen, dates, state, groupOf) {
    if (!Array.isArray(pool) || !pool.length || !Array.isArray(dates)) return [];
    var used = cleanSeen(seen).ids.filter(function (id) { return pool.indexOf(id) !== -1; });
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

  global.MsPick = { forDate: forDate, upcoming: upcoming, schoolDates: schoolDates, restart: restart, cleanSeen: cleanSeen, cleanState: cleanState, usedIn: usedIn, today: today };
})(typeof window !== 'undefined' ? window : globalThis);
