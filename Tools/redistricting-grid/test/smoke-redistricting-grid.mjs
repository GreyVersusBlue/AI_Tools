// smoke-redistricting-grid.mjs — the page of 163 Redistricting Grid (wishlist WH18, AI-489), in Chromium.
//
//   node Tools/redistricting-grid/test/smoke-redistricting-grid.mjs   (npm run test:redistricting-grid)
//
// Pins: a first visit stores nothing; painting by click, by a fast drag (the painted cells form one piece between the two ends, no gap), by
// pen and by touch (the page does not scroll), and by keyboard (arrows, number keys, erase, Shift-arrows); one drag is one Undo step, Redo
// brings it back, repainting a cell takes it out of its old district; an unfinished or invalid plan shows NO seats and says what is missing
// and in which district; the three presets show the seats the model says, on identical voters, and the other way round when the colors
// are swapped; a tie is shown apart and seats + ties = districts; every size and district count the page offers has a valid plan that the
// page calls finished; Hide result puts no seat, winner, tie or share of seats in any text, label, title or announcement (and Show result
// brings them back); one live region, and it says only what changed; focus stays where it was through every redraw; Undo and Redo stay
// focusable when there is nothing to undo.
//
// FULLSCREEN FITS: in the stage at 1280x720 and 1024x768, every size and count, shown and hidden, finished and not, the whole board (tools,
// grid, readout) is inside the window without scrolling, every text on it is 24 px or more, inside its container and overlapping nothing.
// 360 px wide: no sideways scroll. axe finds nothing serious in light and dark. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig> too:
// CI renders with DejaVu Sans.
//
// Port 11430. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import '../rdg-model.js';

