// smoke-maths-answers.mjs: a wrong sign, comparison or decimal point is never accepted (AI-476).
//
//   node Tools/escape-room-builder/test/smoke-maths-answers.mjs
//
// Real pages, not the module alone:
//   1. The student page (lock.html) opened on a link in the OLD form (a whole room in `r`, the answers
//      as plain strings, which is how every printed code and link made before this change carries them).
//      A wrong sign, comparison or decimal point is refused, never called "close"; the same value typed
//      another ordinary way is accepted. An old room stays solvable.
//   2. 019's teacher test run gives the same verdicts as the student page for the same typing.
//   3. What the builder puts in the link: "(5, -9)" and "1,000" travel as one answer each, a word list
//      still splits, a digit lock still splits on every comma.
//   4. The page does not scroll sideways at 360 px, and the teacher's help text stays inside its box at
//      1280x720, 1920x1080 and 1024x768 (the suite is run under both fonts).
// Screenshots go to ~/projects/AI_Tools-IMPROVEMENT-SHOTS/AI-476/ when SHOTS=1.
// Exits 1 on any failure. Every name is invented.

import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11150;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/019-escape-room-builder.html';
const KEY = 'escape-room-builder:rooms';
const SHOTS = process.env.SHOTS === '1' ? path.join(os.homedir(), 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-476') : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

/* What a line of the table asks: the station's accepted answers (as an old link carries them), what is typed,
   whether it is right. The sentence says what a teacher means. */
const ROWS = [
  [['-6'], '6', false, 'the sign is part of the answer'],
  [['-6'], '-6', true, 'the answer itself'],
  [['-6'], '−6', true, 'a phone keyboard’s minus sign'],
  [['-6'], '– 6', true, 'an en dash and a space'],
  [['x = -6'], 'x = 6', false, 'x = 6 is not x = -6'],
  [['x = -6'], 'X=−6', true, 'capital X, no spaces, a real minus'],
  [['x = -6'], '-6', true, 'the leading x = may be left off'],
  [['x < 7'], 'x > 7', false, 'a comparison is part of the answer'],
  [['x < 7'], 'x >= 7', false, '>= is not <'],
  [['x < 7'], '7 > x', true, '7 > x says x < 7'],
  [['x <= 7'], 'x ≤ 7', true, 'the real sign'],
  [['x <= 7'], 'x =< 7', true, '=< typed backwards'],
  [['3.14'], '314', false, 'a decimal point is part of the answer'],
  [['3.14'], '3,14', false, 'a comma is not a point'],
  [['0.5'], '.5', true, '.5 is 0.5'],
  [['3.5'], '3.50', true, 'a trailing zero'],
  [['1,000'], '1000', true, 'a thousands comma'],
  [['1,000'], '1,000', true, 'typed with it'],
  [['15'], '1,5', false, '1,5 is not 15'],
  [['(5, -9)'], '(5,-9)', true, 'spaces in a point'],
  [['(5, -9)'], '(5, 9)', false, 'a wrong sign inside a point'],
  [['x^2'], 'x²', true, 'a raised 2'],
  [['x^2'], 'x2', true, 'x2 for x squared'],
  [['x^2'], '2x', false, '2x is not x squared'],
  [['3x'], 'x*3', true, 'a product in the other order'],
  [['$4.50'], '4.5', true, 'the dollar sign may be left off'],
  [['12%'], '21%', false, 'another number'],
  [['1/2'], '0.5', false, '1/2 is 1/2 unless the teacher lists 0.5'],
  [['1/2', '0.5'], '0.5', true, 'and is when the teacher lists it'],
  [['a keyboard'], ' A Keyboard! ', true, 'a word answer is as forgiving as ever'],
  [['well-known'], 'well known', true, 'a hyphen in words'],
];

/* ── 1. the student page, on an old-form link ─────────────────────────── */
console.log('Escape Room — maths answers, the student page');
const lock = await prepPage(browser, BASE, { width: 420, height: 900 });
const text = () => lock.textContent('#card');
for (const [answers, typed, want, why] of ROWS) {
  const old = { id: 'oldmath001', title: 'Old Maths Room', stations: [
    { clue: 'What is it?', answers, hint: '', next: null },
    { clue: 'Second.', answers: ['two'], hint: '', next: null },
  ] };
  const url = new URL(BASE + '/Tools/escape-room-builder/lock.html');
  url.searchParams.set('r', Buffer.from(encodeURIComponent(JSON.stringify(old)).replace(/%([0-9A-F]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))), 'binary').toString('base64'));
  url.searchParams.set('s', '0');
  await lock.goto(url.href, { waitUntil: 'load' });
  await lock.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await lock.goto(url.href, { waitUntil: 'load' });
  await settle(lock, 120);
  await lock.fill('#answerInput', typed);
  await lock.click('#answerForm button[type="submit"]');
  await settle(lock, 700);
  const t = await text();
  if (want) ok(/clue is waiting at Station 2|Correct/.test(t), `old link, answers ${JSON.stringify(answers)}, typed ${JSON.stringify(typed)} is accepted: ${why}`);
  else {
    ok(/Not quite/.test(t) && !/Correct/.test(t), `old link, answers ${JSON.stringify(answers)}, typed ${JSON.stringify(typed)} is refused: ${why}`);
    ok(!/So close/.test(t), `and it is not called close (it would give the sign away): ${JSON.stringify(typed)}`);
  }
}

