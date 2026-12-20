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
      reasons: ['The only one that uses no angles', 'The only one with an angle between its two sides', 'The only one that uses two angles', 'The only one that does not always prove two triangles congruent'] },
    /* Pictures (WM24): `items` is the card's alt text, `pics` the drawing specs
       nt-wodb-draw.js draws; the suite works each reason out from the spec. */
    { items: ['A right triangle with its right angle marked', 'A triangle with its three equal sides marked', 'A triangle with its two equal sides marked', 'A triangle with one wide angle and no marks'],
      reasons: ['The only triangle with a right angle', 'The only triangle with three equal sides', 'The only triangle with exactly two equal sides', 'The only triangle with an angle greater than 90°'],
      pics: [{ kind: 'poly', points: [[22, 78], [78, 78], [22, 30]], right: [0] },
             { kind: 'poly', points: [[20, 76], [80, 76], [50, 24.04]], ticks: [1, 1, 1] },
             { kind: 'poly', points: [[26, 78], [74, 78], [50, 16]], ticks: [0, 1, 1] },
             { kind: 'poly', points: [[14, 74], [58, 74], [84, 34]] }] },
    { band: 'geo', items: ['A rectangle with its right angles and equal sides marked', 'A rhombus with its equal sides marked', 'A kite with its equal sides marked', 'A trapezoid with its parallel sides marked'],
      reasons: ['The only one with four right angles', 'The only one with four equal sides', 'The only one with no parallel sides', 'The only one with exactly one pair of parallel sides'],
      pics: [{ kind: 'poly', points: [[16, 30], [84, 30], [84, 70], [16, 70]], ticks: [1, 2, 1, 2], right: [0, 1, 2, 3], arrows: [[0, 1], [2, 1], [1, 2], [3, 2]] },
             { kind: 'poly', points: [[50, 10], [80, 50], [50, 90], [20, 50]], ticks: [1, 1, 1, 1], arrows: [[0, 1], [2, 1], [1, 2], [3, 2]] },
             { kind: 'poly', points: [[50, 10], [78, 40], [50, 90], [22, 40]], ticks: [1, 2, 2, 1] },
             { kind: 'poly', points: [[22, 32], [78, 32], [90, 72], [10, 72]], ticks: [0, 1, 0, 1], arrows: [[0, 1], [2, 1]] }] },
    { items: ['A regular pentagon', 'A regular hexagon', 'A five-sided shape with a notch cut in', 'A square'],
      reasons: ['The only one with five equal sides', 'The only one with six sides', 'The only one with an angle greater than 180°', 'The only one with four sides'],
      pics: [{ kind: 'poly', points: [[50, 17], [86.14, 43.26], [72.34, 85.74], [27.66, 85.74], [13.86, 43.26]], ticks: [1, 1, 1, 1, 1] },
             { kind: 'poly', points: [[90, 50], [70, 84.64], [30, 84.64], [10, 50], [30, 15.36], [70, 15.36]], ticks: [1, 1, 1, 1, 1, 1] },
             { kind: 'poly', points: [[14, 22], [86, 22], [70, 84], [50, 50], [30, 84]], ticks: [0, 1, 2, 2, 1] },
             { kind: 'poly', points: [[22, 22], [78, 22], [78, 78], [22, 78]], ticks: [1, 1, 1, 1], right: [0, 1, 2, 3] }] },
    { items: ['The line y = 2x + 1', 'The line y = −x + 3', 'The line y = −2', 'The line y = x/2'],
      reasons: ['The only line that rises more than 1 unit for each 1 unit across', 'The only line that falls from left to right', 'The only horizontal line', 'The only line through the origin'],
      pics: [{ kind: 'graph', fn: 'line', m: 2, b: 1 }, { kind: 'graph', fn: 'line', m: -1, b: 3 }, { kind: 'graph', fn: 'line', m: 0, b: -2 }, { kind: 'graph', fn: 'line', m: 0.5, b: 0 }] },
    { band: 'alg1', items: ['The parabola y = x²', 'The parabola y = −x² + 3', 'The parabola y = (x − 2)² − 1', 'The parabola y = (x + 2)² + 1'],
      reasons: ['The only vertex at the origin', 'The only parabola that opens downward', 'The only vertex in the fourth quadrant', 'The only parabola that never touches the x-axis'],
      pics: [{ kind: 'graph', fn: 'parabola', a: 1, h: 0, k: 0 }, { kind: 'graph', fn: 'parabola', a: -1, h: 0, k: 3 }, { kind: 'graph', fn: 'parabola', a: 1, h: 2, k: -1 }, { kind: 'graph', fn: 'parabola', a: 1, h: -2, k: 1 }] },
    { band: 'alg1', items: ['The line y = x − 2', 'The line y = −2x + 1', 'The line y = 3x', 'The curve y = −x² + 4'],
      reasons: ['The only line with a negative y-intercept', 'The only line that falls left to right', 'The only line through the origin', 'The only one that is not a straight line'],
      pics: [{ kind: 'graph', fn: 'line', m: 1, b: -2 }, { kind: 'graph', fn: 'line', m: -2, b: 1 }, { kind: 'graph', fn: 'line', m: 3, b: 0 }, { kind: 'graph', fn: 'parabola', a: -1, h: 0, k: 4 }] },
    { items: ['A number line with a point at −2', 'A number line with a point at 0', 'A number line with a point at 2.5', 'A number line with a point at 4'],
      reasons: ['The only point left of zero', 'The only point at zero', 'The only point between two integers', 'The only point more than 3 units from zero'],
      pics: [-2, 0, 2.5, 4].map(function (at) { return { kind: 'numline', min: -5, max: 5, points: [{ at: at }] }; }) },
    { items: ['A number line graphing x ≤ 2', 'A number line graphing x > 2', 'A number line graphing x ≥ −3', 'A number line graphing x ≥ 4'],
      reasons: ['The only ray that points left', 'The only one with an open circle', 'The only one that starts at a negative number', 'The only one that starts right of 3'],
      pics: [{ kind: 'numline', min: -5, max: 5, ray: { from: 2, dir: -1, open: false } }, { kind: 'numline', min: -5, max: 5, ray: { from: 2, dir: 1, open: true } },
             { kind: 'numline', min: -5, max: 5, ray: { from: -3, dir: 1, open: false } }, { kind: 'numline', min: -5, max: 5, ray: { from: 4, dir: 1, open: false } }] },
    { items: ['A number line with points at −3 and 3', 'A number line with points at −4 and −1', 'A number line with points at 0 and 5', 'A number line with points at 2 and 3'],
      reasons: ['The only one whose points are opposites', 'The only one with both points negative', 'The only one with a point at zero', 'The only one whose points are 1 unit apart'],
      pics: [[-3, 3], [-4, -1], [0, 5], [2, 3]].map(function (p) { return { kind: 'numline', min: -5, max: 5, points: [{ at: p[0] }, { at: p[1] }] }; }) },
    { items: ['A tape cut into 4 equal parts, 3 shaded', 'A tape cut into 6 equal parts, 3 shaded', 'A tape cut into 3 equal parts, 1 shaded', 'A tape cut into 5 equal parts, 2 shaded'],
      reasons: ['The only one with more than half shaded', 'The only one with exactly half shaded', 'The only one cut into exactly 3 parts', 'The only one with 2 parts shaded'],
      pics: [[4, 3], [6, 3], [3, 1], [5, 2]].map(function (p) { return { kind: 'tape', rows: [{ parts: Array(p[0]).fill(1), shade: p[1] }] }; }) },
    { items: ['Two tapes, 1 unit and 1 unit', 'Two tapes, 1 unit and 3 units', 'Two tapes, 2 units and 3 units', 'Two tapes, 3 units and 5 units'],
      reasons: ['The only one whose two tapes are the same length', 'The only one where the longer tape is 3 times the shorter', 'The only one with 5 units in all', 'The only one with a tape of 5 units'],
      pics: [[1, 1], [1, 3], [2, 3], [3, 5]].map(function (p) { return { kind: 'tape', rows: [{ parts: Array(p[0]).fill(1) }, { parts: Array(p[1]).fill(1) }] }; }) },
    { items: ['A tape of 8 cut into 3 and 5', 'A tape of 8 cut into 4 and 4', 'A tape of 8 cut into 1, 2 and 5', 'A tape of 8 cut into 1 and 7'],
      reasons: ['The only one whose two parts differ by 2', 'The only one cut into two equal halves', 'The only one cut into three parts', 'The only one with a part of 7'],
      pics: [[3, 5], [4, 4], [1, 2, 5], [1, 7]].map(function (parts) { return { kind: 'tape', total: '8', rows: [{ parts: parts, nums: true }] }; }) }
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
