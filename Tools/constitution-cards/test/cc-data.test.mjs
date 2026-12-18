// cc-data.test.mjs — the content and the deal of 118 Constitution & Amendments Cards (H19), pure Node.
//
//   node Tools/constitution-cards/test/cc-data.test.mjs   (npm run test:constitution-cards-data)
//
// Pins: 27 amendments numbered 1 to 27 in order, each with its ratification year (the table a second
// model checked against the National Archives), a name, a short title and a one-sentence plain meaning;
// the Bill of Rights is exactly 1 to 10; the Second Amendment is its own words in full and no scenario
// answers it; the three founding texts are the public-domain words; 24 scenarios with unique ids, each
// answer an amendment that exists and each why non-empty; the scopes take the amendments and scenarios
// the spec names; order() is a permutation, chunks() balanced, and the same seed deals the same run and
// the same match sets (with _shared/grouping.js's rng, which the page uses), a different seed another;
// clean() makes any stored value safe.
//
// Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/grouping.js', 'Tools/constitution-cards/cc-data.js', 'Tools/constitution-cards/cc-logic.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
}
const { CcData, CcLogic, Grouping } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('118 cc-data / cc-logic: amendments, texts, scenarios, scopes, deal');

// ---- amendments ----
const A = CcData.AMENDMENTS;
eq(A.length, 27, 'there are 27 amendments');
eq(A.map(a => a.n), Array.from({ length: 27 }, (_, i) => i + 1), 'numbered 1 to 27, in order');
const YEARS = { 1: 1791, 2: 1791, 3: 1791, 4: 1791, 5: 1791, 6: 1791, 7: 1791, 8: 1791, 9: 1791, 10: 1791,
  11: 1795, 12: 1804, 13: 1865, 14: 1868, 15: 1870, 16: 1913, 17: 1913, 18: 1919, 19: 1920, 20: 1933,
  21: 1933, 22: 1951, 23: 1961, 24: 1964, 25: 1967, 26: 1971, 27: 1992 };
for (const a of A) {
  eq(a.year, YEARS[a.n], `${a.n}: ratified ${YEARS[a.n]}`);
  eq(a.bor, a.n <= 10, `${a.n}: bor is ${a.n <= 10}`);
  ok(/ Amendment$/.test(a.name) && a.name.length > 12, `${a.n}: has a name`);
  ok(typeof a.short === 'string' && a.short.length >= 5 && a.short.length <= 48, `${a.n}: short title of 5 to 48 characters`);
  ok(typeof a.plain === 'string' && /[.]$/.test(a.plain), `${a.n}: plain meaning ends with a full stop`);
  ok(a.plain.length <= 190, `${a.n}: plain meaning fits a card (${a.plain.length} <= 190)`);
  ok(!/[<>&]/.test(a.plain + a.short + a.name), `${a.n}: no markup characters`);
  ok(a.quote || (a.plain.replace(/\b(U\.S|D\.C)\./g, '').match(/[.]\s/g) || []).length === 0, `${a.n}: one sentence`);
}
eq(A.filter(a => a.quote).map(a => a.n), [2], 'only the Second Amendment is a quotation');
const SECOND = 'A well regulated Militia, being necessary to the security of a free State, the right of the people to keep and bear Arms, shall not be infringed.';
eq(CcLogic.byN(2).plain, SECOND, 'the Second Amendment card is its own words in full');
eq(CcLogic.byN(19).plain, 'No citizen can be denied the vote because of sex.', 'the 19th protects citizens, as its text says');

// ---- texts ----
const T = CcData.TEXTS;
eq(T.map(t => t.id), ['preamble', 'first', 'second'], 'three founding texts');
ok(T[0].words.startsWith('We the People of the United States, in Order to form a more perfect Union,') &&
  T[0].words.endsWith('do ordain and establish this Constitution for the United States of America.'), 'the Preamble in its own words');
