// read.test.mjs — ClRead (Tools/classroom-library/cl-read.js), 033's read-only look at 154 Classroom Library & Checkout (wishlist WG27, AI-453).
//
//   node Tools/classroom-library/test/read.test.mjs   (npm run test:cl-read)
//
// Pins: the open book loan's title is found by the roster id first (so a student renamed in the roster hub is still found) and by the exact name,
// ignoring case and extra spaces, when either side has no id; two different ids never match on a name; a returned loan, an equipment loan and
// another student's loan are not found; a student with two books out gets the one checked out most recently; junk in every shape, a missing
// key, a key that is not an envelope and storage that throws all answer '' and never throw; and nothing is ever written, removed or migrated
// (the storage stub throws on setItem, removeItem and clear). Also that the document cl-core.js writes is the one this reads.
import '../cl-read.js';
import '../cl-core.js';

const R = globalThis.ClRead, C = globalThis.ClCore;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const item = (id, kind, title) => ({ id, kind, title, author: '', genre: '', copies: [{ n: 1, code: 'CL-' + id + '-1', status: 'out', note: '' }] });
const loan = (id, itemId, who, out, back = '') => ({ id, itemId, copy: 1, borrower: who, out, due: '2027-03-01', back });
const AVERY = { rid: 'a1', name: 'Avery Stone', roster: 'Period 3' };
const data = { v: 1, seq: 9, items: [item('i1', 'book', 'Hatchet'), item('i2', 'book', 'Holes'), item('i3', 'equipment', 'Hatchet kit'), item('i4', 'book', 'Wonder')], loans: [
  loan('l1', 'i1', AVERY, '2027-02-01'),
  loan('l2', 'i2', { rid: 'a2', name: 'Blake Rivers', roster: 'Period 3' }, '2027-02-02'),
  loan('l3', 'i3', { rid: 'a3', name: 'Casey Lin', roster: 'Period 3' }, '2027-02-02'),
  loan('l4', 'i4', { rid: 'a4', name: 'Dana Moved', roster: 'Period 3' }, '2027-01-02', '2027-01-20'),
  loan('l5', 'i4', { rid: '', name: 'Pat Visitor', roster: '' }, '2027-02-05')] };

eq(R.titleFrom(data, 'Avery Stone', 'a1'), 'Hatchet', 'found by the roster id');
eq(R.titleFrom(data, 'Avery Stone-Lee', 'a1'), 'Hatchet', 'a student renamed in the roster hub is still found by the id');
eq(R.titleFrom(data, '  avery   STONE ', ''), 'Hatchet', 'found by the name with no id, ignoring case and spaces');
eq(R.titleFrom(data, 'Avery Stone', 'zz9'), '', 'the loan has an id and 033 has a different one, so it is not Avery');
eq(R.titleFrom(data, 'Blake Rivers', ''), 'Holes', 'a name matches a loan that has an id when 033 has none');
eq(R.titleFrom(data, 'Pat Visitor', 'p1'), 'Wonder', 'a loan with no id is found by name even when 033 has an id');
eq(R.titleFrom(data, 'Casey Lin', 'a3'), '', 'an equipment loan is not a book');
eq(R.titleFrom(data, 'Dana Moved', 'a4'), '', 'a returned loan is not found');
eq(R.titleFrom(data, 'Nobody Here', 'x1'), '', 'a student with no loan');
eq(R.titleFrom(data, '', ''), '', 'no name, no id');
eq(R.titleFrom(data, 'Pat', ''), '', 'part of a name is not a name');
// two ids never match on the name
eq(R.titleFrom({ items: data.items, loans: [loan('l9', 'i1', { rid: 'a1', name: 'Sam Same', roster: 'P3' }, '2027-02-01')] }, 'Sam Same', 'b7'), '', 'a different id is a different student even with the same name');
// two books out: the latest
const two = { items: data.items, loans: [loan('l1', 'i1', AVERY, '2027-02-01'), loan('l2', 'i2', AVERY, '2027-02-09'), loan('l3', 'i4', AVERY, '2027-02-03')] };
eq(R.titleFrom(two, 'Avery Stone', 'a1'), 'Holes', 'two books out: the one checked out most recently');
eq(R.titleFrom({ items: data.items, loans: [loan('l1', 'i1', AVERY, '2027-02-01'), loan('l2', 'i2', AVERY, '2027-02-01')] }, 'Avery Stone', 'a1'), 'Holes', 'the same day: the later loan in the list');
// junk
for (const junk of [null, undefined, 'x', 5, [], {}, { items: 1, loans: 2 }, { items: [null, 3], loans: [null, 4, { itemId: 'i1' }, { itemId: 'i1', borrower: 'x' }] }, { items: [{ id: 'i1', kind: 'book', title: '   ' }], loans: [loan('l1', 'i1', AVERY, '2027-02-01')] }]) {
  eq(R.titleFrom(junk, 'Avery Stone', 'a1'), '', `junk ${JSON.stringify(junk)} answers nothing`);
}

// storage: the key is read, never written
const store = (value, extra = {}) => ({ getItem: k => (k === 'classroom-library' ? value : null), setItem() { throw new Error('write'); }, removeItem() { throw new Error('remove'); }, clear() { throw new Error('clear'); }, ...extra });
globalThis.localStorage = store(JSON.stringify({ v: 1, data }));
eq(R.openBookFor('Avery Stone', 'a1'), 'Hatchet', 'openBookFor reads the stored envelope');
globalThis.localStorage = store(null);
eq(R.openBookFor('Avery Stone', 'a1'), '', 'no key: nothing');
globalThis.localStorage = store('not json');
eq(R.openBookFor('Avery Stone', 'a1'), '', 'a key that is not JSON: nothing, no throw');
globalThis.localStorage = store(JSON.stringify(data));
eq(R.openBookFor('Avery Stone', 'a1'), '', 'a key that is not a Store envelope: nothing');
globalThis.localStorage = store(JSON.stringify({ v: 1, data: 'x' }));
eq(R.openBookFor('Avery Stone', 'a1'), '', 'an envelope with no document: nothing');
globalThis.localStorage = store('', { getItem() { throw new Error('storage closed'); } });
eq(R.openBookFor('Avery Stone', 'a1'), '', 'storage that throws: nothing, no throw');
eq(R.KEY, 'classroom-library', 'the key it reads');

// the document cl-core.js writes is the one this reads
{
  let d = C.emptyDoc();
  const a = C.addItem(d, { kind: 'book', title: 'Hatchet', copies: 2 }); d = a.doc;
  const e = C.addItem(d, { kind: 'equipment', title: 'Camera', copies: 1 }); d = e.doc;
  d = C.checkOut(d, { itemId: a.id, borrower: { rid: 'a1', name: 'Avery Stone', roster: 'Period 3' }, today: '2027-02-01' }).doc;
  d = C.checkOut(d, { itemId: e.id, borrower: { rid: 'a2', name: 'Blake Rivers', roster: 'Period 3' }, today: '2027-02-01' }).doc;
  globalThis.localStorage = store(JSON.stringify({ v: 1, data: d }));
  eq([R.openBookFor('Avery Stone', 'a1'), R.openBookFor('Blake Rivers', 'a2')], ['Hatchet', ''], 'a book out in cl-core\'s own document is found; the camera is not a book');
  d = C.checkIn(d, { itemId: a.id, copy: 1, today: '2027-02-05' }).doc;
  globalThis.localStorage = store(JSON.stringify({ v: 1, data: d }));
  eq(R.openBookFor('Avery Stone', 'a1'), '', 'after the check in it is not found');
}

console.log(`ClRead: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
