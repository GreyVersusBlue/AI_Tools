// smoke-monitor-stage.mjs — 019's teacher monitor: time limit and "Project escape clock" (WG13).
//
//   node Tools/escape-room-builder/test/smoke-monitor-stage.mjs      (or: npm run test:escape-room-stage)
//
// Devices are fed through the page's own message path (window.__monitor + ErBoard.applyMessage), as the other
// monitor suites do. Cases: the limit defaults to 45, is clamped to 1-180, is kept in the record beside
// raceStartAt and comes back after a reload; the stage opens and closes (button, Exit, F); its countdown
// is read from a pinned clock (before Start, mid-run, the last minute, "Time!" at zero, no sound element);
// one bar per team, in ErBoard.leaderboard order, with "n of total" text and a width that matches; no code,
// answer or hint on it; text >= 24 px and inside its row at 1280x720, 1024x768 and 1920x1080; 360 px does
// not scroll sideways. No console errors. Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10371;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/escape-room-builder/monitor.html';
const KEY = 'escape-room-builder:monitor-record';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const T0 = 1800000000000;   // the pinned "now"
const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page.clock.install({ time: T0 });
await page.goto(URL_PAGE, { waitUntil: 'load' });
await settle(page, 300);
await page.clock.pauseAt(T0 + 60000);   // the page's clock stands still until a test runs it forward

const stored = () => page.evaluate(k => { const r = localStorage.getItem(k); return r === null ? null : JSON.parse(r); }, KEY);
const add = (id, name) => page.evaluate(([i, n]) => { window.__monitor.devices.push({ id: i, name: n || '', station: 0, total: 0, done: false, connected: true, score: null }); window.__monitor.render(); }, [id, name]);
const feed = (id, msg) => page.evaluate(([i, m]) => {
  const d = window.__monitor.devices.filter(x => x.id === i)[0];
  window.ErBoard.applyMessage(d, m, Date.now());
  window.__monitor.render(); window.__monitor.save();
}, [id, msg]);
// a device reaching station k: it reports station 0, 1 ... k (ids zq<device><n>), so each station left behind is kept as passed
const go = async (id, k, total, done = false) => { for (let n = 0; n <= k; n++) await feed(id, { station: n, id: 'zq' + id + n, total, done: done && n === k }); };
const clockText = () => page.locator('#esClock').textContent();
const stageOn = () => page.evaluate(() => document.getElementById('escapeStage').classList.contains('is-fullscreen') && !document.getElementById('escapeStage').hidden);
const tick = (ms) => page.clock.runFor(ms);

console.log('monitor stage — the time limit');
eq(await page.locator('#limitMin').inputValue(), '45', 'the limit starts at 45 minutes');
await page.locator('#limitMin').fill('30'); await page.locator('#limitMin').press('Tab');
eq(await page.locator('#limitMin').inputValue(), '30', 'a new limit is kept in the box');
await page.locator('#limitMin').fill('900'); await page.locator('#limitMin').press('Tab');
eq(await page.locator('#limitMin').inputValue(), '180', 'over 180 is clamped to 180');
await page.locator('#limitMin').fill('0'); await page.locator('#limitMin').press('Tab');
eq(await page.locator('#limitMin').inputValue(), '1', 'under 1 is clamped to 1');
await page.locator('#limitMin').fill(''); await page.locator('#limitMin').press('Tab');
eq(await page.locator('#limitMin').inputValue(), '1', 'an empty box keeps the last limit');
await page.locator('#limitMin').fill('10'); await page.locator('#limitMin').press('Tab');
eq(await stored(), null, 'a limit alone writes no record (nothing has been solved)');

console.log('monitor stage — the limit rides in the record, beside raceStartAt');
await add(1, 'Owls'); await add(2, 'Foxes'); await add(3, '<b>Hawks</b>');
await go(1, 1, 4);
let s = await stored();
eq(s && s.data.limitMin, 10, 'the record holds limitMin');
ok(s && 'raceStartAt' in s.data, 'next to raceStartAt');
await page.locator('#limitMin').fill('12'); await page.locator('#limitMin').press('Tab');
eq((await stored()).data.limitMin, 12, 'changing it later rewrites the kept record');
await page.locator('#clockBtn').click();
eq((await stored()).data.raceStartAt, T0 + 60000, 'the clock start is the pinned time');
eq((await stored()).data.limitMin, 12, 'and the limit is still 12');

