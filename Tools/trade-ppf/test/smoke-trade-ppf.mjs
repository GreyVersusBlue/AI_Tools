// smoke-trade-ppf.mjs — the page of 164 Trade & Opportunity Cost (PPF) (WH19, AI-490), driven in Chromium.
//
//   node Tools/trade-ppf/test/smoke-trade-ppf.mjs   (npm run test:trade-ppf)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// Pins: a first visit (preset 1, step 1, nothing written to the disk); the six steps forward, back, start again, by
// buttons and by keys, one live region that speaks once per change; a step not yet opened is given away nowhere (the
// text of the board, every aria-label, the live region, the chart labels, the words list) at steps 1 to 4; the trade
// step: the rate list (the ends, the middle, two refused examples that say why and leave the trade as it was), the
// amount (never more than the seller made), a typed rate, a rate at an end (one country gains nothing, said, drawn
// without a gain), zero times; Gains: the hatched gain and its label, "more of both" only where true, equal costs
// say no gain and draw none; every preset at every step at 1280x720 and 1024x768 on the stage (everything inside the
// window, type 24 px or more, no label on a line, a point or another label, no axis text on another); your own numbers
// (0, blanks, decimals, the same name twice, long names, one country far larger: the graphs say they differ, saved,
// undone, forgotten); saving (a failed write said once and never called saved, a record this page cannot read left byte
// for byte, a change made in another tab asked about, typed numbers not yet used asked about before they are replaced);
// 360 px does not scroll sideways; 44 px targets; the worksheet and its key (the pages, the key on its own page, the key
// equal to the model, the blank graphs with axes for the numbers); axe is clean light, dark and on the stage.
//
// Port 11450. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { probe } from './_probe.mjs';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const PORT = 11450;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/164-trade-ppf.html`;
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* the model, loaded the same way the tests of it do, so the page can be held against it */
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ppf-model.js', 'ppf-presets.js', 'ppf-sheet.js']) vm.runInContext(fs.readFileSync(path.join(site, 'Tools/trade-ppf', f), 'utf8'), ctx);
const M = ctx.PpfModel, PR = ctx.PpfPresets, SH = ctx.PpfSheet;

const server = await serve(PORT);
const browser = await launch();
const KEY = 'ppf_settings_v1';
const rec = d => JSON.stringify({ v: 1, data: { preset: 'grain-machines', custom: null, step: 0, rate: null, lots: null, ...d } });

async function open(o = {}) {
  const page = await prepPage(browser, BASE, { width: o.width || 1280, height: o.height || 720 });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.__errs = errs;
  page.__dialogs = [];
  page.on('dialog', d => { page.__dialogs.push(d.message()); if (o.dismiss) d.dismiss(); else d.accept(); });
  await page.addInitScript(([dark, pairs, failWrites]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); (pairs || []).forEach(([k, v]) => localStorage.setItem(k, v)); }
    if (failWrites) { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'ppf_settings_v1' && window.__failWrites !== false) { window.__failedWrites = (window.__failedWrites || 0) + 1; throw new DOMException('full', 'QuotaExceededError'); } return orig.call(this, k, v); }; }
  }, [!!o.dark, o.store || null, !!o.failWrites]);
  await page.goto(o.url || URL, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}
const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);
const click = async (page, sel) => { await page.click(sel, { force: true }); await settle(page, 120); };
const step = async (page, n) => { await page.click(`#steps button[data-step="${n}"]`); await settle(page, 150); };
const cur = page => page.$eval('#steps [aria-current="step"]', b => +b.dataset.step);
const boardText = page => page.evaluate(() => {
  const b = document.getElementById('board');
  const t = [b.innerText];
  b.querySelectorAll('[aria-label]').forEach(e => t.push(e.getAttribute('aria-label')));
  b.querySelectorAll('svg text').forEach(e => t.push(e.textContent));
  t.push(document.getElementById('live').textContent);
  t.push(document.getElementById('wordList').innerText);
  return t.join(' | ');
});
const stageOn = async page => { await page.click('#presentBtn'); await settle(page, 450); };
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const fonts = process.env.FONTCONFIG_FILE ? 'DejaVu' : 'default';

