// smoke-datapacks.mjs — 046's "Data pack" menu in the Shade by data panel (wishlist WH08, AI-391).
//
//   node Tools/blank-map-generator/test/smoke-datapacks.mjs   (npm run test:blank-map-datapacks-smoke)
//
// Drives the real page in headless Chromium:
//   - the menu lists the nine packs (US four, then world five) after a "Choose" line;
//   - choosing a pack fills the paste box with exactly its text, points the base-map picker at a
//     map with its places when the one chosen cannot show them, and the report matches every row;
//   - "Shade the map" draws it, and the key names the pack and its source and year under "Key"
//     (packTitle()), inside the key's box; the panel note names the places the pack has no figure for;
//   - typing in the box makes it the teacher's data: the menu goes back to "Choose", and the next
//     shading's key no longer credits the pack;
//   - the "Load example data" button still loads the example and still credits nothing;
//   - at 1024x768, 1280x720 and 1920x1080 every control in the panel and the key's source line sit
//     inside their boxes, and at 360 px wide the page does not scroll sideways.
// Run it under DejaVu as well (FONTCONFIG_FILE), as CI renders with DejaVu Sans only.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { DATA_PACKS, packTitle } from '../bmg-datapacks.js';
import { EXAMPLE_US_POPULATION, parseDataRows } from '../bmg-choropleth.js';
import { BASE_MAP_PRESETS } from '../bmg-vector.js';

const PORT = 10140;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/046-blank-map-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Blank Map Generator — built-in data packs');

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1500, height: 1000 });

const project = () => page.evaluate(() => {
  const raw = Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]).find(([k]) => /bmg_workspace/.test(k));
  if (!raw) return null;
  const w = JSON.parse(raw[1]);
  const p = w.projects.find(x => x.id === w.activeId);
  return p ? p.data : null;
});
const waitForShaded = not => page.waitForFunction(not => {
  const raw = Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]).find(([k]) => /bmg_workspace/.test(k));
  if (!raw) return false;
  const w = JSON.parse(raw[1]);
  const p = w.projects.find(x => x.id === w.activeId);
  const id = (p && p.data.mapId) || '';
  return id.includes(':choro:') && id !== not;
}, not, { timeout: 90000 });
const legendSource = () => page.evaluate(() => {
  const s = document.querySelector('#legendPanel .legend-source');
  return s ? s.textContent : null;
});
const datasetOf = key => (BASE_MAP_PRESETS.find(p => p.key === key) || {}).dataset;

/** Every element's box against its container's, measured in the page. Returns the ones that stick out. */
const overflows = () => page.evaluate(() => {
  const bad = [];
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
  const panel = document.getElementById('choroPanel');
  if (panel && !panel.hidden) {
    const pr = panel.getBoundingClientRect();
    panel.querySelectorAll('.choroControls > *, #choroReport, #choroPackNote').forEach(e => {
      if (e.hidden || !e.getClientRects().length) return;
      if (!inside(e.getBoundingClientRect(), pr)) bad.push(`#choroPanel > ${e.id || e.className || e.tagName}`);
    });
    const label = document.getElementById('choroPackSelect').closest('label');
    const sel = document.getElementById('choroPackSelect');
    if (!inside(sel.getBoundingClientRect(), label.getBoundingClientRect())) bad.push('pack select outside its label');
    if (sel.scrollWidth > sel.clientWidth + 1) bad.push('pack select text clipped');
  }
  const key = document.getElementById('legendPanel');
  const src = key && key.querySelector('.legend-source');
  if (src && !key.hidden) {
    const kr = key.getBoundingClientRect();
    if (!inside(src.getBoundingClientRect(), kr)) bad.push('key source line outside the key');
    if (src.scrollWidth > src.clientWidth + 1) bad.push('key source line clipped');
    const rows = [...key.querySelectorAll('.legend-row')];
    const sr = src.getBoundingClientRect();
    rows.forEach((r, i) => { const rr = r.getBoundingClientRect(); if (rr.top < sr.bottom - 0.5 && rr.bottom > sr.top + 0.5) bad.push(`key source line overlaps row ${i}`); });
  }
  return bad;
});

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 900);
const offsiteBefore = page.__blocked.length;

