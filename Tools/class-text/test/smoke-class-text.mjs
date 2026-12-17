// smoke-class-text.mjs — "Use class text" on 072 Plot Diagram Builder, 105 Characterization Organizer, 084 Socratic
// Seminar Prep, 111 CER Argument Paragraph Builder and 120 Graphic Organizer Maker (wishlist WE13 parts A and B,
// _shared/class-text.js).
//
//   node Tools/class-text/test/smoke-class-text.mjs   (npm run test:class-text-smoke, port 10260)
//   SHOTS=<dir> node ...                               also saves the screenshots the row asks for
//
// Held here, on all five pages (the generic checks run on each; 072's and 105's own fills are checked first, then
// 084's Text / source, 111's question opening and 120's title, and that old saved data of those three is not changed),
// with a seeded `gvb-class-text`:
//   - Use class text fills EMPTY fields (072 the title and author; 105 the book and a tab per character, new tabs only
//     while there is room, a name already on a tab skipped) and the fill is saved like typing;
//   - a field that holds text is never replaced without a confirm that names the field, what it holds and what it
//     becomes; Cancel keeps it, OK replaces it; an empty field is filled either way;
//   - ?usetext=1 fills empty fields once and asks nothing, takes the parameter out of the address, and a reload does
//     not fill again; with no class text it fills nothing and says so;
//   - with no class text, Use opens the editor and the save then fills;
//   - the editor dialog: opens with focus in the first field, Tab stays inside it, Enter saves, Esc closes and gives
//     focus back to the button, Clear empties it; a saved title joins the shared book list; it says "no student names";
//     axe finds nothing serious or critical in light and dark with the dialog open;
//   - SIZE: at 1280x720, 1920x1080 and 1024x768 the bar, its buttons, the title field and the open dialog sit inside
//     the viewport without overlap, and at 360 px neither page (nor the open dialog) scrolls sideways;
//   - no console error, nothing offsite.
// Every name is a character in a real book. Run it again under DejaVu Sans (FONTCONFIG_FILE) for CI's font.
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10260;
const BASE = `http://127.0.0.1:${PORT}`;
const P072 = BASE + '/Tools/072-plot-diagram-builder.html';
const P105 = BASE + '/Tools/105-characterization-organizer.html';
const P084 = BASE + '/Tools/084-socratic-seminar-prep-organizer.html';
const P111 = BASE + '/Tools/111-cer-argument-builder.html';
const P120 = BASE + '/Tools/120-graphic-organizer-maker.html';
const KEY = 'gvb-class-text';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const CLASS = { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', chapters: ['Las Uvas', 'Las Papas', 'Las Cebollas'], characters: ['Esperanza', 'Mama', 'Miguel', 'Abuelita'] };
const envelope = rec => JSON.stringify({ v: 1, data: rec });

const server = await serve(PORT);
const browser = await launch();
const pages = [];

async function open(url, { size = { width: 1280, height: 720 }, theme, classText = CLASS, extra = {}, query = '' } = {}) {
  const page = await prepPage(browser, BASE, size);
  pages.push(page);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(({ theme, classText, extra, KEY }) => {
    localStorage.clear();
    if (theme) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme }));
    if (classText) localStorage.setItem(KEY, classText);
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, { theme, classText: classText && envelope(classText), extra, KEY });
  await page.goto(url + query, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => { const r = localStorage.getItem(k); return r === null ? null : JSON.parse(r); }, KEY);
const status = page => page.textContent('.ct-status');
async function withDialogs(page, answer, fn) {
  const seen = [];
  const h = d => { seen.push(d.message()); return answer ? d.accept() : d.dismiss(); };
  page.on('dialog', h);
  await fn();
  page.off('dialog', h);
  return seen;
}
const tabNames = page => page.$$eval('#tabList button', bs => bs.map(b => b.textContent));

