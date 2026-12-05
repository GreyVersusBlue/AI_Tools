// cer-paragraph.test.mjs — CerStems and CerParagraph of 111 CER / Argument Paragraph Builder (E16), pure Node.
//
//   node Tools/cer-paragraph-builder/test/cer-paragraph.test.mjs   (npm run test:cer-paragraph-core)
//
// Pins: 25 stems, five per part, no stem twice, each starting with a capital and ending " ..." with exactly one
// blank; the two openers for a second and third piece of evidence; the six boxes in order and four colour
// families with four different border styles; sentence() joins a stem and the text (lower-casing the first
// letter except "I", an all-capitals word or a quote), capitalises with no stem, puts a source in brackets
// before the end mark and adds a full stop when there is none; build() keeps the order claim, evidence,
// reasoning, counterclaim, rebuttal with 0, 1, 2 and 3 pieces of evidence, numbers the pieces only when there
// are two or more, opens the later pieces with "Also," and "In addition," only when the first has a stem, and
// skips empty parts; normalize() drops unknown fields, cuts evidence to three, turns numbers into strings and
// refuses a stem not in the list; the sample says it is made up and builds six sentences. Mutants: the stem
// checks are run against broken copies of the list, and each must be caught.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'cer-stems.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'cer-model.js'), 'utf8'), ctx);
const { CerStems: S, CerParagraph: P } = ctx;
const plain = v => JSON.parse(JSON.stringify(v));

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const KINDS = ['claim', 'evidence', 'reasoning', 'counterclaim', 'rebuttal'];
/* Every rule on a stem table; returns the problems (empty = clean). */
function problems(stems) {
  const out = [];
  const seen = new Set();
  if (Object.keys(stems).sort().join() !== [...KINDS].sort().join()) out.push('kinds ' + Object.keys(stems));
  for (const k of KINDS) {
    const list = stems[k] || [];
    if (list.length !== 5) out.push(k + ' has ' + list.length);
    for (const t of list) {
      if (typeof t !== 'string') { out.push('not text'); continue; }
      if (!/^[A-Z]/.test(t)) out.push('no capital: ' + t);
      if (!/ \.\.\.$/.test(t)) out.push('no " ..." ending: ' + t);
      if ((t.match(/\.\.\./g) || []).length !== 1) out.push('not one blank: ' + t);
      if (/\s{2}/.test(t)) out.push('double space: ' + t);
      if (seen.has(t.toLowerCase())) out.push('twice: ' + t);
      seen.add(t.toLowerCase());
    }
  }
  return out;
}

console.log('111 CER / Argument Paragraph Builder: stems, sentence(), build(), normalize(), the sample');

// ---- the stems ----
eq(problems(plain(S.STEMS)), [], 'the 25 stems keep every rule');
eq(KINDS.reduce((n, k) => n + S.STEMS[k].length, 0), 25, 'there are 25 stems');
eq(plain(S.STEM_KINDS), KINDS, 'the five stem kinds, in order');
eq(plain(S.MORE_EVIDENCE), ['Also, ...', 'In addition, ...'], 'two openers for a second and third piece of evidence');
eq(S.PARTS.map(p => p.key), ['question', 'claim', 'evidence', 'reasoning', 'counterclaim', 'rebuttal'], 'the six boxes in order');
eq(S.PARTS.map(p => p.group), ['', 'claim', 'evidence', 'reasoning', 'counter', 'counter'], 'their colour families');
eq(new Set(S.GROUPS.map(g => g.border)).size, 4, 'four families, four different border styles');
eq(S.GROUPS.map(g => g.border), ['solid', 'double', 'dashed', 'dotted'], 'solid, double, dashed, dotted');
ok(S.PARTS.every(p => p.label && p.hint && /\.$/.test(p.hint)), 'every box has a label and a hint sentence');
ok(S.isStem('claim', 'I argue that ...') && !S.isStem('claim', 'However, ...') && !S.isStem('nope', 'x'), 'isStem checks the kind');

