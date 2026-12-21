// smoke-classroom-library.mjs — the page of 154 Classroom Library & Checkout (wishlist WG27, AI-453), in Chromium.
//
//   node Tools/classroom-library/test/smoke-classroom-library.mjs   (npm run test:classroom-library)
//
// What it holds (every expectation is written here, from the fixtures and the calendar, never read back from the page):
//  - A FIRST VISIT STORES NOTHING; adding a book writes one `classroom-library` envelope and adds its title to `gvb-book-titles`
//    (the title field offers a seeded title and fills its author and genre; a title typed new is written there; equipment is not;
//    deleting an item never deletes a title from that list); no key of 033's, 016's or the roster's is ever written.
//  - CHECK OUT AND IN: the class, the student, the item; the due date starts at today + 14 for a book and + 1 for equipment and can
//    be changed; two copies of one title go to two students and the third request finds none on the shelf; check in says on time or
//    how late; a loan keeps the roster id; a student renamed in the roster hub is followed on the next visit; a name typed by hand
//    is kept as typed.
//  - OVERDUE: across a month end (due Jan 30 on Feb 3 is 4 days late), longest first, due today not listed; slips are 6 to a page:
//    7 students overdue are 2 pages, 6 are 1; Out now lists soonest due first.
//  - LABELS: 31 copies preview as 2 pages of labels (30 + 1) and every QR decodes (the vendored jsQR, in the page) to its copy's code;
//    a lost or retired copy gets none.
//  - SCAN: a typed code (what a USB scanner does) opens its copy and offers check in or a check out; a code that is not here is
//    said so; the camera libraries are not requested until the button is pressed and a machine with no camera is told so in words.
//  - YEAR-END: one block per class and one printed sheet per class (2 classes = 2 pages, one class on request = 1), the class picker,
//    names and items on the sheet.
//  - 016 IMPORT: a seeded inventory becomes equipment copies that keep their codes, the holder is not imported, a second press adds
//    nothing, and 016's key is byte-for-byte what it was.
//  - NO NETWORK: no fetch, XHR, beacon or WebSocket, nothing off site; no share link or Share button anywhere.
//  - TEXT IS TEXT: a title, a name and a note made of markup show as text and run nothing.
//  - TEXT INSIDE ITS CONTAINER at 1280x720, 1920x1080 and 1024x768 in every view, a 200-character title and an 80-character name
//    included; printed: every label, slip and sheet cell holds its text; 360 px wide: no sideways scroll in any view; axe finds
//    nothing serious in light and dark. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// Port 10612. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const JSQR = path.join(HERE, '..', '..', '..', '_shared', 'vendor', 'jsqr', 'jsqr.js');
const PORT = 10612;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/154-classroom-library.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];
const requests = [];

// ---- the rosters, the library, written here ----
const P3 = ['Avery Stone', 'Blake Rivers', 'Casey Lin', 'Dana Stone', 'Eli Park', 'Fern Ortiz', 'Gus Hall', 'Hana Seo'];
const P5 = ['Ivan Petrov', 'Jules Mora', 'Kira Bell'];
const ROSTERS = { 'Period 3': P3, 'Period 5': P5 };
const RECORDS = { version: 1, rosters: {
  'Period 3': { meta: {}, orphans: [], students: P3.map((name, i) => ({ id: 'a' + (i + 1), name })) },
  'Period 5': { meta: {}, orphans: [], students: P5.map((name, i) => ({ id: 'b' + (i + 1), name })) } } };
const TITLES = JSON.stringify({ v: 1, data: [{ title: 'Hatchet', author: 'Gary Paulsen', genre: 'Adventure' }, { title: 'Wonder', author: 'R. J. Palacio', genre: 'Realistic fiction' }] });
const TODAY = '2027-02-03';

const copy = (n, status = 'in', code = '') => ({ n, code: code || undefined, status, note: '' });
const mkItem = (id, kind, title, copies, extra = {}) => ({ id, kind, title, author: kind === 'book' ? (extra.author || '') : '', genre: kind === 'book' ? (extra.genre || '') : '', copies: Array.from({ length: copies }, (_, i) => ({ n: i + 1, code: `CL-${id}-${i + 1}`, status: 'in', note: '' })) });
const mkLoan = (id, itemId, c, who, out, due, back = '') => ({ id, itemId, copy: c, borrower: who, out, due, back });
const AVERY = { rid: 'a1', name: 'Avery Stone', roster: 'Period 3' }, BLAKE = { rid: 'a2', name: 'Blake Rivers', roster: 'Period 3' }, CASEY = { rid: 'a3', name: 'Casey Lin', roster: 'Period 3' };
const IVAN = { rid: 'b1', name: 'Ivan Petrov', roster: 'Period 5' }, JULES = { rid: 'b2', name: 'Jules Mora', roster: 'Period 5' };
const envelope = (items, loans = [], settings) => JSON.stringify({ v: 1, data: { v: 1, seq: 200, items, loans, settings: settings || { bookDays: 14, equipmentDays: 1 } } });
const markOut = (items, loans) => { loans.filter(l => !l.back).forEach(l => { const it = items.find(i => i.id === l.itemId); it.copies.find(c => c.n === l.copy).status = 'out'; }); return items; };

