// sl-words.test.mjs — 113 Spelling List Builder's word pack and rules (E24, AI-160). Pure Node.
//
//   node Tools/spelling-list-builder/test/sl-words.test.mjs      (npm run test:spelling-words)
//
// Holds: 12 patterns of 20 words, 240 in all, seven grade 6, seven grade 7 and six grade 8 in
// each; every focus a substring of its word; no word twice; lower-case letters only (no proper
// noun). Then the rules: a scramble is seeded by the word (the same every time) and never the word,
// over the whole pack and 2,000 made-up words; a fill-in keeps every letter but the focus and has
// one underscore per focus letter; parse and text are inverses; pick() takes the grade asked for
// first and the nearest after, never repeats a word and clamps the count to 10..20.
// Exits 1 on any failure.

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../../_shared/rng.js');
require('../sl-words.js');
require('../sl-core.js');
const { SlWords: W, SlCore: C, Rng } = globalThis;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('113 Spelling List Builder: the pack and the rules');

// ---- the pack -------------------------------------------------------------
eq(W.PATTERNS.length, 12, 'twelve patterns');
eq(Object.keys(W.ROWS).sort(), W.PATTERNS.map(p => p.key).sort(), 'a row list for each pattern and no other');
let all = [];
for (const p of W.PATTERNS) {
  ok(p.name && p.rule && p.rule.length > 40, `${p.key}: a name and a rule`);
  const rows = W.ROWS[p.key];
  eq(rows.length, 20, `${p.key}: twenty words`);
  eq([6, 7, 8].map(g => rows.filter(r => r[1] === g).length), [7, 7, 6], `${p.key}: grades 6, 7 and 8 spread 7/7/6`);
  for (const [word, grade, focus] of rows) {
    ok(/^[a-z]+$/.test(word), `${p.key}: "${word}" is lower-case letters only (no proper noun)`);
    ok(typeof focus === 'string' && focus.length > 0 && word.includes(focus), `${p.key}: focus "${focus}" is a substring of "${word}"`);
    ok(focus.length < word.length, `${p.key}: focus "${focus}" leaves letters of "${word}" showing`);
    ok([6, 7, 8].includes(grade), `${p.key}: "${word}" has a grade of 6, 7 or 8`);
  }
  all = all.concat(rows.map(r => r[0]));
}
eq(all.length, 240, '240 words by count');
const seen = new Map();
const dups = all.filter(w => { const d = seen.has(w); seen.set(w, true); return d; });
eq(dups, [], 'no word twice across the 240');
eq(W.ROWS['tion'][7], ['information', 7, 'tion'], "the spec's tion example");
eq(W.ROWS['able-ible'][0], ['possible', 6, 'ible'], "the spec's able-ible example");
eq(W.ROWS['ie-ei'][7], ['neighbor', 7, 'ei'], "the spec's ie-ei example");

// ---- scramble ---------------------------------------------------------------
const sorted = s => s.split('').sort().join('');
let scrOk = 0, scrSame = 0, scrStable = 0;
for (const w of all) {
  const s = C.scramble(w);
  if (sorted(s) === sorted(w)) scrOk++;
  if (s !== w) scrSame++;
  if (C.scramble(w) === s) scrStable++;
}
eq([scrOk, scrSame, scrStable], [240, 240, 240], 'every pack word scrambles to its own letters, never to itself, the same way twice');
const rng = Rng.mulberry32(113);
let made = 0, bad = [];
for (let i = 0; i < 2000; i++) {
  const n = 2 + Math.floor(rng() * 12);
  let w = '';
  for (let k = 0; k < n; k++) w += 'aabcdeeilmnorst'[Math.floor(rng() * 15)];
  if (!C.canScramble(w)) { if (C.scramble(w) !== w) bad.push(w); continue; }
  made++;
  const s = C.scramble(w);
  if (s === w || sorted(s) !== sorted(w)) bad.push(w);
}
eq(bad, [], `2,000 made-up words (${made} scramblable): a scramble is never the word and keeps its letters`);
eq(C.scramble('aaa'), 'aaa', 'a word of one repeated letter cannot be scrambled and comes back as it is');
eq([C.canScramble('aaa'), C.canScramble('ab'), C.canScramble('a')], [false, true, false], 'canScramble');
eq(C.scramble('ab'), 'ba', 'a two-letter word is turned round');
ok(C.scramble('Receive') !== 'Receive', 'a capital letter is just another letter');

