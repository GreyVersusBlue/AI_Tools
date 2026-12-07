// smoke-transformations-board.mjs — the page of 138 Transformations Board (improvement list M19, part 1), in Chromium.
//
//   node Tools/transformations-board/test/smoke-transformations-board.mjs   (npm run test:transformations-board)
//
// Pins: a first visit stores nothing; three clicks near (1, 2), (4, 2) and (1, 5) snap to those lattice points and a
// click on A closes the triangle; each reflection (x-axis, y-axis, y = x, y = −x, x = 3, y = −1/2) and the translation
// (3, −2) gives the table text "A(1, 2) → A′(…)", the rule and the sentence in the readout and above the board, area
// 4.5 → 4.5, the orientation line, and an image polygon whose corners READ OFF THE SVG are the expected points; the
// mirror line or translation arrow is drawn; the live region names every image vertex; a drag moves a vertex to the
// nearest lattice point and moves its image; Undo puts it back; the keyboard path: the Add point form (a fraction
// typed in it stays exact), Enter on A to close, arrow keys nudge a vertex by 1, Delete removes one; bad input is
// refused with a message; fractions or decimals as a setting, which persists in transb_settings_v1 with no polygon in
// it; at 1280x720 a grid unit is at least 28 px and every number and label on the board at least 24 px.
//
// TEXT INSIDE ITS CONTAINER (the Operator's rule): for every one of the seven transformations, with coordinates
// beside the vertices off and on, at 1280x720, 1920x1080 and 1024x768, every text element on the board is inside
// the board and no two overlap (measured with getBoundingClientRect, nothing guessed), every table cell and readout
// line fits its box, the rule above the board fits its box, and no button's text overflows it. Run it under
// FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// Then: axe finds nothing serious in light and dark, empty and transformed; 360 px has no sideways scroll; no console
// errors. Printing is part 2 (there is no print yet).
//
// Port 9181. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9181;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/138-transformations-board.html`;
const KEY = 'transb_settings_v1';
const M = '−', P = '′', AR = '→';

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
  }, [!!opts.dark]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 80);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const rows = page => page.$$eval('#vbody tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent).join(' ')));
const readout = page => page.$$eval('#readout p', ps => ps.map(p => p.textContent));
const live = async page => { await settle(page, 90); return page.textContent('#live'); };
/* a board point (grid units) in page pixels */
const at = (page, x, y) => page.evaluate(([x, y]) => {
  const svg = document.getElementById('svg'); const p = svg.createSVGPoint(); p.x = x * 40; p.y = -y * 40;
  const q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y };
}, [x, y]);
const clickAt = async (page, x, y) => { const p = await at(page, x, y); await page.mouse.click(p.x, p.y); await settle(page, 40); };
/* the corners of a drawn polygon, read off its path (grid units, rounded to 1/1000) */
const corners = (page, sel) => page.$eval(sel, n => {
  const d = n.getAttribute('d') || ''; const nums = d.match(/-?[\d.]+/g) || []; const out = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push([Math.round(+nums[i] / 40 * 1000) / 1000, Math.round(-nums[i + 1] / 40 * 1000) / 1000 + 0]);
  return out;
});
const minus = s => String(s).replace(/-/g, M);
const pt = (n, [x, y]) => `${n}(${minus(x)}, ${minus(y)})`;

