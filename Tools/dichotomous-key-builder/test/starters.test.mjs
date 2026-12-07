// starters.test.mjs — the five starter keys of 057's "Start from a key" shelf
// (improvement list S21, part 1). Pure Node, no browser.
//
//   node Tools/dichotomous-key-builder/test/starters.test.mjs
//
// Holds each starter to the rules a dichotomous key must keep: both choices of
// every couplet written, every step reached from exactly one couplet, no loop,
// every final choice a result with an example specimen, no result reached
// twice (so every specimen has exactly one path). Then the counts, a few walks
// by the words of the choices, instantiate()'s fresh ids, and mutants proving
// audit() sees each fault it claims to.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'dkb-starters.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const S = ctx.DkbStarters;

let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const clone = o => JSON.parse(JSON.stringify(o));

console.log('057 starter keys');

/* 1. the shelf: five keys, in this order */
eq(S.list.map(k => k.id), ['leaves', 'stream', 'rocks', 'minerals', 'glassware'], 'five starters');

/* 2. every starter is a sound key */
for (const k of S.list) {
  eq(S.audit(k.steps), [], `${k.id}: audit finds nothing`);
  ok(k.title && k.about, `${k.id}: title and about written`);
  k.steps.forEach((s, i) => eq(s.id, 'q' + (i + 1), `${k.id}: step ${i + 1} id`));
  // every result with its examples; no photograph or URL anywhere
  ok(!/https?:|\.jpe?g|\.png|idb:/i.test(JSON.stringify(k)), `${k.id}: text only`);
  // 057's own computeWarnings rules: reachable, no dead end, examples on each result
  k.steps.forEach((s, i) => {
    const reached = i === 0 || k.steps.some(o => o.a.leadsTo === s.id || o.b.leadsTo === s.id);
    ok(reached, `${k.id}: step ${i + 1} reachable`);
    for (const L of ['a', 'b']) {
      const c = s[L];
      if (!c.leadsTo) {
        ok(c.result.trim() && c.examples.trim(), `${k.id}: ${i + 1}${L} result and examples`);
      }
    }
  });
  // results = couplets + 1 in a tree with two choices each
  const c = S.counts(k);
  eq(c.results, c.couplets + 1, `${k.id}: results = couplets + 1`);
}

/* 3. counts */
const counts = Object.fromEntries(S.list.map(k => [k.id, S.counts(k)]));
eq(counts.leaves, { couplets: 7, results: 8 }, 'leaves 7 couplets, 8 results');
// The spec's counts were 14 / 11 / 11; the fact check added the gilled/lunged snail split and the
// hellgrammite (stream), scoria and schist (rocks) and graphite (minerals), each a common specimen
// that had no path (HISTORY says why).
eq(counts.stream, { couplets: 15, results: 16 }, 'stream 15 couplets, 16 results');
eq(counts.rocks, { couplets: 12, results: 13 }, 'rocks 12 couplets, 13 results');
eq(counts.minerals, { couplets: 11, results: 12 }, 'minerals 11 couplets, 12 results');
eq(counts.glassware, { couplets: 8, results: 9 }, 'glassware 8 couplets, 9 results');

/* every stream result names its tolerance */
for (const s of S.byId('stream').steps) for (const L of ['a', 'b']) {
  if (!s[L].leadsTo) ok(/\((sensitive|somewhat tolerant|tolerant)\)$/.test(s[L].result), `stream ${s.id}${L} ends with a tolerance: ${s[L].result}`);
}
/* the spec's rocks, minerals and glassware, with the fact check's additions */
const resultsOf = id => S.byId(id).steps.flatMap(s => ['a', 'b'].filter(L => !s[L].leadsTo).map(L => s[L].result)).sort();
eq(resultsOf('rocks'), ['Basalt', 'Conglomerate', 'Gneiss', 'Granite', 'Limestone', 'Marble', 'Obsidian', 'Pumice', 'Sandstone', 'Schist', 'Scoria', 'Shale', 'Slate'], 'rocks results');
eq(resultsOf('minerals'), ['Calcite', 'Feldspar', 'Galena', 'Graphite', 'Gypsum', 'Halite', 'Hematite', 'Magnetite', 'Mica', 'Pyrite', 'Quartz', 'Talc'], 'minerals results');
eq(resultsOf('glassware'), ['Beaker', 'Dropper pipette', 'Erlenmeyer flask', 'Evaporating dish', 'Funnel', 'Graduated cylinder', 'Petri dish', 'Test tube', 'Watch glass'], 'glassware results');
ok(S.byId('minerals').steps.some(s => /do not taste/i.test(s.a.text + s.b.text)), 'the halite couplet says do not taste');

