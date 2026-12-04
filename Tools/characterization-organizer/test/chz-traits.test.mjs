// chz-traits.test.mjs — ChzTraits and ChzModel of 105 Characterization Organizer (E21), pure Node.
//
//   node Tools/characterization-organizer/test/chz-traits.test.mjs   (npm run test:characterization-traits)
//
// Pins: 60 traits, 20 per tone, no word twice; each is one lower-case word with a meaning of at most eight
// words that does not use the word or its stem; no passing feeling from a list of the usual ones; the five
// STEAL rows in order; normalize() keeps at most six characters and twelve change rows, drops unknown fields,
// turns numbers into strings and refuses a record with no characters; toggleTrait adds, removes and stops at
// the limit; the invented sample uses no real-name marker and its traits are all in the bank. Mutants: the
// checks are run against broken copies of the bank, and each must be caught.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function load(src) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}
const traitsSrc = fs.readFileSync(path.join(DIR, 'chz-traits.js'), 'utf8');
const ctx = load(traitsSrc);
vm.runInContext(fs.readFileSync(path.join(DIR, 'chz-model.js'), 'utf8'), ctx);
const { ChzTraits: T, ChzModel: M } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const FEELINGS = ['angry', 'tired', 'excited', 'happy', 'sad', 'scared', 'afraid', 'nervous', 'bored', 'upset', 'worried', 'hungry', 'surprised', 'lonely', 'confused', 'embarrassed', 'frustrated', 'glad', 'calm'];
const LOOKS = ['tall', 'short', 'pretty', 'ugly', 'thin', 'fat', 'old', 'young', 'beautiful', 'handsome', 'strong', 'weak'];
const stem = w => w.replace(/(ful|less|ous|ive|ish|ant|ent|ing|ed|ly|y|al|ic|ible|able)$/, '').slice(0, Math.max(4, w.length - 4));

/* Every rule on a bank; returns the list of problems (empty = clean). */
function problems(list) {
  const out = [];
  if (list.length !== 60) out.push('count ' + list.length);
  for (const tone of ['positive', 'negative', 'mixed']) {
    const n = list.filter(t => t.tone === tone).length;
    if (n !== 20) out.push(tone + ' ' + n);
  }
  const seen = new Set();
  for (const t of list) {
    if (seen.has(t.word)) out.push('twice: ' + t.word);
    seen.add(t.word);
    if (!/^[a-z]+(-[a-z]+)?$/.test(t.word)) out.push('not one lower-case word: ' + t.word);
    if (!['positive', 'negative', 'mixed'].includes(t.tone)) out.push('tone: ' + t.word);
    const words = String(t.meaning).trim().split(/\s+/);
    if (!t.meaning || words.length > 8) out.push('meaning over 8 words: ' + t.word);
    const m = String(t.meaning).toLowerCase();
    if (m.includes(t.word) || m.includes(stem(t.word))) out.push('meaning uses the word: ' + t.word);
    if (FEELINGS.includes(t.word)) out.push('a feeling: ' + t.word);
    if (LOOKS.includes(t.word)) out.push('a look: ' + t.word);
  }
  return out;
}

console.log('105 ChzTraits and ChzModel: the bank, the record, the sample');

const list = T.list();
eq(problems(list), [], 'the bank keeps every rule: 60 traits, 20 per tone, no repeats, short meanings without the word, no feelings or looks');
eq(T.TONES, ['positive', 'negative', 'mixed'], 'three tones in order');
eq(T.byTone('mixed').length, 20, 'byTone');
eq([T.find(' Determined ').word, T.find('nope')], ['determined', null], 'find is case-blind and trims');
eq(T.find('determined').meaning, 'keeps trying and does not give up', 'the spec\'s example entry is there as written');
eq([T.find('stubborn').tone, T.find('reserved').tone], ['negative', 'mixed'], 'the spec\'s tone examples');
list[0].word = 'changed';
eq(T.list()[0].word, 'determined', 'list() hands out copies');

