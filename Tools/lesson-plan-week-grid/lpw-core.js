/* lpw-core.js — 119 Lesson Plan Week Grid's weeks, as data (G30). Pure: nothing
   here reads storage, the clock or the DOM. The page (Tools/119-lesson-plan-week-grid.html)
   holds the document in the key 'lesson-week-grid' through _shared/store.js
   (envelope { v: 1, data }); the key carries no version, the envelope does
   (store.js rule 5; the G30 spec's `lpw_v1` was renamed for that reason).

   THE DOCUMENT
     { rows:  [{ id, name, course }],             the teacher's classes or periods, at most 8;
                                                  course is a course id from 032's plan, or ''
       weeks: { 'YYYY-MM-DD' (a Monday): WEEK } } the 40 latest weeks with something typed in them
   A WEEK
     { cells: { [rowId]: { [1-5, Monday to Friday]: CELL } } }
   A CELL
     { topic, objective, doNow, activities, homework, materials, standard }   plain text, never markup
   It is lesson content, not student data: no name of a student is asked for, and
   the registry row marks nothing `student: true`.

   Readers (107 Daily Agenda's "Pull from the week plan", 044's "Pull the lesson from my
   week plan" and 090's week-plan section, G30 session 2) call dayCells(doc, iso), choose a
   class with pickRow(), split the activities with activityItems(), and never write the key.

   Every value that comes in (storage, an old page) goes through clean(): text is
   trimmed to its cap, an empty cell is dropped, a week not keyed by a real Monday
   is dropped, a cell for a row that no longer exists is dropped. Nothing throws. */
