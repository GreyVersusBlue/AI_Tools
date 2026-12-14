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
  function normName(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  /* a name as it goes into an id: lowercase letters and digits, one dash between runs */
  function normKey(s) { return normName(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

  function readList(storage, key) {
    try {
      var r = JSON.parse(storage.getItem(key) || '[]');
      return Array.isArray(r) ? r : [];
    } catch (e) { return []; }
  }
  function readRoster(storage) { return readList(storage, ROSTER_KEY).filter(function (n) { return typeof n === 'string'; }); }
  function readEntries(storage) { return readList(storage, ENTRIES_KEY); }

  /* items = [{ key, name, date, method, reason, outcome, initials }], opts = { prefix }
     -> { add: [entry], notOnRoster: [name], already: n, noRoster: bool } */
  function plan(entries, roster, items, opts) {
    var prefix = (opts && opts.prefix) || 'cl';
    var byNorm = {};
    (roster || []).forEach(function (n) { if (typeof n === 'string' && normName(n)) byNorm[normName(n)] = n; });
    var have = {};
    (entries || []).forEach(function (e) { if (e && e.id) have[e.id] = true; });
    var seen = {};
    var res = { add: [], notOnRoster: [], already: 0, noRoster: !(roster && roster.length) };
    (items || []).forEach(function (it) {
      if (!it || !ISO.test(String(it.date || ''))) return;
      var theirs = byNorm[normName(it.name)];
      if (!theirs) { if (res.notOnRoster.indexOf(it.name) === -1) res.notOnRoster.push(it.name); return; }
      var id = prefix + '-' + it.date + '-' + (it.key || normKey(it.name));
      if (seen[id]) return;
      seen[id] = true;
      if (have[id]) { res.already++; return; }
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