const OPS = [
  { name: 'x-axis', axis: 'x', img: [[1, -2], [4, -2], [1, -5]], rule: `(x, y) ${AR} (x, ${M}y)`, words: 'Reflection over the x-axis', guide: '.tb-mirror' },
  { name: 'y-axis', axis: 'y', img: [[-1, 2], [-4, 2], [-1, 5]], rule: `(x, y) ${AR} (${M}x, y)`, words: 'Reflection over the y-axis', guide: '.tb-mirror' },
  { name: 'y = x', axis: 'y=x', img: [[2, 1], [2, 4], [5, 1]], rule: `(x, y) ${AR} (y, x)`, words: 'Reflection over the line y = x', guide: '.tb-mirror' },
  { name: 'y = −x', axis: 'y=-x', img: [[-2, -1], [-2, -4], [-5, -1]], rule: `(x, y) ${AR} (${M}y, ${M}x)`, words: `Reflection over the line y = ${M}x`, guide: '.tb-mirror' },
  { name: 'x = 3', axis: 'x=a', val: '3', img: [[5, 2], [2, 2], [5, 5]], rule: `(x, y) ${AR} (6 ${M} x, y)`, words: 'Reflection over the line x = 3', guide: '.tb-mirror' },
  { name: 'y = −1/2', axis: 'y=b', val: '-1/2', img: [[1, -3], [4, -3], [1, -6]], rule: `(x, y) ${AR} (x, ${M}1 ${M} y)`, words: `Reflection over the line y = ${M}0.5`, guide: '.tb-mirror' },
  { name: 'translate (3, −2)', dx: '3', dy: '-2', img: [[4, 0], [7, 0], [4, 3]], rule: `(x, y) ${AR} (x + 3, y ${M} 2)`, words: 'Translation 3 units right and 2 units down', guide: '.tb-arrow' },
];
async function applyOp(page, op) {
  if (op.dx !== undefined) {
    await page.check('#panelTranslate');
    await page.fill('#valDx', op.dx); await page.fill('#valDy', op.dy);
    await page.click('#translateBtn');
  } else {
    await page.check('#panelReflect');
    if (op.axis === 'x=a') await page.fill('#valA', op.val);
    if (op.axis === 'y=b') await page.fill('#valB', op.val);
    await page.check(`input[name="axis"][value="${op.axis}"]`);
    await page.click('#reflectBtn');
  }
  await settle(page, 60);
}
const TRI = [[1, 2], [4, 2], [1, 5]];

/* ---------- draw by clicking, close, each transformation ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  ok(/vertex A/.test(await page.textContent('#status')), 'the status line says to add vertex A');
  ok(await page.isDisabled('#reflectBtn') && await page.isDisabled('#translateBtn'), 'nothing to transform until the polygon is closed');

  await clickAt(page, 1.3, 1.8);
  await clickAt(page, 3.7, 2.4);
  ok(await page.isDisabled('#closeBtn'), 'Close polygon waits for three vertices');
  await clickAt(page, 0.8, 5.2);
  eq(await rows(page), ['A(1, 2)', 'B(4, 2)', 'C(1, 5)'], 'three clicks snap to (1, 2), (4, 2) and (1, 5)');
  eq(await corners(page, '.tb-pre'), TRI, 'the drawn path goes through the snapped points');
  ok(!(await page.isDisabled('#closeBtn')), 'Close polygon is on at three vertices');
  await clickAt(page, 4, 4);
  await page.fill('#addX', '4'); await page.fill('#addY', '4'); await page.press('#addY', 'Enter'); await settle(page, 30);
  ok(/already at that point/.test(await page.textContent('#status')) && (await rows(page)).length === 4, 'a second vertex on the same point is refused, with a message');
  await page.fill('#addX', ''); await page.fill('#addY', '');
  await page.click('#undoBtn'); await settle(page, 40);
  eq((await rows(page)).length, 3, 'Undo takes the fourth vertex off');
  await clickAt(page, 1, 2);
  ok(/^Closed: polygon ABC, area 4\.5\./.test(await page.textContent('#status')), 'clicking A closes the polygon and gives its area: ' + await page.textContent('#status'));
  eq(await readout(page), ['Area: 4.5 square units', 'Perimeter: 10.24 units (to 2 decimals)', 'Pick a reflection or a translation, then press its button.'], 'the readout before a transformation');
  eq(await page.getAttribute('.tb-pre', 'd').then(d => / Z$/.test(d)), true, 'the polygon is drawn closed');

  for (const op of OPS) {
    await applyOp(page, op);
    eq(await rows(page), TRI.map((p, i) => `${pt('ABC'[i], p)} ${AR} ${pt('ABC'[i] + P, op.img[i])}`), `${op.name}: the table`);
    const r = await readout(page);
    eq(r.slice(0, 5), [op.words, 'Rule: ' + op.rule, `Area: 4.5 ${AR} 4.5 square units`, `Perimeter: 10.24 ${AR} 10.24 units (to 2 decimals)`,
      op.dx !== undefined ? 'Orientation: the same' : 'Orientation: reversed (the letters run the other way round)'], `${op.name}: the readout`);
    eq(await page.textContent('#stageRule'), `${op.words}:  ${op.rule}`, `${op.name}: the sentence and rule above the board`);
    eq(await corners(page, '.tb-img'), op.img, `${op.name}: the image polygon's corners on the board`);
    ok(await page.$(op.guide) !== null, `${op.name}: the ${op.guide === '.tb-arrow' ? 'translation arrow' : 'mirror line'} is drawn`);
    eq(await page.getAttribute('.tb-pre', 'stroke-dasharray'), '14 9', `${op.name}: the pre-image is dashed`);
    eq(await page.$$eval('.tb-label-img', ts => ts.map(t => t.textContent)), ['A' + P, 'B' + P, 'C' + P], `${op.name}: primed labels on the board`);
    const said = await live(page);
    ok(said.startsWith(op.words + '. ') && ['A', 'B', 'C'].every(n => said.includes(n + P + ' at ')), `${op.name}: the live region reads the result (${said})`);
  }
  /* the mirror line for x = 3 sits at x = 3 */
  await applyOp(page, OPS[4]);
  eq(await page.$eval('.tb-mirror', l => [l.getAttribute('x1'), l.getAttribute('x2')]), ['120', '120'], 'the line x = 3 is drawn at x = 3');
  await page.click('#clearOpBtn'); await settle(page, 40);
  eq(await rows(page), ['A(1, 2)', 'B(4, 2)', 'C(1, 5)'], 'Clear transformation leaves the polygon');
  eq(await corners(page, '.tb-img'), [], 'and takes the image away');
  await page.click('#undoBtn'); await settle(page, 40);
  eq((await rows(page))[0], `A(1, 2) ${AR} A${P}(5, 2)`, 'Undo brings the transformation back');
  const st = await stored(page);
  eq(Object.keys(st), [KEY], 'only the settings key is stored');
  eq(Object.keys(JSON.parse(st[KEY])).sort(), ['coords', 'numbers', 'panel'], 'it holds the options (the panel was switched) and nothing about the polygon');
  await page.close();
}

