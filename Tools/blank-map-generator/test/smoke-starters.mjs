// smoke-starters.mjs — the Blank Map Generator's starter projects.
//
//   node Tools/blank-map-generator/test/smoke-starters.mjs
//
// A first run opened to an empty canvas and a list of things to configure,
// which is a poor use of the five minutes a teacher gives a tool during a prep
// period (P15). These are three complete maps assembled from parts that
// already ship offline: a built-in vector base map plus a built-in label set.
// Since H03 (AI-208) there are four historical ones too, which shade today's
// countries or states by name, place labels and numbered cities, draw a route
// and (Louisiana Purchase) carry two time slices; section 7 builds each. Since WH07 (AI-442) four more carry dated
// slices (US statehood, the Union and the Confederacy 1861, African independence, EU growth); section 7c walks them.
//
// Two properties matter and both are easy to get wrong:
//
//   1. Nothing is fetched. The whole point of these being built from the
//      vendored vector data is that they work on a blocked school network and
//      offline. The harness blocks offsite requests and the suite asserts none
//      was attempted.
//   2. A sample is a real project, not a picture. It opens as its own new
//      project (so a first click cannot overwrite work already there), its
//      labels are real label objects that can be dragged and deleted, and the
//      map is calibrated so coordinates still work.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 8169;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/046-blank-map-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1500, height: 1000 });

const workspace = () => page.evaluate(() => {
  const raw = Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])
    .find(([k]) => /bmg_workspace|bmg_/.test(k) && /projects/.test(localStorage.getItem(k) || ''));
  return raw ? JSON.parse(raw[1]) : null;
});

const activeProject = async () => {
  const w = await workspace();
  if (!w) return null;
  return w.projects.find(p => p.id === w.activeId) || null;
};

/** Waits for the starter build to report back, however it ends. */
const waitForStarter = () => page.waitForFunction(
  () => /Opened|Couldn/.test(document.getElementById('starterStatus').textContent),
  null, { timeout: 60000 });

console.log('Blank Map Generator — starter projects');

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 800);

/* ── 1. a first run is offered something to open ───────────────────────── */
eq(await page.isVisible('#starterCard'), true, 'a first run is offered starter projects');
const starters = await page.evaluate(() =>
  Array.from(document.querySelectorAll('#starterRow [data-starter]')).map(b => b.textContent.trim()));
eq(starters.length, 12, 'twelve of them (the three P15 maps, H03\'s four historical ones, AI-318\'s Silk Road close-up and WH07\'s four time lines)');
ok(starters.some(s => /Europe/.test(s)), 'a Europe map: ' + JSON.stringify(starters));
ok(starters.some(s => /United States/.test(s)), 'a United States map');
ok(starters.some(s => /World/.test(s)), 'a world physical map');
eq(JSON.stringify(starters.slice(3)), JSON.stringify(['Louisiana Purchase', 'Roman Empire', 'Silk Road', 'Silk Road (route close-up)', 'River Valley Civilizations',
  'US statehood, 1787 to 1959', 'The Union and the Confederacy, 1861', 'African independence, 1950 to 2011', 'Growth of the European Union, 1957 to 2020']),
   'the nine historical starters, after the three original ones');

const before = await workspace();
const projectsBefore = before ? before.projects.length : 0;
/* The tool runs a Wikimedia search of its own on boot (the Search card's
   default query), which is nothing to do with the samples. Only requests made
   from here on are the samples' responsibility. */
const offsiteBeforeBuild = page.__blocked.length;

/* ── 2. building one produces a real, complete project ─────────────────── */
await page.click('#starterRow [data-starter="0"]');
await waitForStarter();
await settle(page, 600);

const status = await page.textContent('#starterStatus');
ok(/Opened/.test(status), 'the Europe sample built: ' + JSON.stringify(status));

const after = await workspace();
eq(after.projects.length, projectsBefore + 1, 'it opened as its own new project rather than overwriting one');
const proj = await activeProject();
ok(/Europe/.test(proj.name), 'named after the sample: ' + JSON.stringify(proj.name));
ok(proj.data.mapId && /^vector:/.test(proj.data.mapId),
   'built on a vendored vector base map, not a downloaded one: ' + JSON.stringify(proj.data.mapId));
