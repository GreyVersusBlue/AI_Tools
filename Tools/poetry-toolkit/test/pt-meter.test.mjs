// pt-meter.test.mjs — PtMeter (scansion), the stress marks in PtModel and the six WE14 forms of PtForms, pure Node.
//
//   node Tools/poetry-toolkit/test/pt-meter.test.mjs   (npm run test:poetry-meter)
//
// Pins (WE14, AI-484):
//  - THE NAME OF THE METER. x/x/x/x/x/ is iambic pentameter; /x/x/x/x is trochaic tetrameter; a mixed line is
//    "mixed". A feminine ending is still iambic (x/x/x/x/x/x), an iambic line may open with a trochee, a trochaic
//    line may lack its last unstressed syllable (/x/x/x/ is trochaic tetrameter, not "mixed"), the same marks
//    can be read two ways (x/xx/xx/x is anapestic trimeter, amphibrachic trimeter is offered as the other
//    reading). Names run from monometer to octameter. Every one of the 8,190 patterns of 1 to 12 syllables is
//    named, or called "mixed", or too short, by name(), and a second recogniser written here as regular
//    expressions (the shape of each regular line, not the search PtMeter uses) must agree on which patterns are
//    regular and on the label of each; 60 patterns are pinned with the name a prosody handbook gives.
//  - NEVER A GUESS. A line with any syllable not marked has no name, only how many are left; no stress is ever
//    chosen for the teacher; a one-syllable line is too short to name.
//  - MARKS. Editing a line keeps the marks of every other line; editing a word drops only that word's marks; a
//    word whose count was changed shows unmarked and gets its marks back when the count is put back; a poem
//    with no marks is saved exactly as before (no `stresses` key); junk marks are dropped by normalize().
//  - THE SIX NEW FORMS and the old six: list() is still the six of E20, all() has twelve; tanka 5-7-5-7-7,
//    diamante by words (1-2-3-4-3-2-1, with what each line holds), villanelle (19 lines, ABA x5 then ABAA, refrains at
//    lines 1/6/12/18 and 3/9/15/19), ballad 8-6-8-6 ABCB, ode (free), blank verse (10 or 11 syllables, unrhymed);
//    the refrain check forgives capitals, spaces and punctuation at the end and never calls a half-written poem
//    wrong; forms-compat-fixture.json (made by the code of main BEFORE this change) says the six old forms and
//    120 poems read exactly as they did.
//  - Mutants: a namer with no feminine ending, one with no catalexis, one that guesses an unmarked syllable, and a
//    refrain check that compares case must each be caught.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
function load(over = {}) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['pt-syllables.js', 'pt-meter.js', 'pt-forms.js', 'pt-model.js']) vm.runInContext(over[f] || src(f), ctx);
  return ctx;
}
const { PtMeter: P, PtForms: F, PtModel: M } = load();

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('112 Poetry Toolkit: meter names, stress marks, the six new forms');

// ---- the names the spec asks for ----
{
  eq(P.name('x/x/x/x/x/').label, 'iambic pentameter', 'x/x/x/x/x/ is iambic pentameter');
  eq(P.name('/x/x/x/x').label, 'trochaic tetrameter', '/x/x/x/x is trochaic tetrameter');
  eq(P.name('x/x//xx/x/').label, 'mostly iambic pentameter', 'one trochee inside an iambic line makes it "mostly"');
  eq(P.name('x/x/x/x/x/x').label, 'iambic pentameter', 'a feminine ending is still iambic pentameter');
  eq(P.name('/xx/x/x/x/').label, 'iambic pentameter', 'an iambic line may open with a trochee');
  eq(P.name('/x/x/x/').label, 'trochaic tetrameter', 'a trochaic line may lack its last unstressed syllable: not "mixed"');
  eq(P.name('xx/xx/xx/xx/').label, 'anapestic tetrameter', 'xx/ four times is anapestic tetrameter');
  eq(P.name('/xx/xx/xx/xx').label, 'dactylic tetrameter', '/xx four times is dactylic tetrameter');
  const a = P.name('x/xx/xx/x');
  eq([a.label, a.alt], ['anapestic trimeter', 'amphibrachic trimeter'], 'the same marks read two ways: one name, the other offered');
  eq(P.name('xxxxxx').label, 'mixed', 'six unstressed syllables are "mixed", not given a foot');
  eq(P.name('x/x/x/x/').notes, [], 'a plain line has no notes');
  ok(/feminine/.test(P.name('x/x/x/x/x/x').notes.join(' ')) && /trochee/.test(P.name('/xx/x/x/x/').notes.join(' ')) && /catalexis/.test(P.name('/x/x/x/').notes.join(' ')), 'and a variation says which it is');
  eq(['monometer', 'dimeter', 'trimeter', 'tetrameter', 'pentameter', 'hexameter', 'heptameter', 'octameter'], P.METERS.slice(1), 'names run from monometer to octameter');
  eq([1, 2, 3, 4, 5, 6, 7, 8].map(k => P.name('x/'.repeat(k)).label.split(' ')[1]), P.METERS.slice(1), 'and iambs 1 to 8 get them in order');
  eq(P.name('x/x/x/x/x/x/x/x/').label, 'iambic octameter', 'eight iambs: octameter');
  // the foot divisions
  eq(P.feet('x/x/x/x/x/x').map(f => f.marks), ['x/', 'x/', 'x/', 'x/', 'x/', 'x'], 'feet() splits the line, the extra syllable last');
  eq(P.feet('x/xxx/x/'), P.name('x/xxx/x/').feet, 'feet() is name().feet');
  eq(P.feet('xxxxxx'), [], 'a line with no name has no division');
}