/* ---------- drag, undo, keyboard ---------- */
{
  const page = await open();
  await page.click('#exampleBtn'); await settle(page, 40);
  await applyOp(page, OPS[1]);
  const b = await at(page, 4, 2);
  await page.mouse.move(b.x, b.y); await page.mouse.down();
  const to = await at(page, 6.3, 3.2);
  await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up(); await settle(page, 60);
  eq((await rows(page))[1], `B(6, 3) ${AR} B${P}(${M}6, 3)`, 'a drag moves B to the nearest lattice point (6, 3), and B′ follows');
  eq(await corners(page, '.tb-pre'), [[1, 2], [6, 3], [1, 5]], 'the drawn polygon moved too');
  eq(await page.getAttribute('.tb-handle:nth-child(2)', 'aria-label').then(s => s.startsWith('Vertex B at 6, 3.')), true, 'the handle\'s name says where it is now');
  ok((await readout(page))[2] === `Area: 7.5 ${AR} 7.5 square units`, 'the area follows the drag: ' + (await readout(page))[2]);
  await page.click('#undoBtn'); await settle(page, 40);
  eq((await rows(page))[1], `B(4, 2) ${AR} B${P}(${M}4, 2)`, 'Undo puts B back at (4, 2)');

  /* the keyboard: nudge, delete */
  await page.focus('.tb-handle:nth-child(2)');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp'); await settle(page, 60);
  eq((await rows(page))[1], `B(5, 3) ${AR} B${P}(${M}5, 3)`, 'Right then Up moves B by one each way');
  ok(/^B at 5, 3\. B′ at negative 5, 3\.$/.test(await live(page)), 'the live region reads the nudge and the image: ' + await page.textContent('#live'));
  eq(await page.evaluate(() => document.activeElement.getAttribute('aria-label').slice(0, 17)), 'Vertex B at 5, 3.', 'focus stays on B');
  ok(!(await page.isDisabled('#removeBtn')), 'a nudged vertex is selected, so Remove vertex is on');
  await page.click('#clearAllBtn'); await settle(page, 40);
  eq(await rows(page), [], 'Clear all empties the board');

  /* the Add point form, a fraction in it, Enter on A */
  await page.fill('#addX', '-2'); await page.fill('#addY', '1'); await page.press('#addY', 'Enter');
  await page.fill('#addX', '3'); await page.fill('#addY', '1/2'); await page.press('#addY', 'Enter');
  await page.fill('#addX', '0'); await page.fill('#addY', '4'); await page.press('#addY', 'Enter');
  await settle(page, 40);
  eq(await rows(page), [`A(${M}2, 1)`, 'B(3, 0.5)', 'C(0, 4)'], 'the Add point form adds three points; 1/2 stays exact (0.5)');
  eq(await page.evaluate(() => document.activeElement.id), 'addX', 'focus goes back to x for the next point');
  await page.fill('#addX', '11'); await page.fill('#addY', '0'); await page.press('#addY', 'Enter'); await settle(page, 30);
  ok(/from −10 to 10/.test(await page.textContent('#status')) && (await rows(page)).length === 3, 'a point off the board is refused with a message');
  await page.fill('#addX', 'abc'); await page.press('#addX', 'Enter'); await settle(page, 30);
  ok((await page.getAttribute('#status', 'class')).includes('err') && (await rows(page)).length === 3, 'junk is refused with a message');
  await page.fill('#addX', ''); await page.fill('#addY', '');
  await page.focus('.tb-handle:nth-child(1)'); await page.keyboard.press('Enter'); await settle(page, 40);
  ok(/^Closed: polygon ABC/.test(await page.textContent('#status')), 'Enter on A closes the polygon');
  await page.check('#panelTranslate');
  await page.fill('#valDx', '1/2'); await page.fill('#valDy', '-3'); await page.click('#translateBtn'); await settle(page, 40);
  eq(await rows(page), [`A(${M}2, 1) ${AR} A${P}(${M}1.5, ${M}2)`, `B(3, 0.5) ${AR} B${P}(3.5, ${M}2.5)`, `C(0, 4) ${AR} C${P}(0.5, 1)`], 'a translation by 1/2 is exact');
  eq((await readout(page)).slice(0, 2), ['Translation 0.5 units right and 3 units down', `Rule: (x, y) ${AR} (x + 0.5, y ${M} 3)`], 'its rule');
  await page.fill('#valDx', 'two'); await page.click('#translateBtn'); await settle(page, 30);
  ok(/numbers from −20 to 20/.test(await page.textContent('#status')), 'a bad translation is refused with a message');
  await page.check('#panelReflect'); await page.check('#axXA'); await page.fill('#valA', '12'); await page.click('#reflectBtn'); await settle(page, 30);
  ok(/from −10 to 10/.test(await page.textContent('#status')) && (await readout(page))[0].startsWith('Translation'), 'a mirror line off the board is refused and the last transformation stays');

  /* fractions as a setting */
  await page.selectOption('#optNumbers', 'fraction'); await settle(page, 40);
  eq((await rows(page))[1], `B(3, 1/2) ${AR} B${P}(7/2, ${M}5/2)`, 'the fraction setting shows halves as fractions');
  eq(JSON.parse((await stored(page))[KEY]), { coords: false, numbers: 'fraction', panel: 'reflect' }, 'the options are stored, and nothing else');

  /* Delete on a focused vertex */
  await page.focus('.tb-handle:nth-child(3)'); await page.keyboard.press('Delete'); await settle(page, 40);
  eq(await rows(page), [`A(${M}2, 1)`, 'B(3, 1/2)'], 'Delete removes C; with two vertices the polygon is open and the image goes');
  await page.close();
}

