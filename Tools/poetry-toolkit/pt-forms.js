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
  var BY_ID = {};
  FORMS.forEach(function (f) { BY_ID[f.id] = f; });
  var DEFAULT = 'haiku';

  function get(id) { return BY_ID[id] || BY_ID[DEFAULT]; }
  function has(id) { return Object.prototype.hasOwnProperty.call(BY_ID, id); }

  /* The target of the i-th counted line (0-based), or null. */
  function target(id, i) {
    var f = get(id);
    if (!f.targets || i < 0 || i >= f.targets.length) return null;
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

  global.PtForms = {
    DEFAULT: DEFAULT,
    list: function () { return FORMS.map(function (f) { return { id: f.id, name: f.name, about: f.about }; }); },
    get: function (id) { var f = get(id); return { id: f.id, name: f.name, about: f.about, targets: f.targets ? f.targets.map(function (t) { return Array.isArray(t) ? t.slice() : t; }) : null, rhyme: f.rhyme, acrostic: !!f.acrostic }; },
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
