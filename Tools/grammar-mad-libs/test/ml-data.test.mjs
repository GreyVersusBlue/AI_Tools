// ml-data.test.mjs — 063's data file and the pure part of Play aloud (pure Node).
//
//   node Tools/grammar-mad-libs/test/ml-data.test.mjs
//
// Holds, without a browser:
//   - the stories and word banks that shipped before E12 are byte for byte what
//     they were (pinned by hash), and every tag any story uses has a bank and a
//     label;
//   - the seven E12 tags have the words the spec lists;
//   - every story (the seven that shipped and every one added later, with no
//     edit here) filled with every combination of the first and the last word of
//     each bank keeps its grammar rules: nothing left unfilled, no double space,
//     a capital letter where a sentence starts;
//   - the rules for a story added from E12 on: no a / an directly before a
//     blank, 100 to 150 words, at least 10 blanks, at least 4 of the new tags,
//     a conjunction only after a comma, a lower-case-bank tag never opening a
//     sentence;
//   - the frame rules (ml-data.js's header): every sentence with a blank, filled
//     with EVERY word of that blank's bank, one blank at a time;
//   - MlPlay: reading-order numbering, every hyphen of a tag name spaced, the
//     article, the printed blank labels, the key rows, the pieces of the reveal.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['ml-data.js', 'ml-play.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { MlData, MlPlay } = ctx;
const { TEMPLATES, WORD_BANK, TAG_LABELS } = MlData;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const sha = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);

console.log('Grammar Mad Libs: data and play logic');

/* ── 1. What shipped before E12 has not moved ─────────────────────────── */
const OLD_TAGS = ['noun', 'plural-noun', 'verb', 'verb-ed', 'adjective', 'adverb', 'place', 'name', 'number',
  'exclamation', 'color', 'animal', 'food', 'body-part', 'subject-area'];
const NEW_TAGS = ['preposition', 'conjunction', 'pronoun-subject', 'pronoun-object', 'verb-ing', 'verb-past', 'comparative'];
const OLD_TEMPLATES = 7;
eq(sha(TEMPLATES.slice(0, OLD_TEMPLATES)), 'fd248420f89e645d', 'the seven stories that shipped first are unchanged and in order');
eq(sha(OLD_TAGS.map(t => [t, WORD_BANK[t]])), '864c0813ac8c7d39', 'the 15 original word banks are unchanged');
eq(Object.keys(WORD_BANK).slice(0, 15), OLD_TAGS, 'the original 15 tags keep their order (the bank editor lists them in it)');
eq(Object.keys(WORD_BANK).slice(15), NEW_TAGS, 'the seven new tags are appended after them');
ok(TEMPLATES.length >= OLD_TEMPLATES, 'no story was removed');

