// smoke-geoboard-lab.mjs — the page of 150 Geoboard & Area/Volume Lab (wishlist WM04, part 1: the Geoboard tab; AI-400 moved the
// Count it and Decompose formulas onto the stage), in Chromium. The Nets tab has its own suite, smoke-geoboard-nets.mjs.
//
//   node Tools/geoboard-lab/test/smoke-geoboard-lab.mjs   (npm run test:geoboard-lab)
//
// Pins: a first visit stores nothing, the Nets tab is open to click and the Volume tab is open to click; clicking pegs builds a band (the first peg
// again closes it) and the 3-4-5 right triangle reads "area 6 square units, perimeter 12 units" with Pick's line
// "A = I + B/2 − 1 = 3 + 8/2 − 1 = 6", its corners READ OFF THE SVG are the pegs clicked; an L shape reads 5 and 12; a
// slanted parallelogram 12 and "8 + 2√13" with the across and up of its slanted sides; several bands each get their own
// colour and their own row in the table, and the row's button picks the band the headline and the readout are about; a side
// that would cross the band is refused with the reason and the band keeps its pegs; Count it shades whole squares solid
// (3 for the 3-4-5 triangle) and half squares hatched (4 for a diamond) and the readout adds up to the area; Decompose
// draws the numbered pieces with their formulas (an L is 1 × 3 and 2 × 1; a slanted triangle is its box less three right
// triangles); Count pegs rings the 8 pegs on the 3-4-5 band and fills its 3 inside pegs; the keyboard path (arrows and Enter
// to place pegs, C closes, Backspace undoes, Escape drops an open band); Undo, Delete band, Clear board, the board size
// (a band that no longer fits is dropped, and says so); every example reads the right area and perimeter.
//
// TEXT INSIDE ITS CONTAINER (the Operator's rule): for every example, with each of Count it, Decompose and Count pegs on and
// off, on the 11 by 11 and 5 by 5 boards and an open band, at 1280x720, 1920x1080 and 1024x768, every text on the board
// is inside it and no two overlap (measured with getBoundingClientRect, nothing guessed), every line of the readout and every
// table cell fits its box, no button's text overflows it; at 1280x720 and 1024x768 each text on the board is at least 24 px
// and so are the headline, the readout and the table. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders
// with DejaVu Sans. 360 px has no sideways scroll. axe finds nothing serious in light and dark.
//
// PRINT: Preview pages shows the board page and the blank-grid page (2), "This board" 1, "Blank dot grids" 1; the preview's
// count is Chromium's PDF page count in each; the sheet holds the bands' table, four blank grids of 11 by 11 dots, no cursor
// and no hit area; every line of it is inside the page in print media.
//
// Port 10190. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10190;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/150-geoboard-lab.html`;
const SQRT = '√', HALF = '½', TIMES = '×';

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
  await settle(page, 80);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const rule = page => page.textContent('#stageRule');