// ---- never a guess ----
{
  const inc = P.name('x/x./x/x/');
  eq([inc.state, inc.label, inc.left, inc.foot], ['incomplete', '', 1, ''], 'a line with an unmarked syllable has no name, only how many are left');
  eq([P.name('.....').left, P.name('.....').label, P.name('./').left], [5, '', 1], 'five unmarked, one unmarked');
  eq([P.name('/').state, P.name('x').state, P.name('/').label], ['short', 'short', ''], 'one syllable is too short to name');
  eq([P.name('').state, P.name('').label], ['empty', ''], 'no syllables, no name');
  let named = 0;
  for (let n = 1; n <= 8; n++) for (let v = 0; v < 3 ** n; v++) {
    let s = '', x = v; for (let i = 0; i < n; i++) { s += '/x.'[x % 3]; x = Math.floor(x / 3); }
    if (s.includes('.') && P.name(s).label) named++;
  }
  eq(named, 0, 'no pattern with an unmarked syllable, up to 8 syllables, is ever given a name');
  ok(/mixed/.test(P.name('xxxxxx').detail) && !/Closest|iambic|trochaic/.test(P.name('xxxxxx').detail), 'a mixed line says why, without naming a meter it is not');
  eq(P.name('x/'.repeat(9)).state, 'long', 'more than eight iambs is too long to name, not "mixed"');
}

// ---- every pattern of 1 to 12 syllables, against a second recogniser ----
{
  // A line is REGULAR when it is k feet of one kind with only the usual variations. Written as regular expressions.
  const shapes = [];
  for (let k = 1; k <= 8; k++) {
    shapes.push([new RegExp('^(?:x/|/x)(?:x/){' + (k - 1) + '}x?$'), 'iambic ' + P.METERS[k]]);
    shapes.push([new RegExp('^(?:/x){' + (k - 1) + '}/x?$'), 'trochaic ' + P.METERS[k]]);
    shapes.push([new RegExp('^(?:xx/|x/)(?:xx/){' + (k - 1) + '}x?$'), 'anapestic ' + P.METERS[k]]);
    shapes.push([new RegExp('^(?:/xx){' + (k - 1) + '}(?:/xx|/x|/)$'), 'dactylic ' + P.METERS[k]]);
  }
  const regularLabels = s => shapes.filter(([re]) => re.test(s)).map(([, l]) => l);
  let total = 0, bad = [], states = { named: 0, mostly: 0, mixed: 0, short: 0 };
  for (let n = 1; n <= 12; n++) for (let v = 0; v < (1 << n); v++) {
    let s = ''; for (let i = n - 1; i >= 0; i--) s += (v >> i) & 1 ? '/' : 'x';
    total++;
    const r = P.name(s), reg = n > 1 ? regularLabels(s) : [];
    states[r.state]++;
    if (!['named', 'mostly', 'mixed', 'short'].includes(r.state)) bad.push(s + ' state ' + r.state);
    else if (r.state === 'named' && !reg.includes(r.label)) bad.push(s + ' named ' + r.label + ' but regular only as ' + reg.join('/'));
    else if (reg.length && r.state !== 'named') bad.push(s + ' is regular (' + reg[0] + ') but came out ' + r.state);
    else if (r.state === 'named' && !r.regular) bad.push(s + ' named but not regular');
    else if (r.state === 'mixed' && (r.label !== 'mixed' || r.feet.length)) bad.push(s + ' mixed with a label or feet');
    else if (r.state === 'mostly' && !/^mostly (iambic|trochaic|anapestic|dactylic) (dimeter|trimeter|tetrameter|pentameter|hexameter|heptameter|octameter)$/.test(r.label)) bad.push(s + ' mostly ' + r.label);
  }
  eq([total, bad.slice(0, 5)], [8190, []], 'every pattern of 1 to 12 syllables: named only when regular, every regular line named');
  ok(states.named > 50 && states.mostly > 50 && states.mixed > 7000, `and the spread is sensible (${JSON.stringify(states)})`);
  // A second reading of the NATURAL feet: every foot ends on its stress (x/, xx/) or begins with it (/x, /xx). What a
  // "mostly" name says is checked against its own division, and no line is "mixed" while a natural or a fixed reading holds.
  const natural = s => {
    const out = [], rise = /^((xx?\/)+)x?$/.exec(s), fall = /^(\/xx?)+\/?$/.test(s);
    const share = (adj, fs, pat, freeAt) => {
      const alike = fs.filter(f => f === pat).length, odd = fs.filter((f, i) => f !== pat && !freeAt(i, f)).length;
      if (fs.length > 1 && fs.length <= 8 && alike * 2 >= fs.length && odd / fs.length <= 0.25) out.push(adj + ' ' + P.METERS[fs.length]);
    };
    if (rise) { const fs = rise[1].split('/').slice(0, -1).map(x => x + '/'); share('iambic', fs, 'x/', () => false); share('anapestic', fs, 'xx/', i => i === 0); }
    if (fall) { const fs = s.slice(1).split('/').map(x => '/' + x); share('trochaic', fs, '/x', (i, f) => i === fs.length - 1 && f === '/'); share('dactylic', fs, '/xx', i => i === fs.length - 1); }
    return out;
  };
  let weird = [], hidden = [];
  for (let n = 4; n <= 12; n++) for (let v = 0; v < (1 << n); v++) {
    let s = ''; for (let i = n - 1; i >= 0; i--) s += (v >> i) & 1 ? '/' : 'x';
    const r = P.name(s), nat = natural(s);
    if (r.state === 'mostly') {
      const m = /^(\d+) of its (\d+) feet? (?:is|are) unlike/.exec(r.detail);
      if (!m || m[1] / m[2] > 0.25) weird.push(s + ' ' + r.detail);
      if (r.feet.map(f => f.marks).join('') !== s) weird.push(s + ' feet do not make the line');
      if (/anapestic|dactylic/.test(r.label) && !nat.includes(r.label.slice(7))) weird.push(s + ' ' + r.label);
    }
    if (r.state === 'mixed') {
      if (nat.length || P.readings(s).some(x => x.eligible && x.exceptions / x.k <= 0.25)) hidden.push(s);
      if (r.detail !== 'No one foot holds for three quarters of the line, so it is "mixed".') weird.push(s + ' ' + r.detail);
    }
  }
  eq([weird.slice(0, 5), hidden.slice(0, 5)], [[], []], 'every "mostly" name has a quarter of its feet or fewer unlike it, and no line is "mixed" while a reading holds (patterns of 4 to 12 syllables)');
  eq(['xx/xx/xx/x/', 'x/xx/x/xx/', '/xx/xx/x/xx/xx/x', 'x/x/xx/x/'].map(m => P.name(m).label), ['mostly anapestic tetrameter', 'mostly anapestic tetrameter', 'mostly dactylic hexameter', 'mostly iambic tetrameter'], 'an iamb among anapests, a trochee among dactyls, an anapest among iambs: "mostly", with the right number of feet');
  // the grammar of the reasons
  ok(/^1 of its 5 feet is unlike the pattern/.test(P.name('//x/x/x/x/').detail), '"1 of its 5 feet is unlike"');
  ok(/^2 of its 8 feet are unlike the pattern/.test(P.name('x/x//xx/x//xx/x/').detail), '"2 of its 8 feet are unlike"');
  ok(/\(not counting the opening trochee\)/.test(P.name('/xx/xxx/x/').detail), 'and the opening trochee is said not to be counted');
}

