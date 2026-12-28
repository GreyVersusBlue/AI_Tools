/* ss-content.js — the sentences of 128 Solar System Scale (S14, AI-199): the predict questions
   and their explanations, the labels that say a picture is not to scale, the presets' captions and
   the walk instructions for the sheet. `window.ScaleContent`. Plain data and two small functions
   that fill in numbers from ScaleModel; no DOM, no storage. Every fact here was checked by a second
   model before the last commit (the report names the count). */
(function (global) {
  'use strict';

  /* The three predict questions (SimKit.predict). The class chooses; the teacher taps it; the page
     reveals. The numbers in each explanation are the ones the page computes for a 24 cm Sun. */
  var PREDICTS = [
    { id: 'earth-size',
      question: 'The Sun is a basketball. How big is Earth, to the same scale?',
      choices: [
        { id: 'marble', label: 'A marble (about 15 mm)' },
        { id: 'bead', label: 'A small bead (about 2 mm)' },
        { id: 'salt', label: 'A grain of salt (about 0.3 mm)' }
      ],
      answer: 'bead',
      explain: 'The Sun is about 109 Earths across (1,392,700 km against 12,742 km). A basketball is about 24 cm, so Earth is 24 cm ÷ 109 = 2.2 mm: a small bead.' },
    { id: 'earth-distance',
      question: 'The Sun is a basketball. How far away is Earth, to the same scale?',
      choices: [
        { id: 'near', label: 'About 2 m' },
        { id: 'mid', label: 'About 25 m' },
        { id: 'far', label: 'About 250 m' }
      ],
      answer: 'mid',
      explain: 'Earth is on average 149.6 million km from the Sun, about 107 Sun-widths. 107 basketballs side by side is 107 × 24 cm, about 26 m (25.8 m exactly), about the length of a basketball court.' },
    { id: 'fastest',
      question: 'Which planet moves fastest along its orbit?',
      choices: [
        { id: 'mercury', label: 'Mercury' },
        { id: 'earth', label: 'Earth' },
        { id: 'neptune', label: 'Neptune' }
      ],
      answer: 'mercury',
      explain: 'Mercury, the closest, moves fastest: about 48 km/s, against Earth\'s 30 km/s and Neptune\'s 5 km/s. The farther out a planet is, the slower it moves, because the Sun\'s pull is weaker there.' }
  ];

  /* What is true of each picture, written on it (and in the snapshot's caption). */
  var HONESTY = {
    readable: 'Not to scale: planets are drawn far too big, and the orbits are squeezed so they fit (square-root spacing).',
    readableTrue: 'Jupiter and Saturn are to scale with the Sun (40 px wide); smaller planets are shown as the smallest dot. Orbits are squeezed to fit: not to scale.',
    scale: 'Distances to scale: 9 px is 1 AU. The dots are far bigger than the Sun and planets really are.',
    scaleZoom: 'Distances to scale: 135 px is 1 AU. The dots are far bigger than the Sun and planets really are.',
    walk: 'Sizes to one scale, distances to another. A dot on the strip marks a place; the planet is far smaller.'
  };

  /* One line under the orbits: why they are drawn as circles. */
  var CIRCLES = 'Orbits are drawn as circles, centered on the Sun. Real orbits are slightly oval, with the Sun a little off-center. Mercury\'s is the most oval: its distance from the Sun swings from 46 to 70 million km, yet its shape is within 3 percent of a circle.';

  /* Presets (the "Start from" menu). */
  var PRESET_LABELS = {
    readable: 'Readable system',
    inner: 'True distances (inner zoom)',
    basketball: 'Basketball model',
    grapefruit: 'Grapefruit model',
    neptune: 'How far is Neptune? (walk it)'
  };

  function walkInstructions(S, sunNoun, paceM, neptuneM, neptunePaces) {
    return [
      'Put ' + sunNoun + ' (' + S + ' cm across) on a start line. It is the Sun.',
      'Count a pace as ' + paceM + ' m (measure yours and change it on the screen if it differs). Walk the paces in the table from the Sun to each planet in a straight line and mark each stop. Neptune is ' + neptuneM + ' away: ' + neptunePaces + '.',
      'Hold up the size in the last column. A bead or a seed of that size is the whole planet.',
      'Then mark each planet on the number line below.'
    ];
  }

  global.ScaleContent = { PREDICTS: PREDICTS, HONESTY: HONESTY, CIRCLES: CIRCLES, PRESET_LABELS: PRESET_LABELS, walkInstructions: walkInstructions };
})(typeof window !== 'undefined' ? window : this);
