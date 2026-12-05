// smoke-equation-balancer.mjs — 106 Chemical Equation Balancer in a real browser (S18, AI-138).
//
//   node Tools/equation-balancer/test/smoke-equation-balancer.mjs   (npm run test:equation-balancer-smoke)
//
// What it holds, in the spec's words: stepping the coefficients to 2, 1, 2 on the water starter flips
// the status to balanced; typing a bad formula shows an error and keeps the old equation; a link
// round-trip carries the coefficients. And beyond them: a stepper never goes below 1 or above 12 and
// answers Up and Down; a row per element with a beam that tips toward the heavier side and lies level
// when balanced; the hint toggle; "Show a balanced answer"; every starter loads with its molecules
// drawn; a typed equation replaces the steppers; the three predictions veil the element rows; the
// worksheet has eight equations with a box before each formula, the inventory table and the key on
// page two, and Chromium's PDF is two pages as the preview says; a snapshot is a PNG; reduced motion
// stills the beams; axe is clean in both themes; nothing is stored and nothing offsite is asked for.
// Exits 1 on any failure.

/* global EquationModel -- 106's model (Tools/equation-balancer/eb-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8827;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/106-chemical-equation-balancer.html';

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
  const coefs = () => page.evaluate(() => window.eb.state.coefs.slice());
  const shown = () => page.evaluate(() => [...document.querySelectorAll('#coefs [data-sim-part="output"]')].map(o => Number(o.textContent)));
  const rows = () => page.evaluate(() => [...document.querySelectorAll('#rows [data-element]')].map(g => ({
    el: g.getAttribute('data-element'), l: Number(g.getAttribute('data-left')), r: Number(g.getAttribute('data-right')),
    angle: Number(g.querySelector('.eb-tilt').getAttribute('data-angle')), words: (g.querySelector('.eb-verdict') || { textContent: '' }).textContent
  })));
  const plus = i => page.click(`#coefs [data-sim-control="c${i}"] [data-sim-part="plus"]`);
  const minus = i => page.click(`#coefs [data-sim-control="c${i}"] [data-sim-part="minus"]`);
  const lastSaid = () => page.evaluate(() => window.live.last());

  /* ── the standard layout; it opens on the water starter as written ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const box = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom }; });
  ok(box.bottom <= 1080, 'the picture is whole on a 1920 by 1080 screen (bottom ' + Math.round(box.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'picture text is at least 18 logical px');
  eq(await page.evaluate(() => [window.eb.eq().reactants, window.eb.eq().products]), [['H2', 'O2'], ['H2O']], 'opens on H2 + O2 -> H2O');
  eq([await coefs(), await shown()], [[1, 1, 1], [1, 1, 1]], 'every coefficient starts at 1');
  eq(await page.textContent('#status'), 'Not balanced yet', 'the picture says not balanced yet');
  eq(await readout('status'), 'Not balanced yet: O is short on the right.', 'the status names the element that is off');
  eq(await rows(), [{ el: 'H', l: 2, r: 2, angle: 0, words: '✓ balanced' }, { el: 'O', l: 2, r: 1, angle: -3, words: 'off by 1' }], 'a row per element; the O beam tips to the left, the heavier side');
  eq(await readout('total'), '4 and 3', 'total atoms, left and right');
  ok(/Atoms are never created or destroyed/.test(await page.textContent('#svg')), 'the banner says atoms are never created or destroyed');
  ok(/REACTANTS/.test(await page.textContent('#svg')) && /PRODUCTS/.test(await page.textContent('#svg')), 'the sides are named reactants and products');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-species="2"] tspan')].map(t => t.textContent).join('')), '1 H2​O', 'the formula is drawn as pieces: H, a subscript 2, O');
  eq(await page.evaluate(() => getComputedStyle(document.querySelectorAll('[data-species="2"] tspan')[3]).fontSize), '26.4px', 'the subscript is smaller than the formula');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-molecules]')].map(g => [g.getAttribute('data-molecules'), g.getAttribute('data-drawn')])), [['H2', '1'], ['O2', '1'], ['H2O', '1']], 'one molecule of each');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-molecules="H2O"] .eb-sym')].map(t => t.textContent)), ['H', 'H', 'O'], 'a water molecule is two H atoms and an O atom, each lettered');
  eq(await page.evaluate(() => document.querySelectorAll('[marker-end], marker').length), 0, 'no marker-end anywhere');

  /* ── stepping to 2, 1, 2 flips the status ── */
  await plus(0);
  await plus(2);
  eq(await coefs(), [2, 1, 2], 'two clicks make 2 H2 + O2 -> 2 H2O');
  eq(await page.textContent('#status'), '✓ Balanced', 'the picture says balanced');
  eq(await readout('status'), 'Balanced: every element has the same number of atoms on both sides.', 'and so does the status');
  eq((await rows()).map(r => [r.l, r.r, r.angle]), [[4, 4, 0], [2, 2, 0]], 'every beam is level: H 4 and 4, O 2 and 2');
  ok(/^Balanced! 2 H2 \+ O2 → 2 H2O/.test(await lastSaid()), 'the announcer says Balanced once it is: ' + await lastSaid());
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-molecules]')].map(g => g.getAttribute('data-drawn'))), ['2', '1', '2'], 'two H2 molecules and two H2O molecules are drawn');
  eq(await page.evaluate(() => window.eb.eq().products), ['H2O'], 'nothing changed a subscript');
  await plus(1);
  eq(await page.textContent('#status'), 'Not balanced yet', 'one more O2 and it is off again');

  /* ── the stepper's limits and keys ── */
  await page.click('#reset');
  eq(await coefs(), [1, 1, 1], 'Reset coefficients puts every big number back to 1');
  eq(await page.evaluate(() => document.querySelector('#coefs [data-sim-control="c0"] [data-sim-part="minus"]').disabled), true, 'the minus button is off at 1: a coefficient is never 0');
  await page.focus('#coefs [data-sim-control="c0"] [data-sim-part="plus"]');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  eq((await coefs())[0], 3, 'Up on a stepper adds one');
  await page.keyboard.press('ArrowDown');
  eq((await coefs())[0], 2, 'Down takes one away');
  await page.keyboard.press('End');
  eq((await coefs())[0], 12, 'End goes to 12');
  await page.keyboard.press('ArrowUp');
  eq((await coefs())[0], 12, 'and no higher');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-sim-part')), 'minus', 'the plus button turned off at 12 and focus moved to minus');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  eq((await coefs())[0], 1, 'Home goes to 1, and Down stays there');
  await minus(2).catch(() => {});
  eq((await coefs())[2], 1, 'a click on a disabled minus does nothing');

  /* ── hints ── */
  eq(await readout('hint'), 'Hidden. Press “Show a balanced answer”.', 'the answer is hidden until asked for');
  await page.click('#answer');
  eq(await readout('hint'), '2 H2 + 1 O2 → 2 H2O', 'Show a balanced answer gives it as a hint');
  eq(await coefs(), [1, 1, 1], 'and does not change the steppers');
  await page.uncheck('[data-sim-control="showOff"] [data-sim-part="input"]');
  eq((await rows()).map(r => r.words), ['✓ balanced', ''], 'with the hint off, an element that is off is not named');
  eq(await readout('status'), 'Not balanced yet.', 'nor in the status');
  await page.check('[data-sim-control="showOff"] [data-sim-part="input"]');
  eq((await rows())[1].words, 'off by 1', 'with it on again, it is');

  /* ── every starter ── */
  const starters = await page.evaluate(() => EquationModel.STARTERS.map(s => ({ id: s.id, answer: s.answer, n: s.answer.length })));
  eq(starters.length, 16, 'sixteen starters');
  eq(await page.evaluate(() => document.querySelectorAll('#preset option').length), 19, 'the select holds a prompt, two presets and the sixteen');
  for (const s of starters) {
    await page.selectOption('#preset', s.id);
    const got = await page.evaluate(() => [window.eb.state.starter, window.eb.state.coefs.length, document.querySelectorAll('#coefs [data-sim-control]').length,
      document.querySelectorAll('[data-molecules]').length]);
    eq(got, [s.id, s.n, s.n, s.n], `${s.id}: loads with a stepper and molecules for each substance`);
    await page.evaluate(a => a.forEach((k, i) => window.eb.setCoef(i, k)), s.answer);
    eq(await page.textContent('#status'), '✓ Balanced', `${s.id}: its answer balances on screen`);
    const fit = await page.evaluate(() => [...document.querySelectorAll('[data-species]')].every(t => {
      const b = t.getBBox(), i = Number(t.getAttribute('data-species')), next = document.querySelector(`[data-species="${i + 1}"]`);
      return b.x >= 0 && b.x + b.width <= 900 && (!next || b.x + b.width <= next.getBBox().x);
    }));
    ok(fit, `${s.id}: the equation fits across the picture with no overlap`);
  }
  await page.selectOption('#preset', 'neutralize');
  eq(await page.textContent('#status'), '✓ Balanced', '"Already balanced" is balanced as written');
  await page.selectOption('#preset', 'methane');
  eq([await page.evaluate(() => window.eb.state.starter), await coefs(), await page.textContent('#status')], ['methane', [1, 1, 1, 1], 'Not balanced yet'], '"Try it: methane" starts at all ones');
  ok(/Start with carbon/.test(await lastSaid()), 'and says where to start');

  /* ── type your own ── */
  await page.fill('#own', 'H2 + o2 -> H2O');
  await page.click('#ownGo');
  eq(await page.evaluate(() => [document.getElementById('ownErr').hidden, window.eb.state.starter]), [false, 'methane'], 'a bad formula shows an error and keeps the old equation');
  ok(/capital letter.*character 6/.test(await page.textContent('#ownErr')), 'the error says what and where: ' + await page.textContent('#ownErr'));
  eq(await page.getAttribute('#own', 'aria-invalid'), 'true', 'the box is marked invalid');
  await page.fill('#own', 'H2 + O2 -> NaCl');
  await page.click('#ownGo');
  ok(/can never balance/.test(await page.textContent('#ownErr')), 'an element on one side only is refused');
  await page.fill('#own', 'Fe + O2 -> Fe2O3');
  await page.press('#own', 'Enter');
  eq(await page.evaluate(() => [document.getElementById('ownErr').hidden, window.eb.state.starter, window.eb.state.text, window.eb.state.coefs, document.querySelectorAll('#coefs [data-sim-control]').length]),
    [true, '', 'Fe + O2 -> Fe2O3', [1, 1, 1], 3], 'a good one replaces the equation and the steppers');
  await page.fill('#own', '4Fe + 3O2 -> 2Fe2O3');
  await page.click('#ownGo');
  eq([await coefs(), await page.textContent('#status')], [[4, 3, 2], '✓ Balanced'], 'numbers typed in front are read as coefficients');
  await page.fill('#own', 'H2 + O2 + N2 -> H2O + NH3');
  await page.click('#ownGo');
  await page.click('#answer');
  eq(await readout('hint'), 'More than one way: this line is not a single reaction.', 'two reactions in one line: the hint says so');

  /* ── a link carries the equation and the coefficients ── */
  await page.selectOption('#preset', 'propane');
  await page.evaluate(() => [1, 5, 3, 4].forEach((k, i) => window.eb.setCoef(i, k)));
  const payload = await page.evaluate(() => window.simState.payload());
  eq(payload.values, { s: 'propane', t: '', c: '1,5,3,4', h: true }, 'the link holds the starter and the coefficients');
  const link = async p => URL_PAGE + '?sim=' + await page.evaluate(x => StateLink.encodeState(x), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link(payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.eb.state.starter, window.eb.state.coefs, document.getElementById('status').textContent]), ['propane', [1, 5, 3, 4], '✓ Balanced'], 'the link opens propane at 1, 5, 3, 4, balanced');
  await sp.goto(await link({ schema: 1, values: { s: '', t: 'Al + O2 -> Al2O3', c: '4,30,0', h: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.eb.state.starter, window.eb.state.text, window.eb.state.coefs, window.eb.state.showOff]), ['', 'Al + O2 -> Al2O3', [4, 12, 1], false],
    'a typed equation travels too, its coefficients clamped to 1 to 12');
  await sp.goto(await link({ schema: 1, values: { s: '', t: 'h2 + o2 -> h2o', c: '1,1,1' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.eb.state.starter, document.getElementById('shareNote').hidden]), ['water', false], 'a link with a bad equation is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── the predictions veil the element rows ── */
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  ok(/as written: is it balanced/.test(await page.textContent('.sim-predict-q')), 'Predict asks whether H2 + O2 -> H2O is balanced');
  eq([await page.evaluate(() => window.eb.state.starter), await coefs()], ['water', [1, 1, 1]], 'and shows it as written');
  eq(await page.evaluate(() => [document.getElementById('rows').classList.contains('sim-veiled'), window.outs.el.classList.contains('sim-veiled')]), [true, true], 'the element rows and the readouts are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=No');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/2 oxygen atoms on the left/.test(await page.textContent('.sim-predict')), 'the reveal counts the oxygen');
  eq(await page.evaluate(() => document.getElementById('rows').classList.contains('sim-veiled')), false, 'and the rows are back');
  await page.click('#ask');
  ok(/small numbers/.test(await page.textContent('.sim-predict-q')), 'the second question is about the small numbers');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/different substance/.test(await page.textContent('.sim-predict')), 'its answer: that would be a different substance');
  await page.click('#ask');
  eq(await coefs(), [2, 1, 2], 'the third question shows 2 H2 + O2 -> 2 H2O');
  await page.click('.sim-predict-choice >> text=4');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/4 on each side/.test(await page.textContent('.sim-predict')), 'its answer is 4 on each side');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the worksheet: eight equations with boxes, the inventory, the key on page two ── */
  await page.selectOption('#preset', 'water');
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      items: a.querySelectorAll('.eb-list li').length,
      boxes: [...a.querySelectorAll('.eb-list li')].map(li => li.querySelectorAll('.eb-box').length),
      first: a.querySelector('.eb-list li').textContent,
      subs: a.querySelector('.eb-list li').querySelectorAll('sub').length,
      inventory: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(tr => [...tr.cells].map(c => c.textContent)),
      key: [...a.querySelectorAll('.eb-key .eb-keyline')].map(p => p.textContent)
    };
  });
  eq(sheet.title, 'Balancing chemical equations', 'the worksheet\'s title');
  eq(sheet.items, 8, 'eight equations');
  eq(sheet.boxes, [3, 3, 3, 3, 3, 3, 4, 4], 'a box before every formula');
  ok(/^1\.\s+H2\s+\+\s+O2\s+→\s+H2O/.test(sheet.first.replace(/\s+/g, ' ')) && sheet.subs === 3, 'number 1 is the equation on the board, with real subscripts: ' + sheet.first);
  eq(sheet.inventory, [['H', '', ''], ['O', '', '']], 'the atom inventory has a blank row per element of number 1');
  eq(sheet.key.slice(0, 2).map(t => t.replace(/\s+/g, ' ')), ['1. 2 H2 + 1 O2 → 2 H2O', '2. 1 N2 + 3 H2 → 2 NH3'], 'the key gives each answer, a 1 written');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 2', 'the print preview is two pages: the worksheet and the key');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, 'Chromium prints two pages, as the preview said');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
  await page.click('#print');
  eq(await page.evaluate(() => window.printed), 1, 'Print builds the sheet and prints once');
  await page.evaluate(() => window.eb.useStarter('photosynthesis'));
  await page.evaluate(() => window.sheet.render());
  eq(await page.evaluate(() => document.querySelector('#printArea .eb-list li').textContent.replace(/\s+/g, ' ').split('carbon')[0].trim()), '1. CO2 + H2O → C6H12O6 + O2',
    'the worksheet starts at the equation on the board');

  /* ── a snapshot is a PNG ── */
  const png = await page.evaluate(async () => { const b = await SimKit.snapshot.svg(document.getElementById('svg')); return [b.type, b.size > 2000]; });
  eq(png, ['image/png', true], 'a snapshot of the picture is a PNG');

  /* ── reduced motion: the beams jump ── */
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('.eb-tilt')).transitionDuration), '0.35s', 'the beams tip with a short transition');
  await page.evaluate(() => SimKit.motion._force(true));
  await page.evaluate(() => window.eb.draw());
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('.eb-tilt')).transitionDuration), '0s', 'under reduced motion they jump');
  await page.evaluate(() => SimKit.motion._force(null));

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => window.eb.useStarter('water'));
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ── reduced motion from the start ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), document.getElementById('stage').classList.contains('eb-still')]), [true, true], 'opened under reduced motion, the beams are still');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-equation-balancer: ${passed} passed, ${failed} FAILED` : `smoke-equation-balancer: ${passed} passed`);
process.exit(failed ? 1 : 0);
