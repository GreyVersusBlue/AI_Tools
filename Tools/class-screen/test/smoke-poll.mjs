// smoke-poll.mjs — 087 Class Screen, the teacher-entered poll / four corners widget (G09).
//
//   node Tools/class-screen/test/smoke-poll.mjs
//
// The teacher's own tally of a show of hands or a four-corners move: a
// question, 2 to 6 options, + and − per option, a bar for each option's share
// of the total with the count and percent written beside it. No student votes
// (Devon, 2026-09-25): nothing here comes from a device or a link. Added from
// the dock; the "Four corners" preset replaces the options only on Use; the
// bars are 75%, 25%, 0, 0 for 3, 1, 0, 0; never a negative count; a total of 0
// draws no bar; percents add to 100; a reload keeps it; present mode hides the
// editor and keeps + and −; the spotlight; axe in light, dark and present.
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8800;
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

console.log('Class Screen — poll / four corners');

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
/* Each bar's width as a whole percent of its track, read from the page once
   its 0.3 s width transition has run out. */
const barPcts = async (w) => { await page.waitForTimeout(450); return w.locator('.poll-row').evaluateAll((rows) => rows.map((r) => {
  const track = r.querySelector('.poll-track'), bar = r.querySelector('.poll-bar');
  return Math.round(bar.getBoundingClientRect().width / track.clientWidth * 100);
})); };
const counts = (w) => w.locator('.poll-n').allTextContents();

// ── a board saved before the poll existed opens, unchanged ──────────
await settle(page, 600);
await page.evaluate(([k]) => {
  const s = { v: 1, data: {} };
  s.data.screens = [
    { id: 'sa', name: 'Older', bg: 'dots', bgImage: '', period: '', widgets: [{ id: 'wj1', type: 'jar', x: 0.6, y: 0.05, w: 0.28, h: 0.46, z: 1, data: { label: 'Class goal', goal: 50, count: 7, marks: [] } }] }
  ];
  s.data.current = 'sa';
  localStorage.setItem(k, JSON.stringify(s));
}, [KEY]);
await page.reload();
await settle(page, 400);
eq(await widget('jar').count(), 1, 'an older board (a jar, no poll) opens');
eq((await dataOf('jar')).count, 7, 'and its jar is as it was saved');

// ── the dock adds one ───────────────────────────────────────────────
const dockBtn = page.locator('#dock button[data-add="poll"]');
eq(await dockBtn.count(), 1, 'the dock offers the poll');
eq(await dockBtn.getAttribute('aria-label'), 'Add poll', 'named "Add poll"');
await dockBtn.click();
await settle(page, 300);
const poll = widget('poll');
eq(await poll.count(), 1, 'a poll is added');
eq(await dataOf('poll'), { q: '', opts: [{ t: 'Agree', n: 0 }, { t: 'Disagree', n: 0 }] }, 'a new poll is Agree and Disagree at 0, saved');
eq(await poll.locator('.poll-row').count(), 2, 'two rows are drawn');
eq(await barPcts(poll), [0, 0], 'a total of 0 draws no bar');
eq(await counts(poll), ['0 · 0%', '0 · 0%'], 'and says 0 · 0% for each, never NaN');
eq(await poll.locator('.poll-total').textContent(), 'Total: 0', 'the total is 0');
const status = poll.locator('[aria-live="polite"]');
eq(await status.textContent(), '', 'its live region says nothing when the board opens');

