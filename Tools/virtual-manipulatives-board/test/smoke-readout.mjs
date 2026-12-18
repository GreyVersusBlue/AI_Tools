// smoke-readout.mjs — 080's integer counters, live readout and equation mat (improvement list M13).
//
//   node Tools/virtual-manipulatives-board/test/smoke-readout.mjs   (or: npm run test:manipulatives-readout; port 8894)
//
// What this pins:
//   - the readout under the board says what is on it, from pieces added through the palette's [data-add]
//     buttons: x² tiles, x tiles, +1/−1 tiles, counters and base-ten blocks add up into a x² + b x + c in the
//     page's wording ("2x − 3"); a board of counters alone is "Counters: +5 and −3, net +2"; an empty board
//     is "Nothing on the board."; pieces it does not count say so
//   - nothing is cancelled or paired (Devon, 2026-11-03): +1 and −1 counters both stay on the board
//   - the equation mat: a piece is on the side its centre is on, dragged there with the mouse; the readout
//     is "left = right"; Show solution is hidden until asked and hidden again by any change; x = 2, x = −5,
//     x = 3/2, and "No single-variable solution here." for a board that is not a x + b = c
//   - the mat is saved as `mat: true` only while on: a board without it opens with the mat off, one with it
//     opens with the mat on; a wider board (a resize, or the stage) keeps every piece on its side
//   - counters survive a reload, Export board and Import board, and the snapshot paints a disc (its pixels
//     are the disc's yellow, not the #888 fallback); the snapshot with the mat on is taller by the readout
//   - the discs carry their sign as text and a name; axe is clean in both themes with the mat on
//   - no page errors, and nothing leaves the site
//
// Every board here is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8894;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/080-virtual-manipulatives-board.html';
const M = '−';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
page.on('dialog', d => d.accept());