// ---- parse, text and fill-in ----------------------------------------------------
eq(C.parse('  rec[ei]ve '), { word: 'receive', focus: 'ei', start: 3 }, 'parse: brackets mark the focus');
eq(C.parse('information'), { word: 'information', focus: 'tion', start: 7 }, 'parse: a pack word takes its focus');
eq(C.parse('Neighbor'), { word: 'Neighbor', focus: 'ei', start: 1 }, 'parse: a pack word typed with a capital keeps it, and its focus');
eq(C.parse('glimmer'), { word: 'glimmer', focus: 'i', start: 2 }, 'parse: another word blanks its first vowel group after the first letter');
eq(C.parse('weather'), { word: 'weather', focus: 'ea', start: 1 }, 'parse: a vowel group is blanked whole');
eq(C.parse('crypt').focus, 'y', 'parse: y counts as a vowel after the first letter');
eq(C.parse('psst'), { word: 'psst', focus: 's', start: 2 }, 'parse: no vowel at all blanks the middle letter');
eq(C.parse("don't").word, "don't", 'parse: an apostrophe is allowed');
eq([C.parse(''), C.parse('   '), C.parse('two words!'), C.parse('<b>'), C.parse('a[b]c[d]'), C.parse('ab[]c')], [null, null, null, null, null, null], 'parse: nothing, punctuation, markup and two bracket pairs are refused');
eq(C.parse('two words'), { word: 'twowords', focus: 'o', start: 2 }, 'parse: spaces inside a word are closed up');
for (const w of all) {
  const e = C.parse(w);
  const row = C.lookup(w);
  if (!eq(C.parse(C.text(e)), e, `parse(text(e)) is e for "${w}"`)) break;
  const f = C.fillIn(e);
  if (!ok(f.length === w.length && f.split('').every((ch, i) => ch === '_' ? i >= e.start && i < e.start + row.focus.length : ch === w[i]), `fill-in of "${w}": "${f}"`)) break;
  if (!eq(f.replace(/[^_]/g, '').length, row.focus.length, `fill-in of "${w}": one blank per focus letter`)) break;
}
eq(C.fillIn(C.parse('information')), 'informa____', "fill-in: the spec's example");
eq(C.fillIn(C.parse('photograph')), '__otograph', 'fill-in: the first place the focus occurs');
eq(C.text(C.parse('information')), 'informa[tion]', 'text: brackets round the focus');

// ---- pick --------------------------------------------------------------------
for (const p of W.PATTERNS) {
  for (const g of [6, 7, 8, 'mixed']) {
    for (const n of [10, 15, 20]) {
      const r = C.pick(p.key, g, n, Rng.mulberry32(n * 31 + String(g).length));
      const words = r.entries.map(e => e.word);
      if (!eq(words.length, n, `pick ${p.key} grade ${g} count ${n}: the count`)) continue;
      if (!eq(new Set(words).size, n, `pick ${p.key} grade ${g} count ${n}: no repeat`)) continue;
      if (!ok(words.every(w => C.lookup(w) && C.lookup(w).pattern === p.key), `pick ${p.key} grade ${g} count ${n}: all from the pattern`)) continue;
      if (g !== 'mixed') {
        const have = W.ROWS[p.key].filter(r => r[1] === g).length;
        if (!eq(words.filter(w => C.lookup(w).grade === g).length, Math.min(n, have), `pick ${p.key} grade ${g}: every word of the grade first`)) continue;
        eq(r.fromGrade, Math.min(n, have), `pick ${p.key} grade ${g}: fromGrade says so`);
        // the nearest grade fills next: grade 8 with 10 words takes 6 of grade 8 and 4 of grade 7
        if (g === 8 && n === 10) eq(words.filter(w => C.lookup(w).grade === 6).length, 0, `pick ${p.key} grade 8, 10 words: none from grade 6`);
      }
      ok(r.entries.every(e => e.word.substr(e.start, e.focus.length) === e.focus), `pick ${p.key} grade ${g} count ${n}: each focus at its start`);
    }
  }
}
eq([C.clampCount(3), C.clampCount(99), C.clampCount('x'), C.clampCount('12')], [10, 20, 15, 12], 'the count is held to 10..20');
eq(C.alphabetical([{ word: 'b' }, { word: 'C' }, { word: 'a' }]).map(e => e.word), ['a', 'b', 'C'], 'alphabetical ignores case');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
