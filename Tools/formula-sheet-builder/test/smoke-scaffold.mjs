// smoke-scaffold.mjs — 041's worked examples and Part-blank / Blank sheet styles (M02).
//
//   node Tools/formula-sheet-builder/test/smoke-scaffold.mjs
//
// What is pinned, each a place this goes wrong without anyone seeing it:
//
//   - Loading a shipped template puts a worked example under every formula, and the
//     formula library's "+ Add" brings it too.
//   - Part-blank prints "A = ____" (the left side, then a line), and the blank alone for a
//     formula with no left side ("middle value"); Blank prints no formula text at all,
//     and neither prints the variables or the example, which give the formula away.
//   - Full is the sheet as it printed before M02, byte for byte: the preview and the print
//     markup are hashed against values taken from the page before the change, for full,
//     half and card sizes (the fit scale is masked, since it depends on the fonts).
//   - A sheet saved before M02 has no `scaffold` and opens as Full, and choosing Full
//     writes no `scaffold` back; a share link carries the style both ways, and an older
//     link (no field) opens as Full.
//   - "Print the filled-in sheet on the next page" prints two pages, the second the Full
//     sheet; without it a scaffolded sheet is one page (Chromium's PDF, counted).
//
// Exits 1 on any failure.

import { createHash } from 'node:crypto';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8893;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/041-formula-sheet-builder.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// A sheet as a teacher saved it before M02: no `scaffold`, an example and a variable on
// one formula, notation on another, and a note with markup characters in it.
const FIXTURE = {
  name: 'Fixture', title: 'Unit 4 Formulas', columns: 2, pageSize: 'full', allowedOnly: false, assessment: '',
  items: [
    { name: 'Rectangle — Area', expression: 'A = l × w', note: 'length × width', image: '', workedExample: 'l = 8, w = 5 → A = 40', allowed: true, variables: [{ symbol: 'l', meaning: 'length' }] },
    { name: 'Sphere — Volume', expression: 'V = \\frac{4}{3} \\pi r^3', note: '', image: '', workedExample: '', allowed: true, variables: [] },
    { name: 'Median', expression: 'middle value', note: 'of data sorted <least>', image: '', workedExample: '', allowed: true, variables: [] }
  ]
};
// sha256 of #previewArea and #printArea's innerHTML for FIXTURE, with --fs-scale masked,
// read off the page at main 049ef115 (v673), before M02 touched it.
const BEFORE = {
  full: { preview: 'bebfe674eabd22d19edb88708340cf171bfd31154130cf410c1657016676b364', print: 'bebfe674eabd22d19edb88708340cf171bfd31154130cf410c1657016676b364' },
  half: { preview: 'c6211626f21106b0c82a64e8d4c4d03bc24bdf7bdca3e88cbe05b5983901f37e', print: '9b29bcdfe21ca66ce005336360b57507785c667fe861f366824fddeff8e57624' },
  card: { preview: '178cf23d0f6605916206a0de83604daa455d201441ad0550969301ed119baffe', print: 'ade911e077491bb633c63c15eb27e51987447e9f449a374fd3c4f6c3527ac988' }
};
const hash = s => createHash('sha256').update(s.replace(/--fs-scale:[\d.]+;/g, '--fs-scale:S;')).digest('hex');

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1500, height: 1050 });

console.log('Formula Sheet Builder — worked examples and sheet styles (M02)');

