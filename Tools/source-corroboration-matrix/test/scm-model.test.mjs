// scm-model.test.mjs — ScmModel and ScmExample of 093 Source Corroboration Matrix (H22), pure Node.
//
//   node Tools/source-corroboration-matrix/test/scm-model.test.mjs   (npm run test:source-matrix-model)
//
// Pins: the seven fixed columns in order; the three levels' wording differs and only Honors GT closes
// with the two questions; normalize() keeps at most six rows, refuses unknown levels and prefills, drops a
// malformed key; printRows() gives six empty rows for 'blank', the sources with every judgment empty for
// 'sources', and the sample judgments only for 'key'; the example's five rows each carry a full key, and no
// key line calls a source "biased" or uses an em dash.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['scm-model.js', 'scm-example.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx);
const { ScmModel: M, ScmExample } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('093 ScmModel: columns, levels, normalize, printRows, the example');

eq(M.COLUMNS.map(c => c.key), ['source', 'made', 'purpose', 'pov', 'reliability', 'adds', 'agrees'], 'seven fixed columns, in print order');
eq(M.COLUMNS.map(c => c.head), ['Source', 'Who made it and when', 'Why they made it (purpose)', 'Point of view or bias',
  'How reliable? (1 Low to 4 High)', 'What it adds that the others do not', 'Agrees or disagrees with (letters)'], 'the column heads');
ok(M.COLUMNS.slice(1).every(c => c.starter.includes('___')), 'every judgment column has an Academic starter with a blank');
eq(M.COLUMNS[0].starter, '', 'the Source column has none');
const dirs = M.LEVELS.map(l => M.LEVEL_TEXT[l].directions);
eq(new Set(dirs).size, 3, 'the three levels have three different directions');
eq([M.LEVEL_TEXT.academic.closing, M.LEVEL_TEXT.honors.closing, M.LEVEL_TEXT.gt.closing],
  [[], [], ['Which claim do two or more sources support?', 'Which claim stands alone?']], 'only Honors GT closes with the two questions');
eq([M.letter(0), M.letter(5)], ['A', 'F'], 'letters A to F');

const n = M.normalize({ level: 'expert', prefill: 'half', rows: Array.from({ length: 9 }, (_, i) => ({ title: 'S' + i, date: 1770 })) }, 'X');
eq([n.name, n.level, n.prefill, n.rows.length, n.rows[0].date], ['X', 'academic', 'sources', 6, '1770'], 'normalize: six rows at most, an unknown level and prefill fall back, numbers become strings');
eq(M.normalize(null).rows, [], 'normalize(null) is an empty matrix');
eq(M.normalize({ rows: [{ title: 'a', key: { purpose: 'p', pov: 'v', reliability: 5, adds: 'a', agrees: 'g' } }] }).rows[0].key, undefined, 'a key with reliability 5 is dropped');
eq(M.normalize({ rows: [{ title: 'a', key: { purpose: 'p', pov: 'v', reliability: 2, adds: 'a' } }] }).rows[0].key, undefined, 'a key missing a field is dropped');
eq(M.normalize({ rows: [{ title: '<b>x</b>', key: { purpose: 'p', pov: 'v', reliability: 2, adds: 'a', agrees: 'g', evil: 1 } }] }).rows[0],
  { title: '<b>x</b>', creator: '', date: '', type: '', note: '', key: { purpose: 'p', pov: 'v', reliability: 2, adds: 'a', agrees: 'g' } }, 'a good key is kept, with no extra field; text is kept as text');
eq(M.blankDoc('Y'), { name: 'Y', level: 'academic', title: '', intro: '', prefill: 'sources', rows: [] }, 'blankDoc');

const ex = M.normalize(ScmExample.doc());
const blank = M.printRows(ex, 'blank');
eq(blank.length, 6, 'blank prints six rows whatever the matrix holds');
ok(blank.every(r => !r.source && !r.made && !r.purpose && !r.reliability), 'and every cell of them is empty');
const filled = M.printRows(ex, 'sources');
eq(filled.map(r => r.letter), ['A', 'B', 'C', 'D', 'E'], 'sources prints one row per source, lettered');
eq(filled[0].source, '"The Bloody Massacre" engraving (engraving)', 'the Source cell is the title and its type');
eq(filled[0].made, 'Paul Revere, after a design by Henry Pelham, 1770', 'the made cell is the maker and the date');
ok(filled.every(r => !r.purpose && !r.pov && r.reliability === 0 && !r.adds && !r.agrees && !r.why), 'the pre-filled sheet scores nothing: every judgment cell is empty');
const key = M.printRows(ex, 'key');
ok(key.every(r => r.purpose && r.pov && r.reliability >= 1 && r.reliability <= 4 && r.why && r.adds && r.agrees), 'the key fills every judgment cell');
eq(M.hasKey(ex), true, 'the example has a key');
eq(M.hasKey(M.blankDoc()), false, 'a new matrix has none');
eq(M.printRows({ rows: [{ title: 'Only a title' }] }, 'key')[0].purpose, '', 'a row with no key prints no judgment in the key');

const d = ScmExample.doc();
eq([d.title, d.rows.length, d.level, d.prefill], ['Why did the Boston Massacre have two stories?', 5, 'academic', 'sources'], 'the example: its question, five sources, Academic, pre-filled');
const words = JSON.stringify(d);
ok(!/\bbias(ed)?\b/i.test(words), 'the example never calls a source biased');
ok(d.rows.every(r => /^Has .*point of view/.test(r.key.pov)), 'every point-of-view line says the source has a point of view');
ok(!words.includes('—'), 'no em dash in the example');
ok(/March 5, 1770/.test(d.intro) && /Five colonists died/.test(d.intro), 'the intro gives the date and the five deaths');
ok(/Preston was acquitted, six soldiers were acquitted, and two soldiers were convicted of manslaughter/.test(d.rows[4].key.adds), 'the outcome of the trials, as checked');
ok(ScmExample.doc() !== ScmExample.doc() && ScmExample.doc().rows[0] !== d.rows[0], 'doc() hands out a fresh copy each time');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