/* ---------- a square: an exact perimeter; three points on a line: no orientation line ---------- */
{
  const page = await open();
  for (const [x, y] of [[0, 0], [3, 0], [3, 3], [0, 3]]) { await page.fill('#addX', String(x)); await page.fill('#addY', String(y)); await page.press('#addY', 'Enter'); }
  await page.click('#closeBtn'); await applyOp(page, OPS[0]);
  eq((await readout(page)).slice(2, 4), [`Area: 9 ${AR} 9 square units`, `Perimeter: 12.00 ${AR} 12.00 units`], 'a 3 by 3 square: an exact perimeter is not called rounded');
  await page.click('#clearAllBtn');
  for (const [x, y] of [[0, 0], [1, 1], [2, 2]]) { await page.fill('#addX', String(x)); await page.fill('#addY', String(y)); await page.press('#addY', 'Enter'); }
  await page.click('#closeBtn'); await applyOp(page, OPS[0]);
  ok(!(await readout(page)).some(l => l.startsWith('Orientation')), 'three points on a line (area 0) get no orientation line');
  await page.close();
}

/* ---------- the options persist; the polygon does not ---------- */
{
  const page = await open();
  await page.check('#optCoords'); await page.check('#panelTranslate'); await settle(page, 30);
  await page.click('#exampleBtn'); await settle(page, 40);
  eq(await page.$$eval('.tb-label-pre', ts => ts.map(t => t.textContent)), ['A(1, 2)', 'B(4, 2)', 'C(1, 5)'], 'coordinates beside the vertices when asked');
  await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 60);
  ok(await page.isChecked('#optCoords') && await page.isChecked('#panelTranslate') && !(await page.isHidden('#translatePanel')), 'the options and the open panel come back after a reload');
  eq(await rows(page), [], 'the polygon does not');
  await page.close();
}

