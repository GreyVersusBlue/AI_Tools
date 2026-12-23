// smoke-save-fails.mjs — 019 Escape Room Builder: a write that fails says so on the page (AI-470).
//
//   node Tools/escape-room-builder/test/smoke-save-fails.mjs   (npm run test:escape-room-save-fails)
//
// Every room lives in ONE record (escape-room-builder:rooms), written through _shared/store.js. Store showed its own fixed red banner on a failed write, which never went away, said it again for every write and named a Backup & Restore button this page does not have. Now the page says it in one line of its own, which goes when a write works again.
// Each failure is made in a real page: Storage.prototype.setItem throws a QuotaExceededError for every key (the page's own
// probes, which start with "__", still work). Pinned: nothing is said before a write fails; the first failed write puts
// ONE plain line on the page (what happened, that the work is still open on this page, what to do, naming only the Share room button and its Download file row,
// which is on the page), announced once however many keystrokes follow; what was stored is byte for byte what it was;
// a rename or a delete whose write fails does not happen (the page says so and the record is unchanged); a shared link that cannot be saved says so and does not claim it was loaded; Store's own red banner is not on the page; when a write works again the line goes and the stored record holds the change; at 360 px the page does not
// scroll sideways with the line showing.
//
// Port 11021. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11021;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '019-escape-room-builder.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

/* what a full browser does: every write to a real key throws, until the test says otherwise. Keys that start with "__"
   are the page's own probes and still work. */