const status = page => page.textContent('#status');
const readout = page => page.$$eval('#readout p, #readout li', ns => ns.map(n => n.textContent));
/* the Count it and Decompose lines, which are on the stage beside the board */
const formulas = page => page.$$eval('#stageFormulas p, #stageFormulas li', ns => ns.map(n => n.textContent));
const toView = page => page.evaluate(() => document.getElementById('svg').scrollIntoView({ block: 'center' }));
/* click a peg with the mouse, where it is drawn */
async function peg(page, x, y) {
  const b = await (await page.$(`circle.gl-peg[data-x="${x}"][data-y="${y}"]`)).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
async function band(page, pts, close = true) {
  await toView(page);
  for (const [x, y] of pts) await peg(page, x, y);
  if (close) await peg(page, pts[0][0], pts[0][1]);
  await settle(page, 40);
}
/* the bands as drawn: corners read off the svg back to pegs */
const drawn = page => page.evaluate(() => {
  const n = +document.getElementById('sizeSel').value, u = 600 / (n - 1);
  return [...document.querySelectorAll('#svg .gl-band')].map(b => ({
    closed: b.tagName === 'polygon',
    stroke: b.getAttribute('stroke'),
    pts: b.getAttribute('points').trim().split(/\s+/).map(p => { const [x, y] = p.split(',').map(Number); return [Math.round((x - 60) / u), Math.round((600 + 60 - y) / u)]; }),
  }));
});
/* Count it, Decompose and Count pegs stay as they were set: press one only when it is not already in the wanted state */
const setShow = async (page, id, on) => { if ((await page.getAttribute(id, 'aria-pressed')) !== String(on)) await page.click(id); };
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* ---------- a first visit ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$$eval('[role="tab"]', ts => ts.map(t => [t.textContent, t.getAttribute('aria-selected'), t.disabled])), [['Geoboard', 'true', false], ['Nets', 'false', false], ['Volume', 'false', false]], 'the Geoboard tab is the open one; Nets and Volume can be opened; Volume is disabled');
  eq(await page.getAttribute('#tabVol', 'title'), null, 'the Volume tab has no "Coming soon" title');
  ok(!/coming soon/i.test(await page.evaluate(() => document.body.innerText)), 'and nothing on the page says "coming soon"');
  ok(!/later parts?/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[title]')].map(n => n.title).join(' '))), 'no "later part" wording anywhere on the page');
  eq(await page.$eval('#stageFormulas', n => n.hidden), true, 'the stage has no formulas until Count it or Decompose is on');
  eq(await rule(page), 'Click pegs to stretch a band.', 'the headline invites a click');
  eq(await page.$$eval('#svg circle.gl-peg', ns => ns.length), 121, '11 by 11 pegs');
  eq(await page.$$eval('#countBtn, #decompBtn, #pegsBtn', bs => bs.map(b => b.disabled)), [true, true, true], 'Count it, Decompose and Count pegs wait for a band');
  await page.close();
}

/* ---------- the 3-4-5 triangle, by clicks ---------- */
{
  const page = await open();
  await toView(page);
  await peg(page, 1, 1);
  eq(await rule(page), 'Band 1: 1 peg so far. Click more pegs.', 'one peg: the band is started');
  await peg(page, 5, 1);
  await peg(page, 1, 4);
  eq(await rule(page), 'Band 1: 3 pegs so far. Click the first peg to close it.', 'three pegs: the headline says how to close');
  eq(await page.isDisabled('#closeBtn'), false, 'and Close band is on');
  eq((await drawn(page))[0], { closed: false, stroke: '#1f5fbf', pts: [[1, 1], [5, 1], [1, 4]] }, 'an open band is drawn as a line through the pegs clicked');
  await peg(page, 1, 1);
  await settle(page, 50);
  eq(await rule(page), 'Band 1 (blue): area 6 square units, perimeter 12 units', 'clicking the first peg closes it: the 3-4-5 triangle has area 6 and perimeter 12');
  eq((await drawn(page))[0], { closed: true, stroke: '#1f5fbf', pts: [[1, 1], [5, 1], [1, 4]] }, 'the polygon read off the svg is the three pegs clicked');
  const r = await readout(page);
  ok(r.includes('Area = 6 square units'), 'the readout gives the area');
  ok(r.includes('Pick’s theorem: A = I + B/2 − 1 = 3 + 8/2 − 1 = 6'), 'and Pick\'s line with I = 3, B = 8');
  ok(r.includes('I = 3 pegs inside the band; B = 8 pegs the band touches (its corners and any pegs along its sides).'), 'and what I and B are');
  ok(r.includes('Perimeter = 12 units'), 'and the perimeter');
  ok(r.includes('AB = 4') && r.includes('BC = 5 (4 across, 3 up)') && r.includes('CA = 3'), 'and every side, with the across and up of the slanted one');
  eq(await page.$$eval('#bbody tr', trs => trs.map(t => [...t.children].map(c => c.textContent))), [['Band 1', '6', '12']], 'the table has one row: Band 1, 6, 12');
  eq(await page.$$eval('#countBtn, #decompBtn, #pegsBtn', bs => bs.map(b => b.disabled)), [false, false, false], 'the three Show buttons come on');
  eq(await status(page), 'Band 1: area 6 square units, perimeter 12 units.', 'the status line says it too');
  /* Count it: 3 whole squares, 6 part squares, 6 in all */
  await page.click('#countBtn');
  eq(await page.$$eval('#svg .gl-shade rect', ns => ns.length), 3, 'Count it: three whole squares are shaded solid');
  eq(await page.$$eval('#svg .gl-shade polygon', ns => ns.length), 12, 'and six part squares, each drawn twice (a tint, then its hatch)');
  eq(await formulas(page), ['Count it', '3 whole squares = 3', '6 part squares = 3', '3 + 3 = 6 square units'], 'and the stage adds them up to 6: 3 + 3 = 6 square units');
  await page.click('#countBtn');
  eq(await page.$$eval('#svg .gl-shade *', ns => ns.length), 0, 'Count it off clears the shading');
  /* Count pegs: 8 on, 3 inside */
  await page.click('#pegsBtn');
  eq([await page.$$eval('#svg .gl-peg-on', ns => ns.length), await page.$$eval('#svg .gl-peg-in', ns => ns.length)], [8, 3], 'Count pegs: 8 pegs ringed (on the band) and 3 filled (inside)');
  await page.click('#pegsBtn');
  /* Decompose: one right triangle */
  await page.click('#decompBtn');
  ok((await formulas(page)).some(t => t.endsWith('right triangle ' + HALF + ' ' + TIMES + ' 3 ' + TIMES + ' 4 = 6')), 'Decompose: the triangle is ' + HALF + ' × 3 × 4 = 6, on the stage');
  eq(await page.$$eval('#svg .gl-shade polygon', ns => ns.length), 1, 'and one piece is drawn');
  eq(await page.$$eval('#svg text.gl-piece', ns => ns.map(n => n.textContent)), ['1'], 'numbered 1');
  await page.close();
}

