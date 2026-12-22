// smoke-performance-program.mjs — the page of 155 Concert & Performance Program Builder (wishlist WG28, AI-454), in Chromium.
//
//   node Tools/performance-program/test/smoke-performance-program.mjs   (npm run test:performance-program)
//
// What it holds (every expectation is written here, from the roster and the pieces, never read back from the page):
//  - A FIRST VISIT STORES NOTHING: the start card shows, the app does not, and no key is written until "Start a program", which writes
//    one `performance-program` envelope.
//  - BUILD AN EVENT FROM A SEEDED ROSTER: the title, kind, date and venue; pieces added and moved with Up and Down (the numbers follow);
//    a section from the roster "Band" with ticks (Tick everyone, Clear ticks, a name typed for a guest); a piece's performers ticked from
//    the section and a guest typed; soloists; set change and needs. The roster's preferred name is what is ticked ("AJ Jones").
//  - THE PROGRAM PREVIEW for a short program is TWO landscape pages (four panels: the front is the thanks panel then the cover, the back
//    the order of performance then the performers, ExportKit.booklet's 4|1 then 2|3); a long one is FOUR pages (eight panels: 8|1, 2|7,
//    6|3, 4|5). The preview's title says "print both sides, flip on the short edge". The REAL PDF has exactly that many pages (the kit's
//    .pk-page and nothing else breaks a page), its text is in that order, and no panel runs past its half page or its half width.
//  - FIRST NAMES ONLY: the toggle changes the printed names (two children with one first name keep a last initial) and nothing stored but
//    the toggle; names are full as entered otherwise.
//  - STAGE LIST and REHEARSAL SCHEDULE: one portrait page each; the stage list follows the order after Up/Down, shows set changes, needs
//    and the most needed at once; Print and Preview stay off with nothing to print; Preview never calls print().
//  - THE COUNTDOWN on stage (Stage): days to go, the next rehearsal, the rehearsals left, school days when 032's calendar is there;
//    with the clock fixed; it enters, shows no student name (names are in the performers, soloists and sections of the seeded event), and
//    leaves on Escape and on the exit button; EVERY text on it is 48 px or more at 1280x720 and at 1024x768 and inside the screen, with
//    an 80-character title and a 60-character rehearsal place; the days read right across a weekend and on the day itself.
//  - NOW / NEXT on stage: item titles only (no performer names), the arrow keys and a click move on, it stops at both ends, "Thank you".
//  - NO NETWORK: every request in the whole run is a document, script, stylesheet, font or image from this server; no fetch, XHR, beacon or
//    WebSocket is made; no share link exists.
//  - TEXT IS TEXT: a title, a name and a note made of markup show as text and run nothing.
//  - TEXT INSIDE ITS CONTAINER at 1280x720, 1920x1080 and 1024x768 with a full event (80-character title, long names, 8 panels): every
//    text box is inside its field, button, label or card, no sideways scroll; and at 360 px wide (document.scrollWidth <= clientWidth).
//    axe finds nothing serious in light and dark. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// Port 10622. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 10622;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/155-performance-program.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];
const requests = [];
const scratch = fs.mkdtempSync(path.join(process.env.SCRATCH_DIR || os.homedir() + '/.cache/selector-scratch', 'pp-smoke-'));

// ---- the roster, the program, written here ----
const BAND = ['Avery Stone', 'Blake Rivers', 'Casey Lin', 'Dana Stone', 'Eli Park', 'Fern Ortiz', 'Gus Hall', 'Hana Seo', 'Ivan Petrov', 'Jules Mora', 'Kira Bell', 'Leo Cruz'];
const ROSTERS = { 'Band 6': BAND, 'Chorus': ['Maya Ng', 'Noor Ali', 'Omar Haddad'] };
const RECORDS = { version: 1, rosters: {
  'Band 6': { meta: {}, orphans: [], students: BAND.map((name, i) => ({ id: 's' + (i + 1), name, ...(name === 'Avery Stone' ? { preferred: 'AJ' } : {}) })) },
  'Chorus': { meta: {}, orphans: [], students: ROSTERS.Chorus.map((name, i) => ({ id: 'c' + (i + 1), name })) } } };
const NAMES_ALL = [...BAND, ...ROSTERS.Chorus, 'Pat Guest', 'Quinn Solo', 'AJ Stone'];
const TODAY = '2027-03-05';   // a Friday
const item = (id, title, extra = {}) => ({ id, title, by: '', arr: '', group: '', performers: [], soloists: [], setChange: '', needs: { chairs: 0, stands: 0, mics: 0 }, ...extra });
const event = (extra = {}) => ({
  title: 'Spring Concert', kind: 'concert', date: '2027-03-08', time: '19:00', venue: 'The gym', director: 'Ms. Reed', firstNames: false,
  cover: { subtitle: 'Grades 6 to 8', note: 'Please silence your phones.' },
  items: [item('i1', 'Fanfare', { by: 'A. Composer', group: 'Band' }), item('i2', 'Hymn', { by: 'Trad.', arr: 'B. Arranger', soloists: ['Quinn Solo'], performers: ['Maya Ng', 'Noor Ali'] }), item('i3', 'Finale', { group: 'Everyone' })],
  sections: [{ name: 'Band', roster: 'Band 6', members: ['AJ Stone', 'Blake Rivers', 'Casey Lin', 'Dana Stone'] }, { name: 'Chorus', roster: 'Chorus', members: ['Maya Ng', 'Noor Ali'] }],
  rehearsals: [{ date: '2027-03-06', time: '10:00', place: 'The gym', note: '' }, { date: '2027-03-02', time: '15:30', place: 'Band room', note: 'Early' }, { date: '2027-03-08', time: '17:00', place: 'Stage', note: 'Dress' }],
  thanks: 'Thank you to the families.\nThank you to the crew.', ...extra });
