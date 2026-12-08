/* btmg-plan.js — 049's tasting rotation (E13 session 2). Publishes window.BtmgPlan
   (globalThis in Node). Pure: no DOM, no storage, no clock. Needs
   _shared/rotation.js loaded first; who sits where is Rotation.computeAssignment.

   THE PLAN. Tables are numbered 1..T and groups 1..G. A round is one stop, and a
   run is T rounds, so every group sits at every table exactly once. With more
   groups than tables some tables hold two or more; with fewer, some stand empty.

   COURSES. A course is one genre, in the order the menu prints them. Table t
   holds course t, starting over when there are more tables than courses; with
   fewer tables than courses the rest are not on a table (unseated()).

   PROMPTS. Ten for any book. A table card takes three and the next card the
   next three, so consecutive cards share no prompt. */
(function (root) {
  'use strict';

  var LIMITS = { tables: [1, 12], groups: [2, 12], minutes: [1, 60] };
  var DEFAULT_MINUTES = 5;
  var PER_CARD = 3;

  var PROMPTS = [
    'Read the first page aloud at your table. Would you keep reading? Say why.',
    'Look at the cover and the title. Predict what the book is about.',
    'Read the blurb to your table. Which book here sounds best, and why?',
    'Find one sentence that makes you curious, and read it aloud.',
    'Flip to the middle and read a paragraph. Is the writing easy or hard for you?',
    'Who in this class would love this book? Describe that reader.',
    'Pick one book and write a question you hope it will answer.',
    'Pick one of these books. Name a movie, show or game it reminds you of.',
    'Choose a book you would not usually pick. Say what might get you to try it.',
    'Open a book to any page. Tell your table one thing you notice there.'
  ];

  function whole(value, range, fallback) {
    if (value === '' || value === null || value === undefined) return fallback;
    var n = Math.round(Number(value));
    if (!isFinite(n)) return fallback;
    return Math.min(range[1], Math.max(range[0], n));
  }

  /* The settings to use: what was saved on the menu, each value clamped, and for
     anything not saved the default (a table per course, a group per table,
     five minutes). */
  function settings(saved, courseCount) {
    saved = saved && typeof saved === 'object' ? saved : {};
    var tables = whole(saved.tables, LIMITS.tables, whole(courseCount, LIMITS.tables, 1));
    return {
      tables: tables,
      groups: whole(saved.groups, LIMITS.groups, whole(tables, LIMITS.groups, 2)),
      minutes: whole(saved.minutes, LIMITS.minutes, DEFAULT_MINUTES)
    };
  }

  /* grid[table][round] is the list of group numbers there then. */
  function build(opts) {
    var s = settings(opts, opts && opts.tables);
    var groups = [];
    for (var g = 1; g <= s.groups; g++) groups.push(g);
    var grid = [];
    for (var t = 0; t < s.tables; t++) grid.push([]);
    for (var r = 0; r < s.tables; r++) {
      var map = root.Rotation.computeAssignment(groups, s.tables, r);
      for (t = 0; t < s.tables; t++) grid[t].push(map[t]);
    }
    return { tables: s.tables, groups: s.groups, minutes: s.minutes, rounds: s.tables, grid: grid };
  }

  function courseFor(courses, table) {
    return courses.length ? courses[table % courses.length] : null;
  }
  function unseated(courses, tables) {
    return courses.slice(tables);
  }

  function promptsFor(index) {
    var out = [];
    for (var i = 0; i < PER_CARD; i++) out.push(PROMPTS[(index * PER_CARD + i) % PROMPTS.length]);
    return out;
  }

  root.BtmgPlan = {
    LIMITS: LIMITS,
    DEFAULT_MINUTES: DEFAULT_MINUTES,
    PROMPTS: PROMPTS,
    settings: settings,
    build: build,
    courseFor: courseFor,
    unseated: unseated,
    promptsFor: promptsFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
