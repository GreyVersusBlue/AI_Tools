/* ce-data.js — the parts 104 Cell Explorer draws and the words it says about
   them. `window.CellData`. Improvement list S15 (AI-127, 2026-12-04). Pure: no
   DOM, no storage.

   An organelle is
     { id, name, job, stopped, animal, plant, note?, plantName?, plantJob?, plantStopped? }
   `job` is what the part does (under 120 characters, grade 6 to 8 words);
   `stopped` is the one-line "if this stopped" consequence the card shows.
   `animal` and `plant` say which of the two drawings shows it. The vacuole is
   one part in both cells, so it is one entry: the plant cell's large central
   vacuole has a name, a job and a consequence of its own (`plantName`,
   `plantJob`, `plantStopped`), and `view(id, type)` gives the words for one
   cell. The animal drawing shows 9 parts and the plant drawing 10; 8 are in
   both (everything but the lysosome, the cell wall and the chloroplast).

   The lysosome is drawn only in the animal cell. That is a drawing choice
   (the usual middle school model), not a claim that plant cells have none:
   its note says plant cells do much of this job in the vacuole, and nothing
   on the page says plant cells lack lysosomes (the spec's "Do not").

   ORDER is the order Tab visits the parts in, outside in. `quizOrder(type,
   seed)` is the teacher-run quiz's order: a Fisher-Yates shuffle of the
   cell's parts drawn by Grouping.rng(seed) (_shared/grouping.js, loaded
   first), so the same seed gives the same order on any machine.

   The words were read for correctness by a second model before shipping
   (HISTORY.md, AI-127). NGSS MS-LS1-2. The pure suite is
   Tools/cell-explorer/test/ce-data.test.mjs. */
