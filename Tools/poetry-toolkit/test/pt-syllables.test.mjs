// pt-syllables.test.mjs — PtSyllables, PtForms and PtModel of 112 Poetry Toolkit (E20), pure Node.
//
//   node Tools/poetry-toolkit/test/pt-syllables.test.mjs   (npm run test:poetry-syllables)
//
// Pins: the counter scores at least 95% on test/syllable-fixture.json (313 words, counts from the CMU
// Pronouncing Dictionary) and every word it misses is one it calls unsure (AMBIGUOUS); poem 2, create 2,
// beautiful 3; an EXCEPTIONS entry agrees with the fixture wherever both name a word; an unsure word and a
// digit come back unsure, a line with one is unsure, an override decides a word everywhere in the line and is
// not unsure; hyphenated words count as their parts. The forms: haiku 5-7-5, the limerick's ranges and AABBA,
// the sonnet's fourteen 10s and ABABCDCDEFEFGG, cinquain 2-4-6-8-2; status() is match inside a target, close
// one out, off further, none with no target; the acrostic checks first letters against the title. The model:
// normalize() keeps known forms, at most 60 lines, overrides of 0..12 under clean keys, the seven TPCASTT
// steps and nothing else; counted() skips blank lines, flags an extra line, and the sample counts 5-7-5 with
// one unsure word. Mutants: a counter that ignores the exceptions, one that never says unsure and a status
// that has no "close" must each be caught.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
function load(sylSrc = src('pt-syllables.js'), formsSrc = src('pt-forms.js')) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(sylSrc, ctx);
  vm.runInContext(formsSrc, ctx);
  vm.runInContext(src('pt-model.js'), ctx);
  return ctx;
}
const { PtSyllables: S, PtForms: F, PtModel: M } = load();
const FIX = JSON.parse(fs.readFileSync(path.join(DIR, 'test', 'syllable-fixture.json'), 'utf8'));

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* The fixture's score: a hit is a count CMU gives for the word (any of its pronunciations). */
function score(Syl) {
  let hit = 0; const misses = [];
  for (const e of FIX.words) {
    const want = [e.n, ...(e.alts || [])];
    const r = Syl.count(e.word);
    if (want.includes(r.n)) hit++; else misses.push({ word: e.word, got: r.n, want, unsure: r.unsure });
  }
  return { hit, total: FIX.words.length, pct: hit / FIX.words.length * 100, misses };
}

console.log('112 Poetry Toolkit: the syllable counter against the fixture, the forms, the record');

// ---- the fixture ----
{
  ok(FIX.words.length >= 200, `the fixture has at least 200 words (${FIX.words.length})`);
  ok(/CMU Pronouncing Dictionary/.test(FIX.source), 'the fixture names its dictionary');
  eq(new Set(FIX.words.map(e => e.word)).size, FIX.words.length, 'no word twice in the fixture');
  ok(FIX.words.every(e => /^[a-z]+$/.test(e.word) && Number.isInteger(e.n) && e.n >= 1), 'every fixture entry is a lower-case word with a whole count');
  const s = score(S);
  ok(s.pct >= 95, `the counter scores at least 95% on the fixture (${s.hit}/${s.total}, ${s.pct.toFixed(1)}%)`);
  const unexplained = s.misses.filter(m => !S.isAmbiguous(m.word) && !S.EXCEPTIONS.includes(m.word));
  eq(unexplained.map(m => m.word), [], 'every miss is a word in AMBIGUOUS or EXCEPTIONS');
  ok(s.misses.every(m => m.unsure), 'and the page marks every miss "?"');
  console.log(`  fixture: ${s.hit}/${s.total} (${s.pct.toFixed(1)}%); misses: ${s.misses.map(m => `${m.word} ${m.got} (CMU ${m.want.join('/')})`).join(', ') || 'none'}`);
  const byWord = Object.fromEntries(FIX.words.map(e => [e.word, [e.n, ...(e.alts || [])]]));
  const disagree = S.EXCEPTIONS.filter(w => byWord[w] && !byWord[w].includes(S.count(w).n));
  eq(disagree, [], 'an EXCEPTIONS entry agrees with the fixture wherever both name a word');
}