// mutants: each broken copy must be caught
const mutants = [
  ['a sixth claim stem', s => s.claim.push('I think that ...')],
  ['a missing rebuttal stem', s => s.rebuttal.pop()],
  ['a stem without the blank', s => { s.evidence[0] = 'For example'; }],
  ['a stem with two blanks', s => { s.reasoning[0] = 'This shows that ... because ...'; }],
  ['a stem in lower case', s => { s.claim[0] = 'my claim is that ...'; }],
  ['a stem used twice', s => { s.counterclaim[1] = s.counterclaim[0]; }],
  ['a stem ending "…" (one character)', s => { s.rebuttal[0] = 'However, …'; }],
  ['a missing kind', s => { delete s.rebuttal; }],
];
for (const [what, breakIt] of mutants) {
  const s = plain(S.STEMS); breakIt(s);
  ok(problems(s).length > 0, 'mutant caught: ' + what);
}

// ---- sentence() ----
eq(P.sentence('My claim is that ...', 'Our school day should start later.'), 'My claim is that our school day should start later.', 'a stem and the text, first letter lowered');
eq(P.sentence('I believe that ...', 'I need more sleep'), 'I believe that I need more sleep.', '"I" stays a capital, and a full stop is added');
eq(P.sentence('For example, ...', 'NASA reported a record.'), 'For example, NASA reported a record.', 'an all-capitals word stays');
eq(P.sentence('According to the text, ...', 'Dr. Lee says sleep matters.'), 'According to the text, Dr. Lee says sleep matters.', 'a title with a full stop stays');
eq(P.sentence('For example, ...', "Maya's class voted."), "For example, Maya's class voted.", 'a possessive name stays');
eq(P.sentence('The data show that ...', 'New York schools start later.'), 'The data show that New York schools start later.', 'two capital words in a row stay');
eq(P.sentence('My claim is that ...', 'Recess should be longer.'), 'My claim is that recess should be longer.', 'a common noun is lowered');
eq(P.sentence('This means that ...', "I'm right."), "This means that I'm right.", "I'm stays");
eq(P.sentence('According to the text, ...', '"We have to try," she said.'), 'According to the text, "We have to try," she said.', 'a quote stays as typed');
eq(P.sentence('', 'our school day should start later'), 'Our school day should start later.', 'no stem: a capital and a full stop');
eq(P.sentence('', 'Is it fair?'), 'Is it fair?', 'a question mark is kept');
eq(P.sentence('For example, ...', 'Eighty-four students were tired.', 'class survey'), 'For example, eighty-four students were tired (class survey).', 'a source goes in brackets before the full stop');
eq(P.sentence('', 'Most were tired', 'survey'), 'Most were tired (survey).', 'a source with no end mark gets one after it');
eq(P.sentence('However, ...', '   practices   could be\nshorter.  '), 'However, practices could be shorter.', 'spaces and line breaks are tidied');
eq(P.sentence('However, ...', '   '), '', 'empty text makes no sentence');
eq(P.sentence('Critics may say that ...', 'it said "no."'), 'Critics may say that it said "no."', 'an end mark inside a closing quote counts');

// ---- build(): order, with 0, 1, 2 and 3 pieces of evidence ----
const base = () => ({ name: 'x', question: 'Should we?', claim: 'We should.', reasoning: 'It helps.', counterclaim: 'it costs money.', rebuttal: 'the savings are bigger.',
  evidence: [], stems: { claim: 'I argue that ...', evidence: 'For example, ...', reasoning: 'This matters because ...', counterclaim: 'Some people might argue that ...', rebuttal: 'However, ...' } });
