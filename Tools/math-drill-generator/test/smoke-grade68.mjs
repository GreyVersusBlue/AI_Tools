// smoke-grade68.mjs — the seven grades 6-8 templates (M03, 2026-12-04) on the
// page: Two-Step Equations, Distributive Property, Evaluating Expressions,
// Integer Division, Scientific Notation, Unit Rate & Proportions, Square Roots.
//
//   node Tools/math-drill-generator/test/smoke-grade68.mjs
//
// drill-grade68.test.mjs proves the generator over 5,000 sheets per type. This
// proves the sheet that reaches the page: each template is in the picker, its
// worksheet and key read correctly (the key is worked out again from the
// printed problem by _grade68-oracle.mjs), versions and the same-sheet key
// carry the same problems, the three self-check formats render, scientific
// notation hides the range boxes the others show, and nothing logs an error.
//
// Port 8890. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { checkLine } from './_grade68-oracle.mjs';

const PORT = 8890;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/026-math-drill-generator.html';
const SETTING_KEY = 'gvb-math-drill:settings';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const group = name => console.log(`\n${name}`);

const TYPES = [
  ['twostep', 'Two-Step Equations', true],
  ['distribute', 'Distributive Property', true],
  ['evaluate', 'Evaluating Expressions', true],
  ['intdiv', 'Integer Division', true],
  ['scinot', 'Scientific Notation', false],
  ['unitrate', 'Unit Rate & Proportions', true],
  ['sqrt', 'Square Roots', true]
];

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
const consoleProblems = [];
page.on('pageerror', e => consoleProblems.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') consoleProblems.push('console ' + m.text()); });

await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
await page.evaluate(k => { localStorage.clear(); localStorage.removeItem(k); }, SETTING_KEY);
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);

/* textContent keeps the generator's two-space separators; only the number goes. */
const strip = t => t.trim().replace(/^\d+\.\s*/, '');
const readView = () => page.evaluate(() => ({
  problems: Array.from(document.querySelectorAll('#previewArea .problems .p')).map(e => e.textContent),
  answers: Array.from(document.querySelectorAll('#previewArea .answers .a')).map(e => e.textContent),
  stacked: document.querySelectorAll('#previewArea .vert-table, #previewArea .vert-div').length
}));
async function sheet() {
  await page.click('#viewWorksheetBtn'); await settle(page, 150);
  const w = await readView();
  await page.click('#viewAnswersBtn'); await settle(page, 150);
  const k = await readView();
  await page.click('#viewWorksheetBtn'); await settle(page, 100);
  return { problems: w.problems.map(strip), answers: k.answers.map(strip), stacked: w.stacked };
}
async function choose(key) { await page.selectOption('#templateKey', key); await settle(page, 300); }

/* ── 1. the picker ─────────────────────────────────────────────────────────── */
group('Picker');
{
  const opts = await page.evaluate(() => Array.from(document.querySelectorAll('#templateKey option')).map(o => [o.value, o.textContent]));
  for (const [k, label] of TYPES) eq((opts.find(o => o[0] === k) || [])[1], label, `"${label}" is offered`);
  const at = opts.findIndex(o => o[0] === 'equations');
  eq(opts.slice(at + 1, at + 8).map(o => o[0]).join(','), TYPES.map(t => t[0]).join(','), 'they follow One-Step Equations');
}

/* ── 2. each one: worksheet, key, ranges, stacked format ──────────────────── */
group('Worksheet and key');
for (const [k, label, ranges] of TYPES) {
  await choose(k);
  const vis = await page.evaluate(() => [getComputedStyle(document.getElementById('rangeBlock')).display !== 'none', !document.getElementById('rangeNote').hidden,
    ['fracOptions', 'expOptions', 'eqOptions'].some(id => getComputedStyle(document.getElementById(id)).display !== 'none')]);
  eq(JSON.stringify(vis), JSON.stringify([ranges, !ranges, false]), `${label}: range boxes ${ranges ? 'shown' : 'hidden, with the note'}, no type options`);
  const s = await sheet();
  eq(s.problems.length, 30, `${label}: 30 problems`);
  eq(s.answers.length, 30, `${label}: 30 answers`);
  const bad = s.problems.map((p, i) => [p, s.answers[i], checkLine(k, p, s.answers[i])]).filter(r => r[2]);
  ok(bad.length === 0, `${label}: every printed key is right for its printed problem` + (bad.length ? ' — ' + JSON.stringify(bad.slice(0, 2)) : ''));
  eq(s.stacked, 0, `${label}: nothing stacked in a column`);
}
await page.selectOption('#format', 'vertical'); await settle(page, 300);
for (const [k, label] of TYPES) {
  await choose(k);
  const s = await sheet();
  eq(s.stacked, 0, `${label}: written across in vertical format too`);
  ok(s.problems.every((p, i) => !checkLine(k, p, s.answers[i])), `${label}: and still reads correctly`);
}
await page.selectOption('#format', 'horizontal'); await settle(page, 300);

