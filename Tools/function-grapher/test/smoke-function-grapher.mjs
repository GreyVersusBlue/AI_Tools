// smoke-function-grapher.mjs — the page of 156 Function Families Grapher (wishlist WM01, AI-455), in Chromium.
//
//   node Tools/function-grapher/test/smoke-function-grapher.mjs   (npm run test:function-grapher)
//
// The drawn curve is read back out of the path on the page and held against the six functions written in this file, not
// against the model. Pins: a first visit stores nothing; every family draws its own curve and its dashed parent; a real
// key press and a real drag on a slider move the path and the equation; a skips 0; negative a flips the graph and
// leaves the axis of symmetry; √ starts exactly at its endpoint; a steep curve ends exactly on the plane's edge; the
// key points; the trace point by mouse and by key; the table, its first x and "undefined"; ?sim= round-trips and clamps
// junk; the snapshot. MATCH MY GRAPH: the target's equation is nowhere on the page while it runs;
// sweeping past it does not win, letting go on it does; an equal graph with other numbers wins; Reveal; End; the link. THE SHEET: 4 and 6
// graphs, drawn as the seed says, the key's equations, one page each in Chromium's PDF, every text inside its place. TEXT INSIDE ITS CONTAINER: over a thousand settings at three window sizes, no text on the stage leaves the
// picture, enters the plane or touches another, and none is under 24 px at 1280x720 and 1024x768; the side column never
// overflows. No sideways scroll at 360 px. axe, light and dark. Run it a second time with a DejaVu-only fonts.conf.
//
// Port 10632. Exits 1 on any failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../../../_shared/rng.js';
import '../fg-core.js';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10632;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/156-function-grapher.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const problems = [];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.dark) await page.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
const set = (page, o) => page.evaluate(o => window.fg.set(o), o);
const equation = page => page.evaluate(() => document.querySelector('#svg text.fg-eq').textContent);
const key = page => page.evaluate(() => [...document.querySelectorAll('#key text:not(.fg-eq)')].map(t => t.textContent));
const outs = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#outs [data-sim-readout]')].filter(r => !r.hidden).map(r => [r.dataset.simReadout, r.querySelector('dd').textContent])));
const table = page => page.evaluate(() => [...document.querySelectorAll('#table tbody tr')].map(r => r.children[0].textContent + ':' + r.children[1].textContent));
const slider = id => `[data-sim-control="${id}"] input`;
/* the drawn curve in graph units, read out of the path: 18 + 27(x + 10), 44 + 27(10 − y) */
const drawn = (page, cls) => page.evaluate(cls => {
  const p = document.querySelector('#curves .' + cls);
  if (!p) return [];
  return p.getAttribute('d').split('M').filter(Boolean).map(s => s.split('L').map(q => { const [x, y] = q.split(' ').map(Number); return [(x - 18) / 27 - 10, 10 - (y - 44) / 27]; }));
}, cls);

const FN = { linear: u => u, quadratic: u => u * u, abs: Math.abs, sqrt: u => Math.sqrt(Math.max(0, u)), cubic: u => u ** 3, exp: u => 2 ** u };
/* a point drawn to a hundredth of a pixel may sit beside a steep curve: hold it to the curve within that much x */
function onCurve(pieces, f, a, h, k) {
  const e = 0.0006;
  return pieces.length > 0 && pieces.every(q => q.length > 1 && q.every(([x, y]) => {
    const v = [x - e, x, x + e].map(t => a * FN[f](t - h) + k);
    return y >= Math.min(...v) - 0.001 && y <= Math.max(...v) + 0.001 && Math.abs(x) <= 10.001 && Math.abs(y) <= 10.001;
  }));
}

// ================= first visit =================
{
  const page = await open();
  eq(await stored(page), [], 'a first visit stores nothing');
  eq(await equation(page), 'y = (x − 1)² − 4', 'the opening equation');
  eq(await key(page), ['parent: y = x²', 'x = 4', 'y = 5', 'vertex', '(1, −4)', 'axis x = 1', 'roots', 'x = −1', 'x = 3', 'y-intercept', '(0, −3)'], 'the opening key');
  eq(await outs(page), { standard: 'y = x² − 2x − 3', factored: 'y = (x + 1)(x − 3)', vertex: '(1, −4)', axis: 'x = 1', roots: '−1 and 3', yInt: '(0, −3)', domain: 'all real numbers', range: 'y ≥ −4' }, 'the opening features');
  eq(await table(page), ['−2:5', '−1:0', '0:−3', '1:−4', '2:−3', '3:0', '4:5'], 'the opening table, centered on h');
  ok(onCurve(await drawn(page, 'fg-graph'), 'quadratic', 1, 1, -4), 'the graph is the parabola');
  ok(onCurve(await drawn(page, 'fg-parent'), 'quadratic', 1, 0, 0), 'the dashed curve is the parent');
  ok(/dash|\d/.test(await page.evaluate(() => getComputedStyle(document.querySelector('.fg-parent')).strokeDasharray)) && await page.evaluate(() => getComputedStyle(document.querySelector('.fg-graph')).strokeDasharray === 'none'), 'only the parent is dashed');
  eq(await page.$$eval('#svg .fg-mark, #marks .fg-open', n => n.length) >= 4, true, 'the marks are drawn');
  eq(await page.evaluate(() => ['chReveal', 'chEnd', 'chNum', 'chSay'].filter(id => document.getElementById(id).offsetParent)), [], 'no challenge is running on a first visit');
  await page.close();
}

