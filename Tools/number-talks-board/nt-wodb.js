/* nt-wodb.js — 024 Number Talks Board: the "Which one doesn't belong?" sets
   (improvement list M10, cut A; wishlist WM24). `NtWodb` is the only global.

   A set is { items: [4 strings], reasons: [4 strings] } and may carry
   `band` ('68' when absent, 'alg1' or 'geo'): the level the page's Level
   choice filters on. reasons[i] is why items[i] does not belong with the
   other three. Every card has a reason, so there is no single right answer
   to the board, only arguments to make. A reason must be true of its own
   card and of none of the other three: the suite (test/smoke-estimate-core.mjs)
   holds each one to a predicate, so a set added or reworded here needs its
   predicates there too. The sets are append-only: the first twelve keep
   their order and text. Plain text only: the page writes it with
   textContent, so write a character (−, ², π), never an HTML entity. */
(function (root) {
  'use strict';

  var SETS = [
    { items: ['16', '25', '36', '48'],
      reasons: ['The only power of 2', 'The only odd number', 'The only one whose digits add to 9', 'The only one that is not a perfect square'] },
    { items: ['3/4', '0.75', '75%', '7/10'],
      reasons: ['The only fraction whose top and bottom differ by 1', 'The only one written with a decimal point', 'The only one with a percent sign', 'The only one not equal to the others (it is 0.7)'] },
    { items: ['(−3)²', '−3²', '3²', '(−3)(−3)'],
      reasons: ['The only one with a negative in parentheses and an exponent', 'The only one with a negative value (−9)', 'The only one with no minus sign', 'The only one written as a multiplication with no exponent'] },
    { items: ['2x + 6', '2(x + 3)', 'x + x + 6', '3x + 6'],
      reasons: ['The only two-term sum with an even number in front of x', 'The only one with parentheses', 'The only one with like terms still to combine', 'The only one not equivalent to the others'] },
    { items: ['y = 2x + 1', 'y = 2x − 3', 'y = −x + 1', 'y = 2x'],
      reasons: ['The only line through (1, 3)', 'The only negative y-intercept', 'The only negative slope', 'The only line through the origin'] },
    { items: ['square', 'rectangle', 'rhombus', 'trapezoid'],
      reasons: ['The only one that must have 4 equal sides and 4 right angles', 'It must have 4 right angles, but its sides need not all be equal', 'It must have 4 equal sides, but its angles need not be 90°', 'The only one that need not have 2 pairs of parallel sides'] },
    { items: ['0.5', '0.25', '0.125', '0.35'],
      reasons: ['The only one with one decimal place', 'The only one equal to one quarter', 'The only one with three decimal places', 'The only one that is not a unit fraction (it is 7/20)'] },
    { items: ['−8', '−3', '2', '5'],
      reasons: ['The greatest absolute value', 'The only odd negative number', 'The only even prime number', 'The greatest value'] },
    { items: ['3, 5, 7', '2, 4, 9', '1, 5, 9', '4, 5, 6'],
      reasons: ['The only list that goes up by 2 each time', 'The only list with a median of 4', 'The only list with a range of 8', 'The only list that goes up by 1 each time'] },
    { items: ['24', '25', '26', '27'],
      reasons: ['The only multiple of 8', 'The only perfect square', 'The only one that is twice a prime (2 × 13)', 'The only perfect cube'] },
    { items: ['(2, 5)', '(5, 2)', '(−2, 5)', '(2, 2)'],
      reasons: ['The only point on y = 2x + 1', 'The only point where x is greater than y', 'The only point with a negative coordinate', 'The only point on y = x'] },
    { items: ['perimeter', 'area', 'volume', 'circumference'],
      reasons: ['The only one you find by adding up a polygon’s side lengths', 'The only one measured in square units', 'The only one measured in cubic units', 'The only one that is a word just for circles'] },
    /* Algebra 1 (band 'alg1') */
    { band: 'alg1', items: ['y = 3x − 2', 'y = x² − 2', 'y = 2^x', 'y = |x|'],
      reasons: ['The only function whose graph is a straight line', 'The only one whose graph is a parabola', 'The only one with the variable in the exponent', 'The only one written with absolute value bars'] },
    { band: 'alg1', items: ['y = 3x', 'y = −3x', 'y = 3', 'x = 3'],
      reasons: ['The only line that rises from left to right', 'The only line that falls from left to right', 'The only line with a slope of 0', 'The only line whose slope is undefined'] },
    { band: 'alg1', items: ['y = 3x − 4', '2x + 5y = 9', 'x = 4y + 1', '3x − 3y = 12'],
      reasons: ['The only one already solved for y', 'The only line with a negative slope (−2/5)', 'The only one already solved for x', 'The only one that simplifies to x − y = 4'] },
    { band: 'alg1', items: ['x² · x³', 'x⁷ ÷ x²', '(x²)³', 'x⁵ · x⁰'],
      reasons: ['The only product of two powers whose exponents are both above 0', 'The only quotient', 'The only one that simplifies to x⁶, not x⁵', 'The only one with an exponent of 0'] },
    { band: 'alg1', items: ['(x+3)²', '(x+3)(x−3)', '(x+3)(x+2)', '(x−3)(x−2)'],
      reasons: ['The only one whose graph only touches the x-axis', 'The only one with no x term when multiplied out', 'The only one with roots −3 and −2', 'The only one whose x term is negative when multiplied out'] },
    { band: 'alg1', items: ['x² = 16', 'x² = −16', 'x² = 0', '2x² = 18'],
      reasons: ['The only one with solutions 4 and −4', 'The only one with no real solution', 'The only one with exactly one solution', 'The only one with solutions 3 and −3'] },
    /* Geometry (band 'geo') */
    { band: 'geo', items: ['parallelogram', 'kite', 'rectangle', 'rhombus'],
      reasons: ['The only one whose diagonals need not be perpendicular or congruent', 'The only one whose diagonals need not bisect each other', 'The only one whose diagonals must be congruent', 'The only one that must have four congruent sides'] },
    { band: 'geo', items: ['3, 4, 5', '5, 5, 5', '5, 5, 6', '4, 5, 7'],
      reasons: ['The only right triangle', 'The only equilateral triangle', 'The only triangle with exactly two equal sides', 'The only obtuse triangle'] },
    { band: 'geo', items: ['90°,45°,45°', '60°,60°,60°', '100°,40°,40°', '50°,60°,70°'],
      reasons: ['The only right triangle', 'The only equiangular triangle', 'The only obtuse triangle', 'The only scalene triangle'] },
    { band: 'geo', items: ['reflection', 'rotation', 'translation', 'dilation'],
      reasons: ['The only one that flips the figure over (reverses its orientation)', 'The only one described by an angle of turn', 'The only one that leaves no point where it was', 'The only one that changes the size of the figure'] },
    { band: 'geo', items: ['cube', 'cylinder', 'cone', 'sphere'],
      reasons: ['The only polyhedron', 'The only one with two circular bases', 'The only one with exactly one vertex', 'The only one with no flat face'] },
    { band: 'geo', items: ['SSS', 'SAS', 'ASA', 'SSA'],
      reasons: ['The only one that uses no angles', 'The only one with an angle between its two sides', 'The only one that uses two angles', 'The only one that does not always prove two triangles congruent'] }
  ];

  var BANDS = [
    { key: '68', label: 'Grades 6-8' },
    { key: 'alg1', label: 'Algebra 1' },
    { key: 'geo', label: 'Geometry' }
  ];

  /* The band a set belongs to; a set with no `band` is grades 6-8. */
  function bandOf(set) { return set.band === 'alg1' || set.band === 'geo' ? set.band : '68'; }

  /* The indexes into SETS of one band's sets. An unknown band reads as 6-8. */
  function indexesFor(band) {
    var b = band === 'alg1' || band === 'geo' ? band : '68';
    var out = [];
    for (var i = 0; i < SETS.length; i++) if (bandOf(SETS[i]) === b) out.push(i);
    return out;
  }

  /* A random set index in `band` (6-8 when omitted) that is not `last` (pass
     -1 or nothing for the first draw). `random` is Math.random or a seeded
     stand-in. */
  function nextIndex(last, random, band) {
    var pool = indexesFor(band);
    var at = pool.indexOf(last);
    if (at !== -1 && pool.length > 1) pool.splice(at, 1);
    return pool[Math.floor(random() * pool.length)];
  }

  /* A new order for the four cards, never the one passed in. */
  function reorder(order, random) {
    var next = order.slice();
    for (var i = next.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var t = next[i]; next[i] = next[j]; next[j] = t;
    }
    if (next.join() === order.join()) next.push(next.shift());
    return next;
  }

  root.NtWodb = { SETS: SETS, BANDS: BANDS, bandOf: bandOf, indexesFor: indexesFor, nextIndex: nextIndex, reorder: reorder };
})(typeof window !== 'undefined' ? window : globalThis);
