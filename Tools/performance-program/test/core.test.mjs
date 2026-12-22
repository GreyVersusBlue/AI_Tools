// core.test.mjs — PpCore (Tools/performance-program/pp-core.js), the rules of 155 Concert & Performance Program Builder (wishlist WG28, AI-454).
//
//   node Tools/performance-program/test/core.test.mjs   (npm run test:pp-core)
//
// Pins (every expectation is worked out here, not read back from the model):
//  - panels: a short program is 4 panels (cover, order, performers, thanks), a long order of performance needs 2 order panels and the program
//    is 8, a long performer list does the same; the count is always a multiple of 4, the cover is first and the thanks panel last, blank
//    notes panels fill the gap before it, no item is ever split between two panels and the items stay in order across them, a long section
//    runs over onto the next panel marked as continued with no member lost or repeated; first-names-only keeps the first name and adds
//    the last initial only where two children share one;
//  - panelOrder: the same as ExportKit.booklet's page order for 4 and for 8 panels (front 4|1 and back 2|3; then 8|1, 2|7, 6|3, 4|5), with
//    and without the shared module loaded;
//  - performersBySection: sections in order, an empty section left out, a name on an item and in no section is a guest listed last;
//  - countdown: across a weekend (Friday to Monday is 3 days; with a calendar the school days still to come), a school holiday, the day
//    itself, the day before, a past event, no date, rehearsals left (today counts, one after the event does not), the next rehearsal;
//  - stageList: the order after moveItem, who is on, the needs; moveItem stops at both ends and refuses an item that is not there;
//  - normalize: junk of every kind reads as a document the page can use, and a good one comes back unchanged;
//  - programName: "Last, First" turned round, a preferred name in place of the first name;
//  - nowNext: titles only.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../pp-core.js';
import fs from 'node:fs';
import vm from 'node:vm';

const P = globalThis.PpCore;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// the shared booklet module, loaded the way a page does (it wants a `window`)
const sandbox = { window: {}, document: undefined, console };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(new URL('../../../_shared/export.js', import.meta.url), 'utf8'), sandbox);
const ExportKit = sandbox.window.ExportKit;
ok(ExportKit && typeof ExportKit.booklet === 'function', 'ExportKit.booklet loads in the test');
const bookletPages = n => ExportKit.booklet(n).sheets.map(s => ({ front: s.front.map(x => x.page), back: s.back.map(x => x.page) }));

const names = (n, pre = 'Pupil') => Array.from({ length: n }, (_, i) => `${pre} ${String.fromCharCode(65 + (i % 26))}${i}`);
function build(items, sections = [], extra = {}) {
  let e = P.defaultEvent({ title: 'Winter Concert', date: '2027-03-02', ...extra });
  for (const it of items) e = P.addItem(e, it).event;
  for (const s of sections) e = P.addSection(e, s.name, '', s.members);
  return e;
}
const kinds = p => p.panels.map(x => x.kind);

