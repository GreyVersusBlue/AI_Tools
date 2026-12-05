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
      sections: sections
    };
  }

  /** The header and section list "Start next week" begins from. */
  function templateOf(issue) {
    var c = clean(issue);
    return {
      title: c.title, className: c.className, teacher: c.teacher,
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
    datesFrom: datesFrom,
    dateLines: dateLines,
    blocks: blocks,
    toPrintModel: toPrintModel,
    toText: toText
  };
  global.WnbCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