(function (root) {
  'use strict';

  var LIMITS = { rows: 8, rowName: 60, topic: 200, objective: 200, doNow: 300, activities: 600, homework: 300, materials: 300, standard: 80, keepWeeks: 40 };
  var FIELDS = ['topic', 'objective', 'doNow', 'activities', 'homework', 'materials', 'standard'];
  /* The fields that are one line; the rest keep their line breaks (activities, one per line). */
  var ONE_LINE = { topic: true, objective: true, standard: true };
  var LABELS = { topic: 'Topic', objective: 'Objective', doNow: 'Do Now', activities: 'Activities', homework: 'Homework', materials: 'Materials', standard: 'Standard' };
  var DAYS = [1, 2, 3, 4, 5];
  var DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  var ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
  var ID_RE = /^[A-Za-z0-9_-]{1,24}$/;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function text(v, max) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : ''; }
  function line(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* A real calendar date, read in UTC so no time zone moves it. */
  function isIso(s) {
    if (typeof s !== 'string' || !ISO_RE.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }
  function addDays(iso, n) {
    var d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function dayOfWeek(iso) { return new Date(iso + 'T00:00:00Z').getUTCDay(); }
  /* The Monday of the week `iso` is in (a Saturday or Sunday belongs to the week before it). */
  function mondayOf(iso) {
    if (!isIso(iso)) return '';
    var dow = dayOfWeek(iso);
    return addDays(iso, dow === 0 ? -6 : 1 - dow);
  }
  function isMonday(iso) { return isIso(iso) && dayOfWeek(iso) === 1; }
  /* The local date of a Date, which is what "this week" means to the teacher. */
  function localISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /* The five dates of the week, Monday to Friday. */
  function weekDates(monday) { return DAYS.map(function (d) { return addDays(monday, d - 1); }); }

  function blankCell() {
    var c = {};
    FIELDS.forEach(function (f) { c[f] = ''; });
    return c;
  }
  function cleanCell(cell) {
    var c = isObj(cell) ? cell : {};
    var out = blankCell();
    FIELDS.forEach(function (f) { out[f] = ONE_LINE[f] ? line(c[f], LIMITS[f]) : text(c[f], LIMITS[f]); });
    return out;
  }
  function isEmptyCell(cell) {
    var c = cleanCell(cell);
    return FIELDS.every(function (f) { return !c[f]; });
  }

  function blankWeek() { return { cells: {} }; }

  /* A week with only rows in `rowIds` (all rows when it is not given), days 1-5 and
     cells with something in them. */
  function cleanWeek(week, rowIds) {
    var w = isObj(week) && isObj(week.cells) ? week.cells : {};
    var keep = Array.isArray(rowIds) ? rowIds : null;
    var cells = {};
    Object.keys(w).forEach(function (rid) {
      if (!ID_RE.test(rid) || (keep && keep.indexOf(rid) < 0) || !isObj(w[rid])) return;
      var row = {};
      DAYS.forEach(function (d) {
        if (!own(w[rid], String(d))) return;
        var c = cleanCell(w[rid][d]);
        if (!isEmptyCell(c)) row[d] = c;
      });
      if (Object.keys(row).length) cells[rid] = row;
    });
    return { cells: cells };
  }
  function isEmptyWeek(week) { return !Object.keys(cleanWeek(week).cells).length; }

  function cleanRows(rows) {
    var seen = {};
    var out = [];
    (Array.isArray(rows) ? rows : []).forEach(function (r) {
      if (!isObj(r) || !ID_RE.test(r.id) || seen[r.id] || out.length >= LIMITS.rows) return;
      seen[r.id] = true;
      out.push({ id: r.id, name: line(r.name, LIMITS.rowName), course: typeof r.course === 'string' && ID_RE.test(r.course) ? r.course : '' });
    });
    return out;
  }

  /* The `keep` latest weeks, by date. */
  function prune(weeks, keep) {
    var out = {};
    if (!isObj(weeks)) return out;
    var n = typeof keep === 'number' && keep >= 0 ? keep : LIMITS.keepWeeks;
    Object.keys(weeks).filter(isMonday).sort().reverse().slice(0, n).forEach(function (k) { out[k] = weeks[k]; });
    return out;
  }

  /* The whole document in its shape. A document with no rows gets none: the page
     shows a starting row without saving it. */
  function clean(doc) {
    var d = isObj(doc) ? doc : {};
    var rows = cleanRows(d.rows);
    var ids = rows.map(function (r) { return r.id; });
    var weeks = {};
    if (isObj(d.weeks)) {
      Object.keys(d.weeks).forEach(function (k) {
        if (!isMonday(k)) return;
        var w = cleanWeek(d.weeks[k], ids);
        if (!isEmptyWeek(w)) weeks[k] = w;
      });
    }
    return { rows: rows, weeks: prune(weeks, LIMITS.keepWeeks) };
  }

  /* An id no row has yet: r1, r2, ... */
  function newRowId(rows) {
    var have = {};
    (Array.isArray(rows) ? rows : []).forEach(function (r) { if (isObj(r)) have[r.id] = true; });
    for (var i = 1; ; i++) if (!have['r' + i]) return 'r' + i;
  }

  /* The cell at (monday, rowId, dow), or a blank one. Always a copy. */
  function cellAt(doc, monday, rowId, dow) {
    var w = isObj(doc) && isObj(doc.weeks) && isObj(doc.weeks[monday]) ? doc.weeks[monday] : null;
    var r = w && isObj(w.cells) && isObj(w.cells[rowId]) ? w.cells[rowId] : null;
    return r && own(r, String(dow)) ? cleanCell(r[dow]) : blankCell();
  }

  /* A new document with the cell at (monday, rowId, dow) set to `cell` (an empty cell
     removes it). A date that is not a Monday, a day outside 1-5 or a row that does not
     exist changes nothing. */
  function setCell(doc, monday, rowId, dow, cell) {
    var d = clean(doc);
    if (!isMonday(monday) || DAYS.indexOf(dow) < 0 || !d.rows.some(function (r) { return r.id === rowId; })) return d;
    var w = d.weeks[monday] || blankWeek();
    var c = cleanCell(cell);
    if (!w.cells[rowId]) w.cells[rowId] = {};
    if (isEmptyCell(c)) delete w.cells[rowId][dow]; else w.cells[rowId][dow] = c;
    if (!Object.keys(w.cells[rowId]).length) delete w.cells[rowId];
    if (Object.keys(w.cells).length) d.weeks[monday] = w; else delete d.weeks[monday];
    d.weeks = prune(d.weeks, LIMITS.keepWeeks);
    return d;
  }

  /* A new weeks map with the week `toMonday` a copy of `fromMonday`: Monday's cells go
     to the new Monday, and so on, so every date moves by the weeks between them. The
     week copied from is unchanged; a missing or empty source leaves the map as it was. */
  function copyWeek(weeks, fromMonday, toMonday) {
    var out = {};
    if (isObj(weeks)) Object.keys(weeks).forEach(function (k) { if (isMonday(k)) out[k] = cleanWeek(weeks[k]); });
    if (!isMonday(fromMonday) || !isMonday(toMonday) || fromMonday === toMonday || !out[fromMonday] || isEmptyWeek(out[fromMonday])) return out;
    out[toMonday] = cleanWeek(out[fromMonday]);
    return out;
  }

  /* The courses in 032's pacing plan, [{ id, name }], in the plan's order; [] for none. */
  function planCourses(cal) {
    var plan = isObj(cal) && isObj(cal.plan) ? cal.plan : null;
    if (!plan || plan.v !== 1 || !Array.isArray(plan.courses)) return [];
    var out = [];
    plan.courses.forEach(function (c) {
      if (isObj(c) && typeof c.id === 'string' && ID_RE.test(c.id)) out.push({ id: c.id, name: line(c.name, LIMITS.rowName) || 'Course' });
    });
    return out;
  }

  /* The plan course a row takes its topics from: the one it names, or else the one
     whose name is the row's name (letter case and spaces aside), or ''. */
  function rowCourse(row, courses) {
    if (!isObj(row) || !Array.isArray(courses)) return '';
    var i;
    if (row.course) for (i = 0; i < courses.length; i++) if (courses[i].id === row.course) return courses[i].id;
    var n = line(row.name, LIMITS.rowName).toLowerCase();
    if (!n) return '';
    for (i = 0; i < courses.length; i++) if (courses[i].name.toLowerCase() === n) return courses[i].id;
    return '';
  }

  /* What 032's plan says a course has on `iso`, in SchoolDay.describeLesson()'s words
     ('U3-06-A Fractions review', 'Cells, day 3 of 15', 'Does not meet: Assembly'),
     joined by '; ', or ''. `SD` is window.SchoolDay (passed in, so this file stays pure). */
  function planTopic(cal, SD, courseId, iso) {
    if (!SD || typeof SD.lessonsOn !== 'function' || !courseId) return '';
    return SD.lessonsOn(cal, iso)
      .filter(function (it) { return it.courseId === courseId; })
      .map(function (it) { return SD.describeLesson(it); })
      .filter(Boolean).join('; ').slice(0, LIMITS.topic);
  }

  /* Fill the week's topics from 032's plan. Writes `topic` only, and only into a cell
     whose topic is empty: a typed topic is never replaced. Never writes the calendar.
     Returns { doc, filled, kept, rows } where filled counts the topics written, kept the
     typed topics left alone where the plan had one, and rows the rows matched to a course. */
  function fillFromPlan(doc, monday, cal, SD) {
    var d = clean(doc);
    var res = { doc: d, filled: 0, kept: 0, rows: 0 };
    if (!isMonday(monday)) return res;
    var courses = planCourses(cal);
    var dates = weekDates(monday);
    d.rows.forEach(function (row) {
      var cid = rowCourse(row, courses);
      if (!cid) return;
      res.rows++;
      DAYS.forEach(function (dow) {
        var t = planTopic(cal, SD, cid, dates[dow - 1]);
        if (!t) return;
        var c = cellAt(d, monday, row.id, dow);
        if (c.topic) { if (c.topic !== t) res.kept++; return; }
        c.topic = t;
        d = setCell(d, monday, row.id, dow, c);
        res.filled++;
      });
    });
    res.doc = d;
    return res;
  }

  /* Every row's cell on `iso` (a weekday): [{ rowId, name, cell }] in the rows' order,
     only rows with something in that day's cell. [] for a weekend or a bad date. This is
     the call a reader of the key makes. */
  function dayCells(doc, iso) {
    if (!isIso(iso)) return [];
    var dow = dayOfWeek(iso);
    if (dow < 1 || dow > 5) return [];
    var d = clean(doc);
    var monday = mondayOf(iso);
    var out = [];
    d.rows.forEach(function (r) {
      var c = cellAt(d, monday, r.id, dow);
      if (!isEmptyCell(c)) out.push({ rowId: r.id, name: r.name, cell: c });
    });
    return out;
  }

  /* Which of dayCells()'s entries a reader takes, by the class name it has (107's "Class" box). The entry
     whose name is the same (letter case and spaces aside) wins; else the one whose name is part of
     `className` or has it as a part ("Period 3" for "Period 3 · World History"), the longest such name
     first; else null when there is more than one entry and no name matches, and the only entry when there
     is one. A reader with no class name passes '' and takes the first entry. */
  function pickRow(entries, className) {
    if (!Array.isArray(entries) || !entries.length) return null;
    var want = line(className, 200).toLowerCase();
    if (!want) return entries[0];
    var i, best = null;
    for (i = 0; i < entries.length; i++) if (line(entries[i].name, LIMITS.rowName).toLowerCase() === want) return entries[i];
    for (i = 0; i < entries.length; i++) {
      var n = line(entries[i].name, LIMITS.rowName).toLowerCase();
      if (n && (want.indexOf(n) >= 0 || n.indexOf(want) >= 0) && (!best || n.length > best.n.length)) best = { n: n, e: entries[i] };
    }
    if (best) return best.e;
    return entries.length === 1 ? entries[0] : null;
  }

  /* `activities` (one per line) as agenda items [{ t, min? }]: a bullet or a number in front of a line
     is dropped, and a trailing "(10 min)" or "- 10 minutes" becomes `min` (1 to 240). At most `max` items
     (default 8), each at most `maxLen` characters (default 140). Blank lines are dropped. */
  function activityItems(activities, max, maxLen) {
    var cap = typeof max === 'number' && max >= 0 ? max : 8, len = typeof maxLen === 'number' && maxLen > 0 ? maxLen : 140;
    var out = [];
    String(typeof activities === 'string' ? activities : '').split(/\r\n?|\n/).forEach(function (raw) {
      if (out.length >= cap) return;
      var t = line(raw.replace(/^\s*(?:[-*\u2022]\s+|\d{1,2}[.)]\s+)/, '').replace(/\*\*/g, ''), 400);
      if (!t) return;
      var min = 0, m = /^(.*?)\s*(?:\(\s*(\d{1,3})\s*(?:min|mins|minutes)\s*\)|[-\u2013\u2014:]\s*(\d{1,3})\s*(?:min|mins|minutes))$/i.exec(t);
      if (m && m[1]) {
        var n = parseInt(m[2] || m[3], 10);
        if (n >= 1 && n <= 240) { t = m[1]; min = n; }
      }
      var item = { t: t.slice(0, len) };
      if (min) item.min = min;
      out.push(item);
    });
    return out;
  }

  /* The week as a table for a CSV file: a header, then one line per row and day with
     something in it. */
  function weekTable(doc, monday) {
    var d = clean(doc);
    var dates = weekDates(monday);
    var out = [['Class', 'Day', 'Date'].concat(FIELDS.map(function (f) { return LABELS[f]; }))];
    d.rows.forEach(function (r) {
      DAYS.forEach(function (dow) {
        var c = cellAt(d, monday, r.id, dow);
        if (isEmptyCell(c)) return;
        out.push([r.name, DAY_NAMES[dow], dates[dow - 1]].concat(FIELDS.map(function (f) { return c[f]; })));
      });
    });
    return out;
  }

  var api = {
    LIMITS: LIMITS, FIELDS: FIELDS, LABELS: LABELS, DAYS: DAYS, DAY_NAMES: DAY_NAMES,
    isIso: isIso, addDays: addDays, dayOfWeek: dayOfWeek, mondayOf: mondayOf, isMonday: isMonday, localISO: localISO, weekDates: weekDates,
    blankCell: blankCell, cleanCell: cleanCell, isEmptyCell: isEmptyCell,
    blankWeek: blankWeek, cleanWeek: cleanWeek, isEmptyWeek: isEmptyWeek, cleanRows: cleanRows, prune: prune, clean: clean,
    newRowId: newRowId, cellAt: cellAt, setCell: setCell, copyWeek: copyWeek,
    planCourses: planCourses, rowCourse: rowCourse, planTopic: planTopic, fillFromPlan: fillFromPlan,
    dayCells: dayCells, pickRow: pickRow, activityItems: activityItems, weekTable: weekTable
  };
  root.LessonWeek = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