/* ---------- an L shape, a parallelogram, several bands ---------- */
{
  const page = await open();
  await band(page, [[1, 1], [4, 1], [4, 2], [2, 2], [2, 4], [1, 4]]);
  eq(await rule(page), 'Band 1 (blue): area 5 square units, perimeter 12 units', 'the L shape: area 5, perimeter 12');
  await band(page, [[5, 6], [9, 6], [10, 9], [6, 9]]);
  eq(await rule(page), 'Band 2 (orange): area 12 square units, perimeter 8 + 2' + SQRT + '10 \u2248 14.32 units', 'a slanted parallelogram: area 12 and perimeter 8 + 2√10, a decimal beside it (sides 4 and √10)');
  const r = await readout(page);
  ok(r.includes('BC = ' + SQRT + '10 (1 across, 3 up)') && r.includes('AB = 4'), 'its slanted sides are √10 with their across and up');
  ok(r.includes('Pick\u2019s theorem: A = I + B/2 \u2212 1 = 8 + 10/2 \u2212 1 = 12'), 'with Pick\'s line: 8 pegs inside, 10 on the band');
  await band(page, [[7, 1], [10, 1], [7, 4]]);
  const d = await drawn(page);
  eq(d.length, 3, 'three bands are drawn');
  eq(new Set(d.map(b => b.stroke)).size, 3, 'each in its own colour');
  eq(await page.$$eval('#bbody tr', trs => trs.map(t => [...t.children].slice(1).map(c => c.textContent))), [['5', '12'], ['12', '8 + 2' + SQRT + '10'], ['4.5', '6 + 3' + SQRT + '2']], 'the table has a row for each');
  await page.click('#bbody tr:nth-child(1) button');
  eq(await rule(page), 'Band 1 (blue): area 5 square units, perimeter 12 units', 'a table row\'s button picks the band the headline is about');
  eq(await page.getAttribute('#bbody tr:nth-child(1) button', 'aria-pressed'), 'true', 'and shows it pressed');
  /* ] and [ move through the bands from the board */
  await page.focus('#svg');
  await page.keyboard.press(']');
  eq((await rule(page)).slice(0, 8), 'Band 2 (', '] picks the next band');
  await page.keyboard.press('[');
  await page.keyboard.press('[');
  eq((await rule(page)).slice(0, 8), 'Band 3 (', '[ picks the one before (round the end)');
  /* Delete band, Undo, Clear */
  await page.click('#deleteBtn');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 2, 'Delete band takes the selected band off');
  await page.click('#undoBtn');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 3, 'Undo puts it back');
  await page.click('#clearBtn');
  eq([await page.$$eval('#svg .gl-band', ns => ns.length), await rule(page)], [0, 'Click pegs to stretch a band.'], 'Clear board empties it');
  await page.click('#undoBtn');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 3, 'and Undo brings the three back');
  await page.close();
}

