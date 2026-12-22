/* global tr, TrigLab -- read inside page.evaluate() */
// smoke-trig-explorer.mjs — the page of 152 Right-Triangle Trig & Unit Circle (wishlist WM03, AI-444), in Chromium.
//
//   node Tools/trig-explorer/test/smoke-trig-explorer.mjs   (npm run test:trig-explorer)
//
// PART (a), THE TRIANGLE AND THE WORKSHEET; PART (b), THE UNIT CIRCLE AND ITS WAVE (below). Every expectation is worked out in this file with Math.*, never read back from the model.
// Pins: a first visit stores nothing; the opening 6-8-10 triangle shows opposite 6, adjacent 8, hypotenuse 10 and sin 6/10 = 3/5 =
// 0.6000; DRAGGING corner A along the bottom (real mouse events) changes the leg AC, and the readouts equal Math.hypot / Math.atan2 for the
// new triangle (a root hypotenuse is printed as a root: "√61"); dragging B changes the leg BC; the keys move a handle one leg at a time (Home
// and End go to the ends); the steppers do the same; the SCALE slider changes the sides (x3 gives 18, 24, 30) and NOT the decimals
// (sin, cos and tan stay put to four places, and the reduced fraction too); choosing angle B swaps opposite and adjacent on the labels
// and sin B is cos A; the labels name the sides in words as well as colour. The share link (?sim=) round-trips the triangle, the tab and the
// worksheet, clamps junk and refuses garbage.
//
// TEXT INSIDE ITS CONTAINER (the Operator's rule): for 28 triangle states (the extreme and the usual shapes, scale 1 and 5, angle A and B)
// at 1280x720, 1024x768 and 1920x1080 every text on the stage is inside the drawing, no two texts overlap, no side of the triangle crosses
// a label, none was dropped by the placer, and at 1280x720 and 1024x768 each is at least 24 px on screen; the readouts are at least 24 px.
// Every worksheet problem of 12 seeds x 12 problems drawn on the stage (and as printed): each text inside its 300 x 200 picture, no overlap,
// no line through a label. 360 px wide: no sideways scroll on either tab. axe finds nothing serious in light and dark.
// Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// WORKSHEET: the stage shows problem 1 of 8; the known side and "x" (or the sides and "θ") are on the picture; Show the answer reveals the
// answer, worked out here with Math.sin/cos/tan/asin/acos/atan from the sheet's own printed numbers; a new seed gives a new sheet and the
// same seed the same one; the kinds switch; Preview pages gives the sheet (6 problems a page) and its key, every key answer equals the one
// worked out here, each printed problem has a drawn triangle, and every line is inside its page in print media.
//
// Port 10594. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10594;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/152-trig-explorer.html`;
const MINUS = '−';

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
  await page.addInitScript(dark => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
  }, !!opts.dark);
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const shape = page => page.evaluate(() => ({ ...window.tr.state.shape }));
const labels = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#svg text[data-label]')].map(t => [t.getAttribute('data-label'), t.textContent])));
const readouts = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#outs [data-sim-readout]')].map(r => [r.getAttribute('data-sim-readout'), r.querySelector('dd').textContent])));
const readoutLabels = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#outs [data-sim-readout]')].map(r => [r.getAttribute('data-sim-readout'), r.querySelector('dt').textContent])));
const toScreen = (page, x, y) => page.evaluate(([x, y]) => { const s = document.getElementById('svg'), p = s.createSVGPoint(); p.x = x; p.y = y; const m = p.matrixTransform(s.getScreenCTM()); return { x: m.x, y: m.y }; }, [x, y]);
const handleAt = (page, id) => page.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);

// ---- independent expectations: written here with Math.* ----
const r4 = x => (Math.round(x * 1e4) / 1e4).toFixed(4);
function rootText(n) { let k = 1, m = n; for (let f = 2; f * f <= m; f++) while (m % (f * f) === 0) { m /= f * f; k *= f; } return m === 1 ? String(k) : (k === 1 ? '' : k) + '√' + m; }
function expectFor(a0, b0, k, ref) {
  const a = a0 * k, b = b0 * k, opp = ref === 'A' ? a : b, adj = ref === 'A' ? b : a, hyp = Math.hypot(a, b);
  const deg = Math.atan2(opp, adj) * 180 / Math.PI;
  return { opp, adj, hypText: rootText(a * a + b * b), sin: r4(opp / hyp), cos: r4(adj / hyp), tan: r4(opp / adj), deg: (Math.round(deg * 10) / 10).toFixed(1) + '°',
    other: (Math.round((90 - deg) * 10) / 10).toFixed(1) + '°' };
}
const decimalOf = s => s.split(' = ').pop();
async function checkReadouts(page, a0, b0, k, ref, label) {
  const e = expectFor(a0, b0, k, ref), ro = await readouts(page);
  eq([decimalOf(ro.sin), decimalOf(ro.cos), decimalOf(ro.tan)], [e.sin, e.cos, e.tan], `${label}: sin, cos, tan decimals`);
  eq(ro.angle.startsWith(e.deg), true, `${label}: the angle reads ${e.deg} (${ro.angle})`);
  eq(ro.angle.includes(e.other), true, `${label}: and the other acute angle ${e.other}`);
  const lab = await labels(page);
  const roleBC = ref === 'A' ? 'opposite' : 'adjacent', roleAC = ref === 'A' ? 'adjacent' : 'opposite';
  eq([lab.BC, lab.AC, lab.AB], [`${roleBC} ${ref === 'A' ? e.opp : e.adj}`, `${roleAC} ${ref === 'A' ? e.adj : e.opp}`, `hypotenuse ${e.hypText}`], `${label}: the three side labels`);
}