{
  const page = await open();
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg > g')].map(g => g.id)), ['plane', 'ticks', 'curves', 'marks', 'key', 'trace'], 'the numbers are under the curve, so their halo never cuts a gap in it');
  await page.close();
}

// ================= the sliders, by key and by mouse =================
{
  const page = await open();
  const before = await page.getAttribute('#curves .fg-graph', 'd');
  await page.focus(slider('h')); await page.keyboard.press('ArrowRight');
  eq(await equation(page), 'y = (x − 1.5)² − 4', 'a key on h moves the equation');
  ok(before !== await page.getAttribute('#curves .fg-graph', 'd') && onCurve(await drawn(page, 'fg-graph'), 'quadratic', 1, 1.5, -4), 'and the path');
  await page.focus(slider('k')); await page.keyboard.press('ArrowLeft');
  eq(await equation(page), 'y = (x − 1.5)² − 4.5', 'a key on k');
  await page.focus(slider('a')); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  eq(await equation(page), 'y = 0.25(x − 1.5)² − 4.5', 'three keys down on a');
  await page.keyboard.press('ArrowLeft');
  eq(await equation(page), 'y = −0.25(x − 1.5)² − 4.5', 'a goes from 0.25 to −0.25, never 0');
  eq((await outs(page)).axis, 'x = 1.5', 'negative a keeps the axis of symmetry');
  eq((await outs(page)).range, 'y ≤ −4.5', 'and turns the range over');
  eq(await page.inputValue(slider('a')), '-0.25', 'the slider follows');
  await page.keyboard.press('ArrowRight');
  eq(await equation(page), 'y = 0.25(x − 1.5)² − 4.5', 'and back over 0');
  await page.keyboard.press('End');
  eq(await equation(page), 'y = 5(x − 1.5)² − 4.5', 'End is a = 5');
  const box = await page.locator(slider('a')).boundingBox();
  await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2); await page.mouse.down();
  for (let i = 0; i <= 20; i++) {
    await page.mouse.move(box.x + box.width - 14 - (box.width / 2 - 14) * i / 20, box.y + box.height / 2);
    if (await page.evaluate(() => window.fg.state.p.a === 0)) ok(false, 'a was 0 during a drag');
  }
  await page.mouse.up();
  ok(await page.evaluate(() => Math.abs(window.fg.state.p.a) === 0.25), 'a drag to the middle of the track stops beside 0');
  /* across 0 a pixel at a time, each way: the sign turns once */
  for (const [from, to] of [[2, -2], [-2, 2]]) {
    await page.evaluate(a => window.fg.set({ family: 'quadratic', a, h: 1, k: -4 }), from);
    const bx = await page.locator(slider('a')).boundingBox(), px = v => bx.x + 14 + (bx.width - 28) * (v + 5) / 10, my = bx.y + bx.height / 2;
    await page.mouse.move(px(from), my); await page.mouse.down();
    const seen = [];
    for (let x = px(from); to > from ? x <= px(to) : x >= px(to); x += Math.sign(to - from) / 2) { await page.mouse.move(x, my); seen.push(await page.evaluate(() => window.fg.state.p.a)); }
    await page.mouse.up();
    const turns = seen.filter((v, i) => i && Math.sign(v) !== Math.sign(seen[i - 1])).length, back = seen.filter((v, i) => i && (v - seen[i - 1]) * (to - from) < 0).length;
    ok(turns === 1 && back === 0 && !seen.includes(0) && seen.includes(0.25) && seen.includes(-0.25) && Math.sign(seen[seen.length - 1]) === Math.sign(to), `a dragged from ${from} to ${to}: the sign turns once and a never steps back (${turns} turns, ${back} back, ${seen.length} moves)`);
  }
  await page.evaluate(() => window.fg.set({ family: 'quadratic', a: -0.25, h: 1, k: 0 }));
  await page.focus(slider('a')); await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => window.fg.state.p.a), 0.25, 'after a drag a key still steps over 0, up');
  await page.keyboard.press('ArrowLeft');
  eq(await page.evaluate(() => window.fg.state.p.a), -0.25, 'and down');
  eq(await stored(page), [], 'moving the sliders stores nothing');
  await page.click('#toParent');
  eq(await equation(page), 'y = x²', 'Back to the parent');
  await page.click('#reset');
  eq(await equation(page), 'y = (x − 1)² − 4', 'Reset');
  await page.uncheck('[data-sim-control="points"] input');
  eq([await key(page), await page.isVisible('#outs'), await page.$$eval('#marks > *', n => n.length)], [['parent: y = x²', 'x = 4', 'y = 5'], false, 0], 'key points off: only the parent and the trace point are named');
  await page.close();
}

