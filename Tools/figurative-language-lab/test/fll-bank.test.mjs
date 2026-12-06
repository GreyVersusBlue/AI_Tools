// fll-bank.test.mjs — fll-bank.js of 133 Figurative Language Lab (E15), pure Node.
//
//   node Tools/figurative-language-lab/test/fll-bank.test.mjs   (npm run test:figurative-bank)
//
// Pins: the ten devices in teaching order, each { key, name, definition, spot } with words; ROWS is
// 120 rows of [sentence, device, grade, why], twelve per device and four per grade (6, 7, 8);
// rows() gives { id: 'b' + index, sentence, device, grade, why }, ids unique; every sentence is
// 8 to 25 words, starts with a capital (or an exclamation word) and ends with . ! or ?; every why
// is one sentence; no sentence repeats; the two banned fixed phrases are absent; no HTML entity text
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

const KEYS = ['simile', 'metaphor', 'personification', 'hyperbole', 'idiom', 'alliteration', 'onomatopoeia', 'oxymoron', 'understatement', 'imagery'];
eq(B.DEVICES.map(d => d.key), KEYS, 'ten devices in teaching order');
for (const d of B.DEVICES) {
  eq(Object.keys(d).sort(), ['definition', 'key', 'name', 'spot'], `${d.key}: the device's shape`);
  for (const f of ['name', 'definition', 'spot']) ok(typeof d[f] === 'string' && d[f].length > 3, `${d.key} has a ${f}`);
  ok(/[.]$/.test(d.definition) && /[.]$/.test(d.spot), `${d.key}: definition and spot end with a period`);
}
ok(/like or as/.test(B.device('simile').definition), 'simile: like or as');
ok(/without using like or as/.test(B.device('metaphor').definition), 'metaphor: without like or as');
ok(/opposite of hyperbole/.test(B.device('understatement').spot), 'understatement is told apart from hyperbole');
eq(B.device('nope'), null, 'device() of an unknown key is null');
eq(B.device('toString'), null, 'device() ignores inherited names');

eq(B.ROWS.length, 120, 'ROWS has 120 rows');
const rows = B.rows();
eq(rows.length, 120, 'rows() gives 120 records');
rows.forEach((r, i) => {
  eq(r.id, 'b' + i, `row ${i} has id b${i}`);
  eq([r.sentence, r.device, r.grade, r.why], B.ROWS[i], `${r.id}: the record is the raw row`);
});
eq(new Set(rows.map(r => r.id)).size, 120, 'ids are unique');
eq(new Set(rows.map(r => r.sentence.toLowerCase())).size, 120, 'no sentence repeats');
for (const k of KEYS) {
  const rs = rows.filter(r => r.device === k);
  eq(rs.length, 12, `${k}: twelve sentences`);
  eq([6, 7, 8].map(g => rs.filter(r => r.grade === g).length), [4, 4, 4], `${k}: four per grade`);
}
const FAMILY = /\b(mom|mother|dad|father|brother|sister|grandma|grandpa|grandmother|grandfather|aunt|uncle|cousin|parents?)\b/i;
for (const r of B.ROWS) ok(Array.isArray(r) && r.length === 4, 'each raw row is [sentence, device, grade, why]');
for (const r of rows) {
  const id = r.id;
  ok(KEYS.includes(r.device), `${id}: a known device`);
  ok([6, 7, 8].includes(r.grade), `${id}: grade 6, 7 or 8`);
  const n = r.sentence.trim().split(/\s+/).length;
  ok(n >= 8 && n <= 25, `${id}: 8 to 25 words (${n})`);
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
