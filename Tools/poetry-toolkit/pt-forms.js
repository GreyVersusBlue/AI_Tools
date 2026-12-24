/* pt-forms.js — the poem forms of 112 Poetry Toolkit (E20, AI-159).
   Publishes window.PtForms.

   A form is a list of per-line syllable targets and, for some forms, a rhyme
   scheme. A target is a number (haiku: 5) or a range [min, max] (a limerick's
   long lines run 7 to 10). Rhyme letters are LABELS ONLY: nothing here, or on
   the page, decides whether two lines rhyme.

   status(target, n) compares a line's count with its target:
     'match'  the count is the target, or inside the range   (green, ✓)
     'close'  one syllable out                               (amber, "close")
     'off'    further out                                    (neutral)
     'none'   the line has no target (free verse, acrostic, an extra line)
   The page never shows a status by colour alone: ✓ and "close" are words.

   WE14 (AI-484) adds six forms after the six above, all through all(): list() still
   returns only the six of E20 (its pin in test/pt-syllables.test.mjs is unchanged).
   A form may also carry:
     unit      'words': the targets count WORDS, not syllables (the diamante)
     holds     what each line holds, shown beside the line (the diamante)
     lines     how many lines the form asks for when it has no per-line targets
     every     a target for EVERY line, however many there are (blank verse)
     stanzas   line counts of the stanzas, for the printed template's gaps
     refrains  groups of line numbers (0-based) that are one line repeated: the
               first of a group is the original (the villanelle)
     meter     what the form is traditionally written in, said as a fact, never
               checked against the poem
   refrainCheck() compares a refrain's later lines with its first. It forgives
   capital letters, spaces and punctuation at the end of the line, says which
   line differs, and never calls a half-written poem wrong: a refrain line that is
   not written yet is 'later', not an error.

   The acrostic has no syllable targets: its lines start with the letters of
   the poem's title, and letterCheck() says whether each does.

   Plain global script with no dependencies, so the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var FORMS = [
    { id: 'haiku', name: 'Haiku', about: 'Three lines of 5, 7 and 5 syllables.', targets: [5, 7, 5], rhyme: '' },
    { id: 'limerick', name: 'Limerick', about: 'Five lines rhyming AABBA: three long lines of 7 to 10 syllables and two short ones of 5 to 7.',
      targets: [[7, 10], [7, 10], [5, 7], [5, 7], [7, 10]], rhyme: 'AABBA' },
    { id: 'sonnet', name: 'Sonnet', about: 'Fourteen lines of 10 syllables rhyming ABAB CDCD EFEF GG (the Shakespearean pattern).',
      targets: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10], rhyme: 'ABABCDCDEFEFGG' },
    { id: 'cinquain', name: 'Cinquain', about: 'Five lines of 2, 4, 6, 8 and 2 syllables.', targets: [2, 4, 6, 8, 2], rhyme: '' },
    { id: 'acrostic', name: 'Acrostic', about: 'The first letters of the lines spell a word, here the title. No syllable count.', targets: null, rhyme: '', acrostic: true },
    { id: 'free', name: 'Free verse', about: 'Any number of lines. Each line is counted; nothing is checked.', targets: null, rhyme: '' }
  ];
  /* WE14 (AI-484). Facts as a handbook gives them; checked by a second model (HISTORY.md). */
  var VILLANELLE_RHYME = 'ABA' + 'ABA' + 'ABA' + 'ABA' + 'ABA' + 'ABAA';
  var NEW_FORMS = [
    { id: 'tanka', name: 'Tanka', about: 'Five lines of 5, 7, 5, 7 and 7 syllables. The first three lines often draw an image or a moment; the last two usually turn toward a feeling or answer it. Tanka do not rhyme, and the counts come from Japanese sound units, so English tanka sometimes use fewer syllables.',
      targets: [5, 7, 5, 7, 7], rhyme: '' },
    { id: 'diamante', name: 'Diamante', unit: 'words',
      about: 'Seven lines in the shape of a diamond, with 1, 2, 3, 4, 3, 2 and 1 words (words, not syllables). In the usual contrast version the top half is about one subject and the bottom half about its opposite, and line 4 turns from one to the other.',
      targets: [1, 2, 3, 4, 3, 2, 1], rhyme: '',
      holds: ['a noun: the subject', 'two adjectives about the subject', 'three -ing words about the subject', 'four nouns: two about the subject, two about its opposite',
        'three -ing words about the opposite', 'two adjectives about the opposite', 'a noun: the opposite'] },
    { id: 'villanelle', name: 'Villanelle',
      about: 'Nineteen lines in six stanzas: five tercets (three lines each) and a closing quatrain (four lines). Only two rhyme sounds are used, A and B, in the pattern ABA ABA ABA ABA ABA ABAA. Two lines are refrains: line 1 comes back as lines 6, 12 and 18, and line 3 comes back as lines 9, 15 and 19. Villanelles are usually written in iambic pentameter, but no meter or line length is required. The two refrains meet as the last two lines of the poem.',
      targets: null, lines: 19, rhyme: VILLANELLE_RHYME, stanzas: [3, 3, 3, 3, 3, 4], refrains: [[0, 5, 11, 17], [2, 8, 14, 18]] },
    { id: 'ballad', name: 'Ballad stanza',
      about: 'One stanza of four lines of 8, 6, 8 and 6 syllables, rhyming ABCB: only lines 2 and 4 rhyme. Ballads are traditionally iambic tetrameter and iambic trimeter in turn. Some ballads rhyme ABAB instead, and the 8-6-8-6 pattern is also called common meter.',
      targets: [8, 6, 8, 6], rhyme: 'ABCB', meter: 'traditionally iambic tetrameter on lines 1 and 3 and iambic trimeter on lines 2 and 4' },
    { id: 'ode', name: 'Ode',
      about: 'A poem of praise or deep feeling addressed to a person, a thing or an idea. An ode has no required length, rhyme or syllable count: some keep one stanza pattern throughout and some change from stanza to stanza. Each line is counted here; nothing is checked.',
      targets: null, rhyme: '' },
    { id: 'blank', name: 'Blank verse',
      about: 'Unrhymed iambic pentameter: lines of ten syllables (sometimes eleven, when the line ends on an extra unstressed syllable) that do not rhyme, in as many lines as the poem needs.',
      targets: null, every: [10, 11], rhyme: '', meter: 'unrhymed iambic pentameter' }
  ];
  var ALL = FORMS.concat(NEW_FORMS);
  var BY_ID = {};
  ALL.forEach(function (f) { BY_ID[f.id] = f; });
  var DEFAULT = 'haiku';

  function get(id) { return BY_ID[id] || BY_ID[DEFAULT]; }
  function has(id) { return Object.prototype.hasOwnProperty.call(BY_ID, id); }

  /* The target of the i-th counted line (0-based), or null. */
  function target(id, i) {
    var f = get(id);
    if (i < 0) return null;
    if (!f.targets && f.every) return { min: f.every[0], max: f.every[1] };
    if (!f.targets || i >= f.targets.length) return null;
    var t = f.targets[i];
    return Array.isArray(t) ? { min: t[0], max: t[1] } : { min: t, max: t };
  }

  function targetText(t) {
    if (!t) return '';
    return t.min === t.max ? String(t.min) : t.min + ' to ' + t.max;
  }

  function status(t, n) {
    if (!t) return 'none';
    if (n >= t.min && n <= t.max) return 'match';
    if (n === t.min - 1 || n === t.max + 1) return 'close';
    return 'off';
  }

  /* The rhyme letter of the i-th counted line, or ''. */
  function rhymeLetter(id, i) {
    var r = get(id).rhyme || '';
    return i >= 0 && i < r.length ? r.charAt(i) : '';
  }

  /* How many lines the form asks for, or null for any number. */
  function lineCount(id, title) {
    var f = get(id);
    if (f.targets) return f.targets.length;
    if (f.lines) return f.lines;
    if (f.acrostic) { var l = acrosticLetters(title); return l.length || null; }
    return null;
  }

  function acrosticLetters(title) {
    return String(title == null ? '' : title).toUpperCase().replace(/[^A-Z]/g, '').split('').filter(Boolean);
  }

  /* For an acrostic: { want, got, ok } for the i-th counted line, or null. */
  function letterCheck(title, i, lineText) {
    var letters = acrosticLetters(title);
    if (i < 0 || i >= letters.length) return null;
    var first = String(lineText == null ? '' : lineText).replace(/^[^A-Za-z]+/, '').charAt(0).toUpperCase();
    return { want: letters[i], got: first, ok: first === letters[i] };
  }

  /* What a refrain line is compared by: capitals, runs of spaces, curly quotes and any punctuation at the
     END of the line do not count. Punctuation inside the line does. */
  function refrainKey(text) {
    var t = String(text == null ? '' : text).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/\s+/g, ' ').trim();
    t = t.replace(/^["(\[]+/, '');                                   // quotation marks and brackets around the line
    if (/^'/.test(t) && /'[\s.,;:!?\u2026\u2013\u2014\-"')\]]*$/.test(t)) t = t.slice(1);   // a single-quoted line, not "'Twas"
    return t.replace(/[\s.,;:!?\u2026\u2013\u2014\-"')\]]+$/, '').trim();
  }

  /* For a form with refrains and the counted lines' texts (non-blank lines in order): one entry per line,
     null for a line that is no part of a refrain, else
       { group, first, original, state, text }
     state is 'original' (the first line of its group), 'same', 'differs', or 'later' (this line is not
     written yet, or the original is not: nothing to compare, so nothing is wrong). */
  function refrainCheck(id, texts) {
    var f = get(id), out = [];
    var total = Math.max(texts.length, f.lines || 0);
    for (var k = 0; k < total; k++) out.push(null);
    if (!f.refrains) return out;
    f.refrains.forEach(function (grp, g) {
      var first = grp[0], keyFirst = first < texts.length ? refrainKey(texts[first]) : '';
      grp.forEach(function (at) {
        if (at === first) { out[at] = { group: g, first: first, original: true, state: 'original', repeats: grp.slice(1) }; return; }
        var written = at < texts.length && refrainKey(texts[at]) !== '';
        var state = !written || !keyFirst ? 'later' : (refrainKey(texts[at]) === keyFirst ? 'same' : 'differs');
        out[at] = { group: g, first: first, original: false, state: state };
      });
    });
    return out;
  }

  global.PtForms = {
    DEFAULT: DEFAULT,
    list: function () { return FORMS.map(function (f) { return { id: f.id, name: f.name, about: f.about }; }); },
    all: function () { return ALL.map(function (f) { return { id: f.id, name: f.name, about: f.about }; }); },
    get: function (id) {
      var f = get(id);
      return { id: f.id, name: f.name, about: f.about, targets: f.targets ? f.targets.map(function (t) { return Array.isArray(t) ? t.slice() : t; }) : null, rhyme: f.rhyme, acrostic: !!f.acrostic,
        unit: f.unit || 'syllables', holds: f.holds ? f.holds.slice() : null, lines: f.lines || null, every: f.every ? f.every.slice() : null,
        stanzas: f.stanzas ? f.stanzas.slice() : null, refrains: f.refrains ? f.refrains.map(function (g) { return g.slice(); }) : null, meter: f.meter || '' };
    },
    refrainKey: refrainKey,
    refrainCheck: refrainCheck,
    has: has,
    target: target,
    targetText: targetText,
    status: status,
    rhymeLetter: rhymeLetter,
    lineCount: lineCount,
    acrosticLetters: acrosticLetters,
    letterCheck: letterCheck
  };
})(typeof window !== 'undefined' ? window : globalThis);
