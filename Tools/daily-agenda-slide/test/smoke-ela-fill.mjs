// smoke-ela-fill.mjs — 107 Daily Agenda's "Fill Do Now from ELA warm-up" (WE12 part C, AI-483).
//
//   node Tools/daily-agenda-slide/test/smoke-ela-fill.mjs   (npm run test:agenda-ela-fill; port 11292)
//
// What this pins: the button writes "Edit: <the 055 sentence>" for the day on screen, the same sentence 162 ELA Warm-up
// of the Day shows (or will show) on that date, and never its fix or its rule; a Do Now with words in it is asked about
// first and Cancel changes nothing; the same words are not asked about; a later day gets the forecast and a Saturday
// the next school day's; a day that has passed with nothing drawn says so; 107 reads and writes nothing of 055's or
// 162's (their keys are byte for byte as they were) and a saved agenda is exactly as it was; with the warm-up files
// missing 107 is what it was, with no button; axe is clean with the button showing. The clock is pinned to Monday
// 2026-12-07, 10:00 local. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11292;
const BASE = `http://127.0.0.1:${PORT}`;
const AGENDA = BASE + '/Tools/107-daily-agenda.html';
const WARM = BASE + '/Tools/162-ela-warmup.html';
const MONDAY = new Date(2026, 11, 7, 10, 0, 0);

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/grade-bands.js', '_shared/no-repeat.js', 'Tools/daily-editing-warmup-generator/deg-bank.js', 'Tools/mentor-sentence/ms-bank.js',
  'Tools/figurative-language-lab/fll-bank.js', 'Tools/context-clues-practice/cc-data.js', 'Tools/ela-warmup/ew-core.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const C = ctx.EwCore;
const DEG = C.items({ deg: ctx.DegBank }).deg;
const sentenceOf = id => DEG.find(x => x.id === id);

const server = await serve(PORT);
const browser = await launch();
async function open(url, { now = MONDAY, store = null, drop = null, dialog = 'accept' } = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.clock.setFixedTime(now);
  if (store) await page.addInitScript(st => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); for (const [k, v] of st) localStorage.setItem(k, v); }, store);
  if (drop) await page.route(drop, r => r.abort());
  page.on('dialog', d => { page.__dialogs = (page.__dialogs || []).concat(d.message()); return dialog === 'accept' ? d.accept() : d.dismiss(); });
  await page.goto(url, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const all = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const goto = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await settle(page, 300); };

