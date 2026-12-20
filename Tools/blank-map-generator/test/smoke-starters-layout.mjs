// smoke-starters-layout.mjs — the historical starter projects (H03, AI-208; the Silk Road close-up since AI-318) read on
// a projector and on paper.
//
//   node Tools/blank-map-generator/test/smoke-starters-layout.mjs   (npm run test:blank-map-starters-layout)
//
// WH07 (AI-442): the four time lines carry no labels but the UK's, so a slice counts as filled when it has shaded regions.
// For every historical starter, every time slice it has, and three window sizes (1920×1080, 1280×720, 1024×768):
//
//   On screen (the map preview is what a projector shows):
//     - no two of its labels or numbered markers overlap, and none sits under the key;
//     - every label, marker and the key itself is inside the map's frame;
//     - every caption in the key is whole in its caption box (the input's text is not cut off);
//     - no drawn line (the Silk Road route) runs under the key (AI-318), and on the Silk Road close-up the route's
//       middle is in the middle third of the map, top to bottom, and the key is in the top-right corner.
//   On paper (Print Map rasterises the preview: buildExportCanvas() draws each label and the key itself with
//   ctx.fillText, in its own fonts, so the screen's boxes do not stand in for it):
//     - Print Map is pressed with window.print stubbed, and every fillText call is recorded with the font and the
//       transform it was drawn under, its width taken from measureText at that moment;
//     - no two labels' text boxes overlap, none overlaps the key, all are inside the picture;
//     - every key caption ends inside the key's fixed 176 px box, and every text drawn is inside the picture.
//
// Everything is measured; no width is guessed from a character count. Run it a second time with
// FONTCONFIG_FILE pointing at a DejaVu-only fontconfig: CI renders with DejaVu Sans only, which is wider.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9124;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/046-blank-map-generator.html';
const SIZES = [[1920, 1080], [1280, 720], [1024, 768]];
const HISTORICAL = { 3: 'Louisiana Purchase', 4: 'Roman Empire', 5: 'Silk Road', 6: 'Silk Road (route close-up)', 7: 'River Valley Civilizations',
  8: 'US statehood, 1787 to 1959', 9: 'The Union and the Confederacy, 1861', 10: 'African independence, 1950 to 2011', 11: 'Growth of the European Union, 1957 to 2020' };

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};

/** In the page: the preview's own boxes. */
function measureScreen() {
  const vp = document.getElementById('viewport').getBoundingClientRect();
  const box = (name, r) => ({ name, l: r.left, t: r.top, r: r.right, b: r.bottom });
  const items = [];
  document.querySelectorAll('.bmg-label').forEach(n => {
    const t = n.querySelector('.lbl-text');
    if (t && t.textContent.trim()) items.push(box('label “' + t.textContent.trim() + '”', t.getBoundingClientRect()));
  });
  document.querySelectorAll('.bmg-marker').forEach((n, i) => {
    const svg = n.querySelector('.mkr-icon svg') || n;
    items.push(box('marker ' + (i + 1), svg.getBoundingClientRect()));
  });
  const lp = document.getElementById('legendPanel');
  const key = lp && !lp.hidden ? box('the key', lp.getBoundingClientRect()) : null;
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const overlaps = [], outside = [];
  items.forEach((a, i) => {
    items.slice(i + 1).forEach(b => { if (hit(a, b)) overlaps.push(a.name + ' / ' + b.name); });
    if (key && hit(a, key)) overlaps.push(a.name + ' / the key');
  });
  (key ? [...items, key] : items).forEach(a => {
    if (a.l < vp.left || a.r > vp.right || a.t < vp.top || a.b > vp.bottom) outside.push(a.name);
  });
  const captions = [...document.querySelectorAll('#legendPanel input')].filter(i => i.value);
  const clipped = captions.filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.value);
  // AI-318: every drawn line, sampled every 2 px along its length in screen space, is clear of the key
  const lineHits = [], routeYs = [];
  document.querySelectorAll('#lineSvg polyline').forEach(poly => {
    const m = poly.getScreenCTM(), len = poly.getTotalLength();
    for (let d = 0; d <= len; d += 2) {
      const q = poly.getPointAtLength(d), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
      routeYs.push(y);
      if (key && x > key.l - 2 && x < key.r + 2 && y > key.t - 2 && y < key.b + 2) { lineHits.push([Math.round(x), Math.round(y)]); }
    }
  });
  const routeMid = routeYs.length ? (Math.min(...routeYs) + Math.max(...routeYs)) / 2 : null;
  return { items: items.length, shaded: document.querySelectorAll('#regionSvg [fill]').length, captions: captions.length, overlaps, outside, clipped, lineHits: lineHits.slice(0, 3), lines: routeYs.length,
    routeMidFrac: routeMid === null ? null : (routeMid - vp.top) / (vp.bottom - vp.top),
    keyCorner: key ? { right: vp.right - key.r, top: key.t - vp.top, left: key.l - vp.left } : null };
}

