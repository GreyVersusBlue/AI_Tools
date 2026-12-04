// ce-data.test.mjs — CellData (Tools/cell-explorer/ce-data.js), 104 Cell Explorer (S15, AI-127).
// The spec's "Done when" for the data: the animal list has 9 entries and the plant list 10; 8 are
// shared (all but the lysosome, the cell wall and the chloroplast); every entry has a non-empty job
// under 120 characters; ids are unique; plant-only = [cell wall, chloroplast], animal-only =
// [lysosome]; the quiz order from a seed is a permutation of the cell's ids and repeats for the same
// seed. And beyond it: every "if this stopped" line is there, nothing says plant cells lack
// lysosomes, and the three predict answers are choices of their own questions.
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
  ok(same(sorted(shared), sorted(D.ORDER.filter(id => !['lysosome', 'wall', 'chloroplast'].includes(id)))),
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
  ok(D.PROMPTS.length === 3, 'three predict prompts');
  for (const p of D.PROMPTS) ok(p.choices.some(c => c.id === p.answer), `prompt ${p.id}: the answer is a choice`);
  ok(D.PROMPTS[0].answer === 'chloroplast' && D.PROMPTS[1].answer === 'nucleus' && D.PROMPTS[2].answer === 'yes', 'answers: chloroplast, nucleus, yes');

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
