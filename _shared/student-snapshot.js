/* student-snapshot.js — StudentSnapshot: readers over other tools' keys (WG04 made it; WG01 part a extends it).
   Pure: no DOM, no storage, no clock of its own. The caller passes a reader and a date, and nothing is ever
   written, so this is safe to load anywhere. Nothing here holds a reference into the caller's store: every
   value returned is a fresh string, number or array.

   WHO MAY CALL WHAT (a privacy line, not a style note)
     attention()            COUNTS ONLY. It returns four numbers (one may be null) and never a name, an id or a
                            class name, so a panel built on it can sit on a projector. 010 uses it.
     readers.*, collect()   ONE NAMED STUDENT. They return that student's own rows (dates, titles, outcomes),
                            so they are for 006's student snapshot (a teacher's screen and a printed sheet)
                            and for nothing else. Never 010, never 087's class screen, never a share link, an
                            export, a handoff or a URL. Nothing in the repo calls them yet (WG01 part b is the
                            first caller).

   API

     StudentSnapshot.attention(ctx) -> { absentToday, missing2plus, followUpsDue, passesOver }

       ctx = { read(key), today, now?, StudentFlags? }
         read(key)     the stored value parsed from JSON (or null) for a key; the Store envelope { v, data } or
                       the bare document are both fine; a missing, junk or throwing key counts as nothing.
         today         'YYYY-MM-DD', the teacher's local date (default: today by the machine's clock).
         now           milliseconds, for "minutes out" on a pass still out (default Date.now()).
         StudentFlags  _shared/student-flags.js's object (default: the global one).

       absentToday   students flagged absent today in crh_flags_v1 (006 sets it).
       missing2plus  students with 2 or more "M" marks in one 124 section (mwt_v1), counted per section.
       followUpsDue  null while no pcl_entries_v1 entry carries a follow-up date (068 not used that way yet);
                     otherwise entries with followUp <= today and not followDone.
       passesOver    001 hall passes (hall-pass-log-sections) that ran past their destination's overtime today:
                     today's log rows (durationMin) plus the passes still out (minutes out so far). A pass to a
                     destination with no overtime counts as never over.

       A reader that finds nothing gives 0 (followUpsDue: null), never an error.

     StudentSnapshot.readers.{ flags, attendance, missing, contacts }(ctx, who) -> result
     StudentSnapshot.collect(ctx, who) -> [flags, attendance, missing, contacts] results, in that order
     StudentSnapshot.rangeFor(kind, today) -> { from, to } | null | { error: 'range' }   kind '30d' | 'year' | 'all'
                    'all' is null (every date). An unknown kind or a today that is not a real date is the MARKED ERROR
                    { error: 'range', from: null, to: null }, which every reader refuses; it is never "all dates".
     StudentSnapshot.normName(s)    the same function as Roster.normKey (_shared/roster.js)

       ctx = { read(key), today, range, maxRows? }
         maxRows { attendance, contacts }  raises the rows returned beyond the default 10 and 5 (never lowers; total is unchanged)
         range   null / undefined = every date; { from, to } = 'YYYY-MM-DD' text, both ends included, either
                 end may be null (open). A range with an end that is not a real date, or the marked error, makes
                 the reader give an empty result whose note says so (never "all dates" by accident).
       who = { id, name, rosterName }   the roster record of one student, as Roster.getStudents gives it:
                 id (a '' or missing id is allowed: that student is found by name only), name (never the
                 preferred name), rosterName (the np_rosters name of the class they are on).

       keptNote   (fix pass 2) the teacher's sentence for records held under this child's name, naming where they are kept ('3 marks
                  for a Tom Ek are kept under A day (copy) and are not counted here.'); screen only, never printed, '' when none.

       result = { source, tool, label, href, matchedBy, ambiguous, range, note, summary, columns, rows, total,
                  teacherOnly, ...extra }
         source     'flags' | 'attendance' | 'missing' | 'contacts'
         tool       '006' | '123' | '124' | '068'      label  the heading        href  the tool's page file name
         matchedBy  'id' | 'name' | null. 'name' means the record was found by the student's NAME, not an id: part (b)
                    prints "matched by name" beside it. null: nothing found, or nothing could be shown.
         ambiguous  true when something that might be this student's was HELD BACK because it could be another's.
                    summary and rows then hold only what is proved by id (often nothing), and note says what was held
         range      text saying what dates were used ('All dates', 'From 2026-11-27 to 2026-12-25'), or '' for flags
         note       plain sentences for the page, or '': nothing found, something held back, a record found under the
                    name but not matched, a range cut short. Show it whenever it is not ''.
         summary    [[label, value], ...] strings. EMPTY, never zeros, when a record exists that could not be matched.
         columns    the names of the cells of a row (['Date', 'Mark', 'Section'] ...), [] for flags
         rows       [[...], ...] strings, capped (below)      total  how many rows there were before the cap
         teacherOnly  true for flags: for the teacher's own screen, not for a sheet a family sees
         noteTeacherOnly  true when `note` names a class or section (held back, found, 'Also on P3'): keep it off a
                    family's sheet. Notes that name nobody (an edited entry, the 200 days) are false.
         heldCount  (123, 124, 068) how many sections or entries that MAY be this student's were held back and are not in
                    the numbers: 0 means nothing was held back (a namesake known to be another student, an entry tied to
                    another id, no record at all). Absent (an old result or an error result): treat it as held back.
         sectionCount  (123, 124) how many sections the numbers come from; summary labels carry '<section>: ' when it is more than one.
                    124 with no assignment at all in the dates says 'No assignments are entered for this class.' in
                    its note and has an empty summary (a gap, never '0 assignments').
         attendance rows [date, 'Absent' | 'Tardy' | 'Excused', section], the last 10 non-present days, newest first.
                    Excused is its own count and is never called absent. 123 keeps only the last 200 days (the
                    number is read in the suite from 123's own code): when the range starts before the oldest day
                    kept and the store reaches back to the limit, counts start on the cutoff, and note and range say so.
         missing    rows [title, due date or 'No due date', section], missing items by due date. A missing item with no
                    due date stays under any range; a LATE item with no due date is counted only for all dates.
                    Excused is not counted.
         contacts   ctx.showHeld === true (006's 'Show them anyway', teacher's screen only, never printed): when the name is shared
                    (ambiguous) the entries under the name are shown too, matchedBy 'name', heldShown true, and the
                    'only entries tied by id' note is left out; an entry tied to ANOTHER student's id is still never shown.
                    rows [date, method, reason, outcome], the last 5 in the range, newest first, outcome cut at
                    120 characters (whole characters) plus an ellipsis. extra: followUpsDue (a number, or null
                    when no entry carries a follow-up date; not limited by the range).

       MATCHING (a wrong student is the worst fault, so every doubt means "hold it back and say so"):
         123, 124   the section student with who.id, in ANY section whatever its class is now called (ids are random
                    per student; a class renamed in 006 or a child moved keeps its id), each section labelled; else
                    the one student of the same normalized name, only in a section of the same rosterName, and only
                    when that student's id is not another student's real id, and only when no other roster (or
                    orphan record) on the machine holds the name under another id (a COPY of this class, below, does
                    not count). Two same-name students in a
                    section: that section is ambiguous (held back, named in the note; sections matched by id stay).
                    A name found but not accepted (another real id: a class made again or a student who left; a
                    typed name in a section of no class; a section of another class) is said in the note, never
                    shown, and never turned into zero counts.
         copies     two classes are copies (A/B days, a duplicated class) when they share at least 5 normalized names and at
                    least 80% of the LARGER one's names: the same name in both is one child, no clash, and a section of
                    the copy that holds the child under the copy's id is shown (labelled). Only the two classes asked
                    about, never chained. A name that stands twice in one class stays a clash. An advisory drawn from
                    several classes is not a copy: held back (part (b) offers 'show them anyway', on screen only).
         068        entries name the student as text only: pcl_idnames_v1.ids[who.id] (follows a rename) else who.name,
                    normalized. If ANY roster (np_rosters, crh_students_v1 students or orphans) holds that name under
                    another id or without an id in another class, or a second id in the map has it: ambiguous, no
                    rows ('Also on <class>: the contact log keeps names only ...'). The same id in another roster is
                    no clash. An entry whose own id is 124's 'mwt-<date>-<class>-<student id>' with ANOTHER real
                    student id is left out and not counted; with this student's id it is shown even when the name
                    is ambiguous. 068's Edit can change an entry's student and keep its id: an entry is this student's by its
                    id ONLY IF its name is this student's too; otherwise it is held back (a note that names no one). The
                    student whose name it now bears judges it by the name (the id's owner has another name).
                    A class deleted in the Name Picker (gone from np_rosters) holds no one.
         flags      by id only.
         Names are compared with normName: case and runs of spaces do not matter; accents and punctuation DO (José
         is not Jose). The preferred name is never used.

       KNOWN LIMITS (cannot be told from the stored data): 123 itself moves the marks of a student who left to a
       new student of the same name (syncStudents); a typed name (123 'n:', 124 's1', 068) of a child who left, then
       a new child of that name after the roster was made again with no trace of the old id; two children of one name
       in different classes in 068 when neither roster holds the name any more. */
