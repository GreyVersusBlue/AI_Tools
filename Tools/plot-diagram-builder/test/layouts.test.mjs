// layouts.test.mjs — pdb-layouts.js, 072's four layouts (improvement list E11, session 1). Pure Node, no browser.
//
//   node Tools/plot-diagram-builder/test/layouts.test.mjs
//
// Pins: the exact keys of each layout (the mountain's five are the ones saves have always held, so an old
// blob still lands in its boxes); no key in two layouts and none twice (that is what makes switching layout
// lose nothing); every box has a label and a hint; grid spans fit the columns; the normalisers (an unknown
// layout is the mountain, stages are strings, every key of every layout is present and nothing else); and
// the word bank is a permutation of the labels in an order that is NOT the diagram's, in every layout.
// The mutants at the end prove each check can fail.

import '../pdb-layouts.js';   // a classic script: it puts PdbLayouts on globalThis
const L = globalThis.PdbLayouts;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function checkLayouts(lib) {
  const problems = [];
  const seen = new Map();
  for (const name of lib.ORDER) {
    const lay = lib.LAYOUTS[name];
    if (!lay) { problems.push(`${name}: missing`); continue; }
    if (!lay.label) problems.push(`${name}: no label`);
    let row = 0;
    for (const b of lay.boxes) {
      if (!b.key || !b.label || !b.hint) problems.push(`${name}/${b.key}: key, label and hint are all required`);
      if (seen.has(b.key)) problems.push(`key ${b.key} is in ${seen.get(b.key)} and ${name}`);
      seen.set(b.key, name);
      const span = b.span || 1;
      if (span > lay.cols) problems.push(`${name}/${b.key}: span ${span} over ${lay.cols} columns`);
      row += span;
      if (row > lay.cols) problems.push(`${name}/${b.key}: a row runs past ${lay.cols} columns`);
      if (row === lay.cols) row = 0;
    }
    if (name !== 'mountain' && row !== 0) problems.push(`${name}: the last row is not full (${row} of ${lay.cols})`);
    const labels = lay.boxes.map((b) => b.label);
    if (new Set(labels).size !== labels.length) problems.push(`${name}: a label is used twice`);
  }
  return problems;
}
function checkBank(lib) {
  const problems = [];
  for (const name of lib.ORDER) {
    const labels = lib.LAYOUTS[name].boxes.map((b) => b.label);
    const bank = lib.wordBank(name);
    if (JSON.stringify([...bank].sort()) !== JSON.stringify([...labels].sort())) problems.push(`${name}: the bank is not the labels`);
    if (JSON.stringify(bank) === JSON.stringify(labels)) problems.push(`${name}: the bank is in diagram order`);
    if (JSON.stringify(bank) !== JSON.stringify(lib.wordBank(name))) problems.push(`${name}: the bank order is not fixed`);
  }
  return problems;
}

// ── keys, as saves have always held them and as the spec names them ──
eq(L.ORDER, ['mountain', 'storymap', 'bme', 'causeeffect'], 'the four layouts, in menu order');
eq(L.keys('mountain'), ['exposition', 'rising', 'climax', 'falling', 'resolution'], 'mountain keys (unchanged from every old save)');
eq(L.keys('storymap'), ['setting', 'characters', 'problem', 'event1', 'event2', 'event3', 'solution'], 'story map keys');
eq(L.keys('bme'), ['beginning', 'middle', 'end'], 'beginning-middle-end keys');
eq(L.keys('causeeffect'), ['cause1', 'effect1', 'cause2', 'effect2', 'cause3', 'effect3'], 'cause and effect keys');
eq(L.allKeys().length, 21, 'twenty-one keys in all');
eq(new Set(L.allKeys()).size, 21, 'no key is in two layouts or twice');
eq(checkLayouts(L), [], 'every layout is well formed (labels, hints, spans fit the grid, rows fill, no label twice)');
eq(L.get('mountain').boxes.map((b) => b.hint), ['Characters, setting, and situation introduced', 'Events build tension toward the climax', 'The turning point of the story', 'Events after the climax start to resolve', 'How the story wraps up'], 'the mountain keeps the placeholders the page always had');
eq(L.get('mountain').boxes.map((b) => b.label), ['Exposition', 'Rising Action', 'Climax', 'Falling Action', 'Resolution'], 'the mountain keeps its labels');

