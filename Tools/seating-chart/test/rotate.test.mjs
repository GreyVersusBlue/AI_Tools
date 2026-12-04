// Rotate seats (improvement list G15, AI-141): the pure half, rotate() and needsBeforeRotation()
// in seating-solve.mjs. Pure Node, no browser, no port.
//   node Tools/seating-chart/test/rotate.test.mjs
// Seeded throughout, so every result is the same on every machine.
import {
  gridDesks, checkHistoryConstraints, newHistoryEntry, neighborMap, pairKey,
} from '../seating.mjs';
import { rng, solve, rotate, needsBeforeRotation, ROTATE_PREFS } from '../seating-solve.mjs';

let passed = 0, failed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error('FAIL: ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}  got ${JSON.stringify(a)}  want ${JSON.stringify(b)}`);

/* 20 students, a 6 x 5 room (10 spare desks), two keep-apart pairs and one pinned seat. */
function fixture() {
  const desks = gridDesks(6, 5, rng(7)).map((d, i) => ({ ...d, id: 'd' + i, locked: false }));
  const students = Array.from({ length: 20 }, (_, i) => ({ id: 's' + i, name: 'Student ' + i, note: '', flag: false, photo: '' }));
  const sec = { id: 'sec', name: 'P1', students, desks, assign: {}, apart: [['s1', 's2'], ['s3', 's4']], together: [], layouts: [], history: [], prefs: { noRepeatSeat: 0, newNeighbours: 0 } };
  sec.assign = solve(sec, { seed: 11 }).assign;
  const pinDesk = Object.keys(sec.assign).find(d => sec.assign[d] === 's0');
  sec.desks.find(d => d.id === pinDesk).locked = true;
  return { sec, pinDesk };
}
const neighbourPairs = (desks, assign) => {
  const nb = neighborMap(desks), out = new Set();
  for (const [d, s] of Object.entries(assign)) for (const n of nb[d] || []) if (assign[n]) out.add(pairKey(s, assign[n]));
  return out;
};

/* ---- needsBeforeRotation --------------------------------------------- */
{
  const { sec } = fixture();
  ok(needsBeforeRotation(sec, '2026-12-04'), 'a seated section with no history needs a "Before rotation" record');
  sec.history.push(newHistoryEntry(sec, { date: '2026-12-03', label: 'Unit 1' }, rng(1)));
  ok(needsBeforeRotation(sec, '2026-12-04'), 'a record from yesterday does not count for today');
  sec.history.push(newHistoryEntry(sec, { date: '2026-12-04', label: 'Before rotation' }, rng(2)));
  ok(!needsBeforeRotation(sec, '2026-12-04'), 'a record dated today means the second rotation records nothing');
  ok(!needsBeforeRotation({ ...sec, assign: {}, history: [] }, '2026-12-04'), 'nobody seated: nothing to record');
  ok(!needsBeforeRotation(null, '2026-12-04') && !needsBeforeRotation({}, '2026-12-04'), 'a missing or empty section does not throw');
}

/* ---- rotate: the rules hold, the pin holds, and nobody repeats a seat -- */
for (const seed of [1, 2, 3, 4, 5]) {
  const { sec, pinDesk } = fixture();
  sec.history.push(newHistoryEntry(sec, { date: '2026-12-04', label: 'Before rotation', quarter: 'Q2' }, rng(seed)));
  const prefsBefore = JSON.stringify(sec.prefs);
  const oldPairs = neighbourPairs(sec.desks, sec.assign);
  const r = rotate(sec, { seed });
  eq(r.score[0], 0, `seed ${seed}: no Must rule is broken`);
  ok(r.apartOK, `seed ${seed}: both keep-apart pairs are apart`);
  eq(r.unseated.length, 0, `seed ${seed}: everyone has a desk`);
  eq(r.assign[pinDesk], 's0', `seed ${seed}: the pinned student has not moved`);
  const reps = checkHistoryConstraints({ ...sec, assign: r.assign }, '').repeats.filter(x => x.studentId !== 's0');
  eq(reps.length, 0, `seed ${seed}: nobody but the pinned student is in a seat they have had`);
  const kept = [...neighbourPairs(sec.desks, r.assign)].filter(p => oldPairs.has(p));
  ok(kept.length <= 2, `seed ${seed}: at most two old neighbour pairs survive with 10 spare desks (${kept.length})`);
  eq(JSON.stringify(sec.prefs), prefsBefore, `seed ${seed}: the section's own preferences are not changed`);
}

/* ---- the override is what does it: plain solve with the teacher's prefs at 0 repeats seats ---- */
{
  let plainRepeats = 0, rotRepeats = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const { sec } = fixture();
    sec.history.push(newHistoryEntry(sec, { date: '2026-12-04', label: 'x' }, rng(seed)));
    plainRepeats += checkHistoryConstraints({ ...sec, assign: solve(sec, { seed }).assign }, '').repeats.length;
    rotRepeats += checkHistoryConstraints({ ...sec, assign: rotate(sec, { seed }).assign }, '').repeats.length;
  }
  ok(plainRepeats > rotRepeats, `Auto-assign with both preferences off repeats more seats (${plainRepeats}) than Rotate (${rotRepeats})`);
  eq({ ...ROTATE_PREFS }, { noRepeatSeat: 3, newNeighbours: 2 }, 'Rotate turns no-repeat-seat to 3 and new-neighbours to 2');
  ok(Object.isFrozen(ROTATE_PREFS), 'ROTATE_PREFS cannot be changed by a caller');
}

/* ---- a caller's prefs cannot turn the rotation off; keep is always 'locked' ---- */
{
  const { sec, pinDesk } = fixture();
  sec.history.push(newHistoryEntry(sec, { date: '2026-12-04', label: 'x' }, rng(9)));
  const r = rotate(sec, { seed: 9, prefs: { noRepeatSeat: 0, newNeighbours: 0 }, keep: 'all' });
  eq(r.moved, [], 'keep is forced to locked (a keep:all result would list who moved)');
  const reps = checkHistoryConstraints({ ...sec, assign: r.assign }, '').repeats.filter(x => x.studentId !== 's0');
  eq(reps.length, 0, 'a prefs override from the caller does not switch the rotation off');
  eq(r.assign[pinDesk], 's0', 'the pin still holds');
}

console.log(`rotate.test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
