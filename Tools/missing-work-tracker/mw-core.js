/* mw-core.js — the model behind 124 Missing-Work Tracker (G26, AI-195, 2026-12-06).
 *
 * Pure: no DOM, no storage. The page holds the document in one key, `mwt_v1`, through
 * _shared/store.js (student data: the key carries names and who has not turned work in).
 *
 *   doc = { v: 1, current: '<section name>', sections: { [name]: {
 *     rosterName: '<np_rosters name or "">',
 *     students:    [{ id, name, kept?, ask?, gap? }],   // kept: the day one who is not on the list was kept (AI-499);
 *                                                  // an older build drops it, and the question comes once more.
 *                                                  // ask, gap: kept, and maybe the student `ask` on the list (AI-506)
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
      var one = { id: id, name: name }, ask = str(st.ask, 24);
      if (isIso(st.kept)) { one.kept = st.kept; if (ask) { one.ask = ask; if (st.gap) one.gap = true; } }
      out.students.push(one);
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
     has ids). From another roster the same name may be another child, so it is new and asked about. One who was kept is
     never taken for a name on the list without a question.
     -> LeaveAsk.plan() (leave-ask.js has the rule and the shape) */
  function studentsPlan(section, rosterName, list) {
    var roster = str(rosterName, LIMITS.name), sameList = !roster || roster === section.rosterName;
    var next = [], used = {}, queue = {}, given = {};
    (list || []).forEach(function (st) { var id = str(st && st.id, 24); if (id) given[id] = true; });
    section.students.forEach(function (s) {
      if (!s.kept && !given[s.id] && (!roster || isNameId(s.id))) { var k = '=' + normName(s.name); (queue[k] = queue[k] || []).push(s.id); }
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
    /* the roster has just been given its ids: nobody here has one of them yet */
    var firstIds = sameList && !section.students.some(function (s) { return !s.kept && given[s.id]; });
    /* What was ticked in 006 (LeaveAsk.hub, AI-513) is about the students of a roster: names typed over a class keep the ids of the ones they are
       written like, whoever they are */
    var typed = !roster || !section.rosterName;
    return firstTime(root.LeaveAsk.plan({ old: section.students, next: next, proved: typed ? function () { return false; } : null, held: function (id) { return { marks: holds(section, id) }; },
      firstIds: function (id) { return firstIds && isNameId(id); } }), section.students, function (id) { return !!given[id]; }, LIMITS.students);
  }
  /* AI-506: a class that had only names for ids is given real ones. The same name is NOT the same child: he may have left, and
     another of his name been typed in, and nothing stored tells such a class from one where nobody left (the Name Picker keeps names
     and no dates, and the ids are made at one Save, whoever the children are). So whoever holds something is kept beside the new
     student of the name, marked `ask`, and the page asks one question for the class (first-ids.js); the list is new at once.
     Who holds nothing needs no question. plan.first = [{ id, from, to }]. With no room for both, they are asked about before. */
  function firstTime(p, old, real, max) {
    var first = old.filter(function (s) { return p.carry[s.id] && real(p.carry[s.id]) && root.LeaveAsk.what(p.held[s.id]); }).map(function (s) {
      var to = p.next.filter(function (x) { return x.id === p.carry[s.id]; })[0];
      delete p.carry[s.id];
      return { id: s.id, from: s.name, to: { id: to.id, name: to.name }, kind: 'again', kept: '' };
    });
    p.first = first;
    p.stay = p.stay.concat(first.map(function (x) { return { id: x.id, name: x.from }; }));
    if (first.length && root.LeaveAsk.settle(p, null, 'x', max).full) {
      p.stay = p.stay.filter(function (s) { return !first.some(function (x) { return x.id === s.id; }); });
      p.pairs = first.concat(p.pairs); p.first = [];
    }
    return p;
  }
  /* After settle(): who waits for an answer. `ask` = the id of the student on the list who may be the same one; `gap` = there is a
     reason to doubt it (another name, or that name was off the list before), so 'all the same' does not mean this one. */
  function markAsk(old, p, r, answer) {
    var ask = {}, same = answer && answer.same || {};
    function put(id, to, gap) { ask[r.moves[id] || id] = { to: to, gap: gap }; }
    old.forEach(function (s) { if (s.ask && p.stay.some(function (x) { return x.id === s.id; })) put(s.id, s.ask, s.gap); });
    if (p.first.length) p.pairs.forEach(function (x) { if (!same[x.id]) put(x.id, x.to.id, true); });
    p.first.forEach(function (x) { put(x.id, x.to.id, false); });
    r.students.forEach(function (s) { var a = s.kept && ask[s.id]; if (a) { s.ask = a.to; if (a.gap) s.gap = true; } });
  }
  /* The question that stands: [{ id, from, to: { id, name }, gap, held, clash }], those with a gap last. clash = what is recorded for
     both and differs: the newer one, on the list, stays (not worked out when `quick`). */
  function waiting(section, quick) {
    var same = root.LeaveAsk.sameWords, list = section ? section.students.filter(function (s) { return !s.kept; }) : [], out = [];
    (section ? section.students : []).forEach(function (s) {
      if (!s.kept || !s.ask) return;
      var to = list.filter(function (x) { return x.id === s.ask; })[0], gap = !!s.gap, l;
      if (!to) {      // that one is off the list as well: the only other one of the name
        l = list.filter(function (x) { return same(x.name, s.name); }); gap = true;
        if (l.length === 1 && section.students.filter(function (x) { return x.kept && same(x.name, s.name); }).length === 1) to = l[0];
      }
      var held = { marks: holds(section, s.id) };
      if (!to || !root.LeaveAsk.what(held)) return;
      out.push({ id: s.id, from: s.name, to: { id: to.id, name: to.name }, gap: gap || !same(s.name, to.name), held: held,
        clash: quick ? [] : joinPlan(section, s.id, to.id, false).lost.filter(function (x) { return x.away || x.value !== slots(section, to.id)[x.kind][x.key]; }) });
    });
    return out.filter(function (x) { return !x.gap; }).concat(out.filter(function (x) { return x.gap; }));
  }
  /* The one the question named has left the list, and another of the name is on it: the question is about that one from now on, by
     id, also when the name changes later. */
  function pinAsk(section) {
    waiting(section, true).forEach(function (x) {
      section.students.forEach(function (s) { if (s.id === x.id && s.ask !== x.to.id) { s.ask = x.to.id; if (x.gap) s.gap = true; } });
    });
  }
  /* The answer: `same` = { id: true } for the ones who are the same student; the others stay as they are kept, and nobody is asked about
     again. -> { moved: [pair], apart: [pair] } */
  function answerWaiting(section, same) {
    var out = { moved: [], apart: [] };
    waiting(section).forEach(function (x) {
      if (same[x.id] === true) { joinStudents(section, x.id, x.to.id, false); out.moved.push(x); return; }
      section.students.forEach(function (s) { if (s.id === x.id) { delete s.ask; delete s.gap; } });
      out.apart.push(x);
    });
    return out;
  }

  /* Replace the section's students. NO MARK IS DROPPED OR GIVEN TO ANOTHER NAME UNLESS `answer` SAYS SO (LeaveAsk.settle
     has its shape): who is not on the list and holds marks is kept, after the others, under an id no other student has.
     `today` is written beside each one newly kept.
     -> { n: how many of `list` are in the section now, kept: [names], moved: [pairs], left: [names] }, or { full: true }
     and nothing changed. */
  function setStudents(section, rosterName, list, answer, today) {
    var plan = studentsPlan(section, rosterName, list), r = root.LeaveAsk.settle(plan, answer, isIso(today) ? today : '2000-01-01', LIMITS.students);
    if (r.full) return { full: true, n: 0, kept: [], moved: [], left: [] };
    section.rosterName = str(rosterName, LIMITS.name);
    markAsk(section.students, plan, r, answer);
    section.students = r.students;
    Object.keys(section.cells).forEach(function (aId) {
      root.LeaveAsk.shift(section.cells[aId], r);
      if (!Object.keys(section.cells[aId]).length) delete section.cells[aId];
    });
    pinAsk(section);
    return { n: plan.next.length, kept: r.kept.map(function (s) { return s.name; }), moved: r.moved, left: r.removed.map(function (s) { return s.name; }) };
  }
  /* All a student holds, as text: what LeaveAsk.seal() compares. */
  function record(section, sid) {
    return Object.keys(section.cells).sort().map(function (a) { return a + markAt(section, a, sid); }).filter(function (x) { return /[MLE]$/.test(x); }).join(' ');
  }
  /* Who in a section is not on its roster now: { id: 'off' }, or 'back' for one who was kept and whose id is on the roster
     again (until the class is updated). Without a roster, or with an empty one, only the kept. A name on the roster under
     another id counts as off it only when that roster student is in the section too. */
  function outOf(section, list) {
    var ids = {}, names = {}, here = {}, out = {};
    if (!section) return out;
    (section.rosterName && list || []).forEach(function (s) { if (s.id) ids[s.id] = true; names['=' + normName(s.name)] = true; });
    section.students.forEach(function (s) { if (ids[s.id] && !s.kept) here['=' + normName(s.name)] = true; });
    section.students.forEach(function (s) {
      var k = '=' + normName(s.name);
      if (s.kept) out[s.id] = ids[s.id] ? 'back' : 'off';
      else if (Object.keys(names).length && !ids[s.id] && (!names[k] || here[k])) out[s.id] = 'off';
    });
    return out;
  }
  /* 'Same student as...' (AI-501): what giving every mark of `from`, who is not on the roster, to `to` would do. Where both
     have a mark for an assignment, that of `to` stays, or with `other` that of `from`. -> LeaveAsk.join() */
  function slots(section, sid) {
    var out = { marks: {}, lunches: {} };
    section.assignments.forEach(function (a) { var m = markAt(section, a.id, sid); if (m) out.marks[a.id] = m; });
    return out;
  }
  function joinPlan(section, from, to, other) { return root.LeaveAsk.join(slots(section, from), slots(section, to), { other: !!other }); }
  /* The same, done: `from` is off the list. Only ever on the teacher's answer. */
  function joinStudents(section, from, to, other) {
    var p = joinPlan(section, from, to, other);
    removeStudent(section, from);
    Object.keys(p.to.marks).forEach(function (aId) { setCell(section, aId, to, p.to.marks[aId]); });
    return p;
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
     assignments themselves. A kept student is among them (opts.slips: only those a slip goes home for, so
     neither the kept nor those in opts.off). sort 'count' = most first, ties by name; 'name' = A to Z. */
  function classList(section, opts) {
    opts = opts || {};
    var min = opts.min == null ? 1 : opts.min;
    var rows = section.students.map(function (st) {
      var items = missingFor(section, st.id);
      return { id: st.id, name: st.name, kept: !!st.kept, missing: items, count: items.length,
        late: itemsFor(section, st.id, 'L').length, excused: itemsFor(section, st.id, 'E').length };
    }).filter(function (r) { return r.count >= min && !(opts.slips && (r.kept || (opts.off && opts.off[r.id]))); });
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
  function slipText(name, items, className, dateText, teacher, note) {
    var list = (items || []).map(function (a) { return '- ' + (typeof a === 'string' ? a : itemLine(a)); }).join('\n');
    return 'Subject: Missing work for ' + name + (className ? ' in ' + className : '') + '\n\n' +
      'Dear Parent/Guardian,\n\n' +
      'I wanted to flag that ' + name + ' currently has missing work' + (className ? ' in ' + className : '') +
      (dateText ? ' as of ' + dateText : '') + ':\n\n' + list + '\n\n' + (note ? note + '\n\n' : '') +
      'Missing work can still be turned in. Please check in with ' + name +
      ' about this when you can, and reach out if there\u2019s something going on that\u2019s getting in the way.\n\n' +
      'Thank you,\n' + (teacher || '[Teacher Name]');
  }

  /* The grid as table rows for ExportKit.toCsv, and back. Row 1 is the header (Student, three
     counts, then each assignment's title), row 2 the due dates, then one row per student with
     M, L, E or blank. readGrid() ignores the count columns and reads titles, dues and marks. */
  var FIXED = ['Student', 'Missing', 'Late', 'Excused'];
  /* off[id] === 'wait' (AI-506): a row of marks that wait says so in the name, and readGrid() takes that off again */
  var EARLIER = ' (from before the update)';
  function gridRows(section, off) {
    var head = FIXED.concat(section.assignments.map(function (a) { return a.title; }));
    var due = ['Due', '', '', ''].concat(section.assignments.map(function (a) { return a.due; }));
    var rows = [head, due];
    section.students.forEach(function (st) {
      var m = 0, l = 0, e = 0, marks = section.assignments.map(function (a) {
        var k = markAt(section, a.id, st.id);
        if (k === 'M') m++; else if (k === 'L') l++; else if (k === 'E') e++;
        return k;
      });
      rows.push([st.name + (off && off[st.id] === 'wait' ? EARLIER : ''), m, l, e].concat(marks));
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
      var name = String(rows[r][0] == null ? '' : rows[r][0]);
      name = str(name.slice(-EARLIER.length) === EARLIER ? name.slice(0, -EARLIER.length) : name, LIMITS.name);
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
    var res = { add: [], notOnRoster: [], already: 0, apart: [] }, kept = {};
    section.students.forEach(function (s) { if (s.kept || (opts.off && opts.off[s.id])) kept[s.id] = true; });
    classList(section, { sort: 'name' }).forEach(function (r) {
      if (kept[r.id]) { res.apart.push(r.name); return; }      // not in this class any more: never logged in bulk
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
    studentsPlan: studentsPlan, setStudents: setStudents, waiting: waiting, answerWaiting: answerWaiting, outOf: outOf, record: record, joinPlan: joinPlan, joinStudents: joinStudents, removeStudent: removeStudent, holds: holds, isNameId: isNameId, addAssignment: addAssignment, findAssignment: findAssignment,
    renameAssignment: renameAssignment, removeAssignment: removeAssignment,
    markAt: markAt, setCell: setCell, cycleCell: cycleCell, missingFor: missingFor, classList: classList,
    counts: counts, CONTACT_METHODS: CONTACT_METHODS, CONTACT_REASON: CONTACT_REASON, contactEntries: contactEntries, shortDate: shortDate, itemLine: itemLine, slipText: slipText, gridRows: gridRows, readGrid: readGrid
  };
  root.MissingWork = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
