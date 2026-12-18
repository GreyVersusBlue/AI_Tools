/* Art Critique Worksheet Generator: the word bank and the sentence stems (WG21, 2026-12).
   Pure data and pure helpers, no storage, no DOM. The page turns these into the printed box,
   the stems under each step and the projected "Project critique" view.

   ELEMENTS (7) and PRINCIPLES (9) are the seven elements and nine principles of art that a
   grade 6 to 8 art class names. Each term has `kid`, a one-sentence definition written for
   that grade, and `words`, four to six describing words a student can borrow.

   STEMS[mode][stepKey] is five sentence starters per step, for the two worksheet modes
   ('other': critiquing someone else's work; 'self': reflecting on my own). The four step
   keys are the same ones the page's default steps use: describe, analyze, interpret, judge.
   A blank is written ____ and a choice in brackets, (like / this). */
(function (global) {
  'use strict';

  var ELEMENTS = [
    { term: 'line', kid: 'A mark made by a moving point, like a pencil stroke, or the edge where one area meets another.',
      words: ['thin', 'thick', 'curved', 'jagged', 'straight', 'wavy'] },
    { term: 'shape', kid: 'A flat area with edges you can see, like a circle, a square or a free-form blob.',
      words: ['geometric', 'organic', 'angular', 'rounded', 'overlapping'] },
    { term: 'form', kid: 'A three-dimensional object, or a shape that looks 3-D, with height, width and depth.',
      words: ['solid', 'bulky', 'rounded', 'hollow', 'sculptural'] },
    { term: 'space', kid: 'The area around, between and inside things, from crowded to empty and from near to far.',
      words: ['crowded', 'open', 'deep', 'flat', 'layered'] },
    { term: 'color', kid: 'The hue we see, such as red or blue, plus how bright and how strong it looks.',
      words: ['warm', 'cool', 'bright', 'dull', 'bold', 'muted'] },
    { term: 'value', kid: 'How light or dark something is, from white through the grays to black.',
      words: ['light', 'dark', 'shadowy', 'pale', 'gradual'] },
    { term: 'texture', kid: 'How a surface feels, or how it looks as if it would feel if you touched it.',
      words: ['rough', 'smooth', 'bumpy', 'soft', 'scratchy', 'glossy'] }
  ];

  var PRINCIPLES = [
    { term: 'balance', kid: 'How the visual weight is spread out so the artwork feels steady or lopsided.',
      words: ['symmetrical', 'asymmetrical', 'steady', 'lopsided', 'even'] },
    { term: 'contrast', kid: 'A strong difference, such as light next to dark, that makes things stand out.',
      words: ['sharp', 'bold', 'striking', 'subtle', 'strong'] },
    { term: 'emphasis', kid: 'The part the artist wants you to notice first, called the focal point.',
      words: ['focal', 'dominant', 'eye-catching', 'highlighted', 'central'] },
    { term: 'movement', kid: 'How the artist leads your eye through the artwork, or makes things look as if they are moving.',
      words: ['flowing', 'swirling', 'energetic', 'still', 'directional'] },
    { term: 'pattern', kid: 'A shape, line or color that repeats in a planned way.',
      words: ['repeating', 'regular', 'decorative', 'planned', 'busy'] },
    { term: 'rhythm', kid: 'A beat made when parts repeat with spaces between them, so your eye moves along like it follows music.',
      words: ['steady', 'lively', 'flowing', 'irregular', 'bouncy'] },
    { term: 'unity', kid: 'How well all the parts fit together so the artwork feels like one whole.',
      words: ['harmonious', 'connected', 'cohesive', 'scattered', 'complete'] },
    { term: 'variety', kid: 'Using different shapes, colors or lines to keep the artwork interesting.',
      words: ['varied', 'diverse', 'mixed', 'lively', 'rich'] },
    { term: 'proportion', kid: 'How the size of one part compares with the other parts or with the whole.',
      words: ['realistic', 'exaggerated', 'oversized', 'tiny', 'in scale'] }
  ];

  var STEMS = {
    other: {
      describe: [
        'The artwork shows ____.',
        'The artist used ____ (medium) to make it.',
        'The main colors are ____ and ____.',
        'I notice lines that are ____ and shapes that are ____.',
        'In the background there is ____, and in front there is ____.'
      ],
      analyze: [
        'My eye goes first to ____ because ____.',
        'The artist uses (line / shape / color / texture) to ____.',
        'The artwork feels (balanced / unbalanced) because ____.',
        'The contrast between ____ and ____ makes ____ stand out.',
        'I see a repeating ____ that creates (pattern / rhythm).'
      ],
      interpret: [
        'This artwork makes me feel ____ because ____.',
        'I think the artist wants us to understand ____.',
        'The title suggests ____.',
        'The (color / object) ____ might stand for ____.',
        'This piece reminds me of ____ because ____.'
      ],
      judge: [
        'I think this artwork is (very / somewhat / not yet) successful because ____.',
        'The strongest part is ____ because ____.',
        'One suggestion I would give is ____ so that ____.',
        'The artist showed skill in ____, which I can see in ____.',
        'My opinion is based on ____, which I can see in the artwork.'
      ]
    },
    self: {
      describe: [
        'My artwork shows ____.',
        'I used ____ (medium) to make it.',
        'The main colors I chose are ____ and ____.',
        'I used lines that are ____ and shapes that are ____.',
        'In the background I put ____, and in front I put ____.'
      ],
      analyze: [
        'I want the viewer’s eye to go first to ____ because ____.',
        'I used (line / shape / color / texture) to ____.',
        'I tried to make my artwork feel (balanced / unbalanced) by ____.',
        'I used contrast between ____ and ____ to make ____ stand out.',
        'I repeated ____ to make (pattern / rhythm).'
      ],
      interpret: [
        'I want my artwork to make people feel ____.',
        'The idea I wanted to show is ____.',
        'I chose my title because ____.',
        'I used the (color / object) ____ to stand for ____.',
        'This piece connects to my life because ____.'
      ],
      judge: [
        'I think my artwork is (very / somewhat / not yet) successful because ____.',
        'The strongest part of my piece is ____ because ____.',
        'Next time I would change ____ so that ____.',
        'A skill I used well was ____, which shows in ____.',
        'I can point to ____ in my artwork as evidence for my opinion.'
      ]
    }
  };

  /* stemsFor(mode, stepKey): a copy of the stems, [] for a step the bank does not know
     (a teacher may have added or renamed steps in a shared worksheet). */
  function stemsFor(mode, stepKey) {
    var m = STEMS[mode === 'self' ? 'self' : 'other'];
    var list = Object.prototype.hasOwnProperty.call(m, stepKey) ? m[stepKey] : [];
    return list.slice();
  }

  /* cleanBank(b): the saved `bank` field, or null when neither box is ticked. */
  function cleanBank(b) {
    if (!b || typeof b !== 'object') return null;
    var out = { words: b.words === true, stems: b.stems === true };
    return (out.words || out.stems) ? out : null;
  }

  /* terms(): ELEMENTS then PRINCIPLES, each tagged with its group. */
  function terms() {
    return ELEMENTS.map(function (e) { return { term: e.term, kid: e.kid, words: e.words.slice(), group: 'element' }; })
      .concat(PRINCIPLES.map(function (p) { return { term: p.term, kid: p.kid, words: p.words.slice(), group: 'principle' }; }));
  }

  global.AcwWords = { ELEMENTS: ELEMENTS, PRINCIPLES: PRINCIPLES, STEMS: STEMS, stemsFor: stemsFor, cleanBank: cleanBank, terms: terms };
})(typeof globalThis !== 'undefined' ? globalThis : this);
