// smoke-conference-scheduler.mjs — the page of 153 Conference Scheduler (wishlist WG26, AI-452), in Chromium.
//
//   node Tools/conference-scheduler/test/smoke-conference-scheduler.mjs   (npm run test:conference-scheduler)
//
// What it holds (every expectation is written here, from the roster and the times, never read back from the page):
//  - A FIRST VISIT STORES NOTHING: the start card shows, the app does not, and no key is written until "Start an evening", which
//    writes one `conference-scheduler` envelope with the twelve 15-minute slots 4:00 to 6:45 PM; no `conf-` key is ever written.
//  - SET UP: the date, room, title, times, meeting length and breaks change the slots (a break row is not a student's); a change
//    to the times that would take a booking away asks first, and Cancel leaves everything as it was.
//  - FAMILIES: choose a family, press an open slot (mouse, and Enter on the keyboard; the arrow keys walk the slots); a booked slot
//    then another moves or swaps; Clear, Block and Unblock; "Fill in order" gives the roster's order; a family typed by name; the
//    guardian and the language typed per slot are stored (the Spanish slip and the student snapshots: smoke-booked-snapshots.mjs).
//  - PRINT: the schedule for 12 slots is ONE page of 12 rows and the slips for 12 booked families are TWO pages of 12 slips
//    (6 to a page), 7 booked are 2 pages and 6 are 1; the slip's sentence is "Conference for <name> on <date> at <time>, room <room>.";
//    Print and Preview stay off when there is nothing to print; Preview does not call print().
//  - NIGHT VIEW: Done and a private note are stored and are there after a reload; "running late by N" shifts the times of the meetings
//    still to come, on screen only, and nothing stored changes; the late value is not kept across a reload.
//  - IMPORT (b): the .xlsx is built IN THE BROWSER from conference-signup/core.js exportSheets() itself, so the sign-up's own file is
//    what is read: three teachers listed with their counts, the teacher picked, the meetings placed by time under the roster's
//    spelling and id (a name that is not on the roster is booked as typed and offered for a pick), a file with no Meetings sheet
//    is refused with a plain message, a pasted table works, and the vendored xlsx library is not requested until the first import.
//  - NO NETWORK: every request the page makes in this whole run is a document, script, stylesheet, font or image from this server;
//    no fetch, XHR, beacon or WebSocket is ever made, nothing goes off site, conference-signup/ is never requested.
//  - TEXT IS TEXT: a name, a guardian and a note made of markup show as text and run nothing.
//  - TEXT INSIDE ITS CONTAINER at 1280x720, 1920x1080 and 1024x768 (plan and night view, a full evening, a name of 80 characters and a
//    long guardian): every text box is inside its button, label or row, no two boxes of a row overlap, no sideways scroll; printed:
//    every cell and slip holds its text. 360 px wide: no sideways scroll in either view with the import open. axe finds nothing
//    serious in light and dark. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// Port 10602. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { newState, adminBook, exportSheets } from '../../../conference-signup/core.js';

const PORT = 10602;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/153-conference-scheduler.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];
const requests = [];

// ---- the roster, the evening, written here ----
const NAMES = ['Avery Stone', 'Blake Rivers', 'Casey Lin', 'Dana Stone', 'Eli Park', 'Fern Ortiz', 'Gus Hall', 'Hana Seo', 'Ivan Petrov', 'Jules Mora', 'Kira Bell', 'Leo Cruz'];
const ID = i => 's' + (i + 1);
const ROSTERS = { 'Period 3': NAMES };
const RECORDS = { version: 1, rosters: { 'Period 3': { meta: {}, orphans: [], students: NAMES.map((name, i) => ({ id: ID(i), name })) } } };
const TIMES12 = ['4:00 PM', '4:15 PM', '4:30 PM', '4:45 PM', '5:00 PM', '5:15 PM', '5:30 PM', '5:45 PM', '6:00 PM', '6:15 PM', '6:30 PM', '6:45 PM'];
const slot24 = i => { const m = 16 * 60 + i * 15; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const blankSlot = i => ({ time: slot24(i), mins: 15, studentId: null, name: '', guardian: '', lang: 'en', status: 'open', note: '' });
const evening = (booked = 0, extra = {}) => ({
  title: 'Spring conferences', date: '2027-03-02', start: '16:00', end: '19:00', minutes: 15, breakEvery: 0, breakMinutes: 0, room: '12', roster: 'Period 3',
  slots: Array.from({ length: 12 }, (_, i) => i < booked ? { ...blankSlot(i), studentId: ID(i), name: NAMES[i], guardian: 'Guardian ' + (i + 1), status: 'booked' } : blankSlot(i)),
  ...extra,
});
const envelope = ev => JSON.stringify({ v: 1, data: { v: 1, current: 'e1', events: { e1: ev } } });

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  const dialogs = [];
  page.__dialogs = dialogs;
  page.on('dialog', d => { dialogs.push(d.message()); if (page.__dismiss) d.dismiss(); else d.accept(); });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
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
  }, [!!opts.dark, opts.seed === false ? {} : { np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS) }, opts.store || {}]);
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 150);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const doc = async page => { const s = (await stored(page))['conference-scheduler']; return s ? JSON.parse(s).data : null; };
const evOf = async page => { const d = await doc(page); return d && d.events[d.current]; };
const slotBtn = (page, i) => page.locator(`button.slot-btn[data-slot="${i}"]`);
const famBtn = (page, name) => page.locator('#famList button', { hasText: name });
const rows = page => page.evaluate(() => [...document.querySelectorAll('#slotList > li')].map(li => ({ time: (li.querySelector('.t') || li).textContent, text: (li.querySelector('.slot-btn') || li).textContent.replace(/^\S+ [AP]M: /, '').replace(/Done$/, '').trim() })));
const note = page => page.textContent('#note');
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

