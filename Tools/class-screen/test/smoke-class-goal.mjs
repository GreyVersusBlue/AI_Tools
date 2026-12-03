// smoke-class-goal.mjs — 087 Class Screen, the class goal (marble jar) widget (G08).
//
//   node Tools/class-screen/test/smoke-class-goal.mjs
//
// One shared count toward a goal the class earns together, with up to five
// named milestones. Added from the dock; +1 / +5 / −1 (never below 0) / Reset;
// a press that crosses a milestone announces it once; the edit panel sets the
// name, the goal and the milestones and is gone in present mode; the spotlight
// and the keyboard shortcuts (nothing fires while someone types in its box);
// a reload keeps it; a board saved before it existed still opens. Nothing here
// names a student: a goal is the class's.
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8795;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/087-class-screen.html';
const KEY = 'cls-screen:state';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 900 });

console.log('Class Screen — class goal');

await page.goto(URL_PAGE);
await page.evaluate(() => localStorage.clear());
await page.reload();
await settle(page);

const st = () => page.evaluate(() => __classScreen.state());
const cur = async () => { const s = await st(); return s.screens.find((x) => x.id === s.current); };
const widget = (type) => page.locator(`#board .w[data-type="${type}"]`);
const dataOf = async (type) => (await cur()).widgets.find((w) => w.type === type).data;
const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const rectOf = (loc) => loc.evaluate((n) => { const r = n.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });

// ── a board saved before the jar existed opens, unchanged ───────────
await settle(page, 600);
await page.evaluate(([k]) => {
  const s = { v: 1, data: {} };
  s.data.screens = [
    { id: 'sa', name: 'Older', bg: 'dots', bgImage: '', period: '', widgets: [{ id: 'ws1', type: 'score', x: 0.55, y: 0.05, w: 0.4, h: 0.4, z: 1, data: { teams: [{ name: 'Team 1', score: 3 }] } }] },
    { id: 'sb', name: 'Second', bg: 'dots', bgImage: '', period: '', widgets: [] }
  ];
  s.data.current = 'sa';
  localStorage.setItem(k, JSON.stringify(s));
}, [KEY]);
await page.reload();
await settle(page, 400);
eq(await widget('score').count(), 1, 'an older board (a scoreboard, no jar) opens');
eq((await dataOf('score')).teams, [{ name: 'Team 1', score: 3 }], 'and its scoreboard is as it was saved');

// ── the dock adds one ───────────────────────────────────────────────
const dockBtn = page.locator('#dock button[data-add="jar"]');
eq(await dockBtn.count(), 1, 'the dock offers the class goal');
await dockBtn.click();
await settle(page, 300);
const jar = widget('jar');
eq(await jar.count(), 1, 'a class goal is added');
eq(await dataOf('jar'), { label: 'Class goal', goal: 50, count: 0, marks: [] }, 'a new jar is 0 of 50 with no milestones, saved');
eq(await jar.locator('.jar-num').textContent(), '0 / 50', 'it shows 0 / 50');
ok(await jar.locator('.jar-svg').isVisible(), 'the jar is drawn');
const fillH = () => jar.locator('.jar-fill').evaluate((n) => Number(n.getAttribute('height')));
const status = jar.locator('[aria-live="polite"]');
eq(await status.count(), 1, 'it has one polite live region');
eq(await status.textContent(), '', 'which says nothing when the board opens');

// ── milestones through the edit panel ───────────────────────────────
await jar.locator('summary', { hasText: 'Edit the goal' }).click();
const nameIn = jar.getByLabel('Name');
const goalIn = jar.getByLabel('Goal', { exact: true });
const marksIn = jar.getByLabel('Milestones, one per line, like 10 Extra recess');
const setBtn = jar.getByRole('button', { name: 'Set', exact: true });
await marksIn.fill('Extra recess 10');
await setBtn.click();
ok(await jar.locator('.err-note').isVisible(), 'a milestone with no number first is refused out loud');
ok((await jar.locator('.err-note').textContent()).includes('Line 1'), 'naming the line');
eq((await dataOf('jar')).marks, [], 'and nothing is saved');
await goalIn.fill('0');
await marksIn.fill('');
await setBtn.click();
ok((await jar.locator('.err-note').textContent()).includes('whole number'), 'a goal of 0 is refused');
await nameIn.fill('Kindness jar');
await goalIn.fill('50');
await marksIn.fill('25 Pick a game\n10 Extra recess\n50 Pizza party');
await setBtn.click();
ok(await jar.locator('.err-note').isHidden(), 'good milestones clear the error');
eq(await dataOf('jar'), { label: 'Kindness jar', goal: 50, count: 0, marks: [{ at: 10, t: 'Extra recess' }, { at: 25, t: 'Pick a game' }, { at: 50, t: 'Pizza party' }] }, 'name, goal and sorted milestones are saved');
eq(await marksIn.inputValue(), '10 Extra recess\n25 Pick a game\n50 Pizza party', 'the box shows them back in order');
eq(await jar.locator('.jar-marks li').count(), 3, 'three milestones are listed beside the jar');
eq(await jar.locator('.jar-tick').count(), 3, 'and drawn as three ticks on it');
eq(await jar.locator('.jar-marks li.reached').count(), 0, 'none is reached at 0');

