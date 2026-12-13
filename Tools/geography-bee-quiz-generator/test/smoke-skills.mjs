// smoke-skills.mjs — 062's drawn skill questions as drawn (H10 step 2).
//
//   node Tools/geography-bee-quiz-generator/test/smoke-skills.mjs   (port 9348)
//
// At 1280x720, 1920x1080, 1024x768 and 360px wide, all 28 are put on the card in
// multiple choice with the answer shown, and the drawing is measured: lettering at 24px on
// screen at the three projector sizes, inside the map, clear of other lettering and of the
// dots; no dot under the scale bar's box or the north arrow; the dots where their latitude
// and longitude say and the scale bar as long as its miles; the card on one screen; no
// sideways scroll. Then the printed quiz and its key, the same-version reprint, a map
// first drawn while its tab was hidden, a resize, the team tournament and axe.
// Run it under FONTCONFIG_FILE as well to measure with DejaVu Sans.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9348;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/062-geography-bee-quiz-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const errs = [];

/** What is wrong with one drawing, measured as laid out. */
function measure([item, minPx]) {
  const svg = document.querySelector(item.where);
  const bad = [];
  if (!svg) return ['no drawing'];
  const box = el => el.getBoundingClientRect();
  const frame = box(svg);
  const scale = frame.width / Number(svg.getAttribute('width'));
  const hit = (a, b, slack) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > slack && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > slack;
  const texts = [...svg.querySelectorAll('text')].map(el => ({ el, r: box(el), s: el.textContent }));
  const dots = [...svg.querySelectorAll('.skill-dot')].map(box);
  for (const t of texts) {
    const size = parseFloat(getComputedStyle(t.el).fontSize) * scale;
    if (size < minPx - 0.1) bad.push('"' + t.s + '" is ' + size.toFixed(1) + 'px');
    // A text box is as tall as the font's line, which holds no ink at its very top and bottom.
    const pad = t.r.height * 0.12;
    if (t.r.left < frame.left - 1 || t.r.right > frame.right + 1 || t.r.top + pad < frame.top - 1 || t.r.bottom - pad > frame.bottom + 1) bad.push('"' + t.s + '" leaves the drawing');
    const ink = { left: t.r.left, right: t.r.right, top: t.r.top + pad, bottom: t.r.bottom - pad };
    for (const d of dots) if (hit(ink, d, 1)) bad.push('"' + t.s + '" is over a dot');
    for (const u of texts) if (u.el !== t.el && hit(ink, { left: u.r.left, right: u.r.right, top: u.r.top + u.r.height * 0.12, bottom: u.r.bottom - u.r.height * 0.12 }, 1)) bad.push('"' + t.s + '" is over "' + u.s + '"');
  }
  // The map's own window: a nested <svg>'s box would take in the land clipped off it.
  const inner = svg.querySelector('svg');
  const attr = n => Number(inner.getAttribute(n)) * scale;
  const map = { left: frame.left + attr('x'), top: frame.top + attr('y'), width: attr('width'), height: attr('height') };
  const scene = item.scene, b = scene.bounds;
  const circles = [...svg.querySelectorAll('.skill-dot')];
  scene.dots.forEach((d, i) => {
    const x = map.left + (d.lon - b.west) / (b.east - b.west) * map.width;
    const y = map.top + (b.north - d.lat) / (b.north - b.south) * map.height;
    const c = box(circles[i]);
    if (Math.hypot((c.left + c.right) / 2 - x, (c.top + c.bottom) / 2 - y) > 2) bad.push('dot ' + d.label + ' is not at its place');
  });
  const want = (b.north - b.south) / (b.east - b.west) * scene.aspect;
  if (Math.abs(map.height / map.width - want) > 0.01 * want) bad.push('the map is the wrong shape');
  const bar = svg.querySelector('.scale-bar');
  if ((scene.kind === 'scale') !== !!bar) bad.push('a scale bar where there should be none, or none where there should');
  if (bar) {
    const perDegree = 6371 * 0.621371 * Math.PI / 180 * Math.cos(scene.midLat * Math.PI / 180);
    const expect = scene.barMiles / (perDegree * (b.east - b.west)) * Number(svg.querySelector('svg').getAttribute('width'));
    if (Math.abs(Number(bar.dataset.px) - expect) > 1) bad.push('the bar is ' + bar.dataset.px + 'px, its miles are ' + expect.toFixed(1));
    const label = svg.querySelector('.bar-label');
    if (label.textContent !== scene.barMiles.toLocaleString('en-US') + ' miles') bad.push('the bar says ' + label.textContent);
    const plate = box(label.previousSibling);
    for (const d of dots) if (hit(plate, d, 0)) bad.push('the scale bar box covers a dot');
    const lr = box(label);
    if (lr.left < plate.left || lr.right > plate.right) bad.push('the bar label leaves its box');
  }
  if (scene.grid) {
    const labels = [...svg.querySelectorAll('.grid-label')].map(e => e.textContent);
    for (const d of scene.dots) {
      for (const s of [d.lat === 0 ? '0°' : Math.abs(d.lat) + '°' + (d.lat > 0 ? 'N' : 'S'), d.lon === 0 ? '0°' : Math.abs(d.lon) + '°' + (d.lon > 0 ? 'E' : 'W')]) {
        if (!labels.includes(s)) bad.push('no grid label ' + s);
      }
    }
  }
  return bad;
}

