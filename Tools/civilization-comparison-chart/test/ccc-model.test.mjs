// ccc-model.test.mjs — CccData and CccModel of 096 Civilization Comparison Chart (H21), pure Node.
//
//   node Tools/civilization-comparison-chart/test/ccc-model.test.mjs   (npm run test:civ-chart-model)
//
// Pins: the six GRAPES categories in order; the seven civilizations in order, each with a name, dates
// and all six cells; every one of the 42 cells is one sentence of 14 to 28 words, plain text, no em
// dash; no cell or date uses "primitive" or "advanced" or ranks one civilization over another ("more
// advanced", "greatest", "superior"); every date range says "about", and a date inside a cell follows "about", "in" or "from"; normalize() keeps known keys in
// chart order and falls back to all seven under three; toggle() refuses to go under three; pages() puts
// 3 or 4 on one page and 5 to 7 on two, split evenly, nothing lost or repeated.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ccc-data.js', 'ccc-model.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx);
const { CccData: D, CccModel: M } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('096 CccData and CccModel: 42 cells, word limits, wording rules, settings, pages');

eq(D.CATEGORIES.map(c => c.label), ['Geography', 'Religion', 'Achievements', 'Politics', 'Economics', 'Social structure'], 'the six GRAPES categories, in order');
eq(D.CIVILIZATIONS.map(c => c.name), ['Mesopotamia (Sumer)', 'Ancient Egypt', 'Indus Valley', 'Shang and Zhou China', 'Ancient Greece', 'Rome', 'Maya'], 'the seven civilizations, in order');
eq(new Set(D.CIVILIZATIONS.map(c => c.key)).size, 7, 'seven distinct keys');

let cells = 0;
for (const c of D.CIVILIZATIONS) {
  ok(typeof c.dates === 'string' && /\babout\b/.test(c.dates), `${c.name}: its dates say "about" (${c.dates})`);
  eq(Object.keys(c.cells).sort(), M.CATS.slice().sort(), `${c.name}: exactly the six cells`);
  for (const k of M.CATS) {
    const s = c.cells[k];
    if (!ok(typeof s === 'string' && s.length, `${c.name} / ${k}: a cell`)) continue;
    cells++;
    const n = M.wordCount(s);
    ok(n >= M.WORDS.min && n <= M.WORDS.max, `${c.name} / ${k}: ${n} words, want ${M.WORDS.min} to ${M.WORDS.max}`);
    ok(/\.$/.test(s) && !/\.\s+[A-Z]/.test(s.replace(/\b(BCE|CE)\./g, '')), `${c.name} / ${k}: one sentence ending in a full stop`);
    ok(!/[<>&—]/.test(s), `${c.name} / ${k}: plain text, no markup, no em dash`);
    ok(!/primitive|advanced|civilized|savage|greatest|superior|inferior|better than|worse than/i.test(s), `${c.name} / ${k}: no ranking word`);
    for (const m of s.matchAll(/(\S+)\s+(\d{2,4}) (BCE|CE)\b/g)) {
      ok(['about', '(about', 'in', 'from'].includes(m[1]), `${c.name} / ${k}: the date ${m[2]} ${m[3]} follows "about", "in" or "from" (got "${m[1]}")`);
    }
  }
}
eq(cells, 42, '42 cells in all');

// settings
eq(M.normalize(null), { civs: M.ALL, view: 'filled', category: 'geography', print: 'blank' }, 'normalize(null) is the defaults: all seven, filled view, blank print');
eq(M.normalize({ civs: ['maya', 'egypt', 'egypt', 'atlantis', 'sumer'], view: 'x', category: 'religion', print: 'filled' }),
  { civs: ['sumer', 'egypt', 'maya'], view: 'filled', category: 'religion', print: 'filled' }, 'normalize: known keys in chart order, no repeats; an unknown view falls back');
eq(M.normalize({ civs: ['maya', 'rome'] }).civs.length, 7, 'fewer than three known civilizations means all seven');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'egypt', false), null, 'toggle refuses to go under three');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'rome', true), ['sumer', 'egypt', 'rome', 'maya'], 'toggle adds in chart order');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'atlantis', true), null, 'toggle refuses an unknown key');

