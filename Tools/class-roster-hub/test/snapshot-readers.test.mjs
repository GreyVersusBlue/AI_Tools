// snapshot-readers.test.mjs — _shared/student-snapshot.js: StudentSnapshot.attention (WG04 part a) and the
// one-student readers flags / attendance / missing / contacts (WG01 part a, second half of this file).
// Pure Node: the module and _shared/student-flags.js are loaded into a vm context.
//
//   node Tools/class-roster-hub/test/snapshot-readers.test.mjs   (npm run test:snapshot-readers)
//
// Pins: no keys, junk keys and a throwing reader give zeros with followUpsDue null; seeded keys give exact
// counts (absent today only; 2+ M per section, L/E and unlisted students and assignments not counted;
// follow-ups on or before today and not done, null until an entry carries a date; passes over their
// destination's overtime among today's log rows and the passes still out); nothing returned is a string
// (counts only, so no name can leak); the reader is only ever asked for the four keys. Each rule also runs
// against a broken copy of the module (MUTANTS below): the suite must fail on every one.
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(here, '..', '..', '..');
const SOURCE = fs.readFileSync(path.join(SITE, '_shared', 'student-snapshot.js'), 'utf8');
const FLAGS = fs.readFileSync(path.join(SITE, '_shared', 'student-flags.js'), 'utf8');

const TODAY = '2026-12-15';
const at = (h, m = 0, d = 15) => new Date(2026, 11, d, h, m, 0).getTime();   // local, like the page
const NOW = at(10, 0);

const FLAG_DOC = { version: 1, flags: {
  s1: { absent: TODAY }, s2: { absent: '2026-12-14' }, s3: { absent: TODAY, noCall: true }, s4: { noCall: true } } };
const MWT = { v: 1, data: { v: 1, current: 'P1', sections: {
  P1: { rosterName: '', students: [{ id: 'a', name: 'Zed Quill' }, { id: 'b', name: 'Mara Penn' }, { id: 'c', name: 'Oro Vane' }],
    assignments: [{ id: 'x1', title: 'One', due: '' }, { id: 'x2', title: 'Two', due: '' }, { id: 'x3', title: 'Three', due: '' }],
    cells: { x1: { a: 'M', b: 'M', c: 'L', ghost: 'M' }, x2: { a: 'M', b: 'L', c: 'E', ghost: 'M' }, x3: { a: 'M', b: 'M', c: 'M' }, gone: { c: 'M' } } },
  P2: { rosterName: '', students: [{ id: 'a', name: 'Zed Quill' }],
    assignments: [{ id: 'y1', title: 'Y', due: '' }, { id: 'y2', title: 'Y2', due: '' }], cells: { y1: { a: 'M' }, y2: { a: 'M' } } } } } };
// P1: a has 3 M, b has 2 M, c has 1 M (x3), L/E not counted; P2: a has 2 M -> 3 students in all.
const PCL = [{ student: 'Zed Quill', followUp: '2026-12-14' }, { student: 'Mara Penn', followUp: TODAY },
  { student: 'Oro Vane', followUp: '2026-12-20' }, { student: 'Zed Quill', followUp: '2026-12-01', followDone: true }, { student: 'Mara Penn' }];
const DESTS = [{ id: 'd1', label: 'Restroom', overtimeMin: 5 }, { id: 'd2', label: 'Nurse', overtimeMin: 20 }, { id: 'd3', label: 'Locker' }];
const HALL = { sets: {
  P1: { destinations: DESTS,
    log: [{ destId: 'd1', outMs: at(9), durationMin: 5 },          // exactly the limit: over
          { destId: 'd1', outMs: at(9, 10), durationMin: 4 },      // under
          { destId: 'd2', outMs: at(9, 20), durationMin: 25 },     // over
          { destId: 'd1', outMs: at(9, 30, 14), durationMin: 30 }, // yesterday
          { destId: 'd3', outMs: at(9, 40), durationMin: 99 },     // no overtime set
          { destId: 'dX', outMs: at(9, 50), durationMin: 99 }],    // unknown destination
    outNow: [{ destId: 'd1', outMs: NOW - 6 * 60000 },             // out 6 min of 5: over
             { destId: 'd2', outMs: NOW - 19 * 60000 },            // 19 of 20: not yet
             { destId: 'd1', outMs: NOW - 5 * 60000 }] },          // exactly 5: over
  P2: { destinations: [{ id: 'd1', overtimeMin: 3 }], log: [{ destId: 'd1', outMs: at(8), durationMin: 3 }], outNow: [] } } };

