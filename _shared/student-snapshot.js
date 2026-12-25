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
     StudentSnapshot.rangeFor(kind, today) -> { from, to } | null      kind '30d' | 'year' | 'all'
     StudentSnapshot.normName(s)    the same function as Roster.normKey (_shared/roster.js)

       ctx = { read(key), today, range }
         range   null / undefined = every date; { from, to } = 'YYYY-MM-DD' text, both ends included, either
                 end may be null (open). A range with an end that is not a real date makes the reader give an
                 empty result whose note says so (never "all dates" by accident).
       who = { id, name, rosterName }   the roster record of one student, as Roster.getStudents gives it:
                 id (a '' or missing id is allowed: that student is found by name only), name (never the
                 preferred name), rosterName (the np_rosters name of the class they are on).

       result = { source, tool, label, href, matchedBy, ambiguous, range, note, summary, rows, ...extra }
         source     'flags' | 'attendance' | 'missing' | 'contacts'
         tool       '006' | '123' | '124' | '068'      label  the heading        href  the tool's page file name
         matchedBy  'id' | 'name' | null (null when nothing was found or the match was ambiguous)
         ambiguous  true when two students could be this one: then summary and rows are empty, on purpose
         range      text saying what dates were used ('All dates', 'From 2026-11-27 to 2026-12-25'), or '' for flags
         note       one plain sentence for the page when there is nothing to show or the match is unsafe, else ''
         summary    [[label, value], ...] strings         rows  [[...], ...] strings (shapes below)
         attendance rows [date, 'Absent' | 'Tardy' | 'Excused', section], the last 10 non-present days, newest first.
                    Excused is its own count and is never called absent.
         missing    rows [title, due date or 'No due date', section], missing items by due date; an item with no due
                    date is kept whatever the range (it cannot be placed in one). Excused is not counted.
         contacts   rows [date, method, reason, outcome], the last 5 in the range, newest first, outcome cut at
                    120 characters (whole characters) plus an ellipsis. extra: followUpsDue (a number, or null
                    when no entry carries a follow-up date; not limited by the range).

       MATCHING (a wrong student is the worst fault, so every doubt means "show nothing"):
         123, 124   the section student with who.id (a section for another class, by rosterName, does not count),
                    else the one student of the same normalized name, only in a section of the same rosterName, and
                    only when that student's id is not another student's real id (a student who left and a new
                    one of the same name are two people). Two same-name students in a section: ambiguous.
         068        entries name the student as text: pcl_idnames_v1.ids[who.id] (follows a rename) else who.name,
                    normalized. A second id in that map with the same name: ambiguous.
         flags      by id only.
         Names are compared with normName: case and runs of spaces do not matter; accents and punctuation DO (José
         is not Jose). The preferred name is never used. */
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

  var MAX_TEXT = 120, MAX_NAME = 80, MAX_ID = 64;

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
  /* '30d' = the 30 days ending today (today included); 'year' = the school year, Aug 1 to Jul 31; 'all' = null. */
  function rangeFor(kind, today) {
    if (!isIso(today)) return null;
    if (kind === '30d') return { from: addDays(today, -29), to: today };
    if (kind === 'year') {
      var y = +today.slice(0, 4), m = +today.slice(5, 7), s = m >= 8 ? y : y - 1;
      return { from: s + '-08-01', to: (s + 1) + '-07-31' };
    }
    return null;
  }
  /* The range as the reader uses it: { ok, from, to } with null for an open end. */
  function readRange(r) {
    if (r === null || r === undefined) return { ok: true, from: null, to: null };
    if (!isObj(r)) return { ok: false };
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

  var SOURCES = {
    flags:      { tool: '006', label: 'Flags',               href: '006-class-roster-hub.html' },
    attendance: { tool: '123', label: 'Attendance',          href: '123-attendance-lunch-count.html' },
    missing:    { tool: '124', label: 'Missing work',        href: '124-missing-work-tracker.html' },
    contacts:   { tool: '068', label: 'Family contacts',     href: '068-parent-contact-log.html' }
  };
  function blankBase(source, rangeStr, note) {
    var s = SOURCES[source];
    return { source: source, tool: s.tool, label: s.label, href: s.href, matchedBy: null, ambiguous: false,
             range: rangeStr || '', note: note || '', summary: [], rows: [] };
  }
  function blankResult(source, rangeStr, note) {
    var r = blankBase(source, rangeStr, note);
    if (source === 'contacts') r.followUpsDue = null;
    return r;
  }
  function ambiguousResult(source, rangeStr, what) {
    var r = blankResult(source, rangeStr, 'More than one student could be this one (' + what + '), so nothing is shown from ' + SOURCES[source].label + '.');
    r.ambiguous = true;
    return r;
  }
  function noData(source, rangeStr) {
    return blankResult(source, rangeStr, 'No data in ' + SOURCES[source].label + ' for this student.');
  }

  /* who, cleaned: strings only; id '' when there is none. */
  function cleanWho(who) {
    if (!isObj(who)) return null;
    var id = typeof who.id === 'string' && who.id.length <= MAX_ID ? who.id : '';
    var name = typeof who.name === 'string' ? who.name : '';
    var roster = typeof who.rosterName === 'string' ? plain(who.rosterName) : '';
    if (!id && !normName(name)) return null;
    return { id: id, nameKey: normName(name), rosterName: roster };
  }
  /* An id that stands for a name (123's 'n:<name>', 124's 's1', or none), not for a student of 006's roster. */
  function nameKeyedId(id) { return typeof id !== 'string' || id === '' || id.slice(0, 2) === 'n:' || /^s\d{1,6}$/.test(id); }

  /* Find the student in one 123/124 section: { how: 'id'|'name'|'ambiguous'|'none', sid }. */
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
    if (byId.length === 1) {
      if (secRoster !== '' && secRoster !== w.rosterName) return { how: 'none' };
      return { how: 'id', sid: byId[0].id };
    }
    if (secRoster !== w.rosterName || !same.length) return { how: 'none' };
    if (same.length > 1) return { how: 'ambiguous' };
    if (w.id && !nameKeyedId(same[0].id)) return { how: 'none' };
    if (typeof same[0].id !== 'string' || same[0].id === '') return { how: 'none' };
    return { how: 'name', sid: same[0].id };
  }

  /* The matched sections of a doc with sections: [{ name, section, sid, how }], or ambiguous. */
  function matchSections(doc, w, needs) {
    var out = { list: [], ambiguous: false };
    if (!isObj(doc) || !isObj(doc.sections)) return out;
    Object.keys(doc.sections).forEach(function (name) {
      var s = doc.sections[name];
      if (!isObj(s) || !Array.isArray(s.students) || !needs(s)) return;
      var m = matchSection(s, w);
      if (m.how === 'ambiguous') out.ambiguous = true;
      else if (m.how !== 'none') out.list.push({ name: cut(name, 40), section: s, sid: m.sid, how: m.how });
    });
    return out;
  }
  function howOf(list) { return list.every(function (m) { return m.how === 'id'; }) ? 'id' : 'name'; }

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
    var rs = rg.ok ? rangeText(rg) : '';
    var w = cleanWho(who);
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('attendance', rs);
    if (!rg.ok) return blankResult('attendance', '', 'The date range was not understood, so nothing is shown from Attendance.');
    var m = matchSections(readDoc(ctx, 'alc_v1'), w, function (s) { return isObj(s.days); });
    if (m.ambiguous) return ambiguousResult('attendance', rs, 'two with the same name in a class');
    if (!m.list.length) return noData('attendance', rs);
    var res = blankResult('attendance', rs), rows = [], multi = m.list.length > 1;
    res.matchedBy = howOf(m.list);
    m.list.forEach(function (hit) {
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
    res.rows = rows.slice(0, 10);
    return res;
  }

  /* ---- 124 missing work ---- */
  function readMissing(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var rs = rg.ok ? rangeText(rg) : '';
    var w = cleanWho(who);
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('missing', rs);
    if (!rg.ok) return blankResult('missing', '', 'The date range was not understood, so nothing is shown from Missing work.');
    var m = matchSections(readDoc(ctx, 'mwt_v1'), w, function (s) { return Array.isArray(s.assignments) && isObj(s.cells); });
    if (m.ambiguous) return ambiguousResult('missing', rs, 'two with the same name in a class');
    if (!m.list.length) return noData('missing', rs);
    var res = blankResult('missing', rs), rows = [], multi = m.list.length > 1;
    res.matchedBy = howOf(m.list);
    m.list.forEach(function (hit) {
      var miss = 0, late = 0, cells = hit.section.cells;
      hit.section.assignments.forEach(function (a) {
        if (!isObj(a) || typeof a.id !== 'string' || !own(cells, a.id) || !isObj(cells[a.id]) || !own(cells[a.id], hit.sid)) return;
        var due = isIso(a.due) ? a.due : '';
        if (due && !inRange(rg, due)) return;
        var mark = cells[a.id][hit.sid];
        if (mark === 'L') late++;
        else if (mark === 'M') { miss++; rows.push([cut(a.title, MAX_TEXT) || 'Untitled', due || 'No due date', hit.name]); }
      });
      var pre = multi ? hit.name + ': ' : '';
      res.summary.push([pre + 'Missing', pl(miss, 'assignment')], [pre + 'Turned in late', pl(late, 'assignment')]);
    });
    rows.sort(function (x, y) {
      var dx = x[1] === 'No due date' ? '9999-99-99' : x[1], dy = y[1] === 'No due date' ? '9999-99-99' : y[1];
      return dx < dy ? -1 : dx > dy ? 1 : (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
    });
    res.rows = rows;
    return res;
  }

  /* ---- 068 family contacts ---- */
  function readContacts(ctx, who) {
    var rg = isObj(ctx) ? readRange(ctx.range) : { ok: true, from: null, to: null };
    var rs = rg.ok ? rangeText(rg) : '';
    var w = cleanWho(who);
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !w) return noData('contacts', rs);
    if (!rg.ok) return blankResult('contacts', '', 'The date range was not understood, so nothing is shown from Family contacts.');
    var key = w.nameKey, how = 'name', ids = readDoc(ctx, 'pcl_idnames_v1');
    ids = isObj(ids) && isObj(ids.ids) ? ids.ids : null;
    if (ids && w.id && own(ids, w.id) && normName(ids[w.id])) { key = normName(ids[w.id]); how = 'id'; }
    if (!key) return noData('contacts', rs);
    if (ids) {
      var dup = Object.keys(ids).some(function (id) { return id !== w.id && normName(ids[id]) === key; });
      if (dup) return ambiguousResult('contacts', rs, 'two with the same name on the contact list');
    }
    var raw = readDoc(ctx, 'pcl_entries_v1'), list = Array.isArray(raw) ? raw : [], mine = [], total = 0, any = false, due = 0, i, e,
        today = isIso(ctx.today) ? ctx.today : localIso(Date.now());
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (!isObj(e) || normName(e.student) !== key) continue;
      total++;
      if (isIso(e.followUp)) { any = true; if (e.followUp <= today && e.followDone !== true) due++; }
      if (rg.from === null && rg.to === null ? true : inRange(rg, e.date)) mine.push({ i: i, e: e });
    }
    var res = blankResult('contacts', rs);
    res.followUpsDue = any ? due : null;
    if (!total) return Object.assign(noData('contacts', rs), { followUpsDue: null });
    res.matchedBy = how;
    res.summary.push(['Contacts', pl(mine.length, 'contact')]);
    if (any) res.summary.push(['Follow-ups due now', String(due)]);
    mine.sort(function (x, y) {
      var dx = isIso(x.e.date) ? x.e.date : '', dy = isIso(y.e.date) ? y.e.date : '';
      return dx < dy ? 1 : dx > dy ? -1 : y.i - x.i;
    });
    res.rows = mine.slice(0, 5).map(function (x) {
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
