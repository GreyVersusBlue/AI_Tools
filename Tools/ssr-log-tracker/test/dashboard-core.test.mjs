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
eq([d.classGoalPercent, d.classGoalMet], [39, false], 'below goal: 385 of 1000 is 39% (rounded), not met');
d = D.build(rows, { classGoalPages: 385 });
eq([d.classGoalPercent, d.classGoalMet], [100, true], 'exactly at goal: 100%, met');
d = D.build(rows, { classGoalPages: 200 });
eq([d.classGoalPercent, d.classGoalMet], [193, true], 'above goal: the real percent, 193%, met');
d = D.build(rows, { classGoalPages: 384 });
eq(d.classGoalPercent, 100, 'one page over rounds to 100%');
d = D.build(rows, { classGoalPages: 1000 });
eq(D.goalText(d), '385 of 1,000 pages, 39%, 615 to go', 'text alternative below goal');
d = D.build(rows, { classGoalPages: 385 });
eq(D.goalText(d), '385 of 385 pages, 100%, goal reached', 'text alternative at goal');
eq(D.goalText(D.build(rows, {})), '', 'no goal, no text');
eq(D.goalText(D.build(rows, { classGoalPages: 20000 })), '385 of 20,000 pages, 2%, 19,615 to go', 'thousands separators');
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

// no names: nothing in the output holds a student's name, and no figure is per student
const out = JSON.stringify(D.build(rows, { classGoalPages: 500, weeklyGoalPages: 50 }));
rows.forEach(r => ok(out.indexOf(r.name) === -1 && out.indexOf(r.name.split(' ')[0]) === -1, 'output has no name: ' + r.name));
d = D.build(rows, { classGoalPages: 500, weeklyGoalPages: 50 });
const keys = Object.keys(d).sort();
eq(keys, ['booksFinished', 'classGoalMet', 'classGoalPages', 'classGoalPercent', 'genres', 'minutes', 'pages', 'readers', 'readersMetWeeklyGoal', 'weeklyGoalMinutes', 'weeklyGoalPages', 'weeklyGoalSet'], 'the output has exactly these class-level fields');
ok(!Array.isArray(d.readers) && !('rows' in d) && !('students' in d), 'no per-student list');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
