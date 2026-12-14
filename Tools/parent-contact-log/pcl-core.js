/* Tools/parent-contact-log/pcl-core.js: window.ContactCore (WG09)

   The pure half of 068 Parent Contact Log's follow-ups, guardian notes and class
   filter. No storage, no DOM: the page reads and writes, this decides.

   An entry is { id, student, date, method, reason, initials, outcome } and, since
   WG09, may also carry followUp ('YYYY-MM-DD') and followDone (true). An entry
   without them (an old one, or one 124 or 085 appended) is exactly as before.

   Guardian notes are pcl_guardians_v1 = { v: 1, byName: { <roster name>: { guardian, prefer } } }.
   `guardian` is at most 80 characters and `prefer` is one of the six methods or ''.
   Nothing else is kept: no phone number, no email, no address. */
(function (root) {
  'use strict';

  var METHODS = ['Phone call', 'Email', 'Note home', 'In person', 'Text message', 'Other'];
  var GUARDIAN_MAX = 80;
  var ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

  /* A real calendar date, not just the right shape: 2026-02-30 is not one. */
  function isIso(s) {
    if (typeof s !== 'string') return false;
    var m = ISO.exec(s);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  /* A copy of the entry with follow-up fields kept only when valid. Every other
     field, including ones this file has never heard of, is left alone and in its
     original order, so an old entry round-trips byte for byte. */
  function cleanEntry(e) {
    var out = {};
    if (!e || typeof e !== 'object' || Array.isArray(e)) return out;
    Object.keys(e).forEach(function (k) {
      if (k === 'followUp' || k === 'followDone') return;
      out[k] = e[k];
    });
    if (isIso(e.followUp)) {
      out.followUp = e.followUp;
      if (e.followDone === true) out.followDone = true;
    }
    return out;
  }

  /* Follow-ups on or before `today` that are not done, oldest follow-up date first
     (ties keep the log's own order). */
  function dueFollowUps(entries, today) {
    var due = [];
    (Array.isArray(entries) ? entries : []).forEach(function (e, i) {
      if (!e || !isIso(e.followUp) || e.followDone === true) return;
      if (e.followUp <= today) due.push({ e: e, i: i });
    });
    due.sort(function (a, b) { return a.e.followUp < b.e.followUp ? -1 : a.e.followUp > b.e.followUp ? 1 : a.i - b.i; });
    return due.map(function (x) { return x.e; });
  }

  /* 'done' | 'overdue' | 'today' | 'later' | '' for the history column. */
  function followState(e, today) {
    if (!e || !isIso(e.followUp)) return '';
    if (e.followDone === true) return 'done';
    if (e.followUp < today) return 'overdue';
    if (e.followUp === today) return 'today';
    return 'later';
  }

  function keyOf(name) {
    var CL = root.ContactLog;
    if (CL && typeof CL.normKey === 'function') return CL.normKey(name);
    return String(name == null ? '' : name).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  /* Entries whose student is one of `names`, matched case- and spacing-insensitively. */
  function onRoster(entries, names) {
    var on = {};
    (Array.isArray(names) ? names : []).forEach(function (n) { if (typeof n === 'string') on[keyOf(n)] = true; });
    return (Array.isArray(entries) ? entries : []).filter(function (e) {
      return e && typeof e.student === 'string' && on[keyOf(e.student)] === true;
    });
  }

  function cleanGuardians(doc) {
    var out = { v: 1, byName: {} };
    var by = doc && typeof doc === 'object' && doc.byName && typeof doc.byName === 'object' && !Array.isArray(doc.byName) ? doc.byName : {};
    Object.keys(by).forEach(function (name) {
      if (name === '__proto__' || !name) return;
      var r = by[name];
      if (!r || typeof r !== 'object') return;
      var g = typeof r.guardian === 'string' ? r.guardian.replace(/\s+/g, ' ').trim().slice(0, GUARDIAN_MAX).trim() : '';
      var p = typeof r.prefer === 'string' && METHODS.indexOf(r.prefer) !== -1 ? r.prefer : '';
      if (!g && !p) return;
      out.byName[name] = { guardian: g, prefer: p };
    });
    return out;
  }

  /* Set one student's record; an empty one removes it. Returns a cleaned copy. */
  function setGuardian(doc, name, rec) {
    var d = cleanGuardians(doc);
    d.byName[name] = { guardian: rec && rec.guardian, prefer: rec && rec.prefer };
    return cleanGuardians(d);
  }

  /* A rename moves the record. If the new name already has one it keeps its own. */
  function moveGuardian(doc, from, to) {
    var d = cleanGuardians(doc);
    if (from === to || !Object.prototype.hasOwnProperty.call(d.byName, from)) return d;
    if (!Object.prototype.hasOwnProperty.call(d.byName, to)) d.byName[to] = d.byName[from];
    delete d.byName[from];
    return d;
  }

  function guardianOf(doc, name) {
    var by = doc && doc.byName;
    return by && Object.prototype.hasOwnProperty.call(by, name) ? by[name] : { guardian: '', prefer: '' };
  }

  root.ContactCore = {
    METHODS: METHODS, GUARDIAN_MAX: GUARDIAN_MAX,
    isIso: isIso, cleanEntry: cleanEntry, dueFollowUps: dueFollowUps, followState: followState,
    onRoster: onRoster, cleanGuardians: cleanGuardians, setGuardian: setGuardian,
    moveGuardian: moveGuardian, guardianOf: guardianOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ContactCore;
})(typeof window !== 'undefined' ? window : globalThis);
