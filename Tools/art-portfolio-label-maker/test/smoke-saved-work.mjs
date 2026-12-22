// smoke-saved-work.mjs — 048 Art Portfolio Label Maker: saved portfolios are never lost or written over (AI-461).
//
//   node Tools/art-portfolio-label-maker/test/smoke-saved-work.mjs   (npm run test:art-portfolio-saved-work)
//
// The whole library is ONE record (apl_portfolios_v1) and a portfolio is found by its id, so a name cannot land on
// another portfolio's record: that is pinned here as it is (two portfolios with one name keep their own entries).
// What is pinned: a library record that cannot be read (bad JSON, not a library) is kept, as text, inside the record the
// next save writes, and the page opens a blank portfolio; a library that holds a portfolio this page cannot open keeps
// it, byte for byte, in the list; a refused save is reported (New, Duplicate, Rename, Delete, a shared link) and puts
// everything back; a library that reads fine is saved exactly as before (no new fields); Ctrl+P after a closed preview
// prints the labels, not the placards that were built; at 360 px the page does not scroll sideways.
//
// Port 10734. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10734;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '048-art-portfolio-label-maker.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'apl_portfolios_v1';
const portfolio = (id, name, mark = '') => ({ id, name, title: mark, entries: [{ id: 'e' + id, title: 'Piece ' + id + ' ' + mark, artist: 'Sam', description: '', image: '', medium: '', size: '' }], labelsPerPage: '6', ecLevel: 'Q', layout: 'labels', placardQr: false });
const lib = (list, currentId) => JSON.stringify({ list, currentId: currentId || list[0].id });
async function open(raw, { url, answer, init, width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept(answer));
  await pg.addInitScript(([raw, init]) => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('apl_portfolios_v1', raw); }
    window.print = () => {};
    if (init) (0, eval)(init);
  }, [raw, init || null]);
  await pg.goto(url || `${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 250);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const options = pg => pg.$$eval('#portfolioSelect option', o => o.map(x => x.textContent));
const edit = async pg => { await pg.fill('#portfolioTitle', 'EDITED'); await pg.dispatchEvent('#portfolioTitle', 'input'); await settle(pg, 250); };
const msg = pg => pg.evaluate(() => document.getElementById('msg').textContent);
const refuse = "const _s = Storage.prototype.setItem; window.__fail = false; Storage.prototype.setItem = function (k, v) { if (window.__fail && k === 'apl_portfolios_v1') throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";

try {
  // (1)/(2) not present: a name is a label, the portfolio is found by id
  let pg = await open(lib([portfolio('a', 'Mine', 'REALMARK')]), { answer: 'Mine' });
  await pg.click('#newPortfolioBtn'); await settle(pg, 250);
  let p = await parsed(pg);
  ok(p.list.length === 2 && p.list[0].title === 'REALMARK', 'saved work: New with a name that is taken keeps both (they are told apart by id; nothing is written over)');
  await pg.context().close();

  // (3) a library record that cannot be read
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['a list that is not a list', '{"list":5,"currentId":"a"}'], ['an array', '[1,2]']]) {
    pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    eq(await options(pg), ['My Portfolio'], `saved work: ${label} opens a blank portfolio`);
    await edit(pg);
    p = await parsed(pg);
    ok(p && Array.isArray(p.list) && p.list[0].title === 'EDITED', `saved work: ${label}: the edit is saved`);
    eq(p && p.rescued, raw, `saved work: ${label} stays stored as it was, as text in the record`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 250);
    await edit(pg);
    eq((await parsed(pg)).rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  // a library that holds a portfolio the page cannot open: it stays in the list, byte for byte
  const junkA = 'not a portfolio', junkB = { id: 'x', name: 'Broken', entries: 5 };
  pg = await open(lib([portfolio('a', 'Good', 'REALMARK'), junkA, junkB]));
  eq(await options(pg), ['Good'], 'saved work: a library with portfolios the page cannot open still opens the good one');
  await edit(pg);
  p = await parsed(pg);
  eq([p.list[0].title, p.list.slice(1)], ['EDITED', [junkA, junkB]], 'saved work: and the ones it cannot open stay in the list, byte for byte');
  ok(!('rescued' in p), 'saved work: and nothing is added to a library that was readable');
  await pg.click('#newPortfolioBtn'); await settle(pg, 250);
  p = await parsed(pg);
  eq(p.list.slice(-2), [junkA, junkB], 'saved work: New leaves them where they are');
  await pg.context().close();
  // only unreadable portfolios in the library
  pg = await open(lib([junkB], 'x'));
  await edit(pg);
  p = await parsed(pg);
  eq(p.list.slice(-1), [junkB], 'saved work: a library with nothing the page can open keeps its portfolio when the blank is saved');
  await pg.context().close();
  // a library that reads fine is written as before: same fields, nothing added
  pg = await open(lib([portfolio('a', 'Mine', 'REALMARK'), portfolio('b', 'Other')]));
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p).sort(), ['currentId', 'list'], 'saved work: a library that reads fine is saved with the same fields as before');
  await pg.context().close();

  // a field of the library record this page does not know stays, as it did before
  pg = await open(JSON.stringify({ list: [portfolio('a', 'Mine', 'REALMARK')], currentId: 'a', extra: { keep: 'me' } }));
  await edit(pg);
  eq((await parsed(pg)).extra, { keep: 'me' }, 'saved work: a field of the library record this page does not know is kept');
  await pg.context().close();
  // text kept from an unreadable record that is so big that every save is refused still says so
  pg = await open('{{{' + '"'.repeat(3400000));
  await edit(pg);
  ok(/could not be saved/.test(await msg(pg)), `saved work: when the kept text makes every save fail the page says so (${(await msg(pg)).slice(0, 80)})`);
  await pg.context().close();

  // (5)/(7) a refused save is reported and puts everything back
  for (const [label, act, check] of [
    ['New', async pg => { await pg.click('#newPortfolioBtn'); }, async (pg, before) => eq((await options(pg)), ['Mine'], 'saved work: a refused New adds nothing to the menu')],
    ['Duplicate', async pg => { await pg.click('#dupPortfolioBtn'); }, async (pg, before) => eq((await options(pg)), ['Mine'], 'saved work: a refused Duplicate adds nothing to the menu')],
    ['Rename', async pg => { await pg.click('#renamePortfolioBtn'); }, async (pg, before) => eq((await options(pg)), ['Mine'], 'saved work: a refused Rename leaves the name as it was')],
  ]) {
    pg = await open(lib([portfolio('a', 'Mine', 'REALMARK')]), { answer: 'Changed', init: refuse });
    const before = await stored(pg);
    await pg.evaluate(() => { window.__fail = true; });
    await act(pg); await settle(pg, 250);
    eq(await stored(pg), before, `saved work: a refused ${label} leaves the stored record byte-identical`);
    await check(pg, before);
    ok(/could not be/.test(await msg(pg)), `saved work: a refused ${label} says so (${await msg(pg)})`);
    await pg.context().close();
  }
  pg = await open(lib([portfolio('a', 'Mine', 'REALMARK'), portfolio('b', 'Other')]), { init: refuse });
  const before = await stored(pg);
  await pg.evaluate(() => { window.__fail = true; });
  await pg.click('#deletePortfolioBtn'); await settle(pg, 250);
  eq(await stored(pg), before, 'saved work: a refused Delete leaves the stored record byte-identical');
  eq((await options(pg)).length, 2, 'saved work: and the portfolio is still in the menu');
  ok(/could not be deleted/.test(await msg(pg)), 'saved work: and the page says so');
  await pg.context().close();
  // a shared link that cannot be saved is said to be unsaved
  pg = await open(lib([portfolio('a', 'Mine', 'REALMARK')]));
  const link = await pg.evaluate(() => StateLink.buildShareUrl('portfolio', { name: 'Shared', title: 'ARRIVAL', labelsPerPage: '6', ecLevel: 'Q', layout: 'labels', entries: [{ title: 'T', artist: 'A', description: '' }] }, { base: location.href.split('?')[0] }));
  await pg.context().close();
  pg = await open(lib([portfolio('a', 'Mine', 'REALMARK')]), { url: link, init: "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'apl_portfolios_v1' && String(v).indexOf('ARRIVAL') > -1) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };" });
  ok(/could not be saved here/.test(await pg.evaluate(() => document.getElementById('shareNote').textContent)), 'saved work: a shared link that cannot be saved says it is not saved');
  ok(!(await stored(pg)).includes('ARRIVAL'), 'saved work: and the stored library is as it was');
  await pg.context().close();

  // (8) Ctrl+P after a closed preview prints the labels, not the placards the preview built (not present: the kit is cleared on close)
  pg = await open(lib([portfolio('a', 'Mine', 'REALMARK')]));
  await pg.selectOption('#layoutSelect', 'placard'); await settle(pg, 250);
  await pg.click('#previewBtn'); await settle(pg, 400);
  await pg.keyboard.press('Escape'); await settle(pg, 300);
  ok((await pg.evaluate(() => document.getElementById('kitArea').childElementCount)) === 0, 'saved work: after a closed preview the placards are not left in the print area');
  await pg.context().close();

  // 360 px
  pg = await open(lib([portfolio('a', 'M'.repeat(60) + ' a very long portfolio name', 'REALMARK'), portfolio('b', 'B')]), { width: 360, height: 800 });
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