function suite(src) {
  const c = {}; c.globalThis = c; vm.createContext(c);
  vm.runInContext(FLAGS, c); vm.runInContext(src, c);      // attention() needs no name-records.js
  const SS = c.StudentSnapshot;
  let passed = 0, failed = 0;
  const ok = (cond, m) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + m); } };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const reader = (store, asked) => key => { if (asked) asked.push(key); return Object.prototype.hasOwnProperty.call(store, key) ? JSON.parse(JSON.stringify(store[key])) : null; };
  const run = (store, extra = {}, asked) => SS.attention({ read: reader(store, asked), today: TODAY, now: NOW, ...extra });
  const ZERO = { absentToday: 0, missing2plus: 0, followUpsDue: null, passesOver: 0 };

  ok(!!SS && typeof SS.attention === 'function', 'StudentSnapshot.attention exists');
  eq(run({}), ZERO, 'no keys: zeros, followUpsDue null');
  eq(SS.attention({ read: () => { throw new Error('boom'); }, today: TODAY, now: NOW }), ZERO, 'a reader that throws: zeros');
  eq(SS.attention(null), ZERO, 'no context: zeros');
  eq(run({ crh_flags_v1: 'junk', mwt_v1: 7, pcl_entries_v1: { a: 1 }, 'hall-pass-log-sections': [] }), ZERO, 'junk keys: zeros');
  eq(run({ mwt_v1: { v: 1, data: { sections: { P1: 5 } } }, 'hall-pass-log-sections': { sets: { P1: null } } }), ZERO, 'junk sections: zeros');

  const full = { crh_flags_v1: FLAG_DOC, mwt_v1: MWT, pcl_entries_v1: PCL, 'hall-pass-log-sections': HALL };
  eq(run(full), { absentToday: 2, missing2plus: 3, followUpsDue: 2, passesOver: 5 }, 'seeded keys: exact counts');
  eq(run({ crh_flags_v1: FLAG_DOC }).absentToday, 2, 'absent: only today, noCall alone is not absent');
  eq(SS.attention({ read: reader(full), today: '2026-12-14', now: NOW }).absentToday, 1, 'absent: another day is another count');
  eq(run({ mwt_v1: MWT.data }).missing2plus, 3, 'missing: the bare document counts like the Store envelope');
  eq(run({ mwt_v1: MWT }).missing2plus, 3, 'missing: 2+ M per section; L, E, an unlisted student or assignment do not count');
  eq(run({ mwt_v1: { v: 1, data: { sections: { P1: { students: [{ id: 'a' }], assignments: [{ id: 'x1' }], cells: { x1: { a: 'M' } } } } } } }).missing2plus, 0, 'missing: one M is not 2+');
  eq(run({ pcl_entries_v1: PCL }).followUpsDue, 2, 'follow-ups: on or before today, not done');
  eq(run({ pcl_entries_v1: [{ student: 'A' }, { student: 'B', followUp: 'tomorrow' }] }).followUpsDue, null, 'follow-ups: null while no entry has a date');
  eq(run({ pcl_entries_v1: [{ student: 'A', followUp: '2026-12-30' }] }).followUpsDue, 0, 'follow-ups: a date in the future is zero, not null');
  eq(run({ pcl_entries_v1: { v: 1, data: PCL } }).followUpsDue, 2, 'follow-ups: an envelope is read too');
  eq(run({ 'hall-pass-log-sections': HALL }).passesOver, 5, 'passes: log rows of today at or over the limit plus passes still out over it');
  eq(run({ 'hall-pass-log-sections': HALL }, { now: NOW + 60000 }).passesOver, 6, 'passes: a pass still out goes over as the minutes pass');
  eq(SS.attention({ read: reader(full), today: '2026-12-14', now: NOW }).passesOver, 3, 'passes: the day decides which log rows count (yesterday has one; the two passes out count anyway)');

  const asked = []; run(full, {}, asked);
  eq(asked.slice().sort(), ['crh_flags_v1', 'hall-pass-log-sections', 'mwt_v1', 'pcl_entries_v1'], 'reads exactly four keys');
  const res = run(full);
  ok(Object.keys(res).length === 4 && Object.values(res).every(v => v === null || typeof v === 'number'), 'counts only: every value is a number or null');
  ok(!/Zed|Quill|Mara|Penn|Oro|Vane/.test(JSON.stringify(res)), 'no seeded name appears in the result');
  return { passed, failed };
}

