// smoke-saved-work.mjs — 018 QR Scavenger Hunt Builder: a saved record that cannot be read is kept (AI-467).
//
//   node Tools/qr-scavenger-hunt-builder/test/smoke-saved-work.mjs   (npm run test:scavenger-saved-work)
//
// Every hunt lives in ONE record (qr-scavenger-hunt-sets). Before this, a record that could not be read (bad JSON, null,
// not an object, `sets` that is not a map) was replaced by a blank hunt at boot and the old text was gone. Pinned:
// the unreadable text is kept inside the same record under `rescued`, as it was; it stays kept after another load and
// save; a second unreadable text keeps the first inside it; the page says once, plainly, that a record could not be
// read and was kept (and says nothing about a record that reads fine); a `sets` entry that is not a hunt stays in `sets`
// as it was and is not offered; a record that reads fine is saved with the same fields, nothing added; the pictures the
// kept text names are still named in the raw text the boot clean-up reads; at 360 px the page does not scroll sideways.
//
// Port 10910. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10910;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '018-qr-scavenger-hunt-builder.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'qr-scavenger-hunt-sets';
const REF = 'idb:h' + 'a'.repeat(32);
const hunt = (name, label = 'Station') => ({ name, stations: [{ label, content: 'clue', note: '', qType: 'text', choices: [], correctChoice: 0, numericAnswer: '', tolerance: '0', hint: '', hintPenalty: '0', codeWord: 'MAPLE', id: 's1' }], cardsPerPage: '4', ecLevel: 'Q', showNumber: true });
async function open(raw, { width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('qr-scavenger-hunt-sets', raw); } }, raw);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 400);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const msg = pg => pg.evaluate(() => document.getElementById('msg').textContent);
const options = pg => pg.$$eval('#hunt-switch option', o => o.map(x => x.value));
const edit = async pg => { await pg.fill('#hunt-name', 'EDITED'); await pg.dispatchEvent('#hunt-name', 'change'); await settle(pg, 250); };
const SAID = /could not be read, so it was set aside and kept/;

try {
  // an unreadable record: kept as text, the page opens a blank hunt, says so once
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['an array', '[1,2]'], ['a number', '7'],
    ['sets that is a list', '{"current":"A","sets":[1]}'], ['sets that is text', '{"current":"A","sets":"x"}'], ['a cut-off record', `{"current":"A","sets":{"A":{"name":"A","stations":[{"label":"x","image":"${REF}","content":"cut o`]]) {
    let pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    let p = await parsed(pg);
    ok(p && p.sets && Object.keys(p.sets).length === 1, `saved work: ${label} opens one blank hunt`);
    eq(p && p.rescued, raw, `saved work: ${label} is kept, as it was, inside the record`);
    ok(SAID.test(await msg(pg)), `saved work: ${label}: the page says a saved record could not be read and was kept (${await msg(pg)})`);
    await edit(pg);
    eq((await parsed(pg)).rescued, raw, `saved work: ${label} is still kept after an edit`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 400);
    ok(!SAID.test(await msg(pg)), `saved work: ${label}: the page does not say it again on the next load`);
    await edit(pg);
    eq((await parsed(pg)).rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  // the pictures the kept text names are still named in the raw text the boot clean-up reads
  let pg = await open(`{"current":"A","sets":{"A":{"name":"A","stations":[{"image":"${REF}","content":"cut o`);
  eq(await pg.evaluate(() => MediaDB.refsInStorage(['qr-scavenger-hunt*'])), [REF], 'saved work: a picture named by the kept text is still named in the raw text the clean-up reads');
  await pg.context().close();

  // a second unreadable text keeps the first inside it
  pg = await open('{"current":"A","sets":5,"rescued":"FIRST"}');
  const second = JSON.parse((await parsed(pg)).rescued);
  eq(second.rescued, 'FIRST', 'saved work: a second unreadable text does not replace the first (it is kept inside the new one)');
  await pg.context().close();

  // entries that are not hunts stay in `sets`, as they were, and are not offered
  pg = await open(JSON.stringify({ current: 'Good', sets: { Good: hunt('Good', 'REALMARK'), Junk: 'not a hunt', Odd: 5, Nil: null } }));
  ok(!pg.__errs.length, `saved work: entries that are not hunts do not stop the page (${pg.__errs[0] || ''})`);
  eq(await options(pg), ['Good'], 'saved work: only the hunt is offered');
  ok(!SAID.test(await msg(pg)), 'saved work: a record that reads fine says nothing about an unreadable one');
  await edit(pg);
  let p = await parsed(pg);
  eq([p.sets.Junk, p.sets.Odd, p.sets.Nil], ['not a hunt', 5, null], 'saved work: the entries that are not hunts stay, as they were');
  ok(!('rescued' in p), 'saved work: and nothing is added to a record that was readable');
  await pg.context().close();
  // the current hunt names an entry that is not a hunt: another hunt opens, the entry stays
  pg = await open(JSON.stringify({ current: 'Junk', sets: { Junk: 'x', Good: hunt('Good') } }));
  ok(!pg.__errs.length, `saved work: a current hunt that is not a hunt does not stop the page (${pg.__errs[0] || ''})`);
  eq(await options(pg), ['Good'], 'saved work: the hunt that is one opens');
  await pg.context().close();

  // a record that reads fine is saved with the same fields as before
  pg = await open(JSON.stringify({ current: 'A', sets: { A: hunt('A', 'REALMARK'), B: hunt('B') } }));
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p).sort(), ['current', 'sets'], 'saved work: a record that reads fine is saved with the same two fields');
  eq(Object.keys(p.sets).sort(), ['B', 'EDITED'], 'saved work: and the hunts are where they were');
  await pg.context().close();

  // 360 px: with the notice showing, the page does not scroll sideways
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