// ================= every family =================
{
  const page = await open();
  const CASES = [
    ['linear', 2, 3, 1, 'y = 2(x − 3) + 1', { form: 'y = 2x − 5', yInt: '(0, −5)', domain: 'all real numbers', range: 'all real numbers' }],
    ['quadratic', 2, -1, -8, 'y = 2(x + 1)² − 8', { standard: 'y = 2x² + 4x − 6', factored: 'y = 2(x + 3)(x − 1)', vertex: '(−1, −8)', axis: 'x = −1', roots: '−3 and 1', yInt: '(0, −6)', domain: 'all real numbers', range: 'y ≥ −8' }],
    ['abs', -1.5, -2, 4, 'y = −1.5|x + 2| + 4', { vertex: '(−2, 4)', axis: 'x = −2', yInt: '(0, 1)', domain: 'all real numbers', range: 'y ≤ 4' }],
    ['sqrt', -2, -4, 3, 'y = −2√(x + 4) + 3', { endpoint: '(−4, 3)', yInt: '(0, −1)', domain: 'x ≥ −4', range: 'y ≤ 3' }],
    ['cubic', 5, -0.5, 0, 'y = 5(x + 0.5)³', { inflection: '(−0.5, 0)', yInt: '(0, 0.625)', domain: 'all real numbers', range: 'all real numbers' }],
    ['exp', -3, 1, 5, 'y = −3·2x − 1 + 5', { asymptote: 'y = 5', yInt: '(0, 3.5)', domain: 'all real numbers', range: 'y < 5' }]
  ];
  for (const [f, a, h, k, text, feat] of CASES) {
    await page.selectOption('#family', f);
    await set(page, { family: f, a, h, k });
    eq(await equation(page), text, f + ': equation');
    eq(await outs(page), feat, f + ': features');
    const g = await drawn(page, 'fg-graph');
    ok(onCurve(g, f, a, h, k), f + ': the curve on the page is the function');
    ok(onCurve(await drawn(page, 'fg-parent'), f, 1, 0, 0), f + ': and the dashed one its parent');
    const ends = g.flatMap(q => [q[0], q[q.length - 1]]);
    ok(ends.every(([x, y]) => Math.abs(Math.abs(x) - 10) < 1e-3 || Math.abs(Math.abs(y) - 10) < 1e-3 || (f === 'sqrt' && Math.abs(x - h) < 1e-3 && Math.abs(y - k) < 1e-3)), f + ': it ends on the plane\'s edge' + (f === 'sqrt' ? ' or at its endpoint' : ''));
    ok(g.every(q => q.every((pt, i) => !i || Math.hypot(pt[0] - q[i - 1][0], pt[1] - q[i - 1][1]) < 2)), f + ': no spike');
  }
  eq(await page.$$eval('#svg text.fg-eq .fg-sup', n => n.map(x => x.textContent)), ['x − 1'], 'the exponent is raised on the stage');
  eq(await page.$$eval('#eq sup', n => n.map(x => x.textContent)), ['x − 1'], 'and in the side column');
  await set(page, { family: 'quadratic', a: 1, h: 0, k: 1 });
  eq([(await outs(page)).roots, (await outs(page)).factored, (await key(page)).includes('no real roots')], ['none', 'none: no real roots', true], 'no real roots');
  await set(page, { family: 'quadratic', a: 1, h: 0, k: -2 });
  eq([(await outs(page)).roots, (await outs(page)).factored], ['≈ −1.41 and ≈ 1.41', 'none with rational numbers: the roots are irrational'], 'irrational roots');
  await set(page, { family: 'sqrt', a: 1, h: 2, k: 0, x: -5 });
  eq([(await outs(page)).yInt, await page.evaluate(() => window.fg.state.x)], ['none', 2], '√(x − 2): no y-intercept, and the trace point is held to the domain');
  eq(await table(page), ['−1:undefined', '0:undefined', '1:undefined', '2:0', '3:1', '4:≈ 1.41', '5:≈ 1.73'], 'the table says undefined');
  await set(page, { family: 'exp', a: 1, h: 0, k: 10 });
  eq([(await drawn(page, 'fg-graph')).length, (await key(page)).includes('graph off grid')], [0, true], 'a graph wholly off the grid says so');
  await page.selectOption('#family', 'abs');
  eq(await equation(page), 'y = |x| + 10', 'the family select keeps a, h and k');
  ok(/Absolute value.*y = \|x\| \+ 10/.test(await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map(n => n.textContent).join(' '))), 'and announces the change');
  await page.close();
}

