/* fsat-core.js — 060 Fitness & Skill Assessment Tracker, the pure half.
   `window.FsatCore` in the browser, `module.exports` in Node. No DOM, no
   storage, no clock: every function takes what it needs and returns a value.
   060 keeps this shape in `fsat_tracker_v1` (the key never changed):

     { v: 2, current: 'Period 3',
       classes: { 'Period 3': {
         roster:  ['Name', ...],
         events:  [{ id, name, type: 'count' | 'time', bands?: [{ label, min }] }],
         results: { 'Name|eventId': '12' },    // the pre-test (what v1 called a result)
         post:    { 'Name|eventId': '15' }     // the post-test
       } } }

   Beside them 060 keeps, while it is open in two windows, `seen: { window: [number, time] }`, which of its windows' changes the writer knew
   of (AI-510); `migrate` leaves it out.

   A v1 save was `{ roster, events, results }`; `migrate` turns it into one class,
   "My class", with `results` as its pre-test and nothing else changed.

   Direction. A COUNT event is better higher; a TIME event is better lower.
   `growth` hides that: it is positive when the student improved, either way.

   Bands. A band is a label and a cut-off. For a count event `min` is the lowest
   score that earns the band; for a time event `min` is the slowest time, in
   seconds, that still earns it (the field keeps one name for both). `bands` are
   kept lowest quality first. A value under every cut-off has no band ('').
   Benchmark numbers here are classroom guides the teacher sets, not medical or
   district standards. 042 reads this file to fill a certificate batch; it never
   writes the key. */
