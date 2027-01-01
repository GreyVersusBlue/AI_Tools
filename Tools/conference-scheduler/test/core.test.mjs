// core.test.mjs — CschCore (Tools/conference-scheduler/csch-core.js), the rules of 153 Conference Scheduler (wishlist WG26, AI-452).
//
//   node Tools/conference-scheduler/test/core.test.mjs   (npm run test:csch-core)
//
// Pins (every expectation is worked out here, not read back from the model):
//  - makeSlots: 4:00 to 7:00 at 15 minutes is 12 slots, 4:00 ... 6:45, each 15 minutes; a break of 10 minutes after every 4 meetings
//    puts a blocked break slot at 5:00 and 6:10 (3 breaks never fit: the evening never ends on one), the next meeting starts when the
//    break ends, and every slot ends inside the evening; minutes that do not divide the evening leave the last part out; end before
//    start, junk times and junk lengths give no slots or are clamped; the cap of 80 holds;
//  - timeText / dateText / parseTime: "4:15 PM", "Tuesday, March 2, 2027" (2027-03-02 is a Tuesday: worked out with Date.UTC here), a
//    bare "4:00" is PM, "12:30" is noon, "16:00", "4 pm", "12:15 AM", a day fraction;
//  - assign / swap / clear / setDone / setBlocked / update / fillInOrder / unbooked: a student holds one slot; an occupied, blocked or
//    break slot refuses; swap trades two bookings (and moves a booking into an open slot); nothing mutates what it was handed;
//  - shownTimes: "running late by N" shifts only the slots after the last one ticked Done, and nothing stored changes;
//  - slipLine: the sentence, with the date or the room left out when there is none;
//  - matchRoster: exact, tolerant (case, accents, punctuation), "Last, First", preferred name; two students it could be is ambiguous and
//    not matched; a name that is not on the roster is not matched;
//  - importMeetings: THE FIXTURE IS BUILT BY conference-signup/core.js exportSheets() ITSELF (staff-booked meetings in the real
//    sign-up state), so the column contract is tested against the code that writes the file: the teacher list, one teacher's meetings
//    with the times read as PM, the guardian, no confirmation code kept anywhere; a sheet pasted without the Matrix, a header in the
//    wrong place, a file that is not the Meetings sheet; placeMeetings books them by time, matches the roster, lists the unmatched,
//    the no-slot and the taken;
//  - normalize: junk of every kind (null, strings, arrays, wrong types, a booked slot with no name, a status that does not exist,
//    a note of 5,000 characters, slots out of order, a bad current) reads as a document the page can use, and a good one is unchanged.
//  - whoIs, seat, settle, slipEs, slipPlaces (AI-511): which student a slot is and when nobody can say, whose guardian it is, the Spanish slip out of 085's template, the pairs.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../csch-core.js';
import { newState, adminBook, exportSheets } from '../../../conference-signup/core.js';
import fs from 'node:fs';

const C = globalThis.CschCore;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const times = ev => ev.slots.map(s => s.time);

// ---- makeSlots ----
const EVE = { start: '16:00', end: '19:00', minutes: 15 };
let slots = C.makeSlots(EVE);
eq(slots.length, 12, '4:00 to 7:00 at 15 minutes is 12 slots');
eq(times({ slots }), ['16:00', '16:15', '16:30', '16:45', '17:00', '17:15', '17:30', '17:45', '18:00', '18:15', '18:30', '18:45'], 'the twelve start times');
ok(slots.every(s => s.mins === 15 && s.status === 'open' && !s.brk && s.studentId === null && s.name === '' && s.lang === 'en'), 'every slot is an open 15-minute meeting');

slots = C.makeSlots({ ...EVE, breakEvery: 4, breakMinutes: 10 });
// worked out by hand: 4:00, 4:15, 4:30, 4:45 (ends 5:00), break 5:00 to 5:10, 5:10 ... 5:55 (4 more, ends 6:10), break 6:10 to 6:20,
// then 6:20, 6:35, 6:50 (ends 7:05: too late), so the third group has two meetings: 6:20 and 6:35 (ends 6:50); 6:50 + 15 = 7:05 > 7:00.
eq(slots.map(s => (s.brk ? 'B' : '') + s.time), ['16:00', '16:15', '16:30', '16:45', 'B17:00', '17:10', '17:25', '17:40', '17:55', 'B18:10', '18:20', '18:35'], 'breaks of 10 minutes after every 4 meetings');
ok(slots.filter(s => s.brk).every(s => s.status === 'blocked' && s.mins === 10), 'a break is a blocked slot of the break length');
ok(slots.every(s => C.toMin(s.time) + s.mins <= 19 * 60), 'every slot ends inside the evening');
for (let i = 1; i < slots.length; i++) ok(C.toMin(slots[i].time) === C.toMin(slots[i - 1].time) + slots[i - 1].mins, `slot ${i} starts when slot ${i - 1} ends`);
// a break that would leave no room for another meeting is not put in
eq(C.makeSlots({ start: '16:00', end: '17:00', minutes: 15, breakEvery: 4, breakMinutes: 10 }).length, 4, 'an evening never ends on a break');
eq(C.makeSlots({ start: '16:00', end: '17:00', minutes: 25 }).map(s => s.time), ['16:00', '16:25'], '25-minute slots leave the last 10 minutes out');
eq(C.makeSlots({ start: '19:00', end: '16:00', minutes: 15 }), [], 'an end before the start gives no slots');
eq(C.makeSlots({ start: 'x', end: '19:00' }), [], 'a junk start gives no slots');
eq(C.makeSlots(null), [], 'null gives no slots');
eq(C.makeSlots({ start: '16:00', end: '17:00', minutes: 1 }).length, 12, 'a 1-minute slot is raised to 5 minutes');
eq(C.makeSlots({ start: '16:00', end: '23:59', minutes: 500 }).length, 7, 'a 500-minute slot is lowered to 60 minutes (16:00 ... 22:00)');
eq(C.makeSlots({ start: '00:00', end: '23:59', minutes: 5 }).length, C.MAX_SLOTS, 'the cap of 80 slots holds');
eq(C.makeSlots({ start: '16:00', end: '17:00', minutes: 15, breakEvery: 2, breakMinutes: 0 }).filter(s => s.brk).length, 0, 'a break of 0 minutes is no break');

