/* cl-read.js — 033 SSR Log Tracker's read-only look at 154 Classroom Library & Checkout (wishlist WG27, AI-453). `window.ClRead`.
   One question: "which book does this student have checked out right now?" It answers with the title, or '' when there is none.

   READ-ONLY, ON PURPOSE. This file never writes, removes or migrates anything: it reads the `classroom-library` key once per call,
   straight from localStorage, and nothing else. A missing key, a key from another version, junk, or storage that will not open all
   answer '' and are never an error, so 033 behaves exactly as it did before 154 existed whenever there is no loan.

   WHO. The loan holds the student's roster id (`rid`) and the name as it was chosen. The id is tried first, so a student renamed in
   the Class Roster Hub is still found; when either side has no id the names are compared exactly, ignoring case and extra spaces.
   Only a BOOK loan that is still open (no return date) counts; equipment never does. A student with two books out gets the one
   checked out most recently (the later `out` date; the later loan in the list on a tie).

   The shape it reads is { v, data: { items: [{ id, kind, title, ... }], loans: [{ itemId, borrower: { rid, name }, out, back }] } },
   the Store envelope cl-core.js documents. Held by Tools/classroom-library/test/read.test.mjs (pure) and by 033's own suite. */
(function (root) {
  'use strict';

  var KEY = 'classroom-library';

  function fold(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /* the document inside the Store envelope, or null */
  function readDoc(storage) {
    try {
      var raw = (storage || root.localStorage).getItem(KEY);
      if (!raw) return null;
      var env = JSON.parse(raw);
      var data = isObj(env) && isObj(env.data) ? env.data : null;
      return data && Array.isArray(data.items) && Array.isArray(data.loans) ? data : null;
    } catch (e) { return null; }
  }

  /* the title of the student's open book loan in `data` (a document), or '' */
  function titleFrom(data, name, rid) {
    if (!isObj(data) || !Array.isArray(data.items) || !Array.isArray(data.loans)) return '';
    var byId = {}, want = fold(name), id = rid ? String(rid) : '';
    data.items.forEach(function (it) { if (isObj(it) && it.kind === 'book' && typeof it.title === 'string' && it.title.trim()) byId[it.id] = it.title.trim(); });
    var best = null;
    data.loans.forEach(function (l) {
      if (!isObj(l) || l.back || !isObj(l.borrower) || !byId[l.itemId]) return;
      var b = l.borrower, mine = false;
      if (id && b.rid) mine = String(b.rid) === id;
      else mine = !!want && fold(b.name) === want;
      if (!mine) return;
      var out = typeof l.out === 'string' ? l.out : '';
      if (!best || out >= best.out) best = { out: out, title: byId[l.itemId] };
    });
    return best ? best.title : '';
  }

  /* 033's question: ClRead.openBookFor('Avery Stone', 'a1') */
  function openBookFor(name, rid) { return titleFrom(readDoc(), name, rid); }

  root.ClRead = { KEY: KEY, openBookFor: openBookFor, titleFrom: titleFrom };
})(typeof window !== 'undefined' ? window : globalThis);
