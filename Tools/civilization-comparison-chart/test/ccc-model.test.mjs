// ccc-model.test.mjs — CccData and CccModel of 096 Civilization Comparison Chart (H21), pure Node.
//
//   node Tools/civilization-comparison-chart/test/ccc-model.test.mjs   (npm run test:civ-chart-model)
//
// Pins: the six GRAPES categories in order; the fifteen civilizations in order (the seven ancient ones,
// then pack 2's eight classical and medieval ones, WH22), each with a name, dates, an era and all six
// cells; the defaults are still the seven ancient ones and settings stored before pack 2 load as they did;
// toggle() refuses an eighth; every one of the 90 cells is one sentence of 14 to 28 words, plain text, no em
// dash; no cell or date uses "primitive" or "advanced" or ranks one civilization over another ("more
// advanced", "greatest", "superior"); every date range says "about", and a date inside a cell follows "about", "in" or "from"; normalize() keeps known keys in
// chart order and falls back to all seven under three; toggle() refuses to go under three; pages() puts
// 3 or 4 on one page and 5 to 7 on two, split evenly, nothing lost or repeated.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ccc-data.js', 'ccc-model.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx);
const { CccData: D, CccModel: M } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('096 CccData and CccModel: 90 cells, word limits, wording rules, eras, settings, pages');

eq(D.CATEGORIES.map(c => c.label), ['Geography', 'Religion', 'Achievements', 'Politics', 'Economics', 'Social structure'], 'the six GRAPES categories, in order');
const ANCIENT = ['sumer', 'egypt', 'indus', 'china', 'greece', 'rome', 'maya'];
const PACK2 = ['han', 'gupta', 'byzantium', 'abbasid', 'mali', 'aztec', 'inca', 'japan'];
eq(D.CIVILIZATIONS.map(c => c.name), ['Mesopotamia (Sumer)', 'Ancient Egypt', 'Indus Valley', 'Shang and Zhou China', 'Ancient Greece', 'Rome', 'Maya',
  'Han China', 'Maurya and Gupta India', 'Byzantine Empire', 'Abbasid Caliphate', 'Mali Empire', 'Aztec Empire', 'Inca Empire', 'Feudal Japan'], 'the fifteen civilizations, in order');
eq(D.CIVILIZATIONS.map(c => c.key), [...ANCIENT, ...PACK2], 'their keys: the seven ancient ones unchanged, then pack 2');
eq(new Set(D.CIVILIZATIONS.map(c => c.key)).size, 15, 'fifteen distinct keys');
eq(D.CIVILIZATIONS.map(c => c.era), [...ANCIENT.map(() => 'ancient'), ...PACK2.map(() => 'classical-medieval')], 'the seven are tagged ancient, the eight classical-medieval');
eq(D.ERAS.map(e => [e.key, e.label]), [['ancient', 'Ancient'], ['classical-medieval', 'Classical and medieval']], 'two eras, in order, with the picker\'s labels');
eq(M.groups().map(g => [g.label, g.civs.map(c => c.key)]), [['Ancient', ANCIENT], ['Classical and medieval', PACK2]], 'groups(): the picker\'s two groups, each in chart order');
/* The original 42 cells, word for word: pack 2 must not change them (AI-119's checked text). */
eq(createHash('sha256').update(JSON.stringify(D.CIVILIZATIONS.slice(0, 7).map(c => [c.key, c.name, c.dates, c.cells]))).digest('hex').slice(0, 16),
  '05f605fdfb3023aa', 'the seven ancient records are unchanged (names, dates and all 42 cells)');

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
eq(cells, 90, '90 cells in all');

// settings
eq(M.DEFAULT_CIVS, ANCIENT, 'DEFAULT_CIVS is the seven ancient civilizations');
eq(M.normalize(null), { civs: ANCIENT, view: 'filled', category: 'geography', print: 'blank' }, 'normalize(null) is the defaults: the seven ancient, filled view, blank print');
eq(M.defaults().civs, ANCIENT, 'defaults() picks the seven ancient, not all fifteen');
eq(M.normalize({ civs: ANCIENT, view: 'category', category: 'politics', print: 'filled' }), { civs: ANCIENT, view: 'category', category: 'politics', print: 'filled' },
  'a setting stored before pack 2 (all seven) loads exactly as stored');
eq(M.normalize({ civs: ['indus', 'china', 'maya'], view: 'blank', category: 'economics', print: 'blank' }).civs, ['indus', 'china', 'maya'], 'and so does a stored pick of three');
eq(M.normalize({ civs: ['japan', 'han', 'egypt', 'inca'] }).civs, ['egypt', 'han', 'inca', 'japan'], 'a pick mixing the eras keeps chart order');
eq(M.normalize({ civs: [...ANCIENT, ...PACK2] }).civs, ANCIENT, 'a hand-made pick of more than seven keeps the first seven in chart order');
eq(M.toggle(ANCIENT, 'han', true), null, 'toggle refuses an eighth');
eq(M.toggle(['sumer', 'mali', 'aztec'], 'byzantium', true), ['sumer', 'byzantium', 'mali', 'aztec'], 'toggle adds a pack 2 civilization in chart order');
eq([M.allAncient(ANCIENT), M.allAncient(['sumer', 'egypt', 'han'])], [true, false], 'allAncient(): true only when every pick is ancient');
eq(M.normalize({ civs: ['maya', 'egypt', 'egypt', 'atlantis', 'sumer'], view: 'x', category: 'religion', print: 'filled' }),
  { civs: ['sumer', 'egypt', 'maya'], view: 'filled', category: 'religion', print: 'filled' }, 'normalize: known keys in chart order, no repeats; an unknown view falls back');
eq(M.normalize({ civs: ['maya', 'rome'] }).civs, ANCIENT, 'fewer than three known civilizations means the seven ancient');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'egypt', false), null, 'toggle refuses to go under three');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'rome', true), ['sumer', 'egypt', 'rome', 'maya'], 'toggle adds in chart order');
eq(M.toggle(['sumer', 'egypt', 'maya'], 'atlantis', true), null, 'toggle refuses an unknown key');

// pages
const shape = n => M.pages(M.ALL.slice(0, n)).map(p => p.length);
eq([shape(3), shape(4), shape(5), shape(6), shape(7)], [[3], [4], [3, 2], [3, 3], [4, 3]], '3 or 4 on one page, 5 to 7 on two, split evenly');
eq(M.pages(ANCIENT).flat().map(c => c.key), ANCIENT, 'nothing lost or repeated across the pages, in order');
ok(M.pages(ANCIENT).every(p => p.length <= M.PER_PAGE), 'no page holds more than four');
eq(M.pages(PACK2.slice(1)).map(p => p.map(c => c.key)), [PACK2.slice(1, 5), PACK2.slice(5)], 'seven of pack 2 print as 4 + 3 too');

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
  const names = D.CIVILIZATIONS.slice(0, 7).map(x => x.name);
  ok(qs.every(q => names.includes(q.answer)), '096: every answer is one of the seven ancient civilizations (pack 2 did not grow the set)');
  eq(createHash('sha256').update(JSON.stringify(c.CccData.bankQuestions())).digest('hex').slice(0, 16), '6b6684d5eb9d761a',
    '096: the set\'s questions are byte-for-byte what they were before pack 2 (018, 019, 020, 030 and 040 read them)');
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
