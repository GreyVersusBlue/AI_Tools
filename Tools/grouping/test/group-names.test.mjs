// group-names.test.mjs: whose memory, ratings and pairs are whose in 002, 022 and 027 (AI-507), without a page. Pure Node.
//
//   node Tools/grouping/test/group-names.test.mjs   (npm run test:group-names-core)      SEEDS=1000 FIRST=1 for more chains
//
// (1) the rule, case by case; (2) random chains against a ledger that knows the child (_group-chain.mjs), 300 for each tool; (3) twenty
// everyday school years: how often is a teacher asked; (4) a mutant for each part, which (1) or (2) must notice.
import { chain, parse } from './_group-chain.mjs';
import { world, hands, plain, SRC, EMPTY } from './_group-core.mjs';
const SEEDS = +(process.env.SEEDS || 300), FIRST = +(process.env.FIRST || 1), KINDS = ['002', '022', '027'];
let passed = 0, failed = 0, quiet = false; const seen = [];
const ok = (c, label) => { if (c) passed++; else { failed++; seen.push(label); if (!quiet) console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const T = n => Array.from({ length: 12 }, (_, i) => 'r' + n + 'x' + i);

const P1 = [['a1', 'Tom Ek'], ['a2', 'Ana Li'], ['a3', 'Kai Roth'], ['a4', 'Mia Cole'], ['a5', 'Leo Paz']], P2 = [['b1', 'Tom Ek'], ['b2', 'Zoe Lind'], ['b3', 'Ivy Byron'], ['b4', 'Max Oduya']];
const row = (l, id, name) => l.map(x => (x[0] === id ? [id, name] : x));
/* a class that follows P1, has made groups n times and keeps Tom apart from Ana */
function cls(W, kind, { n = 1, pair = true, p1 = P1 } = {}) {
  const h = hands(W, kind); h.hub({ P1: p1, P2 }); h.load('P1');
  for (let i = 0; i < n; i++) h.group(T(i).slice(0, 5));
  if (pair && kind !== '027') h.pair('Tom Ek', 'Ana Li');
  if (pair && kind === '027') h.mark('Tom Ek');
  return h;
}
const judged = (kind, s, n) => (kind === '027' ? (s.meetings || []).some(m => (m.assess || []).some(a => a.name === n)) : s.keepApart.some(p => p.includes(n)));
const roles = (kind, s, n) => (kind === '002' ? Object.values(((s.roleHistory || {})[n] || { counts: {} }).counts).reduce((a, b) => a + b, 0) : ((s.history || {})[n] || []).length);

function rule(W) {
  const G = W.GroupNames;
  for (const kind of KINDS) {
    const t = x => `${kind}: ${x}`;
    { const h = cls(W, kind); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); const q = h.asked();
      ok(q && q.pairs.length === 1 && /^Tom Ek → Nia Cole \(/.test(q.pairs[0]), t('typed over his row: one question'));
      ok(judged(kind, h.s, 'Tom Ek') && !judged(kind, h.s, 'Nia Cole'), t('... until it is answered it is still his'));
      eq([roles(kind, h.s, 'Tom Ek'), roles(kind, h.s, 'Nia Cole')], [1, 0], t('... and she starts empty'));
      const wait = plain(h.s); h.group(T(9).slice(0, 5)); eq([roles(kind, h.s, 'Tom Ek'), roles(kind, h.s, 'Nia Cole')], [1, 1], t('... groups are made all the same, and what she does is hers')); ok(h.s.nameAsk && h.s.nameAsk.length === 1, t('... and the question waits'));
      h.s = wait; h.reopen(); h.answer([false]); ok(judged(kind, h.s, 'Tom Ek') && !h.s.nameAsk, t('another student: kept under his name, nothing waits'));
      h.load('P1'); ok(!h.asked(), t('... loaded again: asked once'));
      h.s = wait; h.reopen(); h.answer([true]); ok(judged(kind, h.s, 'Nia Cole') && !judged(kind, h.s, 'Tom Ek'), t('the same student: she has it')); eq([roles(kind, h.s, 'Tom Ek'), roles(kind, h.s, 'Nia Cole')], [0, 1], t('... the roles too'));
      h.undo(); ok(judged(kind, h.s, 'Tom Ek') && h.s.nameAsk.length === 1, t('... taken back, and it waits again')); }
    { const h = cls(W, kind); h.hub({ P1: row(P1, 'a1', 'Ek,  TOM'), P2 }); h.load('P1'); ok(!h.asked() && judged(kind, h.s, 'Ek,  TOM') && roles(kind, h.s, 'Ek,  TOM') === 1, t('the same words pass without a word')); }
    { const h = cls(W, kind, { pair: false }); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 });
      if (kind === '027') { h.s.groups = []; } h.load('P1'); ok(!h.asked() && !h.s.nameAsk, t('only a trace: nobody is asked')); eq([roles(kind, h.s, 'Tom Ek'), roles(kind, h.s, 'Nia Cole')], [1, 0], t('... she starts empty and his is kept')); }
    { const h = cls(W, kind, { pair: false, n: kind === '002' ? 8 : 10 }); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); if (kind === '027') h.s.groups = []; h.load('P1'); ok(!!h.asked(), t('ten groupings are more than a trace, when the id says that it may be the same')); }
    { const h = cls(W, kind, { pair: false, n: kind === '002' ? 7 : 9 }); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); if (kind === '027') h.s.groups = []; h.load('P1'); ok(!h.asked(), t('one less is not')); }
    { const h = cls(W, kind, { pair: false, n: 12 }); h.hub({ P1: P1.filter(x => x[0] !== 'a1').concat([['n1', 'Nia Cole']]), P2 }); h.load('P1'); ok(!h.asked(), t('one leaves and another one comes: memory alone is no reason to ask')); eq(roles(kind, h.s, 'Tom Ek'), 12, t('... and it is kept')); }
    { const h = cls(W, kind, { pair: false, n: 12 }); h.hub({ P1: P1.filter(x => x[0] !== 'a1').concat([['n1', 'Tomas Ek']]), P2 }); h.load('P1'); ok(!!h.asked(), t('... but it is when a name is shared')); }
    { const h = cls(W, kind); h.hub({ P1: P1.filter(x => x[0] !== 'a1').concat([['n1', 'Nia Cole']]), P2 }); h.load('P1'); ok(!!h.asked(), t('... and so is a pair or a mark, whatever the names')); }
    { const h = cls(W, kind); h.hub({ P1: row(P1, 'a1', 'x').map(x => (x[1] === 'x' ? ['n9', 'Tom Ek'] : x)), P2 }); h.load('P1'); const q = h.asked(); ok(q && q.pairs[0].startsWith('Tom Ek, a new entry on the roster ('), t('a namesake with a new id is asked about')); ok(!judged(kind, h.s, 'Tom Ek') && judged(kind, h.s, 'Tom Ek (earlier)'), t('... and starts empty')); }
    { const h = cls(W, kind); h.load('P2'); ok(h.asked().pairs[0].startsWith('Tom Ek, now the one of P2 ('), t('another class with a namesake')); h.answer([false]); h.load('P1'); ok(kind === '027' || h.s.keepApart.some(p => p.includes('Ana Li')), t('... the pair is still there')); eq(h.s.nameAsk ? h.s.nameAsk.map(x => x.from) : [], ['Tom Ek (earlier)'], t('back to the first class: only the namesake is a question')); }
    { const h = cls(W, kind); h.hub({ P1, P2: P2.slice(1) }); h.load('P2'); h.load('P1'); ok(!h.asked() && judged(kind, h.s, 'Tom Ek') && roles(kind, h.s, 'Ana Li') === 1, t('another class and back, no namesake: nobody is asked and nothing is gone')); }
    { const h = cls(W, kind); h.hub({ P1: P1.slice(1), P2 }); h.load('P1'); h.hub({ P1: P1.slice(1).concat([['n1', 'Tom Ek']]), P2 }); h.load('P1'); ok(h.asked() && h.asked().pairs[0].startsWith('Tom Ek, on the list again ('), t('off the roster and back is asked about')); }
    { const h = cls(W, kind); h.type(['Ana Li', 'Kai Roth', 'Mia Cole', 'Leo Paz']); ok(!h.asked() && judged(kind, h.s, 'Tom Ek'), t('typed away: kept without a question')); h.type(['Tom Ek', 'Ana Li', 'Kai Roth', 'Mia Cole', 'Leo Paz']); ok(!!h.asked(), t('... typed again: asked')); }
    { const h = cls(W, kind); h.type(['Tom Eck', 'Ana Li', 'Kai Roth', 'Mia Cole', 'Leo Paz']); h.answer([true]); ok(judged(kind, h.s, 'Tom Eck'), t('typed in another spelling, and the same')); h.load('P1'); eq(h.asked() && h.asked().pairs.length, 1, t('... loaded in the old spelling: asked, for the words differ')); }
    { const h = cls(W, kind); h.type(P2.map(x => x[1])); ok(h.asked() && h.asked().pairs[0].startsWith('Tom Ek, also on the new list ('), t('another class pasted over it: the namesake is asked about')); eq(h.s.rosterName, '', t('... and it follows no roster')); }
    { const names = P1.map(x => [null, x[1]]), h = cls(W, kind, { p1: names }); ok(!h.asked(), t('names only: nothing to ask')); h.hub({ P1, P2 }); h.load('P1'); const q = h.asked();
      ok(q && q.pairs.length === 5 && /only a list of names/.test(q.text) && q.buttons.length === 3 && q.focus === 'cancel', t('the first ids: one question for everybody, and the safe answer is not now'));
      ok(judged(kind, h.s, 'Tom Ek') && !Object.keys(h.s.idNames).length && !JSON.stringify(h.s.groupHistory || '').includes('i:'), t('... until then it stays a list of names'));
      const wait = plain(h.s); h.answer([true, true, true, true, true]); eq(h.s.idNames, Object.fromEntries(P1), t('... all the same: the ids are taken')); ok(judged(kind, h.s, 'Tom Ek'), t('... and everything stays')); h.load('P1'); ok(!h.asked(), t('... never again'));
      h.s = wait; h.reopen(); h.answer([false, true, true, true, true]); ok(!judged(kind, h.s, 'Tom Ek') && judged(kind, h.s, 'Tom Ek (earlier)'), t('... another Tom: kept apart')); h.hub({ P1: row(P1, 'a2', 'Ana Lee'), P2 }); h.load('P1'); ok(kind === '027' ? true : h.asked() && h.asked().pairs[0].startsWith('Ana Li → Ana Lee'), t('... and from then on the ids tell')); }
    { const h = cls(W, kind); h.hub({ P1: P1.slice(1), P2 }); h.load('P1'); ok(h.same('Tom Ek', 'Leo Paz') === false, t('two who were in one group are not one student')); h.type(['Ana Li', 'Kai Roth', 'Mia Cole', 'Leo Paz', 'Uma Ek', 'Sam Lind']); ok(h.same('Tom Ek', 'Uma Ek') && judged(kind, h.s, 'Uma Ek'), t('Same student as...')); ok(JSON.stringify(h.s).indexOf('Tom Ek') === -1 || kind === '022', t('... and nothing is left under the old name')); }
    { const h = hands(W, kind), before = plain(EMPTY[kind]()); h.hub({ P1: P1.map(x => [null, x[1]]) }); h.type(['Tom Ek', 'Ana Li']); eq(Object.keys(h.s).sort(), Object.keys(before).sort(), t('a class that never had a question has no new field')); }
  }
  for (const [n, want] of [[3, 0], [4, 5]]) { const h = cls(W, '022', { pair: false, n }); h.hub({ P1: P1.map(x => ['n' + x[0], x[1]]), P2 }); h.load('P1'); eq(h.asked() ? h.asked().pairs.length : 0, want, `022: a class made again with new ids after ${n} labs`); }
  { const h = cls(W, '002'); h.rate('Tom Ek', 4); h.rate('Ana Li', 2); h.load('P1'); eq(h.s.names.split('\n').slice(0, 2), ['Tom Ek, 4', 'Ana Li, 2'], '002: a load keeps the ratings');
    h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); eq([h.s.names.split('\n')[0], h.s.awayRatings], ['Nia Cole', { 'Tom Ek': 4 }], '002: a rating does not pass to the child on his row'); ok(/a rating of 4/.test(h.asked().pairs[0]), '002: ... and is in the question');
    const wait = plain(h.s); h.rate('Nia Cole', 1); ok(/the rating on the list stays/.test(h.asked().pairs[0]), '002: ... which says when both have one'); h.answer([true]); eq([h.s.names.split('\n')[0], h.s.awayRatings], ['Nia Cole, 1', undefined], '002: ... the one on the list stays'); h.s = wait; h.reopen(); h.answer([true]); eq(h.s.names.split('\n')[0], 'Nia Cole, 4', '002: the same student has the rating again'); }
  { const h = cls(W, '002'); h.s.projectTeams = { v: 1, teams: [{ name: 'Red', members: ['Tom Ek', 'Kai Roth'], tasks: '' }] }; h.s.absentNames = ['Tom Ek']; h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); eq([h.s.projectTeams.teams[0].members[0], h.s.absentNames], ['Tom Ek', ['Tom Ek']], '002: the team place and the absent mark wait'); h.answer([true]); eq([h.s.projectTeams.teams[0].members[0], h.s.absentNames], ['Nia Cole', ['Nia Cole']], '002: ... and go along'); }
  { const h = cls(W, '022'); h.s.absent = ['Tom Ek']; h.s.lastGroups[0].locked = true; h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); ok(h.s.lastGroups[0].members.some(m => m.name === 'Tom Ek') && !h.s.lastGroups[0].members.some(m => m.name === 'Nia Cole'), '022: the last groups are as they were made'); ok(/a place in Group 1/.test(h.asked().pairs[0]), '022: a kept group is said'); h.answer([true]); ok(h.s.lastGroups[0].members.some(m => m.name === 'Nia Cole') && h.s.absent[0] === 'Nia Cole', '022: the same student: her place and mark'); }
  { const h = cls(W, '027', { n: 3 }); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); ok(h.s.meetings.every(m => m.groups[0].assignment.some(a => a.name === 'Tom Ek')) && h.s.groups[0].members.includes('Tom Ek'), '027: meetings and the circle are his'); h.answer([true]); ok(h.s.meetings.every(m => m.groups[0].assignment.some(a => a.name === 'Nia Cole')) && h.s.groups[0].members.includes('Nia Cole'), '027: ... or hers, when she is the same student'); }
  { const h = cls(W, '002', { pair: false }); h.rate('Tom Ek', 4); h.hub({ P1: P1.filter(x => x[0] !== 'a1').concat([['n1', 'Nia Cole']]), P2 }); h.load('P1'); ok(h.asked() && h.asked().pairs[0].startsWith('Tom Ek → Nia Cole (a rating of 4'), '002: a rating is asked about by itself'); }
  { const h = cls(W, '002', { p1: P1.map(x => [null, x[1]]) }); h.rate('Tom Ek', 4); h.hub({ P1, P2 }); h.load('P1'); ok(/^Tom Ek \(a rating of 4, /.test(h.asked().pairs[0]), '002: the first ids: the rating is said'); h.answer([false, true, true, true, true]); eq([h.s.names.split('\n')[0], h.s.awayRatings], ['Tom Ek', { 'Tom Ek (earlier)': 4 }], '002: ... another Tom has no rating'); }
  { const h = cls(W, '022'); h.hub({ P1: row(P1, 'a1', 'Nia Cole'), P2 }); h.load('P1'); h.answer(null); h.load('P1'); eq(h.s.nameAsk.map(x => x.to), ['Nia Cole'], '022: not answered, loaded again: it waits still'); ok(!h.asked(), '022: ... and does not open by itself'); h.pair('Nia Cole', 'Ana Li'); h.reopen(); const wait = plain(h.s); h.answer([true]); eq(h.s.keepApart.map(p => p.slice().sort().join()), ['Ana Li,Nia Cole'], '022: a pair both have is one pair');
    h.s = wait; h.hub({ P1: P1.slice(1), P2 }); h.load('P1'); ok(!h.s.nameAsk && judged('022', h.s, 'Tom Ek'), '022: she is gone too: no question about nobody, and his pair is kept'); }
  /* two rows change places, and one child takes the name of another who leaves */
  { const h = cls(W, '022', { n: 2 }), a = plain(h.s.history); h.hub({ P1: row(row(P1, 'a1', 'Ana Li'), 'a2', 'Tom Ek').reverse(), P2 }); h.load('P1'); h.answer(h.s.nameAsk.map(() => false)); eq([h.s.history['Tom Ek (earlier)'], h.s.history['Ana Li (earlier)'], h.s.history['Tom Ek']], [a['Tom Ek'], a['Ana Li'], undefined], '022: two names change places: nobody has what the other did'); }
  /* a store of the version before, with ids it learned by itself, loads without a question */
  { const h = cls(W, '022'); delete h.s.rosterRolls; h.load('P1'); ok(!h.asked(), 'a store of the version before: loaded without a question'); }
  /* words */
  { const w = plain(G.words(W.JSON.parse('[{"from":"Tom Ek","to":"Nia Cole","kind":"renamed","how":"","say":"kept apart from Ana Li"},{"from":"Ada Paz","to":"Ada Pas","kind":"renamed","how":"","say":"12 roles"}]'), W.JSON.parse('{"0":true}'), {})); eq(w.buttons, [['keep', 'The same for 1, keep the others apart'], ['cancel', 'Not now']], 'the words of the buttons'); ok(/start empty/.test(w.text), 'it says what happens to the others'); }
}

