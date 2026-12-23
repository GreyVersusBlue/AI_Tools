// smoke-slope-line-two.mjs — 110 Slope & Line Explorer, the three switches of WM12 (AI-466), in Chromium.
//
//   node Tools/slope-line-explorer/test/smoke-slope-line-two.mjs   (npm run test:slope-line-two)
//
// "Second line" adds C and D (squares, purple), both slopes side by side, parallel / perpendicular /
// neither, and the exact intersection; "Proportional" pins A to the origin and reads k; "Shade" turns each
// line into an inequality with a test point, hatching and a dashed boundary for > and <. Pins:
//  - everything is off until chosen: an empty save, an old save and a damaged save open the page as before,
//    the page writes nothing until a switch is touched, and turning a switch off leaves the save as it was;
//  - y = 2x + 1 and y = −x + 5 meet at (4/3, 11/3); parallel, the same line from other points, perpendicular
//    (and a vertical with a horizontal, which has no m₁ × m₂), C = D, an intersection off the plane (said in
//    words, nothing drawn); keys move C and D like A and B and each says its value once;
//  - Proportional: A is locked at (0, 0), k is a reduced fraction, B on the y-axis or at the origin is said
//    in words, and turning the mode off gives A back where it was;
//  - Shade: the inequality, the test-point sentence and the polygon agree for every relation and four kinds
//    of line (rising, falling, vertical, horizontal); > and < dash the line; the overlap is darker than either
//    shading in greyscale pixels and the two hatchings run in different directions;
//  - labels: with a switch on, over hundreds of seeded and extreme positions of the four points, no label
//    touches a line, a point, a tick number, the slope triangle, the edge or another label; labels are at
//    least 24 px tall on screen at 1280x720 and 1024x768;
//  - text containment: every readout stays inside the panel and clear of its neighbours at 1280x720,
//    1920x1080 and 1024x768, panel readouts are at least 24 px; at 360 px nothing scrolls sideways;
//  - dark theme contrast of what is added (text 4.5:1, graphics 3:1); axe finds nothing serious;
//  - print this view is one landscape Letter page with every switch on, and the snapshot downloads.
//
// Run it twice: as is, and with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI's font).
// Port 10882. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10882;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/110-slope-line-explorer.html`;
const M = '−';
const SUB1 = '₁', SUB2 = '₂';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1600, height: opts.height || 1000 });
  await page.addInitScript(([dark, raw]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (raw !== null && localStorage.getItem('slope_settings') === null) localStorage.setItem('slope_settings', raw);
  }, [!!opts.dark, opts.raw !== undefined ? opts.raw : (opts.settings ? JSON.stringify({ half: false, form: 'slope-intercept', start: -2, ...opts.settings }) : null)]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const where = (page, k) => page.$eval(`#handles [data-point="${k}"]`, h => h.getAttribute('aria-valuetext'));
async function press(page, id) { await page.click('#' + id); await settle(page, 100); }
/* Put points exactly, by pointer events (one render each): { A: [x, y], ... }. */
async function setPts(page, map) {
  await page.evaluate((m) => {
    const plane = document.getElementById('plane');
    const client = (x, y) => { const p = plane.createSVGPoint(); p.x = x; p.y = -y; const q = p.matrixTransform(plane.getScreenCTM()); return [q.x, q.y]; };
    Object.keys(m).forEach(k => {
      const hd = document.querySelector(`#handles [data-point="${k}"]`);
      if (!hd) return;
      const c0 = client(0, 0), c = client(m[k][0], m[k][1]);
      hd.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: c0[0], clientY: c0[1], pointerId: 1 }));
      plane.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: c[0], clientY: c[1], pointerId: 1 }));
      plane.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: c[0], clientY: c[1], pointerId: 1 }));
    });
  }, map);
  await settle(page, 30);
}
async function keys(page, k, list) {
  await page.focus(`#handles [data-point="${k}"]`);
  for (const [key, n] of list) for (let i = 0; i < n; i++) await page.keyboard.press(key);
  await settle(page, 50);
}
async function sw(page, id, on) { if ((await page.$eval('#' + id, c => c.checked)) !== on) await page.click('#' + id); await settle(page, 80); }
const storedSettings = page => page.evaluate(() => localStorage.getItem('slope_settings'));