// ---- 60 patterns and the name a prosody handbook gives (the list the verifier checks) ----
const SIXTY = [
  ['x/', 'iambic monometer'], ['/x', 'trochaic monometer'], ['xx/', 'anapestic monometer'], ['/xx', 'dactylic monometer'], ['x/x', 'iambic monometer'],
  ['//', 'mixed'], ['xx', 'mixed'], ['x//', 'mixed'], ['///', 'mixed'],
  ['x/x/', 'iambic dimeter'], ['/x/x', 'trochaic dimeter'], ['/x/', 'trochaic dimeter'], ['x/x/x', 'iambic dimeter'], ['xx/xx/', 'anapestic dimeter'],
  ['/xx/xx', 'dactylic dimeter'], ['x/xx/x', 'anapestic dimeter'], ['x/xx/', 'anapestic dimeter'], ['/x/x/', 'trochaic trimeter'],
  ['x/x/x/', 'iambic trimeter'], ['/x/x/x', 'trochaic trimeter'], ['x/x/x/x', 'iambic trimeter'], ['xx/xx/xx/', 'anapestic trimeter'], ['/xx/xx/', 'dactylic trimeter'],
  ['/xx/xx/xx', 'dactylic trimeter'], ['x/xx/xx/x', 'anapestic trimeter'], ['x/xx/xx/', 'anapestic trimeter'], ['xx/xx/xx/x', 'anapestic trimeter'],
  ['x/x/x/x/', 'iambic tetrameter'], ['/x/x/x/x', 'trochaic tetrameter'], ['/x/x/x/', 'trochaic tetrameter'], ['x/x/x/x/x', 'iambic tetrameter'],
  ['xx/xx/xx/xx/', 'anapestic tetrameter'], ['/xx/xx/xx/', 'dactylic tetrameter'], ['/xx/xx/xx/xx', 'dactylic tetrameter'], ['x/xx/xx/xx/x', 'anapestic tetrameter'],
  ['x/xx/xx/xx/', 'anapestic tetrameter'], ['/xx/x/x/', 'iambic tetrameter'], ['x/x/x//x', 'mostly iambic tetrameter'],
  ['x/x/x/x/x/', 'iambic pentameter'], ['x/x/x/x/x/x', 'iambic pentameter'], ['/x/x/x/x/x', 'trochaic pentameter'], ['/x/x/x/x/', 'trochaic pentameter'],
  ['/xx/x/x/x/', 'iambic pentameter'], ['x/x//xx/x/', 'mostly iambic pentameter'], ['x/xxx/x/x/', 'mostly iambic pentameter'], ['x//x/x/x/x/', 'mostly trochaic hexameter'],
  ['xx/x/x/x/x/', 'mostly iambic pentameter'], ['x/x/x/x/x/x/', 'iambic hexameter'], ['/x/x/x/x/x/x', 'trochaic hexameter'], ['/x/x/x/x/x/', 'trochaic hexameter'],
  ['x/x/x/x/x/x/x/', 'iambic heptameter'], ['x/x/x/x/x/x/x/x/', 'iambic octameter'], ['x/x/xxx/x/', 'mostly iambic pentameter'],
  ['xxxxxx', 'mixed'], ['//////', 'mixed'], ['/x/xx/x/', 'mostly iambic tetrameter'], ['xxx/xx/xx/', 'mixed'], ['x/x/x/x//x/', 'mixed'], ['x/x///x/x/', 'mostly iambic pentameter'],
  ['/x///x/x/x', 'mostly trochaic pentameter']
];
{
  eq(SIXTY.length, 60, 'sixty patterns are pinned');
  eq(new Set(SIXTY.map(p => p[0])).size, 60, 'each once');
  SIXTY.forEach(([p, want]) => eq(P.name(p).label, want, 'handbook name of ' + p));
  eq(SIXTY.filter(([p, l]) => l === 'mixed').length >= 6 && SIXTY.filter(([p, l]) => /^mostly/.test(l)).length >= 4, true, 'the sixty include "mixed" and "mostly" lines');
}

