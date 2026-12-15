/* grade-bands.js — the grade choices every Grade menu offers, named once (wishlist A1, WE09 part A).
   Publishes window.GradeBands. Classic script, pure apart from menu(): no storage.

   A row of content keeps a numeric `grade`: 6, 7 or 8 for one middle-school grade, 9 for the
   grades 9–10 band and 11 for the grades 11–12 band (10 is read as 9 and 12 as 11, so a row
   written with its real high-school grade lands in its band). A Grade menu's value is a string:

     ''     "Grades 6–8"       the default, and what '' already meant on every page (all the
                               rows a page had were 6–8), so a saved setting or a link that
                               carries '' shows exactly what it showed before 9–12 rows existed
     '6' '7' '8'               one grade
     '9'    "Grades 9–10"
     '11'   "Grades 11–12"
     'all'  "All grades 6–12"

   API:
     GradeBands.OPTIONS             [{ value, label }] in menu order (the list above)
     GradeBands.BANDS               [9, 11], the high-school band ids
     GradeBands.band(g)             a row grade (number or string; '9-10', '9–10', '11–12' too) to
                                    6, 7, 8, 9 or 11; anything else to null
     GradeBands.label(g)            the words for a row grade or a menu value: 7 -> 'Grade 7',
                                    9 -> 'Grades 9–10', '' -> 'Grades 6–8', 'all' -> 'All grades 6–12';
                                    an unknown value gives ''
     GradeBands.matches(row, choice) true when a row of grade `row` belongs under the menu value
                                    `choice` ('' and undefined/null mean grades 6–8)
     GradeBands.filter(rows, choice, field)  the rows that match; `field` defaults to 'grade'
     GradeBands.options(present)    the OPTIONS a tool with rows of these grades offers: a single
                                    grade or a band only if some row has it, 'Grades 6–8' when any
                                    6–8 row exists, 'All grades 6–12' only when rows reach past 8
                                    and 6–8 rows exist too (otherwise it would equal another entry)
     GradeBands.menu(select, present, value)  fills a <select> with options(present) and selects
                                    `value` if offered, else what it held if offered, else the
                                    first option ('' whenever 6–8 rows exist). Returns the value.

   A tool still decides what its own rows say; this file only names the choices and matches
   them. No reading-level label: a band is a grade, not a measure of the text. */
(function (root) {
  'use strict';

  var OPTIONS = [
    { value: '', label: 'Grades 6–8' },
    { value: '6', label: 'Grade 6' },
    { value: '7', label: 'Grade 7' },
    { value: '8', label: 'Grade 8' },
    { value: '9', label: 'Grades 9–10' },
    { value: '11', label: 'Grades 11–12' },
    { value: 'all', label: 'All grades 6–12' }
  ];
  var BANDS = [9, 11];

  function band(g) {
    if (typeof g === 'string') {
      var s = g.trim().replace(/[–—]/g, '-');
      if (s === '9-10') return 9;
      if (s === '11-12') return 11;
      if (!/^\d+$/.test(s)) return null;
      g = Number(s);
    }
    if (typeof g !== 'number' || !isFinite(g)) return null;
    if (g === 6 || g === 7 || g === 8 || g === 9 || g === 11) return g;
    if (g === 10) return 9;
    if (g === 12) return 11;
    return null;
  }

  function choiceOf(choice) {
    if (choice === undefined || choice === null || choice === '') return '';
    if (choice === 'all') return 'all';
    var b = band(choice);
    return b === null ? null : String(b);
  }

  function label(g) {
    var c = choiceOf(g);
    if (c === null) return '';
    for (var i = 0; i < OPTIONS.length; i++) if (OPTIONS[i].value === c) return OPTIONS[i].label;
    return '';
  }

  function matches(row, choice) {
    var b = band(row);
    if (b === null) return false;
    var c = choiceOf(choice);
    if (c === null) return false;
    if (c === 'all') return true;
    if (c === '') return b >= 6 && b <= 8;
    return String(b) === c;
  }

  function filter(rows, choice, field) {
    var f = field || 'grade';
    return (rows || []).filter(function (r) { return matches(r && r[f], choice); });
  }

  function options(present) {
    var have = {};
    (present || []).forEach(function (g) { var b = band(g); if (b !== null) have[b] = true; });
    var mid = have[6] || have[7] || have[8];
    var high = have[9] || have[11];
    return OPTIONS.filter(function (o) {
      if (o.value === '') return !!mid;
      if (o.value === 'all') return !!(mid && high);
      return !!have[Number(o.value)];
    }).map(function (o) { return { value: o.value, label: o.label }; });
  }

  function menu(select, present, value) {
    var held = select.value;
    var opts = options(present);
    while (select.firstChild) select.removeChild(select.firstChild);
    var doc = select.ownerDocument;
    opts.forEach(function (o) {
      var n = doc.createElement('option');
      n.value = o.value;
      n.textContent = o.label;
      select.appendChild(n);
    });
    var want = [value, held].map(function (v) { var c = choiceOf(v); return c; });
    var offered = opts.map(function (o) { return o.value; });
    var pick = value !== undefined && offered.indexOf(want[0]) !== -1 ? want[0]
      : offered.indexOf(want[1]) !== -1 ? want[1]
      : (offered[0] || '');
    select.value = pick;
    return pick;
  }

  root.GradeBands = {
    OPTIONS: OPTIONS.map(function (o) { return { value: o.value, label: o.label }; }),
    BANDS: BANDS.slice(),
    band: band,
    label: label,
    matches: matches,
    filter: filter,
    options: options,
    menu: menu
  };
})(typeof window !== 'undefined' ? window : globalThis);