// ================= a first visit and the opening triangle =================
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await shape(page), { a: 6, b: 8, scale: 1, ref: 'A' }, 'opens on the 6-8-10 triangle at scale 1, reference angle A');
  await checkReadouts(page, 6, 8, 1, 'A', 'opening triangle');
  const ro = await readouts(page);
  eq([ro.sin, ro.cos, ro.tan], ['6/10 = 3/5 = 0.6000', '8/10 = 4/5 = 0.8000', '6/8 = 3/4 = 0.7500'], 'the ratios read as the sides, reduced, and a decimal');
  eq(await readoutLabels(page), { angle: 'Angle A', sin: 'sin A = opp / hyp', cos: 'cos A = adj / hyp', tan: 'tan A = opp / adj' }, 'the readout names');
  eq(await page.getAttribute('#tab-triangle', 'aria-selected'), 'true', 'the Triangle tab is selected');
  ok(/36\.9/.test(await page.getAttribute('#svg', 'aria-label')), 'the picture\'s name carries the numbers');
  await page.close();
}

// ================= dragging =================
{
  const page = await open();
  const g = await page.evaluate(() => ({ ...window.tr.geom() }));
  // drag A to b = 5 with the real mouse
  const from = await handleAt(page, 'handleA'), to = await toScreen(page, g.C.x + 5 * g.u, g.C.y);
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move((from.x + to.x) / 2, from.y, { steps: 4 }); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
  await settle(page, 80);
  eq(await shape(page), { a: 6, b: 5, scale: 1, ref: 'A' }, 'dragging A along the bottom set the leg AC to 5');
  await checkReadouts(page, 6, 5, 1, 'A', 'after dragging A');
  eq((await labels(page)).AB, 'hypotenuse √61', 'a hypotenuse that is not a whole number is a root');
  eq((await readouts(page)).sin.startsWith('6/√61'), true, 'and so is the ratio');
  // drag B to a = 3
  const fromB = await handleAt(page, 'handleB'), g2 = await page.evaluate(() => ({ ...window.tr.geom() })), toB = await toScreen(page, g2.C.x, g2.C.y - 3 * g2.u);
  await page.mouse.move(fromB.x, fromB.y); await page.mouse.down(); await page.mouse.move(toB.x, (fromB.y + toB.y) / 2, { steps: 4 }); await page.mouse.move(toB.x, toB.y, { steps: 4 }); await page.mouse.up();
  await settle(page, 80);
  eq(await shape(page), { a: 3, b: 5, scale: 1, ref: 'A' }, 'dragging B up the side set the leg BC to 3');
  await checkReadouts(page, 3, 5, 1, 'A', 'after dragging B');
  // dragging beyond the ends stops at 1 and 8
  const fA = await handleAt(page, 'handleA'), farRight = await toScreen(page, 880, g2.C.y);
  await page.mouse.move(fA.x, fA.y); await page.mouse.down(); await page.mouse.move(farRight.x, farRight.y, { steps: 6 }); await page.mouse.up();
  eq((await shape(page)).b, 8, 'dragging A far right stops at 8');
  const fA2 = await handleAt(page, 'handleA'), farLeft = await toScreen(page, 100, g2.C.y);
  await page.mouse.move(fA2.x, fA2.y); await page.mouse.down(); await page.mouse.move(farLeft.x, farLeft.y, { steps: 6 }); await page.mouse.up();
  eq((await shape(page)).b, 1, 'dragging A far left stops at 1');
  eq(await stored(page), {}, 'dragging stores nothing');
  await page.close();
}

