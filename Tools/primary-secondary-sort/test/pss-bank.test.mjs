// pss-bank.test.mjs — the sources of 094 Primary vs Secondary Source Sort (H20), pure Node.
//
//   node Tools/primary-secondary-sort/test/pss-bank.test.mjs   (npm run test:primary-secondary-bank)
//
// Pins: 34 items with unique ids; every item has a known answer, a known topic, non-empty text and a
// non-empty why; the primary and secondary counts are within 2 of each other; exactly four "depends"
// cards; select() honours the topic and the depends switch; order() is a permutation and run() with the
// same seed gives the same order (with _shared/grouping.js's rng, which the page uses), a different seed
// a different one; the dated items the spec names carry the dates a second model checked.
//
// Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, '_shared/grouping.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'Tools/primary-secondary-sort/pss-bank.js'), 'utf8'), ctx);
const { PssBank, Grouping } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('094 pss-bank: shape, counts, select, order, run, dated items');

const items = PssBank.items;
eq(items.length, 34, 'the bank ships 34 items');
eq(new Set(items.map(i => i.id)).size, 34, 'every id is unique');
const topics = new Set(PssBank.TOPICS.map(t => t.id));
for (const it of items) {
  ok(/^[psd]\d\d$/.test(it.id), `${it.id}: id is p/s/d and two digits`);
  ok(['primary', 'secondary', 'depends'].includes(it.answer), `${it.id}: answer is primary, secondary or depends`);
  ok(it.id[0] === it.answer[0], `${it.id}: the id's letter matches the answer`);
  ok(topics.has(it.topic), `${it.id}: topic ${it.topic} is in TOPICS`);
  ok(typeof it.text === 'string' && it.text.trim().length > 10, `${it.id}: has text`);
  ok(typeof it.why === 'string' && it.why.trim().length > 10, `${it.id}: has a non-empty why`);
  ok(/[.]$/.test(it.text) && /[.]$/.test(it.why), `${it.id}: text and why end with a full stop`);
  ok(!/[<>&]/.test(it.text + it.why), `${it.id}: no markup characters`);
  eq(Object.keys(it).sort(), ['answer', 'id', 'text', 'topic', 'why'], `${it.id}: exactly the five fields`);
}
const count = a => items.filter(i => i.answer === a).length;
ok(Math.abs(count('primary') - count('secondary')) <= 2, `primary (${count('primary')}) and secondary (${count('secondary')}) are within 2`);
eq(count('depends'), 4, 'four "it depends" cards');
eq(new Set(items.map(i => i.text)).size, 34, 'no two items read the same');
for (const t of PssBank.TOPICS) ok(items.some(i => i.topic === t.id && i.answer !== 'depends'), `topic ${t.id} has a card without the depends cards`);
eq(Object.keys(PssBank.ANSWERS), ['primary', 'secondary', 'depends'], 'three answers, in button order');

// ---- select ----
eq(PssBank.select({}).length, 30, 'no options: every item but the depends cards');
eq(PssBank.select({ depends: true }).length, 34, 'depends on: all 34');
eq(PssBank.select({ topic: 'nope', depends: true }).length, 34, 'an unknown topic is every topic');
for (const t of PssBank.TOPICS) {
  const s = PssBank.select({ topic: t.id, depends: true });
  ok(s.length > 0 && s.every(i => i.topic === t.id), `topic ${t.id}: only its items`);
  ok(PssBank.select({ topic: t.id }).every(i => i.answer !== 'depends'), `topic ${t.id}, depends off: no depends card`);
}
eq(PssBank.select({}).map(i => i.id), items.filter(i => i.answer !== 'depends').map(i => i.id), 'select keeps bank order');

