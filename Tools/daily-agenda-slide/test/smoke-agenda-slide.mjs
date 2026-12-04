// smoke-agenda-slide.mjs — 107 Daily Agenda in a real browser (G28, AI-145).
//
//   node Tools/daily-agenda-slide/test/smoke-agenda-slide.mjs   (npm run test:agenda-slide; port 8870)
//
// The spec's "Done when", in its words: a day saves and reloads; Copy yesterday's copies the fields but not
// the ticks; Project shows large type (at least 36 px for the objective at 1280x720) and Space ticks the next
// item; the print is one page with no clipped box; a11y clean. And beyond them: the slide's items tick by a
// tap; Backspace takes the last tick off; the date stepper skips the weekend; eight items is the most; a full
// day (every field at its cap) still prints on one page, and the preview says one; markup typed in is text;
// light and dark are both axe clean; reduced motion has no transition; nothing offsite is asked for.
// The clock is pinned to Friday 2026-12-04, 10:00 local, so "today" and "yesterday" are fixed.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8870;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/107-daily-agenda.html';
const KEY = 'daily-agenda';
const FRIDAY = '2026-12-04', MONDAY = '2026-12-07';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

async function open(browser, { width = 1280, height = 720, dark = false, seed = null, reducedMotion } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  if (reducedMotion) await page.emulateMedia({ reducedMotion });
  await page.clock.setFixedTime(new Date(2026, 11, 4, 10, 0, 0));
  await page.addInitScript(([dark, seed, key]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed) localStorage.setItem(key, JSON.stringify(seed));
  }, [dark, seed, KEY]);
  page.on('dialog', d => d.accept());
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const slideItems = page => page.$$eval('#sList button', bs => bs.map(b => ({ t: b.querySelector('.s-text').textContent, on: b.getAttribute('aria-pressed') === 'true' })));

