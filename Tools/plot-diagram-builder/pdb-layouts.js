/* pdb-layouts.js — the four diagram layouts of 072 Plot Diagram Builder (improvement list E11, session 1).
   Pure data and pure functions, no storage and no DOM. A browser page reads the global `PdbLayouts`; a
   Node suite reads module.exports.

   Every layout is { label, cols, boxes: [{ key, label, hint, span? }] }. The text a teacher types lives in
   the save's one `stages` map BY KEY, and no two layouts share a key, so switching layout never loses a
   word: the mountain's five keys stay where they were and the other layouts add their own.
   `cols` and `span` describe the grid the three non-mountain layouts are drawn on; the mountain is the
   page's own absolutely positioned boxes and ignores both. */
(function (root) {
  'use strict';

  var ORDER = ['mountain', 'storymap', 'bme', 'causeeffect'];

  var LAYOUTS = {
    mountain: {
      label: 'Plot mountain', cols: 5,
      boxes: [
        { key: 'exposition', label: 'Exposition', hint: 'Characters, setting, and situation introduced' },
        { key: 'rising', label: 'Rising Action', hint: 'Events build tension toward the climax' },
        { key: 'climax', label: 'Climax', hint: 'The turning point of the story' },
        { key: 'falling', label: 'Falling Action', hint: 'Events after the climax start to resolve' },
        { key: 'resolution', label: 'Resolution', hint: 'How the story wraps up' }
      ]
    },
    storymap: {
      label: 'Story map', cols: 3,
      boxes: [
        { key: 'setting', label: 'Setting', hint: 'Where and when the story happens' },
        { key: 'characters', label: 'Characters', hint: 'Who the story is about' },
        { key: 'problem', label: 'Problem', hint: 'What goes wrong, or what the main character wants' },
        { key: 'event1', label: 'Event 1', hint: 'The first important thing that happens' },
        { key: 'event2', label: 'Event 2', hint: 'The next important thing that happens' },
        { key: 'event3', label: 'Event 3', hint: 'Another important event before the problem is solved' },
        { key: 'solution', label: 'Solution', hint: 'How the problem is solved', span: 3 }
      ]
    },
    bme: {
      label: 'Beginning, middle, end', cols: 3,
      boxes: [
        { key: 'beginning', label: 'Beginning', hint: 'How the story starts' },
        { key: 'middle', label: 'Middle', hint: 'The main events and the problem the characters face' },
        { key: 'end', label: 'End', hint: 'How the story ends' }
      ]
    },
    causeeffect: {
      label: 'Cause and effect', cols: 2,
      boxes: [
        { key: 'cause1', label: 'Cause 1', hint: 'Something that happened' },
        { key: 'effect1', label: 'Effect 1', hint: 'What happened because of it' },
        { key: 'cause2', label: 'Cause 2', hint: 'Something that happened' },
        { key: 'effect2', label: 'Effect 2', hint: 'What happened because of it' },
        { key: 'cause3', label: 'Cause 3', hint: 'Something that happened' },
        { key: 'effect3', label: 'Effect 3', hint: 'What happened because of it' }
      ]
    }
  };

  function isLayout(name) { return typeof name === 'string' && Object.prototype.hasOwnProperty.call(LAYOUTS, name); }
  /** A layout name this page knows, else the mountain: an unknown or missing name is never an error. */
  function normalizeLayout(name) { return isLayout(name) ? name : 'mountain'; }
  function get(name) { return LAYOUTS[normalizeLayout(name)]; }
  function keys(name) { return get(name).boxes.map(function (b) { return b.key; }); }
  function allKeys() {
    var out = [];
    ORDER.forEach(function (n) { keys(n).forEach(function (k) { out.push(k); }); });
    return out;
  }
  /** `stages` as a save keeps it: every key of every layout, a string each, nothing else. */
  function normalizeStages(stages) {
    var src = (stages && typeof stages === 'object' && !Array.isArray(stages)) ? stages : {};
    var out = {};
    allKeys().forEach(function (k) { out[k] = String(src[k] == null ? '' : src[k]); });
    return out;
  }
  /** The labels a "label it yourself" sheet offers, in a fixed order that is not the diagram's: sorted by
      label (case-insensitive, numbers as numbers), and never equal to the diagram order, which a test pins. */
  function wordBank(name) {
    return get(name).boxes.map(function (b) { return b.label; }).sort(function (a, b) {
      return a.toLowerCase().localeCompare(b.toLowerCase(), 'en', { numeric: true });
    });
  }

  var api = { ORDER: ORDER, LAYOUTS: LAYOUTS, isLayout: isLayout, normalizeLayout: normalizeLayout, get: get,
    keys: keys, allKeys: allKeys, normalizeStages: normalizeStages, wordBank: wordBank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PdbLayouts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
