// smoke-save-fails.mjs — 018 QR Scavenger Hunt Builder: a write that fails says so on the page (AI-470).
//
//   node Tools/qr-scavenger-hunt-builder/test/smoke-save-fails.mjs   (npm run test:scavenger-save-fails)
//
// Every hunt lives in ONE record (qr-scavenger-hunt-sets). saveStore() swallowed a failed write, so a full browser let a teacher keep typing into work that was gone at the next visit.
// Each failure is made in a real page: Storage.prototype.setItem throws a QuotaExceededError for every key (the page's own
// probes, which start with "__", still work). Pinned: nothing is said before a write fails; the first failed write puts
// ONE plain line on the page (what happened, that the work is still open on this page, what to do, naming only the Share hunt button and its Download file row,
// which is on the page), announced once however many keystrokes follow; what was stored is byte for byte what it was;
// a rename or a delete whose write fails does not happen (the page says so and the record is unchanged); a shared link that cannot be saved says so and does not claim it was loaded; when a write works again the line goes and the stored record holds the change; at 360 px the page does not
// scroll sideways with the line showing.
//
// Port 11020. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11020;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '018-qr-scavenger-hunt-builder.html';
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
const KEYS = ['qr-scavenger-hunt-sets'];
const full = (pg, on) => pg.evaluate(on => { window.__failWrites = on; }, on);
const snap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
const line = pg => pg.evaluate(() => { const e = document.getElementById('saveFail'); return e ? { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' } : { text: '', shown: false }; });
/* how often the failure line's text is set: a screen reader announces each one */
const watch = pg => pg.evaluate(() => { window.__said = 0; const e = document.getElementById('saveFail'); if (!e) return;
  new MutationObserver(rs => { for (let i = 0; i < rs.length; i++) if (e.textContent) window.__said++; }).observe(e, { childList: true, characterData: true, subtree: true }); });
const said = pg => pg.evaluate(() => window.__said || 0);
const PLAIN = /could not save/i, STILL = /still (open )?on this page/i, LOST = /lost when you close or reload/i;
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const KEY = 'qr-scavenger-hunt-sets';
const hunt = (name, label = 'Station') => ({ name, stations: [{ label, content: 'clue', note: '', qType: 'text', choices: [], correctChoice: 0, numericAnswer: '', tolerance: '0', hint: '', hintPenalty: '0', codeWord: 'MAPLE', id: 's1' }], cardsPerPage: '4', ecLevel: 'Q', showNumber: true });
const SEED = { [KEY]: JSON.stringify({ current: 'A', sets: { A: hunt('A', 'FIRST'), B: hunt('B') } }) };
const msg = pg => pg.evaluate(() => document.getElementById('msg').textContent);
const shareNote = pg => pg.evaluate(() => document.getElementById('shareNote').textContent);
const parsed = async pg => JSON.parse((await snap(pg))[KEY]);
const type = async (pg, text) => { await pg.fill('.f-label', 'ONE'); await pg.type('.f-label', text); await settle(pg, 250); };

const inView = pg => pg.evaluate(() => { const e = document.getElementById('saveFail').getBoundingClientRect(); return e.height > 0 && e.top >= -1 && e.bottom <= innerHeight + 1; });
try {
  let pg = await open(SEED);
  ok(!pg.__errs.length, `save fails: the page opens (${pg.__errs[0] || ''})`);
  eq(await line(pg), { text: '', shown: false }, 'save fails: nothing is said while writes work');
  await full(pg, false); await type(pg, 'ab');
  eq((await parsed(pg)).sets.A.stations[0].label, 'ONEab', 'save fails: a write that works is stored');
  eq((await line(pg)).shown, false, 'save fails: and says nothing');

  // a write fails: said once, plainly; the stored record is untouched
  const before = await snap(pg);
  await watch(pg); await full(pg, true);
  await type(pg, 'cdefg');
  let l = await line(pg);
  ok(l.shown && PLAIN.test(l.text), `save fails: the page says it could not save (${l.text})`);
  ok(STILL.test(l.text) && LOST.test(l.text), `save fails: and that the work is still open on this page but will be lost (${l.text})`);
  ok(/Share hunt/.test(l.text) && /Download file/.test(l.text), `save fails: and what to do, naming controls that exist (${l.text})`);
  ok(await pg.$('#shareBtn'), 'save fails: the Share hunt button it names is on the page');
  eq(await said(pg), 1, 'save fails: said once, not once per keystroke');
  eq(await snap(pg), before, 'save fails: the stored record is exactly what it was');
  eq(await pg.inputValue('.f-label'), 'ONEcdefg', 'save fails: the typing is still on the page');
  ok(!/\bsaved\b/i.test(await msg(pg)) && !/\bsaved\b/i.test(await shareNote(pg)), 'save fails: no message says it is saved');
  const over = (await open(SEED, { width: 360, height: 740 }));
  await full(over, true); await type(over, 'zz');
  ok((await line(over)).shown, 'save fails: 360 px: the line is showing');
  ok((await wide(over)) <= 0, `save fails: at 360 px the page does not scroll sideways (${await wide(over)} px over)`);
  await over.context().close();

  // rename while full: it does not happen, the page says so, the old name stays
  await pg.fill('#hunt-name', 'RENAMED'); await pg.dispatchEvent('#hunt-name', 'change'); await settle(pg, 250);
  ok(/Could not rename/.test(await msg(pg)), `save fails: a rename says it could not be done (${await msg(pg)})`);
  eq(await pg.inputValue('#hunt-name'), 'A', 'save fails: the name box goes back to the old name');
  eq(Object.keys((await parsed(pg)).sets).sort(), ['A', 'B'], 'save fails: the stored hunts are where they were');
  eq(await pg.$$eval('#hunt-switch option', o => o.map(x => x.value)), ['A', 'B'], 'save fails: the list still shows the old name');
  // delete while full: the hunt is still there
  await pg.click('#delete-hunt-btn'); await settle(pg, 250);
  ok(/Could not delete/.test(await msg(pg)), `save fails: a delete says it could not be done (${await msg(pg)})`);
  eq(await pg.inputValue('#hunt-name'), 'A', 'save fails: the hunt is still open');
  eq(Object.keys((await parsed(pg)).sets).sort(), ['A', 'B'], 'save fails: and still stored');
  eq(await said(pg), 1, 'save fails: the line was still said once (rename and delete did not repeat it)');

  // the write works again: the line goes, the change is stored, and the next failure is said again
  await full(pg, false); await type(pg, 'hi');
  l = await line(pg);
  ok(!l.shown && l.text === '', `save fails: when a write works again the line goes (${l.text})`);
  eq((await parsed(pg)).sets.A.stations[0].label, 'ONEhi', 'save fails: and the change is stored');
  await full(pg, true); await type(pg, 'j');
  ok((await line(pg)).shown, 'save fails: a later failure is said again');
  eq(await said(pg), 2, 'save fails: once for each time it started');
  await full(pg, false);
  await pg.context().close();

  // a shared link that cannot be saved does not say it was loaded
  const donor = await open(SEED);
  const enc = await donor.evaluate(h => StateLink.encodeState(h), hunt('SHARED', 'SHAREDMARK'));
  await donor.context().close();
  const lateFull = async () => {
    const p = await prepPage(browser, BASE, { width: 1280, height: 900 });
    p.on('dialog', d => d.accept());
    await p.addInitScript(seed => { for (const k in seed) localStorage.setItem(k, seed[k]); }, SEED);
    await p.addInitScript(FULL);
    await p.addInitScript(() => { window.__failWrites = true; });
    await p.goto(`${BASE}/Tools/${FILE}?hunt=${encodeURIComponent(enc)}`, { waitUntil: 'load' }); await settle(p, 600);
    return p;
  };
  pg = await lateFull();
  ok(!/Loaded a shared hunt/.test(await shareNote(pg)), `save fails: a shared hunt that could not be saved is not called loaded (${await shareNote(pg)})`);
  ok(/Could not open the shared hunt/.test(await shareNote(pg)), `save fails: it says so (${await shareNote(pg)})`);
  eq(await snap(pg), { [KEY]: SEED[KEY] }, 'save fails: and the stored hunts are exactly what they were');
  await pg.context().close();

  // unsaved work is not dropped without a word when another hunt is opened
  pg = await open(SEED);
  await full(pg, true); await type(pg, 'KEEP');
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(pg, 150);
  ok(await inView(pg), 'save fails: the line stays in view when the page is scrolled down');
  pg.__decline = true;
  await pg.selectOption('#hunt-switch', 'B'); await settle(pg, 250);
  eq([await pg.inputValue('.f-label'), await pg.inputValue('#hunt-switch')], ['ONEKEEP', 'A'], 'save fails: "no" keeps the unsaved hunt open, and the list says so');
  await pg.click('#new-hunt-btn'); await settle(pg, 250);
  eq(await pg.inputValue('.f-label'), 'ONEKEEP', 'save fails: and so for a new hunt');
  await full(pg, false); await pg.selectOption('#hunt-switch', 'B'); await settle(pg, 250);
  eq(await pg.inputValue('#hunt-switch'), 'B', 'save fails: with room again the hunt is saved and the other one opens, no question asked');
  eq((await parsed(pg)).sets.A.stations[0].label, 'ONEKEEP', 'save fails: and the change is stored');
  await full(pg, true); pg.__decline = true;
  await pg.selectOption('#hunt-switch', 'A'); await settle(pg, 250);
  eq(await pg.inputValue('#hunt-switch'), 'A', 'save fails: a hunt with nothing unsaved is left without a question');
  await type(pg, 'GONE'); pg.__decline = false;
  await pg.selectOption('#hunt-switch', 'B'); await settle(pg, 250);
  eq(await pg.inputValue('#hunt-switch'), 'B', 'save fails: "yes" opens the other hunt');
  await pg.context().close();

  // an old record from before this page's present one goes only when its copy is stored
  const OLD = JSON.stringify({ stations: [{ label: 'OLDSTATION', content: 'c' }], cardsPerPage: '4', ecLevel: 'Q' });
  for (const fail of [true, false]) {
    const p = await prepPage(browser, BASE, { width: 1280, height: 900 });
    p.on('dialog', d => d.accept());
    await p.addInitScript(o => localStorage.setItem('qr-scavenger-hunt-settings', o), OLD);
    await p.addInitScript(FULL);
    await p.addInitScript(f => { window.__failWrites = f; }, fail);
    await p.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(p, 700);
    const got = await p.evaluate(() => localStorage.getItem('qr-scavenger-hunt-settings'));
    eq(got, fail ? OLD : null, `save fails: an old record is ${fail ? 'kept when its copy could not be stored' : 'gone once its copy is stored'}`);
    eq((await snap(p))['qr-scavenger-hunt-sets'] !== null, !fail, 'save fails: and the new record is ' + (fail ? 'not there' : 'there'));
    await p.context().close();
  }
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
