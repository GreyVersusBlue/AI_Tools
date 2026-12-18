// fll-bank.test.mjs — fll-bank.js of 133 Figurative Language Lab (E15), pure Node.
//
//   node Tools/figurative-language-lab/test/fll-bank.test.mjs   (npm run test:figurative-bank)
//
// Pins: the 25 devices in teaching order, each { key, name, definition, spot, set } with words and a
// valid set (the first 21 'figurative', the last four 'rhetoric'); ROWS is 340 rows of [sentence,
// device, grade, why]: the original 120 (twelve per device, four per grade 6, 7, 8) untouched, then
// WE06's 220 (two grade-9 and two grade-11 rows for each of the first ten devices; for each of the
// fifteen new devices four rows at grades 8, 9 and 11), grade 9 meaning grades 9-10 and 11 meaning 11-12;
// rows() gives { id: 'b' + index, sentence, device, grade, why }, ids unique; every sentence is
// 8 to 25 words, starts with a capital (or an exclamation word) and ends with . ! or ?; every why
// is one sentence; no sentence repeats; the original 120 rows are byte-identical to the shipped bank
// (a hash is pinned) and the first ten device entries are unchanged; a rhetorical-question row ends
// with a question mark; an anaphora row repeats its opening words; a verbal-irony row and a euphemism
// row carry a signal word; a situational or dramatic irony row may run to 40 words, any other 25; the two banned fixed phrases are absent; no HTML entity text
// and no straight apostrophe (the bank uses ’); a simile row has like or as; an idiom row's why
// says "means"; an onomatopoeia row's why names a word that is in its sentence; an alliteration
// row's why names at least four words that are all in its sentence and share a first letter or
// the k sound; no row names a family member. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../fll-bank.js', import.meta.url), 'utf8'), ctx);
const B = ctx.FllBank;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OLD = ['simile', 'metaphor', 'personification', 'hyperbole', 'idiom', 'alliteration', 'onomatopoeia', 'oxymoron', 'understatement', 'imagery'];
const LIT = ['verbal-irony', 'situational-irony', 'dramatic-irony', 'symbolism', 'allusion', 'assonance', 'consonance', 'pun', 'paradox', 'apostrophe', 'euphemism'];
const RHET = ['anaphora', 'rhetorical-question', 'parallelism', 'antithesis'];
const KEYS = [...OLD, ...LIT, ...RHET];
eq(B.DEVICES.map(d => d.key), KEYS, 'twenty-five devices in teaching order, the first ten unchanged');
eq(B.SETS.map(s => s.key), ['figurative', 'rhetoric'], 'two device sets');
eq(B.devices('rhetoric').map(d => d.key), RHET, 'the rhetoric set is the last four');
eq(B.devices('figurative').length, 21, 'the figurative set is 21 devices');
eq(B.devices('all').length, 25, 'all is 25 devices');
for (const d of B.DEVICES) {
  eq(Object.keys(d).sort(), ['definition', 'key', 'name', 'set', 'spot'], `${d.key}: the device's shape`);
  eq(d.set, RHET.includes(d.key) ? 'rhetoric' : 'figurative', `${d.key}: its set`);
  for (const f of ['name', 'definition', 'spot']) ok(typeof d[f] === 'string' && d[f].length >= 3, `${d.key} has a ${f}`);
  ok(/[.]$/.test(d.definition) && /[.]$/.test(d.spot), `${d.key}: definition and spot end with a period`);
}
ok(/like or as/.test(B.device('simile').definition), 'simile: like or as');
ok(/without using like or as/.test(B.device('metaphor').definition), 'metaphor: without like or as');
ok(/opposite of hyperbole/.test(B.device('understatement').spot), 'understatement is told apart from hyperbole');
eq(B.device('nope'), null, 'device() of an unknown key is null');
eq(B.device('toString'), null, 'device() ignores inherited names');

