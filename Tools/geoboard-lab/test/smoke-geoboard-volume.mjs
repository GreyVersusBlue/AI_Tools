// smoke-geoboard-volume.mjs — the Volume tab of 150 Geoboard & Area/Volume Lab (wishlist WM04, part 3; AI-403), in Chromium.
//
//   node Tools/geoboard-lab/test/smoke-geoboard-volume.mjs   (npm run test:geoboard-volume)
//
// Pins: the Volume tab opens (arrow keys cycle Geoboard, Nets, Volume), nothing is stored; the box opens at 3 x 4 x 2 and says 24 on the
// screen (headline, the layer line "2 layers on: 2 x 12 = 24 cubes", the volume line "V = 3 x 4 x 2 = 24 cubic units"); the count is read back
// OFF THE DRAWING (the top faces drawn are l x w, the layers drawn are the layers on) and equals the number shown; Take a layer off / Add a layer /
// Show all layers step the count 24, 12, 24 and the drawing follows (one layer: 12 top faces, 3 + 4 side columns); sizes redraw and a size that is
// not a whole number from 1 to 10 is refused with a reason and no drawing; the hidden-cubes line says how many you can see and that the rest
// count ("You can see 18 of the 24 cubes ... the count is l x w x h, not just the cubes you see"). TEXT INSIDE ITS CONTAINER at 1280x720,
// 1920x1080 and 1024x768 over a sweep of sizes and layers (the three size labels inside the drawing and apart, every formula piece in the panel
// unbroken and inside it, the panel inside the stage), 24 px for the drawing's labels, the headline and the panel; at 1280x720 the whole panel is on
// screen with no scrolling; the round "Aa" button does not cover the "F: fullscreen" hint (Volume and Nets); fullscreen keeps 24 px; 360 px has no
// sideways scroll; axe finds nothing serious in light and dark. PRINT: the count-the-cubes sheet is 2 pages (sheet + key), 1 page each alone, and
// Preview pages is Chromium's PDF page count; six boxes whose counts, read back off the drawings, are the key's; the same sheet number
// prints the same sheet (two page loads), another number another; a cube edge prints at least a quarter inch; the student sheet has no sizes on it; a sheet
// number that is not 0 to 999999 turns Preview and Print off.
//
// Port 10250. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10250;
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
  await page.click('#tabVol');
  await settle(page, 150);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const rule = page => page.textContent('#volRule');
const panel = page => page.$$eval('#volPanel p', ns => ns.map(n => n.textContent));
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
async function setBox(page, l, w, h) {
  await page.fill('#volIn_l', String(l)); await page.fill('#volIn_w', String(w)); await page.fill('#volIn_h', String(h));
  await settle(page, 80);
}
/* what the drawing itself shows: how many faces of each kind, and how many layers */
const drawn = (page, sel = '#volSvg') => page.evaluate(s => {
  const svg = document.querySelector(s), c = { top: 0, left: 0, right: 0 }, layers = new Set();
  for (const f of svg.querySelectorAll('.gl-vface')) { c[f.classList.contains('gl-vtop') ? 'top' : f.classList.contains('gl-vleft') ? 'left' : 'right']++; layers.add(f.getAttribute('data-layer')); }
  return { ...c, layers: layers.size };
}, sel);
/* l, w, s from the faces: top = l*w, left = l*s, right = w*s */
function fromFaces(d) { const l = Math.round(Math.sqrt(d.top * d.left / d.right)), w = d.top / l, s = d.left / l; return { l, w, s, count: l * w * s }; }
const countFromRule = t => +/(\d+) cubes?/.exec(t)[1];

