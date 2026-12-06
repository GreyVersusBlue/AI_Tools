/* td-core.js — 122 Tape Diagram Builder's model and arithmetic. `TapeModel`, pure:
   no DOM, no storage. (M20, AI-192, 2026-12-05.)

   A diagram is
     { v: 1, problem, money, showTotal,
       tapes: [{ label, segments: [{ units: n } | { fixed: 'text' }, + label, shade ] }],
       total: { tape: -1 (every tape) | i, label, where: 'above' | 'below' },
       known: { where: 'total' } | { where: 'segment', tape, seg }, + value: 'text' }
   A segment is either `units: n` (n equal units, a whole number, 1..24) or `fixed: v`
   (a stated amount, typed text that reads as a number). One known amount pins the
   diagram: the total, or one segment's value.

   solve(model) works every value out as an exact rational { n, d } (d > 0, reduced):
     unit = (known - the fixed amounts inside the known) / (the units inside the known)
   and says why not when it cannot (no known amount, a known with no units in it, a
   fixed amount that is not a number). Never a float: text(q) writes a rational as an
   integer, a terminating decimal or a fraction ("4/3", never "1.33").

   Dividers. A divider sits between two neighbouring unit segments of one tape;
   moveDivider() moves it by whole units, never leaving a segment under one unit, so
   a boundary is always on a unit edge. */
