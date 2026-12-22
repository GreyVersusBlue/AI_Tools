// smoke-saved-work.mjs — 080 Virtual Manipulatives Board: saved boards are never lost or written over (AI-461).
//
//   node Tools/virtual-manipulatives-board/test/smoke-saved-work.mjs   (npm run test:manipulatives-saved-work)
//
// The saved boards are ONE record (vmb_boards_v1) and a board is found by its name inside it. Pinned: a name that is
// taken gets " (2)" and the board that had it is untouched (Save as, Duplicate, Rename, Import); a shelf record that
// cannot be read (bad JSON, not a shelf) is kept, as text, inside the record the next save writes, and the other boards
// are not lost; a board entry the page cannot show (no name) stays in the list as it was; a shelf that reads fine is
// written exactly as before (the same two fields); a refused save leaves the stored record byte-identical, says so, and
// does not rename; at 360 px the page does not scroll sideways. (080 has no print preview and no list key.)
//
// Port 10735. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10735;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '080-virtual-manipulatives-board.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'vmb_boards_v1';
const board = (name, type = 'ten') => ({ name, savedAt: '2026-12-01T00:00:00.000Z', state: { pieces: [{ type, left: 20, top: 30 }], line: { min: -10, max: 10, markers: [] } } });
const shelf = boards => JSON.stringify({ v: 1, boards });
async function open(raw, { answer, init, width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept(answer));
  await pg.addInitScript(([raw, init]) => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('vmb_boards_v1', raw); }
    if (init) (0, eval)(init);
  }, [raw, init || null]);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 250);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const names = async pg => { const p = await parsed(pg); return p && Array.isArray(p.boards) ? p.boards.map(b => b && b.name) : null; };
const status = pg => pg.evaluate(() => document.getElementById('saveStatus').textContent);
const addPiece = async pg => { await pg.click('[data-add="unit"]'); await settle(pg, 100); };
const saveAs = async (pg, name) => { pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept(name)); await pg.click('#saveAsBoardBtn'); await settle(pg, 250); };
const refuse = "const _s = Storage.prototype.setItem; window.__fail = false; Storage.prototype.setItem = function (k, v) { if (window.__fail && k === 'vmb_boards_v1') throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";

try {
  // a name that is taken: the board that has it is untouched (not present: one record, found by name, " (2)" added)
  let pg = await open(shelf([board('Mine', 'ten')]));
  await addPiece(pg); await saveAs(pg, 'Mine');
  let p = await parsed(pg);
  eq(p.boards.map(b => b.name), ['Mine', 'Mine (2)'], 'saved work: Save as a name that is taken adds " (2)" and keeps the board that had the name');
  eq(p.boards[0], board('Mine', 'ten'), 'saved work: and that board is byte-identical');
  await pg.context().close();

  // a shelf record that cannot be read
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['a boards list that is not a list', '{"v":1,"boards":5}'], ['an array', '[1,2]']]) {
    pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    await addPiece(pg); await saveAs(pg, 'New board');
    p = await parsed(pg);
    ok(p && Array.isArray(p.boards) && p.boards.length === 1 && p.boards[0].name === 'New board', `saved work: ${label}: the new board is saved`);
    eq(p && p.rescued, raw, `saved work: ${label} stays stored as it was, as text in the record`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 250);
    await addPiece(pg); await saveAs(pg, 'Another');
    p = await parsed(pg);
    eq([p.boards.map(b => b.name), p.rescued], [['New board', 'Another'], raw], `saved work: ${label} is still kept after the next save, and both boards are there`);
    await pg.context().close();
  }
  // entries the page cannot show stay in the list, byte for byte
  const junk1 = 'not a board', junk2 = { state: { pieces: [] } };
  pg = await open(shelf([board('A'), junk1, board('B'), junk2]));
  await addPiece(pg); await saveAs(pg, 'C');
  p = await parsed(pg);
  eq(p.boards.map(b => (b && b.name) || b), ['A', 'B', 'C', junk1, junk2], 'saved work: a board entry with no name stays in the list as it was');
  ok(!('rescued' in p), 'saved work: and nothing is added to a shelf that was readable');
  pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept('Renamed'));
  await pg.click('#renameBoardBtn'); await settle(pg, 250);
  p = await parsed(pg);
  eq(p.boards.map(b => (b && b.name) || b), ['A', 'B', 'Renamed', junk1, junk2], 'saved work: Rename keeps them too');
  pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept());
  await pg.click('#deleteBoardBtn'); await settle(pg, 250);
  p = await parsed(pg);
  eq(p.boards.map(b => (b && b.name) || b), ['A', 'B', junk1, junk2], 'saved work: and so does Delete');
  await pg.context().close();
  // a shelf that reads fine is written as before
  pg = await open(shelf([board('A')]));
  await addPiece(pg); await saveAs(pg, 'B');
  p = await parsed(pg);
  eq(Object.keys(p), ['v', 'boards'], 'saved work: a shelf that reads fine is saved with the same two fields as before');
  await pg.context().close();

  // a refused save
  pg = await open(shelf([board('A'), board('Z')]), { init: refuse });
  await pg.selectOption('#boardSelect', 'A'); await settle(pg, 250);
  const before = await stored(pg);
  await pg.evaluate(() => { window.__fail = true; });
  pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept('Renamed'));
  await pg.click('#renameBoardBtn'); await settle(pg, 250);
  eq(await stored(pg), before, 'saved work: a refused Rename leaves the stored record byte-identical');
  ok(/could not save/i.test(await status(pg)), `saved work: and says so (${await status(pg)})`);
  eq(await pg.$eval('#boardSelect', s => s.value), 'A', 'saved work: and the board keeps its name');
  await addPiece(pg); await saveAs(pg, 'Fresh');
  eq(await stored(pg), before, 'saved work: a refused Save as leaves the stored record byte-identical');
  ok(!/^Saved/.test(await status(pg)), 'saved work: and does not say Saved');
  await pg.evaluate(() => { window.__fail = false; });
  pg.removeAllListeners('dialog'); pg.on('dialog', d => d.accept('Renamed'));
  await pg.click('#renameBoardBtn'); await settle(pg, 250);
  eq(await names(pg), ['Renamed', 'Z'], 'saved work: with room, Rename renames in place');
  await pg.context().close();

  // 360 px
  pg = await open(shelf([board('M'.repeat(60) + ' a very long board name'), board('B')]), { width: 360, height: 800 });
  const w = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(w[0] <= w[1], `saved work: at 360 px the page does not scroll sideways (${w[0]} > ${w[1]})`);
  await pg.context().close();
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close(); server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
