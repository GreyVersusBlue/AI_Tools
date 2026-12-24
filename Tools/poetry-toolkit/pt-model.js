/* pt-model.js — the saved poem of 112 Poetry Toolkit (E20, AI-159).
   Publishes window.PtModel. Needs PtForms and PtSyllables loaded first.

   A poem is { form, title, lines, overrides, analysis }, saved under its
   name (pt:data:<name>, listed in pt:list; pt:current names the open one):
     form       a PtForms id
     title      the poem's title (an acrostic spells it)
     lines      the lines as typed, blank lines included (a blank line is a
                stanza break and is not counted)
     overrides  { word: syllables } the teacher set for this poem by clicking
                a word; the key is the word in lower case, letters only
     analysis   the TPCASTT sheet: one string per step in STEPS
     stresses   OPTIONAL (WE14, AI-484): the teacher's stress marks, parallel to `lines`; see
                pt-meter.js. Absent until a syllable is marked, so a poem with no marks is
                saved exactly as before, and an older build, which does not know the field,
                opens a poem saved with marks and keeps every word of it.
   Nothing about a student: a poem is the teacher's model, typed or pasted.

   Needs PtMeter (pt-meter.js) only for the marks; without it a poem simply has none.
   counted(doc) is the screen's and Present's one reading of a poem: for each
   counted (non-blank) line, its words and counts, its target, its status and
   its rhyme letter. Plain global script, so the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var F = global.PtForms, S = global.PtSyllables;
  function meter() { return global.PtMeter || null; }
  var MAX_LINES = 60, MAX_LINE = 300, MAX_TEXT = 4000;

  /* TPCASTT, in order. `ask` is the one-sentence prompt printed on the sheet. */
  var STEPS = [
    { key: 'title', head: 'Title', letter: 'T', ask: 'Before you read, what do you predict the poem is about from its title alone?' },
    { key: 'paraphrase', head: 'Paraphrase', letter: 'P', ask: 'Retell what happens in the poem, line by line or stanza by stanza, in your own plain words.' },
    { key: 'connotation', head: 'Connotation', letter: 'C', ask: 'Which words or images carry feelings or ideas beyond their dictionary meaning, and what do they suggest?' },
    { key: 'attitude', head: 'Attitude', letter: 'A', ask: 'How does the speaker feel about the subject, and which words show that tone?' },
    { key: 'shift', head: 'Shift', letter: 'S', ask: 'Where does the poem change in tone, speaker, time or idea, and what signals the change?' },
    { key: 'titleAgain', head: 'Title again', letter: 'T', ask: 'Now that you have read closely, what does the title mean, and how has your first prediction changed?' },
    { key: 'theme', head: 'Theme', letter: 'T', ask: 'In one complete sentence, what message about life or people does the poem express?' }
  ];

  function str(v, max) { return String(v == null ? '' : v).slice(0, max || MAX_TEXT); }

  function blankAnalysis() {
    var a = {};
    STEPS.forEach(function (s) { a[s.key] = ''; });
    return a;
  }

  function blankDoc() {
    return { form: F.DEFAULT, title: '', lines: [], overrides: {}, analysis: blankAnalysis() };
  }

  /* A record as this page writes it, whatever arrived (storage, a link, a file). */
  function normalize(o) {
    var d = blankDoc();
    if (!o || typeof o !== 'object' || Array.isArray(o)) return d;
    d.form = F.has(o.form) ? o.form : F.DEFAULT;
    d.title = str(o.title, 200);
    var lines = Array.isArray(o.lines) ? o.lines : (typeof o.lines === 'string' ? o.lines.split('\n') : []);
    d.lines = lines.slice(0, MAX_LINES).map(function (l) { return str(l, MAX_LINE).replace(/[\r\n]+/g, ' '); });
    if (o.overrides && typeof o.overrides === 'object' && !Array.isArray(o.overrides)) {
      Object.keys(o.overrides).forEach(function (k) {
        var key = S.keyOf(k), n = Math.round(Number(o.overrides[k]));
        if (key && isFinite(n) && n >= 0 && n <= 12) d.overrides[key] = n;
      });
    }
    var a = o.analysis && typeof o.analysis === 'object' ? o.analysis : {};
    STEPS.forEach(function (s) { d.analysis[s.key] = str(a[s.key]); });
    if (Array.isArray(o.stresses) && meter()) {
      var st = d.lines.map(function (_, i) { return meter().cleanEntry(o.stresses[i]); });
      if (st.some(Boolean)) d.stresses = st;
    }
    return d;
  }

  function isEmpty(d) {
    return !d.title.trim() && !d.lines.some(function (l) { return l.trim(); }) &&
      !STEPS.some(function (s) { return d.analysis[s.key].trim(); }) && !Object.keys(d.overrides).length && !hasMarks(d);
  }

  function textToLines(text) { return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n').slice(0, MAX_LINES); }
  function linesToText(lines) { return (lines || []).join('\n'); }

  /* The counted reading of a poem. `count` is what the target is measured in: syllables, or words for a
     form whose unit is 'words' (the diamante); `n` is always the syllables. */
  function counted(d) {
    var out = [], i = 0, byWords = F.get(d.form).unit === 'words', holds = F.get(d.form).holds;
    d.lines.forEach(function (text, at) {
      if (!text.trim()) return;
      var c = S.countLine(text, d.overrides);
      var t = F.target(d.form, i);
      var count = byWords ? c.words.length : c.n;
      var row = {
        index: i, at: at, text: text, words: c.words, n: c.n, unsure: c.unsure,
        count: count, unit: byWords ? 'words' : 'syllables', holds: holds && i < holds.length ? holds[i] : '',
        target: t, status: F.status(t, count), rhyme: F.rhymeLetter(d.form, i),
        letter: F.get(d.form).acrostic ? F.letterCheck(d.title, i, text) : null,
        extra: F.lineCount(d.form, d.title) !== null && i >= F.lineCount(d.form, d.title)
      };
      out.push(row);
      i++;
    });
    if (F.get(d.form).refrains) {
      var rc = F.refrainCheck(d.form, out.map(function (r) { return r.text; }));
      out.forEach(function (r) { r.refrain = rc[r.index] || null; });
    }
    return out;
  }

  /* A line's words with the punctuation that stood around them, for showing a marked line as it was written:
     [{ before, text, after }] in the order of PtSyllables.countLine(...).words. Punctuation stuck to a word goes
     with it; a dash standing alone between spaces goes with the word before it. */
  function wordParts(text) {
    text = String(text == null ? '' : text);
    var re = /[A-Za-z0-9\u2019']+(?:-[A-Za-z0-9\u2019']+)*/g, m, out = [], last = 0;
    function gap(g, hasPrev) {
      var r = { after: '', before: '' };
      if (!g) return r;
      var lead = /^\s/.test(g), trail = /\s$/.test(g), toks = g.split(/\s+/).filter(Boolean);
      if (!toks.length) return r;
      if (!lead && hasPrev) r.after = toks.shift();
      if (!trail && toks.length) r.before = toks.pop();
      if (toks.length) r.after += (r.after ? ' ' : (hasPrev ? ' ' : '')) + toks.join(' ');
      return r;
    }
    while ((m = re.exec(text))) {
      var g = gap(text.slice(last, m.index), out.length > 0);
      if (out.length) out[out.length - 1].after = g.after; else g.before = text.slice(0, m.index).trim();
      out.push({ before: out.length ? g.before : g.before, text: m[0], after: '' });
      last = m.index + m[0].length;
    }
    if (out.length) out[out.length - 1].after = text.slice(last).trim();
    return out;
  }

  /* ---- stress marks (WE14) ---- */
  function hasMarks(d) { return !!(d.stresses && d.stresses.some(Boolean)); }

  /* The poem's counted rows with the marks read in: each row gains `wordMarks` (a string per word, '.' for a
     syllable not marked), `marks` (the line's) and `meter` (PtMeter.name of them). */
  function meterRows(d) {
    var P = meter();
    return counted(d).map(function (row) {
      var entry = d.stresses && d.stresses[row.at];
      var wm = P ? P.wordMarks(entry, row.words) : row.words.map(function (w) { return new Array(w.n + 1).join('.'); });
      var marks = wm.join('');
      row.wordMarks = wm; row.marks = marks;
      row.meter = P ? P.name(marks) : null;
      row.anyMark = /[\/x]/.test(marks);
      return row;
    });
  }

  function ensureStresses(d) {
    if (!d.stresses || d.stresses.length !== d.lines.length) {
      var old = d.stresses || [];
      d.stresses = d.lines.map(function (_, i) { return old[i] || null; });
    }
  }
  function tidy(d) { if (d.stresses && !d.stresses.some(Boolean)) delete d.stresses; }

  /* Mark one syllable: ch is '/' (stressed), 'x' (unstressed) or '.' (not marked). `at` is the index in d.lines. */
  function setMark(d, at, wordIndex, syllable, ch) {
    var P = meter();
    if (!P || at < 0 || at >= d.lines.length) return false;
    var words = S.countLine(d.lines[at], d.overrides).words;
    ensureStresses(d);
    d.stresses[at] = P.setMark(d.stresses[at], words, wordIndex, syllable, ch);
    tidy(d);
    return true;
  }
  function clearLineMarks(d, at) {
    if (!d.stresses) return;
    d.stresses[at] = null;
    tidy(d);
  }
  function clearAllMarks(d) { delete d.stresses; }

  /* The poem's text changed: keep the marks of every line and word that is still there. */
  function setLines(d, newLines, cursor, sel) {
    var old = d.lines, oldMarks = d.stresses || null;
    d.lines = newLines;
    var P = meter();
    if (!P || !oldMarks) { delete d.stresses; return; }
    var m = P.reconcile(old, oldMarks, newLines, cursor, sel);
    if (m) d.stresses = m; else delete d.stresses;
  }
  /* The same after an undo or redo in the text box; `then` is the marks this text had before (textMemo). */
  function undoLines(d, newLines, cursor, then) {
    var old = d.lines, P = meter();
    setLines(d, newLines, cursor);
    if (!P) return;
    var m = P.bringBack(old, newLines, d.stresses || null, then, cursor);
    if (m) d.stresses = m; else delete d.stresses;
  }
  /* Put marks (as stored: an array parallel to the lines, or null) back on a poem. */
  function restoreMarks(d, marks) {
    var P = meter();
    var st = marks && P ? d.lines.map(function (_, i) { return P.cleanEntry(marks[i]); }) : null;
    if (st && st.some(Boolean)) d.stresses = st; else delete d.stresses;
  }
  function marksJSON(d) { return JSON.stringify(d.stresses || null); }
  function setMarksJSON(d, json) {
    var v = null;
    try { v = JSON.parse(json); } catch (e) { v = null; }
    var P = meter();
    if (Array.isArray(v) && P) {
      var st = d.lines.map(function (_, i) { return P.cleanEntry(v[i]); });
      if (st.some(Boolean)) { d.stresses = st; return; }
    }
    delete d.stresses;
  }

  /* An invented haiku and a model TPCASTT for it, written for this tool
     (HISTORY.md, AI-159: checked by a second model). "evening" is a word the
     counter is unsure of, so the sample shows the "?" and the override. */
  function sample() {
    return normalize({
      form: 'haiku',
      title: 'First Frost',
      lines: ['Late autumn evening', 'a cat sits still on the gate', 'first frost on the glass'],
      overrides: {},
      analysis: {
        title: 'The poem will probably be about the first cold night of the year, when ice forms for the first time.',
        paraphrase: 'On an evening late in autumn, a cat sits still on a gate, and the first frost of the year has formed on the glass.',
        connotation: '"Late" and "evening" suggest an ending, of the day and of the season. Frost on glass suggests something new and fragile arriving.',
        attitude: 'The speaker is calm and watchful, simply noticing small things without saying how to feel about them.',
        shift: 'The last line moves from the cat outside to the frost on the glass, a smaller detail, and from autumn toward winter.',
        titleAgain: '"First Frost" marks a turning point: the moment one season gives way to the next.',
        theme: 'Change often arrives quietly, in small signs we notice only if we pay attention.'
      }
    });
  }

  global.PtModel = {
    STEPS: STEPS.map(function (s) { return { key: s.key, head: s.head, letter: s.letter, ask: s.ask }; }),
    MAX_LINES: MAX_LINES,
    blankDoc: blankDoc,
    blankAnalysis: blankAnalysis,
    normalize: normalize,
    isEmpty: isEmpty,
    textToLines: textToLines,
    linesToText: linesToText,
    counted: counted,
    wordParts: wordParts,
    meterRows: meterRows,
    hasMarks: hasMarks,
    setMark: setMark,
    clearLineMarks: clearLineMarks,
    clearAllMarks: clearAllMarks,
    setLines: setLines,
    undoLines: undoLines,
    restoreMarks: restoreMarks,
    textMemo: function () { return meter() ? meter().textMemo() : { remember: function () {}, has: function () { return false; }, recall: function () { return null; }, clear: function () {} }; },
    marksJSON: marksJSON,
    setMarksJSON: setMarksJSON,
    sample: sample
  };
})(typeof window !== 'undefined' ? window : globalThis);
