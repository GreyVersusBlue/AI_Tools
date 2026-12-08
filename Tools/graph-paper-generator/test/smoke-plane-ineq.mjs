// smoke-plane-ineq.mjs — 012's plane worksheets part 2 (M11, AI-258) in the real page: Inequality, System of
// lines and System of inequalities.
//
//   node Tools/graph-paper-generator/test/smoke-plane-ineq.mjs      (port 9305)
//
// smoke-plane-ineq-core.mjs holds the parser, the generators and every key against exact arithmetic with no
// browser. This suite checks what only the page can:
//   1. Problem type offers the three, and choosing one deals that type's problems for the sheet's range;
//   2. the preview is the renderer's own sheet: the student plane blank, then with the answer key a shaded
//      polygon and a dashed line for "y > 2x − 1", a solid line for "y ≤ …", a system's named intersection;
//      the choice comes back after a reload;
//   3. every text on every sheet measured in the browser with the font it really has (getBBox), at 1280x720,
//      1920x1080 and 1024x768 and at 96 px to the inch: each inside its container and none overlapping
//      another, for 1, 2, 4 and 6 planes, portrait and landscape, student sheet and key; the editor's own text
//      inside the panel; and at 360 px wide the page does not scroll sideways;
//   4. each type prints on one Letter page, portrait and landscape, key on, nothing past the paper;
//   5. axe finds nothing serious on the panel.
// Run it under FONTCONFIG_FILE with only DejaVu too: that is what CI has.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Graph Paper — inequality and system worksheets in the page');

const PORT = 9305, BASE = `http://127.0.0.1:${PORT}`;
const server = await serve(PORT);
const browser = await launch();
const URL = `${BASE}/Tools/012-graph-paper-generator.html`;

function pdfPages(buf) {
  const s = buf.toString('latin1'), re = /(\d+) 0 obj\s*([\s\S]*?)endobj/g;
  let m, pages = 0;
  while ((m = re.exec(s))) if (/\/Type\s*\/Page[^s]/.test(m[2])) pages++;
  return pages;
}

const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
await page.goto(URL, { waitUntil: 'networkidle' });
await settle(page, 300);
async function set(id, value) {
  const tag = await page.$eval('#' + id, e => e.tagName + ':' + (e.type || ''));
  if (tag === 'SELECT:select-one') await page.selectOption('#' + id, String(value));
  else if (tag === 'INPUT:checkbox') { if ((await page.isChecked('#' + id)) !== value) await page.click('#' + id); }
  else await page.fill('#' + id, String(value));
  await settle(page, 80);
}
const problems = () => page.$$eval('.wsProblemInput', els => els.map(e => e.value));

/* ── 1. the problem types ─────────────────────────────────────────────── */
console.log('1. problem types');
await page.click('.mode-tab[data-mode="worksheet"]');
await settle(page, 100);
eq(await page.$$eval('#wsType option', os => os.map(o => [o.value, o.textContent]).slice(5, 8)),
  [['inequality', 'Inequality'], ['system', 'System of lines'], ['system-ineq', 'System of inequalities']], 'Problem type offers the three part 2 worksheets');
await set('wsCopies', '4');
await set('wsType', 'inequality');
let ps = await problems();
ok(ps.length === 4 && ps.every(p => /^(y|x) (<|>|≤|≥) -?\d*x?( [+-] \d+)?$/.test(p)), `Inequality deals four inequalities (${ps.join(' | ')})`);
await set('wsType', 'system');
ps = await problems();
ok(ps.every(p => /^y = .+ and y = .+$/.test(p)), `System of lines deals "y = … and y = …" (${ps[0]})`);
await set('wsType', 'system-ineq');
ps = await problems();
ok(ps.every(p => /^y (<|>|≤|≥) .+ and y (<|>|≤|≥) .+$/.test(p)), `System of inequalities deals two inequalities (${ps[0]})`);
await set('wsXMin', -4); await set('wsXMax', 4); await set('wsYMin', -4); await set('wsYMax', 4);
await set('wsType', 'system');
ps = await problems();
const inSmall = await page.evaluate((list) => list.every(t => {
  const p = window.GraphPaperRender.parseWorksheetProblem('system', t);
  return p.solution && Math.abs(p.solution.x.n / p.solution.x.d) < 4 && Math.abs(p.solution.y.n / p.solution.y.d) < 4;
}), ps);
ok(inSmall, `and on a −4..4 sheet every solution lies inside it (${ps.join(' | ')})`);
await set('wsXMin', -10); await set('wsXMax', 10); await set('wsYMin', -10); await set('wsYMax', 10);
await page.click('#wsGenerateBtn');
await settle(page, 100);
const before = await problems();
await set('wsType', 'custom');
eq(await problems(), before, 'switching to Custom keeps the problems to edit');
await set('wsType', 'inequality');

