// smoke-electoral-tiles.mjs — 115 Electoral College Map's tile-grid view in a real browser (WH15, AI-438).
//
//   node Tools/electoral-college-map/test/smoke-electoral-tiles.mjs   (npm run test:electoral-tiles)
//
// Holds: the Tiles toggle swaps the map for 56 squares (51 places, 5 districts) and hides the strip; a real mouse click
// on a tile gives the same tally as a click on the map (same unit sequence, both ways); Enter and Space work on a
// focused tile and the tab order is row by row; the choice is stored as `view` and survives a reload; an old record
// without `view` opens as the map; the Paths to 270 panel and the verdict follow tile clicks; labels are at least 24 px
// at 1280x720 and every main tile at least 44 px, every district tile at least 44 px tall, every label inside its tile
// (1920x1080, 1280x720, 1024x768); nothing scrolls sideways at 360; axe clean in both themes.
// Run it also with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (GitHub CI renders with DejaVu only).
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10570;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/115-electoral-college-map.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await page.waitForSelector('#states path');
  await settle(page, 200);

  const stored = () => page.evaluate(() => { const r = localStorage.getItem('ecm_state_v1'); return r ? JSON.parse(r).data : null; });
  const nums = () => page.evaluate(() => ['numA', 'numB', 'numOpen'].map(id => +document.getElementById(id).textContent));
  const centre = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const clickTile = async id => { const c = await centre(`#tiles .tile[data-id="${id}"] rect`); await page.mouse.click(c.x, c.y); };
  const clickMap = async id => {
    const pt = await page.evaluate(i => {
      const svg = document.getElementById('map');
      const t = document.querySelector(`#labels text[data-id="${i}"]`);
      const p = svg.createSVGPoint(); p.x = +t.getAttribute('x'); p.y = +t.getAttribute('y') - 6;
      const s = p.matrixTransform(svg.getScreenCTM());
      return { x: s.x, y: s.y };
    }, id);
    await page.mouse.click(pt.x, pt.y);
  };

  /* ── opens as the map; Tiles swaps the picture ── */
  eq(await page.evaluate(() => [document.getElementById('map').hasAttribute('hidden'), document.getElementById('tiles').hasAttribute('hidden'), document.getElementById('strip').hidden]), [false, true, false], 'opens as the map with the strip');
  eq(await page.evaluate(() => document.getElementById('viewMap').getAttribute('aria-pressed')), 'true', 'Map is pressed');
  await page.click('#viewTiles');
  await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('map').hasAttribute('hidden'), document.getElementById('tiles').hasAttribute('hidden'), document.getElementById('strip').hidden]), [true, false, true], 'Tiles hides the map and the strip');
  eq(await page.evaluate(() => document.getElementById('viewTiles').getAttribute('aria-pressed')), 'true', 'Tiles is pressed');
  eq(await page.evaluate(() => document.querySelectorAll('#tiles .tile').length), 56, '56 tiles: 51 places and 5 districts');
  eq((await stored()).view, 'tiles', 'the view is stored');
  const labels = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#tiles .tile')].map(g => [g.dataset.id, [...g.querySelectorAll('text')].map(t => t.textContent)])));
  eq(labels.TX, ['TX', '40'], 'Texas tile: abbreviation and votes');
  eq(labels.ME, ['ME', '2'], 'Maine tile shows its 2 statewide votes');
  eq(labels['NE-2'], ['NE-2'], 'a district tile shows its name');
  eq(await page.evaluate(() => document.getElementById('allUnits') !== null && !document.getElementById('tilesNote').hidden), true, 'the tile note is shown');

  /* ── a tile click is a map click: same units, same tally ── */
  const seq = ['TX', 'TX', 'CA', 'ME', 'ME-1', 'NE-2', 'NE-2', 'NE-2', 'RI', 'DC', 'AK', 'HI', 'HI', 'FL'];
  const onMapOnly = new Set(['TX', 'CA', 'AK', 'FL']);   // drawn with a clickable label; the rest go through the same cycle by their buttons
  const run = async viaTile => {
    await page.evaluate(() => { localStorage.removeItem('ecm_state_v1'); });
    await page.reload(); await page.waitForSelector('#states path'); await settle(page, 150);
    if (viaTile) { await page.click('#viewTiles'); await settle(page, 60); }
    else await page.evaluate(() => { document.querySelector('details.ecm-all').open = true; });
    const out = [];
    for (const id of seq) {
      if (viaTile) await clickTile(id);
      else if (onMapOnly.has(id)) await clickMap(id);
      else await page.click(`#allUnits .ecm-chip[data-id="${id}"]`);
      out.push(await nums());
    }
    return { out, assign: (await stored()).assign };
  };
  const viaTiles = await run(true);
  const viaMap = await run(false);
  eq(viaTiles.out, viaMap.out, 'every step: tile clicks tally like map clicks');
  eq(viaTiles.assign, viaMap.assign, 'the same states are given out');
  ok(Object.keys(viaTiles.assign).length > 5, 'the sequence gave states out');

  /* ── keyboard: focus order row by row, Enter and Space cycle ── */
  await page.evaluate(() => { localStorage.removeItem('ecm_state_v1'); });
  await page.reload(); await page.waitForSelector('#states path');
  await page.click('#viewTiles'); await settle(page, 80);
  const order = await page.evaluate(() => [...document.querySelectorAll('#tiles .tile')].map(g => { const r = g.querySelector('rect').getBoundingClientRect(); return { id: g.dataset.id, y: r.y + r.height / 2, x: r.x, u: r.width / 66 }; }));
  let rowwise = true;
  for (let i = 1; i < order.length; i++) { const a = order[i - 1], b = order[i]; if (b.y < a.y - 40 * a.u || (Math.abs(b.y - a.y) < 20 * a.u && b.x < a.x)) rowwise = false; }
  ok(rowwise, 'the tab order is row by row, left to right');
  eq(order[0].id, 'AK', 'the first tile is Alaska');
  await page.focus('#tiles .tile[data-id="WA"]');
  await page.keyboard.press('Enter');
  eq((await stored()).assign, { WA: 'A' }, 'Enter gives the focused tile to A');
  await page.keyboard.press(' ');
  eq((await stored()).assign, { WA: 'B' }, 'Space moves it to B');
  eq(await page.evaluate(() => document.activeElement.dataset.id), 'WA', 'focus stays on the tile');
  eq(await page.evaluate(() => document.querySelector('#tiles .tile[data-id="WA"]').getAttribute('aria-label')), 'Washington, 12 votes: Candidate B. Press to change.', 'the tile says who has it');
  await page.keyboard.press('Enter');
  eq((await stored()).assign, {}, 'a third press clears it');

  /* ── the panel and verdict follow tile clicks; the view survives a reload ── */
  for (const id of ['CA', 'NY', 'TX', 'FL', 'IL', 'PA', 'OH', 'GA', 'NC', 'MI', 'NJ', 'VA', 'WA', 'AZ', 'MA', 'TN', 'IN', 'MO', 'MD', 'WI', 'MN', 'CO', 'SC', 'AL', 'LA', 'KY', 'OR', 'OK', 'CT', 'UT']) await clickTile(id);
  ok((await nums())[0] >= 270, 'thirty big tiles give A 270 or more: ' + (await nums()));
  ok(/270 or more wins/.test(await page.evaluate(() => document.getElementById('verdict').textContent)), 'the verdict says someone won');
  await page.reload(); await page.waitForSelector('#tiles .tile'); await settle(page, 150);
  eq(await page.evaluate(() => document.getElementById('tiles').hasAttribute('hidden')), false, 'the tile view survives a reload');
  eq(await page.evaluate(() => document.querySelector('#tiles .tile[data-id="CA"]').classList.contains('A')), true, 'and so does the shading');
  await page.click('#viewMap'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('map').hasAttribute('hidden'), document.getElementById('tiles').hasAttribute('hidden'), document.getElementById('strip').hidden]), [false, true, false], 'Map brings the map and the strip back');
  eq(await page.evaluate(() => document.querySelector('#states path[data-id="CA"]').classList.contains('A')), true, 'the map shows the same shading');
  eq((await stored()).view, 'map', 'the map view is stored');

  /* ── an old record without `view` opens as the map ── */
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ecm_state_v1')); delete r.data.view; localStorage.setItem('ecm_state_v1', JSON.stringify(r)); });
  await page.reload(); await page.waitForSelector('#states path'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('map').hasAttribute('hidden'), document.getElementById('tiles').hasAttribute('hidden')]), [false, true], 'an old record opens as the map');

  /* ── axe, both themes ── */
  await page.click('#viewTiles'); await settle(page, 100);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean in tile view (light)');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await page.waitForSelector('#tiles .tile'); await settle(page, 200);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean in tile view (dark)');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.close();

  /* ── sizes, labels inside tiles, no sideways scroll ── */
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE);
    await pg.waitForSelector('#states path');
    // loop every tile, owned by A, B or open, so patterns sit under the labels
    await pg.evaluate(() => localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { view: 'tiles', assign: { CA: 'A', TX: 'B', 'NE-1': 'A', 'ME-2': 'B', NY: 'A' } } })));
    await pg.reload(); await pg.waitForSelector('#tiles .tile'); await settle(pg, 150);
    const m = await pg.evaluate(() => {
      const bad = [], small = [], fonts = [];
      const svg = document.getElementById('tiles');
      const k = svg.getScreenCTM().a;
      for (const g of svg.querySelectorAll('.tile')) {
        const r = g.querySelector('rect').getBoundingClientRect();
        const district = !g.querySelector('.ev');
        if (r.width < 43.5 || r.height < 43.5) small.push(g.dataset.id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        for (const t of g.querySelectorAll('text')) {
          const b = t.getBoundingClientRect();
          if (b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.top < r.top - 0.5 || b.bottom > r.bottom + 0.5) bad.push(g.dataset.id + ' ' + t.textContent);
          fonts.push(parseFloat(getComputedStyle(t).fontSize) * k);
        }
        void district;
      }
      return { bad, small, minFont: Math.min(...fonts), k, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const tag = `Tiles at ${w}x${h}`;
    eq(m.bad, [], tag + ': every label stays inside its tile');
    ok(m.doc <= 0, tag + ': the page does not scroll sideways (' + m.doc + 'px)');
    if (w >= 1024) eq(m.small, [], tag + ': every tile is at least 44 px');
    if (w >= 1280) ok(m.minFont >= 23.5, tag + ': labels are at least 24 px (' + m.minFont.toFixed(1) + ')');
    eq(pg.__errs, [], tag + ': no errors');
    if (w === 360) {
      // the map view too
      await pg.click('#viewMap'); await settle(pg, 100);
      ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'Map at 360: no sideways scroll');
    }
    await pg.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-electoral-tiles: ${passed} passed, ${failed} FAILED` : `smoke-electoral-tiles: ${passed} passed`);
process.exit(failed ? 1 : 0);
