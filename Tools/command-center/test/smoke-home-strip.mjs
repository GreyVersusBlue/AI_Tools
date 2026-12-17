// smoke-home-strip.mjs — 010 Command Center's G13 pieces in a real browser:
//
//   node Tools/command-center/test/smoke-home-strip.mjs   (or: npm run test:command-center-home-strip)
//
//   strip   With a Classroom Timer agenda run stored in `ct_running_v1` (the shape 004's ct-app.js writes),
//           the clock strip's #nowAgenda names the running segment and its time left, counts down each
//           second, says "(paused)" for a paused run, and is empty with no run, a countdown run or junk.
//           010 never writes `ct_running_v1` or `ct_prefs`.
//   link    "Open Class Screen" links to 087 with ?period=<the current bell period id> during a period and
//           without it between periods; following it opens 087 on the screen linked to that period.
//   home    "Home screen layout" in the Panels card puts motd, donow, schedule, today, timer, seating,
//           roster on in that order with the rest off, persists across a reload, and the same button
//           ("Restore my layout") puts the earlier layout back; a hand edit drops the undo.
//
// The page clock is installed at 10:00 on a fixed day and every bell time is derived from it (CLAUDE.md:
// the command-center suites that failed after 23:20). Everything here is made up. Exits 1 on any failure.

/* global __classScreen -- 087's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8820;
const BASE = `http://127.0.0.1:${PORT}`;
const DASH = BASE + '/Tools/010-command-center-dashboard.html';
const CLASS_SCREEN = BASE + '/Tools/087-class-screen.html';
const SETTINGS_KEY = 'gvb-command-center:settings';
const RUN_KEY = 'ct_running_v1';
const PREFS_KEY = 'ct_prefs';

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// 10:00 local: period 1 runs 09:30–10:20, period 2 10:25–11:15.
const T0 = new Date(2026, 8, 14, 10, 0, 0);
const SETTINGS = { periods: [
  { id: 'p1', label: 'Period 1', start: '09:30', end: '10:20', roster: '' },
  { id: 'p2', label: 'Period 2', start: '10:25', end: '11:15', roster: '' }
] };
const SEGMENTS = [
  { name: 'Do Now', minutes: 5, seconds: 0 },
  { name: 'Notes', minutes: 15, seconds: 0 },
  { name: 'Exit Ticket', minutes: 5, seconds: 0 }
];
const PREFS = JSON.stringify({ agenda: { segments: SEGMENTS } });
// A run in its first segment with 4:10 left, as 004 stores it.
const running = (now) => JSON.stringify({ mode: 'agenda', phase: {
  status: 'running', segments: SEGMENTS, segIndex: 0, totalMs: 300000, endAt: now + 250000,
  agendaTotalMs: 1500000, agendaElapsedBase: 0, laps: [] } });
const paused = JSON.stringify({ mode: 'agenda', phase: {
  status: 'paused', segments: SEGMENTS, segIndex: 1, totalMs: 900000, remainingAtPause: 125000,
  agendaTotalMs: 1500000, agendaElapsedBase: 300000, laps: [] } });

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
await page.clock.install({ time: T0 });
/* Pause the clock a millisecond in. A flowing fake clock let the strip's "04:10 left" depend on how many
   milliseconds the page took to load (the margin was under 300 ms, and two more script tags on 010 in WG03
   tipped it to 04:09); every later step moves time with runFor(), so nothing here needs it to flow. */
await page.clock.pauseAt(new Date(T0.getTime() + 1));
page.__errs = [];
page.on('pageerror', (e) => page.__errs.push(String(e)));

async function open(seed) {
  await page.goto(BASE + '/index.html');
  await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, seed);
  await page.goto(DASH, { waitUntil: 'networkidle' });
  await settle(page, 300);
}
const text = (sel) => page.$eval(sel, (e) => e.textContent.trim());
const raw = (k) => page.evaluate((key) => localStorage.getItem(key), k);
const panelOrder = () => page.$$eval('#board [data-panel]', (els) => els.map((e) => e.dataset.panel));

console.log('Command Center — agenda in the strip, Open Class Screen, Home screen layout');

// ── strip ────────────────────────────────────────────────────────────
{
  const run = running(T0.getTime());
  await open({ [SETTINGS_KEY]: JSON.stringify(SETTINGS), [PREFS_KEY]: PREFS, [RUN_KEY]: run });
  eq(await text('#nowAgenda'), 'Do Now · 04:10 left', 'strip: names the running segment and its time left');
  await page.clock.runFor(3000);
  eq(await text('#nowAgenda'), 'Do Now · 04:07 left', 'strip: and counts down each second');
  ok(await page.isVisible('#nowAgenda'), 'strip: shown');
  eq(await raw(RUN_KEY), run, 'strip: ct_running_v1 is read, never written');
  eq(await raw(PREFS_KEY), PREFS, 'strip: ct_prefs is read, never written');
  ok(/Do Now/.test(await text('[data-panel="donow"] .donow-current')), 'strip: the Do Now panel still draws the run');
  eq(await text('[data-panel="donow"] .donow-next'), 'Next: Notes', 'strip: and the next segment');

  await page.click('#projectorBtn');
  await settle(page, 100);
  ok(await page.isVisible('#nowAgenda'), 'strip: shown in projector mode');
  const big = await page.$eval('#nowAgenda', (e) => parseFloat(getComputedStyle(e).fontSize));
  ok(big > 16, `strip: larger in projector mode (${big}px)`);
  await page.click('#exitProjectorBtn');

  await open({ [SETTINGS_KEY]: JSON.stringify(SETTINGS), [RUN_KEY]: paused });
  eq(await text('#nowAgenda'), 'Notes · 02:05 left (paused)', 'strip: a paused run says so and holds its time');
  await page.clock.runFor(3000);
  eq(await text('#nowAgenda'), 'Notes · 02:05 left (paused)', 'strip: paused time does not move');

  for (const [why, seed] of [
    ['no run', {}],
    ['a countdown run', { [RUN_KEY]: JSON.stringify({ mode: 'countdown', phase: { status: 'running', endAt: T0.getTime() + 60000, totalMs: 60000 } }) }],
    ['a finished run', { [RUN_KEY]: JSON.stringify({ mode: 'agenda', phase: { status: 'done', segments: SEGMENTS } }) }],
    ['junk', { [RUN_KEY]: '{not json' }],
  ]) {
    await open({ [SETTINGS_KEY]: JSON.stringify(SETTINGS), ...seed });
    eq(await text('#nowAgenda'), '', `strip: empty with ${why}`);
    ok(!(await page.isVisible('#nowAgenda')), `strip: and takes no room with ${why}`);
  }
}

