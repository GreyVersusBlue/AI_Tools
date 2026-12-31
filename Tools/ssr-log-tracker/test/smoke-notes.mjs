// smoke-notes.mjs — 033's conference notes and 40-book challenge (E09 session 2) on the real page.
//   node Tools/ssr-log-tracker/test/smoke-notes.mjs     (port 9151, shared with smoke-dashboard.mjs; never run together)
//   FONTCONFIG_FILE=<DejaVu-only fontconfig> node ...    (CI renders with DejaVu Sans only)
//   SHOTS=<folder> node ...                              also saves the screenshots
//
// Held here: notes add, edit and delete (with undo), newest first, kept per student and across a reload;
// hostile text stays text; a note is on NO other output (parent report, the student's own log print, class
// summary, wall, genre spread, slips, CSV, the dashboard) and only on the teacher-copy print; a class that
// uses neither feature is saved with exactly the keys it had, and the fields appear only once used; the
// challenge turns on at 40, shows "12 of 40" with a bar on the student's panel and a Challenge column in
// the table, and follows the target; every text element of every note and challenge cell stays inside its
// box with no overlaps at 1280x720, 1920x1080 and 1024x768, and on the printed teacher copy; axe is clean.
// All names and notes are invented.
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const PORT = 9151;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/033-ssr-log-tracker.html';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const E = (id, date, book, pagesTo, minutes) => ({ id, date, book, pagesTo, minutes });
const MARK = 'ZZQ-PRIVATE-NOTE';
const HOSTILE = '<img src=x onerror=window.__pwned=1> & <b>bold</b>';
const LONG_WORD = 'Supercalifragilisticexpialidocious'.repeat(8);
const BIG_TEXT = ('Talked about pacing and stamina. ' + MARK + ' ').repeat(60).slice(0, 2000).trim();
const NOTES = [
  { id: 'n1', date: '2026-09-04', text: 'First conference. ' + MARK + ' wants fantasy.' },
  { id: 'n2', date: '2026-09-18', text: 'Line one.\nLine two after a break.\n\nLine four.' },
  { id: 'n3', date: '2026-10-02', text: HOSTILE },
  { id: 'n4', date: '2026-10-02', text: LONG_WORD },
  { id: 'n5', date: '2026-10-16', text: BIG_TEXT },
  { id: 'n6', date: '2026-10-23', text: 'Short.' },
  { id: 'n7', date: '2026-10-28', text: 'Naïve résumé — “quotes”, emoji-free, ünïcode ok. ' + MARK },
];
const NAMES = ['Ada Okonkwo', 'Ben Marsh', 'Carla Reyes-Quill', 'Dmitri Halloran'];

function record({ notes = true, challenge = 0, finished = [12, 3, 0, 43] } = {}) {
  const logs = {}, fin = {};
  NAMES.forEach((n, i) => {
    logs[n] = [E('a' + i, '2026-10-06', 'Book ' + i, 40 + i, 20), E('b' + i, '2026-10-27', 'Book ' + i, 100 + i, 25)];
    if (finished[i]) fin[n] = ['book ' + i].concat(Array.from({ length: finished[i] - 1 }, (_, k) => 'bk' + k));
  });
  const rec = { roster: NAMES.slice(), logs, finished: fin, genres: {}, weeklyGoalPages: 0, weeklyGoalMinutes: 0, rosterName: '', idNames: {} };
  if (notes) rec.notes = { [NAMES[0]]: NOTES.map(n => ({ ...n })), [NAMES[1]]: [{ id: 'm1', date: '2026-10-20', text: 'Ben only: ' + MARK + '-BEN' }] };
  if (challenge) rec.bookChallenge = challenge;
  return rec;
}

