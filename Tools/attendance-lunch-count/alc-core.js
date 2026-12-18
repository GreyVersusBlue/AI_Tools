/* alc-core.js — 123 Attendance & Lunch Count (AI-194, 2026-12-05).
   The pure half: no DOM, no storage, no clock (every date is passed in).
   Published as globalThis.AttendanceCore (the site's package is ESM, so a Node
   suite loads this file into a vm context, as td-core.test.mjs does).

   THE RECORD (stored by the page as `alc_v1`, student data)
     { v: 1, current: '<section name>',
       sections: { [name]: { rosterName, students: [{ id, name }],
                             days: { 'YYYY-MM-DD': { a: { [id]: 'P'|'A'|'T'|'E' },
                                                     l: { [id]: 'hot'|'cold'|'bag' } } } } } }
   A mark is a letter and never a free-text reason: no reason for an absence and
   no lunch note is kept anywhere (they are the sensitive part).

   TALLY RULES (totals())
     here    = P + T (a tardy student is in the room)
     absent  = A + E (excused is still not here)
     lunch   counts only students who are not absent; `noLunch` is the rest of
             them, so hot + cold + bag + noLunch = here + unmarked.
   Dates are plain 'YYYY-MM-DD' text and the arithmetic is UTC, so a clock
   change cannot move a day. */