(function (global) {
  'use strict';

  var ORGANELLES = [
    { id: 'wall', name: 'Cell wall', animal: false, plant: true,
      job: 'A rigid outer layer that supports and protects the cell.',
      stopped: 'The cell would lose its firm shape and could burst if it took in too much water.' },
    { id: 'membrane', name: 'Cell membrane', animal: true, plant: true,
      job: 'Controls what enters and leaves the cell.',
      stopped: 'The cell could not keep what it needs inside or keep harmful things out.' },
    { id: 'cytoplasm', name: 'Cytoplasm', animal: true, plant: true,
      job: 'The jelly-like fluid that holds the organelles; most of the cell’s activities happen here.',
      stopped: 'Organelles could not stay in place, and most of the cell’s chemical work could not happen.' },
    { id: 'chloroplast', name: 'Chloroplast', animal: false, plant: true,
      job: 'Captures light energy to make sugar (photosynthesis).',
      stopped: 'The cell could not make its own sugar, so the plant would run out of food.' },
    { id: 'mitochondrion', name: 'Mitochondrion', animal: true, plant: true,
      job: 'Releases usable energy from sugar (cellular respiration).',
      stopped: 'The cell would run short of usable energy, and most of its work would slow down or stop.',
      note: 'Plant cells have mitochondria too: they make sugar in chloroplasts and release its energy here.' },
    { id: 'vacuole', name: 'Vacuole', animal: true, plant: true,
      job: 'A small sac that stores water and other materials.',
      stopped: 'The cell would have less space to store water, food and waste.',
      plantName: 'Large central vacuole',
      plantJob: 'Stores water and keeps the cell firm.',
      plantStopped: 'The cell would lose water and go limp, and the plant would wilt.' },
    { id: 'lysosome', name: 'Lysosome', animal: true, plant: false,
      job: 'Breaks down waste and worn-out cell parts.',
      stopped: 'Waste and worn-out parts would build up inside the cell.',
      note: 'Plant cells do much of this job in the vacuole.' },
    { id: 'golgi', name: 'Golgi apparatus', animal: true, plant: true,
      job: 'Sorts and packages proteins and ships them to where they are needed.',
      stopped: 'Proteins would not be sorted and sent to the places that need them.' },
    { id: 'ribosomes', name: 'Ribosomes', animal: true, plant: true,
      job: 'Build proteins.',
      stopped: 'No new proteins could be built, so the cell could not grow or repair itself.' },
    { id: 'er', name: 'Endoplasmic reticulum', animal: true, plant: true,
      job: 'Moves materials through the cell and helps make proteins and lipids (fats).',
      stopped: 'Many proteins and lipids would not be made or moved to where they are needed.' },
    { id: 'nucleus', name: 'Nucleus', animal: true, plant: true,
      job: 'Holds the DNA and directs the cell’s activities.',
      stopped: 'The cell would lose its instructions: it could not direct its work or divide.' }
  ];

  /* Tab order, outside in: the order ORGANELLES is written in. */
  var ORDER = ORGANELLES.map(function (o) { return o.id; });

  var TYPES = ['animal', 'plant'];

  var NOTES = {
    shape: 'Cells come in many shapes; this is a typical drawing.',
    scale: 'Not to scale; organelles are drawn bigger so we can see them.'
  };

  /* What a plant cell has that this animal cell does not: Compare marks these. */
  var DIFFERENCES = ['wall', 'chloroplast', 'vacuole'];

  var PROMPTS = [
    { id: 'chloroplast', question: 'Which part is in plant cells but not animal cells, and makes sugar from light?',
      choices: [{ id: 'chloroplast', label: 'Chloroplast' }, { id: 'mitochondrion', label: 'Mitochondrion' },
        { id: 'wall', label: 'Cell wall' }, { id: 'nucleus', label: 'Nucleus' }],
      answer: 'chloroplast',
      explain: 'Chloroplasts capture light energy to make sugar (photosynthesis). Animal cells do not have them.' },
    { id: 'nucleus', question: 'Which part is the cell’s “control center” that holds the DNA?',
      choices: [{ id: 'nucleus', label: 'Nucleus' }, { id: 'ribosomes', label: 'Ribosomes' },
        { id: 'golgi', label: 'Golgi apparatus' }, { id: 'membrane', label: 'Cell membrane' }],
      answer: 'nucleus',
      explain: 'The nucleus holds the DNA, the instructions that direct the cell.' },
    { id: 'mito', question: 'Do plant cells have mitochondria?',
      choices: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }],
      answer: 'yes',
      explain: 'Yes. Plant cells make sugar in their chloroplasts, and their mitochondria release the energy in that sugar (cellular respiration), just as in animal cells.' }
  ];

  function get(id) {
    for (var i = 0; i < ORGANELLES.length; i++) if (ORGANELLES[i].id === id) return ORGANELLES[i];
    return null;
  }
  /* The ids one cell shows, in Tab order. */
  function ids(type) {
    return ORGANELLES.filter(function (o) { return type === 'plant' ? o.plant : o.animal; })
      .map(function (o) { return o.id; });
  }
  /* The words for one part in one cell: { id, name, job, stopped, note, foundIn }. */
  function view(id, type) {
    var o = get(id);
    if (!o) return null;
    var plant = type === 'plant';
    return {
      id: o.id,
      name: plant && o.plantName ? o.plantName : o.name,
      job: plant && o.plantJob ? o.plantJob : o.job,
      stopped: plant && o.plantStopped ? o.plantStopped : o.stopped,
      note: o.note || '',
      foundIn: foundIn(o)
    };
  }
  function foundIn(o) {
    if (o.animal && o.plant) return 'Animal cells and plant cells';
    if (o.plant) return 'Plant cells (not animal cells)';
    return 'Animal cells (not drawn in the plant cell)';
  }
  function countLine(type) {
    return 'This cell shows ' + ids(type).length + ' of the parts.';
  }

  /* The quiz order for one cell from a seed: a permutation of ids(type). */
  function quizOrder(type, seed) {
    var G = global.Grouping;
    if (!G || typeof G.rng !== 'function') throw new Error('CellData.quizOrder needs _shared/grouping.js loaded first');
    var next = G.rng(seed);
    var list = ids(type);
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(next() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }

  global.CellData = {
    ORGANELLES: ORGANELLES,
    ORDER: ORDER,
    TYPES: TYPES,
    NOTES: NOTES,
    DIFFERENCES: DIFFERENCES,
    PROMPTS: PROMPTS,
    get: get,
    ids: ids,
    view: view,
    countLine: countLine,
    quizOrder: quizOrder
  };
})(typeof window !== 'undefined' ? window : globalThis);
