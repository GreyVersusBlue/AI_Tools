// smoke-saved-work.mjs — 057 Dichotomous Key Builder: a saved library that cannot be read is kept (AI-467).
//
//   node Tools/dichotomous-key-builder/test/smoke-saved-work.mjs   (npm run test:dichotomous-saved-work)
//
// Every key lives in ONE library (dkb_key_v1, a { v, data: { current, list } } envelope). Before this, a library that
// could not be read (bad JSON, null, not a library) was replaced by the sample key at the first edit and the old text was
// gone, and an entry of the list that is not a key was dropped at every save. Pinned: the unreadable text is kept inside
// the same library (data.rescued), as it was; it stays kept after another load and save; a second unreadable text keeps
// the first inside it; the page says once, plainly, that a record could not be read and was kept (and says nothing about
// a library that reads fine); a list entry that is not a key stays in the list as it was and is not offered; a library
// that reads fine is saved with the same fields, nothing added; the pictures the kept text names are still named in the
// raw text the boot clean-up reads; a key saved before saved keys, with no steps, is not "kept" (it holds nothing); at
// 360 px the page does not scroll sideways.
//
// Port 10912. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10912;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '057-dichotomous-key-builder.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'dkb_key_v1';
const REF = 'idb:h' + 'c'.repeat(32);
const entry = (id, name, mark = '') => ({ id, name, title: mark || name, steps: [{ id: 'a' + id, a: { text: 'Has fur', leadsTo: '', result: 'Mammal', examples: '' }, b: { text: 'No fur', leadsTo: '', result: 'Other', examples: '' } }] });
const lib = (list, current) => JSON.stringify({ v: 2, data: { current: current || (list[0] && list[0].id), list } });
async function open(raw, { width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('dkb_key_v1', raw); } }, raw);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 400);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const msg = pg => pg.evaluate(() => document.getElementById('keyMsg').textContent);
const options = pg => pg.$$eval('#keySelect option', o => o.map(x => x.textContent));
const edit = async pg => { await pg.fill('#keyTitle', 'EDITED'); await settle(pg, 250); };
const SAID = /could not be read, so it was set aside and kept/;

try {
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['an array', '[1,2]'], ['a number', '7'],
    ['an envelope with no list', '{"v":2,"data":{"current":"a","list":5}}'], ['a bare object with no steps list', '{"title":"x","steps":5}'],
    ['a cut-off library', `{"v":2,"data":{"current":"a","list":[{"id":"a","name":"A","steps":[{"id":"s","specimenImages":{"x":"${REF}"},"a":{"text":"cut o`]]) {
    let pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    ok(SAID.test(await msg(pg)), `saved work: ${label}: the page says a saved record could not be read and was kept (${await msg(pg)})`);
    eq(await stored(pg), raw, `saved work: ${label} is untouched until something is changed`);
    await edit(pg);
    let p = await parsed(pg);
    ok(p && p.data && Array.isArray(p.data.list) && p.data.list.length === 1 && p.data.list[0].title === 'EDITED', `saved work: ${label}: the edit is saved as a key`);
    eq(p && p.data && p.data.rescued, raw, `saved work: ${label} is kept, as it was, inside the library`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 400);
    ok(!SAID.test(await msg(pg)), `saved work: ${label}: the page does not say it again on the next load`);
    await pg.fill('#keyTitle', 'EDITED AGAIN'); await settle(pg, 250);
    eq((await parsed(pg)).data.rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  let pg = await open(`{"v":2,"data":{"current":"a","list":[{"id":"a","steps":[{"x":"${REF}","a":{"text":"cut o`);
  eq(await pg.evaluate(() => MediaDB.refsInStorage(['dkb_key_v1'])), [REF], 'saved work: a picture named by the kept text is still named in the raw text the clean-up reads');
  await pg.context().close();

  pg = await open(JSON.stringify({ v: 2, data: { current: 'a', list: 5, rescued: 'FIRST' } }));
  await edit(pg);
  eq(JSON.parse((await parsed(pg)).data.rescued).data.rescued, 'FIRST', 'saved work: a second unreadable text does not replace the first (it is kept inside the new one)');
  await pg.context().close();

  // a key saved before saved keys that has no steps yet holds nothing: nothing to keep, as before
  pg = await open('{"title":"Empty","steps":[]}');
  ok(!SAID.test(await msg(pg)), 'saved work: a one-key record with no steps is not called unreadable');
  await edit(pg);
  ok(!('rescued' in (await parsed(pg)).data), 'saved work: and nothing is kept for it');
  await pg.context().close();

  // list entries that are not keys stay in the list, as they were, and are not offered
  const junk = ['not a key', 5, null, { id: 'x', name: 'Broken', steps: 'no' }];
  pg = await open(lib([entry('a', 'Good', 'REALMARK'), ...junk]));
  ok(!pg.__errs.length, `saved work: entries that are not keys do not stop the page (${pg.__errs[0] || ''})`);
  eq(await options(pg), ['Good'], 'saved work: only the key is offered');
  ok(!SAID.test(await msg(pg)), 'saved work: a library that reads fine says nothing about an unreadable one');
  await edit(pg);
  let p = await parsed(pg);
  eq(p.data.list.slice(1), junk, 'saved work: the entries that are not keys stay in the list, as they were');
  ok(!('rescued' in p.data), 'saved work: and nothing is added to a library that was readable');
  await pg.click('#newKeyBtn'); await settle(pg, 250);
  eq((await parsed(pg)).data.list.slice(-4), junk, 'saved work: New leaves them where they are');
  await pg.context().close();

  // a library that reads fine is saved with the same fields as before
  pg = await open(lib([entry('a', 'One', 'REALMARK'), entry('b', 'Two')]));
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p).sort(), ['data', 'v'], 'saved work: a library that reads fine is saved as the same envelope');
  eq(Object.keys(p.data), ['current', 'list'], 'saved work: with the same two fields, in the same order');
  eq(p.data.list.map(e => e.name), ['One', 'Two'], 'saved work: and the keys are where they were');
  await pg.context().close();

  pg = await open('{{{', { width: 360, height: 740 });
  ok(SAID.test(await msg(pg)), 'saved work: 360 px: the notice is showing');
  const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `saved work: at 360 px the page does not scroll sideways (${over} px over)`);
  await pg.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
