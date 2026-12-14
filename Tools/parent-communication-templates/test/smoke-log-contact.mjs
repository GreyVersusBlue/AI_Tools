// smoke-log-contact.mjs — 085's "Log this in the Parent Contact Log" (WG06).
//   node Tools/parent-communication-templates/test/smoke-log-contact.mjs
// Copy, Compose email and Print only offer the log; the teacher's click on the
// button is what writes. Every name here is invented. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9660;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/085-parent-communication-templates.html';

let passed = 0; const fails = [];
const ok = (c, l) => { if (c) passed++; else { fails.push(l); console.log('  FAIL ' + l); } return c; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Parent Communication Templates — log what you send');

async function fresh(width = 1280, height = 900) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(() => {
    window.print = () => { window.__printed = (window.__printed || 0) + 1; };
    if (!localStorage.getItem('pcl_roster_v1')) {
      localStorage.setItem('pcl_roster_v1', JSON.stringify(['Ada Okonkwo', 'Ben Marsh', 'Cy Diaz']));
      localStorage.setItem('np_rosters', JSON.stringify({ 'Period 3': ['Ada Okonkwo', 'Ben Marsh', 'Cy Diaz', 'Zed Nobody'] }));
    }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });
  });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const entries = page => page.evaluate(() => JSON.parse(localStorage.getItem('pcl_entries_v1') || '[]'));
const pickTemplate = (page, id) => page.click(`.tpl-row[data-id="${id}"]`);
const setStudent = (page, name) => page.fill('input[data-field="Student"]', name);

/* ── a single letter: Copy offers, the click logs, a second click adds nothing ── */
const page = await fresh();
eq(await page.isHidden('#logRow'), true, 'the log row is hidden until an action');
await setStudent(page, 'Ada Okonkwo');
await page.click('#copyBtn');
await settle(page, 200);
eq(await page.isVisible('#logRow'), true, 'Copy shows the log row');
eq((await entries(page)).length, 0, 'Copy alone logs nothing');
await page.click('#logContactBtn');
let e = await entries(page);
eq(e.length, 1, 'one click logs one entry');
eq([e[0].student, e[0].method, e[0].reason], ['Ada Okonkwo', 'Email', 'Positive news'], 'pos_praise to Ada: Email, Positive news');
ok(/^\d{4}-\d{2}-\d{2}$/.test(e[0].date), 'dated today: ' + e[0].date);
ok(e[0].outcome.startsWith('Sent: General Praise Note — A quick note about Ada Okonkwo'), 'outcome names the template and merged subject: ' + e[0].outcome);
await page.click('#logContactBtn');
eq((await entries(page)).length, 1, 'pressing it again still leaves one');
ok(/Already logged today.*Ada Okonkwo/.test(await page.textContent('#logMsg')), 'and says so, naming her');

/* ── the method follows the action; the reason follows the template ── */
await page.click('#printOneBtn');
eq([await page.inputValue('#logMethod'), await page.evaluate(() => window.__printed)], ['Note home', 1], 'Print letter presets Note home');
await page.click('#emailBtn');
eq(await page.inputValue('#logMethod'), 'Email', 'Compose email presets Email');
for (const [id, reason] of [['aca_tutor', 'Academic support'], ['aca_missing', 'Grades / missing work'], ['beh_concern', 'Behavior'],
  ['log_absence', 'Attendance'], ['meet_request', 'Scheduling / logistics'], ['log_fieldtrip', 'Scheduling / logistics'], ['pos_kindness', 'Positive news']]) {
  await pickTemplate(page, id);
  eq(await page.isHidden('#logRow'), true, id + ': picking a template hides a stale offer');
  await page.click('#copyBtn');
  ok((await page.textContent('#logWhy')).includes(reason), `${id} files under ${reason}`);
}
/* a custom template maps by its category */
await pickTemplate(page, 'beh_concern');
page.on('dialog', d => d.accept('My behavior note'));
await page.click('#saveCustomBtn');
await settle(page, 200);
await page.click('#copyBtn');
ok((await page.textContent('#logWhy')).includes('Behavior'), 'a custom behavior template files under Behavior');

/* ── a blank Student is explained, not logged ── */
await page.fill('input[data-field="Student"]', '');
await page.click('#copyBtn');
await page.click('#logContactBtn');
ok(/Student blank/.test(await page.textContent('#logMsg')), 'blank Student: told to fill it in');
eq((await entries(page)).length, 1, 'and nothing was added');
await page.close();

