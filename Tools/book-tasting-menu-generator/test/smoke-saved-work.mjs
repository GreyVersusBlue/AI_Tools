// smoke-saved-work.mjs — 049 Book Tasting Menu Generator: saved menus are never written over or lost (AI-461).
//
//   node Tools/book-tasting-menu-generator/test/smoke-saved-work.mjs   (npm run test:book-tasting-saved-work)
//
// Pins, in a real page: New, Duplicate, Rename and a shared link take a name no stored record has (the list may be
// stale or damaged); a first or current menu that cannot be read opens the first one that can be, else a blank under a
// free name, and the damaged record stays stored as it was; Delete falls back the same way; Rename writes the new
// record and the list before it deletes the old one, and puts the name back with a message when storage refuses; a
// junk list key never stops the page and the menu is rebuilt from the stored records; a failed save is not reported
// as saved; Ctrl+P after a closed preview builds the current sheet; at 360 px the page does not scroll sideways.
//
// Port 10730. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10730;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '049-book-tasting-menu-generator.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const LIST = 'btmg_menus_list_v1', DATA = 'btmg_menu_v1:', CUR = 'btmg_menu_current_v1';
const rec = (mark, extra = '') => JSON.stringify({ books: [{ id: 'b1', title: mark + extra, author: '', genre: 'Mystery', blurb: '', cover: null }] });
const REAL = n => rec('REALMARK ' + n);
const seed = (saves, current, list) => {
  const o = [[LIST, JSON.stringify(list || saves.map(s => s.name))]];
  saves.forEach(s => o.push([DATA + s.name, s.raw != null ? s.raw : REAL(s.name)]));
  if (current) o.push([CUR, current]);
  return o;
};
async function open(pairs, { url, answer, init, width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept(answer));
  await pg.addInitScript(([ps, init]) => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); }
    window.print = () => {};
    if (init) (0, eval)(init);
  }, [pairs, init || null]);
  await pg.goto(url || `${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 250);
  return pg;
}
const get = (pg, k) => pg.evaluate(k => localStorage.getItem(k), k);
const real = async (pg, name) => ((await get(pg, DATA + name)) || '').includes('REALMARK');
const listOf = pg => pg.evaluate(k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'unreadable'; } }, LIST);
const cur = pg => pg.$eval('#menuSelect', s => s.value);
const addBook = async (pg, title) => { await pg.fill('#newTitle', title); await pg.click('#addBookBtn'); await settle(pg, 250); };
const note = pg => pg.evaluate(() => document.getElementById('menuNote').textContent);

try {
  // (1) a name whose record is stored but missing from a stale list is not written over
  let pg = await open(seed([{ name: 'Other' }, { name: 'Mine' }], 'Other', ['Other']), { answer: 'Mine' });
  await pg.click('#newMenuBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is stored (but not listed) does not write over it');
  await pg.context().close();
  pg = await open(seed([{ name: 'Mine' }, { name: 'Mine copy' }], 'Mine', ['Mine']));
  await pg.click('#duplicateMenuBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine copy'), 'saved work: Duplicate onto a stored (unlisted) "Mine copy" does not write over it');
  await pg.context().close();
  pg = await open(seed([{ name: 'Other' }, { name: 'Mine' }], 'Other', ['Other']), { answer: 'Mine' });
  await pg.click('#renameMenuBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine'), 'saved work: Rename to a stored (unlisted) name does not write over it');
  await pg.context().close();
  // a shared link
  pg = await open(seed([{ name: 'Other' }]));
  const link = await pg.evaluate(() => StateLink.buildShareUrl('menu', { books: [{ title: 'ARRIVAL', author: '', genre: 'Mystery', blurb: '' }] }, { base: location.href.split('?')[0] }));
  await pg.context().close();
  pg = await open(seed([{ name: 'Other' }, { name: 'Shared menu' }], 'Other', ['Other']), { url: link });
  ok(await real(pg, 'Shared menu'), 'saved work: a shared link lands beside a stored (unlisted) "Shared menu", not over it');
  ok((await pg.evaluate(k => localStorage.getItem(k), DATA + 'Shared menu (2)')) !== null, 'saved work: and the arrival is stored under another name');
  await pg.context().close();

  // (3) a first or current menu that cannot be read
  for (const [label, saves, current, list] of [
    ['a damaged current menu', [{ name: 'Bad', raw: '{{{' }, { name: 'My menu' }], 'Bad'],
    ['a damaged first menu and no current one', [{ name: 'Bad', raw: '{{{' }, { name: 'My menu' }], 'Gone'],
    ['a damaged menu and a list that is not JSON', [{ name: 'Bad', raw: '{{{' }, { name: 'My menu' }], 'Bad', '{oops'] ]) {
    const pairs = seed(saves, current); if (list) pairs[0] = [LIST, list];
    pg = await open(pairs);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    await addBook(pg, 'EDITED');
    const mm = (await get(pg, DATA + 'My menu')) || '';
    ok(mm.includes('REALMARK') && mm.includes('EDITED'), `saved work: ${label} opens the saved "My menu" and keeps its books`);
    eq(await get(pg, DATA + 'Bad'), '{{{', `saved work: ${label}: the damaged menu stays stored as it was`);
    await pg.context().close();
  }
  // the only menu is damaged, under the name the blank would take
  pg = await open(seed([{ name: 'My menu', raw: '{{{' }], 'My menu'));
  await addBook(pg, 'EDITED');
  eq(await get(pg, DATA + 'My menu'), '{{{', 'saved work: a damaged "My menu" is not written over by the blank that opens');
  ok((await listOf(pg)).length === 2, 'saved work: the blank has its own name');
  await pg.context().close();
  // no list at all, a damaged "My menu", the old stack not moved yet
  pg = await open([[LIST, '{oops'], [DATA + 'My menu', '{{{']]);
  await addBook(pg, 'EDITED');
  eq(await get(pg, DATA + 'My menu'), '{{{', 'saved work: a damaged "My menu" and a damaged list: the record is still stored as it was');
  await pg.context().close();
  // a menu chosen from the list that cannot be read is not opened
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }], 'A'));
  await pg.selectOption('#menuSelect', 'Bad'); await settle(pg, 250);
  eq(await get(pg, DATA + 'Bad'), '{{{', 'saved work: choosing a damaged menu leaves it stored');
  eq(await cur(pg), 'A', 'saved work: and the page stays on the menu that was open');
  ok(/could not be read/.test(await note(pg)), 'saved work: and says so');
  await pg.context().close();

  // (4) Delete falls back to the next menu
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: 'My menu' }], 'A', ['A', 'Bad']));
  await pg.click('#deleteMenuBtn'); await settle(pg, 250);
  ok(await real(pg, 'My menu'), 'saved work: Delete, with a damaged menu next and a stored (unlisted) "My menu", does not write a blank over it');
  eq(await get(pg, DATA + 'Bad'), '{{{', 'saved work: Delete leaves the damaged menu stored');
  await pg.context().close();
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: 'C' }], 'A'));
  await pg.click('#deleteMenuBtn'); await settle(pg, 250);
  eq(await cur(pg), 'C', 'saved work: Delete skips a damaged menu and opens the next one that can be read');
  await pg.context().close();

  // (5) Rename writes first and deletes only when saved
  const failList = "const _s = Storage.prototype.setItem; window.__fail = null; Storage.prototype.setItem = function (k, v) { if (window.__fail && (window.__fail === 'new' ? this.getItem(k) === null : k === window.__fail)) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
  for (const mode of ['new', LIST]) {
    pg = await open(seed([{ name: 'A' }, { name: 'Z' }], 'A'), { answer: 'Renamed', init: failList });
    await pg.evaluate(m => { window.__fail = m; }, mode);
    await pg.click('#renameMenuBtn'); await settle(pg, 250);
    eq(await get(pg, DATA + 'A'), REAL('A'), `saved work: Rename with ${mode === 'new' ? 'no room for a new record' : 'the list refused'} leaves the old record byte-identical`);
    eq(await get(pg, DATA + 'Renamed'), null, 'saved work: and writes nothing under the new name');
    eq(await cur(pg), 'A', 'saved work: and the name is put back');
    eq(await listOf(pg), ['A', 'Z'], 'saved work: and the list is as it was');
    ok(/could not be renamed/i.test(await note(pg)), 'saved work: and the page says so');
    await pg.evaluate(() => { window.__fail = null; });
    await pg.click('#renameMenuBtn'); await settle(pg, 250);
    eq([await get(pg, DATA + 'A'), (await get(pg, DATA + 'Renamed')) !== null, await listOf(pg)], [null, true, ['Renamed', 'Z']], 'saved work: with room, Rename moves the record and keeps its place in the list');
    await pg.context().close();
  }

  // a list key that is missing, with records stored: the menu is rebuilt, and the other records are not hidden
  pg = await open([[DATA + 'A', REAL('A')], [DATA + 'B', REAL('B')], [CUR, 'A']]);
  await addBook(pg, 'EDITED');
  { const l = await listOf(pg); ok(Array.isArray(l) && l.includes('A') && l.includes('B'), `saved work: a missing list key with records stored is rebuilt from them (got ${JSON.stringify(l)})`); }
  await pg.context().close();
  // a first visit (nothing stored) and the state after the last save is deleted are as they were: one blank save, no error
  pg = await open([]);
  ok(!pg.__errs.length, 'saved work: a first visit opens without error');
  await addBook(pg, 'FIRST');
  eq((await listOf(pg)).length, 1, 'saved work: and a first visit makes exactly one save');
  await pg.context().close();

  // Rename with each of the first five writes refused in turn: either nothing changed, or it is fully renamed; never half
  const failNth = "const _s = Storage.prototype.setItem; window.__n = 0; window.__arm = false; Storage.prototype.setItem = function (k, v) { if (window.__arm && ++window.__n === window.__fail) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
  for (let n = 1; n <= 5; n++) {
    pg = await open(seed([{ name: 'A' }, { name: 'Z' }], 'A'), { answer: 'Renamed', init: failNth });
    await pg.evaluate(k => { window.__fail = k; window.__arm = true; }, n);
    await pg.click('#renameMenuBtn'); await settle(pg, 250);
    const a = await get(pg, DATA + 'A'), r = await get(pg, DATA + 'Renamed'), l = await listOf(pg);
    const unchanged = a === REAL('A') && r === null && JSON.stringify(l) === '["A","Z"]';
    const done = a === null && r !== null && JSON.stringify(l) === '["Renamed","Z"]';
    ok(unchanged || done, `saved work: Rename with write ${n} refused is either not done at all or fully done (A ${a === null ? 'gone' : 'there'}, Renamed ${r === null ? 'absent' : 'there'}, list ${JSON.stringify(l)})`);
    const said = /could not (be )?renamed?/i.test(await note(pg));
    ok(unchanged ? said : !said, `saved work: Rename with write ${n} refused says it could not rename exactly when it did not`);
    await pg.context().close();
  }

  // (6) a junk list key
  for (const junk of ['{"a":1}', 'null', '"text"', '[1,2', '7', '[null]', '[["A"]]', '[1,null,{},"A"]', '[]']) {
    pg = await open([[LIST, junk], [DATA + 'A', REAL('A')], [DATA + 'B', REAL('B')], [CUR, 'A']]);
    ok(!pg.__errs.length, `saved work: a list key holding ${junk} does not stop the page (${pg.__errs[0] || ''})`);
    eq(await cur(pg), 'A', `saved work: with ${junk} as the list, the current menu still opens`);
    await addBook(pg, 'EDITED');
    const l = await listOf(pg);
    ok(Array.isArray(l) && l.includes('A') && l.includes('B'), `saved work: with ${junk} as the list, the next save rebuilds the menu from the records (got ${JSON.stringify(l)})`);
    eq(await get(pg, DATA + 'B'), REAL('B'), `saved work: with ${junk} as the list, a menu that was not open is byte-identical`);
    await pg.context().close();
  }
  pg = await open(seed([{ name: 'A' }, { name: 'B' }], 'A', ['B', 'A']));
  await addBook(pg, 'EDITED');
  eq(await listOf(pg), ['B', 'A'], 'saved work: a readable list keeps its order');
  await pg.context().close();

  // (7) a save that fails is not reported as saved
  pg = await open(seed([{ name: 'A' }], 'A'), { init: "const _s = Storage.prototype.setItem; window.__full = false; Storage.prototype.setItem = function (k, v) { if (window.__full && k.indexOf('btmg_menu_v1:') === 0) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };" });
  await pg.evaluate(() => { window.__full = true; });
  await addBook(pg, 'LOST');
  ok(/could not be saved/.test(await note(pg)), 'saved work: a refused save says so');
  eq(await get(pg, DATA + 'A'), REAL('A'), 'saved work: and the stored menu is as it was');
  await pg.context().close();

  // (8) Ctrl+P after a closed preview builds the current sheet
  pg = await open(seed([{ name: 'A' }], 'A'));
  await pg.click('#tabCards'); await settle(pg, 150);
  await pg.click('#previewBtn'); await settle(pg, 400);
  await pg.keyboard.press('Escape'); await settle(pg, 300);
  await addBook(pg, 'NEWBOOK');
  await pg.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  ok((await pg.$eval('#printArea', a => a.textContent)).includes('NEWBOOK'), 'saved work: Ctrl+P after a closed preview builds the current sheet, with the book added since');
  await pg.context().close();

  // 360 px: the page does not scroll sideways, with a long menu name in the menu
  pg = await open(seed([{ name: 'M'.repeat(60) + ' menu with a very long name' }, { name: 'B' }]), { width: 360, height: 800 });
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