// =====================================================================================================================
// 1. a first visit stores nothing; Start writes one key; no conf- key ever
// =====================================================================================================================
{
  const page = await open();
  eq(await page.evaluate(() => [document.getElementById('startCard').hidden, document.getElementById('app').hidden]), [false, true], '1: the start card shows and the app does not');
  eq(Object.keys(await stored(page)).sort(), ['crh_students_v1', 'np_rosters'], '1: a first visit writes nothing (only the roster this test seeded is there)');
  await page.click('#startBtn');
  await settle(page, 150);
  const d = await doc(page);
  eq([d.v, d.current, Object.keys(d.events)], [1, 'e1', ['e1']], '1: Start writes one document with one evening');
  const e = d.events.e1;
  eq([e.title, e.start, e.end, e.minutes, e.slots.length, e.slots.map(s => s.time).join(' ')], ['Parent-teacher conferences', '16:00', '19:00', 15, 12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(slot24).join(' ')], '1: the default evening, 4:00 to 7:00 PM in 15-minute slots');
  ok(e.slots.every(s => s.status === 'open' && s.name === '' && s.studentId === null), '1: every slot is open and empty');
  eq((await rows(page)).map(r => r.time), TIMES12, '1: twelve rows, 4:00 PM to 6:45 PM');
  ok(!Object.keys(await stored(page)).some(k => /^conf-/.test(k)), '1: no conf- key');
  eq(await page.evaluate(() => [document.title, document.querySelector('h1').textContent]), ['Conference Scheduler', 'Conference Scheduler'], '1: the title');
  await page.context().close();
}

// =====================================================================================================================
// 2. set up the evening
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(0, { date: '', room: '', title: 'Parent-teacher conferences' })) } });
  await page.fill('#fTitle', 'Fall conferences'); await page.press('#fTitle', 'Tab');
  await page.fill('#fRoom', 'B-14'); await page.press('#fRoom', 'Tab');
  await page.fill('#fDate', '2026-10-13');
  await page.dispatchEvent('#fDate', 'change');
  await settle(page, 100);
  let e = await evOf(page);
  eq([e.title, e.room, e.date], ['Fall conferences', 'B-14', '2026-10-13'], '2: title, room and date are stored');
  ok((await page.textContent('#shape')).startsWith('12 meeting slots, 4:00 PM to 7:00 PM.'), '2: the shape line');
  await page.fill('#fMin', '20'); await page.dispatchEvent('#fMin', 'change'); await settle(page, 100);
  // 4:00 to 7:00 in 20 minutes: 9 meetings, the last at 6:40
  eq((await rows(page)).map(r => r.time), ['4:00 PM', '4:20 PM', '4:40 PM', '5:00 PM', '5:20 PM', '5:40 PM', '6:00 PM', '6:20 PM', '6:40 PM'], '2: 20-minute meetings make nine slots');
  await page.fill('#fMin', '15'); await page.dispatchEvent('#fMin', 'change');
  await page.fill('#fEvery', '4'); await page.dispatchEvent('#fEvery', 'change');
  await page.fill('#fBreak', '10'); await page.dispatchEvent('#fBreak', 'change'); await settle(page, 100);
  // worked out by hand: 4 meetings (4:00-5:00), break 5:00-5:10, 4 meetings to 6:10, break to 6:20, then 6:20 and 6:35
  eq((await rows(page)).map(r => r.time + ' ' + r.text), ['4:00 PM Open', '4:15 PM Open', '4:30 PM Open', '4:45 PM Open', '5:00 PM Break', '5:10 PM Open', '5:25 PM Open', '5:40 PM Open', '5:55 PM Open', '6:10 PM Break', '6:20 PM Open', '6:35 PM Open'], '2: a 10-minute break after every 4 meetings');
  eq(await page.evaluate(() => [...document.querySelectorAll('#slotList .slot-btn')].map(b => b.disabled).filter(Boolean).length), 2, '2: a break cannot be pressed');
  eq(await page.locator('#slotList li.is-break [data-act]').count(), 0, '2: and has no Clear or Block button');
  await page.fill('#fBreak', '0'); await page.dispatchEvent('#fBreak', 'change'); await settle(page, 100);
  eq((await rows(page)).length, 12, '2: no break length, no breaks');
  await page.fill('#fStart', '16:30'); await page.dispatchEvent('#fStart', 'change'); await settle(page, 100);
  eq([(await rows(page)).length, (await rows(page))[0].time], [10, '4:30 PM'], '2: a later start drops two slots');
  await page.fill('#fEnd', '16:30'); await page.dispatchEvent('#fEnd', 'change'); await settle(page, 100);
  eq([(await rows(page)).length, await page.locator('#slotList li').count(), (await page.textContent('#slotList')).includes('No slots')], [1, 1, true], '2: an end that is not after the start leaves no slots, and says so');
  eq([await page.isDisabled('#printSched'), await page.isDisabled('#previewSched'), await page.isDisabled('#printSlips'), await page.isDisabled('#previewSlips')], [true, true, true, true], '2: with nothing to print, Print and Preview are off');
  await page.context().close();
}
// a change to the times that would take a booking away asks first
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(4)) } });
  page.__dismiss = true;
  await page.fill('#fStart', '16:30'); await page.dispatchEvent('#fStart', 'change'); await settle(page, 150);
  ok(page.__dialogs.length === 1 && /removes 2 booked slots/.test(page.__dialogs[0]) && /4:00 PM Avery Stone/.test(page.__dialogs[0]) && /4:15 PM Blake Rivers/.test(page.__dialogs[0]), '2: it asks, naming the two bookings it would remove (' + page.__dialogs[0] + ')');
  let e = await evOf(page);
  eq([e.start, e.slots.length, e.slots[0].name], ['16:00', 12, 'Avery Stone'], '2: Cancel leaves the evening as it was');
  eq(await page.inputValue('#fStart'), '16:00', '2: and puts the field back');
  page.__dismiss = false;
  await page.fill('#fStart', '16:30'); await page.dispatchEvent('#fStart', 'change'); await settle(page, 150);
  e = await evOf(page);
  eq([e.start, e.slots.length, e.slots[0].time, e.slots[0].name, e.slots[1].name], ['16:30', 10, '16:30', 'Casey Lin', 'Dana Stone'], '2: OK drops them; the others keep their bookings and times');
  ok(/2 bookings removed/.test(await note(page)), '2: and says so');
  await page.context().close();
}