async function seed(sheet) {
  await page.goto(BASE + '/index.html');
  await page.evaluate(s => {
    localStorage.clear();
    localStorage.setItem('gvb-formula-sheet:list', JSON.stringify([s.name]));
    localStorage.setItem('gvb-formula-sheet:data:' + s.name, JSON.stringify(s));
    localStorage.setItem('gvb-formula-sheet:current', s.name);
  }, sheet);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 400);
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
}
const stored = name => page.evaluate(n => JSON.parse(localStorage.getItem('gvb-formula-sheet:data:' + n)), name);
const printNow = async () => { await page.click('#printBtn'); await settle(page, 300); };
const pdfPages = async () => {
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  return (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
};

/* ── 1. Full is what it was, byte for byte ─────────────────────────────── */
for (const size of ['full', 'half', 'card']) {
  await seed({ ...FIXTURE, pageSize: size });
  eq(await page.inputValue('#sheetStyle'), 'full', `${size}: a sheet saved before M02 opens as Full`);
  eq(hash(await page.$eval('#previewArea', e => e.innerHTML)), BEFORE[size].preview, `${size}: the Full preview is the old markup`);
  await printNow();
  eq(hash(await page.$eval('#printArea', e => e.innerHTML)), BEFORE[size].print, `${size}: the Full print is the old markup`);
  ok(!('scaffold' in await stored('Fixture')), `${size}: and nothing was written to the stored sheet for it`);
}
ok(!(await page.isVisible('#withFilledRow')), 'the follow-on page option stays out of the way on a Full sheet');

/* ── 2. Part-blank ─────────────────────────────────────────────────────── */
await seed(FIXTURE);
await page.selectOption('#sheetStyle', 'part');
await settle(page, 300);
eq((await stored('Fixture')).scaffold, 'part', 'choosing Part-blank stores the style');
const parts = await page.$$eval('#previewArea .formula', els => els.map(f => ({
  name: f.querySelector('.fname').textContent,
  part: f.querySelector('.fpart') ? f.querySelector('.fpart').textContent.trim() : null,
  blanks: f.querySelectorAll('.fblank').length,
  hasExpr: !!f.querySelector('.fexpr:not(.fpart)'),
  extras: f.querySelectorAll('.fvars, .fexample').length,
  note: f.querySelector('.fnote') ? f.querySelector('.fnote').textContent : ''
})));
eq(parts.length, 3, 'Part-blank prints every formula');
eq(parts[0].part, 'A =', 'Rectangle — Area prints "A =" and a line');
eq(parts[1].part, 'V =', 'the sphere prints its left side, drawn ("V =")');
eq(parts[2].part, null, '"middle value" has no left side…');
eq(parts[2].blanks, 1, '…so it prints the blank alone');
ok(parts.every(p => p.blanks === 1 && !p.hasExpr), 'one line each, and no formula written out');
ok(parts.every(p => p.extras === 0), 'no variables and no worked example (they give the formula away)');
eq(parts[0].note, 'length × width', 'the note stays');
eq(await page.$eval('#previewArea .sheet-fill', e => e.textContent), 'Fill in the formulas', 'the heading note is under the title');
ok(!(await page.textContent('#previewArea')).includes('l × w'), 'the right side is nowhere on the sheet');
ok(await page.isVisible('#withFilledRow'), 'the follow-on page option appears');

/* The line is drawn with min-height and is a real box on the page. */
const line = await page.$eval('#previewArea .fblank', e => { const cs = getComputedStyle(e); return { h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, overflow: cs.overflow, border: cs.borderBottomStyle }; });
ok(line.h >= 15 && line.w >= 60, `the blank is a line to write on (${Math.round(line.w)}×${Math.round(line.h)} px)`);
eq(line.border, 'solid', 'ruled');
ok(line.overflow !== 'hidden', 'and nothing is clipped');

/* ── 3. Blank ──────────────────────────────────────────────────────────── */
await page.selectOption('#sheetStyle', 'blank');
await settle(page, 300);
const blankText = await page.textContent('#previewArea .formulas');
eq(await page.$$eval('#previewArea .fexpr', e => e.length), 0, 'Blank prints no expression');
ok(!/[=π]/.test(blankText) && !blankText.includes('l × w') && !blankText.includes('middle value'), `and no formula text at all (the note's own × stays): "${blankText}"`);
eq(await page.$$eval('#previewArea .fblank', e => e.length), 3, 'a line for every formula');
ok(blankText.includes('Rectangle — Area') && blankText.includes('length × width'), 'the names and notes are there');
await printNow();
eq(await page.$$eval('#printArea .fexpr', e => e.length), 0, 'the printed sheet is the Blank one too');
eq(await pdfPages(), 1, 'a Blank sheet prints on one page');

/* ── 4. the filled-in sheet on the next page ───────────────────────────── */
await page.check('#withFilledBox');
await settle(page, 200);
eq((await stored('Fixture')).withFilled, true, 'the follow-on choice is stored');
await printNow();
eq(await page.$$eval('#printArea > .sheet', e => e.length), 1, 'the Blank sheet comes first');
eq(await page.$$eval('#printArea > .key-break .sheet .fexpr', e => e.length), 3, 'and then the filled-in sheet, every formula written out');
eq(await page.$$eval('#printArea > .key-break .fexample', e => e.length), 1, 'with its example');
eq(await page.$$eval('#printArea > .key-break .sheet-fill', e => e.length), 0, 'and no "Fill in" heading');
eq(await pdfPages(), 2, 'two pages in Chromium\'s PDF');
await page.selectOption('#pageSize', 'half');
await settle(page, 300);
await printNow();
eq(await page.$$eval('#printArea .print-page-grid', e => e.length), 2, 'at half size: a grid of Blank copies, then a grid of filled-in ones');
eq(await pdfPages(), 2, 'still two pages');
await page.selectOption('#pageSize', 'full');
await settle(page, 300);

await page.selectOption('#sheetStyle', 'full');
await settle(page, 300);
const backToFull = await stored('Fixture');
ok(!('scaffold' in backToFull) && !('withFilled' in backToFull), 'choosing Full again writes neither field');
eq(hash(await page.$eval('#previewArea', e => e.innerHTML)), BEFORE.full.preview, 'and the preview is the old Full sheet again');

/* ── 5. share links ────────────────────────────────────────────────────── */
const link = (sheet) => page.evaluate(s => window.StateLink.buildShareUrl('sheet', s), sheet);
await page.goto(await link({ ...FIXTURE, name: 'Shared part', scaffold: 'part', withFilled: true }), { waitUntil: 'networkidle' });
await settle(page, 500);
eq(await page.inputValue('#sheetStyle'), 'part', 'a link carries the style');
const arrivedPart = await stored('Shared part');
eq(arrivedPart && arrivedPart.scaffold, 'part', 'and it is saved with the sheet');
eq(arrivedPart && arrivedPart.withFilled, true, 'with the follow-on choice');
await page.goto(await link({ ...FIXTURE, name: 'Old link' }), { waitUntil: 'networkidle' });
await settle(page, 500);
eq(await page.inputValue('#sheetStyle'), 'full', 'an older link (no style) opens as Full');
ok(!('scaffold' in (await stored('Old link'))), 'and stores no style');
await page.goto(await link({ ...FIXTURE, name: 'Junk link', scaffold: 'constructor', withFilled: 'yes' }), { waitUntil: 'networkidle' });
await settle(page, 500);
eq(await page.inputValue('#sheetStyle'), 'full', 'a style it does not know opens as Full');
const junk = await stored('Junk link');
ok(!('scaffold' in junk) && !('withFilled' in junk), 'and neither field is stored');

/* ── 6. worked examples from the library ───────────────────────────────── */
await seed({ ...FIXTURE, items: [] });
await page.selectOption('#templatePicker', 'geometry-area-perimeter');
await page.click('#loadTemplateBtn');
await settle(page, 500);
const geo = await page.$$eval('#previewArea .formula', els => els.map(f => !!f.querySelector('.fexample') && f.querySelector('.fexample').textContent));
eq(geo.length, 10, 'Geometry — Area & Perimeter loads its ten formulas');
ok(geo.every(Boolean), 'with a worked example under every one');
eq(geo[0], 'Example: l = 8, w = 5 → A = 8 × 5 = 40', 'Rectangle — Area\'s example');
for (const key of ['algebra-linear', 'probability', 'preset-middle']) {
  await page.evaluate(() => { window.confirm = () => true; });
  await page.selectOption('#templatePicker', key);
  await page.click('#loadTemplateBtn');
  await settle(page, 400);
  const n = await page.$$eval('#previewArea .formula', e => e.length);
  const withEx = await page.$$eval('#previewArea .formula .fexample', e => e.length);
  ok(n > 0 && withEx === n, `${key}: an example under every formula (${withEx} of ${n})`);
}
await page.click('#browsePickerBtn');
await settle(page, 300);
const before = await page.$$eval('#previewArea .formula', e => e.length);
await page.click('#pickerList [data-add-tmpl="algebra-quadratics"][data-add-idx="1"]');
await settle(page, 300);
await page.click('#closePickerBtn');
const added = await page.$$eval('#previewArea .formula', els => els[els.length - 1].querySelector('.fexample') && els[els.length - 1].querySelector('.fexample').textContent);
eq(await page.$$eval('#previewArea .formula', e => e.length), before + 1, '"+ Add" adds one formula');
eq(added, 'Example: x² − 5x + 6 = 0 → x = (5 ± √1) / 2 = 3 or 2', 'and brings its worked example');

/* ── 7. axe, on a Part-blank sheet with its option showing ─────────────── */
await page.selectOption('#sheetStyle', 'part');
await settle(page, 300);
const axe = await a11yScan(page);
eq(axe.length, 0, 'no serious or critical axe violation with Part-blank chosen' + (axe.length ? ': ' + axe.map(v => v.id).join(', ') : ''));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
