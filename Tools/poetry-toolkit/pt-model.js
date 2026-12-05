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
   Nothing about a student: a poem is the teacher's model, typed or pasted.

   counted(doc) is the screen's and Present's one reading of a poem: for each
   counted (non-blank) line, its words and counts, its target, its status and
   its rhyme letter. Plain global script, so the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var F = global.PtForms, S = global.PtSyllables;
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
    return d;
  }

  function isEmpty(d) {
    return !d.title.trim() && !d.lines.some(function (l) { return l.trim(); }) &&
      !STEPS.some(function (s) { return d.analysis[s.key].trim(); }) && !Object.keys(d.overrides).length;
  }

  function textToLines(text) { return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n').slice(0, MAX_LINES); }
  function linesToText(lines) { return (lines || []).join('\n'); }

  /* The counted reading of a poem. */
  function counted(d) {
    var out = [], i = 0;
    d.lines.forEach(function (text, at) {
      if (!text.trim()) return;
      var c = S.countLine(text, d.overrides);
      var t = F.target(d.form, i);
      var row = {
        index: i, at: at, text: text, words: c.words, n: c.n, unsure: c.unsure,
        target: t, status: F.status(t, c.n), rhyme: F.rhymeLetter(d.form, i),
        letter: F.get(d.form).acrostic ? F.letterCheck(d.title, i, text) : null,
        extra: F.lineCount(d.form, d.title) !== null && i >= F.lineCount(d.form, d.title)
      };
      out.push(row);
      i++;
    });
    return out;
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
    sample: sample
  };
})(typeof window !== 'undefined' ? window : globalThis);
