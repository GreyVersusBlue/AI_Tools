/* chz-model.js — the record of 105 Characterization Organizer (E21, AI-130).
   Publishes window.ChzModel. Pure: no storage, no DOM.

   An organizer is
     { name, title, characters: [ character ] }        at most MAX_CHARACTERS (6)
   and a character is
     { name, steal: { speech, thoughts, effect, actions, looks },
       traits: [word], start, end,
       changes: [{ label, note, evidence, page }] }    at most MAX_CHANGES rows
   `start` and `end` are the change tracker's two summary lines ("At the start",
   "By the end"); the spec's record left them out and its tracker needs them.

   normalize() is the one gate every record passes, from storage or from a share
   link: unknown fields are dropped, every value becomes a string, lists are cut
   to their limits, and an organizer always has at least one character.

   SAMPLE is an invented character from an invented story (the same made-up
   Marrow Cove 072's sample uses), never real book text and never a real
   person; its wording was checked by a second model (HISTORY.md, AI-130). */
(function (global) {
  'use strict';

  var MAX_CHARACTERS = 6;
  var MAX_CHANGES = 12;
  var MAX_TRAITS = 12;
  var MAX_TEXT = 2000;

  /* The five STEAL rows, in order. `ask` is the question the printed sheet and
     the screen put beside each letter. */
  var STEAL = [
    { key: 'speech', letter: 'S', head: 'Speech', ask: 'What does the character say, and how do they say it?' },
    { key: 'thoughts', letter: 'T', head: 'Thoughts', ask: 'What does the character think or feel inside?' },
    { key: 'effect', letter: 'E', head: 'Effect on others', ask: 'How do other characters react to or treat them?' },
    { key: 'actions', letter: 'A', head: 'Actions', ask: 'What does the character do, and what choices do they make?' },
    { key: 'looks', letter: 'L', head: 'Looks', ask: 'How does the character look, dress or carry themselves?' }
  ];
  var CHANGE_FIELDS = ['label', 'note', 'evidence', 'page'];

  function str(v, max) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'string' && typeof v !== 'number') return '';
    return String(v).slice(0, max || MAX_TEXT);
  }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

  function blankCharacter(name) {
    var steal = {};
    STEAL.forEach(function (s) { steal[s.key] = ''; });
    return { name: str(name, 80), steal: steal, traits: [], start: '', end: '', changes: [] };
  }
  function blankChange() { return { label: '', note: '', evidence: '', page: '' }; }
  function blankDoc(name) { return { name: str(name, 80) || 'New organizer', title: '', characters: [blankCharacter('')] }; }

  function normalizeCharacter(c) {
    var out = blankCharacter(isObj(c) ? c.name : '');
    if (!isObj(c)) return out;
    var st = isObj(c.steal) ? c.steal : {};
    STEAL.forEach(function (s) { out.steal[s.key] = str(st[s.key]); });
    var seen = {};
    (Array.isArray(c.traits) ? c.traits : []).forEach(function (t) {
      var w = str(t, 40).trim();
      var k = w.toLowerCase();
      if (!w || seen[k] || out.traits.length >= MAX_TRAITS) return;
      seen[k] = true; out.traits.push(w);
    });
    out.start = str(c.start);
    out.end = str(c.end);
    (Array.isArray(c.changes) ? c.changes : []).slice(0, MAX_CHANGES).forEach(function (r) {
      var row = blankChange();
      if (isObj(r)) CHANGE_FIELDS.forEach(function (f) { row[f] = str(r[f], f === 'page' || f === 'label' ? 60 : MAX_TEXT); });
      out.changes.push(row);
    });
    return out;
  }

  function normalize(o, name) {
    var d = blankDoc(name || (isObj(o) ? o.name : ''));
    if (!isObj(o)) return d;
    d.title = str(o.title, 200);
    var cs = (Array.isArray(o.characters) ? o.characters : []).slice(0, MAX_CHARACTERS).map(normalizeCharacter);
    d.characters = cs.length ? cs : [blankCharacter('')];
    return d;
  }

  /* True when nothing has been written into the organizer: the sample bar's test. */
  function isEmpty(d) {
    if (!d || d.title) return false;
    return d.characters.every(function (c) {
      return !c.name && !c.start && !c.end && !c.traits.length && !c.changes.length &&
        STEAL.every(function (s) { return !c.steal[s.key]; });
    });
  }

  /* Adds a trait word, or takes it off if it is already there. Returns the new
     state: true (added), false (removed) or null (refused: the list is full). */
  function toggleTrait(c, word) {
    var w = String(word || '').trim();
    if (!w) return null;
    var i = -1;
    c.traits.forEach(function (t, j) { if (t.toLowerCase() === w.toLowerCase()) i = j; });
    if (i > -1) { c.traits.splice(i, 1); return false; }
    if (c.traits.length >= MAX_TRAITS) return null;
    c.traits.push(w.slice(0, 40));
    return true;
  }

  /* The label a character goes by on a tab, a heading and the printout. */
  function label(c, i) { return (c && c.name && c.name.trim()) || 'Character ' + (i + 1); }

  var SAMPLE = {
    name: 'Sample: Odessa (Marrow Cove)',
    title: 'The Lantern at Marrow Cove (a made-up story)',
    characters: [
      {
        name: 'Odessa',
        steal: {
          speech: '"Somebody has to light it," she whispers to herself in the empty tower. With others she speaks softly and asks before she acts.',
          thoughts: 'She thinks she is the least brave person in the village and is sure she will freeze if trouble comes.',
          effect: 'Mr. Pell trusts her to carry the lantern, but not to light the lamp. The other children tease her for being quiet, until the night of the storm.',
          actions: 'She climbs the dark tower alone, strikes the flint again and again, and keeps the light burning until the boats come in.',
          looks: 'She wears her father\'s oversized raincoat and keeps her hair tied back so the wind cannot blind her.'
        },
        traits: ['reserved', 'courageous', 'responsible', 'determined'],
        start: 'Odessa is shy and sure she is not brave; she lets Mr. Pell do the hard parts.',
        end: 'Odessa takes the keys to the light and the job that comes with them, still quiet but no longer afraid to act.',
        changes: [
          { label: 'Ch. 1 to 2', note: 'Shy and unsure; she stays a step behind Mr. Pell.', evidence: '"I only hold the lantern," she said. "I never light it."', page: '4' },
          { label: 'Ch. 3 to 5', note: 'Terrified, she still chooses to climb when Mr. Pell is hurt.', evidence: 'Her hands shook so hard the flint slipped twice.', page: '27' },
          { label: 'Ch. 6 to 8', note: 'She acts in spite of her fear and the village sees her differently.', evidence: '"You kept it lit all night?" asked the captain.', page: '52' }
        ]
      },
      {
        name: 'Mr. Pell',
        steal: {
          speech: 'He speaks in short, gruff sentences, but always says "thank you" to Odessa.',
          thoughts: 'He worries about what will happen to the light when he is too old to climb.',
          effect: 'The fishing crews respect him; Odessa wants to be as steady as he is.',
          actions: 'He tends the lamp every night, even in bad weather, and teaches Odessa each step.',
          looks: 'He is old and weathered, with a wool cap and a cane he hides when visitors come.'
        },
        traits: ['hardworking', 'stubborn', 'patient', 'proud'],
        start: 'Mr. Pell will not admit he needs help with the light.',
        end: 'He hands the keys to Odessa and is proud to have taught her.',
        changes: [
          { label: 'Ch. 1 to 3', note: 'Refuses help and climbs alone even when his leg hurts.', evidence: '"I have climbed these stairs for forty years."', page: '9' },
          { label: 'Ch. 7 to 8', note: 'Accepts that the light is in good hands.', evidence: 'He set the ring of keys in her palm and closed her fingers over it.', page: '58' }
        ]
      }
    ]
  };

  global.ChzModel = {
    MAX_CHARACTERS: MAX_CHARACTERS,
    MAX_CHANGES: MAX_CHANGES,
    MAX_TRAITS: MAX_TRAITS,
    STEAL: STEAL,
    CHANGE_FIELDS: CHANGE_FIELDS.slice(),
    blankDoc: blankDoc,
    blankCharacter: blankCharacter,
    blankChange: blankChange,
    normalize: normalize,
    isEmpty: isEmpty,
    toggleTrait: toggleTrait,
    label: label,
    sample: function () { return normalize(JSON.parse(JSON.stringify(SAMPLE)), SAMPLE.name); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
