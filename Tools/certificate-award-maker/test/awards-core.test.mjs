// awards-core.test.mjs — 042's year award log and threshold fill, the pure half
// (Tools/certificate-award-maker/cam-awards.js, improvement list G22).
//
//   node Tools/certificate-award-maker/test/awards-core.test.mjs
//
// What it holds: recording the same batch twice adds it once; a student's
// count and latest award are right across two dates; a stored log that is
// damaged, too long or carries a too-long reason is cleaned and capped;
// remove takes one line or a list; "who has no award yet" against a roster;
// 008's points through the real BPTerm.summarize (three students at 20, 25
// and 31 points, minimum 25, is exactly two lines); 033's minutes summed in
// the date range only; the batch box's lines. Then each mutant of the module
// that a careless edit could make is run against the same checks and must
// fail at least one.
//
// Every name is invented. Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = readFileSync(path.join(SITE, 'Tools/certificate-award-maker/cam-awards.js'), 'utf8');
const TERM = readFileSync(path.join(SITE, 'Tools/behavior-points-tracker/term.js'), 'utf8');

function load(src) {
  const ctx = { Date, Math, JSON, globalThis: null };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  vm.runInContext(TERM, ctx);
  return { A: ctx.CamAwards, T: ctx.BPTerm };
}

function checks({ A, T }, ok, eq) {
  let n = 0;
  const id = () => 'id' + (++n);

  /* recording */
  const batch = [
    { name: 'Avery Quill', title: 'Most Improved', reason: 'for fractions' },
    { name: 'Blake Fern', title: 'Most Improved', reason: '' },
  ];
  let r = A.add([], batch, '2026-12-01', id);
  eq(r.added.length, 2, 'add: a batch of two adds two');
  r = A.add(r.log, batch, '2026-12-01', id);
  eq(r.added.length, 0, 'add: the same batch on the same date adds nothing');
  eq(r.skipped, 2, 'add: and says it skipped two');
  eq(r.log.length, 2, 'add: the log still holds two');
  r = A.add(r.log, [{ name: '  avery   QUILL ', title: 'most improved' }], '2026-12-01', id);
  eq(r.added.length, 0, 'add: a repeat matches ignoring case and spacing');
  r = A.add(r.log, [{ name: 'Avery Quill', title: 'Student of the Month' }], '2026-12-01', id);
  eq(r.added.length, 1, 'add: a different title the same day is a new award');
  r = A.add(r.log, batch.slice(0, 1), '2026-12-08', id);
  eq(r.added.length, 1, 'add: the same award on another date is a new award');
  const dup = A.add([], [{ name: 'Casey Wren', title: 'X' }, { name: 'Casey Wren', title: 'X' }], '2026-12-01', id);
  eq(dup.added.length, 1, 'add: a line repeated inside one batch is added once');
  eq(A.add([], [{ name: '', title: 'X' }, { name: '   ' }], '2026-12-01', id).added.length, 0, 'add: a blank name is not an award');
  eq(A.add([], batch, 'Dec 1', id).added.length, 0, 'add: a date that is not ISO records nothing');
  const before = JSON.stringify(r.log);
  A.add(r.log, [{ name: 'Dana Moss', title: 'X' }], '2026-12-09', id);
  eq(JSON.stringify(r.log), before, 'add: the log passed in is not changed');
  eq(A.add([], [{ name: 'Eli Stone', reason: 'x'.repeat(500) }], '2026-12-01', id).log[0].reason.length, 200, 'add: a reason is capped at 200 characters');

  /* the table */
  const rows = A.byStudent(r.log);
  eq(rows.map(x => x.name).join('|'), 'Avery Quill|Blake Fern', 'byStudent: one row per student, by name');
  eq(rows[0].count, 3, 'byStudent: Avery has three awards across two dates');
  eq(rows[1].count, 1, 'byStudent: Blake has one');
  eq(rows[0].latest.iso, '2026-12-08', 'byStudent: the latest is the newest date');
  eq(rows[0].latest.title, 'Most Improved', 'byStudent: and its title');
  const mixed = A.byStudent([
    { id: 'x1', name: 'Fay Lin', title: 'B', iso: '2026-12-05' },
    { id: 'x2', name: 'fay lin', title: 'A', iso: '2026-11-02' },
  ]);
  eq(mixed.length, 1, 'byStudent: two spellings of one name are one row');
  eq(mixed[0].latest.title, 'B', 'byStudent: latest is by date, not by order recorded');

  /* remove */
  const one = A.remove(r.log, r.log[0].id);
  eq(one.length, r.log.length - 1, 'remove: takes one line');
  eq(A.remove(r.log, [r.log[0].id, r.log[1].id]).length, r.log.length - 2, 'remove: takes a list (Undo of a recording)');
  eq(A.remove(r.log, 'nope').length, r.log.length, 'remove: an unknown id changes nothing');

  /* normalize */
  eq(A.normalize(null).length, 0, 'normalize: not a list is empty');
  eq(A.normalize([null, 7, { id: 'a', name: 'X' }, { id: 'b', name: 'Y', iso: '2026-1-1' }, { name: 'Z', iso: '2026-12-01' }]).length, 0, 'normalize: lines missing a name, date or id are dropped');
  eq(A.normalize([{ id: 'a', name: 'X', iso: '2026-12-01' }, { id: 'a', name: 'Y', iso: '2026-12-01' }]).length, 1, 'normalize: a repeated id keeps the first');
  const big = Array.from({ length: 650 }, (_, i) => ({ id: 'k' + i, name: 'S' + i, title: 't', iso: '2026-12-01' }));
  const capped = A.normalize(big);
  eq(capped.length, 600, 'normalize: at most 600 lines');
  eq(capped[0].id, 'k50', 'normalize: the newest are kept');

  /* who has no award */
  eq(A.withoutAward(r.log, ['Blake Fern', 'Casey Wren', 'avery quill', 'Casey Wren', '']).join('|'), 'Casey Wren', 'withoutAward: only names with nothing recorded, once each');

  /* 008 through BPTerm.summarize */
  const day = (iso, pts) => ({ date: iso, iso, rows: pts.map(([name, points]) => ({ name, points, pos: 0, neg: 0 })) });
  const sets = {
    'Period 3': { history: [
      day('2026-11-02', [['Avery Quill', 10], ['Blake Fern', 15], ['Casey Wren', 20]]),
      day('2026-11-09', [['Avery Quill', 10], ['Blake Fern', 10], ['Casey Wren', 11]]),
      day('2026-12-15', [['Avery Quill', 99]]),
    ] },
    'Period 5': { history: [day('2026-11-03', [['Dana Moss', 400]])] },
  };
  const sum = T.summarize(sets, { from: '2026-11-01', to: '2026-11-30', sections: ['Period 3'] });
  const got = A.atLeast(A.pointsTotals(sum), 25);
  eq(got.map(x => x.name + ':' + x.total).join('|'), 'Casey Wren:31|Blake Fern:25', 'points: 20, 25 and 31 at a minimum of 25 is exactly two, highest first');
  eq(A.batchLines(got, 'for earning 25 behavior points'), 'Casey Wren, for earning 25 behavior points\nBlake Fern, for earning 25 behavior points', 'points: the batch box lines');
  eq(A.atLeast(A.pointsTotals(sum), 'x').length, 0, 'atLeast: a minimum that is not a number fills nothing');
  eq(A.atLeast([{ name: 'A', total: 3 }, { name: 'a', total: 7 }], 1).map(x => x.total).join(), '7', 'atLeast: one name in two sections is listed once, at its higher total');

  /* 033 minutes in range */
  const sec = {
    roster: ['Avery Quill', 'Blake Fern', 'Casey Wren'],
    logs: {
      'Avery Quill': [
        { id: 'e1', date: '2026-10-31', minutes: 500 },
        { id: 'e2', date: '2026-11-01', minutes: 200 },
        { id: 'e3', date: '2026-11-30', minutes: '100' },
        { id: 'e4', date: '2026-12-01', minutes: 900 },
      ],
      'Blake Fern': [{ id: 'e5', date: '2026-11-10', minutes: 299 }, { id: 'e6', date: '', minutes: 50 }, { id: 'e7', date: '2026-11-11', minutes: '' }],
    },
  };
  const rt = A.readingTotals(sec, '2026-11-01', '2026-11-30');
  eq(rt.map(x => x.name + ':' + x.total).join('|'), 'Avery Quill:300|Blake Fern:299|Casey Wren:0', 'reading: minutes inside the range only, ends included');
  eq(A.atLeast(rt, 300).map(x => x.name).join(), 'Avery Quill', 'reading: 300 minutes at a minimum of 300');
  eq(A.readingTotals(sec, '', '').find(x => x.name === 'Avery Quill').total, 1700, 'reading: open dates count everything dated');
  eq(A.readingTotals(null, '', '').length, 0, 'reading: no section is nothing');

  eq(A.batchLines([{ name: 'Okafor, Ben' }], 'for a | b'), 'Okafor  Ben, for a   b'.replace(/ {2,}/g, ' '), 'batchLines: a comma in a name or a bar in a reason cannot split the line');
  eq(A.batchLines([{ name: 'Ann Lee' }], ''), 'Ann Lee', 'batchLines: no reason is the name alone');
}

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('CamAwards — the year award log and threshold fill');
checks(load(SRC), ok, eq);

