// smoke-punnett.mjs — 103 Punnett Square Lab in a real browser (S03, AI-126).
//
//   node Tools/punnett/test/smoke-punnett.mjs   (npm run test:punnett-smoke)
//
// What it holds, in the spec's words: the dihybrid preset renders a 4x4 table; Make 20 raises the
// count to exactly 20; the grid stays hidden until Reveal; a link round-trip reproduces the same
// offspring. And beyond them: the grid is a real <table> with row and column headers; every preset
// gives the ratio the spec names; snapdragon Rr x Rr shows red, pink and white; Make 1 and Make 100;
// Clear; the "small samples vary" line under 40; the three predictions; the drawn offspring agree
// with PunnettModel.draw on the same seeds; a bad link is refused and a clamped one is cleaned; the
// sheet has a blank grid with the gametes on its edges, a 20-row tally and a ratio table, and
// Chromium's PDF agrees with the preview; the snapshot is a PNG; under reduced motion the offspring
// appear with no animation; axe is clean in both themes; the page stores nothing and asks for
// nothing offsite. Exits 1 on any failure.

/* global PunnettModel -- the page's model (Tools/punnett/pn-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8817;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/103-punnett-square-lab.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const cells = () => page.evaluate(() => [...document.querySelectorAll('#grid tbody td')].map(td => (td.querySelector('.pn-cell-geno') || {}).textContent || ''));
  const made = () => page.evaluate(() => window.pn.children().length);
  const reveal = async () => { await page.click('.sim-predict button:has-text("Reveal the answer")'); await settle(page, 50); };

  /* ── the standard layout; it opens on Rr x Rr seed shape with the grid empty ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['shape', 'Rr', 'Rr', false], 'opens on Rr x Rr, seed shape, grid empty');
  const st = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
  ok(st <= 1080, 'the stage is whole on a 1920 by 1080 screen (bottom ' + Math.round(st) + ')');
  const bar = await page.evaluate(() => { const b = document.getElementById('bar'); return b.getBoundingClientRect().height; });
  ok(bar < 70, 'the toolbar is one row at 1920 (' + Math.round(bar) + ' px)');
  eq(await page.evaluate(() => {
    const t = document.getElementById('grid');
    return [t.tagName, t.querySelectorAll('thead th[scope="col"]').length, t.querySelectorAll('tbody th[scope="row"]').length, !!t.querySelector('caption')];
  }), ['TABLE', 2, 2, true], 'the grid is a real table with column and row headers and a caption');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th')].map(th => th.textContent)), ['R', 'r'], "parent 1's gametes across the top");
  eq(await cells(), ['', '', '', ''], 'the cells are empty before a prediction');
  eq(await readout('genoRatio'), '–', 'the expected ratio is not shown before the grid is');

  /* ── the grid stays hidden until Reveal ── */
  await page.click('#showGrid');
  await settle(page, 50);
  eq(await page.evaluate(() => [window.gate.open, window.gate.revealed]), ['fraction', false], 'Show the grid asks the prediction first');
  eq(await page.textContent('.sim-predict [data-sim-part="question"]'), 'Rr × Rr: what fraction of the offspring do you expect to be wrinkled (rr)?', 'the question names the cross and the recessive trait');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.textContent)), ['0', '1/4', '1/2', '3/4', 'All of them'], 'its choices');
  eq(await cells(), ['', '', '', ''], 'the grid is still empty while the question is open');
  eq(await page.evaluate(() => document.getElementById('results').classList.contains('sim-veiled')), true, 'the results are veiled while the question is open');
  await page.click('.sim-predict [data-sim-choice="1/4"]');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/4', 'the answer is 1/4');
  ok(/1 of the 4 boxes is rr/.test(await page.textContent('.sim-predict [data-sim-part="explain"]')), 'the explanation counts the boxes');
  eq(await cells(), ['RR', 'Rr', 'Rr', 'rr'], 'the grid fills on Reveal');
  eq([await readout('genoRatio'), await readout('phenoRatio')], ['1 RR : 2 Rr : 1 rr', '3 round : 1 wrinkled'], 'the expected ratios');

  /* ── making offspring ── */
  await page.click('#make20');
  await settle(page, 50);
  eq(await made(), 20, 'Make 20 raises the count to exactly 20');
  eq(await readout('made'), '20', 'the readout says 20');
  eq(await page.evaluate(() => [...document.querySelectorAll('#tally tbody td:last-child')].reduce((s, td) => s + Number(td.textContent), 0)), 20, 'the observed column adds up to 20');
  eq(await page.evaluate(() => document.getElementById('vary').hidden), false, 'small samples vary: shown under 40');
  ok(/^#\d+$/.test(await readout('drawSet')), 'the draw set number is shown: ' + await readout('drawSet'));
  const same = await page.evaluate(() => {
    const d = window.pn.state.draws;
    const again = [].concat(...d.map(x => PunnettModel.draw('Rr', 'Rr', x.n, Grouping.rng(x.seed))));
    return JSON.stringify(again) === JSON.stringify(window.pn.children());
  });
  eq(same, true, 'the offspring are PunnettModel.draw on the stored seed');
  await page.click('#make1');
  await page.click('#make20');
  await settle(page, 50);
  eq(await made(), 41, 'Make 1 and Make 20 add 1 and 20');
  eq(await page.evaluate(() => document.getElementById('vary').hidden), true, 'the small-samples line goes at 40 and more');
  eq(await page.evaluate(() => window.pn.state.draws.length), 3, 'one draw set per press');
  eq(await page.evaluate(() => new Set(window.pn.state.draws.map(d => d.seed)).size), 3, 'each press has its own seed');
  eq(await page.evaluate(() => document.querySelectorAll('#dots > g').length), 41, 'one drawing per offspring');
  ok(await page.evaluate(() => document.querySelectorAll('#dots > g.pn-new').length) >= 1, 'new offspring appear with the pop (motion allowed)');
  await page.click('#clear');
  eq(await made(), 0, 'Clear offspring empties them');
  eq(await readout('drawSet'), '–', 'and the draw set');

  /* ── presets: each gives the ratio the spec names ── */
  const PRESETS = {
    'rr-rr': ['3 round : 1 wrinkled', 4],
    test: ['1 round : 1 wrinkled', 4],
    pure: ['all round', 4],
    di: ['9 round yellow : 3 round green : 3 wrinkled yellow : 1 wrinkled green', 16],
    'di-test': ['1 round yellow : 1 round green : 1 wrinkled yellow : 1 wrinkled green', 16],
    'snap-rw': ['all pink', 4],
    'snap-pp': ['1 red : 2 pink : 1 white', 4]
  };
  for (const [id, [ratio, n]] of Object.entries(PRESETS)) {
    await page.selectOption('#preset', id);
    await settle(page, 30);
    eq(await page.evaluate(() => window.pn.state.filled), false, `${id}: a new cross empties the grid`);
    await page.click('#showGrid');
    await reveal();
    eq([await readout('phenoRatio'), (await cells()).length], [ratio, n], `${id}: ${ratio}, ${n} cells`);
  }
  /* the dihybrid preset renders a 4x4 table */
  await page.selectOption('#preset', 'di');
  await page.click('#showGrid'); await reveal();
  eq(await page.evaluate(() => [document.querySelectorAll('#grid tbody tr').length, document.querySelectorAll('#grid tbody tr:first-child td').length]), [4, 4], 'dihybrid: a 4x4 table');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th')].map(th => th.textContent)), ['RY', 'Ry', 'rY', 'ry'], 'dihybrid gametes on the edge');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.textContent)), ['0', '1/16', '1/8', '1/4', '1/2', 'All of them'], 'two traits: sixteenths in the choices');
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/16', 'dihybrid: 1/16 wrinkled and green');
  await page.click('#make100');
  await settle(page, 50);
  eq(await made(), 100, 'Make 100');
  eq(await page.evaluate(() => document.querySelectorAll('#tally tbody tr').length), 9, 'dihybrid: nine genotype rows');
  /* snapdragon pink x pink: three colours, drawn with three marks */
  await page.selectOption('#preset', 'snap-pp');
  await page.click('#showGrid'); await reveal();
  eq(await page.evaluate(() => [...document.querySelectorAll('#tally tbody td:nth-child(2)')].map(td => td.textContent)), ['red', 'pink', 'white'], 'snapdragon: red, pink and white rows');
  ok(await page.evaluate(() => document.querySelectorAll('#grid .pn-dot').length) > 0, 'pink is drawn with dots, not by colour alone');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="p1_0"] [data-sim-part="option"]')].map(i => i.parentNode.textContent)),
    ['Two R (RR)', 'One of each (Rr)', 'Two r (rr)'], 'incomplete dominance: no "dominant" in the choices');

  /* ── the parents' controls change the cross ── */
  await page.check('[data-sim-control="set"] input[value="shape"]');
  await page.check('[data-sim-control="p2_0"] input[value="rr"]');
  eq(await page.evaluate(() => [window.pn.state.p1, window.pn.state.p2]), ['Rr', 'rr'], 'picking "Two recessive" for parent 2 makes Rr x rr');
  eq(await page.inputValue('#preset'), 'test', 'and the preset menu names it');
  await page.check('[data-sim-control="set"] input[value="two"]');
  eq(await page.evaluate(() => [window.pn.state.p1, document.querySelectorAll('[data-sim-control^="p1_"]').length]), ['RrYy', 2], 'two traits: two genes per parent');

  /* ── the other two predictions ── */
  await page.evaluate(() => window.gate.show('fifth'));
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['shape', 'Rr', 'Rr', false], 'the fifth-offspring question sets up Rr x Rr');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/4', 'each offspring is independent: 1/4');
  await page.evaluate(() => window.gate.show('kinds'));
  eq(await page.evaluate(() => [window.pn.state.p1, window.pn.state.p2]), ['RR', 'rr'], 'the genotypes question sets up RR x rr');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: One', 'RR x rr: one genotype');
  eq(await cells(), ['Rr', 'Rr', 'Rr', 'Rr'], 'all Rr');
  eq(await readout('genoRatio'), 'all Rr', 'one genotype reads "all Rr", not "1 Rr"');
  await page.evaluate(() => window.pn.setCross({ set: 'shape', p1: 'rr', p2: 'rr' }));
  await page.click('#showGrid'); await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="explain"]'), 'All 4 boxes are rr, so every offspring will be wrinkled.', 'rr x rr: every box, said as certain');
  eq(await page.textContent('#par1 .pn-pheno'), 'wrinkled pea seed', 'the parent card names a seed');
  await page.evaluate(() => window.pn.applyPreset('snap-rw', true));
  eq(await page.evaluate(() => [document.getElementById('domNote').hidden, document.getElementById('snapNote').hidden]), [true, false], 'snapdragons: the no-dominance note instead');

  /* ── keys ── */
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.pn.applyPreset('rr-rr', true); });
  await page.keyboard.press('m');
  eq(await made(), 20, 'm makes 20');
  await page.keyboard.press('c');
  eq(await made(), 0, 'c clears');

  /* ── a link reproduces the same offspring ── */
  await page.selectOption('#preset', 'di');
  await page.click('#showGrid'); await reveal();
  await page.click('#make20'); await page.click('#make100');
  const sent = await page.evaluate(() => ({ kids: window.pn.children(), payload: window.simState.payload() }));
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), sent.payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['two', 'RrYy', 'RrYy', true], 'a shared cross opens as sent');
  eq(await sp.evaluate(() => JSON.stringify(window.pn.children())) === JSON.stringify(sent.kids), true, 'with exactly the same 120 offspring');
  const link = async values => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), { schema: 1, values });
  await sp.goto(await link({ set: 'shape', p1: 'rR', p2: 'rr', filled: false, draws: '5*20.bad.7*99.9*1' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.p1, window.pn.state.draws]), ['Rr', [{ seed: 5, n: 20 }, { seed: 9, n: 1 }]], 'a link is tidied: rR reads Rr, a bad press is dropped');
  await sp.goto(await link({ set: 'shape', p1: 'Aa', p2: 'rr', filled: true, draws: '' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.p1, document.getElementById('shareNote').hidden]), ['Rr', false], 'a genotype that does not fit is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── the snapshot is a PNG ── */
  const snap = await page.evaluate(async () => {
    const b = await SimKit.snapshot.svg(window.pn.buildSnapshot(), {});
    return [b.type, b.size > 5000];
  });
  eq(snap, ['image/png', true], 'the snapshot is a PNG');
  const dl = page.waitForEvent('download');
  await page.click('#shot');
  eq((await dl).suggestedFilename(), 'punnett-RrYy-x-RrYy.png', 'Snapshot downloads punnett-RrYy-x-RrYy.png');

  /* ── print: a blank grid, a prediction, a 20-row tally and a ratio table ── */
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const svg = a.querySelector('.sim-sheet-picture svg');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      rects: svg.querySelectorAll('rect').length,
      texts: [...svg.querySelectorAll('text')].map(t => t.textContent),
      tallyRows: a.querySelectorAll('.pn-strip tbody tr').length,
      ratioRows: a.querySelectorAll('.sim-sheet-data:not(.pn-strip) tbody tr').length,
      setup: [...a.querySelectorAll('.sim-sheet-setup td')].map(td => td.textContent)
    };
  });
  eq(sheet.title, 'Punnett square: RrYy × RrYy', 'the sheet names the cross');
  eq(sheet.rects, 16, 'a blank 4 by 4 grid');
  eq(sheet.texts, ['Parent 1: RrYy', 'Parent 2: RrYy', 'RY', 'Ry', 'rY', 'ry', 'RY', 'Ry', 'rY', 'ry'], 'the parents and their gametes on the edges, and nothing in the cells');
  eq([sheet.tallyRows, sheet.ratioRows], [20, 4], 'a 20-row coin-flip tally and a ratio row per trait');
  eq(sheet.setup, ['seed shape and seed color', 'RrYy, round yellow', 'RrYy, round yellow'], 'the setup table');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  const previewSays = await page.textContent('.pk-preview-status');
  const previewPages = Number(previewSays.replace(/^Page 1 of /, ''));
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), previewPages, 'Chromium prints as many pages as the preview said (' + previewPages + ')');
  ok(previewPages <= 2, 'the sheet is at most two pages');
  await page.emulateMedia({ media: 'screen' });
  await page.selectOption('#preset', 'snap-pp');
  await page.evaluate(() => window.sheet.render());
  eq(await page.evaluate(() => document.querySelectorAll('#printArea .sim-sheet-picture svg rect').length), 4, 'one trait: a blank 2 by 2 grid');
  eq(await page.evaluate(() => [...document.querySelectorAll('#printArea .sim-sheet-words li')].map(li => li.textContent).pop()), 'incomplete dominance', 'snapdragon: incomplete dominance in the word box');
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
  await page.click('#print');
  eq(await page.evaluate(() => window.printed), 1, 'Print builds the sheet and prints once');

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.click('#showGrid'); await reveal(); await page.click('#make20');
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.click('#showGrid'); await reveal(); await page.click('#make20');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ── reduced motion: the offspring appear at once ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.click('#make20');
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), document.querySelectorAll('#dots > g').length, document.querySelectorAll('#dots > g.pn-new').length]), [true, 20, 0],
    'under reduced motion the 20 offspring appear with no animation');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-punnett: ${passed} passed, ${failed} FAILED` : `smoke-punnett: ${passed} passed`);
process.exit(failed ? 1 : 0);
