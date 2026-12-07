// bank-ids.test.mjs — 062's built-in ids and content (H10, v781). A teacher's
// hidden-question list (gbq_disabled_v1) points at built-ins by id, so bi0 to
// bi119 are held, id, text and answer, to frozen-ids.json as they stood at
// v780; later ids are explicit and unique; every map question names a region
// that is in the vendored map data; and all 50 states and 60 countries have
// one. Mutants show each check can fail.
//
//   node Tools/geography-bee-quiz-generator/test/bank-ids.test.mjs   (npm run test:geo-bee-ids)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'gbq-bank.js'), 'utf8');
const FROZEN = JSON.parse(fs.readFileSync(path.join(here, 'frozen-ids.json'), 'utf8'));
const data = f => JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'blank-map-generator', 'data', f), 'utf8'));
const NAMES = {
  us: data('us-states-10m.json').features.map(f => f.properties.name),
  world: data('world-countries-110m.json').features.map(f => f.properties.name),
};
const NOT_STATES = ['District of Columbia', 'American Samoa', 'Guam', 'Puerto Rico', 'United States Virgin Islands', 'Commonwealth of the Northern Mariana Islands'];

function bankFrom(src) {
  const window = {};
  vm.runInNewContext(src, { window });
  return window.GeographyBeeBank;
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'bi' + (a + i));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Every problem with a bank source, as a list of messages. */
function problems(src) {
  const out = [];
  const want = (cond, msg) => { if (!cond) out.push(msg); };
  const bank = bankFrom(src);
  const items = bank.items();
  const ids = items.map(i => i.id);

  want(FROZEN.length === 120, 'frozen-ids.json holds 120 rows');
  want(eq(items.slice(0, 120).map(i => [i.id, i.q, i.a]), FROZEN), 'bi0 to bi119 are as frozen: id, question, answer, in order');
  want(new Set(ids).size === ids.length, 'every id is used once');
  want(eq(ids, range(0, 259)), 'the ids are bi0 to bi259, in order');

  const by = cat => items.filter(i => i.category === cat);
  want(eq(['capitals', 'landmarks', 'mapskills', 'maps', 'civics', 'economics'].map(c => by(c).length), [30, 30, 30, 110, 30, 30]), 'the category sizes are 30, 30, 30, 110, 30, 30');
  want(eq(by('civics').map(i => i.id), range(200, 229)) && by('civics').every(i => i.area === 'north-america'), 'civics is bi200 to bi229, North America');
  want(eq(by('economics').map(i => i.id), range(230, 259)) && by('economics').every(i => i.area === 'global'), 'economics is bi230 to bi259, no region');
  want(bank.CAT_LABELS.civics === 'Civics' && bank.CAT_LABELS.economics === 'Economics', 'the two categories have labels');

  const maps = items.filter(i => i.map);
  for (const m of maps) want(NAMES[m.map.dataset] && NAMES[m.map.dataset].includes(m.map.region), m.id + ': "' + m.map.region + '" is in the ' + m.map.dataset + ' map data');
  const states = maps.filter(m => m.map.dataset === 'us').map(m => m.map.region).sort();
  const countries = maps.filter(m => m.map.dataset === 'world').map(m => m.map.region);
  want(eq(states, NAMES.us.filter(n => !NOT_STATES.includes(n)).sort()) && states.length === 50, 'each of the 50 states has exactly one map question');
  want(countries.length === 60 && new Set(countries).size === 60, '60 different countries have a map question');

  // Multiple choice draws wrong answers from the same category, so a prompt
  // used twice with two answers would offer a right answer as a wrong one.
  const prompts = items.filter(i => !i.map).map(i => i.q);
  want(new Set(prompts).size === prompts.length, 'no text question is asked twice');
  want(items.every(i => i.q && i.a), 'every item has a question and an answer');

  const set = bank.questions();
  want(set.length === 150 && !set.some(q => q.map), 'the seed set is the 150 text questions, no map question');
  return out;
}

let failed = 0;
for (const p of problems(SRC)) { failed++; console.error('FAIL  ' + p); }

const mutants = [
  ['a text question appended before the map rows', "['mapskills', 'On most maps,", "['mapskills', 'Extra?', 'x', 'global'],\n    ['mapskills', 'On most maps,"],
  ['an old answer edited', "'Paris', 'europe'", "'Lyon', 'europe'"],
  ['a repeated id', "['bi199',", "['bi198',"],
  ['a region name that is not in the data', "'Dem. Rep. Congo'", "'DR Congo'"],
  ['a state asked twice', "'Alabama', 'Alabama'", "'Arizona', 'Arizona'"],
  ['a civics row dropped', /\n {4}\['bi229'[^\n]*/, ''],
];
for (const [name, from, to] of mutants) {
  const src = SRC.replace(from, to);
  if (src === SRC) { failed++; console.error('FAIL  mutant did not apply: ' + name); continue; }
  if (!problems(src).length) { failed++; console.error('FAIL  mutant not caught: ' + name); }
}

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('geo-bee ids: all checks passed, ' + mutants.length + ' mutants caught');
