// smoke-menus.mjs — 049's named menus (E13 session 1).
//
//   node Tools/book-tasting-menu-generator/test/smoke-menus.mjs
//
// Menus are saved by name (btmg_menus_list_v1, btmg_menu_v1:<name>, btmg_menu_current_v1).
// The one stack the page kept before (btmg_books_v1) becomes "My menu" exactly once and is left
// where it was. What this holds down:
//   Migration: the old list moves in once, stays in place byte-for-byte, is never written again,
//   a second load adds nothing; with nothing saved there is an empty "My menu".
//   Menus: New, Duplicate, Rename (keeps its place), Delete (last one leaves an empty "My menu"),
//   switching shows that menu's books; all survive a reload; the current one is remembered.
//   Share: a link arrives beside the saved menus under a free name, with no question asked, and
//   the books already here are untouched.
//   Storage: a refused write (a full quota) is said out loud on the page. When the very first
//   save is the one refused, the old list is still shown as "My menu", nothing is listed that was
//   not saved, no "My menu (2)" appears, and it moves in once there is room.
//   Layout: every book row, menu name and note stays inside its box, at 1280x720, 1920x1080 and
//   1024x768. Run it again with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9156;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/049-book-tasting-menu-generator.html';
let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const j = JSON.stringify;
console.log('Book Tasting Menu Generator — named menus');

const server = await serve(PORT);
const browser = await launch();

const OLD = [
  { id: 'b1', title: 'Holes', author: 'Louis Sachar', genre: 'Adventure', blurb: 'A boy digs holes.', cover: null },
  { id: 'b2', title: 'Wonder', author: 'R. J. Palacio', genre: 'Realistic', blurb: 'A boy starts school.', cover: null }
];
const OLD_RAW = j(OLD);

