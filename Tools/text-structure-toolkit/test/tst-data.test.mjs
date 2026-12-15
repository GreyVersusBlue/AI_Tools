// tst-data.test.mjs — tst-data.js of 130 Text Structure Toolkit (E17), pure Node.
//
//   node Tools/text-structure-toolkit/test/tst-data.test.mjs   (npm run test:text-structure-data)
//
// Pins: the five structures in teaching order, each with a name, a question, a definition, an
// organizer name and 8 to 12 signal words (the spec's lists, exactly); every passage has the shape
// { id, structure, grade, title, text, signals, why }, a unique 'p<n>' id, a known structure, a
// grade of 6, 7 or 8 or a band of _shared/grade-bands.js (9 = grades 9–10, 11 = grades 11–12), a
// length by band (60 to 120 words for 6–8, 120 to 180 for 9–10, 150 to 220 for 11–12), signals that are all on its structure's poster and all occur
// in the text as whole words (any case), a `why` that names every signal, and NO signal word of any
// other structure's poster (one structure per passage); signalRanges() finds whole words only,
// takes the longest phrase first and never overlaps; exactly two passages per structure per grade
// and per band (fifty in all, ids p0 to p49; part 1 shipped p0-p9, part 2 appended p10-p29, WE09
// appended p30-p49); worksheet()'s grade is a GradeBands value, '' is grades 6–8 only (a sheet
// asked for with '' picks exactly the passages it picked before the bands existed), 'all' is all.
// Prints a Flesch-Kincaid estimate per passage (CedgReadability.analyze) for the record only: it
// is never a label on the page. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const ctx = {}; ctx.globalThis = ctx; ctx.global = ctx; vm.createContext(ctx);
for (const f of ['../../../_shared/grade-bands.js', '../tst-data.js', '../../current-events-discussion-guide-generator/cedg-readability.js']) {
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
const WORDS = { 6: [60, 120], 7: [60, 120], 8: [60, 120], 9: [120, 180], 11: [150, 220] };
const keys = D.STRUCTURES.map(s => s.key);
const ids = new Set();
const allSignals = Object.fromEntries(D.STRUCTURES.map(s => [s.key, s.signals]));
console.log('  passage  structure          grade  words  Flesch-Kincaid (for the record, never a label)');
for (const p of P) {
  eq(Object.keys(p), ['id', 'structure', 'grade', 'title', 'text', 'signals', 'why'], `${p.id} has the passage shape`);
  ok(/^p\d+$/.test(p.id) && !ids.has(p.id), `${p.id} is a unique p<n> id`); ids.add(p.id);
  ok(keys.includes(p.structure), `${p.id}'s structure is one of the five`);
  ok([6, 7, 8, 9, 11].includes(p.grade), `${p.id}'s grade is 6, 7 or 8, or the band 9 or 11`);
  ok(typeof p.title === 'string' && p.title.length > 2, `${p.id} has a title`);
  const n = D.wordCount(p.text);
  const [lo, hi] = WORDS[p.grade] || [0, -1];
  ok(n >= lo && n <= hi, `${p.id} (grade ${p.grade}) is ${lo} to ${hi} words (${n})`);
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

// ---- worksheet(): the passages a worksheet prints, picked by the seed and never by chance ----
{
  const ids = o => D.worksheet(o).map(p => p.id);
  const W = (o) => D.worksheet(o);
  eq(ids({ count: 5, seed: 3 }), ids({ count: 5, seed: 3 }), 'the same options give the same worksheet');
  let allOne = true, allTwo = true, teaching = 0, differs = false, okGrade = true;
  for (let seed = 0; seed < 60; seed++) {
    const five = W({ count: 5, seed });
    if (five.map(p => p.structure).sort().join() !== [...keys].sort().join()) allOne = false;
    if (five.map(p => p.structure).join() === keys.join()) teaching++;
    const ten = W({ count: 10, seed });
    for (const k of keys) if (ten.filter(p => p.structure === k).length !== 2) allTwo = false;
    if (ids({ count: 5, seed }).join() !== ids({ count: 5, seed: 0 }).join()) differs = true;
    const g7 = W({ count: 6, seed, grade: 7 });
    if (g7.length !== 6 || g7.some(p => p.grade !== 7)) okGrade = false;
  }
  ok(allOne, 'five passages of all five structures: one of each, for every seed tried');
  ok(allTwo, 'ten passages of all five: two of each, for every seed tried');
  ok(teaching < 5, `the structures are not in teaching order by rule (${teaching} of 60 seeds)`);
  ok(differs, 'New mix (another seed) can give another worksheet');
  ok(okGrade, 'a grade picks only that grade');
  const cc7 = W({ structures: ['compare-contrast'], grade: '7', count: 5, seed: 1 });
  eq(cc7.map(p => [p.structure, p.grade]), [['compare-contrast', 7], ['compare-contrast', 7]], 'one structure and one grade: the two there are, and no more');
  const every = ids({ count: 99, seed: 2, grade: 'all' });
  eq([...every].sort(), P.map(p => p.id).sort(), "a count past the pool, all grades: every passage once");
  const mid = ids({ count: 99, seed: 2 });
  eq([...mid].sort(), P.filter(p => p.grade <= 8).map(p => p.id).sort(), "no grade (''): every grade 6–8 passage and no 9–12 one");
  eq(ids({ count: 99, seed: 2, grade: '' }), mid, "grade '' is the same as no grade");
  // a sheet asked for with '' picks what it picked before the bands existed (the thirty were the whole pool then)
  {
    const old = D.PASSAGES.splice(30);
    const before = [0, 1, 5, 17].map(seed => ids({ count: 5, seed }).join() + '|' + ids({ structures: ['sequence'], count: 3, seed }).join());
    D.PASSAGES.push(...old);
    eq([0, 1, 5, 17].map(seed => ids({ count: 5, seed }).join() + '|' + ids({ structures: ['sequence'], count: 3, seed }).join()), before,
      "a grade 6–8 sheet is unchanged by the 9–12 passages, seed for seed");
  }
  let bandOk = true;
  for (let seed = 0; seed < 30; seed++) {
    const b9 = W({ count: 10, seed, grade: '9' }), b11 = W({ count: 10, seed, grade: 11 });
    if (b9.length !== 10 || b9.some(p => p.grade !== 9) || b11.length !== 10 || b11.some(p => p.grade !== 11)) bandOk = false;
    for (const k of keys) if (b9.filter(p => p.structure === k).length !== 2) bandOk = false;
  }
  ok(bandOk, 'grades 9–10 and grades 11–12 pick only their band, two of each structure in ten');
  eq(ids({ count: 0, seed: 1 }), [], 'a count of 0 gives none');
  eq(ids({ structures: ['sequence', 'cause-effect'], count: 4, seed: 9 }).map(id => P.find(p => p.id === id).structure).sort(),
    ['cause-effect', 'cause-effect', 'sequence', 'sequence'], 'two structures, four passages: two of each');
}

// ---- counts: two per structure per grade and per band, fifty in all (E17 part 2, WE09) ----
for (const k of keys) {
  const mine = P.filter(p => p.structure === k);
  for (const g of [6, 7, 8, 9, 11]) {
    const c = mine.filter(p => p.grade === g).length;
    ok(c === 2, `${k}, ${ctx.GradeBands.label(g)}: exactly two passages (${c})`);
  }
}
for (const g of [9, 11]) eq(P.filter(p => p.grade === g).length, 10, `${ctx.GradeBands.label(g)}: ten passages`);
eq(P.length, 50, 'fifty passages');
eq(P.map(p => p.id), Array.from({ length: 50 }, (_, i) => 'p' + i), 'ids p0 to p49 in order (append only)');
// the thirty grade 6–8 passages as they shipped before WE09, every field (append only: none changed)
eq(crypto.createHash('sha256').update(JSON.stringify(P.slice(0, 30))).digest('hex'),
  '5421844fa5c8cb4d5ff7d053e532d001f1aefe992a751d0fefd6ccd85ecc9af1', 'the first thirty passages are unchanged, byte for byte');
ok(P.slice(30).every(p => p.grade === 9 || p.grade === 11), 'every appended passage is in a high-school band');

console.log(`\ntst-data: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
