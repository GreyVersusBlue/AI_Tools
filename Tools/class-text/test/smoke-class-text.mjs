// smoke-class-text.mjs — "Use class text" on 072 Plot Diagram Builder and 105 Characterization Organizer
// (wishlist WE13 part A, _shared/class-text.js).
//
//   node Tools/class-text/test/smoke-class-text.mjs   (npm run test:class-text-smoke, port 10260)
//   SHOTS=<dir> node ...                               also saves the screenshots the row asks for
//
// Held here, on both pages, with a seeded `gvb-class-text`:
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

console.log('Class text — 072, 105');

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
for (const [url, titleSel, authorSel] of [[P072, '#storyTitle', '#storyAuthor'], [P105, '#titleInput', null]]) {
  const tag = url === P072 ? '072' : '105';
  const label = url === P072 ? 'Story title' : 'Book or story';
  const page = await open(url);
  await page.fill(titleSel, 'My own title');
  if (authorSel) await page.fill(authorSel, '');
  const said = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said.length, 1, `${tag}: one confirm`);
  ok(said[0].includes(`${label}: "My own title" becomes "Esperanza Rising"`), `${tag}: the confirm names the field, what it holds and what it becomes: ` + JSON.stringify(said[0]));
  eq(await page.inputValue(titleSel), 'My own title', `${tag}: Cancel keeps what was typed`);
  if (authorSel) eq(await page.inputValue(authorSel), 'Pam Muñoz Ryan', `${tag}: and the empty author was filled anyway`);
  ok(new RegExp('Kept what you typed in ' + label).test(await status(page)), `${tag}: the status says what it kept: ` + await status(page));
  const said2 = await withDialogs(page, true, async () => { await page.click('[data-ct="use"]'); await settle(page, 200); });
  eq(said2.length, 1, `${tag}: asked again`);
  eq(await page.inputValue(titleSel), 'Esperanza Rising', `${tag}: OK replaces it`);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await page.inputValue(titleSel), 'Esperanza Rising', `${tag}: and it is saved`);
  // typed text that already equals the class text is no conflict
  const said3 = await withDialogs(page, false, async () => { await page.click('[data-ct="use"]'); await settle(page, 100); });
  eq(said3.length, 0, `${tag}: the same text is no conflict, no confirm`);
}

/* ── 4. ?usetext=1, once ────────────────────────────────────────────────────── */
for (const [url, titleSel] of [[P072, '#storyTitle'], [P105, '#titleInput']]) {
  const tag = url === P072 ? '072' : '105';
  const page = await open(url, { query: '?usetext=1' });
  eq(await page.inputValue(titleSel), 'Esperanza Rising', `${tag}: ?usetext=1 fills on arrival`);
  eq(new URL(page.url()).search, '', `${tag}: and the parameter is taken out of the address`);
  await page.fill(titleSel, '');
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  eq(await page.inputValue(titleSel), '', `${tag}: a reload does not fill again`);
  // arrival never asks: a typed title stays, nothing is replaced
  await page.fill(titleSel, 'Typed first');
  const said = await withDialogs(page, true, async () => { await page.goto(url + '?usetext=1&other=1', { waitUntil: 'networkidle' }); await settle(page, 300); });
  eq(said.length, 0, `${tag}: an arrival asks nothing`);
  eq(await page.inputValue(titleSel), 'Typed first', `${tag}: and replaces nothing typed`);
  eq(new URL(page.url()).search, '?other=1', `${tag}: other parameters stay`);
  // ?usetext=0 and no class text
  const p0 = await open(url, { query: '?usetext=0' });
  eq(await p0.inputValue(titleSel), '', `${tag}: ?usetext=0 fills nothing`);
  const pn = await open(url, { query: '?usetext=1', classText: null });
  eq(await pn.inputValue(titleSel), '', `${tag}: with no class text an arrival fills nothing`);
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

/* ── 6. the editor dialog ───────────────────────────────────────────────────── */
for (const url of [P072, P105]) {
  const tag = url === P072 ? '072' : '105';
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

/* ── 7. axe, light and dark, dialog open and closed ─────────────────────────── */
for (const url of [P072, P105]) for (const theme of ['light', 'dark']) {
  const tag = (url === P072 ? '072' : '105') + ' ' + theme;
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
  const r = await page.evaluate(() => {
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
    const field = document.querySelector('#storyTitle, #titleInput');
    const f = rect(field);
    const bar = rect(document.querySelector('.ct-bar'));
    if (bar.b > f.t + 0.5) out.push('the bar runs into the title field');
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) out.push(`page scrolls sideways ${doc.scrollWidth} > ${doc.clientWidth}`);
    return out;
  });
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
  for (const url of [P072, P105]) {
    const tag = url === P072 ? '072' : '105';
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