async function open(seed, { size = { width: 1280, height: 720 }, query = '' } = {}) {
  const page = await prepPage(browser, BASE, size);
  await page.addInitScript(s => {
    window.print = () => {};
    window.__prompts = [];
    window.__nextName = null;
    window.prompt = (q, d) => { window.__prompts.push(q); return window.__nextName === null ? d : window.__nextName; };
    window.confirm = () => true;
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (s) Object.keys(s).forEach(k => localStorage.setItem(k, s[k]));
  }, seed || null);
  await page.goto(URL_PAGE + query, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const names = page => page.evaluate(() => JSON.parse(localStorage.getItem('btmg_menus_list_v1') || '[]'));
const menuBooks = (page, n) => page.evaluate(n => { const r = JSON.parse(localStorage.getItem('btmg_menu_v1:' + n) || 'null'); return r ? r.books : null; }, n);
const options = page => page.$$eval('#menuSelect option', o => o.map(x => x.textContent));
const rows = page => page.$$eval('#booksWrap .title-line', e => e.map(x => x.textContent));
const nameNext = (page, v) => page.evaluate(v => { window.__nextName = v; }, v);

/* ── a fresh install ───────────────────────────────────────────────────── */
let page = await open(null);
eq(j(await names(page)), j(['My menu']), 'a fresh install has one empty menu named My menu');
eq(j(await menuBooks(page, 'My menu')), '[]', 'and it is empty');
eq(await ls(page, 'btmg_menu_current_v1'), 'My menu', 'and it is the current one');
eq(await ls(page, 'btmg_books_v1'), null, 'the old key is not created');
await page.close();

/* ── migration, exactly once ───────────────────────────────────────────── */
page = await open({ btmg_books_v1: OLD_RAW });
eq(j(await names(page)), j(['My menu']), 'the old list becomes My menu');
eq(j((await menuBooks(page, 'My menu')).map(b => b.title)), j(['Holes', 'Wonder']), 'with its books');
eq(j(await rows(page)), j(['Holes', 'Wonder']), 'shown on the page');
eq(await ls(page, 'btmg_books_v1'), OLD_RAW, 'the old key is left in place, byte for byte');
// edit: the old key must not be written again
await page.fill('#newTitle', 'Hatchet'); await page.fill('#newAuthor', 'Gary Paulsen'); await page.fill('#newGenre', 'Adventure'); await page.fill('#newBlurb', 'Alone.');
await page.click('#addBookBtn'); await settle(page, 150);
eq(j((await menuBooks(page, 'My menu')).map(b => b.title)), j(['Holes', 'Wonder', 'Hatchet']), 'a new book is saved in the menu');
eq(await ls(page, 'btmg_books_v1'), OLD_RAW, 'and the old key is not written');
// reload: no second migration even though the old key still holds two books
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(j(await names(page)), j(['My menu']), 'a reload adds no second menu');
eq(j(await rows(page)), j(['Holes', 'Wonder', 'Hatchet']), 'the edited menu, not the old list, comes back');
await page.close();

/* ── New, Duplicate, Rename, Delete, switch ────────────────────────────── */
page = await open({ btmg_books_v1: OLD_RAW });
await nameNext(page, 'Spring tasting');
await page.click('#newMenuBtn'); await settle(page, 150);
eq(j(await options(page)), j(['My menu', 'Spring tasting']), 'New adds a menu by name');
eq(j(await rows(page)), '[]', 'and shows it empty');
eq(await page.inputValue('#menuSelect'), 'Spring tasting', 'and selects it');
await page.fill('#newTitle', 'Dune'); await page.fill('#newAuthor', 'Frank Herbert'); await page.fill('#newGenre', 'Science fiction'); await page.fill('#newBlurb', 'Sand.');
await page.click('#addBookBtn'); await settle(page, 150);
eq(j((await menuBooks(page, 'Spring tasting')).map(b => b.title)), j(['Dune']), 'a book goes to the menu on screen only');
eq(j((await menuBooks(page, 'My menu')).map(b => b.title)), j(['Holes', 'Wonder']), 'the other menu is untouched');
await nameNext(page, 'Spring tasting');
await page.click('#newMenuBtn'); await settle(page, 150);
eq(j(await options(page)), j(['My menu', 'Spring tasting', 'Spring tasting (2)']), 'a repeated name gets a free one');
await page.selectOption('#menuSelect', 'My menu'); await settle(page, 100);
eq(j(await rows(page)), j(['Holes', 'Wonder']), 'switching shows that menu’s books');
await page.click('#duplicateMenuBtn'); await settle(page, 150);
eq(await page.inputValue('#menuSelect'), 'My menu copy', 'Duplicate selects the copy');
eq(j(await rows(page)), j(['Holes', 'Wonder']), 'with the same books');
await nameNext(page, 'Fall tasting');
await page.selectOption('#menuSelect', 'Spring tasting'); await settle(page, 100);
await page.click('#renameMenuBtn'); await settle(page, 150);
eq(j(await options(page)), j(['My menu', 'Fall tasting', 'Spring tasting (2)', 'My menu copy']), 'Rename keeps its place in the list');
eq(j((await menuBooks(page, 'Fall tasting')).map(b => b.title)), j(['Dune']), 'and its books');
eq(await menuBooks(page, 'Spring tasting'), null, 'the old name is gone');
// reload keeps menus and the current one
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(j(await options(page)), j(['My menu', 'Fall tasting', 'Spring tasting (2)', 'My menu copy']), 'every menu survives a reload');
eq(await page.inputValue('#menuSelect'), 'Fall tasting', 'the current menu is remembered');
eq(j(await rows(page)), j(['Dune']), 'and its books are shown');
// delete
await page.click('#deleteMenuBtn'); await settle(page, 150);
eq(j(await options(page)), j(['My menu', 'Spring tasting (2)', 'My menu copy']), 'Delete removes the menu');
eq(await menuBooks(page, 'Fall tasting'), null, 'and its record');
eq(await page.inputValue('#menuSelect'), 'My menu', 'and shows the first one left');
for (const n of ['My menu', 'Spring tasting (2)', 'My menu copy']) { await page.selectOption('#menuSelect', n); await page.click('#deleteMenuBtn'); await settle(page, 100); }
eq(j(await names(page)), j(['My menu']), 'deleting the last leaves a fresh empty My menu');
eq(j(await rows(page)), '[]', 'and it is empty');
eq(j(await menuBooks(page, 'My menu')), '[]', 'in storage too');
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(j(await names(page)), j(['My menu']), 'and the old key does not come back after a delete (it was never written)');
await page.close();

/* AI-303: the old stack moves in once; a list emptied later (a restore, a clear) is not refilled from it */
page = await open({ btmg_books_v1: OLD_RAW });
eq(await page.evaluate(() => localStorage.getItem('btmg_legacy_moved_v1')), '1', 'the first move of the old stack leaves its done flag');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.indexOf('btmg_menu') === 0) localStorage.removeItem(k); });
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(j(await names(page)), j(['My menu']), 'with the list emptied and the flag set the page starts a fresh My menu');
eq(j(await rows(page)), '[]', 'and the old stack is not copied in again');
await page.close();

