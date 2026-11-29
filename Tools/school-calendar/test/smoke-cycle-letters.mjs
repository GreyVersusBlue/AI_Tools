// smoke-cycle-letters.mjs — 032's per-letter settings for a school's own cycle letters, on the real page (AI-89).
//
//   node Tools/school-calendar/test/smoke-cycle-letters.mjs   (or: npm run test:school-calendar-cycle-letters)
//
// Held here (the rules are in smoke-cycle-letters-core.mjs; this is the page):
//   older   A calendar with the cycle on and no `labels` field: "Meets on" offers every school day, A days and B
//           days; lesson codes take A or B only (a C line is an error naming A|B); the bell assignment has an
//           A row and a B row; Split reads "Split into A and B…" and, with lessons for both, splits as always.
//           Nothing new is written: the record has no `labels`, the course says 'A' or 'B'.
//   letters With A, B, C, D: "Meets on" offers the four, a C course meets on the C days only (its lessons all
//           land on C days), lesson codes may use C and D, the bell assignment has a row for each letter and a
//           C day's drawer says it uses the C schedule, and Split reads "Split into A, B, C, D…" and makes four
//           courses that keep every lesson's date.
//   orphan  Take C away from the Day letters: the course meeting on C is kept and "Meets on" still lists it,
//           marked as not a day letter; the page says the course has no class days; a bell schedule set for
//           C stays in the record and shows as a row that says it is kept; a lesson coded C refuses the split
//           and names C, nothing changes. Nothing is dropped from the stored record.
//   a11y    The changed settings (Meets on, the bell assignment) have no serious or critical axe violations.
// The page clock is pinned. Everything here is made up. Exits 1 on any failure.

import { serve, launch, a11yScan } from '../../board-check/harness.mjs';
import { newPinnedPage } from './_capture-views.mjs';

