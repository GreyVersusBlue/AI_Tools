// hub-names.test.mjs: the rule of Tools/class-roster-hub/hub-names.js (AI-508) without a page, and mutants of it: each part of the rule, taken
// out, has to turn a case red. Plus twenty everyday school years: how often is the question asked?
//
//   node Tools/class-roster-hub/test/hub-names.test.mjs   (npm run test:hub-names-core)
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const ASK = read('missing-work-tracker/leave-ask.js'), SRC = read('class-roster-hub/hub-names.js');
const load = src => { const w = {}; w.window = w; vm.createContext(w); vm.runInContext(ASK, w); vm.runInContext(src, w); return w.HubNames; };
const R = (id, name, preferred = '', say = '') => ({ id, name, preferred, say });

/* one save: rows on the screen over what is stored; ticks = true (all), false, or { 'to name': true } */
function run(N, base, rows, ticks, o = {}) {
  const has = o.has || (r => [r.preferred && 'goes by ' + r.preferred, r.say].filter(Boolean).join(', '));
  const p = N.plan({ roster: 'P1', rows: N.tidy(rows, base, 120), base, archived: o.archived || [], removed: o.removed || {}, gone: o.gone || {}, has, into: o.into || '' });
  const t = {}; p.pairs.forEach(x => { t[x.id] = ticks === true || (ticks && ticks[x.to] === true); });
  let k = 0; const s = N.settle(p, t, () => 'new' + ++k);
  return { asked: p.pairs.map(x => `${x.kind}: ${x.from} > ${x.to}`), list: s.students.map(x => [x.id, x.name, x.preferred, x.say].join('/')), away: s.archive.map(x => x.id + '/' + x.name + '/' + x.preferred), back: s.back, flags: s.flags, left: p.leavers.map(x => x.rec.name) };
}
const T = R('t', 'Tom Ek', 'Tommy'), A = R('a', 'Ada Ruiz', 'Addie'), B = R('b', 'Ben Ott'), C = R('c', 'Mia Kim', '', 'MEE-a'), L = [T, A, B, C];