console.log('monitor stage — the countdown, from a pinned clock');
await page.locator('#projectClockBtn').click(); await settle(page, 300);
ok(await stageOn(), 'Project escape clock opens the stage');
ok(await page.locator('#esExit').isVisible(), 'with Exit projector');
await tick(1000);
eq(await clockText(), '11:59', 'one second after Start: 11:59');
await tick(299000);
eq(await clockText(), '7:00', 'five minutes in: 7:00');
await tick(6 * 60000);   // eleven minutes in of twelve
eq(await clockText(), '1:00', 'one minute left: 1:00');
ok(await page.locator('#esClock.low').count() === 1, 'the last minute is marked');
await tick(60000);
eq(await clockText(), 'Time!', 'at zero it says Time!');
ok(/passed/i.test(await page.locator('#esState').textContent()), 'and the line under it says the limit has passed (text, not colour)');
eq(await page.locator('audio, [data-sound]').count(), 0, 'no sound element');
await tick(30000);
eq(await clockText(), 'Time!', 'it stays at Time!');
await page.locator('#limitMin').evaluate(el => el.blur());

console.log('monitor stage — the limit changes the countdown; Reset returns to the full limit');
await page.locator('#esExit').click(); await settle(page, 200);
ok(!(await stageOn()), 'Exit projector closes the stage');
await page.locator('#limitMin').fill('20'); await page.locator('#limitMin').press('Tab');
await page.locator('#projectClockBtn').click(); await settle(page, 300);
eq(await clockText(), '7:30', 'a longer limit (20) gives time back: 12:30 gone of 20');
await page.locator('#esExit').click(); await settle(page, 200);
await page.locator('#clockBtn').click();   // Reset the clock
await page.locator('#projectClockBtn').click(); await settle(page, 300);
eq(await clockText(), '20:00', 'after Reset the stage shows the whole limit');
ok(/Ready: 20 minutes/.test(await page.locator('#esState').textContent()), 'and says Ready');
await page.locator('#esExit').click(); await settle(page, 200);

console.log('monitor stage — one bar a team, in the leaderboard order');
await page.locator('#clockBtn').click();   // Start again
await go(2, 3, 4);
await go(3, 2, 4);
await go(1, 1, 4);
await page.locator('#projectClockBtn').click(); await settle(page, 300);
const board = await page.evaluate(() => window.ErBoard.leaderboard(window.__monitor.devices, null).map(r => ({ name: r.name, passed: r.passed, total: r.total, finished: r.finished })));
const bars = await page.locator('#esList .es-row').evaluateAll(rs => rs.map(r => ({ name: r.querySelector('.es-name').textContent, text: r.querySelector('.es-count').textContent.trim(),
  pct: Number(r.querySelector('[role=progressbar]').getAttribute('aria-valuenow')), w: r.querySelector('.es-fill').style.width })));