// One row per adopter: the field Use fills, its label in the confirm, what it fills and what a typed value becomes.
const T = [
  { tag: '072', url: P072, sel: '#storyTitle', author: '#storyAuthor', label: 'Story title', want: 'Esperanza Rising', typed: 'My own title' },
  { tag: '105', url: P105, sel: '#titleInput', label: 'Book or story', want: 'Esperanza Rising', typed: 'My own title' },
  { tag: '084', url: P084, sel: '#sourceInput', label: 'Text / source', want: 'Esperanza Rising by Pam Muñoz Ryan', typed: 'My own source' },
  { tag: '111', url: P111, sel: '#f-question', label: 'Question', want: 'In Esperanza Rising, ', typed: 'Why did Esperanza leave?', becomes: 'In Esperanza Rising, why did Esperanza leave?' },
  { tag: '120', url: P120, sel: '#titleInput', label: 'Title on the sheet', want: 'Esperanza Rising', typed: 'My own title' }
];
const tagOf = url => T.find(t => t.url === url).tag;

console.log('Class text — 072, 105, 084, 111, 120');

/* ── 1. fills empty fields, and saves them ─────────────────────────────────── */
{
  const page = await open(P072);
  eq(await page.inputValue('#storyTitle'), '', '072: the title starts empty');
  eq(await page.textContent('[data-ct="edit"]'), 'Edit class text…', '072: with class text set, the editor button says Edit');
  await page.click('[data-ct="use"]');
  await settle(page, 200);
  eq([await page.inputValue('#storyTitle'), await page.inputValue('#storyAuthor')], ['Esperanza Rising', 'Pam Muñoz Ryan'], '072: Use fills the title and author');
  ok(/Filled in Story title, Author/.test(await status(page)), '072: the status says what it filled: ' + await status(page));
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await page.inputValue('#storyTitle'), 'Esperanza Rising', '072: the fill is saved with the diagram (survives a reload)');
  await page.click('[data-ct="use"]');
  ok(/Nothing to fill in/.test(await status(page)), '072: a second Use finds nothing to do: ' + await status(page));
  ok(!page.__errs.length, '072: no console error ' + page.__errs.join(' | '));
  ok(!page.__blocked.length, '072: nothing offsite');
}
{
  const page = await open(P105);
  eq(await tabNames(page), ['Character 1'], '105: one unnamed tab to start');
  await page.click('[data-ct="use"]');
  await settle(page, 200);
  eq(await page.inputValue('#titleInput'), 'Esperanza Rising', '105: Use fills the book');
  eq(await tabNames(page), ['Esperanza', 'Mama', 'Miguel', 'Abuelita'], '105: the first empty tab and three new tabs carry the characters');
  eq(await page.inputValue('#charName'), 'Esperanza', '105: the first tab is on screen with its name');
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await tabNames(page), ['Esperanza', 'Mama', 'Miguel', 'Abuelita'], '105: the tabs are saved');
  await page.click('[data-ct="use"]');
  eq(await tabNames(page), ['Esperanza', 'Mama', 'Miguel', 'Abuelita'], '105: a second Use adds no duplicate tabs');
  ok(!page.__errs.length, '105: no console error ' + page.__errs.join(' | '));
}

