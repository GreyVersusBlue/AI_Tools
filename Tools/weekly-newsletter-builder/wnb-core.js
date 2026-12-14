/* wnb-core.js — the pure half of 108 Weekly Newsletter Builder (G29).
   Publishes window.WnbCore (and module.exports, for the Node suite). Nothing
   here touches storage, the DOM or the clock: every function takes what it
   needs as arguments.

   THE SAVED DOCUMENT is one localStorage key, 'wnb:issues' (bare JSON):
     { v: 1,
       current: 'YYYY-MM-DD',              the Monday of the issue on screen
       issues: { 'YYYY-MM-DD': issue },    at most MAX_ISSUES, newest kept
       template: { title, className, teacher,
                   sections: [{ id, heading, on, body? }] } }
   An issue is
     { week: 'YYYY-MM-DD', title, className, teacher,
       sections: [{ id, heading, body, on }] }
   at most MAX_SECTIONS sections, a body at most MAX_BODY characters. The
   template is the header and the section list "Start next week" begins from;
   it carries a body only for the Contact section, which is the same every
   week. No student data is put here by the tool, but a teacher may type a
   name into Shout-outs, which is why the registry marks the key
   rollover: 'ask' (Tools/backup-restore/br-rollover.js has the rule).

   PLAN FILL (WG08). weekLines(), tripLines() and missingLine() turn what 119's
   week plan, 107's days, 124's marks and 043's trips say into the lines "Fill
   from my plans" writes. They are handed plain values the page read (a cell,
   a trip's destination and dates, a count) and never see a student: 124 gives
   a number, 043 gives a destination and two dates. qrUrl is the optional
   "Class page" link printed as a QR code in the footer: an issue carries it,
   and templateOf() keeps it for next week; cleanQrUrl() takes http(s) only.

   THE CALENDAR is 032's, read through _shared/school-day.js (SchoolDay),
   which the page passes in; this file never reads or writes 032's key.
   datesFrom() lists the days worth a line in "Coming up": a day 032 gave a
   name (its `label`), a closed day, a half day, and a school day tagged with
   any type (a marking-period end, a test day). An ordinary day is left out,
   and so is a weekend or a summer day unless it was given a name. */
