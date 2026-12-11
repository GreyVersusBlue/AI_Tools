// smoke-transformations-board.mjs — the page of 138 Transformations Board (improvement list M19, parts 1 and 2), in Chromium.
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
// errors.
//
// PART 2 (AI-260): rotation 90° counterclockwise, 180°, 90° clockwise and 270° about the origin, and 90° about a center
// PICKED ON THE GRID (Pick the center, a click on (1, 1), the ringed cross drawn there before Rotate is pressed, the arc
// and spokes after); dilation by 2 (area 4.5 → 18, "scale factor 2, area × 4", a ray per vertex) and by the 1/2 quick
// button about (1, 2) (2.5 and 3.5, then 5/2 and 7/2 as fractions); a chain (reflect over the y-axis, then "Translate the
// image" (1, 0): A″(0, 2), the steps list, one rule for the chain), Undo last step, Undo, six steps at most, faint
// images between; a zero factor, a center off the board and Escape while picking. Every image corner is read off the
// SVG. Print board: off until the polygon is closed, one .tb-print sheet in #printArea (a direct child of <body>) with
// the board copy, the readout and the table, every line of it inside the sheet in print media, a six-step chain with
// coordinates included; Preview board opens the print kit's dialog; Snapshot saves a PNG (2200 px wide). The layout
// sweep covers every new move and a chain, and each label sits within one grid unit of its vertex. The old part 1
// line "Pick a reflection or a translation" became "Pick a move" (four kinds now): a deliberate edit.
//
// AI-270 (the AI-260 verifier's two faults): the example triangle dilated by 0.1 four times and then 1/7, 1/9 or 3/7
// adds the step and the readout and table update with no console error (the page used to stop); a step whose numbers
// would be too long to show exactly (0.999999 twice) is refused with a message; and the longest six-step coordinates
// found, in both number styles, stay inside the Results card at 1280x720, 1024x768, 1920x1080 and 360 px with no
// sideways scroll, and inside the printed sheet. Run under DejaVu too, as above.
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
/* (a press on a button scrolls the page, so the point is scrolled into the window first) */
const at = (page, x, y) => page.evaluate(([x, y]) => {
  const svg = document.getElementById('svg'); const p = svg.createSVGPoint(); p.x = x * 40; p.y = -y * 40;
  let q = p.matrixTransform(svg.getScreenCTM());
  if (q.y < 20 || q.y > innerHeight - 20) { scrollBy(0, q.y - innerHeight / 2); q = p.matrixTransform(svg.getScreenCTM()); }
  return { x: q.x, y: q.y };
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
/* part 2: rotations and dilations; c is a center [x, y] or absent for the origin */
const OPS2 = [
  { name: 'rotate 90° counterclockwise', deg: 90, dir: 'ccw', img: [[-2, 1], [-2, 4], [-5, 1]], rule: `(x, y) ${AR} (${M}y, x)`, words: 'Rotation 90° counterclockwise about the origin', guide: '.tb-turn' },
  { name: 'rotate 180°', deg: 180, dir: 'ccw', img: [[-1, -2], [-4, -2], [-1, -5]], rule: `(x, y) ${AR} (${M}x, ${M}y)`, words: 'Rotation 180° about the origin', guide: '.tb-turn' },
  { name: 'rotate 90° clockwise', deg: 90, dir: 'cw', img: [[2, -1], [2, -4], [5, -1]], rule: `(x, y) ${AR} (y, ${M}x)`, words: 'Rotation 90° clockwise about the origin', guide: '.tb-turn' },
  { name: 'rotate 270° counterclockwise', deg: 270, dir: 'ccw', img: [[2, -1], [2, -4], [5, -1]], rule: `(x, y) ${AR} (y, ${M}x)`, words: 'Rotation 270° counterclockwise about the origin', guide: '.tb-turn' },
  { name: 'rotate 90° counterclockwise about (1, 1)', deg: 90, dir: 'ccw', c: ['1', '1'], img: [[0, 1], [0, 4], [-3, 1]], rule: `(x, y) ${AR} (2 ${M} y, x)`, words: 'Rotation 90° counterclockwise about the point (1, 1)', guide: '.tb-turn' },
  { name: 'dilate 2 about the origin', k: '2', img: [[2, 4], [8, 4], [2, 10]], rule: `(x, y) ${AR} (2x, 2y)`, words: 'Dilation by a scale factor of 2 centered at the origin (an enlargement)', guide: '.tb-ray',
    area: `Area: 4.5 ${AR} 18 square units (scale factor 2, area × 4)`, perim: `Perimeter: 10.24 ${AR} 20.49 units (to 2 decimals)` },
  { name: 'dilate 1/2 about (1, 2)', k: '1/2', c: ['1', '2'], img: [[1, 2], [2.5, 2], [1, 3.5]], rule: `(x, y) ${AR} (0.5x + 0.5, 0.5y + 1)`, words: 'Dilation by a scale factor of 0.5 centered at the point (1, 2) (a reduction)', guide: '.tb-ray',
    area: `Area: 4.5 ${AR} 1.125 square units (scale factor 0.5, area × 0.25)`, perim: `Perimeter: 10.24 ${AR} 5.12 units (to 2 decimals)` },
];
async function setCentre(page, c) {
  if (!c) { await page.check('#cenO'); return; }
  await page.check('#cenP'); await page.fill('#valCx', c[0]); await page.fill('#valCy', c[1]);
}
async function applyOp(page, op, chain = false) {
  const btn = chain ? 'ImgBtn' : 'Btn';
  if (op.dx !== undefined) {
    await page.check('#panelTranslate');
    await page.fill('#valDx', op.dx); await page.fill('#valDy', op.dy);
    await page.click('#translate' + btn);
  } else if (op.deg) {
    await page.check('#panelRotate');
    await page.check(`#ang${op.deg}`); await page.check(op.dir === 'cw' ? '#dirCw' : '#dirCcw');
    await setCentre(page, op.c);
    await page.click('#rotate' + btn);
  } else if (op.k) {
    await page.check('#panelDilate');
    await page.fill('#valK', op.k);
    await setCentre(page, op.c);
    await page.click('#dilate' + btn);
  } else {
    await page.check('#panelReflect');
    if (op.axis === 'x=a') await page.fill('#valA', op.val);
    if (op.axis === 'y=b') await page.fill('#valB', op.val);
    await page.check(`input[name="axis"][value="${op.axis}"]`);
    await page.click('#reflect' + btn);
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
  eq(await readout(page), ['Area: 4.5 square units', 'Perimeter: 10.24 units (to 2 decimals)', 'Pick a move, then press its button.'], 'the readout before a transformation');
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
  eq(await rows(page), ['A(1, 2)', 'B(4, 2)', 'C(1, 5)'], 'Clear transformations leaves the polygon');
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


/* =========================== PART 2 (AI-260) =========================== */

/* ---------- every rotation and dilation on the example triangle ---------- */
{
  const page = await open();
  await page.click('#exampleBtn'); await settle(page, 40);
  for (const op of OPS2) {
    await applyOp(page, op);
    eq(await rows(page), TRI.map((p, i) => `${pt('ABC'[i], p)} ${AR} ${pt('ABC'[i] + P, op.img[i])}`), `${op.name}: the table`);
    eq((await readout(page)).slice(0, 5), [op.words, 'Rule: ' + op.rule, op.area || `Area: 4.5 ${AR} 4.5 square units`, op.perim || `Perimeter: 10.24 ${AR} 10.24 units (to 2 decimals)`, 'Orientation: the same'], `${op.name}: the readout`);
    eq(await page.textContent('#stageRule'), `${op.words}:  ${op.rule}`, `${op.name}: above the board`);
    eq(await corners(page, '.tb-img'), op.img, `${op.name}: the image polygon's corners on the board`);
    ok(await page.$(op.guide) !== null, `${op.name}: its guide (${op.guide}) is drawn`);
    eq(await page.$$eval('.tb-label-img', ts => ts.map(t => t.textContent)), ['A' + P, 'B' + P, 'C' + P], `${op.name}: primed labels`);
    const said = await live(page);
    ok(said.startsWith(op.words + '. ') && ['A', 'B', 'C'].every(n => said.includes(n + P + ' at ')), `${op.name}: the live region reads the result (${said})`);
    eq(await page.$$eval('#stepsList li', l => l.map(x => x.textContent)), [op.words], `${op.name}: one step in the list`);
  }
  /* the center's mark sits on the center; a dilation draws a ray through each vertex */
  await applyOp(page, OPS2[4]);
  eq(await page.$eval('.tb-centre', c => [c.getAttribute('cx'), c.getAttribute('cy')]), ['40', '-40'], 'rotation about (1, 1): the center is marked at (1, 1)');
  eq(await page.$$eval('.tb-spoke', l => l.length), 2, 'and two spokes go to a vertex and its image');
  await applyOp(page, OPS2[5]);
  eq(await page.$$eval('.tb-ray', l => l.length), 3, 'dilation: a ray through each of the three vertices');
  /* a factor of 3 puts C′ off the board: said, and the table marks it */
  await applyOp(page, { k: '3' });
  ok((await readout(page)).includes(`B${P}, C${P} are off the board (the grid runs from ${M}10 to 10).`), 'a dilation by 3 says B′ and C′ are off the board: ' + (await readout(page)).join(' | '));
  eq((await rows(page)).slice(1), [`B(4, 2) ${AR} B${P}(12, 6)`, `C(1, 5) ${AR} C${P}(3, 15)`], 'and the table still gives B′(12, 6) and C′(3, 15)');
  eq(await page.$$eval('#vbody td.img', tds => tds.map(td => td.classList.contains('off'))), [false, true, true], 'and marks them off the board');
  /* the 1/2 quick button, then fractions as a setting */
  await page.check('#panelDilate'); await page.click('#kHalf');
  eq(await page.inputValue('#valK'), '1/2', 'the 1/2 quick button fills the factor');
  await setCentre(page, ['1', '2']); await page.click('#dilateBtn'); await settle(page, 40);
  await page.selectOption('#optNumbers', 'fraction'); await settle(page, 40);
  eq(await rows(page), [`A(1, 2) ${AR} A${P}(1, 2)`, `B(4, 2) ${AR} B${P}(5/2, 2)`, `C(1, 5) ${AR} C${P}(1, 7/2)`], 'dilate 1/2 about (1, 2) as fractions: 5/2 and 7/2, exact');
  eq((await readout(page))[1], `Rule: (x, y) ${AR} (x/2 + 1/2, y/2 + 1)`, 'and its rule as fractions');
  await page.selectOption('#optNumbers', 'decimal'); await settle(page, 40);
  /* bad input */
  await page.fill('#valK', '0'); await page.click('#dilateBtn'); await settle(page, 30);
  ok(/not 0/.test(await page.textContent('#status')) && (await rows(page))[1].includes('B′(2.5, 2)'), 'a factor of 0 is refused with a message, and the last move stays');
  await page.fill('#valK', '2'); await page.fill('#valCx', '11'); await page.click('#dilateBtn'); await settle(page, 30);
  ok(/center/.test(await page.textContent('#status')) && (await page.getAttribute('#status', 'class')).includes('err'), 'a center off the board is refused with a message');
  await page.close();
}

/* ---------- picking the center on the grid ---------- */
{
  const page = await open();
  await page.click('#exampleBtn'); await settle(page, 40);
  await page.check('#panelRotate');
  eq(await page.$eval('.tb-centre', c => [c.getAttribute('cx'), c.getAttribute('cy')]), ['0', '0'], 'with Rotate open, the center (the origin) is marked before anything is pressed');
  await page.click('#pickBtn');
  eq(await page.getAttribute('#pickBtn', 'aria-pressed'), 'true', 'Pick the center is pressed');
  await page.keyboard.press('Escape'); await settle(page, 30);
  eq(await page.getAttribute('#pickBtn', 'aria-pressed'), 'false', 'Escape stops picking');
  await page.click('#pickBtn');
  await clickAt(page, 1.2, 0.8);
  eq([await page.inputValue('#valCx'), await page.inputValue('#valCy'), await page.isChecked('#cenP')], ['1', '1', true], 'a click near (1, 1) sets the center to (1, 1), snapped');
  eq(await page.$eval('.tb-centre', c => [c.getAttribute('cx'), c.getAttribute('cy')]), ['40', '-40'], 'and the mark moves there before Rotate is pressed');
  eq(await rows(page), ['A(1, 2)', 'B(4, 2)', 'C(1, 5)'], 'picking adds no vertex and moves nothing');
  await page.click('#rotateBtn'); await settle(page, 40);
  eq(await rows(page), [`A(1, 2) ${AR} A${P}(0, 1)`, `B(4, 2) ${AR} B${P}(0, 4)`, `C(1, 5) ${AR} C${P}(${M}3, 1)`], 'Rotate 90° counterclockwise about the picked (1, 1)');
  /* a click on a vertex while picking sets the center there; it does not select the vertex */
  await page.click('#pickBtn'); await clickAt(page, 4, 2);
  eq([await page.inputValue('#valCx'), await page.inputValue('#valCy')], ['4', '2'], 'picking on B sets the center at B');
  eq(await page.getAttribute('.tb-handle:nth-child(2)', 'aria-pressed'), 'false', 'and does not select B');
  await page.click('#rotateBtn'); await settle(page, 40);
  eq((await rows(page))[1], `B(4, 2) ${AR} B${P}(4, 2)`, 'a turn about B leaves B where it is');
  await page.close();
}

/* ---------- chains ---------- */
{
  const page = await open();
  await page.click('#exampleBtn'); await settle(page, 40);
  ok(await page.isDisabled('#translateImgBtn'), 'with no move yet there is no image to transform');
  await applyOp(page, OPS[1]);
  await applyOp(page, { dx: '1', dy: '0' }, true);
  const PP = '″';
  eq(await rows(page), [`A(1, 2) ${AR} A${PP}(0, 2)`, `B(4, 2) ${AR} B${PP}(${M}3, 2)`, `C(1, 5) ${AR} C${PP}(0, 5)`], 'reflect over the y-axis, then translate the image (1, 0): A″(0, 2), B″(−3, 2), C″(0, 5)');
  eq(await readout(page), ['1. Reflection over the y-axis: (x, y) → (−x, y)'.replace(/−/g, M), `2. Translation 1 unit right: (x, y) ${AR} (x + 1, y)`, `Rule for the chain: (x, y) ${AR} (1 ${M} x, y)`,
    `Area: 4.5 ${AR} 4.5 square units`, `Perimeter: 10.24 ${AR} 10.24 units (to 2 decimals)`, 'Orientation: reversed (the letters run the other way round)'], 'the readout of the chain: each step, one rule');
  eq(await page.textContent('#stageRule'), `Chain of 2 steps:  (x, y) ${AR} (1 ${M} x, y)`, 'above the board');
  eq(await page.$$eval('#stepsList li', l => l.map(x => x.textContent)), ['Reflection over the y-axis', 'Translation 1 unit right'], 'the steps list');
  eq(await page.textContent('#thImg'), 'Image after 2 steps', 'the table heading says how many steps');
  eq(await corners(page, '.tb-img'), [[0, 2], [-3, 2], [0, 5]], 'the final image on the board');
  eq(await page.$$eval('.tb-mid', l => l.length), 1, 'the image between is drawn faint');
  eq(await page.$$eval('.tb-label-img', ts => ts.map(t => t.textContent)), ['A' + PP, 'B' + PP, 'C' + PP], 'double-primed labels');
  ok((await live(page)).startsWith('Step 2: Translation 1 unit right. A″ at 0, 2;'), 'the live region reads step 2: ' + await page.textContent('#live'));
  await page.click('#undoStepBtn'); await settle(page, 40);
  eq((await rows(page))[0], `A(1, 2) ${AR} A${P}(${M}1, 2)`, 'Undo last step takes the translation off');
  await page.click('#undoBtn'); await settle(page, 40);
  eq((await rows(page))[0], `A(1, 2) ${AR} A${PP}(0, 2)`, 'Undo puts it back');
  await page.click('#undoBtn'); await settle(page, 40);
  eq((await page.$$eval('#stepsList li', l => l.length)), 1, 'Undo again takes the chained step off');
  /* six steps at most */
  for (let i = 0; i < 5; i++) await applyOp(page, { deg: 90, dir: 'ccw' }, true);
  eq(await page.$$eval('#stepsList li', l => l.length), 6, 'six steps');
  ok(await page.isDisabled('#rotateImgBtn') && await page.isDisabled('#reflectImgBtn') && !(await page.isDisabled('#rotateBtn')), 'at six steps "… the image" is off; the plain buttons still start again');
  eq(await page.$$eval('.tb-mid', l => l.length), 5, 'five faint images between');
  eq((await rows(page))[0], `A(1, 2) ${AR} A′′′′′′(${M}2, ${M}1)`, 'over the y-axis, then five quarter turns (one more than a full turn): A′′′′′′(−2, −1) after six steps');
  eq((await readout(page))[6], `Rule for the chain: (x, y) ${AR} (${M}y, ${M}x)`, 'and the chain\'s rule is the reflection over y = −x it adds up to');
  await applyOp(page, OPS[0]);
  eq(await page.$$eval('#stepsList li', l => l.length), 1, 'Reflect (the plain button) starts again from the polygon');
  /* dilations multiply */
  await applyOp(page, { k: '2' });
  await applyOp(page, { k: '3/2' }, true);
  eq((await readout(page))[3], `Area: 4.5 ${AR} 40.5 square units (scale factor 3 overall, area × 9)`, 'two dilations: scale factor 3 overall, area × 9');
  await applyOp(page, { k: '-2' });
  eq((await readout(page))[2], `Area: 4.5 ${AR} 18 square units (lengths × 2, area × 4)`, 'a factor of −2: the size is said as lengths × 2, since the image is turned too');
  await page.click('#clearOpBtn'); await settle(page, 30);
  eq(await page.$$eval('#stepsList li', l => l.length), 0, 'Clear transformations empties the list');
  ok(await page.isVisible('#stepsEmpty'), 'and says there is no transformation');
  await page.close();
}

/* ---------- Print board and Snapshot ---------- */
{
  const page = await open();
  ok(await page.isDisabled('#printBtn') && await page.isDisabled('#previewBtn') && await page.isDisabled('#snapshotBtn'), 'Print, Preview and Snapshot are off until there is a closed polygon');
  eq(await page.evaluate(() => document.getElementById('printArea').parentElement === document.body), true, '#printArea is a direct child of <body>');
  await page.click('#exampleBtn'); await applyOp(page, OPS2[4]);
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.click('#printBtn'); await settle(page, 60);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print board prints once');
  const sheet = await page.evaluate(() => {
    const s = document.querySelector('#printArea .tb-print');
    return s && { h3: s.querySelector('h3').textContent, svg: !!s.querySelector('svg[role="img"]'), label: s.querySelector('svg').getAttribute('aria-label'),
      rows: [...s.querySelectorAll('tbody tr')].map(r => r.textContent), lines: [...s.querySelectorAll('.tb-side p')].map(p => p.textContent),
      ids: [...s.querySelectorAll('[id]')].map(n => n.id), handles: s.querySelectorAll('[tabindex]').length };
  });
  ok(sheet && sheet.svg, 'the sheet has a copy of the board as a picture');
  eq(sheet.h3, 'Transformations: Rotation 90° counterclockwise about the point (1, 1)', 'its heading');
  eq(sheet.rows, ['A(1, 2)A′(0, 1)', 'B(4, 2)B′(0, 4)', `C(1, 5)C′(${M}3, 1)`], 'its table');
  eq(sheet.lines.slice(0, 2), ['Rotation 90° counterclockwise about the point (1, 1)', `Rule: (x, y) ${AR} (2 ${M} y, x)`], 'its readout');
  ok(sheet.label.startsWith('Polygon A(1, 2), B(4, 2), C(1, 5); Rotation 90°'), 'the copy is named for a screen reader');
  ok(sheet.ids.every(id => /Print$/.test(id)) && sheet.handles === 0, 'the copy has ids of its own and no focusable handles');
  await page.click('#previewBtn'); await settle(page, 400);
  ok(await page.locator('dialog.pk-preview').count() === 1, 'Preview board opens the print kit\'s preview');
  eq(await page.evaluate(() => window.__printCalls), 1, 'and does not print');
  await page.keyboard.press('Escape'); await settle(page, 200);
  /* the longest sheet: six steps, coordinates on; every line inside the sheet on paper */
  await page.check('#optCoords');
  for (let i = 0; i < 5; i++) await applyOp(page, i % 2 ? { k: '1/2', c: ['-3', '1'] } : { deg: 90, dir: 'cw', c: ['1', '1'] }, true);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  /* the printable width of landscape Letter inside half-inch margins: 10 in, 960 px */
  await page.setViewportSize({ width: 960, height: 720 });
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const s = document.querySelector('#printArea .tb-print'), r = s.getBoundingClientRect(), bad = [];
    for (const n of s.querySelectorAll('h3, p, th, td')) {
      const q = n.getBoundingClientRect();
      if (n.scrollWidth > n.clientWidth + 1) bad.push('overflows: ' + n.textContent.slice(0, 50));
      if (q.right > r.right + 0.5 || q.left < r.left - 0.5 || q.bottom > r.bottom + 0.5) bad.push('outside the sheet: ' + n.textContent.slice(0, 50));
    }
    return { bad, h: r.height, w: r.width, steps: s.querySelectorAll('.tb-side p.step').length };
  });
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1280, height: 800 });
  eq(fit.steps, 6, 'the printed six-step chain lists six steps');
  eq(fit.bad, [], 'every line of the printed six-step sheet is inside it');
  ok(fit.h <= 7.5 * 96 + 1 && fit.w <= 10 * 96 + 1, `it fits one landscape Letter page inside half-inch margins (${Math.round(fit.w)} x ${Math.round(fit.h)} px)`);
  /* Snapshot: a PNG, twice the 1100 px picture */
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
  const chunks = []; for await (const c of await dl.createReadStream()) chunks.push(c);
  const buf = Buffer.concat(chunks);
  eq(dl.suggestedFilename(), 'transformation-ABC-6-steps.png', 'the snapshot\'s file name');
  ok(buf.slice(1, 4).toString() === 'PNG' && buf.readUInt32BE(16) === 2200 && buf.length > 20000, `it is a PNG 2200 px wide (${buf.readUInt32BE(16)}, ${buf.length} bytes)`);
  await settle(page, 60);
  ok(/^Saved transformation-ABC-6-steps\.png\.$/.test(await page.textContent('#snapNote')), 'and says so');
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
  /* each label within one grid unit (40 board units) of its vertex (the box's nearest edge), or joined to it by a leader line */
  out.far = [];
  const pre = [...document.querySelectorAll('.tb-handle')].filter(h => h.getAttribute('display') !== 'none')
    .map(h => /translate\(([-\d.]+) ([-\d.]+)\)/.exec(h.getAttribute('transform')).slice(1).map(Number));
  const imgv = [...document.querySelectorAll('#svg rect[width="16"]')].map(r => [+r.getAttribute('x') + 8, +r.getAttribute('y') + 8]);
  for (const t of document.querySelectorAll('.tb-label')) {
    const v = (t.classList.contains('tb-label-pre') ? pre : imgv)[t.textContent.charCodeAt(0) - 65], b = t.getBBox();
    const d = Math.hypot(Math.max(b.x - v[0], 0, v[0] - b.x - b.width), Math.max(b.y - v[1], 0, v[1] - b.y - b.height));
    const leader = [...document.querySelectorAll('.tb-leader')].some(l => l.getAttribute('data-for') === t.textContent);
    if (d > 40 && !leader) out.far.push(t.textContent + ' ' + Math.round(d));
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
    const states = [{ name: 'no transformation' }].concat(OPS, OPS2, [{ name: 'a chain of three', chain: true }]);
    for (const op of states) {
      if (op.chain) { await applyOp(page, { k: '1/2', c: ['1', '1'] }); await applyOp(page, OPS[1], true); await applyOp(page, { deg: 90, dir: 'cw', c: ['-2', '3'] }, true); }
      else if (op.axis || op.dx || op.deg || op.k) await applyOp(page, op);
      else { await page.evaluate(() => document.getElementById('clearOpBtn').click()); await settle(page, 30); }
      const r = await layout(page);
      const tag = `${w}x${h} ${coords ? 'coordinates on' : 'letters only'} ${op.name}`;
      eq(r.outside, [], `${tag}: every text on the board is inside it`);
      eq(r.overlap, [], `${tag}: no two texts on the board overlap`);
      eq(r.overflow, [], `${tag}: every cell, line and button fits its box`);
      eq(r.far, [], `${tag}: every label is within one grid unit of its vertex`);
    }
  }
  await page.close();
}