/* ---------- a self-crossing side is refused ---------- */
{
  const page = await open();
  await band(page, [[1, 1], [5, 5], [5, 1]], false);
  await peg(page, 1, 5);
  ok(/crosses itself/.test(await status(page)), 'a fourth peg whose side would cross the band is refused: ' + (await status(page)));
  eq((await drawn(page))[0].pts, [[1, 1], [5, 5], [5, 1]], 'and the band keeps its three pegs');
  await peg(page, 5, 5);
  ok(/only be a corner once/.test(await status(page)), 'a peg already used is refused');
  await peg(page, 1, 1);
  eq(await rule(page), 'Band 1 (blue): area 8 square units, perimeter 8 + 4' + SQRT + '2 \u2248 13.66 units', 'the first peg closes the triangle that is left (legs 4: area 8, perimeter 4 + 4 + 4√2)');
  await page.close();
}

/* ---------- Count it: half squares; Decompose: pieces and formulas ---------- */
{
  const page = await open();
  await band(page, [[3, 1], [4, 2], [3, 3], [2, 2]]);
  eq(await rule(page), 'Band 1 (blue): area 2 square units, perimeter 4' + SQRT + '2 ≈ 5.66 units', 'a diamond: area 2, perimeter 4√2');
  await page.click('#countBtn');
  eq(await page.$$eval('#svg .gl-shade rect', ns => ns.length), 0, 'a diamond covers no whole square');
  eq(await page.$$eval('#svg .gl-shade polygon', ns => ns.length), 8, 'but four half squares (each drawn twice)');
  eq(await formulas(page), ['Count it', '4 half squares = 2 square units'], 'the stage: 4 half squares = 2 square units');
  await page.click('#countBtn');
  await page.click('#clearBtn');
  await band(page, [[1, 1], [4, 1], [4, 2], [2, 2], [2, 4], [1, 4]]);
  await page.click('#decompBtn');
  const l = await formulas(page);
  ok(l.some(t => t.endsWith('rectangle 1 ' + TIMES + ' 3 = 3')) && l.some(t => t.endsWith('rectangle 2 ' + TIMES + ' 1 = 2')), 'Decompose: an L is a 1 × 3 and a 2 × 1 rectangle, on the stage');
  ok(l.includes('3 + 2 = 5'), 'and 3 + 2 = 5');
  eq(await page.$$eval('#svg text.gl-piece', ns => ns.map(n => n.textContent)), ['1', '2'], 'two numbered pieces');
  await page.click('#clearBtn');
  await band(page, [[1, 1], [4, 2], [2, 4]]);
  await setShow(page, '#decompBtn', true);
  const s = await formulas(page);
  eq(s.filter(t => t.includes('take away')).length, 3, 'a slanted triangle: three right triangles are taken away');
  ok(s.some(t => /^box 3 . 3 = 9$/.test(t)) || s.some(t => t.endsWith('square 3 ' + TIMES + ' 3 = 9')), 'from a 3 by 3 box');
  ok(s.some(t => t.endsWith(' = 4')), 'leaving 4');
  eq(await page.$$eval('#svg text.gl-piece', ns => ns.map(n => n.textContent)), ['box', '1', '2', '3'], 'the box and the three pieces are labelled');
  await page.close();
}

/* ---------- the keyboard ---------- */
{
  const page = await open();
  await page.focus('#svg');
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  await key('Enter');
  eq(await rule(page), 'Band 1: 1 peg so far. Click more pegs.', 'Enter puts a peg at the ring (0, 0)');
  await key('ArrowRight', 3); await key('Enter');
  await key('ArrowUp', 3); await key('Enter');
  await key('ArrowLeft', 3); await key('Enter');
  eq((await drawn(page))[0].pts, [[0, 0], [3, 0], [3, 3], [0, 3]], 'arrows move the ring and Enter places pegs: a 3 by 3 square');
  await key('c');
  eq(await rule(page), 'Band 1 (blue): area 9 square units, perimeter 12 units', 'C closes it');
  await key('Backspace');
  const back = await drawn(page);
  eq([back.length, back[0].closed, back[0].pts.length], [1, false, 4], 'Backspace takes the close back: the band is open again with its four pegs');
  await key('Escape');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 0, 'Escape drops the open band');
  await page.close();
}
{
  const page = await open();
  await page.focus('#svg');
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  await key('Enter'); await key('ArrowRight', 2); await key('Enter'); await key('ArrowUp', 2); await key('Enter');
  eq((await drawn(page))[0].pts, [[0, 0], [2, 0], [2, 2]], 'three pegs by keyboard');
  await key('Backspace');
  eq((await drawn(page))[0].pts, [[0, 0], [2, 0]], 'Backspace takes the last peg back');
  await key('Escape');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 0, 'Escape drops the open band');
  await key('Enter');
  eq(await page.$$eval('#svg .gl-cursor', ns => ns.map(n => n.getAttribute('visibility'))), [null], 'the ring is shown while the board has focus');
  await page.close();
}