// ---- time and date ----
eq([C.timeText('16:15'), C.timeText('00:05'), C.timeText('12:00'), C.timeText('09:30'), C.timeText('junk')], ['4:15 PM', '12:05 AM', '12:00 PM', '9:30 AM', ''], 'timeText');
const dow = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d + 'T00:00:00Z').getUTCDay()];
for (const d of ['2027-03-02', '2026-10-13', '2028-02-29', '2027-12-31']) ok(C.dateText(d).startsWith(dow(d) + ', '), `dateText names the right weekday for ${d} (${C.dateText(d)})`);
eq(C.dateText('2027-03-02'), 'Tuesday, March 2, 2027', 'dateText in full');
eq([C.dateText('2027-02-30'), C.dateText('2027-13-01'), C.dateText(''), C.dateText(null), C.dateText('3/2/27')], ['', '', '', '', ''], 'dateText of an impossible or foreign date is empty');
eq(['4:00', '4:15 PM', '4 pm', '16:00', '12:30', '12:15 AM', '12:00 pm', '4:00pm', '11:59', ' 5:05 '].map(C.parseTime), ['16:00', '16:15', '16:00', '16:00', '12:30', '00:15', '12:00', '16:00', '23:59', '17:05'], 'parseTime');
eq([C.parseTime(2 / 3), C.parseTime(0.5), C.parseTime('25:00'), C.parseTime('4:75'), C.parseTime('soon'), C.parseTime(''), C.parseTime(null), C.parseTime('13 pm')], ['16:00', '12:00', '', '', '', '', '', ''], 'parseTime: a day fraction, and junk');

// ---- bookings ----
const ev0 = C.defaultEvent({ date: '2027-03-02', room: '12' });
eq([ev0.title, ev0.start, ev0.end, ev0.minutes, ev0.slots.length], ['Parent-teacher conferences', '16:00', '19:00', 15, 12], 'the default evening');
const frozen = JSON.stringify(ev0);
const AV = { id: 'r1', name: 'Avery Stone', guardian: 'Pat Stone' }, BL = { id: 'r2', name: 'Blake Rivers' }, CA = { id: null, name: 'Casey Lin' };
let ev = C.assign(ev0, 1, AV);
eq(JSON.stringify(ev0), frozen, 'assign does not change what it was handed');
eq([ev.slots[1].status, ev.slots[1].name, ev.slots[1].studentId, ev.slots[1].guardian, ev.slots[1].lang], ['booked', 'Avery Stone', 'r1', 'Pat Stone', 'en'], 'assign books the slot');
eq(C.assign(ev, 1, BL), null, 'an occupied slot refuses');
eq(C.assign(ev, 2, AV), null, 'a student who already has a slot is refused (by id)');
eq(C.assign(ev, 2, { id: 'zz', name: 'AVERY  stone' }), null, '...and by the name, case and spacing aside');
eq([C.assign(ev, -1, BL), C.assign(ev, 99, BL), C.assign(ev, 1.5, BL), C.assign(ev, 2, null), C.assign(ev, 2, { name: '   ' })], [null, null, null, null, null], 'a bad index, student or name is refused');
ev = C.assign(ev, 0, BL); ev = C.assign(ev, 2, CA);
eq([ev.slots[0].name, ev.slots[2].name, ev.slots[2].studentId], ['Blake Rivers', 'Casey Lin', null], 'a student with no id is booked by name');
eq(C.assign(ev, 3, { id: null, name: 'casey lin' }), null, 'a student with no id is the same student by name');
const withBreak = { ...ev0, slots: C.makeSlots({ ...EVE, breakEvery: 2, breakMinutes: 10 }) };
eq(C.assign(withBreak, 2, AV), null, 'a break takes no student');
eq(C.counts(ev), { open: 9, booked: 3, blocked: 0, done: 0 }, 'counts');

// swap
const sw = C.swap(ev, 0, 1);
eq([sw.slots[0].name, sw.slots[1].name, sw.slots[0].time, sw.slots[1].time], ['Avery Stone', 'Blake Rivers', '16:00', '16:15'], 'swap trades two bookings and keeps the times');
eq([sw.slots[0].guardian, sw.slots[1].guardian, sw.slots[0].studentId], ['Pat Stone', '', 'r1'], 'the guardian and the id go with the student');
const mv = C.swap(ev, 1, 5);
eq([mv.slots[1].status, mv.slots[1].name, mv.slots[5].status, mv.slots[5].name, mv.slots[5].guardian], ['open', '', 'booked', 'Avery Stone', 'Pat Stone'], 'swap into an open slot moves the booking and leaves its own place open');
eq([C.swap(ev, 3, 4), C.swap(ev, 1, 1), C.swap(ev, 1, 99)], [null, null, null], 'two open slots, the same slot or a missing one: refused');
eq(C.swap(withBreak, 0, 2), null, 'a break does not swap');
const blockedEv = C.setBlocked(ev, 3, true);
eq([blockedEv.slots[3].status, C.assign(blockedEv, 3, { id: 'q', name: 'Dana Fox' }), C.swap(blockedEv, 3, 1)], ['blocked', null, null], 'a blocked slot takes no student and does not swap');
eq(C.setBlocked(blockedEv, 3, false).slots[3].status, 'open', 'a blocked slot opens again');
eq([C.setBlocked(ev, 1, true), C.setBlocked(ev, 4, false)], [null, null], 'a booked slot cannot be blocked, an open one cannot be unblocked');