// mutants: each broken bank must be caught by problems()
const mutants = {
  'a 61st trait': l => l.concat([{ word: 'kindly', meaning: 'gentle', tone: 'positive' }]),
  'a word twice': l => { l[1] = { ...l[1], word: l[0].word }; return l; },
  'a feeling': l => { l[5] = { ...l[5], word: 'angry' }; return l; },
  'a look': l => { l[25] = { ...l[25], word: 'tall' }; return l; },
  'a long meaning': l => { l[3] = { ...l[3], meaning: 'one two three four five six seven eight nine' }; return l; },
  'the word in its meaning': l => { l[0] = { ...l[0], meaning: 'is very determined' }; return l; },
  'a stem in its meaning': l => { const i = l.findIndex(t => t.word === 'careless'); l[i] = { ...l[i], meaning: 'takes no care' }; return l; },
  'a tone moved': l => { l[0] = { ...l[0], tone: 'mixed' }; return l; },
  'an unknown tone': l => { l[0] = { ...l[0], tone: 'neutral' }; return l; },
  'two words': l => { l[0] = { ...l[0], word: 'very kind' }; return l; },
  'upper case': l => { l[0] = { ...l[0], word: 'Kind' }; return l; },
};
for (const [name, f] of Object.entries(mutants)) ok(problems(f(T.list())).length > 0, 'mutant caught: ' + name);

// the record
eq(M.STEAL.map(s => s.letter + ':' + s.key), ['S:speech', 'T:thoughts', 'E:effect', 'A:actions', 'L:looks'], 'the five STEAL rows in order');
ok(M.STEAL.every(s => s.ask.endsWith('?')), 'each row has a question');
eq(M.MAX_CHARACTERS, 6, 'six characters at most');
const big = M.normalize({
  name: 'X', title: 7, extra: 'gone',
  characters: Array.from({ length: 9 }, (_, i) => ({ name: 'C' + i, steal: { speech: 3, looks: { x: 1 }, junk: 'y' }, traits: ['kind', 'Kind', '', 5, 'loyal'],
    changes: Array.from({ length: 20 }, () => ({ label: 'Ch. 1', page: 12, junk: 1 })), start: 's', end: null, bad: 1 })),
});
eq([big.characters.length, big.title, big.extra], [6, '7', undefined], 'normalize: six characters, title a string, unknown fields dropped');
const c0 = big.characters[0];
eq([c0.steal.speech, c0.steal.looks, c0.steal.junk, c0.traits, c0.end, c0.bad], ['3', '', undefined, ['kind', '5', 'loyal'], '', undefined], 'a character: numbers to strings, objects to blanks, traits deduped case-blind');
eq([c0.changes.length, c0.changes[0]], [12, { label: 'Ch. 1', note: '', evidence: '', page: '12' }], 'change rows cut to twelve, each with four string fields');
eq(M.normalize({ characters: [] }).characters.length, 1, 'an organizer always has one character');
eq(M.normalize(null, 'N').name, 'N', 'normalize(null) is a blank organizer with the name given');
ok(M.isEmpty(M.blankDoc('a')), 'a blank organizer is empty');
ok(!M.isEmpty(M.normalize({ characters: [{ changes: [{}] }] })), 'one change row is not empty');
const c = M.blankCharacter('Z');
eq([M.toggleTrait(c, 'kind'), M.toggleTrait(c, 'KIND'), c.traits], [true, false, []], 'toggleTrait adds, then removes case-blind');
for (let i = 0; i < M.MAX_TRAITS; i++) M.toggleTrait(c, 'w' + i);
eq([M.toggleTrait(c, 'one more'), c.traits.length], [null, M.MAX_TRAITS], 'and refuses past the limit');
eq([M.label({ name: '  ' }, 2), M.label({ name: 'Ana' }, 0)], ['Character 3', 'Ana'], 'label falls back to the tab number');

// the sample
const s = M.sample();
eq(s.characters.map(x => x.name), ['Odessa', 'Mr. Pell'], 'the sample: two invented characters');
ok(s.characters.every(x => M.STEAL.every(r => x.steal[r.key].length > 10) && x.start && x.end && x.changes.length >= 2), 'every STEAL row, both summaries and at least two change rows filled in');
ok(s.characters.every(x => x.traits.every(w => T.find(w))), 'every sample trait is in the bank');
ok(/made-up/.test(s.title), 'the title says the story is made up');
ok(!/—/.test(JSON.stringify(s)) && !/—/.test(JSON.stringify(T.list())), 'no em dash in the content');
s.characters[0].name = 'changed';
eq(M.sample().characters[0].name, 'Odessa', 'sample() hands out a copy');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
