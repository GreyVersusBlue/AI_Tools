// core.test.mjs — CjcCore of 097 Class Jobs Chart (G27), pure Node, seeded.
//
//   node Tools/class-jobs-chart/test/core.test.mjs   (npm run test:class-jobs-core)
//
// Pins the spec's "Done when" over 300 seeds each: with 6 students and 4 one-slot jobs over 6 weeks nobody
// holds the same job two weeks running and everyone sits out exactly once in weeks 1-3 and once in weeks 4-6;
// with 3 students and 5 jobs every student has a job and every job is filled; absent students are left out
// and named; a rename through the roster keeps a student's id, history and memory. Also: the dates, slots,
// idleFirst's order, swap, normalize, and that the draw never calls Math.random.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..', '..');
const ctx = { Math: Object.create(Math) }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, '_shared/grouping.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, '_shared/school-day.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, '..', 'cjc-packs.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, '..', 'cjc-core.js'), 'utf8'), ctx);
const { CjcCore: C, Grouping, CjcPacks: P, SchoolDay: SD } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('097 CjcCore: dates, slots, the weekly draw, idle turns, absences, renames, swaps');

// ---- dates
eq(C.weekOf('2026-12-03'), '2026-11-30', 'a Thursday belongs to its Monday');
eq(C.weekOf('2026-11-30'), '2026-11-30', 'a Monday is its own week');
eq(C.weekOf('2026-12-06'), '2026-11-30', 'a Sunday ends the week before');
eq(C.weekOf('2027-01-01'), '2026-12-28', 'across the new year');
eq(C.weekOf('2026-02-30'), null, 'an impossible date is refused');
eq(C.nextMonday({ weeks: [] }, '2026-12-03'), '2026-11-30', 'no week yet: this week');
eq(C.nextMonday({ weeks: [{ monday: '2026-11-30' }] }, '2026-12-03'), '2026-12-07', 'this week drawn: the next');
eq(C.nextMonday({ weeks: [{ monday: '2026-11-16' }] }, '2026-12-03'), '2026-11-30', 'an old week: this week');
eq(C.longDate('2026-12-07'), 'December 7, 2026', 'long date');

// ---- slots
eq(C.expandRoles([{ title: 'Line leader', slots: 2 }, { title: 'Door holder', slots: 1 }]), ['Line leader', 'Line leader', 'Door holder'], 'slots become repeated role names');
const ut = C.uniqueTitles([{ title: 'Helper' }, { title: 'helper' }, { title: 'Helper' }]).map(j => j.title);
eq(ut, ['Helper', 'helper (2)', 'Helper (3)'], 'two jobs never share a title');

// ---- helpers
let idn = 0;
const mint = () => 'x' + (++idn);
function makeClass(names, jobs) {
  let cls = C.blankClass('Test');
  cls = C.syncStudents(cls, names.map((n, i) => ({ name: n, id: 'r' + i })), mint);
  cls.jobs = jobs.map((j, i) => ({ id: 'j' + i, title: j[0], slots: j[1], note: '' }));
  return cls;
}
const rngOf = seed => Grouping.rng(seed);
let mondays = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26'];
// The draw never reaches Math.random: the engine's rng is the only source.
ctx.Math.random = () => { throw new Error('Math.random called'); };

// ---- 6 students, 4 one-slot jobs, 6 weeks
const SIX = ['Ava', 'Ben', 'Cruz', 'Dana', 'Eli', 'Faye'];
const FOUR = [['Line leader', 1], ['Door holder', 1], ['Paper passer', 1], ['Board eraser', 1]];
let badRepeat = 0, badIdle = 0, badFill = 0, threw = 0;
for (let seed = 1; seed <= 300; seed++) {
  let cls = makeClass(SIX, FOUR);
  const rng = rngOf(seed);
  try {
    for (let w = 0; w < 6; w++) cls = C.newWeek(cls, mondays[w], rng).cls;
  } catch (e) { threw++; if (threw === 1) console.log('  ' + e.message); continue; }
  const weeks = cls.weeks.slice().reverse();     // oldest first
  if (weeks.length !== 6) { badFill++; continue; }
  weeks.forEach(w => { if (Object.values(w.assign).flat().length !== 4 || w.idle.length !== 2) badFill++; });
  for (let i = 1; i < 6; i++) {
    for (const j of Object.keys(weeks[i].assign)) if (weeks[i].assign[j].some(id => weeks[i - 1].assign[j].includes(id))) badRepeat++;
  }
  for (const [a, b] of [[0, 3], [3, 6]]) {
    const off = {};
    weeks.slice(a, b).forEach(w => w.idle.forEach(id => { off[id] = (off[id] || 0) + 1; }));
    if (cls.students.some(s => off[s.id] !== 1)) badIdle++;
  }
}
ok(threw === 0, `the draw never reaches Math.random and never throws (${threw} of 300 did)`);
ok(badFill === 0, `6 students, 4 jobs: every week fills 4 jobs and sits 2 out (${badFill} bad weeks)`);
ok(badRepeat === 0, `6 students, 4 jobs, 6 weeks: nobody holds the same job two weeks running (${badRepeat} repeats over 300 seeds)`);
ok(badIdle === 0, `6 students, 4 jobs: each sits out exactly once in weeks 1-3 and once in 4-6 (${badIdle} bad cycles)`);

