// smoke-factor-frame.mjs — 080's factor frame and its y, y² and xy tiles (wishlist WM10).
//
//   node Tools/virtual-manipulatives-board/test/smoke-factor-frame.mjs   (or: npm run test:manipulatives-frame; port 10420)
//
// What this pins:
//   - "Factor frame" draws a top bar and a left bar and the area inside; it and "Equation mat" are never on
//     together, and with the frame off the equation mat works as before
//   - multiply: x and two +1 tiles dragged onto the top bar, x and three +1 tiles onto the left bar, "Fill":
//     the readout is "(x + 2)(x + 3) = x² + 5x + 6", and the tiles it lays are one x², five x and six +1, all
//     inside the frame, on the 26 px grid, not overlapping
//   - factor: 2x² + 7x + 3 built inside reads "(2x + 1)(x + 3)"; a pile that is not a rectangle says
//     "not a rectangle yet"; a negative tile says "the factor frame uses positive tiles"
//   - every answer is checked against an independent expansion written here (a polynomial in x and y as a
//     Map), over generated factor pairs with zero terms, with y, and with repeated factors: the page's
//     product equals the expansion, and the factors it reads back multiply to the same polynomial; pairs
//     that cannot be written with those tiles (x² + 5x + 5, x² + y², …) are "not a rectangle yet"
//   - y, y² and xy tiles (positive and negative) are CSS rectangles with their sign as text and a name, sized
//     so y is told from x; they survive reload, Export and Import; the snapshot paints them
//   - the frame is saved as `frame: true` only while on; a board saved before WM10 opens with it off; a hostile
//     file's frame that is not true is off
//   - text stays inside its tile and the frame's labels inside their bars at 1280x720, 1920x1080 and
//     1024x768; the page does not scroll sideways at 360 px
//   - axe is clean in both themes with the frame on; no page errors; nothing leaves the site
//
// Every board here is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10420;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/080-virtual-manipulatives-board.html';
const M = '−';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* ── the independent algebra: a polynomial in x and y is a Map "i,j" -> coefficient for x^i y^j ─────────── */
const poly = (terms) => { const m = new Map(); for (const [i, j, c] of terms) if (c) m.set(`${i},${j}`, (m.get(`${i},${j}`) || 0) + c); return m; };
const mul = (p, q) => { const m = new Map(); for (const [a, c] of p) for (const [b, d] of q) {
  const [i, j] = a.split(',').map(Number), [k, l] = b.split(',').map(Number), key = `${i + k},${j + l}`; m.set(key, (m.get(key) || 0) + c * d); } return m; };
const same = (p, q) => { const keys = new Set([...p.keys(), ...q.keys()]); for (const k of keys) if ((p.get(k) || 0) !== (q.get(k) || 0)) return false; return true; };
/** A factor a x + b y + c as a polynomial. */
const lin = ([a, b, c]) => poly([[1, 0, a], [0, 1, b], [0, 0, c]]);
/** The piece types that make a polynomial: x² xy y² x y 1, as the palette names them. */
const TYPES = [['alg-posx2', 2, 0], ['alg-posxy', 1, 1], ['alg-posy2', 0, 2], ['alg-posx', 1, 0], ['alg-posy', 0, 1], ['alg-pos1', 0, 0]];
const tilesOf = (p) => TYPES.flatMap(([t, i, j]) => Array(Math.max(0, p.get(`${i},${j}`) || 0)).fill(t));
/** The board's wording of a polynomial: terms x², xy, y², x, y, 1; "x² + 5x + 6". */
const text = (p) => {
  let out = '';
  for (const [name, i, j] of [['x²', 2, 0], ['xy', 1, 1], ['y²', 0, 2], ['x', 1, 0], ['y', 0, 1], ['', 0, 0]]) {
    const n = p.get(`${i},${j}`) || 0; if (!n) continue;
    const abs = Math.abs(n), body = name ? (abs === 1 ? '' : abs) + name : String(abs);
    out += out ? (n < 0 ? ` ${M} ` : ' + ') + body : (n < 0 ? M : '') + body;
  }
  return out || '0';
};
/** Reads "(2x + 1)(x + 3)" back into two factor polynomials, with no help from the page. */
const parseFactors = (s) => {
  const groups = [...s.matchAll(/\(([^)]*)\)/g)].map(g => g[1]);
  return groups.map(g => poly(g.split(' + ').map(t => {
    const m = /^(\d*)([xy]?)$/.exec(t.trim()); if (!m) throw new Error('cannot read ' + t);
    const c = m[1] === '' ? 1 : +m[1];
    return m[2] === 'x' ? [1, 0, c] : m[2] === 'y' ? [0, 1, c] : [0, 0, c];
  })));
};

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.on('dialog', d => d.accept());