// =====================================================================================================================
// 3. families into slots
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(0, { roster: '' })) } });
  await page.selectOption('#rosterSel', 'Period 3'); await settle(page, 100);
  eq((await evOf(page)).roster, 'Period 3', '3: the roster is remembered on the evening');
  eq(await page.locator('#famList button').allTextContents(), NAMES, '3: twelve families listed, in the roster\'s order');
  eq(await page.textContent('#famCount'), '0 of 12 slots booked', '3: the count');
  // press an open slot with nothing chosen
  await slotBtn(page, 2).click();
  ok(/Choose a family from the list first/.test(await note(page)), '3: pressing an open slot with nobody chosen says what to do');
  // choose, then place
  await famBtn(page, 'Casey Lin').click();
  eq(await famBtn(page, 'Casey Lin').getAttribute('aria-pressed'), 'true', '3: a chosen family is pressed');
  await slotBtn(page, 2).click(); await settle(page, 100);
  let e = await evOf(page);
  eq([e.slots[2].name, e.slots[2].studentId, e.slots[2].status, e.slots[2].time], ['Casey Lin', 's3', 'booked', '16:30'], '3: the family is in the slot, with the roster id');
  eq(await page.locator('#famList button').count(), 11, '3: and is no longer in the list');
  ok(/Casey Lin is at 4:30 PM/.test(await note(page)), '3: and the page says so');
  eq(await page.textContent('#famCount'), '1 of 12 slots booked', '3: the count follows');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-fk')), 's:2', '3: the focus stays on the slot just pressed');
  // an occupied slot is refused
  await famBtn(page, 'Avery Stone').click();
  await slotBtn(page, 2).click();
  ok(/slot is taken/.test(await note(page)), '3: an occupied slot is refused');
  // keyboard: Enter on a family, arrows between slots, Enter on a slot
  await famBtn(page, 'Avery Stone').click();      // un-choose
  await famBtn(page, 'Blake Rivers').focus();
  await page.keyboard.press('Enter');
  await page.locator('button.slot-btn[data-slot="0"]').focus();
  await page.keyboard.press('ArrowDown');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-fk')), 's:1', '3: ArrowDown moves to the next slot');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await settle(page, 100);
  e = await evOf(page);
  eq(e.slots[0].name, 'Blake Rivers', '3: Enter chose Blake and Enter on 4:00 PM placed him there');
  // the arrows skip a break and a booked slot is still a stop
  // move: a booked slot then an open slot
  await slotBtn(page, 0).click();
  eq(await slotBtn(page, 0).getAttribute('aria-pressed'), 'true', '3: a booked slot can be chosen');
  await slotBtn(page, 5).click(); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[0].status, e.slots[0].name, e.slots[5].name, e.slots[5].studentId, e.slots[5].time], ['open', '', 'Blake Rivers', 's2', '17:15'], '3: Blake moved from 4:00 PM to 5:15 PM');
  // swap: two booked slots
  await slotBtn(page, 2).click(); await slotBtn(page, 5).click(); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[2].name, e.slots[5].name], ['Blake Rivers', 'Casey Lin'], '3: two booked slots trade places');
  ok(/traded places/.test(await note(page)), '3: and the page says so');
  // let go
  await slotBtn(page, 2).click(); await slotBtn(page, 2).click();
  eq(await slotBtn(page, 2).getAttribute('aria-pressed'), 'false', '3: pressing the chosen slot again lets go');
  // guardian and language
  await page.fill('input[aria-label="Guardian for 4:30 PM"]', '  Sam   Rivers '); await page.press('input[aria-label="Guardian for 4:30 PM"]', 'Tab');
  await page.selectOption('select[aria-label="Language for 4:30 PM"]', 'es');
  e = await evOf(page);
  eq([e.slots[2].guardian, e.slots[2].lang], ['Sam Rivers', 'es'], '3: the guardian and the language typed on a slot are stored');
  // Clear / Block / Unblock
  await page.click('[data-act="clear"][data-slot="2"]'); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[2].status, e.slots[2].name, e.slots[2].guardian, e.slots[2].lang, e.slots[2].studentId], ['open', '', '', 'en', null], '3: Clear empties the slot, guardian and language too');
  eq(await page.locator('#famList button').count(), 11, '3: the cleared family is back in the list');
  await page.click('[data-act="block"][data-slot="3"]'); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[3].status, (await rows(page))[3].text, await slotBtn(page, 3).isDisabled()], ['blocked', 'Blocked', true], '3: Block keeps a slot free; it cannot be pressed');
  await page.click('[data-act="unblock"][data-slot="3"]'); await settle(page, 100);
  eq((await evOf(page)).slots[3].status, 'open', '3: Unblock opens it again');
  // a family typed by name
  await page.fill('#extraName', '  Zed   Unlisted '); await page.press('#extraName', 'Enter'); await settle(page, 100);
  eq(await page.locator('#famList button').last().textContent(), 'Zed Unlisted', '3: a family typed by name joins the list');
  await page.fill('#extraName', 'zed unlisted'); await page.click('#extraBtn');
  ok(/already here/.test(await note(page)), '3: the same name again is refused');
  await famBtn(page, 'Zed Unlisted').click(); await slotBtn(page, 0).click(); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[0].name, e.slots[0].studentId], ['Zed Unlisted', null], '3: and is booked with no id');
  // Fill in order: the remaining families, roster order, into the open slots earliest first
  await page.click('#fillBtn'); await settle(page, 100);
  e = await evOf(page);
  // taken now: 0 Zed, 5 Casey; open: 1,2,3,4,6,7,8,9,10,11 = ten slots; unbooked (roster order, without Casey and Zed): Avery, Blake, Dana, Eli, Fern, Gus, Hana, Ivan, Jules, Kira, Leo = 11
  eq(e.slots.map(s => s.name), ['Zed Unlisted', 'Avery Stone', 'Blake Rivers', 'Dana Stone', 'Eli Park', 'Casey Lin', 'Fern Ortiz', 'Gus Hall', 'Hana Seo', 'Ivan Petrov', 'Jules Mora', 'Kira Bell'], '3: Fill in order puts the unbooked families in the roster\'s order into the open slots');
  ok(/10 families placed in order; 1 still without a slot/.test(await note(page)), '3: and says one is left (' + await note(page) + ')');
  eq(await page.locator('#famList button').allTextContents(), ['Leo Cruz'], '3: the one left stays in the list');
  eq(await page.isDisabled('#fillBtn'), true, '3: Fill in order is off when no slot is open');
  await page.context().close();
}

