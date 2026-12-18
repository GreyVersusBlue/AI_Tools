// smoke-race-stage.mjs — 018's "Project race" (WG13): the race timer and the ranking, full screen.
//
//   node Tools/qr-scavenger-hunt-builder/test/smoke-race-stage.mjs      (or: npm run test:qr-hunt-race-stage)
//
// Cases: the button opens the stage and Exit / Escape / F close it; the stage clock mirrors the Race Timer
// card (paused at a pinned time, running after Start); the rows follow the Leaderboard's order with rank,
// team name and "n of total"; a team that has every station reads Finished; the stage DOM never holds a
// team code, a "Heading to" station or a hint; many teams and a long name stay inside their rows at
// 1280x720, 1024x768 and 1920x1080, with text >= 24 px; the page does not scroll sideways at 360 px.
// No console errors. Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import * as F from '../../stations/test/_fixtures.mjs';

const PORT = 10360;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/018-qr-scavenger-hunt-builder.html';
const KEY = 'qr-scavenger-hunt-sets';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.on('dialog', d => d.accept());

const seed = (hunt) => page.evaluate(([k, h]) => {
  localStorage.setItem(k, JSON.stringify({ current: h.name, sets: { [h.name]: h } }));
}, [KEY, hunt]);
const open = async () => { await page.goto(URL_PAGE, { waitUntil: 'load' }); await settle(page, 400); await page.locator('#tab-run').click(); await settle(page, 200); };
const stageOn = () => page.evaluate(() => document.getElementById('raceStage').classList.contains('is-fullscreen') && !document.getElementById('raceStage').hidden);
const stageRows = () => page.locator('#rs-list .rs-row').evaluateAll(rs => rs.map(r => Array.from(r.children).map(c => c.textContent.trim())));

