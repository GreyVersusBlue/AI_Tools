// smoke-today-lab.mjs — 022's Today's lab screen, role presets and multi-day
// rotation (S27), in the browser.
//
//   node Tools/lab-group-role-randomizer/test/smoke-today-lab.mjs   (or: npm run test:lab-today)
//
// What this holds:
//   1. A saved roster re-saves byte-identical on a reload; a role preset is
//      what changes it, after a confirm (Cancel keeps the list).
//   2. On stage, "Cleared for lab: 2 of 3" with one unsigned student seeded in
//      013's lsct_sections_v1; a student ticked absent leaves the count; no chip
//      with the gate off; the chip is a count, with no name in it.
//   3. "Keep these groups, rotate roles (next day)": the same members in each
//      group, every student a new role, "Day 2" on stage, one Undo back to day 1.
//   4. A single group's "Keep members, new roles" changes only that group.
//   5. The schedule preview lists every day, and its day 2 is what the button
//      then gives; Back returns to the groups.
//   6. Ten groups on a 1280x720 stage are paged: every card on exactly one page,
//      Right and Left turn; "Names only" hides the roles.
//   7. None of the new controls are on the printed sheet; axe finds nothing
//      serious; no page errors.
// Every name is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { once } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 8952;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/022-lab-group-role-randomizer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(width = 1400, height = 1000) {
  const page = await prepPage(browser, BASE, { width, height });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  return page;
}
const shown = page => page.evaluate(() =>
  Array.from(document.querySelectorAll('#resultsArea .group-card')).map(g =>
    Array.from(g.querySelectorAll('ul > li')).map(li => [li.querySelector('.name').textContent.trim(), li.querySelector('.role').textContent.trim()])));
const stored = page => page.evaluate(() => localStorage.getItem('lgrr_rosters'));
const enterStage = async page => { await page.click('#fullscreenBtn'); await settle(page, 400); };
const exitStage = async page => { await page.click('#fullscreenBtn'); await settle(page, 300); };

console.log('Lab Group & Role Randomizer — Today\'s lab, presets, rotation');

/* ── 1: byte-identical until a preset ─────────────────────────────────────── */
{
  const page = await open();
  await page.fill('#namesInput', ['Ari Bell', 'Bex Cho', 'Cal Dey', 'Dru Eck', 'Ena Fox', 'Fil Gao'].join('\n'));
  await page.dispatchEvent('#namesInput', 'input');
  await page.fill('#splitValue', '2'); await page.dispatchEvent('#splitValue', 'input');
  await page.click('#shuffleBtn'); await settle(page, 250);
  const before = await stored(page);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
  ok((await stored(page)) === before, '1: a reload re-saves the roster byte-identical');
  ok(!/"day"/.test(before), '1: a roster that never rotated has no day field');
  const opts = await page.$$eval('#rolePresetSelect option', os => os.map(o => o.value));
  eq(opts, ['', 'chemistry', 'biology', 'physics', 'earth', 'engineering'], '1: the preset menu lists the five labs');
  await once(page, { yes: false });
  await page.selectOption('#rolePresetSelect', 'physics'); await settle(page, 200);
  ok((await stored(page)) === before, '1: Cancel on the preset keeps the role list and the record');
  eq(await page.$eval('#rolePresetSelect', s => s.value), '', '1: the menu goes back to its prompt');
  await once(page);
  await page.selectOption('#rolePresetSelect', 'chemistry'); await settle(page, 200);
  const roles = await page.$$eval('#roleList input[data-role-field="name"]', is => is.map(i => i.value));
  eq(roles, ['Safety Officer', 'Materials Manager', 'Measurer', 'Recorder and Reporter'], '1: the chemistry preset replaces the roles');
  ok((await stored(page)) !== before, '1: and the record changes');
  await page.close();
}