// ---- panels: 4 and 8 by content ----
{
  const short = build([{ title: 'Fanfare', by: 'A. Composer' }, { title: 'Hymn', group: 'Choir' }], [{ name: 'Band', members: names(10) }]);
  const p = P.panels(short);
  eq(kinds(p), ['cover', 'order', 'performers', 'thanks'], 'a short program is four panels: cover, order, performers, thanks');
  eq(p.count, 4, 'count is 4');

  const items = Array.from({ length: 14 }, (_, i) => ({ title: `Piece number ${i + 1}`, by: 'Some Composer', arr: 'An Arranger', group: 'Concert Band' }));
  const long = build(items, [{ name: 'Band', members: names(10) }]);
  const q = P.panels(long);
  eq(q.count, 8, 'fourteen pieces with composer, arranger and group need eight panels');
  ok(q.panels.filter(x => x.kind === 'order').length === 2, 'the order of performance runs to two panels');
  eq(q.panels[0].kind, 'cover', 'the cover is first');
  eq(q.panels[7].kind, 'thanks', 'the thanks panel is last (the back cover)');
  ok(q.panels.filter(x => x.kind === 'notes').length === 8 - 1 - 2 - 1 - 1, 'blank notes panels fill the sheet before the back cover');
  const rows = q.panels.filter(x => x.kind === 'order').flatMap(x => x.rows);
  eq(rows.map(r => r.n), items.map((_, i) => i + 1), 'every item appears once, in order, across the order panels');
  eq(rows.map(r => r.title), items.map(i => i.title), 'with its own title');

  // a long performer list alone makes 8
  const choir = build([{ title: 'One song' }], [{ name: 'Choir', members: names(90) }]);
  const c = P.panels(choir);
  eq(c.count, 8, 'ninety performers need the second sheet');
  const perf = c.panels.filter(x => x.kind === 'performers');
  eq(perf.length, 2, 'the list runs over two panels');
  const flat = perf.flatMap(x => x.sections.flatMap(s => s.members));
  eq(flat, names(90), 'no member lost or repeated, in order');
  ok(perf[1].sections[0].cont === true && perf[0].sections[0].cont === false, 'the second part of the section is marked continued');
  ok(perf.every(x => x.sections.every(s => s.members.length >= 2)), 'a heading is never left alone with one name');

  // sections pack together on one panel until one is full; a full panel starts the next
  const three = build([], [{ name: 'Band', members: names(6) }, { name: 'Choir', members: names(6, 'Singer') }, { name: 'Crew', members: names(4, 'Hand') }]);
  eq(P.panels(three).panels.filter(x => x.kind === 'performers').map(x => x.sections.map(s => s.name)), [['Band', 'Choir', 'Crew']], 'three small sections share one panel');

  // the count is always a multiple of 4; never fewer than 4, an empty program is still four
  const empty = P.panels(P.defaultEvent());
  eq(kinds(empty), ['cover', 'order', 'notes', 'thanks'], 'an empty program is four panels with a notes panel in the gap');
  for (const n of [0, 1, 5, 12, 30, 60]) {
    const big = build(Array.from({ length: n }, (_, i) => ({ title: 'Piece ' + i, by: 'Composer' })), [{ name: 'All', members: names(n * 3) }]);
    const k = P.panels(big).count;
    ok(k % 4 === 0 && k >= 4, `${n} pieces: ${k} panels is a multiple of 4`);
  }
  ok(P.panels(build(Array.from({ length: 80 }, (_, i) => ({ title: 'A very long piece title that wraps over two lines ' + i, by: 'Composer', arr: 'Arranger', group: 'Group', soloists: ['Solo One', 'Solo Two'] })), [])).tooMany === true, 'a program past sixteen panels says so');

  // no item is split: every order panel holds only whole items, and a long title costs more than a short one
  ok(P.itemCost({ title: 'x'.repeat(100), by: '', arr: '', group: '', soloists: [] }, n => n) > P.itemCost({ title: 'x', by: '', arr: '', group: '', soloists: [] }, n => n), 'a long title costs more lines');
  ok(P.panels(long, { capacity: 1000 }).count === 4, 'a bigger panel holds the same program in four');
}

// ---- first names ----
{
  const e = build([{ title: 'Song', soloists: ['Avery Stone'] }], [{ name: 'Choir', members: ['Avery Stone', 'Avery Lund', 'Blake Rivers', 'Casey'] }]);
  const full = P.panels(e).panels[2].sections[0].members;
  eq(full, ['Avery Stone', 'Avery Lund', 'Blake Rivers', 'Casey'], 'names are full as entered by default');
  const first = P.panels(e, { firstNames: true });
  eq(first.panels[2].sections[0].members, ['Avery S.', 'Avery L.', 'Blake', 'Casey'], 'first names only; two Averys keep a last initial');
  eq(first.panels[1].rows[0].soloists, ['Avery S.'], 'soloists follow the same rule');
  const toggled = P.panels({ ...e, firstNames: true });
  eq(toggled.panels[2].sections[0].members[2], 'Blake', 'the event\'s own toggle does the same');
  eq(P.panels({ ...e, firstNames: true }, { firstNames: false }).panels[2].sections[0].members[0], 'Avery Stone', 'an option overrides the event');
  eq(P.firstOf('  Mary Ann Lee '), 'Mary', 'firstOf');
}