const server = await serve(PORT);
const browser = await launch();
const errors = [];
async function fresh(sections, current, { w = 1280, h = 720, theme = 'light' } = {}) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.clock.setFixedTime(new Date('2026-10-30T15:00:00Z'));
  page.on('pageerror', e => errors.push(String(e)));
  await answers(page, { yes: false });
  await page.addInitScript(([sec, cur, th]) => {
    window.print = () => { window.__prints = (window.__prints || 0) + 1; };
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem('__seeded', '1');
    localStorage.setItem('sslt_sections_v1', JSON.stringify(sec));
    localStorage.setItem('sslt_current_v1', cur);
    localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: th, textScale: 100, dyslexic: false }));
  }, [sections, current, theme]);
  await page.goto(URL_PAGE);
  await page.waitForSelector('#summaryTableBody tr');
  await settle(page, 150);
  return page;
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('sslt_sections_v1')));
const pick = (page, name) => page.click(`#studentList .student-item:has-text("${name}")`);
const noteTexts = page => page.evaluate(() => [...document.querySelectorAll('#noteList li')].map(li => [li.querySelector('.note-head span').textContent, li.querySelector('.note-text').textContent]));

/* every text run inside `root`: inside its own element, inside the root, no overlap with another run */
async function textInBoxes(page, rootSel, label) {
  const r = await page.evaluate((sel) => {
    const roots = [...document.querySelectorAll(sel)], bad = [];
    let runs = 0;
    roots.forEach(root => {
      const rr = root.getBoundingClientRect();
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      const mine = [];
      while ((n = w.nextNode())) {
        if (!n.nodeValue.trim()) continue;
        const el = n.parentElement;
        if (getComputedStyle(el).display === 'none' || el.closest('[hidden]')) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        const t = rg.getBoundingClientRect(), b = el.getBoundingClientRect();
        if (t.width === 0 && t.height === 0) continue;
        const name = el.tagName.toLowerCase() + '.' + (el.className || '') + ' "' + n.nodeValue.trim().slice(0, 20) + '"';
        runs++;
        if (t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1) bad.push('outside its element ' + name);
        if (t.left < rr.left - 1 || t.right > rr.right + 1 || t.top < rr.top - 1 || t.bottom > rr.bottom + 1) bad.push('outside the box ' + name);
        mine.push({ name, t });
      }
      for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
        const a = mine[i].t, c = mine[j].t;
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) bad.push('overlap ' + mine[i].name + ' / ' + mine[j].name);
      }
      if (root.scrollWidth > root.clientWidth + 1 && getComputedStyle(root).overflowX !== 'visible') bad.push('scrolls sideways ' + sel);
    });
    return { bad, runs, roots: roots.length };
  }, rootSel);
  ok(r.runs > 0, `${label}: text was measured (${r.runs} runs in ${r.roots} boxes)`);
  eq(r.bad.slice(0, 5), [], `${label}: every text run inside its box, no overlaps`);
  return r;
}
async function pageFits(page, label) {
  const x = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(x <= 1, `${label}: no sideways scroll (${x})`);
}

/* ================= a class that uses neither feature keeps its shape ================= */
{
  const OLD = record({ notes: false });
  const page = await fresh({ Old: OLD }, 'Old');
  const keys0 = Object.keys(OLD).sort();
  await pick(page, NAMES[0]);
  await page.fill('#entryBook', 'Another book'); await page.fill('#entryPages', '200'); await page.click('#addEntryBtn');
  await page.fill('#goalPages', '50'); await page.dispatchEvent('#goalPages', 'change');
  let rec = (await stored(page)).Old;
  eq(Object.keys(rec).sort(), keys0, 'a class with no notes and no challenge is saved with exactly the keys it had');
  ok(await page.evaluate(() => document.getElementById('challengePanel').hidden), 'no challenge: no panel on the student');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('#summaryTable th.chal-col')).display === 'none'), 'no challenge: no Challenge column');
  eq(await noteTexts(page), [], 'no notes yet');
  ok(await page.evaluate(() => document.getElementById('printNotesBtn').disabled), 'Print notes is off with no notes');
  // adding then removing the only note leaves no field behind
  await page.fill('#noteText', 'temp'); await page.click('#saveNoteBtn');
  ok('notes' in (await stored(page)).Old, 'the first note adds the field');
  await page.click('#noteList [data-note-del]');
  rec = (await stored(page)).Old;
  ok(!('notes' in rec), 'deleting the last note removes the field again');
  await page.check('#challengeOn'); await page.dispatchEvent('#challengeOn', 'change');
  eq((await stored(page)).Old.bookChallenge, 40, 'Turn on gives the 40-book challenge');
  await page.uncheck('#challengeOn'); await page.dispatchEvent('#challengeOn', 'change');
  ok(!('bookChallenge' in (await stored(page)).Old), 'turning it off removes the field');
  eq(Object.keys((await stored(page)).Old).sort(), keys0, 'back to exactly the original keys');
  await page.close();
}