const M = globalThis.RdgModel;
const PORT = 11430;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/${process.env.RDG_PAGE || '163-redistricting-grid.html'}`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 100) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

let T0 = Date.now();
const lap = name => { if (process.env.RDG_TIMES) console.log(`  [${((Date.now() - T0) / 1000).toFixed(1)} s] ${name}`); T0 = Date.now(); };
const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720, mobile: !!opts.mobile });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.dark) await page.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
const live = async page => { await settle(page, 110); return page.evaluate(() => document.getElementById('live').textContent); };
const districts = page => page.evaluate(() => [...document.querySelectorAll('.rdg-cell')].map(c => +c.querySelector('.n').textContent || 0));
const cellPos = (page, x, y, w = 10) => page.evaluate(([i]) => { const r = document.getElementById('rc' + i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, [y * w + x]);
const panelText = page => page.evaluate(() => document.getElementById('panel').innerText);
const stateOf = page => page.evaluate(() => ({ w: window.rdg.S.w, k: window.rdg.S.k, tol: window.rdg.S.tol, voters: window.rdg.S.voters, plan: window.rdg.S.districts.join(''), tool: window.rdg.S.tool, hidden: window.rdg.S.hidden }));
const setState = (page, o) => page.evaluate(o => window.rdg.set(o), o);

// ---- a snake: the grid walked row by row, back and forth, cut into k equal runs. Always valid. ----
function snake(n, k) {
  const size = n * n / k, arr = Array(n * n).fill(0), order = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) order.push(y * n + (y % 2 ? n - 1 - x : x));
  order.forEach((cell, i) => { arr[cell] = 1 + Math.floor(i / size); });
  return arr.join('');
}
// independent: how many pieces is each district in (union-find), for the painted cells read from the DOM
function piecesUF(ds, w, h, d) {
  const par = ds.map((_, i) => i), find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (ds[i] !== d) continue; if (x + 1 < w && ds[i + 1] === d) par[find(i)] = find(i + 1); if (y + 1 < h && ds[i + w] === d) par[find(i)] = find(i + w); }
  return new Set(ds.map((v, i) => v === d ? find(i) : -1).filter(v => v >= 0)).size;
}
const LEAK = /seat|winner|\bwins?\b|\bwon\b|\bties?\b|\btied\b|nobody|[Pp]urple: \d+%|[Oo]range: \d+%/;
// every string a person or a screen reader could get from the board: text, labels, titles, data, and the page title
const stageStrings = page => page.evaluate(() => {
  const out = [document.title];
  document.querySelectorAll('#stage, #stage *, #planCard, #planCard *').forEach(n => {
    for (const a of n.attributes) if (/^(aria-|title|alt|data-|value)/.test(a.name) && !/^aria-(labelledby|controls|describedby|owns|activedescendant|pressed|disabled|live)$/.test(a.name)) out.push(a.name + '=' + a.value);
    if (n.children.length === 0 && n.textContent) out.push(n.textContent);
  });
  return out;
});

lap('a first visit');
// ================= a first visit =================
{
  const page = await open();
  eq(await stored(page), [], 'a first visit stores nothing');
  eq(await page.evaluate(() => document.title), 'Redistricting Grid', 'title');
  const s = await stateOf(page);
  eq([s.w, s.k, s.tol, s.hidden], [10, 5, 0, false], 'opens at 10 by 10, 5 districts, exactly equal, result shown');
  eq((await districts(page)).filter(Boolean).length, 0, 'no cell is in a district');
  const t = await panelText(page);
  ok(/100 voters: 60 Purple \(60%\), 40 Orange \(40%\)\./.test(t), 'the voters are counted: ' + t);
  ok(/Each district: exactly 20 voters, one piece\./.test(t), 'the rule is said while the plan is unfinished');
  ok(/Not a finished plan yet: 0 of 100 voters are in a district\./.test(t), 'not finished, 0 of 100');
  ok(/100 voters are not in a district yet\./.test(t), 'what is missing is said');
  ok(!/\d of \d seats|Winner|Ties/.test(t), 'no seat count on an empty plan: ' + t);
  eq(await page.evaluate(() => document.querySelectorAll('#tools button').length), 6, 'five district chips and Erase');
  eq(await page.evaluate(() => document.querySelectorAll('.rdg-cell').length), 100, '100 cells');
  eq(await page.evaluate(() => document.querySelectorAll('.rdg-cell .v.p').length), 60, '60 Purple discs');
  // letters are on the voters
  eq(await page.evaluate(() => [...document.querySelectorAll('.rdg-cell .v')].map(v => v.textContent).join('').replace(/[PO]/g, '').length), 0, 'each voter shows P or O');
  eq(await page.evaluate(() => document.querySelectorAll('#stage [aria-live], #stage [role="status"], #stage [role="alert"]').length), 1, 'one live region on the stage');
  ok(problems.length === 0, 'no console error on load: ' + problems.join(' | '));
  await page.close();
}

lap('painting: click, drag, undo, redo');
// ================= painting: click, drag, undo, redo =================
{
  const page = await open({ height: 1300 });
  let p = await cellPos(page, 3, 4);
  await page.mouse.click(p.x, p.y);
  let d = await districts(page);
  eq(d[4 * 10 + 3], 1, 'a click paints the chosen district (1)');
  eq(d.filter(Boolean).length, 1, 'and only that cell');
  ok(/District 1 has 1 of 20 voters\./.test(await live(page)), 'one voice says the district count');
  await page.click('#tools button[data-d="2"]');
  p = await cellPos(page, 3, 4);
  await page.mouse.click(p.x, p.y);
  d = await districts(page);
  eq(d[43], 2, 'repainting a cell takes it out of its old district');
  eq(d.filter(v => v === 1).length, 0, 'district 1 lost it');
  // erase
  await page.click('#tools button[data-d="0"]');
  await page.mouse.click(p.x, p.y);
  eq((await districts(page))[43], 0, 'Erase clears the cell');
  ok(/Erased\. 0 of 100 voters are in a district\./.test(await live(page)), 'the erase is said');
  // undo stack: 3 steps so far
  eq(await page.evaluate(() => window.rdg.undoDepth()), 3, 'three clicks are three Undo steps');
  await page.click('#undoBtn', { force: true }); await page.click('#undoBtn', { force: true }); await page.click('#undoBtn', { force: true });
  eq((await districts(page)).filter(Boolean).length, 0, 'three Undos empty the grid');
  eq(await page.evaluate(() => document.getElementById('undoBtn').getAttribute('aria-disabled')), 'true', 'Undo is aria-disabled when there is nothing to undo');
  await page.click('#redoBtn', { force: true });
  eq((await districts(page))[43], 1, 'Redo brings the first click back');
  await page.close();
}
{
  // a fast drag across the grid: one jump from one corner to the other leaves no gap, and it is ONE undo step
  const page = await open({ height: 1300 });
  const a = await cellPos(page, 0, 0), b = await cellPos(page, 9, 9);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 1 }); await page.mouse.up();
  const d = await districts(page);
  const set = d.map((v, i) => v ? i : -1).filter(i => i >= 0);
  eq(set.length, 19, 'a corner-to-corner jump paints 19 cells (9 + 9 + 1), no more');
  ok(set.includes(0) && set.includes(99), 'both ends are painted');
  eq(piecesUF(d, 10, 10, 1), 1, 'the painted cells are ONE piece: no gap, no corner-only join');
  eq(await page.evaluate(() => window.rdg.undoDepth()), 1, 'one drag is one Undo step');
  await page.click('#undoBtn', { force: true });
  eq((await districts(page)).filter(Boolean).length, 0, 'one Undo takes the whole drag back');
  await page.click('#redoBtn', { force: true });
  eq((await districts(page)).filter(Boolean).length, 19, 'Redo puts the whole drag back');
  // a row-wise sweep with many small steps
  await page.click('#undoBtn', { force: true });
  const c = await cellPos(page, 1, 2), e = await cellPos(page, 8, 2);
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(e.x, e.y, { steps: 25 }); await page.mouse.up();
  eq((await districts(page)).map((v, i) => v ? i : -1).filter(i => i >= 0), [21, 22, 23, 24, 25, 26, 27, 28], 'a slow sweep along a row paints exactly those 8 cells');
  // a drag that leaves the grid and returns does not draw a line across the outside
  await page.click('#undoBtn', { force: true });
  const g = await cellPos(page, 2, 9), out = { x: g.x, y: g.y + 200 }, h = await cellPos(page, 7, 9);
  await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(out.x, out.y, { steps: 3 }); await page.mouse.move(h.x, h.y, { steps: 3 }); await page.mouse.up();
  const dd = await districts(page);
  ok(dd[92] === 1 && dd[97] === 1, 'both ends of the out-and-back drag are painted');
  ok(dd.every((v, i) => !v || i >= 90), 'only cells on the bottom row are painted: nothing across the grid when the pointer left it');
  // right button does nothing
  await page.click('#undoBtn', { force: true });
  await page.mouse.move(a.x, a.y); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' });
  eq((await districts(page)).filter(Boolean).length, 0, 'the right mouse button does not paint');
  await page.close();
}
{
  // a pen, by pointer events
  const page = await open({ height: 1300 });
  const a = await cellPos(page, 1, 1), b = await cellPos(page, 5, 1);
  await page.evaluate(([a, b]) => {
    const box = document.getElementById('gridBox');
    const ev = (t, p) => box.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'pen', isPrimary: true, clientX: p.x, clientY: p.y, button: 0, buttons: t === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true }));
    ev('pointerdown', a); ev('pointermove', b); ev('pointerup', b);
  }, [a, b]);
  eq((await districts(page)).map((v, i) => v ? i : -1).filter(i => i >= 0), [11, 12, 13, 14, 15], 'a pen drag paints the cells it crossed');
  eq(await page.evaluate(() => window.rdg.undoDepth()), 1, 'and is one step');
  await page.close();
}
{
  // touch: the page must not scroll while the finger paints
  const page = await open({ width: 700, height: 900, mobile: true });
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const before = await page.evaluate(() => window.scrollY);
  const a = await cellPos(page, 2, 3), b = await cellPos(page, 2, 6);
  const vis = await page.evaluate(([a, b]) => a.y > 0 && b.y < innerHeight, [a, b]);
  if (vis) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
    for (let t = 1; t <= 6; t++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x, y: a.y + (b.y - a.y) * t / 6 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settle(page, 120);
    eq((await districts(page)).map((v, i) => v ? i : -1).filter(i => i >= 0), [32, 42, 52, 62], 'a finger drag down a column paints its four cells');
    eq(await page.evaluate(() => window.scrollY), before, 'the page did not scroll under the finger');
  } else ok(false, 'the touch test cells were off screen');
  const sizes = await page.evaluate(() => [...document.querySelectorAll('#tools button, #undoBtn, #redoBtn, #clearBtn, #plans button, #hideBtn, #fsBtn')].map(b => { const r = b.getBoundingClientRect(); return [b.id || b.textContent, r.width, r.height]; }));
  ok(sizes.every(s => s[1] >= 44 - 0.5 && s[2] >= 44 - 0.5), 'touch targets are 44 px or more: ' + JSON.stringify(sizes.filter(s => s[1] < 43.5 || s[2] < 43.5)));
  await page.close();
}

lap('painting by keyboard');
// ================= painting by keyboard =================
{
  const page = await open({ height: 1300 });
  await page.focus('#gridBox');
  eq(await page.evaluate(() => document.getElementById('gridBox').getAttribute('aria-activedescendant')), 'rc0', 'the cursor starts at the first cell');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
  eq(await page.evaluate(() => document.getElementById('gridBox').getAttribute('aria-activedescendant')), 'rc12', 'arrows move the cursor');
  ok(/^Row 2, column 3, (Purple|Orange) voter, not in a district yet$/.test(await page.evaluate(() => document.getElementById('rc12').getAttribute('aria-label'))), 'the cell says where it is, its voter and its district');
  await page.keyboard.press('3');
  let d = await districts(page);
  eq(d[12], 3, 'a number key paints that district');
  eq(await page.evaluate(() => window.rdg.S.tool), 3, 'and chooses it');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
  d = await districts(page);
  eq(d[13], 3, 'Space paints the chosen district');
  await page.keyboard.press('Delete');
  eq((await districts(page))[13], 0, 'Delete erases the cell under the cursor');
  await page.keyboard.press('9');
  ok(/only 5 districts/i.test(await live(page)), 'a number past the count says so');
  eq((await districts(page))[13], 0, 'and paints nothing');
  eq(await page.evaluate(() => document.activeElement.id), 'gridBox', 'focus is still on the grid after every key');
  // Shift + arrows paint as the cursor moves: one step
  const depth = await page.evaluate(() => window.rdg.undoDepth());
  await page.keyboard.down('Shift');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
  await page.keyboard.up('Shift');
  d = await districts(page);
  eq([d[13], d[14], d[15], d[25]], [3, 3, 3, 3], 'Shift with arrows paints the cells it moves over');
  eq(await page.evaluate(() => window.rdg.undoDepth()), depth + 1, 'a Shift run is one Undo step');
  await page.keyboard.press('Control+z');
  d = await districts(page);
  eq([d[13], d[14], d[15], d[25]], [0, 0, 0, 0], 'Ctrl+Z takes the run back');
  await page.keyboard.press('Control+y');
  eq((await districts(page))[14], 3, 'Ctrl+Y puts it back');
  eq(await page.evaluate(() => document.activeElement.id), 'gridBox', 'focus is still on the grid after undo and redo');
  // typing in the name box never paints or chooses a district
  const before = await districts(page);
  await page.fill('#nameIn', '2 3 delete');
  await page.focus('#nameIn'); await page.keyboard.type('45');
  eq(await districts(page), before, 'keys typed in a text box paint nothing');
  eq(await page.evaluate(() => window.rdg.S.tool), 3, 'and choose nothing');
  // outside the grid a number chooses a district without painting
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('2');
  eq(await page.evaluate(() => window.rdg.S.tool), 2, 'a number key outside the grid chooses the district');
  eq(await districts(page), before, 'and paints nothing');
  await page.close();
}

lap('the model on the page: presets, invalid plans, hiding');
// ================= the model on the page: presets, invalid plans, hiding =================
const WANT = { A: [3, 2], B: [5, 0], C: [2, 3] };
{
  const page = await open();
  const voters = (await stateOf(page)).voters;
  for (const id of ['A', 'B', 'C']) {
    await page.click(`#plans button[data-plan="${id}"]`);
    const s = await stateOf(page), t = await panelText(page), res = M.presetResult(id, false);
    eq(s.voters, voters, `plan ${id}: the voters are the same`);
    eq(s.plan, M.PRESETS.find(p => p.id === id).plan, `plan ${id}: the plan is the preset's`);
    ok(new RegExp(`Purple: 60% of voters, ${WANT[id][0]} of 5 seats`).test(t), `plan ${id}: Purple ${WANT[id][0]} seats: ` + t);
    ok(new RegExp(`Orange: 40% of voters, ${WANT[id][1]} of 5 seats`).test(t), `plan ${id}: Orange ${WANT[id][1]} seats`);
    ok(/Ties \(nobody.s seat\): 0/.test(t), `plan ${id}: ties apart`);
    ok(/Finished: all voters placed\./.test(t), `plan ${id}: finished`);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#panel tbody tr')].map(r => [...r.children].map(c => c.textContent)));
    eq(rows, res.districts.map(d => [String(d.id), String(d.purple), String(d.orange), d.winner === 'P' ? 'Purple' : d.winner === 'O' ? 'Orange' : 'Tie']), `plan ${id}: the table is the model's`);
    eq(await page.evaluate(() => document.getElementById('plans').querySelector('[aria-pressed="true"]').dataset.plan), id, `plan ${id}: its button is the pressed one`);
    ok(/Plan [ABC]: /.test(await page.evaluate(() => document.getElementById('planTitle').textContent)), `plan ${id}: named below the board`);
  }
  // the plan card says what the plan does only when the result is shown
  const card = await page.evaluate(() => document.getElementById('planText').textContent);
  ok(/Packing Purple/.test(card), 'plan C: packing is explained once, in its card');
  await page.click('[data-plan="B"]');
  ok(/Cracking Orange/.test(await page.evaluate(() => document.getElementById('planText').textContent)), 'plan B: cracking is explained');
  // swap the colors: the same lesson the other way round
  await page.click('#swapBtn');
  let t = await panelText(page);
  ok(/Orange: 60% of voters, 5 of 5 seats/.test(t) && /Purple: 40% of voters, 0 of 5 seats/.test(t), 'swapped, plan B: Orange 5 seats, Purple 0: ' + t);
  await page.click('#plans button[data-plan="C"]');
  t = await panelText(page);
  ok(/Orange: 60% of voters, 2 of 5 seats/.test(t) && /Purple: 40% of voters, 3 of 5 seats/.test(t), 'swapped, plan C keeps the swap: ' + t);
  eq((await stateOf(page)).voters, M.swapColors(voters), 'the swapped voters are every P and O exchanged');
  await page.click('#swapBtn');
  eq((await stateOf(page)).voters, voters, 'swapping twice is where we started');
  await page.close();
}
{
  // an invalid plan says what is wrong, in which district, and shows no seats
  const page = await open({ height: 1300 });
  await page.click('[data-plan="A"]');
  // move one cell of district 3 into district 1
  await page.click('#tools button[data-d="1"]');
  let p = await cellPos(page, 0, 5);
  await page.mouse.click(p.x, p.y);
  let t = await panelText(page);
  ok(/District 1 has 21 voters, needs 20\./.test(t) && /District 3 has 19 voters, needs 20\./.test(t), 'sizes are said by district: ' + t);
  ok(!/\d of 5 seats|Winner/.test(t), 'no seat count while a district is the wrong size');
  ok(/Not a finished plan yet: 100 of 100 voters are in a district\./.test(t), 'and it says so');
  // move a cell so that a district is in two pieces: a cell inside district 3 (row 4) made district 5
  await page.click('[data-plan="A"]');
  await page.click('#tools button[data-d="5"]');
  p = await cellPos(page, 4, 4);
  await page.mouse.click(p.x, p.y);
  t = await panelText(page);
  ok(/District 5 is in two pieces\./.test(t), 'two pieces is said: ' + t);
  ok(/District 5 has 21 voters, needs 20\./.test(t) && /District 3 has 19 voters, needs 20\./.test(t), 'with the sizes');
  // a cell erased
  await page.click('[data-plan="A"]');
  await page.click('#tools button[data-d="0"]');
  p = await cellPos(page, 4, 4);
  await page.mouse.click(p.x, p.y);
  t = await panelText(page);
  ok(/1 voter is not in a district yet\./.test(t) && /District 3 has 19 voters, needs 20\./.test(t), 'one voter left out is said once: ' + t);
  ok(/Not a finished plan yet: 99 of 100/.test(t), '99 of 100');
  // the corner-only touch: two cells of one district that meet at a corner
  await page.evaluate(() => window.rdg.set({ plan: '0'.repeat(100) }));
  await page.click('#tools button[data-d="1"]');
  const c1 = await cellPos(page, 0, 0), c2 = await cellPos(page, 1, 1);
  await page.mouse.click(c1.x, c1.y); await page.mouse.click(c2.x, c2.y);
  t = await panelText(page);
  ok(/District 1 is in two pieces\./.test(t), 'a corner touch is two pieces: ' + t);
  ok(/District 2 has no voters yet\./.test(t), 'an empty district says so');
  // the list is capped and says how many more
  ok(/and \d+ more to fix\./.test(t), 'the list says how many more: ' + t);
  eq(await page.evaluate(() => document.querySelectorAll('#pStatus li').length), 6, 'at most five problems and the "more" line');
  // tolerance
  await page.evaluate(() => window.rdg.set({ plan: '0'.repeat(100) }));
  await page.selectOption('#tolSel', '1');
  ok(/Each district: 19 to 21 voters, one piece\./.test(await panelText(page)), 'the tolerance is said on the board');
  await page.click('[data-plan="A"]');
  eq(await page.evaluate(() => window.rdg.S.tol), 0, 'an example plan is exactly equal');
  await page.selectOption('#tolSel', '1');
  ok(!/Each district:/.test(await panelText(page)), 'a finished plan does not repeat the rule');
  await page.click('#tools button[data-d="1"]');
  p = await cellPos(page, 0, 2); await page.mouse.click(p.x, p.y);
  t = await panelText(page);
  ok(/Finished/.test(t) && /Purple: 60% of voters, 3 of 5 seats/.test(t), 'within 1 voter, 21 and 19 are finished: ' + t);
  eq(await page.evaluate(() => document.activeElement.id), 'gridBox', 'the mouse paint left focus on the grid');
  await page.close();
}
{
  // a tie is nobody's seat and shown apart; seats + ties = districts
  const page = await open({ height: 1300 });
  await page.selectOption('#sizeSel', '6');
  await page.selectOption('#kSel', '3');
  let found = null;
  for (let tries = 0; tries < 80 && !found; tries++) {
    const s = await stateOf(page);
    const cands = [snake(6, 3), '1'.repeat(12) + '2'.repeat(12) + '3'.repeat(12), [...Array(36).keys()].map(i => 1 + ((i % 6) >> 1)).join('')];
    for (const plan of cands) {
      const r = M.check({ w: 6, h: 6, k: 3, tol: 0, voters: s.voters, districts: plan.split('').map(Number) });
      if (r.valid && r.seats.tie >= 1) { found = { plan, r }; break; }
    }
    if (!found) await page.click('#shuffleBtn');
  }
  ok(!!found, 'found a plan with a tie on a 6 by 6 grid');
  if (found) {
    await setState(page, { plan: found.plan });
    const t = await panelText(page), r = found.r;
    ok(new RegExp(`Ties \\(nobody.s seat\\): ${r.seats.tie}`).test(t), 'the tie line: ' + t);
    const sp = (t.match(/Purple: \d+% of voters, (\d+) of 3 seats/) || [])[1], so = (t.match(/Orange: \d+% of voters, (\d+) of 3 seats/) || [])[1];
    eq([+sp, +so, r.seats.tie], [r.seats.P, r.seats.O, r.seats.tie], 'seats and ties as the model counts them');
    ok(+sp + +so + r.seats.tie === 3, 'seats + ties = districts on the page');
    ok(await page.evaluate(() => [...document.querySelectorAll('#panel tbody tr')].some(r => r.lastElementChild.textContent === 'Tie')), 'the table names the tie');
    eq(await page.evaluate(() => document.querySelectorAll('.rdg-bar2')[1].querySelectorAll('.st').length), r.seats.tie, 'the seats bar shows each tie apart, with T');
  }
  await page.close();
}

