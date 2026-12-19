// paragraphs-logic.test.mjs — 055's "Edit the paragraph" content, deg-paragraphs.js, read as data
// (improvement list E02 part 2).
//
//   node Tools/daily-editing-warmup-generator/test/paragraphs-logic.test.mjs   (npm run test:editing-paragraphs-logic)
//
// Pure Node: loads deg-bank.js and deg-paragraphs.js in a vm, no browser, no port. Pins: 24 records,
// eight for each of grades 6, 7 and 8, ids p0 to p23 in order; every record is sound by the file's own
// problems() (4 to 6 sentences, 4 to 7 errors, broken and fixed the same length, each error's
// sentence and type real, each why one sentence of at most 25 words, a sentence with an error differs
// and one without does not); the number of separate edits between a broken sentence and its fixed one
// (a word-level diff, counted in runs) is at least 1 and at most the errors named for it, so a planted
// error with no visible change, or a change with no error to name it, fails; no error type is one of
// the catch-all keys; no HTML entity; curly quotes and apostrophes only; every fixed sentence starts with
// a capital (or a number, or an opening quote and a capital) and ends with . ? ! or a closing quote; a
// paragraph is not a copy of another; the 24 together use at least nine error types and each of the
// grades at least six; and problems() is not vacuous: a mutant of each kind is caught.
// Exits 1 on any failure.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ctx = { globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['../deg-bank.js', '../deg-paragraphs.js']) {
  const FILE = fileURLToPath(new URL(f, import.meta.url));
  vm.runInContext(readFileSync(FILE, 'utf8'), ctx, { filename: FILE });
}
const { LABELS } = ctx.DegBank;
const DP = ctx.DegParagraphs;
const LIST = JSON.parse(JSON.stringify(DP.LIST));

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ENTITY = /&(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});/;

/** Separate edits between two sentences: the runs of tokens that differ, by longest common subsequence. */
function editRuns(a, b) {
  const x = a.split(/\s+/), y = b.split(/\s+/);
  const L = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
    L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, runs = 0, inRun = false;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { inRun = false; i++; j++; continue; }
    if (!inRun) { runs++; inRun = true; }
    if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) j++; else i++;
  }
  return runs;
}

// ---- shape ----------------------------------------------------------------------------------
eq(LIST.length, 24, '24 paragraphs');
eq(LIST.map(p => p.id), Array.from({ length: 24 }, (_, i) => 'p' + i), 'ids p0 to p23 in order');
for (const g of [6, 7, 8]) eq(LIST.filter(p => p.grade === g).length, 8, `eight paragraphs for grade ${g}`);
eq(LIST.map(p => p.grade), [...Array(8).fill(6), ...Array(8).fill(7), ...Array(8).fill(8)], 'grades 6, 7, 8 in blocks of eight');
eq(DP.forGrade('7').length, 8, 'forGrade("7") is eight');
eq(DP.forGrade('').length, 24, 'forGrade("") is all 24');
eq(DP.forGrade('all').length, 24, 'forGrade("all") is all 24 (the Grade menu’s All grades 6–12)');
eq(DP.forGrade('9').length + DP.forGrade('11').length, 0, 'the 9–10 and 11–12 bands have no paragraphs yet');
eq(DP.get('p5').title, 'A rainy day', 'get() finds a paragraph by id');
eq(DP.get('nope'), null, 'get() of nothing is null');