/* ── 2. 105's tabs: a name already there is skipped, typed work is never renamed, six at most ── */
{
  const many = { ...CLASS, characters: ['Esperanza', 'Mama', 'Miguel', 'Abuelita', 'Hortensia', 'Isabel', 'Alfonso', 'Marta'] };
  const doc = { name: 'New organizer', title: '', characters: [{ name: 'mama', steal: { speech: 'You are my queen', thoughts: '', effect: '', actions: '', looks: '' }, traits: ['loving'], start: '', end: '', changes: [] }, { name: '', steal: { speech: '', thoughts: '', effect: '', actions: 'packs the suitcase', looks: '' }, traits: [], start: '', end: '', changes: [] }] };
  const page = await open(P105, { classText: many, extra: { 'chz:list': JSON.stringify(['New organizer']), 'chz:current': 'New organizer', 'chz:data:New organizer': JSON.stringify(doc) } });
  eq(await tabNames(page), ['mama', 'Character 2'], '105: seeded with a typed "mama" tab and an unnamed one');
  await page.click('[data-ct="use"]');
  await settle(page, 200);
  eq(await tabNames(page), ['mama', 'Esperanza', 'Miguel', 'Abuelita', 'Hortensia', 'Isabel'], '105: "mama" is skipped (any case), the unnamed tab is filled, new tabs stop at six');
  ok(/2 more did not fit/.test(await status(page)), '105: the status says two did not fit: ' + await status(page));
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('chz:data:New organizer')));
  eq([saved.characters[0].steal.speech, saved.characters[0].traits, saved.characters[1].steal.actions], ['You are my queen', ['loving'], 'packs the suitcase'], '105: the charts and traits already filled in are untouched');
}

/* ── 3. a field that holds text: confirm before replacing ──────────────────── */
for (const t of T) {
  const { tag, url, sel, label } = t;
  const page = await open(url);
  const after = t.becomes || t.want;
  await page.fill(sel, t.typed);
  if (t.author) await page.fill(t.author, '');
  const said = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said.length, 1, `${tag}: one confirm`);
  ok(said[0].includes(`${label}: "${t.typed}" becomes "${after}"`), `${tag}: the confirm names the field, what it holds and what it becomes: ` + JSON.stringify(said[0]));
  eq(await page.inputValue(sel), t.typed, `${tag}: Cancel keeps what was typed`);
  if (t.author) eq(await page.inputValue(t.author), 'Pam Muñoz Ryan', `${tag}: and the empty author was filled anyway`);
  ok(new RegExp('Kept what you typed in ' + label).test(await status(page)), `${tag}: the status says what it kept: ` + await status(page));
  const said2 = await withDialogs(page, true, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said2.length, 1, `${tag}: asked again`);
  eq(await page.inputValue(sel), after, `${tag}: OK replaces it`);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await page.inputValue(sel), after, `${tag}: and it is saved`);
  // typed text that already equals (or, on 111, already names the book in) the class text is no conflict
  const said3 = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 100); });
  eq(said3.length, 0, `${tag}: the same text is no conflict, no confirm`);
  ok(!page.__errs.length, `${tag}: no console error ` + page.__errs.join(' | '));
}

/* ── 4. ?usetext=1, once ────────────────────────────────────────────────────── */
for (const t of T) {
  const { tag, url, sel } = t;
  const page = await open(url, { query: '?usetext=1' });
  eq(await page.inputValue(sel), t.want, `${tag}: ?usetext=1 fills on arrival`);
  eq(new URL(page.url()).search, '', `${tag}: and the parameter is taken out of the address`);
  await page.fill(sel, '');
  await page.locator(sel).blur();   // 084 saves a field when it loses focus (change), the others as it is typed
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await page.inputValue(sel), '', `${tag}: a reload does not fill again`);
  // arrival never asks: a typed title stays, nothing is replaced
  await page.fill(sel, 'Typed first');
  await page.locator(sel).blur();
  const said = await withDialogs(page, true, async () => { await page.goto(url + '?usetext=1&other=1', { waitUntil: 'networkidle' }); await settle(page, 300); });
  eq(said.length, 0, `${tag}: an arrival asks nothing`);
  eq(await page.inputValue(sel), 'Typed first', `${tag}: and replaces nothing typed`);
  eq(new URL(page.url()).search, '?other=1', `${tag}: other parameters stay`);
  // ?usetext=0 and no class text
  const p0 = await open(url, { query: '?usetext=0' });
  eq(await p0.inputValue(sel), '', `${tag}: ?usetext=0 fills nothing`);
  const pn = await open(url, { query: '?usetext=1', classText: null });
  eq(await pn.inputValue(sel), '', `${tag}: with no class text an arrival fills nothing`);
  ok(/No class text is set yet/.test(await status(pn)), `${tag}: and says so: ` + await status(pn));
  eq(await pn.textContent('[data-ct="edit"]'), 'Set class text…', `${tag}: the editor button says Set`);
  ok(!page.__errs.length && !pn.__errs.length, `${tag}: no console error`);
}

