/* go-examples.js — one worked example of each organizer for 120 Graphic
   Organizer Maker (G31, AI-189): what "Load an example" fills in, and the
   fixtures the suites render. Content only; GoCore.clean() is applied by the
   reader. Written for grades 6 to 8, one subject each, checked by a second
   model (HISTORY.md, AI-189). */
(function (root) {
  'use strict';
  var EXAMPLES = {
    'venn': {
      title: 'Frogs and toads',
      headings: { a: 'Frogs', b: 'Toads', c: 'Both' },
      items: {
        left: 'Smooth, moist skin\nLong back legs for jumping\nUsually live in or near water',
        both: 'Amphibians\nLay eggs in water\nStart life as tadpoles\nEat insects',
        right: 'Dry, bumpy skin\nShorter legs for hopping\nOften live farther from water'
      }
    },
    'tchart': {
      title: 'Should our school have a four-day week?',
      count: 3,
      headings: { a: 'Pros', b: 'Cons' },
      items: {
        l1: 'A longer weekend to rest', r1: 'Longer school days',
        l2: 'Can lower bus and building costs', r2: 'Some families need childcare on the fifth day',
        l3: 'Time for appointments without missing class', r3: 'Often less class time each week'
      }
    },
    'cause-effect': {
      title: 'The water cycle',
      count: 3,
      headings: { a: 'Cause', b: 'Effect' },
      items: {
        c1: 'The sun heats water in oceans and lakes', e1: 'Water evaporates and rises as water vapor',
        c2: 'Water vapor cools high in the air', e2: 'It condenses into tiny drops that form clouds',
        c3: 'The drops in clouds grow too heavy', e3: 'Water falls as rain, snow, sleet or hail'
      }
    },
    'sequence': {
      title: 'Solving a two-step equation: 3x + 5 = 20',
      count: 4,
      headings: { s1: 'First', s2: 'Next', s3: 'Then', s4: 'Finally' },
      items: {
        t1: 'Subtract 5 from both sides: 3x = 15',
        t2: 'Divide both sides by 3: x = 5',
        t3: 'Check: put 5 back in for x. 3(5) + 5 = 15 + 5 = 20',
        t4: 'Both sides match, so x = 5 is the answer'
      }
    },
    'kwl': {
      title: 'Ancient Egypt',
      headings: { k: 'What I Know', w: 'What I Want to Know', l: 'What I Learned' },
      items: {
        k: 'The pyramids are in Egypt\nThe Nile River runs through it',
        w: 'How were the pyramids built?\nWhat did people eat?',
        l: ''
      }
    },
    'main-idea': {
      title: 'Exercise helps the brain',
      count: 3,
      headings: { main: 'Main Idea', detail: 'Detail' },
      items: {
        main: 'Regular exercise is good for the brain as well as the body.',
        d1: 'Exercise sends more blood and oxygen to the brain.',
        d2: 'Being active helps people sleep better, and sleep helps the brain rest.',
        d3: 'Many people find it easier to focus after a short walk.'
      }
    }
  };
  root.GoExamples = EXAMPLES;
  if (typeof module !== 'undefined' && module.exports) module.exports = EXAMPLES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