ok(T[0].words.includes('provide for the common defence'), 'the Preamble keeps "defence" as ratified');
ok(T[1].words.startsWith('Congress shall make no law respecting an establishment of religion') &&
  T[1].words.endsWith('and to petition the Government for a redress of grievances.'), 'the First Amendment in its own words');
eq(T[2].words, SECOND, 'the Second Amendment text card');
ok(!('plain' in T[2]), 'the Second Amendment text card has no paraphrase');

// ---- scenarios ----
const S = CcData.SCENARIOS;
eq(S.length, 24, 'there are 24 scenarios');
eq(new Set(S.map(s => s.id)).size, 24, 'every scenario id is unique');
for (const s of S) {
  ok(/^sc\d\d$/.test(s.id), `${s.id}: id is sc and two digits`);
  ok(!!CcLogic.byN(s.answer), `${s.id}: answer ${s.answer} is an amendment`);
  ok(typeof s.text === 'string' && s.text.trim().length > 20 && /[.]$/.test(s.text), `${s.id}: has text ending in a full stop`);
  ok(typeof s.why === 'string' && s.why.trim().length > 20 && /[.]$/.test(s.why), `${s.id}: has a non-empty why`);
  ok(!/[<>&]/.test(s.text + s.why), `${s.id}: no markup characters`);
  ok(!/\bv\.\s/.test(s.text + s.why), `${s.id}: names no court case`);
}
ok(!S.some(s => s.answer === 2), 'no scenario answers the Second Amendment');
const want = [1, 1, 1, 4, 5, 6, 5, 8, 7, 3, 10, 9, 13, 14, 15, 16, 17, 19, 24, 26, 22, 23, 25, 27];
eq(S.map(s => s.answer), want, 'the answers are the spec\'s, in its order');