// ================= the trace point =================
{
  const page = await open();
  const at = () => page.evaluate(() => { const r = document.querySelector('#trace .fg-knob').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const px = await page.evaluate(() => document.getElementById('svg').getScreenCTM().a * 27);
  const from = await at();
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x - 2.5 * px, from.y + 30, { steps: 6 }); await page.mouse.up();
  eq([await page.evaluate(() => window.fg.state.x), (await key(page)).slice(1, 3)], [1.5, ['x = 1.5', 'y = −3.75']], 'a drag along the curve reads x and y');
  await page.focus('#trace'); await page.keyboard.press('ArrowRight');
  eq((await key(page)).slice(1, 3), ['x = 2', 'y = −3'], 'Right: half a unit');
  await page.keyboard.press('Shift+ArrowRight');
  eq((await key(page)).slice(1, 3), ['x = 4', 'y = 5'], 'Shift+Right: two units');
  await page.keyboard.press('End');
  eq((await key(page)).slice(1, 4), ['x = 10', 'y = 77', 'off the grid'], 'End: the true value, and off the grid');
  const pin = await page.getAttribute('#trace', 'transform');
  eq(pin, 'translate(558 44)', 'the handle waits at the edge of the plane');
  eq(await page.getAttribute('#trace', 'aria-valuetext'), 'Point (10, 77)', 'the handle speaks its point');
  await page.close();
}

// ================= the table =================
{
  const page = await open();
  await page.fill('#first', '2'); await page.keyboard.press('Tab');
  eq((await table(page))[0], '2:−3', 'a first x of one\'s own');
  await set(page, { family: 'quadratic', a: 1, h: 5, k: 0 });
  eq((await table(page))[0], '2:9', 'it stays when h moves');
  await page.click('#centre');
  eq((await table(page))[3], '5:0', 'Center on h');
  await page.fill('#first', '99'); await page.keyboard.press('Tab');
  eq([(await table(page))[0].split(':')[0], await page.inputValue('#first')], ['7', '7'], 'out of range is held');
  await page.fill('#first', ''); await page.keyboard.press('Tab');
  eq((await table(page))[3], '5:0', 'an empty box centers it again');
  await page.close();
}

// ================= the share link =================
{
  const page = await open();
  await set(page, { family: 'exp', a: -2.5, h: 1.5, k: -3, x: -2 });
  await page.fill('#first', '-1'); await page.keyboard.press('Tab');
  await page.uncheck('[data-sim-control="points"] input');
  const url = URL_PAGE + '?sim=' + await page.evaluate(() => StateLink.encodeState(window.simState.payload()));
  const p2 = await open({ url });
  eq(await p2.evaluate(() => window.fg.state), { p: { family: 'exp', a: -2.5, h: 1.5, k: -3 }, x: -2, points: false, start: -1, ch: null, sheet: { seed: 1, count: 6 } }, 'the link brings the same graph');
  eq(await equation(p2), await equation(page), 'the same equation');
  eq(await stored(p2), [], 'opening a link stores nothing');
  const chk = v => p2.evaluate(v => window.simState.check({ schema: 1, values: v }), v);
  eq(await chk({ family: 'zzz', a: 0, h: 99, k: -0.2, x: 400, start: 1e9 }), { ch: null, sheet: { seed: 1, count: 6 }, p: { family: 'quadratic', a: 0.25, h: 10, k: 0 }, x: 10, points: true, start: 7 }, 'junk is clamped');
  await page.close(); await p2.close();
}

// ================= match my graph =================
{
  const C = globalThis.FuncGrapher;
  const page = await open();
  await page.click('#chNew');
  const first = await page.evaluate(() => window.fg.state.ch.seed);
  ok(first >= 1 && first <= 9999, 'New target picks a number');
  const low = await page.evaluate(() => document.querySelector('[data-sim-control="k"]').getBoundingClientRect().bottom);
  ok(low <= 720, `the three sliders are on a 1280x720 screen while a challenge runs (${low})`);
  /* a target of each family by its number, matched with the real controls */
  for (const id of ['linear', 'quadratic', 'abs', 'sqrt', 'cubic', 'exp']) {
    let n = 1; while (C.challenge(n).family !== id) n++;
    const T = C.challenge(n), text = C.equationText(T);
    await page.fill('#chNum', String(n)); await page.keyboard.press('Tab');
    const seen = await page.evaluate(() => document.querySelector('main').innerText + document.getElementById('svg').getAttribute('aria-label') + [...document.querySelectorAll('[role=status]')].map(x => x.textContent).join(' ') + document.getElementById('svg').textContent);
    ok(!seen.includes('y = ' + text.slice(4)) && !seen.includes(C.partsText(C.equationParts(T)).slice(4)) && !(await page.isVisible('#eq')) && !(await page.isVisible('#outs')), `target ${n} (${id}): its equation is nowhere on the page`);
    eq(await equation(page), 'Match the target graph', `target ${n}: the stage asks for a match`);
    ok(onCurve(await drawn(page, 'fg-target'), id, T.a, T.h, T.k), `target ${n}: the band is the target`);
    eq(await page.evaluate(() => [window.fg.state.p.a, window.fg.state.p.h, window.fg.state.p.k]), [1, 0, 0], 'the class starts from the parent');
    await page.selectOption('#family', id);
    for (const [s, from, to, step] of [['h', 0, T.h, 0.5], ['k', 0, T.k, 0.5], ['a', 1, T.a, 0.25]]) {
      await page.focus(slider(s));
      const presses = Math.abs(to - from) / step - (s === 'a' && to < 0 ? 1 : 0);
      for (let i = 0; i < presses; i++) {
        if (await page.evaluate(() => window.fg.state.ch.state) !== 'run') break;
        await page.keyboard.press(to > from ? 'ArrowRight' : 'ArrowLeft');
      }
    }
    eq(await page.evaluate(() => window.fg.state.ch.state), 'matched', `target ${n} (${id}): the sliders reach it`);
    ok(/^It matches: y = /.test(await page.innerText('#chSay')) && (await page.isVisible('#eq')), `target ${n}: Match is reported and the equation is back`);
    ok(/It matches/.test(await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map(x => x.textContent).join(' '))), 'and announced');
  }
  /* passing over the target mid-drag is not a match; letting go on it is */
  let n = 1; while (!(C.challenge(n).family === 'abs' && C.challenge(n).a === 1 && C.challenge(n).k === 0)) n++;
  const T = C.challenge(n);
  await page.selectOption('#family', 'abs');
  await page.evaluate(n => window.fg.start(n), n);
  const b = await page.locator(slider('h')).boundingBox(), at = v => b.x + 14 + (b.width - 28) * (v + 10) / 20, y = b.y + b.height / 2, far = T.h > 0 ? 9 : -9;
  await page.mouse.move(at(0), y); await page.mouse.down();
  let over = false;
  for (let i = 0; i <= 90; i++) { await page.mouse.move(at(far * i / 90), y); over = over || await page.evaluate(h => window.fg.state.p.h === h, T.h); }
  await page.mouse.up();
  eq([over, await page.evaluate(() => window.fg.state.ch.state)], [true, 'run'], 'sweeping past the target does not win');
  await page.mouse.move(at(far), y); await page.mouse.down(); await page.mouse.move(at(T.h), y, { steps: 5 });
  eq(await page.evaluate(() => window.fg.state.ch.state), 'run', 'nor does lying on it before letting go');
  await page.mouse.up();
  eq(await page.evaluate(() => window.fg.state.ch.state), 'matched', 'letting go on it does');
  /* the side column stops saying it matches when the graph moves off, and says it again when it is back */
  await page.focus(slider('k')); await page.keyboard.press('ArrowRight');
  ok(!/It matches/.test(await page.innerText('#chSay')) && /moved off the target/.test(await page.innerText('#chSay')), 'moved off after a match: ' + await page.innerText('#chSay'));
  await page.keyboard.press('ArrowLeft');
  eq(await page.innerText('#chSay'), 'It matches: ' + C.equationText(T), 'and back on it');
  /* a near miss: a line of slope 1/2 or -1/2 with h one step off is a quarter unit out, inside the band; two steps are not */
  let m = 1; while (!(C.challenge(m).family === 'linear' && Math.abs(C.challenge(m).a) === 0.5)) m++;
  const N = C.challenge(m);
  await page.evaluate(n => window.fg.start(n), m); await page.selectOption('#family', 'linear');
  await set(page, { family: 'linear', a: N.a, h: 1, k: N.k });
  await page.focus(slider('h')); await page.keyboard.press('ArrowLeft');
  eq([await equation(page), await page.evaluate(() => window.fg.state.ch.state)], ['Close, but not yet', 'run'], 'a near miss says so, on the stage');
  const said = await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map(x => x.textContent).join(' '));
  ok(/Close, but not yet\.$/.test(said.trim()), 'and aloud, naming no slider: ' + said);
  await page.keyboard.press('ArrowRight');
  eq(await equation(page), 'Match the target graph', 'a step further out and it goes');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  eq(await page.evaluate(() => [window.fg.state.ch.state, document.querySelector('#svg text.fg-eq').textContent.startsWith('y = ')]), ['matched', true], 'the last step is a match');
  eq(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.fg-target')).strokeWidth)), 15, 'the band is as wide as the near miss allows');
  /* Reveal and End */
  await page.selectOption('#family', 'abs');
  await page.evaluate(n => window.fg.start(n), n);
  const link = URL_PAGE + '?sim=' + await page.evaluate(() => StateLink.encodeState(window.simState.payload()));
  await page.click('#chReveal');
  eq([await equation(page), await page.innerText('#chSay')], ['target: ' + C.equationText(T), 'The target is ' + C.equationText(T)], 'Reveal shows the equation');
  ok(await page.isDisabled('#chReveal'), 'and there is nothing more to reveal');
  await page.click('#chEnd');
  eq([await page.$$eval('#curves .fg-target', x => x.length), await equation(page)], [0, 'y = |x|'], 'End takes the target away');
  const p2 = await open({ url: link });
  eq(await p2.evaluate(() => [window.fg.state.ch.seed, window.fg.state.ch.state]), [n, 'run'], 'a link brings the target, still hidden');
  eq(await stored(p2), [], 'and stores nothing');
  await p2.close(); await page.close();
}