// ================= the keys and the steppers =================
{
  const page = await open();
  await page.focus('#handleA'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq((await shape(page)).b, 8, 'Right on corner A from 8 stays at the end, 8');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  eq((await shape(page)).b, 6, 'Left twice makes the leg AC 6');
  await page.keyboard.press('Home'); eq((await shape(page)).b, 1, 'Home on A: the shortest leg');
  await page.keyboard.press('End'); eq((await shape(page)).b, 8, 'End on A: the longest leg');
  await page.focus('#handleB'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  eq((await shape(page)).a, 4, 'Down twice on corner B makes the leg BC 4');
  await page.keyboard.press('ArrowUp'); eq((await shape(page)).a, 5, 'Up makes it 5');
  await checkReadouts(page, 5, 8, 1, 'A', 'after the keys');
  const vt = await page.getAttribute('#handleB', 'aria-valuetext');
  ok(vt && /Leg BC is 5/.test(vt), 'the handle speaks its leg: ' + vt);
  await page.click('[data-sim-control="legBC"] [data-sim-part="plus"]');
  eq((await shape(page)).a, 6, 'the + stepper on leg BC');
  await page.click('[data-sim-control="legAC"] [data-sim-part="minus"]');
  eq((await shape(page)).b, 7, 'the - stepper on leg AC');
  await checkReadouts(page, 6, 7, 1, 'A', 'after the steppers');
  await page.close();
}

// ================= scaling changes the sides, not the ratios =================
{
  const page = await open();
  const before = await readouts(page);
  await page.fill('[data-sim-control="scale"] input', '3');
  await page.dispatchEvent('[data-sim-control="scale"] input', 'input'); await settle(page, 60);
  eq((await shape(page)).scale, 3, 'the scale slider reads 3');
  await checkReadouts(page, 6, 8, 3, 'A', 'scaled by 3');
  const lab = await labels(page);
  eq([lab.BC, lab.AC, lab.AB], ['opposite 18', 'adjacent 24', 'hypotenuse 30'], 'the sides are 18, 24, 30');
  const after = await readouts(page);
  eq([decimalOf(after.sin), decimalOf(after.cos), decimalOf(after.tan)], [decimalOf(before.sin), decimalOf(before.cos), decimalOf(before.tan)], 'sin, cos and tan unchanged (four places)');
  eq(after.sin, '18/30 = 3/5 = 0.6000', 'the fraction shows the scaled sides and the reduced one');
  eq(after.angle, before.angle, 'and the angle is unchanged');
  // every scale, a non-whole hypotenuse
  for (const k of [1, 2, 4, 5]) {
    await page.evaluate(k => window.tr.setShape({ a: 3, b: 3, scale: k }, true), k);
    const e = expectFor(3, 3, k, 'A'), ro = await readouts(page);
    eq([decimalOf(ro.sin), decimalOf(ro.cos), decimalOf(ro.tan)], ['0.7071', '0.7071', '1.0000'], `3-3 triangle at scale ${k}: the same decimals`);
    eq((await labels(page)).AB, 'hypotenuse ' + e.hypText, `3-3 at scale ${k}: the hypotenuse is ${e.hypText}`);
    eq(ro.sin.includes('1/√2'), true, `3-3 at scale ${k}: sin reduces to 1/√2`);
  }
  await page.close();
}

// ================= the other angle swaps opposite and adjacent =================
{
  const page = await open();
  const a = await readouts(page);
  await page.click('[data-sim-control="ref"] input[value="B"]'); await settle(page, 60);
  eq((await shape(page)).ref, 'B', 'choosing angle B');
  await checkReadouts(page, 6, 8, 1, 'B', 'reference angle B');
  eq(await readoutLabels(page), { angle: 'Angle B', sin: 'sin B = opp / hyp', cos: 'cos B = adj / hyp', tan: 'tan B = opp / adj' }, 'the readouts rename to B');
  const b = await readouts(page);
  eq([decimalOf(b.sin), decimalOf(b.cos)], [decimalOf(a.cos), decimalOf(a.sin)], 'sin B is cos A and cos B is sin A');
  eq(r4(1 / (6 / 8)), decimalOf(b.tan), 'tan B is 1 / tan A');
  const lab = await labels(page);
  eq([lab.BC, lab.AC], ['adjacent 6', 'opposite 8'], 'the labels swapped: BC is now adjacent, AC opposite');
  // the sides differ in dash and colour is not the only signal
  const dash = await page.evaluate(() => [...document.querySelectorAll('#svg line.tr-side')].map(l => getComputedStyle(l).strokeDasharray));
  ok(new Set(dash).size === 3, 'the three sides have three different dash patterns: ' + dash.join(' | '));
  await page.close();
}

// ================= layout: text inside its container =================
const layoutOf = page => page.evaluate(() => {
  const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), m0 = svg.getScreenCTM();
  const out = { outside: [], overlap: [], small: [], onLine: [], scale: m0.a };
  const ink = t => {
    const r = t.getBoundingClientRect(), m = t.getScreenCTM(), px = parseFloat(getComputedStyle(t).fontSize) * m.a;
    const base = m.f + parseFloat(t.getAttribute('y')) * m.d;
    return { left: r.left, right: r.right, top: base - 0.75 * px, bottom: base + 0.22 * px, px };
  };
  const vis = [...svg.querySelectorAll('text')].filter(t => t.getBoundingClientRect().width > 0);
  const rects = vis.map(ink);
  vis.forEach((t, i) => {
    const r = rects[i];
    if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.outside.push(t.textContent);
    if (r.px < 23.9) out.small.push(t.textContent + ' ' + r.px.toFixed(1));
  });
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) out.overlap.push(vis[i].textContent + ' / ' + vis[j].textContent);
  }
  /* no side of the triangle through a label: sample every drawn line and arc */
  const geoms = [...svg.querySelectorAll('line.tr-side, line.tr-pl, path.tr-arcline, path.tr-pl, .tr-circ, .tr-axis, .tr-radius, .tr-cosseg, .tr-sinseg, .tr-link, .tr-wave, .tr-wave-rest')].filter(e => e.getBoundingClientRect().width + e.getBoundingClientRect().height > 0);
  geoms.forEach(g => {
    const len = g.getTotalLength(), m = g.getScreenCTM();
    for (let s = 0; s <= 120; s++) {
      const p = g.getPointAtLength(len * s / 120), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f;
      rects.forEach((r, i) => { if (x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1) { const k = vis[i].textContent; if (!out.onLine.includes(k)) out.onLine.push(k); } });
    }
  });
  out.noScroll = document.documentElement.scrollWidth <= document.documentElement.clientWidth;
  out.dropped = window.tr.dropped();
  return out;
});
async function checkTri(page, label, small24) {
  const r = await layoutOf(page);
  eq([r.outside, r.overlap, r.onLine, r.dropped], [[], [], [], []], `${label}: every text inside the drawing, none overlapping, no side through a label, none dropped`);
  if (small24) eq(r.small, [], `${label}: every text on the stage is at least 24 px (scale ${r.scale.toFixed(3)})`);
}
const SHAPES = [[1, 1], [1, 8], [8, 1], [8, 8], [3, 4], [6, 8], [2, 7], [5, 5], [4, 3], [7, 2]];
for (const [w, h, small] of [[1280, 720, true], [1024, 768, true], [1920, 1080, false]]) {
  const page = await open({ width: w, height: h });
  for (const [a, b] of SHAPES) for (const k of [1, 5]) for (const ref of ['A', 'B']) {
    if (k === 5 && !((a === 8 && b === 8) || (a === 1 && b === 8) || (a === 8 && b === 1) || (a === 6 && b === 8))) continue;
    await page.evaluate(([a, b, k, ref]) => window.tr.setShape({ a, b, scale: k, ref }, true), [a, b, k, ref]);
    await checkTri(page, `${w}x${h} shape ${a}-${b} x${k} angle ${ref}`, small);
  }
  if (small) {
    await page.evaluate(() => window.tr.setShape({ a: 6, b: 8, scale: 1, ref: 'A' }, true));
    const ro = await page.evaluate(() => [...document.querySelectorAll('#outs .sim-readout dt, #outs .sim-readout dd')].map(e => parseFloat(getComputedStyle(e).fontSize)));
    ok(ro.length > 0 && ro.every(px => px >= 24), `${w}x${h}: the readouts are at least 24 px (${[...new Set(ro)].join(', ')})`);
  }
  await page.close();
}


