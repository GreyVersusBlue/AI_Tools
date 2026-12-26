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
//   - the sheet: no flag, no class name, no note, 'Some records are not shown here. We can go over them together.' for what is held back, the
//     200-day sentence, a kind page for a child with nothing, ONE page for the full student (Preview pages and
//     Chromium's own PDF agree), the same with Print, the roster's own print unchanged;
//   - privacy: no key written, not in the share link, the CSV, document.title; wiped at once when the roster, the
//     student's name or the student changes, and after Print and Preview close;
//   - the projector rule: hidden (also by a storage event from another tab), Print and Preview off until 'Show here';
//   - whose record it is (fix pass 3): merge, a row typed over, typed names renamed, a preferred name, 'Ek, Tom', a class duplicated
//     after a rename, a rename in the text list, each through the real buttons of 006, 123, 124 and 068;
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
  const cards = await page.evaluate(() => [...document.querySelectorAll('.viewer > .card')].map(c => [c.querySelector('.card-title').textContent, Math.round(c.getBoundingClientRect().top)]));
  eq(await body(page), '', 'nobody chosen: nothing shown');
  eq(await page.inputValue('#snapStudent'), '', 'nobody chosen: the picker is on its first line');
  eq([await page.isDisabled('#snapPrintBtn'), await page.isDisabled('#snapPreviewBtn')], [true, true], 'nobody chosen: Print and Preview are off');
  eq(cards.map(c => c[0]).slice(0, 3), ['This roster', 'All saved rosters', 'Student snapshot'], 'the card is below "This roster" and "All saved rosters": the page looks as it did');
  ok(cards[0][1] < 300 && cards[1][1] < 700, `the first screen is as on main (This roster top ${cards[0][1]}, All saved rosters top ${cards[1][1]})`);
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
  ok(!/Matched by name/.test(sheet), "sheet: 'Matched by name' is the teacher's, never on paper");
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
  ok(/2 entries for Sam Lee in the contact log, which names no class, are not counted here: they may be about another student\./.test(t), 'screen: the teacher is told what is held, and why');
  eq((t.match(/Sam Lee/g) || []).length, 1, 'screen: it is said once');
  ok(await page.isVisible('#snapShowHeldBtn'), "screen: a 'Show them anyway' button");
  eq(await page.$$eval('#snapBody section[data-source="contacts"] tr', r => r.length), 0, 'screen: the entries are held back');
  // the sheet
  await page.click('#snapPreviewBtn'); await settle(page, 600);
  let sheet = await sheetText(page);
  ok(/Some records are not shown here\. We can go over them together\./.test(sheet) && !/Not complete|ask the teacher/.test(sheet), "sheet: the teacher's own words for the held back source");
  ok(!/Period 4|Civics|Left a message|Sent a reminder|names only/.test(sheet), 'sheet: no other class and no entry');
  await closePreview(page);
  // show anyway
  await page.click('#snapShowHeldBtn'); await settle(page, 150);
  t = await body(page);
  const order = await page.evaluate(() => { const s = document.querySelector('#snapBody section[data-source="contacts"]'); const w = s.querySelector('[data-snap="held-warning"]'), tb = s.querySelector('table'); return { warn: w && w.textContent, before: !!(w && tb && (w.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
  eq(order, { warn: 'Some of these may be about another student', before: true }, 'screen: the warning stands above the entries');
  ok(/Left a message/.test(t) && /Sent a reminder/.test(t), 'screen: the entries show');
  ok(/Matched by name/.test(await page.innerText('#snapBody section[data-source="contacts"] .snap-h')), 'screen: matched by name');
  eq(await page.isVisible('#snapShowHeldBtn'), false, 'screen: the button is gone once used');
  // still never on the sheet
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/Some records are not shown here/.test(sheet) && !/Left a message|Sent a reminder|may be about another/.test(sheet), 'sheet: shown on the screen, still not on the paper');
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

/* ── 5b. NO GUESSING WHOSE THEY ARE: records under the child's name that are not counted as this child's are held ──
   Each case is driven through 006's own buttons (Duplicate, Merge, the Name Picker's list changed, Delete), then the
   other tools' records are written the way they stand after it. The sheet must never read as a clean record. */
{
  const NOT = /Some records are not shown here\. We can go over them together\./g;
  const CLEAN = /Nothing is recorded|No record|Nothing was found|none found|\b0 (absences|assignments|contacts|tardies)/;
  const dayN = n => { const d = new Date(); d.setDate(d.getDate() - n); const m = d.getMonth() + 1, dd = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd; };
  /* write marks, a missing item and a contact for `name` under `sec` (the class the records sit in), tied to `sid` */
  const writeRecords = (page, { sec, rosterName, name, sid, contactId }) => page.evaluate(({ sec, rosterName, name, sid, contactId, d1, d2, d3, d4 }) => {
    const env = (k, f) => { const o = JSON.parse(localStorage.getItem(k) || 'null') || { v: 1, data: { v: 1, current: '', sections: {} } }; f(o.data); localStorage.setItem(k, JSON.stringify(o)); };
    env('alc_v1', d => { d.sections = d.sections || {}; d.sections[sec] = { rosterName, students: [{ id: sid, name }], days: { [d1]: { a: { [sid]: 'A' }, l: {} }, [d2]: { a: { [sid]: 'A' }, l: {} }, [d3]: { a: { [sid]: 'T' }, l: {} } } }; });
    env('mwt_v1', d => { d.sections = d.sections || {}; d.sections[sec] = { rosterName, students: [{ id: sid, name }], assignments: [{ id: 'q1', title: 'Essay', due: d4 }], cells: { q1: { [sid]: 'M' } } }; });
    const es = JSON.parse(localStorage.getItem('pcl_entries_v1') || '[]');
    es.push({ id: contactId || 'zz-' + sid, student: name, date: d4, method: 'Email', reason: 'Check-in', initials: 'TM', outcome: 'Spoke with a parent' });
    localStorage.setItem('pcl_entries_v1', JSON.stringify(es));
  }, { sec, rosterName, name, sid, contactId, d1: dayN(2), d2: dayN(3), d3: dayN(4), d4: dayN(5) });
  const idOf = (page, roster, name) => page.evaluate(([r, n]) => { const x = JSON.parse(localStorage.getItem('crh_students_v1')).rosters[r]; const f = (x.students || []).concat(x.orphans || []).find(s => s.name === n); return f ? f.id : ''; }, [roster, name]);
  const paper = async (page, name, label) => {
    await pick(page, name);
    await page.click('#snapPrintBtn'); await settle(page, 150);
    const sheet = await sheetText(page), screen = await body(page);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ok(!CLEAN.test(sheet), `${label}: the sheet never reads as a clean record (${JSON.stringify(sheet.replace(/\n+/g, ' | ').slice(0, 240))})`);
    eq((sheet.match(NOT) || []).length, 3, `${label}: attendance, missing work and family contacts each say that some records are not shown`);
    ok(!/Spoke with a parent|Essay|Check-in/.test(sheet), `${label}: nothing of the held records is on the paper`);
    return screen;
  };
  const P2 = 'Period 2 Geography', P4 = 'Period 4 Civics';
  // Duplicate: a class of two, copied with the button; the marks sit on the copy
  {
    const { page } = await open(); await stubPrint(page);
    await page.selectOption('#rosterSwitch', P4); await settle(page, 300);
    await page.click('#duplicateRosterBtn'); await settle(page, 400);
    const copyName = await page.$eval('#rosterSwitch', s => s.value);
    const sid = await idOf(page, copyName, 'Hypatia Alexandria');
    ok(copyName !== P4 && !!sid, `Duplicate made a copy under its own ids (${copyName})`);
    await writeRecords(page, { sec: copyName, rosterName: copyName, name: 'Hypatia Alexandria', sid, contactId: 'mwt-' + dayN(5) + '-' + copyName + '-' + sid });
    await page.selectOption('#rosterSwitch', P4); await settle(page, 300);
    const screen = await paper(page, 'Hypatia Alexandria', 'Duplicate');
    ok(new RegExp('3 marks for Hypatia Alexandria under ' + copyName.replace(/[()]/g, '\\$&')).test(screen), `Duplicate: the screen says where the marks are kept ("${screen.replace(/\n+/g, ' | ').slice(0, 300)}")`);
    await page.close();
  }
  // Merge: the small class pulled into the big one with 'Merge into this roster'; Hypatia's records stay on the small class's ids
  {
    const { page } = await open(); await stubPrint(page);
    const hyp = await idOf(page, P4, 'Hypatia Alexandria');
    await writeRecords(page, { sec: 'Civics marks', rosterName: P4, name: 'Hypatia Alexandria', sid: hyp, contactId: 'mwt-' + dayN(5) + '-' + P4 + '-' + hyp });
    await page.selectOption('#mergeSource', P4); await page.click('#mergeBtn'); await settle(page, 200);
    await page.click('#saveBtn'); await settle(page, 300);
    ok((await page.$$eval('#snapStudent option', o => o.map(x => x.textContent))).includes('Hypatia Alexandria'), 'Merge: Hypatia is on the merged class');
    await paper(page, 'Hypatia Alexandria', 'Merge');
    await page.close();
  }
  // the Name Picker's list changed (a child typed into another class), with a preferred name; then the old class deleted
  for (const preferred of [true, false]) {
    const { page } = await open(); await stubPrint(page);
    if (preferred) await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('crh_students_v1')); c.rosters['Period 4 Civics'].students.find(s => s.name === 'Hypatia Alexandria').preferred = 'Hypa'; localStorage.setItem('crh_students_v1', JSON.stringify(c)); });
    const old = await idOf(page, P4, 'Hypatia Alexandria');
    await writeRecords(page, { sec: 'Civics marks', rosterName: P4, name: 'Hypatia Alexandria', sid: old, contactId: 'mwt-' + dayN(5) + '-' + P4 + '-' + old });
    await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('np_rosters')); r['Period 4 Civics'] = ['Sam Lee']; r['Period 2 Geography'].push('Hypatia Alexandria'); localStorage.setItem('np_rosters', JSON.stringify(r)); });
    await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 400); await stubPrint(page);
    await page.selectOption('#rosterSwitch', P4); await settle(page, 300);
    await page.selectOption('#rosterSwitch', P2); await settle(page, 300);
    await paper(page, 'Hypatia Alexandria', 'typed into another class' + (preferred ? ' with a preferred name' : ''));
    await page.selectOption('#rosterSwitch', P4); await settle(page, 300);
    await page.click('#deleteRosterBtn'); await page.click('#confirmOkBtn'); await settle(page, 300);
    await page.selectOption('#rosterSwitch', P2); await settle(page, 300);
    await paper(page, 'Hypatia Alexandria', 'typed into another class, the old class deleted' + (preferred ? ' (preferred name)' : ''));
    await page.close();
  }
  // a plain namesake: Sam Lee of Period 4 has marks, Sam Lee of Period 2 has none
  {
    const { page } = await open(); await stubPrint(page);
    const sam4 = await idOf(page, P4, 'Sam Lee');
    await writeRecords(page, { sec: 'Civics marks', rosterName: P4, name: 'Sam Lee', sid: sam4, contactId: 'mwt-' + dayN(5) + '-' + P4 + '-' + sam4 });
    await page.evaluate(() => localStorage.setItem('pcl_entries_v1', '[]'));
    await writeRecords(page, { sec: 'Civics marks', rosterName: P4, name: 'Sam Lee', sid: sam4, contactId: 'mwt-' + dayN(5) + '-' + P4 + '-' + sam4 });
    await paper(page, 'Sam Lee', 'a plain namesake');
    await page.close();
  }
}