// ---- panelOrder = ExportKit.booklet ----
{
  for (const n of [4, 8, 12, 16]) eq(P.panelOrder(n), bookletPages(n), `panelOrder(${n}) is ExportKit.booklet's order`);
  eq(P.panelOrder(4), [{ front: [4, 1], back: [2, 3] }], 'four panels: front 4|1, back 2|3');
  eq(P.panelOrder(8), [{ front: [8, 1], back: [2, 7] }, { front: [6, 3], back: [4, 5] }], 'eight panels: 8|1, 2|7, then 6|3, 4|5');
  // with the shared module on the page, the core reads it
  globalThis.ExportKit = ExportKit;
  eq(P.panelOrder(8), bookletPages(8), 'with ExportKit present the answer is the same');
  const e = build([{ title: 'A' }], [{ name: 'Band', members: names(4) }]);
  const sides = P.printSides(e);
  eq(sides.map(s => [s.sheet, s.side, s.numbers]), [[1, 'front', [4, 1]], [1, 'back', [2, 3]]], 'printSides: sheet one front 4|1 then back 2|3');
  eq(sides[0].panels.map(p => p.kind), ['thanks', 'cover'], 'the front side holds the back cover and the cover');
  eq(sides[1].panels.map(p => p.kind), ['order', 'performers'], 'the back side holds the order and the performers');
  delete globalThis.ExportKit;
}

// ---- one person, once: a soloist who is also a section member ----
{
  const e = build([{ title: 'Song', soloists: ['Avery Stone'] }], [{ name: 'Choir', members: ['Avery Stone', 'Blake Rivers'] }]);
  eq(P.allNames(e), ['Avery Stone', 'Blake Rivers'], 'allNames: a soloist who is also a member counts once');
  eq(P.panels(e, { firstNames: true }).panels[2].sections[0].members, ['Avery', 'Blake'], 'first names only: no last initial when no one else is called Avery');
  eq(P.allNames(build([{ title: 'S', soloists: ['avery  stone'] }], [{ name: 'C', members: ['Avery Stone'] }])), ['Avery Stone'], 'the same person in another case is still one');
}
// ---- dropMissing: unticked members come off the pieces ----
{
  let e = build([{ title: 'A', performers: ['Ann Lee', 'Bo Kim', 'Guest Gil'], soloists: ['Ann Lee'] }, { title: 'B', performers: ['Ann Lee'] }],
    [{ name: 'Band', members: ['Bo Kim'] }, { name: 'Choir', members: ['Bo Kim'] }]);
  const r = P.dropMissing(e, ['Ann Lee', 'Bo Kim']);   // Ann was unticked; Bo is still in both sections
  eq(r.event.items.map(i => i.performers), [['Bo Kim', 'Guest Gil'], []], 'Ann (in no section now) leaves both pieces; Bo (still in Choir) stays; a hand-typed guest never named stays');
  eq(r.event.items[0].soloists, [], 'and the soloists');
  eq(r.dropped, 3, 'three lines changed');
  eq(P.dropMissing(e, ['Bo Kim']), null, 'a name still in a section changes nothing');
  eq(P.dropMissing(e, []), null, 'nothing to drop');
  eq(e.items[0].performers.length, 3, 'nothing mutated');
}

