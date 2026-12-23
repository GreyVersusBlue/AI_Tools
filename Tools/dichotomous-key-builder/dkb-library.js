/* dkb-library.js — 057 Dichotomous Key Builder's saved keys, by name
 * (improvement list S21, part 2).
 *
 * One `_shared/store.js` document at the key 057 has always used, dkb_key_v1:
 *
 *   envelope { v: 2, data: { current: <id>, list: [ { id, name, title, steps } ] } }
 *
 * `name` is what the "Saved keys" menu shows; `title` is what the printed key
 * says, as before. Store's envelope carries the version (its rule 5), so the
 * document itself has none.
 *
 * THE MIGRATION. Before v816 the key held one bare `{ title, steps }`, which
 * Store reads as version 0. migrate() turns that into a one-key library and
 * keeps the old object WHOLE: the entry is the old object with an `id` and a
 * `name` added, so its steps (and their ids, which every leadsTo names) and
 * any field this file does not know are carried byte for byte. It is named
 * after its title, or "My key" when it had none. A version-0 value with no
 * steps was never shown as a saved key (the page fell back to its sample
 * key), so it is refused here too, and Store then leaves it on disk until the
 * first save, as the old page did. Store never writes on a read, so a key is
 * rewritten in the new shape only when the teacher next changes something.
 * The migrated entry's id is made from the old value itself ('k0' and a hash
 * of its JSON, AI-282), so two tabs that read the same old key give it the
 * same id and their first saves are one key, not two.
 *
 * THE MERGE (AI-282). Two tabs of 057 share this one document, so a tab never
 * writes the library it holds in memory: it reads the document again and
 * merge()s into it only the entries it changed and the ids it deleted. Every
 * other entry is whatever is on disk now, so a stale tab cannot delete or
 * overwrite a key it did not touch; for the key it did change, the last
 * writer wins, for that key alone.
 *
 *   DkbLibrary.VERSION                 2
 *   DkbLibrary.migrate(fromV, data)    Store's migrate hook: a library or null
 *   DkbLibrary.normalize(doc)          a clean library, or null if unusable
 *   DkbLibrary.entryFrom(key, name, id)  a library entry from a { title, steps }
 *   DkbLibrary.uniqueName(list, name)  name, or "name (2)", "name (3)" ...
 *   DkbLibrary.byId(doc, id)           the entry, or null
 *   DkbLibrary.newId()                 a fresh entry id
 *   DkbLibrary.merge(disk, mine, changed, deleted)  the document to write
 *   DkbLibrary.toDisk(doc)             what Store writes: the library, the parked entries and the rescued text
 *   DkbLibrary.same(a, b)              true when two entries are identical
 *
 * Pure: no DOM, no storage. Loaded by the page with a classic <script> and by
 * the Node suite through vm, so it sets a global and exports nothing else. */
