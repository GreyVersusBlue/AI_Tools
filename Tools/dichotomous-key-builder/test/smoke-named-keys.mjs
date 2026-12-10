// smoke-named-keys.mjs — 057's saved keys by name (improvement list S21, part 2).
//
//   node Tools/dichotomous-key-builder/test/smoke-named-keys.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node Tools/dichotomous-key-builder/test/smoke-named-keys.mjs
//
// What it holds down:
//   A key saved before v815 (one bare { title, steps }) opens as one named key
//   with the same steps, and a visit writes nothing: the old value is still on
//   disk byte for byte until the teacher changes something, which writes the
//   { v: 2, data: { current, list } } envelope with those steps unchanged.
//   New, Duplicate, Rename and Delete do what they say, through prompts and a
//   confirm, and Cancel on any of them changes nothing. Deleting the last key
//   puts the sample key back as an unsaved draft.
//   A share link still carries only { title, steps } of the key on screen, and
//   a link (an old one included) opens as a new key beside the others, under a
//   numbered name if its title is taken, with nothing asked.
//   The Saved keys row keeps every text inside its box with no overlaps at
//   1280x720, 1920x1080 and 1024x768, and at 360 px the page does not scroll
//   sideways. Axe clean on the card in both themes; no console errors; nothing
//   offsite.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9355;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/057-dichotomous-key-builder.html';
const KEY = 'dkb_key_v1';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* What the page wrote before v815, ids from its old uid(). */
const OLD = '{"title":"Rocks of the Schoolyard","steps":[{"id":"smf0a1b2c3","a":{"text":"Shiny","leadsTo":"smf0a1b2d4","result":"","examples":""},"b":{"text":"Dull","leadsTo":"","result":"Sedimentary","examples":"Shale"}},{"id":"smf0a1b2d4","a":{"text":"Layered","leadsTo":"","result":"Metamorphic","examples":"Slate"},"b":{"text":"Not layered","leadsTo":"","result":"Igneous","examples":"Basalt, Granite"}}]}';

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
let replies = [];          // what the next prompts/confirms answer: a string, true (accept) or false (dismiss)
let asked = [];
page.on('dialog', d => {
  asked.push(d.type() + ': ' + d.message() + (d.defaultValue() ? ' [' + d.defaultValue() + ']' : ''));
  const r = replies.length ? replies.shift() : false;
  if (r === false) d.dismiss(); else d.accept(typeof r === 'string' ? r : undefined);
});
const stored = () => page.evaluate(k => localStorage.getItem(k), KEY);
const library = async () => { const r = JSON.parse(await stored() || 'null'); return r && r.data ? r.data : null; };
const menu = () => page.evaluate(() => Array.from(document.querySelectorAll('#keySelect option')).map(o => ({ v: o.value, t: o.textContent, s: o.selected })));
const buttons = () => page.evaluate(() => ['keySelect', 'newKeyBtn', 'dupKeyBtn', 'renameKeyBtn', 'deleteKeyBtn'].map(id => document.getElementById(id).disabled));
const firstText = () => page.inputValue('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]');

console.log('Dichotomous Key Builder — saved keys by name' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

/* ── 1. a key saved before v815 ── */
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, OLD]);
await page.reload({ waitUntil: 'networkidle' });
eq(await page.inputValue('#keyTitle'), 'Rocks of the Schoolyard', 'an old saved key opens');
eq(await page.evaluate(() => document.querySelectorAll('#stepsWrap .step-block').length), 2, 'with both its steps');
eq((await menu()).map(o => o.t), ['Rocks of the Schoolyard'], 'as one key in the menu, named after its title');
eq(await buttons(), [false, false, false, false, false], 'every library control is live');
eq(await stored(), OLD, 'opening it wrote nothing: the old value is byte for byte on disk');
await page.fill('#keyTitle', 'Rocks of the Schoolyard!');
await settle(page, 60);
const raw1 = JSON.parse(await stored());
eq(raw1.v, 2, 'the first change writes Store version 2');
eq(raw1.data.list.length, 1, 'one key in the library');
eq(JSON.stringify(raw1.data.list[0].steps), JSON.stringify(JSON.parse(OLD).steps), 'with the old steps byte for byte (ids and leadsTo included)');
eq(raw1.data.list[0].name, 'Rocks of the Schoolyard', 'its name stays what it was');
eq(raw1.data.list[0].title, 'Rocks of the Schoolyard!', 'and the title took the edit');

