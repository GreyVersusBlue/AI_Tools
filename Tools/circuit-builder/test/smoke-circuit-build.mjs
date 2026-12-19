// smoke-circuit-build.mjs — building a circuit on 149 Circuit Builder in a real browser (S07 part 2, AI-296).
//
//   node Tools/circuit-builder/test/smoke-circuit-build.mjs   (npm run test:circuit-build)
//
// What it holds. THE SPEC'S SMOKE ITEM: a series pair (a 3.00 V battery and two bulbs) is placed, rotated, wired and
// solved BY POINTER (tiles dragged from the tray, the Rotate button, wire dragged from dot to dot with Wire on), and
// again BY KEYBOARD ONLY (Tab to the board, the arrow keys, Enter on a tile and on the board, R, W and the arrows),
// and both give the preset's board and its numbers (0.150 A, 0.450 W, 20 ohm); DELETE REMOVES a part and a piece of
// wire by pointer (click, Delete) and by keyboard (the cursor, the Delete key), and Undo (the button, Ctrl+Z) puts
// each back. Also: every action is announced with its column and row; a part dropped on a taken edge goes the next
// way round; Rotate with no room, the forty-first part and a wire into a part are refused and said; a click on a
// switch placed from the tray closes it; the battery's voltage and the resistor's value come from the choices, for
// the chosen part and for the next one placed; a preset that is changed becomes "Your own circuit"; a bulb with more
// than 6.75 V across it reads "blown"; with Wire on, a drag that starts on a dot with wire already on it (the end
// of a stroke, mid-wire, a T-junction, a corner) lays wire (the AI-296 verifier's finding); three 5 ohm resistors side by side on 9.00 V read 5.400 A and 1.7 ohm and are
// NOT a short (the part 1 verifier's finding); Clear board, and Undo after it. THE LAYOUT, for every board built
// here (the series pair, a board with parts on the top and bottom rows and a banner, a crowded board of 40 parts,
// numbers on and off, pictures and symbols, Wire on): at 1280x720, 1920x1080 and 1024x768 every stage text is
// inside the picture, none overlap, no label or banner lies on a part or a wire, every tray name is inside its
// tile, the side column's text is inside the column; at 1280x720 every stage text is 24 px or more as drawn. At
// 360 px wide the page does not scroll sideways. Axe clean in both themes, nothing stored, nothing offsite. Run it
// again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 9417.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { layoutProblems } from './_layout.mjs';