(function (root) {
  'use strict';

  var VERSION = 2;
  var FIRST_NAME = 'My key';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function newId() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  /* FNV-1a over the old value's JSON: the same old key gives the same id in
     every tab that migrates it. */
  function legacyId(data) {
    var s = JSON.stringify(data), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'k0' + h.toString(36);
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  /* Same rule as the old page's load(): a saved key is an object with at
     least one step. */
  function isKey(v) { return isObj(v) && Array.isArray(v.steps) && v.steps.length > 0; }

  function nameFor(key) {
    var t = isObj(key) && typeof key.title === 'string' ? key.title.trim() : '';
    return t || FIRST_NAME;
  }

  /* The old object with id and name added, nothing taken away. */
  function entryFrom(key, name, id) {
    var e = clone(key);
    e.id = id || newId();
    e.name = (typeof name === 'string' && name.trim()) ? name.trim() : nameFor(key);
    if (typeof e.title !== 'string') e.title = '';
    return e;
  }

  function uniqueName(list, name) {
    var base = (typeof name === 'string' && name.trim()) ? name.trim() : FIRST_NAME;
    var taken = {};
    (list || []).forEach(function (e) { if (e && typeof e.name === 'string') taken[e.name.toLowerCase()] = true; });
    if (!taken[base.toLowerCase()]) return base;
    for (var n = 2; ; n++) {
      var candidate = base + ' (' + n + ')';
      if (!taken[candidate.toLowerCase()]) return candidate;
    }
  }

  /* Takes the entries that are not keys out of the list the page shows (they are not shown and not changed) and
     fixes an id that repeats; keeps everything else about an entry as it is. `current` falls back to the first
     entry. What the page cannot open is kept, not dropped (AI-467): `parked` holds the entries that are not keys,
     as they were, and `rescued` is the text of a record that could not be read at all; toDisk() puts them back
     into what is written, so a library that reads fine is written exactly as before. */
  function normalize(doc) {
    if (!isObj(doc) || !Array.isArray(doc.list)) return null;
    var seen = {};
    var list = [];
    var parked = Array.isArray(doc.parked) ? doc.parked.slice() : [];
    doc.list.forEach(function (e) {
      if (!isObj(e) || !Array.isArray(e.steps)) { parked.push(e); return; }
      var id = typeof e.id === 'string' && e.id ? e.id : '';
      if (!id || seen[id]) id = newId();
      seen[id] = true;
      var out = clone(e);
      out.id = id;
      out.name = typeof e.name === 'string' && e.name.trim() ? e.name : nameFor(e);
      if (typeof out.title !== 'string') out.title = '';
      list.push(out);
    });
    var cur = typeof doc.current === 'string' && seen[doc.current] ? doc.current : (list.length ? list[0].id : null);
    var out = { current: cur, list: list };
    if (parked.length) out.parked = parked;
    if (typeof doc.rescued === 'string') out.rescued = doc.rescued;
    return out;
  }

  /* What goes on disk: the library the page shows, with the parked entries after its keys and the rescued text
     beside them. With neither, it is `{ current, list }` as it always was. */
  function toDisk(doc) {
    var out = { current: doc.current, list: doc.list };
    if (Array.isArray(doc.parked) && doc.parked.length) out.list = doc.list.concat(doc.parked);
    if (typeof doc.rescued === 'string') out.rescued = doc.rescued;
    return out;
  }

  function migrate(fromVersion, data) {
    if (fromVersion >= VERSION) return normalize(data);
    if (fromVersion === 0 && isKey(data)) {
      var first = entryFrom(data, nameFor(data), legacyId(data));
      return { current: first.id, list: [first] };
    }
    return null;
  }

  function byId(doc, id) {
    if (!doc || !Array.isArray(doc.list)) return null;
    for (var i = 0; i < doc.list.length; i++) if (doc.list[i].id === id) return doc.list[i];
    return null;
  }

  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /* The document a tab writes: `disk` as it is now, with this tab's entries
     for the ids in `changed` put in (in place when disk has the id, at the
     end when it does not) and the ids in `deleted` taken out. Nothing else of
     `mine` is used, so an entry this tab did not change is disk's. `current`
     is this tab's when that key is in the result, else disk's, else the
     first. Pure: neither argument is changed. */
  function merge(disk, mine, changed, deleted) {
    var base = normalize(disk) || { current: null, list: [] };
    var want = {}, gone = {};
    (changed || []).forEach(function (id) { want[id] = true; });
    (deleted || []).forEach(function (id) { gone[id] = true; });
    var ours = {};
    ((mine && mine.list) || []).forEach(function (e) { if (e && want[e.id] && !gone[e.id]) ours[e.id] = e; });
    var list = [], placed = {};
    base.list.forEach(function (e) {
      if (gone[e.id]) return;
      if (ours[e.id]) { list.push(ours[e.id]); placed[e.id] = true; }
      else list.push(e);
    });
    ((mine && mine.list) || []).forEach(function (e) {
      if (ours[e.id] && !placed[e.id]) { list.push(e); placed[e.id] = true; }
    });
    var has = function (id) { return typeof id === 'string' && list.some(function (e) { return e.id === id; }); };
    var cur = mine && has(mine.current) ? mine.current : (has(base.current) ? base.current : (list.length ? list[0].id : null));
    var out = { current: cur, list: list };
    if (base.parked) out.parked = base.parked;       // what is on disk now and cannot be opened stays as it is
    if (typeof base.rescued === 'string') out.rescued = base.rescued;
    return out;
  }

  root.DkbLibrary = {
    VERSION: VERSION, FIRST_NAME: FIRST_NAME,
    migrate: migrate, normalize: normalize, entryFrom: entryFrom,
    uniqueName: uniqueName, byId: byId, newId: newId,
    merge: merge, same: same, legacyId: legacyId, toDisk: toDisk
  };
})(typeof window !== 'undefined' ? window : globalThis);
