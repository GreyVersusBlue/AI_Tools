// ft-core.test.mjs — FtCore and FtPassages (Tools/fluency-timing-sheet/), 092 Fluency Timing Sheet (E25).
//   node Tools/fluency-timing-sheet/test/ft-core.test.mjs   (npm run test:fluency-core)
// Pure Node, no browser, no port. The passage bank's shape and word counts (per grade and band, WE09), the running counts against
// hand-counted passages (a hyphen, a number, a line ending exactly on a count), the WCPM and accuracy
// numbers the spec names, the guards on bad input, and each rule against a broken copy of the module,
// which must fail it. Prints each passage's Flesch-Kincaid grade (CedgReadability) as a report: it is
// not enforced. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => fs.readFileSync(path.join(site, p), 'utf8');
const CORE = read('Tools/fluency-timing-sheet/ft-core.js');
const BANK = read('Tools/fluency-timing-sheet/ft-passages.js');
const READ = read('Tools/current-events-discussion-guide-generator/cedg-readability.js');

function load(mutate) {
  let src = CORE;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx); vm.runInContext(BANK, ctx); vm.runInContext(READ, ctx);
  return ctx;
}

// The spec's format example: 51 words, lines end 10, 20, 30, 40, 50, 51.
const KITE = 'Nia stood at the top of the hill with her new kite. The wind was strong, and the string pulled hard against her fingers. She ran three steps and let go. The kite jumped into the sky, rose past the treetops, and turned into a tiny red bird above the field.';
// Hand-counted: 22 words. "well-known" (2), "1850." (6) and "1,200" (9) are one word each; at 11 to a
// line the passage ends exactly on a line's count (11, 22), at 10 its lines end 10, 20 and 22.
const EDGE = 'The well-known bridge opened in 1850. It is 1,200 feet long, and about four hundred people walk across it every single morning.';