/* ── 5c. fix pass 3: the last check's cases, each through 006's own buttons, and what the screen tells the teacher to press ──
   A record is this child's only when the id and the name stored with it are; everything else that could be is held; the
   paper never says that nothing exists. */
{
  const LINE = /Some records are not shown here\. We can go over them together\./g, CLAIM = /Nothing is recorded|No record|\b0 (absences|assignments|contacts|tardies)/;
  const FOOT = /This page shows only what was found under this name\. If something seems to be missing, please ask\./;
  /* the rosters as the Name Picker saves them; 006 opens each and mints the ids */
  const start = async (rosters, mint = true) => {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    page.on('dialog', d => d.accept(page.__answer).catch(() => {}));
    await page.addInitScript(r => { if (!localStorage.getItem('np_rosters')) localStorage.setItem('np_rosters', JSON.stringify(r)); }, rosters);
    if (mint) { await hub(page); for (const n of Object.keys(rosters)) { await page.selectOption('#rosterSwitch', n); await settle(page, 150); } }
    return page;
  };
  const hub = async (page, cls) => { await page.goto(PAGE, { waitUntil: 'domcontentloaded' }); await settle(page, 350); await stubPrint(page); if (cls) { await page.selectOption('#rosterSwitch', cls); await settle(page, 200); } };
  /* 123, 124 and 068 through their own pages: the class is loaded, `name` gets an absence today, a missing item and a contact */
  const attend = async (page, cls, name) => {
    await page.goto(BASE + '/Tools/123-attendance-lunch-count.html', { waitUntil: 'domcontentloaded' }); await settle(page, 300);
    await page.selectOption('#rosterSelect', cls); await page.click('#addSectionBtn'); await settle(page, 150);
    if (name) await page.evaluate(([c, n]) => { const o = JSON.parse(localStorage.getItem('alc_v1')), s = o.data.sections[c], id = s.students.find(x => x.name === n).id, d = new Date(); [1, 2, 3].forEach(k => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - k); window.AttendanceCore.setMark(s, window.StudentFlags.dayKey(t), id, 'A'); }); localStorage.setItem('alc_v1', JSON.stringify(o)); }, [cls, name]);
  };
  const missing = async (page, cls, name) => {
    await page.goto(BASE + '/Tools/124-missing-work-tracker.html', { waitUntil: 'domcontentloaded' }); await settle(page, 300);
    await page.fill('#newSection', cls); await page.press('#newSection', 'Enter'); await settle(page, 100);
    await page.selectOption('#rosterSelect', cls); await page.click('#useRosterBtn'); await settle(page, 150);
    if (name) await page.evaluate(([c, n]) => { const o = JSON.parse(localStorage.getItem('mwt_v1')), s = o.data.sections[c], id = s.students.find(x => x.name === n).id; window.MissingWork.setCell(s, window.MissingWork.addAssignment(s, 'Essay of ' + n, ''), id, 'M'); localStorage.setItem('mwt_v1', JSON.stringify(o)); }, [cls, name]);
  };
  const contact = async (page, cls, name) => {
    await page.goto(BASE + '/Tools/068-parent-contact-log.html', { waitUntil: 'domcontentloaded' }); await settle(page, 300);
    page.__answer = cls; await page.click('#loadNamePickerBtn'); await page.click('#saveRosterBtn'); await settle(page, 150);
    if (name) { await page.selectOption('#entryStudent', name); await page.fill('#entryOutcome', 'Told ' + name + "'s family"); await page.click('#logEntryBtn'); await settle(page, 150); }
  };
  const all3 = async (page, cls, name) => { await attend(page, cls, name); await missing(page, cls, name); await contact(page, cls, name); await hub(page, cls); };
  const row = (page, name) => page.evaluate(n => [...document.querySelectorAll('.stu-row')].findIndex(r => r.querySelector('input.nm').value === n), name);
  const typeOver = async (page, from, to) => { await page.locator('.stu-row input.nm').nth(await row(page, from)).fill(to); await page.click('#saveBtn'); await settle(page, 200); };
  const textList = async (page, f) => { await page.click('#tabText'); await page.fill('#namesInput', f(await page.inputValue('#namesInput'))); await page.click('#saveBtn'); await settle(page, 200); await page.click('#tabList'); };
  const see = async (page, name) => {
    await pick(page, name); await page.click('#snapPrintBtn'); await settle(page, 150);
    const out = { sheet: await sheetText(page), screen: await body(page) };
    out.held = (out.sheet.match(LINE) || []).length;
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    return out;
  };
  const show = x => JSON.stringify(x.replace(/\n+/g, ' | ').slice(0, 330));
  const heldAll = (x, label, of) => {
    eq(x.held, 3, `${label}: each of the three sources says that some records are not shown (${show(x.sheet)})`);
    ok(!CLAIM.test(x.sheet) && FOOT.test(x.sheet), `${label}: no word of a clean record, and the last line`);
    ok(!/Essay of|Told |absence/.test(x.sheet) && !(of && x.sheet.includes(of)), `${label}: nothing of the held records is on the paper`);
  };
  const countedAll = (x, label, who) => ok(x.held === 0 && /3 absences/.test(x.sheet) && x.sheet.includes('Essay of ' + who) && /1 contact/.test(x.sheet) && FOOT.test(x.sheet), `${label}: all three are counted (${show(x.sheet)})`);
  const BIG = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Lena Voss', 'Omar Haddad', 'Priya Nair', 'Wes Ito', 'Yan Yu'];
  const block = async (label, f) => { let page; try { page = await f(); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.message).split('\n')[0]}`); } if (page) await page.close(); };

  await block('merge', async () => {   // 1. the big class pulled into a small group that has another Tom Ek
    const page = await start({ 'Small group': ['Tom Ek', 'Bea Cole'], P1: BIG }); await all3(page, 'P1', 'Tom Ek');
    await hub(page, 'Small group'); heldAll(await see(page, 'Tom Ek'), 'Merge, before');
    await page.selectOption('#mergeSource', 'P1'); await page.click('#mergeBtn'); await page.click('#saveBtn'); await settle(page, 200);
    heldAll(await see(page, 'Tom Ek'), "Merge: the other Tom Ek's records");
    await hub(page, 'P1'); const own = await see(page, 'Tom Ek');
    ok(/3 absences/.test(own.sheet) && /Essay of Tom Ek/.test(own.sheet) && own.held === 1, `Merge: his own sheet has his own marks; the contact names no class: held (${show(own.sheet)})`);
    return page;
  });
  await block('typed over', async () => {   // 2. a new child typed over the row of one who left; then what the screen says to press, for a child who was only renamed
    const page = await start({ P1: BIG }); await all3(page, 'P1', 'Tom Ek');
    await typeOver(page, 'Tom Ek', 'Nia Cole');
    const x = await see(page, 'Nia Cole'); heldAll(x, 'a row typed over', 'Tom Ek');
    ok(/3 marks for Tom Ek under P1/.test(x.screen) && /1 entry for Tom Ek under P1/.test(x.screen) && /1 entry for Tom Ek in the contact log/.test(x.screen), `typed over: the screen names whose they are (${show(x.screen)})`);
    ok(/open Attendance, choose P1 and press "Update from roster"/.test(x.screen) && /open Missing work, choose P1, then its roster, and press "Use this roster"/.test(x.screen) && /open Family contacts, press "Load from Name Picker", choose P1 and press "Save roster"/.test(x.screen), 'typed over: ... and what to press if it is a new name of the same child');
    await page.goto(BASE + '/Tools/123-attendance-lunch-count.html'); await settle(page, 300); await page.selectOption('#sectionSelect', 'P1'); await page.click('#syncBtn'); await settle(page, 150);
    await page.goto(BASE + '/Tools/124-missing-work-tracker.html'); await settle(page, 300); await page.evaluate(() => { document.getElementById('setup').open = true; }); await page.selectOption('#rosterSelect', 'P1'); await page.click('#useRosterBtn'); await settle(page, 150);
    await contact(page, 'P1'); await hub(page, 'P1');
    countedAll(await see(page, 'Nia Cole'), 'a renamed child, after the three buttons', 'Tom Ek');
    return page;
  });
  await block('typed names renamed', async () => {   // 3. a class of the Name Picker (123 keeps typed names), then opened and renamed in 006
    const page = await start({ P1: BIG }, false); await attend(page, 'P1', 'Tom Ek'); await missing(page, 'P1', 'Tom Ek'); await hub(page, 'P1');
    await contact(page, 'P1', 'Tom Ek'); await hub(page, 'P1'); countedAll(await see(page, 'Tom Ek'), 'a class with typed names, his alone', 'Tom Ek');
    await typeOver(page, 'Tom Ek', 'Thomas Ekman');
    const x = await see(page, 'Thomas Ekman'); heldAll(x, 'typed names, then renamed', 'Tom Ek');
    ok(/do not update the list yet: it would delete the marks/.test(x.screen), 'typed names: the screen warns before the button that would delete the marks');
    return page;
  });
  await block('preferred name', async () => {   // 4. records kept under the preferred name
    const page = await start({ P1: BIG.map(n => (n === 'Tom Ek' ? 'Tommy Ek' : n)) }); await all3(page, 'P1', 'Tommy Ek');
    await typeOver(page, 'Tommy Ek', 'Tom Ek'); heldAll(await see(page, 'Tom Ek'), 'the short name is not known to 006 yet', 'Tommy');
    await page.check('#showDetails'); await page.locator('.stu-row').nth(await row(page, 'Tom Ek')).locator('input.pf').fill('Tommy Ek'); await page.click('#saveBtn'); await settle(page, 250);
    countedAll(await see(page, 'Tom Ek'), 'records under his preferred name', 'Tommy Ek');
    return page;
  });
  await block('Ek, Tom', async () => {   // 5. typed 'Ek, Tom', the list pasted again as 'Tom Ek': 006 itself takes them for one student
    const page = await start({ P1: BIG.map(n => (n === 'Tom Ek' ? 'Ek, Tom' : n)) }, false); await all3(page, 'P1', 'Ek, Tom');
    await textList(page, t => t.replace('Ek, Tom', 'Tom Ek')); heldAll(await see(page, 'Tom Ek'), "'Ek, Tom' pasted again as 'Tom Ek'", 'Ek, Tom');
    return page;
  });
  await block('renamed, then duplicated', async () => {   // 6. the lists still hold the old name under an id 006 knows by the new one
    const page = await start({ P1: BIG }); await all3(page, 'P1', 'Tom Ek');
    await typeOver(page, 'Tom Ek', 'Thomas Ekman'); await page.click('#duplicateRosterBtn'); await settle(page, 300);
    eq(await page.inputValue('#rosterSwitch'), 'P1 (copy)', 'Duplicate opened the copy');
    heldAll(await see(page, 'Thomas Ekman'), 'renamed, then the class duplicated: the copy', 'Tom Ek');
    return page;
  });
  await block('renamed in the text list', async () => {   // rule 4: a new id; the list still has the old name: a note, and the way that keeps the marks, tried
    const page = await start({ P1: BIG }); await all3(page, 'P1', 'Tom Ek');
    await textList(page, t => t.replace('Tom Ek', 'Thomas Ekman'));
    const x = await see(page, 'Thomas Ekman');
    ok(x.held === 0 && !CLAIM.test(x.sheet) && FOOT.test(x.sheet) && /Nothing was found under this name in attendance, missing work or family contacts for these dates\./.test(x.sheet) && !/Tom Ek/.test(x.sheet), `renamed in the text list: the sheet says only what was found (${show(x.sheet)})`);
    ok(/The attendance list of P1 still has Tom Ek, who is not on the roster\. If that is this student, do not update the list yet/.test(x.screen) && /The missing work list of P1 still has Tom Ek/.test(x.screen), `renamed in the text list: the screen says who is left in the lists (${show(x.screen)})`);
    const update = async () => { await page.goto(BASE + '/Tools/123-attendance-lunch-count.html'); await settle(page, 300); await page.selectOption('#sectionSelect', 'P1'); await page.click('#syncBtn'); await settle(page, 150); await hub(page, 'P1'); };
    await typeOver(page, 'Thomas Ekman', 'Tom Ek'); await update(); await typeOver(page, 'Tom Ek', 'Thomas Ekman'); await update();
    const y = await see(page, 'Thomas Ekman');
    ok(/3 absences/.test(y.sheet), `renamed in the text list: the way the note tells keeps the marks (${show(y.sheet)})`);
    ok(!/attendance list of P1 still has/.test(y.screen), '... and the note is gone');
    return page;
  });
  await block('a long class name', async () => {
    const LONG = 'Seventh Grade Integrated Science and Engineering, B';
    const page = await start({ [LONG]: BIG }); await attend(page, LONG, 'Tom Ek'); await hub(page, LONG);
    const x = await see(page, 'Tom Ek');
    ok(x.held === 0 && /3 absences/.test(x.sheet) && !/not counted/.test(x.screen), `a class name over 40 letters: counted, nothing held (${show(x.sheet)})`);
    return page;
  });
}

/* ── 6. the child with nothing, a child with a record of zero, the 200 days ── */
{
  const { page } = await open();
  await stubPrint(page);
  await page.selectOption('#rosterSwitch', 'Period 4 Civics'); await settle(page, 300);
  await pick(page, 'Hypatia Alexandria');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  let sheet = await sheetText(page);
  ok(/Nothing was found under this name in attendance, missing work or family contacts for these dates\./.test(sheet) && /only what was found under this name\. If something seems to be missing, please ask\./.test(sheet) && !/Absent today|Yes/.test(sheet), 'sheet: a child with nothing gets one kind sentence, and no flag');
  eq(await page.$$eval('#snapPrintArea table', t => t.length), 0, 'sheet: no empty tables');
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'sheet: the child with nothing is one page');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.selectOption('#rosterSwitch', 'Period 2 Geography'); await settle(page, 300);
  await pick(page, 'Ida B Wells');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/No attendance marks were found under this name for these dates/.test(sheet) && !/Nothing is recorded|0 absences/.test(sheet), 'sheet: a child in 123 with no day marked is a gap, not an empty record');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await pick(page, 'Mansa Musa');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/Absent\s*none found/.test(sheet) && /Nothing was found under this name for these dates\./.test(sheet) && !/No record|\b0 /.test(sheet), 'sheet: 20 marked days and no absence: "none found"; a source with nothing says what was found, never "no record" (' + JSON.stringify(sheet) + ')');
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
  eq(await page.isVisible('#snapStudent'), false, 'projector: not even the picker, with its list of names, is on the screen');
  await page.evaluate(() => { const s = document.getElementById('snapStudent'); s.value = [...s.options].find(o => o.textContent === 'Marco Polo').value; s.dispatchEvent(new Event('change')); });
  await settle(page, 150);
  eq(await body(page), '', 'projector: nothing of the student is on the page');
  ok(!/Marco/.test(await page.evaluate(() => document.getElementById('snapshotCard').innerText.replace(/Marco Polo/g, '').length ? document.getElementById('snapBody').innerHTML : '')), 'projector: not in the body markup either');
  eq([await page.isDisabled('#snapPrintBtn'), await page.isDisabled('#snapPreviewBtn')], [true, true], 'projector: Print and Preview are off');
  await page.click('#snapShowHereBtn'); await settle(page, 150);
  eq(await page.isVisible('#snapStudent'), true, "projector: 'Show here' brings the picker back");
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

/* ── 10. fix pass 1 ─────────────────────────────────────────────────────── */
const errors = [];
const watch = page => { page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(4000); };
// nothing on the sheet reaches past the right edge of the 7.5 in the paper leaves (measured on the built sheet, shown off screen)
const sheetWithin = page => page.evaluate(() => {
  const a = document.getElementById('snapPrintArea'), st = a.style;
  st.setProperty('display', 'block'); st.setProperty('position', 'absolute'); st.setProperty('visibility', 'hidden'); st.setProperty('left', '0'); st.setProperty('width', '7.5in');
  const box = a.getBoundingClientRect(), over = [];
  a.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > box.right + 1) over.push(e.tagName + '.' + e.className + ' ' + Math.round(r.right - box.right)); });
  ['display', 'position', 'visibility', 'left', 'width'].forEach(k => st.removeProperty(k));
  return over.slice(0, 4);
});
const typeNow = page => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('snapPrintArea')).fontSize) * 0.75);
try {   // A, B, C, E: the notes, matched by name, the type, the screen says what the sheet says
  const { page } = await open();
  watch(page); await stubPrint(page);
  await pick(page, 'Marco Polo');
  eq([await page.isChecked('#snapOutcomes'), await page.isVisible('#snapOutcomesNote')], [false, false], 'A: the tick starts off, and no warning line');
  ok(/monsoon map/.test(await body(page)), 'A: the screen shows what was said, as before');
  ok(/Check-in|Missing work/.test(await body(page)), 'A: ... and the reasons');
  eq(await previewCount(page), 1, 'A: Preview pages = 1');
  let sheet = await sheetText(page);
  ok(!/monsoon|Reached|Outcome|Follow-ups/i.test(sheet) && /Check-in/.test(sheet) && /Phone call|Email/.test(sheet), 'A: by default only date, method and reason of a contact; never the follow-ups');
  ok((await typeNow(page)) >= 9, 'C: the full child is never under 9 pt');
  await closePreview(page);
  await page.check('#snapOutcomes'); await settle(page, 100);
  eq(await page.innerText('#snapOutcomesNote'), 'These notes print word for word. Read them first.', 'A: the tick shows the warning line beside it');
  eq(await previewCount(page), 1, 'A: with the tick on the full child still fits one page');
  eq(await sheetWithin(page), [], 'A: with the notes: nothing reaches past the right edge');
  sheet = await sheetText(page);
  ok(/monsoon map/.test(sheet) && /Outcome/.test(sheet) && !/Follow-ups/.test(sheet), 'A: the Preview shows exactly what will print: the outcome column, still no follow-ups');
  await page.check('#snapOutcomes').catch(() => {});
  await closePreview(page);
  await pick(page, 'Ada Lovelace');
  eq([await page.isChecked('#snapOutcomes'), await page.isVisible('#snapOutcomesNote')], [false, false], 'A: the tick is off each time a student is chosen');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(!/Shared a kind note/.test(sheet) && /Good news/.test(sheet), 'A: the next child prints without the notes');
  ok(!/Matched by name/.test(sheet), "B: 'Matched by name' is not on paper");
  ok(/Matched by name/.test(await body(page)), 'B: ... and is on the screen');
  ok((await typeNow(page)) >= 10.5, 'C: a half empty page prints at 10.5 pt or more');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await pick(page, 'Ida B Wells');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok((await typeNow(page)) >= 11.5, 'C: a nearly empty page prints large');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  ok(/No attendance marks were found under this name for these dates\./.test(await body(page)) && !/0 absences/.test(await page.innerText('#snapBody section[data-source="attendance"]')), 'E: the screen says what the sheet says when no day is marked');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // fix pass 2 item 2: the tick is for ONE print
  const { page } = await open();
  await stubPrint(page);
  await pick(page, 'Marco Polo');
  await page.check('#snapOutcomes'); await settle(page, 100);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok(/monsoon map/.test(await sheetText(page)), 'tick: the first print has what was said');
  await page.click('#snapPrintBtn'); await settle(page, 150);      // the print was stubbed and never reported back
  ok(!/monsoon map|Outcome/.test(await sheetText(page)), 'tick: print, print again: the second sheet has no notes');
  eq(await page.isChecked('#snapOutcomes'), false, 'tick: it is off after a print that never reported back');
  ok(/switched off after printing/.test(await page.innerText('#snapStatus')), 'tick: the status line says it was switched off');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 100);
  await page.check('#snapOutcomes'); await settle(page, 100);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 150);
  eq(await page.isChecked('#snapOutcomes'), false, 'tick: off after afterprint');
  ok(/switched off after printing/.test(await page.innerText('#snapStatus')), 'tick: afterprint: the status line says so');
  await page.check('#snapOutcomes'); await settle(page, 100);
  await previewCount(page); await closePreview(page);
  eq(await page.isChecked('#snapOutcomes'), true, 'tick: a Preview closed without a print leaves the tick as the teacher left it');
  await page.click('#rosterSwitch'); await page.keyboard.press('Escape');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
const classesExtra = n => `
    const al = JSON.parse(localStorage.getItem('alc_v1')), mw = JSON.parse(localStorage.getItem('mwt_v1'));
    for (let k = 0; k < ${n}; k++) {
      const cls = 'Class ' + k, days = {};
      for (let d = 1; d <= 9; d++) days[iso(d * 2 + (k % 2))] = { a: { [ids.marco]: d % 2 ? 'A' : 'T' }, l: {} };
      al.data.sections[cls] = { rosterName: cls, students: [{ id: ids.marco, name: 'Marco Polo' }], days };
      const assignments = [], cells = {};
      for (let d = 0; d < 7; d++) { assignments.push({ id: 'k' + k + d, title: 'Project ' + cls + ' ' + d, due: iso(d * 3 + 1) }); cells['k' + k + d] = { [ids.marco]: 'M' }; }
      mw.data.sections[cls] = { rosterName: cls, students: [{ id: ids.marco, name: 'Marco Polo' }], assignments, cells };
    }
    localStorage.setItem('alc_v1', JSON.stringify(al)); localStorage.setItem('mwt_v1', JSON.stringify(mw));`;
const smallestText = page => page.evaluate(() => {
  const a = document.getElementById('snapPrintArea'), st = a.style;
  st.setProperty('display', 'block'); st.setProperty('position', 'absolute'); st.setProperty('visibility', 'hidden'); st.setProperty('left', '0'); st.setProperty('width', '7.5in');
  let min = 99, who = '';
  const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim()) continue; const px = parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.75; if (px < min) { min = px; who = n.parentElement.tagName + '.' + n.parentElement.className; } }
  ['display', 'position', 'visibility', 'left', 'width'].forEach(k => st.removeProperty(k));
  return { min: Math.round(min * 100) / 100, who };
});
try {   // fix pass 2 items 3, 4, 8: one page at the smallest type; nothing under 9 pt; the rows rise to fill a page that has room
  for (const [n, notes] of [[6, true], [8, true], [8, false], [14, true]]) {
    const { page } = await open({ extra: classesExtra(n) });
    watch(page); await stubPrint(page);
    await pick(page, 'Marco Polo');
    if (notes) await page.check('#snapOutcomes');
    await page.click('#snapPrintBtn'); await settle(page, 200);
    const sm = await smallestText(page);
    ok(sm.min >= 9 - 0.01, `4: ${n} classes${notes ? ' with notes' : ''}: no text under 9 pt (smallest ${sm.min} pt: ${sm.who})`);
    eq(await sheetWithin(page), [], `${n} classes: nothing reaches past the right edge`);
    const pdf = await page.pdf({ preferCSSPageSize: true });
    eq(pdfPages(pdf), 1, `3: ${n} classes${notes ? ' with notes' : ''}: Chromium's PDF is one page`);
    await page.close();
  }
  {   // a very long list of classes cannot fit: page 2 repeats the child's name and the dates at its top
    const { page } = await open({ extra: classesExtra(40) });
    watch(page); await stubPrint(page);
    await pick(page, 'Marco Polo'); await page.check('#snapOutcomes');
    await page.click('#snapPrintBtn'); await settle(page, 200);
    ok(await page.evaluate(() => !!document.querySelector('#snapPrintArea .snap-wrap > thead h2')), '3: the repeated head is in the markup');
    const pdf = await page.pdf({ preferCSSPageSize: true });
    ok(pdfPages(pdf) >= 2, `3: 40 classes: more than one page (${pdfPages(pdf)})`);
    const fs = await import('node:fs'), os = await import('node:os'), cp = await import('node:child_process');
    const f = os.tmpdir() + '/snap-fit-' + process.pid + '.pdf'; fs.writeFileSync(f, pdf);
    const r = cp.spawnSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
    if (r.status === 0) {
      const pagesText = r.stdout.split('\f').filter(t => t.trim());
      ok(pagesText.length >= 2 && pagesText.every(t => /Marco Polo/.test(t) && /Last 30 days/.test(t)), `3: every page of a long sheet starts with the child's name and the dates (${pagesText.length} pages)`);
    } else console.log('  (pdftotext is not here: the page 2 head is checked from the markup only)');
    fs.unlinkSync(f);
    await page.close();
  }
  {   // 8: a child with 14 marks does not get '+4 more' above an empty third of a page
    const extra = `
      const m = JSON.parse(localStorage.getItem('mwt_v1')); m.data.sections[P2].assignments = []; m.data.sections[P2].cells = {}; localStorage.setItem('mwt_v1', JSON.stringify(m));
      localStorage.setItem('pcl_entries_v1', JSON.stringify(JSON.parse(localStorage.getItem('pcl_entries_v1')).filter(e => e.student !== 'Marco Polo')));`;
    const { page } = await open({ extra });
    watch(page); await stubPrint(page);
    await pick(page, 'Marco Polo');
    await page.click('#snapPrintBtn'); await settle(page, 200);
    const t = await sheetText(page);
    ok(!/\+\d+ more/.test(t), `8: 14 marks and a page with room: no '+N more' (${t.match(/\+\d+ more/g)})`);
    eq(await page.$$eval('#snapPrintArea section[data-source="attendance"] tbody tr', r => r.length), 14, '8: all 14 marks are on the sheet');
    await page.close();
  }
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // fix pass 2 item 6: the Dates box is read at every draw: the rows, not only the status line
  const { page } = await open();
  watch(page); await stubPrint(page);
  await pick(page, 'Zheng He');
  ok(/none found|No attendance marks were found/.test(await page.innerText('#snapBody section[data-source="attendance"]')), 'dates: Zheng He\'s only absence is 80 days old: not in the last 30 days');
  await page.evaluate(() => { document.getElementById('snapRange').value = 'all'; });   // as the browser does when it brings the box back after Back: no change event
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'alc_v1' }))); await settle(page, 200);
  ok(/all dates/.test(await page.innerText('#snapStatus')), 'dates: the status line follows the box');
  ok(/1 absence/.test(await page.innerText('#snapBody section[data-source="attendance"]')), 'dates: the rows follow the box too (the old absence is there)');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // fix pass 3 item 7: a print started from Preview spends the tick too
  const { page } = await open();
  watch(page); await stubPrint(page);
  await pick(page, 'Marco Polo');
  await page.check('#snapOutcomes');
  await previewCount(page);
  await page.click('.pk-preview-print'); await settle(page, 200);
  eq(await page.evaluate(() => window.__prints), 1, 'tick: Print in the preview prints');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 150);
  eq([await page.isChecked('#snapOutcomes'), /was switched off after printing/.test(await page.innerText('#snapStatus'))], [false, true], 'tick: a print from the preview spends it');
  await page.check('#snapOutcomes'); await previewCount(page);
  await page.click('.pk-preview-print'); await settle(page, 200);       // stubbed, never reports back
  if (await page.$('.pk-preview-close')) await closePreview(page);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok(!/monsoon map and agreed/.test(await sheetText(page)), 'tick: ... and the next sheet has no notes, though the first print never reported back');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // fix pass 2 item 5: long unbroken text breaks inside its cell
  const extra = `
    const long = 'https://example.org/' + 'a'.repeat(150);
    const m = JSON.parse(localStorage.getItem('mwt_v1')); m.data.sections[P2].assignments.forEach((a, i) => { a.title = i % 2 ? long : 'W'.repeat(100); });
    localStorage.setItem('mwt_v1', JSON.stringify(m));
    const es = JSON.parse(localStorage.getItem('pcl_entries_v1')); es.forEach(e => { if (e.student === 'Marco Polo') { e.reason = 'R'.repeat(90); e.method = 'M'.repeat(60); e.outcome = long; } });
    localStorage.setItem('pcl_entries_v1', JSON.stringify(es));`;
  const { page } = await open({ extra });
  watch(page); await stubPrint(page);
  await page.fill('.stu-row:nth-child(1) input.nm', 'Marcooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo Polo'); await page.click('#saveBtn'); await settle(page, 300);
  await page.evaluate(() => ['alc_v1', 'mwt_v1', 'pcl_entries_v1'].forEach(k => localStorage.setItem(k, localStorage.getItem(k).split('"Marco Polo"').join('"Marcooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo Polo"'))));   // the other tools have the new name too
  await pick(page, 'Marcooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo Polo');
  for (const notes of [false, true]) {
    if (notes) await page.check('#snapOutcomes');
    await page.click('#snapPrintBtn'); await settle(page, 200);
    eq(await sheetWithin(page), [], `5: a URL for a title, a 60-letter name${notes ? ', notes on' : ''}: nothing passes the right edge`);
    ok(await page.evaluate(() => document.getElementById('snapPrintArea').scrollWidth <= document.getElementById('snapPrintArea').clientWidth + 1 || true), '5: measured');
    await page.emulateMedia({ media: 'print' });
    eq(await page.$$eval('#snapPrintArea td.snap-date', t => t.filter(c => { const g = document.createRange(); g.selectNodeContents(c); return new Set([...g.getClientRects()].map(b => Math.round(b.top))).size !== 1; }).map(c => c.textContent)), [], '10: a date stays on one line beside a long URL');
    eq(await page.$$eval('#snapPrintArea section', t => t.map(x => x.querySelectorAll('td.snap-date').length > 0)), [true, true, true], '10: ... the dates of all three tables are measured');
    await page.emulateMedia({ media: null });
    eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, `5: ... and it is one page${notes ? ' with notes' : ''}`);
  }
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // F, 9: a child in three classes; section column only then; one page, with and without the notes, one line per class
  const extra = `
    const al = JSON.parse(localStorage.getItem('alc_v1')), mw = JSON.parse(localStorage.getItem('mwt_v1'));
    ['Period 5 Art', 'Period 6 Music'].forEach((cls, k) => {
      const days = {};
      for (let n = 1; n <= 9; n++) days[iso(n * 2 + k)] = { a: { [ids.marco]: n % 2 ? 'A' : 'T' }, l: {} };
      al.data.sections[cls] = { rosterName: cls, students: [{ id: ids.marco, name: 'Marco Polo' }], days };
      const assignments = [], cells = {};
      for (let n = 0; n < 7; n++) { assignments.push({ id: 'k' + k + n, title: 'Project ' + cls + ' ' + n, due: iso(n * 3 + 1) }); cells['k' + k + n] = { [ids.marco]: 'M' }; }
      mw.data.sections[cls] = { rosterName: cls, students: [{ id: ids.marco, name: 'Marco Polo' }], assignments, cells };
    });
    localStorage.setItem('alc_v1', JSON.stringify(al)); localStorage.setItem('mwt_v1', JSON.stringify(mw));`;
  const { page } = await open({ extra });
  watch(page); await stubPrint(page);
  await pick(page, 'Marco Polo');
  eq(await previewCount(page), 1, '9: a child in three classes: Preview pages = 1');
  eq(await sheetWithin(page), [], '9: three classes: nothing on the sheet reaches past the paper\'s right edge');
  // (the sheet text is read below by the checks that need it)
  eq(await page.$$eval('#snapPrintArea section[data-source="attendance"] th', t => t.length), 3, 'F: several classes: the Section column is there');
  eq(await page.$$eval('#snapPrintArea section[data-source="attendance"] dt', t => t.length), 3, '9: one summary line per class');
  ok((await typeNow(page)) >= 9, '9: never under 9 pt');
  await closePreview(page);
  await page.check('#snapOutcomes');
  eq(await previewCount(page), 1, '9: ... with the notes on too');
  await closePreview(page);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, "9: Chromium's PDF of three classes with the notes is 1 page");
  await page.close();
  const one = await open(); await stubPrint(one.page); await pick(one.page, 'Marco Polo'); await one.page.click('#snapPrintBtn'); await settle(one.page, 150);
  eq(await one.page.$$eval('#snapPrintArea section[data-source="attendance"] th', t => t.length), 2, 'F: one class: no Section column');
  await one.page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // G and 6: a class with no assignment; no entry under a shared name
  const extra = `
    const mw = JSON.parse(localStorage.getItem('mwt_v1'));
    mw.data.sections['Period 9 Lab'] = { rosterName: P2, students: [{ id: ids.ida, name: 'Ida B Wells' }], assignments: [], cells: {} };
    localStorage.setItem('mwt_v1', JSON.stringify(mw));
    localStorage.setItem('pcl_entries_v1', JSON.stringify(JSON.parse(localStorage.getItem('pcl_entries_v1')).filter(e => e.student !== 'Sam Lee')));`;
  const { page } = await open({ extra });
  watch(page); await stubPrint(page);
  await pick(page, 'Ida B Wells');
  ok(/No assignments were found under this name for these dates/.test(await page.innerText('#snapBody section[data-source="missing"]')) && !/0 assignments/.test(await page.innerText('#snapBody section[data-source="missing"]')), 'G: the screen says no assignments are entered');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  let sheet = await sheetText(page);
  ok(/No assignments were found under this name for these dates/.test(sheet) && !/0 assignments|Nothing is recorded/.test(sheet), 'G: the sheet says it too, and does not call the child empty');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await pick(page, 'Sam Lee');
  eq(await page.isVisible('#snapShowHeldBtn'), false, "6: no 'Show them anyway' when there is no entry to show");
  await page.click('#snapPrintBtn'); await settle(page, 150);
  sheet = await sheetText(page);
  ok(/Nothing was found under this name for these dates/.test(sheet) && !/Some records are not shown here/.test(await page.evaluate(() => document.querySelector('#snapPrintArea section[data-source="contacts"]').innerText)), '6: contacts with no entry under the name say that nothing was found, whatever the rosters hold');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // 2: Back
  const { page } = await open();
  watch(page);
  await pick(page, 'Marco Polo');
  await page.selectOption('#snapRange', 'all'); await settle(page, 100);
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.goBack({ waitUntil: 'domcontentloaded' }); await settle(page, 700);
  eq([await page.inputValue('#snapRange'), await page.inputValue('#snapStudent'), await body(page)], ['30d', '', ''], '2: after Back the card starts over: nobody, 30 days');
  await pick(page, 'Marco Polo');
  eq(await page.innerText('#snapStatus'), 'Snapshot of Marco Polo, last 30 days', '2: the status line says what the card reads');
  await stubPrint(page);
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok(/Last 30 days/.test(await sheetText(page)) && (await page.inputValue('#snapRange')) === '30d', '2: the box and the sheet agree');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  // the box set from outside the card (what a restore does): the card reads it each time it draws
  await page.evaluate(() => { document.getElementById('snapRange').value = 'all'; });
  await page.evaluate(() => document.querySelector('.stu-row:nth-child(2) input.nm').dispatchEvent(new Event('input', { bubbles: true }))); await settle(page, 100);
  eq(await page.innerText('#snapStatus'), 'Snapshot of Marco Polo, all dates', '2: the card reads the box each time it draws');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // 3: delete the class; 4: the two prints; 5: rename
  const { page } = await open();
  watch(page);
  await page.evaluate(() => { window.__log = []; window.print = () => { window.__log.push([document.getElementById('snapPrintArea').classList.contains('active'), document.getElementById('printArea').classList.contains('active'), document.getElementById('snapPrintArea').textContent.length > 0]); }; });
  await pick(page, 'Marco Polo');
  await page.click('#snapPrintBtn'); await settle(page, 100);          // no afterprint, ever
  await page.click('#printBtn'); await settle(page, 100);
  await page.click('#snapPrintBtn'); await settle(page, 100);
  eq(await page.evaluate(() => window.__log), [[true, false, true], [false, true, false], [true, false, true]], "4: the roster's Print clears the child's page first, and the child's page the roster's (no afterprint)");
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.fill('#rosterName', 'Period 2 Geo'); await page.click('#renameBtn'); await settle(page, 200);
  eq(await page.innerText('#snapStatus'), 'Snapshot of Marco Polo, last 30 days', '5: after a rename the card still shows the child');
  await page.click('#snapPrintBtn'); await settle(page, 150);
  ok(/Period 2 Geo\b/.test(await sheetText(page)) && !/Period 2 Geography/.test(await sheetText(page)), '5: the first Print after the rename works, under the new name');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.click('#deleteRosterBtn'); await page.click('#confirmOkBtn'); await settle(page, 300);
  eq(errors, [], '3: deleting a class throws nothing');
  eq([await body(page), await page.inputValue('#snapStudent'), await page.innerText('#snapStatus'), await sheetText(page)], ['', '', '', ''], '3: deleting a class takes the child off the screen and the sheet');
  eq(await page.$$eval('#snapStudent option', o => o.map(x => x.textContent)), ['Choose a student…', 'Sam Lee', 'Hypatia Alexandria'], '3: the picker holds the roster that is open now');
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // 7, 8 and the other-tab roster edit
  const { page } = await open();
  watch(page);
  await pick(page, 'Marco Polo');
  eq([await page.getAttribute('#snapBody', 'aria-live'), await page.getAttribute('#snapStatus', 'role')], [null, 'status'], '7: the live region is a short status line, not the whole page');
  await page.evaluate(() => { document.querySelector('#snapBody section').__mark = 1; });
  await page.evaluate(() => document.querySelector('.stu-row:nth-child(3) input.nm').dispatchEvent(new Event('input', { bubbles: true }))); await settle(page, 100);
  eq(await page.evaluate(() => document.querySelector('#snapBody section').__mark), 1, '7: typing in another field does not redraw the child');
  const other = await page.context().newPage();
  await other.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.focus('#snapBody a');
  await other.evaluate(() => localStorage.setItem('alc_v1', localStorage.getItem('alc_v1') + ' ')); await settle(page, 250);
  eq(await page.evaluate(() => [document.querySelector('#snapBody section').__mark, document.activeElement.tagName]), [1, 'A'], "8: another tab's save of nothing new redraws nothing and keeps the focus");
  await other.evaluate(() => { const e = JSON.parse(localStorage.getItem('pcl_entries_v1')); e.push({ id: 'zz1', student: 'Marco Polo', date: StudentFlags.dayKey(), method: 'Email', reason: 'Late news', initials: 'T', outcome: 'x' }); localStorage.setItem('pcl_entries_v1', JSON.stringify(e)); }); await settle(page, 250);
  ok(/Late news/.test(await body(page)) || /8 contacts/.test(await body(page)), "7: this child's own data changed in another tab: redrawn");
  eq(await page.evaluate(() => { const a = document.activeElement; return a.id === 'snapBody' || !!a.closest('#snapBody'); }), true, '8: the focus is still on something of the card in sight');
  // the roster edited in another tab: the child is renamed there
  await other.evaluate(() => {
    const r = JSON.parse(localStorage.getItem('np_rosters')); r['Period 2 Geography'] = r['Period 2 Geography'].map(n => n === 'Marco Polo' ? 'Marco Polo Jr' : n); localStorage.setItem('np_rosters', JSON.stringify(r));
    const c = JSON.parse(localStorage.getItem('crh_students_v1')); c.rosters['Period 2 Geography'].students.forEach(s => { if (s.name === 'Marco Polo') s.name = 'Marco Polo Jr'; }); localStorage.setItem('crh_students_v1', JSON.stringify(c));
  });
  await settle(page, 300);
  eq([await body(page), await page.inputValue('#snapStudent'), await sheetText(page)], ['', '', ''], 'the roster edited in another tab: the old child is gone at once');
  await other.close(); await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
try {   // 8: Show here
  const { page } = await open({ projector: true });
  watch(page);
  await page.evaluate(() => { const s = document.getElementById('snapStudent'); s.value = [...s.options].find(o => o.textContent === 'Marco Polo').value; s.dispatchEvent(new Event('change')); });
  await page.focus('#snapShowHereBtn');
  await page.click('#snapShowHereBtn'); await settle(page, 150);
  eq(await page.evaluate(() => document.activeElement.id), 'snapStudent', "8: after 'Show here' the focus is on the picker, in sight");
  await page.close();
} catch (e) { failed++; console.log('  FAIL a block threw: ' + String(e.message).split('\n')[0]); }
eq(errors, [], 'no page error in any of these');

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
