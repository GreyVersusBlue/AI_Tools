// dashboard-core.test.mjs — the numbers on 033's projected class dashboard, pure Node.
//   node Tools/ssr-log-tracker/test/dashboard-core.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(here, '..', 'ssr-dashboard.js'), 'utf8'), ctx);
const D = ctx.SsrDashboard;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('SSR Log Tracker — projected dashboard numbers');

const R = (name, pages, minutes, fin, wp, wm, gs) => ({ name, book: 'x', pages, minutes, finishedCount: fin, weekPages: wp, weekMinutes: wm, finishedGenres: gs || [] });
const rows = [
  R('Ada Okonkwo', 230, 90, 2, 120, 60, ['Fantasy', 'Mystery']),
  R('Ben Marsh', 130, 50, 1, 100, 30, ['Fantasy']),
  R('Carla Reyes', 25, 10, 0, 0, 0),
  R('Dee Stress', 0, 0, 1, 40, 45, ['']),
];

// totals are the sums of the rows
let d = D.build(rows, { classGoalPages: 0, weeklyGoalPages: 0, weeklyGoalMinutes: 0 });
eq([d.readers, d.pages, d.minutes, d.booksFinished], [4, 385, 150, 4], 'totals equal the sums of the summary rows');
eq(d.classGoalPercent, null, 'no class goal: percent is null');
eq(d.classGoalMet, false, 'no class goal: never met');
eq(d.readersMetWeeklyGoal, null, 'no weekly goal: count is null, not 0');
eq(d.weeklyGoalSet, false, 'no weekly goal flagged off');

// class goal at 0 / below / at / above
eq(D.build([R('a', 0, 0, 0, 0, 0)], { classGoalPages: 100 }).classGoalPercent, 0, 'goal set, nothing read: 0%');
d = D.build(rows, { classGoalPages: 1000 });
eq([d.classGoalPercent, d.classGoalMet], [38, false], 'below goal: 385 of 1000 is 38.5%, floored to 38, not met');
d = D.build(rows, { classGoalPages: 385 });
eq([d.classGoalPercent, d.classGoalMet], [100, true], 'exactly at goal: 100%, met');
d = D.build(rows, { classGoalPages: 200 });
eq([d.classGoalPercent, d.classGoalMet], [192, true], 'above goal: 192.5% floors to 192%, met');
d = D.build(rows, { classGoalPages: 384 });
eq(d.classGoalPercent, 100, 'one page over the goal is 100%');
// floor, not round (verifier note on session 1): 99.6% of the goal must not read "100%, 4 to go"
d = D.build([R('a', 996, 0, 0, 0, 0)], { classGoalPages: 1000 });
eq([d.classGoalPercent, d.classGoalMet, D.goalText(d)], [99, false, '996 of 1,000 pages, 99%, 4 to go'], '99.6% reads 99%, 4 to go (never 100%)');
eq(D.build([R('a', 999, 0, 0, 0, 0)], { classGoalPages: 1000 }).classGoalPercent, 99, '99.9% reads 99%');
eq(D.build([R('a', 29, 0, 0, 0, 0)], { classGoalPages: 100 }).classGoalPercent, 29, '29 of 100 is 29 (no floating-point slip to 28)');
eq(D.build([R('a', 57, 0, 0, 0, 0)], { classGoalPages: 100 }).classGoalPercent, 57, '57 of 100 is 57');
eq(D.build([R('a', 1, 0, 0, 0, 0)], { classGoalPages: 1000 }).classGoalPercent, 0, 'under 1% reads 0%');
ok(D.build([R('a', 999, 0, 0, 0, 0)], { classGoalPages: 1000 }).classGoalMet === false, 'one page short is not met');
d = D.build(rows, { classGoalPages: 1000 });
eq(D.goalText(d), '385 of 1,000 pages, 38%, 615 to go', 'text alternative below goal');
d = D.build(rows, { classGoalPages: 385 });
eq(D.goalText(d), '385 of 385 pages, 100%, goal reached', 'text alternative at goal');
eq(D.goalText(D.build(rows, {})), '', 'no goal, no text');
eq(D.goalText(D.build(rows, { classGoalPages: 20000 })), '385 of 20,000 pages, 1%, 19,615 to go', 'thousands separators');
eq(D.goalText({ pages: 12400, classGoalPages: 20000, classGoalPercent: 62 }), '12,400 of 20,000 pages, 62%, 7,600 to go', 'the spec example');

// readers who met this week's goal: every goal that is set must be met
eq(D.build(rows, { weeklyGoalPages: 100 }).readersMetWeeklyGoal, 2, 'pages goal 100: Ada (120) and Ben (100, at goal) met it');
eq(D.build(rows, { weeklyGoalPages: 121 }).readersMetWeeklyGoal, 0, 'pages goal above everyone: 0 met, and 0 is not null');
eq(D.build(rows, { weeklyGoalMinutes: 45 }).readersMetWeeklyGoal, 2, 'minutes goal 45: Ada and Dee');
eq(D.build(rows, { weeklyGoalPages: 100, weeklyGoalMinutes: 45 }).readersMetWeeklyGoal, 1, 'both goals: only Ada meets both');
eq(D.build(rows, { weeklyGoalPages: 1 }).readersMetWeeklyGoal, 3, 'pages goal 1: Carla is the only one under');