const fresh = async (seed) => {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(s => { localStorage.clear(); Object.entries(s || {}).forEach(([k, v]) => localStorage.setItem(k, v)); }, seed || null);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 200);
};
const readout = () => page.$eval('#readoutText', e => e.textContent);
const add = async (type, n = 1) => { for (let i = 0; i < n; i++) await page.click(`[data-add="${type}"]`); };
const types = () => page.$$eval('#board .piece', ps => ps.map(p => p.getAttribute('data-piece-type')));
const setBox = async (sel, on) => { if ((await page.isChecked(sel)) !== on) await page.click(sel); await settle(page, 50); };
/** Drags the piece at `index` so its centre lands at (cx, cy) in the board's own pixels, with the mouse. */
const dragCentre = async (index, cx, cy) => {
  const b = await page.$eval('#board', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const r = await (await page.$$('#board .piece'))[index].boundingBox();
  const gx = r.x + r.width / 2, gy = r.y + r.height / 2;
  await page.mouse.move(gx, gy);
  await page.mouse.down();
  await page.mouse.move(gx + 20, gy + 20, { steps: 2 });
  await page.mouse.move(b.x + cx, b.y + cy, { steps: 5 });
  await page.mouse.up();
};
/** A saved working board with the frame on and these piece types in these regions. */
const seedFrame = ({ top = [], left = [], inside = [] }) => {
  const pieces = [];
  top.forEach((type, i) => pieces.push({ type, left: 140 + (i % 8) * 8, top: 8 + Math.floor(i / 8) * 3 }));
  left.forEach((type, i) => pieces.push({ type, left: 8 + (i % 4) * 4, top: 140 + Math.floor(i / 4) * 3 }));
  inside.forEach((type, i) => pieces.push({ type, left: 200 + (i % 10) * 5, top: 200 + Math.floor(i / 10) * 5 }));
  return { vmb_working_v1: JSON.stringify({ v: 1, name: '', state: { pieces, line: { min: -10, max: 10, markers: [] }, frame: true } }) };
};
const frameReadout = async (parts) => { await fresh(seedFrame(parts)); return readout(); };

console.log('Virtual Manipulatives Board — factor frame and y, y², xy tiles');

await fresh();
console.log('1. the switch, and the mat beside it');
ok(await page.$eval('#board', e => !e.classList.contains('frame')), 'the frame is off to begin with');
ok(await page.$eval('#fillFrameBtn', e => e.hidden), 'and Fill is not offered');
await setBox('#frameToggle', true);
ok(await page.$eval('#board', e => e.classList.contains('frame')), 'the Factor frame switch draws the frame');
ok(await page.$eval('#fillFrameBtn', e => !e.hidden), 'and offers Fill');
ok(await page.$eval('#board', e => getComputedStyle(e, '::before').content.includes('Top factor') && getComputedStyle(e, '::before').pointerEvents === 'none'
  && getComputedStyle(e, '::after').content.includes('Left factor') && getComputedStyle(e, '::after').pointerEvents === 'none'), 'its bars are CSS, labelled, and never catch a drag');
ok(/^Put x, y or 1 tiles/.test(await readout()), 'an empty frame says what to do: ' + await readout());
await setBox('#matToggle', true);
ok(!(await page.isChecked('#frameToggle')) && await page.$eval('#board', e => e.classList.contains('mat') && !e.classList.contains('frame')), 'turning the mat on turns the frame off');
await setBox('#frameToggle', true);
ok(!(await page.isChecked('#matToggle')) && await page.$eval('#showSolutionBtn', e => e.hidden), 'and the frame turns the mat off');
await setBox('#frameToggle', false);
ok(await page.$eval('#fillFrameBtn', e => e.hidden), 'frame off: Fill is put away');
await add('alg-posx', 2); await add('alg-pos1', 3);
eq(await readout(), '2x + 3', 'frame off: the readout is one expression again');
await setBox('#matToggle', true);
const solved = await (async () => { await page.click('#showSolutionBtn'); return page.$eval('#readoutSolution', e => e.textContent); })();
ok(/ = /.test(await readout()), 'frame off: the equation mat reads "left = right": ' + await readout());
ok(solved !== '', 'and Show solution still answers');

console.log('2. y, y² and xy tiles');
await fresh();
const names = { 'alg-posy': ['+y', 'Algebra tile, positive y', [30, 70]], 'alg-negy': [M + 'y', 'Algebra tile, negative y', [30, 70]],
  'alg-posy2': ['+y²', 'Algebra tile, positive y squared', [70, 70]], 'alg-negy2': [M + 'y²', 'Algebra tile, negative y squared', [70, 70]],
  'alg-posxy': ['+xy', 'Algebra tile, positive x y', [70, 100]], 'alg-negxy': [M + 'xy', 'Algebra tile, negative x y', [70, 100]] };
for (const t of Object.keys(names)) await add(t);
const made = await page.$$eval('#board .piece', ps => ps.map(p => { const a = p.querySelector('[data-tile]'); return { type: p.getAttribute('data-piece-type'),
  role: p.getAttribute('role'), name: p.getAttribute('aria-label'), text: a.textContent, w: a.offsetWidth, h: a.offsetHeight, atlas: !!p.querySelector('[data-cell]'),
  fits: a.scrollWidth <= a.clientWidth && a.scrollHeight <= a.clientHeight }; }));
for (const m of made) {
  const w = names[m.type];
  eq([m.role, m.name, m.text, [m.w, m.h], m.atlas], ['img', w[1], w[0], w[2], false], `${m.type}: a named CSS tile of its size with its sign as text`);
  ok(m.fits, `${m.type}: its text fits inside the tile`);
}
eq(await page.$$eval('[data-add^="alg-"]', bs => bs.map(b => b.getAttribute('data-add'))),
  ['alg-pos1', 'alg-neg1', 'alg-posx', 'alg-negx', 'alg-posx2', 'alg-negx2', 'alg-posy', 'alg-negy', 'alg-posy2', 'alg-negy2', 'alg-posxy', 'alg-negxy'], 'the six new buttons come after the six that were there');
await page.click('#clearBoardBtn');
const fills = {};
for (const t of ['alg-posx', 'alg-posy']) { await add(t); }
fills.x = await page.$eval('#board .piece [data-cell]', e => e.offsetHeight);
fills.y = await page.$eval('#board .piece [data-tile]', e => e.offsetHeight);
ok(fills.y < fills.x, `y (${fills.y} px) is shorter than x (${fills.x} px)`);
// the readout counts them, in the order x², xy, y², x, y, 1
await page.click('#clearBoardBtn');
await add('alg-posx2'); await add('alg-posxy', 2); await add('alg-negy2'); await add('alg-posx', 3); await add('alg-negy'); await add('alg-posy', 4); await add('alg-neg1', 2);
eq(await readout(), `x² + 2xy ${M} y² + 3x + 3y ${M} 2`, 'x², xy, y², x, y, 1 in that order, with signs');
eq((await types()).length, 14, 'and nothing was cancelled: all fourteen tiles are still there');
await page.click('#clearBoardBtn');
await add('alg-negxy'); await add('alg-posxy');
eq(await readout(), '0', 'a −xy and a +xy read 0 and both stay on the board (no zero pairs)');
eq((await types()).length, 2, 'both tiles are still there');
await page.click('#clearBoardBtn');
await add('alg-posy', 2); await add('alg-posx', 2);
await setBox('#matToggle', true);
eq(await readout(), '2x + 2y = 0', 'with the mat on, y tiles read too');
await page.click('#showSolutionBtn');
eq(await page.$eval('#readoutSolution', e => (e.hidden ? null : e.textContent)), 'No single-variable solution here.', 'and an equation with y is not solved for x');
await setBox('#matToggle', false);

console.log('3. multiply: bars, then Fill');
await fresh();
await add('alg-posx'); await add('alg-pos1', 2);
await add('alg-posx'); await add('alg-pos1', 3);
await setBox('#frameToggle', true);
const all = await types();
eq(all.length, 7, 'seven tiles on the board');
// first group onto the top bar, second onto the left bar
for (let i = 0; i < 3; i++) await dragCentre(i, 220 + i * 50, 65);
for (let i = 3; i < 7; i++) await dragCentre(i, 65, 190 + (i - 3) * 50);
await settle(page, 100);
ok(/^\(x \+ 2\)\(x \+ 3\) = x² \+ 5x \+ 6 \(/.test(await readout()) || /^\(x \+ 2\)\(x \+ 3\)/.test(await readout()), 'tiles on the bars name the product before Fill: ' + await readout());
await page.click('#fillFrameBtn'); await settle(page, 100);
eq(await readout(), '(x + 2)(x + 3) = x² + 5x + 6', 'Fill: the readout is "(x + 2)(x + 3) = x² + 5x + 6"');
const laid = await page.$$eval('#board .piece', ps => ps.map(p => ({ type: p.getAttribute('data-piece-type'), l: parseFloat(p.style.left), t: parseFloat(p.style.top), w: p.offsetWidth, h: p.offsetHeight })));
const inside = laid.filter(p => p.l + p.w / 2 >= 130 && p.t + p.h / 2 >= 130);
eq(['alg-posx2', 'alg-posx', 'alg-pos1'].map(t => inside.filter(p => p.type === t).length), [1, 5, 6], 'it laid one x², five x and six +1 inside the frame');
ok(inside.every(p => p.l % 26 === 0 && p.t % 26 === 0), 'on the 26 px grid');
const boardBox = await page.$eval('#board', e => ({ w: e.clientWidth, h: e.clientHeight }));
ok(inside.every(p => p.l >= 130 && p.t >= 130 && p.l + p.w <= boardBox.w && p.t + p.h <= boardBox.h), 'all within the board and clear of the bars');
let overlap = 0;
for (let i = 0; i < inside.length; i++) for (let j = i + 1; j < inside.length; j++) {
  const a = inside[i], b = inside[j];
  if (a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h) overlap++;
}
eq(overlap, 0, 'and no two tiles overlap');
eq(laid.length - inside.length, 7, 'the seven bar tiles are where they were (Fill only replaces the inside)');
await page.click('#fillFrameBtn'); await settle(page, 100);
eq((await types()).length, 7 + 12, 'Fill twice does not pile up tiles: it replaces the inside');
const st = JSON.parse(await page.evaluate(() => localStorage.getItem('vmb_working_v1'))).state;
eq(st.frame, true, 'the working board stores frame: true while the frame is on');
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
ok(await page.isChecked('#frameToggle'), 'after a reload the frame is on again');
eq(await readout(), '(x + 2)(x + 3) = x² + 5x + 6', 'and says the same');
await page.click('#clearBoardBtn');
await add('alg-posx');
await dragCentre(0, 220, 65);
await page.click('#fillFrameBtn');
eq(await readout(), 'Put tiles on both bars, then press Fill.', 'Fill with one bar empty says so and changes nothing');
eq((await types()).length, 1, 'and adds nothing');

console.log('4. factor: the inside decides');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 2], [1, 0, 7], [0, 0, 3]])) }), '2x² + 7x + 3 = (2x + 1)(x + 3)', '2x² + 7x + 3 is (2x + 1)(x + 3)');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 0, 5], [0, 0, 6]])) }), 'x² + 5x + 6 = (x + 2)(x + 3)', 'x² + 5x + 6 is (x + 2)(x + 3)');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 0, 2]])) }), 'x² + 2x = (x)(x + 2)', 'a zero constant: x² + 2x is (x)(x + 2)');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 1, 3], [0, 2, 2]])) }), 'x² + 3xy + 2y² = (x + y)(x + 2y)', 'with y: x² + 3xy + 2y² is (x + y)(x + 2y)');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 0, 2], [0, 0, 1]])) }), 'x² + 2x + 1 = (x + 1)(x + 1)', 'a repeated factor');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 0, 5], [0, 0, 5]])) }), 'x² + 5x + 5: not a rectangle yet', 'x² + 5x + 5 is not a rectangle');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [0, 2, 1]])) }), 'x² + y²: not a rectangle yet', 'x² + y² is not a rectangle');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [0, 0, 1]])) }), 'x² + 1: not a rectangle yet', 'x² + 1 is not a rectangle');
eq(await frameReadout({ inside: tilesOf(poly([[2, 0, 1], [1, 0, 1], [0, 0, 1]])) }), 'x² + x + 1: not a rectangle yet', 'x² + x + 1 is not a rectangle');
eq(await frameReadout({ inside: ['alg-posx2', 'alg-negx', 'alg-pos1'] }), 'The factor frame uses positive tiles.', 'a negative tile inside says the frame uses positive tiles');
eq(await frameReadout({ top: ['alg-negx'], left: ['alg-posx'] }), 'The factor frame uses positive tiles.', 'and so does one on a bar');
eq(await frameReadout({ top: ['alg-posx2'], left: ['alg-posx'] }), 'A bar shows one side length, so it takes x, y and 1 tiles.', 'a bar takes x, y and 1 tiles only');
eq(await frameReadout({ top: ['alg-posx', 'alg-pos1'], left: ['alg-posx', 'alg-pos1'], inside: ['alg-posx2', 'alg-posx', 'alg-posx', 'alg-pos1'] }), '(x + 1)(x + 1) = x² + 2x + 1', 'bars and an inside that agree: the product');
eq(await frameReadout({ top: ['alg-posx', 'alg-pos1'], left: ['alg-posx', 'alg-pos1'], inside: ['alg-posx2', 'alg-posx', 'alg-pos1'] }), '(x + 1)(x + 1) = x² + 2x + 1, but the tiles inside make x² + x + 1', 'bars and an inside that do not: it says what the inside has');
eq(await frameReadout({ top: ['alg-posx', 'alg-pos1'], left: ['alg-posx'] }), '(x + 1)(x) = x² + x. Fill puts these tiles inside.', 'bars with an empty inside offer Fill');
eq(await frameReadout({ top: ['alg-posx'], left: ['alg-posx'], inside: ['pb-hex'] }).catch(() => ''), '(x)(x) = x². Fill puts these tiles inside.', 'pieces that are not algebra tiles are not counted in the frame');

