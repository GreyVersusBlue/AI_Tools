// smoke-skip.mjs — Name Picker: "Skip for today" in the picked-name dialog (G24).
//
//   node Tools/name-picker/test/smoke-skip.mjs
//
// Five names. A pick, then Skip for today: the pick is undone (history length and that student's count are back), the
// name goes into np_skipped with today's date and nowhere else (not np_absent, no OUT badge, isAbsent false), the next
// student is rolled with the same task, and fifty more picks never land on it. The Stats tab lists it with Put back; a
// reload the same day keeps it; a list dated yesterday is dropped; the S key skips too; Put back returns the name.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8797;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = BASE + '/Tools/007-Name Picker.html';
const ROSTER = ['Ada', 'Bo', 'Cy', 'Di', 'Ed'];
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => { if (JSON.stringify(a) === JSON.stringify(b)) passed++; else { failed++; console.log(`  FAIL ${l}\n    got  ${JSON.stringify(a)}\n    want ${JSON.stringify(b)}`); } };

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(({ roster }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('np_rosters', JSON.stringify({ 'Period 1': roster }));
    localStorage.setItem('np_current', JSON.stringify(roster));
    localStorage.setItem('np_prompts', JSON.stringify(['Explain your answer']));
  }, { roster: ROSTER });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await settle(page, 400);

  const ls = k => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), k);
  const today = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  /* The fastest speed, so fifty picks take seconds rather than minutes. */
  await page.evaluate(() => { const s = document.getElementById('speed'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true })); });

  const waitModal = () => page.waitForSelector('.modal-overlay #modalDone', { timeout: 20000 });
  const modalName = () => page.evaluate(() => document.querySelector('.modal-overlay .winner-name').textContent);
  const modalTask = () => page.evaluate(() => { const t = document.querySelector('.modal-overlay .prompt-task'); return t ? t.textContent.replace('📝 TASK', '') : null; });
  const pick = async () => { await page.evaluate(() => document.getElementById('pickBtn').click()); await waitModal(); return modalName(); };
  const done = async () => { await page.evaluate(() => document.getElementById('modalDone').click()); await settle(page, 150); };
  const gone = () => page.waitForFunction(() => !document.querySelector('.modal-overlay'), null, { timeout: 5000 });

  /* the dialog offers it */
  await page.evaluate(() => { const c = document.getElementById('promptsEnabled'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  const first = await pick();
  await done();
  const statsBefore = await ls('np_stats') || {};
  const histBefore = (await ls('np_history') || []).length;

  const victim = await pick();
  ok(await page.evaluate(() => !!document.getElementById('modalSkip')), 'the winner dialog has a Skip for today button');
  eq(await page.evaluate(() => document.getElementById('modalSkip').textContent), 'Skip for today', 'and it is labelled so');
  const task = await modalTask();
  ok((await ls('np_history')).length === histBefore + 1, 'the pick was recorded before the dialog (as always)');

  await page.evaluate(() => document.getElementById('modalSkip').click());
  /* Skip undoes the pick and rolls the next student, with the same task */
  await waitModal();
  const next = await modalName();
  ok(next !== victim, `the next roll is someone else (${victim} skipped, ${next} picked)`);
  eq(await modalTask(), task, 'the next student gets the same task');
  const histAfter = await ls('np_history');
  eq(histAfter.length, histBefore + 1, 'the history holds the new pick only: the skipped pick is gone');
  ok(!histAfter.some((e, i) => i >= histBefore && e.name === victim), 'no history entry for the skipped pick');
  eq((await ls('np_stats'))[victim] || 0, statsBefore[victim] || 0, 'the skipped student’s count is back to its value before the pick');
  eq(await ls('np_skipped'), { date: today, names: [victim] }, 'np_skipped holds the name with today’s date');
  const absent = await ls('np_absent');
  ok(!absent || !absent.names.includes(victim), 'nothing is written to np_absent');
  eq(await page.evaluate(() => localStorage.getItem('crh_flags_v1')), null, 'no Class Roster Hub flag is written');
  await done();

  /* fifty picks never return it */
  const seen = new Set();
  for (let i = 0; i < 50; i++) { seen.add(await pick()); await done(); }
  ok(!seen.has(victim), `fifty picks never land on ${victim} (saw ${[...seen].sort().join(', ')})`);
  eq(seen.size, 4, 'and every other student still comes up');

  /* on the board: labelled, out of reach, not absent */
  const card = await page.evaluate(v => {
    const c = [...document.querySelectorAll('#board .name-card')].find(e => e.firstChild && e.firstChild.textContent === v);
    return c ? { skipped: c.classList.contains('skipped-card'), absent: c.classList.contains('absent-card'), tag: (c.querySelector('.skip-tag') || {}).textContent } : null;
  }, victim);
  eq(card, { skipped: true, absent: false, tag: 'skipped' }, 'the board card is marked skipped, not absent');
  ok(/1 skipped today/.test(await page.evaluate(() => document.getElementById('countDisplay').textContent)), 'the count line says one is skipped today');

  /* the Stats tab */
  await page.evaluate(() => document.querySelector('button[data-tab="stats"]').click());
  await settle(page, 200);
  const stats = await page.evaluate(v => ({
    shown: !document.getElementById('skippedToday').hidden,
    list: [...document.querySelectorAll('#skippedList li span')].map(s => s.textContent),
    put: [...document.querySelectorAll('#skippedList li button')].map(b => b.textContent),
    out: [...document.querySelectorAll('#statsList .stats-item')].filter(r => r.textContent.startsWith(v)).map(r => !!r.querySelector('.absent-badge') || r.querySelector('input[data-absent-name]').checked)
  }), victim);
  eq(stats, { shown: true, list: [victim], put: ['Put back'], out: [false] }, 'Stats lists the skip with Put back; the row has no OUT badge and Absent is unticked');
  const scan = await a11yScan(page, { include: '#skippedToday' });
  eq(scan.map(v => v.id), [], 'axe: the Stats tab with the Skipped today list has no serious or critical violation');

  /* reload the same day keeps it */
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 400);
  eq(await ls('np_skipped'), { date: today, names: [victim] }, 'a reload the same day keeps the skip');
  eq(await page.evaluate(v => !!([...document.querySelectorAll('#board .name-card.skipped-card')].find(e => e.firstChild.textContent === v)), victim), true, 'and the board still shows it skipped');

  /* the S key */
  await page.evaluate(() => { const s = document.getElementById('speed'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  const second = await pick();
  ok(second !== victim, 'a pick after the reload is not the skipped student');
  await page.keyboard.press('s');
  await waitModal();
  const third = await modalName();
  ok(third !== second && third !== victim, 'S in the dialog skips too and rolls again');
  eq((await ls('np_skipped')).names.slice().sort(), [victim, second].sort(), 'two names are skipped now');
  await done();

  /* Put back */
  await page.evaluate(() => document.querySelector('button[data-tab="stats"]').click());
  await settle(page, 150);
  await page.evaluate(v => [...document.querySelectorAll('#skippedList li')].find(li => li.firstChild.textContent === v).querySelector('button').click(), victim);
  await settle(page, 200);
  eq((await ls('np_skipped')).names, [second], 'Put back takes the name out of np_skipped');
  eq(await page.evaluate(() => [...document.querySelectorAll('#skippedList li span')].map(s => s.textContent)), [second], 'and out of the Skipped today list');
  const back = new Set();
  for (let i = 0; i < 30 && !back.has(victim); i++) { back.add(await pick()); await done(); }
  ok(back.has(victim), 'a put-back student can be picked again');
  ok(!back.has(second), 'the one still skipped is not');

  /* a list dated yesterday is dropped */
  await page.evaluate(() => localStorage.setItem('np_skipped', JSON.stringify({ date: '2000-01-01', names: ['Ada', 'Bo'] })));
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 400);
  eq(await page.evaluate(() => document.querySelectorAll('#board .name-card.skipped-card').length), 0, 'a skip list from an earlier day is not applied');
  eq(await ls('np_skipped'), { date: '', names: [] }, 'and it is cleared, not offered back');
  eq(await page.evaluate(() => document.getElementById('skippedToday').hidden), true, 'the Skipped today list is hidden when empty');

  /* Escape still means Done, and leaves nothing skipped */
  await page.evaluate(() => { const s = document.getElementById('speed'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await pick();
  await page.keyboard.press('Escape');
  await gone();
  eq((await ls('np_skipped')).names, [], 'Escape closes the dialog without skipping');
  void first;
} finally {
  await browser.close();
  server.close();
}

console.log(`\nname-picker skip: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