/* ---------- AI-270: long chains of fraction dilations ----------
   The AI-260 verifier: (1) the example triangle dilated by 0.1 four times and then 1/7, 1/9 or 3/7 added the step and then
   stopped the page with "a number left the exact range"; (2) the longest six-step coordinates ran out of the Results card
   under DejaVu at 1280x720, 1024x768 and 360 px. A chain that really is too long to show exactly is refused with a message. */
const dilChain = async (page, chain) => {
  await page.check('#panelDilate');
  for (let i = 0; i < chain.length; i++) {
    const [k, cx, cy] = chain[i];
    await page.fill('#valK', k);
    await setCentre(page, cx === undefined ? null : [cx, cy]);
    await page.click(i ? '#dilateImgBtn' : '#dilateBtn'); await settle(page, 30);
  }
};
{
  const page = await open();
  for (const last of ['1/7', '1/9', '3/7']) {
    const before = problems.length;
    await page.click('#exampleBtn'); await settle(page, 30);
    await dilChain(page, [['0.1'], ['0.1'], ['0.1'], ['0.1'], [last]]);
    const lines = await readout(page);
    eq(await page.$$eval('#stepsList li', li => li.length), 5, `0.1 four times then ${last}: five steps`);
    ok(lines.some(l => l.startsWith('Perimeter: 10.24 ' + AR + ' 0.00')) && lines.some(l => l.startsWith('Area: 4.5 ' + AR)), `0.1 ×4 then ${last}: the readout updated (${lines.join(' | ').slice(0, 160)})`);
    ok((await rows(page))[0].includes('A⁗′') || (await rows(page))[0].includes('A′′′′′'), `0.1 ×4 then ${last}: the table shows the fifth image`);
    eq(problems.slice(before), [], `0.1 ×4 then ${last}: no console error`);
    await page.click('#clearAllBtn'); await settle(page, 30);
  }
  /* six dilations by 0.999999: the side lengths would need 10^24; the second step is refused, the board keeps one */
  await page.click('#exampleBtn'); await settle(page, 30);
  await dilChain(page, [['0.999999'], ['0.999999']]);
  eq(await page.$$eval('#stepsList li', li => li.length), 1, 'a step whose numbers are too long to show exactly is not added');
  ok(/too long to show exactly/.test(await page.textContent('#status')), 'and the status line says why: ' + await page.textContent('#status'));
  await page.close();
}
/* the longest coordinates a six-step chain of everyday factors and centers reached in a search (34 characters), and the
   verifier's 0.1 chain, both number styles, coordinates off and on: every table cell inside the Results card, the card
   not scrolling sideways, the page not either */