lap('every size and district count the page offers');
// ================= every size and district count the page offers =================
{
  const page = await open({ height: 1300 });
  for (const n of M.SIZES) {
    await page.selectOption('#sizeSel', String(n));
    const ks = await page.evaluate(() => [...document.querySelectorAll('#kSel option')].map(o => +o.value));
    eq(ks, M.districtCounts(n, n), `${n} by ${n}: the districts offered are the even ones`);
    eq(await page.evaluate(() => document.querySelectorAll('.rdg-cell').length), n * n, `${n} by ${n}: ${n * n} cells`);
    for (const k of ks) {
      await page.selectOption('#kSel', String(k));
      eq(await page.evaluate(() => document.querySelectorAll('#tools button').length), k + 1, `${n}x${n}/${k}: ${k} chips and Erase`);
      const s = await stateOf(page);
      await setState(page, { plan: snake(n, k) });
      const t = await panelText(page);
      ok(/Finished: all voters placed\./.test(t), `${n}x${n} with ${k}: a snake of equal runs is finished: ` + t.slice(0, 200));
      const r = M.check({ w: n, h: n, k, tol: 0, voters: s.voters, districts: snake(n, k).split('').map(Number) });
      const sp = (t.match(/Purple: \d+% of voters, (\d+) of \d+ seats/) || [])[1], so = (t.match(/Orange: \d+% of voters, (\d+) of \d+ seats/) || [])[1];
      eq([+sp, +so], [r.seats.P, r.seats.O], `${n}x${n} with ${k}: the page's seats are the model's`);
      // one cell moved: unbalanced, no seats
      const moved = snake(n, k).split(''); const first = moved.indexOf('1'); moved[first] = '2';
      await setState(page, { plan: moved.join('') });
      const t2 = await panelText(page);
      ok(/Not a finished plan yet/.test(t2) && /needs \d+\./.test(t2) && !/of \d+ seats/.test(t2), `${n}x${n} with ${k}: one cell moved is unbalanced and shows no seats`);
    }
  }
  // changing the grid size is one Undo step and Undo brings back what was there
  await page.selectOption('#sizeSel', '10');
  await page.click('[data-plan="C"]');
  await page.selectOption('#sizeSel', '7');
  eq((await districts(page)).length, 49, 'the grid is 7 by 7');
  await page.click('#undoBtn', { force: true });
  eq((await stateOf(page)).plan, M.PRESETS[2].plan, 'Undo after a size change brings back the 10 by 10 plan');
  await page.close();
}