// ── layout names ──
eq(L.normalizeLayout('storymap'), 'storymap', 'a known name stays');
for (const bad of [undefined, null, '', 'circle', 'MOUNTAIN', 7, {}, [], 'constructor', '__proto__', 'toString']) {
  eq(L.normalizeLayout(bad), 'mountain', `an unknown name (${JSON.stringify(bad)}) becomes the mountain`);
}
ok(!L.isLayout('hasOwnProperty'), 'an Object.prototype name is not a layout');
eq(L.get('nonsense').label, 'Plot mountain', 'get() of an unknown name is the mountain');

// ── stages ──
const ns = L.normalizeStages({ exposition: 'a', climax: 5, event2: 'e', junk: 'x', cause3: null });
eq(Object.keys(ns), L.allKeys(), 'normalizeStages has every key of every layout, in layout order, and no other');
eq([ns.exposition, ns.climax, ns.event2, ns.cause3, ns.junk], ['a', '5', 'e', '', undefined], 'values become strings; null is blank; unknown keys are dropped');
for (const bad of [undefined, null, 'text', 4, []]) {
  eq(Object.values(L.normalizeStages(bad)).every((v) => v === ''), true, `normalizeStages(${JSON.stringify(bad)}) is all blanks`);
}
const a = L.normalizeStages({ exposition: 'x' }); a.exposition = 'changed';
eq(L.normalizeStages({ exposition: 'x' }).exposition, 'x', 'each call returns a fresh object');

// ── the word bank ──
eq(L.wordBank('mountain'), ['Climax', 'Exposition', 'Falling Action', 'Resolution', 'Rising Action'], 'mountain word bank');
eq(L.wordBank('causeeffect').slice(0, 3), ['Cause 1', 'Cause 2', 'Cause 3'], 'cause and effect bank sorts numbers as numbers');
eq(checkBank(L), [], 'every bank is a permutation of its labels, fixed, and not the diagram order');
eq(L.wordBank('unknown'), L.wordBank('mountain'), 'the bank of an unknown layout is the mountain\'s');

// ── mutants: each check must be able to fail ──
const clone = () => Object.assign({}, L, { LAYOUTS: JSON.parse(JSON.stringify(L.LAYOUTS)) });
const wrap = (m) => Object.assign(m, { wordBank: L.wordBank });
let m = clone(); m.LAYOUTS.bme.boxes[0].key = 'exposition';
ok(checkLayouts(m).some((p) => p.includes('exposition is in')), 'mutant: a key shared by two layouts is caught');
m = clone(); m.LAYOUTS.storymap.boxes[6].span = 4;
ok(checkLayouts(m).some((p) => p.includes('span 4')), 'mutant: a span wider than the grid is caught');
m = clone(); m.LAYOUTS.bme.boxes.pop();
ok(checkLayouts(m).some((p) => p.includes('last row is not full')), 'mutant: a grid with a short last row is caught');
m = clone(); delete m.LAYOUTS.causeeffect.boxes[2].hint;
ok(checkLayouts(m).some((p) => p.includes('hint')), 'mutant: a box with no hint is caught');
m = clone(); m.LAYOUTS.bme.boxes[1].label = 'Beginning';
ok(checkLayouts(m).some((p) => p.includes('used twice')), 'mutant: a repeated label is caught');
m = wrap(clone()); m.wordBank = (n) => L.LAYOUTS[n].boxes.map((b) => b.label);
ok(checkBank(m).some((p) => p.includes('diagram order')), 'mutant: a word bank in diagram order is caught');
m = wrap(clone()); m.wordBank = (n) => L.wordBank(n).slice(1);
ok(checkBank(m).some((p) => p.includes('not the labels')), 'mutant: a word bank missing a label is caught');
m = wrap(clone()); let flip = false; m.wordBank = (n) => { flip = !flip; return flip ? L.wordBank(n) : L.wordBank(n).reverse(); };
ok(checkBank(m).some((p) => p.includes('not fixed')), 'mutant: a word bank that changes between calls is caught');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