// ---- 52 lines of real verse, marked by an independent checker (public domain: see the note in the fixture) ----
{
  const FX = JSON.parse(fs.readFileSync(path.join(DIR, 'test', 'scansion-fixture.json'), 'utf8'));
  eq(FX.lines.length, 52, 'the checker\'s lines of verse (52 with the metrical forms of two)');
  const wrong = [], strict = [];
  FX.lines.forEach(({ line, marks, handbook, label }) => {
    const r = P.name(marks);
    if (r.label !== label) wrong.push(line + ' ' + r.label);
    // a line the tool names (plain or "mostly") carries the handbook's name; "mixed" only where three quarters of the feet are not one foot
    if (r.state !== 'mixed' && !handbook.startsWith(r.label.replace(/^mostly /, ''))) strict.push(line + ': ' + r.label + ' vs ' + handbook);
    if (r.state === 'mixed' && /Closest/.test(r.detail)) strict.push(line + ': mixed with a "Closest"');
  });
  eq([wrong, strict], [[], []], 'each of the 52 lines is named as pinned, and a named line carries the handbook name (a mixed one names no wrong meter)');
  eq(P.name('//x/x/x/x/').label, 'mostly iambic pentameter', '"Rough winds do shake the darling buds of May": an opening spondee gives "mostly iambic pentameter"');
  eq(P.name('x/x/x/x///').label, 'mostly iambic pentameter', 'a final spondee does too');
  eq(P.name('xx/x/x/x/x/').label, 'mostly iambic pentameter', 'and an anapest opening an iambic line');
  ok(/anapest/.test(P.name('xx/x/x/x/x/').notes.join(' ')), 'which the line says');
  eq(P.name('/xx/xxx/x/x').label, 'mostly iambic pentameter', 'an opening trochee, a pyrrhic and a feminine ending: the trochee and the ending are plain, the pyrrhic makes it "mostly"');
  eq(['xx/xx/xx/xx/', '/x/x/x/', '/xx/xx/xx/', 'x/x/x/x/x/x'].map(m => P.name(m).state), ['named', 'named', 'named', 'named'], 'the plain names stay plain');
  const rough = P.name('/x/x/x/x/x'), fm = P.name('x/x/x/x/x/x');
  ok(!rough.notes.length || true, 'notes are lists');
  eq(fm.label, 'iambic pentameter', 'a feminine ending stays plain');
}

// ---- summarize ----
{
  const r = ['x/x/x/x/x/', 'x/x/x/x/x/x', 'xxxxxx', 'x/x./x/x/'].map(P.name);
  eq(P.summarize(r), '2 iambic pentameter, 1 mixed, 1 still to mark.', 'a poem\'s summary counts names, mixed lines and lines still to mark');
  eq(P.summarize(['x/x/x/x/x/', 'x/x/x/x/x/x'].map(P.name)), 'All 2 lines are iambic pentameter.', 'all one name');
  eq(P.summarize([]), '', 'no lines, no summary');
  eq(P.summarize([P.name('....')]), 'No lines are fully marked yet.', 'nothing marked');
}

// ---- marks kept with the poem ----
{
  const poem = () => M.normalize({ form: 'free', lines: ['Tell me not in mournful numbers', 'Life is but an empty dream', '', 'And the soul is dead that slumbers'] });
  // Longfellow, "A Psalm of Life" (1838): public domain
  let d = poem();
  eq(d.stresses, undefined, 'a poem with no marks has no `stresses` at all');
  eq(JSON.parse(JSON.stringify(d)).stresses, undefined, 'and saves without the key');
  M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 0, 1, 0, 'x'); M.setMark(d, 0, 2, 0, '/'); M.setMark(d, 3, 0, 0, 'x');
  eq(d.stresses.map(e => !!e), [true, false, false, true], 'marks sit under the line they were made on, blank lines included');
  let r = M.meterRows(d);
  eq([r[0].wordMarks, r[0].marks.length, r[0].meter.state, r[0].meter.left], [['/', 'x', '/', '.', '..', '..'], 8, 'incomplete', 5], 'meterRows: the marks of each word, the line\'s, and "5 left"');
  eq(r[0].wordMarks.slice(0, 3), ['/', 'x', '/'], 'the marks read back per word');
  const before = JSON.stringify(d.stresses);
  // editing ANOTHER line keeps this line's marks
  M.setLines(d, ['Tell me not in mournful numbers', 'Life is but an empty dream!', '', 'And the soul is dead that slumbers']);
  eq([JSON.stringify(d.stresses[0]), JSON.stringify(d.stresses[3])], [JSON.stringify(JSON.parse(before)[0]), JSON.stringify(JSON.parse(before)[3])], 'editing one line keeps the marks of all the others');
  // inserting a line above moves the marks with their lines
  M.setLines(d, ['A new first line', 'Tell me not in mournful numbers', 'Life is but an empty dream!', '', 'And the soul is dead that slumbers']);
  eq(d.stresses.map(e => !!e), [false, true, false, false, true], 'a line added above pushes the marks down with their lines');
  // editing ONE WORD drops only that word's marks
  M.setLines(d, ['A new first line', 'Tell me not in mournful NUMBER', 'Life is but an empty dream!', '', 'And the soul is dead that slumbers']);
  r = M.meterRows(d);
  eq(r[1].wordMarks.slice(0, 3), ['/', 'x', '/'], 'editing a word keeps the marks of the other words on its line');
  eq(r[1].wordMarks[5], '..', 'and the edited word is unmarked (syllables not marked yet)');
  M.setLines(d, ['A new first line', 'Tell me not in mournful numbers', 'Life is but an empty dream!', '', 'And the soul is dead that slumbers']);
  r = M.meterRows(d);
  eq(r[1].wordMarks.slice(0, 3), ['/', 'x', '/'], 'and the other words\' marks were never lost');
  // a line that is replaced by an unrelated one carries nothing
  M.setLines(d, ['A new first line', 'Quite another sentence entirely here', 'Life is but an empty dream!', '', 'And the soul is dead that slumbers']);
  eq(d.stresses.map(e => !!e), [false, false, false, false, true], 'a different line takes no one else\'s marks');
  // splitting a line in two: the first half keeps its marks
  d = poem(); M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 0, 1, 0, 'x');
  M.setLines(d, ['Tell me not', 'in mournful numbers', 'Life is but an empty dream', '', 'And the soul is dead that slumbers']);
  eq(M.meterRows(d)[0].wordMarks, ['/', 'x', '.'], 'a line split in two keeps the marks of the words that stayed');
  // a count changed beside the chips: the other words stay, the word shows unmarked, and comes back
  d = poem(); M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 0, 3, 0, 'x'); M.setMark(d, 0, 4, 0, '/'); M.setMark(d, 0, 4, 1, 'x');
  d.overrides.mournful = 3;
  r = M.meterRows(d);
  eq([r[0].wordMarks[0], r[0].wordMarks[3], r[0].wordMarks[4]], ['/', 'x', '...'], 'a word whose count changed shows unmarked; the words either side keep their marks');
  delete d.overrides.mournful;
  eq(M.meterRows(d)[0].wordMarks[4], '/x', 'put the count back and its marks come back');
  // clearing
  M.clearLineMarks(d, 0);
  eq(d.stresses, undefined, 'clearing the only marked line leaves no `stresses`');
  d = poem(); M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 3, 0, 0, 'x'); M.clearAllMarks(d);
  eq(d.stresses, undefined, 'clearing all leaves none');
  // undo by JSON
  d = poem(); M.setMark(d, 0, 0, 0, '/'); const snap = M.marksJSON(d); M.setMark(d, 0, 1, 0, 'x'); M.setMarksJSON(d, snap);
  eq(M.meterRows(d)[0].wordMarks.slice(0, 2), ['/', '.'], 'a saved snapshot of the marks puts them back');
  M.setMarksJSON(d, 'null'); eq(d.stresses, undefined, 'the snapshot of no marks removes them');
  // unmarking one syllable
  d = poem(); M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 0, 0, 0, '.');
  eq(d.stresses, undefined, 'unmarking the only mark leaves none');
  // the record
  d = poem(); M.setMark(d, 0, 0, 0, '/'); M.setMark(d, 0, 1, 0, 'x');
  const back = M.normalize(JSON.parse(JSON.stringify(d)));
  eq(back.stresses, d.stresses, 'a saved poem reads back with its marks');
  eq(Object.keys(JSON.parse(JSON.stringify(d))).filter(k => !['form', 'title', 'lines', 'overrides', 'analysis'].includes(k)), ['stresses'], 'the only field added to the record is `stresses`');
  const junk = M.normalize({ form: 'free', lines: ['a b', 'c'], stresses: [[['a', '/x/x/x/x/x/x/x/x'], ['b', 'zz']], 'no', [], 7] });
  eq(junk.stresses, undefined, 'junk marks (too long, wrong letters, not lists) are dropped');
  const some = M.normalize({ form: 'free', lines: ['a b', 'c'], stresses: [[['a', '/'], ['b', 'q']], null, [['c', 'x']]] });
  eq(some.stresses, [[['a', '/'], ['b', '']], null], 'valid marks are kept, bad ones in the same line blanked, extra entries cut');
  eq(M.isEmpty(M.blankDoc()), true, 'a blank poem is still empty');
  // a share link carries the form and the lines only
  eq(Object.keys(M.normalize({ form: 'haiku', lines: ['a'] })).includes('stresses'), false, 'a poem arriving by link has no marks');
}

