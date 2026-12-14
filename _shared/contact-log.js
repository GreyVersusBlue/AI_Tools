/* _shared/contact-log.js — window.ContactLog (WG05/WG06)

   The one reader and appender for the Parent Contact Log (068), for a tool that
   offers to log what a teacher just did. It is the logic 124 Missing-Work Tracker
   wrote for itself (`mw-core.js` contactEntries and 124's feed), lifted so the next
   tool does not write a third copy. 124 is not refactored onto it.

   Keys (student data, declared in tool-registry.js under 068):
     pcl_roster_v1   ["Ada Okonkwo", ...]          the names 068 knows
     pcl_entries_v1  [{ id, student, date, method, reason, initials, outcome }]

   A name is logged only when it is already on pcl_roster_v1 (068 files an entry
   under the roster's own spelling and a stray name would never show in its list).
   The entry id is `<prefix>-<date>-<key>`, so pressing the same button twice adds
   once. Pure apart from the storage object passed in (window.localStorage, or a
   stand-in with getItem/setItem in a test). The page logs only on the teacher's
   click: nothing here is called on a timer or an event the teacher did not make. */
(function (root) {
  'use strict';

  var ROSTER_KEY = 'pcl_roster_v1';
  var ENTRIES_KEY = 'pcl_entries_v1';
  var METHODS = ['Phone call', 'Email', 'Note home', 'In person', 'Text message', 'Other'];
  var REASONS = ['Attendance', 'Grades / missing work', 'Behavior', 'Positive news',
    'Academic support', 'Scheduling / logistics', 'Other'];
  var ISO = /^\d{4}-\d{2}-\d{2}$/;

  function str(v, max) { v = v == null ? '' : String(v); return v.length > max ? v.slice(0, max) : v; }
  function normName(s) { return String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(); }
  /* A short stable hash (cyrb53, base 36) for a name the readable part of the key cannot tell apart. */
  function hashName(s) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  /* A name as it goes into an id. Letters and digits of every script are kept (accents
     are not folded: José and Jose are two spellings on a roster, so two keys), one dash
     between runs. A name made only of letters, digits and single spaces keeps the plain
     slug, which for a Latin name without accents is exactly the id earlier versions wrote,
     so an entry already in the log still dedupes. Any other name (a hyphen, an apostrophe,
     a symbol: "Ann-Marie" and "Ann Marie" would share a slug) gets `~<hash of the whole
     normalized name>` after the slug, so two roster spellings never share an id and a key
     is never empty. */
  function normKey(s) {
    var n = normName(s);
    var slug = n.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
    if (slug && /^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$/u.test(n)) return slug;
    return (slug ? slug + '~' : '~') + hashName(n);
  }

  function readList(storage, key) {
    try {
      var r = JSON.parse(storage.getItem(key) || '[]');
      return Array.isArray(r) ? r : [];
    } catch (e) { return []; }
  }
  function readRoster(storage) { return readList(storage, ROSTER_KEY).filter(function (n) { return typeof n === 'string'; }); }
  function readEntries(storage) { return readList(storage, ENTRIES_KEY); }

  /* items = [{ key, name, date, method, reason, outcome, initials }], opts = { prefix }
     -> { add: [entry], notOnRoster: [name], already: n, alreadyNames: [name],
          repeated: [name], noRoster: bool }
     alreadyNames are the students whose id is already in the log, repeated the names
     that came twice in one batch (the second is dropped); both are named so a page can say who. */
  function plan(entries, roster, items, opts) {
    var prefix = (opts && opts.prefix) || 'cl';
    var byNorm = {};
    (roster || []).forEach(function (n) { if (typeof n === 'string' && normName(n)) byNorm[normName(n)] = n; });
    var have = {};
    (entries || []).forEach(function (e) { if (e && e.id) have[e.id] = true; });
    var seen = {};
    var res = { add: [], notOnRoster: [], already: 0, alreadyNames: [], repeated: [], noRoster: !(roster && roster.length) };
    (items || []).forEach(function (it) {
      if (!it || !ISO.test(String(it.date || ''))) return;
      var theirs = byNorm[normName(it.name)];
      if (!theirs) { if (res.notOnRoster.indexOf(it.name) === -1) res.notOnRoster.push(it.name); return; }
      var id = prefix + '-' + it.date + '-' + (it.key || normKey(it.name));
      if (seen[id]) { if (res.repeated.indexOf(theirs) === -1) res.repeated.push(theirs); return; }
      seen[id] = true;
      if (have[id]) { res.already++; res.alreadyNames.push(theirs); return; }
      res.add.push({
        id: id, student: theirs, date: it.date,
        method: METHODS.indexOf(it.method) !== -1 ? it.method : 'Other',
        reason: REASONS.indexOf(it.reason) !== -1 ? it.reason : 'Other',
        initials: str(it.initials, 6), outcome: str(it.outcome, 400)
      });
    });
    return res;
  }

  /* Re-read just before writing, so an entry another tab added since the page
     loaded is kept, and skip any id that arrived meanwhile. -> { ok, added, error } */
  function append(storage, add) {
    var now = readEntries(storage);
    var have = {};
    now.forEach(function (e) { if (e && e.id) have[e.id] = true; });
    var fresh = (add || []).filter(function (e) { return e && !have[e.id]; });
    if (!fresh.length) return { ok: true, added: 0 };
    try { storage.setItem(ENTRIES_KEY, JSON.stringify(now.concat(fresh))); }
    catch (e) { return { ok: false, added: 0, error: 'The browser would not save to the Parent Contact Log (storage may be full). Nothing was logged.' }; }
    return { ok: true, added: fresh.length };
  }

  var api = {
    ROSTER_KEY: ROSTER_KEY, ENTRIES_KEY: ENTRIES_KEY, METHODS: METHODS, REASONS: REASONS,
    normName: normName, normKey: normKey, readRoster: readRoster, readEntries: readEntries,
    plan: plan, append: append
  };
  root.ContactLog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
