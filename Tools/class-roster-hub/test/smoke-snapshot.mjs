// smoke-snapshot.mjs — Class Roster Hub's Student snapshot card (WG01 part b): the card, its screen and its
// printed page, on the four sources part (a) reads (flags 006, attendance 123, missing work 124, contacts 068).
//
//   node Tools/class-roster-hub/test/smoke-snapshot.mjs      (npm run test:snapshot)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (the CI fonts)
//
// A teacher prints this for a conference with a family, so the suite is about the two worst faults: another
// child's data, and a gap that looks like a clean record. It checks:
//   - nobody chosen and nothing shown at first; the card is where it does not push the roster off the screen;
//   - the full student: every source, the flags (screen only), the caps and "+N more", links to the tools;
//   - a name two children share: contacts held back on screen with 'Show them anyway', the warning above the
//     entries, 'Matched by name', closed by the next student, the range, a reload; never on the sheet;
//   - the sheet: no flag, no class name, no note, 'Not complete: ask the teacher' for what is held back, the
//     200-day sentence, a kind page for a child with nothing, ONE page for the full student (Preview pages and
//     Chromium's own PDF agree), the same with Print, the roster's own print unchanged;
//   - privacy: no key written, not in the share link, the CSV, document.title; wiped at once when the roster, the
//     student's name or the student changes, and after Print and Preview close;
//   - the projector rule: hidden (also by a storage event from another tab), Print and Preview off until 'Show here';
//   - 360 px wide: no sideways scroll; text stays in its box at 1280x720, 1024x768 and 360 wide.
// No console errors. Every name is invented. Exits 1 on any failure.
import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';
import { seedWorld } from './_snapshot-seed.mjs';

const PORT = 11610;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/006-class-roster-hub.html';
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
console.log('Class Roster Hub: Student snapshot');

async function open(opts = {}, size = { width: 1280, height: 900 }) {
  const page = await prepPage(browser, BASE, size);
  const world = await seedWorld(page, PAGE, opts);
  await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 400);
  return { page, world };
}
const pick = async (page, name) => { await page.selectOption('#snapStudent', { label: name }); await settle(page, 150); };
const body = page => page.innerText('#snapBody');
const sheetText = page => page.evaluate(() => document.getElementById('snapPrintArea').innerText);
const stubPrint = page => page.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
const previewCount = async page => {
  await page.click('#snapPreviewBtn');
  await page.waitForFunction(() => { const s = document.querySelector('.pk-preview-status'); return s && /^Page \d+ of \d+/.test(s.textContent); }, null, { timeout: 15000 });
  const n = await page.evaluate(() => Number(/of (\d+)/.exec(document.querySelector('.pk-preview-status').textContent)[1]));
  return n;
};
const closePreview = async page => { await page.click('.pk-preview-close'); await settle(page, 150); };

