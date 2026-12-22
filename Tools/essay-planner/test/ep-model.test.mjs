// ep-model.test.mjs — EpStems and EpModel of 157 Essay Planner (WE03), pure Node.
//
//   node Tools/essay-planner/test/ep-model.test.mjs   (npm run test:ep-model)
//
// Pins: the word bank (6 hooks with an example each, 6 purposes x 8 = 48 distinct transitions each ending in a comma,
// "that" or "why", 6 quote frames, 5 conclusion moves whose stems take a clause); normalize() caps (5 bodies, 3 evidence,
// 3 reasons, text lengths), pads to 2 bodies, refuses an unknown hook, move, transition or frame; thesisFrom() with 1, 2
// and 3 reasons in each of the three forms, with plural, clause-like, already-punctuated and comma-holding inputs, a
// position that is a whole sentence and one that repeats the topic; outline() order, labels, transition and quote-frame
// sentences; 111 import mapping (claim, evidence with sources, reasoning; at most 3; counterclaim and rebuttal left);
// addBody() stops at 5. Mutants: broken word banks are caught.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'ep-stems.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'ep-model.js'), 'utf8'), ctx);
const { EpStems: S, EpModel: M } = ctx;
const plain = v => JSON.parse(JSON.stringify(v));

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function bankProblems(s) {
  const out = [];
  if (s.HOOKS.length !== 6) out.push('hooks ' + s.HOOKS.length);
  s.HOOKS.forEach(h => { if (!h.example || !h.how || !h.label) out.push('hook ' + h.key); });
  if (s.TRANSITIONS.map(t => t.key).join() !== 'add,contrast,cause,example,sequence,conclude') out.push('purposes');
  const all = [];
  s.TRANSITIONS.forEach(p => { if (p.items.length !== 8) out.push(p.key + ' has ' + p.items.length); p.items.forEach(t => { all.push(t); if (!/(,|that|why)$/.test(t)) out.push('ending ' + t); if (!/^[A-Z]/.test(t)) out.push('capital ' + t); }); });
  if (new Set(all).size !== 48) out.push('48 distinct, got ' + new Set(all).size);
  if (s.QUOTE_FRAMES.length !== 6) out.push('frames');
  s.QUOTE_FRAMES.forEach(f => { if (!/\.\.\.$/.test(f.explain) || !f.introduce) out.push('frame ' + f.key); });
  if (s.CONCLUSIONS.length !== 5) out.push('conclusions');
  s.CONCLUSIONS.forEach(c => { if (c.stem && !/\.\.\.$/.test(c.stem)) out.push('stem ' + c.key); });
  if (s.GROUPS.map(g => g.border).join() !== 'solid,double,dashed,dotted,groove') out.push('borders');
  return out;
}
eq(bankProblems(S), [], 'the word bank is clean');
// ---- mutants ----
{
  const m = plain(S);
  const muts = [
    ['a hook with no example', x => { x.HOOKS[2].example = ''; }],
    ['seven transitions', x => { x.TRANSITIONS[0].items.pop(); }],
    ['a duplicate transition', x => { x.TRANSITIONS[1].items[0] = x.TRANSITIONS[0].items[0]; }],
    ['a transition with no comma', x => { x.TRANSITIONS[3].items[0] = 'For example'; }],
    ['five frames', x => { x.QUOTE_FRAMES.pop(); }],
    ['a stem with no blank', x => { x.CONCLUSIONS[0].stem = 'In conclusion,'; }],
    ['two groups sharing a border', x => { x.GROUPS[1].border = 'solid'; }],
  ];
  for (const [name, fn] of muts) { const c = plain(S); fn(c); ok(bankProblems(c).length > 0, 'mutant caught: ' + name); }
  void m;
}
// every transition is listed under the purpose it serves (reviewed by hand; pinned so a move is deliberate)
eq(S.purposeOf('However,'), 'contrast', 'However is a contrast');
eq(S.purposeOf('Therefore,'), 'cause', 'Therefore is a cause');
eq(S.purposeOf('Finally,'), 'sequence', 'Finally is a sequence word');
eq(S.purposeOf('In summary,'), 'conclude', 'In summary wraps up');
eq(S.purposeOf('For instance,'), 'example', 'For instance gives an example');
eq(S.purposeOf('Moreover,'), 'add', 'Moreover adds');
eq(S.purposeOf('nope'), '', 'an unknown phrase has no purpose');

