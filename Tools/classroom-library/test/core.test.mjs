// core.test.mjs — ClCore (Tools/classroom-library/cl-core.js), the rules of 154 Classroom Library & Checkout (wishlist WG27, AI-453).
//
//   node Tools/classroom-library/test/core.test.mjs   (npm run test:cl-core)
//
// Pins (every expectation is worked out here, not read back from the model):
//  - addItem / addCopies: a book with 3 copies is copies 1, 2, 3 with their own codes; adding two more continues at 4 and 5; the same
//    title again (any case, spacing or punctuation) is the same book and gains copies instead of a second entry; equipment is its own
//    kind (the same words as a book are a different item); no title is refused; the cap of 60 copies holds; an author or genre the
//    first entry lacked is filled in and never overwritten;
//  - checkOut / checkIn: a copy goes out to a borrower with the due date = today + the kind's days (14 for a book, 1 for equipment),
//    or an explicit date; a copy that is out cannot go out again; a copy marked lost or retired cannot; a due date before today, a
//    junk date and a missing borrower are refused; check in puts it back and says how late; two copies of one title go to two students
//    and the third request finds none; the first copy on the shelf is taken when none is named;
//  - overdue: due today is not late; across a month end (due Jan 30, today Feb 3 = 4 days late) and a leap day (due Feb 27 2028, today
//    Mar 1 = 3 days late, 2028 being a leap year) the days are counted on the calendar; the list is longest overdue first, then by name;
//  - outNow, byBorrower, yearEnd: grouping by student (the roster id when there is one, else the name), by class, classes by name with
//    "no class" last, one class on request;
//  - returned loans older than 365 days are dropped and an open loan is never dropped;
//  - followNames: a renamed student (the roster id is the same) is followed on every loan; a name the roster does not know is kept;
//  - markLost closes the loan and marks the copy lost; setCopyStatus refuses while a copy is out; removeItem refuses while one is out;
//  - codeFor / parseCode / findCopy: codes are unique across items and copies, an item id is never reused after a delete, a stored
//    (imported) code is found before a CL- code is read, junk finds nothing; labels() leaves lost and retired copies out and 31
//    copies are 2 label pages;
//  - importInventory: 016's codes become equipment copies that keep their own codes, same-label codes become copies of one item, a
//    code already in the library is skipped, and the free-text holder is not imported;
//  - normalize: junk of every kind reads as a document the page can use; a copy marked out with no open loan is back in; a copy with an
//    open loan is out; two open loans on one copy keep the first; a good document comes back unchanged.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../cl-core.js';

const C = globalThis.ClCore;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const must = (r, m) => { ok(r && r.ok === true, m + ' (ok)'); return r.doc; };
const refused = (r, code, m) => ok(r && r.ok === false && r.error === code, `${m} (got ${JSON.stringify(r && r.error)}, want ${code})`);

const AVERY = { rid: 'r1', name: 'Avery Stone', roster: 'Period 3' };
const BLAKE = { rid: 'r2', name: 'Blake Rivers', roster: 'Period 3' };
const CASEY = { rid: 'r3', name: 'Casey Lin', roster: 'Period 5' };