/* ── 1. nobody chosen ─────────────────────────────────────────────────── */
{
  const { page } = await open();
  const card = await page.evaluate(() => { const c = document.getElementById('snapshotCard').getBoundingClientRect(), r = document.querySelector('.editor .card').getBoundingClientRect(); return { cTop: c.top, rTop: r.top, rBottom: r.bottom }; });
  eq(await body(page), '', 'nobody chosen: nothing shown');
  eq(await page.inputValue('#snapStudent'), '', 'nobody chosen: the picker is on its first line');
  eq([await page.isDisabled('#snapPrintBtn'), await page.isDisabled('#snapPreviewBtn')], [true, true], 'nobody chosen: Print and Preview are off');
  ok(card.rTop < 400 && card.cTop < 400, `the roster stays on the first screen beside the card (roster top ${card.rTop}, card top ${card.cTop})`);
  const opts = await page.$$eval('#snapStudent option', o => o.map(x => x.textContent));
  eq(opts, ['Choose a student…', 'Marco Polo', 'Ada Lovelace', 'Mansa Musa', 'Sam Lee', 'Ida B Wells', 'Zheng He'], 'the picker holds this roster only');
  const keysBefore = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort()));
  const valuesBefore = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k))));
  const titleBefore = await page.title();

  /* ── 2. the full student on the screen ────────────────────────────── */
  await pick(page, 'Marco Polo');
  let t = await body(page);
  ok(/Flags/.test(t) && /Do not cold call\s+Yes/.test(t) && /Only on your screen/.test(t), 'screen: the flags show, with a line that they are never printed');
  ok(/8 absences/.test(t) && /4 tardies/.test(t) && /2 days excused/.test(t), 'screen: attendance counts');
  ok(/\+4 more/.test(t) && /11 assignments/.test(t) && /7 contacts/.test(t) && /\+2 more/.test(t), 'screen: the reader\'s caps are said (+4 more, +2 more)');
  eq(await page.$$eval('#snapBody .snap-h a', a => a.map(x => x.getAttribute('href'))), ['123-attendance-lunch-count.html', '124-missing-work-tracker.html', '068-parent-contact-log.html'], 'screen: each source heading links to its tool (flags do not link to themselves)');
  ok(/Matched by name/.test(await page.innerText('#snapBody section[data-source="contacts"] .snap-h')), 'screen: contacts matched by name say so');
  ok(!/Matched by name/.test(await page.innerText('#snapBody section[data-source="attendance"] .snap-h')), 'screen: ... and attendance matched by id does not');
  eq([await page.isDisabled('#snapPrintBtn'), await page.isDisabled('#snapPreviewBtn')], [false, false], 'Print and Preview are on once a student is chosen');
  /* range */
  await page.selectOption('#snapRange', 'all'); await settle(page, 150);
  ok(/Marco Polo|Absent/.test(await body(page)), 'a range change redraws');

  /* ── 3. nothing written, nothing carried ──────────────────────────── */
  await page.selectOption('#snapRange', '30d');
  eq(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort())), keysBefore, 'privacy: no key was added to storage');
  eq(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => localStorage.getItem(k)))), valuesBefore, 'privacy: no value in storage changed');
  eq(await page.title(), titleBefore, 'privacy: document.title is not changed');
  const link = await page.evaluate(async () => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
    document.getElementById('shareBtn').click();
    await new Promise(r => setTimeout(r, 300));
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    await new Promise(r => setTimeout(r, 100));
    window.Share.close();
    return captured;
  });
  const payload = await page.evaluate(u => JSON.stringify(window.StateLink.decodeState(new URL(u).searchParams.get('roster'))), link);
  ok(!/Absent|Tardy|monsoon|Worksheet|Phone call|crh_flags|"sel"/.test(payload) && !/Marco[^"]*"[^]*Check-in/.test(payload), 'privacy: the share link holds the roster only');
  const csv = await downloadText(page, '#exportCsvBtn');
  ok(!/Absent|Tardy|monsoon|Worksheet|Phone call|Check-in|Reached a guardian/.test(csv), 'privacy: the CSV holds no snapshot field');
  const rosterPrint = async () => { await page.click('#printBtn'); const t2 = await page.evaluate(() => document.getElementById('printArea').innerText); return t2; };
  await stubPrint(page);
  const rp1 = await rosterPrint();
  ok(!/Absent|Worksheet|Check-in/.test(rp1) && /Marco Polo/.test(rp1), 'privacy: the roster print holds the names only');

  /* ── 4. the sheet for the full student ────────────────────────────── */
  const pages = await previewCount(page);
  eq(pages, 1, 'Preview pages = 1 for the full student');
  const sheet = await sheetText(page);
  ok(/Marco Polo/.test(sheet) && /Period 2 Geography/.test(sheet) && /Printed/.test(sheet) && /Last 30 days/.test(sheet), 'sheet: header has the name, class, range and printed date');
  ok(!/Do not cold call|Absent today|Only on your screen/.test(sheet), 'sheet: no flag');
  ok(/\+2 more/.test(sheet) && /\+4 more|\+3 more/.test(sheet), 'sheet: +N more from the totals');
  ok(/Matched by name/.test(sheet), 'sheet: matched by name stands beside contacts');
  eq(await page.title(), titleBefore, 'document.title is not the child\'s name while the preview is open');
  await closePreview(page);
  eq(await page.evaluate(() => document.getElementById('snapPrintArea').textContent), '', 'wiped after Preview is closed');
  eq(await page.evaluate(() => !!document.getElementById('pk-page-style')), false, 'the @page rule PrintKit wrote is gone with it');
  await stubPrint(page);
  await page.click('#snapPrintBtn'); await settle(page, 200);
  ok(!/Ada Lovelace|Zheng He/.test(await sheetText(page)) && !(await page.$eval('#printArea', e => e.classList.contains('active'))), "the roster printed a moment ago is not on the child's page");
  eq(await page.evaluate(() => window.__prints), 1, 'Print snapshot prints once');
  const pdf = pdfPages(await page.pdf({ preferCSSPageSize: true }));
  eq(pdf, 1, "Chromium's PDF of the sheet is 1 page");
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 100);
  eq(await page.evaluate(() => document.getElementById('snapPrintArea').textContent), '', 'wiped after Print');
  const rp2 = await rosterPrint();
  eq(rp2, rp1, 'the roster print is the same after a snapshot was printed');
  ok(await page.evaluate(() => !document.getElementById('pk-page-style')), 'no @page rule left for the roster print');
  await page.close();
}

