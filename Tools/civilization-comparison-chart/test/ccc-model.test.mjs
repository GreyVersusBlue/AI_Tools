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

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
