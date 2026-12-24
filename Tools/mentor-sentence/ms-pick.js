/* Mentor Sentence of the Day (132): the no-repeat rule for "Use today's sentence", pure.

   Since WE12 (AI-483) this file is a thin wrapper: the rule itself lives in _shared/no-repeat.js (NoRepeat),
   which 055, 132, 133, 135 and 162 share (it closes the old note here that "a later row may merge the two"),
   and MsPick is NoRepeat.bind('ms') under its own names. Load _shared/no-repeat.js first. The stored shapes
   are unchanged:

     ms_seen_v1  = { ids: [...], cycles: n }   every id used since its cycle began
     ms_state_v1 = { date, id }                today's choice so far

   Publishes window.MsPick = { forDate(pool, seen, date, rng, state), upcoming(pool, seen, dates, state,
   groupOf), schoolDates(from, to, isSchool), restart(seen), cleanSeen(v), cleanState(v), usedIn(pool, seen),
   today(d) }. The rule and each function are written in the header of _shared/no-repeat.js; ms-pick.test.mjs
   pins them and Tools/no-repeat/test/wrapper-compat.test.mjs holds this wrapper equal to the file it replaced. */
(function (global) {
  'use strict';
  var N = global.NoRepeat.bind('ms');
  global.MsPick = {
    forDate: function (pool, seen, date, rng, state) { return N.forDate(pool, seen, date, rng, state); },
    upcoming: N.upcoming, schoolDates: N.schoolDates, restart: N.startOver, cleanSeen: N.clean,
    cleanState: N.cleanState, usedIn: N.usedIn, today: N.today
  };
})(typeof window !== 'undefined' ? window : globalThis);