// ================= the unit circle and its wave =================
const SPECIAL_EXPECT = [
  [0, '0', '1', '0'], [30, 'π/6', '√3/2', '1/2'], [45, 'π/4', '√2/2', '√2/2'], [60, 'π/3', '1/2', '√3/2'], [90, 'π/2', '0', '1'],
  [120, '2π/3', MINUS + '1/2', '√3/2'], [135, '3π/4', MINUS + '√2/2', '√2/2'], [150, '5π/6', MINUS + '√3/2', '1/2'], [180, 'π', MINUS + '1', '0'],
  [210, '7π/6', MINUS + '√3/2', MINUS + '1/2'], [225, '5π/4', MINUS + '√2/2', MINUS + '√2/2'], [240, '4π/3', MINUS + '1/2', MINUS + '√3/2'],
  [270, '3π/2', '0', MINUS + '1'], [300, '5π/3', '1/2', MINUS + '√3/2'], [315, '7π/4', '√2/2', MINUS + '√2/2'], [330, '11π/6', '√3/2', MINUS + '1/2'],
];   // typed here from the unit circle, independently of tr-core.js
const numOf = t => { const m = /^(−?)(?:(\d+)|√(\d+))(?:\/(\d+))?$/.exec(t); return (m[1] ? -1 : 1) * (m[2] !== undefined ? +m[2] : Math.sqrt(+m[3])) / (m[4] ? +m[4] : 1); };
const cOut = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#cOuts [data-sim-readout]')].map(r => [r.getAttribute('data-sim-readout'), r.querySelector('dd').textContent])));
const waveEnd = page => page.evaluate(() => { const pl = document.querySelector('#svg polyline.tr-wave'); if (!pl) { const c = document.querySelector('#svg circle.tr-wdot'); return [+c.getAttribute('cx'), +c.getAttribute('cy')]; } const pts = pl.getAttribute('points').trim().split(' ').map(p => p.split(',').map(Number)); return pts[pts.length - 1]; });
{
  const page = await open();
  await page.click('#tab-circle'); await settle(page, 150);
  eq(await page.getAttribute('#tab-circle', 'aria-selected'), 'true', 'the Unit circle tab opens');
  eq(await page.evaluate(() => [document.getElementById('triPanel').hidden, document.getElementById('circPanel').hidden]), [true, false], 'only the circle controls show');
  eq(await page.evaluate(() => window.tr.state.circ), { deg: 30, snap: true }, 'opens at 30 degrees, snapping on');
  let o = await cOut(page);
  eq([o.angle, o.cos.split(' ')[0], o.sin.split(' ')[0], o.tan.split(' ')[0]], ['30° = π/6', '√3/2', '1/2', '√3/3'], 'at 30 degrees: exact cos, sin, tan');
  eq((await page.evaluate(() => document.querySelectorAll('#svg circle.tr-dot').length)), 16, 'the 16 special angles are marked on the circle');
  eq(await page.evaluate(() => document.querySelectorAll('#spTable tbody tr').length), 16, 'and listed in the table');
  // the table: each row's text equals the exact values typed in this file
  const rows = await page.evaluate(() => [...document.querySelectorAll('#spTable tbody tr')].map(tr => [tr.children[0].textContent, tr.children[1].textContent, tr.children[2].textContent]));
  eq(rows, SPECIAL_EXPECT.map(e => [e[0] + '°', e[1], `(${e[2]}, ${e[3]})`]), 'the table of 16: degrees, radians and exact (cos, sin)');
  // every special angle, by its table button: the stage and the readouts say the exact values, and the wave ends at the point's height
  for (const [deg, rad, cs, sn] of SPECIAL_EXPECT) {
    await page.click(`#spTable tr[data-deg="${deg}"] button`); await settle(page, 30);
    o = await cOut(page);
    const lab = await labels(page), th = deg * Math.PI / 180;
    eq(lab.coord, `(${cs}, ${sn})`, `${deg}°: the point's label on the stage`);
    eq([o.angle, o.cos.split(' ≈')[0], o.sin.split(' ≈')[0]], [`${deg}° = ${rad}`, cs, sn], `${deg}°: the readouts`);
    ok(Math.abs(numOf(cs) - Math.cos(th)) < 1e-12 && Math.abs(numOf(sn) - Math.sin(th)) < 1e-12, `${deg}°: the exact values equal Math.cos and Math.sin`);
    const [, wy] = await waveEnd(page), g = await page.evaluate(() => window.tr.circ);
    ok(Math.abs(wy - (g.UCY - g.UR * Math.sin(th))) < 0.2, `${deg}°: the wave ends at the point's height (${wy})`);
    const pt = await page.evaluate(() => { const c = document.querySelector('#svg circle.tr-wdot'); return [+c.getAttribute('cx'), +c.getAttribute('cy')]; });
    ok(Math.abs(pt[1] - wy) < 0.2, `${deg}°: and so does the dot on the wave`);
    const sel = await page.evaluate(() => document.querySelectorAll('#svg circle.tr-dot.tr-on').length);
    eq(sel, 1, `${deg}°: one dot is lit`);
    if (deg === 90 || deg === 270) eq(o.tan, 'undefined', `${deg}°: tan is undefined`);
  }
  // 150 degrees: (−√3/2, 1/2), the spec's pin
  await page.click('#spTable tr[data-deg="150"] button'); await settle(page, 30);
  eq((await labels(page)).coord, '(−√3/2, 1/2)', 'at 150° the point reads (−√3/2, 1/2)');
  eq((await cOut(page)).tan, '−√3/3 ≈ −0.5774', 'and tan is −√3/3');
  // dragging the point with the mouse to the 225 degree spot (and a little beside it: it snaps)
  await page.evaluate(() => window.scrollTo(0, 0)); await settle(page, 40);
  const g = await page.evaluate(() => window.tr.circ);
  const hp = await handleAt(page, 'handleP'), tgt = await toScreen(page, g.UCX + g.UR * Math.cos(Math.PI * 1.27), g.UCY - g.UR * Math.sin(Math.PI * 1.27));
  await page.mouse.move(hp.x, hp.y); await page.mouse.down(); await page.mouse.move((hp.x + tgt.x) / 2, (hp.y + tgt.y) / 2 + 10, { steps: 4 }); await page.mouse.move(tgt.x, tgt.y, { steps: 5 }); await page.mouse.up(); await settle(page, 60);
  eq(await page.evaluate(() => window.tr.state.circ), { deg: 225, snap: true }, 'dragging the point to about 228 degrees snaps it to 225');
  eq((await labels(page)).coord, `(${MINUS}√2/2, ${MINUS}√2/2)`, 'and the label reads (−√2/2, −√2/2)');
  // the keys: Right goes to the next special angle (counter-clockwise), Left back; Home, End
  await page.focus('#handleP'); await page.keyboard.press('ArrowRight'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 240, 'Right: 225 to 240');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 210, 'Left twice: 210');
  await page.keyboard.press('Home'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 0, 'Home: 0');
  await page.keyboard.press('ArrowLeft'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 330, 'Left from 0 wraps to 330');
  await page.keyboard.press('End'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 330, 'End: 330');
  await page.keyboard.press('ArrowRight'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 0, 'Right from 330 wraps to 0');
  // the stepper and the slider
  await page.click('[data-sim-control="special"] [data-sim-part="plus"]'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 30, 'the stepper goes to the next special angle');
  // free movement: snapping off, decimals to 4 places worked out here
  await page.uncheck('[data-sim-control="snap"] input'); await settle(page, 40);
  eq(await page.evaluate(() => window.tr.state.circ.snap), false, 'snapping off');
  await page.evaluate(() => window.cPanel.set('deg', 217)); await settle(page, 60);
  o = await cOut(page);
  const t217 = 217 * Math.PI / 180, sgn = x => (x < 0 ? MINUS : '') + Math.abs(Math.round(x * 1e4) / 1e4).toFixed(4);
  eq([o.cos, o.sin, o.tan], [sgn(Math.cos(t217)), sgn(Math.sin(t217)), sgn(Math.tan(t217))], '217°, free: the values are decimals (never printed as exact)');
  ok(!/√/.test(o.cos + o.sin + o.tan), 'with no radicals');
  eq((await labels(page)).coord, `(${sgn(Math.cos(t217))}, ${sgn(Math.sin(t217))})`, 'and the stage says the same');
  await page.keyboard.press('Escape');
  await page.focus('#handleP'); await page.keyboard.press('ArrowRight'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 218, 'free: Right moves one degree');
  await page.keyboard.press('Shift+ArrowRight'); eq((await page.evaluate(() => window.tr.state.circ)).deg, 233, 'free: Shift moves 15');
  // switching snapping back on lands on a special angle
  await page.check('[data-sim-control="snap"] input'); await settle(page, 40);
  ok([210, 225, 240].includes(await page.evaluate(() => window.tr.state.circ.deg)), 'snapping on again moves to the nearest special angle');
  eq(await stored(page), {}, 'the circle stores nothing');
  await page.close();
}
// tab keys: Right moves to the next tab, Home to the first
{
  const page = await open();
  await page.focus('#tab-triangle'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq(await page.evaluate(() => window.tr.state.tab), 'circle', 'Right on the tabs: Unit circle');
  await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => window.tr.state.tab), 'worksheet', 'and the Worksheet');
  await page.keyboard.press('ArrowRight'); eq(await page.evaluate(() => window.tr.state.tab), 'triangle', 'and round to the Triangle');
  await page.keyboard.press('End'); eq(await page.evaluate(() => window.tr.state.tab), 'worksheet', 'End: the last tab');
  await page.close();
}
// text inside its container, every special angle and some free ones, three window sizes
for (const [w, h, small] of [[1280, 720, true], [1024, 768, true], [1920, 1080, false]]) {
  const page = await open({ width: w, height: h });
  await page.click('#tab-circle'); await settle(page, 100);
  for (const [deg] of SPECIAL_EXPECT) { await page.evaluate(d => window.tr.setCirc({ deg: d }, true), deg); await checkTri(page, `${w}x${h} circle ${deg}°`, small); }
  await page.evaluate(() => window.tr.setCirc({ snap: false }, true));
  for (const deg of [1, 17, 89, 91, 179, 181, 217, 269, 271, 359]) { await page.evaluate(d => window.tr.setCirc({ deg: d }, true), deg); await checkTri(page, `${w}x${h} circle free ${deg}°`, small); }
  if (small) {
    const px = await page.evaluate(() => [...document.querySelectorAll('#cOuts .sim-readout dt, #cOuts .sim-readout dd, #spTable td, #spTable tbody button')].map(e => parseFloat(getComputedStyle(e).fontSize)));
    ok(px.length > 0 && px.every(v => v >= 24), `${w}x${h}: the circle's readouts and table cells are at least 24 px (${[...new Set(px)].join(', ')})`);
  }
  await page.close();
}