// ---- 4 students, 4 jobs: nobody repeats a job until they have had the others
let badCycle = 0;
for (let seed = 1; seed <= 300; seed++) {
  let cls = makeClass(SIX.slice(0, 4), FOUR);
  const rng = rngOf(seed);
  for (let w = 0; w < 4; w++) cls = C.newWeek(cls, mondays[w], rng).cls;
  for (const s of cls.students) {
    const got = C.jobsOf(cls, s.id).map(x => x.jobs[0]);
    if (new Set(got).size !== 4) badCycle++;
  }
}
ok(badCycle === 0, `4 students, 4 jobs, 4 weeks: everyone has had every job once (${badCycle} misses over 300 seeds)`);

// ---- 3 students, 5 jobs
let badFew = 0;
for (let seed = 1; seed <= 300; seed++) {
  let cls = makeClass(SIX.slice(0, 3), [['A', 1], ['B', 1], ['C', 1], ['D', 1], ['E', 1]]);
  const rng = rngOf(seed);
  for (let w = 0; w < 4; w++) {
    const r = C.newWeek(cls, mondays[w], rng);
    cls = r.cls;
    const all = Object.values(r.week.assign);
    const flat = all.flat();
    if (all.some(l => l.length !== 1)) badFew++;                         // every job filled
    if (cls.students.some(s => !flat.includes(s.id))) badFew++;          // every student has one
    if (r.week.idle.length) badFew++;
    if (r.report.doubled.length !== 2) badFew++;
  }
}
ok(badFew === 0, `3 students, 5 jobs: every student has a job, every job is filled, two students have two (${badFew} bad weeks)`);

// ---- slots of two
{
  let cls = makeClass(SIX, [['Line leader', 2], ['Door holder', 2], ['Board eraser', 1]]);
  const r = C.newWeek(cls, mondays[0], rngOf(7));
  eq(Object.values(r.week.assign).map(l => l.length), [2, 2, 1], 'a job with two slots gets two students');
  eq(r.week.idle.length, 1, 'six students, five slots: one sits out');
  const flat = Object.values(r.week.assign).flat();
  ok(new Set(flat).size === flat.length, 'nobody holds two slots of one job');
}

// ---- absent students
{
  let cls = makeClass(SIX, FOUR);
  const absent = [cls.students[1].id, cls.students[4].id];
  const r = C.newWeek(cls, mondays[0], rngOf(3), { absent });
  const flat = Object.values(r.week.assign).flat();
  ok(absent.every(id => !flat.includes(id) && !r.week.idle.includes(id)), 'an absent student gets no job and is not counted as idle');
  eq(r.report.absent, absent, 'the absent students are named in the report');
  eq(r.week.absent, absent, 'and stored on the week');
  eq(r.week.idle.length, 0, 'four here, four jobs: nobody else sits out');
  // being away counts as a turn off: next week those two are not the first to sit out
  const r2 = C.newWeek(r.cls, mondays[1], rngOf(4));
  ok(absent.every(id => !r2.week.idle.includes(id)), 'a student away last week is not sat out again first');
}

// ---- idleFirst order
{
  const weeks = [{ idle: ['a'], absent: [] }, { idle: ['b'], absent: [] }, { idle: ['c'], absent: ['d'] }];
  eq(C.idleFirst(['a', 'b', 'c', 'd', 'e'], weeks, 1, () => 0.5), ['e'], 'never off sits out first');
  eq(C.idleFirst(['a', 'b', 'c', 'd'], weeks, 2, () => 0.5).sort(), ['c', 'd'], 'then the longest ago');
  eq(C.idleFirst(['a', 'b'], weeks, 0, () => 0.5), [], 'none needed: none');
}

