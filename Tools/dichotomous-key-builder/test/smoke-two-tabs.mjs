// smoke-two-tabs.mjs — 057's saved keys with the page open in two tabs (AI-282,
// the fix for the AI-274 verifier's data-loss finding).
//
//   node Tools/dichotomous-key-builder/test/smoke-two-tabs.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node Tools/dichotomous-key-builder/test/smoke-two-tabs.mjs
//
// Two pages in one browser context share one localStorage, as two tabs do.
// What it holds down:
//   The reported case: tab A makes "Tab A key", tab B edits the title of the
//   key it has open, and "Tab A key" is still saved (before the fix B wrote its
//   whole library from memory and the key was gone). B's menu shows the new key
//   without a reload.
//   A tab whose memory is stale (a key written behind its back, no event) still
//   cannot delete that key with its next write: writes merge by key id.
//   An edit in one tab shows in the other, which keeps its caret where it was.
//   Delete a key the other tab is not showing: it leaves that tab's menu and
//   stays deleted. Delete the key the other tab has open: that tab keeps its
//   copy as a new key and says so.
//   Rename in both tabs: one key, the last name, in both menus; a name the
//   other tab took is numbered.
//   An unsaved draft in one tab stays on screen while the other saves.
//   A key saved before v816, open in both tabs at once, is one key after both
//   edit it, with both edits.
//   The new messages stay inside the Saved keys card at 1280x720, 1920x1080
//   and 1024x768, and at 360 px the page does not scroll sideways. No page or
//   console errors.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9375;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/057-dichotomous-key-builder.html';
const KEY = 'dkb_key_v1';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OLD = '{"title":"Rocks of the Schoolyard","steps":[{"id":"smf0a1b2c3","a":{"text":"Shiny","leadsTo":"smf0a1b2d4","result":"","examples":""},"b":{"text":"Dull","leadsTo":"","result":"Sedimentary","examples":"Shale"}},{"id":"smf0a1b2d4","a":{"text":"Layered","leadsTo":"","result":"Metamorphic","examples":"Slate"},"b":{"text":"Not layered","leadsTo":"","result":"Igneous","examples":"Basalt, Granite"}}]}';

const server = await serve(PORT);
const browser = await launch();
const A = await prepPage(browser, BASE, { width: 1280, height: 720 });
const B = await A.context().newPage();
B.__errs = [];
B.on('pageerror', e => B.__errs.push(String(e)));
B.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) B.__errs.push(m.text()); });
for (const p of [A, B]) {
  p.__replies = [];
  p.on('dialog', d => {
    const r = p.__replies.length ? p.__replies.shift() : false;
    if (r === false) d.dismiss(); else d.accept(typeof r === 'string' ? r : undefined);
  });
}

const library = async () => { const r = JSON.parse(await A.evaluate(k => localStorage.getItem(k), KEY) || 'null'); return r && r.data ? r.data : null; };
const names = async () => ((await library()) || { list: [] }).list.map(e => e.name);
const menu = p => p.evaluate(() => Array.from(document.querySelectorAll('#keySelect option')).filter(o => o.value).map(o => o.textContent));
const shown = p => p.evaluate(() => { const s = document.getElementById('keySelect'); return s.options[s.selectedIndex] ? s.options[s.selectedIndex].textContent : ''; });
const msg = p => p.textContent('#keyMsg');
const firstText = p => p.inputValue('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]');
const open2 = async () => { await A.goto(URL_PAGE, { waitUntil: 'networkidle' }); await B.goto(URL_PAGE, { waitUntil: 'networkidle' }); };
const fresh = async (seed) => {
  await B.goto('about:blank');                         // B must not see the reset (it would keep its open key)
  await A.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await A.evaluate(([k, v]) => { localStorage.clear(); if (v) localStorage.setItem(k, v); }, [KEY, seed || null]);
  await open2();
};
const pick = async (p, name) => {
  const v = await p.evaluate(n => Array.from(document.querySelectorAll('#keySelect option')).find(o => o.textContent === n)?.value, name);
  await p.selectOption('#keySelect', v); await settle(p, 60);
};
const newKey = async (p, name) => { p.__replies = [name]; await p.click('#newKeyBtn'); await settle(p, 80); };

