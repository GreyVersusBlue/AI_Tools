// cc-shades.test.mjs — the data of 135's "Shades of meaning" tab (WE17, AI-431), run in a vm.
//
//   node Tools/context-clues-practice/test/cc-shades.test.mjs   (npm run test:context-clues-shades)
//
// Pins: 36 ladders with unique ids, 4 to 6 distinct words each, ties that name two neighbours, ten
// each for grades 6, 7 and 8 and five each for the two bands; the connotation rows in threes
// (positive, negative, neutral) with unique ids, unique words, a sentence for each why, and the
// counts per tone; ranks(), inPlace() and isSolved() (a tied pair may be in either order, anything
// else may not); scramble() never returns an accepted order and is the same twice; rounds().
// Mutants: broken ladders are refused by checkLadder(). Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('../cc-shades.js', import.meta.url), 'utf8');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx);
const S = ctx.CcShades;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

eq(S.TONES.map(t => t.key), ['positive', 'negative', 'neutral'], 'three tones');
eq(S.LADDERS.length, 36, '36 ladders');
eq(new Set(S.LADDERS.map(l => l.id)).size, 36, 'ladder ids are unique');
eq(S.LADDERS.map(l => l.id), S.LADDERS.map((l, i) => 's' + i), 'ladder ids are s0, s1, ... in order');
eq([6, 7, 8].map(g => S.LADDERS.filter(l => l.grade === g).length), [10, 7, 9], 'grades 6, 7, 8: ten, seven and nine ladders');
for (const g of [9, 11]) eq(S.LADDERS.filter(l => l.grade === g).length, 5, `grade ${g} band: five ladders`);
for (const l of S.LADDERS) {
  eq(S.checkLadder(l), '', `${l.id}: a valid ladder`);
  ok(/\.$/.test(l.note), `${l.id}: the note is a sentence`);
  ok(l.words.every(w => /^[a-z]+$/.test(w)), `${l.id}: lower-case single words`);
}
const allWords = S.LADDERS.flatMap(l => l.words);
ok(allWords.length > 0, 'there are words');
ok(S.ladders().length === 36 && S.ladders() !== S.LADDERS, 'ladders() returns a copy');

const C = S.CONNOTATION;
eq(C.length % 3, 0, 'the connotation rows come in threes');
eq(new Set(C.map(r => r.id)).size, C.length, 'connotation ids are unique');
eq(C.map(r => r.id), C.map((r, i) => 'n' + i), 'connotation ids are n0, n1, ... in order');
eq(new Set(C.map(r => r.word)).size, C.length, 'no word appears twice');
for (let i = 0; i < C.length; i += 3) {
  eq(C.slice(i, i + 3).map(r => r.tone), ['positive', 'negative', 'neutral'], `${C[i].id}: a three runs positive, negative, neutral`);
  eq(new Set(C.slice(i, i + 3).map(r => r.grade)).size, 1, `${C[i].id}: a three shares one grade`);
}
for (const r of C) {
  ok(['positive', 'negative', 'neutral'].includes(r.tone), `${r.id}: a known tone`);
  ok(/^[a-z]+$/.test(r.word) && /\.$/.test(r.why) && r.why.length < 90, `${r.id}: a word and a short sentence`);
  ok([6, 7, 8, 9, 11].includes(r.grade), `${r.id}: a grade or band`);
}
for (const t of ['positive', 'negative', 'neutral']) {
  eq(C.filter(r => r.tone === t && r.grade <= 8).length, 14, `${t}: fourteen rows for grades 6-8`);
  eq(C.filter(r => r.tone === t).length, 19, `${t}: nineteen rows in all`);
}

// ranks / inPlace / isSolved
const L = { id: 'x', grade: 6, words: ['a', 'b', 'c', 'd', 'e'], ties: [['b', 'c']] };
eq(S.ranks(L), { a: 0, b: 1, c: 1, d: 3, e: 4 }, 'a tied pair shares the lower rank');
ok(S.isSolved(L, ['a', 'b', 'c', 'd', 'e']), 'the shipped order is solved');
ok(S.isSolved(L, ['a', 'c', 'b', 'd', 'e']), 'a tied pair swapped is solved');
ok(!S.isSolved(L, ['a', 'b', 'd', 'c', 'e']), 'an untied pair swapped is not solved');
eq(S.inPlace(L, ['b', 'a', 'c', 'd', 'e']), [false, false, true, true, true], 'inPlace marks the words out of place');
ok(!S.isSolved(L, ['a', 'b', 'c']), 'a short order is not solved');

// scramble
for (const l of S.LADDERS) {
  for (const seed of [1, 7919, 123456789]) {
    const a = S.scramble(l, seed);
    ok(!S.isSolved(l, a) && [...a].sort().join() === [...l.words].sort().join(), `${l.id}: scramble(${seed}) is a real scramble`);
    eq(S.scramble(l, seed), a, `${l.id}: scramble(${seed}) repeats`);
  }
}

// rounds
eq(S.rounds([1, 2, 3, 4, 5, 6, 7], 6), [[1, 2, 3, 4, 5, 6], [7]], 'rounds of six, the last short');
eq(S.rounds(C.slice(0, 12)).map(r => r.length), [6, 6], 'twelve rows make two rounds');

// mutants
const m = (what, l) => ok(S.checkLadder(l) !== '', `mutant "${what}" is refused`);
m('three words', { words: ['a', 'b', 'c'] });
m('seven words', { words: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
m('a repeated word', { words: ['a', 'b', 'c', 'a'] });
m('an empty word', { words: ['a', 'b', '', 'd'] });
m('a tie on a word not there', { words: ['a', 'b', 'c', 'd'], ties: [['a', 'z']] });
m('a tie of non-neighbours', { words: ['a', 'b', 'c', 'd'], ties: [['a', 'c']] });
m('no words', {});

console.log(`\ncc-shades: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