// ---- addItem / addCopies ----
let doc = C.emptyDoc();
eq(doc.settings, { bookDays: 14, equipmentDays: 1 }, 'default loan lengths are 14 days for a book and 1 for equipment');
let r = C.addItem(doc, { kind: 'book', title: 'Hatchet', author: 'Gary Paulsen', genre: 'Adventure', copies: 3 });
doc = must(r, 'add a book with three copies');
const hatchet = r.id;
eq(doc.items[0].copies.map(c => c.n), [1, 2, 3], 'three copies, numbered 1 to 3');
eq(doc.items[0].copies.map(c => c.code), [`CL-${hatchet}-1`, `CL-${hatchet}-2`, `CL-${hatchet}-3`], 'each copy has its own code');
ok(doc.items[0].copies.every(c => c.status === 'in' && c.note === ''), 'a new copy is in');
r = C.addCopies(doc, hatchet, 2);
doc = must(r, 'add two more copies');
eq(doc.items[0].copies.map(c => c.n), [1, 2, 3, 4, 5], 'the new copies continue at 4 and 5');
eq(r.copies, [4, 5], 'the new copy numbers are reported');
r = C.addItem(doc, { kind: 'book', title: '  hatchet. ', author: 'Someone Else', genre: 'Other', copies: 1 });
doc = must(r, 'the same title again');
ok(r.merged === true && r.id === hatchet && doc.items.length === 1, 'it is the same book, not a second entry');
eq(doc.items[0].copies.length, 6, 'it gained a copy');
eq([doc.items[0].author, doc.items[0].genre], ['Gary Paulsen', 'Adventure'], 'an author already there is never overwritten');
r = C.addItem(doc, { kind: 'book', title: 'Holes', copies: 1 });
doc = must(r, 'a book with no author');
const holes = r.id;
r = C.addItem(doc, { kind: 'book', title: 'holes', author: 'Louis Sachar', genre: 'Mystery', copies: 1 });
doc = must(r, 'the same title with an author');
eq([C.itemOf(doc, holes).author, C.itemOf(doc, holes).genre], ['Louis Sachar', 'Mystery'], 'an author the first entry lacked is filled in');
r = C.addItem(doc, { kind: 'equipment', title: 'Hatchet', copies: 1 });
doc = must(r, 'equipment with the words of a book');
ok(r.merged === false && r.id !== hatchet && doc.items.length === 3, 'equipment is its own kind, so it is a new item');
r = C.addItem(doc, { kind: 'equipment', title: 'Chromebook charger', author: 'ignored', genre: 'ignored', copies: 4 });
doc = must(r, 'add equipment');
const charger = r.id;
eq([C.itemOf(doc, charger).author, C.itemOf(doc, charger).genre], ['', ''], 'equipment has no author or genre');
refused(C.addItem(doc, { kind: 'book', title: '   ' }), 'title', 'no title');
refused(C.addCopies(doc, 'i999', 1), 'item', 'copies for an item that is not there');
r = C.addItem(doc, { kind: 'book', title: 'Sixty', copies: 60 });
doc = must(r, 'sixty copies is the most');
refused(C.addCopies(doc, r.id, 1), 'full', 'the sixty-first copy');
doc = must(C.removeItem(doc, r.id), 'remove the item again');
eq(C.addItem(doc, { title: 'X', copies: 999 }).doc.items.filter(i => i.title === 'X')[0].copies.length, 60, 'a count over 60 is held at 60');
eq(C.addItem(doc, { title: 'Y', copies: 'abc' }).doc.items.filter(i => i.title === 'Y')[0].copies.length, 1, 'a count that is not a number is one copy');
eq(C.summary(C.itemOf(doc, hatchet)), { total: 6, 'in': 6, out: 0, lost: 0, retired: 0 }, 'the summary of six copies in');

// ---- codeFor: unique ----
{
  const all = doc.items.flatMap(i => i.copies.map(c => c.code));
  eq(new Set(all.map(s => s.toLowerCase())).size, all.length, 'every code is different across every item and copy');
  ok(C.codeFor('i1', 2) !== C.codeFor('i2', 1) && C.codeFor('i1', 12) !== C.codeFor('i11', 2), 'CL-i1-12 and CL-i11-2 are different codes');
  eq(C.parseCode('CL-i3-2'), { itemId: 'i3', n: 2 }, 'a code reads back as an item and a copy');
  eq(C.parseCode('  cl-I3-2 '), { itemId: 'i3', n: 2 }, 'case and spaces do not matter');
  eq([C.parseCode('hello'), C.parseCode(''), C.parseCode(null), C.parseCode('CL-i3'), C.parseCode('CL--2'), C.parseCode('CL-i3-x')], [null, null, null, null, null, null], 'junk reads as no code');
}