console.log('Dichotomous Key Builder — two tabs' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

/* ── 1. the reported case ── */
await fresh();
await A.fill('#keyTitle', 'My key');                 // files the sample as "My key"
await settle(A, 80);
await B.reload({ waitUntil: 'networkidle' });
eq(await menu(B), ['My key'], 'setup: tab B opens on "My key"');
await newKey(A, 'Tab A key');
eq(await names(), ['My key', 'Tab A key'], 'tab A saved "Tab A key"');
eq(await menu(B), ['My key', 'Tab A key'], 'tab B\'s menu shows it without a reload');
eq(await shown(B), 'My key', 'and tab B still shows its own key');
await B.fill('#keyTitle', 'My key, edited in B');
await settle(B, 80);
eq(await names(), ['My key', 'Tab A key'], 'after tab B edits, "Tab A key" is still saved (the AI-274 data loss)');
eq((await library()).list[0].title, 'My key, edited in B', 'and tab B\'s edit is saved');
eq((await library()).list[1]?.steps?.length, 1, 'with "Tab A key" whole');

/* ── 2. a tab whose memory is stale still merges ── */
await B.evaluate(k => {                                // written behind B's back: no event reaches B
  const r = JSON.parse(localStorage.getItem(k));
  r.data.list.push({ id: 'kbehind', name: 'Written behind', title: 'Written behind', steps: r.data.list[0].steps });
  localStorage.setItem(k, JSON.stringify(r));
}, KEY);
eq(await menu(B), ['My key', 'Tab A key'], 'setup: tab B has not seen "Written behind"');
await B.fill('#keyTitle', 'Edited again in B');
await settle(B, 80);
eq(await names(), ['My key', 'Tab A key', 'Written behind'], 'tab B\'s next write keeps the key it had not seen');
eq((await library()).list[0].title, 'Edited again in B', 'and writes its edit');
eq(await menu(B), ['My key', 'Tab A key', 'Written behind'], 'and its menu now shows it');

/* ── 3. an edit in one tab shows in the other, caret kept ── */
await pick(A, 'My key');
await B.focus('#keyTitle');
await B.evaluate(() => document.getElementById('keyTitle').setSelectionRange(3, 3));
await A.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Has a backbone (from A)');
await settle(B, 120);
eq(await firstText(B), 'Has a backbone (from A)', 'tab B shows tab A\'s edit to the open key');
eq(await B.evaluate(() => [document.activeElement.id, document.activeElement.selectionStart]), ['keyTitle', 3], 'tab B kept its focus and caret');
ok(/changed in another tab/.test(await msg(B)), 'and says the key was changed in another tab');
eq(await B.inputValue('#keyTitle'), 'Edited again in B', 'tab B\'s own title is unchanged');

/* ── 4. delete a key the other tab is not showing ── */
await pick(A, 'Written behind');
A.__replies = [true]; await A.click('#deleteKeyBtn'); await settle(A, 120);
eq(await names(), ['My key', 'Tab A key'], 'tab A deleted "Written behind"');
eq(await menu(B), ['My key', 'Tab A key'], 'it left tab B\'s menu');
await B.fill('#keyTitle', 'B again');
await settle(B, 80);
eq(await names(), ['My key', 'Tab A key'], 'and tab B\'s next write does not bring it back');

/* ── 5. delete the key the other tab has open ── */
await pick(A, 'Tab A key');
await pick(B, 'Tab A key');
await B.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'B typed this');
await settle(B, 80);
const keptSteps = JSON.stringify((await library()).list[1].steps);
const oldId = (await library()).list[1].id;
A.__replies = [true]; await A.click('#deleteKeyBtn'); await settle(A, 150);
const lib5 = await library();
eq(lib5.list.map(e => e.name), ['My key', 'Tab A key'], 'tab B kept its copy of the deleted key, under its name');
ok(lib5.list[1]?.id !== oldId, 'as a new key (a new id)');
eq(JSON.stringify(lib5.list[1].steps), keptSteps, 'with every step tab B had');
ok(/Another tab deleted “Tab A key” while it was open here/.test(await msg(B)), 'tab B says what happened: ' + await msg(B));
eq(await shown(B), 'Tab A key', 'tab B still shows the key');
eq(await firstText(B), 'B typed this', 'with its text');
eq(await menu(A), ['My key', 'Tab A key'], 'tab A\'s menu shows the kept copy');
await B.fill('#keyTitle', 'Kept and edited');
await settle(B, 80);
eq((await library()).list.length, 2, 'editing the kept copy makes no third key');

