// smoke-store.mjs — 008's Class store and note-home line, driven in a real page.
//
//   node Tools/behavior-points-tracker/test/smoke-store.mjs
//
// store.js's own suite (smoke-store-core.mjs) holds the arithmetic; this one
// checks the page: a section with no rewards shows no store on the board and is
// stored as it was; adding a reward puts a balance and a Spend button on each
// card under "Names and points" and nowhere else; a spend takes points off the
// balance, never off the day's points, and is undone from the card's list; a
// spend past the balance is refused in words and stores nothing; the note-home
// line appears at the number, its two links carry no name and no score, and
// "Mark sent" clears it; archiving a day keeps every balance; the term CSV
// gains Spent and Balance; names are text, not markup; axe is clean with the
// dialog open; nothing overflows at 360 px. Every name here is invented.
import { serve, launch, prepPage, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 8980;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE_URL = BASE + '/Tools/008-behavior-points-tracker.html';
const KEY = 'behavior-points-tracker-sections';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ODD = 'Bo <b>Park</b>';
const row = (name, points) => ({ name, points, pos: Math.max(0, points), neg: 0, goal: null, notes: [] });
const SEED = {
  current: 'Period 3',
  sets: {
    'Period 3': {
      name: 'Period 3', namesText: ['Ann Lee', ODD, 'Cy Ode'].join('\n'),
      tags: [{ id: 't1', label: 'On Task', delta: 1, cat: 'effort' }],
      armedTagId: 'm+1', points: { 'Ann Lee': 3, [ODD]: 3 }, posCount: { 'Ann Lee': 3, [ODD]: 3 }, negCount: {}, log: [],
      history: [
        { date: 'Oct 14, 2026', iso: '2026-10-14', rows: [row('Ann Lee', 8), row(ODD, 2), row('Cy Ode', -1)] },
        { date: 'Oct 13, 2026', iso: '2026-10-13', rows: [row('Ann Lee', 4), row(ODD, 1)] },
      ],
      sortMode: 'name', displayMode: 'full', noteMode: false, goals: {}, idNames: {}, rosterName: '', boardLayout: 'sorted', seatingSectionId: ''
    }
  }
};

const server = await serve(PORT);
const browser = await launch();
console.log('Behavior & Points Tracker — class store');

async function open(width = 1300) {
  const page = await prepPage(browser, BASE, { width, height: 1000 });
  page.__errs = [];
  page.on('pageerror', e => page.__errs.push(String(e)));
  await answers(page);
  await page.clock.setFixedTime(new Date('2026-10-20T12:00:00-04:00'));
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, SEED]);
  await page.goto(PAGE_URL);
  await page.waitForSelector('#storeCard');
  await page.waitForTimeout(300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).sets['Period 3'], KEY);
const card = (page, name) => page.locator(`.student-card[data-name="${name.replace(/"/g, '\\"')}"]`);
const bal = (page, name) => card(page, name).locator('.s-bal').textContent();

