/* cl-core.js — the rules of 154 Classroom Library & Checkout (wishlist WG27, AI-453). `window.ClCore` (globalThis in Node).
   Pure: no DOM, no storage, no clock, no network. Held by Tools/classroom-library/test/core.test.mjs (npm run test:cl-core).

   ONE TEACHER, ONE DEVICE. A teacher's classroom books and loanable equipment, who has which copy and when it is due. Nothing here
   is shown to students and nothing leaves the browser. `today` is always handed in (an ISO date 'YYYY-MM-DD'): no function here
   reads a clock, so a month end or a leap day is the same in every test.

   THE DOCUMENT (the `classroom-library` key, a Store envelope; this is its data):
     { v: 1, seq,
       items: [{ id, kind: 'book'|'equipment', title, author, genre,
                 copies: [{ n, code, status: 'in'|'out'|'lost'|'retired', note }] }],
       loans: [{ id, itemId, copy: <n>, borrower: { rid, name, roster }, out, due, back }],
       settings: { bookDays: 14, equipmentDays: 1 } }
   `seq` is a counter that only goes up, so an id (and so a printed label's code) is never reused after an item is deleted.
   `back` is '' while a copy is out. A copy's `status` is made to agree with the loans on every normalize(): a copy is 'out' exactly
   when it has an open loan (the loans are the truth), so a hand-edited or half-written document cannot show a copy as out that
   nobody holds, or in that someone does. A copy is held by at most one open loan.

   EVERY MUTATOR RETURNS { ok, doc, ... } with a NEW doc, or { ok: false, error } and nothing changed: nothing here edits what it
   was handed. Errors are short codes the page turns into words: 'item', 'copy', 'unavailable', 'borrower', 'date', 'open-loan',
   'title', 'status', 'full'.

   THE CODE. codeFor(itemId, n) is "CL-<itemId>-<n>", the text a label's QR holds. It is unique across the whole library because an
   item id is. A copy keeps whatever `code` it was given (an imported QR Code Generator code keeps its own, so the stickers already
   on the shelf still scan); findCopy() looks the stored code up first and only then reads the text as one of ours. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var MAX_ITEMS = 2000, MAX_COPIES = 60, MAX_LOANS = 6000, MAX_DAYS = 365, KEEP_RETURNED_DAYS = 365;
  var MAX_TITLE = 200, MAX_FIELD = 120, MAX_NAME = 80, MAX_NOTE = 200, MAX_CODE = 60;
  var KINDS = ['book', 'equipment'];
  var STATUSES = ['in', 'out', 'lost', 'retired'];
  var DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DEFAULT_SETTINGS = { bookDays: 14, equipmentDays: 1 };
  var PER_LABEL_PAGE = 30;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v, max) {
    var s = v === null || v === undefined ? '' : String(v);
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ');
    return s.slice(0, max);
  }
  function oneLine(v, max) { return str(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function intIn(v, lo, hi, dflt) {
    var n = Math.round(Number(v));
    if (v === '' || v === null || v === undefined || !isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  }
  /* Case, accents and punctuation do not make a different book or a different child. */
  function normKey(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
  }

  /* ---- dates (UTC arithmetic: the same on every machine, and a month end is just a day) ---- */

  function validDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
    if (!m) return false;
    var y = +m[1], mo = +m[2], da = +m[3], dt = new Date(Date.UTC(y, mo - 1, da));
    return y >= 2000 && y <= 2100 && dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === da;
  }
  function dayNumber(d) { var p = d.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function addDays(d, n) {
    if (!validDate(d)) return '';
    var dt = new Date((dayNumber(d) + Math.round(n)) * 86400000);
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  /* whole days from a to b (positive when b is later) */
  function diffDays(a, b) { return validDate(a) && validDate(b) ? dayNumber(b) - dayNumber(a) : NaN; }
  /* 'YYYY-MM-DD' -> "Tue, Mar 2, 2027", written by hand */
  function dateText(d) {
    if (!validDate(d)) return '';
    var p = d.split('-'), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return DAYS_SHORT[dt.getUTCDay()] + ', ' + MONTHS[+p[1] - 1].slice(0, 3) + ' ' + (+p[2]) + ', ' + p[0];
  }
  function lateText(n) { return n + (n === 1 ? ' day late' : ' days late'); }
  function leftText(n) { return n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : 'due in ' + n + ' days'; }

  /* ---- codes ---- */

  function codeFor(itemId, n) { return 'CL-' + itemId + '-' + n; }
  function parseCode(text) {
    var m = /^CL-([A-Za-z0-9_]{1,40})-(\d{1,3})$/i.exec(String(text == null ? '' : text).trim());
    return m ? { itemId: m[1].toLowerCase(), n: +m[2] } : null;
  }

  /* ---- the document ---- */

  function emptyDoc() { return { v: VERSION, seq: 0, items: [], loans: [], settings: clone(DEFAULT_SETTINGS) }; }
  function cleanSettings(s) {
    s = isObj(s) ? s : {};
    return { bookDays: intIn(s.bookDays, 1, MAX_DAYS, DEFAULT_SETTINGS.bookDays), equipmentDays: intIn(s.equipmentDays, 1, MAX_DAYS, DEFAULT_SETTINGS.equipmentDays) };
  }
  function cleanBorrower(b) {
    b = isObj(b) ? b : {};
    var name = oneLine(b.name, MAX_NAME);
    return { rid: b.rid ? oneLine(b.rid, 60) : '', name: name, roster: oneLine(b.roster, MAX_NAME) };
  }
  function idNumber(id) { var m = /^[il](\d+)$/.exec(String(id)); return m ? +m[1] : 0; }

  /* Whatever was stored, made into a document the page can use. Never throws; junk reads as an empty library. */
  function normalize(doc) {
    var out = emptyDoc();
    if (!isObj(doc)) return out;
    out.settings = cleanSettings(doc.settings);
    var seen = {}, codes = {}, seq = Math.max(0, Math.floor(Number(doc.seq)) || 0);
    function claim(prefix, id) {
      id = String(id == null ? '' : id);
      if (!/^[a-z]\d{1,9}$/.test(id) || seen[id]) { seq++; id = prefix + seq; while (seen[id]) { seq++; id = prefix + seq; } }
      seen[id] = 1;
      return id;
    }
    (Array.isArray(doc.items) ? doc.items : []).slice(0, MAX_ITEMS).forEach(function (it) {
      if (!isObj(it)) return;
      var title = oneLine(it.title, MAX_TITLE);
      if (!title) return;
      var o = { id: claim('i', it.id), kind: KINDS.indexOf(it.kind) >= 0 ? it.kind : 'book', title: title,
                author: oneLine(it.author, MAX_FIELD), genre: oneLine(it.genre, MAX_FIELD), copies: [] };
      if (o.kind === 'equipment') { o.author = ''; o.genre = ''; }
      var ns = {};
      (Array.isArray(it.copies) ? it.copies : []).slice(0, MAX_COPIES).forEach(function (c) {
        if (!isObj(c)) return;
        var n = intIn(c.n, 1, 9999, 0);
        if (!n || ns[n]) return;
        ns[n] = 1;
        var code = oneLine(c.code, MAX_CODE);
        if (!code || codes[code.toLowerCase()]) code = codeFor(o.id, n);
        if (codes[code.toLowerCase()]) code = codeFor(o.id, n) + '-' + (Object.keys(codes).length + 1);
        codes[code.toLowerCase()] = 1;
        o.copies.push({ n: n, code: code, status: STATUSES.indexOf(c.status) >= 0 ? c.status : 'in', note: oneLine(c.note, MAX_NOTE) });
      });
      if (!o.copies.length) { o.copies.push({ n: 1, code: codeFor(o.id, 1), status: 'in', note: '' }); codes[codeFor(o.id, 1).toLowerCase()] = 1; }
      o.copies.sort(function (a, b) { return a.n - b.n; });
      out.items.push(o);
    });
    var open = {};
    (Array.isArray(doc.loans) ? doc.loans : []).slice(0, MAX_LOANS).forEach(function (l) {
      if (!isObj(l)) return;
      var item = out.items.filter(function (i) { return i.id === l.itemId; })[0];
      var n = intIn(l.copy, 1, 9999, 0);
      if (!item || !n || !item.copies.some(function (c) { return c.n === n; })) return;
      var b = cleanBorrower(l.borrower);
      if (!b.name || !validDate(l.out)) return;
      var back = validDate(l.back) ? l.back : '';
      if (back && diffDays(l.out, back) < 0) back = l.out;
      var due = validDate(l.due) ? l.due : addDays(l.out, item.kind === 'equipment' ? out.settings.equipmentDays : out.settings.bookDays);
      if (!back) {
        var k = item.id + '#' + n;
        if (open[k]) return;
        open[k] = 1;
      }
      out.loans.push({ id: claim('l', l.id), itemId: item.id, copy: n, borrower: b, out: l.out, due: due, back: back });
    });
    out.items.forEach(function (it) {
      it.copies.forEach(function (c) {
        if (open[it.id + '#' + c.n]) c.status = 'out';
        else if (c.status === 'out') c.status = 'in';
      });
    });
    out.seq = Math.max(seq, out.items.reduce(function (m, i) { return Math.max(m, idNumber(i.id)); }, 0), out.loans.reduce(function (m, l) { return Math.max(m, idNumber(l.id)); }, 0));
    return out;
  }

  function itemOf(doc, id) { return doc.items.filter(function (i) { return i.id === id; })[0] || null; }
  function copyOf(item, n) { return item ? item.copies.filter(function (c) { return c.n === n; })[0] || null : null; }
  function openLoan(doc, itemId, n) {
    return doc.loans.filter(function (l) { return l.itemId === itemId && l.copy === n && !l.back; })[0] || null;
  }
  function nextId(d, prefix) { d.seq = (d.seq || 0) + 1; return prefix + d.seq; }
  function freshCodes(doc) { var m = {}; doc.items.forEach(function (i) { i.copies.forEach(function (c) { m[c.code.toLowerCase()] = 1; }); }); return m; }

  /* ---- items and copies ---- */

  function summary(item) {
    var s = { total: 0, 'in': 0, out: 0, lost: 0, retired: 0 };
    item.copies.forEach(function (c) { s[c.status]++; if (c.status !== 'retired') s.total++; });
    return s;
  }
  /* Add a book or a piece of equipment with `copies` copies (1 to 60). A title already in the library (same kind, same words)
     gets the copies instead of a second entry, and the author or genre it lacked is filled in; never overwritten. */
  function addItem(doc, o) {
    o = o || {};
    var title = oneLine(o.title, MAX_TITLE), kind = KINDS.indexOf(o.kind) >= 0 ? o.kind : 'book';
    if (!title) return { ok: false, error: 'title' };
    var count = intIn(o.copies, 1, MAX_COPIES, 1);
    var d = clone(doc), same = d.items.filter(function (i) { return i.kind === kind && normKey(i.title) === normKey(title); })[0];
    if (same) {
      var r = addCopies(d, same.id, count);
      if (!r.ok) return r;
      var it = itemOf(r.doc, same.id);
      if (kind === 'book') {
        if (!it.author) it.author = oneLine(o.author, MAX_FIELD);
        if (!it.genre) it.genre = oneLine(o.genre, MAX_FIELD);
      }
      return { ok: true, doc: r.doc, id: same.id, merged: true, added: r.added };
    }
    if (d.items.length >= MAX_ITEMS) return { ok: false, error: 'full' };
    var id = nextId(d, 'i'), codes = freshCodes(d);
    var item = { id: id, kind: kind, title: title, author: kind === 'book' ? oneLine(o.author, MAX_FIELD) : '', genre: kind === 'book' ? oneLine(o.genre, MAX_FIELD) : '', copies: [] };
    for (var n = 1; n <= count; n++) { item.copies.push({ n: n, code: codeFor(id, n), status: 'in', note: '' }); codes[codeFor(id, n).toLowerCase()] = 1; }
    d.items.push(item);
    return { ok: true, doc: d, id: id, merged: false, added: count };
  }
  function addCopies(doc, itemId, count) {
    var d = clone(doc), item = itemOf(d, itemId);
    if (!item) return { ok: false, error: 'item' };
    count = intIn(count, 1, MAX_COPIES, 1);
    if (item.copies.length + count > MAX_COPIES) return { ok: false, error: 'full' };
    var n = item.copies.reduce(function (m, c) { return Math.max(m, c.n); }, 0), codes = freshCodes(d), added = [];
    for (var k = 0; k < count; k++) {
      n++;
      var code = codeFor(itemId, n);
      if (codes[code.toLowerCase()]) code = code + '-' + n;
      codes[code.toLowerCase()] = 1;
      item.copies.push({ n: n, code: code, status: 'in', note: '' });
      added.push(n);
    }
    return { ok: true, doc: d, added: added.length, copies: added };
  }
  function editItem(doc, itemId, patch) {
    var d = clone(doc), item = itemOf(d, itemId);
    patch = patch || {};
    if (!item) return { ok: false, error: 'item' };
    if (patch.title !== undefined) { var t = oneLine(patch.title, MAX_TITLE); if (!t) return { ok: false, error: 'title' }; item.title = t; }
    if (item.kind === 'book') {
      if (patch.author !== undefined) item.author = oneLine(patch.author, MAX_FIELD);
      if (patch.genre !== undefined) item.genre = oneLine(patch.genre, MAX_FIELD);
    }
    return { ok: true, doc: d };
  }
  /* A copy can be marked lost, retired (off the shelf for good) or back in. Not while someone holds it. */
  function setCopyStatus(doc, itemId, n, status, note) {
    var d = clone(doc), item = itemOf(d, itemId), c = copyOf(item, n);
    if (!item || !c) return { ok: false, error: item ? 'copy' : 'item' };
    if (status !== 'in' && status !== 'lost' && status !== 'retired') return { ok: false, error: 'status' };
    if (openLoan(d, itemId, n)) return { ok: false, error: 'open-loan' };
    c.status = status;
    if (note !== undefined) c.note = oneLine(note, MAX_NOTE);
    return { ok: true, doc: d };
  }
  /* Delete an item and its loan history, only when none of its copies is out. */
  function removeItem(doc, itemId) {
    var d = clone(doc);
    if (!itemOf(d, itemId)) return { ok: false, error: 'item' };
    if (d.loans.some(function (l) { return l.itemId === itemId && !l.back; })) return { ok: false, error: 'open-loan' };
    d.items = d.items.filter(function (i) { return i.id !== itemId; });
    d.loans = d.loans.filter(function (l) { return l.itemId !== itemId; });
    return { ok: true, doc: d };
  }
  function setSettings(doc, patch) {
    var d = clone(doc), s = isObj(patch) ? patch : {};
    d.settings = cleanSettings({ bookDays: s.bookDays !== undefined ? s.bookDays : d.settings.bookDays, equipmentDays: s.equipmentDays !== undefined ? s.equipmentDays : d.settings.equipmentDays });
    return { ok: true, doc: d };
  }
  function defaultDays(doc, itemId) {
    var item = itemOf(doc, itemId);
    return item && item.kind === 'equipment' ? doc.settings.equipmentDays : doc.settings.bookDays;
  }
  /* The first copy of an item that is on the shelf, or null */
  function availableCopy(doc, itemId) {
    var item = itemOf(doc, itemId);
    if (!item) return null;
    return item.copies.filter(function (c) { return c.status === 'in'; })[0] || null;
  }

  /* ---- check out and in ---- */

  /* o: { itemId, copy (a copy number; the first one on the shelf when left out), borrower: { rid, name, roster }, today, days | due }.
     The due date is `today` plus `days` (the item kind's default from the settings when `days` is left out), or `due` when the
     teacher chose a date; a due date before today is refused. */
  function checkOut(doc, o) {
    o = o || {};
    var d = clone(doc), item = itemOf(d, o.itemId);
    if (!item) return { ok: false, error: 'item' };
    if (!validDate(o.today)) return { ok: false, error: 'date' };
    var b = cleanBorrower(o.borrower);
    if (!b.name) return { ok: false, error: 'borrower' };
    var c = o.copy === undefined || o.copy === null || o.copy === '' ? availableCopy(d, item.id) : copyOf(item, intIn(o.copy, 1, 9999, 0));
    if (!c) return { ok: false, error: o.copy === undefined || o.copy === null || o.copy === '' ? 'unavailable' : 'copy' };
    if (c.status !== 'in' || openLoan(d, item.id, c.n)) return { ok: false, error: 'unavailable' };
    var due;
    if (o.due !== undefined && o.due !== null && o.due !== '') {
      if (!validDate(o.due) || diffDays(o.today, o.due) < 0) return { ok: false, error: 'date' };
      due = o.due;
    } else {
      due = addDays(o.today, intIn(o.days, 1, MAX_DAYS, defaultDays(d, item.id)));
    }
    if (d.loans.length >= MAX_LOANS) return { ok: false, error: 'full' };
    var loan = { id: nextId(d, 'l'), itemId: item.id, copy: c.n, borrower: b, out: o.today, due: due, back: '' };
    d.loans.push(loan);
    c.status = 'out';
    return { ok: true, doc: d, loan: clone(loan) };
  }
  /* o: { loanId } or { itemId, copy }, and today. Returned loans older than a year are dropped on the way out. */
  function checkIn(doc, o) {
    o = o || {};
    var d = clone(doc);
    if (!validDate(o.today)) return { ok: false, error: 'date' };
    var loan = o.loanId ? d.loans.filter(function (l) { return l.id === o.loanId && !l.back; })[0] : openLoan(d, o.itemId, intIn(o.copy, 1, 9999, 0));
    if (!loan) return { ok: false, error: 'copy' };
    loan.back = diffDays(loan.out, o.today) < 0 ? loan.out : o.today;
    var c = copyOf(itemOf(d, loan.itemId), loan.copy);
    if (c) c.status = 'in';
    var late = Math.max(0, diffDays(loan.due, loan.back)), got = clone(loan);
    return { ok: true, doc: trim(d, o.today), loan: got, daysLate: late };
  }
  /* The copy never came back: the loan is closed today and the copy is marked lost. */
  function markLost(doc, o) {
    o = o || {};
    var r = checkIn(doc, o);
    if (!r.ok) return r;
    var c = copyOf(itemOf(r.doc, r.loan.itemId), r.loan.copy);
    if (c) c.status = 'lost';
    return r;
  }
  /* Drop returned loans whose return is more than `keepDays` (365) before today. Open loans are never dropped. */
  function trim(doc, today, keepDays) {
    if (!validDate(today)) return doc;
    var keep = keepDays === undefined ? KEEP_RETURNED_DAYS : keepDays, d = clone(doc);
    d.loans = d.loans.filter(function (l) { return !l.back || diffDays(l.back, today) <= keep; });
    return d;
  }

  /* ---- what is out ---- */

  function entry(doc, loan) {
    var item = itemOf(doc, loan.itemId);
    return { loan: loan, item: item, copy: copyOf(item, loan.copy) };
  }
  function byName(a, b) { return normKey(a.loan.borrower.name) < normKey(b.loan.borrower.name) ? -1 : normKey(a.loan.borrower.name) > normKey(b.loan.borrower.name) ? 1 : 0; }
  function byTitle(a, b) { return normKey(a.item.title) < normKey(b.item.title) ? -1 : normKey(a.item.title) > normKey(b.item.title) ? 1 : (a.loan.copy - b.loan.copy); }
  /* every open loan, soonest due first (then by name) */
  function outNow(doc, today) {
    return doc.loans.filter(function (l) { return !l.back && itemOf(doc, l.itemId); }).map(function (l) {
      var e = entry(doc, l);
      if (validDate(today)) { var left = diffDays(today, l.due); e.daysLeft = left; e.daysLate = Math.max(0, -left); }
      return e;
    }).sort(function (a, b) { return a.loan.due < b.loan.due ? -1 : a.loan.due > b.loan.due ? 1 : (byName(a, b) || byTitle(a, b)); });
  }
  /* open loans past their due date (due today is not late), the longest overdue first, then by name */
  function overdue(doc, today) {
    if (!validDate(today)) return [];
    return outNow(doc, today).filter(function (e) { return e.daysLate > 0; }).sort(function (a, b) {
      return (b.daysLate - a.daysLate) || byName(a, b) || byTitle(a, b);
    });
  }
  function borrowerKey(b) { return b.rid ? 'i:' + b.rid : 'n:' + normKey(b.name); }
  /* the open loans grouped by who holds them: [{ key, borrower, loans: [entry] }], by name. `list` is outNow() or overdue(). */
  function byBorrower(doc, today, list) {
    var src = list || outNow(doc, today), map = {}, order = [];
    src.forEach(function (e) {
      var k = borrowerKey(e.loan.borrower);
      if (!map[k]) { map[k] = { key: k, borrower: e.loan.borrower, loans: [] }; order.push(k); }
      map[k].loans.push(e);
    });
    return order.map(function (k) { return map[k]; }).sort(function (a, b) { return normKey(a.borrower.name) < normKey(b.borrower.name) ? -1 : normKey(a.borrower.name) > normKey(b.borrower.name) ? 1 : 0; });
  }
  var NO_CLASS = '';
  /* The year-end list: who still has what, one block per class (the roster the borrower was chosen from; '' = typed by name). With
     a roster name, that class only. [{ roster, borrowers: [{ key, borrower, loans }] }], classes by name, "no class" last. */
  function yearEnd(doc, rosterName, today) {
    var all = byBorrower(doc, today), map = {}, order = [];
    all.forEach(function (g) {
      var r = g.borrower.roster || NO_CLASS;
      if (rosterName !== undefined && rosterName !== null && rosterName !== '__all' && r !== rosterName) return;
      if (!map[r]) { map[r] = { roster: r, borrowers: [] }; order.push(r); }
      map[r].borrowers.push(g);
    });
    return order.map(function (r) { return map[r]; }).sort(function (a, b) {
      if (!a.roster) return 1; if (!b.roster) return -1;
      return normKey(a.roster) < normKey(b.roster) ? -1 : normKey(a.roster) > normKey(b.roster) ? 1 : 0;
    });
  }
  /* the class names that have an open loan, for the year-end picker */
  function classesOut(doc) { return yearEnd(doc, '__all').map(function (c) { return c.roster; }); }

  /* text cut to `max` characters with an ellipsis, so a 200-character title cannot run a label or a slip off its card */
  function short(text, max) {
    var t = String(text == null ? '' : text);
    return t.length <= max ? t : t.slice(0, Math.max(1, max - 1)).replace(/\s+$/, '') + '\u2026';
  }
  /* what an item is called on a line: a book in quotes, equipment as it is, with the copy number when there is more than one */
  function multi(item) { return item.copies.filter(function (c) { return c.status !== 'retired'; }).length > 1; }
  function itemLabel(e, max) {
    var t = max ? short(e.item.title, max) : e.item.title;
    return (e.item.kind === 'book' ? '“' + t + '”' : t) + (multi(e.item) ? ' (copy ' + e.loan.copy + ')' : '');
  }
  /* One line of an overdue slip: "“Hatchet” (copy 2) was due Tue, Mar 2, 2027 (5 days late)" */
  function slipLine(e, today) {
    var late = validDate(today) ? Math.max(0, diffDays(e.loan.due, today)) : 0;
    return itemLabel(e, SLIP_TITLE) + ' was due ' + dateText(e.loan.due) + (late ? ' (' + lateText(late) + ')' : '');
  }
  var SLIP = { title: 'Classroom library reminder', ask: 'Please bring these back as soon as you can.', more: function (n) { return 'and ' + n + ' more' ; } };
  var SLIP_LINES = 5, SLIP_TITLE = 70;
  /* An overdue slip for one student: { name, lines: [...], more } (lines capped so a slip never runs off its card) */
  function overdueSlip(group, today) {
    var lines = group.loans.map(function (e) { return slipLine(e, today); });
    return { name: group.borrower.name, roster: group.borrower.roster, lines: lines.slice(0, SLIP_LINES), more: Math.max(0, lines.length - SLIP_LINES) };
  }

  /* ---- a student renamed in the roster hub is followed ---- */
  /* lookup(rid) -> { name, roster } | null. Every loan whose borrower has a rid the roster still knows takes its current name
     (and class). A borrower the roster no longer knows keeps what was stored. { doc, changed: <count> } */
  function followNames(doc, lookup) {
    var d = clone(doc), changed = 0;
    d.loans.forEach(function (l) {
      if (!l.borrower.rid) return;
      var r = lookup(l.borrower.rid);
      if (!r || !oneLine(r.name, MAX_NAME)) return;
      var name = oneLine(r.name, MAX_NAME), roster = r.roster !== undefined && r.roster !== null ? oneLine(r.roster, MAX_NAME) : l.borrower.roster;
      if (name !== l.borrower.name || roster !== l.borrower.roster) { l.borrower.name = name; l.borrower.roster = roster; changed++; }
    });
    return { doc: d, changed: changed };
  }

  /* ---- codes and labels ---- */

  /* The copy a scanned or typed code names: { item, copy } or null. A stored code (an imported sticker's) wins; otherwise "CL-i3-2". */
  function findCopy(doc, text) {
    var t = oneLine(text, MAX_CODE).toLowerCase();
    if (!t) return null;
    var hit = null;
    doc.items.forEach(function (i) { i.copies.forEach(function (c) { if (!hit && c.code.toLowerCase() === t) hit = { item: i, copy: c }; }); });
    if (hit) return hit;
    var p = parseCode(t);
    if (!p) return null;
    var item = itemOf(doc, p.itemId), c = copyOf(item, p.n);
    return item && c ? { item: item, copy: c } : null;
  }
  /* one label per copy still in the library (not lost, not retired), by title then copy: [{ code, title, kind, n, itemId, many }] */
  function labels(doc) {
    var out = [];
    doc.items.forEach(function (i) {
      var live = i.copies.filter(function (c) { return c.status !== 'retired' && c.status !== 'lost'; });
      live.forEach(function (c) { out.push({ code: c.code, title: i.title, kind: i.kind, n: c.n, itemId: i.id, many: i.copies.filter(function (x) { return x.status !== 'retired'; }).length > 1 }); });
    });
    return out.sort(function (a, b) { return normKey(a.title) < normKey(b.title) ? -1 : normKey(a.title) > normKey(b.title) ? 1 : (a.n - b.n); });
  }
  function labelPages(count) { return Math.ceil(Math.max(0, count) / PER_LABEL_PAGE); }

  /* ---- 016's equipment inventory (read once, never written) ---- */
  /* inv is 016's `qr-code-generator-inventory`: { <code>: { label, status, assignedTo, checkedOutAt } }. Each code becomes one copy of an
     equipment item named by its label (codes with the same label are copies of one item), keeping its own code so the printed sticker
     still scans. A code the library already has is skipped. Who holds it now is free text in 016, not a roster student, so it is not
     imported. { doc, added, skipped, items } */
  function importInventory(doc, inv) {
    var d = clone(doc), added = 0, skipped = 0, made = {};
    if (!isObj(inv)) return { doc: d, added: 0, skipped: 0, items: 0 };
    var codes = freshCodes(d);
    Object.keys(inv).slice(0, 500).forEach(function (raw) {
      var code = oneLine(raw, MAX_CODE);
      if (!code) { skipped++; return; }
      if (codes[code.toLowerCase()]) { skipped++; return; }
      var rec = isObj(inv[raw]) ? inv[raw] : {};
      var label = oneLine(rec.label, MAX_TITLE) || ('Equipment ' + code).slice(0, MAX_TITLE);
      var k = normKey(label), item = d.items.filter(function (i) { return i.kind === 'equipment' && normKey(i.title) === k; })[0];
      if (!item) {
        if (d.items.length >= MAX_ITEMS) { skipped++; return; }
        item = { id: nextId(d, 'i'), kind: 'equipment', title: label, author: '', genre: '', copies: [] };
        d.items.push(item);
        made[item.id] = 1;
      }
      if (item.copies.length >= MAX_COPIES) { skipped++; return; }
      var n = item.copies.reduce(function (m, c) { return Math.max(m, c.n); }, 0) + 1;
      item.copies.push({ n: n, code: code, status: 'in', note: '' });
      codes[code.toLowerCase()] = 1;
      added++;
    });
    return { doc: d, added: added, skipped: skipped, items: Object.keys(made).length };
  }

  root.ClCore = {
    VERSION: VERSION, MAX_ITEMS: MAX_ITEMS, MAX_COPIES: MAX_COPIES, MAX_TITLE: MAX_TITLE, MAX_FIELD: MAX_FIELD, MAX_NAME: MAX_NAME, MAX_CODE: MAX_CODE,
    KINDS: KINDS, STATUSES: STATUSES, DEFAULT_SETTINGS: DEFAULT_SETTINGS, PER_LABEL_PAGE: PER_LABEL_PAGE, SLIP: SLIP, SLIP_LINES: SLIP_LINES, SLIP_TITLE: SLIP_TITLE, short: short, NO_CLASS: NO_CLASS,
    normKey: normKey, validDate: validDate, addDays: addDays, diffDays: diffDays, dateText: dateText, lateText: lateText, leftText: leftText,
    codeFor: codeFor, parseCode: parseCode, findCopy: findCopy, labels: labels, labelPages: labelPages,
    emptyDoc: emptyDoc, normalize: normalize, itemOf: itemOf, copyOf: copyOf, openLoan: openLoan, summary: summary,
    addItem: addItem, addCopies: addCopies, editItem: editItem, setCopyStatus: setCopyStatus, removeItem: removeItem, setSettings: setSettings,
    defaultDays: defaultDays, availableCopy: availableCopy,
    checkOut: checkOut, checkIn: checkIn, markLost: markLost, trim: trim,
    outNow: outNow, overdue: overdue, byBorrower: byBorrower, yearEnd: yearEnd, classesOut: classesOut,
    itemLabel: itemLabel, multi: multi, slipLine: slipLine, overdueSlip: overdueSlip, followNames: followNames, importInventory: importInventory
  };
})(typeof window !== 'undefined' ? window : globalThis);