/* ── 2: Cleared for lab ───────────────────────────────────────────────────── */
{
  const page = await open();
  const names = ['Gia Hart', 'Hux Ide', 'Ivo Jain'];
  await page.evaluate(names => {
    localStorage.clear();
    localStorage.setItem('lsct_sections_v1', JSON.stringify({
      'Period 2': { roster: names, dueDate: '', documents: [{ id: 'd1', label: 'Lab Safety Contract', fee: '', body: '' }],
        contracts: { 'Gia Hart': { docs: { d1: { signed: true, date: '2026-09-01' } }, note: '' },
                     'Hux Ide': { docs: { d1: { signed: true, date: '2026-09-02' } }, note: '' } } }
    }));
    localStorage.setItem('lgrr_rosters', JSON.stringify({ 'Period 2 Sci': {
      name: 'Period 2 Sci', students: names.join('\n'), roles: [{ name: 'Recorder', description: '' }, { name: 'Measurer', description: '' }],
      stations: [], mode: 'count', splitValue: 1, history: {}, lastGroups: null, checkoutLog: [], keepApart: [], absent: [],
      safetyGate: { enabled: true, section: 'Period 2', mode: 'flag' } } }));
    localStorage.setItem('lgrr_current', 'Period 2 Sci');
  }, names);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
  await page.click('#shuffleBtn'); await settle(page, 250);
  await enterStage(page);
  const chip = () => page.$eval('#clearedChip', c => ({ text: c.textContent, visible: c.getClientRects().length > 0 }));
  eq(await chip(), { text: 'Cleared for lab: 2 of 3', visible: true }, '2: two of three cleared, on stage');
  const c = await chip();
  ok(!names.some(n => c.text.includes(n)), '2: the chip names nobody');
  eq(await page.$eval('#todayTitle', h => h.textContent), 'Today’s lab', '2: the bar says Today’s lab');
  await exitStage(page);
  ok(!(await page.$eval('#todayHead', h => h.getClientRects().length > 0)), '2: the bar is off the page when not on stage');
  await page.click('[data-absent-name="Ivo Jain"]'); await settle(page, 200);
  await enterStage(page);
  eq((await chip()).text, 'Cleared for lab: 2 of 2', '2: a student ticked absent is not counted');
  await exitStage(page);
  await page.uncheck('#safetyGateEnabled'); await settle(page, 200);
  await enterStage(page);
  eq((await chip()).visible, false, '2: no chip with the gate off');
  await exitStage(page);
  await page.close();
}

/* ── 3, 4, 5: rotation, one group, the schedule ───────────────────────────── */
{
  const page = await open();
  const names = ['Jo Kerr', 'Kai Lam', 'Lu Mena', 'Mo Ness', 'Nia Odom', 'Oz Park', 'Pia Quon', 'Ren Roy'];
  await page.fill('#namesInput', names.join('\n'));
  await page.dispatchEvent('#namesInput', 'input');
  await page.fill('#splitValue', '2'); await page.dispatchEvent('#splitValue', 'input');
  for (let i = 0; i < 2; i++) await page.click('#addStationBtn');
  await once(page);
  await page.selectOption('#rolePresetSelect', 'biology'); await settle(page, 150);
  await page.click('#shuffleBtn'); await settle(page, 250);
  const day1 = await shown(page);
  const stations1 = await page.$$eval('#resultsArea .group-station strong', s => s.map(x => x.textContent));

  // 5 first: the schedule, from day 1.
  await page.fill('#schedDays', '4');
  await page.click('#scheduleBtn'); await settle(page, 250);
  const sched = await page.evaluate(() => Array.from(document.querySelectorAll('#resultsArea .sched-group')).map(g => ({
    head: Array.from(g.querySelectorAll('th')).map(t => t.textContent),
    rows: Array.from(g.querySelectorAll('tbody tr')).map(tr => Array.from(tr.children).map(td => td.textContent)),
  })));
  eq(sched.length, 2, '5: one table per group');
  ok(sched.every(t => JSON.stringify(t.head) === JSON.stringify(['Student', 'Day 1', 'Day 2', 'Day 3', 'Day 4'])), '5: the preview lists days 1 to 4');
  ok(sched.every((t, gi) => t.rows.every((r, mi) => r[0] === day1[gi][mi][0] && r[1] === day1[gi][mi][1])), '5: day 1 is the groups on screen');
  ok(sched.every(t => t.rows.every(r => new Set(r.slice(1)).size === 4)), '5: nobody repeats a role over the four days');
  ok(/days 1 to 4/.test(await page.$eval('.sched-head h2', h => h.textContent)), '5: the heading says days 1 to 4');
  await page.click('#schedCloseBtn'); await settle(page, 200);
  eq(await shown(page), day1, '5: Back to the groups shows them as they were');

  // 3: rotate.
  await page.click('#rotateDayBtn'); await settle(page, 250);
  const day2 = await shown(page);
  eq(day2.map(g => g.map(m => m[0])), day1.map(g => g.map(m => m[0])), '3: the same members in each group, in order');
  eq(await page.$$eval('#resultsArea .group-station strong', s => s.map(x => x.textContent)), stations1, '3: the same stations');
  ok(day2.every((g, gi) => g.every((m, mi) => m[1] !== day1[gi][mi][1])), '3: every student has a new role');
  ok(day2.every(g => new Set(g.map(m => m[1])).size === g.length), '3: roles stay distinct in a group');
  ok(sched.every((t, gi) => t.rows.every((r, mi) => r[2] === day2[gi][mi][1])), '5: the schedule\'s day 2 is what the button gave');
  const rec = JSON.parse(await stored(page));
  eq(Object.values(rec)[0].day, 2, '3: the record says day 2');
  await enterStage(page);
  eq(await page.$eval('#todayTitle', h => h.textContent), 'Today’s lab · Day 2', '3: on stage, Day 2');
  await exitStage(page);
  await page.click('#undoBtn'); await settle(page, 250);
  eq(await shown(page), day1, '3: one Undo puts day 1 back');
  ok(!('day' in Object.values(JSON.parse(await stored(page)))[0]), '3: and the day with it');
  await page.click('#rotateDayBtn'); await settle(page, 250);
  eq(await shown(page), day2, '3: rotating again after the Undo gives the same day 2');

  // 4: one group.
  const beforeOne = await shown(page);
  await page.click('[data-rotate-group="1"]'); await settle(page, 250);
  const afterOne = await shown(page);
  eq(afterOne[0], beforeOne[0], '4: the other group is untouched');
  eq(afterOne[1].map(m => m[0]), beforeOne[1].map(m => m[0]), '4: the rotated group keeps its members');
  ok(afterOne[1].every((m, i) => m[1] !== beforeOne[1][i][1]), '4: and each of them has a new role');
  eq(Object.values(JSON.parse(await stored(page)))[0].day, 2, '4: one group\'s new roles do not change the day');
  await page.click('#shuffleBtn'); await settle(page, 250);
  ok(!('day' in Object.values(JSON.parse(await stored(page)))[0]), '3: a shuffle (new groups) drops the day');

  // 7: paper.
  await page.click('#scheduleBtn'); await settle(page, 200);
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => Array.from(document.querySelectorAll('.rotate-ctl, .sched-head button, #todayHead, .editor'))
    .filter(e => getComputedStyle(e).display !== 'none').length);
  eq(onPaper, 0, '7: no button, bar or editor on the printed schedule');
  ok(await page.$eval('.sched-group', g => getComputedStyle(g).display !== 'none'), '7: the schedule itself prints');
  await page.emulateMedia({ media: 'screen' });
  await page.click('#schedCloseBtn'); await settle(page, 200);
  const violations = await a11yScan(page, { impact: 'serious' });
  eq(violations.map(v => v.id + ' ' + v.nodes.join(';')), [], '7: axe finds nothing serious');
  await page.close();
}