// ================= the printed sheet =================
for (const count of [4, 6]) for (const seed of [1, 2, 3, 77, 2026]) {
  const page = await open();
  await page.fill('#shNum', String(seed)); await page.selectOption('#shCount', String(count));
  await page.evaluate(() => window.fg.build());
  const list = globalThis.FuncGrapher.sheet(seed, count), tag = `sheet ${seed} of ${count}`;
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 720, height: 960 });       // 7.5 by 10 in: Letter inside its half-inch margins
  const r = await page.evaluate(() => {
    const bad = [], inside = (e, b, what) => { const q = e.getBoundingClientRect(), o = b.getBoundingClientRect(); if (q.left < o.left - 1 || q.right > o.right + 1 || q.top < o.top - 1 || q.bottom > o.bottom + 1) bad.push(what + ' ' + e.textContent); };
    const pages = [...document.querySelectorAll('#printArea .pk-page')];
    pages.forEach(p => { if (p.getBoundingClientRect().height > 960) bad.push('a page is ' + p.getBoundingClientRect().height); p.querySelectorAll('h1, p, li, b, span, svg').forEach(e => inside(e, p, 'outside its page:')); });
    const pt = [];
    document.querySelectorAll('.fg-one svg').forEach(s => {
      const T = [...s.querySelectorAll('text')];
      T.forEach(t => { inside(t, s, 'outside its graph:'); pt.push(parseFloat(getComputedStyle(t).fontSize) * s.getScreenCTM().a * 0.75); });
      const B = T.map(t => { const b = t.getBBox(), y = Number(t.getAttribute('y')), em = parseFloat(getComputedStyle(t).fontSize); return { l: b.x, r: b.x + b.width, t: y - 0.8 * em, b: y }; });
      B.forEach((p, i) => B.slice(i + 1).forEach(q => { if (p.l < q.r && p.r > q.l && p.t < q.b && p.b > q.t) bad.push('two numbers overlap'); }));
    });
    const paths = [...document.querySelectorAll('.fg-one svg path')].map(p => p.getAttribute('d').split('M').filter(Boolean).map(s => s.split('L').map(q => { const [x, y] = q.split(' ').map(Number); return [(x - 5) / 12 - 10, 10 - (y - 5) / 12]; })));
    return { bad, pages: pages.length, pt: Math.min(...pt), paths, key: [...document.querySelectorAll('.fg-keyl li b')].map(b => b.textContent), sheet: document.querySelector('.fg-sheetpage').textContent };
  });
  eq([r.bad, r.pages], [[], 2], tag + ': everything is inside its place, on a sheet and a key');
  ok(r.pt >= 8.5, `${tag}: the numbers on the axes are 8.5 pt or more (${r.pt.toFixed(1)})`);
  ok(r.paths.length === count && r.paths.every((d, i) => onCurve(d, list[i].family, list[i].a, list[i].h, list[i].k)), tag + ': each graph is drawn as the seed says');
  eq(r.key, list.map((p, i) => `${i + 1}. ` + globalThis.FuncGrapher.equationParts(p).map(q => q.t).join('')), tag + ': the key');
  ok(!list.some(p => r.sheet.includes(globalThis.FuncGrapher.equationParts(p).map(q => q.t).join('').slice(4) + '.')), tag + ': no answer on the sheet');
  if (seed < 3) {
    const file = path.join(os.tmpdir(), `fg-${process.pid}-${count}-${seed}.pdf`);
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    const n = (fs.readFileSync(file, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    fs.unlinkSync(file);
    eq(n, 2, tag + ': two pages in the PDF');
  }
  await page.close();
}

// ================= the snapshot =================
{
  const page = await open();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#shot')]);
  eq(dl.suggestedFilename(), 'quadratic-graph.png', 'Snapshot saves a picture');
  await page.close();
}

// ================= text inside its container =================
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  const page = await open({ width: w, height: h });
  const r = await page.evaluate(() => {
    const bad = []; let n = 0, small = 1e9;
    const svg = document.getElementById('svg'), scale = svg.getScreenCTM().a, panel = document.getElementById('panel');
    /* width as measured; height as the letters stand (a bracket reaches 0.8 em up and 0.22 em down), not the font's line box */
    const box = t => { const b = t.getBBox(), y = Number(t.getAttribute('y')), em = parseFloat(getComputedStyle(t).fontSize); return { l: b.x, t: y - 0.8 * em, r: b.x + b.width, b: y + 0.22 * em, s: t.textContent }; };
    const ticks = [...document.querySelectorAll('#ticks text')].map(box);
    for (const f of ['linear', 'quadratic', 'abs', 'sqrt', 'cubic', 'exp']) for (const a of [-4.75, -2.25, -1, 0.25, 5]) for (const hh of [-10, -9.5, -4.5, 0, 0.5, 9.5]) for (const k of [-9.5, 0, 1, 10]) for (const x of [-9.5, 9.5]) {
      window.fg.set({ family: f, a, h: hh, k, x }); n++;
      const tag = `${f} ${a} ${hh} ${k} ${x}`, T = [...document.querySelectorAll('#key text')], B = T.map(box);
      T.forEach(t => { t.querySelectorAll('tspan').forEach(s => { small = Math.min(small, parseFloat(getComputedStyle(s).fontSize) * scale); }); small = Math.min(small, parseFloat(getComputedStyle(t).fontSize) * scale); });
      B.forEach((b, i) => {
        if (b.l < 4 || b.r > 896 || b.t < 0 || b.b > 600) bad.push(tag + ': "' + b.s + '" leaves the picture ' + JSON.stringify(b));
        if (i < B.length - 1 && b.l < 560) bad.push(tag + ': "' + b.s + '" enters the plane');
        for (let j = i + 1; j < B.length - 1; j++) if (b.l < B[j].r && b.r > B[j].l && b.t < B[j].b && b.b > B[j].t) bad.push(tag + ': "' + b.s + '" and "' + B[j].s + '" overlap');
      });
      if (panel.scrollWidth > panel.clientWidth) bad.push(tag + ': the side column overflows');
      const pr = panel.getBoundingClientRect();
      for (const c of panel.querySelectorAll('dd, dt, td, tbody th, #eq')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > pr.right + 1 || c.scrollWidth > c.clientWidth + 1)) bad.push(tag + ': "' + c.textContent + '" is wider than the side column'); }
      if (bad.length > 5) break;
    }
    for (let i = 0; i < ticks.length; i++) for (let j = i + 1; j < ticks.length; j++) { const p = ticks[i], q = ticks[j]; if (p.l < q.r && p.r > q.l && p.t < q.b && p.b > q.t) bad.push('ticks ' + p.s + ' and ' + q.s + ' overlap'); }
    /* the challenge: every kind of target, running, matched and revealed, with the tallest key */
    let ch = 0;
    for (let seed = 1; seed <= 60; seed++) for (const mode of ['run', 'revealed', 'matched']) {
      window.fg.start(seed); const S = window.fg.state;
      if (mode !== 'run') { S.ch.state = mode; }
      window.fg.set(mode === 'matched' ? { ...S.ch.target, x: 10 } : { family: 'quadratic', a: -4.75, h: -9.5, k: 9.5, x: 9.5 }); ch++;
      const B = [...document.querySelectorAll('#key text')].map(box);
      B.forEach((b, i) => { if (b.l < 4 || b.r > 896 || b.t < 0 || b.b > 600) bad.push(`target ${seed} ${mode}: "${b.s}" leaves the picture`); for (let j = i + 1; j < B.length; j++) if (b.l < B[j].r && b.r > B[j].l && b.t < B[j].b && b.b > B[j].t) bad.push(`target ${seed} ${mode}: "${b.s}" and "${B[j].s}" overlap`); });
      if (panel.scrollWidth > panel.clientWidth) bad.push(`target ${seed} ${mode}: the side column overflows`);
    }
    n += ch;
    ticks.forEach(b => { if (b.l < 16 || b.r > 560 || b.t < 40 || b.b > 586) bad.push('tick ' + b.s + ' leaves the plane'); });
    const read = [...panel.querySelectorAll('dd, dt, td, tbody th, #eq, #ctl .sim-value, #chSay, #eq sup')].filter(e => e.getClientRects().length).map(e => parseFloat(getComputedStyle(e).fontSize));
    return { bad: bad.slice(0, 6), n, small, side: Math.min(...read) };
  });
  ok(r.n === 1620 && !r.bad.length, `${w}x${h}: ${r.n} settings, every text inside its place: ${r.bad.join(' | ')}`);
  ok(r.side >= 24, `${w}x${h}: the side column's values are 24 px or more (${r.side})`);
  if (w !== 1920) ok(r.small >= 24, `${w}x${h}: stage text is 24 px or more (${r.small.toFixed(1)})`);
  await page.close();
}

