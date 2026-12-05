/* das-core.js — 107 Daily Agenda's days, as data (G28). Pure: nothing here reads
   storage, the clock or the DOM. The page (Tools/107-daily-agenda.html) holds the
   document in the key 'daily-agenda' through _shared/store.js (envelope { v: 1, data }),
   and Tools/packet-builder/providers.js reads the same key for 044 and 090.

   THE DOCUMENT
     { current: 'YYYY-MM-DD',                    the day on screen when the page was left
       days: { 'YYYY-MM-DD': DAY },              one entry per day that has something typed in it
       defaults: { className } }                 shown at the top of the slide and the sheet
   A DAY
     { doNow, objective, standard, materials, homework,     plain text, never markup
       agenda: [{ t, min?, done? }] }                        at most 8 items; min is 1-240; done is a tick
   It is lesson content, not student data: no name of a student is asked for, and
   the registry row marks nothing `student: true`.

   Every value that comes in (storage, a file, an old page) goes through clean():
   text is trimmed to its cap, an item with no words is dropped, a bad date is
   dropped. Nothing throws. */
(function (root) {
  'use strict';

  var LIMITS = { items: 8, item: 140, doNow: 300, objective: 200, standard: 80, materials: 300, homework: 300, className: 60, minutes: 240, keepDays: 60 };
  var FIELDS = ['doNow', 'objective', 'standard', 'materials', 'homework'];
  var ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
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
  /* The local date of a Date, which is what "today" means to the teacher. */
  function localISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function blankDay() {
    return { doNow: '', objective: '', standard: '', materials: '', homework: '', agenda: [] };
  }

  function cleanMinutes(v) {
    var n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
    if (!isFinite(n)) return null;
    n = Math.round(n);
    return n >= 1 ? Math.min(n, LIMITS.minutes) : null;
  }

  function cleanItem(it) {
    if (typeof it === 'string') it = { t: it };
    if (!isObj(it)) return null;
    var t = line(it.t, LIMITS.item);
    if (!t) return null;
    var out = { t: t };
    var m = cleanMinutes(it.min);
    if (m !== null) out.min = m;
    if (it.done === true) out.done = true;
    return out;
  }

  /* A day with every field in its shape and under its cap. */
  function clean(day) {
    var d = isObj(day) ? day : {};
    var out = blankDay();
    FIELDS.forEach(function (f) { out[f] = (f === 'standard' || f === 'objective') ? line(d[f], LIMITS[f]) : text(d[f], LIMITS[f]); });
    out.agenda = (Array.isArray(d.agenda) ? d.agenda : []).map(cleanItem).filter(Boolean).slice(0, LIMITS.items);
    return out;
  }

  /* True when nothing is typed in the day (ticks alone do not count: they need an item). */
  function isEmpty(day) {
    var d = clean(day);
    return !d.agenda.length && FIELDS.every(function (f) { return !d[f]; });
  }

  function cleanDoc(doc, todayIso) {
    var d = isObj(doc) ? doc : {};
    var days = {};
    if (isObj(d.days)) {
      Object.keys(d.days).forEach(function (iso) {
        if (!isIso(iso)) return;
        var day = clean(d.days[iso]);
        if (!isEmpty(day)) days[iso] = day;
      });
    }
    var current = isIso(d.current) ? d.current : (isIso(todayIso) ? todayIso : '');
    var className = line(isObj(d.defaults) ? d.defaults.className : '', LIMITS.className);
    return { current: current, days: prune(days, LIMITS.keepDays), defaults: { className: className } };
  }

  /* The saved day at `iso`, or a blank one. Always a copy. */
  function dayAt(doc, iso) {
    var days = isObj(doc) && isObj(doc.days) ? doc.days : {};
    return Object.prototype.hasOwnProperty.call(days, iso) ? clean(days[iso]) : blankDay();
  }

  /* The latest saved day before `iso` that has something in it: on a Monday that is
     Friday, after a holiday the last day taught. Returns its date, or ''. */
  function previousDay(days, iso) {
    if (!isObj(days) || !isIso(iso)) return '';
    var best = '';
    Object.keys(days).forEach(function (k) {
      if (isIso(k) && k < iso && k > best && !isEmpty(days[k])) best = k;
    });
    return best;
  }

  /* A new days map with `toIso` set to a copy of `fromIso` with every tick taken off.
     The source is unchanged. A missing source leaves the map as it was. */
  function copyForward(days, fromIso, toIso) {
    var out = {};
    if (isObj(days)) Object.keys(days).forEach(function (k) { out[k] = clean(days[k]); });
    if (!isIso(fromIso) || !isIso(toIso) || !Object.prototype.hasOwnProperty.call(out, fromIso)) return out;
    var copy = clean(out[fromIso]);
    copy.agenda = copy.agenda.map(function (it) { var c = { t: it.t }; if (it.min) c.min = it.min; return c; });
    out[toIso] = copy;
    return out;
  }

  /* A copy of the day with item i's tick turned over. An index outside the list changes nothing. */
  function tick(day, i) {
    var d = clean(day);
    if (typeof i !== 'number' || i < 0 || i >= d.agenda.length || i !== Math.floor(i)) return d;
    if (d.agenda[i].done) delete d.agenda[i].done; else d.agenda[i].done = true;
    return d;
  }

  /* The first item not yet ticked, or -1 when every item is (Space ticks this one). */
  function nextIndex(day) {
    var a = clean(day).agenda;
    for (var i = 0; i < a.length; i++) if (!a[i].done) return i;
    return -1;
  }
  /* The last item ticked, or -1 (Backspace takes its tick off). */
  function lastTicked(day) {
    var a = clean(day).agenda;
    for (var i = a.length - 1; i >= 0; i--) if (a[i].done) return i;
    return -1;
  }

  /* The `keep` latest days, by date. */
  function prune(days, keep) {
    var out = {};
    if (!isObj(days)) return out;
    var n = typeof keep === 'number' && keep >= 0 ? keep : LIMITS.keepDays;
    Object.keys(days).filter(isIso).sort().reverse().slice(0, n).forEach(function (k) { out[k] = days[k]; });
    return out;
  }

  /* Sum of the minutes given, or 0. */
  function totalMinutes(day) {
    return clean(day).agenda.reduce(function (s, it) { return s + (it.min || 0); }, 0);
  }

  var api = {
    LIMITS: LIMITS, FIELDS: FIELDS,
    isIso: isIso, addDays: addDays, localISO: localISO,
    blankDay: blankDay, clean: clean, cleanItem: cleanItem, isEmpty: isEmpty, cleanDoc: cleanDoc, dayAt: dayAt,
    previousDay: previousDay, copyForward: copyForward, tick: tick, nextIndex: nextIndex, lastTicked: lastTicked,
    prune: prune, totalMinutes: totalMinutes
  };
  root.DailyAgenda = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