try {
  console.log(`164 Trade & Opportunity Cost (PPF) [${fonts} font]: first visit, steps, leaks, trade, presets on the stage, own numbers, saving, 360 px, print, a11y`);

  // ---- a first visit ----
  {
    const page = await open();
    eq(await cur(page), 0, 'a first visit opens on step 1');
    eq(await page.$$eval('#steps button', b => b.map(x => x.textContent)), ['1. Frontiers', '2. Costs', '3. Advantage', '4. Specialize', '5. Trade', '6. Gains'], 'the six steps');
    eq(await page.$eval('#presets [aria-pressed="true"]', b => b.textContent), 'Aurelia and Brightmoor', 'the first scenario is on show (named by its countries)');
    eq(await stored(page), null, 'a first visit writes nothing to the disk');
    ok((await text(page, '#topCaption')).startsWith('A frontier shows the most a country can make'), 'the first caption');
    eq(await page.$$eval('#presets button', b => b.filter(x => !x.hidden).length), 5, 'five scenarios and no My numbers button before there are any');
    eq(await page.$$eval('.wrap [aria-live], .wrap [role="status"], #live', e => e.map(x => x.id)), ['saveFail', 'live'], 'one live region and the empty failure line');
    eq(await text(page, '#saveFail'), '', 'no failure is said');
    eq(await text(page, '#saveNote'), '', 'nothing is called saved');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- stepping: buttons, keys, the live region ----
  {
    const page = await open();
    await click(page, '#nextBtn'); eq(await cur(page), 1, 'Next goes to Costs');
    ok((await text(page, '#live')).startsWith('Step 2 of 6, Costs.'), 'the live region says the step once: ' + await text(page, '#live'));
    // outside the stage no key drives the lesson
    await page.evaluate(() => document.activeElement.blur());
    for (const k of ['ArrowRight', 'PageDown', 'ArrowLeft', 'Home', ' ']) { await page.keyboard.press(k); await settle(page, 60); }
    eq(await cur(page), 1, 'the page itself keeps the arrow, Page, Home and Space keys');
    await page.focus('#customBox > summary'); await page.keyboard.press(' '); await settle(page, 60);
    ok(await page.$eval('#customBox', d => d.open), 'Space opens a summary instead of stepping the lesson');
    eq(await cur(page), 1, 'and the step did not move');
    await page.evaluate(() => { document.getElementById('customBox').open = false; });
    await stageOn(page);
    await page.keyboard.press('ArrowRight'); await settle(page, 100); eq(await cur(page), 2, 'on the stage the right arrow goes on');
    await page.keyboard.press('PageDown'); await settle(page, 100); eq(await cur(page), 3, 'Page Down goes on');
    await page.keyboard.press('ArrowLeft'); await settle(page, 100); eq(await cur(page), 2, 'the left arrow goes back');
    await page.keyboard.press('Home'); await settle(page, 100); eq(await cur(page), 0, 'Home starts again');
    await page.keyboard.press('f'); await settle(page, 400);
    await page.focus('#nextBtn'); for (let i = 0; i < 8; i++) await page.keyboard.press('Enter');
    eq(await cur(page), 5, 'Next stops at the last step');
    eq(await page.evaluate(() => document.activeElement.id), 'nextBtn', 'focus stays on Next at the end (it is never disabled)');
    eq(await page.$eval('#nextBtn', b => b.getAttribute('aria-disabled')), 'true', 'and says it is at the end');
    await click(page, '#againBtn'); eq(await cur(page), 0, 'Start again goes to step 1');
    await click(page, '#steps button[data-step="3"]'); eq(await cur(page), 3, 'a step can be opened directly');
    eq(JSON.parse(await stored(page)).data.step, 3, 'the step is saved');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await cur(page), 3, 'a reload opens on the saved step');
    // focus is kept when the board redraws
    await page.focus('#backBtn'); await page.keyboard.press('Enter'); await settle(page, 100);
    eq(await page.evaluate(() => document.activeElement.id), 'backBtn', 'focus stays on Back after a redraw');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- a step not yet opened is given away nowhere ----
  {
    const page = await open();
    const spec = PR.byId('grain-machines').spec, d = M.defaultTrade(spec);
    const later = {
      0: [/cost/i, /advantage/i, /Specialize \(|Specialize$/, /After trade/i, /hatched/i, /Gain\b/, /sells|buys/i, M.rateWords(spec, d.rate), /World, no trade/],
      1: [/comparative/i, /absolute/i, /After trade/i, /hatched/i, /Gain\b/, /sells|buys/i, M.rateWords(spec, d.rate), /World, no trade/, /every worker makes/i],
      2: [/After trade/i, /hatched/i, /Gain\b/, /sells|buys/i, M.rateWords(spec, d.rate), /World, no trade/, /every worker makes/i, /between their two costs/],
      3: [/After trade/i, /hatched/i, /Gain\b/, /sells|buys/i, M.rateWords(spec, d.rate), /World, no trade/, /between their two costs/],
    };
    const labelKinds = { 0: [], 1: [], 2: [], 3: ['spec'] };
    for (let s = 0; s <= 3; s++) {
      await step(page, s);
      let t = await boardText(page);
      // the step bar names every step: take it out before looking for a step's own words
      t = t.replace(/\d\. (Frontiers|Costs|Advantage|Specialize|Trade|Gains)/g, '');
      for (const re of later[s]) ok(typeof re === 'string' ? !t.includes(re) : !re.test(t), `step ${s + 1} does not give away ${re}`);
      const kinds = await page.$$eval('.ppf-lab', l => [...new Set(l.map(x => x.getAttribute('data-kind')))].filter(k => k !== 'start' && k !== 'frontier'));
      eq(kinds, labelKinds[s], `step ${s + 1} chart labels`);
    }
    // the words list holds only what was opened
    await step(page, 1);
    ok(!/absolute advantage/.test(await page.$eval('#wordList', l => l.textContent)), 'the words list at Costs has no advantage');
    await step(page, 4);
    ok(/sells/.test(await page.$eval('#wordList', l => l.textContent)), 'and at Trade it does have the trade');
    eq(await page.$$eval('.ppf-lab[data-kind="after"]', l => l.length), 2, 'two after-trade labels at Trade');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the Trade step ----
  {
    const page = await open();
    await step(page, 4);
    eq(await page.$eval('#rateSel', s => s.value), '3/10', 'the middle rate is chosen');
    eq(await page.$$eval('#rateSel option', o => o.map(x => x.value)), ['1/20', '1/10', '3/10', '1/3', '1/2', '1/1'], 'the rates: a refused one below, both ends, the middle, the simplest, a refused one above');
    eq(await page.$$eval('#rateSel option', o => o.map(x => x.textContent)), [
      '20 tons of grain for 1 machine (not allowed)', '10 tons of grain for 1 machine (lowest allowed)', '10 tons of grain for 3 machines',
      '3 tons of grain for 1 machine', '2 tons of grain for 1 machine (highest allowed)', '1 ton of grain for 1 machine (not allowed)'], 'the rates in words');
    eq(await page.$eval('#lots', i => i.value), '3', 'three times');
    eq(await text(page, '#lotsLabel'), 'Times (most 6)', 'the most is said');
    eq(await page.$eval('#lots', i => i.max), '6', 'and set on the box');
    ok((await text(page, '#t0')).includes('Sells 30 tons of grain and gets 9 machines'), 'Aurelia sells 30 and gets 9: ' + await text(page, '#t0'));
    ok((await text(page, '#t1')).includes('Buys 30 tons of grain and pays 9 machines'), 'Brightmoor buys 30 and pays 9');
    eq(await text(page, '#worldLine'), 'World, no trade \u2192 specialized: grain 70 \u2192 100, machines 15 \u2192 20.', 'the world totals add up');
    // a refused rate says why and changes nothing
    await page.selectOption('#rateSel', '1/20'); await settle(page, 120);
    ok((await text(page, '#refusal')).startsWith('Not allowed: 20 tons of grain for 1 machine is too low. Aurelia gives up 0.1 machine for each ton of grain and would get only 0.05 machine.'), 'a rate below the range is refused with the reason: ' + await text(page, '#refusal'));
    ok((await text(page, '#live')).startsWith('Not allowed'), 'the refusal is spoken');
    eq(await page.$eval('#rateSel', s => s.value), '3/10', 'the rate goes back');
    eq(await page.$eval('#lots', i => i.value), '3', 'and the amount is as it was');
    await page.selectOption('#rateSel', '1/1'); await settle(page, 120);
    ok((await text(page, '#refusal')).includes('Brightmoor can make 1 ton of grain itself') && (await text(page, '#refusal')).includes('would pay 1 machine'), 'a rate above the range is refused naming Brightmoor');
    // an amount the seller has not made
    await page.fill('#lots', '7'); await page.dispatchEvent('#lots', 'change'); await settle(page, 100);
    ok((await text(page, '#refusal')).startsWith('Not allowed: 7 times is more than the countries have made. The most is 6.'), 'more than made is refused: ' + await text(page, '#refusal'));
    eq(await page.$eval('#lots', i => i.value), '3', 'and the amount stays');
    await page.fill('#lots', '2.5'); await page.dispatchEvent('#lots', 'change'); await settle(page, 100);
    ok((await text(page, '#refusal')).includes('whole number'), 'a decimal amount is refused');
    await click(page, '#lotsPlus'); await click(page, '#lotsPlus'); await click(page, '#lotsPlus'); await click(page, '#lotsPlus');
    eq(await page.$eval('#lots', i => i.value), '6', 'the stepper stops at what was made');
    eq(await text(page, '#refusal'), '', 'a good amount clears the refusal');
    await click(page, '#lotsPlus'); eq(await page.$eval('#lots', i => i.value), '6', 'and no more');
    eq(JSON.parse(await stored(page)).data.lots, 6, 'the amount is saved');
    // a typed rate
    await page.evaluate(() => { document.getElementById('customRate').open = true; });
    await page.fill('#crQ', '10'); await page.fill('#crP', '4'); await click(page, '#crGo');
    eq(await page.$eval('#rateSel', s => s.value), '2/5', 'a typed rate is reduced and used');
    ok(await page.$$eval('#rateSel option', o => o.some(x => x.value === '2/5')), 'and it is in the list');
    await page.fill('#crQ', '1'); await page.fill('#crP', '1'); await click(page, '#crGo');
    ok((await text(page, '#refusal')).includes('too high'), 'a typed rate outside is refused');
    await page.fill('#crQ', '1.5'); await click(page, '#crGo');
    ok((await text(page, '#refusal')).includes('whole number'), 'a decimal typed rate is refused');
    // zero times, then the Gains step
    await page.selectOption('#rateSel', '3/10'); await settle(page, 120);
    await page.fill('#lots', '0'); await page.dispatchEvent('#lots', 'change'); await settle(page, 100);
    await step(page, 5);
    ok((await text(page, '#topCaption')).includes('Nothing is traded yet'), 'no trade: Gains says so');
    eq(await page.$$eval('.ppf-gain', g => g.length), 0, 'and draws no gain');
    eq(await page.$$eval('.ppf-after', g => g.length), 0, 'or a point after the trade');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- Gains: both gain, an end, equal costs ----
  {
    const page = await open({ store: [[KEY, rec({ step: 5 })]] });
    ok((await text(page, '#topCaption')).startsWith('Each country ends outside its own frontier with more of both goods. The hatched shape is the gain.'), 'Gains: both better off');
    eq(await page.$$eval('.ppf-gain', g => g.length), 2, 'a hatched gain on each graph');
    eq(await page.$$eval('polygon.ppf-gain', g => g.map(x => getComputedStyle(x).fill.startsWith('url'))), [true, true], 'drawn with a pattern as well as colour');
    eq(await page.$$eval('.ppf-lab[data-kind="gain"]', g => g.map(x => x.textContent)), ['Gain', 'Gain'], 'and labelled');
    ok((await text(page, '#t0')).includes('20 more tons of grain and 4 more machines than with no trade. More of both.'), 'Aurelia: ' + await text(page, '#t0'));
    // at an end the country whose cost equals the rate gains nothing
    await step(page, 4); await page.selectOption('#rateSel', '1/10'); await settle(page, 150); await step(page, 5);
    ok((await text(page, '#topCaption')).startsWith('At 10 tons of grain for 1 machine Aurelia gains nothing: it is on its own frontier. Brightmoor gets all of the gain'), 'the low end: Aurelia gains nothing: ' + await text(page, '#topCaption'));
    eq(await page.$$eval('polygon.ppf-gain', g => g.length), 1, 'only one gain is drawn');
    ok((await text(page, '#t0')).includes('No gain: on its own frontier.'), 'Aurelia says it is on its own frontier');
    ok(!(await text(page, '#t0')).includes('More of both'), 'and does not claim more of both');
    await step(page, 4); await page.selectOption('#rateSel', '1/2'); await settle(page, 150); await step(page, 5);
    ok((await text(page, '#topCaption')).startsWith('At 2 tons of grain for 1 machine Brightmoor gains nothing: it is on its own frontier. Aurelia '), 'the high end: Brightmoor gains nothing: ' + await text(page, '#topCaption'));
    await page.context().close();
    // a trade where one country does not end with more of both: nothing says it does
    const sp = PR.byId('different-sizes').spec, rate = { p: 3, q: 2 }, info = M.lotsInfo(sp, rate);
    const page2 = await open({ store: [[KEY, rec({ preset: 'different-sizes', step: 5, rate, lots: info.max })]] });
    const r = M.afterTrade(sp, rate, info.max);
    const t0 = await text(page2, '#t0'), t1 = await text(page2, '#t1');
    eq([/More of both/.test(t0), /More of both/.test(t1)], [r.moreOfBoth[0], r.moreOfBoth[1]], 'More of both is said only where true (the most trade between a small country and a large one)');
    ok(!/with more of both goods/.test(await text(page2, '#topCaption')) || r.bothBetter, 'the headline does not claim it either');
    await page2.context().close();
    // equal costs
    const page3 = await open({ store: [[KEY, rec({ preset: 'equal-costs', step: 3 })]] });
    ok((await text(page3, '#topCaption')).includes('specializing helps neither country'), 'Specialize: specializing helps neither');
    eq(await page3.$$eval('.ppf-spec', e => e.length), 0, 'no specialization point is drawn');
    await step(page3, 4);
    ok((await text(page3, '#topCaption')).startsWith('No rate helps both countries'), 'Trade: no rate helps');
    ok(await page3.isHidden('#tradeBar'), 'no trade controls are offered');
    await step(page3, 5);
    ok((await text(page3, '#topCaption')).includes('There is no gain from trade here, so no gain is drawn.'), 'Gains: no gain, none drawn');
    eq(await page3.$$eval('.ppf-gain, .ppf-after, .ppf-trade', e => e.length), 0, 'nothing of a trade is drawn');
    await page3.context().close();
  }

  // ---- every preset, every step, on the stage: it fits, the type is 24 px, nothing lies on anything ----
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const page = await open({ width: w, height: h });
    for (const p of PR.PRESETS) {
      await page.evaluate(([k, id]) => { localStorage.setItem(k, JSON.stringify({ v: 1, data: { preset: id, custom: null, step: 0, rate: null, lots: null } })); }, [KEY, p.id]);
      await page.reload({ waitUntil: 'load' }); await settle(page, 200);
      await stageOn(page);
      for (let s = 0; s <= 5; s++) {
        await step(page, s);
        const m = await probe(page);
        if (w < 1920 || s === 4) {
          ok(m.problems.length === 0, `${p.id} ${w}x${h} step ${s + 1}: ${m.problems.slice(0, 4).join(' / ')}`);
          ok(m.minFont >= 24, `${p.id} ${w}x${h} step ${s + 1}: type ${m.minFont} (${m.minFontWhere})`);
          ok(m.svgTextMin >= 24 - 0.01, `${p.id} ${w}x${h} step ${s + 1}: the graph's type is ${m.svgTextMin}`);
        }
      }
      await click(page, '#exitBtn');
    }
    eq(page.__errs, [], `no page errors at ${w}x${h}`);
    await page.context().close();
  }

  // ---- the stage: keys, focus, exit ----
  {
    const page = await open();
    await stageOn(page);
    ok(await page.$eval('#board', b => b.classList.contains('is-fullscreen')), 'Present puts the board on the stage');
    ok(await page.isVisible('#exitBtn'), 'with an Exit button inside it');
    eq(await page.evaluate(() => document.activeElement.id), 'nextBtn', 'focus goes to Next');
    await page.keyboard.press('ArrowRight'); await settle(page, 100); eq(await cur(page), 1, 'the arrow keys work on the stage');
    await page.keyboard.press(' '); await settle(page, 100); eq(await cur(page), 2, 'Space goes on');
    await page.keyboard.press('f'); await settle(page, 400);
    ok(!(await page.$eval('#board', b => b.classList.contains('is-fullscreen'))), 'F leaves the stage');
    eq(await page.evaluate(() => document.activeElement.id), 'presentBtn', 'focus goes back to Present');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- your own numbers ----
  {
    const page = await open();
    await page.evaluate(() => { document.getElementById('customBox').open = true; });
    const setF = async (id, v) => { await page.fill('#f_' + id, v); };
    const err = id => text(page, '#e_' + id);
    // the form starts from the scenario on show
    eq(await page.$eval('#f_c0name', i => i.value), 'Aurelia', 'the form starts from the scenario on show');
    eq(await page.$eval('#f_c1b', i => i.value), '2', 'with its numbers');
    await setF('c0workers', '0'); await setF('c1a', ''); await setF('c0a', '2.5'); await setF('c1name', 'aurelia '); await setF('c1b', 'x');
    await click(page, '#useCustomBtn');
    ok((await err('c0workers')).includes('at least 1'), '0 workers is refused: ' + await err('c0workers'));
    ok((await err('c1a')).startsWith('Enter '), 'a blank is refused: ' + await err('c1a'));
    ok((await err('c0a')).includes('whole number'), 'a decimal is refused: ' + await err('c0a'));
    ok((await err('c1name')).includes('different names'), 'the same name twice is refused');
    ok((await err('c1b')).includes('whole number'), 'a word is refused');
    eq(await page.evaluate(() => document.activeElement.id), 'f_c0workers', 'focus goes to the first mistake');
    eq(await page.$eval('#f_c0workers', i => i.getAttribute('aria-invalid')), 'true', 'which is marked invalid');
    ok((await text(page, '#live')).includes('at least 1'), 'and the first mistake is spoken');
    eq(await stored(page), null, 'nothing was stored');
    eq(await cur(page), 0, 'the board did not change');
    // the same scenario with good numbers; names far longer than the usual; one country far larger
    await setF('c0name', 'Northumbrian Free Cities'); await setF('c1name', 'Westmarch-on-the-Thorne');
    await setF('c0workers', '2'); await setF('c0a', '3'); await setF('c0b', '6');
    await setF('c1workers', '1000'); await setF('c1a', '10'); await setF('c1b', '5');
    await setF('ga', 'yards of woollen cloth'); await setF('gb', 'barrels of herring');
    await click(page, '#useCustomBtn');
    eq(await text(page, '#customNote'), 'Your numbers are on the board.', 'applied');
    eq(await page.$eval('#presets [aria-pressed="true"]', b => b.textContent), 'My numbers', 'My numbers is on show');
    eq(await page.$eval('#h0', h => h.textContent), 'Northumbrian Free Cities', 'with the long name');
    const saved = JSON.parse(await stored(page)).data;
    eq([saved.preset, saved.custom.ga, saved.custom.c[1].workers, saved.step], ['custom', 'yards of woollen cloth', 1000, 0], 'the numbers are stored');
    await stageOn(page);
    for (let s = 0; s <= 5; s++) { await step(page, s); const m = await probe(page); ok(m.problems.length === 0, `own numbers (long names, far larger) step ${s + 1}: ${m.problems.slice(0, 4).join(' / ')}`); ok(m.minFont >= 24, `own numbers: type ${m.minFont} at step ${s + 1}`); }
    ok(/different scales/.test(await text(page, '#scaleNote')), 'the graphs say they use different scales: ' + await text(page, '#scaleNote'));
    await click(page, '#exitBtn');
    // reload keeps them
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.$eval('#h1', h => h.textContent), 'Westmarch-on-the-Thorne', 'a reload keeps your numbers');
    // a second set replaces the first, and Undo brings it back
    await page.evaluate(() => { document.getElementById('customBox').open = true; });
    await page.fill('#f_c0name', 'Second Land'); await click(page, '#useCustomBtn');
    ok(await page.isVisible('#undoBtn'), 'Undo is offered when a set replaces another');
    eq(await page.$eval('#h0', h => h.textContent), 'Second Land', 'the new set is on the board');
    await click(page, '#undoBtn');
    eq(await page.$eval('#h0', h => h.textContent), 'Northumbrian Free Cities', 'Undo brings the first set back');
    eq(JSON.parse(await stored(page)).data.custom.c[0].name, 'Northumbrian Free Cities', 'and stores it');
    // typed numbers not yet used are asked about before a scenario replaces them
    await page.fill('#f_c0name', 'Typed but unused');
    page.__dialogs.length = 0; await click(page, '#presets button[data-id="mirror"]');
    ok(page.__dialogs.some(d => d.includes('not been used yet')), 'a question is asked before typed numbers are replaced');
    eq(await page.$eval('#presets [aria-pressed="true"]', b => b.textContent), 'Corvane and Dellmar', 'and the scenario changed once accepted');
    // forget and undo
    await click(page, '#presets button[data-id="custom"]'); await click(page, '#forgetBtn');
    ok(await page.$eval('#mineBtn', b => b.hidden), 'My numbers goes when they are forgotten');
    eq(JSON.parse(await stored(page)).data.custom, null, 'and they are gone from the disk');
    await click(page, '#undoBtn');
    eq(await page.$eval('#h0', h => h.textContent), 'Northumbrian Free Cities', 'Undo brings them back');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
    // a dismissed question keeps the typed numbers and the scenario
    const p2 = await open({ dismiss: true });
    await p2.evaluate(() => { document.getElementById('customBox').open = true; });
    await p2.fill('#f_c0name', 'Typed'); await click(p2, '#presets button[data-id="mirror"]');
    eq(await p2.$eval('#presets [aria-pressed="true"]', b => b.textContent), 'Aurelia and Brightmoor', 'saying no keeps the scenario');
    eq(await p2.$eval('#f_c0name', i => i.value), 'Typed', 'and the typed numbers');
    await p2.context().close();
  }

  // ---- saving: a failed write, a record that cannot be read, another tab ----
  {
    const page = await open({ failWrites: true });
    await click(page, '#nextBtn');
    const msg = await text(page, '#saveFail');
    ok(msg.startsWith('Could not save: this browser') && msg.includes('they will be lost when you close or reload it'), 'a failed write is said: ' + msg);
    eq(await text(page, '#saveNote'), '', 'and nothing is called saved');
    await click(page, '#nextBtn'); await click(page, '#nextBtn');
    eq(await text(page, '#saveFail'), msg, 'it is the same line however many writes fail');
    eq(await stored(page), null, 'nothing is stored');
    eq(await cur(page), 3, 'the page works on');
    await page.evaluate(() => { window.__failWrites = false; });
    await click(page, '#nextBtn');
    eq(await text(page, '#saveFail'), '', 'the line goes when a write works again');
    ok((await text(page, '#saveNote')).startsWith('Saved on this device'), 'and only then is it called saved');
    eq(JSON.parse(await stored(page)).data.step, 4, 'with the latest step');
    await page.context().close();
  }
  for (const [label, raw] of [['damaged text', '{"v":1,"data":{"preset":'], ['a newer page\'s record', JSON.stringify({ v: 2, data: { preset: 'grain-machines', step: 2 } })], ['a record of the wrong shape', JSON.stringify({ v: 1, data: { preset: 'nowhere', custom: null, step: 99 } })]]) {
    const page = await open({ store: [[KEY, raw]] });
    ok(await page.isVisible('#saveBlock'), `${label}: the page says it cannot read it`);
    ok((await text(page, '#saveBlockText')).includes('left exactly as they are'), `${label}: and that it is left alone`);
    eq(await page.evaluate(() => window.__ppf.blockReason()), 'unreadable', `${label}: blocked`);
    await click(page, '#nextBtn'); await click(page, '#nextBtn');
    eq(await stored(page), raw, `${label}: nothing was written over it`);
    eq(await cur(page), 2, `${label}: the page works on`);
    await click(page, '#blockReplace');
    ok(await page.isHidden('#saveBlock'), `${label}: Replace clears the message`);
    eq(JSON.parse(await stored(page)).data.step, 2, `${label}: and then it is written`);
    await page.context().close();
  }
  {
    // two tabs: a change made in the other is asked about, never overwritten
    const a = await open({ store: [[KEY, rec({ step: 1 })]] });
    const ctx2 = a.context(); const b = await ctx2.newPage(); await b.goto(URL, { waitUntil: 'load' }); await settle(b, 250);
    await click(b, '#nextBtn'); await click(b, '#nextBtn');   // the other tab writes step 3
    await settle(a, 200);
    ok(await a.isVisible('#saveBlock') && (await text(a, '#saveBlockText')).includes('Another tab has changed'), 'the first tab hears of the change');
    const theirs = await stored(a);
    await click(a, '#nextBtn');
    eq(await stored(a), theirs, 'and writes nothing over it');
    await click(a, '#blockUseOther');
    eq(await cur(a), 3, 'Use the other tab\'s settings loads them');
    await click(a, '#nextBtn');
    eq(JSON.parse(await stored(a)).data.step, 4, 'and then saving works again');
    await click(b, '#nextBtn');
    ok(await b.isVisible('#saveBlock'), 'the other tab is asked in turn');
    await click(b, '#blockSaveMine');
    eq(JSON.parse(await stored(b)).data.step, 4, 'Save mine over them writes');
    await a.context().close();
  }

  // ---- 360 px, touch targets ----
  {
    const page = await open({ width: 360, height: 740 });
    const w360 = async (m) => { const r = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); ok(r[0] <= r[1], `360 px does not scroll sideways: ${m} (${r[0]} > ${r[1]})`); };
    await w360('first visit');
    for (const s of [1, 3, 4, 5]) { await step(page, s); await w360('step ' + (s + 1)); }
    await page.evaluate(() => { document.getElementById('customBox').open = true; });
    await w360('the form open');
    await page.fill('#f_c0name', 'x'.repeat(24)); await page.fill('#f_ga', 'y'.repeat(24)); await click(page, '#useCustomBtn'); await w360('long names');
    await page.fill('#f_c0workers', '0'); await click(page, '#useCustomBtn'); await w360('with errors showing');
    const small = await page.$$eval('button, select, input:not([type="checkbox"])', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || r.width < 43.5) && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden' && !e.classList.contains('sr-only') && !(e.id && /^(crQ|crP)$/.test(e.id)); }).map(e => (e.id || e.textContent.slice(0, 20)) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
    eq(small, [], 'every button, box and list is 44 px or more');
    for (const [id, st] of [['grain-machines', 4], ['better-at-both', 5], ['equal-costs', 5]]) {
      await page.evaluate(([k, p, n]) => { localStorage.setItem(k, JSON.stringify({ v: 1, data: { preset: p, custom: null, step: n, rate: null, lots: null } })); }, [KEY, id, st]);
      await page.reload({ waitUntil: 'load' }); await settle(page, 200); await w360(id + ' at 360');
      const m = await probe(page); ok(m.problems.length === 0, `360 px ${id}: no text outside its box, no label on a line: ${m.problems.slice(0, 3).join(' / ')}`);
    }
    await stageOn(page); await w360('stage at 360');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the page itself (not the stage): text inside its boxes at the three sizes ----
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    for (const [id, s] of [['grain-machines', 4], ['better-at-both', 5], ['equal-costs', 5]]) {
      await page.evaluate(([k, p, st]) => { localStorage.setItem(k, JSON.stringify({ v: 1, data: { preset: p, custom: null, step: st, rate: null, lots: null } })); }, [KEY, id, s]);
      await page.reload({ waitUntil: 'load' }); await settle(page, 200);
      const m = await probe(page); ok(m.problems.length === 0, `the page ${id} ${w}x${h}: ${m.problems.slice(0, 3).join(' / ')}`);
    }
    await page.context().close();
  }

  // ---- the worksheet and its key ----
  for (const id of ['grain-machines', 'better-at-both', 'equal-costs']) {
    const page = await open({ store: [[KEY, rec({ preset: id, step: 5 })]] });
    const spec = PR.byId(id).spec;
    const d = M.defaultTrade(spec); const full = SH.build(spec, d ? d.rate : null, d ? d.lots : 0);
    const pdfNow = async () => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
    const dom = () => page.evaluate(() => ({
      sheets: document.querySelectorAll('#printArea .ppf-sheet:not(.keysheet)').length, keys: document.querySelectorAll('#printArea .keysheet').length,
      tables: document.querySelectorAll('#printArea table').length, graphs: document.querySelectorAll('#printArea svg').length, blankCells: document.querySelectorAll('#printArea td.blank').length,
      title: (document.querySelector('#printArea h3') || {}).textContent,
      keyAnswers: [...document.querySelectorAll('#printArea .keysheet .ka')].map(e => e.textContent), keyRows: [...document.querySelectorAll('#printArea .keysheet tbody tr')].map(r => [...r.children].map(c => c.textContent)),
      questions: [...document.querySelectorAll('#printArea .tq .tqtext')].map(e => e.textContent), ticks: [...document.querySelectorAll('#printArea .gbox svg')].map(s => [...s.querySelectorAll('.ppf-tick')].map(t => t.textContent)),
      calls: window.__printCalls }));
    // the worksheet with the key as its last page
    await click(page, '#withKey'); await click(page, '#printWBtn');
    const both = await dom(), pBoth = pdfPages(await pdfNow());
    eq([both.sheets, both.keys, both.tables, both.graphs, both.blankCells], [1, 1, 2, 4, 8], `${id}: the worksheet and the key: two tables, four graphs, eight blank cells`);
    eq(both.title, 'Trade and Opportunity Cost', `${id}: the first thing on the first page is the title`);
    eq(both.keyAnswers, full.key.answers.map(a => a.n + '.' + a.text), `${id}: the key on paper is the model's key`);
    eq(both.keyRows, full.key.tableRows, `${id}: and its table`);
    eq(both.questions.map(q => q.replace(/^\d+\./, '')), full.questions.map(q => q.text), `${id}: the questions are the model's`);
    both.ticks.forEach((t, k) => ok(t.length >= 3, `${id}: graph ${k + 1} has numbered axes`));
    // the worksheet alone, then the key alone
    await click(page, '#withKey'); await click(page, '#printWBtn');
    const w = await dom(), pW = pdfPages(await pdfNow());
    eq([w.sheets, w.keys], [1, 0], `${id}: Print worksheet leaves the key off unless ticked`);
    await click(page, '#printKBtn');
    const k = await dom(), pK = pdfPages(await pdfNow());
    eq([k.sheets, k.keys, k.calls], [0, 1, 3], `${id}: Print answer key prints the key alone`);
    ok(pW >= 1 && pW <= 2, `${id}: the worksheet is ${pW} pages`);
    ok(pK >= 1 && pK <= 2, `${id}: the key is ${pK} pages`);
    eq(pBoth, pW + pK, `${id}: the key starts on its own page and leaves no blank page (${pW} + ${pK} = ${pBoth})`);
    await click(page, '#previewWBtn'); ok(await page.isVisible('.pk-preview'), `${id}: Preview opens`); await page.click('.pk-preview-close'); await settle(page, 100);
    if (process.env.PPF_SAVE_PDF) { await click(page, '#withKey'); await click(page, '#printWBtn'); fs.writeFileSync(path.join(process.env.PPF_SAVE_PDF, `${id}-worksheet-and-key.pdf`), await pdfNow()); }
    eq(page.__errs, [], `${id}: no page errors`);
    await page.context().close();
  }
  {
    // a chosen rate and amount are the ones printed; custom numbers print too
    const page = await open({ store: [[KEY, rec({ step: 4, rate: { p: 1, q: 3 }, lots: 2 })]] });
    await click(page, '#printKBtn');
    const t = await page.$$eval('#printArea .keysheet .ka', e => e.map(x => x.textContent).join(' '));
    ok(t.includes('Aurelia sells 6 tons of grain to Brightmoor and gets 2 machines back'), 'the printed key uses the trade on the board: ' + t.slice(0, 200));
    await click(page, '#previewWBtn');
    ok((await page.$$eval('#printArea .tqtext', e => e.map(x => x.textContent).join(' '))).includes('3 tons of grain for 1 machine. They make that trade 2 times.'), 'and so does the worksheet');
    await page.context().close();
  }

  // ================= fix pass 1 (AI-490) =================
  const mkSpec = (n0, w0, a0, b0, n1, w1, a1, b1, ga = 'grain', gb = 'cloth') => ({ goods: { a: M.plain(ga), b: M.plain(gb) }, countries: [{ name: n0, workers: w0, perWorker: { a: a0, b: b0 } }, { name: n1, workers: w1, perWorker: { a: a1, b: b1 } }] });
  const load = (page, sp, st, rate = null, lots = null) => page.evaluate(([x, a, b, c]) => window.__ppf.load(x, a, b, c), [sp, st, rate, lots]);

  // 1. "Use these numbers" with countries that make too little to trade says so at the fields, keeps the old numbers, never throws
  {
    const page = await open();
    await page.evaluate(() => { document.getElementById('customBox').open = true; });
    const set = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill('#f_' + k, String(v)); };
    await set({ c0name: 'Tiny', c0workers: 1, c0a: 1, c0b: 1, c1name: 'Small', c1workers: 1, c1a: 1, c1b: 2 });
    await click(page, '#useCustomBtn');
    ok((await text(page, '#e_spec')).includes('too little to trade'), 'too little to trade: said at the fields: ' + await text(page, '#e_spec'));
    eq(await page.$eval('#h0', h => h.textContent), 'Aurelia', 'the old numbers stay on the board');
    eq(await stored(page), null, 'and nothing is stored');
    ok((await text(page, '#live')).includes('too little'), 'and it is spoken');
    eq(page.__errs, [], 'no page error');
    const n = await page.evaluate(async () => {
      let bad = 0, shown = 0;
      const rnd = m => 1 + Math.floor(Math.random() * m);
      window.addEventListener('error', () => bad++);
      for (let t = 0; t < 2000; t++) {
        const v = { c0name: 'A', c0workers: rnd(3), c0a: rnd(3), c0b: rnd(3), c1name: t % 7 === 0 ? 'a' : 'B', c1workers: rnd(3), c1a: rnd(3), c1b: rnd(3), ga: 'x', gb: t % 11 === 0 ? 'X' : 'y' };
        for (const k in v) document.getElementById('f_' + k).value = String(v[k]);
        try { document.getElementById('useCustomBtn').click(); } catch (e) { bad++; }
        if (document.getElementById('e_spec').textContent) shown++;
      }
      return { bad, shown };
    });
    eq(n.bad, 0, 'no error over 2,000 random entries of the form'); ok(n.shown > 20, 'and the "too little" line was shown a good many times (' + n.shown + ')');
    eq(page.__errs, [], 'no page error after the random entries');
    await page.context().close();
  }
  // 2. nothing of a later step at step 1: the menu, the blurb, the announcements, the aria-labels
  {
    for (const p of PR.PRESETS) {
      const page = await open({ store: [[KEY, rec({ preset: p.id, step: 0 })]] });
      const t = await page.evaluate(() => {
        const tt = document.getElementById('teacherText').textContent.slice(0, 30);
        const bar = document.getElementById('steps');
        const vis = [document.body.innerText.replace(bar.innerText, '')];
        document.querySelectorAll('[aria-label]').forEach(e => vis.push(e.getAttribute('aria-label')));
        document.querySelectorAll('#presets button').forEach(b => vis.push(b.textContent));
        vis.push(document.getElementById('live').textContent);
        return { text: vis.join(' | '), open: document.getElementById('teacherBox').open, teacherVisible: document.body.innerText.includes(tt) };
      });
      ok(!/better at both|equal|lower opportunity|comparative|absolute|advantage|specializ|\bgain|each has the/i.test(t.text), `${p.id}: nothing of a later step on the page at step 1: ${(t.text.match(/.{30}(better at both|equal|lower opportunity|comparative|absolute|advantage|specializ|\bgain).{30}/i) || [''])[0]}`);
      ok(!t.open && !t.teacherVisible, `${p.id}: "For the teacher" is closed at first`);
      eq(await page.$$eval('#presets button', b => b.filter(x => !x.hidden).map(x => x.textContent)), PR.PRESETS.map(x => PR.label(x)), `${p.id}: the menu names the countries`);
      await page.evaluate(() => { document.getElementById('teacherBox').open = true; });
      ok((await text(page, '#teacherText')).length > 40, `${p.id}: the teacher can read what it is for`);
      await page.context().close();
    }
    const page = await open();
    await click(page, '#presets button[data-id="equal-costs"]');
    ok(!/equal|better at both|\bgain/i.test(await text(page, '#live')), 'the announcement of a scenario says nothing of its point: ' + await text(page, '#live'));
    ok((await text(page, '#live')).includes('Ostrel and Quillon'), 'it names the countries');
    await page.context().close();
  }
  // 3. a refusal goes away with every change
  {
    const page = await open({ store: [[KEY, rec({ step: 4 })]] });
    const refuse = async () => { await page.selectOption('#rateSel', await page.$eval('#rateSel', s => s.options[0].value)); await settle(page, 100); ok((await text(page, '#refusal')).startsWith('Not allowed'), 'a refusal is showing'); };
    const gone = async (what) => { eq(await text(page, '#refusal'), '', 'the refusal is gone after ' + what); ok(await page.isVisible('#topCaption'), 'and the caption is back after ' + what); };
    await refuse(); await click(page, '#backBtn'); await gone('a step change');
    await click(page, '#nextBtn'); await refuse(); await click(page, '#presets button[data-id="mirror"]'); await gone('another scenario');
    await step(page, 4); await refuse(); await page.selectOption('#rateSel', await page.$eval('#rateSel', s => [...s.options].find(o => !/not allowed/.test(o.textContent) && o.value !== s.value).value)); await settle(page, 100); await gone('a good rate');
    await refuse(); await page.evaluate(() => { document.getElementById('customBox').open = true; }); await page.fill('#f_c0name', 'Newland'); await click(page, '#useCustomBtn'); await gone('your own numbers');
    await page.fill('#f_c0name', 'Oldland'); await click(page, '#useCustomBtn');
    await step(page, 4); await refuse(); await click(page, '#undoBtn'); await gone('Undo');
    await step(page, 4); await refuse(); await click(page, '#forgetBtn'); await gone('Forget');
    await step(page, 4); await refuse(); await page.reload({ waitUntil: 'load' }); await settle(page, 200); await gone('a reload');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  // 4. a refused rate: the graphs stay a readable size, the labels on nothing, the world line in the window
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    const sp = mkSpec('Northumbrian Free Cities', 30, 10, 3, 'Westmarch-on-the-Thorne', 40, 4, 8, 'yards of woollen cloth', 'barrels of salted herring'.slice(0, 24));
    await load(page, sp, 4); await stageOn(page);
    await page.selectOption('#rateSel', await page.$eval('#rateSel', s => s.options[0].value)); await settle(page, 200);
    ok((await text(page, '#refusal')).startsWith('Not allowed'), `${w}x${h}: the refusal shows`);
    const m = await probe(page);
    ok(m.problems.length === 0, `${w}x${h}: with a refusal showing: ${m.problems.slice(0, 3).join(' / ')}`);
    const hs = await page.$$eval('.chartbox', b => b.map(x => x.clientHeight));
    ok(hs.every(x => x >= 250), `${w}x${h}: the graphs keep a readable height with a refusal (${hs})`);
    ok(await page.$eval('#worldLine', e => e.getBoundingClientRect().bottom <= window.innerHeight), `${w}x${h}: the world line is in the window`);
    await page.context().close();
  }
  // 5. the label collisions the second reader found
  {
    const page = await open();
    await stageOn(page);
    const cases = [
      ['100 workers 10/9 against 100 9/9', mkSpec('A', 100, 10, 9, 'B', 100, 9, 9), null, null],
      ['large numbers, long names, at Trade', mkSpec('Northumbrian Free Cities', 1000, 100, 99, 'Westmarch-on-the-Thorne', 900, 99, 100, 'yards of woollen cloth', 'barrels of herring'), null, null],
    ];
    for (const [label, sp] of cases) for (let st = 0; st <= 5; st++) { await load(page, sp, st); await settle(page, 60); const m = await probe(page); ok(m.problems.length === 0, `${label}, step ${st + 1}: ${m.problems.slice(0, 3).join(' / ')}`); }
    const pg2 = await open({ width: 1024, height: 768 }); await stageOn(pg2);
    for (const [id, rate] of [['grain-machines', { p: 1, q: 10 }], ['grain-machines', { p: 1, q: 2 }], ['better-at-both', { p: 1, q: 1 }], ['better-at-both', { p: 2, q: 1 }]]) {
      await page.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify({ v: 1, data: { preset: x, custom: null, step: 5, rate: null, lots: null } })), [KEY, id]);
      await load(pg2, PR.byId(id).spec, 5, rate, 2); await settle(pg2, 60);
      const m = await probe(pg2); ok(m.problems.length === 0, `${id} at an end rate ${rate.p}/${rate.q}, 1024x768: ${m.problems.slice(0, 3).join(' / ')}`);
    }
    await pg2.context().close(); await page.context().close();
    // 500 more, drawn at random, at every step, at the two sizes (the long run is _random-layout.mjs)
    const page2 = await open({ width: 1280, height: 720 });
    await stageOn(page2);
    let seed = 12345; const rnd = m => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return 1 + (seed % m); };
    let bad = 0, n = 0;
    for (let t = 0; t < 40; t++) {
      const big = t % 4 === 0, sp = mkSpec(t % 3 ? 'Aland' : 'The Grand Duchy of Ostmark', rnd(big ? 900 : 30), rnd(12), rnd(12), 'Bland', rnd(big ? 900 : 30), rnd(12), rnd(12));
      if (M.validate(sp).length || !M.tradeRange(sp).exists) continue;
      for (let st = 0; st <= 5; st++) { await load(page2, sp, st); const m = await probe(page2); n++; if (m.problems.length) { bad++; if (bad < 4) console.log('  FAIL random ' + JSON.stringify(sp.countries) + ' step ' + (st + 1) + ': ' + m.problems.slice(0, 2).join(' / ')); } }
    }
    ok(bad === 0 && n > 100, `40 random scenarios: every step clean (${n} runs, ${bad} with a problem)`);
    await page2.context().close();
  }
  // 7 and 8. focus after Undo, Forget, the two tab buttons; announcements name the country
  {
    const page = await open();
    await page.evaluate(() => { document.getElementById('customBox').open = true; });
    await page.fill('#f_c0name', 'First'); await click(page, '#useCustomBtn');
    await page.fill('#f_c0name', 'Second'); await click(page, '#useCustomBtn');
    await click(page, '#undoBtn');
    ok(await page.evaluate(() => document.activeElement !== document.body && document.activeElement.offsetParent !== null), 'focus is on something visible after Undo (' + await page.evaluate(() => document.activeElement.id) + ')');
    ok((await text(page, '#live')).includes('earlier numbers are back'), 'Undo is announced');
    await click(page, '#forgetBtn');
    ok(await page.evaluate(() => document.activeElement !== document.body && document.activeElement.offsetParent !== null), 'focus is on something visible after Forget');
    ok((await text(page, '#live')).includes('forgotten'), 'Forget is announced');
    await page.context().close();
    const a = await open({ store: [[KEY, rec({ step: 1 })]] });
    const b = await a.context().newPage(); await b.goto(URL, { waitUntil: 'load' }); await settle(b, 250); await click(b, '#nextBtn'); await settle(a, 200);
    await click(a, '#blockUseOther');
    ok(await a.evaluate(() => document.activeElement !== document.body && document.activeElement.offsetParent !== null), 'focus is kept after "Use the other tab\'s settings"');
    await click(b, '#nextBtn'); await click(a, '#nextBtn'); await settle(a, 100);
    if (await a.isVisible('#blockSaveMine')) { await click(a, '#blockSaveMine'); ok(await a.evaluate(() => document.activeElement !== document.body && document.activeElement.offsetParent !== null), 'focus is kept after "Save mine over them"'); }
    await a.context().close();
    const c = await open();
    await click(c, '#steps button[data-step="3"]');
    const live = await text(c, '#live'); ok(live.includes('Aurelia: ') && live.includes('Brightmoor: '), 'each line of an announcement names its country: ' + live);
    await c.context().close();
  }
  // 9 (the model side of key question 8 is in ppf-model.test.mjs); what full specialization costs the world
  {
    const sp = mkSpec('Smallville', 2, 3, 6, 'Largeton', 1000, 10, 5, 'cloth', 'herring');
    ok(M.lossWarning(sp) !== '', 'the model sees that full specialization leaves the world with less');
    const page = await open();
    await load(page, sp, 3); ok((await text(page, '#topCaption')).includes(M.lossWarning(sp)), 'Specialize says it: ' + await text(page, '#topCaption'));
    await load(page, sp, 5); ok((await text(page, '#topCaption')).includes(M.lossWarning(sp)), 'Gains says it');
    await load(page, PR.byId('grain-machines').spec, 5); ok(!(await text(page, '#topCaption')).includes('world ends up making less'), 'and an ordinary pair does not hear it');
    await page.context().close();
  }
  // notes: wording, widths, shapes
  {
    const page = await open({ store: [[KEY, rec({ step: 0 })]] });
    const t0 = await text(page, '#topCaption'); ok(t0.includes('the most a country can make') && t0.includes('half its workers’ time') && !/effort/.test(t0), 'step 1: the frontier is the most it can make; half the workers’ time');
    await step(page, 4);
    ok(!(await page.$$eval('#rateSel option', o => o.map(x => x.textContent).join(' '))).match(/gain/i), 'the rate menu says nothing of gain before Gains is open');
    ok(!/\bgain/i.test(await page.$eval('#wordList', l => l.textContent)), 'nor does the words list at Trade');
    ok(!/\blots?\b/i.test(await page.evaluate(() => document.body.innerText)), 'the page says "times", never "lots"');
    await page.fill('#lots', '1'); 
    // the board's amount is 0: the sheet says it uses its own example
    await page.fill('#lots', '0'); await page.dispatchEvent('#lots', 'change'); await settle(page, 100);
    await click(page, '#printKBtn');
    ok((await page.$eval('#printArea', e => e.textContent)).includes('own example, because the amount on the board was 0'), 'the sheet says it used its own example trade');
    await page.context().close();
    const p2 = await open({ width: 1280, height: 720 });
    const big = mkSpec('Aland', 1000, 100, 99, 'Bland', 900, 99, 100, 'a quite long first good', 'a quite long second good');
    await load(p2, big, 4, null, null); await stageOn(p2);
    const info = await p2.evaluate(() => { const l = document.getElementById('lots'); return { v: l.value, fits: l.scrollWidth <= l.clientWidth, vw: String(l.value).length }; });
    ok(info.fits, 'a five-digit amount is whole in the box (' + info.v + ')');
    ok((await p2.$$eval('.ppf-axis-title', t => t.length)) > 4, 'long axis names are on two lines, not cut');
    const hh = await p2.$$eval('.chartbox', b => b.map(x => x.clientHeight)); eq(hh[0], hh[1], 'both graphs are the same height');
    ok((await probe(p2)).problems.length === 0, 'and nothing collides with the long names');
    await p2.context().close();
    const p3 = await open({ width: 1280, height: 720, store: [[KEY, rec({ step: 2 })]] });
    await stageOn(p3);
    const hs3 = await p3.$$eval('.chartbox', b => b.map(x => x.clientHeight)); eq(hs3[0], hs3[1], 'same-scale graphs are the same height even when the lines under them differ in length');
    await click(p3, '#exitBtn');
    eq(await p3.$$eval('summary', ss => ss.filter(x => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 43.5).map(x => x.textContent + ' ' + x.getBoundingClientRect().height)), [], 'every summary is a 44 px target');
    await p3.context().close();
    const fsx = fs.readFileSync(path.join(site, 'Tools/164-trade-ppf.html'), 'utf8') + fs.readFileSync(path.join(site, 'Tools/board-check/index-rows.json'), 'utf8') + fs.readFileSync(path.join(site, 'README.md'), 'utf8');
    ok(!/watch both end up beyond/.test(fsx), 'no card, row or README promises that both end up beyond their frontiers');
  }

  // ---- axe ----
  for (const [label, o] of [['light', {}], ['dark', { dark: true }]]) {
    const page = await open({ ...o, store: [[KEY, rec({ step: 4 })]] });
    const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe is clean (${label}): ${JSON.stringify(v).slice(0, 300)}`);
    await stageOn(page); await step(page, 5);
    const v2 = await a11yScan(page); eq(v2.map(x => x.id), [], `axe is clean on the stage (${label})`);
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
