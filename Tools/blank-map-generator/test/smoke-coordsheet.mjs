// smoke-coordsheet.mjs — 046's "Give the coordinates" worksheet and its Map skills button (improvement list H02).
//
//   node Tools/blank-map-generator/test/smoke-coordsheet.mjs   (npm run test:blank-map-coordsheet-smoke, port 8953)
//
// What this pins, on the real page with print() stubbed:
//   - PARITY: the "Name the places" worksheet (the default, and every sheet made before H02) is the same
//     pixels as the page before the change. _046-frozen.html is 046 as it stood at f0e06bef, served at
//     Tools/_046-frozen.html so its relative paths are the live page's; both pages place the same label set
//     on the same map and print two versions with answer keys, and every page image must be byte-identical
//     (world with the continents beside the map, the lower 48 with the states below it). The default's saved
//     worksheet settings carry no `type` field.
//   - the coordinates sheet on world and usa-48: the type select swaps the instructions to the spec's
//     sentence and hides the word bank; two versions with keys print four pages; each page has six lettered
//     points A to F; a worksheet page and its key share their points, the two versions do not; the key page
//     is a different picture from the worksheet page; the type is remembered.
//   - Map skills: compass, scale bar and grid on, the title filled from the project name, nothing else written.
//   - axe finds nothing serious with the worksheet panel open on the coordinates type.
// Nothing leaves the browser. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8953;
const BASE = `http://127.0.0.1:${PORT}`;
const FROZEN = fs.readFileSync(path.join(SITE, 'Tools/blank-map-generator/test/_046-frozen.html'), 'utf8');
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };

console.log('Blank Map — coordinates worksheet and Map skills (H02)');
const server = await serve(PORT);
const browser = await launch();

async function openPage(file) {
  const page = await prepPage(browser, BASE, { width: 1300, height: 950 });
  await page.route('**/Tools/_046-frozen.html', route => route.fulfill({ status: 200, contentType: 'text/html', body: FROZEN }));
  await page.goto(`${BASE}/Tools/${file}`, { waitUntil: 'networkidle' });
  await settle(page, 600);
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  return page;
}

async function loadMap(page, key, labelSet) {
  await page.selectOption('#baseMapSelect', key);
  await page.click('#btnBaseMap');
  await page.waitForFunction(() => !document.getElementById('baseCanvas').hidden, null, { timeout: 20000 });
  await settle(page, 300);
  if (labelSet) {
    await page.click('#btnLabelSets');
    await page.selectOption('#labelSetSelect', labelSet);
    await page.click('#btnPlaceLabelSet');
    await settle(page, 300);
    await page.click('#btnLabelSetClose');
  }
}

async function printSheets(page, { versions = '2', placement } = {}) {
  if (await page.isHidden('#worksheetPanel')) await page.click('#btnWorksheet');
  await page.selectOption('#wsVersions', versions);
  if (placement) await page.selectOption('#wsPlacement', placement);
  const before = await page.evaluate(() => window.__printCalls);
  await page.click('#btnWorksheetPrint');
  await page.waitForFunction(b => window.__printCalls > b, before, { timeout: 60000 });
  const pages = await page.$$eval('#worksheetPages .worksheetPage', els => els.map(e => ({
    src: e.querySelector('img').src, coords: e.dataset.coords || null,
    boxes: e.dataset.answerBoxes ? JSON.parse(e.dataset.answerBoxes) : null,
  })));
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  return pages;
}

const savedWorksheet = page => page.evaluate(() => {
  const ws = JSON.parse(localStorage.getItem('bmg_workspace_v1') || '{}');
  const proj = (ws.projects || []).find(p => p.id === ws.activeId) || (ws.projects || [])[0] || {};
  return (proj.data || proj).worksheet || null;
});

/* ---- PARITY: the default sheet is the page before the change, pixel for pixel ---- */
for (const [key, set, placement] of [['world', 'continents-oceans', 'beside'], ['usa-48', 'us-states', 'below']]) {
  const imgs = {};
  for (const file of ['_046-frozen.html', '046-blank-map-generator.html']) {
    const page = await openPage(file);
    await loadMap(page, key, set);
    imgs[file] = await printSheets(page, { versions: '2', placement });
    if (file !== '_046-frozen.html') {
      const ws = await savedWorksheet(page);
      ok(ws && !('type' in ws), `${key}: the default sheet's saved settings have no type field (${JSON.stringify(ws && Object.keys(ws))})`);
      ok(page.__errs.length === 0, `${key}: no page errors on the live page: ${page.__errs.join(' | ')}`);
    }
    await page.context().close();
  }
  const a = imgs['_046-frozen.html'], b = imgs['046-blank-map-generator.html'];
  ok(a.length === 4 && b.length === 4, `${key}: two versions with keys are four pages on both (${a.length}, ${b.length})`);
  ok(a.every(p => p.src.length > 20000), `${key}: the frozen page drew its sheets`);
  ok(a[0].src !== a[1].src && a[0].src !== a[2].src, `${key}: the comparison can tell pages apart (worksheet, key and version 2 differ)`);
  ok(a.length === b.length && a.every((p, i) => p.src === b[i].src), `${key} (${placement}): every "Name the places" page is byte-identical to the page before H02`);
  ok(b.every(p => p.coords === null), `${key}: a names sheet carries no coordinates`);
}

