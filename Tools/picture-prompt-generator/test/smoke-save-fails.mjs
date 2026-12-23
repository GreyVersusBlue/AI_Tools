// smoke-save-fails.mjs — 071 Picture Prompt Generator: a write that fails says so on the page (AI-470).
//
//   node Tools/picture-prompt-generator/test/smoke-save-fails.mjs   (npm run test:picture-prompt-save-fails)
//
// The prompt sets (ppg_prompt_sets_v1) are ONE record that saveSets() wrote with its error swallowed, so every prompt a teacher typed into a full browser was gone at the next visit and the page said nothing; the starter pins and the print count did the same. A failed save of the picture sets was already said, but only in the picture-set line and never cleared.
// Each failure is made in a real page: Storage.prototype.setItem throws a QuotaExceededError for every key (the page's own
// probes, which start with "__", still work). Pinned: nothing is said before a write fails; the first failed write puts
// ONE plain line on the page (what happened, that the work is still open on this page, what to do, naming only the Share this prompt set button and its Download file row,
// which is on the page), announced once however many keystrokes follow; what was stored is byte for byte what it was;
// a picture-set action whose write fails (New, Rename, Delete) does not say it worked; when a write works again the other records that failed are written again by the page and the picture-set message goes; a shared link that cannot be saved is not called saved; when a write works again the line goes and the stored record holds the change; at 360 px the page does not
// scroll sideways with the line showing.
//
// Port 11023. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11023;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '071-picture-prompt-generator.html';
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
  await settle(pg, 600);
  return pg;
}
const KEYS = ['ppg_images_v1', 'ppg_prompt_sets_v1', 'ppg_starter_pictures_v1', 'ppg_print_count_v1'];
const full = (pg, on) => pg.evaluate(on => { window.__failWrites = on; }, on);
const snap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
const line = pg => pg.evaluate(() => { const e = document.getElementById('saveFail'); return e ? { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' } : { text: '', shown: false }; });
/* how often the failure line's text is set: a screen reader announces each one */
const watch = pg => pg.evaluate(() => { window.__said = 0; const e = document.getElementById('saveFail'); if (!e) return;
  new MutationObserver(rs => { for (let i = 0; i < rs.length; i++) if (e.textContent) window.__said++; }).observe(e, { childList: true, characterData: true, subtree: true }); });
const said = pg => pg.evaluate(() => window.__said || 0);
const PLAIN = /could not save/i, STILL = /still (open )?on this page/i, LOST = /lost when you close or reload/i;
const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const SETS = 'ppg_prompt_sets_v1', IMAGES = 'ppg_images_v1';
const imsg = pg => pg.evaluate(() => document.getElementById('imageSetMsg').textContent);
const prompts = async pg => { const raw = (await snap(pg))[SETS]; return raw ? JSON.parse(raw).sets.flatMap(s => s.prompts.map(p => p.text)) : []; };
const type = async (pg, text) => { await pg.fill('[data-prompt]', 'ONE'); await pg.type('[data-prompt]', text); await settle(pg, 250); };

const inView = pg => pg.evaluate(() => { const e = document.getElementById('saveFail').getBoundingClientRect(); return e.height > 0 && e.top >= -1 && e.bottom <= innerHeight + 1; });
try {
  let pg = await open({});
  ok(!pg.__errs.length, `save fails: the page opens (${pg.__errs[0] || ''})`);
  eq(await line(pg), { text: '', shown: false }, 'save fails: nothing is said while writes work');
  await pg.click('#addPromptBtn'); await settle(pg, 250);
  await type(pg, 'ab');
  ok((await prompts(pg)).includes('ONEab'), 'save fails: a write that works is stored');
  eq((await line(pg)).shown, false, 'save fails: and says nothing');

  // a write fails: said once, plainly; the stored record is untouched
  const before = await snap(pg);
  await watch(pg); await full(pg, true);
  await type(pg, 'cdefg');
  let l = await line(pg);
  ok(l.shown && PLAIN.test(l.text), `save fails: the page says it could not save (${l.text})`);
  ok(STILL.test(l.text) && LOST.test(l.text), `save fails: and that the work is still open on this page but will be lost (${l.text})`);
  ok(/Share this prompt set/.test(l.text) && /Download file/.test(l.text), `save fails: and what to do, naming controls that exist (${l.text})`);
  ok(await pg.$('#shareBtn'), 'save fails: the Share this prompt set button it names is on the page');
  eq(await said(pg), 1, 'save fails: said once, not once per keystroke');
  eq(await snap(pg), before, 'save fails: the stored records are exactly what they were');
  eq(await pg.inputValue('[data-prompt]'), 'ONEcdefg', 'save fails: the typing is still on the page');
  await pg.fill('#printCount', '7'); await settle(pg, 150);
  eq(await said(pg), 1, 'save fails: a second key failing (the print count) does not say it again');

  // picture-set actions while full: none says it worked
  for (const [btn, worked] of [['#newImageSetBtn', /Started/], ['#renameImageSetBtn', /Renamed to/], ['#deleteImageSetBtn', /Deleted/]]) {
    await pg.click(btn); await settle(pg, 250);
    const m = await imsg(pg);
    ok(/could not save that change/.test(m) && !worked.test(m), `save fails: ${btn}: says it could not save, not that it worked (${m})`);
  }
  eq((await snap(pg))[IMAGES], before[IMAGES], 'save fails: the stored picture sets are exactly what they were');
  eq(await said(pg), 1, 'save fails: the line was still said once (the picture-set actions did not repeat it)');
  const small = await open({}, { width: 360, height: 740 });
  await full(small, true); await small.click('#addPromptBtn'); await settle(small, 250);
  ok((await line(small)).shown, 'save fails: 360 px: the line is showing');
  ok((await wide(small)) <= 0, `save fails: at 360 px the page does not scroll sideways (${await wide(small)} px over)`);
  await small.context().close();

  // the write works again: the page writes what failed, the line and the picture-set message go
  await full(pg, false); await type(pg, 'hi');
  l = await line(pg);
  ok(!l.shown && l.text === '', `save fails: when a write works again the line goes (${l.text})`);
  ok(!/could not save/.test(await imsg(pg)), `save fails: and so does the picture-set message (${await imsg(pg)})`);
  ok((await prompts(pg)).includes('ONEhi'), 'save fails: and the change is stored');
  eq((await snap(pg))['ppg_print_count_v1'], '7', 'save fails: the print count that failed is written when storage has room again');
  ok(JSON.parse((await snap(pg))[IMAGES] || '{"sets":[]}').sets.length >= 1, 'save fails: and so is the picture-set list');
  await full(pg, true); await type(pg, 'j');
  ok((await line(pg)).shown, 'save fails: a later failure is said again');
  eq(await said(pg), 2, 'save fails: once for each time it started');
  await full(pg, false);
  await pg.context().close();

  // two tabs: a picture-set write failed here, another tab saved picture sets since: a prompt typed here does not overwrite them
  const A = await open({});
  await full(A, true); await A.click('#newImageSetBtn'); await settle(A, 250); await A.click('#addPromptBtn'); await settle(A, 250);
  await A.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(A, 150);
  ok(await inView(A), 'save fails: the line stays in view when the page is scrolled down');
  const B = await A.context().newPage(); B.on('dialog', d => d.accept());
  await B.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(B, 600);
  await B.click('#newImageSetBtn'); await settle(B, 250); await B.click('#newImageSetBtn'); await settle(B, 250);
  const theirs = (await snap(B))[IMAGES];
  await A.bringToFront(); await full(A, false); await type(A, 'mine');
  ok((await prompts(A)).includes('ONEmine'), 'save fails: two tabs: the prompt is stored');
  eq((await snap(A))[IMAGES], theirs, "save fails: two tabs: the other tab's picture sets are exactly as it saved them");
  ok((await line(A)).shown, 'save fails: two tabs: this page still says its own picture change is not saved');
  await A.context().close();

  // an old record from before this page's present one goes only when its copy is stored
  const OLD = JSON.stringify([{ id: 'p1', text: 'my old custom prompt' }, { id: 'p2', text: 'another' }]);
  for (const fail of [true, false]) {
    const p = await prepPage(browser, BASE, { width: 1280, height: 900 });
    p.on('dialog', d => d.accept());
    await p.addInitScript(o => localStorage.setItem('ppg_prompts_v1', o), OLD);
    await p.addInitScript(FULL);
    await p.addInitScript(f => { window.__failWrites = f; }, fail);
    await p.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(p, 700);
    const got = await p.evaluate(() => localStorage.getItem('ppg_prompts_v1'));
    eq(got, fail ? OLD : null, `save fails: an old record is ${fail ? 'kept when its copy could not be stored' : 'gone once its copy is stored'}`);
    eq((await snap(p))['ppg_prompt_sets_v1'] !== null, !fail, 'save fails: and the new record is ' + (fail ? 'not there' : 'there'));
    await p.context().close();
  }
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