/* ── 6: paging and names only ─────────────────────────────────────────────── */
{
  const page = await open(1280, 720);
  const names = Array.from({ length: 40 }, (_, i) => `Pupil ${String(i + 1).padStart(2, '0')}`);
  await page.fill('#namesInput', names.join('\n'));
  await page.dispatchEvent('#namesInput', 'input');
  await page.fill('#splitValue', '10'); await page.dispatchEvent('#splitValue', 'input');
  await page.click('#shuffleBtn'); await settle(page, 250);
  await enterStage(page);
  const visible = () => page.$$eval('#resultsArea .group-card', cs => cs.map((c, i) => c.hidden ? -1 : i).filter(i => i >= 0));
  const fits = () => page.evaluate(() => {
    const w = document.getElementById('resultsWrap');
    const bottom = w.getBoundingClientRect().top + w.clientHeight;
    return Array.from(w.querySelectorAll('.group-card')).filter(c => !c.hidden).every(c => c.getBoundingClientRect().bottom <= bottom + 1);
  });
  const seen = [];
  let pages = 0, info = '';
  for (let p = 0; p < 12; p++) {
    const v = await visible();
    ok(v.length > 0, '6: a page shows at least one group');
    ok(await fits(), `6: page ${p + 1}'s groups fit on the screen`);
    seen.push(...v); pages++;
    info = await page.$eval('#pageInfo', e => e.textContent);
    if (await page.$eval('#pageNextBtn', b => b.disabled)) break;
    await page.keyboard.press('ArrowRight'); await settle(page, 150);
  }
  ok(pages > 1, `6: ten groups at 1280x720 take more than one page (${pages})`);
  eq(seen, Array.from({ length: 10 }, (_, i) => i), '6: every group is on exactly one page, in order');
  ok(/of 10$/.test(info), '6: the bar says which groups are showing');
  await page.keyboard.press('ArrowLeft'); await settle(page, 150);
  ok((await visible())[0] < seen[seen.length - 1], '6: Left goes back a page');
  await page.click('#namesOnlyBtn'); await settle(page, 200);
  ok(await page.$eval('#resultsArea .group-card:not([hidden]) li .role', r => getComputedStyle(r).display === 'none'), '6: Names only hides the roles');
  eq(await page.$eval('#namesOnlyBtn', b => b.getAttribute('aria-pressed')), 'true', '6: the button says it is pressed');
  await exitStage(page);
  eq((await visible()).length, 10, '6: off stage every group shows again');
  await page.close();
}

ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
await browser.close();
server.close && server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