lap('Hide result: no result anywhere');
// ================= Hide result: no result anywhere =================
{
  const page = await open({ height: 1300 });
  await page.click('[data-plan="C"]');
  ok(LEAK.test((await stageStrings(page)).join('\n')), 'control: with the result shown, the leak pattern does find seats');
  await page.click('#hideBtn');
  eq(await page.evaluate(() => document.getElementById('hideBtn').textContent), 'Show result', 'the button now offers to show it');
  ok(/Result hidden/.test(await live(page)), 'hiding says so');
  let strings = (await stageStrings(page)).join('\n');
  ok(!LEAK.test(strings), 'hidden: no seat, winner, win, tie or share of seats in any text, label, title or data: ' + (strings.match(LEAK) || [''])[0]);
  ok(/Result hidden\. Ask the class/.test(await panelText(page)), 'the board says the result is hidden');
  eq(await page.evaluate(() => document.querySelectorAll('#panel table, .rdg-bar2').length), 0, 'no table and no bar are built (not just hidden)');
  ok(/100 voters: 60 Purple/.test(await panelText(page)), 'the voters (not a result) stay');
  // every action while hidden says nothing of the result
  const spoken = [];
  for (const act of [
    () => page.click('[data-plan="A"]'), () => page.click('[data-plan="B"]'), () => page.click('#swapBtn'), () => page.click('#undoBtn', { force: true }), () => page.click('#redoBtn', { force: true }),
    async () => { await page.click('#tools button[data-d="2"]'); const p = await cellPos(page, 0, 0); await page.mouse.click(p.x, p.y); },
    () => page.click('#clearBtn'), () => page.click('#undoBtn', { force: true }),
  ]) { await act(); spoken.push(await live(page)); strings = (await stageStrings(page)).join('\n'); ok(!LEAK.test(strings), 'hidden: still no result on the page after an action: ' + (strings.match(LEAK) || [''])[0]); }
  ok(spoken.every(s => !LEAK.test(s)), 'hidden: nothing announced names a seat, winner or tie: ' + JSON.stringify(spoken));
  eq(await page.evaluate(() => document.title), 'Redistricting Grid', 'the title never carries a result');
  // finishing a plan while hidden says it is finished, and nothing more (the colors back as they were first, if the undo and redo above left them swapped)
  if ((await stateOf(page)).voters !== M.PRESET_VOTERS) await page.click('#swapBtn');
  await page.click('[data-plan="C"]');
  ok(/finished/i.test(await live(page)) && !LEAK.test(await live(page).then(x => x)), 'a finished plan while hidden is announced without a result');
  const hiddenCard = await page.evaluate(() => document.getElementById('planText').textContent);
  ok(!/Packing|Cracking|seat|win/i.test(hiddenCard), 'the plan card does not name what the plan does while hidden: ' + hiddenCard);
  // show it again
  await page.click('#hideBtn');
  ok(/Result shown\. Purple 2 seats, Orange 3\./.test(await live(page)), 'showing says the result once');
  ok(/Purple: 60% of voters, 2 of 5 seats/.test(await panelText(page)), 'and it is on the board');
  eq(await page.evaluate(() => document.activeElement.id), 'hideBtn', 'focus stays on the button that was pressed');
  await page.close();
}