// ---- normalize ----
{
  const d = M.blankDoc('x');
  eq([d.bodies.length, d.reasons.length, d.hook.type, d.conclusion.move, d.reasonForm], [3, 3, 'question', 'restate', 'because'], 'a blank plan: 3 bodies, 3 reason boxes, defaults');
  const big = {
    name: 'N'.repeat(200), topic: 'T'.repeat(500), position: 'P'.repeat(500), thesis: 'H'.repeat(2000), junk: 1, reasonForm: 'weird',
    reasons: ['a', 'b', 'c', 'd', 'e'],
    hook: { type: 'nope', text: 'h'.repeat(2000), extra: 1 },
    bodies: Array.from({ length: 9 }, (_, i) => ({ claim: 'c' + i, transition: i === 0 ? 'First,' : 'Bogus,', frame: i === 0 ? 'writes' : 'zzz', explanation: 7,
      evidence: [{ text: 'e1', source: 's' }, { text: 'e2' }, 'e3', { text: 'e4' }, { text: 'e5' }] })),
    conclusion: { move: 'nope', text: 5 }
  };
  const n = M.normalize(big);
  eq([n.name.length, n.topic.length, n.position.length, n.thesis.length, n.hook.text.length], [80, 200, 300, 800, 800], 'texts are cut to their limits');
  eq([n.reasons, n.reasonForm, n.hook.type, n.conclusion.move, n.conclusion.text, 'junk' in n], [['a', 'b', 'c'], 'because', 'question', 'restate', '5', false], 'three reasons, unknown values fall back, numbers become strings, junk dropped');
  eq([n.bodies.length, n.bodies[0].evidence.length, n.bodies[0].evidence[2], n.bodies[0].transition, n.bodies[1].transition, n.bodies[0].frame, n.bodies[1].frame, n.bodies[0].explanation], [5, 3, { text: 'e3', source: '' }, 'First,', '', 'writes', '', '7'], 'five bodies, three evidence, a transition and frame only from the bank');
  eq(M.normalize({ bodies: [] }, 'y').bodies.length, 2, 'padded to two bodies');
  eq(M.normalize(null, 'z').name, 'z', 'junk gives a blank plan with the name');
  eq(M.normalize({ bodies: [{ evidence: [] }] }).bodies[0].evidence, [{ text: '', source: '' }], 'a body keeps one evidence box');
  ok(M.isEmpty(M.blankDoc('a')) && !M.isEmpty(M.sample()), 'isEmpty: blank yes, sample no');
}

