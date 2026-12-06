// smoke-week-pull.mjs — 107 Daily Agenda's "Pull from the week plan" (G30 session 2, AI-193).
//
//   node Tools/daily-agenda-slide/test/smoke-week-pull.mjs   (npm run test:agenda-week-pull; port 8995)
//
// What this pins: no week plan, or none on the day shown, hides the button; a plan for the day shows it;
// a press fills the Do Now, objective, standard, materials and homework and turns the activities into
// agenda items (bullets and numbers dropped, "(10 min)" or "- 15 minutes" as the minutes); the class is the
// one named like the Class box when several have something that day, else the one chosen in the list;
// a day with something on it asks before it is replaced, and Cancel changes nothing; 119's key is exactly as
// it was after every press (107 only reads); the pulled day is saved; axe is clean with the button showing.
// The clock is pinned to Friday 2026-12-04, 10:00 local.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8995;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/107-daily-agenda.html';
const KEY = 'daily-agenda', WEEK = 'lesson-week-grid';
const FRI = 5;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const CIV = { topic: 'Checks', objective: 'I can name two checks on the president.', doNow: 'Who can veto a law?', standard: 'SS.7.C.3.3',
  activities: 'Notes (10 min)\n- Card sort in pairs - 15 minutes\n\n2. Exit ticket', homework: 'Read pages 112 to 115.', materials: 'Branch cards' };
const SCI = { topic: 'Cells', objective: 'I can name three organelles.', activities: 'Lab', homework: 'Finish the lab sheet.' };
const weekDoc = cells => ({ v: 1, data: { rows: [{ id: 'r1', name: 'Period 1 Civics', course: '' }, { id: 'r2', name: 'Period 3 Science', course: '' }], weeks: { '2026-11-30': { cells } } } });

async function open(browser, { seed = null, week = null, dialog = 'accept' } = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 11, 4, 10, 0, 0));
  await page.addInitScript(([seed, week, k, wk]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (seed) localStorage.setItem(k, JSON.stringify(seed));
    if (week) localStorage.setItem(wk, JSON.stringify(week));
  }, [seed, week, KEY, WEEK]);
  page.on('dialog', d => (dialog === 'accept' ? d.accept() : d.dismiss()));
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const itemsOf = page => page.$$eval('#items .item-row', rs => rs.map(r => [r.querySelector('[data-f="t"]').value, r.querySelector('[data-f="min"]').value]));

const server = await serve(PORT);
const browser = await launch();
try {
  {
    const page = await open(browser);
    eq(await page.$eval('#weekRow', e => e.hidden), true, 'no week plan: the button is hidden');
    await page.close();
  }
  {
    const page = await open(browser, { week: weekDoc({ r1: { 4: CIV } }) });   // Thursday, not Friday
    eq(await page.$eval('#weekRow', e => e.hidden), true, 'a plan for another day only: still hidden');
    await page.close();
  }
  {
    const week = weekDoc({ r1: { [FRI]: CIV } });
    const page = await open(browser, { week });
    eq(await page.$eval('#weekRow', e => e.hidden), false, 'a plan for the day shown: the button shows');
    eq(await page.textContent('#weekPullBtn'), 'Pull from the week plan', 'the button says what it does');
    eq(await page.$eval('#weekPick', e => e.hidden), true, 'one class: no list');
    await page.click('#weekPullBtn');
    await settle(page, 150);
    eq([await page.inputValue('#doNow'), await page.inputValue('#objective'), await page.inputValue('#standard'), await page.inputValue('#materials'), await page.inputValue('#homework')],
      ['Who can veto a law?', 'I can name two checks on the president.', 'SS.7.C.3.3', 'Branch cards', 'Read pages 112 to 115.'], 'the five fields come across');
    eq(await itemsOf(page), [['Notes', '10'], ['Card sort in pairs', '15'], ['Exit ticket', '']], 'the activities are the agenda items, minutes taken out of the lines');
    ok(/Pulled 6 parts of the Period 1 Civics lesson from the week plan/.test(await page.textContent('#msg')), 'it says what came across (' + await page.textContent('#msg') + ')');
    const day = (await stored(page)).data.days['2026-12-04'];
    eq([day.doNow, day.agenda.map(a => a.t)], ['Who can veto a law?', ['Notes', 'Card sort in pairs', 'Exit ticket']], 'the pulled day is saved');
    eq(await page.evaluate(k => localStorage.getItem(k), WEEK), JSON.stringify(week), "119's key is exactly as it was");
    ok(await page.$eval('#slide', e => /Who can veto a law\?/.test(e.textContent)), 'the slide shows it');

    // a day with something on it asks first; Cancel leaves it alone
    await page.fill('#doNow', 'My own do now');
    let asked = '';
    page.removeAllListeners('dialog');
    page.on('dialog', d => { asked = d.message(); d.dismiss(); });
    await page.click('#weekPullBtn');
    await settle(page, 150);
    ok(/Replace the agenda for .*, with the Period 1 Civics lesson from the week plan\?/.test(asked), 'a different Do Now is asked about (' + asked + ')');
    eq(await page.inputValue('#doNow'), 'My own do now', 'Cancel keeps what was typed');
    page.removeAllListeners('dialog');
    page.on('dialog', d => d.accept());
    await page.click('#weekPullBtn');
    await settle(page, 150);
    eq(await page.inputValue('#doNow'), 'Who can veto a law?', 'OK replaces it');
    // the same lesson pulled again asks nothing and changes nothing
    asked = '';
    page.removeAllListeners('dialog');
    page.on('dialog', d => { asked = d.message(); d.accept(); });
    await page.click('#weekPullBtn');
    eq(asked, '', 'pulling the same lesson twice asks nothing');
    eq(await itemsOf(page), [['Notes', '10'], ['Card sort in pairs', '15'], ['Exit ticket', '']], 'and the items are the same');
    const bad = await a11yScan(page);
    ok(!bad || bad.length === 0, 'axe finds nothing serious ' + JSON.stringify(bad));
    await page.close();
  }
  {
    // two classes that day: the Class box picks the one it names; the list can change it
    const week = weekDoc({ r1: { [FRI]: CIV }, r2: { [FRI]: SCI } });
    const seed = { v: 1, data: { current: '2026-12-04', defaults: { className: 'Period 3 Science · Room 12' }, days: {} } };
    const page = await open(browser, { week, seed });
    eq(await page.$eval('#weekPick', e => e.hidden), false, 'two classes: a list shows');
    eq(await page.$$eval('#weekPick option', os => os.map(o => o.textContent)), ['Period 1 Civics', 'Period 3 Science'], "it names the grid's classes");
    eq(await page.inputValue('#weekPick'), 'r2', 'it starts on the class the Class box names');
    await page.click('#weekPullBtn');
    await settle(page, 150);
    eq([await page.inputValue('#objective'), await page.inputValue('#homework'), await page.inputValue('#doNow')], ['I can name three organelles.', 'Finish the lab sheet.', ''], 'that class\'s lesson came across, and what it lacks stays empty');
    eq(await itemsOf(page), [['Lab', '']], 'its one activity is the one item');
    await page.selectOption('#weekPick', 'r1');
    await page.click('#weekPullBtn');
    await settle(page, 150);
    eq(await page.inputValue('#doNow'), 'Who can veto a law?', 'choosing the other class pulls its lesson (after OK)');
    eq(await page.evaluate(k => localStorage.getItem(k), WEEK), JSON.stringify(week), "119's key is still as it was");
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