lap('the voice, and focus');
// ================= the voice, and focus =================
{
  const page = await open({ height: 1300 });
  await page.click('#tools button[data-d="1"]');
  eq(await page.evaluate(() => document.activeElement.dataset.d), '1', 'focus stays on a district chip after choosing it');
  const lives = await page.evaluate(() => [...document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')].map(n => n.id));
  eq(lives.filter(i => i), ['saveFail', 'live'], 'the page has the one voice and the one save-failure line (a11y.js\'s own brand notice has no id and is outside the stage)');
  // Undo with nothing to undo stays focusable and says so
  await page.focus('#undoBtn');
  await page.keyboard.press('Enter');
  eq(await page.evaluate(() => document.activeElement.id), 'undoBtn', 'Undo keeps focus when there is nothing to undo');
  ok(/Nothing to undo/.test(await live(page)), 'and says so');
  await page.focus('#kSel');
  await page.selectOption('#kSel', '4');
  eq(await page.evaluate(() => document.activeElement.id), 'kSel', 'focus stays in the select after the grid redraws');
  eq(await page.evaluate(() => document.querySelectorAll('#tools button').length), 5, 'four chips and Erase');
  // a painted cell in a district that no longer exists is let go when the count drops
  await page.selectOption('#kSel', '5');
  await page.click('#tools button[data-d="5"]');
  const p = await cellPos(page, 0, 0); await page.mouse.click(p.x, p.y);
  await page.selectOption('#kSel', '4');
  eq((await districts(page)).filter(v => v === 5).length, 0, 'lowering the count lets go of cells in the removed district');
  await page.click('#undoBtn', { force: true });
  eq(await page.evaluate(() => window.rdg.S.k), 5, 'and Undo brings the fifth district back');
  eq((await districts(page))[0], 5, 'with its cell');
  // clear is one undo step
  await page.click('#clearBtn');
  eq((await districts(page)).filter(Boolean).length, 0, 'Clear empties the grid');
  ok(/Undo brings them back/.test(await live(page)), 'and says Undo brings it back');
  await page.click('#undoBtn', { force: true });
  eq((await districts(page))[0], 5, 'Undo after Clear brings the painting back');
  // loading a plan over painting is one Undo away
  await page.click('[data-plan="B"]');
  ok(/Undo brings back what was there/.test(await live(page)), 'a plan loaded over painted cells says Undo brings it back');
  await page.click('#undoBtn', { force: true });
  eq((await districts(page))[0], 5, 'Undo after loading a plan brings the painting back');
  await page.close();
}

lap('fullscreen fits');
// ================= fullscreen fits =================
async function fitReport(page) {
  return page.evaluate(() => {
    const W = innerWidth, H = innerHeight, st = document.getElementById('stage'), bad = [], texts = [];
    const sr = n => n.closest('.sr-only');
    st.querySelectorAll('*').forEach(n => {
      if (sr(n)) return;
      const r = n.getBoundingClientRect(); if (!r.width && !r.height) return;
      if (r.right > W + 0.5 || r.bottom > H + 0.5 || r.left < -0.5 || r.top < -0.5) bad.push('outside the window: ' + (n.id || n.className || n.tagName) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
    });
    // texts: every element with its own text
    const walker = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim()) continue;
      const el = node.parentElement; if (sr(el) || el.closest('script,style')) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const rr = range.getBoundingClientRect(); if (!rr.width || !rr.height) continue;
      const cell = el.closest('.rdg-cell, button, td, th, li, p, .rdg-bar2 > span, .lbl, .rdg-cap');
      const cr = (cell || el).getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const inCell = !!el.closest('.rdg-cell');
      texts.push({ t: node.textContent.trim().slice(0, 30), fs, l: rr.left, r: rr.right, tp: rr.top, b: rr.bottom, cl: cr.left, cr: cr.right, ct: cr.top, cb: cr.bottom, inCell, cellId: inCell ? el.closest('.rdg-cell').id : '', cellPx: inCell ? el.closest('.rdg-cell').getBoundingClientRect().width : 0 });
    }
    const small = texts.filter(t => (t.inCell ? t.cellPx >= 52 : true) && t.fs < 24 - 0.01).map(t => `${t.t} ${t.fs}px`);
    const outside = texts.filter(t => t.l < t.cl - 1 || t.r > t.cr + 1 || t.tp < t.ct - 5 || t.b > t.cb + 5).map(t => `${t.t} outside its box`);
    const overlap = [];
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.tp, b.tp);
      if (ox > 1 && oy > 5) overlap.push(`${a.t} / ${b.t}`);
    }
    const sx = st.scrollWidth > st.clientWidth + 1 || document.scrollingElement.scrollWidth > innerWidth + 1, sy = st.scrollHeight > st.clientHeight + 1;
    const panel = document.getElementById('panel');
    return { bad: bad.slice(0, 6), small: small.slice(0, 6), outside: outside.slice(0, 6), overlap: overlap.slice(0, 6), sx, sy, cell: parseFloat(getComputedStyle(document.getElementById('gridBox')).getPropertyValue('--cell')), panelRight: panel.getBoundingClientRect().right, fs: document.getElementById('stage').classList.contains('is-fullscreen') };
  });
}
const fontsLabel = process.env.FONTCONFIG_FILE ? 'DejaVu' : 'default fonts';
{
  const states = [];
  states.push({ name: 'empty 10x10', o: {} });
  for (const id of ['A', 'B', 'C']) states.push({ name: `plan ${id}`, click: `[data-plan="${id}"]` });
  states.push({ name: 'plan C hidden', click: '[data-plan="C"]', hide: true });
  states.push({ name: 'plan C swapped', click: '[data-plan="C"]', swap: true });
  states.push({ name: 'plan A, one cell moved (invalid, sizes)', click: '[data-plan="A"]', plan: M.PRESETS[0].plan.replace('3', '1') });
  states.push({ name: 'invalid with many problems', plan: M.PRESETS[2].plan.split('').map((c, i) => i % 7 === 0 ? '0' : i % 11 === 0 ? '1' : c).join('') });
  states.push({ name: 'invalid hidden', plan: M.PRESETS[2].plan.split('').map((c, i) => i % 7 === 0 ? '0' : c).join(''), hide: true });
  for (const n of M.SIZES) for (const k of M.districtCounts(n, n)) states.push({ name: `${n}x${n}/${k} snake`, size: n, k, plan: snake(n, k) }, { name: `${n}x${n}/${k} empty`, size: n, k });
  states.push({ name: '10x10 within 2 voters', tol: 2, click: '[data-plan="A"]' });
  states.push({ name: '8x8/8 snake hidden', size: 8, k: 8, plan: snake(8, 8), hide: true });
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const page = await open({ width: w, height: h });
    await page.click('#fsBtn'); await settle(page, 200);
    let n = 0;
    for (const st of states) {
      // fresh start each time
      if (await page.evaluate(() => window.rdg.S.hidden)) await page.click('#hideBtn');
      await page.evaluate(() => { window.rdg.S.tool = 1; });
      if (st.size) { await page.selectOption('#sizeSel', String(st.size)).catch(() => {}); }
      else if (await page.evaluate(() => window.rdg.S.w) !== 10) await page.selectOption('#sizeSel', '10').catch(() => {});
      if (st.k) await page.selectOption('#kSel', String(st.k)).catch(() => {});
      else if (!st.size && await page.evaluate(() => window.rdg.S.k) !== 5) await page.selectOption('#kSel', '5').catch(() => {});
      await page.evaluate(() => window.rdg.set({ tol: 0, plan: '0'.repeat(window.rdg.S.w * window.rdg.S.h) }));
      if (st.tol) await page.evaluate(t => window.rdg.set({ tol: t }), st.tol);
      if (st.click) await page.click(st.click);
      if (st.swap) await page.click('#swapBtn');
      if (st.plan) await page.evaluate(p => window.rdg.set({ plan: p }), st.plan);
      if (st.hide) await page.click('#hideBtn');
      await settle(page, 60);
      const r = await fitReport(page);
      n++;
      ok(r.fs, `${w}x${h} ${fontsLabel}: ${st.name}: on the stage`);
      eq(r.bad, [], `${w}x${h} ${fontsLabel}: ${st.name}: everything is inside the window`);
      ok(!r.sx && !r.sy, `${w}x${h} ${fontsLabel}: ${st.name}: the window does not scroll`);
      eq(r.small, [], `${w}x${h} ${fontsLabel}: ${st.name}: every text is 24 px or more`);
      eq(r.outside, [], `${w}x${h} ${fontsLabel}: ${st.name}: every text is inside its container`);
      eq(r.overlap, [], `${w}x${h} ${fontsLabel}: ${st.name}: no two texts overlap`);
      if (st.name === 'empty 10x10' && w <= 1280) ok(r.cell >= 52, `${w}x${h}: the cell is at least 52 px (${r.cell})`);
    }
    ok(n === states.length, 'every state was measured');
    await page.close();
  }
}