/* ================= notes: add, edit, delete, undo, newest first, per student ================= */
{
  const page = await fresh({ 'Period 3': record({ notes: false }) }, 'Period 3');
  await pick(page, NAMES[2]);
  const add = async (date, text) => { await page.fill('#noteDate', date); await page.fill('#noteText', text); await page.click('#saveNoteBtn'); };
  await add('2026-10-10', 'older note');
  await add('2026-10-20', 'newest note');
  await add('2026-10-15', 'middle note');
  await add('2026-10-20', 'same day, added later');
  eq((await noteTexts(page)).map(x => x[1]), ['same day, added later', 'newest note', 'middle note', 'older note'], 'newest first; a later note on the same day comes first');
  ok((await page.inputValue('#noteDate')) === '2026-10-30', 'the date box starts at today');
  // blank text is refused
  const n0 = (await noteTexts(page)).length;
  await page.fill('#noteText', '   '); await page.click('#saveNoteBtn');
  eq((await noteTexts(page)).length, n0, 'blank text adds nothing');
  ok(await page.evaluate(() => document.getElementById('noteText').maxLength === 2000), 'the box holds at most 2000 characters');
  // edit
  await page.click('#noteList li:has-text("middle note") [data-note-edit]');
  eq(await page.inputValue('#noteText'), 'middle note', 'Edit puts the note in the form');
  ok(await page.evaluate(() => document.getElementById('saveNoteBtn').textContent === 'Save note' && !document.getElementById('cancelNoteBtn').hidden), 'the form says it is editing');
  await page.fill('#noteText', 'middle note, edited'); await page.fill('#noteDate', '2026-10-25'); await page.click('#saveNoteBtn');
  eq((await noteTexts(page)).map(x => x[1]), ['middle note, edited', 'same day, added later', 'newest note', 'older note'], 'an edit keeps one note and re-sorts by its new date');
  await page.click('#noteList li:has-text("older note") [data-note-edit]'); await page.click('#cancelNoteBtn');
  eq((await noteTexts(page)).length, 4, 'Cancel edit changes nothing');
  // delete and undo
  await page.click('#noteList li:has-text("newest note") [data-note-del]');
  eq((await noteTexts(page)).length, 3, 'Delete removes the note');
  ok(await page.evaluate(() => !document.getElementById('undoBanner').hidden || document.getElementById('undoBanner').style.display !== 'none'), 'an Undo banner appears');
  await page.click('#undoBtn');
  eq((await noteTexts(page)).map(x => x[1]), ['middle note, edited', 'same day, added later', 'newest note', 'older note'], 'Undo puts the note back in its place');
  // persisted, per student, across reload
  const saved = (await stored(page))['Period 3'];
  eq(Object.keys(saved.notes), [NAMES[2]], 'only this student has notes');
  eq(saved.notes[NAMES[2]].length, 4, 'four notes saved');
  eq(Object.keys(saved.notes[NAMES[2]][0]).sort(), ['date', 'id', 'text'], 'a note holds exactly id, date and text');
  await page.reload(); await page.waitForSelector('#summaryTableBody tr');
  await pick(page, NAMES[2]);
  eq((await noteTexts(page)).length, 4, 'the notes survive a reload');
  await pick(page, NAMES[3]);
  eq(await noteTexts(page), [], 'another student sees none of them');
  await page.close();
}