// ── +1, +5, −1, the floor, crossing ─────────────────────────────────
const plus1 = jar.getByRole('button', { name: '+1 marble' });
const plus5 = jar.getByRole('button', { name: '+5 marbles' });
const minus = jar.getByRole('button', { name: '−1 marble' });
const reset = jar.getByRole('button', { name: 'Reset to zero' });
ok(await minus.isDisabled(), '−1 is off at zero');
await plus1.click();
eq((await dataOf('jar')).count, 1, '+1 adds one, saved');
eq(await status.textContent(), 'Kindness jar 1 of 50', 'the live region says the count');
const h1 = await fillH();
await minus.click();
await minus.click({ force: true }).catch(() => {});
eq((await dataOf('jar')).count, 0, '−1 never goes below zero');
await plus5.click();
await plus1.click(); await plus1.click(); await plus1.click(); await plus1.click();
eq((await dataOf('jar')).count, 9, '+5 then +1 four times is 9');
ok(await fillH() > h1, 'the jar fills as the count grows');
await plus1.click();
eq(await status.textContent(), 'Kindness jar 10 of 50. Milestone reached: Extra recess', 'reaching 10 announces Extra recess');
ok(await jar.locator('.jar-news').isVisible() && (await jar.locator('.jar-news').textContent()).includes('Extra recess'), 'and says so on the board');
const reachedLi = jar.locator('.jar-marks li.reached');
eq(await reachedLi.count(), 1, 'one milestone is marked reached');
ok((await reachedLi.textContent()).includes('Reached') && (await reachedLi.textContent()).includes('✓'), 'with the word Reached and a check, not colour alone');
eq(await jar.locator('.jar-tick.reached').count(), 1, 'its tick is drawn solid');
await plus1.click();
eq(await status.textContent(), 'Kindness jar 11 of 50', 'the next press does not announce it again');
await plus5.click(); await plus5.click(); await plus5.click();
eq(await status.textContent(), 'Kindness jar 26 of 50. Milestone reached: Pick a game', 'a +5 that crosses 25 announces Pick a game once');
await plus1.click();
ok(!(await status.textContent()).includes('Milestone'), 'and the press after does not');
await minus.click(); await minus.click(); await minus.click();
eq(await jar.locator('.jar-marks li.reached').count(), 1, 'dropping under 25 un-reaches it');
await plus5.click(); await plus5.click(); await plus5.click();      // 24 -> 39
eq(await jar.locator('.jar-marks li.reached').count(), 2, 'two milestones reached at 39');
eq((await jar.locator('.jar-marks li.reached .jar-t').allTextContents()).sort(), ['Extra recess', 'Pick a game'], 'Extra recess and Pick a game');
for (let i = 0; i < 3; i++) await plus5.click();                    // 54
ok((await status.textContent()).includes('Milestone reached: Pizza party'), 'the goal itself, as a milestone, is announced');
eq(await jar.locator('.jar-num').textContent(), '54 / 50', 'the count may pass the goal');
eq(Object.keys(await page.evaluate(() => __classScreen.remote.snapshot())).includes('jar'), false, 'the phone remote is not told about the jar (no remote command, G08)');
await reset.click();
eq((await dataOf('jar')).count, 0, 'Reset goes to zero with no confirm');
ok(await jar.locator('.jar-news').isHidden(), 'and clears the milestone line');
eq((await dataOf('jar')).marks.length, 3, 'Reset keeps the milestones');

// set the screenshot state: 23 of 50, two reached
await plus5.click(); await plus5.click(); await plus5.click(); await plus5.click(); await plus1.click(); await plus1.click(); await plus1.click();
await page.keyboard.press('Escape');
await page.evaluate(() => document.activeElement && document.activeElement.blur());
eq((await dataOf('jar')).count, 23, 'back to 23');
eq(await jar.locator('.jar-marks li.reached').count(), 1, 'one milestone reached at 23');