// ================= share (?sim=) =================
{
  const page = await open();
  await page.evaluate(() => window.tr.setShape({ a: 5, b: 3, scale: 4, ref: 'B' }, true));
  await page.evaluate(() => { window.tr.state.ws.seed = 77; window.tr.state.ws.count = 6; window.tr.state.ws.kind = 'angle'; window.tr.state.ws.index = 3; window.tr.state.ws.showAnswer = true; window.tr.setTab('worksheet', true); });
  const sent = await page.evaluate(() => window.simState.payload());
  const enc = payload => page.evaluate(p => StateLink.encodeState(p), payload);
  const sh = await open({ url: URL_PAGE + '?sim=' + await enc(sent) });
  eq(await sh.evaluate(() => ({ tab: tr.state.tab, shape: tr.state.shape, ws: tr.state.ws })), { tab: 'worksheet', shape: { a: 5, b: 3, scale: 4, ref: 'B' }, ws: { seed: 77, count: 6, kind: 'angle', index: 3, showAnswer: true } }, 'a shared setup round-trips (tab, triangle, sheet)');
  await sh.close();
  await page.evaluate(() => { window.tr.state.tab = 'circle'; window.tr.setCirc({ snap: false }, true); window.tr.setCirc({ deg: 217 }, true); });
  const sentC = await page.evaluate(() => window.simState.payload());
  const shC = await open({ url: URL_PAGE + '?sim=' + await enc(sentC) });
  eq(await shC.evaluate(() => ({ tab: tr.state.tab, circ: tr.state.circ })), { tab: 'circle', circ: { deg: 217, snap: false } }, 'a shared circle round-trips (tab, free angle, snapping off)');
  await shC.close();
  const shS = await open({ url: URL_PAGE + '?sim=' + await enc({ schema: 1, values: { tab: 'circle', deg: 152, snap: true } }) });
  eq(await shS.evaluate(() => tr.state.circ), { deg: 150, snap: true }, 'a snapping link with 152 degrees opens at the special angle 150');
  await shS.close();
  const junk = await open({ url: URL_PAGE + '?sim=' + await enc({ schema: 1, values: { tab: 'nope', a: 999, b: -4, scale: 77, ref: 'Q', seed: 1e9, count: 99, kind: 'x', index: 500, ans: 'yes' } }) });
  eq(await junk.evaluate(() => ({ tab: tr.state.tab, shape: tr.state.shape, ws: tr.state.ws })), { tab: 'triangle', shape: { a: 8, b: 1, scale: 5, ref: 'A' }, ws: { seed: 9999, count: 12, kind: 'mix', index: 12, showAnswer: false } }, 'junk is clamped to the ranges');
  await junk.close();
  const bad = await open({ url: URL_PAGE + '?sim=@@@' });
  eq(await shape(bad), { a: 6, b: 8, scale: 1, ref: 'A' }, 'a garbled link leaves the opening triangle');
  eq(await stored(bad), {}, 'and nothing is stored');
  await bad.close();
  await page.close();
}

