/* student-snapshot.js — StudentSnapshot: readers over other tools' keys (WG04 made it; WG01 part a extends it).
   Pure: no DOM, no storage, no clock of its own. The caller passes a reader and a date, and nothing is ever
   written, so this is safe to load anywhere. Nothing here holds a reference into the caller's store: every
   value returned is a fresh string, number or array.

   WHO MAY CALL WHAT (a privacy line, not a style note)
     attention()            COUNTS ONLY. It returns four numbers (one may be null) and never a name, an id or a
                            class name, so a panel built on it can sit on a projector. 010 uses it.
     readers.*, collect()   ONE NAMED STUDENT. They return that student's own rows (dates, titles, outcomes),
                            so they are for the student snapshot (006's card and its printed sheet, and the same sheet
                            for each booked slot of 153, _shared/snapshot-sheet.js) and for nothing else. Never 010, never 087's class screen, never a share link, an
                            export, a handoff or a URL.

   API

     StudentSnapshot.attention(ctx) -> { absentToday, missing2plus, followUpsDue, passesOver }

       ctx = { read(key), today, now?, StudentFlags? }
         read(key)     the stored value parsed from JSON (or null) for a key; the Store envelope { v, data } or
                       the bare document are both fine; a missing, junk or throwing key counts as nothing.
         today         'YYYY-MM-DD', the teacher's local date (default: today by the machine's clock).
         now           milliseconds, for "minutes out" on a pass still out (default Date.now()).
         StudentFlags  _shared/student-flags.js's object (default: the global one).

       absentToday   students flagged absent today in crh_flags_v1 (006 sets it).
       missing2plus  students in class with 2 or more "M" marks in one 124 section (mwt_v1), counted per section. Not in
                     class (AI-501): one who was kept there after leaving the roster (`kept`), and one who is not on the
                     section's roster now, by the rule of 124's own "Not on the roster" (MissingWork.outOf). np_rosters
                     and crh_students_v1 are read for that, and only when a section names a roster.
       followUpsDue  null while no pcl_entries_v1 entry carries a follow-up date (068 not used that way yet);
                     otherwise entries with followUp <= today and not followDone.
       passesOver    001 hall passes (hall-pass-log-sections) that ran past their destination's overtime today:
                     today's log rows (durationMin) plus the passes still out (minutes out so far). A pass to a
                     destination with no overtime counts as never over.

       A reader that finds nothing gives 0 (followUpsDue: null), never an error.

     StudentSnapshot.readers.{ flags, attendance, missing, contacts, points, passes, reading, awards, fitness }(ctx, who) -> result
     StudentSnapshot.collect(ctx, who) -> the nine results, in that order (each key is read once)
     StudentSnapshot.rangeFor(kind, today) -> { from, to } | null | { error: 'range' }   kind '30d' | 'year' | 'all'
                    'all' is null (every date). An unknown kind or a today that is not a real date is the MARKED ERROR
                    { error: 'range', from: null, to: null }, which every reader refuses; it is never "all dates".
     StudentSnapshot.normName(s)    the same function as Roster.normKey (_shared/roster.js)

       ctx = { read(key), today, range, maxRows?, include? }
         maxRows { attendance, contacts }  raises the rows returned beyond the default 10 and 5 (never lowers; total is unchanged)
         include { attendance: { key: true }, missing: {...}, contacts: {...}, points: {...}, ... }  for the SHEET: the groups the teacher ticked ('These are
                        about <name>'), by the key each has in result.groups. A ticked group is counted with the rest. For contacts, and for
                        points, passes, reading, awards and fitness, nothing else is: with include (even {}) the result holds only what is ticked. Without include it is the teacher's
                        screen. What is ticked is the caller's, for one student and one print; nothing here keeps it.
         range   null / undefined = every date; { from, to } = 'YYYY-MM-DD' text, both ends included, either
                 end may be null (open). A range with an end that is not a real date, or the marked error, makes
                 the reader give an empty result whose note says so (never "all dates" by accident).
       who = { id, name, preferred, rosterName }   the roster record of one student, as Roster.getStudents gives it, and
                 the np_rosters name of the class they are on. A '' or missing id: found by name only.

       WHOSE RECORD IS IT (one strict rule, nothing inferred from class lists that look alike; where the data cannot say, the teacher does:
       fix pass 4)

         HIS NAME   = the full or the preferred name 006 has for him NOW, compared with normName (case and spaces
                      do not matter; accents and punctuation do).
         EARLIER    = a name that the teacher said in 006 is the same student's (ticked at the Save there; LeaveAsk.hub, AI-513), and that is
                      ALONE, as his name of now is. It counts only where his ID stands beside it: a list of 123, 124, 008, 001 or 033 (of his class, with
                      no entry of its own under his name of now), 068's map. There it is taken for HIS NAME, and it holds nothing else
                      back. A name alone (060, 042, a typed list) never counts by it.
         ALONE      = nobody else, past or present, has that name (in either word order, 'Ek, Tom' = 'Tom Ek') as a full
                      or preferred name: no other id and no second row in any roster, record, orphan or archive of 006, in
                      any 123 or 124 list, in 068's map, or beside a name in a list of 008, 001 or 033; no typed name in a 123 / 124 list
                      of another class, or of no class; NO RECORD under it in a list of 008, 001, 033 or 060 of another class, or of
                      no class; not twice in one list; and nobody KEPT APART under it: 'Tom Ek (earlier)' in 001, 008, 033 or 013, a name one
                      of these or 123 / 124 keeps off the roster. (The class of a list of 008, 001 or 033 is the roster last loaded into
                      it, that of 060 the name of its class. A list with nothing under the name casts no doubt by the name: else every child of a
                      class typed by hand is held. An id beside it that is not his does, for the five of part c.)
                      In the very list where the earlier one was kept apart the name is the new child's.
         LINKED     = the names and ids that what is stored ties to him, followed to the end: his id, his two names (in either
                      word order), every name that 006, a 123 / 124 list, 068's map or a list of 008, 001 or 033 has under a linked id, every id
                      that has a linked name there, and a row of 123 or 124 that waits for the answer whether it is he (`ask`, AI-506). Two namesakes are linked: nobody can say whose is whose.

         what is stored                                                        | what becomes of it
         ----------------------------------------------------------------------+------------------------------------
         123, 124: marks under his id, HIS NAME beside it in that list         | COUNTED (any section, by id)
         123, 124: a typed name ('n:tom ek', 's1'), HIS NAME, a list of his    | COUNTED when the name is ALONE
                   own class (a class made in the Name Picker has no ids)      |   ('Matched by name'), else HELD
         068: an entry whose own id carries his id, HIS NAME on it             | COUNTED (by id), printed only when ticked
         068: an entry with a name only (all that 068 writes itself), HIS NAME | COUNTED when the name is ALONE, else HELD;
                                                                               |   either way printed only when ticked
         008, 001, 033: a record under HIS NAME, in a list of his class; 060:  | COUNTED when the name is ALONE and (008, 001,
                   the same; 042: an award under HIS NAME                      |   033) his id has no other name anywhere, not even
                                                                               |   in 123 / 124's 'k1-<id>' or 068's 'was:<id>';
                                                                               |   else HELD. Either way printed only when ticked
         his id with another name beside it (renamed, or the row typed over),  | HELD, until 123, 124 or 068 has the
           and not an EARLIER one                                              |   new name
         123, 124: marks that wait for the teacher's answer (`kept` with `ask`)| HELD for the student they may be, and it is said
                                                                               |   where to answer; nobody else is in doubt by them
         anything else under a LINKED id or name: a namesake, a copy or merged | HELD
                   class, a class made again, an old name, a list of no class  |
         any of these with every date outside the range                        | neither (an undated one is in range)
         a list of his own class holds a name that is on no roster, and he is  | neither: leftNote, on the screen only
                   not in that list (a rename that gave a new id, or a child   |   (as often a new child beside one
                   who left)                                                   |   who left)
         no name and no id in common                                           | neither: nothing stored links them
         a late item with no due date, under a range; an excused item (124)    | neither (never a count here)

       ASKED: 123 and 124 print what is COUNTED; what is HELD the screen lists, one group for each list and stored id (contacts: name,
       class and id), and the teacher may tick a group: 'These are about <name>. Print them too.' 068 goes by name, so FAMILY CONTACTS NEVER
       PRINT UNASKED, counted or held: each group has its tick. At most four groups of a source are offered (moreGroups: how many are not). What is not ticked is
       said: heldCount > 0, and the sheet prints one neutral line under the numbers of what is proved or ticked (alone when nothing is).
       THE FIVE (part c) KEEP EVERY RECORD UNDER A NAME. An id stands beside a name in 008, 001 and 033 (idNames), and proves nothing about the
       records: Roster.trackRenames writes it for whatever name is in the box, with the id of the list's own class or else of the FIRST class that
       has the name; it stays there when another class is loaded; and until AI-504 (v1099) the three tools carried the records to whatever
       new name 006 gave the id, without a question (they ask now, but what was moved before is stored so). So an id makes nothing COUNTED: it says 'Matched by
       name' or not, and it casts doubt.
       AN ANSWER IN ONE TOOL PROVES NOTHING ABOUT ANOTHER TOOL'S RECORDS (AI-503 fix pass 2). 'The same student' in 008 is said of what stands in 008, often the new
       child's own point; the award and the test result of the earlier one are not in the question. So no answer is read here, and none is written down for this
       module. The price: a child who left and came back has two ids beside his name in 008, 001 and 033, and is held in the five, contacts and typed names.
       A LIST OF NO CLASS IS NOT TAKEN FOR THE CLASS WHOSE NAMES IT HAS (tried and dropped, AI-503): a list typed by hand in 008, Tom Ek leaves, a new
       Tom Ek comes, nobody opens 008: every name of the list is on the class, and the points are the other child's. Nothing of the five prints unasked, and paper has only the short form (_shared/snapshot-tools.js).
       LIMITS, where the tools themselves no longer tell two children apart and nobody is asked here (any store that still has the old name
       makes the five HELD):
         - 123, 124 and 068 ask before a record goes to a new name or a new id (AI-499), and 123 and 124 have a way back (AI-501). What the
           teacher answered there ('the same student: move the marks') is taken as it stands;
         - between two updates of 123 or 124, a child typed over a row and then given the very name of the row's first child: same id, same name;
         - 008, 001 and 033: a child typed over a row of 006, and 'the same student' pressed there by mistake: the records stand under the new name with the
           row's own id. HELD only while another tool, or a line kept apart, still has the old name;
         - 008, 001 and 033: a list typed by hand takes up a class (Load) without a question about a name that nobody else has; if its first owner had left, the
           records are the new child's from then on. The sentence that names Load says 'if ... no student in it was replaced by another with the same name', and so does the one for a class of 060;
         - a new name in 006's text list gives a new id: what stands under the old name is mentioned only while a list of the class still has that name (leftNote);
         - the only trace of the other child is a name with nothing under it, in a list without ids;
         - a class of 124 loaded from one class of 006 and then typed over with the names of another keeps the first class's ids for the names
           both have;
         - names of another class typed into a list of his class, when that class is nowhere on this machine;
         - a typed name whose first owner left no trace anywhere.

       result = { source, tool, label, href, matchedBy, ambiguous, range, note, summary, columns, rows, total,
                  teacherOnly, ...extra }
         source     'flags' | 'attendance' | 'missing' | 'contacts' | 'points' | 'passes' | 'reading' | 'awards' | 'fitness'
         tool       '006' | '123' | '124' | '068' | '008' | '001' | '033' | '042' | '060'      label  the heading        href  the tool's page file name
         matchedBy  'id' | 'name' | null. 'name': something counted hangs on the name alone. null: nothing counted.
         groups     (all but flags) what the teacher may tick: [{ key, counted, head, n, columns, rows, total }], at most 4. head: how many, under
                    which name and class, as stored. counted: true for the contacts the rule counts. Screen only.
                    A held one may have why: what clears the warning, a line ('\n') for each reason, and only when EVERY reason can be cleared ('The Contact Log still
                    has Tomas Ek. Load the roster there.', a list of no class, a class with another name in 060, 123 or 124, marks that wait for an answer). A namesake, a
                    name kept apart and two ids beside a name cannot be: no why, the general warning alone. sure: true when 068's question is the only reason
                    (the four): the sentence then takes the place of the general warning.
         moreGroups how many more there are, that are not offered
         heldCount  (123, 124, 068) how many lists or entries are HELD and not ticked (contacts with include: all that is not ticked). Absent
                    (an error result): treat it as held.
         included   how many groups were ticked        asked  (068) true when include was given: only such a result may be printed
         ambiguous  heldCount > 0
         leftNote   (123, 124; 008, 001, 033, 060, 042) the sentence on a name left in the list of the class (the table); for 042 the awards under such a name. Screen only.
         range      text saying what dates were used ('All dates', 'From 2026-11-27 to 2026-12-25'), or '' for flags
         note       plain sentences that name nobody: NOTHING ('Nothing was found under this name for these dates.'; '' when something is held), the
                    200 days, no assignment entered, a range not understood.
         summary    [[label, value], ...] strings. EMPTY, never zeros, when nothing is counted.
         columns    the names of the cells of a row (['Date', 'Mark', 'Section'] ...), [] for flags
         rows       [[...], ...] strings, capped (below)      total  how many rows there were before the cap
         teacherOnly  true for flags: for the teacher's own screen, not for a sheet a family sees
         noteTeacherOnly  true when something is held or leftNote is not ''
         sectionCount  (123, 124) how many sections the numbers come from; summary labels carry '<section>: ' when it is more than one.
                    124 with no assignment at all in the dates says NO_ASSIGNMENTS in its note and has an empty summary.
         attendance rows [date, 'Absent' | 'Tardy' | 'Excused', section], the last 10 non-present days, newest first.
                    Excused is its own count and is never called absent. 123 keeps only the last 200 days (the
                    number is read in the suite from 123's own code): when the range starts before the oldest day
                    kept and the store reaches back to the limit, counts start on the cutoff, and note and range say so.
         missing    rows [title, due date or 'No due date', section], missing items by due date. A missing item with no
                    due date stays under any range; a LATE item with no due date is counted only for all dates.
         contacts   rows [date, method, reason, outcome], the last 5 in the range, newest first, outcome cut at
                    120 characters (whole characters) plus an ellipsis. followUpsDue (a number, or null
                    when no counted entry carries a follow-up date; not limited by the range).
         flags      by id only.
         points, passes, reading, awards, fitness (part c)
                    summary pairs have a third item, 'paper' or 'screen': only the first may print; a fourth is the label it has on paper. boardLeft
                    (008): true when points without a date are left out of the printed total, which the sheet then says. groups[]: also short (for the closed fold)
                    and summary; ONE group for all that is counted (key '["his"]', head ''), then one for each held list and name.
                    heldCount: the groups that are not counted (with include: not ticked). keptFrom: the oldest day still there, when the tool
                    has dropped older ones (008: 90 filed days, 001: 200, and 300 passes of a day never filed, 042: 600 awards) and the range
                    starts before it. failed: true when the store could not be read. rows: at most 10.
                    Never in a result: a pass's destination, the behavior or note of a point, an award's reason, a book title, a conference note.
                    What has no date is said and never put into a number for a range: 008's points on the board (not filed under a day), 033's
                    finished books, everything in 060. */