const LONG = {
  'centers all over': [['1/9', '8', '3'], ['1/7', '-4', '5'], ['1/10', '-8', '-2'], ['1/9', '0', '7'], ['1/10', '9', '4'], ['1/10', '-8', '-7']],
  '0.1 ×4, 1/7, 1/9': [['0.1'], ['0.1'], ['0.1'], ['0.1'], ['1/7'], ['1/9']],
  /* the AI-270 verifier's (AI-277): long terminating decimals, with no fraction bar to break at */
  '0.25 about (0.1, 0.3) ×6': Array(6).fill(['0.25', '0.1', '0.3']),
  '0.125 about (−9.875, 0.35) ×6': Array(6).fill(['0.125', '-9.875', '0.35']),
  /* the longest image a random search of 150,000 six-step chains reached in fraction style (40 characters): a pentagon,
     a fractional translation, three dilations about fractional centers and a reflection over x = −9.875 */
  'searched pentagon chain': async page => {
    for (const [x, y] of [[6, -5], [-8, 4], [-3, -3], [2, -3], [-10, -6]]) {
      await page.fill('#addX', String(x)); await page.fill('#addY', String(y)); await page.click('#addBtn'); await settle(page, 20);
    }
    await page.click('#closeBtn'); await settle(page, 30);
    await page.check('#panelTranslate'); await page.fill('#valDx', '1/3'); await page.fill('#valDy', '3/11');
    await page.click('#translateBtn'); await settle(page, 30);
    await page.check('#panelDilate');
    for (const [k, cx, cy] of [['5/6', '7/17', '-0.125'], ['0.1', '-5/13', '0.35'], ['0.125', '7/17', '-9.875'], ['1/17', '3/11', '3/11']]) {
      await page.fill('#valK', k); await setCentre(page, [cx, cy]); await page.click('#dilateImgBtn'); await settle(page, 30);
    }
    await page.check('#panelReflect'); await page.check('#axXA'); await page.fill('#valA', '-9.875');
    await page.click('#reflectImgBtn'); await settle(page, 30);
  },
};
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080], [360, 740]]) {
  for (const [name, chain] of Object.entries(LONG)) {
    const page = await open({ width: w, height: h });
    if (typeof chain === 'function') await chain(page);
    else { await page.click('#exampleBtn'); await settle(page, 30); await dilChain(page, chain); }
    for (const numbers of ['decimal', 'fraction']) {
      await page.selectOption('#optNumbers', numbers); await settle(page, 30);
      const r = await page.evaluate(() => {
        const card = document.querySelector('.results-sheet'), c = card.getBoundingClientRect(), out = [];
        for (const n of document.querySelectorAll('#vtable, #vtable th, #vtable td, #readout p')) {
          const b = n.getBoundingClientRect();
          if (b.right > c.right + 0.5 || b.left < c.left - 0.5) out.push('outside the card: ' + n.textContent.slice(0, 50));
          if (n.tagName !== 'TABLE' && n.scrollWidth > n.clientWidth + 1) out.push('overflows: ' + n.textContent.slice(0, 50));
        }
        return { out, card: card.scrollWidth - card.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          th: document.getElementById('thImg').textContent, longest: Math.max(...[...document.querySelectorAll('#vbody td.img')].map(t => t.textContent.length)) };
      });
      const tag = `${w}x${h} ${name} (${numbers}, ${r.longest} characters)`;
      eq(r.th, 'Image after 6 steps', `${tag}: six steps`);
      if (typeof chain === 'function' && numbers === 'fraction') ok(r.longest >= 46, `${tag}: the chain reached its long fractions`);
      eq(r.out, [], `${tag}: every cell and line is inside the Results card`);
      ok(r.card <= 0 && r.page <= 0, `${tag}: neither the card nor the page scrolls sideways (card ${r.card}, page ${r.page})`);
    }
    if (w === 1280) {
      /* and on paper: the printed sheet with these coordinates */
      await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      await page.setViewportSize({ width: 960, height: 720 });
      await page.emulateMedia({ media: 'print' });
      const bad = await page.evaluate(() => {
        const s = document.querySelector('#printArea .tb-print'), r = s.getBoundingClientRect(), out = [];
        for (const n of s.querySelectorAll('h3, p, th, td')) { const q = n.getBoundingClientRect(); if (n.scrollWidth > n.clientWidth + 1 || q.right > r.right + 0.5 || q.left < r.left - 0.5) out.push(n.textContent.slice(0, 50)); }
        return out;
      });
      await page.emulateMedia({ media: 'screen' });
      eq(bad, [], `printed sheet, ${name}: every line inside it`);
    }
    await page.close();
  }
}

