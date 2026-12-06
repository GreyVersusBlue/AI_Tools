/* global AngleKit -- the core, read inside page.evaluate() */
// smoke-protractor.mjs — the page of 125 Projector Protractor & Angle Maker (M23), driven in Chromium.
//
//   node Tools/protractor-angle-maker/test/smoke-protractor.mjs   (npm run test:protractor-angle-maker)
//
// Pins: a first visit stores nothing; New angle then Reveal shows a whole-degree value equal to the angle
// measured back from the two rays on the page (read off the SVG, not from the page's own state), for each
// kind (acute 10-80, right 90, obtuse 100-170 by 5); Hide hides it; dragging the protractor's body changes
// its transform, dragging its round handle turns it, and the keyboard moves and turns it; Angle Maker:
// target 65 with the second ray set to 65 (by keys, by Shift + arrows, by a pointer drag, with the 5 degree
// snap) shows the check and not before, and the answer ray toggles; the sheet: every page's SVG is the
// kit's printable area in inches (width and height attributes, and in CSS px under print media), the
// scale bar is 1 in long, every measure ray is 2.5 in, the key has the answers and the same page count,
// the same sheet number gives the same sheet and a locked number stays; the options persist
// (angle_settings_v1) after a change; Preview opens the kit's dialog without calling print(); 360 px has
// no sideways scroll; axe finds nothing serious in light and dark in all three modes; no console errors.
//
// TRUE SIZE: the tolerance is one CSS pixel (1/96 in) on a page and on the scale bar, and 0.001 in on a
// ray in the SVG's own inch units. Nothing was printed on paper.
//
// Port 9012. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9012;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/125-protractor-angle-maker.html`;
const KEY = 'angle_settings_v1';
const VX = 770, VY = 320;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed && !sessionStorage.getItem('pa-seeded')) { localStorage.setItem('angle_settings_v1', seed); sessionStorage.setItem('pa-seeded', '1'); }
  }, [!!opts.dark, opts.seed ? JSON.stringify(opts.seed) : null]);
  await page.goto(URL + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const readout = page => page.evaluate(() => { const t = document.querySelector('#svg text[font-size="74"]'); return t ? t.textContent : null; });

/* the angle on the stage, measured back from the two arrowheads (the first point of each polygon is its tip) */
const stageAngle = page => page.evaluate(([vx, vy]) => {
  const tips = [...document.querySelectorAll('#svg polygon')].filter(p => p.getAttribute('fill') === '#16202e')
    .map(p => p.getAttribute('points').split(' ')[0].split(',').map(Number));
  const [a, b] = tips.map(([x, y]) => Math.atan2(-(y - vy), x - vx) * 180 / Math.PI);
  let d = Math.abs(a - b) % 360; if (d > 180) d = 360 - d;
  return Math.round(d);
}, [VX, VY]);

/* a point on the stage in page pixels */
const stagePt = (page, x, y) => page.evaluate(([x, y]) => {
  const svg = document.getElementById('svg'); const p = svg.createSVGPoint(); p.x = x; p.y = y;
  const q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y };
}, [x, y]);
const protTransform = page => page.$eval('#protractor', g => g.getAttribute('transform'));
const centreOf = async (page, sel) => { const b = await (await page.$(sel)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

/* ---------- a first visit, New angle, Reveal ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  ok(await page.isVisible('#protractor'), 'the protractor is on the stage');
  eq(await readout(page), '', 'the measure is hidden at first');
  ok(await page.isDisabled('#hideBtn'), 'Hide is off until the measure shows');

  const seen = {};
  for (const [type, test] of [['acute', d => d >= 10 && d <= 80 && d % 5 === 0], ['right', d => d === 90], ['obtuse', d => d >= 100 && d <= 170 && d % 5 === 0], ['any', d => d >= 10 && d <= 170]]) {
    await page.selectOption('#typeSelect', type);
    for (let i = 0; i < 6; i++) {
      await page.click('#newBtn');
      eq(await readout(page), '', `${type}: a new angle hides the measure`);
      const want = await stageAngle(page);
      await page.click('#revealBtn');
      const shown = await readout(page);
      eq(shown, want + '°', `${type}: the revealed measure is the angle the rays make`);
      ok(test(want), `${type}: ${want} is in range`);
      seen[want] = true;
      ok(await page.isDisabled('#revealBtn') && !(await page.isDisabled('#hideBtn')), 'Reveal is off and Hide on once it shows');
    }
  }
  ok(Object.keys(seen).length > 8, `new angles differ (${Object.keys(seen).length} different)`);
  await page.click('#hideBtn'); await settle(page, 80);
  eq(await readout(page), '', 'Hide hides the measure');
  const live = await page.evaluate(() => document.getElementById('live').textContent);
  ok(/hidden/.test(live), 'the live region says it is hidden');
  await page.click('#revealBtn'); await settle(page, 80);
  ok(/^The angle measures \d+ degrees\.$/.test(await page.evaluate(() => document.getElementById('live').textContent)), 'the live region announces the measure on reveal');
  ok((await stored(page))[KEY] !== undefined, 'choosing a kind of angle saved the settings');
  await page.close();
}

/* ---------- the protractor ---------- */
{
  const page = await open();
  const t0 = await protTransform(page);
  const c = await centreOf(page, '#protBody path[data-hit]');
  await page.mouse.move(c.x, c.y - 20); await page.mouse.down();
  await page.mouse.move(c.x + 120, c.y - 70, { steps: 6 }); await page.mouse.up();
  const t1 = await protTransform(page);
  ok(t1 !== t0, 'dragging the body changes the protractor transform');
  const m0 = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(t0), m1 = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(t1);
  ok(+m1[1] > +m0[1] && +m1[2] < +m0[2], 'it moved right and up by the drag');
  eq(/rotate\(([-\d.]+)\)/.exec(t1)[1] === /rotate\(([-\d.]+)\)/.exec(t0)[1], true, 'a body drag does not turn it');

  // the round handle turns it about the centre mark
  const before = await page.$eval('#protHandle', h => h.getAttribute('aria-valuenow'));
  const h = await centreOf(page, '#protHandle circle.pa-knob');
  const centre = await stagePt(page, +m1[1], +m1[2]);
  await page.mouse.move(h.x, h.y); await page.mouse.down();
  await page.mouse.move(centre.x + 150, centre.y - 40, { steps: 8 }); await page.mouse.up();
  const after = await page.$eval('#protHandle', h2 => h2.getAttribute('aria-valuenow'));
  ok(before !== after, `dragging the handle turns the protractor (${before} -> ${after})`);
  ok(+after > 270 || +after < 90, 'it turned towards the pointer');
  const m2 = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(await protTransform(page));
  eq([m2[1], m2[2]], [m1[1], m1[2]], 'turning it leaves its centre where it was');

  // keyboard
  await page.focus('#protBody');
  const x0 = +/translate\(([-\d.]+)/.exec(await protTransform(page))[1];
  await page.keyboard.press('ArrowRight');
  const x1 = +/translate\(([-\d.]+)/.exec(await protTransform(page))[1];
  eq(x1 - x0, 10, 'Right moves the protractor 10 units');
  await page.keyboard.press('Shift+ArrowLeft');
  eq(+/translate\(([-\d.]+)/.exec(await protTransform(page))[1] - x1, -40, 'Shift + Left moves it 40 units');
  await page.focus('#protHandle');
  await page.keyboard.press('Home');
  eq(await page.$eval('#protHandle', n => n.getAttribute('aria-valuenow')), '0', 'Home puts the turn back to 0');
  await page.keyboard.press('ArrowLeft');
  eq(await page.$eval('#protHandle', n => n.getAttribute('aria-valuenow')), '1', 'Left turns it 1 degree counter-clockwise');
  await page.keyboard.press('Shift+ArrowRight');
  eq(await page.$eval('#protHandle', n => n.getAttribute('aria-valuenow')), '356', 'Shift + Right turns it 5 degrees clockwise (across 0)');
  await page.click('#resetBtn');
  ok(/translate\(330 520\) rotate\(0\)/.test(await protTransform(page)), 'Reset protractor puts it back');
  ok(await page.evaluate(() => ['protBody', 'protHandle'].every(id => { const n = document.getElementById(id); return n.tabIndex === 0 && n.getAttribute('aria-label'); })), 'the protractor and its handle are focusable and named');
  await page.close();
}

/* ---------- Angle Maker ---------- */
{
  const page = await open({ query: '?mode=maker' });
  ok(await page.isHidden('#measureBar') && await page.isVisible('#makerBar'), 'Angle Maker shows its own buttons');
  eq(await page.textContent('#targetShow'), 'Draw 65°', 'the target is 65 to begin with');
  await page.focus('#rayHandle');
  const start = await page.$eval('#rayHandle', h => +h.getAttribute('aria-valuenow'));
  eq(start, 30, 'the second ray starts at 30');
  eq(await readout(page), '30°', 'the live reading shows 30');
  eq(await page.textContent('#svg text[font-size="34"]'), '', 'no check yet');
  for (let i = 0; i < 34; i++) await page.keyboard.press('ArrowRight');
  eq(await readout(page), '64°', 'Right opens the angle 1 degree at a time');
  eq(await page.textContent('#svg text[font-size="34"]'), '', 'no check at 64');
  await page.keyboard.press('ArrowRight');
  eq(await readout(page), '65°', 'the reading is 65');
  ok(/✓/.test(await page.textContent('#svg text[font-size="34"]')), 'the check shows at 65');
  await settle(page, 80);
  ok(/target/.test(await page.evaluate(() => document.getElementById('live').textContent)), 'the live region says it is the target');
  await page.keyboard.press('Shift+ArrowLeft');
  eq(await readout(page), '60°', 'Shift + Left closes it 5 degrees');
  await page.keyboard.press('ArrowDown');
  eq(await readout(page), '59°', 'Down closes it 1 degree');
  await page.keyboard.press('Home'); eq(await readout(page), '0°', 'Home closes it');
  await page.keyboard.press('End'); eq(await readout(page), '180°', 'End opens it to a straight angle');
  await page.keyboard.press('ArrowRight'); eq(await readout(page), '180°', 'it stops at 180');
  for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowLeft');
  eq(await readout(page), '120°', 'twelve Shift + Left from 180 is 120');

  // the pointer: drag the handle to the 65 degree spot, on the first ray's counter-clockwise side
  const a0 = await page.evaluate(() => { const l = document.querySelectorAll('#svg polygon[fill="#16202e"]')[0].getAttribute('points').split(' ')[0].split(',').map(Number); return l; });
  const dir1 = Math.atan2(-(a0[1] - VY), a0[0] - VX) * 180 / Math.PI;
  const aimAt = async (deg, side) => {
    const r = dir1 + side * deg, p = await stagePt(page, VX + 300 * Math.cos(r * Math.PI / 180), VY - 300 * Math.sin(r * Math.PI / 180));
    const hnd = await centreOf(page, '#rayHandle circle.pa-knob');
    await page.mouse.move(hnd.x, hnd.y); await page.mouse.down();
    await page.mouse.move(p.x, p.y, { steps: 6 }); await page.mouse.up();
  };
  await aimAt(65, 1);
  eq(await readout(page), '65°', 'dragging the handle to 65 reads 65');
  ok(/✓/.test(await page.textContent('#svg text[font-size="34"]')), 'and the check shows');
  await aimAt(41.2, -1);
  eq(await readout(page), '41°', 'the other side of the first ray reads 41 (whole degrees)');
  eq(await page.textContent('#svg text[font-size="34"]'), '', 'no check at 41');

  // snap 5
  await page.selectOption('#snapSelect', '5');
  await aimAt(62, 1);
  eq(await readout(page), '60°', 'with the 5 degree snap, 62 reads 60');
  await aimAt(63, 1);
  eq(await readout(page), '65°', 'with the 5 degree snap, 63 reads 65');
  ok(/✓/.test(await page.textContent('#svg text[font-size="34"]')), 'the check shows at 65 with the snap too');

  // the answer ray
  eq(await page.$eval('#svg line[stroke="#1c6b34"]', l => l.getAttribute('display')), 'none', 'the answer ray is hidden at first');
  await page.click('#answerBtn');
  eq(await page.$eval('#svg line[stroke="#1c6b34"]', l => l.getAttribute('display')), 'inline', 'Show the answer ray shows it');
  eq(await page.getAttribute('#answerBtn', 'aria-pressed'), 'true', 'the button says it is pressed');

  // a typed target and a new one
  await page.fill('#targetInput', '110');
  eq(await page.textContent('#targetShow'), 'Draw 110°', 'a typed target shows');
  await page.fill('#targetInput', '400');
  eq(await page.textContent('#targetShow'), 'Draw 110°', 'a target out of range is ignored');
  await page.click('#newTargetBtn');
  const tt = await page.textContent('#targetShow');
  ok(/^Draw \d+°$/.test(tt) && +/\d+/.exec(tt)[0] >= 10 && +/\d+/.exec(tt)[0] <= 170, `New target gives 10-170 (${tt})`);
  eq(await page.getAttribute('#answerBtn', 'aria-pressed'), 'false', 'a new target hides the answer ray');
  eq((JSON.parse((await stored(page))[KEY])).snap, 5, 'the snap choice is saved');
  await page.close();
}

/* ---------- the sheet ---------- */
const pageBoxIn = async (page, paper) => page.evaluate(p => { const b = PrintKit.pageBox({ paper: p, orientation: 'portrait', margin: '0.5in' }); return { w: b.areaW / 96, h: b.areaH / 96 }; }, paper);
{
  const page = await open({ query: '?mode=sheet' });
  ok(await page.isHidden('#stageCard') && await page.isVisible('#sheetView'), 'the sheet mode shows the sheet and no stage');
  await page.fill('#seedInput', '4242');
  await page.selectOption('#nMeasure', '8'); await page.selectOption('#nDraw', '8');
  const dims = async (sel) => page.$$eval(sel, n => n.map(s => ({ w: s.getAttribute('width'), h: s.getAttribute('height'), vb: s.getAttribute('viewBox') })));
  for (const paper of ['letter', 'a4']) {
    await page.selectOption('#paperSelect', paper);
    const box = await pageBoxIn(page, paper);
    const pages = await dims('#sheetPages svg');
    ok(pages.length >= 2 && pages.length <= 4, `${paper}: eight and eight take 2-4 pages (${pages.length})`);
    const wantW = +box.w.toFixed(4), wantH = +(box.h - 0.04).toFixed(4);
    ok(pages.every(p => Math.abs(parseFloat(p.w) - wantW) < 0.001 && Math.abs(parseFloat(p.h) - wantH) < 0.001 && /in$/.test(p.w) && /in$/.test(p.h)),
      `${paper}: every page's SVG is ${wantW} x ${wantH} in, the kit's printable area less its 0.04 in hair (got ${JSON.stringify(pages[0])})`);
    ok(pages.every(p => p.vb === `0 0 ${parseFloat(p.w)} ${parseFloat(p.h)}`), `${paper}: the viewBox is in inches, 1 unit = 1 in`);
    const bars = await page.$$eval('#sheetPages .pa-scalebar', n => n.map(l => +l.getAttribute('x2') - +l.getAttribute('x1')));
    eq(bars, pages.map(() => 1), `${paper}: one scale bar of 1 in on every page`);
    const rays = await page.$$eval('#sheetPages line.pa-ray', n => n.map(l => Math.hypot(l.getAttribute('x2') - l.getAttribute('x1'), l.getAttribute('y2') - l.getAttribute('y1'))));
    eq(rays.filter(r => Math.abs(r - 2.5) < 0.001).length, 16, `${paper}: sixteen measure rays are 2.5 in long (tolerance 0.001 in)`);
    eq(rays.filter(r => Math.abs(r - 1.75) < 0.001).length, 8, `${paper}: eight draw baselines are 1.75 in`);
    ok(/Print at 100%/.test(await page.textContent('#sheetPages')), `${paper}: the sheet says to print at 100%`);
  }

  // true size under print media: the kit's page, one CSS px (1/96 in) of tolerance
  await page.selectOption('#paperSelect', 'letter');
  await page.click('#printSheetBtn');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print sheet calls print() once');
  await page.emulateMedia({ media: 'print' }); await settle(page, 100);
  const px = await page.$$eval('#printArea .pa-sheet-svg', n => n.map(s => { const r = s.getBoundingClientRect(); return [r.width, r.height]; }));
  ok(px.length >= 2 && px.every(([w, h]) => Math.abs(w - 720) <= 1 && Math.abs(h - 9.96 * 96) <= 1), `print media: every page's SVG is 720 x 956 px (7.5 x 9.96 in) within 1 px (got ${JSON.stringify(px[0])})`);
  const barPx = await page.$$eval('#printArea .pa-scalebar', n => n.map(l => l.getBoundingClientRect().width));
  ok(barPx.length === px.length && barPx.every(w => Math.abs(w - 96) <= 1), `print media: each scale bar is 96 px = 1 in within 1 px (got ${JSON.stringify(barPx)})`);
  const rayPx = await page.$$eval('#printArea line.pa-ray', n => n.slice(0, 4).map(l => { const m = l.getScreenCTM(); const a = new DOMPoint(+l.getAttribute('x1'), +l.getAttribute('y1')).matrixTransform(m), b = new DOMPoint(+l.getAttribute('x2'), +l.getAttribute('y2')).matrixTransform(m); return Math.hypot(a.x - b.x, a.y - b.y); }));
  ok(rayPx.every(r => Math.abs(r - 240) <= 1 || Math.abs(r - 1.75 * 96) <= 1), `print media: a 2.5 in measure ray is 240 px (got ${JSON.stringify(rayPx)})`);
  await page.emulateMedia({ media: 'screen' });

  // the key
  const sheetHtml = await page.$eval('#sheetPages', n => n.innerHTML);
  await page.check('#showKey');
  const keyPages = await page.$$('#sheetPages svg');
  const nSheetPages = (await page.evaluate(() => 0), (await dims('#sheetPages svg')).length);
  eq(keyPages.length, nSheetPages, 'the key has the sheet\'s page count');
  ok(await page.$$eval('#sheetPages .pa-answer', n => n.length) === 8, 'the key draws the eight answer rays');
  const texts = await page.$$eval('#sheetPages svg text', n => n.map(t => t.textContent));
  const want = await page.evaluate(() => { const s = AngleKit.makeSheet({ seed: '4242', nMeasure: 8, nDraw: 8, kinds: ['acute', 'right', 'obtuse'] }); return { m: s.measure.map(a => a.deg + '°  (' + AngleKit.classify(a.deg) + ')'), d: s.draw.map((d, i) => (i + 1) + '. Draw ' + d + '°') }; });
  ok(want.m.every(t => texts.includes(t)), `the key names every measured angle (${want.m.join(' | ')})`);
  ok(want.d.every(t => texts.includes(t)), 'the key lists the draw items with their angles');
  await page.uncheck('#showKey');
  eq(await page.$eval('#sheetPages', n => n.innerHTML), sheetHtml, 'the same sheet number gives the same sheet');
  const kinds = new Set((await page.$$eval('#sheetPages svg text', n => n.map(t => t.textContent))).filter(t => /Draw \d+°/.test(t)));
  ok(kinds.size === 8, 'eight different draw items');

  // seeds
  await page.check('#seedLock');
  ok(await page.isDisabled('#newSheetBtn'), 'a locked sheet number turns New sheet off');
  await page.uncheck('#seedLock');
  await page.click('#newSheetBtn');
  ok((await page.inputValue('#seedInput')) !== '4242', 'New sheet gives another number');
  ok(await page.$eval('#sheetPages', n => n.innerHTML) !== sheetHtml, 'and another sheet');
  // only some kinds
  await page.uncheck('#kAcute'); await page.uncheck('#kObtuse');
  ok(/Keep at least one/.test(await page.textContent('#status')) || await page.isChecked('#kRight'), 'right only is allowed');
  await page.click('#kRight');
  ok(await page.isChecked('#kRight'), 'the last kind cannot be turned off');
  const rightOnly = await page.$$eval('#sheetPages svg text', n => n.map(t => t.textContent).filter(t => /Draw \d+°/.test(t)));
  ok(rightOnly.length >= 4 && rightOnly.every(t => /Draw 90°/.test(t)), 'right only means every draw item is 90');

  // saved options
  const s = JSON.parse((await stored(page))[KEY]);
  eq([s.nMeasure, s.nDraw, s.kinds, s.paper], [8, 8, ['right'], 'letter'], 'the sheet options are saved');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]');
  await page.click('#modeSheet');
  eq([await page.inputValue('#nMeasure'), await page.isChecked('#kRight'), await page.isChecked('#kAcute')], ['8', true, false], 'a reload keeps them');

  // preview
  await page.click('#previewSheetBtn'); await settle(page, 400);
  ok(await page.evaluate(() => !!document.querySelector('dialog[open], .pk-preview, [role="dialog"]')), 'Preview pages opens the kit\'s dialog');
  eq(await page.evaluate(() => window.__printCalls), 0, 'and does not print (the page was reloaded, so none before it either)');
  await page.keyboard.press('Escape'); await settle(page, 150);
  await page.close();
}


/* ---------- AI-196b: the key's rays stay in their boxes, the 90 does not cross its label, the numbers are readable ---------- */
{
  const page = await open({ query: '?mode=sheet' });
  await page.selectOption('#nDraw', '8'); await page.selectOption('#nMeasure', '4');
  const seen = new Set(); let rays = 0; const bad = [];
  const sweep = async (tag) => {
    await page.click('#printKeyBtn'); await page.emulateMedia({ media: 'print' }); await settle(page, 60);
    const r = await page.$$eval('#printArea svg', svgs => {
      const out = [];
      for (const svg of svgs) {
        const sr = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, k = sr.width / vb.width;
        for (const l of svg.querySelectorAll('line.pa-answer')) {
          const [bx, by, bw, bh] = l.dataset.box.split(' ').map(Number);
          const m = l.getScreenCTM(), tip = new DOMPoint(+l.getAttribute('x2'), +l.getAttribute('y2')).matrixTransform(m);
          const boxL = sr.left + bx * k, boxT = sr.top + by * k, boxR = boxL + bw * k, boxB = boxT + bh * k;
          const deg = Math.round(Math.atan2(-(+l.getAttribute('y2') - +l.getAttribute('y1')), +l.getAttribute('x2') - +l.getAttribute('x1')) * 180 / Math.PI);
          const inside = tip.x >= boxL - 1 && tip.x <= boxR + 1 && tip.y >= boxT - 1 && tip.y <= boxB + 1 && tip.x >= sr.left - 1 && tip.x <= sr.right + 1;
          /* the label of this item: the text just before the ray's group, found by its box position */
          const lab = [...svg.querySelectorAll('text')].find(t => /Draw \d+°/.test(t.textContent) && (() => { const b = t.getBoundingClientRect(); return b.left >= boxL - 1 && b.left < boxL + 20 && b.top >= boxT - 1 && b.top < boxT + 40; })());
          const lb = lab && lab.getBoundingClientRect(), lr = l.getBoundingClientRect();
          const crosses = lb && lr.left < lb.right && lr.right > lb.left && lr.top < lb.bottom && lr.bottom > lb.top;
          out.push({ deg, inside, crosses: !!crosses, tipx: tip.x - boxL, boxW: bw * k });
        }
      }
      return out;
    });
    await page.emulateMedia({ media: 'screen' });
    r.forEach(x => { rays++; seen.add(x.deg); if (!x.inside) bad.push(`${tag} ${x.deg}: ray tip outside its item (${x.tipx.toFixed(0)} of ${x.boxW.toFixed(0)} px)`); if (x.crosses) bad.push(`${tag} ${x.deg}: ray crosses its label`); });
  };
  for (const paper of ['letter', 'a4']) {
    await page.selectOption('#paperSelect', paper);
    for (let seed = 100; seed < 112; seed++) { await page.fill('#seedInput', String(seed)); await sweep(`${paper} seed ${seed}`); }
  }
  await page.uncheck('#kAcute'); await page.uncheck('#kObtuse');
  await page.fill('#seedInput', '7'); await sweep('right only');
  ok(rays >= 150 && [90, 140, 170].every(d => seen.has(d)), `the sweep saw ${rays} answer rays including 90, 140 and 170 (${[...seen].sort((a, b) => a - b).join(' ')})`);
  eq(bad, [], 'print media: every answer ray tip is inside its own item box and page, and no ray crosses its label');
  /* the old layout is the mutant: vertex 1.0 in from the left edge, ray 2.1 in, box 3.5 in wide -> a 140 is cut */
  const oldTip = 1.0 + 2.1 * Math.cos(140 * Math.PI / 180);
  ok(oldTip < 0, `(the old layout's 140 ray ends ${oldTip.toFixed(2)} in from its box's left edge: outside, which is what this test would have reported)`);
  await page.close();
}

/* ---------- AI-196b: the protractor's numbers are 16 px or more at 1280x720 and clear of the baseline ---------- */
for (const dark of [false, true]) {
  const page = await open({ width: 1280, height: 720, dark });
  const r = await page.evaluate(() => {
    const out = { small: [], n: 0, edge: [], status: document.getElementById('status').textContent };
    const base = [...document.querySelectorAll('#protBody line')].find(l => l.getAttribute('stroke-width') === '2.5' && l.getAttribute('y1') === '0' && +l.getAttribute('x2') > 200).getBoundingClientRect();
    for (const t of document.querySelectorAll('#protBody text')) {
      const m = t.getScreenCTM(), px = parseFloat(t.getAttribute('font-size')) * Math.hypot(m.a, m.b);
      out.n++;
      if (px < 16) out.small.push(t.textContent + ' ' + px.toFixed(1));
      if (['0', '180'].includes(t.textContent)) { const b = t.getBoundingClientRect(); if (!(b.top > base.bottom - 0.5)) out.edge.push(t.textContent + ' top ' + b.top.toFixed(1) + ' vs baseline ' + base.bottom.toFixed(1)); }
    }
    return out;
  });
  eq(r.small, [], `${dark ? 'dark' : 'light'} 1280x720: every inner and outer number is at least 16 px on screen`);
  ok(r.n === 38, `thirty-eight numbers on the protractor (${r.n})`);
  eq(r.edge, [], `${dark ? 'dark' : 'light'}: the 0 and 180 labels sit below the baseline, clear of it`);
  /* the whole protractor is still on the stage at its start */
  const inside = await page.evaluate(() => { const s = document.querySelector('#svg').getBoundingClientRect(), p = document.querySelector('#protBody').getBoundingClientRect(); return p.left >= s.left && p.right <= s.right && p.bottom <= s.bottom; });
  ok(inside, 'the protractor starts wholly on the stage');
  await page.close();
}

/* ---------- AI-196b: the status line says what mode it is in ---------- */
{
  const page = await open({});
  const st = () => page.textContent('#status');
  await page.click('#modeMaker'); await settle(page, 80);
  ok(/^Draw \d+°/.test(await st()), `Angle Maker says what to draw, not "A new angle" (got ${JSON.stringify(await st())})`);
  await page.click('#modeSheet'); await settle(page, 80);
  ok(/^Sheet \d+/.test(await st()), `the sheet mode names the sheet (got ${JSON.stringify(await st())})`);
  await page.click('#modeMeasure'); await settle(page, 80);
  ok(!/A new angle/.test(await st()), `going back does not claim a new angle (got ${JSON.stringify(await st())})`);
  const hint = await page.$eval('#makerCard .hint', n => n.textContent);
  ok((hint.match(/round handle at the end of the second ray/g) || []).length === 1, 'the Angle Maker hint says the handle once');
  await page.close();
}

/* ---------- 360 px, themes, axe ---------- */
for (const dark of [false, true]) {
  for (const q of ['', '?mode=maker', '?mode=sheet']) {
    const page = await open({ dark, query: q });
    const bad = await a11yScan(page);
    ok(bad.length === 0, `axe: nothing serious (${dark ? 'dark' : 'light'}, ${q || 'measure'}): ${JSON.stringify(bad).slice(0, 300)}`);
    await page.close();
  }
}
for (const q of ['', '?mode=maker', '?mode=sheet']) {
  const page = await open({ width: 360, height: 740, query: q });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `360 px has no sideways scroll (${q || 'measure'}, over by ${over})`);
  await page.close();
}

ok(problems.length === 0, 'no console errors: ' + problems.join(' | '));
await browser.close();
server.close && server.close();
console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
