/* book-titles.js — one list of book titles shared by the reading tools
   (improvement list E08, step 3).

   A title a teacher types in 027 Novel Study Circles, 033 SSR Log Tracker or
   049 Book Tasting Menu is offered as a suggestion in the other two, and 033
   and 049 fill the genre (049 the author too) in from a title already known.
   Before this each page kept its own titles and a teacher typed "Hatchet"
   three times.

   WHAT IS STORED. One key, `gvb-book-titles`, through _shared/store.js (a
   Store envelope, version 1), holding an array of records

       { title, author, genre }

   and nothing else: TITLES ONLY. No student name, no count, no date, no
   which-class. A page hands add() a book, never a log entry, and add() keeps
   only those three fields, so a caller that passes more cannot leak it.
   The owner row in _shared/tool-registry.js is 027's; 033 and 049 declare it
   in `writes`. It is not student data, and the year-end rollover keeps it.

   THE RULES.
     - Dedupe on the title trimmed, with its inner spaces collapsed, and
       case-folded: "the giver " and "The Giver" are one book. The first
       spelling stored is the one kept.
     - add() never deletes and never overwrites. Adding a title already listed
       only fills an author or genre that record does not have yet. There is
       no remove(): a teacher who wants a title gone clears the key in 009.
     - A stored value that is not an array (corrupt, or written by something
       else) reads as an empty list, and is LEFT ON DISK until the next add()
       replaces it — Store's rule 4. An element of the array that is not a
       record with a title is skipped by list() and kept as it was by add(),
       so nothing this module cannot read is destroyed by it.
     - Each field is trimmed and capped (title 200 characters, author and
       genre 120), so a pasted paragraph cannot grow the key without limit.

   API (window.BookTitles; a plain global script, as store.js is, so classic
   and module pages can both load it; load store.js first):
     list()               copies of every record, sorted by title
     find(title)          the record whose title matches, or null
     add(rec)             adds { title, author?, genre? }; returns the stored
                          record, or null when there is no title
     addAll(recs)         the same for several, in one write
     fill(datalist, own)  fills a <datalist> with the page's own titles (an
                          array of strings, optional) and every listed one,
                          deduped the same way, sorted; built with DOM nodes,
                          never markup
     onChange(fn)         calls fn() when the list changes, in this tab or
                          another; returns an unsubscribe function
     fold(title)          the dedupe key, exposed for callers and tests

   Text from the list is a teacher's own typing, but it reaches three pages,
   one of which takes link input (049): every page puts it only into `value`
   and `textContent`, and fill() uses createElement. */
(function (global) {
  'use strict';

  var KEY = 'gvb-book-titles';
  var MAX_TITLE = 200;
  var MAX_FIELD = 120;

  function store() { return global.Store || null; }

  function squash(s, max) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function fold(title) {
    return squash(title, MAX_TITLE).toLowerCase();
  }

  /** A clean { title, author, genre } from anything, or null without a title. */
  function clean(rec) {
    if (!rec || typeof rec !== 'object') return null;
    var title = squash(rec.title, MAX_TITLE);
    if (!title) return null;
    return { title: title, author: squash(rec.author, MAX_FIELD), genre: squash(rec.genre, MAX_FIELD) };
  }

  /** The array as stored (elements untouched), or [] for anything else. */
  function readRaw() {
    if (!store()) return [];
    var data = global.Store.get(KEY, { default: null });
    return Array.isArray(data) ? data : [];
  }

  function list() {
    var seen = {}, out = [];
    readRaw().forEach(function (item) {
      var rec = clean(item);
      if (!rec) return;
      var k = fold(rec.title);
      if (seen[k]) return;
      seen[k] = true;
      out.push(rec);
    });
    out.sort(function (a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }); });
    return out;
  }

  function find(title) {
    var k = fold(title);
    if (!k) return null;
    var all = list();
    for (var i = 0; i < all.length; i++) if (fold(all[i].title) === k) return all[i];
    return null;
  }

  /** Merges recs into the stored array; writes once, only if something changed.
      Returns the stored record for each input (null where it had no title). */
  function merge(recs) {
    var raw = readRaw().slice();
    var index = {};
    raw.forEach(function (item, i) {
      var rec = clean(item);
      if (rec && !Object.prototype.hasOwnProperty.call(index, fold(rec.title))) index[fold(rec.title)] = i;
    });
    var changed = false;
    var results = recs.map(function (input) {
      var rec = clean(input);
      if (!rec) return null;
      var k = fold(rec.title);
      if (Object.prototype.hasOwnProperty.call(index, k)) {
        var at = index[k];
        var have = clean(raw[at]);
        var next = { title: have.title, author: have.author || rec.author, genre: have.genre || rec.genre };
        if (next.author !== have.author || next.genre !== have.genre) {
          raw[at] = next;
          changed = true;
        }
        return next;
      }
      index[k] = raw.length;
      raw.push(rec);
      changed = true;
      return rec;
    });
    // Spelled out as Store.set(KEY, ...) so check:registry's scan sees the write.
    if (changed && store()) global.Store.set(KEY, raw);
    return results;
  }

  function add(rec) { return merge([rec])[0]; }

  function addAll(recs) { return merge(Array.isArray(recs) ? recs : []); }

  function fill(datalist, own) {
    if (!datalist) return;
    var seen = {}, titles = [];
    (Array.isArray(own) ? own : []).concat(list().map(function (r) { return r.title; })).forEach(function (t) {
      var title = squash(t, MAX_TITLE);
      var k = title.toLowerCase();
      if (!title || seen[k]) return;
      seen[k] = true;
      titles.push(title);
    });
    titles.sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: 'base' }); });
    var doc = datalist.ownerDocument || global.document;
    while (datalist.firstChild) datalist.removeChild(datalist.firstChild);
    titles.forEach(function (t) {
      var opt = doc.createElement('option');
      opt.value = t;
      datalist.appendChild(opt);
    });
  }

  function onChange(fn) {
    var s = store();
    if (!s || typeof s.onChange !== 'function') return function () {};
    return s.onChange(KEY, function () { fn(); });
  }

  global.BookTitles = {
    KEY: KEY,
    list: list,
    find: find,
    add: add,
    addAll: addAll,
    fill: fill,
    onChange: onChange,
    fold: fold
  };
})(typeof window !== 'undefined' ? window : globalThis);
