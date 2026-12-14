// smoke-solar-system-scale.mjs — 128 Solar System Scale in a real browser (S14, AI-199).
//   node Tools/solar-system-scale/test/smoke-solar-system-scale.mjs   (npm run test:solar-scale-smoke)
//
// The spec: the Model walk shows "Earth: 2.2 mm, 25.8 m away" for the basketball and the recalculated one for the
// grapefruit (Earth 1.0 mm, 11.8 m); the "enlarged" label is present whenever sizes are enlarged. Beyond it: the three
// views draw different things; every string the canvas draws is at least 16 px as shown at 1280x720 and 1920x1080; no two
// labels overlap in the walk; the readouts, presets, the highlight; the controls by keyboard; Play and Step (a month);
// the three predictions; the sheet in one page (preview and Chromium's PDF); a snapshot; a shared setup clamped; axe in
// both themes; nothing stored, nothing offsite; reduced motion opens paused; the gravity table (WS20).
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9023;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/128-solar-system-scale.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const labels = () => page.evaluate(() => window.ss.labels().map(l => l.s));
  const st = () => page.evaluate(() => { const s = window.ss.state; return { view: s.view, sun: s.sun, sizes: s.sizes, inner: s.inner, time: s.time, hi: s.hi, walk: s.walk }; });
  const pixels = () => page.evaluate(() => { const c = document.getElementById('scene'); return c.toDataURL().length + ':' + c.toDataURL().slice(-200); });
  const control = id => `[data-sim-control="${id}"]`;
  const viewRadio = v => `[data-sim-control="view"] input[value="${v}"]`;

  /* ── layout; opens paused at the readable view with Earth highlighted ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  eq(await page.evaluate(() => window.loop.running), false, 'opens paused');
  eq(await st(), { view: 'readable', sun: 'basketball', sizes: 'enlarged', inner: false, time: 'year', hi: 'earth', walk: 1 }, 'opens at the defaults');
  const box = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
  ok(box <= 1080, 'the stage is whole on a 1920 by 1080 screen (bottom ' + Math.round(box) + ')');
  ok((await labels()).includes('Neptune') && (await labels()).includes('Sun'), 'readable: the planets and the Sun are named');
  ok(/Not to scale/.test(await page.evaluate(() => window.ss.honesty())), 'readable: the picture says it is not to scale (enlarged)');
  ok((await page.evaluate(() => window.ss.labels().some(l => /Not to scale/.test(l.s)))), '...and the canvas itself draws that label');
  eq(await page.evaluate(() => document.getElementById('scene').getAttribute('role')), 'img', 'the canvas is an image with a name');
  eq([await readout('au'), await readout('diam'), await readout('period'), await readout('speed')], ['1.00 AU', '12,742 km', '1.00 Earth years', '29.8 km/s'], 'the Earth readouts');
  eq([await readout('model'), await readout('moon')], ['2.2 mm wide, 25.8 m away (34 paces)', 'Moon 0.60 mm, 6.6 cm from Earth'], 'the model readouts (basketball)');

  /* ── the highlight ── */
  await page.selectOption('#highlight', 'neptune');
  eq([await readout('au'), await readout('period'), await readout('speed'), await readout('model')], ['30.07 AU', '164.8 Earth years', '5.4 km/s', '8.5 mm wide, 775.2 m away (1,034 paces)'], 'Neptune: 30.07 AU, 164.8 years, 5.4 km/s, 775.2 m, 1,034 paces');
  await page.selectOption('#highlight', 'mercury');
  eq(await readout('speed'), '47.9 km/s', 'Mercury is the fastest');
  await page.selectOption('#highlight', 'earth');

  /* ── true and enlarged; the label follows ── */
  const enlarged = await pixels();
  await page.check(control('sizes') + ' input[value="true"]');
  ok(/Sun \(40 px wide\)/.test(await page.evaluate(() => window.ss.honesty())) && (await page.evaluate(() => window.ss.labels().some(l => /scale with the Sun/.test(l.s)))), 'true sizes: labelled "to scale with the Sun", orbits still labelled squeezed');
  ok(enlarged !== await pixels(), 'true sizes draw differently');
  await page.check(control('sizes') + ' input[value="enlarged"]');

  /* ── time: Step is one month; Play runs ── */
  await page.click('#step');
  eq([await readout('when'), Math.round(await page.evaluate(() => window.ss.years() * 12))], ['0 years 1 month', 1], 'Step is one month');
  const p1 = await pixels();
  await page.click('#play');
  await page.waitForTimeout(600);
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Play runs');
  await page.click('#play');
  ok(await page.evaluate(() => window.ss.years()) > 0.4, 'a year a second: about half a year in 0.6 s');
  ok(p1 !== await pixels(), 'the orbits moved');
  await page.check(control('time') + ' input[value="month"]');
  const y0 = await page.evaluate(() => window.ss.years());
  await page.click('#play'); await page.waitForTimeout(600); await page.click('#play');
  const dy = await page.evaluate(y => window.ss.years() - y, y0);
  ok(dy > 0.02 && dy < 0.08, 'a month a second is a twelfth of a year in a second (got ' + dy.toFixed(3) + ' in about 0.6 s)');
  await page.click('#reset');
  eq(await readout('when'), '0 years 0 months', 'Reset goes back to the start');

  /* ── distances to scale ── */
  await page.check(viewRadio('scale'));
  eq((await st()).view, 'scale', 'the view switches to distances to scale');
  ok((await labels()).some(l => /10 AU = 90 px/.test(l)), 'scale bar: 10 AU = 90 px');
  ok(/9 px is 1 AU/.test(await page.evaluate(() => window.ss.honesty())), 'labelled 9 px per AU, dots too big');
  const sc = await pixels();
  await page.check(control('inner') + ' input');
  ok(!(await labels()).includes('Jupiter') && (await labels()).includes('Mars'), 'inner zoom: Mars is named, Jupiter is off the picture');
  ok((await labels()).some(l => /702 px/.test(l)), 'and the picture says where Jupiter would be (702 px)');
  ok((await labels()).some(l => /1 AU = 135 px/.test(l)), 'scale bar: 1 AU = 135 px');
  ok(sc !== await pixels(), 'the zoom draws differently');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="sizes"] input').disabled), true, 'planet sizes are disabled outside the readable view');

  /* ── the model walk: the spec's text ── */
  await page.check(viewRadio('walk'));
  await page.selectOption('#highlight', 'earth');
  eq(await page.evaluate(() => document.getElementById('walkWrap').hidden), false, 'the walk table is showing');
  const rowOf = name => page.evaluate(n => [...document.querySelectorAll('#walkBody tr')].filter(r => r.cells[0].textContent === n).map(r => [...r.cells].map(c => c.textContent))[0], name);
  eq(await rowOf('Earth'), ['Earth', '2.2 mm', '25.8 m', '34 paces'], 'the table: Earth 2.2 mm, 25.8 m, 34 paces (basketball)');
  ok((await page.textContent('#walkCap')).includes('Earth: 2.2 mm, 25.8 m away'), 'the caption reads "Earth: 2.2 mm, 25.8 m away"');
  ok((await labels()).includes('2.2 mm wide') && (await labels()).includes('25.8 m'), 'and the canvas strip says 2.2 mm wide, 25.8 m');
  eq(await rowOf('Neptune'), ['Neptune', '8.5 mm', '775.2 m', '1,034 paces'], 'Neptune: 775.2 m, 1,034 paces');
  eq(await rowOf('Jupiter'), ['Jupiter', '2.4 cm', '134.1 m', '179 paces'], 'Jupiter: 2.4 cm');
  await page.check(control('sun') + ' input[value="grapefruit"]');
  eq(await rowOf('Earth'), ['Earth', '1.0 mm', '11.8 m', '16 paces'], 'grapefruit: Earth 1.0 mm, 11.8 m');
  ok((await page.textContent('#walkCap')).includes('Earth: 1.0 mm, 11.8 m away'), 'the caption is recalculated for the grapefruit');
  ok((await labels()).includes('1.0 mm wide') && (await labels()).includes('11.8 m'), 'and so is the canvas');
  eq(await readout('moon'), 'Moon 0.27 mm, 3.0 cm from Earth', 'the Moon is recalculated too');
  await page.check(control('sun') + ' input[value="custom"]');
  await page.click(control('custom') + ' [data-sim-part="minus"]');
  eq(await page.evaluate(() => [window.ss.state.custom, window.ss.state.sun]), [23.5, 'custom'], 'the custom stepper goes down by 0.5 and keeps Custom');
  await page.evaluate(() => window.panel.set('custom', 48));
  eq((await rowOf('Earth'))[1], '4.4 mm', 'a custom 48 cm Sun doubles it: Earth 4.4 mm');
  await page.check(control('sun') + ' input[value="basketball"]');
  eq(await page.evaluate(() => window.ss.state.sun), 'basketball', 'back to the basketball');

  /* the strip scrolls by the slider, the highlight and Neptune's preset */
  const w0 = await pixels();
  await page.focus(control('walk') + ' input');
  await page.keyboard.press('End');
  eq((await st()).walk, 31, 'Walk position: End is 31 AU');
  ok(w0 !== await pixels() && (await labels()).includes('Neptune'), 'the strip scrolled to Neptune');
  await page.selectOption('#preset', 'neptune');
  eq([(await st()).view, (await st()).hi, (await st()).walk], ['walk', 'neptune', 30.05], 'How far is Neptune? goes to the walk at Neptune');
  ok((await labels()).includes('775.2 m') && (await labels()).includes('1,034 paces'), 'and says 775.2 m, 1,034 paces');
  await page.focus(control('pace') + ' [data-sim-part="plus"]');
  await page.click(control('pace') + ' [data-sim-part="plus"]');
  eq(await rowOf('Neptune').then(r => r[3]), '969 paces', 'a pace of 0.80 m changes the paces (969)');
  await page.selectOption('#preset', 'basketball');
  eq(await page.evaluate(() => window.ss.state.pace), 0.8, 'presets leave the pace alone');
  await page.evaluate(() => window.ss.apply(window.ss.setup({ pace: 0.75 })));

  /* ── projector legibility: every canvas string at least 16 px as drawn, in all three views, at both sizes ── */
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE);
    await settle(pg, 300);
    for (const v of [{ view: 'readable' }, { view: 'readable', sizes: 'true' }, { view: 'scale' }, { view: 'scale', inner: true }, { view: 'walk' }, { view: 'walk', walk: 30.07, hi: 'neptune' }, { view: 'walk', sun: 'custom', custom: 200, walk: 12 }]) {
      await pg.evaluate(s => window.ss.apply(window.ss.setup(s)), v);
      const m = await pg.evaluate(() => {
        const c = document.getElementById('scene'), k = c.getBoundingClientRect().width / 900;
        const L = window.ss.labels();
        return { k, min: Math.min(...L.map(l => l.size * k)), n: L.length, small: L.filter(l => l.size * k < 16).map(l => l.s), off: L.filter(l => { const x0 = l.align === 'center' ? l.x - l.w / 2 : l.align === 'right' ? l.x - l.w : l.x; return x0 < -1 || x0 + l.w > 901 || l.y > 604 || l.y < 10; }).map(l => l.s) };
      });
      ok(m.min >= 16, `${w}x${h} ${JSON.stringify(v)}: the smallest canvas text is ${m.min.toFixed(1)} px (scale ${m.k.toFixed(2)}), wants 16+ ${m.small.join('|')}`);
      eq(m.off, [], `${w}x${h} ${JSON.stringify(v)}: every label is inside the picture`);
    }
    /* in every view, no two canvas labels overlap (the scale bar's label once sat on the note below it) */
    for (const v of [{ view: 'readable' }, { view: 'readable', sizes: 'true' }, { view: 'scale' }, { view: 'scale', inner: true }, { view: 'walk', walk: 1.2 }, { view: 'walk', walk: 30.07, hi: 'neptune' }]) {
      await pg.evaluate(s => window.ss.apply(window.ss.setup(s)), v);
      const clash = await pg.evaluate(() => {
        const L = window.ss.labels().map(l => ({ s: l.s, x0: l.align === 'center' ? l.x - l.w / 2 : l.align === 'right' ? l.x - l.w : l.x, y0: l.y - l.size, w: l.w, h: l.size + 3 }));
        const bad = [];
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j];
          if (a.x0 < b.x0 + b.w - 1 && b.x0 < a.x0 + a.w - 1 && a.y0 < b.y0 + b.h - 4 && b.y0 < a.y0 + a.h - 4) bad.push(a.s + ' / ' + b.s);
        }
        return bad;
      });
      eq(clash, [], `${w}x${h} ${JSON.stringify(v)}: no two labels overlap`);
    }
    if (w === 1280) {
      const sw = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], '1280x720: no sideways scroll');
    }
    await pg.close();
  }

  /* ── the three predictions veil the picture and the readouts ── */
  await page.evaluate(() => window.ss.preset('readable'));
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  ok(/How big is Earth/.test(await page.textContent('.sim-predict-q')), 'Predict asks how big Earth is');
  eq((await st()).view, 'walk', 'and shows the basketball model');
  eq(await page.evaluate(() => [document.getElementById('scene'), window.outs.el, document.getElementById('walkWrap')].map(e => e.classList.contains('sim-veiled'))), [true, true, true], 'the picture, the readouts and the table are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=A small bead');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/2\.2 mm/.test(await page.textContent('.sim-predict')), 'the answer says 2.2 mm');
  await page.click('#ask');
  ok(/How far away is Earth/.test(await page.textContent('.sim-predict-q')), 'the second question');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/25\.8 m/.test(await page.textContent('.sim-predict')), 'its answer says 25.8 m');
  await page.click('#ask');
  ok(/moves fastest/.test(await page.textContent('.sim-predict-q')), 'the third question');
  eq((await st()).view, 'readable', 'it shows the orbits');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/Mercury/.test(await page.textContent('.sim-predict')), 'its answer is Mercury');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the sheet: one page ── */
  await page.evaluate(() => window.ss.preset('basketball'));
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const t = a.querySelector('.sim-sheet-data');
    return { title: a.querySelector('.sim-sheet-title').textContent, rows: [...t.querySelector('tbody').rows].map(r => [...r.cells].map(c => c.textContent)),
      steps: a.querySelectorAll('.ss-steps li').length, line: !!a.querySelector('.ss-line svg'), text: a.textContent };
  });
  eq(sheet.title, 'Solar System Scale: walk sheet', 'the sheet\'s title');
  eq(sheet.rows.length, 8, 'a row for each of the eight planets');
  eq(sheet.rows[2], ['Earth', '1.00', '25.8 m', '34', '2.2 mm'], 'Earth\'s row');
  eq(sheet.rows[7], ['Neptune', '30.07', '775.2 m', '1,034', '8.5 mm'], 'Neptune\'s row');
  ok(sheet.steps >= 4 && sheet.line, 'the walk steps and a number line to mark');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', 'the print preview is one page');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints one page, as the preview said');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.ss.apply(window.ss.setup({ sun: 'custom', custom: 200 })));
  await page.evaluate(() => window.sheet.render());
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'a 200 cm Sun (Neptune in kilometres) is still one page');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.ss.preset('basketball'));

  /* ── snapshot; fullscreen; axe both themes; nothing stored or offsite ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole canvas, 1800 wide: ' + shot);
  await page.click('#full');
  await page.waitForFunction(() => document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
  await page.evaluate(() => window.mounted.stage.exit());
  await page.waitForFunction(() => !document.getElementById('simApp').classList.contains('is-fullscreen'), null, { timeout: 5000 });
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
  await page.evaluate(() => window.ss.preset('basketball'));
  eq(page.__errs, [], 'no errors in the dark theme');

  /* ── a shared setup ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { view: 'walk', sun: 'grapefruit', custom: 30, sizes: 'true', inner: true, time: 'decade', hi: 'saturn', pace: 0.9, walk: 9.5 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.ss.state; return [s.view, s.sun, s.hi, s.pace, s.walk, s.time, window.loop.running]; }), ['walk', 'grapefruit', 'saturn', 0.9, 9.5, 'decade', false], 'a shared setup opens as sent, paused');
  await sp.goto(await link({ schema: 1, values: { view: 'sideways', sun: 'pluto', custom: 9999, hi: 'pluto', pace: -4, walk: 400, time: 'eon' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.ss.state; return [s.view, s.sun, s.custom, s.hi, s.pace, s.walk, s.time]; }), ['readable', 'basketball', 200, 'earth', 0.3, 31, 'year'], 'out-of-range values arrive clamped');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── WS20: the gravity table (weight, a scale's reading, a 0.5 m jump on each world) ── */
  const gRow = name => page.evaluate(n => { const r = [...document.querySelectorAll('#gravBody tr')].find(t => t.firstChild.textContent.replace(' (highlighted)', '') === n); return r ? [...r.children].map(c => c.textContent) : null; }, name);
  eq((await page.evaluate(() => [...document.querySelectorAll('#gravBody tr')].map(r => r.firstChild.textContent.replace(' (highlighted)', '')))), ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon'], 'gravity: eight planets and the Moon');
  eq(await page.inputValue('#gravMass'), '50', 'gravity: the mass opens at a round 50 kg');
  eq(await gRow('Earth'), ['Earth (highlighted)', '9.81', '490.5', '50.0', '0.50'], 'gravity: Earth row at 50 kg (and marked as highlighted)');
  eq(await gRow('Jupiter'), ['Jupiter', '24.79', '1239.5', '126.4', '0.20'], 'gravity: Jupiter at 50 kg');
  await page.fill('#gravMass', '60');
  eq(await gRow('Jupiter'), ['Jupiter', '24.79', '1487.4', '151.6', '0.20'], 'gravity: changing the mass to 60 kg changes Jupiter\'s row');
  eq(await gRow('Moon'), ['Moon', '1.62', '97.2', '9.9', '3.03'], 'gravity: the Moon at 60 kg: 97.2 N, a scale shows 9.9 kg, the jump is 3.03 m');
  await page.selectOption('#highlight', 'mars');
  eq(await page.evaluate(() => [...document.querySelectorAll('#gravBody tr.is-hi')].map(r => r.firstChild.textContent)), ['Mars (highlighted)'], 'gravity: the highlighted planet\'s row is marked, and only it');
  await page.selectOption('#highlight', 'earth');
  await page.fill('#gravMass', '500'); await page.dispatchEvent('#gravMass', 'change');
  eq(await page.inputValue('#gravMass'), '200', 'gravity: a mass over 200 kg is brought back to 200');
  ok(/cloud tops/.test(await page.textContent('#gravNote')) && /mass and its radius/.test(await page.textContent('#gravNote')), 'gravity: the note names cloud tops and mass and radius');
  await page.fill('#gravMass', '50');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), [], 'gravity: the mass is stored nowhere (the theme preference the suite set earlier is the only key)');
  ok(!(await page.evaluate(() => new URL(location.href).search.includes('mass'))), 'gravity: the mass is not in the address');
  // the table's text stays inside its box at three screen sizes, in the fonts the machine has, and is not the projected stage
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    const gp = await prepPage(browser, BASE, { width: w, height: h });
    await gp.goto(URL_PAGE);
    await settle(gp, 200);
    const m = await gp.evaluate(() => {
      const wrap = document.getElementById('gravWrap').getBoundingClientRect();
      const cells = [...document.querySelectorAll('#gravTable th, #gravTable td, #gravNote, #gravHead')];
      const out = cells.filter(c => { const r = c.getBoundingClientRect(); return r.right > wrap.right + 1 || r.left < wrap.left - 1 || c.scrollWidth > c.clientWidth + 1; }).map(c => c.textContent.slice(0, 20));
      const sizes = [...new Set(cells.map(c => parseFloat(getComputedStyle(c).fontSize)))];
      return { out, minFont: Math.min(...sizes), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, outsideStage: !document.getElementById('stage').contains(document.getElementById('gravWrap')) };
    });
    ok(m.out.length === 0, `gravity at ${w}x${h}: every cell and the note stay inside the table's box (${m.out.join(', ')})`);
    ok(m.sideways <= 0, `gravity at ${w}x${h}: the page does not scroll sideways (${m.sideways})`);
    ok(m.minFont >= 16 && m.outsideStage, `gravity at ${w}x${h}: text is at least 16 px (${m.minFont}) and sits outside the projected stage`);
    await gp.close();
  }
  // print: off by default, one more table on the walk sheet when ticked
  await page.check('#gravPrint');
  await page.click('#preview');
  await settle(page, 400);
  ok(/Weight and jumping for a mass of 50 kg/.test(await page.evaluate(() => document.getElementById('printArea').textContent)) && /1239\.5/.test(await page.evaluate(() => document.getElementById('printArea').textContent)), 'gravity: ticking the box puts the weight table on the walk sheet');
  await page.keyboard.press('Escape');
  await settle(page, 200);
  await page.uncheck('#gravPrint');
  await page.click('#preview');
  await settle(page, 400);
  ok(!/Weight and jumping/.test(await page.evaluate(() => document.getElementById('printArea').textContent)), 'gravity: unticked, the walk sheet has no weight table');
  await page.keyboard.press('Escape');
  await settle(page, 200);

  /* ── reduced motion: opens paused even with ?autoplay=1 ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running]), [true, false], 'under reduced motion ?autoplay=1 opens paused');
  await rp.click('#step');
  eq(await rp.evaluate(() => Math.round(window.ss.years() * 12)), 1, 'a Step still moves the orbits by a month');
  eq(rp.__errs, [], 'no errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `smoke-solar-system-scale: ${passed} passed, ${failed} FAILED` : `smoke-solar-system-scale: ${passed} passed`);
process.exit(failed ? 1 : 0);