/* ── 6. rename in both tabs ── */
await pick(A, 'My key');
await pick(B, 'My key');
A.__replies = ['Alpha']; await A.click('#renameKeyBtn'); await settle(A, 100);
eq(await shown(B), 'Alpha', 'tab B\'s menu shows tab A\'s rename');
ok(/renamed this key to “Alpha”/.test(await msg(B)), 'and says so');
B.__replies = ['Beta']; await B.click('#renameKeyBtn'); await settle(B, 100);
eq(await names(), ['Beta', 'Tab A key'], 'one key, the last name: no copy, nothing lost');
eq(await shown(A), 'Beta', 'tab A shows the last name');
await newKey(A, 'Gamma');
await pick(B, 'Beta');
B.__replies = ['Gamma']; await B.click('#renameKeyBtn'); await settle(B, 100);
eq(await names(), ['Gamma (2)', 'Tab A key', 'Gamma'], 'a name the other tab took is numbered');

/* ── 7. a draft stays while the other tab saves ── */
await B.click('[data-starter] button');              // a starter: an unsaved draft in B
await settle(B, 80);
const draftTitle = await B.inputValue('#keyTitle');
await newKey(A, 'Delta');
eq(await B.inputValue('#keyTitle'), draftTitle, 'tab B\'s draft is still on screen');
ok(/Not saved yet/.test(await shown(B)), 'still marked not saved');
ok((await menu(B)).includes('Delta'), 'and tab B\'s menu has tab A\'s new key');
await B.fill('#keyTitle', draftTitle + ' (mine)');
await settle(B, 80);
eq((await names()).length, 5, 'the draft files as a fifth key beside all four');

/* ── 8. a key saved before v816, open in both tabs ── */
await fresh(OLD);
await A.fill('#keyTitle', 'Rocks (A)');
await settle(B, 120);
await B.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Shiny (B)');
await settle(B, 80);
const lib8 = await library();
eq(lib8.list.length, 1, 'one key after both tabs edit an old key');
eq([lib8.list[0].title, lib8.list[0].steps[0].a.text], ['Rocks (A)', 'Shiny (B)'], 'with both edits');
eq(lib8.list[0].steps.map(s => s.id), ['smf0a1b2c3', 'smf0a1b2d4'], 'and its old step ids');

/* ── 9. the messages fit; 360 px does not scroll sideways ── */
const fits = p => p.evaluate(() => {
  const card = document.getElementById('libraryCard').getBoundingClientRect();
  const m = document.getElementById('keyMsg');
  const r = m.getBoundingClientRect();
  const range = document.createRange(); range.selectNodeContents(m);
  const t = range.getBoundingClientRect();
  const doc = document.documentElement;
  return { inside: r.left >= card.left - 0.5 && r.right <= card.right + 0.5 && t.left >= r.left - 0.5 && t.right <= r.right + 0.5,
           noSide: doc.scrollWidth <= doc.clientWidth, h: Math.round(r.height) };
});
await fresh();
await A.fill('#keyTitle', 'A key with a fairly long name for the message to carry');
await settle(A, 80);
await B.reload({ waitUntil: 'networkidle' });
A.__replies = [true]; await A.click('#deleteKeyBtn'); await settle(B, 150);
ok(/Another tab deleted/.test(await msg(B)), 'setup: the longest message is showing');
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await B.setViewportSize({ width: w, height: h });
  await settle(B, 60);
  const f = await fits(B);
  ok(f.inside, `${w}x${h}: the message stays inside the Saved keys card`);
  ok(f.noSide, `${w}x${h}: no sideways scroll`);
}

eq(A.__errs.concat(B.__errs), [], 'no page or console errors in either tab');
eq(A.__blocked, [], 'nothing offsite');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
