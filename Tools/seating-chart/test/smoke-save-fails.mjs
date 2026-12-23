// smoke-save-fails.mjs — 005 Seating Chart Generator: a write that fails says so on the page (AI-470).
//
//   node Tools/seating-chart/test/smoke-save-fails.mjs   (npm run test:seating-save-fails)
//
// The whole chart is ONE record (seating-chart-v1), written 1.2 s after each change by an autosaver that threw away the answer, through gvb-save and _shared/store.js. A full browser got Store's fixed red banner at best (and in the page-level test none at all), the status line went on saying the chart was fine, and "Saved the current arrangement" was said before any write.
// Each failure is made in a real page: Storage.prototype.setItem throws a QuotaExceededError for every key (the page's own
// probes, which start with "__", still work). Pinned: nothing is said before a write fails; the first failed write puts
// ONE plain line on the page (what happened, that the work is still open on this page, what to do, naming only the Save to file button,
// which is on the page), announced once however many keystrokes follow; what was stored is byte for byte what it was;
// a layout added while the last write failed is not called saved; Store's own red banner is not on the page; when a write works again the line goes and the stored record holds the change; at 360 px the page does not
// scroll sideways with the line showing.
//
// Port 11024. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11024;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '005-Seating Chart Generator.html';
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
  await pg.waitForFunction(() => window.__seatingPhotosSettled === true, null, { timeout: 15000 }).catch(() => {});
  await settle(pg, 300);
  return pg;
}
const KEYS = ['seating-chart-v1'];
const full = (pg, on) => pg.evaluate(on => { window.__failWrites = on; }, on);
const snap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
const line = pg => pg.evaluate(() => { const e = document.getElementById('saveFail'); return e ? { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' } : { text: '', shown: false }; });
/* how often the failure line's text is set: a screen reader announces each one */
const watch = pg => pg.evaluate(() => { window.__said = 0; const e = document.getElementById('saveFail'); if (!e) return;
  new MutationObserver(rs => { for (let i = 0; i < rs.length; i++) if (e.textContent) window.__said++; }).observe(e, { childList: true, characterData: true, subtree: true }); });
const said = pg => pg.evaluate(() => window.__said || 0);
const PLAIN = /could not save/i, STILL = /still (open )?on this page/i, LOST = /lost when you close or reload/i;
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const KEY = 'seating-chart-v1';
const chart = (name = 'Period 3') => ({
  __v: 1, active: 'p1', theme: 'light', zoom: 'fit', lastFirst: false, numbered: false, mirror: false,
  printNames: true, printPhotos: true, printViolations: true, currentQuarter: 'Q1',
  sections: [{ id: 'p1', name, students: [{ id: 's0', name: 'Ada Lovelace', note: '', flag: false, photo: '' }],
    desks: [{ id: 'f0', x: 40, y: 110, rot: 0, locked: false }], assign: { f0: 's0' }, apart: [], together: [], layouts: [], history: [] }],
});
const SEED = { [KEY]: JSON.stringify(chart()) };
const status = pg => pg.evaluate(() => document.getElementById('status').textContent);
const sections = async pg => JSON.parse((await snap(pg))[KEY]).sections.length;
const edit = async pg => { await pg.evaluate(() => window.addSection()); await settle(pg, 1700); };   // the page autosaves 1.2 s after a change

const inView = pg => pg.evaluate(() => { const e = document.getElementById('saveFail').getBoundingClientRect(); return e.height > 0 && e.top >= -1 && e.bottom <= innerHeight + 1; });
try {
  let pg = await open(SEED);
  ok(!pg.__errs.length, `save fails: the page opens (${pg.__errs[0] || ''})`);
  eq(await line(pg), { text: '', shown: false }, 'save fails: nothing is said while writes work');
  await edit(pg);
  eq(await sections(pg), 2, 'save fails: a write that works is stored');
  eq((await line(pg)).shown, false, 'save fails: and says nothing');

  // a write fails: said once, plainly; the stored record is untouched
  const before = await snap(pg);
  await watch(pg); await full(pg, true);
  await edit(pg); await edit(pg);
  let l = await line(pg);
  ok(l.shown && PLAIN.test(l.text), `save fails: the page says it could not save (${l.text})`);
  ok(STILL.test(l.text) && LOST.test(l.text), `save fails: and that the work is still on this page but will be lost (${l.text})`);
  ok(/Save to file/.test(l.text), `save fails: and what to do, naming a control that exists (${l.text})`);
  ok(await pg.$('#saveBar [data-gvb="export"]') && /Save to file/.test(await pg.$eval('#saveBar [data-gvb="export"]', b => b.textContent)), 'save fails: the Save to file button it names is on the page');
  eq(await pg.$$eval('[role=alert]', e => e.length), 0, "save fails: Store's own red banner is not on the page");
  eq(await said(pg), 1, 'save fails: said once, not once per failed autosave');
  eq(await snap(pg), before, 'save fails: the stored chart is exactly what it was');
  // a layout added while the last write failed is not called saved (the section with the desk is the first one)
  const lay = await open(SEED);
  await full(lay, true); await lay.evaluate(() => window.toggleMirror()); await settle(lay, 1700);
  ok((await line(lay)).shown, 'save fails: the line is showing before a layout is added');
  await lay.fill('#newLayoutName', 'Rows'); await lay.evaluate(() => window.saveLayout()); await settle(lay, 300);
  const st = await status(lay);
  ok(!/Saved the current arrangement/.test(st) && /not saved yet/.test(st), `save fails: a layout added while storage is refusing is not called saved (${st})`);
  await settle(lay, 1500);
  eq(await snap(lay), SEED, 'save fails: and the stored chart is still exactly what it was');
  await lay.context().close();
  eq(await said(pg), 1, 'save fails: the first page still said it once');
  const small = await open(SEED, { width: 360, height: 740 });
  await full(small, true); await edit(small);
  ok((await line(small)).shown, 'save fails: 360 px: the line is showing');
  ok((await wide(small)) <= 0, `save fails: at 360 px the page does not scroll sideways (${await wide(small)} px over)`);
  await small.context().close();

  // the write works again: the line goes, the chart is stored, and a later failure is said again
  await full(pg, false); await edit(pg);
  l = await line(pg);
  ok(!l.shown && l.text === '', `save fails: when a write works again the line goes (${l.text})`);
  ok((await sections(pg)) >= 5, `save fails: and the chart, with everything added since, is stored (${await sections(pg)} sections)`);
  await full(pg, true); await edit(pg);
  ok((await line(pg)).shown, 'save fails: a later failure is said again');
  eq(await said(pg), 2, 'save fails: once for each time it started');
  await full(pg, false);
  await pg.context().close();

  // the FIRST write that fails is the layout's own: it is not called saved either
  const first = await open(SEED);
  await full(first, true);
  await first.fill('#newLayoutName', 'Rows'); await first.evaluate(() => window.saveLayout()); await settle(first, 200);
  ok(/not saved yet/.test(await status(first)) && (await line(first)).shown, `save fails: a layout whose own write is the first to fail is not called saved (${await status(first)})`);
  eq(await snap(first), SEED, 'save fails: and nothing stored changed');
  await full(first, false);
  await first.fill('#newLayoutName', 'Rows 2'); await first.evaluate(() => window.saveLayout()); await settle(first, 200);
  ok(/Saved the current arrangement as "Rows 2"/.test(await status(first)), `save fails: with room again it is saved and says so (${await status(first)})`);
  eq(JSON.parse((await snap(first))[KEY]).sections[0].layouts.length, 2, 'save fails: and is in storage when the page says so');
  await first.context().close();
  const phone = await open(SEED, { width: 360, height: 740 });
  await full(phone, true); await edit(phone);
  ok(await inView(phone), 'save fails: 360 px: the line is in view');
  await phone.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(phone, 150);
  ok(await inView(phone), 'save fails: 360 px: and stays in view when the page is scrolled down');
  await phone.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
