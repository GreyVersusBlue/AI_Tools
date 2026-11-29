// smoke-cycle-letters-core.mjs — the consumers of a school's own cycle letters, in pure Node (AI-89).
//
//   node Tools/school-calendar/test/smoke-cycle-letters-core.mjs   (or: npm run test:school-calendar-cycle-letters-core)
//
// Since AI-87 `abCycle.labels` names 2 to 8 cycle letters. AI-89 makes the four readers that knew only A and B
// follow them. Held here, each with an older-record case and an orphan-letter case:
//   meets   A course's `meets` is 'all' or one letter: with A-B-C-D a course on C meets on the C days only, in
//           scv-plan.js (dayValue, classDays, placeCourse) and in _shared/school-day.js (lessonsOn); an older
//           course ('A', 'B', 'all') reads exactly as before; a course on a letter the calendar does not have
//           is kept as it is, meets no day and says so ('letter-gone'); with the cycle off it is 'no-rotation'.
//   bell    The bell schedule keeps a schedule per letter (`bell.letters.C`) through cleanBell, dayOf gives a C
//           day its own schedule, an older bell reads { A, B } alone, and a letter the calendar dropped stays
//           in the record (never dropped by the reader).
//   split   "Split into" makes one course per letter the lessons use, in the calendar's order; two letters
//           behave as the A/B split always did; a lesson letter the calendar does not have refuses and names
//           it, so no lesson is lost.
//   lessons A lesson code names one of the calendar's letters ('U1-03-C-Title'); without labels only A or B.
//   shape   An 'all' label is refused (it is what a course's `meets` says for every day), a stored course with
//           a junk `meets` still reads 'all', and an old file's bytes are unchanged by a read.
// Everything here is made up. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { seedCalendar2026 } from '../scv-seed.js';
import { abLetters, cycleLabels, parseLabels } from '../scv-weeks.js';
import * as M from '../scv-plan.js';
import { parseLessonCode, parseLessonList } from '../scv-pacing.js';
import * as OLDPAGE from './_old-normal-course.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, '..', '..', '..', '_shared/school-day.js'), 'utf8'), ctx);
const SD = ctx.window.SchoolDay;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const clone = (v) => JSON.parse(JSON.stringify(v));

const base = seedCalendar2026();
const calWith = (ac) => { const c = clone(base); c.abCycle = ac; return c; };
const ABCD = calWith({ enabled: true, anchorDate: '2026-08-31', anchorLetter: 'A', labels: ['A', 'B', 'C', 'D'] });
const OLD = calWith({ enabled: true, anchorDate: '2026-08-31', anchorLetter: 'A' });
const OFF = calWith({ enabled: false, anchorDate: '2026-08-31', anchorLetter: 'A', labels: ['A', 'B', 'C', 'D'] });
const course = (meets, extra = {}) => ({ ...M.newCourse('Course', { id: 'c1', meets }), ...extra });