/* ── 2. the preview is the renderer's sheet, student and key ──────────── */
console.log('2. preview, key and reload');
await page.fill('.wsProblemInput[data-i="0"]', 'y > 2x − 1');
await page.fill('.wsProblemInput[data-i="1"]', 'y ≤ −x + 3');
await page.fill('.wsProblemInput[data-i="2"]', 'y = 2x - 1 and y = -x + 5');
await page.fill('.wsProblemInput[data-i="3"]', 'y > 2x - 1 and y <= -x + 5');
await settle(page, 100);
const look = async () => page.evaluate(() => {
  const svg = document.querySelector('#previewArea svg');
  return {
    texts: [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, fill: t.getAttribute('fill'), cls: t.getAttribute('class') })),
    shade: svg.querySelectorAll('polygon[fill="#888"][fill-opacity="0.18"]').length,
    dashed: svg.querySelectorAll('line.gpg-boundary[stroke-dasharray]').length,
    solid: svg.querySelectorAll('line.gpg-boundary:not([stroke-dasharray])').length,
    dots: svg.querySelectorAll('circle').length,
    pattern: svg.querySelectorAll('pattern').length,
  };
});
await set('wsShowAnswer', false);
let L = await look();
ok(L.texts.some(x => x.t === '1) Graph: y > 2x - 1') && L.texts.some(x => x.t === 'Shade the solutions.'), 'the student sheet\'s caption, two lines');
ok(L.texts.some(x => x.t === '3) Graph: y = 2x - 1 and y = -x + 5') && L.texts.some(x => x.t === 'Mark and name the solution.'), 'a system\'s caption');
ok(L.texts.some(x => x.t === '4) Graph: y > 2x - 1 and y ≤ -x + 5'), 'a typed "<=" printed "≤"');
eq([L.shade, L.dashed, L.solid, L.dots], [0, 0, 0, 0], 'the student sheet: no shading, no line, no point');
await set('wsShowAnswer', true);
L = await look();
eq([L.shade, L.dashed, L.solid, L.dots, L.pattern], [3, 2, 4, 1, 0], 'the key: three shaded regions (grey, no <pattern>), "y >" lines dashed, "≤" and the system solid, one point');
ok(L.texts.some(x => x.t === '(2, 3)' && x.fill === '#c43a2f'), 'the key names the system\'s solution (2, 3)');
const same = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('gvb-graph-paper:data:' + localStorage.getItem('gvb-graph-paper:current')));
  const r = window.GraphPaperRender.renderWorksheet({
    orientation: s.orientation, copies: s.worksheetCopies, quadrants: s.worksheetQuadrants, xMin: s.worksheetXMin, xMax: s.worksheetXMax,
    yMin: s.worksheetYMin, yMax: s.worksheetYMax, interval: s.worksheetInterval, labelEvery: s.worksheetLabelEvery,
    problems: s.worksheetProblems, problemType: s.worksheetType, showAnswer: s.worksheetShowAnswer, faded: s.faded,
    header: s.headerOn ? { title: s.headerTitle, showName: s.headerShowName, showDate: s.headerShowDate } : null
  });
  const box = document.createElement('div'); box.innerHTML = r.svg;
  return { a: box.innerHTML === document.querySelector('#previewArea').innerHTML, type: s.worksheetType, n: r.plottedCount };
});
ok(same.a, 'the preview is exactly the renderer\'s sheet for the saved settings');
eq([same.type, same.n], ['inequality', 4], 'the saved preset holds worksheetType "inequality", and the key draws four planes');
const saved = await problems();
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
eq(await page.$eval('#wsType', e => e.value), 'inequality', 'after a reload Problem type is still Inequality');
eq(await problems(), saved, 'and the problems are the same');