// =====================================================================================================================
// 4. print: the schedule and the slips
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(12)) } });
  const sched = await preview(page, 'previewSched', '.csch-table tbody tr');
  eq([sched.pages, sched.pieces], [1, 12], '4: the schedule for 12 slots is one page of 12 rows');
  ok(NAMES.every(n => sched.text.includes(n)) && sched.text.includes('Spring conferences') && sched.text.includes('Tuesday, March 2, 2027') && sched.text.includes('Room 12') && sched.text.includes('Guardian 7'), '4: with every student, the title, the date, the room and the guardians');
  ok(TIMES12.every(t => sched.text.includes(t)), '4: and every time');
  const slips = await preview(page, 'previewSlips', '.csch-slip');
  eq([slips.pages, slips.pieces], [2, 12], '4: the slips for 12 booked families are two pages of 12 slips');
  ok(slips.text.includes('Conference for Avery Stone on Tuesday, March 2, 2027, at 4:00 PM, room 12.') && slips.text.includes('Conference for Leo Cruz on Tuesday, March 2, 2027, at 6:45 PM, room 12.'), '4: the slip says "Conference for <student> on <date> at <time>, room <room>."');
  ok(slips.text.includes('Guardian: Guardian 1') && slips.text.includes('Parent-teacher conference'), '4: with the guardian and a heading');
  eq(await page.evaluate(() => window.__printCalls), 0, '4: Preview did not print');
  // each slip in the live sheet is a card, six to a page
  eq(await page.evaluate(() => [document.querySelectorAll('#printArea .pk-cards').length, document.querySelectorAll('#printArea .csch-slip').length, document.getElementById('printArea').getAttribute('data-print')]), [2, 12, 'slips'], '4: two pages of cards in the live sheet');
  await page.click('#printSched'); await settle(page, 100);
  eq(await page.evaluate(() => [window.__printCalls, document.getElementById('printArea').getAttribute('data-print'), document.querySelectorAll('#printArea .csch-table tbody tr').length]), [1, 'schedule', 12], '4: Print schedule prints the schedule once');
  await page.click('#printSlips'); await settle(page, 100);
  eq(await page.evaluate(() => [window.__printCalls, document.getElementById('printArea').getAttribute('data-print')]), [2, 'slips'], '4: Print slips prints the slips');
  // the preview's own Print
  await page.click('#previewSlips'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]'); await page.click('.pk-preview-print'); await settle(page, 100);
  eq([await page.evaluate(() => window.__printCalls), await page.locator('dialog.pk-preview').count()], [3, 0], '4: the preview\'s Print closes it and prints once');
  await page.context().close();
}
for (const [n, pages] of [[7, 2], [6, 1], [1, 1]]) {
  const page = await open({ store: { 'conference-scheduler': envelope(evening(n)) } });
  const p = await preview(page, 'previewSlips', '.csch-slip');
  eq([p.pages, p.pieces], [pages, n], `4: ${n} booked families make ${pages} page${pages > 1 ? 's' : ''} of slips`);
  await page.context().close();
}
{
  // a done meeting still gets a slip; an open slot does not; a Spanish slot has the English slip and the Spanish one; no date or room leaves them out
  const ev = evening(3, { date: '', room: '' });
  ev.slots[1].status = 'done'; ev.slots[2].lang = 'es';
  const page = await open({ store: { 'conference-scheduler': envelope(ev) } });
  const p = await preview(page, 'previewSlips', '.csch-slip');
  ok(p.pieces === 4 && p.text.includes('Confirmación de nuestra reunión sobre Casey Lin') && p.text.includes('Conference for Avery Stone at 4:00 PM.') && p.text.includes('Conference for Casey Lin at 4:30 PM.') && !/ on | room /.test(p.text.replace(/Parent-teacher conference|Conference for/g, '')), '4: no date and no room: both left out; a Spanish slot gets the English slip and the Spanish one');
  await preview(page, 'previewSched', '.csch-table tbody tr');
  eq(await page.evaluate(() => [document.querySelector('#printArea .csch-sub').textContent, document.querySelectorAll('#printArea .csch-table tbody tr').length]), ['15-minute meetings', 12], '4: the schedule has no Room or date in its line when there is none, and still twelve rows');
  await page.context().close();
}
{
  // breaks print as break rows, not as students
  const ev = evening(0); ev.breakEvery = 4; ev.breakMinutes = 10; ev.slots = [];
  const times = [['16:00', 15], ['16:15', 15], ['16:30', 15], ['16:45', 15], ['17:00', 10, 1], ['17:10', 15]];
  ev.slots = times.map(([t, m, b]) => ({ time: t, mins: m, studentId: null, name: b ? '' : 'X' + t, guardian: '', lang: 'en', status: b ? 'blocked' : 'booked', note: '', ...(b ? { brk: true } : {}) }));
  const page = await open({ store: { 'conference-scheduler': envelope(ev) } });
  const s = await preview(page, 'previewSched', '.csch-table tbody tr');
  eq([s.pieces, await page.evaluate(() => [...document.querySelectorAll('#printArea tr.csch-brk')].map(r => r.textContent))], [6, ['5:00 PMBreak']], '4: a break prints as a Break row');
  const l = await preview(page, 'previewSlips', '.csch-slip');
  eq(l.pieces, 5, '4: and gets no slip');
  await page.context().close();
}

