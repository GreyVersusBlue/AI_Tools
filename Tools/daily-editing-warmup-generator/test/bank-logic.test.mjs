// bank-logic.test.mjs — 055's built-in sentence bank, deg-bank.js, read as data (improvement list E01).
//
//   node Tools/daily-editing-warmup-generator/test/bank-logic.test.mjs   (npm run test:editing-bank-logic)
//
// Pure Node: loads deg-bank.js in a vm, no browser, no port. Pins: every row is
// [broken, fixed, category, grade, why]; ids ('b' + index) are unique; the category is a key of
// LABELS; grade is 6, 7 or 8, or 9 (grades 9–10) or 11 (grades 11–12), the bands of _shared/grade-bands.js; no HTML entity anywhere (the page sets text, so an entity would show
// as its letters, the #208 bug); straight quotes and apostrophes are not used where the curly
// character belongs; broken !== fixed; the fixed sentence ends with . ? ! or a closing quote; the
// why is one sentence of at most 25 words; LABELS holds the old types, E01's seven new ones and WE08's four
// (modifiers, parallel, who-whom, dashes), and DegImport.categoryOf maps a pasted type to them;
// and b0 to b23 are exactly the frozen copy below (append only: a hidden id is 'b' + index).
//
// The content counts (150+ rows, 13+ per typed category split about 4/4/5, mixed 12, no grade
// under 45) are E01 part B's (AI-252, 159 rows) and are enforced, with the brief's word counts per
// grade for every row from b24 on.
// WE08 (AI-434): b159 to b230 are 72 rows; each of the four new types has twelve (four at grade 8, four at 9, four at
// 11) and punctuation, pronoun-case, semicolons and commas have six band rows each (three at 9, three at 11); b0 to b158 are
// unchanged; the default Grades 6–8 list is those 159 rows plus the 16 new grade 8 rows (175).
// Exits 1 on any failure.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../deg-bank.js', import.meta.url));
const ctx = { globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(FILE, 'utf8'), ctx, { filename: FILE });
const IMPORT = fileURLToPath(new URL('../deg-import.js', import.meta.url));
vm.runInContext(readFileSync(IMPORT, 'utf8'), ctx, { filename: IMPORT });
const { LABELS, ROWS } = ctx.DegBank;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ENTITY = /&(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});/;
const words = s => s.trim().split(/\s+/).length;

// ---- labels ------------------------------------------------------------------------------
const NEW_KEYS = { commas: 'Comma Rules', dialogue: 'Dialogue & Quotations', 'pronoun-case': 'Pronoun Case & Agreement',
  'verb-tense': 'Verb Tense & Form', fragments: 'Sentence Fragments', semicolons: 'Semicolons & Colons', mixed: 'Mixed (two types)' };
const OLD_KEYS = ['capitalization', 'punctuation', 'homophones', 'subject-verb', 'run-ons', 'pronouns', 'other'];
ok(OLD_KEYS.every(k => typeof LABELS[k] === 'string'), 'LABELS keeps every old key (they are stored on teachers’ sentences)');
for (const [k, v] of Object.entries(NEW_KEYS)) eq(LABELS[k], v, `LABELS has ${k}`);
const WE08_KEYS = { modifiers: 'Misplaced & Dangling Modifiers', parallel: 'Parallel Structure', 'who-whom': 'Who / Whom', dashes: 'Dashes & Colons' };
for (const [k, v] of Object.entries(WE08_KEYS)) eq(LABELS[k], v, `LABELS has ${k}`);
eq(Object.keys(LABELS).length, 18, 'and nothing else: eighteen types');
eq(Object.keys(LABELS).at(-1), 'other', 'Other stays last in the menus');
// a pasted third cell still finds its key with these labels (DegImport.categoryOf, first match wins)
const cat = w => ctx.DegImport.categoryOf(w, Object.keys(LABELS), LABELS) || '(none)';
eq(['comma', 'Comma Rules', 'dialogue', 'Pronoun Case', 'pron', 'Pronoun', 'semi', 'verb', 'frag', 'mixed', 'run-ons', 'tense', 'parallel', 'who / whom', 'dashes', 'Misplaced & Dangling Modifiers', 'modif', 'dash'].map(cat),
  ['commas', 'commas', 'dialogue', 'pronoun-case', 'pronouns', 'pronouns', 'semicolons', 'verb-tense', 'fragments', 'mixed', 'run-ons', '(none)', 'parallel', 'who-whom', 'dashes', 'modifiers', 'modifiers', 'dashes'],
  'a pasted type maps to the right key; "pron" still means the old Pronouns');