/* Mutants: each must make at least one check fail. */
const MUTANTS = [
  ['no repeat check', "if (have[k]) { skipped++; return; }", 'if (false) { skipped++; return; }'],
  ['repeat ignores the date', "var k = fold(name) + '\\u0000' + fold(title) + '\\u0000' + iso;", "var k = fold(name) + '\\u0000' + fold(title);"],
  ['no cap', 'return out.length > CAP ? out.slice(out.length - CAP) : out;', 'return out;'],
  ['oldest kept at the cap', 'out.slice(out.length - CAP)', 'out.slice(0, CAP)'],
  ['latest is last recorded', 'r.latest = r.awards[r.awards.length - 1];', 'r.latest = r.awards[0];'],
  ['strict threshold', 'if (!isFinite(t) || t < m) return;', 'if (!isFinite(t) || t <= m) return;'],
  ['reading range open at the end', 'if (to && e.date > to) return;', ''],
  ['reading range open at the start', 'if (from && e.date < from) return;', ''],
  ['reason not capped', 'var MAX_REASON = 200;', 'var MAX_REASON = 2000;'],
];
let killed = 0;
for (const [label, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { ok(false, `mutant "${label}": its text is no longer in cam-awards.js`); continue; }
  let fl = 0;
  try { checks(load(SRC.replace(from, to)), c => { if (!c) fl++; return c; }, (a, b) => { if (a !== b) fl++; return a === b; }); } catch { fl++; }
  if (ok(fl > 0, `mutant "${label}" is caught`)) killed++;
}
console.log(`  ${killed} of ${MUTANTS.length} mutants caught`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
