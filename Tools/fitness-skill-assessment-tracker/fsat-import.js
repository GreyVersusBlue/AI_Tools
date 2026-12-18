/* fsat-import.js — "Fill from PE Stations", the pure half. `window.FsatImport`
   in the browser, `module.exports` in Node. No DOM, no storage, no clock.

   021 PE Tournament & Station Rotation keeps its units under the key
   `pe-tournament-stations` as `{ current, projects: { name: unit } }`. A unit
   has `stations: [{ id, name, scored, scoreUnit, isRest }]` and
   `scores: { stationId: { studentName: 'typed score' } }`. This file reads
   that value (a string or an object) and never writes it; 060 reads the key,
   no tool writes another's key.

   What a fill is:
     units(raw)            the units that have at least one scored station.
     plan(unit, cls)       what would happen to one 060 class, as data: which
                           scored stations become events (matched by name to an
                           existing event, else added), which students' scores
                           would be written, which of those would replace a
                           different score, which names are not in the class
                           roster, which values could not be read.
     apply(cls, plan, ...) writes exactly that plan into the class and nothing
                           else.
   `plan` does not change `cls`. The page shows the plan, asks before replacing
   a score that is already there, and only then calls `apply`.

   Type. A scored station whose unit is seconds or time becomes a TIME event
   (lower is better, 060 parses "1:05" and "12.5"); every other unit is a COUNT
   event. A station matched to an event that already exists keeps that
   event's type. Students match the roster by name, ignoring case and extra
   spaces; the roster's own spelling is what is written. */
(function (global) {
  'use strict';

  var UNIT_KEY = 'pe-tournament-stations';
  var MAX_EVENT = 80;

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function fold(s) { return norm(s).toLowerCase(); }

  function readStore(raw) {
    var v = raw;
    if (typeof raw === 'string') { try { v = JSON.parse(raw); } catch (e) { return null; } }
    return isObj(v) && isObj(v.projects) ? v : null;
  }

  /** 'seconds' / 'time' (and short forms) are time events; anything else is a count. */
  function typeOfUnit(scoreUnit) {
    return /^(s|sec|secs|second|seconds|time|times|mm:ss)$/.test(fold(scoreUnit)) ? 'time' : 'count';
  }

  function scoredStations(unit) {
    return (Array.isArray(unit && unit.stations) ? unit.stations : []).filter(function (st) {
      return isObj(st) && st.scored && !st.isRest && typeof st.id === 'string';
    });
  }

  /** [{ name, stations: n, scores: n }] for every unit with a scored station, by name. */
  function units(raw) {
    var store = readStore(raw);
    if (!store) return [];
    return Object.keys(store.projects).sort(function (a, b) { return a.localeCompare(b); }).map(function (name) {
      var u = store.projects[name];
      var sts = scoredStations(u);
      if (!sts.length) return null;
      var n = 0;
      sts.forEach(function (st) {
        var m = isObj(u.scores) && isObj(u.scores[st.id]) ? u.scores[st.id] : {};
        Object.keys(m).forEach(function (k) { if (norm(m[k]) !== '') n++; });
      });
      return { name: name, stations: sts.length, scores: n };
    }).filter(Boolean);
  }

  function unitOf(raw, name) {
    var store = readStore(raw);
    return store && isObj(store.projects[name]) ? store.projects[name] : null;
  }

  /** What filling class `cls` from `unit` would do, with `F` = FsatCore and `which`
      'pre' or 'post' (the test being entered). Changes nothing. */
  function plan(unit, cls, F, which) {
    var bucket = which === 'post' ? 'post' : 'results';
    var out = { which: which === 'post' ? 'post' : 'pre', events: [], writes: [], same: 0, replaces: 0,
      unmatched: [], unreadable: [], skippedStations: [], noRoster: !(cls && cls.roster && cls.roster.length) };
    if (!isObj(unit) || !cls) return out;

    var rosterBy = {};
    (cls.roster || []).forEach(function (n) { if (!rosterBy[fold(n)]) rosterBy[fold(n)] = n; });
    var eventBy = {};
    (cls.events || []).forEach(function (e) { if (!eventBy[fold(e.name)]) eventBy[fold(e.name)] = e; });

    var claimed = {}, unmatched = {};
    scoredStations(unit).forEach(function (st) {
      var nm = norm(st.name).slice(0, MAX_EVENT) || 'Station';
      var key = fold(nm);
      if (claimed[key]) { out.skippedStations.push(nm); return; }
      claimed[key] = true;
      var existing = eventBy[key] || null;
      var type = existing ? existing.type : typeOfUnit(st.scoreUnit);
      var ev = { stationId: st.id, name: existing ? existing.name : nm, type: type, eventId: existing ? existing.id : null, isNew: !existing };
      out.events.push(ev);
      var scores = isObj(unit.scores) && isObj(unit.scores[st.id]) ? unit.scores[st.id] : {};
      Object.keys(scores).forEach(function (student) {
        var typed = norm(scores[student]);
        if (typed === '') return;
        var rosterName = rosterBy[fold(student)];
        if (!rosterName) { unmatched[fold(student)] = unmatched[fold(student)] || norm(student); return; }
        if (F.numberOf(type, typed) === null) { out.unreadable.push({ student: rosterName, event: ev.name, value: typed }); return; }
        var had = existing ? cls[bucket][F.resultKey(rosterName, existing.id)] : undefined;
        var hadText = had == null ? '' : norm(had);
        if (hadText === typed) { out.same++; return; }
        var w = { student: rosterName, stationId: st.id, event: ev.name, value: typed, replaces: hadText !== '' ? hadText : null };
        if (w.replaces !== null) out.replaces++;
        out.writes.push(w);
      });
    });
    out.unmatched = Object.keys(unmatched).map(function (k) { return unmatched[k]; }).sort();
    return out;
  }

  /** Writes `p` (from plan, made for this same class and test) into `cls`: adds the
      events the plan names as new, then sets each score. Nothing else changes.
      Returns { eventsAdded, written }. */
  function apply(cls, p, F, idFn) {
    var bucket = p.which === 'post' ? 'post' : 'results';
    var idOf = {}, added = 0;
    p.events.forEach(function (ev) {
      if (ev.eventId) { idOf[ev.stationId] = ev.eventId; return; }
      var id = idFn();
      cls.events.push({ id: id, name: ev.name, type: ev.type });
      idOf[ev.stationId] = id;
      added++;
    });
    var written = 0;
    p.writes.forEach(function (w) {
      var id = idOf[w.stationId];
      if (!id) return;
      cls[bucket][F.resultKey(w.student, id)] = w.value;
      written++;
    });
    return { eventsAdded: added, written: written };
  }

  var api = { UNIT_KEY: UNIT_KEY, typeOfUnit: typeOfUnit, units: units, unitOf: unitOf, plan: plan, apply: apply };
  global.FsatImport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