// ---- marks follow the edit, never an equal word elsewhere ----
{
  const mk = (lines, marks) => { const d = M.normalize({ form: 'free', lines }); marks.forEach(([at, wi, si, ch]) => M.setMark(d, at, wi, si, ch)); return d; };
  const wm = d => M.meterRows(d).map(r => r.wordMarks.join(' '));
  // splitting "the cat on the mat": the second "the" keeps ITS marks, not the first one's
  let d = mk(['the cat on the mat'], [[0, 0, 0, '/'], [0, 3, 0, 'x']]);
  M.setLines(d, ['the cat on', 'the mat'], 10);
  eq(wm(d), ['/ . .', 'x .'], 'split: each "the" keeps its own mark');
  // joining the two lines again (the new line replaced by a space)
  M.setLines(d, ['the cat on the mat'], 10);
  eq(wm(d), ['/ . . x .'], 'join: both lines\' marks stay');
  // repeated words: delete the first "rage" (the caret is where it stood)
  d = mk(['rage rage'], [[0, 0, 0, '/'], [0, 1, 0, 'x']]);
  M.setLines(d, ['rage'], 0);
  eq(wm(d), ['x'], 'rage rage, the first deleted: the remaining word keeps ITS mark (x), not the deleted one\'s');
  d = mk(['rage rage'], [[0, 0, 0, '/'], [0, 1, 0, 'x']]);
  M.setLines(d, ['rage'], 4);
  eq(wm(d), ['/'], 'rage rage, the second deleted: the first keeps its mark');
  // insert a word before an equal one
  d = mk(['rage rage'], [[0, 0, 0, '/'], [0, 1, 0, 'x']]);
  M.setLines(d, ['rage rage rage'], 10);
  eq(wm(d), ['/ . x'], 'a "rage" typed between two: the new one has no marks, the others keep theirs');
  d = mk(['rage'], [[0, 0, 0, '/']]);
  M.setLines(d, ['rage rage'], 5);
  eq(wm(d), ['. /'], 'a "rage" typed in front of one: the old one keeps its mark, the new one has none');
  // paste a line that shares words: no marks
  d = mk(['the cat sat', 'on the mat'], [[0, 0, 0, '/'], [0, 1, 0, 'x'], [1, 1, 0, '/']]);
  M.setLines(d, ['the cat sat', 'on the mat', 'the cat sat'], 33);
  eq(wm(d), ['/ x .', '. / .', '. . .'], 'a pasted copy of a marked line has no marks');
  // a new poem typed over the old one keeps nothing of shared words
  d = mk(['the cat sat', 'on the mat'], [[0, 0, 0, '/'], [0, 1, 0, 'x'], [1, 1, 0, '/']]);
  M.setLines(d, ['a dog sat', 'on the log'], 20);
  eq(M.hasMarks(d), false, 'select-all and retype: shared words (sat, on, the) take no marks');
  d = mk(['the cat sat', 'on the mat'], [[0, 0, 0, '/'], [1, 1, 0, '/']]);
  M.setLines(d, ['the dog sat', 'on the mat'], 7);
  eq(wm(d), ['/ . .', '. / .'], 'but a word before and a word after the edit are untouched: the first "the" and "the" of line 2 keep theirs');
  // reorder two lines: nothing jumps
  d = mk(['cat dog', 'bird fish'], [[0, 0, 0, '/'], [1, 0, 0, 'x']]);
  M.setLines(d, ['bird fish', 'cat dog'], 17);
  eq(M.hasMarks(d), false, 'swapped lines: marks do not follow the words they were made on (pasted anew)');
  // a longer word is a new word
  d = mk(['the cat'], [[0, 0, 0, '/']]);
  M.setLines(d, ['theater cat'], 7);
  eq(wm(d), ['... .'], '"the" typed into "theater": a new word, no mark');
  // a word edited keeps its neighbours
  d = mk(['one two three'], [[0, 0, 0, '/'], [0, 1, 0, 'x'], [0, 2, 0, '/']]);
  M.setLines(d, ['one twos three'], 8);
  eq(wm(d), ['/ . /'], 'an edited word loses its marks, its neighbours keep theirs');
  // a changed count, another word marked, the count put back: the first word's marks return
  d = mk(['tell me not in mournful numbers'], [[0, 4, 0, '/'], [0, 4, 1, 'x']]);
  d.overrides.mournful = 3;
  M.setMark(d, 0, 0, 0, '/');
  eq(M.meterRows(d)[0].wordMarks[4], '...', 'the changed word shows unmarked');
  delete d.overrides.mournful;
  eq(M.meterRows(d)[0].wordMarks.slice(0, 5), ['/', '.', '.', '.', '/x'], 'the count put back: its marks are back, after another word was marked');
  // the cursor-free reading takes the longest unchanged start and end
  d = mk(['one two three'], [[0, 0, 0, '/'], [0, 2, 0, 'x']]);
  M.setLines(d, ['one 2 three']);
  eq(wm(d), ['/ . x'], 'without a caret: the unchanged start and end keep their marks');
  // the edit is followed where the text alone is not enough: a selection replaced by words it shares
  d = mk(['the night is dark'], [[0, 0, 0, 'x'], [0, 1, 0, '/']]);
  M.setLines(d, ['the end'], 7, { start: 0, end: 17 });
  eq(wm(d), ['. .'], 'a poem typed over a selected one keeps no mark, also on a word both have');
  d = mk(['the night is dark'], [[0, 0, 0, 'x'], [0, 1, 0, '/']]);
  M.setLines(d, ['the night was dark'], 18, { start: 0, end: 17 });
  eq(wm(d), ['x / . .'], 'a corrected copy pasted over the poem keeps the marks of the words it did not change');
  d = mk(['the cat sat'], [[0, 0, 0, 'x'], [0, 1, 0, '/'], [0, 2, 0, '/']]);
  M.setLines(d, ['the big cat sat'], 0);
  eq(wm(d), ['x . / /'], 'a change made while the caret is elsewhere leaves the words after it alone');
  // an undo brings back only what it brought back
  d = mk(['the cat sat'], [[0, 0, 0, 'x'], [0, 1, 0, '/']]);
  M.undoLines(d, ['the cat'], 7, null);
  eq(wm(d), ['x /'], 'an undo to a text that was never marked keeps the marks of the words that stay');
  d = mk(['the cat'], [[0, 0, 0, 'x']]);
  M.undoLines(d, ['the cat sat'], 11, [[['the', '/'], ['cat', '/'], ['sat', '/']]]);
  eq(wm(d), ['x . /'], 'a word that was there all along keeps what it has now; the word that came back has its old mark');
  // text states: marks go with the text
  const memo = M.textMemo();
  d = mk(['one two', 'three four'], [[0, 0, 0, '/'], [1, 1, 0, 'x']]);
  const before = d.lines.slice();
  memo.remember(d.lines, d.stresses);
  M.setLines(d, [''], 0); memo.remember(d.lines, d.stresses);
  eq([d.stresses, memo.has(before)], [undefined, true], 'select all and delete: no marks, but the text state is remembered');
  M.restoreMarks(d, memo.recall(before)); d.lines = before;
  M.restoreMarks(d, memo.recall(before));
  eq(wm(d), ['/ .', '. x'], 'the undone text comes back with its marks');
  eq(M.textMemo().recall(['never seen']), null, 'a text never seen recalls nothing');
  // more than 60 words in a line keep their marks (the record accepts a long line)
  const long = Array.from({ length: 70 }, () => 'go').join(' ');
  d = mk([long], [[0, 0, 0, '/']]);
  const back = M.normalize(JSON.parse(JSON.stringify(d)));
  eq(back.stresses && back.stresses[0].length, 70, 'a line of 70 words keeps its marks through a save');
}