const ev = n => Array.from({ length: n }, (_, i) => ({ text: 'Fact ' + (i + 1) + ' is true.', source: '' }));
const shape = r => r.parts.map(p => [p.kind, p.group, p.label]);
for (const n of [0, 1, 2, 3]) {
  const r = P.build({ ...base(), evidence: ev(n) });
  const evLabels = n === 1 ? [['evidence', 'evidence', 'Evidence']] : Array.from({ length: n }, (_, i) => ['evidence', 'evidence', 'Evidence ' + (i + 1)]);
  eq(shape(r), [['claim', 'claim', 'Claim'], ...evLabels, ['reasoning', 'reasoning', 'Reasoning'], ['counterclaim', 'counter', 'Counterclaim'], ['rebuttal', 'counter', 'Rebuttal']],
    `with ${n} piece${n === 1 ? '' : 's'} of evidence: the parts in order, numbered only when there are two or more`);
  eq(r.text, r.parts.map(p => p.sentence).join(' '), `with ${n}: the text is the sentences joined`);
}
const r3 = P.build({ ...base(), evidence: ev(3) });
eq(r3.parts.filter(p => p.kind === 'evidence').map(p => p.sentence), ['For example, fact 1 is true.', 'Also, fact 2 is true.', 'In addition, fact 3 is true.'], 'the later pieces open with "Also," and "In addition,"');
const noStem = base(); noStem.stems.evidence = '';
eq(P.build({ ...noStem, evidence: ev(2) }).parts.filter(p => p.kind === 'evidence').map(p => p.sentence), ['Fact 1 is true.', 'Fact 2 is true.'], 'with no evidence stem, no openers either');
eq(P.build({ ...base(), evidence: [{ text: '', source: 'x' }, { text: 'Only this.', source: '' }] }).parts.filter(p => p.kind === 'evidence').map(p => [p.label, p.sentence]), [['Evidence', 'For example, only this.']], 'an empty piece is skipped, and the next takes the first stem');
eq(P.build({ ...base(), evidence: ev(1), reasoning: '', counterclaim: ' ' }).parts.map(p => p.kind), ['claim', 'evidence', 'rebuttal'], 'empty parts are skipped');
eq(plain(P.build(P.blankDoc('x'))), { parts: [], text: '' }, 'a blank paragraph builds nothing');
eq(P.build({ ...base(), evidence: ev(1) }).parts[0].sentence, 'I argue that we should.', 'the claim with its stem');
eq(P.build({ ...base(), evidence: ev(1) }).parts.at(-2).sentence, 'Some people might argue that it costs money.', 'the counterclaim with its stem');
eq(P.build({ ...base(), evidence: ev(1), stems: { claim: 'not a stem ...' } }).parts[0].sentence, 'We should.', 'a stem not in the list is dropped');

// ---- normalize() and blankDoc() ----
const n = P.normalize({ name: 'n', question: 7, claim: 'c', extra: 'gone', evidence: ['as text', { text: 't', source: 's', x: 1 }, {}, { text: 'fourth' }],
  stems: { claim: 'I argue that ...', evidence: '<b>bad</b> ...', reasoning: 5 } }, 'Kept');
eq([n.name, n.question, n.claim, 'extra' in n], ['Kept', '7', 'c', false], 'the name given wins, a number becomes text, an unknown field is dropped');
eq(plain(n.evidence), [{ text: 'as text', source: '' }, { text: 't', source: 's' }, { text: '', source: '' }], 'evidence is cut to three, and a bare string is read as text');
eq(plain(n.stems), { claim: 'I argue that ...', evidence: '', reasoning: '', counterclaim: '', rebuttal: '' }, 'a stem not in the list becomes "(no stem)"');
eq(plain(P.normalize(null, 'z')), plain(P.blankDoc('z')), 'junk becomes a blank paragraph');
const b = P.blankDoc('');
eq([b.name, b.evidence.length, b.stems.claim, b.stems.rebuttal], ['New paragraph', 1, 'My claim is that ...', 'However, ...'], 'a new paragraph has one evidence box and the first stem of each part');
ok(P.isEmpty(b) && !P.isEmpty({ ...b, question: 'q' }) && !P.isEmpty({ ...b, evidence: [{ text: '', source: 's' }] }) && P.isEmpty({ ...b, stems: { claim: '' } }), 'isEmpty: stems alone do not count, a question or a source does');
eq(P.normalize({ claim: 'x'.repeat(5000) }).claim.length, 1500, 'a long text is cut');

// ---- the sample ----
const s = P.sample();
ok(/made up/.test(s.name) && /made-up/.test(s.question), 'the sample says it is made up, in its name and its question');
eq(P.build(s).parts.map(p => p.label), ['Claim', 'Evidence 1', 'Evidence 2', 'Reasoning', 'Counterclaim', 'Rebuttal'], 'the sample builds six sentences in order');
ok(KINDS.every(k => S.isStem(k, s.stems[k])), 'its stems are all in the list');
ok(P.build(s).parts.every(p => !/\b(\w+) \1\b/i.test(p.sentence)), 'no sentence of the sample repeats a word (a stem doubled by the text)');
ok(!P.isEmpty(s), 'and it is not empty');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