// ---- check out ----
const T = '2027-01-04';
r = C.checkOut(doc, { itemId: hatchet, borrower: AVERY, today: T });
const afterOne = must(r, 'check a book out with no copy named');
eq([r.loan.copy, r.loan.out, r.loan.due, r.loan.back], [1, '2027-01-04', '2027-01-18', ''], 'the first copy goes out, due in 14 days');
eq(C.copyOf(C.itemOf(afterOne, hatchet), 1).status, 'out', 'that copy is out');
ok(C.itemOf(doc, hatchet).copies[0].status === 'in', 'the document that was handed in is not changed');
refused(C.checkOut(afterOne, { itemId: hatchet, copy: 1, borrower: BLAKE, today: T }), 'unavailable', 'a copy that is out cannot go out again');
r = C.checkOut(afterOne, { itemId: hatchet, borrower: BLAKE, today: T });
const afterTwo = must(r, 'the second request takes the next copy');
eq(r.loan.copy, 2, 'two copies of one title go to two students: copy 2');
eq(C.outNow(afterTwo, T).map(e => e.loan.borrower.name + ':' + e.loan.copy), ['Avery Stone:1', 'Blake Rivers:2'], 'both are out, one copy each');
r = C.checkOut(afterTwo, { itemId: hatchet, copy: 4, borrower: CASEY, today: T, days: 7 });
const afterThree = must(r, 'a named copy and a week');
eq([r.loan.copy, r.loan.due], [4, '2027-01-11'], 'copy 4, due in 7 days');
r = C.checkOut(afterThree, { itemId: charger, borrower: AVERY, today: T });
const afterCharger = must(r, 'equipment goes out');
eq(r.loan.due, '2027-01-05', 'equipment is due the next day');
r = C.checkOut(afterCharger, { itemId: charger, copy: 2, borrower: BLAKE, today: T, due: '2027-01-08' });
must(r, 'a chosen due date');
eq(r.loan.due, '2027-01-08', 'the chosen date is used');
refused(C.checkOut(afterCharger, { itemId: charger, copy: 3, borrower: BLAKE, today: T, due: '2027-01-03' }), 'date', 'a due date before today');
refused(C.checkOut(afterCharger, { itemId: charger, copy: 3, borrower: BLAKE, today: T, due: '2027-02-31' }), 'date', 'a due date that is not a date');
refused(C.checkOut(afterCharger, { itemId: charger, copy: 3, borrower: BLAKE, today: 'soon' }), 'date', 'today is not a date');
refused(C.checkOut(afterCharger, { itemId: charger, copy: 3, borrower: { name: '  ' }, today: T }), 'borrower', 'no borrower');
refused(C.checkOut(afterCharger, { itemId: charger, borrower: null, today: T }), 'borrower', 'a null borrower');
refused(C.checkOut(afterCharger, { itemId: 'i404', borrower: BLAKE, today: T }), 'item', 'an item that is not there');
refused(C.checkOut(afterCharger, { itemId: charger, copy: 40, borrower: BLAKE, today: T }), 'copy', 'a copy that is not there');
{
  const one = C.addItem(C.emptyDoc(), { title: 'Single copy', copies: 1 });
  const d = must(C.checkOut(one.doc, { itemId: one.id, borrower: AVERY, today: T }), 'the only copy goes out');
  refused(C.checkOut(d, { itemId: one.id, borrower: CASEY, today: T }), 'unavailable', 'a title with no copy on the shelf (one copy, out)');
}

// ---- check in ----
r = C.checkIn(afterTwo, { loanId: afterTwo.loans[0].id, today: '2027-01-10' });
const back = must(r, 'check in by loan');
eq([r.daysLate, r.loan.back], [0, '2027-01-10'], 'returned early: not late');
eq(C.copyOf(C.itemOf(back, hatchet), 1).status, 'in', 'the copy is in again');
eq(C.outNow(back, '2027-01-10').map(e => e.loan.borrower.name), ['Blake Rivers'], 'only Blake still has one');
r = C.checkIn(afterTwo, { itemId: hatchet, copy: 2, today: '2027-01-20' });
must(r, 'check in by item and copy');
eq(r.daysLate, 2, 'due Jan 18, back Jan 20: 2 days late');
refused(C.checkIn(back, { loanId: back.loans[0].id, today: '2027-01-12' }), 'copy', 'a loan already returned cannot be returned again');
refused(C.checkIn(afterTwo, { itemId: hatchet, copy: 5, today: T }), 'copy', 'a copy that is not out');
refused(C.checkIn(afterTwo, { loanId: afterTwo.loans[0].id, today: '' }), 'date', 'no date');
// the copy can go out again after it comes back
must(C.checkOut(back, { itemId: hatchet, copy: 1, borrower: CASEY, today: '2027-01-11' }), 'the copy goes out again after it is back');