// =====================================================================================================================
// 5. the night
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(4)) } });
  await page.click('#viewNight'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('planView').hidden, document.getElementById('nightView').hidden]), [true, false], '5: the night view replaces the plan');
  eq(await page.locator('#nightList > li').count(), 4, '5: one row per booked meeting (open slots are not listed)');
  eq(await page.textContent('#nightCount'), '0 of 4 meetings done', '5: the count');
  eq(await page.evaluate(() => [...document.querySelectorAll('#nightList .tag')].map(t => t.textContent)), ['Next up'], '5: the first meeting is marked Next up');
  await page.check('input[data-fk="d:0"]'); await settle(page, 100);
  let e = await evOf(page);
  eq([e.slots[0].status, e.slots[1].status], ['done', 'booked'], '5: Done is stored');
  eq(await page.textContent('#nightCount'), '1 of 4 meetings done', '5: the count follows');
  eq(await page.evaluate(() => document.querySelector('#nightList .is-next .nm').textContent.replace('Next up', '').replace(/Guardian \d+/, '')), 'Blake Rivers', '5: Next up moves to the next meeting');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-fk')), 'd:0', '5: and the focus stays on the box just ticked');
  await page.fill('textarea[aria-label="Private note for Blake Rivers at 4:15 PM"]', 'Wants the science fair form'); await page.press('textarea[aria-label="Private note for Blake Rivers at 4:15 PM"]', 'Tab');
  eq((await evOf(page)).slots[1].note, 'Wants the science fair form', '5: a note is stored');
  // running late by 10: the done meeting stays, the rest move by 10; the stored times do not
  await page.fill('#lateN', '10'); await page.dispatchEvent('#lateN', 'change'); await settle(page, 100);
  const shown = await page.evaluate(() => [...document.querySelectorAll('#nightList > li .t')].map(t => t.firstChild.textContent));
  eq(shown, ['4:00 PM', '4:25 PM', '4:40 PM', '4:55 PM'], '5: running 10 late moves the three meetings still to come by 10 minutes, and not the one done');
  ok((await page.textContent('#nightList')).includes('(was 4:15 PM)'), '5: and shows the time it was');
  eq((await evOf(page)).slots.slice(0, 4).map(s => s.time), ['16:00', '16:15', '16:30', '16:45'], '5: the stored times did not move');
  await page.click('#latePlus'); await settle(page, 50);
  eq(await page.inputValue('#lateN'), '15', '5: 5 more');
  await page.click('#lateMinus'); await page.click('#lateMinus'); await page.click('#lateMinus'); await page.click('#lateMinus');
  eq(await page.inputValue('#lateN'), '0', '5: 5 less, never below nothing');
  await page.click('#lateZero'); await page.fill('#lateN', '9999'); await page.dispatchEvent('#lateN', 'change');
  eq(await page.inputValue('#lateN'), '120', '5: lateness is held at 120 minutes');
  await page.click('#lateZero');
  // unticking
  await page.uncheck('input[data-fk="d:0"]'); await settle(page, 100);
  eq((await evOf(page)).slots[0].status, 'booked', '5: Done can be unticked');
  await page.check('input[data-fk="d:0"]'); await settle(page, 100);
  // after a reload: done and the note are there, lateness is not
  await page.fill('#lateN', '20'); await page.dispatchEvent('#lateN', 'change');
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__ready === true); await settle(page, 150);
  await page.click('#viewNight'); await settle(page, 100);
  eq([await page.inputValue('textarea[aria-label="Private note for Blake Rivers at 4:15 PM"]'), await page.isChecked('input[data-fk="d:0"]'), await page.inputValue('#lateN')], ['Wants the science fair form', true, '0'], '5: after a reload the note and Done are kept and the lateness is not');
  // the plan view shows Done too
  await page.click('#viewPlan'); await settle(page, 100);
  eq((await rows(page))[0].text, 'Avery Stone', '5: the plan view still lists the meeting');
  ok((await page.textContent('button.slot-btn[data-slot="0"]')).includes('Done'), '5: and marks it Done');
  await page.context().close();
}

