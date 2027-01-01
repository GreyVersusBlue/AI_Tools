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
     068 keeps a student as a NAME, so an entry may follow a rename only when the teacher says it is the same student, and
     that is offered only when the old name AND the new one can mean nobody but that child. Everyone the machine knows, as [{ id, name, preferred }] (id '' when there is none):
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

  /* What the roster calls each id now: { id: name }. `classes` = [[{ id, name }]], the class loaded last first. A copy
     of a class has the same ids: the loaded class counts, else a name that has not changed. */
  function namesNow(ids, classes) {
    var out = {};
    Object.keys(ids).forEach(function (id) {
      var all = classes.map(function (l) { return arr(l).filter(function (s) { return s && s.id === id; })[0]; });
      var own = all[0], any = all.filter(Boolean);
      var same = any.filter(function (s) { return keyOf(s.name) === keyOf(ids[id]); })[0];
      if (any.length) out[id] = (own || same || any[0]).name;
    });
    return out;
  }
  /* Whose name has changed since the log last had it. NOTHING IS MOVED HERE: the page shows the pairs and the teacher
     says which are the same student (AI-499), since another child's name can be typed over a row, which keeps its id.
     ids = pcl_idnames_v1's { id: name }: the name the records of an id are under; seen = the same with the ids met for
     the first time (Roster.trackRenames); now = namesNow(); doc = { list: 068's saved names, entries, guardians, bare };
     people = everyone().
     -> { pairs: [{ id, key, from, to, contacts, guardian, clash, words }], apart: [the same], ids: the map to store }
        apart  (AI-501) names answered 'different students' that still have something under them, with what the roster calls that
               id now: the way back. Only where the rule for a move holds, the answer itself aside: nobody else has, or had,
               either name. key is the 'was:' line
        key    the line of the map this is about: the id, or 'now:<id>'
        clash  somebody else has, or had, the old or the new name: no move is offered, only the note
        proved (AI-513) the teacher ticked in 006 that it is the same student (doc.proved = LeaveAsk.hub's), 068 had the student under the id from a class
               that it loaded (doc.knew(id)), and nothing else is under the new name: no question, the load button moves them like the same words
        words  the same words (LeaveAsk.sameWords: capitals and spaces aside, 'Ek, Tom' for 'Tom Ek'): no question, the load button moves them, and
               the place on the saved list too
     A name with nothing under it and no place on the saved list just becomes the new one.
     A name that was answered 'different students' (leaveName) stays contested for good, or the next rename of its other
     owner would sweep up contacts that may not be theirs. That is kept as one more line of the map, 'was:<id>' (a counter
     after it for a second one), which every reader and every older build takes for what it is: one more student who has
     had this name. It goes when nothing is kept under the name any more.
     While a pair has no answer the id's line keeps the OLD name, and contacts can be logged under the new one: 'now:<id>'
     remembers that name, so that a second rename asks about them too. */
  function baseId(key) { return key.slice(0, 4) === 'now:' ? key.slice(4).split(':')[0] : key; }
  function addLine(ids, kind, id, name) {
    var tag = kind + id, i = 2;
    while (ids[tag] !== undefined && ids[tag] !== name) tag = kind + id + ':' + i++;
    ids[tag] = name;
  }
  /* a 'now:' line that says what the id's own line says */
  function tidy(ids) {
    Object.keys(ids).forEach(function (k) { if (k.slice(0, 4) === 'now:' && ids[k] === ids[baseId(k)]) delete ids[k]; });
    return ids;
  }
  /* -> knew(id) for renames(): is the student of this id the one that 068 means by the name (AI-513)? Only an id of the class that was loaded last
     (`students`, Roster.getStudents() of it), and only while every name on 068's list is that class's, as it is called now or under one of its ids: another
     class typed by hand over the list leaves the ids as they were, and a namesake in it is another child. */
  function knower(ids, list, students) {
    var has = {}, known = {};
    arr(students).forEach(function (s) { if (s && s.id) { has[s.id] = true; known['=' + keyOf(s.name)] = true; } });
    Object.keys(ids).forEach(function (k) { if (has[baseId(k)]) known['=' + keyOf(ids[k])] = true; });
    var all = arr(list).every(function (n) { return known['=' + keyOf(n)]; });
    return function (id) { return all && has[id] === true; };
  }
  function renames(ids_, seen, now, people, doc) {
    var ids = {}, pairs = [], bare = isObj(doc.bare) ? doc.bare : {}, entries = arr(doc.entries), byName = doc.guardians && doc.guardians.byName || {};
    function count(name) { return entries.filter(function (e) { return e && e.student === name; }).length; }
    function note(name) { return Object.prototype.hasOwnProperty.call(byName, name); }
    [ids_, seen].forEach(function (m) {
      Object.keys(m).forEach(function (id) {
        if (ids[id] !== undefined || typeof m[id] !== 'string' || (id.slice(0, 4) === 'was:' && !count(m[id]) && !note(m[id]))) return;
        ids[id] = m[id];
      });
    });
    Object.keys(ids).forEach(function (key) {
      if (key.slice(0, 4) === 'now:' && (ids[key] === ids[baseId(key)] || (!count(ids[key]) && !note(ids[key]) && !onList(ids[key])))) delete ids[key];
    });
    Object.keys(seen).forEach(function (id) { if (keyOf(ids[id]) !== keyOf(seen[id])) addLine(ids, 'now:', id, seen[id]); });
    function shared(id, name, line) {
      var k = keyOf(name);
      function other(i, n) { return i !== line && baseId(i) !== id && typeof n === 'string' && keyOf(n) === k; }
      return people.some(function (p) { return other(p.id, p.name) || (p.preferred && other(p.id, p.preferred)); }) ||
        Object.keys(bare).some(function (c) { return arr(bare[c]).some(function (n) { return other('', n); }); }) ||
        Object.keys(ids).some(function (i) { return other(i, ids[i]); });
    }
    /* `line`: a line of the map that does not count, being the answer that is asked about again */
    function contested(id, from, to, line) {
      var k = keyOf(to), respelt = keyOf(from) === k, here = onList(from), there = onList(to);
      return shared(id, from, line) || shared(id, to, line) || here > 1 || there > 1 || (here && there && !respelt) ||
        (!there && !respelt && entries.some(function (e) { return e && typeof e.student === 'string' && keyOf(e.student) === k; }));
    }
    function onList(name) { var k = keyOf(name); return arr(doc.list).filter(function (n) { return keyOf(n) === k; }).length; }
    Object.keys(ids).forEach(function (key) {
      var id = baseId(key), from = ids[key], to = now[id];
      if (typeof to !== 'string' || from === to) return;
      var n = count(from), g = note(from), here = onList(from);
      var words = root.LeaveAsk.sameWords(from, to);
      if (!n && !g && !here) { if (key === id) ids[id] = to; else delete ids[key]; return; }
      if (!n && !g && !words) return;
      var clash = contested(id, from, to);
      if (!n && !g && clash) return;
      var proved = !clash && !words && !!doc.proved && !!doc.knew && doc.knew(id) && !note(to) && doc.proved(id, from, to);
      pairs.push(Object.assign({ id: id, key: key, from: from, to: to, contacts: n, guardian: g, clash: !!clash, words: words }, proved ? { proved: true } : {}));
    });
    var apart = [];
    Object.keys(ids).forEach(function (key) {
      if (key.slice(0, 4) !== 'was:') return;
      var id = key.slice(4), from = ids[key], n = count(from), g = note(from);
      if (now[id] === undefined) id = id.replace(/:\d+$/, '');      // 'was:<id>:2', a second name of one id
      var to = now[id];
      if (typeof to !== 'string' || keyOf(from) === keyOf(to) || !(n || g) || pairs.some(function (p) { return p.id === id; })) return;
      if (contested(id, from, to, key)) return;
      apart.push({ id: id, key: key, from: from, to: to, contacts: n, guardian: g, clash: false, words: false, apart: true });
    });
    return { pairs: pairs, apart: apart, ids: tidy(ids) };
  }
  /* The answer 'different students' (or OK on a note), and a guardian note that had to stay behind. -> a new map. After OK the
     line ends in ':x': there the name was somebody else's too, so there is no way back (AI-501), also when that one is gone. */
  function leaveName(ids_, pair) {
    var ids = movedName(ids_, pair);
    addLine(ids, 'was:', pair.id + (pair.clash ? ':x' : ''), pair.from);
    return ids;
  }
  /* The answer 'same student', once everything is under the new name. -> a new map */
  function movedName(ids_, pair) {
    var ids = Object.assign({}, ids_);
    if (pair.key === pair.id) ids[pair.id] = pair.to; else delete ids[pair.key];
    return tidy(ids);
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
  function whatText(p) {
    return [p.contacts ? p.contacts + (p.contacts === 1 ? ' contact' : ' contacts') : '', p.guardian ? 'the guardian note' : ''].filter(Boolean).join(' and ');
  }
  /* AI-501: what another tab did with the student who is chosen in the form: { from, to, ids, contacts, guardian } when all of
     `name`'s contacts (and there were some), or the guardian note, are under one other name now; else null. was, now = { entries, guardians } */
  function movedAway(name, was, now) {
    var ids = arr(was.entries).filter(function (e) { return e && e.student === name; }).map(function (e) { return e.id; }), to = {};
    var left = arr(now.entries).filter(function (e) { if (e && ids.indexOf(e.id) !== -1) to[e.student] = true; return e && e.student === name; }).length;
    var names = Object.keys(to);
    if (ids.length) return !left && names.length === 1 ? { from: name, to: names[0], ids: ids, contacts: ids.length, guardian: false } : null;
    var a = was.guardians.byName, b = now.guardians.byName;
    if (left || !Object.prototype.hasOwnProperty.call(a, name) || Object.prototype.hasOwnProperty.call(b, name)) return null;
    names = Object.keys(b).filter(function (n) { return !Object.prototype.hasOwnProperty.call(a, n) && JSON.stringify(b[n]) === JSON.stringify(a[name]); });
    return names.length === 1 ? { from: name, to: names[0], ids: [], contacts: 0, guardian: true } : null;
  }
  /* The same move as things are now: null when it was undone there or nothing of it is left, and the name of today when it went on */
  function movedNow(m, now) {
    var by = now.guardians.byName, to = {}, names;
    if (!m.contacts) return !Object.prototype.hasOwnProperty.call(by, m.from) && Object.prototype.hasOwnProperty.call(by, m.to) ? m : null;
    arr(now.entries).forEach(function (e) { if (e && m.ids.indexOf(e.id) !== -1) to[e.student] = true; });
    names = Object.keys(to);
    return names.length === 1 && names[0] !== m.from ? Object.assign({}, m, { to: names[0] }) : null;
  }
  /* The one id that is called `name` in the map, or '' */
  function idOf(ids, name) {
    var is = Object.keys(ids).filter(function (id) { return !/^(now|was):/.test(id) && ids[id] === name; });
    return is.length === 1 ? is[0] : '';
  }
  /* A contact was logged under m.from after everything of that name had been moved to m.to: the student m.id has contacts under
     the old name again. That is what a 'now:' line says, so renames() asks about it, with its own rule for namesakes.
     -> a new map, or null when m.id is not called m.to: then it was not the student who was moved (one contact given to
     another child by hand), or that cannot be told */
  function loggedUnder(ids_, m) {
    var ids = Object.assign({}, ids_);
    if (!m.id || ids[m.id] !== m.to) return null;
    addLine(ids, 'now:', m.id, m.from);
    return ids;
  }
  function movedWords(m) {
    return m.from + '\u2019s ' + (m.contacts ? (m.contacts === 1 ? 'contact was' : 'contacts were') : 'guardian note was') + ' moved to ' + m.to + ' in another tab.';
  }
  /* The words for one pair */
  function pairWords(p) {
    var what = whatText(p);
    if (p.proved) return p.from + ' is now ' + p.to + ', as you said in Class Roster Hub. Load the roster here, and ' + what + (p.contacts + (p.guardian ? 1 : 0) === 1 ? ' goes' : ' go') + ' to ' + p.to + '.';
    if (p.apart) return 'You left ' + what + ' under ' + p.from + '. Is ' + p.from + ' the same student as ' + p.to + '?';
    return p.from + ' is now ' + p.to + ' on the roster. ' + what.charAt(0).toUpperCase() + what.slice(1) + (p.contacts + (p.guardian ? 1 : 0) === 1 ? ' is' : ' are') + ' still under ' + p.from + '.' +
      (p.clash ? ' Another student may have one of these names, so nothing is moved.' + (p.contacts ? ' To change a contact, press Edit beside it.' : '') : '');
  }

  root.ContactCore = {
    METHODS: METHODS, GUARDIAN_MAX: GUARDIAN_MAX,
    isIso: isIso, cleanEntry: cleanEntry, dueFollowUps: dueFollowUps, followState: followState,
    onRoster: onRoster, knower: knower, cleanGuardians: cleanGuardians, setGuardian: setGuardian,
    moveGuardian: moveGuardian, guardianOf: guardianOf,
    everyone: everyone, namesNow: namesNow, renames: renames, leaveName: leaveName, movedName: movedName, bareNames: bareNames, pairWords: pairWords, whatText: whatText, movedAway: movedAway, movedNow: movedNow, idOf: idOf, loggedUnder: loggedUnder, movedWords: movedWords
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ContactCore;
})(typeof window !== 'undefined' ? window : globalThis);
