/* Geography Bee / Map Skills Quiz Generator (062): questions from a label set
   the teacher saved in the Blank Map Generator (046) (improvement list H10,
   step 4). One question per place: "which place is at about this latitude and
   longitude?", with the other places of the same set as the wrong choices.

   046 keeps saved sets inside its workspace, `bmg_workspace_v1`:
   { labelSets: [{ id, name, places: [{ name, lat, lon }] }], ... }. This file
   is given that key's text and only reads it. It never calls 046's
   createStore(), which saves the workspace as soon as it is made, and nothing
   here writes any key: the questions live in the page's memory until it is
   closed. A plain script with no DOM and no storage of its own; publishes
   window.GeographyBeeLabelSet. Only 062 loads it.

   A coordinate is shown to one decimal place, as 046 shows it, and asked as
   "about" there. Two different names within a tenth of a degree of each other
   (both ways) cannot be told apart like that, so neither is asked. A wrong
   choice is never a place within half a degree of the right one.

   Held by test/labelset-quiz.test.mjs. */
(function (global) {
  'use strict';

  var WORKSPACE_KEY = 'bmg_workspace_v1';
  var CATEGORY = 'labelset';
  var NEAR_DEGREES = 0.5;
  var SAME_DEGREES = 0.1;

  /** The workspace's saved sets, from the key's raw text (null when there is
      none). `state` is 'none', 'unreadable' or 'ok'. A place without a name or
      without a real latitude and longitude is left out and counted. */
  function read(raw) {
    if (raw == null || raw === '') return { state: 'none', sets: [] };
    var workspace;
    try { workspace = JSON.parse(raw); } catch (e) { return { state: 'unreadable', sets: [] }; }
    if (!workspace || typeof workspace !== 'object' || (workspace.__v !== undefined && workspace.__v !== 1)) {
      return { state: 'unreadable', sets: [] };
    }
    var stored = workspace.labelSets === undefined ? [] : workspace.labelSets;
    if (!Array.isArray(stored)) return { state: 'unreadable', sets: [] };
    var sets = [];
    stored.forEach(function (set, i) {
      if (!set || typeof set.name !== 'string' || !Array.isArray(set.places)) return;
      var places = [], dropped = 0;
      set.places.forEach(function (p) {
        var name = p && typeof p.name === 'string' ? p.name.replace(/\s+/g, ' ').trim() : '';
        if (!name || !within(p.lat, 90) || !within(p.lon, 180)) { dropped++; return; }
        places.push({ name: name, lat: p.lat, lon: p.lon });
      });
      sets.push({
        id: typeof set.id === 'string' && set.id ? set.id : 'set-' + i,
        name: set.name.trim() || 'Saved places',
        places: places, dropped: dropped
      });
    });
    return { state: sets.length ? 'ok' : 'none', sets: sets };
  }

  function within(n, limit) {
    return typeof n === 'number' && isFinite(n) && Math.abs(n) <= limit;
  }

  function degrees(n, plus, minus) {
    var digits = Math.abs(n).toFixed(1); // the rounding 046's own readout uses
    // The equator, the prime meridian and the 180° line are neither side.
    if (digits === '0.0' || (plus === 'E' && digits === '180.0')) return digits + '°';
    return digits + '° ' + (n < 0 ? minus : plus);
  }

  /** "40.7° N, 74.0° W". */
  function formatPlace(lat, lon) {
    return degrees(lat, 'N', 'S') + ', ' + degrees(lon, 'E', 'W');
  }

  function within2(a, b, degreesApart) {
    var dLon = Math.abs(a.lon - b.lon);
    return Math.abs(a.lat - b.lat) < degreesApart && Math.min(dLon, 360 - dLon) < degreesApart;
  }

  /** The questions for one set from read(), shaped as the page's own are, and
      the names left out because another name is too close to tell apart. `q` is
      the short-answer wording; `mcQ` and `distractors` are for multiple choice,
      and are absent when the set has no other name to offer. */
  function build(set) {
    var at = {};
    var items = [], clashed = [];
    set.places.forEach(function (p) {
      var low = p.name.toLowerCase();
      var twoNames = set.places.some(function (o) { return o.name.toLowerCase() !== low && within2(p, o, SAME_DEGREES); });
      if (twoNames) {
        clashed.push(p.name);
        return;
      }
      var key = formatPlace(p.lat, p.lon);
      (at[key] = at[key] || []).push(p);
    });
    Object.keys(at).forEach(function (key) {
      var answer = at[key][0];
      var seen = {};
      seen['$' + answer.name.toLowerCase()] = true;
      // A name that also sits beside the answer is no wrong choice, wherever else it is.
      set.places.forEach(function (p) { if (within2(p, answer, NEAR_DEGREES)) seen['$' + p.name.toLowerCase()] = true; });
      var distractors = [];
      set.places.forEach(function (p) {
        var low = '$' + p.name.toLowerCase();
        if (seen[low]) return;
        seen[low] = true;
        distractors.push(p.name);
      });
      var item = {
        id: 'ls' + items.length, category: CATEGORY, custom: false, area: 'global',
        q: 'Which place is at about ' + key + '?', a: answer.name
      };
      if (distractors.length) {
        item.mcQ = 'Which of these is the label at (' + key + ')?';
        item.distractors = distractors;
      }
      items.push(item);
    });
    return { items: items, clashed: clashed };
  }

  global.GeographyBeeLabelSet = {
    WORKSPACE_KEY: WORKSPACE_KEY, CATEGORY: CATEGORY,
    read: read, formatPlace: formatPlace, build: build
  };
})(window);