/** Hatchet x4, Holes x2, a charger x4; Hatchet 1 due Jan 30 (4 late on Feb 3), Hatchet 2 due Feb 3 (not late), Holes 1 due Jan 31 (3 late). */
function basicLib() {
  const items = [mkItem('i1', 'book', 'Hatchet', 4, { author: 'Gary Paulsen', genre: 'Adventure' }), mkItem('i2', 'book', 'Holes', 2, { author: 'Louis Sachar', genre: 'Mystery' }), mkItem('i3', 'equipment', 'Chromebook charger', 4)];
  const loans = [mkLoan('l1', 'i1', 1, AVERY, '2027-01-16', '2027-01-30'), mkLoan('l2', 'i1', 2, BLAKE, '2027-01-20', '2027-02-03'), mkLoan('l3', 'i2', 1, IVAN, '2027-01-17', '2027-01-31'),
    mkLoan('l4', 'i3', 1, CASEY, '2027-02-02', '2027-02-03'), mkLoan('l5', 'i3', 2, JULES, '2027-01-02', '2027-01-03')];
  return { items: markOut(items, loans), loans };
}
const LONG_TITLE = 'The Extraordinarily Long and Winding Adventures of a Very Patient Reader Who Never Once Finished a Chapter on Time and Wrote Everything Down in a Notebook Nobody Else Could Read, Volume 12'.slice(0, 200);
const LONG_NAME = 'Maximiliana Alexandra Wolfeschlegelsteinhausen-Bergerdorff van der Hoogenband-Smith'.slice(0, 80);
/** a full shelf: a 200-character title, an 80-character name, thirteen students overdue */
function fullLib() {
  const items = [mkItem('i1', 'book', 'Hatchet', 4, { author: 'Gary Paulsen', genre: 'Adventure' }), mkItem('i2', 'book', LONG_TITLE, 14, { author: 'An Author With A Rather Long Name Indeed Of Quite Some Length', genre: 'Historical fiction and other things' }), mkItem('i3', 'equipment', 'Chromebook charger (USB-C, 65 watt, with the long grey cable)', 4)];
  const loans = [];
  const names = [...P3, ...P5, LONG_NAME, 'Pat Visitor', 'Quinn Typed'];
  names.forEach((n, i) => loans.push(mkLoan('l' + (i + 1), 'i2', i + 1, { rid: i < 11 ? (i < 8 ? 'a' + (i + 1) : 'b' + (i - 7)) : '', name: n, roster: i < 8 ? 'Period 3' : i < 11 ? 'Period 5' : '' }, '2027-01-0' + ((i % 8) + 1), '2027-01-' + (10 + (i % 8)))));
  loans.push(mkLoan('l50', 'i1', 1, AVERY, '2027-01-16', '2027-01-30'));
  return { items: markOut(items, loans), loans };
}
function labelsLib(n) { return { items: [mkItem('i1', 'book', 'Ream of copy paper', n)], loans: [] }; }

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800, permissions: opts.permissions });
  const dialogs = [];
  page.__dialogs = dialogs;
  page.on('dialog', d => { dialogs.push(d.message()); if (page.__dismiss) d.dismiss(); else d.accept(); });
  page.on('console', m => { if (m.type() === 'error' && !/getUserMedia|NotFound|Permission/i.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('request', r => requests.push({ url: r.url(), type: r.resourceType(), method: r.method() }));
  await page.addInitScript(([dark, seed, store]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__net = 0;
    const f = window.fetch; window.fetch = function () { window.__net++; return f.apply(this, arguments); };
    const x = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function () { window.__net++; return x.apply(this, arguments); };
    if (navigator.sendBeacon) navigator.sendBeacon = function () { window.__net++; return true; };
    const W = window.WebSocket; window.WebSocket = function () { window.__net++; return new W(...arguments); };
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      Object.entries(seed).forEach(([k, v]) => localStorage.setItem(k, v));
      Object.entries(store || {}).forEach(([k, v]) => localStorage.setItem(k, v));
    }
  }, [!!opts.dark, opts.seed === false ? {} : { np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS), 'gvb-book-titles': TITLES, ...(opts.seedExtra || {}) }, opts.store || {}]);
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  if (opts.today !== false) await page.fill('#todayDate', opts.today || TODAY), await page.dispatchEvent('#todayDate', 'change');
  await settle(page, 150);
  return page;
}
const lib = l => ({ 'classroom-library': envelope(l.items, l.loans) });
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const doc = async page => { const s = (await stored(page))['classroom-library']; return s ? JSON.parse(s).data : null; };
const titles = async page => { const s = (await stored(page))['gvb-book-titles']; return s ? JSON.parse(s).data.map(t => t.title) : null; };
const note = page => page.textContent('#note');
const tab = (page, id) => page.click('#tab' + id);
const readPreview = (page, piece) => page.evaluate(piece => {
  const d = document.querySelector('dialog.pk-preview'), doc = d.querySelector('iframe').contentDocument;
  return { pages: Number(d.getAttribute('data-pk-pages')), pieces: doc.querySelectorAll(piece).length, text: doc.body.textContent.replace(/\s+/g, ' ') };
}, piece);
async function preview(page, id, piece) {
  await page.click('#' + id);
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await settle(page, 100);
  const r = await readPreview(page, piece);
  await page.keyboard.press('Escape');
  await settle(page, 100);
  return r;
}
const loanTexts = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel + ' > li.loan')].map(li => [...li.children].map(c => c.innerText.replace(/\s+/g, ' ').trim()).join(' | ')), sel);