// ---- thesisFrom ----
const T = M.thesisFrom;
eq(T('school uniforms', 'should be optional', ['students feel free']), 'School uniforms should be optional because students feel free.', '1 reason, because');
eq(T('school uniforms', 'should be optional', ['students feel free', 'families save money']), 'School uniforms should be optional because students feel free and families save money.', '2 reasons');
eq(T('school uniforms', 'should be optional', ['students feel free', 'families save money', 'rules are simpler']), 'School uniforms should be optional because students feel free, families save money, and rules are simpler.', '3 reasons');
eq(T('video games', 'help students learn teamwork', ['they need practice', 'it is fun'], 'because'), 'Video games help students learn teamwork because they need practice and it is fun.', 'a plural topic with its own plural verb');
eq(T('the school day', 'should start later', ['the cost', 'the time', 'the health'], 'because of'), 'The school day should start later because of the cost, the time, and the health.', 'because of, noun phrases');
eq(T('recess', 'should be longer', ['kids move'], 'list'), 'Recess should be longer for this reason: kids move.', 'list, 1');
eq(T('recess', 'should be longer', ['kids move', 'kids rest'], 'list'), 'Recess should be longer for two reasons: kids move and kids rest.', 'list, 2');
eq(T('recess', 'should be longer', ['kids move', 'kids rest', 'kids learn'], 'list'), 'Recess should be longer for three reasons: kids move, kids rest, and kids learn.', 'list, 3');
eq(T('recess', 'should be longer.', ['kids move.', 'Kids rest!']), 'Recess should be longer because kids move and kids rest.', 'already-punctuated pieces are not punctuated twice; a capital after because is lowered');
eq(T('recess', 'should be longer', ['because kids move', 'it is fun']), 'Recess should be longer because kids move and it is fun.', 'a leading "because" typed by the teacher is dropped');
eq(T('homework', 'should be limited', ['because of sports', 'the stress'], 'because of'), 'Homework should be limited because of sports and the stress.', 'a leading "because of" is dropped in the because-of and list forms');
eq(T('homework', 'students should get less homework', ['it helps']), 'Students should get less homework because it helps.', 'a position that starts with a common subject is a whole sentence');
eq(T('school uniforms', 'uniforms should be optional', ['cost']), 'Uniforms should be optional because cost.', 'a position whose first word is in the topic is a whole sentence');
eq(T('Recess', 'Recess should be longer', ['kids move']), 'Recess should be longer because kids move.', 'a position that already starts with the topic is not repeated');
eq(T('recess', 'The break should be longer?', ['kids move']), 'The break should be longer because kids move.', 'a whole sentence stands alone');
eq(T('', 'Recess should be longer', []), 'Recess should be longer.', 'no topic, no reasons');
eq(T('', 'recess should be longer', ['kids move']), 'Recess should be longer because kids move.', 'a lone position is capitalised');
eq(T('recess', 'should be longer', ['kids move, rest, and play', 'it is fair']), 'Recess should be longer because kids move, rest, and play and it is fair.', 'two reasons are always joined with and');
eq(T('recess', 'should be longer', ['kids move, rest', 'it is fair', 'it is fun']), 'Recess should be longer because kids move, rest; it is fair; and it is fun.', 'a reason with a comma moves to semicolons (3)');
eq(T('recess', 'should be longer', ['', '  ', 'kids move']), 'Recess should be longer because kids move.', 'blank reasons are skipped');
eq(T('recess', '', ['kids move']), '', 'no position, no sentence');
eq(T('recess', 'should be longer', ['I need it', 'Ms. Ortiz agrees', 'NASA says so']), 'Recess should be longer because I need it, Ms. Ortiz agrees, and NASA says so.', 'names and I keep their capitals');
eq(T('recess', 'should be longer', ['a', 'b', 'c', 'd']), 'Recess should be longer because a, b, and c.', 'at most three reasons');
eq(M.thesisText({ thesis: '  My own   words ', topic: 'x', position: 'y', reasons: [], reasonForm: 'because' }), 'My own words.', 'a hand-written thesis wins and gets its stop');
eq(M.thesisText({ thesis: '', topic: 'x', position: 'is fine', reasons: ['it works'], reasonForm: 'because' }), 'X is fine because it works.', 'an empty thesis box uses the built sentence');

