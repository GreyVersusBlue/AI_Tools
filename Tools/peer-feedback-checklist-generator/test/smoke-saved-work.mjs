// smoke-saved-work.mjs — 070 Peer Feedback Checklist Generator: saved checklists are never written over or lost (AI-461).
//
//   node Tools/peer-feedback-checklist-generator/test/smoke-saved-work.mjs   (npm run test:peer-checklist-saved-work)
//
// Pins, in a real page: New, Duplicate, Rename and a shared link take a name no stored record has (the list may be
// stale or damaged); a first or current menu that cannot be read opens the first one that can be, else a blank under a
// free name, and the damaged record stays stored as it was; Delete falls back the same way; Rename writes the new
// record and the list before it deletes the old one, and puts the name back with a message when storage refuses; a
// junk list key never stops the page and the menu is rebuilt from the stored records; a failed save is not reported
// as saved; Ctrl+P after a closed preview builds the current sheet; at 360 px the page does not scroll sideways.
//
// Port 10731. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10731;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '070-peer-feedback-checklist-generator.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const LIST = 'pfc_list', DATA = 'pfc_data:', CUR = 'pfc_current', FIRST = 'My checklist';
const rec = (mark, extra = '') => JSON.stringify({ assignmentName: mark + extra, copyCount: 4, ratingStyle: 'check', sheetStyle: 'checklist', categories: [{ id: 'k1', name: 'Ideas', items: [{ id: 'i1', text: 'A line' }] }] });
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
const cur = pg => pg.$eval('#saveSelect', s => s.value);
const addBook = async (pg, title) => { await pg.fill('#assignmentName', (await pg.inputValue('#assignmentName')) + ' ' + title); await settle(pg, 250); };   // an edit of the open checklist
const note = pg => pg.evaluate(() => (document.getElementById('saveNote') || {}).textContent || '');

