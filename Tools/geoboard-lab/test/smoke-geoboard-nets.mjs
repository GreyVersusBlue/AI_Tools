// smoke-geoboard-nets.mjs — the Nets tab of 150 Geoboard & Area/Volume Lab (wishlist WM04, part 2; AI-400), in Chromium.
//
//   node Tools/geoboard-lab/test/smoke-geoboard-nets.mjs   (npm run test:geoboard-nets)
//
// Pins: the Nets tab opens (and the arrow keys move between the tabs), the Geoboard's bands are still there when you come
// back, Volume stays disabled and says "Coming soon"; each of the six solids draws a net whose face labels are the exact areas
// (a 6 by 4 by 5 box: 24 30 20 30 20 24; a cylinder: 9π 30π 9π, never 28.27), and the numbers on the net add up to the total shown in
// the headline and beside the formula (read back off the page, not from the code that drew them); the stage lists the faces,
// "Add the faces" and the formula with the sizes put in; changing a size redraws; a size that is not a whole number from 1 to 20, or a
// slant height too short for the base, is refused with a reason and no net; solid lines are cuts and dashed lines are folds. A length
// mark that finds no free spot (a prism 20 by 1 by 1) is left off the net rather than drawn over another text; the headline has every size.
//
// TEXT INSIDE ITS CONTAINER (the Operator's rule): every solid at its example sizes and at extreme ones, at 1280x720, 1920x1080
// and 1024x768, every text on the net is inside the drawing and no two overlap (measured with getBoundingClientRect), every
// piece of the formula panel is inside it and none is cut over two lines, the panel is inside the stage, and at 1280x720 and
// 1024x768 each label is at least 24 px, as are the headline and the panel; at 1280x720 the whole panel is on screen with no
// scrolling; fullscreen at 1280x720 keeps the 24 px; 360 px has no sideways scroll; axe finds nothing serious in light and dark.
//
// PRINT: Preview pages is one page for every solid and is Chromium's PDF page count; the page holds the net at its stated scale
// (the printed width of a face in inches is its width in units times the unit named on the page), a table with a row for each group
// of faces, the total and the formula, and the key; every line of it is inside the page in print media.
//
// Port 10230. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10230;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/150-geoboard-lab.html`;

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
  await page.addInitScript(([dark]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
  }, [!!opts.dark]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await page.click('#tabNets');
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const rule = page => page.textContent('#netRule');
const labels = page => page.$$eval('#netSvg text.gl-nlabel', ns => ns.map(n => n.textContent));
const marks = page => page.$$eval('#netSvg text.gl-ndim', ns => ns.map(n => n.textContent));
const panel = page => page.$$eval('#netPanel p, #netPanel li', ns => ns.map(n => n.textContent));
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
async function setSizes(page, kind, sizes) {
  await page.selectOption('#netKind', kind);
  for (const [id, v] of Object.entries(sizes)) await page.fill('#netIn_' + id, String(v));
  await settle(page, 80);
}
/* a label read off the page back to a number: "25", "9π", "9√3", "25√3/4" */
function labelValue(t) {
  const m = /^(\d+(?:\.\d+)?)?(π|√\d+)?(?:\/(\d+))?$/.exec(t);
  if (!m) return NaN;
  const n = m[1] === undefined ? 1 : +m[1], sym = m[2] === 'π' ? Math.PI : m[2] ? Math.sqrt(+m[2].slice(1)) : 1;
  return n * sym / (m[3] ? +m[3] : 1);
}
const totalFromRule = t => { const m = /surface area (.*) square units/.exec(t)[1]; return parseFloat(m.includes('≈') ? m.split('≈')[1] : m); };

/* ---------- the tab ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$$eval('[role="tab"]', ts => ts.map(t => [t.textContent, t.getAttribute('aria-selected'), t.disabled])), [['Geoboard', 'false', false], ['Nets', 'true', false], ['Volume', 'false', true]], 'the Nets tab is the open one; Volume is disabled');
  eq(await page.$eval('#tabVol', t => t.title), 'Coming soon', 'Volume says "Coming soon"');
  eq([await page.$eval('#panelNets', n => n.hidden), await page.$eval('#panelGeo', n => n.hidden)], [false, true], 'the Nets panel shows and the Geoboard panel is hidden');
  eq(await page.$$eval('#netKind option', os => os.map(o => o.textContent)), ['Rectangular prism', 'Cube', 'Triangular prism', 'Square pyramid', 'Triangular pyramid', 'Cylinder'], 'the six solids');
  eq(await rule(page), 'Rectangular prism (l = 6, w = 4, h = 5): surface area 148 square units', 'the prism opens at its example sizes');
  await page.focus('#tabNets');
  await page.keyboard.press('ArrowLeft');
  eq(await page.$eval('#tabGeo', t => t.getAttribute('aria-selected')), 'true', 'ArrowLeft on the Nets tab opens the Geoboard');
  await page.keyboard.press('ArrowRight');
  eq(await page.$eval('#tabNets', t => t.getAttribute('aria-selected')), 'true', 'ArrowRight opens Nets again');
  await page.close();
}
/* the bands drawn on the Geoboard are still there after a visit to Nets */
{
  const page = await open();
  await page.click('#tabGeo');
  await page.selectOption('#exampleSel', 'two');
  await settle(page, 60);
  await page.click('#tabNets'); await settle(page, 60);
  await page.click('#tabGeo'); await settle(page, 60);
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 2, 'the Geoboard keeps its two bands across a visit to Nets');
  await page.close();
}

