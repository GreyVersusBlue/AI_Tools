/* alc-core.js — 123 Attendance & Lunch Count (AI-194, 2026-12-05).
   The pure half: no DOM, no storage, no clock (every date is passed in).
   Published as globalThis.AttendanceCore (the site's package is ESM, so a Node
   suite loads this file into a vm context, as td-core.test.mjs does).

   THE RECORD (stored by the page as `alc_v1`, student data)
     { v: 1, current: '<section name>',
       sections: { [name]: { rosterName, students: [{ id, name, kept?, ask?, gap? }],
                             days: { 'YYYY-MM-DD': { a: { [id]: 'P'|'A'|'T'|'E' },
                                                     l: { [id]: 'hot'|'cold'|'bag' } } } } } }
   `kept` (AI-499) is the day a student who is not on the roster was kept with the marks: not in class, not asked about
   again. An older build drops the field, and then the question comes once more. `ask` (AI-506): kept, and maybe the student with
   that id on the roster; the question stands. `gap`: with a reason to doubt it.
   A mark is a letter and never a free-text reason: no reason for an absence and
   no lunch note is kept anywhere (they are the sensitive part).

   TALLY RULES (totals())
     here    = P + T (a tardy student is in the room)
     absent  = A + E (excused is still not here)
     A student who is not on the roster (outOf) is not in class: not in these numbers, but in `apart` when marked.
     The marks from before the day of keeping count on their days, as they did then; `early` = how many of those wait for an
     answer (AI-506), and the student on the list whom they may be about is then not `unmarked` on that day.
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
     (ids), and never a student who was kept: that one is not in class. Returns the ids changed. */
  function markAllPresent(section, iso, skip) {
    var skipSet = {}; (skip || []).forEach(function (id) { skipSet[id] = true; });
    var changed = [];
    (section.students || []).forEach(function (s) {
      if (s.kept || skipSet[s.id] || markOf(section, iso, s.id)) return;
      setMark(section, iso, s.id, 'P'); changed.push(s.id);
    });
    return changed;
  }

  /* `out` = { off: outOf(), today }: who is not on the roster, and since when at the latest */
  function totals(section, iso, out_) {
    var off = out_ && out_.off || {}, today = out_ && out_.today || '';
    var out = { total: 0, P: 0, A: 0, T: 0, E: 0, unmarked: 0, here: 0, absent: 0,
                lunch: { hot: 0, cold: 0, bag: 0 }, noLunch: 0, apart: 0, early: 0 }, had = {};
    waiting(section, true).forEach(function (x) { if ((markOf(section, iso, x.id) || lunchOf(section, iso, x.id)) && section.students.some(function (s) { return s.id === x.id && iso < s.kept; })) { had[x.to.id] = true; out.early++; } });
    (section && section.students || []).forEach(function (s) {
      var m = markOf(section, iso, s.id), since = s.kept || (off[s.id] ? today : '');
      if (since && (iso >= since || !(m || lunchOf(section, iso, s.id)))) { if (m || lunchOf(section, iso, s.id)) { out.apart++; if (s.ask) out.wait = (out.wait || 0) + 1; } return; }
      if (had[s.id] && !m && !lunchOf(section, iso, s.id)) return;
      out.total++;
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
    var off = t.apart - (t.wait || 0);
    if (t.apart) s += '; not counted: ' + [off ? off + ' not on the roster' : '', t.wait ? t.wait + ' from before the update' : ''].filter(Boolean).join(', ');
    if (t.early) s += '; counted: ' + t.early + ' from before the update';
    return s;
  }

  /* Monday to Friday, one row per student: the letter per day ('' when unmarked)
     and how many of each. */
  /* WG02: the students a "While you were out" slip is for on `iso`: marked Absent or Excused that day,
     [{ id, name, mark }] sorted by name. An unmarked, Present or Tardy student is not listed, and a
     bad date, a missing section or a day nobody was marked gives []. A student who is not on the roster (kept, or in
     `off`) gets no slip. No reason is ever kept or returned. */
  function makeupList(section, iso, off) {
    if (!section || !Array.isArray(section.students) || !validIso(iso)) return [];
    var out = [];
    section.students.forEach(function (s) {
      var m = markOf(section, iso, s.id);
      if (s.kept || (off && off[s.id])) return;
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

  function week(section, mondayIso, out_) {
    var days = weekDays(mondayIso);
    var rows = (section && section.students || []).map(function (s) {
      var marks = days.map(function (d) { return markOf(section, d, s.id); });
      var count = function (k) { return marks.filter(function (m) { return m === k; }).length; };
      return { id: s.id, name: s.name, marks: marks, A: count('A'), T: count('T'), E: count('E') };
    });
    var dayTotals = days.map(function (d) { return totals(section, d, out_); });
    return { monday: days[0] || null, days: days, rows: rows, dayTotals: dayTotals };
  }
  /* off[id] === 'wait': a row of marks that wait says so in the name */
  function weekCsvRows(wk, off) {
    var head = ['Student'].concat(wk.days, ['Absent', 'Tardy', 'Excused']);
    var rows = [head];
    wk.rows.forEach(function (r) { rows.push([r.name + (off && off[r.id] === 'wait' ? ' (from before the update)' : '')].concat(r.marks, [r.A, r.T, r.E])); });
    return rows;
  }

  function nameKey(n) { return cleanName(n).toLowerCase(); }
  /* An id 123 made from a name, for a roster that had no ids yet (see rosterStudents in the page). */
  function isNameId(id) { return String(id).slice(0, 2) === 'n:'; }
  /* What one student holds in a section: { marks, lunches }. */
  function holds(section, sid) {
    var out = { marks: 0, lunches: 0 };
    Object.keys(section && isObj(section.days) ? section.days : {}).forEach(function (iso) {
      if (markOf(section, iso, sid)) out.marks++;
      if (lunchOf(section, iso, sid)) out.lunches++;
    });
    return out;
  }
  /* What bringing a section in line with a roster would do, WITHOUT doing it (AI-499). `list` is [{ id, name }].
     -> LeaveAsk.plan() (missing-work-tracker/leave-ask.js has the rule and the shape). A name that only ever had a name
     for an id and now has a real one is carried over when nothing is recorded; else see firstTime(). */
  function syncPlan(section, list) {
    var next = [], seen = {}, old = section.students || [];
    (list || []).slice(0, MAX_STUDENTS).forEach(function (s) {
      var id = s && typeof s.id === 'string' ? s.id : '', name = cleanName(s && s.name);
      if (!id || !name || seen[id]) return;
      seen[id] = true; next.push({ id: id, name: name });
    });
    var firstIds = !old.some(function (s) { return !s.kept && seen[s.id] && !isNameId(s.id); });
    return firstTime(root.LeaveAsk.plan({ old: old, next: next, held: function (id) { return holds(section, id); },
      firstIds: function (id) { return firstIds && isNameId(id); } }), old, function (id) { return !isNameId(id); }, MAX_STUDENTS);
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
      var held = holds(section, s.id);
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
  /* Bring a section's student list in line with the roster's. NO MARK IS DROPPED OR GIVEN TO ANOTHER NAME UNLESS `answer`
     SAYS SO (LeaveAsk.settle has its shape): who is not on the roster and holds something is kept, after the roster's own,
     under an id no other student has. `today` is written beside each one newly kept.
     Returns { added, removed, kept: [names], moved: [pairs], left: [names] }, or { full: true } and nothing changed. */
  function syncStudents(section, list, answer, today) {
    var plan = syncPlan(section, list), r = root.LeaveAsk.settle(plan, answer, validIso(today) ? today : '2000-01-01', MAX_STUDENTS);
    if (r.full) return { full: true, added: 0, removed: 0, kept: [], moved: [], left: [] };
    markAsk(section.students, plan, r, answer);
    section.students = r.students;
    Object.keys(section.days || {}).forEach(function (iso) {
      var d = section.days[iso];
      if (!isObj(d.a)) d.a = {};
      if (!isObj(d.l)) d.l = {};
      root.LeaveAsk.shift(d.a, r); root.LeaveAsk.shift(d.l, r);
      dropEmptyDay(section, iso);
    });
    pinAsk(section);
    return { added: Math.max(0, plan.added - Object.keys(plan.carry).length - plan.first.length - r.moved.filter(function (x) { return x.to.id !== x.id; }).length), removed: r.drop.length,
      kept: r.kept.map(function (s) { return s.name; }), moved: r.moved, left: r.removed.map(function (s) { return s.name; }) };
  }
  /* All a student holds, as text: what LeaveAsk.seal() compares. */
  function record(section, sid) {
    return Object.keys(section.days || {}).sort().map(function (iso) { return iso + markOf(section, iso, sid) + '/' + lunchOf(section, iso, sid); })
      .filter(function (x) { return x.length > 11; }).join(' ');
  }
  /* Who in a section is not on its roster now: { id: 'off' }, or 'back' for one who was kept and whose id is on the roster
     again (until the class is updated). {} when the roster has nobody, but for the kept. A name that is on the roster
     under another id counts as off it only when that roster student is in the section too. */
  function outOf(section, list) {
    var ids = {}, names = {}, here = {}, out = {};
    (list || []).forEach(function (s) { ids[s.id] = true; names['=' + nameKey(s.name)] = true; });
    if (!section) return out;
    section.students.forEach(function (s) { if (ids[s.id] && !s.kept) here['=' + nameKey(s.name)] = true; });
    section.students.forEach(function (s) {
      var k = '=' + nameKey(s.name);
      if (s.kept) out[s.id] = ids[s.id] ? 'back' : 'off';
      else if (Object.keys(ids).length && !ids[s.id] && (!names[k] || here[k])) out[s.id] = 'off';
    });
    return out;
  }
  /* One student's records as LeaveAsk.join() takes them: { marks: { day: letter }, lunches: { day: choice } } */
  function slots(section, sid) {
    var out = { marks: {}, lunches: {} };
    Object.keys(section.days || {}).sort().forEach(function (iso) {
      var m = markOf(section, iso, sid), l = lunchOf(section, iso, sid);
      if (m) out.marks[iso] = m;
      if (l) out.lunches[iso] = l;
    });
    return out;
  }
  /* 'Same student as...' (AI-501): what giving everything of `from`, who is not on the roster, to `to` would do. Where both
     have a mark or a lunch for a day, those of `to` stay, or with `other` those of `from`; a day marked absent has no lunch. */
  function joinPlan(section, from, to, other) {
    return root.LeaveAsk.join(slots(section, from), slots(section, to), { other: !!other, away: function (m) { return m === 'A' || m === 'E'; } });
  }
  /* The same, done: `from` is off the list. Only ever on the teacher's answer. */
  function joinStudents(section, from, to, other) {
    var p = joinPlan(section, from, to, other);
    removeStudent(section, from);
    Object.keys(section.days || {}).forEach(function (iso) { var d = dayOf(section, iso, false); delete d.a[to]; delete d.l[to]; });
    Object.keys(p.to.marks).forEach(function (iso) { dayOf(section, iso, true).a[to] = p.to.marks[iso]; });
    Object.keys(p.to.lunches).forEach(function (iso) { dayOf(section, iso, true).l[to] = p.to.lunches[iso]; });
    Object.keys(section.days || {}).forEach(function (iso) { dropEmptyDay(section, iso); });
    return p;
  }
  /* One student off the list with every mark: only ever on the teacher's answer. */
  function removeStudent(section, sid) {
    section.students = section.students.filter(function (s) { return s.id !== sid; });
    Object.keys(section.days || {}).forEach(function (iso) {
      var d = dayOf(section, iso, false);
      if (d) { delete d.a[sid]; delete d.l[sid]; dropEmptyDay(section, iso); }
    });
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
        var one = { id: id, name: n };
        if (validIso(s.kept)) { one.kept = s.kept; if (typeof s.ask === 'string' && s.ask) { one.ask = s.ask.slice(0, 64); if (s.gap) one.gap = true; } }
        ids[id] = true; sec.students.push(one);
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
    syncPlan: syncPlan, syncStudents: syncStudents, waiting: waiting, answerWaiting: answerWaiting, outOf: outOf, record: record, slots: slots, joinPlan: joinPlan, joinStudents: joinStudents, removeStudent: removeStudent, holds: holds, prune: prune
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