// ---- outline ----
{
  const d = M.normalize({
    topic: 'recess', position: 'should be longer', reasons: ['kids move'],
    hook: { type: 'fact', text: 'A day on Venus is long' },
    bodies: [
      { transition: 'First,', claim: 'Kids need to move.', evidence: [{ text: 'They sit for hours', source: 'the survey' }, { text: 'They fidget.' }], explanation: 'Moving helps them focus.' },
      { transition: 'That is why', claim: 'Rest helps', frame: 'writes', evidence: [{ text: '"The dog waited."', source: 'page 3' }], explanation: 'The dog is loyal' },
      { claim: '', evidence: [{ text: '', source: '' }], explanation: '' }
    ],
    conclusion: { move: 'sowhat', text: 'Kids learn when they rest' }
  });
  const o = M.outline(d);
  eq(o.parts.map(p => p.label), ['Hook', 'Thesis', 'Body 1 claim', 'Body 1 evidence 1', 'Body 1 evidence 2', 'Body 1 explanation', 'Body 2 claim', 'Body 2 evidence', 'Body 2 explanation', 'Conclusion'], 'labels in order, empty body skipped, evidence numbered only when two or more');
  eq(o.parts.map(p => p.group), ['opening', 'opening', 'claim', 'evidence', 'evidence', 'explain', 'claim', 'evidence', 'explain', 'closing'], 'five families');
  eq(o.parts.map(p => p.sentence), [
    'A day on Venus is long.', 'Recess should be longer because kids move.',
    'First, kids need to move.', 'They sit for hours (the survey).', 'They fidget.', 'Moving helps them focus.',
    'That is why rest helps.', 'The author writes, "The dog waited" (page 3).', 'This shows that the dog is loyal.',
    'This matters because kids learn when they rest.'], 'sentences: transition, source, quote frame and its explanation stem, conclusion stem');
  eq(M.outline(M.blankDoc('x')).parts, [], 'a blank plan has no outline');
  const q = M.normalize({ bodies: [{ frame: 'according', evidence: [{ text: 'Why do we wait?' }], explanation: 'x' }, {}] });
  eq(M.outline(q).parts[0].sentence, 'According to the text, "Why do we wait?"', 'a quoted question keeps its mark and needs no extra stop');
  const q2 = M.normalize({ bodies: [{ frame: 'states', evidence: [{ text: 'it rained' }] }, {}] });
  eq(M.outline(q2).parts[0].sentence, 'The text states that "it rained."', 'no source: the stop goes inside the quotation');
  const act = M.normalize({ conclusion: { move: 'action', text: 'talk to the principal' } });
  eq(M.outline(act).parts[0].sentence, 'Talk to the principal.', 'the call to action has no stem');
  const st = M.normalize({ bodies: [{ frame: 'states', evidence: [{ text: 'The bridge was closed', source: 'p. 3' }] }, {}] });
  eq(M.outline(st).parts[0].sentence, 'The text states that "the bridge was closed" (p. 3).', 'after "that" the quotation starts in lower case');
  eq(M.outline(M.normalize({ bodies: [{ transition: 'However,', claim: 'English class needs them' }, {}] })).parts[0].sentence, 'However, English class needs them.', 'a language keeps its capital after a transition');
}