/* ── 2. the teacher's test run says the same ───────────────────────────── */
console.log('Escape Room — maths answers, the teacher test run and the builder');
const page = await prepPage(browser, BASE, { width: 1400, height: 1100 });
page.on('dialog', d => d.accept());
const station = (o) => Object.assign({
  clue: '', answers: '', hint: '', next: null, image: '', type: 'text', hintCost: 0, awardLetter: '',
  cipherPlain: '', cipherShift: 0, maxAttempts: 0, numericTolerance: null,
}, o);
const ROOM = {
  name: 'Signs Room', roomId: 'signsroom01', cardsPerPage: '4', ecLevel: 'Q', showNumber: true,
  randomizeStart: false, countdownEnabled: false, countdownMinutes: 20, storyIntro: '', packetCardsPerPage: '2',
  stations: [
    station({ clue: 'Solve x + 9 = 3.', answers: 'x = -6' }),
    station({ clue: 'Name the point.', answers: '(5, -9), (2, 3)' }),
    station({ clue: 'How many in a kilo-thing?', answers: '1,000, 1000 grams' }),
    station({ clue: 'Say it in words.', answers: 'Amun, Ammon' }),
    station({ clue: 'Code.', answers: '12,34', type: 'digits' }),
  ],
};
await page.goto(URL_PAGE, { waitUntil: 'load' });
await settle(page, 200);
await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ current: v.name, sets: { [v.name]: v } })), [KEY, ROOM]);
await page.goto(URL_PAGE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__escapeImagesSettled === true, null, { timeout: 8000 });
await settle(page, 400);

const link = await page.inputValue('#playerLink');
const room = JSON.parse(decodeURIComponent(escape(Buffer.from(decodeURIComponent(new URL(link).searchParams.get('r')), 'base64').toString('binary'))));
eq(room.stations[0].answers, ['x = -6'], 'the link carries x = -6 whole');
eq(room.stations[1].answers, ['(5, -9)', '(2, 3)'], 'a comma inside brackets does not split a point; the list still splits between them');
eq(room.stations[2].answers, ['1,000', '1000 grams'], '1,000 is one answer');
eq(room.stations[3].answers, ['Amun', 'Ammon'], 'a word list splits as before');
eq(room.stations[4].answers, ['12', '34'], 'a digit lock splits on every comma, as before');

await page.click('#testRunBtn');
await settle(page, 250);
const tr = async (typed) => {
  await page.fill('#trAnswer', typed);
  await page.click('#trCheck');
  await settle(page, 150);
  return page.textContent('#trFeedback');
};
ok(/Not quite/.test(await tr('x = 6')), 'test run: x = 6 is refused for x = -6');
ok(!/So close/.test(await page.textContent('#trFeedback')), 'and is not called close');
ok(/Correct/.test(await tr('x=−6')), 'test run: x=−6 is accepted');
if (SHOTS) {
  await page.screenshot({ path: path.join(SHOTS, 'after-test-run-1280x720.png') });
}

/* ── 3. 360 px: no sideways scroll; help text inside its box ───────────── */
const noSide = async (p, label) => eq(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${label}: the page does not scroll sideways at 360 px`);
const narrow = await prepPage(browser, BASE, { width: 360, height: 780 });
await narrow.goto(BASE + '/Tools/escape-room-builder/lock.html?r=' + encodeURIComponent(link.split('r=')[1].split('&')[0].replace(/%3D/g, '=')) + '&s=0', { waitUntil: 'load' });
await settle(narrow, 300);
await noSide(narrow, 'the student page');
await narrow.fill('#answerInput', 'x = 6');
await narrow.click('#answerForm button[type="submit"]');
await settle(narrow, 500);
await noSide(narrow, 'the student page after a wrong answer');
if (SHOTS) await narrow.screenshot({ path: path.join(SHOTS, 'after-student-360-wrong-sign.png') });
await narrow.goto(URL_PAGE, { waitUntil: 'load' });
await settle(narrow, 400);
await noSide(narrow, 'the builder');

for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const p = await prepPage(browser, BASE, { width: w, height: h });
  await p.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(p, 400);
  const fit = await p.evaluate(() => {
    const el = [...document.querySelectorAll('.hint')].find(e => /Maths answers are judged/.test(e.textContent));
    if (!el) return { found: false };
    const r = el.getBoundingClientRect(), par = el.parentElement.getBoundingClientRect();
    return { found: true, over: el.scrollWidth > el.clientWidth + 1, left: r.left >= par.left - 1, right: r.right <= par.right + 1, w: r.width };
  });
  ok(fit.found && !fit.over && fit.left && fit.right, `${w}x${h}: the teacher's help text sits inside its box ${JSON.stringify(fit)}`);
  if (SHOTS && w === 1920) {
    await p.evaluate(() => { const el = [...document.querySelectorAll('.hint')].find(e => /Maths answers are judged/.test(e.textContent)); el.scrollIntoView({ block: 'center' }); });
    await settle(p, 200);
    await p.screenshot({ path: path.join(SHOTS, 'after-help-text-1920x1080.png') });
  }
  await p.close();
}

for (const [name, p] of [['lock', lock], ['builder', page], ['narrow', narrow]]) {
  eq(p.__errs.length, 0, `no page/console errors (${name}): ` + JSON.stringify(p.__errs.slice(0, 3)));
  eq(p.__blocked.length, 0, `nothing left the site (${name}): ` + JSON.stringify(p.__blocked.slice(0, 3)));
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