const FULL = () => {
  window.__failWrites = false;
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (window.__failWrites && !/^__/.test(k)) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    return real.call(this, k, v);
  };
};
async function open(seed, { width = 1280, height = 900, query = '' } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => (pg.__decline ? d.dismiss() : d.accept()));
  await pg.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in seed) localStorage.setItem(k, seed[k]); } }, seed);
  await pg.addInitScript(FULL);
  await pg.goto(`${BASE}/Tools/${FILE}${query}`, { waitUntil: 'load' });
  await settle(pg, 500);
  return pg;
}
const KEYS = ['escape-room-builder:rooms'];
const full = (pg, on) => pg.evaluate(on => { window.__failWrites = on; }, on);
const snap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
const line = pg => pg.evaluate(() => { const e = document.getElementById('saveFail'); return e ? { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' } : { text: '', shown: false }; });
/* how often the failure line's text is set: a screen reader announces each one */
const watch = pg => pg.evaluate(() => { window.__said = 0; const e = document.getElementById('saveFail'); if (!e) return;
  new MutationObserver(rs => { for (let i = 0; i < rs.length; i++) if (e.textContent) window.__said++; }).observe(e, { childList: true, characterData: true, subtree: true }); });
const said = pg => pg.evaluate(() => window.__said || 0);
const PLAIN = /could not save/i, STILL = /still (open )?on this page/i, LOST = /lost when you close or reload/i;
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const KEY = 'escape-room-builder:rooms';
const room = (name, clue = 'A clue') => ({ name, roomId: 'r' + name, stations: [{ clue, answers: 'key', hint: '', next: null, image: '', type: 'text', hintCost: 0, awardLetter: '', cipherPlain: '', cipherShift: 0, maxAttempts: 0, numericTolerance: null, id: 's1' }], cardsPerPage: '4', ecLevel: 'Q', showNumber: true, randomizeStart: false, countdownEnabled: false, countdownMinutes: 20, storyIntro: '', packetCardsPerPage: '2' });
const SEED = { [KEY]: JSON.stringify({ v: 1, data: { current: 'A', sets: { A: room('A', 'FIRST'), B: room('B') } } }) };
const msg = pg => pg.evaluate(() => document.getElementById('msg').textContent);
const shareNote = pg => pg.evaluate(() => document.getElementById('shareNote').textContent);
const parsed = async pg => JSON.parse((await snap(pg))[KEY]).data;
const type = async (pg, text) => { await pg.fill('.f-clue', 'ONE'); await pg.type('.f-clue', text); await settle(pg, 250); };

const inView = pg => pg.evaluate(() => { const e = document.getElementById('saveFail').getBoundingClientRect(); return e.height > 0 && e.top >= -1 && e.bottom <= innerHeight + 1; });
try {
  let pg = await open(SEED);
  ok(!pg.__errs.length, `save fails: the page opens (${pg.__errs[0] || ''})`);
  eq(await line(pg), { text: '', shown: false }, 'save fails: nothing is said while writes work');
  await full(pg, false); await type(pg, 'ab');
  eq((await parsed(pg)).sets.A.stations[0].clue, 'ONEab', 'save fails: a write that works is stored');
  eq((await line(pg)).shown, false, 'save fails: and says nothing');

  // a write fails: said once, plainly; the stored record is untouched
  const before = await snap(pg);
  await watch(pg); await full(pg, true);
  await type(pg, 'cdefg');
  let l = await line(pg);
  ok(l.shown && PLAIN.test(l.text), `save fails: the page says it could not save (${l.text})`);
  ok(STILL.test(l.text) && LOST.test(l.text), `save fails: and that the work is still open on this page but will be lost (${l.text})`);
  ok(/Share room/.test(l.text) && /Download file/.test(l.text), `save fails: and what to do, naming controls that exist (${l.text})`);
  ok(await pg.$('#shareBtn'), 'save fails: the Share room button it names is on the page');
  eq(await pg.$$eval('[role=alert]', e => e.length), 0, "save fails: Store's own red banner is not on the page");
  eq(await said(pg), 1, 'save fails: said once, not once per keystroke');
  eq(await snap(pg), before, 'save fails: the stored record is exactly what it was');
  eq(await pg.inputValue('.f-clue'), 'ONEcdefg', 'save fails: the typing is still on the page');
  ok(!/\bsaved\b/i.test(await msg(pg)) && !/\bsaved\b/i.test(await shareNote(pg)), 'save fails: no message says it is saved');
  const over = (await open(SEED, { width: 360, height: 740 }));
  await full(over, true); await type(over, 'zz');
  ok((await line(over)).shown, 'save fails: 360 px: the line is showing');
  ok((await wide(over)) <= 0, `save fails: at 360 px the page does not scroll sideways (${await wide(over)} px over)`);
  await over.context().close();

  // rename while full: it does not happen, the page says so, the old name stays
  await pg.fill('#setName', 'RENAMED'); await pg.dispatchEvent('#setName', 'change'); await settle(pg, 250);
  ok(/Could not rename/.test(await msg(pg)), `save fails: a rename says it could not be done (${await msg(pg)})`);
  eq(await pg.inputValue('#setName'), 'A', 'save fails: the name box goes back to the old name');
  eq(Object.keys((await parsed(pg)).sets).sort(), ['A', 'B'], 'save fails: the stored rooms are where they were');
  eq(await pg.$$eval('#setSwitch option', o => o.map(x => x.value)), ['A', 'B'], 'save fails: the list still shows the old name');
  // delete while full: the room is still there
  await pg.click('#deleteSetBtn'); await settle(pg, 250);
  ok(/Could not delete/.test(await msg(pg)), `save fails: a delete says it could not be done (${await msg(pg)})`);
  eq(await pg.inputValue('#setName'), 'A', 'save fails: the room is still open');
  eq(Object.keys((await parsed(pg)).sets).sort(), ['A', 'B'], 'save fails: and still stored');
  eq(await said(pg), 1, 'save fails: the line was still said once (rename and delete did not repeat it)');

  // the write works again: the line goes, the change is stored, and the next failure is said again
  await full(pg, false); await type(pg, 'hi');
  l = await line(pg);
  ok(!l.shown && l.text === '', `save fails: when a write works again the line goes (${l.text})`);
  eq((await parsed(pg)).sets.A.stations[0].clue, 'ONEhi', 'save fails: and the change is stored');
  await full(pg, true); await type(pg, 'j');
  ok((await line(pg)).shown, 'save fails: a later failure is said again');
  eq(await said(pg), 2, 'save fails: once for each time it started');
  await full(pg, false);
  await pg.context().close();

  // a shared link that cannot be saved does not say it was loaded
  const donor = await open(SEED);
  const enc = await donor.evaluate(h => StateLink.encodeState(h), room('SHARED', 'SHAREDMARK'));
  await donor.context().close();
  const lateFull = async () => {
    const p = await prepPage(browser, BASE, { width: 1280, height: 900 });
    p.on('dialog', d => d.accept());
    await p.addInitScript(seed => { for (const k in seed) localStorage.setItem(k, seed[k]); }, SEED);
    await p.addInitScript(FULL);
    await p.addInitScript(() => { window.__failWrites = true; });
    await p.goto(`${BASE}/Tools/${FILE}?room=${encodeURIComponent(enc)}`, { waitUntil: 'load' }); await settle(p, 600);
    return p;
  };
  pg = await lateFull();
  ok(!/Loaded a shared room/.test(await shareNote(pg)), `save fails: a shared room that could not be saved is not called loaded (${await shareNote(pg)})`);
  ok(/Could not open the shared room/.test(await shareNote(pg)), `save fails: it says so (${await shareNote(pg)})`);
  eq(await snap(pg), { [KEY]: SEED[KEY] }, 'save fails: and the stored rooms are exactly what they were');
  await pg.context().close();

  // unsaved work is not dropped without a word when another room is opened
  pg = await open(SEED);
  await full(pg, true); await type(pg, 'KEEP');
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(pg, 150);
  ok(await inView(pg), 'save fails: the line stays in view when the page is scrolled down');
  pg.__decline = true;
  await pg.selectOption('#setSwitch', 'B'); await settle(pg, 250);
  eq([await pg.inputValue('.f-clue'), await pg.inputValue('#setSwitch')], ['ONEKEEP', 'A'], 'save fails: "no" keeps the unsaved room open, and the list says so');
  await pg.click('#newSetBtn'); await settle(pg, 250);
  eq(await pg.inputValue('.f-clue'), 'ONEKEEP', 'save fails: and so for a new room');
  await full(pg, false); await pg.selectOption('#setSwitch', 'B'); await settle(pg, 250);
  eq(await pg.inputValue('#setSwitch'), 'B', 'save fails: with room again the room is saved and the other one opens, no question asked');
  eq((await parsed(pg)).sets.A.stations[0].clue, 'ONEKEEP', 'save fails: and the change is stored');
  await full(pg, true); pg.__decline = true;
  await pg.selectOption('#setSwitch', 'A'); await settle(pg, 250);
  eq(await pg.inputValue('#setSwitch'), 'A', 'save fails: a room with nothing unsaved is left without a question');
  await type(pg, 'GONE'); pg.__decline = false;
  await pg.selectOption('#setSwitch', 'B'); await settle(pg, 250);
  eq(await pg.inputValue('#setSwitch'), 'B', 'save fails: "yes" opens the other room');
  await pg.context().close();

  // storage refused from the first write: Store keeps the room in memory, so it opens, and the page says it is on this page only
  const mem = await prepPage(browser, BASE, { width: 1280, height: 900 });
  mem.on('dialog', d => d.accept());
  await mem.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('no', 'QuotaExceededError'); }; });
  await mem.goto(`${BASE}/Tools/${FILE}?room=${encodeURIComponent(enc)}`, { waitUntil: 'load' }); await settle(mem, 600);
  eq(await mem.inputValue('.f-clue'), 'SHAREDMARK', 'save fails: storage blocked: the shared room is open');
  ok(/open on this page only/.test(await shareNote(mem)) && !/Loaded|Could not open/.test(await shareNote(mem)), `save fails: storage blocked: and is said to be on this page only (${await shareNote(mem)})`);
  await mem.fill('#setName', 'NEWNAME'); await mem.dispatchEvent('#setName', 'change'); await settle(mem, 250);
  eq(await mem.inputValue('#setSwitch'), 'NEWNAME', 'save fails: storage blocked: a rename still works on this page');
  ok((await line(mem)).shown, 'save fails: storage blocked: the line is showing');
  await mem.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