/* ================= a note is on no other output ================= */
{
  const page = await fresh({ 'Period 3': record({ challenge: 40 }) }, 'Period 3');
  await pick(page, NAMES[0]);
  eq((await noteTexts(page)).length, NOTES.length, 'the seeded student has all ' + NOTES.length + ' notes');
  ok(!(await page.evaluate(() => !!window.__pwned)), 'markup in a note stays text');
  eq((await noteTexts(page)).filter(x => x[1] === HOSTILE).length, 1, 'the hostile note is shown as its own characters');
  const printed = async sel => { await page.evaluate(() => { document.getElementById('printArea').textContent = ''; }); await page.click(sel); return page.evaluate(() => document.getElementById('printArea').textContent); };
  const outputs = {};
  outputs['the student\'s log'] = await printed('#printStudentBtn');
  outputs['class summary'] = await printed('#printSummaryBtn');
  outputs['finished-books wall'] = await printed('#printWallBtn');
  outputs['genre spread'] = await printed('#printGenreBtn');
  await page.evaluate(() => { document.getElementById('bulkDetails').open = true; });
  outputs['slips'] = await printed('#printSlipsBtn');
  await page.selectOption('#reportWho', ''); outputs['parent reports (every student)'] = await printed('#printReportsBtn');
  await page.selectOption('#reportWho', NAMES[0]); outputs['parent report (this student)'] = await printed('#printReportsBtn');
  outputs['CSV'] = await downloadText(page, '#exportCsvBtn');
  await page.click('#dashBtn'); await page.waitForSelector('#dashStage.is-fullscreen');
  outputs['dashboard'] = await page.evaluate(() => document.getElementById('dashStage').outerHTML + document.getElementById('dashStage').innerText);
  await page.click('#dashExitBtn'); await settle(page, 100);
  for (const [name, text] of Object.entries(outputs)) {
    ok(text.length > 20, `${name}: has content to check (${text.length} characters)`);
    ok(!text.includes(MARK) && !text.includes('wants fantasy') && !text.includes('Naïve résumé') && !text.includes('Talked about pacing'), `${name}: carries no conference note`);
  }
  // the share/export surfaces the page has hold none either: nothing in the URL or in another storage key
  const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => localStorage.getItem(k).includes('ZZQ-PRIVATE-NOTE')));
  eq(keys, ['sslt_sections_v1'], 'the note text is stored in the class record and nowhere else');
  ok(!(await page.url()).includes('ZZQ'), 'nothing in the address');
  await page.close();
}

/* ================= the teacher copy, and text inside its box ================= */
{
  const page = await fresh({ 'Period 3': record({ challenge: 40 }) }, 'Period 3');
  await pick(page, NAMES[0]);
  await page.click('#printNotesBtn');
  eq(await page.evaluate(() => window.__prints), 1, 'Print notes calls print once');
  const sheet = await page.evaluate(() => ({
    title: document.querySelector('#printArea .print-title').textContent, sub: document.querySelector('#printArea .print-sub').textContent,
    dates: [...document.querySelectorAll('#printArea .note-print .note-date')].map(e => e.textContent),
    texts: [...document.querySelectorAll('#printArea .note-print p')].map(e => e.textContent), html: document.getElementById('printArea').innerHTML
  }));
  eq(sheet.title, 'Conference notes — ' + NAMES[0], 'the sheet is titled with the student');
  ok(/Period 3 · Teacher copy, not for students or families · Printed 2026-10-30/.test(sheet.sub), 'the sub line says teacher copy: ' + sheet.sub);
  eq(sheet.dates, ['2026-10-28', '2026-10-23', '2026-10-16', '2026-10-02', '2026-10-02', '2026-09-18', '2026-09-04'], 'every note is on the sheet, newest date first');
  eq(sheet.texts[3], LONG_WORD, 'same-day notes: the later-added is first (n4 before n3)');
  eq(sheet.texts[4], HOSTILE, '...and the markup note prints as text');
  ok(sheet.texts.includes(BIG_TEXT) && sheet.texts.includes('Line one.\nLine two after a break.\n\nLine four.'), 'the 2000-character note and the line breaks are whole');
  ok(!sheet.html.includes('<img'), 'no markup from a note reaches the sheet');
  ok(!sheet.texts.some(t => t.includes('Ben only')), 'only this student\'s notes');
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [816, 1056]]) {
    await page.setViewportSize({ width: w, height: h }); await settle(page, 100);
    await page.emulateMedia({ media: 'print' }); await settle(page, 80);
    const vis = await page.evaluate(() => getComputedStyle(document.getElementById('printArea')).display);
    ok(vis === 'block', `print @${w}x${h}: the sheet is the page`);
    await textInBoxes(page, '#printArea, #printArea .note-print', `printed teacher copy @${w}x${h}`);
    const over = await page.evaluate(() => { const a = document.getElementById('printArea'); return a.scrollWidth - a.clientWidth; });
    ok(over <= 1, `printed copy @${w}x${h}: nothing sticks out sideways (${over})`);
    await page.emulateMedia({ media: 'screen' });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.close();
}