(function (root) {
  'use strict';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isIso(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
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

  function missing2plus(ctx) {
    var raw = safeRead(ctx, 'mwt_v1');
    var doc = isObj(raw) && isObj(raw.sections) ? raw : (isObj(raw) && isObj(raw.data) ? raw.data : null);
    if (!isObj(doc) || !isObj(doc.sections)) return 0;
    var n = 0;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !Array.isArray(s.assignments) || !isObj(s.cells)) return;
      var live = {};
      s.students.forEach(function (st) { if (isObj(st) && typeof st.id === 'string' && st.id) live[st.id] = 0; });
      s.assignments.forEach(function (a) {
        if (!isObj(a) || typeof a.id !== 'string' || !own(s.cells, a.id) || !isObj(s.cells[a.id])) return;
        var row = s.cells[a.id];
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
  function readDoc(ctx, key) { return unwrap(safeRead(ctx, key)); }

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
  var NO_ASSIGNMENTS = 'No assignments are entered for this class.';

  var SOURCES = {
    flags:      { tool: '006', label: 'Flags',               href: '006-class-roster-hub.html',     columns: [] },
    attendance: { tool: '123', label: 'Attendance',          href: '123-attendance-lunch-count.html', columns: ['Date', 'Mark', 'Section'] },
    missing:    { tool: '124', label: 'Missing work',        href: '124-missing-work-tracker.html', columns: ['Assignment', 'Due', 'Section'] },
    contacts:   { tool: '068', label: 'Family contacts',     href: '068-parent-contact-log.html',   columns: ['Date', 'Method', 'Reason', 'Outcome'] }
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
    return blankResult(source, rangeStr, 'No data in ' + SOURCES[source].label + ' for this student.');
  }
  function badRange(source) {
    return blankResult(source, '', 'The date range was not understood, so nothing is shown from ' + SOURCES[source].label + '.');
  }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* who, cleaned: strings only; id '' when there is none. */
  function cleanWho(who) {
    if (!isObj(who)) return null;
    var id = typeof who.id === 'string' && who.id.length <= MAX_ID ? who.id : '';
    var name = typeof who.name === 'string' ? who.name : '';
    var roster = typeof who.rosterName === 'string' ? plain(who.rosterName) : '';
    if (!id && !normName(name)) return null;
    return { id: id, nameKey: normName(name), rosterName: roster, display: plain(name) };
  }
  /* An id that stands for a name (123's 'n:<name>', 124's 's1', or none), not for a student of 006's roster. */
  function nameKeyedId(id) { return typeof id !== 'string' || id === '' || id.slice(0, 2) === 'n:' || /^s\d{1,6}$/.test(id); }

  /* What the machine knows of its rosters, read once per reader call: np_rosters (who is on a class) and
     crh_students_v1 (the ids; students and orphan records). When np_rosters is readable it decides which classes
     exist (a class deleted in the Name Picker leaves its records behind in crh_students_v1 and is ignored); when it
     is not, the records are all there is. -> { rosters: { name: { names: [normalized, with repeats], set, recs } },
     owners: { id: { name, rosters } } } */
  function machine(ctx) {
    var np = readDoc(ctx, 'np_rosters'), cr = readDoc(ctx, 'crh_students_v1');
    var lists = isObj(np) ? np : {}, recs = isObj(cr) && isObj(cr.rosters) ? cr.rosters : {};
    var live = Object.keys(lists).length ? lists : recs, out = { rosters: Object.create(null), owners: Object.create(null) };
    Object.keys(live).forEach(function (r) {
      var rec = isObj(recs[r]) ? recs[r] : {}, students = Array.isArray(rec.students) ? rec.students : [], orphans = Array.isArray(rec.orphans) ? rec.orphans : [];
      var names = [], set = Object.create(null), list = [];
      function add(n) { var k = normName(n); if (k) { names.push(k); set[k] = true; } }
      if (Array.isArray(lists[r])) lists[r].forEach(add);
      students.forEach(function (st) {
        if (!isObj(st)) return;
        if (!Array.isArray(lists[r])) add(st.name);
        else if (!set[normName(st.name)]) add(st.name);
        list.push({ id: typeof st.id === 'string' ? st.id : '', name: normName(st.name), orphan: false });
      });
      orphans.forEach(function (st) { if (isObj(st)) list.push({ id: typeof st.id === 'string' ? st.id : '', name: normName(st.name), orphan: true }); });
      out.rosters[r] = { names: names, set: set, recs: list };
      list.forEach(function (x) {
        if (!x.id) return;
        var o = out.owners[x.id] || (out.owners[x.id] = { name: x.name, rosters: [] });
        o.rosters.push(r);
      });
    });
    return out;
  }
  /* Two classes that are copies of each other hold the same children (A/B-day copies, a duplicated class): they share at
     least 5 names and at least 80% of the LARGER one's names. Only the two asked about, never chained. */
  function isCopy(mach, a, b) {
    var A = mach.rosters[a], B = mach.rosters[b];
    if (!A || !B || a === b) return false;
    var na = Object.keys(A.set), nb = Object.keys(B.set), inter = 0;
    na.forEach(function (k) { if (B.set[k]) inter++; });
    return inter >= 5 && inter * 5 >= 4 * Math.max(na.length, nb.length);
  }
  function machRoster(mach, r) { return mach.rosters[r] ? mach.rosters[r].names : []; }
  function countOf(list, key) { var n = 0; list.forEach(function (k) { if (k === key) n++; }); return n; }

  /* An id that is only on copies of the student's class, where the name stands once: the same child under the copy's id */
  function copyTwin(mach, owner, w, key) {
    return !!owner && owner.name === key && owner.rosters.every(function (r) { return r !== w.rosterName && isCopy(mach, r, w.rosterName) && countOf(machRoster(mach, r), key) < 2; }) &&
      countOf(machRoster(mach, w.rosterName), key) < 2;
  }

  /* Who else on this machine holds the name: the classes that list it under another id, or without an id in another
     class, or twice in one class. The same id in another class (a moved student, a handoff copy) is the same student;
     a class that is a COPY of the student's own holds the same children, so the same name there is the same child
     (unless the name stands twice in either). -> sorted class names. A student who left may leave an orphan record. */
  function otherHolders(mach, key, w) {
    var out = {}, own = mach.rosters[w.rosterName];
    Object.keys(mach.rosters).forEach(function (r) {
      var R = mach.rosters[r];
      var left = R.recs.some(function (x) { return x.orphan && x.name === key; });   // a child who left that class but whose record is kept
      if (!R.set[key] && !left) return;
      var twice = countOf(R.names, key) > 1;
      if (twice) { out[plain(r)] = true; return; }
      if (r !== w.rosterName && own && isCopy(mach, r, w.rosterName) && countOf(own.names, key) < 2) return;
      var studentsWith = 0;
      function consider(id, orphan) {
        var me = id !== '' ? id === w.id : (!orphan && r === w.rosterName);
        if (!me && w.id === '' && !orphan && r === w.rosterName) me = true;
        if (!me) out[plain(r)] = true;
      }
      R.recs.forEach(function (x) { if (!x.orphan && x.name === key) { studentsWith++; consider(x.id, false); } });
      if (!studentsWith && R.set[key]) consider('', false);
      R.recs.forEach(function (x) { if (x.orphan && x.name === key) consider(x.id, true); });
    });
    return Object.keys(out).sort();
  }

  /* Find the student in one 123/124 section:
       { how: 'id' | 'name' | 'ambiguous' | 'found' | 'none', sid }
     'found' = the name is there but the record cannot be accepted as this student (another real id, a section of
     another class), which is said to the teacher, never shown and never counted as zero. */
  function matchSection(section, w) {
    var students = section.students, secRoster = plain(section.rosterName);
    var byId = [], same = [], i, st;
    for (i = 0; i < students.length; i++) {
      st = students[i];
      if (!isObj(st)) continue;
      if (w.id && st.id === w.id) byId.push(st);
      if (w.nameKey && normName(st.name) === w.nameKey) same.push(st);
    }
    if (byId.length > 1) return { how: 'ambiguous' };
    if (byId.length === 1) return { how: 'id', sid: byId[0].id };    // an id is random per student: any section, whatever its class is called now
    if (!same.length) return { how: 'none' };
    if (secRoster !== w.rosterName) return { how: 'found', sid: same[0].id };
    if (same.length > 1) return { how: 'ambiguous' };
    if (typeof same[0].id !== 'string' || same[0].id === '') return { how: 'found' };
    if (w.id && !nameKeyedId(same[0].id)) return { how: 'found', sid: same[0].id };
    return { how: 'name', sid: same[0].id };
  }

  /* The sections of a doc that hold this student:
       { list: [{ name, section, sid, how }], held: [section names held back as ambiguous],
         found: [section names], other: [sections where another live student has this name],
         clash: [other rosters holding the name] }
     A name-only match is also held back when another roster (or an orphan) holds the name under another id. */
  function matchSections(ctx, doc, w, needs) {
    var out = { list: [], held: [], found: [], other: [], clash: [] };
    if (!isObj(doc) || !isObj(doc.sections)) return out;
    var mach = null, holders = null;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !needs(s)) return;
      var m = matchSection(s, w), label = cut(name, 40);
      if (m.how === 'name' || (m.how === 'found' && m.sid && !nameKeyedId(m.sid))) {
        if (mach === null) mach = machine(ctx);
      }
      if (m.how === 'name') {
        if (holders === null) holders = otherHolders(mach, w.nameKey, w);
        if (holders.length) { m = { how: 'ambiguous' }; out.clash = holders; }
      } else if (m.how === 'found' && m.sid && !nameKeyedId(m.sid)) {
        // another real id that the machine knows as a live student of another class, same name: in all
        // likelihood the other child. It is said, as another student's (a small class kept twice looks just the same). A copy of this class holds the same child: say it.
        var own = mach.owners[m.sid];
        if (own && own.name === w.nameKey) {
          var copies = own.rosters.every(function (r) { return r !== w.rosterName && isCopy(mach, r, w.rosterName); });
          if (!own.rosters.some(function (r) { return r === w.rosterName || isCopy(mach, r, w.rosterName); })) { out.other.push(label); return; }
          if (copies && countOf(machRoster(mach, w.rosterName), w.nameKey) < 2) m = { how: 'copy', sid: m.sid };   // a copy of this class: the same child (the name stands once)
        }
      }
      if (m.how === 'ambiguous') out.held.push(label);
      else if (m.how === 'found') out.found.push(label);
      else if (m.how !== 'none') out.list.push({ name: label, section: s, sid: m.sid, how: m.how });
    });
    return out;
  }
  /* 'id' when every section is tied by id or is a copy of the student's class and one is tied by id; else 'name' */
  function howOf(list) {
    return list.every(function (m) { return m.how === 'id' || m.how === 'copy'; }) && list.some(function (m) { return m.how === 'id'; }) ? 'id' : 'name';
  }

  /* The notes that explain what is held back or not matched. */
  function heldNote(label, m) {
    var t = 'More than one student could be this one in ' + listOf(m.held) + ', so ' + (m.held.length === 1 ? 'that section is' : 'those sections are') +
      ' held back from ' + label + '.';
    if (m.clash.length) t = 'Another student with this name is on ' + listOf(m.clash) + ', so records kept under the name alone in ' + listOf(m.held) + ' are held back from ' + label + '.';
    return t;
  }
  function foundNote(m) {
    var t = [];
    if (m.found.length) t.push('A record under this name was found in ' + listOf(m.found) + ' but could not be matched to this student.');
    if (m.other.length) t.push('Another student entry with this name is in ' + listOf(m.other) + '; it is not counted here.');
    return t.join(' ');
  }
  /* The result for a 123/124 reader when no section can be shown. */
  function nothingShown(source, rs, m, hc, w) {
    var kept = keptNote(source, hc, w);
    if (m.held.length) { var r = blankResult(source, rs, heldNote(SOURCES[source].label, m)); r.ambiguous = true; r.noteTeacherOnly = true; r.heldCount = hc.n; r.keptNote = kept; return r; }
    if (m.found.length || m.other.length) { var f = blankResult(source, rs, foundNote(m)); f.noteTeacherOnly = true; f.heldCount = hc.n; f.keptNote = kept; return f; }
    if (hc.n) { var h = blankResult(source, rs, ''); h.noteTeacherOnly = true; h.heldCount = hc.n; h.keptNote = kept; return h; }
    var nd = noData(source, rs); nd.heldCount = 0; return nd;
  }
  /* Of the matched sections, those that may be shown: when any section is held back only the id matches stay. */
  function shown(m) { return m.held.length ? m.list.filter(function (h) { return h.how === 'id' || h.how === 'copy'; }) : m.list; }

  /* NO GUESSING WHOSE THEY ARE (fix pass 2). Whatever record in the chosen dates sits under this child's name (or their id)
     and is not counted as this child's is HELD, whichever id it hangs on: an orphan, a copy, a merged class, a known
     namesake, a section matched only by name while another is held. An undated one counts too; one outside the dates does
     not (the same rule as for the shown ones). `kind` 'attendance' | 'missing'; `shownSids` { section name: the sid shown }
     -> { n: sections holding such records, records, where: [labels] }. */
  function heldScan(kind, doc, w, rg, shownSids, needs) {
    var out = { n: 0, records: 0, where: [] };
    if (!isObj(doc) || !isObj(doc.sections)) return out;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !needs(s)) return;
      var skip = own(shownSids, name) ? shownSids[name] : null, seen = {}, count = 0, due = {};
      if (kind === 'missing') (Array.isArray(s.assignments) ? s.assignments : []).forEach(function (a) { if (isObj(a) && typeof a.id === 'string') due[a.id] = a.due; });
      s.students.forEach(function (st) {
        if (!isObj(st)) return;
        var sid = st.id;
        if (!((w.id && sid === w.id) || (w.nameKey && normName(st.name) === w.nameKey))) return;
        if (skip !== null && sid === skip) return;
        var key = typeof sid === 'string' ? sid : '';
        if (key === '' || own(seen, key)) return;
        seen[key] = true;
        if (kind === 'attendance') {
          Object.keys(s.days).forEach(function (date) {
            var d = s.days[date];
            if (isIso(date) && !inRange(rg, date)) return;
            if (isObj(d) && isObj(d.a) && own(d.a, key) && d.a[key]) count++;
          });
        } else {
          Object.keys(s.cells).forEach(function (aid) {
            var row = s.cells[aid];
            if (!isObj(row) || !own(row, key) || !row[key]) return;
            if (isIso(due[aid]) && !inRange(rg, due[aid])) return;
            count++;
          });
        }
      });
      if (count) { out.n++; out.records += count; out.where.push(cut(name, 40)); }
    });
    return out;
  }
  function shownSidMap(list) {
    var o = Object.create(null);
    list.forEach(function (h) { if (typeof h.sid === 'string' && h.sid) o[h.name] = h.sid; });
    return o;
  }
  /* The teacher's sentence for what is held: 'N marks for a Tom Ek are kept under A day (copy).' (screen only) */
  function keptNote(kind, hc, w) {
    if (!hc.n) return '';
    var what = kind === 'attendance' ? pl(hc.records, 'mark') : pl(hc.records, 'entry', 'entries');
    return what + ' for a ' + (w.display || 'student of this name') + ' ' + (hc.records === 1 ? 'is' : 'are') + ' kept under ' + listOf(hc.where) + ' and ' + (hc.records === 1 ? 'is' : 'are') + ' not counted here.';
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
  function readAttendance(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('attendance');
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('attendance', rangeText(rg));
    var adoc = readDoc(ctx, 'alc_v1'), aneeds = function (s) { return isObj(s.days); };
    var m = matchSections(ctx, adoc, w, aneeds);
    var list = shown(m), hc = heldScan('attendance', adoc, w, rg, shownSidMap(list), aneeds);
    if (!list.length) return nothingShown('attendance', rangeText(rg), m, hc, w);
    // 123 keeps only the last ALC_KEEP_DAYS days (it prunes the rest when its page opens). When the range starts
    // before the oldest day kept and that day is at the limit, the days before it are gone, not zero: the counts
    // start at the cutoff and the note and the range words say so.
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now()), cutoff = addDays(today, -ALC_KEEP_DAYS), keepNote = '', oldest = '';
    if (rg.to !== null && rg.to < cutoff) {     // wholly before what 123 keeps: nothing there, which is not zero
      var gone = blankResult('attendance', rangeText(rg), 'No attendance is kept for these dates: 123 keeps the last ' + ALC_KEEP_DAYS + ' days, from ' + cutoff + '.');
      gone.matchedBy = howOf(list);
      return gone;
    }
    list.forEach(function (h) {
      Object.keys(h.section.days).forEach(function (d) { if (isIso(d) && (oldest === '' || d < oldest)) oldest = d; });
    });
    if (oldest !== '' && oldest <= addDays(cutoff, 14) && (rg.from === null || rg.from < cutoff)) {
      rg = { ok: true, from: cutoff, to: rg.to };
      keepNote = 'Attendance is kept for the last ' + ALC_KEEP_DAYS + ' days: counts start on ' + cutoff + '.';
    }
    var rs = rangeText(rg);
    var res = blankResult('attendance', rs), rows = [], multi = list.length > 1;
    res.matchedBy = howOf(list);
    list.forEach(function (hit) {
      var days = hit.section.days, a = 0, t = 0, e = 0, marked = 0;
      Object.keys(days).forEach(function (date) {
        var d = days[date];
        if (!inRange(rg, date) || !isObj(d) || !isObj(d.a) || !own(d.a, hit.sid)) return;
        var mark = d.a[hit.sid];
        if (mark !== 'P' && mark !== 'A' && mark !== 'T' && mark !== 'E') return;
        marked++;
        if (mark === 'A') { a++; rows.push([date, 'Absent', hit.name]); }
        else if (mark === 'T') { t++; rows.push([date, 'Tardy', hit.name]); }
        else if (mark === 'E') { e++; rows.push([date, 'Excused', hit.name]); }
      });
      var pre = multi ? hit.name + ': ' : '';
      res.summary.push([pre + 'Absent', pl(a, 'absence')], [pre + 'Tardy', pl(t, 'tardy', 'tardies')],
        [pre + 'Excused', pl(e, 'day') + ' excused'], [pre + 'Days marked', String(marked)]);
    });
    rows.sort(function (x, y) { return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0); });
    res.total = rows.length;
    res.rows = rows.slice(0, rowCap(ctx, 'attendance', 10));
    var notes = [];
    if (m.held.length) { res.ambiguous = true; notes.push(heldNote('Attendance', m)); }
    if (m.found.length || m.other.length) notes.push(foundNote(m));
    res.keptNote = keptNote('attendance', hc, w);
    res.noteTeacherOnly = m.held.length > 0 || m.found.length > 0 || m.other.length > 0 || hc.n > 0;
    res.heldCount = hc.n;
    res.sectionCount = list.length;
    if (keepNote) notes.push(keepNote);
    res.note = notes.join(' ');
    return res;
  }

  /* ---- 124 missing work ---- */
  function readMissing(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('missing');
    var rs = rangeText(rg), open = rg.from === null && rg.to === null;
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('missing', rs);
    var mdoc = readDoc(ctx, 'mwt_v1'), mneeds = function (s) { return Array.isArray(s.assignments) && isObj(s.cells); };
    var m = matchSections(ctx, mdoc, w, mneeds);
    var list = shown(m), hc = heldScan('missing', mdoc, w, rg, shownSidMap(list), mneeds);
    if (!list.length) return nothingShown('missing', rs, m, hc, w);
    var res = blankResult('missing', rs), rows = [], multi = list.length > 1;
    res.matchedBy = howOf(list);
    var entered = 0;
    list.forEach(function (hit) {
      var miss = 0, late = 0, cells = hit.section.cells, here = 0;
      hit.section.assignments.forEach(function (a) {
        if (isObj(a) && typeof a.id === 'string' && (!isIso(a.due) || inRange(rg, a.due))) here++;
        if (!isObj(a) || typeof a.id !== 'string' || !own(cells, a.id) || !isObj(cells[a.id]) || !own(cells[a.id], hit.sid)) return;
        var due = isIso(a.due) ? a.due : '';
        var mark = cells[a.id][hit.sid];
        if (mark === 'M') {
          if (due && !inRange(rg, due)) return;           // a missing item with no due date stays under any range
          miss++; rows.push([cut(a.title, MAX_TEXT) || 'Untitled', due || 'No due date', hit.name]);
        } else if (mark === 'L') {
          if (due ? !inRange(rg, due) : !open) return;    // a late item with no due date cannot be placed in a range: counted only for all dates
          late++;
        }
      });
      var pre = multi ? hit.name + ': ' : '';
      entered += here;
      // a class with no assignment in these dates has nothing to be missing from: that is a gap, never "0 assignments"
      if (!here) res.summary.push([pre + 'Missing', 'No assignments entered']);
      else res.summary.push([pre + 'Missing', pl(miss, 'assignment')], [pre + 'Turned in late', pl(late, 'assignment')]);
    });
    if (!entered) res.summary = [];
    rows.sort(function (x, y) {
      var dx = x[1] === 'No due date' ? '9999-99-99' : x[1], dy = y[1] === 'No due date' ? '9999-99-99' : y[1];
      return dx < dy ? -1 : dx > dy ? 1 : (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
    });
    res.rows = rows; res.total = rows.length;
    var notes = [];
    if (m.held.length) { res.ambiguous = true; notes.push(heldNote('Missing work', m)); }
    if (m.found.length || m.other.length) notes.push(foundNote(m));
    res.keptNote = keptNote('missing', hc, w);
    res.noteTeacherOnly = m.held.length > 0 || m.found.length > 0 || m.other.length > 0 || hc.n > 0;
    res.heldCount = hc.n;
    res.sectionCount = list.length;
    if (!entered) notes.unshift(NO_ASSIGNMENTS);
    res.note = notes.join(' ');
    return res;
  }

  /* 124 writes a contact entry's id as 'mwt-<date>-<class>-<student id>': the student id is what follows the last '-'. */
  function entryStudentId(e) {
    var id = e.id;
    if (typeof id !== 'string' || id.slice(0, 4) !== 'mwt-') return '';
    var i = id.lastIndexOf('-');
    return i > 3 && /^mwt-\d{4}-\d{2}-\d{2}-/.test(id) ? id.slice(i + 1) : '';
  }

  /* ---- 068 family contacts ---- */
  function readContacts(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('contacts');
    var rs = rangeText(rg);
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('contacts', rs);
    var key = w.nameKey, how = 'name', ids = readDoc(ctx, 'pcl_idnames_v1');
    ids = isObj(ids) && isObj(ids.ids) ? ids.ids : null;
    if (ids && w.id && own(ids, w.id) && normName(ids[w.id])) { key = normName(ids[w.id]); how = 'id'; }
    if (!key) return noData('contacts', rs);
    // 068 keeps NAMES only, so the name must belong to this student alone on the whole machine
    var mach = machine(ctx), haveRosters = Object.keys(mach.rosters).length > 0;
    var liveDup = false, staleDup = false;
    if (ids) Object.keys(ids).forEach(function (id) {
      if (id === w.id || normName(ids[id]) !== key) return;
      var ow = mach.owners[id];
      if (ow && ow.rosters.every(function (r) { return r !== w.rosterName && isCopy(mach, r, w.rosterName); }) && countOf(machRoster(mach, w.rosterName), key) < 2) return;   // a copy of this class: the same child
      if (!haveRosters || ow) liveDup = true; else staleDup = true;    // a map entry no roster knows any more is a class made again, not a second student
    });
    var clash = otherHolders(mach, key, w);
    var ambiguous = liveDup || clash.length > 0;
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now());
    var raw = readDoc(ctx, 'pcl_entries_v1'), list = Array.isArray(raw) ? raw : [], mine = [], total = 0, any = false, due = 0, i, e, sid, onlyId = true;
    var edited = 0, unknown = 0, heldBack = 0;
    // an entry in the chosen dates (an undated one is always in): the only ones that can be held
    function inDates(en) { return rg.from === null && rg.to === null ? true : (isIso(en.date) ? inRange(rg, en.date) : true); }
    var showHeld = isObj(ctx) && ctx.showHeld === true;   // 006's 'Show them anyway' (screen only): entries under the name are shown although another student may share it
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (!isObj(e)) continue;
      sid = entryStudentId(e);
      var nameOk = normName(e.student) === key, proof = false;
      if (sid && w.id && !nameKeyedId(sid)) {
        if (sid === w.id) {
          if (!nameOk) { edited++; continue; }          // 068's Edit changed the name and kept the id: not this child's any more
          proof = true;
        } else {
          var owner = mach.owners[sid];
          if (owner && owner.name !== normName(e.student)) { /* the entry was edited to this name: judged by the name like any */ }
          else if (nameOk && copyTwin(mach, owner, w, key)) proof = true;   // logged from the B-day copy of this class: this child
          else { if (nameOk && inDates(e)) { if (owner) heldBack++; else unknown++; } continue; }   // tied to another real id: not counted, but held when it bears this name (a copy, a merged class, a namesake)
        }
      }
      if (!proof) {
        if (!nameOk) {
          if (key !== w.nameKey && normName(e.student) === w.nameKey && inDates(e)) heldBack++;   // the contact list knows this child under another name: the entries under the name on the roster are held
          continue;
        }
        if (ambiguous && !showHeld) { if (inDates(e)) heldBack++; continue; }
        if (staleDup) { if (inDates(e)) unknown++; continue; }
        onlyId = false;
      }
      total++;
      if (isIso(e.followUp)) { any = true; if (e.followUp <= today && e.followDone !== true) due++; }
      if (rg.from === null && rg.to === null ? true : inRange(rg, e.date)) mine.push({ i: i, e: e });
    }
    var res = blankResult('contacts', rs), notes = [];
    if (ambiguous) {
      res.ambiguous = true;
      if (clash.length) { notes.push('Also on ' + listOf(clash) + ': the contact log keeps names only, so these entries cannot be told apart.'); res.noteTeacherOnly = true; }
      else notes.push('Two students on the contact list share this name, so the entries under it cannot be told apart.');
      if (total && !showHeld) notes.push('Only entries tied to this student by id are shown; the rest are held back.');
      if (showHeld) res.heldShown = true;
    }
    if (edited) notes.push(pl(edited, 'contact entry', 'contact entries') + ' made for this student now ' + (edited === 1 ? 'carries' : 'carry') + ' a different name, so ' + (edited === 1 ? 'it is' : 'they are') + ' held back.');
    if (unknown && !ambiguous) notes.push('A record under this name was found in Family contacts but could not be matched to this student.');
    res.note = notes.join(' ');
    res.heldCount = heldBack + edited + unknown;   // entries that may be this child's and are not shown; 0 means nothing was held back
    if (res.heldCount) {
      var cn = pl(heldBack + unknown, 'entry', 'entries') + ' for a ' + (w.display || 'student of this name') + ' ' + (heldBack + unknown === 1 ? 'is' : 'are') + ' kept in the contact log, which names no class, and ' + (heldBack + unknown === 1 ? 'is' : 'are') + ' not counted here.';
      if (heldBack + unknown) { res.keptNote = cn; res.noteTeacherOnly = true; }
    }
    if (!total) return notes.length || res.heldCount ? res : Object.assign(noData('contacts', rs), { followUpsDue: null, heldCount: 0 });
    res.followUpsDue = any ? due : null;
    res.matchedBy = (how === 'id' || onlyId) && !(ambiguous && showHeld) ? 'id' : 'name';
    res.summary.push(['Contacts', pl(mine.length, 'contact')]);
    if (any) res.summary.push(['Follow-ups due now', String(due)]);
    mine.sort(function (x, y) {
      var dx = isIso(x.e.date) ? x.e.date : '', dy = isIso(y.e.date) ? y.e.date : '';
      return dx < dy ? 1 : dx > dy ? -1 : y.i - x.i;
    });
    res.total = mine.length;
    res.rows = mine.slice(0, rowCap(ctx, 'contacts', 5)).map(function (x) {
      return [isIso(x.e.date) ? x.e.date : '', cut(x.e.method, 40), cut(x.e.reason, MAX_TEXT), cut(x.e.outcome, MAX_TEXT)];
    });
    return res;
  }

  var READERS = { flags: readFlags, attendance: readAttendance, missing: readMissing, contacts: readContacts };
  function guard(source) {
    return function (ctx, who) {
      try { return READERS[source](ctx, who); } catch (e) { return noData(source, ''); }
    };
  }
  var readers = { flags: guard('flags'), attendance: guard('attendance'), missing: guard('missing'), contacts: guard('contacts') };
  function collect(ctx, who) {
    return ['flags', 'attendance', 'missing', 'contacts'].map(function (k) { return readers[k](ctx, who); });
  }

  var api = root.StudentSnapshot || {};
  api.attention = attention;
  api.readers = readers;
  api.collect = collect;
  api.rangeFor = rangeFor;
  api.normName = normName;
  root.StudentSnapshot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