// ── the Four corners preset, applied only on Use ─────────────────────
await poll.locator('summary', { hasText: 'Edit the poll' }).click();
const presetSel = poll.getByLabel('Start from');
eq(await presetSel.locator('option').allTextContents(), ['Choose…', 'Four corners', 'Yes / No', 'A B C D'], 'three presets offered');
await poll.getByRole('button', { name: 'Add one to Agree' }).click();
await presetSel.selectOption('corners');
await settle(page, 100);
eq((await dataOf('poll')).opts, [{ t: 'Agree', n: 1 }, { t: 'Disagree', n: 0 }], 'choosing a preset changes nothing yet');
await poll.getByRole('button', { name: 'Use preset', exact: true }).click();
eq((await dataOf('poll')).opts, ['Strongly agree', 'Agree', 'Disagree', 'Strongly disagree'].map((t) => ({ t, n: 0 })), 'Use gives four corners, every count at 0');
eq(await poll.locator('.poll-t').allTextContents(), ['Strongly agree', 'Agree', 'Disagree', 'Strongly disagree'], 'four rows, labelled');
eq(await presetSel.inputValue(), '', 'the chooser goes back to Choose…');
await poll.getByLabel('Question').fill('Homework should be optional.');
eq((await dataOf('poll')).q, 'Homework should be optional.', 'the question is saved as it is typed');
eq(await poll.locator('.poll-q').textContent(), 'Homework should be optional.', 'and shown above the bars');

// ── + and −, bar widths from the page ────────────────────────────────
const add = (t) => poll.getByRole('button', { name: 'Add one to ' + t, exact: true });
const sub = (t) => poll.getByRole('button', { name: 'Remove one from ' + t, exact: true });
ok(await sub('Strongly agree').isDisabled(), '− is off at zero');
await sub('Disagree').click({ force: true }).catch(() => {});
eq((await dataOf('poll')).opts[2].n, 0, 'and a count never goes below zero');
for (let i = 0; i < 3; i++) await add('Strongly agree').click();
await add('Agree').click();
eq((await dataOf('poll')).opts.map((o) => o.n), [3, 1, 0, 0], '+ three times and once: 3, 1, 0, 0, saved');
eq(await barPcts(poll), [75, 25, 0, 0], 'the bars are 75%, 25%, 0, 0 of their tracks');
eq(await counts(poll), ['3 · 75%', '1 · 25%', '0 · 0%', '0 · 0%'], 'each bar has its count and percent written beside it');
eq(await poll.locator('.poll-row .sr-only').allTextContents(), ['Strongly agree: 3, 75 percent', 'Agree: 1, 25 percent', 'Disagree: 0, 0 percent', 'Strongly disagree: 0, 0 percent'], 'and a screen reader hears each row as one sentence');
eq(await poll.locator('.poll-total').textContent(), 'Total: 4', 'the total is 4');
eq(await status.textContent(), 'Agree 1', 'the live region says the option and its count');
await add('Disagree').click(); await add('Strongly disagree').click();
const pcts = (await counts(poll)).map((s) => Number(/(\d+)%$/.exec(s)[1]));
eq(pcts, [50, 17, 17, 16], 'thirds and halves are rounded');
ok(Math.abs(pcts.reduce((a, b) => a + b, 0) - 100) <= 1, `the percents add to within 1 of 100 (${pcts.join('+')})`);
await sub('Disagree').click(); await sub('Strongly disagree').click();
eq(await barPcts(poll), [75, 25, 0, 0], '− takes them back off: 75%, 25%, 0, 0');