// ---- the verifier's inputs (AI-456 fix pass) ----
eq(T('To Kill a Mockingbird', 'shows that empathy matters', ['Atticus defends Tom', 'Scout learns to see', 'Jem grows up']), 'To Kill a Mockingbird shows that empathy matters because Atticus defends Tom, Scout learns to see, and Jem grows up.', 'names keep their capitals after because');
eq(T('Romeo', 'is to blame', ['When Romeo sees Juliet he forgets', 'He kills Tybalt']), 'Romeo is to blame because when Romeo sees Juliet he forgets and he kills Tybalt.', 'an ordinary opener is lowered even when a name follows');
eq(T('The American Revolution', 'was justified', ['The British taxed colonists']), 'The American Revolution was justified because the British taxed colonists.', '"The British" opens with an article: lowered');
eq(T('The Great Gatsby', 'criticizes the Dream', ['The Great Gatsby shows waste']), 'The Great Gatsby criticizes the Dream because The Great Gatsby shows waste.', 'a title that is the topic keeps its capital');
eq(T('school uniforms', 'should be required', ['because of the cost']), 'School uniforms should be required because of the cost.', 'one "because of" reason uses that form once');
eq(T('school uniforms', 'should be required', ['because of the cost', 'because of fairness', 'because of safety']), 'School uniforms should be required because of the cost, fairness, and safety.', 'all "because of" reasons share one because of');
eq(T('school uniforms', 'should be required', ['Because of the cost', 'students feel equal']).includes('because because'), false, 'mixed reasons never double the word');
eq(T('Homework', 'Should be limited', ['students need rest']), 'Homework should be limited because students need rest.', 'a capitalised verb phrase is joined to its topic');
eq(T('cell phones', 'all students should keep them in lockers', ['they distract']), 'All students should keep them in lockers because they distract.', '"all students ..." is a whole sentence');
eq(T('cell phones', 'every school should ban them', ['they distract']), 'Every school should ban them because they distract.', '"every school ..." is a whole sentence');
eq(T('School uniforms', 'our school should require them', ['they save money']), 'Our school should require them because they save money.', '"our school ..." is a whole sentence');
eq(T('cell phones', 'the school should ban them', ['they distract']), 'The school should ban them because they distract.', '"the school ..." is a whole sentence');
eq(T('Should cell phones be banned in class?', 'should be banned in class', ['they distract']), '', 'a question topic with a verb phrase gives no sentence');
eq(T('Is social media bad for teens?', 'is bad for teens', ['it hurts sleep']), '', 'a question topic gives no sentence (is)');
eq(T('Should cell phones be banned?', 'yes', ['they distract']), '', 'a question topic with "yes" gives no sentence');
eq(T('', 'should be longer', ['x']), '', 'a verb phrase with no topic gives no sentence');
eq(M.topicIsQuestion('Should cell phones be banned?') && M.topicIsQuestion('What courage is') && !M.topicIsQuestion('cell phones') && !M.topicIsQuestion('Is'), true, 'topicIsQuestion');
eq(T('cell phones in class', 'I think they should be banned', ['they distract']), 'I think they should be banned because they distract.', '"I think ..." is whole');
// sentences
const SN = M.sentence;
eq([SN('First,', 'Romeo acts without thinking.'), SN('However,', 'Atticus treats everyone fairly.'), SN('First,', 'When Romeo meets Juliet, he falls in love.'), SN('In conclusion,', 'Shakespeare warns us.')],
  ['First, Romeo acts without thinking.', 'However, Atticus treats everyone fairly.', 'First, when Romeo meets Juliet, he falls in love.', 'In conclusion, Shakespeare warns us.'], 'names keep their capitals after a lead-in; an opener before a name is lowered');
{
  const q = (frame, text, source) => M.outline(M.normalize({ bodies: [{ frame, evidence: [{ text, source }] }, {}] })).parts[0].sentence;
  eq(q('writes', '"I can\'t go," said Tom.', 'page 3'), 'The author writes, "\'I can\'t go,\' said Tom" (page 3).', 'inner double quotes become single');
  eq(q('states', 'Scout asks, "Why?"', 'page 3'), 'The text states that "Scout asks, \'Why?\'" (page 3).', 'a name inside a quotation keeps its capital, an inner quote is single');
  eq(q('states', 'Romeo loves Juliet.', '1.5'), 'The text states that "Romeo loves Juliet" (1.5).', 'a name after "that" keeps its capital');
  eq(q('writes', '\u201cHope is the thing\u201d', 'page 3'), 'The author writes, "Hope is the thing" (page 3).', 'a wrapping pair of curly quotes comes off');
}
eq(S.QUOTE_FRAMES.find(f => f.key === 'according').explain, 'This suggests that ...', '"This proves that" is now "This suggests that"');
eq(S.TRANSITIONS.find(p => p.key === 'example').items.includes('In this case,') && !S.TRANSITIONS.find(p => p.key === 'example').items.includes('To show this,'), true, '"To show this," became "In this case,"');
{
  const t = M.outline(M.sample()).parts[1].sentence;
  eq((t.match(/students/g) || []).length <= 3, true, 'the sample thesis does not say "students" four times: ' + t);
}

// ---- 111 import ----
{
  const cer = { name: 'x', question: 'Q', claim: 'Schools need gyms.', evidence: [{ text: 'e1', source: 's1' }, { text: 'e2', source: '' }, { text: 'e3', source: 's3' }, { text: 'e4', source: 's4' }],
    reasoning: 'Gyms keep kids fit.', counterclaim: 'Cost.', rebuttal: 'Grants.', stems: { claim: 'I argue that ...' } };
  const b = plain(M.fromCer(cer));
  eq(b, { claim: 'Schools need gyms.', evidence: [{ text: 'e1', source: 's1' }, { text: 'e2', source: '' }, { text: 'e3', source: 's3' }], explanation: 'Gyms keep kids fit.', transition: '', frame: '' }, 'claim, evidence (3, with sources), reasoning to explanation; counterclaim, rebuttal and stems left');
  ok(!JSON.stringify(b).includes('Cost') && !JSON.stringify(b).includes('Grants'), 'the counterclaim and rebuttal are not carried');
  eq(plain(M.fromCer(null)), plain(M.blankBody()), 'junk gives a blank body');
  eq(M.fromCer({ evidence: ['plain text'] }).evidence, [{ text: 'plain text', source: '' }], 'a string piece of evidence is kept as text');
  const d = M.blankDoc('d'); let n = 0;
  while (M.addBody(d, b).added) n++;
  eq([d.bodies.length, n], [5, 2], 'addBody stops at five');
  eq(plain(M.normalize(d)).bodies[4].claim, 'Schools need gyms.', 'and the added body survives normalize');
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
