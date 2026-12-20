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

   WS13 (AI-447, 2026-12-20) adds more cells, append-only. CELLS lists every
   cell the page can draw: animal and plant exactly as above (their parts still
   come from the `animal` and `plant` flags, so they keep 9 and 10), then the
   bacterium (a prokaryote: DNA in a nucleoid, ribosomes, a cell wall, no
   nucleus) and the yeast cell (a fungus: a eukaryote with a nucleus and a cell
   wall, reproducing by budding). A part new to those cells has both flags false
   and is listed in a cell's own `parts` (outside in). `by` gives a part's words
   in one cell where they differ (the bacterial wall is not cellulose), and
   `view(id, type)` applies them. Compare stays animal against plant.

   The words were read for correctness by a second model before shipping
   (HISTORY.md, AI-127 and AI-447). NGSS MS-LS1-2, MS-LS1-1. The pure suite is
   Tools/cell-explorer/test/ce-data.test.mjs. */
(function (global) {
  'use strict';

  var ORGANELLES = [
    { id: 'wall', name: 'Cell wall', animal: false, plant: true,
      job: 'A rigid outer layer that supports and protects the cell.',
      stopped: 'The cell would lose its firm shape and could burst if it took in too much water.',
      by: {
        bacterium: { note: 'A bacterial cell wall is made of a material called peptidoglycan, not cellulose like a plant cell wall.' },
        yeast: { note: 'A yeast cell wall is made mainly of sugar chains called glucans, with some chitin. It is not cellulose.' }
      } },
    { id: 'membrane', name: 'Cell membrane', animal: true, plant: true,
      job: 'Controls what enters and leaves the cell.',
      stopped: 'The cell could not keep what it needs inside or keep harmful things out.' },
    { id: 'capsule', name: 'Capsule', animal: false, plant: false,
      job: 'A slimy outer layer on some bacteria that protects the cell and helps it stick to surfaces.',
      stopped: 'The cell would be less protected from drying out and from being attacked.',
      note: 'Not every bacterium has a capsule.' },
    { id: 'flagellum', name: 'Flagellum', animal: false, plant: false,
      job: 'A long, whip-like tail that spins to push the cell through liquid.',
      stopped: 'The cell could not swim toward food or away from danger.',
      note: 'Some bacteria have one flagellum, some have several, and some have none.' },
    { id: 'pili', name: 'Pili', animal: false, plant: false,
      job: 'Short, hair-like threads that help the cell stick to surfaces and to other cells.',
      stopped: 'The cell would stick less well to surfaces and to other cells.',
      note: 'One of them is a pilus. Some pili also help pass plasmids from one bacterium to another.' },
    { id: 'bud', name: 'Bud', animal: false, plant: false,
      job: 'A small new yeast cell growing out of the parent cell until it breaks away.',
      stopped: 'No new yeast cell could form, so the yeast could not reproduce this way and the colony would stop growing.',
      note: 'Yeast reproduces by budding: the bud grows, gets its own nucleus with a copy of the DNA, and breaks away.' },
    { id: 'budscar', name: 'Bud scar', animal: false, plant: false,
      job: 'A small ring-shaped scar on the wall where a bud broke away.',
      stopped: 'The cell would work the same, but you could not count how many buds it has made.' },
    { id: 'nucleoid', name: 'Nucleoid', animal: false, plant: false,
      job: 'The region that holds the cell’s main loop of DNA; no membrane surrounds it.',
      stopped: 'The cell would lose its main set of instructions and could not grow or divide.',
      note: 'Bacteria do have DNA, but they have no nucleus. Their DNA sits in the cytoplasm, in this region.' },
    { id: 'plasmid', name: 'Plasmid', animal: false, plant: false,
      job: 'A small ring of extra DNA that can carry useful genes, such as a gene that helps the cell survive an antibiotic.',
      stopped: 'The cell would lose its extra genes, so it might lose a helpful trait such as antibiotic resistance.',
      note: 'Many bacteria have plasmids, but not all do. Plasmids can be passed from one bacterium to another.' },
    { id: 'cytoplasm', name: 'Cytoplasm', animal: true, plant: true,
      job: 'The jelly-like fluid that holds the organelles; most of the cell’s activities happen here.',
      stopped: 'Organelles could not stay in place, and most of the cell’s chemical work could not happen.',
      by: {
        bacterium: { job: 'The jelly-like fluid that fills the cell and holds its DNA and ribosomes; most chemical work happens here.',
          stopped: 'The DNA and ribosomes could not stay in place, and most of the cell’s chemical work could not happen.' }
      } },
    { id: 'chloroplast', name: 'Chloroplast', animal: false, plant: true,
      job: 'Captures light energy to make sugar (photosynthesis).',
      stopped: 'The cell could not make its own sugar, so the plant would run out of food.' },
    { id: 'mitochondrion', name: 'Mitochondrion', animal: true, plant: true,
      job: 'Releases usable energy from sugar (cellular respiration).',
      stopped: 'The cell would run short of usable energy, and most of its work would slow down or stop.',
      note: 'Plant cells have mitochondria too: they make sugar in chloroplasts and release its energy here.',
      by: {
        yeast: { note: 'With oxygen, yeast releases energy from sugar here. Without oxygen, it ferments sugar in the cytoplasm, making carbon dioxide gas (which makes bread rise) and alcohol.',
          stopped: 'The cell would get much less energy from its sugar. It could still live by fermenting, but it would grow more slowly.' }
      } },
    { id: 'vacuole', name: 'Vacuole', animal: true, plant: true,
      job: 'A small sac that stores water and other materials.',
      stopped: 'The cell would have less space to store water, food and waste.',
      plantName: 'Large central vacuole',
      plantJob: 'Stores water and keeps the cell firm.',
      plantStopped: 'The cell would lose water and go limp, and the plant would wilt.',
      by: {
        yeast: { job: 'A large sac that stores nutrients and waste and breaks down worn-out parts.',
          stopped: 'Food and waste would have less room to be stored, and worn-out parts would build up.' }
      } },
    { id: 'lysosome', name: 'Lysosome', animal: true, plant: false,
      job: 'Breaks down waste and worn-out cell parts.',
      stopped: 'Waste and worn-out parts would build up inside the cell.',
      note: 'Plant cells do much of this job in the vacuole.' },
    { id: 'golgi', name: 'Golgi apparatus', animal: true, plant: true,
      job: 'Sorts and packages proteins and ships them to where they are needed.',
      stopped: 'Proteins would not be sorted and sent to the places that need them.' },
    { id: 'ribosomes', name: 'Ribosomes', animal: true, plant: true,
      job: 'Build proteins.',
      stopped: 'No new proteins could be built, so the cell could not grow or repair itself.',
      by: {
        bacterium: { note: 'Bacteria have ribosomes too. Bacterial ribosomes are a little smaller than those in animal, plant and yeast cells.' }
      } },
    { id: 'er', name: 'Endoplasmic reticulum', animal: true, plant: true,
      job: 'Moves materials through the cell and helps make proteins and lipids (fats).',
      stopped: 'Many proteins and lipids would not be made or moved to where they are needed.' },
    { id: 'nucleus', name: 'Nucleus', animal: true, plant: true,
      job: 'Holds the DNA and directs the cell’s activities.',
      stopped: 'The cell would lose its instructions: it could not direct its work or divide.',
      by: {
        yeast: { note: 'Yeast is a eukaryote, like animal and plant cells: its DNA is inside a nucleus.' }
      } }
  ];

  /* Every cell the page can draw. `parts` are in Tab order, outside in. Animal and
     plant take theirs from the flags above (so they stay 9 and 10). */
  var CELLS = [
    { id: 'animal', name: 'Animal cell', title: 'An animal cell', plural: 'animal cells', kind: 'eukaryote', drawing: 'animal' },
    { id: 'plant', name: 'Plant cell', title: 'A plant cell', plural: 'plant cells', kind: 'eukaryote', drawing: 'plant' },
    { id: 'bacterium', name: 'Bacterium', title: 'A bacterium', plural: 'bacteria', kind: 'prokaryote', drawing: 'bacterium',
      about: 'A bacterium is a prokaryote: it has DNA and ribosomes, but its DNA is not inside a nucleus.',
      parts: ['flagellum', 'pili', 'capsule', 'wall', 'membrane', 'cytoplasm', 'nucleoid', 'plasmid', 'ribosomes'] },
    { id: 'yeast', name: 'Yeast cell', title: 'A yeast cell', plural: 'yeast cells', kind: 'eukaryote', drawing: 'yeast',
      about: 'Yeast is a single-celled fungus. It is a eukaryote, so its DNA is inside a nucleus.',
      parts: ['bud', 'wall', 'budscar', 'membrane', 'cytoplasm', 'mitochondrion', 'vacuole', 'golgi', 'ribosomes', 'er', 'nucleus'] }
  ];

  /* Tab order, outside in: the order ORGANELLES is written in. */
  var ORDER = ORGANELLES.map(function (o) { return o.id; });

  var TYPES = ['animal', 'plant'];
  /* every cell the page can draw (TYPES stays animal and plant: the two Compare shows) */
  var CELL_IDS = CELLS.map(function (c) { return c.id; });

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
      explain: 'Yes. Plant cells make sugar in their chloroplasts, and their mitochondria release the energy in that sugar (cellular respiration), just as in animal cells.' },
    { id: 'nonucleus', question: 'Which of these cells is a prokaryote, with no nucleus at all?',
      choices: [{ id: 'animal', label: 'Animal cell' }, { id: 'plant', label: 'Plant cell' },
        { id: 'yeast', label: 'Yeast cell' }, { id: 'bacterium', label: 'Bacterium' }],
      answer: 'bacterium',
      explain: 'A bacterium is a prokaryote. It has DNA, but the DNA sits in a region called the nucleoid, not inside a nucleus. Animal, plant and yeast cells are eukaryotes: their DNA is kept inside a nucleus.' }
  ];

  function get(id) {
    for (var i = 0; i < ORGANELLES.length; i++) if (ORGANELLES[i].id === id) return ORGANELLES[i];
    return null;
  }
  /* The record for one cell (animal, plant, bacterium, ...), or null. */
  function cell(type) {
    for (var i = 0; i < CELLS.length; i++) if (CELLS[i].id === type) return CELLS[i];
    return null;
  }
  /* Animal and plant take their parts from the flags; the others list their own. */
  function partsOf(c) {
    if (c.parts) return c.parts.slice();
    return ORGANELLES.filter(function (o) { return c.id === 'plant' ? o.plant : o.animal; })
      .map(function (o) { return o.id; });
  }
  /* The ids one cell shows, in Tab order (an id this file does not know gives the animal cell). */
  function ids(type) {
    return partsOf(cell(type) || cell('animal'));
  }
  /* The parts Compare (animal against plant) can show, in Tab order. */
  function compareIds() {
    return ORDER.filter(function (id) { var o = get(id); return o.animal || o.plant; });
  }
  /* The words for one part in one cell: { id, name, job, stopped, note, foundIn }. */
  function view(id, type) {
    var o = get(id);
    if (!o) return null;
    var plant = type === 'plant';
    var by = (o.by && o.by[type]) || {};
    return {
      id: o.id,
      name: by.name || (plant && o.plantName ? o.plantName : o.name),
      job: by.job || (plant && o.plantJob ? o.plantJob : o.job),
      stopped: by.stopped || (plant && o.plantStopped ? o.plantStopped : o.stopped),
      note: by.note !== undefined ? by.note : (type === 'animal' || plant ? (o.note || '') : (o.animal || o.plant ? '' : (o.note || ''))),
      foundIn: foundIn(o, type)
    };
  }
  /* "Found in": animal and plant keep their words; another cell lists every cell that has the part. */
  function foundIn(o, type) {
    if (type === 'bacterium' || type === 'yeast') {
      var names = CELLS.filter(function (c) { return partsOf(c).indexOf(o.id) >= 0; }).map(function (c) { return c.plural; });
      var text = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    if (o.animal && o.plant) return 'Animal cells and plant cells';
    if (o.plant) return 'Plant cells (not animal cells)';
    if (o.animal) return 'Animal cells (not drawn in the plant cell)';
    return foundIn(o, 'yeast');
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
    CELLS: CELLS,
    CELL_IDS: CELL_IDS,
    cell: cell,
    compareIds: compareIds,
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