eq(bars.map(b => b.name), board.map(b => b.name), 'bars follow ErBoard.leaderboard order');
eq(bars.map(b => b.text), board.map(b => b.finished ? 'Finished' : b.passed + ' of ' + b.total), 'each has its "n of total" text');
eq(bars.map(b => b.pct), board.map(b => Math.round((b.finished ? b.total : b.passed) / b.total * 100)), 'and its bar width matches');
eq(bars.map(b => b.w), bars.map(b => b.pct + '%'), 'the drawn width is the same number');
const px = await page.locator('#esList .es-row').evaluateAll(rs => rs.map(r => [Math.round(r.querySelector('.es-fill').getBoundingClientRect().width), Math.round(r.querySelector('.es-track').getBoundingClientRect().width)]));
ok(px.every((p, i) => Math.abs(p[0] - p[1] * bars[i].pct / 100) <= 2) && px.some(p => p[0] > 0), 'the bars are drawn at that width (' + JSON.stringify(px) + ')');
ok(bars.some(b => b.name === '<b>Hawks</b>') && await page.locator('#esList b').count() === 0, 'a team name with markup is text');
const stageHtml = await page.locator('#escapeStage').evaluate(el => el.innerHTML);
ok(!/answer|hint|code/i.test(await page.locator('#escapeStage').innerText()), 'no answer, hint or code wording on the stage');
ok(stageHtml.indexOf('zq') < 0, 'no station id on the stage');
await page.keyboard.press('f'); await settle(page, 300);
ok(!(await stageOn()), 'F closes it');
await page.keyboard.press('f'); await settle(page, 300);
ok(await stageOn(), 'and opens it');
await page.locator('#esExit').click(); await settle(page, 200);

console.log('monitor stage — after a reload the limit and the clock are back');
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(await page.locator('#limitMin').inputValue(), '20', 'the limit is back');
ok(/^\d+:\d\d/.test(await page.locator('#clockReadout').textContent()), 'and so is the running clock');

console.log('monitor stage — eight teams, a long name, three sizes');
for (let i = 4; i <= 9; i++) await add(i, i === 5 ? 'The Extraordinarily Long Named Team of Westbrook Middle School Room 204' : 'Team ' + i);
await go(4, 1, 4); await go(5, 4, 4, true);
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
  await page.locator('#projectClockBtn').click(); await settle(page, 300);
  const m = await page.evaluate(() => {
    const st = document.getElementById('escapeStage'), sr = st.getBoundingClientRect(), bad = [];
    const rows = Array.from(st.querySelectorAll('.es-row'));
    rows.forEach(r => {
      const rr = r.getBoundingClientRect();
      Array.from(r.children).forEach(c => {
        const cr = c.getBoundingClientRect();
        if (cr.left < rr.left - 1 || cr.right > rr.right + 1 || cr.top < rr.top - 1 || cr.bottom > rr.bottom + 1 || c.scrollWidth > c.clientWidth + 1) bad.push(c.className + ':' + c.textContent.slice(0, 20));
        if (c.textContent.trim() && parseFloat(getComputedStyle(c).fontSize) < 24) bad.push('small ' + c.className);
      });
      if (rr.left < sr.left - 1 || rr.right > sr.right + 1) bad.push('row out of stage');
    });
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i].getBoundingClientRect(), b = rows[j].getBoundingClientRect();
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push('overlap ' + i + '/' + j);
    }
    return { bad, n: rows.length, clockPx: parseFloat(getComputedStyle(document.getElementById('esClock')).fontSize), hScroll: st.scrollWidth > st.clientWidth + 1 };
  });
  eq(m.n, 9, `${w}x${h}: nine bars`);
  eq(m.bad, [], `${w}x${h}: text inside its row, none under 24 px, no overlaps`);
  ok(!m.hScroll, `${w}x${h}: no sideways scroll on the stage`);
  ok(m.clockPx >= 64, `${w}x${h}: the clock is big (${m.clockPx}px)`);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${process.env.SHOT_TAG || 'escape-stage'}-${w}x${h}.png` });
  await page.locator('#esExit').click(); await settle(page, 200);
}

console.log('monitor stage — 360 px');
await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 200);
let sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(sw[0] <= sw[1], `the monitor at 360 px does not scroll sideways (${sw[0]} <= ${sw[1]})`);
await page.locator('#projectClockBtn').click(); await settle(page, 300);
sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.getElementById('escapeStage').scrollWidth, document.getElementById('escapeStage').clientWidth]);
ok(sw[0] <= sw[1] && sw[2] <= sw[3], `the stage at 360 px does not scroll sideways (${sw.join(',')})`);

ok(page.__errs.length === 0, 'no console errors: ' + JSON.stringify(page.__errs));
ok(page.__blocked.length === 0, 'nothing requested from outside: ' + JSON.stringify(page.__blocked));
await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
