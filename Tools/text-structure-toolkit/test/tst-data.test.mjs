// tst-data.test.mjs — tst-data.js of 130 Text Structure Toolkit (E17), pure Node.
//
//   node Tools/text-structure-toolkit/test/tst-data.test.mjs   (npm run test:text-structure-data)
//
// Pins: the five structures in teaching order, each with a name, a question, a definition, an
// organizer name and 8 to 12 signal words (the spec's lists, exactly); every passage has the shape
// { id, structure, grade, title, text, signals, why }, a unique 'p<n>' id, a known structure, a
// grade of 6, 7 or 8, 60 to 120 words, signals that are all on its structure's poster and all occur
// in the text as whole words (any case), a `why` that names every signal, and NO signal word of any
// other structure's poster (one structure per passage); signalRanges() finds whole words only,
// takes the longest phrase first and never overlaps; at least two passages per structure and no
// more than two per structure and grade (E17 part 1 ships two per structure, a grade-6 and a
// grade-8; part 2 brings the thirty, two per structure per grade, and tightens the count here).
// Prints a Flesch-Kincaid estimate per passage (CedgReadability.analyze) for the record only: it
// is never a label on the page. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; ctx.globalThis = ctx; ctx.global = ctx; vm.createContext(ctx);
for (const f of ['../tst-data.js', '../../current-events-discussion-guide-generator/cedg-readability.js']) {
  vm.runInContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
}
const D = ctx.TstData, R = ctx.CedgReadability;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- structures ----------------------------------------------------------------
eq(D.STRUCTURES.map(s => s.key), ['description', 'sequence', 'compare-contrast', 'cause-effect', 'problem-solution'], 'the five structures, in teaching order');
const SPEC = {
  description: ['for example', 'such as', 'for instance', 'characteristics', 'including', 'looks like', 'appears', 'is made of'],
  sequence: ['first', 'next', 'then', 'finally', 'before', 'after', 'meanwhile', 'at last'],
  'compare-contrast': ['similar', 'different', 'both', 'however', 'unlike', 'on the other hand', 'in contrast', 'while', 'whereas'],
  'cause-effect': ['because', 'since', 'as a result', 'therefore', 'so', 'consequently', 'due to', 'leads to'],
  'problem-solution': ['problem', 'issue', 'solution', 'solve', 'so that', 'one answer', 'challenge', 'to fix'],
};
for (const s of D.STRUCTURES) {
  for (const f of ['name', 'question', 'definition', 'organizer']) ok(typeof s[f] === 'string' && s[f].length > 2, `${s.key} has a ${f}`);
  ok(s.signals.length >= 8 && s.signals.length <= 12, `${s.key} has 8 to 12 signal words (${s.signals.length})`);
  eq(s.signals, SPEC[s.key], `${s.key}'s signal words are the spec's`);
  ok(new Set(s.signals).size === s.signals.length, `${s.key}'s signal words are unique`);
  ok(D.structure(s.key) === s, `structure('${s.key}') finds it`);
}
ok(D.structure('nope') === null, 'structure() of an unknown key is null');

// ---- signalRanges --------------------------------------------------------------
const marked = (t, sigs) => D.signalRanges(t, sigs).map(r => t.slice(r.start, r.end));
eq(marked('So that is so.', ['so']), ['So', 'so'], 'a signal is found in any case, every time');
eq(marked('Also, the soft solution.', ['so']), [], 'a signal is a whole word, never a part of one');
eq(marked('We left so that we could solve it, so we did.', ['so', 'so that']), ['so that', 'so'], 'the longest phrase wins and nothing overlaps');
eq(marked('First, then\nthe next.', ['first', 'next']), ['First', 'next'], 'punctuation ends a word');
eq(marked('On the  other hand, yes.', ['on the other hand']), ['On the  other hand'], 'a phrase matches across extra spaces');
eq(marked('the owl’s ears', ['owl']), [], 'an apostrophe keeps a word whole');

// ---- passages ------------------------------------------------------------------
const P = D.PASSAGES;
const keys = D.STRUCTURES.map(s => s.key);
const ids = new Set();
const allSignals = Object.fromEntries(D.STRUCTURES.map(s => [s.key, s.signals]));
console.log('  passage  structure          grade  words  Flesch-Kincaid (for the record, never a label)');
for (const p of P) {
  eq(Object.keys(p), ['id', 'structure', 'grade', 'title', 'text', 'signals', 'why'], `${p.id} has the passage shape`);
  ok(/^p\d+$/.test(p.id) && !ids.has(p.id), `${p.id} is a unique p<n> id`); ids.add(p.id);
  ok(keys.includes(p.structure), `${p.id}'s structure is one of the five`);
  ok([6, 7, 8].includes(p.grade), `${p.id}'s grade is 6, 7 or 8`);
  ok(typeof p.title === 'string' && p.title.length > 2, `${p.id} has a title`);
  const n = D.wordCount(p.text);
  ok(n >= 60 && n <= 120, `${p.id} is 60 to 120 words (${n})`);
  ok(Array.isArray(p.signals) && p.signals.length >= 3, `${p.id} has at least three signals`);
  const poster = allSignals[p.structure] || [];
  for (const s of p.signals) {
    ok(poster.includes(s.toLowerCase()), `${p.id}: "${s}" is on the ${p.structure} poster`);
    ok(D.signalRanges(p.text, [s]).length > 0, `${p.id}: "${s}" occurs in the text as a whole word`);
    ok(new RegExp('\\b' + s.replace(/ /g, '\\s+') + '\\b', 'i').test(p.why), `${p.id}: the why names "${s}"`);
  }
  ok(new Set(p.signals.map(s => s.toLowerCase())).size === p.signals.length, `${p.id}'s signals are unique`);
  // every poster word of THIS structure that is in the text is in `signals` (the reveal misses none)
  const own = D.signalRanges(p.text, poster).map(r => r.signal);
  eq([...new Set(own)].sort(), [...new Set(p.signals.map(s => s.toLowerCase()))].sort(), `${p.id}: the signals are every ${p.structure} poster word in the text`);
  // no signal word of another structure (longest first, so "so that" is not read as "so")
  const everyWord = keys.flatMap(k => allSignals[k].map(w => [w, k]));
  const found = D.signalRanges(p.text, everyWord.map(x => x[0]))
    .map(r => [p.text.slice(r.start, r.end), everyWord.find(x => x[0] === r.signal)[1]])
    .filter(x => x[1] !== p.structure);
  eq(found, [], `${p.id} has no signal word of another structure`);
  ok(/^[A-Z].*\.$/.test(p.why) && (p.why.match(/\. /g) || []).length === 0, `${p.id}'s why is one sentence`);
  ok(!/\d{4}|\d+%/.test(p.text), `${p.id} has no year or percentage in it`);
  const a = R.analyze(p.text);
  console.log(`  ${p.id.padEnd(8)} ${p.structure.padEnd(18)} ${String(p.grade).padEnd(6)} ${String(n).padEnd(6)} ${a.grade} (${a.band})`);
}

// ---- counts (part 1: two per structure; never more than two per structure and grade) ----
for (const k of keys) {
  const mine = P.filter(p => p.structure === k);
  ok(mine.length >= 2, `${k} has at least two passages (${mine.length})`);
  for (const g of [6, 7, 8]) {
    const c = mine.filter(p => p.grade === g).length;
    ok(c <= 2, `${k}, grade ${g}: at most two passages (${c})`);
  }
}
eq(P.length, 10, 'E17 part 1 ships ten passages (part 2 brings thirty)');

console.log(`\ntst-data: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
