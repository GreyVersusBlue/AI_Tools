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
   Those are the PLAIN names. Any other foot that is unlike the pattern (a spondee
   or pyrrhic in an iambic line, in any place, the first and last foot included; an
   anapest opening an iambic line) is an EXCEPTION. When three quarters or more of
   the feet are the pattern (exceptions at most a quarter of the feet) the line is
   named "mostly ..."; with none it is named plainly; otherwise it is "mixed", and
   the reason says how many of its feet are alike. The opening trochee is not
   counted as an exception. In real verse the feet of one line need not be equally
   long, so a line is also read by its natural feet, each ending on its stress
   (x/ and xx/) or beginning with it (/x and /xx): an anapestic line may hold iambs,
   an iambic line anapests, a dactylic line trochees, a trochaic line dactyls, one
   foot in four at the most (the usual opening and ending aside). The same marks can be read two ways (/x/x/x/ is also a
   headless iambic line): the reading with the fewest exceptions and the most usual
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

  var NOTE = {
    feminine: 'It ends on an extra unstressed syllable (a feminine ending), which is still the same meter.',
    inversion: 'It opens with a trochee, a common variation in an iambic line.',
    catalectic: 'Its last foot lacks its unstressed syllable (catalexis), which is still the same meter.',
    cutShort: 'Its last foot is cut short, as dactylic lines often are.',
    iambOpen: 'It opens with an iamb in place of an anapest, which is common in anapestic lines.',
    anapestOpen: 'It opens with an anapest in place of an iamb, a common variation in an iambic line.'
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
              for (var pre = 0; pre <= (T.id === 'iamb' ? 1 : 0); pre++) {
                if (k === 1 && ((t0 && cat) || ext && (t0 || cat))) continue;
                if (pre && t0) continue;
                var len = k * L - t0 - cat;
                if (len < 1 || len + ext + pre !== n) continue;
                out.push(score(T, order, k, t0, cat, ext, marks, pre));
              }
            }
          }
        }
      }
    });
    return out;
  }

  function score(T, order, k, t0, cat, ext, marks, pre) {
    var L = T.pat.length, pos = 0, exceptions = 0, cost = 0, feet = [], notes = [], inverted = 0;
    var v = variation(T.id, t0, cat, ext);
    for (var f = 0; f < k; f++) {
      var from = f === 0 ? t0 : 0;
      var to = f === k - 1 ? L - cat : L;
      var ideal = T.pat.slice(from, to), got = marks.substr(pos, ideal.length + (f === 0 ? pre : 0));
      pos += got.length;
      if (f === 0 && pre) {
        exceptions++; cost += 1; notes.push(NOTE.anapestOpen);
        feet.push({ marks: got, name: got === 'xx/' ? 'anapest' : 'foot' });
        if (got !== 'xx/') cost += 1;
        continue;
      }
      var name = got.length === L ? (FOOT_NAMES[got] || 'foot') : 'part of a foot';
      if (got === ideal) { feet.push({ marks: got, name: got.length === L ? name : 'part of a foot' }); continue; }
      if (T.id === 'iamb' && f === 0 && t0 === 0 && got === '/x') { cost += 0.15; inverted = 1; notes.push(NOTE.inversion); feet.push({ marks: got, name: 'trochee' }); continue; }
      exceptions++; cost += 1;
      feet.push({ marks: got, name: name });
    }
    if (ext) {
      var tail = marks.substr(pos);
      feet.push({ marks: tail, name: 'extra syllable' });
      if (tail !== repeat('x', ext)) { exceptions++; cost += 1; }
    }
    if (!v.free) { exceptions++; cost += 1; } else { cost += v.cost; notes = notes.concat(v.notes); }
    // an amphibrachic reading is offered, not preferred, when the same marks are an anapestic line with an iamb opening and a feminine ending
    if (T.id === 'amphibrach') cost += 0.6;
    return { T: T, order: order, k: k, t0: t0, cat: cat, ext: ext, exceptions: exceptions, cost: cost, feet: feet, notes: notes, inverted: inverted,
      // a foot out of place in a three-syllable meter moves every foot after it, so only a line that fits all the way is named by one
      eligible: L === 2 || exceptions === 0,
      passes: exceptions === 0 || (L === 2 && exceptions / k <= MOSTLY) };
  }

  /* The natural feet: marks where every foot ends on its stress (x/, xx/) or begins with it (/x, /xx), whatever
     their lengths. The feet are certain there, so an exception does not move the feet after it. */
  function naturalReadings(marks) {
    var out = [], m;
    function add(id, got, extra) {
      var order = 0, T = null;
      TYPES.forEach(function (t, i) { if (t.id === id) { T = t; order = i; } });
      var k = got.length, ex = 0, cost = 0, notes = [], alike = 0, feet = [];
      got.forEach(function (g, f) {
        var free = false;
        if (g === T.pat) alike++;
        else if (id === 'anapest' && f === 0) { free = true; cost += 0.25; notes.push(NOTE.iambOpen); }
        else if (id === 'dactyl' && f === k - 1) { free = true; cost += 0.25 * (3 - g.length); notes.push(NOTE.cutShort); }
        else if (id === 'trochee' && f === k - 1 && g === '/') { free = true; cost += 0.25; notes.push(NOTE.catalectic); }
        if (g !== T.pat && !free) { ex++; cost += 1; if (id === 'iamb' && f === 0) notes.push(NOTE.anapestOpen); }
        feet.push({ marks: g, name: g.length > 1 ? FOOT_NAMES[g] : 'part of a foot' });
      });
      if (extra) { cost += 0.25; notes.push(NOTE.feminine); feet.push({ marks: extra, name: 'extra syllable' }); }
      if (k < 2 || k > MAX_FEET || alike * 2 < k) return;
      out.push({ T: T, order: order, k: k, exceptions: ex, cost: cost, feet: feet, notes: notes, inverted: 0, eligible: true, passes: ex / k <= MOSTLY });
    }
    if ((m = /^((?:xx?\/)+)(x?)$/.exec(marks))) {
      var rising = m[1].match(/xx?\//g);
      add('iamb', rising, m[2]); add('anapest', rising, m[2]);
    }
    if (/^(?:\/xx?)+\/?$/.test(marks)) {
      var falling = marks.match(/\/x{0,2}/g);
      add('trochee', falling, ''); add('dactyl', falling, '');
    }
    return out;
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
    var all = readings(marks).concat(naturalReadings(marks)), best = null, alt = null;
    all.forEach(function (r) {
      if (r.passes && (!best || better(r, best))) best = r;
    });
    if (!best && n > 17) {
      base.state = 'long';
      base.detail = 'This line is too long to name.';
      return base;
    }
    if (!best) {
      base.state = 'mixed'; base.label = 'mixed';
      // no numbers: where no pattern holds, the count of the feet is itself a matter of reading
      base.detail = 'No one foot holds for three quarters of the line, so it is "mixed".';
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
    base.detail = plain ? 'Every foot fits.' : best.exceptions + ' of its ' + best.k + (best.exceptions === 1 ? ' feet is' : ' feet are') + ' unlike the pattern' + (best.inverted ? ' (not counting the opening trochee)' : '') + ', so it is called "mostly".';
    return base;
  }

  /* The best division into feet: [{ marks, name }], or [] when the line has no name. */
  function feet(marks) { return name(marks).feet; }

  /* One sentence for a poem's lines: results is an array of name() results. */
  function summarize(results) {
    var total = results.length;
    if (!total) return '';
    var left = 0, tally = {}, mixed = 0, short = 0, long = 0, order = [];
    results.forEach(function (r) {
      if (r.state === 'incomplete' || r.state === 'empty') { left++; return; }
      if (r.state === 'short') { short++; return; }
      if (r.state === 'long') { long++; return; }
      var key = r.state === 'mixed' ? 'mixed' : r.label;
      if (key === 'mixed') { mixed++; return; }
      if (!tally[key]) { tally[key] = 0; order.push(key); }
      tally[key]++;
    });
    var marked = total - left;
    if (!marked) return 'No lines are fully marked yet.';
    var parts = order.map(function (k) { return tally[k] + ' ' + k; });
    if (mixed) parts.push(mixed + ' mixed');
    if (short) parts.push(short + ' too short to name');
    if (long) parts.push(long + ' too long to name');
    if (left) parts.push(left + ' still to mark');
    if (order.length === 1 && !mixed && !short && !long && !left) return 'All ' + total + (total === 1 ? ' line is ' : ' lines are ') + order[0] + '.';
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

  /* A cleaned entry from storage, or null. */
  function cleanEntry(e) {
    if (!Array.isArray(e) || !e.length || e.length > 150) return null;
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

  /* An entry with one syllable set. ch is '/', 'x' or '.'. Returns the new entry (null when nothing is marked).
     The marks of the OTHER words are kept exactly as stored, even those not shown now because their word's syllable
     count was changed: they come back when the count is put back. */
  function setMark(entry, words, wi, si, ch) {
    var w = words[wi];
    if (!w || si < 0 || si >= w.n) return entry || null;
    var cur = wordMarks(entry, words)[wi];
    var next = cur.slice(0, si) + ch + cur.slice(si + 1);
    var out = words.map(function (x, i) {
      var p = entry && entry[i];
      return [x.key, i === wi ? next : (p && p[0] === x.key ? p[1] : '')];
    });
    return clean(out);
  }
  function clean(out) {
    var any = false;
    out.forEach(function (p) { if (/[\/x]/.test(p[1])) any = true; else p[1] = ''; });
    return any ? out : null;
  }

  var WORD = /[A-Za-z0-9’']+(?:-[A-Za-z0-9’']+)*/g;
  /* The words of a poem as one text: [{ line, idx, start, text, key }], with `start` the offset in lines.join('\n'). */
  function tokens(lines) {
    var out = [], base = 0;
    lines.forEach(function (text, li) {
      var idx = 0, m;
      WORD.lastIndex = 0;
      while ((m = WORD.exec(text))) {
        out.push({ line: li, idx: idx++, start: base + m.index, text: m[0], key: global.PtSyllables.keyOf(m[0].replace(/-/g, '')) });
      }
      base += text.length + 1;
    });
    return out;
  }
  function commonPrefix(a, b) { var n = Math.min(a.length, b.length), i = 0; while (i < n && a.charAt(i) === b.charAt(i)) i++; return i; }
  function commonSuffix(a, b, max) { var n = Math.min(a.length, b.length, max), i = 0; while (i < n && a.charAt(a.length - 1 - i) === b.charAt(b.length - 1 - i)) i++; return i; }

  /* The marks of the edited poem. FOLLOW THE EDIT, never a match of equal words: what the edit left alone at the
     start of the text and at its end keeps its marks (moved by however much the text grew or shrank), and every
     word typed, pasted or changed in between has none. `cursor` is where the caret is after the edit (it says
     where the edit ended, which settles "rage rage" with one rage deleted); without it the unchanged start and
     end are taken as long as they can be. A word keeps its marks only if the same word stands in the same place
     in the new text (so "the" typed longer into "theater" is a new word). */
  function reconcile(oldLines, oldMarks, newLines, cursor, sel) {
    if (!oldMarks) return null;
    var O = oldLines.join('\n'), N = newLines.join('\n'), p, s;
    // the caret is asked only where the text alone cannot say what was changed ("rage rage" with one rage gone)
    p = commonPrefix(O, N); s = commonSuffix(O, N, 1e9);
    var least = Math.min(O.length, N.length);
    if (p + s > least && cursor != null && cursor >= 0 && cursor <= N.length && O.length >= N.length - cursor && O.slice(O.length - (N.length - cursor)) === N.slice(cursor)) {
      s = N.length - cursor;
      p = Math.min(commonPrefix(O, N), N.length - s, O.length - s);
    } else {
      s = Math.min(s, least - p);
    }
    // What was selected when the edit began was replaced, also where the new text happens to begin or end like it ("the
    // end" over "the night is dark"). A corrected copy of the same passage, alike in half of its length or more, is the
    // same passage: there the marks of what did not change stay.
    if (sel && sel.end > sel.start) {
      var tail = Math.max(0, O.length - sel.end), was = sel.end - sel.start, now = Math.max(0, N.length - (O.length - was));
      var same = Math.max(0, p - sel.start) + Math.max(0, s - tail);
      if (same * 2 < Math.max(was, now)) { p = Math.min(p, sel.start); s = Math.min(s, tail); }
    }
    var shift = N.length - O.length, newTok = {};
    tokens(newLines).forEach(function (t) { newTok[t.start] = t; });
    var out = newLines.map(function (line, li) { return tokens([line]).map(function (t) { return [t.key, '']; }); });
    var perLine = {};
    tokens(newLines).forEach(function (t) { (perLine[t.line] = perLine[t.line] || []).push(t); });
    var any = false;
    tokens(oldLines).forEach(function (o) {
      var e = o.start + o.text.length, ns;
      if (e <= p) ns = o.start; else if (o.start >= O.length - s) ns = o.start + shift; else return;
      var nt = newTok[ns], ent = oldMarks[o.line];
      if (!nt || nt.text !== o.text || !ent || !ent[o.idx] || ent[o.idx][0] !== o.key || !ent[o.idx][1]) return;
      out[nt.line][nt.idx] = [nt.key, ent[o.idx][1]]; any = true;
    });
    if (!any) return null;
    return out.map(function (e) { return e.some(function (x) { return x[1]; }) ? e : null; });
  }

  /* The marks of a poem after an UNDO or REDO in the text box: `now` is what following the edit left (as reconcile()
     returns), `then` the marks this text had when it was last read. Only a word that the undo brought back takes its
     old marks; a word that was there all along keeps what it has now, also when that is nothing. */
  function bringBack(oldLines, newLines, now, then, cursor) {
    if (!then) return now;
    var all = oldLines.map(function (line) { return tokens([line]).map(function (t) { return [t.key, '/']; }); });
    var stayed = reconcile(oldLines, all, newLines, cursor), any = false;
    var out = newLines.map(function (line, li) {
      return tokens([line]).map(function (t, i) {
        var kept = stayed && stayed[li] && stayed[li][i][1], from = kept ? now : then;
        var p = from && from[li] && from[li][i], m = p && p[0] === t.key ? p[1] : '';
        if (m) any = true;
        return [t.key, m];
      });
    });
    return any ? out.map(function (e) { return e.some(function (x) { return x[1]; }) ? e : null; }) : null;
  }

  /* The poem's marks as they were the last time its lines read exactly like this, for bringBack(). */
  function textMemo(cap) {
    var map = {}, order = [], max = cap || 120;
    function key(lines) { return lines.join('\n'); }
    return {
      remember: function (lines, marks) {
        var k = key(lines);
        if (!Object.prototype.hasOwnProperty.call(map, k)) { order.push(k); if (order.length > max) delete map[order.shift()]; }
        map[k] = marks ? JSON.stringify(marks) : null;
      },
      has: function (lines) { return Object.prototype.hasOwnProperty.call(map, key(lines)); },
      recall: function (lines) {
        var v = map[key(lines)];
        return v ? JSON.parse(v) : null;
      },
      clear: function () { map = {}; order = []; }
    };
  }

  global.PtMeter = {
    TYPES: TYPES.map(function (t) { return { id: t.id, adj: t.adj, pat: t.pat }; }),
    METERS: METERS.slice(),
    MAX_FEET: MAX_FEET,
    name: name,
    readings: function (m) { return readings(String(m)).map(function (r) { return { foot: r.T.id, k: r.k, exceptions: r.exceptions, eligible: r.eligible }; }); },
    feet: feet,
    summarize: summarize,
    footName: function (m) { return FOOT_NAMES[m] || ''; },
    cleanEntry: cleanEntry,
    wordMarks: wordMarks,
    setMark: setMark,
    reconcile: reconcile,
    bringBack: bringBack,
    textMemo: textMemo,
    tokens: tokens
  };
})(typeof window !== 'undefined' ? window : globalThis);