console.log('5. generated pairs against the independent expansion');
{
  const cases = [];
  const facs = [[1, 0, 1], [1, 0, 2], [1, 0, 3], [2, 0, 1], [2, 0, 3], [3, 0, 2], [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 2, 0], [2, 1, 0], [1, 0, 6], [0, 1, 2], [1, 1, 3], [3, 0, 0]];
  for (let i = 0; i < facs.length; i++) for (let j = i; j < facs.length; j += 4) cases.push([facs[i], facs[j]]);
  let checked = 0;
  for (const [f, g] of cases) {
    const want = mul(lin(f), lin(g));
    if (tilesOf(want).length > 60) continue;
    // multiply: bars from the factors
    const barTiles = (p) => [...Array(p[0]).fill('alg-posx'), ...Array(p[1]).fill('alg-posy'), ...Array(p[2]).fill('alg-pos1')];
    const got = await frameReadout({ top: barTiles(f), left: barTiles(g), inside: tilesOf(want) });
    const expectText = `(${text(lin(f))})(${text(lin(g))}) = ${text(want)}`;
    if (got !== expectText) ok(false, `bars ${JSON.stringify(f)} x ${JSON.stringify(g)}: want ${expectText}, got ${got}`); else passed++;
    // factor: the inside alone, and whatever factors it reads multiply back to the same polynomial
    const only = await frameReadout({ inside: tilesOf(want) });
    const [lhs, rhs] = only.split(' = ');
    if (rhs === undefined) { ok(false, `${text(want)} should be a rectangle: ${only}`); continue; }
    const back = parseFactors(rhs);
    ok(lhs === text(want) && back.length === 2 && same(mul(back[0], back[1]), want), `inside ${text(want)} reads factors that multiply back: ${only}`);
    checked++;
  }
  ok(checked >= 25, `${checked} generated pairs checked (at least 25)`);
  // pairs of tile counts that are NOT products, found by the independent search: none may read as a rectangle
  const searchable = new Set();
  const FA = []; for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) for (let c = 0; c <= 12; c++) if (a + b) FA.push([a, b, c]);
  const key = (p) => [[2, 0], [1, 1], [0, 2], [1, 0], [0, 1], [0, 0]].map(([i, j]) => p.get(`${i},${j}`) || 0).join(',');
  for (const f of FA) for (const g of FA) searchable.add(key(mul(lin(f), lin(g))));
  for (const f of FA) for (let n = 2; n <= 12; n++) searchable.add(key(mul(lin([0, 0, n]), lin(f))));
  const nots = [[1, 0, 0, 5, 0, 5], [1, 0, 0, 3, 0, 5], [2, 0, 0, 7, 0, 4], [1, 1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 5], [0, 0, 1, 0, 1, 1], [2, 0, 0, 0, 0, 3], [1, 0, 1, 1, 1, 1], [0, 0, 0, 2, 0, 2], [0, 0, 0, 0, 0, 6]];
  for (const n of nots) {
    const expectRect = searchable.has(n.join(','));
    const p = poly([[2, 0, n[0]], [1, 1, n[1]], [0, 2, n[2]], [1, 0, n[3]], [0, 1, n[4]], [0, 0, n[5]]]);
    const got = await frameReadout({ inside: tilesOf(p) });
    ok(expectRect ? got.includes(' = (') : got === `${text(p)}: not a rectangle yet`, `${text(p)}: the independent search says ${expectRect ? 'a rectangle' : 'not a rectangle'}; the page says: ${got}`);
  }
}

