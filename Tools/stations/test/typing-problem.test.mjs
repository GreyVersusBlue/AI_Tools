// typing-problem.test.mjs — 019's "hard for a student to type exactly" note (AI-477), pure Node.
//
//   node Tools/stations/test/typing-problem.test.mjs      (or: npm run test:stations-typing)
//
// StationsBank.typingProblem(answers) says '' for an answer a student can be expected to type, and a reason for one
// with working in it, an "..." or a long sentence. The rule is judged by the text alone (see stations-bank.js):
//   - brackets holding an "=", an "..." or two or more words of letters
//   - "..." or the ellipsis character anywhere
//   - eight words or more, or more than 80 characters
// and only when NO accepted answer of the station (the comma-separated list) is one a student could type.
// The thirty examples below are the list the row's report gives. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const win = {};
const ctx = { window: win, Math, Date, JSON, Object, Array, String, parseInt, parseFloat, isNaN, isFinite, RegExp, Error };
vm.createContext(ctx);
vm.runInContext(read('_shared/stations.js'), ctx);
vm.runInContext(read('_shared/stations-bank.js'), ctx);
const SB = win.StationsBank;
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };

// [answer text as typed in the 019 field, flagged?]
const CASES = [
  // fine: ordinary words, phrases, numbers and maths a student types
  ['Paris', false], ['the Louisiana Purchase', false], ['Separation of powers', false], ['Checks and balances', false],
  ['The Treaty of Versailles of 1919', false], ['Declaration of Independence', false], ['Martin Luther King Jr.', false],
  ['St. Louis', false], ['Washington, D.C.', false], ['(5, -9)', false], ['x = 5', false], ['2(x + 3)', false],
  ['(x + 3)(x - 2)', false], ['f(x) = 3x + 1', false], ['-6', false], ['3.14', false], ['1,000', false], ['x > 7', false],
  ['photosynthesis, the process of photosynthesis', false], ['Marbury v. Madison', false],
  ['It cools and then condenses into clouds', false],       // seven words: still typeable
  ['Jamestown (1607)', true], ['Carbon dioxide (CO2)', true],
  // flagged: working, explanation, "...", a long sentence
  ['29 (7 x 9 = 63, then ...)', true],
  ['29 (7 x 9 = 63 then 63 - 34)', true],
  ['Mitochondria (the powerhouse of the cell)', true],
  ['He wanted to ...', true], ['The answer is 12…', true],
  ['Because the colonists would not pay the tax that Parliament had placed on tea', true],
  ['Government of the people, by the people, for the people', false],   // the commas split it into three short answers
  ['x'.repeat(81), true],
  ['one two three four five six seven eight', true]
];
CASES.push(['It is a long sentence that goes on to explain why the war began in 1914', true]);   // 30th: a long sentence
CASES.push(['Rome, It is a long sentence that goes on to explain why the war began in 1914', false]);   // 31st: one short answer is enough

CASES.forEach(([text, want]) => {
  const got = SB.typingProblem(text);
  ok(!!got === want, `${JSON.stringify(text)} ${want ? 'is flagged' : 'is not flagged'} (got ${JSON.stringify(got)})`);
  if (want) ok(typeof got === 'string' && got.length > 5, `${JSON.stringify(text)} says why`);
});

// the rule reads text only: nothing else of a station changes it, and nothing throws on junk
ok(SB.typingProblem('') === '' && SB.typingProblem(null) === '' && SB.typingProblem(undefined) === '' && SB.typingProblem(42) === '', 'blank and junk are not flagged');
// the add-from-bank count, and the sentence it adds to the status
{
  const set = { stations: [] };
  const qs = [
    { id: 'a', prompt: 'Q1?', answer: '29 (7 x 9 = 63, then 63 - 34)' },
    { id: 'b', prompt: 'Q2?', answer: 'Paris' },
    { id: 'c', prompt: 'Q3?', answer: 'Because the colonists would not pay the tax that Parliament had placed on tea' }
  ];
  const res = SB.addTo(set, qs, 'room', {});
  ok(res.added === 3 && res.hardToType === 2, 'two of three added answers are counted as hard to type');
  ok(set.stations[0].answers.includes('63') && set.stations[0].answers.includes('then'), 'the answer is added as it was (commas to spaces only), never shortened');
  ok(/2 answers may be hard for a student to type/.test(SB.statusText(res, 'Room')), 'the status says so');
  const hunt = SB.addTo({ stations: [] }, qs, 'hunt', {});
  ok(hunt.hardToType === 0, 'a hunt (018) is never flagged: its answers are not typed');
}
console.log(`typing-problem: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