ok(proj.data.calibration, 'the map is calibrated, so coordinates and the grid still work');
ok(proj.data.labels.length > 20, `every country is labelled (${proj.data.labels.length} labels)`);
ok(proj.data.labels.every(l => typeof l.x === 'number' && typeof l.y === 'number'),
   'and they are real placed labels, not a baked-in picture');

/* the labels are on screen and editable */
const onScreen = await page.evaluate(() => document.querySelectorAll('.bmg-label').length);
ok(onScreen > 20, `the labels render on the map (${onScreen} nodes)`);

/* ── 3. nothing was fetched from off-site ──────────────────────────────── */
eq(page.__blocked.length, offsiteBeforeBuild,
   'building the sample made no offsite request at all — the whole point of the vendored vector data: ' +
   JSON.stringify(page.__blocked.slice(offsiteBeforeBuild, offsiteBeforeBuild + 4)));

/* ── 4. a second sample is a second project, not a replacement ─────────── */
await page.click('#starterRow [data-starter="1"]');
await waitForStarter();
await settle(page, 600);
const after2 = await workspace();
eq(after2.projects.length, projectsBefore + 2, 'the second sample is another new project');
const proj2 = await activeProject();
ok(/United States/.test(proj2.name), 'the US sample is now active');
ok(proj2.data.labels.length >= 45, `with the state labels placed (${proj2.data.labels.length})`);
const kept = after2.projects.find(p => /Europe/.test(p.name));
ok(kept && kept.data.labels.length > 20, 'and the Europe project is still there, intact');

/* ── 5. clicking the same sample twice does not collide on the name ────── */
await page.click('#starterRow [data-starter="1"]');
await waitForStarter();
await settle(page, 600);
const names = (await workspace()).projects.map(p => p.name);
const usNames = names.filter(n => /United States/.test(n));
eq(usNames.length, 2, 'a second copy is a second project');
ok(usNames[0] !== usNames[1], 'with a distinct name: ' + JSON.stringify(usNames));

/* ── 6. a sample survives a reload, like any other project ─────────────── */
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 1200);
const reloaded = await activeProject();
ok(reloaded && reloaded.data.labels.length >= 45, 'the sample reopens with its labels after a reload');