(function (root) {
  'use strict';

  var MAX_UNITS = 24;       // units on one tape
  var MAX_TAPES = 4;
  var MAX_SEGMENTS = 8;     // parts on one tape
  var SHADES = 6;           // 0 = no shading, 1..6 = the palette

  /* ---------- rationals ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function q(n, d) {
    if (d === undefined) d = 1;
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error('bad rational');
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return { n: n / g, d: d / g };
  }
  function add(a, b) { return q(a.n * b.d + b.n * a.d, a.d * b.d); }
  function sub(a, b) { return q(a.n * b.d - b.n * a.d, a.d * b.d); }
  function mul(a, b) { return q(a.n * b.n, a.d * b.d); }
  function div(a, b) { if (b.n === 0) throw new Error('divide by zero'); return q(a.n * b.d, a.d * b.n); }
  function eqQ(a, b) { return a.n === b.n && a.d === b.d; }
  var ZERO = { n: 0, d: 1 };

  /** Reads "40", "-3", "2.5", "3/4", "1 1/2", "$1,200", "35%" (as 35) into a rational, or null. */
  function parse(s) {
    if (typeof s === 'number') s = String(s);
    if (typeof s !== 'string') return null;
    var t = s.trim().replace(/[$,\s%]+$/g, '').replace(/^\$/, '').replace(/,/g, '').trim();
    var neg = false;
    if (/^[-−]/.test(t)) { neg = true; t = t.slice(1).trim().replace(/^\$/, ''); }
    var m, r = null;
    try {
      if ((m = /^(\d{1,9})$/.exec(t))) r = q(+m[1]);
      else if ((m = /^(\d{0,9})\.(\d{1,6})$/.exec(t))) r = q(+(m[1] || '0') * Math.pow(10, m[2].length) + +m[2], Math.pow(10, m[2].length));
      else if ((m = /^(\d{1,9})\s*\/\s*(\d{1,9})$/.exec(t))) r = +m[2] ? q(+m[1], +m[2]) : null;
      else if ((m = /^(\d{1,6})\s+(\d{1,6})\s*\/\s*(\d{1,6})$/.exec(t))) r = +m[3] ? q(+m[1] * +m[3] + +m[2], +m[3]) : null;
    } catch (e) { r = null; }
    if (r && neg) r = q(-r.n, r.d);
    return r;
  }

  /** An integer, a terminating decimal (up to 6 places) or a fraction. money: "$" in front, cents to 2 places. */
  function text(r, money) {
    var neg = r.n < 0, n = Math.abs(r.n), d = r.d, out;
    var dd = d, twos = 0, fives = 0;
    while (dd % 2 === 0) { dd /= 2; twos++; }
    while (dd % 5 === 0) { dd /= 5; fives++; }
    var places = Math.max(twos, fives);
    if (d === 1) out = String(n);
    else if (dd === 1 && places <= 6) {
      var scale = Math.pow(10, places), whole = Math.floor(n / d);
      var frac = String((n * (scale / d)) % scale);
      while (frac.length < places) frac = '0' + frac;
      if (money && places === 1) frac += '0';
      out = whole + '.' + frac;
    } else out = n + '/' + d;
    return (neg ? '−' : '') + (money ? '$' : '') + out;
  }

  /* ---------- the model ---------- */
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 200) : ''; }
  function int(v, lo, hi, dflt) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt; }

  function blank() {
    return {
      v: 1, problem: '', money: false, showTotal: true,
      tapes: [{ label: '', segments: [{ units: 4, label: '', shade: 1 }, { units: 4, label: '', shade: 0 }] }],
      total: { tape: 0, label: '', where: 'above' },
      known: { where: 'total', value: '' }
    };
  }

  function cleanSeg(s) {
    s = s && typeof s === 'object' ? s : {};
    var out = { label: str(s.label, 60), shade: int(s.shade, 0, SHADES, 0) };
    if (s.fixed !== undefined && s.units === undefined) out.fixed = str(String(s.fixed), 20);
    else out.units = int(s.units, 1, MAX_UNITS, 1);
    return out;
  }
  function unitsOf(tape) { return tape.segments.reduce(function (a, s) { return a + (s.units || 0); }, 0); }

  /** A copy that is always well formed: limits applied, a tape over 24 units trimmed from its end. */
  function clean(m) {
    m = m && typeof m === 'object' ? m : {};
    var tapes = Array.isArray(m.tapes) ? m.tapes.slice(0, MAX_TAPES) : [];
    tapes = tapes.map(function (t) {
      t = t && typeof t === 'object' ? t : {};
      var segs = (Array.isArray(t.segments) ? t.segments : []).slice(0, MAX_SEGMENTS).map(cleanSeg);
      var tape = { label: str(t.label, 40), segments: [] };
      var used = 0;
      segs.forEach(function (s) {
        if (s.units !== undefined) {
          if (used >= MAX_UNITS) return;
          s.units = Math.min(s.units, MAX_UNITS - used);
          used += s.units;
        }
        tape.segments.push(s);
      });
      if (!tape.segments.length) tape.segments.push({ units: 4, label: '', shade: 0 });
      return tape;
    });
    if (!tapes.length) return blank();
    var tot = m.total && typeof m.total === 'object' ? m.total : {};
    var total = {
      tape: int(tot.tape, -1, tapes.length - 1, 0),
      label: str(tot.label, 40),
      where: tot.where === 'below' ? 'below' : 'above'
    };
    var k = m.known && typeof m.known === 'object' ? m.known : {};
    var known = { where: 'total', value: str(String(k.value == null ? '' : k.value), 20) };
    if (k.where === 'segment') {
      var ti = int(k.tape, 0, tapes.length - 1, 0);
      var si = int(k.seg, 0, tapes[ti].segments.length - 1, 0);
      known = { where: 'segment', tape: ti, seg: si, value: known.value };
    }
    return {
      v: 1,
      problem: str(m.problem, 600),
      money: !!m.money,
      showTotal: m.showTotal !== false,
      tapes: tapes,
      total: total,
      known: known
    };
  }

  function copy(m) { return clean(JSON.parse(JSON.stringify(m))); }

  /** The name a segment goes by in the steps: its label, else "Part n" (or "Tape t, part n"). */
  function segName(m, ti, si) {
    var s = m.tapes[ti].segments[si];
    if (s.label.trim()) return s.label.trim();
    var t = m.tapes[ti];
    var base = m.tapes.length > 1 ? (t.label.trim() || 'Tape ' + (ti + 1)) + ', part ' : 'Part ';
    return base + (si + 1);
  }
  function tapeName(m, ti) { return m.tapes[ti].label.trim() || (m.tapes.length > 1 ? 'Tape ' + (ti + 1) : 'The whole tape'); }

  /** Units and fixed amounts inside the known quantity: { units, fixed: [rational], bad }. */
  function inside(m) {
    var segs = [];
    var k = m.known;
    if (k.where === 'segment') segs.push(m.tapes[k.tape].segments[k.seg]);
    else {
      m.tapes.forEach(function (t, ti) {
        if (m.total.tape === -1 || m.total.tape === ti) segs = segs.concat(t.segments);
      });
    }
    var units = 0, fixed = [], bad = false;
    segs.forEach(function (s) {
      if (s.units !== undefined) units += s.units;
      else { var v = parse(s.fixed); if (v) fixed.push(v); else bad = true; }
    });
    return { units: units, fixed: fixed, bad: bad };
  }

  /** { ok, unit, values: [[rational per segment]], tapes: [rational per tape], total } or { ok: false, reason }. */
  function solve(m) {
    m = clean(m);
    var known = parse(m.known.value);
    if (!known) return { ok: false, reason: m.known.value.trim() ? 'The known amount is not a number.' : 'Cannot solve: type a known amount (the total or one part).' };
    var badFixed = false;
    m.tapes.forEach(function (t) { t.segments.forEach(function (s) { if (s.fixed !== undefined && !parse(s.fixed)) badFixed = true; }); });
    if (badFixed) return { ok: false, reason: 'A fixed amount is not a number.' };
    var inn = inside(m);
    if (!inn.units) return { ok: false, reason: 'Cannot solve: the known amount has no units in it, so it does not tell what one unit is worth.' };
    var fixedSum = inn.fixed.reduce(add, ZERO);
    var unit = div(sub(known, fixedSum), q(inn.units));
    var values = m.tapes.map(function (t) {
      return t.segments.map(function (s) { return s.units !== undefined ? mul(unit, q(s.units)) : parse(s.fixed); });
    });
    var tapes = values.map(function (vs) { return vs.reduce(add, ZERO); });
    var total = m.total.tape === -1 ? tapes.reduce(add, ZERO) : tapes[m.total.tape];
    return { ok: true, unit: unit, values: values, tapes: tapes, total: total };
  }

  /** The worked solution as numbered-list lines, or [reason] when it cannot be solved. */
  function steps(m) {
    m = clean(m);
    var r = solve(m);
    if (!r.ok) return { ok: false, lines: [r.reason] };
    var T = function (x) { return text(x, m.money); };
    var inn = inside(m), lines = [];
    var k = m.known;
    var knownQ = parse(k.value);
    var whatName;
    var unitSegs = [];
    if (k.where === 'segment') {
      whatName = segName(m, k.tape, k.seg);
      unitSegs = [m.tapes[k.tape].segments[k.seg].units];
    } else {
      whatName = m.total.tape === -1 ? 'The total' : tapeName(m, m.total.tape);
      m.tapes.forEach(function (t, ti) {
        if (m.total.tape === -1 || m.total.tape === ti) t.segments.forEach(function (s) { if (s.units !== undefined) unitSegs.push(s.units); });
      });
    }
    var unitWord = function (n) { return n === 1 ? '1 unit' : n + ' units'; };
    var multi = unitSegs.length > 1;
    var count = multi ? unitSegs.join(' + ') + ' = ' + unitWord(inn.units) + '. ' : '';
    if (inn.fixed.length) {
      var fx = inn.fixed.map(T).join(' + ');
      var fixedSum = inn.fixed.reduce(add, ZERO);
      var left = sub(knownQ, fixedSum);
      lines.push(whatName + ': ' + count + unitWord(inn.units) + ' + ' + fx + ' = ' + T(knownQ) + '.');
      lines.push('Take away ' + T(fixedSum) + ': ' + T(knownQ) + ' − ' + T(fixedSum) + ' = ' + T(left) + ', so ' + unitWord(inn.units) + ' = ' + T(left) + '.');
    } else {
      lines.push(whatName + ': ' + count + unitWord(inn.units) + ' = ' + T(knownQ) + '.');
    }
    var left2 = sub(knownQ, inn.fixed.reduce(add, ZERO));
    if (inn.units === 1) lines.push('So 1 unit = ' + T(r.unit) + '.');
    else lines.push('1 unit = ' + T(left2) + ' ÷ ' + inn.units + ' = ' + T(r.unit) + '.');
    m.tapes.forEach(function (t, ti) {
      t.segments.forEach(function (s, si) {
        var v = r.values[ti][si];
        if (s.units !== undefined) {
          lines.push(segName(m, ti, si) + ': ' + s.units + ' × ' + T(r.unit) + ' = ' + T(v) + '.');
        } else {
          lines.push(segName(m, ti, si) + ': ' + T(v) + ' (given).');
        }
      });
      if (t.segments.length > 1) {
        var parts = r.values[ti].map(T).join(' + ');
        lines.push(tapeName(m, ti) + ': ' + parts + ' = ' + T(r.tapes[ti]) + '.');
      }
    });
    if (m.total.tape === -1 && m.tapes.length > 1) {
      lines.push('Total: ' + r.tapes.map(T).join(' + ') + ' = ' + T(r.total) + '.');
    }
    return { ok: true, lines: lines, result: r };
  }

  /* ---------- edits (each returns a new, clean model) ---------- */
  function canMove(m, ti, i) {
    var t = m.tapes[ti];
    return !!(t && t.segments[i] && t.segments[i + 1] && t.segments[i].units !== undefined && t.segments[i + 1].units !== undefined);
  }
  /** The divider after segment i of tape ti moves `delta` whole units (right is +). Clamped so each side keeps 1. */
  function moveDivider(m, ti, i, delta) {
    m = copy(m);
    if (!canMove(m, ti, i)) return m;
    var a = m.tapes[ti].segments[i], b = m.tapes[ti].segments[i + 1];
    var d = Math.max(1 - a.units, Math.min(b.units - 1, Math.round(delta)));
    a.units += d; b.units -= d;
    return m;
  }
  /** Units left of the divider after segment i, counted from the tape's first unit (fixed parts count 0). */
  function dividerAt(m, ti, i) {
    var n = 0;
    for (var j = 0; j <= i; j++) n += m.tapes[ti].segments[j].units || 0;
    return n;
  }
  /** Sets a tape's unit count by growing or shrinking its last unit segment(s). */
  function setTapeUnits(m, ti, n) {
    m = copy(m);
    var t = m.tapes[ti];
    var unitSegs = t.segments.filter(function (s) { return s.units !== undefined; });
    if (!unitSegs.length) return m;
    n = int(n, unitSegs.length, MAX_UNITS, unitsOf(t));
    var diff = n - unitsOf(t);
    for (var j = t.segments.length - 1; j >= 0 && diff !== 0; j--) {
      var s = t.segments[j];
      if (s.units === undefined) continue;
      if (diff > 0) { s.units += diff; diff = 0; }
      else { var take = Math.min(s.units - 1, -diff); s.units -= take; diff += take; }
    }
    return clean(m);
  }
  function addTape(m) {
    m = copy(m);
    if (m.tapes.length >= MAX_TAPES) return m;
    m.tapes.push({ label: '', segments: [{ units: 4, label: '', shade: 0 }] });
    return m;
  }
  function removeTape(m, ti) {
    m = copy(m);
    if (m.tapes.length <= 1) return m;
    m.tapes.splice(ti, 1);
    if (m.total.tape >= m.tapes.length || m.total.tape === ti) m.total.tape = m.total.tape === -1 ? -1 : 0;
    else if (m.total.tape > ti) m.total.tape--;
    if (m.known.where === 'segment') {
      if (m.known.tape === ti) m.known = { where: 'total', value: m.known.value };
      else if (m.known.tape > ti) m.known.tape--;
    }
    return clean(m);
  }
  /** Adds a part: a unit part takes one unit off the last unit part with room, or adds a unit if the tape has room. */
  function addSegment(m, ti, kind) {
    m = copy(m);
    var t = m.tapes[ti];
    if (t.segments.length >= MAX_SEGMENTS) return m;
    if (kind === 'fixed') { t.segments.push({ fixed: '', label: '', shade: 0 }); return m; }
    if (unitsOf(t) < MAX_UNITS) { t.segments.push({ units: 1, label: '', shade: 0 }); return m; }
    for (var j = t.segments.length - 1; j >= 0; j--) {
      if (t.segments[j].units > 1) { t.segments[j].units--; t.segments.splice(j + 1, 0, { units: 1, label: '', shade: 0 }); return m; }
    }
    return m;
  }
  function removeSegment(m, ti, si) {
    m = copy(m);
    var t = m.tapes[ti];
    if (t.segments.length <= 1) return m;
    var gone = t.segments[si];
    var unitParts = t.segments.filter(function (s) { return s.units !== undefined; }).length;
    if (gone.units !== undefined && unitParts <= 1) return m;   // a tape keeps one unit part
    t.segments.splice(si, 1);
    if (m.known.where === 'segment' && m.known.tape === ti) {
      if (m.known.seg === si) m.known = { where: 'total', value: m.known.value };
      else if (m.known.seg > si) m.known.seg--;
    }
    return clean(m);
  }

  /** Anything a teacher typed or changed from the blank diagram. */
  function isBlank(m) { return JSON.stringify(clean(m)) === JSON.stringify(clean(blank())); }

  root.TapeModel = {
    MAX_UNITS: MAX_UNITS, MAX_TAPES: MAX_TAPES, MAX_SEGMENTS: MAX_SEGMENTS, SHADES: SHADES,
    q: q, add: add, sub: sub, mul: mul, div: div, eq: eqQ, parse: parse, text: text,
    blank: blank, clean: clean, copy: copy, isBlank: isBlank, unitsOf: unitsOf,
    segName: segName, tapeName: tapeName,
    solve: solve, steps: steps,
    canMove: canMove, moveDivider: moveDivider, dividerAt: dividerAt, setTapeUnits: setTapeUnits,
    addTape: addTape, removeTape: removeTape, addSegment: addSegment, removeSegment: removeSegment
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
