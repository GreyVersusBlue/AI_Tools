// msrg-rhythm.js — 067's rhythm vocabulary (WG20): the note and rest values in sixteenth-note
// ticks, the meters, the generator, the counts and syllables, the drawn notation and the
// onset lists the "Which did I play?" mode compares. Pure: no DOM, no storage, no sound.
//
// A classic script that sets globalThis.MsrgRhythm (and module.exports under Node, for the
// tests). One tick is a sixteenth note. A measure is a list of value keys; each value is one
// "cell" that never crosses a beat, except the values that are whole beats long (half note,
// dotted half, dotted quarter + eighth), which only start on a beat.
//
//   4/4, 3/4, 2/4  simple time, a beat is a quarter note = 4 ticks
//   6/8            compound time, a beat is a dotted quarter = 6 ticks; the click is an eighth
//
// The four values the page always had (quarter, eighthPair, half, quarterRest) keep their
// keys, so an old saved record or link names the same values. Their generation draws one
// random number per choice, in the same order the old code did, so with the same random
// source an old pool in an old meter makes the same measures.
//
// Tests: Tools/music-sightreading-generator/test/rhythm.test.mjs (npm run test:music-rhythm).

(function (root) {
  'use strict';

  /* ---------------- meters ---------------- */
  var METERS = {
    '4':   { key: '4',   top: 4, bottom: 4, kind: 'simple',   beatTicks: 4, ticks: 16, clicks: 4, clickTicks: 4, accents: [0] },
    '3':   { key: '3',   top: 3, bottom: 4, kind: 'simple',   beatTicks: 4, ticks: 12, clicks: 3, clickTicks: 4, accents: [0] },
    '2':   { key: '2',   top: 2, bottom: 4, kind: 'simple',   beatTicks: 4, ticks: 8,  clicks: 2, clickTicks: 4, accents: [0] },
    '6-8': { key: '6-8', top: 6, bottom: 8, kind: 'compound', beatTicks: 6, ticks: 12, clicks: 6, clickTicks: 2, accents: [0, 3] }
  };
  var METER_ORDER = ['4', '3', '2', '6-8'];
  function meter(key) { return METERS[key] || METERS['4']; }
  function meterLabel(key) { var m = meter(key); return m.top + '/' + m.bottom; }

  /* ---------------- values ----------------
     events: { n: length in ticks, rest: 'quarter'|'eighth' (omit for a note),
               dot: true, hollow: true, flags: 0 | 1 | 2 (how many flags or beams it takes) } */
  var VALUES = {
    quarter:               { name: 'quarter note', meters: ['simple'], events: [{ n: 4, flags: 0 }] },
    eighthPair:            { name: 'eighth pair', meters: ['simple', 'compound'], events: [{ n: 2, flags: 1 }, { n: 2, flags: 1 }] },
    half:                  { name: 'half note', meters: ['simple'], events: [{ n: 8, flags: 0, hollow: true }] },
    quarterRest:           { name: 'quarter rest', meters: ['simple'], events: [{ n: 4, rest: 'quarter' }] },
    sixteenths4:           { name: 'four sixteenths', meters: ['simple'], events: [{ n: 1, flags: 2 }, { n: 1, flags: 2 }, { n: 1, flags: 2 }, { n: 1, flags: 2 }] },
    eighth2sixteenths:     { name: 'eighth and two sixteenths', meters: ['simple'], events: [{ n: 2, flags: 1 }, { n: 1, flags: 2 }, { n: 1, flags: 2 }] },
    sixteenths2eighth:     { name: 'two sixteenths and eighth', meters: ['simple'], events: [{ n: 1, flags: 2 }, { n: 1, flags: 2 }, { n: 2, flags: 1 }] },
    dottedEighthSixteenth: { name: 'dotted eighth and sixteenth', meters: ['simple'], events: [{ n: 3, flags: 1, dot: true }, { n: 1, flags: 2 }] },
    dottedQuarterEighth:   { name: 'dotted quarter and eighth', meters: ['simple'], events: [{ n: 6, flags: 0, dot: true }, { n: 2, flags: 1 }] },
    dottedHalf:            { name: 'dotted half note', meters: ['simple'], events: [{ n: 12, flags: 0, hollow: true, dot: true }] },
    dottedQuarter:         { name: 'dotted quarter note', meters: ['compound'], events: [{ n: 6, flags: 0, dot: true }] },
    eighths3:              { name: 'three eighths', meters: ['compound'], events: [{ n: 2, flags: 1 }, { n: 2, flags: 1 }, { n: 2, flags: 1 }] },
    quarterEighth:         { name: 'quarter and eighth', meters: ['compound'], events: [{ n: 4, flags: 0 }, { n: 2, flags: 1 }] },
    eighthRest:            { name: 'eighth rest', meters: ['compound'], events: [{ n: 2, rest: 'eighth' }] }
  };
  /* The order the pool checkboxes are in. The first four are the original ones, in the
     original order, and the pool is read in this order. */
  var ORDER = ['quarter', 'eighthPair', 'half', 'quarterRest',
    'sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth', 'dottedHalf',
    'dottedQuarter', 'eighths3', 'quarterEighth', 'eighthRest'];
  var OLD_VALUES = ['quarter', 'eighthPair', 'half', 'quarterRest'];
  Object.keys(VALUES).forEach(function (k) {
    var v = VALUES[k];
    v.key = k;
    v.ticks = v.events.reduce(function (s, e) { return s + e.n; }, 0);
  });
  var DEFAULT_VALUE = { simple: 'quarter', compound: 'dottedQuarter' };
  /* What a pool becomes when it is switched to 6/8 and has nothing that fits there. */
  var METER_DEFAULT_POOL = { simple: ['quarter', 'eighthPair', 'half'], compound: ['dottedQuarter', 'eighths3', 'quarterEighth'] };

  function valuesFor(meterKey) {
    var m = meter(meterKey);
    return ORDER.filter(function (k) { return VALUES[k].meters.indexOf(m.kind) !== -1 && VALUES[k].ticks <= m.ticks; });
  }
  function isOld(key) { return OLD_VALUES.indexOf(key) !== -1; }
  function allOld(measure) { return measure.every(isOld); }

  /* ---------------- generation ----------------
     A measure is built a beat at a time. At each beat the choices are: a value longer than
     a beat (it starts here and takes whole beats), or one way of filling this one beat
     exactly with the values that fit in it. A choice is only offered when the rest of the
     measure can still be filled, so no measure is ever short or long. Dotted half notes
     start only on beat 1. A beat made of nothing but eighth rests is never offered. */

  function longValue(c, beat) { return VALUES[c].ticks > beat; }

  /** Every way to fill exactly one beat from the short values, in pool order. */
  function beatTilings(pool, beat) {
    var shorts = pool.filter(function (c) { return !longValue(c, beat); });
    var out = [];
    (function walk(q, acc) {
      if (q === beat) { out.push(acc.slice()); return; }
      for (var i = 0; i < shorts.length; i++) {
        var c = shorts[i];
        if (q + VALUES[c].ticks <= beat) { acc.push(c); walk(q + VALUES[c].ticks, acc); acc.pop(); }
      }
    })(0, []);
    return out.filter(function (t) { return !t.every(function (c) { return c === 'eighthRest'; }); });
  }

  /** The options at the start of beat `b` of a measure `beats` long, as lists of values. */
  function optionsAt(pool, m, b, feasible, tilings) {
    var opts = [];
    var order = pool.slice();
    // Pool order, tilings and long values interleaved by the first value's place in the pool.
    var all = [];
    tilings.forEach(function (t) { all.push(t); });
    pool.forEach(function (c) {
      if (!longValue(c, m.beatTicks)) return;
      var n = VALUES[c].ticks / m.beatTicks;
      if (n !== Math.round(n)) return;
      if (c === 'dottedHalf' && b !== 0) return;
      if (b + n <= m.ticks / m.beatTicks) all.push([c]);
    });
    all.sort(function (x, y) { return order.indexOf(x[0]) - order.indexOf(y[0]); });
    all.forEach(function (t) {
      var n = t.reduce(function (s, c) { return s + VALUES[c].ticks; }, 0) / m.beatTicks;
      if (feasible[b + n]) opts.push(t);
    });
    return opts;
  }

  function planFor(pool, meterKey) {
    var m = meter(meterKey);
    var beats = m.ticks / m.beatTicks;
    var tilings = beatTilings(pool, m.beatTicks);
    var feasible = [];
    feasible[beats] = true;
    for (var b = beats - 1; b >= 0; b--) {
      feasible[b] = false;
      var opts = optionsAt(pool, m, b, feasible, tilings);
      feasible[b] = opts.length > 0;
    }
    return { m: m, beats: beats, tilings: tilings, feasible: feasible };
  }

  /** The pool the generator will really use for a meter: the values valid in that meter, in
   *  pool order, plus the plain default value when they cannot fill a measure alone. Also says
   *  which of them can never appear (`unused`), so the page does not offer a tick that does
   *  nothing without saying so. */
  function effectivePool(pool, meterKey) {
    var m = meter(meterKey);
    var valid = {};
    valuesFor(meterKey).forEach(function (k) { valid[k] = true; });
    var eff = ORDER.filter(function (k) { return valid[k] && (pool || []).indexOf(k) !== -1; });
    var added = [];
    if (!planFor(eff, meterKey).feasible[0]) {
      var d = DEFAULT_VALUE[m.kind];
      if (eff.indexOf(d) === -1) { eff = ORDER.filter(function (k) { return valid[k] && ((pool || []).indexOf(k) !== -1 || k === d); }); added.push(d); }
    }
    // Which values can occur: walk forward over the feasible choices.
    var plan = planFor(eff, meterKey);
    var used = {};
    var seen = [];
    (function visit(b) {
      if (seen[b]) return;
      seen[b] = true;
      if (b >= plan.beats) return;
      optionsAt(eff, plan.m, b, plan.feasible, plan.tilings).forEach(function (t) {
        t.forEach(function (c) { used[c] = true; });
        visit(b + t.reduce(function (s, c) { return s + VALUES[c].ticks; }, 0) / plan.m.beatTicks);
      });
    })(0);
    var unused = eff.filter(function (c) { return !used[c] && added.indexOf(c) === -1; });
    var asked = ORDER.filter(function (k) { return (pool || []).indexOf(k) !== -1 && !valid[k]; });
    return { pool: eff, added: added, unused: unused, outOfMeter: asked };
  }

  /** The generator the page always had, for the four original values in 4/4, 3/4 and 2/4:
   *  one random number per value, a quarter note when nothing fits. Kept as it was so those
   *  pools make what they always made. */
  var BEATS_OF = { quarter: 1, eighthPair: 1, half: 2, quarterRest: 1 };
  function legacyMeasure(beats, pool, rng) {
    var usable = pool.length ? pool : ['quarter'];
    var measure = [];
    var remaining = beats;
    while (remaining > 0) {
      var candidates = usable.filter(function (v) { return BEATS_OF[v] <= remaining; });
      if (!candidates.length) candidates = ['quarter'];
      var pick = candidates[Math.floor(rng() * candidates.length)];
      measure.push(pick);
      remaining -= BEATS_OF[pick];
    }
    return measure;
  }

  /** One measure for `meterKey` from `pool`, drawing from `rng` (default Math.random). */
  function generateMeasure(meterKey, pool, rng) {
    rng = rng || Math.random;
    var mm = meter(meterKey);
    var fits = valuesFor(meterKey);
    var mine = ORDER.filter(function (k) { return (pool || []).indexOf(k) !== -1 && fits.indexOf(k) !== -1; });
    if (mm.kind === 'simple' && mine.every(isOld)) return legacyMeasure(mm.ticks / mm.beatTicks, mine, rng);
    var eff = effectivePool(pool, meterKey).pool;
    var plan = planFor(eff, meterKey);
    var measure = [];
    var b = 0;
    while (b < plan.beats) {
      var opts = optionsAt(eff, plan.m, b, plan.feasible, plan.tilings);
      var pick = opts[Math.floor(rng() * opts.length)];
      pick.forEach(function (c) { measure.push(c); });
      b += pick.reduce(function (s, c) { return s + VALUES[c].ticks; }, 0) / plan.m.beatTicks;
    }
    return measure;
  }

  /** The tick each value of a measure starts at, and the sum. */
  function measureTicks(measure) { return measure.reduce(function (s, c) { return s + VALUES[c].ticks; }, 0); }

  /* ---------------- events: every note and rest of a measure ---------------- */
  function eventsOf(measure, meterKey) {
    var m = meter(meterKey);
    var out = [];
    var tick = 0;
    measure.forEach(function (c, ci) {
      VALUES[c].events.forEach(function (e, ei) {
        out.push({
          value: c, cell: ci, index: ei, tick: tick, ticks: e.n, rest: e.rest || null,
          dot: !!e.dot, hollow: !!e.hollow, flags: e.flags || 0,
          beat: Math.floor(tick / m.beatTicks)
        });
        tick += e.n;
      });
    });
    return out;
  }

  /** The sounding onsets (rests are silent) of several measures, as ticks from the start. */
  function onsets(measures, meterKey) {
    var m = meter(meterKey);
    var out = [];
    measures.forEach(function (measure, mi) {
      eventsOf(measure, meterKey).forEach(function (e) {
        if (!e.rest) out.push(mi * m.ticks + e.tick);
      });
    });
    return out;
  }

  /* ---------------- "Which did I play?": three patterns that sound different ----------------
     A listener hears when each sound starts, not what the note is called: a half note beside a
     quarter and a quarter rest is the same sound on a wood block, which has no length. So
     patterns are compared by their onset lists, and no two of the three are offered unless the
     onsets differ (by two or more, while there is room to choose; by one at the least). The
     three are made independently, put in a random order, and the answer is a random one of the
     three that has nothing to do with what they contain. Returns null when the pool cannot make
     three patterns that sound different (a lone quarter note, say). */
  function symmetricDifference(a, b) {
    var inA = {}, n = 0;
    a.forEach(function (t) { inA[t] = true; });
    var inB = {};
    b.forEach(function (t) { inB[t] = true; if (!inA[t]) n++; });
    a.forEach(function (t) { if (!inB[t]) n++; });
    return n;
  }
  function makeRound(meterKey, pool, count, rng) {
    rng = rng || Math.random;
    var made = [];
    for (var t = 0; t < 600 && made.length < 3; t++) {
      var strict = t < 400;
      var measures = [];
      for (var i = 0; i < count; i++) measures.push(generateMeasure(meterKey, pool, rng));
      var o = onsets(measures, meterKey);
      if (o.length < (strict ? 2 : 1)) continue;
      var apart = made.every(function (x) { return symmetricDifference(x.onsets, o) >= (strict ? 2 : 1); });
      if (apart) made.push({ measures: measures, onsets: o });
    }
    if (made.length < 3) return null;
    for (var k = made.length - 1; k > 0; k--) {
      var j = Math.floor(rng() * (k + 1));
      var tmp = made[k]; made[k] = made[j]; made[j] = tmp;
    }
    return { patterns: made.map(function (x) { return x.measures; }), answer: Math.floor(rng() * 3) };
  }

  /* ---------------- counts and syllables ----------------
     Counts: the count name of the tick a note starts on. Simple time 1 e & a 2 e & a ...;
     6/8 1 & a 2 & a. A note held through a beat number shows that number in brackets after
     its own ("1 (2)" for a half note). A rest shows its count in brackets, both modes. */
  function countName(tick, meterKey) {
    var m = meter(meterKey);
    var beat = Math.floor(tick / m.beatTicks) + 1;
    var pos = tick % m.beatTicks;
    if (m.kind === 'compound') return pos === 0 ? String(beat) : (pos === 2 ? '&' : (pos === 4 ? 'a' : '?'));
    return pos === 0 ? String(beat) : (pos === 1 ? 'e' : (pos === 2 ? '&' : 'a'));
  }
  function heldNumbers(e, meterKey) {
    var m = meter(meterKey);
    var held = [];
    for (var t = e.tick + 1; t < e.tick + e.ticks; t++) {
      if (t % m.beatTicks === 0) held.push(String(t / m.beatTicks + 1));
    }
    return held;
  }

  /* Kodaly style: ta = a beat, ti-ti = two eighths, ti-ka-ti-ka = four sixteenths, ta-a = a
     half note, ta-a-a = a dotted half, tam = a dotted quarter (tam-ti), tim = a dotted
     eighth (tim-ka). 6/8 by position in the beat, the Takadimi set: ta-ki-da. A rest is sh. */
  var SYL = {
    quarter: ['ta'], eighthPair: ['ti', 'ti'], half: ['ta-a'], dottedHalf: ['ta-a-a'],
    sixteenths4: ['ti', 'ka', 'ti', 'ka'], eighth2sixteenths: ['ti', 'ti', 'ka'], sixteenths2eighth: ['ti', 'ka', 'ti'],
    dottedEighthSixteenth: ['tim', 'ka'], dottedQuarterEighth: ['tam', 'ti'],
    dottedQuarter: ['ta'], eighths3: ['ta', 'ki', 'da'], quarterEighth: ['ta', 'da']
  };
  var COMPOUND_EIGHTH = ['ta', 'ki', 'da'];

  /** One label per event of the measure (rests included): mode 'counts' or 'syllables'. */
  function labels(measure, meterKey, mode) {
    var m = meter(meterKey);
    return eventsOf(measure, meterKey).map(function (e) {
      if (e.rest) return mode === 'syllables' ? 'sh' : '(' + countName(e.tick, meterKey) + ')';
      if (mode === 'syllables') {
        if (m.kind === 'compound' && e.value === 'eighthPair') return COMPOUND_EIGHTH[(e.tick % m.beatTicks) / 2];
        return SYL[e.value][e.index];
      }
      var held = heldNumbers(e, meterKey);
      return countName(e.tick, meterKey) + (held.length ? ' (' + held.join(' ') + ')' : '');
    });
  }
  function syllables(measure, meterKey, mode) { return labels(measure, meterKey, mode === 'syllables' ? 'syllables' : 'counts'); }

  /** The syllables of one value, joined: "ti-ka-ti-ka", for the checks and the help text. */
  function valueSyllables(key, meterKey) {
    return labels([key], meterKey, 'syllables').join('-');
  }

  /* ---------------- drawn notation ----------------
     A value is drawn into one SVG, viewBox height 200, stems up, the head 26 x 19 units. Its
     width follows its length: a note gets a slot of 60 + 18 units per tick (never under 78)
     with its head HEAD_X units in, so a long note is followed by a long space. Beams run
     across the stems of one value (a value never crosses a beat); a lone sixteenth in a group
     takes a short beam on the side of the note it is grouped with. */
  var HEAD_X = 40;
  var HEAD_RX = 26, HEAD_RY = 19, HEAD_Y = 150;
  var STEM_TOP = 28, STEM_W = 7, STEM_DX = 22;       // stem left edge = head x + 22
  var BEAM_H = 17, BEAM_Y = [28, 57];
  var STUB = 38;

  function slotWidth(n) { return Math.max(78, 60 + 18 * n); }

  function layout(key) {
    var v = VALUES[key];
    var x = 0;
    var evs = v.events.map(function (e, i) {
      var w = slotWidth(e.n);
      // a lone flagged note (no flagged neighbour to beam to) needs room for its flag to the right of the stem
      var near = function (k) { var o = v.events[k]; return o && !o.rest && o.flags >= 1; };
      if (!e.rest && e.flags >= 1 && !near(i - 1) && !near(i + 1)) w = Math.max(w, HEAD_X + STEM_DX + STEM_W + 44);
      var o = { e: e, i: i, x: x, w: w, cx: x + HEAD_X };
      x += w;
      return o;
    });
    return { width: x, events: evs };
  }

  function head(cx, hollow) {
    var t = 'cx="' + cx + '" cy="' + HEAD_Y + '" rx="' + HEAD_RX + '" ry="' + HEAD_RY + '" transform="rotate(-20 ' + cx + ' ' + HEAD_Y + ')"';
    return hollow
      ? '<ellipse ' + t + ' fill="none" stroke="currentColor" stroke-width="9"></ellipse>'
      : '<ellipse ' + t + ' fill="currentColor"></ellipse>';
  }
  function rect(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="currentColor"></rect>'; }
  function flag(sx, y) {
    // One flag hanging from the stem top to the right: a curved wedge.
    return '<path d="M' + sx + ' ' + y + ' C' + (sx + 8) + ' ' + (y + 24) + ' ' + (sx + 46) + ' ' + (y + 34) + ' ' + (sx + 38) + ' ' + (y + 86) +
      ' C' + (sx + 34) + ' ' + (y + 60) + ' ' + (sx + 14) + ' ' + (y + 46) + ' ' + sx + ' ' + (y + 40) + ' Z" fill="currentColor"></path>';
  }
  function quarterRestPath(cx) {
    var dx = cx - 45;
    return '<path d="M' + (26 + dx) + ' 34 L' + (60 + dx) + ' 78 L' + (28 + dx) + ' 112 L' + (64 + dx) + ' 150" fill="none" stroke="currentColor" stroke-width="11" stroke-linejoin="miter"></path>' +
      '<path d="M' + (64 + dx) + ' 150 c-17 -10 -35 -1 -30 18 c-1 -14 15 -18 27 -7 z" fill="currentColor"></path>';
  }
  function eighthRestPath(cx) {
    // A slanted stroke with a ball and a curl at its top, centred on the line at y = 100.
    var x0 = cx - 6;
    return '<path d="M' + (x0 + 30) + ' 58 L' + (x0 - 10) + ' 148" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="butt"></path>' +
      '<circle cx="' + (x0 - 8) + '" cy="70" r="15" fill="currentColor"></circle>' +
      '<path d="M' + (x0 + 2) + ' 82 C' + (x0 + 14) + ' 92 ' + (x0 + 26) + ' 80 ' + (x0 + 33) + ' 60" fill="none" stroke="currentColor" stroke-width="9"></path>';
  }

  /** The drawn picture of one value: { svg, width, heads: [x of each event's head] }. */
  function cellSvg(key) {
    var v = VALUES[key];
    var L = layout(key);
    var parts = [];
    var beamable = L.events.map(function (o) { return !o.e.rest && o.e.flags >= 1; });
    // Group consecutive beamable notes; a group of two or more is beamed.
    var groups = [];
    L.events.forEach(function (o, i) {
      if (!beamable[i]) return;
      var g = groups.length ? groups[groups.length - 1] : null;
      if (g && g[g.length - 1] === i - 1) g.push(i); else groups.push([i]);
    });
    var inBeam = {};
    groups.forEach(function (g) { if (g.length > 1) g.forEach(function (i) { inBeam[i] = g; }); });

    L.events.forEach(function (o, i) {
      var e = o.e;
      if (e.rest === 'quarter') { parts.push(quarterRestPath(o.cx)); return; }
      if (e.rest === 'eighth') { parts.push(eighthRestPath(o.cx)); return; }
      parts.push(head(o.cx, e.hollow));
      var stemX = o.cx + STEM_DX;
      if (e.n >= 1) parts.push(rect(stemX, STEM_TOP, STEM_W, HEAD_Y + 2 - STEM_TOP));
      if (e.dot) parts.push('<circle cx="' + (o.cx + 47) + '" cy="' + (HEAD_Y - 6) + '" r="8" fill="currentColor"></circle>');
      if (!inBeam[i]) {
        if (e.flags >= 1) parts.push(flag(stemX + STEM_W, STEM_TOP));
        if (e.flags >= 2) parts.push(flag(stemX + STEM_W, STEM_TOP + 26));
      }
    });
    groups.forEach(function (g) {
      if (g.length < 2) return;
      var first = L.events[g[0]], last = L.events[g[g.length - 1]];
      var x0 = first.cx + STEM_DX, x1 = last.cx + STEM_DX + STEM_W;
      parts.push(rect(x0, BEAM_Y[0], x1 - x0, BEAM_H));
      // Second beams: a run of two or more sixteenths is joined; a lone one takes a stub
      // pointing at the note it is grouped with (left when it follows one, else right).
      var run = [];
      var flush = function () {
        if (run.length >= 2) {
          var a = L.events[run[0]], b = L.events[run[run.length - 1]];
          parts.push(rect(a.cx + STEM_DX, BEAM_Y[1], b.cx + STEM_DX + STEM_W - (a.cx + STEM_DX), BEAM_H));
        } else if (run.length === 1) {
          var o = L.events[run[0]];
          var pos = g.indexOf(run[0]);
          var sx = o.cx + STEM_DX;
          if (pos > 0) parts.push(rect(sx - STUB, BEAM_Y[1], STUB + STEM_W, BEAM_H));
          else parts.push(rect(sx, BEAM_Y[1], STUB + STEM_W, BEAM_H));
        }
        run = [];
      };
      g.forEach(function (i) {
        if (L.events[i].e.flags >= 2) run.push(i); else flush();
      });
      flush();
    });
    var svg = '<svg viewBox="0 0 ' + L.width + ' 200" role="img" aria-label="' + v.name + '">' + parts.join('') + '</svg>';
    return { svg: svg, width: L.width, heads: L.events.map(function (o) { return o.cx; }), slots: L.events.map(function (o) { return { x: o.x, w: o.w, cx: o.cx }; }) };
  }

  /** The rest of the API the page and the tests use for the whole measure. */
  function measureLayout(measure) {
    var x = 0;
    var cells = measure.map(function (c) {
      var d = cellSvg(c);
      var o = { value: c, svg: d.svg, width: d.width, heads: d.heads, x: x };
      x += d.width;
      return o;
    });
    return { cells: cells, width: x };
  }

  var api = {
    METERS: METERS, METER_ORDER: METER_ORDER, VALUES: VALUES, ORDER: ORDER, OLD_VALUES: OLD_VALUES,
    METER_DEFAULT_POOL: METER_DEFAULT_POOL,
    meter: meter, meterLabel: meterLabel, valuesFor: valuesFor, isOld: isOld, allOld: allOld,
    effectivePool: effectivePool, generateMeasure: generateMeasure, measureTicks: measureTicks,
    eventsOf: eventsOf, onsets: onsets, makeRound: makeRound, symmetricDifference: symmetricDifference,
    countName: countName, labels: labels, syllables: syllables, valueSyllables: valueSyllables,
    cellSvg: cellSvg, measureLayout: measureLayout, slotWidth: slotWidth,
    HEAD_X: HEAD_X
  };
  root.MsrgRhythm = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
