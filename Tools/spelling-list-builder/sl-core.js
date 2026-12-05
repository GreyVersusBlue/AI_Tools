/* sl-core.js — the rules of 113 Spelling List Builder (E24, AI-160). Publishes SlCore.

   Pure: no DOM, no storage. Reads SlWords (sl-words.js) and Rng (_shared/rng.js), both loaded
   first (in Node, `require` them onto globalThis before this file).

   An entry is one word of a list: { word, focus, start }, where focus is the run of letters the
   fill-in sheet blanks and start is where that run begins. A list stores each entry as text, the
   word with the focus in square brackets: "rec[ei]ve". A word typed with no brackets takes the
   pack's focus if the pack has the word, otherwise its first vowel group after the first letter.

     SlCore.parse(text)            '  rec[ei]ve ' -> { word: 'receive', focus: 'ei', start: 3 } or null
     SlCore.text(entry)            the reverse: 'rec[ei]ve'
     SlCore.defaultFocus(word)     { focus, start } for a word the pack does not have
     SlCore.lookup(word)           the pack's row for the word: { word, grade, focus, pattern } or null
     SlCore.pick(pattern, grade, count, rng)
                                   `count` entries of one pattern: every word of the grade asked for
                                   first, then the nearest grade's, in a shuffled order (rng is
                                   Math.random on the page, seeded in the suite); grade 'mixed' takes
                                   from all three. { entries, fromGrade } (how many were the grade asked)
     SlCore.alphabetical(entries)  a copy, A to Z
     SlCore.scramble(word)         the letters in an order seeded by the word itself, so the same
                                   word always scrambles the same way, and never the word itself
                                   (a word whose letters are all one letter cannot be, and comes back
                                   as it is: SlCore.canScramble says which)
     SlCore.fillIn(entry)          the word with its focus letters as underscores, one per letter
     SlCore.hash(text)             FNV-1a, 32-bit */
(function (root) {
  'use strict';

  var MIN = 10, MAX = 20;

  function hash(text) {
    var h = 0x811c9dc5, s = String(text);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }

  /* The pack, by word. */
  var BY_WORD = null;
  function index() {
    if (BY_WORD) return BY_WORD;
    BY_WORD = Object.create(null);
    var W = root.SlWords;
    W.PATTERNS.forEach(function (p) {
      W.ROWS[p.key].forEach(function (r) { BY_WORD[r[0]] = { word: r[0], grade: r[1], focus: r[2], pattern: p.key }; });
    });
    return BY_WORD;
  }
  function lookup(word) { return index()[String(word || '').toLowerCase()] || null; }

  var VOWEL = /[aeiouy]/i;
  function defaultFocus(word) {
    var w = String(word || '');
    for (var i = 1; i < w.length; i++) {
      if (VOWEL.test(w[i])) {
        var j = i;
        while (j < w.length && VOWEL.test(w[j])) j++;
        return { focus: w.slice(i, j), start: i };
      }
    }
    // no vowel after the first letter: blank the middle letter (or the only one)
    var mid = Math.floor(w.length / 2);
    return { focus: w.slice(mid, mid + 1), start: mid };
  }

  /* One typed line into an entry. Letters, an apostrophe and a hyphen only; one bracketed run. */
  function parse(text) {
    var s = String(text == null ? '' : text).trim().replace(/\s+/g, '');
    if (!s) return null;
    var m = /^([A-Za-z'\-]*)\[([A-Za-z'\-]+)\]([A-Za-z'\-]*)$/.exec(s);
    if (m) {
      var word = m[1] + m[2] + m[3];
      if (word.length > 40) return null;
      return { word: word, focus: m[2], start: m[1].length };
    }
    if (!/^[A-Za-z'\-]{1,40}$/.test(s)) return null;
    var row = lookup(s);
    if (row && s.toLowerCase() === row.word) {
      return { word: s, focus: s.substr(s.toLowerCase().indexOf(row.focus), row.focus.length), start: s.toLowerCase().indexOf(row.focus) };
    }
    var d = defaultFocus(s);
    return { word: s, focus: d.focus, start: d.start };
  }

  function text(e) {
    return e.word.slice(0, e.start) + '[' + e.word.substr(e.start, e.focus.length) + ']' + e.word.slice(e.start + e.focus.length);
  }

  function fillIn(e) {
    return e.word.slice(0, e.start) + new Array(e.focus.length + 1).join('_') + e.word.slice(e.start + e.focus.length);
  }

  function shuffle(a, rng) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function canScramble(word) {
    var s = String(word || '');
    for (var i = 1; i < s.length; i++) if (s[i] !== s[0]) return true;
    return false;
  }

  function scramble(word) {
    var s = String(word || '');
    if (!canScramble(s)) return s;
    var base = hash(s.toLowerCase());
    for (var k = 0; k < 64; k++) {
      var out = shuffle(s.split(''), root.Rng.mulberry32(base + k)).join('');
      if (out !== s) return out;
    }
    // 64 shuffles that all gave the word back cannot happen for a word of two different
    // letters or more in practice; turn it by one so the promise still holds
    return s.slice(1) + s[0] !== s ? s.slice(1) + s[0] : s.slice(-1) + s.slice(0, -1);
  }

  function clampCount(n) {
    n = parseInt(n, 10);
    if (!isFinite(n)) n = 15;
    return Math.max(MIN, Math.min(MAX, n));
  }

  /* Grades in the order they fill a list: the one asked for, then the nearest. */
  var NEAR = { 6: [6, 7, 8], 7: [7, 6, 8], 8: [8, 7, 6] };

  function pick(pattern, grade, count, rng) {
    var rows = (root.SlWords.ROWS[pattern] || []).slice();
    rng = rng || Math.random;
    count = clampCount(count);
    var chosen = [], fromGrade = 0;
    if (grade === 'mixed' || !NEAR[grade]) {
      chosen = shuffle(rows, rng).slice(0, count);
      fromGrade = chosen.length;
    } else {
      NEAR[grade].forEach(function (g) {
        if (chosen.length >= count) return;
        var these = shuffle(rows.filter(function (r) { return r[1] === g; }), rng);
        these = these.slice(0, count - chosen.length);
        if (g === grade) fromGrade = these.length;
        chosen = chosen.concat(these);
      });
      chosen = shuffle(chosen, rng);
    }
    return {
      entries: chosen.map(function (r) { return { word: r[0], focus: r[2], start: r[0].indexOf(r[2]) }; }),
      fromGrade: fromGrade,
    };
  }

  function alphabetical(entries) {
    return entries.slice().sort(function (a, b) {
      var x = a.word.toLowerCase(), y = b.word.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }

  root.SlCore = {
    MIN: MIN, MAX: MAX, hash: hash, lookup: lookup, defaultFocus: defaultFocus, parse: parse, text: text,
    fillIn: fillIn, canScramble: canScramble, scramble: scramble, clampCount: clampCount, pick: pick,
    alphabetical: alphabetical,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SlCore;
})(typeof window !== 'undefined' ? window : globalThis);