/* ── 3. versions and the same-sheet key ───────────────────────────────────── */
group('Versions and same-sheet key');
await choose('twostep');
await page.fill('#versionCount', '2'); await page.dispatchEvent('#versionCount', 'change'); await settle(page, 300);
{
  const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('#versionTabs button')).map(b => b.textContent.trim()));
  ok(tabs.length === 2, 'two versions give two tabs: ' + JSON.stringify(tabs));
  const a = await sheet();
  await page.click('#versionTabs button:nth-child(2)'); await settle(page, 250);
  const b = await sheet();
  ok(b.problems.length === 30 && b.problems.every((p, i) => !checkLine('twostep', p, b.answers[i])), 'version B: 30 problems, every key right');
  ok(a.problems.join('|') !== b.problems.join('|'), 'version B is a different sheet');
}
await page.fill('#versionCount', '1'); await page.dispatchEvent('#versionCount', 'change'); await settle(page, 300);
await page.setChecked('#sameSheetKey', true); await settle(page, 300);
for (const [k, label] of TYPES) {
  await choose(k);
  const r = await page.evaluate(() => ({
    problems: Array.from(document.querySelectorAll('#previewArea .problems .p')).map(e => e.textContent),
    ssk: Array.from(document.querySelectorAll('#previewArea .same-sheet-key .ssk-grid > span')).map(e => e.textContent)
  }));
  eq(r.ssk.length, r.problems.length, `${label}: the same-sheet key has a line per problem`);
  ok(r.ssk.length > 0 && r.problems.every((p, i) => !checkLine(k, strip(p), strip(r.ssk[i]))), `${label}: and each line is the right answer`);
}
await page.setChecked('#sameSheetKey', false); await settle(page, 300);

/* ── 4. the three self-check formats ──────────────────────────────────────── */
group('Self-check formats');
for (const [k, label] of TYPES) {
  await choose(k);
  for (const mode of ['riddle', 'colorByAnswer', 'maze']) {
    await page.selectOption('#selfCheck', mode); await settle(page, 300);
    const w = await page.evaluate(() => document.getElementById('previewArea').textContent);
    await page.click('#viewAnswersBtn'); await settle(page, 200);
    const key = await page.evaluate(() => ({
      text: document.getElementById('previewArea').textContent,
      riddle: !!document.querySelector('#previewArea .riddle-solved'),
      cba: document.querySelectorAll('#previewArea .cba-cell-filled').length,
      maze: document.querySelectorAll('#previewArea .maze-choice-correct').length
    }));
    await page.click('#viewWorksheetBtn'); await settle(page, 150);
    ok(!/undefined|NaN/.test(w + key.text), `${label} / ${mode}: no undefined or NaN`);
    ok(mode === 'riddle' ? key.riddle : mode === 'colorByAnswer' ? key.cba > 0 : key.maze > 0, `${label} / ${mode}: the key is filled in`);
  }
  await page.selectOption('#selfCheck', 'none'); await settle(page, 200);
}

/* ── 5. printing carries the sheet ────────────────────────────────────────── */
group('Print');
await choose('scinot');
{
  const before = (await sheet()).problems;
  await page.evaluate(() => { window.print = function () {}; });
  await page.click('#printBtn'); await settle(page, 300);
  const printed = await page.evaluate(() => Array.from(document.querySelectorAll('#printArea .problems .p')).map(e => e.textContent));
  eq(printed.map(strip).slice(0, 30).join('|'), before.join('|'), 'scientific notation: the printed sheet is the previewed one');
}

group('Console');
eq(consoleProblems.length, 0, 'no page or console errors: ' + JSON.stringify(consoleProblems));
eq(page.__blocked.length, 0, 'nothing tried to leave the site');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