(function (global) {
  'use strict';

  var MAX_BANDS = 4, MAX_LABEL = 24, MAX_CLASSES = 20, MAX_NAME = 60, MAX_EVENT = 80;
  var DEFAULT_CLASS = 'My class';

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function round1(x) { return Math.round(x * 10) / 10; }
  function clip(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function fold(s) { return String(s).toLowerCase(); }

  /* ---------- numbers and times (moved in unchanged from 060's page) ---------- */

  function parseTime(str) {
    if (str == null) return null;
    str = String(str).trim();
    if (!str) return null;
    var mmss = str.match(/^(\d+):([0-5]?\d(?:\.\d+)?)$/);
    if (mmss) return parseInt(mmss[1], 10) * 60 + parseFloat(mmss[2]);
    var n = parseFloat(str);
    return isNaN(n) ? null : n;
  }
  function formatTime(totalSeconds) {
    var rounded = Math.round(totalSeconds * 10) / 10;
    var m = Math.floor(rounded / 60);
    var s = Math.round((rounded - m * 60) * 10) / 10;
    if (s >= 60) { m += 1; s = Math.round((s - 60) * 10) / 10; }
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  /** One typed result as a number (seconds for a time event), or null if blank or unreadable. */
  function numberOf(type, raw) {
    if (type === 'time') return parseTime(raw);
    if (raw === undefined || raw === null || String(raw).trim() === '') return null;
    var n = parseFloat(raw);
    return isNaN(n) ? null : n;
  }
  /** True when a is strictly better than b (higher for a count, lower for a time). */
  function better(type, a, b) {
    if (a == null || b == null) return false;
    return type === 'time' ? a < b : a > b;
  }
  /** Positive = improved. count: post - pre. time: pre - post (seconds). null if either is missing. */
  function growth(type, pre, post) {
    var a = numberOf(type, pre), b = numberOf(type, post);
    if (a === null || b === null) return null;
    return round1(type === 'time' ? a - b : b - a);
  }
  /** Words for a growth number: "+3" / "-2" / "0" for a count, "0:12 faster" / "0:12 slower" / "no change" for a time. */
  function formatGrowth(type, g) {
    if (g === null || g === undefined || isNaN(g)) return '';
    if (type === 'time') {
      if (g === 0) return 'no change';
      return formatTime(Math.abs(g)) + (g > 0 ? ' faster' : ' slower');
    }
    var t = String(round1(g));
    return g > 0 ? '+' + t : t;
  }

  /* ---------- bands ---------- */

  /** Up to four { label, min }, lowest quality first. A cut-off may be a number or a typed string
      ("11:30" for a time event). Anything unreadable is dropped. */
  function cleanBands(type, bands) {
    var out = [], seen = {};
    (Array.isArray(bands) ? bands : []).forEach(function (b) {
      if (out.length >= MAX_BANDS || !isObj(b)) return;
      var label = clip(b.label, MAX_LABEL);
      var cut = typeof b.min === 'number' ? b.min : numberOf(type, b.min);
      if (!label || cut === null || !isFinite(cut) || seen[fold(label)]) return;
      seen[fold(label)] = 1;
      out.push({ label: label, min: round1(cut) });
    });
    out.sort(function (a, b) { return type === 'time' ? b.min - a.min : a.min - b.min; });
    return out;
  }
  /** The band a typed value earns on this event: the label, '' if under every cut-off, null if no
      value or no bands. */
  function bandOf(event, raw) {
    if (!event || !event.bands || !event.bands.length) return null;
    var v = numberOf(event.type, raw);
    if (v === null) return null;
    var best = '';
    event.bands.forEach(function (b) {
      if (event.type === 'time' ? v <= b.min : v >= b.min) best = b.label;
    });
    return best;
  }
  function bandIndex(event, label) {
    var bands = (event && event.bands) || [];
    for (var i = 0; i < bands.length; i++) if (bands[i].label === label) return i;
    return -1;
  }

  /* Example sets for the five tests a PE teacher runs most. Round, generic classroom guides for
     grades 6-8, written for this tool: they are not copied from FitnessGram's Healthy Fitness Zone
     tables or any district's scale. The page labels them "example, set your district's". */
  var EXAMPLES = [
    { key: 'Mile run', type: 'time', match: /^(?!.*\b(half|1\/2|walk)\b).*\bmile\b/, unit: 'time to run one mile, at or under',
      bands: [{ label: 'Developing', min: 1800 }, { label: 'Meets', min: 720 }, { label: 'Exceeds', min: 570 }] },
    { key: 'PACER', type: 'count', match: /\bpacer\b/, unit: '20 m laps completed, at least',
      bands: [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 20 }, { label: 'Exceeds', min: 40 }] },
    { key: 'Push-ups', type: 'count', match: /\bpush[\s-]*ups?\b/, unit: 'push-ups, at least',
      bands: [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 10 }, { label: 'Exceeds', min: 20 }] },
    { key: 'Curl-ups', type: 'count', match: /\bcurl[\s-]*ups?\b/, unit: 'curl-ups, at least',
      bands: [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 15 }, { label: 'Exceeds', min: 30 }] },
    { key: 'Sit-and-reach', type: 'count', match: /^(?!.*\bback[\s-]*saver\b).*\bsit[\s-]*(and|&|n)?[\s-]*reach\b/, unit: 'reach in cm, 0 = toes, short of the toes is negative, at least',
      bands: [{ label: 'Developing', min: -30 }, { label: 'Meets', min: 0 }, { label: 'Exceeds', min: 8 }] }
  ];
  /** The example set whose test name appears in an event's name, or null. */
  function exampleFor(eventName) {
    var n = fold(eventName);
    for (var i = 0; i < EXAMPLES.length; i++) if (EXAMPLES[i].match.test(n)) return EXAMPLES[i];
    return null;
  }

  /* ---------- the document ---------- */

  function defaultEvents(idFn) {
    return [
      { id: idFn(), name: 'Mile Run', type: 'time' },
      { id: idFn(), name: 'Push-ups', type: 'count' },
      { id: idFn(), name: 'Sit-ups', type: 'count' }
    ];
  }
  function newClass(idFn) { return { roster: [], events: defaultEvents(idFn), results: {}, post: {} }; }

  function cleanMap(m) {
    var out = {};
    if (!isObj(m)) return out;
    Object.keys(m).forEach(function (k) {
      var v = m[k];
      if (typeof v === 'string' || typeof v === 'number') out[k] = String(v);
    });
    return out;
  }
  function cleanClass(c, idFn) {
    var roster = [], seen = {};
    (Array.isArray(c.roster) ? c.roster : []).forEach(function (n) {
      if (typeof n !== 'string') return;
      n = n.trim();
      if (n && !seen[n]) { seen[n] = 1; roster.push(n); }
    });
    var events = [], ids = {};
    (Array.isArray(c.events) ? c.events : []).forEach(function (e) {
      if (!isObj(e) || typeof e.id !== 'string' || !e.id || ids[e.id]) return;
      ids[e.id] = 1;
      var type = e.type === 'time' ? 'time' : 'count';
      var ev = { id: e.id, name: String(e.name == null ? '' : e.name).slice(0, MAX_EVENT), type: type };
      var bands = cleanBands(type, e.bands);
      if (bands.length) ev.bands = bands;
      events.push(ev);
    });
    if (!events.length) events = defaultEvents(idFn);
    return { roster: roster, events: events, results: cleanMap(c.results), post: cleanMap(c.post) };
  }

  /** Any saved value as a v2 document. A v1 sheet becomes the class "My class". Junk becomes a
      fresh document with one empty class. */
  function normalize(doc, idFn) {
    idFn = idFn || function () { return 'e' + Math.random().toString(36).slice(2, 8); };
    var classes = {}, count = 0;
    if (isObj(doc) && isObj(doc.classes)) {
      Object.keys(doc.classes).forEach(function (name) {
        var nm = clip(name, MAX_NAME);
        if (!nm || classes[nm] || count >= MAX_CLASSES || !isObj(doc.classes[name])) return;
        classes[nm] = cleanClass(doc.classes[name], idFn); count++;
      });
    }
    if (!count) classes[DEFAULT_CLASS] = newClass(idFn);
    var current = isObj(doc) && typeof doc.current === 'string' && classes[clip(doc.current, MAX_NAME)]
      ? clip(doc.current, MAX_NAME) : Object.keys(classes)[0];
    return { v: 2, current: current, classes: classes };
  }
  /** A v1 save ({ roster, events, results }) as a v2 document; a v2 document is only normalized. */
  function migrate(old, idFn) {
    if (isObj(old) && isObj(old.classes)) return normalize(old, idFn);
    if (isObj(old) && Array.isArray(old.roster)) {
      var classes = {};
      classes[DEFAULT_CLASS] = { roster: old.roster, events: old.events, results: old.results, post: {} };
      return normalize({ v: 2, current: DEFAULT_CLASS, classes: classes }, idFn);
    }
    return normalize(null, idFn);
  }

  /* ---------- reading one class ---------- */

  function resultKey(name, eventId) { return name + '|' + eventId; }
  function eventOf(cls, eventId) {
    var list = (cls && cls.events) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === eventId) return list[i];
    return null;
  }
  /** The newest typed result for a student: the post-test if there is one, else the pre-test. */
  function latestRaw(cls, name, eventId) {
    var k = resultKey(name, eventId);
    var p = cls.post && cls.post[k];
    if (p != null && String(p).trim() !== '') return p;
    return cls.results ? cls.results[k] : undefined;
  }
  function rowsOf(cls, eventId, valueFn) {
    var out = [];
    (cls.roster || []).forEach(function (name) {
      var t = valueFn(name);
      if (t !== null && t !== undefined) out.push({ name: name, total: t });
    });
    return out;
  }
  function byTotalDesc(a, b) { return b.total - a.total || a.name.localeCompare(b.name); }

  /** [{ name, total: growth }] for every student with both a pre and a post result. */
  function growthRows(cls, eventId) {
    var ev = eventOf(cls, eventId);
    if (!ev) return [];
    return rowsOf(cls, eventId, function (name) {
      var k = resultKey(name, eventId);
      return growth(ev.type, cls.results && cls.results[k], cls.post && cls.post[k]);
    });
  }
  /** Students who improved by at least n (seconds for a time event), best first. */
  function atLeastGrowth(cls, eventId, n) {
    n = Number(n);
    if (!isFinite(n)) return [];
    return growthRows(cls, eventId).filter(function (r) { return r.total >= n; }).sort(byTotalDesc);
  }
  /** Students whose newest result earns exactly this band. total = that result as a number. */
  function inBand(cls, eventId, label) {
    var ev = eventOf(cls, eventId);
    if (!ev || bandIndex(ev, label) < 0) return [];
    return rowsOf(cls, eventId, function (name) {
      var raw = latestRaw(cls, name, eventId);
      return bandOf(ev, raw) === label ? numberOf(ev.type, raw) : null;
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  /** Students whose newest result earns this band or any better one. */
  function reachedBand(cls, eventId, label) {
    var ev = eventOf(cls, eventId), idx = ev ? bandIndex(ev, label) : -1;
    if (idx < 0) return [];
    return rowsOf(cls, eventId, function (name) {
      var raw = latestRaw(cls, name, eventId), b = bandOf(ev, raw);
      return b && bandIndex(ev, b) >= idx ? numberOf(ev.type, raw) : null;
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /** How many students fall in each slot, pre and post, for the class chart. Only counts: no names.
      With bands the slots are the bands (plus "Below" if anyone is under the lowest cut-off); without
      them, five equal-width ranges over every pre and post result together. */
  function distribution(cls, eventId, bins) {
    var ev = eventOf(cls, eventId);
    var out = { categories: [], pre: [], post: [], nPre: 0, nPost: 0 };
    if (!ev) return out;
    function values(map) {
      var vals = [];
      (cls.roster || []).forEach(function (n) {
        var v = numberOf(ev.type, map && map[resultKey(n, eventId)]);
        if (v !== null) vals.push(v);
      });
      return vals;
    }
    var pre = values(cls.results), post = values(cls.post);
    out.nPre = pre.length; out.nPost = post.length;
    if (!pre.length && !post.length) return out;
    var raw = function (v) { return ev.type === 'time' ? formatTime(v) : String(round1(v)); };
    var slotFn, count;
    if (ev.bands && ev.bands.length) {
      var below = false;
      pre.concat(post).forEach(function (v) { if (bandOf(ev, String(v)) === '') below = true; });
      out.categories = (below ? ['Below'] : []).concat(ev.bands.map(function (b) { return b.label; }));
      slotFn = function (v) {
        var lbl = bandOf(ev, String(v));
        return out.categories.indexOf(lbl === '' ? 'Below' : lbl);
      };
    } else {
      count = bins > 0 ? bins : 5;
      var all = pre.concat(post), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      if (hi === lo) {
        out.categories = [raw(lo)];
        slotFn = function () { return 0; };
      } else {
        var width = (hi - lo) / count;
        for (var i = 0; i < count; i++) {
          out.categories.push(raw(lo + width * i) + '–' + raw(lo + width * (i + 1)));
        }
        slotFn = function (v) { return Math.min(count - 1, Math.floor((v - lo) / width)); };
      }
    }
    out.pre = out.categories.map(function () { return 0; });
    out.post = out.categories.map(function () { return 0; });
    pre.forEach(function (v) { var s = slotFn(v); if (s >= 0) out.pre[s]++; });
    post.forEach(function (v) { var s = slotFn(v); if (s >= 0) out.post[s]++; });
    return out;
  }

  var api = {
    MAX_BANDS: MAX_BANDS, MAX_LABEL: MAX_LABEL, MAX_CLASSES: MAX_CLASSES, MAX_NAME: MAX_NAME, DEFAULT_CLASS: DEFAULT_CLASS,
    EXAMPLES: EXAMPLES,
    parseTime: parseTime, formatTime: formatTime, numberOf: numberOf, better: better,
    growth: growth, formatGrowth: formatGrowth,
    cleanBands: cleanBands, bandOf: bandOf, bandIndex: bandIndex, exampleFor: exampleFor,
    defaultEvents: defaultEvents, newClass: newClass, normalize: normalize, migrate: migrate,
    resultKey: resultKey, eventOf: eventOf, latestRaw: latestRaw,
    growthRows: growthRows, atLeastGrowth: atLeastGrowth, inBand: inBand, reachedBand: reachedBand,
    distribution: distribution
  };
  global.FsatCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