// =====================================================================================================================
// 1. a first visit stores nothing; the title list; adding writes one key and the shared list
// =====================================================================================================================
{
  const page = await open({ today: false });
  eq(Object.keys(await stored(page)).sort(), ['crh_students_v1', 'gvb-book-titles', 'np_rosters'], '1: a first visit writes nothing (only what this test seeded is there)');
  eq(await page.evaluate(() => [document.title, document.querySelector('h1').textContent]), ['Classroom Library & Checkout', 'Classroom Library & Checkout'], '1: the title');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(await page.inputValue('#todayDate')), '1: today\'s date starts as a real date');
  eq(await page.evaluate(() => [...document.querySelectorAll('#titleList option')].map(o => o.value)), ['Hatchet', 'Wonder'], '1: the title field offers the titles 027, 033 and 049 already know');
  await page.fill('#addTitle', 'Hatchet'); await page.dispatchEvent('#addTitle', 'change');
  eq([await page.inputValue('#addAuthor'), await page.inputValue('#addGenre')], ['Gary Paulsen', 'Adventure'], '1: a known title fills the author and genre');
  await page.fill('#addCopies', '3'); await page.click('#addBtn'); await settle(page, 100);
  let d = await doc(page);
  eq([d.v, d.items.length, d.items[0].title, d.items[0].author, d.items[0].genre, d.items[0].copies.map(c => c.n + ':' + c.status)], [1, 1, 'Hatchet', 'Gary Paulsen', 'Adventure', ['1:in', '2:in', '3:in']], '1: the book is stored with three copies on the shelf');
  eq(d.settings, { bookDays: 14, equipmentDays: 1 }, '1: loan lengths 14 and 1');
  eq(await titles(page), ['Hatchet', 'Wonder'], '1: a title the list already knew is not added twice');
  await page.fill('#addTitle', 'The Giver'); await page.fill('#addAuthor', 'Lois Lowry'); await page.fill('#addGenre', 'Dystopian'); await page.click('#addBtn'); await settle(page, 100);
  eq(await titles(page), ['Hatchet', 'Wonder', 'The Giver'], '1: a title typed new is written to gvb-book-titles, and nothing already there is lost');
  const gv = JSON.parse((await stored(page))['gvb-book-titles']).data.find(t => t.title === 'The Giver');
  eq([gv.author, gv.genre], ['Lois Lowry', 'Dystopian'], '1: with its author and genre');
  await page.fill('#addTitle', 'hatchet'); await page.fill('#addCopies', '2'); await page.click('#addBtn'); await settle(page, 100);
  d = await doc(page);
  eq([d.items.length, d.items[0].copies.length], [2, 5], '1: the same title again gains two copies instead of a second entry');
  ok(/2 copies added to Hatchet/.test(await note(page)), '1: and says so');
  await page.check('#kindEquip');
  eq(await page.evaluate(() => [document.getElementById('authorBox').hidden, document.getElementById('genreBox').hidden, document.getElementById('addTitleL').textContent]), [true, true, 'Name'], '1: equipment has no author or genre');
  await page.fill('#addTitle', 'Document camera'); await page.click('#addBtn'); await settle(page, 100);
  d = await doc(page);
  eq([d.items.length, d.items[2].kind, d.items[2].copies.length], [3, 'equipment', 1], '1: equipment is its own kind');
  eq(await titles(page), ['Hatchet', 'Wonder', 'The Giver'], '1: equipment is not added to the book title list');
  await page.fill('#addTitle', '   '); await page.click('#addBtn');
  ok(/Type a title/.test(await note(page)), '1: a blank title is refused in words');
  // codes: every copy has its own
  const codes = d.items.flatMap(i => i.copies.map(c => c.code));
  eq([codes.length, new Set(codes).size], [7, 7], '1: seven copies, seven different codes');
  ok(codes.every(c => /^CL-i\d+-\d+$/.test(c)), '1: each is CL-<item>-<copy>');
  // retire, lose, restore, delete
  await page.fill('#findBox', 'hatchet'); await settle(page, 100);
  eq(await page.locator('#itemList > li.item').count(), 1, '1: the search narrows to one item');
  await page.click('button[data-act="lose"][data-copy="5"]'); await settle(page, 100);
  await page.click('button[data-act="retire"][data-copy="4"]'); await settle(page, 100);
  d = await doc(page);
  eq(d.items[0].copies.map(c => c.status), ['in', 'in', 'in', 'retired', 'lost'], '1: a copy marked lost and one retired');
  eq(await page.textContent('#labCount'), '5 labels on 1 sheet.', '1: only the copies on the shelf get a label (2 items, 3 + 1 + 1... lost and retired left out)');
  await page.click('button[data-act="restore"][data-copy="5"]'); await settle(page, 100);
  eq((await doc(page)).items[0].copies[4].status, 'in', '1: a lost copy can go back on the shelf');
  await page.click('button[data-act="delete"][data-item="i1"]'); await settle(page, 100);
  ok(page.__dialogs.some(m => /Delete "Hatchet"/.test(m)), '1: deleting asks first');
  d = await doc(page);
  eq(d.items.map(i => i.title), ['The Giver', 'Document camera'], '1: the item is gone');
  ok((await titles(page)).includes('Hatchet'), '1: its title is still in gvb-book-titles: nothing is ever deleted from that list');
  const keys = Object.keys(await stored(page)).sort();
  eq(keys, ['classroom-library', 'crh_students_v1', 'gvb-book-titles', 'np_rosters'], '1: no key of 033\'s, 016\'s or the roster\'s is written');
  await page.context().close();
}

