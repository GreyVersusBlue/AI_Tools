// smoke-compound.mjs — 121 Probability Lab, WM07: the "Two stages" device (tree diagram, sample-space grid, events), in Chromium.
//
//   node Tools/probability-lab/test/smoke-compound.mjs   (npm run test:probability-lab-compound)
//
// Pins: coin + die has a tree of 12 leaves and a grid of 12 cells; "Heads and an even number" lights 3 cells in the
// grid and 3 leaves in the tree, and the exact column reads 3/12 = 1/4; a seeded run of 1,000 counts exactly the
// event cells the model (ProbLab.run, Rng.make) counts; a cell toggles by click and by Space/Enter (focus stays on
// it); the event and the pairing are stored in plab_settings_v1 and a reload restores them; two draws from a bag
// (6 red, 4 blue) without putting back give "Both Red" 30/90 = 1/3 against 36/100 with it put back; a pairing past
// 24 leaves says "too many branches" and still has the grid; the blank print sheet has the tree and the grid with no
// probabilities and the results sheet has the event line (print() stubbed; the preview dialog opens and does not print).
// Layout: every text of the tree and the grid sits inside its box (leaf, cell, node) and inside the picture, for six
// pairings at 1280x720, 1920x1080 and 1024x768 (run once under each font set), the type on the stage at 1280x720 is at
// least 24 px for a coin + die, there is no sideways scroll at 360 px, and axe finds nothing serious.
//
// Port 10410. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10410;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/121-probability-lab.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/rng.js', 'Tools/probability-lab/pl-core.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const P = ctx.ProbLab, Rng = ctx.Rng;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && !sessionStorage.getItem('pl-seeded')) {
      localStorage.setItem('plab_settings_v1', JSON.stringify(settings));
      sessionStorage.setItem('pl-seeded', '1');
    }
  }, [!!opts.dark, opts.settings || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('plab_settings_v1') || 'null'));
const preset = async (page, text) => {
  const id = await page.$$eval('#cmpPreset option', (os, t) => { const o = os.find(x => x.textContent.toLowerCase() === t.toLowerCase()); return o ? o.value : null; }, text);
  if (id === null) return false;
  await page.selectOption('#cmpPreset', id); await settle(page, 40);
  return true;
};
const lit = (page, box) => page.$$eval(`#${box} .cell.lit`, n => n.length);
const all = (page, box) => page.$$eval(`#${box} .cell`, n => n.length);