function check(ctx) {
  const { FtCore, FtPassages, CedgReadability } = ctx;
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

  // ---- the passage bank ----
  const all = FtPassages.all();
  eq(all.length, 20, 'twenty passages');
  eq(FtPassages.grades(), [6, 7, 8, 9, 11], 'grades() is 6, 7, 8 and the bands 9 (9-10) and 11 (11-12)');
  for (const g of [6, 7, 8, 9, 11]) eq(all.filter(p => p.grade === g).length, 4, `four passages for grade ${g}`);
  for (const g of [6, 7, 8, 9, 11]) {
    const kinds = all.filter(p => p.grade === g).map(p => p.kind);
    eq([kinds.filter(k => k === 'narrative').length, kinds.filter(k => k === 'informational').length], [2, 2], `grade ${g} has two narrative and two informational`);
  }
  eq(all.slice(0, 12).map(p => p.id), ['g6-lost-dog', 'g6-octopus', 'g6-garden', 'g6-bicycle', 'g7-river-crossing', 'g7-volcano',
    'g7-substitute', 'g7-sleep', 'g8-lighthouse', 'g8-printing-press', 'g8-debate', 'g8-coral'], 'the twelve grade 6-8 passages keep their ids and order');
  eq(new Set(all.map(p => p.id)).size, 20, 'ids are unique');
  for (const p of all) {
    ok(['narrative', 'informational'].includes(p.kind), `${p.id}: kind`);
    ok(typeof p.title === 'string' && p.title.length > 0, `${p.id}: title`);
    ok(p.id.startsWith('g' + p.grade + '-'), `${p.id}: the id names its grade`);
    const n = FtCore.count(p.text);
    // grades 6-8: 150 to 250 words; the 9-10 and 11-12 bands (WE09): 250 to 350
    const [lo, hi] = p.grade >= 9 ? [250, 350] : [150, 250];
    ok(n >= lo && n <= hi, `${p.id}: ${n} words, want ${lo} to ${hi}`);
    ok(/\.$/.test(p.text), `${p.id}: ends on a full stop`);
    ok((p.text.match(/"/g) || []).length % 2 === 0, `${p.id}: quotation marks balanced`);
    ok(!/\s{2}/.test(p.text), `${p.id}: no double spaces`);
    eq(FtPassages.byId(p.id), p, `${p.id}: byId returns the record`);
  }
  eq(FtPassages.byId('nope'), null, 'an unknown id is null');
  const one = FtPassages.all(); one[0].text = 'x'; ok(FtPassages.all()[0].text !== 'x', 'all() hands out copies');

  // ---- words and lines ----
  eq(FtCore.count(KITE), 51, 'the kite passage has 51 words');
  eq(FtCore.lines(KITE).map(l => l.end), [10, 20, 30, 40, 50, 51], 'the kite passage ends its lines at 10 ... 51 (default 10 a line)');
  eq(FtCore.lines(KITE, 10)[5].words, 1, 'the last line holds the one word left');
  eq(FtCore.lines(KITE, 10)[0].text, 'Nia stood at the top of the hill with her', 'the first line is its ten words');
  eq(FtCore.count(EDGE), 22, 'the edge passage: a hyphenated word and two numbers are one word each');
  eq(FtCore.lines(EDGE, 10).map(l => l.end), [10, 20, 22], 'the edge passage at 10 a line');
  eq(FtCore.lines(EDGE, 11).map(l => l.end), [11, 22], 'a line ending exactly on the last word makes no empty line');
  eq(FtCore.words(EDGE).slice(0, 6), ['The', 'well-known', 'bridge', 'opened', 'in', '1850.'], 'words keep their hyphens and punctuation');
  eq(FtCore.words(EDGE)[8], '1,200', 'a number with a comma is one word');
  eq(FtCore.count('  one\n two\tthree  '), 3, 'any whitespace separates words');
  eq(FtCore.count(''), 0, 'no text, no words'); eq(FtCore.count(null), 0, 'null is no words');
  eq(FtCore.lines('', 10), [], 'no text, no lines');
  eq(FtCore.lines(KITE, 8).map(l => l.end), [8, 16, 24, 32, 40, 48, 51], '8 a line');
  eq(FtCore.lines(KITE, 'x').length, 6, 'a nonsense words-per-line is the default 10');
  eq(FtCore.lines(KITE, 1)[0].words, 4, 'words per line is never under 4');
  eq(FtCore.lines(KITE, 99)[0].words, 20, 'words per line is never over 20');
  for (const p of all) {
    const ls = FtCore.lines(p.text, 10);
    eq(ls[ls.length - 1].end, FtCore.count(p.text), `${p.id}: the last running count is the word count`);
    eq(ls.map(l => l.text).join(' '), FtCore.words(p.text).join(' '), `${p.id}: the lines put back together are the passage`);
  }

  // ---- WCPM and accuracy ----
  eq(FtCore.wcpm(120, 4, 60), 116, 'wcpm(120, 4, 60)');
  eq(FtCore.wcpm(60, 3, 30), 114, 'wcpm(60, 3, 30)');
  eq(FtCore.accuracy(120, 4), 97, 'accuracy(120, 4) is 97 percent');
  eq(FtCore.wcpm('120', '4', '60'), 116, 'typed strings are read as numbers');
  eq(FtCore.wcpm(100, 0, 45), 133, 'wcpm rounds 133.33 down');
  eq(FtCore.wcpm(101, 0, 60), 101, 'no errors');
  eq(FtCore.wcpm(7, 0, 90), 5, 'wcpm rounds 4.67 up');
  eq(FtCore.accuracy(3, 3), 0, 'every word wrong is 0 percent');
  eq(FtCore.wcpm(10, 10, 60), 0, 'every word wrong is 0 wcpm');
  eq(FtCore.wcpm(50, 0, 300), 10, 'the longest timing, 300 seconds');
  eq(FtCore.wcpm(50, 0, 1), 3000, 'the shortest timing, 1 second');
  for (const [a, e, s, why] of [[0, 0, 60, 'no words'], [-5, 0, 60, 'negative words'], [10, -1, 60, 'negative errors'],
    [10, 11, 60, 'more errors than words'], [10, 0, 0, 'zero seconds'], [10, 0, -60, 'negative seconds'], [10, 0, 301, 'over 300 seconds'],
    [10.5, 0, 60, 'a fraction of a word'], [10, 0.5, 60, 'a fraction of an error'], [10, 0, 30.5, 'a fraction of a second'],
    ['', 0, 60, 'a blank stopping point'], [10, '', 60, 'blank errors'], [10, 0, '', 'blank seconds'], ['ten', 0, 60, 'words in a number box']]) {
    eq(FtCore.wcpm(a, e, s), null, `wcpm refuses ${why}`);
    ok(FtCore.clean(a, e, s).ok === false && FtCore.clean(a, e, s).why.length > 0, `clean says why it refuses ${why}`);
  }
  eq(FtCore.accuracy(0, 0), null, 'accuracy refuses no words');
  eq(FtCore.accuracy(4, 5), null, 'accuracy refuses more errors than words');
  eq(FtCore.clean(52, 0, 60, 51).ok, false, 'a stopping point past the end of the passage is refused');
  eq(FtCore.clean(51, 0, 60, 51).ok, true, 'the last word of the passage is a stopping point');
  eq(FtCore.explain(120, 4, 60), 'Words correct: 120 words attempted minus 4 errors is 116. Words correct per minute: 116 divided by 60 seconds, times 60, is 116. Accuracy: 116 divided by 120 is 97 percent.', 'the formula in words');
  ok(/1 error is/.test(FtCore.explain(10, 1, 60)), 'one error is singular');
  eq(FtCore.explain(0, 0, 60), '', 'no explanation for refused inputs');
  ok(!Object.keys(FtCore).some(k => /norm|bench|target|level/i.test(k)), 'no norms table and no benchmark verdict');

  return { bad, all, CedgReadability, FtCore };
}

const real = check(load());
if (real.bad.length) { real.bad.forEach(m => console.log('  FAIL ' + m)); console.log(`ft-core: ${real.bad.length} failure(s)`); process.exit(1); }

// Each rule against a broken copy: every mutant must fail at least one check.
const MUTANTS = [
  ['wcpm forgets the errors', s => s.replace('(c.attempted - c.errors) / c.seconds * 60', 'c.attempted / c.seconds * 60')],
  ['wcpm truncates instead of rounding', s => s.replace('Math.round((c.attempted - c.errors) / c.seconds', 'Math.floor((c.attempted - c.errors) / c.seconds')],
  ['accuracy is a fraction, not a percent', s => s.replace('/ c.attempted * 100)', '/ c.attempted)')],
  ['errors above the words are allowed', s => s.replace('if (e > a) return', 'if (false) return')],
  ['zero seconds is allowed', s => s.replace('s < MIN_SECONDS ||', 's < 0 ||')],
  ['words split on spaces only', s => s.replace("out = s.split(/\\s+/)", "out = s.split(' ')")],
  ['words split hyphens', s => s.replace("out = s.split(/\\s+/)", "out = s.split(/[\\s-]+/)")],
  ['running count is the line start', s => s.replace('end: i + chunk.length', 'end: i')],
  ['the stopping point may pass the end', s => s.replace('a > max) return', 'a > max + 1) return')],
];
let killed = 0;
for (const [name, fn] of MUTANTS) {
  const r = check(load(fn));
  if (r.bad.length) killed++; else console.log(`  FAIL a broken copy passed every check: ${name}`);
}
if (killed !== MUTANTS.length) { console.log(`ft-core: ${MUTANTS.length - killed} mutant(s) survived`); process.exit(1); }

console.log('Flesch-Kincaid grade of each passage (reported, not enforced):');
for (const p of real.all) console.log(`  grade ${p.grade}  ${p.kind.padEnd(13)} ${String(real.FtCore.count(p.text)).padStart(3)} words  FK ${real.CedgReadability.analyze(p.text).grade}  ${p.title}`);
console.log(`ft-core: all checks passed, ${MUTANTS.length} of ${MUTANTS.length} broken copies caught`);
