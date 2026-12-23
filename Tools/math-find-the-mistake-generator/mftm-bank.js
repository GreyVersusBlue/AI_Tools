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
    { id: 'ratios-rates', label: 'Ratios & Rates' },
    { id: 'expressions', label: 'Expressions' },
    { id: 'geometry', label: 'Geometry & Measurement' },
    { id: 'other', label: 'Other' }
  ];

  var BANDS = [
    { id: 'elementary', label: 'Elementary (3–5)' },
    { id: 'middle', label: 'Middle (6–8)' },
    { id: 'high', label: 'High (9–12)' }
  ];

  var BUILTIN = [
    { id: 'b0', band: 'elementary', category: 'order-of-operations', problem: 'Simplify: 4 + 3 &times; 2', work: '4 + 3 = 7\n7 &times; 2 = 14', fix: '3 &times; 2 = 6\n4 + 6 = 10', explain: 'Order of operations: multiplication happens before addition.', misconception: 'Added before multiplying' },
    { id: 'b1', band: 'middle', category: 'two-step-equations', problem: 'Solve: 3(x + 4) = 24', work: '3x + 4 = 24\n3x = 20\nx = 6.67', fix: '3x + 12 = 24\n3x = 12\nx = 4', explain: 'Forgot to distribute the 3 to both terms inside the parentheses.', misconception: 'Distributed to only the first term' },
    { id: 'b2', band: 'elementary', category: 'fractions', problem: 'Add: 1/2 + 1/3', work: '1/2 + 1/3 = 2/3', fix: '3/6 + 2/6 = 5/6', explain: 'Fractions need a common denominator before adding &mdash; you can&rsquo;t just add numerators and denominators separately.', misconception: 'Added the tops and the bottoms' },
    { id: 'b3', band: 'middle', category: 'two-step-equations', problem: 'Solve: 2x &minus; 5 = 11', work: '2x = 6\nx = 3', fix: '2x = 16\nx = 8', explain: 'To undo &minus;5, add 5 to both sides: 11 + 5 = 16, so 2x = 16 and x = 8. The work subtracted 5 from 11 instead.', misconception: 'Subtracted 5 instead of adding 5' },
    { id: 'b4', band: 'middle', category: 'percents', problem: 'Find 25% of 60', work: '25% = 0.25\n0.25 &times; 60 = 6', fix: '0.25 &times; 60 = 15', explain: 'Multiplication error: 0.25 &times; 60 is 15, not 6.', misconception: 'Multiplication slip (wrote 15 as 6)' },
    { id: 'b5', band: 'middle', category: 'exponents', problem: 'Simplify: (&minus;3)&sup2;', work: '(&minus;3)&sup2; = &minus;9', fix: '(&minus;3)&sup2; = 9', explain: 'A negative number squared is positive: (&minus;3) &times; (&minus;3) = 9.', misconception: 'Thought a negative squared stays negative' },
    { id: 'b6', band: 'elementary', category: 'other', problem: 'Multiply: 2.5 &times; 0.4', work: '2.5 &times; 0.4 = 10', fix: '2.5 &times; 0.4 = 1', explain: 'Multiply 25 &times; 4 = 100, then place the decimal point two places from the right (one place in each factor): 1.00 = 1.', misconception: 'Put the decimal point in the wrong place' },
    { id: 'b7', band: 'middle', category: 'fractions', problem: 'Simplify: 3/4 &divide; 1/2', work: '3/4 &divide; 1/2 = 3/8', fix: '3/4 &times; 2/1 = 6/4 = 1 1/2', explain: 'Dividing by a fraction means multiplying by its reciprocal, not multiplying the fractions directly.', misconception: 'Multiplied without flipping the second fraction' },
    { id: 'b8', band: 'middle', category: 'negative-numbers', problem: 'Evaluate: &minus;8 + 3', work: '&minus;8 + 3 = &minus;11', fix: '&minus;8 + 3 = &minus;5', explain: 'When adding a positive to a negative, subtract the smaller absolute value from the larger: 8 &minus; 3 = 5, keep the sign of the number with the larger absolute value (negative).', misconception: 'Added the sizes and kept the minus sign' },
    { id: 'b9', band: 'middle', category: 'one-step-equations', problem: 'Solve: x/4 = 12', work: 'x = 12 &minus; 4\nx = 8', fix: 'x = 12 &times; 4\nx = 48', explain: 'To undo division by 4, multiply both sides by 4, not subtract 4.', misconception: 'Subtracted instead of multiplying' },
    { id: 'b10', band: 'elementary', category: 'other', problem: 'Find the area of a rectangle: length 8, width 5', work: 'Area = 8 + 5 = 13', fix: 'Area = 8 &times; 5 = 40', explain: 'Area of a rectangle is length &times; width, not length + width.', misconception: 'Added the sides instead of multiplying' },
    { id: 'b11', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 5 &minus; 2(3 &minus; 1)', work: '5 &minus; 2(2) = 3(2) = 6', fix: '5 &minus; 2(2) = 5 &minus; 4 = 1', explain: 'Multiply before you subtract: 2(2) = 4, so 5 &minus; 4 = 1. The work subtracted 5 &minus; 2 first, which ignores the order of operations.', misconception: 'Subtracted before multiplying' },
    { id: 'b12', band: 'middle', category: 'percents', problem: 'Convert 3/5 to a percent', work: '3/5 = 0.35 = 35%', fix: '3/5 = 0.6 = 60%', explain: 'Division error: 3 &divide; 5 = 0.6, not 0.35.', misconception: 'Division slip (3 &divide; 5 is 0.6)' },
    { id: 'b13', band: 'middle', category: 'one-step-equations', problem: 'Solve: &minus;3x = 15', work: 'x = 15 &minus; 3\nx = 12', fix: 'x = 15 &divide; (&minus;3)\nx = &minus;5', explain: 'To undo multiplication by &minus;3, divide both sides by &minus;3, not subtract 3.', misconception: 'Subtracted instead of dividing' },
    { id: 'b14', band: 'middle', category: 'exponents', problem: 'Simplify: 2&sup3;', work: '2&sup3; = 6', fix: '2&sup3; = 8', explain: '2&sup3; means 2 &times; 2 &times; 2 = 8, not 2 &times; 3 = 6.', misconception: 'Multiplied the base by the exponent' },
    { id: 'b15', band: 'high', category: 'exponents', problem: 'Simplify: x&sup3; &middot; x&#8308;', work: 'x&sup3; &middot; x&#8308; = x&sup1;&sup2;', fix: 'x&sup3; &middot; x&#8308; = x&#8311;', explain: 'When multiplying powers with the same base, add the exponents — don&rsquo;t multiply them.', misconception: 'Multiplied the exponents instead of adding' },
    { id: 'b16', band: 'high', category: 'other', problem: 'Find the slope between (2, 3) and (6, 11)', work: 'slope = (6 &minus; 2) / (11 &minus; 3)\nslope = 4/8 = 1/2', fix: 'slope = (11 &minus; 3) / (6 &minus; 2)\nslope = 8/4 = 2', explain: 'Slope is rise over run — the change in y goes in the numerator, the change in x in the denominator.', misconception: 'Put the change in x on top' },
    { id: 'b17', band: 'high', category: 'negative-numbers', problem: 'Simplify: &minus;(2x &minus; 5)', work: '&minus;(2x &minus; 5) = &minus;2x &minus; 5', fix: '&minus;(2x &minus; 5) = &minus;2x + 5', explain: 'The negative sign distributes to both terms inside the parentheses, so &minus;5 flips to +5.', misconception: 'Distributed the minus to only the first term' },
    { id: 'b18', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 12 &minus; 3 &times; 2', work: '12 &minus; 3 = 9\n9 &times; 2 = 18', fix: '3 &times; 2 = 6\n12 &minus; 6 = 6', explain: 'Multiplication comes before subtraction, so 3 &times; 2 is done first.', misconception: 'Subtracted before multiplying' },
    { id: 'b19', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 18 &divide; 3 &times; 2', work: '3 &times; 2 = 6\n18 &divide; 6 = 3', fix: '18 &divide; 3 = 6\n6 &times; 2 = 12', explain: 'Multiplication and division are done in order from left to right, so 18 &divide; 3 comes first.', misconception: 'Multiplied before dividing (skipped left to right)' },
    { id: 'b20', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 2 + 3&sup2;', work: '2 + 3 = 5\n5&sup2; = 25', fix: '3&sup2; = 9\n2 + 9 = 11', explain: 'Exponents come before addition, and the exponent belongs to the 3 only.', misconception: 'Added before squaring' },
    { id: 'b21', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 4(3 + 2) &minus; 6 &divide; 2', work: '4 &times; 3 + 2 &minus; 6 &divide; 2\n= 12 + 2 &minus; 3\n= 11', fix: '4(5) &minus; 6 &divide; 2\n= 20 &minus; 3\n= 17', explain: 'The 4 multiplies the whole group (3 + 2). Add inside the parentheses first: 4 &times; 5 = 20, then 20 &minus; 3 = 17.', misconception: 'Multiplied only the first term in the parentheses' },
    { id: 'b22', band: 'middle', category: 'order-of-operations', problem: 'Simplify: 20 &minus; 4 + 6', work: '4 + 6 = 10\n20 &minus; 10 = 10', fix: '20 &minus; 4 = 16\n16 + 6 = 22', explain: 'Addition and subtraction are done in order from left to right, so 20 &minus; 4 comes first.', misconception: 'Added before subtracting (skipped left to right)' },
    { id: 'b23', band: 'middle', category: 'one-step-equations', problem: 'Solve: x + 7 = 15', work: 'x = 15 + 7\nx = 22', fix: 'x = 15 &minus; 7\nx = 8', explain: 'To undo + 7, subtract 7 from both sides. Check: 8 + 7 = 15.', misconception: 'Added 7 instead of subtracting it' },
    { id: 'b24', band: 'middle', category: 'one-step-equations', problem: 'Solve: 5x = 40', work: 'x = 40 &minus; 5\nx = 35', fix: 'x = 40 &divide; 5\nx = 8', explain: '5x means 5 times x, so undo it by dividing both sides by 5. Check: 5 &times; 8 = 40.', misconception: 'Subtracted instead of dividing' },
    { id: 'b25', band: 'middle', category: 'one-step-equations', problem: 'Solve: x &minus; 9 = 4', work: 'x = 4 &minus; 9\nx = &minus;5', fix: 'x = 4 + 9\nx = 13', explain: 'To undo &minus; 9, add 9 to both sides. Check: 13 &minus; 9 = 4.', misconception: 'Subtracted 9 instead of adding it' },
    { id: 'b26', band: 'middle', category: 'two-step-equations', problem: 'Solve: 4x + 3 = 27', work: '4x = 27 + 3\n4x = 30\nx = 7.5', fix: '4x = 27 &minus; 3\n4x = 24\nx = 6', explain: 'To undo + 3, subtract 3 from both sides, then divide by 4. Check: 4 &times; 6 + 3 = 27.', misconception: 'Added 3 instead of subtracting it' },
    { id: 'b27', band: 'middle', category: 'two-step-equations', problem: 'Solve: 3x &minus; 7 = 11', work: '3x = 11 &minus; 7\n3x = 4\nx = 4/3', fix: '3x = 11 + 7\n3x = 18\nx = 6', explain: 'To undo &minus; 7, add 7 to both sides, then divide by 3. Check: 3 &times; 6 &minus; 7 = 11.', misconception: 'Subtracted 7 instead of adding it' },
    { id: 'b28', band: 'middle', category: 'two-step-equations', problem: 'Solve: x/3 + 2 = 9', work: 'x/3 = 9 + 2\nx/3 = 11\nx = 33', fix: 'x/3 = 9 &minus; 2\nx/3 = 7\nx = 21', explain: 'Undo + 2 first by subtracting 2 from both sides, then multiply both sides by 3. Check: 21/3 + 2 = 9.', misconception: 'Added 2 instead of subtracting it' },
    { id: 'b29', band: 'middle', category: 'two-step-equations', problem: 'Solve: 5x + 10 = 35', work: 'Divide by 5: x + 10 = 7\nx = 7 &minus; 10\nx = &minus;3', fix: '5x = 35 &minus; 10\n5x = 25\nx = 5', explain: 'Dividing by 5 has to divide every term, the 10 included. It is simpler to subtract 10 first and then divide by 5. Check: 5 &times; 5 + 10 = 35.', misconception: 'Divided only some of the terms by 5' },
    { id: 'b30', band: 'middle', category: 'two-step-equations', problem: 'Solve: 4(x &minus; 2) = 20', work: '4x &minus; 2 = 20\n4x = 22\nx = 5.5', fix: '4x &minus; 8 = 20\n4x = 28\nx = 7', explain: 'The 4 multiplies both terms inside the parentheses, so 4 &times; 2 = 8 is subtracted. Check: 4(7 &minus; 2) = 4 &times; 5 = 20.', misconception: 'Distributed to only the first term' },
    { id: 'b31', band: 'middle', category: 'two-step-equations', problem: 'Solve: &minus;2x + 5 = 11', work: '&minus;2x = 11 &minus; 5\n&minus;2x = 6\nx = 6 &divide; 2\nx = 3', fix: '&minus;2x = 11 &minus; 5\n&minus;2x = 6\nx = 6 &divide; (&minus;2)\nx = &minus;3', explain: 'Divide both sides by &minus;2, not by 2. A positive divided by a negative is negative. Check: &minus;2 &times; (&minus;3) + 5 = 6 + 5 = 11.', misconception: 'Dropped the negative sign when dividing' },
    { id: 'b32', band: 'middle', category: 'fractions', problem: 'Add: 2/5 + 1/5', work: '2/5 + 1/5 = 3/10', fix: '2/5 + 1/5 = 3/5', explain: 'The denominators are already the same, so add the numerators and keep the denominator: two fifths and one fifth make three fifths.', misconception: 'Added the denominators' },
    { id: 'b33', band: 'middle', category: 'fractions', problem: 'Subtract: 3/4 &minus; 1/3', work: '3/4 &minus; 1/3 = 2/1 = 2', fix: '3/4 = 9/12 and 1/3 = 4/12\n9/12 &minus; 4/12 = 5/12', explain: 'Rewrite both fractions over a common denominator, 12, then subtract the numerators. The answer must be less than 3/4, so 2 cannot be right.', misconception: 'Subtracted the tops and the bottoms' },
    { id: 'b34', band: 'middle', category: 'fractions', problem: 'Multiply: 1/2 &times; 3/4', work: '1/2 &times; 3/4 = 2/4 &times; 3/4\n= 6/4 = 1 1/2', fix: '1/2 &times; 3/4 = (1 &times; 3)/(2 &times; 4)\n= 3/8', explain: 'Multiplying fractions needs no common denominator: multiply the numerators and multiply the denominators. Half of 3/4 is 3/8.', misconception: 'Kept a common denominator when multiplying' },
    { id: 'b35', band: 'middle', category: 'fractions', problem: 'Divide: 2/3 &divide; 4', work: '2/3 &divide; 4 = 2/3 &times; 4\n= 8/3', fix: '2/3 &divide; 4 = 2/3 &times; 1/4\n= 2/12 = 1/6', explain: 'Dividing by 4 means multiplying by its reciprocal, 1/4. Sharing 2/3 four ways gives a smaller number, not a bigger one.', misconception: 'Multiplied by 4 instead of by 1/4' },
    { id: 'b36', band: 'middle', category: 'fractions', problem: 'Which is larger: 3/8 or 2/5?', work: '3 is more than 2,\nso 3/8 is larger', fix: '3/8 = 15/40 and 2/5 = 16/40\n16/40 is more than 15/40,\nso 2/5 is larger', explain: 'Numerators can only be compared when the denominators match. Rewrite both fractions over 40 first.', misconception: 'Compared only the numerators' },
    { id: 'b37', band: 'middle', category: 'fractions', problem: 'Write 7/4 as a mixed number', work: '7 &divide; 4 = 1 remainder 3\n7/4 = 3 1/4', fix: '7 &divide; 4 = 1 remainder 3\n7/4 = 1 3/4', explain: 'The quotient, 1, is the whole number and the remainder, 3, goes over the 4. Check: 1 3/4 = 4/4 + 3/4 = 7/4.', misconception: 'Swapped the quotient and the remainder' },
    { id: 'b38', band: 'middle', category: 'exponents', problem: 'Simplify: &minus;4&sup2;', work: '&minus;4&sup2; = (&minus;4) &times; (&minus;4)\n= 16', fix: '&minus;4&sup2; = &minus;(4 &times; 4)\n= &minus;16', explain: 'The exponent belongs to the 4 only; the minus sign is applied after squaring. Only (&minus;4)&sup2; is 16.', misconception: 'Squared the minus sign too' },
    { id: 'b39', band: 'middle', category: 'exponents', problem: 'Simplify: (2x)&sup2;', work: '(2x)&sup2; = 2x&sup2;', fix: '(2x)&sup2; = 2x &times; 2x\n= 4x&sup2;', explain: 'The exponent applies to everything inside the parentheses, so the 2 is squared too: 2&sup2; = 4.', misconception: 'Squared only the x' },
    { id: 'b40', band: 'middle', category: 'exponents', problem: 'Simplify: 2&sup3; &times; 2&sup2;', work: '2&sup3; &times; 2&sup2; = 4&#8309;', fix: '2&sup3; &times; 2&sup2; = 2&#8309;\n= 32', explain: 'With the same base, keep the base and add the exponents. Check: 8 &times; 4 = 32, and 2&#8309; = 32.', misconception: 'Multiplied the bases' },
    { id: 'b41', band: 'middle', category: 'percents', problem: 'Find 15% of 80', work: '15% = 1.5\n1.5 &times; 80 = 120', fix: '15% = 0.15\n0.15 &times; 80 = 12', explain: 'Percent means per hundred: 15% = 15 &divide; 100 = 0.15. Fifteen percent of 80 has to be less than 80.', misconception: 'Wrote 15% as 1.5' },
    { id: 'b42', band: 'middle', category: 'percents', problem: 'A $50 shirt is 20% off. What is the sale price?', work: '20% of 50 = 0.20 &times; 50 = $10\nSale price = $10', fix: '0.20 &times; 50 = $10 off\n50 &minus; 10 = $40', explain: '$10 is the discount, not the price. Subtract it from $50.', misconception: 'Stopped at the discount amount' },
    { id: 'b43', band: 'middle', category: 'percents', problem: 'Increase 60 by 25%', work: '60 + 25 = 85', fix: '25% of 60 = 0.25 &times; 60 = 15\n60 + 15 = 75', explain: '25% is a part of 60, not the number 25. Find 25% of 60 first, which is 15, then add it on.', misconception: 'Added the percent as a number' },
    { id: 'b44', band: 'middle', category: 'percents', problem: 'Write 0.07 as a percent', work: '0.07 = 0.7%', fix: '0.07 &times; 100 = 7\n0.07 = 7%', explain: 'To change a decimal to a percent, multiply by 100: move the decimal point two places to the right, not one.', misconception: 'Moved the decimal point only one place' },
    { id: 'b45', band: 'middle', category: 'percents', problem: '18 is 40% of what number?', work: '40% = 0.4\n18 &times; 0.4 = 7.2', fix: '40% = 0.4\n0.4 &times; n = 18\nn = 18 &divide; 0.4 = 45', explain: '18 is the part, so the whole must be bigger than 18. Divide the part by the percent. Check: 0.4 &times; 45 = 18.', misconception: 'Multiplied by the percent instead of dividing' },
    { id: 'b46', band: 'middle', category: 'negative-numbers', problem: 'Evaluate: 6 &minus; (&minus;2)', work: '6 &minus; (&minus;2) = 6 &minus; 2\n= 4', fix: '6 &minus; (&minus;2) = 6 + 2\n= 8', explain: 'Subtracting a negative is the same as adding its opposite, so 6 &minus; (&minus;2) = 6 + 2 = 8.', misconception: 'Subtracted the 2 instead of adding it' },
    { id: 'b47', band: 'middle', category: 'negative-numbers', problem: 'Evaluate: &minus;3 &minus; 5', work: '&minus;3 &minus; 5 = &minus;2', fix: '&minus;3 &minus; 5 = &minus;3 + (&minus;5)\n= &minus;8', explain: 'Start at &minus;3 and move 5 more to the left on the number line to reach &minus;8. The work found the difference between 3 and 5 instead.', misconception: 'Found the difference of 3 and 5' },
    { id: 'b48', band: 'middle', category: 'negative-numbers', problem: 'Multiply: (&minus;4)(&minus;6)', work: '(&minus;4)(&minus;6) = &minus;24', fix: '(&minus;4)(&minus;6) = 24', explain: 'A negative times a negative is positive: 4 &times; 6 = 24, and the two negative signs make the product positive.', misconception: 'Thought a negative times a negative is negative' },
    { id: 'b49', band: 'middle', category: 'negative-numbers', problem: 'Divide: &minus;20 &divide; (&minus;4)', work: '&minus;20 &divide; (&minus;4) = &minus;5', fix: '&minus;20 &divide; (&minus;4) = 5', explain: 'A negative divided by a negative is positive. Check: &minus;4 &times; 5 = &minus;20.', misconception: 'Thought a negative divided by a negative is negative' },
    { id: 'b50', band: 'middle', category: 'negative-numbers', problem: 'Order from least to greatest: &minus;2, &minus;7, 3, &minus;1', work: '&minus;1, &minus;2, &minus;7, 3', fix: '&minus;7, &minus;2, &minus;1, 3', explain: 'On the number line, &minus;7 is farthest to the left, so it is the least. For negative numbers, a bigger digit means a smaller number.', misconception: 'Ordered the negatives by the size of the digit' },
    { id: 'b51', band: 'middle', category: 'ratios-rates', problem: 'A recipe uses 2 cups of flour for every 3 cups of milk. How much flour goes with 9 cups of milk?', work: '9 &minus; 3 = 6 more cups of milk\n2 + 6 = 8 cups of flour', fix: '9 &divide; 3 = 3, so the recipe is tripled\n2 &times; 3 = 6 cups of flour', explain: 'A ratio grows by multiplying, not by adding. The milk went from 3 to 9 cups, three times as much, so the flour triples too.', misconception: 'Added the difference instead of scaling' },
    { id: 'b52', band: 'middle', category: 'ratios-rates', problem: 'A car goes 150 miles in 3 hours. What is its speed in miles per hour?', work: '3 &divide; 150 = 0.02 miles per hour', fix: '150 &divide; 3 = 50 miles per hour', explain: 'Miles per hour means miles divided by hours, so the 150 miles goes first: 150 &divide; 3 = 50.', misconception: 'Divided the wrong way' },
    { id: 'b53', band: 'middle', category: 'ratios-rates', problem: 'Which is the better buy: 3 for $4.50 or 5 for $6.50?', work: '$4.50 is less than $6.50,\nso 3 for $4.50 is the better buy', fix: '$4.50 &divide; 3 = $1.50 each\n$6.50 &divide; 5 = $1.30 each\nso 5 for $6.50 is the better buy', explain: 'The packs hold different numbers of items, so compare the price of one item, not the totals.', misconception: 'Compared the totals, not the unit prices' },
    { id: 'b54', band: 'middle', category: 'ratios-rates', problem: 'Red and blue marbles are in the ratio 3:5. There are 24 marbles. How many are red?', work: '24 &divide; 3 = 8 red', fix: '3 + 5 = 8 parts\n24 &divide; 8 = 3 marbles in each part\n3 &times; 3 = 9 red', explain: 'The ratio has 3 + 5 = 8 parts in all, so each part is 24 &divide; 8 = 3 marbles. Check: 9 red and 15 blue make 24.', misconception: 'Divided by one part instead of the total parts' },
    { id: 'b55', band: 'middle', category: 'ratios-rates', problem: 'Solve the proportion: 5/8 = x/24', work: '5x = 8 &times; 24\n5x = 192\nx = 38.4', fix: '8x = 5 &times; 24\n8x = 120\nx = 15', explain: 'Cross-multiply along the diagonals: 5 goes with 24 and 8 goes with x. Check: 15/24 = 5/8.', misconception: 'Cross-multiplied the wrong pairs' },
    { id: 'b56', band: 'middle', category: 'ratios-rates', problem: 'How many minutes are in 2.5 hours?', work: '2.5 hours = 2 hours 50 minutes\n120 + 50 = 170 minutes', fix: '0.5 hours = half of 60 = 30 minutes\n120 + 30 = 150 minutes', explain: 'An hour has 60 minutes, not 100, so 0.5 hours is half an hour, 30 minutes. Or multiply: 2.5 &times; 60 = 150.', misconception: 'Read 0.5 hours as 50 minutes' },
    { id: 'b57', band: 'middle', category: 'expressions', problem: 'Simplify: 3(2x + 4)', work: '3(2x + 4) = 6x + 4', fix: '3(2x + 4) = 6x + 12', explain: 'The 3 multiplies both terms inside the parentheses: 3 &times; 2x = 6x and 3 &times; 4 = 12.', misconception: 'Distributed to only the first term' },
    { id: 'b58', band: 'middle', category: 'expressions', problem: 'Simplify: 4x + 3x', work: '4x + 3x = 7x&sup2;', fix: '4x + 3x = 7x', explain: 'Adding like terms adds the numbers in front and keeps the variable the same: 4 x&rsquo;s and 3 x&rsquo;s make 7 x&rsquo;s.', misconception: 'Multiplied the variables when adding' },
    { id: 'b59', band: 'middle', category: 'expressions', problem: 'Simplify: 2x + 5y', work: '2x + 5y = 7xy', fix: '2x + 5y cannot be combined:\nit is already simplified', explain: 'Only like terms can be combined. x and y are different variables, so 2x + 5y stays as it is.', misconception: 'Combined unlike terms' },
    { id: 'b60', band: 'middle', category: 'expressions', problem: 'Simplify: &minus;2(x &minus; 3)', work: '&minus;2(x &minus; 3) = &minus;2x &minus; 6', fix: '&minus;2(x &minus; 3) = &minus;2x + 6', explain: 'Multiply &minus;2 by each term: &minus;2 &times; x = &minus;2x and &minus;2 &times; (&minus;3) = +6, because a negative times a negative is positive.', misconception: 'Lost the sign on the second term' },
    { id: 'b61', band: 'middle', category: 'expressions', problem: 'Evaluate 3x&sup2; when x = 4', work: '3x&sup2; = (3 &times; 4)&sup2;\n= 12&sup2; = 144', fix: '3x&sup2; = 3 &times; 4&sup2;\n= 3 &times; 16 = 48', explain: 'The exponent belongs to the x only. Square 4 first to get 16, then multiply by 3.', misconception: 'Squared the 3 along with the x' },
    { id: 'b62', band: 'middle', category: 'geometry', problem: 'Find the area of a triangle with base 10 and height 6.', work: 'A = 10 &times; 6 = 60', fix: 'A = 1/2 &times; 10 &times; 6 = 30', explain: 'A triangle is half of the rectangle with the same base and height.', misconception: 'Forgot the 1/2' },
    { id: 'b63', band: 'middle', category: 'geometry', problem: 'Find the area of a circle with diameter 10. Use 3.14 for &pi;.', work: 'A = 3.14 &times; 10&sup2;\n= 3.14 &times; 100 = 314', fix: 'r = 10 &divide; 2 = 5\nA = 3.14 &times; 5&sup2;\n= 3.14 &times; 25 = 78.5', explain: 'The area formula uses the radius, which is half the diameter: r = 5, not 10.', misconception: 'Used the diameter as the radius' },
    { id: 'b64', band: 'middle', category: 'geometry', problem: 'A right triangle has legs 6 and 8. How long is the hypotenuse?', work: '6&sup2; + 8&sup2; = c&sup2;\n36 + 64 = 100\nc = 100', fix: '6&sup2; + 8&sup2; = c&sup2;\n36 + 64 = 100, so c&sup2; = 100\nc = 10', explain: '100 is c&sup2;, not c. Take the square root: 10 &times; 10 = 100, so c = 10.', misconception: 'Forgot to take the square root' },
    { id: 'b65', band: 'middle', category: 'geometry', problem: 'Find the volume of a box that is 4 by 3 by 5.', work: 'V = 4 + 3 + 5 = 12', fix: 'V = 4 &times; 3 &times; 5 = 60', explain: 'Volume is length &times; width &times; height: the number of unit cubes that fill the box.', misconception: 'Added the dimensions instead of multiplying' },
    { id: 'b66', band: 'middle', category: 'geometry', problem: 'Find the perimeter of a rectangle that is 7 by 4.', work: 'P = 7 &times; 4 = 28', fix: 'P = 7 + 4 + 7 + 4 = 22', explain: 'Perimeter is the distance around the shape, so add all four sides. 7 &times; 4 = 28 is the area.', misconception: 'Found the area instead of the perimeter' }
  ];

  /* ---------- "Add to question bank" (WM21, AI-474) ----------
     A chosen problem as a bank question in plain text: the fields are HTML (entities, '\n' or <br> between lines of work), so
     the entities this bank uses become their characters and the lines of work are joined with " → ". The question stands alone:
     the problem, the student's mistaken work, and the ask; the answer is the explanation of the mistake and the correct work.
     Only <br> is read as markup (a custom problem's lines); any other text is kept as typed, and 030 shows it as text. */
  var ENT = { minus: '−', times: '×', divide: '÷', sup1: '¹', sup2: '²', sup3: '³', rsquo: '’', lsquo: '‘',
    ldquo: '“', rdquo: '”', middot: '·', pi: 'π', mdash: '—', ndash: '–', nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
    le: '≤', ge: '≥', ne: '≠', deg: '°', radic: '√', frac12: '½' };
  function plain(html) {
    return String(html == null ? '' : html).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,8});/gi, function (m, e) {
      if (e.charAt(0) === '#') {
        var n = e.charAt(1) === 'x' || e.charAt(1) === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : m;
      }
      return Object.prototype.hasOwnProperty.call(ENT, e) ? ENT[e] : (Object.prototype.hasOwnProperty.call(ENT, e.toLowerCase()) ? ENT[e.toLowerCase()] : m);
    });
  }
  function lines(html) {
    return String(html == null ? '' : html).split(/\n|<br\s*\/?>/i).map(function (l) { return plain(l).replace(/\s+/g, ' ').trim(); }).filter(Boolean).reduce(function (acc, l) { return acc ? acc + (/[,;]$/.test(acc) ? ' ' : ' → ') + l : l; }, '');
  }
  function bankItems(problems) {
    var labels = {};
    CATEGORIES.forEach(function (c) { labels[c.id] = c.label; });
    var out = [];
    (Array.isArray(problems) ? problems : []).forEach(function (p) {
      if (!p) return;
      var prob = lines(p.problem), work = lines(p.work), fix = lines(p.fix), why = lines(p.explain);
      if (!prob || !work || !fix) return;
      var end = /[.?!]$/.test(prob) ? '' : '.';
      out.push({
        prompt: 'Find the mistake. Problem: ' + prob + end + ' A student’s work: ' + work + '. What is the mistake, and what is the correct answer?',
        answer: (p.misconception ? 'The mistake: ' + plain(p.misconception).replace(/[.\s]+$/, '') + '. ' : '') + (why ? why + (/[.?!]$/.test(why) ? ' ' : '. ') : '') + 'Correct work: ' + fix,
        unit: labels[p.category] || 'Other',
        tags: ['math', 'find-the-mistake', String(p.category || 'other')]
      });
    });
    return out;
  }

  root.MftmBank = { CATEGORIES: CATEGORIES, BANDS: BANDS, BUILTIN: BUILTIN, bankItems: bankItems, plain: plain };
})(typeof globalThis !== 'undefined' ? globalThis : this);