// =====================================================================================================================
// 6. import from the sign-up export (b)
// =====================================================================================================================
const TEACHERS = [{ name: 'Ms. Almer', subject: 'Science', grade: '6th & 7th' }, { name: 'Mr. Barrett', subject: 'ELA', grade: '8th' }, { name: 'Ms. Cavey', subject: 'Math', grade: '7th' }];
const signup = newState(TEACHERS, { open: true, date: 'Tuesday, March 2, 2027' });
let seedN = 11;
const rng = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
for (const [tid, time, student, parent] of [['t02', '5:15', 'Avery Stone', 'Pat Stone'], ['t02', '4:00', 'blake rivers', 'Sam Rivers'], ['t02', '6:30', 'Stone, Dana', 'Lee Fox'], ['t02', '4:45', 'Zed Unlisted', 'Zoe Unlisted'],
  ['t02', '5:45', 'Casey Lin', 'Jo Lin'], ['t02', '6:45', 'Eli Park', 'Kim Park'], ['t01', '4:30', 'Mia Chen', 'Wei Chen'], ['t03', '4:00', 'Sam Lee', 'Ann Lee']]) {
  const r = adminBook(signup, Date.UTC(2027, 1, 20, 18), { tid, time, student, parent }, rng);
  if (!r.body.ok) throw new Error('fixture: ' + JSON.stringify(r.body));
}
const SHEETS = exportSheets(signup, Date.UTC(2027, 1, 20, 18), 0);
const MEETINGS = SHEETS.find(s => s.name === 'Meetings').rows;
const CODES = MEETINGS.slice(1).map(r => r[6]);
/* The workbook is built in the browser with the page's own vendored SheetJS, from the sign-up's own sheets. */
async function xlsxBytes(page, sheets) {
  return page.evaluate(async sheets => {
    await new Promise((resolve, reject) => { const el = document.createElement('script'); el.src = '../_shared/vendor/xlsx/xlsx.full.min.js'; el.onload = resolve; el.onerror = reject; document.head.appendChild(el); });
    const wb = XLSX.utils.book_new();
    sheets.forEach(s => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name));
    return Array.from(new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' })));
  }, sheets);
}
{
  const builder = await open();
  const bytes = Uint8Array.from(await xlsxBytes(builder, SHEETS));
  const noMeet = Uint8Array.from(await xlsxBytes(builder, [SHEETS[0]]));
  await builder.context().close();

  requests.length = 0;
  const page = await open({ store: { 'conference-scheduler': envelope(evening(0, { date: '2027-03-02' })) } });
  eq(requests.filter(r => /xlsx/.test(r.url)).length, 0, '6: the xlsx library is not requested when the page opens');
  await page.setInputFiles('#impFile', { name: 'meetings.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(noMeet) });
  await page.waitForFunction(() => /no sheet named Meetings/.test(document.getElementById('impNote').textContent));
  ok(requests.filter(r => /xlsx\.full\.min\.js/.test(r.url)).length >= 1, '6: the library is loaded when the first file is chosen');
  eq(await page.evaluate(() => document.getElementById('impPick').hidden), true, '6: a file with no Meetings sheet is refused in plain words and places nothing');
  await page.setInputFiles('#impFile', { name: 'meetings.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(bytes) });
  await page.waitForFunction(() => !document.getElementById('impPick').hidden);
  eq(await page.locator('#impTeacher option').allTextContents(), ['Mr. Barrett (6 meetings)', 'Ms. Cavey (1 meeting)', 'Ms. Almer (1 meeting)'], '6: the three teachers in the file, with their counts');
  ok(/Read the Meetings sheet: 3 teachers/.test(await page.textContent('#impNote')), '6: the page says what it read');
  await page.selectOption('#impTeacher', 'Mr. Barrett');
  await page.click('#impPlace'); await settle(page, 150);
  let e = await evOf(page);
  eq(e.slots.map((s, i) => s.name ? i + ':' + s.name + ':' + s.studentId + ':' + s.guardian : '').filter(Boolean), [
    '0:Blake Rivers:s2:Sam Rivers', '3:Zed Unlisted:null:Zoe Unlisted', '5:Avery Stone:s1:Pat Stone', '7:Casey Lin:s3:Jo Lin', '10:Dana Stone:s4:Lee Fox', '11:Eli Park:s5:Kim Park'],
  '6: Mr. Barrett\'s six meetings are in the slots at their times, under the roster\'s spelling and id ("blake rivers" and "Stone, Dana" found)');
  ok(e.slots.every(s => s.status === (s.name ? 'booked' : 'open')), '6: booked, the rest open');
  ok(CODES.every(c => !JSON.stringify(e).includes(c)) && !Object.values(await stored(page)).some(v => CODES.some(c => v.includes(c))), '6: no confirmation code is stored anywhere');
  eq(await page.textContent('#impList li:not(.ask)'), '6 meetings placed for Mr. Barrett.', '6: the result says six placed');
  eq(await page.locator('#impList li.ask').count(), 1, '6: the one that is not on the roster is offered for a pick');
  ok((await page.textContent('#impList li.ask')).includes('4:45 PM: Zed Unlisted is not on the roster'), '6: naming the slot');
  await page.selectOption('#impList li.ask select', { label: 'Kira Bell' });
  await page.click('#impList li.ask button'); await settle(page, 150);
  e = await evOf(page);
  eq([e.slots[3].name, e.slots[3].studentId, e.slots[3].guardian], ['Kira Bell', 's11', 'Zoe Unlisted'], '6: picking a roster student re-links the booking and keeps the guardian');
  eq(await page.locator('#impList li.ask').count(), 0, '6: and the question goes');
  // a second run: every slot is taken
  await page.click('#impPlace'); await settle(page, 150);
  ok((await page.textContent('#impList')).includes('0 meetings placed') && (await page.textContent('#impList')).includes('that slot is taken'), '6: placing twice changes nothing and says why');
  eq((await evOf(page)).slots.filter(s => s.name).length, 6, '6: still six');
  // a meeting at a time this evening has no slot for
  await page.fill('#fStart', '16:30'); await page.dispatchEvent('#fStart', 'change'); await settle(page, 100);
  await page.selectOption('#impTeacher', 'Mr. Barrett'); await page.click('#impPlace'); await settle(page, 100);
  ok((await page.textContent('#impList')).includes('4:00 PM blake rivers: this evening has no slot at that time'), '6: a meeting with no slot at its time is listed');
  // paste: tab-separated, header row, extra columns in another order
  const pasted = 'Teacher\tTime (PM)\tStudent\tParent / guardian\nMs. Cavey\t4:00\tSam Lee\tAnn Lee\nMs. Cavey\t4:15\tFern Ortiz\tNell Ortiz';
  await page.fill('#fStart', '16:00'); await page.dispatchEvent('#fStart', 'change'); await settle(page, 100);
  await page.fill('#impPaste', pasted); await page.click('#impRead'); await settle(page, 100);
  eq(await page.locator('#impTeacher option').allTextContents(), ['Ms. Cavey (2 meetings)'], '6: a pasted table is read the same way');
  await page.click('#impPlace'); await settle(page, 100);
  e = await evOf(page);
  eq([e.slots[1].name, e.slots[1].studentId, e.slots[1].guardian], ['Fern Ortiz', 's6', 'Nell Ortiz'], '6: Fern Ortiz is at 4:15 PM (4:00 was taken by Blake)');
  await page.fill('#impPaste', 'not a table at all'); await page.click('#impRead'); await settle(page, 100);
  ok(/not the Meetings table/.test(await page.textContent('#impNote')) && (await page.evaluate(() => document.getElementById('impPick').hidden)), '6: a paste that is not the table is refused in plain words');
  await page.fill('#impPaste', ''); await page.click('#impRead');
  ok(/Paste the table first/.test(await page.textContent('#impNote')), '6: an empty paste says so');
  await page.context().close();
}

// =====================================================================================================================
// 7. nothing leaves the browser
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(12)) } });
  await page.click('#viewNight'); await page.click('#viewPlan');
  await page.click('#previewSched'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]'); await page.keyboard.press('Escape');
  await page.click('#printSlips'); await settle(page, 200);
  eq(await page.evaluate(() => window.__net), 0, '7: no fetch, XHR, beacon or WebSocket was made by the page');
  eq(page.__blocked, [], '7: nothing off this server was asked for');
  await page.context().close();
}
const allowedTypes = new Set(['document', 'script', 'stylesheet', 'font', 'image', 'manifest', 'other']);
ok(requests.length > 0 && requests.every(r => r.url.startsWith(BASE + '/') && r.method === 'GET' && allowedTypes.has(r.type)), '7: every request in this run was a GET of a page, script, style, font or image from this server (' + [...new Set(requests.filter(r => !(r.url.startsWith(BASE + '/') && r.method === 'GET' && allowedTypes.has(r.type))).map(r => r.type + ' ' + r.url))].join(', ') + ')');
ok(!requests.some(r => /conference-signup|conf-|workers\.dev|\/api\//.test(r.url)), '7: conference-signup/ was never requested');
ok(!requests.some(r => ['fetch', 'xhr', 'websocket', 'eventsource', 'ping'].includes(r.type)), '7: no fetch, xhr, websocket or ping request');

// =====================================================================================================================
// 8. text is text
// =====================================================================================================================
{
  const BAD = '<img src=x onerror="window.__pwn=1">';
  const ev = evening(2);
  ev.slots[0].name = BAD; ev.slots[0].guardian = '<b>bold</b>'; ev.slots[0].note = '<script>window.__pwn=2<\/script>'; ev.title = '<u>Title</u>'; ev.room = '<i>1</i>';
  const page = await open({ store: { 'conference-scheduler': envelope(ev) } });
  await page.fill('#extraName', '<svg onload="window.__pwn=3">'); await page.click('#extraBtn');
  await page.click('#viewNight'); await settle(page, 100);
  const bad = await page.evaluate(() => ({ pwn: window.__pwn, imgs: document.querySelectorAll('main img, #printArea img').length, u: document.querySelectorAll('main u, main b, main i, main svg').length }));
  eq(bad, { pwn: undefined, imgs: 0, u: 0 }, '8: markup in a name, guardian, note, title, room or typed family runs nothing and makes no elements');
  ok((await page.textContent('#nightList')).includes(BAD) && (await page.inputValue('textarea[aria-label^="Private note"]')).includes('<script>'), '8: it shows as the text it is');
  await page.click('#previewSlips'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
  eq(await page.evaluate(() => [window.__pwn, document.querySelector('dialog.pk-preview iframe').contentDocument.querySelectorAll('img, u, b, i').length]), [undefined, 0], '8: and in the preview');
  await page.context().close();
}

// =====================================================================================================================
// 9. junk in storage
// =====================================================================================================================
for (const [name, junk] of [['text', 'not json'], ['an array', '[1,2,3]'], ['a bare number', '42'], ['events of the wrong type', JSON.stringify({ v: 1, data: { v: 1, current: 'x', events: 'nope' } })],
  ['an event of junk', JSON.stringify({ v: 1, data: { v: 1, current: 'e1', events: { e1: { slots: [null, 5, { time: 'x' }], title: 7, minutes: 'abc' } } } })]]) {
  const page = await open({ store: { 'conference-scheduler': junk } });
  const state = await page.evaluate(() => [document.getElementById('startCard').hidden, document.getElementById('app').hidden]);
  ok(state[0] !== state[1], `9: ${name} in storage: the page opens (${state})`);
  await page.context().close();
}

// =====================================================================================================================
// 10. text inside its container, at three sizes, plan and night view; the printed sheets
// =====================================================================================================================
const LONG_NAME = 'Maximiliana Alexandra Wolfeschlegelsteinhausen-Bergerdorff van der Hoogenband-Smith'.slice(0, 80);
const LONG_G = 'Dr. Bartholomew Featherstonehaugh-Cholmondeley and Mrs. Ottoline Featherstonehaugh';
function fullEvening() {
  const ev = evening(12);
  ev.slots[3].name = LONG_NAME; ev.slots[3].guardian = LONG_G; ev.slots[3].note = 'A long note. '.repeat(20);
  ev.slots[5].status = 'done'; ev.slots[6].lang = 'es';
  ev.title = 'Spring conferences with a rather long title that goes on and on for the whole of the line'; ev.room = 'Room B-14, second floor';
  return ev;
}
/** Every text box is inside the box that holds it; no two text boxes of one row overlap; nothing makes the page scroll sideways. */
const MEASURE = () => {
  const out = [];
  const textRects = el => {
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const p = n.parentElement;
      if (p.closest('.sr, [hidden], script, style, option')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) if (b.width > 0 && b.height > 0) rects.push(b);
    }
    return rects;
  };
  const inside = (b, box) => b.left >= box.left - 1.5 && b.right <= box.right + 1.5 && b.top >= box.top - 1.5 && b.bottom <= box.bottom + 1.5;
  const holders = document.querySelectorAll('main button, main label, main h1, main h2, main h3, main p, main .t, main .nm, main small, main .tag, main li.slot, main li.none, main .count, main .shape, main .hint');
  holders.forEach(el => {
    if (el.closest('[hidden], details:not([open]) > :not(summary)') || !el.getClientRects().length) return;      // what a closed <details> holds is not drawn (smoke-booked-snapshots.mjs opens it)
    const box = el.getBoundingClientRect(), card = el.closest('.card, .wrap') ? el.closest('.card, .wrap').getBoundingClientRect() : null;
    textRects(el).forEach(b => {
      if (!inside(b, box)) out.push('text outside its ' + el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 30) + '"');
      if (card && !inside(b, card)) out.push('text outside its card: ' + el.textContent.trim().slice(0, 30));
    });
  });
  // the boxes of one row do not overlap
  document.querySelectorAll('main li.slot').forEach(li => {
    if (li.closest('[hidden]')) return;
    const boxes = [...li.children].filter(c => c.getClientRects().length).map(c => ({ c, r: c.getBoundingClientRect() }));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r, b = boxes[j].r;
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('overlap in a row: ' + boxes[i].c.className + ' / ' + boxes[j].c.className);
    }
    // a button's or input's own text is not clipped
    li.querySelectorAll('button, input[type="text"], select').forEach(c => { if (c.scrollWidth > c.clientWidth + 1 && c.tagName === 'BUTTON') out.push('a button clips its text: ' + c.textContent.trim().slice(0, 20)); });
  });
  document.querySelectorAll('main .row, main .btnrow, main .late, main .seg').forEach(row => {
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
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  for (const v of ['plan', 'night']) {
    const page = await open({ width: w, height: h, store: { 'conference-scheduler': envelope(fullEvening()) } });
    if (v === 'night') { await page.click('#viewNight'); await page.fill('#lateN', '15'); await page.dispatchEvent('#lateN', 'change'); }
    await settle(page, 150);
    eq(await page.evaluate(MEASURE), [], `10: ${v} view at ${w}x${h}: every text box is inside its container, no two overlap, no sideways scroll`);
    if (v === 'plan') {
      // with the import results showing, too
      await page.fill('#impPaste', 'Teacher\tTime\tStudent\tGuardian\nMr. Barrett\t4:00\tNo Such Student Here With A Long Name\tA guardian'); await page.click('#impRead');
      await page.selectOption('#impTeacher', 'Mr. Barrett');
      eq(await page.evaluate(MEASURE), [], `10: plan view at ${w}x${h} with the import open: still inside`);
    }
    await page.context().close();
  }
}
{
  // the printed sheets, in print media: each cell and slip holds its text, on every page
  const page = await open({ store: { 'conference-scheduler': envelope(fullEvening()) } });
  await page.click('#printSched'); await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  const sheet = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .csch-table td, #printArea .csch-table th, #printArea h1, #printArea .csch-sub').forEach(el => {
      const box = el.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(el);
      for (const b of r.getClientRects()) if (b.width > 0 && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)) out.push('text outside ' + el.tagName + ' ' + el.textContent.slice(0, 20));
    });
    return out;
  });
  eq(sheet, [], '10: the printed schedule: every cell holds its text (a name of 80 characters, a long guardian and a long title included)');
  await page.emulateMedia({ media: null });
  await page.click('#printSlips'); await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  const slipBad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .csch-slip').forEach(card => {
      const box = card.getBoundingClientRect();
      card.querySelectorAll('h2, p').forEach(el => { const r = document.createRange(); r.selectNodeContents(el); for (const b of r.getClientRects()) if (b.width > 0 && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)) out.push('slip text outside: ' + el.textContent.slice(0, 20)); });
      if (card.scrollHeight > card.clientHeight + 1) out.push('a slip is taller than its box');
    });
    return out;
  });
  eq(slipBad, [], '10: the printed slips: every line is inside its slip');
  await page.emulateMedia({ media: null });
  const pdf = await page.pdf({ preferCSSPageSize: true });
  eq((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 3, '10: the slips are three pages in Chromium\'s own PDF: twelve English ones and a Spanish one');
  await page.click('#printSched');
  const pdf2 = await page.pdf({ preferCSSPageSize: true });
  eq((pdf2.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1, '10: and the schedule is one page in Chromium\'s own PDF');
  await page.context().close();
}

// =====================================================================================================================
// 11. 360 px wide: no sideways scroll, either view, import open
// =====================================================================================================================
{
  for (const v of ['start', 'plan', 'night']) {
    const page = await open({ width: 360, height: 740, store: v === 'start' ? {} : { 'conference-scheduler': envelope(fullEvening()) } });
    if (v === 'night') { await page.click('#viewNight'); }
    if (v === 'plan') { await page.fill('#impPaste', 'Teacher\tTime\tStudent\tGuardian\nMr. Barrett\t4:00\tNo Such Student Here With A Long Name\tA guardian'); await page.click('#impRead'); await page.click('#impPlace'); }
    await settle(page, 150);
    eq(await page.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth]).then(r => r[0]), true, `11: 360 px, ${v}: the page does not scroll sideways`);
    if (v !== 'start') eq(await page.evaluate(MEASURE), [], `11: 360 px, ${v}: every text box is inside its container`);
    await page.context().close();
  }
}