/* ---------- each solid: labels, sums, the panel ---------- */
const KINDS = [
  ['prism', 'Rectangular prism (l = 6, w = 4, h = 5): surface area 148 square units', ['24', '30', '20', '30', '20', '24'], ['l = 6', 'w = 4', 'h = 5'],
    ['top and bottom', '2 × (6 × 4) = 48', 'front and back', '2 × (6 × 5) = 60', 'left and right', '2 × (4 × 5) = 40', 'Add the faces', '24 + 30 + 20 + 30 + 20 + 24 = 148 square units', 'Formula', 'S = 2(lw + lh + wh)', 'S = 2(6 × 4 + 6 × 5 + 4 × 5) = 148']],
  ['cube', 'Cube (s = 5): surface area 150 square units', ['25', '25', '25', '25', '25', '25'], ['s = 5'],
    ['each of the 6 faces', '6 × (5 × 5) = 150', 'Add the faces', '25 + 25 + 25 + 25 + 25 + 25 = 150 square units', 'Formula', 'S = 6s²', 'S = 6 × 5² = 150']],
  ['triprism', 'Triangular prism (a = 3, b = 4, L = 6): surface area 84 square units', ['18', '24', '30', '6', '6'], ['a = 3', 'b = 4', 'c = 5', 'L = 6'],
    ['side a (a rectangle)', '6 × 3 = 18', 'side b (a rectangle)', '6 × 4 = 24', 'side c (the long rectangle)', '6 × 5 = 30', 'the two triangle ends', '2 × (½ × 3 × 4) = 12', 'Add the faces', '18 + 24 + 30 + 6 + 6 = 84 square units', 'Formula', 'S = ab + L(a + b + c)', 'S = 3 × 4 + 6 × (3 + 4 + 5) = 84', 'The long side is c = √(3² + 4²) = 5.']],
  ['sqpyr', 'Square pyramid (s = 6, ℓ = 5): surface area 96 square units', ['36', '15', '15', '15', '15'], ['s = 6', 'ℓ = 5'],
    ['the square base', '6 × 6 = 36', 'the four side faces', '4 × (½ × 6 × 5) = 60', 'Add the faces', '36 + 15 + 15 + 15 + 15 = 96 square units', 'Formula', 'S = s² + 2sℓ', 'S = 6² + 2 × 6 × 5 = 96']],
  ['tripyr', 'Triangular pyramid (s = 6, ℓ = 5): surface area 45 + 9√3 ≈ 60.59 square units', ['9√3', '15', '15', '15'], ['s = 6', 'ℓ = 5'],
    ['the triangle base', '(√3/4) × 6² = 9√3 ≈ 15.59', 'the three side faces', '3 × (½ × 6 × 5) = 45', 'Add the faces', '9√3 + 15 + 15 + 15 = 45 + 9√3 ≈ 60.59 square units', 'Formula', 'S = (√3/4)s² + 3 × (½sℓ)', 'S = (√3/4) × 6² + 3 × (½ × 6 × 5) = 45 + 9√3 ≈ 60.59']],
  ['cyl', 'Cylinder (r = 3, h = 5): surface area 48π ≈ 150.80 square units', ['9π', '30π', '9π'], ['r = 3', 'h = 5'],
    ['the two circles', '2 × (π × 3²) = 18π ≈ 56.55', 'the curved side (a rectangle)', '2π × 3 × 5 = 30π ≈ 94.25', 'Add the faces', '9π + 30π + 9π = 48π ≈ 150.80 square units', 'Formula', 'S = 2πr² + 2πrh = 2πr(r + h)', 'S = 2π × 3 × (3 + 5) = 48π ≈ 150.80']],
];
{
  const page = await open();
  for (const [kind, head, labs, dims, lines] of KINDS) {
    await page.selectOption('#netKind', kind);
    await settle(page, 80);
    eq(await rule(page), head, `${kind}: the headline`);
    eq(await labels(page), labs, `${kind}: each face is labelled with its exact area`);
    eq((await marks(page)).sort(), dims.slice().sort(), `${kind}: the sizes are written on the net`);
    const p = await panel(page);
    eq(p.filter(t => t !== 'Faces'), lines.filter(t => t !== 'Faces').concat(kind === 'cyl' ? ['The rectangle is as wide as the distance around a circle (its circumference): 2π × 3 = 6π ≈ 18.85 wide, and 5 tall.'] : []), `${kind}: the panel: faces grouped, the faces added, the formula with the sizes in`);
    // the numbers on the net, read back, add to the total in the headline
    const sum = (await labels(page)).map(labelValue).reduce((a, b) => a + b, 0);
    ok(Math.abs(sum - totalFromRule(head)) < 0.006, `${kind}: the labels on the net (${sum.toFixed(3)}) add up to the total in the headline`);
    ok(!/\d\.\d{2,}[^π√ ]/.test((await labels(page)).join('')) && (await labels(page)).every(t => !/\./.test(t)), `${kind}: no label is a rounded decimal`);
    // the shape: faces and cut / fold lines
    const g = await page.evaluate(() => ({ faces: document.querySelectorAll('#netSvg .gl-nface').length, cuts: document.querySelectorAll('#netSvg .gl-cut').length, folds: document.querySelectorAll('#netSvg .gl-fold').length }));
    const want = { prism: [6, 5], cube: [6, 5], triprism: [5, 4], sqpyr: [5, 4], tripyr: [4, 3], cyl: [3, 0] }[kind];
    eq([g.faces, g.folds / 2], want, `${kind}: ${want[0]} faces and ${want[1]} folds (each fold is drawn once from each face)`);
    if (kind === 'cyl') eq(await page.$$eval('#netSvg circle.gl-nface', ns => ns.length), 2, 'cyl: two circles');
    ok((await page.getAttribute('#netSvg', 'aria-label')).includes('Surface area'), `${kind}: the drawing has a text description`);
  }
  await page.close();
}