const server = await serve(PORT);
const browser = await launch();
try {
  /* ── a day saves and reloads ── */
  {
    const page = await open(browser);
    eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
    eq(await page.inputValue('#dateInput'), FRIDAY, 'it opens on today');
    ok(/Friday, December 4, 2026 \(today\)/.test(await page.textContent('#dayLine')), 'the day is named in full');
    eq(await stored(page), null, 'an untouched page saves nothing');
    await page.fill('#className', 'Period 3');
    await page.fill('#doNow', 'List two things you remember about the map.');
    await page.fill('#objective', 'I can explain two causes of the fall of Rome.');
    await page.fill('#standard', 'SS.7.2');
    await page.fill('#items input[data-i="0"][data-f="t"]', 'Do Now');
    await page.fill('#items input[data-i="0"][data-f="min"]', '5');
    for (const [i, t, m] of [[1, 'Notes on causes', '20'], [2, 'Partner talk <b>loud</b>', ''], [3, 'Exit ticket', '5']]) {
      await page.click('#addItemBtn');
      await page.fill(`#items input[data-i="${i}"][data-f="t"]`, t);
      if (m) await page.fill(`#items input[data-i="${i}"][data-f="min"]`, m);
    }
    await page.fill('#materials', 'Chapter 4 handout');
    await page.fill('#homework', 'Read pages 40 to 44.');
    eq(await page.textContent('#itemTotal'), 'Minutes given: 30.', 'the minutes are added up');
    const s = await stored(page);
    eq([s.v, s.data.current, s.data.defaults.className, Object.keys(s.data.days)], [1, FRIDAY, 'Period 3', [FRIDAY]], "stored through Store's envelope, one day");
    eq(s.data.days[FRIDAY].agenda, [{ t: 'Do Now', min: 5 }, { t: 'Notes on causes', min: 20 }, { t: 'Partner talk <b>loud</b>' }, { t: 'Exit ticket', min: 5 }], 'the agenda is stored as typed');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq([await page.inputValue('#doNow'), await page.inputValue('#objective'), await page.inputValue('#homework'), await page.inputValue('#className')],
      ['List two things you remember about the map.', 'I can explain two causes of the fall of Rome.', 'Read pages 40 to 44.', 'Period 3'], 'after a reload the fields are back');
    eq(await page.$$eval('#items input[data-f="t"]', xs => xs.map(x => x.value)), ['Do Now', 'Notes on causes', 'Partner talk <b>loud</b>', 'Exit ticket'], 'and the items');
    eq(await page.$$eval('#sList b', x => x.length), 0, 'markup typed in an item is text on the slide');

    /* eight items is the most */
    for (let i = 4; i < 8; i++) { await page.click('#addItemBtn'); await page.fill(`#items input[data-i="${i}"][data-f="t"]`, 'Item ' + (i + 1)); }
    eq([await page.$$eval('#items .item-row', r => r.length), await page.isDisabled('#addItemBtn')], [8, true], 'eight items, then Add is off');
    for (let i = 7; i >= 4; i--) await page.click(`#items button[data-del="${i}"]`);
    eq(await page.$$eval('#items .item-row', r => r.length), 4, 'Remove takes items out');

    /* a tap ticks an item, off stage too */
    await page.click('#sList button[data-k="0"]');
    eq((await slideItems(page)).map(x => x.on), [true, false, false, false], 'a tap ticks the item');
    eq((await stored(page)).data.days[FRIDAY].agenda[0].done, true, 'and the tick is saved');
    ok(/Ticked: Do Now/.test(await page.textContent('#tickSay')), 'the tick is announced');

    /* ── Project: large type, Space ticks the next item ── */
    await page.click('#projectBtn');
    await settle(page, 400);
    ok(await page.$eval('#slide', e => e.classList.contains('is-fullscreen')), 'Project puts the slide on stage');
    const box = await page.$eval('#slide', e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    eq(box, [1280, 720], 'the slide fills the 1280x720 screen');
    const objPx = await page.$eval('#sObjective', e => parseFloat(getComputedStyle(e).fontSize));
    ok(objPx >= 36, 'the objective is at least 36 px at 1280x720 (' + objPx + ')');
    ok(await page.$eval('#sList .s-item', e => parseFloat(getComputedStyle(e).fontSize)) >= 22, 'the agenda items are at least 22 px');
    ok(await page.$eval('#slide', e => e.scrollHeight <= e.clientHeight + 1), 'four items, a Do Now, an objective and homework fit without scrolling');
    ok(await page.isVisible('#exitBtn') && await page.isHidden('#projectBtn'), 'Exit shows on stage and Project hides');
    await page.keyboard.press('Space');
    eq((await slideItems(page)).map(x => x.on), [true, true, false, false], 'Space ticks the next item');
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    eq((await slideItems(page)).map(x => x.on), [true, true, true, true], 'Space again ticks the rest, in order');
    await page.keyboard.press('Space');
    ok(/Every item is ticked/.test(await page.textContent('#tickSay')), 'one more Space says every item is ticked');
    await page.keyboard.press('Backspace');
    eq((await slideItems(page)).map(x => x.on), [true, true, true, false], 'Backspace takes the last tick off');
    await page.click('#sList button[data-k="1"]');
    eq((await slideItems(page)).map(x => x.on), [true, false, true, false], 'a tap on stage takes a tick off');
    await page.keyboard.press('Space');
    eq((await slideItems(page)).map(x => x.on), [true, true, true, false], 'and Space after a tap goes back to the gap');
    ok(await page.$eval('#sList .s-next', e => e.getAttribute('data-k')) === '3', 'the next item is marked');
    await page.screenshot({ path: process.env.SHOTS ? process.env.SHOTS + '/slide-1280x720.png' : '/dev/null' }).catch(() => {});
    await page.click('#exitBtn');
    await settle(page, 300);
    ok(!(await page.$eval('#slide', e => e.classList.contains('is-fullscreen'))), 'Exit leaves the stage');
    await page.keyboard.press('Space');
    eq((await slideItems(page)).map(x => x.on), [true, true, true, false], 'off stage, Space ticks nothing');

    /* ── print: one page, no clipped box, the preview agrees ── */
    await page.click('#previewBtn');
    await settle(page, 600);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/1 page|page 1 of 1|Page 1 of 1/i.test(pv), 'the preview shows one page (' + pv.replace(/\s+/g, ' ').slice(0, 120) + ')');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    const sheet = await page.$eval('#printArea', a => ({ text: a.innerText, boxes: a.querySelectorAll('.da-box').length, b: a.querySelectorAll('b').length }));
    ok(/Agenda: Period 3/.test(sheet.text) && /I can explain two causes/.test(sheet.text) && /Read pages 40 to 44\./.test(sheet.text), 'the sheet has the class, the objective and the homework');
    eq([sheet.boxes, sheet.b], [4, 0], 'one box per item and no markup');
    const clipped = await page.$$eval('#printArea *', els => els.filter(e => { const s = getComputedStyle(e); return /hidden|clip/.test(s.overflow) && e.scrollHeight > e.clientHeight + 1; }).length);
    eq(clipped, 0, 'no clipped box on the sheet');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, "Chromium's PDF is one page");
    await page.close();
  }

  /* ── a full day still prints on one page; Copy yesterday's; the stepper skips the weekend ── */
  {
    const long = n => ('Word ' + 'x'.repeat(8) + ' ').repeat(40).slice(0, n);
    const FULL = { doNow: long(300), objective: long(200), standard: 'SS.7.2.abc', materials: long(300), homework: long(300),
      agenda: Array.from({ length: 8 }, (_, i) => ({ t: long(140), min: 10 + i, done: i < 3 })) };
    const seed = { v: 1, data: { current: FRIDAY, defaults: { className: 'Period 3 · World History' }, days: { [FRIDAY]: FULL, '2026-12-03': { doNow: 'Thursday' } } } };
    const page = await open(browser, { seed, width: 1920, height: 1080 });
    await page.click('#previewBtn');
    await settle(page, 600);
    const pv = await page.$eval('dialog[open]', d => d.textContent);
    ok(/1 page|page 1 of 1|Page 1 of 1/i.test(pv), 'a day with every field at its cap: the preview shows one page');
    await page.keyboard.press('Escape');
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, "and Chromium's PDF is one page");

    await page.click('#projectBtn'); await settle(page, 400);
    ok(await page.$eval('#sObjective', e => parseFloat(getComputedStyle(e).fontSize)) >= 36, 'a full day at 1920x1080: the objective is still large');
    await page.click('#exitBtn'); await settle(page, 200);

    await page.click('#nextDayBtn');
    eq(await page.inputValue('#dateInput'), MONDAY, 'Next from Friday is Monday (the weekend is skipped)');
    eq([await page.inputValue('#doNow'), await page.$$eval('#sList button', b => b.length)], ['', 0], 'Monday is empty');
    ok(!(await page.isDisabled('#copyBtn')), "Copy yesterday's is on");
    await page.click('#copyBtn');
    await settle(page, 200);
    ok(/Copied Friday, December 4, 2026\. Its ticks were left off\./.test(await page.textContent('#msg')), 'it copies Friday on a Monday, and says so');
    eq([await page.inputValue('#doNow'), await page.inputValue('#objective'), await page.inputValue('#homework'), await page.inputValue('#materials'), await page.inputValue('#standard')],
      [FULL.doNow.trim(), FULL.objective.replace(/\s+/g, ' ').trim(), FULL.homework.trim(), FULL.materials.trim(), FULL.standard], "Monday has Friday's fields");
    const mon = await slideItems(page);
    eq([mon.length, mon.filter(x => x.on).length], [8, 0], 'all eight items, and no tick');
    const s = await stored(page);
    eq([s.data.days[MONDAY].agenda.some(x => x.done), s.data.days[FRIDAY].agenda.filter(x => x.done).length], [false, 3], "Monday is saved without ticks; Friday keeps its three");
    await page.click('#prevDayBtn');
    eq(await page.inputValue('#dateInput'), FRIDAY, 'Previous from Monday is Friday');
    eq((await slideItems(page)).filter(x => x.on).length, 3, "Friday's ticks are still there");
    await page.click('#untickBtn');
    eq((await slideItems(page)).filter(x => x.on).length, 0, 'Take off every tick does');

    await page.click('#clearBtn');
    await settle(page, 200);
    ok(!((await stored(page)).data.days[FRIDAY]), 'Clear this day removes the day from storage');
    await page.click('#todayBtn');
    eq(await page.inputValue('#dateInput'), FRIDAY, 'Today goes back to today');
    await page.close();
  }

  /* ── a11y, both themes; reduced motion; nothing offsite ── */
  for (const dark of [false, true]) {
    const seed = { v: 1, data: { current: FRIDAY, defaults: { className: 'Period 3' }, days: { [FRIDAY]: { doNow: 'A', objective: 'I can B.', homework: 'C', materials: 'D', agenda: [{ t: 'One', min: 5, done: true }, { t: 'Two' }] } } } };
    const page = await open(browser, { seed, dark, width: 1280, height: 900, reducedMotion: 'reduce' });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    const off = [];
    page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) off.push(r.url()); });
    const what = dark ? 'dark' : 'light';
    eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'light'), what, what + ': the theme is on');
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': axe, nothing serious in the editor');
    await page.click('#projectBtn'); await settle(page, 300);
    eq((await a11yScan(page)).map(v => v.id + ' ' + v.nodes.join('|')), [], what + ': axe, nothing serious on stage');
    eq(await page.$eval('.s-item', e => getComputedStyle(e).transitionDuration), '0s', what + ': reduced motion, no transition on an item');
    await page.keyboard.press('Escape'); await settle(page, 200);
    eq([errs, off], [[], []], what + ': no page error and nothing asked of another site');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
