/* mw-core.js — the model behind 124 Missing-Work Tracker (G26, AI-195, 2026-12-06).
 *
 * Pure: no DOM, no storage. The page holds the document in one key, `mwt_v1`, through
 * _shared/store.js (student data: the key carries names and who has not turned work in).
 *
 *   doc = { v: 1, current: '<section name>', sections: { [name]: {
 *     rosterName: '<np_rosters name or "">',
 *     students:    [{ id, name }],
 *     assignments: [{ id, title, due }],           // due: 'YYYY-MM-DD' or ''
 *     cells:       { [assignmentId]: { [studentId]: 'M' | 'L' | 'E' } }   // blank = nothing recorded
 *   } } }
 *
 * M = Missing, L = turned in Late, E = Excused. A blank cell is not "on time": it is "nothing
 * recorded". This is a list, not a gradebook: no points, no grades. */
(function (root) {
  'use strict';

  var LIMITS = { assignments: 60, students: 400, sections: 12, title: 80, name: 80, section: 40 };
  var MARKS = ['', 'M', 'L', 'E'];
  var MARK_WORDS = { M: 'Missing', L: 'Late', E: 'Excused' };

  function str(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function isIso(s) { return /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(new Date(s + 'T00:00:00Z').getTime()) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; }
  function isMark(m) { return m === 'M' || m === 'L' || m === 'E'; }
  function nextMark(m) { return MARKS[(MARKS.indexOf(isMark(m) ? m : '') + 1) % MARKS.length]; }

  function blankSection(rosterName) {
    return { rosterName: str(rosterName, LIMITS.name), students: [], assignments: [], cells: {} };
  }

  function cleanSection(s) {
    var out = blankSection(s && s.rosterName);
    var seen = {};
    ((s && s.students) || []).forEach(function (st) {
      if (out.students.length >= LIMITS.students || !st) return;
      var id = str(st.id, 24), name = str(st.name, LIMITS.name);
      if (!id || !name || seen[id]) return;
      seen[id] = true;
      out.students.push({ id: id, name: name });
    });
    var aseen = {};
    ((s && s.assignments) || []).forEach(function (a) {
      if (out.assignments.length >= LIMITS.assignments || !a) return;
      var id = str(a.id, 24), title = str(a.title, LIMITS.title);
      if (!id || !title || aseen[id]) return;
      aseen[id] = true;
      out.assignments.push({ id: id, title: title, due: isIso(a.due) ? a.due : '' });
    });
    out.assignments.forEach(function (a) {
      var row = s.cells && s.cells[a.id];
      if (!row || typeof row !== 'object') return;
      var kept = {};
      out.students.forEach(function (st) { if (isMark(row[st.id])) kept[st.id] = row[st.id]; });
      if (Object.keys(kept).length) out.cells[a.id] = kept;
    });
    return out;
  }

  function clean(d) {
    var out = { v: 1, current: '', teacher: str(d && d.teacher, 60), sections: {} };
    var names = Object.keys((d && d.sections) || {}).slice(0, LIMITS.sections);
    names.forEach(function (n) {
      var k = str(n, LIMITS.section);
      if (k && !out.sections[k]) out.sections[k] = cleanSection(d.sections[n]);
    });
    var cur = str(d && d.current, LIMITS.section);
    out.current = out.sections[cur] ? cur : (Object.keys(out.sections)[0] || '');
    return out;
  }

  function addSection(doc, name, rosterName) {
    var k = str(name, LIMITS.section);
    if (!k) return null;
    if (!doc.sections[k]) {
      if (Object.keys(doc.sections).length >= LIMITS.sections) return null;
      doc.sections[k] = blankSection(rosterName);
    }
    doc.current = k;
    return k;
  }
  function removeSection(doc, name) {
    delete doc.sections[name];
    if (doc.current === name) doc.current = Object.keys(doc.sections)[0] || '';
  }

  function newId(prefix, taken) {
    var n = taken.length + 1, id;
    do { id = prefix + n++; } while (taken.some(function (x) { return x.id === id; }));
    return id;
  }

  function normName(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  /* An id this file made for a name ('s1', 's2', ...), not one of Class Roster Hub's. */
  function isNameId(id) { return /^s\d{1,6}$/.test(String(id)); }
  /* How many cells one student holds a mark in. */
  function holds(section, sid) {
    return Object.keys(section.cells).filter(function (aId) { return isMark(section.cells[aId][sid]); }).length;
  }

  /* What putting `list` in the place of the section's students would do, WITHOUT doing it (AI-499). `rosterName` is
     '' for names typed in the box. A student with no id (a typed name, a roster made in the Name Picker) is the one
     already here with the same name, the first line the first of them, when the names are the box's or come from the
     roster the section already uses (and then only one with an id of this file's own: a real id is a child of a class that
     has ids). From another roster the same name may be another child, so it is new and asked about.
     -> { next      [{ id, name }] with every id settled
          carry     { oldId: newId }: on the same roster, a name that only had this file's id and now has a real one
          leaving   [{ id, name, marks, same }]: who would leave and holds marks. `same` is the id of the one new
                    student of the very same name, or '': the same child under a new id, or another child
          gone      ids that leave and hold nothing
          renamed   { from, to } when exactly one leaves and exactly one is new, else null
          full      true when keeping the leavers would be more students than a section holds } */
  function studentsPlan(section, rosterName, list) {
    var roster = str(rosterName, LIMITS.name), sameList = !roster || roster === section.rosterName;
    var next = [], used = {}, had = {}, queue = {}, given = {}, carry = {}, oldBy = {}, newBy = {}, arrivals = {}, leaving = [], gone = [];
    (list || []).forEach(function (st) { var id = str(st && st.id, 24); if (id) given[id] = true; });
    section.students.forEach(function (s) {
      had[s.id] = true;
      if (!given[s.id] && (!roster || isNameId(s.id))) { var k = '=' + normName(s.name); (queue[k] = queue[k] || []).push(s.id); }
    });
    (list || []).forEach(function (st) {
      if (next.length >= LIMITS.students) return;
      var name = str(st && st.name != null ? st.name : st, LIMITS.name);
      if (!name) return;
      var id = str(st && st.id, 24), q = queue['=' + normName(name)];
      if (id && used[id]) return;
      if (!id && sameList && q && q.length) id = q.shift();
      if (!id) id = newId('s', next.concat(section.students));
      used[id] = true;
      next.push({ id: id, name: name });
    });
    var out = section.students.filter(function (s) { return !used[s.id]; });
    var fresh = next.filter(function (s) { return !had[s.id]; });
    function by(map, s) { var k = '=' + normName(s.name); map[k] = Object.prototype.hasOwnProperty.call(map, k) ? null : s; }
    /* the roster has just been given its ids: nobody here has one of them yet. Later on, a name without an id is one that was kept. */
    var firstIds = sameList && !section.students.some(function (s) { return given[s.id]; });
    out.forEach(function (s) { by(oldBy, s); });
    fresh.forEach(function (s) { by(newBy, s); arrivals[s.id] = s.name; });
    out.forEach(function (s) {
      var k = '=' + normName(s.name), to = oldBy[k] && newBy[k] ? newBy[k].id : '', n = holds(section, s.id);
      if (to && firstIds && isNameId(s.id)) { carry[s.id] = to; delete arrivals[to]; return; }
      if (n) leaving.push({ id: s.id, name: s.name, marks: n, same: to }); else gone.push(s.id);
    });
    var arr = Object.keys(arrivals);
    return {
      next: next, carry: carry, leaving: leaving, gone: gone,
      renamed: leaving.length === 1 && !gone.length && arr.length === 1 && !leaving[0].same
        ? { from: leaving[0], to: { id: arr[0], name: arrivals[arr[0]] } } : null,
      full: next.length + leaving.length > LIMITS.students
    };
  }

  /* Replace the section's students, keeping every mark for a student who is still there. NO MARK IS DROPPED UNLESS
     `answer` SAYS SO: a student who would leave and holds marks stays, after the others.
       answer.remove   true: they leave with their marks
       answer.move     { oldId: newId }: this one is now that new student; the marks go along
     -> how many of `list` are in the section now, or -1 (nothing changed) when there is no room to keep them. */
  function setStudents(section, rosterName, list, answer) {
    var plan = studentsPlan(section, rosterName, list), asked = answer || {}, moves = {}, taken = {}, stay = {}, kept = [];
    if (plan.full && !asked.remove) return -1;
    var had = {}; section.students.forEach(function (s) { had[s.id] = true; });
    Object.keys(plan.carry).forEach(function (o) { moves[o] = plan.carry[o]; taken[moves[o]] = true; });
    plan.leaving.forEach(function (s) {
      var to = asked.move ? asked.move[s.id] : '';
      if (to && !had[to] && !taken[to] && plan.next.some(function (x) { return x.id === to; })) { moves[s.id] = to; taken[to] = true; }
      else if (!asked.remove) kept.push({ id: s.id, name: s.name });
    });
    section.rosterName = str(rosterName, LIMITS.name);
    section.students = plan.next.concat(kept);
    section.students.forEach(function (s) { stay[s.id] = true; });
    Object.keys(section.cells).forEach(function (aId) {
      var row = section.cells[aId];
      Object.keys(moves).forEach(function (o) { if (row[o]) { row[moves[o]] = row[o]; delete row[o]; } });
      Object.keys(row).forEach(function (sid) { if (!stay[sid]) delete row[sid]; });
      if (!Object.keys(row).length) delete section.cells[aId];
    });
    return plan.next.length;
  }
  /* The ids in a section that are not on its roster now ({ id: true }); {} when there is no roster or it has nobody.
     A name on the roster under another id counts as off it only when that roster student is in the section too. */
  function offRoster(section, list) {
    var ids = {}, names = {}, here = {}, out = {};
    (list || []).forEach(function (s) { if (s.id) ids[s.id] = true; names['=' + normName(s.name)] = true; });
    if (!section || !section.rosterName || !Object.keys(names).length) return out;
    section.students.forEach(function (s) { if (ids[s.id]) here['=' + normName(s.name)] = true; });
    section.students.forEach(function (s) {
      var k = '=' + normName(s.name);
      if (!ids[s.id] && (!names[k] || here[k])) out[s.id] = true;
    });
    return out;
  }
  /* One student off the list with every mark: only ever on the teacher's answer. */
  function removeStudent(section, sid) {
    section.students = section.students.filter(function (s) { return s.id !== sid; });
    Object.keys(section.cells).forEach(function (aId) {
      delete section.cells[aId][sid];
      if (!Object.keys(section.cells[aId]).length) delete section.cells[aId];
    });
  }

  function addAssignment(section, title, due) {
    var t = str(title, LIMITS.title);
    if (!t || section.assignments.length >= LIMITS.assignments) return null;
    var id = newId('a', section.assignments);
    section.assignments.push({ id: id, title: t, due: isIso(due) ? due : '' });
    return id;
  }
  function findAssignment(section, id) {
    for (var i = 0; i < section.assignments.length; i++) if (section.assignments[i].id === id) return section.assignments[i];
    return null;
  }
  function renameAssignment(section, id, title, due) {
    var a = findAssignment(section, id), t = str(title, LIMITS.title);
    if (!a || !t) return false;
    a.title = t;
    if (due !== undefined) a.due = isIso(due) ? due : '';
    return true;
  }
  function removeAssignment(section, id) {
    var n = section.assignments.length;
    section.assignments = section.assignments.filter(function (a) { return a.id !== id; });
    delete section.cells[id];
    return section.assignments.length < n;
  }

  function markAt(section, aId, sid) {
    var row = section.cells[aId];
    return (row && isMark(row[sid])) ? row[sid] : '';
  }
  /* Set one cell to '', 'M', 'L' or 'E'; a blank removes it. Returns false for an unknown
     assignment, student or mark. */
  function setCell(section, aId, sid, mark) {
    if (!findAssignment(section, aId)) return false;
    if (!section.students.some(function (s) { return s.id === sid; })) return false;
    if (mark !== '' && !isMark(mark)) return false;
    if (!mark) {
      if (section.cells[aId]) {
        delete section.cells[aId][sid];
        if (!Object.keys(section.cells[aId]).length) delete section.cells[aId];
      }
      return true;
    }
    (section.cells[aId] = section.cells[aId] || {})[sid] = mark;
    return true;
  }
  function cycleCell(section, aId, sid) {
    var next = nextMark(markAt(section, aId, sid));
    return setCell(section, aId, sid, next) ? next : null;
  }

  function itemsFor(section, sid, mark) {
    return section.assignments.filter(function (a) { return markAt(section, a.id, sid) === mark; });
  }
  function missingFor(section, sid) { return itemsFor(section, sid, 'M'); }

  function byName(a, b) { return a.name.localeCompare(b.name); }
  /* The Missing list: every student with at least `min` (default 1) missing assignments, with the
     assignments themselves. sort 'count' = most first, ties by name; 'name' = A to Z. */
  function classList(section, opts) {
    opts = opts || {};
    var min = opts.min == null ? 1 : opts.min;
    var rows = section.students.map(function (st) {
      var items = missingFor(section, st.id);
      return { id: st.id, name: st.name, missing: items, count: items.length,
        late: itemsFor(section, st.id, 'L').length, excused: itemsFor(section, st.id, 'E').length };
    }).filter(function (r) { return r.count >= min; });
    rows.sort(opts.sort === 'name' ? byName : function (a, b) { return b.count - a.count || byName(a, b); });
    return rows;
  }

  function counts(section) {
    var c = { students: section.students.length, assignments: section.assignments.length, missing: 0, late: 0, excused: 0, studentsWithMissing: 0, byAssignment: {} };
    section.assignments.forEach(function (a) {
      var t = { M: 0, L: 0, E: 0 };
      section.students.forEach(function (s) { var m = markAt(section, a.id, s.id); if (m) t[m]++; });
      c.byAssignment[a.id] = t;
      c.missing += t.M; c.late += t.L; c.excused += t.E;
    });
    c.studentsWithMissing = section.students.filter(function (s) { return missingFor(section, s.id).length; }).length;
    return c;
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortDate(iso) {
    if (!isIso(iso)) return '';
    return MONTHS[+iso.slice(5, 7) - 1] + ' ' + (+iso.slice(8, 10));
  }
  function itemLine(a) { return a.title + (a.due ? ' (due ' + shortDate(a.due) + ')' : ''); }

  /* A plain letter body. The wording follows 085's "Missing / Late Work Notice" and is duplicated
     here on purpose (085 has no input from other tools); keep the two close if one changes. */
  function slipText(name, items, className, dateText, teacher) {
    var list = (items || []).map(function (a) { return '- ' + (typeof a === 'string' ? a : itemLine(a)); }).join('\n');
    return 'Subject: Missing work for ' + name + (className ? ' in ' + className : '') + '\n\n' +
      'Dear Parent/Guardian,\n\n' +
      'I wanted to flag that ' + name + ' currently has missing work' + (className ? ' in ' + className : '') +
      (dateText ? ' as of ' + dateText : '') + ':\n\n' + list + '\n\n' +
      'Missing work can still be turned in. Please check in with ' + name +
      ' about this when you can, and reach out if there\u2019s something going on that\u2019s getting in the way.\n\n' +
      'Thank you,\n' + (teacher || '[Teacher Name]');
  }

  /* The grid as table rows for ExportKit.toCsv, and back. Row 1 is the header (Student, three
     counts, then each assignment's title), row 2 the due dates, then one row per student with
     M, L, E or blank. readGrid() ignores the count columns and reads titles, dues and marks. */
  var FIXED = ['Student', 'Missing', 'Late', 'Excused'];
  function gridRows(section) {
    var head = FIXED.concat(section.assignments.map(function (a) { return a.title; }));
    var due = ['Due', '', '', ''].concat(section.assignments.map(function (a) { return a.due; }));
    var rows = [head, due];
    section.students.forEach(function (st) {
      var m = 0, l = 0, e = 0, marks = section.assignments.map(function (a) {
        var k = markAt(section, a.id, st.id);
        if (k === 'M') m++; else if (k === 'L') l++; else if (k === 'E') e++;
        return k;
      });
      rows.push([st.name, m, l, e].concat(marks));
    });
    return rows;
  }
  function readGrid(rows) {
    var out = { assignments: [], students: [], marks: [] };
    if (!rows || rows.length < 2 || rows[0][0] !== 'Student' || rows[1][0] !== 'Due') return null;
    var cols = [];
    for (var c = FIXED.length; c < rows[0].length && out.assignments.length < LIMITS.assignments; c++) {
      var t = str(rows[0][c], LIMITS.title);
      if (!t) continue;
      cols.push(c);
      out.assignments.push({ title: t, due: isIso(String(rows[1][c] || '')) ? String(rows[1][c]) : '' });
    }
    for (var r = 2; r < rows.length && out.students.length < LIMITS.students; r++) {
      var name = str(rows[r][0], LIMITS.name);
      if (!name) continue;
      out.students.push(name);
      out.marks.push(cols.map(function (cc) { var k = String(rows[r][cc] || '').trim().toUpperCase(); return isMark(k) ? k : ''; }));
    }
    return out;
  }


  /* ---------- the feed into 068 Parent Contact Log ----------
     068 keeps `pcl_entries_v1` = [{ id, student, date, method, reason, initials, outcome }] against its own
     name roster `pcl_roster_v1`. An entry for a name that is not on that roster is never shown there, so
     only names already on it are logged. The id is made from the date and the student, so pressing the
     button twice in a day adds nothing the second time. A contact is something that happened: the teacher
     picks the method, and nothing is logged until they press the button. */
  var CONTACT_METHODS = ['Phone call', 'Email', 'Note home', 'In person', 'Text message', 'Other'];
  var CONTACT_REASON = 'Grades / missing work';
  function contactEntries(section, contactRoster, existing, opts) {
    opts = opts || {};
    var date = isIso(opts.date) ? opts.date : '';
    var method = CONTACT_METHODS.indexOf(opts.method) !== -1 ? opts.method : 'Email';
    var byNorm = {};
    (contactRoster || []).forEach(function (n) { if (typeof n === 'string') byNorm[normName(n)] = n; });
    var have = {};
    (existing || []).forEach(function (e) { if (e && e.id) have[e.id] = true; });
    var res = { add: [], notOnRoster: [], already: 0 };
    classList(section, { sort: 'name' }).forEach(function (r) {
      var theirs = byNorm[normName(r.name)];
      if (!theirs) { res.notOnRoster.push(r.name); return; }
      var id = 'mwt-' + date + '-' + section.rosterName.replace(/[^a-z0-9]/gi, '').slice(0, 12) + '-' + r.id;
      if (have[id]) { res.already++; return; }
      res.add.push({ id: id, student: theirs, date: date, method: method, reason: CONTACT_REASON,
        initials: str(opts.initials, 6),
        outcome: str('Missing work' + (opts.className ? ' in ' + opts.className : '') + ': ' +
          r.missing.map(function (a) { return a.title; }).join(', '), 400) });
    });
    return res;
  }

  var api = {
    LIMITS: LIMITS, MARKS: MARKS, MARK_WORDS: MARK_WORDS, isIso: isIso, isMark: isMark, nextMark: nextMark,
    blankSection: blankSection, clean: clean, addSection: addSection, removeSection: removeSection,
    studentsPlan: studentsPlan, setStudents: setStudents, offRoster: offRoster, removeStudent: removeStudent, holds: holds, isNameId: isNameId, addAssignment: addAssignment, findAssignment: findAssignment,
    renameAssignment: renameAssignment, removeAssignment: removeAssignment,
    markAt: markAt, setCell: setCell, cycleCell: cycleCell, missingFor: missingFor, classList: classList,
    counts: counts, CONTACT_METHODS: CONTACT_METHODS, CONTACT_REASON: CONTACT_REASON, contactEntries: contactEntries, shortDate: shortDate, itemLine: itemLine, slipText: slipText, gridRows: gridRows, readGrid: readGrid
  };
  root.MissingWork = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