// ── a reload keeps it ───────────────────────────────────────────────
await settle(page, 500);
const before = (await saved()).data;
await page.reload();
await settle(page, 400);
eq(await widget('jar').count(), 1, 'a reload keeps the jar');
eq(await dataOf('jar'), before.screens.find((s) => s.id === before.current).widgets.find((w) => w.type === 'jar').data, 'with its count, goal, name and milestones');
eq(await widget('jar').locator('[aria-live="polite"]').textContent(), '', 'and announces nothing on load');

// ── shortcuts stay quiet while typing in its box ────────────────────
await page.click('#dock button[data-add="timer"]');
await settle(page, 250);
await page.evaluate(() => document.activeElement && document.activeElement.blur());
const j2 = widget('jar');
await j2.locator('summary', { hasText: 'Edit the goal' }).click();
const box = j2.getByLabel('Milestones, one per line, like 10 Extra recess');
const screenBefore = (await st()).current;
const boxBefore = await box.inputValue();
await box.focus();
await page.keyboard.press('End');
await page.keyboard.type(' n?');
await page.keyboard.press('ArrowRight');
await page.keyboard.press('PageDown');
eq((await st()).current, screenBefore, 'typing in the milestones box does not move the screen');
eq((await dataOf('timer')).endsAt, 0, 'Space typed there does not start the timer');
ok(await page.locator('#keysDialog[open]').count() === 0, '? typed there does not open the shortcut list');
ok((await box.inputValue()).endsWith(' n?'), 'the keys reached the box');
await box.fill(boxBefore);
await page.evaluate(() => document.activeElement && document.activeElement.blur());
await page.keyboard.press(' ');
ok((await dataOf('timer')).endsAt > 0, 'while Space with nothing focused does start the timer (so the check above means something)');
await page.keyboard.press(' ');
await widget('timer').getByRole('button', { name: 'Remove Timer' }).click().catch(() => {});
await settle(page, 200);

// ── spotlight ───────────────────────────────────────────────────────
await j2.locator('.w-fill').click();
ok(await j2.evaluate((n) => n.classList.contains('spot')), 'Fill spotlights the jar');
const board = await rectOf(page.locator('#board')), r = await rectOf(j2);
ok(r.w >= board.w * 0.9 && r.h >= board.h * 0.9, `spotlit it fills the board (${r.w}x${r.h} of ${board.w}x${board.h})`);
ok(await j2.locator('.jar-svg').isVisible(), 'its jar shows in the spotlight');
await page.keyboard.press('Escape');
ok(!(await j2.evaluate((n) => n.classList.contains('spot'))), 'Esc steps back from the spotlight');

// ── present mode ────────────────────────────────────────────────────
await page.click('#presentBtn');
ok(!(await j2.locator('.w-bar').isVisible()), 'present hides its title bar');
ok(await j2.locator('.jar-edit').isHidden(), 'present hides the edit panel');
ok(await j2.locator('.jar-svg').isVisible() && await j2.locator('.jar-num').isVisible(), 'the jar and the count show in present mode');
ok(await j2.getByRole('button', { name: '+1 marble' }).isVisible(), 'the +1 button stays, so the teacher can add marbles while presenting');
await j2.getByRole('button', { name: '+1 marble' }).click();
eq((await dataOf('jar')).count, 24, 'and it works there');
await j2.getByRole('button', { name: '−1 marble' }).click();
const pos = await rectOf(j2);
await page.mouse.move(pos.x + 20, pos.y + 20); await page.mouse.down(); await page.mouse.move(pos.x + 120, pos.y + 90); await page.mouse.up();
eq(await rectOf(j2), pos, 'it cannot be dragged in present mode');
const vp = await a11yScan(page);
eq(vp.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in present mode');
await page.click('#presentExit');
ok(await j2.locator('.w-bar').isVisible(), 'leaving present mode brings the bar back');
ok(await j2.locator('.jar-edit').isVisible(), 'and the edit panel');

// ── axe on the open edit panel, light and dark ──────────────────────
await j2.locator('summary', { hasText: 'Edit the goal' }).click().catch(() => {});
const v = await a11yScan(page);
eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation with the edit panel open');
await page.evaluate(() => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); });
await page.reload();
await settle(page, 400);
const vd = await a11yScan(page);
eq(vd.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in dark');
await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

eq(page.__errs, [], 'no page or console errors');

await browser.close();
server.close && server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