/* ── 3. every text inside its container, none overlapping ─────────────── */
console.log('3. text inside its container');
// Runs in the page: renders the sheets, puts each into a hidden-free box at its real size, measures.
// hostWidth 'preview': each sheet drawn at the width the page's own preview has at this viewport;
// 'paper': at 96 px to the inch, the size it prints at. Text hints differently at each pixel size.
async function measureSheets(seedCount, hostWidth) {
  return page.evaluate(async ({ seedCount, hostWidth }) => {
    const R = window.GraphPaperRender;
    function mulberry32(seed) {
      let a = seed >>> 0;
      return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const host = document.createElement('div');
    const previewW = document.querySelector('#previewArea').clientWidth;
    host.style.cssText = 'position:absolute;left:0;top:0;';
    document.body.appendChild(host);
    const plane = { quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10, interval: 1, labelEvery: 5 };
    const bad = []; let sheets = 0, texts = 0;
    const E = 0.004; // inches: a hair, for rounding
    const inside = (b, c) => b.x >= c.x - E && b.y >= c.y - E && b.x + b.width <= c.x + c.w + E && b.y + b.height <= c.y + c.h + E;
    const hit = (a, b) => a.x + E < b.x + b.width && b.x + E < a.x + a.width && a.y + E < b.y + b.height && b.y + E < a.y + a.height;
    let seed = 1;
    for (const type of ['inequality', 'system', 'system-ineq']) for (const copies of [1, 2, 4, 6]) for (const orientation of ['portrait', 'landscape']) {
      for (let s = 0; s < seedCount; s++) {
        const rng = mulberry32(seed++ * 104729);
        const probs = Array.from({ length: copies }, () => R.generateProblem(type, plane, rng));
        for (const showAnswer of [false, true]) {
          const r = R.renderWorksheet(Object.assign({ orientation, copies, problems: probs, problemType: type, showAnswer, header: { title: 'Unit 5: Inequalities', showName: true, showDate: true } }, plane));
          host.style.width = (hostWidth === 'paper' ? (orientation === 'portrait' ? 816 : 1056) : previewW) + 'px';
          host.innerHTML = r.svg;
          const svg = host.querySelector('svg');
          const page = orientation === 'portrait' ? { x: 0, y: 0, w: 8.5, h: 11 } : { x: 0, y: 0, w: 11, h: 8.5 };
          const all = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, cls: t.getAttribute('class'), b: t.getBBox() }));
          sheets++; texts += all.length;
          const where = `${type} x${copies} ${orientation} ${showAnswer ? 'key' : 'student'}`;
          all.forEach(x => { if (!inside(x.b, page)) bad.push(`${where}: "${x.t}" is off the paper`); });
          r.cells.forEach((cell, ci) => {
            const band = { x: cell.x, y: cell.y, w: cell.w, h: cell.captionH };
            const F = R.planeFrame(plane, cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
            const grid = { x: F.gridBox.x, y: F.gridBox.y, w: F.gridBox.w, h: F.gridBox.h };
            const cellBox = { x: cell.x, y: cell.y, w: cell.w, h: cell.h };
            const mine = all.filter(x => { const cx = x.b.x + x.b.width / 2, cy = x.b.y + x.b.height / 2; return cx >= cell.x && cx <= cell.x + cell.w && cy >= cell.y && cy <= cell.y + cell.h; });
            mine.forEach(x => {
              const isCaption = (x.b.y + x.b.height / 2) < cell.y + cell.captionH;
              if (isCaption && !inside(x.b, band)) bad.push(`${where} plane ${ci + 1}: caption "${x.t}" leaves its band`);
              if (x.cls === 'gpg-mark' && !inside(x.b, grid)) bad.push(`${where} plane ${ci + 1}: label "${x.t}" leaves its grid — ${probs[ci]}`);
              if (!inside(x.b, cellBox)) bad.push(`${where} plane ${ci + 1}: "${x.t}" leaves its cell`);
            });
            for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
              if (hit(mine[i].b, mine[j].b)) bad.push(`${where} plane ${ci + 1}: "${mine[i].t}" overlaps "${mine[j].t}" — ${probs[ci]}`);
            }
          });
        }
      }
    }
    host.remove();
    return { sheets, texts, bad: bad.slice(0, 12), nBad: bad.length, previewW };
  }, { seedCount, hostWidth });
}
const font = await page.evaluate(() => {
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  return getComputedStyle(document.body).fontFamily ? 'ok' : t;
});
ok(font === 'ok', 'the page has a font to measure with');
for (const [w, h, seeds] of [[1920, 1080, 6], [1280, 720, 2], [1024, 768, 2]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 150);
  const m = await measureSheets(seeds, 'preview');
  m.bad.forEach(b => console.log('    ' + b));
  console.log(`  ${w}x${h}: ${m.sheets} sheets, ${m.texts} texts at ${m.previewW} px`);
  ok(m.nBad === 0, `${w}x${h}: ${m.sheets} sheets, ${m.texts} texts measured at the preview's ${m.previewW} px — every one inside its container, none overlapping (${m.nBad} not)`);
  // the page itself at this size: the preview fits its frame and the editor's own text stays in the panel
  const ui = await page.evaluate(() => {
    const wrap = document.querySelector('.preview-wrap').getBoundingClientRect();
    const svg = document.querySelector('#previewArea svg').getBoundingClientRect();
    const ed = document.querySelector('#panel-worksheet');
    const out = [];
    const er = ed.getBoundingClientRect();
    ed.querySelectorAll('label, p, code, option, button').forEach(el => {
      if (el.tagName === 'OPTION') return;
      const r = el.getBoundingClientRect();
      if (r.width && (r.left < er.left - 0.5 || r.right > er.right + 0.5)) out.push(el.textContent.trim().slice(0, 40));
    });
    return { fits: svg.left >= wrap.left - 0.5 && svg.right <= wrap.right + 0.5, out, docW: document.documentElement.scrollWidth, vw: innerWidth };
  });
  ok(ui.fits, `${w}x${h}: the preview sheet sits inside its frame`);
  eq(ui.out, [], `${w}x${h}: every label, hint and button of the worksheet panel stays inside the panel`);
  ok(ui.docW <= ui.vw, `${w}x${h}: the page does not scroll sideways (${ui.docW} of ${ui.vw})`);
}