function cases(N) {
  const bad = [], eq = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) bad.push(`${what}: ${g}, not ${w}`); };
  const rows = (...l) => l;
  let r = run(N, L, rows(R('t', 'Nia Cole', 'Tommy'), A, B, C), false);
  eq(r.asked, ['renamed: Tom Ek > Nia Cole'], 'typed over is asked about'); eq(r.list[0], 'new1/Nia Cole//', 'not ticked: a new id and nothing of Tom'); eq(r.away, ['t/Tom Ek/Tommy'], '... and Tom is archived with what is his');
  r = run(N, L, rows(R('t', 'Tom Eck', 'Tommy'), A, B, C), true);
  eq([r.list[0], r.away], ['t/Tom Eck/Tommy/', []], 'ticked: the id and all of it stay');
  r = run(N, L, rows(R('t', 'Nia Cole', 'Nini'), A, B, C), false);
  eq([r.list[0], r.away], ['new1/Nia Cole/Nini/', ['t/Tom Ek/Tommy']], 'what was typed for the new name is the new one\'s, and Tom keeps his');
  r = run(N, L, rows(T, A, R('b', 'Bea Ott'), C), false);
  eq([r.asked, r.list[2], r.away], [[], 'new1/Bea Ott//', []], 'nothing to lose: no question, a new id, nobody archived');
  r = run(N, L, rows(T, A, R('b', 'Bea Ott'), C), false, { has: x => (x.id === 'b' ? '3 points entries' : '') });
  eq([r.asked, r.away], [['renamed: Ben Ott > Bea Ott'], ['b/Ben Ott/']], 'records in another tool are something');
  for (const same of ['TOM EK', 'Tom   Ek', 'Ek, Tom']) { r = run(N, L, rows(R('t', same, 'Tommy'), A, B, C), false); eq([r.asked, r.list[0].slice(0, 2)], [[], 't/'], `${same} passes without a word`); }
  r = run(N, [R('l', 'Li Ana', 'Lili'), A], rows(R('l', 'Ana Li', 'Lili'), A), false); eq([r.asked, r.list[0]], [['renamed: Li Ana > Ana Li'], 'new1/Ana Li//'], 'another order of the same words is asked about');
  r = run(N, [R('l', 'Li Ana', 'Lili'), A, B, C, T], rows(A, B, R('', 'Ana Li'), C, T, R('', 'Zoe Day')), true); eq(r.asked, ['renamed: Li Ana > Ana Li'], '... from the text list too, wherever it stands');
  r = run(N, L, rows(R('t', 'Ada Ruiz', 'Tommy'), R('a', 'Tom Ek', 'Addie'), B, C), false);
  eq([r.asked, r.list.slice(0, 2), r.away], [[], ['a/Ada Ruiz/Addie/', 't/Tom Ek/Tommy/'], []], 'two names exchanged: everything stays with its name');
  const twins = [R('1', 'Tom Ek', 'one'), R('2', 'Ek, Tom', 'two')];
  r = run(N, twins, rows(R('', 'Ek, Tom'), R('', 'Tom Ek')), false); eq([r.asked, r.list], [[], ['2/Ek, Tom/two/', '1/Tom Ek/one/']], "'Tom Ek' and 'Ek, Tom' on one list keep their own");
  r = run(N, twins, rows(R('', 'TOM EK'), R('', 'Zoe Day')), false); eq(r.list[0], '1/TOM EK/one/', '... the exact name first'); eq(r.asked, ['renamed: Ek, Tom > Zoe Day'], '... and the other is asked about');
  r = run(N, twins, rows(R('1', 'Tom Ek', 'one'), R('2', 'Tom  Ek', 'two')), false); eq([r.list, r.away], [['1/Tom Ek/one/'], ['2/Ek, Tom/two']], 'one row for a name: that of the student who has it');
  r = run(N, L, rows(R('t', 'Ada Ruiz', 'Tommy'), A, B, C), false); eq([r.list, r.away], [['a/Ada Ruiz/Addie/', 'b/Ben Ott//', 'c/Mia Kim//MEE-a'], ['t/Tom Ek/Tommy']], 'a name typed a second time takes nothing from its student');
  r = run(N, L, rows(R('t', '', 'Tommy'), A, B, C), false); eq([r.asked, r.away, r.left], [[], ['t/Tom Ek/Tommy'], ['Tom Ek']], 'a name made empty: archived');
  r = run(N, L, rows(A, B, C), false, { removed: { t: true } }); eq([r.asked, r.away], [[], []], 'the Remove button removes');
  r = run(N, L, rows(A, B, C, R('x', 'Tom Ek')), false, { removed: { t: true } }); eq([r.asked, r.list[3], r.away], [['removed: Tom Ek > Tom Ek'], 'x/Tom Ek//', []], 'removed and typed again: asked, and not ticked he stays off');
  r = run(N, L, rows(A, B, C, R('x', 'Tom Ek')), true, { removed: { t: true } }); eq(r.list[3], 't/Tom Ek/Tommy/', '... ticked, everything is back');
  r = run(N, [A, B], rows(A, B, R('x', 'Ek, Tom')), true, { archived: [T] }); eq([r.asked, r.list[2], r.back, r.flags], [['again: Tom Ek > Ek, Tom'], 't/Ek, Tom/Tommy/', ['t'], [['x', 't']]], 'the name of an archived student is back: asked, and ticked it is all back, with a flag pressed meanwhile');
  r = run(N, [A, B], rows(A, B, R('x', 'Tom Ek')), false, { archived: [T] }); eq([r.list[2], r.back, r.away], ['x/Tom Ek//', [], []], '... not ticked he starts new');
  r = run(N, [A, B], rows(A, B, R('t', 'Eva Kim')), false, { archived: [T] }); eq(r.list[2], 'new1/Eva Kim//', 'the id of an archived student goes to nobody');
  r = run(N, [A, B], rows(A, B, R('t', 'Eva Kim')), false, { gone: { t: true } }); eq(r.list[2], 'new1/Eva Kim//', '... nor one that another tab gave up');
  r = run(N, twins, rows(R('2', 'Tom Ek', 'two'), R('1', 'Tom Ek', 'uno')), false); eq([r.list, r.away], [['1/Tom Ek/uno/'], ['2/Ek, Tom/two']], '... with what was typed into it');
  r = run(N, [R('1', 'Tom Ek', 'one'), R('2', 'Tom Ek', 'two')], rows(R('2', 'Tom Ek', 'two')), false); eq([r.list, r.away], [['2/Tom Ek/two/'], ['1/Tom Ek/one']], 'two records of one name (another tool took one off the list): the row keeps its own');
  r = run(N, [R('1', 'Tom, Ek', 'one')], rows(R('', 'Ek Tom'), R('', 'Tom,Ek')), false); eq([r.list, r.away], [['new1/Ek Tom//', 'new2/Tom,Ek//'], ['1/Tom, Ek/one']], 'two rows with the words of one student: neither takes his things');
  r = run(N, [R('1', 'Tom, Ek', 'one'), R('2', 'Tom,Ek', 'two')], rows(R('', 'Ek Tom')), false); eq([r.list, r.away.length], [['new1/Ek Tom//'], 2], 'one row with the words of two students: it takes nobody\'s');
  /* the text list: no ids */
  const by = (...n) => n.map(x => R('', x));
  eq(run(N, L, by('Tom Eck', 'Ada Ruiz', 'Ben Ott', 'Mia Kim'), false).asked, ['renamed: Tom Ek > Tom Eck'], 'a line of the text list changed: asked about');
  eq(run(N, L, by('Ada Ruiz', 'Zoe Day', 'Ben Ott', 'Mia Kim', 'Tom Lee'), false).asked, ['renamed: Tom Ek > Tom Lee'], 'a first name in common, wherever it stands');
  eq(run(N, L, by('Eva Ek', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day'), false).asked, ['renamed: Tom Ek > Eva Ek'], 'a last name in common');
  eq(run(N, L, by('Zoe Day', 'Ada Ruiz', 'Ben Ott', 'Eva Lee', 'Leo Cole'), false).asked, [], 'most of the list is new: another class, no guesses');
  eq(run(N, L.concat(R('d', 'Kai Li', 'K'), R('e', 'Leo Day')), by('Zoe Lee', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Eva Cole', 'Leo Day', 'Sam Cole'), false).asked, ['renamed: Tom Ek > Zoe Lee', 'renamed: Kai Li > Eva Cole'], 'the same place on the list, when as many left there as came');
  const all = L.concat(R('d', 'Kai Li', 'K'));
  eq(run(N, all, by('Tom B. Ek', 'Ada M. Ruiz', 'Mia K. Kim', 'Kai Li', 'Ben X. Ott'), false).asked, ['renamed: Tom Ek > Tom B. Ek', 'renamed: Ada Ruiz > Ada M. Ruiz', 'renamed: Mia Kim > Mia K. Kim'], 'a whole list with middle initials: asked about, whatever part of it is new');
  eq(run(N, [R('t', 'Tom B. Ek', 'Tommy'), A, C], by('Ek, Tom', 'Zoe Day', 'Eva Lee'), false).asked, ['renamed: Tom B. Ek > Ek, Tom'], '... and left out, in the other spelling');
  eq(run(N, L, by('Tom A. Ek', 'Tom B. Ek', 'Zoe Day'), false).asked, [], '... but not when two came with these words');
  eq(run(N, [R('1', 'Tom A. Ek', 'x'), R('2', 'Tom B. Ek', 'y'), B], by('Tom Ek', 'Zoe Day', 'Eva Lee'), false).asked, [], '... or two left');
  eq(run(N, L, by('Tom Lee', 'Zoe Day', 'Eva Cole', 'Leo Cole'), false).asked, [], '... and the first word alone is no reason in a list of new names');
  eq(run(N, [R('l', 'Leo Day', 'L'), R('d', 'Day B. Leo', 'D')], by('Leo Q Day', 'Day Leo'), false).asked, ['renamed: Leo Day > Leo Q Day', 'renamed: Day B. Leo > Day Leo'], '... before the same words in another order');
  const two = [R('1', 'Tom A. Ek', 'x'), R('2', 'Tom B. Ek', 'y'), B, C, R('d', 'Kai Li', 'K')], rest = ['Ben Ott', 'Mia Kim', 'Kai Li'];
  eq(run(N, two, by('Tom Bo Ek', 'Tom Al Ek', ...rest), false).asked, ['renamed: Tom B. Ek > Tom Bo Ek', 'renamed: Tom A. Ek > Tom Al Ek'], 'two Toms, each with the initial that fits, whatever the order');
  eq(run(N, two, by('Tom Cy Ek', 'Tom Dan Ek', ...rest), false).asked, [], '... and none that fits: nothing is offered, not by the place on the list either');
  eq(run(N, two, by('Tom Bo Ek', 'Tom Cy Ek', ...rest), false).asked, ['renamed: Tom B. Ek > Tom Bo Ek'], '... one that fits: that one, and the other is not guessed');
  eq(run(N, two, by('Tom Ek', ...rest), false).asked, [], '... one came where two left');
  eq(run(N, [two[0], ...two.slice(2)], by('Tom Al Ek', 'Tom Ann Ek', ...rest), false).asked, [], '... one left, and the initial fits both who came');
  eq(run(N, [...two, R('t', 'Tom Day', 'T'), R('e', 'Leo Day'), R('z', 'Zoe Li')], by('Tom Ek', ...rest, 'Leo Day', 'Zoe Li'), false).asked, [], '... nor another Tom for him');
  eq(run(N, [R('1', 'Tom Ek', 'x'), ...two.slice(2), R('e', 'Leo Day'), R('z', 'Zoe Li')], by('Tom A. Ek', 'Tom B. Ek', 'Tom Cole', ...rest, 'Leo Day', 'Zoe Li'), false).asked, [], '... nor the other way round');
  const six = L.concat(R('k', 'Kai Li', 'K'), R('e', 'Leo Day'));
  eq(run(N, six, by('Zoe Li', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Eva Ek', 'Leo Day'), false).asked, ['renamed: Kai Li > Zoe Li', 'renamed: Tom Ek > Eva Ek'], 'a last name in common goes before the place');
  eq(run(N, six, by('Zoe Lee', 'Eva Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Leo Day'), false).asked, [], 'two came where one left: no guess');
  r = run(N, L, by('Ben Ott', 'Mia Kim'), false); eq([r.asked, r.away.sort()], [[], ['a/Ada Ruiz/Addie', 't/Tom Ek/Tommy']], 'taken out of the text list: archived with what is theirs');
  r = run(N, L, rows(R('t', 'Tom Eck', 'Tommy'), A), true, { into: 'P9' }); eq([r.list[0], r.away, r.left], ['t/Tom Eck/Tommy/', [], []], 'saved under another name: nobody leaves the old class');
  /* two tabs */
  /* typed here, and the same thing changed in the other tab: q.take = the answers */
  const X = [R('t', 'Tom Ek', 'Tommy'), R('a', 'Ada Ruiz'), R('b', 'Ben Ott')], own = r => (r.preferred || r.say ? 'something' : '');
  const both = (now, mine, answer, q = {}) => { const o = { removed: {}, has: own, flags: () => [], ...q, take: {} }; let r = N.merge(X, now, mine, o); const text = r.clash.map(c => c.text), show = x => x.map(y => [y.id, y.name, y.preferred].join('/')).join(' '); if (answer === undefined) return [text, show(r)]; r.clash.forEach(c => { o.take[c.key] = answer; }); r = N.merge(X, now, mine, o); eq(r.clash, [], 'answered is answered'); return show(r); };
  const there = [X[0], R('a', 'Ada Ruiz', 'Adaline'), X[2]], mine = [X[0], R('a', 'Ada Ruiz', 'Addie'), X[2]];
  eq(both(there, mine), [['Ada Ruiz: goes by “Adaline” there, goes by “Addie” here'], 't/Tom Ek/Tommy a/Ada Ruiz/Adaline b/Ben Ott/'], 'one detail changed on both sides: a line, and until it is answered what was saved stays');
  eq([both(there, mine, false), both(there, mine, true)], ['t/Tom Ek/Tommy a/Ada Ruiz/Adaline b/Ben Ott/', 't/Tom Ek/Tommy a/Ada Ruiz/Addie b/Ben Ott/'], '... and each answer');
  eq(both(there, there), [[], 't/Tom Ek/Tommy a/Ada Ruiz/Adaline b/Ben Ott/'], '... the same on both sides: no line'); eq(both([X[0], R('a', 'Ada Ruiz', '', 'AH'), X[2]], mine)[0], [], '... two details of one student: no line');
  const off = [X[0], X[2]], rm = { removed: { a: true } };
  eq(both(there, off, undefined, rm), [['Ada Ruiz: changed there (goes by “Adaline”), taken off the list here'], 't/Tom Ek/Tommy a/Ada Ruiz/Adaline b/Ben Ott/'], 'taken off here, and given a detail there'); eq(both(there, off, true, rm), 't/Tom Ek/Tommy b/Ben Ott/', '... ticked: off');
  eq(both(X, off, undefined, { ...rm, flags: id => (id === 'a' ? ['no cold call'] : []) }), [['Ada Ruiz: changed there (no cold call), taken off the list here'], 't/Tom Ek/Tommy a/Ada Ruiz/ b/Ben Ott/'], '... or a flag'); eq(both(X, off, undefined, rm), [[], 't/Tom Ek/Tommy b/Ben Ott/'], '... or nothing: no line');
  eq(both(there, off)[0], [], '... out of the text list: she goes to the archived students, no line'); eq(both([X[0], R('a', 'Ada Roy'), X[2]], [X[0], R('a', ''), X[2]]), [['Ada Roy: changed there (Ada Ruiz before), taken off the list here'], 't/Tom Ek/Tommy a/Ada Roy/ b/Ben Ott/'], '... her row left blank, with a new name there and nothing to be archived for');
  const names = [[X[0], R('a', 'Ada Roy'), X[2]], [X[0], R('a', 'Nia Cole', 'Ni'), X[2]]]; eq(both(...names), [['Ada Ruiz: “Ada Roy” there, “Nia Cole” here'], 't/Tom Ek/Tommy a/Ada Roy/ b/Ben Ott/'], 'a new name on both sides: not ticked, nothing typed for the other name stays'); eq(both(...names, true), 't/Tom Ek/Tommy a/Nia Cole/Ni b/Ben Ott/', '... ticked');
  eq(both([...X, R('z', 'Zoe Day', 'Zo')], [...X, R('y', 'Zoe Day', 'Z')])[0], ['Zoe Day: goes by “Zo” there, goes by “Z” here'], 'added on both sides, each with a detail');
  { const now = [R('t', 'Tom Ek', 'Tomster'), X[1], X[2]], rows = N.merge(X, now, [R('t', 'Nia Cole', 'Ni'), X[1], X[2]], { take: {}, has: own }), p = N.plan({ roster: 'P', rows, base: now, archived: [], has: own }), end = yes => { const r = N.settle(p, { p0: yes }, () => 'new'); return [r.students[0].preferred, r.archive.map(x => x.preferred)]; };
    eq([end(false), end(true)], [['Ni', ['Tomster']], ['Tomster', []]], 'typed into the row of a new name, and changed there: a new student has what was typed, the same one what was saved'); }
  const m = (now, mine, opened = L) => N.merge(opened, now, mine).map(x => [x.id, x.name, x.preferred].join('/'));
  eq(m(L, [R('t', 'Tim Ek', 'Tommy'), A]), ['t/Tim Ek/Tommy', 'a/Ada Ruiz/Addie'], 'nothing stored meanwhile: the screen');
  eq(m([T, R('a', 'Ada Ruiz', 'Ad'), R('z', 'Zoe Day'), B, C], [R('t', 'Tom Ek', 'Tim'), A, B, C]), ['t/Tom Ek/Tim', 'a/Ada Ruiz/Ad', 'z/Zoe Day/', 'b/Ben Ott/', 'c/Mia Kim/'], 'the other tab\'s change and this one\'s, both');
  eq(m([A, B, C], L), ['a/Ada Ruiz/Addie', 'b/Ben Ott/', 'c/Mia Kim/'], 'taken off there, not touched here: off');
  eq(m([A, B, C], [R('t', 'Nia Cole', 'Tommy'), A, B, C]), ['/Nia Cole/', 'a/Ada Ruiz/Addie', 'b/Ben Ott/', 'c/Mia Kim/'], 'archived there and typed over here: the new name gets nothing of his');
  eq(m([A, B, C, R('z', 'Zoe Day', 'Zo')], [A, B, C, R('y', 'Zoe Day')], [A, B, C]).filter(x => /Zoe/.test(x)), ['z/Zoe Day/Zo'], 'added in both tabs: one student');
  eq(m([C, B, A, T], [T, A, B, R('c', 'Mia Kim', 'M')]).map(x => x[0]).join(''), 'cbat', 'sorted there: sorted'); eq(m([T, A, B, R('c', 'Mia Kim', 'M')], [C, B, A, T]).map(x => x[0]).join(''), 'cbat', '... and sorted here: sorted');
  /* the words */
  const w = (o, ticks, base = L, rw = rows(R('t', 'Nia Cole', 'Tommy'), A, B, C)) => N.words([N.plan({ roster: 'P1', rows: rw, base, archived: [], removed: {}, gone: {}, has: x => x.preferred && 'goes by ' + x.preferred, ...o })], ticks);
  let q = w({}, {}); eq([q.title, q.pairs, q.buttons[0][1]], ['Same student, new name?', ['Tom Ek → Nia Cole (goes by Tommy)'], 'Not the same: save as a new student'], 'the question'); eq(w({}, { '0p0': true }).buttons[0][1], 'The same student: save', '... ticked');
  eq(/stays in “P1”/.test(w({ into: 'P9' }, {}).text), true, '... saved under another name, he stays in the old class');
  q = w({}, { '0p1': true }, L, rows(R('t', 'Nia Cole', 'Tommy'), R('a', 'Zoe Day', 'Addie'), B, C)); eq([q.pairs.length, q.buttons[0][1]], [2, '1 is the same, 1 is new: save'], 'two at once');
  /* one student on two lists */
  const U = R('t', 'Tom Ek', '', 'TOM'), V = R('t', 'Tom E.', 'T', 'tt'), pair2 = N.both(T, V);
  eq(N.both(T, U), [], 'what one of the two has is not asked'); eq(N.oneOf(T, U, {}), R('t', 'Tom Ek', 'Tommy', 'TOM'), '... and goes on the one');
  eq(pair2.map(x => x.text), ['Tom Ek: “Tom Ek” there, “Tom E.” here', 'Tom Ek: goes by “Tommy” there, goes by “T” here'], 'what is not the same is asked');
  eq(N.oneOf(T, V, {}), R('t', 'Tom Ek', 'Tommy', 'tt'), 'not ticked: what is there'); eq(N.oneOf(T, V, { [pair2[1].key]: true }), R('t', 'Tom Ek', 'T', 'tt'), 'ticked: what is here');
  eq([{}, { [pair2[0].key]: true }, { [pair2[0].key]: true, [pair2[1].key]: true }].map(t => N.bothWords('P9', pair2, t).buttons[0][1]), ['Move, and keep what is there', 'Move, with what is ticked, and keep the rest', 'Move, with what is here'], 'the button');
  eq(N.ticksOf({ '0p0': true, '1p0': true, '10p1': true }, 1), { p0: true }, 'several classes: each its own ticks');
  return bad;
}

let failed = 0, passed = 0;
const say = (ok, t) => { if (ok) passed++; else { failed++; console.log('  FAIL ' + t); } };
const bad = cases(load(SRC)); bad.forEach(t => say(false, t)); if (!bad.length) passed++;

const MUTANTS = [
  ['ticks[bothKey(there, here, f)] === true ? here[f] :', 'false ? here[f] :', 'moved: a tick'],
  ['ticks[bothKey(there, here, f)] === true ? here[f] :', 'true ? here[f] :', 'moved: without a tick what is there stays'],
  [': there[f] || here[f]) || ', ': there[f]) || ', 'moved: what only the one here has'],
  ['&& there[f] !== here[f]; }).map(', '&& false; }).map(', 'moved: asked where they are not the same'],
  ['x.id && y.id === x.id && norm(y.name) === norm(x.name)', 'false', 'the row\'s own record first'],
  ['return free(y) && norm(y.name) === norm(x.name); })[0]; if (r) give', 'return false; })[0]; if (r) give', 'an exact name'],
  ['!of[i] && a[k].length === 1 &&', '!of[i] &&', 'only words that one row has'],
  ['&& b[k].length === 1 && free(b[k][0])) give', '&& free(b[k][0])) give', 'only words that one student has'],
  ['if (r.id && recs.some(', 'if (false && recs.some(', 'one row for a name'],
  ['if (a === b) r[f] = c;', 'if (false) r[f] = c;', 'what the other tab changed'],
  ['return;       // taken off', ';       // taken off', 'taken off in the other tab'],
  ['if ((m[f] || \'\') === (o[f] || \'\')) r[f] = \'\'; }); }', '}); }', 'nothing of one who was archived in the other tab'],
  ['t = twin(m);', 't = null;', 'added in both tabs'],
  ['if (order(mine, O) === order(opened, M)) {', 'if (false) {', 'the order of the other tab'],
  ['if (order(mine, O) === order(opened, M)) {', 'if (true) {', 'the order of this tab'],
  ['if ((!O[n.id] || stay[n.id]) && !M[n.id] && !taken[n.id]) {', 'if (false) {', 'who was added in the other tab'],
  ['if ((!O[n.id] || stay[n.id]) &&', 'if (!O[n.id] &&', 'who was taken off here and stays'],
  ['clash.push({ key: k, text: text });\n      return false;', 'return true;', 'nothing newer goes without a question'],
  ['clash.push({ key: k, text: text });\n      return false;', 'clash.push({ key: k, text: text });\n      return true;', 'what has no answer yet stays as it was saved'],
  ['if (own(q.take, k)) return q.take[k];', 'if (own(q.take, k)) return false;', 'the answer: what was typed here'],
  ['.concat([\'preferred\', \'say\'].filter(function (f) { return n[f] && n[f] !== (o[f] || \'\'); }).map(function (f) { return detail(f, n[f]); }), q.flags', '.concat(q.flags', 'a detail given to one who was taken off here'],
  ['q.flags ? q.flags(n.id) : []', '[]', 'a flag given to one who was taken off here'],
  ['if (stay[m.id]) { out.push(copy(n)); return; }', '', 'a row left blank here whose student stays'],
  ["(!own(q.removed || {}, n.id) && q.has && q.has(n))", 'false', 'one who goes to the archived students is not asked about'],
  ["if (norm(m.name) && key(m.name) !== key(o.name)", 'if (false', 'a new name on both sides'],
  ['(r.typed = r.typed || {})[f] = a;', '', 'what was typed for a new name'],
  ['if (!r[f] || (t[f] && t[f] !== r[f] && !mineGoes(t, f, r, t.name)))', 'if (!r[f])', 'added in both tabs, each with a detail'],
  ['if (words(r)) pairs.push(', 'if (true) pairs.push(', 'nothing to lose, no question'],
  ["[[q.archived || [], 'again'], [taken, 'removed']]", "[[taken, 'removed']]", 'an archived name that is back'],
  ["[[q.archived || [], 'again'], [taken, 'removed']]", "[[q.archived || [], 'again']]", 'a removed name that is back'],
  ["if (r) pair(i, r, 'renamed'); });", '});', 'typed over in its row'],
  ['hint(tokens);', '', 'another order of the words'],
  ['      initials();\n', '', 'a middle name put in'],
  ["return p[0] + ' ' + p.pop(); }", 'return p[0]; }', 'the first and the last word, both'],
  ['a[k].forEach(function (i) { shut[i] = true; });', '', 'two who came with these words'],
  ['shutRecs = shutRecs.concat(b[k]);', '', 'two who left with these words'],
  ['if (l.length === 1 && a[k].filter(function (x) { return fits(x, l[0]); }).length === 1) pair(', 'if (l.length) pair(', 'an initial that fits one alone'],
  ["split(' ')[0]; });", "split(' ')[9]; });", 'a first name in common'],
  ["split(' ').pop(); });", "split(' ')[9]; });", 'a last name in common'],
  ['        gaps();\n', '', 'the same place on the list'],
  ['b[k].length === a[k].length) a[k].forEach', 'true) a[k].forEach', 'as many left as came'],
  ['!(open.length > 1 && open.length * 2 > rows.length)', 'true', 'another class'],
  ['own(removed, r.id); }), taken', 'false; }), taken', 'whoever was removed'],
  ['if (!id || bad[id] || stays[id]) id = newId();', 'if (!id) id = newId();', 'a new id for a new student'],
  ['q.base.concat(q.archived || []).forEach', 'q.base.forEach', 'the id of an archived student'],
  ['Object.keys(q.gone || {}).forEach', '[].forEach', 'the id another tab gave up'],
  ['out.flags.push([row.id, rec.id]);', ';', 'a flag pressed before the save'],
  ["if (was && v === (was[f] || '')) v = '';", '', 'nothing of the earlier student in the row'],
  ['if (rec && was === rec) return v;', '', 'a detail taken out by hand stays out'],
  ["if (same && x.kind === 'again') out.back.push(rec.id);", '', 'back from the archive'],
  ["x.kind === 'renamed' && !q.into) out.archive.push(copy(x.rec));", 'false);', 'the earlier student is archived'],
  ['p.leavers.forEach(function (l) { out.archive.push(copy(l.rec)); });', '', 'whoever leaves is archived'],
  ['leavers: q.into ? [] : left', 'leavers: left', 'nobody leaves the old class'],
];
/* a detail taken out by hand */
{ const N = load(SRC), r = run(N, L, [R('t', 'Tom Ek', ''), A, B, C], false); say(r.list[0] === 't/Tom Ek//', 'a detail taken out by hand is out: ' + r.list[0]); }
for (const [a, b, what] of MUTANTS) {
  if (SRC.split(a).length !== 2) { say(false, `mutant "${what}": its line is there ${SRC.split(a).length - 1} times`); continue; }
  let red = false;
  try { const N = load(SRC.replace(a, () => b)); red = cases(N).length > 0 || run(N, L, [R('t', 'Tom Ek', ''), A, B, C], false).list[0] !== 't/Tom Ek//'; } catch (e) { red = true; }
  say(red, `mutant "${what}": nothing turned red`);
}

/* TWENTY EVERYDAY YEARS of 25 students: half have a preferred name, how to say it or a flag, and after September all have records in
   another tool. Two typos mended in the first minutes, two spellings later, two leave (Arch), two come, one is typed over, one list sorted. */
{
  const N = load(SRC); let a = 7; const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647, counts = [];
  for (let y = 0; y < 20; y++) {
    let list = Array.from({ length: 25 }, (_, i) => R('i' + i, `First${i} Last${i}`, rnd() < 0.3 ? 'nick' : '')), used = false, asked = 0, k = 0;
    const has = r => (r.preferred || used ? 'x' : ''), save = (rows, same) => { const p = N.plan({ roster: 'P1', rows, base: list, archived: [], removed: {}, gone: {}, has }); if (p.pairs.length) asked++; const t = {}; p.pairs.forEach(x => { t[x.id] = same; }); list = N.settle(p, t, () => 'n' + ++k).students; };
    const at = () => Math.floor(rnd() * list.length), over = (i, n) => list.map((r, j) => (j === i ? { ...r, name: n } : r));
    list = list.map(r => ({ ...r, preferred: '' })); save(over(at(), 'Mended One'), true); save(over(at(), 'Mended Two'), true);      // the first minutes: nothing is there yet
    if (asked) say(false, 'a typo mended in the first minutes asks');
    list.forEach(r => { if (rnd() < 0.3) r.preferred = 'nick'; }); used = true;
    save(over(at(), list[3].name + 'n'), true); save(over(at(), 'Mended Three'), true); list.splice(at(), 1); list.splice(at(), 1); save(list.concat(R('q', 'Came One')), true); save(list.concat(R('r', 'Came Two')), true); save(over(at(), 'Another Child'), false); save(list.slice().reverse(), true);
    counts.push(asked);
  }
  say(Math.max(...counts) <= 3, 'questions in a year: ' + counts.join(' '));
  console.log(`twenty everyday years: ${(counts.reduce((x, y) => x + y) / 20).toFixed(1)} questions a year, never more than ${Math.max(...counts)}`);
}
console.log(`${passed} passed, ${failed} failed (${MUTANTS.length} mutants)`);
process.exit(failed ? 1 : 0);