// ---- known words ----
{
  eq([S.count('poem').n, S.count('create').n, S.count('beautiful').n], [2, 2, 3], 'poem 2, create 2, beautiful 3');
  eq(['table', 'tables', 'little', 'settled', 'jumped', 'wanted', 'boxes', 'hopes', 'going', 'carrying', 'lovely', 'something', 'unique', 'rhythm']
    .map(w => S.count(w).n), [2, 2, 2, 2, 1, 2, 2, 1, 2, 3, 2, 2, 2, 2], 'the rule handles -le, -ed, -es, a vowel before -ing, a silent e inside a compound, -que and -thm');
  eq(S.count('fire'), { n: 1, unsure: true }, 'fire is counted 1 and unsure');
  eq(S.count('hour').unsure, true, 'hour is unsure');
  eq(S.count('every').unsure, true, 'every is unsure');
  eq(S.count('evening'), { n: 2, unsure: true }, 'evening is counted 2 and unsure');
  eq(S.count('admired').unsure, true, 'an -ire word not in the list is unsure by its ending');
  eq(S.alternatives('fire'), [1, 2], 'and the page can say what else it might be');
  eq(S.count('2026'), { n: 1, unsure: true }, 'a number in digits is unsure');
  eq(S.count('---'), { n: 0, unsure: false }, 'something with no letters is no word');
  eq(S.count("Don't").n, 1, 'an apostrophe is dropped');
  eq(S.count('ideas').n, 3, 'a plural of an exception uses the exception');
}

// ---- lines ----
{
  const l = S.countLine('Late autumn evening');
  eq([l.n, l.unsure, l.words.map(w => [w.text, w.n, w.unsure])], [5, true, [['Late', 1, false], ['autumn', 2, false], ['evening', 2, true]]], 'a line: its words, its total and "about"');
  const o = S.countLine('Evening, evening light', { evening: 3 });
  eq([o.n, o.unsure, o.words.map(w => w.set)], [7, false, [true, true, false]], 'an override decides every use of the word in the line and is not unsure');
  eq(S.countLine('a well-known road').words.map(w => [w.text, w.n]), [['a', 1], ['well-known', 2], ['road', 1]], 'a hyphenated word is one word counted as its parts');
  eq(S.splitWords('  "Hello," she said — twice!  '), ['Hello', 'she', 'said', 'twice'], 'punctuation is not a word');
}

// ---- forms ----
{
  eq(F.list().map(f => f.id), ['haiku', 'limerick', 'sonnet', 'cinquain', 'acrostic', 'free'], 'six forms, in order');
  eq([0, 1, 2, 3].map(i => F.target('haiku', i)), [{ min: 5, max: 5 }, { min: 7, max: 7 }, { min: 5, max: 5 }, null], 'haiku is 5-7-5 and nothing after');
  eq([0, 2, 4].map(i => F.targetText(F.target('limerick', i))), ['7 to 10', '5 to 7', '7 to 10'], 'the limerick\'s long and short lines are ranges');
  eq([0, 1, 2, 3, 4].map(i => F.rhymeLetter('limerick', i)).join(''), 'AABBA', 'the limerick rhymes AABBA');
  eq([F.lineCount('sonnet'), F.target('sonnet', 13), Array.from({ length: 14 }, (_, i) => F.rhymeLetter('sonnet', i)).join('')],
    [14, { min: 10, max: 10 }, 'ABABCDCDEFEFGG'], 'the sonnet is fourteen lines of 10 rhyming ABABCDCDEFEFGG');
  eq(F.get('cinquain').targets, [2, 4, 6, 8, 2], 'the cinquain is 2-4-6-8-2');
  const t5 = F.target('haiku', 0), tr = F.target('limerick', 0);
  eq([3, 4, 5, 6, 7].map(n => F.status(t5, n)), ['off', 'close', 'match', 'close', 'off'], 'status: match on the target, close one out, off further');
  eq([5, 6, 7, 10, 11, 12].map(n => F.status(tr, n)), ['off', 'close', 'match', 'match', 'close', 'off'], 'and against a range');
  eq(F.status(null, 9), 'none', 'no target, no status');
  eq([F.target('free', 0), F.rhymeLetter('free', 0), F.lineCount('free')], [null, '', null], 'free verse has no targets and any number of lines');
  eq([F.lineCount('acrostic', 'Sun!'), F.letterCheck('Sun', 0, '"Slowly rising'), F.letterCheck('Sun', 1, 'over the hill'), F.letterCheck('Sun', 3, 'extra')],
    [3, { want: 'S', got: 'S', ok: true }, { want: 'U', got: 'O', ok: false }, null], 'the acrostic checks first letters against the title');
  eq(F.get('nonsense').id, 'haiku', 'an unknown form is the default');
}