/* ---- meets ---- */
{
  const L = abLetters(ABCD);
  const dates = Object.keys(L).sort().filter((d) => d >= '2026-09-01' && d <= '2026-10-30');
  const cdays = (cal, c) => M.classDays(cal, c, abLetters(cal)).days.map((d) => d.date);
  const onC = cdays(ABCD, course('C')).filter((d) => d >= '2026-09-01' && d <= '2026-10-30');
  eq(onC, dates.filter((d) => L[d] === 'C'), 'meets: a C course meets on exactly the C days');
  ok(onC.length > 5, 'meets: there are C days to find');
  ok(cdays(ABCD, course('all')).length > cdays(ABCD, course('C')).length * 3, 'meets: an all-days course has the whole year');
  // older: A/B and all read as before, a record with labels written out equals one without
  eq(cdays(OLD, course('A')), cdays(calWith({ ...OLD.abCycle, labels: ['A', 'B'] }), course('A')), 'older: labels A, B written out give the same A days');
  eq(M.cleanMeets('A'), 'A', 'older: meets A reads A');
  eq(M.cleanMeets('B'), 'B', 'older: meets B reads B');
  eq(M.cleanMeets('all'), 'all', 'older: meets all reads all');
  eq([M.cleanMeets(undefined), M.cleanMeets(null), M.cleanMeets(3), M.cleanMeets(''), M.cleanMeets('toolong'), M.cleanMeets(' C ')], ['all', 'all', 'all', 'all', 'all', 'C'], 'shape: junk is all, a spaced letter is trimmed');
  eq(M.meetsOf(M.newCourse('x', { meets: 'C' })), 'C', 'meets: newCourse keeps a letter');
  eq(M.meetsOf(M.newCourse('x', { meets: 'zzzz' })), 'all', 'shape: newCourse refuses a long word');

  // orphan: the calendar has A, B only, the course is on C
  const orphan = course('C');
  eq(cdays(OLD, orphan), [], 'orphan: a C course on an A/B calendar meets no day');
  ok(M.letterGone(OLD, orphan) && !M.letterGone(ABCD, orphan) && !M.letterGone(OLD, course('B')) && !M.letterGone(OLD, course('all')), 'orphan: letterGone says only a letter the calendar lacks');
  const p = M.placeCourse(OLD, orphan);
  ok(p.problems.some((x) => x.code === 'letter-gone' && x.detail === 'C'), 'orphan: placeCourse names letter-gone');
  eq(M.meetsOf(orphan), 'C', 'orphan: the record is kept as it is');
  eq(M.readPlan({ ...OLD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [orphan] } }).plan.courses.map(M.meetsOf)[0], 'C', 'orphan: a stored plan keeps the letter through readPlan');
  const off = M.placeCourse(OFF, course('C'));
  ok(off.problems.some((x) => x.code === 'no-rotation') && !off.problems.some((x) => x.code === 'letter-gone'), 'orphan: with the cycle off it is no-rotation, as for A and B');
  ok(!M.placeCourse(ABCD, course('C')).problems.some((x) => x.code === 'letter-gone'), 'meets: a C course on an A-B-C-D calendar has no letter problem');
  ok(!M.placeCourse(OLD, course('A')).problems.length || !M.placeCourse(OLD, course('A')).problems.some((x) => x.code === 'letter-gone'), 'older: an A course has no letter problem');
  eq(M.whyWords(ABCD, course('C'), 'rotation'), "another letter's day", 'meets: the reason on another letter\'s day');

  // the shared reader: a unit stamped on a course meeting on C is counted only on C days
  const unitCourse = { id: 'c1', name: 'U', meets: 'C', pace: {}, lost: [], start: null,
    units: [{ id: 'u1', name: 'Unit', days: 3, pin: null, flex: 0, start: '2026-09-01', end: '2026-10-30', placed: 3, short: 0 }], lessons: [], adjustments: [] };
  const sdCal = { ...ABCD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [unitCourse] } };
  const cDay = dates.find((d) => L[d] === 'C'), aDay = dates.find((d) => L[d] === 'A');
  const dayC = SD.lessonsOn ? SD.lessonsOn(sdCal, cDay) : null, dayA = SD.lessonsOn ? SD.lessonsOn(sdCal, aDay) : null;
  ok(Array.isArray(dayC) && dayC.length === 1 && Array.isArray(dayA) && dayA.length === 0, `meets: school-day lessonsOn gives the C course on a C day only (got ${JSON.stringify(dayC)} / ${JSON.stringify(dayA)})`);
  const sdOld = { ...OLD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [{ ...unitCourse, meets: 'B' }] } };
  const bDay = Object.keys(abLetters(OLD)).sort().find((d) => d >= '2026-09-01' && abLetters(OLD)[d] === 'B');
  ok(SD.lessonsOn(sdOld, bDay).length === 1, 'older: school-day lessonsOn gives a B course on a B day');
  ok(SD.lessonsOn({ ...sdCal, abCycle: { ...ABCD.abCycle, labels: ['A', 'B'] } }, cDay).length === 0, 'orphan: a C course on a calendar without C meets no day in school-day either');
}