// ---- a rename through the roster keeps the student
{
  let cls = makeClass(SIX, FOUR);
  const ids = cls.students.map(s => s.id);
  cls = C.newWeek(cls, mondays[0], rngOf(11)).cls;
  cls = C.newWeek(cls, mondays[1], rngOf(12)).cls;
  const before = C.jobsOf(cls, ids[2]);
  const renamed = SIX.map((n, i) => ({ name: i === 2 ? 'Cruz Alvarez' : n, id: 'r' + i }));
  cls = C.syncStudents(cls, renamed, mint);
  eq(cls.students.map(s => s.id), ids, 'a rename (same roster id) keeps every student id');
  eq(cls.students[2].name, 'Cruz Alvarez', 'and takes the new name');
  eq(C.jobsOf(cls, ids[2]), before, 'the renamed student keeps their history');
  const r = C.newWeek(cls, mondays[2], rngOf(13));
  const mem = r.cls.memory;
  const at = mem.keys.indexOf('i:' + ids[2]);
  ok(at > -1 && mem.names[at] === 'Cruz Alvarez', 'the memory follows the rename by id');
  ok(Grouping.history.rolesOf(mem, 'i:' + ids[2]).length >= 1, 'and keeps the roles held under the old name');
  // a roster with no ids still matches by name
  let bare = C.syncStudents(cls, SIX.map(n => ({ name: n === 'Cruz' ? 'Cruz Alvarez' : n, id: null })), mint);
  eq(bare.students.filter(s => !s.gone).map(s => s.id), ids, 'a roster with no sidecar ids matches by name');
  // someone leaves: kept, marked gone, while a stored week names them
  const left = C.syncStudents(cls, renamed.slice(1), mint);
  ok(left.students.some(s => s.id === ids[0] && s.gone), 'a student who left the roster is kept (gone) while a week names them');
  eq(C.present(left).length, 5, 'and is out of the next draw');
}

// ---- swap
{
  let cls = makeClass(SIX, FOUR);
  cls = C.newWeek(cls, mondays[0], rngOf(21)).cls;
  const w = cls.weeks[0];
  const a = { job: 'j0', id: w.assign.j0[0] }, b = { job: null, id: w.idle[0] };
  const s = C.swap(cls, a, b);
  eq(s.weeks[0].assign.j0, [b.id], 'swap: the student off takes the job');
  ok(s.weeks[0].idle.includes(a.id), 'and the job holder takes the week off');
  eq(cls.weeks[0].assign.j0, [a.id], 'swap never changes the class it was given');
  eq(C.swap(cls, a, a), null, 'a student with themself is no swap');
}

// ---- 12 weeks kept
{
  let cls = makeClass(SIX, FOUR);
  const rng = rngOf(5);
  let m = '2026-08-31';
  for (let i = 0; i < 15; i++) { cls = C.newWeek(cls, m, rng).cls; m = C.addDays(m, 7); }
  eq(cls.weeks.length, 12, 'at most twelve weeks are kept');
  eq(cls.weeks[0].monday, '2026-12-07', 'newest first');
  eq(C.newWeek(cls, '2026-12-07', rng).report.error, 'order', 'a week at or before the newest is refused');
}

