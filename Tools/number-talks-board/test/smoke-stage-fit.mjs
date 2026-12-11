// smoke-stage-fit.mjs — 024: every prompt fits the fullscreen stage (AI-281).
//
//   node Tools/number-talks-board/test/smoke-stage-fit.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node …   (as CI renders it)
//
// Wordy prompts overflowed #stage in both directions and lay over Exit and the
// turn-and-talk timer. This loops EVERY built-in prompt (the page's nine
// categories and nt-grade68.js), with its teaching note, plus long typed
// strings, in real fullscreen at three projector sizes, and measures the
// painted text against the controls.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9372;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/024-number-talks-board.html';
const SIZES = [[1920, 1080], [1280, 720], [1024, 768]];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};

/* The bank, read from the sources the page loads. */
const html = fs.readFileSync(new URL('../../024-number-talks-board.html', import.meta.url), 'utf8');
const block = /var PROMPTS = (\{[\s\S]*?\n {2}\});/.exec(html);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../nt-grade68.js', import.meta.url), 'utf8'), ctx);
const own = vm.runInContext('(' + block[1] + ')', ctx);
const builtIns = [...Object.values(own), ...Object.values(ctx.NtGrade68.PROMPTS)].flat()
  .map(p => ({ lines: [...p.exprs], note: p.note || '' }));

const typed = [
  '1000 - 998\n1000 - 888\n1000 - 777\n1000 - 666',
  '1000000 − 999998\n1000000 − 888887\n1000000 − 777776\n1000000 − 666665',
  '1 000 000 − 999 998\n1 000 000 − 888 887\n1 000 000 − 777 776\n1 000 000 − 666 665',
  '348 × 25 + 52 × 25\n3/4 × 2/3 + 1/2\n0.25 × 48 ÷ 6\n125 × 8 − 36 ÷ 4',
  'A train leaves at 3:40 and travels 150 miles at 60 miles per hour. What time does it arrive?',
  'A jacket costs $80. It is marked down 25%, then 8% tax is added at the register. What do you pay?\nThe same jacket has the tax added first, then the discount. What do you pay now?\nWhy do the two orders agree?\nWould they agree with a $5 coupon instead of 25% off?',
  '123456789012345678901234567890 + 1',
].map(s => ({ lines: s.split('\n'), note: '' }));

const measure = () => {
  const area = document.getElementById('stageArea');
  const stage = document.getElementById('stage');
  const lines = [...stage.querySelectorAll('.expr-line')];
  const textRects = [];
  for (const el of stage.querySelectorAll('.expr-line, .stage-caption')) {
    const range = document.createRange();
    range.selectNodeContents(el);
    textRects.push(...range.getClientRects());
  }
  const controls = ['exitFullscreenBtn', 'timerLabel', 'timerTime', 'timerStartBtn']
    .map(id => document.getElementById(id))
    .concat([...document.querySelectorAll('#timerRow .timer-len')])
    .concat(['metaRow', 'teachingNote', 'revealRow'].map(id => document.getElementById(id)))
    .filter(el => el.getClientRects().length);
  const hits = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const box = stage.getBoundingClientRect();
  return {
    fullscreen: area.classList.contains('is-fullscreen'),
    covered: controls.filter(c => { const r = c.getBoundingClientRect(); return textRects.some(t => hits(t, r)); }).map(c => c.id || c.textContent),
    unclickable: ['exitFullscreenBtn', 'timerTime', 'timerStartBtn'].filter(id => {
      const el = document.getElementById(id), r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !(hit === el || el.contains(hit));
    }),
    outside: textRects.filter(t => t.left < box.left - 1 || t.right > box.right + 1 || t.top < box.top - 1 || t.bottom > box.bottom + 1).length,
    areaScrolls: area.scrollHeight > area.clientHeight + 1 || area.scrollWidth > area.clientWidth + 1,
    count: lines.length,
    font: Math.min(...lines.map(l => parseFloat(getComputedStyle(l).fontSize))),
  };
};

async function put(page, p) {
  await page.evaluate(async p => {
    document.getElementById('customInput').value = p.lines.join('\n');
    document.getElementById('customNoteInput').value = p.note;
    document.getElementById('useCustomBtn').click();
    if (p.lines.length > 1) document.getElementById('revealAllBtn').click();
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, p);
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)));
}

function check(r, p, where) {
  const bad = [];
  if (!r.fullscreen) bad.push('not fullscreen');
  if (r.count !== p.lines.length) bad.push(`${r.count} of ${p.lines.length} lines`);
  if (r.covered.length) bad.push('text covers ' + r.covered.join(', '));
  if (r.unclickable.length) bad.push('cannot click ' + r.unclickable.join(', '));
  if (r.outside) bad.push(r.outside + ' text boxes outside the stage');
  if (r.areaScrolls) bad.push('stage area scrolls');
  if (!(r.font >= 24)) bad.push('font ' + r.font);
  ok(!bad.length, `${where} "${p.lines[0].slice(0, 40)}": ${bad.join('; ')}`);
}

const server = await serve(PORT);
const browser = await launch();
console.log('Number Talks — every prompt fits the fullscreen stage (AI-281)');
ok(builtIns.length >= 96, `read the whole bank (${builtIns.length} prompts)`);

for (const [width, height] of SIZES) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  const where = `${width}x${height}`;
  for (const p of builtIns.concat(typed)) {
    await put(page, p);
    check(await page.evaluate(measure), p, where);
  }

  /* A short prompt is not shrunk, and leaving fullscreen drops the fitting. */
  await put(page, { lines: ['27 x 4'], note: '' });
  const big = (await page.evaluate(measure)).font;
  ok(big >= 51, `${where} a short prompt stays large (${big}px)`);
  await put(page, typed[5]);
  await page.click('#exitFullscreenBtn');
  await settle(page, 300);
  ok(await page.evaluate(() => [...document.querySelectorAll('#stage .expr-line')].every(l => !l.style.fontSize)),
    `${where} no fitted size is left behind off stage`);
  /* …and a prompt already on the board is fitted on the way in. */
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  check(await page.evaluate(measure), typed[5], `${where} entering with it up`);
  await page.close();
}

/* The window can shrink under a prompt that is already fitted. A real
   fullscreen window cannot be resized from here, so this refuses fullscreen
   and runs on stage.js's fixed overlay, which is also checked this way. */
{
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no')); });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  await put(page, typed[2]);
  await page.setViewportSize({ width: 1024, height: 768 });
  await settle(page, 300);
  check(await page.evaluate(measure), typed[2], 'after a resize');
  await page.close();
}

{
  const page = await prepPage(browser, BASE, { width: 360, height: 740 });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  for (const p of [typed[5], typed[6]]) {
    await put(page, p);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(wide <= 0, `360px no sideways scroll with "${p.lines[0].slice(0, 30)}" (${wide}px over)`);
  }
  await page.close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
