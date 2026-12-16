// smoke-partials.mjs — 052's partial cognates and the WG16 starter lists, on the page.
//
//   node Tools/cognates-false-friends-builder/test/smoke-partials.mjs        (port 10137)
//
// The lists themselves are starters.test.mjs's and the worksheet arithmetic worksheets-logic's
// (both pure Node). This is the page: a fresh browser opens on the 80-entry Spanish list with a
// third card for partial cognates, every language loads 50/20/10, a partial is edited, added,
// moved, deleted and bulk-pasted and saved, the reference sheet prints a third table only when
// there are partials, the trap sheet gets its "Partly" box, a share link made before WG16 opens
// as exactly the list it was (no `partials` field appears), a new link carries the partials,
// every text of the partial card stays inside its box at 1024x768, 1280x720 and 1920x1080, the
// page does not scroll sideways at 360 px, axe, and nothing leaves the site.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only config to check the other font.
// Nothing here has been printed on paper. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10137;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/052-cognates-false-friends-builder.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Cognates & False Friends — partial cognates and starter lists');

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
await page.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
page.on('dialog', (d) => d.accept());
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);

const counts = () => page.evaluate(() => ['#cognatesWrap', '#falseFriendsWrap', '#partialsWrap'].map(s => document.querySelectorAll(s + ' .row3').length));
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('cffb_list_v1') || 'null'));
const area = () => page.evaluate(() => document.getElementById('printArea').innerText);

// ---- a fresh browser: the Spanish starter, 50 / 20 / 10
eq(await counts(), [50, 20, 10], 'a fresh page opens on the Spanish list: 50 cognates, 20 false friends, 10 partials');
eq(await page.inputValue('#langName'), 'Spanish', 'and names the language');
eq(await page.evaluate(() => [...document.querySelectorAll('#cognatesWrap input[data-field="target"]')].slice(0, 6).map(i => i.value)), ['actor', 'hospital', 'animal', 'color', 'familia', 'música'], 'the old examples come first');
for (const [key, lang] of [['french', 'French'], ['german', 'German'], ['italian', 'Italian'], ['portuguese', 'Portuguese'], ['spanish', 'Spanish']]) {
  await page.selectOption('#templateSelect', key);
  await page.click('#loadTemplateBtn');
  await settle(page, 100);
  eq(await counts(), [50, 20, 10], lang + ' loads 50 / 20 / 10');
  eq(await page.inputValue('#langName'), lang, lang + ' names itself');
  const s = await stored();
  eq([s.cognates.length, s.falseFriends.length, s.partials.length], [50, 20, 10], lang + ' is saved with its partials');
}
eq(await page.evaluate(() => document.querySelector('#partialsWrap input').getAttribute('aria-label')), 'Partial cognate 1: word', 'a partial’s inputs are labelled');
eq(await page.evaluate(() => [...document.querySelectorAll('#partialsWrap .row3')][0].querySelector('[data-move-partial-up]').disabled), true, 'the first partial cannot move up');

// ---- edit, add, move, delete, bulk paste
await page.evaluate(() => { const i = document.querySelector('#partialsWrap input[data-pfield="note"]'); i.value = 'Also means "zzz."'; i.dispatchEvent(new Event('input', { bubbles: true })); });
eq((await stored()).partials[0].note, 'Also means "zzz."', 'an edit to a partial is saved');
await page.click('#addPartialBtn');
eq((await counts())[2], 11, 'Add partial cognate adds a row');
await page.click('#partialsWrap .row3:nth-child(11) [data-del-partial]');
eq((await counts())[2], 10, 'and × deletes it');
const first = (await stored()).partials[0].target;
await page.click('#partialsWrap .row3:nth-child(1) [data-move-partial-down]');
eq((await stored()).partials[1].target, first, 'the down arrow moves a partial');
await page.fill('#bulkInput', 'qwerty | keyboard | Also means "typewriter." | partial\nasdf | asdf');
await page.click('#bulkImportBtn');
eq(await counts(), [51, 20, 11], 'a bulk line ending in "partial" adds a partial cognate');
ok(/and 1 partial cognate\./.test(await page.textContent('#bulkNote')), 'and the note counts it: ' + await page.textContent('#bulkNote'));
eq((await stored()).partials[10], { id: (await stored()).partials[10].id, target: 'qwerty', english: 'keyboard', note: 'Also means "typewriter."' }, 'with its three fields');

// ---- reference sheet: a third table only when there are partials
await page.click('#printBtn');
let a = await area();
ok(/Partial Cognates/.test(a) && /Shares the Meaning/.test(a) && /qwerty/.test(a), 'the reference sheet has a Partial Cognates table');
eq(await page.evaluate(() => document.querySelectorAll('#printArea table.ref-table').length), 3, 'three tables');

// ---- the trap sheet's Partly box
await page.selectOption('#wsKind', 'trap');
await page.click('#wsPrintBtn');
a = await area();
eq(await page.evaluate(() => [...document.querySelectorAll('#printArea table.ws-trap thead th')].map(t => t.textContent)), ['#', 'Spanish', 'Looks like', 'True cognate', 'Partly', 'False friend (trap)', 'What else it means, or what it really means'], 'the trap sheet has a Partly column');
eq(await page.evaluate(() => document.querySelectorAll('#printArea td.ws-tick').length), 82 * 3, 'three boxes a row');
await page.click('#wsKeyBtn');
eq((await area()).match(/Partly — /g).length, 11, 'the key answers Partly for each partial');

// ---- an old share link opens unchanged, and saves no partials field
const OLD = { lang: 'Portuguese', cognates: [{ id: 'c1', target: 'animal', english: 'animal' }],
  falseFriends: [{ id: 'f1', target: 'puxar', looksLike: 'push', actual: 'Actually means "to pull".' }] };
