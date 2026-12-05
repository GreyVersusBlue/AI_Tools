/* Unit Conversion Reference Chart Builder (078) — practice problems, the
   metric staircase and the dimensional-analysis example (improvement list
   M15, 2026-12-04).

   Pure functions, no DOM and no storage, so every number a sheet prints can be
   worked out again in Node (test/practice.test.mjs). The page hands this module
   the plain text of the lines on its chart; nothing here reads the chart.

   - parseRelation(text): an exact line "1 U1 = N U2" only. A line with ≈, a
     formula or a temperature never matches, so practice never asks a student to
     convert with a rounded factor.
   - plural(unit): "foot" -> "feet", "inch" -> "inches", from a map; else
     "century" -> "centuries", "box" -> "boxes", an abbreviation unchanged, + "s".
   - makeProblems(relations, count, rng): one relation per problem, in a random
     direction. Big to small: "Convert q U1 to U2", q in 2-12 (2-5 when N is
     1,000 or more), answer q·N. Small to big: "Convert k·N U2 to U1", k in
     2-12, answer k. Every answer is a whole number and every number on the
     sheet is under 100,000; a relation that cannot keep that is not used.
   - makeRng(seed): mulberry32, so a seed reprints the same sheet.
   - example(relations): the numbers of the worked example.
   - STAIRCASE: the seven metric steps. */