// pages
const shape = n => M.pages(M.ALL.slice(0, n)).map(p => p.length);
eq([shape(3), shape(4), shape(5), shape(6), shape(7)], [[3], [4], [3, 2], [3, 3], [4, 3]], '3 or 4 on one page, 5 to 7 on two, split evenly');
eq(M.pages(M.ALL).flat().map(c => c.key), M.ALL, 'nothing lost or repeated across the pages, in order');
ok(M.pages(M.ALL).every(p => p.length <= M.PER_PAGE), 'no page holds more than four');

// word count itself
eq([M.wordCount('A 365-day calendar - and more.'), M.wordCount(''), M.wordCount('Yucatán Peninsula')], [5, 0, 2], 'wordCount: a hyphenated word is one, a lone dash is none');


// ---- WH02: the question bank's read-only set (AI-341) -------------------------------------------
// Loaded into a fresh context beside the real _shared/question-bank.js, the file registers its set
// with every question kept (dropped === 0); with no QuestionBank it throws nothing.
const ROOT2 = path.resolve(DIR, '../..');
function bankCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT2, '_shared/question-bank.js'), 'utf8'), c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT2, f), 'utf8'), c);
  return c;
}
function bareCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT2, f), 'utf8'), c);
  return c;
}

{
  const FILES = ['Tools/civilization-comparison-chart/ccc-data.js'];
  const c = bankCtx(FILES), QB = c.QuestionBank;
  const left = c.CccData.bankLeftOut();
  console.log('  096 cells left out of the bank set (they name their own civilization): ' + left.join(', '));
  const set = QB.sets().find(s => s.id === '096');
  ok(!!set, '096: the set is registered');
  eq(set && set.title, 'Civilizations (096)', '096: titled "Civilizations (096)"');
  const qs = QB.setQuestions('096');
  const dropped = c.CccData.bankDropped();
  eq(dropped.join(','), 'sumer-society,china-society,maya-society', '096: the three ambiguous society clues are dropped');
  ok(left.every(id => !dropped.includes(id)), '096: no cell is both left out and dropped');
  ok(left.includes('china-religion') && left.includes('china-politics'), '096: the Shang and Zhou clues are left out (they name the answer)');
  eq(qs.length + left.length + dropped.length, 42, '096: every one of the 42 cells is a question, left out or dropped');
  eq(qs.length, 30, '096: 30 questions');
  ok(!qs.some(q => dropped.some(d => q.id === 'seed:096:' + d)), '096: no dropped cell is a question');
  eq(qs.length, set.count, '096: dropped === 0 (every question handed over was kept)');
  ok(qs.length >= 30 && qs.length <= 41, '096: between 30 and 41 questions (' + qs.length + ')');
  ok(left.length > 0, '096: at least one self-naming cell was left out');
  const names = D.CIVILIZATIONS.map(x => x.name);
  ok(qs.every(q => names.includes(q.answer)), '096: every answer is a civilization name');
  const labels = D.CATEGORIES.map(x => x.label);
  ok(qs.every(q => labels.includes(q.unit) && q.prompt.startsWith('Which civilization? (' + q.unit + ') ')), '096: prompt "Which civilization? (<category>) <cell>", unit the category');
  ok(qs.every(q => /^seed:096:[a-z]+-[a-z]+$/.test(q.id)), '096: ids are seed:096:<civ>-<category>');
  const SELFRE = { sumer: /mesopotamia|sumer/i, egypt: /egypt/i, indus: /\bindus\b/i, china: /china|chinese|shang|zhou/i, greece: /greece|greek/i, rome: /\brom(e|an)/i, maya: /maya/i };
  ok(qs.every(q => { const civ = q.id.split(':')[2].split('-')[0]; return !SELFRE[civ].test(q.prompt); }), '096: no kept question names its own civilization');
  ok(left.every(id => SELFRE[id.split('-')[0]].test(D.CIVILIZATIONS.find(x => x.key === id.split('-')[0]).cells[id.split('-')[1]])), '096: each cell left out really does name its own civilization');
  eq(new Set(qs.map(q => q.prompt)).size, qs.length, '096: no two prompts alike');
  let threw = false;
  try { bareCtx(FILES); } catch (e) { threw = true; }
  ok(!threw, '096: with no QuestionBank loaded the file throws nothing');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
