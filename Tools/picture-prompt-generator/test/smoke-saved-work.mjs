// smoke-saved-work.mjs — 071 Picture Prompt Generator: a saved record that cannot be read is kept (AI-467).
//
//   node Tools/picture-prompt-generator/test/smoke-saved-work.mjs   (npm run test:picture-prompt-saved-work)
//
// The picture sets (ppg_images_v1) and the prompt sets (ppg_prompt_sets_v1) are each ONE record. Before this, a record
// that could not be read (bad JSON, null, not the shape) was replaced by a blank at the next save and the old text was
// gone, and an entry of a list the page cannot show was dropped at every save. Pinned, for each of the two records: the
// unreadable text is kept inside the same record under `rescued`, as it was; it stays kept after another load and save;
// a second unreadable text keeps the first inside it; the page says once, plainly, that a record could not be read and
// was kept (and says nothing about a record that reads fine); an entry of the list that the page cannot show stays in the
// list as it was; a record that reads fine is saved with the same fields, nothing added; the pictures the kept text names
// are still named in the raw text the boot clean-up reads; at 360 px the page does not scroll sideways.
//
// Port 10913. SW_FILE=<name> tests another copy of the page. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10913;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = process.env.SW_FILE || '071-picture-prompt-generator.html';
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const IMAGES = 'ppg_images_v1', PROMPTS = 'ppg_prompt_sets_v1';
const REF = 'idb:h' + 'd'.repeat(32);
const imageSet = (id, name) => ({ id, name, images: [{ id: 'i' + id, src: REF, pinnedPrompts: {} }] });
const promptSet = (id, name) => ({ id, name, starter: null, prompts: [{ id: 'p' + id, text: 'Describe ' + name }] });
async function open(seed, { width = 1280, height = 900 } = {}) {
  const pg = await prepPage(browser, BASE, { width, height });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in seed) localStorage.setItem(k, seed[k]); } }, seed);
  await pg.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' }); await settle(pg, 500);
  return pg;
}
const stored = (pg, k) => pg.evaluate(k => localStorage.getItem(k), k);
const parsed = async (pg, k) => { try { return JSON.parse(await stored(pg, k)); } catch (e) { return null; } };
const msg = pg => pg.evaluate(() => document.getElementById('imageSetMsg').textContent);
const SAID = /could not be read, so it was set aside and kept/;
// one edit that saves each record: New picture set (images), + Add prompt (prompts)
const editImages = async pg => { await pg.click('#newImageSetBtn'); await settle(pg, 250); };
const editPrompts = async pg => { await pg.click('#addPromptBtn'); await settle(pg, 250); };
const sets = [
  { name: 'picture sets', key: IMAGES, edit: editImages, good: l => JSON.stringify({ v: 2, activeId: l[0].id, sets: l }), mk: imageSet, fields: ['activeId', 'sets', 'v'] },
  { name: 'prompt sets', key: PROMPTS, edit: editPrompts, good: l => JSON.stringify({ v: 1, activeId: l[0].id, sets: l }), mk: promptSet, fields: ['activeId', 'sets', 'v'] },
];