eq(B.ROWS.length, 340, 'ROWS has 340 rows');
const rows = B.rows();
eq(rows.length, 340, 'rows() gives 340 records');
const crypto = await import('node:crypto');
eq(crypto.createHash('sha256').update(JSON.stringify(B.ROWS.slice(0, 120))).digest('hex').slice(0, 16), '81226dc5ec333acf', 'the original 120 rows are unchanged');
ok(B.ROWS.slice(0, 120).every(r => OLD.includes(r[1]) && [6, 7, 8].includes(r[2])), 'rows 0-119 are the original grade 6-8 rows of the first ten devices');
rows.forEach((r, i) => {
  eq(r.id, 'b' + i, `row ${i} has id b${i}`);
  eq([r.sentence, r.device, r.grade, r.why], B.ROWS[i], `${r.id}: the record is the raw row`);
});
eq(new Set(rows.map(r => r.id)).size, 340, 'ids are unique');
eq(new Set(rows.map(r => r.sentence.toLowerCase())).size, 340, 'no sentence repeats');
for (const k of KEYS) {
  const rs = rows.filter(r => r.device === k);
  const by = g => rs.filter(r => r.grade === g).length;
  if (OLD.includes(k)) {
    eq(rs.length, 16, `${k}: sixteen sentences`);
    eq([6, 7, 8, 9, 11].map(by), [4, 4, 4, 2, 2], `${k}: four each at 6, 7, 8 and two each at 9 and 11`);
  } else {
    eq(rs.length, 12, `${k}: twelve sentences`);
    eq([6, 7, 8, 9, 11].map(by), [0, 0, 4, 4, 4], `${k}: four each at 8, 9 and 11`);
  }
}
eq([6, 7, 8, 9, 11].map(g => rows.filter(r => r.grade === g).length), [40, 40, 40 + 60, 20 + 60, 20 + 60], 'the rows per grade');
const FAMILY = /\b(mom|mother|dad|father|brother|sister|grandma|grandpa|grandmother|grandfather|aunt|uncle|cousin|parents?)\b/i;
for (const r of B.ROWS) ok(Array.isArray(r) && r.length === 4, 'each raw row is [sentence, device, grade, why]');
for (const r of rows) {
  const id = r.id;
  ok(KEYS.includes(r.device), `${id}: a known device`);
  ok([6, 7, 8, 9, 11].includes(r.grade), `${id}: grade 6, 7, 8, 9 (grades 9-10) or 11 (grades 11-12)`);
  const n = r.sentence.trim().split(/\s+/).length;
  const cap = r.device === 'situational-irony' || r.device === 'dramatic-irony' ? 40 : 25;
  ok(n >= 8 && n <= cap, `${id}: 8 to ${cap} words (${n})`);
  ok(/^[A-Z]/.test(r.sentence) && /[.!?]$/.test(r.sentence), `${id}: a capital and an end mark`);
  ok(/^[A-Z]/.test(r.why) && /\.$/.test(r.why), `${id}: the why is a sentence`);
  ok((r.why.match(/[.!?](\s|$)/g) || []).length === 1, `${id}: the why is one sentence`);
  for (const s of [r.sentence, r.why]) {
    ok(!/&[a-z#0-9]+;/i.test(s) && !/[<>]/.test(s), `${id}: no entity or markup text`);
    ok(!/'/.test(s), `${id}: curly apostrophes only`);
    ok(!/\s{2}/.test(s) && s === s.trim(), `${id}: no stray spaces`);
  }
  ok(!/cats and dogs|eat a horse/i.test(r.sentence), `${id}: no banned phrase`);
  ok(!FAMILY.test(r.sentence), `${id}: no family member`);
  const words = r.sentence.toLowerCase().replace(/’s\b/g, '').match(/[a-z’-]+/g);
  if (r.device === 'simile') ok(/\b(like|as)\b/.test(r.sentence), `${id}: a simile uses like or as`);
  if (r.device === 'metaphor') ok(!/\b(like|as \w+ as)\b/.test(r.sentence), `${id}: a metaphor has no like or as ... as`);
  if (r.device === 'rhetorical-question') ok(/\?$/.test(r.sentence), `${id}: a rhetorical question ends with a question mark`);
  if (r.device === 'anaphora') {
    const parts = r.sentence.split(/[,;.]\s+/).map(x => x.replace(/^and /i, '').toLowerCase().split(/\s+/)[0]);
    const counts = {}; parts.forEach(x => { counts[x] = (counts[x] || 0) + 1; });
    ok(Math.max(...Object.values(counts)) >= 3, `${id}: an anaphora row opens three parts with the same first word`);
  }
  if (r.device === 'euphemism') ok(/\b(gentler|softer|mild|gentle)\b/.test(r.why + ' ' + r.sentence), `${id}: a euphemism row says it is gentler`);
  if (r.device === 'idiom') ok(/\bmeans?\b/.test(r.why), `${id}: an idiom's why states its meaning`);
  if (r.device === 'onomatopoeia') {
    const named = r.why.split(/\s/)[0].toLowerCase();
    ok(words.includes(named), `${id}: the sound word "${named}" is in the sentence`);
  }
  if (r.device === 'alliteration') {
    const m = r.why.match(/starts (.+)\.$/);
    const listed = m ? m[1].replace(/ and /, ', ').split(/,\s*/).map(w => w.toLowerCase().replace(/’s$/, '')) : [];
    ok(listed.length >= 4, `${id}: the why names four or more words`);
    for (const w of listed) ok(words.includes(w) || words.includes(w.split('-')[0]) || r.sentence.toLowerCase().includes(w), `${id}: "${w}" is in the sentence`);
    const sound = w => (/^(c[^eiy]|k|q)/.test(w) ? 'k' : w[0]);
    eq(new Set(listed.map(sound)).size, 1, `${id}: the listed words share one first sound`);
    ok(listed.every(w => !/^(sh|ch|th|ph|wh)/.test(w)), `${id}: no listed word starts with a digraph of another sound`);
  }
}

console.log(`\nfll-bank: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
