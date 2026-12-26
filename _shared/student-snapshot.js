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

       ctx = { read(key), today, range, maxRows?, showHeld? }
         maxRows { attendance, contacts }  raises the rows returned beyond the default 10 and 5 (never lowers; total is unchanged)
         showHeld true  contacts only (006's 'Show them anyway', the teacher's screen, never printed): the held entries
                        are shown too, but for those tied to another student's id. heldShown true, matchedBy 'name'.
         range   null / undefined = every date; { from, to } = 'YYYY-MM-DD' text, both ends included, either
                 end may be null (open). A range with an end that is not a real date, or the marked error, makes
                 the reader give an empty result whose note says so (never "all dates" by accident).
       who = { id, name, preferred, rosterName }   the roster record of one student, as Roster.getStudents gives it, and
                 the np_rosters name of the class they are on. A '' or missing id: found by name only.

       WHOSE RECORD IS IT (fix pass 3: one strict rule, nothing inferred from class lists that look alike)

         HIS NAME   = the full or the preferred name 006 has for him NOW, compared with normName (case and spaces
                      do not matter; accents and punctuation do).
         ALONE      = nobody else, past or present, has that name (in either word order, 'Ek, Tom' = 'Tom Ek') as a full
                      or preferred name: no other id and no second row in any roster, record, orphan or archive of 006, in
                      any 123 or 124 list, or in 068's map; and no typed name in a 123 / 124 list of another class.
         LINKED     = the names and ids that what is stored ties to him, followed to the end: his id, his two names (in either
                      word order), every name that 006, a 123 / 124 list or 068's map has under a linked id, every id
                      that has a linked name there. Two namesakes are linked: nobody can say whose is whose.

         what is stored                                                        | what becomes of it
         ----------------------------------------------------------------------+------------------------------------
         123, 124: marks under his id, HIS NAME beside it in that list         | COUNTED (any section, by id)
         123, 124: a typed name ('n:tom ek', 's1'), HIS NAME, a list of his    | COUNTED when the name is ALONE
                   own class (a class made in the Name Picker has no ids)      |   ('Matched by name'), else HELD
         068: an entry whose own id carries his id, HIS NAME on it             | COUNTED (by id)
         068: an entry with a name only (all that 068 writes itself), HIS NAME | COUNTED when the name is ALONE, else HELD
         his id with another name beside it (renamed, or the row typed over)   | HELD, until 123, 124 or 068 has the
                                                                               |   new name
         anything else under a LINKED id or name: a namesake, a copy or merged | HELD
                   class, a class made again, an old name, a list of no class  |
         any of these with every date outside the range                        | neither (an undated one is in range)
         a list of his own class holds a name that is on no roster, and he is  | neither: leftNote, on the screen only
                   not in that list (a rename that gave a new id, or a child   |   (as often a new child beside one
                   who left)                                                   |   who left)
         no name and no id in common                                           | neither: nothing stored links them
         a late item with no due date, under a range; an excused item (124)    | neither (never a count here)

       HELD is said, never guessed: heldCount > 0, the sheet prints one neutral line, keptNote tells the teacher.
       LIMITS, where nothing stored tells two children apart: a row typed over with another child's name after 123, 124
       or 068 was brought up to date (they then hold the new name with the old marks; 123's update also moves the marks of a
       child who left to a new one of the same name; 068's load renames every entry of a name, a namesake's too); a typed
       name whose first owner left no trace anywhere.

       result = { source, tool, label, href, matchedBy, ambiguous, range, note, summary, columns, rows, total,
                  teacherOnly, ...extra }
         source     'flags' | 'attendance' | 'missing' | 'contacts'
         tool       '006' | '123' | '124' | '068'      label  the heading        href  the tool's page file name
         matchedBy  'id' | 'name' | null. 'name': something counted hangs on the name alone. null: nothing counted.
         heldCount  (123, 124, 068) how many lists or entries are HELD. Absent (an error result): treat it as held.
         ambiguous  heldCount > 0
         canShow    (068) how many held entries showHeld would show (those not tied to another student's id)
         keptNote   the teacher's sentences on what is held: how many, under which name and class, and what to do where a
                    button of the other tool really mends it. Screen only. '' when nothing is.
         leftNote   (123, 124) the sentence on a name left in the list of the class (the table). Screen only.
         range      text saying what dates were used ('All dates', 'From 2026-11-27 to 2026-12-25'), or '' for flags
         note       plain sentences that name nobody: NOTHING ('Nothing was found under this name for these dates.'; '' when something is held), the
                    200 days, no assignment entered, a range not understood.
         summary    [[label, value], ...] strings. EMPTY, never zeros, when nothing is counted.
         columns    the names of the cells of a row (['Date', 'Mark', 'Section'] ...), [] for flags
         rows       [[...], ...] strings, capped (below)      total  how many rows there were before the cap
         teacherOnly  true for flags: for the teacher's own screen, not for a sheet a family sees
         noteTeacherOnly  true when keptNote or leftNote is not ''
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
         flags      by id only. */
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
  var NO_ASSIGNMENTS = 'No assignments were found under this name for these dates.';
  var NOTHING = 'Nothing was found under this name for these dates.';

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
    return blankResult(source, rangeStr, NOTHING);
  }
  function badRange(source) {
    return blankResult(source, '', 'The date range was not understood, so nothing is shown from ' + SOURCES[source].label + '.');
  }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* A name in any word order, as 006 itself pairs 'Ek, Tom' with 'Tom Ek' (Roster.tokenKey): used for DOUBT only (who else
     has the name, what is held), never to count a record. */
  function tok(s) {
    var n = normName(s);
    return n.replace(/[.,;]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ') || n;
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
    var out = { rows: [], on: Object.create(null) };
    function add(id, name, pref, cls, at) { if (tok(name) || tok(pref)) out.rows.push({ id: realId(id), t: tok(name), p: tok(pref), cls: plain(cls), at: at }); }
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
          add(st.id, st.name, '', s.rosterName, twice[tok(st.name)] ? 'twice' : 'list');
          twice[tok(st.name)] = true;
        });
      });
    });
    var map = readDoc(ctx, 'pcl_idnames_v1');
    if (isObj(map) && isObj(map.ids)) Object.keys(map.ids).forEach(function (id) { add(id, map.ids[id], '', '', 'map'); });
    return out;
  }
  /* LINKED (header): { ids, toks } */
  function linked(all, w) {
    var L = { ids: Object.create(null), toks: Object.create(null) }, more = true;
    if (w.id) L.ids[w.id] = true;
    Object.keys(w.names).forEach(function (n) { L.toks[tok(n)] = true; });
    while (more) {
      more = false;
      all.rows.forEach(function (x) {
        if (!x.id || !x.t || !!L.ids[x.id] === !!L.toks[x.t]) return;
        L.ids[x.id] = L.toks[x.t] = more = true;
      });
    }
    return L;
  }
  /* ALONE (header): nobody but this student has the name */
  function alone(all, w, name) {
    var t = tok(name);
    if (all.on[w.rosterName] && all.on[w.rosterName][t] > 1) return false;
    return !all.rows.some(function (x) {
      if (x.t !== t && x.p !== t) return false;
      if (x.id && w.id) return x.id !== w.id;
      if (x.at === 'list') return x.id !== '' || x.cls !== w.rosterName;      // a typed name in a list of his own class is his
      return !(x.at === 'roster' && x.cls === w.rosterName);                  // on his class with no id, or he has none: himself
    });
  }

  /* What the 123 / 124 doc holds for him. `count(section, sid)` = how many records of that id lie in the dates.
       -> { list: [{ name, section, sid, how: 'id' | 'name' }] to count, held: [{ name, n, who, fix }], left: [{ name, who }] } */
  function matchSections(all, doc, w, needs, count) {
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
        if (isHis && alone(all, w, names[0])) {     // a typed name in a list of his own class: any other row of the name is somebody else
          out.list.push({ name: label, section: s, sid: sid, how: 'name' }); return; }
        var n = count(s, sid);
        if (n) out.held.push({ name: label, n: n, who: names.filter(function (x) { return !w.names[normName(x)]; })[0] || names[0] || w.display, sid: sid, mine: mine,
          hasOwn: !!(w.id && by[w.id] && by[w.id].length), once: s.students.filter(function (x) { return isObj(x) && normName(x.name) === normName(names[0]); }).length === 1,
          typed: s.students.some(function (x) { return isObj(x) && nameKeyedId(x.id); }) });
      });
      if (!mine || touched) return;
      Object.keys(by).forEach(function (sid) {
        var n = by[sid][0], on = all.on[w.rosterName] || {};
        if (!n || on[tok(n)] || all.rows.some(function (x) { return x.at === 'roster' && x.id && x.id === sid; }) || !count(s, sid)) return;
        out.left.push({ name: label, who: n });
      });
    });
    return out;
  }

  /* ---- the teacher's sentences (screen only) ---- */
  function some(list, max) { return listOf(list.length > max ? list.slice(0, max).concat([(list.length - max) + ' more']) : list); }
  function press(kind, h) {
    return kind === 'attendance' ? 'open Attendance, choose ' + h.name + ' and press "Update from roster"' : 'open Missing work, choose ' + h.name + ', then its roster, and press "Use this roster"';
  }
  /* Only what really mends it: 123's and 124's update keep the marks of an id the class still has and take its new name; 123's (not
     124's) also moves the marks of an id the class no longer has to the student of the same name. Any other update DELETES them
     (124's: also the marks of a typed name). */
  function fixFor(kind, all, w, h) {
    var gone = !all.rows.some(function (x) { return x.at === 'roster' && x.cls === w.rosterName && x.id && x.id === h.sid; });
    if (!h.mine || !w.id) return '';
    if (h.sid === w.id) return kind === 'missing' && h.typed ? '' : 'If ' + h.who + ' is an earlier name of this student, ' + press(kind, h) + '.';
    if (kind !== 'attendance' || h.hasOwn || !h.once || !gone) return '';
    if (normName(h.who) === w.nameKey) return 'If they are this student’s, ' + press(kind, h) + '.';
    return !w.names[normName(h.who)] && !(all.on[w.rosterName] || {})[tok(h.who)] ? back(w, h) : '';
  }
  function back(w, h) {
    return 'If that is this student, do not update the list yet: it would delete the marks. Type ' + h.who + ' over the name on this roster and save, ' + press('attendance', h) + ', then put the name back, save, and update the list once more.';
  }
  function heldNote(kind, all, w, held) {
    if (!held.length) return '';
    var unit = kind === 'attendance' ? ['mark'] : ['entry', 'entries'], n = 0, fixes = [];
    held.forEach(function (h) { n += h.n; var f = fixFor(kind, all, w, h); if (f && fixes.indexOf(f) < 0) fixes.push(f); });
    return some(held.map(function (h) { return pl(h.n, unit[0], unit[1]) + ' for ' + h.who + ' under ' + h.name; }), 4) +
      (n === 1 ? ' is' : ' are') + ' not counted here: ' + (n === 1 ? 'it' : 'they') + ' may be another student’s.' + (fixes.length ? ' ' + fixes[0] : '');
  }
  function leftNote(kind, w, left) {
    if (!left.length) return '';
    var many = left.length > 1, names = some(left.map(function (x) { return x.who; }), 4);
    return 'The ' + (kind === 'attendance' ? 'attendance' : 'missing work') + ' list of ' + left[0].name + ' still has ' + names + ', who ' + (many ? 'are' : 'is') + ' not on the roster. ' +
      (kind !== 'attendance' ? 'If ' + (many ? 'one of them' : 'that') + ' is this student, look there: the marks are not counted here.'
        : many ? 'If one of them is this student, the marks are not counted here, and updating that list would delete them.' : back(w, left[0]));
  }
  function howOf(list) { return list.every(function (m) { return m.how === 'id'; }) ? 'id' : 'name'; }
  function tellHeld(res, kind, all, w, m) {
    res.heldCount = m.held.length;
    res.ambiguous = m.held.length > 0;
    if (res.ambiguous && res.note === NOTHING) res.note = '';      // something was found: keptNote says what
    res.keptNote = heldNote(kind, all, w, m.held);
    res.leftNote = leftNote(kind, w, m.left);
    res.noteTeacherOnly = !!(res.keptNote || res.leftNote);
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
  function readAttendance(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('attendance');
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('attendance', rangeText(rg));
    var all = everyone(ctx), asked = rg;
    var m = matchSections(all, readDoc(ctx, 'alc_v1'), w, function (s) { return isObj(s.days); }, function (s, sid) {
      return Object.keys(s.days).filter(function (date) {
        var d = s.days[date];
        return isObj(d) && isObj(d.a) && own(d.a, sid) && d.a[sid] && (!isIso(date) || inRange(asked, date));
      }).length;
    });
    var list = m.list;
    if (!list.length) return tellHeld(noData('attendance', rangeText(rg)), 'attendance', all, w, m);
    // 123 keeps only the last ALC_KEEP_DAYS days (it prunes the rest when its page opens). When the range starts
    // before the oldest day kept and that day is at the limit, the days before it are gone, not zero: the counts
    // start at the cutoff and the note and the range words say so.
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now()), cutoff = addDays(today, -ALC_KEEP_DAYS), keepNote = '', oldest = '';
    if (rg.to !== null && rg.to < cutoff) {     // wholly before what 123 keeps: nothing there, which is not zero
      var gone = blankResult('attendance', rangeText(rg), 'No attendance is kept for these dates: 123 keeps the last ' + ALC_KEEP_DAYS + ' days, from ' + cutoff + '.');
      gone.matchedBy = howOf(list);
      return tellHeld(gone, 'attendance', all, w, m);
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
    res.sectionCount = list.length;
    res.note = keepNote;
    return tellHeld(res, 'attendance', all, w, m);
  }

  /* ---- 124 missing work ---- */
  function readMissing(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var w = cleanWho(who);
    if (!rg.ok) return badRange('missing');
    var rs = rangeText(rg), open = rg.from === null && rg.to === null;
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('missing', rs);
    var all = everyone(ctx);
    var m = matchSections(all, readDoc(ctx, 'mwt_v1'), w, function (s) { return Array.isArray(s.assignments) && isObj(s.cells); }, function (s, sid) {
      var due = Object.create(null);
      s.assignments.forEach(function (a) { if (isObj(a) && typeof a.id === 'string') due[a.id] = a.due; });
      return Object.keys(s.cells).filter(function (aid) {
        var row = s.cells[aid];
        return isObj(row) && own(row, sid) && row[sid] && (!isIso(due[aid]) || inRange(rg, due[aid]));
      }).length;
    });
    var list = m.list;
    if (!list.length) return tellHeld(noData('missing', rs), 'missing', all, w, m);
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
      if (!here) res.summary.push([pre + 'Missing', 'no assignments found']);
      else res.summary.push([pre + 'Missing', pl(miss, 'assignment')], [pre + 'Turned in late', pl(late, 'assignment')]);
    });
    if (!entered) res.summary = [];
    rows.sort(function (x, y) {
      var dx = x[1] === 'No due date' ? '9999-99-99' : x[1], dy = y[1] === 'No due date' ? '9999-99-99' : y[1];
      return dx < dy ? -1 : dx > dy ? 1 : (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
    });
    res.rows = rows; res.total = rows.length;
    res.sectionCount = list.length;
    if (!entered) res.note = NO_ASSIGNMENTS;
    return tellHeld(res, 'missing', all, w, m);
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
    var all = everyone(ctx), L = linked(all, w), map = readDoc(ctx, 'pcl_idnames_v1'), mapped = isObj(map) && isObj(map.ids) && w.id && own(map.ids, w.id) ? map.ids[w.id] : '';
    var today = isIso(ctx.today) ? ctx.today : localIso(Date.now()), showHeld = ctx.showHeld === true;
    var res = blankResult('contacts', rs), mine = [], any = false, due = 0, byName = false, held = Object.create(null), solo = Object.create(null);
    res.heldCount = 0; res.canShow = 0; res.keptNote = '';
    arr(readDoc(ctx, 'pcl_entries_v1')).forEach(function (e, i) {
      if (!isObj(e)) return;
      var sid = realId(entryStudentId(e)), key = normName(e.student), his = !!w.names[key], dated = !isIso(e.date) || inRange(rg, e.date);
      var counted = his && (sid ? sid === w.id : (own(solo, key) ? solo[key] : (solo[key] = alone(all, w, key))));
      if (!counted) {
        if (!dated || !((sid && L.ids[sid]) || L.toks[tok(e.student)])) return;
        res.heldCount++;
        var name = plain(e.student) || w.display;
        held[name] = (held[name] || 0) + 1;
        if (sid && sid !== w.id) return;             // tied to another student's id: never shown
        res.canShow++;
        if (!showHeld) return;
        byName = true;
      } else if (!sid && normName(mapped) !== key) byName = true;
      if (isIso(e.followUp)) { any = true; if (e.followUp <= today && e.followDone !== true) due++; }
      if (dated) mine.push({ i: i, e: e });
    });
    if (res.heldCount) {
      res.ambiguous = res.noteTeacherOnly = true;
      res.heldShown = showHeld && res.canShow > 0;
      var shownNow = res.heldShown ? res.canShow : 0, hid = res.heldCount - shownNow;
      res.keptNote = some(Object.keys(held).map(function (n) { return pl(held[n], 'entry', 'entries') + ' for ' + n; }), 4) + ' in the contact log, which names no class, ' +
        (shownNow ? 'may be about another student.' + (hid ? ' ' + pl(hid, 'entry', 'entries') + ' logged for another student of the name ' + (hid === 1 ? 'is' : 'are') + ' not shown.' : '')
          : (res.heldCount === 1 ? 'is' : 'are') + ' not counted here: ' + (res.heldCount === 1 ? 'it' : 'they') + ' may be about another student.');
      // 068 moves its entries to a new name when the class is loaded there, unless the class still has the old name
      if (mapped && normName(mapped) !== w.nameKey && !w.names[normName(mapped)] && held[plain(mapped)] && !(all.on[w.rosterName] || {})[normName(mapped)] && alone(all, w, mapped))
        res.keptNote += ' If ' + plain(mapped) + ' is an earlier name of this student, open Family contacts, press "Load from Name Picker", choose ' + w.rosterName + ' and press "Save roster".';
    }
    if (!mine.length && !any) { if (!res.heldCount) res.note = NOTHING; return res; }
    res.followUpsDue = any ? due : null;
    res.matchedBy = byName ? 'name' : 'id';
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
  api.NOTHING = NOTHING;
  api.NO_ASSIGNMENTS = NO_ASSIGNMENTS;
  root.StudentSnapshot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