const base = suite(SOURCE);
console.log(`snapshot-readers.test: ${base.passed} passed, ${base.failed} failed`);
let failed = base.failed, killed = 0;

const MUTANTS = [
  ['absent: any day', "SF.counts(safeRead(ctx, 'crh_flags_v1'), today).absent", "SF.counts(safeRead(ctx, 'crh_flags_v1'), today).students"],
  ['missing: threshold 1', 'live[sid] >= 2', 'live[sid] >= 1'],
  ['missing: threshold 3', 'live[sid] >= 2', 'live[sid] >= 3'],
  ['missing: L counts', "row[sid] === 'M' &&", "(row[sid] === 'M' || row[sid] === 'L') &&"],
  ['missing: unlisted student counts', ' && own(live, sid)) live[sid]++', ') live[sid] = (live[sid] || 0) + 1'],
  ['follow-ups: future counts', 'e.followUp <= today && e.followDone', 'e.followUp <= "9999-01-01" && e.followDone'],
  ['follow-ups: done counts', 'e.followDone !== true', 'true'],
  ['follow-ups: today excluded', 'e.followUp <= today', 'e.followUp < today'],
  ['follow-ups: zero where null', 'return any ? due : null;', 'return due;'],
  ['passes: yesterday counts', 'localIso(r.outMs) !== today', 'false'],
  ['passes: over only above the limit', 'r.durationMin >= limit[r.destId]', 'r.durationMin > limit[r.destId]'],
  ['passes: out-now ignored', "(Array.isArray(s.outNow) ? s.outNow : [])", '[]'],
  ['passes: out-now one minute late', '>= limit[o.destId]) n++', '> limit[o.destId]) n++'],
  ['passes: no overtime counts as 1 minute', 'if (own(limit, r.destId) && num(r.durationMin) !== null && r.durationMin >= limit[r.destId]) n++;', 'if (num(r.durationMin) !== null && r.durationMin >= (limit[r.destId] || 1)) n++;'],
  ['passes: log ignored', "(Array.isArray(s.log) ? s.log : [])", '[]'],
  ['null where zero when no keys', "followUpsDue: followUpsDue(ctx, today),", "followUpsDue: followUpsDue(ctx, today) || 0,"]
];
for (const [name, from, to] of MUTANTS) {
  if (!SOURCE.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in student-snapshot.js`); continue; }
  const log = console.log; console.log = () => {};
  let r; try { r = suite(SOURCE.replace(from, to)); } catch (e) { r = { failed: 1 }; }
  console.log = log;
  if (r.failed) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived: the suite does not test it`); }
}
console.log(`snapshot-readers.test: ${killed}/${MUTANTS.length} mutants killed`);

// ---- WG01 part a: the readers (second half). It lives in its own file so this one stays readable. ----
const { runReaders } = await import('./_snapshot-readers-wg01.mjs');
const rd = await runReaders({ SITE, SOURCE });
failed += rd.failed;
process.exit(failed ? 1 : 0);