(function (root) {
  'use strict';

  var MARKS = ['P', 'A', 'T', 'E'];
  var MARK_WORDS = { P: 'Present', A: 'Absent', T: 'Tardy', E: 'Excused' };
  var LUNCH = ['hot', 'cold', 'bag'];
  var LUNCH_WORDS = { hot: 'Hot', cold: 'Cold', bag: 'Bag' };
  var MAX_STUDENTS = 400, MAX_SECTIONS = 30, MAX_NAME = 80;
  var ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /* ---- dates (UTC maths on the text) ------------------------------------ */
  function parseIso(iso) {
    var m = ISO.exec(String(iso || ''));
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    return d;
  }
  function fmt(d) {
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }
  function validIso(iso) { return parseIso(iso) !== null; }
  function addDays(iso, n) {
    var d = parseIso(iso); if (!d) return null;
    d.setUTCDate(d.getUTCDate() + n); return fmt(d);
  }
  /* 0 = Sunday ... 6 = Saturday */
  function weekday(iso) { var d = parseIso(iso); return d ? d.getUTCDay() : -1; }
  function isWeekday(iso) { var w = weekday(iso); return w >= 1 && w <= 5; }
  /* The Monday of the week an ISO date is in; Saturday and Sunday belong to the week just ended. */
  function mondayOf(iso) {
    var w = weekday(iso); if (w < 0) return null;
    return addDays(iso, -((w + 6) % 7));
  }
  /* The next Monday-to-Friday day after `iso` (Friday gives Monday); null for a bad date. */
  function nextWeekday(iso) {
    var d = addDays(iso, 1);
    while (d && !isWeekday(d)) d = addDays(d, 1);
    return d;
  }
  function weekDays(mondayIso) {
    var m = mondayOf(mondayIso); if (!m) return [];
    return [0, 1, 2, 3, 4].map(function (i) { return addDays(m, i); });
  }

  /* ---- records ---------------------------------------------------------- */
  function cleanName(n) { return String(n == null ? '' : n).replace(/\s+/g, ' ').trim().slice(0, MAX_NAME); }
  function blankSection(rosterName) {
    return { rosterName: cleanName(rosterName), students: [], days: {} };
  }
  function blank() { return { v: 1, current: '', sections: {} }; }
  function hasStudent(section, sid) {
    return !!section && Array.isArray(section.students) && section.students.some(function (s) { return s.id === sid; });
  }
  function dayOf(section, iso, create) {
    if (!section || !validIso(iso)) return null;
    if (!isObj(section.days)) section.days = {};
    if (!own(section.days, iso)) {
      if (!create) return null;
      section.days[iso] = { a: {}, l: {} };
    }
    var d = section.days[iso];
    if (!isObj(d.a)) d.a = {};
    if (!isObj(d.l)) d.l = {};
    return d;
  }
  function dropEmptyDay(section, iso) {
    var d = section.days && section.days[iso];
    if (d && !Object.keys(d.a).length && !Object.keys(d.l).length) delete section.days[iso];
  }

  /* The tap cycle: unmarked, P, A, T, E, and round to unmarked. */
  function nextMark(cur) {
    var i = MARKS.indexOf(cur);
    return i < 0 ? 'P' : (i + 1 < MARKS.length ? MARKS[i + 1] : '');
  }
  function markOf(section, iso, sid) {
    var d = dayOf(section, iso, false);
    return d && own(d.a, sid) ? d.a[sid] : '';
  }
  function lunchOf(section, iso, sid) {
    var d = dayOf(section, iso, false);
    return d && own(d.l, sid) ? d.l[sid] : '';
  }
  /* mark: 'P' | 'A' | 'T' | 'E' | '' (clear). Returns the section; a bad date,
     student or mark changes nothing. */
  function setMark(section, iso, sid, mark) {
    if (!hasStudent(section, sid) || (mark !== '' && MARKS.indexOf(mark) < 0)) return section;
    var d = dayOf(section, iso, mark !== '');
    if (!d) return section;
    if (mark === '') delete d.a[sid]; else d.a[sid] = mark;
    /* An absent student is not eating: their lunch choice is dropped with it. */
    if ((mark === 'A' || mark === 'E') && own(d.l, sid)) delete d.l[sid];
    dropEmptyDay(section, iso);
    return section;
  }
  function setLunch(section, iso, sid, choice) {
    if (!hasStudent(section, sid) || (choice !== '' && LUNCH.indexOf(choice) < 0)) return section;
    var d = dayOf(section, iso, choice !== '');
    if (!d) return section;
    if (choice === '') delete d.l[sid]; else d.l[sid] = choice;
    dropEmptyDay(section, iso);
    return section;
  }
  /* Mark every student with no mark yet as Present, except those in `skip`
     (ids). Returns the ids changed. */
  function markAllPresent(section, iso, skip) {
    var skipSet = {}; (skip || []).forEach(function (id) { skipSet[id] = true; });
    var changed = [];
    (section.students || []).forEach(function (s) {
      if (skipSet[s.id] || markOf(section, iso, s.id)) return;
      setMark(section, iso, s.id, 'P'); changed.push(s.id);
    });
    return changed;
  }

  function totals(section, iso) {
    var out = { total: 0, P: 0, A: 0, T: 0, E: 0, unmarked: 0, here: 0, absent: 0,
                lunch: { hot: 0, cold: 0, bag: 0 }, noLunch: 0 };
    (section && section.students || []).forEach(function (s) {
      out.total++;
      var m = markOf(section, iso, s.id);
      if (m) out[m]++; else out.unmarked++;
      if (m === 'A' || m === 'E') return;
      var l = lunchOf(section, iso, s.id);
      if (l) out.lunch[l]++; else out.noLunch++;
    });
    out.here = out.P + out.T;
    out.absent = out.A + out.E;
    return out;
  }
  /* "24 here, 2 absent; hot 11, cold 8, bag 5" (and what is not yet marked). */
  function summaryLine(t) {
    var s = t.here + ' here, ' + t.absent + ' absent';
    if (t.T) s += ' (' + t.T + ' tardy)';
    if (t.unmarked) s += ', ' + t.unmarked + ' not marked yet';
    s += '; hot ' + t.lunch.hot + ', cold ' + t.lunch.cold + ', bag ' + t.lunch.bag;
    return s;
  }

  /* Monday to Friday, one row per student: the letter per day ('' when unmarked)
     and how many of each. */
  /* WG02: the students a "While you were out" slip is for on `iso`: marked Absent or Excused that day,
     [{ id, name, mark }] sorted by name. An unmarked, Present or Tardy student is not listed, and a
     bad date, a missing section or a day nobody was marked gives []. No reason is ever kept or returned. */
  function makeupList(section, iso) {
    if (!section || !Array.isArray(section.students) || !validIso(iso)) return [];
    var out = [];
    section.students.forEach(function (s) {
      var m = markOf(section, iso, s.id);
      if (m === 'A' || m === 'E') out.push({ id: s.id, name: s.name, mark: m });
    });
    out.sort(function (a, b) { return a.name.localeCompare(b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return out;
  }

  /* ---- WG05: patterns and one student's summary ------------------------ */
  function markedDates(section) {
    var out = [];
    if (!section || !isObj(section.days)) return out;
    Object.keys(section.days).forEach(function (iso) {
      var d = section.days[iso];
      if (validIso(iso) && isObj(d) && isObj(d.a) && Object.keys(d.a).length) out.push(iso);
    });
    return out.sort();
  }
  /* The last `days` dates on or before `todayIso` that have any attendance mark in the section, oldest first.
     Those are the days attendance was taken, so no calendar of school days is needed. */
  function patternWindow(section, todayIso, days) {
    var n = days === undefined ? 10 : days;
    if (!validIso(todayIso) || !(n > 0)) return [];
    var all = markedDates(section).filter(function (d) { return d <= todayIso; });
    return all.slice(Math.max(0, all.length - n));
  }
  /* Students with `absences` or more absences (A and E together) or `tardies` or more tardies in that window:
     [{ id, name, a, e, t, dates: [iso] }], a = Absent, e = Excused, t = Tardy, dates = every absent, excused or
     tardy date in the window, oldest first. Busiest first (a + e + t), then by name. No reason is ever kept. */
  function patterns(section, todayIso, opts) {
    var o = opts || {};
    var minA = o.absences === undefined ? 3 : o.absences, minT = o.tardies === undefined ? 3 : o.tardies;
    var win = patternWindow(section, todayIso, o.days);
    var out = [];
    (section && Array.isArray(section.students) ? section.students : []).forEach(function (s) {
      var a = 0, e = 0, t = 0, dates = [];
      win.forEach(function (d) {
        var m = markOf(section, d, s.id);
        if (m === 'A') a++; else if (m === 'E') e++; else if (m === 'T') t++;
        if (m === 'A' || m === 'E' || m === 'T') dates.push(d);
      });
      if (a + e >= minA || t >= minT) out.push({ id: s.id, name: s.name, a: a, e: e, t: t, dates: dates });
    });
    out.sort(function (x, y) {
      return (y.a + y.e + y.t) - (x.a + x.e + x.t) || x.name.localeCompare(y.name) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
    });
    return out;
  }
  /* One student between two dates, inclusive: counts of Absent, Excused, Tardy and Present marks, the dated
     lists of the first three, and `taken`, the days in the range with any mark in the section. */
  function studentSummary(section, sid, from, to) {
    var out = { a: 0, e: 0, t: 0, p: 0, taken: 0, dates: { A: [], E: [], T: [] } };
    if (!validIso(from) || !validIso(to) || !hasStudent(section, sid)) return out;
    markedDates(section).forEach(function (d) {
      if (d < from || d > to) return;
      out.taken++;
      var m = markOf(section, d, sid);
      if (m === 'P') out.p++;
      else if (m === 'A' || m === 'E' || m === 'T') { out[m.toLowerCase()]++; out.dates[m].push(d); }
    });
    return out;
  }

  function week(section, mondayIso) {
    var days = weekDays(mondayIso);
    var rows = (section && section.students || []).map(function (s) {
      var marks = days.map(function (d) { return markOf(section, d, s.id); });
      var count = function (k) { return marks.filter(function (m) { return m === k; }).length; };
      return { id: s.id, name: s.name, marks: marks, A: count('A'), T: count('T'), E: count('E') };
    });
    var dayTotals = days.map(function (d) { return totals(section, d); });
    return { monday: days[0] || null, days: days, rows: rows, dayTotals: dayTotals };
  }
  function weekCsvRows(wk) {
    var head = ['Student'].concat(wk.days, ['Absent', 'Tardy', 'Excused']);
    var rows = [head];
    wk.rows.forEach(function (r) { rows.push([r.name].concat(r.marks, [r.A, r.T, r.E])); });
    return rows;
  }

  function nameKey(n) { return cleanName(n).toLowerCase(); }
  /* Bring a section's student list in line with the roster's: keep the ids the
     section already has, add new students, drop those the roster no longer has
     (and their marks). A student whose id changed but whose name did not (a
     class that had no ids until Class Roster Hub minted them) keeps their
     marks under the new id. `list` is [{ id, name }].
     Returns { added, removed }. */
  function syncStudents(section, list) {
    var next = [], seen = {};
    (list || []).slice(0, MAX_STUDENTS).forEach(function (s) {
      var id = s && typeof s.id === 'string' ? s.id : '', name = cleanName(s && s.name);
      if (!id || !name || seen[id]) return;
      seen[id] = true; next.push({ id: id, name: name });
    });
    var had = {}, hadByName = {};
    (section.students || []).forEach(function (s) {
      had[s.id] = true;
      if (!seen[s.id]) hadByName[nameKey(s.name)] = hadByName[nameKey(s.name)] === undefined ? s.id : null;   /* null: two with one name, never guessed */
    });
    var moves = {};
    next.forEach(function (s) {
      if (had[s.id]) return;
      var old = hadByName[nameKey(s.name)];
      if (typeof old === 'string') { moves[old] = s.id; hadByName[nameKey(s.name)] = null; }
    });
    var added = next.filter(function (s) { return !had[s.id] && !Object.keys(moves).some(function (o) { return moves[o] === s.id; }); }).length;
    var removed = Object.keys(had).filter(function (id) { return !seen[id] && !own(moves, id); });
    section.students = next;
    Object.keys(section.days || {}).forEach(function (iso) {
      var d = section.days[iso];
      if (!isObj(d.a)) d.a = {};
      if (!isObj(d.l)) d.l = {};
      Object.keys(moves).forEach(function (o) {
        if (own(d.a, o)) { d.a[moves[o]] = d.a[o]; delete d.a[o]; }
        if (own(d.l, o)) { d.l[moves[o]] = d.l[o]; delete d.l[o]; }
      });
      removed.forEach(function (id) { delete d.a[id]; delete d.l[id]; });
      dropEmptyDay(section, iso);
    });
    return { added: added, removed: removed.length };
  }

  /* Drop days older than `keepDays` before `todayIso`. Returns how many went. */
  function prune(section, keepDays, todayIso) {
    var keep = keepDays === undefined ? 200 : keepDays;
    var cutoff = addDays(todayIso, -keep);
    if (!cutoff || !section || !isObj(section.days)) return 0;
    var n = 0;
    Object.keys(section.days).forEach(function (iso) {
      if (!validIso(iso) || iso < cutoff) { delete section.days[iso]; n++; }
    });
    return n;
  }

  /* What a stored value is allowed to be: used on load, so a hand-edited or
     older record can never reach the page malformed. */
  function clean(raw) {
    var out = blank();
    if (!isObj(raw) || !isObj(raw.sections)) return out;
    Object.keys(raw.sections).slice(0, MAX_SECTIONS).forEach(function (name) {
      var src = raw.sections[name], nm = cleanName(name);
      if (!isObj(src) || !nm) return;
      var sec = blankSection(src.rosterName || nm);
      var ids = {};
      (Array.isArray(src.students) ? src.students : []).slice(0, MAX_STUDENTS).forEach(function (s) {
        var id = s && typeof s.id === 'string' ? s.id.slice(0, 64) : '', n = cleanName(s && s.name);
        if (!id || !n || ids[id]) return;
        ids[id] = true; sec.students.push({ id: id, name: n });
      });
      if (isObj(src.days)) Object.keys(src.days).forEach(function (iso) {
        if (!validIso(iso) || !isObj(src.days[iso])) return;
        var a = {}, l = {}, sd = src.days[iso];
        if (isObj(sd.a)) Object.keys(sd.a).forEach(function (id) { if (ids[id] && MARKS.indexOf(sd.a[id]) >= 0) a[id] = sd.a[id]; });
        if (isObj(sd.l)) Object.keys(sd.l).forEach(function (id) { if (ids[id] && LUNCH.indexOf(sd.l[id]) >= 0 && a[id] !== 'A' && a[id] !== 'E') l[id] = sd.l[id]; });
        if (Object.keys(a).length || Object.keys(l).length) sec.days[iso] = { a: a, l: l };
      });
      out.sections[nm] = sec;
    });
    out.current = typeof raw.current === 'string' && own(out.sections, raw.current) ? raw.current : (Object.keys(out.sections)[0] || '');
    return out;
  }

  root.AttendanceCore = {
    MARKS: MARKS, MARK_WORDS: MARK_WORDS, LUNCH: LUNCH, LUNCH_WORDS: LUNCH_WORDS,
    MAX_STUDENTS: MAX_STUDENTS, MAX_SECTIONS: MAX_SECTIONS,
    validIso: validIso, addDays: addDays, weekday: weekday, isWeekday: isWeekday, mondayOf: mondayOf, nextWeekday: nextWeekday, weekDays: weekDays,
    blank: blank, blankSection: blankSection, clean: clean, cleanName: cleanName,
    nextMark: nextMark, markOf: markOf, lunchOf: lunchOf, setMark: setMark, setLunch: setLunch, markAllPresent: markAllPresent,
    totals: totals, summaryLine: summaryLine, makeupList: makeupList, patternWindow: patternWindow, patterns: patterns, studentSummary: studentSummary, week: week, weekCsvRows: weekCsvRows,
    syncStudents: syncStudents, prune: prune
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