// ---- WG23: descriptions, job packs, daily rotation
{
  const long = 'x'.repeat(400);
  const used = {};
  const j = C.cleanJob({ id: 'a', title: 'Line leader', slots: 1, note: '', desc: '  Walk  at   the front. ' + long }, used);
  ok(j.desc.length === C.MAX_DESC && j.desc.startsWith('Walk at the front. '), 'desc is kept, spaces collapsed and clipped to 300');
  eq(C.cleanJob({ id: 'b', title: 'T', slots: 1, note: '' }, {}), { id: 'b', title: 'T', slots: 1, note: '' }, 'a job with no desc has no desc field (older documents are unchanged)');
  eq(C.cleanJob({ id: 'c', title: 'T', slots: 1, desc: 42 }, {}).desc, undefined, 'a non-text desc is dropped');
  const n = C.normalizeClass({ jobs: [{ id: 'j1', title: 'Door', slots: 2, note: 'n', desc: 'Hold it.' }] });
  eq(n.jobs[0].desc, 'Hold it.', 'normalizeClass keeps desc');

  // the packs themselves
  const packs = P.list();
  eq(packs.map(p => p.id), ['general', 'music', 'pe', 'lab', 'art'], 'five packs, in order');
  for (const p of packs) {
    ok(p.jobs.length >= 8 && p.jobs.length <= 10, `${p.name}: 8 to 10 jobs (${p.jobs.length})`);
    const titles = p.jobs.map(x => x.title.toLowerCase());
    ok(new Set(titles).size === titles.length, `${p.name}: no two jobs share a title`);
    for (const x of p.jobs) {
      ok(x.title.length >= 1 && x.title.length <= 60, `${p.name} / ${x.title}: title length`);
      ok(x.slots >= 1 && x.slots <= 4, `${p.name} / ${x.title}: slots 1-4`);
      ok(x.note.length >= 1 && x.note.length <= 120, `${p.name} / ${x.title}: note 1-120 chars (${x.note.length})`);
      ok(x.desc.length >= 20 && x.desc.length <= C.MAX_DESC, `${p.name} / ${x.title}: desc 20-300 chars (${x.desc.length})`);
    }
  }
  P.list()[0].jobs[0].title = 'changed';
  ok(P.list()[0].jobs[0].title !== 'changed', 'list() hands out copies');
  eq(P.get('nope'), null, 'an unknown pack is null');

  // adding a pack skips a title already on the list, and stops at MAX_JOBS
  let c = makeClass(SIX, [['line LEADER', 1], ['Mine', 1]]);
  const general = P.get('general');
  const r = C.addPack(c, general.jobs, mint);
  eq(r.skipped, ['Line leader'], 'a title already listed (any capitals) is skipped');
  eq(r.added.length, general.jobs.length - 1, 'the rest are added');
  eq(r.cls.jobs.length, 2 + general.jobs.length - 1, 'the class has them');
  eq(c.jobs.length, 2, 'addPack never changes the class it was given');
  ok(r.cls.jobs.every(x => x.id) && new Set(r.cls.jobs.map(x => x.id)).size === r.cls.jobs.length, 'every job has its own id');
  ok(r.cls.jobs.find(x => x.title === 'Door holder').desc.length > 20, 'a pack job arrives with its desc');
  const again = C.addPack(r.cls, general.jobs, mint);
  eq(again.added, [], 'adding the same pack twice adds nothing');
  const both = C.addPack(r.cls, P.get('music').jobs, mint);
  ok(both.skipped.includes('Librarian'), 'Librarian in a second pack is one job');
  let big = makeClass(SIX, []);
  big.jobs = Array.from({ length: C.MAX_JOBS - 3 }, (_, i) => ({ id: 'q' + i, title: 'Filler ' + i, slots: 1, note: '' }));
  const capped = C.addPack(big, P.get('pe').jobs, mint);
  eq(capped.cls.jobs.length, C.MAX_JOBS, 'adding stops at MAX_JOBS');
  ok(capped.full && capped.added.length === 3, 'and says the list is full');

  // cadence: an old document is weekly; 'day' survives normalize; a weekly class stores no field
  eq(C.cadenceOf(C.normalizeClass({ jobs: [], weeks: [] })), 'week', 'an old document loads as weekly');
  eq(C.cadenceOf(C.normalizeClass({ cadence: 'fortnight' })), 'week', 'an unknown cadence is weekly');
  eq(C.normalizeClass({ cadence: 'day' }).cadence, 'day', "'day' is kept");
  ok(!('cadence' in C.normalizeClass({ cadence: 'week' })), 'weekly stores no cadence field');

  // the next day: a weekday with no calendar
  const none = { weeks: [], cadence: 'day' };
  eq(C.nextDate(none, '2026-12-09'), '2026-12-09', 'daily, nothing drawn: today');
  eq(C.nextDate(none, '2026-12-12'), '2026-12-14', 'daily, Saturday: Monday');
  eq(C.nextDate({ cadence: 'day', weeks: [{ monday: '2026-12-11' }] }, '2026-12-11'), '2026-12-14', 'daily, Friday drawn: the next day skips the weekend');
  eq(C.nextDate({ cadence: 'day', weeks: [{ monday: '2026-12-09' }] }, '2026-12-11'), '2026-12-11', 'daily, an older draw: today');
  eq(C.nextDate({ cadence: 'week', weeks: [{ monday: '2026-11-30' }] }, '2026-12-03'), '2026-12-07', 'weekly is unchanged');
  // with a calendar: a weekend and a holiday are skipped
  const cal = { meta: { start: '2026-08-10', end: '2027-06-10' }, dayTypes: [{ id: 'holiday', label: 'No school', noSchool: true }], days: {} };
  const probe = SD.isSchoolDay(cal, '2026-12-10');
  const calFor = (holidays) => {
    const c2 = JSON.parse(JSON.stringify(cal));
    holidays.forEach(h => { c2.days[h] = { types: ['holiday'] }; });
    return c2;
  };
  ok(typeof probe === 'boolean', 'SchoolDay.isSchoolDay answers for a fixture calendar');
  const wk = calFor([]);
  const hol = calFor(['2026-12-14']);
  eq(C.nextDate({ cadence: 'day', weeks: [{ monday: '2026-12-11' }] }, '2026-12-11', wk), SD.nextSchoolDay(wk, '2026-12-11'), 'with a calendar the next day is SchoolDay.nextSchoolDay');
  const viaHol = C.nextDate({ cadence: 'day', weeks: [{ monday: '2026-12-11' }] }, '2026-12-11', hol);
  ok(viaHol === '2026-12-15', 'a calendar holiday is skipped (' + viaHol + ')');
  ok(C.drawDay('2026-12-10', wk) && !C.drawDay('2026-12-12', wk), 'drawDay: a Thursday is a draw day, a Saturday is not');

  // two days running draw, each its own record; a week at or before the newest is refused
  let d = makeClass(SIX, FOUR);
  d.cadence = 'day';
  const rng = rngOf(3);
  const r1 = C.newWeek(d, '2026-12-10', rng);
  ok(r1.week && r1.week.monday === '2026-12-10', 'a daily draw keeps the date itself (not its Monday)');
  const r2 = C.newWeek(r1.cls, '2026-12-11', rng);
  ok(r2.week && r2.cls.weeks.length === 2 && r2.cls.weeks[0].monday === '2026-12-11', 'the next day draws too, newest first');
  eq(C.newWeek(r2.cls, '2026-12-11', rng).report.error, 'order', 'the same day twice is refused');
  const w1 = C.newWeek(makeClass(SIX, FOUR), '2026-12-10', rngOf(3));
  eq(w1.week.monday, '2026-12-07', 'a weekly draw still folds a Thursday to its Monday');
  eq(C.weekdayName('2026-12-10'), 'Thursday', 'weekdayName');
  eq(C.nextMonday({ weeks: [{ monday: '2026-12-10' }] }, '2026-12-10'), '2026-12-14', "a daily class's date folds to its Monday when the class goes back to weekly");
  const dj = C.defaultJobs(mint, P.get('general').jobs);
  ok(dj.length === 6 && dj.every(x => x.slots === 1 && x.desc && x.desc.length > 20), 'the usual six lend their steps from the General pack');
  ok(C.defaultJobs(mint).every(x => !('desc' in x)), 'and with no pack they are as before');
}