/* ── batch: 3 on 068's roster plus 1 not ── */
const b = await fresh();
await b.check('#batchToggle');
await b.selectOption('#importSelect', { label: 'Period 3 (4)' }).catch(async () => {
  const labels = await b.$$eval('#importSelect option', o => o.map(x => x.textContent));
  await b.selectOption('#importSelect', { index: labels.length - 1 });
});
await settle(b, 200);
await b.click('#printBatchBtn');
eq(await b.textContent('#logContactBtn'), 'Log all 4', 'the batch button counts the printed batch');
eq(await b.inputValue('#logMethod'), 'Note home', 'batch print presets Note home');
await b.fill('#logInitials', 'DM');
await b.click('#logContactBtn');
e = await entries(b);
eq(e.map(x => x.student), ['Ada Okonkwo', 'Ben Marsh', 'Cy Diaz'], 'three entries, the three on the roster');
eq(e.every(x => x.initials === 'DM' && x.reason === 'Positive news'), true, 'with the initials and the reason');
const msg = await b.textContent('#logMsg');
ok(/Zed Nobody/.test(msg) && /Logged 3 contacts/.test(msg), 'the message names the one not on the roster: ' + msg);
await b.click('#logContactBtn');
eq((await entries(b)).length, 3, 'a second press adds none');
eq(b.__errs?.length ?? 0, 0, 'no page errors');
await b.close();

/* ── AI-347: a batch of 李明, 王芳 and Ada logs three, and names who it skipped ── */
const u = await fresh();
await u.evaluate(() => {
  localStorage.setItem('pcl_roster_v1', JSON.stringify(['李明', '王芳', 'Ada', 'José Ruiz', 'Jose Ruiz']));
  localStorage.setItem('np_rosters', JSON.stringify({ 'Period 1': ['李明', '王芳', 'Ada'], 'Period 2': ['王芳', 'José Ruiz', 'Jose Ruiz'] }));
});
await u.reload({ waitUntil: 'networkidle' });
await u.check('#batchToggle');
await u.selectOption('#importSelect', { label: 'Period 1 (3)' });
await settle(u, 200);
await u.click('#printBatchBtn');
await u.click('#logContactBtn');
eq((await entries(u)).map(x => x.student), ['李明', '王芳', 'Ada'], 'a non-Latin batch logs all three');
eq(new Set((await entries(u)).map(x => x.id)).size, 3, 'with three distinct ids');
await u.selectOption('#importSelect', { label: 'Period 2 (3)' });
await settle(u, 200);
await u.click('#printBatchBtn');
await u.click('#logContactBtn');
const um = await u.textContent('#logMsg');
ok(/Logged 2 contacts/.test(um) && /Already logged today[^.]*王芳/.test(um), 'a second class: 王芳 is named as already logged, José and Jose both log: ' + um);
eq((await entries(u)).length, 5, 'five entries, none merged');
await u.uncheck('#batchToggle');
await u.fill('input[data-field="Student"]', '王芳');
await u.click('#printOneBtn');
await u.click('#logContactBtn');
ok(/Already logged today[^.]*王芳/.test(await u.textContent('#logMsg')), 'a single letter to 王芳 the same day is already logged, as it should be');
await u.close();

/* ── clipboard refused: the prompt() fallback still offers the log row ── */
const c = await fresh();
await c.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); });
c.on('dialog', d => d.accept());
await c.fill('input[data-field="Student"]', 'Ada Okonkwo');
await c.click('#copyBtn');
await settle(c, 300);
eq(await c.isVisible('#logRow'), true, 'copy failed, prompt shown: the log row is still offered');
ok(!/^Copied/.test(await c.textContent('#shareNote')), 'and it does not claim "Copied."');
await c.click('#logContactBtn');
eq((await entries(c)).length, 1, 'and logs');
await c.close();

/* ── no roster in 068 yet ── */
const n = await prepPage(browser, BASE, { width: 1280, height: 900 });
await n.addInitScript(() => { window.print = () => {}; });
await n.goto(PAGE, { waitUntil: 'networkidle' });
await n.fill('input[data-field="Student"]', 'Ada Okonkwo');
await n.click('#printOneBtn');
await n.click('#logContactBtn');
ok(/no roster on this device/.test(await n.textContent('#logMsg')), 'no roster: says why nothing is logged');
await n.close();

/* ── layout: nothing scrolls sideways at 360, and the row stays inside its card ── */
for (const w of [360, 1024, 1280]) {
  const p = await fresh(w, 800);
  await setStudent(p, 'Ada Okonkwo');
  await p.click('#copyBtn');
  const m = await p.evaluate(() => {
    const r = document.getElementById('logRow').getBoundingClientRect();
    const card = document.getElementById('logRow').parentElement.getBoundingClientRect();
    const kids = [...document.querySelectorAll('#logRow button, #logRow select, #logRow input')].map(x => x.getBoundingClientRect());
    return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      inside: r.left >= card.left - 1 && r.right <= card.right + 1 && kids.every(k => k.left >= r.left - 1 && k.right <= r.right + 1) };
  });
  ok(m.sw <= m.cw, `${w}px: no sideways scroll (${m.sw} > ${m.cw})`);
  ok(m.inside, `${w}px: the log row and its controls stay inside the card`);
  await p.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
