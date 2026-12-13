// smoke-projector.mjs — 062's question card with every built-in on it (H10, v784;
// the 28 drawn skill questions since v818).
//
//   node Tools/geography-bee-quiz-generator/test/smoke-projector.mjs   (port 9232)
//
// At 1280x720, 1920x1080 and 1024x768 every one of the 288 built-ins is put on
// the card in multiple choice with the answer revealed, and what is measured is
// the page as laid out: no text under 24px, no text outside its box or the
// card, no block of the card over another, and at the two 16:9 sizes the card
// is no taller than the screen. The same at 360px wide, where the
// page must not scroll sideways on any of its three tabs. Then the civics and
// economics quizzes on paper: nothing wider than the sheet. The new categories
// are also taken through the filter, the add form and a pasted import.
// Present (AI-319): the card alone on the screen at the three projector sizes,
// every built-in with no scroll and nothing under 24px, axe-clean, driven by
// Tab and Enter, the arrows, Page Up/Down and R, left by the Leave button, by
// leaving fullscreen and (refused fullscreen) by Esc; 360px does not scroll.
// Run it under FONTCONFIG_FILE as well to measure with DejaVu Sans.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9232;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/062-geography-bee-quiz-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

/** Walk the whole unfiltered bank on the card and measure each question. */
function walkCard({ minPx, oneScreen, noScroll }) {
  const card = document.querySelector('.display-card');
  const bad = [];
  const next = document.getElementById('nextBtn');
  const reveal = document.getElementById('revealBtn');
  const total = window.__gbqTestHooks.filteredQuestions().length;
  const box = el => el.getBoundingClientRect();
  const textRects = el => {
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) out.push({ r, parent: n.parentElement });
    }
    return out;
  };
  const outside = (r, b) => r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1;
  return (async () => {
    let seen = 0;
    for (let i = 0; i < total; i++) {
      const item = window.__gbqTestHooks.filteredQuestions()[i];
      const label = item.id;
      if (item.map) {
        const until = Date.now() + 15000;
        let img;
        while (!((img = card.querySelector('#displayMap img')) && img.complete && img.naturalWidth)) {
          if (Date.now() > until) { bad.push(label + ': no map drawn'); break; }
          await new Promise(r => setTimeout(r, 10));
        }
        if (img && outside(box(img), box(card))) bad.push(label + ': the map leaves the card');
      }
      if (item.scene) {
        const until = Date.now() + 15000;
        while (!card.querySelector('#displayMap svg')) {
          if (Date.now() > until) { bad.push(label + ': no map drawn'); break; }
          await new Promise(r => setTimeout(r, 10));
        }
      }
      reveal.click();
      if (noScroll) {
        // Present draws a drawn map again, smaller, when the card runs over; wait for it
        const until = Date.now() + 15000;
        while (card.getAttribute('data-fit') === 'pending' && Date.now() < until) await new Promise(r => setTimeout(r, 10));
      }
      if (document.getElementById('displayQ').textContent !== item.q) bad.push(label + ': the card shows another question');
      const cb = box(card);
      if (oneScreen && cb.height > window.innerHeight + 0.5) bad.push(label + ': the card is ' + Math.round(cb.height) + 'px, taller than the screen');
      if (noScroll && card.scrollHeight > card.clientHeight + 1) bad.push(label + ': the card scrolls (' + card.scrollHeight + 'px in ' + card.clientHeight + ')');
      if (noScroll) for (const el of card.querySelectorAll('#displayNum, #displayCat, #displayQ, #displayMap, .mc-opt, #displayA, .display-nav')) {
        if (el.getClientRects().length && outside(box(el), cb)) bad.push(label + ': ' + (el.id || el.className) + ' leaves the screen');
      }
      for (const t of textRects(card)) {
        if (t.parent.closest('button')) continue;
        // A drawn map's lettering is smaller on a phone; smoke-skills.mjs holds it.
        if (t.parent.closest('svg') && window.innerWidth < 900) continue;
        const size = parseFloat(getComputedStyle(t.parent).fontSize);
        if (size < minPx) bad.push(label + ': ' + size + 'px text "' + t.parent.textContent.slice(0, 30) + '"');
        if (outside(t.r, cb)) bad.push(label + ': text leaves the card: ' + t.parent.textContent.slice(0, 40));
        const holder = t.parent.closest('.mc-opt, .display-cat, .display-q, .display-a, .display-num');
        if (holder && outside(t.r, box(holder))) bad.push(label + ': text leaves ' + holder.className);
      }
      const blocks = [...card.querySelectorAll('#displayNum, #displayCat, #displayQ, #displayMap, .mc-opt, #displayA, .display-nav button')]
        .filter(el => el.getClientRects().length);
      for (let a = 0; a < blocks.length; a++) {
        for (let b = a + 1; b < blocks.length; b++) {
          const x = box(blocks[a]), y = box(blocks[b]);
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) {
            bad.push(label + ': ' + (blocks[a].id || blocks[a].className) + ' overlaps ' + (blocks[b].id || blocks[b].className));
          }
        }
      }
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push(label + ': the page scrolls sideways');
      seen++;
      next.click();
    }
    return { seen, bad: bad.slice(0, 8), count: bad.length };
  })();
}

