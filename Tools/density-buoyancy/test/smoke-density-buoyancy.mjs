// smoke-density-buoyancy.mjs — 126 Density & Buoyancy in a real browser (S08, AI-197).
//
//   node Tools/density-buoyancy/test/smoke-density-buoyancy.mjs   (npm run test:density-buoyancy-smoke)
//
// What it holds, in the spec's words: Drop on each preset ends in the predicted state; column mode stacks in
// density order; the salt slider moves the bead-like object (1.01) from sinking to floating. And beyond them: the
// readouts at the defaults and for a sinker's apparent mass (45.9 g); the material, mass-and-volume and clay
// controls; the three predict questions veil the picture and the readouts and then drop what they asked about;
// "Show the forces" draws two equal arrows for a floater and a longer weight for a sinker; the density bar names
// the object and the liquid and keeps its labels apart and inside the picture; every piece of text is at least
// 16 px as drawn at 1280 by 720 (the picture's text is measured through the SVG's scale); the sheet's formula,
// worked example, table and blank column, one page in the preview and in Chromium's PDF; the snapshot is the whole
// stage; a shared setup opens clamped; under reduced motion Drop places the object at rest at once; axe clean in
// both themes; the page stores nothing and asks for nothing offsite. Exits 1 on any failure.
//
// Port 9030.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9030;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/126-density-buoyancy.html';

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
  const state = () => page.evaluate(() => { const s = window.db.state; return { mat: s.mat, liquid: s.liquid, salt: s.salt, mode: s.mode, shape: s.shape, layers: s.layers.slice() }; });
  const input = id => `[data-sim-control="${id}"] [data-sim-part="input"]`;
  /* drop and wait until it has come to rest (the loop at 4x so the suite is quick) */
  async function dropIt(p = page) {
    await p.evaluate(() => window.loop.setSpeed(4));
    await p.click('#drop');
    await p.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  }
  const result = () => readout('result');
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 80); };

  /* ── the standard layout; it opens paused at the defaults ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const box = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
  ok(box <= 1080, 'the stage is whole on a 1920 by 1080 screen (bottom ' + Math.round(box) + ')');
  eq(await page.evaluate(() => [window.loop.running, window.db.sim.phase]), [false, 'ready'], 'opens paused, the object above the tank');
  eq(await page.evaluate(() => (document.getElementById('object') || {}).getAttribute && document.getElementById('object').getAttribute('data-bottom')), '200', 'the object waits above the surface (bottom y 200, the water at 210)');
  eq(await Promise.all(['mass', 'volume', 'rho', 'rhoL', 'result', 'under', 'app'].map(readout)),
    ['72.9 g', '27 cm³', '2.70 g/cm³', '1.00 g/cm³', 'Press Drop', '—', '—'], 'the readouts at the defaults: an aluminium cube of 72.9 g in 27 cm³ in water');
  eq(await page.textContent('#svg [data-bar="object"]'), 'Aluminum 2.70', 'the bar names the object and its density');
  eq(await page.textContent('#svg [data-bar="liquid"]'), 'water 1.00', 'and the liquid');
  ok(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label').length > 40), 'the picture has a description for a screen reader');

  /* ── Drop on each preset ends in the predicted state ── */
  await preset('alcube');
  await dropIt();
  eq([await result(), await readout('under'), await readout('app')], ['Sinks', '100 percent', '45.9 g'], 'aluminium cube in water sinks; it reads 45.9 g in the liquid');
  eq(await page.evaluate(() => window.db.sim.rest.kind + ':' + window.db.sim.yb), 'floor:570', 'it lies on the floor of the tank');
  await preset('cork'); await dropIt();
  eq([await result(), await readout('under'), await readout('app')], ['Floats, 24 percent under', '24 percent', '—'], 'cork floats, 24 percent under');
  ok(await page.evaluate(() => !!document.getElementById('waterlineLabel')), 'a floater has its waterline marked');
  await preset('ice'); await dropIt();
  eq(await result(), 'Floats, 91.7 percent under', 'ice in water, 91.7 percent under');
  await preset('icesalt'); await dropIt();
  eq([await result(), await readout('rhoL')], ['Floats, 89.5 percent under', '1.03 g/cm³'], 'ice in 3.5 percent salt water rides higher: 89.5 percent under');
  eq((await state()).salt, 3.5, 'the salt slider is at 3.5');
  await preset('clay'); await dropIt();
  eq([(await state()).mat, await result()], ['clay', 'Sinks'], 'the clay ball sinks');
  await page.click('#next'); await dropIt();
  eq([(await state()).shape, await result(), await readout('volume'), await readout('mass')], ['bowl', 'Floats, 50 percent under', '120 cm³', '60 g'], 'the same clay as a bowl floats, half under, 60 g in 120 cm³');
  const bowl = await page.evaluate(() => { const o = document.getElementById('object'); return { rim: !!o.querySelector('.db-rim'), bottom: +o.getAttribute('data-bottom') }; });
  ok(bowl.rim && bowl.bottom < 570 - 20, 'the bowl is drawn with its rim and sits above the floor: ' + JSON.stringify(bowl));
  await preset('same');
  const sameSeen = [];
  for (let i = 0; i < 3; i++) {
    sameSeen.push([(await state()).mat, await readout('volume')]);
    await dropIt();
    sameSeen[i].push(await result());
    await page.click('#next');
  }
  eq(sameSeen, [['pine', '27 cm³', 'Floats, 50 percent under'], ['aluminium', '27 cm³', 'Sinks'], ['lead', '27 cm³', 'Sinks']], 'same size, different material: pine floats, aluminium and lead sink');
  eq((await state()).mat, 'pine', 'Next object goes back round to the first of the preset');

  /* ── the density column ── */
  await preset('column');
  eq(await state(), { mat: 'cork', liquid: 'water', salt: 3.5, mode: 'column', shape: 'ball', layers: ['oil', 'water', 'salt', 'syrup'] }, 'the column preset: four liquids, 3.5 percent salt');
  const layerOrder = () => page.evaluate(() => [...document.querySelectorAll('rect[data-layer]')].sort((a, b) => a.getAttribute('y') - b.getAttribute('y')).map(r => r.getAttribute('data-layer')));
  eq(await layerOrder(), ['oil', 'water', 'salt', 'syrup'], 'from the top: oil, water, salt water, corn syrup (densest at the bottom)');
  ok(await page.isVisible('#mixNote'), 'the note about real jars is on screen in column mode');
  ok(/mix slowly if poured fast/.test(await page.textContent('#mixNote')), 'it says syrup and salt water mix slowly if poured fast; this shows ideal layers');
  await page.uncheck(input('L_water')); await page.check(input('L_honey'));
  eq(await layerOrder(), ['oil', 'salt', 'syrup', 'honey'], 'pour in any order: water out, honey in, and honey is the lowest');
  await page.check(input('L_water'));
  eq(await layerOrder(), ['oil', 'water', 'salt', 'syrup', 'honey'], 'five layers in density order');
  await page.uncheck(input('L_honey'));
  const col = [];
  for (let i = 0; i < 3; i++) { col.push([(await state()).mat, await dropIt().then(result)]); await page.click('#next'); }
  eq(col, [['cork', 'Floats on the oil'], ['wax', 'Floats on the oil'], ['aluminium', 'Sinks to the bottom']], 'cork and a wax chip float on the oil, an aluminium bolt sinks through all of it');
  await page.selectOption('#material', 'hdpe'); await dropIt();
  eq(await result(), 'Rests between the oil and the water', 'HDPE (0.95) comes to rest between the oil and the water');
  const rest = await page.evaluate(() => { const L = {}; document.querySelectorAll('rect[data-layer]').forEach(r => { L[r.getAttribute('data-layer')] = +r.getAttribute('y'); });
    const o = document.getElementById('object'); const b = +o.getAttribute('data-bottom'); return { b, water: L.water, h: window.db.theObject().volume }; });
  ok(rest.b > rest.water && rest.b - 90 < rest.water, 'and the cube is drawn across the oil and water boundary: ' + JSON.stringify(rest));
  await page.uncheck(input('L_oil')); await page.uncheck(input('L_water')); await page.uncheck(input('L_salt')); await page.click(input('L_syrup'));
  eq((await state()).layers.length, 1, 'the last liquid cannot be poured out: one stays in the tank');
  await page.check(input('L_water'));
  await page.evaluate(() => window.db.apply(window.db.setup({ mode: 'single' })));
  ok(!(await page.isVisible('#mixNote')), 'the jar note is gone in single-liquid mode');

  /* ── the salt slider moves an bead-like object from sinking to floating ── */
  await page.selectOption('#material', 'custom');
  await page.fill(input('mass'), '101'); await page.fill(input('volume'), '100');
  eq(await Promise.all([readout('mass'), readout('volume'), readout('rho')]), ['101 g', '100 cm³', '1.01 g/cm³'], 'a custom object of 101 g in 100 cm³ is 1.01 g/cm³');
  const sweep = [];
  for (const w of [0, 1, 2, 2.5, 3.5, 10, 26]) {
    await page.evaluate(w2 => { const el = document.querySelector('[data-sim-control="salt"] [data-sim-part="input"]'); el.value = w2; el.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await dropIt();
    sweep.push([w, await result()]);
  }
  eq(sweep.map(s => s[1].split(',')[0]), ['Sinks', 'Hovers', 'Hovers', 'Floats', 'Floats', 'Floats', 'Floats'], 'in fresh water the 1.01 object sinks; with salt it hovers and then floats: ' + JSON.stringify(sweep));
  eq(sweep[4][1], 'Floats, 98.5 percent under', 'at 3.5 percent salt it floats, 98.5 percent under');
  await page.evaluate(() => window.db.apply(window.db.setup({ salt: 0 })));
  await dropIt();
  eq(await result(), 'Sinks', 'back in fresh water it sinks again');
  await page.selectOption('#liquid', 'syrup'); await dropIt();
  eq(await result(), 'Floats, 73.2 percent under', 'in corn syrup (1.38) it floats 73.2 percent under');
  ok(!(await page.isVisible('[data-sim-control="salt"]')), 'the salt slider is only there for water');
  await page.selectOption('#liquid', 'water');
  ok(await page.isVisible('[data-sim-control="salt"]'), 'and it comes back with water');

  /* ── mass and volume sliders, with the keys; the object is drawn as large as its volume ── */
  await page.selectOption('#material', 'custom');
  await page.focus(input('volume'));
  await page.keyboard.press('Home');
  eq(await readout('volume'), '1 cm³', 'Home on the volume slider is 1 cm³');
  const side = async () => page.evaluate(() => { const r = document.querySelector('#object rect'); return +r.getAttribute('width'); });
  const s1 = await side();
  await page.keyboard.press('End');
  const s2 = await side();
  ok(Math.abs(s1 - 30) < 0.5 && Math.abs(s2 - 175.4) < 0.6, 'the cube grows with its volume: 1 cm³ is 30 px, 200 cm³ is about 175: ' + [s1, s2]);
  await page.focus(input('mass'));
  await page.keyboard.press('End');
  eq(await readout('rho'), '2.50 g/cm³', '500 g in 200 cm³ is 2.50 g/cm³');
  eq(await page.evaluate(() => window.loop.running), false, 'moving a slider never starts a drop');

  /* ── the forces ── */
  await page.evaluate(() => window.db.apply(window.db.setup({ mat: 'cork', mode: 'single', salt: 0 })));
  await page.check(input('forces'));
  await dropIt();
  const arrows = () => page.evaluate(() => {
    const len = c => { const l = document.querySelector('line.' + c); return Math.abs(l.getAttribute('y2') - l.getAttribute('y1')); };
    return { w: len('db-weight'), b: len('db-buoy'), texts: ['weightLabel', 'buoyLabel'].map(id => document.getElementById(id) && document.getElementById(id).textContent) };
  });
  const fl = await arrows();
  ok(fl.w === fl.b && fl.w > 30, 'a floater has two equal arrows: ' + JSON.stringify(fl));
  eq(fl.texts, ['Weight', 'Buoyant force'], 'named Weight and Buoyant force');
  await page.selectOption('#material', 'aluminium'); await dropIt();
  const sk = await arrows();
  ok(sk.w > sk.b && sk.b > 0, 'a sinker\'s weight is longer than the buoyant force: ' + JSON.stringify(sk));
  await page.uncheck(input('forces'));
  eq(await page.evaluate(() => document.querySelectorAll('line.db-weight').length), 0, 'the arrows go when the toggle goes');

  /* ── keys: Space drops, n is next, r resets ── */
  await page.evaluate(() => window.db.apply(window.db.setup({ mat: 'pine', size: 0, forces: false })));
  await page.evaluate(() => window.loop.setSpeed(4));
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press(' ');
  await page.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  eq(await result(), 'Floats, 50 percent under', 'Space drops the object');
  await page.keyboard.press('r');
  eq(await page.evaluate(() => window.db.sim.phase), 'ready', 'r puts it back above the tank');
  await page.keyboard.press('n');
  eq((await state()).mat, 'wax', 'n goes to the next object (wax after pine, in the list\'s order)');
  await page.click('#reset');
  eq(await result(), 'Press Drop', 'Reset clears the result');

  /* ── the three predictions ── */
  await page.evaluate(() => window.db.apply(window.db.setup({ mat: 'cork', mode: 'single', salt: 0, queue: null })));
  await page.click('#ask');
  ok(/big log and a small nail/.test(await page.textContent('.sim-predict-q')), 'the first question: the log and the nail');
  eq(await page.evaluate(() => [document.getElementById('svg').classList.contains('sim-veiled'), window.outs.el.classList.contains('sim-veiled')]), [true, true], 'the picture and the readouts are veiled');
  eq((await state()).mat, 'pine', 'it shows the big log: pine, 200 cm³');
  eq(await readout('volume'), '200 cm³', 'the log is 200 cm³');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await page.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 }).catch(() => {});
  eq([(await state()).mat, await readout('volume'), await readout('mass')], ['steel', '2 cm³', '15.7 g'], 'the reveal drops a steel nail');
  ok(/density does/.test(await page.textContent('.sim-predict')), 'the answer says density decides, not size');
  let closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();
  await page.click('#ask');
  ok(/same clay into a bowl/.test(await page.textContent('.sim-predict-q')), 'the second question: the clay bowl');
  eq((await state()).mat, 'clay', 'it shows the clay ball');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await page.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 }).catch(() => {});
  eq([(await state()).shape, await result()], ['bowl', 'Floats, 50 percent under'], 'the reveal: the bowl floats');
  closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();
  await page.click('#ask');
  ok(/stir 3.5 percent salt/.test(await page.textContent('.sim-predict-q')), 'the third question: the bead-like object and the salt');
  eq([await readout('rho'), (await state()).salt], ['1.01 g/cm³', 0], 'it is 1.01 g/cm³ in fresh water');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await page.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 }).catch(() => {});
  eq([(await state()).salt, await result()], [3.5, 'Floats, 98.5 percent under'], 'the reveal: 3.5 percent salt and it floats');
  closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── text size and fit at 1280 by 720: 16 px as drawn ── */
  const small = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await small.goto(URL_PAGE);
  await settle(small, 300);
  async function measure(label) {
    const m = await small.evaluate(() => {
      const svg = document.getElementById('svg'), k = svg.getBoundingClientRect().width / 900;
      const texts = [...svg.querySelectorAll('text')].map(t => {
        const bb = t.getBBox();
        return { s: t.textContent, px: parseFloat(getComputedStyle(t).fontSize) * k, x0: bb.x, x1: bb.x + bb.width, y0: bb.y, y1: bb.y + bb.height };
      });
      const html = [];
      document.querySelectorAll('#bar, #simApp, .app-header').forEach(root => {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const el = n.parentElement;
          if (!n.textContent.trim() || el.closest('svg') || el.closest('[hidden]') || el.closest('.sim-sr')) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          html.push([n.textContent.trim().slice(0, 30), parseFloat(cs.fontSize)]);
        }
      });
      return { k, texts, html };
    });
    const tooSmall = m.texts.filter(t => t.px < 16).map(t => `${t.s} ${t.px.toFixed(1)}`);
    eq(tooSmall, [], `${label}: every piece of picture text is at least 16 px as drawn (scale ${m.k.toFixed(3)})`);
    const outside = m.texts.filter(t => t.x0 < 0 || t.x1 > 900 || t.y0 < 0 || t.y1 > 600).map(t => `${t.s} ${Math.round(t.x0)}-${Math.round(t.x1)}`);
    eq(outside, [], `${label}: no picture text runs outside the 900 by 600 picture`);
    const small2 = m.html.filter(h => h[1] < 16).map(h => h.join(' '));
    eq(small2, [], `${label}: page text at least 16 px`);
    /* the bar labels never sit on each other */
    const bar = await small.evaluate(() => [...document.querySelectorAll('#svg [data-bar]')].map(t => { const b = t.getBBox(); return [b.y, b.y + b.height]; }).sort((a, b) => a[0] - b[0]));
    let clash = 0; for (let i = 1; i < bar.length; i++) if (bar[i][0] < bar[i - 1][1] - 1) clash++;
    eq(clash, 0, `${label}: the density bar's labels do not overlap`);
    await tankLabels(label);
  }
  /* the tank's own labels (waterline, weight, buoyant force, layer names): measured text, inside the walls (x 22 to 498),
     not on each other and not on the object */
  async function tankLabels(label) {
    const r = await small.evaluate(() => {
      const boxes = [...document.querySelectorAll('#svg text')].filter(t => !t.hasAttribute('data-bar') && t.getBBox().x < 560 && t.closest('g') !== document.querySelector('#svg g:last-child'))
        .map(t => { const b = t.getBBox(); return { s: t.textContent, x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }; });
      const ob = document.getElementById('object'); const o = ob ? ob.getBBox() : null;
      return { boxes, obj: o && { x0: o.x, x1: o.x + o.width, y0: o.y, y1: o.y + o.height } };
    });
    const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    const walls = r.boxes.filter(b => b.x0 < 22 || b.x1 > 498).map(b => `${b.s} ${Math.round(b.x0)}-${Math.round(b.x1)}`);
    eq(walls, [], `${label}: tank labels stay inside the tank walls`);
    const pairs = [];
    r.boxes.forEach((a, i) => { r.boxes.slice(i + 1).forEach(b => { if (hit(a, b)) pairs.push(`${a.s} / ${b.s}`); }); });
    eq(pairs, [], `${label}: tank labels do not overlap each other`);
    const onObj = r.obj ? r.boxes.filter(b => hit(b, r.obj)).map(b => b.s) : [];
    eq(onObj, [], `${label}: tank labels do not sit on the object`);
  }
  await measure('single liquid, before the drop');
  await small.evaluate(() => { window.loop.setSpeed(4); });
  await small.selectOption('#preset', 'icesalt'); await small.click('#drop');
  await small.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  await small.check(input('forces'));
  await measure('ice in salt water at rest, forces on');
  await small.selectOption('#preset', 'column');
  await small.evaluate(() => window.db.apply(window.db.setup({ layers: ['oil', 'water', 'salt', 'syrup', 'honey'], mat: 'hdpe', forces: true })));
  await small.click('#drop');
  await small.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  await measure('five layers and the object, at rest');
  await small.evaluate(() => window.db.apply(window.db.setup({ mat: 'custom', mass: 1, volume: 200, mode: 'single', forces: true })));
  await small.click('#drop');
  await small.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  await measure('a 1 g object of 200 cm³ (density 0.005, off the bar)');
  /* the clay bowl (the widest object, the waterline's tight case) and then every object, forces on */
  await small.evaluate(() => window.db.apply(window.db.setup({ mat: 'clay', shape: 'bowl', mode: 'single', liquid: 'water', salt: 0, forces: true })));
  await small.click('#drop');
  await small.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
  ok(await small.locator('#waterlineLabel').count() === 1, 'the clay bowl floats and has a waterline label');
  await measure('clay bowl at rest, forces on');
  for (const mat of ['cork', 'pine', 'wax', 'ice', 'hdpe']) {
    for (const size of [0, 1, 2]) {
      await small.evaluate(([m, z]) => window.db.apply(window.db.setup({ mat: m, size: z, mode: 'single', liquid: 'water', salt: 0, forces: true })), [mat, size]);
      await small.click('#drop');
      await small.waitForFunction(() => window.db.sim.phase === 'done', null, { timeout: 25000 });
      await tankLabels(`${mat} size ${size}`);
    }
  }
  await small.evaluate(() => window.db.apply(window.db.setup({ mat: 'clay', shape: 'ball', mode: 'column', layers: ['oil', 'water', 'salt', 'syrup'], salt: 0, forces: false })));
  await measure('column with no salt, clay ball');
  const names = await small.evaluate(() => [...document.querySelectorAll('#svg [data-name], #svg [data-bar]')].map(t => t.textContent));
  ok(names.some(n => /No-salt water 1\.00/.test(n)) && !names.some(n => /^salt water 1\.00$/.test(n)), 'a salt-less salt layer says so, on the tank and the bar: ' + names.join(' | '));
  await small.evaluate(() => window.db.apply(window.db.setup({ mat: 'ice', mode: 'single', liquid: 'water', salt: 3.5, forces: false })));
  const sw = await small.evaluate(() => [...document.querySelectorAll('#svg [data-name], #svg [data-bar]')].map(t => t.textContent));
  eq(sw.filter(n => /alt water/i.test(n)).map(n => n.toLowerCase()), ['salt water 1.03', 'salt water 1.03'], 'the salt-water label is the same on the tank and the bar');
  const sb = await small.evaluate(() => document.getElementById('stage').getBoundingClientRect().width);
  ok(sb >= 700, 'the stage is large at 1280 by 720: ' + Math.round(sb) + ' px wide');
  eq(small.__errs, [], 'no page or console errors at 1280 by 720');
  await small.close();

  /* ── the print: formula, worked example, table, blank column; one page ── */
  await page.evaluate(() => window.db.apply(window.db.setup({ mat: 'aluminium', size: 0, mode: 'single', liquid: 'water', salt: 0, forces: false })));
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const t = a.querySelector('.sim-sheet-data');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      formula: !!a.querySelector('.db-big') && a.querySelector('.db-big').textContent,
      example: /72\.9 g ÷ 27 cm³ = 2\.70 g\/cm³/.test(a.textContent),
      head: [...t.querySelectorAll('thead th')].map(c => c.textContent),
      first: [...t.querySelector('tbody tr').cells].map(c => c.textContent),
      rows: t.querySelector('tbody').rows.length,
      blank: !!a.querySelector('.db-blank svg')
    };
  });
  eq(sheet.title, 'Density and buoyancy: observation sheet', 'the sheet\'s title');
  eq(sheet.formula, 'density = mass ÷ volume', 'the formula is printed');
  eq(sheet.example, true, 'with the worked example: 72.9 ÷ 27 = 2.70');
  eq(sheet.head, ['Object', 'Mass (g)', 'Volume (cm³)', 'Density = m ÷ V (g/cm³)', 'Predict: float or sink?', 'Observed'], 'the table\'s columns');
  eq([sheet.first.slice(0, 3), sheet.rows], [['Aluminum', '72.9', '27'], 4], 'the table opens with the object on screen and has blank rows');
  eq(sheet.blank, true, 'a blank density column to draw in');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', 'the print preview is one page');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the sheet alone');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints one page, as the preview said');
  await page.emulateMedia({ media: 'screen' });

  /* ── the snapshot is the whole stage ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the tank and the bar, 1800 by about 1200: ' + shot);

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => window.db.apply(window.db.setup({ mat: 'cork' })));
  await dropIt();
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.selectOption('#preset', 'column'); await dropIt();
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── a shared setup: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { mat: 'ice', size: 0, mass: 50, volume: 25, shape: 'ball', liquid: 'water', salt: 3.5, mode: 'column', layers: 'oil.water.syrup', forces: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.db.state; return [s.mat, s.salt, s.mode, s.layers.join('.'), s.forces, window.loop.running, window.db.sim.phase]; }),
    ['ice', 3.5, 'column', 'oil.water.syrup', true, false, 'ready'], 'a shared setup opens as sent, paused');
  eq(JSON.stringify((await sp.evaluate(() => window.simState.payload())).values),
    JSON.stringify({ mat: 'ice', size: 0, mass: 50, volume: 25, shape: 'ball', liquid: 'water', salt: 3.5, mode: 'column', layers: 'oil.water.syrup', forces: true }), 'and the link it makes carries the same');
  await sp.goto(await link({ schema: 1, values: { mat: '<img src=x>', size: 9999, mass: -5, volume: 1e9, shape: 'cube', liquid: 'mercury', salt: 99, mode: 'sideways', layers: 'x.y.oil.oil', forces: 'yes' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const s = window.db.state; return [s.mat, s.size, s.mass, s.volume, s.shape, s.liquid, s.salt, s.mode, s.layers.join('.'), s.forces]; }),
    ['aluminium', 200, 1, 200, 'ball', 'water', 26, 'single', 'oil', false], 'out-of-range and unknown values arrive clamped and safe');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── reduced motion: Drop places the object at rest at once ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.selectOption('#preset', 'cork');
  await rp.click('#drop');
  eq(await rp.evaluate(() => [window.db.sim.phase, window.loop.running, window.loop.time]), ['done', false, 0], 'under reduced motion Drop puts the cork at rest at once, no animation');
  eq(await rp.textContent('[data-sim-readout="result"] [data-sim-part="value"]'), 'Floats, 24 percent under', 'with its result');
  await rp.selectOption('#material', 'lead'); await rp.click('#drop');
  eq([await rp.evaluate(() => window.db.sim.yb), await rp.textContent('[data-sim-readout="result"] [data-sim-part="value"]')], [570, 'Sinks'], 'and a sinker is on the floor');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-density-buoyancy: ${passed} passed, ${failed} FAILED` : `smoke-density-buoyancy: ${passed} passed`);
process.exit(failed ? 1 : 0);