// genres of finished books
eq(D.build(rows, {}).genres, [{ genre: 'Fantasy', count: 2 }, { genre: 'Mystery', count: 1 }, { genre: D.UNTAGGED, count: 1 }], 'genre counts, untagged last');
eq(D.build([], {}).genres, [], 'no rows, no genres');
eq(D.build([R('a', 1, 1, 1, 0, 0, ['b', 'a', 'a', 'b', 'c'])], {}).genres.map(g => g.genre), ['a', 'b', 'c'], 'ties break by name');

// junk in, sane out
d = D.build([{ pages: -5, minutes: 'x', finishedCount: null }, null, undefined], { classGoalPages: -3, weeklyGoalPages: 'a' });
eq([d.pages, d.minutes, d.booksFinished, d.classGoalPages, d.weeklyGoalSet], [0, 0, 0, 0, false], 'negative, text and null values count as 0');
eq(D.build(null, null).readers, 0, 'null rows and state are an empty class');

// book challenge: band counts only (40: 10, 20, 30, 40), with no names and nothing per student
const cr = [3, 10, 10, 19, 20, 27, 30, 39, 40, 41, 0, 9].map((n, i) => R('Reader ' + i, 10, 10, n, 0, 0));
d = D.build(cr, { bookChallenge: 40 });
eq(d.challenge, { target: 40, bands: [{ at: 10, count: 9 }, { at: 20, count: 6 }, { at: 30, count: 4 }, { at: 40, count: 2 }] }, 'the 40-book challenge: readers at 10+, 20+, 30+ and 40');
eq(D.build(cr, {}).challenge, null, 'no challenge: null');
eq(D.build(cr, { bookChallenge: 0 }).challenge, null, 'challenge 0 is off');
eq(D.build(cr, { bookChallenge: -4 }).challenge, null, 'a negative target is off');
eq(D.build([], { bookChallenge: 40 }).challenge.bands.map(b => b.count), [0, 0, 0, 0], 'nobody: every band is 0');
eq(D.build([R('a', 0, 0, 10, 0, 0)], { bookChallenge: 40 }).challenge.bands.map(b => b.count), [1, 0, 0, 0], 'exactly 10 books is in the first band (at, not past)');
eq(D.build([R('a', 0, 0, 40, 0, 0)], { bookChallenge: 40 }).challenge.bands.map(b => b.count), [1, 1, 1, 1], 'exactly 40 is in every band');
eq(D.build([R('a', 0, 0, 9, 0, 0)], { bookChallenge: 40 }).challenge.bands.map(b => b.count), [0, 0, 0, 0], '9 is in none');
eq(D.bandsFor(40), [10, 20, 30, 40], 'bands for 40');
eq(D.bandsFor(20), [5, 10, 15, 20], 'bands for 20');
eq(D.bandsFor(10), [3, 5, 8, 10], 'bands for 10 (rounded up)');
eq(D.bandsFor(2), [1, 2], 'a target of 2 has two bands, none repeated');
eq(D.bandsFor(1), [1], 'a target of 1 has one band');
d = D.build(cr, { bookChallenge: 40 });
const co = JSON.stringify(d.challenge);
ok(!/Reader/.test(co) && Object.keys(d.challenge).sort().join() === 'bands,target', 'the challenge output holds no name and no per-student field');

// no names: nothing in the output holds a student's name, and no figure is per student
const out = JSON.stringify(D.build(rows, { classGoalPages: 500, weeklyGoalPages: 50 }));
rows.forEach(r => ok(out.indexOf(r.name) === -1 && out.indexOf(r.name.split(' ')[0]) === -1, 'output has no name: ' + r.name));
d = D.build(rows, { classGoalPages: 500, weeklyGoalPages: 50 });
const keys = Object.keys(d).sort();
eq(keys, ['booksFinished', 'challenge', 'classGoalMet', 'classGoalPages', 'classGoalPercent', 'genres', 'minutes', 'pages', 'readers', 'readersMetWeeklyGoal', 'weeklyGoalMinutes', 'weeklyGoalPages', 'weeklyGoalSet'], 'the output has exactly these class-level fields');
ok(!Array.isArray(d.readers) && !('rows' in d) && !('students' in d), 'no per-student list');

// AI-303: finishedInFilter replaces finishedCount in the books-finished total only; the challenge bands stay on all books
{
  const rs = [Object.assign(R('a', 10, 10, 5, 0, 0, ['Mystery']), { finishedInFilter: 1 }), Object.assign(R('b', 10, 10, 2, 0, 0, []), { finishedInFilter: 0 })];
  const f = D.build(rs, { bookChallenge: 4 });
  eq([f.booksFinished, f.challenge.bands.map(b => b.count)], [1, [2, 2, 1, 1]], 'a genre filter counts only that genre\u2019s books, the bands stay on all books');
  eq(D.build([R('a', 1, 1, 3, 0, 0, [])], {}).booksFinished, 3, 'without it finishedCount is used');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
