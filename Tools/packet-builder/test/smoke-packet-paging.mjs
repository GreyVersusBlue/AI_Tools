// smoke-packet-paging.mjs — AI-363 (WG10 fix): a long list in 090 / 045 is cut into pages that each fit one sheet,
// so the page count 090 shows and prints is the printer's.
//
//   node Tools/packet-builder/test/smoke-packet-paging.mjs   (or: npm run test:packet-paging; port 9840)
//
// What this pins, for the blank attendance sheet (40 students), class rosters (40 and 90), key contacts (45 people),
// proctor lists (60 and 120 students in one room) and a trip list (120 students), each also with very long names and
// accommodations that wrap:
//   - the pages 090 puts in #printArea are the pages Chromium's PDF has (it failed on the build before: 40 students
//     on the attendance sheet printed two sheets and 090 counted one)
//   - the Preview pages dialog counts the same pages
//   - every row is printed once, in order, and a page after the first says "(k of n)" and repeats its heading
//   - 045's Key Contacts and Today's Duties pages: every printed page div is one sheet in the PDF
//   - the presets PE sub day and Testing day print as many sheets as 090 counts
// print() is stubbed; the PDF is Chromium's. Nothing here has been checked on a printer. Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9840;
const BASE = `http://127.0.0.1:${PORT}`;
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NOW = new Date(2026, 11, 9, 10, 0, 0); // a Wednesday
const names = (n, stem = 'Student Number ') => Array.from({ length: n }, (_, i) => stem + String(i + 1).padStart(3, '0'));
const LONG = 'Maximiliano Bartholomew Featherstonehaugh-Cholmondeley ';
const longNames = n => Array.from({ length: n }, (_, i) => LONG + String(i + 1).padStart(3, '0'));
const NEED = ['Extended time (1.5x)', 'Read aloud, whole test', 'Separate setting, small group', 'Breaks as needed, quiet room'];
const proctor = (n, stem, many) => {
  const roster = names(n, stem);
  const types = NEED.slice(0, many ? 4 : 2).map((name, i) => ({ id: 't' + i, name }));
  return { tacg_cards_v1: { roster, types, assignments: Object.fromEntries(roster.flatMap(r => types.map(t => [r + '|' + t.id, true]))),
    rooms: [{ id: 'r1', name: 'Room 12', capacity: 60, proctor: 'Mr. Proctor' }], roomOf: Object.fromEntries(roster.map(r => [r, 'r1'])) } };
};
const trip = list => ({ 'gvb-field-trip:list': ['Zoo'], 'gvb-field-trip:data:Zoo': { destination: 'City Zoo', tripStartDate: '2026-12-09', tripEndDate: '2026-12-09', collected: Object.fromEntries(list.map(n => [n, { returned: true }])) } });
const people = (n, stem, sub) => ({ sdb_directory_v1: names(n, stem).map((name, i) => ({ id: 'p' + i, name, room: 'Room ' + (100 + i), ext: '4' + String(i).padStart(3, '0'), subject: sub })) });

