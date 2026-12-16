/* Timeline Builder — "Which came first?" projector round (wishlist WH06).

   Two or three events from the timeline on the page, titles only. The class
   calls the order, the teacher presses Reveal, and the cards slide into date
   order with their dates and the years between them. Everything in here is
   pure: no DOM, no storage. The page keeps the settings and the tally in
   memory only; no class result is ever stored.

   rounds(events, { size, count, seed, minGap })
     events  [{ title, yearStart, ... }]; an event without a finite yearStart
             is left out.
     size    2 or 3 cards per round (anything else is 2).
     count   how many rounds to return (default 10, 1 to 100).
     seed    a number: the same events and options give the same rounds
             (_shared/rng.js, mulberry32). null or undefined: Math.random.
     minGap  the fewest years allowed between any two cards of a round
             (default 1). 0 means any two different years. Years are counted
             the way a class counts them, with no year 0 (see gapYears).
   Returns an array of rounds; a round is an array of `size` of the given
   event objects (not copies) in the order they are SHOWN, shuffled. Rules:
   - the cards of a round have distinct yearStart and every pair is at least
     minGap years apart;
   - no event comes up twice in a run until every event that can still take
     part has been used; then the cycle starts again (the events left over
     from the last cycle are used first), and an event never appears twice
     in one round;
   - fewer than `count` rounds come back when the events cannot make them
     (fewer than `size` usable events, or none far enough apart): the page
     says so instead of repeating.

   gapYears(a, b)   whole years between two years, never negative. -44 to 14
                    is 57, not 58: the calendar goes from 1 BCE to 1 CE with no
                    year 0, so a span that crosses it is one year shorter than
                    the subtraction.
   yearLabel(y)     44 BCE for a negative year, 14 CE under 1000, else the number.
   dateLabel(ev)    the event's displayDate if it has one, else yearLabel.
   inOrder(round)   the round's events oldest first (a copy; ties keep their order).
   gaps(round)      the years between each neighbouring pair in date order.
   gapText(n)       "57 years apart" / "1 year apart".

   Plain global script (window.TimelineFirstRound), loaded after _shared/rng.js. */
(function (global) {
  'use strict';

  function usable(ev) {
    return !!ev && typeof ev.yearStart === 'number' && isFinite(ev.yearStart);
  }

  function gapYears(a, b) {
    var d = Math.abs(Math.round(b) - Math.round(a));
    // A span that crosses from BCE to CE skips the year 0 that arithmetic counts.
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) d -= 1;
    return d;
  }

  function yearLabel(year) {
    var y = Math.round(year);
    if (y < 0) return Math.abs(y) + ' BCE';
    if (y > 0 && y < 1000) return y + ' CE';
    return String(y);
  }

  function dateLabel(ev) {
    if (ev.displayDate) return String(ev.displayDate);
    return yearLabel(ev.yearStart);
  }

  function inOrder(round) {
    return round.map(function (e, i) { return { e: e, i: i }; })
      .sort(function (a, b) { return (a.e.yearStart - b.e.yearStart) || (a.i - b.i); })
      .map(function (x) { return x.e; });
  }

  function gaps(round) {
    var s = inOrder(round), out = [];
    for (var i = 1; i < s.length; i++) out.push(gapYears(s[i - 1].yearStart, s[i].yearStart));
    return out;
  }

  function gapText(n) {
    return n + (n === 1 ? ' year apart' : ' years apart');
  }

  function compatible(a, b, minGap) {
    // compared as the whole years the page shows: 100.2 and 100.4 both read 100, never "0 years apart"
    return Math.round(a.yearStart) !== Math.round(b.yearStart) && gapYears(a.yearStart, b.yearStart) >= Math.max(1, minGap);
  }

  /* The first group of `size` events in list order, every pair compatible, found
     by backtracking so a greedy pick never hides a group that exists. */
  function findGroup(list, size, minGap) {
    function grow(chosen, from) {
      if (chosen.length === size) return chosen;
      for (var i = from; i < list.length; i++) {
        var ok = true;
        for (var c = 0; c < chosen.length; c++) {
          if (!compatible(chosen[c], list[i], minGap)) { ok = false; break; }
        }
        if (!ok) continue;
        var r = grow(chosen.concat([list[i]]), i + 1);
        if (r) return r;
      }
      return null;
    }
    return grow([], 0);
  }

  function shuffled(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function rounds(events, opts) {
    opts = opts || {};
    var size = opts.size === 3 ? 3 : 2;
    var count = Math.max(1, Math.min(100, Math.floor(Number(opts.count)) || 10));
    var mg = Number(opts.minGap);
    var minGap = isFinite(mg) && opts.minGap != null ? Math.max(0, Math.floor(mg)) : 1;
    var rng = global.Rng.make(opts.seed);
    var pool = (events || []).filter(usable);
    var out = [];
    var unused = shuffled(pool, rng), used = [];
    while (out.length < count) {
      var group = findGroup(unused, size, minGap);
      if (!group) {
        // Nothing left can make a round. With every event already in the list
        // there is nothing to try; otherwise start the next cycle, the
        // leftovers first.
        if (!used.length) break;
        unused = unused.concat(shuffled(used, rng));
        used = [];
        group = findGroup(unused, size, minGap);
        if (!group) break;
      }
      unused = unused.filter(function (e) { return group.indexOf(e) < 0; });
      used = used.concat(group);
      out.push(shuffled(group, rng));
    }
    return out;
  }

  global.TimelineFirstRound = {
    rounds: rounds, gapYears: gapYears, yearLabel: yearLabel, dateLabel: dateLabel,
    inOrder: inOrder, gaps: gaps, gapText: gapText
  };
})(typeof window !== 'undefined' ? window : globalThis);
