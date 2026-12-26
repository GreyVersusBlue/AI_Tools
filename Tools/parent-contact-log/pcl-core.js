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

  /* A rename moves the record. If the new name already has one, both stay as they are: neither is thrown away. */
  function moveGuardian(doc, from, to) {
    var d = cleanGuardians(doc);
    if (from === to || !Object.prototype.hasOwnProperty.call(d.byName, from)) return d;
    if (Object.prototype.hasOwnProperty.call(d.byName, to)) return d;
    d.byName[to] = d.byName[from];
    delete d.byName[from];
    return d;
  }

  function guardianOf(doc, name) {
    var by = doc && doc.byName;
    return by && Object.prototype.hasOwnProperty.call(by, name) ? by[name] : { guardian: '', prefer: '' };
  }

  /* ---- following a rename without taking another child's contacts (AI-499) ----
     068 keeps a student as a NAME, so an entry may follow a rename only when the old name AND the new one can mean
     nobody but the renamed child. Everyone the machine knows, as [{ id, name, preferred }] (id '' when there is none):
     each class of np_rosters, each record and orphan of crh_students_v1, 006's withdrawn students and its archive.
     `stores` = { <key>: the parsed value or null }. */
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function everyone(stores) {
    var out = [];
    function add(id, name, preferred) {
      if (typeof name === 'string' && name.trim()) out.push({ id: typeof id === 'string' ? id : '', name: name, preferred: typeof preferred === 'string' ? preferred : '' });
    }
    /* a class: its records, then the names on it that have no record */
    function group(names, recs) {
      var has = {};
      recs.forEach(function (r) { if (isObj(r) && typeof r.name === 'string') { add(r.id, r.name, r.preferred); has['=' + keyOf(r.name)] = true; } });
      names.forEach(function (n) { if (typeof n === 'string' && !has['=' + keyOf(n)]) add('', n, ''); });
    }
    var np = stores.np_rosters, cr = stores.crh_students_v1, gone = stores.crh_archived_students, old = stores.crh_archive_v1;
    np = isObj(np) ? np : {}; cr = isObj(cr) && isObj(cr.rosters) ? cr.rosters : {};
    Object.keys(np).forEach(function (r) { group(arr(np[r]), isObj(cr[r]) ? arr(cr[r].students) : []); });
    Object.keys(cr).forEach(function (r) {
      if (!isObj(cr[r])) return;
      if (!Object.prototype.hasOwnProperty.call(np, r)) group([], arr(cr[r].students));
      group([], arr(cr[r].orphans));
    });
    if (isObj(gone)) Object.keys(gone).forEach(function (r) { group(arr(gone[r]), []); });
    function snap(x) {
      if (!isObj(x)) return;
      group(arr(x.names).concat(arr(x.archivedStudents)), arr(x.students));
      arr(x.rosters).forEach(snap);
    }
    if (isObj(old)) { arr(old.rosters).forEach(snap); arr(old.years).forEach(snap); }
    return out;
  }

  /* What a changed id map means for the log. before / after = pcl_idnames_v1's ids, { id: name }, before and after
     Roster.trackRenames; doc = { list: 068's saved names, entries, guardians, bare }; people = everyone().
     -> { moves: [{ from, to }]                               the name was this child's alone: roster slot, entries and note follow
          left:  [{ from, to, contacts, guardian }]           somebody else may have the name: nothing moves, the page says so
          ids }                                               the map to store
     A name left behind stays contested for good, or the next rename of its other owner would sweep up contacts that
     may not be theirs. That is kept as one more line of the map, 'was:<id>' (a counter after it for a second one),
     which every reader and every older build takes for what it is: one more student who has had this name. It goes
     when nothing is kept under the name any more. */
  function followRenames(before, after, people, doc) {
    var ids = {}, moves = [], left = [];
    var bare = isObj(doc.bare) ? doc.bare : {}, entries = arr(doc.entries), byName = doc.guardians && doc.guardians.byName || {};
    function count(name) { return entries.filter(function (e) { return e && e.student === name; }).length; }
    function note(name) { return Object.prototype.hasOwnProperty.call(byName, name); }
    Object.keys(after).forEach(function (id) {
      if (id.slice(0, 4) === 'was:' && !count(after[id]) && !note(after[id])) return;
      ids[id] = after[id];
    });
    function shared(id, name) {
      var k = keyOf(name);
      function other(i, n) { return i !== id && typeof n === 'string' && keyOf(n) === k; }
      return people.some(function (p) { return other(p.id, p.name) || (p.preferred && other(p.id, p.preferred)); }) ||
        Object.keys(bare).some(function (c) { return arr(bare[c]).some(function (n) { return other('', n); }); }) ||
        [before, ids].some(function (m) { return Object.keys(m).some(function (i) { return other(i, m[i]); }); });
    }
    function onList(name) { var k = keyOf(name); return arr(doc.list).filter(function (n) { return keyOf(n) === k; }).length; }
    Object.keys(before).forEach(function (id) {
      var from = before[id], to = after[id];
      if (typeof from !== 'string' || typeof to !== 'string' || keyOf(from) === keyOf(to)) return;
      var here = onList(from), there = onList(to), k = keyOf(to);
      var clash = shared(id, from) || shared(id, to) || here > 1 || there > 1 || (here && there) ||
        (!there && entries.some(function (e) { return e && typeof e.student === 'string' && keyOf(e.student) === k; }));
      if (!clash) { moves.push({ from: from, to: to }); return; }
      var n = count(from), g = note(from);
      if (!n && !g) return;
      left.push({ from: from, to: to, contacts: n, guardian: g });
      var tag = 'was:' + id, i = 2;
      while (ids[tag] !== undefined && ids[tag] !== from) tag = 'was:' + id + ':' + i++;
      ids[tag] = from;
    });
    return { moves: moves, left: left, ids: ids };
  }
  /* The names a loaded class gave without an id (made in the Name Picker, never opened in Class Roster Hub), by class:
     such a child leaves no other trace here once the class changes, and may have contacts. `students` is
     Roster.getStudents(cls); a name that has an id by now is taken off. -> a new { <class>: [name] } */
  function bareNames(bare, cls, students) {
    var out = {}, have = {}, list = [];
    Object.keys(isObj(bare) ? bare : {}).forEach(function (c) { out[c] = arr(bare[c]).filter(function (n) { return typeof n === 'string'; }); });
    students.forEach(function (s) { if (s.id) have['=' + keyOf(s.name)] = true; });
    (out[cls] || []).concat(students.filter(function (s) { return !s.id; }).map(function (s) { return s.name; })).forEach(function (n) {
      var k = '=' + keyOf(n);
      if (!have[k]) { have[k] = true; list.push(n); }
    });
    if (list.length) out[cls] = list; else delete out[cls];
    return out;
  }
  /* The words for what stayed: { head, lines, how }, or null. */
  function leftWords(left) {
    if (!left.length) return null;
    var n = left.reduce(function (s, x) { return s + x.contacts; }, 0), notes = left.filter(function (x) { return x.guardian; }).length;
    var what = [n ? n + (n === 1 ? ' contact' : ' contacts') : '', notes ? notes + (notes === 1 ? ' guardian note' : ' guardian notes') : ''].filter(Boolean).join(' and ');
    return {
      head: what + (n + notes === 1 ? ' was' : ' were') + ' left under the old name, because another student may have the same name and this log keeps names only.',
      lines: left.map(function (x) {
        return x.from + ' (now ' + x.to + '): ' + [x.contacts ? x.contacts + (x.contacts === 1 ? ' contact' : ' contacts') : '', x.guardian ? 'the guardian note' : ''].filter(Boolean).join(' and ');
      }),
      how: (n ? 'To change a contact by hand: save the roster, press Edit beside it in Contact history, pick the student and press Save changes.' : '') +
        (notes ? (n ? ' ' : '') + 'Type a guardian note again under the new name.' : '')
    };
  }

  root.ContactCore = {
    METHODS: METHODS, GUARDIAN_MAX: GUARDIAN_MAX,
    isIso: isIso, cleanEntry: cleanEntry, dueFollowUps: dueFollowUps, followState: followState,
    onRoster: onRoster, cleanGuardians: cleanGuardians, setGuardian: setGuardian,
    moveGuardian: moveGuardian, guardianOf: guardianOf,
    everyone: everyone, followRenames: followRenames, bareNames: bareNames, leftWords: leftWords
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ContactCore;
})(typeof window !== 'undefined' ? window : globalThis);
