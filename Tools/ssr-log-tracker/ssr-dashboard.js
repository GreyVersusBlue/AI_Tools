/* ssr-dashboard.js — the numbers behind 033's projected class dashboard (improvement list E09, session 1).

   Pure functions, no DOM and no storage. `build(rows, state)` takes the rows the page's Class summary
   already works out (one per student: pages, minutes, finishedCount, weekPages, weekMinutes, and
   finishedGenres, the genre tag of each book that student finished, '' for an untagged one) and the class
   goals, and returns class totals only. The input may carry names; **the output carries none**, and no
   figure in it is per student, so it is safe on a projector in front of the class. Nothing here ranks or
   compares one student with another.

   "Met this week's goal" means every weekly goal the class has set (pages, minutes, or both) was reached
   this Monday-to-Sunday week; with no weekly goal set the count is null, not 0.
   The class page goal is on the totals the Class summary shows, so it follows the From/To filter.
   The percent is floored, never rounded: 99.6% of the goal reads 99%, never "100%, 4 to go".

   `finishedInFilter`, when a row has it (a genre filter is on), is the books finished in that genre and
   replaces finishedCount in the books-finished total only; the challenge bands stay on all books.

   Book challenge (E09 session 2): `state.bookChallenge` is the target (0 or absent is off). The output
   carries band counts only, how many readers have finished at least a quarter, a half, three quarters and
   all of the target (10, 20, 30 and 40 for the 40-book challenge). Nobody is named and no figure is per
   student. */
(function (root) {
  'use strict';

  var UNTAGGED = '(no genre yet)';

  function num(n) { n = Math.floor(Number(n)); return n > 0 && isFinite(n) ? n : 0; }

  /* The four bands of a challenge target: a quarter, a half, three quarters, all. 40 gives 10, 20, 30, 40;
     a small target drops the bands that would repeat (a target of 2 gives 1 and 2). */
  function bandsFor(target) {
    var at = [];
    for (var k = 1; k <= 4; k++) {
      var v = Math.ceil(target * k / 4);
      if (v > 0 && at.indexOf(v) === -1) at.push(v);
    }
    return at;
  }

  function build(rows, state) {
    rows = Array.isArray(rows) ? rows : [];
    state = state || {};
    var classGoal = num(state.classGoalPages);
    var target = num(state.bookChallenge);
    var wp = num(state.weeklyGoalPages), wm = num(state.weeklyGoalMinutes);
    var pages = 0, minutes = 0, finished = 0, met = 0, counts = {}, order = [];
    var bandAt = target ? bandsFor(target) : [], bandCount = bandAt.map(function () { return 0; });
    rows.forEach(function (r) {
      r = r || {};
      pages += num(r.pages); minutes += num(r.minutes); finished += num(r.finishedInFilter != null ? r.finishedInFilter : r.finishedCount);
      bandAt.forEach(function (n, i) { if (num(r.finishedCount) >= n) bandCount[i]++; });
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
      classGoalPercent: classGoal ? Math.floor(pages * 100 / classGoal) : null,
      classGoalMet: classGoal ? pages >= classGoal : false,
      weeklyGoalSet: !!(wp || wm),
      weeklyGoalPages: wp, weeklyGoalMinutes: wm,
      readersMetWeeklyGoal: (wp || wm) ? met : null,
      genres: genres,
      challenge: target ? { target: target, bands: bandAt.map(function (n, i) { return { at: n, count: bandCount[i] }; }) } : null
    };
  }

  /* The sentence a screen reader gets for the thermometer, and the words under it. */
  function goalText(d) {
    if (!d || !d.classGoalPages) return '';
    var left = d.classGoalPages - d.pages;
    return d.pages.toLocaleString('en-US') + ' of ' + d.classGoalPages.toLocaleString('en-US') + ' pages, ' + d.classGoalPercent + '%' +
      (left > 0 ? ', ' + left.toLocaleString('en-US') + ' to go' : ', goal reached');
  }

  root.SsrDashboard = { UNTAGGED: UNTAGGED, build: build, goalText: goalText, bandsFor: bandsFor };
}(typeof globalThis !== 'undefined' ? globalThis : this));