// ---- overdue ----
{
  let d = doc;
  d = must(C.checkOut(d, { itemId: hatchet, copy: 1, borrower: AVERY, today: '2027-01-16' }), 'out Jan 16');   // due Jan 30
  d = must(C.checkOut(d, { itemId: hatchet, copy: 2, borrower: BLAKE, today: '2027-01-20' }), 'out Jan 20');  // due Feb 3
  d = must(C.checkOut(d, { itemId: hatchet, copy: 3, borrower: CASEY, today: '2027-01-17', days: 14 }), 'out Jan 17'); // due Jan 31
  eq(C.overdue(d, '2027-01-30').length, 0, 'due today is not late');
  let o = C.overdue(d, '2027-02-03');
  eq(o.map(e => e.loan.borrower.name + ':' + e.daysLate), ['Avery Stone:4', 'Casey Lin:3'], 'across a month end: due Jan 30 is 4 days late on Feb 3, due Jan 31 is 3; due Feb 3 is not late');
  o = C.overdue(d, '2027-02-04');
  eq(o.map(e => e.loan.borrower.name + ':' + e.daysLate), ['Avery Stone:5', 'Casey Lin:4', 'Blake Rivers:1'], 'the longest overdue first');
  eq(C.diffDays('2028-02-27', '2028-03-01'), 3, 'a leap year has a Feb 29: Feb 27 to Mar 1 is 3 days');
  eq(C.diffDays('2027-02-27', '2027-03-01'), 2, 'and an ordinary year does not: 2 days');
  eq(C.addDays('2027-01-30', 14), '2027-02-13', 'Jan 30 plus 14 is Feb 13');
  eq(C.addDays('2027-12-25', 14), '2028-01-08', 'a year end');
  eq(C.addDays('2028-02-28', 1), '2028-02-29', 'Feb 28 plus 1 in a leap year is Feb 29');
  eq(C.addDays('2027-03-01', -1), '2027-02-28', 'a day before Mar 1 in an ordinary year');
  eq(C.overdue(d, 'nope'), [], 'no date, no overdue list');
  // equal days late: by name
  let e = doc;
  e = must(C.checkOut(e, { itemId: hatchet, copy: 1, borrower: CASEY, today: T }), 'e1');
  e = must(C.checkOut(e, { itemId: hatchet, copy: 2, borrower: AVERY, today: T }), 'e2');
  eq(C.overdue(e, '2027-02-10').map(x => x.loan.borrower.name), ['Avery Stone', 'Casey Lin'], 'the same days late: by name');
  eq(C.outNow(e, T).map(x => x.daysLeft), [14, 14], 'days left on a loan due in 14 days');
}

// ---- grouping and the year end ----
{
  let d = doc;
  d = must(C.checkOut(d, { itemId: hatchet, copy: 1, borrower: AVERY, today: T }), 'g1');
  d = must(C.checkOut(d, { itemId: holes, borrower: AVERY, today: T }), 'g2');
  d = must(C.checkOut(d, { itemId: hatchet, copy: 2, borrower: CASEY, today: T }), 'g3');
  d = must(C.checkOut(d, { itemId: charger, borrower: { rid: '', name: 'Pat Visitor', roster: '' }, today: T }), 'g4');
  d = must(C.checkOut(d, { itemId: hatchet, copy: 3, borrower: BLAKE, today: T }), 'g5');
  const g = C.byBorrower(d, T);
  eq(g.map(x => x.borrower.name + ':' + x.loans.length), ['Avery Stone:2', 'Blake Rivers:1', 'Casey Lin:1', 'Pat Visitor:1'], 'open loans grouped by student, by name');
  const y = C.yearEnd(d, '__all', T);
  eq(y.map(c => c.roster + '=' + c.borrowers.map(b => b.borrower.name).join('/')), ['Period 3=Avery Stone/Blake Rivers', 'Period 5=Casey Lin', '=Pat Visitor'], 'the year end by class: classes by name, "no class" last');
  eq(C.yearEnd(d, 'Period 5', T).map(c => c.roster), ['Period 5'], 'one class on request');
  eq(C.yearEnd(d, 'Period 9', T), [], 'a class with nothing out is not listed');
  eq(C.classesOut(d), ['Period 3', 'Period 5', ''], 'the classes that have something out');
  // a rename keeps one group when the roster id is the same
  const renamed = JSON.parse(JSON.stringify(d));
  renamed.loans[1].borrower.name = 'Avery R. Stone';
  eq(C.byBorrower(renamed, T).filter(x => x.borrower.rid === 'r1').length, 1, 'the roster id, not the spelling, groups a student');
  // no rid: the name groups, any case
  const typed = must(C.checkOut(must(C.checkOut(doc, { itemId: hatchet, copy: 1, borrower: { name: 'Pat Visitor' }, today: T }), 'typed 1'), { itemId: hatchet, copy: 2, borrower: { name: 'pat  visitor' }, today: T }), 'typed 2');
  eq(C.byBorrower(typed, T).length, 1, 'two typed names that differ only in case and spaces are one student');
  // the lines
  const e = C.overdue(d, '2027-01-25');
  eq(e.length, 5, 'five loans are late on Jan 25 except the equipment due Jan 5: 5 here');
  const slip = C.overdueSlip(C.byBorrower(d, T, C.overdue(d, '2027-01-25')).filter(x => x.borrower.name === 'Avery Stone')[0], '2027-01-25');
  eq(slip.lines, ['“Hatchet” (copy 1) was due Mon, Jan 18, 2027 (7 days late)', '“Holes” (copy 1) was due Mon, Jan 18, 2027 (7 days late)'], 'a slip line: the book in quotes, its copy number (Holes has two copies by now), the date and the days late');
  eq(C.lateText(1) + '|' + C.lateText(2), '1 day late|2 days late', 'one day, two days');
  eq(C.leftText(0) + '|' + C.leftText(1) + '|' + C.leftText(9), 'due today|due tomorrow|due in 9 days', 'days left in words');
}
{
  // the cap on a slip, built straight
  let d = C.emptyDoc();
  const it = C.addItem(d, { title: 'Series', copies: 8 }); d = it.doc;
  for (let k = 1; k <= 8; k++) d = C.checkOut(d, { itemId: it.id, copy: k, borrower: AVERY, today: T }).doc;
  const slip = C.overdueSlip(C.byBorrower(d, '2027-03-01', C.overdue(d, '2027-03-01'))[0], '2027-03-01');
  eq([slip.lines.length, slip.more], [5, 3], 'a slip lists five lines and says how many more');
}