// [label, layout ids, seed, expected rows by section id (text to look for in order), pages-min]
const CASES = [
  ['attendance, 40 students', ['attendance-blank'], { np_rosters: { 'Period 1': names(40) } }, 2],
  ['attendance, 40 long names', ['attendance-blank'], { np_rosters: { 'Period 1': longNames(40) } }, 3],
  ['attendance, three classes of 40', ['attendance-blank'], { np_rosters: { A: names(40, 'Ann '), B: names(40, 'Bea '), C: names(40, 'Cal ') } }, 6],
  ['class rosters, 40 students', ['class-rosters'], { np_rosters: { 'Period 1': names(40) } }, 2],
  ['class rosters, 90 long names', ['class-rosters'], { np_rosters: { 'Period 1': longNames(90) } }, 4],
  ['key contacts, 45 people', ['key-contacts'], people(45, 'Person Name ', 'Mathematics'), 2],
  ['key contacts, 45 long names and subjects', ['key-contacts'], people(45, LONG, 'Interdisciplinary Studies of Mathematics and Science'), 3],
  ['proctor list, 60 students', ['proctor-lists'], proctor(60, 'Student Number ', false), 3],
  ['proctor list, 120 students in one room', ['proctor-lists'], proctor(120, 'Student Number ', false), 6],
  ['proctor list, 60 long names, four accommodations each', ['proctor-lists'], proctor(60, LONG, true), 4],
  ['trip list, 120 students', ['trip-today'], trip(names(120)), 4],
  ['trip list, 120 long names', ['trip-today'], trip(longNames(120)), 4],
  ['Emergency binder with a 40-student class', ['emergency-info', 'sub-plan', 'hall-pass-log', 'class-rosters'], { np_rosters: { 'Period 1': names(40) }, 'subPlanBuilder.standingDetails.v1': { teacherName: 'Ms. Example', roomNumber: '214', fireRoute: 'East door' } }, 2],
  ['Testing day', ['proctor-lists', 'attendance-blank', 'key-contacts', 'emergency-info'], { ...proctor(40, 'Student Number ', true), ...people(30, 'Person Name ', 'Art'), np_rosters: { 'Period 1': names(40) }, 'subPlanBuilder.standingDetails.v1': { teacherName: 'Ms. Example', roomNumber: '214', fireRoute: 'East door' } }, 6],
  ['PE sub day', ['sub-plan', 'school-calendar', 'attendance-blank', 'duties-today', 'key-contacts', 'trip-today', 'emergency-info'], { np_rosters: { 'Period 1': names(40) }, ...people(30, 'Person Name ', 'Art'), ...trip(names(40)), 'subPlanBuilder.standingDetails.v1': { teacherName: 'Ms. Example', roomNumber: '214', fireRoute: 'East door' }, drb_roster_v1: { duties: [{ id: 'd1', name: 'Hallway' }], assignments: { 'd1|Wednesday': 'Amy' }, weeks: 2 } }, 6],
];