try {
  {
    // 162 draws Monday's four first; 107 then gives that very sentence
    const page = await open(WARM);
    await page.waitForSelector('body[data-ready="yes"]');
    const degId = await page.$eval('.ew-cell[data-bank="deg"]', n => n.dataset.id);
    const it = sentenceOf(degId);
    const warmKeys = await all(page);
    await goto(page, AGENDA);
    eq(await page.$eval('#elaRow', e => e.hidden), false, 'the button is offered');
    eq(await page.textContent('#elaBtn'), 'Fill Do Now from ELA warm-up', 'and says what it does');
    eq(await page.inputValue('#doNow'), '', 'Do Now starts empty');
    await page.click('#elaBtn'); await settle(page, 150);
    eq(await page.inputValue('#doNow'), 'Edit: ' + it.sentence, 'Do Now is "Edit: " and the sentence 162 shows today');
    eq(page.__dialogs || [], [], 'an empty Do Now is not asked about');
    const slide = await page.evaluate(() => document.getElementById('slide').textContent + '\n' + document.body.innerText + document.documentElement.outerHTML);
    ok(!slide.includes(it.fixed) && !slide.includes(it.why), 'neither the fix nor the rule is anywhere on the page');
    ok(/Do Now filled from the ELA warm-up for Monday, December 7/.test(await page.textContent('#msg')), 'it says what it did: ' + await page.textContent('#msg'));
    const after = await all(page);
    const own = Object.keys(after).filter(k => !(k in warmKeys));
    eq(own, ['daily-agenda'], 'the only new key is 107’s own');
    for (const k of Object.keys(warmKeys)) eq(after[k], warmKeys[k], `${k} is byte for byte as 162 left it`);
    // asks before replacing words; Cancel keeps them
    await page.close();
  }
  {
    const page = await open(AGENDA, { dialog: 'dismiss' });
    await page.fill('#doNow', 'List two things you remember.');
    await page.click('#elaBtn'); await settle(page, 100);
    eq(await page.inputValue('#doNow'), 'List two things you remember.', 'a Do Now with words is kept when the question is cancelled');
    eq((page.__dialogs || []).length, 1, 'it asked once');
    ok(/Replace the Do Now/.test(page.__dialogs[0]) && /Edit: /.test(page.__dialogs[0]), 'and showed what would go in: ' + page.__dialogs[0]);
    await page.close();
  }
  {
    const page = await open(AGENDA, { dialog: 'accept' });
    await page.fill('#doNow', 'List two things you remember.');
    await page.click('#elaBtn'); await settle(page, 100);
    ok((await page.inputValue('#doNow')).startsWith('Edit: '), 'confirmed: the warm-up line replaces it');
    const first = await page.inputValue('#doNow');
    page.__dialogs = [];
    await page.click('#elaBtn'); await settle(page, 100);
    eq(page.__dialogs, [], 'pressing again for the same words does not ask');
    eq(await page.inputValue('#doNow'), first, 'and gives the same line');
    await goto(page, AGENDA);
    eq(await page.inputValue('#doNow'), first, 'the line is saved with the day');
    await page.close();
  }
  {
    // the day on screen: a later day is the forecast; a Saturday takes the next school day; a past day has nothing
    const page = await open(AGENDA);
    const st = await all(page);
    const expectFor = async iso => {
      const store = { get: k => { try { const v = JSON.parse(st[k]); return v == null ? null : v; } catch { return null; } }, set: () => false };
      return C.lineFor({ banks: { deg: ctx.DegBank }, store }, iso, '2026-12-07');
    };
    await page.fill('#dateInput', '2026-12-09'); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 150);
    await page.click('#elaBtn'); await settle(page, 100);
    const wed = await expectFor('2026-12-09');
    eq(await page.inputValue('#doNow'), wed.text, 'Wednesday gets the forecast for Wednesday');
    await page.fill('#dateInput', '2026-12-12'); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 150);
    await page.click('#elaBtn'); await settle(page, 100);
    eq(await page.inputValue('#doNow'), (await expectFor('2026-12-12')).text, 'a Saturday gets Monday the 14th’s');
    ok(/not a school day/.test(await page.textContent('#msg')) && /2026-12-14/.test(await page.textContent('#msg')), 'and says so: ' + await page.textContent('#msg'));
    await page.fill('#dateInput', '2026-12-03'); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 150);
    await page.click('#elaBtn'); await settle(page, 100);
    eq(await page.inputValue('#doNow'), '', 'a day that has passed with nothing drawn gets nothing');
    ok(/already passed/.test(await page.textContent('#msg')), 'and says why: ' + await page.textContent('#msg'));
    // nothing of 055's or 162's was written by any of it
    const after = await all(page);
    for (const k of Object.keys(st)) if (k !== 'daily-agenda') eq(after[k], st[k], `${k} unchanged`);
    ok(!('deg_seen_v1' in after) && !('ewd_day_v1' in after), '107 never creates 055’s seen record or 162’s day');
    await page.close();
  }
  {
    // the forecast is the draw: open 162 each day Monday to Wednesday and compare with what 107 said on Monday
    const page = await open(AGENDA);
    await page.fill('#dateInput', '2026-12-09'); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 150);
    await page.click('#elaBtn'); await settle(page, 100);
    const said = await page.inputValue('#doNow');
    const stash = await all(page);
    const st = Object.entries(stash).filter(([k]) => k !== 'daily-agenda');
    await goto(page, WARM);
    await page.waitForSelector('body[data-ready="yes"]');
    await page.clock.setFixedTime(new Date(2026, 11, 8, 10, 0, 0)); await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    await page.clock.setFixedTime(new Date(2026, 11, 9, 10, 0, 0)); await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    const wedId = await page.$eval('.ew-cell[data-bank="deg"]', n => n.dataset.id);
    eq(said, 'Edit: ' + sentenceOf(wedId).sentence, 'what 107 said on Monday for Wednesday is what 162 showed on Wednesday');
    void st;
    await page.close();
  }
  {
    // Ctrl+Z after a replace gives the old words back, once
    const page = await open(AGENDA, { dialog: 'accept' });
    await page.fill('#doNow', 'List two things you remember.');
    await page.click('#elaBtn'); await settle(page, 100);
    ok((await page.inputValue('#doNow')).startsWith('Edit: '), 'replaced');
    await page.focus('#doNow');
    await page.keyboard.press('Control+z'); await settle(page, 100);
    eq(await page.inputValue('#doNow'), 'List two things you remember.', 'one Ctrl+Z gives the old words back');
    await page.close();
  }
  {
    // a sentence hidden in Daily Editing after the draw: 107 and the warm-up page agree on the new one
    const page = await open(WARM);
    await page.waitForSelector('body[data-ready="yes"]');
    const first = await page.$eval('.ew-cell[data-bank="deg"]', n => n.dataset.id);
    await page.evaluate(id => localStorage.setItem('deg_hidden_v1', JSON.stringify([id])), first);
    await goto(page, AGENDA);
    await page.click('#elaBtn'); await settle(page, 150);
    const said = await page.inputValue('#doNow');
    await goto(page, WARM);
    await page.waitForSelector('body[data-ready="yes"]');
    const now = await page.$eval('.ew-cell[data-bank="deg"]', n => n.dataset.id);
    ok(now !== first, 'the hidden sentence is not shown any more');
    eq(said, 'Edit: ' + sentenceOf(now).sentence, '107 said what the board then showed');
    await page.close();
  }
  {
    // a saved agenda is exactly as it was after the page loads and the button is never pressed
    const doc = { v: 1, data: { current: '2026-12-07', days: { '2026-12-07': { doNow: 'Write for two minutes.', objective: 'I can write.', standard: '', materials: '', homework: '', agenda: [{ t: 'Warm-up', min: 5 }] } }, defaults: { className: 'Period 2' } } };
    const raw = JSON.stringify(doc);
    const page = await open(AGENDA, { store: [['daily-agenda', raw]] });
    eq(await page.inputValue('#doNow'), 'Write for two minutes.', 'a saved agenda loads as it was');
    eq(await page.inputValue('#className'), 'Period 2', 'with its class');
    eq((await all(page))['daily-agenda'], raw, 'and is not rewritten by loading');
    const v = await a11yScan(page); eq(v.map(x => x.id), [], 'axe: nothing serious with the button showing');
    eq(page.__errs, [], 'no errors');
    await page.close();
  }
  {
    // without the warm-up files: 107 is what it was
    const page = await open(AGENDA, { drop: '**/ela-warmup/ew-core.js' });
    eq(await page.$eval('#elaRow', e => e.hidden), true, 'without ew-core.js there is no button');
    await page.fill('#doNow', 'Still works.'); await settle(page, 100);
    eq((await page.evaluate(() => document.getElementById('slide').textContent)).includes('Still works.'), true, 'and Do Now still goes to the slide');
    await page.close();
  }
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\nagenda-ela-fill: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