/* ---------- the tab ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$$eval('[role="tab"]', ts => ts.map(t => [t.textContent, t.getAttribute('aria-selected'), t.disabled])), [['Geoboard', 'false', false], ['Nets', 'false', false], ['Volume', 'true', false]], 'the Volume tab is the open one and none is disabled');
  eq(await page.$$eval('[role="tabpanel"]', ns => ns.map(n => [n.id, n.hidden])), [['panelGeo', true], ['panelNets', true], ['panelVol', false]], 'only the Volume panel shows');
  ok(!/coming soon/i.test(await page.evaluate(() => document.body.innerText)), 'no "coming soon" anywhere');
  await page.focus('#tabVol');
  await page.keyboard.press('ArrowRight');
  eq(await page.$eval('#tabGeo', t => t.getAttribute('aria-selected')), 'true', 'ArrowRight on the last tab wraps to the Geoboard');
  await page.keyboard.press('ArrowLeft');
  eq(await page.$eval('#tabVol', t => t.getAttribute('aria-selected')), 'true', 'ArrowLeft goes back to Volume');
  await page.keyboard.press('ArrowLeft');
  eq(await page.$eval('#tabNets', t => t.getAttribute('aria-selected')), 'true', 'ArrowLeft from Volume opens Nets');
  await page.close();
}

/* ---------- 3 x 4 x 2 counts 24; layers step the count ---------- */
{
  const page = await open();
  eq(await rule(page), 'Box 3 × 4 × 2: 24 cubes (volume 24 cubic units)', '3 × 4 × 2 says 24 in the headline');
  eq(await panel(page), ['Count the layers', 'One layer: l × w = 3 × 4 = 12 cubes', '2 layers on: 2 × 12 = 24 cubes', 'Volume of the whole box', 'V = l × w × h', 'V = 3 × 4 × 2 = 24 cubic units', 'Hidden cubes',
    'You can see 18 of the 24 cubes. The 6 hidden behind them count too: the count is l × w × h, not just the cubes you see.'], 'the stage panel: the layers, the volume formula with the sizes in, the hidden cubes');
  let d = await drawn(page);
  eq([d.top, d.left, d.right, d.layers], [12, 6, 8, 2], 'the drawing has 12 top faces, 6 left, 8 right, in 2 layers');
  eq(fromFaces(d), { l: 3, w: 4, s: 2, count: 24 }, 'and the sizes and the count read back off the drawing are 3 x 4 x 2 = 24');
  eq(await page.$$eval('#volSvg text.gl-vdim', ns => ns.map(n => n.textContent)), ['l = 3', 'w = 4', 'h = 2'], 'the sizes are written on the drawing');
  ok((await page.getAttribute('#volSvg', 'aria-label')).includes('24 cubes'), 'the drawing has a text description with the count');
  eq([await page.isDisabled('#volAdd'), await page.isDisabled('#volSub'), await page.isDisabled('#volAll')], [true, false, true], 'all layers on: Add and Show all are off');
  await page.click('#volSub'); await settle(page, 80);
  eq(await rule(page), 'Box 3 × 4 × 2, 1 of 2 layers on: 12 cubes so far, 24 in all', 'Take a layer off: 12 so far');
  ok((await panel(page)).includes('1 layer on: 1 × 12 = 12 cubes'), 'the layer line says 1 layer on: 1 × 12 = 12 cubes');
  d = await drawn(page);
  eq([d.top, d.left, d.right, d.layers], [12, 3, 4, 1], 'one layer is drawn: 12 top faces, 3 + 4 side columns');
  eq(countFromRule(await rule(page)), fromFaces(d).count, 'the count in the headline is the count read off the drawing');
  ok(await page.$('#volSvg .gl-vghost') !== null, 'the layer still to come is outlined dashed');
  ok((await page.textContent('#volStatus')).startsWith('1 layer on: 12 cubes of 24'), 'the status says so: ' + await page.textContent('#volStatus'));
  eq([await page.isDisabled('#volAdd'), await page.isDisabled('#volSub')], [false, true], 'one layer: Take a layer off is off');
  ok((await panel(page)).some(t => /^You can see all 12 cubes/.test(t)), 'one layer has no hidden cube, and says so');
  await page.click('#volAdd'); await settle(page, 80);
  eq(await rule(page), 'Box 3 × 4 × 2: 24 cubes (volume 24 cubic units)', 'Add a layer: back to 24');
  await page.click('#volSub'); await page.click('#volAll'); await settle(page, 80);
  eq(countFromRule(await rule(page)), 24, 'Show all layers: 24');
  eq(await page.$('#volSvg .gl-vghost'), null, 'with nothing dashed');
  // a tall box stepped from the floor up: 1 layer at a time, 6 cubes each
  await setBox(page, 2, 3, 5);
  const seen = [];
  for (let i = 0; i < 4; i++) { await page.click('#volSub'); await settle(page, 40); seen.push(countFromRule(await rule(page))); }
  eq(seen, [24, 18, 12, 6], '2 × 3 × 5: taking layers off steps 30 → 24, 18, 12, 6');
  for (let n = 2; n <= 5; n++) { await page.click('#volAdd'); await settle(page, 40); const d2 = await drawn(page); eq([countFromRule(await rule(page)), fromFaces(d2).count, d2.layers], [6 * n, 6 * n, n], `adding up to ${n} layers: the count, the count read off the drawing, the layers`); }
  await page.close();
}