// ---- rows ----------------------------------------------------------------------------------
ok(Array.isArray(ROWS) && ROWS.length >= 24, `the bank has rows (${ROWS.length})`);
const ids = ROWS.map((_, i) => 'b' + i);
eq(new Set(ids).size, ROWS.length, 'ids are unique');
const bad = [];
ROWS.forEach((r, i) => {
  const id = 'b' + i;
  if (!Array.isArray(r) || r.length !== 5) { bad.push(`${id}: not five parts`); return; }
  const [broken, fixed, cat, grade, why] = r;
  if (![broken, fixed, why].every(s => typeof s === 'string' && s.trim() === s && s.length)) bad.push(`${id}: a text part is empty or padded`);
  if (!Object.prototype.hasOwnProperty.call(LABELS, cat)) bad.push(`${id}: unknown category ${cat}`);
  if (![6, 7, 8, 9, 11].includes(grade)) bad.push(`${id}: grade ${grade}`);
  if (r.some(s => typeof s === 'string' && ENTITY.test(s))) bad.push(`${id}: an HTML entity`);
  if (r.some(s => typeof s === 'string' && /['"]/.test(s))) bad.push(`${id}: a straight quote or apostrophe (use ’ “ ”)`);
  if (broken === fixed) bad.push(`${id}: broken equals fixed`);
  if (!/[.?!]$|[.?!,]?”$/.test(fixed)) bad.push(`${id}: fixed does not end with . ? ! or a closing quote`);
  if (!/^[A-Z“]/.test(fixed)) bad.push(`${id}: fixed does not begin with a capital`);
  if (words(why) > 25) bad.push(`${id}: why is ${words(why)} words`);
  if (!/[.!?]$/.test(why) || /[.!?]\s+[A-Z]/.test(why.slice(0, -1))) bad.push(`${id}: why is not one sentence`);
  if (/because it is wrong|is incorrect\.$/i.test(why)) bad.push(`${id}: why does not state a rule`);
});
eq(bad, [], 'every row is well formed');

// ---- b24 on (E01 part B): the content brief's shape rules, as far as a script can see them ------
// (d) grade 6 under 12 words, grade 7 12 to 18, grade 8 15 to 22, counted on the fixed sentence;
// (a) the broken sentence already has its end mark, and its first capital unless capitalization is
// what is wrong; no sentence appears twice. What a script cannot see (exactly one error, the why
// naming it, the topic rules) was read by a second model; HISTORY.md (AI-252) has its list.
const RANGE = { 6: [1, 11], 7: [12, 18], 8: [15, 22], 9: [14, 26], 11: [14, 28] };   // 9 and 11 are WE08's bands
const shape = [];
ROWS.slice(24).forEach((r, j) => {
  const id = 'b' + (j + 24), [broken, fixed, cat, grade] = r, n = words(fixed.replace(/[“”‘’]/g, ''));
  const [lo, hi] = RANGE[grade] || [0, 0];
  if (n < lo || n > hi) shape.push(`${id}: grade ${grade} sentence is ${n} words`);
  if (!/[.?!]$|”$/.test(broken)) shape.push(`${id}: broken has no end mark`);
  if (!/^[A-Z“]/.test(broken) && cat !== 'capitalization' && cat !== 'mixed') shape.push(`${id}: broken does not begin with a capital`);
  if (cat === 'pronouns' || cat === 'other') shape.push(`${id}: a new row uses an old type (${cat})`);
});
eq(shape, [], 'rows from b24 on keep the brief’s word counts, end marks and types');
const dup = ROWS.map(r => r[0]).filter((t, i, all) => all.indexOf(t) !== i);
eq(dup, [], 'no broken sentence appears twice');

// ---- b0 to b23: frozen (their text is F1's; their order is the hidden list's ids) ------------
const FROZEN = [
  ['their going to the movies tonight', 'They’re going to the movies tonight.', 'homophones'],
  ['the dog chased its tail for an hour', 'The dog chased its tail for an hour.', 'capitalization'],
  ['your the best friend ive ever had', 'You’re the best friend I’ve ever had.', 'homophones'],
  ['i cant believe theyre already here', 'I can’t believe they’re already here.', 'punctuation'],
  ['me and him went to the game yesterday', 'He and I went to the game yesterday.', 'pronouns'],
  ['the students was working quietly on there project', 'The students were working quietly on their project.', 'subject-verb'],
  ['she dont know where the book is', 'She doesn’t know where the book is.', 'subject-verb'],
  ['we seen that movie last weekend', 'We saw that movie last weekend.', 'other'],
  ['the teacher gave us are homework early', 'The teacher gave us our homework early.', 'homophones'],
  ['everyone brought there own lunch today', 'Everyone brought their own lunch today.', 'homophones'],
  ['its going to rain later so bring a umbrella', 'It’s going to rain later, so bring an umbrella.', 'punctuation'],
  ['can you pass me them books over their', 'Can you pass me those books over there?', 'homophones'],
  ['my favorite subjects is math and science', 'My favorite subjects are math and science.', 'subject-verb'],
  ['he should of finished his homework last night', 'He should have finished his homework last night.', 'other'],
  ['the girls soccer team won they’re first game', 'The girls’ soccer team won their first game.', 'punctuation'],
  ['there is alot of homework this week', 'There is a lot of homework this week.', 'other'],
  ['who’s backpack is this laying on the floor', 'Whose backpack is this lying on the floor?', 'homophones'],
  ['i walked to the store then i walked home', 'I walked to the store, and then I walked home.', 'run-ons'],
  ['the weather were nice so we played outside', 'The weather was nice, so we played outside.', 'subject-verb'],
  ['neither of the boys have finished their test', 'Neither of the boys has finished his test.', 'subject-verb'],
  ['the game was close we won by one point', 'The game was close, and we won by one point.', 'run-ons'],
  ['im going to bring my lunch box and my jacket', 'I’m going to bring my lunch box and my jacket.', 'punctuation'],
  ['the books on the top shelf is mine', 'The books on the top shelf are mine.', 'subject-verb'],
  ['every one of the students need a pencil', 'Every one of the students needs a pencil.', 'subject-verb'],
];
eq(ROWS.slice(0, 24).map(r => r.slice(0, 3)), FROZEN, 'b0 to b23 keep their sentences, categories and places');
eq(ROWS.slice(0, 24).map(r => r[3]), [6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 8, 6, 8, 7, 7, 8, 7, 6, 7, 8], 'b0 to b23 carry the grades E01 part A gave them');

// ---- counts (E01 part B's targets) -----------------------------------------------------------
const TYPED = ['capitalization', 'punctuation', 'homophones', 'subject-verb', 'run-ons', 'commas', 'dialogue', 'pronoun-case', 'verb-tense', 'fragments', 'semicolons'];
const byCat = {}, byGrade = { 6: 0, 7: 0, 8: 0, 9: 0, 11: 0 };
ROWS.forEach(r => { byCat[r[2]] = byCat[r[2]] || { 6: 0, 7: 0, 8: 0, 9: 0, 11: 0, n: 0 }; byCat[r[2]][r[3]]++; byCat[r[2]].n++; byGrade[r[3]]++; });
console.log('  counts by grade: ' + JSON.stringify(byGrade));
console.log('  counts by type:  ' + Object.entries(byCat).map(([k, v]) => `${k} ${v.n} (${v[6]}/${v[7]}/${v[8]})`).join(', '));
ok([6, 7, 8].every(g => byGrade[g] > 0), 'every grade has sentences, so the Grade menu never empties the built-ins');
{
  ok(ROWS.length >= 150, `150 or more rows (${ROWS.length})`);
  ok(TYPED.every(k => byCat[k] && byCat[k].n >= 13), 'each typed category has 13 or more rows');
  ok(TYPED.every(k => byCat[k] && [6, 7, 8].every(g => byCat[k][g] >= 3)), 'split across grades 6, 7 and 8');
  // WE08: the band rows
  eq(ROWS.length, 231, 'the bank is 159 + 72 rows');
  for (const k of Object.keys(WE08_KEYS)) {
    const got = byCat[k] || { n: 0, 6: 0, 7: 0, 8: 0, 9: 0, 11: 0 };
    eq([got.n, got[6], got[7], got[8], got[9], got[11]], [12, 0, 0, 4, 4, 4], `${k}: twelve rows, four each at grade 8, 9 and 11`);
  }
  for (const k of ['punctuation', 'pronoun-case', 'semicolons', 'commas']) eq([byCat[k][9], byCat[k][11]], [3, 3], `${k}: three rows at 9 and three at 11`);
  eq([byGrade[9], byGrade[11]], [28, 28], 'the bands hold 28 rows each (16 in the new types, 12 in the four old ones)');
  ok(ROWS.slice(159).every(r => [8, 9, 11].includes(r[3])), 'b159 on are grade 8, 9 or 11 only');
  ok(ROWS.slice(0, 159).every(r => [6, 7, 8].includes(r[3])), 'b0 to b158 are grades 6 to 8 only, so the default list is unchanged');
  eq(ROWS.slice(159).filter(r => r[3] === 8).length, 16, 'sixteen new grade 8 rows');
  ok(byCat.mixed && byCat.mixed.n >= 12, 'mixed has 12 or more');
  ok([6, 7, 8].every(g => byGrade[g] >= 45), 'no grade under 45');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