// =====================================================================================================================
// 2. check out and in
// =====================================================================================================================
{
  const l = basicLib();
  const fresh = { items: [mkItem('i1', 'book', 'Hatchet', 2, { author: 'Gary Paulsen', genre: 'Adventure' }), mkItem('i3', 'equipment', 'Chromebook charger', 3)], loans: [] };
  const page = await open({ store: lib(fresh), today: '2027-01-04' });
  await tab(page, 'Desk');
  eq(await page.evaluate(() => [...document.getElementById('rosterSel').options].map(o => o.textContent)).then(a => a.filter(t => /Period/.test(t)).map(t => t.replace(/ \(\d+\)$/, ''))), ['Period 3', 'Period 5'], '2: the classes come from the roster');
  await page.selectOption('#rosterSel', 'Period 3');
  eq(await page.evaluate(() => [...document.getElementById('studentSel').options].map(o => o.textContent)), ['Choose a student', ...P3], '2: its students are listed');
  await page.selectOption('#itemSel', 'i1');
  eq(await page.inputValue('#dueDate'), '2027-01-18', '2: a book is due in 14 days');
  eq(await page.evaluate(() => [...document.getElementById('copySel').options].map(o => o.textContent)), ['First one on the shelf', 'Copy 1', 'Copy 2'], '2: the copies on the shelf');
  await page.click('#outBtn');
  ok(/Choose a student/.test(await note(page)), '2: no student, no checkout, said in words');
  eq((await doc(page)).loans.length, 0, '2: and nothing is stored');
  await page.selectOption('#studentSel', { label: 'Avery Stone' });
  await page.click('#outBtn'); await settle(page, 100);
  let d = await doc(page);
  eq([d.loans.length, d.loans[0].itemId, d.loans[0].copy, d.loans[0].borrower, d.loans[0].out, d.loans[0].due, d.loans[0].back], [1, 'i1', 1, { rid: 'a1', name: 'Avery Stone', roster: 'Period 3' }, '2027-01-04', '2027-01-18', ''], '2: copy 1 is out to Avery with her roster id, due Jan 18');
  eq(d.items[0].copies.map(c => c.status), ['out', 'in'], '2: copy 1 is out and copy 2 is in');
  ok(/Hatchet \(copy 1\) is out to Avery Stone, due Mon, Jan 18, 2027/.test(await note(page)), '2: the note says who and when');
  // the second copy to a second student
  await page.selectOption('#studentSel', { label: 'Blake Rivers' }); await page.selectOption('#itemSel', 'i1');
  await page.click('#outBtn'); await settle(page, 100);
  d = await doc(page);
  eq(d.loans.map(x => x.borrower.name + ':' + x.copy), ['Avery Stone:1', 'Blake Rivers:2'], '2: two copies of one title go to two students');
  eq(await page.evaluate(() => [...document.getElementById('itemSel').options].map(o => o.value)), ['', 'i3'], '2: with no copy left on the shelf, Hatchet is no longer offered');
  // equipment: a day, and a due date changed by hand
  await page.selectOption('#itemSel', 'i3');
  eq(await page.inputValue('#dueDate'), '2027-01-05', '2: equipment is due the next day');
  await page.fill('#dueDate', '2027-01-08'); await page.dispatchEvent('#dueDate', 'change');
  await page.selectOption('#copySel', '2');
  await page.fill('#typedName', 'Pat Visitor');
  await page.click('#outBtn'); await settle(page, 100);
  d = await doc(page);
  eq([d.loans[2].itemId, d.loans[2].copy, d.loans[2].borrower, d.loans[2].due], ['i3', 2, { rid: '', name: 'Pat Visitor', roster: '' }, '2027-01-08'], '2: a chosen copy and due date, and a name typed by hand kept as typed');
  await page.selectOption('#itemSel', 'i3'); await page.selectOption('#studentSel', { label: 'Casey Lin' });
  await page.fill('#dueDate', '2027-01-01'); await page.dispatchEvent('#dueDate', 'change');
  await page.click('#outBtn');
  ok(/due date cannot be before today/.test(await note(page)), '2: a due date before today is refused in words');
  eq((await doc(page)).loans.length, 3, '2: and nothing is stored');
  // check in: on time and late
  eq(await page.evaluate(() => [...document.getElementById('loanSel').options].map(o => o.textContent)), ['Choose a copy', 'Chromebook charger, copy 2: Pat Visitor (due Fri, Jan 8, 2027)', 'Hatchet, copy 1: Avery Stone (due Mon, Jan 18, 2027)', 'Hatchet, copy 2: Blake Rivers (due Mon, Jan 18, 2027)'], '2: the copies that are out, soonest due first');
  await page.fill('#todayDate', '2027-01-20'); await page.dispatchEvent('#todayDate', 'change');
  await page.selectOption('#loanSel', { label: 'Hatchet, copy 1: Avery Stone (due Mon, Jan 18, 2027)' });
  await page.click('#inBtn'); await settle(page, 100);
  ok(/Hatchet \(copy 1\) is back from Avery Stone, 2 days late\./.test(await note(page)), '2: check in says how late');
  d = await doc(page);
  eq([d.loans[0].back, d.items[0].copies[0].status], ['2027-01-20', 'in'], '2: the loan is closed and the copy is back on the shelf');
  await page.selectOption('#loanSel', { label: 'Chromebook charger, copy 2: Pat Visitor (due Fri, Jan 8, 2027)' });
  await page.click('#inBtn'); await settle(page, 100);
  ok(/12 days late/.test(await note(page)), '2: a typed name is checked in the same way (Jan 8 to Jan 20 = 12 days)');
  await page.click('#inBtn');
  ok(/Choose the copy that is coming back/.test(await note(page)), '2: nothing chosen, nothing checked in');
  // lost
  await page.selectOption('#loanSel', { label: 'Hatchet, copy 2: Blake Rivers (due Mon, Jan 18, 2027)' });
  await page.click('#lostBtn'); await settle(page, 100);
  ok(page.__dialogs.some(m => /Mark this copy lost/.test(m)), '2: marking lost asks first');
  d = await doc(page);
  eq([d.items[0].copies[1].status, d.loans[1].back], ['lost', '2027-01-20'], '2: the copy is lost and the loan closed');
  await page.context().close();
}

// =====================================================================================================================
// 3. rename followed; the roster id groups
// =====================================================================================================================
{
  const renamed = { ...RECORDS, rosters: { ...RECORDS.rosters, 'Period 3': { ...RECORDS.rosters['Period 3'], students: RECORDS.rosters['Period 3'].students.map(s => s.id === 'a1' ? { ...s, name: 'Avery Stone-Lee' } : s) } } };
  const names = P3.map(n => n === 'Avery Stone' ? 'Avery Stone-Lee' : n);
  const l = basicLib();
  const page = await open({ store: lib(l), seedExtra: { np_rosters: JSON.stringify({ ...ROSTERS, 'Period 3': names }), crh_students_v1: JSON.stringify(renamed) } });
  await tab(page, 'Out');
  const rows = await loanTexts(page, '#outList');
  ok(rows.some(r => r.includes('Avery Stone-Lee')) && !rows.some(r => /Avery Stone( |$)/.test(r.replace('Avery Stone-Lee', ''))), '3: a student renamed in the roster hub is shown under the new name');
  const d = await doc(page);
  eq(d.loans.find(x => x.id === 'l1').borrower.name, 'Avery Stone-Lee', '3: and the stored loan follows it');
  eq(d.loans.find(x => x.id === 'l5').borrower, JULES, '3: a student who was not renamed is untouched');
  await page.context().close();
}

