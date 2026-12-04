/* scm-model.js — ScmModel, the grid of 093 Source Corroboration Matrix (H22).

   Pure: no DOM, no storage. The page, scm-model.test.mjs and smoke-matrix.mjs
   all call it.

     ScmModel.COLUMNS          the seven fixed columns, in print order, each
                               { key, head, starter }. `starter` is the
                               Academic sentence starter printed under the
                               column head; the Source column has none.
     ScmModel.LEVEL_TEXT       per level ({ academic, honors, gt }): the
                               directions line printed under the title, and
                               for Honors GT the closing questions.
     ScmModel.MAX_ROWS         6. Letters A to F label the rows.
     ScmModel.letter(i)        'A' for 0 … 'F' for 5.
     ScmModel.blankDoc(name)   a new document: no sources, Academic, pre-fill.
     ScmModel.normalize(obj, name)
                               a document as this device would write it, from
                               anything (a share link, an old save): a known
                               level, at most six rows of five strings each, a
                               known prefill, and a row's sample key kept only
                               when it has the five key fields as strings.
     ScmModel.printRows(doc, mode)
                               the rows the sheet prints. mode 'blank' is six
                               empty rows whatever the document holds; mode
                               'sources' is the document's sources (the Source
                               and "Who made it and when" cells filled, every
                               judgment cell empty); mode 'key' is the same with
                               the sample judgments filled in. Each row is
                               { letter, source, made, purpose, pov,
                               reliability (0 to 4, 0 for none), adds, agrees }.
     ScmModel.hasKey(doc)      true when at least one row carries a sample key.
     ScmModel.madeLine(row)    "creator, date" with whichever is present.

   Nothing here scores a source for the student: the blank and pre-filled
   sheets leave the reliability boxes empty. The key's wording says "has a
   point of view", never "biased", as a verdict on a source. */
(function (root) {
  'use strict';

  var MAX_ROWS = 6;
  var LEVELS = ['academic', 'honors', 'gt'];
  var PREFILLS = ['sources', 'blank'];

  var COLUMNS = [
    { key: 'source', head: 'Source', starter: '' },
    { key: 'made', head: 'Who made it and when', starter: 'It was made by ___ in ___.' },
    { key: 'purpose', head: 'Why they made it (purpose)', starter: 'This source was made to ___.' },
    { key: 'pov', head: 'Point of view or bias', starter: 'The maker sees it from the side of ___.' },
    { key: 'reliability', head: 'How reliable? (1 Low to 4 High)', starter: 'I trust it this much because ___.' },
    { key: 'adds', head: 'What it adds that the others do not', starter: 'Only this source tells us ___.' },
    { key: 'agrees', head: 'Agrees or disagrees with (letters)', starter: 'Agrees with ___. Disagrees with ___.' }
  ];

  var LEVEL_TEXT = {
    academic: {
      directions: 'Read each source. Fill in its row one box at a time. The starter under each heading shows one way to begin.',
      closing: []
    },
    honors: {
      directions: 'Fill in a row for each source, then compare the rows. Use source letters in the last column.',
      closing: []
    },
    gt: {
      directions: 'Complete every row, then read down each column. Weigh each source against the others before you judge it.',
      closing: ['Which claim do two or more sources support?', 'Which claim stands alone?']
    }
  };

  function letter(i) { return String.fromCharCode(65 + i); }
  function str(v) { return v == null ? '' : String(v); }
  function madeLine(row) {
    var c = str(row && row.creator).trim(), d = str(row && row.date).trim();
    return c && d ? c + ', ' + d : (c || d);
  }

  var KEY_FIELDS = ['purpose', 'pov', 'reliability', 'adds', 'agrees'];

  function cleanKey(k) {
    if (!k || typeof k !== 'object' || Array.isArray(k)) return null;
    var out = {};
    for (var i = 0; i < KEY_FIELDS.length; i++) {
      var f = KEY_FIELDS[i];
      if (f === 'reliability') {
        var n = Number(k.reliability);
        if (!(n >= 1 && n <= 4) || Math.floor(n) !== n) return null;
        out.reliability = n;
      } else {
        if (typeof k[f] !== 'string') return null;
        out[f] = k[f];
      }
    }
    if (typeof k.why === 'string') out.why = k.why;
    return out;
  }

  function cleanRow(r) {
    r = r && typeof r === 'object' ? r : {};
    var row = { title: str(r.title), creator: str(r.creator), date: str(r.date), type: str(r.type), note: str(r.note) };
    var key = cleanKey(r.key);
    if (key) row.key = key;
    return row;
  }

  function blankDoc(name) {
    return { name: name || 'New matrix', level: 'academic', title: '', intro: '', prefill: 'sources', rows: [] };
  }

  function normalize(obj, name) {
    obj = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    var rows = Array.isArray(obj.rows) ? obj.rows.slice(0, MAX_ROWS).map(cleanRow) : [];
    return {
      name: str(name != null ? name : obj.name).trim() || 'New matrix',
      level: LEVELS.indexOf(obj.level) > -1 ? obj.level : 'academic',
      title: str(obj.title),
      intro: str(obj.intro),
      prefill: PREFILLS.indexOf(obj.prefill) > -1 ? obj.prefill : 'sources',
      rows: rows
    };
  }

  function hasKey(doc) {
    return !!(doc && doc.rows && doc.rows.some(function (r) { return r && r.key; }));
  }

  function emptyRow(i) {
    return { letter: letter(i), source: '', made: '', purpose: '', pov: '', reliability: 0, why: '', adds: '', agrees: '' };
  }

  function printRows(doc, mode) {
    var out = [];
    if (mode === 'blank') {
      for (var b = 0; b < MAX_ROWS; b++) out.push(emptyRow(b));
      return out;
    }
    var rows = (doc && doc.rows) || [];
    for (var i = 0; i < rows.length && i < MAX_ROWS; i++) {
      var r = rows[i], row = emptyRow(i);
      row.source = str(r.title).trim();
      if (str(r.type).trim()) row.source += (row.source ? ' (' + str(r.type).trim() + ')' : str(r.type).trim());
      row.made = madeLine(r);
      if (mode === 'key' && r.key) {
        row.purpose = r.key.purpose; row.pov = r.key.pov; row.reliability = r.key.reliability;
        row.why = r.key.why || ''; row.adds = r.key.adds; row.agrees = r.key.agrees;
      }
      out.push(row);
    }
    return out;
  }

  root.ScmModel = {
    COLUMNS: COLUMNS, LEVEL_TEXT: LEVEL_TEXT, MAX_ROWS: MAX_ROWS, LEVELS: LEVELS,
    letter: letter, blankDoc: blankDoc, normalize: normalize, printRows: printRows,
    hasKey: hasKey, madeLine: madeLine
  };
})(typeof window !== 'undefined' ? window : globalThis);