// ================= the worksheet tab =================
const DEG = d => d * Math.PI / 180;
const FNV = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
const PAIR = { sin: ['opp', 'hyp'], cos: ['adj', 'hyp'], tan: ['opp', 'adj'] };
function derive(p) {
  if (p.kind === 'side') {
    const den = PAIR[p.fn][1], f = FNV[p.fn](DEG(p.angle));
    return p.known.role === den ? p.known.value * f : p.known.value / f;
  }
  const r = p.sides[0].value / p.sides[1].value;
  return (p.fn === 'sin' ? Math.asin(r) : p.fn === 'cos' ? Math.acos(r) : Math.atan(r)) * 180 / Math.PI;
}
const wsText = page => page.evaluate(() => [...document.querySelectorAll('#svg #prob text')].map(t => t.textContent));
{
  const page = await open();
  await page.click('#tab-worksheet'); await settle(page, 120);
  eq(await page.getAttribute('#tab-worksheet', 'aria-selected'), 'true', 'the Worksheet tab opens');
  eq(await page.evaluate(() => document.getElementById('triPanel').hidden), true, 'the triangle controls are hidden');
  const sh = await page.evaluate(() => window.tr.sheet());
  eq([sh.seed, sh.count, sh.problems.length], [2026, 8, 8], 'sheet 2026 has 8 problems');
  for (let i = 0; i < 8; i++) {
    const p = sh.problems[i];
    if (i > 0) { await page.click('[data-sim-control="index"] [data-sim-part="plus"]'); await settle(page, 30); }
    const texts = await wsText(page), want = derive(p);
    if (p.kind === 'side') {
      ok(texts.includes('x') && texts.includes(String(p.known.value)) && texts.includes(p.angle + '°'), `problem ${i + 1}: the stage shows x, ${p.known.value} and ${p.angle}° (${texts.join(' ')})`);
      eq((await page.evaluate(() => document.querySelector('#wsOuts [data-sim-readout="answer"] dd').textContent)), 'hidden', `problem ${i + 1}: the answer is hidden at first`);
      await page.check('[data-sim-control="showAnswer"] input'); await settle(page, 40);
      eq(await page.evaluate(() => document.querySelector('#wsOuts [data-sim-readout="answer"] dd').textContent), 'x = ' + (Math.round(want * 10) / 10).toFixed(1), `problem ${i + 1}: the answer, worked out here from the printed numbers`);
      await page.uncheck('[data-sim-control="showAnswer"] input');
    } else {
      ok(texts.includes('θ') && p.sides.every(s => texts.includes(String(s.value))), `problem ${i + 1}: the stage shows θ and ${p.sides.map(s => s.value).join(', ')} (${texts.join(' ')})`);
      await page.check('[data-sim-control="showAnswer"] input'); await settle(page, 40);
      eq(await page.evaluate(() => document.querySelector('#wsOuts [data-sim-readout="answer"] dd').textContent), 'θ = ' + Math.round(want) + '°', `problem ${i + 1}: the answer`);
      await page.uncheck('[data-sim-control="showAnswer"] input');
    }
  }
  // a new seed, the same seed, the kinds
  await page.evaluate(() => window.wsPanel.set('seed', 5)); await settle(page, 60);
  const s5 = await page.evaluate(() => window.tr.sheet());
  eq(s5.seed, 5, 'a new sheet number');
  ok(JSON.stringify(s5.problems) !== JSON.stringify(sh.problems), 'gives a different sheet');
  await page.click('#wsCtl [data-sim-part="button"]'); await settle(page, 60);
  eq(await page.evaluate(() => window.tr.state.ws.seed), 6, 'Next sheet moves to the next number');
  await page.click('[data-sim-control="kind"] input[value="angle"]'); await settle(page, 60);
  eq((await page.evaluate(() => window.tr.sheet())).problems.every(p => p.kind === 'angle'), true, 'Find an angle: every problem is an angle problem');
  await page.close();
}