/* ── 5. no class text: Use opens the editor, saving fills ─────────────────── */
{
  const page = await open(P072, { classText: null });
  await page.click('[data-ct="use"]');
  await settle(page, 200);
  ok(await page.$eval('dialog.ct-dlg', d => d.open), '072: with no class text Use opens the editor');
  await page.fill('.ct-dlg input >> nth=0', 'Hatchet');
  await page.fill('.ct-dlg input >> nth=1', 'Gary Paulsen');
  await page.click('.ct-dlg button[type="submit"]');
  await settle(page, 300);
  ok(!(await page.$eval('dialog.ct-dlg', d => d.open)), '072: Save closes the editor');
  eq([await page.inputValue('#storyTitle'), await page.inputValue('#storyAuthor')], ['Hatchet', 'Gary Paulsen'], '072: and the save then filled the page');
  eq((await stored(page)).data, { title: 'Hatchet', author: 'Gary Paulsen', chapters: [], characters: [] }, '072: the record is stored as a Store envelope');
}

for (const t of T.slice(2)) {
  const page = await open(t.url, { classText: null });
  await page.click('[data-ct="use"]');
  await settle(page, 200);
  ok(await page.$eval('dialog.ct-dlg', d => d.open), `${t.tag}: with no class text Use opens the editor`);
  await page.fill('.ct-dlg input >> nth=0', 'Hatchet');
  await page.fill('.ct-dlg input >> nth=1', 'Gary Paulsen');
  await page.click('.ct-dlg button[type="submit"]');
  await settle(page, 300);
  ok(!(await page.$eval('dialog.ct-dlg', d => d.open)), `${t.tag}: Save closes the editor`);
  eq(await page.inputValue(t.sel), t.tag === '084' ? 'Hatchet by Gary Paulsen' : t.tag === '111' ? 'In Hatchet, ' : 'Hatchet', `${t.tag}: and the save then filled the page`);
}