/* ---------- board size ---------- */
{
  const page = await open();
  await band(page, [[8, 8], [10, 8], [10, 10]]);
  await band(page, [[0, 0], [2, 0], [0, 2]]);
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 2, 'two bands');
  await page.selectOption('#sizeSel', '5');
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 1, 'a 5 by 5 board drops the band that no longer fits');
  ok(/1 band did not fit and was removed/.test(await status(page)), 'and says so: ' + (await status(page)));
  eq(await page.$$eval('#svg circle.gl-peg', ns => ns.length), 25, 'with 25 pegs');
  await page.close();
}

/* ---------- every example ---------- */
const EXAMPLES = [
  ['tri345', 'Band 1 (blue): area 6 square units, perimeter 12 units'],
  ['rect', 'Band 1 (blue): area 12 square units, perimeter 14 units'],
  ['lshape', 'Band 1 (blue): area 14 square units, perimeter 18 units'],
  ['tshape', 'Band 1 (blue): area 20 square units, perimeter 24 units'],
  ['parallelogram', 'Band 1 (blue): area 12 square units, perimeter 8 + 2' + SQRT + '13 ≈ 15.21 units'],
  ['house', 'Band 1 (blue): area 16 square units, perimeter 10 + 4' + SQRT + '2 ≈ 15.66 units'],
  ['slanted', 'Band 1 (blue): area 4 square units, perimeter 2' + SQRT + '2 + 2' + SQRT + '10 ≈ 9.15 units'],
  ['tilted', 'Band 1 (blue): area 13 square units, perimeter 4' + SQRT + '13 ≈ 14.42 units'],
  ['two', 'Band 1 (blue): area 6 square units, perimeter 10 units'],
];
{
  const page = await open();
  for (const [id, want] of EXAMPLES) {
    await page.selectOption('#exampleSel', id);
    await settle(page, 30);
    eq(await rule(page), want, `example ${id}`);
  }
  eq(await page.$$eval('#svg .gl-band', ns => ns.length), 2, 'the last example has two bands');
  eq(await page.$eval('#exampleSel', s => s.value), '', 'and the menu is back on its prompt');
  await page.close();
}