/* ── 4b. the worst case still fits one page: every cell at its longest ─── */
{
  const extra = `
    const long = n => ('Wwwwwwww iiiii mmmmm ').repeat(10).slice(0, n);
    const es = JSON.parse(localStorage.getItem('pcl_entries_v1')).filter(e => e.student !== 'Marco Polo');
    for (let n = 1; n <= 9; n++) es.push({ id: 'z' + n, student: 'Marco Polo', date: iso(n), method: long(40), reason: long(120), initials: 'T', outcome: long(200) });
    localStorage.setItem('pcl_entries_v1', JSON.stringify(es));
    const m = JSON.parse(localStorage.getItem('mwt_v1')); m.data.sections[P2].assignments.forEach(a => { a.title = long(200) + a.id; });
    localStorage.setItem('mwt_v1', JSON.stringify(m));`;
  const { page } = await open({ extra });
  await stubPrint(page);
  await pick(page, 'Marco Polo');
  eq(await previewCount(page), 1, 'longest cells in every row: Preview pages = 1');
  await closePreview(page);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok(/\u2026/.test(await sheetText(page)), 'long cells are cut with an ellipsis on the sheet');   // read first: the PDF run fires afterprint, which wipes the sheet
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, "longest cells in every row: Chromium's PDF is 1 page");
  await page.close();
}

