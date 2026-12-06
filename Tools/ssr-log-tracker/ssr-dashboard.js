/* ssr-dashboard.js — the numbers behind 033's projected class dashboard (improvement list E09, session 1).

   Pure functions, no DOM and no storage. `build(rows, state)` takes the rows the page's Class summary
   already works out (one per student: pages, minutes, finishedCount, weekPages, weekMinutes, and
   finishedGenres, the genre tag of each book that student finished, '' for an untagged one) and the class
   goals, and returns class totals only. The input may carry names; **the output carries none**, and no
   figure in it is per student, so it is safe on a projector in front of the class. Nothing here ranks or
   compares one student with another.

   "Met this week's goal" means every weekly goal the class has set (pages, minutes, or both) was reached
   this Monday-to-Sunday week; with no weekly goal set the count is null, not 0.
   The class page goal is on the totals the Class summary shows, so it follows the From/To filter. */
(function (root) {
  'use strict';

  var UNTAGGED = '(no genre yet)';

  function num(n) { n = Math.floor(Number(n)); return n > 0 && isFinite(n) ? n : 0; }

  function build(rows, state) {
    rows = Array.isArray(rows) ? rows : [];
    state = state || {};
    var classGoal = num(state.classGoalPages);
    var wp = num(state.weeklyGoalPages), wm = num(state.weeklyGoalMinutes);
    var pages = 0, minutes = 0, finished = 0, met = 0, counts = {}, order = [];
    rows.forEach(function (r) {
      r = r || {};
      pages += num(r.pages); minutes += num(r.minutes); finished += num(r.finishedCount);
      if ((wp || wm) && (!wp || num(r.weekPages) >= wp) && (!wm || num(r.weekMinutes) >= wm)) met++;
      (Array.isArray(r.finishedGenres) ? r.finishedGenres : []).forEach(function (g) {
        g = String(g == null ? '' : g).trim() || UNTAGGED;
        if (!(g in counts)) { counts[g] = 0; order.push(g); }
        counts[g]++;
      });
    });
    var genres = order.map(function (g) { return { genre: g, count: counts[g] }; }).sort(function (a, b) {
      if (a.genre === UNTAGGED) return 1;
      if (b.genre === UNTAGGED) return -1;
      return b.count - a.count || (a.genre < b.genre ? -1 : a.genre > b.genre ? 1 : 0);
    });
    return {
      readers: rows.length,
      pages: pages, minutes: minutes, booksFinished: finished,
      classGoalPages: classGoal,
      classGoalPercent: classGoal ? Math.round(pages / classGoal * 100) : null,
      classGoalMet: classGoal ? pages >= classGoal : false,
      weeklyGoalSet: !!(wp || wm),
      weeklyGoalPages: wp, weeklyGoalMinutes: wm,
      readersMetWeeklyGoal: (wp || wm) ? met : null,
      genres: genres
    };
  }

  /* The sentence a screen reader gets for the thermometer, and the words under it. */
  function goalText(d) {
    if (!d || !d.classGoalPages) return '';
    var left = d.classGoalPages - d.pages;
    return d.pages.toLocaleString('en-US') + ' of ' + d.classGoalPages.toLocaleString('en-US') + ' pages, ' + d.classGoalPercent + '%' +
      (left > 0 ? ', ' + left.toLocaleString('en-US') + ' to go' : ', goal reached');
  }

  root.SsrDashboard = { UNTAGGED: UNTAGGED, build: build, goalText: goalText };
}(typeof globalThis !== 'undefined' ? globalThis : this));