const LONGNAMES = Array.from({ length: 60 }, (_, i) => ['Maximilian', 'Alexandria', 'Bartholomew', 'Wilhelmina', 'Christopher', 'Evangeline'][i % 6] + ' ' + ['Featherstonehaugh', 'Montgomery-Smythe', 'Vandenberghe', 'O\'Callaghan', 'Rodriguez-Alvarez'][i % 5] + (i > 29 ? ' ' + i : ''));
const bigEvent = () => event({
  title: 'T'.repeat(80),
  items: Array.from({ length: 22 }, (_, i) => item('i' + (i + 1), `Piece ${i + 1} ${'long title '.repeat(i % 3)}`.trim(), { by: 'A very long composer name ' + i, arr: 'An arranger ' + i, group: 'Concert Band and Chorus together', soloists: i % 4 === 0 ? ['Quinn Solo'] : [] })),
  sections: [{ name: 'Band', roster: '', members: LONGNAMES.slice(0, 45) }, { name: 'Chorus', roster: '', members: LONGNAMES.slice(30) }],
  rehearsals: [{ date: '2027-03-06', time: '10:00', place: 'P'.repeat(60), note: '' }], cover: { subtitle: 'S'.repeat(100), note: 'N'.repeat(300) }, thanks: 'Thanks '.repeat(80),
  director: 'D'.repeat(60), venue: 'V'.repeat(60) });
const envelope = (ev, id = 'e1') => JSON.stringify({ v: 1, data: { v: 1, current: id, events: { [id]: ev } } });
const CAL = JSON.stringify({ meta: { start: '2027-01-04', end: '2027-06-10' }, dayTypes: [{ id: 'off', noSchool: true }], days: { '2027-03-05': { types: ['off'] } } });

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('request', r => requests.push({ url: r.url(), type: r.resourceType(), method: r.method() }));
  await page.addInitScript(([dark, seed, store, today, noFs, quota]) => {
    if (noFs) Element.prototype.requestFullscreen = () => Promise.reject(new Error('refused'));
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__net = 0;
    const f = window.fetch; window.fetch = function () { window.__net++; return f.apply(this, arguments); };
    const x = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function () { window.__net++; return x.apply(this, arguments); };
    if (navigator.sendBeacon) navigator.sendBeacon = function () { window.__net++; return true; };
    const W = window.WebSocket; window.WebSocket = function () { window.__net++; return new W(...arguments); };
    // the clock: noon on `today`, still running
    const RealDate = Date, t0 = RealDate.parse(today + 'T12:00:00'), s0 = RealDate.now();
    window.Date = class extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(t0 + (RealDate.now() - s0)); }
      static now() { return t0 + (RealDate.now() - s0); }
    };
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      Object.entries(seed).forEach(([k, v]) => localStorage.setItem(k, v));
      Object.entries(store || {}).forEach(([k, v]) => localStorage.setItem(k, v));
    }
    if (quota) Storage.prototype.setItem = function () { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  }, [!!opts.dark, opts.seed === false ? {} : { np_rosters: JSON.stringify(ROSTERS), crh_students_v1: JSON.stringify(RECORDS) }, opts.store || {}, opts.today || TODAY, !!opts.noFs, !!opts.quota]);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 150);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const doc = async page => { const s = (await stored(page))['performance-program']; return s ? JSON.parse(s).data : null; };
const evOf = async page => { const d = await doc(page); return d && d.events[d.current]; };