// ---- trimming ----
{
  let d = C.emptyDoc();
  const it = C.addItem(d, { title: 'Old', copies: 3 }); d = it.doc;
  d = C.checkOut(d, { itemId: it.id, copy: 1, borrower: AVERY, today: '2026-01-01' }).doc;
  d = C.checkOut(d, { itemId: it.id, copy: 2, borrower: BLAKE, today: '2026-06-01' }).doc;
  d = C.checkOut(d, { itemId: it.id, copy: 3, borrower: CASEY, today: '2026-01-02' }).doc;
  d = C.checkIn(d, { itemId: it.id, copy: 1, today: '2026-01-10' }).doc;           // returned Jan 10, 2026
  d = C.checkIn(d, { itemId: it.id, copy: 2, today: '2026-06-10' }).doc;           // returned Jun 10, 2026
  eq(d.loans.length, 3, 'nothing is old enough yet');
  const t = C.trim(d, '2027-01-11');                                               // Jan 10 2026 is 366 days before
  eq(t.loans.map(l => l.borrower.name), ['Blake Rivers', 'Casey Lin'], 'a loan returned more than 365 days ago is dropped; one still out never is');
  eq(C.trim(d, '2027-01-10').loans.length, 3, 'exactly 365 days is kept');
  eq(C.trim(d, 'junk').loans.length, 3, 'no date, no trimming');
  eq(C.checkIn(d, { itemId: it.id, copy: 3, today: '2027-01-11' }).doc.loans.map(l => l.borrower.name), ['Blake Rivers', 'Casey Lin'], 'a check in trims on its way out');
}

// ---- renames ----
{
  let d = must(C.checkOut(doc, { itemId: hatchet, copy: 1, borrower: AVERY, today: T }), 'rename 1');
  d = must(C.checkOut(d, { itemId: hatchet, copy: 2, borrower: { rid: '', name: 'Pat Visitor', roster: '' }, today: T }), 'rename 2');
  d = must(C.checkOut(d, { itemId: hatchet, copy: 3, borrower: { rid: 'gone', name: 'Dana Moved', roster: 'Period 1' }, today: T }), 'rename 3');
  const f = C.followNames(d, rid => rid === 'r1' ? { name: 'Avery Stone-Lee', roster: 'Period 4' } : null);
  eq(f.changed, 1, 'one loan changed');
  eq(f.doc.loans.map(l => l.borrower.name + '/' + l.borrower.roster), ['Avery Stone-Lee/Period 4', 'Pat Visitor/', 'Dana Moved/Period 1'], 'a renamed student is followed; a name with no id, or one the roster no longer knows, is kept');
  eq(d.loans[0].borrower.name, 'Avery Stone', 'the document that was handed in is not changed');
  eq(C.followNames(d, () => ({ name: '   ' })).changed, 0, 'a roster that answers with a blank name changes nothing');
}