/* ── 2. New, Duplicate, Rename, Delete; Cancel changes nothing ── */
const before = await stored();
replies = [false]; await page.click('#newKeyBtn'); await settle(page, 60);
replies = [false]; await page.click('#dupKeyBtn'); await settle(page, 60);
replies = [false]; await page.click('#renameKeyBtn'); await settle(page, 60);
replies = [false]; await page.click('#deleteKeyBtn'); await settle(page, 60);
eq(await stored(), before, 'Cancel on New, Duplicate, Rename and Delete changes nothing');

asked = []; replies = ['Pond animals'];
await page.click('#newKeyBtn'); await settle(page, 60);
ok(/^prompt: Name for the new key/.test(asked[0] || ''), 'New asks for a name: ' + asked[0]);
let lib = await library();
eq(lib.list.map(e => e.name), ['Rocks of the Schoolyard', 'Pond animals'], 'New adds a key beside the first');
eq(lib.current, lib.list[1].id, 'and opens it');
eq(await page.inputValue('#keyTitle'), 'Pond animals', 'its title starts as its name');
eq(await page.evaluate(() => document.querySelectorAll('#stepsWrap .step-block').length), 1, 'with one empty step');
eq(await firstText(), '', 'which is empty');
eq(await page.textContent('#keyMsg'), 'Started “Pond animals” with one empty step.', 'and says so');

await page.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Has a shell');
await settle(page, 60);
asked = []; replies = [true];
await page.click('#dupKeyBtn'); await settle(page, 60);
ok(/^prompt: Name for the copy: \[Pond animals \(copy\)\]$/.test(asked[0] || ''), 'Duplicate offers "Pond animals (copy)": ' + asked[0]);
lib = await library();
eq(lib.list.map(e => e.name), ['Rocks of the Schoolyard', 'Pond animals', 'Pond animals (copy)'], 'Duplicate adds the copy');
eq(lib.list[2].steps, lib.list[1].steps, 'with the same steps');
ok(lib.list[2].id !== lib.list[1].id, 'under its own entry id');
await page.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Has a hard shell');
await settle(page, 60);
lib = await library();
eq([lib.list[1].steps[0].a.text, lib.list[2].steps[0].a.text], ['Has a shell', 'Has a hard shell'], 'an edit to the copy leaves the original alone');

replies = ['Pond animals'];
await page.click('#renameKeyBtn'); await settle(page, 60);
eq((await library()).list[2].name, 'Pond animals (2)', 'renaming to a taken name numbers it');
replies = ['Pond critters'];
await page.click('#renameKeyBtn'); await settle(page, 60);
lib = await library();
eq(lib.list[2].name, 'Pond critters', 'Rename changes the name');
eq(lib.list[2].title, 'Pond animals', 'and not the printed title');
eq((await menu()).find(o => o.s).t, 'Pond critters', 'the menu shows the new name, selected');

await page.selectOption('#keySelect', lib.list[0].id);
await settle(page, 60);
eq(await page.inputValue('#keyTitle'), 'Rocks of the Schoolyard!', 'the menu switches keys');
eq((await library()).current, lib.list[0].id, 'and the choice is remembered');
await page.reload({ waitUntil: 'networkidle' });
eq(await page.inputValue('#keyTitle'), 'Rocks of the Schoolyard!', 'across a reload');

asked = []; replies = [true];
await page.click('#deleteKeyBtn'); await settle(page, 60);
ok(/^confirm: Delete the key “Rocks of the Schoolyard” and all 2 of its steps/.test(asked[0] || ''), 'Delete asks, naming the key: ' + asked[0]);
lib = await library();
eq(lib.list.map(e => e.name), ['Pond animals', 'Pond critters'], 'Delete removes that key only');
eq(await page.inputValue('#keyTitle'), 'Pond animals', 'and shows the next one');
replies = [true]; await page.click('#deleteKeyBtn'); await settle(page, 60);
replies = [true]; await page.click('#deleteKeyBtn'); await settle(page, 60);
lib = await library();
eq(lib.list, [], 'deleting every key leaves an empty library');
eq(await firstText(), 'Has a backbone', 'and the sample key back on screen');
eq(await buttons(), [true, false, true, true, true], 'with only New live');
ok(/Nothing is saved now/.test(await page.textContent('#keyMsg')), 'and a sentence saying nothing is saved');
await page.fill('#keyTitle', 'Animals');
await settle(page, 60);
lib = await library();
eq(lib.list.map(e => e.name), ['Animals'], 'an edit saves the sample key as a key named after its title');
ok(/^Saved as “Animals”\.$/.test(await page.textContent('#keyMsg')), 'and says so');

