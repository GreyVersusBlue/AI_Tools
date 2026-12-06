/* ssr-notes.js — 033's conference notes and book-challenge helpers (improvement list E09, session 2).

   Pure functions, no DOM and no storage. A class record's `notes` is `{ studentName: [{ id, date, text }] }`:
   private, dated notes a teacher keeps for a conference. They live on the class record beside `logs` and
   `finished`, so a rename moves them and the year-end rollover empties them. Nothing here is ever sent to
   the parent report, a CSV, a share link or the dashboard; the page prints them only on the teacher's copy.

   `clean(raw)` is the one reader of a stored `notes` value: it keeps what is well formed (a date as
   YYYY-MM-DD, text a trimmed non-empty string of at most MAX_TEXT characters, an id) and drops the rest,
   so a hand-edited or old record can never put anything but text in front of the page. */
(function (root) {
  'use strict';

  var MAX_TEXT = 2000;
  var DATE = /^\d{4}-\d{2}-\d{2}$/;

  function clean(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (who) {
      var list = Array.isArray(raw[who]) ? raw[who] : [];
      var seen = {}, kept = [];
      list.forEach(function (n, i) {
        if (!n || typeof n !== 'object') return;
        var text = typeof n.text === 'string' ? n.text.trim().slice(0, MAX_TEXT) : '';
        var date = typeof n.date === 'string' && DATE.test(n.date) ? n.date : '';
        if (!text || !date) return;
        var id = typeof n.id === 'string' && n.id && !seen[n.id] ? n.id : 'n' + i + '-' + date;
        while (seen[id]) id += 'x';
        seen[id] = true;
        kept.push({ id: id, date: date, text: text });
      });
      if (kept.length) out[who] = kept;
    });
    return out;
  }

  /* Newest first: by date, and a note added later the same day comes first (it sits later in the list). */
  function newestFirst(list) {
    return (Array.isArray(list) ? list : []).map(function (n, i) { return { n: n, i: i }; }).sort(function (a, b) {
      if (a.n.date !== b.n.date) return a.n.date < b.n.date ? 1 : -1;
      return b.i - a.i;
    }).map(function (x) { return x.n; });
  }

  function count(notes) {
    var c = 0;
    if (notes && typeof notes === 'object') Object.keys(notes).forEach(function (k) { c += Array.isArray(notes[k]) ? notes[k].length : 0; });
    return c;
  }

  /* The challenge target as the page stores it: a whole number from 1 up to 1000, or 0 for off. */
  function target(n) {
    n = Math.floor(Number(n));
    return n > 0 && isFinite(n) ? Math.min(n, 1000) : 0;
  }

  /* "12 of 40" and the bar's width, from the books a student has finished. The bar never passes full. */
  function progress(finished, goal) {
    var f = Math.max(0, Math.floor(Number(finished)) || 0), g = target(goal);
    return { finished: f, target: g, text: f + ' of ' + g, percent: g ? Math.min(100, Math.floor(f * 100 / g)) : 0, done: !!g && f >= g };
  }

  root.SsrNotes = { MAX_TEXT: MAX_TEXT, clean: clean, newestFirst: newestFirst, count: count, target: target, progress: progress };
}(typeof globalThis !== 'undefined' ? globalThis : this));