// ---- scopes ----
eq(CcData.SCOPES.map(s => s.id), ['bor', 'rights', 'all'], 'three scopes');
eq(CcLogic.amendmentsIn('bor').map(a => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'Bill of Rights is 1 to 10');
eq(CcLogic.amendmentsIn('rights').map(a => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 19, 24, 26], 'rights and voting');
eq(CcLogic.amendmentsIn('all').length, 27, 'all 27');
eq(CcLogic.amendmentsIn('nonsense').length, 27, 'an unknown scope is all 27');
eq(CcLogic.scenariosIn('bor').length, 12, 'twelve scenarios in the Bill of Rights');
eq(CcLogic.scenariosIn('rights').length, 18, 'eighteen in rights and voting');
eq(CcLogic.scenariosIn('all').length, 24, 'all 24');
ok(CcLogic.scenariosIn('rights').every(s => CcData.SCOPES[1].ns.includes(s.answer)), 'every scoped scenario answers inside its scope');

// ---- the deal ----
const perm = (a, b) => JSON.stringify(a.map(x => x.id || x.n).sort()) === JSON.stringify(b.map(x => x.id || x.n).sort());
const r1 = CcLogic.scenarioRun({ scope: 'all', seed: 4821 }, Grouping.rng);
const r2 = CcLogic.scenarioRun({ scope: 'all', seed: 4821 }, Grouping.rng);
const r3 = CcLogic.scenarioRun({ scope: 'all', seed: 4822 }, Grouping.rng);
ok(perm(r1, S), 'a run is a permutation of the scenarios');
eq(r1.map(s => s.id), r2.map(s => s.id), 'the same seed gives the same run');
ok(JSON.stringify(r1.map(s => s.id)) !== JSON.stringify(r3.map(s => s.id)), 'another seed gives another run');
eq(CcLogic.chunks(Array.from({ length: 27 }), 6).map(c => c.length), [6, 6, 5, 5, 5], '27 deal as 6, 6, 5, 5, 5');
eq(CcLogic.chunks(Array.from({ length: 10 }), 6).map(c => c.length), [5, 5], '10 deal as 5, 5');
eq(CcLogic.chunks(Array.from({ length: 16 }), 6).map(c => c.length), [6, 5, 5], '16 deal as 6, 5, 5');
eq(CcLogic.chunks([], 6), [], 'nothing deals as nothing');
for (const sc of ['bor', 'rights', 'all']) {
  const sets = CcLogic.matchSets({ scope: sc, seed: 77 }, Grouping.rng);
  const again = CcLogic.matchSets({ scope: sc, seed: 77 }, Grouping.rng);
  const flat = sets.flatMap(s => s.pairs);
  ok(perm(flat, CcLogic.amendmentsIn(sc)), `${sc}: the match sets hold every amendment once`);
  ok(sets.every(s => s.pairs.length <= 6 && s.pairs.length === s.meanings.length), `${sc}: at most six pairs a set, as many meanings`);
  ok(sets.every(s => s.pairs.every((a, i) => !i || s.pairs[i - 1].n < a.n)), `${sc}: numbers in order within a set`);
  ok(sets.every(s => perm(s.meanings.map(m => m.a), s.pairs) && s.meanings.map(m => m.letter).join('') === 'ABCDEF'.slice(0, s.pairs.length)),
    `${sc}: each set's meanings are its pairs, lettered A on`);
  eq(JSON.stringify(sets), JSON.stringify(again), `${sc}: the same seed deals the same sets`);
}
eq(CcLogic.cardOrder({ scope: 'bor' }).map(a => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'cards print in number order');

// ---- settings ----
eq(CcLogic.clean(null), { scope: 'all', mode: 'which', seed: 0, works: 'articles', cases: 'match' }, 'clean(null)');
eq(CcLogic.clean({ scope: 'bor', mode: 'match', seed: 42 }), { scope: 'bor', mode: 'match', seed: 42, works: 'articles', cases: 'match' }, 'clean keeps good values (settings saved before WH10 have no works and load as articles)');
eq(CcLogic.clean({ scope: '<x>', mode: 'play', seed: 99999, extra: 1 }), { scope: 'all', mode: 'which', seed: 0, works: 'articles', cases: 'match' }, 'clean drops bad values and extras');
eq(CcLogic.clean({ seed: '12.7' }).seed, 12, 'a seed is a whole number');
eq([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 27].map(CcLogic.ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '27th'], 'ordinals');


// ---- WH02: the question bank's read-only set (AI-341) -------------------------------------------
// Loaded into a fresh context beside the real _shared/question-bank.js, the file registers its set
// with every question kept (dropped === 0); with no QuestionBank it throws nothing.
function bankCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, '_shared/question-bank.js'), 'utf8'), c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c);
  return c;
}
function bareCtx(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c);
  return c;
}

{
  const FILES = ['Tools/constitution-cards/cc-data.js'];
  const c = bankCtx(FILES), QB = c.QuestionBank;
  const set = QB.sets().find(s => s.id === '118');
  ok(!!set, '118: the set is registered');
  eq([set && set.title, set && set.count], ['Amendments (118)', 51], '118: titled "Amendments (118)", 27 + 24 = 51 questions');
  const qs = QB.setQuestions('118');
  eq(qs.length, 51, '118: setQuestions returns all 51 (dropped === 0)');
  eq(qs.filter(q => q.unit === 'Amendments').length, 27, '118: 27 in unit "Amendments"');
  eq(qs.filter(q => q.unit === 'Which amendment?').length, 24, '118: 24 in unit "Which amendment?"');
  ok(qs.every(q => /^seed:118:/.test(q.id)), '118: every id is seed:118:<id>');
  const q2 = qs.find(q => q.id === 'seed:118:am2');
  eq([q2.prompt, q2.answer], ['What does the Second Amendment do?', 'Keep and bear arms'], '118: the 2nd Amendment uses its short title, not its quoted words');
  eq(qs.find(q => q.id === 'seed:118:sc01').answer, 'The First Amendment', '118: a scenario answers with the amendment name');
  ok(qs.filter(q => q.unit === 'Which amendment?').every(q => / Which amendment\?$/.test(q.prompt)), '118: each scenario prompt ends "Which amendment?"');
  ok(!qs.some(q => q.answer === 'The Second Amendment'), '118: no scenario answers the Second Amendment');
  eq(new Set(qs.map(q => q.prompt)).size, 51, '118: no two prompts alike');
  const re = QB.registerSet({ id: '118', title: 'x', questions: CcData.bankQuestions() });
  eq([re.count, re.dropped], [51, 0], '118: registering again keeps all 51, dropped 0');
  let threw = false;
  try { bareCtx(FILES); } catch (e) { threw = true; }
  ok(!threw, '118: with no QuestionBank loaded the file throws nothing');
}

