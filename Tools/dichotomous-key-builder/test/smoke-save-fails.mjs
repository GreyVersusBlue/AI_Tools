// smoke-save-fails.mjs — 057 Dichotomous Key Builder: a write that fails says so on the page (AI-470).
//
//   node Tools/dichotomous-key-builder/test/smoke-save-fails.mjs   (npm run test:dichotomous-save-fails)
//
// The saved keys live in ONE record (dkb_key_v1), written through _shared/store.js. Store showed its own fixed red banner on a failed write, which never went away and named a Backup & Restore button this page does not have, and an edit of a key that was already saved said nothing on the page. A message an action left ("Not saved on this device", "Saved as") stayed after it stopped being true.
// Each failure is made in a real page: Storage.prototype.setItem throws a QuotaExceededError for every key (the page's own
// probes, which start with "__", still work). Pinned: nothing is said before a write fails; the first failed write puts
// ONE plain line on the page (what happened, that the work is still open on this page, what to do, naming only the Share key button and its Download file row,
// which is on the page), announced once however many keystrokes follow; what was stored is byte for byte what it was;
// an action whose write fails does not say it worked (New, Duplicate, Rename, Delete: pinned, unchanged); Store's own red banner is not on the page; a "Not saved on this device" message goes when a write works again; when a write works again the line goes and the stored record holds the change; at 360 px the page does not
// scroll sideways with the line showing.
//
// Port 11022. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11022;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '057-dichotomous-key-builder.html';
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
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in seed) localStorage.setItem(k, seed[k]); } }, seed);
  await pg.addInitScript(FULL);
  await pg.goto(`${BASE}/Tools/${FILE}${query}`, { waitUntil: 'load' });
  await settle(pg, 500);
  return pg;
}
const KEYS = ['dkb_key_v1'];
const full = (pg, on) => pg.evaluate(on => { window.__failWrites = on; }, on);
const snap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
const line = pg => pg.evaluate(() => { const e = document.getElementById('saveFail'); return e ? { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' } : { text: '', shown: false }; });
/* how often the failure line's text is set: a screen reader announces each one */
const watch = pg => pg.evaluate(() => { window.__said = 0; const e = document.getElementById('saveFail'); if (!e) return;
  new MutationObserver(rs => { for (let i = 0; i < rs.length; i++) if (e.textContent) window.__said++; }).observe(e, { childList: true, characterData: true, subtree: true }); });
const said = pg => pg.evaluate(() => window.__said || 0);
const PLAIN = /could not save/i, STILL = /still (open )?on this page/i, LOST = /lost when you close or reload/i;
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const KEY = 'dkb_key_v1';
const msg = pg => pg.evaluate(() => document.getElementById('keyMsg').textContent);
const parsed = async pg => JSON.parse((await snap(pg))[KEY]);
const titleOf = async pg => { const p = await parsed(pg); return p.data.list.map(e => e.title); };
const type = async (pg, text) => { await pg.fill('#keyTitle', 'ONE'); await pg.type('#keyTitle', text); await settle(pg, 250); };

try {
  let pg = await open({});
  ok(!pg.__errs.length, `save fails: the page opens (${pg.__errs[0] || ''})`);
  eq(await line(pg), { text: '', shown: false }, 'save fails: nothing is said while writes work');
  await type(pg, 'ab');
  eq(await titleOf(pg), ['ONEab'], 'save fails: a write that works is stored (the first edit files the key)');
  eq((await line(pg)).shown, false, 'save fails: and says nothing');

  // a write fails: said once, plainly; the stored record is untouched
  const before = await snap(pg);
  await watch(pg); await full(pg, true);
  await type(pg, 'cdefg');
  let l = await line(pg);
  ok(l.shown && PLAIN.test(l.text), `save fails: the page says it could not save (${l.text})`);
  ok(STILL.test(l.text) && LOST.test(l.text), `save fails: and that the work is still open on this page but will be lost (${l.text})`);
  ok(/Share key/.test(l.text) && /Download file/.test(l.text), `save fails: and what to do, naming controls that exist (${l.text})`);
  ok(await pg.$('#shareBtn'), 'save fails: the Share key button it names is on the page');
  eq(await pg.$$eval('[role=alert]', e => e.length), 0, "save fails: Store's own red banner is not on the page");
  eq(await said(pg), 1, 'save fails: said once, not once per keystroke');
  eq(await snap(pg), before, 'save fails: the stored record is exactly what it was');
  eq(await pg.inputValue('#keyTitle'), 'ONEcdefg', 'save fails: the typing is still on the page');
  ok(!/\bsaved\b/i.test(await msg(pg).then(t => t.replace(/not saved/ig, ''))), `save fails: no message says it is saved (${await msg(pg)})`);
  const small = await open({}, { width: 360, height: 740 });
  await type(small, 'a'); await full(small, true); await type(small, 'zz');
  ok((await line(small)).shown, 'save fails: 360 px: the line is showing');
  ok((await wide(small)) <= 0, `save fails: at 360 px the page does not scroll sideways (${await wide(small)} px over)`);
  await small.context().close();

  // New, Duplicate, Rename, Delete while full: none says it worked
  for (const [btn, worked] of [['#newKeyBtn', /Started/], ['#dupKeyBtn', /Copied as/], ['#renameKeyBtn', /Renamed to/], ['#deleteKeyBtn', /Deleted/]]) {
    await pg.click(btn); await settle(pg, 250);
    const m = await msg(pg);
    ok(/^Not saved on this device/.test(m) && !worked.test(m), `save fails: ${btn}: says it was not saved, not that it worked (${m})`);
  }
  eq(await said(pg), 1, 'save fails: the line was still said once (the actions did not repeat it)');

  // the write works again: the line goes, the old "Not saved" message goes, the change is stored; a later failure is said again
  await full(pg, false); await type(pg, 'hi');
  l = await line(pg);
  ok(!l.shown && l.text === '', `save fails: when a write works again the line goes (${l.text})`);
  ok(!/^Not saved on this device/.test(await msg(pg)), `save fails: and so does the "Not saved on this device" message (${await msg(pg)})`);
  ok((await titleOf(pg)).includes('ONEhi'), 'save fails: and the change is stored');
  await full(pg, true); await type(pg, 'j');
  ok((await line(pg)).shown, 'save fails: a later failure is said again');
  eq(await said(pg), 2, 'save fails: once for each time it started');
  await full(pg, false);
  await pg.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