await page.click('#btnChoroToggle');
await settle(page, 200);
const options = await page.$$eval('#choroPackSelect option', os => os.map(o => ({ value: o.value, text: o.textContent })));
eq(options.length, 10, 'the menu offers nine packs after its "Choose" line');
eq(options[0].value, '', 'and starts on "Choose a data pack"');
eq(options.slice(1).map(o => o.value).join(','), DATA_PACKS.map(p => p.key).join(','), 'in the module\'s order, the US four first');

let lastId = null;
for (const pack of DATA_PACKS) {
  const before = await page.inputValue('#baseMapSelect');
  await page.selectOption('#choroPackSelect', pack.key);
  await settle(page, 700);
  eq(await page.inputValue('#choroInput'), pack.text, `${pack.key}: choosing it fills the box with its text`);
  const after = await page.inputValue('#baseMapSelect');
  if (datasetOf(before) === pack.dataset) eq(after, before, `${pack.key}: a map that already shows its places is kept`);
  else eq(after, pack.preset, `${pack.key}: the picker moves to ${pack.preset}`);
  const rows = parseDataRows(pack.text).rows.length;
  const report = await page.textContent('#choroReport');
  ok(report.includes(`${rows} of ${rows} rows matched`), `${pack.key}: the report matches every row: ${JSON.stringify(report)}`);
  ok(!/No match on this map/.test(report), `${pack.key}: nothing is unmatched`);
  const note = await page.textContent('#choroPackNote');
  ok(note.includes(packTitle(pack)) && note.includes(pack.unit), `${pack.key}: the panel names the pack, its source and its unit`);
  if (pack.dataset === 'world') ok(/No figure in this pack for: .*Taiwan/.test(note), `${pack.key}: and names the places with no figure (Taiwan among them)`);
  if (pack.note) ok(note.includes(pack.note), `${pack.key}: and says its note`);

  await page.click('#btnChoroApply');
  await waitForShaded(lastId);
  await settle(page, 600);
  const data = await project();
  lastId = data.mapId;
  eq(data.choropleth.pack, pack.key, `${pack.key}: the project remembers the pack`);
  eq(data.choropleth.legendPack, pack.key, `${pack.key}: and the pack its shading was drawn from`);
  eq(await legendSource(), packTitle(pack), `${pack.key}: the key shows the pack's source and year`);
  eq((await overflows()).join('; '), '', `${pack.key}: nothing sticks out of the panel or the key at 1500x1000`);
}

/* ── typing makes it the teacher's data ───────────────────────────────── */
await page.fill('#choroInput', (await page.inputValue('#choroInput')).replace(/\nIceland, \d+/, '\nIceland, 50'));
await settle(page, 500);
eq(await page.inputValue('#choroPackSelect'), '', 'an edited pack is no longer selected in the menu');
eq(await page.isHidden('#choroPackNote'), true, 'and the panel stops crediting it');
eq(await legendSource(), packTitle(DATA_PACKS[8]), 'the key still credits the shading on screen until the map is shaded again');
await page.click('#btnChoroApply');
await waitForShaded(lastId);
await settle(page, 600);
lastId = (await project()).mapId;
eq(await legendSource(), null, 'shaded from edited data, the key credits no pack');
eq((await project()).choropleth.pack, undefined, 'and the project forgets the pack');

/* ── the example is unchanged and credits nothing ─────────────────────── */
await page.selectOption('#choroPackSelect', 'us-statehood');
await settle(page, 300);
await page.click('#btnChoroExample');
await settle(page, 600);
eq(await page.inputValue('#choroInput'), EXAMPLE_US_POPULATION, 'Load example data still loads the example');
eq(await page.inputValue('#choroPackSelect'), '', 'and clears the menu');
eq(await page.isHidden('#choroPackNote'), true, 'and no pack is credited');

/* ── sizes: a wide-label pack shaded, then each screen ────────────────── */
await page.selectOption('#choroPackSelect', 'world-urban');
await settle(page, 600);
await page.click('#btnChoroApply');
await waitForShaded(lastId);
await settle(page, 600);
for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 400);
  eq((await overflows()).join('; '), '', `at ${w}x${h} every panel control and the key's source line sit inside their boxes`);
}
await page.setViewportSize({ width: 360, height: 740 });
await settle(page, 500);
const sideways = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(sideways[0] <= sideways[1], `at 360 px wide the page does not scroll sideways (${sideways[0]} > ${sideways[1]})`);

eq(page.__blocked.length, offsiteBefore, 'no offsite request: ' + JSON.stringify(page.__blocked.slice(offsiteBefore, offsiteBefore + 4)));
eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 4)));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