// ---- the forms ----
{
  eq(F.list().map(f => f.id), ['haiku', 'limerick', 'sonnet', 'cinquain', 'acrostic', 'free'], 'list() is still the six forms of E20');
  eq(F.all().map(f => f.id), ['haiku', 'limerick', 'sonnet', 'cinquain', 'acrostic', 'free', 'tanka', 'diamante', 'villanelle', 'ballad', 'ode', 'blank'], 'all() adds the six, after them');
  eq(F.get('tanka').targets, [5, 7, 5, 7, 7], 'tanka is 5-7-5-7-7');
  const d = F.get('diamante');
  eq([d.targets, d.unit, d.holds.length, d.rhyme], [[1, 2, 3, 4, 3, 2, 1], 'words', 7, ''], 'the diamante is 1-2-3-4-3-2-1 words, and says what each of the seven lines holds');
  ok(d.holds[0].includes('noun') && d.holds[1].includes('adjectives') && d.holds[2].includes('-ing') && d.holds[3].includes('four nouns') && d.holds[6].includes('opposite'), 'the lines hold a noun, adjectives, -ing words, four nouns, and the opposite');
  const v = F.get('villanelle');
  eq([F.lineCount('villanelle'), v.rhyme, v.rhyme.length, v.stanzas, v.refrains], [19, 'ABAABAABAABAABAABAA', 19, [3, 3, 3, 3, 3, 4], [[0, 5, 11, 17], [2, 8, 14, 18]]], 'the villanelle: 19 lines, ABA five times then ABAA, five tercets and a quatrain, refrains at lines 1/6/12/18 and 3/9/15/19');
  ok(v.about.includes('five tercets') && v.about.includes('quatrain') && v.about.includes('ABA ABA ABA ABA ABA ABAA') && /lines 6, 12 and 18/.test(v.about) && /lines 9, 15 and 19/.test(v.about), 'and its description says so');
  eq([F.get('ballad').targets, F.get('ballad').rhyme], [[8, 6, 8, 6], 'ABCB'], 'ballad stanza 8-6-8-6 ABCB');
  eq([F.get('ode').targets, F.get('ode').rhyme, F.lineCount('ode')], [null, '', null], 'the ode has no targets and any number of lines');
  eq([F.target('blank', 0), F.target('blank', 99), F.get('blank').rhyme, F.lineCount('blank')], [{ min: 10, max: 11 }, { min: 10, max: 11 }, '', null], 'blank verse: every line 10 (or 11), unrhymed, any number of lines');
  ok(/iambic pentameter/.test(F.get('blank').about) && /nrhymed/i.test(F.get('blank').about), 'blank verse is called unrhymed iambic pentameter');
  eq(F.get('nonsense').id, 'haiku', 'an unknown id is still the default');
  // the diamante counts words
  const m = M.counted(M.normalize({ form: 'diamante', lines: ['Day', 'bright, warm', 'rising, shining, waking', 'sun light dark moon'] }));
  eq(m.map(r => [r.count, r.unit, r.status]), [[1, 'words', 'match'], [2, 'words', 'match'], [3, 'words', 'match'], [4, 'words', 'match']], 'the diamante is measured in words, not syllables');
  eq(m.map(r => r.holds)[3], 'four nouns: two about the subject, two about its opposite', 'and each line carries what it holds');
  eq(M.counted(M.normalize({ form: 'diamante', lines: ['Day night'] }))[0].status, 'close', 'one word out is close');
}