// ---- coin + die: the spec's example -------------------------------------------------------------------------------
{
  const page = await open();
  eq(await stored(page), null, 'a first visit stores nothing');
  await page.check('#deviceList input[value="compound"]'); await settle(page, 60);
  eq(await page.$eval('#cmpK1', n => n.value), 'coin', 'the first stage starts as a coin');
  eq(await page.$eval('#cmpK2', n => n.value), 'die', 'the second as a die');
  eq(await all(page, 'treeBox'), 12, 'the tree has 12 leaves');
  eq(await all(page, 'gridBox'), 12, 'the grid has 12 cells');
  ok(await preset(page, 'Heads and an even number'), 'a ready-made "Heads and an even number"');
  eq([await lit(page, 'gridBox'), await lit(page, 'treeBox')], [3, 3], 'the event lights 3 cells in the grid and 3 leaves in the tree');
  eq(await page.$eval('#tableWrap td.frac', n => n.textContent), '3/12 = 1/4', 'the exact chance reads 3/12 = 1/4');
  eq(await page.$eval('#tableWrap td.exp', n => n.textContent), '25.0', 'and 25.0 %');
  await page.click('[data-run="1000"]'); await settle(page, 60);
  eq(await page.$eval('#nLine', n => n.textContent), 'Trials so far: 1,000', '1,000 trials');
  const obs = Number(await page.$eval('#tableWrap td.obs', n => n.textContent));
  ok(Math.abs(obs - 25) < 5, `observed ${obs} % is near 25`);
  ok(/^After 1,000 trials: [\d.]+% were “Heads and an even number” against 25% expected \(1\/4\)\.$/.test(await page.textContent('#sentence')), 'the sentence names the event and 1/4: ' + await page.textContent('#sentence'));
  eq(await page.$eval('#treeBox .edge.on', n => !!n) , true, 'the branches to the event are drawn heavy');
  // the settings hold the pairing and the event
  const st = await stored(page);
  eq([st.kind, st.cFirst.kind, st.cSecond.kind, st.cSecond.n, st.cEvent], ['compound', 'coin', 'die', 6, [1, 3, 5]], 'plab_settings_v1 holds the pairing and the event cells');
  eq(Object.keys(st).filter(k => /count|result|trial/i.test(k)), [], 'no result is stored');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq([await lit(page, 'gridBox'), await lit(page, 'treeBox')], [3, 3], 'a reload restores the event');
  eq(await page.$eval('#cmpPreset', n => n.selectedOptions[0].textContent), 'Heads and an even number', 'and the ready-made event is named');
  eq(await page.$eval('#nLine', n => n.textContent), 'Trials so far: 0', 'but not the trials');
  // click and key toggle
  await page.click('#gridBox .cell[data-cell="0"]'); await settle(page, 30);
  eq(await lit(page, 'gridBox'), 4, 'a click marks a fourth cell');
  eq(await page.$eval('#cmpPreset', n => n.value), '', 'the event is now "your own marked cells"');
  await page.focus('#treeBox .cell[data-cell="0"]'); await page.keyboard.press('Space'); await settle(page, 30);
  eq(await lit(page, 'gridBox'), 3, 'Space on a leaf unmarks the same cell');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-cell')), '0', 'and the keyboard stays on that leaf');
  await page.focus('#gridBox .cell[data-cell="2"]'); await page.keyboard.press('Enter'); await settle(page, 30);
  eq(await page.$eval('#gridBox .cell[data-cell="2"]', n => n.getAttribute('aria-checked')), 'true', 'Enter marks a cell (aria-checked)');
  await page.click('#cmpClear'); await settle(page, 30);
  eq(await lit(page, 'gridBox'), 0, 'Clear the event');
  ok(/No event marked yet/.test(await page.textContent('#tableWrap')), 'the table says no event is marked');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- seeded: the page counts what the model counts ----------------------------------------------------------------
{
  const page = await open({ settings: { kind: 'compound', seeded: true, seed: 121, cEvent: [1, 3, 5] } });
  await page.click('[data-run="1000"]'); await settle(page, 60);
  const dev = P.normalize({ kind: 'compound', first: { kind: 'coin' }, second: { kind: 'die', sides: 6 } });
  const es = P.eventSummary(P.run(dev, 1000, Rng.make(121)), dev, [1, 3, 5]);
  eq(Number((await page.$eval('#tableWrap td.cnt', n => n.textContent)).replace(/,/g, '')), es.count, 'a seeded run counts the event exactly as ProbLab.run does');
  eq(Number(await page.$eval('#tableWrap td.obs', n => n.textContent)), es.observed, 'and the observed percent is the same');
  await page.close();
}

// ---- a bag, drawn twice -------------------------------------------------------------------------------------------
{
  const bag = { kind: 'bag' };
  const page = await open({ settings: { kind: 'compound', cFirst: bag, cSecond: bag, cWithout: true } });
  eq(await page.$eval('#cmpWithout', n => n.checked), true, 'the without box is on');
  eq(await all(page, 'treeBox'), 4, 'two colours: 4 leaves');
  ok(await preset(page, 'Both Red'), 'a ready-made "Both Red"');
  eq(await page.$eval('#tableWrap td.frac', n => n.textContent), '30/90 = 1/3', 'bag 6 red, 4 blue, not put back: P(both red) = 30/90 = 1/3');
  const leaves = await page.$$eval('#treeBox .cell text', n => n.map(t => t.textContent));
  eq(leaves, ['Red, Red = 1/3', 'Red, Blue = 4/15', 'Blue, Red = 4/15', 'Blue, Blue = 2/15'], 'the leaves carry the pairs\' chances');
  const edges = await page.$$eval('#treeBox text:not(.halo)', n => n.map(t => t.textContent).filter(t => /^\d+\/\d+$/.test(t)));
  ok(edges.includes('5/9') && edges.includes('2/3') && edges.includes('3/5'), 'the branches carry the second draw\'s conditional chances (5/9 after a red): ' + edges.join(' '));
  await page.uncheck('#cmpWithout'); await settle(page, 60);
  ok(await preset(page, 'Both Red'), 'Both Red again with the marble put back');
  eq(await page.$eval('#tableWrap td.frac', n => n.textContent), '36/100 = 9/25', 'put back: 36/100 = 9/25');
  eq((await stored(page)).cWithout, false, 'the switch is stored');
  // changing a stage starts the event over
  await page.selectOption('#cmpK2', 'coin'); await settle(page, 60);
  eq(await lit(page, 'gridBox'), 0, 'a different pairing clears the event');
  eq(await page.$eval('#cmpWithoutWrap', n => n.hidden), true, 'and the without box goes away (a coin is not a bag)');
  eq(page.__errs, [], 'no page errors on the bag');
  await page.close();
}

// ---- too many branches --------------------------------------------------------------------------------------------
{
  const page = await open({ settings: { kind: 'compound', cFirst: { kind: 'spinner', n: 12 }, cSecond: { kind: 'die', n: 12 } } });
  eq(await all(page, 'treeBox'), 0, '12 x 12: no tree');
  ok(/Too many branches \(144 leaves/.test(await page.textContent('#treeBox')), 'it says too many branches and points to the grid');
  eq(await all(page, 'gridBox'), 144, 'the grid still has all 144 cells');
  await page.click('[data-run="100"]'); await settle(page, 50);
  ok(await preset(page, 'Sum is 13'), 'a ready-made "Sum is 13" (the biggest sum, 12 cells)');
  eq(await lit(page, 'gridBox'), 12, 'it lights 12 cells');
  eq(await page.$eval('#tableWrap td.frac', n => n.textContent), '12/144 = 1/12', '12/144 = 1/12');
  await page.close();
}

// ---- print --------------------------------------------------------------------------------------------------------
{
  const page = await open({ settings: { kind: 'compound', cEvent: [1, 3, 5] } });
  await page.click('[data-run="100"]'); await settle(page, 40);
  await page.click('#printBtn'); await settle(page, 60);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print()');
  eq([await page.$$eval('#printArea .cmp-svg', n => n.length), await page.$$eval('#printArea .cell.lit', n => n.length)], [2, 6], 'the results sheet has the tree and the grid, the event lit in both');
  ok(/Event: Heads and an even number\. Exact probability: 3\/12 = 1\/4 = 25%\./.test(await page.textContent('#printArea .pl-evline')), 'and the event line with its exact probability');
  await page.selectOption('#printWhat', 'tally'); await page.click('#printBtn'); await settle(page, 60);
  eq(await page.$$eval('#printArea .cmp-svg', n => n.length), 2, 'the blank sheet has the tree and the grid');
  eq(await page.$$eval('#printArea .cell.lit', n => n.length), 0, 'with nothing lit');
  const blankText = await page.$$eval('#printArea .cmp-svg text', n => n.map(t => t.textContent));
  ok(!blankText.some(t => /\d\/\d/.test(t)), 'and no probability written in: ' + blankText.filter(t => /\d\/\d/.test(t)).join(' '));
  ok(/fill in/.test(await page.textContent('#printArea h1')), 'the blank sheet says fill in');
  await page.click('#previewBtn'); await settle(page, 200);
  ok(await page.$('dialog[open], .pk-preview, [data-pk-preview]') !== null, 'Preview pages opens the kit\'s dialog');
  eq(await page.evaluate(() => window.__printCalls), 2, 'and does not print');
  eq(page.__errs, [], 'no page errors in print');
  await page.close();
}

// ---- layout: every text inside its box, six pairings, three sizes ----------------------------------------------------
const long20 = 'abcdefghijklmnopqrst';
const PAIRINGS = {
  'coin + die': { kind: 'compound' },
  'd6 + d4 (24 leaves)': { kind: 'compound', cFirst: { kind: 'die', n: 6 }, cSecond: { kind: 'die', n: 4 } },
  'bag without': { kind: 'compound', cFirst: { kind: 'bag' }, cSecond: { kind: 'bag' }, cWithout: true },
  'long labels': { kind: 'compound', cFirst: { kind: 'wspinner' }, cSecond: { kind: 'bag' },
    sections: [{ label: long20, parts: 3 }, { label: 'Second ' + long20.slice(0, 12), parts: 1 }, { label: 'W', parts: 2 }],
    colours: [{ label: long20.toUpperCase(), count: 5 }, { label: 'Blue', count: 3 }, { label: 'Iiiiiiiiiiiiiiiiiiii', count: 2 }, { label: 'MMMMMMMMMMMMMMMMMMMM', count: 4 }] },
  'spinner 12 + coin (24 leaves)': { kind: 'compound', cFirst: { kind: 'spinner', n: 12 }, cSecond: { kind: 'coin' } },
  'd12 + d12 (grid only)': { kind: 'compound', cFirst: { kind: 'die', n: 12 }, cSecond: { kind: 'die', n: 12 } }
};
const fits = page => page.evaluate(() => {
  const bad = [];
  let minPx = 1e9, minText = '';
  for (const svg of document.querySelectorAll('#treeBox svg, #gridBox svg')) {
    const vb = svg.viewBox.baseVal, scale = svg.getBoundingClientRect().width / vb.width;
    for (const t of svg.querySelectorAll('text')) {
      const b = t.getBBox(), fzu = parseFloat(t.getAttribute('font-size')), fz = fzu * scale;
      if (!t.classList.contains('halo') && fz < minPx) { minPx = fz; minText = t.textContent; }
      if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > vb.width + 0.5 || b.y + b.height > vb.height + 0.5) bad.push('outside picture: ' + t.textContent);
      const box = t.closest('.cell, .node');
      if (box) {
        // sideways: the measured box of the text; up and down: the glyphs (0.75 em above the baseline, 0.22 em below), since the font's line box is taller than ink
        const r = box.querySelector('rect').getBBox(), y = parseFloat(t.getAttribute('y'));
        if (b.x < r.x - 0.5 || b.x + b.width > r.x + r.width + 0.5) bad.push('sideways outside its box: ' + t.textContent + ' ' + [b.x, b.width, r.x, r.width].map(x => x.toFixed(0)).join('/'));
        if (y - 0.75 * fzu < r.y - 0.5 || y + 0.22 * fzu > r.y + r.height + 0.5) bad.push('up/down outside its box: ' + t.textContent);
      }
    }
    // the leaves, nodes and cells stay inside the pane
    const pane = svg.parentElement.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    if (sr.right > pane.right + 1 || sr.left < pane.left - 1) bad.push('picture wider than its pane');
  }
  const sw = document.documentElement.scrollWidth, cw = document.documentElement.clientWidth;
  const wide = [];
  if (sw > cw) for (const n of document.querySelectorAll('body *')) { const r = n.getBoundingClientRect(); if (r.right > cw + 1 && r.width > 0 && !n.closest('#tableWrap')) wide.push(n.tagName + '#' + n.id + ' ' + Math.round(r.right)); }
  return { bad, minPx, minText, sideways: sw > cw, wide: wide.slice(0, 6) };
});
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];
for (const [name, settings] of Object.entries(PAIRINGS)) {
  for (const [w, h] of SIZES) {
    const page = await open({ settings, width: w, height: h });
    await page.click('[data-run="100"]'); await settle(page, 60);
    const cellsN = await all(page, 'gridBox');
    if (cellsN > 1) await page.click('#gridBox .cell[data-cell="1"]'); await settle(page, 40);
    const f = await fits(page);
    eq(f.bad, [], `${name} at ${w}x${h}: every text sits inside its box`);
    eq(f.sideways, false, `${name} at ${w}x${h}: no sideways scroll`);
    ok(f.minPx >= 10, `${name} at ${w}x${h}: smallest text ${f.minPx.toFixed(1)} px ("${f.minText}")`);
    if (w === 1280 && name === 'coin + die') console.log(`  info: coin + die at 1280x720 on the page: smallest tree/grid text ${f.minPx.toFixed(1)} px`);
    await page.close();
  }
}
// on the stage (fullscreen) at 1280x720 the type is at least 24 px for the example pairing
{
  const page = await open({ settings: { kind: 'compound', cEvent: [1, 3, 5] }, width: 1280, height: 720 });
  await page.click('[data-run="100"]'); await settle(page, 60);
  await page.keyboard.press('f'); await settle(page, 300);
  const f = await fits(page);
  eq(f.bad, [], 'fullscreen 1280x720: every text inside its box');
  ok(f.minPx >= 24, `fullscreen 1280x720: the smallest tree/grid text is ${f.minPx.toFixed(1)} px ("${f.minText}"), wants 24+`);
  const tbl = await page.$eval('#tableWrap td.obs', n => parseFloat(getComputedStyle(n).fontSize));
  ok(tbl >= 24 - 0.5, `fullscreen 1280x720: the table text is ${tbl.toFixed(1)} px, wants 24+`);
  eq(await page.$eval('#tableWrap', n => n.scrollWidth <= n.clientWidth), true, 'fullscreen: the table fits');
  await page.keyboard.press('f'); await settle(page, 150);
  await page.close();
}
// 360 px
for (const s of [{ kind: 'compound', cEvent: [1, 3, 5] }, PAIRINGS['long labels'], PAIRINGS['d12 + d12 (grid only)'], PAIRINGS['d6 + d4 (24 leaves)']]) {
  const page = await open({ settings: s, width: 360, height: 740 });
  await page.click('[data-run="1000"]'); await settle(page, 60);
  const f = await fits(page);
  eq(f.sideways, false, `360 px: no sideways scroll for ${JSON.stringify(s).slice(0, 60)} (wider than the screen: ${f.wide.join(', ')})`);
  eq(f.bad, [], '360 px: every text inside its box');
  await page.close();
}

// ---- axe -------------------------------------------------------------------------------------------------------------
for (const dark of [false, true]) {
  for (const s of [{ kind: 'compound', cEvent: [1, 3, 5] }, PAIRINGS['bag without']]) {
    const page = await open({ dark, settings: s, width: 1920, height: 1080 });
    await page.click('[data-run="1000"]'); await settle(page, 60);
    eq((await a11yScan(page)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, two stages after 1,000 trials`);
    eq(page.__errs, [], `no page errors, ${dark ? 'dark' : 'light'}`);
    await page.close();
  }
}

await browser.close();
server.close();
console.log(`smoke-compound: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