// ---- performersBySection ----
{
  let e = build([{ title: 'Duet', performers: ['Band Kid', 'Guest Guy'], soloists: ['Visiting Vera', 'band kid'] }], [
    { name: 'Band', members: ['Band Kid', 'Second Kid'] }, { name: 'Empty', members: [] }, { name: 'Choir', members: ['Sing Sam'] }]);
  const by = P.performersBySection(e);
  eq(by.map(s => s.name), ['Band', 'Choir', 'Guests'], 'sections in order, the empty one left out, guests last');
  eq(by[2].members, ['Guest Guy', 'Visiting Vera'], 'a name on an item and in no section is a guest (a section member typed in another case is not)');
  eq(P.performersBySection(P.defaultEvent()), [], 'no sections, no performers');
  e = P.toggleMember(e, 0, 'Third Kid', true);
  eq(P.performersBySection(e)[0].members, ['Band Kid', 'Second Kid', 'Third Kid'], 'toggleMember ticks a name');
  eq(P.toggleMember(e, 0, 'second kid', false).sections[0].members, ['Band Kid', 'Third Kid'], 'and unticks it, whatever the case');
  eq(P.toggleMember(e, 0, 'Band Kid', true).sections[0].members, e.sections[0].members, 'ticking a name already there changes nothing');
  eq(P.toggleMember(e, 9, 'x', true), null, 'a section that is not there is refused');
}

// ---- countdown ----
{
  const cal = { meta: { start: '2027-01-04', end: '2027-06-10' }, dayTypes: [{ id: 'off', noSchool: true }], days: { '2027-03-05': { types: ['off'] } } };
  const sdSandbox = { window: {}, console };
  vm.createContext(sdSandbox);
  vm.runInContext(fs.readFileSync(new URL('../../../_shared/school-day.js', import.meta.url), 'utf8'), sdSandbox);
  const SD = sdSandbox.window.SchoolDay;
  ok(SD && SD.isSchoolDay(cal, '2027-03-04') && !SD.isSchoolDay(cal, '2027-03-05') && !SD.isSchoolDay(cal, '2027-03-06'), 'the calendar fixture: Thursday is a school day, the holiday Friday and Saturday are not');
  const isSchoolDay = iso => SD.isSchoolDay(cal, iso);
  let e = build([], [], { date: '2027-03-08' });
  e.rehearsals = [{ date: '2027-03-06', time: '10:00', place: 'Gym', note: '' }, { date: '2027-03-04', time: '15:30', place: 'Band room', note: '' }, { date: '2027-03-08', time: '12:00', place: 'Stage', note: '' }, { date: '2027-03-09', time: '', place: '', note: 'after' }, { date: '2027-03-01', time: '', place: '', note: 'before' }];
  // Friday 2027-03-05 to Monday 2027-03-08: a weekend between
  let c = P.countdown(e, '2027-03-05');
  eq([c.state, c.days, c.schoolDays, c.rehearsalsLeft], ['future', 3, null, 2], 'Friday to Monday is 3 days, no calendar gives no school days, two rehearsals left (Saturday and the day itself)');
  eq(c.next.date, '2027-03-06', 'the next rehearsal is Saturday');
  eq(c.nextDays, 1, 'one day away');
  eq(c.text, '3 days, 2 rehearsals left', 'the sentence');
  c = P.countdown(e, '2027-03-05', { isSchoolDay });
  eq(c.schoolDays, 0, 'with the calendar: Friday is a holiday, the weekend is not school: 0 school days before Monday');
  c = P.countdown(e, '2027-03-04', { isSchoolDay });
  eq([c.days, c.schoolDays, c.rehearsalsLeft, c.next.date], [4, 1, 3, '2027-03-04'], 'Thursday: 4 days, one school day (today), 3 rehearsals left, today\'s is the next');
  c = P.countdown(e, '2027-03-01', { isSchoolDay });
  eq([c.days, c.schoolDays], [7, 4], 'a week before (Monday): Mon, Tue, Wed and Thu are school days, the Friday holiday and the weekend are not');
  c = P.countdown(e, '2027-03-07');
  eq([c.days, c.rehearsalsLeft, c.text], [1, 1, 'Tomorrow, 1 rehearsal left'], 'the day before');
  c = P.countdown(e, '2027-03-08');
  eq([c.state, c.days, c.rehearsalsLeft, c.text], ['today', 0, 1, 'Today, 1 rehearsal left'], 'the day itself: the rehearsal of the day counts');
  c = P.countdown(e, '2027-03-09');
  eq([c.state, c.rehearsalsLeft, c.next], ['past', 0, null], 'a day after: past, none left');
  e.date = '';
  c = P.countdown(e, '2027-03-05');
  eq([c.state, c.days, c.rehearsalsLeft, c.text], ['nodate', null, 3, '3 rehearsals left'], 'no event date: the rehearsals still ahead, including the one after the date it does not have');
  eq(P.countdown(e, 'junk').state, 'nodate', 'a today that is not a date gives no countdown');
  eq(P.countdown(P.defaultEvent({ date: '2027-03-08' }), '2027-03-07').text, 'Tomorrow, 0 rehearsals left', 'zero rehearsals is said plainly');
  eq(P.countdown(P.defaultEvent({ date: '2028-02-29' }), '2028-02-28').days, 1, 'a leap day is a day');
  const list = P.rehearsalList({ ...e, date: '2027-03-08' }, '2027-03-05');
  eq(list.map(r => r.date), ['2027-03-01', '2027-03-04', '2027-03-06', '2027-03-08', '2027-03-09'], 'rehearsals sorted by date');
  eq(list.map(r => r.past), [true, true, false, false, false], 'marked past before today');
  eq(list[1].when, 'Thu, Mar 4, 3:30 PM', 'the date and time as the teacher reads it');
}

