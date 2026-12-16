/* Timeline Builder — "Meanwhile, elsewhere" (wishlist WH05, part b).

   A thin strip under a timeline that lists up to eight events from the OTHER
   starter timelines that fall inside this timeline's years, each tagged with
   its starter's name (Ming China's neighbours beside the Age of Exploration).
   The events are only ever shown. They are never added to the timeline's own
   `events`, never saved, and never carried in a share link: pick() is a pure
   function of what is on the page, so the strip is recomputed each time.

   pick(state, starters, max, opts)
     state     the timeline on the page ({ events: [{ title, yearStart, yearEnd }] }).
     starters  [{ key, title, events: [...] }], each built fresh by the caller
               (TimelineStarters.build); read only.
     max       the most events to return (default 8).
     opts.skipKey  a starter key to leave out (the starter being compared).
   Returns [{ title, yearStart, displayDate, from }], oldest first.

   Rules, in order:
   - the span is the timeline's earliest yearStart to its latest year (a
     yearEnd counts); a timeline with no events has no span and gets nothing;
   - an event qualifies when its yearStart is inside the span, ends included;
   - an event whose title and yearStart match one already on the timeline is
     left out, so a timeline opened from a starter does not echo itself; and a
     starter more than half of whose events match is that timeline's source and
     is left out whole (a teacher who deleted two events still has a copy of
     Ancient Rome, and Rome is not "elsewhere");
   - the same title and year from two starters is listed once (the first
     starter in the list);
   - with more than `max` left, one is taken for each of `max` equal slices of
     the span (the one nearest the slice's middle, the earlier on a tie), so a
     crowded century cannot use all eight; the result is then sorted by year,
     title and starter, so the same input always gives the same strip.

   Plain global script (window.TimelineMeanwhile), like the other modules. */
(function (global) {
  'use strict';

  var DEFAULT_MAX = 8;

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function sig(ev) { return norm(ev.title) + '|' + ev.yearStart; }
  function isYear(n) { return typeof n === 'number' && isFinite(n); }

  /** "about 1492" style text is the event's own; a bare year is "476" or "753 BCE". */
  function yearText(y) { return y < 0 ? (-y) + ' BCE' : String(y); }

  function spanOf(events) {
    var lo = Infinity, hi = -Infinity;
    (events || []).forEach(function (e) {
      if (!e || !isYear(e.yearStart)) return;
      var end = isYear(e.yearEnd) && e.yearEnd > e.yearStart ? e.yearEnd : e.yearStart;
      if (e.yearStart < lo) lo = e.yearStart;
      if (end > hi) hi = end;
    });
    return lo === Infinity ? null : { min: lo, max: hi };
  }

  function compare(a, b) {
    if (a.yearStart !== b.yearStart) return a.yearStart - b.yearStart;
    if (a.title !== b.title) return a.title < b.title ? -1 : 1;
    return a.from < b.from ? -1 : a.from > b.from ? 1 : 0;
  }

  function pick(state, starters, max, opts) {
    var limit = typeof max === 'number' && max > 0 ? Math.floor(max) : DEFAULT_MAX;
    var skipKey = opts && opts.skipKey;
    var own = state && Array.isArray(state.events) ? state.events : [];
    var span = spanOf(own);
    if (!span || !Array.isArray(starters)) return [];

    var ownSigs = {};
    own.forEach(function (e) { if (e && isYear(e.yearStart)) ownSigs[sig(e)] = true; });

    var seen = {};
    var found = [];
    starters.forEach(function (s) {
      if (!s || s.key === skipKey || !Array.isArray(s.events) || !s.events.length) return;
      var matches = s.events.filter(function (e) { return e && ownSigs[sig(e)]; }).length;
      if (matches * 2 > s.events.length) return; // this timeline's own source
      s.events.forEach(function (e) {
        if (!e || !isYear(e.yearStart) || !e.title) return;
        if (e.yearStart < span.min || e.yearStart > span.max) return;
        var k = sig(e);
        if (ownSigs[k] || seen[k]) return;
        seen[k] = true;
        found.push({
          title: e.title,
          yearStart: e.yearStart,
          displayDate: e.displayDate ? String(e.displayDate) : yearText(e.yearStart),
          from: s.title || s.key || ''
        });
      });
    });
    found.sort(compare);
    if (found.length <= limit) return found;

    var width = (span.max - span.min) / limit;
    var taken = {};
    var out = [];
    for (var i = 0; i < limit; i++) {
      var target = span.min + (i + 0.5) * width;
      var best = -1, bestDist = Infinity;
      for (var j = 0; j < found.length; j++) {
        if (taken[j]) continue;
        var d = Math.abs(found[j].yearStart - target);
        if (d < bestDist) { bestDist = d; best = j; }
      }
      if (best < 0) break;
      taken[best] = true;
      out.push(found[best]);
    }
    return out.sort(compare);
  }

  var api = { pick: pick, spanOf: spanOf, DEFAULT_MAX: DEFAULT_MAX };
  global.TimelineMeanwhile = api;
})(window);