try {
  for (const S of sets) {
    for (const [label, raw] of [['bad JSON', '{{{'], ['null', 'null'], ['an object with no list', '{"v":1,"activeId":"a"}'], ['sets that is text', '{"v":1,"activeId":"a","sets":"x"}'],
      ['a number', '7'], ['a cut-off record', `{"v":1,"activeId":"a","sets":[{"id":"a","images":[{"src":"${REF}"},{"src":"cut o`]]) {
      let pg = await open({ [S.key]: raw });
      ok(!pg.__errs.length, `saved work: ${S.name}: ${label} does not stop the page (${pg.__errs[0] || ''})`);
      ok(SAID.test(await msg(pg)), `saved work: ${S.name}: ${label}: the page says a saved record could not be read and was kept (${await msg(pg)})`);
      eq(await stored(pg, S.key), raw, `saved work: ${S.name}: ${label} is untouched until something is changed`);
      await S.edit(pg);
      let p = await parsed(pg, S.key);
      ok(p && Array.isArray(p.sets) && p.sets.length >= 1, `saved work: ${S.name}: ${label}: the change is saved`);
      eq(p && p.rescued, raw, `saved work: ${S.name}: ${label} is kept, as it was, inside the record`);
      await pg.reload({ waitUntil: 'load' }); await settle(pg, 500);
      ok(!SAID.test(await msg(pg)), `saved work: ${S.name}: ${label}: the page does not say it again on the next load`);
      await S.edit(pg);
      eq((await parsed(pg, S.key)).rescued, raw, `saved work: ${S.name}: ${label} is still kept after another load and save`);
      await pg.context().close();
    }
    // a second unreadable text keeps the first inside it
    let pg = await open({ [S.key]: '{"v":1,"activeId":"a","sets":5,"rescued":"FIRST"}' });
    await S.edit(pg);
    eq(JSON.parse((await parsed(pg, S.key)).rescued).rescued, 'FIRST', `saved work: ${S.name}: a second unreadable text does not replace the first (it is kept inside the new one)`);
    await pg.context().close();
    // entries the page cannot show stay in the list, as they were
    const junk = ['not a set', 5, null, { id: 'z', name: 'Broken', images: 'no', prompts: 'no' }];
    pg = await open({ [S.key]: S.good([S.mk('g1', 'Good'), ...junk]) });
    ok(!pg.__errs.length, `saved work: ${S.name}: entries it cannot show do not stop the page (${pg.__errs[0] || ''})`);
    ok(!SAID.test(await msg(pg)), `saved work: ${S.name}: a record that reads fine says nothing about an unreadable one`);
    await S.edit(pg);
    let p = await parsed(pg, S.key);
    eq(p.sets.slice(-4), junk, `saved work: ${S.name}: the entries it cannot show stay in the list, as they were`);
    ok(!('rescued' in p), `saved work: ${S.name}: and nothing is added to a record that was readable`);
    await pg.context().close();
    // a record that reads fine is saved with the same fields as before
    pg = await open({ [S.key]: S.good([S.mk('g1', 'One'), S.mk('g2', 'Two')]) });
    await S.edit(pg);
    p = await parsed(pg, S.key);
    eq(Object.keys(p).sort(), S.fields, `saved work: ${S.name}: a record that reads fine is saved with the same fields`);
    await pg.context().close();
    // the pictures the kept text names are still named in the raw text the clean-up reads
    pg = await open({ [S.key]: `{"v":1,"activeId":"a","sets":[{"id":"a","images":[{"src":"${REF}"},{"src":"cut o` });
    await S.edit(pg);
    eq(await pg.evaluate(() => MediaDB.refsInStorage(['ppg_*'])), [REF], `saved work: ${S.name}: a picture named by the kept text is still named in the raw text the clean-up reads`);
    await pg.context().close();
  }
  // an old picture list (a bare array) with entries that are not pictures: they stay, as they were
  let pg = await open({ [IMAGES]: JSON.stringify([{ id: 'o1', src: REF, pinnedPrompts: {} }, 'junk', 7]) });
  ok(!SAID.test(await msg(pg)), 'saved work: an old picture list says nothing about an unreadable one');
  await editImages(pg);
  let p = await parsed(pg, IMAGES);
  eq(p.sets.filter(s => typeof s !== 'object' || s === null), ['junk', 7], 'saved work: an old list keeps the entries that are not pictures, as they were');
  await pg.context().close();

  // 360 px: with the notice showing, the page does not scroll sideways
  pg = await open({ [IMAGES]: '{{{' }, { width: 360, height: 740 });
  ok(SAID.test(await msg(pg)), 'saved work: 360 px: the notice is showing');
  const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `saved work: at 360 px the page does not scroll sideways (${over} px over)`);
  await pg.context().close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