/* ---- the coordinates sheet ---- */
for (const key of ['world', 'usa-48']) {
  const page = await openPage('046-blank-map-generator.html');
  await loadMap(page, key, null);
  await page.click('#btnWorksheet');
  const before = await page.inputValue('#wsInstructions');
  ok(before === 'Write the name of each numbered place on the lines.', `${key}: the names sheet's instructions by default`);
  await page.selectOption('#wsType', 'coords');
  ok(await page.inputValue('#wsInstructions') === 'Write the latitude and longitude of each lettered point to the nearest degree.', `${key}: choosing coordinates swaps in the spec's instructions`);
  ok(await page.isHidden('#wsWordBankWrap'), `${key}: no word bank on a coordinates sheet`);
  ok(await page.isVisible('#wsCoordsHint'), `${key}: the coordinates hint shows`);
  ok((await page.textContent('#wsHeading')) === 'Coordinates worksheet & answer key' && await page.isHidden('#wsNamesHint'),
    `${key}: the panel is headed for a coordinates sheet, without the numbered sheet's paragraph (AI-300)`);
  if (key === 'world') {
    const scan = await a11yScan(page);
    ok(scan.length === 0, `axe: nothing serious with the coordinates panel open: ${scan.map(v => v.id).join(', ')}`);
  }
  const sheets = await printSheets(page, { versions: '2' });
  ok(sheets.length === 4, `${key}: two versions with keys print four pages (${sheets.length})`);
  const lists = sheets.map(p => (p.coords || '').split('; ').filter(Boolean));
  ok(lists.every(l => l.length === 6), `${key}: six points on every page (${lists.map(l => l.length)})`);
  ok(lists.every(l => l.map(s => s[0]).join('') === 'ABCDEF'), `${key}: lettered A to F`);
  ok(lists.every(l => l.every(s => /^[A-F] \d+(\.5)?°( [NS])?, \d+(\.5)?°( [EW])?$/.test(s))), `${key}: every key answer reads like "40° N, 90° W": ${lists[0].join('; ')}`);
  ok(sheets[0].coords === sheets[1].coords && sheets[2].coords === sheets[3].coords, `${key}: a worksheet page and its key have the same points`);
  ok(sheets[0].coords !== sheets[2].coords, `${key}: version 2 puts its points elsewhere`);
  ok(sheets[0].src !== sheets[1].src, `${key}: the key page is a different picture (the answers are on it)`);
  // AI-300: a key's answer sits on the map and covers no other lettered dot and no other answer
  ok(sheets[0].boxes === null && sheets[2].boxes === null, `${key}: a worksheet page has no answer boxes`);
  for (const k of [1, 3]) {
    const { w, h, boxes, dots } = sheets[k].boxes || { boxes: [], dots: [] };
    const hit = (a, b) => a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.y0 < b.y1 - 0.5 && b.y0 < a.y1 - 0.5;
    const bad = [];
    boxes.forEach((b, i) => {
      if (b.x0 < 0 || b.y0 < 0 || b.x1 > w || b.y1 > h) bad.push(`${b.letter} off the map`);
      dots.forEach((d, j) => { if (j !== i && hit(b, d)) bad.push(`${b.letter} covers dot ${boxes[j].letter}`); });
      boxes.forEach((o, j) => { if (j > i && hit(b, o)) bad.push(`${b.letter} overlaps ${o.letter}`); });
    });
    ok(boxes.length === 6 && dots.length === 6 && bad.length === 0, `${key}: key page ${k + 1}'s six answers sit clear of the other points and each other: ${bad.join(', ') || 'clear'}`);
  }
  console.log(`  ${key} version 1: ${sheets[0].coords}`);
  const ws = await savedWorksheet(page);
  ok(ws && ws.type === 'coords', `${key}: the coordinates type is remembered`);
  // the same sheet again is the same paper
  const again = await printSheets(page, { versions: '2' });
  ok(again.map(p => p.coords).join('|') === sheets.map(p => p.coords).join('|'), `${key}: printing again gives the same points`);
  // back to names: the names instructions come back
  await page.selectOption('#wsType', 'names');
  ok(await page.inputValue('#wsInstructions') === 'Write the name of each numbered place on the lines.', `${key}: back to names, the names instructions come back`);
  ok((await page.textContent('#wsHeading')) === 'Numbered worksheet & answer key' && await page.isVisible('#wsNamesHint'), `${key}: and the numbered sheet's heading and paragraph`);
  ok(!(await page.isHidden('#wsWordBankWrap')), `${key}: and the word bank is back`);
  ok(page.__errs.length === 0, `${key}: no page errors: ${page.__errs.join(' | ')}`);
  ok(page.__blocked.length === 0, `${key}: nothing left the browser: ${page.__blocked.join(' ')}`);
  await page.context().close();
}