/* twenty everyday school years: 36 weeks of 25 students, groups each week, spelling mended twice, two leave, two come */
async function years(W) {
  const F = 'Tom Ada Nia Kai Jon Mia Leo Zoe Ana Bea Max Ivy Sam Uma Eli Gia Hal Ina Jan Kim Lia Moe Noa Oli Pia Quy Ray Sue Ted Una'.split(' '), S = 'Ek Cole Byron Lind Oduya Li Roth Paz Shaw Nash Boyd Diaz Ford Gray Hale Kerr Lamb Mora Nunn Ortiz Page Reid Sosa Todd Vega Webb York Zink Abel Bray'.split(' ');
  const out = {};
  for (const kind of KINDS) {
    const asked = [];
    for (let y = 0; y < 20; y++) {
      const h = hands(W, kind), named = y % 4 === 0; let next = 25, count = 0;
      let list = Array.from({ length: 25 }, (_, i) => ['s' + i, F[i] + ' ' + S[(i * 7 + y) % 30]]);
      const hub = () => h.hub({ P1: named && !hub.ids ? list.map(x => [null, x[1]]) : list }), load = () => { hub(); h.load('P1'); const q = h.asked(); if (q) { count++; h.answer(h.s.nameAsk.map(x => x.kind === 'first' || x.from.split(' ')[0] === x.to.split(' ')[0])); } };
      load();
      for (let w = 0; w < 36; w++) {
        if (w === 6 && named) { hub.ids = true; load(); }
        if (w === 9 || w === 22) { const i = (w + y) % list.length; list[i] = [list[i][0], list[i][1] + 'e']; load(); }                                     // a last name mended on its row
        if (w === 12 || w === 25) { list.splice((w * 3 + y) % list.length, 1); if (y % 2) load(); }                                       // one leaves; the teacher loads then, or only when the next one has come
        if (w === 14 || w === 26) { list.push(['s' + next, F[next] + ' ' + S[(next * 5 + y) % 30]]); next++; load(); }
        h.group(Array.from({ length: list.length }, (_, i) => ['Recorder', 'Reporter', 'Timer', 'Builder'][i % 4] + (i > 3 ? i : '')), 4);
        if (w === 2) { const n = parse(h.s.names || h.s.students).map(x => x.name); if (kind === '027') n.slice(0, 20).forEach(x => h.mark(x)); else { h.pair(n[1], n[7]); h.pair(n[3], n[9]); h.pair(n[4], n[12]); } if (kind === '002' && y % 2) n.forEach((x, i) => h.rate(x, 1 + (i % 5))); }
      }
      asked.push(count);
    }
    out[kind] = asked;
  }
  return out;
}