/* AI-309: a teacher who moved before v843 has menus, the old key and no flag; a restore that empties the list must not refill it */
page = await open({
  btmg_books_v1: OLD_RAW,
  btmg_menus_list_v1: j(['My menu']),
  'btmg_menu_v1:My menu': j({ books: OLD }),
  btmg_menu_current_v1: 'My menu'
});
eq(await page.evaluate(() => localStorage.getItem('btmg_legacy_moved_v1')), '1', 'menus already there: the load records that the old stack is done');
eq(j(await rows(page)), j(['Holes', 'Wonder']), 'and their books are untouched');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.indexOf('btmg_menu') === 0) localStorage.removeItem(k); });
await page.reload({ waitUntil: 'load' }); await settle(page, 300);
eq(j(await rows(page)), '[]', 'a restore that empties the list does not copy the old Holes stack back');
await page.close();

/* ── a share link saves beside, asking nothing ─────────────────────────── */
const link = await (async () => {
  const p = await open(null);
  const q = await p.evaluate(() => StateLink.encodeState({ books: [{ title: 'Shared One', author: 'A', genre: 'Mystery', blurb: 'b' }, { title: 'Shared Two', author: 'B', genre: 'Mystery', blurb: 'c' }] }));
  await p.close(); return q;
})();
page = await open({ btmg_books_v1: OLD_RAW });
await page.close();
page = await prepPage(browser, BASE, { width: 1280, height: 720 });
let asked = 0;
await page.addInitScript(() => { window.print = () => {}; });
page.on('dialog', d => { asked++; d.dismiss(); });
await page.goto(URL_PAGE, { waitUntil: 'load' }); // seeds nothing: use the same origin storage below
await page.evaluate(raw => { localStorage.clear(); localStorage.setItem('btmg_books_v1', raw); }, OLD_RAW);
await page.goto(URL_PAGE + '?menu=' + encodeURIComponent(link), { waitUntil: 'load' }); await settle(page, 300);
eq(asked, 0, 'an arriving link asks nothing');
eq(j(await names(page)), j(['My menu', 'Shared menu']), 'it is saved beside the others as Shared menu');
eq(j((await menuBooks(page, 'My menu')).map(b => b.title)), j(['Holes', 'Wonder']), 'the books already here are untouched');
eq(j(await rows(page)), j(['Shared One', 'Shared Two']), 'the shared menu is shown');
ok(/Loaded a shared menu of 2 books as .Shared menu./.test(await page.textContent('#shareNote')), 'and the note says so: ' + await page.textContent('#shareNote'));
await page.close();

/* ── a refused write is said out loud ──────────────────────────────────── */
page = await open(null);
await page.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('btmg_menu_v1:') === 0) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
await page.fill('#newTitle', 'Too Big'); await page.fill('#newAuthor', 'X'); await page.click('#addBookBtn'); await settle(page, 150);
ok(await page.isVisible('#menuNote') && /could not be saved/.test(await page.textContent('#menuNote')), 'a full or blocked store is named on the page');
await page.close();

/* ── the very first save is refused ────────────────────────────────────── */
/* __full is read on every write, so the test can make room again. */
const FULL = () => {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (sessionStorage.getItem('room') !== '1' && String(k).indexOf('btmg_menu_v1:') === 0) throw new DOMException('full', 'QuotaExceededError');
    return real.call(this, k, v);
  };
};
for (const [what, extra] of [['a fresh failure', {}], ['the listed-but-empty menu an earlier page left', { btmg_menus_list_v1: j(['My menu']), btmg_menu_current_v1: 'My menu' }]]) {
  page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.addInitScript(s => {
    window.print = () => {}; window.confirm = () => true; window.prompt = () => 'Spring';
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    Object.keys(s).forEach(k => localStorage.setItem(k, s[k]));
  }, { btmg_books_v1: OLD_RAW, ...extra });
  await page.addInitScript(FULL);
  await page.goto(URL_PAGE, { waitUntil: 'load' }); await settle(page, 300);
  eq(j(await rows(page)), j(['Holes', 'Wonder']), `${what}: the old list is still on the page`);
  eq(j(await options(page)), j(['My menu']), `${what}: as My menu, with no My menu (2)`);
  eq(await menuBooks(page, 'My menu'), null, `${what}: nothing was saved`);
  eq(j(await names(page)), extra.btmg_menus_list_v1 || '[]', `${what}: and nothing new is listed`);
  ok(/could not be saved/.test(await page.textContent('#menuNote')), `${what}: and the page says so`);
  await page.click('#newMenuBtn'); await settle(page, 150);
  eq(j(await rows(page)), j(['Holes', 'Wonder']), `${what}: New does not drop the unsaved books`);
  eq(j(await options(page)), j(['My menu']), `${what}: or add a menu`);
  eq(await ls(page, 'btmg_books_v1'), OLD_RAW, `${what}: the old key is untouched`);
  await page.evaluate(() => sessionStorage.setItem('room', '1'));
  await page.reload({ waitUntil: 'load' }); await settle(page, 300);
  eq(j((await menuBooks(page, 'My menu') || []).map(b => b.title)), j(['Holes', 'Wonder']), `${what}: with room again it moves in`);
  eq(j(await names(page)), j(['My menu']), `${what}: once`);
  await page.close();
}

