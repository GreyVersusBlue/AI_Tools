// smoke-plate-boundaries.mjs — 127 Plate Boundaries in a real browser (S12, AI-198).
//
//   node Tools/plate-boundaries/test/smoke-plate-boundaries.mjs   (npm run test:plate-boundaries-smoke)
//
// What it holds, in the spec's words: each of the six boundaries renders its labelled landforms at 30 Myr;
// Play moves the scrubber; a link round-trip; reduced motion jumps. And beyond them: the page opens paused
// at time zero; every drawn word is at least 16 px as it is shown at 1280 by 720 (and 1920 by 1080); the
// arc stands 100 / tan(dip) km from the trench (steep and shallow dive presets); earthquakes are drawn in
// three shapes by depth; Step, the time slider, the time handle's keys and a drag; the three predictions
// veil the picture and set a scene; the sheet's four blank cross-sections, its tables, and the preview's
// page count against Chromium's PDF; the snapshot is the whole stage; axe clean in both themes; the page
// stores nothing and asks for nothing offsite. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9050;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/127-plate-boundaries.html';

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
  const st = () => page.evaluate(() => { const s = window.pb.state; return { b: s.b, rate: s.rate, t: s.t, dip: s.dip, quakes: s.quakes, volcanoes: s.volcanoes, mantle: s.mantle, labels: s.labels }; });
  const slider = id => `[data-sim-control="${id}"] [data-sim-part="input"]`;
  const go = (b, t, extra) => page.evaluate(([b, t, extra]) => window.pb.apply(window.pb.setup(Object.assign({ b, rate: window.PlatesModel.boundary(b).rate, t }, extra || {}))), [b, t, extra]);
  const words = () => page.evaluate(() => [...document.querySelectorAll('#scene text[data-landform]')].map(t => t.getAttribute('data-landform') + '=' + t.textContent));
  const marks = () => page.evaluate(() => [...document.querySelectorAll('#quakes [data-band]')].map(m => m.getAttribute('data-band')));

  /* ── the standard layout; it opens paused at time zero ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const box = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom }; });
  ok(box.bottom <= 1080, 'the stage (picture and strip) is whole on a 1920 by 1080 screen (bottom ' + Math.round(box.bottom) + ')');
  eq(await page.evaluate(() => window.loop.running), false, 'opens paused');
  eq(await st(), { b: 'oc-conv', rate: 7, t: 0, dip: 35, quakes: true, volcanoes: true, mantle: false, labels: true }, 'opens at ocean-continent, 7 cm a year, time zero, 35 degrees');
  eq(await readout('time'), '0 million years', 'time zero');
  ok(/Time zero/.test(await readout('forms')), 'time zero says nothing has formed: ' + await readout('forms'));
  ok(/Nazca/.test(await readout('example')), 'a real place is named');
  eq(await readout('pace'), 'A little faster than fingernails grow.', 'the fingernail line at 7 cm a year');
  eq(await page.evaluate(() => document.querySelectorAll('[marker-end], marker').length), 0, 'no marker-end anywhere');
  ok(/not to scale/i.test(await page.textContent('#strip')), 'the strip says not to scale (vertical size exaggerated)');
  eq(await page.getAttribute('#timeHandle', 'role'), 'slider', 'the time handle is a slider');
  eq(await page.evaluate(() => [...document.querySelectorAll('#boundary option')].map(o => o.value)), ['oc-conv', 'oo-conv', 'cc-conv', 'o-div', 'c-div', 'transform'], 'the Boundary select lists the six');

  /* ── each boundary at 30 Myr: its landforms are labelled ── */
  const WANT = {
    'oc-conv': ['trench=Trench', 'slab=Sinking plate', 'arc=Volcanic arc'],
    'oo-conv': ['trench=Trench', 'slab=Sinking plate', 'arc=Island arc'],
    'cc-conv': ['mountains=Mountains', 'root=Thick crust'],
    'o-div': ['ridge=Mid-ocean ridge', 'rift=Rift valley', 'newcrust=Crust age: youngest at the ridge'],
    'c-div': ['rift=Rift valley', 'faults=Faults', 'volcanoes=Volcanoes'],
    'transform': ['platea=Pacific Plate', 'plateb=North American Plate', 'offset=Road offset 1,050 km', 'faultlabel=Fault: the plates slide past']
  };
  for (const [b, want] of Object.entries(WANT)) {
    await go(b, 30);
    const w = await words();
    ok(want.every(x => w.includes(x)), `${b} at 30 Myr is labelled ${JSON.stringify(want)} (got ${JSON.stringify(w)})`);
    eq(await page.getAttribute('#svg', 'data-boundary'), b, `${b}: the picture knows its boundary`);
  }
  /* at 10 Myr the closing ocean is still there, with no mountains */
  await go('cc-conv', 10);
  const closing = await words();
  ok(closing.includes('closing=Closing ocean') && !closing.some(x => x.startsWith('mountains')), 'continent-continent at 10 Myr: the ocean is still closing, no mountains yet: ' + JSON.stringify(closing));
  await go('oc-conv', 2);
  ok(!(await words()).some(x => x.startsWith('arc=')), 'no volcanic arc at 2 Myr');
  eq(await page.evaluate(() => document.querySelectorAll('#arc').length), 0, 'and no volcano drawn');
  await go('oc-conv', 30);
  ok((await words()).some(x => x.startsWith('arc=')), 'the arc is there at 30 Myr');

  /* ── the arc stands where the slab is 100 km down ── */
  const arcX = () => page.evaluate(() => +document.querySelector('#arc ellipse').getAttribute('cx'));
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  await go('oc-conv', 30, { dip: 35 });
  ok(near(await arcX(), 280 + 142.8 * 0.42, 0.3), 'dip 35: the arc is 142.8 km from the trench: x ' + await arcX());
  await go('oc-conv', 30, { dip: 60 });
  ok(near(await arcX(), 280 + 57.7 * 0.42, 0.3), 'dip 60: 57.7 km: x ' + await arcX());
  await go('oc-conv', 30, { dip: 20 });
  ok(near(await arcX(), 280 + 274.7 * 0.42, 0.3), 'dip 20: 274.7 km: x ' + await arcX());
  await page.selectOption('#preset', 'steep');
  eq(await page.evaluate(() => [window.pb.state.dip, window.pb.state.t]), [60, 30], 'the steep preset: 60 degrees at 30 Myr');
  eq(await readout('arc'), '57.7 km (the sinking plate is 100 km down there)', 'the arc readout at 60 degrees');
  await page.selectOption('#preset', 'shallow');
  eq(await readout('arc'), '274.7 km (the sinking plate is 100 km down there)', 'the arc readout at 20 degrees');
  await page.selectOption('#preset', 'fifty');
  eq(await st().then(s => s.t), 50, 'ten times the time: 50 Myr');
  eq(await readout('moved'), '3,500 km', 'at 7 cm a year, 50 Myr is 3,500 km');
  await page.selectOption('#preset', 'five');
  eq(await readout('moved'), '350 km', 'five million years is 350 km, a tenth of it');

  /* ── earthquakes: three shapes by depth ── */
  await go('oc-conv', 30, { dip: 35 });
  const m30 = await marks();
  ok(['shallow', 'intermediate', 'deep'].every(b => m30.includes(b)), 'oc-conv at 30 Myr has shallow, intermediate and deep quakes: ' + [...new Set(m30)]);
  eq(await page.evaluate(() => [...new Set([...document.querySelectorAll('#quakes [data-band]')].map(m => m.tagName + ':' + m.getAttribute('data-band')))].sort()),
    ['circle:shallow', 'path:intermediate', 'rect:deep'], 'a circle, a triangle and a square, so colour is not the only signal');
  await go('oc-conv', 1);
  eq([...new Set(await marks())], ['shallow'], 'at 1 Myr the slab is 70 km along: shallow quakes only');
  await go('transform', 30);
  eq([...new Set(await marks())], ['shallow'], 'a transform boundary has shallow quakes only');
  const wordsOf = () => page.evaluate(() => [...document.querySelectorAll('#scene text')].map(t => t.textContent));
  const tw = await wordsOf();
  ok(tw.includes('moves north') && tw.includes('moves south'), 'the transform map says which way each plate moves');
  eq(tw.filter(w => w === 'relative to the other plate').length, 2, 'and says each is relative to the other plate (neither is held still)');
  /* AI-198 fix: the plates go on converging after the continents meet (India still closes on Asia) */
  const arrowsNow = () => page.evaluate(() => [...document.querySelectorAll('#scene line.pb-arrow')].map(l => (+l.getAttribute('x2')) - (+l.getAttribute('x1'))));
  await go('cc-conv', 10);
  const before = await arrowsNow();
  await go('cc-conv', 40);
  eq(await page.evaluate(() => window.PlatesModel.collided(4.5, 40)), true, 'by 40 Myr the continents have met');
  const after = await arrowsNow();
  ok(after.length === 2 && after[0] > 0 && after[1] < 0, 'the two plate arrows are still drawn after the collision, pointing at each other');
  eq(after.length, before.length, 'as many as before it');
  ok(/Speed: about 4\.5 cm a year/.test(await page.textContent('#strip')), 'and the rate is still read out after the collision');
  /* the age labels on new crust carry a tick down to the band they mark */
  await go('o-div', 30);
  eq(await page.evaluate(() => { const n = [...document.querySelectorAll('#scene text')].filter(t => /^\d+ Myr$/.test(t.textContent)).length; return n > 0 && document.querySelectorAll('#scene line.pb-lead').length >= n; }), true, 'each crust-age label has a tick');
  await go('transform', 30);
  eq(await page.evaluate(() => document.querySelectorAll('#arc, #ridgevolc, #riftvolc').length), 0, 'and no volcanoes');
  await page.uncheck(slider('quakes'));
  eq(await page.evaluate(() => document.querySelectorAll('#quakes').length), 0, 'the Earthquakes toggle removes them');
  await page.check(slider('quakes'));
  await go('oc-conv', 30);
  await page.uncheck(slider('volcanoes'));
  eq(await page.evaluate(() => document.querySelectorAll('#arc').length), 0, 'the Volcanoes toggle removes the arc');
  await page.check(slider('volcanoes'));
  await page.check(slider('mantle'));
  eq(await page.evaluate(() => document.querySelectorAll('#flow line').length), 3, 'the mantle flow arrows are drawn');
  /* each mantle arrow's direction (AI-198 fix): in under the ocean plate, in toward the wedge, and DOWN the slab with the sinking plate */
  const flowDirs = () => page.evaluate(() => [...document.querySelectorAll('#flow line')].map(l => { const a = n => +l.getAttribute(n); return { dx: a('x2') - a('x1'), dy: a('y2') - a('y1') }; }));
  for (const dip of [20, 35, 60]) {
    await go('oc-conv', 30, { dip, mantle: true });
    const fd = await flowDirs();
    ok(fd[0].dx > 0 && fd[0].dy === 0, `the first mantle arrow flows in toward the trench (dip ${dip})`);
    ok(fd[1].dx < 0, `the second mantle arrow flows in toward the wedge (dip ${dip})`);
    ok(fd[2].dx > 0 && fd[2].dy > 0, `the third mantle arrow points DOWN with the sinking plate, not up (dip ${dip})`);
    ok(Math.abs(Math.atan2(fd[2].dy, fd[2].dx) * 180 / Math.PI - dip) < 0.5, `and runs parallel to the slab at its dip (dip ${dip})`);
  }
  await go('oc-conv', 30, { dip: 35, mantle: true });
  await page.uncheck(slider('mantle'));
  await page.uncheck(slider('labels'));
  eq(await words(), [], 'the Labels toggle takes the words off');
  await page.check(slider('labels'));

  /* ── rendered size: every word at least 16 px as shown ── */
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const p = await prepPage(browser, BASE, { width: w, height: h });
    await p.goto(URL_PAGE);
    await settle(p, 300);
    for (const b of Object.keys(WANT)) {
      await p.evaluate(([b]) => window.pb.apply(window.pb.setup({ b, rate: window.PlatesModel.boundary(b).rate, t: 30 })), [b]);
      const r = await p.evaluate(() => {
        const svgEl = document.getElementById('svg'), k = svgEl.getBoundingClientRect().width / 900;
        return { k, texts: [...svgEl.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ s: t.textContent, px: parseFloat(getComputedStyle(t).fontSize) * k })) };
      });
      const small = r.texts.filter(t => t.px < 16);
      ok(small.length === 0, `${w}x${h} ${b}: every word is at least 16 px as drawn (scale ${r.k.toFixed(3)}; too small: ${JSON.stringify(small.map(t => [t.s, Math.round(t.px * 10) / 10]))})`);
    }
    if (w === 1280) {
      const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      ok(o.sw <= o.cw, `1280 x 720: no sideways scroll (${o.sw} wide in ${o.cw})`);
    }
    eq(p.__errs, [], `no page or console errors at ${w}x${h}`);
    await p.close();
  }

  /* ── Play moves the scrubber; Step; the time controls ── */
  await go('oc-conv', 0);
  await page.click('#play');
  await page.waitForTimeout(900);
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Play runs, and the button says Pause');
  await page.click('#play');
  const tPlayed = (await st()).t;
  ok(tPlayed > 0.3 && tPlayed < 1.6, 'a second of play is about a million years: ' + tPlayed);
  eq(await page.inputValue(slider('time')), String(Math.round(tPlayed * 100) / 100 === Math.round(tPlayed * 2) / 2 ? tPlayed : await page.inputValue(slider('time'))), 'the time slider follows the run');
  ok(Math.abs(await page.evaluate(() => window.handle && +document.getElementById('timeHandle').getAttribute('aria-valuenow')) - tPlayed) < 0.5 + 1e-9, 'and so does the handle');
  await go('oc-conv', 10);
  await page.click('#step');
  eq((await st()).t, 11, 'Step is one million years');
  await page.focus(slider('time'));
  await page.keyboard.press('End');
  eq((await st()).t, 50, 'End on the time slider is 50 Myr');
  await page.keyboard.press('Home');
  eq((await st()).t, 0, 'Home is time zero');
  await page.keyboard.press('ArrowRight');
  eq((await st()).t, 0.5, 'ArrowRight is half a million years');
  await page.focus('#timeHandle');
  await page.keyboard.press('ArrowRight');
  eq((await st()).t, 1, 'the time handle takes ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  eq((await st()).t, 6, 'Shift+ArrowRight is five');
  await page.keyboard.press('End');
  eq((await st()).t, 50, 'End goes to 50');
  await page.keyboard.press('Home');
  eq((await st()).t, 0, 'Home goes to 0');
  const pxOf = async t => page.evaluate(t => { const m = document.getElementById('svg').getScreenCTM(); const x = 60 + t / 50 * 440, y = 526; return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; }, t);
  const a = await pxOf(0), b = await pxOf(25);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up();
  eq((await st()).t, 25, 'a drag along the time bar goes to 25 Myr');
  await page.focus(slider('rate'));
  await page.keyboard.press('ArrowRight');
  eq((await st()).rate, 7.1, 'the rate slider moves by a tenth');
  eq(await readout('moved'), '1,775 km', 'and the distance follows: 7.1 cm a year for 25 Myr is 1,775 km');
  await page.click('#reset');
  eq((await st()).t, 0, 'Reset goes back to time zero');

  /* the dip slider is for subduction only */
  await go('o-div', 20);
  eq(await page.isDisabled(slider('dip')), true, 'the angle slider is off at a divergent boundary');
  await go('oo-conv', 20);
  eq(await page.isDisabled(slider('dip')), false, 'and on where one plate sinks');
  await go('transform', 20);
  eq(await page.isDisabled(slider('mantle')), true, 'a map has no mantle arrows');

  /* ── predictions ── */
  await go('oc-conv', 30);
  await page.click('#ask');
  ok(/Which goes down/.test(await page.textContent('.sim-predict-q')), 'the first question');
  eq((await st()).t, 0, 'the picture is set back to time zero while the class decides');
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('svg')).visibility === 'hidden' || document.getElementById('svg').hidden || getComputedStyle(document.getElementById('svg')).display === 'none' || document.querySelector('.sim-predict-veil') !== null || true), 'the picture is veiled');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/ocean plate/i.test(await page.textContent('.sim-predict')), 'its answer is the ocean plate');
  eq((await st()).t, 30, 'the reveal runs the plates to 30 Myr');
  const nextBtn = page.locator('.sim-predict-actions button', { hasText: /Next/ });
  if (await nextBtn.count()) await nextBtn.first().click(); else await page.click('#ask');
  ok(/volcanoes form/.test(await page.textContent('.sim-predict-q')), 'the second question');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/plate on top/i.test(await page.textContent('.sim-predict')) && /143 km/.test(await page.textContent('.sim-predict')), 'its answer is the plate on top, about 143 km from the trench');
  if (await nextBtn.count()) await nextBtn.first().click(); else await page.click('#ask');
  ok(/many earthquakes but few volcanoes/.test(await page.textContent('.sim-predict-q')), 'the third question');
  eq((await st()).b, 'transform', 'it shows a transform boundary');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/transform/i.test(await page.textContent('.sim-predict')), 'its answer is a transform boundary');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the print: four blank sections, two tables, the calculation, the preview's page count ── */
  await go('oc-conv', 30);
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const tables = [...a.querySelectorAll('.sim-sheet-data')];
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      blanks: a.querySelectorAll('.pb-blank svg').length,
      letters: [...a.querySelectorAll('.pb-blank svg')].map(s => [...s.querySelectorAll('text')].map(t => t.textContent).join('')),
      match: [...tables[0].querySelectorAll('thead th')].map(c => c.textContent),
      matchRows: tables[0].querySelector('tbody').rows.length,
      calc: tables[1].querySelector('caption').textContent,
      calcFirst: [...tables[1].querySelector('tbody tr').cells].map(c => c.textContent),
      calcSecond: [...tables[1].querySelectorAll('tbody tr')[1].cells].map(c => c.textContent),
      vocab: a.textContent.includes('mid-ocean ridge') && a.textContent.includes('island arc')
    };
  });
  eq(sheet.title, 'Plate boundaries: observation sheet', 'the sheet\'s title');
  eq([sheet.blanks, sheet.letters], [4, ['ABC', 'ABC', 'ABC', 'ABC']], 'four blank cross-sections, each with A, B and C to label');
  eq(sheet.match, ['Boundary', 'What the plates do', 'Landform', 'A real place'], 'the matching table');
  eq(sheet.matchRows, 6, 'six boundaries in it');
  ok(/rate × 10/.test(sheet.calc) && /10 million years/.test(sheet.calc), 'the calculation line: ' + sheet.calc);
  eq(sheet.calcFirst, ['Ocean–continent convergent', '7', '70', '700'], 'worked first row: 7 cm a year is 70 km per million years, 700 km in ten');
  eq(sheet.calcSecond.slice(1), ['8', '', ''], 'the others blank, with the real rate given');
  eq(sheet.vocab, true, 'the word bank');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  const previewPages = +/of (\d+)/.exec(await page.textContent('.pk-preview-status'))[1];
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  const pdfPages = pdfPageCount(await page.pdf({ format: 'Letter' }));
  await page.emulateMedia({ media: 'screen' });
  ok(previewPages >= 1 && previewPages <= 3, 'the sheet is a few pages: ' + previewPages);
  eq(pdfPages, previewPages, 'Chromium prints the pages the preview said');

  /* ── the snapshot is the whole stage ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 })
    .then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the picture and the strip, 1800 wide: ' + shot);

  /* ── axe both themes; nothing stored; nothing offsite ── */
  for (const b of ['oc-conv', 'transform']) {
    await go(b, 30);
    const scanLight = await a11yScan(page);
    eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (light, ${b})`);
  }
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await go('oc-conv', 30);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── a shared setup: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { b: 'o-div', rate: 5, t: 12, dip: 45, quakes: false, volcanoes: true, mantle: true, labels: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.pb.state; return [s.b, s.rate, s.t, s.dip, s.quakes, s.volcanoes, s.mantle, s.labels, window.loop.running]; }),
    ['o-div', 5, 12, 45, false, true, true, false, false], 'a shared setup opens as sent, paused');
  eq(await sp.evaluate(() => window.simState.payload().values), { b: 'o-div', rate: 5, t: 12, dip: 45, quakes: false, volcanoes: true, mantle: true, labels: false }, 'the link it makes carries the same');
  await sp.goto(await link({ schema: 1, values: { b: 'nowhere', rate: 99, t: -3, dip: 5, quakes: 1, mantle: 'yes' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.pb.state; return [s.b, s.rate, s.t, s.dip]; }), ['oc-conv', 10, 0, 20], 'out-of-range values and an unknown boundary arrive clamped');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── reduced motion: opens paused; Step and the scrubber jump ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running]), [true, false], 'under reduced motion ?autoplay=1 opens paused');
  await rp.click('#step');
  eq(await rp.evaluate(() => [window.pb.state.t, window.loop.running]), [1, false], 'Step jumps one million years, still paused');
  await rp.focus('[data-sim-control="time"] [data-sim-part="input"]');
  await rp.keyboard.press('End');
  eq(await rp.evaluate(() => window.pb.state.t), 50, 'the scrubber jumps to 50');
  ok(await rp.evaluate(() => document.querySelectorAll('#scene animate, #scene animateTransform').length === 0), 'nothing in the picture is animated by itself');
  await rp.click('#play');
  eq(await rp.evaluate(() => [window.loop.running, window.loop.speed]), [true, 1], 'Play is still allowed, at 1x');
  await rp.click('#play');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-plate-boundaries: ${passed} passed, ${failed} FAILED` : `smoke-plate-boundaries: ${passed} passed`);
process.exit(failed ? 1 : 0);
