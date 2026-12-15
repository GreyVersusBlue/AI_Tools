// cc-data.test.mjs — cc-data.js of 135 Context Clues & Word Parts Practice (E19), pure Node.
//
//   node Tools/context-clues-practice/test/cc-data.test.mjs   (npm run test:context-clues-data)
//
// Pins: the five clue types in teaching order, each { key, name, definition, spot }; CLUES is 60 rows
// of { id, grade, sentence, target, meaning, clueType, clue, why }, ids 'k' + index, twelve per type and
// per type three grade 6, three grade 7 and two grade 8, then two for each band of _shared/grade-bands.js
// (9 = grades 9–10, 11 = grades 11–12; WE09, AI-382, k40-k59 appended); the first 40 rows are byte for
// byte what shipped before; k0, k1, k2 are the spec's three examples word
// for word; every `clue` is a substring of its sentence and every target occurs in it as a whole word,
// never inside the clue; every meaning is one phrase (no semicolon, no full stop) and does not use its
// target; no sentence repeats and no target repeats; no straight apostrophe and no HTML entity text.
// PARTS: three kinds, no part twice in a kind, every COMBOS part is in PARTS. COMBOS: 60 rows, the 60
// words listed here (the list a second model checked against Merriam-Webster), each exactly
// join(prefix, root, suffix, rule), the rule's condition true where it is declared and no rule silently
// needed where 'none' is declared, no combination twice. join() for each rule, find() on word
// boundaries and case, clueRange() skipping a copy inside the target, combo() finding a row and
// nothing else, hubParts() keeping only prefix/suffix/root words with the hyphen taken off and no
// repeat, menu() putting hub parts after PARTS and dropping the ones PARTS has, mix() round-robin,
// checkRow() refusing each broken row with its reason. Mutants: each check is run against a broken
// copy and must fail. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const SRC = fs.readFileSync(new URL('../cc-data.js', import.meta.url), 'utf8');
function load(src) { const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.CcData; }
const C = load(SRC);

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const KEYS = ['definition', 'synonym', 'antonym', 'example', 'inference'];
eq(C.TYPES.map(t => t.key), KEYS, 'five clue types in teaching order');
for (const t of C.TYPES) {
  eq(Object.keys(t).sort(), ['definition', 'key', 'name', 'spot'], `${t.key}: shape`);
  ok(/\.$/.test(t.definition) && /\.$/.test(t.spot), `${t.key}: definition and spot are sentences`);
}
eq(C.type('nope'), null, 'type() of an unknown key is null');
eq(C.type('toString'), null, 'type() ignores inherited names');