/* ---------- sizes, refusals, the hidden line ---------- */
{
  const page = await open();
  await setBox(page, 5, 4, 2);
  eq(await rule(page), 'Box 5 × 4 × 2: 40 cubes (volume 40 cubic units)', '5 × 4 × 2 = 40');
  eq(fromFaces(await drawn(page)).count, 40, 'read off the drawing: 40');
  for (const bad of ['0', '11', '2.5', '', '-3']) {
    await page.fill('#volIn_w', bad); await settle(page, 60);
    ok(/^Check the sizes: The width w must be a whole number from 1 to 10/.test(await rule(page)), `a width of "${bad}" is refused: ${await rule(page)}`);
    eq((await drawn(page)).top, 0, `"${bad}": no drawing`);
    eq(await page.getAttribute('#volIn_w', 'aria-invalid'), 'true', `"${bad}": the box is marked invalid`);
    ok(await page.$eval('#volStatus', n => n.classList.contains('err') && n.textContent.length > 10), `"${bad}": the status says why`);
    eq([await page.isDisabled('#volAdd'), await page.isDisabled('#volSub'), await page.isDisabled('#volAll')], [true, true, true], `"${bad}": the layer buttons are off`);
  }
  await page.fill('#volIn_w', '3'); await settle(page, 60);
  eq(await rule(page), 'Box 5 × 3 × 2: 30 cubes (volume 30 cubic units)', 'a good width brings the box back');
  eq(await page.getAttribute('#volIn_w', 'aria-invalid'), 'false', 'and clears the mark');
  await setBox(page, 1, 1, 1);
  eq(await rule(page), 'Box 1 × 1 × 1: 1 cube (volume 1 cubic unit)', 'one cube is singular');
  ok((await panel(page)).includes('You can see the 1 cube. Every cube counts.'), 'and none is hidden');
  eq((await panel(page)).filter(t => /^V = 1/.test(t)), ['V = 1 × 1 × 1 = 1 cubic unit'], 'V = 1 × 1 × 1 = 1 cubic unit');
  await setBox(page, 2, 2, 2);
  ok((await panel(page)).includes('You can see 7 of the 8 cubes. The 1 hidden behind them counts too: the count is l × w × h, not just the cubes you see.'), 'one hidden cube: "counts"');
  await setBox(page, 3, 4, 3); await page.click('#volSub'); await settle(page, 60);
  ok((await panel(page)).includes('You can see 18 of the 24 cubes. The 6 hidden behind them count too: the count is l × w × layers on, not just the cubes you see.'), 'two of three layers on: the count is l × w × layers on, not l × w × h');
  ok((await page.getAttribute('#volSvg', 'aria-label')).includes('2 layers on, 12 cubes in a layer: 24 cubes so far, 36 in all'), 'and the drawing\'s description: ' + await page.getAttribute('#volSvg', 'aria-label'));
  await setBox(page, 10, 10, 10);
  eq(await rule(page), 'Box 10 × 10 × 10: 1000 cubes (volume 1000 cubic units)', '10 × 10 × 10 = 1000');
  const hid = (await panel(page)).find(t => t.startsWith('You can see'));
  eq(hid, 'You can see 271 of the 1000 cubes. The 729 hidden behind them count too: the count is l × w × h, not just the cubes you see.', '10 × 10 × 10: 271 seen, 729 hidden (9 × 9 × 9)');
  eq(fromFaces(await drawn(page)).count, 1000, 'read off the drawing: 1000');
  await page.close();
}

