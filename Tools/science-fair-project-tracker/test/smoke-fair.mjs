// smoke-fair.mjs — 073's S28 additions on the page: the calendar file of due dates, the
// judging rubric and score tally, and the display board checklist.
//
//   node Tools/science-fair-project-tracker/test/smoke-fair.mjs        (port 8922)
//
// What matters most: a tracker that never opened judging re-saves byte for byte as it was;
// judging is kept on the tracker and never travels in the share link; the calendar file
// holds names only when asked; board ticks are never stored; each print button's preview
// shows the pages its sheet prints on. Names are made up. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';

const PORT = 8922;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/073-science-fair-project-tracker.html';
const KEY = 'sfpt_tracker_v1';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Science Fair Project Tracker — calendar, judging, board checklist');

const server = await serve(PORT);
const browser = await launch();

async function open(seedRaw, { width = 1400, height = 1000 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  page.__answers = [];
  page.on('dialog', async d => { const a = page.__answers.length ? page.__answers.shift() : true; if (a) await d.accept(); else await d.dismiss(); });
  if (seedRaw !== undefined) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seedRaw]);
  await page.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await settle(page, 250);
  return page;
}
const raw = page => page.evaluate(k => localStorage.getItem(k), KEY);
const stored = async page => JSON.parse(await raw(page));
const clean = async (page, tag) => {
  eq(page.__errs.length, 0, `${tag}: no page/console errors: ${JSON.stringify(page.__errs.slice(0, 3))}`);
  eq(page.__blocked.length, 0, `${tag}: nothing left the site`);
  await page.context().close();
};

const ROSTER = ['Ada Quill', 'Bram Finch', 'Cora Lark'];
const TRACKER = {
  id: 'tfair1', name: 'Fair 2027', roster: ROSTER,
  milestones: [{ id: 'm1', name: 'Question & Hypothesis', due: '2027-02-12' }, { id: 'm2', name: 'Board', due: '' }],
  done: { 'Ada Quill|m1': true }, notes: { 'Bram Finch|m1': 'needs a variable' },
};
const envelope = list => JSON.stringify({ v: 2, data: { list, currentId: list[0].id } });

/* ── 1. a tracker with no judging re-saves byte for byte ───────────────── */
{
  const seed = envelope([TRACKER]);
  const page = await open(seed);
  await page.click('#saveRosterBtn');            // a save with nothing changed
  await settle(page, 80);
  eq(await raw(page), seed, 'a tracker without judging re-saves byte-identical');
  ok(!(await raw(page)).includes('judging'), 'and gains no judging field');
  ok(await page.isVisible('#judgeStartBtn') && !(await page.isVisible('#judgeTable')), 'judging is offered, not open');

  /* calendar file */
  ok(!(await page.$eval('#icsBtn', b => b.disabled)), 'a dated milestone enables Download due dates');
  const off = await downloadText(page, '#icsBtn', { what: 'the calendar file' });
  ok(off.includes('DTSTART;VALUE=DATE:20270212') && off.includes('DTEND;VALUE=DATE:20270213'), 'the file has the all-day event');
  ok(off.includes('UID:sfpt-tfair1-m1@aspermylessonplan.com'), 'with its stable UID');
  ok(ROSTER.every(n => !off.replace(/\r\n /g, '').includes(n)), 'with names off, no roster name is in the file');
  ok(off.replace(/\r\n /g, '').includes('2 of 3 students not done yet.'), 'only a count');
  ok(!off.includes('Board'), 'the milestone with no date is skipped');
  await page.check('#icsNames');
  const on = (await downloadText(page, '#icsBtn', { what: 'the calendar file with names' })).replace(/\r\n /g, '');
  ok(on.includes('Not done yet: Bram Finch\\, Cora Lark.'), 'with names on, the names of students not done are in it');
  ok(!on.includes('needs a variable'), 'a status note never is');
  eq(await raw(page), seed, 'downloading writes nothing');
  await page.fill('[data-mdue="m1"]', '');
  await page.dispatchEvent('[data-mdue="m1"]', 'input');
  ok(await page.$eval('#icsBtn', b => b.disabled), 'no dated milestone: the button is disabled');
  ok((await page.textContent('#icsReason')).includes('Give a milestone a due date first'), 'and says why');
  await clean(page, 'resave and calendar');
}