// ---- refusals and normalize
{
  const empty = makeClass(SIX, []);
  eq(C.newWeek(empty, mondays[0], rngOf(1)).report.error, 'jobs', 'no jobs: no draw');
  const all = makeClass(['A'], FOUR);
  eq(C.newWeek(all, mondays[0], rngOf(1), { absent: [all.students[0].id] }).report.error, 'nobody', 'everyone away: no draw');
  const n = C.normalize({ current: 'nope', classes: { '__proto__': {}, P3: { students: [{ id: 'a1', name: ' Ava ' }, { id: 'a1', name: 'dup' }, { id: 'bad id!', name: 'x' }],
    jobs: [{ id: 'j1', title: 'Line leader', slots: 9 }, { id: 'j1', title: 'again' }, { id: 'j2', title: '' }],
    weeks: [{ monday: '2026-09-07', assign: { j1: ['a1', 'ghost'], zz: ['a1'] }, idle: ['ghost'] }, { monday: 'soon' }] } } });
  eq(Object.keys(n.classes), ['P3'], 'normalize drops a __proto__ class');
  eq(n.current, 'P3', 'an unknown current falls back to the first class');
  eq(n.classes.P3.students, [{ id: 'a1', name: 'Ava', rid: null }], 'students: duplicate and bad ids dropped, names trimmed');
  eq(n.classes.P3.jobs, [{ id: 'j1', title: 'Line leader', slots: 4, note: '' }], 'jobs: slots capped at 4, duplicate id and empty title dropped');
  eq(n.classes.P3.weeks, [{ monday: '2026-09-07', assign: { j1: ['a1'] }, idle: [], absent: [] }], 'weeks: unknown jobs, students and dates dropped');
  eq(C.normalize(null), C.blankDoc(), 'junk is a blank document');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