/* ---------- the formulas are on the stage, where the class sees them (AI-400) ---------- */
{
  const page = await open({ width: 1280, height: 720 });
  await page.selectOption('#exampleSel', 'tshape');
  await page.click('#decompBtn');
  await settle(page, 60);
  eq(await formulas(page), ['Decompose', '1rectangle 6 ' + TIMES + ' 2 = 12', '2rectangle 2 ' + TIMES + ' 4 = 8', '12 + 8 = 20'], 'a T: Decompose writes "rectangle 6 × 2 = 12", "rectangle 2 × 4 = 8" and "12 + 8 = 20" on the stage');
  for (const id of ['lshape', 'tshape', 'house', 'parallelogram', 'slanted', 'tilted', 'two']) {
    await page.selectOption('#exampleSel', id);
    for (const b of ['#decompBtn', '#countBtn']) await setShow(page, b, true);
    await settle(page, 60);
    const m = await page.evaluate(() => {
      const p = document.getElementById('stageFormulas'), r = p.getBoundingClientRect(), sv = document.getElementById('svg').getBoundingClientRect();
      return { hidden: p.hidden, top: r.top, bottom: r.bottom, right: r.right, vh: innerHeight, vw: innerWidth, sy: scrollY, besideBoard: r.left >= sv.right - 1 && r.top < sv.bottom,
        fonts: [...p.querySelectorAll('p:not(.note), li')].map(n => parseFloat(getComputedStyle(n).fontSize)) };
    });
    ok(!m.hidden && m.sy === 0 && m.top >= 0 && m.bottom <= m.vh && m.right <= m.vw, `${id}: Decompose and Count it formulas are inside the 1280x720 window with no scrolling (top ${Math.round(m.top)}, bottom ${Math.round(m.bottom)} of ${m.vh})`);
    ok(m.besideBoard, `${id}: the formulas sit beside the board`);
    ok(m.fonts.length >= 3 && m.fonts.every(f => f >= 24), `${id}: the formulas are 24 px or more (${m.fonts.length} lines, smallest ${Math.min(...m.fonts)})`);
  }
  /* the Pick line breaks between its two halves or not at all, never inside a formula */
  const pick = await page.evaluate(() => [...document.querySelectorAll('#readout p.formula')].filter(p => p.textContent.startsWith('Pick')).map(p => ({ t: p.textContent, spans: [...p.querySelectorAll('.nw')].map(n => [n.textContent, n.getClientRects().length]) }))[0]);
  eq(pick.spans.map(x => x[1]), [1, 1], 'Pick\'s line is two pieces, each on one line');
  eq(pick.spans.map(x => x[0]).join(' '), pick.t.replace('Pick’s theorem: ', ''), 'and the two pieces are the whole formula');
  await page.close();
}

/* ---------- text inside its container, three sizes ---------- */
const layout = page => page.evaluate(() => {
  const out = { outside: [], overlap: [], overflow: [] };
  const svg = document.getElementById('svg').getBoundingClientRect();
  const boxes = [...document.querySelectorAll('#svg text')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  for (const b of boxes) if (b.r.left < svg.left - 0.5 || b.r.right > svg.right + 0.5 || b.r.top < svg.top - 0.5 || b.r.bottom > svg.bottom + 0.5) out.outside.push(b.t);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, b = boxes[j].r;
    if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlap.push(boxes[i].t + ' / ' + boxes[j].t);
  }
  for (const n of document.querySelectorAll('#readout p, #readout li, #stageFormulas p, #stageFormulas li, #bbody td, #bbody button, #stageRule, button, label, h1, .sub, .status')) {
    if (n.offsetParent === null || n.closest('.sr-only')) continue;
    if (n.scrollWidth > n.clientWidth + 1) out.overflow.push((n.id || n.tagName) + ': ' + n.textContent.slice(0, 40) + ' (' + n.scrollWidth + ' > ' + n.clientWidth + ')');
  }
  /* the formulas on the stage: every nowrap piece is inside the panel, and no piece is cut over two lines */
  const fp = document.getElementById('stageFormulas');
  if (!fp.hidden) {
    const pr = fp.getBoundingClientRect(), stg = document.getElementById('stageArea').getBoundingClientRect();
    for (const n of fp.querySelectorAll('.nw, .pnum')) {
      const r = n.getBoundingClientRect();
      if (r.right > pr.right + 0.5 || r.left < pr.left - 0.5) out.overflow.push('outside the formula panel: ' + n.textContent.slice(0, 30));
      if (n.getClientRects().length > 1) out.overflow.push('a formula piece wraps: ' + n.textContent.slice(0, 30));
    }
    if (pr.right > stg.right + 0.5 || pr.bottom > stg.bottom + 0.5) out.overflow.push('the formula panel leaves the stage');
  }
  for (const n of document.querySelectorAll('#readout .nw')) if (n.getClientRects().length > 1) out.overflow.push('a readout piece wraps: ' + n.textContent.slice(0, 30));
  const card = document.querySelector('.results-sheet').getBoundingClientRect();
  for (const n of document.querySelectorAll('#readout p, #readout li, #btable')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > card.right + 0.5 || r.left < card.left - 0.5)) out.overflow.push('outside the results card: ' + n.textContent.slice(0, 30)); }
  /* the headline stays inside the stage */
  const stage = document.getElementById('stageArea').getBoundingClientRect(), hr = document.getElementById('stageRule').getBoundingClientRect();
  if (hr.right > stage.right + 0.5 || hr.left < stage.left - 0.5) out.overflow.push('the headline leaves the stage');
  return out;
});
const sizes = page => page.evaluate(() => {
  const svg = document.getElementById('svg'), small = [];
  for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * t.getScreenCTM().a; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
  const css = [...document.querySelectorAll('#readout p:not(.note), #readout li, #stageFormulas p:not(.note), #stageFormulas li, #bbody td, #stageRule')].map(n => parseFloat(getComputedStyle(n).fontSize)).filter(x => x < 24);
  return { small, css, n: svg.querySelectorAll('text').length };
});
const COMBOS = [[], ['#countBtn'], ['#decompBtn'], ['#pegsBtn'], ['#countBtn', '#decompBtn', '#pegsBtn']];
let sweepTexts = 0;
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  for (const size of ['11', '5']) {
    await page.selectOption('#sizeSel', size);
    const list = size === '5' ? ['tri345', 'rect'] : EXAMPLES.map(e => e[0]);
    for (const id of list) {
      await page.selectOption('#exampleSel', id);
      for (const combo of COMBOS) {
        for (const b of ['#countBtn', '#decompBtn', '#pegsBtn']) if ((await page.getAttribute(b, 'aria-pressed')) === 'true') await page.click(b);
        for (const b of combo) await page.click(b);
        await settle(page, 25);
        const r = await layout(page), tag = `${w}x${h} ${size}x${size} ${id} ${combo.map(c => c.slice(1, 4)).join('+') || 'plain'}`;
        eq(r.outside, [], `${tag}: every text on the board is inside it`);
        eq(r.overlap, [], `${tag}: no two texts on the board overlap`);
        eq(r.overflow, [], `${tag}: every line, cell and button fits its box`);
        if (w !== 1920) { const z = await sizes(page); sweepTexts += z.n; eq(z.small, [], `${tag}: every text on the board is at least 24 px`); eq(z.css, [], `${tag}: the headline, the readout and the table are at least 24 px`); }
      }
    }
  }
  /* an open band with letters, and corners hugging the edge of the board */
  await page.selectOption('#sizeSel', '11'); await page.click('#clearBtn');
  await band(page, [[0, 0], [10, 0], [10, 10], [0, 10]], false);
  await peg(page, 5, 5);
  const r = await layout(page);
  eq([r.outside, r.overlap, r.overflow], [[], [], []], `${w}x${h}: an open band with corners on the edges: the letters stay inside the board and apart`);
  const z = await sizes(page);
  if (w !== 1920) eq(z.small, [], `${w}x${h}: and are at least 24 px`);
  await page.close();
}
ok(sweepTexts > 100, `the sweep measured ${sweepTexts} board texts`);