/* ── 2. judging: set up, score, tally, keep, never share ───────────────── */
{
  const page = await open(envelope([TRACKER]));
  await page.click('#judgeStartBtn');
  await settle(page, 80);
  eq(await page.$$eval('#judgeTable tbody th', t => t.map(x => x.textContent)), ROSTER, 'projects start as the students');
  eq(await page.$$eval('#judgeTable thead th', t => t.length), 9, 'six criteria, total and rank');
  let doc = await stored(page);
  const j = doc.data.list[0].judging;
  eq(Object.keys(doc.data.list[0]), ['id', 'name', 'roster', 'milestones', 'done', 'notes', 'judging'], 'judging is the tracker\'s last field');
  eq(j.criteria.length, 6, 'six criteria saved');
  const cids = j.criteria.map(c => c.id);
  const score = async (row, col, v) => {
    const sel = `.jd-score[data-p="${row}"][data-c="${cids[col]}"]`;
    await page.fill(sel, String(v));
    await page.press(sel, 'Tab');
  };
  const rows = [[4, 3, 3, 3, 4, 3], [3, 4, 4, 3, 3, 3], [3, 3, 3, 3, 3, 3]];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) await score(r, c, rows[r][c]);
  eq(await page.$$eval('.jd-total', t => t.map(x => x.textContent)), ['20', '20', '18'], 'totals');
  eq(await page.$$eval('.jd-rank', t => t.map(x => x.textContent)), ['1', '1', '3'], 'ties share rank 1, the next is 3');
  eq(await page.$eval(`[data-mean="${cids[0]}"]`, t => t.textContent), '3.3', 'per-criterion mean');
  await score(2, 0, 7);
  ok((await page.textContent('#judgeMsg')).includes('The most this criterion gives is 4.'), 'a score above max is refused with the reason');
  eq(await page.inputValue(`.jd-score[data-p="2"][data-c="${cids[0]}"]`), '3', 'and the box goes back to the score it had');
  eq(await page.$eval(`.jd-score[data-p="2"][data-c="${cids[0]}"]`, e => e.getAttribute('aria-invalid')), 'true', 'marked invalid');
  doc = await stored(page);
  eq(doc.data.list[0].judging.projects.map(p => p.scores[cids[0]]), [4, 3, 3], 'scores saved as numbers');

  /* rubric edits */
  await page.click('#judgeRubric summary');
  await page.fill(`#jdName-${cids[4]}`, 'Board (Zed criterion)');
  await page.press(`#jdName-${cids[4]}`, 'Tab');
  ok((await page.$$eval('#judgeTable thead th', t => t.map(x => x.textContent))).some(t => t.startsWith('Board (Zed criterion)')), 'a renamed criterion heads its column');
  await page.fill(`#jdMax-${cids[0]}`, '3');
  await page.press(`#jdMax-${cids[0]}`, 'Tab');
  ok((await page.textContent('#judgeMsg')).includes('1 score was above 3 and was cleared'), 'lowering a max clears the scores above it and says so');
  eq((await stored(page)).data.list[0].judging.criteria[0].max, 3, 'the new max is saved');

  /* projects typed in */
  await page.fill('#judgeProjects', 'Ada Quill\nZed Secretproject');
  await page.click('#judgeSaveProjectsBtn');
  eq(await page.$$eval('#judgeTable tbody th', t => t.map(x => x.textContent)), ['Ada Quill', 'Zed Secretproject'], 'typed project names replace the list');
  eq((await stored(page)).data.list[0].judging.projects[0].scores[cids[1]], 3, 'a project kept by name keeps its scores');

  /* survives a reload */
  const before = await raw(page);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 200);
  eq(await raw(page), before, 'reload changes nothing stored');
  eq(await page.$$eval('.jd-total', t => t.map(x => x.textContent)), ['16', '–'], 'and the tally comes back (Ada lost the 4 the lowered max cleared)');

  /* never in the share link */
  await page.click('#shareBtn');
  await settle(page, 250);
  const link = await page.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
  ok(!!link, 'the share link was copied');
  const payload = JSON.stringify(await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('milestones')), link));
  ok(payload.includes('Question & Hypothesis'), 'the link carries the milestones');
  ok(!/judging|Zed|Secretproject|criteria|Ada Quill/.test(payload), 'and no judging field, project, criterion or name');

  /* duplicate copies judging, remove drops it */
  page.__answers.push('Fair copy');
  await page.click('#dupTrackerBtn');
  await settle(page, 120);
  ok(!!(await stored(page)).data.list[1].judging, 'Duplicate copies the judging');
  page.__answers.push(true);
  await page.click('#judgeRemoveBtn');
  await settle(page, 80);
  ok(!('judging' in (await stored(page)).data.list[1]), 'Remove judging deletes the field');
  ok(await page.isVisible('#judgeStartBtn'), 'and offers it again');
  await clean(page, 'judging');
}

