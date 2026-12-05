/* sfpt-ics.js — the calendar file of a science-fair tracker's due dates (073, S28 part 1).
   Publishes window.SfptIcs (globalThis in Node, so a suite reaches it with
   `import '../sfpt-ics.js'` and reads globalThis.SfptIcs, as list-sentence.js does).

     SfptIcs.write(tracker, { stamp, includeNames })  -> the .ics text, CRLF lines folded at 75 octets
     SfptIcs.dated(tracker)                           -> the milestones that have a usable due date
     SfptIcs.escapeText(s), foldLine(line), unfold(text)

   Pure: no DOM, no storage and no clock. `stamp` (a Date, the moment of export) is handed in
   and becomes every event's DTSTAMP, so two exports with the same stamp are the same bytes.

   WHAT A FILE HOLDS. One all-day VEVENT per milestone with a due date (DTSTART;VALUE=DATE, DTEND
   the next day: RFC 5545 makes an all-day DTEND exclusive), never a time of day. SUMMARY is
   "<tracker name>: <milestone>". DESCRIPTION is a count, "3 of 24 students not done yet", and
   names only when the teacher ticked "Include names" (`includeNames: true`; off by default,
   because a calendar file is the kind of thing that gets forwarded and synced to a phone).
   UID is sfpt-<tracker id>-<milestone id>@aspermylessonplan.com, so re-importing the file
   updates the same events rather than adding copies.

   escapeText, foldLine and unfold are copies of Tools/school-calendar/scv-ics.js's (that file is an
   ES module and this page is a classic script, so it cannot be imported here); the suite
   (test/fair-ics.test.mjs) holds the copies to the originals over the same inputs. */
(function (root) {
  'use strict';

  var PRODID = '-//AsPerMyLessonPlan.com//Science Fair Project Tracker//EN';
  var UID_DOMAIN = 'aspermylessonplan.com';
  var DAY_MS = 24 * 60 * 60 * 1000;

  /* ---- text: the same rules as scv-ics.js ---- */

  function escapeText(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }

  function utf8Len(ch) {
    var c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }

  /** RFC 5545 3.1: no line longer than 75 octets; a continuation starts with one space, which
      counts. Never splits a character (Array.from walks code points). */
  function foldLine(line) {
    var out = [];
    var cur = '', len = 0;
    Array.from(line).forEach(function (ch) {
      var n = utf8Len(ch);
      if (len + n > 75) { out.push(cur); cur = ' '; len = 1; }
      cur += ch; len += n;
    });
    out.push(cur);
    return out.join('\r\n');
  }

  /** Undo folding: a line starting with a space or tab continues the one before it. */
  function unfold(text) {
    var out = [];
    String(text).split(/\r\n|\n|\r/).forEach(function (line) {
      if ((line[0] === ' ' || line[0] === '\t') && out.length) out[out.length - 1] += line.slice(1);
      else out.push(line);
    });
    return out;
  }

  /* ---- dates ---- */

  /** "2027-02-12" -> its UTC midnight in ms, or null for anything that is not a real date. */
  function dayOf(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var t = Date.UTC(y, mo - 1, d);
    var back = new Date(t);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
    return t;
  }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  function compact(t) {
    var d = new Date(t);
    return pad(d.getUTCFullYear(), 4) + pad(d.getUTCMonth() + 1, 2) + pad(d.getUTCDate(), 2);
  }
  function utcStamp(date) {
    var d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date(0);
    return compact(d.getTime()) + 'T' + pad(d.getUTCHours(), 2) + pad(d.getUTCMinutes(), 2) + pad(d.getUTCSeconds(), 2) + 'Z';
  }

  /* An id goes into a UID as letters, digits, "-" and "_" only, so a hand-edited or imported
     id cannot break the line or the address shape. */
  function safeId(id) { return String(id == null ? '' : id).replace(/[^A-Za-z0-9_-]+/g, '') || 'x'; }

  /** The milestones the file will hold: those with a real due date, in the tracker's order. */
  function dated(tracker) {
    var ms = tracker && Array.isArray(tracker.milestones) ? tracker.milestones : [];
    return ms.filter(function (m) { return m && dayOf(m.due) !== null; });
  }

  function description(tracker, m, includeNames) {
    var roster = Array.isArray(tracker.roster) ? tracker.roster : [];
    if (!roster.length) return '';
    var done = tracker.done && typeof tracker.done === 'object' ? tracker.done : {};
    var notDone = roster.filter(function (name) { return !done[name + '|' + m.id]; });
    var noun = roster.length === 1 ? 'student' : 'students';
    if (!notDone.length) return 'All ' + roster.length + ' ' + noun + ' done.';
    var text = notDone.length + ' of ' + roster.length + ' ' + noun + ' not done yet.';
    if (includeNames) text += '\nNot done yet: ' + notDone.join(', ') + '.';
    return text;
  }

  /** The whole file. `opts.stamp` is a Date (required for a stable file; the epoch when
      missing); `opts.includeNames` puts the names of students not done into each description. */
  function write(tracker, opts) {
    opts = opts || {};
    tracker = tracker || {};
    var name = String(tracker.name == null ? '' : tracker.name).trim() || 'Science fair';
    var stamp = utcStamp(opts.stamp);
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:' + PRODID, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + escapeText(name)];
    var seen = {};
    dated(tracker).forEach(function (m) {
      var start = dayOf(m.due);
      var uid = 'sfpt-' + safeId(tracker.id) + '-' + safeId(m.id);
      var k = uid, n = 2;
      while (seen[k]) k = uid + '-' + (n++);
      seen[k] = true;
      var desc = description(tracker, m, !!opts.includeNames);
      lines.push('BEGIN:VEVENT',
        'UID:' + k + '@' + UID_DOMAIN,
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + compact(start),
        'DTEND;VALUE=DATE:' + compact(start + DAY_MS),
        'SUMMARY:' + escapeText(name + ': ' + (String(m.name == null ? '' : m.name).trim() || 'Milestone')),
        'TRANSP:TRANSPARENT');
      if (desc) lines.push('DESCRIPTION:' + escapeText(desc));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  root.SfptIcs = { write: write, dated: dated, escapeText: escapeText, foldLine: foldLine, unfold: unfold, PRODID: PRODID };
})(typeof window !== 'undefined' ? window : globalThis);