// ---- order and run ----
const base = PssBank.select({ depends: true });
const shuffled = PssBank.order(base, Grouping.rng(4821));
eq(shuffled.map(i => i.id).sort(), base.map(i => i.id).sort(), 'order() is a permutation');
eq(base.map(i => i.id), items.map(i => i.id), 'order() does not change its input');
const r1 = PssBank.run({ depends: true, seed: 4821 }, Grouping.rng).map(i => i.id);
const r2 = PssBank.run({ depends: true, seed: 4821 }, Grouping.rng).map(i => i.id);
const r3 = PssBank.run({ depends: true, seed: 4822 }, Grouping.rng).map(i => i.id);
eq(r1, r2, 'the same seed gives the same order');
ok(JSON.stringify(r1) !== JSON.stringify(r3), 'a different seed gives a different order');
ok(JSON.stringify(r1) !== JSON.stringify(base.map(i => i.id)), 'a run is shuffled, not bank order');
eq(PssBank.order([], Grouping.rng(1)), [], 'an empty list orders to empty');
// the Fisher-Yates arithmetic, from a fixed stream
const fixed = () => { const v = [0.9, 0.1, 0.5]; let k = 0; return () => v[k++ % v.length]; };
eq(PssBank.order(['a', 'b', 'c', 'd'], fixed()), ['c', 'b', 'a', 'd'], 'order() is Fisher-Yates from the end, j = floor(rng * (i + 1))');

// ---- the dated items the spec names (checked by a second model, HISTORY.md AI-117) ----
const text = id => items.find(i => i.id === id).text;
ok(/Benjamin Franklin/.test(text('p06')) && /Pennsylvania Gazette/.test(text('p06')) && /1754/.test(text('p06')), 'Join, or Die: Franklin, Pennsylvania Gazette, 1754');
ok(/Brown v\. Board of Education \(1954\)/.test(text('p13')), 'Brown v. Board: 1954');
ok(/1783/.test(text('p11')), 'Treaty of Paris: 1783');
ok(/Gettysburg Address \(1863\)/.test(text('p14')), 'Gettysburg Address: 1863');
ok(/John Smith/.test(text('p15')) && /1612/.test(text('p15')), 'Smith\'s map of Virginia: 1612');
ok(/December 8, 1941/.test(text('p05')) && /the day before/.test(text('p05')), 'Pearl Harbor: the front page of the 8th reports the attack of the day before (7 December 1941)');
ok(/Valley Forge in 1778/.test(text('p01')), 'Valley Forge: the winter of 1777-78, a letter of 1778');
ok(/1776/.test(text('p03')), 'the Declaration: adopted 1776');
ok(/1963/.test(text('p07')), 'the March on Washington: 1963');


// ---- WH02: the question bank's read-only set (AI-341) -------------------------------------------
// Loaded into a fresh context beside the real _shared/question-bank.js, the file registers its set
// with every question kept (dropped === 0); with no QuestionBank it throws nothing.
function bankCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, '_shared/question-bank.js'), 'utf8'), c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c);
  return c;
}
function bareCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c);
  return c;
}

{
  const FILES = ['Tools/primary-secondary-sort/pss-bank.js'];
  const c = bankCtx(FILES), QB = c.QuestionBank;
  const set = QB.sets().find(s => s.id === '094');
  ok(!!set, '094: the set is registered');
  eq(set && set.title, 'Primary or secondary? (094)', '094: titled "Primary or secondary? (094)"');
  const qs = QB.setQuestions('094');
  eq(qs.length, 30, '094: 34 cards less the 4 "depends" cards is 30 questions (dropped === 0)');
  eq(set.count, 30, '094: the set counts 30');
  ok(qs.every(q => /^seed:094:[ps]\d+$/.test(q.id)), '094: ids are seed:094:<card id>');
  ok(qs.every(q => / Primary or secondary source\?$/.test(q.prompt)), '094: every prompt ends "Primary or secondary source?"');
  ok(qs.every(q => /^(Primary|Secondary)\. \S/.test(q.answer)), '094: every answer begins "Primary." or "Secondary." then the reason');
  const labels = PssBank.TOPICS.map(t => t.label);
  ok(qs.every(q => labels.includes(q.unit)), '094: every unit is a topic label');
  const dep = PssBank.items.filter(i => i.answer === 'depends').map(i => i.text);
  ok(!qs.some(q => dep.some(t => q.prompt.startsWith(t))), '094: no "depends" card is in the set');
  eq(new Set(qs.map(q => q.prompt)).size, 30, '094: no two prompts alike');
  let threw = false;
  try { bareCtx(FILES); } catch (e) { threw = true; }
  ok(!threw, '094: with no QuestionBank loaded the file throws nothing');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