/* ---------- projector sizes at 1280x720 ---------- */
for (const dark of [false, true]) {
  const page = await open({ width: 1280, height: 720, dark });
  await page.click('#exampleBtn'); await applyOp(page, OPS[2]);
  const m = await page.evaluate(() => {
    const svg = document.getElementById('svg'), c = svg.getScreenCTM(), unit = 40 * c.a, small = [];
    for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * t.getScreenCTM().a; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
    const css = [...document.querySelectorAll('#readout p:not(.note), #vbody td, #stageRule')].map(n => parseFloat(getComputedStyle(n).fontSize)).filter(x => x < 24);
    return { unit, small, css };
  });
  ok(m.unit >= 28, `${dark ? 'dark' : 'light'} 1280x720: a grid unit is ${m.unit.toFixed(1)} px (at least 28)`);
  eq(m.small, [], `${dark ? 'dark' : 'light'} 1280x720: every number and label on the board is at least 24 px`);
  eq(m.css, [], `${dark ? 'dark' : 'light'} 1280x720: the rule, the readout and the table are at least 24 px`);
  await page.close();
}

/* ---------- text inside its container, every transformation, three sizes ---------- */
const layout = page => page.evaluate(() => {
  const out = { outside: [], overlap: [], overflow: [] };
  const svg = document.getElementById('svg').getBoundingClientRect();
  const texts = [...document.querySelectorAll('#svg text')].filter(t => t.getAttribute('display') !== 'none');
  const boxes = texts.map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  for (const b of boxes) if (b.r.left < svg.left - 0.5 || b.r.right > svg.right + 0.5 || b.r.top < svg.top - 0.5 || b.r.bottom > svg.bottom + 0.5) out.outside.push(b.t);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, b = boxes[j].r;
    if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlap.push(boxes[i].t + ' / ' + boxes[j].t);
  }
  for (const n of document.querySelectorAll('#vbody td, #readout p, #stageRule, button, .area-controls label, .area-controls legend, h1, .sub')) {
    if (n.offsetParent === null || n.closest('.sr-only')) continue;   /* hidden, or clipped to 1 px on purpose for screen readers */
    if (n.scrollWidth > n.clientWidth + 1) out.overflow.push((n.id || n.tagName) + ': ' + n.textContent.slice(0, 40) + ' (' + n.scrollWidth + ' > ' + n.clientWidth + ')');
  }
  /* each results line stays inside the results card */
  const card = document.querySelector('.results-sheet').getBoundingClientRect();
  for (const n of document.querySelectorAll('#readout p, #vtable')) { const r = n.getBoundingClientRect(); if (r.right > card.right + 0.5 || r.left < card.left - 0.5) out.overflow.push('outside the results card: ' + n.textContent.slice(0, 40)); }
  return out;
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  for (const coords of [false, true]) {
    if (coords) await page.check('#optCoords');
    await page.click('#exampleBtn'); await settle(page, 30);
    const states = [{ name: 'no transformation' }].concat(OPS);
    for (const op of states) {
      if (op.axis || op.dx) await applyOp(page, op); else { await page.evaluate(() => document.getElementById('clearOpBtn').click()); await settle(page, 30); }
      const r = await layout(page);
      const tag = `${w}x${h} ${coords ? 'coordinates on' : 'letters only'} ${op.name}`;
      eq(r.outside, [], `${tag}: every text on the board is inside it`);
      eq(r.overlap, [], `${tag}: no two texts on the board overlap`);
      eq(r.overflow, [], `${tag}: every cell, line and button fits its box`);
    }
  }
  await page.close();
}

/* ---------- 360 px, themes, axe ---------- */
for (const dark of [false, true]) {
  for (const filled of [false, true]) {
    const page = await open({ dark });
    if (filled) { await page.click('#exampleBtn'); await applyOp(page, OPS[3]); await page.focus('.tb-handle:nth-child(1)'); }
    const bad = await a11yScan(page);
    ok(bad.length === 0, `axe: nothing serious (${dark ? 'dark' : 'light'}, ${filled ? 'reflected' : 'empty'}): ${JSON.stringify(bad).slice(0, 300)}`);
    await page.close();
  }
}
for (const filled of [false, true]) {
  const page = await open({ width: 360, height: 740 });
  if (filled) { await page.click('#exampleBtn'); await applyOp(page, OPS[6]); }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `360 px has no sideways scroll (${filled ? 'translated' : 'empty'}, over by ${over})`);
  await page.close();
}

ok(problems.length === 0, 'no console errors: ' + problems.join(' | '));
await browser.close();
server.close && server.close();
console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