// ================= a phone, fullscreen, accessibility =================
{
  const page = await open({ width: 360, height: 740 });
  await page.click('#chNew');
  for (const o of [null, { family: 'exp', a: -4.75, h: -9.5, k: -9.5 }, { family: 'quadratic', a: 2.25, h: -9.5, k: -1 }]) {
    if (o) await set(page, o);
    const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(m[0] <= m[1], `360 px: no sideways scroll (${m})`);
  }
  await page.close();
  const fs = await open();
  await fs.click('#full'); await settle(fs, 300);
  ok(await fs.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen') || !!document.fullscreenElement), 'Fullscreen');
  await fs.close();
  /* below 1100 px the column goes under the stage, in fullscreen too, and every slider can be scrolled to and held */
  const f2 = await open({ width: 1024, height: 768 });
  await f2.click('#full'); await settle(f2, 400);
  const g = await f2.evaluate(() => {
    const app = document.getElementById('simApp'), st = document.getElementById('stage').getBoundingClientRect(), pn = document.getElementById('panel').getBoundingClientRect();
    const hit = ['a', 'h', 'k'].map(id => {
      const i = document.querySelector(`[data-sim-control="${id}"] input`); i.scrollIntoView({ block: 'center' });
      const r = i.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i && r.top >= 0 && r.bottom <= innerHeight;
    });
    const scrolled = app.scrollTop; app.scrollTop = 0;
    return { on: app.classList.contains('is-fullscreen'), stage: [Math.round(st.top), Math.round(st.bottom)], panel: Math.round(pn.top), hit, scrolled };
  });
  ok(g.on && g.panel >= g.stage[1] && g.stage[1] <= 768, `fullscreen at 1024x768: the column starts below the stage (stage ${g.stage}, column ${g.panel})`);
  ok(g.hit.every(Boolean) && g.scrolled > 0, `fullscreen at 1024x768: each slider can be scrolled to and is on top (${g.hit}, scrolled ${g.scrolled})`);
  await f2.close();
  for (const dark of [false, true]) {
    const p = await open({ dark });
    /* axe does not read SVG shapes: the curve and the marks against the stage behind them */
    const contrast = await p.evaluate(() => {
      const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number), lin = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      const L = s => { const [r, g, b] = rgb(s).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const back = L(getComputedStyle(document.getElementById('stage')).backgroundColor);
      return [['.fg-graph', 'stroke'], ['.fg-parent', 'stroke'], ['.fg-mark', 'fill'], ['.fg-knob', 'fill'], ['text.fg-eq', 'fill'], ['text.fg-tick', 'fill'], ['#key text:not(.fg-eq)', 'fill']].map(([q, k]) => {
        const c = L(getComputedStyle(document.querySelector('#svg ' + q))[k]);
        return [q, Math.round((Math.max(c, back) + 0.05) / (Math.min(c, back) + 0.05) * 10) / 10];
      });
    });
    ok(contrast.every(c => c[1] >= 4.5), `${dark ? 'dark' : 'light'}: every line and mark stands out from the stage (${JSON.stringify(contrast)})`);
    for (const f of ['quadratic', 'exp']) {
      await set(p, { family: f, a: 2, h: 1, k: -3 });
      if (f === 'exp') await p.click('#chNew');
      const v = await a11yScan(p);
      ok((v.violations || v).length === 0, `axe, ${dark ? 'dark' : 'light'}, ${f}: ${JSON.stringify((v.violations || v).map(x => x.id + ' ' + JSON.stringify(x.nodes || '').slice(0, 200)))}`);
    }
    await p.close();
  }
}

eq(problems, [], 'no console or page errors');
await browser.close();
server.close?.();
console.log(failed ? `function-grapher: ${failed} FAILED, ${passed} passed` : `function-grapher: all ${passed} passed`);
process.exit(failed ? 1 : 0);