/* ── 5. a name two children share ─────────────────────────────────────── */
{
  const { page } = await open();
  await stubPrint(page);
  await pick(page, 'Sam Lee');
  let t = await body(page);
  ok(/Also on Period 4 Civics/.test(t), 'screen: the teacher is told which other class');
  ok(await page.isVisible('#snapShowHeldBtn'), "screen: a 'Show them anyway' button");
  eq(await page.$$eval('#snapBody section[data-source="contacts"] tr', r => r.length), 0, 'screen: the entries are held back');
  // the sheet
  await page.click('#snapPreviewBtn'); await settle(page, 600);
  let sheet = await sheetText(page);
  ok(/Not complete: ask the teacher/.test(sheet), "sheet: 'Not complete: ask the teacher' for the held back source");
  ok(!/Period 4|Civics|Left a message|Sent a reminder|names only/.test(sheet), 'sheet: no other class and no entry');
  await closePreview(page);
  // show anyway
  await page.click('#snapShowHeldBtn'); await settle(page, 150);
  t = await body(page);
  const order = await page.evaluate(() => { const s = document.querySelector('#snapBody section[data-source="contacts"]'); const w = s.querySelector('[data-snap="held-warning"]'), tb = s.querySelector('table'); return { warn: w && w.textContent, before: !!(w && tb && (w.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
  eq(order, { warn: 'These may be about another student of the same name', before: true }, "screen: 'These may be about another student of the same name' stands above the entries");
  ok(/Left a message/.test(t) && /Sent a reminder/.test(t), 'screen: the entries show');
  ok(/Matched by name/.test(await page.innerText('#snapBody section[data-source="contacts"] .snap-h')), 'screen: matched by name');
  eq(await page.isVisible('#snapShowHeldBtn'), false, 'screen: the button is gone once used');
  // still never on the sheet
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/Not complete/.test(sheet) && !/Left a message|Sent a reminder|another student of the same name/.test(sheet), 'sheet: shown on the screen, still not on the paper');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  // closes with the range
  await page.selectOption('#snapRange', 'all'); await settle(page, 150);
  ok(!/Left a message/.test(await body(page)) && await page.isVisible('#snapShowHeldBtn'), 'screen: a range change closes it');
  await page.click('#snapShowHeldBtn');
  await pick(page, 'Ada Lovelace');
  await pick(page, 'Sam Lee');
  ok(!/Left a message/.test(await body(page)), 'screen: the next student closes it');
  await page.click('#snapShowHeldBtn');
  await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 400);
  eq(await body(page), '', 'a reload: nobody chosen, nothing shown, nothing remembered');
  await pick(page, 'Sam Lee');
  ok(!/Left a message/.test(await body(page)), 'a reload does not remember "Show them anyway"');
  await page.close();
}

/* ── 6. the child with nothing, a child with a record of zero, the 200 days ── */
{
  const { page } = await open();
  await stubPrint(page);
  await pick(page, 'Ida B Wells');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  let sheet = await sheetText(page);
  ok(/Nothing is recorded for Ida B Wells/.test(sheet) && !/Absent today|Yes/.test(sheet), 'sheet: a child with nothing gets one kind sentence, and no flag');
  eq(await page.$$eval('#snapPrintArea table', t => t.length), 0, 'sheet: no empty tables');
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'sheet: the child with nothing is one page');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await pick(page, 'Mansa Musa');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/0 absences/.test(sheet) && /No record found/.test(sheet), 'sheet: a real zero is a zero, and a missing source says "No record found."');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await pick(page, 'Zheng He');
  await page.selectOption('#snapRange', 'all'); await settle(page, 150);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/Attendance is kept for the last 200 days/.test(sheet), 'sheet: all dates says 123 keeps 200 days');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.close();
}

/* ── 7. wiped at once ────────────────────────────────────────────────── */
{
  const { page } = await open();
  const wiped = async label => {
    eq([await body(page), await page.evaluate(() => document.getElementById('snapPrintArea').textContent), await page.$('dialog.pk-preview') === null, await page.inputValue('#snapStudent')], ['', '', true, ''], label);
  };
  await stubPrint(page);
  await pick(page, 'Marco Polo'); await page.click('#snapPreviewBtn'); await settle(page, 500);
  await page.selectOption('#rosterSwitch', 'Period 4 Civics'); await settle(page, 300);
  await wiped('another roster: the page, the print area and the preview are empty at once');
  await page.selectOption('#rosterSwitch', 'Period 2 Geography'); await settle(page, 300);
  await pick(page, 'Marco Polo'); await page.click('#snapPrintBtn');
  await page.fill('.stu-row:nth-child(1) input.nm', 'Marco Pollo'); await settle(page, 100);
  await wiped("the student's name typed over: wiped");
  await page.fill('.stu-row:nth-child(1) input.nm', 'Marco Polo'); await settle(page, 100);
  eq(await page.$$eval('#snapStudent option', o => o.length), 7, 'put back as it was it is offered again');
  await pick(page, 'Marco Polo');
  await page.click('.stu-row:nth-child(1) [data-del]'); await settle(page, 150);
  await wiped('the student removed from the list: wiped');
  ok(!(await page.$$eval('#snapStudent option', o => o.map(x => x.textContent))).includes('Marco Polo'), 'and no longer offered');
  await page.close();
}