try {
  // (1) a name whose record is stored but missing from a stale list is not written over
  let pg = await open(seed([{ name: 'Other' }, { name: 'Mine' }], 'Other', ['Other']), { answer: 'Mine' });
  await pg.click('#newSaveBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is stored (but not listed) does not write over it');
  await pg.context().close();
  pg = await open(seed([{ name: 'Mine' }, { name: 'Mine copy' }], 'Mine', ['Mine']));
  await pg.click('#duplicateSaveBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine copy'), 'saved work: Duplicate onto a stored (unlisted) "Mine copy" does not write over it');
  await pg.context().close();
  pg = await open(seed([{ name: 'Other' }, { name: 'Mine' }], 'Other', ['Other']), { answer: 'Mine' });
  await pg.click('#renameSaveBtn'); await settle(pg, 250);
  ok(await real(pg, 'Mine'), 'saved work: Rename to a stored (unlisted) name does not write over it');
  await pg.context().close();
  // a shared link
  pg = await open(seed([{ name: 'Other' }]));
  const link = await pg.evaluate(() => StateLink.buildShareUrl('checklist', { assignmentName: 'Shared checklist', copyCount: 4, categories: [{ name: 'Ideas', items: [{ text: 'ARRIVAL' }] }] }, { base: location.href.split('?')[0] }));
  await pg.context().close();
  pg = await open(seed([{ name: 'Other' }, { name: 'Shared checklist' }], 'Other', ['Other']), { url: link });
  ok(await real(pg, 'Shared checklist'), 'saved work: a shared link lands beside a stored (unlisted) "Shared checklist", not over it');
  ok((await pg.evaluate(k => localStorage.getItem(k), DATA + 'Shared checklist (2)')) !== null, 'saved work: and the arrival is stored under another name');
  await pg.context().close();

  // a shared link that cannot be saved does not say "saved here"
  pg = await open(seed([{ name: 'Other' }]));
  const link2 = await pg.evaluate(() => StateLink.buildShareUrl('checklist', { assignmentName: 'Arrival', copyCount: 4, categories: [{ name: 'Ideas', items: [{ text: 'ARRIVAL' }] }] }, { base: location.href.split('?')[0] }));
  await pg.context().close();
  pg = await open(seed([{ name: 'Other' }]), { url: link2, init: "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('pfc_') === 0 && window.__arm !== false && sessionStorage.getItem('seeded') && String(v).indexOf('ARRIVAL') > -1) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };" });
  const sn = await pg.evaluate(() => document.getElementById('shareNote').textContent);
  ok(/NOT saved/.test(sn) && !/saved here as/.test(sn), `saved work: a shared link that could not be stored does not say it was saved (${sn})`);
  await pg.context().close();

  // (3) a first or current menu that cannot be read
  for (const [label, saves, current, list] of [
    ['a damaged current checklist', [{ name: 'Bad', raw: '{{{' }, { name: FIRST }], 'Bad'],
    ['a damaged first checklist and no current one', [{ name: 'Bad', raw: '{{{' }, { name: FIRST }], 'Gone'],
    ['a damaged checklist and a list that is not JSON', [{ name: 'Bad', raw: '{{{' }, { name: FIRST }], 'Bad', '{oops'] ]) {
    const pairs = seed(saves, current); if (list) pairs[0] = [LIST, list];
    pg = await open(pairs);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    await addBook(pg, 'EDITED');
    const mm = (await get(pg, DATA + FIRST)) || '';
    ok(mm.includes('REALMARK') && mm.includes('EDITED'), `saved work: ${label} opens the saved "My checklist" and keeps its books`);
    eq(await get(pg, DATA + 'Bad'), '{{{', `saved work: ${label}: the damaged menu stays stored as it was`);
    await pg.context().close();
  }
  // the only menu is damaged, under the name the blank would take
  pg = await open(seed([{ name: FIRST, raw: '{{{' }], FIRST));
  await addBook(pg, 'EDITED');
  eq(await get(pg, DATA + FIRST), '{{{', 'saved work: a damaged "My checklist" is not written over by the blank that opens');
  ok((await listOf(pg)).length === 2, 'saved work: the blank has its own name');
  await pg.context().close();
  // no list at all, a damaged "My checklist", the old stack not moved yet
  pg = await open([[LIST, '{oops'], [DATA + FIRST, '{{{']]);
  await addBook(pg, 'EDITED');
  eq(await get(pg, DATA + FIRST), '{{{', 'saved work: a damaged "My checklist" and a damaged list: the record is still stored as it was');
  await pg.context().close();
  // a menu chosen from the list that cannot be read is not opened
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }], 'A'));
  await pg.selectOption('#saveSelect', 'Bad'); await settle(pg, 250);
  eq(await get(pg, DATA + 'Bad'), '{{{', 'saved work: choosing a damaged menu leaves it stored');
  eq(await cur(pg), 'A', 'saved work: and the page stays on the menu that was open');
  ok(/could not be read/.test(await note(pg)), 'saved work: and says so');
  await pg.context().close();

  // (4) Delete falls back to the next menu
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: FIRST }], 'A', ['A', 'Bad']));
  await pg.click('#deleteSaveBtn'); await settle(pg, 250);
  ok(await real(pg, FIRST), 'saved work: Delete, with a damaged menu next and a stored (unlisted) "My checklist", does not write a blank over it');
  eq(await get(pg, DATA + 'Bad'), '{{{', 'saved work: Delete leaves the damaged menu stored');
  await pg.context().close();
  pg = await open(seed([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: 'C' }], 'A'));
  await pg.click('#deleteSaveBtn'); await settle(pg, 250);
  eq(await cur(pg), 'C', 'saved work: Delete skips a damaged menu and opens the next one that can be read');
  await pg.context().close();

  // (5) Rename writes first and deletes only when saved
  const failList = "const _s = Storage.prototype.setItem; window.__fail = null; Storage.prototype.setItem = function (k, v) { if (window.__fail && (window.__fail === 'new' ? this.getItem(k) === null : k === window.__fail)) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
  for (const mode of ['new', LIST]) {
    pg = await open(seed([{ name: 'A' }, { name: 'Z' }], 'A'), { answer: 'Renamed', init: failList });
    await pg.evaluate(m => { window.__fail = m; }, mode);
    await pg.click('#renameSaveBtn'); await settle(pg, 250);
    eq(await get(pg, DATA + 'A'), REAL('A'), `saved work: Rename with ${mode === 'new' ? 'no room for a new record' : 'the list refused'} leaves the old record byte-identical`);
    eq(await get(pg, DATA + 'Renamed'), null, 'saved work: and writes nothing under the new name');
    eq(await cur(pg), 'A', 'saved work: and the name is put back');
    eq(await listOf(pg), ['A', 'Z'], 'saved work: and the list is as it was');
    ok(/could not be renamed/i.test(await note(pg)), 'saved work: and the page says so');
    await pg.evaluate(() => { window.__fail = null; });
    await pg.click('#renameSaveBtn'); await settle(pg, 250);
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
    await pg.click('#renameSaveBtn'); await settle(pg, 250);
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
  pg = await open(seed([{ name: 'A' }], 'A'), { init: "const _s = Storage.prototype.setItem; window.__full = false; Storage.prototype.setItem = function (k, v) { if (window.__full && k.indexOf('pfc_data:') === 0) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };" });
  await pg.evaluate(() => { window.__full = true; });
  await addBook(pg, 'LOST');
  ok(/could not be saved/.test(await note(pg)), 'saved work: a refused save says so');
  eq(await get(pg, DATA + 'A'), REAL('A'), 'saved work: and the stored menu is as it was');
  await pg.context().close();

  // (8) Ctrl+P after a closed preview builds the current sheet
  pg = await open(seed([{ name: 'A' }], 'A'));
  await pg.click('#previewBtn'); await settle(pg, 400);
  await pg.keyboard.press('Escape'); await settle(pg, 300);
  await addBook(pg, 'NEWNAME');
  await pg.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  ok((await pg.$eval('#printArea', a => a.textContent)).includes('NEWNAME'), 'saved work: Ctrl+P after a closed preview builds the current sheet, with the title typed since');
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