async function open(width, height) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.selectOption('#categoryFilter', 'skills');
  await page.selectOption('#formatSelect', 'mc');
  await page.click('#applyFilterBtn');
  await page.waitForSelector('#displayMap svg');
  return page;
}
const sceneOfAll = page => page.evaluate(() => window.__gbqTestHooks.filteredQuestions().map(i => ({ id: i.id, q: i.q, a: i.a, options: i.options, scene: i.scene })));

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await open(width, height);
  const all = await sceneOfAll(page);
  eq(all.length, 28, `${width}px: the Drawn Map Skills category holds 28`);
  const bad = [];
  for (const item of all) {
    await page.waitForSelector('#displayMap svg');
    await page.click('#revealBtn');
    for (const m of await page.evaluate(measure, [{ ...item, where: '#displayMap svg' }, width >= 900 ? 24 : 11])) bad.push(item.id + ': ' + m);
    const card = await page.evaluate(() => {
      const c = document.querySelector('.display-card').getBoundingClientRect();
      // Only what is drawn: a part that is not rendered (Present view's hidden Leave button, display:none)
      // has a 0x0 box at the page's corner, which is not a part leaving the card.
      const parts = [...document.querySelectorAll('.display-card #displayQ, .display-card .skill-map, .display-card .mc-opt, .display-card #displayA, .display-card button')]
        .filter(e => e.checkVisibility({ visibilityProperty: true }))
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 0 && r.height > 0);
      return {
        height: Math.round(c.height),
        outside: parts.filter(r => r.left < c.left - 1 || r.right > c.right + 1 || r.top < c.top - 1 || r.bottom > c.bottom + 1).length,
        over: parts.some((a, i) => parts.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        shown: [document.getElementById('displayQ').textContent, document.getElementById('displayA').textContent, [...document.querySelectorAll('#displayOptions .mc-opt span:last-child')].map(s => s.textContent)],
      };
    });
    if (width >= 900 && card.height > height) bad.push(item.id + ': the card is ' + card.height + 'px');
    if (card.outside || card.over) bad.push(item.id + ': a part of the card leaves it or covers another');
    if (card.wide > 0) bad.push(item.id + ': the page scrolls sideways by ' + card.wide);
    const [q, a, options] = card.shown;
    if (q !== item.q || !a.endsWith(') ' + item.a) || [...options].sort().join() !== [...item.options].sort().join()) bad.push(item.id + ': the card does not show this question');
    if (item.scene.kind !== 'direction' && options.join() !== item.options.join()) bad.push(item.id + ': the choices are out of order');
    await page.click('#nextBtn');
  }
  eq([bad.length, bad.slice(0, 8)], [0, []], `${width}x${height}: all 28 drawings and cards hold`);
  errs.push(...page.__errs, ...page.__blocked);
  await page.context().close();
}

/* ── paper, hidden tab, resize, tournament ─────────────────────────────── */
const page = await open(1280, 720);
const all = await sceneOfAll(page);
eq(await a11yScan(page).then(v => v.map(x => x.id)), [], 'axe is clean with a drawn question on the card');

const widthOf = () => page.evaluate(() => Number(document.querySelector('#displayMap svg').getAttribute('width')));
const big = await widthOf();
await page.setViewportSize({ width: 1000, height: 700 });
await settle(page, 600);
ok(await widthOf() < big, 'a smaller window draws a smaller map');
await page.setViewportSize({ width: 1280, height: 720 });
await settle(page, 600);

await page.click('.tab-btn[data-stage="bank"]');
await page.click('#bankList button[data-toggle="bi300"]'); // redraws the card while it is hidden
await settle(page, 300);
await page.click('.tab-btn[data-stage="display"]');
await settle(page, 500);
eq(await widthOf() > 400, true, 'a map redrawn while its tab was hidden comes back full size');
eq(await page.textContent('#displayNum'), 'Question 1 of 27', 'a hidden drawn question leaves the rotation');
await page.click('.tab-btn[data-stage="bank"]');
await page.click('#bankList button[data-toggle="bi300"]');
await page.click('.tab-btn[data-stage="display"]');