/* ── 7. the four historical starters (H03) ─────────────────────────────── */
// Each is a new project on a vendored base map, calibrated, in the widescreen page shape, with what it promises on
// it: shaded regions (Silk Road: a route line and numbered cities instead), its labels, and its key captions. None
// of them may fetch anything. A name its data lacks makes the build fail rather than leave a gap, so "Opened" here
// also means every shaded name resolved (starters.test.mjs holds the names to the data without a browser).
const HISTORICAL = [
  { i: 3, name: 'Louisiana Purchase', preset: 'usa-48', regions: 26, labels: 2, keyRows: 3, slices: ['1783', '1803'] },
  { i: 4, name: 'Roman Empire', preset: 'mediterranean', regions: 37, labels: 5, keyRows: 2 }, // 37 since AI-300 hatched Saudi Arabia (Arabia Petraea)
  { i: 5, name: 'Silk Road', preset: 'silk-road', regions: 0, labels: 0, lines: 1, numbered: 7, keyRows: 8 },
  { i: 6, name: 'Silk Road (route close-up)', preset: 'silk-road-route', regions: 0, labels: 7, lines: 1, keyRows: 1, keyRight: true },
  { i: 7, name: 'River Valley Civilizations', preset: 'asia', regions: 4, labels: 4, keyRows: 4 },
  // WH07: the four time lines. `counts` is the number of shaded regions in each slice, in order; the first is what it opens on.
  { i: 8, name: 'US statehood, 1787 to 1959', preset: 'usa-50', regions: 15, labels: 0, keyRows: 1, keyRight: true,
    slices: ['1790', '1800', '1820', '1840', '1850', '1860', '1870', '1880', '1890', '1900', '1912', '1959'],
    counts: [15, 18, 24, 27, 32, 34, 37, 38, 44, 45, 48, 50], rows: [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] },
  { i: 9, name: 'The Union and the Confederacy, 1861', preset: 'usa-48', regions: 35, labels: 0, keyRows: 3,
    slices: ['1861', '1861'], counts: [35, 35], rows: [3, 3] },
  { i: 10, name: 'African independence, 1950 to 2011', preset: 'africa', regions: 4, labels: 0, keyRows: 1, keyRight: true,
    slices: ['1950', '1960', '1970', '1980', '1990', '2011'], counts: [4, 28, 42, 47, 48, 50], rows: [1, 2, 2, 2, 2, 2] },
  { i: 11, name: 'Growth of the European Union, 1957 to 2020', preset: 'europe', regions: 6, labels: 0, keyRows: 1,
    slices: ['1957', '1973', '1981', '1986', '1995', '2004', '2007', '2013', '2020'], counts: [6, 9, 10, 12, 15, 24, 26, 27, 26], rows: [1, 2, 2, 2, 2, 2, 2, 2, 1] },
];
for (const h of HISTORICAL) {
  const blockedBefore = page.__blocked.length;
  const countBefore = (await workspace()).projects.length;
  await page.click(`#starterRow [data-starter="${h.i}"]`);
  await waitForStarter();
  await settle(page, 500);
  const st = await page.textContent('#starterStatus');
  ok(/Opened/.test(st) && /Today’s/.test(st), `${h.name}: built, and says the borders are today’s: ` + JSON.stringify(st.slice(0, 120)));
  eq((await workspace()).projects.length, countBefore + 1, `${h.name}: a new project`);
  const p = await activeProject();
  ok(p && p.name === h.name, `${h.name}: named after the starter (${p && p.name})`);
  ok(p && new RegExp('^vector:' + h.preset + ':').test(p.data.mapId), `${h.name}: on the ${h.preset} base map (${p && p.data.mapId})`);
  ok(p && p.data.calibration && p.data.calibration.projection === 'equirectangular', `${h.name}: calibrated`);
  eq(p && p.data.pageFormat && p.data.pageFormat.type, 'widescreen', `${h.name}: opens in the widescreen page shape`);
  eq(p.data.regions.length, h.regions, `${h.name}: shaded regions on the map it opens on`);
  ok(p.data.regions.every(r => r.name && r.rings && r.rings.length && ['solid', 'hatch'].includes(r.pattern)),
     `${h.name}: each shaded region is a click-shade record (a name, its outline, a pattern)`);
  eq(p.data.labels.length, h.labels, `${h.name}: its labels`);
  if (h.lines) eq(p.data.lines.length, h.lines, `${h.name}: its route line`);
  // AI-318: the close-up's key opens top right; every other starter's where a new project's does
  if (h.keyRight) ok(p.data.legendPos.y === 12 && p.data.legendPos.x > 600, `${h.name}: the key opens in the top-right corner (${JSON.stringify(p.data.legendPos)})`);
  else eq(JSON.stringify(p.data.legendPos), JSON.stringify({ x: 12, y: 12 }), `${h.name}: the key opens top left, as before`);
  if (h.name === 'Silk Road (route close-up)') ok(/closer map/.test(st) && /63° N/.test(st), `${h.name}: the note says how it differs from Silk Road`);
  if (h.numbered) {
    const nums = p.data.markers.filter(m => m.style === 'number');
    eq(nums.length, h.numbered, `${h.name}: numbered cities`);
    ok(nums.every(m => p.data.legendText[m.id]), `${h.name}: every numbered city has its name in the key`);
  }
  const captions = await page.evaluate(() => [...document.querySelectorAll('#legendPanel input')].map(i => i.value).filter(Boolean));
  ok(captions.length === h.keyRows && captions.every(c => c.length <= 24),
     `${h.name}: the key's rows are captioned, each short enough to read whole: ` + JSON.stringify(captions));
  ok(await page.evaluate(() => document.querySelectorAll('#regionSvg [fill]').length > 0 || document.querySelectorAll('#lineSvg polyline').length > 0),
     `${h.name}: the shading or route is drawn on the map`);
  if (h.slices && h.counts) {
    // WH07: walk every slice forward: shaded regions, key rows and (the last US slice) the fifty states exactly.
    const list = p.data.slices && p.data.slices.list;
    eq(list && list.map(x => String(x.year)).join(), h.slices.join(), `${h.name}: its dated slices, in order`);
    eq(p.data.slices.active, list[0].id, `${h.name}: opens on the first slice`);
    for (let k = 0; k < h.slices.length; k++) {
      if (k) { await page.click('#btnSliceNext'); await settle(page, 300); }
      const pk = await activeProject();
      eq(pk.data.regions.length, h.counts[k], `${h.name}: slice ${k + 1} (${h.slices[k]}) shades ${h.counts[k]} regions`);
      const rows = await page.evaluate(() => [...document.querySelectorAll('#legendPanel input')].map(i => i.value).filter(Boolean));
      eq(rows.length, h.rows[k], `${h.name}: slice ${k + 1} key rows ${JSON.stringify(rows)}`);
      if (h.name.startsWith('US statehood') && k === h.slices.length - 1) {
        eq(new Set(pk.data.regions.map(r => r.name)).size, 50, `${h.name}: the 1959 slice shades fifty different states`);
        ok(!pk.data.regions.some(r => r.name === 'District of Columbia' || r.name === 'Puerto Rico'), `${h.name}: no territory or district shaded`);
      }
    }
    for (let k = 1; k < h.slices.length; k++) { await page.click('#btnSlicePrev'); await settle(page, 150); }
  } else if (h.slices) {
    const list = p.data.slices && p.data.slices.list;
    eq(list && list.map(s => String(s.year)).join(), h.slices.join(), `${h.name}: its dated slices, in order`);
    eq(p.data.slices.active, list[0].id, `${h.name}: opens on the first slice`);
    await page.click('#btnSliceNext');
    await settle(page, 400);
    const p2 = await activeProject();
    eq(p2.data.regions.length, 7 + 8 + 15 + 8 + 2, `${h.name}: the 1803 slice shades the U.S. and the purchase`);
    eq(p2.data.labels.length, 5, `${h.name}: the 1803 slice's five labels`);
    ok(p2.data.regions.some(r => r.name === 'Missouri' && r.color === 'gold' && r.pattern === 'solid')
       && p2.data.regions.some(r => r.name === 'Montana' && r.pattern === 'hatch'),
       `${h.name}: wholly-inside states solid, partly-inside ones hatched`);
    await page.click('#btnSlicePrev');
    await settle(page, 300);
  }
  eq(page.__blocked.length, blockedBefore, `${h.name}: built with no offsite request: ` + JSON.stringify(page.__blocked.slice(blockedBefore, blockedBefore + 3)));
}

/* ── 7b. AI-318, WH07: at 360 px wide, with the Silk Road close-up and each time line open (and the twelve-button row showing), the page does not scroll sideways ── */
{
  const narrow = await prepPage(browser, BASE, { width: 360, height: 740 });
  await narrow.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(narrow, 600);
  const overRow = await narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(overRow <= 0, `at 360 px, with twelve starter buttons, the page does not scroll sideways (${overRow})`);
  for (const [i, what] of [[6, 'the Silk Road close-up'], [8, 'US statehood'], [9, 'the Union and the Confederacy'], [10, 'African independence'], [11, 'the EU growth']]) {
    await narrow.click(`#starterRow [data-starter="${i}"]`);
    await narrow.waitForFunction(() => /Opened|Couldn/.test(document.getElementById('starterStatus').textContent), null, { timeout: 60000 });
    await settle(narrow, 500);
    const over = await narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px, with ${what} open, the page does not scroll sideways (${over})`);
  }
  await narrow.close();
}

/* ── 8. no console noise ───────────────────────────────────────────────── */
eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 4)));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