/* ── 3. sharing: only { title, steps } travels; an arrival lands beside ── */
const link = await (async () => {
  await page.click('#shareBtn');
  await settle(page, 250);
  return page.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
})();
const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('key')), link);
eq(Object.keys(payload).sort(), ['steps', 'title'], 'the link carries title and steps, nothing of the library');
eq(payload.title, 'Animals', 'of the key on screen');
asked = [];
await page.goto(link, { waitUntil: 'networkidle' });
await settle(page, 300);
eq(asked, [], 'opening a link asks nothing');
lib = await library();
eq(lib.list.map(e => e.name), ['Animals', 'Animals (2)'], 'the arrival is saved beside, under a numbered name');
eq(lib.current, lib.list[1].id, 'and is on screen');
eq(lib.list[1].steps, lib.list[0].steps, 'with every step, ids kept so branches hold');
ok(/^Loaded a shared key — “Animals”, 2 couplets, saved as “Animals \(2\)” beside your other keys\.$/.test(await page.textContent('#shareNote')),
  'the note says where it went: ' + JSON.stringify(await page.textContent('#shareNote')));
/* a link made before v815 is the same { title, steps }: it opens the same way */
const oldLink = await page.evaluate(v => StateLink.buildShareUrl('key', JSON.parse(v), { base: location.origin + location.pathname }), OLD);
await page.goto(oldLink, { waitUntil: 'networkidle' });
await settle(page, 300);
lib = await library();
eq(lib.list.map(e => e.name), ['Animals', 'Animals (2)', 'Rocks of the Schoolyard'], 'an old-format link opens as a third key');
eq(JSON.stringify(lib.list[2].steps), JSON.stringify(JSON.parse(OLD).steps), 'with its steps as sent');

/* ── 4. the row's text inside its box at three sizes; 360 px ── */
const rowCheck = () => page.evaluate(() => {
  const bad = [];
  const R = e => e.getBoundingClientRect();
  const textRect = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
  const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const card = R(document.getElementById('libraryCard'));
  const parts = Array.from(document.querySelectorAll('#libraryCard label, #keySelect, #libraryCard .lib-row button, #keyMsg, #keyTitle')).filter(e => e.offsetParent !== null);
  parts.forEach(p => {
    if (!inside(R(p), card)) bad.push(p.id || p.textContent.trim() + ' leaves the card');
    if (p.tagName === 'BUTTON' || p.tagName === 'LABEL' || p.id === 'keyMsg') {
      if (!inside(textRect(p), R(p))) bad.push((p.id || p.textContent.trim()) + ' text leaves its box');
    }
    if (p.tagName === 'SELECT' && p.scrollWidth > p.clientWidth + 1) bad.push('the menu scrolls');
  });
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    if (overlap(R(parts[i]), R(parts[j]))) bad.push((parts[i].id || parts[i].textContent.trim()) + ' overlaps ' + (parts[j].id || parts[j].textContent.trim()));
  }
  return { bad, n: parts.length };
});
await page.evaluate(() => { const m = document.getElementById('keyMsg'); m.textContent = 'Renamed to “A long name for a key about stream macroinvertebrates of the upper watershed”. The printed title is the Key title box, which did not change.'; });
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 60);
  const r = await rowCheck();
  ok(r.n === 9, `${w}x${h}: measured the label, menu, four buttons, message, title label and box (${r.n})`);
  ok(r.bad.length === 0, `${w}x${h}: every text inside its box, nothing overlapping${r.bad.length ? ': ' + r.bad.slice(0, 4).join('; ') : ''}`);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `${w}x${h}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
}

/* ── 5. axe on the card, both themes; errors; offsite ── */
await page.setViewportSize({ width: 1280, height: 720 });
for (const theme of ['light', 'dark']) {
  await page.evaluate(t => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t })); }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  const v = await a11yScan(page, { include: '#libraryCard' });
  ok(v.length === 0, `axe: the Saved keys card is clean in ${theme}${v.length ? ': ' + v.map(x => x.id).join(', ') : ''}`);
}
eq(page.__errs, [], 'no page or console errors');
eq(page.__blocked, [], 'nothing offsite');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