async function openPreview(page, id) {
  await page.click('#' + id);
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await settle(page, 100);
}
const readPreview = page => page.evaluate(() => {
  const d = document.querySelector('dialog.pk-preview'), doc = d.querySelector('iframe').contentDocument;
  const probe = doc.createElement('div');
  probe.remove();
  const area = { h: (8.5 - 1 - 0.04) * 96, w: (11 - 1) * 96 };   // letter landscape, half-inch margins, the kit's 0.04in held back
  const sides = [...doc.querySelectorAll('.pp-side')].map(s => {
    const r = s.getBoundingClientRect();
    return { side: s.getAttribute('data-side'), sheet: s.getAttribute('data-sheet'), h: r.height, panels: [...s.querySelectorAll('.pp-panel')].map(p => ({
      kind: p.getAttribute('data-panel'), h: p.getBoundingClientRect().height, over: p.scrollWidth > p.clientWidth + 1,
      escaped: [...p.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(), pb = p.getBoundingClientRect(); return b.width > 0 && (b.right > pb.right + 1 || b.left < pb.left - 1); }).length,
      text: p.textContent.replace(/\s+/g, ' ').trim() })) };
  });
  return { pages: Number(d.getAttribute('data-pk-pages')), title: d.querySelector('.pk-preview-title').textContent, area, sides, text: doc.body.textContent.replace(/\s+/g, ' '),
    tables: doc.querySelectorAll('.pp-table').length, rows: doc.querySelectorAll('.pp-table tbody tr').length,
    cells: [...doc.querySelectorAll('.pp-table td')].map(c => c.textContent), box: { w: doc.body.clientWidth } };
});
async function preview(page, id) {
  await openPreview(page, id);
  const r = await readPreview(page);
  await page.keyboard.press('Escape');
  await settle(page, 100);
  return r;
}
// the real PDF of what is in #printArea, as the printer would get it
async function pdf(page, name) {
  await page.emulateMedia({ media: 'print' });
  const file = path.join(scratch, name + '.pdf');
  await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  const bytes = fs.readFileSync(file, 'latin1');
  const pages = (bytes.match(/\/Type\s*\/Page[^s]/g) || []).length;
  let texts = null;
  try { texts = Array.from({ length: pages }, (_, i) => execFileSync('pdftotext', ['-f', String(i + 1), '-l', String(i + 1), '-raw', file, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ')); } catch (e) { texts = null; }
  return { pages, texts };
}

// =====================================================================================================================
// 1. a first visit stores nothing; Start writes one key and one event
// =====================================================================================================================
{
  const page = await open();
  eq(await page.evaluate(() => [document.getElementById('startCard').hidden, document.getElementById('app').hidden]), [false, true], '1: the start card shows and the app does not');
  eq(Object.keys(await stored(page)).sort(), ['crh_students_v1', 'np_rosters'], '1: a first visit writes nothing (only the roster this test seeded is there)');
  await page.click('#startBtn');
  await settle(page, 150);
  const d = await doc(page);
  eq([d.v, d.current, Object.keys(d.events)], [1, 'e1', ['e1']], '1: Start writes one document with one event');
  eq(Object.keys(await stored(page)).sort(), ['crh_students_v1', 'np_rosters', 'performance-program'], '1: and no other key');
  await page.close();
}

// =====================================================================================================================
// 2. build an event by hand from the seeded roster
// =====================================================================================================================
{
  const page = await open();
  await page.click('#startBtn');
  await page.fill('#fTitle', 'Winter <b>Concert</b>'); await page.press('#fTitle', 'Tab');
  await page.selectOption('#fKind', 'play');
  await page.fill('#fDate', '2027-03-08'); await page.fill('#fTime', '19:00');
  await page.fill('#fVenue', 'The gym'); await page.press('#fVenue', 'Tab');
  await page.fill('#fDirector', 'Ms. Reed'); await page.press('#fDirector', 'Tab');
  let e = await evOf(page);
  eq([e.title, e.kind, e.date, e.time, e.venue, e.director], ['Winter <b>Concert</b>', 'play', '2027-03-08', '19:00', 'The gym', 'Ms. Reed'], '2: the event\'s settings are stored (markup kept as text)');
  eq(await page.evaluate(() => document.querySelector('#fTitle').value), 'Winter <b>Concert</b>', '2: and shown as typed');
  // pieces
  for (const t of ['Fanfare', 'Hymn', 'Finale']) {
    await page.click('#addPiece');
    await page.keyboard.type(t);
    await page.keyboard.press('Tab');
  }
  eq((await evOf(page)).items.map(i => i.title), ['Fanfare', 'Hymn', 'Finale'], '2: three pieces added in order');
  await page.click('button[data-act="up"][data-fk="up:i3"]');
  eq((await evOf(page)).items.map(i => i.title), ['Fanfare', 'Finale', 'Hymn'], '2: Up moves the third piece above the second');
  eq(await page.$$eval('.pc .num', n => n.map(x => x.textContent)), ['1', '2', '3'], '2: the numbers follow');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-fk')), 'up:i3', '2: focus stays on the button that was pressed');
  await page.click('button[data-act="down"][data-fk="down:i3"]');
  eq((await evOf(page)).items.map(i => i.title), ['Fanfare', 'Hymn', 'Finale'], '2: Down puts it back');
  eq(await page.$$eval('button[data-act="up"]', b => b.map(x => x.disabled)), [true, false, false], '2: the first piece cannot go up');
  // a section from the roster
  await page.click('#addSec');
  eq(await page.inputValue('#sn-0'), 'Band', '2: the first section is called Band');
  await page.selectOption('#sr-0', 'Band 6');
  await settle(page, 100);
  eq(await page.$$eval('#secList .names .check', l => l.map(x => x.textContent)), ['AJ Stone', 'Blake Rivers', 'Casey Lin', 'Dana Stone', 'Eli Park', 'Fern Ortiz', 'Gus Hall', 'Hana Seo', 'Ivan Petrov', 'Jules Mora', 'Kira Bell', 'Leo Cruz'], '2: the roster\'s students are offered, the preferred name in place of the first (AJ Stone)');
  await page.click('#secList button:has-text("Tick everyone")');
  e = await evOf(page);
  eq([e.sections[0].roster, e.sections[0].members.length], ['Band 6', 12], '2: Tick everyone ticks all twelve');
  await page.click('#secList button:has-text("Clear ticks")');
  eq((await evOf(page)).sections[0].members, [], '2: Clear ticks clears them');
  await page.check('#secList .names .check:has-text("Blake Rivers") input');
  await page.check('#secList .names .check:has-text("AJ Stone") input');
  await page.fill('#so-0', 'Pat Guest'); await page.press('#so-0', 'Tab');
  eq((await evOf(page)).sections[0].members, ['Blake Rivers', 'AJ Stone', 'Pat Guest'], '2: two ticks and a typed guest are the section\'s members, in that order');
  await page.uncheck('#secList .names .check:has-text("Blake Rivers") input');
  eq((await evOf(page)).sections[0].members, ['AJ Stone', 'Pat Guest'], '2: unticking takes one out and leaves the typed name');
  // performers on a piece
  await page.click('.pc:nth-child(1) summary:has-text("Who is on")');
  await page.check('.pc:nth-child(1) .who-sec .check:has-text("AJ Stone") input');
  await page.fill('#oth-i1', 'Visiting Vera'); await page.press('#oth-i1', 'Tab');
  await page.click('.pc:nth-child(1) summary:has-text("Who is on")').catch(() => {});
  e = await evOf(page);
  eq(e.items[0].performers, ['AJ Stone', 'Visiting Vera'], '2: a piece\'s performers: one ticked from the section, one typed');
  await page.click('.pc:nth-child(1) summary:has-text("Who is on")').catch(() => {});
  await page.fill('#sol-i1', 'Quinn Solo\nVisiting Vera'); await page.press('#sol-i1', 'Tab');
  eq((await evOf(page)).items[0].soloists, ['Quinn Solo', 'Visiting Vera'], '2: soloists, one per line');
  await page.click('.pc:nth-child(1) summary:has-text("Stage needs")');
  await page.fill('#sc-i1', 'Piano to the left'); await page.press('#sc-i1', 'Tab');
  await page.fill('#ch-i1', '30'); await page.press('#ch-i1', 'Tab');
  await page.fill('#st-i1', '12'); await page.press('#st-i1', 'Tab');
  await page.fill('#mi-i1', '2'); await page.press('#mi-i1', 'Tab');
  eq([(await evOf(page)).items[0].setChange, (await evOf(page)).items[0].needs], ['Piano to the left', { chairs: 30, stands: 12, mics: 2 }], '2: the set change and the needs are stored');
  // a rehearsal
  await page.click('#addReh');
  await page.fill('#rhdate0', '2027-03-06'); await page.press('#rhdate0', 'Tab');
  await page.fill('#rhplace0', 'Gym'); await page.press('#rhplace0', 'Tab');
  eq((await evOf(page)).rehearsals, [{ date: '2027-03-06', time: '', place: 'Gym', note: '' }], '2: a rehearsal');
  // reload keeps everything
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  eq((await evOf(page)).items.map(i => i.title), ['Fanfare', 'Hymn', 'Finale'], '2: a reload keeps the pieces');
  eq(await page.evaluate(() => [document.querySelector('#fTitle').value, document.querySelector('#fKind').value]), ['Winter <b>Concert</b>', 'play'], '2: and the event');
  eq(await page.evaluate(() => document.querySelectorAll('#app b').length), 0, '2: markup typed into a title made no element');
  await page.close();
}

// =====================================================================================================================
// 3. the program: 4 panels is 2 landscape pages, 8 panels is 4; real PDF page count, order, nothing runs over
// =====================================================================================================================
{
  const page = await open({ store: { 'performance-program': envelope(event()) } });
  eq((await page.textContent('#progShape')).replace(/\s+/g, ' '), 'This program is 4 panels: one sheet, printed on both sides.', '3: the page says four panels, one sheet');
  const r = await preview(page, 'previewProg');
  eq(r.pages, 2, '3: a four-panel program previews as two pages');
  ok(/flip on the short edge/i.test(r.title) && /both sides/i.test(r.title), '3: the preview says "print both sides, flip on the short edge"');
  eq(r.sides.map(s => [s.sheet, s.side, s.panels.map(p => p.kind)]), [['1', 'front', ['thanks', 'cover']], ['1', 'back', ['order', 'performers']]], '3: the front is the back cover then the cover (4|1), the back the order then the performers (2|3)');
  ok(r.area.w > r.area.h, `3: the page is landscape (${r.area.w} x ${r.area.h})`);
  ok(r.sides.every(s => s.h <= r.area.h + 1), `3: each side fits the page (${r.sides.map(s => Math.round(s.h))} of ${r.area.h})`);
  ok(r.sides.every(s => s.panels.every(p => !p.over && p.escaped === 0)), '3: no panel is wider than its half');
  const cover = r.sides[0].panels[1].text, order = r.sides[1].panels[0].text, perf = r.sides[1].panels[1].text, back = r.sides[0].panels[0].text;
  ok(cover.includes('Spring Concert') && cover.includes('Grades 6 to 8') && cover.includes('Monday, March 8, 2027') && cover.includes('7:00 PM') && cover.includes('The gym') && cover.includes('Directed by Ms. Reed') && cover.includes('Please silence your phones.'), '3: the cover: title, line, date, time, venue, director, note');
  ok(order.indexOf('Fanfare') < order.indexOf('Hymn') && order.indexOf('Hymn') < order.indexOf('Finale') && order.includes('1.') && order.includes('A. Composer') && order.includes('arr. B. Arranger') && order.includes('Soloist: Quinn Solo') && order.includes('Band'), '3: the order of performance, numbered, with composer, arranger, group and soloist');
  ok(perf.includes('Band') && perf.includes('AJ Stone') && perf.includes('Chorus') && perf.includes('Maya Ng') && perf.indexOf('Band') < perf.indexOf('Chorus'), '3: performers by section');
  ok(perf.includes('Guests') && perf.includes('Quinn Solo'), '3: a soloist who is in no section is listed under Guests');
  ok(back.includes('Thank you to the families.') && back.includes('Thank you to the crew.'), '3: the back cover has the thanks, one line each');
  // the real PDF
  const p = await pdf(page, 'four');
  eq(p.pages, 2, '3: the real PDF is two pages (no blank page from a break rule)');
  if (p.texts) {
    ok(p.texts[0].includes('Spring Concert') && p.texts[0].includes('Thank you to the crew') && p.texts[0].indexOf('Thank you to the crew') < p.texts[0].indexOf('Grades 6 to 8'), '3: PDF page 1 is the back cover on the left, the cover on the right');
    ok(p.texts[1].includes('Fanfare') && p.texts[1].includes('Performers') && p.texts[1].indexOf('Fanfare') < p.texts[1].indexOf('Performers'), '3: PDF page 2 is the order on the left, the performers on the right');
  } else console.log('  note: pdftotext is not installed here; the PDF text order was not checked');
  eq(await page.evaluate(() => window.__printCalls), 0, '3: Preview never called print()');
  await page.click('#printProg');
  eq(await page.evaluate(() => window.__printCalls), 1, '3: Print calls print() once');
  await page.close();
}
{
  // eight panels: twenty pieces of ordinary length
  const eight = event({ items: Array.from({ length: 14 }, (_, i) => item('i' + (i + 1), 'Piece number ' + (i + 1), { by: 'Some Composer', arr: 'An Arranger', group: 'Concert Band' })), thanks: 'Thanks.' });
  const page = await open({ store: { 'performance-program': envelope(eight) } });
  eq((await page.textContent('#progShape')).replace(/\s+/g, ' '), 'This program is 8 panels: 2 sheets, nested, printed on both sides.', '3: fourteen pieces make eight panels');
  const r = await preview(page, 'previewProg');
  eq(r.pages, 4, '3: eight panels preview as four pages');
  eq(r.sides.map(s => s.sheet + s.side), ['1front', '1back', '2front', '2back'], '3: sheet one front and back, then sheet two');
  // booklet order for 8: 8|1, 2|7, 6|3, 4|5; panel 1 cover, 2-3 order, 4 performers, 5-7 notes, 8 thanks
  eq(r.sides.map(s => s.panels.map(p => p.kind)), [['thanks', 'cover'], ['order', 'notes'], ['notes', 'order'], ['performers', 'notes']], '3: the panels sit in ExportKit.booklet order for eight (8|1, 2|7, 6|3, 4|5)');
  ok(r.sides.every(s => s.h <= r.area.h + 1) && r.sides.every(s => s.panels.every(p => !p.over && p.escaped === 0)), '3: every side fits and no panel is wider than its half');
  const orderText = r.sides.flatMap(s => s.panels).filter(p => p.kind === 'order').map(p => p.text).join(' ');
  for (let i = 1; i <= 14; i++) ok(new RegExp('Piece number ' + i + '(?!\\d)').test(orderText), `3: piece ${i} is on the program`);
  const p = await pdf(page, 'eight');
  eq(p.pages, 4, '3: the real PDF is four pages');
  if (p.texts) {
    ok(p.texts[0].includes('Spring Concert') && p.texts[3].includes('Performers'), '3: PDF page 1 holds the cover, page 4 the performers (4|5)');
    ok(p.texts[2].includes('Program (continued)') && p.texts[1].includes('Program') && !p.texts[1].includes('Program (continued)'), '3: the order panels are 2 (on the back of sheet one) and 3 (on the front of sheet two)');
  }
  await page.close();
}
{
  // the real fit: every one of the longest programs, panel by panel, with long names (the estimate in pp-core.js is checked here)
  const page = await open({ store: { 'performance-program': envelope(bigEvent()) } });
  const r = await preview(page, 'previewProg');
  eq(r.pages % 2, 0, '3: a program prints in whole sheets');
  ok(r.sides.every(s => s.h <= r.area.h + 1), `3: the big program: every side fits its page (${r.sides.map(s => Math.round(s.h))} of ${r.area.h})`);
  ok(r.sides.every(s => s.panels.every(p => !p.over && p.escaped === 0)), '3: the big program: no text past its panel\'s width');
  const p = await pdf(page, 'big');
  eq(p.pages, r.pages, `3: the big program's real PDF has the preview's ${r.pages} pages`);
  await page.close();
}

// =====================================================================================================================
// 9. THE FIT GUARD: whatever the fields accept, the PDF is two pages to a sheet and no text is cut
// =====================================================================================================================
{
  const lineN = n => Array.from({ length: n }, (_, i) => 'Thanks to helper ' + (i + 1)).join('\n');
  const W = (c, n) => c.repeat(n);
  const names250 = Array.from({ length: 250 }, (_, i) => 'Pupil' + String(i).padStart(3, '0') + ' ' + W('Z', 60));
  const fullItem = i => item('i' + i, 'T' + i + W('W', 78), { by: W('B', 80), arr: W('A', 80), group: W('G', 80), soloists: Array.from({ length: 20 }, (_, k) => 'Solo' + k + W('S', 74)), performers: [], setChange: W('x', 200), needs: { chairs: 999, stands: 999, mics: 999 } });
  const cases = [
    ['25 thanks lines', event({ thanks: lineN(25) }), ['Thanks to helper 1', 'Thanks to helper 25']],
    ['the most thanks lines the field takes (400 one-letter lines)', event({ thanks: Array.from({ length: 400 }, () => 'q').join('\n') }), null, { q: 400 }],
    ['60 thanks lines of 9 letters', event({ thanks: Array.from({ length: 60 }, (_, i) => 'Thanks #' + String(i).padStart(2, '0')).join('\n') }), ['Thanks #00', 'Thanks #59']],
    ['a cover with every field at its maximum', event({ title: W('W', 80), director: W('D', 60), venue: W('V', 60), cover: { subtitle: W('S', 100), note: Array.from({ length: 200 }, () => 'n').join('\n') } }), [W('W', 80), W('D', 60), W('V', 60), W('S', 100)], { n: 200 }],
    ['a cover note of 400 unbroken letters', event({ cover: { subtitle: '', note: W('N', 400) } }), [W('N', 400)]],
    ['pieces with every field full', event({ items: [fullItem(1), fullItem(2), fullItem(3)] }), [W('B', 80), W('A', 80), W('G', 80)]],
    ['a section with 250 long names and 80 unbroken-letter pieces', event({ items: Array.from({ length: 80 }, (_, i) => item('i' + (i + 1), 'Piece ' + (i + 1) + ' ' + W('Q', 70))), sections: [{ name: W('H', 40), roster: '', members: names250 }] }), ['Pupil000', 'Pupil249']],
  ];
  for (const [name, ev, needles, counts] of cases) {
    const page = await open({ store: { 'performance-program': envelope(ev) } });
    const shape = (await page.textContent('#progShape')).replace(/\s+/g, ' ');
    const m = /This program is (\d+) panels/.exec(shape);
    const sheets = m ? Number(m[1]) / 4 : 0;
    const r = await preview(page, 'previewProg');
    eq(r.pages, 2 * sheets, `9: ${name}: the preview is 2 x ${sheets} sheets of pages`);
    ok(r.sides.every(x => x.h <= r.area.h + 1) && r.sides.every(x => x.panels.every(q => !q.over && q.escaped === 0)), `9: ${name}: every panel inside its half page`);
    const p = await pdf(page, 'guard');
    eq(p.pages, 2 * sheets, `9: ${name}: the real PDF is ${2 * sheets} pages (2 x ${sheets} sheets)`);
    const all = p.texts ? p.texts.join(' ') : null;
    if (all) {
      const flat = all.replace(/\s+/g, '');
      for (const n of needles || []) ok(flat.includes(n.replace(/\s+/g, '')), `9: ${name}: the PDF holds "${n.slice(0, 24)}"`);
      if (counts) ok((all.match(new RegExp(Object.keys(counts)[0], 'g')) || []).length >= Object.values(counts)[0], `9: ${name}: at least ${Object.values(counts)[0]} of the letter are printed`);
    }
    // the same is in the DOM the printer is given
    const flatDom = r.text.replace(/\s+/g, '');
    for (const n of needles || []) ok(flatDom.includes(n.replace(/\s+/g, '')), `9: ${name}: the preview holds "${n.slice(0, 24)}"`);
    if (name.startsWith('the most thanks')) ok(/run together|smaller than easy|two columns/.test(await page.textContent('#progWarn')), '9: 400 one-letter lines: the page says the thanks print run together or small');
    if (name.startsWith('25 thanks')) await page.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-fix-thanks25.png') });
    await page.close();
  }
}

// =====================================================================================================================
// 10. fixes: one person once, unticking comes off the pieces, 250 is said, a failed save is not "saved"
// =====================================================================================================================
{
  const e = event({ items: [item('i1', 'Song', { soloists: ['Avery Stone'] })], sections: [{ name: 'Choir', roster: '', members: ['Avery Stone', 'Blake Rivers'] }] });
  const page = await open({ store: { 'performance-program': envelope(e) } });
  await page.check('#firstOnly');
  const r = await preview(page, 'previewProg');
  ok(r.text.includes('Avery') && !r.text.includes('Avery S.') && !r.text.includes('Avery Stone'), '10: a soloist who is also a member is one Avery: no last initial');
  await page.close();
}
{
  const e = event({
    items: [item('i1', 'Song', { performers: ['AJ Stone', 'Blake Rivers', 'Casey Lin', 'Guest Gil'], soloists: ['Blake Rivers'] }), item('i2', 'Hymn', { performers: ['Blake Rivers', 'Casey Lin'] })],
    sections: [{ name: 'Band', roster: 'Band 6', members: ['AJ Stone', 'Blake Rivers', 'Casey Lin'] }, { name: 'Chorus', roster: '', members: ['Casey Lin'] }] });
  const page = await open({ store: { 'performance-program': envelope(e) } });
  await page.uncheck('#secList .names .check:has-text("Blake Rivers") input');
  let ev = await evOf(page);
  eq(ev.items.map(i => i.performers), [['AJ Stone', 'Casey Lin', 'Guest Gil'], ['Casey Lin']], '10: unticking Blake takes him off both pieces');
  eq(ev.items[0].soloists, [], '10: and off the soloists');
  ok(/Took Blake Rivers off the pieces too/.test(await page.textContent('#note')), '10: and a status line says so');
  await page.uncheck('#secList .names .check:has-text("Casey Lin") input');
  ev = await evOf(page);
  eq(ev.items.map(i => i.performers), [['AJ Stone', 'Casey Lin', 'Guest Gil'], ['Casey Lin']], '10: Casey is still in Chorus, so she stays on her pieces');
  await page.click('#secList button:has-text("Clear ticks")');
  ev = await evOf(page);
  eq(ev.items[0].performers, ['Casey Lin', 'Guest Gil'], '10: Clear ticks takes the rest of Band off; Casey (Chorus) and the hand-typed guest stay');
  await page.close();
}
{
  const BIG = Array.from({ length: 260 }, (_, i) => 'Student ' + String(i).padStart(3, '0'));
  const recs = { version: 1, rosters: { 'Big': { meta: {}, orphans: [], students: BIG.map((name, i) => ({ id: 'b' + i, name })) } } };
  const e = event({ sections: [{ name: 'All', roster: 'Big', members: [] }] });
  const page = await prepPage(browser, BASE, { width: 1280, height: 800 });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  await page.addInitScript(([r, k, ev]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('np_rosters', JSON.stringify({ Big: r })); localStorage.setItem('crh_students_v1', k); localStorage.setItem('performance-program', ev); } }, [BIG, JSON.stringify(recs), envelope(e)]);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await page.click('#secList button:has-text("Tick everyone")');
  await settle(page, 150);
  eq((await evOf(page)).sections[0].members.length, 250, '10: Tick everyone stops at 250 members');
  ok(/holds up to 250 names, so 10 were left out/.test(await page.textContent('#note')), '10: and says so (10 left out)');
  await page.close();
}
{
  const page = await open({ quota: true });
  await page.click('#startBtn'); await settle(page, 150);
  const n = await page.textContent('#note');
  ok(!/saved on this device/i.test(n) && /would not keep/.test(n), `10: with storage full the status line does not say it is saved ("${n.slice(0, 60)}")`);
  eq(await page.getAttribute('#note', 'class'), 'status-note error', '10: and it is an error line');
  await page.close();
}

// =====================================================================================================================
// 4. first names only
// =====================================================================================================================
{
  const e = event({ sections: [{ name: 'Band', roster: '', members: ['Avery Stone', 'Avery Lund', 'Blake Rivers', 'Casey'] }], items: [item('i1', 'Song', { soloists: ['Avery Stone'] })] });
  const page = await open({ store: { 'performance-program': envelope(e) } });
  let r = await preview(page, 'previewProg');
  ok(r.text.includes('Avery Stone') && r.text.includes('Blake Rivers') && r.text.includes('Soloist: Avery Stone'), '4: names are full as entered by default');
  await page.check('#firstOnly');
  eq((await evOf(page)).firstNames, true, '4: the toggle is stored on the event');
  r = await preview(page, 'previewProg');
  ok(r.text.includes('Avery S.') && r.text.includes('Avery L.') && r.text.includes('Blake') && !r.text.includes('Blake Rivers') && !r.text.includes('Avery Stone') && r.text.includes('Soloist: Avery S.'), '4: first names only; two Averys keep a last initial; the soloist too');
  eq((await evOf(page)).sections[0].members, ['Avery Stone', 'Avery Lund', 'Blake Rivers', 'Casey'], '4: the stored names stay whole');
  await page.close();
}

// =====================================================================================================================
// 5. stage list and rehearsal schedule
// =====================================================================================================================
{
  const e = event({ items: [item('i1', 'Opening', { group: 'Band', performers: ['Maya Ng', 'Noor Ali'], needs: { chairs: 30, stands: 12, mics: 0 } }),
    item('i2', 'Solo', { soloists: ['Quinn Solo'], setChange: 'Piano downstage', needs: { chairs: 0, stands: 0, mics: 1 } }), item('i3', 'Finale', { group: 'Everyone', needs: { chairs: 60, stands: 0, mics: 2 } })] });
  const page = await open({ store: { 'performance-program': envelope(e) } });
  let r = await preview(page, 'previewStage');
  eq(r.pages, 1, '5: the stage list is one page');
  eq(r.rows, 3, '5: three rows');
  eq(r.cells.filter((_, i) => i % 5 === 1), ['Opening', 'Solo', 'Finale'], '5: in running order');
  eq(r.cells.filter((_, i) => i % 5 === 4), ['30 chairs, 12 stands', '1 mic', '60 chairs, 2 mics'], '5: with what the crew sets out');
  ok(r.cells.includes('Piano downstage') && r.cells.includes('Band; 2 performers') && r.cells.includes('soloist Quinn Solo'), '5: the set change and who is on');
  ok(r.text.includes('Most needed at once: 60 chairs, 12 stands, 2 mics.'), '5: the most needed at once');
  await page.click('button[data-act="up"][data-fk="up:i3"]');
  r = await preview(page, 'previewStage');
  eq(r.cells.filter((_, i) => i % 5 === 1), ['Opening', 'Finale', 'Solo'], '5: the stage list follows Up');
  const p = await pdf(page, 'stage');
  eq(p.pages, 1, '5: the real PDF of the stage list is one portrait page');
  r = await preview(page, 'previewReh');
  eq(r.pages, 1, '5: the rehearsal schedule is one page');
  eq(r.cells.filter((_, i) => i % 4 === 0), ['Tue, Mar 2', 'Sat, Mar 6', 'Mon, Mar 8', 'Mon, Mar 8'], '5: rehearsals in date order, then the event itself');
  ok(r.cells.includes('3:30 PM') && r.cells.includes('Band room') && r.cells.includes('Early'), '5: time, place and note');
  eq(await page.evaluate(() => window.__printCalls), 0, '5: previews never call print()');
  await page.close();
  const empty = await open({ store: { 'performance-program': envelope(event({ items: [], rehearsals: [] })) } });
  eq(await empty.evaluate(() => ['previewStage', 'printStage', 'previewReh', 'printReh'].map(id => document.getElementById(id).disabled)), [true, true, true, true], '5: stage list and rehearsal buttons are off with nothing to print');
  await empty.close();
}

// =====================================================================================================================
// 6. the countdown on stage
// =====================================================================================================================
async function stageFacts(page) {
  return page.evaluate(() => {
    const st = document.getElementById('showStage'), sr = st.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    const small = [], out = [];
    const leaves = [...st.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    leaves.forEach(e => {
      const fs = parseFloat(getComputedStyle(e).fontSize), r = e.getBoundingClientRect();
      if (fs < 48) small.push(e.textContent.trim().slice(0, 30) + ' ' + fs);
      if (r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1 || r.top < -1 || e.scrollWidth > e.clientWidth + 1) out.push(e.textContent.trim().slice(0, 30));
    });
    const boxes = leaves.map(e => e.getBoundingClientRect());
    let overlap = 0;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
    }
    return { cls: st.className, rect: [Math.round(sr.width), Math.round(sr.height)], small, out, overlap, text: st.textContent.replace(/\s+/g, ' ').trim(), scrollH: st.scrollHeight, clientH: st.clientHeight, exit: !document.getElementById('showExit').hidden,
      lines: [...st.querySelectorAll('p')].map(p => p.textContent) };
  });
}
{
  const e = event({ items: [item('i1', 'Fanfare', { performers: ['Maya Ng'], soloists: ['Quinn Solo'] })] });
  const page = await open({ noFs: true, store: { 'performance-program': envelope(e), scv_calendar_v1: CAL } });
  await page.click('#cdBtn');
  await settle(page, 300);
  let f = await stageFacts(page);
  ok(/is-fullscreen/.test(f.cls), '6: the countdown enters the stage');
  eq(f.lines, ['Spring Concert', '3 days to go', 'Next rehearsal: Sat, Mar 6, 10:00 AM, The gym', '2 rehearsals left \u00b7 0 school days to go'], '6: Friday to Monday is 3 days to go; the next rehearsal is Saturday; two left; Friday is a holiday and the weekend is none, so 0 school days');
  eq(f.small, [], '6: every text on the countdown is 48 px or more at 1280x720');
  eq([f.out, f.overlap], [[], 0], '6: every text is inside the screen and no two overlap');
  ok(f.exit, '6: the exit button shows on stage');
  ok(!NAMES_ALL.some(n => f.text.includes(n)) && !/Maya|Quinn|Avery|Blake|Noor/.test(f.text), '6: no student name on the countdown');
  await page.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-countdown-1280x720.png') });
  ok(/stage-fallback/.test(f.cls), '6: with the browser refusing fullscreen the stage is the page\'s own overlay');
  await page.keyboard.press('Escape');
  await settle(page, 200);
  eq(await page.evaluate(() => document.getElementById('showStage').classList.contains('is-fullscreen')), false, '6: Escape leaves the stage');
  await page.click('#cdBtn'); await settle(page, 200);
  await page.click('#showExit'); await settle(page, 200);
  eq(await page.evaluate(() => document.getElementById('showStage').classList.contains('is-fullscreen')), false, '6: the exit button leaves the stage');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.click('#cdBtn'); await settle(page, 300);
  f = await stageFacts(page);
  eq([f.small, f.out, f.overlap], [[], [], 0], '6: at 1024x768 every text is 48 px or more, inside the screen, no overlap');
  await page.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-countdown-1024x768.png') });
  await page.keyboard.press('Escape');
  await page.close();

  // the same on a Monday morning with no calendar, the day itself, the day before, past
  for (const [today, lines0, name] of [
    ['2027-03-07', ['Spring Concert', '1 day to go', 'Next rehearsal: Mon, Mar 8, 5:00 PM, Stage', '1 rehearsal left'], 'the day before'],
    ['2027-03-08', ['Spring Concert', 'Today is the day', 'Next rehearsal: today, 5:00 PM, Stage', '1 rehearsal left'], 'the day itself'],
    ['2027-03-09', ['Spring Concert', 'Done', 'This event has passed'], 'after'],
  ]) {
    const pg = await open({ today, store: { 'performance-program': envelope(e) } });
    await pg.click('#cdBtn'); await settle(pg, 250);
    f = await stageFacts(pg);
    eq(f.lines, lines0, `6: ${name} (${today})`);
    eq([f.small, f.out, f.overlap], [[], [], 0], `6: ${name}: every text is 48 px or more and inside the screen`);
    await pg.close();
  }

  // the longest text: a 76-character title and a 56-character place, at both sizes and both zoom-ish widths
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const big = event({ title: 'The Annual Winter Concert and Holiday Celebration of Lincoln Middle School', rehearsals: [{ date: '2027-03-06', time: '10:00', place: 'The Auditorium, Building C, second floor, behind the cafe', note: '' }] });
    const pg = await open({ width: w, height: h, store: { 'performance-program': envelope(big), scv_calendar_v1: CAL } });
    await pg.click('#cdBtn'); await settle(pg, 300);
    f = await stageFacts(pg);
    eq([f.small, f.out, f.overlap], [[], [], 0], `6: a 76-character title and a 56-character place at ${w}x${h}: every text >= 48 px, inside the screen, no overlap`);
    ok(f.scrollH <= f.clientH + 1, `6: and nothing scrolls (${f.scrollH} of ${f.clientH}) at ${w}x${h}`);
    if (w === 1280) await pg.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-countdown-longest-1280x720.png') });
    await pg.close();
  }
  // the inline preview before going on stage
  const pg = await open({ store: { 'performance-program': envelope(e) } });
  await pg.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-page-1280x800.png'), fullPage: true });
  await pg.close();
}

// =====================================================================================================================
// 7. Now / Next on stage
// =====================================================================================================================
{
  const e = event({ items: [item('i1', 'Fanfare', { performers: ['Maya Ng'], soloists: ['Quinn Solo'] }), item('i2', 'Hymn', { performers: ['Noor Ali'] }), item('i3', 'Finale')] });
  const page = await open({ store: { 'performance-program': envelope(e) } });
  await page.click('#nnBtn'); await settle(page, 250);
  let f = await stageFacts(page);
  eq(f.lines, ['Up first', 'Fanfare'], '7: before the start: up first is the first piece');
  await page.keyboard.press('ArrowRight'); await settle(page, 100);
  eq((await stageFacts(page)).lines, ['Now', 'Fanfare', 'Next', 'Hymn'], '7: right arrow: Fanfare now, Hymn next');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await settle(page, 100);
  f = await stageFacts(page);
  eq(f.lines, ['Now', 'Finale', 'Last piece'], '7: the last piece has no next');
  eq([f.small, f.out, f.overlap], [[], [], 0], '7: every text is 48 px or more and inside the screen');
  ok(!/Maya|Quinn|Noor/.test(f.text), '7: no performer name on Now / Next');
  await page.keyboard.press('ArrowRight'); await settle(page, 100);
  eq((await stageFacts(page)).lines, ['Thank you!', 'Spring Concert'], '7: after the last: thank you');
  await page.keyboard.press('ArrowRight'); await settle(page, 100);
  eq((await stageFacts(page)).lines, ['Thank you!', 'Spring Concert'], '7: it stops at the end');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await settle(page, 100);
  eq((await stageFacts(page)).lines, ['Now', 'Hymn', 'Next', 'Finale'], '7: left arrow goes back');
  await page.click('#showStage', { position: { x: 300, y: 300 } }); await settle(page, 100);
  eq((await stageFacts(page)).lines, ['Now', 'Finale', 'Last piece'], '7: a click moves on');
  await page.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-nownext-1280x720.png') });
  await page.keyboard.press('Escape'); await settle(page, 150);
  eq((await doc(page)) && (await evOf(page)).items.length, 3, '7: nothing stored by moving on');
  await page.close();
}

// =====================================================================================================================
// 8. no network, text is text, a11y, layout
// =====================================================================================================================
{
  const page = await open({ store: { 'performance-program': envelope(event({ title: '<img src=x onerror=window.__pwn=1>Concert', thanks: '<script>window.__pwn=1</script>', items: [item('i1', '<b>Bold</b>', { by: '<i>x</i>' })] })) } });
  await page.click('#previewProg'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]'); await settle(page, 100);
  const r = await readPreview(page);
  ok(r.text.includes('<img src=x onerror=window.__pwn=1>Concert') && r.text.includes('<b>Bold</b>'), '8: markup in a title, a note and a piece shows as text in the preview');
  await page.keyboard.press('Escape');
  await page.click('#cdBtn'); await settle(page, 200); await page.keyboard.press('Escape');
  eq(await page.evaluate(() => [window.__pwn || 0, document.querySelectorAll('#app b, #app img, #printArea img, #printArea b b, #showStage img, #showStage b').length]), [0, 0], '8: nothing ran and no element was made from typed markup');
  eq(await page.evaluate(() => window.__net), 0, '8: no fetch, XHR, beacon or WebSocket was called');
  eq(await page.evaluate(() => document.querySelectorAll('[data-share], a[href*="?"]').length), 0, '8: there is no share link');
  await page.close();
}
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await open({ width: w, height: h, store: { 'performance-program': envelope(bigEvent()), scv_calendar_v1: CAL } });
  // open every "Who is on" and "Stage needs" so every control is drawn
  await page.$$eval('details', d => d.forEach(x => { x.open = true; }));
  await settle(page, 200);
  const bad = await page.evaluate(() => {
    const out = [], vw = document.documentElement.clientWidth;
    document.querySelectorAll('button, label, input, select, textarea, summary, h1, h2, legend, .count-line, .hint, .status-note, .pc-head, .sec').forEach(el => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && getComputedStyle(el).overflowX === 'visible' && el.matches('button, summary, label')) out.push('wide: ' + el.tagName + ' ' + (el.textContent || el.id).trim().slice(0, 30));
      if (r.right > vw + 1 || r.left < -1) out.push('outside: ' + el.tagName + ' ' + (el.id || el.textContent || '').trim().slice(0, 30));
    });
    document.querySelectorAll('.card, .pc, .sec').forEach(card => {
      const cr = card.getBoundingClientRect();
      card.querySelectorAll('button, label, input, select, textarea, summary').forEach(c => { const r = c.getBoundingClientRect(); if (r.width && (r.right > cr.right + 1 || r.left < cr.left - 1)) out.push('out of card: ' + c.tagName + ' ' + (c.id || c.textContent || '').trim().slice(0, 30)); });
    });
    return out.slice(0, 8);
  });
  eq(bad, [], `8: ${w}x${h}: every control and text box is inside its card and the screen`);
  eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `8: ${w}x${h}: no sideways scroll`);
  if (w === 1920) await page.screenshot({ path: path.join(process.env.SHOTS || scratch, '155-page-1920x1080.png') });
  await page.close();
}
for (const dark of [false, true]) {
  const page = await open({ dark, store: { 'performance-program': envelope(event()) } });
  await page.$$eval('details', d => d.forEach(x => { x.open = true; }));
  const v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + (x.nodes || []).join(',')), [], `8: axe finds nothing serious (${dark ? 'dark' : 'light'})`);
  if (!dark) {
    await page.click('#previewProg'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]'); await settle(page, 100);
    eq((await a11yScan(page, { include: 'dialog.pk-preview' })).map(x => x.id), [], '8: and nothing in the preview dialog');
    await page.keyboard.press('Escape');
  }
  await page.close();
}
{
  const offsite = requests.filter(r => !r.url.startsWith(BASE) && !r.url.startsWith('data:') && !r.url.startsWith('blob:') && !r.url.startsWith('about:'));
  eq(offsite.map(r => r.url), [], '8: nothing was requested from off site in the whole run');
  eq(requests.filter(r => !['document', 'script', 'stylesheet', 'font', 'image', 'other', 'manifest', 'fetch'].includes(r.type) || r.method !== 'GET').map(r => r.type + ' ' + r.method + ' ' + r.url), [], '8: every request is a plain GET of a page file');
  eq(requests.filter(r => r.type === 'fetch' || r.type === 'xhr' || r.type === 'websocket').map(r => r.url), [], '8: no fetch, XHR or WebSocket request');
  eq(problems, [], '8: no console error and no page error in the whole run');
}

await browser.close();
server.close();
fs.rmSync(scratch, { recursive: true, force: true });
console.log(`performance-program: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
