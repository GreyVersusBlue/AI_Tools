// ms-bank.test.mjs — the bank of 132 Mentor Sentence of the Day (E22), pure Node.
//
//   node Tools/mentor-sentence/test/ms-bank.test.mjs   (npm run test:mentor-bank)
//
// Pins: 100 rows, 10 per craft: grades 3/3/2 (6/7/8) and one each for the bands of
// _shared/grade-bands.js, 9 (grades 9–10) and 11 (grades 11–12) (WE09, AI-382); the first 80 rows are
// byte for byte what shipped before (append only, ids m80-m99 after them); ids unique; every row's fields have the
// spec's shape; every label part is an exact piece of its sentence, in order and never
// overlapping (MsBank.pieces), so the Label step can always draw it; pieces() gives the sentence
// back exactly; 10 to 25 words a row (a short-after-long row holds two sentences, up to 30);
// every short-after-long row has two sentences; every dialogue row has quotation marks; no row
// repeats another's sentence. Mutants: pieces() refuses a missing part, parts out of order and
// overlapping parts. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'ms-bank.js'), 'utf8'), ctx);
const B = ctx.MsBank;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

eq(B.CRAFTS.length, 10, 'ten crafts');
eq(B.ROWS.length, 100, '100 rows');
const ids = B.ROWS.map(r => r.id);
eq(new Set(ids).size, 100, 'ids are unique');
ok(ids.every(id => /^m\d+$/.test(id)), 'ids are m + a number');
eq(new Set(B.ROWS.map(r => r.sentence.toLowerCase())).size, 100, 'no sentence is repeated');
eq(crypto.createHash('sha256').update(JSON.stringify(B.ROWS.slice(0, 80))).digest('hex'),
  'fd599241c83d55647bbcbe9fdd9bb68df4c16eea25fd0296c017648bbb014690', 'the first 80 rows are unchanged, byte for byte (append only)');
eq(B.ROWS.slice(80).map(r => r.id), Array.from({ length: 20 }, (_, i) => 'm' + (80 + i)), 'the appended rows are m80 to m99, in order');
ok(B.ROWS.every(r => [6, 7, 8, 9, 11].includes(r.grade)), 'every grade is 6, 7 or 8, or the band 9 or 11');

for (const c of B.CRAFTS) {
  const rs = B.ROWS.filter(r => r.craft === c.key);
  eq([6, 7, 8, 9, 11].map(g => rs.filter(r => r.grade === g).length), [3, 3, 2, 1, 1], `${c.name}: 10 rows, grades 3/3/2, then one for grades 9–10 and one for grades 11–12`);
}
for (const g of [9, 11]) eq(B.ROWS.filter(r => r.grade === g).length, 10, `band ${g}: ten rows, one per craft`);
ok(B.ROWS.slice(80).every(r => r.grade === 9 || r.grade === 11), 'every appended row is in a high-school band');
eq(B.ROWS.filter(r => !B.craft(r.craft)).map(r => r.id), [], 'every row names a known craft');

const bad = [];
for (const r of B.ROWS) {
  const t = r.id;
  if (typeof r.sentence !== 'string' || r.sentence !== r.sentence.trim()) bad.push(t + ': sentence');
  if (!Array.isArray(r.notice) || r.notice.length < 2 || r.notice.length > 3 || !r.notice.every(q => typeof q === 'string' && q.trim().endsWith('?'))) bad.push(t + ': notice is 2 or 3 questions');
  if (!Array.isArray(r.label) || !r.label.length || !r.label.every(l => typeof l.part === 'string' && l.part && typeof l.as === 'string' && l.as.trim())) bad.push(t + ': label shape');
  else {
    for (const l of r.label) if (!r.sentence.includes(l.part)) bad.push(`${t}: "${l.part}" is not in the sentence`);
    const p = B.pieces(r.sentence, r.label);
    if (!p) bad.push(t + ': labels out of order or overlapping');
    else {
      if (p.map(x => x.text).join('') !== r.sentence) bad.push(t + ': pieces do not spell the sentence');
      if (p.filter(x => x.as).length !== r.label.length) bad.push(t + ': a label was lost');
    }
  }
  if (typeof r.imitate !== 'string' || r.imitate.trim().length < 20) bad.push(t + ': imitate');
  if (typeof r.why !== 'string' || !/[.]$/.test(r.why.trim())) bad.push(t + ': why is one sentence');
  const w = B.words(r.sentence), max = r.craft === 'short-long' ? 30 : 25;
  if (w < 10 || w > max) bad.push(`${t}: ${w} words (10 to ${max})`);
  if (r.craft === 'short-long' && (r.sentence.match(/[.!?](\s|$)/g) || []).length !== 2) bad.push(t + ': a short-after-long row holds two sentences');
  if (r.craft === 'dialogue' && !(r.sentence.includes('“') && r.sentence.includes('”'))) bad.push(t + ': dialogue has quotation marks');
  if (/<|&[a-z]+;/.test(JSON.stringify(r))) bad.push(t + ': markup or an entity in the text');
}
eq(bad, [], 'every row has the spec\'s shape, and every label is an exact piece of its sentence');

// pieces(): the reader the Label step uses
eq(B.pieces('A b c d.', [{ part: 'b', as: 'x' }, { part: 'd', as: 'y' }]),
  [{ text: 'A ', as: '' }, { text: 'b', as: 'x' }, { text: ' c ', as: '' }, { text: 'd', as: 'y' }, { text: '.', as: '' }], 'pieces cuts the sentence round its labels');
eq(B.pieces('A b c.', [{ part: 'z', as: 'x' }]), null, 'mutant: a missing part is refused');
eq(B.pieces('A b c.', [{ part: 'c', as: 'x' }, { part: 'b', as: 'y' }]), null, 'mutant: parts out of order are refused');
eq(B.pieces('A b c.', [{ part: 'A b', as: 'x' }, { part: 'b c', as: 'y' }]), null, 'mutant: overlapping parts are refused');
eq(B.pieces('A b c.', [{ part: '', as: 'x' }]), null, 'mutant: an empty part is refused');
eq(B.pieces('A b b.', [{ part: 'b', as: 'x' }, { part: 'b', as: 'y' }]).filter(x => x.as).length, 2, 'a repeated word is found again after the first');
eq(B.words('I didn’t break it.'), 4, 'words counts a contraction as one word');

console.log(`\nms-bank: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
