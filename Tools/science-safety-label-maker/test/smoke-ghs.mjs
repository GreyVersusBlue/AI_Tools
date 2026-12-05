// smoke-ghs.mjs — 074: GHS pictograms, equipment signs, ready-made sets, Hazard cards, the legend (S25).
//
//   node Tools/science-safety-label-maker/test/smoke-ghs.mjs     (npm run test:safety-label-ghs)
//
// What it pins, in the page:
//   - the first picker shows the 22 symbols in three named groups ("Chemical
//     hazards (GHS)", "Other hazards", "Equipment and first aid"), each a
//     labelled group; flammable is still chosen at first
//   - a GHS label is added, queued and printed in the same card as any other,
//     with the red-bordered diamond; an equipment sign takes no second symbol
//   - a saved sheet of the ten old keys loads, lists and prints the same
//     symbols, and loading does not rewrite what was saved
//   - a share link round-trips a ghs key (and a GHS second symbol), and a
//     link naming an equipment sign as a second symbol drops it
//   - the three ready-made sets fill the sheet with their labels, ask before
//     replacing a sheet that has labels, and keep it when the teacher says no
//   - Hazard cards: twelve cards (nine GHS, three signs) in a shuffled order,
//     cycled by the right arrow; no card's name or meaning is anywhere in the
//     card view (text or the picture's label) before "Show name"; Space steps
//     name, meaning, next card, once per press even with a button focused;
//     "Show what it means" is not offered before the name; Fullscreen puts the
//     view on stage; after the twelfth a new round starts
//   - the legend: Preview legend counts one page, Chromium's PDF of Print
//     legend is one page, the sheet is no taller than half the page and holds
//     the nine pictograms with their meanings; Ctrl+P afterwards prints labels
//   - axe finds nothing serious with the cards open, light and dark
//
// print() is stubbed; the PDF is Chromium's. Nothing was printed on paper.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8962;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '074-science-safety-label-maker.html';
const KEY = 'sslm_queue_v1';
const IN = 96;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const win = {}; win.window = win;
vm.runInContext(fs.readFileSync(path.join(SITE, '_shared', 'safety-symbols.js'), 'utf8'), vm.createContext(win));
const S = win.SafetySymbols;
const DECK = S.ghs.concat(S.equipment);