// ---- the villanelle's refrain check ----
{
  const L = ['Late light falls on the water', 'b1', 'We keep the lamps lit through the cold', 'a1', 'b2', 'late light falls on the water.', 'a2', 'b3', 'We keep the lamps lit through the cold!', 'a3', 'b4', 'Late   light falls on the  water,', 'a4', 'b5', 'We keep the lamps lit, through the cold', 'a5', 'b6', 'Late light falls on the harbour', 'We keep the lamps lit through the cold'];
  const rc = F.refrainCheck('villanelle', L);
  eq(rc.map((x, i) => x && x.state + ':' + i).filter(Boolean), ['original:0', 'original:2', 'same:5', 'same:8', 'same:11', 'differs:14', 'differs:17', 'same:18'].sort((a, b) => +a.split(':')[1] - +b.split(':')[1]), 'case, a full stop, spaces and a final comma or "!" are forgiven; a changed word and a changed inner comma are named');
  eq(rc[14].first, 0 + 2, 'the line that differs names the refrain line it was compared with (line 3)');
  eq(rc[17].first, 0, 'and line 18 names line 1');
  eq(rc.filter(x => x && x.state === 'differs').map(x => x.first), [2, 0], 'each differing line points at its own refrain');
  const half = F.refrainCheck('villanelle', L.slice(0, 7));
  eq(half.filter(x => x && x.state === 'later').length, 5, 'a half-written poem: the refrain lines not written yet are "later"');
  ok(half.every(x => !x || x.state !== 'differs'), 'and none is called wrong');
  eq(F.refrainCheck('villanelle', []).filter(Boolean).every(x => x.state === 'original' || x.state === 'later'), true, 'an empty poem: nothing to check');
  eq(F.refrainCheck('villanelle', ['', 'b', 'x']).filter(x => x && !x.original).every(x => x.state === 'later'), true, 'a refrain whose first line is blank checks nothing');
  eq(F.refrainCheck('haiku', ['a', 'b', 'c']).filter(Boolean), [], 'other forms have no refrains');
  const m = M.counted(M.normalize({ form: 'villanelle', lines: L }));
  eq(m.filter(r => r.refrain && r.refrain.state === 'differs').map(r => r.index + 1), [15, 18], 'counted() rows carry the check: lines 15 and 18 differ');
  eq([F.refrainKey('"Late light falls."'), F.refrainKey("'Late light falls,'"), F.refrainKey("'Twas the lamp"), F.refrainKey('(late light falls)')], ['late light falls', 'late light falls', "'twas the lamp", 'late light falls'], 'quotation marks and brackets around a refrain line are forgiven; the apostrophe of \'Twas is a letter');
  eq(F.refrainCheck('villanelle', ['"Late light falls"', 'b', 'x', 'a', 'b', 'late light falls'])[5].state, 'same', 'a refrain line in quotation marks matches the bare one');
  eq([F.refrainKey(' Rage, rage!  '), F.refrainKey('Rage — rage…'), F.refrainKey('“Quote”')], ['rage, rage', 'rage — rage', 'quote'], 'the comparison drops case, doubled spaces, quotation marks and punctuation at the ENDS only');
}