/* ---------- text inside its container, three sizes ---------- */
const layout = page => page.evaluate(() => {
  const out = { outside: [], overlap: [], overflow: [] };
  const svg = document.getElementById('volSvg').getBoundingClientRect();
  const boxes = [...document.querySelectorAll('#volSvg text')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  for (const b of boxes) if (b.r.left < svg.left - 0.5 || b.r.right > svg.right + 0.5 || b.r.top < svg.top - 0.5 || b.r.bottom > svg.bottom + 0.5) out.outside.push(b.t);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, b = boxes[j].r;
    if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlap.push(boxes[i].t + ' / ' + boxes[j].t);
  }
  /* a size label never sits on the cubes */
  const faces = [...document.querySelectorAll('#volSvg .gl-vface')].map(f => f.getBoundingClientRect());
  const fl = Math.min(...faces.map(r => r.left)), fr = Math.max(...faces.map(r => r.right)), ft = Math.min(...faces.map(r => r.top)), fb = Math.max(...faces.map(r => r.bottom));
  if (fr <= fl || fb <= ft) out.overflow.push('no cubes drawn');
  const fp = document.getElementById('volPanel'), stage = document.getElementById('volStage').getBoundingClientRect(), pr = fp.getBoundingClientRect();
  for (const n of fp.querySelectorAll('.nw')) {
    const r = n.getBoundingClientRect();
    if (r.right > pr.right + 0.5 || r.left < pr.left - 0.5) out.overflow.push('outside the panel: ' + n.textContent.slice(0, 30));
    if (n.getClientRects().length > 1) out.overflow.push('a formula piece wraps: ' + n.textContent.slice(0, 30));
  }
  for (const n of fp.querySelectorAll('p')) if (n.scrollWidth > n.clientWidth + 1) out.overflow.push('panel line too wide: ' + n.textContent.slice(0, 30));
  if (pr.right > stage.right + 0.5 || pr.bottom > stage.bottom + 0.5) out.overflow.push('the panel leaves the stage');
  const hr = document.getElementById('volRule').getBoundingClientRect();
  if (hr.right > stage.right + 0.5 || hr.left < stage.left - 0.5) out.overflow.push('the headline leaves the stage');
  for (const n of document.querySelectorAll('#panelVol button, #panelVol label, #panelVol .nhint, #panelVol .status')) {
    if (n.offsetParent === null) continue;
    if (n.scrollWidth > n.clientWidth + 1) out.overflow.push((n.id || n.tagName) + ': ' + n.textContent.slice(0, 40));
  }
  return out;
});
const sizes = page => page.evaluate(() => {
  const svg = document.getElementById('volSvg'), scale = svg.getScreenCTM().a, small = [];
  for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * scale; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
  const css = [...document.querySelectorAll('#volPanel p, #volRule')].map(n => parseFloat(getComputedStyle(n).fontSize)).filter(x => x < 24);
  return { small, css, n: svg.querySelectorAll('text').length };
});
const SWEEP = [[3, 4, 2, 0], [10, 10, 10, 0], [10, 10, 10, 9], [1, 1, 1, 0], [10, 1, 1, 0], [1, 10, 10, 0], [2, 2, 10, 5], [10, 10, 1, 0], [7, 3, 5, 2], [1, 10, 1, 0], [6, 1, 10, 0]];
let sweepTexts = 0;
for (const [W, H] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await open({ width: W, height: H });
  for (const [l, w, h, off] of SWEEP) {
    await setBox(page, l, w, h);
    for (let i = 0; i < off; i++) await page.click('#volSub');
    await settle(page, 60);
    const tag = `${W}x${H} ${l}x${w}x${h} minus ${off} layers`;
    const d = await drawn(page);
    eq(fromFaces(d).count, l * w * (h - off), `${tag}: the count read off the drawing is ${l * w * (h - off)}`);
    const r = await layout(page);
    eq(r.outside, [], `${tag}: the size labels are inside the drawing`);
    eq(r.overlap, [], `${tag}: no two labels overlap`);
    eq(r.overflow, [], `${tag}: the panel, the headline and the buttons fit their boxes`);
    if (W !== 1920) {
      const z = await sizes(page); sweepTexts += z.n;
      eq(z.small, [], `${tag}: the drawing's labels are at least 24 px`);
      eq(z.css, [], `${tag}: the headline and the panel are at least 24 px`);
    }
    if (W === 1280 && !off && l === 3) {
      const m = await page.evaluate(() => { const r = document.getElementById('volPanel').getBoundingClientRect(); return { b: r.bottom, vh: innerHeight, sy: scrollY }; });
      ok(m.sy === 0 && m.b <= m.vh, `at 1280x720 the whole panel is on screen with no scrolling (bottom ${Math.round(m.b)} of ${m.vh})`);
    }
  }
  await page.close();
}
ok(sweepTexts > 60, `the sweep measured ${sweepTexts} labels`);