const used = new Set(), perGrade = { 6: new Set(), 7: new Set(), 8: new Set() };
for (const p of LIST) {
  const where = `${p.id} (${p.title})`;
  eq(DP.problems(p, LABELS), [], `${where}: sound by problems()`);
  ok(p.title && p.title.length <= 40, `${where}: has a short title`);
  eq(Object.keys(p).sort(), ['broken', 'errors', 'fixed', 'grade', 'id', 'title'], `${where}: the record's fields`);
  const per = {};
  p.errors.forEach(e => { per[e.sentence] = (per[e.sentence] || 0) + 1; used.add(e.type); perGrade[p.grade].add(e.type); });
  p.broken.forEach((b, i) => {
    const n = per[i + 1] || 0, runs = n ? editRuns(b, p.fixed[i]) : 0;
    // an appositive or a describing clause is ONE error that takes a comma on each side, so a comma error may be two edits
    const room = n + p.errors.filter(e => e.sentence === i + 1 && e.type === 'commas').length;
    if (n) ok(runs >= 1 && runs <= room, `${where} sentence ${i + 1}: ${runs} separate edits for ${n} named errors`);
  });
  [...p.broken, ...p.fixed, ...p.errors.map(e => e.why), p.title].forEach(t => {
    ok(!ENTITY.test(t), `${where}: no HTML entity in "${t.slice(0, 30)}"`);
    ok(!/['"]/.test(t), `${where}: curly quotes and apostrophes only in "${t.slice(0, 30)}"`);
    ok(!/ {2}|^\s|\s$/.test(t), `${where}: no stray space in "${t.slice(0, 30)}"`);
  });
  p.fixed.forEach((s, i) => {
    ok(/^(?:“)?[A-Z0-9]/.test(s), `${where} fixed ${i + 1}: starts with a capital`);
    ok(/[.?!”]$/.test(s), `${where} fixed ${i + 1}: ends with . ? ! or a closing quote`);
  });
  ok(p.errors.every(e => !['mixed', 'other', 'pronouns'].includes(e.type)), `${where}: no catch-all type`);
  // a quotation mark opened is closed, in both versions
  [p.broken, p.fixed].forEach(a => a.forEach((s, i) => eq((s.match(/“/g) || []).length, (s.match(/”/g) || []).length, `${where} sentence ${i + 1}: quotation marks pair`)));
}
ok(used.size >= 9, `the 24 paragraphs use at least nine error types (${used.size}: ${[...used].sort().join(', ')})`);
for (const g of [6, 7, 8]) ok(perGrade[g].size >= 6, `grade ${g} uses at least six error types (${perGrade[g].size})`);
eq(new Set(LIST.map(p => p.fixed.join(' '))).size, 24, 'no two paragraphs are the same');
eq(new Set(LIST.map(p => p.title)).size, 24, 'no two titles are the same');
eq(DP.typesOf(LIST[8]), ['capitalization', 'commas', 'pronoun-case', 'punctuation', 'subject-verb'], 'typesOf() lists a paragraph\'s types in order of first appearance');
const total = LIST.reduce((n, p) => n + p.errors.length, 0);
ok(total >= 4 * 24 && total <= 7 * 24, `error total ${total} is within 4 to 7 each`);

// ---- problems() is not vacuous ---------------------------------------------------------------
const base = () => JSON.parse(JSON.stringify(LIST[8]));
const mut = (m, name) => { const p = base(); m(p); ok(DP.problems(p, LABELS).length > 0, `problems() catches: ${name}`); };
mut(p => { p.fixed.pop(); }, 'broken and fixed of different length');
mut(p => { p.errors = p.errors.slice(0, 3); }, 'three errors');
mut(p => { p.errors.push(...p.errors, ...p.errors); }, 'too many errors');
mut(p => { p.errors[0].type = 'nonsense'; }, 'an unknown type');
mut(p => { p.errors[0].sentence = 9; }, 'a sentence number that does not exist');
mut(p => { p.errors[0].why = ''; }, 'an empty why');
mut(p => { p.errors[0].why = 'word '.repeat(26).trim(); }, 'a why over 25 words');
mut(p => { p.fixed[0] = p.broken[0]; }, 'an error in a sentence left unchanged');
{ const p = JSON.parse(JSON.stringify(LIST[1])); p.broken[1] = p.broken[1] + ' x'; ok(DP.problems(p, LABELS).length > 0, 'problems() catches: a change no error names'); }
mut(p => { p.grade = 5; }, 'a grade outside 6 to 8');
mut(p => { p.broken.push('Extra one.', 'Extra two.'); p.fixed.push('Extra one.', 'Extra two.'); }, 'seven sentences');
ok(editRuns('a b c', 'a b c') === 0 && editRuns('a b c', 'a x c') === 1 && editRuns('a b c d', 'x b c y') === 2, 'editRuns counts separate runs');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