/* ---- the clue rows: every rule as a function, so the mutants below run the same checks ---- */
function clueProblems(D) {
  const bad = [];
  const rows = D.CLUES;
  if (rows.length !== 60) bad.push('60 rows: ' + rows.length);
  const count = {};
  rows.forEach((r, i) => {
    const at = r.id || i;
    if (JSON.stringify(Object.keys(r).sort()) !== JSON.stringify(['clue', 'clueType', 'grade', 'id', 'meaning', 'sentence', 'target', 'why'])) bad.push(at + ': shape');
    if (r.id !== 'k' + i) bad.push(at + ': id is k' + i);
    if (!D.type(r.clueType)) bad.push(at + ': clue type');
    if (![6, 7, 8, 9, 11].includes(r.grade)) bad.push(at + ': grade');
    count[r.clueType + r.grade] = (count[r.clueType + r.grade] || 0) + 1;
    if (r.sentence.indexOf(r.clue) === -1 || !r.clue) bad.push(at + ': the clue is not a substring of the sentence');
    const t = D.targetRange(r), c = D.clueRange(r);
    if (!t) bad.push(at + ': the target is not in the sentence as a whole word');
    if (!c) bad.push(at + ': the clue overlaps the target');
    if (t && c && !(c[1] <= t[0] || c[0] >= t[1])) bad.push(at + ': clue and target overlap');
    if (/[;.]/.test(r.meaning) || !r.meaning) bad.push(at + ': the meaning is not one phrase');
    if (D.find(r.meaning, r.target)) bad.push(at + ': the meaning uses the target');
    if (!/^[A-Z]/.test(r.sentence) || !/[.!?]$/.test(r.sentence)) bad.push(at + ': sentence capital and end mark');
    if (!/\.$/.test(r.why) || r.why.split(/[.!?](\s|$)/).filter(x => x && x.trim()).length !== 1) bad.push(at + ': why is one sentence');
    const words = r.sentence.split(/\s+/).length;
    if (words < 8 || words > 25) bad.push(at + ': 8 to 25 words (' + words + ')');
    for (const f of ['sentence', 'meaning', 'clue', 'why', 'target']) {
      if (/'/.test(r[f])) bad.push(at + ': straight apostrophe in ' + f);
      if (/&[a-z#0-9]+;/i.test(r[f])) bad.push(at + ': entity text in ' + f);
    }
  });
  for (const k of KEYS) for (const [g, n] of [[6, 3], [7, 3], [8, 2], [9, 2], [11, 2]]) if (count[k + g] !== n) bad.push(`${k} grade ${g}: ${n} rows (${count[k + g] || 0})`);
  if (new Set(rows.map(r => r.sentence)).size !== rows.length) bad.push('a sentence repeats');
  if (new Set(rows.map(r => r.target.toLowerCase())).size !== rows.length) bad.push('a target repeats');
  return bad;
}
eq(clueProblems(C), [], 'every clue row keeps every rule');

eq(C.CLUES.slice(0, 3), [
  { id: 'k0', grade: 6, sentence: 'The hikers were famished after the long climb, so they ate every sandwich in the bag.', target: 'famished', meaning: 'very hungry', clueType: 'inference', clue: 'ate every sandwich', why: 'Eating every sandwich after a long climb suggests the hikers were extremely hungry.' },
  { id: 'k1', grade: 7, sentence: 'The scientist was meticulous, or very careful, about recording every measurement.', target: 'meticulous', meaning: 'very careful about details', clueType: 'definition', clue: 'or very careful', why: 'The word or introduces a definition right after the target word.' },
  { id: 'k2', grade: 8, sentence: 'Unlike her talkative brother, Mina was reserved and rarely spoke in class.', target: 'reserved', meaning: 'quiet and not quick to share thoughts', clueType: 'antonym', clue: 'Unlike her talkative brother', why: 'Unlike signals a contrast, so reserved means the opposite of talkative.' },
], "k0, k1 and k2 are the spec's examples word for word");
for (const g of [9, 11]) eq(C.CLUES.filter(r => r.grade === g).length, 10, `band ${g}: ten rows, two per clue type`);
eq(C.CLUES.filter(r => r.grade <= 8).length, 40, 'grades 6–8: the forty rows there were');
eq(crypto.createHash('sha256').update(JSON.stringify(C.CLUES.slice(0, 40))).digest('hex'),
  '2d22f6445413102985540b5ee79331b72213a168b3aa2db6d004bb5475dde8a2', 'the first 40 rows are unchanged, byte for byte (append only)');
ok(C.CLUES.slice(40).every(r => r.grade === 9 || r.grade === 11), 'every appended row is in a high-school band');
const rows = C.rows();
eq(rows.length, 60, 'rows() gives 60');
rows[0].sentence = 'changed';
ok(C.CLUES[0].sentence !== 'changed', 'rows() gives copies');

/* ---- word parts and combos ---- */
const WORDS = ['unhappiness', 'unkindness', 'careful', 'careless', 'hopeful', 'hopeless', 'unhelpful', 'fearless', 'useful',
  'usable', 'reusable', 'disagreement', 'uncomfortable', 'preview', 'reviewer', 'reread', 'readable', 'misspell', 'runner',
  'beginner', 'unstoppable', 'beautiful', 'easily', 'writer', 'creative', 'natural', 'valuable', 'unbelievable', 'movement',
  'dishonest', 'portable', 'transport', 'transportation', 'import', 'reporter', 'predict', 'predictable', 'prediction',
  'inspector', 'inspection', 'respectful', 'construction', 'destruction', 'instructor', 'interruption', 'eruption',
  'disruptive', 'projector', 'rejection', 'tractor', 'subtraction', 'distraction', 'transformation', 'visible', 'invisible',
  'vision', 'audible', 'inaudible', 'credible', 'incredible'];
function comboProblems(D) {
  const bad = [];
  if (D.COMBOS.length !== 60) bad.push('60 combos: ' + D.COMBOS.length);
  const kinds = { prefix: new Set(), root: new Set(), suffix: new Set() };
  D.PARTS.forEach(x => {
    if (!kinds[x.kind]) { bad.push('kind ' + x.kind); return; }
    if (kinds[x.kind].has(x.part)) bad.push('part twice: ' + x.part);
    kinds[x.kind].add(x.part);
    if (!x.meaning || /[;.]/.test(x.meaning)) bad.push('part meaning: ' + x.part);
    if (!/^[a-z]+$/.test(x.part)) bad.push('part spelling: ' + x.part);
  });
  const seen = new Set();
  D.COMBOS.forEach(x => {
    const k = [x.prefix, x.root, x.suffix].join('|');
    if (seen.has(k)) bad.push('combination twice: ' + k);
    seen.add(k);
    if (!x.root) bad.push(x.word + ': no root');
    if (x.prefix && !kinds.prefix.has(x.prefix)) bad.push(x.word + ': prefix not in PARTS');
    if (!kinds.root.has(x.root)) bad.push(x.word + ': root not in PARTS');
    if (x.suffix && !kinds.suffix.has(x.suffix)) bad.push(x.word + ': suffix not in PARTS');
    if (!Object.prototype.hasOwnProperty.call(D.RULES, x.rule)) bad.push(x.word + ': rule ' + x.rule);
    if (D.join(x.prefix, x.root, x.suffix, x.rule) !== x.word) bad.push(x.word + ': join gives ' + D.join(x.prefix, x.root, x.suffix, x.rule));
    /* the declared rule must change the spelling, and 'none' must be the plain join */
    if (x.rule !== 'none' && D.join(x.prefix, x.root, x.suffix, 'none') === x.word) bad.push(x.word + ': ' + x.rule + ' changes nothing');
    if (x.rule === 'none' && x.prefix + x.root + x.suffix !== x.word) bad.push(x.word + ': none is not the plain join');
    if (x.rule === 'none' && x.suffix && /e$/.test(x.root) && /^[aeiou]/.test(x.suffix)) bad.push(x.word + ': an e root before a vowel suffix is declared none');
    if (x.rule === 'none' && x.suffix && /[^aeiou]y$/.test(x.root)) bad.push(x.word + ': a consonant-y root is declared none');
    if (!x.meaning || /[;.]/.test(x.meaning) || D.find(x.meaning, x.word)) bad.push(x.word + ': meaning is not one phrase without the word');
  });
  if (JSON.stringify(D.COMBOS.map(x => x.word)) !== JSON.stringify(WORDS)) bad.push('the 60 words are not the checked list');
  return bad;
}
eq(comboProblems(C), [], 'every combo is its parts joined by its declared rule, and the 60 are the checked list');
console.log('  the 60 checked words: ' + C.COMBOS.map(x => `${[x.prefix, x.root, x.suffix].filter(Boolean).join('+')}=${x.word} (${x.rule})`).join(', '));

eq(C.join('un', 'happy', 'ness', 'y-to-i'), 'unhappiness', 'y-to-i: happy + ness');
eq(C.join('', 'use', 'able', 'drop-e'), 'usable', 'drop-e: use + able');
eq(C.join('', 'use', 'ful', 'drop-e'), 'useful', 'drop-e keeps the e before a consonant suffix');
eq(C.join('', 'run', 'er', 'double'), 'runner', 'double: run + er');
eq(C.join('', 'run', 'ner', 'double'), 'runner', 'double does nothing before a consonant suffix');
eq(C.join('', 'play', 'ful', 'y-to-i'), 'playful', 'y-to-i leaves a vowel + y alone');
eq(C.join('', 'happy', 'ing', 'y-to-i'), 'happying', 'y-to-i leaves y before i');
eq(C.join('re', 'read', '', 'none'), 'reread', 'no suffix');
eq(C.combo('un', 'happy', 'ness').word, 'unhappiness', 'combo() finds a row');
eq(C.combo('un', 'kind', 'able'), null, 'combo() of an unchecked pick is null');
eq(C.combo('', 'happy', 'ness'), null, 'combo() needs all three parts to match');

/* ---- find and ranges ---- */
eq(C.find('Erosion is slow.', 'erosion'), [0, 7], 'find() ignores case');
eq(C.find('the dimmer dim light', 'dim'), [11, 14], 'find() keeps to whole words');
eq(C.find('abc', ''), null, 'find() of nothing is null');
eq(C.clueRange({ sentence: 'shy and shy people', target: 'shy', clue: 'shy' }), [8, 11], 'clueRange() skips a copy that is the target');
eq(C.clueRange({ sentence: 'A b c.', target: 'b', clue: 'x' }), null, 'clueRange() of a clue not in the sentence is null');

/* ---- the hub ---- */
const lists = [
  { name: 'Prefixes and suffixes', words: [
    { term: 'un-', partOfSpeech: 'prefix', definition: 'not' },
    { term: 'semi-', partOfSpeech: 'prefix', definition: 'half or partly' },
    { term: '-ous', partOfSpeech: 'suffix', definition: 'full of or having' },
    { term: 'semi-', partOfSpeech: 'prefix', definition: 'again' },
    { term: 'claim', partOfSpeech: 'noun', definition: 'a point' },
    null] },
  { name: 'Word roots, grade 6', words: [{ term: 'graph', partOfSpeech: 'root', definition: 'to write or draw' }, { term: 'port', partOfSpeech: 'Root', definition: 'to carry' }] },
  { name: 'broken', words: 'no' }, null];
const hub = C.hubParts(lists);
eq(hub.map(x => [x.kind, x.part, x.meaning, x.from]), [
  ['prefix', 'un', 'not', 'Prefixes and suffixes'], ['prefix', 'semi', 'half or partly', 'Prefixes and suffixes'],
  ['suffix', 'ous', 'full of or having', 'Prefixes and suffixes'], ['root', 'graph', 'to write or draw', 'Word roots, grade 6'],
  ['root', 'port', 'to carry', 'Word roots, grade 6']], 'hubParts() keeps prefix, suffix and root words, hyphen off, no repeat, nothing else');
eq(C.hubParts(null), [], 'hubParts() of nothing is empty');
eq(C.partName(' -Ful '), 'ful', 'partName() takes the hyphen and case off');
const pre = C.menu('prefix', hub);
eq(pre.slice(0, C.PARTS.filter(x => x.kind === 'prefix').length).map(x => x.part), C.PARTS.filter(x => x.kind === 'prefix').map(x => x.part), 'menu() starts with the built-in parts');
eq(pre.filter(x => x.hub).map(x => x.part), ['semi'], 'then the hub parts PARTS lacks (un is built in)');
eq(C.menu('root', hub).filter(x => x.hub).map(x => x.part), ['graph'], 'a root PARTS has (port) is not listed twice');
eq(C.menu('suffix', []).some(x => x.hub), false, 'with no hub the menu is PARTS alone');

/* ---- mix and checkRow ---- */
const mixed = C.mix(C.rows());
eq(mixed.slice(0, 5).map(r => r.clueType), KEYS, 'mix() starts with one row of each type');
eq(mixed.length, 60, 'mix() keeps every row');
eq(mixed.filter(r => r.clueType === 'synonym').map(r => r.id), C.CLUES.filter(r => r.clueType === 'synonym').map(r => r.id), 'mix() keeps each type in its own order');
const good = { sentence: 'The tired dog slept all day.', target: 'tired', meaning: 'sleepy', clueType: 'inference', clue: 'slept all day' };
eq(C.checkRow(good), '', 'checkRow() takes a good row');
for (const [patch, want] of [[{ sentence: '' }, 'Write the sentence first.'], [{ target: '' }, 'Write the target word.'],
  [{ meaning: ' ' }, 'Write what the target word means.'], [{ clueType: 'x' }, 'Choose a clue type.'], [{ clue: '' }, 'Copy the clue words from the sentence.'],
  [{ target: 'tire' }, 'The target word is not in the sentence as a whole word.'], [{ clue: 'slept all night' }, 'The clue words must be copied exactly from the sentence.'],
  [{ clue: 'tired dog' }, 'The clue words must not include the target word.']]) eq(C.checkRow(Object.assign({}, good, patch)), want, 'checkRow() refuses: ' + want);

/* ---- mutants: each broken copy must fail its check ---- */
const mutants = [
  ['a clue not in its sentence', "'ate every sandwich', 'very hungry'", "'ate every cookie', 'very hungry'", clueProblems],
  ['a target not in its sentence', "'inference', 'famished',", "'inference', 'starving',", clueProblems],
  ['a row moved to another type', "c('k10', 6, 'synonym'", "c('k10', 6, 'antonym'", clueProblems],
  ['a two-part meaning', "'very hungry'", "'very hungry; starving'", clueProblems],
  ['a straight apostrophe', 'The candidate’s platform', "The candidate\\'s platform", clueProblems],
  ['a wrong spelling rule', "w('', 'use', 'able', 'drop-e', 'usable'", "w('', 'use', 'able', 'none', 'usable'", comboProblems],
  ['a misspelled word', "'runner', 'a person who runs'", "'runer', 'a person who runs'", comboProblems],
  ['a part missing from PARTS', "p('root', 'cred', 'to believe'),", '', comboProblems],
  ['a rule that changes nothing', "w('', 'care', 'ful', 'none'", "w('', 'care', 'ful', 'drop-e'", comboProblems],
];
for (const [what, from, to, check] of mutants) {
  ok(SRC.includes(from), `mutant "${what}": the text to break is there`);
  let D; try { D = load(SRC.replace(from, to)); } catch (e) { D = null; }
  ok(!D || check(D).length > 0, `mutant "${what}" is caught`);
}

console.log(`\ncc-data: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