/* ---------- the round Aa button does not cover the fullscreen hint ---------- */
for (const which of ['vol', 'nets']) {
  const page = await open({ width: 1280, height: 720 });
  if (which === 'nets') { await page.click('#tabNets'); await settle(page, 120); }
  const m = await page.evaluate(w => {
    const hint = document.querySelector(w === 'vol' ? '#volStage .keys' : '#netStage .keys'), r = hint.getBoundingClientRect();
    const hits = [[r.left + 2, r.top + r.height / 2], [(r.left + r.right) / 2, r.top + r.height / 2], [r.right - 2, r.top + r.height / 2]].map(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && hint.contains(e); });
    return { hits, text: hint.textContent, bottom: r.bottom, vh: innerHeight };
  }, which);
  eq(m.hits, [true, true, true], `${which} at 1280x720: nothing covers the "${m.text}" hint (the Aa button is not on it)`);
  await page.close();
}

/* ---------- a phone ---------- */
{
  const page = await open({ width: 360, height: 740 });
  for (const [l, w, h] of [[3, 4, 2], [10, 10, 10], [1, 10, 1]]) {
    await setBox(page, l, w, h);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, box: document.getElementById('volSvg').getBoundingClientRect().width }));
    ok(m.sw <= m.iw, `360 px ${l}x${w}x${h}: no sideways scroll (${m.sw} <= ${m.iw})`);
    ok(m.box > 200, `360 px: the drawing is ${Math.round(m.box)} px wide`);
    const r = await layout(page);
    eq([r.outside, r.overlap, r.overflow], [[], [], []], `360 px ${l}x${w}x${h}: labels inside and apart, panel fits`);
  }
  await page.close();
}

/* ---------- fullscreen ---------- */
{
  const page = await open({ width: 1280, height: 720 });
  await setBox(page, 4, 3, 3);
  await page.click('#volStageBtn');
  await settle(page, 300);
  const m = await page.evaluate(() => {
    const svg = document.getElementById('volSvg'), scale = svg.getScreenCTM().a, small = [];
    for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * scale; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
    const p = document.getElementById('volPanel');
    return { small, full: document.getElementById('volStage').classList.contains('is-fullscreen'), lines: [...p.querySelectorAll('p')].map(n => parseFloat(getComputedStyle(n).fontSize)), right: p.getBoundingClientRect().right, iw: innerWidth };
  });
  ok(m.full, 'Present fullscreen puts the stage on the whole window');
  eq(m.small, [], 'fullscreen at 1280x720: every label on the drawing is at least 24 px');
  ok(m.lines.length > 6 && m.lines.every(f => f >= 24) && m.right <= m.iw, 'and the panel is at 24 px or more and on screen');
  const r = await layout(page);
  eq([r.outside, r.overlap, r.overflow], [[], [], []], 'with the labels inside and apart');
  await page.click('#volAdd').catch(() => {});
  await page.keyboard.press('Escape');
  await page.close();
}