// =====================================================================================================================
// 12. axe, light and dark, both views
// =====================================================================================================================
for (const dark of [false, true]) {
  for (const v of ['start', 'plan', 'night']) {
    const page = await open({ dark, store: v === 'start' ? {} : { 'conference-scheduler': envelope(fullEvening()) } });
    if (v === 'night') await page.click('#viewNight');
    if (v === 'plan') { await famBtn(page, 'x').count(); await slotBtn(page, 0).click(); await page.fill('#impPaste', 'Teacher\tTime\tStudent\tGuardian\nMr. Barrett\t4:00\tAvery Stone\tPat'); await page.click('#impRead'); }
    await settle(page, 150);
    eq((await a11yScan(page, { impact: 'serious' })).map(x => x.id + ' ' + x.nodes.join(' | ')), [], `12: axe finds nothing serious (${dark ? 'dark' : 'light'}, ${v})`);
    await page.context().close();
  }
}
{
  // the preview dialog itself is held by the preview-adopters suite; here, that the page has labelled controls for every field
  const page = await open({ store: { 'conference-scheduler': envelope(fullEvening()) } });
  const unlabelled = await page.evaluate(() => [...document.querySelectorAll('main input, main select, main textarea')].filter(el => {
    if (el.closest('[hidden]') || el.type === 'file') return false;
    return !(el.labels && el.labels.length) && !el.getAttribute('aria-label');
  }).map(el => el.id || el.outerHTML.slice(0, 40)));
  eq(unlabelled, [], '12: every field has a label');
  await page.context().close();
}