// ── editing options ─────────────────────────────────────────────────
const addOpt = poll.getByRole('button', { name: 'Add option' });
await addOpt.click(); await addOpt.click();
eq((await dataOf('poll')).opts.length, 6, 'Add option goes to six');
ok(await addOpt.isDisabled(), 'and stops there');
await poll.getByLabel('Option 5 label').fill('Not sure');
await poll.getByLabel('Option 5 label').press('Tab');
eq((await dataOf('poll')).opts[4], { t: 'Not sure', n: 0 }, 'an option is renamed');
eq(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label')), 'Remove option Not sure', 'Tab from a renamed option lands on its own remove button');
ok(await add('Not sure').count() === 1, 'and its + is named for it');
await poll.getByRole('button', { name: 'Remove option Option 6' }).click();
await poll.getByRole('button', { name: 'Remove option Not sure' }).click();
eq((await dataOf('poll')).opts.map((o) => o.n), [3, 1, 0, 0], 'removing the new options keeps the counts');
await poll.getByRole('button', { name: 'Zero counts' }).click();
eq((await dataOf('poll')).opts.map((o) => o.n), [0, 0, 0, 0], 'Zero counts sets every count to 0');
eq(await barPcts(poll), [0, 0, 0, 0], 'and draws no bars');
for (let i = 0; i < 3; i++) await add('Strongly agree').click();
await add('Agree').click();
eq(Object.keys(await page.evaluate(() => __classScreen.remote.snapshot())).includes('poll'), false, 'the phone remote is not told about the poll (no remote command)');

// ── a reload keeps it ───────────────────────────────────────────────
await settle(page, 500);
const before = (await saved()).data;
const savedPoll = before.screens.find((s) => s.id === before.current).widgets.find((w) => w.type === 'poll').data;
eq(Object.keys(savedPoll).sort(), ['opts', 'q'], 'only the question and the options are stored');
await page.reload();
await settle(page, 400);
eq(await widget('poll').count(), 1, 'a reload keeps the poll');
eq(await dataOf('poll'), savedPoll, 'with its question, labels and counts');
eq(await barPcts(widget('poll')), [75, 25, 0, 0], 'and its bars');
eq(await widget('poll').locator('[aria-live="polite"]').textContent(), '', 'and announces nothing on load');

const p2 = widget('poll');

// ── spotlight ───────────────────────────────────────────────────────
await p2.locator('.w-fill').click();
ok(await p2.evaluate((n) => n.classList.contains('spot')), 'Fill spotlights the poll');
const board = await rectOf(page.locator('#board')), r = await rectOf(p2);
ok(r.w >= board.w * 0.9 && r.h >= board.h * 0.9, `spotlit it fills the board (${r.w}x${r.h} of ${board.w}x${board.h})`);
eq(await barPcts(p2), [75, 25, 0, 0], 'its bars keep their shares in the spotlight');
await page.keyboard.press('Escape');
ok(!(await p2.evaluate((n) => n.classList.contains('spot'))), 'Esc steps back from the spotlight');

// ── present mode ────────────────────────────────────────────────────
await page.click('#presentBtn');
ok(!(await p2.locator('.w-bar').isVisible()), 'present hides its title bar');
ok(await p2.locator('.poll-edit').isHidden(), 'present hides the editor');
ok(await p2.getByRole('button', { name: 'Zero counts' }).isHidden(), 'and Zero counts');
ok(await p2.locator('.poll-q').isVisible() && await p2.locator('.poll-row').first().isVisible(), 'the question and the bars show');
ok(await p2.getByRole('button', { name: 'Add one to Agree', exact: true }).isVisible(), 'the + buttons stay');
ok(await p2.getByRole('button', { name: 'Remove one from Agree', exact: true }).isVisible(), 'and the − buttons');
await p2.getByRole('button', { name: 'Add one to Agree', exact: true }).click();
eq((await dataOf('poll')).opts.map((o) => o.n), [3, 2, 0, 0], 'they work there');
await p2.getByRole('button', { name: 'Remove one from Agree', exact: true }).click();
const pos = await rectOf(p2);
await page.mouse.move(pos.x + 20, pos.y + 20); await page.mouse.down(); await page.mouse.move(pos.x + 120, pos.y + 90); await page.mouse.up();
eq(await rectOf(p2), pos, 'it cannot be dragged in present mode');
const vp = await a11yScan(page);
eq(vp.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in present mode');
await page.click('#presentExit');
ok(await p2.locator('.poll-edit').isVisible(), 'leaving present mode brings the editor back');

// ── projector theme: the counts still read ──────────────────────────
await page.check('#projectorToggle');
eq(await counts(p2), ['3 · 75%', '1 · 25%', '0 · 0%', '0 · 0%'], 'the projector theme keeps the written counts');
await page.uncheck('#projectorToggle');

// ── axe on the open editor, light and dark ──────────────────────────
await p2.locator('summary', { hasText: 'Edit the poll' }).click().catch(() => {});
const v = await a11yScan(page);
eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation with the editor open');
await page.evaluate(() => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); });
await page.reload();
await settle(page, 400);
eq(await barPcts(widget('poll')), [75, 25, 0, 0], 'dark draws the same bars');
const vd = await a11yScan(page);
eq(vd.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in dark');
await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

eq(page.__errs, [], 'no page or console errors');

await browser.close();
server.close && server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