console.log('018 race stage — a hunt with three teams');
await page.goto(URL_PAGE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
const hunt = F.H2();
hunt.run.teams[1].marks = { 0: { at: 500, correct: true }, 1: { at: 600, correct: true }, 2: { at: 700, correct: true } };   // Team 2 has every station
await seed(hunt); await open();
ok(await page.locator('#raceStage').isHidden(), 'the stage is hidden until asked for');
eq(await page.locator('#project-race-btn').textContent(), 'Project race', 'the button says Project race');

await page.locator('#project-race-btn').click(); await settle(page, 300);
ok(await stageOn(), 'Project race opens the stage');
ok(await page.locator('#rs-exit').isVisible(), 'and shows Exit projector');
const lb = await page.locator('#leaderboard-body tr').evaluateAll(rs => rs.map(r => Array.from(r.cells).map(c => c.textContent.trim())));
const rows = await stageRows();
eq(rows.map(r => r[1]), lb.map(r => r[1]), 'stage rows follow the Leaderboard order');
eq(rows.map(r => r[0]), ['1', '2', '3'], 'with rank numbers');
eq(rows.map(r => r[2]), ['3 of 3', '2 of 3', '0 of 3'], 'and stations found of total');
ok(/^Finished/.test(rows[0][3]), 'a team with every station reads Finished');
eq(rows[2][3], 'Not started', 'a team with none reads Not started');

console.log('018 race stage — nothing secret on it');
const text = await page.locator('#raceStage').evaluate(el => el.innerText + ' ' + el.innerHTML);
for (const t of hunt.run.teams) ok(!text.includes(t.code), `no team code (${t.code}) in the stage DOM`);
for (const st of hunt.stations) {
  ok(!text.includes(st.label), `no station name (${st.label}) in the stage DOM`);
  ok(!text.includes(st.hint || '\u0000'), `no hint (${st.hint}) in the stage DOM`);
  ok(!text.includes(st.codeWord), `no code word (${st.codeWord}) in the stage DOM`);
}
ok(!/Heading to|Hint/i.test(text), 'no "Heading to" or hint wording');

console.log('018 race stage — the clock mirrors the Race Timer');
await page.locator('#rs-exit').click(); await settle(page, 200);
ok(!(await stageOn()) && await page.locator('#raceStage').isHidden(), 'Exit projector closes it');
await page.locator('#timer-start-btn').click();
await settle(page, 1300);
await page.locator('#project-race-btn').click(); await settle(page, 300);
const t1 = await page.locator('#rs-clock').textContent();
eq(await page.locator('#rs-state').textContent(), 'Racing', 'the stage says Racing while the timer runs');
await settle(page, 1200);
const t2 = await page.locator('#rs-clock').textContent();
ok(t1 !== t2 && /^\d+:\d\d$/.test(t2), `the stage clock ticks (${t1} -> ${t2})`);
eq(t2.replace(/^0/, ''), (await page.locator('#timer-display').textContent()).replace(/^0/, ''), 'and reads the same as the card');
// real fullscreen: Escape is the browser's (a synthetic key cannot press it), so the browser's own exit is used;
// the fallback overlay (fullscreen refused) is closed by stage.js's Escape handler, pressed here
if (await page.locator('#raceStage.stage-fallback').count()) await page.keyboard.press('Escape');
else await page.evaluate(() => document.exitFullscreen());
await settle(page, 300);
ok(!(await stageOn()), 'leaving fullscreen (Escape) closes it');
await page.locator('#timer-pause-btn').click();
await page.locator('#project-race-btn').click(); await settle(page, 300);
eq(await page.locator('#rs-state').textContent(), 'Paused', 'a paused timer reads Paused');
await page.locator('#rs-exit').click(); await settle(page, 200);
await page.locator('#raceStage').evaluate(() => document.activeElement.blur());
await page.keyboard.press('f'); await settle(page, 300);
ok(await stageOn(), 'F opens it');
await page.keyboard.press('f'); await settle(page, 300);
ok(!(await stageOn()), 'and F closes it');

console.log('018 race stage — twelve teams, one with a long name, three sizes');
const big = F.H2();
big.run.teams = [];
for (let i = 0; i < 12; i++) big.run.teams.push(F.hTeam(i === 3 ? 'The Extraordinarily Long Named Team of Westbrook Middle School Room 204' : 'Team ' + (i + 1), 'Q' + (i + 10) + 'Z', { marks: i % 3 === 0 ? { 0: { at: 100 + i, correct: true } } : {} }));
await seed(big); await open();
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
  await page.locator('#project-race-btn').click(); await settle(page, 300);
  const m = await page.evaluate(() => {
    const st = document.getElementById('raceStage'), sr = st.getBoundingClientRect(), bad = [];
    const rows = Array.from(st.querySelectorAll('.rs-row'));
    rows.forEach(r => {
      const rr = r.getBoundingClientRect();
      Array.from(r.children).forEach(c => {
        const cr = c.getBoundingClientRect();
        if (cr.left < rr.left - 1 || cr.right > rr.right + 1 || cr.top < rr.top - 1 || cr.bottom > rr.bottom + 1 || c.scrollWidth > c.clientWidth + 1) bad.push(c.className + ':' + c.textContent.slice(0, 20));
        if (parseFloat(getComputedStyle(c).fontSize) < 24) bad.push('small ' + c.className);
      });
      if (rr.left < sr.left - 1 || rr.right > sr.right + 1) bad.push('row out of stage');
    });
    // rows must not overlap one another
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i].getBoundingClientRect(), b = rows[j].getBoundingClientRect();
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push('overlap ' + i + '/' + j);
    }
    const clock = document.getElementById('rs-clock');
    return { bad, n: rows.length, clockPx: parseFloat(getComputedStyle(clock).fontSize), hScroll: st.scrollWidth > st.clientWidth + 1, vw: innerWidth };
  });
  eq(m.n, 12, `${w}x${h}: twelve rows`);
  eq(m.bad, [], `${w}x${h}: every text element inside its row, none under 24 px, no overlaps`);
  ok(!m.hScroll, `${w}x${h}: the stage does not scroll sideways`);
  ok(m.clockPx >= 64, `${w}x${h}: the clock is big (${m.clockPx}px)`);
  if (w === 1280) await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/race-stage-1280x720.png' : '/dev/null' }).catch(() => {});
  await page.locator('#rs-exit').click(); await settle(page, 200);
}

console.log('018 race stage — 360 px');
await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 200);
let sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(sw[0] <= sw[1], `Live Run at 360 px does not scroll sideways (${sw[0]} <= ${sw[1]})`);
await page.locator('#project-race-btn').click(); await settle(page, 300);
sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.getElementById('raceStage').scrollWidth, document.getElementById('raceStage').clientWidth]);
ok(sw[0] <= sw[1] && sw[2] <= sw[3], `the stage at 360 px does not scroll sideways (${sw.join(',')})`);

ok(page.__errs.length === 0, 'no console errors: ' + JSON.stringify(page.__errs));
ok(page.__blocked.length === 0, 'nothing requested from outside: ' + JSON.stringify(page.__blocked));
await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