const errs = [];
for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.selectOption('#formatSelect', 'mc');
  await page.evaluate(() => window.__gbqTestHooks.mapModule());
  await page.click('#applyFilterBtn');
  await settle(page, 300);
  const walk = await page.evaluate(walkCard, { minPx: 24, oneScreen: width >= 1280 });
  eq([walk.seen, walk.count], [288, 0], `${width}x${height}: all 288 built-ins fit the card at 24px or more ${JSON.stringify(walk.bad)}`);
  for (const stage of ['display', 'sheet', 'bank']) {
    await page.click(`.tab-btn[data-stage="${stage}"]`);
    if (stage === 'sheet') await page.click('#buildSheetBtn');
    await settle(page, 200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `${width}px: the ${stage} tab does not scroll sideways (${over}px over)`);
  }
  const rows = await page.evaluate(() => {
    const list = document.getElementById('bankList');
    return [list.children.length, [...list.children].filter(r => r.scrollWidth > r.clientWidth + 1).length];
  });
  eq(rows, [288, 0], `${width}px: all 288 bank rows hold their text`);
  errs.push(...page.__errs, ...page.__blocked);
  await page.context().close();
}

/* ── Present (AI-319, Devon 2026-12-12) ──────────────────────────────────── */
/* The card alone on the projector: every built-in, answer revealed, at the
   three projector sizes: text 24px or more, nothing outside its box or the
   screen, no block over another, and the card the screen with no scroll.
   Then the keys: Next, Reveal and Prev reached by Tab and pressed by Enter;
   Right / Page Down, Left / Page Up and R; Esc and the Leave button leave. */
for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.selectOption('#formatSelect', 'mc');
  await page.evaluate(() => window.__gbqTestHooks.mapModule());
  await page.click('#applyFilterBtn');
  await settle(page, 300);
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort());
  await page.click('#presentBtn');
  await settle(page, 400);
  const fill = await page.evaluate(() => {
    const r = document.querySelector('.display-card').getBoundingClientRect();
    return [window.__gbqTestHooks.presenting(), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
  });
  eq(fill, [true, 0, 0, width, height], `${width}x${height}: Present puts the card on the whole screen`);
  eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'nextBtn', `${width}x${height}: and focus on Next`);
  const walk = await page.evaluate(walkCard, { minPx: 24, oneScreen: true, noScroll: true });
  eq([walk.seen, walk.count], [288, 0], `${width}x${height}: in Present all 288 built-ins fit the screen at 24px or more, no scroll ${JSON.stringify(walk.bad)}`);
  const scan = await a11yScan(page);
  eq(scan.map(v => v.id), [], `${width}x${height}: Present is clean under axe`);

  // keys
  const num = () => page.textContent('#displayNum');
  const shown = () => page.evaluate(() => document.getElementById('displayA').classList.contains('shown'));
  eq(await num(), 'Question 1 of 288', `${width}x${height}: the walk came round to question 1`);
  await page.keyboard.press('Enter');   // focus is on Next
  eq(await num(), 'Question 2 of 288', `${width}x${height}: Enter on the focused Next moves on`);
  await page.keyboard.press('Shift+Tab');
  eq(await page.evaluate(() => document.activeElement.id), 'revealBtn', `${width}x${height}: Shift+Tab reaches Reveal`);
  await page.keyboard.press('Enter');
  ok(await shown(), `${width}x${height}: Enter on Reveal shows the answer`);
  await page.keyboard.press('Shift+Tab');
  eq(await page.evaluate(() => document.activeElement.id), 'prevBtn', `${width}x${height}: and Prev is a Tab away too`);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('ArrowRight');
  eq(await num(), 'Question 3 of 288', `${width}x${height}: Right arrow is Next`);
  await page.keyboard.press('PageDown');
  eq(await num(), 'Question 4 of 288', `${width}x${height}: Page Down (a clicker) is Next`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('PageUp');
  eq(await num(), 'Question 2 of 288', `${width}x${height}: Left arrow and Page Up are Prev`);
  await page.keyboard.press('r');
  ok(await shown(), `${width}x${height}: R reveals`);
  await page.click('#presentExitBtn');
  await settle(page, 300);
  eq(await page.evaluate(() => [window.__gbqTestHooks.presenting(), !!document.fullscreenElement, document.activeElement.id]), [false, false, 'presentBtn'],
    `${width}x${height}: the Leave button leaves, focus back on Present`);
  await page.keyboard.press('ArrowRight');
  eq(await num(), 'Question 2 of 288', `${width}x${height}: off stage the arrows do nothing (the page scrolls as before)`);
  await page.keyboard.press('f');
  await settle(page, 300);
  ok(await page.evaluate(() => window.__gbqTestHooks.presenting()), `${width}x${height}: F enters Present`);
  await page.keyboard.press('Escape');
  await settle(page, 300);
  if (await page.evaluate(() => window.__gbqTestHooks.presenting())) {
    // headless Chromium leaves real fullscreen's Escape to its own UI; the page cannot see it
    await page.evaluate(() => document.exitFullscreen());
    await settle(page, 300);
  }
  ok(!(await page.evaluate(() => window.__gbqTestHooks.presenting())), `${width}x${height}: leaving real fullscreen leaves Present`);
  // a browser that refuses fullscreen: the fixed fallback, where Escape is the page's
  await page.evaluate(() => { Element.prototype.requestFullscreen = function () { return Promise.reject(new Error('refused for the test')); }; });
  await page.click('#presentBtn');
  await settle(page, 300);
  eq(await page.evaluate(() => { const c = document.querySelector('.display-card'); const r = c.getBoundingClientRect(); return [c.classList.contains('stage-fallback'), Math.round(r.width), Math.round(r.height), c.scrollHeight <= c.clientHeight + 1]; }),
    [true, width, height, true], `${width}x${height}: refused fullscreen, Present still fills the screen with no scroll`);
  await page.keyboard.press('Escape');
  await settle(page, 200);
  ok(!(await page.evaluate(() => window.__gbqTestHooks.presenting())), `${width}x${height}: Esc leaves the fallback`);
  eq(await page.evaluate(() => Object.keys(localStorage).sort()), keysBefore, `${width}x${height}: Present stores nothing new`);
  errs.push(...page.__errs, ...page.__blocked);
  await page.context().close();
}
/* At 360 px the Present button does not push the page sideways (the tabs walk above holds the rest). */
{
  const page = await prepPage(browser, BASE, { width: 360, height: 740 });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 200);
  ok(await page.isVisible('#presentBtn'), '360px: the Present button is on the page');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `360px: the page does not scroll sideways (${over}px over)`);
  await page.click('#presentBtn');
  await settle(page, 300);
  const o2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(o2 <= 0, `360px: nor in Present (${o2}px over)`);
  errs.push(...page.__errs, ...page.__blocked);
  await page.context().close();
}

