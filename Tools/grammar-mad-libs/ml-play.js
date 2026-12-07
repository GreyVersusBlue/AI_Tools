/* ml-play.js — 063 Grammar Mad Libs: the pure part of the printed key and of
   Play aloud. `MlPlay`. No DOM, no storage; the page turns what these return
   into nodes with textContent, so a story a teacher typed never reaches
   innerHTML. Reads MlData.TAG_LABELS (ml-data.js loads first).

   Blank numbers are assigned in reading order, starting at 1, and a repeated
   tag is a new blank each time: the printed number, the key row and Play
   aloud's "Blank 3 of 14" are all the same list, blanks(). */
(function (global) {
  'use strict';

  var TAG_RE = /\{([a-z-]+)\}/g;

  function labels() { return (global.MlData && global.MlData.TAG_LABELS) || {}; }

  /* The blanks of a story, in reading order: [{ n, tag, index }]. */
  function blanks(text) {
    var out = [];
    var re = new RegExp(TAG_RE.source, 'g');
    var s = String(text == null ? '' : text);
    var m;
    while ((m = re.exec(s))) out.push({ n: out.length + 1, tag: m[1], index: m.index });
    return out;
  }

  /* "plural-noun" -> "plural noun". Every hyphen, not only the first. */
  function tagName(tag) { return String(tag).replace(/-/g, ' '); }

  /* The class-facing name of a tag. A tag the teacher made up has no entry:
     its name with the hyphens spaced, and no hint. */
  function info(tag) {
    var e = labels()[tag];
    if (e && typeof e.label === 'string') return { label: e.label, hint: typeof e.hint === 'string' ? e.hint : '' };
    return { label: tagName(tag), hint: '' };
  }

  /* The name of a blank's tag in the story `text`: the key's label. "verb-ed"
     and "verb-past" share one label, so a story that has both marks the first. */
  function blankName(tag, text) {
    var name = info(tag).label;
    if (tag === 'verb-ed' && String(text == null ? '' : text).indexOf('{verb-past}') !== -1) name += ' (-ed)';
    return name;
  }

  /* "a" or "an" for the spoken label: by its first letter, so "-ing verb" is an. */
  function article(label) {
    var first = String(label).replace(/^[^A-Za-z]+/, '').charAt(0).toLowerCase();
    return 'aeiou'.indexOf(first) !== -1 && first ? 'an' : 'a';
  }

  /* What the teacher reads out and what the screen shows for blank `n` of `total`. */
  function prompt(n, total, tag) {
    var i = info(tag);
    return {
      head: 'Blank ' + n + ' of ' + total,
      ask: 'Give me ' + article(i.label) + ' ' + i.label,
      hint: i.hint
    };
  }

  /* The text inside a printed blank's brackets.
       mode 'pos'    the part of speech: "noun"; with a key it is numbered too: "3. noun"
       mode 'number' only the number: "3" */
  function blankLabel(n, tag, mode, withKey, text) {
    if (mode === 'number') return String(n);
    var name = blankName(tag, text);
    return withKey ? n + '. ' + name : name;
  }

  /* The key page: one row per blank, in reading order. */
  function keyRows(text) {
    return blanks(text).map(function (b) {
      return { n: b.n, tag: b.tag, label: blankName(b.tag, text), hint: info(b.tag).hint };
    });
  }

  /* The story cut into pieces for drawing: { text } for the words between
     blanks and { blank, n, tag, word } for a blank. `words` is the list the
     class called out, by blank index (0-based); a missing entry is ''. */
  function pieces(text, words) {
    var s = String(text == null ? '' : text);
    var out = [];
    var last = 0;
    var n = 0;
    var re = new RegExp(TAG_RE.source, 'g');
    var m;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ text: s.slice(last, m.index) });
      n++;
      out.push({ blank: true, n: n, tag: m[1], word: (words && words[n - 1]) || '' });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ text: s.slice(last) });
    return out;
  }

  /* The finished story as plain text (the reveal's words in place). */
  function fillText(text, words) {
    return pieces(text, words).map(function (p) { return p.blank ? p.word : p.text; }).join('');
  }

  global.MlPlay = {
    blanks: blanks, tagName: tagName, info: info, blankName: blankName, article: article, prompt: prompt,
    blankLabel: blankLabel, keyRows: keyRows, pieces: pieces, fillText: fillText
  };
})(typeof window !== 'undefined' ? window : globalThis);