{
  const m = await measureSheets(3, 'paper');
  m.bad.forEach(b => console.log('    ' + b));
  ok(m.nBad === 0, `on paper (96 px/in): ${m.sheets} sheets, ${m.texts} texts — every one inside its container, none overlapping (${m.nBad} not)`);
}

{
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 150);
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(w.sw <= w.cw, `at 360 px wide the page does not scroll sideways (${w.sw} of ${w.cw})`);
}

/* ── 4. print: one Letter page, key on ────────────────────────────────── */
console.log('4. print');
await page.setViewportSize({ width: 1920, height: 1080 });
await set('headerOn', true); await set('headerTitle', 'Unit 5: Inequalities'); await set('headerShowName', true); await set('headerShowDate', true);
for (const orientation of ['portrait', 'landscape']) {
  await set('orientation', orientation);
  for (const type of ['inequality', 'system', 'system-ineq']) {
    for (const copies of ['4', '6']) {
      await set('wsType', type);
      await set('wsCopies', copies);
      await set('wsShowAnswer', true);
      const tag = `${type} x${copies}, ${orientation}, key`;
      const dims = orientation === 'portrait' ? [816, 1056] : [1056, 816];
      await page.setViewportSize({ width: dims[0], height: dims[1] });
      await page.emulateMedia({ media: 'print' });
      await settle(page, 80);
      const m = await page.evaluate(() => {
        const svg = document.querySelector('#previewArea svg'), r = svg.getBoundingClientRect();
        const marks = svg.querySelectorAll('.gpg-mark').length + svg.querySelectorAll('polygon[fill="#888"]').length;
        const vis = [...document.querySelectorAll('.editor, .toolbar, .app-header')].map(e => getComputedStyle(e).visibility);
        return { right: r.right, bottom: r.bottom, left: r.left, top: r.top, marks, vis, scrollW: document.documentElement.scrollWidth };
      });
      ok(m.left >= -0.5 && m.top >= -0.5 && m.right <= dims[0] + 0.5 && m.bottom <= dims[1] + 0.5 && m.scrollW <= dims[0], `${tag}: the sheet fits the paper (${Math.round(m.right)} x ${Math.round(m.bottom)} of ${dims[0]} x ${dims[1]})`);
      ok(m.marks >= +copies, `${tag}: the key's shading or named points are on the sheet (${m.marks})`);
      ok(m.vis.every(v => v === 'hidden'), `${tag}: the editor stays off the paper`);
      const pdf = await page.pdf({ format: 'Letter', landscape: orientation === 'landscape', printBackground: false, preferCSSPageSize: false });
      eq(pdfPages(pdf), 1, `${tag}: one page`);
      await page.emulateMedia({ media: 'screen' });
      await page.setViewportSize({ width: 1920, height: 1080 });
    }
  }
}

/* ── 5. accessibility ─────────────────────────────────────────────────── */
console.log('5. accessibility');
await set('orientation', 'portrait');
await set('wsType', 'system-ineq');
const found = await a11yScan(page);
eq(found.map(v => `${v.id}: ${v.nodes.join(' | ')}`), [], 'axe finds nothing serious or critical on the worksheet panel');

eq(page.__errs.length, 0, 'no page or console errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
eq(page.__blocked.length, 0, 'nothing left the site: ' + JSON.stringify(page.__blocked.slice(0, 3)));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.slice(0, 40).forEach(f => console.log('  - ' + f)); process.exit(1); }
