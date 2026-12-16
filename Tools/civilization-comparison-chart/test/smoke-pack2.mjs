// smoke-pack2.mjs — 096 Civilization Comparison Chart's pack 2 and its "Make trading cards" (WH22, AI-392),
// driven in Chromium.
//
//   node Tools/civilization-comparison-chart/test/smoke-pack2.mjs   (npm run test:civ-chart-pack2)
//
// Pins: the picker is two groups, "Ancient" (7) and "Classical and medieval" (8), each a fieldset with a
// legend; a first visit still shows the seven ancient civilizations, and a setting stored before pack 2
// loads as stored; an eighth tick is refused with a message saying why; a pack 2 pick prints as
// "Comparing civilizations" (an all-ancient pick keeps "Comparing ancient civilizations"). Four new
// civilizations ticked and "Make trading cards" pressed open 064 in a new tab, which saves a 4-card deck
// under the new name "Civilizations from 096" (and "... (shared)" the second time), each card with its
// dates and two facts, at 064's reference size. Every one of the fifteen civilizations' cards fits its
// face in 064's print at that size (the measurement 064's smoke-card-size.mjs makes for its sample
// decks), under the local fonts and under DejaVu Sans (CI's); at the standard size the suite only prints
// how many backs overflow, which is why the deck arrives at the reference size. Every text element of the page stays inside its card at 1024x768, 1280x720 and 1920x1080 in
// every view, the category view's words are at least 24 px at 1280x720, and at 360 px wide the page
// does not scroll sideways.
//
// Port 10150. Exits 1 on any failure.
/* global CccModel -- 096's page global, read inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10150;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/096-civilization-comparison-chart.html`;
const ANCIENT = ['sumer', 'egypt', 'indus', 'china', 'greece', 'rome', 'maya'];
const PACK2 = ['han', 'gupta', 'byzantium', 'abbasid', 'mali', 'aztec', 'inca', 'japan'];
const IN = 96, PAGE_MARGIN = 0.3;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  await page.addInitScript(([settings]) => {
    window.print = () => {};
    if (settings && localStorage.getItem('ccc:settings') === null) localStorage.setItem('ccc:settings', settings);
  }, [opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const cols = page => page.$$eval('#chartScroll thead th[scope="col"]', ths => ths.slice(1).map(th => th.firstChild.textContent));

/* Every text-bearing element inside each card stays inside that card, and nothing is cut off sideways. */
const outside = page => page.evaluate(() => {
  const out = [];
  document.querySelectorAll('.card').forEach(card => {
    if (card.closest('[hidden]')) return;
    const cr = card.getBoundingClientRect();
    card.querySelectorAll('h1, h2, h3, p, label, legend, button, select, th, td, li, span, caption').forEach(e => {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest('.chart-scroll')) return;
      if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.top < cr.top - 1 || r.bottom > cr.bottom + 1)
        out.push(e.tagName + ' "' + e.textContent.trim().slice(0, 30) + '" leaves its card');
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')
        out.push(e.tagName + ' "' + e.textContent.trim().slice(0, 30) + '" is cut off sideways');
    });
  });
  /* The chart scrolls sideways on purpose; inside it, no cell's text spills out of the cell. */
  document.querySelectorAll('.chart-scroll th, .chart-scroll td').forEach(c => {
    if (c.scrollWidth > c.clientWidth + 1) out.push('chart cell "' + c.textContent.trim().slice(0, 30) + '" overflows');
  });
  /* No two picker labels overlap. */
  const labs = [...document.querySelectorAll('#civBoxes label')].map(l => l.getBoundingClientRect());
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const a = labs[i], b = labs[j];
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('picker labels ' + i + ' and ' + j + ' overlap');
  }
  return out;
});

