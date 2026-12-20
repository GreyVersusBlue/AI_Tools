// ce-data.test.mjs — CellData (Tools/cell-explorer/ce-data.js), 104 Cell Explorer (S15, AI-127).
// The spec's "Done when" for the data: the animal list has 9 entries and the plant list 10; 8 are
// shared (all but the lysosome, the cell wall and the chloroplast); every entry has a non-empty job
// under 120 characters; ids are unique; plant-only = [cell wall, chloroplast], animal-only =
// [lysosome]; the quiz order from a seed is a permutation of the cell's ids and repeats for the same
// seed. And beyond it: every "if this stopped" line is there, nothing says plant cells lack
// lysosomes, and the three predict answers are choices of their own questions.
// WS13 (AI-447) adds, append-only: the bacterium (9 parts, a prokaryote: nucleoid, plasmid, flagellum,
// pili, capsule, no nucleus) and the yeast cell (11 parts, a eukaryote with a nucleus and a wall,
// a bud and a bud scar); every part of every cell exists, has the words, and says where it is found;
// nothing says bacteria lack DNA or ribosomes; a yeast wall is not called cellulose; "Which cell has no
// nucleus?" answers bacterium. The old pins on animal and plant are unchanged except two deliberate
// edits: Compare's shared list now comes from compareIds() (ORDER also holds the new parts) and the
// predict list has one more question (four, was three).
// Then each rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/cell-explorer/test/ce-data.test.mjs   (npm run test:cell-explorer)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/cell-explorer/ce-data.js'), 'utf8');
const GROUPING = fs.readFileSync(path.join(site, '_shared/grouping.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(src, ctx);
  return ctx.CellData;
}

const sorted = a => [...a].sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function check(D) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const animal = D.ids('animal'), plant = D.ids('plant');

  ok(animal.length === 9, `the animal cell shows 9 parts (got ${animal.length})`);
  ok(plant.length === 10, `the plant cell shows 10 parts (got ${plant.length})`);
  const shared = animal.filter(id => plant.includes(id));
  ok(shared.length === 8, `8 parts are in both (got ${shared.length})`);
  ok(same(sorted(shared), sorted(D.compareIds().filter(id => !['lysosome', 'wall', 'chloroplast'].includes(id)))),
    'shared = everything but the lysosome, the cell wall and the chloroplast');
  ok(same(sorted(plant.filter(id => !animal.includes(id))), ['chloroplast', 'wall']), 'plant-only = cell wall, chloroplast');
  ok(same(animal.filter(id => !plant.includes(id)), ['lysosome']), 'animal-only = lysosome');

  const all = D.ORGANELLES.map(o => o.id);
  ok(new Set(all).size === all.length, 'ids unique');
  ok(same(D.ORDER, all), 'ORDER (Tab order) lists every part once');
  ok(D.ORDER[0] === 'wall' && D.ORDER[1] === 'membrane' && D.ORDER[D.ORDER.length - 1] === 'nucleus', 'Tab order runs outside in: wall, membrane, ..., nucleus');

  for (const type of ['animal', 'plant']) {
    for (const id of D.ids(type)) {
      const v = D.view(id, type);
      ok(typeof v.name === 'string' && v.name.trim().length > 0, `${type}/${id}: has a name`);
      ok(typeof v.job === 'string' && v.job.trim().length > 0, `${type}/${id}: has a job`);
      ok(v.job.length < 120, `${type}/${id}: job under 120 characters (${v.job.length})`);
      ok(typeof v.stopped === 'string' && v.stopped.trim().length > 0 && v.stopped.length < 120, `${type}/${id}: has an "if this stopped" line under 120 characters`);
      ok(/^[A-Z]/.test(v.job) && /\.$/.test(v.job), `${type}/${id}: job is a sentence`);
      ok(/^[A-Z]/.test(v.stopped) && /\.$/.test(v.stopped), `${type}/${id}: "if this stopped" is a sentence`);
      ok(typeof v.foundIn === 'string' && v.foundIn.length > 0, `${type}/${id}: says where it is found`);
    }
  }
  ok(D.view('vacuole', 'plant').name === 'Large central vacuole', 'the plant cell names its large central vacuole');
  ok(/firm/.test(D.view('vacuole', 'plant').job), 'the central vacuole keeps the cell firm');
  ok(D.view('vacuole', 'animal').name === 'Vacuole' && /small/i.test(D.view('vacuole', 'animal').job), 'the animal vacuole is small');
  ok(/photosynthesis/.test(D.view('chloroplast', 'plant').job), 'the chloroplast names photosynthesis');
  ok(/respiration/.test(D.view('mitochondrion', 'animal').job), 'the mitochondrion names cellular respiration');
  ok(/mitochondria too/.test(D.view('mitochondrion', 'plant').note), 'the mitochondrion note says plant cells have them too');
  ok(/vacuole/.test(D.view('lysosome', 'animal').note), 'the lysosome note says plant cells do much of this job in the vacuole');
  ok(/DNA/.test(D.view('nucleus', 'animal').job), 'the nucleus holds the DNA');
  ok(D.countLine('animal') === 'This cell shows 9 of the parts.' && D.countLine('plant') === 'This cell shows 10 of the parts.', 'the count line');

  /* The spec's "Do not": nothing says plant cells lack lysosomes; mitochondria are not the only energy source. */
  const words = JSON.stringify(D.ORGANELLES) + JSON.stringify(D.PROMPTS) + JSON.stringify(D.NOTES);
  ok(!/(no|lack|without|don.t have|do not have)\w*\s+(any\s+)?lysosomes?/i.test(words) && !/lysosomes?[^."]*only in animal/i.test(words), 'nothing says plant cells lack lysosomes');
  ok(!/only (source|place)[^."]*energy/i.test(words), 'nothing calls one part the only energy source');
  ok(/many shapes/.test(D.NOTES.shape) && /Not to scale/.test(D.NOTES.scale), 'the two notes');
  ok(same(sorted(D.DIFFERENCES), ['chloroplast', 'vacuole', 'wall']), 'Compare marks cell wall, chloroplast, large vacuole');

  /* Predict prompts: three, each answer one of its own choices. */
  ok(D.PROMPTS.length === 5, 'five predict prompts');
  for (const p of D.PROMPTS) ok(p.choices.some(c => c.id === p.answer), `prompt ${p.id}: the answer is a choice`);
  ok(D.PROMPTS[0].answer === 'chloroplast' && D.PROMPTS[1].answer === 'nucleus' && D.PROMPTS[2].answer === 'yes', 'answers: chloroplast, nucleus, yes');
  ok(D.PROMPTS[3].id === 'nonucleus' && D.PROMPTS[3].answer === 'bacterium', 'the fourth asks which cell has no nucleus: the bacterium');

  /* WS13: the bacterium and the yeast cell. */
  const bact = D.ids('bacterium'), yeast = D.ids('yeast');
  ok(bact.length === 9, `the bacterium shows 9 parts (got ${bact.length})`);
  ok(yeast.length === 11, `the yeast cell shows 11 parts (got ${yeast.length})`);
  ok(same(sorted(bact), sorted(['flagellum', 'pili', 'capsule', 'wall', 'membrane', 'cytoplasm', 'nucleoid', 'plasmid', 'ribosomes'])), 'the bacterium: flagellum, pili, capsule, wall, membrane, cytoplasm, nucleoid, plasmid, ribosomes');
  ok(!bact.includes('nucleus') && bact.includes('nucleoid'), 'the bacterium has a nucleoid and no nucleus');
  ok(yeast.includes('nucleus') && yeast.includes('wall') && yeast.includes('bud') && yeast.includes('budscar'), 'the yeast cell has a nucleus, a wall, a bud and a bud scar');
  ok(D.cell('bacterium').kind === 'prokaryote' && D.cell('yeast').kind === 'eukaryote' && D.cell('animal').kind === 'eukaryote', 'kinds: bacterium prokaryote, yeast eukaryote');
  ok(same(D.CELL_IDS.slice(0, 2), ['animal', 'plant']) && D.CELL_IDS.includes('bacterium') && D.CELL_IDS.includes('yeast'), 'CELL_IDS lists animal and plant first, then the new cells');
  ok(same(D.ids('nothing'), D.ids('animal')), 'an unknown cell id gives the animal cell');
  for (const type of ['bacterium', 'yeast']) {
    for (const id of D.ids(type)) {
      const o = D.get(id), v = D.view(id, type);
      ok(!!o, `${type}/${id}: the part exists`);
      ok(typeof v.name === 'string' && v.name.length > 0 && v.job.length > 0 && v.job.length < 120 && /^[A-Z].*\.$/.test(v.job), `${type}/${id}: a name and a job under 120 characters`);
      ok(v.stopped.length > 0 && v.stopped.length < 120 && /^[A-Z].*\.$/.test(v.stopped), `${type}/${id}: an "if this stopped" line under 120 characters`);
      ok(v.foundIn.length > 0, `${type}/${id}: says where it is found`);
    }
    ok(new Set(D.ids(type)).size === D.ids(type).length, `${type}: no part twice`);
    ok(D.countLine(type) === `This cell shows ${D.ids(type).length} of the parts.`, `${type}: the count line`);
    for (const seed of [1, 2, 3]) ok(same(sorted(D.quizOrder(type, seed)), sorted(D.ids(type))), `${type}/${seed}: quiz order is a permutation`);
  }
  /* WS13 part 2: the five specialized cells. */
  const SPEC = { neuron: 4, rbc: 3, roothair: 4, guard: 4, muscle: 4 };
  ok(same(D.SPECIAL.map(c => c.id), Object.keys(SPEC)), 'SPECIAL lists neuron, red blood cell, root hair, guard cells, muscle cell');
  for (const [type, n] of Object.entries(SPEC)) {
    const rec = D.cell(type);
    ok(D.ids(type).length === n && n >= 3 && n <= 4, `${type}: 3 or 4 labelled features (${D.ids(type).length})`);
    ok(rec.special === true && rec.kind === 'eukaryote' && /^(Its|Their) shape: /.test(rec.shape) && rec.shape.length < 130, `${type}: a "why this shape" line`);
    ok(rec.levels && [rec.levels.tissue, rec.levels.organ, rec.levels.system, rec.levels.body].every(x => typeof x === 'string' && x.length > 0) && ['animal', 'plant'].includes(rec.levels.organism), `${type}: a level chain tissue, organ, system, organism`);
    const sp = D.SPECIAL.find(c => c.id === type);
    ok(sp.features.length === n && sp.features.every(f => f.name && f.why) && sp.levels.length === 4, `${type}: SPECIAL has its features and four levels`);
    for (const id of D.ids(type)) {
      const o = D.get(id), v = D.view(id, type);
      ok(!!o, `${type}/${id}: the part exists`);
      ok(v.job.length > 0 && v.job.length < 120 && /^[A-Z].*\.$/.test(v.job), `${type}/${id}: a job under 120 characters`);
      ok(v.stopped.length > 0 && v.stopped.length < 120 && /^[A-Z].*\.$/.test(v.stopped), `${type}/${id}: an "if this stopped" line under 120 characters`);
      ok(v.foundIn.length > 0, `${type}/${id}: says where it is found`);
      ok(v.note.length > 0, `${type}/${id}: a why line`);
    }
    for (const seed of [1, 2]) ok(same(sorted(D.quizOrder(type, seed)), sorted(D.ids(type))), `${type}/${seed}: quiz order is a permutation`);
  }
  ok(D.cell('rbc').levels.organism === 'animal' && D.cell('roothair').levels.organism === 'plant' && D.cell('guard').levels.organism === 'plant', 'animal cells end in a person, plant cells in a plant');
  ok(D.cell('muscle').levels.organ === 'Heart' && D.cell('muscle').levels.system === 'Circulatory system', 'muscle cell, then muscle tissue, the heart, the circulatory system');
  ok(!D.ids('rbc').includes('nucleus') && /no nucleus/.test(D.cell('rbc').about) && /person/.test(D.cell('rbc').about), 'the red blood cell says a mature one in a person has no nucleus, and draws none');
  ok(D.ids('guard').includes('chloroplast') && !D.ids('roothair').includes('chloroplast'), 'guard cells have chloroplasts; root hair cells do not');
  ok(/long|thin/.test(D.get('roothair').note) && /surface/.test(D.get('roothair').note), 'the root hair note says long and thin for surface');
  ok(D.PROMPTS.length === 5 && D.PROMPTS[4].id === 'roothair' && D.PROMPTS[4].answer === 'surface', 'the fifth question: why a root hair cell is long, answered surface');
  ok(D.view('nucleus', 'neuron').foundIn === 'Animal cells and plant cells' && D.view('dendrites', 'neuron').foundIn === 'Neurons', 'found-in for the specialized cells');
  for (const id of ['capsule', 'flagellum', 'pili', 'bud', 'budscar', 'nucleoid', 'plasmid']) {
    const o = D.get(id);
    ok(o && o.animal === false && o.plant === false, `${id}: a new part, in neither the animal nor the plant cell`);
  }
  ok(/DNA/.test(D.view('nucleoid', 'bacterium').job) && /no nucleus/.test(D.view('nucleoid', 'bacterium').note), 'the nucleoid holds DNA and says a bacterium has no nucleus');
  ok(/DNA/.test(D.view('nucleoid', 'bacterium').note) && /ribosomes too/.test(D.view('ribosomes', 'bacterium').note), 'bacteria do have DNA and ribosomes, and the cards say so');
  ok(/chitin/.test(D.view('wall', 'yeast').note) && /glucan/.test(D.view('wall', 'yeast').note), 'the yeast wall note names glucans and chitin');
  ok(!/cellulose/.test(D.view('wall', 'bacterium').job) && /not cellulose/.test(D.view('wall', 'bacterium').note), 'the bacterial wall is not cellulose');
  ok(!/is made of cellulose|made of cellulose/.test(D.view('wall', 'yeast').note), 'the yeast wall is not called cellulose');
  ok(/nucleus/.test(D.view('nucleus', 'yeast').note) && /eukaryote/.test(D.cell('yeast').about), 'yeast is a eukaryote: its DNA is in a nucleus');
  ok(/prokaryote/.test(D.cell('bacterium').about), 'the bacterium is a prokaryote');
  ok(D.view('wall', 'plant').note === '' && D.view('wall', 'animal').note === '', 'animal and plant wall words are unchanged (no note)');
  ok(D.view('mitochondrion', 'plant').note === D.get('mitochondrion').note && !/Plant cells/.test(D.view('mitochondrion', 'yeast').note), 'the plant mitochondrion note is kept and yeast gets its own');
  ok(D.view('vacuole', 'yeast').job !== D.view('vacuole', 'animal').job && D.view('vacuole', 'yeast').name === 'Vacuole', 'the yeast vacuole has its own words');
  const newWords = JSON.stringify(D.ORGANELLES.filter(o => !o.animal && !o.plant)) + JSON.stringify(D.CELLS);
  ok(!/(no|without|lack|lacks|have no|has no)\s+(any\s+)?(DNA|ribosomes?)\b/i.test(newWords.replace(/no nucleus/g, '')), 'nothing says bacteria have no DNA or no ribosomes');
  ok(D.view('nucleoid', 'bacterium').foundIn === 'Bacteria' && D.view('wall', 'bacterium').foundIn === 'Plant cells, bacteria and yeast cells', 'found-in lists the cells that have the part');
  ok(D.view('nucleus', 'animal').foundIn === 'Animal cells and plant cells' && D.view('wall', 'plant').foundIn === 'Plant cells (not animal cells)', 'animal and plant found-in words are unchanged');

  /* The quiz order: a permutation of the shown ids, the same for the same seed. */
  for (const type of ['animal', 'plant']) {
    const seen = new Set();
    for (const seed of [1, 2, 3, 42, 'abc', 4294967295]) {
      const a = D.quizOrder(type, seed), b = D.quizOrder(type, seed);
      ok(same(sorted(a), sorted(D.ids(type))), `${type}/${seed}: quiz order is a permutation of the shown ids`);
      ok(same(a, b), `${type}/${seed}: the same seed gives the same order`);
      seen.add(a.join());
    }
    ok(seen.size > 1, `${type}: different seeds give different orders`);
  }
  return bad;
}

let failed = 0;
const real = check(load());
if (real.length) { failed++; console.log('FAIL the real file:\n  ' + real.join('\n  ')); }
else console.log('ok   the real file passes every rule');

/* Mutants: each breaks one rule and must be caught. */
const MUTANTS = [
  ['lysosome in plant cells too', s => s.replace("{ id: 'lysosome', name: 'Lysosome', animal: true, plant: false", "{ id: 'lysosome', name: 'Lysosome', animal: true, plant: true")],
  ['chloroplast in animal cells', s => s.replace("{ id: 'chloroplast', name: 'Chloroplast', animal: false", "{ id: 'chloroplast', name: 'Chloroplast', animal: true")],
  ['cell wall dropped from plant', s => s.replace("{ id: 'wall', name: 'Cell wall', animal: false, plant: true", "{ id: 'wall', name: 'Cell wall', animal: false, plant: false")],
  ['an empty job', s => s.replace("job: 'Build proteins.'", "job: ''")],
  ['a job over 120 characters', s => s.replace("job: 'Build proteins.'", "job: 'Build proteins" + ' and more'.repeat(14) + ".'")],
  ['a duplicate id', s => s.replace("{ id: 'golgi'", "{ id: 'ribosomes'")],
  ['no stopped line', s => s.replace("stopped: 'Waste and worn-out parts would build up inside the cell.',", "stopped: '',")],
  ['quiz order not shuffled by the seed', s => s.replace('var j = Math.floor(next() * (i + 1));', 'var j = i;')],
  ['quiz order not repeatable', s => s.replace('var next = G.rng(seed);', 'var next = Math.random;')],
  ['quiz order drops a part', s => s.replace('    return list;\n  }\n\n  global.CellData', '    return list.slice(1);\n  }\n\n  global.CellData')],
  ['says plant cells lack lysosomes', s => s.replace("note: 'Plant cells do much of this job in the vacuole.'", "note: 'Plant cells have no lysosomes.'")],
  ['predict answer not a choice', s => s.replace("answer: 'nucleus',", "answer: 'dna',")],
  ['plant vacuole loses its name', s => s.replace("plantName: 'Large central vacuole',", '')],
  ['bacterium given a nucleus', s => s.replace("parts: ['flagellum', 'pili', 'capsule', 'wall', 'membrane', 'cytoplasm', 'nucleoid', 'plasmid', 'ribosomes']", "parts: ['flagellum', 'pili', 'capsule', 'wall', 'membrane', 'cytoplasm', 'nucleus', 'plasmid', 'ribosomes']")],
  ['bacterium loses its plasmid', s => s.replace("'nucleoid', 'plasmid', 'ribosomes']", "'nucleoid', 'ribosomes']")],
  ['yeast loses its bud scar', s => s.replace("'bud', 'wall', 'budscar',", "'bud', 'wall',")],
  ['a part id with no entry', s => s.replace("'pili', 'capsule'", "'pilus', 'capsule'")],
  ['yeast wall called cellulose', s => s.replace('with some chitin. It is not cellulose.', 'made of cellulose and chitin.')],
  ['bacteria said to have no ribosomes', s => s.replace('Bacteria have ribosomes too.', 'Bacteria have no ribosomes.')],
  ['bacteria said to have no DNA', s => s.replace('Bacteria do have DNA,', 'Bacteria have no DNA,')],
  ['bacterium kind wrong', s => s.replace("kind: 'prokaryote'", "kind: 'eukaryote'")],
  ['no-nucleus answer wrong', s => s.replace("answer: 'bacterium',", "answer: 'yeast',")],
  ['red blood cell given a nucleus', s => s.replace("parts: ['membrane', 'biconcave', 'hemoglobin']", "parts: ['membrane', 'nucleus', 'hemoglobin']")],
  ['a special cell with no levels', s => s.replace("system: 'Nervous system', ", "")],
  ['root hair answer wrong', s => s.replace("answer: 'surface',", "answer: 'light',")],
  ['guard cells lose their chloroplasts', s => s.replace("parts: ['stoma', 'guardwall', 'chloroplast', 'nucleus']", "parts: ['stoma', 'guardwall', 'nucleus']")],
  ['a feature with no why', s => s.replace("note: 'Many branches give the cell a large surface for picking up signals from many other cells.'", "note: ''")],
  ['Tab order not outside in', s => s.replace("ORGANELLES.map(function (o) { return o.id; });", "ORGANELLES.map(function (o) { return o.id; }).reverse();")]
];
for (const [name, mutate] of MUTANTS) {
  let caught;
  try { caught = check(load(mutate)).length > 0; } catch { caught = true; }
  if (caught) console.log('ok   mutant caught: ' + name);
  else { failed++; console.log('FAIL mutant survived: ' + name); }
}

console.log(failed ? `ce-data: ${failed} FAILED` : `ce-data: real file + ${MUTANTS.length} mutants, all as expected`);
process.exit(failed ? 1 : 0);
