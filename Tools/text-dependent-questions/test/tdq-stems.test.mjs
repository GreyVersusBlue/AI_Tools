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
eq(r.questions.map(q => [q.n, q.text]), [[4, 'Q1'], [5, ''], [6, 'Q2']], 'an emptied question is kept (not deleted on reload), unknown skill dropped, repeated number renumbered');
eq(r.nextN, 7, 'nextN above every number');
ok(/^[a-z0-9]{6,16}$/.test(r.sid) && C.normalize({ sid: 'abc123xyz' }, 'q').sid === 'abc123xyz' && C.normalize({ sid: '../x' }, 'q').sid !== '../x', 'a set keeps its own id; a junk one is replaced');
eq(C.normalize(null, 'Z').name, 'Z', 'junk becomes a blank set');

// ---- fix pass 1
// each question is drawn alone: no stem refers to an earlier answer or question
for (const s of S.STEMS) ok(!/\b(you inferred|you concluded|you drew|your inference|the lesson you|the message you|you picked|your earlier|your first answer)\b/i.test(s.text), 'a stem refers to an earlier answer: ' + s.text);
// twins exist, are in one cell, and are never dealt together while anything else is left
for (const [a, b] of S.TWINS) { ok(S.byId(a) && S.byId(b), 'twin ids exist ' + a + ' ' + b); ok(a.split(':').slice(0, 3).join() === b.split(':').slice(0, 3).join(), 'twins share a cell'); }
eq(S.TWINS.length, 9, 'nine pairs of twins');
for (const [a, b] of S.TWINS) {
  const [sk, dp, kd] = a.split(':');
  let together = 0;
  for (let i = 0; i < 60; i++) {
    const g = C.generate({ kind: kd, band: 'both', skills: [sk], depths: [dp], title: '', names: '', count: 2, have: [], nextN: 1 });
    const ids = g.questions.map(q => q.src);
    if (ids.includes(a) && ids.includes(b)) together++;
  }
  eq(together, 0, 'with two of four wanted, twins ' + a + ' and ' + b + ' never come together');
  const all = C.generate({ kind: kd, band: 'both', skills: [sk], depths: [dp], title: '', names: '', count: 4, have: [], nextN: 1 });
  eq(all.made, 4, 'but when the pool is used up they are dealt');
  // one twin already in the list holds the other back
  const have = [{ n: 1, text: 'x', skill: sk, depth: dp, src: a, auto: '', ci: -1 }];
  const g2 = C.generate({ kind: kd, band: 'both', skills: [sk], depths: [dp], title: '', names: '', count: 1, have, nextN: 2 });
  ok(!g2.questions.some(q => q.src === b), 'the second twin is not dealt while the first is in the list');
}
// titles: closing quotation marks, nesting, apostrophes, ? and ! at the end, in every stem
const T = (t, w) => eq(C.cleanTitle(t), w, 'cleanTitle ' + JSON.stringify(t));
T('He said "Go"', 'He said ‘Go’');
T('Say “Yes”', 'Say ‘Yes’');
T('"The Giver"', 'The Giver');
T('“The Giver”', 'The Giver');
T('"Go" he said "Stop"', '‘Go’ he said ‘Stop’');
T('Don\'t Look Back', 'Don’t Look Back');
T('Who Am I?', 'Who Am I?');
T('Say “Why?”', 'Say ‘Why?’');
const TITLES = ['He said "Go"', 'Say “Yes”', 'The "Real" Story', 'Don\'t Look Back', 'Who Am I?', 'Stop!', 'Say “Why?”', '"Quoted"', '“Curly”', 'y'.repeat(120) + '"z"'];
for (const s of S.STEMS) for (const title of TITLES) {
  const t = C.fill(s.text, { title, name: 'James' });
  const open = (t.match(/“/g) || []).length, close = (t.match(/”/g) || []).length;
  ok(open === close, 'unbalanced double quotation marks: ' + t);
  ok(!/\?”\?|!”[?!]|[?!]’”[?!]/.test(t), 'doubled mark: ' + t);
  ok(!/["]/.test(t), 'a straight quotation mark is left: ' + t);
  ok(!/[{}]/.test(t), 'slot left: ' + t);
}
eq(C.fill('Find it in {title}? Copy.', { title: 'Say “Why?”' }), 'Find it in “Say ‘Why?’” Copy.', 'a title ending in an inner question keeps one mark');
eq(C.parseNames('Mr. and Mrs. Smith'), ['Mr. and Mrs. Smith'], 'Mr. and Mrs. Smith is one name');
eq(C.parseNames('Dr. and Mrs. Jones, Jem and Scout'), ['Dr. and Mrs. Jones', 'Jem', 'Scout'], 'other names still split');
// the bank: ids by the set's own id, never by its name
const d1 = C.blankDoc('New question set'), d2 = C.blankDoc('New question set');
ok(d1.sid !== d2.sid, 'two blank sets have different ids');
d1.questions = [{ n: 1, text: 'Q one?', skill: 'theme', depth: 'find', src: '', auto: '', ci: -1 }, { n: 2, text: '', skill: 'theme', depth: 'find', src: '', auto: '', ci: -1 }];
d2.questions = [{ n: 1, text: 'Another set’s question?', skill: 'theme', depth: 'find', src: '', auto: '', ci: -1 }];
const b1 = C.bankQuestions(d1, []), b2 = C.bankQuestions(d2, []);
eq(b1.length, 1, 'an emptied question is not sent');
ok(b1[0].id !== b2[0].id && b1[0].id === 'tdq:' + d1.sid + ':1', 'the same name and the same number in two sets are two bank ids');
const d1r = JSON.parse(JSON.stringify(d1)); d1r.name = 'Renamed';
eq(C.bankQuestions(d1r, [])[0].id, b1[0].id, 'a renamed set keeps its ids');
const inBank = [{ id: b1[0].id, prompt: 'Q one?', answer: 'MY OWN ANSWER', unit: 'My unit', tags: ['mine'], points: 3 }];
d1.questions[0].text = 'Q one, reworded?';
const keep = C.bankQuestions(d1, inBank)[0];
eq([keep.prompt, keep.answer, keep.unit, keep.tags, keep.points], ['Q one, reworded?', 'MY OWN ANSWER', 'My unit', ['mine'], 3], 'a resend changes only the words: the answer, unit, tags and points the teacher set stay');
eq(C.defaultSetName({ title: 'Hatchet', name: 'New question set' }), 'Hatchet questions', 'set name from the title');
eq(C.defaultSetName({ title: '', name: 'New question set' }), 'Text-dependent questions', 'no title, default name: never "New question set questions"');
eq(C.defaultSetName({ title: '', name: 'New question set (2)' }), 'Text-dependent questions', 'nor with a (2)');
eq(C.defaultSetName({ title: '', name: 'Period 3 reading' }), 'Period 3 reading questions', 'no title, own name');
eq(C.defaultSetName({ title: '', name: 'Hatchet questions' }), 'Hatchet questions', 'a name that already says questions');
const QBs = { list: () => [{}, {}], namedSets: () => [{}] };
const wrap = d => JSON.stringify({ v: 1, data: d });
eq([C.bankUnreadable(null, QBs), C.bankUnreadable('', QBs), C.bankUnreadable('{broken', QBs), C.bankUnreadable(wrap({ questions: 'x' }), QBs), C.bankUnreadable(wrap({ questions: [{}, {}], sets: [{}] }), QBs),
  C.bankUnreadable(wrap({ questions: [{}, {}, {}] }), QBs), C.bankUnreadable(wrap({ questions: [null, {}] }), QBs), C.bankUnreadable(wrap({ questions: [{ prompt: 5 }, {}] }), QBs), C.bankUnreadable(wrap({ sets: 3 }), QBs)],
  [false, false, true, true, false, true, true, true, true], 'a damaged bank is told from a good one');
// undo keeps later work
{
  const qs = [1, 2, 3, 4].map(n => ({ n, text: 'q' + n }));
  const op = C.removeAt(qs, 1);
  qs[0].text = 'edited'; qs.push({ n: 5, text: 'new' }); qs.splice(1, 1);
  C.restoreDelete(qs, op);
  eq(qs.map(q => q.n + ':' + q.text), ['1:edited', '2:q2', '4:q4', '5:new'], 'Undo of a delete puts the question after the one it followed, and keeps what was done since');
  const q2 = [1, 2].map(n => ({ n, text: 'q' + n })), c = C.clearAll(q2);
  q2.push({ n: 3, text: 'made after' });
  eq(C.restoreClear(q2, c), 2, 'Undo of a clear brings back two');
  eq(q2.map(q => q.n), [1, 2, 3], 'in front of the ones made after');
  eq(C.restoreClear(q2, c), 0, 'twice brings nothing back twice');
  const q3 = [{ n: 1, text: 'a' }, { n: 2, text: 'b' }], op3 = C.removeAt(q3, 0);
  C.restoreDelete(q3, op3);
  eq(q3.map(q => q.n), [1, 2], 'the first question comes back first');
}

console.log(`tdq-stems.test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