// ---- stage list and moveItem ----
{
  let e = build([
    { title: 'Opening', group: 'Band', performers: names(30), needs: { chairs: 30, stands: 12 } },
    { title: 'Solo', soloists: ['Pat Lee'], setChange: 'Move the piano downstage', needs: { mics: 1 } },
    { title: 'Finale', group: 'Everyone', performers: names(60), needs: { chairs: 60, mics: 2 } }]);
  let list = P.stageList(e);
  eq(list.map(x => x.title), ['Opening', 'Solo', 'Finale'], 'the running order');
  eq(list.map(x => x.n), [1, 2, 3], 'numbered from 1');
  eq(list[0].on, 'Band; 30 performers', 'who is on: the group and how many');
  eq(list[1].on, 'soloist Pat Lee', 'a soloist');
  eq(list[1].setChange, 'Move the piano downstage', 'the set change');
  eq(list.map(x => x.needsText), ['30 chairs, 12 stands', '1 mic', '60 chairs, 2 mics'], 'what the crew sets out');
  eq(P.peakNeeds(e), { chairs: 60, stands: 12, mics: 2 }, 'the most of each at any one time');
  const id = e.items[2].id;
  e = P.moveItem(e, id, -1);
  eq(P.stageList(e).map(x => x.title), ['Opening', 'Finale', 'Solo'], 'the order after moveItem up one');
  eq(P.stageList(e).map(x => x.n), [1, 2, 3], 'renumbered');
  e = P.moveItem(e, id, -9);
  eq(P.stageList(e).map(x => x.title), ['Finale', 'Opening', 'Solo'], 'moved past the top it stops at the top');
  eq(P.moveItem(e, id, -1).items.map(i => i.title), ['Finale', 'Opening', 'Solo'], 'already first, stays');
  eq(P.moveItem(e, e.items[2].id, 5).items.map(i => i.title), ['Finale', 'Opening', 'Solo'], 'last stays last');
  eq(P.moveItem(e, 'nope', 1), null, 'an item that is not there is refused');
  const before = JSON.stringify(e);
  P.moveItem(e, id, 1); P.removeItem(e, id); P.updateItem(e, id, { title: 'x' });
  eq(JSON.stringify(e), before, 'nothing mutates what it was handed');
  eq(P.removeItem(e, id).items.map(i => i.title), ['Opening', 'Solo'], 'removeItem');
  const u = P.updateItem(e, id, { title: '  New   title ', needs: { mics: -4, chairs: '7' } });
  eq([u.items[0].title, u.items[0].needs], ['New title', { chairs: 7, stands: 0, mics: 0 }], 'updateItem cleans: whitespace collapsed, a negative need is 0, "7" is 7');
  ok(u.items[0].id === id, 'an update never changes the id');
  eq(P.addItem(P.defaultEvent(), { title: 'x' }).id, 'i1', 'ids start at i1');
  const e2 = P.removeItem(build([{ title: 'a' }, { title: 'b' }]), 'i1');
  eq(P.addItem(e2, { title: 'c' }).id, 'i1', 'a freed id is used again, never one that is in use');
  let full = P.defaultEvent();
  for (let i = 0; i < P.MAX_ITEMS; i++) full = P.addItem(full, { title: 't' + i }).event;
  eq(P.addItem(full, { title: 'one more' }), null, 'a program is capped');
}