// clear, done, update
const cl = C.clear(ev, 1);
eq([cl.slots[1].status, cl.slots[1].name, cl.slots[1].guardian, cl.slots[1].studentId, cl.slots[1].note], ['open', '', '', null, ''], 'clear opens the slot and empties it');
eq(C.clear(withBreak, 2), null, 'a break is not cleared');
let night = C.setDone(ev, 0);
eq([night.slots[0].status, C.setDone(night, 0).slots[0].status, C.setDone(night, 0, true).slots[0].status, C.setDone(ev, 5)], ['done', 'booked', 'done', null], 'done toggles; an open slot cannot be ticked');
night = C.update(night, 0, { note: 'Asked about the science fair', guardian: ' Sam   Rivers ', lang: 'es' });
eq([night.slots[0].note, night.slots[0].guardian, night.slots[0].lang, night.slots[0].status], ['Asked about the science fair', 'Sam Rivers', 'es', 'done'], 'update: note, guardian, language; the status stays');
eq(C.update(night, 0, { lang: 'fr' }).slots[0].lang, 'es', 'a language that is not en or es is ignored');
eq(C.update(night, 0, { note: 'x'.repeat(5000) }).slots[0].note.length, C.MAX_NOTE, 'a note is cut at 1,000 characters');
eq(C.update(night, 0, { name: '  Blake  Rivers-Hale ' }).slots[0].name, 'Blake Rivers-Hale', 'update: the name as typed, tidied');
eq(C.update(night, 5, { name: 'Nobody' }).slots[5].name, '', 'update does not put a name in an open slot');
eq([C.update(night, 99, { note: 'x' }), C.update(night, 0, null)], [null, null], 'update of a missing slot or a missing patch is refused');

// roster lists
const ROSTER = [{ id: 'r1', name: 'Avery Stone' }, { id: 'r2', name: 'Blake Rivers' }, { id: 'r3', name: 'Casey Lin' }, { id: 'r4', name: 'Dana Fox' }, { id: 'r5', name: 'Eli Park' }];
eq(C.unbooked(ev, ROSTER).map(s => s.name), ['Dana Fox', 'Eli Park'], 'unbooked: the roster students with no slot, in the roster\'s order (Casey is found by name)');
const fill = C.fillInOrder(ev, ROSTER);
eq([fill.placed, fill.left.length, fill.event.slots[3].name, fill.event.slots[4].name, fill.event.slots[5].status], [2, 0, 'Dana Fox', 'Eli Park', 'open'], 'fill in order: the unbooked students go into the earliest open slots');
const small = { ...ev0, slots: ev0.slots.slice(0, 2) };
const fill2 = C.fillInOrder(small, ROSTER);
eq([fill2.placed, fill2.left.map(s => s.name)], [2, ['Casey Lin', 'Dana Fox', 'Eli Park']], 'fill in order: more students than slots leaves the rest');
eq(C.fillInOrder(blockedEv, ROSTER).event.slots[3].status, 'blocked', 'fill in order skips a blocked slot');

// ---- late ----
let nt = C.setDone(C.setDone(ev, 0), 1);
const late = C.shownTimes(nt, 10);
eq(late.slice(0, 4), ['16:00', '16:15', '16:40', '16:55'], 'running 10 late: the slots after the last one done move by 10, the done ones stay');
eq(C.shownTimes(ev, 0), times(ev), 'no lateness shows the stored times');
eq(C.shownTimes(ev, 10)[0], '16:10', 'before anything is done every slot moves');
eq(C.shownTimes(ev, 9999)[0], '18:00', 'lateness is capped at 120 minutes');
eq(C.shownTimes(ev, 'x')[0], '16:00', 'junk lateness is none');
eq(JSON.stringify(nt).includes('16:40'), false, 'and nothing stored moved');

// ---- the slip ----
eq(C.slipLine(ev.slots[1], ev, 'en'), 'Conference for Avery Stone on Tuesday, March 2, 2027, at 4:15 PM, room 12.', 'the slip sentence');
eq(C.slipLine(ev.slots[1], { ...ev, date: '', room: '' }, 'en'), 'Conference for Avery Stone at 4:15 PM.', 'no date and no room: both left out');
eq(C.slipLine(ev.slots[1], ev, 'es'), C.slipLine(ev.slots[1], ev, 'en'), 'a Spanish slot prints the English slip until the Spanish text exists');
eq(Object.keys(C.SLIP), ['en'], 'SLIP has English only');

// ---- the roster match ----
const MR = [{ id: 'r1', name: 'Avery Stone' }, { id: 'r2', name: 'José Álvarez', preferred: 'Joey Alvarez' }, { id: 'r3', name: "Sinead O'Brien" }, { id: 'r4', name: 'Sam Lee' }, { id: 'r5', name: 'Sam  Lee' }, { id: 'r6', name: 'Mia Chen' }];
const m = (n, st = MR) => { const r = C.matchRoster(n, st); return [r.student && r.student.id, r.how]; };
eq(m('Avery Stone'), ['r1', 'name'], 'match: the name as is');
eq(m('  avery   STONE '), ['r1', 'name'], 'match: case and spacing (student-details.js\'s own rule)');
eq(m('avery stone.'), ['r1', 'tolerant'], 'match: a full stop does not make another child');
eq(m('Jose Alvarez'), ['r2', 'tolerant'], 'match: accents do not either');
eq(m('Sinead OBrien'), ['r3', 'tolerant'], 'match: an apostrophe does not either');
eq(m('Stone, Avery'), ['r1', 'flipped'], 'match: Last, First');
eq(m('Joey Alvarez'), ['r2', 'preferred'], 'match: the preferred name');
eq(m('Sam Lee'), [null, ''], 'match: two students it could be is not a match');
eq(C.matchRoster('Sam Lee', MR).ambiguous.map(s => s.id), ['r4', 'r5'], '...and both are offered');
eq(m('Nobody Here'), [null, ''], 'match: a name not on the roster');
eq([m(''), m(null), m('   ')], [[null, ''], [null, ''], [null, '']], 'match: an empty name');
eq(C.matchRoster('Avery', null).student, null, 'match: no roster');
eq(m('Mia Chen', [{ id: null, name: 'Mia Chen' }, null, {}]), [null, 'name'], 'match: a roster student with no id is still found (id null), and junk entries are skipped');