{
  const page = await open();
  const before = await page.evaluate(k => localStorage.getItem(k), KEY);

  // ── no rewards: no store anywhere on the board ──
  eq(await page.$$eval('#studentGrid .s-bal, #studentGrid .s-spend, #studentGrid .s-note-home', e => e.length), 0, 'no rewards: nothing of the store on the board');
  ok(/No rewards yet/.test(await page.textContent('#rewardsEditor')), 'the store card invites a first reward');
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), before, 'opening a section with no store writes nothing');
  const plain = await stored(page);
  ok(!['rewards', 'spend', 'noteHomeAt', 'noteHome', 'storeCarry'].some(f => f in plain), 'and adds no field');

  // ── add two rewards ──
  await page.click('#addRewardBtn');
  await page.fill('#rewardsEditor .reward-row:nth-child(1) .reward-label', 'Pencil');
  await page.fill('#rewardsEditor .reward-row:nth-child(1) .reward-cost', '5');
  await page.click('#addRewardBtn');
  await page.fill('#rewardsEditor .reward-row:nth-child(2) .reward-label', 'Homework pass');
  await page.fill('#rewardsEditor .reward-row:nth-child(2) .reward-cost', '40');
  await page.dispatchEvent('#rewardsEditor .reward-row:nth-child(2) .reward-cost', 'change');
  let s = await stored(page);
  eq(s.rewards.map(r => [r.label, r.cost]), [['Pencil', 5], ['Homework pass', 40]], 'the rewards are stored');
  eq(await bal(page, 'Ann Lee'), 'balance 15', "Ann Lee's balance: 8 + 4 archived + 3 today");
  eq(await bal(page, 'Cy Ode'), 'balance 0', 'a student in the red shows 0');
  eq(await page.$$eval('#studentGrid .s-spend', e => e.length), 3, 'a Spend button on each card');

  // ── spend ──
  await card(page, 'Ann Lee').locator('.s-spend').click();
  ok(await page.$eval('#spendDialog', d => d.open), 'Spend opens the dialog');
  eq(await page.textContent('#spendTitle'), 'Spend points for Ann Lee', 'the dialog names the student');
  eq(await page.textContent('#spendBalance'), 'Balance: 15 points (15 earned, 0 spent).', 'and the balance');
  await page.click('#spendChoices [data-reward]:has-text("Pencil")');
  ok(!(await page.$eval('#spendDialog', d => d.open)), 'a spend closes the dialog');
  eq(await bal(page, 'Ann Lee'), 'balance 10', 'the balance drops by the cost');
  eq(await card(page, 'Ann Lee').locator('.s-points').textContent(), '+3', "today's points are not touched");
  s = await stored(page);
  eq(s.log.length, 0, 'the Spend button did not tap a point');
  eq(s.spend.map(e => [e.name, e.label, e.cost, e.iso]), [['Ann Lee', 'Pencil', 5, '2026-10-20']], 'the spend is stored with the day');
  ok(/Ann Lee spent 5 points on Pencil\. Balance now 10\./.test(await page.textContent('#msg')), 'the message says what happened');

  // ── refused past the balance ──
  await card(page, 'Ann Lee').locator('.s-spend').click();
  await page.click('#spendChoices [data-reward]:has-text("Homework pass")');
  ok(await page.$eval('#spendDialog', d => d.open), 'a refused spend leaves the dialog open');
  eq(await page.textContent('#spendRefused'), 'Not spent. Ann Lee has 10 points to spend; Homework pass costs 40 points.', 'and says why');
  ok(await page.isVisible('#spendRefused'), 'visibly');
  eq((await stored(page)).spend.length, 1, 'and stores nothing');
  const dialogScan = await a11yScan(page);
  eq(dialogScan.map ? dialogScan.map(v => v.id) : dialogScan, [], 'no serious axe violations with the dialog open');
  await page.click('#spendClose');

  // ── the odd name ──
  await card(page, ODD).locator('.s-spend').click();
  eq(await page.textContent('#spendTitle'), 'Spend points for ' + ODD, 'a name with markup is text in the dialog');
  await page.click('#spendChoices [data-reward]:has-text("Pencil")');
  eq(await page.$$eval('#spendLog b, #storeCard b', e => e.length), 0, '...and in the spend list');

  // ── undo ──
  eq(await page.$$eval('#spendLog .store-line', e => e.length), 2, 'the spend list shows both');
  await page.click('#spendLog [data-undo-spend] >> nth=1');
  eq(await bal(page, 'Ann Lee'), 'balance 15', 'undo gives the points back');
  eq((await stored(page)).spend.map(e => e.name), [ODD], 'only that spend is gone');

  // ── display modes: only "Names and points" shows the store ──
  for (const mode of ['positive', 'initials', 'total']) {
    await page.selectOption('#displayMode', mode);
    eq(await page.$$eval('#studentGrid .s-bal, #studentGrid .s-spend', e => e.length), 0, `"${mode}": no balance and no Spend on the board`);
  }
  await page.selectOption('#displayMode', 'full');

  // ── note home ──
  await page.fill('#noteHomeAt', '12');
  await page.dispatchEvent('#noteHomeAt', 'change');
  eq(await page.textContent('#noteHomeWrap .store-sub'), 'Reached 12 points: send a positive note home', 'the line');
  eq(await page.$$eval('#noteHomeWrap [data-mark-note]', b => b.map(x => x.dataset.markNote)), ['Ann Lee'], 'only Ann Lee (15 earned) has reached 12');
  const hrefs = await page.$$eval('#noteHomeWrap a', a => a.map(x => x.getAttribute('href')));
  eq(hrefs, ['085-parent-communication-templates.html', '042-certificate-award-maker.html'], 'the two links, with no name or score in them');
  eq(await card(page, 'Ann Lee').locator('.s-note-home').count(), 1, 'the card says note home');
  await page.click('#noteHomeWrap [data-mark-note="Ann Lee"]');
  eq((await stored(page)).noteHome, { 'Ann Lee': '2026-10-20' }, 'Mark sent is stored with the day');
  eq(await card(page, 'Ann Lee').locator('.s-note-home').count(), 0, 'and the card line goes');
  ok(/Notes home sent/.test(await page.textContent('#noteHomeWrap')), 'it is listed as sent');
  await page.selectOption('#displayMode', 'initials');
  eq(await page.$$eval('#studentGrid .s-note-home', e => e.length), 0, 'initials: no note-home line on the board');
  await page.selectOption('#displayMode', 'full');

  // ── term CSV ──
  await page.click('#termAll');
  const csv = (await downloadText(page, '#termCsvBtn', { what: 'the term CSV' })).replace(/^﻿/, '').trim().split('\r\n');
  eq(csv[0], 'Student,Days,Points,Positive taps,Negative taps,Target days met,Days with a target,Spent (to date),Balance (now)', 'the CSV gains Spent and Balance');
  ok(csv.includes('Ann Lee,2,12,12,0,0,0,0,15'), "Ann Lee's line");

  // ── archive keeps the balance ──
  await page.click('#archiveBtn');
  await page.waitForTimeout(200);
  eq(await bal(page, 'Ann Lee'), 'balance 15', 'archiving a day keeps every balance');
  eq(await card(page, 'Ann Lee').locator('.s-points').textContent(), '0', "while today's points go back to 0");

  eq(page.__errs, [], 'no page errors');
  const scan = await a11yScan(page);
  eq(scan.map ? scan.map(v => v.id) : scan, [], 'no serious axe violations');
  await page.context().close();
}

/* 360 px: the store card and a card with a Spend button stay inside the screen */
{
  const page = await open(360);
  await page.click('#addRewardBtn');
  const over = await page.evaluate(() => {
    const c = document.getElementById('storeCard');
    return { card: c.scrollWidth - c.clientWidth, doc: document.documentElement.scrollWidth - window.innerWidth };
  });
  ok(over.card <= 1, 'the store card has no sideways overflow at 360 px (' + over.card + ')');
  ok(over.doc <= 1, 'the page has no sideways overflow at 360 px (' + over.doc + ')');
  eq(page.__errs, [], 'no page errors at 360 px');
  await page.context().close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
