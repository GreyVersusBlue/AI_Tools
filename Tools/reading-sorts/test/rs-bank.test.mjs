// rs-bank.test.mjs — 136 Reading Sorts: the bank (rs-bank.js) and the round logic (rs-sort.js), pure Node.
//
//   node Tools/reading-sorts/test/rs-bank.test.mjs   (npm run test:reading-sorts-bank)
//
// Pins the E23 content brief as far as a script can read it: 30 / 32 / 42 cards, 10 / 8 / 14 per
// column, grades 6:7:8 in 3:3:2 inside every column (4/4/2, 3/3/2, 5/5/4), ids 'r' + index, every
// answer a column of its sort, a why on every card, no text twice; a topic is one to three words
// with no full stop, a plot card and a theme are one sentence, a theme names no one (no capital
// after its first word), a point of view excerpt is 1 to 3 sentences, a purpose passage 2 or 3; a
// first person card says I/my/we and no "you", a second person card says you and no I; the spec's
// three example rows are in. RsSort: mix() goes round the columns; deal() gives n distinct cards of
// the sort's columns with every column present, fewer when short, and never a card outside the
// list it is given (so a hidden card, left out by the page, is never dealt); check() counts right,
// wrong and unplaced; clean() and merge() take only a real sort and column, trim, mint ids and skip
// a repeat. The words themselves were sorted blind by a second model (HISTORY.md), not here.
// WE07 (AI-389): seven sorts; conflict 30 (6 per column), appeal 30 (10), characterization 24 (12),
// claim-type 30 (10); grades per column 6/7/8/9/11 as the bank's header says, every grade one
// GradeBands knows; 1 to 3 sentences a card; an opinion gives no reason and a judgment gives one;
// the first 104 rows are byte-for-byte what they were (a SHA-256 of their JSON), so no id moved.
import { load } from './_load.mjs';
import crypto from 'node:crypto';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = load();
const B = ctx.RsBank, S = ctx.RsSort;
const ROWS = B.rows();
const sentences = t => (t.match(/[.!?]["”’]?(\s|$)/g) || []).length;

console.log('the bank');
eq(B.ORDER, ['theme', 'pov', 'purpose', 'conflict', 'appeal', 'characterization', 'claim-type'], 'seven sorts in order, the first three first');
eq(B.ORDER.map(k => B.sort(k).columns.map(c => c.key)),
  [['topic', 'plot', 'theme'], ['first', 'second', 'third-limited', 'third-omniscient'], ['persuade', 'inform', 'entertain'],
    ['self', 'character', 'society', 'nature', 'technology'], ['ethos', 'pathos', 'logos'], ['direct', 'indirect'], ['fact', 'opinion', 'judgment']], 'the spec\'s columns');
eq(B.ORDER.map(k => B.rows(k).length), [30, 32, 42, 30, 30, 24, 30], 'counts 30, 32, 42, 30, 30, 24, 30');
eq(ROWS.slice(0, 104).map(r => r.sort), Array(30).fill('theme').concat(Array(32).fill('pov'), Array(42).fill('purpose')), 'the first three sorts are still r0 to r103');
eq(crypto.createHash('sha256').update(JSON.stringify(ROWS.slice(0, 104))).digest('hex'), '3174e63eca4e67db1ad17c215d5d1c6086ece8ea5ae5def062499d4ff04a8bde', 'r0 to r103 are unchanged, word for word');
eq(ROWS.map(r => r.id), ROWS.map((_, i) => 'r' + i), 'ids are r + index');
const per = { theme: 10, pov: 8, purpose: 14, conflict: 6, appeal: 10, characterization: 12, 'claim-type': 10 };
const spread = { theme: [4, 4, 2, 0, 0], pov: [3, 3, 2, 0, 0], purpose: [5, 5, 4, 0, 0],
  conflict: [2, 1, 1, 1, 1], appeal: [2, 2, 2, 2, 2], characterization: [3, 3, 2, 2, 2], 'claim-type': [2, 2, 2, 2, 2] };
for (const k of B.ORDER) for (const c of B.sort(k).columns) {
  const list = ROWS.filter(r => r.sort === k && r.answer === c.key);
  eq(list.length, per[k], `${k}/${c.key}: ${per[k]} cards`);
  eq([6, 7, 8, 9, 11].map(g => list.filter(r => r.grade === g).length), spread[k], `${k}/${c.key}: grades 6, 7, 8, 9-10, 11-12 spread ${spread[k].join('/')}`);
  ok(c.name && c.hint, `${k}/${c.key}: a name and a hint for the mat`);
}
ok(ROWS.every(r => B.column(r.sort, r.answer)), 'every answer is a column of its sort');
ok(ROWS.every(r => [6, 7, 8, 9, 11].includes(r.grade)), 'every grade is 6, 7, 8, 9 (grades 9-10) or 11 (grades 11-12), as grade-bands.js reads them');
ok(ROWS.every(r => typeof r.why === 'string' && r.why.length > 10 && /\.$/.test(r.why)), 'every card has a why, a full sentence');
eq(new Set(ROWS.map(r => r.text.toLowerCase())).size, ROWS.length, 'no text twice');
ok(ROWS.every(r => r.text === r.text.trim() && !/\s{2}/.test(r.text) && !/[<>]/.test(r.text)), 'no stray spaces or markup');
for (const r of ROWS) {
  const n = sentences(r.text);
  if (r.sort === 'theme' && r.answer === 'topic') ok(r.text.split(/\s+/).length <= 3 && !/[.!?]/.test(r.text), `${r.id}: a topic is one to three words, not a sentence: ${r.text}`);
  if (r.sort === 'theme' && r.answer !== 'topic') ok(n === 1, `${r.id}: one sentence: ${r.text}`);
  if (r.sort === 'theme' && r.answer === 'theme') ok(!/\s[A-Z]/.test(r.text), `${r.id}: a theme names no one: ${r.text}`);
  if (r.sort === 'pov') ok(n >= 1 && n <= 3, `${r.id}: 1 to 3 sentences (${n})`);
  if (r.sort === 'purpose') ok(n >= 2 && n <= 3, `${r.id}: 2 or 3 sentences (${n})`);
  if (['conflict', 'appeal', 'characterization', 'claim-type'].includes(r.sort)) ok(n >= 1 && n <= 3 && r.text.length <= 200, `${r.id}: 1 to 3 sentences, 200 characters at most (${n}, ${r.text.length})`);
  if (r.answer === 'opinion') ok(!/\b(because|since|so)\b|:/.test(r.text), `${r.id}: an opinion gives no reason: ${r.text}`);
  if (r.answer === 'judgment') ok(/\b(because|since)\b|:/.test(r.text), `${r.id}: a reasoned judgment gives its reason: ${r.text}`);
  if (r.answer === 'first') ok(/\b(I|my|we|us)\b/i.test(r.text) && !/\byou(r)?\b/i.test(r.text), `${r.id}: first person says I/we and not you`);
  if (r.answer === 'second') ok(/\byou\b/i.test(r.text) && !/\b(I|my|we)\b/.test(r.text), `${r.id}: second person says you and not I`);
  if (r.answer === 'third-limited' || r.answer === 'third-omniscient') ok(!/\b(I|my|we|you)\b/i.test(r.text.replace(/“[^”]*”/g, '')), `${r.id}: third person has no I, we or you`);
}
eq([B.rows()[0].text, B.rows()[30].answer, B.rows()[62].answer],
  ['Loyal friends help you even when it costs them something.', 'third-omniscient', 'persuade'], 'the spec\'s three examples are r0, r30 and r62');
ok(Object.isFrozen(B.ROWS[0]) && B.rows()[0] !== B.ROWS[0], 'rows() hands out copies; ROWS is frozen');

console.log('RsSort');
const seeded = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const keys = k => B.sort(k).columns.map(c => c.key);
const mixed = S.mix(B.rows('pov'), keys('pov'));
eq(mixed.slice(0, 8).map(r => r.answer), keys('pov').concat(keys('pov')), 'mix goes round the columns');
eq(mixed.length, 32, 'mix keeps every card');
for (const k of B.ORDER) for (let t = 0; t < 200; t++) {
  const n = 6 + (t % 3);
  const list = B.rows(k);
  const d = S.deal(list, keys(k), n, seeded(t + 1));
  if (!ok(d.length === n, `${k}: deal gives ${n}`)) break;
  if (!ok(new Set(d.map(c => c.id)).size === n, `${k}: no card twice`)) break;
  if (!ok(keys(k).every(c => d.some(x => x.answer === c)), `${k}: every column has a card`)) break;
}
const few = B.rows('theme').slice(0, 2);
eq(S.deal(few, keys('theme'), 8, seeded(3)).length, 2, 'a short list gives fewer cards');
const kept = B.rows('purpose').filter(r => r.id !== 'r62');
ok(Array.from({ length: 100 }, (_, i) => S.deal(kept, keys('purpose'), 8, seeded(i + 9))).every(d => d.every(c => c.id !== 'r62')), 'a card not in the list (hidden) is never dealt');
const cards = [{ id: 'a', answer: 'topic' }, { id: 'b', answer: 'plot' }, { id: 'c', answer: 'theme' }];
eq(JSON.parse(JSON.stringify(S.check(cards, { a: 'topic', b: 'theme' }))), { marks: { a: 'right', b: 'wrong', c: 'unplaced' }, right: 1, wrong: 1, unplaced: 1, total: 3 }, 'check counts right, wrong and unplaced');
let n = 0; const mint = () => 'm' + (++n);
eq(S.clean({ sort: 'pov', answer: 'first', text: '  I ran.  ' }, mint), { id: 'm1', sort: 'pov', text: 'I ran.', answer: 'first' }, 'clean trims and mints an id');
eq(S.clean({ sort: 'pov', answer: 'topic', text: 'x' }, mint), null, 'clean refuses a column of another sort');
eq(S.clean({ sort: 'nope', answer: 'first', text: 'x' }, mint), null, 'clean refuses an unknown sort');
eq(S.clean({ sort: 'theme', answer: 'topic', text: '   ' }, mint), null, 'clean refuses empty text');
eq(S.clean({ sort: 'theme', answer: 'topic', text: 'x'.repeat(500) }, mint).text.length, 400, 'clean cuts at 400');
const have = [{ id: 'k', sort: 'theme', answer: 'topic', text: 'Hope' }];
const m = S.merge(have, [{ id: 'evil', sort: 'theme', answer: 'topic', text: 'hope' }, { sort: 'theme', answer: 'theme', text: 'Hope wins.' }, { sort: 'x' }, 'junk'], mint);
eq([m.added, m.skipped, m.list.length, have.length], [1, 1, 2, 1], 'merge adds one, skips the repeat, drops junk, leaves `have` alone');
ok(m.list[1].id !== 'evil' && /^m\d+$/.test(m.list[1].id), 'merge takes no id from the link');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