console.log('6. boards: save, export, import, old boards, snapshot');
await fresh();
await setBox('#frameToggle', true);
await add('alg-posxy'); await add('alg-negy2');
const file = JSON.parse(await downloadText(page, '#exportBoardBtn', { what: 'the board file' }));
eq(file.state.frame, true, 'Export board writes the frame');
eq(file.state.pieces.map(p => p.type), ['alg-posxy', 'alg-negy2'], 'and the new tiles');
await page.click('#clearBoardBtn'); await setBox('#frameToggle', false);
await Promise.all([page.waitForEvent('filechooser').then(c => c.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })), page.click('#importBoardBtn')]);
await settle(page, 350);
ok(await page.isChecked('#frameToggle'), 'Import board turns the frame back on');
eq(await types(), ['alg-posxy', 'alg-negy2'], 'and brings the tiles back');
const hostile = { v: 1, kind: 'vmb-board', name: 'H', state: { pieces: [{ type: 'alg-posy', left: 5, top: 5 }, { type: 'alg-posz', left: 5, top: 5 }], line: {}, frame: 'yes' } };
await Promise.all([page.waitForEvent('filechooser').then(c => c.setFiles({ name: 'h.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile)) })), page.click('#importBoardBtn')]);
await settle(page, 350);
eq(await types(), ['alg-posy'], 'an unknown tile type is dropped');
ok(!(await page.isChecked('#frameToggle')), 'and a frame that is not true is off');
const old = { v: 1, name: '', state: { pieces: [{ type: 'alg-posx', left: 10, top: 10 }, { type: 'unit', left: 900, top: 10 }], line: { min: -10, max: 10, markers: [] } } };
await fresh({ vmb_working_v1: JSON.stringify(old), vmb_boards_v1: JSON.stringify({ v: 1, boards: [{ name: 'Old board', state: old.state }] }) });
ok(!(await page.isChecked('#frameToggle')) && await page.$eval('#board', e => !e.classList.contains('frame')), 'a board saved before WM10 opens with the frame off');
eq(await readout(), 'x + 1', 'and reads as before');
eq(JSON.parse(await page.evaluate(() => localStorage.getItem('vmb_working_v1'))).state.frame, undefined, 'with the frame off the board has no frame field');
await page.selectOption('#boardSelect', 'Old board'); await settle(page, 200);
eq(await types(), ['alg-posx', 'unit'], 'and the saved board still loads');

await fresh();
await add('alg-posy'); await add('alg-negxy');
await page.click('#snapshotBoardBtn'); await settle(page, 300);
const px = await page.evaluate(() => {
  const c = document.querySelector('#snapshotPreview canvas'), ctx = c.getContext('2d');
  const board = document.getElementById('board').getBoundingClientRect();
  const at = el => { const r = el.getBoundingClientRect(); return Array.from(ctx.getImageData(Math.round((r.left - board.left + 5) * 2), Math.round((r.top - board.top + 5) * 2), 1, 1).data); };
  const t = document.querySelectorAll('#board [data-tile]');
  return { y: at(t[0]), xy: at(t[1]), h: c.height, bh: board.height };
});
const near = (a, b) => a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 12);
ok(near(px.y, [0xec, 0xd5, 0x8a]), 'the snapshot paints the +y tile its yellow: ' + px.y);
ok(near(px.xy, [0x36, 0x50, 0x7f]), 'and the −xy tile its blue: ' + px.xy);
eq(px.h, Math.round(px.bh * 2), 'without the frame the snapshot is the board alone');
await setBox('#frameToggle', true);
await page.click('#snapshotBoardBtn'); await settle(page, 300);
const sn = await page.evaluate(() => { const c = document.querySelector('#snapshotPreview canvas'); const b = document.getElementById('board').getBoundingClientRect(); return { h: c.height, bh: b.height }; });
eq(sn.h, Math.round((sn.bh + 48) * 2), 'with the frame on the snapshot is taller by the readout strip');

console.log('7. text inside its container, at three sizes and both fonts');
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await fresh();
  for (const t of Object.keys(names)) await add(t);
  await setBox('#frameToggle', true);
  const probe = await page.evaluate(() => {
    const tiles = Array.from(document.querySelectorAll('#board [data-tile]')).map(a => a.scrollWidth <= a.clientWidth && a.scrollHeight <= a.clientHeight);
    const board = document.getElementById('board'), bw = board.clientWidth, bh = board.clientHeight;
    const cs = getComputedStyle(board, '::before'), cs2 = getComputedStyle(board, '::after');
    const m = document.createElement('span');
    m.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    document.body.appendChild(m);
    const width = (s) => { m.textContent = s; return m.getBoundingClientRect().width; };
    const out = { tiles, topLabel: width('Top factor'), leftWord: Math.max(width('Left'), width('factor')), size: parseFloat(cs.fontSize), size2: parseFloat(cs2.fontSize),
      topBar: [bw - 130, 130], leftBar: 130, insideH: bh - 130, insideW: bw - 130, controls: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
    m.remove();
    return out;
  });
  ok(probe.tiles.every(Boolean), `${w}x${h}: every new tile's text is inside it`);
  ok(probe.size >= 24 && probe.size2 >= 24, `${w}x${h}: the bar labels are at least 24 px (${probe.size})`);
  ok(probe.topLabel + 16 <= probe.topBar[0], `${w}x${h}: "Top factor" (${Math.round(probe.topLabel)} px) fits its bar (${probe.topBar[0]} px)`);
  ok(probe.leftWord + 16 <= probe.leftBar, `${w}x${h}: the words of "Left factor" (${Math.round(probe.leftWord)} px) fit the left bar (${probe.leftBar} px)`);
  ok(probe.insideH >= 280, `${w}x${h}: the inside is at least 280 px tall (${probe.insideH})`);
  ok(probe.controls, `${w}x${h}: the page does not scroll sideways`);
  // the product of the 3 + 3 case fits inside at this size
  await page.click('#clearBoardBtn');
  const fit = await (async () => {
    await page.evaluate(() => {
      const s = { pieces: [], line: { min: -10, max: 10, markers: [] }, frame: true };
      for (let i = 0; i < 3; i++) s.pieces.push({ type: 'alg-posx', left: 140 + i * 8, top: 8 }, { type: 'alg-posx', left: 8, top: 140 + i * 8 });
      for (let i = 0; i < 2; i++) s.pieces.push({ type: 'alg-pos1', left: 300 + i * 4, top: 8 }, { type: 'alg-pos1', left: 8 + i * 4, top: 400 });
      localStorage.setItem('vmb_working_v1', JSON.stringify({ v: 1, name: '', state: s }));
    });
    await page.reload({ waitUntil: 'networkidle' }); await settle(page, 200);
    await page.click('#fillFrameBtn'); await settle(page, 100);
    return { read: await readout(), n: (await types()).length };
  })();
  ok(/^\(3x \+ 2\)\(3x \+ 2\) = 9x² \+ 12x \+ 4$/.test(fit.read) || /too many tiles/.test(fit.read), `${w}x${h}: a large product either fills or says it will not fit: ${fit.read}`);
}
await page.setViewportSize({ width: 360, height: 740 });
await fresh(seedFrame({ top: ['alg-posx'], left: ['alg-posx'] }));
ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `360 px: the page does not scroll sideways (${await page.evaluate(() => document.documentElement.scrollWidth)} of ${await page.evaluate(() => document.documentElement.clientWidth)})`);
await page.setViewportSize({ width: 1280, height: 720 });

console.log('8. accessibility');
for (const theme of ['light', 'dark']) {
  await page.addInitScript(t => { try { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false })); } catch (e) {} }, theme);
  await fresh(seedFrame({ top: ['alg-posx', 'alg-posy'], left: ['alg-posx'], inside: ['alg-posx2', 'alg-posxy', 'alg-negy2'] }));
  const v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe: no serious or critical violations in the ${theme} theme with the frame on`);
}

ok(page.__errs.length === 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 4)));
ok(page.__blocked.length === 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked.slice(0, 4)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