// =====================================================================================================================
// 4. out now, overdue (across a month end), slips
// =====================================================================================================================
{
  const l = basicLib();
  const page = await open({ store: lib(l) });
  await tab(page, 'Out');
  const out = await loanTexts(page, '#outList');
  eq(out.length, 5, '4: five copies are out');
  eq(out.map(r => r.split(' | ')[1].replace(/Period.*|No class/, '').trim()), ['Jules Mora', 'Avery Stone', 'Ivan Petrov', 'Blake Rivers', 'Casey Lin'], '4: soonest due first (Jan 3, Jan 30, Jan 31, then Feb 3 by name)');
  ok(/5 copies out, 3 overdue/.test(await page.textContent('#outCount')), '4: five out, three overdue');
  await tab(page, 'Late');
  const late = await loanTexts(page, '#lateList');
  eq(late.map(r => r.split(' | ')[1].replace(/Period.*/, '').trim() + ' ' + (/(\d+) days? late/.exec(r) || [])[1]), ['Jules Mora 31', 'Avery Stone 4', 'Ivan Petrov 3'], '4: across a month end: Jan 30 is 4 days late on Feb 3, Jan 31 is 3, Jan 3 is 31; due today (Blake, Casey) is not listed');
  ok(/3 copies overdue, held by 3 students/.test(await page.textContent('#lateCount')), '4: the count');
  // one student, then change today: due today becomes late tomorrow
  await page.fill('#todayDate', '2027-02-04'); await page.dispatchEvent('#todayDate', 'change'); await settle(page, 100);
  eq((await loanTexts(page, '#lateList')).length, 5, '4: the next day, the copies due Feb 3 are late too');
  await page.fill('#todayDate', TODAY); await page.dispatchEvent('#todayDate', 'change');
  // check in from the list
  await page.click('#lateList button[data-loan="l1"]'); await settle(page, 100);
  eq((await loanTexts(page, '#lateList')).length, 2, '4: checking in from the overdue list takes it off');
  ok(/Hatchet \(copy 1\) is back from Avery Stone, 4 days late/.test(await note(page)), '4: and says so');
  await page.context().close();
}
{
  // slips: 7 students overdue = 2 pages, 6 = 1 page; the text
  const items = [mkItem('i1', 'book', 'Hatchet', 8, { author: 'Gary Paulsen' })];
  const loans = P3.slice(0, 7).map((n, i) => mkLoan('l' + (i + 1), 'i1', i + 1, { rid: 'a' + (i + 1), name: n, roster: 'Period 3' }, '2027-01-16', '2027-01-30'));
  const page = await open({ store: lib({ items: markOut(items, loans), loans }) });
  await tab(page, 'Late');
  let r = await preview(page, 'previewSlips', '.cl-slip');
  eq([r.pages, r.pieces], [2, 7], '4: seven students overdue: seven slips on 2 pages');
  ok(/Classroom library reminder/.test(r.text) && /“Hatchet” \(copy 1\) was due Sat, Jan 30, 2027 \(4 days late\)/.test(r.text) && /Avery Stone/.test(r.text), '4: a slip names the student, the book, the due date and the days late');
  await page.click('#lateList button[data-loan="l7"]'); await settle(page, 100);
  r = await preview(page, 'previewSlips', '.cl-slip');
  eq([r.pages, r.pieces], [1, 6], '4: six are one page');
  await page.click('#printSlips'); await settle(page, 100);
  eq(await page.evaluate(() => window.__printCalls), 1, '4: Print calls print once; Preview did not call it');
  await page.context().close();
}
{
  // a student with many overdue items: the slip lists five and says how many more
  const items = [mkItem('i1', 'book', 'Series', 8)];
  const loans = Array.from({ length: 8 }, (_, i) => mkLoan('l' + (i + 1), 'i1', i + 1, AVERY, '2027-01-02', '2027-01-16'));
  const page = await open({ store: lib({ items: markOut(items, loans), loans }) });
  await tab(page, 'Late');
  const r = await preview(page, 'previewSlips', '.cl-slip');
  eq([r.pages, r.pieces], [1, 1], '4: one student with eight overdue copies is one slip');
  ok(/and 3 more/.test(r.text), '4: it lists five and says "and 3 more"');
  await page.context().close();
}

// =====================================================================================================================
// 5. labels: 31 copies = 2 pages; every QR decodes to its code
// =====================================================================================================================
{
  const page = await open({ store: lib(labelsLib(31)) });
  eq(await page.textContent('#labCount'), '31 labels on 2 sheets.', '5: 31 copies are 31 labels on 2 sheets');
  let r = await preview(page, 'previewLabels', '.cl-label');
  eq([r.pages, r.pieces], [2, 31], '5: the preview is 2 pages with 31 labels');
  ok(/Ream of copy paper/.test(r.text) && /CL-i1-31/.test(r.text) && /copy 31/.test(r.text), '5: each label has the title, its copy number and its code in words');
  await page.context().close();
  const p30 = await open({ store: lib(labelsLib(30)) });
  r = await preview(p30, 'previewLabels', '.cl-label');
  eq([r.pages, r.pieces], [1, 30], '5: 30 labels are one page');
  await p30.context().close();
  // the QR codes decode
  const p3 = await open({ store: lib(labelsLib(5)) });
  await p3.click('#printLabels'); await settle(p3, 100);
  await p3.addScriptTag({ path: JSQR });
  const decoded = await p3.evaluate(() => [...document.querySelectorAll('#printArea .cl-label canvas')].map(cv => {
    const ctx = cv.getContext('2d'), img = ctx.getImageData(0, 0, cv.width, cv.height), r = window.jsQR(img.data, img.width, img.height);
    return r ? r.data : null;
  }));
  eq(decoded, ['CL-i1-1', 'CL-i1-2', 'CL-i1-3', 'CL-i1-4', 'CL-i1-5'], '5: every printed QR decodes, with the vendored jsQR, to its copy\'s code');
  eq(await p3.evaluate(() => window.__printCalls), 1, '5: Print Labels calls print once');
  await p3.context().close();
  // lost and retired copies get none
  const items = [mkItem('i1', 'book', 'Mixed', 4)]; items[0].copies[1].status = 'lost'; items[0].copies[2].status = 'retired';
  const p4 = await open({ store: lib({ items, loans: [] }) });
  eq(await p4.textContent('#labCount'), '2 labels on 1 sheet.', '5: a lost and a retired copy get no label');
  await p4.context().close();
  // no copies, no label buttons
  const p0 = await open();
  eq(await p0.evaluate(() => [document.getElementById('previewLabels').disabled, document.getElementById('printLabels').disabled]), [true, true], '5: with nothing in the library the label buttons are off');
  await p0.context().close();
}