/* ── a shared menu that cannot be saved ────────────────────────────────── */
page = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page.addInitScript(() => { window.print = () => {}; });
await page.goto(URL_PAGE, { waitUntil: 'load' });
await page.evaluate(raw => { localStorage.clear(); localStorage.setItem('btmg_books_v1', raw); }, OLD_RAW);
await page.reload({ waitUntil: 'load' }); await settle(page, 200);
await page.addInitScript(FULL);
await page.goto(URL_PAGE + '?menu=' + encodeURIComponent(link), { waitUntil: 'load' }); await settle(page, 300);
eq(j(await options(page)), j(['My menu']), 'a link that cannot be saved adds no menu');
eq(j(await rows(page)), j(['Holes', 'Wonder']), 'and the menu on screen stays');
ok(/shared menu could not be saved/.test(await page.textContent('#shareNote')), 'it says the shared menu was not saved');
eq(await page.isVisible('#menuNote'), false, 'once, not twice');
await page.close();

/* ── layout: text inside its box, three sizes ──────────────────────────── */
const LONG = [
  { id: 'l1', title: 'The Remarkably Long Title of a Book That Keeps Going and Going Until It Wraps', author: 'An Author With A Rather Long Name Indeed', genre: 'Historical fiction', blurb: 'A long blurb that goes on and on so the row has to wrap onto several lines without leaving its card. '.repeat(3), cover: null },
  { id: 'l2', title: 'Short', author: 'A', genre: '', blurb: 'b', cover: null }
];
const LONGNAME = 'Fall tasting with a very long name that will need to wrap or shrink inside its box';
const seed = { btmg_menus_list_v1: j([LONGNAME, 'My menu']), btmg_menu_current_v1: LONGNAME };
seed['btmg_menu_v1:' + LONGNAME] = j({ books: LONG });
seed['btmg_menu_v1:My menu'] = j({ books: [] });
for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }, { width: 360, height: 740 }]) {
  page = await open(seed, { size });
  const bad = await page.evaluate(() => {
    const out = [];
    const inside = (el, box, what) => {
      const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (a.width === 0 && a.height === 0) return;
      if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) out.push(what + ' outside ' + (box.id || box.className));
    };
    document.querySelectorAll('#menusCard select, #menusCard button, #menusCard .hint, #menusCard h2, #menusCard label').forEach(e => inside(e, document.getElementById('menusCard'), (e.id || e.tagName) + ' in menusCard'));
    document.querySelectorAll('#booksWrap .book-row').forEach(r => {
      r.querySelectorAll('.title-line, .meta, .blurb, button').forEach(e => inside(e, r, e.className + ' in book-row'));
      const kids = Array.from(r.querySelectorAll('.title-line, .meta, .blurb')).map(e => e.getBoundingClientRect());
      for (let i = 1; i < kids.length; i++) if (kids[i].top < kids[i - 1].bottom - 1) out.push('rows overlap in book-row');
      inside(r, document.getElementById('booksWrap').closest('.card'), 'book-row in card');
    });
    if (document.documentElement.scrollWidth - document.documentElement.clientWidth > 1) out.push('page scrolls sideways');
    return out;
  });
  eq(j(bad), '[]', `text stays inside its box at ${size.width}x${size.height}`);
  await page.close();
}

// so a section that silently stops running turns this red
eq(passed + failed, 74, 'every assertion above ran');
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