/* ---------- changing a size, and refusing a bad one ---------- */
{
  const page = await open();
  await page.fill('#netIn_l', '10'); await settle(page, 60);
  eq(await rule(page), 'Rectangular prism (l = 10, w = 4, h = 5): surface area 220 square units', 'l = 10 redraws: 2(40 + 50 + 20) = 220');
  eq(await labels(page), ['40', '50', '20', '50', '20', '40'], 'with the new areas on the faces');
  await page.fill('#netIn_w', '0'); await settle(page, 60);
  ok(/^Check the sizes: Each size is a whole number from 1 to 20/.test(await rule(page)), 'a width of 0 is refused: ' + (await rule(page)));
  eq(await page.$$eval('#netSvg .gl-nface', ns => ns.length), 0, 'and no net is drawn from it');
  eq(await page.getAttribute('#netIn_w', 'aria-invalid'), 'true', 'the box is marked invalid');
  ok(await page.$eval('#netStatus', n => n.classList.contains('err') && n.textContent.length > 10), 'and the status says why');
  await page.fill('#netIn_w', '2.5'); await settle(page, 60);
  eq(await page.$$eval('#netSvg .gl-nface', ns => ns.length), 0, '2.5 is refused too');
  await page.fill('#netIn_w', '21'); await settle(page, 60);
  eq(await page.$$eval('#netSvg .gl-nface', ns => ns.length), 0, '21 is refused');
  await page.fill('#netIn_w', '3'); await settle(page, 60);
  eq(await rule(page), 'Rectangular prism (l = 10, w = 3, h = 5): surface area 190 square units', 'a good width brings the net back');
  eq(await page.getAttribute('#netIn_w', 'aria-invalid'), 'false', 'and clears the mark');
  await page.selectOption('#netKind', 'sqpyr');
  await page.fill('#netIn_s', '10'); await page.fill('#netIn_sl', '5'); await settle(page, 60);
  ok(/slant height ℓ must be more than half the base edge/.test(await rule(page)), 'a square pyramid with base 10 and slant 5 is refused (the side faces would lie flat)');
  await page.fill('#netIn_sl', '6'); await settle(page, 60);
  eq(await rule(page), 'Square pyramid (s = 10, ℓ = 6): surface area 220 square units', 'slant 6 is allowed: 100 + 2 × 10 × 6 = 220');
  await page.selectOption('#netKind', 'prism');
  eq(await page.inputValue('#netIn_l'), '10', 'the sizes of a solid are remembered when you come back to it');
  await page.click('#netReset');
  eq(await rule(page), 'Rectangular prism (l = 6, w = 4, h = 5): surface area 148 square units', 'Back to the example sizes');
  await page.selectOption('#netKind', 'triprism');
  await setSizes(page, 'triprism', { a: 1, b: 1, L: 2 });
  eq(await rule(page), 'Triangular prism (a = 1, b = 1, L = 2): surface area 5 + 2√2 ≈ 7.83 square units', 'legs 1 and 1: the long side is √2 and the surface 5 + 2√2');
  eq(await labels(page), ['2', '2', '2√2', '0.5', '0.5'], 'with the exact areas on the faces (the two triangles are half a square unit each)');
  eq((await panel(page)).slice(-1), ['The long side is c = √(1² + 1²) = √2 ≈ 1.41.'], 'and the note works out c');
  await page.close();
}