/* ---- bell ---- */
{
  const sched = (id) => ({ id, name: id, periods: [{ label: 'P1', start: '08:00', end: '09:00' }] });
  const bell = (letters) => ({ v: 1, schedules: [sched('s1'), sched('s2'), sched('s3')], regular: 's1', letters, types: {} });
  const older = SD.cleanBell(bell({ A: 's2', B: null }));
  eq(older.bell.letters, { A: 's2', B: null }, 'older: a bell with A and B reads { A, B } alone');
  eq(SD.cleanBell(undefined).bell.letters, { A: null, B: null }, 'older: no bell at all is empty A, B');
  const withC = SD.cleanBell(bell({ A: 's2', B: null, C: 's3', D: null, zzzz: 's1', ' E': 's1', all: 's1', X: 'nope' }));
  eq(withC.bell.letters, { A: 's2', B: null, C: 's3' }, 'bell: C is kept; null, long, spaced, "all" and dangling references are not');
  const cal = clone(ABCD); cal.bell = bell({ A: 's2', B: null, C: 's3', D: null });
  const L = abLetters(cal);
  const cDay = Object.keys(L).sort().find((d) => d >= '2026-09-01' && L[d] === 'C');
  const dayC = SD.dayOf(cal, cDay);
  ok(dayC.schedule && dayC.schedule.id === 's3' && dayC.source === 'letter' && dayC.sourceId === 'C', 'bell: a C day uses the schedule set for C');
  const dDay = Object.keys(L).sort().find((d) => d >= '2026-09-01' && L[d] === 'D');
  ok(SD.dayOf(cal, dDay).source === 'regular', 'bell: a D day with none falls back to the ordinary day');
  // orphan: the letter is gone from the calendar, the schedule stays in the record and is simply not used
  const orph = clone(OLD); orph.bell = bell({ A: 's2', B: null, C: 's3' });
  const before = JSON.stringify(orph.bell);
  const Lo = abLetters(orph);
  ok(Object.values(Lo).every((x) => x === 'A' || x === 'B'), 'orphan: the A/B calendar has no C day');
  SD.dayOf(orph, Object.keys(Lo).sort().find((d) => d >= '2026-09-01'));
  eq(JSON.stringify(orph.bell), before, 'orphan: reading a day writes nothing');
  eq(SD.cleanBell(orph.bell).bell.letters.C, 's3', 'orphan: the reader keeps C so a page can show it');
}

/* ---- split ---- */
{
  const mk = (codes) => ({ ...course('all'), lessons: parseLessonList(codes.join('\n'), ['A', 'B', 'C', 'D']).lessons });
  const four = mk(['U1-01-A-a', 'U1-02-B-b', 'U1-03-C-c', 'U1-04-D-d', 'U1-05-A-e', 'U1-06-B-f']);
  const r = M.splitByLetter(four, { labels: ['A', 'B', 'C', 'D'], taken: [] });
  eq(r.courses.map(M.meetsOf), ['A', 'B', 'C', 'D'], 'split: one course per letter, in the calendar\'s order');
  eq(r.courses.map((c) => c.lessons.length), [2, 2, 1, 1], 'split: each takes its own lessons');
  eq(r.courses.map((c) => c.id), ['c1', 'course_1', 'course_2', 'course_3'], 'split: the first keeps the id, the rest take new ones');
  eq(r.courses[2].name, 'Course (C)', 'split: named with its letter');
  const some = M.splitByLetter(mk(['U1-01-A-a', 'U1-02-C-c', 'U1-03-A-d']), { labels: ['A', 'B', 'C', 'D'] });
  eq(some.courses.map(M.meetsOf), ['A', 'C'], 'split: only the letters the lessons use');
  eq(M.splitByLetter(mk(['U1-01-C-a', 'U1-02-C-b']), { labels: ['A', 'B', 'C', 'D'] }).refused, 'one-letter', 'split: one letter refuses');
  // older: A/B, with and without labels given, equals what it always did
  const ab = { ...course('all'), lessons: parseLessonList(['U1-01-A-a', 'U1-02-B-b', 'U1-03-A-c'].join('\n')).lessons };
  const s0 = M.splitByLetter(ab), s1 = M.splitByLetter(ab, { labels: ['A', 'B'] });
  eq(s0.courses.map((c) => [c.id, M.meetsOf(c), c.lessons.length]), [['c1', 'A', 2], ['course_1', 'B', 1]], 'older: the A/B split is unchanged');
  eq(JSON.stringify(s0.courses), JSON.stringify(s1.courses), 'older: the same with the labels written out');
  // orphan: a lesson coded with a letter the calendar lacks refuses and names it
  const o = M.splitByLetter(four, { labels: ['A', 'B'] });
  eq([o.refused, o.unknown, o.courses.length], ['unknown-letter', ['C', 'D'], 0], 'orphan: a lesson letter the calendar lacks refuses and names it');
  ok(JSON.stringify(four.lessons.map((l) => l.letter)) === JSON.stringify(['A', 'B', 'C', 'D', 'A', 'B']), 'orphan: the course is untouched');
  eq(M.splitByLetter({ ...four, meets: 'C' }, { labels: ['A', 'B', 'C', 'D'] }).refused, 'already-split', 'split: a course on one letter is already split');
  const prev = M.splitPreview(ABCD, { ...four, lessons: four.lessons }, { taken: [], todayISO: '2026-09-01' });
  eq(prev.courses.map(M.meetsOf), ['A', 'B', 'C', 'D'], 'split: the preview reads the calendar\'s letters');
  eq(M.splitPreview(OLD, four, {}).refused, 'unknown-letter', 'orphan: the preview on an A/B calendar refuses');
  ok(M.placeCourse(ABCD, prev.courses[2]).classDates.length > 0, 'split: the C half has class days on the calendar');
}