/* ── 2. Tags, banks and labels agree ──────────────────────────────────── */
const tagsIn = text => [...text.matchAll(/\{([a-z-]+)\}/g)].map(m => m[1]);
for (const tag of Object.keys(WORD_BANK)) {
  ok(/^[a-z]+(-[a-z]+)?$/.test(tag), `tag "${tag}" is lower case with at most one hyphen`);
  const l = TAG_LABELS[tag];
  ok(l && typeof l.label === 'string' && l.label.length > 0, `tag "${tag}" has a label`);
  ok(l && typeof l.hint === 'string' && l.hint.length > 0, `tag "${tag}" has a hint`);
  const words = WORD_BANK[tag];
  ok(Array.isArray(words) && words.length >= 4, `tag "${tag}" has at least four words`);
  ok(new Set(words.map(w => w.toLowerCase())).size === words.length, `tag "${tag}" has no repeated word`);
  ok(words.every(w => typeof w === 'string' && w === w.trim() && w.length > 0), `tag "${tag}" words are trimmed text`);
  ok(words.every(w => !/[<>&{}"]/.test(w)), `tag "${tag}" words carry no markup or quote characters`);
}
eq(Object.keys(TAG_LABELS).sort(), Object.keys(WORD_BANK).sort(), 'TAG_LABELS names exactly the tags that have a bank');
TEMPLATES.forEach((t, i) => tagsIn(t.text).forEach(tag => ok(WORD_BANK[tag], `story ${i} (${t.name}) uses {${tag}}, which has a bank`)));

/* ── 3. The seven new tags ────────────────────────────────────────────── */
const SPEC = {
  preposition: ['under', 'beside', 'across', 'through', 'around', 'past', 'behind', 'beyond'],
  conjunction: ['because', 'although', 'while', 'since', 'unless', 'until', 'whenever', 'after'],
  'pronoun-subject': ['he', 'she', 'they', 'we'],
  'pronoun-object': ['him', 'her', 'them', 'us'],
  'verb-ing': ['building', 'racing', 'whispering', 'juggling', 'sketching', 'stomping', 'cheering', 'hiding'],
  'verb-past': ['ran', 'marched', 'spun', 'dashed', 'climbed', 'froze', 'hurried', 'swam'],
  comparative: ['taller', 'louder', 'sillier', 'faster', 'messier', 'more colorful', 'more mysterious', 'less ordinary']
};
for (const [tag, words] of Object.entries(SPEC)) eq(WORD_BANK[tag], words, `{${tag}} holds the spec's words`);
ok(WORD_BANK['verb-ing'].every(w => /ing$/.test(w)), 'every -ing verb ends in -ing');
ok(WORD_BANK.comparative.every(w => /(er|^more |^less )/.test(w)), 'every comparative is -er or more/less');

/* ── 4. Fill every story with every first/last combination ────────────── */
const bankFor = tag => WORD_BANK[tag];
const fill = (text, pick) => { let n = 0; return text.replace(/\{([a-z-]+)\}/g, (w, tag) => pick(tag, n++)); };
const sentenceStarts = filled => {
  const out = [];
  const re = /(^|[.!?]\s+)(\S)/g;
  let m;
  while ((m = re.exec(filled))) out.push(m[2]);
  return out;
};
function grammarProblems(filled) {
  const bad = [];
  if (/[{}]/.test(filled)) bad.push('an unfilled blank');
  if (/ {2,}/.test(filled)) bad.push('a double space');
  if (/\s[,.!?;:]/.test(filled)) bad.push('a space before punctuation');
  for (const c of sentenceStarts(filled)) if (/[a-z]/.test(c)) { bad.push('a sentence that starts with "' + c + '"'); break; }
  return bad;
}
/* The rules a story added from E12 on has to meet; the first seven pre-date them. */
function newStoryProblems(t) {
  const bad = [];
  const words = t.text.trim().split(/\s+/).length;
  const tags = tagsIn(t.text);
  if (/\b(a|an)\s+\{/i.test(t.text)) bad.push('a / an directly before a blank');
  if (words < 100 || words > 150) bad.push(`${words} words, not 100 to 150`);
  if (tags.length < 10) bad.push(`${tags.length} blanks, fewer than 10`);
  if (tags.filter(x => NEW_TAGS.includes(x)).length < 4) bad.push('fewer than 4 blanks of the new tags');
  if (/\{conjunction\}/.test(t.text) && /[^,]\s+\{conjunction\}/.test(t.text)) bad.push('a conjunction not after a comma');
  if (/(^|[.!?]["”]?\s+)\{(?:preposition|conjunction|pronoun-subject|pronoun-object|verb-ing|verb-past|comparative)\}/.test(t.text)) bad.push('a lower-case tag opening a sentence');
  if (/&[a-z#0-9]+;/i.test(t.text)) bad.push('an HTML entity');
  return bad;
}
/* What may surround a blank so that every word of its bank reads correctly.
   Each test looks at the story text; ml-data.js's header says why. */
const FRAME_RULES = [
  ['{verb-past} followed by something only some verbs take', /\{verb-past\}(?![.!?,"]| \{adverb\}| (and|while|until|as|when)\b)/],
  ['{verb-ing} with something that could be its object', /\{verb-ing\}(?![.!?,"]| \{adverb\}| (near|and)\b)/],
  ['{conjunction} not after a comma', /(?<!,)\s\{conjunction\}/],
  ['{conjunction} before a clause that is not a simple past event', /\{conjunction\}(?! the [a-z]+ ([a-z]+ed|went out)( over)?\.)/],
  ['{conjunction} after a main clause that does not go on', /(?:^|[.!?]"? )(?:(?!\b(kept|stayed|took turns)\b)[^.!?])*, \{conjunction\}/],
  ['{preposition} not between a verb of motion and "the"', /(?<!\b(walked|marched|flew)) \{preposition\}|\{preposition\}(?! the\b)/],
  ['{pronoun-subject} before a verb that has to agree', /\{pronoun-subject\} (was|were|is|are|am|has|have|does|do)\b/],
  ['{pronoun-object} in a sentence whose subject is I or we', /\b(I|[Ww]e)\b(?:(?![.!?]\s)[^\n])*?\{pronoun-object\}/],
  ['{comparative} not after was / looked', /(?<!\b(was|looked)) \{comparative\}/],
  ['{food} with no "the ..." before it', /(?<!(\bthe|\bbest|\{adjective\})) \{food\}/],
  ['{place} after an article', /\b([Tt]he|[Aa]n?|whole|our|my) \{place\}/]
];
const frameProblems = text => FRAME_RULES.filter(([, re]) => re.test(text)).map(([what]) => what);
/* the rule checkers catch what they are for */
ok(newStoryProblems({ name: 'x', text: 'A {adjective} day with {noun}.' }).some(p => /a \/ an/.test(p)), 'self-check: "A {adjective}" is caught');
ok(newStoryProblems({ name: 'x', text: 'We ran {conjunction} it rained.' }).some(p => /conjunction/.test(p)), 'self-check: a conjunction with no comma is caught');
ok(grammarProblems('it was loud.').length === 1 && grammarProblems('It was loud. The end.').length === 0, 'self-check: a lower-case sentence start is caught, a capital is not');
ok(grammarProblems('It was {noun}.').length === 1, 'self-check: an unfilled blank is caught');

for (const [bad, what] of [
  ['We {verb-past} to the front of the room.', 'verb-past'],
  ['They {verb-ing} the wall.', 'verb-ing'],
  ['It stopped {conjunction} it rained.', 'conjunction'],
  ['It stopped, {conjunction} the glue was still wet.', 'conjunction'],
  ['They left, {conjunction} the bell rang.', 'conjunction'],
  ['We found boxes {preposition} the room.', 'preposition'],
  ['Then {pronoun-subject} was late.', 'pronoun-subject'],
  ['I told {pronoun-object} the news.', 'pronoun-object'],
  ['It ran {comparative} than me.', 'comparative'],
  ['They serve {food} daily.', 'food'],
  ['We saw the {place} today.', 'place']
]) ok(frameProblems(bad).some(p => p.includes('{' + what + '}')), `self-check: "${bad}" breaks the {${what}} frame rule`);

let combos = 0, frames = 0;
TEMPLATES.forEach((t, i) => {
  const blanks = tagsIn(t.text);
  const k = blanks.length;
  ok(k >= 1, `story ${i} has a blank`);
  const firstLast = [0, 1].map(which => tag => { const b = bankFor(tag); return which ? b[b.length - 1] : b[0]; });
  let badCombo = null;
  for (let mask = 0; mask < (1 << k) && !badCombo; mask++) {
    const out = fill(t.text, (tag, n) => firstLast[(mask >> n) & 1](tag));
    combos++;
    const p = grammarProblems(out);
    if (p.length) badCombo = { mask, p, out };
  }
  ok(!badCombo, `story ${i} (${t.name}): all ${1 << k} first/last fills keep their grammar${badCombo ? ': ' + badCombo.p.join('; ') + ' in "' + badCombo.out.slice(0, 80) + '"' : ''}`);
  if (i >= OLD_TEMPLATES) {
    const p = newStoryProblems(t);
    ok(!p.length, `story ${i} (${t.name}) meets the new-story rules${p.length ? ': ' + p.join('; ') : ''}`);
    const f = frameProblems(t.text);
    ok(!f.length, `story ${i} (${t.name}) keeps the frame rules${f.length ? ': ' + f.join('; ') : ''}`);
  }
  /* every blank (not only a tag's first), with every word of its bank */
  blanks.forEach((tag, idx) => {
    for (const w of bankFor(tag)) {
      const out = fill(t.text, (tg, n) => (n === idx ? w : bankFor(tg)[0]));
      const p = grammarProblems(out);
      if (i >= OLD_TEMPLATES && /\b(a|an) $/i.test(t.text.split(/\{[a-z-]+\}/)[idx])) p.push('a / an before the word');
      frames++;
      if (p.length) ok(false, `story ${i}: "${w}" for {${tag}} (blank ${idx + 1}): ${p.join('; ')}`);
    }
  });
});
ok(combos > 0, `${combos} fills checked across ${TEMPLATES.length} stories`);
eq(TEMPLATES.length, 12, 'the seven first stories and the five middle-school ones');
console.log(`  ${combos} first/last fills, ${frames} frame-and-word fills`);

/* ── 5. MlPlay ────────────────────────────────────────────────────────── */
const sample = 'The {adjective} {noun} and {name} found a {noun}. "{exclamation}!"';
eq(MlPlay.blanks(sample).map(b => [b.n, b.tag]), [[1, 'adjective'], [2, 'noun'], [3, 'name'], [4, 'noun'], [5, 'exclamation']], 'blanks are numbered in reading order, a repeated tag is a new blank');
eq(MlPlay.blanks('').length, 0, 'no text, no blanks');
eq(MlPlay.blanks('No tags {Capital} {with space} {}').length, 0, 'only {lower-case-and-hyphen} counts as a blank');
eq(MlPlay.tagName('plural-noun'), 'plural noun', 'a hyphen becomes a space');
eq(MlPlay.tagName('a-b-c'), 'a b c', 'every hyphen becomes a space, not only the first');
eq(MlPlay.info('body-part'), { label: 'body part', hint: 'a part of the body' }, 'info reads TAG_LABELS');
eq(MlPlay.info('made-up-tag'), { label: 'made up tag', hint: '' }, 'a tag a teacher made up falls back to its spaced name');
eq(MlPlay.article('adjective'), 'an', 'an adjective');
eq(MlPlay.article('-ing verb'), 'an', 'an -ing verb');
eq(MlPlay.article('proper name'), 'a', 'a proper name');
eq(MlPlay.article('exclamation'), 'an', 'an exclamation');
eq(MlPlay.article('object pronoun'), 'an', 'an object pronoun');
eq(MlPlay.article('subject pronoun'), 'a', 'a subject pronoun');
for (const tag of Object.keys(TAG_LABELS)) {
  const p = MlPlay.prompt(3, 14, tag);
  ok(/^Give me an? [^ ]/.test(p.ask) && p.head === 'Blank 3 of 14' && p.hint === TAG_LABELS[tag].hint, `prompt for {${tag}}: "${p.head}: ${p.ask}"`);
}
eq(MlPlay.prompt(3, 14, 'preposition'), { head: 'Blank 3 of 14', ask: 'Give me a preposition', hint: 'shows where or which way, like under or past' }, 'the spec\'s example prompt');
eq(MlPlay.blankLabel(3, 'plural-noun', 'pos', false), 'plural noun', 'pos label, no key');
eq(MlPlay.blankLabel(3, 'plural-noun', 'pos', true), '3. plural noun', 'pos label with a key is numbered');
eq(MlPlay.blankLabel(3, 'plural-noun', 'number', false), '3', 'number label');
eq(MlPlay.blankLabel(3, 'plural-noun', 'number', true), '3', 'number label with a key');
eq(MlPlay.blankLabel(1, 'verb-ed', 'pos', false), 'past-tense verb', 'a printed blank carries the key\'s label, not the tag');
eq(MlPlay.blankLabel(1, 'name', 'pos', true), '1. proper name', 'and numbered with a key');
eq(MlPlay.blankName('verb-ed', 'We {verb-ed} and {verb-past}.'), 'past-tense verb (-ed)', 'a story with both past tags marks the -ed one');
eq(MlPlay.blankName('verb-past', 'We {verb-ed} and {verb-past}.'), 'past-tense verb', 'and not the other');
TEMPLATES.forEach((t, i) => {
  const b = MlPlay.blanks(t.text), rows = MlPlay.keyRows(t.text);
  eq(rows.map(r => r.n), b.map(x => x.n), `story ${i}: key numbers match blank numbers`);
  eq(rows.map(r => r.tag), tagsIn(t.text), `story ${i}: key rows are in blank order`);
  ok(rows.every(r => r.label && r.hint), `story ${i}: every key row has a label and a hint`);
});
/* fillText needs a real comparison, so do it without the helper above */
TEMPLATES.forEach((t, i) => {
  let n = 0;
  const want = t.text.replace(/\{[a-z-]+\}/g, () => 'w' + (++n));
  const words = Array.from({ length: n }, (_, j) => 'w' + (j + 1));
  eq(MlPlay.fillText(t.text, words), want, `story ${i}: fillText puts word n at blank n`);
  const pcs = MlPlay.pieces(t.text, words);
  eq(pcs.filter(p => p.blank).length, n, `story ${i}: pieces has one blank piece per blank`);
  eq(pcs.map(p => p.blank ? '{' + p.tag + '}' : p.text).join(''), t.text, `story ${i}: pieces put back is the story`);
});
eq(MlPlay.fillText('A {noun} {verb}.', ['cat']), 'A cat .', 'a missing word is empty, not "undefined"');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