/* ---------- text inside its container, three sizes ---------- */
const layout = page => page.evaluate(() => {
  const out = { outside: [], overlap: [], overflow: [] };
  const svg = document.getElementById('netSvg').getBoundingClientRect();
  const boxes = [...document.querySelectorAll('#netSvg text')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  for (const b of boxes) if (b.r.left < svg.left - 0.5 || b.r.right > svg.right + 0.5 || b.r.top < svg.top - 0.5 || b.r.bottom > svg.bottom + 0.5) out.outside.push(b.t);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, b = boxes[j].r;
    if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlap.push(boxes[i].t + ' / ' + boxes[j].t);
  }
  const fp = document.getElementById('netPanel'), stage = document.getElementById('netStage').getBoundingClientRect(), pr = fp.getBoundingClientRect();
  for (const n of fp.querySelectorAll('.nw')) {
    const r = n.getBoundingClientRect();
    if (r.right > pr.right + 0.5 || r.left < pr.left - 0.5) out.overflow.push('outside the panel: ' + n.textContent.slice(0, 30));
    if (n.getClientRects().length > 1) out.overflow.push('a formula piece wraps: ' + n.textContent.slice(0, 30));
  }
  for (const n of fp.querySelectorAll('p')) if (n.scrollWidth > n.clientWidth + 1) out.overflow.push('panel line too wide: ' + n.textContent.slice(0, 30));
  if (pr.right > stage.right + 0.5 || pr.bottom > stage.bottom + 0.5) out.overflow.push('the panel leaves the stage');
  const hr = document.getElementById('netRule').getBoundingClientRect();
  if (hr.right > stage.right + 0.5 || hr.left < stage.left - 0.5) out.overflow.push('the headline leaves the stage');
  for (const n of document.querySelectorAll('#panelNets button, #panelNets label, #panelNets .nhint, #panelNets .status')) {
    if (n.offsetParent === null) continue;
    if (n.scrollWidth > n.clientWidth + 1) out.overflow.push((n.id || n.tagName) + ': ' + n.textContent.slice(0, 40));
  }
  return out;
});
const sizes = page => page.evaluate(() => {
  const svg = document.getElementById('netSvg'), scale = svg.getScreenCTM().a, small = [];
  for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * scale; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
  const css = [...document.querySelectorAll('#netPanel p:not(.note), #netRule')].map(n => parseFloat(getComputedStyle(n).fontSize)).filter(x => x < 24);
  return { small, css, n: svg.querySelectorAll('text').length };
});
const SWEEP = [
  ['prism', {}], ['prism', { l: 20, w: 1, h: 1 }], ['prism', { l: 1, w: 20, h: 20 }], ['prism', { l: 2, w: 2, h: 20 }],
  ['cube', {}], ['cube', { s: 1 }], ['cube', { s: 20 }],
  ['triprism', {}], ['triprism', { a: 1, b: 1, L: 20 }], ['triprism', { a: 20, b: 20, L: 1 }], ['triprism', { a: 5, b: 12, L: 3 }],
  ['sqpyr', {}], ['sqpyr', { s: 20, sl: 11 }], ['sqpyr', { s: 1, sl: 20 }], ['sqpyr', { s: 4, sl: 3 }],
  ['tripyr', {}], ['tripyr', { s: 20, sl: 12 }], ['tripyr', { s: 1, sl: 20 }], ['tripyr', { s: 5, sl: 4 }],
  ['cyl', {}], ['cyl', { r: 1, h: 20 }], ['cyl', { r: 20, h: 1 }], ['cyl', { r: 10, h: 10 }],
];
let sweepTexts = 0;
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  for (const [kind, sizesObj] of SWEEP) {
    await page.selectOption('#netKind', kind);
    await page.click('#netReset');
    for (const [id, v] of Object.entries(sizesObj)) await page.fill('#netIn_' + id, String(v));
    await settle(page, 50);
    const tag = `${w}x${h} ${kind} ${JSON.stringify(sizesObj)}`;
    ok((await page.$$eval('#netSvg .gl-nface', ns => ns.length)) > 0, `${tag}: a net is drawn`);
    const r = await layout(page);
    eq(r.outside, [], `${tag}: every text on the net is inside the drawing`);
    eq(r.overlap, [], `${tag}: no two texts on the net overlap`);
    eq(r.overflow, [], `${tag}: the panel, the headline and the buttons fit their boxes`);
    if (w !== 1920) {
      const z = await sizes(page); sweepTexts += z.n;
      eq(z.small, [], `${tag}: every text on the net is at least 24 px`);
      eq(z.css, [], `${tag}: the headline and the panel are at least 24 px`);
    }
    if (w === 1280 && !Object.keys(sizesObj).length) {
      const m = await page.evaluate(() => { const r = document.getElementById('netPanel').getBoundingClientRect(); return { b: r.bottom, vh: innerHeight, sy: scrollY }; });
      ok(m.sy === 0 && m.b <= m.vh, `${kind}: at 1280x720 the whole panel is on screen with no scrolling (bottom ${Math.round(m.b)} of ${m.vh})`);
    }
  }
  await page.close();
}
ok(sweepTexts > 300, `the sweep measured ${sweepTexts} texts on nets`);