// ── Open Class Screen ────────────────────────────────────────────────
{
  await open({ [SETTINGS_KEY]: JSON.stringify(SETTINGS) });
  eq(await page.getAttribute('#classScreenLink', 'href'), '087-class-screen.html?period=p1', 'link: carries the current period');
  eq(await text('#classScreenLink'), 'Open Class Screen', 'link: says what it does');
  await page.clock.runFor(21 * 60 * 1000);               // 10:21, between periods
  eq(await page.getAttribute('#classScreenLink', 'href'), '087-class-screen.html', 'link: no period between bells');
  await page.clock.runFor(5 * 60 * 1000);                // 10:26, period 2
  eq(await page.getAttribute('#classScreenLink', 'href'), '087-class-screen.html?period=p2', 'link: follows the bell');

  // Make two screens on 087, the second linked to period 2, with "Follow the bell" off; then go back to the first.
  await page.goto(CLASS_SCREEN, { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.selectOption('#templateSelect', 'donow');
  await settle(page, 200);
  await page.selectOption('#periodSelect', 'p2');
  const st = () => page.evaluate(() => __classScreen.state());
  let s = await st();
  const [first, linked] = s.screens;
  eq(linked.period, 'p2', 'link: 087 has a screen linked to period 2');
  ok(!s.follow, 'link: with Follow the bell off');
  await page.selectOption('#screenSelect', first.id);
  await settle(page, 400);
  eq((await st()).current, first.id, 'link: 087 is showing the other screen');

  await page.goto(DASH, { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.click('#classScreenLink');
  await page.waitForURL(/087-class-screen\.html\?period=p2$/);
  await settle(page, 400);
  eq((await st()).current, linked.id, 'link: 087 opens on the screen linked to the period');
  eq(await page.inputValue('#screenSelect'), linked.id, 'link: and its screen list shows it');
  await page.selectOption('#screenSelect', first.id);
  await settle(page, 400);
  const beforeUnknown = JSON.stringify(await st());
  await page.goto(CLASS_SCREEN + '?period=nope', { waitUntil: 'networkidle' });
  await settle(page, 300);
  eq((await st()).current, first.id, 'link: an unknown period id changes nothing');
  eq(JSON.stringify(await st()), beforeUnknown, 'link: and stores nothing');
}

// ── Home screen layout ───────────────────────────────────────────────
{
  await open({ [SETTINGS_KEY]: JSON.stringify(SETTINGS) });
  const before = await panelOrder();
  eq(before, ['motd', 'schedule', 'startday', 'timer', 'donow', 'today', 'roster', 'seating', 'hallpass', 'attention'], 'home: the default layout to start');
  await page.click('#panelConfigBtn');
  eq(await text('#homeLayoutBtn'), 'Home screen layout', 'home: the preset button');
  await page.click('#homeLayoutBtn');
  await settle(page, 150);
  const HOME = ['motd', 'donow', 'schedule', 'today', 'timer', 'seating', 'roster'];
  eq(await panelOrder(), HOME, 'home: one tap gives the home panels in order');
  eq(await text('#homeLayoutBtn'), 'Restore my layout', 'home: the button now offers the way back');
  const stored = JSON.parse(await raw(SETTINGS_KEY)).panels;
  eq(stored.filter((p) => p.on).map((p) => p.id), HOME, 'home: saved');
  eq(stored.filter((p) => !p.on).map((p) => p.id).sort(), ['attention', 'hallpass', 'startday'], 'home: with the rest off');
  eq(await page.$$eval('#panelConfigRows input:checked', (els) => els.length), 7, 'home: the Panels list agrees');

  await page.click('#homeLayoutBtn');
  await settle(page, 150);
  eq(await panelOrder(), before, 'home: Restore my layout puts the old one back');
  eq(await text('#homeLayoutBtn'), 'Home screen layout', 'home: and the button resets');

  await page.click('#homeLayoutBtn');
  await settle(page, 150);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  eq(await panelOrder(), HOME, 'home: persists across a reload');
  eq(await text('#homeLayoutBtn'), 'Home screen layout', 'home: the undo is not stored');

  await page.click('#panelConfigBtn');
  await page.click('#homeLayoutBtn');                    // home again: undo would restore HOME
  await page.check('#panelConfigRows input[data-panel-on="hallpass"]');
  await settle(page, 150);
  eq(await text('#homeLayoutBtn'), 'Home screen layout', 'home: a hand edit drops the undo');
  ok((await panelOrder()).includes('hallpass'), 'home: and the hand edit stands');

  await page.clock.resume();   // axe's own timers need a running clock
  const v = await a11yScan(page);
  ok(v.length === 0, 'axe with the Panels card open: ' + v.map((x) => `${x.id} ${x.nodes.slice(0, 3).join(' ')}`).join('; '));
}

eq(page.__errs, [], 'no page error');
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