/* ================= challenge ================= */
{
  const page = await fresh({ 'Period 3': record({ notes: false }) }, 'Period 3');
  await pick(page, NAMES[0]);
  await page.check('#challengeOn'); await page.dispatchEvent('#challengeOn', 'change');
  eq(await page.inputValue('#challengeTarget'), '40', 'Turn on defaults the target to 40');
  eq(await page.evaluate(() => document.getElementById('challengeText').textContent), '12 of 40 books finished', 'the panel reads "12 of 40"');
  const bar = () => page.evaluate(() => { const b = document.getElementById('challengeBar'); return { now: b.getAttribute('aria-valuenow'), max: b.getAttribute('aria-valuemax'), text: b.getAttribute('aria-valuetext'), w: document.getElementById('challengeFill').style.width, met: document.getElementById('challengeFill').classList.contains('met') }; });
  eq(await bar(), { now: '12', max: '40', text: '12 of 40', w: '30%', met: false }, 'the bar is 30% and says so to a screen reader');
  const col = () => page.evaluate(() => [...document.querySelectorAll('#summaryTableBody tr')].map(tr => [tr.children[0].textContent, tr.querySelector('.chal-col .gval').textContent]));
  eq(await col(), [[NAMES[0], '12 of 40'], [NAMES[1], '3 of 40'], [NAMES[2], '0 of 40'], [NAMES[3], '43 of 40']], 'the Challenge column, from the finished books');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('#summaryTable th.chal-col')).display !== 'none'), 'the column is shown');
  await pick(page, NAMES[3]);
  eq(await page.evaluate(() => document.getElementById('challengeText').textContent), '43 of 40 books finished — challenge complete', 'past the target: says so');
  eq((await bar()).w, '100%', '...and the bar stops at full');
  ok((await bar()).met, '...in the done colour');
  await pick(page, NAMES[2]);
  eq((await bar()).w, '0%', 'nothing finished: an empty bar');
  // finishing a book updates the panel and the table
  await page.fill('#entryBook', 'Hatchet'); await page.fill('#entryPages', '30'); await page.click('#addEntryBtn');
  await page.check('#bookProgressList input[data-book-key="hatchet"]');
  eq(await page.evaluate(() => document.getElementById('challengeText').textContent), '1 of 40 books finished', 'checking a book off moves the count');
  eq((await col())[2][1], '1 of 40', '...and the table');
  // change the target
  await page.fill('#challengeTarget', '20'); await page.dispatchEvent('#challengeTarget', 'change');
  eq((await stored(page))['Period 3'].bookChallenge, 20, 'the target is saved');
  eq((await col())[0][1], '12 of 20', 'the table follows the target');
  await pick(page, NAMES[0]);
  eq((await bar()).w, '60%', '12 of 20 is 60%');
  await page.fill('#challengeTarget', ''); await page.dispatchEvent('#challengeTarget', 'change');
  eq((await stored(page))['Period 3'].bookChallenge, 40, 'a blank target falls back to 40');
  await page.fill('#challengeTarget', '5000'); await page.dispatchEvent('#challengeTarget', 'change');
  eq((await stored(page))['Period 3'].bookChallenge, 1000, 'a target is held to 1000');
  await page.fill('#challengeTarget', '40'); await page.dispatchEvent('#challengeTarget', 'change');
  // sort by the column
  await page.click('#summaryTable th.chal-col');
  eq((await col()).map(r => r[0]), [NAMES[2], NAMES[1], NAMES[0], NAMES[3]], 'sorting by Challenge orders by books finished');
  // survives reload; a bad stored value is cleaned
  await page.reload(); await page.waitForSelector('#summaryTableBody tr');
  ok(await page.isChecked('#challengeOn') && (await page.inputValue('#challengeTarget')) === '40', 'the challenge survives a reload');
  await page.close();
  const bad = record({ challenge: 40 }); bad.bookChallenge = 'lots'; bad.notes = { [NAMES[0]]: [{ id: 'x', date: 'soon', text: 'x' }, { id: 'y', date: '2026-10-01', text: '<b>ok</b>' }, 7] };
  const p2 = await fresh({ Bad: bad }, 'Bad');
  await pick(p2, NAMES[0]);
  eq((await noteTexts(p2)).map(x => x[1]), ['<b>ok</b>'], 'a hand-edited record: only the well-formed note is shown');
  ok(await p2.evaluate(() => document.getElementById('challengePanel').hidden), 'a non-numeric target is off');
  await p2.close();
}