/* ---------- a phone ---------- */
{
  const page = await open({ width: 360, height: 740 });
  for (const kind of ['prism', 'tripyr', 'cyl']) {
    await page.selectOption('#netKind', kind); await settle(page, 80);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, net: document.getElementById('netSvg').getBoundingClientRect().width }));
    ok(m.sw <= m.iw, `360 px ${kind}: no sideways scroll (${m.sw} <= ${m.iw})`);
    ok(m.net > 200, `360 px ${kind}: the net is ${Math.round(m.net)} px wide`);
    const r = await layout(page);
    eq([r.outside, r.overlap, r.overflow], [[], [], []], `360 px ${kind}: texts inside and apart, panel fits`);
  }
  await page.close();
}

/* ---------- fullscreen ---------- */
{
  const page = await open({ width: 1280, height: 720 });
  await page.selectOption('#netKind', 'sqpyr');
  await page.click('#netStageBtn');
  await settle(page, 300);
  const m = await page.evaluate(() => {
    const svg = document.getElementById('netSvg'), scale = svg.getScreenCTM().a, small = [];
    for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * scale; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
    const p = document.getElementById('netPanel');
    return { small, full: document.getElementById('netStage').classList.contains('is-fullscreen'), lines: [...p.querySelectorAll('p:not(.note)')].map(n => parseFloat(getComputedStyle(n).fontSize)), right: p.getBoundingClientRect().right, iw: innerWidth };
  });
  ok(m.full, 'Present fullscreen puts the net stage on the whole window');
  eq(m.small, [], 'fullscreen at 1280x720: every text on the net is at least 24 px');
  ok(m.lines.length > 4 && m.lines.every(f => f >= 24) && m.right <= m.iw, 'and the panel is at 24 px or more and on screen');
  const r = await layout(page);
  eq([r.outside, r.overlap, r.overflow], [[], [], []], 'with the texts inside and apart');
  await page.keyboard.press('Escape');
  await page.close();
}