/* ── 8. the projector ────────────────────────────────────────────────── */
{
  const { page } = await open({ projector: true });
  await stubPrint(page);
  ok(await page.isVisible('#snapProjector') && /Hidden while Command Center is in projector mode/.test(await page.innerText('#snapProjector')), 'projector: the card says it is hidden');
  await pick(page, 'Marco Polo');
  eq(await body(page), '', 'projector: nothing of the student is on the page');
  ok(!/Marco/.test(await page.evaluate(() => document.getElementById('snapshotCard').innerText.replace(/Marco Polo/g, '').length ? document.getElementById('snapBody').innerHTML : '')), 'projector: not in the body markup either');
  eq([await page.isDisabled('#snapPrintBtn'), await page.isDisabled('#snapPreviewBtn')], [true, true], 'projector: Print and Preview are off');
  await page.click('#snapShowHereBtn'); await settle(page, 150);
  ok(/8 absences/.test(await body(page)), "projector: 'Show here' shows it");
  eq([await page.isDisabled('#snapPrintBtn'), await page.isVisible('#snapProjector')], [false, false], "projector: ... and turns Print on");
  // another tab switches it on while the card is open
  const other = await page.context().newPage();
  await other.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await other.evaluate(() => localStorage.setItem('gvb-command-center:settings', JSON.stringify({ projector: false })));
  await settle(page, 200);
  eq(await body(page) !== '', true, 'projector off in another tab: still shown');
  await page.click('#snapPrintBtn'); await settle(page, 100);
  await other.evaluate(() => localStorage.setItem('gvb-command-center:settings', JSON.stringify({ projector: true })));
  await settle(page, 400);
  eq([await body(page), await page.evaluate(() => document.getElementById('snapPrintArea').textContent), await page.isDisabled('#snapPrintBtn'), await page.isVisible('#snapProjector')], ['', '', true, true], 'projector switched on in another tab: hidden at once, sheet wiped, Print off');
  await other.close(); await page.close();
}

/* ── 9. fits: no sideways scroll and every text inside its box ─────────── */
for (const [w, h] of [[1280, 720], [1024, 768], [360, 800]]) {
  const { page } = await open({}, { width: w, height: h });
  for (const who of ['Marco Polo', 'Sam Lee']) {
    await pick(page, who);
    if (who === 'Sam Lee') await page.click('#snapShowHeldBtn');
    const r = await page.evaluate(() => {
      const de = document.documentElement, card = document.getElementById('snapshotCard');
      const bad = [];
      card.querySelectorAll('*').forEach(e => {
        if (!e.offsetParent && e.tagName !== 'BODY') return;
        const cs = getComputedStyle(e);
        if (cs.display === 'inline') return;
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible') bad.push(e.tagName + '.' + e.className + ' ' + e.scrollWidth + '>' + e.clientWidth);
        const b = e.getBoundingClientRect(), c = card.getBoundingClientRect();
        if (b.width > 0 && (b.right > c.right + 1 || b.left < c.left - 1)) bad.push('outside ' + e.tagName + '.' + e.className + ' ' + Math.round(b.right) + '>' + Math.round(c.right));
      });
      return { sideways: de.scrollWidth - de.clientWidth, bad: bad.slice(0, 5) };
    });
    ok(r.sideways <= 0, `${w}px wide, ${who}: no sideways scroll (${r.sideways})`);
    eq(r.bad, [], `${w}px wide, ${who}: every text inside the card`);
  }
  await page.close();
}

console.log(`${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