try {
  console.log('096 pack 2: grouped picker, defaults, eighth refused, Make trading cards to 064, fit, layout');

  // ---- the grouped picker and the defaults ----
  {
    const page = await open();
    eq(await page.$$eval('#civBoxes fieldset.era', fs => fs.map(f => [f.querySelector('legend').textContent, [...f.querySelectorAll('input')].map(i => i.value)])),
      [['Ancient', ANCIENT], ['Classical and medieval', PACK2]], 'two groups, each a fieldset with a legend, in chart order');
    eq(await cols(page), ['Mesopotamia (Sumer)', 'Ancient Egypt', 'Indus Valley', 'Shang and Zhou China', 'Ancient Greece', 'Rome', 'Maya'], 'a first visit still shows the seven ancient civilizations');
    await page.click('#civ-han'); await settle(page, 50);
    ok(!(await page.$eval('#civ-han', c => c.checked)), 'an eighth tick is refused: the box stays clear');
    ok(/Up to 7/.test(await page.$eval('#note', n => n.textContent)) && await page.$eval('#note', n => n.classList.contains('error')), 'with a message saying why');
    eq((await cols(page)).length, 7, 'and the chart still has seven');
    for (const k of ['indus', 'china', 'greece', 'rome']) { await page.uncheck('#civ-' + k); await settle(page, 30); }
    for (const k of ['han', 'abbasid']) { await page.check('#civ-' + k); await settle(page, 30); }
    await page.uncheck('#civ-maya'); await settle(page, 30);
    eq(await cols(page), ['Mesopotamia (Sumer)', 'Ancient Egypt', 'Han China', 'Abbasid Caliphate'], 'a mixed pick, in chart order');
    await page.click('#printBtn'); await settle(page, 100);
    ok(/^Comparing civilizations: GRAPES/.test(await page.$eval('#printArea .ccc-sheet h3', h => h.textContent)), 'a pick with pack 2 in it prints as "Comparing civilizations"');
    await page.click('#allBtn'); await settle(page, 50);
    eq((await cols(page)).length, 7, '"The seven ancient" puts the default seven back');
    await page.click('#printBtn'); await settle(page, 100);
    ok(/^Comparing ancient civilizations: GRAPES/.test(await page.$eval('#printArea .ccc-sheet h3', h => h.textContent)), 'an all-ancient pick keeps "Comparing ancient civilizations"');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  {
    const old = { civs: ['indus', 'china', 'maya'], view: 'blank', category: 'religion', print: 'filled' };
    const page = await open({ settings: old });
    eq([await cols(page), await page.$eval('#viewBlank', r => r.checked), await page.$eval('#printFilledRadio', r => r.checked)],
      [['Indus Valley', 'Shang and Zhou China', 'Maya'], true, true], 'a setting stored before pack 2 loads as it was stored');
    await page.context().close();
  }

  // ---- Make trading cards: four new ones to 064 ----
  {
    const page = await open({ settings: { civs: ['han', 'mali', 'aztec', 'inca'] } });
    eq(await cols(page), ['Han China', 'Mali Empire', 'Aztec Empire', 'Inca Empire'], 'four pack 2 civilizations on the chart');
    const [tab] = await Promise.all([page.context().waitForEvent('page'), page.click('#cardsBtn')]);
    await tab.waitForLoadState('load'); await tab.waitForTimeout(600);
    ok(/Trading Card Maker/.test(await page.$eval('#note', n => n.textContent)) && !(await page.$eval('#note', n => n.classList.contains('error'))), '096 says where the cards went');
    eq(new globalThis.URL(tab.url()).pathname, '/Tools/064-historical-trading-card-maker.html', 'the new tab is 064');
    eq(await tab.inputValue('#deckSelect'), 'Civilizations from 096', '064 opened a new deck named "Civilizations from 096"');
    eq(await tab.textContent('#entryCount'), '4', 'holding four cards');
    eq(await tab.inputValue('#cardSize'), 'reference', 'at 064\'s reference size, where every card\'s back fits');
    const saved = await tab.evaluate(() => JSON.parse(localStorage.getItem('htcm:data:Civilizations from 096')));
    eq(saved.cards.map(c => [c.name, c.stats[0].label, c.facts.length, c.meta.rarity]),
      [['Han China', 'Dates', 2, 'epic'], ['Mali Empire', 'Dates', 2, 'epic'], ['Aztec Empire', 'Dates', 2, 'epic'], ['Inca Empire', 'Dates', 2, 'epic']],
      'saved there: a card each, its dates as a stat, two facts (geography, achievements), epic');
    ok(!tab.url().includes('deck='), '064 consumed the link (a refresh cannot import it twice)');
    const [tab2] = await Promise.all([page.context().waitForEvent('page'), page.click('#cardsBtn')]);
    await tab2.waitForLoadState('load'); await tab2.waitForTimeout(600);
    eq(await tab2.inputValue('#deckSelect'), 'Civilizations from 096 (shared)', 'a second send is a second new deck, never over the first');
    eq(page.__errs, [], 'no page errors on 096');
    await page.context().close();
  }

  // ---- every civilization's card fits its face in 064's print, standard and reference ----
  {
    const page = await open();
    for (const [label, keys] of [['the seven ancient', ANCIENT], ['pack 2, first seven', PACK2.slice(0, 7)], ['pack 2, the eighth', PACK2.slice(7)]]) {
      const link = await page.evaluate(keys => {
        const civs = keys.map(k => { const c = CccModel.civ(k); return { name: c.name, dates: c.dates, geography: c.cells.geography, achievements: c.cells.achievements }; });
        return Handoffs.url(Handoffs.from('civilization-comparison-chart')[0], { civs }).url;
      }, keys);
      const tab = await page.context().newPage();
      await tab.addInitScript(() => { window.print = () => {}; });
      await tab.goto(link, { waitUntil: 'load' }); await tab.waitForTimeout(500);
      eq(await tab.inputValue('#cardSize'), 'reference', `${label}: the deck arrives at the reference size`);
      for (const size of ['reference', 'standard']) {
        await tab.selectOption('#cardSize', size); await tab.waitForTimeout(200);
        if (size === 'reference') eq(await tab.locator('#entriesWrap .warn-badge', { hasText: 'clip' }).count(), 0, `${label}: no card carries the "stats clip" badge (${size})`);
        await tab.click('#printBtn'); await tab.waitForTimeout(300);
        const bad = await tab.evaluate(({ inch, margin }) => {
          const probe = document.getElementById('printArea').cloneNode(true);
          probe.id = 'printAreaProbe';
          Object.assign(probe.style, { display: 'block', position: 'absolute', left: '-10000px', top: '0', width: (8.5 - margin * 2) * inch + 'px' });
          document.body.appendChild(probe);
          const out = [];
          const faces = [...probe.querySelectorAll('.trading-card:not(.blank)')];
          faces.forEach((card, i) => {
            const name = (card.querySelector('.cname') || {}).textContent || ('back ' + i);
            const cr = card.getBoundingClientRect();
            if (card.scrollHeight > card.clientHeight + 1) out.push(name + ': content taller than the card');
            const stats = card.querySelector('.cstats');
            if (stats && stats.scrollHeight > stats.clientHeight + 1) out.push(name + ': stats clip');
            card.querySelectorAll('.cname, .cstats div, .cfacts li, .cset, .cset span').forEach(el => {
              const r = el.getBoundingClientRect();
              if (!r.width && !r.height) return;
              if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.top < cr.top - 1 || r.bottom > cr.bottom + 1)
                out.push(name + ': "' + el.textContent.trim().slice(0, 40) + '" sticks out of the card');
            });
          });
          probe.remove();
          return { faces: faces.length, out };
        }, { inch: IN, margin: PAGE_MARGIN });
        eq(bad.faces, keys.length * 2, `${label}: a front and a back for each (${size})`);
        if (size === 'reference') ok(bad.out.length === 0, `${label}: every face fits its card (${size}): ` + JSON.stringify(bad.out.slice(0, 4)));
        else console.log(`  note: ${label} at the standard size: ${bad.out.length} overflow(s) (not asserted; the deck arrives at the reference size)`);
      }
      await tab.close();
    }
    await page.context().close();
  }

  // ---- text stays inside its container at three sizes, in every view ----
  for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
    for (const [name, settings] of [
      ['the default seven, filled', null],
      ['seven of pack 2, filled', { civs: PACK2.slice(0, 7), view: 'filled' }],
      ['seven of pack 2, blank', { civs: PACK2.slice(1), view: 'blank' }],
    ]) {
      const page = await open({ width: w, height: h, settings });
      const out = await outside(page);
      ok(out.length === 0, `${w}x${h}, ${name}: every text element stays inside its card: ` + JSON.stringify(out.slice(0, 4)));
      await page.context().close();
    }
    for (const cat of ['geography', 'religion', 'achievements', 'politics', 'economics', 'society']) {
      for (const civs of [PACK2.slice(0, 7), [PACK2[7], ...ANCIENT.slice(0, 6)]]) {
        const page = await open({ width: w, height: h, settings: { civs, view: 'category', category: cat } });
        for (let i = 0; i < 7; i++) { await page.click('#revealBtn'); }
        await settle(page, 50);
        const out = await outside(page);
        ok(out.length === 0, `${w}x${h}, category ${cat}, ${civs[0]}...: every revealed card's text stays inside it: ` + JSON.stringify(out.slice(0, 4)));
        if (w === 1280 && h === 720) {
          const small = await page.evaluate(() => [...document.querySelectorAll('#categoryCard h2, #categoryCard h2 span, .cat-card h3, .cat-card .dates, .cat-card .cell')]
            .filter(e => parseFloat(getComputedStyle(e).fontSize) < 24).map(e => e.textContent.slice(0, 30)));
          eq(small, [], `1280x720, category ${cat}: the projected words are all at least 24 px`);
        }
        await page.context().close();
      }
    }
  }
  {
    const page = await open({ width: 1280, height: 720, settings: { civs: PACK2.slice(0, 4), view: 'category' } });
    const small = await page.$$eval('.cat-card button', bs => bs.filter(b => parseFloat(getComputedStyle(b).fontSize) < 24).length);
    eq(small, 0, '1280x720: the hidden cards\' Reveal buttons are at least 24 px too');
    await page.context().close();
  }

  // ---- 360 px wide: no sideways scroll ----
  for (const settings of [null, { civs: PACK2.slice(0, 7), view: 'category' }]) {
    const page = await open({ width: 360, height: 740, settings });
    if (settings) { for (let i = 0; i < 7; i++) await page.click('#revealBtn'); await settle(page, 50); }
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw <= cw, `360 px, ${settings ? 'category view' : 'first visit'}: the page does not scroll sideways (${sw} <= ${cw})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
