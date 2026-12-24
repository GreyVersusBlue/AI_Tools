/* pt-meter.js — scansion for 112 Poetry Toolkit (WE14, AI-484).
   Publishes window.PtMeter. Plain global script, no dependencies, so the Node
   suite runs it in a vm. PtModel (pt-model.js) holds the saved marks; this file
   only reads them and names the meter.

   THE TOOL NEVER GUESSES A STRESS. English stress depends on the reader and on
   the sentence, and there is no dictionary here, so every mark is the teacher's.
   Marks are a string, one character per syllable:
       '/'  stressed        'x'  unstressed        '.'  not marked yet
   A line with a '.' in it gets no name, only how many syllables are left to mark.
   The tool never says a line is wrong: it says what the marks scan as.

   NAMING. A line is read against five feet (iamb x/, trochee /x, anapest xx/,
   dactyl /xx, amphibrach x/x), 1 to 8 feet long, in every way a handbook allows
   a line to differ from the bare pattern:
     iambic     an extra unstressed syllable at the end (a feminine ending) is
                still iambic; a first foot that is a trochee is still iambic
     trochaic   the last foot may lack its unstressed syllable (catalexis):
                /x/x/x/ is trochaic tetrameter
     anapestic  the first foot may be an iamb (x/ xx/ xx/); a feminine ending
     dactylic   the last foot may be cut short, to /x or to /
   Any other short foot, or an unusual cut, is an EXCEPTION. The line is named
   plainly when it has none; "mostly" when its only exceptions are same-length
   substitutions inside the line (not its first or last foot, see SUBS) and they,
   with an opening trochee if there is one, are at most a quarter of the feet; "mixed" otherwise, rather than a wrong name. The same marks can be read two ways (/x/x/x/ is also a headless
   iambic line): the reading with the fewest exceptions and the most usual
   variations wins, ties go to the older name in the list above, and `alt` says
   when a second reading is nearly as good. Spondees (//) and pyrrhics (xx) are
   named as feet inside a line, never as a line's meter.

   name(marks) -> {
     state    'empty' | 'short' | 'incomplete' | 'named' | 'mostly' | 'mixed' | 'long'
     label    'iambic pentameter' when named, 'mostly iambic pentameter',
              'mixed'; '' when the line has no name yet
     foot     'iamb' ..., count  the feet, regular  true when named with no exceptions
     feet     [{ marks, name }] the winning division into feet
     notes    plain sentences about variations ("an extra unstressed syllable ...")
     alt      another reading's label, or null
     left     syllables still to mark (incomplete), n the line's syllables
     detail   a sentence for the page
   } */