// ---- nowNext ----
{
  const e = build([{ title: 'One', performers: ['Secret Name'] }, { title: 'Two' }, { title: 'Three' }]);
  eq(P.nowNext(e, -1), { index: -1, of: 3, now: '', next: 'One', done: false }, 'before the start: next is the first');
  eq(P.nowNext(e, 0).now + '|' + P.nowNext(e, 0).next, 'One|Two', 'item one, then two');
  eq(P.nowNext(e, 2), { index: 2, of: 3, now: 'Three', next: '', done: false }, 'the last has no next');
  eq(P.nowNext(e, 3).done, true, 'past the last is done');
  ok(!JSON.stringify([-1, 0, 1, 2, 3].map(i => P.nowNext(e, i))).includes('Secret'), 'no performer name in Now / Next');
  eq(P.nowNext(e, 99).index, 3, 'clamped');
}

// ---- names ----
{
  eq(P.programName({ name: 'Stone, Avery' }), 'Avery Stone', '"Last, First" is turned round');
  eq(P.programName({ name: 'Alexander Jones', preferred: 'AJ' }), 'AJ Jones', 'a preferred name takes the first name\'s place');
  eq(P.programName('Blake Rivers'), 'Blake Rivers', 'a plain name');
  eq(P.programName({ name: 'Cher' }), 'Cher', 'one word');
  eq(P.programName(null), '', 'nothing');
  eq(P.dateText('2027-03-02'), 'Tuesday, March 2, 2027', 'dateText');
  eq(P.dateText('2027-02-30'), '', 'a date that is not one');
  eq(P.timeText('00:05') + '|' + P.timeText('12:30') + '|' + P.timeText('19:00') + '|' + P.timeText('7pm'), '12:05 AM|12:30 PM|7:00 PM|', 'timeText');
}

