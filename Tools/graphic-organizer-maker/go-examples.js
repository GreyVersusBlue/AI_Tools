/* go-examples.js — one worked example of each organizer for 120 Graphic
   Organizer Maker (G31, AI-189): what "Load an example" fills in, and the
   fixtures the suites render. Content only; GoCore.clean() is applied by the
   reader. Written for grades 6 to 8, one subject each, checked by a second
   model (HISTORY.md, AI-189; the last seven, AI-352). */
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
    },
    'swbst': {
      title: 'The Three Little Pigs',
      headings: { who: 'Somebody', want: 'Wanted', but: 'But', so: 'So', then: 'Then' },
      items: {
        who: 'The third little pig',
        want: 'To build a house that would keep him safe',
        but: 'A hungry wolf wanted to eat him',
        so: 'He took the time to build his house out of bricks',
        then: 'The wolf blew down the straw and stick houses, but not the brick one, and the pig stayed safe'
      }
    },
    'fishbone': {
      title: 'What caused the Dust Bowl?',
      count: 4,
      headings: { effect: 'Effect', b1: 'Drought', b2: 'Plowing', b3: 'Wind', b4: 'Prices' },
      items: {
        effect: 'Huge dust storms ruined farms on the Great Plains in the 1930s',
        c1: 'Years of very little rain dried out the soil',
        c2: 'Farmers plowed up the prairie grass that held the soil in place',
        c3: 'Strong winds lifted the loose, dry topsoil into the air',
        c4: 'High wheat prices during World War I, then low prices in the 1920s, pushed farmers to plow more and more land'
      }
    },
    'four-square': {
      title: 'Persuasive paragraph: a longer lunch break',
      headings: { center: 'Main Idea', q1: 'Reason 1', q2: 'Reason 2', q3: 'Reason 3', q4: 'Conclusion' },
      items: {
        center: 'Our school should make the lunch break ten minutes longer.',
        q1: 'Running and playing keep students healthy.',
        q2: 'Students focus better in class after a longer break.',
        q3: 'Time with friends builds teamwork.',
        q4: 'Ten more minutes would help students learn and feel good.'
      }
    },
    'web': {
      title: 'Photosynthesis',
      count: 6,
      headings: { center: 'Topic', spoke: 'Idea' },
      items: {
        center: 'Photosynthesis',
        s1: 'Takes place in the chloroplasts of plant cells',
        s2: 'Uses energy from sunlight',
        s3: 'Needs carbon dioxide from the air',
        s4: 'Needs water taken up by the roots',
        s5: 'Makes glucose, a sugar the plant uses for food',
        s6: 'Releases oxygen into the air'
      }
    },
    'problem-solution': {
      title: 'Wasted food in the cafeteria',
      count: 2,
      headings: { problem: 'Problem', solution: 'Solution', result: 'Result' },
      items: {
        problem: 'Too much food is thrown away in our school cafeteria.',
        s1: 'Set up a share table for unopened food and drinks',
        r1: 'Other students can take it, so less food is wasted',
        s2: 'Let students take only the items they plan to eat',
        r2: 'Less food ends up on trays and in the trash'
      }
    },
    'matrix': {
      title: 'The three kinds of rock',
      count: 3,
      cols: 3,
      headings: { corner: 'Kind of rock', c1: 'Igneous', c2: 'Sedimentary', c3: 'Metamorphic',
        r1: 'How it forms', r2: 'Example', r3: 'Clue to look for' },
      items: {
        r1c1: 'Melted rock (magma or lava) cools and hardens',
        r1c2: 'Sand, mud or shells settle in layers and are cemented together',
        r1c3: 'Heat and pressure change an existing rock without melting it',
        r2c1: 'Granite, basalt',
        r2c2: 'Sandstone, limestone',
        r2c3: 'Marble, slate',
        r3c1: 'Crystals that grow together, or glassy rock',
        r3c2: 'Layers, and sometimes fossils',
        r3c3: 'Some have bands or stripes'
      }
    },
    'flow': {
      title: 'How a bill becomes a law',
      count: 5,
      headings: { start: 'Start', end: 'End' },
      items: {
        t1: 'A member of Congress introduces the bill',
        t2: 'A committee studies the bill and votes on it',
        t3: 'The whole chamber debates and votes; if it passes, it goes to the other chamber',
        t4: 'The other chamber does the same, and both must pass the exact same version',
        t5: 'The President signs it into law (or vetoes it; Congress can override with a two-thirds vote in each chamber)'
      }
    }
  };
  root.GoExamples = EXAMPLES;
  if (typeof module !== 'undefined' && module.exports) module.exports = EXAMPLES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