/* ---------- AI-277: closing a polygon whose area is too long to show exactly ----------
   The AI-270 verifier: vertices (1/999999937, 0), (5, 1/999999929), (−3, 4) and Close stopped the page with an uncaught
   error. It is refused like every other change that would need numbers too long to show: the polygon stays open, the
   status line says why, and nothing is thrown. */
{
  const page = await open();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const [x, y] of [['1/999999937', '0'], ['5', '1/999999929'], ['-3', '4']]) {
    await page.fill('#addX', x); await page.fill('#addY', y); await page.click('#addBtn'); await settle(page, 30);
  }
  eq(await page.$$eval('.tb-handle', h => h.length), 3, 'huge-denominator vertices: three added');
  await page.click('#closeBtn'); await settle(page, 60);
  eq(errors, [], 'Close polygon with an area too long to show: no page error');
  ok(/too long to show exactly/.test(await page.textContent('#status')), 'and the status line says why: ' + await page.textContent('#status'));
  ok(!(await page.$eval('#closeBtn', b => b.disabled)), 'the polygon stays open (Close polygon still offered)');
  /* the first vertex pressed again (the other way to close) is refused the same way */
  await page.focus('.tb-handle:nth-child(1)'); await page.keyboard.press('Enter'); await settle(page, 60);
  eq(errors, [], 'Enter on vertex A: no page error either');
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