/* ── the two categories: filter, add, import, paper ─────────────────────── */
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);
for (const [cat, label, first] of [['civics', 'Civics · North America', 'How many amendments are in the Bill of Rights?'], ['economics', 'Economics', 'What is scarcity?']]) {
  await page.selectOption('#categoryFilter', cat);
  await page.click('#applyFilterBtn');
  eq([await page.textContent('#displayNum'), await page.textContent('#displayCat'), await page.textContent('#displayQ')], ['Question 1 of 30', label, first], `the ${cat} filter gives its thirty`);
  const scan = await a11yScan(page);
  eq(scan.map(v => v.id), [], `${cat} on the card is clean under axe`);

  await page.click('.tab-btn[data-stage="sheet"]');
  await page.fill('#sheetCount', '30');
  for (const format of ['mc', 'short']) {
    await page.selectOption('#formatSelect', format);
    await page.click('#buildSheetBtn');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: 720, height: 960 }); // Letter, half-inch margins
    const paper = await page.evaluate(() => {
      const bad = [];
      for (const sheet of document.querySelectorAll('#printArea .sheet-page')) {
        const b = sheet.getBoundingClientRect();
        for (const el of sheet.querySelectorAll('h2, p, .problem, .mc-print-opt, li')) {
          const r = el.getBoundingClientRect();
          if (r.left < b.left - 1 || r.right > b.right + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.slice(0, 40));
        }
      }
      return [document.querySelectorAll('#sheetProblems .problem').length, bad];
    });
    eq(paper, [30, []], `the printed ${cat} quiz (${format}) holds all thirty inside the sheet`);
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await page.click('.tab-btn[data-stage="display"]');
}

await page.click('.tab-btn[data-stage="bank"]');
await page.selectOption('#newCategory', 'civics');
await page.fill('#newQ', 'Made-up civics question?');
await page.fill('#newA', 'Made-up answer');
await page.click('#addQBtn');
await page.fill('#bulkInput', 'Made-up one? | Yes | civics\nMade-up two? | No | Economics\nMade-up three? | Maybe | econ');
await page.click('#bulkImportBtn');
eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gbq_custom_v1')).map(c => [c.category, c.a])),
  [['civics', 'Made-up answer'], ['civics', 'Yes'], ['economics', 'No'], ['economics', 'Maybe']], 'a teacher can add and paste civics and economics questions');
errs.push(...page.__errs, ...page.__blocked);
eq(errs, [], 'no page errors and nothing left the site');

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