async function open(browser, raw, theme = 'light', view = { width: 1100, height: 900 }, url = null) {
  const page = await prepPage(browser, BASE, view);
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.addInitScript(([key, value, dark]) => {
    if (value) localStorage.setItem(key, value);
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, [KEY, raw, theme === 'dark']);
  await page.goto(url || `${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);
const storedQueue = async page => JSON.parse(await stored(page)).queue;
async function add(page, text) {
  await page.fill('#labelText', text);
  await page.click('#addLabelBtn');
}
const cardSyms = page => page.evaluate(() => [...document.querySelectorAll('#printArea .label-card')].map(c => [...c.querySelectorAll('svg')].map(s => s.innerHTML)));
/** Each symbol's picture as the browser serializes it, by key. */
const pictures = page => page.evaluate(() => Object.fromEntries(SafetySymbols.all.map(s => [s.key, SafetySymbols.node(s.key).innerHTML])));

console.log('074 — GHS pictograms, equipment signs, sets, Hazard cards, legend');
const server = await serve(PORT);
const browser = await launch();

try {
  // ---- 1. the picker ----------------------------------------------------------
  {
    const page = await open(browser, null);
    const groups = await page.evaluate(() => [...document.querySelectorAll('#symbolPicker [role="group"]')].map(g => ({
      name: document.getElementById(g.getAttribute('aria-labelledby')).textContent,
      keys: [...g.querySelectorAll('[data-symbol]')].map(b => b.getAttribute('data-symbol')),
    })));
    eq(groups.map(g => g.name), ['Chemical hazards (GHS)', 'Other hazards', 'Equipment and first aid'], 'the first picker shows three named groups');
    eq(groups.map(g => g.keys), S.groups().map(g => g.keys), 'with every symbol in its group');
    eq(await page.evaluate(() => document.querySelectorAll('#symbolPicker .symbol-btn svg').length), 22, 'all 22 carry their picture');
    eq(await page.evaluate(() => [...document.querySelectorAll('#symbolPicker .selected')].map(b => b.getAttribute('data-symbol'))), ['flammable'], 'flammable is still chosen at first');
    ok(await page.evaluate(() => /district/.test(document.getElementById('pickerNote').textContent) && /district/.test(document.getElementById('presetNote').textContent)), 'the classroom-labelling note is beside the picker and the sets');

    // a GHS label with a GHS second symbol
    await page.click('#symbolPicker [data-symbol="ghs02"]');
    await page.click('#symbolPicker2 [data-symbol2="ghs07"]');
    await add(page, 'Ethanol');
    eq((await storedQueue(page)).map(q => [q.symbol, q.symbol2]), [['ghs02', 'ghs07']], 'a GHS label is stored with its keys');
    eq(await page.evaluate(() => document.querySelector('#queueWrap .qtext em').textContent), 'Flammable (GHS02) + Irritant / harmful (GHS07)', 'and listed by name');
    // an equipment sign: no second symbol on offer
    await page.click('#symbolPicker [data-symbol="eyewash"]');
    eq(await page.evaluate(() => document.querySelectorAll('#symbolPicker2 [data-symbol2]:not([data-symbol2=""])[disabled]').length), 18, 'an equipment sign offers no second symbol');
    eq(await page.evaluate(() => document.querySelectorAll('#symbolPicker2 [data-symbol2="eyewash"], #symbolPicker2 [data-symbol2="none"]').length), 0, 'and no sign is ever a second symbol');
    await add(page, 'Eyewash');
    await page.click('#printBtn');
    await settle(page, 150);
    const diamond = await page.evaluate(() => {
      const c = document.querySelector('#printArea .label-card');
      return [c.querySelectorAll('svg').length, c.querySelector('svg path').getAttribute('d'), c.querySelector('svg path').getAttribute('stroke'), c.querySelector('.ltext').textContent];
    });
    eq(diamond, [2, 'M16 1l15 15-15 15L1 16z', '#c8102e', 'Ethanol'], 'the GHS label prints in the same card, two diamonds and the text');
    eq(await page.evaluate(() => document.querySelectorAll('#printArea .label-card')[1].querySelectorAll('svg rect[fill="#11713f"]').length), 1, 'the eyewash label prints its green sign');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print labels printed once');
    eq(page.__errs.length, 0, `no page/console errors: ${JSON.stringify(page.__errs.slice(0, 3))}`);
    await page.context().close();
  }

  // ---- 2. a sheet saved before S25 ------------------------------------------------
  {
    const OLD = ['flammable', 'corrosive', 'toxic', 'biohazard', 'electrical', 'sharp', 'eyeprotect', 'hot', 'fragile', 'none'];
    const raw = JSON.stringify({ labelSize: 'small', queue: OLD.map((k, i) => ({ id: 'o' + i, symbol: k, text: 'Shelf ' + i, qty: 1 })) });
    const page = await open(browser, raw);
    eq(await page.evaluate(() => [...document.querySelectorAll('#queueWrap .qtext em')].map(e => e.textContent)), S.list.map(s => s.name), 'an old sheet lists its ten symbols by their old names');
    await page.click('#printBtn');
    await settle(page, 150);
    const paths = await page.evaluate(() => [...document.querySelectorAll('#printArea .label-card svg')].map(s => s.getAttribute('style')));
    eq(paths, S.list.map(s => 'color:' + s.color), 'and prints each in its old colour');
    const pics = await pictures(page);
    eq(await cardSyms(page), S.list.map(s => [pics[s.key]]), 'with its old picture');
    eq(await stored(page), raw, 'loading and printing do not rewrite it');
    await page.context().close();
  }

  // ---- 3. a link carries a ghs key ------------------------------------------------
  {
    const state = { labelSize: 'medium', queue: [
      { symbol: 'ghs06', text: 'Mercury thermometers', qty: 2, symbol2: 'ghs09' },
      { symbol: 'ghs05', text: 'Acids', qty: 1, symbol2: 'eyewash' },
      { symbol: 'firstaid', text: 'Kit', qty: 1, symbol2: 'ghs07' },
      { symbol: 'ghs99', text: 'Unknown', qty: 1 },
    ] };
    const sender = await open(browser, JSON.stringify({ labelSize: 'medium', queue: state.queue.map((q, i) => ({ id: 's' + i, ...q })) }));
    const link = await sender.evaluate(s => location.origin + location.pathname + '?labels=' + StateLink.encodeState(s), state);
    const back = await sender.evaluate(l => StateLink.decodeState(new URL(l).searchParams.get('labels')), link);
    eq(back.queue[0].symbol, 'ghs06', 'the link carries a ghs key');
    await sender.context().close();
    const recv = await open(browser, null, 'light', undefined, link);
    eq((await storedQueue(recv)).map(q => [q.symbol, q.symbol2 || '']), [['ghs06', 'ghs09'], ['ghs05', ''], ['firstaid', ''], ['none', '']],
      'the arrival keeps the GHS pair, drops a sign as a second symbol and any second symbol on a sign, and turns an unknown key into the box');
    await recv.context().close();
  }

  // ---- 4. the ready-made sets -------------------------------------------------------
  {
    const page = await open(browser, null);
    eq(await page.evaluate(() => [...document.querySelectorAll('#presetRow button')].map(b => b.textContent)), ['Chemical storage (8)', 'Bio bench (6)', 'Physics cart (6)'], 'three set buttons');
    const dialogs = [];
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
    await page.click('[data-preset="chemical"]');
    await settle(page, 100);
    eq(dialogs.length, 0, 'an empty sheet takes a set without asking');
    eq((await storedQueue(page)).map(q => [q.symbol, q.text, q.qty]), [
      ['ghs02', 'Flammables cabinet', 1], ['ghs05', 'Acids', 1], ['ghs05', 'Bases', 1], ['ghs03', 'Oxidizers', 1],
      ['ghs06', 'Toxic, keep locked', 1], ['ghs07', 'Irritants', 1], ['ghs04', 'Compressed gas', 1], ['ghs09', 'Environmental hazard waste', 1]], 'Chemical storage is its eight labels');
    await page.click('[data-preset="physics"]');
    await settle(page, 100);
    ok(dialogs.length === 1 && /Replace the 8 labels/.test(dialogs[0]), 'a sheet with labels asks before replacing: ' + dialogs[0]);
    eq((await storedQueue(page)).map(q => q.symbol), ['electrical', 'hot', 'fragile', 'sharp', 'eyeprotect', 'firstaid'], 'and, told yes, holds Physics cart');
    page.removeAllListeners('dialog');
    page.on('dialog', d => d.dismiss());
    await page.click('[data-preset="bio"]');
    await settle(page, 100);
    eq((await storedQueue(page)).map(q => q.symbol), ['electrical', 'hot', 'fragile', 'sharp', 'eyeprotect', 'firstaid'], 'told no, it keeps the sheet');
    page.removeAllListeners('dialog');
    await page.evaluate(() => localStorage.removeItem('sslm_queue_v1'));
    await page.context().close();
    const p2 = await open(browser, null);
    await p2.click('[data-preset="bio"]');
    await settle(p2, 100);
    eq((await storedQueue(p2)).map(q => q.symbol), ['biohazard', 'sharp', 'eyeprotect', 'fragile', 'none', 'eyewash'], 'Bio bench is its six labels');
    await p2.click('#printBtn');
    await settle(p2, 150);
    eq(await p2.evaluate(() => document.querySelectorAll('#printArea .label-card').length), 6, 'and prints six labels');
    eq(p2.__errs.length, 0, `no page/console errors: ${JSON.stringify(p2.__errs.slice(0, 3))}`);
    await p2.context().close();
  }

  // ---- 5. Hazard cards -------------------------------------------------------------
  for (const theme of ['light', 'dark']) {
    const page = await open(browser, null, theme, { width: 1920, height: 1080 });
    eq(await page.evaluate(() => document.getElementById('cardsPanel').hidden), true, `${theme}: the cards are closed at first`);
    await page.click('#cardsBtn');
    await settle(page, 100);
    eq(await page.evaluate(() => [document.getElementById('cardsPanel').hidden, document.getElementById('cardsBtn').getAttribute('aria-expanded')]), [false, 'true'], `${theme}: Hazard cards opens them`);
    /** What the card view shows: its words, the picture's label and the picture. */
    const view = () => page.evaluate(() => {
      const st = document.getElementById('cardStage');
      const labels = [...st.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' | ');
      return { text: st.innerText, labels, pic: document.querySelector('#cardPic svg').innerHTML, count: document.getElementById('cardCount').textContent,
        name: document.getElementById('cardName').textContent, meaning: document.getElementById('cardMeaning').textContent,
        meaningOff: document.getElementById('showMeaningBtn').disabled };
    });
    const leaks = (v, words) => words.filter(w => v.text.includes(w) || v.labels.includes(w));
    const pics = await pictures(page);
    const seen = [];
    let early = [];
    for (let i = 0; i < 12; i++) {
      const v = await view();
      const sym = DECK.find(s => v.pic === pics[s.key]);
      seen.push(sym ? sym.key : '?');
      if (sym) early = early.concat(leaks(v, [sym.name, sym.short, sym.meaning]).map(w => sym.key + ':' + w));
      if (i === 0) {
        eq([v.count, v.name, v.meaning, v.meaningOff], ['Card 1 of 12', '', '', true], `${theme}: card 1 of 12, no name, no meaning, and no meaning to show yet`);
        await page.keyboard.press('Space');
        await settle(page, 50);
        const a = await view();
        eq([a.name, a.meaning, a.meaningOff], [sym.name, '', false], `${theme}: Space shows the name (with the button focused, once)`);
        await page.keyboard.press('Space');
        await settle(page, 50);
        eq((await view()).meaning, sym.meaning, `${theme}: Space again shows what it means`);
        await page.keyboard.press('Space');
        await settle(page, 50);
        eq((await view()).count, 'Card 2 of 12', `${theme}: and again goes to the next card`);
        continue;
      }
      if (i === 1) {
        await page.click('#showNameBtn');
        eq((await view()).name, sym.name, `${theme}: Show name shows the name`);
        await page.click('#showMeaningBtn');
        eq((await view()).meaning, sym.meaning, `${theme}: Show what it means shows the meaning`);
      }
      await page.keyboard.press('ArrowRight');
      await settle(page, 30);
    }
    eq(early, [], `${theme}: no name, picture name or meaning is in the card view before Show name`);
    eq([...seen].sort(), DECK.map(s => s.key).sort(), `${theme}: the twelve cards are the nine GHS pictograms and three signs, each once`);
    eq((await view()).count, 'Card 1 of 12 (round 2)', `${theme}: after the twelfth a new round starts`);
    if (theme === 'light') {
      const orders = new Set();
      for (let r = 0; r < 4; r++) {
        await page.click('#closeCardsBtn');
        await page.click('#cardsBtn');
        const o = [];
        for (let i = 0; i < 12; i++) { o.push((await view()).pic.length); await page.keyboard.press('ArrowRight'); }
        orders.add(o.join());
      }
      ok(orders.size > 1, 'the order is shuffled (four openings gave ' + orders.size + ' orders)');
    }
    await page.click('#cardsFsBtn');
    await settle(page, 300);
    eq(await page.evaluate(() => [document.getElementById('cardStage').classList.contains('is-fullscreen'), document.getElementById('cardsFsBtn').textContent]), [true, 'Exit fullscreen'], `${theme}: Fullscreen puts the cards on stage`);
    const fsBox = await page.evaluate(() => { const r = document.querySelector('#cardPic').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.bottom) <= innerHeight]; });
    ok(fsBox[0] >= 400 && fsBox[1], `${theme}: the picture is large on stage and on screen (${fsBox})`);
    const scan = await a11yScan(page, { impact: 'serious' }).catch(e => ({ error: String(e) }));
    eq(Array.isArray(scan) ? scan.map(v => v.id) : scan, [], `${theme}: axe finds nothing serious or critical on stage`);
    await page.click('#cardsFsBtn');
    await settle(page, 300);
    await page.click('#closeCardsBtn');
    eq(await page.evaluate(() => [document.getElementById('cardsPanel').hidden, document.activeElement.id]), [true, 'cardsBtn'], `${theme}: Close cards closes them and gives focus back`);
    await page.keyboard.press('ArrowRight');
    eq(await page.evaluate(() => document.getElementById('cardCount').textContent), (await view()).count, `${theme}: the keys do nothing while the cards are closed`);
    eq(page.__errs.length, 0, `${theme}: no page/console errors: ${JSON.stringify(page.__errs.slice(0, 3))}`);
    await page.context().close();
  }

  // ---- 6. the legend -----------------------------------------------------------------
  for (const theme of ['light', 'dark']) {
    const page = await open(browser, JSON.stringify({ labelSize: 'medium', queue: [{ id: 'a', symbol: 'ghs02', text: 'Ethanol', qty: 1 }] }), theme);
    await page.click('#legendPreviewBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 15000 });
    await settle(page, 100);
    eq(await page.evaluate(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages'))), 1, `${theme}: Preview legend counts one page`);
    eq(await page.evaluate(() => window.__printCalls), 0, `${theme}: and prints nothing`);
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.click('#legendPrintBtn');
    await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, `${theme}: Print legend prints`);
    await page.emulateMedia({ media: 'print' });
    // the stubbed print() fires no beforeprint, so the sheet is what the button built
    const m = await page.evaluate(() => {
      const s = document.querySelector('#printArea .legend-sheet');
      const rows = [...s.querySelectorAll('.legend-row')];
      return { cls: document.getElementById('printArea').className, h: s.getBoundingClientRect().height, rows: rows.length, svgs: s.querySelectorAll('svg').length,
        text: s.innerText, sheetW: s.getBoundingClientRect().width,
        clipped: rows.filter(r => r.scrollWidth > r.clientWidth + 1).length,
        labels: document.querySelectorAll('#printArea .label-card').length };
    });
    eq([m.cls, m.rows, m.svgs, m.labels, m.clipped], ['pk-paper legend', 9, 9, 0, 0], `${theme}: the legend is nine rows with nine pictograms and no labels, nothing clipped`);
    ok(m.h <= 5 * IN + 1, `${theme}: and no taller than half a letter page less margins (${Math.round(m.h)}px of ${5 * IN})`);
    ok(S.ghs.every(s => m.text.includes(s.meaning) && m.text.includes(s.name)) && /district/.test(m.text), `${theme}: every name and meaning is on it, with the classroom note`);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
    eq(pdfPageCount(pdf), 1, `${theme}: Chromium's PDF of the legend is one page`);
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.dispatchEvent(new Event('beforeprint')); });
    eq(await page.evaluate(() => document.querySelectorAll('#printArea .label-card').length), 1, `${theme}: Ctrl+P afterwards prints the labels again`);
    eq(page.__errs.length, 0, `${theme}: no page/console errors: ${JSON.stringify(page.__errs.slice(0, 3))}`);
    await page.context().close();
  }
} catch (e) {
  ok(false, 'crashed: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