// ---- lost, retired, remove ----
{
  let d = must(C.checkOut(doc, { itemId: hatchet, copy: 1, borrower: AVERY, today: T }), 'lost 1');
  refused(C.setCopyStatus(d, hatchet, 1, 'lost'), 'open-loan', 'a copy that is out cannot be marked lost by hand');
  refused(C.removeItem(d, hatchet), 'open-loan', 'an item with a copy out cannot be removed');
  const l = must(C.markLost(d, { loanId: d.loans[0].id, today: '2027-02-01' }), 'mark lost');
  eq(C.copyOf(C.itemOf(l, hatchet), 1).status, 'lost', 'the copy is lost');
  eq(l.loans[0].back, '2027-02-01', 'and the loan is closed');
  refused(C.checkOut(l, { itemId: hatchet, copy: 1, borrower: BLAKE, today: '2027-02-02' }), 'unavailable', 'a lost copy cannot go out');
  eq(C.availableCopy(l, hatchet).n, 2, 'the next copy on the shelf is 2');
  const found = must(C.setCopyStatus(l, hatchet, 1, 'in', 'found behind the shelf'), 'found again');
  eq([C.copyOf(C.itemOf(found, hatchet), 1).status, C.copyOf(C.itemOf(found, hatchet), 1).note], ['in', 'found behind the shelf'], 'a found copy is in, with a note');
  const ret = must(C.setCopyStatus(doc, hatchet, 2, 'retired'), 'retire');
  refused(C.checkOut(ret, { itemId: hatchet, copy: 2, borrower: BLAKE, today: T }), 'unavailable', 'a retired copy cannot go out');
  eq(C.summary(C.itemOf(ret, hatchet)), { total: 5, 'in': 5, out: 0, lost: 0, retired: 1 }, 'retired copies are not counted in the total');
  refused(C.setCopyStatus(doc, hatchet, 2, 'out'), 'status', 'out cannot be set by hand');
  refused(C.setCopyStatus(doc, hatchet, 99, 'lost'), 'copy', 'a copy that is not there');
  const gone = must(C.removeItem(must(C.checkIn(d, { loanId: d.loans[0].id, today: '2027-01-05' }), 'back first'), hatchet), 'remove an item with nothing out');
  ok(!C.itemOf(gone, hatchet) && gone.loans.length === 0, 'the item and its history are gone');
  // an id is never reused
  const again = C.addItem(gone, { title: 'Hatchet', copies: 1 });
  ok(again.id !== hatchet, 'a new item does not take the id of the deleted one, so an old label never opens the wrong book');
  ok(C.findCopy(again.doc, C.codeFor(hatchet, 1)) === null, 'and the old label finds nothing');
  eq(C.editItem(doc, hatchet, { title: 'Hatchet (large print)', author: 'G. Paulsen' }).doc.items[0].title, 'Hatchet (large print)', 'edit the title');
  refused(C.editItem(doc, hatchet, { title: '  ' }), 'title', 'a blank title');
  refused(C.editItem(doc, 'i404', { title: 'x' }), 'item', 'editing an item that is not there');
}

// ---- settings ----
{
  const s = must(C.setSettings(doc, { bookDays: 21, equipmentDays: 3 }), 'settings');
  eq(s.settings, { bookDays: 21, equipmentDays: 3 }, 'new loan lengths');
  eq(C.checkOut(s, { itemId: hatchet, borrower: AVERY, today: T }).loan.due, '2027-01-25', 'a book is now due in 21 days');
  eq(C.checkOut(s, { itemId: charger, borrower: AVERY, today: T }).loan.due, '2027-01-07', 'and equipment in 3');
  eq(C.setSettings(doc, { bookDays: 0, equipmentDays: 'x' }).doc.settings, { bookDays: 1, equipmentDays: 1 }, 'a length under 1 is 1; a word is the default');
  eq(C.setSettings(doc, { bookDays: 9999 }).doc.settings.bookDays, 365, 'a length over a year is a year');
}

// ---- findCopy and labels ----
{
  const f = C.findCopy(doc, ` cl-${hatchet}-3 `);
  ok(f && f.item.id === hatchet && f.copy.n === 3, 'a scanned code opens that copy');
  eq(C.findCopy(doc, 'CL-i404-1'), null, 'a code for nothing');
  eq(C.findCopy(doc, 'https://example.com/x'), null, 'a web address is not a code');
  eq(C.findCopy(doc, ''), null, 'an empty scan');
  let d = C.emptyDoc();
  const it = C.addItem(d, { title: 'Ream of paper', copies: 31 }); d = it.doc;
  eq(C.labels(d).length, 31, '31 copies, 31 labels');
  eq(C.labelPages(31), 2, '31 labels are 2 pages of 30');
  eq([C.labelPages(30), C.labelPages(0), C.labelPages(60), C.labelPages(61)], [1, 0, 2, 3], '30 is a page, none is none, 61 is 3');
  d = must(C.setCopyStatus(d, it.id, 1, 'retired'), 'retire one');
  d = must(C.setCopyStatus(d, it.id, 2, 'lost'), 'lose one');
  eq(C.labels(d).length, 29, 'a lost and a retired copy get no label');
  ok(C.labels(d).every(l => l.many) && C.labels(d)[0].n === 3, 'labels run in copy order and know the item has several copies');
  const one = C.addItem(C.emptyDoc(), { title: 'Single', copies: 1 });
  eq(C.labels(one.doc)[0].many, false, 'an item with one copy says so');
}