(function (global) {
  'use strict';

  var TYPES = [
    { id: 'iamb', adj: 'iambic', pat: 'x/' },
    { id: 'trochee', adj: 'trochaic', pat: '/x' },
    { id: 'anapest', adj: 'anapestic', pat: 'xx/' },
    { id: 'dactyl', adj: 'dactylic', pat: '/xx' },
    { id: 'amphibrach', adj: 'amphibrachic', pat: 'x/x' }
  ];
  var FOOT_NAMES = {
    'x/': 'iamb', '/x': 'trochee', 'xx': 'pyrrhic', '//': 'spondee',
    'xx/': 'anapest', '/xx': 'dactyl', 'x/x': 'amphibrach', '/x/': 'cretic',
    'x//': 'bacchius', '//x': 'antibacchius', '///': 'molossus', 'xxx': 'tribrach'
  };
  var METERS = ['', 'monometer', 'dimeter', 'trimeter', 'tetrameter', 'pentameter', 'hexameter', 'heptameter', 'octameter'];
  var MAX_FEET = 8;
  var MOSTLY = 0.25;     // exceptions / feet at or under this: "mostly"

  /* The substitutions a line may carry and still be called "mostly" that meter: a foot of the same length that is
     not the first or last of the line. Anything else (a different foot at either end, a three-syllable meter with
     a foot out of place) makes the line "mixed" rather than risk a wrong name. */
  var SUBS = { iamb: { '/x': 1, 'xx': 1, '//': 1 }, trochee: { 'x/': 1, 'xx': 1, '//': 1 } };

  var NOTE = {
    feminine: 'It ends on an extra unstressed syllable (a feminine ending), which is still the same meter.',
    inversion: 'It opens with a trochee, a common variation in an iambic line.',
    catalectic: 'Its last foot lacks its unstressed syllable (catalexis), which is still the same meter.',
    cutShort: 'Its last foot is cut short, as dactylic lines often are.',
    iambOpen: 'It opens with an iamb in place of an anapest, which is common in anapestic lines.'
  };

  function repeat(s, n) { var o = ''; for (var i = 0; i < n; i++) o += s; return o; }

  /* How a (type, head cut, tail cut, extra) combination differs from the bare pattern:
     { free, cost, notes[] } where free is false for an unusual cut (it counts as an exception). */
  function variation(id, t0, cat, ext) {
    var cost = 0, notes = [], free = true;
    function usual(c, note) { cost += c; if (note) notes.push(note); }
    function unusual() { free = false; }
    if (id === 'iamb') {
      if (t0) unusual();
      if (cat) unusual();
      if (ext === 1) usual(0.25, NOTE.feminine); else if (ext) unusual();
    } else if (id === 'trochee') {
      if (t0) unusual();
      if (cat === 1) usual(0.25, NOTE.catalectic); else if (cat) unusual();
      if (ext) unusual();
    } else if (id === 'anapest') {
      if (t0 === 1) usual(0.25, NOTE.iambOpen); else if (t0) unusual();
      if (cat) unusual();
      if (ext === 1) usual(0.25, NOTE.feminine); else if (ext) unusual();
    } else if (id === 'dactyl') {
      if (t0) unusual();
      if (cat) usual(0.25 * cat, NOTE.cutShort);
      if (ext) unusual();
    } else {
      if (t0 || cat || ext) unusual();
    }
    return { free: free, cost: cost, notes: notes };
  }

  /* Every reading of the marks as T repeated k times with the cuts, the ones whose length is the line's. */
  function readings(marks) {
    var n = marks.length, out = [];
    TYPES.forEach(function (T, order) {
      var L = T.pat.length;
      for (var k = 1; k <= MAX_FEET; k++) {
        for (var t0 = 0; t0 < L; t0++) {
          for (var cat = 0; cat < L; cat++) {
            for (var ext = 0; ext <= 1; ext++) {
              if (k === 1 && ((t0 && cat) || ext && (t0 || cat))) continue;
              var len = k * L - t0 - cat;
              if (len < 1 || len + ext !== n) continue;
              out.push(score(T, order, k, t0, cat, ext, marks));
            }
          }
        }
      }
    });
    return out;
  }

  function score(T, order, k, t0, cat, ext, marks) {
    var L = T.pat.length, pos = 0, exceptions = 0, cost = 0, feet = [], notes = [], bad = false, inverted = 0;
    var v = variation(T.id, t0, cat, ext);
    for (var f = 0; f < k; f++) {
      var from = f === 0 ? t0 : 0;
      var to = f === k - 1 ? L - cat : L;
      var ideal = T.pat.slice(from, to), got = marks.substr(pos, ideal.length);
      pos += ideal.length;
      var name = got.length === L ? (FOOT_NAMES[got] || 'foot') : 'part of a foot';
      if (got === ideal) { feet.push({ marks: got, name: got.length === L ? name : 'part of a foot' }); continue; }
      if (T.id === 'iamb' && f === 0 && t0 === 0 && got === '/x') { cost += 0.15; inverted = 1; notes.push(NOTE.inversion); feet.push({ marks: got, name: 'trochee' }); continue; }
      exceptions++; cost += 1;
      if (!(SUBS[T.id] && SUBS[T.id][got] && f > 0 && f < k - 1)) bad = true;
      feet.push({ marks: got, name: name });
    }
    if (ext) {
      var tail = marks.substr(pos);
      feet.push({ marks: tail, name: 'extra syllable' });
      if (tail !== repeat('x', ext)) { exceptions++; cost += 1; bad = true; }
    }
    if (!v.free) { exceptions++; cost += 1; bad = true; } else { cost += v.cost; notes = notes.concat(v.notes); }
    return { T: T, order: order, k: k, t0: t0, cat: cat, ext: ext, exceptions: exceptions, cost: cost, feet: feet, notes: notes, passes: exceptions === 0 || (!bad && (exceptions + inverted) / k <= MOSTLY) };
  }

  function labelOf(r) { return r.T.adj + ' ' + METERS[r.k]; }

  function better(a, b) { return a.cost < b.cost - 1e-9 || (Math.abs(a.cost - b.cost) < 1e-9 && a.order < b.order); }

  /* The name of a line of marks ('x/x/' ...). */
  function name(marks) {
    marks = String(marks == null ? '' : marks);
    var n = marks.length;
    var base = { state: 'empty', label: '', foot: '', count: 0, regular: false, feet: [], notes: [], alt: null, left: 0, n: n, detail: '' };
    if (!n) { base.detail = 'No syllables yet.'; return base; }
    var left = (marks.match(/\./g) || []).length;
    if (left) {
      base.state = 'incomplete'; base.left = left;
      base.detail = left + (left === 1 ? ' syllable' : ' syllables') + ' left to mark before this line has a name.';
      return base;
    }
    if (n === 1) { base.state = 'short'; base.detail = 'One syllable is too short to name a meter.'; return base; }
    var all = readings(marks), best = null, alt = null, fallback = null;
    all.forEach(function (r) {
      if (!fallback || better(r, fallback)) fallback = r;
      if (r.passes && (!best || better(r, best))) best = r;
    });
    if (!best && n > 17) {
      base.state = 'long';
      base.detail = 'This line is too long to name here (more than eight feet of two syllables), so it has no name.';
      return base;
    }
    if (!best) {
      base.state = 'mixed'; base.label = 'mixed';
      if (fallback) base.detail = 'No one foot makes up at least three quarters of this line, so it is not given one name. Closest: ' + labelOf(fallback) + ' with ' + fallback.exceptions + ' of ' + fallback.k + ' feet unlike it.';
      else base.detail = 'No one foot makes up at least three quarters of this line, so it is not given one name.';
      return base;
    }
    if (n >= 4) all.forEach(function (r) {
      if (r.passes && r.T.id !== best.T.id && r.cost <= best.cost + 0.5 && (!alt || better(r, alt))) alt = r;
    });
    var plain = best.exceptions === 0;
    base.state = plain ? 'named' : 'mostly';
    base.foot = best.T.id; base.count = best.k; base.regular = plain;
    base.label = (plain ? '' : 'mostly ') + labelOf(best);
    base.feet = best.feet; base.notes = best.notes.filter(function (s, i, a) { return a.indexOf(s) === i; });
    base.alt = alt ? labelOf(alt) : null;
    base.detail = plain ? 'Every foot fits.' : best.exceptions + ' of ' + best.k + (best.exceptions === 1 ? ' foot is' : ' feet are') + ' unlike the pattern, so it is called "mostly".';
    return base;
  }

  /* The best division into feet: [{ marks, name }], or [] when the line has no name. */
  function feet(marks) { return name(marks).feet; }

  /* One sentence for a poem's lines: results is an array of name() results. */
  function summarize(results) {
    var total = results.length;
    if (!total) return '';
    var left = 0, tally = {}, mixed = 0, order = [];
    results.forEach(function (r) {
      if (r.state === 'incomplete' || r.state === 'empty') { left++; return; }
      if (r.state === 'short' || r.state === 'long') { mixed++; return; }
      var key = r.state === 'mixed' ? 'mixed' : r.label;
      if (key === 'mixed') { mixed++; return; }
      if (!tally[key]) { tally[key] = 0; order.push(key); }
      tally[key]++;
    });
    var marked = total - left;
    if (!marked) return 'No lines are fully marked yet.';
    var parts = order.map(function (k) { return tally[k] + ' ' + k; });
    if (mixed) parts.push(mixed + ' mixed or too short to name');
    if (left) parts.push(left + ' still to mark');
    if (order.length === 1 && !mixed && !left) return 'All ' + total + (total === 1 ? ' line is ' : ' lines are ') + order[0] + '.';
    return parts.join(', ') + '.';
  }

  /* ---- marks as stored with a poem ------------------------------------------------
     A poem's `stresses` is an array parallel to its `lines`: null for a line with no
     marks, else an array with one [key, marks] pair for each word of the line, `key`
     the word in lower case (PtSyllables.keyOf) and `marks` a string like 'x/' with one
     character per syllable, or '' when that word is not marked. Marks are read back
     only when the word at that place still has that key AND that many syllables, so a
     changed count simply shows the word unmarked (and brings the marks back if the
     count is put back). */
  var MARK = /^[\/x.]{0,12}$/;

  function keysOf(text) {
    var S = global.PtSyllables;
    return S.splitWords(text).map(function (t) { return S.keyOf(t.replace(/-/g, '')); });
  }

  /* A cleaned entry from storage, or null. */
  function cleanEntry(e) {
    if (!Array.isArray(e) || !e.length || e.length > 60) return null;
    var out = [], any = false;
    for (var i = 0; i < e.length; i++) {
      var p = e[i];
      if (!Array.isArray(p) || typeof p[0] !== 'string' || p[0].length > 60) return null;
      var m = typeof p[1] === 'string' && MARK.test(p[1]) ? p[1] : '';
      if (/[\/x]/.test(m)) any = true; else m = '';
      out.push([p[0], m]);
    }
    return any ? out : null;
  }

  /* The marks of the words of one line: for each word a string of n characters. */
  function wordMarks(entry, words) {
    return words.map(function (w, i) {
      var p = entry && entry[i];
      return p && p[0] === w.key && p[1] && p[1].length === w.n ? p[1] : repeat('.', w.n);
    });
  }

  /* An entry with one syllable set. ch is '/', 'x' or '.'. Returns the new entry (null when nothing is marked). */
  function setMark(entry, words, wi, si, ch) {
    var cur = wordMarks(entry, words);
    var w = cur[wi];
    if (w === undefined || si < 0 || si >= w.length) return entry || null;
    cur[wi] = w.slice(0, si) + ch + w.slice(si + 1);
    return build(words, cur);
  }

  function build(words, marks) {
    var out = [], any = false;
    words.forEach(function (w, i) {
      var m = marks[i] || '';
      if (/[\/x]/.test(m)) any = true; else m = '';
      out.push([w.key, m]);
    });
    return any ? out : null;
  }

  /* Longest common subsequence of two key lists: pairs [i, j]. */
  function lcs(a, b, eq) {
    var dp = [], i, j;
    for (i = 0; i <= a.length; i++) { dp.push([]); for (j = 0; j <= b.length; j++) dp[i].push(0); }
    for (i = a.length - 1; i >= 0; i--) for (j = b.length - 1; j >= 0; j--)
      dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var pairs = []; i = 0; j = 0;
    while (i < a.length && j < b.length) {
      if (eq(a[i], b[j])) { pairs.push([i, j]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    return pairs;
  }

  /* Carry the marks of an old line over to its edited text: the words that are still there keep theirs
     (matched in order by key), a changed or new word has none. Lines that share less than half their
     words are different lines and carry nothing. */
  function carry(oldEntry, oldText, newText) {
    if (!oldEntry) return null;
    var ok = keysOf(oldText), nk = keysOf(newText);
    var pairs = lcs(ok, nk, function (x, y) { return x === y; });
    if (!pairs.length || pairs.length * 2 < Math.min(ok.length, nk.length)) return null;
    var out = nk.map(function (k) { return [k, '']; }), any = false;
    pairs.forEach(function (p) {
      var o = oldEntry[p[0]];
      if (o && o[0] === ok[p[0]] && o[1]) { out[p[1]] = [nk[p[1]], o[1]]; any = true; }
    });
    return any ? out : null;
  }

  /* The marks of the edited poem. oldLines/oldMarks belong together; newLines is the new text. Whole
     lines that did not change keep their marks wherever they moved to; the lines in between that were
     edited keep the marks of their unchanged words. */
  function reconcile(oldLines, oldMarks, newLines) {
    oldMarks = oldMarks || [];
    var same = lcs(oldLines.map(trim), newLines.map(trim), function (x, y) { return x === y; });
    var out = newLines.map(function () { return null; });
    var prevO = 0, prevN = 0;
    function gap(oa, ob, na, nb) {
      for (var j = na; j < nb; j++) {
        if (!newLines[j].trim()) continue;
        var best = null, bestLen = -1;
        for (var i = oa; i < ob; i++) {
          if (!oldMarks[i]) continue;
          var c = carry(oldMarks[i], oldLines[i], newLines[j]);
          var len = c ? c.reduce(function (s, p) { return s + (p[1] ? 1 : 0); }, 0) : 0;
          if (c && len > bestLen) { best = c; bestLen = len; }
        }
        out[j] = best;
      }
    }
    same.forEach(function (p) {
      gap(prevO, p[0], prevN, p[1]);
      out[p[1]] = oldMarks[p[0]] || null;
      prevO = p[0] + 1; prevN = p[1] + 1;
    });
    gap(prevO, oldLines.length, prevN, newLines.length);
    return out.some(Boolean) ? out : null;
  }
  function trim(s) { return String(s).trim(); }

  global.PtMeter = {
    TYPES: TYPES.map(function (t) { return { id: t.id, adj: t.adj, pat: t.pat }; }),
    METERS: METERS.slice(),
    MAX_FEET: MAX_FEET,
    name: name,
    feet: feet,
    summarize: summarize,
    footName: function (m) { return FOOT_NAMES[m] || ''; },
    cleanEntry: cleanEntry,
    wordMarks: wordMarks,
    setMark: setMark,
    build: build,
    reconcile: reconcile,
    carry: carry
  };
})(typeof window !== 'undefined' ? window : globalThis);