// ---- the sign-up export (the fixture is built by the sign-up's own code) ----
const TEACHERS = [{ name: 'Ms. Almer', subject: 'Science', grade: '6th & 7th' }, { name: 'Mr. Barrett', subject: 'ELA', grade: '8th' }, { name: 'Ms. Cavey', subject: 'Math', grade: '7th' }];
const state = newState(TEACHERS, { open: true, date: 'Tuesday, March 2, 2027' });
const NOW = Date.UTC(2027, 1, 20, 18, 0, 0);
let rngSeed = 7;
const rng = () => ((rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647);
const book = (tid, time, student, parent) => { const r = adminBook(state, NOW, { tid, time, student, parent }, rng); if (!r.body.ok) throw new Error('fixture: ' + JSON.stringify(r.body)); return r.body.code; };
const codes = [
  book('t02', '5:15', 'Avery Stone', 'Pat Stone'), book('t02', '4:00', 'blake rivers', 'Sam Rivers'), book('t02', '6:30', 'Stone, Dana', 'Lee Fox'),
  book('t02', '4:45', 'Zed Unlisted', 'Zoe Unlisted'), book('t02', '5:45', 'Casey Lin', 'Jo Lin'), book('t02', '6:45', 'Eli Park', 'Kim Park'),
  book('t01', '4:30', 'Mia Chen', 'Wei Chen'), book('t03', '4:00', 'Sam Lee', 'Ann Lee'),
];
const sheets = exportSheets(state, NOW, 0);
eq(sheets.map(s => s.name), ['Conference Matrix', 'Meetings'], 'the export has the two sheets the page reads from');
const meetingsRows = sheets.find(s => s.name === 'Meetings').rows;
eq(meetingsRows[0], ['Time (PM)', 'Teacher', 'Subject', 'Grade', 'Student', 'Parent / guardian', 'Confirmation', 'Booked by', 'Booked at'], 'the header the export writes');
const imp = C.importMeetings(meetingsRows);
eq([imp.ok, imp.teachers, imp.teacher, imp.meetings.length], [true, ['Mr. Barrett', 'Ms. Cavey', 'Ms. Almer'], '', 0], 'three teachers in the file (in the order the export meets them) and none chosen: the list comes back with no meetings');
const mine = C.importMeetings(meetingsRows, 'mr barrett');
eq([mine.ok, mine.teacher, mine.skipped], [true, 'Mr. Barrett', 0], 'the teacher is picked the sign-up\'s way (case and full stop do not matter)');
eq(mine.meetings.map(x => x.time + ' ' + x.student + ' / ' + x.guardian), ['16:00 blake rivers / Sam Rivers', '16:45 Zed Unlisted / Zoe Unlisted', '17:15 Avery Stone / Pat Stone', '17:45 Casey Lin / Jo Lin', '18:30 Stone, Dana / Lee Fox', '18:45 Eli Park / Kim Park'], 'Mr. Barrett\'s six meetings, times read as PM, in the file\'s order (by time)');
ok(!JSON.stringify(mine).includes(codes[0]) && codes.every(c => !JSON.stringify(imp).includes(c)), 'no confirmation code is kept');
eq(C.importMeetings(meetingsRows.slice(0, 2)).teachers.length, 1, 'a one-teacher file picks its teacher without being asked');
eq(C.importMeetings(meetingsRows.slice(0, 2)).teacher, 'Mr. Barrett', '...the one that is in it');
eq(C.importMeetings(meetingsRows, 'Ms. Nobody').meetings, [], 'a teacher who is not in the file has no meetings');
eq(C.importMeetings(meetingsRows, 'Ms. Nobody').ok, true, '...and it is not an error');
// the Matrix sheet is not the Meetings sheet
eq([C.importMeetings(sheets[0].rows).ok, C.importMeetings(sheets[0].rows).error], [false, 'no-header'], 'the Matrix sheet is refused: it has no Teacher / Student columns');
// pasted from a spreadsheet: cells as strings, a stray blank row, a title row above the header, reordered columns, extra spaces
const pasted = [['Conference list for Barrett'], [], ['Teacher', 'Student', 'Time', 'Parent'], ['Mr. Barrett', ' Avery   Stone ', '5:15 PM', 'Pat Stone'], ['', '', '', ''], ['Mr. Barrett', 'Blake Rivers', '16:00', ''], ['Mr. Barrett', '', '4:30', 'Nobody'], ['Mr. Barrett', 'Eli Park', 'sometime', 'Kim']];
const pp = C.importMeetings(pasted, 'Mr. Barrett');
eq([pp.ok, pp.meetings.map(x => x.time + ' ' + x.student + ' / ' + x.guardian), pp.skipped], [true, ['17:15 Avery Stone / Pat Stone', '16:00 Blake Rivers / '], 2], 'a pasted table: title row skipped, columns found by name, blank rows ignored, rows with no student or no readable time counted as skipped');
eq([C.importMeetings(null).error, C.importMeetings([]).error, C.importMeetings('abc').error, C.importMeetings([[1, 2], 'x']).error], ['empty', 'empty', 'empty', 'no-header'], 'junk in: a plain error, no throw');
eq(C.importMeetings([['Time', 'Teacher', 'Student'], ['4:00', 'T', 'S'], 7, null]).meetings.length, 1, 'a junk row in the middle does not throw (one teacher, no guardian column)');

// placeMeetings
const evImp = C.defaultEvent({ date: '2027-03-02', room: '12' });
const students = [{ id: 'r1', name: 'Avery Stone' }, { id: 'r2', name: 'Blake Rivers' }, { id: 'r3', name: 'Dana Stone' }, { id: 'r4', name: 'Casey Lin' }, { id: 'r5', name: 'Eli Park' }];
const placed = C.placeMeetings(evImp, mine.meetings, students);
eq(placed.placed, 6, 'six meetings placed');
eq(placed.event.slots.filter(s => s.status === 'booked').map(s => s.time + ' ' + s.name + ' ' + s.studentId + ' ' + s.guardian), [
  '16:00 Blake Rivers r2 Sam Rivers', '16:45 Zed Unlisted null Zoe Unlisted', '17:15 Avery Stone r1 Pat Stone', '17:45 Casey Lin r4 Jo Lin', '18:30 Dana Stone r3 Lee Fox', '18:45 Eli Park r5 Kim Park'], 'each in the slot at its time, under the roster\'s spelling and id, with the guardian');
eq(placed.unmatched, [{ slot: 3, name: 'Zed Unlisted' }], 'the one not on the roster is booked as typed and listed for a pick');
eq([placed.noSlot, placed.taken], [[], []], 'nothing without a slot, nothing taken');
eq(JSON.stringify(evImp).includes('Avery'), false, 'the event it was given is untouched');
// an evening that starts at 4:30 has no 4:00 slot; a second run finds every slot taken
const late430 = C.defaultEvent({ start: '16:30', end: '19:00' });
const p2 = C.placeMeetings(late430, mine.meetings, students);
eq([p2.noSlot.map(x => x.time), p2.placed], [['16:00'], 5], 'a meeting at a time with no slot is listed');
const p3 = C.placeMeetings(placed.event, mine.meetings, students);
eq([p3.placed, p3.taken.length], [0, 6], 'run twice, every slot is taken and nothing changes');
eq(JSON.stringify(p3.event), JSON.stringify(placed.event), '...and the event is as it was');
const twice = C.placeMeetings(evImp, [{ time: '16:00', student: 'Avery Stone', guardian: '' }, { time: '16:15', student: 'avery stone', guardian: '' }], students);
eq([twice.placed, twice.taken.length], [1, 1], 'a student cannot be placed in two slots');

// ---- configure ----
const cfgBase = C.fillInOrder(C.defaultEvent({ date: '2027-03-02', room: '12' }), students).event;
const cfg1 = C.configure(cfgBase, { title: 'Spring conferences', room: '  14  ', date: '2027-03-04', roster: 'Period 3' });
eq([cfg1.event.title, cfg1.event.room, cfg1.event.date, cfg1.event.roster, cfg1.dropped, cfg1.event.slots.length], ['Spring conferences', '14', '2027-03-04', 'Period 3', [], 12], 'a new title, room, date and roster keep every slot');
eq(JSON.stringify(cfg1.event.slots), JSON.stringify(cfgBase.slots), '...exactly');
const cfg2 = C.configure(cfgBase, { start: '16:30' });
eq([cfg2.event.slots.length, cfg2.event.slots[0].time, cfg2.dropped], [10, '16:30', [{ time: '16:00', name: 'Avery Stone' }, { time: '16:15', name: 'Blake Rivers' }]], 'a later start drops the two bookings that had no slot and says so');
eq(cfg2.event.slots[0].name, 'Dana Stone', 'the others keep their time and their booking');
const cfg3 = C.configure(cfgBase, { minutes: 10 });
eq([cfg3.event.slots.length, cfg3.dropped.map(d => d.time)], [18, ['16:15', '16:45']], 'ten-minute slots: the bookings at times that still start a slot stay (4:00, 4:30, 5:00), the others are dropped');
eq(cfg3.event.slots.filter(s => s.status === 'booked').map(s => s.time + s.name), ['16:00Avery Stone', '16:30Dana Stone', '17:00Eli Park'], '...by name and time');
eq(JSON.stringify(cfgBase).includes('Spring'), false, 'configure does not change what it was handed');
eq(C.configure(cfgBase, { minutes: 'x', start: 'nope', title: '' }).event.title, 'Parent-teacher conferences', 'junk settings fall back to the defaults');

// the room is the number only: a typed "Room 12" or "Rm. 4." does not double up on the slip
eq([C.configure(cfgBase, { room: 'Room 12' }).event.room, C.configure(cfgBase, { room: 'rm. 4.' }).event.room, C.configure(cfgBase, { room: 'B-14' }).event.room], ['12', '4', 'B-14'], 'configure: a leading "Room" or "Rm." and a trailing full stop are dropped from the room');
// a slot the teacher blocked is dropped silently with the times, and only a named booking is reported
const blk = C.setBlocked(cfgBase, 11, true);
eq(C.configure(blk, { end: '18:30' }).dropped, [{ time: '18:45', name: 'Eli Park' }].filter(() => false), 'configure: a blocked slot that goes is not reported as a booking');

// ---- normalize ----
const fresh = C.emptyDoc();
eq(fresh, { v: 1, current: '', events: {} }, 'the empty document');
for (const junk of [null, undefined, 42, 'text', [], [1, 2], true, {}, { events: [] }, { events: 'x' }, { v: 1, events: null }]) eq(C.normalize(junk), fresh, `junk ${JSON.stringify(junk)} reads as the empty document`);
const dirty = C.normalize({ v: 99, current: 'nope', events: {
  a: { title: 'x'.repeat(500), date: 'tomorrow', start: '25:00', end: 7, minutes: 'abc', room: 12, slots: [
    { time: '16:15', name: 'Casey', status: 'booked', note: 'n'.repeat(5000), lang: 'fr', studentId: 5 },
    { time: '16:00', name: '', status: 'booked' },
    { time: 'noon', name: 'Bad time' },
    { time: '16:30', name: 'Dana', status: 'sleeping', guardian: 'G' },
    { time: '16:45', name: '', status: 'done' },
    { time: '17:00', name: 'Ghost', status: 'open', guardian: 'kept?' },
    null, 5, 'x', [], { time: '17:15', status: 'blocked', name: 'Not a student' },
    { time: '17:30', status: 'open', brk: true, mins: 10 },
  ] },
  b: 'not an event', c: null, d: { slots: 'nope' },
} });
eq(Object.keys(dirty.events), ['a', 'd'], 'events that are not objects are dropped');
eq(dirty.current, 'a', 'a current that is not an event becomes the first');
const da = dirty.events.a;
eq([da.title.length, da.date, da.start, da.end, da.minutes, da.room, da.roster], [C.MAX_TITLE, '', '16:00', '19:00', 15, '12', ''], 'settings: title cut, bad date and times back to defaults, minutes back to 15, a number room as text');
eq(da.slots.map(s => s.time), ['16:00', '16:15', '16:30', '16:45', '17:00', '17:15', '17:30'], 'slots: the unreadable ones are dropped and the rest are in time order');
eq(da.slots.map(s => s.status), ['open', 'booked', 'booked', 'open', 'booked', 'blocked', 'blocked'], 'status: a booked slot with no name is open; an unknown status with a name is booked; an open slot with a name is booked');
eq([da.slots[1].note.length, da.slots[1].lang, da.slots[1].studentId], [C.MAX_NOTE, 'en', '5'], 'a note is cut, a language that does not exist is English, an id is text');
eq([da.slots[5].name, da.slots[6].brk, da.slots[6].mins], ['Not a student', true, 10], 'a blocked slot keeps what it was given; a break stays a break');
eq(dirty.events.d.slots.length, 12, 'an event with no slots list gets its evening made');
// a good document is unchanged by normalize, and normalize is idempotent
const good = (() => { let d = C.emptyDoc(); const r = C.addEvent(d, { title: 'Fall', date: '2026-10-13', room: '9', start: '15:30', end: '18:00', minutes: 20, breakEvery: 3, breakMinutes: 10 }); d = r.doc; let e = d.events[r.id]; e = C.fillInOrder(e, students).event; e = C.update(e, 0, { note: 'Likes the garden', guardian: 'G', lang: 'es' }); e = C.setDone(e, 0); e = C.setBlocked(e, 6, true); d.events[r.id] = e; return d; })();
eq(C.normalize(JSON.parse(JSON.stringify(good))), good, 'a good document comes back the same');
eq(C.normalize(C.normalize(dirty)), C.normalize(dirty), 'normalize is idempotent');
eq(Object.keys(good.events), ['e1'], 'addEvent: the first id');
const two = C.addEvent(good, { title: 'Spring' });
eq([Object.keys(two.doc.events), two.doc.current, good.current], [['e1', 'e2'], 'e2', 'e1'], 'addEvent: a second event, made current, without changing the first document');
const gone = C.removeEvent(two.doc, 'e2');
eq([Object.keys(gone.events), gone.current, C.removeEvent(gone, 'zzz')], [['e1'], 'e1', null], 'removeEvent');
let full = C.emptyDoc();
for (let i = 0; i < C.MAX_EVENTS; i++) full = C.addEvent(full, {}).doc;
eq([Object.keys(full.events).length, C.addEvent(full, {})], [C.MAX_EVENTS, null], 'a document holds 30 evenings and refuses the 31st');
// 5,000 slots of junk do not hang or grow
const huge = C.normalize({ events: { a: { slots: Array.from({ length: 5000 }, (_, i) => ({ time: '16:00', name: 'n' + i })) } } });
eq(huge.events.a.slots.length, C.MAX_SLOTS, 'normalize holds the slot cap');

// ---- the page-facing text rules (no markup is ever made here) ----
ok(!/innerHTML|document\.|fetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\.|WebSocket|conf-|CONF_API/.test(fs.readFileSync(new URL('../csch-core.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'the core touches no DOM, storage, network or conference-signup key (outside its comments)');

// ---- whoIs: which student of Class Roster Hub is in a slot (AI-511) ----
{
  const pu = (id, name, roster, preferred = '') => ({ id, name, roster, preferred });
  const P = [pu('a', 'Tom Ek', 'P1'), pu('b', 'Bea Lund', 'P1', 'Bibi Lund'), pu('c', 'Tom Ek', 'P2'), pu('d', 'Ana Marsh', 'P2'), pu('d', 'Ana Marsh', 'P1'), pu(null, 'Kit Oduya', 'P3')];
  const at = (id, name, roster = 'P1', pupils = P, away = [], sure = true) => { const w = C.whoIs({ studentId: id, name, ...(sure ? { sure } : {}) }, roster, pupils, away); return [w.who ? w.who.id + ' ' + w.who.roster : null, w.why, w.maybe.map(m => m.id).join(), w.twin]; };
  eq(at('a', 'Tom Ek'), ['a P1', '', '', 'P2'], 'an id under its name is that student; the namesake is named');
  eq(at('b', ' bea  LUND'), ['b P1', '', '', ''], 'case and spaces make no other name');
  eq(at('b', 'Bibi Lund'), ['b P1', '', '', ''], 'the preferred name is the student\'s too');
  eq([at('d', 'Ana Marsh', 'P1')[0], at('d', 'Ana Marsh', 'P2')[0], at('d', 'Ana Marsh', '')[0]], ['d P1', 'd P2', 'd P2'], 'on two rosters: the evening\'s own');
  eq(at('b', 'Tom Ek'), [null, 'renamed', 'b,a,c', ''], 'the id has another name: nobody, and the student of now is offered first');
  eq(at('b', 'B\u00e9a Lund'), [null, 'renamed', 'b', ''], 'another spelling is another name until the teacher says so');
  eq(at('zz', 'Tom Ek'), [null, 'gone', 'a,c', ''], 'an id on no roster: a namesake is offered, not taken');
  eq(at('zz', 'Una Ek', 'P1', P, [pu('zz', 'Una Ek', 'P1')]), [null, 'archived', '', ''], 'an archived student');
  eq(at(null, 'bea lund'), [null, 'one', 'b', ''], 'a name only, and one student has it: offered, not taken');
  eq(at(null, 'Ana Marsh'), [null, 'one', 'd', ''], 'one student on two rosters is one');
  eq(at(null, 'Tom Ek'), [null, 'several', 'a,c', ''], 'a name only that two have');
  eq([at(null, 'Bea Lund', 'P1', P, [pu('old', 'Bea Lund', 'P7')]), C.whoIs({ studentId: null, name: 'Bea Lund' }, 'P1', P, [pu('old', 'Bea Lund', 'P7')]).had], [[null, 'one', 'b', 'P7'], true], 'a name only that one has now and an archived student had: that one, still offered and not taken, and the other is named');
  eq(at(null, 'Tom Ek', 'P1', P, [pu('old', 'Tom Ek', 'P7')]), [null, 'several', 'a,c', ''], '... two have it now: several, archive or not');
  eq(at(null, 'Bea Lund', 'P1', P.concat(pu(null, 'Bea Lund', 'P3'))), [null, 'several', 'b', ''], 'a name only that one has and somebody of a class without records');
  eq(at(null, 'Zed Q'), [null, 'none', '', ''], 'a name nobody has');
  eq(at(null, 'Kit Oduya'), [null, 'no-id', '', 'P3'], 'a name on a class that 006 has not opened');
  eq(at('a', 'Tom Ek', 'P1', []), [null, 'gone', '', ''], 'no rosters at all');
  // a slot from before v1119 (no `sure`): asked about when another student has or had the name, anywhere
  const old = (id, name, pupils = P, away = []) => [...at(id, name, 'P1', pupils, away, false), C.whoIs({ studentId: id, name }, 'P1', pupils, away).had], one = [pu('a', 'Tom Ek', 'P1', 'Tommy Ek'), pu('b', 'Bea Lund', 'P1')];
  eq(old('a', 'Tom Ek'), [null, 'old', 'a,c', 'P2', false], 'old, and a namesake on a roster: asked, this one first');
  eq(old('b', 'Bea Lund'), ['b P1', '', '', '', false], 'old, and nobody else has the name: that student');
  eq(old('d', 'Ana Marsh'), ['d P1', '', '', '', false], 'old, the same id on two rosters: one student, nothing to ask');
  eq(old('a', 'Tom Ek', one, [pu('z', 'tom  ek', 'P9')]), [null, 'old', 'a', 'P9', true], 'old, and an archived namesake');
  eq(old('a', 'Tom Ek', one, [pu(null, 'Tom Ek', '')]), [null, 'old', 'a', 'An archived class', true], '... or only a name without a record');
  eq(old('a', 'Tom Ek', one, [pu('z', 'Tommy Ek', 'P9')])[1], 'old', '... or somebody with the name this one goes by');
  eq(old('a', 'Tom Ek', one, [pu('a', 'Tom Ek', 'P9')]), ['a P1', '', '', '', false], 'his own archived record is no namesake');
  eq([at('a', 'Tom Ek', 'P1', one, [pu('z', 'Tom Ek', 'P9')]), C.whoIs({ studentId: 'a', name: 'Tom Ek', sure: true }, 'P1', one, [pu('z', 'Tom Ek', 'P9')]).had], [['a P1', '', '', 'P9'], true], 'sure: not asked, the archived namesake is named');
  eq(at(null, 'Ana Marsh', 'P1', P, [pu('d', 'Ana Marsh', 'P7')]), [null, 'one', 'd', ''], 'a name only, one student on two rosters and archived in a third class: one');
  eq(at('zz', 'Una Ek', 'P1', P, [{ ...pu('zz', 'Una Ek', 'P1'), left: true }])[1], 'gone', 'a record that is only left behind is not called archived');
}
// ---- seat and settle: whose guardian is it, and the mark (AI-511) ----
{
  const g = { guardian: 'Mr. Li', lang: 'es', note: 'about the trip' }, was = { name: 'Kai Li', ...g }, kai = { id: 'k1', name: 'Kai Li' };
  let e = C.assign(evImp, 0, { ...kai, ...g }); e = C.update(e, 0, { note: g.note });
  const f = x => { const s = x.slots[0]; return [s.studentId, s.name, s.guardian, s.lang, s.note, !!s.sure, s.was || null]; };
  eq(f(e), ['k1', 'Kai Li', 'Mr. Li', 'es', 'about the trip', true, null], 'a press on the student: sure');
  eq(f(C.seat(e, 0, { id: 'k1', name: 'Kai Lin' })), ['k1', 'Kai Lin', 'Mr. Li', 'es', 'about the trip', true, null], 'the same id: a rename keeps everything');
  const n = C.seat(e, 0, { id: 'k2', name: 'Kai Li' });
  eq(f(n), ['k2', 'Kai Li', '', 'en', '', true, was], 'another id: what was entered for the one before is set aside, under his name');
  eq([f(C.settle(n, 0, true)), f(C.settle(n, 0, false))], [['k2', 'Kai Li', 'Mr. Li', 'es', 'about the trip', true, null], ['k2', 'Kai Li', '', 'en', '', true, null]], 'Keep and Clear');
  eq(f(C.settle(C.update(n, 0, { guardian: 'Ms. Q', note: 'new' }), 0, true)).slice(2, 5), ['Ms. Q', 'es', 'about the trip\nnew'], 'Keep does not write over what was typed since');
  const bea = { id: 'b', name: 'Bea Lund' }, di = { id: 'd', name: 'Di Voss' }, viaBea = p => C.seat(p ? C.update(C.seat(e, 0, bea), 0, p) : C.seat(e, 0, bea), 0, di);
  eq(['guardian', 'lang', 'note'].map(k => f(viaBea({ [k]: { guardian: 'Mr. Moe', lang: 'es', note: 'hers' }[k] }))[6]), [{ name: 'Bea Lund', guardian: 'Mr. Moe', lang: 'en', note: '' }, { name: 'Bea Lund', guardian: '', lang: 'es', note: '' }, { name: 'Bea Lund', guardian: '', lang: 'en', note: 'hers' }], 'a third student: what was entered for the second waits, and nothing of the first is mixed into it');
  eq(f(C.settle(viaBea({ guardian: 'Mr. Moe' }), 0, true)).slice(1, 5), ['Di Voss', 'Mr. Moe', 'en', ''], '... Keep gives that alone');
  eq(f(viaBea())[6], was, '... nothing was entered for the second: the first one\'s waits on, whole and under his name');
  eq(f(C.seat(C.assign(evImp, 0, kai), 0, { id: 'k2', name: 'Kai Li' }))[6], null, 'nothing was entered: nothing to ask');
  const typed = C.update(C.assign(evImp, 0, { id: null, name: 'kai li' }), 0, { guardian: 'Mr. Li' });
  eq([f(typed)[5], f(C.seat(typed, 0, { id: 'k1', name: 'Kai Li' })).slice(2), f(C.seat(typed, 0, { id: 'k9', name: 'Kai Lindt', preferred: 'Kai Li' }))[2]], [false, ['Mr. Li', 'en', '', true, null], 'Mr. Li'], 'a slot with a name gets the student of that name: the guardian came with it');
  eq([f(C.seat(typed, 0, { id: 'k9', name: 'Zoe Voss' }))[6].guardian, f(C.seat(typed, 0, { id: 'k9', name: 'Zoe Voss' }, true))[2]], ['Mr. Li', 'Mr. Li'], 'a student of another name: asked; an import\'s own line: kept');
  eq([C.seat(e, 1, kai), C.seat(e, 0, { id: 'k2', name: ' ' }), C.settle(e, 0, true)], [null, null, null], 'an open slot, no name, nothing set aside');
  const sw = C.swap(n, 0, 2);
  eq([sw.slots[2].was, sw.slots[2].sure, 'was' in sw.slots[0], 'sure' in sw.slots[0]], [was, true, false, false], 'a move takes both along');
  eq(['was' in C.clear(n, 0).slots[0], 'sure' in C.clear(n, 0).slots[0], C.configure(n, { end: '18:00' }).event.slots[0].was], [false, false, was], 'Clear takes them away, new times keep them');
  const nd = C.normalize({ current: 'a', events: { a: { slots: [n.slots[0], { time: '17:00', name: 'X Y', sure: 'yes', was: { lang: 'fr' } }, { time: '17:15', sure: true, was: g, studentId: 'q' }] } } }).events.a.slots;
  eq([JSON.stringify(nd[0]) === JSON.stringify(n.slots[0]), Object.keys(nd[1]).length, Object.keys(nd[2]).length], [true, 8, 8], 'normalize keeps them, and no junk');
  eq(C.fillInOrder(evImp, [kai, { id: null, name: 'Zed Q' }]).event.slots.slice(0, 2).map(x => !!x.sure), [true, false], 'Fill in order: sure, a typed name not');
}
// ---- placeMeetings: a name that another roster has too is nobody's (AI-511) ----
{
  const two = C.placeMeetings(evImp, [{ time: '16:00', student: 'Avery Stone', guardian: '' }, { time: '16:15', student: 'Casey Lin', guardian: '' }], students, [{ id: 'x', name: 'avery stone', roster: 'P5' }, { id: 'r4', name: 'Casey Lin', roster: 'P5' }]);
  eq([two.event.slots.slice(0, 2).map(x => x.studentId), two.unmatched], [[null, 'r4'], [{ slot: 0, name: 'Avery Stone', twin: 'P5' }]], 'booked as typed and asked; the same student on a second roster is no other child');
  eq([two.event.slots[1].sure, two.event.slots[0].sure], [true, undefined], 'an import that has looked at every roster is sure');
}
// ---- the Spanish slip: 085's own words, nothing written here (AI-511) ----
{
  await import('../../parent-communication-templates/pct-es.js');
  const T = globalThis.PctTranslations.es.templates.meet_confirm, sl = { name: 'Avery Stone', guardian: 'Pat Stone', time: '16:15' }, e = { date: '2027-03-02', room: '12' }, nb = x => x && { ...x, line: x.line.replace(/\u00a0/g, ' ') };
  eq(nb(C.slipEs(sl, e, T)), { title: 'Confirmaci\u00f3n de nuestra reuni\u00f3n sobre Avery Stone', hello: 'Estimado/a Pat Stone:', line: 'Le confirmo nuestra reuni\u00f3n sobre Avery Stone el martes 2 de marzo de 2027, a la hora acordada (4:15 p. m.). Av\u00edseme si algo cambia de su parte.', room: 'Room 12' }, 'the whole slip');
  eq(nb(C.slipEs({ ...sl, guardian: '' }, { date: '', room: '' }, T)), { title: 'Confirmaci\u00f3n de nuestra reuni\u00f3n sobre Avery Stone', hello: '', line: 'Le confirmo nuestra reuni\u00f3n sobre Avery Stone, a la hora acordada (4:15 p. m.). Av\u00edseme si algo cambia de su parte.', room: '' }, 'without a guardian, a date and a room');
  eq(C.slipEs({ ...sl, name: '$& [Time]' }, e, T).title, 'Confirmaci\u00f3n de nuestra reuni\u00f3n sobre $& [Time]', 'a name is text, whatever it is made of');
  for (const bad of [null, {}, { subject: T.subject, body: '' }, { ...T, subject: 'x' }, { ...T, body: T.body.replace('[Time]', '') }, { ...T, body: T.body.replace(', [lugar, tel\u00e9fono o enlace de video]', ' en [lugar]') }, { ...T, body: T.body.replace('algo cambia', '[algo]') }]) eq(C.slipEs(sl, e, bad), null, 'another template: no Spanish slip, never half a sentence');
  const days = ['domingo', 'lunes', 'martes', 'mi\u00e9rcoles', 'jueves', 'viernes', 's\u00e1bado'], months = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
  for (let i = 0; i < 400; i++) { const d = new Date(Date.UTC(2026, 11, 31 + i)); const iso = d.toISOString().slice(0, 10); if (C.dateTextEs(iso) !== `${days[d.getUTCDay()]} ${d.getUTCDate()} de ${months[d.getUTCMonth()]} de ${d.getUTCFullYear()}`) { ok(false, 'the date ' + iso); break; } else if (i === 399) ok(true); }
  eq([C.timeTextEs('09:05'), C.timeTextEs('12:00'), C.timeTextEs('x'), C.dateTextEs('2027-02-30')], ['9:05\u00a0a.\u00a0m.', '12:00\u00a0p.\u00a0m.', '', ''], 'times, and junk');
  // the places on the page: a pair always starts on the left, every slot is there, the last place is never an empty one
  const lay = t => C.slipPlaces([...t].map((k, i) => ({ k, i })), x => x.k === 's').map(x => (x ? x.slot.i + x.lang[0] : '-')).join(' ');
  eq([lay(''), lay('e'), lay('eee'), lay('s'), lay('es'), lay('ese'), lay('eses'), lay('sees')], ['', '0e', '0e 1e 2e', '0e 0e', '0e - 1e 1e', '0e 2e 1e 1e', '0e 2e 1e 1e 3e 3e', '0e 0e 1e 2e 3e 3e'].map(x => x), 'the places (both languages start with e)');
  for (let n = 0; n < 512; n++) {
    const t = n.toString(2).replace(/0/g, 'e').replace(/1/g, 's'), pl = C.slipPlaces([...t].map((k, i) => ({ k, i })), x => x.k === 's');
    const es = pl.map((x, i) => [x, i]).filter(([x]) => x && x.lang === 'es');
    if (es.some(([x, i]) => i % 2 !== 1 || pl[i - 1].slot !== x.slot || pl[i - 1].lang !== 'en') || pl.filter(x => x && x.lang === 'en').length !== t.length || es.length !== t.replace(/e/g, '').length || pl[pl.length - 1] === null || pl.filter(x => !x).length > 1) { ok(false, 'the places of ' + t); break; }
    if (n === 511) ok(true);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
