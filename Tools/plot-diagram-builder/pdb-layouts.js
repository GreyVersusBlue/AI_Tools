/* pdb-layouts.js — the four diagram layouts of 072 Plot Diagram Builder (improvement list E11).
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
  /** `stages` as a save keeps it: the mountain's five keys always (every save and link has had them, so a
      mountain save is byte-for-byte what it was), and any other layout's key only when it holds text; a
      string each, nothing else. A box with no key prints and shows blank, the same as one with ''. */
  function normalizeStages(stages) {
    var src = (stages && typeof stages === 'object' && !Array.isArray(stages)) ? stages : {};
    var out = {};
    var mountain = keys('mountain');
    allKeys().forEach(function (k) {
      var v = String(src[k] == null ? '' : src[k]);
      if (v !== '' || mountain.indexOf(k) !== -1) out[k] = v;
    });
    return out;
  }
  /** The labels a "label it yourself" sheet offers, in a fixed order that is not the diagram's: sorted by
      label (case-insensitive, numbers as numbers), and never equal to the diagram order, which a test pins. */
  function wordBank(name) {
    return get(name).boxes.map(function (b) { return b.label; }).sort(function (a, b) {
      return a.toLowerCase().localeCompare(b.toLowerCase(), 'en', { numeric: true });
    });
  }

  /* ---------- session 2: point of view, mood, evidence and the worked example ----------
     All three fields are optional on a save and are written only once used, as `layout` is, so a save made
     before them is the same blob it was. */
  var POV = ['first person', 'third person limited', 'third person omniscient', 'second person', 'not sure'];

  function text(v) { return (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : ''; }
  function normalizePov(v) { var t = text(v); return POV.indexOf(t) === -1 ? '' : t; }
  /** { key: { quote, page } } for known box keys only, trimmed; an entry with neither is dropped. */
  function normalizeEvidence(evidence) {
    var src = (evidence && typeof evidence === 'object' && !Array.isArray(evidence)) ? evidence : {};
    var out = {};
    allKeys().forEach(function (k) {
      var e = Object.prototype.hasOwnProperty.call(src, k) ? src[k] : null;
      if (!e || typeof e !== 'object') return;
      var quote = text(e.quote), page = text(e.page);
      if (quote || page) out[k] = { quote: quote, page: page };
    });
    return out;
  }
  /** "12" reads "p. 12", "12-13" reads "pp. 12-13"; anything that does not start with a number is as typed. */
  function pageText(page) {
    var p = text(page);
    if (!/^\d/.test(p)) return p;
    return (/\d\s*(?:[-\u2013\u2014,&]|and|to)\s*\d/.test(p) ? 'pp. ' : 'p. ') + p;
  }
  /** The quote in curly quote marks, unless it was typed with its own. */
  function quoteText(quote) {
    var q = text(quote);
    if (!q) return '';
    return /^["\u201c\u00ab]/.test(q) ? q : '\u201c' + q + '\u201d';
  }
  /** The "Evidence from the text" rows of a state: the layout's boxes that have any, in diagram order. */
  function evidenceList(st) {
    var ev = normalizeEvidence(st && st.evidence);
    return get(st && st.layout).boxes.filter(function (b) { return ev[b.key]; }).map(function (b) {
      return { key: b.key, label: b.label, quote: quoteText(ev[b.key].quote), page: pageText(ev[b.key].page) };
    });
  }
  /** An arrival (a share link) as this device would have written it: the six text fields, the box text of
      every layout, and the layout, point of view, mood and evidence only when they say something. */
  function normalizeDiagram(obj) {
    var src = (obj && typeof obj === 'object') ? obj : {};
    var out = {};
    ['title', 'author', 'characters', 'setting', 'conflict', 'theme'].forEach(function (f) {
      out[f] = String(src[f] == null ? '' : src[f]);
    });
    out.stages = normalizeStages(src.stages);
    var layout = normalizeLayout(src.layout);
    if (layout !== 'mountain') out.layout = layout;
    var pov = normalizePov(src.pov);
    if (pov) out.pov = pov;
    var mood = text(src.mood);
    if (mood) out.mood = mood;
    var evidence = normalizeEvidence(src.evidence);
    if (Object.keys(evidence).length) out.evidence = evidence;
    return out;
  }

  /** The finished model "Print the worked example" prints, and "Load a sample story" types in. The story,
      its quotes and its page numbers are invented for this page; nothing here is from a book. */
  var EXAMPLE = {
    title: 'The Lantern at Marrow Cove', author: 'Sample story',
    characters: 'Odessa, a ferry keeper\'s daughter, and old Mr. Pell, who tends the cove light',
    setting: 'A fishing village on a stormy coast, one autumn',
    conflict: 'The cove light goes dark on the night the fleet is out, and Odessa must relight it herself',
    theme: 'Courage can be quiet: doing the needed thing even when you are afraid',
    pov: 'third person limited',
    mood: 'tense, then hopeful',
    stages: {
      exposition: 'Odessa helps Mr. Pell tend the cove light each evening and wishes she were braver.',
      rising: 'A storm rolls in with the fleet still out, the cove light blows out, and Mr. Pell slips on the tower stairs.',
      climax: 'Alone in the dark tower, Odessa climbs to the lamp and strikes the flint.',
      falling: 'The light steadies and the boats find their way in, one by one.',
      resolution: 'Mr. Pell hands Odessa the keys, and she is not afraid to take them.'
    },
    evidence: {
      climax: { quote: 'Her hands shook so badly that the first two sparks died, but she struck the flint again.', page: '14' },
      resolution: { quote: 'He held out the ring of keys, and Odessa took them with steady hands.', page: '19' }
    }
  };
  /** A fresh copy each time, so nothing a page does to it can change the model. */
  function example() { return JSON.parse(JSON.stringify(EXAMPLE)); }

  var api = { ORDER: ORDER, LAYOUTS: LAYOUTS, isLayout: isLayout, normalizeLayout: normalizeLayout, get: get,
    keys: keys, allKeys: allKeys, normalizeStages: normalizeStages, wordBank: wordBank,
    POV: POV, normalizePov: normalizePov, normalizeEvidence: normalizeEvidence, pageText: pageText, quoteText: quoteText,
    evidenceList: evidenceList, normalizeDiagram: normalizeDiagram, example: example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PdbLayouts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
