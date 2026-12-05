// edp-fair.test.mjs — EdpFair (Tools/experiment-design-planner/edp-fair.js), 059's fair-test checklist (S24).
// Named cases for "the same variable", each of the six rules, and the overrides (stored only when they
// differ from the rule, the field gone when empty); then each rule is checked against a deliberately
// broken copy of the module, which must fail it.
//   node Tools/experiment-design-planner/test/edp-fair.test.mjs   (npm run test:edp-fair)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/experiment-design-planner/edp-fair.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx);
  return ctx.EdpFair;
}

const rows = (...t) => t.map((x, i) => ({ id: 'r' + i, text: x }));
const GOOD = {
  varIndependent: 'sugar amount', varDependent: 'dissolving time',
  controlled: rows('amount of water'), materials: rows('cup', 'sugar'),
  procedure: rows('Pour the water.', 'Add the sugar.', 'Time it.'),
  trials: 3, measure: 'a stopwatch, in seconds'
};
const auto = (F, plan) => Object.fromEntries(F.rules(plan).map((r) => [r.id, r.auto]));

function cases(F) {
  const out = [];
  const t = (cond, label) => out.push([!!cond, label]);
  t(F.sameVariable('water temperature', 'temperature of the water'), '"water temperature" / "temperature of the water" warn');
  t(F.sameVariable('Water Temperature', 'water temperature'), 'the same words in another case warn');
  t(F.sameVariable('temperature', 'water temperature'), 'one inside the other warns');
  t(F.sameVariable('number of plants', 'plant number'), 'a plural -s is set aside');
  t(!F.sameVariable('sugar amount', 'dissolving time'), '"sugar amount" / "dissolving time" pass');
  t(!F.sameVariable('time of day', 'time to dissolve'), 'one shared word is not the same variable');
  t(!F.sameVariable('', 'time'), 'a blank one does not warn');
  t(!F.sameVariable('the', 'of the'), 'only little words: no warning');
  const g = auto(F, GOOD);
  t(g.one && g.held && g.measure && g.repeat && g.materials && !g.safety, 'a whole plan ticks five; safety is the teacher\'s');
  t(!auto(F, { ...GOOD, varDependent: 'temperature of the sugar amount' }).one, 'the same variable fails "only one thing changes"');
  t(!auto(F, { ...GOOD, varDependent: '' }).one, 'no dependent variable fails "only one thing changes"');
  t(!auto(F, { ...GOOD, trials: 2 }).repeat, 'trials 2 fails "repeat"');
  t(auto(F, { ...GOOD, trials: 3 }).repeat, 'trials 3 passes "repeat"');
  t(!auto(F, { ...GOOD, trials: undefined }).repeat, 'no trials typed fails "repeat"');
  t(!auto(F, { ...GOOD, trials: 11 }).repeat && F.trialsOf({ trials: 11 }) === null, 'trials 11 is not a number of trials');
  t(F.trialsOf({ trials: '4' }) === 4 && F.trialsOf({}) === null, 'trialsOf reads a typed number, null when absent');
  t(!auto(F, { ...GOOD, controlled: [] }).held, 'an empty controlled list fails');
  t(!auto(F, { ...GOOD, controlled: rows('  ') }).held, 'a blank controlled row fails');
  t(!auto(F, { ...GOOD, measure: '  ' }).measure, 'a blank measure fails');
  t(!auto(F, { ...GOOD, procedure: rows('a', 'b', '') }).materials, 'two steps fail "materials and 3 steps"');
  t(!auto(F, { ...GOOD, materials: rows('') }).materials, 'no materials fail');
  t(F.rules({}).length === 6 && F.rules({}).every((r) => r.auto === false), 'an empty plan: six rows, none ticked');

  const p = JSON.parse(JSON.stringify(GOOD));
  F.setOverride(p, 'repeat', true);
  t(!('fairOverrides' in p), 'ticking what is already ticked stores nothing');
  F.setOverride(p, 'safety', true);
  t(JSON.stringify(p.fairOverrides) === '{"safety":true}', 'the safety tick is stored');
  F.setOverride(p, 'repeat', false);
  const c = F.checklist(p);
  t(c.find((r) => r.id === 'repeat').checked === false && c.find((r) => r.id === 'repeat').overridden, 'an untick overrides the rule');
  F.setOverride(p, 'repeat', true);
  F.setOverride(p, 'safety', false);
  t(!('fairOverrides' in p), 'putting both back takes the field off the plan');
  F.setOverride(p, 'nonsense', true);
  t(!('fairOverrides' in p), 'an unknown rule is ignored');
  return out;
}

let failed = 0;
for (const [pass, label] of cases(load())) { if (!pass) { failed++; console.log('  FAIL ' + label); } }
const base = cases(load()).length;
console.log(`${base - failed} of ${base} cases pass`);

// Mutants: each breaks one rule; the suite must notice every one.
const MUTANTS = [
  ['containment is dropped', (s) => s.replace('return inside(wa, wb) || inside(wb, wa);', 'return false;')],
  ['little words are kept', (s) => s.replace('!SMALL[w]', 'true')],
  ['the trials line is 2', (s) => s.replace('var MIN_TRIALS = 3;', 'var MIN_TRIALS = 2;')],
  ['controlled rows are not checked for text', (s) => s.replace("return x && String(x.text == null ? '' : x.text).trim();", 'return x;')],
  ['steps line is 2', (s) => s.replace('var MIN_STEPS = 3;', 'var MIN_STEPS = 2;')],
  ['an empty override object is kept', (s) => s.replace('else delete plan.fairOverrides;', 'else plan.fairOverrides = ov;')],
  ['every tick is stored', (s) => s.replace('if (!!checked === rule.auto) delete ov[id];\n    else ov[id] = !!checked;', 'ov[id] = !!checked;')],
  ['measure is not required', (s) => s.replace('auto: !!text(plan.measure)', 'auto: true')],
];
let survived = 0;
for (const [name, mut] of MUTANTS) {
  const bad = cases(load(mut)).filter(([pass]) => !pass).length;
  if (!bad) { survived++; console.log('  FAIL mutant survived: ' + name); }
}
console.log(`${MUTANTS.length - survived} of ${MUTANTS.length} mutants caught`);
if (failed || survived) process.exit(1);