(function (global) {
  'use strict';

  var LIMIT = 100000;   // every number a practice sheet prints is below this

  var RELATION = /^1 (.+?) = ([\d,]+(?:\.\d+)?) (.+)$/;

  /** `{ u1, n, u2 }` from "1 foot = 12 inches", or null. The comma must group
      thousands ("5,280"), so "1,2" is not read as twelve. */
  function parseRelation(text) {
    var m = RELATION.exec(String(text == null ? '' : text).replace(/\s+/g, ' ').trim());
    if (!m) return null;
    var digits = m[2];
    if (digits.indexOf(',') !== -1 && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(digits)) return null;
    var n = Number(digits.replace(/,/g, ''));
    if (!isFinite(n) || n <= 0) return null;
    var u1 = m[1].trim(), u2 = m[3].trim();
    if (!u1 || !u2) return null;
    return { u1: u1, n: n, u2: u2 };
  }

  var PLURALS = {
    foot: 'feet', inch: 'inches', yard: 'yards', mile: 'miles',
    millimeter: 'millimeters', centimeter: 'centimeters', meter: 'meters', kilometer: 'kilometers',
    gram: 'grams', milligram: 'milligrams', kilogram: 'kilograms', 'metric ton': 'metric tons',
    pound: 'pounds', ounce: 'ounces', ton: 'tons',
    teaspoon: 'teaspoons', tablespoon: 'tablespoons', cup: 'cups', pint: 'pints', quart: 'quarts',
    gallon: 'gallons', liter: 'liters', milliliter: 'milliliters',
    second: 'seconds', minute: 'minutes', hour: 'hours', day: 'days', week: 'weeks', year: 'years'
  };
  function plural(unit) {
    var u = String(unit);
    if (Object.prototype.hasOwnProperty.call(PLURALS, u)) return PLURALS[u];
    var low = u.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(PLURALS, low)) return PLURALS[low];
    /* An abbreviation ("ft", "kg", "c.") is the same in the plural. */
    if (u.length <= 2 || u.indexOf('.') !== -1) return u;
    if (/[^aeiou]y$/i.test(u)) return u.slice(0, -1) + 'ies';     // century -> centuries
    if (/(s|x|z|ch|sh)$/i.test(u)) return u + 'es';               // box -> boxes
    return u + 's';
  }

  /** 5280 -> "5,280"; whole numbers only, the only kind a sheet prints. */
  function format(n) {
    var s = String(Math.round(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /** mulberry32 — the same generator 026 and 081 seed their sheets with. */
  function makeRng(seed) {
    var state = (seed >>> 0);
    return function () {
      state |= 0; state = (state + 0x6D2B79F5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }

  /** The multipliers a relation can take in each direction, inside the limit.
      Empty lists mean the relation is not used for practice. */
  function ranges(rel) {
    var n = rel && rel.n;
    if (!Number.isInteger(n) || n < 2) return null;
    var downHi = n >= 1000 ? 5 : 12;
    while (downHi >= 2 && downHi * n >= LIMIT) downHi--;
    var upHi = 12;
    while (upHi >= 2 && upHi * n >= LIMIT) upHi--;
    if (downHi < 2 && upHi < 2) return null;
    return { downHi: downHi, upHi: upHi };
  }
  function usable(rel) { return !!ranges(rel); }

  /** `count` problems from `relations` (parsed lines). A problem is
      { text, answer, answerText, dir, rel }. Repeats on one sheet are avoided
      while there is room for them to be. */
  function makeProblems(relations, count, rng) {
    var rels = (relations || []).filter(usable);
    var out = [];
    if (!rels.length) return out;
    var seen = {};
    for (var i = 0; i < count; i++) {
      var p = null;
      for (var tries = 0; tries < 60; tries++) {
        var rel = rels[Math.floor(rng() * rels.length)];
        var r = ranges(rel);
        var down = r.upHi < 2 ? true : r.downHi < 2 ? false : rng() < 0.5;
        var cand;
        if (down) {
          var q = pick(rng, 2, r.downHi);
          cand = { dir: 'down', rel: rel, given: q, answer: q * rel.n,
                   text: 'Convert ' + format(q) + ' ' + plural(rel.u1) + ' to ' + rel.u2,
                   answerText: format(q * rel.n) + ' ' + rel.u2 };
        } else {
          var k = pick(rng, 2, r.upHi);
          cand = { dir: 'up', rel: rel, given: k * rel.n, answer: k,
                   text: 'Convert ' + format(k * rel.n) + ' ' + rel.u2 + ' to ' + plural(rel.u1),
                   answerText: format(k) + ' ' + plural(rel.u1) };
        }
        p = cand;
        if (!seen[cand.text]) break;
      }
      seen[p.text] = true;
      out.push(p);
    }
    return out;
  }

  function findRel(relations, u1, n, u2) {
    for (var i = 0; i < (relations || []).length; i++) {
      var r = relations[i];
      if (r && r.u1 === u1 && r.n === n && r.u2 === u2) return r;
    }
    return null;
  }

  /** The worked example's numbers, or null when no line on the chart is an
      exact relation. `first` is the first usable relation in chart order:
      3 U1 -> 3N U2 and back, 2N U2 -> 2 U1. `speed` is set when the chart
      shows a mile in feet, an hour in minutes and a minute in seconds. */
  function example(relations) {
    var first = null;
    for (var i = 0; i < (relations || []).length; i++) {
      if (usable(relations[i])) { first = relations[i]; break; }
    }
    if (!first) return null;
    var n = first.n;
    var out = {
      u1: first.u1, u1s: plural(first.u1), u2: first.u2, n: n,
      forward: { q: 3, result: 3 * n },
      back: { q: 2 * n, result: 2 }
    };
    if (findRel(relations, 'mile', 5280, 'feet') && findRel(relations, 'hour', 60, 'minutes') &&
        findRel(relations, 'minute', 60, 'seconds')) {
      out.speed = { mph: 60, feetPerMile: 5280, secondsPerHour: 3600, result: 60 * 5280 / 3600 };
    }
    return out;
  }

  /** Seven steps, largest first. `power` is the step's place: 3 for kilo-
      down to -3 for milli-. */
  var STAIRCASE = [
    { prefix: 'kilo-',  symbol: 'k',  factor: '1,000', power: 3 },
    { prefix: 'hecto-', symbol: 'h',  factor: '100',   power: 2 },
    { prefix: 'deka-',  symbol: 'da', factor: '10',    power: 1 },
    { prefix: 'base unit', symbol: 'm, g, L', factor: '1', power: 0 },
    { prefix: 'deci-',  symbol: 'd',  factor: '0.1',   power: -1 },
    { prefix: 'centi-', symbol: 'c',  factor: '0.01',  power: -2 },
    { prefix: 'milli-', symbol: 'm',  factor: '0.001', power: -3 }
  ];
  /** Steps between two prefixes (positive going down the stairs). */
  function stepsBetween(fromPower, toPower) { return fromPower - toPower; }

  global.UcbPractice = {
    parseRelation: parseRelation, plural: plural, format: format, makeRng: makeRng,
    makeProblems: makeProblems, usable: usable, example: example,
    STAIRCASE: STAIRCASE, stepsBetween: stepsBetween, LIMIT: LIMIT
  };
})(typeof window !== 'undefined' ? window : globalThis);