// ---- the record ----
{
  const d = M.normalize({ form: 'sonnet', title: 7, lines: Array.from({ length: 80 }, (_, i) => 'line ' + i), overrides: { 'Fire!': 2, hour: 'x', ok: 99, every: 2.4 },
    analysis: { theme: 'A theme', shift: 5, extra: 'dropped' }, extra: true });
  eq([d.form, d.title, d.lines.length, d.overrides], ['sonnet', '7', 60, { fire: 2, every: 2 }], 'normalize: a known form, text as text, 60 lines at most, overrides of 0..12 under clean keys');
  eq(Object.keys(d.analysis), ['title', 'paraphrase', 'connotation', 'attitude', 'shift', 'titleAgain', 'theme'], 'the seven TPCASTT steps, in order');
  eq([d.analysis.theme, d.analysis.shift, 'extra' in d, 'extra' in d.analysis], ['A theme', '5', false, false], 'and nothing else');
  eq(M.normalize({ form: 'odd' }).form, 'haiku', 'an unknown form becomes the default');
  eq(M.normalize(null), M.blankDoc(), 'junk becomes a blank poem');
  eq(M.normalize({ lines: 'one\ntwo' }).lines, ['one', 'two'], 'lines may arrive as one string');
  ok(M.STEPS.every(s => s.ask.length > 20 && /[.?]$/.test(s.ask)), 'each TPCASTT step has a one-sentence prompt');
  eq(M.STEPS.map(s => s.letter).join(''), 'TPCASTT', 'and the steps spell TPCASTT');

  const c = M.counted(M.normalize({ form: 'haiku', lines: ['', 'An old silent pond', '', 'a frog jumps in', 'splash! silence again', 'one more'] }));
  eq(c.map(r => [r.index, r.at, r.n, r.status, r.extra]), [[0, 1, 5, 'match', false], [1, 3, 4, 'off', false], [2, 4, 5, 'match', false], [3, 5, 2, 'none', true]],
    'counted(): blank lines are stanza breaks, each line gets its target and status, a fourth haiku line is extra');
  const s = M.sample();
  const sc = M.counted(s);
  eq([s.form, sc.map(r => r.n), sc.map(r => r.status), sc.filter(r => r.unsure).length], ['haiku', [5, 7, 5], ['match', 'match', 'match'], 1], 'the sample is a 5-7-5 haiku with one unsure line');
  ok(M.STEPS.every(st => s.analysis[st.key].trim()), 'and a model answer for every TPCASTT step');
  ok(M.isEmpty(M.blankDoc()) && !M.isEmpty(s), 'isEmpty knows a blank poem from the sample');
}

// ---- mutants: the checks above must catch these ----
{
  const noEx = load(src('pt-syllables.js').replace('var ex = entry(EXCEPTIONS, w);', 'var ex = undefined;')).PtSyllables;
  ok(score(noEx).pct < 95, 'mutant caught: a counter without its exceptions falls under 95%');
  const neverUnsure = load(src('pt-syllables.js').replace('if (amb) return { n: amb[0], unsure: true };', 'if (amb) return { n: amb[0], unsure: false };')).PtSyllables;
  ok(score(neverUnsure).misses.some(m => !m.unsure), 'mutant caught: a counter that never says unsure leaves a miss unmarked');
  const noClose = load(undefined, src('pt-forms.js').replace("if (n === t.min - 1 || n === t.max + 1) return 'close';", '')).PtForms;
  ok(noClose.status(noClose.target('haiku', 0), 6) !== 'close', 'mutant caught: a status with no "close"');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