// ---- How the Constitution works (WH10, AI-429) ----
{
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const AR = CcData.ARTICLES;
  eq(AR.length, 7, 'WH10: seven articles');
  eq(AR.map(a => a.n), [1, 2, 3, 4, 5, 6, 7], 'WH10: articles in order I to VII');
  ok(AR.every(a => a.title && a.plain && a.plain.length > 40 && a.plain.length < 260), 'WH10: each article has a title and one or two sentences');
  ok(AR.every(a => (a.plain.match(/[.!?](\s|$)/g) || []).length <= 2), 'WH10: each article is at most two sentences');
  eq(ROMAN.length, AR.length, 'WH10: roman numerals cover the articles');

  const BR = CcData.BRANCHES.map(b => b.id);
  eq(BR, ['legislative', 'executive', 'judicial'], 'WH10: three branches');
  const CK = CcData.CHECKS;
  ok(CK.length >= 12 && CK.length <= 16, 'WH10: about 14 checks (got ' + CK.length + ')');
  ok(CK.every(c => BR.includes(c.from) && BR.includes(c.to) && c.from !== c.to), 'WH10: every check goes from one branch to a different branch');
  ok(CK.every(c => c.text && /[.]$/.test(c.text)), 'WH10: every check is a sentence');
  eq(new Set(CK.map(c => c.id)).size, CK.length, 'WH10: check ids unique');
  eq(new Set(CK.map(c => c.text)).size, CK.length, 'WH10: no two checks alike');
  ok(CK.every(c => CcLogic.laneOf(c) !== ''), 'WH10: every check sits on one of the six arrows');
  eq(CcLogic.LANES.length, 6, 'WH10: six arrows');
  eq(new Set(CcLogic.LANES.map(l => l.from + '>' + l.to)).size, 6, 'WH10: six different arrows');
  ok(CcLogic.LANES.every(l => CK.some(c => c.from === l.from && c.to === l.to)), 'WH10: every arrow has at least one check');
  for (const w of ['veto', 'two-thirds', 'impeach', 'Senate must', 'treaty', 'judicial review', 'pardon', 'purse', 'declare war']) {
    ok(CK.some(c => c.text.includes(w)), 'WH10: a check names ' + w);
  }

  const BS = CcData.BRANCH_SCENARIOS, PS = CcData.POWER_SCENARIOS;
  eq([BS.length, PS.length], [15, 15], 'WH10: 15 branch and 15 power situations');
  eq(new Set([].concat(BS, PS).map(x => x.id)).size, 30, 'WH10: situation ids unique');
  ok(BS.every(x => BR.includes(x.answer) && x.text && x.why), 'WH10: every branch answer is a branch');
  const PK = CcData.POWER_KINDS.map(k => k.id);
  eq(PK, ['delegated', 'reserved', 'concurrent'], 'WH10: three kinds of power');
  ok(PS.every(x => PK.includes(x.answer) && x.text && x.why), 'WH10: every power answer is a kind');
  for (const b of BR) ok(BS.filter(x => x.answer === b).length === 5, 'WH10: five situations answer ' + b);
  for (const k of PK) ok(PS.filter(x => x.answer === k).length === 5, 'WH10: five situations answer ' + k);
  eq(new Set(BS.concat(PS).map(x => x.text)).size, 30, 'WH10: no two situations alike');
  ok(!JSON.stringify(CcData).match(/—/), 'WH10: no em dash in the data');

  // the run: articles and checks in bank order, the sorts shuffled by the seed and the same on every call
  eq(CcLogic.worksRun({ works: 'articles' }, Grouping.rng).map(a => a.n), [1, 2, 3, 4, 5, 6, 7], 'WH10: worksRun articles');
  eq(CcLogic.worksRun({ works: 'checks' }, Grouping.rng).map(c => c.id), CK.map(c => c.id), 'WH10: worksRun checks in bank order');
  const r1 = CcLogic.worksRun({ works: 'branch', seed: 4821 }, Grouping.rng).map(x => x.id);
  const r2 = CcLogic.worksRun({ works: 'branch', seed: 4821 }, Grouping.rng).map(x => x.id);
  const r3 = CcLogic.worksRun({ works: 'branch', seed: 4822 }, Grouping.rng).map(x => x.id);
  eq(r1, r2, 'WH10: the same seed gives the same branch run');
  ok(JSON.stringify(r1) !== JSON.stringify(r3), 'WH10: another seed gives another');
  eq([...r1].sort(), BS.map(x => x.id).sort(), 'WH10: the run is every situation once');
  eq(CcLogic.worksRun({ works: 'powers', seed: 9 }, Grouping.rng).length, 15, 'WH10: powers run has 15');
  eq(CcLogic.worksRun({ works: 'bogus' }, Grouping.rng).length, 7, 'WH10: an unknown part falls back to articles');

  // settings: the new mode and part load, old and bad values do not
  eq(CcLogic.clean({ scope: 'all', mode: 'works', seed: 5, works: 'checks' }), { scope: 'all', mode: 'works', seed: 5, works: 'checks', cases: 'match' }, 'WH10: works mode and part load');
  eq(CcLogic.clean({ mode: 'works', works: 'nope' }).works, 'articles', 'WH10: a bad part becomes articles');
  eq(CcLogic.clean({ scope: 'bor', mode: 'words', seed: 12 }), { scope: 'bor', mode: 'words', seed: 12, works: 'articles', cases: 'match' }, 'WH10: an old stored value without works still loads');

  // untouched: 27 amendments, 24 scenarios, bank set
  eq([CcData.AMENDMENTS.length, CcData.SCENARIOS.length, CcData.TEXTS.length], [27, 24, 3], 'WH10: the amendments, scenarios and texts are as they were');
}

