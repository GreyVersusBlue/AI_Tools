// smoke-saved-work.mjs — 087 Class Screen: saved screens are never lost, and two screens never share a name (AI-461).
//
//   node Tools/class-screen/test/smoke-saved-work.mjs   (npm run test:class-screen-saved-work)
//
// The screens are inside ONE record (cls-screen:state, a Store envelope) and are found by id, so a name cannot land on
// another screen's record. Pinned: a name that is cut to 60 characters after a number was added no longer lands on the
// screen it was cut to (Duplicate of a 60-character name, twice); New and Rename give a name another screen has a
// number; a record that cannot be read (bad JSON, not a board) is kept, as text, inside the record the next save
// writes; an entry of the screens list that is not a screen is kept in the list as it was; a record that reads fine is
// written exactly as before (no new fields); at 360 px the page does not scroll sideways. Store reports a refused
// write itself (store.js: never silent); that is not repeated here. 087 has no print preview and no list key.
//
// Port 10736. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10736;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '087-class-screen.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'cls-screen:state';
const screen = (id, name, text = 'REALMARK') => ({ id, name, bg: 'dots', bgImage: '', period: '', widgets: [{ id: 'w' + id, type: 'text', x: 0.1, y: 0.1, w: 0.5, h: 0.5, z: 1, data: { text, size: 2 } }] });
const rec = (screens, current) => JSON.stringify({ v: 1, data: { current: current || screens[0].id, follow: false, screens } });
async function open(raw, { answer, width = 1400, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.__answer = answer;
  pg.on('dialog', d => d.accept(pg.__answer));
  await pg.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('cls-screen:state', raw); } }, raw);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 400);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const data = async pg => { try { return JSON.parse(await stored(pg)).data; } catch (e) { return null; } };
const options = pg => pg.$$eval('#screenSelect option', o => o.map(x => x.textContent));
const add = async pg => { await pg.click('#dock button[data-add="text"]'); await settle(pg, 500); };
const act = async (pg, btn, answer) => {
  pg.__answer = answer;
  if (btn !== '#newScreenBtn') await pg.evaluate(() => { document.getElementById('moreMenu').open = true; });
  await pg.click(btn); await settle(pg, 500);
};

try {
  // (2) a name at the limit, duplicated: the copy has its own name and the original is untouched
  const N60 = 'N'.repeat(60);
  let pg = await open(rec([screen('s1', N60)]));
  await act(pg, '#dupScreenBtn');
  await act(pg, '#dupScreenBtn');
  let d = await data(pg);
  const nm = d.screens.map(s => s.name);
  ok(nm.length === 3 && new Set(nm).size === 3, `saved work: Duplicate of a 60-character name twice gives three different names (got ${JSON.stringify(nm)})`);
  ok(nm.every(n => n.length <= 60), 'saved work: and every name stays within 60 characters');
  eq(nm[0], N60, 'saved work: and the first screen keeps its name');
  await pg.context().close();
  // New and Rename: a name another screen has gets a number
  pg = await open(rec([screen('s1', 'Do Now'), screen('s2', 'Exit')]));
  await act(pg, '#newScreenBtn', 'Do Now');
  d = await data(pg);
  eq(d.screens.map(s => s.name), ['Do Now', 'Exit', 'Do Now 2'], 'saved work: New typed with a name another screen has takes a number');
  await act(pg, '#renameScreenBtn', 'Exit');
  d = await data(pg);
  eq(d.screens.map(s => s.name), ['Do Now', 'Exit', 'Exit 2'], 'saved work: Rename to a name another screen has takes a number');
  await act(pg, '#renameScreenBtn', 'Exit 2');
  eq((await data(pg)).screens.map(s => s.name), ['Do Now', 'Exit', 'Exit 2'], 'saved work: Rename to the name it already has changes nothing');
  await pg.context().close();

  // (3) a record that cannot be read
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['a record with no screens', JSON.stringify({ v: 1, data: { foo: 1 } })], ['an array', '[1,2]']]) {
    pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    eq((await options(pg)).length, 1, `saved work: ${label} opens one blank screen`);
    await add(pg);
    d = await data(pg);
    ok(d && Array.isArray(d.screens) && d.screens[0].widgets.length === 1, `saved work: ${label}: the new widget is saved`);
    eq(d && d.rescued, raw, `saved work: ${label} stays stored as it was, as text in the record`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 400);
    await add(pg);
    eq((await data(pg)).rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  // entries of the screens list that are not screens stay in the list, byte for byte
  pg = await open(rec([screen('s1', 'Good'), 'not a screen', 7]));
  eq(await options(pg), ['Good'], 'saved work: a record with entries that are not screens still opens its screens');
  await add(pg);
  d = await data(pg);
  eq([d.screens.slice(1), 'rescued' in d], [['not a screen', 7], false], 'saved work: and the entries that are not screens stay in the list as they were');
  await pg.context().close();
  // a record that reads fine is written as before
  pg = await open(rec([screen('s1', 'Good')]));
  await add(pg);
  d = await data(pg);
  eq(Object.keys(d).sort(), ['current', 'follow', 'screens'], 'saved work: a record that reads fine is saved with the same fields as before');
  await pg.context().close();

  // text kept from an unreadable record that is so big that every save is refused still says so (Store's banner)
  pg = await open('{{{' + '"'.repeat(3400000));
  await add(pg);
  ok(/could not save/.test(await pg.evaluate(() => (document.querySelector('[role=alert]') || {}).textContent || '')), 'saved work: when the kept text makes every save fail the page says so');
  await pg.context().close();
  // 360 px
  pg = await open(rec([screen('s1', 'M'.repeat(60)), screen('s2', 'B')]), { width: 360, height: 800 });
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