// ---- every worksheet problem's drawing: on the stage and as printed ----
{
  const page = await open();
  const bad = await page.evaluate(() => {
    const out = [];
    const check = (svg, tag) => {
      document.body.appendChild(svg);
      svg.style.width = '600px'; svg.style.position = 'absolute'; svg.style.left = '0'; svg.style.top = '0'; svg.style.color = '#000';
      const vb = svg.viewBox.baseVal, sr = svg.getBoundingClientRect(), sc = sr.width / vb.width;
      const texts = [...svg.querySelectorAll('text')], boxes = texts.map(t => {
        const r = t.getBoundingClientRect(), px = parseFloat(getComputedStyle(t).fontSize) * sc, base = sr.top + parseFloat(t.getAttribute('y')) * sc;
        return { left: r.left, right: r.right, top: base - 0.75 * px, bottom: base + 0.22 * px, name: t.textContent };
      });
      boxes.forEach(b => { if (b.left < sr.left || b.right > sr.right || b.top < sr.top || b.bottom > sr.bottom) out.push(tag + ': "' + b.name + '" outside'); });
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) out.push(tag + ': "' + a.name + '" overlaps "' + b.name + '"');
      }
      svg.querySelectorAll('.tr-pl').forEach(g => {
        const len = g.getTotalLength(), m = g.getScreenCTM();
        for (let s = 0; s <= 100; s++) {
          const p = g.getPointAtLength(len * s / 100), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f;
          boxes.forEach(b => { if (x > b.left + 1 && x < b.right - 1 && y > b.top + 1 && y < b.bottom - 1 && !out.includes(tag + ': a line through "' + b.name + '"')) out.push(tag + ': a line through "' + b.name + '"'); });
        }
      });
      svg.remove();
    };
    for (let seed = 1; seed <= 12; seed++) for (const kind of ['mix', 'side', 'angle']) {
      TrigLab.makeSheet({ seed: seed * 37, count: 12, kind }).problems.forEach(p => check(window.tr.problemSvg(p), 'seed ' + seed * 37 + ' ' + kind + ' problem ' + p.n + ' (' + p.fn + ', ' + (p.angle || p.answer) + ')'));
    }
    return out;
  });
  eq(bad, [], 'every worksheet problem (432 drawings): text inside its picture, no overlap, no line through a label');
  await page.close();
}
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  await page.click('#tab-worksheet'); await settle(page, 120);
  for (const idx of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await page.evaluate(i => { window.tr.state.ws.index = i; window.tr.refresh(); }, idx);
    const r = await layoutOf(page);
    eq([r.outside, r.overlap, r.onLine, r.small], [[], [], [], []], `${w}x${h} worksheet problem ${idx} on the stage: inside, no overlap, no line through a label, text at least 24 px`);
  }
  await page.close();
}

