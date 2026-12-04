/* nt-grade68.js — 024 Number Talks Board: six grade 6–8 categories, five
   strings each (improvement list M09, CACHE_VERSION v660).

   The page appends these to its own CATEGORIES and PROMPTS at load, after
   its nine built-in categories, so the old nine are untouched and this file
   can be read on its own by a suite (NtGrade68 is the only global).

   A prompt is { exprs: [1–4 strings], note, answers? }. `answers`, when
   present, runs parallel to `exprs`: a non-empty string is the teacher's
   answer for that expression, shown under "Show answer (teacher only)"; an
   empty string means "let the page's evaluator work it out" (it reads plain
   arithmetic such as "7 x 88" and the form "N% of M"; anything else it
   leaves off). A prompt every expression of which the evaluator reads has no
   `answers` at all. In these strings "x" is a variable only in the
   equation and distributive-property categories; elsewhere it means times,
   as on the rest of the board. Plain text only: the stage escapes it, so
   write a character, never an HTML entity. */
(function (root) {
  'use strict';

  var CATEGORIES = [
    { key: 'unit-rate', label: 'Unit Rates & Ratios (6–7)' },
    { key: 'percent-change', label: 'Percent Change & Discounts (7–8)' },
    { key: 'compare-fractions', label: 'Comparing & Ordering Fractions (6–8)' },
    { key: 'exponents-roots', label: 'Exponents & Roots (6–8)' },
    { key: 'mental-equations', label: 'Solving Equations Mentally (6–8)' },
    { key: 'distributive', label: 'Distributive Property & Mental Multiplication (6–8)' }
  ];

  var PROMPTS = {
    'unit-rate': [
      { exprs: ['6 apples cost $3', '12 apples cost ?', '3 apples cost ?'],
        note: 'Double the apples and the cost doubles; halve them and it halves, so the cost follows the quantity.',
        answers: ['', '$6', '$1.50'] },
      { exprs: ['60 miles in 2 hours: miles per hour?', '60 miles in 4 hours: miles per hour?', '60 miles in 6 hours: miles per hour?'],
        note: 'The distance stays the same while the time grows, so the speed drops: twice the time, half the speed.',
        answers: ['30 mph', '15 mph', '10 mph'] },
      { exprs: ['$2.40 for 6 pencils: how much is one?'],
        note: 'Split $2.40 into 6 equal parts; thinking of it as 240 cents ÷ 6 keeps the decimal point out of the way.',
        answers: ['$0.40'] },
      { exprs: ['3 cups flour : 2 cups sugar', '6 cups flour : ? cups sugar', '9 cups flour : ? cups sugar'],
        note: 'A ratio keeps its taste only when both parts are multiplied by the same factor: ×2, then ×3.',
        answers: ['', '4 cups', '6 cups'] },
      { exprs: ['5 pounds for $10, or 4 pounds for $9: which is the better buy?'],
        note: 'Compare the cost of one pound: the lower price per pound is the better buy, whatever the package size.',
        answers: ['The first: $2.00 a pound against $2.25 a pound'] }
    ],
    'percent-change': [
      { exprs: ['50 to 60: percent increase?', '50 to 75: percent increase?', '50 to 100: percent increase?'],
        note: 'Percent change is the change divided by the starting amount; with a start of 50, each change of 1 is 2%.',
        answers: ['20%', '50%', '100%'] },
      { exprs: ['80 to 60: percent decrease?'],
        note: 'The drop is 20, and 20 is a quarter of the starting 80; dividing by the new amount (60) is the common slip.',
        answers: ['25%'] },
      { exprs: ['10% of 40', '25% of 40', '40 − 25% of 40'],
        note: 'Treat 40 as a price: build from the 10% anchor to 25% of it, then take that off to find the sale price after a 25% discount.',
        answers: ['', '', '30'] },
      { exprs: ['10% of 20', '5% of 20', '15% of 20', '20 + 3'],
        note: 'A 15% tip is 10% plus half of that again; the last line adds the tip to the bill.' },
      { exprs: ['A price rises 10%, then falls 10%. Is it back where it started?'],
        note: 'The second 10% is taken from a larger number, so it removes more than the first one added; try it with 100.',
        answers: ['No: 100 → 110 → 99, a 1% drop overall'] }
    ],
    'compare-fractions': [
      { exprs: ['3/4 or 2/3?', '5/6 or 4/5?', '7/8 or 6/7?'],
        note: 'Each fraction is one piece short of a whole; the one missing the smaller piece is the larger fraction.',
        answers: ['3/4', '5/6', '7/8'] },
      { exprs: ['2/5 or 3/8?'],
        note: 'Both are just under 1/2: 2/5 is 1/10 short of it and 3/8 is 1/8 short; or rename both as fortieths.',
        answers: ['2/5 (16/40 against 15/40)'] },
      { exprs: ['7/12 or 3/5?'],
        note: 'Neither is a benchmark, so rename both over a common denominator, 60.',
        answers: ['3/5 (36/60 against 35/60)'] },
      { exprs: ['Order from least to greatest: 1/2, 3/5, 4/9, 5/8'],
        note: 'Sort against the benchmark 1/2 first (4/9 is below it, 3/5 and 5/8 above), then compare the two above.',
        answers: ['4/9, 1/2, 3/5, 5/8'] },
      { exprs: ['0.6 or 5/8?'],
        note: 'Put both in one form: 5/8 = 0.625, or 0.6 = 3/5 = 24/40 against 25/40.',
        answers: ['5/8 (0.625)'] }
    ],
    'exponents-roots': [
      { exprs: ['2 x 2', '2 x 2 x 2', '2 x 2 x 2 x 2'],
        note: 'Each extra factor of 2 doubles the last result: these are 2², 2³ and 2⁴.' },
      { exprs: ['10 squared', '10 cubed', '10 to the fourth'],
        note: 'For powers of 10 the number of zeros matches the exponent.',
        answers: ['100', '1,000', '10,000'] },
      { exprs: ['3 squared', '3 squared + 4 squared', '5 squared'],
        note: 'A Pythagorean triple in disguise: 3² + 4² comes out equal to 5².',
        answers: ['9', '25', '25'] },
      { exprs: ['square root of 9', 'square root of 36', 'square root of 144'],
        note: 'A square root undoes squaring: which number times itself makes this?',
        answers: ['3', '6', '12'] },
      { exprs: ['Between which two whole numbers is the square root of 20?'],
        note: '20 sits between the perfect squares 16 and 25, so its square root sits between 4 and 5.',
        answers: ['Between 4 and 5'] }
    ],
    'mental-equations': [
      { exprs: ['x + 5 = 12', 'x + 5 = 25', 'x + 5 = 105'],
        note: 'The same undo every time, take away 5, so attention goes to the move, not the arithmetic.',
        answers: ['x = 7', 'x = 20', 'x = 100'] },
      { exprs: ['3x = 12', '3x = 15', '3x = 4'],
        note: 'Divide by 3 to undo; the last one does not come out whole and invites a fraction.',
        answers: ['x = 4', 'x = 5', 'x = 4/3'] },
      { exprs: ['x ÷ 4 = 5', 'x ÷ 4 = 12'],
        note: 'Multiply by 4 to undo the division.',
        answers: ['x = 20', 'x = 48'] },
      { exprs: ['2x + 1 = 11', '2x + 1 = 21', '2x + 1 = 101'],
        note: 'Undo the +1 first, then halve: undo the operations in the reverse of the order they were done.',
        answers: ['x = 5', 'x = 10', 'x = 50'] },
      { exprs: ['x − 8 = 2', 'x − 8 = −3'],
        note: 'Add 8 back to undo the subtraction; in the second the right side is negative, so x lands below 8.',
        answers: ['x = 10', 'x = 5'] }
    ],
    'distributive': [
      { exprs: ['7 x 8', '7 x 80', '7 x 88'],
        note: '88 is 80 + 8, so 7 x 88 is the two answers above added together.' },
      { exprs: ['4 x 25', '4 x 26', '4 x 24'],
        note: 'One more or one fewer group of 4 than the friendly 4 x 25.' },
      { exprs: ['6 x 49'],
        note: 'Think 6 x 50 − 6: round up to a friendly number, then take back the extra group.' },
      { exprs: ['2(x + 5)', '3(x + 5)', '4(x + 5)'],
        note: 'The number outside multiplies both terms inside the parentheses, not just the first.',
        answers: ['2x + 10', '3x + 15', '4x + 20'] },
      { exprs: ['12 x 15'],
        note: 'Break 12 into 10 + 2: (10 x 15) + (2 x 15).' }
    ]
  };

  var api = { CATEGORIES: CATEGORIES, PROMPTS: PROMPTS };
  root.NtGrade68 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