/* ---- Map skills ---- */
{
  const page = await openPage('046-blank-map-generator.html');
  await loadMap(page, 'usa-48', null);
  const state = () => page.evaluate(() => ({
    compass: !document.getElementById('compassRose').hidden,
    grid: document.getElementById('btnGrid').classList.contains('active'),
    scale: document.getElementById('btnScaleBar').classList.contains('active'),
    unit: !document.getElementById('scaleBarUnitSelect').hidden,
  }));
  const off = await state();
  ok(!off.compass && !off.grid && !off.scale, `Map skills: all off on a fresh map (${JSON.stringify(off)})`);
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort().join(','));
  const wsBefore = await savedWorksheet(page);
  await page.click('#btnMapSkills');
  await settle(page, 300);
  const on = await state();
  ok(on.compass && on.grid && on.scale && on.unit, `Map skills: compass, grid and scale bar on (${JSON.stringify(on)})`);
  // AI-300: the grid is labelled the way the answers are written, "40° N" and "90° W", never "-90°"
  const gridLabels = await page.$$eval('#gridLayer .grid-label', els => els.map(e => e.textContent));
  ok(gridLabels.length > 4 && gridLabels.every(t => /^(\d+(\.\d+)?° [NSEW]|0°|180°)$/.test(t)), `Map skills: grid labels read like the answers (${gridLabels.join(', ')})`);
  const ws = await savedWorksheet(page);
  ok(ws && ws.title === 'My Map' && JSON.stringify({ ...wsBefore, title: 'My Map' }) === JSON.stringify(ws), `Map skills: the title is the project's name, and nothing else in the worksheet settings changes (${JSON.stringify(ws)})`);
  ok(await page.evaluate(() => Object.keys(localStorage).sort().join(',')) === keysBefore, 'Map skills: no new storage key');
  const msg = await page.textContent('#toolMsg');
  ok(/compass rose/.test(msg) && /grid/.test(msg) && /scale bar/.test(msg), `Map skills: says what it turned on: "${msg}"`);
  await page.click('#btnMapSkills');
  ok(/already on/.test(await page.textContent('#toolMsg')), 'Map skills a second time: everything was already on');
  ok((await state()).grid, 'Map skills never turns anything off');
  ok(page.__errs.length === 0, `Map skills: no page errors: ${page.__errs.join(' | ')}`);
  await page.context().close();
}

/* ---- AI-308: a portrait world key labels the 180 degree meridian at the right edge, on a second row, inside the map ---- */
for (const placement of ['beside', 'below']) {
  const page = await prepPage(browser, BASE, { width: 1300, height: 950 });
  await page.addInitScript(() => {
    window.__grid = [];
    const o = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) {
      if (/°/.test(t) && y < 40) window.__grid.push({ t, x, y, w: this.measureText(t).width, cw: this.canvas.width });
      return o.apply(this, arguments);
    };
  });
  await page.goto(`${BASE}/Tools/046-blank-map-generator.html`, { waitUntil: 'networkidle' });
  await settle(page, 600);
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await loadMap(page, 'world', null);
  await printSheets(await (async () => { await page.click('#btnWorksheet'); await page.selectOption('#wsType', 'coords'); return page; })(), { versions: '1', placement });
  // the worksheet and its key draw the same grid: one copy of each label, longitudes only
  const seen = new Set();
  const g = (await page.evaluate(() => window.__grid)).filter(l => !/ [NS]$/.test(l.t) && !seen.has(l.t + l.x + l.y + l.cw) && seen.add(l.t + l.x + l.y + l.cw));
  const east = g.filter(l => l.t === '180°').pop();
  const topRow = g.filter(l => l.y < 20 && l !== east);
  ok(!!east && east.x >= 0 && east.x + east.w + 8 <= east.cw, `${placement}: the east 180° label is drawn and inside the map (${JSON.stringify(east)})`);
  // no two labels on one row overlap
  const rows = new Map();
  for (const l of g) { const k = l.cw + ':' + Math.round(l.y / 15); (rows.get(k) || rows.set(k, []).get(k)).push(l); }
  let clash = 0;
  for (const list of rows.values()) { list.sort((a, b) => a.x - b.x); for (let i = 1; i < list.length; i++) if (list[i].x < list[i - 1].x + list[i - 1].w + 4) clash++; }   // each label's box starts 4 px left of its text and is 8 px wider
  ok(clash === 0, `${placement}: no two longitude labels overlap (${clash})`);
  ok(topRow.length >= 8, `${placement}: the other meridians are still labelled (${topRow.length})`);
  await page.context().close();
}

/* ---- 360 px: the page with the coordinates panel open does not scroll sideways (AI-300; run under DejaVu too) ---- */
{
  const page = await prepPage(browser, BASE, { width: 360, height: 740 });
  await page.goto(`${BASE}/Tools/046-blank-map-generator.html`, { waitUntil: 'networkidle' });
  await settle(page, 600);
  await loadMap(page, 'world', null);
  await page.click('#btnWorksheet');
  await page.selectOption('#wsType', 'coords');
  await settle(page, 200);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px: no sideways scroll with the coordinates panel open (scrollWidth ${sw[0]}, clientWidth ${sw[1]})`);
  await page.context().close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