// =====================================================================================================================
// 6. scan: a typed code, an unknown code, the camera is lazy
// =====================================================================================================================
{
  const l = basicLib();
  const page = await open({ store: lib(l) });
  await tab(page, 'Desk');
  const before = requests.length;
  ok(!requests.slice(0, before).some(r => /jsqr|qr-scan/.test(r.url)), '6: the camera libraries are not requested when the page opens');
  await page.fill('#scanText', ' cl-i1-1 '); await page.press('#scanText', 'Enter'); await settle(page, 100);
  let found = await page.textContent('#found');
  ok(/Hatchet, copy 1 by Gary Paulsen/.test(found) && /Out to Avery Stone \(Period 3\), due Sat, Jan 30, 2027/.test(found), '6: a typed code opens that copy and says who has it');
  eq(await page.evaluate(() => !!document.getElementById('foundIn')), true, '6: and offers a check in');
  await page.click('#foundIn'); await settle(page, 100);
  found = await page.textContent('#found');
  ok(/On the shelf/.test(found), '6: after the check in the panel says it is on the shelf');
  eq((await doc(page)).loans.find(x => x.id === 'l1').back, TODAY, '6: the loan is closed');
  await page.click('#foundOut'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('itemSel').value, document.getElementById('copySel').value]), ['i1', '1'], '6: "Set up a check out" chooses that item and copy');
  await page.fill('#scanText', 'CL-i9-1'); await page.press('#scanText', 'Enter');
  ok(/No copy in this library has the code/.test(await page.textContent('#found')) && /not in this library/.test(await note(page)), '6: a code that is not here is said so');
  await page.fill('#scanText', 'https://example.com/x'); await page.press('#scanText', 'Enter');
  ok(/No copy in this library/.test(await page.textContent('#found')), '6: a web address is not a code');
  await page.press('#scanText', 'Enter');
  ok(/Type or scan a code first/.test(await note(page)), '6: an empty scan is said so');
  // the camera
  await page.click('#scanCam');
  await page.waitForFunction(() => /camera could not be opened|could not be loaded/.test(document.getElementById('note').textContent), null, { timeout: 15000 });
  ok(requests.some(r => /vendor\/jsqr\/jsqr\.js/.test(r.url)) && requests.some(r => /_shared\/qr-scan\.js/.test(r.url)), '6: pressing the camera button loads jsQR and the scan wrapper');
  ok(/camera could not be opened/.test(await note(page)), '6: with no camera the teacher is told so in words and to type the code');
  eq(await page.evaluate(() => document.getElementById('scanBox').hidden), true, '6: and the camera box closes');
  await page.context().close();
}

// =====================================================================================================================
// 7. year-end: one block and one sheet per class
// =====================================================================================================================
{
  const l = basicLib();
  const page = await open({ store: lib(l) });
  await tab(page, 'Year');
  eq(await page.evaluate(() => [...document.getElementById('yearSel').options].map(o => o.textContent)), ['All classes', 'Period 3', 'Period 5'], '7: the class picker lists the classes that have something out');
  eq(await page.evaluate(() => [...document.querySelectorAll('#yearBody .group h3')].map(h => h.textContent)), ['Period 3 — 3 students', 'Period 5 — 2 students'], '7: a block per class');
  let r = await preview(page, 'previewYear', '.cl-sheet');
  eq([r.pages, r.pieces], [2, 2], '7: two classes are two sheets on 2 pages');
  ok(/Period 3/.test(r.text) && /Avery Stone/.test(r.text) && /Hatchet/.test(r.text) && /Chromebook charger/.test(r.text) && /Who still has what/.test(r.text), '7: the sheet has the class, the student and the item');
  await page.selectOption('#yearSel', 'Period 5');
  r = await preview(page, 'previewYear', '.cl-sheet');
  eq([r.pages, r.pieces], [1, 1], '7: one class on request is one sheet');
  ok(/Ivan Petrov/.test(r.text) && !/Avery Stone/.test(r.text), '7: and only that class\'s students');
  await page.click('#printYear'); await settle(page, 100);
  eq(await page.evaluate(() => window.__printCalls), 1, '7: Print calls print once');
  // a name typed by hand has its own block
  await page.context().close();
  const full = fullLib();
  const p2 = await open({ store: lib(full) });
  await tab(p2, 'Year');
  eq(await p2.evaluate(() => [...document.getElementById('yearSel').options].map(o => o.textContent)), ['All classes', 'Period 3', 'Period 5', 'No class (typed names)'], '7: names typed by hand are a block with no class');
  await p2.selectOption('#yearSel', { label: 'No class (typed names)' });
  eq(await p2.evaluate(() => [...document.querySelectorAll('#yearBody .group h3')].map(h => h.textContent)), ['No class (typed names) — 3 students'], '7: that block');
  await p2.context().close();
  const none = await open();
  await tab(none, 'Year');
  eq(await none.evaluate(() => [document.getElementById('previewYear').disabled, document.getElementById('printYear').disabled]), [true, true], '7: with nothing out the year-end buttons are off');
  await none.context().close();
}

// =====================================================================================================================
// 8. import equipment from the QR Code Generator (016): read once, read-only
// =====================================================================================================================
{
  const inv = JSON.stringify({ 'IPAD-001': { label: 'iPad', status: 'checked-out', assignedTo: 'Avery Secret', checkedOutAt: '2026-11-01' }, 'IPAD-002': { label: 'iPad', status: 'available' }, 'CAM-7': { label: 'Camera', status: 'available' } });
  const page = await open({ seedExtra: { 'qr-code-generator-inventory': inv } });
  await page.click('#importInv'); await settle(page, 100);
  const d = await doc(page);
  eq(d.items.map(i => i.title + ':' + i.kind + ':' + i.copies.map(c => c.code).join(',')), ['iPad:equipment:IPAD-001,IPAD-002', 'Camera:equipment:CAM-7'], '8: the codes become equipment copies and keep their own codes');
  ok(!JSON.stringify(d).includes('Avery Secret') && d.loans.length === 0, '8: who held one in 016 is not imported');
  ok(/3 codes brought in/.test(await note(page)), '8: the note says how many');
  eq((await stored(page))['qr-code-generator-inventory'], inv, '8: 016\'s key is byte for byte what it was');
  await page.click('#importInv'); await settle(page, 100);
  ok(/Nothing new/.test(await note(page)) && (await doc(page)).items.length === 2, '8: a second press adds nothing');
  await tab(page, 'Desk');
  await page.fill('#scanText', 'ipad-002'); await page.press('#scanText', 'Enter');
  ok(/iPad, copy 2/.test(await page.textContent('#found')), '8: the sticker 016 printed still finds its copy');
  await page.context().close();
  const none = await open();
  await none.click('#importInv');
  ok(/No equipment codes were found/.test(await note(none)) && (await doc(none)) === null, '8: with no 016 list the page says so and stores nothing');
  await none.context().close();
}