/** In the page, before each Print Map: records every fillText with what it needs to be measured afterwards (patched once per page). */
function recordFillText() {
  window.__texts = [];
  window.__printed = 0;
  if (window.__recording) return;
  window.__recording = true;
  window.print = () => { window.__printed = (window.__printed || 0) + 1; };
  const real = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
    const m = this.measureText(text);
    const t = this.getTransform();
    window.__texts.push({
      text: String(text), font: this.font, x, y, w: m.width,
      asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent,
      a: t.a, d: t.d, e: t.e, f: t.f, cw: this.canvas.width, ch: this.canvas.height,
    });
    return real.call(this, text, x, y, ...rest);
  };
}

const server = await serve(PORT);
const browser = await launch();
console.log('Blank Map Generator — historical starters, on a projector and on paper');

for (const [w, h] of SIZES) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 600);
  for (const [i, name] of Object.entries(HISTORICAL)) {
    await page.click(`#starterRow [data-starter="${i}"]`);
    await page.waitForFunction(() => /Opened|Couldn/.test(document.getElementById('starterStatus').textContent), null, { timeout: 60000 });
    await settle(page, 500);
    ok(/Opened/.test(await page.textContent('#starterStatus')), `${w}×${h} ${name}: built`);
    const sliceCount = await page.evaluate(() => {
      const ws = Object.keys(localStorage).map(k => localStorage.getItem(k)).find(v => /"projects"/.test(v || ''));
      const wsp = ws && JSON.parse(ws);
      const p = wsp && wsp.projects.find(x => x.id === wsp.activeId);
      return p && p.data.slices ? p.data.slices.list.length : 1;
    });
    for (let s = 0; s < sliceCount; s++) {
      const where = `${w}×${h} ${name}${sliceCount > 1 ? ` (slice ${s + 1})` : ''}`;
      if (s > 0) { await page.click('#btnSliceNext'); await settle(page, 400); }
      await page.mouse.move(2, 2);

      const scr = await page.evaluate(measureScreen);
      ok(scr.items > 0 || scr.shaded > 0, `${where}: something placed on the map (${scr.items} labels or markers, ${scr.shaded} shaded regions)`);
      ok(!scr.overlaps.length, `${where}: on screen, no two labels or markers overlap, none under the key: ${JSON.stringify(scr.overlaps)}`);
      ok(!scr.outside.length, `${where}: on screen, everything is inside the map's frame: ${JSON.stringify(scr.outside)}`);
      ok(scr.captions > 0 && !scr.clipped.length, `${where}: every key caption is whole in its box: ${JSON.stringify(scr.clipped)}`);
      ok(!scr.lineHits.length, `${where}: on screen, no drawn line runs under the key: ${JSON.stringify(scr.lineHits)}`);
      if (name === 'Silk Road (route close-up)') {
        ok(scr.lines > 0 && scr.routeMidFrac > 1 / 3 && scr.routeMidFrac < 2 / 3, `${where}: the route's middle is in the middle third of the map, top to bottom (${scr.routeMidFrac && scr.routeMidFrac.toFixed(2)})`);
        ok(scr.keyCorner && scr.keyCorner.right < scr.keyCorner.left && scr.keyCorner.top < 40, `${where}: the key opens in the top-right corner (${JSON.stringify(scr.keyCorner)})`);
      }

      // On paper.
      const placed = await page.evaluate(() => {
        const ws = Object.keys(localStorage).map(k => localStorage.getItem(k)).find(v => /"projects"/.test(v || ''));
        const wsp = JSON.parse(ws);
        const p = wsp.projects.find(x => x.id === wsp.activeId).data;
        const caps = [...Object.values(p.regionLegendText || {}), ...Object.values(p.lineLegendText || {}), ...Object.values(p.legendText || {})].filter(Boolean);
        return { labels: p.labels.map(l => l.text), captions: caps, legendPos: p.legendPos || { x: 12, y: 12 } };
      });
      await page.evaluate(recordFillText);
      await page.click('#btnPrint');
      await page.waitForFunction(() => window.__printed > 0, null, { timeout: 60000 });
      const texts = await page.evaluate(() => window.__texts);
      await page.evaluate(() => document.body.classList.remove('printing-map-export'));
      const dev = t => ({ l: t.a * t.x + t.e, r: t.a * (t.x + t.w) + t.e, t: t.d * (t.y - t.asc) + t.f, b: t.d * (t.y + t.desc) + t.f });
      const labelBoxes = texts.filter(t => /Segoe UI/.test(t.font) && placed.labels.includes(t.text))
        .map(t => { const b = dev(t); const px = 7 * t.a, py = 4 * t.d; return { name: t.text, l: b.l - px, r: b.r + px, t: b.t - py, b: b.b + py, cw: t.cw, ch: t.ch }; });
      ok(labelBoxes.length === placed.labels.length, `${where}: on paper, every label is drawn (${labelBoxes.length} of ${placed.labels.length})`);
      const keyTexts = texts.filter(t => t.font.includes('12px') && placed.captions.includes(t.text));
      ok(keyTexts.length === placed.captions.length, `${where}: on paper, every key caption is drawn (${keyTexts.length} of ${placed.captions.length})`);
      const scale = keyTexts.length ? keyTexts[0].a : 1;
      const keyRows = keyTexts.length;
      const key = { l: placed.legendPos.x * scale, t: placed.legendPos.y * scale, r: (placed.legendPos.x + 176) * scale, b: (placed.legendPos.y + 10 + 16 + keyRows * 24 + 8) * scale };
      const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
      const paperOver = [];
      labelBoxes.forEach((a, k) => {
        labelBoxes.slice(k + 1).forEach(b => { if (hit(a, b)) paperOver.push(a.name + ' / ' + b.name); });
        if (keyRows && hit(a, key)) paperOver.push(a.name + ' / the key');
      });
      ok(!paperOver.length, `${where}: on paper, no two labels overlap, none under the key: ${JSON.stringify(paperOver)}`);
      const off = labelBoxes.filter(b => b.l < 0 || b.t < 0 || b.r > b.cw || b.b > b.ch).map(b => b.name);
      ok(!off.length, `${where}: on paper, every label is inside the picture: ${JSON.stringify(off)}`);
      const anyOff = texts.filter(t => { const b = dev(t); return b.l < 0 || b.t < 0 || b.r > t.cw || b.b > t.ch; }).map(t => t.text);
      ok(!anyOff.length, `${where}: on paper, every text drawn (key, attribution, labels) is inside the picture: ${JSON.stringify(anyOff)}`);
      const spill = keyTexts.filter(t => dev(t).r > key.r - 4 * scale).map(t => `${t.text} (${Math.round(t.w)} px)`);
      ok(!spill.length, `${where}: on paper, every key caption ends inside the key's box: ${JSON.stringify(spill)}`);
    }
  }
  ok(page.__errs.length === 0, `${w}×${h}: no page errors: ${JSON.stringify(page.__errs.slice(0, 3))}`);
  ok(page.__blocked.length === 0, `${w}×${h}: no offsite request: ${JSON.stringify(page.__blocked.slice(0, 3))}`);
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