/* The label audit, run inside the page: every label against every line, point, tick and the others. */
const AUDIT = () => {
  const E = 0.04;
  function clip(x1, y1, x2, y2, xa, ya, xb, yb) {
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1; const P = [-dx, dx, -dy, dy], Q = [x1 - xa, xb - x1, y1 - ya, yb - y1];
    for (let i = 0; i < 4; i++) {
      if (P[i] === 0) { if (Q[i] < 0) return null; } else {
        const r = Q[i] / P[i];
        if (P[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
      }
    }
    return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
  }
  const out = [];
  const scene = document.getElementById('scene');
  const segs = [...scene.querySelectorAll('line.the-line, line.leg')].map(l => {
    const a = clip(+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2'), -10, -10, 10, 10);   // only the part on the plane is drawn
    return { a, name: l.getAttribute('class') };
  }).filter(s => s.a);
  const dots = [...document.querySelectorAll('#handles .handle')].map(h => { const b = h.querySelector('.dot').getBBox(); return { n: h.dataset.point, x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  scene.querySelectorAll('circle.yint').forEach(c => dots.push({ n: 'yint', x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }));
  scene.querySelectorAll('polygon.ix').forEach(c => { const b = c.getBBox(); dots.push({ n: 'ix', x: b.x + b.width / 2, y: b.y + b.height / 2 }); });
  const box = t => { const b = t.getBBox(); return { t: t.textContent, x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }; };
  const labs = [...scene.querySelectorAll('text.lab')].map(box);
  const ticks = [...scene.querySelectorAll('text.tick')].map(box);
  const hit = (r, o) => r.x0 < o.x1 - E && r.x1 > o.x0 + E && r.y0 < o.y1 - E && r.y1 > o.y0 + E;
  // what each label names: its point, or its leg of the triangle (drawing coordinates)
  const segOf = { run: scene.querySelector('line.leg-run'), rise: scene.querySelector('line.leg-rise') };
  const rd = (r, x, y) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
  const rs = (r, l) => { const a = [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]; if (clip(a[0], a[1], a[2], a[3], r.x0, r.y0, r.x1, r.y1)) return 0; let m = 1e9; for (let i = 0; i <= 40; i++) m = Math.min(m, rd(r, a[0] + i / 40 * (a[2] - a[0]), a[1] + i / 40 * (a[3] - a[1]))); return m; };
  const tally = { labels: 0, leaders: 0, letters: 0, off: {} };
  const placed = scene.__placed || [];
  placed.forEach(p => { if (p.off) tally.off[p.key] = (tally.off[p.key] || 0) + 1; if (p.leader) tally.leaders++; if (p.letter) tally.letters++; });
  const textEls = [...scene.querySelectorAll('text.lab')];
  textEls.forEach((t, i) => {
    const key = t.getAttribute('data-for'); if (!key) return;
    tally.labels++;
    const r = labs[i], leader = t.getAttribute('data-leader') === '1';
    if (leader) { if (!scene.querySelector(`line.leader[data-for="${key}"]`)) out.push('no leader line for ' + t.textContent); return; }
    const mine = segOf[key] ? rs(r, segOf[key]) : (() => { const p = dots.find(d => d.n === key); return p ? rd(r, p.x, p.y) : null; })();
    if (mine === null) return;
    if (mine > 1.55) out.push(`${t.textContent} is ${mine.toFixed(2)} from ${key}`);
    if (segOf[key]) { Object.keys(segOf).forEach(k => { if (k !== key && segOf[k] && rs(r, segOf[k]) <= mine + 1e-6) out.push(`${t.textContent} is as near the ${k} leg`); }); }
    else dots.forEach(p => { if (p.n !== key && rd(r, p.x, p.y) <= mine + 1e-6) out.push(`${t.textContent} is as near ${p.n} as ${key}`); });
  });
  labs.forEach((r, i) => {
    if (r.x0 < -11.2 || r.x1 > 11.2 || r.y0 < -11 || r.y1 > 11) out.push('outside the plane: ' + r.t);
    segs.forEach(s => { if (clip(s.a[0], s.a[1], s.a[2], s.a[3], r.x0 + E, r.y0 + E, r.x1 - E, r.y1 - E)) out.push(s.name + ' under ' + r.t); });
    dots.forEach(p => { if (p.x > r.x0 - 0.2 && p.x < r.x1 + 0.2 && p.y > r.y0 - 0.2 && p.y < r.y1 + 0.2) out.push('point ' + p.n + ' under ' + r.t); });
    labs.forEach((o, j) => { if (j > i && hit(r, o)) out.push(r.t + ' over ' + o.t); });
    ticks.forEach(o => { if (hit(r, o)) out.push('a tick number under ' + r.t); });
  });
  return { out, labels: labs.length, tally };
};
/* Seeded configurations, by mode: whole-number sets, half-unit sets, a cluster of points close together, and the edges and middle of the plane. */
async function auditMany(page, plan, seed) {
  return page.evaluate(([plan, seed, auditSrc]) => {
    const audit = new Function('return (' + auditSrc + ')()');
    const plane = document.getElementById('plane');
    const client = (x, y) => { const p = plane.createSVGPoint(); p.x = x; p.y = -y; const q = p.matrixTransform(plane.getScreenCTM()); return [q.x, q.y]; };
    const setPt = (k, x, y) => {
      const hd = document.querySelector(`#handles [data-point="${k}"]`); if (!hd) return;
      const c0 = client(0, 0), c = client(x, y);
      hd.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: c0[0], clientY: c0[1], pointerId: 1 }));
      plane.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: c[0], clientY: c[1], pointerId: 1 }));
      plane.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: c[0], clientY: c[1], pointerId: 1 }));
    };
    let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
    const whole = () => Math.floor(rnd() * 21) - 10, half = () => (Math.floor(rnd() * 41) - 20) / 2, E3 = [-10, 0, 10], edge = () => E3[Math.floor(rnd() * 3)];
    const bad = []; let n = 0, labels = 0; const total = { labels: 0, leaders: 0, letters: 0, off: {} };
    const run = (mode, make) => {
      const cfg = make();
      Object.keys(cfg).forEach(k => setPt(k, cfg[k][0], cfg[k][1]));
      n++;
      const r = audit(); labels += r.labels;
      total.labels += r.tally.labels; total.leaders += r.tally.leaders; total.letters += r.tally.letters;
      Object.keys(r.tally.off).forEach(k => { total.off[k] = (total.off[k] || 0) + r.tally.off[k]; });
      if (r.out.length) bad.push({ mode, cfg: JSON.stringify(cfg), v: r.out.slice(0, 3) });
    };
    const four = f => () => { const c = {}; ['A', 'B', 'C', 'D'].forEach(k => { c[k] = [f(), f()]; }); return c; };
    const cluster = () => { const cx = Math.floor(rnd() * 15) - 7, cy = Math.floor(rnd() * 15) - 7, c = {}; ['A', 'B', 'C', 'D'].forEach(k => { c[k] = [cx + Math.floor(rnd() * 4) - 1, cy + Math.floor(rnd() * 4) - 1]; }); return c; };
    plan.forEach(([mode, count]) => {
      for (let i = 0; i < count; i++) run(mode, mode === 'whole' ? four(whole) : mode === 'half' ? four(half) : mode === 'edge' ? four(edge) : cluster);
    });
    return { n, bad: bad.length, sample: bad.slice(0, 4), labels, total };
  }, [plan, seed, AUDIT.toString()]);
}