await page.click('#tourToggleBtn');
await page.click('#tourStartBtn');
await page.click('#revealBtn');
await page.click('#tourRightBtn');
eq(await page.evaluate(() => [window.__gbqTestHooks.tournament().teams[0].score, document.getElementById('displayNum').textContent]), [1, 'Question 2 of 28'], 'the tournament scores a drawn question and moves on');
await page.click('#tourStandingsBtn');
await page.click('#tourNewBtn');

await page.click('.tab-btn[data-stage="sheet"]');
await page.fill('#sheetCount', '28');
for (const format of ['mc', 'short']) {
  await page.selectOption('#formatSelect', format);
  await page.evaluate(() => window.__gbqTestHooks.buildSheet());
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 720, height: 960 }); // Letter, half-inch margins
  const printed = await page.evaluate(() => [...document.querySelectorAll('#sheetProblems .problem')].map(p => ({
    q: p.childNodes[1].textContent,
    drawn: p.querySelectorAll('.skill-map').length,
    outside: [...p.querySelectorAll('.skill-map, .mc-print-opt')].some(e => { const r = e.getBoundingClientRect(), s = p.closest('.sheet-page').getBoundingClientRect(); return r.left < s.left - 1 || r.right > s.right + 1 || r.width === 0; }),
  })));
  eq([printed.length, printed.filter(p => p.drawn !== 1 || p.outside).length], [28, 0], `printed (${format}): 28 problems, each with its map inside the sheet`);
  const bad = [];
  for (let i = 0; i < 28; i++) {
    // The sheet's order is the version's; match each problem to its scene by the dots drawn.
    const found = await page.evaluate(([n, list]) => {
      const svg = document.querySelectorAll('#sheetProblems .skill-map')[n];
      svg.id = 'printed' + n;
      const map = svg.querySelector('svg');
      const w = Number(map.getAttribute('width')), h = Number(map.getAttribute('height'));
      const at = [...svg.querySelectorAll('.skill-dot')].map(c => [Number(c.getAttribute('cx')) - Number(map.getAttribute('x')), Number(c.getAttribute('cy')) - Number(map.getAttribute('y'))]);
      return list.findIndex(it => {
        const b = it.scene.bounds;
        return it.scene.dots.length === at.length && Math.abs(h / w - (b.north - b.south) / (b.east - b.west) * it.scene.aspect) < 0.02 &&
          it.scene.dots.every((d, k) => Math.hypot((d.lon - b.west) / (b.east - b.west) * w - at[k][0], (b.north - d.lat) / (b.north - b.south) * h - at[k][1]) < 1);
      });
    }, [i, all]);
    if (found < 0) { bad.push(i + ': no question has these dots'); continue; }
    if (all[found].q !== printed[i].q) bad.push(all[found].id + ': printed under the wrong words');
    for (const m of await page.evaluate(measure, [{ ...all[found], where: '#printed' + i }, 12.9])) bad.push(all[found].id + ': ' + m);
  }
  eq([bad.length, bad.slice(0, 8)], [0, []], `printed (${format}): every map holds, lettering 13px, under its own question`);
  const key = await page.evaluate(() => [...document.querySelectorAll('#sheetKey li')].map(li => li.textContent));
  eq(key.length, 28, `printed (${format}): the key has 28 lines`);
  const wrong = await page.evaluate(() => [...document.querySelectorAll('#sheetProblems .problem')].filter((p, i) => {
    const line = document.querySelectorAll('#sheetKey li')[i].textContent;
    const opts = [...p.querySelectorAll('.mc-print-opt')].map(o => o.textContent);
    if (!opts.length) return false;
    const m = line.match(/^\d+\. ([A-D]) — (.*)$/);
    return !m || !opts.includes(m[1] + '. ' + m[2]);
  }).length);
  eq(wrong, 0, `printed (${format}): each key line is a choice on its problem`);
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1280, height: 720 });
}
await page.selectOption('#formatSelect', 'mc');
const paper = () => page.evaluate(async () => { await window.__gbqTestHooks.buildSheet(); return document.getElementById('sheetProblems').innerHTML + document.getElementById('sheetKey').innerHTML; });
eq(await paper() === await paper(), true, 'the same quiz version prints the same paper twice');

errs.push(...page.__errs, ...page.__blocked);
eq(errs, [], 'no page errors and nothing left the site');

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