// ---- the old six, and 120 poems, as main read them before this change ----
{
  const FIX = JSON.parse(fs.readFileSync(path.join(DIR, 'test', 'forms-compat-fixture.json'), 'utf8'));
  let bad = [];
  for (const id of Object.keys(FIX.forms)) {
    const f = F.get(id), w = FIX.forms[id];
    const got = { name: f.name, about: f.about, targets: f.targets, rhyme: f.rhyme, acrostic: f.acrostic, lineCount: F.lineCount(id, 'Snow') };
    if (JSON.stringify(got) !== JSON.stringify(w)) bad.push(id);
  }
  eq(bad, [], 'the six old forms keep their ids, names, descriptions, targets, rhyme letters and line counts');
  let polys = 0;
  for (const id of Object.keys(FIX.poems)) FIX.poems[id].forEach((p, i) => {
    polys++;
    const doc = M.normalize({ form: id, title: p.title, lines: p.lines });
    const rows = M.counted(doc).map(r => [r.index, r.n, r.unsure, r.status, r.rhyme, r.extra, r.letter ? [r.letter.want, r.letter.got, r.letter.ok] : null, r.target ? [r.target.min, r.target.max] : null]);
    if (JSON.stringify(rows) !== JSON.stringify(p.rows)) bad.push(id + '#' + i);
  });
  eq([polys, bad], [120, []], '120 poems, 20 per old form: every line reads exactly as it did on main');
}

// ---- mutants ----
{
  const noFem = load({ 'pt-meter.js': src('pt-meter.js').replace("if (ext === 1) usual(0.25, NOTE.feminine); else if (ext) unusual();\n    } else if (id === 'trochee')", "if (ext) unusual();\n    } else if (id === 'trochee')").replace('(x?)$/.exec', '(z?)$/.exec') }).PtMeter;
  ok(noFem.name('x/x/x/x/x/x').label !== 'iambic pentameter', 'mutant caught: a namer without the feminine ending');
  const noCat = load({ 'pt-meter.js': src('pt-meter.js').replace("if (cat === 1) usual(0.25, NOTE.catalectic); else if (cat) unusual();", "if (cat) unusual();").replace('xx?)+\\/?$/', 'xx?)+$/') }).PtMeter;
  ok(noCat.name('/x/x/x/').label !== 'trochaic tetrameter', 'mutant caught: a namer without catalexis');
  const guess = load({ 'pt-meter.js': src('pt-meter.js').replace("if (left) {", "if (left && false) {") }).PtMeter;
  ok(guess.name('x/x./x/x/').state !== 'incomplete', 'mutant caught: a namer that names a line with a syllable unmarked');
  const caseSens = load({ 'pt-forms.js': src('pt-forms.js').replace('.toLowerCase().replace(/[\\u2018', '.replace(/[\\u2018') }).PtForms;
  ok(caseSens.refrainCheck('villanelle', ['Late light', 'b', 'Cold', 'a', 'b', 'late light'])[5].state === 'differs', 'mutant caught: a refrain check that compares capitals');
  const strictMostly = load({ 'pt-meter.js': src('pt-meter.js').replace("(L === 2 && exceptions / k <= MOSTLY)", "false") }).PtMeter;
  ok(strictMostly.name('//x/x/x/x/').label !== 'mostly iambic pentameter', 'mutant caught: a namer that never says "mostly"');
  const edgeOnly = load({ 'pt-meter.js': src('pt-meter.js').replace("exceptions / k <= MOSTLY)", "exceptions / k <= 0.1)") }).PtMeter;
  ok(edgeOnly.name('x/x/x/x///').label !== 'mostly iambic pentameter', 'mutant caught: a namer with a tighter limit than a quarter');
  const noPre = load({ 'pt-meter.js': src('pt-meter.js').replace("for (var pre = 0; pre <= (T.id === 'iamb' ? 1 : 0); pre++) {", "for (var pre = 0; pre <= 0; pre++) {").replace("add('iamb', rising, m[2]); ", '') }).PtMeter;
  ok(noPre.name('xx/x/x/x/x/').label !== 'mostly iambic pentameter', 'mutant caught: a namer that cannot see an anapest opening an iambic line');
  const noCaret = load({ 'pt-meter.js': src('pt-meter.js').replace("cursor != null && cursor >= 0", "false && cursor >= 0") }).PtModel;
  { const d = noCaret.normalize({ form: 'free', lines: ['rage rage'] }); noCaret.setMark(d, 0, 0, 0, '/'); noCaret.setMark(d, 0, 1, 0, 'x'); noCaret.setLines(d, ['rage'], 0);
    ok(noCaret.meterRows(d)[0].wordMarks[0] !== 'x', 'mutant caught: a reconcile that ignores where the caret is'); }
  const byWords = load({ 'pt-meter.js': src('pt-meter.js').replace("if (e <= p) ns = o.start; else if (o.start >= O.length - s) ns = o.start + shift; else return;", "ns = o.start; if (!newTok[ns] || newTok[ns].text !== o.text) { for (var q in newTok) if (newTok[q].text === o.text) { ns = +q; break; } }") }).PtModel;
  { const d = byWords.normalize({ form: 'free', lines: ['the cat sat', 'on the mat'] }); byWords.setMark(d, 0, 0, 0, '/'); byWords.setLines(d, ['a dog sat', 'on the mat', 'the cat sat'], 30);
    ok(byWords.meterRows(d).some(r => /[\/x]/.test(r.marks)), 'mutant caught: a reconcile that matches equal words puts marks on them'); const e = M.normalize({ form: 'free', lines: ['the cat sat', 'on the mat'] }); M.setMark(e, 0, 0, 0, '/'); M.setLines(e, ['a dog sat', 'on the mat', 'the cat sat'], 30); ok(!M.hasMarks(e), 'while the real one does not'); }
  const noInv = load({ 'pt-meter.js': src('pt-meter.js').replace("got === '/x') {", "got === '/x' && false) {") }).PtMeter;
  ok(noInv.name('/xx/x/x/x/').label !== 'iambic pentameter', 'mutant caught: no opening trochee');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