// ---- WH11 (AI-430): landmark Supreme Court cases ----
{
  const C = CcData.CASES;
  eq(C.length, 20, 'WH11: 20 cases');
  eq(new Set(C.map(c => c.id)).size, 20, 'WH11: unique ids');
  eq(new Set(C.map(c => c.name)).size, 20, 'WH11: unique names');
  ok(C.every(c => c.name && c.vote && c.clause && c.question && c.ruling && c.scenario && Number.isInteger(c.year)), 'WH11: every case has every field');
  ok(C.every((c, i) => i === 0 || c.year > C[i - 1].year), 'WH11: years strictly increase in list order');
  eq([C[0].year, C[C.length - 1].year], [1803, 1989], 'WH11: 1803 to 1989');
  // every clause names an article or an amendment that exists, and only those
  const ART = CcData.ARTICLES.map(a => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][a.n - 1]);
  for (const c of C) {
    const refs = CcLogic.clauseRefs(c.clause);
    ok(refs.articles.length + refs.amendments.length >= 1, 'WH11: ' + c.name + ' names an article or an amendment');
    ok(refs.articles.every(r => ART.includes(r)), 'WH11: ' + c.name + ': its articles exist');
    const toks = c.clause.match(/[A-Z][a-z]+ Amendment/g) || [];
    ok(toks.length === refs.amendments.length && toks.every(t => CcData.AMENDMENTS.some(a => a.name === t)), 'WH11: ' + c.name + ': its amendments exist');
    // the clause says nothing but articles and amendments
    const left = c.clause.replace(/Article [IVX]+|[A-Z][a-z]+ Amendment|\band\b|the/g, '').replace(/\s+/g, '');
    eq(left, '', 'WH11: ' + c.name + ': the clause is only articles and amendments');
  }
  // neutral and plain: no dash, no case name inside another case's scenario or ruling, no vote words in the scenario
  ok(!JSON.stringify(C).match(/—|–/), 'WH11: no dash in the cases');
  for (const c of C) {
    const first = c.name.split(' v. ')[0];
    ok(!c.scenario.includes(first) && !c.ruling.includes(first), 'WH11: ' + c.name + ': neither scenario nor ruling names the case');
    ok(/^(\d+-\d+|Unanimous|Majority)( \(.*\))?$/.test(c.vote), 'WH11: ' + c.name + ': the vote is a count or unanimous');
    if (/^\d+-\d+/.test(c.vote)) { const [a, b] = c.vote.match(/^(\d+)-(\d+)/).slice(1).map(Number); ok(a + b <= 9 && a > b, 'WH11: ' + c.name + ': the vote adds up'); }
    ok(c.ruling.split(' ').length <= 32 && c.scenario.split(' ').length <= 40, 'WH11: ' + c.name + ': short enough for the projector');
  }
  // the three overturned decisions say so in one plain clause of the ruling
  const by = n => C.find(c => c.name.startsWith(n));
  ok(/overruled|overturned|rejected|wrong the day/.test(by('Dred Scott').ruling + by('Plessy').ruling + by('Korematsu').ruling), 'WH11: the overturned decisions say so');
  for (const n of ['Dred Scott', 'Plessy', 'Korematsu']) ok(/overruled|overturned|rejected|wrong the day/.test(by(n).ruling), 'WH11: ' + n + ' says it was overturned or rejected');
  // no case still argued in politics as the point
  ok(!/abortion|gun|firearm|affirmative|Roe|Heller|Bakke/i.test(JSON.stringify(C)), 'WH11: none of the politics cases');
  // the deal
  const sets = CcLogic.caseSets({ seed: 4821 }, Grouping.rng);
  eq(sets.map(s => s.pairs.length), [4, 4, 4, 4, 4], 'WH11: five sets of four');
  eq(sets.flatMap(s => s.pairs.map(c => c.id)).sort(), C.map(c => c.id).sort(), 'WH11: every case in exactly one set');
  ok(sets.every(s => s.pairs.every((c, i) => i === 0 || c.year > s.pairs[i - 1].year)), 'WH11: pairs in year order');
  ok(sets.every(s => s.meanings.map(m => m.letter).join('') === 'ABCD' && new Set(s.meanings.map(m => m.c.id)).size === 4), 'WH11: lettered A to D, each case once');
  eq(JSON.stringify(CcLogic.caseSets({ seed: 4821 }, Grouping.rng)), JSON.stringify(sets), 'WH11: the same seed deals the same sets');
  ok(JSON.stringify(CcLogic.caseSets({ seed: 4822 }, Grouping.rng)) !== JSON.stringify(sets), 'WH11: another seed deals others');
  const run = CcLogic.caseRun({ seed: 4821 }, Grouping.rng);
  eq(run.map(c => c.id).sort(), C.map(c => c.id).sort(), 'WH11: the which run is every case once');
  eq(JSON.stringify(CcLogic.caseRun({ seed: 4821 }, Grouping.rng)), JSON.stringify(run), 'WH11: and is the same for the same seed');
  // settings
  eq(CcLogic.clean({ mode: 'cases', cases: 'which' }).cases, 'which', 'WH11: cases part loads');
  eq(CcLogic.clean({ mode: 'cases', cases: 'x' }), { scope: 'all', mode: 'cases', seed: 0, works: 'articles', cases: 'match' }, 'WH11: a bad part is match; mode cases is allowed');
  eq(CcLogic.clean({ mode: 'bogus' }).mode, 'which', 'WH11: a bad mode is still Which amendment?');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
