/* ft-core.js — FtCore, the arithmetic of 092 Fluency Timing Sheet (E25).

   Pure: no DOM, no storage. The page and ft-core.test.mjs both call it.

     FtCore.words(text)          the passage's words: runs of non-space
                                 characters. A hyphenated word ("well-known"),
                                 a number ("1,200", "1850") and a word with its
                                 punctuation ("night.") are one word each, which
                                 is how a teacher counts along with a reader.
     FtCore.count(text)          words(text).length.
     FtCore.lines(text, perLine) the passage cut into lines of `perLine` words
                                 (default 10, 4 to 20), each { text, words,
                                 end }, where `end` is the running count at the
                                 end of that line. The last line may be short.
     FtCore.wcpm(attempted, errors, seconds)
                                 words correct per minute:
                                 (attempted - errors) / seconds * 60, rounded to
                                 a whole number; null when an input cannot be
                                 right (see clean()).
     FtCore.accuracy(attempted, errors)
                                 (attempted - errors) / attempted as a whole
                                 percentage; null when it cannot be worked out.
     FtCore.explain(attempted, errors, seconds)
                                 the two formulas in words, with the numbers in.
     FtCore.clean(attempted, errors, seconds, max)
                                 { ok, why } — why a set of inputs is refused:
                                 a count that is not a whole number, errors
                                 above the words read, seconds outside 1 to 300,
                                 a stopping point past the passage's end.

     FtCore.fromMarks(words, errorIdx, lastIdx, seconds)
                                 the numbers from a live reading (WE11): `words`
                                 is the passage's word list (or its text),
                                 `errorIdx` the 0-based words the teacher
                                 clicked as errors, `lastIdx` the 0-based last
                                 word read when time was up. attempted is
                                 lastIdx + 1; an error after the last word read
                                 (or outside the passage, or clicked twice) is
                                 not counted. { attempted, errors, wcpm,
                                 accuracy } through clean/wcpm/accuracy above,
                                 or null when there is no stop or the seconds
                                 are refused.

   There is no norms table and no "meets benchmark" verdict, on purpose (the
   spec's "Do not"): the teacher decides their own target. */
(function (root) {
  'use strict';

  var MIN_SECONDS = 1;
  var MAX_SECONDS = 300;
  var DEFAULT_PER_LINE = 10;

  function words(text) {
    var s = text === null || text === undefined ? '' : String(text);
    var out = s.split(/\s+/);
    return out.filter(function (w) { return w.length > 0; });
  }

  function count(text) { return words(text).length; }

  function perLineOf(perLine) {
    var n = perLine === null || perLine === undefined || perLine === '' ? NaN : Math.floor(Number(perLine));
    if (!isFinite(n)) return DEFAULT_PER_LINE;
    return Math.max(4, Math.min(20, n));
  }

  function lines(text, perLine) {
    var all = words(text);
    var per = perLineOf(perLine);
    var out = [];
    for (var i = 0; i < all.length; i += per) {
      var chunk = all.slice(i, i + per);
      out.push({ text: chunk.join(' '), words: chunk.length, end: i + chunk.length });
    }
    return out;
  }

  function isWhole(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }
  function num(v) {
    if (typeof v === 'number') return v;
    var s = v === null || v === undefined ? '' : String(v).trim();
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }

  /** Why these inputs cannot be scored, or { ok: true }. `max` is the
      passage's word count, when there is a passage; it is optional. */
  function clean(attempted, errors, seconds, max) {
    var a = num(attempted), e = num(errors), s = num(seconds);
    if (!isWhole(a) || a < 1) return { ok: false, why: 'Enter the stopping point: the number of words attempted, 1 or more.' };
    if (isWhole(max) && max > 0 && a > max) return { ok: false, why: 'The stopping point is past the end of the passage (' + max + ' words).' };
    if (!isWhole(e) || e < 0) return { ok: false, why: 'Enter the errors as a whole number, 0 or more.' };
    if (e > a) return { ok: false, why: 'There are more errors than words attempted.' };
    if (!isWhole(s) || s < MIN_SECONDS || s > MAX_SECONDS) return { ok: false, why: 'Enter the seconds as a whole number from ' + MIN_SECONDS + ' to ' + MAX_SECONDS + '.' };
    return { ok: true, attempted: a, errors: e, seconds: s };
  }

  function wcpm(attempted, errors, seconds) {
    var c = clean(attempted, errors, seconds);
    if (!c.ok) return null;
    return Math.round((c.attempted - c.errors) / c.seconds * 60);
  }

  function accuracy(attempted, errors) {
    var c = clean(attempted, errors, 60);
    if (!c.ok) return null;
    return Math.round((c.attempted - c.errors) / c.attempted * 100);
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function explain(attempted, errors, seconds) {
    var c = clean(attempted, errors, seconds);
    if (!c.ok) return '';
    var right = c.attempted - c.errors;
    return 'Words correct: ' + plural(c.attempted, 'word', 'words') + ' attempted minus ' + plural(c.errors, 'error', 'errors') +
      ' is ' + right + '. Words correct per minute: ' + right + ' divided by ' + plural(c.seconds, 'second', 'seconds') +
      ', times 60, is ' + wcpm(attempted, errors, seconds) + '. Accuracy: ' + right + ' divided by ' + c.attempted +
      ' is ' + accuracy(attempted, errors) + ' percent.';
  }

  function fromMarks(wordList, errorIdx, lastIdx, seconds) {
    var list = Array.isArray(wordList) ? wordList : words(wordList);
    var last = typeof lastIdx === 'number' ? lastIdx : NaN;
    if (!isWhole(last) || last < 0 || last >= list.length) return null;
    var seen = {}, errors = 0;
    (errorIdx || []).forEach(function (i) {
      if (isWhole(i) && i >= 0 && i <= last && !seen[i]) { seen[i] = true; errors++; }
    });
    var attempted = last + 1;
    var c = clean(attempted, errors, seconds, list.length);
    if (!c.ok) return null;
    return { attempted: attempted, errors: errors, wcpm: wcpm(attempted, errors, seconds), accuracy: accuracy(attempted, errors) };
  }

  root.FtCore = {
    words: words, count: count, lines: lines, wcpm: wcpm, accuracy: accuracy, explain: explain, clean: clean, fromMarks: fromMarks,
    perLineOf: perLineOf, MIN_SECONDS: MIN_SECONDS, MAX_SECONDS: MAX_SECONDS, DEFAULT_PER_LINE: DEFAULT_PER_LINE
  };
})(typeof window !== 'undefined' ? window : globalThis);