(function (root) {
  'use strict';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isIso(s) {
    if (typeof s !== 'string' || s.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    return m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 ? (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28) : m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31);
  }
  function safeRead(ctx, key) { try { return ctx.read(key); } catch (e) { return null; } }
  function localIso(ms) {
    var d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  function absentToday(ctx, today) {
    var SF = ctx.StudentFlags || root.StudentFlags;
    if (!SF || typeof SF.counts !== 'function') return 0;
    try { return SF.counts(safeRead(ctx, 'crh_flags_v1'), today).absent || 0; } catch (e) { return 0; }
  }

  /* { id: true } for the students of a 124 section who are not in class: MissingWork.outOf()'s rule. */
  function notInClass(ctx, s) {
    var out = {}, ids = {}, names = {}, here = {}, any = false;
    var all = s.rosterName ? safeRead(ctx, 'np_rosters') : null, list = isObj(all) && own(all, s.rosterName) && Array.isArray(all[s.rosterName]) ? all[s.rosterName] : [];
    var recs = list.length ? safeRead(ctx, 'crh_students_v1') : null, cls = isObj(recs) && isObj(recs.rosters) && own(recs.rosters, s.rosterName) ? recs.rosters[s.rosterName] : null;
    list.forEach(function (n) { if (normName(n)) { names['=' + normName(n)] = true; any = true; } });
    (isObj(cls) && Array.isArray(cls.students) ? cls.students : []).forEach(function (r) { if (isObj(r) && typeof r.id === 'string' && own(names, '=' + normName(r.name))) ids['=' + r.id] = true; });
    var pupils = s.students.filter(function (st) { return isObj(st) && typeof st.id === 'string' && st.id; });
    pupils.forEach(function (st) { if (own(ids, '=' + st.id) && !st.kept) here['=' + normName(st.name)] = true; });
    pupils.forEach(function (st) {
      var k = '=' + normName(st.name);
      if (st.kept || (any && !own(ids, '=' + st.id) && (!own(names, k) || own(here, k)))) out[st.id] = true;
    });
    return out;
  }
  /* AI-506: marks that wait in 124 for the teacher's answer (`kept` with `ask`, the student they may be). Until then they count together
     with those of that student: a number and no name, so nobody is given them, and "Nothing needs attention" is not said over them.
     -> { waiting id: the id it counts under }, which is then in `live`; null when nobody waits */
  function waitFor(s, live) {
    var at = null;
    s.students.forEach(function (st) {
      if (!isObj(st) || typeof st.id !== 'string' || !st.id || !st.kept || typeof st.ask !== 'string' || !st.ask) return;
      if (!s.students.some(function (x) { return isObj(x) && !x.kept && (x.id === st.ask || normName(x.name) === normName(st.name)); })) return;
      at = at || {}; at[st.id] = own(live, st.ask) ? st.ask : st.id; live[at[st.id]] = 0;
    });
    return at;
  }
  function together(row, at) {
    var out = {};
    Object.keys(row).forEach(function (sid) { var id = own(at, sid) ? at[sid] : sid; if (row[sid] === 'M' || !own(out, id)) out[id] = row[sid]; });
    return out;
  }
  function missing2plus(ctx) {
    var raw = safeRead(ctx, 'mwt_v1');
    var doc = isObj(raw) && isObj(raw.sections) ? raw : (isObj(raw) && isObj(raw.data) ? raw.data : null);
    if (!isObj(doc) || !isObj(doc.sections)) return 0;
    var n = 0;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !Array.isArray(s.assignments) || !isObj(s.cells)) return;
      var live = {};
      var out = notInClass(ctx, s);
      s.students.forEach(function (st) { if (isObj(st) && typeof st.id === 'string' && st.id && !own(out, st.id)) live[st.id] = 0; });
      var at = waitFor(s, live);
      s.assignments.forEach(function (a) {
        if (!isObj(a) || typeof a.id !== 'string' || !own(s.cells, a.id) || !isObj(s.cells[a.id])) return;
        var row = s.cells[a.id];
        if (at) row = together(row, at);
        Object.keys(row).forEach(function (sid) { if (row[sid] === 'M' && own(live, sid)) live[sid]++; });
      });
      Object.keys(live).forEach(function (sid) { if (live[sid] >= 2) n++; });
    });
    return n;
  }

  function followUpsDue(ctx, today) {
    var raw = safeRead(ctx, 'pcl_entries_v1');
    var list = Array.isArray(raw) ? raw : (isObj(raw) && Array.isArray(raw.data) ? raw.data : []);
    var any = false, due = 0;
    list.forEach(function (e) {
      if (!isObj(e) || !isIso(e.followUp)) return;
      any = true;
      if (e.followUp <= today && e.followDone !== true) due++;
    });
    return any ? due : null;
  }

  function passesOver(ctx, today) {
    var raw = safeRead(ctx, 'hall-pass-log-sections');
    if (!isObj(raw) || !isObj(raw.sets)) return 0;
    var now = num(ctx.now) !== null ? ctx.now : Date.now();
    var n = 0;
    Object.keys(raw.sets).forEach(function (name) {
      var s = raw.sets[name];
      if (!isObj(s)) return;
      var limit = {};
      (Array.isArray(s.destinations) ? s.destinations : []).forEach(function (d) {
        if (isObj(d) && typeof d.id === 'string' && num(d.overtimeMin) !== null && d.overtimeMin > 0) limit[d.id] = d.overtimeMin;
      });
      (Array.isArray(s.log) ? s.log : []).forEach(function (r) {
        if (!isObj(r) || num(r.outMs) === null || localIso(r.outMs) !== today) return;
        if (own(limit, r.destId) && num(r.durationMin) !== null && r.durationMin >= limit[r.destId]) n++;
      });
      (Array.isArray(s.outNow) ? s.outNow : []).forEach(function (o) {
        if (!isObj(o) || num(o.outMs) === null || !own(limit, o.destId)) return;
        if (Math.max(0, Math.round((now - o.outMs) / 60000)) >= limit[o.destId]) n++;
      });
    });
    return n;
  }

  function attention(ctx) {
    if (!isObj(ctx) || typeof ctx.read !== 'function') return { absentToday: 0, missing2plus: 0, followUpsDue: null, passesOver: 0 };
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now());
    return {
      absentToday: absentToday(ctx, today),
      missing2plus: missing2plus(ctx),
      followUpsDue: followUpsDue(ctx, today),
      passesOver: passesOver(ctx, today)
    };
  }

  /* ===== WG01 part a: readers for ONE named student (006's snapshot only; see the header) ===== */

  var MAX_TEXT = 120, MAX_ID = 64;

  function normName(s) { return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().toLowerCase() : ''; }
  function plain(s) { return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''; }
  function unwrap(raw) {
    return isObj(raw) && typeof raw.v === 'number' && own(raw, 'data') ? raw.data : raw;
  }
  function readDoc(ctx, key) {      // one collect() call reads each key once
    if (!during) return unwrap(safeRead(ctx, key));
    var docs = during.docs || (during.docs = Object.create(null));
    return key in docs ? docs[key] : (docs[key] = unwrap(safeRead(ctx, key)));
  }

  /* Cut to `max` whole characters (a surrogate pair or an accent is never split), then an ellipsis. */
  function cut(s, max) {
    var t = plain(s), parts;
    if (t.length <= max) return t;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      try {
        parts = [];
        var it = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)[Symbol.iterator](), r;
        while (!(r = it.next()).done) { parts.push(r.value.segment); if (parts.length > max) break; }
      } catch (e) { parts = null; }
    }
    if (!parts) parts = Array.from(t);
    return parts.length <= max ? t : parts.slice(0, max).join('') + '\u2026';
  }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  function addDays(iso, n) {
    var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + n * 86400000);
    var m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  /* '30d' = the 30 days ending today (today included); 'year' = the school year, Aug 1 to Jul 31; 'all' = null.
     A kind that is not one of the three, or a today that is not a real date, gives a MARKED ERROR
     { error: 'range', from: null, to: null }, which every reader refuses (never "all dates" by accident). */
  function rangeFor(kind, today) {
    var bad = { error: 'range', from: null, to: null };
    if (kind !== '30d' && kind !== 'year' && kind !== 'all') return bad;
    if (kind === 'all') return null;
    if (!isIso(today)) return bad;
    if (kind === '30d') return { from: addDays(today, -29), to: today };
    var y = +today.slice(0, 4), m = +today.slice(5, 7), s = m >= 8 ? y : y - 1;
    return { from: s + '-08-01', to: (s + 1) + '-07-31' };
  }
  /* The range as the reader uses it: { ok, from, to } with null for an open end. */
  function readRange(r) {
    if (r === null || r === undefined) return { ok: true, from: null, to: null };
    if (!isObj(r) || own(r, 'error')) return { ok: false };
    var f = r.from === null || r.from === undefined ? null : r.from;
    var t = r.to === null || r.to === undefined ? null : r.to;
    if ((f !== null && !isIso(f)) || (t !== null && !isIso(t))) return { ok: false };
    return { ok: true, from: f, to: t };
  }
  function rangeText(rg) {
    if (rg.from === null && rg.to === null) return 'All dates';
    if (rg.from !== null && rg.to !== null) return 'From ' + rg.from + ' to ' + rg.to;
    return rg.from !== null ? 'From ' + rg.from + ' on' : 'Up to ' + rg.to;
  }
  function inRange(rg, d) { return isIso(d) && (rg.from === null || d >= rg.from) && (rg.to === null || d <= rg.to); }

  /* 123 prunes any day older than today - 200 days when its page opens (alc-core prune(), KEEP_DAYS in 123's page);
     the suite pins this number to those two. */
  var ALC_KEEP_DAYS = 200;
  var NO_ASSIGNMENTS = 'No assignments were found under this name for these dates.';
  var NOTHING = 'Nothing was found under this name for these dates.';

  var SOURCES = {
    flags:      { tool: '006', label: 'Flags',               href: '006-class-roster-hub.html',     columns: [] },
    attendance: { tool: '123', label: 'Attendance',          href: '123-attendance-lunch-count.html', columns: ['Date', 'Mark', 'Section'] },
    missing:    { tool: '124', label: 'Missing work',        href: '124-missing-work-tracker.html', columns: ['Assignment', 'Due', 'Section'] },
    contacts:   { tool: '068', label: 'Family contacts',     href: '068-parent-contact-log.html',   columns: ['Date', 'Method', 'Reason', 'Outcome'] },
    points:     { tool: '008', label: 'Points',              href: '008-behavior-points-tracker.html', columns: ['Date', 'Points', 'Positive', 'Negative', 'List'] },
    passes:     { tool: '001', label: 'Hall passes',         href: '001-hall-pass-log.html',        columns: ['Date', 'Minutes', 'List'] },
    reading:    { tool: '033', label: 'Reading log',         href: '033-ssr-log-tracker.html',      columns: ['Date', 'Minutes', 'List'] },
    awards:     { tool: '042', label: 'Awards',              href: '042-certificate-award-maker.html', columns: ['Date', 'Award'] },
    fitness:    { tool: '060', label: 'Fitness results',     href: '060-fitness-skill-assessment-tracker.html', columns: ['Test', 'Pre-test', 'Post-test', 'List'] }
  };
  function blankBase(source, rangeStr, note) {
    var s = SOURCES[source];
    return { source: source, tool: s.tool, label: s.label, href: s.href, matchedBy: null, ambiguous: false,
             range: rangeStr || '', note: note || '', summary: [], columns: s.columns.slice(), rows: [], total: 0,
             teacherOnly: source === 'flags', noteTeacherOnly: false };
  }
  function blankResult(source, rangeStr, note) {
    var r = blankBase(source, rangeStr, note);
    if (source === 'contacts') r.followUpsDue = null;
    return r;
  }
  function noData(source, rangeStr) {
    return blankResult(source, rangeStr, NOTHING);
  }
  function badRange(source) {
    return blankResult(source, '', 'The date range was not understood, so nothing is shown from ' + SOURCES[source].label + '.');
  }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* A name in any word order, as 006 itself pairs 'Ek, Tom' with 'Tom Ek' (Roster.tokenKey): used for DOUBT only (who else
     has the name, what is held), never to count a record. */
  function tok(s) {
    var had = during && typeof s === 'string' ? during.tok || (during.tok = Object.create(null)) : null;      // a name stands in thousands of rows: worked out once in a collect() call
    if (had && s in had) return had[s];
    var n = normName(s), t = n.replace(/[.,;]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ') || n;
    if (had) had[s] = t;
    return t;
  }
  /* who, cleaned: strings only; id '' when there is none. names { normalized: true }: the full and the preferred name */
  function cleanWho(who) {
    if (!isObj(who)) return null;
    var id = typeof who.id === 'string' && who.id.length <= MAX_ID ? who.id : '', names = Object.create(null);
    [who.name, who.preferred].forEach(function (n) { if (normName(n)) names[normName(n)] = true; });
    if (!id && !normName(who.name)) return null;
    return { id: id, nameKey: normName(who.name), names: names, rosterName: plain(who.rosterName), display: plain(who.name) };
  }
  /* An id that stands for a name (123's 'n:<name>', 124's 's1', or none), not for a student of 006's roster. */
  function nameKeyedId(id) { return typeof id !== 'string' || id === '' || id.slice(0, 2) === 'n:' || /^s\d{1,6}$/.test(id); }
  function realId(id) { return nameKeyedId(id) ? '' : id; }
  function arr(v) { return Array.isArray(v) ? v : []; }

  /* Everyone the machine knows, one row per place a name stands: { id ('' = none), t, p (the same for the preferred name, or
     ''), cls, at: 'roster' | 'record' (off the class, or a class that is gone) | 'list' | 'map' }, and `on` { class: { t: how often } }. */
  function everyone(ctx) {
    var out = { rows: [], on: Object.create(null) }, earlierOf = root.NameRecords.earlierOf;
    function add(id, name, pref, cls, at, more) { if (tok(name) || tok(pref)) out.rows.push(Object.assign({ id: realId(id), t: tok(name), p: tok(pref), cls: plain(cls), at: at, name: plain(name) }, more)); }
    var np = readDoc(ctx, 'np_rosters'), cr = readDoc(ctx, 'crh_students_v1'), lists = isObj(np) ? np : {}, recs = isObj(cr) && isObj(cr.rosters) ? cr.rosters : {};
    Object.keys(recs).forEach(function (r) {
      if (!isObj(recs[r])) return;
      var live = isObj(np) ? {} : null;
      if (live) arr(lists[r]).forEach(function (n) { live[tok(n)] = true; });
      arr(recs[r].students).forEach(function (st) { if (isObj(st)) add(st.id, st.name, st.preferred, r, !live || own(live, tok(st.name)) ? 'roster' : 'record'); });
      arr(recs[r].orphans).forEach(function (st) { if (isObj(st)) add(st.id, st.name, st.preferred, r, 'record'); });
    });
    var had = Object.create(null);
    out.rows.forEach(function (x) { if (x.at === 'roster') { had[x.cls + '\u0001' + x.t] = true; if (!isObj(np)) count(x.cls, x.t); } });
    function count(cls, t) { var c = out.on[cls] || (out.on[cls] = Object.create(null)); c[t] = (c[t] || 0) + 1; }
    Object.keys(lists).forEach(function (r) {
      arr(lists[r]).forEach(function (n) {
        if (!tok(n)) return;
        count(plain(r), tok(n));
        if (!had[plain(r) + '\u0001' + tok(n)]) add('', n, '', r, 'roster');     // on the class, no record yet
      });
    });
    var arch = readDoc(ctx, 'crh_archived_students'), old = readDoc(ctx, 'crh_archive_v1');
    if (isObj(arch)) Object.keys(arch).forEach(function (r) { arr(arch[r]).forEach(function (n) { add('', n, '', r, 'record'); }); });
    function snap(x) {
      if (!isObj(x)) return;
      arr(x.students).forEach(function (st) { if (isObj(st)) add(st.id, st.name, st.preferred, x.name, 'record'); });
      var has = Object.create(null);
      arr(x.students).forEach(function (st) { if (isObj(st)) has[tok(st.name)] = true; });
      arr(x.names).concat(arr(x.archivedStudents)).forEach(function (n) { if (!has[tok(n)]) add('', n, '', x.name, 'record'); });
      arr(x.rosters).forEach(snap);          // a year of an older version: rosters inside
    }
    if (isObj(old)) { arr(old.rosters).forEach(snap); arr(old.years).forEach(snap); }
    ['alc_v1', 'mwt_v1'].forEach(function (key) {
      var doc = readDoc(ctx, key);
      if (isObj(doc) && isObj(doc.sections)) Object.keys(doc.sections).forEach(function (name) {
        var s = doc.sections[name], twice = Object.create(null);
        if (isObj(s)) arr(s.students).forEach(function (st) {
          if (!isObj(st)) return;
          add(st.id, st.name, '', s.rosterName, st.kept && !realId(st.id) ? 'kept' : twice[tok(st.name)] ? 'twice' : 'list', { source: key === 'alc_v1' ? 'attendance' : 'missing', section: s, sec: name, kept: !!st.kept, ask: st.kept && typeof st.ask === 'string' ? st.ask : '' });
          twice[tok(st.name)] = true;
        });
      });
    });
    var map = readDoc(ctx, 'pcl_idnames_v1');
    if (isObj(map) && isObj(map.ids)) Object.keys(map.ids).forEach(function (id) { add(id, map.ids[id], '', '', 'map', { source: 'contacts' }); });
    // the lists of 008, 001, 033, 060 and 013: places where a namesake may be, for a name that HOLDS something there or was kept apart.
    // more: not used to name a class (entryClass). bare: nothing is under the name and no roster has it (for the five readers only).
    // idle: an id beside a name with nothing under it (the five only): it ties the two (LINKED), and when it is somebody else's, somebody else
    // has had the name. An empty list says nothing by its names, but an id that is not his is a trace of another child
    var any = Object.create(null);
    Object.keys(out.on).forEach(function (r) { Object.keys(out.on[r]).forEach(function (t) { any[t] = true; }); });
    out.lists = toolLists(ctx);
    var off = readDoc(ctx, 'np_ticks_off');
    out.said = root.LeaveAsk && root.LeaveAsk.hub ? root.LeaveAsk.hub.reader(cr, np, off === undefined ? null : off) : null;
    out.docs = { attendance: readDoc(ctx, 'alc_v1'), missing: readDoc(ctx, 'mwt_v1') };
    out.lists.forEach(function (l) {
      var on = { more: true, source: l.source, list: l };
      Object.keys(l.toks).forEach(function (t) { if (l.holds[t] || !any[t]) out.rows.push({ id: '', t: t, p: '', cls: l.cls, at: l.toks[t] > 1 ? 'twice' : 'list', name: '', more: true, bare: !l.holds[t], source: l.source, list: l }); });
      Object.keys(l.ids).forEach(function (id) { add(id, l.ids[id], '', l.cls, 'map', l.holds[tok(l.ids[id])] || l.off.indexOf(l.ids[id]) >= 0 ? on : { more: true, idle: true, source: l.source, list: l }); });
      Object.keys(l.names).forEach(function (n) { if (earlierOf(n)) add('', earlierOf(n), '', l.cls, 'earlier', on); });
      l.off.forEach(function (n) { if (!Object.keys(l.ids).some(function (id) { return l.ids[id] === n; })) add('', n, '', l.cls, 'kept', on); });
    });
    return out;
  }
  /* The lists of the four tools that keep records under a NAME, one for each section or class of a tool:
     { source, name, cls, section, names: { name as stored: true }, toks: { tok: how often it stands in the list's own names }, ids,
       holds: { tok: true } the names with a record (a day of zeros in 008, a target or a team is none), off: [name] kept and not on the list,
       earlier: { tok: true } the names somebody was kept apart from here, 'Tom Ek (earlier)' }.
     cls: the roster it was last loaded from (060 has none: its own name). 013's contracts are read for the names that are kept, no more. */
  var LISTS = { points: 'behavior-points-tracker-sections', passes: 'hall-pass-log-sections', reading: 'sslt_sections_v1', fitness: 'fsat_tracker_v1', contracts: 'lsct_sections_v1' };
  function toolLists(ctx) {
    if (during && during.lists) return during.lists;
    var out = [];
    function list(source, name, section, cls, typed, stored, holds) {
      var l = { source: source, name: name, section: section, cls: plain(cls), names: Object.create(null), toks: Object.create(null), ids: isObj(section.idNames) ? section.idNames : {},
        holds: Object.create(null), earlier: Object.create(null), off: arr(section.offRoster).filter(function (n) { return tok(n) && arr(typed).indexOf(n) < 0; }) };
      Object.keys(holds || stored).forEach(function (n) { if (tok(n)) l.holds[tok(n)] = true; });
      arr(typed).forEach(function (n) { if (tok(n)) { l.names[n] = true; l.toks[tok(n)] = (l.toks[tok(n)] || 0) + 1; } });
      Object.keys(stored).forEach(function (n) { if (tok(n)) { l.names[n] = true; if (!l.toks[tok(n)]) l.toks[tok(n)] = 1; } });
      Object.keys(l.names).forEach(function (n) { var e = root.NameRecords.earlierOf(n); if (e) l.earlier[tok(e)] = true; });
      out.push(l);
    }
    function lines(s) { return typeof s.namesText === 'string' ? s.namesText.split('\n') : []; }
    function each(rows, into, holds) {
      var list = arr(rows), i, r;      // plain loops: a year of rows for every student
      for (i = 0; i < list.length; i++) if ((r = list[i]) && typeof r.name === 'string') {
        if (into[r.name] !== true) into[r.name] = true;
        if (holds && holds[r.name] !== true && (num(r.points) || num(r.pos) || num(r.neg) || arr(r.notes).length)) holds[r.name] = true;
      }
    }
    ['points', 'passes'].forEach(function (source) {
      var doc = readDoc(ctx, LISTS[source]), sets = isObj(doc) && isObj(doc.sets) ? doc.sets : {};
      Object.keys(sets).forEach(function (name) {
        var s = sets[name], got = Object.create(null), holds = source === 'points' ? Object.create(null) : null;
        if (!isObj(s)) return;
        if (holds) {
          var carry = isObj(s.storeCarry) ? s.storeCarry : {};
          [s.points, s.posCount, s.negCount, carry.earned, carry.spent].forEach(function (bag) { if (isObj(bag)) Object.keys(bag).forEach(function (n) { got[n] = true; if (num(bag[n])) holds[n] = true; }); });
          each(s.log, holds); each(s.spend, holds);
        }
        each(s.log, got); each(s.outNow, got); each(s.spend, got);
        arr(s.history).forEach(function (h) { if (isObj(h)) each(h.rows, got, holds); });
        list(source, name, s, s.rosterName, lines(s), got, holds);
      });
    });
    var ssr = readDoc(ctx, LISTS.reading);
    if (isObj(ssr)) Object.keys(ssr).forEach(function (name) {
      var s = ssr[name], got = Object.create(null);
      if (!isObj(s)) return;
      ['logs', 'finished'].forEach(function (bag) { if (isObj(s[bag])) Object.keys(s[bag]).forEach(function (n) { if (arr(s[bag][n]).length) got[n] = true; }); });
      list('reading', name, s, s.rosterName, s.roster, got);
    });
    var fit = readDoc(ctx, LISTS.fitness), classes = isObj(fit) ? (isObj(fit.classes) ? fit.classes : Array.isArray(fit.roster) ? { 'My class': fit } : {}) : {};
    Object.keys(classes).forEach(function (name) {
      var s = classes[name], got = Object.create(null);
      if (!isObj(s)) return;
      ['results', 'post'].forEach(function (bag) { if (isObj(s[bag])) Object.keys(s[bag]).forEach(function (k) { var i = k.lastIndexOf('|'); if (i > 0 && filled(s[bag][k])) got[k.slice(0, i)] = true; }); });
      list('fitness', name, { roster: s.roster, events: s.events, results: s.results, post: s.post }, name, s.roster, got);
    });
    var lab = readDoc(ctx, LISTS.contracts);
    if (isObj(lab)) Object.keys(lab).forEach(function (name) {
      var s = lab[name], got = Object.create(null);
      if (!isObj(s)) return;
      Object.keys(isObj(s.contracts) ? s.contracts : {}).concat(arr(s.offRoster)).forEach(function (n) { if (root.NameRecords.earlierOf(n)) got[n] = true; });
      list('contracts', name, { offRoster: s.offRoster, idNames: s.idNames }, s.rosterName, s.roster, got);
      var l = out[out.length - 1];      // its records are not read, so they make no namesake
      l.toks = Object.create(null); l.holds = Object.create(null); l.names = got;
    });
    if (during) during.lists = out;
    return out;
  }
  function filled(v) { return (typeof v === 'string' && v.trim() !== '') || num(v) !== null; }
  /* The same for the three readers of one collect() call, which reads the stores once for it; nothing is kept after the call. */
  var during = null;
  function people(ctx) { return during ? during.all || (during.all = everyone(ctx)) : everyone(ctx); }
  /* LINKED (header): { ids, toks }. five: for the five of part c, the ids that stand beside a name with nothing under it too */
  function linked(all, w, five) {
    var L = { ids: Object.create(null), toks: Object.create(null) }, more = true;
    if (w.id) L.ids[w.id] = true;
    Object.keys(w.names).forEach(function (n) { L.toks[tok(n)] = true; });
    all.rows.forEach(function (x) { if (asksFor(x, w)) { L.toks[x.t] = true; if (x.id) L.ids[x.id] = true; } });
    while (more) {
      more = false;
      all.rows.forEach(function (x) {
        if (!x.id || !x.t || (x.idle && !five) || !!L.ids[x.id] === !!L.toks[x.t]) return;
        L.ids[x.id] = L.toks[x.t] = more = true;
      });
    }
    return L;
  }
  /* A row that 123 or 124 keeps until the teacher has said whether it is this student (AI-506): `ask` is his id. */
  function asksFor(x, w) { return !!w.id && x.ask === w.id; }
  /* Whose id a line is about: 068's 'now:<id>' is the name the roster has given the id since, so it is his own. */
  function ownId(id) { return id.slice(0, 4) === 'now:' ? id.slice(4).split(':')[0] : id; }
  /* Did somebody say that `x` and the student of `id` are two? 123 / 124: 'k1-<id>' (cut at 24 letters) or a row that is kept; 068: 'was:<id>' */
  function saidApart(x, id) {
    var k = /^k\d+-/.exec(x.id);
    return x.id === id ? !!x.kept : k ? (k[0] + id).slice(0, 24) === x.id : x.id.slice(0, 4) === 'was:' && x.id.slice(4).split(':')[0] === id;
  }
  /* ALONE (header): nobody but this student has the name. o.five: for the five of part c, which know 068's 'now:' line everywhere; the
     older four know it only in the lists of the five (so the five's lists make them stricter, and nothing makes them looser).
     o.list: the list a record stands in; where somebody was kept apart from him there, the name is his. o.now: only 068's 'now:' line is looked past.
     another(...) -> function (row): is this somebody else, as far as anybody can say? */
  function another(w, name, o) {
    var t = tok(name), five = !!o && o.five, l = o && o.list;
    return function (x) {
      if (x.t !== t && x.p !== t) return false;
      if ((x.idle || x.bare) && !five) return false;
      if (x.at === 'earlier' && l && l.earlier[t]) return false;
      if ((five || x.more || (o && o.now && x.id !== ownId(x.id))) && x.id && w.id && ownId(x.id) === w.id) return false;
      if (x.id && w.id) return x.id !== w.id;
      if (x.at === 'list') return x.id !== '' || x.cls !== w.rosterName;      // a typed name in a list of his own class is his
      return !(x.at === 'roster' && x.cls === w.rosterName);                  // on his class with no id, or he has none: himself
    };
  }
  function twiceOnClass(all, w, name) { return !!all.on[w.rosterName] && all.on[w.rosterName][tok(name)] > 1; }
  function alone(all, w, name, o) { return !twiceOnClass(all, w, name) && !all.rows.some(another(w, name, o)); }

  /* EARLIER (header) */
  function earlier(all, w, name, o) {
    if (!w.id || !all.said || w.names[normName(name)]) return false;
    var had = all.had || (all.had = Object.create(null)), k = w.id + '\u0000' + w.display + '\u0000' + name;
    if (!(k in had)) had[k] = all.said(w.id, name, w.display);
    return had[k] && alone(all, w, name, o) && alone(all, w, w.display, o);
  }

  /* The lines that have another name for his id: a tool that was not brought up to date, or one where the two were kept apart. */
  function oldNames(all, w) {
    var mine = Object.create(null), out = [];
    Object.keys(w.names).forEach(function (n) { mine[tok(n)] = true; });
    all.rows.forEach(function (x) {
      if (!x.t || mine[x.t]) return;
      if (asksFor(x, w)) out.push({ x: x, apart: false });
      else if (x.id && w.id) { var apart = saidApart(x, w.id); if (apart || (ownId(x.id) === w.id && !earlier(all, w, x.name, { five: true, list: x.list }))) out.push({ x: x, apart: apart }); }
    });
    return out;
  }
  var TOOLS = { attendance: 'Attendance and Lunch Count', missing: 'the Missing-Work Tracker', contacts: 'the Contact Log', points: 'the Behavior and Points Tracker', passes: 'the Hall Pass Log', reading: 'the Silent Reading Log',
    fitness: 'the Fitness and Skill Assessment Tracker', contracts: 'the Lab Safety Contract Tracker' };
  /* [{ source, name }] -> 'The Contact Log still has Tomas Ek. Load the roster there.' */
  function stillHas(list) {
    var names = [], by = Object.create(null);
    list.forEach(function (x) { var n = cut(x.name, 60); if (!TOOLS[x.source] || !n) return; if (!by[n]) { by[n] = []; names.push(n); } if (by[n].indexOf(TOOLS[x.source]) < 0) by[n].push(TOOLS[x.source]); });
    var t = names.map(function (n) { var l = listOf(by[n]); return l.charAt(0).toUpperCase() + l.slice(1) + (by[n].length > 1 ? ' still have ' : ' still has ') + n + '.'; });
    return t.length ? t.join(' ') + ' Load the roster there.' : '';
  }
  /* WHAT CLEARS THE WARNING: one sentence for each reason why a record is held, only when every reason has one ('' otherwise: a namesake, a name
     kept apart, two ids beside a name cannot be cleared), so that the warning goes when they are followed (smoke-snapshot-cures.mjs does it).
     why = { rows: the rows that may be somebody else, old: oldNames() } */
  function cures(all, w, why) {
    var out = [], still = [], load = [], known = Object.create(null), stuck = false;
    all.rows.forEach(function (x) { if (x.at === 'roster') known[x.cls] = true; });
    Object.keys(all.on).forEach(function (c) { known[c] = true; });
    function say(t) { if (!t) stuck = true; else if (t !== ' ' && out.indexOf(t) < 0) out.push(t); }
    function waits(x) { return asksFor(x, w) ? TOOLS[x.source].charAt(0).toUpperCase() + TOOLS[x.source].slice(1) + ' has not been told yet whether earlier marks are this student\u2019s. Answer there.' : ''; }
    /* Is a list that names no class of 006 his class, by its looks? For the words only ('If it is P1'): it never makes a record count. */
    function looksHis(names) {
      var n = Object.keys(names).length, c = cut(w.rosterName, 40);
      function on(r) { return Object.keys(names).filter(function (t) { return all.on[r] && all.on[r][t]; }).length; }
      return c === w.rosterName && n >= 3 && on(c) >= 3 && on(c) >= n * 0.75 && !Object.keys(all.on).some(function (r) { return r !== c && on(r) >= n / 2; });
    }
    function untied(x) {
      var l = x.list, s = x.section, cls = w.rosterName, name, names = Object.create(null);
      if (known[x.cls] || x.id || x.at !== 'list' || !cls) return '';
      if (s) arr(s.students).forEach(function (y) { if (isObj(y) && !y.kept && tok(y.name)) names[tok(y.name)] = true; });
      if (!looksHis(l ? l.toks : names)) return '';
      if (l && l.source === 'fitness') return all.lists.some(function (y) { return y.source === 'fitness' && y.cls === cls; }) ? '' : 'The Fitness and Skill Assessment Tracker calls a class ' + cut(l.name, 40) + ', and none here has that name. If it is this class and no student in it was replaced by another with the same name, type ' + cls + ' as its name there and press Rename this class.';
      if (x.source === 'attendance') return x.cls ? 'Attendance and Lunch Count still looks for the class ' + cut(x.cls, 40) + '. If it is this class, rename it back to ' + cut(x.cls, 40) + ' here, press Update from roster there, then rename it here again.' : '';
      if (l) { name = cut(l.name, 40) + ' in ' + TOOLS[l.source]; if (load.indexOf(name) < 0) load.push(name); return ' '; }
      return 'The list ' + cut(x.sec, 40) + ' in ' + TOOLS[x.source] + ' is not tied to a class. If it is this class, open it there, choose ' + cls + ' and press Use this roster.';
    }
    why.rows.forEach(function (x) {
      if (x.source === 'contacts' && x.id.slice(0, 4) === 'now:' && ownId(x.id) === w.id) return;      // the old name beside it says it: oldNames
      say(waits(x) || untied(x));
    });
    why.old.forEach(function (r) {
      var x = r.x;
      if (!r.apart && asksFor(x, w)) say(waits(x));
      else if (!r.apart && TOOLS[x.source] && (x.source === 'contacts' || x.cls === w.rosterName)) still.push(x);
      else stuck = true;
    });
    if (load.length) out.unshift(listOf(load).replace(/^./, function (c) { return c.toUpperCase(); }) + (load.length > 1 ? ' are lists' : ' is a list') + ' of no class. If ' + (load.length > 1 ? 'they are' : 'it is') + ' this class and no student in it was replaced by another with the same name, open ' + (load.length > 1 ? 'each' : 'it') + ' there, choose ' + w.rosterName + ' and press Load.');
    if (still.length) out.unshift(stillHas(still));
    return stuck ? '' : out.join('\n');      // a line for each
  }
  /* The rows that may be somebody else of this name; null when it stands twice on his own class, which nothing here can clear */
  function whoElse(all, w, name, o) { return twiceOnClass(all, w, name) ? null : all.rows.filter(another(w, name, o)); }
  /* ... for a record under his name in 123, 124 or 068 -> { why, sure } */
  function whyHeld(all, w, name) {
    var t = only068(all, w, name), rows = t ? null : whoElse(all, w, name);
    return t ? { why: t, sure: true } : { why: rows ? cures(all, w, { rows: rows, old: rows.some(function (x) { return x.source === 'contacts'; }) ? oldNames(all, w).filter(function (r) { return r.x.source === 'contacts'; }) : [] }) : '', sure: false };
  }
  /* Held under his name of now by nothing but 068's 'now:' line: the Contact Log has not been answered. -> the sentence, or '' */
  function only068(all, w, name) {
    return alone(all, w, name) || !alone(all, w, name, { now: true }) ? '' : stillHas(oldNames(all, w).filter(function (r) { return !r.apart && r.x.source === 'contacts'; }).map(function (r) { return r.x; }));
  }

  /* What the 123 / 124 doc holds for him. `look(section, sid)` = the records of that id in the dates: { n, tail, rows }.
       -> { list: [{ name, section, sid, how: 'id' | 'name' }] to count, held: [{ key, name, section, sid, who, cls, n, tail, rows, why, sure }] one
       for each stored id of each list, left: [{ name, who }] } */
  function matchSections(all, kind, doc, w, needs, look) {
    var out = { list: [], held: [], left: [] }, L = linked(all, w);
    if (!isObj(doc) || !isObj(doc.sections)) return out;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !needs(s)) return;
      var mine = plain(s.rosterName) === w.rosterName, label = cut(name, 40), by = Object.create(null), touched = false;
      s.students.forEach(function (st) { if (isObj(st) && typeof st.id === 'string' && st.id) (by[st.id] || (by[st.id] = [])).push(plain(st.name)); });
      Object.keys(L.ids).forEach(function (id) { if (!by[id]) by[id] = []; });     // marks left under an id the list no longer has
      Object.keys(by).forEach(function (sid) {
        var names = by[sid], isHis = names.length > 0 && names.every(function (n) { return w.names[normName(n)]; });
        if (names.length && !(L.ids[sid] || names.some(function (n) { return L.toks[tok(n)]; }))) return;
        if (names.length) touched = true;
        if (isHis && sid === w.id) { out.list.push({ name: label, section: s, sid: sid, how: 'id' }); return; }
        if (!isHis && sid === w.id && mine && names.length === 1 && s.students.every(function (y) { return !isObj(y) || y.id !== sid || !y.kept; }) && earlier(all, w, names[0])) { out.list.push({ name: label, section: s, sid: sid, how: 'id' }); return; }
        if (isHis && alone(all, w, names[0])) {     // a typed name in a list of his own class: any other row of the name is somebody else
          out.list.push({ name: label, section: s, sid: sid, how: 'name' }); return; }
        var got = look(s, sid);
        if (!got.n) return;
        var asks = all.rows.some(function (x) { return x.source === kind && x.sec === name && asksFor(x, w) && names.indexOf(x.name) >= 0 && s.students.some(function (y) { return isObj(y) && y.id === sid && y.ask === w.id; }); });
        var q = isHis && (!realId(sid) || asks) ? whyHeld(all, w, names[0]) : { why: '', sure: false };
        if (!isHis && asks) q.why = cures(all, w, { rows: all.rows.filter(function (x) { return x.source === kind && x.sec === name && asksFor(x, w); }), old: [] });
        else if (!isHis && names.length === 1 && mine && sid === w.id) q.why = stillHas([{ source: kind, name: names[0] }]);
        out.held.push({ why: q.why, sure: q.sure, key: JSON.stringify([name, sid]), name: label, section: s, sid: sid, n: got.n, tail: got.tail, rows: got.rows, mine: mine,
          who: listOf(names.filter(function (x, i) { return x && names.indexOf(x) === i; })) || w.display, cls: plain(s.rosterName) === plain(name) ? '' : cut(s.rosterName, 40) });
      });
      if (!mine || touched) return;
      Object.keys(by).forEach(function (sid) {
        var n = by[sid][0], on = all.on[w.rosterName] || {};
        if (!n || on[tok(n)] || all.rows.some(function (x) { return x.at === 'roster' && x.id && x.id === sid; }) || !look(s, sid).n) return;
        out.left.push({ name: label, who: n });
      });
    });
    out.held.sort(function (a, b) { return a.mine === b.mine ? 0 : a.mine ? -1 : 1; });     // the lists of his own class first
    return out;
  }

  /* ---- the teacher's sentences (screen only) ---- */
  function some(list, max) { return listOf(list.length > max ? list.slice(0, max).concat([(list.length - max) + ' more']) : list); }
  function leftNote(kind, left) {
    if (!left.length) return '';
    return 'The ' + (kind === 'attendance' ? 'attendance' : 'missing work') + ' list of ' + left[0].name + ' still has ' + some(left.map(function (x) { return x.who; }), 4) +
      ', who ' + (left.length > 1 ? 'are' : 'is') + ' not on the roster.';
  }

  /* ---- the ticks (header): ctx.include { source: { key: true } } ---- */
  var MAX_GROUPS = 4;
  function ticked(ctx, source, key) {
    var t = isObj(ctx.include) ? ctx.include[source] : null;
    return isObj(t) && own(t, key) && t[key] === true;
  }
  /* why: what clears the warning. sure: 068's question is the only reason why it is held */
  function withWhy(to, from) { if (from.why) { to.why = from.why; to.sure = from.sure === true; } return to; }
  /* Puts the groups on the result: at most MAX_GROUPS are offered, and only those can be ticked. */
  function offer(res, ctx, groups, cap) {
    res.groups = groups.slice(0, MAX_GROUPS).map(function (g) {
      return withWhy({ key: g.key, counted: g.counted === true, head: g.head, n: g.n, columns: g.columns, rows: g.rows.slice(0, cap), total: g.rows.length }, g);
    });
    res.moreGroups = groups.length - res.groups.length;
  }
  function tickHeld(ctx, kind, m) {
    var on = m.held.filter(function (h, i) { h.on = i < MAX_GROUPS && ticked(ctx, kind, h.key); return h.on; });
    return m.list.concat(on.map(function (h) { return { name: h.name, section: h.section, sid: h.sid, how: 'tick' }; }));
  }
  /* One entry per list, with every id of his in it; a label two lists share (cut at 40 letters) is told apart. */
  function bySection(hits) {
    var out = [], used = Object.create(null);
    hits.forEach(function (h) {
      var at = out.filter(function (x) { return x.section === h.section; })[0];
      if (at) { at.sids.push(h.sid); return; }
      var name = h.name, n = 2;
      while (used[name]) name = h.name + ' (' + n++ + ')';
      used[name] = true;
      out.push({ name: name, section: h.section, sids: [h.sid] });
    });
    return out;
  }
  function howOf(list) { return list.every(function (m) { return m.how === 'id'; }) ? 'id' : 'name'; }
  function tellHeld(res, kind, ctx, m) {
    var off = m.held.filter(function (h) { return !h.on; });
    res.heldCount = off.length;
    res.included = m.held.length - off.length;
    res.ambiguous = off.length > 0;
    if (m.held.length && (res.note === NOTHING || res.note === NO_ASSIGNMENTS)) res.note = '';      // something was found: the groups say what
    offer(res, ctx, m.held.map(function (h) {
      return { key: h.key, why: h.why, sure: h.sure, n: h.n, head: pl(h.n, kind === 'attendance' ? 'mark' : 'entry', kind === 'attendance' ? 'marks' : 'entries') + ' for ' + h.who + ' under ' + h.name + (h.cls ? ', a list of ' + h.cls : '') + h.tail,
        columns: kind === 'attendance' ? ['Date', 'Mark'] : ['Assignment', 'Due', 'Mark'], rows: h.rows };
    }), kind === 'attendance' ? rowCap(ctx, 'attendance', 10) : 200);
    res.leftNote = leftNote(kind, m.left);
    res.noteTeacherOnly = !!(res.ambiguous || res.leftNote);
    return res;
  }

  /* ctx.maxRows { attendance, contacts } may RAISE the rows a reader returns (the printed sheet fills a page that has room);
     it can never lower them, and the total is the same. Default: 10 and 5. */
  function rowCap(ctx, kind, dflt) {
    var m = isObj(ctx) && isObj(ctx.maxRows) ? ctx.maxRows[kind] : null;
    return typeof m === 'number' && isFinite(m) && m > dflt ? Math.min(Math.floor(m), 200) : dflt;
  }

  /* ---- flags (006's own key, by id) ---- */
  function readFlags(ctx, who) {
    var w = cleanWho(who), res = blankResult('flags', '');
    if (!isObj(ctx) || typeof ctx.read !== 'function') return res;
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now());
    var doc = readDoc(ctx, 'crh_flags_v1'), absent = false, noCall = false, found = false;
    if (w && w.id && isObj(doc) && isObj(doc.flags) && own(doc.flags, w.id) && isObj(doc.flags[w.id])) {
      var e = doc.flags[w.id];
      absent = e.absent === today;
      noCall = e.noCall === true;
      found = e.absent !== undefined || e.noCall !== undefined;
    }
    res.summary = [['Absent today', absent ? 'Yes' : 'No'], ['Do not cold call', noCall ? 'Yes' : 'No']];
    if (found) res.matchedBy = 'id';
    return res;
  }

  /* ---- 123 attendance ---- */
  /* The marks of these ids in one list and the dates: a day marked the same under two of them is one day. */
  function tally(section, sids, rg) {
    var out = { a: 0, t: 0, e: 0, marked: 0, rows: [] };
    Object.keys(section.days).forEach(function (date) {
      var d = section.days[date], seen = {};
      if (!inRange(rg, date) || !isObj(d) || !isObj(d.a)) return;
      sids.forEach(function (sid) {
        var mark = own(d.a, sid) ? d.a[sid] : '';
        if ((mark !== 'P' && mark !== 'A' && mark !== 'T' && mark !== 'E') || seen[mark]) return;
        if (!Object.keys(seen).length) out.marked++;
        seen[mark] = true;
        if (mark === 'A') { out.a++; out.rows.push([date, 'Absent']); }
        else if (mark === 'T') { out.t++; out.rows.push([date, 'Tardy']); }
        else if (mark === 'E') { out.e++; out.rows.push([date, 'Excused']); }
      });
    });
    out.rows.sort(function (x, y) { return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0; });
    return out;
  }
  function readAttendance(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('attendance');
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('attendance', rangeText(rg));
    var all = people(ctx), doc = readDoc(ctx, 'alc_v1');
    function look(s, sid) {
      var t = tally(s, [sid], rg);
      return { n: t.marked, tail: t.marked > t.rows.length ? ', ' + (t.rows.length ? t.marked - t.rows.length + ' of them ' : t.marked > 1 ? 'all ' : '') + 'present' : '', rows: t.rows };
    }
    function match() { return matchSections(all, 'attendance', doc, w, function (s) { return isObj(s.days); }, look); }
    var m = match();
    // 123 keeps only the last ALC_KEEP_DAYS days (it prunes the rest when its page opens). When the range starts
    // before the oldest day kept and that day is at the limit, the days before it are gone, not zero: the counts
    // start at the cutoff and the note and the range words say so. The same for what is held: the list on the screen is what a tick prints.
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now()), cutoff = addDays(today, -ALC_KEEP_DAYS), keepNote = '', oldest = '';
    if (rg.to !== null && rg.to < cutoff) {     // wholly before what 123 keeps: nothing there, which is not zero
      var gone = m.list.length ? blankResult('attendance', rangeText(rg), 'No attendance is kept for these dates: 123 keeps the last ' + ALC_KEEP_DAYS + ' days, from ' + cutoff + '.') : noData('attendance', rangeText(rg));
      if (m.list.length) gone.matchedBy = howOf(m.list);
      return tellHeld(gone, 'attendance', ctx, m);
    }
    m.list.concat(m.held).forEach(function (h) {
      Object.keys(h.section.days).forEach(function (d) { if (isIso(d) && (oldest === '' || d < oldest)) oldest = d; });
    });
    if (oldest !== '' && oldest <= addDays(cutoff, 14) && (rg.from === null || rg.from < cutoff)) {
      rg = { ok: true, from: cutoff, to: rg.to };
      keepNote = 'Attendance is kept for the last ' + ALC_KEEP_DAYS + ' days: counts start on ' + cutoff + '.';
      m = match();
    }
    var list = tickHeld(ctx, 'attendance', m);
    if (!list.length) {
      var none = tellHeld(noData('attendance', rangeText(rg)), 'attendance', ctx, m);
      if (keepNote) none.note = (none.note + ' ' + keepNote).trim();
      return none;
    }
    var rs = rangeText(rg);
    var res = blankResult('attendance', rs), rows = [];
    res.matchedBy = howOf(list);
    var lists = bySection(list).map(function (h) { return { name: h.name, t: tally(h.section, h.sids, rg) }; });
    if (list.length > m.list.length) lists = lists.filter(function (h) { return h.t.marked > 0; });     // beside what was ticked, a list with no mark of his says nothing
    var multi = lists.length > 1;
    lists.forEach(function (h) {
      h.t.rows.forEach(function (r) { rows.push([r[0], r[1], h.name]); });
      var pre = multi ? h.name + ': ' : '';
      res.summary.push([pre + 'Absent', pl(h.t.a, 'absence')], [pre + 'Tardy', pl(h.t.t, 'tardy', 'tardies')],
        [pre + 'Excused', pl(h.t.e, 'day') + ' excused'], [pre + 'Days marked', String(h.t.marked)]);
    });
    rows.sort(function (x, y) { return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0); });
    res.total = rows.length;
    res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));
    res.sectionCount = lists.length;
    res.note = keepNote;
    return tellHeld(res, 'attendance', ctx, m);
  }

  /* ---- 124 missing work ---- */
  function byDue(x, y) {
    var dx = x[1] === 'No due date' ? '9999-99-99' : x[1], dy = y[1] === 'No due date' ? '9999-99-99' : y[1];
    return dx < dy ? -1 : dx > dy ? 1 : (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  }
  /* What these ids miss or turned in late in one list and the dates: { here: assignments in the dates, rows: [title, due, word] }. */
  function items(section, sids, rg, open) {
    var out = { here: 0, rows: [] };
    section.assignments.forEach(function (a) {
      if (!isObj(a) || typeof a.id !== 'string') return;
      if (!isIso(a.due) || inRange(rg, a.due)) out.here++;
      if (!own(section.cells, a.id) || !isObj(section.cells[a.id])) return;
      var due = isIso(a.due) ? a.due : '', seen = {};
      sids.forEach(function (sid) {
        var mark = own(section.cells[a.id], sid) ? section.cells[a.id][sid] : '', word = mark === 'M' ? 'Missing' : 'Turned in late';
        if (mark === 'M') {
          if (due && !inRange(rg, due)) return;           // a missing item with no due date stays under any range
        } else if (mark === 'L') {
          if (due ? !inRange(rg, due) : !open) return;    // a late item with no due date cannot be placed in a range: counted only for all dates
        } else return;
        if (seen[word]) return;
        seen[word] = true;
        out.rows.push([cut(a.title, MAX_TEXT) || 'Untitled', due || 'No due date', word]);
      });
    });
    out.rows.sort(byDue);
    return out;
  }
  function readMissing(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('missing');
    var rs = rangeText(rg), open = rg.from === null && rg.to === null;
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('missing', rs);
    var m = matchSections(people(ctx), 'missing', readDoc(ctx, 'mwt_v1'), w, function (s) { return Array.isArray(s.assignments) && isObj(s.cells); }, function (s, sid) {
      var t = items(s, [sid], rg, open);
      return { n: t.rows.length, tail: '', rows: t.rows };
    });
    var list = tickHeld(ctx, 'missing', m);
    if (!list.length) return tellHeld(noData('missing', rs), 'missing', ctx, m);
    var res = blankResult('missing', rs), rows = [];
    res.matchedBy = howOf(list);
    var entered = 0, lists = bySection(list).map(function (h) { return { name: h.name, t: items(h.section, h.sids, rg, open) }; });
    if (list.length > m.list.length) lists = lists.filter(function (h) { return h.t.here > 0 || h.t.rows.length > 0; });     // beside what was ticked, a list with no assignment says nothing
    var multi = lists.length > 1;
    lists.forEach(function (h) {
      h.t.rows.forEach(function (r) { if (r[2] === 'Missing') rows.push([r[0], r[1], h.name]); });
      var pre = multi ? h.name + ': ' : '', miss = h.t.rows.filter(function (r) { return r[2] === 'Missing'; }).length;
      entered += h.t.here;
      // a class with no assignment in these dates has nothing to be missing from: that is a gap, never "0 assignments"
      if (!h.t.here) res.summary.push([pre + 'Missing', 'no assignments found']);
      else res.summary.push([pre + 'Missing', pl(miss, 'assignment')], [pre + 'Turned in late', pl(h.t.rows.length - miss, 'assignment')]);
    });
    if (!entered) res.summary = [];
    rows.sort(byDue);
    res.rows = rows; res.total = rows.length;
    res.sectionCount = lists.length;
    if (!entered) res.note = NO_ASSIGNMENTS;
    return tellHeld(res, 'missing', ctx, m);
  }

  /* 124 writes a contact entry's id as 'mwt-<date>-<class>-<student id>': the student id is what follows the last '-'. */
  function entryStudentId(e) {
    var id = e.id;
    if (typeof id !== 'string' || id.slice(0, 4) !== 'mwt-') return '';
    var i = id.lastIndexOf('-');
    return i > 3 && /^mwt-\d{4}-\d{2}-\d{2}-/.test(id) ? id.slice(i + 1) : '';
  }
  /* ... and its class: 124 writes the first 12 letters and numbers of the name. The class of that name when there is one, else those letters. */
  function entryClass(e, all) {
    if (!entryStudentId(e)) return '';
    var short = e.id.slice(15, e.id.lastIndexOf('-')), names = [];
    all.rows.forEach(function (x) { if (!x.more && x.cls && x.cls.replace(/[^a-z0-9]/gi, '').slice(0, 12) === short && names.indexOf(x.cls) < 0) names.push(x.cls); });
    return cut(names.length === 1 ? names[0] : short, 40);
  }

  /* ---- 068 family contacts ---- */
  function readContacts(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('contacts');
    var rs = rangeText(rg);
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('contacts', rs);
    var all = people(ctx), L = linked(all, w), map = readDoc(ctx, 'pcl_idnames_v1'), mapped = isObj(map) && isObj(map.ids) && w.id && own(map.ids, w.id) ? map.ids[w.id] : '';
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now()), sheet = isObj(ctx.include);
    var res = blankResult('contacts', rs), mine = [], any = false, due = 0, byName = false, groups = [], at = Object.create(null), solo = Object.create(null);
    arr(readDoc(ctx, 'pcl_entries_v1')).forEach(function (e, i) {
      if (!isObj(e)) return;
      if (!entryStudentId(e) && !L.toks[tok(e.student)]) return;      // nothing in common (his names are among the linked)
      var sid = realId(entryStudentId(e)), key = normName(e.student), his = !!w.names[key], dated = !isIso(e.date) || inRange(rg, e.date);
      var before = !his && (!sid || sid === w.id) && (!!sid || (!!mapped && normName(mapped) === key)) && earlier(all, w, plain(e.student));
      var counted = before || his && (sid ? sid === w.id : (own(solo, key) ? solo[key] : (solo[key] = alone(all, w, key))));
      if (!counted && (!dated || !((sid && L.ids[sid]) || L.toks[tok(e.student)]))) return;
      if (counted) {
        if (!sid && normName(mapped) !== key) byName = true;
        if (isIso(e.followUp)) { any = true; if (e.followUp <= today && e.followDone !== true) due++; }
        if (!dated) return;
      }
      var cls = entryClass(e, all), k = JSON.stringify(counted ? ['his', key] : ['held', key, cls, sid]), g = at[k];
      if (!g) {
        g = at[k] = { key: k, counted: counted, who: plain(e.student) || 'no name', cls: counted ? '' : cls, from: [], list: [] }; groups.push(g);
        if (!counted && his && !sid) { var q = whyHeld(all, w, key); g.why = q.why; g.sure = q.sure; }
        else if (!counted && !his && mapped && tok(mapped) === tok(e.student)) g.why = stillHas([{ source: 'contacts', name: plain(e.student) }]);
      }
      if (counted && cls) g.from.push(cls);
      g.list.push({ i: i, e: e });
    });
    function newest(x, y) {
      var dx = isIso(x.e.date) ? x.e.date : '', dy = isIso(y.e.date) ? y.e.date : '';
      return dx < dy ? 1 : dx > dy ? -1 : y.i - x.i;
    }
    function row(x) { return [isIso(x.e.date) ? x.e.date : '', cut(x.e.method, 40), cut(x.e.reason, MAX_TEXT), cut(x.e.outcome, MAX_TEXT)]; }
    groups.sort(function (a, b) { return a.counted === b.counted ? 0 : a.counted ? -1 : 1; });
    // on the sheet: only what is ticked, whoever the rule says it is about; on the screen: what the rule counts, and every group
    res.heldCount = 0; res.included = 0;
    groups.forEach(function (g, i) {
      var on = sheet ? i < MAX_GROUPS && ticked(ctx, 'contacts', g.key) : g.counted;
      if (on) { mine = mine.concat(g.list); if (sheet) res.included++; } else res.heldCount += g.list.length;
    });
    res.asked = sheet;
    offer(res, ctx, groups.map(function (g) {
      var from = g.from.filter(function (c, i) { return g.from.indexOf(c) === i; });
      return { key: g.key, why: g.why, sure: g.sure, counted: g.counted, n: g.list.length, columns: res.columns.slice(), rows: g.list.sort(newest).map(row),
        head: pl(g.list.length, 'entry', 'entries') + ' for ' + g.who + (g.cls ? ', logged for ' + g.cls : '') + (from.length ? ', ' + (g.from.length < g.list.length ? g.from.length + ' of them ' : '') + 'logged for ' + some(from, 3) : '') };
    }), 200);
    res.ambiguous = res.noteTeacherOnly = res.heldCount > 0;
    if (!mine.length && !any) { if (!groups.length) res.note = NOTHING; return res; }
    res.followUpsDue = any ? due : null;
    res.matchedBy = byName ? 'name' : 'id';
    res.summary.push(['Contacts', pl(mine.length, 'contact')]);
    if (any) res.summary.push(['Follow-ups due now', String(due)]);
    mine.sort(newest);
    res.total = mine.length;
    res.rows = mine.slice(0, rowCap(ctx, 'contacts', 5)).map(row);
    return res;
  }


  /* ===== WG01 part c: points (008), hall passes (001), reading (033), awards (042) and fitness (060). See the table: ALL FIVE KEEP
     THEIR RECORDS UNDER A NAME. Nothing private to the teacher leaves here at all: no destination, no reason, no note, no book title. */

  /* Until AI-504 008, 001 and 033 carried a record to the new name whenever a row of 006 got one, without a question, and what they asked since is not
     written down. So when his id has, or had, another name anywhere (123 / 124's 'k1-<id>' and 068's 'was:<id>' stand for that too), what they keep
     under his name may be the earlier child's: held. */
  function parsed(text) { return typeof text === 'string' ? localIso(Date.parse(text)) : ''; }
  /* The day 008 filed. Its `iso` is the UTC date (an evening in New York is filed as tomorrow), `date` the local one: that one when the two are a day apart at most. */
  function pointDay(h) {
    var iso = isIso(h.iso) ? h.iso : '', local = parsed(h.date);
    if (!iso) return local;
    return local && (local === iso || addDays(local, 1) === iso || addDays(iso, 1) === local) ? local : iso;
  }
  /* A number for the summary; `paper` marks what a sheet may print (SnapshotTools prints nothing without the mark); a text is the label the sheet has for it. */
  function pair(label, value, paper) { return [label, String(value), paper ? 'paper' : 'screen'].concat(typeof paper === 'string' ? [paper] : []); }

  /* One entry for each tool: read(pile, rg, out) puts what one stored name of one list has into `out`; total(out) makes the summary.
     out = { n, rows, sum, undated, from (oldest day still kept, when older ones are gone) } */
  var MORE = {
    points: { days: 90, words: 'day', read: function (p, rg, out) {
      arr(p.section.history).forEach(function (h) {
        if (!isObj(h)) return;
        var iso, got = null;
        arr(h.rows).forEach(function (r) {
          if (!r || !p.raw[r.name] || !(num(r.points) || num(r.pos) || num(r.neg))) return;      // a day with no tap holds a row of zeros
          got = got || [0, 0, 0];
          got[0] += num(r.points) || 0; got[1] += num(r.pos) || 0; got[2] += num(r.neg) || 0;
        });
        if (!got) return;
        iso = pointDay(h);
        if (iso && !inRange(rg, iso)) return;
        if (!iso && !rg.open) { out.undated++; return; }
        out.n++;
        [0, 1, 2].forEach(function (i) { out.sum[i] += got[i]; });
        out.rows.push([iso, String(got[0]), String(got[1]), String(got[2]), p.label]);
      });
      ['points', 'posCount', 'negCount'].forEach(function (bag, i) {
        if (isObj(p.section[bag])) Object.keys(p.raw).forEach(function (n) { if (own(p.section[bag], n) && num(p.section[bag][n])) { out.sum[3 + i] += num(p.section[bag][n]); out.live = true; } });
      });
    }, total: function (o) {
      var board = o.sum[3] !== 0, s = o.n ? [pair('Points', o.sum[0], board ? 'Points with a date' + (o.open ? '' : ' in this range') : true), pair('Positive', o.sum[1]), pair('Negative', o.sum[2])] : [];
      if (o.live) s.push(pair('Points without a date', o.sum[3], board && !o.n && !o.undated ? 'Points on the board now' : false));      // not filed under a day: beside a total the sheet says in words what that covers (boardLeft); alone it is the number there is
      if (o.undated) s.push(pair('Days with no date, not counted', o.undated, true));
      return s;
    }, short: function (o) { return o.n ? String(o.sum[0]) : o.live ? o.sum[3] + ' without a date' : 'no date'; },
    head: function (o) { return o.n ? 'Points on ' + pl(o.n, 'day') + (o.live ? ', and some without a date,' : '') : 'Points without a date'; } },

    passes: { days: 200, live: 300, words: 'pass', read: function (p, rg, out) {
      function add(r, day) {
        if (!r || !p.raw[r.name]) return;
        var iso = num(r.outMs) !== null ? localIso(r.outMs) : day, min = num(r.durationMin);
        if (iso && !inRange(rg, iso)) return;
        if (!iso && !rg.open) { out.undated++; return; }
        out.n++;
        if (min === null) out.sum[2]++; else { out.sum[0] += min; out.sum[1] = Math.max(out.sum[1], min); }
        out.rows.push([iso, min === null ? '' : String(min), p.label]);
      }
      arr(p.section.log).forEach(function (r) { add(r, ''); });
      arr(p.section.history).forEach(function (h) { if (isObj(h)) arr(h.rows).forEach(function (r) { if (r && p.raw[r.name]) add(r, num(h.dateMs) !== null ? localIso(h.dateMs) : parsed(h.date)); }); });
      arr(p.section.outNow).forEach(function (r) { if (isObj(r) && p.raw[r.name]) out.sum[3]++; });
    }, total: function (o) {
      var s = o.n ? [pair('Hall passes', o.n, true), pair('Minutes in all', o.sum[0], true), pair('Longest', pl(o.sum[1], 'minute'))] : [];
      if (o.sum[2]) s.push(pair('Passes with no minutes', o.sum[2], true));
      if (o.undated) s.push(pair('Passes with no date, not counted', o.undated, true));
      if (o.sum[3]) s.push(pair('Out now, not counted', o.sum[3]));
      return s;
    }, short: function (o) { return o.n ? String(o.n) : o.undated ? 'no date' : 'out now'; },
    head: function (o) { return o.n ? pl(o.n, 'hall pass', 'hall passes') : o.undated ? 'Hall passes with no date' : 'A hall pass that is out now'; } },

    reading: { words: 'entry', read: function (p, rg, out) {
      Object.keys(p.raw).forEach(function (n) {
        arr(isObj(p.section.logs) && own(p.section.logs, n) ? p.section.logs[n] : []).forEach(function (e) {
          if (!isObj(e)) return;
          var iso = isIso(e.date) ? e.date : '', min = num(e.minutes);
          if (iso && !inRange(rg, iso)) return;
          if (!iso && !rg.open) { out.undated++; return; }
          out.n++;
          if (min === null) out.sum[1]++; else out.sum[0] += min;
          out.rows.push([iso, min === null ? '' : String(min), p.label]);
        });
        out.sum[2] += arr(isObj(p.section.finished) && own(p.section.finished, n) ? p.section.finished[n] : []).length;
      });
    }, total: function (o) {
      var s = o.n ? [pair('Reading entries', o.n, true)] : [];
      if (o.n > o.sum[1]) s.push(pair('Minutes in all', o.sum[0], true));
      if (o.sum[1]) s.push(pair('Entries with no minutes', o.sum[1], true));
      if (o.sum[2]) s.push(pair('Books finished, all dates', o.sum[2], true));
      if (o.undated) s.push(pair('Entries with no date, not counted', o.undated, true));
      return s;
    }, short: function (o) { return o.n ? pl(o.n, 'entry', 'entries') : o.sum[2] ? pl(o.sum[2], 'book') + ' finished' : 'no date'; },
    head: function (o) { return o.n ? pl(o.n, 'reading entry', 'reading entries') : o.sum[2] ? pl(o.sum[2], 'book') + ' finished' : 'Reading entries with no date'; } },

    awards: { words: 'award', read: function (p, rg, out) {
      p.section.forEach(function (e) {
        var iso = isIso(e.iso) ? e.iso : '';
        if (iso && !inRange(rg, iso)) return;
        if (!iso && !rg.open) { out.undated++; return; }
        out.n++;
        out.rows.push([iso, cut(e.title, 70) || 'Award']);
      });
    }, total: function (o) {
      var s = o.n ? [pair('Awards', o.n, true)] : [];
      if (o.undated) s.push(pair('Awards with no date, not counted', o.undated, true));
      return s;
    }, short: function (o) { return o.n ? String(o.n) : 'no date'; }, head: function (o) { return o.n ? pl(o.n, 'award') : 'Awards with no date'; } },

    fitness: { words: 'result', undatable: true, read: function (p, rg, out) {
      var events = arr(p.section.events).filter(function (e) { return isObj(e) && typeof e.id === 'string' && e.id; }), known = Object.create(null);
      function of(bag, n, id) { var m = p.section[bag], k = n + '|' + id; return isObj(m) && own(m, k) && filled(m[k]) ? cut(String(m[k]), 20) : ''; }
      events.forEach(function (e) { known[e.id] = true; });
      Object.keys(p.raw).forEach(function (n) {
        events.forEach(function (e) {
          var a = of('results', n, e.id), b = of('post', n, e.id);
          if (a || b) { out.n++; out.rows.push([cut(e.name, 60) || 'Test', a, b, p.label]); }
        });
        ['results', 'post'].forEach(function (bag) {      // a test that was deleted leaves its results behind
          if (isObj(p.section[bag])) Object.keys(p.section[bag]).forEach(function (k) { var i = k.lastIndexOf('|'); if (k.slice(0, i) === n && !known[k.slice(i + 1)] && filled(p.section[bag][k])) out.sum[0]++; });
        });
      });
    }, total: function (o) {
      var s = o.n ? [pair('Tests with a result', o.n, true)] : [];
      if (o.sum[0]) s.push(pair('Results of a deleted test, not listed', o.sum[0]));
      return s;
    }, short: function (o) { return o.n ? pl(o.n, 'test') : 'a deleted test'; }, head: function (o) { return o.n ? 'Results of ' + pl(o.n, 'test') : 'Results of a deleted test'; } }
  };
  var AWARDS_KEPT = 600;      // 042 keeps this many, for all students together

  /* Where this source has the name or a linked one: [{ label, section, raw: { stored name: true }, who, cls, counted, byId }], one for each
     list and name (case and spaces aside). */
  function piles(ctx, source, all, w) {
    var L = linked(all, w, true), out = [], three = source !== 'awards' && source !== 'fitness';
    function put(name, l) {
      if (!L.toks[tok(name)]) return;
      var key = normName(name), at = out.filter(function (p) { return p.list === l && p.name === key; })[0];
      if (!at) {
        var now = !!w.names[key], his = now && (!l || l.cls === w.rosterName) && alone(all, w, key, { five: true, list: l }), old = now && three ? oldNames(all, w) : [], why = '';
        if (!now && three && l.cls === w.rosterName && w.id && own(l.ids, w.id) && normName(l.ids[w.id]) === key && l.off.indexOf(name) < 0 && !Object.keys(l.names).some(function (n) { return w.names[normName(n)]; }))
          his = earlier(all, w, plain(name), { five: true, list: l }) && !oldNames(all, w).length;
        if (now && (!his || old.length)) { var rows = whoElse(all, w, key, { five: true, list: l }); his = false; why = rows ? cures(all, w, { rows: rows, old: old }) : ''; }
        else if (three && !now && !his && l.cls === w.rosterName && w.id && own(l.ids, w.id) && normName(l.ids[w.id]) === key) why = stillHas([{ source: source, name: plain(name) }]);
        out.push(at = { why: why, list: l, name: key, who: plain(name), label: l ? cut(l.name, 40) : '', section: l ? l.section : [], raw: Object.create(null), counted: his,
          byId: his && !!l && !!w.id && own(l.ids, w.id) && normName(l.ids[w.id]) === key,
          cls: l && l.cls !== plain(l.name) ? cut(l.cls, 40) : '', mine: !l || l.cls === w.rosterName });
      }
      at.raw[name] = true;
      return at;
    }
    if (source === 'awards') arr(readDoc(ctx, 'gvb-certificate-maker:awards')).forEach(function (e) {
      if (!isObj(e) || !normName(e.name)) return;
      var p = put(e.name, null);
      if (p) p.section.push(e);
    });
    else toolLists(ctx).forEach(function (l) { if (l.source === source) Object.keys(l.names).forEach(function (n) { put(n, l); }); });
    return out;
  }
  /* Awards under a name that a list of his class still has, that is not on the roster, when he is not in that list (retyped in 006's text list, which gives
     a new id, or a child who left): nothing ties them to him, so it is a sentence on the screen, as for the lists themselves (leftNote). */
  function leftAwards(ctx, all, w, L, dated) {
    var on = all.on[w.rosterName] || {}, lists = [], names = [], seen = Object.create(null);
    if (!w.rosterName) return '';
    all.lists.forEach(function (l) { if (l.cls === w.rosterName && l.source !== 'contracts') lists.push([l.source, l.name, Object.keys(l.toks).filter(function (t) { return !l.off.some(function (n) { return tok(n) === t; }) && !root.NameRecords.earlierOf(nameOf(l, t)); }), l.toks]); });
    ['attendance', 'missing'].forEach(function (k) {
      var d = all.docs[k];
      if (isObj(d) && isObj(d.sections)) Object.keys(d.sections).forEach(function (n) {
        var s = d.sections[n], has = Object.create(null);
        if (!isObj(s) || plain(s.rosterName) !== w.rosterName) return;
        arr(s.students).forEach(function (y) { if (isObj(y) && tok(y.name)) has[tok(y.name)] = !y.kept; });
        lists.push([k, n, Object.keys(has).filter(function (t) { return has[t]; }), has]);
      });
    });
    var from = '';
    arr(readDoc(ctx, 'gvb-certificate-maker:awards')).forEach(function (e) {
      var t = isObj(e) ? tok(e.name) : '';
      if (!t || seen[t] || on[t] || L.toks[t] || !dated(e)) return;
      var l = lists.filter(function (x) { return x[2].indexOf(t) >= 0 && !Object.keys(x[3]).some(function (y) { return L.toks[y]; }); })[0];
      if (!l) return;
      seen[t] = true; names.push(plain(e.name)); from = from || 'the list ' + cut(l[1], 40) + ' in ' + TOOLS[l[0]];
    });
    return names.length ? 'There are awards for ' + some(names, 4) + ' too, who ' + (names.length > 1 ? 'are' : 'is') + ' not on the roster of ' + cut(w.rosterName, 40) + ' but still in ' + from + '.' : '';
  }
  function nameOf(l, t) { return Object.keys(l.names).filter(function (n) { return tok(n) === t; })[0] || ''; }
  function readMore(source) {
    var T = MORE[source];
    return function (ctx, who) {
      var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null }, w = cleanWho(who);
      if (!rg.ok) return badRange(source);
      var rs = T.undatable ? 'No dates' : rangeText(rg);
      if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData(source, rs);
      rg.open = rg.from === null && rg.to === null;
      var all = people(ctx), res = blankResult(source, rs), sheet = isObj(ctx.include);
      function read(list) {
        var out = { n: 0, rows: [], sum: [0, 0, 0, 0, 0, 0], undated: 0, live: false, open: rg.open };
        if (list.length === 1 && list[0].out) return list[0].out;      // read once already
        list.forEach(function (p) { T.read(p, rg, out); });
        out.total = T.total(out);
        if (!T.undatable) out.rows.sort(function (x, y) { return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0; });
        return out;
      }
      var found = piles(ctx, source, all, w).filter(function (p) { p.out = read([p]); return p.out.total.length > 0; });
      var his = found.filter(function (p) { return p.counted; }), held = found.filter(function (p) { return !p.counted; });
      held.sort(function (a, b) { return a.mine === b.mine ? 0 : a.mine ? -1 : 1; });
      /* columns and rows of some piles: the list is named only when there are several */
      function table(out, list) {
        var cols = res.columns.slice(), many = list.length > 1 && cols[cols.length - 1] === 'List';
        var drop = cols[cols.length - 1] === 'List' && !many;
        return { columns: drop ? cols.slice(0, -1) : cols, rows: out.rows.slice(0, 10).map(function (r) { return drop ? r.slice(0, -1) : r.slice(); }), total: out.rows.length };
      }
      function group(list, counted, key) {
        var o = read(list), t = table(o, list), p = list[0];
        return { key: key, counted: counted, why: counted ? '' : p.why, n: o.n, short: T.short(o), summary: o.total, columns: t.columns, rows: t.rows, total: t.total, list: list,
          head: counted ? '' : T.head(o) + ' for ' + p.who + (p.label ? ' under ' + p.label : '') + (p.cls ? ', a list of ' + p.cls : '') };
      }
      var groups = (his.length ? [group(his, true, '["his"]')] : []).concat(held.map(function (p) { return group([p], false, JSON.stringify([p.label ? p.list.name : '', p.name])); }));
      var used = [];
      res.heldCount = 0; res.included = 0;
      groups.forEach(function (g, i) {
        if (sheet ? i < MAX_GROUPS && ticked(ctx, source, g.key) : g.counted) { used = used.concat(g.list); if (sheet) res.included++; } else res.heldCount++;
      });
      res.asked = sheet;
      res.moreGroups = Math.max(0, groups.length - MAX_GROUPS);
      res.groups = groups.slice(0, MAX_GROUPS).map(function (g) { return withWhy({ key: g.key, counted: g.counted, head: g.head, n: g.n, short: g.short, summary: g.summary, columns: g.columns, rows: g.rows, total: g.total }, g); });
      /* a list of his class that he is not in has records under a name that is not on its roster now (retyped in 006's text list, or a child who left) */
      var L = linked(all, w, true), old = [], where = '';
      if (source !== 'awards' && w.rosterName) toolLists(ctx).forEach(function (l) {
        if (l.source !== source || l.cls !== w.rosterName || Object.keys(l.toks).some(function (t) { return L.toks[t]; })) return;
        Object.keys(l.names).forEach(function (n) {
          var t = tok(n), raw = Object.create(null);
          raw[n] = true;
          if ((all.on[w.rosterName] || {})[t] || !read([{ section: l.section, raw: raw, label: '' }]).total.length) return;
          old.push(plain(n)); where = where || cut(l.name, 40);
        });
      });
      if (source === 'awards') res.leftNote = leftAwards(ctx, all, w, L, function (e) { return !isIso(e.iso) || inRange(rg, e.iso); });
      else res.leftNote = old.length ? 'The list ' + where + ' there still has ' + some(old, 4) + ', who ' + (old.length > 1 ? 'are' : 'is') + ' not on the roster of ' + cut(w.rosterName, 40) + '.' : '';
      res.ambiguous = res.heldCount > 0;
      res.noteTeacherOnly = res.ambiguous || res.leftNote !== '';
      if (!groups.length) { res.note = NOTHING; return res; }
      // what the tool no longer keeps: a full store starts at its oldest day
      var oldest = '';
      (sheet ? used : found).forEach(function (p) {
        var full = p.section, days = arr(full.history), from = '';
        function older(d) { if (d && (from === '' || d < from)) from = d; }
        if (source === 'points' && days.length >= T.days) days.forEach(function (h) { if (isObj(h)) older(pointDay(h)); });
        if (source === 'passes' && (days.length >= T.days || arr(full.log).length >= T.live)) {
          days.forEach(function (h) { if (isObj(h)) older(num(h.dateMs) !== null ? localIso(h.dateMs) : parsed(h.date)); });
          arr(full.log).forEach(function (r) { if (isObj(r) && num(r.outMs) !== null) older(localIso(r.outMs)); });
        }
        if (from > oldest) oldest = from;
      });
      if (source === 'awards') { var log = arr(readDoc(ctx, 'gvb-certificate-maker:awards')); if (log.length >= AWARDS_KEPT) oldest = log.reduce(function (d, e) { return isObj(e) && isIso(e.iso) && (d === '' || e.iso < d) ? e.iso : d; }, ''); }
      res.keptFrom = oldest && (rg.from === null || rg.from < oldest) ? oldest : '';
      if (!used.length) return res;
      var out = read(used), t = table(out, used);
      res.summary = out.total; res.columns = t.columns; res.rows = t.rows; res.total = t.total;
      res.boardLeft = source === 'points' && out.n > 0 && out.sum[3] !== 0;
      res.matchedBy = used.every(function (p) { return p.byId; }) ? 'id' : 'name';
      return res;
    };
  }

  var READERS = { flags: readFlags, attendance: readAttendance, missing: readMissing, contacts: readContacts,
    points: readMore('points'), passes: readMore('passes'), reading: readMore('reading'), awards: readMore('awards'), fitness: readMore('fitness') };
  var ORDER = ['flags', 'attendance', 'missing', 'contacts', 'points', 'passes', 'reading', 'awards', 'fitness'];
  function guard(source) {
    return function (ctx, who) {
      if (!root.NameRecords) throw new Error('student-snapshot.js needs name-records.js');      // it knows the names that were kept apart: without it nothing is shown and nothing prints
      try { return READERS[source](ctx, who); } catch (e) {
        var res = noData(source, '');
        if (own(MORE, source)) { res.failed = true; res.note = ''; }      // 'nothing was found' would not be true
        return res;
      }
    };
  }
  var readers = {};
  ORDER.forEach(function (k) { readers[k] = guard(k); });
  function collect(ctx, who) {
    during = {};
    try { return ORDER.map(function (k) { return readers[k](ctx, who); }); } finally { during = null; }
  }

  var api = root.StudentSnapshot || {};
  api.attention = attention;
  api.readers = readers;
  api.collect = collect;
  api.rangeFor = rangeFor;
  api.normName = normName;
  api.NOTHING = NOTHING;
  api.NO_ASSIGNMENTS = NO_ASSIGNMENTS;
  root.StudentSnapshot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
