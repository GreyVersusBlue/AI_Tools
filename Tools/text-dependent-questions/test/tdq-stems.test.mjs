// tdq-stems.test.mjs — the stems and the rules of 161 Text-Dependent Question Builder (WE02).
//   node Tools/text-dependent-questions/test/tdq-stems.test.mjs   (npm run test:tdq-stems)
// Pins: every skill x depth x kind that exists has 4 stems, 2 per band; the pairs that do not exist (argument
// with literature, character with informational) are exactly those two; slots are valid and never at the start;
// no duplicate; no yes/no stem without "how do you know"; informational never speaks of characters or plot,
// literature never of a claim; ids unique; the slot rules (title, names, possessives, titles ending in ? or !,
// a 120-character title); generate() never repeats, never touches the list, spreads over the choices.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = { console }; ctx.globalThis = ctx; ctx.window = undefined; vm.createContext(ctx);
for (const f of ['tdq-stems.js', 'tdq-core.js']) vm.runInContext(fs.readFileSync(path.join(here, '..', f), 'utf8'), ctx);
const S = ctx.TdqStems, C = ctx.TdqCore;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- the grid
const KINDS = ['literature', 'informational'], DEPTHS = S.DEPTHS.map(d => d.key);
const missingPairs = [];
for (const sk of S.SKILLS) for (const k of KINDS) {
  const has = sk.kinds.includes(k);
  for (const d of DEPTHS) {
    const cell = S.STEMS.filter(s => s.skill === sk.key && s.kind === k && s.depth === d);
    if (has) {
      ok(cell.length >= 4, `${sk.key} ${d} ${k} has ${cell.length} stems`);
      for (const b of ['6-8', '9-12']) ok(cell.filter(s => s.band === b).length >= 2, `${sk.key} ${d} ${k} ${b} has at least 2`);
    } else eq(cell.length, 0, `${sk.key} ${d} ${k} has no stems and is not offered`);
  }
  if (!has) missingPairs.push(sk.key + ':' + k);
}
eq(missingPairs.sort(), ['argument:literature', 'character:informational'], 'the pairs with no stems');
eq(S.pairs().length, 9 * 2 - 2, 'pairs() lists 16 pairs');
eq(S.skillsFor('literature').map(s => s.key).includes('argument'), false, 'literature is not offered argument');
eq(S.skillsFor('informational').map(s => s.key).includes('character'), false, 'informational is not offered character');
eq(S.STEMS.length, 192, 'there are 192 stems');
eq(new Set(S.STEMS.map(s => s.id)).size, S.STEMS.length, 'ids are unique');
const norm = t => t.toLowerCase().replace(/[^a-z0-9{}]+/g, ' ').trim();
eq(new Set(S.STEMS.map(s => norm(s.text))).size, S.STEMS.length, 'no two stems are the same words');
// the first words of two stems of one kind: no two ask with the same first six words (a cheap proxy for one question twice)
for (const k of KINDS) {
  const seen = {};
  S.STEMS.filter(s => s.kind === k).forEach(s => { const key = norm(s.text).split(' ').slice(0, 7).join(' ') + '|' + s.skill + s.depth; ok(!seen[key], 'repeated opening in one cell: ' + s.text); seen[key] = 1; });
}

