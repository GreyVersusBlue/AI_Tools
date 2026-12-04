/* Certificate & Award Maker: the year's award log (improvement list G22).

   One key, gvb-certificate-maker:awards, a list of
     { id, name, title, reason, iso, rid? }
   newest last, at most CAP entries. It is student data (names), marked
   `student: true` in _shared/tool-registry.js, so 009 backs it up and the
   year rollover deletes it.

   Everything here is pure: no storage, no DOM. The page reads and writes the
   key itself and hands the list in. A classic script (window.CamAwards) with a
   module.exports tail for the Node suite (awards-core.test.mjs).

   The threshold helpers read the shapes of two other tools' keys, which the
   page reads and never writes:
     008 behavior-points-tracker-sections  summed by BPTerm.summarize (term.js)
     033 sslt_sections_v1  { [section]: { roster, logs: { [name]: [{ date, minutes }] } } } */
(function (global) {
  'use strict';

  var CAP = 600;
  var MAX_REASON = 200;
  var MAX_TEXT = 120;
  var ISO = /^\d{4}-\d{2}-\d{2}$/;

  function str(v, max) {
    if (typeof v !== 'string') return '';
    var s = v.replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max).trim() : s;
  }
  /** Two names or titles are the same award line when they match ignoring case and spacing. */
  function fold(s) { return str(s, MAX_TEXT).toLowerCase(); }

  var counter = 0;
  function makeId(iso) {
    counter = (counter + 1) % 1679616;
    return 'a' + String(iso || '').replace(/-/g, '') + Date.now().toString(36) + counter.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }

  /** A clean copy of a stored log: anything that is not an award line is dropped,
      text is trimmed and capped, a repeated id keeps its first line, and only the
      newest CAP lines are kept. Never throws. */
  function normalize(log) {
    if (!Array.isArray(log)) return [];
    var seen = {}, out = [];
    log.forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      var name = str(e.name, MAX_TEXT), iso = typeof e.iso === 'string' && ISO.test(e.iso) ? e.iso : '';
      var id = typeof e.id === 'string' && e.id ? e.id.slice(0, 64) : '';
      if (!name || !iso || !id || seen[id]) return;
      seen[id] = 1;
      var line = { id: id, name: name, title: str(e.title, MAX_TEXT), reason: str(e.reason, MAX_REASON), iso: iso };
      if (typeof e.rid === 'string' && e.rid) line.rid = e.rid.slice(0, 64);
      out.push(line);
    });
    return out.length > CAP ? out.slice(out.length - CAP) : out;
  }

  /** Adds the batch's lines dated `iso`. `entries` is [{ name, title, reason, rid? }].
      A line whose name, title and date are already in the log (or earlier in the same
      batch) is skipped, so recording the same batch twice adds it once.
      Returns { log, added: [id], skipped: n }; the log passed in is not changed. */
  function add(log, entries, iso, idFn) {
    var next = normalize(log);
    var have = {};
    next.forEach(function (e) { have[fold(e.name) + '\u0000' + fold(e.title) + '\u0000' + e.iso] = 1; });
    var added = [], skipped = 0;
    if (!ISO.test(iso || '')) return { log: next, added: added, skipped: (entries || []).length };
    (entries || []).forEach(function (en) {
      var name = str(en && en.name, MAX_TEXT);
      if (!name) return;
      var title = str(en.title, MAX_TEXT);
      var k = fold(name) + '\u0000' + fold(title) + '\u0000' + iso;
      if (have[k]) { skipped++; return; }
      have[k] = 1;
      var id = (idFn || makeId)(iso);
      var line = { id: id, name: name, title: title, reason: str(en.reason, MAX_REASON), iso: iso };
      if (typeof en.rid === 'string' && en.rid) line.rid = en.rid;
      next.push(line);
      added.push(id);
    });
    return { log: normalize(next), added: added, skipped: skipped };
  }

  /** The log without the line `id` (or without every id in a list). */
  function remove(log, id) {
    var ids = Array.isArray(id) ? id : [id];
    return normalize(log).filter(function (e) { return ids.indexOf(e.id) === -1; });
  }

  /** One row per student (names matched ignoring case and spacing; the first
      spelling recorded is shown): { name, count, latest, awards } with awards
      oldest first and latest the newest by date. Sorted by name. */
  function byStudent(log) {
    var rows = Object.create(null), order = [];
    normalize(log).forEach(function (e) {
      var k = fold(e.name);
      if (!rows[k]) { rows[k] = { name: e.name, count: 0, latest: null, awards: [] }; order.push(k); }
      rows[k].awards.push(e);
      rows[k].count++;
    });
    return order.map(function (k) {
      var r = rows[k];
      r.awards.sort(function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0; });
      r.latest = r.awards[r.awards.length - 1];
      return r;
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /** The names on `roster` that have no award in the log, in roster order. */
  function withoutAward(log, roster) {
    var have = {};
    normalize(log).forEach(function (e) { have[fold(e.name)] = 1; });
    var seen = {};
    return (roster || []).filter(function (n) {
      var k = fold(n);
      if (!k || have[k] || seen[k]) return false;
      seen[k] = 1;
      return true;
    });
  }

  /* ---------- Fill from a threshold ---------- */

  /** Rows [{ name, total }] at or over `min`, highest first, then by name.
      A name that appears twice (two sections) is listed once, with its higher total. */
  function atLeast(rows, min) {
    var m = Number(min);
    if (!isFinite(m)) return [];
    var best = Object.create(null);
    (rows || []).forEach(function (r) {
      if (!r || typeof r.name !== 'string' || !r.name.trim()) return;
      var t = Number(r.total);
      if (!isFinite(t) || t < m) return;
      var k = fold(r.name);
      if (!best[k] || t > best[k].total) best[k] = { name: str(r.name, MAX_TEXT), total: t };
    });
    return Object.keys(best).map(function (k) { return best[k]; })
      .sort(function (a, b) { return b.total - a.total || a.name.localeCompare(b.name); });
  }

  /** 008: per-student points over the range, from BPTerm.summarize's students. */
  function pointsTotals(summary) {
    return ((summary && summary.students) || []).map(function (s) { return { name: s.name, total: +s.points || 0 }; });
  }

  /** 033: per-student minutes read in one section between `from` and `to`
      (ISO dates, either may be '' for open). An entry with no date or no
      minutes adds nothing. Every roster name is listed, at 0 if nothing counts. */
  function readingTotals(section, from, to) {
    var out = Object.create(null), order = [];
    if (!section || typeof section !== 'object') return [];
    function row(n) { if (!(n in out)) { out[n] = 0; order.push(n); } }
    (Array.isArray(section.roster) ? section.roster : []).forEach(function (n) { if (typeof n === 'string' && n.trim()) row(n); });
    var logs = section.logs && typeof section.logs === 'object' ? section.logs : {};
    Object.keys(logs).forEach(function (n) {
      if (!n.trim() || !Array.isArray(logs[n])) return;
      row(n);
      logs[n].forEach(function (e) {
        if (!e || typeof e.date !== 'string' || !ISO.test(e.date)) return;
        if (from && e.date < from) return;
        if (to && e.date > to) return;
        var m = Number(e.minutes);
        if (isFinite(m) && m > 0) out[n] += m;
      });
    });
    return order.map(function (n) { return { name: n, total: out[n] }; });
  }

  /** The batch box's text: one "Name, reason" line each. A comma in a name
      would split it, so the name keeps no commas. */
  function batchLines(rows, reason) {
    var r = str(reason, MAX_REASON).replace(/[|\t]/g, ' ').replace(/\s+/g, ' ').trim();
    return (rows || []).map(function (x) {
      var n = str(x.name, MAX_TEXT).replace(/[,|\t]/g, ' ').replace(/\s+/g, ' ').trim();
      return r ? n + ', ' + r : n;
    }).join('\n');
  }

  var api = {
    CAP: CAP, MAX_REASON: MAX_REASON,
    normalize: normalize, add: add, remove: remove, byStudent: byStudent, withoutAward: withoutAward,
    atLeast: atLeast, pointsTotals: pointsTotals, readingTotals: readingTotals, batchLines: batchLines
  };
  global.CamAwards = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