// ---- importInventory ----
{
  const inv = {
    'IPAD-001': { label: 'iPad', status: 'checked-out', assignedTo: 'Avery', checkedOutAt: '2026-11-01' },
    'IPAD-002': { label: 'ipad ', status: 'available' },
    'CAM-7': { label: 'Camera', status: 'available' },
    'ZZ': {},
    '': { label: 'nothing' },
  };
  const m = C.importInventory(doc, inv);
  eq([m.added, m.skipped, m.items], [4, 1, 3], 'four codes added (the blank skipped), into three items');
  const ipad = m.doc.items.filter(i => i.title === 'iPad')[0];
  eq(ipad.copies.map(c => c.code), ['IPAD-001', 'IPAD-002'], 'two codes with the same label are two copies of one item, each keeping its own code');
  ok(ipad.kind === 'equipment' && ipad.copies.every(c => c.status === 'in'), 'equipment, in: the holder is not imported');
  eq(m.doc.items.filter(i => i.title === 'Equipment ZZ').length, 1, 'a code with no label is named from the code');
  ok(!JSON.stringify(m.doc).includes('Avery') && !JSON.stringify(m.doc.loans) !== '[]' && m.doc.loans.length === 0, 'no loan, no holder name');
  ok(C.findCopy(m.doc, 'ipad-002') && C.findCopy(m.doc, 'IPAD-002').item.id === ipad.id, 'the old sticker still finds its copy (any case)');
  const twice = C.importInventory(m.doc, inv);
  eq([twice.added, twice.skipped], [0, 5], 'reading it again adds nothing');
  eq(C.importInventory(doc, null).added, 0, 'nothing to import');
  eq(C.importInventory(doc, [1, 2]).added, 0, 'an array is not an inventory');
  eq(C.normalize(m.doc), m.doc, 'an imported library is a good document');
  const clash = C.importInventory(doc, { ['CL-' + hatchet + '-1']: { label: 'Sticker' } });
  eq([clash.added, clash.skipped], [0, 1], 'a code the library already uses is skipped');
}