// ---- each stem
const YESNO = /^(is|are|was|were|do|does|did|can|could|would|should|will|has|have|had)\b/i;
for (const s of S.STEMS) {
  const t = s.text;
  ok(/[?.]$/.test(t), 'ends with ? or .: ' + t);
  ok(t.length <= 170, 'length ' + t.length + ': ' + t);
  ok(!/^\{/.test(t), 'a slot at the start: ' + t);
  const slots = t.match(/\{[^}]*\}/g) || [];
  slots.forEach(m => ok(['{title}', '{character}', '{character’s}'].includes(m), 'unknown slot ' + m + ' in ' + t));
  ok(/\{title\}/.test(t), 'every stem names the text: ' + t);
  ok(!/\{(title|character|character’s)\}(?![ ?,.:])/.test(t), 'a slot must be followed by a space, ? , . or :: ' + t);
  ok(!/ {2}/.test(t), 'double space: ' + t);
  if (YESNO.test(t)) ok(/how do you know/i.test(t), 'a yes/no stem without "how do you know": ' + t);
  if (s.depth === 'judge') ok(/evidence|the text|how you know|defend|support|explain/i.test(t), 'a judge stem asks for backing: ' + t);
  if (s.depth === 'find') ok(/copy|quote|find|identify|list|cite|which|what/i.test(t), 'a find stem points to the page: ' + t);
  if (s.kind === 'informational') {
    ok(!/character|plot|narrator|protagonist|\bstory\b|\bevents?\b|chapter|\bhe\b|\bshe\b/i.test(t.replace(/such as I, we, he or she/i, '')), 'informational stem talks about story: ' + t);
    ok(!/\{character/.test(t), 'informational stem has a character slot: ' + t);
  } else {
    ok(!/claim|counterclaim|opposing view|the writer\b/i.test(t), 'literature stem talks about a claim or the writer: ' + t);
  }
  if (s.skill === 'character') ok(/\{character/.test(t), 'a character stem names the character: ' + t);
}
// the grade bands read differently: 9-12 stems are longer on average than 6-8
const avg = b => { const l = S.STEMS.filter(s => s.band === b); return l.reduce((a, s) => a + s.text.length, 0) / l.length; };
ok(avg('9-12') > avg('6-8'), 'grades 9-12 stems are longer on average than 6-8');

// ---- slots
eq(C.titleText('The Giver'), '“The Giver”', 'a title is set in quotation marks');
eq(C.titleText('  "The Giver"  '), '“The Giver”', 'typed quotation marks are not doubled');
eq(C.titleText('“The Giver”'), '“The Giver”', 'curly ones too');
eq(C.titleText(''), 'the text', 'no title reads the text');
eq(C.titleText('   '), 'the text', 'a blank title reads the text');
eq(C.titleText('The "Real" Story'), '“The ‘Real’ Story”', 'quotation marks inside become single ones');
eq(C.titleText('x'.repeat(300)).length, 120 + 2, 'a title is cut at 120 characters');
eq(C.fill('What is {title} about?', { title: 'Who Am I?' }), 'What is “Who Am I?” about?', 'a title ending in ? in the middle');
eq(C.fill('Find the words in {title}? Copy.', { title: 'Who Am I?' }), 'Find the words in “Who Am I?” Copy.', 'a title ending in ? meets the stem’s ?: one mark');
eq(C.fill('Find the words in {title}? Copy.', { title: 'Stop!' }), 'Find the words in “Stop!” Copy.', 'a title ending in !: one mark');
eq(C.fill('Find it in {title}, then {title}. Next {title}: ok.', { title: 'Hatchet' }), 'Find it in \u201CHatchet,\u201D then \u201CHatchet.\u201D Next \u201CHatchet\u201D: ok.', 'a comma or full stop goes inside the quotation marks');
eq(C.fill('Find it in {title}, then {title}.', { title: 'Who Am I?' }), 'Find it in \u201CWho Am I?\u201D then \u201CWho Am I?\u201D', 'after a title ending in ? the comma and full stop are dropped');
eq(C.fill('Find the words in {title}? Copy.', { title: 'Hatchet' }), 'Find the words in “Hatchet”? Copy.', 'an ordinary title keeps the ?');
eq(C.fill('{character’s} choice in {title} matters.', { title: '', name: '' }), 'the main character’s choice in the text matters.', 'no title, no name');
eq(C.fill('{character’s} choice', { name: 'James' }), 'James’s choice', 'a name ending in s');
eq(C.parseNames('Jem and Scout'), ['Jem', 'Scout'], 'two names with and');
eq(C.parseNames('Jem, Scout; jem\nAtticus & Calpurnia'), ['Jem', 'Scout', 'Atticus', 'Calpurnia'], 'commas, semicolons, lines, &, no repeats');
eq(C.parseNames(''), [], 'no names');
eq(C.parseNames('x'.repeat(100))[0].length, 40, 'a name is cut at 40');
// every stem, every slot case: no stray braces, no "undefined", no double punctuation, no space before punctuation
const CASES = [{ title: '', name: '' }, { title: 'Hatchet', name: 'Brian' }, { title: 'Who Am I?', name: 'James' }, { title: 'Stop!', name: 'Jem' },
  { title: 'y'.repeat(120), name: 'Scout' }, { title: 'The "Real" Story', name: 'N'.repeat(40) }];
for (const s of S.STEMS) for (const c of CASES) {
  const t = C.fill(s.text, c);
  ok(!/[{}]|undefined|null/.test(t), 'a slot left in: ' + t);
  ok(!/[?!][?.]/.test(t.replace(/”/g, '')) , 'doubled punctuation: ' + t);
  ok(!/\s[?.,]/.test(t), 'space before punctuation: ' + t);
  ok(!/““|””/.test(t), 'doubled quotation marks: ' + t);
}

// ---- generate
let seed = 7; const rng = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const base = { kind: 'literature', band: '6-8', skills: ['main-idea', 'inference', 'character'], depths: DEPTHS, title: 'Hatchet', names: 'Brian, Derek', count: 9, have: [], nextN: 1, rng };
const g1 = C.generate(base);
eq(g1.made, 9, 'nine questions');
eq(new Set(g1.questions.map(q => q.src)).size, 9, 'no stem twice');
eq(new Set(g1.questions.map(q => q.skill + q.depth)).size, 9, 'one of every skill x depth for nine');
eq(g1.questions.map(q => q.n), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'numbered from nextN');
eq(g1.questions.map(q => DEPTHS.indexOf(q.depth)), [0, 0, 0, 1, 1, 1, 2, 2, 2], 'Find it first, Judge it last');
const names = g1.questions.filter(q => q.ci >= 0).map(q => C.fill(S.byId(q.src).text, { title: 'Hatchet', name: ['Brian', 'Derek'][q.ci % 2] }));
ok(names.length >= 2, 'at least two character questions');
ok(g1.questions.filter(q => q.ci >= 0).some(q => /Brian/.test(q.text)) && g1.questions.filter(q => q.ci >= 0).some(q => /Derek/.test(q.text)), 'two names are taken in turn');
// again and again: a growing list never repeats a stem until the pool is used up
let have = g1.questions.slice(), nextN = 10, total = 9;
for (let i = 0; i < 20; i++) {
  const g = C.generate({ ...base, have, nextN, count: 5 });
  g.questions.forEach(q => ok(!have.some(h => h.src === q.src), 'repeat of ' + q.src));
  have = have.concat(g.questions); nextN += g.made; total += g.made;
  if (!g.made) break;
}
eq(total, C.pool({ kind: 'literature', band: '6-8', skills: base.skills, depths: DEPTHS }).length, 'the pool is used up exactly, then it says so');
eq(C.generate({ ...base, have, nextN }).made, 0, 'nothing more to make once the pool is used');
// an edited question keeps its stem used and is not touched
const edited = g1.questions.map(q => ({ ...q })); edited[0].text = 'My own question about {title}?';
const g2 = C.generate({ ...base, have: edited, nextN: 10, count: 9 });
ok(!g2.questions.some(q => q.src === edited[0].src), 'an edited question’s stem is not made again');
// refill: only unedited questions follow a new title
const rq = g1.questions.map(q => ({ ...q })); rq[0].text = 'edited by hand';
const n = C.refill(rq, 'Holes', 'Stanley');
eq(n, 8, 'eight unedited questions were rewritten');
eq(rq[0].text, 'edited by hand', 'the edited one was left alone');
ok(rq.slice(1).every(q => /Holes/.test(q.text) && !/Hatchet/.test(q.text)), 'the new title is in every other question');
ok(rq.filter(q => q.ci >= 0 && q.text !== 'edited by hand').every(q => /Stanley/.test(q.text) || !C.usesName(S.byId(q.src).text)), 'the new name too');
// no title, no names, the band both and informational
const info = C.generate({ kind: 'informational', band: 'both', skills: ['argument', 'character', 'pov'], depths: DEPTHS, title: '', names: 'Ignored', count: 30, have: [], nextN: 1, rng });
ok(info.questions.every(q => q.skill !== 'character'), 'informational never makes a character question');
ok(info.questions.every(q => !/Ignored|main character|\{/.test(q.text)), 'informational ignores names and has no slot left');
ok(info.questions.every(q => /the text/.test(q.text)), 'no title reads the text');
eq(info.made, 24, 'two skills x 3 depths x 4 stems');
ok(C.generate({ kind: 'literature', band: '6-8', skills: ['argument'], depths: DEPTHS, count: 5, have: [], nextN: 1 }).made === 0, 'a skill with no stems for the kind makes nothing');
// the same choices, different draws
const draws = new Set();
for (let i = 0; i < 20; i++) draws.add(C.generate({ ...base, count: 6, have: [], nextN: 1 }).questions.map(q => q.src).join());
ok(draws.size > 5, 'the same choices give varied lists (' + draws.size + ' of 20 differ)');

// ---- normalize
const r = C.normalize({ name: 'A', title: 't'.repeat(500), kind: 'bogus', band: '9-12', skills: ['argument', 'zzz', 'theme'], depths: ['judge', 'x'], count: 999,
  lines: { find: 0, infer: 99, judge: 'a' }, questions: [{ text: 'Q1', skill: 'theme', depth: 'find', n: 4 }, { text: '', skill: 'theme', depth: 'find' }, { text: 'Q2', skill: 'theme', depth: 'find', n: 4 }, { text: 'Q3', skill: 'nope', depth: 'find' }] }, 'B');
eq(r.title.length, 120, 'title cut'); eq(r.kind, 'literature', 'kind default'); eq(r.skills, ['theme', 'argument'], 'skills kept in order, unknown dropped');
eq(r.depths, ['judge'], 'depths'); eq(r.count, 30, 'count capped'); eq(r.lines, { find: 1, infer: 10, judge: 6 }, 'lines');
eq(r.questions.map(q => [q.n, q.text]), [[4, 'Q1'], [5, 'Q2']], 'blank and unknown dropped, repeated number renumbered');
eq(r.nextN, 6, 'nextN above every number');
eq(C.normalize(null, 'Z').name, 'Z', 'junk becomes a blank set');

console.log(`tdq-stems.test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