// =====================================================================================================================
// 9. no network, no share link; text is text
// =====================================================================================================================
{
  const evil = '<img src=x onerror="window.__pwn=1">';
  const items = [mkItem('i1', 'book', evil + ' Book', 2, { author: '<b>Bold</b> Author', genre: '<u>g</u>' })];
  const loans = [mkLoan('l1', 'i1', 1, { rid: '', name: '<script>window.__pwn=2</script>Kid', roster: '' }, '2027-01-16', '2027-01-30')];
  const page = await open({ store: lib({ items: markOut(items, loans), loans }) });
  for (const t of ['Catalog', 'Desk', 'Out', 'Late', 'Year']) { await tab(page, t); await settle(page, 60); }
  eq(await page.evaluate(() => [window.__pwn, document.querySelectorAll('main img, main u, main b, main script').length]), [undefined, 0], '9: a title, an author and a name made of markup show as text and run nothing');
  ok((await page.textContent('#yearBody')).includes('<script>'), '9: and the text is there, as typed');
  await tab(page, 'Late'); const r = await preview(page, 'previewSlips', '.cl-slip');
  eq(await page.evaluate(() => window.__pwn), undefined, '9: and in the preview');
  eq(r.pieces, 1, '9: one slip');
  await page.click('#tabCatalog'); await page.fill('#addTitle', '<i>x</i>'); await page.click('#addBtn');
  eq(await page.evaluate(() => document.querySelectorAll('#itemList i').length), 0, '9: a title just typed is text too');
  eq(await page.evaluate(() => window.__net), 0, '9: no fetch, XHR, beacon or WebSocket was made');
  eq(await page.evaluate(() => [...document.querySelectorAll('button, a')].filter(e => /share|send to|link/i.test(e.textContent)).map(e => e.textContent.trim())), [], '9: no share or send button');
  await page.context().close();
}
{
  const bad = requests.filter(r => !r.url.startsWith(BASE) || !['document', 'script', 'stylesheet', 'font', 'image', 'other', 'manifest'].includes(r.type) || r.method !== 'GET');
  eq(bad.map(r => r.method + ' ' + r.type + ' ' + r.url), [], '9: every request in this whole run is a GET for a page, script, stylesheet, font or image from this server');
}