// ---- normalize: junk ----
{
  const blank = P.emptyDoc();
  for (const junk of [null, undefined, 5, 'x', [], {}, { events: 5 }, { events: [] }, { v: 1, events: { '!!bad id!!': {} } }]) eq(P.normalize(junk), blank, `junk ${JSON.stringify(junk)} is the empty document`);
  const d = P.normalize({ v: 7, current: 'nope', events: { a: 'string', b: { title: 5, kind: 'ballet', date: '2027-13-40', time: '25:00', items: 'x', sections: [null, 4, { members: 'x' }], rehearsals: [{ date: 'bad', time: 'bad' }, 3], thanks: { a: 1 }, cover: [] } } });
  eq(Object.keys(d.events), ['b'], 'a non-object event is dropped');
  eq(d.current, 'b', 'a current that does not exist falls to the first event');
  const b = d.events.b;
  eq([b.title, b.kind, b.date, b.time, b.items, b.firstNames, b.cover], ['5', 'concert', '', '', [], false, { subtitle: '', note: '' }], 'wrong types become the defaults');
  eq(b.sections, [{ name: '', roster: '', members: [] }], 'a section that is not an object is dropped, one with junk members is empty');
  eq(b.rehearsals, [{ date: '', time: '', place: '', note: '' }], 'a rehearsal with a bad date and time is kept blank (the page lists only dated ones)');
  eq(b.thanks, '', 'a thanks that is an object is empty, never "[object Object]"');
  const long = P.normalize({ events: { e1: { title: 'T'.repeat(500), cover: { note: 'n'.repeat(5000) }, thanks: 't'.repeat(5000), items: Array.from({ length: 200 }, (_, i) => ({ title: 'x' + i, performers: names(400) })), sections: Array.from({ length: 40 }, () => ({ name: 's', members: names(900) })), rehearsals: Array.from({ length: 200 }, () => ({ date: '2027-03-01' })) } } }).events.e1;
  eq([long.title.length, long.cover.note.length, long.thanks.length, long.items.length, long.sections.length, long.rehearsals.length], [80, 400, 800, 80, 12, 60], 'every length is capped');
  eq([long.items[0].performers.length, long.sections[0].members.length], [250, 250], 'and so are the name lists');
  const dup = P.normalize({ events: { e1: { items: [{ id: 'i2', title: 'a' }, { title: 'b' }, { id: 'i2', title: 'c' }, { id: '<b>', title: 'd' }] } } }).events.e1.items;
  eq(dup.map(i => i.id), ['i2', 'i1', 'i3', 'i4'], 'duplicate and unsafe ids are replaced, the first i2 kept');
  const names2 = P.normalize({ events: { e1: { items: [{ title: 'x', performers: ['Ann', 'ann ', 'Bo', '', null, 4] }] } } }).events.e1.items[0].performers;
  eq(names2, ['Ann', 'Bo', '4'], 'a name listed twice (any case) once, blanks dropped');
  const ctl = P.normalize({ events: { e1: { title: 'A\u0000B\nC\t D', venue: '<img src=x onerror=alert(1)>' } } }).events.e1;
  eq(ctl.title, 'A B C D', 'control characters and line breaks in a title become spaces');
  eq(ctl.venue, '<img src=x onerror=alert(1)>', 'markup is kept as text (the page shows it with textContent)');
  // a good document is unchanged
  let good = build([{ title: 'Fanfare', by: 'A', arr: 'B', group: 'Band', performers: ['Ann Lee'], soloists: ['Bo Kim'], setChange: 'chairs', needs: { chairs: 3, stands: 2, mics: 1 } }], [{ name: 'Band', members: ['Ann Lee', 'Bo Kim'] }], { time: '19:00', venue: 'Gym', director: 'Ms. Reed', firstNames: true, thanks: 'Thank you.', kind: 'play' });
  good.rehearsals = [{ date: '2027-02-20', time: '15:30', place: 'Gym', note: 'dress' }];
  good.cover = { subtitle: 'Winter', note: 'Please silence phones.' };
  const doc = { v: 1, current: 'e1', events: { e1: good } };
  eq(P.normalize(doc), doc, 'a good document comes back unchanged');
  eq(P.normalize(P.normalize(doc)), P.normalize(doc), 'normalize twice is normalize once');
  // events
  let d2 = P.addEvent(P.emptyDoc(), { title: 'First' });
  d2 = P.addEvent(d2.doc, { title: 'Second', kind: 'play' });
  eq([d2.id, d2.doc.current, Object.keys(d2.doc.events)], ['e2', 'e2', ['e1', 'e2']], 'addEvent numbers events and makes the new one current');
  eq(P.removeEvent(d2.doc, 'e2').current, 'e1', 'removing the current event falls to another');
  eq(P.removeEvent(d2.doc, 'zz'), null, 'removing one that is not there is refused');
  eq(P.configure(P.defaultEvent(), { date: 'junk', kind: 'ballet', title: '  X  ' }).kind, 'concert', 'configure ignores a kind that does not exist');
}

console.log(`pp-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