const PORT = 9417;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/149-circuit-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const CIRCUIT = ['current', 'power', 'req'];
const PART = ['sel', 'v', 'i', 'r', 'p', 'glow'];
const N = (c, r) => r * 18 + c;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const read = ids => Promise.all(ids.map(readout));
  const last = () => page.evaluate(() => window.live.last());
  const banner = () => page.getAttribute('#svg', 'data-banner');
  const net = () => page.evaluate(() => ({ parts: window.cb.state.net.parts.map(p => [p.type, p.name, p.a, p.b]), wires: window.cb.state.net.wires.length }));
  const cursor = () => page.evaluate(() => window.cb.state.cursor);
  const labels = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#labels text')].map(t => [t.getAttribute('data-label'), [...t.querySelectorAll('tspan')].map(s => s.textContent)])));
  /* a point of the 900 by 600 picture, on the screen */
  const at = (x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('svg').getBoundingClientRect(), k = r.width / 900; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const dot = (c, r) => at(25 + 50 * c, 25 + 50 * r);
  const tile = name => page.evaluate(name => { const r = document.querySelector(`[data-tile="${name}"] .cb-tile-box`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 3]; }, name);
  /* drag a tile so the part's middle lands between dot (c, r) and the dot to its right */
  const dragTile = async (name, c, r) => {
    const from = await tile(name), to = await at(50 + 50 * c, 25 + 50 * r);
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
    await page.mouse.move(to[0], to[1], { steps: 4 });
    await page.mouse.up();
  };
  /* press on the first dot, pass over each of the others in turn, let go on the last */
  const dragWire = async (...dots) => {
    const first = await dot(...dots[0]);
    await page.mouse.move(first[0], first[1]);
    await page.mouse.down();
    for (const d of dots.slice(1)) { const p = await dot(...d); await page.mouse.move(p[0], p[1], { steps: 12 }); }
    await page.mouse.up();
  };
  const press = async (key, times = 1) => { for (let k = 0; k < times; k++) await page.keyboard.press(key); };
  /* Tab (or Shift+Tab) until the keyboard is on what `want` names; false if it never gets there */
  const tabTo = async (want, back) => {
    for (let k = 0; k < 90; k++) {
      await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
      const here = await page.evaluate(() => { const e = document.activeElement; return { id: e.id, tile: e.getAttribute('data-tile'), part: e.getAttribute('data-part') }; });
      if ((want.id && here.id === want.id) || (want.tile && here.tile === want.tile) || (want.part && here.part === want.part)) return true;
    }
    return false;
  };
  const SERIES = await page.evaluate(() => { const p = window.CircuitPresets.get('series'); return { parts: p.parts.map(q => [q.type, q.name, q.a, q.b]), wires: p.wires.length }; });

  /* ── an empty board ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('.cb-tile')].map(t => [t.getAttribute('data-tile'), t.querySelector('[data-text="tile"]').textContent])), [['battery', 'Battery'], ['bulb', 'Bulb'], ['resistor', 'Resistor'], ['switch', 'Switch'], ['ammeter', 'Ammeter'], ['voltmeter', 'Voltmeter'], ['wire', 'Wire']], 'the tray: six parts and the wire tool');
  await page.selectOption('#circuit', 'empty');
  eq([await read(CIRCUIT), await banner(), await net()], [['—', '—', '—'], '', { parts: [], wires: 0 }], 'Empty board: nothing on it, no readouts, no banner');
  eq(await page.getAttribute('#svg', 'aria-label'), 'Empty board. The board is empty.', 'and the picture says so');
  ok(await page.evaluate(() => !document.getElementById('svg').classList.contains('has-cursor')), 'no board cursor is drawn before the board is used');

  /* ── BY POINTER: place, rotate, wire and solve a series pair ── */
  await dragTile('battery', 3, 5);
  eq(await net(), { parts: [['battery', 'Battery', N(3, 5), N(4, 5)]], wires: 0 }, 'a battery dragged from the tray lies where it was dropped, + on the left');
  eq(await last(), 'Battery placed, + end at column 4, row 6, − end at column 5, row 6. Open circuit: no complete loop, so no current.', 'and it is announced with its column and row');
  eq([await page.inputValue('#circuit'), await page.evaluate(() => document.getElementById('circuit').selectedOptions[0].textContent)], ['own', 'Your own circuit'], 'the menu now says it is the teacher’s own circuit');
  eq(await banner(), 'open', 'a battery alone: the open-circuit banner');
  eq((await read(PART))[0], 'Battery', 'the part just placed is the chosen one');
  await page.click('#rotate');
  eq((await net()).parts[0], ['battery', 'Battery', N(3, 5), N(3, 6)], 'Rotate turns it a quarter turn about its + end: now pointing down');
  eq(await last(), 'Battery turned: now + end at column 4, row 6, − end at column 4, row 7. Open circuit: no complete loop, so no current.', 'and says so');
  await dragTile('bulb', 6, 2);
  await dragTile('bulb', 11, 2);
  eq((await net()).parts.slice(1), [['bulb', 'Bulb A', N(6, 2), N(7, 2)], ['bulb', 'Bulb B', N(11, 2), N(12, 2)]], 'two bulbs dragged into place: Bulb A and Bulb B');
  await page.click('[data-tile="wire"]');
  eq([await page.getAttribute('[data-tile="wire"]', 'aria-pressed'), await page.evaluate(() => document.getElementById('svg').classList.contains('is-wiring'))], ['true', true], 'Wire is on');
  ok(/^Wire on\. Drag from dot to dot/.test(await last()), 'and announced');
  ok(/^Wire is on/.test(await page.textContent('#mode')), 'and the side column says so');
  await dragWire([3, 5], [3, 2], [6, 2]);
  eq((await net()).wires, 6, 'a wire dragged up from the battery’s + and along to bulb A: 6 pieces');
  eq(await last(), 'Wire laid to column 7, row 3: 6 pieces. Open circuit: no complete loop, so no current.', 'and announced');
  await dragWire([7, 2], [11, 2]);
  await dragWire([12, 2], [15, 2], [15, 9], [3, 9], [3, 6]);
  await page.click('[data-tile="wire"]');
  eq(await page.getAttribute('[data-tile="wire"]', 'aria-pressed'), 'false', 'Wire is off again');
  eq(await net(), SERIES, 'built by pointer: the same board as the preset “Two bulbs in series”, part for part');
  eq([await read(CIRCUIT), await banner()], [['0.150 A', '0.450 W', '20 Ω'], ''], 'and it solves: 0.150 A, 0.450 W, 20 ohm, no banner');
  eq(await labels(), { p1: ['Battery', '3.00 V'], p2: ['Bulb A'], p3: ['Bulb B'] }, 'every part is labelled');
  ok(Math.abs(await page.evaluate(() => Number(document.querySelector('[data-part="p2"] [data-glow]').getAttribute('data-glow'))) - 1 / 3) < 1e-3, 'each bulb is drawn at a third');
  ok(await page.evaluate(() => document.querySelectorAll('[data-arrow]').length) > 10, 'with current arrows on the wires');
  const pointerShot = await page.evaluate(() => JSON.stringify(window.cb.state.net.parts.map(p => [p.type, p.a, p.b, p.value])));

  /* delete by pointer: a part, then a piece of wire; Undo puts each back */
  await page.click('[data-part="p3"]');
  eq(await read(PART), ['Bulb B', '1.50 V', '0.150 A', '10 Ω', '0.225 W', '33%'], 'click bulb B: its readouts');
  await page.click('#delete');
  eq([(await net()).parts.length, await banner(), await last()], [2, 'open', 'Bulb B deleted. Open circuit: no complete loop, so no current.'], 'Delete removes bulb B: open circuit, bulb A dark');
  await page.click('#undo');
  eq([await net(), await read(CIRCUIT)], [SERIES, ['0.150 A', '0.450 W', '20 Ω']], 'Undo puts it back');
  ok(/^Undone\. /.test(await last()), 'and says so');
  const mid = await at(25 + 50 * 9 + 25, 25 + 50 * 2);
  await page.mouse.click(mid[0], mid[1] + 3);
  eq(await read(PART), ['A piece of wire', '0.00 V', '0.150 A', '0 Ω', '0.000 W', '—'], 'click a piece of wire: 0.150 A through it, nothing across it');
  ok(await page.evaluate(() => document.querySelectorAll('.cb-wire.is-selected').length) === 1, 'and it is marked');
  await page.keyboard.press('Delete');
  eq([(await net()).wires, await banner(), await last()], [SERIES.wires - 1, 'open', 'Piece of wire deleted. Open circuit: no complete loop, so no current.'], 'the Delete key removes that one piece: open circuit');
  await page.keyboard.press('Control+z');
  eq(await net(), SERIES, 'Ctrl+Z puts it back');

  /* ── BY KEYBOARD ONLY: the same circuit, with no pointer at all ── */
  await page.focus('#circuit');
  await page.keyboard.press('ArrowUp');
  eq([await page.inputValue('#circuit'), await net()], ['empty', { parts: [], wires: 0 }], 'the menu, by keyboard: Empty board');
  ok(await tabTo({ id: 'board' }, true), 'Shift+Tab reaches the board');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('has-cursor') && document.getElementById('svg').classList.contains('board-focus')), 'the board cursor is drawn, heavy, while the board has the keyboard');
  await page.keyboard.press('Home'); await press('ArrowUp', 9);
  eq(await page.evaluate(() => [document.activeElement.getAttribute('role'), document.activeElement.getAttribute('aria-label')]), ['button', 'Board cursor: column 1, row 1, empty'], 'Home and the up arrow take it to the top left corner, and it says where it is and what is under it');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft');
  eq(await cursor(), 0, 'it does not leave the board');
  await press('ArrowRight', 3); await press('ArrowDown', 5);
  eq([await cursor(), await last()], [N(3, 5), 'Column 4, row 6, empty.'], 'the arrow keys move the cursor, and each move is announced');
  ok(await tabTo({ tile: 'battery' }), 'Tab reaches the Battery tile');
  await page.keyboard.press('Enter');
  eq([await net(), await last()], [{ parts: [['battery', 'Battery', N(3, 5), N(4, 5)]], wires: 0 }, 'Battery placed, + end at column 4, row 6, − end at column 5, row 6. Open circuit: no complete loop, so no current.'], 'Enter on the tile places a battery at the cursor');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-tile')), 'battery', 'the keyboard stays on the tile');
  await page.keyboard.press('r');
  eq((await net()).parts[0], ['battery', 'Battery', N(3, 5), N(3, 6)], 'R turns it: pointing down');
  ok(await tabTo({ id: 'board' }, true), 'Shift+Tab goes back to the board');
  await press('ArrowUp', 3); await press('ArrowRight', 3);
  ok(await tabTo({ tile: 'bulb' }), 'Tab reaches the Bulb tile');
  await page.keyboard.press('Enter');
  ok(await tabTo({ id: 'board' }, true), 'and back to the board');
  await press('ArrowRight', 5);
  await page.keyboard.press('Enter');
  eq([(await net()).parts.slice(1), await last()], [[['bulb', 'Bulb A', N(6, 2), N(7, 2)], ['bulb', 'Bulb B', N(11, 2), N(12, 2)]], 'Bulb B placed, from column 12, row 3 to column 13, row 3. Open circuit: no complete loop, so no current.'], 'Enter on the board places the chosen part (a bulb) at the cursor');
  eq(await page.evaluate(() => document.activeElement.id), 'board', 'and the keyboard stays on the board');
  await press('ArrowLeft', 4);
  await page.keyboard.press('w');
  ok(/^Wire on\./.test(await last()) && /column 8, row 3/.test(await last()), 'W switches Wire on, and says where the wire starts');
  await page.keyboard.press('ArrowRight');
  eq([(await net()).wires, await last()], [1, 'Wire laid to column 9, row 3: 1 piece. Open circuit: no complete loop, so no current.'], 'an arrow key lays one piece, announced');
  await press('ArrowRight', 3);
  await page.keyboard.press('w');
  eq([(await net()).wires, await last()], [4, 'Wire off.'], 'W again stops: 4 pieces from bulb A to bulb B');
  await page.keyboard.press('ArrowRight');
  eq([await cursor(), (await net()).wires], [N(12, 2), 4], 'with Wire off the arrows only move the cursor (along bulb B)');
  await page.keyboard.press('w');
  await press('ArrowRight', 3); await press('ArrowDown', 7);
  await press('Shift+ArrowLeft', 2); await press('ArrowLeft', 2);
  await press('ArrowUp', 3);
  eq([await cursor(), (await net()).wires], [N(3, 6), 4 + 3 + 7 + 12 + 3], 'round the outside to the battery’s − end (Shift+arrow lays five at a time)');
  await page.keyboard.press('Escape');
  eq(await last(), 'Wire off.', 'Escape stops the wire too');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('w');
  await press('ArrowUp', 3); await press('ArrowRight', 3);
  await page.keyboard.press('w');
  eq(await net(), SERIES, 'built by keyboard alone: the same board as the preset, part for part');
  eq([await read(CIRCUIT), await banner()], [['0.150 A', '0.450 W', '20 Ω'], ''], 'and it solves: 0.150 A, 0.450 W, 20 ohm');
  eq(await page.evaluate(() => JSON.stringify(window.cb.state.net.parts.map(p => [p.type, p.a, p.b, p.value]))), pointerShot, 'the keyboard and the pointer built the same circuit');
  eq(await page.getAttribute('#board', 'aria-label'), 'Board cursor: column 7, row 3, Bulb A', 'the cursor names the part under it');
  /* delete by keyboard: the part under the cursor, then the wire under it */
  await page.keyboard.press('Delete');
  eq([(await net()).parts.map(p => p[1]), await banner(), await last()], [['Battery', 'Bulb B'], 'open', 'Bulb A deleted. Open circuit: no complete loop, so no current.'], 'Delete removes the part under the cursor');
  await page.keyboard.press('Control+z');
  eq(await net(), SERIES, 'Ctrl+Z puts it back');
  ok(await tabTo({ id: 'board' }, true) || await page.evaluate(() => document.activeElement.id === 'board'), 'the board has the keyboard');
  await page.focus('#board');
  await press('ArrowRight', 3);
  eq(await page.getAttribute('#board', 'aria-label'), 'Board cursor: column 10, row 3, wire', 'the cursor on a wire says wire');
  await page.keyboard.press('Backspace');
  eq([(await net()).wires, await last()], [SERIES.wires - 2, '2 pieces of wire deleted at column 10, row 3. Open circuit: no complete loop, so no current.'], 'Backspace (or Delete) removes the wire that ends at the cursor');
  await page.keyboard.press('Control+z');
  eq([await net(), await read(CIRCUIT)], [SERIES, ['0.150 A', '0.450 W', '20 Ω']], 'and Ctrl+Z puts it back');
  /* a focused part: Enter chooses it, R turns it, Delete removes it and the keyboard goes to the board */
  ok(await tabTo({ part: 'p3' }), 'Tab reaches bulb B');
  await page.keyboard.press('Enter');
  eq((await read(PART))[0], 'Bulb B', 'Enter chooses it');
  await page.keyboard.press('r');
  eq([(await net()).parts[2], await page.evaluate(() => document.activeElement.getAttribute('data-part'))], [['bulb', 'Bulb B', N(11, 2), N(11, 3)], 'p3'], 'R turns the part with the keyboard, which stays on it');
  await page.keyboard.press('Delete');
  eq([(await net()).parts.length, await page.evaluate(() => document.activeElement.id)], [2, 'board'], 'Delete removes it, and the keyboard goes to the board');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  eq(await net(), SERIES, 'two Undos: back to the series pair');

  /* ── Wire on: a drag may start on a dot that already has wire (the AI-296 verifier's finding: the 20 px hit line
     of a laid wire took the pointer there, so a branch from a corner, a T or the end of a stroke laid nothing) ── */
  await page.evaluate(() => window.cb.load('empty'));
  await page.click('[data-tile="wire"]');
  await dragWire([2, 2], [6, 2]);
  eq((await net()).wires, 4, 'Wire on: a first stroke, 4 pieces');
  const under = async (c, r) => { const p = await dot(c, r); return page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.id || e.getAttribute('class'); }, p); };
  eq([await under(6, 2), await under(4, 2), await under(2, 2)], ['board', 'board', 'board'], 'with Wire on, the board (not a laid wire) is under the pointer at a wired dot');
  await dragWire([6, 2], [6, 5]);
  eq([(await net()).wires, await last()], [7, 'Wire laid to column 7, row 6: 3 pieces. No battery on the board, so no current.'], 'a drag from the end of the earlier stroke lays 3 more pieces, announced');
  await dragWire([4, 2], [4, 4]);
  eq((await net()).wires, 9, 'a drag from the middle of a laid wire branches off it: 2 more');
  ok(await page.evaluate(() => !!document.querySelector('[data-joint="' + (2 * 18 + 4) + '"]')), 'which makes a T-junction there');
  await dragWire([4, 2], [4, 0]);
  eq([(await net()).wires, await last()], [11, 'Wire laid to column 5, row 1: 2 pieces. No battery on the board, so no current.'], 'a drag from the T-junction lays 2 more, announced');
  await dragWire([6, 2], [8, 2]);
  eq((await net()).wires, 13, 'and a drag from a corner lays 2 more');
  await page.click('[data-tile="wire"]');
  eq(await under(3, 2), 'cb-wire-hit', 'with Wire off, a laid wire takes the pointer again');
  const wmid = await at(25 + 50 * 2 + 25, 25 + 50 * 2);
  await page.mouse.click(wmid[0], wmid[1]);
  eq((await read(PART))[0], 'A piece of wire', 'so a click still chooses a piece of wire');
  await page.keyboard.press('Delete');
  eq((await net()).wires, 12, 'and Delete still removes it');

  /* ── refusals, each said ── */
  await page.evaluate(() => window.cb.load('empty'));
  await dragTile('bulb', 4, 4);
  await dragTile('resistor', 4, 4);
  eq([(await net()).parts[1], await last()], [['resistor', 'Resistor', 5 + 4 * 18 - 1, 5 + 5 * 18 - 1], 'Resistor placed, from column 5, row 5 to column 5, row 6. Open circuit: no complete loop, so no current.'].map((v, i) => i ? v.replace('Open circuit: no complete loop, so no current.', 'No battery on the board, so no current.') : v), 'a part dropped on a taken edge goes the next way round, and says where its ends are');
  await page.click('[data-tile="wire"]');
  await dragWire([2, 4], [8, 4]);
  eq([(await net()).wires, await last()], [2, 'Wire laid to column 5, row 5: 2 pieces. A part is in the way. Wire stops at column 5, row 5. No battery on the board, so no current.'], 'a wire dragged into a part stops there, and says so');
  await page.click('[data-tile="wire"]');
  await page.evaluate(() => { const B = window.CircuitBoard, n = window.cb.state.net; B.addWire(n, 4 + 4 * 18, 4 + 3 * 18); B.addWire(n, 4 + 4 * 18, 4 + 5 * 18); window.cb.refresh(); });
  await page.click('[data-part="p1"]');
  await page.click('#rotate');
  eq([(await net()).parts[0], await last()], [['bulb', 'Bulb A', N(4, 4), N(5, 4)], 'No room to turn Bulb A.'], 'Rotate with every other way taken: refused, and said');
  await page.evaluate(() => { window.cb.load('empty'); const B = window.CircuitBoard, n = window.cb.state.net; for (let k = 0; k < 40; k++) B.place(n, 'resistor', (k % 9) * 2 + Math.floor(k / 9) * 2 * 18, 0); window.cb.refresh(); });
  await dragTile('bulb', 2, 9);
  eq([(await net()).parts.length, await last()], [40, 'The board has 40 parts, the most it holds.'], 'the forty-first part is refused, and said');
  await page.evaluate(() => window.cb.load('empty'));
  await page.click('#delete');
  eq(await last(), 'Nothing to delete: click a part or a piece of wire, or move the board cursor onto one.', 'Delete with nothing chosen says what to do');
  await page.click('#rotate');
  eq(await last(), 'Nothing to turn: click a part, or move the board cursor onto one.', 'and so does Rotate');
  const bat = await tile('battery');
  await page.mouse.move(bat[0], bat[1]); await page.mouse.down(); await page.mouse.move(bat[0] + 60, bat[1], { steps: 3 }); await page.mouse.up();
  eq([(await net()).parts.length, await last()], [0, 'Battery not placed: drop it on the board, above the tray.'], 'a tile let go over the tray places nothing');
  await page.mouse.click(bat[0], bat[1]);
  eq([await page.evaluate(() => window.cb.state.chosen), await page.textContent('#mode')], ['battery', 'Chosen part: Battery. Drag it from the tray, or press Enter on the board to place it at the cursor.'], 'a click on a tile chooses it for Enter');
  ok(await page.evaluate(() => document.querySelector('[data-tile="battery"]').classList.contains('is-chosen') && document.querySelector('[data-tile="battery"]').getAttribute('aria-label') === 'Battery, the chosen part'), 'and the tile says so');

  /* ── a switch from the tray; the choices; a changed preset; a blown bulb ── */
  await page.evaluate(() => window.cb.load('one'));
  await page.click('[data-part="battery"]');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="volts"] input:checked').value), '4.5', 'choosing a battery shows its voltage in the choice');
  await page.click('[data-sim-control="volts"] input[value="9"]');
  eq([await page.inputValue('#circuit'), await last()], ['own', 'Battery is now 9.00 volts. A bulb has blown. Open circuit: no complete loop, so no current.'], 'the chosen battery takes the new voltage, and the preset becomes the teacher’s own circuit');
  eq([(await labels()).A, await banner()], [['Bulb A', 'blown'], 'blown'], '9.00 V across one bulb: it reads blown, and the banner says a bulb has blown (part 3; part 2 said open here)');
  await page.click('[data-part="A"]');
  eq([await read(PART), await last()], [['Bulb A', '9.00 V', '0.000 A', 'A break (blown)', '0.000 W', '0%'], 'Bulb A: blown. More than 6.75 volts was across it, and it is now a break in the circuit.'], 'the blown bulb’s readouts and what is said');
  await page.click('#undo');
  eq([await page.inputValue('#circuit'), await read(CIRCUIT)], ['one', ['0.450 A', '2.025 W', '10 Ω']], 'Undo: the preset again, at 4.50 V');
  await page.click('[data-sim-control="ohms"] input[value="50"]');
  eq(await last(), 'The next resistor placed will be 50 ohms.', 'with no resistor chosen, the choice is for the next one');
  await page.evaluate(() => window.cb.load('switch'));
  await page.click('[data-part="S"]');
  await page.click('[data-part="S"]');
  await page.evaluate(() => { const B = window.CircuitBoard, n = window.cb.state.net; B.removeWire(n, 8 + 2 * 18, 9 + 2 * 18); window.cb.refresh(); });
  await dragTile('resistor', 8, 2);
  eq([(await net()).parts[3], await read(CIRCUIT)], [['resistor', 'Resistor', N(8, 2), N(9, 2)], ['0.000 A', '0.000 W', 'Infinite: no complete loop']], 'a 50 ohm resistor dropped into the gap of the switch circuit (switch open)');
  await page.click('[data-part="S"]');
  eq([await read(CIRCUIT), (await labels()).p1], [['0.075 A', '0.338 W', '60 Ω'], ['Resistor', '50 Ω']], 'close the switch: 4.50 V over 60 ohm is 0.075 A');
  await page.click('[data-part="p1"]');
  await page.click('[data-sim-control="ohms"] input[value="5"]');
  eq([await read(CIRCUIT), await last()], [['0.300 A', '1.350 W', '15 Ω'], 'Resistor is now 5 ohms. Battery current 0.300 amperes, total power 1.350 watts.'], 'the chosen resistor takes the new value: 0.300 A');
  await dragTile('switch', 5, 6);
  await page.click('[data-part="p2"]');
  eq([(await labels()).p2, await page.getAttribute('[data-part="p2"]', 'aria-pressed')], [['Switch 2', 'closed'], 'true'], 'a switch from the tray starts open, and a click closes it');

  /* ── the verifier's circuit: three 5 ohm resistors side by side on 9.00 V are not a short ── */
  await page.evaluate(() => {
    window.cb.load('empty');
    const B = window.CircuitBoard, n = window.cb.state.net, N = (c, r) => r * 18 + c;
    B.place(n, 'battery', N(3, 4), 1, { V: 9 });
    [7, 10, 13].forEach(c => { B.place(n, 'resistor', N(c, 4), 1, { R: 5 }); B.lay(n, N(c, 2), N(c, 4)); B.lay(n, N(c, 5), N(c, 7)); });
    B.lay(n, N(3, 4), N(3, 2)); B.lay(n, N(3, 2), N(13, 2)); B.lay(n, N(3, 5), N(3, 7)); B.lay(n, N(3, 7), N(13, 7));
    window.cb.refresh();
  });
  eq([await read(CIRCUIT), await banner()], [['5.400 A', '48.600 W', '1.7 Ω'], ''], 'three 5 ohm resistors in parallel on 9.00 V: 5.400 A through 1.7 ohm, and no short banner');
  await page.evaluate(() => { const B = window.CircuitBoard, n = window.cb.state.net; B.lay(n, 5 + 2 * 18, 5 + 7 * 18); window.cb.refresh(); });
  eq([await read(CIRCUIT), await banner()], [['Too large to show', '—', 'Almost 0 Ω'], 'short'], 'a wire straight across the same battery is a short');
  await page.click('.cb-wire-hit[data-wire-hit="0"]', { force: true });
  ok(!/\d{4,}|e\+|Infinity|NaN/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('#svg [aria-label]')].map(e => e.getAttribute('aria-label')).join(' ') + window.live.last())), 'no huge number, Infinity or NaN anywhere, with a wire of the short chosen');

  /* ── a small battery driven backwards by a larger one is not said to deliver ── */
  await page.evaluate(() => {
    window.cb.load('empty');
    const B = window.CircuitBoard, n = window.cb.state.net, N = (c, r) => r * 18 + c;
    B.place(n, 'battery', N(3, 4), 1, { V: 6 }); B.place(n, 'battery', N(7, 2), 0, { V: 1.5 }); B.place(n, 'bulb', N(12, 4), 1);
    B.lay(n, N(3, 4), N(3, 2)); B.lay(n, N(3, 2), N(7, 2)); B.lay(n, N(8, 2), N(12, 2)); B.lay(n, N(12, 2), N(12, 4)); B.lay(n, N(12, 5), N(12, 7)); B.lay(n, N(12, 7), N(3, 7)); B.lay(n, N(3, 7), N(3, 5));
    window.cb.refresh();
  });
  await page.click('[data-part="p2"]');
  eq([await read(PART), await last()], [['Battery 2', '1.50 V', '0.450 A', '—', '0.675 W taken in', '—'], 'Battery 2, 1.50 volts, driven backwards by a larger battery: 0.450 amperes enter its + terminal.'], '6.00 V against a reversed 1.50 V battery: the small one takes energy in, and is not said to deliver');
  await page.click('[data-part="p1"]');
  eq([await read(PART), await readout('current')], [['Battery', '6.00 V', '0.450 A', '—', '2.700 W delivered', '—'], 'Several batteries: click one to see its current'], 'the large one delivers; the circuit readout says to click a battery');
  /* Escape stops Wire wherever the keyboard is; the board taking the keyboard lets go of a part chosen before */
  await page.focus('[data-tile="wire"]');
  await page.keyboard.press('Enter');
  eq(await page.getAttribute('[data-tile="wire"]', 'aria-pressed'), 'true', 'Enter on the Wire tile switches Wire on');
  await page.keyboard.press('Escape');
  eq([await page.getAttribute('[data-tile="wire"]', 'aria-pressed'), await last()], ['false', 'Wire off.'], 'Escape stops it with the keyboard still on the tile');
  await page.click('[data-part="p3"]');
  await page.evaluate(() => window.cb.setCursor(0));
  await page.focus('#board');
  await page.keyboard.press('Delete');
  eq([(await net()).parts.length, await last()], [3, 'Nothing to delete: click a part or a piece of wire, or move the board cursor onto one.'], 'with the keyboard on the board, Delete means the cursor: a part chosen earlier elsewhere is not removed');

  /* ── Clear board, Reset ── */
  await page.click('#clear');
  eq([await net(), await page.inputValue('#circuit'), await last()], [{ parts: [], wires: 0 }, 'empty', 'Board cleared. Undo brings it back.'], 'Clear board empties it');
  await page.click('#undo');
  eq((await net()).parts.length, 3, 'and Undo brings it back');
  await page.click('#reset');
  eq([await page.inputValue('#circuit'), await page.evaluate(() => window.panel.values()), await page.evaluate(() => [window.cb.state.wiring, window.cb.state.chosen])], ['series', { volts: '3', ohms: '10', numbers: false, schematic: false }, [false, 'bulb']], 'Reset: the series pair, the choices and the tray as they opened');

  /* ── moving a placed part (WS21): by pointer, and by the arrow keys on the focused part ── */
  const partAt = id => page.evaluate(id => { const q = window.cb.state.net.parts.find(x => x.id === id); return [q.a, q.b]; }, id);
  const midOf = async (a, b) => { const c = n => [n % 18, Math.floor(n / 18)]; const [ac, ar] = c(a), [bc, br] = c(b); return at(25 + 50 * (ac + bc) / 2, 25 + 50 * (ar + br) / 2); };
  const dragPart = async (id, toA, opts = {}) => {
    const [a, b] = await partAt(id), from = await midOf(a, b), dc = (b % 18) - (a % 18), dr = Math.floor(b / 18) - Math.floor(a / 18);
    const to = await at(25 + 50 * ((toA % 18) + dc / 2), 25 + 50 * (Math.floor(toA / 18) + dr / 2));
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 5 });
    await page.mouse.move(to[0], to[1], { steps: 5 });
    if (opts.escape) { await page.keyboard.press('Escape'); }
    if (opts.peek) opts.peek = await page.evaluate(() => ({ ghost: document.querySelectorAll('#ghost .cb-ghost-edge').length, refused: document.querySelectorAll('#ghost .is-refused').length, lifted: document.querySelectorAll('.cb-part.is-lifted').length }));
    await page.mouse.up();
  };
  /* a fresh page, so the Undo stack (60 deep) has room to count in; a lone resistor with a piece of wire at its left end, and an open switch, on an empty board */
  await page.reload();
  await settle(page, 300);
  await page.selectOption('#circuit', 'empty');
  await page.evaluate(() => { const N = (c, r) => r * 18 + c, c = window.cb; c.state.ohms = 20; c.placeAt('resistor', N(5, 5), 0); c.placeAt('switch', N(5, 8), 0); window.CircuitBoard.addWire(c.state.net, N(4, 5), N(5, 5)); c.refresh(); });
  const MOVE0 = await net();
  eq(MOVE0, { parts: [['resistor', 'Resistor', N(5, 5), N(6, 5)], ['switch', 'Switch', N(5, 8), N(6, 8)]], wires: 1 }, 'a resistor with a wire at its left end, and an open switch');
  const depth0 = await page.evaluate(() => window.cb.undoDepth());
  const peek = { peek: true };
  await dragPart('p1', N(8, 3), peek);
  eq([peek.peek.lifted, peek.peek.ghost], [1, 1], 'while the pointer is down the part is dimmed and one ghost edge shows where it would land');
  eq([await partAt('p1'), (await net()).wires, await page.evaluate(() => window.cb.undoDepth())], [[N(8, 3), N(9, 3)], 1, depth0 + 1], 'dragged to column 9, row 4: a on the dot below the pointer, b one step right, the wire still where it was, one Undo step');
  eq(await last(), 'Resistor moved: from column 9, row 4 to column 10, row 4. No battery on the board, so no current.', 'and the move is announced with its columns and rows');
  eq(await page.evaluate(() => window.cb.state.selected), 'p1', 'the moved part is the chosen one (a drop is not a click on it)');
  await page.click('#undo');
  eq([await partAt('p1'), await page.evaluate(() => window.cb.undoDepth())], [[N(5, 5), N(6, 5)], depth0], 'Undo puts it back');
  /* a drag of a switch moves it and does not flip it */
  await dragPart('p2', N(10, 8));
  eq([await partAt('p2'), await page.evaluate(() => window.cb.state.net.parts[1].value.closed)], [[N(10, 8), N(11, 8)], false], 'dragging a switch moves it and does not close it');
  await page.click('[data-part="p2"]');
  eq(await page.evaluate(() => window.cb.state.net.parts[1].value.closed), true, 'a plain click on it still closes it');
  /* Escape cancels */
  const before = JSON.stringify(await net());
  await dragPart('p1', N(10, 2), { escape: true });
  eq([JSON.stringify(await net()), await last()], [before, 'Move cancelled.'], 'Escape during a drag cancels it: nothing moved, said so');
  ok(await page.evaluate(() => !document.querySelector('.cb-part.is-lifted') && !document.querySelector('#ghost *')), 'and the ghost and the dimming are gone');
  /* refused places: off the board, onto a taken edge */
  const depth1 = await page.evaluate(() => window.cb.undoDepth());
  await dragPart('p1', N(17, 5));
  eq([await partAt('p1'), await last(), await page.evaluate(() => window.cb.undoDepth())], [[N(5, 5), N(6, 5)], 'Not moved: the part would hang off the board.', depth1], 'dropped at the last column, b would be off the board: refused, said, no Undo step');
  await dragPart('p1', N(10, 8));
  eq([await partAt('p1'), await last()], [[N(5, 5), N(6, 5)], 'Not moved: that place is taken by another part or a piece of wire.'], 'dropped on the switch’s edge: refused and said');
  const refusedPeek = { peek: true };
  await dragPart('p1', N(10, 8), refusedPeek);
  ok(refusedPeek.peek.refused === 1, 'and the ghost shows red while the drop would be refused');
  /* by keyboard */
  ok(await tabTo({ part: 'p1' }), 'Tab reaches the resistor');
  await page.keyboard.press('ArrowRight');
  eq([await partAt('p1'), await page.evaluate(() => document.activeElement.getAttribute('data-part'))], [[N(6, 5), N(7, 5)], 'p1'], 'ArrowRight moves the focused part one dot right, and the keyboard stays on it');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  eq(await partAt('p1'), [N(6, 7), N(7, 7)], 'ArrowDown twice: two rows down');
  await page.keyboard.press('Shift+ArrowLeft');
  eq(await partAt('p1'), [N(1, 7), N(2, 7)], 'Shift+ArrowLeft: five dots left');
  await page.keyboard.press('ArrowLeft');
  eq(await partAt('p1'), [N(0, 7), N(1, 7)], 'ArrowLeft once more: to the left edge');
  await page.keyboard.press('ArrowLeft');
  eq([await partAt('p1'), await last()], [[N(0, 7), N(1, 7)], 'Resistor stays at column 1, row 8.'], 'and no further: it does not leave the board');
  eq(await page.evaluate(() => window.cb.undoDepth()), depth1 + 5, 'each key press that moved it is one Undo step');
  await page.keyboard.press('Control+z');
  eq(await partAt('p1'), [N(1, 7), N(2, 7)], 'Ctrl+Z takes the last key move back');
  /* a part is joined to what it lands on: the series pair with Bulb B moved off its wires and back */
  await page.click('#reset');
  const SER = await net();
  const bulbB = await partAt('B');
  await dragPart('B', bulbB[0] + 18 * 3);
  eq([await banner(), (await read(['current']))[0]], ['open', '0.000 A'], 'Bulb B dragged three rows down, off its wires: the loop is open, no current');
  await dragPart('B', bulbB[0]);
  eq([await net(), await banner(), (await read(CIRCUIT))], [SER, '', ['0.150 A', '0.450 W', '20 Ω']], 'and dragged back onto its wires: the same board, 0.150 A, 0.450 W, 20 ohm again');
  eq(page.__errs, [], 'no page errors while parts were moved');

  /* ── the layout holds, for every board built here ── */
  const BOARDS = {
    'series pair': () => { window.cb.load('series'); const n = window.cb.state.net; n.parts.forEach(p => { delete p.label; }); },
    'top and bottom rows, open': () => {
      window.cb.load('empty');
      const B = window.CircuitBoard, n = window.cb.state.net, N = (c, r) => r * 18 + c;
      B.place(n, 'battery', N(0, 0), 0, { V: 6 }); B.place(n, 'bulb', N(8, 0), 0); B.place(n, 'switch', N(15, 0), 0);
      B.place(n, 'ammeter', N(8, 9), 0); B.place(n, 'voltmeter', N(16, 9), 0); B.place(n, 'resistor', N(17, 4), 1, { R: 100 }); B.place(n, 'resistor', N(0, 4), 1, { R: 20 });
      B.lay(n, N(1, 0), N(8, 0)); B.lay(n, N(9, 0), N(15, 0)); B.lay(n, N(16, 0), N(17, 0)); B.lay(n, N(17, 0), N(17, 4)); B.lay(n, N(17, 5), N(17, 9));
      B.lay(n, N(16, 9), N(9, 9)); B.lay(n, N(8, 9), N(0, 9)); B.lay(n, N(0, 9), N(0, 5)); B.lay(n, N(0, 4), N(0, 0));
    },
    'top and bottom rows, short': () => {
      window.cb.load('empty');
      const B = window.CircuitBoard, n = window.cb.state.net, N = (c, r) => r * 18 + c;
      B.place(n, 'battery', N(8, 0), 0, { V: 9 }); B.place(n, 'bulb', N(8, 9), 0); B.place(n, 'ammeter', N(8, 4), 0);
      B.lay(n, N(8, 0), N(2, 0)); B.lay(n, N(2, 0), N(2, 9)); B.lay(n, N(2, 9), N(8, 9)); B.lay(n, N(9, 9), N(15, 9)); B.lay(n, N(15, 9), N(15, 0)); B.lay(n, N(15, 0), N(9, 0));
      B.lay(n, N(2, 4), N(8, 4)); B.lay(n, N(9, 4), N(15, 4));
    },
    'a crowded board of 40 parts': () => {
      window.cb.load('empty');
      const B = window.CircuitBoard, n = window.cb.state.net, T = B.TYPES;
      for (let k = 0; k < 40; k++) B.place(n, T[k % 6], (k % 8) * 2 + 1 + Math.floor(k / 8) * 2 * 18, 0, { V: 4.5, R: 20, closed: k % 2 === 0 });
      for (let r = 0; r < 10; r += 2) for (let c = 2; c < 16; c += 2) B.addWire(n, r * 18 + c, r * 18 + c + 1);
      for (let r = 0; r < 8; r += 2) { B.lay(n, r * 18 + 1, (r + 2) * 18 + 1); B.lay(n, r * 18 + 16, (r + 2) * 18 + 16); }
    }
  };
  let hiddenSeen = 0, bannerMoved = 0, bannerAside = 0;
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    let checked = 0;
    for (const name of Object.keys(BOARDS)) {
      for (const numbers of [false, true]) for (const schematic of [false, true]) for (const wiring of name === 'series pair' ? [false, true] : [false]) {
        await page.evaluate(BOARDS[name]);
        await page.evaluate(({ numbers, schematic, wiring }) => {
          window.panel.setValues({ numbers, schematic });
          window.cb.state.wiring = wiring; window.cb.state.cursorOn = true;
          window.cb.refresh();
          const parts = window.cb.state.net.parts;
          if (parts.length) window.cb.act(parts[parts.length > 3 ? 3 : 0].id);
        }, { numbers, schematic, wiring });
        const tag = `${name}${numbers ? ' numbers' : ''}${schematic ? ' schematic' : ''}${wiring ? ' wiring' : ''}`;
        bad.push(...await page.evaluate(layoutProblems, { tag, w }));
        checked++;
        const seen = await page.evaluate(() => ({ hidden: window.cb.state.hidden, cut: window.cb.state.cut, note: document.getElementById('hiddenNote').hidden ? '' : document.getElementById('hiddenNote').textContent, drawn: document.querySelectorAll('#labels text').length, parts: window.cb.state.net.parts.length, bannerY: document.querySelector('.cb-banner') ? Number(document.querySelector('.cb-banner').getAttribute('y')) : null }));
        ok(seen.drawn + seen.hidden === seen.parts, `${w}x${h}, ${tag}: every part has its label drawn or counted as not drawn (${seen.drawn} + ${seen.hidden} of ${seen.parts})`);
        ok(seen.hidden ? new RegExp('^' + seen.hidden + ' labels? (is|are) not drawn').test(seen.note) : seen.cut ? new RegExp('^' + seen.cut + ' labels? (is|are) shortened').test(seen.note) : seen.note === '', `${w}x${h}, ${tag}: the side column says how many labels are not drawn, and how many are shortened (AI-310) (${seen.note})`);
        ok(!seen.cut || new RegExp(seen.cut + ' labels? (is|are) shortened: there is no room for all of (its|their) numbers\\. Click a part').test(seen.note), `${w}x${h}, ${tag}: a label cut to fewer numbers than it should carry is counted (${seen.cut}: ${seen.note})`);
        if (seen.hidden) hiddenSeen++;
        if (seen.bannerY !== null && seen.bannerY > 10) bannerMoved++;
        const kind = await banner(), note = await page.evaluate(() => document.getElementById('bannerNote').hidden ? '' : document.getElementById('bannerNote').textContent);
        const nBlown = await page.evaluate(() => window.cb.state.sol.blown.length);
        const WORDS = { '': '', open: 'Open circuit: no complete loop', short: 'Short circuit: the battery would overheat', blown: nBlown === 1 ? 'A bulb has blown' : nBlown + ' bulbs have blown' };
        ok(seen.bannerY !== null ? note === '' : note === WORDS[kind], `${w}x${h}, ${tag}: the banner is on the stage, or (no row free) written in the side column (${kind}: "${note}")`);
        if (seen.bannerY === null && kind) bannerAside++;
        if (name === 'series pair') ok(seen.hidden === 0 && seen.drawn === 3, `${w}x${h}, ${tag}: the series pair keeps all three labels`);
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every stage text inside the picture, none overlapping, no label or banner on a part or a wire, tray names inside their tiles, side text inside its column, for all ${checked} built boards (${bad.length} problems)`);
    await page.evaluate(() => { window.cb.state.wiring = false; window.cb.reset(); });
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage, tray included, is whole on screen (bottom ${Math.round(bottom)})`);
  }
  ok(hiddenSeen > 0, 'the crowded board did leave labels out (' + hiddenSeen + ' states), so that rule was exercised');
  ok(bannerAside > 0, 'the crowded board’s banner had no free row and was written in the side column (' + bannerAside + ' states)');
  ok(bannerMoved > 0, 'a banner did move off the top row where parts lay under it (' + bannerMoved + ' states)');
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const name of Object.keys(BOARDS)) {
    await page.evaluate(BOARDS[name]);
    await page.evaluate(() => { window.panel.setValues({ numbers: true }); window.cb.state.wiring = true; window.cb.state.cursorOn = true; window.cb.refresh(); window.cb.act(window.cb.state.net.parts[0].id); });
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${name}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => { window.cb.state.wiring = false; window.cb.reset(); });

  /* ── fullscreen keeps the tray and the building buttons; the snapshot leaves the cursor out ── */
  await page.focus('#board');
  const shot = await page.evaluate(() => { document.getElementById('svg').classList.add('is-shooting'); const shown = getComputedStyle(document.getElementById('cursor')).display; document.getElementById('svg').classList.remove('is-shooting'); return [shown, getComputedStyle(document.getElementById('cursor')).display]; });
  eq(shot, ['none', 'inline'], 'the board cursor is drawn on screen and left out of a snapshot');
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => ['rotate', 'delete', 'undo', 'clear', 'circuit'].every(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && document.getElementById('simApp').contains(document.getElementById(id)); }) && document.querySelector('[data-tile="wire"]').getBoundingClientRect().bottom <= innerHeight + 1), 'fullscreen keeps the tray, the menu and Rotate, Delete, Undo and Clear board');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(BOARDS['top and bottom rows, open']);
  await page.evaluate(() => { window.panel.setValues({ numbers: true }); window.cb.setWiring(true); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean on a built board with Wire on (light)');
  await page.evaluate(() => window.cb.setWiring(false));
  await page.focus('#board');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the board cursor in use (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  const words = await page.evaluate(() => document.body.innerText);
  ok(!/used up|uses up|electrons?\b|NGSS|MS-PS/i.test(words), 'no text says current is used up, draws electrons, or cites a standard code');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  for (const name of ['top and bottom rows, short', 'a crowded board of 40 parts']) {
    await page.evaluate(BOARDS[name]);
    await page.evaluate(() => { window.panel.setValues({ numbers: true }); window.cb.setWiring(true); });
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (dark, ${name}, Wire on)`);
  }
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-circuit-build: ${passed} passed, ${failed} FAILED` : `smoke-circuit-build: ${passed} passed`);
process.exit(failed ? 1 : 0);