/* ---------- axe ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: axe finds nothing serious on the Nets tab`);
  await page.selectOption('#netKind', 'cyl');
  await page.fill('#netIn_r', '0'); await settle(page, 60);
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: and with a size refused`);
  await page.close();
}

/* ---------- print ---------- */
const UNIT = t => /1 unit = 1 inch/.test(t) ? 1 : /3\/4 inch/.test(t) ? 0.75 : /1\/2 inch/.test(t) ? 0.5 : /centimetre/.test(t) ? 0.393701 : /1\/4 inch/.test(t) ? 0.25 : parseFloat(/1 unit = ([\d.]+) inch/.exec(t)[1]);
for (const [kind, sizesObj] of [['prism', {}], ['cube', {}], ['triprism', {}], ['sqpyr', {}], ['tripyr', {}], ['cyl', {}], ['prism', { l: 20, w: 12, h: 9 }], ['cyl', { r: 12, h: 20 }]]) {
  const page = await open();
  await page.selectOption('#netKind', kind);
  for (const [id, v] of Object.entries(sizesObj)) await page.fill('#netIn_' + id, String(v));
  await settle(page, 60);
  const tag = kind + ' ' + JSON.stringify(sizesObj);
  await page.click('#netPreview');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await page.waitForFunction(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages')) > 0, null, { timeout: 30000 });
  await settle(page, 100);
  const n = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  eq(n, 1, `${tag}: Preview pages is 1 page`);
  await page.click('.pk-preview-print');
  await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
  await settle(page, 100);
  await page.emulateMedia({ media: null });
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), n, `${tag}: the preview's page count is Chromium's PDF page count`);
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      pages: a.querySelectorAll('.pk-page').length, title: a.querySelector('h1').textContent, intro: a.querySelector('h1 + p').textContent,
      rows: [...a.querySelectorAll('table tbody tr')].map(tr => [...tr.children].map(c => c.textContent)),
      head: [...a.querySelectorAll('table th')].map(c => c.textContent), paras: [...a.querySelectorAll('p')].map(p => p.textContent),
      labels: [...a.querySelectorAll('svg text.gl-nlabel')].map(t => t.textContent), cut: a.querySelectorAll('svg .gl-cut').length, fold: a.querySelectorAll('svg .gl-fold').length,
    };
  });
  eq(sheet.pages, 1, `${tag}: one .pk-page section`);
  ok(sheet.title.startsWith('Net of a ') && /(Cut along the solid lines. Fold along the dashed lines.|Cut out the rectangle and the two circles; roll the rectangle into a tube and tape a circle on each end.) Printed at 1 unit = /.test(sheet.intro), `${tag}: the page says what it is and how to use it: ${sheet.intro}`);
  eq(sheet.head, ['Faces', 'How many', 'Area of one face', 'Together'], `${tag}: the table's columns`);
  ok(sheet.rows.length >= 2 && sheet.rows[sheet.rows.length - 1][0] === 'Surface area (all the faces added)', `${tag}: a row for each group and a total row (${sheet.rows.length} rows)`);
  ok(sheet.paras.some(t => t.startsWith('Formula: S = ') && /square units\.$/.test(t)), `${tag}: the formula with the sizes in`);
  ok(sheet.paras.some(t => t.startsWith('Key: a solid line is a cut')), `${tag}: the key`);
  ok(sheet.labels.length >= 3 && sheet.labels.every(t => /^[a-z]/.test(t) && / /.test(t)), `${tag}: on paper each face carries its name and its area: ${sheet.labels.slice(0, 3).join(' | ')}`);
  ok(sheet.cut > 0 && (kind === 'cyl' || sheet.fold > 0), `${tag}: cut lines and fold lines are drawn`);
  if (kind === 'prism' && !Object.keys(sizesObj).length) {
    eq(sheet.rows, [['top and bottom', '2', '6 × 4 = 24', '48'], ['front and back', '2', '6 × 5 = 30', '60'], ['left and right', '2', '4 × 5 = 20', '40'], ['Surface area (all the faces added)', '6', '', '148']], `${tag}: the table`);
  }
  if (kind === 'cyl' && !Object.keys(sizesObj).length) {
    eq(sheet.rows, [['the two circles', '2', 'π × 3² = 9π ≈ 28.27', '18π ≈ 56.55'], ['the curved side (a rectangle)', '1', '2π × 3 × 5 = 30π ≈ 94.25', '30π ≈ 94.25'], ['Surface area (all the faces added)', '3', '', '48π ≈ 150.80']], `${tag}: the table, with π exact and a decimal beside it`);
  }
  /* in print media: the net is at the scale it says, and every line is inside the page */
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const a = document.getElementById('printArea'), bad = [];
    for (const pg of a.querySelectorAll('.pk-page')) {
      const pr = pg.getBoundingClientRect();
      for (const n of pg.querySelectorAll('p, td, th, h1, svg')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > pr.right + 1 || r.left < pr.left - 1)) bad.push(n.tagName + ' ' + n.textContent.slice(0, 20)); }
      if (pg.scrollWidth > pg.clientWidth + 1) bad.push('the page scrolls sideways');
    }
    const dims = {};
    for (const f of a.querySelectorAll('svg .gl-nface')) { const r = f.getBoundingClientRect(); dims[f.getAttribute('data-face')] = [r.width / 96, r.height / 96]; }
    return { bad, dims, svgW: a.querySelector('.gl-pnet svg').getBoundingClientRect().width / 96, svgH: a.querySelector('.gl-pnet svg').getBoundingClientRect().height / 96 };
  });
  eq(fit.bad, [], `${tag}: every line of the printed sheet is inside its page`);
  const u = UNIT(sheet.intro), d = await page.evaluate(() => 0);
  void d;
  const lay = { prism: { front: (s) => [s.l, s.h] }, cube: {}, triprism: {}, sqpyr: {}, tripyr: {}, cyl: {} };
  void lay;
  const sz = { prism: { l: 6, w: 4, h: 5, ...sizesObj }, cyl: { r: 3, h: 5, ...sizesObj } };
  if (kind === 'prism') ok(Math.abs(fit.dims.front[0] - sz.prism.l * u) < 0.02 * Math.max(1, sz.prism.l * u) && Math.abs(fit.dims.front[1] - sz.prism.h * u) < 0.02 * Math.max(1, sz.prism.h * u), `${tag}: the front face prints ${fit.dims.front.map(x => x.toFixed(2)).join(' by ')} in, which is ${sz.prism.l} by ${sz.prism.h} units of ${u} in`);
  if (kind === 'cyl') ok(Math.abs(fit.dims.curved[0] - 2 * Math.PI * sz.cyl.r * u) < 0.02 * Math.max(1, 2 * Math.PI * sz.cyl.r * u) && Math.abs(fit.dims.curved[1] - sz.cyl.h * u) < 0.02 * Math.max(1, sz.cyl.h * u), `${tag}: the curved side prints ${fit.dims.curved.map(x => x.toFixed(2)).join(' by ')} in, 2πr by h units of ${u} in`);
  ok(fit.svgW <= 7.5 && fit.svgH <= 5.4, `${tag}: the net's drawing is ${fit.svgW.toFixed(2)} by ${fit.svgH.toFixed(2)} in`);
  if (!Object.keys(sizesObj).length && kind === 'cube') ok(u === 1 || u === 0.75 || u === 0.5 || u === 0.393701 || u === 0.25, 'a cube of 5 prints at one of the named scales');
  await page.emulateMedia({ media: 'screen' });
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
console.log(`geoboard-nets smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
