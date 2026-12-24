// smoke-function-machine.mjs — the page of 099 Function Machine (M22), driven in Chromium.
//
//   node Tools/function-machine/test/smoke-function-machine.mjs   (npm run test:function-machine)
//
// Pins: a seeded rule (level 2, rule number 4) fed 1, 2 and 3 fills the table in that order with
// the rule's outputs; Enter in the box feeds and the focus stays in it; a bad number, a repeat and an
// eleventh row are refused with a reason; "Suggest an input" offers a number not yet in the table;
// Reveal writes the rule on the machine and in the banner, and Hide hides it; Show the graph draws one
// dot per row, and the rule's line only after Reveal; Remove last and Clear table; the same level and
// rule number give the same rule after a reload, and the one stored key, fmach:settings, holds no rule
// and no row; Enter on stage feeds the next suggestion; the worksheet has the inputs and blank outputs
// and no rule, the key page has the outputs, the rule and the graph, and Chromium's PDF is 1 page
// without the key and 2 with it; Print refuses an empty table; Ctrl+P builds the sheet; at 360 px
// nothing is wider than the screen; axe finds nothing serious, light and dark, rule hidden and shown,
// graph open. print() is stubbed.
//
// Port 8813. Exits 1 on any failure.
/* global FuncMachine -- the page's core, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8813;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/099-function-machine.html`;
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('fmach:settings') === null) localStorage.setItem('fmach:settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function useRule(page, level, n) {
  await page.selectOption('#levelSelect', String(level)); await settle(page, 30);
  await page.fill('#seedInput', String(n)); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 50);
}
async function feed(page, x) { await page.fill('#xInput', String(x)); await page.click('#feedBtn'); await settle(page, 30); }
const tableRows = page => page.$$eval('#ioBody tr', trs => trs.map(tr => [...tr.cells].map(td => td.textContent)));
const ruleOf = (page, level, n) => page.evaluate(([l, s]) => FuncMachine.ruleFor(l, s), [level, n]);
const textOf = (page, rule) => page.evaluate(r => FuncMachine.text(r), rule);
const evalOf = (page, rule, x) => page.evaluate(([r, v]) => FuncMachine.format(FuncMachine.evaluate(r, v)), [rule, x]);
const fmt = (page, x) => page.evaluate(v => FuncMachine.format(v), x);
const noteText = page => page.$eval('#feedNote', n => [n.textContent, n.classList.contains('error')]);
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

try {
  console.log('099 Function Machine: feed, table, reveal, graph, stage, print, storage, a11y');

  {
    const page = await open();
    const rule = await ruleOf(page, 2, 4);
    await useRule(page, 2, 4);
    eq(await page.$eval('#seedInput', i => i.value), '4', 'the rule number box shows the rule number');
    ok(await page.$eval('#emptyNote', n => !n.hidden), 'an empty table says so');

    // ---- feed 1, 2, 3: rows in order ----
    for (const x of [1, 2, 3]) await feed(page, x);
    eq(await tableRows(page), [['1', await evalOf(page, rule, 1)], ['2', await evalOf(page, rule, 2)], ['3', await evalOf(page, rule, 3)]],
      'fed 1, 2, 3: three rows in order, each with the rule\'s output');
    ok(await page.$eval('#emptyNote', n => n.hidden), 'the empty note goes away');
    eq(await page.$eval('#lastIO', n => n.textContent), `3→${await evalOf(page, rule, 3)}`, 'the last input and output are shown big');
    eq(await page.evaluate(() => document.activeElement.id), 'xInput', 'the focus goes back to the box after Feed it');

    // ---- Enter feeds, decimals, minus signs ----
    await page.fill('#xInput', `${M}2.5`); await page.press('#xInput', 'Enter'); await settle(page, 30);
    eq((await tableRows(page))[3], [`${M}2.5`, await evalOf(page, rule, -2.5)], 'Enter feeds a typed decimal with a real minus sign');
    eq([await page.$eval('#xInput', i => i.value), await page.evaluate(() => document.activeElement.id)], ['', 'xInput'], 'the box empties and keeps the focus');

    // ---- refusals ----
    await feed(page, '2');
    eq(await noteText(page), ['2 is already in the table.', true], 'a repeat is refused');
    await feed(page, '1.234');
    eq(await noteText(page), ['Use at most two decimal places.', true], 'three decimal places are refused');
    await feed(page, '150');
    eq(await noteText(page), [`Use a number from ${M}99 to 99.`, true], 'a number past 99 is refused');
    eq((await tableRows(page)).length, 4, 'and none of them reached the table');

    // ---- suggest ----
    await page.click('#suggestBtn'); await settle(page, 30);
    const sug = await page.$eval('#xInput', i => i.value);
    ok(sug !== '' && !['1', '2', '3', '-2.5'].includes(sug), `Suggest offers a number not in the table (${sug})`);
    eq(await page.evaluate(() => document.activeElement.id), 'xInput', 'and leaves the focus in the box');

    // ---- reveal ----
    const want = await textOf(page, rule);
    eq(await page.$eval('#machineQ', t => t.getAttribute('visibility')), 'visible', 'the machine shows ? before Reveal');
    await page.click('#revealBtn'); await settle(page, 50);
    eq([await page.$eval('#machineRule', t => [t.textContent, t.getAttribute('visibility')]), await page.$eval('#ruleBanner', b => [b.hidden, b.textContent])],
      [[want, 'visible'], [false, 'The rule: ' + want]], `Reveal writes ${want} on the machine and in the banner`);
    eq(await page.$eval('#revealBtn', b => b.textContent), 'Hide the rule', 'the button becomes Hide');
    ok((await page.$eval('#machineLabel', t => t.textContent)).includes('y equals'), 'the machine\'s name says the rule');

    // ---- graph ----
    await page.click('#graphBtn'); await settle(page, 50);
    eq([await page.$$eval('#graph circle.g-pt', c => c.length), await page.$$eval('#graph path.g-line', p => p.length)], [4, 1],
      'Show the graph: one dot per row, and the rule\'s line since it is revealed');
    const inside = await page.$$eval('#graph circle.g-pt', cs => cs.every(c => { const x = +c.getAttribute('cx'), y = +c.getAttribute('cy'); return x >= 116 && x <= 616 && y >= 28 && y <= 372; }));
    ok(inside, 'every dot is on the plot');
    await page.click('#revealBtn'); await settle(page, 50);
    eq([await page.$eval('#machineQ', t => t.getAttribute('visibility')), await page.$eval('#ruleBanner', b => b.hidden), await page.$$eval('#graph path.g-line', p => p.length)],
      ['visible', true, 0], 'Hide puts the ? back, hides the banner and takes the line off the graph');
    await feed(page, 5);
    eq(await page.$$eval('#graph circle.g-pt', c => c.length), 5, 'a new row adds a dot');
    ok(/Graph of 5 points: \(1, /.test(await page.$eval('#graphLabel', t => t.textContent)), 'the graph\'s name lists the points');

    // ---- remove, clear ----
    await page.click('#removeBtn'); await settle(page, 30);
    eq([(await tableRows(page)).length, await page.$$eval('#graph circle.g-pt', c => c.length)], [4, 4], 'Remove last takes off the last row and its dot');
    await page.click('#clearBtn'); await settle(page, 30);
    eq([(await tableRows(page)).length, await page.$$eval('#graph circle.g-pt', c => c.length), await page.$eval('#emptyNote', n => n.hidden)], [0, 0, false], 'Clear empties the table and the graph');

    // ---- ten rows at most ----
    for (const x of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) await feed(page, x);
    eq([(await tableRows(page)).length, await page.$eval('#feedBtn', b => b.disabled), await page.$eval('#suggestBtn', b => b.disabled)], [10, true, true], 'ten rows, then Feed and Suggest are off');
    await page.fill('#xInput', '10'); await page.press('#xInput', 'Enter'); await settle(page, 30);
    eq([(await tableRows(page)).length, (await noteText(page))[1]], [10, true], 'an eleventh by Enter is refused with a reason');

    // ---- storage: settings only ----
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#levelSelect', s => s.value), (await tableRows(page)).length], ['2', 0], 'after a reload: the level is kept, the table is not');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['fmach:settings'], 'the page stores one key');
    const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('fmach:settings')));
    eq(Object.keys(stored).sort(), ['key', 'level'], 'and it holds only the level and the key choice, no rule and no row');
    await useRule(page, 2, 4);
    await feed(page, 1);
    eq((await tableRows(page))[0], ['1', await evalOf(page, rule, 1)], 'the same level and rule number give the same rule');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- level 4: suggestions are multiples of a ----
  {
    const page = await open();
    await useRule(page, 4, 77);
    const rule = await ruleOf(page, 4, 77);
    for (let i = 0; i < 3; i++) { await page.click('#suggestBtn'); await page.press('#xInput', 'Enter'); await settle(page, 30); }
    const xs = (await tableRows(page)).map(r => Number(r[0].replace(M, '-')));
    ok(xs.length === 3 && xs.every(x => x % rule.a === 0), `level 4: three suggestions, each a multiple of ${rule.a} (${xs})`);
    ok((await tableRows(page)).every(r => /^−?\d+$/.test(r[1])), 'and every output is whole');
    await page.context().close();
  }

  // ---- stage: Enter feeds the next suggestion ----
  {
    const page = await open();
    await useRule(page, 1, 9);
    await page.click('#fullscreenBtn'); await settle(page, 200);
    ok(await page.$eval('#stageArea', s => s.classList.contains('is-fullscreen')), 'Fullscreen puts the machine on stage');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Enter'); await settle(page, 50);
    await page.keyboard.press('Enter'); await settle(page, 50);
    eq((await tableRows(page)).map(r => r[0]), ['1', '2'], 'Enter on stage feeds the next suggestions, 1 then 2');
    await page.focus('#xInput'); await page.fill('#xInput', '7'); await page.keyboard.press('Enter'); await settle(page, 50);
    eq((await tableRows(page)).map(r => r[0]), ['1', '2', '7'], 'Enter in the box on stage feeds what is typed, once');
    await page.focus('#revealBtn'); await page.keyboard.press('Enter'); await settle(page, 50);
    eq([await page.$eval('#ruleBanner', b => b.hidden), (await tableRows(page)).length], [false, 3], 'Enter on a focused button presses it and feeds nothing');
    await page.click('#exitFullscreenBtn'); await settle(page, 200);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Enter'); await settle(page, 50);
    eq((await tableRows(page)).length, 3, 'off stage, Enter feeds nothing');
    await page.context().close();
  }

  // ---- print ----
  for (const withKey of [false, true]) {
    const page = await open({ settings: { level: 2, key: withKey } });
    await page.click('#printBtn'); await settle(page, 50);
    eq([await page.evaluate(() => window.__printCalls), (await page.$eval('#printNote', n => n.classList.contains('error')))], [0, true], 'Print refuses an empty table, with a reason');
    await useRule(page, 2, 4);
    const rule = await ruleOf(page, 2, 4);
    for (const x of [0, 1, 2, 5]) await feed(page, x);
    await page.click('#printBtn'); await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, `${withKey ? 'with' : 'without'} key: Print prints`);
    const sheets = await page.$$eval('#printArea .fm-sheet', ss => ss.map(s => ({
      title: s.querySelector('h3').textContent,
      rows: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => td.textContent)),
      text: s.textContent,
      dots: s.querySelectorAll('svg circle.g-pt').length,
      line: s.querySelectorAll('svg path.g-line').length,
    })));
    eq(sheets.length, withKey ? 2 : 1, `${withKey ? 'with' : 'without'} key: ${withKey ? 2 : 1} sheet(s)`);
    eq(sheets[0].rows, [['0', ''], ['1', ''], ['2', ''], ['5', '']], 'the worksheet has the inputs and blank outputs');
    const ruleText = await textOf(page, rule);
    ok(!sheets[0].text.includes(ruleText.slice(4)) && !sheets[0].text.includes(await evalOf(page, rule, 5)), 'the worksheet shows neither the rule nor an output');
    if (withKey) {
      eq(sheets[1].rows, await Promise.all([0, 1, 2, 5].map(async x => [await fmt(page, x), await evalOf(page, rule, x)])), 'the key has every output');
      ok(sheets[1].text.includes('The rule:  ' + ruleText), 'the key has the rule');
      eq([sheets[1].dots, sheets[1].line], [4, 1], 'the key has the graph: four dots and the line');
    }
    const pdf = await pdfOf(page);
    eq(pdfPages(pdf), withKey ? 2 : 1, `${withKey ? 'with' : 'without'} key: Chromium's PDF is ${withKey ? 2 : 1} page(s)`);
    await page.context().close();
  }
  {
    const page = await open({ settings: { level: 1, key: true } });
    await feed(page, 3);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .fm-sheet', s => s.length), 2, 'Ctrl+P with no button pressed builds the worksheet and key');
    await page.uncheck('#keyBox'); await settle(page, 30);
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.dispatchEvent(new Event('beforeprint')); });
    eq(await page.$$eval('#printArea .fm-sheet', s => s.length), 1, 'unticking the key leaves the worksheet alone');
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 760 });
    for (const x of [1, 2, 3, 4]) await feed(page, x);
    await page.click('#graphBtn'); await page.click('#revealBtn'); await settle(page, 50);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'at 360 px nothing is wider than the screen');
    await page.context().close();
  }

  // ---- axe: light and dark, hidden and revealed with the graph ----
  for (const dark of [false, true]) {
    for (const shown of [false, true]) {
      const page = await open({ dark });
      for (const x of [1, 2, 3, 4]) await feed(page, x);
      if (shown) { await page.click('#revealBtn'); await page.click('#graphBtn'); await settle(page, 50); }
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'}, rule ${shown ? 'shown, graph open' : 'hidden'})`);
      eq(page.__errs, [], `no page errors (${dark ? 'dark' : 'light'})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