const oldUrl = await page.evaluate(o => StateLink.buildShareUrl('cognates', o, { base: location.href.split('?')[0] }), OLD);
await page.goto(oldUrl, { waitUntil: 'networkidle' });
await settle(page, 300);
eq(await counts(), [1, 1, 0], 'an old link’s list replaces this one, with no partial rows');
let s = await stored();
eq(Object.keys(s), ['lang', 'cognates', 'falseFriends'], 'and is saved in the old shape, no partials field');
eq([s.lang, s.cognates[0].target, s.falseFriends[0].actual], ['Portuguese', 'animal', 'Actually means "to pull".'], 'word for word');
await page.click('#printBtn');
eq(await page.evaluate(() => document.querySelectorAll('#printArea table.ref-table').length), 2, 'an old list prints the two tables it always did');
await page.selectOption('#wsKind', 'trap');
await page.click('#wsPrintBtn');
eq(await page.evaluate(() => document.querySelectorAll('#printArea table.ws-trap thead th').length), 6, 'and its trap sheet has no Partly column');
ok(!/Partly|partial/i.test(await area()), 'or any mention of partials');
await page.evaluate(() => { const i = document.querySelector('#cognatesWrap input'); i.value = 'animales'; i.dispatchEvent(new Event('input', { bubbles: true })); });
eq(Object.keys(await stored()), ['lang', 'cognates', 'falseFriends'], 'editing an old list does not add the field either');

// ---- a new link carries the partials
const NEW = Object.assign({}, OLD, { partials: [{ id: 'p1', target: 'banco', english: 'bank', note: 'Also means "bench."' }] });
const newUrl = await page.evaluate(o => StateLink.buildShareUrl('cognates', o, { base: location.href.split('?')[0] }), NEW);
await page.goto(newUrl, { waitUntil: 'networkidle' });
await settle(page, 300);
eq(await counts(), [1, 1, 1], 'a link with a partial opens with it');
s = await stored();
eq([s.partials.length, s.partials[0].target, s.partials[0].note], [1, 'banco', 'Also means "bench."'], 'and saves it');
ok(/3 entries/.test(await page.textContent('#shareNote')), 'the arrival note counts the partial: ' + await page.textContent('#shareNote'));
const hostile = { lang: 'x', cognates: [], falseFriends: [], partials: [{ target: '<img src=x onerror=alert(1)>', english: 5, note: null }, 'junk'] };
const hostileUrl = await page.evaluate(o => StateLink.buildShareUrl('cognates', o, { base: location.href.split('?')[0] }), hostile);
await page.goto(hostileUrl, { waitUntil: 'networkidle' });
await settle(page, 300);
eq(await page.evaluate(() => [...document.querySelectorAll('#partialsWrap input')].map(i => i.value)), ['<img src=x onerror=alert(1)>', '5', '', '', '', ''], 'a hand-made link’s partials become text, every field a string');
eq(await page.evaluate(() => document.querySelectorAll('#partialsWrap img').length), 0, 'and no markup');
await page.click('#printBtn');
eq(await page.evaluate(() => document.querySelectorAll('#printArea img').length), 0, 'nor on the reference sheet');

// ---- every text in the partial card stays inside its box, at three projector sizes
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await page.selectOption('#templateSelect', 'french');
await page.click('#loadTemplateBtn');
const fit = () => page.evaluate(() => {
  const bad = [];
  const card = document.getElementById('partialsWrap').closest('.card');
  const cr = card.getBoundingClientRect();
  card.querySelectorAll('h2, input, button').forEach(e => {
    const r = e.getBoundingClientRect();
    if (r.left < cr.left - 0.5 || r.right > cr.right + 0.5) bad.push('outside card: ' + (e.value || e.textContent));
    if (e.tagName === 'H2' && e.scrollWidth > e.clientWidth + 1) bad.push('h2 clipped');
    if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) bad.push('button text clipped: ' + e.textContent);
  });
  card.querySelectorAll('.row3').forEach(row => {
    const kids = [...row.children].map(k => k.getBoundingClientRect());
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const p = kids[i], q = kids[j];
      if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) bad.push('overlap in ' + row.dataset.id);
    }
  });
  return { bad, rows: card.querySelectorAll('.row3').length };
});
for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 150);
  const f = await fit();
  eq(f.rows, 10, `${w}x${h}: all ten partials are drawn`);
  eq(f.bad, [], `${w}x${h}: every text in the partial card is inside its box, nothing overlaps`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${w}x${h}: no sideways scroll`);
}

// ---- the reference sheet's partial table fits the paper width (print media, 8.5in less margins)
await page.click('#printBtn');
await page.emulateMedia({ media: 'print' });
await page.setViewportSize({ width: 720, height: 1000 });
await settle(page, 150);
eq(await page.evaluate(() => [...document.querySelectorAll('#printArea table.ref-table')].filter(t => t.scrollWidth > t.parentElement.clientWidth + 1).length), 0, 'printed tables are no wider than the sheet');
await page.emulateMedia({ media: 'screen' });

// ---- 360 px
await page.setViewportSize({ width: 360, height: 800 });
await settle(page, 200);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: the page does not scroll sideways (' + await page.evaluate(() => document.documentElement.scrollWidth) + ')');
eq((await fit()).bad, [], '360 px: the partial card’s texts stay inside it');

await page.setViewportSize({ width: 1280, height: 720 });
const viol = await a11yScan(page);
eq(viol.length, 0, 'axe: no serious or critical violation: ' + JSON.stringify(viol.map(v => v.id)));
eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
eq(page.__blocked.length, 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked.slice(0, 3)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