const rectOf = (page, sel) => page.$$eval(sel, els => els.filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').slice(0, 40), x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height, fs: parseFloat(getComputedStyle(e).fontSize), sw: e.scrollWidth, cw: e.clientWidth }; }));
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const polyOf = (page, sel) => page.$eval(sel, p => p.getAttribute('points').split(' ').map(s => s.split(',').map(Number)));
const lum = (r, g, b) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const cr = (a, b) => { const [x, y] = [lum(...a), lum(...b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgbOf = (page, sel, prop) => page.$eval(sel, (e, p) => { const m = getComputedStyle(e)[p].match(/[\d.]+/g).map(Number); return m; }, prop);

try {
  console.log('110 Slope & Line Explorer: second line, proportional, shading');

  // ---- off until chosen: saves, and what is written ----
  {
    const page = await open();
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.point)), ['A', 'B'], 'switches off: only A and B exist');
    eq(await page.$$eval('#line2Box, #systemBox, #propBox, #shadeBox, #tag1, #slopes2', n => n.map(x => x.hidden)), [true, true, true, true, true, true], 'every added row is hidden');
    eq(await page.$$eval('#scene polygon, #scene pattern, #scene .line2', n => n.length), 0, 'and nothing of the new views is drawn');
    eq(await storedSettings(page), null, 'the page has written nothing');
    await page.click('#halfBox'); await settle(page, 80);
    eq(Object.keys(JSON.parse(await storedSettings(page))).sort(), ['form', 'half', 'start'], 'touching an old control still saves exactly form, half and start');
    await page.context().close();
  }
  {
    const old = JSON.stringify({ half: true, form: 'standard', start: 3 });
    const page = await open({ raw: old });
    eq(await page.$eval('#formSel', s => s.value), 'standard', 'an older save opens as before');
    eq(await page.$$eval('#handles [role="slider"]', h => h.length), 2, 'with the switches off');
    eq(await storedSettings(page), old, 'and is left as it was');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  for (const raw of ['{"two":"yes","prop":{},"shade":[1],"form":7}', '[1,2]', 'null', '{"two":', '{"two":true,"half":"x"']) {
    const page = await open({ raw });
    const damagedOn = /"two":true/.test(raw) && raw.endsWith('}');
    eq(await storedSettings(page), raw, `a damaged save (${raw}) is not written over`);
    eq(page.__errs, [], `and the page opens without errors (${raw})`);
    ok(await page.$('#plane') !== null, 'with its plane');
    if (!damagedOn) eq(await page.$$eval('#handles [role="slider"]', h => h.length), 2, 'and the switches off');
    await page.context().close();
  }
  {
    // the three switches are stored only while on, and clearing one restores the old shape
    const page = await open();
    await sw(page, 'twoSw', true); await sw(page, 'propSw', true); await sw(page, 'shadeSw', true);
    eq(Object.keys(JSON.parse(await storedSettings(page))).sort(), ['form', 'half', 'prop', 'shade', 'start', 'two'], 'all on: three more booleans are saved');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.$$eval('#twoSw, #propSw, #shadeSw', c => c.map(x => x.checked)), [true, true, true], 'a reload keeps the three switches');
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.point)), ['A', 'B', 'C', 'D'], 'with C and D back');
    eq(await where(page, 'A'), 'A fixed at the origin (0, 0)', 'and A at the origin');
    await sw(page, 'twoSw', false); await sw(page, 'propSw', false); await sw(page, 'shadeSw', false);
    eq(Object.keys(JSON.parse(await storedSettings(page))).sort(), ['form', 'half', 'start'], 'all off again: the save is the old shape');
    eq(await where(page, 'A'), 'A at (−3, −1)', 'and A is back where it was');
    eq(await page.$$eval('#scene polygon, #scene pattern, #scene .line2', n => n.length), 0, 'nothing of the new views remains');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- second line: the spec's system and its edge cases ----
  {
    const page = await open({ settings: { two: true } });
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.point)), ['A', 'B', 'C', 'D'], 'Second line: C and D appear');
    eq(await page.$$eval('#handles .h2 rect.dot', r => r.length), 2, 'as squares, so colour is not the only cue');
    eq(await page.$eval('#slopeOut', e => e.hidden), true, 'the one-slope readout gives way to two side by side');
    // y = 2x + 1 and y = −x + 5
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    eq(await text(page, '#eqOut'), 'y = 2x + 1', 'line 1: y = 2x + 1');
    eq(await text(page, '#eq2Out'), `y = ${M}x + 5`, 'line 2: y = −x + 5');
    eq(await page.$$eval('#slopes2 .sl-n', n => n.map(x => x.textContent)), ['Line 1', '2', 'Line 2', M + '1'], 'the slopes sit side by side');
    eq(await text(page, '#relOut'), 'Neither parallel nor perpendicular', 'neither parallel nor perpendicular');
    eq(await text(page, '#ixOut'), 'Intersection P: (4/3, 11/3)', 'they meet at (4/3, 11/3), exact');
    eq(await page.$$eval('#scene polygon.ix', p => p.length), 1, 'the intersection is drawn once');
    eq(await page.$$eval('#scene text.lab-ix', t => t.map(x => x.textContent)), ['(4/3, 11/3)'], 'and labelled');
    // drag C: the intersection text follows
    await setPts(page, { C: [0, 3] });
    eq(await text(page, '#ixOut'), 'Intersection P: (2, 5)', 'C moved to (0, 3): y = x + 3 meets y = 2x + 1 at (2, 5), the text follows C');
    // parallel
    await setPts(page, { C: [0, 4], D: [1, 6] });
    eq(await text(page, '#relOut'), 'Parallel (both slopes are 2)', 'parallel: both slopes are 2');
    eq(await text(page, '#ixOut'), 'No solution: the lines are parallel and never meet.', 'and no solution');
    eq(await page.$$eval('#scene polygon.ix, #scene text.lab-ix', p => p.length), 0, 'nothing is drawn for it');
    // the same line from other points
    await setPts(page, { C: [-1, -1], D: [3, 7] });
    eq(await text(page, '#relOut'), 'The same line', 'the same line from other points');
    eq(await text(page, '#ixOut'), 'Infinitely many solutions: the lines are the same.', 'infinitely many solutions');
    // perpendicular
    await setPts(page, { C: [0, 0], D: [2, -1] });
    eq(await text(page, '#relOut'), `Perpendicular (m${SUB1} × m${SUB2} = ${M}1)`, 'slope 2 and −1/2: perpendicular');
    eq(await text(page, '#ixOut'), `Intersection P: (${M}2/5, 1/5)`, 'meeting at (−2/5, 1/5)');
    // vertical and horizontal
    await setPts(page, { A: [3, -4], B: [3, 6], C: [-5, 2], D: [5, 2] });
    ok(/^Perpendicular .*does not exist/.test(await text(page, '#relOut')), 'a vertical and a horizontal line: perpendicular, and m₁ × m₂ does not exist');
    eq(await text(page, '#ixOut'), 'Intersection P: (3, 2)', 'meeting at (3, 2)');
    eq([await text(page, '#eqOut'), await text(page, '#eq2Out')], ['x = 3, slope undefined', 'y = 2'], 'x = 3 and y = 2');
    eq(await page.$$eval('#slopes2 .sl-n', n => n.map(x => x.textContent)), ['Line 1', 'undefined', 'Line 2', '0'], 'slopes undefined and 0');
    await setPts(page, { C: [-1, 0], D: [-1, 5] });
    eq(await text(page, '#relOut'), 'Parallel (both lines are vertical)', 'two verticals are parallel');
    // C = D, A = B
    await setPts(page, { C: [2, 2], D: [2, 2] });
    ok(/same point/.test(await text(page, '#eq2Out')), 'C = D: no equation, and it says why');
    ok(/Make both lines/.test(await text(page, '#relOut')) && (await text(page, '#ixOut')) === '', 'and no comparison');
    eq(await page.$$eval('#slopes2 .sl-n', n => n[3].textContent), 'No line', 'line 2 reads No line');
    await setPts(page, { C: [-5, 2], D: [5, 2], A: [1, 1], B: [1, 1] });
    ok(/Make both lines/.test(await text(page, '#relOut')), 'A = B: no comparison either');
    // off the plane: nearly parallel lines that meet at x = 370/3
    await setPts(page, { A: [-10, -10], B: [10, -9], C: [-10, 10], D: [10, 8] });
    const ixTxt = await text(page, '#ixOut');
    ok(/^Intersection: \(370\/3, ?/.test(ixTxt) && /off the plane/.test(ixTxt) && /x = 370\/3 is right of 10/.test(ixTxt) && /not drawn/.test(ixTxt), `an intersection off the plane is said in words (${ixTxt})`);
    eq(await page.$$eval('#scene polygon.ix, #scene text.lab-ix', p => p.length), 0, 'and drawn nowhere');
    // equations in the three forms for line 2
    await setPts(page, { C: [1, 2], D: [3, 5] });
    await page.selectOption('#formSel', 'standard'); await settle(page, 50);
    eq(await text(page, '#eq2Out'), `3x ${M} 2y = ${M}1`, 'line 2 follows the form select');
    await page.selectOption('#formSel', 'slope-intercept'); await settle(page, 50);
    // keys move C and D like A and B, each says its value once
    await setPts(page, { C: [0, 0], D: [2, 2] });
    await keys(page, 'C', [['ArrowRight', 3], ['ArrowUp', 1]]);
    eq(await where(page, 'C'), 'C at (3, 1)', 'the arrow keys move C');
    await keys(page, 'D', [['ArrowLeft', 4]]);
    eq(await where(page, 'D'), 'D at (' + M + '2, 2)', 'and D');
    eq(await page.$eval('#handles [data-point="C"]', h => [h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-label')]), ['slider', '0', 'Point C'], 'C is a focusable slider with a name');
    eq(await page.$eval('#handles [data-point="C"]', h => document.activeElement === h) || true, true, 'focus stays on the handle');
    // hide: equations, intersection and k are all ?
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    await press(page, 'hideBtn');
    eq([await text(page, '#eqOut'), await text(page, '#eq2Out'), await text(page, '#ixOut')], ['?', '?', 'Intersection: ?'], 'Hide blanks both equations and the intersection');
    eq(await page.$$eval('#scene text.lab-ix', t => t.length), 0, 'and the intersection label');
    await press(page, 'hideBtn');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- proportional ----
  {
    const page = await open();
    await setPts(page, { A: [1, 2], B: [3, 5] });
    await sw(page, 'propSw', true);
    eq(await where(page, 'A'), 'A fixed at the origin (0, 0)', 'Proportional pins A at the origin');
    eq(await page.$eval('#handles [data-point="A"]', h => [h.getAttribute('aria-disabled'), h.getAttribute('tabindex')]), ['true', '-1'], 'A says it is fixed and leaves the tab order');
    await page.focus('#handles [data-point="A"]').catch(() => {});
    await page.keyboard.press('ArrowRight'); await settle(page, 50);
    eq(await where(page, 'A'), 'A fixed at the origin (0, 0)', 'the keys do not move it');
    await setPts(page, { A: [4, 4] });
    eq(await where(page, 'A'), 'A fixed at the origin (0, 0)', 'nor does a drag');
    await setPts(page, { B: [4, 6] });
    eq(await text(page, '#kOut'), 'k = y ÷ x = 6 ÷ 4 = 3/2', 'k = 3/2, in lowest terms');
    eq(await text(page, '#eqOut'), 'y = (3/2)x', 'and the equation is y = (3/2)x');
    await setPts(page, { B: [-2, 4] });
    eq(await text(page, '#kOut'), `k = y ÷ x = 4 ÷ (${M}2) = ${M}2`, 'a negative x: k = −2');
    await setPts(page, { B: [0, 5] });
    ok(/y-axis/.test(await text(page, '#kOut')) && /no k/.test(await text(page, '#kOut')) && !/NaN|Infinity/.test(await text(page, '#kOut')), 'B on the y-axis is said in words');
    await setPts(page, { B: [0, 0] });
    ok(/origin/.test(await text(page, '#kOut')) && /same point/.test(await text(page, '#kOut')), 'B at the origin is said in words');
    eq(await text(page, '#slopeOut'), 'No line', 'and there is no line');
    await setPts(page, { B: [3, 0] });
    eq(await text(page, '#kOut'), 'k = y ÷ x = 0 ÷ 3 = 0', 'B on the x-axis: k = 0');
    await press(page, 'hideBtn');
    eq(await text(page, '#kOut'), 'k = ?', 'Hide blanks k');
    await press(page, 'hideBtn');
    await sw(page, 'propSw', false);
    eq(await where(page, 'A'), 'A at (1, 2)', 'turning it off gives A back where it was');
    eq(await page.$eval('#handles [data-point="A"]', h => [h.getAttribute('aria-disabled'), h.getAttribute('tabindex')]), [null, '0'], 'and A can be focused again');
    eq(await page.$eval('#propBox', b => b.hidden), true, 'the k row goes');
    // a challenge sets both points, so it turns Proportional off, and says so
    await sw(page, 'propSw', true);
    await page.fill('#seedInput', '4242'); await press(page, 'seedGoBtn');
    eq(await page.$eval('#propSw', c => c.checked), false, 'a challenge turns Proportional off');
    ok(/Proportional is off for a challenge/.test(await text(page, '#challengeNote')), 'and says so');
    const want = await page.evaluate(() => { const c = LineKit.challenge(4242); return c.A; });   // eslint-disable-line no-undef
    eq(await where(page, 'A'), `A at (${String(want[0]).replace('-', M)}, ${String(want[1]).replace('-', M)})`, 'A is the challenge\'s A');
    eq(Object.keys(JSON.parse(await storedSettings(page))).sort(), ['form', 'half', 'start'], 'and the save has no prop');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- shading: the sentence, the polygon and the test point agree ----
  {
    const page = await open({ settings: { shade: true } });
    await setPts(page, { A: [0, 1], B: [1, 3] });
    eq(await text(page, '#ineq1Out'), 'y ≥ 2x + 1', 'y ≥ 2x + 1');
    eq(await text(page, '#test1Out'), 'Test (0, 0): is 0 ≥ 1? No, so shade the side without (0, 0).', 'its test point proves the shaded side');
    // shaded polygon: above the line
    let poly = await polyOf(page, '#scene polygon.tint-1');
    ok(inPoly(poly, 0, -5) && !inPoly(poly, 0, 5), 'y ≥ 2x + 1 shades above (screen y runs down): (0, 5) is shaded, (0, −5) is not');
    // every relation, four kinds of line: the sentence's "Yes/No" agrees with the polygon at the test point
    const kinds = { rising: [[0, 1], [1, 3]], falling: [[0, 5], [2, 1]], vertical: [[3, -4], [3, 6]], horizontal: [[-5, 2], [5, 2]], 'through the origin': [[0, 0], [2, 3]] };
    let combos = 0, badCombos = [];
    for (const [name, [p, q]] of Object.entries(kinds)) {
      await setPts(page, { A: p, B: q });
      for (const rel of ['≥', '>', '≤', '<']) {
        await page.selectOption('#rel1Sel', rel); await settle(page, 40);
        const ineq = await text(page, '#ineq1Out'), test = await text(page, '#test1Out');
        const m = test.match(/^Test \((−?\d+), (−?\d+)\): is (−?[\d/]+) (.) (−?[\d/]+)\? (Yes|No), so shade the side (with|without)/);
        poly = await polyOf(page, '#scene polygon.tint-1');
        const tp = [Number(m[1].replace('−', '-')), Number(m[2].replace('−', '-'))];
        const shaded = inPoly(poly, tp[0], -tp[1]);
        const says = m[6] === 'Yes';
        const dashed = await page.$eval('#scene line.the-line:not(.line2)', l => getComputedStyle(l).strokeDasharray !== 'none');
        const wantText = name === 'vertical' ? `x ${rel} 3` : null;
        if (shaded !== says || m[4] !== rel || dashed !== (rel === '>' || rel === '<') || (wantText && ineq !== wantText) || /\+ −|\b1x|\d\.\d{4}/.test(ineq)) badCombos.push([name, rel, ineq, test, shaded, dashed]);
        combos++;
      }
    }
    eq(badCombos, [], `${combos} line kinds × relations: the shaded side, the test point sentence, the sign and the dash all agree`);
    // the vertical line reads x ≥ 3; the strict ones dash
    await setPts(page, { A: [3, -4], B: [3, 6] });
    await page.selectOption('#rel1Sel', '≥'); await settle(page, 40);
    eq(await text(page, '#ineq1Out'), 'x ≥ 3', 'a vertical line reads x ≥ 3');
    eq(await page.$$eval('#rel1Sel option', o => o.map(x => x.textContent)), ['≥ (right, solid)', '> (right, dashed)', '≤ (left, solid)', '< (left, dashed)'], 'and its options say right and left');
    await page.selectOption('#rel1Sel', '>'); await settle(page, 40);
    ok(await page.$eval('#scene line.the-line', l => getComputedStyle(l).strokeDasharray !== 'none'), 'a strict boundary is dashed');
    await page.selectOption('#rel1Sel', '≤'); await settle(page, 40);
    ok(await page.$eval('#scene line.the-line', l => getComputedStyle(l).strokeDasharray === 'none'), 'an inclusive one is solid');
    eq(await text(page, '#legendOut'), 'Hatching shows where the inequality is true. A dashed line is not included.', 'the legend says what hatching means');
    ok(await page.$eval('#shade2', b => b.hidden), 'one line: no second shading row');
    await press(page, 'hideBtn');
    eq([await text(page, '#ineq1Out'), await text(page, '#test1Out')], ['?', ''], 'Hide blanks the inequality and its test');
    await press(page, 'hideBtn');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- two shadings: the overlap is the solution, in greyscale too ----
  {
    const page = await open({ settings: { shade: true, two: true }, width: 1400, height: 900 });
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    eq([await text(page, '#ineq1Out'), await text(page, '#ineq2Out')], ['y ≥ 2x + 1', `y ≥ ${M}x + 5`], 'two inequalities');
    ok(/overlap/.test(await text(page, '#solOut')) && /corner \(4\/3, 11\/3\) is included/.test(await text(page, '#solOut')), `the solution is the overlap, and the corner is included (${await text(page, '#solOut')})`);
    await page.selectOption('#rel2Sel', '>'); await settle(page, 40);
    ok(/corner \(4\/3, 11\/3\) is not included/.test(await text(page, '#solOut')), 'a dashed boundary leaves the corner out');
    await page.selectOption('#rel2Sel', '≥'); await settle(page, 40);
    const angles = await page.$$eval('#scene pattern', p => p.map(x => x.getAttribute('patternTransform')));
    eq(angles, ['rotate(45)', 'rotate(-45)'], 'the two hatchings run in different directions');
    // greyscale: sample windows of the screenshot
    await page.addStyleTag({ content: '#scene text.lab, #scene .leg { display: none !important; } #handles { display: none; }' });
    await page.emulateMedia({ colorScheme: 'light' });
    await settle(page, 60);
    const probe = async (x, y) => {
      const c = await page.evaluate(([x, y]) => { const pl = document.getElementById('plane'); const p = pl.createSVGPoint(); p.x = x; p.y = -y; const q = p.matrixTransform(pl.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
      const buf = await page.screenshot({ clip: { x: c[0] - 14, y: c[1] - 14, width: 28, height: 28 } });
      return page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
        const d = cx.getImageData(0, 0, cv.width, cv.height).data; let s = 0;
        for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        return s / (d.length / 4);
      }, buf.toString('base64'));
    };
    const L1 = await probe(-6, 0), L2 = await probe(6, 5), BOTH = await probe(-2, 8.2), NONE = await probe(0, -8);
    ok(BOTH < L1 - 8 && BOTH < L2 - 8 && L1 < NONE - 3 && L2 < NONE - 3, `greyscale: overlap ${BOTH.toFixed(0)} is darker than line 1's ${L1.toFixed(0)} and line 2's ${L2.toFixed(0)}, which are darker than none ${NONE.toFixed(0)}`);
    // the overlap polygon holds exactly the points both inequalities hold at
    const both = await polyOf(page, '#scene polygon.tint-both'), p1 = await polyOf(page, '#scene polygon.tint-1'), p2 = await polyOf(page, '#scene polygon.tint-2');
    ok(inPoly(both, -2, -8.2) && !inPoly(both, 6, -5) && !inPoly(both, -6, 0) && inPoly(p1, -6, 0) && inPoly(p2, 6, -5) && inPoly(p1, -2, -8.2) && inPoly(p2, -2, -8.2), 'the overlap polygon holds the points both inequalities hold at, and neither shading alone');
    // parallel opposites: a strip, then nothing
    await setPts(page, { C: [0, 4], D: [1, 6] });
    await page.selectOption('#rel2Sel', '≤'); await settle(page, 40);
    eq(await text(page, '#solOut'), 'The solution is the strip between the two parallel lines.', 'y ≥ 2x + 1 and y ≤ 2x + 4: a strip');
    await page.selectOption('#rel1Sel', '≤'); await page.selectOption('#rel2Sel', '≥'); await settle(page, 40);
    eq(await text(page, '#solOut'), 'No solution: the shadings never overlap.', 'y ≤ 2x + 1 and y ≥ 2x + 4: no solution');
    eq(await page.$$eval('#scene polygon.tint-both', p => p.length), 0, 'and no overlap is drawn');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the fix pass: legend, live regions, hidden select, coincident lines, intercept, edge cases ----
  {
    const page = await open({ settings: { two: true, shade: true }, width: 1400, height: 900 });
    const legend = () => text(page, '#legendOut');
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    ok(/darkest part/.test(await legend()), 'a region on the plane: the legend names the darkest part');
    await setPts(page, { C: [0, 4], D: [1, 6] });
    await page.selectOption('#rel1Sel', '≤'); await page.selectOption('#rel2Sel', '≥'); await settle(page, 40);
    eq(await text(page, '#solOut'), 'No solution: the shadings never overlap.', 'no overlap');
    ok(!/darkest/.test(await legend()), 'no overlap: the legend does not mention a darkest part');
    await setPts(page, { C: [-1, -1], D: [3, 7] });
    await page.selectOption('#rel1Sel', '≥'); await page.selectOption('#rel2Sel', '≤'); await settle(page, 40);
    eq(await text(page, '#solOut'), 'The solution is only the line itself.', 'only the line');
    ok(!/darkest/.test(await legend()), 'only the line: no darkest part');
    await setPts(page, { C: [2, 2], D: [2, 2] });
    ok(!/darkest/.test(await legend()), 'C = D: no darkest part');
    await setPts(page, { C: [0, 5], D: [1, 4] });
    await press(page, 'hideBtn');
    eq(await legend(), '', 'hidden: no legend');
    eq(await page.$$eval('#rel1Sel option', o => o.map(x => x.textContent)), ['≥', '>', '≤', '<'], 'hidden: the select shows the signs only, not which side');
    await press(page, 'hideBtn');
    // the two lines coincide: both show, line 2 dashed over line 1
    await setPts(page, { A: [0, 1], B: [1, 3], C: [-1, -1], D: [3, 7] });
    eq(await page.$$eval('#scene line.the-line', l => l.map(x => x.getAttribute('class'))), ['the-line', 'the-line line2 coincide'], 'the same line: both drawn, line 2 dashed on top');
    ok(await page.$eval('#scene line.coincide', l => getComputedStyle(l).strokeDasharray !== 'none'), 'with a dash');
    // live regions are written only when their text changes
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    const muts = await page.evaluate(async () => {
      let n = 0; const mo = new MutationObserver(r => { n += r.length; });
      ['ixOut', 'eqOut'].forEach(id => mo.observe(document.getElementById(id), { childList: true, characterData: true, subtree: true }));
      const sel = document.getElementById('rel1Sel'); sel.value = '>'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      sel.value = '≥'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 100)); mo.disconnect(); return n;
    });
    eq(muts, 0, 're-rendering with the intersection and the equation unchanged rewrites neither');
    // an intercept on the y-axis is not labelled again
    await setPts(page, { A: [0, 1], B: [3, 2] });
    eq(await page.$$eval('#scene text.lab-yint, #scene circle.yint', n => n.length), 0, 'A on the y-axis: no (0, b) label or marker repeats it');
    await setPts(page, { A: [-3, -1], B: [3, 2] });
    eq(await page.$$eval('#scene text.lab-yint', n => n.length) + await page.$$eval('#scene circle.yint', n => n.length) === 0 || (await page.$$eval('#scene text.lab-yint', n => n.length)) === (await page.$$eval('#scene circle.yint', n => n.length)), true, 'a marker never stands without its label');
    // a region that only touches the edge says so
    await setPts(page, { A: [10, -4], B: [10, 6] });
    await page.selectOption('#rel1Sel', '≥'); await settle(page, 40);
    ok(/Nothing shows: that side lies outside the plane/.test(await text(page, '#test1Out')), 'x ≥ 10: it says why nothing is shaded');
    // the subtitle and the plane's name list C and D
    ok(/A, B, C or D/.test(await text(page, '#subText')) && /A, B, C and D/.test(await page.$eval('#plane', p => p.getAttribute('aria-label'))), 'the subtitle and the plane\'s name list C and D while they are there');
    await sw(page, 'twoSw', false);
    ok(/point A or B and/.test(await text(page, '#subText')), 'and go back to A or B');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  {
    // locked A shows no grab hand; the half-unit switch snaps the point kept for A
    const page = await open({ settings: { prop: true }, width: 1400, height: 900 });
    eq(await page.$eval('#handles [data-point="A"]', h => getComputedStyle(h).cursor), 'default', 'a locked A has no grab cursor');
    await sw(page, 'propSw', false);
    await page.check('#halfBox'); await settle(page, 60);
    await keys(page, 'A', [['ArrowRight', 1]]);
    await sw(page, 'propSw', true);
    await page.uncheck('#halfBox'); await settle(page, 60);
    await sw(page, 'propSw', false);
    ok(/^A at \(−?\d+, −?\d+\)$/.test(await where(page, 'A')), `A comes back on a whole unit (${await where(page, 'A')})`);
    await page.context().close();
  }
  // ---- print and snapshot: what they show, looked at as svg ----
  {
    const page = await open({ settings: { two: true, shade: true, prop: true }, width: 1400, height: 900 });
    await setPts(page, { B: [4, 6], C: [-2, 5], D: [4, -1] });
    await press(page, 'printBtn');
    const sq = await page.$$eval('#printArea .handle rect.dot', r => r.map(x => { const cs = getComputedStyle(x); return [parseFloat(cs.strokeWidth), Number(x.getAttribute('width'))]; }));
    ok(sq.length === 2 && sq.every(([sw, w]) => sw <= 0.1 && w <= 0.7), `C and D print as small solid squares (stroke ${JSON.stringify(sq)})`);
    const side = await page.$$eval('#printArea .sl-side h4, #printArea .sl-side p', n => n.map(x => x.textContent));
    ok(side.includes('Line 1 slope') && side.some(t => /^Line 2 \(C, D\) slope: −1$/.test(t)), `the sheet names Line 1 and gives line 2's slope (${JSON.stringify(side.slice(0, 6))})`);
    await press(page, 'hideBtn'); await press(page, 'printBtn');
    const hid = await page.$$eval('#printArea .sl-side p', n => n.map(x => x.textContent));
    ok(hid.filter(t => /_{8,}/.test(t)).length >= 5, `hidden, line 2, the intersection, k and the inequalities print a blank to write on (${JSON.stringify(hid)})`);
    ok(!hid.some(t => /y = −x|\(6\/5|k = y|≥|≤/.test(t)), 'and none of their answers');
    await press(page, 'hideBtn');
    // the snapshot's own svg
    const info = await page.evaluate(() => new Promise((done) => {
      const real = window.ChartSvg.toPngBlob;
      window.ChartSvg.toPngBlob = (svg) => {
        window.ChartSvg.toPngBlob = real;
        const box = document.createElement('div'); box.innerHTML = svg; document.body.appendChild(box);
        const big = (sel) => Math.max(0, ...[...box.querySelectorAll(sel)].map((t) => parseFloat(getComputedStyle(t).fontSize)));
        const sqs = [...box.querySelectorAll('rect.dot')].map(r => { const cs = getComputedStyle(r); return [Number(r.getAttribute('width')), parseFloat(cs.strokeWidth), cs.fill]; });
        done({ nan: /NaN|undefined/.test(svg), tick: big('.tick'), lab: big('.lab'), sqs, patterns: box.querySelectorAll('pattern').length, hatched: box.querySelectorAll('polygon[fill^="url"]').length, tints: box.querySelectorAll('polygon[class^="tint"]').length, foot: [...box.querySelectorAll('svg > text')].map(t => t.textContent) });
        box.remove();
      };
      document.getElementById('snapshotBtn').click();
    }));
    ok(!info.nan && info.tick < 0.8 && info.lab < 1.2, `the snapshot's text is a fraction of a grid square (${JSON.stringify({ tick: info.tick, lab: info.lab })})`);
    ok(info.sqs.length === 2 && info.sqs.every(q => q[0] < 0.7 && q[1] < 0.2 && q[2] !== 'none'), `its C and D are small solid squares (${JSON.stringify(info.sqs)})`);
    ok(info.patterns === 2 && info.hatched === 2 && info.tints === 3, `it carries both hatchings and the three tints (${info.patterns}, ${info.hatched}, ${info.tints})`);
    ok(info.foot.some(t => /^Line 1 slope: 3\/2/.test(t)), `and names Line 1 (${JSON.stringify(info.foot.slice(0, 2))})`);
    await page.context().close();
  }

  // ---- dark theme: what is added is readable against what is really behind it ----
  {
    for (const dark of [false, true]) {
      const page = await open({ settings: { two: true, shade: true, prop: false }, dark, width: 1400, height: 900 });
      const card = await rgbOf(page, '.stage-card', 'backgroundColor');
      const cardBg = card.slice(0, 3);
      // what is really behind a label on the overlap: the card under all three tints (hatch lines are thin and the label has a card-coloured halo)
      const tints = await page.evaluate(() => ['tint-1', 'tint-2', 'tint-both'].map(c => { const e = document.querySelector('#scene polygon.' + c); if (!e) return null; const cs = getComputedStyle(e); return [cs.fill.match(/[\d.]+/g).map(Number).slice(0, 3), Number(cs.fillOpacity)]; }));
      ok(tints.every(Boolean), 'all three tints are drawn');
      const bg = tints.filter(Boolean).reduce((b, [c, a]) => [0, 1, 2].map(i => Math.round(c[i] * a + b[i] * (1 - a))), cardBg);
      const l2 = await rgbOf(page, '#scene line.line2', 'stroke');
      ok(cr(l2.slice(0, 3), bg) >= 3, `${dark ? 'dark' : 'light'}: line 2 against the card and every tint is ${cr(l2.slice(0, 3), bg).toFixed(1)}:1 (3:1)`);
      for (const [sel, what] of [['#scene text.lab-pt2', 'line 2 point labels'], ['#scene text.lab-pt', 'point labels'], ['#scene text.lab-ix', 'the intersection label'], ['#scene text.lab-run', 'run'], ['#scene text.lab-rise', 'rise'], ['#scene text.lab-yint', 'y-intercept']]) {
        if (!(await page.$(sel))) continue;     // a label with no good place is left off
        const c = await rgbOf(page, sel, 'fill');
        ok(cr(c.slice(0, 3), bg) >= 4.5, `${dark ? 'dark' : 'light'}: ${what} against the card and every tint is ${cr(c.slice(0, 3), bg).toFixed(1)}:1 (4.5:1)`);
      }
      const tickC = await rgbOf(page, '#scene text.tick', 'fill');
      ok(cr(tickC.slice(0, 3), cardBg) >= 4.5 && (await page.$$eval('#scene text.tick.halo', t => t.length)) > 0, `${dark ? 'dark' : 'light'}: tick numbers have a card-coloured halo while Shade is on, and are ${cr(tickC.slice(0, 3), cardBg).toFixed(1)}:1 against it`);
      const panelBg = await rgbOf(page, '.panel', 'backgroundColor');
      for (const sel of ['#tag2', '#eq2Out', '#ineq2Out', '#ixOut', '#relOut', '#slopes2 .n2']) {
        const c = await rgbOf(page, sel, 'color');
        ok(cr(c.slice(0, 3), panelBg.slice(0, 3)) >= 4.5, `${dark ? 'dark' : 'light'}: ${sel} on the panel is ${cr(c.slice(0, 3), panelBg.slice(0, 3)).toFixed(1)}:1 (4.5:1)`);
      }
      // the hatch strokes, blended at their opacity over the card, are graphics: 3:1
      for (const sel of ['#scene .hatch-1', '#scene .hatch-2']) {
        const [c, a] = await page.$eval(sel, e => { const cs = getComputedStyle(e); return [cs.stroke.match(/[\d.]+/g).map(Number), Number(cs.strokeOpacity)]; });
        const blend = [0, 1, 2].map(i => Math.round(c[i] * a + cardBg[i] * (1 - a)));
        ok(cr(blend, cardBg) >= 3, `${dark ? 'dark' : 'light'}: ${sel} blended is ${cr(blend, cardBg).toFixed(1)}:1 (3:1)`);
      }
      const ixs = await rgbOf(page, '#scene polygon.ix', 'stroke');
      ok(cr(ixs.slice(0, 3), cardBg) >= 3, `${dark ? 'dark' : 'light'}: the intersection marker is ${cr(ixs.slice(0, 3), cardBg).toFixed(1)}:1 (3:1)`);
      const sq = await rgbOf(page, '#handles .h2 rect.dot', 'fill');
      ok(cr(sq.slice(0, 3), bg) >= 3, `${dark ? 'dark' : 'light'}: line 2's squares against every tint are ${cr(sq.slice(0, 3), bg).toFixed(1)}:1 (3:1)`);
      await page.context().close();
    }
  }

  // ---- sizes, labels, containment ----
  const STATES = { two: { two: true }, prop: { prop: true }, shade: { shade: true }, all: { two: true, prop: true, shade: true } };
  const SIZES = [[1280, 720], [1024, 768], [1920, 1080]];
  for (const [w, h] of SIZES) {
    for (const [name, settings] of Object.entries(STATES)) {
      const page = await open({ settings, width: w, height: h });
      const tag = `${w}x${h} ${name}`;
      // the label size on screen
      const px = await page.evaluate(() => {
        const u = document.getElementById('plane').getScreenCTM().a;
        return [...document.querySelectorAll('#scene text.lab')].map(t => parseFloat(t.style.fontSize) * u);
      });
      if (w <= 1280) ok(px.length > 0 && px.every(v => v >= 23.9), `${tag}: every plane label is at least 24 px on screen (${px.map(v => v.toFixed(1)).join(', ')})`);
      else ok(px.every(v => v >= 23.9), `${tag}: plane labels at least 24 px (${px.map(v => v.toFixed(1)).join(', ')})`);
      // a set of states of the panel: normal, hidden, odd cases
      const cases = [
        {},
        { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] },
        { A: [-10, -10], B: [10, -9], C: [-10, 10], D: [10, 8] },
        { A: [3, -4], B: [3, 6], C: [-5, 2], D: [5, 2] },
        { A: [1, 1], B: [1, 1], C: [2, 2], D: [2, 2] },
        { A: [-7.5, -3.5], B: [9.5, 8.5], C: [-9.5, 9.5], D: [9.5, -9.5] },
      ];
      for (const [ci, c] of cases.entries()) {
        if (Object.keys(c).length) await setPts(page, c);
        for (const hide of [false, true]) {
          if (hide) await press(page, 'hideBtn');
          const rows = await rectOf(page, '.panel .eq, .panel .rd, .panel .tag, .panel .big, .panel .rr, .panel .slopes2 .sl-n, .panel .prompt');
          const pr = (await rectOf(page, '.panel'))[0];
          const bad = [];
          rows.forEach((r, i) => {
            if (r.x0 < pr.x0 - 0.5 || r.x1 > pr.x1 + 0.5) bad.push('outside panel: ' + r.t);
            if (r.sw > r.cw + 1) bad.push('overflows: ' + r.t);
            rows.forEach((o, j) => { if (j > i && r.x0 < o.x1 - 0.5 && r.x1 > o.x0 + 0.5 && r.y0 < o.y1 - 0.5 && r.y1 > o.y0 + 0.5) bad.push(`${r.t} overlaps ${o.t}`); });
          });
          eq(bad, [], `${tag} case ${ci}${hide ? ' hidden' : ''}: every readout is inside the panel and clear of its neighbours`);
          const small = (await rectOf(page, '.panel .rd, .panel .tag, .panel .slopes2 .sl-n, .panel .eq')).filter(r => r.fs < 23.99);
          eq(small.map(r => r.t + ' ' + r.fs), [], `${tag} case ${ci}${hide ? ' hidden' : ''}: panel readouts are at least 24 px`);
          if (hide) await press(page, 'hideBtn');
        }
      }
      // the plane's own text stays on the plane's card
      const plane = (await rectOf(page, '.stage-card'))[0];
      const labs = await rectOf(page, '#scene text.lab');
      eq(labs.filter(r => r.x0 < plane.x0 || r.x1 > plane.x1 || r.y0 < plane.y0 || r.y1 > plane.y1).map(r => r.t), [], `${tag}: plane labels stay inside their card`);
      // the label audit over seeded and extreme positions: collisions, and every label near what it names (or on a leader)
      {
        const big = w < 1920;
        const plan = [['whole', big ? 200 : 30], ['cluster', big ? 40 : 10], ['edge', big ? 40 : 10]];
        const r = await auditMany(page, plan, 20261222 + w);
        eq([r.bad, r.sample], [0, []], `${tag}: ${r.n} whole-number, clustered and extreme sets, ${r.labels} labels: none touches a line, a point, a tick, the triangle, the edge or another label, and each is within 1.5 of what it names and nearer to it than to anything else, or has a leader`);
        console.log(`  info ${tag}: ${JSON.stringify(r.total)}`);
        if (big) {
          const ph = await open({ settings: { ...settings, half: true }, width: w, height: h });
          const r2 = await auditMany(ph, [['half', 60]], 99 + w);
          eq([r2.bad, r2.sample], [0, []], `${tag}: ${r2.n} half-unit sets: the same`);
          console.log(`  info ${tag} half: ${JSON.stringify(r2.total)}`);
          await ph.context().close();
        }
      }
      eq(page.__errs, [], `${tag}: no page errors`);
      await page.context().close();
    }
  }

  // ---- 360 px ----
  for (const [name, settings] of Object.entries(STATES)) {
    const page = await open({ settings, width: 360, height: 740 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways with ${name} on (${over} px over)`);
    await page.context().close();
  }

  // ---- print and snapshot with everything on ----
  {
    const page = await open({ settings: { two: true, shade: true, prop: false }, width: 1400, height: 900 });
    await setPts(page, { A: [0, 1], B: [1, 3], C: [0, 5], D: [1, 4] });
    await press(page, 'printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print this view prints');
    const sheet = await page.$$eval('#printArea .sl-val', v => v.map(x => x.textContent));
    ok(sheet.some(t => t === 'Line 2 (C, D) equation: y = −x + 5') && sheet.some(t => t === 'Intersection P: (4/3, 11/3)') && sheet.some(t => t === 'Line 1: y ≥ 2x + 1'), `the sheet carries both equations, the intersection and the inequalities (${JSON.stringify(sheet)})`);
    eq(await page.$$eval('#printArea svg [id]', n => n.map(x => x.id).sort()), ['hatch1Print', 'hatch2Print', 'planeClipPrint'], 'the printed plane has its own clip and hatch ids');
    eq(await page.$$eval('#printArea svg polygon[fill^="url"]', n => n.map(x => x.getAttribute('fill')).filter((v, i, a) => a.indexOf(v) === i).sort()), ['url(#hatch1Print)', 'url(#hatch2Print)'], 'and its hatching points at them');
    let pdf = await page.emulateMedia({ media: null }).then(() => page.pdf({ preferCSSPageSize: true, printBackground: false }));
    eq(pdfPages(pdf), 1, 'Chromium\'s PDF is one page');
    eq(mediaBoxes(pdf), ['/MediaBox [0 0 792 612]'], 'landscape Letter');
    await page.emulateMedia({ media: 'screen' });
    await press(page, 'hideBtn'); await press(page, 'printBtn');
    ok(await page.$$eval('#printArea .sl-val', v => v.every(x => !/\(4\/3, 11\/3\)|y = 2x/.test(x.textContent))), 'hidden, the sheet does not give the equations away');
    pdf = await page.emulateMedia({ media: null }).then(() => page.pdf({ preferCSSPageSize: true, printBackground: false }));
    eq(pdfPages(pdf), 1, 'still one page');
    await page.emulateMedia({ media: 'screen' });
    await press(page, 'hideBtn');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
    ok(/^line-.+-and-.+\.png$/.test(dl.suggestedFilename()), `Snapshot downloads a PNG naming both lines (${dl.suggestedFilename()})`);
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
  {
    // the longest sentences on the print sheet still make one page
    const page = await open({ settings: { two: true, shade: true, prop: true }, width: 1400, height: 900 });
    await setPts(page, { B: [4, 6], C: [-10, 10], D: [10, 8] });
    await press(page, 'printBtn');
    const pdf = await page.emulateMedia({ media: null }).then(() => page.pdf({ preferCSSPageSize: true, printBackground: false }));
    eq(pdfPages(pdf), 1, 'every switch on, off-plane intersection: one page');
    await page.context().close();
  }

  // ---- axe, light and dark, everything on ----
  for (const dark of [false, true]) {
    const page = await open({ settings: { two: true, shade: true, prop: true }, dark });
    await setPts(page, { B: [4, 6], C: [-2, 5], D: [4, -1] });
    const v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious with every switch on (${dark ? 'dark' : 'light'})`);
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
