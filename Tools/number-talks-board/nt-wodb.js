/* nt-wodb.js — 024 Number Talks Board: the "Which one doesn't belong?" sets
   (improvement list M10, cut A). `NtWodb` is the only global.

   A set is { items: [4 strings], reasons: [4 strings] }; reasons[i] is why
   items[i] does not belong with the other three. Every card has a reason, so
   there is no single right answer to the board, only arguments to make. A
   reason must be true of its own card and of none of the other three: the
   suite (test/smoke-estimate-core.mjs) holds each one to a predicate, so a
   set added or reworded here needs its predicates there too. Plain text only:
   the page writes it with textContent, so write a character (−, ², π), never
   an HTML entity. */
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
      reasons: ['The only one you find by adding up a polygon’s side lengths', 'The only one measured in square units', 'The only one measured in cubic units', 'The only one that is a word just for circles'] }
  ];

  /* A random set index that is not `last` (pass -1 or nothing for the first
     draw). `random` is Math.random or a seeded stand-in. */
  function nextIndex(last, random) {
    var n = SETS.length;
    if (!(last >= 0 && last < n)) return Math.floor(random() * n);
    var i = Math.floor(random() * (n - 1));
    return i >= last ? i + 1 : i;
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

  root.NtWodb = { SETS: SETS, nextIndex: nextIndex, reorder: reorder };
})(typeof window !== 'undefined' ? window : globalThis);
