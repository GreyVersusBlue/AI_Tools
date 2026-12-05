/* mftm-bank.js — Math "Find the Mistake" (066): the built-in problem bank.

   A plain script that sets one global, MftmBank = { CATEGORIES, BANDS, BUILTIN }.
   The page (Tools/066-math-find-the-mistake-generator.html) reads it; the pure
   suite test/bank.test.mjs loads it in a vm.

   IDS NEVER MOVE. A teacher's switched-off built-ins are stored by id in
   mftm_disabled_builtins_v1, so b0..b17 keep their ids, text and order, and a
   new problem takes the next id. Never renumber or delete one.

   Fields are HTML: character entities (&minus; &times; &divide; &sup2;) and
   '\n' between lines of work. Fractions are written with a slash (1/2), never
   a glyph (AI-104). Built-ins carry one field custom problems do not:
   `misconception`, the short name of the mistake in `work`, shown as a pill in
   the bank list and as "Common mistake: ..." on the projector and the key.
   Every `work` holds exactly one error, and `fix` is the correct solution. */
(function (root) {
  'use strict';

  var CATEGORIES = [
    { id: 'order-of-operations', label: 'Order of Operations' },
    { id: 'one-step-equations', label: 'One-Step Equations' },
    { id: 'two-step-equations', label: 'Two-Step Equations' },
    { id: 'fractions', label: 'Fractions' },
    { id: 'exponents', label: 'Exponents' },
    { id: 'percents', label: 'Percents' },
    { id: 'negative-numbers', label: 'Negative Numbers' },
    { id: 'other', label: 'Other' }
  ];

  var BANDS = [
    { id: 'elementary', label: 'Elementary (3–5)' },
    { id: 'middle', label: 'Middle (6–8)' },
    { id: 'high', label: 'High (9–12)' }
  ];

  var BUILTIN = [
    { id: 'b0', band: 'elementary', category: 'order-of-operations', problem: 'Simplify: 4 + 3 &times; 2', work: '4 + 3 = 7\n7 &times; 2 = 14', fix: '3 &times; 2 = 6\n4 + 6 = 10', explain: 'Order of operations: multiplication happens before addition.' },
    { id: 'b1', band: 'middle', category: 'two-step-equations', problem: 'Solve: 3(x + 4) = 24', work: '3x + 4 = 24\n3x = 20\nx = 6.67', fix: '3x + 12 = 24\n3x = 12\nx = 4', explain: 'Forgot to distribute the 3 to both terms inside the parentheses.' },
    { id: 'b2', band: 'elementary', category: 'fractions', problem: 'Add: 1/2 + 1/3', work: '1/2 + 1/3 = 2/3', fix: '3/6 + 2/6 = 5/6', explain: 'Fractions need a common denominator before adding &mdash; you can&rsquo;t just add numerators and denominators separately.' },
    { id: 'b3', band: 'middle', category: 'two-step-equations', problem: 'Solve: 2x &minus; 5 = 11', work: '2x = 6\nx = 3', fix: '2x = 16\nx = 8', explain: 'To undo &minus;5, add 5 to both sides: 11 + 5 = 16, so 2x = 16 and x = 8. The work subtracted 5 from 11 instead.' },
    { id: 'b4', band: 'middle', category: 'percents', problem: 'Find 25% of 60', work: '25% = 0.25\n0.25 &times; 60 = 6', fix: '0.25 &times; 60 = 15', explain: 'Multiplication error: 0.25 &times; 60 is 15, not 6.' },
    { id: 'b5', band: 'middle', category: 'exponents', problem: 'Simplify: (&minus;3)&sup2;', work: '(&minus;3)&sup2; = &minus;9', fix: '(&minus;3)&sup2; = 9', explain: 'A negative number squared is positive: (&minus;3) &times; (&minus;3) = 9.' },
    { id: 'b6', band: 'elementary', category: 'other', problem: 'Multiply: 2.5 &times; 0.4', work: '2.5 &times; 0.4 = 10', fix: '2.5 &times; 0.4 = 1', explain: 'Multiply 25 &times; 4 = 100, then place the decimal point two places from the right (one place in each factor): 1.00 = 1.' },
    { id: 'b7', band: 'middle', category: 'fractions', problem: 'Simplify: 3/4 &divide; 1/2', work: '3/4 &divide; 1/2 = 3/8', fix: '3/4 &times; 2/1 = 6/4 = 1 1/2', explain: 'Dividing by a fraction means multiplying by its reciprocal, not multiplying the fractions directly.' },
    { id: 'b8', band: 'middle', category: 'negative-numbers', problem: 'Evaluate: &minus;8 + 3', work: '&minus;8 + 3 = &minus;11', fix: '&minus;8 + 3 = &minus;5', explain: 'When adding a positive to a negative, subtract the smaller absolute value from the larger: 8 &minus; 3 = 5, keep the sign of the number with the larger absolute value (negative).' },
    { id: 'b9', band: 'middle', category: 'one-step-equations', problem: 'Solve: x/4 = 12', work: 'x = 12 &minus; 4\nx = 8', fix: 'x = 12 &times; 4\nx = 48', explain: 'To undo division by 4, multiply both sides by 4, not subtract 4.' },
    { id: 'b10', band: 'elementary', category: 'other', problem: 'Find the area of a rectangle: length 8, width 5', work: 'Area = 8 + 5 = 13', fix: 'Area = 8 &times; 5 = 40', explain: 'Area of a rectangle is length &times; width, not length + width.' },
    { id: 'b11', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 5 &minus; 2(3 &minus; 1)', work: '5 &minus; 2(2) = 3(2) = 6', fix: '5 &minus; 2(2) = 5 &minus; 4 = 1', explain: 'Multiply before you subtract: 2(2) = 4, so 5 &minus; 4 = 1. The work subtracted 5 &minus; 2 first, which ignores the order of operations.' },
    { id: 'b12', band: 'middle', category: 'percents', problem: 'Convert 3/5 to a percent', work: '3/5 = 0.35 = 35%', fix: '3/5 = 0.6 = 60%', explain: 'Division error: 3 &divide; 5 = 0.6, not 0.35.' },
    { id: 'b13', band: 'middle', category: 'one-step-equations', problem: 'Solve: &minus;3x = 15', work: 'x = 15 &minus; 3\nx = 12', fix: 'x = 15 &divide; (&minus;3)\nx = &minus;5', explain: 'To undo multiplication by &minus;3, divide both sides by &minus;3, not subtract 3.' },
    { id: 'b14', band: 'middle', category: 'exponents', problem: 'Simplify: 2&sup3;', work: '2&sup3; = 6', fix: '2&sup3; = 8', explain: '2&sup3; means 2 &times; 2 &times; 2 = 8, not 2 &times; 3 = 6.' },
    { id: 'b15', band: 'high', category: 'exponents', problem: 'Simplify: x&sup3; &middot; x&#8308;', work: 'x&sup3; &middot; x&#8308; = x&sup1;&sup2;', fix: 'x&sup3; &middot; x&#8308; = x&#8311;', explain: 'When multiplying powers with the same base, add the exponents — don&rsquo;t multiply them.' },
    { id: 'b16', band: 'high', category: 'other', problem: 'Find the slope between (2, 3) and (6, 11)', work: 'slope = (6 &minus; 2) / (11 &minus; 3)\nslope = 4/8 = 1/2', fix: 'slope = (11 &minus; 3) / (6 &minus; 2)\nslope = 8/4 = 2', explain: 'Slope is rise over run — the change in y goes in the numerator, the change in x in the denominator.' },
    { id: 'b17', band: 'high', category: 'negative-numbers', problem: 'Simplify: &minus;(2x &minus; 5)', work: '&minus;(2x &minus; 5) = &minus;2x &minus; 5', fix: '&minus;(2x &minus; 5) = &minus;2x + 5', explain: 'The negative sign distributes to both terms inside the parentheses, so &minus;5 flips to +5.' }
  ];

  root.MftmBank = { CATEGORIES: CATEGORIES, BANDS: BANDS, BUILTIN: BUILTIN };
})(typeof globalThis !== 'undefined' ? globalThis : this);