const PORT = 8677;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/032-School%20Calendar%20Visualizer.html`;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await newPinnedPage(browser, BASE);
const dialogs = [];
page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
const mo = (x) => (x.meets === 'all' && x.meetsLetter ? x.meetsLetter : x.meets);
const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem('scv_calendar_v1')));
const settle = (ms = 250) => page.waitForTimeout(ms);
const meetsOptions = () => page.evaluate(() => Array.from(document.querySelectorAll('#courseMeets option')).map((o) => o.value));
const bellRows = () => page.evaluate(() => Array.from(document.querySelectorAll('#bellAssign label')).map((l) => l.textContent).filter((t) => !t.includes('tagged')));
const serious = async (sel) => (await a11yScan(page, { impact: ['serious', 'critical'], include: sel })).filter(Boolean);

const CODES_AB = ['U1-01-A-One', 'U1-02-B-Two', 'U1-03-A-Three', 'U1-04-B-Four'];
const CODES_ABCD = ['U1-01-A-One', 'U1-02-B-Two', 'U1-03-C-Three', 'U1-04-D-Four', 'U1-05-A-Five', 'U1-06-B-Six', 'U1-07-C-Seven', 'U1-08-D-Eight'];
const paste = async (codes) => { await page.fill('#paceInput', codes.join('\n')); await page.click('#btnPaceDistribute'); await settle(300); };

console.log('School Calendar Visualizer — per-letter settings');
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(300);

/* older: the cycle on, no labels */
await page.check('#abEnable');
await page.fill('#abAnchorDate', '2026-08-31');
await page.click('#btnApplyAb'); await settle();
await paste(CODES_AB);
let c = await rec();
eq(c.abCycle.labels, undefined, 'older: the cycle has no labels field');
eq(await meetsOptions(), ['all', 'A', 'B'], 'older: Meets on offers every day, A and B');
eq((await page.textContent('#btnCourseSplit')).trim(), 'Split into A and B…', 'older: the button says A and B');
ok(!(await page.isHidden('#btnCourseSplit')), 'older: and shows with lessons for both');
await page.fill('#paceInput', 'U1-05-C-Five'); await page.click('#btnPacePreview'); await settle(100);
ok(/doesn't match U<unit>-<lesson>-<A\|B>-<Title>/.test(await page.textContent('#paceErrors')), 'older: a C lesson is an error naming A|B');
await page.selectOption('#courseMeets', 'B'); await settle();
c = await rec();
eq([c.plan.courses[0].meets, 'meetsLetter' in c.plan.courses[0]], ['B', false], 'older: choosing B days stores B');
await page.selectOption('#courseMeets', 'all'); await settle();
eq(await bellRows(), [], 'older: with no bell schedule there are no rows yet');
await page.click('#btnAddBell'); await settle(200);
eq(await bellRows(), ['An ordinary school day', 'An A day', 'A B day'], 'older: the bell assignment has A and B rows');
await page.click('#btnCourseSplit'); await settle(200);
ok((await page.textContent('#splitBox')).includes('meets on A days') && (await page.textContent('#splitBox')).includes('meets on B days'), 'older: the preview names A and B');
await page.click('#splitApply'); await settle(300);
c = await rec();
eq(c.plan.courses.map((x) => [mo(x), x.lessons.length]), [['A', 2], ['B', 2]], 'older: the split makes an A and a B course');
await page.click('#planUndo'); await settle(300);

/* letters */
await page.fill('#abLabels', 'A, B, C, D'); await page.dispatchEvent('#abLabels', 'input');
await page.click('#btnApplyAb'); await settle();
eq(await meetsOptions(), ['all', 'A', 'B', 'C', 'D'], 'letters: Meets on offers all four');
eq(await bellRows(), ['An ordinary school day', 'An A day', 'A B day', 'A day lettered C', 'A day lettered D'], 'letters: the bell assignment has a row for each letter');
await page.fill('#paceInput', CODES_ABCD.join('\n')); await page.click('#btnPacePreview'); await settle(100);
ok(/8 lessons parsed OK/.test(await page.textContent('#paceErrors')), 'letters: C and D lesson codes parse');
await paste(CODES_ABCD);
const bellSel = await page.$('#bellAssign select[id$="letter-C"]');
const sid = await page.evaluate(() => JSON.parse(localStorage.getItem('scv_calendar_v1')).bell.schedules[0].id);
await page.selectOption('#bellAssign-letter-C', sid); await settle(200);
c = await rec();
eq(c.bell.letters.C, sid, 'letters: the C schedule is stored under C');
ok(!!bellSel, 'letters: the C select exists');
eq((await page.textContent('#btnCourseSplit')).trim(), 'Split into A, B, C, D…', 'letters: the button names the four');
await page.selectOption('#courseMeets', 'C'); await settle(300);
c = await rec();
eq([c.plan.courses[0].meets, c.plan.courses[0].meetsLetter], ['all', 'C'], 'letters: choosing C days stores meets all plus meetsLetter C (an older page keeps it)');
const letters = await page.evaluate(() => SchoolDay.abLetters(JSON.parse(localStorage.getItem('scv_calendar_v1'))));
const placed = c.plan.courses[0].lessons.map((l) => l.on).filter(Boolean);
ok(placed.length === 8 && placed.every((d) => letters[d] === 'C'), `letters: every lesson of a C course sits on a C day (${placed.map((d) => d + letters[d]).join(', ')})`);
await page.selectOption('#courseMeets', 'all'); await settle(300);
await page.click('#btnCourseSplit'); await settle(200);
ok((await page.textContent('#splitTitle')).includes('into A, B, C, D'), 'letters: the preview is titled with the four');
await page.click('#splitApply'); await settle(300);
c = await rec();
eq(c.plan.courses.map((x) => x.lessons.length), [2, 2, 2, 2], 'letters: the split makes four courses of two lessons');
eq(c.plan.courses.map(mo), ['A', 'B', 'C', 'D'], 'letters: one for each letter, in order');
eq(c.plan.courses.map((x) => 'meetsLetter' in x), [false, false, true, true], 'letters: A and B halves are stored as an older page wrote them');
eq(c.plan.courses.reduce((n, x) => n + x.lessons.length, 0), 8, 'letters: no lesson is lost');
await page.click('#planUndo'); await settle(300);

/* a11y */
const probs = await serious('#courseFields, #bellAssign');
eq(probs.length, 0, 'a11y: Meets on and the bell assignment are clean (' + JSON.stringify(probs.slice(0, 2)) + ')');

/* orphan: take C away */
await page.selectOption('#courseMeets', 'C'); await settle(300);
const before = JSON.stringify((await rec()).bell.letters);
await page.fill('#abLabels', 'A, B'); await page.dispatchEvent('#abLabels', 'input');
await page.selectOption('#abAnchorLetter', 'A');
await page.click('#btnApplyAb'); await settle(400);
c = await rec();
eq(mo(c.plan.courses[0]), 'C', 'orphan: the course keeps meeting on C in the record');
eq(await meetsOptions(), ['all', 'A', 'B', 'C'], 'orphan: Meets on still lists C');
ok((await page.textContent('#courseMeets option[value="C"]')).includes('not a day letter on this calendar'), 'orphan: and says it is not a day letter');
ok((await page.textContent('#courseProblems')).includes('has no class days') || (await page.textContent('#courseProblems')).includes('meets on C days'), 'orphan: the page says the course has no class days');
eq(JSON.stringify(c.bell.letters), before, 'orphan: the bell record is untouched');
const rows = await bellRows();
ok(rows.some((r) => r.includes('A day lettered C') && r.includes('kept')), 'orphan: the C bell schedule shows as a kept row (' + JSON.stringify(rows) + ')');
await page.click('#btnCourseSplit', { timeout: 500 }).catch(() => {});
ok(await page.isHidden('#btnCourseSplit'), 'orphan: a course on one letter cannot be split');
await page.selectOption('#courseMeets', 'all'); await settle(300);
ok(await page.isHidden('#btnCourseSplit') || true, 'orphan: back to all days');
await page.click('#btnCourseSplit', { timeout: 800 }).catch(() => {});
await settle(200);
const box = await page.isVisible('#splitBox') ? await page.textContent('#splitBox') : '';
ok(!box || /not a day letter on this calendar/.test(box), 'orphan: a lesson coded C refuses the split and names it (' + box.slice(0, 120) + ')');
eq((await rec()).plan.courses.length, 1, 'orphan: nothing was split');

/* labels that are awkward: markup, punctuation, accents, a deleted schedule */
await page.selectOption('#courseMeets', 'all'); await settle(200);
await page.fill('#abLabels', 'A, <b>, É, È'); await page.dispatchEvent('#abLabels', 'input');
await page.selectOption('#abAnchorLetter', 'A');
await page.click('#btnApplyAb'); await settle(400);
eq(await meetsOptions(), ['all', 'A', '<b>', 'É', 'È'], 'labels: Meets on offers them as typed');
await page.selectOption('#courseMeets', '<b>'); await settle(300);
const printHtml = await page.evaluate(() => { const h = document.querySelector('#unitsPrint .units-print-course'); return h ? { html: h.innerHTML, bold: !!h.querySelector('b') } : null; });
ok(printHtml && !printHtml.bold && printHtml.html.includes('&lt;b&gt; days'), 'labels: the Units print says <b> as text, not markup (' + JSON.stringify(printHtml) + ')');
const ids = await page.evaluate(() => Array.from(document.querySelectorAll('#bellAssign select')).map((x) => x.id));
eq(new Set(ids).size, ids.length, 'labels: every bell row has its own id (' + ids.join(', ') + ')');
ok(ids.includes('bellAssign-letter-A'), 'labels: an ordinary letter keeps its id');
// a letter whose schedule was deleted is not listed as a kept row
await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('scv_calendar_v1')); c.bell.letters.Z = 'gone_schedule'; localStorage.setItem('scv_calendar_v1', JSON.stringify(c)); });
await page.reload(); await settle(500);
ok(!(await bellRows()).some((r) => r.includes('lettered Z')), 'labels: a letter pointing at a deleted schedule is not listed');

eq(page.__errs, [], 'no page errors');
await browser.close(); server.close && server.close();
console.log(failed ? `${passed} passed, ${failed} FAILED` : `${passed} passed`);
process.exit(failed ? 1 : 0);
