// smoke-team-stage.mjs — 008's projected team board (WG12, part a), driven in a
// real page.
//
//   node Tools/behavior-points-tracker/test/smoke-team-stage.mjs
//   npm run test:behavior-team-stage
//
// "Project team board" puts #teamBoard on stage (stage.js): tiles only, each
// with the team's name, its colour stripe and its total. The things held here:
// it enters and exits, #teamBoard carries .is-fullscreen while on, no student's
// name (nor a tally, a log line or a +1/-1 button) is in the stage DOM, every
// text on it is at least 24 px, every text stays inside its tile and the tiles
// inside the screen at 1280x720, 1024x768 and 1920x1080 (4 and 8 teams, a
// four-digit total, a negative one, 24-character names), the leader keeps its
// word and its position, a change while projected shows at once, and a section
// that loses its teams leaves the stage. SHOT_DIR=<dir> also writes the PNGs.
//
// Run it under both fonts: FONTCONFIG_FILE=<dejavu conf> is what CI renders with.
// Exits 1 on any failure. Every name here is invented.

import fs from 'node:fs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';
import path from 'node:path';
import { serve, launch, prepPage } from '../../board-check/harness.mjs';

const PORT = 9790;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/008-behavior-points-tracker.html';
const KEY = 'behavior-points-tracker-sections';
const SHOT_DIR = process.env.SHOT_DIR || '';
const SHOT_TAG = process.env.SHOT_TAG || '';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NAMES = ['Aiden Whitfield', 'Brooklyn Bell', 'Camila Duarte', 'Dmitri Fox', 'Esi Mensah', 'Farid Noor', 'Gwen Okafor', 'Hiro Tanaka'];
const COLORS = ['red', 'blue', 'green', 'gold', 'purple', 'orange', 'teal', 'pink'];

function section(teams, totals) {
  const sec = {
    name: 'Period 3 — Earth Science', namesText: NAMES.join('\n'), armedTagId: 'm+1',
    points: { 'Aiden Whitfield': 7, 'Brooklyn Bell': 3 }, posCount: { 'Aiden Whitfield': 7 }, negCount: {},
    log: [{ id: 'ev1', name: 'Aiden Whitfield', tagLabel: 'Great Answer', cat: 'academic', delta: 2, ts: '9:41 AM' }],
    history: [], sortMode: 'name', displayMode: 'full', goals: {}, idNames: {}, boardLayout: 'sorted', seatingSectionId: '',
    teams: teams.map((name, i) => ({ id: 'tm' + (i + 1), name, color: COLORS[i] })),
    teamOf: {}, teamBank: {}, teamDay: {}, teamLog: [], teamSeed: 1,
  };
  teams.forEach((_, i) => { sec.teamBank['tm' + (i + 1)] = totals[i] || 0; sec.teamDay['tm' + (i + 1)] = 0; });
  NAMES.forEach((n, i) => { sec.teamOf[n] = 'tm' + ((i % teams.length) + 1); });
  return { current: sec.name, sets: { [sec.name]: sec } };
}

const FOUR = [section(['Falcons', 'Herons', 'Otters', 'Wrens'], [12, 9, 1234, -3])];
const EIGHT = [section(
  ['The Fabulous Falcon Flyers', 'Herons of the Harbour', 'Otters', 'Wrens', 'Kestrels', 'Ravens', 'Plovers', 'Magpies Magpies Magpies'],
  [4100, 12, 9999, 3, 0, 55, -12, 7])];

const server = await serve(PORT);
const browser = await launch();
console.log('Behavior & Points Tracker — projected team board');

async function open(seed, w, h) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, seed[0]]);
  await page.goto(URL_PAGE);
  await page.waitForSelector('#teamTiles .team-tile');
  return page;
}

/* Every visible text node on the stage, measured. */
async function measure(page) {
  return page.evaluate(() => {
    const root = document.getElementById('teamBoard');
    const out = { small: [], outside: [], overlaps: [], count: 0, scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth, tilesOut: [] };
    const tiles = [...root.querySelectorAll('.team-tile')];
    const rects = tiles.map(t => t.getBoundingClientRect());
    rects.forEach((r, i) => {
      if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) out.tilesOut.push(i);
      rects.slice(i + 1).forEach((q, j) => {
        if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.overlaps.push([i, i + 1 + j]);
      });
    });
    const textEls = [...root.querySelectorAll('.tile-pos, .tile-name > span:last-child, .tile-total, .tile-lead, #projectTeamsBtn')]
      .filter(e => e.offsetParent !== null && e.textContent.trim());
    textEls.forEach(e => {
      out.count++;
      const cs = getComputedStyle(e);
      const px = parseFloat(cs.fontSize);
      const label = e.className + ':' + e.textContent.trim().slice(0, 30);
      if (px < 24) out.small.push(label + '=' + px);
      const tile = e.closest('.team-tile');
      const er = e.getBoundingClientRect();
      const box = (tile || root).getBoundingClientRect();
      if (er.left < box.left - 0.5 || er.right > box.right + 0.5 || er.top < box.top - 0.5 || er.bottom > box.bottom + 0.5 || e.scrollWidth > e.clientWidth + 1) out.outside.push(label);
    });
    return out;
  });
}