/* ---- lessons ---- */
{
  eq(parseLessonCode('U1-03-A-T').letter, 'A', 'lessons: A as always');
  eq(parseLessonCode('U1-03-b-T').letter, 'B', 'lessons: b is B as always');
  eq(parseLessonCode('U1-03-C-T'), null, 'lessons: C is not a letter without labels');
  eq(parseLessonCode('U1-03-C-T', ['A', 'B', 'C']).letter, 'C', 'lessons: C with labels');
  eq(parseLessonCode('U1-03-c-T', ['A', 'B', 'C']).letter, 'C', 'lessons: a lower-case c reads C');
  eq(parseLessonCode('U1-03-4-T', ['1', '2', '3', '4']).letter, '4', 'lessons: a number letter');
  eq(parseLessonCode('U1-03-A-T', ['1', '2']), null, 'lessons: A is not a letter on a 1-2 calendar');
  eq(parseLessonCode('U1-03-Ab-T', ['Ab', 'Cd']).letter, 'Ab', 'lessons: a two-character letter');
  const l = parseLessonList('U1-01-C-x\nU1-02-A-y', ['A', 'B']);
  eq([l.lessons.length, l.errors.length, l.errors[0].message], [1, 1, "doesn't match U<unit>-<lesson>-<A|B>-<Title>"], 'lessons: a line with another letter is an error naming the letters');
  eq(parseLessonList('U1-01-C-x', ['A', 'B', 'C']).errors.length, 0, 'lessons: and fine when the calendar has C');
  eq(parseLessonList('U1-01-C-x').errors[0].message, "doesn't match U<unit>-<lesson>-<A|B>-<Title>", 'older: with no labels the message is the old one');
}

/* ---- shape ---- */
{
  eq(cycleLabels({ labels: ['A', 'all'] }), ['A', 'B'], 'shape: an all label falls back to A, B');
  eq(parseLabels('A, B, all'), null, 'shape: typing all is refused');
  eq(SD.cycleLabels({ labels: ['A', 'all'] }), ['A', 'B'], 'shape: and in the shared twin');
  eq(M.readPlan({ ...OLD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [{ ...course('all'), meets: 'junk!' }] } }).plan.courses[0].meets, 'all', 'shape: a stored junk meets reads all');
  const bytes = JSON.stringify(OLD);
  M.placePlan(OLD); SD.dayOf(OLD, '2026-09-01'); SD.cleanBell(OLD.bell);
  eq(JSON.stringify(OLD), bytes, 'shape: reading an older record changes none of its bytes');
}

