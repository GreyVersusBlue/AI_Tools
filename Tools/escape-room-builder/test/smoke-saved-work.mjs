// smoke-saved-work.mjs — 019 Escape Room Builder: a saved record that cannot be read is kept (AI-467).
//
//   node Tools/escape-room-builder/test/smoke-saved-work.mjs   (npm run test:escape-room-saved-work)
//
// Every room lives in ONE record (escape-room-builder:rooms, a { v, data } envelope). Before this, a record that could
// not be read (bad JSON, null, not an object, `sets` that is not a map) was replaced by a blank room at boot and the old
// text was gone. Pinned: the unreadable text is kept inside the same record (data.rescued), as it was; it stays kept after
// another load and save; a second unreadable text keeps the first inside it; the page says once, plainly, that a record
// could not be read and was kept (and says nothing about a record that reads fine); a `sets` entry that is not a room
// stays in `sets` as it was and is not offered; a record that reads fine is saved with the same fields, nothing added; the
// pictures the kept text names are still named in the raw text the boot clean-up reads; at 360 px the page does not scroll
// sideways.
//
// Port 10911. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10911;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '019-escape-room-builder.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const KEY = 'escape-room-builder:rooms';
const REF = 'idb:h' + 'b'.repeat(32);
const room = (name, clue = 'A clue') => ({ name, roomId: 'r' + name, stations: [{ clue, answers: 'key', hint: '', next: null, image: '', type: 'text', hintCost: 0, awardLetter: '', cipherPlain: '', cipherShift: 0, maxAttempts: 0, numericTolerance: null, id: 's1' }], cardsPerPage: '4', ecLevel: 'Q', showNumber: true, randomizeStart: false, countdownEnabled: false, countdownMinutes: 20, storyIntro: '', packetCardsPerPage: '2' });
const env = data => JSON.stringify({ v: 1, data });
async function open(raw, { width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (raw !== null) localStorage.setItem('escape-room-builder:rooms', raw); } }, raw);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 500);
  return pg;
}
const stored = pg => pg.evaluate(k => localStorage.getItem(k), KEY);
const parsed = async pg => { try { return JSON.parse(await stored(pg)); } catch (e) { return null; } };
const msg = pg => pg.evaluate(() => document.getElementById('msg').textContent);
const options = pg => pg.$$eval('#setSwitch option', o => o.map(x => x.value));
const edit = async pg => { await pg.fill('#setName', 'EDITED'); await pg.dispatchEvent('#setName', 'change'); await settle(pg, 250); };
const SAID = /could not be read, so it was set aside and kept/;

try {
  for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['an array', '[1,2]'], ['a number', '7'],
    ['an envelope with no sets', '{"v":1,"data":5}'], ['sets that is a list', '{"v":1,"data":{"current":"A","sets":[1]}}'],
    ['old shape with sets as text', '{"current":"A","sets":"x"}'], ['a cut-off record', `{"v":1,"data":{"current":"A","sets":{"A":{"name":"A","stations":[{"image":"${REF}","clue":"cut o`]]) {
    let pg = await open(raw);
    ok(!pg.__errs.length, `saved work: ${label} does not stop the page (${pg.__errs[0] || ''})`);
    let p = await parsed(pg);
    ok(p && p.data && p.data.sets && Object.keys(p.data.sets).length === 1, `saved work: ${label} opens one blank room`);
    eq(p && p.data && p.data.rescued, raw, `saved work: ${label} is kept, as it was, inside the record`);
    ok(SAID.test(await msg(pg)), `saved work: ${label}: the page says a saved record could not be read and was kept (${await msg(pg)})`);
    await edit(pg);
    eq((await parsed(pg)).data.rescued, raw, `saved work: ${label} is still kept after an edit`);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 500);
    ok(!SAID.test(await msg(pg)), `saved work: ${label}: the page does not say it again on the next load`);
    await edit(pg);
    eq((await parsed(pg)).data.rescued, raw, `saved work: ${label} is still kept after another load and save`);
    await pg.context().close();
  }
  let pg = await open(`{"v":1,"data":{"current":"A","sets":{"A":{"name":"A","stations":[{"image":"${REF}","clue":"cut o`);
  eq(await pg.evaluate(() => MediaDB.refsInStorage(['escape-room-builder:*'])), [REF], 'saved work: a picture named by the kept text is still named in the raw text the clean-up reads');
  await pg.context().close();

  pg = await open(env({ current: 'A', sets: 5, rescued: 'FIRST' }));
  const second = JSON.parse((await parsed(pg)).data.rescued);
  eq(second.data.rescued, 'FIRST', 'saved work: a second unreadable text does not replace the first (it is kept inside the new one)');
  await pg.context().close();

  pg = await open(env({ current: 'Good', sets: { Good: room('Good', 'REALMARK'), Junk: 'not a room', Odd: 5, Nil: null } }));
  ok(!pg.__errs.length, `saved work: entries that are not rooms do not stop the page (${pg.__errs[0] || ''})`);
  eq(await options(pg), ['Good'], 'saved work: only the room is offered');
  ok(!SAID.test(await msg(pg)), 'saved work: a record that reads fine says nothing about an unreadable one');
  await edit(pg);
  let p = await parsed(pg);
  eq([p.data.sets.Junk, p.data.sets.Odd, p.data.sets.Nil], ['not a room', 5, null], 'saved work: the entries that are not rooms stay, as they were');
  ok(!('rescued' in p.data), 'saved work: and nothing is added to a record that was readable');
  await pg.context().close();
  pg = await open(env({ current: 'Junk', sets: { Junk: 'x', Good: room('Good') } }));
  ok(!pg.__errs.length, `saved work: a current room that is not a room does not stop the page (${pg.__errs[0] || ''})`);
  eq(await options(pg), ['Good'], 'saved work: the room that is one opens');
  await pg.context().close();

  // a record saved before the envelope (a bare { current, sets }) still opens and is rewritten as before
  pg = await open(JSON.stringify({ current: 'A', sets: { A: room('A', 'REALMARK') } }));
  ok(!SAID.test(await msg(pg)), 'saved work: a record from before the envelope says nothing about an unreadable one');
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p).sort(), ['data', 'v'], 'saved work: it is rewritten as the envelope it always was');
  eq(Object.keys(p.data).sort(), ['current', 'sets'], 'saved work: with the same two fields, nothing added');
  await pg.context().close();

  pg = await open(env({ current: 'A', sets: { A: room('A', 'REALMARK'), B: room('B') } }));
  await edit(pg);
  p = await parsed(pg);
  eq(Object.keys(p.data).sort(), ['current', 'sets'], 'saved work: a record that reads fine is saved with the same two fields');
  eq(Object.keys(p.data.sets).sort(), ['B', 'EDITED'], 'saved work: and the rooms are where they were');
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