// ---- normalize ----
{
  const clean = C.normalize(afterThree);
  eq(clean, afterThree, 'a good document comes back unchanged');
  eq(C.normalize(clean), clean, 'normalizing twice changes nothing');
  for (const junk of [null, undefined, 'x', 42, [], [1, 2], { items: 'no' }, { items: [null, 1, 'a', [], {}], loans: [null, 7, {}] }, { v: 1, items: {}, loans: {} }]) {
    const n = C.normalize(junk);
    ok(Array.isArray(n.items) && Array.isArray(n.loans) && n.settings.bookDays === 14 && n.items.length === 0 && n.loans.length === 0, `junk ${JSON.stringify(junk)} reads as an empty library`);
  }
  const rough = C.normalize({
    seq: 'x',
    settings: { bookDays: -4, equipmentDays: 'many' },
    items: [
      { id: 'i5', kind: 'weird', title: ' Dune  ', author: 'A'.repeat(500), genre: 12, copies: [{ n: 1, status: 'out' }, { n: 1 }, { n: 'two', status: 'bad' }, null, { n: 3, code: 'X-1', status: 'lost' }, { n: 4, code: 'x-1' }] },
      { id: 'i5', kind: 'equipment', title: 'Dup id', author: 'dropped', copies: [] },
      { id: 'i6', title: '', copies: [{ n: 1 }] },
      { id: 'zzz', kind: 'book', title: 'Odd id' },
    ],
    loans: [
      { id: 'l1', itemId: 'i5', copy: 1, borrower: { name: 'Avery' }, out: '2027-01-04', due: '2027-01-18', back: '' },
      { id: 'l2', itemId: 'i5', copy: 1, borrower: { name: 'Blake' }, out: '2027-01-05', due: '2027-01-19', back: '' },
      { id: 'l3', itemId: 'i5', copy: 3, borrower: { name: 'Casey' }, out: '2027-01-04', due: 'whenever', back: '2026-12-01' },
      { id: 'l4', itemId: 'nope', copy: 1, borrower: { name: 'Dana' }, out: '2027-01-04', due: '2027-01-18' },
      { id: 'l5', itemId: 'i5', copy: 9, borrower: { name: 'Eli' }, out: '2027-01-04', due: '2027-01-18' },
      { id: 'l6', itemId: 'i5', copy: 3, borrower: { name: '' }, out: '2027-01-04', due: '2027-01-18' },
      { id: 'l7', itemId: 'i5', copy: 3, borrower: { name: 'Fay' }, out: 'bad', due: '2027-01-18' },
    ],
  });
  eq(rough.settings, { bookDays: 1, equipmentDays: 1 }, 'a loan length under 1 is 1 and a word is the default (1 day for equipment)');
  eq(rough.items.map(i => i.title), ['Dune', 'Dup id', 'Odd id'], 'an item with no title is dropped, the rest are kept');
  ok(new Set(rough.items.map(i => i.id)).size === 3, 'a repeated or odd id is replaced by a fresh one');
  const dune = rough.items[0];
  eq(dune.kind, 'book', 'a kind that does not exist is a book');
  eq([dune.author.length, dune.genre], [120, '12'], 'a long author is cut to 120 and a number is text');
  eq(dune.copies.map(c => c.n), [1, 3, 4], 'a repeated copy number, a word for a number and a null are dropped');
  eq(dune.copies.map(c => c.status), ['out', 'lost', 'in'], 'copy 1 has an open loan so it is out; lost stays lost; a copy with no status is in');
  eq(dune.copies[1].code + '|' + dune.copies[2].code.startsWith('CL-'), 'X-1|true', 'a code that repeats another (any case) is replaced by the default');
  eq(rough.loans.length, 2, 'the loans with no item, no copy, no borrower or no date are dropped; a second open loan on one copy is dropped');
  eq(rough.loans.map(l => l.borrower.name), ['Avery', 'Casey'], 'the first open loan on a copy is kept');
  eq(rough.loans[1].due, '2027-01-05', 'a due date that is not a date is made from the settings (1 day here)');
  ok(rough.seq >= Math.max(...[...rough.items.map(i => i.id), ...rough.loans.map(l => l.id)].map(x => +x.slice(1))), 'the counter is at least the largest id');
  const dupe = C.normalize({ items: [{ id: 'i1', title: 'A', copies: [{ n: 1 }] }], loans: [{ id: 'i1', itemId: 'i1', copy: 1, borrower: { name: 'Q' }, out: '2027-01-04' }] });
  ok(dupe.loans[0].id !== 'i1', 'a loan cannot share an id with an item');
  const back2 = C.normalize({ items: [{ id: 'i1', title: 'A', copies: [{ n: 1, status: 'out' }] }] });
  eq(back2.items[0].copies[0].status, 'in', 'a copy marked out with nobody holding it is back in');
  const lostOut = C.normalize({ items: [{ id: 'i1', title: 'A', copies: [{ n: 1, status: 'retired' }] }], loans: [{ id: 'l1', itemId: 'i1', copy: 1, borrower: { name: 'Q' }, out: '2027-01-04', due: '2027-01-18' }] });
  eq(lostOut.items[0].copies[0].status, 'out', 'a copy someone holds is out, whatever else it said');
  const rev = C.normalize({ items: [{ id: 'i1', title: 'A', copies: [{ n: 1 }] }], loans: [{ id: 'l1', itemId: 'i1', copy: 1, borrower: { name: 'Q' }, out: '2027-01-10', due: '2027-01-20', back: '2027-01-05' }] });
  eq(rev.loans[0].back, '2027-01-10', 'a return before the loan began is read as the same day');
  const big = C.normalize({ items: Array.from({ length: 2100 }, (_, i) => ({ id: 'i' + (i + 1), title: 'T' + i, copies: [{ n: 1 }] })) });
  eq(big.items.length, 2000, 'at most 2000 items');
  eq(C.normalize({ items: [{ title: 'No id' }] }).items[0].copies[0].code.startsWith('CL-'), true, 'an item with no id is given one, and a copy a code');
  // a note and a title with control characters and markup stay text
  const ctl = C.normalize({ items: [{ id: 'i1', title: 'A\u0000B\tC <img src=x onerror=alert(1)>', copies: [{ n: 1, note: 'n\u0007ote' }] }] });
  eq(ctl.items[0].title, 'A B C <img src=x onerror=alert(1)>', 'control characters become spaces; markup is kept as plain text for the page to show as text');
  eq(ctl.items[0].copies[0].note, 'n ote', 'a note too');
}

console.log(`ClCore: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