/* ---- an older page saves over a course on another letter (the fix-up) ---- */
{
  // A page from before AI-89 turns a `meets` it does not know into 'all' when it saves, but it carries a field it
  // does not know through untouched. So a letter other than A or B is `meets: 'all'` plus `meetsLetter`.
  const mkRec = (meets) => ({ ...M.newCourse('Civics', { id: 'c1', meets }), lessons: parseLessonList('U1-01-A-a\nU1-02-B-b').lessons });
  for (const m of ['all', 'A', 'B']) {
    const rec = mkRec(m), bytes = JSON.stringify(rec);
    eq(JSON.stringify(OLDPAGE.normalCourse(rec)), bytes, `older page: a ${m} course is byte-identical after the old page's read and write`);
    const now = M.readPlan({ ...OLD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [JSON.parse(bytes)] } }).plan.courses[0];
    eq(JSON.stringify(now), bytes, `older page: a ${m} course is byte-identical after the current read`);
    ok(!('meetsLetter' in rec), `older page: a ${m} course has no extra field`);
  }
  const c = mkRec('C');
  eq([c.meets, c.meetsLetter], ['all', 'C'], 'older page: a C course is stored as meets all plus meetsLetter');
  const round = JSON.parse(JSON.stringify(OLDPAGE.normalCourse(JSON.parse(JSON.stringify(c)))));
  eq(M.meetsOf(round), 'C', 'older page: a C course survives the old page\'s read and write with its letter kept');
  eq(JSON.stringify(round), JSON.stringify(c), 'older page: and its bytes are unchanged');
  eq(M.readPlan({ ...ABCD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [round] } }).plan.courses.map(M.meetsOf), ['C'], 'older page: the current page still reads C');
  // an old page that then picks B wins over the leftover letter; picking all leaves the letter (nothing a v610 page can clear)
  eq(M.meetsOf({ ...round, meets: 'B' }), 'B', 'older page: choosing B on it afterwards wins');
  eq(M.meetsOf({ ...round, meets: 'A' }), 'A', 'older page: and so does A');
  // the current page's own writer removes the extra field when the choice is all, A or B
  for (const v of ['all', 'A', 'B']) { const w = M.setMeets(JSON.parse(JSON.stringify(round)), v); eq([w.meets, 'meetsLetter' in w], [v, false], `setMeets ${v} removes meetsLetter`); }
  // a record the v611 page wrote, with the letter in `meets`, reads as C and is written back in the new shape
  const v611 = { ...mkRec('all'), meets: 'C' };
  eq(M.meetsOf(v611), 'C', 'v611 record: meets C reads C');
  const back = M.readPlan({ ...ABCD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [v611] } }).plan.courses[0];
  eq([back.meets, back.meetsLetter], ['all', 'C'], 'v611 record: written back in the new shape');
  // every reader agrees on one record
  const L = abLetters(ABCD);
  const sd = { ...ABCD, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [{ ...c, units: [M.newUnit('U', 5, { id: 'u1' })], lessons: [] }] } };
  ok(M.dayValue(ABCD, round, Object.keys(L).find((d) => L[d] === 'C' && d > '2026-09-01'), L).meets === true, 'older page: dayValue meets on a C day');
  ok(M.dayValue(ABCD, round, Object.keys(L).find((d) => L[d] === 'A' && d > '2026-09-01'), L).meets === false, 'older page: dayValue not on an A day');
  ok(M.letterGone(OLD, round) && !M.letterGone(ABCD, round), 'older page: letterGone reads the letter');
  eq(M.splitByLetter(round, { labels: ['A', 'B', 'C', 'D'] }).refused, 'already-split', 'older page: a C course is already split');
  const cf = M.carryForward(sd.plan);
  eq(cf.plan.courses.map((x) => [x.meets, x.meetsLetter]), [['all', 'C']], 'older page: carryForward keeps the letter in the new shape');
  eq(SD.lessonsOn({ ...sd, plan: { ...sd.plan, courses: [{ ...sd.plan.courses[0], pace: {}, lost: [], start: null, units: [{ id: 'u1', name: 'U', code: null, days: 5, pin: null, flex: 0, start: Object.keys(L).find((d) => L[d] === 'C' && d > '2026-09-01'), end: Object.keys(L).find((d) => L[d] === 'C' && d > '2026-09-01'), placed: 1, short: 0 }] }] } }, Object.keys(L).find((d) => L[d] === 'A' && d > '2026-09-01')).length, 0, 'older page: school-day reads the letter too (nothing on an A day)');
}

