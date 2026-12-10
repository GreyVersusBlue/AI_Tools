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
 * THE MIGRATION. Before v815 the key held one bare `{ title, steps }`, which
 * Store reads as version 0. migrate() turns that into a one-key library and
 * keeps the old object WHOLE: the entry is the old object with an `id` and a
 * `name` added, so its steps (and their ids, which every leadsTo names) and
 * any field this file does not know are carried byte for byte. It is named
 * after its title, or "My key" when it had none. A version-0 value with no
 * steps was never shown as a saved key (the page fell back to its sample
 * key), so it is refused here too, and Store then leaves it on disk until the
 * first save, as the old page did. Store never writes on a read, so a key is
 * rewritten in the new shape only when the teacher next changes something.
 *
 *   DkbLibrary.VERSION                 2
 *   DkbLibrary.migrate(fromV, data)    Store's migrate hook: a library or null
 *   DkbLibrary.normalize(doc)          a clean library, or null if unusable
 *   DkbLibrary.entryFrom(key, name, id)  a library entry from a { title, steps }
 *   DkbLibrary.uniqueName(list, name)  name, or "name (2)", "name (3)" ...
 *   DkbLibrary.byId(doc, id)           the entry, or null
 *   DkbLibrary.newId()                 a fresh entry id
 *
 * Pure: no DOM, no storage. Loaded by the page with a classic <script> and by
 * the Node suite through vm, so it sets a global and exports nothing else. */
(function (root) {
  'use strict';

  var VERSION = 2;
  var FIRST_NAME = 'My key';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function newId() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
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

  /* Drops entries that are not keys or repeat an id; keeps everything else
     about an entry as it is. `current` falls back to the first entry. */
  function normalize(doc) {
    if (!isObj(doc) || !Array.isArray(doc.list)) return null;
    var seen = {};
    var list = [];
    doc.list.forEach(function (e) {
      if (!isObj(e) || !Array.isArray(e.steps)) return;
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
    return { current: cur, list: list };
  }

  function migrate(fromVersion, data) {
    if (fromVersion >= VERSION) return normalize(data);
    if (fromVersion === 0 && isKey(data)) {
      var first = entryFrom(data, nameFor(data));
      return { current: first.id, list: [first] };
    }
    return null;
  }

  function byId(doc, id) {
    if (!doc || !Array.isArray(doc.list)) return null;
    for (var i = 0; i < doc.list.length; i++) if (doc.list[i].id === id) return doc.list[i];
    return null;
  }

  root.DkbLibrary = {
    VERSION: VERSION, FIRST_NAME: FIRST_NAME,
    migrate: migrate, normalize: normalize, entryFrom: entryFrom,
    uniqueName: uniqueName, byId: byId, newId: newId
  };
})(typeof window !== 'undefined' ? window : globalThis);