/* 4. walks by the words of the choices */
function walkWords(k, words) {
  const letters = [];
  let s = k.steps[0];
  for (const w of words) {
    // a choice that starts with the words wins; otherwise the words must be in exactly one choice
    const starts = ['a', 'b'].filter(x => s[x].text.toLowerCase().startsWith(w));
    const has = ['a', 'b'].filter(x => s[x].text.toLowerCase().includes(w));
    const pick = starts.length === 1 ? starts : has;
    if (pick.length !== 1) return { stuck: `"${w}" at ${s.id}` };
    const L = pick[0];
    letters.push(L);
    if (s[L].leadsTo) s = k.steps.find(o => o.id === s[L].leadsTo);
  }
  return S.walk(k.steps, letters);
}
eq(walkWords(S.byId('leaves'), ['broad', 'one piece', 'edge has lobes', 'opposite']).result, 'Maple', 'leaves: broad / one piece / lobes / opposite ends at Maple');
eq(walkWords(S.byId('leaves'), ['broad', 'leaflets', 'fingers']).result, 'Buckeye or horse chestnut', 'leaves: compound, palmate');
eq(walkWords(S.byId('leaves'), ['broad', 'one piece', 'no lobes', 'teeth', 'lopsided']).result, 'Elm, hackberry or basswood', 'leaves: lopsided base');
eq(walkWords(S.byId('stream'), ['has jointed legs', 'no shell', 'not shaped', 'two or three', 'or three flat', 'thin tails']).result, 'Mayfly nymph (sensitive)', 'stream: mayfly');
eq(walkWords(S.byId('stream'), ['has jointed legs', 'no shell', 'not shaped', 'no long', 'more than six', 'more than ten', 'top to bottom']).result, 'Aquatic sowbug (somewhat tolerant)', 'stream: sowbug');
eq(walkWords(S.byId('rocks'), ['not glassy', 'does not fizz', 'too fine', 'thin layers', 'splits', 'no flakes', 'hard']).result, 'Slate', 'rocks: slate');
eq(walkWords(S.byId('minerals'), ['shines like metal', 'not pulled', 'silver', 'red-brown']).result, 'Hematite', 'minerals: hematite');
eq(walkWords(S.byId('minerals'), ['nonmetallic', 'does not peel', 'does not dissolve', 'does not scratch', 'does not fizz', 'curved']).result, 'Quartz', 'minerals: quartz');
eq(walkWords(S.byId('stream'), ['has jointed legs', 'no shell', 'not shaped', 'no long', 'six legs', 'no hinged', 'soft body', 'pincer']).result, 'Hellgrammite, the larva of a dobsonfly (sensitive)', 'stream: hellgrammite');
eq(walkWords(S.byId('minerals'), ['shines like metal', 'not pulled', 'silver', 'gray or black', 'greasy']).result, 'Graphite', 'minerals: graphite');
eq(walkWords(S.byId('minerals'), ['nonmetallic', 'stay bent', 'does not dissolve', 'scratches it', 'does not feel']).result, 'Gypsum', 'minerals: selenite (sheets that stay bent) is gypsum');
eq(walkWords(S.byId('glassware'), ['top only', 'taller', 'flat base', 'straight', 'tall and narrow']).result, 'Graduated cylinder', 'glassware: graduated cylinder');
eq(S.walk(S.byId('leaves').steps, ['b', 'b']).stuck !== undefined, true, 'walk: stopping mid-key is not a result');

/* 5. instantiate: fresh ids, every branch kept */
let n = 0;
const made = S.instantiate(S.byId('stream'), () => 'z' + (++n));
eq(made.title, S.byId('stream').title, 'instantiate keeps the title');
eq(made.steps.map(s => s.id), S.byId('stream').steps.map((_, i) => 'z' + (i + 1)), 'instantiate gives fresh ids');
eq(S.audit(made.steps), [], 'instantiated key is still sound');
eq(S.walk(made.steps, ['b', 'b', 'b', 'a', 'b', 'b']).result, S.walk(S.byId('stream').steps, ['b', 'b', 'b', 'a', 'b', 'b']).result, 'instantiated key walks the same');
made.steps[0].a.text = 'changed';
ok(S.byId('stream').steps[0].a.text !== 'changed', 'instantiate copies, never shares');

/* 6. mutants: audit sees each fault */
const mutants = [
  ['dead end', k => { k.steps[2].a.result = ''; }],
  ['missing examples', k => { k.steps[2].a.examples = ' '; }],
  ['missing description', k => { k.steps[1].b.text = ''; }],
  ['unknown step', k => { k.steps[1].a.leadsTo = 'q99'; }],
  ['unreachable step', k => { k.steps[1].a = { text: 'x', leadsTo: '', result: 'X', examples: 'x' }; }],
  ['loop', k => { k.steps[6].a = { text: 'x', leadsTo: 'q4', result: '', examples: '' }; }],
  ['shared step', k => { k.steps[2].a = { text: 'x', leadsTo: 'q4', result: '', examples: '' }; }],
  ['duplicate result', k => { k.steps[2].b.result = k.steps[2].a.result; }],
  ['leads on and names a result', k => { k.steps[0].b.result = 'Tree'; }],
  ['back to step 1', k => { k.steps[6].b = { text: 'x', leadsTo: 'q1', result: '', examples: '' }; }]
];
for (const [name, fn] of mutants) {
  const k = clone(S.byId('leaves'));
  fn(k);
  ok(S.audit(k.steps).length > 0, `mutant caught: ${name}`);
}
ok(S.audit([]).length === 1, 'empty key is a problem');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