/* ---- lesson codes with any label ---- */
{
  const labels = ['A+', 'É', 'D', 'D-1', 'E.F'];
  for (const [code, want] of [['U1-01-A+-x', 'A+'], ['U2-03-É-y', 'É'], ['U1-02-D-1-z', 'D-1'], ['U1-02-D-q', 'D'], ['U1-02-E.F-q', 'E.F'], ['U1-02-é-q', 'É']]) {
    const r = parseLessonCode(code, labels);
    eq(r && r.letter, want, `labels: ${code} reads ${want}`);
  }
  eq(parseLessonCode('U1-02-EXF-q', labels), null, 'labels: a dot in a label is not a wildcard');
  eq(parseLessonCode('U1-01-B-x', labels), null, 'labels: a letter that is not one of them is refused');
  eq(parseLessonList('U1-01-A+-x\nU1-02-D-1-y', labels).errors, [], 'labels: a list of them reads');
  const cal = { ...ABCD, abCycle: { ...ABCD.abCycle, labels } };
  const cs = parseLessonList('U1-01-A+-x\nU1-02-É-y\nU1-03-D-1-z', labels).lessons;
  eq(cs.map((l) => l.letter), ['A+', 'É', 'D-1'], 'labels: the lessons keep their letters');
  const day = Object.keys(abLetters(cal)).sort().find((d) => d >= '2026-09-01');
  const sdcal = { ...cal, plan: { v: M.PLAN_VERSION, active: 'c1', algo: M.PLACER_ALGO, courses: [{ ...M.newCourse('X', { id: 'c1' }), lessons: cs.map((l, i) => ({ ...l, on: i === 0 ? day : null })) }] } };
  eq(SD.lessonsOn(sdcal, day).map((x) => x.code), ['U1-01-A+'], 'labels: school-day writes the code of a lesson on an A+ day');
}

/* ---- mutants: each must turn a probe red ---- */
{
  const probes = {
    bell: (sd) => { const b = sd.cleanBell({ schedules: [{ id: 's1', name: 'S', periods: [] }], regular: null, letters: { C: 's1', É: 's1' } }); return b.bell.letters.C === 's1' && b.bell.letters['É'] === 's1'; },
    gone: (m) => m.letterGone(OLD, M.newCourse('x', { meets: 'C' })) && !m.letterGone(ABCD, M.newCourse('x', { meets: 'C' })) && !m.letterGone(OLD, M.newCourse('x', { meets: 'B' })),
    split: (m) => { const four = { ...course('all'), lessons: parseLessonList('U1-01-A-a\nU1-02-C-c', ['A', 'B', 'C']).lessons }; const r = m.splitByLetter(four, { labels: ['A', 'B'] }); return r.refused === 'unknown-letter' && r.courses.length === 0; },
  };
  const planSrc = fs.readFileSync(path.join(here, '..', 'scv-plan.js'), 'utf8');
  const sdSrc = fs.readFileSync(path.join(here, '..', '..', '..', '_shared/school-day.js'), 'utf8');
  const abs = (f) => JSON.stringify(pathToFileURL(path.join(here, '..', f)).href);
  const loadPlan = (src) => import('data:text/javascript,' + encodeURIComponent(src.replace('"./scv-pacing.js"', abs('scv-pacing.js')).replace('"./scv-weeks.js"', abs('scv-weeks.js'))));
  const loadSd = (src) => { const x = { window: {} }; vm.createContext(x); vm.runInContext(src, x); return x.window.SchoolDay; };
  ok(probes.bell(SD) && probes.gone(M) && probes.split(M), 'mutants: every probe passes on the real source');
  const MUT = [
    ['bell', sdSrc, "if (id) out.letters[k] = id;", "", loadSd, 'cleanBell drops the extra letters'],
    ['bell', sdSrc, "k.length > 3 || k === 'all') return;", "k.length > 3 || k === 'all' || true) return;", loadSd, 'cleanBell skips every letter'],
    ['gone', planSrc, 'return m !== "all" && !cycleLabels(cal && cal.abCycle).includes(m);', 'return false;', loadPlan, 'letterGone never says so'],
    ['gone', planSrc, 'return m !== "all" && !cycleLabels(cal && cal.abCycle).includes(m);', 'return m !== "all";', loadPlan, 'letterGone always says so'],
    ['split', planSrc, 'if (out.unknown.length) { out.refused = "unknown-letter"; return out; }', '', loadPlan, 'the split never refuses an unknown letter'],
  ];
  for (const [probe, src, from, to, load, name] of MUT) {
    if (!src.includes(from)) { ok(false, `mutant "${name}": its text is not in the source any more`); continue; }
    let red; try { red = !probes[probe](await load(src.replace(from, to))); } catch { red = true; }
    ok(red, `mutant "${name}" is caught`);
  }
}

console.log(`${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
