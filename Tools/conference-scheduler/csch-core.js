/* csch-core.js — the rules of 153 Conference Scheduler (wishlist WG26, AI-452). `window.CschCore` (globalThis in Node).
   Pure: no DOM, no storage, no clock, no network. Held by Tools/conference-scheduler/test/core.test.mjs (npm run test:csch-core).

   ONE TEACHER, ONE DEVICE. This is the teacher's own evening: slots, prints and notes. It is not the school sign-up
   (conference-signup/, a Worker): it never reads that tool's keys and never talks to it. The only thing it takes from it is
   the .xlsx a staff member exports, read as a plain table (importMeetings below).

   THE DOCUMENT (the `conference-scheduler` key, a Store envelope; this is its data):
     { v: 1, current: <event id>, events: { <id>: { title, date: 'YYYY-MM-DD'|'', start: 'HH:MM', end: 'HH:MM', minutes,
         breakEvery, breakMinutes, room, roster (the name of the roster the families come from, '' for none),
         slots: [{ time: 'HH:MM', mins, brk?, studentId: <crh id>|null, name, guardian, lang: 'en'|'es',
                   status: 'open'|'booked'|'blocked'|'done', note, sure?: true, was?: { name, guardian, lang, note } }] } } }
   Times are 24-hour text so they sort and compare as text; timeText() makes "4:15 PM" for the eye. A slot's `mins` is how long
   it runs; a break (`brk: true`) is a blocked slot the generator puts in, and it never takes a student.

   EVERY MUTATOR RETURNS A NEW EVENT (or null when it refuses): nothing here edits what it was handed. A student holds at most
   one slot: assign() refuses a student who already has one (move them with swap()), and refuses a slot that is not open.
   A slot's student is told apart by the crh id when there is one, else by the name (normKey).
   `sure` (AI-511): the id was put in by a press on the student, by an import that had looked at every roster, or by a
   'Yes, this one'. A slot without it is from before v1119, when an import looked at the evening's roster only and nothing was kept of
   how a slot was filled. `was`: what was entered for the student who was in the slot before another one was put in (seat()), all of it
   from that one student, whose `name` it has: it is on no print and in no field until settle() keeps or clears it.

   LATE. shownTimes(event, lateBy) shifts the slots still to come by `lateBy` minutes, for display only: nothing stored changes.
   "Still to come" = every slot after the last one ticked Done.

   THE SIGN-UP EXPORT. importMeetings() reads the "Meetings" sheet that conference-signup's staff desk exports (exportSheets()
   in conference-signup/core.js: Time (PM), Teacher, Subject, Grade, Student, Parent / guardian, Confirmation, Booked by,
   Booked at). The test builds its fixture with exportSheets() itself, so the column contract is held. The Time column
   is a bare "4:00" meaning PM; the confirmation code is never kept.

   WHO IS IN THE SLOT (AI-511). whoIs() says which student of Class Roster Hub a slot is, for the Student snapshots, and guesses
   nothing: a page about a child goes home with it. Only a slot whose crh id is on a roster now, under the very name the slot has
   (full or preferred), is a student (`who`). Everything else has no page until the teacher has said who it is: the id has another
   name now (renamed, or typed over), the id is on no roster (archived, removed, or replaced by a namesake, who has a new id), or the
   slot holds a name only (typed, or imported and not matched). One student with that name is offered, never taken: the slot may have
   been filled for somebody who has left since. A slot that is not `sure` (above) and whose name another student has or had, on a roster or
   archived, in any class, is asked about once. A student of a roster whose only namesakes are archived is not asked about by an import,
   nor by 'found by name': the list says that there was one. The same id on two rosters is one student, never a namesake of himself.

   THE SPANISH SLIP (AI-511). slipEs() fills the Spanish "Conference Confirmation" of 085 (parent-communication-templates/pct-es.js,
   meet_confirm: its subject and its first two paragraphs). No sentence is written here. What 153 does not know is left out as a
   whole: the greeting without a guardian, the date without a date, the place in brackets, and the closing with the teacher's name. The
   room stands on a line of its own as it is on the door ('Room 12'): pct-es.js has no word for it. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var MIN_MINUTES = 5, MAX_MINUTES = 60, MAX_SLOTS = 80, MAX_EVENTS = 30, MAX_BREAK_EVERY = 20, MAX_BREAK_MINUTES = 60;
  var MAX_NAME = 80, MAX_NOTE = 1000, MAX_TITLE = 80, MAX_ROOM = 40;
  var STATUSES = ['open', 'booked', 'blocked', 'done'];
  var LANGS = ['en', 'es'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* The English reminder slip's words. The Spanish one's are 085's (slipEs below). */
  var SLIP = {
    en: { title: 'Parent-teacher conference', conferenceFor: 'Conference for', on: 'on', at: 'at', room: 'room', guardian: 'Guardian' }
  };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v, max) {
    var s = v === null || v === undefined ? '' : String(v);
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ');
    return s.slice(0, max);
  }
  function oneLine(v, max) { return str(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  /* ---- names ---- */

  /* The same shape as student-details.js normalize() and Class Roster Hub's key: lower case, white space collapsed. */
  function detailsKey(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  /* The tolerant one, for names a family typed: accents, punctuation and case do not make a different child (the sign-up's own rule). */
  function normKey(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
  }
  function slotKey(o) {
    if (!o) return '';
    if (o.studentId || o.id) return 'i:' + (o.studentId || o.id);
    return 'n:' + normKey(o.name);
  }

  function cutKey(n) { return detailsKey(oneLine(n, MAX_NAME)); }      // a slot keeps MAX_NAME characters of a name
  /* Is this the name, or the preferred name, of p? */
  function called(p, name) {
    var k = cutKey(name), l = normKey(name);
    return !!k && [p.name, p.preferred].some(function (n) { return !!n && (cutKey(n) === k || (!!l && normKey(n) === l)); });
  }

  /* ---- time and date ---- */

  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t == null ? '' : t).trim());
    if (!m) return NaN;
    var h = +m[1], mi = +m[2];
    return h > 23 || mi > 59 ? NaN : h * 60 + mi;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toTime(min) {
    var m = ((Math.round(min) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  function validTime(t) { return !isNaN(toMin(t)); }
  /* 'HH:MM' -> "4:15 PM" */
  function timeText(t) {
    var m = toMin(t);
    if (isNaN(m)) return '';
    var h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? 'PM' : 'AM';
    return (h % 12 || 12) + ':' + pad2(mi) + ' ' + ap;
  }
  function validDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
    if (!m) return false;
    var y = +m[1], mo = +m[2], da = +m[3], dt = new Date(Date.UTC(y, mo - 1, da));
    return y >= 2000 && y <= 2100 && dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === da;
  }
  /* 'YYYY-MM-DD' -> "Tuesday, March 2, 2027" (written by hand: the same on every machine) */
  function dateText(d) {
    if (!validDate(d)) return '';
    var p = d.split('-'), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return DAYS[dt.getUTCDay()] + ', ' + MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }
  /* Read a time a person or a spreadsheet wrote: "4:00" (a bare hour 1-11 is PM, as the sign-up's "Time (PM)" column), "4:15 PM",
     "4 pm", "16:00", or a spreadsheet's day fraction (0.6666...). Returns 'HH:MM' or ''. */
  function parseTime(v) {
    if (typeof v === 'number' && isFinite(v) && v > 0 && v < 1) return toTime(Math.round(v * 1440));
    var s = String(v == null ? '' : v).trim().toLowerCase().replace(/\./g, '');
    var m = /^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm|a|p)?$/.exec(s);
    if (!m) return '';
    var h = +m[1], mi = m[2] ? +m[2] : 0, ap = m[3] ? m[3].charAt(0) : '';
    if (mi > 59 || h > 23) return '';
    if (ap) {
      if (h < 1 || h > 12) return '';
      h = ap === 'p' ? (h % 12) + 12 : h % 12;
    } else if (h >= 1 && h <= 11) {
      h += 12;
    }
    return pad2(h) + ':' + pad2(mi);
  }

  /* ---- slots ---- */

  function intIn(v, lo, hi, dflt) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  }
  function newSlot(time, mins, extra) {
    var s = { time: time, mins: mins, studentId: null, name: '', guardian: '', lang: 'en', status: 'open', note: '' };
    if (extra) Object.keys(extra).forEach(function (k) { s[k] = extra[k]; });
    return s;
  }
  /* The meeting slots of an evening, with a break after every `breakEvery` meetings (0 = none). A break is only put in when
     another meeting still fits after it, so an evening never ends on one. */
  function makeSlots(o) {
    o = o || {};
    var start = toMin(o.start), end = toMin(o.end);
    var minutes = intIn(o.minutes, MIN_MINUTES, MAX_MINUTES, 15);
    var every = intIn(o.breakEvery, 0, MAX_BREAK_EVERY, 0), brk = intIn(o.breakMinutes, 0, MAX_BREAK_MINUTES, 0);
    if (isNaN(start) || isNaN(end) || end <= start) return [];
    var out = [], t = start, count = 0;
    while (t + minutes <= end && out.length < MAX_SLOTS) {
      out.push(newSlot(toTime(t), minutes));
      t += minutes; count++;
      if (every > 0 && brk > 0 && count % every === 0 && t + brk + minutes <= end && out.length < MAX_SLOTS - 1) {
        out.push(newSlot(toTime(t), brk, { status: 'blocked', brk: true }));
        t += brk;
      }
    }
    return out;
  }
  function isMeetingSlot(s) { return !!s && !s.brk; }
  function hasStudent(s) { return !!s && (s.status === 'booked' || s.status === 'done'); }

  /* When a slot ends: its own length. */
  function endOf(slot) { var m = toMin(slot.time); return isNaN(m) ? '' : toTime(m + (slot.mins || 0)); }

  /* ---- events ---- */

  function defaultEvent(patch) {
    var e = { title: 'Parent-teacher conferences', date: '', start: '16:00', end: '19:00', minutes: 15, breakEvery: 0, breakMinutes: 0, room: '', roster: '', slots: [] };
    patch = patch || {};
    ['title', 'date', 'start', 'end', 'minutes', 'breakEvery', 'breakMinutes', 'room', 'roster'].forEach(function (k) { if (k in patch) e[k] = patch[k]; });
    var c = cleanSettings(e);
    c.slots = makeSlots(c);
    return c;
  }
  function cleanSettings(e) {
    var o = {};
    o.title = oneLine(e.title, MAX_TITLE) || 'Parent-teacher conferences';
    o.date = validDate(e.date) ? e.date : '';
    o.start = validTime(e.start) ? toTime(toMin(e.start)) : '16:00';
    o.end = validTime(e.end) ? toTime(toMin(e.end)) : '19:00';
    o.minutes = intIn(e.minutes, MIN_MINUTES, MAX_MINUTES, 15);
    o.breakEvery = intIn(e.breakEvery, 0, MAX_BREAK_EVERY, 0);
    o.breakMinutes = intIn(e.breakMinutes, 0, MAX_BREAK_MINUTES, 0);
    o.room = oneLine(e.room, MAX_ROOM).replace(/^(room|rm\.?)\s*/i, '').replace(/\.+$/, '').trim();
    o.roster = oneLine(e.roster, MAX_NAME);
    return o;
  }
  function carry(from, to) {
    ['studentId', 'name', 'guardian', 'lang', 'status', 'note'].forEach(function (k) { to[k] = from[k]; });
    ['sure', 'was'].forEach(function (k) { if (from[k]) to[k] = from[k]; else delete to[k]; });
  }
  /* Change the settings of an event. A change to the title, date or room is just that. A change to the times rebuilds the slots,
     carrying each booking whose slot still starts at the same time; the ones that cannot be carried come back in `dropped`
     ({ time, name }) so the page can say so before it keeps the change. */
  function configure(ev, patch) {
    var next = cleanSettings(Object.assign({}, ev, patch || {}));
    var timing = ['start', 'end', 'minutes', 'breakEvery', 'breakMinutes'].some(function (k) { return next[k] !== ev[k]; });
    var out = clone(ev);
    Object.keys(next).forEach(function (k) { out[k] = next[k]; });
    if (!timing) return { event: out, dropped: [] };
    var fresh = makeSlots(next), byTime = {}, dropped = [];
    fresh.forEach(function (s) { if (!s.brk) byTime[s.time] = s; });
    ev.slots.forEach(function (s) {
      if (s.brk) return;
      var target = byTime[s.time];
      var used = s.status !== 'open' || s.name || s.note, named = !!s.name;
      if (target) { if (used) carry(s, target); }
      else if (named) dropped.push({ time: s.time, name: s.name });
    });
    out.slots = fresh;
    return { event: out, dropped: dropped };
  }

  function indexOk(ev, i) { return Number.isInteger(i) && i >= 0 && i < ev.slots.length; }
  function bookedKeys(ev) {
    var o = {};
    ev.slots.forEach(function (s) { if (hasStudent(s)) { o[slotKey(s)] = 1; if (s.studentId) o['n:' + normKey(s.name)] = 1; } });
    return o;
  }
  function isBooked(ev, student) {
    var k = bookedKeys(ev);
    return !!(k[slotKey(student)] || k['n:' + normKey(student && student.name)]);
  }
  /* A roster student into an open slot. Null when the slot is not open, the student is already in this evening, or the name is empty. */
  function assign(ev, i, student) {
    if (!indexOk(ev, i) || !isObj(student)) return null;
    var name = oneLine(student.name, MAX_NAME);
    var s = ev.slots[i];
    if (!name || !isMeetingSlot(s) || s.status !== 'open') return null;
    if (isBooked(ev, { id: student.id, name: name })) return null;
    var out = clone(ev), t = out.slots[i];
    t.studentId = student.id ? String(student.id).slice(0, 60) : null;
    t.name = name;
    t.guardian = oneLine(student.guardian, MAX_NAME);
    t.lang = LANGS.indexOf(student.lang) >= 0 ? student.lang : 'en';
    t.status = 'booked';
    t.note = '';
    if (t.studentId) t.sure = true;
    return out;
  }
  /* Two slots trade bookings (an open one takes the booking and leaves its own place open). Times, lengths and breaks stay put. */
  function swap(ev, i, j) {
    if (!indexOk(ev, i) || !indexOk(ev, j) || i === j) return null;
    var a = ev.slots[i], b = ev.slots[j];
    if (!isMeetingSlot(a) || !isMeetingSlot(b)) return null;
    var used = function (s) { return s.status !== 'open' || !!s.name; };
    if (!used(a) && !used(b)) return null;
    if (a.status === 'blocked' || b.status === 'blocked') return null;
    var out = clone(ev), x = out.slots[i], y = out.slots[j], ax = clone(a), by = clone(b);
    carry(by, x); carry(ax, y);
    return out;
  }
  /* A slot back to open: the student, guardian, language and note go. */
  function clear(ev, i) {
    if (!indexOk(ev, i)) return null;
    var s = ev.slots[i];
    if (!isMeetingSlot(s)) return null;
    var out = clone(ev), t = out.slots[i];
    t.studentId = null; t.name = ''; t.guardian = ''; t.lang = 'en'; t.status = 'open'; t.note = '';
    delete t.sure; delete t.was;
    return out;
  }
  /* A meeting slot kept free (a meeting you cannot take, a gap): blocked <-> open. A booked slot is cleared first. */
  function setBlocked(ev, i, on) {
    if (!indexOk(ev, i) || !isMeetingSlot(ev.slots[i])) return null;
    var s = ev.slots[i];
    if (on && s.status !== 'open') return null;
    if (!on && s.status !== 'blocked') return null;
    var out = clone(ev);
    out.slots[i].status = on ? 'blocked' : 'open';
    return out;
  }
  /* Tick a meeting off (booked <-> done). `on` true or false; left out, it toggles. */
  function setDone(ev, i, on) {
    if (!indexOk(ev, i) || !hasStudent(ev.slots[i])) return null;
    var want = on === undefined ? ev.slots[i].status !== 'done' : !!on;
    var out = clone(ev);
    out.slots[i].status = want ? 'done' : 'booked';
    return out;
  }
  /* guardian, language, note, and the name as typed (for a booking that is not on the roster). */
  function update(ev, i, patch) {
    if (!indexOk(ev, i) || !isObj(patch)) return null;
    var s = ev.slots[i];
    if (!isMeetingSlot(s)) return null;
    var out = clone(ev), t = out.slots[i];
    if ('guardian' in patch) t.guardian = oneLine(patch.guardian, MAX_NAME);
    if ('lang' in patch && LANGS.indexOf(patch.lang) >= 0) t.lang = patch.lang;
    if ('note' in patch) t.note = str(patch.note, MAX_NOTE);
    if ('name' in patch && hasStudent(s)) { var n = oneLine(patch.name, MAX_NAME); if (n) t.name = n; }
    return out;
  }
  /* The teacher says who is in a booked slot: `student` { id, name, preferred }. The guardian, the language and the note belong to who was there
     before: when it is another student now they go into `was` as a whole, under his name, in place of what waited there (with nothing entered for
     him, that goes on waiting), and settle() is the teacher's word on them. They stay with the same id (a
     rename, 'Yes, this one'), and with a slot that had a name only when the student has that name, or when `same`: an import's line, whose
     guardian came with the name. */
  function seat(ev, i, student, same) {
    if (!indexOk(ev, i) || !isObj(student) || !hasStudent(ev.slots[i])) return null;
    var name = oneLine(student.name, MAX_NAME), id = student.id ? String(student.id).slice(0, 60) : null;
    if (!name) return null;
    var out = clone(ev), t = out.slots[i];
    if (t.studentId ? t.studentId !== id : !same && !called(student, t.name)) {
      if (t.guardian || t.note || t.lang !== 'en') {
        t.was = { name: t.name, guardian: t.guardian, lang: t.lang, note: t.note };
        t.guardian = ''; t.lang = 'en'; t.note = '';
      }
    }
    t.name = name; t.studentId = id;
    if (id) t.sure = true; else delete t.sure;
    return out;
  }
  function joinNotes(a, b) { return str(a && b ? a + '\n' + b : a || b || '', MAX_NOTE); }
  /* What was entered for the student before: kept for the one who is there now (what has been typed since wins), or cleared. */
  function settle(ev, i, keep) {
    if (!indexOk(ev, i) || !ev.slots[i].was) return null;
    var out = clone(ev), t = out.slots[i], w = t.was;
    delete t.was;
    if (keep) { t.guardian = t.guardian || w.guardian; if (t.lang === 'en') t.lang = w.lang; t.note = joinNotes(w.note, t.note); }
    return out;
  }
  /* The roster students who have no slot yet, in the roster's order. */
  function unbooked(ev, students) {
    var keys = bookedKeys(ev);
    return (students || []).filter(function (st) { return st && st.name && !keys[slotKey(st)] && !keys['n:' + normKey(st.name)]; });
  }
  /* "Fill in order": the unbooked students, in the order given, into the open slots, earliest first. */
  function fillInOrder(ev, students) {
    var out = clone(ev), left = unbooked(ev, students), placed = 0;
    for (var i = 0; i < out.slots.length && left.length; i++) {
      var s = out.slots[i];
      if (!isMeetingSlot(s) || s.status !== 'open') continue;
      var st = left.shift();
      s.studentId = st.id ? String(st.id).slice(0, 60) : null;
      s.name = oneLine(st.name, MAX_NAME); s.guardian = oneLine(st.guardian, MAX_NAME);
      s.lang = LANGS.indexOf(st.lang) >= 0 ? st.lang : 'en'; s.status = 'booked'; s.note = '';
      if (s.studentId) s.sure = true;
      placed++;
    }
    return { event: out, placed: placed, left: left };
  }
  function counts(ev) {
    var c = { open: 0, booked: 0, blocked: 0, done: 0 };
    ev.slots.forEach(function (s) { if (isMeetingSlot(s)) c[s.status]++; });
    return c;
  }

  /* ---- the night ---- */

  /* The time each slot shows. `lateBy` minutes (0 to 120) are added to every slot after the last one ticked Done. Display only. */
  function shownTimes(ev, lateBy) {
    var late = intIn(lateBy, 0, 120, 0), last = -1;
    ev.slots.forEach(function (s, i) { if (s.status === 'done') last = i; });
    return ev.slots.map(function (s, i) {
      var m = toMin(s.time);
      return toTime(i > last && late ? m + late : m);
    });
  }

  /* ---- the slip ---- */

  /* "Conference for Avery Stone on Tuesday, March 2, 2027, at 4:15 PM, room 12." A missing date or room is left out, not blanked. */
  function slipLine(slot, ev, lang) {
    var w = SLIP[lang] || SLIP.en;
    var s = w.conferenceFor + ' ' + slot.name;
    var d = dateText(ev.date);
    if (d) s += ' ' + w.on + ' ' + d + ',';
    s += ' ' + w.at + ' ' + timeText(slot.time);
    if (ev.room) s += ', ' + w.room + ' ' + ev.room;
    return s + '.';
  }

  var ES_DAYS = ['domingo', 'lunes', 'martes', 'mi\u00e9rcoles', 'jueves', 'viernes', 's\u00e1bado'];
  var ES_MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  /* 'YYYY-MM-DD' -> "martes 2 de marzo de 2027" */
  function dateTextEs(d) {
    if (!validDate(d)) return '';
    var p = d.split('-'), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return ES_DAYS[dt.getUTCDay()] + ' ' + (+p[2]) + ' de ' + ES_MONTHS[+p[1] - 1] + ' de ' + p[0];
  }
  /* 'HH:MM' -> "4:15 p. m." (no line break inside it) */
  function timeTextEs(t) { return timeText(t).replace(' AM', '\u00a0a.\u00a0m.').replace(' PM', '\u00a0p.\u00a0m.'); }

  /* The Spanish slip of a slot, from 085's { subject, body } -> { title, hello, line, room }, or null when the template is not there or
     is not the one this was written for: then the slot has its English slip alone, never half a sentence. */
  var ES_DATE = ' el [Date]', ES_PLACE = ', [lugar, tel\u00e9fono o enlace de video]';
  function slipEs(slot, ev, tpl) {
    if (!isObj(tpl) || typeof tpl.subject !== 'string' || typeof tpl.body !== 'string') return null;
    var parts = tpl.body.split('\n\n'), hello = parts[0], line = parts[1] || '', date = dateTextEs(ev.date);
    if (line.indexOf(ES_PLACE) < 0 || line.indexOf(ES_DATE) < 0) return null;
    line = line.replace(ES_PLACE, '');
    if (!date) line = line.replace(ES_DATE, '');
    var known = { '[Student]': slot.name, '[Parent/Guardian]': slot.guardian, '[Date]': date, '[Time]': timeTextEs(slot.time) };
    var all = [tpl.subject, hello, line], bad = all.join(' ').replace(/\[[^\]]*\]/g, function (k) { return Object.prototype.hasOwnProperty.call(known, k) ? '' : '['; }).indexOf('[') >= 0;
    if (bad || all[0].indexOf('[Student]') < 0 || line.indexOf('[Student]') < 0 || line.indexOf('[Time]') < 0 || hello.indexOf('[Parent/Guardian]') < 0) return null;
    function fill(t) { return t.replace(/\[[^\]]*\]/g, function (k) { return known[k]; }); }
    return { title: fill(all[0]), hello: slot.guardian ? fill(hello) : '', line: fill(line), room: ev.room ? 'Room ' + ev.room : '' };
  }
  /* The slips as they lie on the page, two across: an English slip alone takes one place, a Spanish slip stands beside its English
     one, so the two are cut out as one strip. -> [{ slot, lang } | null, ...] in the order of the evening (null: a place kept empty, never at the end). `hasEs(slot)`
     says whether the slot has a Spanish slip. */
  function slipPlaces(slots, hasEs) {
    var rows = [], half = -1;
    slots.forEach(function (s) {
      if (hasEs(s)) { rows.push([{ slot: s, lang: 'en' }, { slot: s, lang: 'es' }]); return; }
      if (half >= 0) { rows[half][1] = { slot: s, lang: 'en' }; half = -1; return; }
      half = rows.length;
      rows.push([{ slot: s, lang: 'en' }, null]);
    });
    var out = [].concat.apply([], rows);
    if (out.length && !out[out.length - 1]) out.pop();
    return out;
  }

  /* ---- the roster ---- */

  /* Find a typed name on the roster. students = [{ id, name, preferred }]. Tried in order: the name as student-details.js reads it;
     the tolerant form (accents, punctuation, case); "Last, First" turned round; the preferred name. Only a single hit counts: two
     students it could be is `ambiguous`, which a page treats as unmatched and lets the teacher pick. */
  function matchRoster(name, students) {
    var list = (students || []).filter(function (s) { return s && s.name; });
    var none = { student: null, how: '', ambiguous: [] };
    var typed = String(name || '');
    if (!normKey(typed)) return none;
    function pass(how, test) {
      var hits = list.filter(test);
      if (hits.length === 1) return { student: hits[0], how: how, ambiguous: [] };
      if (hits.length > 1) return { student: null, how: '', ambiguous: hits };
      return null;
    }
    var k1 = detailsKey(typed), k2 = normKey(typed);
    var r = pass('name', function (s) { return detailsKey(s.name) === k1; });
    if (r) return r;
    r = pass('tolerant', function (s) { return normKey(s.name) === k2; });
    if (r) return r;
    if (typed.indexOf(',') > 0) {
      var parts = typed.split(','), flipped = normKey(parts.slice(1).join(' ') + ' ' + parts[0]);
      r = pass('flipped', function (s) { return normKey(s.name) === flipped; });
      if (r) return r;
    }
    r = pass('preferred', function (s) { return !!s.preferred && normKey(s.preferred) === k2; });
    return r || none;
  }

  /* Which student of Class Roster Hub is in this slot? pupils = everybody on a roster now, [{ id, name, preferred, roster }]; away = who
     is or was archived there, or has left a record or a name behind, [{ id (null: a name only), name, preferred, roster, left }]. `roster` is
     the evening's own. Returns { who, why, maybe, twin, had }
     who    the pupil, or null when the teacher has to say
     why    '' | 'old' (a slot that is not `sure`, and another student has or had the name: maybe[0] is the one of the slot's id) |
            'renamed' (the id is there under another name: maybe[0]) | 'archived' | 'gone' (the id is on no roster) |
            'one' (a name only, and one student on a roster has it) | 'several' (a name only that several have) |
            'none' (a name only that nobody has) | 'no-id' (the name is on a class that Class Roster Hub has not opened yet)
     maybe  the pupils it could be, to offer first
     twin   another roster that has a student of the same name ('' for none), to be named beside the slot
     had    true: `twin` is where such a student was: archived, or in an archived class */
  function whoIs(slot, roster, pupils, away) {
    var out = { who: null, why: '', maybe: [], twin: '', had: false }, name = detailsKey(slot.name);
    var list = (pupils || []).filter(function (p) { return p && p.name; }), gone = (away || []).filter(function (p) { return p && p.name; });
    function has(p) { return cutKey(p.name) === name || (!!p.preferred && cutKey(p.preferred) === name); }
    function sounds(p) { return called(p, slot.name); }
    function own(a) { return a.filter(function (p) { return p.roster === roster; })[0] || a[0]; }
    function once(a) { return a.filter(function (p, i) { return p.id && !a.slice(0, i).some(function (q) { return q.id === p.id; }); }); }
    if (slot.studentId) {
      var here = list.filter(function (p) { return p.id === slot.studentId; }), his = here.filter(has);
      if (his.length) {
        var me = own(his), other = function (p) { return p.id !== slot.studentId && (sounds(p) || called(p, me.name) || (!!me.preferred && called({ name: p.name }, me.preferred))); };
        var now = list.filter(other), t = now[0] || gone.filter(other)[0];
        if (t) { out.twin = t.roster || 'An archived class'; out.had = !now.length; }
        if (!t || slot.sure) out.who = me;
        else { out.why = 'old'; out.maybe = [me].concat(once(now)); }
        return out;
      }
      out.why = here.length ? 'renamed' : gone.some(function (a) { return a.id === slot.studentId && !a.left; }) ? 'archived' : 'gone';
      out.maybe = (here.length ? [own(here)] : []).concat(list.filter(function (p) { return p.id && p.id !== slot.studentId && sounds(p); }));
      return out;
    }
    var same = list.filter(sounds);
    out.maybe = once(same);
    if (!same.length) out.why = 'none';
    else if (!out.maybe.length) { out.why = 'no-id'; out.twin = same[0].roster; }
    else out.why = out.maybe.length > 1 || same.some(function (p) { return !p.id; }) ? 'several' : 'one';
    if (out.why === 'one') {
      var left = gone.filter(function (p) { return p.id !== out.maybe[0].id && sounds(p); })[0];
      if (left) { out.twin = left.roster || 'An archived class'; out.had = true; }
    }
    return out;
  }

  /* ---- the sign-up export ---- */

  function colOf(head, test) {
    for (var i = 0; i < head.length; i++) if (test(normKey(head[i]))) return i;
    return -1;
  }
  /* rows = the "Meetings" sheet as an array of rows (a header row first), from the .xlsx or pasted from a sheet. Returns
     { ok, error, teachers: [every teacher's name in the file], teacher: <the one chosen>, meetings: [{ time:'HH:MM', student, guardian }], skipped }.
     `teacherName` picks the teacher (matched the sign-up's way); left out, a file with one teacher uses that one. */
  function importMeetings(rows, teacherName) {
    var res = { ok: false, error: '', teachers: [], teacher: '', meetings: [], skipped: 0 };
    if (!Array.isArray(rows) || !rows.length) { res.error = 'empty'; return res; }
    var h = -1, cols = null;
    for (var r = 0; r < Math.min(rows.length, 6); r++) {
      if (!Array.isArray(rows[r])) continue;
      var c = {
        time: colOf(rows[r], function (x) { return /^time\b/.test(x); }),
        teacher: colOf(rows[r], function (x) { return x === 'teacher'; }),
        student: colOf(rows[r], function (x) { return x === 'student'; }),
        guardian: colOf(rows[r], function (x) { return /parent|guardian/.test(x); })
      };
      if (c.time >= 0 && c.teacher >= 0 && c.student >= 0) { h = r; cols = c; break; }
    }
    if (h < 0) { res.error = 'no-header'; return res; }
    var seen = {}, all = [];
    for (var i = h + 1; i < rows.length; i++) {
      var row = rows[i];
      if (!Array.isArray(row)) { res.skipped++; continue; }
      var t = oneLine(row[cols.teacher], MAX_NAME), stu = oneLine(row[cols.student], MAX_NAME);
      var time = parseTime(row[cols.time]);
      if (!t || !stu || !time) { if (t || stu || oneLine(row[cols.time], 20)) res.skipped++; continue; }
      if (!seen[normKey(t)]) { seen[normKey(t)] = t; res.teachers.push(t); }
      all.push({ teacher: t, time: time, student: stu, guardian: cols.guardian >= 0 ? oneLine(row[cols.guardian], MAX_NAME) : '' });
    }
    var want = teacherName ? normKey(teacherName) : (res.teachers.length === 1 ? normKey(res.teachers[0]) : '');
    if (want && seen[want]) {
      res.teacher = seen[want];
      res.meetings = all.filter(function (m) { return normKey(m.teacher) === want; }).map(function (m) { return { time: m.time, student: m.student, guardian: m.guardian }; });
    }
    res.ok = true;
    return res;
  }

  /* Put imported meetings into the open slots that start at the same time. A student found on the roster is booked as that
     student (id and the roster's spelling); one that is not is booked under the name as typed and listed in `unmatched` (slot index and
     name) so the teacher can pick the roster student. `noSlot` = meetings at a time with no slot; `taken` = the slot was not open
     or the student already has a slot. `others` = the students of the other rosters: a name that one of them has too could be either child, so it is
     booked as typed and listed in `unmatched` with `twin` (the other roster), never given to the one on this roster. Who is archived is not among them. */
  function placeMeetings(ev, meetings, students, others) {
    var out = ev, res = { event: ev, placed: 0, unmatched: [], noSlot: [], taken: [] };
    (meetings || []).forEach(function (m) {
      var i = -1;
      for (var k = 0; k < out.slots.length; k++) if (!out.slots[k].brk && out.slots[k].time === m.time) { i = k; break; }
      if (i < 0) { res.noSlot.push(m); return; }
      var hit = matchRoster(m.student, students), twin = '';
      if (hit.student) {
        var too = matchRoster(m.student, (others || []).filter(function (o) { return o && o.id !== hit.student.id; }));
        var t = too.student || too.ambiguous[0];
        if (t) { twin = t.roster || 'another roster'; hit = { student: null, how: '', ambiguous: [] }; }
      } else if (hit.ambiguous.length) twin = ev.roster;
      var st = hit.student ? { id: hit.student.id, name: hit.student.name, guardian: m.guardian, lang: 'en' } : { id: null, name: m.student, guardian: m.guardian, lang: 'en' };
      var next = assign(out, i, st);
      if (!next) { res.taken.push(m); return; }
      out = next; res.placed++;
      if (!hit.student) res.unmatched.push(Object.assign({ slot: i, name: st.name }, twin ? { twin: twin } : {}));
    });
    res.event = out;
    return res;
  }

  /* ---- the document ---- */

  function emptyDoc() { return { v: VERSION, current: '', events: {} }; }
  function cleanSlot(s, ev) {
    if (!isObj(s) || !validTime(s.time)) return null;
    var o = newSlot(toTime(toMin(s.time)), intIn(s.mins, 1, 240, ev.minutes));
    if (s.brk === true) o.brk = true;
    o.name = oneLine(s.name, MAX_NAME);
    o.guardian = oneLine(s.guardian, MAX_NAME);
    o.lang = LANGS.indexOf(s.lang) >= 0 ? s.lang : 'en';
    o.studentId = s.studentId ? String(s.studentId).slice(0, 60) : null;
    o.note = str(s.note, MAX_NOTE);
    var st = STATUSES.indexOf(s.status) >= 0 ? s.status : (o.name ? 'booked' : 'open');
    if (o.brk) st = 'blocked';
    if ((st === 'booked' || st === 'done') && !o.name) st = 'open';
    if (st === 'open' && o.name) st = 'booked';
    o.status = st;
    if (o.status === 'open') { o.studentId = null; o.guardian = ''; }
    if (s.sure === true && o.studentId) o.sure = true;
    if (isObj(s.was) && hasStudent(o)) {
      var w = { name: oneLine(s.was.name, MAX_NAME), guardian: oneLine(s.was.guardian, MAX_NAME), lang: LANGS.indexOf(s.was.lang) >= 0 ? s.was.lang : 'en', note: str(s.was.note, MAX_NOTE) };
      if (w.guardian || w.note || w.lang !== 'en') o.was = w;
    }
    return o;
  }
  /* Whatever was stored, made into a document the page can use. Never throws; junk reads as an empty document. */
  function normalize(doc) {
    var out = emptyDoc();
    if (!isObj(doc) || !isObj(doc.events)) return out;
    var ids = Object.keys(doc.events).filter(function (k) { return isObj(doc.events[k]); }).slice(0, MAX_EVENTS);
    ids.forEach(function (id) {
      var e = doc.events[id], ev = cleanSettings(e), slots = [];
      if (Array.isArray(e.slots)) {
        e.slots.slice(0, MAX_SLOTS).forEach(function (s) { var c = cleanSlot(s, ev); if (c) slots.push(c); });
        slots.sort(function (a, b) { return toMin(a.time) - toMin(b.time); });
      } else {
        slots = makeSlots(ev);
      }
      ev.slots = slots;
      out.events[oneLine(id, 40) || 'e'] = ev;
    });
    var keys = Object.keys(out.events);
    out.current = typeof doc.current === 'string' && out.events[doc.current] ? doc.current : (keys[0] || '');
    return out;
  }
  function newId(doc) {
    var n = 1;
    while (doc.events['e' + n]) n++;
    return 'e' + n;
  }
  /* A new event in the document, made the current one. Null when the document is full. */
  function addEvent(doc, patch) {
    if (Object.keys(doc.events).length >= MAX_EVENTS) return null;
    var out = clone(doc), id = newId(out);
    out.events[id] = defaultEvent(patch);
    out.current = id;
    return { doc: out, id: id };
  }
  function removeEvent(doc, id) {
    if (!doc.events[id]) return null;
    var out = clone(doc);
    delete out.events[id];
    var keys = Object.keys(out.events);
    if (out.current === id) out.current = keys[0] || '';
    return out;
  }

  root.CschCore = {
    VERSION: VERSION, MIN_MINUTES: MIN_MINUTES, MAX_MINUTES: MAX_MINUTES, MAX_SLOTS: MAX_SLOTS, MAX_EVENTS: MAX_EVENTS,
    MAX_BREAK_EVERY: MAX_BREAK_EVERY, MAX_BREAK_MINUTES: MAX_BREAK_MINUTES, MAX_NAME: MAX_NAME, MAX_NOTE: MAX_NOTE, MAX_ROOM: MAX_ROOM, MAX_TITLE: MAX_TITLE,
    STATUSES: STATUSES, LANGS: LANGS, SLIP: SLIP,
    normKey: normKey, detailsKey: detailsKey, slotKey: slotKey,
    toMin: toMin, toTime: toTime, validTime: validTime, timeText: timeText, validDate: validDate, dateText: dateText, parseTime: parseTime,
    makeSlots: makeSlots, endOf: endOf, defaultEvent: defaultEvent, configure: configure,
    assign: assign, swap: swap, clear: clear, setBlocked: setBlocked, setDone: setDone, update: update, seat: seat, settle: settle,
    unbooked: unbooked, fillInOrder: fillInOrder, counts: counts, shownTimes: shownTimes, slipLine: slipLine,
    dateTextEs: dateTextEs, timeTextEs: timeTextEs, slipEs: slipEs, slipPlaces: slipPlaces, whoIs: whoIs,
    matchRoster: matchRoster, importMeetings: importMeetings, placeMeetings: placeMeetings,
    emptyDoc: emptyDoc, normalize: normalize, addEvent: addEvent, removeEvent: removeEvent
  };
})(typeof window !== 'undefined' ? window : globalThis);