const SIZES = [[1280, 720], [1024, 768], [1920, 1080]];
for (const [seed, kind] of [[FOUR, '4 teams'], [EIGHT, '8 teams']]) {
  for (const [w, h] of SIZES) {
    const tag = `${kind} @${w}x${h}`;
    const page = await open(seed, w, h);
    ok(await page.$eval('#projectTeamsBtn', b => b.textContent === 'Project team board'), `${tag}: the button offers to project the team board`);
    eq(await page.$eval('#teamBoard', el => el.classList.contains('is-fullscreen')), false, `${tag}: not on stage at rest`);
    await page.click('#projectTeamsBtn');
    await page.waitForSelector('#teamBoard.is-fullscreen');
    ok(true, `${tag}: .is-fullscreen is on after the click`);
    eq(await page.$eval('#projectTeamsBtn', b => b.textContent), 'Exit projector', `${tag}: the same button now exits`);
    await page.waitForTimeout(250);

    // no student name, tally, log line or tap button in the stage DOM
    const dom = await page.$eval('#teamBoard', el => ({ html: el.innerHTML, text: el.innerText, taps: el.querySelectorAll('[data-team-give]').length }));
    const leaked = NAMES.filter(n => dom.html.includes(n) || dom.text.includes(n) || dom.html.includes(n.split(' ')[0]));
    eq(leaked, [], `${tag}: no student's name is in the stage DOM`);
    ok(!/Great Answer|9:41/.test(dom.html), `${tag}: no log line is in the stage DOM`);
    eq(await page.$$eval('#teamBoard .tile-btns', els => els.filter(e => e.offsetParent !== null).length), 0, `${tag}: the +1 / -1 buttons are not shown on stage`);
    eq(await page.$$eval('#teamBoard .team-tile', els => els.length), seed[0].sets[seed[0].current].teams.length, `${tag}: one tile per team`);

    const m = await measure(page);
    eq(m.small, [], `${tag}: every text on stage is at least 24 px`);
    eq(m.outside, [], `${tag}: every text stays inside its tile`);
    eq(m.tilesOut, [], `${tag}: every tile is on the screen`);
    eq(m.overlaps, [], `${tag}: no two tiles overlap`);
    eq(m.scrollX, 0, `${tag}: no sideways scroll`);
    ok(m.count >= 3 * seed[0].sets[seed[0].current].teams.length, `${tag}: measured ${m.count} texts`);

    // the stripe, the position and the total are all still there
    const t0 = await page.$eval('#teamTiles .team-tile', el => ({ stripe: parseFloat(getComputedStyle(el).borderLeftWidth), pos: el.querySelector('.tile-pos').textContent }));
    ok(t0.stripe >= 10, `${tag}: the colour stripe is kept (${t0.stripe}px)`);
    ok(/^(1st|2nd|3rd|\d+th)/.test(t0.pos.trim()), `${tag}: the position is kept`);

    if (SHOT_DIR) {
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: path.join(SHOT_DIR, `stage-${kind.replace(' ', '')}-${w}x${h}${SHOT_TAG}.png`) });
    }

    await page.click('#projectTeamsBtn');
    await page.waitForFunction(() => !document.getElementById('teamBoard').classList.contains('is-fullscreen'));
    ok(true, `${tag}: exit leaves the stage`);
    eq(await page.$eval('#projectTeamsBtn', b => b.textContent), 'Project team board', `${tag}: the button is relabelled`);
    eq(page.__errs, [], `${tag}: no page errors`);
    await page.context().close();
  }
}

/* A change made while projected shows at once; the leader keeps its word. */
{
  const page = await open(FOUR, 1280, 720);
  await page.click('#projectTeamsBtn');
  await page.waitForSelector('#teamBoard.is-fullscreen');
  const lead = await page.$$eval('#teamTiles .team-tile', els => els.map(e => e.querySelector('.tile-lead').textContent));
  ok(lead.some(t => /Leading/.test(t)), 'live: the leader says Leading (a word, not colour)');
  await page.evaluate(() => { document.querySelector('[data-team-give="tm1"][data-delta="1"]').click(); });
  const totals = await page.$$eval('#teamTiles .tile-total', els => els.map(e => e.textContent));
  ok(totals.includes('13'), 'live: Falcons went 12 -> 13 on the projected board');
  eq(await page.$eval('#teamBoard', el => el.classList.contains('is-fullscreen')), true, 'live: still on stage after the redraw');
  await page.context().close();
}

/* A section that loses its teams leaves the stage. */
{
  const page = await open(FOUR, 1280, 720);
  await page.click('#projectTeamsBtn');
  await page.waitForSelector('#teamBoard.is-fullscreen');
  await answers(page);
  await page.evaluate(() => {
    ['tm4', 'tm3', 'tm2'].forEach(id => document.querySelector(`[data-remove-team="${id}"]`).click());
  });
  await page.waitForTimeout(200);
  eq(await page.$eval('#teamBoard', el => el.hidden), true, 'gone: one team left, the board is hidden');
  eq(await page.$eval('#teamBoard', el => el.classList.contains('is-fullscreen')), false, 'gone: and the stage is left');
  await page.context().close();
}

/* No teams: the button is not on the page at all. */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(URL_PAGE);
  await page.waitForTimeout(300);
  eq(await page.$eval('#projectTeamsBtn', b => b.offsetParent === null), true, 'none: no team board, no project button');
  await page.context().close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailed:\n  ' + fails.join('\n  ')); process.exit(1); }