/* ---------- axe ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: axe finds nothing serious on the Volume tab`);
  await page.click('#volSub');
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: and with a layer off`);
  await page.fill('#volIn_h', '0'); await settle(page, 60);
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: and with a size refused`);
  await page.fill('#volIn_h', '2'); await page.fill('#volSeed', '-4'); await settle(page, 60);
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: and with a sheet number refused`);
  await page.close();
}

/* ---------- the sheet number ---------- */
{
  const page = await open();
  const n = Number(await page.inputValue('#volSeed'));
  ok(Number.isInteger(n) && n >= 0 && n <= 999999, `the page opens on a sheet number in range (${n})`);
  eq(await page.textContent('#volSeedNote'), `Sheet ${n}: 6 boxes. The answers are on the key page when you print, not on the screen.`, 'the note under it names the sheet and shows no answers');
  await page.fill('#volSeed', '4242'); await settle(page, 40);
  ok(!/\d+ cubes/.test(await page.textContent('#volSeedNote')) && !/key\)/.test(await page.textContent('#volSeedNote')), 'no count of cubes is on the screen for a sheet number');
  ok(!/\b(16|18|24|27|32|36|40|48|50)\b.*cubes \(the key/.test(await page.evaluate(() => document.getElementById('panelVol').innerText)), 'nor anywhere in the panel');
  await page.click('#volNew'); await settle(page, 40);
  const n2 = Number(await page.inputValue('#volSeed'));
  ok(Number.isInteger(n2) && n2 >= 0 && n2 <= 999999 && (await page.textContent('#volSeedNote')).startsWith('Sheet ' + n2), 'New sheet picks another number and shows it');
  for (const bad of ['-1', '1000000', '2.5', '']) {
    await page.fill('#volSeed', bad); await settle(page, 40);
    eq([await page.isDisabled('#volPreview'), await page.isDisabled('#volPrint'), await page.getAttribute('#volSeed', 'aria-invalid')], [true, true, 'true'], `sheet number "${bad}": Preview and Print are off and the box is marked`);
    ok((await page.textContent('#volSeedNote')).includes('whole number from 0 to 999999'), `sheet number "${bad}": the note says why`);
  }
  await page.fill('#volSeed', '4242'); await settle(page, 40);
  eq([await page.isDisabled('#volPreview'), await page.isDisabled('#volPrint')], [false, false], 'a good number turns them back on');
  await page.close();
}