// =====================================================================================================================
// 10. text inside its container: every view, three sizes
// =====================================================================================================================
/** Every text box is inside the box that holds it; no two text boxes of one row overlap; nothing makes the page scroll sideways. */
const MEASURE = () => {
  const out = [];
  const textRects = el => {
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const p = n.parentElement;
      if (p.closest('.sr, [hidden], script, style, option, datalist')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) if (b.width > 0 && b.height > 0) rects.push(b);
    }
    return rects;
  };
  const inside = (b, box) => b.left >= box.left - 1.5 && b.right <= box.right + 1.5 && b.top >= box.top - 1.5 && b.bottom <= box.bottom + 1.5;
  const holders = document.querySelectorAll('main button, main label, main h1, main h2, main h3, main p, main small, main .tag, main li.loan > span, main li.item .ttl, main li.item .meta, main .copies li > span, main li.none, main .count, main .hint, main legend');
  holders.forEach(el => {
    if (el.closest('[hidden]') || !el.getClientRects().length) return;
    const box = el.getBoundingClientRect(), card = el.closest('.card, .wrap') ? el.closest('.card, .wrap').getBoundingClientRect() : null;
    textRects(el).forEach(b => {
      if (!inside(b, box)) out.push('text outside its ' + el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 30) + '"');
      if (card && !inside(b, card)) out.push('text outside its card: ' + el.textContent.trim().slice(0, 30));
    });
  });
  document.querySelectorAll('main li.loan, main .copies li, main li.item .head').forEach(li => {
    if (li.closest('[hidden]')) return;
    const boxes = [...li.children].filter(c => c.getClientRects().length).map(c => ({ c, r: c.getBoundingClientRect() }));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r, b = boxes[j].r;
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('overlap in a row: ' + boxes[i].c.className + ' / ' + boxes[j].c.className);
    }
  });
  document.querySelectorAll('main button').forEach(c => { if (!c.closest('[hidden]') && c.getClientRects().length && c.scrollWidth > c.clientWidth + 1) out.push('a button clips its text: ' + c.textContent.trim().slice(0, 20)); });
  document.querySelectorAll('main .row, main .btnrow, main .seg, main .layout2, main .kinds').forEach(row => {
    if (row.closest('[hidden]')) return;
    const kids = [...row.children].filter(c => c.getClientRects().length).map(c => c.getBoundingClientRect());
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i], b = kids[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('overlap in ' + row.className);
    }
  });
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways (' + document.documentElement.scrollWidth + ' > ' + document.documentElement.clientWidth + ')');
  return out;
};
const VIEWS = ['Catalog', 'Desk', 'Out', 'Late', 'Year'];
async function prep(page, v) {
  await tab(page, v);
  if (v === 'Desk') {
    await page.selectOption('#rosterSel', 'Period 3'); await page.selectOption('#itemSel', 'i3');
    await page.fill('#scanText', 'CL-i2-3'); await page.press('#scanText', 'Enter');
  }
  await settle(page, 120);
}
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  for (const v of VIEWS) {
    const page = await open({ width: w, height: h, store: lib(fullLib()) });
    await prep(page, v);
    eq(await page.evaluate(MEASURE), [], `10: ${v} view at ${w}x${h}: every text box is inside its container, no two overlap, no sideways scroll`);
    await page.context().close();
  }
}
{
  // printed: a label, a slip and a year-end cell each hold their text; the pages in Chromium's own PDF
  const full = fullLib();
  const page = await open({ store: lib(full) });
  const pdfPages = async () => (await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g).length;
  await tab(page, 'Catalog'); await page.click('#printLabels'); await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  const lab = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .cl-label').forEach(card => {
      const box = card.getBoundingClientRect();
      card.querySelectorAll('.cl-lt p').forEach(el => { const r = document.createRange(); r.selectNodeContents(el); for (const b of r.getClientRects()) if (b.width > 0 && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5)) out.push('label text outside: ' + el.textContent.slice(0, 20)); });
      const t = card.querySelector('.cl-lt'); if (t.scrollHeight > t.clientHeight + 1 && t.getBoundingClientRect().bottom > box.bottom + 0.5) out.push('label text runs off the bottom');
      const cv = card.querySelector('canvas').getBoundingClientRect(); if (cv.bottom > box.bottom + 0.5 || cv.top < box.top - 0.5 || cv.right > box.right + 0.5) out.push('the QR is outside its label');
      if (Math.abs(box.height - 96) > 1) out.push('a label is not 1 in tall: ' + box.height);
    });
    return out;
  });
  eq(lab, [], '10: every printed label holds its title (a 200-character one included), copy and code, and its QR, inside 1 inch');
  eq(await pdfPages(), 1, '10: 22 labels are one page in Chromium\'s own PDF');
  await page.emulateMedia({ media: null });
  await tab(page, 'Late'); await page.click('#printSlips'); await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  const slipBad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .cl-slip').forEach(card => {
      const box = card.getBoundingClientRect();
      card.querySelectorAll('h2, p, li').forEach(el => { const r = document.createRange(); r.selectNodeContents(el); for (const b of r.getClientRects()) if (b.width > 0 && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)) out.push('slip text outside: ' + el.textContent.slice(0, 20)); });
      if (card.scrollHeight > card.clientHeight + 1) out.push('a slip is taller than its box');
    });
    return out;
  });
  eq(slipBad, [], '10: the printed slips: every line is inside its slip');
  ok((await pdfPages()) >= 1, '10: the slips make a PDF');
  await page.emulateMedia({ media: null });
  await tab(page, 'Year'); await page.click('#printYear'); await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  const sheetBad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .cl-table td, #printArea .cl-table th, #printArea h1, #printArea .cl-subh').forEach(el => {
      const box = el.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(el);
      for (const b of r.getClientRects()) if (b.width > 0 && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)) out.push('text outside ' + el.tagName + ' ' + el.textContent.slice(0, 20));
    });
    return out;
  });
  eq(sheetBad, [], '10: the printed year-end list: every cell holds its text');
  eq(await pdfPages(), 4, '10: three classes are four pages in Chromium\'s own PDF: Period 3 lists nine copies with 200-character titles and runs onto a second page, its header row repeated');
  await page.emulateMedia({ media: null });
  await page.context().close();
}

// =====================================================================================================================
// 11. 360 px wide: no sideways scroll, every view
// =====================================================================================================================
for (const v of VIEWS) {
  const page = await open({ width: 360, height: 740, store: lib(fullLib()) });
  await prep(page, v);
  eq(await page.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth]).then(r => r[0]), true, `11: 360 px, ${v}: the page does not scroll sideways`);
  eq(await page.evaluate(MEASURE), [], `11: 360 px, ${v}: every text box is inside its container`);
  await page.context().close();
}

// =====================================================================================================================
// 12. axe, light and dark, every view; every field labelled
// =====================================================================================================================
for (const dark of [false, true]) {
  for (const v of VIEWS) {
    const page = await open({ dark, store: lib(fullLib()) });
    await prep(page, v);
    eq((await a11yScan(page, { impact: 'serious' })).map(x => x.id + ' ' + x.nodes.join(' | ')), [], `12: axe finds nothing serious (${dark ? 'dark' : 'light'}, ${v})`);
    await page.context().close();
  }
}
{
  const page = await open({ store: lib(fullLib()) });
  const unlabelled = [];
  for (const v of VIEWS) {
    await tab(page, v);
    unlabelled.push(...await page.evaluate(() => [...document.querySelectorAll('main input, main select, main textarea')].filter(el => {
      if (el.closest('[hidden]') || el.type === 'file') return false;
      return !(el.labels && el.labels.length) && !el.getAttribute('aria-label');
    }).map(el => el.id || el.outerHTML.slice(0, 40))));
  }
  eq(unlabelled, [], '12: every field has a label');
  await page.context().close();
}

// =====================================================================================================================
// 13. another tab changes the key; the stored library is never rewritten by a visit
// =====================================================================================================================
{
  const l = basicLib();
  const page = await open({ store: lib(l) });
  const before = (await stored(page))['classroom-library'];
  await tab(page, 'Out'); await tab(page, 'Late'); await tab(page, 'Year'); await tab(page, 'Catalog');
  eq((await stored(page))['classroom-library'], before, '13: looking at every view writes nothing');
  // another tab writes a new loan: this page follows
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('classroom-library'));
    e.data.loans.push({ id: 'l99', itemId: 'i2', copy: 2, borrower: { rid: '', name: 'Zed Elsewhere', roster: '' }, out: '2027-02-01', due: '2027-02-15', back: '' });
    localStorage.setItem('classroom-library', JSON.stringify(e));
    window.dispatchEvent(new StorageEvent('storage', { key: 'classroom-library', newValue: localStorage.getItem('classroom-library') }));
  });
  await settle(page, 200);
  await tab(page, 'Out');
  ok((await page.textContent('#outList')).includes('Zed Elsewhere'), '13: a change made in another tab shows here');
  await page.context().close();
}

ok(problems.length === 0, '9: no console error or page error in the whole run: ' + problems.slice(0, 4).join(' || '));
console.log(`154 Classroom Library smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