// =====================================================================================================================
// 13. several evenings; delete asks first
// =====================================================================================================================
{
  const page = await open({ store: { 'conference-scheduler': envelope(evening(3)) } });
  await page.click('#newEv'); await settle(page, 100);
  let d = await doc(page);
  eq([Object.keys(d.events), d.current], [['e1', 'e2'], 'e2'], '13: New evening adds a second and opens it');
  eq(await page.locator('#evSel option').count(), 2, '13: the switcher lists both');
  await page.selectOption('#evSel', 'e1'); await settle(page, 100);
  eq([(await doc(page)).current, (await rows(page))[0].text], ['e1', 'Avery Stone'], '13: switching shows the first evening\'s bookings');
  page.__dismiss = true;
  await page.click('#delEv'); await settle(page, 100);
  eq([Object.keys((await doc(page)).events).length, page.__dialogs.length], [2, 1], '13: Delete asks, and Cancel keeps it');
  page.__dismiss = false;
  await page.click('#delEv'); await settle(page, 100);
  d = await doc(page);
  eq([Object.keys(d.events), d.current], [['e2'], 'e2'], '13: OK deletes it and opens the other');
  await page.click('#delEv'); await settle(page, 100);
  d = await doc(page);
  eq([Object.keys(d.events), d.current], [[], ''], '13: the last one can go; the start card comes back');
  eq(await page.evaluate(() => document.getElementById('startCard').hidden), false, '13: with the start card');
  await page.context().close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (problems.length) { console.log('PAGE PROBLEMS:\n  ' + [...new Set(problems)].join('\n  ')); failed++; }
await browser.close();
await new Promise(r => server.close(r));
process.exit(failed ? 1 : 0);