/* ---------- print ---------- */
async function previewPages(page) {
  await page.click('#volPreview');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await page.waitForFunction(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages')) > 0, null, { timeout: 30000 });
  await settle(page, 100);
  const n = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  await page.click('.pk-preview-print');
  await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
  await settle(page, 100);
  return n;
}
const sheetRead = page => page.evaluate(() => {
  const a = document.getElementById('printArea'), pages = [...a.querySelectorAll('.pk-page')];
  const cells = [...a.querySelectorAll('.gl-vcell')].map(c => {
    const d = { top: 0, left: 0, right: 0 };
    for (const f of c.querySelectorAll('svg polygon')) { const cl = f.getAttribute('class') || ''; if (cl.includes('gl-vtop')) d.top++; else if (cl.includes('gl-vleft')) d.left++; else if (cl.includes('gl-vright')) d.right++; }
    return { d, texts: c.querySelectorAll('svg text').length, ans: c.querySelector('.gl-vans').textContent };
  });
  const key = [...a.querySelectorAll('table tbody tr')].map(tr => [...tr.children].map(c => c.textContent));
  return { pages: pages.length, titles: pages.map(p => p.querySelector('h1').textContent), cells, key, head: [...a.querySelectorAll('table th')].map(c => c.textContent), text: a.innerText, paras: [...a.querySelectorAll('p')].map(p => p.textContent) };
});
for (const [what, want] of [['both', 2], ['sheet', 1], ['key', 1]]) {
  const page = await open();
  await page.fill('#volSeed', '4242'); await page.selectOption('#volPrintWhat', what); await settle(page, 60);
  const n = await previewPages(page);
  eq(n, want, `${what}: Preview pages is ${want}`);
  await page.emulateMedia({ media: null });
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), n, `${what}: the preview's page count is Chromium's PDF page count`);
  const r = await sheetRead(page);
  eq(r.pages, want, `${what}: ${want} .pk-page sections`);
  if (what !== 'key') {
    eq(r.cells.length, 6, `${what}: six boxes on the sheet`);
    ok(r.cells.every(c => c.texts === 0), `${what}: the student sheet has no sizes written on any box`);
    ok(r.cells.every(c => /^\d+\. Cubes: $/.test(c.ans)), `${what}: each box has a blank for its answer: ${r.cells[0].ans}`);
    ok(r.paras.some(p => /Some cubes are hidden behind the ones you can see, and they count too/.test(p)), `${what}: the sheet says hidden cubes count`);
    ok(r.paras.some(p => p === 'Sheet number 4242: the same number prints the same sheet and the same key.'), `${what}: the sheet number is printed on it`);
  }
  if (what !== 'sheet') {
    eq(r.head, ['Box', 'Length × width × height', 'One layer (l × w)', 'Layers (h)', 'Cubes in all', 'Cubes you can see', 'Hidden cubes'], `${what}: the key's columns`);
    eq(r.key.length, 6, `${what}: six rows in the key`);
    ok(r.paras.some(p => p.includes('whether or not every cube can be seen')) && r.paras.some(p => p.includes('Sheet number 4242')), `${what}: the key says the count is l × w × h whether or not it is seen, and the sheet number`);
    ok(r.key.every(k => { const m = /^(\d+) × (\d+) × (\d+) = (\d+)$/.exec(k[1]); return m && +m[1] * +m[2] * +m[3] === +m[4] && +k[4] === +m[4] && +k[2] === +m[1] * +m[2] && +k[3] === +m[3] && +k[5] + +k[6] === +m[4]; }), `${what}: every key row is consistent (l × w × h = cubes; seen + hidden = all)`);
  }
  if (what === 'both') {
    // the count on each drawing, read off the faces, is the key's
    eq(r.cells.map(c => { const l = Math.round(Math.sqrt(c.d.top * c.d.left / c.d.right)), w = c.d.top / l, h = c.d.left / l; return l * w * h; }), r.key.map(k => +k[4]), 'both: the cubes in each drawn box, worked out from its faces, are the key\'s counts');
  }
  /* in print media: every line inside its page; a cube edge is at least a quarter inch */
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const a = document.getElementById('printArea'), bad = [], edges = [];
    for (const pg of a.querySelectorAll('.pk-page')) {
      const pr = pg.getBoundingClientRect();
      for (const n of pg.querySelectorAll('p, td, th, h1, svg, .gl-vcell')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > pr.right + 1 || r.left < pr.left - 1)) bad.push(n.tagName + ' ' + n.textContent.slice(0, 20)); }
      if (pg.scrollWidth > pg.clientWidth + 1) bad.push('the page scrolls sideways');
      for (const n of pg.querySelectorAll('th .nw')) { if (n.getClientRects().length > 1) bad.push('a header piece is split over lines: ' + n.textContent); if (n.getBoundingClientRect().right > n.closest('th').getBoundingClientRect().right + 1) bad.push('a header piece leaves its cell: ' + n.textContent); }
    }
    for (const svg of a.querySelectorAll('.gl-vcell svg')) {
      const vb = svg.viewBox.baseVal, sc = svg.getBoundingClientRect().width / vb.width;
      for (const f of svg.querySelectorAll('.gl-vtop')) { const p = f.points; edges.push(Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) * sc / 96); break; }
    }
    return { bad, edges };
  });
  eq(fit.bad, [], `${what}: every line of the printed sheet is inside its page`);
  if (what !== 'key') ok(fit.edges.length === 6 && fit.edges.every(x => x >= 0.25 - 0.003), `${what}: a cube edge prints ${fit.edges.map(x => x.toFixed(3)).join(', ')} in (a quarter inch or more)`);
  await page.emulateMedia({ media: 'screen' });
  await page.close();
}
/* the same number, the same sheet, on two separate page loads; another number, another */
{
  const reads = [];
  for (const seed of ['4242', '4242', '777']) {
    const page = await open();
    await page.fill('#volSeed', seed); await settle(page, 40);
    await previewPages(page);
    const r = await sheetRead(page);
    reads.push(JSON.stringify([r.key, r.cells.map(c => c.d)]));
    await page.close();
  }
  eq(reads[0], reads[1], 'the same sheet number prints the same six boxes (drawn faces and key) on a second page load');
  ok(reads[0] !== reads[2], 'another sheet number prints other boxes');
}

eq(problems, [], 'no console errors or page errors');
console.log(`geoboard-volume smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
