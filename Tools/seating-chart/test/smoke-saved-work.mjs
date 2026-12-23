// smoke-saved-work.mjs — 005 Seating Chart Generator: a saved chart that cannot be read is kept (AI-467).
//
//   node Tools/seating-chart/test/smoke-saved-work.mjs   (npm run test:seating-saved-work)
//
// Every chart lives in ONE record (seating-chart-v1). Before this, a record that could not be read (bad JSON, null, not a
// chart, a sections list that is empty or has an entry that is not a section) was replaced by the blank chart at boot and
// the old text, with its students' names and photo references, was gone. Pinned: the unreadable text is kept inside the
// same record under `rescued`, as it was; it stays kept after another load and save; a second unreadable text keeps the
// first inside it; the page says once, plainly, that a record could not be read and was kept (and says nothing about a
// chart that reads fine); the text is never in the chart the page holds, in a file it saves, or on the page; "Erase saved
// data" removes it with the rest; a chart that reads fine is saved with the same fields, nothing added; the photos the kept
// text names are still named in the raw text the boot clean-up reads; at 360 px the page does not scroll sideways.
//
// Port 10914. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';

const PORT = 10914;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '005-Seating%20Chart%20Generator.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'seating-chart-v1';
const REF = 'idb:h' + 'e'.repeat(32);
const chart = (name = 'Period 3', photo = '') => ({
  __v: 1, active: 'p1', theme: 'light', zoom: 'fit', lastFirst: false, numbered: false, mirror: false,
  printNames: true, printPhotos: true, printViolations: true, currentQuarter: 'Q1',
  sections: [{ id: 'p1', name, students: [{ id: 's0', name: 'Ada Lovelace', note: '', flag: false, photo }],
    desks: [{ id: 'f0', x: 40, y: 110, rot: 0, locked: false }], assign: { f0: 's0' }, apart: [], together: [], layouts: [], history: [] }],
});
async function open(raw, { width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('seating-chart-v1', raw); } }, raw);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__seatingPhotosSettled === true, null, { timeout: 15000 }).catch(() => {});
  await settle(pg, 250);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const status = pg => pg.evaluate(() => document.getElementById('status').textContent);
const SAID = /could not be read, so it was set aside and kept/;
const edit = async pg => { await pg.evaluate(() => window.addSection()); await settle(pg, 1800); };   // the page autosaves 1.2 s after a change

try {
  const torn = `{"__v":1,"sections":[{"id":"p1","students":[{"id":"s0","name":"Avery Stone","photo":"${REF}","name":"cut o`;
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['an array', '[1,2]'], ['a number', '7'],
    ['no sections', '{"__v":1,"sections":[]}'], ['a section that is not a section', '{"__v":1,"sections":[5]}'], ['a cut-off chart', torn]]) {
    let pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    let p = await parsed(pg);
    ok(p && Array.isArray(p.sections) && p.sections.length >= 1, `saved work: ${label} opens a blank chart and saves it`);
    eq(p && p.rescued, raw, `saved work: ${label} is kept, as it was, inside the record`);
    ok(SAID.test(await status(pg)), `saved work: ${label}: the page says a saved record could not be read and was kept (${await status(pg)})`);
    await edit(pg);
    eq((await parsed(pg)).rescued, raw, `saved work: ${label} is still kept after an edit`);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => window.__seatingPhotosSettled === true, null, { timeout: 15000 }).catch(() => {});
    await settle(pg, 250);
    ok(!SAID.test(await status(pg)), `saved work: ${label}: the page does not say it again on the next load`);
    await edit(pg);
    eq((await parsed(pg)).rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  // the photos the kept text names are still named in the raw text the clean-up reads
  let pg = await open(torn);
  eq(await pg.evaluate(() => MediaDB.refsInStorage(['seating-chart-v1'])), [REF], 'saved work: a photo named by the kept text is still named in the raw text the clean-up reads');
  // the kept text is not on the page and not in a file the page saves
  ok(!(await pg.evaluate(() => document.body.innerText)).includes('Avery Stone'), 'saved work: the kept text is not shown on the page');
  const file = await downloadText(pg, '#saveBar [data-gvb="export"]', { what: 'the Save to file download' });
  ok(!file.includes('Avery Stone') && !file.includes('rescued'), 'saved work: and not in the file the page saves');
  // Erase saved data takes it with the rest
  await pg.click('#saveBar [data-gvb="reset"]'); await settle(pg, 400);
  const afterErase = await stored(pg);
  ok(afterErase === null || !afterErase.includes('Avery Stone'), 'saved work: Erase saved data removes the kept text with the rest');
  await edit(pg);
  ok(!(await stored(pg) || '').includes('Avery Stone'), 'saved work: and it does not come back at the next save');
  await pg.context().close();

  // a second unreadable text keeps the first inside it
  pg = await open('{"__v":1,"sections":5,"rescued":"FIRST"}');
  eq(JSON.parse((await parsed(pg)).rescued).rescued, 'FIRST', 'saved work: a second unreadable text does not replace the first (it is kept inside the new one)');
  await pg.context().close();

  // a chart that reads fine, and one that already holds kept text: the kept text carries on, the chart is unchanged
  pg = await open(JSON.stringify({ ...chart('Period 3', REF), rescued: 'KEPT' }));
  ok(!SAID.test(await status(pg)), 'saved work: a chart that reads fine says nothing about an unreadable one');
  await edit(pg);
  let p = await parsed(pg);
  eq(p.rescued, 'KEPT', 'saved work: text kept earlier is carried by every save');
  eq(p.sections.length, 2, 'saved work: and the chart took the edit');
  await pg.context().close();
  pg = await open(JSON.stringify(chart('Period 3', REF)));
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p).sort(), ['__v', 'active', 'currentQuarter', 'lastFirst', 'mirror', 'numbered', 'printNames', 'printPhotos', 'printViolations', 'sections', 'theme', 'zoom'], 'saved work: a chart that reads fine is saved with the same fields, nothing added');
  await pg.context().close();

  // 360 px: with the notice showing, the page does not scroll sideways
  pg = await open('{{{', { width: 360, height: 740 });
  ok(SAID.test(await status(pg)), 'saved work: 360 px: the notice is showing');
  const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `saved work: at 360 px the page does not scroll sideways (${over} px over)`);
  await pg.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