/* ── 3. printing: each preview shows the pages its sheet prints on ─────── */
{
  const page = await open(envelope([TRACKER]));
  await page.click('#judgeStartBtn');
  await settle(page, 80);
  const preview = async (btn) => {
    await page.click(btn);
    await page.waitForSelector('.pk-preview[open] .pk-preview-status', { timeout: 10000 });
    await page.waitForFunction(() => /^Page \d+ of \d+$/.test(document.querySelector('.pk-preview-status').textContent));
    const t = await page.textContent('.pk-preview-status');
    return t;
  };
  eq(await preview('#previewJudgeBtn'), 'Page 1 of 3', 'judge sheets: one landscape page per project');
  ok((await page.$$eval('#printArea .jd-sheet', s => s.length)) === 3, 'three judge sheets built');
  ok((await page.textContent('#printArea')).includes('Project: Cora Lark'), 'each names its project');
  ok((await page.textContent('#printArea')).includes('The question is unclear or cannot be answered by an experiment.'), 'and carries the level descriptors');
  const a1 = await a11yScan(page);
  eq(a1.map(v => v.id), [], 'axe: nothing serious with the judge-sheet preview open');
  await page.click('.pk-preview-close');
  eq(await preview('#previewResultsBtn'), 'Page 1 of 1', 'results: one page');
  await page.click('.pk-preview-close');
  eq(await preview('#previewBoardBtn'), 'Page 1 of 1', 'board checklist: one page');
  await page.click('.pk-preview-print');
  await settle(page, 120);
  eq(await page.evaluate(() => window.__prints), 1, 'the preview\'s Print prints once');
  eq(await page.evaluate(() => window.__prints), 1, 'previews alone never printed');
  await clean(page, 'printing');
}

/* ── 4. board checklist: project view ticks are never stored ───────────── */
{
  const page = await open(envelope([TRACKER]));
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort());
  const before = await raw(page);
  eq(await page.$$eval('#boardDiagram .board-panel', p => p.map(x => x.querySelector('h3').textContent)), ['Left panel', 'Center panel', 'Right panel'], 'three panels in the diagram');
  eq(await page.$$eval('#boardDiagram .board-strip li', l => l.map(x => x.textContent)), ['Materials', 'Procedure', 'Photos', 'References'], 'and the bottom strip');
  eq(await page.$$eval('#boardList input[type=checkbox]', c => c.length), 0, 'no tick boxes until Project view');
  await page.check('#boardView');
  eq(await page.$$eval('#boardList input[type=checkbox]', c => c.length), 13, 'thirteen tick boxes in Project view');
  await page.fill('#boardFor', 'Zed Secretproject');
  await page.check('#bc-left-question');
  await page.check('#bc-centre-graph');
  eq(await page.textContent('#boardCount'), '2 of 13 on the board', 'the count follows the ticks');
  eq(await raw(page), before, 'ticking stores nothing in the tracker');
  eq(await page.evaluate(() => Object.keys(localStorage).sort()), keysBefore, 'and no new key');
  await page.click('#previewBoardBtn');
  await page.waitForSelector('.pk-preview[open]');
  const sheet = await page.textContent('#printArea');
  ok(sheet.includes('Project: Zed Secretproject · 2 of 13 on the board'), 'the printed checklist carries the project being checked');
  eq(await page.$$eval('#printArea .bc-box', b => b.filter(x => x.textContent === '☑').length), 2, 'with its two ticks');
  await page.click('.pk-preview-close');
  const a2 = await a11yScan(page);
  eq(a2.map(v => v.id), [], 'axe: nothing serious in Project view');
  await page.click('#boardClearBtn');
  eq(await page.textContent('#boardCount'), '0 of 13 on the board', 'Clear ticks clears them');
  await page.reload({ waitUntil: 'networkidle' });
  ok(!(await page.isChecked('#boardView')) || (await page.$$eval('#boardList input:checked', c => c.length)) === 0, 'a reload brings no tick back');
  await clean(page, 'board');
}

/* ── 5. dark theme: the new cards draw with tokens ─────────────────────── */
{
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  await page.addInitScript(([k, v]) => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); localStorage.setItem(k, v); }, [KEY, envelope([TRACKER])]);
  page.on('dialog', d => d.accept());
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await page.click('#judgeStartBtn');
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'dark theme is on');
  const a3 = await a11yScan(page);
  eq(a3.map(v => v.id), [], 'axe: nothing serious in dark with judging open');
  await clean(page, 'dark');
}

await browser.close();
server.close();
console.log(`  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