lap('360 px: no sideways scroll');
// ================= 360 px: no sideways scroll =================
{
  const page = await open({ width: 360, height: 640 });
  for (const [name, fn] of [['first visit', () => {}], ['plan C', () => page.click('[data-plan="C"]')], ['invalid', () => setState(page, { plan: M.PRESETS[1].plan.replace('1', '2') })], ['8x8 with 8', async () => { await page.selectOption('#sizeSel', '8'); await page.selectOption('#kSel', '8'); await setState(page, { plan: snake(8, 8) }); }], ['hidden', () => page.click('#hideBtn')]]) {
    await fn(); await settle(page, 60);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(m.sw <= m.cw, `360 px ${fontsLabel}: ${name}: no sideways scroll (${m.sw} > ${m.cw})`);
  }
  await page.close();
}

lap('axe, light and dark');
// ================= axe, light and dark =================
for (const dark of [false, true]) {
  const page = await open({ dark });
  await page.click('[data-plan="C"]');
  let v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.help), [], `axe: nothing serious on plan C (${dark ? 'dark' : 'light'})`);
  await page.click('#hideBtn');
  await page.evaluate(() => window.rdg.set({ plan: '0'.repeat(100) }));
  v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.help), [], `axe: nothing serious on an empty hidden board (${dark ? 'dark' : 'light'})`);
  await page.close();
}

lap('no errors');
// ================= no errors =================
eq(problems, [], 'no console error and no page error in the whole run');

lap('end');
server.close(); await browser.close();
console.log(`smoke-redistricting-grid: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