(function (global) {
  'use strict';

  var VERSION = 1;
  var MAX_SECTIONS = 8;
  var MAX_BODY = 1200;
  var MAX_HEADING = 60;
  var MAX_LINE = 120;
  var MAX_ISSUES = 30;
  var MAX_URL = 300;
  var PLAN_LINE = 120;
  var ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
  var DAY_MS = 86400000;

  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];

  /* The six sections a first issue has, in this order (the spec's list). */
  var DEFAULT_SECTIONS = [
    { id: 'week', heading: 'This week' },
    { id: 'coming', heading: 'Coming up' },
    { id: 'reminders', heading: 'Reminders' },
    { id: 'homework', heading: 'Homework' },
    { id: 'shoutouts', heading: 'Shout-outs' },
    { id: 'contact', heading: 'Contact' }
  ];
  var DEFAULT_TITLE = 'Weekly Newsletter';
  /* Carried into next week's issue with its words: the same every week. */
  var KEEP_BODY = { contact: true };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function str(v, max) {
    var s = typeof v === 'string' ? v : '';
    s = s.replace(/\r\n?/g, '\n');
    return max ? s.slice(0, max) : s;
  }
  function oneLine(v, max) { return str(v).replace(/\s*\n\s*/g, ' ').slice(0, max || MAX_LINE); }

  function isoToMs(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function msToIso(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function isIso(s) { return typeof s === 'string' && ISO_RE.test(s) && msToIso(isoToMs(s)) === s; }
  function addDays(iso, n) { return msToIso(isoToMs(iso) + n * DAY_MS); }

  /** The Monday of the week `iso` falls in (a Sunday belongs to the week before). */
  function mondayOf(iso) {
    if (!isIso(iso)) return null;
    var dow = new Date(isoToMs(iso)).getUTCDay();
    return addDays(iso, dow === 0 ? -6 : 1 - dow);
  }

  /** 'Mon, Sep 14'. No locale: the same words on every machine. */
  function formatDate(iso) {
    if (!isIso(iso)) return '';
    var d = new Date(isoToMs(iso));
    return DAYS[d.getUTCDay()] + ', ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate();
  }
  /** 'Week of September 14, 2026'. */
  function weekLine(mondayIso) {
    if (!isIso(mondayIso)) return '';
    var d = new Date(isoToMs(mondayIso));
    return 'Week of ' + MONTHS_LONG[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
  }

  function newId(taken) {
    for (var i = 1; i < 1000; i++) { var id = 's' + i; if (!taken[id]) return id; }
    return 's' + Date.now();
  }

  /** One section, cleaned. `taken` is the ids already in the issue. */
  function cleanSection(s, taken) {
    if (!isObj(s)) return null;
    var id = typeof s.id === 'string' && /^[a-z0-9-]{1,24}$/.test(s.id) && !taken[s.id] ? s.id : newId(taken);
    taken[id] = true;
    return { id: id, heading: oneLine(s.heading, MAX_HEADING), body: str(s.body, MAX_BODY), on: s.on !== false };
  }

  /** A class-page link as it may be printed: http or https only, no spaces or
      control characters, at most 300 characters. '' for anything else (it is
      never cut short: half a link is a link that goes somewhere else). */
  function cleanQrUrl(v) {
    var u = typeof v === 'string' ? v.trim() : '';
    if (!u || u.length > MAX_URL || /[\s\u0000-\u001f\u007f\\]/.test(u)) return '';
    /* A host (no user:pass@ in front of it), then an optional path, query or fragment. */
    return /^https?:\/\/[^\/?#@]+(?:[\/?#].*)?$/i.test(u) ? u : '';
  }

  /** An issue in the shape this tool saves, whatever it was handed. */
  function clean(issue) {
    var src = isObj(issue) ? issue : {};
    var taken = {};
    var sections = (Array.isArray(src.sections) ? src.sections : [])
      .map(function (s) { return cleanSection(s, taken); })
      .filter(Boolean)
      .slice(0, MAX_SECTIONS);
    return {
      week: isIso(src.week) ? mondayOf(src.week) : null,
      title: oneLine(src.title),
      className: oneLine(src.className),
      teacher: oneLine(src.teacher),
      qrUrl: cleanQrUrl(src.qrUrl),
      sections: sections
    };
  }

  /** The header and section list "Start next week" begins from. */
  function templateOf(issue) {
    var c = clean(issue);
    return {
      title: c.title, className: c.className, teacher: c.teacher, qrUrl: c.qrUrl,
      sections: c.sections.map(function (s) {
        var t = { id: s.id, heading: s.heading, on: s.on };
        if (KEEP_BODY[s.id]) t.body = s.body;
        return t;
      })
    };
  }

  /** A new issue for the week of `mondayIso`, from `template` (or the six
      default sections). Every body is empty but the Contact section's. */
  function blankIssue(mondayIso, template) {
    var t = isObj(template) && Array.isArray(template.sections) && template.sections.length ? template : null;
    var sections = t ? t.sections.map(function (s) {
      return { id: s.id, heading: s.heading, on: s.on !== false, body: KEEP_BODY[s.id] ? str(s.body) : '' };
    }) : DEFAULT_SECTIONS.map(function (s) { return { id: s.id, heading: s.heading, on: true, body: '' }; });
    var c = clean({
      week: mondayIso,
      title: t ? t.title : DEFAULT_TITLE,
      className: t ? t.className : '',
      teacher: t ? t.teacher : '',
      qrUrl: t ? t.qrUrl : '',
      sections: sections
    });
    if (!c.title) c.title = DEFAULT_TITLE;
    return c;
  }

  /** The saved document, cleaned; `null` for anything unreadable. Keeps the
      newest MAX_ISSUES issues; `current` falls back to the newest. */
  function cleanDoc(doc) {
    if (!isObj(doc) || !isObj(doc.issues)) return null;
    var issues = {};
    Object.keys(doc.issues).forEach(function (k) {
      if (!isIso(k)) return;
      var c = clean(doc.issues[k]);
      c.week = mondayOf(k);
      issues[c.week] = c;
    });
    var weeks = Object.keys(issues).sort().reverse().slice(0, MAX_ISSUES);
    var kept = {};
    weeks.forEach(function (w) { kept[w] = issues[w]; });
    var current = isIso(doc.current) && kept[mondayOf(doc.current)] ? mondayOf(doc.current) : (weeks[0] || null);
    return {
      v: VERSION,
      current: current,
      issues: kept,
      template: isObj(doc.template) ? templateOf(doc.template) : null
    };
  }

  /** Puts `issue` into `doc` (a cleaned document, or null for a first save)
      and makes it current; drops the oldest past MAX_ISSUES. Returns a new doc. */
  function putIssue(doc, issue) {
    var c = clean(issue);
    if (!c.week) return doc;
    var out = { v: VERSION, current: c.week, issues: {}, template: doc && doc.template ? doc.template : null };
    if (doc && doc.issues) Object.keys(doc.issues).forEach(function (k) { out.issues[k] = doc.issues[k]; });
    out.issues[c.week] = c;
    return cleanDoc(out);
  }

  /* ---- the calendar ---- */

  /** The days from `fromIso` for `days` days worth a line in "Coming up",
      in date order: [{ iso, label }], `label` the words after the date. `cal`
      is SchoolDay.read()'s calendar and `SD` is SchoolDay itself. An empty
      list for no calendar. */
  function datesFrom(cal, fromIso, days, SD) {
    var out = [];
    if (!cal || !SD || !SD.isCalendar(cal) || !isIso(fromIso)) return out;
    var n = Math.max(0, Math.min(62, Math.floor(Number(days)) || 0));
    var letters = SD.abLetters(cal);
    for (var i = 0; i < n; i++) {
      var iso = addDays(fromIso, i);
      var entry = isObj(cal.days[iso]) ? cal.days[iso] : {};
      var name = oneLine(entry.label).trim();
      var day = SD.dayOf(cal, iso, { letters: letters });
      var label = '';
      if (day.why === 'weekend' || day.why === 'outside') label = name;
      else if (day.why === 'closed') label = SD.describe(cal, day);
      else if (day.school && (name || day.half || day.types.length)) label = SD.describe(cal, day);
      if (label) out.push({ iso: iso, label: label });
    }
    return out;
  }

  /** The lines "Fill Coming up" writes: 'Mon, Sep 14 — Picture Day'. */
  function dateLines(list) {
    return (list || []).map(function (d) { return formatDate(d.iso) + ' — ' + d.label; }).join('\n');
  }

  /* ---- the plans (119, 107, 124, 043) ---- */

  /** 'Mon' for an ISO date. */
  function dayName(iso) { return isIso(iso) ? DAYS[new Date(isoToMs(iso)).getUTCDay()] : ''; }
  /** 'Dec 11'. */
  function shortDate(iso) {
    if (!isIso(iso)) return '';
    var d = new Date(isoToMs(iso));
    return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate();
  }
  /** The first line of a list of activities, a bullet or number in front of it dropped. */
  function firstItem(text) {
    var lines = str(text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].replace(/^\s*(?:[-*•]\s+|\d{1,2}[.)]\s+)/, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
      if (t) return t;
    }
    return '';
  }
  function cap(t) { return t.length > PLAN_LINE ? t.slice(0, PLAN_LINE - 1).replace(/\s+\S*$/, '') + '…' : t; }

  /** "This week" and "Homework" lines from a week of cells: `cellsByDay` is
      [{ iso, topic, activities, homework }] (text fields; any may be ''). A
      "This week" line is the day's topic, or its first activity when there is
      no topic; a "Homework" line is that day's homework. A day with nothing
      for a section is left out of that section. Returns { week, homework },
      each the lines joined with newlines ('' when none). */
  function weekLines(cellsByDay) {
    var week = [], homework = [];
    (Array.isArray(cellsByDay) ? cellsByDay : []).forEach(function (c) {
      if (!isObj(c) || !isIso(c.iso)) return;
      var name = dayName(c.iso);
      var what = oneLine(c.topic, 400).trim() || firstItem(c.activities);
      var hw = oneLine(c.homework, 400).trim();
      if (what) week.push(name + ': ' + cap(what));
      if (hw) homework.push(name + ': ' + cap(hw));
    });
    return { week: week.join('\n'), homework: homework.join('\n') };
  }

  /** Field-trip lines for Reminders. `trips` is [{ destination, start, end,
      due }] (ISO dates; nothing else about a trip is read). A trip is listed
      when it starts from the issue's Monday up to `days` days (default 21)
      after it, soonest first, at most five: 'Fri, Dec 18: Field trip to the
      science museum (permission slip due Dec 11)'. */
  function tripLines(trips, weekIso, days) {
    if (!isIso(weekIso) || !Array.isArray(trips)) return [];
    var last = addDays(weekIso, Math.max(1, Math.min(60, Math.floor(Number(days)) || 21)) - 1);
    return trips.filter(function (t) { return isObj(t) && isIso(t.start) && t.start >= weekIso && t.start <= last; })
      .sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; })
      .slice(0, 5)
      .map(function (t) {
        var dest = oneLine(t.destination, 80).trim();
        var due = isIso(t.due) ? ' (permission slip due ' + shortDate(t.due) + ')' : '';
        return formatDate(t.start) + ': Field trip' + (dest ? ' to ' + dest : '') + due;
      });
  }

  /** The class-level missing-work sentence: a count, no names. '' for none. */
  function missingLine(n) {
    var k = Math.floor(Number(n));
    if (!(k > 0)) return '';
    return k === 1 ? '1 assignment is still missing across the class. Please check in with your student.'
      : k + ' assignments are still missing across the class. Please check in with your student.';
  }

  /** How many Missing (M) marks there are on assignments due on or before
      `dueBy`, in the 124 document `doc` (as MissingWork.clean() returns it).
      The section counted is the one whose name or roster name is `className`
      (letter case and spacing aside, then one that contains the other); with
      no match, or no class name, every section. An assignment with no due
      date is not counted. Only a number comes out: no student, no title. */
  function missingCount(doc, className, dueBy) {
    if (!isObj(doc) || !isObj(doc.sections) || !isIso(dueBy)) return 0;
    var want = oneLine(className, 200).trim().toLowerCase().replace(/\s+/g, ' ');
    var names = Object.keys(doc.sections);
    var norm = function (v) { return oneLine(v, 200).trim().toLowerCase().replace(/\s+/g, ' '); };
    var pick = [];
    if (want) {
      pick = names.filter(function (n) { return norm(n) === want || norm(doc.sections[n] && doc.sections[n].rosterName) === want; });
      if (!pick.length) pick = names.filter(function (n) {
        var a = norm(n), b = norm(doc.sections[n] && doc.sections[n].rosterName);
        return (a && (want.indexOf(a) >= 0 || a.indexOf(want) >= 0)) || (b && (want.indexOf(b) >= 0 || b.indexOf(want) >= 0));
      });
    }
    if (!pick.length) pick = names;
    var total = 0;
    pick.forEach(function (n) {
      var sec = doc.sections[n];
      if (!isObj(sec) || !Array.isArray(sec.assignments) || !isObj(sec.cells)) return;
      sec.assignments.forEach(function (a) {
        if (!isObj(a) || !isIso(a.due) || a.due > dueBy || !isObj(sec.cells[a.id])) return;
        Object.keys(sec.cells[a.id]).forEach(function (sid) { if (sec.cells[a.id][sid] === 'M') total++; });
      });
    });
    return total;
  }

  /* ---- what is printed and copied ---- */

  /** A body as blocks: a line starting "- ", "* " or "• " is a bullet, a
      blank line ends a paragraph, other lines in one paragraph keep their
      line breaks (an address, a list of dates). */
  function blocks(body) {
    var out = [];
    var para = null, list = null;
    str(body).split('\n').forEach(function (raw) {
      var line = raw.replace(/\s+$/, '');
      var m = /^\s*[-*•]\s+(.*)$/.exec(line);
      if (!line.trim()) { para = null; list = null; return; }
      if (m) {
        para = null;
        if (!list) { list = { kind: 'ul', items: [] }; out.push(list); }
        list.items.push(m[1]);
        return;
      }
      list = null;
      if (!para) { para = { kind: 'p', lines: [] }; out.push(para); }
      para.lines.push(line.trim());
    });
    return out;
  }

  /** What the page and the paper show: only sections that are on and have
      words, each with a heading (a section with no heading gets none). */
  function toPrintModel(issue) {
    var c = clean(issue);
    var sub = [c.className, c.teacher].filter(function (s) { return s.trim(); }).join(' · ');
    return {
      title: c.title.trim() || DEFAULT_TITLE,
      sub: sub,
      week: weekLine(c.week),
      qrUrl: c.qrUrl,
      sections: c.sections.filter(function (s) { return s.on && s.body.trim(); }).map(function (s) {
        return { id: s.id, heading: s.heading.trim(), blocks: blocks(s.body) };
      })
    };
  }

  /** The issue as plain text for an email: the title, the class and teacher,
      the week, then each section's heading and its words. */
  function toText(issue) {
    var m = toPrintModel(issue);
    var out = [m.title];
    if (m.sub) out.push(m.sub);
    if (m.week) out.push(m.week);
    m.sections.forEach(function (s) {
      out.push('');
      if (s.heading) out.push(s.heading.toUpperCase());
      s.blocks.forEach(function (b, i) {
        if (i) out.push('');
        if (b.kind === 'ul') b.items.forEach(function (t) { out.push('- ' + t); });
        else b.lines.forEach(function (t) { out.push(t); });
      });
    });
    if (m.qrUrl) { out.push(''); out.push('CLASS PAGE'); out.push(m.qrUrl); }
    return out.join('\n') + '\n';
  }

  var api = {
    VERSION: VERSION,
    KEY: 'wnb:issues',
    MAX_SECTIONS: MAX_SECTIONS,
    MAX_BODY: MAX_BODY,
    MAX_ISSUES: MAX_ISSUES,
    DEFAULT_SECTIONS: DEFAULT_SECTIONS,
    DEFAULT_TITLE: DEFAULT_TITLE,
    isIso: isIso,
    addDays: addDays,
    mondayOf: mondayOf,
    formatDate: formatDate,
    weekLine: weekLine,
    clean: clean,
    cleanDoc: cleanDoc,
    putIssue: putIssue,
    templateOf: templateOf,
    blankIssue: blankIssue,
    cleanQrUrl: cleanQrUrl,
    weekLines: weekLines,
    tripLines: tripLines,
    missingLine: missingLine,
    missingCount: missingCount,
    datesFrom: datesFrom,
    dateLines: dateLines,
    blocks: blocks,
    toPrintModel: toPrintModel,
    toText: toText
  };
  global.WnbCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