async function chains(W, seeds, first, show) {
  const out = {};
  for (const kind of KINDS) { const st = { show }; for (let i = first; i < first + seeds; i++) { await chain(kind, i, hands(W, kind), st); if (!show && st.said) break; } out[kind] = st; }
  return out;
}

const W = world();
rule(W);
const r = await chains(W, SEEDS, FIRST, 4);
for (const [kind, st] of Object.entries(r)) {
  ok(!st.said, `${kind}: ${st.said} chains went wrong`);
  console.log(`${kind}: ${st.chains} chains, ${st.steps} steps, ${st.groupings} groupings, ${st.pairs || 0} pairs made, ${st.asked} questions, ${st.ticked} ticks, ${st.same || 0} times "the same student as": lost ${st.lost || 0}, misfiled ${st.misfiled || 0}; pairs lost ${st.pairLost || 0}, pairs misfiled ${st.pairMisfiled || 0}`);
}
const y = await years(W);
for (const [kind, l] of Object.entries(y)) { console.log(`${kind}: questions in twenty everyday years: ${l.join(' ')} (mean ${(l.reduce((a, b) => a + b) / 20).toFixed(1)})`); ok(Math.max(...l) <= 5, `${kind}: more than five questions in a year`); }

const MUTANTS = [
  ['an id keeps its memory whoever has it', "if (own(ids, id) && ids[id] !== name) { h = H1.rekey(h, k, free(name)); }", ''],
  ['a pair is no reason to ask', "if (a.length) o.strong.push(pairWords(a, 'keep-apart', 'kept apart from'));\n        if (t", "if (a.length) o.more.push('x');\n        if (t"],
  ['a pair is no reason to ask (022)', "if (a.length) o.strong.push(pairWords(a, 'keep-apart', 'kept apart from'));\n        if (r", "if (a.length) o.more.push('x');\n        if (r"],
  ['a rating is no reason to ask', "o.strong.push('a rating of ' + s.awayRatings[name])", "o.more.push('a rating of ' + s.awayRatings[name])"],
  ['a mark is no reason to ask', "o.strong.push('discussion marks from '", "o.more.push('discussion marks from '"],
  ['every trace is asked about', "if (!(w.strong.length || (linked && w.light.length) ||", "if (!(w.say ||"],
  ['memory alone, for any two', 'linked && w.light.length', 'w.light.length'],
  ['a class made again is not asked about', 'back >= MANY && w.part', 'false'],
  ['no light question at all', 'linked && w.light.length', 'false'],
  ['the pairs do not move', "movePairs(s, 'keepApart', from, to); movePairs", 'movePairs'],
  ['the pairs do not move (022)', "movePairs(s, 'keepApart', from, to); moveMark", 'moveMark'],
  ['the memory does not move', 'h = moveMemory(h, moves, ids);', ''],
  ['what two names have is not put together', 'if (both.length) h.roles[h.keys.indexOf(k)] = both;', ''],
  ['the ids are not carried', "out[i] = to[ids[i]] || ids[i];", "out[i] = ids[i];"],
  ['the first ids are taken', "var first = !typed && !turned", 'var first = false && !turned'],
  ['the ids of the first load are learned before the answer', "if (first) Object.keys(rows).forEach(function (i) { if (!own(ids, i)) delete s.idNames[i]; });", ''],
  ['the ids are never learned', "if (x.id && hit) ids[x.id] = hit;", ''],
  ['a class that comes back is a new one', "if (roll) {", 'if (false) {'],
  ['a class that comes back is believed by its names', "roll.filter(function (x) { return Object.keys(rows).some(function (i) { return ids[i] === x; }); })", 'roll.slice()'],
  ['the ratings of a loaded list are lost', "put(s.awayRatings, p.name, p.skill);", ''],
  ['a rating is written over', "return p.skill === null || p.skill === undefined ? p.name + ', ' + w[p.name] : line;", "return p.name + ', ' + w[p.name];"],
  ['the question is forgotten at the next load', "asks.push({ from: spell[x.from] || x.from, to: spell[x.to] || x.to, kind: x.kind, how: x.how });", ''],
  ['a question about somebody who is not there', "return on[x.to] && own(all, x.from) &&", 'return own(all, x.from) &&'],
  ['the absent mark goes while the question waits', "|| arr(s.nameAsk).some(function (a) { return a.from === x; })", ''],
  ['meetings do not move', "if (a && a.name === from) a.name = to;", ''],
  ['discussion marks do not move', 'root.NscAssess.rename(m, from, to);', ''],
  ['the place does not move (022)', "if (m && m.name === from) m.name = to;", ''],
  ['a pair twice', 'if (p[0] === p[1] || had[k]) return false;', '']
];
quiet = true;
let caught = 0;
for (const [name, a, b] of MUTANTS) {
  if (SRC.split(a).length !== 2) { quiet = false; ok(false, `mutant "${name}": its text is there ${SRC.split(a).length - 1} times`); quiet = true; continue; }
  const keep = [passed, failed]; failed = 0; seen.length = 0; let hit = false;
  const log = console.log; console.log = () => {};
  try { const M = world(SRC.replace(a, () => b)); rule(M); hit = failed > 0; if (!hit) hit = Object.values(await chains(M, 200, 1, 0)).some(s => s.said); } catch (e) { hit = true; }
  console.log = log; [passed, failed] = keep; quiet = false; ok(hit, `mutant not noticed: ${name}`); quiet = true; if (hit) caught++;
}
console.log(`${caught} of ${MUTANTS.length} mutants noticed`);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