/* ================= undo of a deleted class brings the notes and the challenge back ================= */
{
  const page = await fresh({ A: record({ challenge: 40 }), B: record({ notes: false }) }, 'A');
  await answers(page);
  await page.click('#deleteSectionBtn'); await settle(page, 150);
  await page.click('#undoBtn'); await settle(page, 150);
  const a = (await stored(page)).A;
  ok(a && a.bookChallenge === 40 && a.notes && a.notes[NAMES[0]].length === NOTES.length, 'Undo of a deleted class restores its notes and challenge');
  await page.close();
}

/* ================= layout of every note and challenge cell, three sizes ================= */
for (const theme of ['light', 'dark']) {
  const page = await fresh({ 'Period 3': record({ challenge: 40 }) }, 'Period 3', { theme });
  await pick(page, NAMES[0]);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h }); await settle(page, 120);
    const lab = `${theme} @${w}x${h}`;
    await textInBoxes(page, '#noteList li', `every conference note, ${lab}`);
    eq(await page.evaluate(() => document.querySelectorAll('#noteList li').length), NOTES.length, `${lab}: all ${NOTES.length} notes laid out`);
    await textInBoxes(page, '#challengePanel', `the challenge panel, ${lab}`);
    await textInBoxes(page, '#summaryTableBody tr .chal-col', `every Challenge cell, ${lab}`);
    await pageFits(page, lab);
    // buttons stay clickable: each note's Edit and Delete are inside its row
    const btn = await page.evaluate(() => [...document.querySelectorAll('#noteList li')].filter(li => { const l = li.getBoundingClientRect(); return [...li.querySelectorAll('button')].some(b => { const r = b.getBoundingClientRect(); return r.right > l.right + 1 || r.left < l.left - 1; }); }).length);
    eq(btn, 0, `${lab}: every Edit and Delete button is inside its note`);
    if (SHOTS && theme === 'light' && w === 1280) {
      await page.locator('#logCard').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(SHOTS, 'student-panel-notes-challenge-1280x720.png') });
    }
    if (SHOTS && theme === 'light' && w === 1920) {
      await page.evaluate(() => document.getElementById('summaryTable').scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(SHOTS, 'summary-challenge-column-1920x1080.png') });
      await page.evaluate(() => document.getElementById('confNotes').scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(SHOTS, 'conference-notes-1920x1080.png') });
    }
  }
  const v = await a11yScan(page, { impact: 'serious', include: '#logCard' });
  eq(v.map(x => x.id + ' ' + JSON.stringify(x.nodes)), [], `axe is clean on the student panel (${theme})`);
  const v2 = await a11yScan(page, { impact: 'serious', include: '#summaryTable' });
  eq(v2.map(x => x.id + ' ' + JSON.stringify(x.nodes)), [], `axe is clean on the summary table with the Challenge column (${theme})`);
  await page.close();
}

eq(errors, [], 'no page errors');
console.log(`${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