/* ---------- a phone ---------- */
{
  const page = await open({ width: 360, height: 740 });
  await page.selectOption('#exampleSel', 'house');
  for (const b of ['#countBtn', '#decompBtn', '#pegsBtn']) await page.click(b);
  await settle(page, 60);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, board: document.getElementById('svg').getBoundingClientRect().width }));
  ok(m.sw <= m.iw, `360 px: no sideways scroll (${m.sw} <= ${m.iw})`);
  ok(m.board > 200, `360 px: the board is ${Math.round(m.board)} px wide`);
  const r = await layout(page);
  eq([r.outside, r.overlap], [[], []], '360 px: the labels are inside the board and apart');
  await page.close();
}

/* ---------- axe ---------- */
for (const dark of [false, true]) {
  const page = await open({ dark });
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: axe finds nothing serious on the empty board`);
  await page.selectOption('#exampleSel', 'two');
  for (const b of ['#countBtn', '#decompBtn', '#pegsBtn']) await page.click(b);
  await settle(page, 60);
  eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], `${dark ? 'dark' : 'light'}: and with two bands, Count it, Decompose and Count pegs on`);
  await page.close();
}

/* ---------- print ---------- */
for (const [what, pages, label] of [['both', 2, 'this board and the grids'], ['board', 1, 'this board'], ['blank', 1, 'the blank grids']]) {
  const page = await open();
  await page.selectOption('#exampleSel', 'two');
  await page.selectOption('#printWhat', what);
  await page.click('#preview');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await page.waitForFunction(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages')) > 0, null, { timeout: 30000 });
  await settle(page, 100);
  const n = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  eq(n, pages, `Preview pages: ${label} is ${pages} page${pages === 1 ? '' : 's'}`);
  await page.click('.pk-preview-print');
  await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
  await settle(page, 100);
  await page.emulateMedia({ media: null });
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), n, `${label}: the preview's page count is Chromium's PDF page count`);
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      pages: a.querySelectorAll('.pk-page').length,
      rows: [...a.querySelectorAll('table tbody tr')].map(tr => [...tr.children].map(c => c.textContent)),
      grids: [...a.querySelectorAll('.gl-grid svg')].map(s => s.querySelectorAll('circle').length),
      cursor: a.querySelectorAll('.gl-cursor').length, hit: a.querySelectorAll('.gl-hit').length,
      bands: a.querySelectorAll('.gl-pboard .gl-band').length,
      pbDash: [...a.querySelectorAll('.gl-pboard .gl-band')].map(b => b.getAttribute('stroke-dasharray') || ''),
      title: a.querySelector('h1').textContent,
    };
  });
  eq(sheet.pages, pages, `${label}: ${pages} .pk-page section${pages === 1 ? '' : 's'}`);
  if (what !== 'blank') {
    eq(sheet.rows, [['Band 1 (blue)', '6', '10', 'I = 2, B = 10'], ['Band 2 (orange)', '6', '12', 'I = 3, B = 8']], `${label}: the table lists the two bands`);
    eq([sheet.bands, sheet.cursor, sheet.hit], [2, 0, 0], `${label}: both bands are on the board page, with no cursor and no hit area`);
    eq(sheet.pbDash, ['', '16 8'], `${label}: the second band is dashed so greyscale tells them apart`);
  }
  if (what !== 'board') eq(sheet.grids, [121, 121, 121, 121], `${label}: four blank grids of 11 by 11 dots`);
  /* every line of the printed sheet is inside the page, in print media */
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const a = document.getElementById('printArea'), bad = [];
    for (const pg of a.querySelectorAll('.pk-page')) {
      const pr = pg.getBoundingClientRect();
      for (const n of pg.querySelectorAll('p, td, th, h1, svg, .gl-grids > div')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > pr.right + 1 || r.left < pr.left - 1)) bad.push(n.tagName + ' ' + n.textContent.slice(0, 20)); }
      if (pg.scrollWidth > pg.clientWidth + 1) bad.push('the page scrolls sideways');
    }
    return bad;
  });
  eq(fit, [], `${label}: every line of the printed sheet is inside its page`);
  await page.emulateMedia({ media: 'screen' });
  await page.close();
}

/* ---------- fullscreen keeps the labels at 24 px ---------- */
{
  const page = await open({ width: 1280, height: 720 });
  await page.selectOption('#exampleSel', 'house');
  await page.click('#decompBtn');
  await page.click('#stageBtn');
  await settle(page, 300);
  const m = await page.evaluate(() => {
    const svg = document.getElementById('svg'), small = [];
    for (const t of svg.querySelectorAll('text')) { const px = parseFloat(t.getAttribute('font-size')) * t.getScreenCTM().a; if (px < 24) small.push(t.textContent + ' ' + px.toFixed(1)); }
    return { small, w: Math.round(svg.getBoundingClientRect().width), full: document.getElementById('stageArea').classList.contains('is-fullscreen') };
  });
  ok(m.full, 'Present fullscreen puts the stage on the whole window');
  const ff = await page.evaluate(() => { const p = document.getElementById('stageFormulas'), r = p.getBoundingClientRect(); return { hidden: p.hidden, ok: r.right <= innerWidth, lines: [...p.querySelectorAll('p:not(.note), li')].map(n => parseFloat(getComputedStyle(n).fontSize)) }; });
  ok(!ff.hidden && ff.ok && ff.lines.length >= 2 && ff.lines.every(f => f >= 24), 'fullscreen at 1280x720: the formulas are on the stage at 24 px or more (' + ff.lines.join(', ') + ')');
  eq(m.small, [], `fullscreen at 1280x720 (board ${m.w} px): every text on the board is still at least 24 px`);
  const r = await layout(page);
  eq([r.outside, r.overlap], [[], []], 'and the labels are inside the board and apart');
  await page.close();
}

eq(problems, [], 'no console errors or page errors');
console.log(`geoboard-lab smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