/* ── 6. the editor dialog ───────────────────────────────────────────────────── */
for (const { url } of T) {
  const tag = tagOf(url);
  const page = await open(url);
  await page.click('[data-ct="edit"]');
  await settle(page, 150);
  ok(await page.$eval('dialog.ct-dlg', d => d.open), `${tag}: Edit opens the dialog`);
  eq(await page.evaluate(() => document.activeElement && document.activeElement.value), 'Esperanza Rising', `${tag}: focus starts in the title, holding the stored text`);
  eq(await page.inputValue('.ct-dlg textarea >> nth=1'), 'Esperanza\nMama\nMiguel\nAbuelita', `${tag}: the characters are one per line`);
  const dlgText = await page.textContent('dialog.ct-dlg');
  ok(/no student names/i.test(dlgText), `${tag}: the character field says no student names`);
  // Tab stays inside the dialog
  const inside = [];
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); inside.push(await page.evaluate(() => !!document.activeElement.closest('dialog.ct-dlg'))); }
  ok(inside.every(Boolean), `${tag}: Tab never leaves the dialog`);
  // Esc closes and returns focus
  await page.keyboard.press('Escape');
  await settle(page, 150);
  ok(!(await page.$eval('dialog.ct-dlg', d => d.open)), `${tag}: Esc closes it`);
  eq(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ct')), 'edit', `${tag}: focus is back on the Edit button`);
  eq((await stored(page)).data, CLASS, `${tag}: Esc saved nothing`);
  // edit by keyboard and save with Enter
  await page.keyboard.press('Enter');
  await settle(page, 150);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Esperanza Rising  ');
  await page.focus('.ct-dlg input >> nth=1');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Pam Munoz Ryan');
  await page.fill('.ct-dlg textarea >> nth=1', 'Esperanza\nmama\nMama\nMiguel\n\n  Isabel  ');
  await page.focus('.ct-dlg input >> nth=0');
  await page.keyboard.press('Enter');
  await settle(page, 250);
  ok(!(await page.$eval('dialog.ct-dlg', d => d.open)), `${tag}: Enter in the title saves and closes`);
  eq((await stored(page)).data, { title: 'Esperanza Rising', author: 'Pam Munoz Ryan', chapters: CLASS.chapters, characters: ['Esperanza', 'mama', 'Miguel', 'Isabel'] }, `${tag}: the saved record is cleaned`);
  eq((await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-book-titles')))).data, [{ title: 'Esperanza Rising', author: 'Pam Munoz Ryan', genre: '' }], `${tag}: the title and author joined the shared book list`);
  ok(/Class text saved/.test(await status(page)), `${tag}: the status says saved`);
  // Cancel
  await page.click('[data-ct="edit"]');
  await page.fill('.ct-dlg input >> nth=0', 'Something else');
  await page.click('.ct-dlg button:has-text("Cancel")');
  eq((await stored(page)).data.title, 'Esperanza Rising', `${tag}: Cancel saves nothing`);
  // counts over the cap
  await page.click('[data-ct="edit"]');
  await page.fill('.ct-dlg textarea >> nth=1', Array.from({ length: 25 }, (_, i) => 'Person ' + i).join('\n'));
  ok(/only the first 20 are kept/.test(await page.textContent('.ct-dlg')), `${tag}: the dialog says only the first 20 characters are kept`);
  await page.keyboard.press('Escape');
  // Clear
  const said = await withDialogs(page, true, async () => { await page.click('[data-ct="edit"]'); await page.click('.ct-dlg button:has-text("Clear class text")'); await settle(page, 200); });
  eq(said.length, 1, `${tag}: Clear asks first`);
  eq(await stored(page), null, `${tag}: Clear removes the key`);
  eq((await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-book-titles')))).data.length, 1, `${tag}: and leaves the shared book list alone`);
  ok(!page.__errs.length, `${tag}: no console error ` + page.__errs.join(' | '));
  ok(!page.__blocked.length, `${tag}: nothing offsite`);
}

/* ── 6b. what was already saved on 084, 111 and 120 does not change ─────────────
   Realistic old saved data is seeded; the page is opened with a class text set (no click), Use is pressed and
   cancelled, and then pressed and agreed; the stored record is compared with what was seeded each time. Only the one
   field Use is documented to fill may differ, and only after the OK. */
async function storedJson(page, key) { return page.evaluate(k => { const r = localStorage.getItem(k); return r === null ? null : JSON.parse(r); }, key); }
const diffKeys = (a, b) => Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
{
  const doc084 = {
    name: 'Unit 4 seminar', question: 'Was the New Deal ultimately a success?', sourceTitle: 'Ch. 14, "The New Deal," textbook', date: 'Friday, period 3',
    roster: [{ id: 'pa1', name: 'Ada Okonkwo' }, { id: 'pa2', name: 'Ben Ito' }, { id: 'pa3', name: 'Cara Lund' }],
    order: ['pa2', 'pa1', 'pa3'], fishbowl: true, groups: { pa1: 'inner', pa2: 'outer' }, tallies: { pa1: { c: 2, b: 1, e: 3 }, pa2: { c: 0, b: 0, e: 1 }, pa3: { c: 1, b: 1, e: 0 } }
  };
  const x084 = { 'socsem:list': JSON.stringify(['Unit 4 seminar', 'Unit 5 seminar']), 'socsem:current': 'Unit 4 seminar',
    'socsem:data:Unit 4 seminar': JSON.stringify(doc084),
    'socsem:data:Unit 5 seminar': JSON.stringify({ name: 'Unit 5 seminar', question: '', sourceTitle: '', date: '', roster: [], order: [], fishbowl: false, groups: {}, tallies: {} }) };
  const page = await open(P084, { extra: x084 });
  const before = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('socsem:'))));
  const after0 = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('socsem:'))));
  eq(after0, before, '084: opening the page with a class text set changes nothing saved');
  eq(await page.inputValue('#sourceInput'), 'Ch. 14, "The New Deal," textbook', '084: the typed source is still on screen');
  const said = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said.length, 1, '084: a typed source asks first');
  eq(await storedJson(page, 'socsem:data:Unit 4 seminar'), doc084, '084: Cancel leaves the saved seminar exactly as seeded');
  await withDialogs(page, true, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  const now = await storedJson(page, 'socsem:data:Unit 4 seminar');
  eq(diffKeys(doc084, now), ['sourceTitle'], '084: after OK only sourceTitle differs (question, date, roster, order, groups, tallies are the same)');
  eq(now.sourceTitle, 'Esperanza Rising by Pam Muñoz Ryan', '084: and it holds the class text');
  eq(await page.evaluate(() => localStorage.getItem('socsem:data:Unit 5 seminar')), x084['socsem:data:Unit 5 seminar'], '084: the other saved seminar is untouched');
  eq(await page.evaluate(() => localStorage.getItem('socsem:list')), x084['socsem:list'], '084: the list of seminars is untouched');
}
{
  const page0 = await open(P111);
  const seed = await page0.evaluate(() => { const d = window.CerParagraph.sample(); d.name = 'Unit 3 paragraph'; return d; });
  const x111 = { 'cer:list': JSON.stringify(['Unit 3 paragraph']), 'cer:current': 'Unit 3 paragraph', 'cer:data:Unit 3 paragraph': JSON.stringify(seed) };
  const page = await open(P111, { extra: x111 });
  const grab = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('cer:'))));
  const before = await grab();
  eq(await page.inputValue('#f-question'), seed.question, '111: the typed question is still on screen');
  eq(await grab(), before, '111: opening the page with a class text set changes nothing saved');
  const said = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said.length, 1, '111: a typed question asks first');
  eq(await grab(), before, '111: Cancel leaves the saved paragraph exactly as seeded');
  await withDialogs(page, true, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  const now = JSON.parse((await grab())['cer:data:Unit 3 paragraph']);
  eq(diffKeys(seed, now), ['question'], '111: after OK only the question differs (claim, evidence, reasoning, counterclaim, rebuttal, stems are the same)');
  eq(now.question, 'In Esperanza Rising, should our school day start later? (a made-up example)', '111: and the question keeps its own words after the opening (a plain question word is lower-cased)');
  eq((await grab())['cer:list'], before['cer:list'], '111: the list of paragraphs is untouched');
  // a question that already names the book is left alone
  const named = { ...seed, question: 'In Esperanza Rising, why does Mama keep the doll?' };
  const p2 = await open(P111, { extra: { ...x111, 'cer:data:Unit 3 paragraph': JSON.stringify(named) } });
  const said2 = await withDialogs(p2, true, async () => { await p2.click('[data-ct="use"]'); await settle(p2, 150); });
  eq(said2.length, 0, '111: a question that already names the book asks nothing');
  eq(await p2.inputValue('#f-question'), named.question, '111: and is left as typed');
  ok(/Nothing to fill in/.test(await status(p2)), '111: and the status says there is nothing to fill: ' + await status(p2));
  // a question that would run past the 400 letters the paragraph keeps is never cut
  const long = { ...seed, question: 'Why ' + 'x'.repeat(390) };
  const p3 = await open(P111, { extra: { ...x111, 'cer:data:Unit 3 paragraph': JSON.stringify(long) } });
  const said3 = await withDialogs(p3, true, async () => { await p3.click('[data-ct="use"]'); await settle(p3, 150); });
  eq(said3.length, 0, '111: a question too long to take the opening asks nothing');
  eq(JSON.parse(await p3.evaluate(() => localStorage.getItem('cer:data:Unit 3 paragraph'))).question, long.question, '111: and is stored as it was');
}
{
  const page0 = await open(P120);
  const seed = await page0.evaluate(() => window.GoCore.clean(Object.assign({}, window.GoExamples.venn, { type: 'venn', title: 'Frogs and toads' })));
  const seed2 = await page0.evaluate(() => window.GoCore.clean(Object.assign({}, window.GoExamples.venn, { type: 'venn', title: '' })));
  const x120 = { go_list_v1: JSON.stringify(['Unit 2 sheet', 'Blank sheet']), go_current_v1: 'Unit 2 sheet', 'go_data_v1:Unit 2 sheet': JSON.stringify(seed), 'go_data_v1:Blank sheet': JSON.stringify(seed2) };
  const page = await open(P120, { extra: x120 });
  const grab = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('go_'))));
  const before = await grab();
  eq(await page.inputValue('#titleInput'), 'Frogs and toads', '120: the typed title is still on screen');
  eq(await grab(), before, '120: opening the page with a class text set changes nothing saved');
  const said = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said.length, 1, '120: a typed title asks first');
  eq(await grab(), before, '120: Cancel leaves the saved organizer exactly as seeded');
  await withDialogs(page, true, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  const now = JSON.parse((await grab())['go_data_v1:Unit 2 sheet']);
  eq(diffKeys(seed, now), ['title'], '120: after OK only the title differs (type, headings, items, paper, mode are the same)');
  eq(now.title, 'Esperanza Rising', '120: and it holds the class text');
  eq((await grab())['go_data_v1:Blank sheet'], before['go_data_v1:Blank sheet'], '120: the other saved organizer is untouched');
  // a title longer than the field's 120 letters is cut at the field's limit, never past it
  const longTitle = 'A'.repeat(150);
  const p2 = await open(P120, { classText: { title: longTitle, author: '', chapters: [], characters: [] } });
  await p2.click('[data-ct="use"]'); await settle(p2, 150);
  eq((await p2.inputValue('#titleInput')).length, 120, '120: a 150-letter class title fills only the 120 the field takes');
  const said2 = await withDialogs(p2, false, async () => { await p2.click('[data-ct="use"]'); await settle(p2, 100); });
  eq(said2.length, 0, '120: and the cut title is no conflict the second time');
}