const fresh = async (seed) => {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(s => { localStorage.clear(); Object.entries(s || {}).forEach(([k, v]) => localStorage.setItem(k, v)); }, seed || null);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 250);
};
const readout = () => page.$eval('#readoutText', e => e.textContent);
const solution = () => page.$eval('#readoutSolution', e => (e.hidden ? null : e.textContent));
const add = async (type, n = 1) => { for (let i = 0; i < n; i++) await page.click(`[data-add="${type}"]`); };
const types = () => page.$$eval('#board .piece', ps => ps.map(p => p.getAttribute('data-piece-type')));
const clear = () => page.click('#clearBoardBtn');
const setMat = async (on) => { if ((await page.isChecked('#matToggle')) !== on) await page.click('#matToggle'); await settle(page, 50); };
/** Drags the piece at `index` so its left edge lands `toX` px from the board's left edge, with the mouse. */
const dragTo = async (index, toX) => {
  const box = await page.$eval('#board', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const p = (await page.$$('#board .piece'))[index];
  const r = await p.boundingBox();
  const grabX = r.x + r.width / 2, grabY = r.y + r.height / 2;
  await page.mouse.move(grabX, grabY);
  await page.mouse.down();
  await page.mouse.move(grabX + 40, grabY, { steps: 2 });
  await page.mouse.move(box.x + toX + r.width / 2 + 2, grabY, { steps: 4 });
  await page.mouse.up();
};
/** Drags every piece of `type` to the right half of the board. */
const dragRight = async (type) => {
  const idx = await page.$$eval('#board .piece', (ps, t) => ps.map((p, i) => (p.getAttribute('data-piece-type') === t ? i : -1)).filter(i => i >= 0), type);
  const w = await page.$eval('#board', e => e.clientWidth);
  let k = 0;
  for (const i of idx) { await dragTo(i, Math.round(w * 0.6) + (k % 6) * 50); k++; }
  await settle(page, 80);
};

console.log('Virtual Manipulatives Board — counters, readout and equation mat');

await fresh();
console.log('1. the readout, mat off');
eq(await readout(), 'Nothing on the board.', 'an empty board says so');
ok(await page.$eval('#readout', e => e.getAttribute('aria-live') === 'polite'), 'the readout is a polite live region');
ok(await page.$eval('#showSolutionBtn', e => e.hidden), 'Show solution is not offered with the mat off');
await add('alg-posx2'); await add('alg-negx2'); await add('alg-posx', 2); await add('alg-neg1', 3);
eq(await readout(), `2x ${M} 3`, 'one +x², one −x², two +x and three −1 read "2x − 3"');
eq((await types()).length, 7, 'and nothing was cancelled: all seven tiles are still on the board');
await clear();
await add('alg-posx', 2); await add('alg-pos1', 3);
eq(await readout(), '2x + 3', 'two +x and three +1 read "2x + 3"');
await clear();
await add('ctr-pos', 5); await add('ctr-neg', 3);
eq(await readout(), `Counters: +5 and ${M}3, net +2`, 'five +1 and three −1 counters read as counters with the net');
eq((await types()).filter(t => t.startsWith('ctr-')).length, 8, 'and every counter stays on the board (no zero pairs)');
await clear();
await add('ctr-neg', 4);
eq(await readout(), `Counters: +0 and ${M}4, net ${M}4`, 'four −1 counters: net −4');
await add('alg-negx');
eq(await readout(), `${M}x ${M} 4`, 'a −x tile with the counters reads as an expression: "−x − 4"');
await clear();
await add('hundred'); await add('ten', 2); await add('unit', 3);
eq(await readout(), '123', 'base-ten blocks add their values: 123');
await add('alg-posx2'); await add('alg-posx2'); await add('alg-negx');
eq(await readout(), `2x² ${M} x + 123`, 'x² terms lead, a coefficient of −1 shows as "−x"');
await clear();
await add('pb-hex'); await page.click('[data-add-fraction="4"]');
ok(/^Nothing to add up/.test(await readout()), 'pattern blocks and fraction tiles alone are not counted, and it says so: ' + await readout());
await clear();
eq(await readout(), 'Nothing on the board.', 'Clear board empties the readout');

await add('alg-posxy', 2); await add('alg-negy2'); await add('alg-posy', 3); await add('alg-posx2'); await add('alg-neg1');
eq(await readout(), `x² + 2xy ${M} y² + 3y ${M} 1`, 'WM10: y, y² and xy tiles read in the order x², xy, y², x, y, 1');
await clear();
await add('alg-negxy'); await add('alg-negy', 2); await add('alg-negx');
eq(await readout(), `${M}xy ${M} x ${M} 2y`, 'WM10: negative xy and y tiles read with their signs');
eq((await types()).length, 4, 'and nothing is cancelled');
await clear();

console.log('2. the discs');
await add('ctr-pos'); await add('ctr-neg');
const discs = await page.$$eval('#board .piece', ps => ps.map(p => ({ role: p.getAttribute('role'), name: p.getAttribute('aria-label'),
  sign: p.querySelector('[data-disc]').textContent, disc: p.querySelector('[data-disc]').getAttribute('data-disc'),
  w: p.querySelector('[data-disc]').offsetWidth, radius: getComputedStyle(p.querySelector('[data-disc]')).borderRadius,
  art: !!p.querySelector('[data-cell]') })));
eq(discs.map(d => [d.role, d.name, d.sign, d.disc, d.w, d.art]),
  [['img', 'Integer counter, positive one', '+', 'pos', 30, false], ['img', 'Integer counter, negative one', M, 'neg', 30, false]],
  'a counter is a 30 px disc with its sign as text and a name, and no atlas cell');
ok(discs.every(d => d.radius === '50%'), 'and it is round');
eq(await page.$$eval('[data-add^="ctr-"]', bs => bs.map(b => b.textContent)), ['+1 counter', `${M}1 counter`], 'the palette names them "+1 counter" and "−1 counter"');

console.log('3. the equation mat');
await clear();
await setMat(true);
ok(await page.$eval('#board', e => e.classList.contains('mat')), 'the mat draws its line and "=" on the board');
ok(await page.$eval('#board', e => getComputedStyle(e, '::after').content.includes('=') && getComputedStyle(e, '::after').pointerEvents === 'none'), 'the "=" is CSS and never catches a drag');
eq(await readout(), 'Nothing on the board.', 'an empty board with the mat on still says so');
ok(await page.$eval('#showSolutionBtn', e => !e.hidden), 'Show solution is offered with the mat on');
await add('alg-posx', 2); await add('alg-pos1', 3); await add('ctr-pos', 7);
eq(await readout(), '2x + 10 = 0', 'before dragging, everything is on the left');
await dragRight('ctr-pos');
eq(await readout(), '2x + 3 = 7', 'two +x and three +1 left, seven +1 right: "2x + 3 = 7"');
eq(await solution(), null, 'the solution is hidden until asked');
await page.click('#showSolutionBtn');
eq(await solution(), 'x = 2', 'Show solution: "x = 2"');
ok((await page.$eval('#readout', e => e.textContent)).includes('x = 2'), 'and it is part of the readout line');
await add('unit');
eq(await solution(), null, 'any change hides the solution again');
eq(await readout(), '2x + 4 = 7', 'and the readout follows the change');
await page.click('#showSolutionBtn');
eq(await solution(), 'x = 3/2', 'a fraction answer is reduced: "x = 3/2"');

await clear();
await add('alg-negx'); await add('alg-pos1', 5);
await dragRight('alg-pos1');
eq(await readout(), `${M}x = 5`, 'one −x left and five +1 right: "−x = 5"');
await page.click('#showSolutionBtn');
eq(await solution(), `x = ${M}5`, 'Show solution: "x = −5"');
await clear();
await add('alg-posx2'); await add('alg-pos1', 4); await dragRight('alg-pos1');
eq(await readout(), 'x² = 4', 'an x² board reads "x² = 4"');
await page.click('#showSolutionBtn');
eq(await solution(), 'No single-variable solution here.', 'and is not solved');
await clear();
await add('ctr-pos', 2); await dragRight('ctr-pos');
eq(await readout(), '0 = 2', 'an empty side reads 0');

console.log('4. the mat in a board, and a wider board');
await clear();
await add('alg-posx', 2); await add('alg-pos1', 3); await add('ctr-pos', 7); await dragRight('ctr-pos');
const st = JSON.parse(await page.evaluate(() => localStorage.getItem('vmb_working_v1'))).state;
eq(st.mat, true, 'the working board stores mat: true while the mat is on');
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
ok(await page.isChecked('#matToggle'), 'after a reload the mat is on again');
eq(await readout(), '2x + 3 = 7', 'and the equation is the same');
await page.setViewportSize({ width: 1800, height: 950 }); await settle(page, 300);
eq(await readout(), '2x + 3 = 7', 'a wider board keeps every piece on its side of the "="');
await page.setViewportSize({ width: 1280, height: 950 }); await settle(page, 300);
eq(await readout(), '2x + 3 = 7', 'and so does a narrower one again');
await page.click('#blocksFullscreenBtn'); await settle(page, 400);
eq(await readout(), '2x + 3 = 7', 'on stage the equation is unchanged');
ok(await page.$eval('#pane-blocks', e => e.contains(document.getElementById('readout'))), 'and the readout is on the stage with the board');
await page.click('#blocksFullscreenBtn'); await settle(page, 400);
eq(await readout(), '2x + 3 = 7', 'and after leaving the stage too');
await setMat(false);
eq(JSON.parse(await page.evaluate(() => localStorage.getItem('vmb_working_v1'))).state.mat, undefined, 'with the mat off the board has no mat field');
eq(await readout(), '2x + 10', 'and the readout is one expression again');
ok(await page.$eval('#showSolutionBtn', e => e.hidden), 'and Show solution is put away');
const old = { v: 1, name: '', state: { pieces: [{ type: 'alg-posx', left: 10, top: 10 }, { type: 'unit', left: 900, top: 10 }], line: { min: -10, max: 10, markers: [] } } };
await fresh({ vmb_working_v1: JSON.stringify(old) });
ok(!(await page.isChecked('#matToggle')) && !(await page.$eval('#board', e => e.classList.contains('mat'))), 'a board saved before the mat opens with the mat off');
eq(await readout(), 'x + 1', 'and reads as one expression');

console.log('5. counters through reload, export, import and the snapshot');
await fresh();
await add('ctr-pos', 2); await add('ctr-neg'); await add('alg-posx');
const before = await page.$$eval('#board .piece', ps => ps.map(p => [p.getAttribute('data-piece-type'), p.style.left, p.style.top]));
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
eq(await page.$$eval('#board .piece', ps => ps.map(p => [p.getAttribute('data-piece-type'), p.style.left, p.style.top])), before, 'counters come back after a reload, in place');
eq(await readout(), 'x + 1', 'and the readout is there at once');
await setMat(true);
const text = await downloadText(page, '#exportBoardBtn', { what: 'the board file' });
const file = JSON.parse(text);
eq(file.state.pieces.map(p => p.type), ['ctr-pos', 'ctr-pos', 'ctr-neg', 'alg-posx'], 'Export board writes the counters');
eq(file.state.mat, true, 'and the mat');
await clear(); await setMat(false);
await Promise.all([page.waitForEvent('filechooser').then(c => c.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) })), page.click('#importBoardBtn')]);
await settle(page, 350);
eq(await types(), ['ctr-pos', 'ctr-pos', 'ctr-neg', 'alg-posx'], 'Import board brings the counters back');
ok(await page.isChecked('#matToggle'), 'and the mat');
const hostile = { v: 1, kind: 'vmb-board', name: 'H', state: { pieces: [{ type: 'ctr-pos', left: 5, top: 5 }, { type: 'ctr-zero', left: 5, top: 5 }], line: {}, mat: 'yes' } };
await Promise.all([page.waitForEvent('filechooser').then(c => c.setFiles({ name: 'h.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile)) })), page.click('#importBoardBtn')]);
await settle(page, 350);
eq(await types(), ['ctr-pos'], 'an unknown counter type is dropped');
ok(!(await page.isChecked('#matToggle')), 'and a mat that is not true is off');

await fresh();
await add('ctr-pos'); await add('ctr-neg');
await page.click('#snapshotBoardBtn'); await settle(page, 300);
const px = await page.evaluate(() => {
  const c = document.querySelector('#snapshotPreview canvas'), ctx = c.getContext('2d');
  const board = document.getElementById('board').getBoundingClientRect();
  const at = el => { const r = el.getBoundingClientRect(); return Array.from(ctx.getImageData(Math.round((r.left - board.left + r.width / 2 + 7) * 2), Math.round((r.top - board.top + r.height / 2 + 7) * 2), 1, 1).data); };
  const d = document.querySelectorAll('#board [data-disc]');
  return { pos: at(d[0]), neg: at(d[1]), h: c.height, bh: board.height };
});
const near = (a, b) => a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 12);
ok(near(px.pos, [0xf2, 0xc2, 0x30]), 'the snapshot paints the +1 disc yellow, not the #888 fallback: ' + px.pos);
ok(near(px.neg, [0xb3, 0x26, 0x1e]), 'and the −1 disc red: ' + px.neg);
eq(px.h, Math.round(px.bh * 2), 'without the mat the snapshot is the board alone');
await setMat(true);
await page.click('#snapshotBoardBtn'); await settle(page, 300);
const mat = await page.evaluate(() => {
  const c = document.querySelector('#snapshotPreview canvas'), ctx = c.getContext('2d');
  const b = document.getElementById('board');
  const mid = Math.round(b.getBoundingClientRect().width), y = Math.round(b.getBoundingClientRect().height * 0.2) * 2;
  const stripDark = Array.from(ctx.getImageData(0, c.height - 96, Math.min(600, c.width), 96).data).filter((v, i) => i % 4 === 0 && v < 100).length;
  return { line: Array.from(ctx.getImageData(mid, y, 1, 1).data), h: c.height, bh: b.getBoundingClientRect().height, stripDark };
});
ok(mat.line[0] < 200, 'with the mat on the snapshot draws the dividing line: ' + mat.line);
eq(mat.h, Math.round((mat.bh + 48) * 2), 'and is taller by the readout strip');
ok(mat.stripDark > 50, 'and the strip has the readout written in it');

console.log('6. accessibility');
for (const theme of ['light', 'dark']) {
  await page.addInitScript(t => { try { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false })); } catch (e) {} }, theme);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' }); await settle(page, 300);
  await setMat(true);
  if (!(await page.$$('#board .piece')).length) { await add('ctr-pos'); await add('ctr-neg'); await add('alg-posx'); }
  await page.click('#showSolutionBtn');
  const v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe: no serious or critical violations in the ${theme} theme with counters and the mat`);
}

ok(page.__errs.length === 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 4)));
ok(page.__blocked.length === 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked.slice(0, 4)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
