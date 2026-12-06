/* td-examples.js — 122 Tape Diagram Builder's built-in examples ("Load an example").
   `TapeExamples`: a list of { id, name, model }, each model in td-core.js's shape.
   The answers are not stored here: the page and the tests work them out with
   TapeModel.solve(), and td-core.test.mjs pins every value. (M20, AI-192.) */
(function (root) {
  'use strict';
  root.TapeExamples = [
    {
      id: 'ratio', name: 'Ratio: red and blue marbles',
      model: {
        problem: 'The ratio of red to blue marbles is 3 : 5. There are 40 marbles. How many of each?',
        tapes: [{ label: 'Marbles', segments: [{ units: 3, label: 'Red', shade: 1 }, { units: 5, label: 'Blue', shade: 2 }] }],
        total: { tape: 0, label: '40 marbles', where: 'above' },
        known: { where: 'total', value: '40' }
      }
    },
    {
      id: 'fraction', name: 'Fraction: students who walked',
      model: {
        problem: '3/4 of the 24 students walked to school. How many students walked?',
        tapes: [{ label: 'Students', segments: [{ units: 3, label: 'Walked', shade: 3 }, { units: 1, label: 'Did not walk', shade: 0 }] }],
        total: { tape: 0, label: '24 students', where: 'above' },
        known: { where: 'total', value: '24' }
      }
    },
    {
      id: 'percent', name: 'Percent: 35% of 80',
      model: {
        problem: 'Find 35% of 80. (Each unit is 5%.)',
        tapes: [{ label: '', segments: [{ units: 7, label: '35%', shade: 4 }, { units: 13, label: '65%', shade: 0 }] }],
        total: { tape: 0, label: '100% = 80', where: 'above' },
        known: { where: 'total', value: '80' }
      }
    },
    {
      id: 'comparison', name: 'Comparison: Ana and Ben’s stickers',
      model: {
        problem: 'Ana has 12 more stickers than Ben. Together they have 52 stickers. How many does each have?',
        tapes: [
          { label: 'Ben', segments: [{ units: 1, label: 'Ben', shade: 2 }] },
          { label: 'Ana', segments: [{ units: 1, label: 'Same as Ben', shade: 2 }, { fixed: '12', label: '12 more', shade: 5 }] }
        ],
        total: { tape: -1, label: '52 stickers', where: 'above' },
        known: { where: 'total', value: '52' }
      }
    },
    {
      id: 'discount', name: 'Discount: a jacket at 25% off',
      model: {
        problem: 'A $60 jacket is 25% off. What is the sale price?',
        money: true,
        tapes: [{ label: 'Price', segments: [{ units: 1, label: 'Discount (25%)', shade: 6 }, { units: 3, label: 'Sale price', shade: 0 }] }],
        total: { tape: 0, label: '$60', where: 'above' },
        known: { where: 'total', value: '60' }
      }
    },
    {
      id: 'whole', name: 'Find the whole: boys in a class',
      model: {
        problem: '2/5 of a class are boys. There are 12 boys. How many students are in the class?',
        tapes: [{ label: 'Class', segments: [{ units: 2, label: 'Boys', shade: 2 }, { units: 3, label: 'Girls', shade: 0 }] }],
        total: { tape: 0, label: '?', where: 'above' },
        known: { where: 'segment', tape: 0, seg: 0, value: '12' }
      }
    }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