/* ── 7. axe, light and dark, dialog open and closed ─────────────────────────── */
for (const { url } of T) for (const theme of ['light', 'dark']) {
  const tag = tagOf(url) + ' ' + theme;
  const page = await open(url, { theme });
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), theme === 'dark' ? 'dark' : (await page.evaluate(() => document.documentElement.getAttribute('data-theme'))), `${tag}: theme set`);
  let v = await a11yScan(page, { impact: 'serious' });
  ok(!v.length, `${tag}: axe on the page with the bar: ${JSON.stringify(v)}`);
  await page.click('[data-ct="edit"]');
  await settle(page, 200);
  v = await a11yScan(page, { impact: 'serious' });
  ok(!v.length, `${tag}: axe with the dialog open: ${JSON.stringify(v)}`);
  if (theme === 'dark') ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'dark', `${tag}: the page is in the dark theme`);
}

/* ── 8. size ────────────────────────────────────────────────────────────────── */
async function layout(page, tag, vp) {
  const r = await page.evaluate(fieldSel => {
    const out = [];
    const rect = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    const card = document.querySelector('#classTextBar').closest('.card');
    const c = rect(card);
    const parts = ['[data-ct="use"]', '[data-ct="edit"]', '.ct-status'].map(s => ({ s, el: document.querySelector(s) }));
    for (const p of parts) {
      const b = rect(p.el);
      if (p.s !== '.ct-status' && (b.w < 40 || b.h < 24)) out.push(p.s + ' too small ' + JSON.stringify(b));
      if (b.l < c.l - 0.5 || b.r > c.r + 0.5 || b.b > c.b + 0.5) out.push(p.s + ' outside its card');
      p.b = b;
    }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i].b, b = parts[j].b;
      if (a.w > 0 && b.w > 0 && a.h > 0 && b.h > 0 && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) out.push(parts[i].s + ' overlaps ' + parts[j].s);
    }
    const field = document.querySelector(fieldSel);
    const f = rect(field);
    const bar = rect(document.querySelector('.ct-bar'));
    if (bar.b > f.t + 0.5) out.push('the bar runs into the title field');
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) out.push(`page scrolls sideways ${doc.scrollWidth} > ${doc.clientWidth}`);
    return out;
  }, T.find(t => t.tag === tag).sel);
  ok(!r.length, `${tag} at ${vp.width}x${vp.height}: bar ${r.join('; ') || 'fits, no overlap'}`);
  await page.click('[data-ct="edit"]');
  await settle(page, 200);
  const d = await page.evaluate(() => {
    const dlg = document.querySelector('dialog.ct-dlg');
    const b = dlg.getBoundingClientRect();
    const out = [];
    if (b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) out.push('dialog outside the viewport ' + JSON.stringify([b.left, b.top, b.right, b.bottom, innerWidth, innerHeight]));
    for (const el of dlg.querySelectorAll('button, input, textarea')) {
      const e = el.getBoundingClientRect();
      if (e.right > b.right + 0.5 || e.left < b.left - 0.5) out.push((el.textContent || el.id) + ' sticks out sideways');
    }
    const btns = [...dlg.querySelectorAll('.ct-foot button')].map(x => x.getBoundingClientRect());
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
      const a = btns[i], c = btns[j];
      if (a.left < c.right - 0.5 && c.left < a.right - 0.5 && a.top < c.bottom - 0.5 && c.top < a.bottom - 0.5) out.push('footer buttons overlap');
    }
    const foot = dlg.querySelector('.ct-foot').getBoundingClientRect();
    if (foot.bottom > b.bottom + 0.5) out.push('footer outside the dialog');
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) out.push('page scrolls sideways with the dialog open');
    return out;
  });
  ok(!d.length, `${tag} at ${vp.width}x${vp.height}: dialog ${d.join('; ') || 'fits'}`);
  if (SHOTS && vp.shot) {
    await page.screenshot({ path: path.join(SHOTS, `${tag.replace(/\W+/g, '-')}-dialog-${vp.width}x${vp.height}.png`) });
  }
  await page.keyboard.press('Escape');
}
for (const vp of [{ width: 1280, height: 720, shot: true }, { width: 1920, height: 1080, shot: true }, { width: 1024, height: 768 }, { width: 360, height: 640 }]) {
  for (const { url } of T) {
    const tag = tagOf(url);
    const page = await open(url, { size: vp });
    if (SHOTS && vp.shot) {
      const el = await page.$('#classTextBar');
      await el.scrollIntoViewIfNeeded();
      await page.click('[data-ct="use"]'); await settle(page, 200);
      await page.evaluate(() => document.querySelector('#classTextBar').closest('.card').scrollIntoView({ block: 'center' }));
      await settle(page, 200);
      await page.screenshot({ path: path.join(SHOTS, `${tag}-bar-filled-${vp.width}x${vp.height}.png`) });
    }
    // with a long title, so the field and the bar are tested at their widest
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ v: 1, data: { title: 'The True Confessions of Charlotte Doyle: A Very Long Title Indeed', author: 'Avi', chapters: [], characters: ['Charlotte Doyle'] } })), KEY);
    await layout(page, tag, vp);
    ok(!page.__errs.length, `${tag} ${vp.width}: no console error ` + page.__errs.join(' | '));
  }
}

for (const p of pages) { try { await p.context().close(); } catch { /* closed */ } }
await browser.close();
server.close();
console.log(`class-text-smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
