// smoke-loaned-book.mjs — 033's bulk entry starts a student on the book they have checked out of 154 Classroom Library & Checkout
// (wishlist WG27, AI-453), and changes nothing for a student with no loan.
//
//   node Tools/ssr-log-tracker/test/smoke-loaned-book.mjs   (npm run test:ssr-loaned-book; port 10613)
//
// Held here: with a seeded `classroom-library` (Avery has Holes out, found by the roster id under a new spelling of her name; Blake has a
// camera out; Casey's Hatchet came back; Dana has never borrowed), the bulk-entry grid's book column is Holes for Avery and empty for the rest;
// a student who has logged a book still defaults to the last one logged, whatever is on loan; with NO classroom-library key the grid is exactly
// what it was (every book field empty for students with no log); saving the grid writes `sslt_sections_v1` as before and never the
// `classroom-library` key (byte for byte what it was). All names and books are invented.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 10613;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NAMES = ['Avery Stone', 'Blake Rivers', 'Casey Lin', 'Dana Okoye', 'Eli Park'];
const section = { roster: NAMES, logs: { 'Eli Park': [{ id: 'e1', date: '2027-02-01', book: 'Wonder', pagesTo: 40, minutes: 15 }] }, finished: {}, genres: {}, weeklyGoalPages: 0, weeklyGoalMinutes: 0, rosterName: '',
  idNames: { a1: 'Avery Stone', a2: 'Blake Rivers', a3: 'Casey Lin' } };
const copy = (n, status) => ({ n, code: 'CL-x-' + n, status, note: '' });
const library = JSON.stringify({ v: 1, data: { v: 1, seq: 20, settings: { bookDays: 14, equipmentDays: 1 },
  items: [{ id: 'i1', kind: 'book', title: 'Holes', author: '', genre: '', copies: [copy(1, 'out')] }, { id: 'i2', kind: 'equipment', title: 'Camera', author: '', genre: '', copies: [copy(1, 'out')] },
    { id: 'i3', kind: 'book', title: 'Hatchet', author: '', genre: '', copies: [copy(1, 'in')] }, { id: 'i4', kind: 'book', title: 'The Giver', author: '', genre: '', copies: [copy(1, 'out')] }],
  loans: [
    // Avery: the loan names her by an older spelling; her id is what finds it
    { id: 'l1', itemId: 'i1', copy: 1, borrower: { rid: 'a1', name: 'Avery R. Stone', roster: 'Period 3' }, out: '2027-02-01', due: '2027-02-15', back: '' },
    { id: 'l2', itemId: 'i2', copy: 1, borrower: { rid: 'a2', name: 'Blake Rivers', roster: 'Period 3' }, out: '2027-02-01', due: '2027-02-02', back: '' },
    { id: 'l3', itemId: 'i3', copy: 1, borrower: { rid: 'a3', name: 'Casey Lin', roster: 'Period 3' }, out: '2027-01-01', due: '2027-01-15', back: '2027-01-10' },
    // Eli has logged Wonder, so Wonder stays his default whatever he has on loan
    { id: 'l4', itemId: 'i4', copy: 1, borrower: { rid: '', name: 'Eli Park', roster: '' }, out: '2027-02-02', due: '2027-02-16', back: '' }] } });

const server = await serve(PORT);
const browser = await launch();
const errors = [];
async function open(store) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  page.on('pageerror', e => errors.push(String(e)));
  await answers(page, { yes: false });
  await page.addInitScript(([sec, lib]) => {
    window.print = () => {};
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem('__seeded', '1');
    localStorage.setItem('sslt_sections_v1', JSON.stringify({ 'Period 3': sec }));
    localStorage.setItem('sslt_current_v1', 'Period 3');
    if (lib) localStorage.setItem('classroom-library', lib);
  }, [section, store]);
  await page.goto(BASE + '/Tools/033-ssr-log-tracker.html');
  await page.waitForSelector('#summaryTableBody tr');
  await settle(page, 150);
  await page.evaluate(() => { document.getElementById('bulkDetails').open = true; });
  await page.fill('#bulkDate', '2027-02-10'); await page.dispatchEvent('#bulkDate', 'change');
  await settle(page, 150);
  return page;
}
const grid = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#bulkTableBody tr')].map(tr => [tr.dataset.student, tr.querySelector('[data-f="book"]').value])));

{
  const page = await open(library);
  eq(await grid(page), { 'Avery Stone': 'Holes', 'Blake Rivers': '', 'Casey Lin': '', 'Dana Okoye': '', 'Eli Park': 'Wonder' },
    'the book column starts on the loaned title (Avery, found by her id); equipment, a returned loan and no loan leave it empty; a logged book still wins');
  // saving the grid with Avery's pages writes the log as before and never the library
  await page.fill('#bulkTableBody tr[data-student="Avery Stone"] [data-f="pages"]', '30');
  await page.click('#bulkSaveBtn'); await settle(page, 250);
  const after = await page.evaluate(() => ({ lib: localStorage.getItem('classroom-library'), sec: JSON.parse(localStorage.getItem('sslt_sections_v1'))['Period 3'] }));
  eq(after.lib, library, 'saving the grid leaves the classroom-library key byte for byte what it was');
  eq(after.sec.logs['Avery Stone'].map(e => e.book + ':' + e.pagesTo), ['Holes:30'], 'and the log has the loaned title');
  await page.context().close();
}
{
  const page = await open(null);
  eq(await grid(page), { 'Avery Stone': '', 'Blake Rivers': '', 'Casey Lin': '', 'Dana Okoye': '', 'Eli Park': 'Wonder' }, 'with no classroom-library key the grid is exactly what it was');
  eq(await page.evaluate(() => localStorage.getItem('classroom-library')), null, 'and 033 wrote no classroom-library key');
  await page.context().close();
}
{
  const page = await open('not json at all');
  eq(await grid(page), { 'Avery Stone': '', 'Blake Rivers': '', 'Casey Lin': '', 'Dana Okoye': '', 'Eli Park': 'Wonder' }, 'a classroom-library key that is junk changes nothing and breaks nothing');
  await page.context().close();
}
eq(errors, [], 'no page errors');
console.log(`${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