async function open090(browser, seed, ids, view) {
  const page = await prepPage(browser, BASE, view || { width: 1100, height: 900 });
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(([seed, ids]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('gvb-packet:layout.v1', JSON.stringify({ v: 1, ids }));
  }, [seed, ids]);
  await page.goto(`${BASE}/Tools/090-packet-builder.html`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}

console.log('090 / 045 — long lists page correctly');
const server = await serve(PORT);
const browser = await launch();
try {
  for (const [label, ids, seed, minPages] of CASES) {
    const page = await open090(browser, seed, ids);
    try {
      const live = await page.$$eval('#live .pb-page', ps => ps.map(p => ({ s: p.dataset.section, t: (p.querySelector('.pb-title') || {}).textContent || '', rows: p.querySelectorAll('tbody tr, li').length, text: p.textContent })));
      await page.click('#printBtn');
      await settle(page, 150);
      const printed = await page.$$eval('#printArea .pb-page', ps => ps.length);
      eq(printed, live.length, `${label}: Print builds the pages the live preview shows`);
      ok(live.length >= minPages, `${label}: it is at least ${minPages} pages (${live.length})`);
      const pdf = pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
      eq(pdf, printed, `${label}: Chromium's PDF has the ${printed} pages 090 counts`);
      await page.click('#previewBtn');
      await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
      eq(Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages')), printed, `${label}: the Preview dialog counts them too`);
      await page.keyboard.press('Escape');
      // a page after the first of a section names its place and the section's heading comes again
      for (const id of new Set(live.map(p => p.s))) {
        const mine = live.filter(p => p.s === id);
        if (mine.length < 2) continue;
        ok(mine.every(p => /\(\d+( of \d+)?\)$/.test(p.t)), `${label}: ${id}: every page of a long list says which page it is (${mine.map(p => p.t).join(' | ')})`);
        if (id === 'proctor-lists') ok(mine.every(p => /Room 12 — proctor: Mr\. Proctor/.test(p.text) && /Test \/ date/.test(p.text)), `${label}: the room, the proctor and the test line repeat on each page`);
        if (id === 'trip-today') ok(mine.every(p => /City Zoo/.test(p.text)), `${label}: the destination heads each page`);
        if (id !== 'trip-today') ok(await page.$$eval(`#printArea .pb-page[data-section="${id}"] table`, ts => ts.every(t => t.querySelector('thead th'))), `${label}: ${id}: the column heads repeat on every page`);
      }
    } finally { await page.context().close(); }
  }

  // every row once, in order, nothing dropped by the paging
  {
    const page = await open090(browser, { np_rosters: { 'Period 1': names(40) }, ...people(45, 'Person Name ', 'Art'), ...proctor(120, 'Pupil ', false), ...trip(names(120, 'Trip Kid ')) }, ['attendance-blank', 'key-contacts', 'proctor-lists', 'trip-today']);
    const rows = id => page.$$eval(`#live .pb-page[data-section="${id}"] tbody tr td:first-child, #live .pb-page[data-section="${id}"] li`, es => es.map(e => e.textContent));
    eq(await rows('attendance-blank'), names(40), 'attendance: 40 students, each once, in order');
    eq(await rows('key-contacts'), names(45, 'Person Name '), 'key contacts: 45 people, each once, in order');
    eq(await rows('proctor-lists'), names(120, 'Pupil '), 'proctor list: 120 students in one room, each once, in order (the old cap dropped 61-120)');
    eq(await rows('trip-today'), names(120, 'Trip Kid '), 'trip list: 120 students, each once, in order');
    ok((await page.$eval('#live', e => e.textContent)).split('120 students with a returned slip').length === 2, 'trip list: the total is said once');
    await page.context().close();
  }

  // 045: Key Contacts and Today's Duties pages, each one sheet
  for (const [label, dir] of [['45 people', people(45, 'Person Name ', 'Mathematics')], ['45 long names', people(45, LONG, 'Interdisciplinary Studies of Mathematics and Science')]]) {
    const page = await prepPage(browser, BASE, { width: 1300, height: 1000 });
    await page.clock.setFixedTime(NOW);
    await page.addInitScript(([seed]) => {
      window.print = () => {};
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
      localStorage.setItem('gvb-sub-binder:included-sections.v1', JSON.stringify({ contacts: true, duties: true }));
    }, [{ ...dir, drb_roster_v1: { duties: [{ id: 'd1', name: 'Hallway' }], assignments: { 'd1|Wednesday': 'Amy' }, weeks: 2 } }]);
    await page.goto(`${BASE}/Tools/045-sub-binder-generator.html`, { waitUntil: 'load' });
    await settle(page, 300);
    try {
      await page.click('#printBtn');
      await settle(page, 150);
      const pages = await page.$$eval('#printArea .page', ps => ps.map(p => p.querySelector('h2').textContent));
      const kc = pages.filter(t => /^Key Contacts/.test(t));
      ok(kc.length >= 2, `045, ${label}: key contacts run over ${kc.length} pages`);
      ok(kc.every((t, i) => t === (kc.length > 1 ? `Key Contacts (${i + 1} of ${kc.length})` : 'Key Contacts')), `045, ${label}: and each says which page it is (${kc.join(' | ')})`);
      ok(await page.$$eval('#printArea .page', ps => ps.filter(p => /^Key Contacts/.test(p.querySelector('h2').textContent)).every(p => p.querySelector('thead th'))), `045, ${label}: the column heads repeat`);
      eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false })), pages.length, `045, ${label}: Chromium's PDF has the ${pages.length} pages 045 prints`);
    } finally { await page.context().close(); }
  }
} finally { await browser.close(); server.close?.(); }
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