// ================= print =================
async function sheetOf(page, what) {
  await page.selectOption('#printWhat', what);
  await page.click('#preview');
  await page.waitForSelector('#printArea .pk-page', { state: 'attached' });
  await page.waitForSelector('dialog.pk-preview[open]');
  await page.waitForFunction(() => Number(document.querySelector('dialog.pk-preview[open]').getAttribute('data-pk-pages')) > 0, null, { timeout: 15000 });
  const previewPages = Number(await page.getAttribute('dialog.pk-preview[open]', 'data-pk-pages'));
  const out = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      pages: a.querySelectorAll('.pk-page').length, titles: [...a.querySelectorAll('h1')].map(h => h.textContent),
      probs: a.querySelectorAll('.tr-prob').length, svgs: a.querySelectorAll('.tr-prob svg').length,
      asks: [...a.querySelectorAll('.tr-ask')].map(p => p.textContent),
      key: [...a.querySelectorAll('.tr-keyl li')].map(li => [...li.children].map(c => c.textContent)),
      text: a.textContent,
    };
  });
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog.pk-preview[open]', { state: 'detached' });
  out.previewPages = previewPages;
  return out;
}
{
  const page = await open();
  await page.click('#tab-worksheet'); await settle(page, 100);
  const sh = await page.evaluate(() => window.tr.sheet());
  const both = await sheetOf(page, 'all');
  eq([both.pages, both.previewPages, both.probs, both.svgs], [3, 3, 8, 8], 'Worksheet and key: 2 sheet pages (6 and 2 problems) and a key page; the preview agrees; every problem has a drawn triangle');
  eq(both.titles, ['Right-triangle trig: sheet 2026, page 1', 'Right-triangle trig: sheet 2026, page 2', 'Answer key: sheet 2026'], 'the titles name the sheet');
  eq(both.key.map(k => k[0]), sh.problems.map((p, i) => `${i + 1}. ${p.kind === 'side' ? 'x = ' + (Math.round(derive(p) * 10) / 10).toFixed(1) : 'θ = ' + Math.round(derive(p)) + '°'}`), 'the key answers equal the ones worked out here from the printed numbers');
  eq(both.asks, sh.problems.map(p => p.kind === 'side' ? `Find x, the ${{ opp: 'opposite', adj: 'adjacent', hyp: 'hypotenuse' }[p.unknown.role]} side, to one decimal place.` : 'Find θ to the nearest degree.'), 'the wording of each problem');
  ok(/Set your calculator to degrees/.test(both.text), 'the sheet says degrees');
  const so = await sheetOf(page, 'sheet'); eq([so.pages, so.previewPages, so.key.length], [2, 2, 0], 'Worksheet only: 2 pages, no key');
  const ko = await sheetOf(page, 'key'); eq([ko.pages, ko.previewPages, ko.probs], [1, 1, 0], 'Key only: 1 page');
  // 12 problems: two full pages and the key
  await page.evaluate(() => { window.tr.state.ws.count = 12; window.tr.refresh(); });
  const big = await sheetOf(page, 'all'); eq([big.pages, big.probs], [3, 12], '12 problems: 6 a page');
  await page.evaluate(() => { window.tr.state.ws.count = 6; window.tr.refresh(); });
  const six = await sheetOf(page, 'all'); eq([six.pages, six.probs], [2, 6], '6 problems: one sheet page and the key');
  await page.selectOption('#printWhat', 'all'); await page.click('#preview'); await page.waitForSelector('#printArea .pk-page', { state: 'attached' });
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const a = document.getElementById('printArea'), bad = [];
    for (const pg of a.querySelectorAll('.pk-page')) {
      const pr = pg.getBoundingClientRect();
      for (const n of pg.querySelectorAll('p, li, span, h1, svg')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > pr.right + 1 || r.left < pr.left - 1 || r.bottom > pr.bottom + 1)) bad.push(n.tagName + ' ' + n.textContent.slice(0, 30)); }
      if (pg.scrollWidth > pg.clientWidth + 1) bad.push('the page scrolls sideways');
    }
    return bad;
  });
  eq(fit, [], 'every line of the printed sheet is inside its page');
  await page.emulateMedia({ media: 'screen' });
  await page.close();
}

// ================= 360 px, axe =================
for (const tab of ['triangle', 'circle', 'worksheet']) {
  const page = await open({ width: 360, height: 740 });
  await page.evaluate(t => window.tr.setTab(t, true), tab);
  await settle(page, 80);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth }));
  ok(m.sw <= m.iw, `360 px, ${tab}: no sideways scroll (${m.sw} <= ${m.iw})`);
  await page.close();
}
for (const dark of [false, true]) for (const tab of ['triangle', 'circle', 'worksheet']) {
  const page = await open({ dark });
  await page.evaluate(t => window.tr.setTab(t, true), tab);
  await settle(page, 80);
  const v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.nodes.join('|')), [], `axe finds nothing serious (${tab}${dark ? ', dark' : ''})`);
  await page.close();
}

// AI-458: the stage is a .paper-sheet, white in the dark theme too, so the picture's colours must read on white there:
// every colour the picture draws with is at least 4.5 to 1 against the stage's own background, in both themes (the dark
// theme's light blue, orange, violet and green were 1.9 to 2.6 to 1 on it).
for (const dark of [false, true]) {
  const page = await open({ dark });
  const c = await page.evaluate(() => {
    const parse = s => (/rgba?\(([^)]+)\)/.exec(s)[1].split(/[ ,\/]+/).filter(Boolean).slice(0, 3).map(Number));
    const svg = document.getElementById('svg'), probe = document.createElement('span'); document.body.appendChild(probe);
    const cs = getComputedStyle(svg), out = {};
    for (const v of ['--tr-opp', '--tr-adj', '--tr-hyp', '--tr-arc', '--tr-sin', '--tr-cos']) { probe.style.color = cs.getPropertyValue(v).trim(); out[v] = parse(getComputedStyle(probe).color); }
    probe.remove();
    return { bg: parse(getComputedStyle(document.getElementById('stage')).backgroundColor), colours: out };
  });
  const lum = a => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(a[0]) + 0.7152 * f(a[1]) + 0.0722 * f(a[2]); };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const [name, rgb] of Object.entries(c.colours)) ok(ratio(rgb, c.bg) >= 4.5, `${dark ? 'dark' : 'light'}: ${name} ${rgb.join(',')} on the stage ${c.bg.join(',')} is ${ratio(rgb, c.bg).toFixed(2)} to 1, under 4.5`);
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
console.log(`trig-explorer smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
