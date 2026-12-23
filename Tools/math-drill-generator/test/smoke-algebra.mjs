// smoke-algebra.mjs — the eight algebra templates (wishlist WM17, 2026-12-23) on the page:
// Combining Like Terms, Multi-Step Equations, One-Variable Inequalities, Multiplying Binomials,
// Factoring Trinomials, Exponent Rules (simplify), Function Notation f(x), Slope from Two Points.
//
//   node Tools/math-drill-generator/test/smoke-algebra.mjs
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node Tools/math-drill-generator/test/smoke-algebra.mjs
//
// drill-algebra.test.mjs proves the generator over 5,000 sheets per type. This proves the sheet that
// reaches the page: each template is in the picker; its worksheet and answer key read correctly (every
// key is worked out again from the printed problem by _algebra-oracle.mjs); the exponent-rules note
// "Assume x is not 0." prints once on the sheet and once on the key; the longer texts fit — at every
// column count the box allows, in the three print sizes, in vertical format, and in the answer key,
// nothing is clipped, nothing leaves the sheet and no two problems overlap; versions, the same-sheet
// key and the riddle, colour-by-answer and maze formats carry the same problems; the page does not
// scroll sideways at 360 px; printing carries the previewed sheet; and nothing logs an error.
//
// Port 11060. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { checkShown } from './_algebra-oracle.mjs';

const PORT = 11060;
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
  ['liketerms', 'Combining Like Terms', 2], ['multistep', 'Multi-Step Equations', 2], ['ineq', 'One-Variable Inequalities', 2],
  ['binomials', 'Multiplying Binomials', 3], ['factor', 'Factoring Trinomials', 3], ['exprules', 'Exponent Rules (simplify)', 3],
  ['fnotation', 'Function Notation f(x)', 2], ['slope2pt', 'Slope from Two Points', 3]
];
const NOTE = 'Assume x is not 0.';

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

const strip = t => t.replace(/\u00a0/g, ' ').trim().replace(/^\d+\.\s*/, '');
const readView = () => page.evaluate(() => ({
  problems: Array.from(document.querySelectorAll('#previewArea .problems .p')).map(e => e.textContent),
  answers: Array.from(document.querySelectorAll('#previewArea .answers .a')).map(e => e.textContent),
  notes: Array.from(document.querySelectorAll('#previewArea .sheet-note')).map(e => e.textContent),
  stacked: document.querySelectorAll('#previewArea .vert-table, #previewArea .vert-div').length
}));
async function sheet() {
  await page.click('#viewWorksheetBtn'); await settle(page, 150);
  const w = await readView();
  await page.click('#viewAnswersBtn'); await settle(page, 150);
  const k = await readView();
  await page.click('#viewWorksheetBtn'); await settle(page, 100);
  return { problems: w.problems.map(strip), answers: k.answers.map(strip), notes: w.notes, keyNotes: k.notes, stacked: w.stacked };
}
async function choose(key) { await page.selectOption('#templateKey', key); await settle(page, 300); }
async function setCols(n) { await page.fill('#columns', String(n)); await page.dispatchEvent('#columns', 'change'); await settle(page, 200); }

/* What leaves its box? Every element in `sel` inside the preview sheet: text wider than the element, an edge
   outside the sheet's content box, or a rectangle that overlaps another's. */
const fit = sel => page.evaluate(sel => {
  const sheetEl = document.querySelector('#previewArea .sheet');
  const sb = sheetEl.getBoundingClientRect();
  const els = Array.from(document.querySelectorAll('#previewArea ' + sel));
  const rects = els.map(e => e.getBoundingClientRect());
  const clipped = els.filter(e => e.scrollWidth > e.clientWidth + 1).length;
  const outside = rects.filter(b => b.right > sb.right + 0.5 || b.left < sb.left - 0.5).length;
  let overlap = 0;
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) overlap++;
  }
  // an expression, a point or a blank never breaks across lines; a piece never wider than its problem
  const pieces = Array.from(document.querySelectorAll('#previewArea .mdg-x, #previewArea .mdg-b'));
  const broken = pieces.filter(e => (() => { const t = Array.from(e.getClientRects()).map(r => r.top); return Math.max(...t) - Math.min(...t) > 4; })() || e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > (e.closest('.p') || e.parentElement).getBoundingClientRect().right + 0.5).length;
  return { n: els.length, clipped, outside, overlap, broken, sheetOver: sheetEl.scrollWidth > sheetEl.clientWidth + 1 };
}, sel);
const fitOk = (r, label) => ok(r.n > 0 && r.clipped === 0 && r.outside === 0 && r.overlap === 0 && r.broken === 0 && !r.sheetOver, `${label}: fits (${JSON.stringify(r)})`);

/* ── 1. the picker ─────────────────────────────────────────────────────────── */
group('Picker');
{
  const opts = await page.evaluate(() => Array.from(document.querySelectorAll('#templateKey option')).map(o => [o.value, o.textContent]));
  for (const [k, label] of TYPES) eq((opts.find(o => o[0] === k) || [])[1], label, `"${label}" is offered`);
  const at = opts.findIndex(o => o[0] === 'sqrt');
  eq(opts.slice(at + 1, at + 9).map(o => o[0]).join(','), TYPES.map(t => t[0]).join(','), 'they follow Square Roots');
  eq(opts[at + 9][0], 'mult2', 'the fact families follow them');
}

/* ── 2. each one: worksheet, key, note, boxes ─────────────────────────────── */
group('Worksheet and key');
for (const [k, label, cap] of TYPES) {
  await choose(k);
  const vis = await page.evaluate(() => ({
    range: getComputedStyle(document.getElementById('rangeBlock')).display !== 'none', rangeNote: !document.getElementById('rangeNote').hidden,
    opts: ['fracOptions', 'expOptions', 'eqOptions'].some(id => getComputedStyle(document.getElementById(id)).display !== 'none'),
    cols: document.getElementById('colsNote').hidden ? '' : document.getElementById('colsNote').textContent
  }));
  ok(!vis.range && vis.rangeNote && !vis.opts, `${label}: range boxes hidden with the note, no type options`);
  ok(vis.cols.includes('at most ' + cap + ' column'), `${label}: the columns note says ${cap} (${vis.cols})`);
  const s = await sheet();
  eq(s.problems.length, 30, `${label}: 30 problems`);
  eq(s.answers.length, 30, `${label}: 30 answers`);
  const bad = s.problems.map((p, i) => [p, s.answers[i], checkShown(k, p, s.answers[i])]).filter(r => r[2]);
  ok(bad.length === 0, `${label}: every printed key is right for its printed problem` + (bad.length ? ' — ' + JSON.stringify(bad.slice(0, 2)) : ''));
  eq(s.stacked, 0, `${label}: nothing stacked in a column`);
  eq(new Set(s.problems).size, 30, `${label}: no problem twice`);
  eq(s.notes.length, k === 'fnotation' ? 0 : 1, `${label}: the directions print once on the sheet`);
  eq(!!(s.notes.length && s.notes[0].includes(NOTE)), k === 'exprules', `${label}: "${NOTE}" is on the sheet only for exponent rules`);
  eq(s.keyNotes.length, s.notes.length, `${label}: the key carries the same line`);
  ok(!/undefined|NaN|-/.test(s.problems.join(' ') + s.answers.join(' ')), `${label}: no undefined, NaN or ASCII hyphen on the sheet or the key`);
}
await choose('addition');
eq((await sheet()).notes.length, 0, 'an older template prints no directions line');
await choose('factor');
{ // a column box above the cap is held to it, and the box keeps what the teacher typed
  await setCols(6);
  const used = await page.evaluate(() => getComputedStyle(document.querySelector('#previewArea .problems')).columnCount);
  eq(used, '3', 'factoring: 6 typed, 3 printed');
  eq(await page.inputValue('#columns'), '6', 'the Columns box still says 6');
  await setCols(3);
}

/* ── 3. nothing clipped, outside the sheet or overlapping ────────────────── */
group('Fit: every column count, three print sizes, both formats, the key');
for (const [k, label] of TYPES) {
  await choose(k);
  for (const size of ['sm', 'md', 'lg']) {
    await page.selectOption('#fontSize', size); await settle(page, 100);
    for (let cols = 1; cols <= 6; cols++) {
      await setCols(cols);
      fitOk(await fit('.problems .p'), `${label} / ${size} / ${cols} columns, worksheet`);
      await page.click('#viewAnswersBtn'); await settle(page, 120);
      fitOk(await fit('.answers .a'), `${label} / ${size} / ${cols} columns, key`);
      await page.click('#viewWorksheetBtn'); await settle(page, 100);
    }
  }
  await page.selectOption('#fontSize', 'md');
  await page.selectOption('#format', 'vertical'); await settle(page, 200);
  for (const cols of [1, 3, 4]) { await setCols(cols); fitOk(await fit('.problems .p'), `${label} / vertical / ${cols} columns`); }
  await page.selectOption('#format', 'horizontal'); await settle(page, 150);
  await setCols(3);
}
// longest problem per template: how many lines at the widest column count it prints in
for (const [k, label, cap] of TYPES) {
  await choose(k); await setCols(cap);
  const lines = await page.evaluate(() => {
    const p = document.querySelector('#previewArea .problems .p');
    const lh = parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.3;
    return Math.max(...Array.from(document.querySelectorAll('#previewArea .problems .p')).map(e => Math.round(e.getBoundingClientRect().height / lh)));
  });
  ok(lines <= 3, `${label}: the longest problem takes at most 3 lines at ${cap} columns (${lines})`);
}
await setCols(3);

/* ── 3b. pages: whole problems, the first on page 1 ───────────────────────── */
group('Pages');
for (const [k, label, cap] of TYPES) {
  await choose(k); await setCols(cap);
  for (const size of ['md', 'lg']) {
    await page.selectOption('#fontSize', size);
    for (const count of [5, 12, 30, 36, 60, 100]) {
      await page.fill('#problemCount', String(count)); await page.dispatchEvent('#problemCount', 'change'); await settle(page, 200);
      const r = await page.evaluate(() => Array.from(document.querySelectorAll('#previewArea .sheet')).map(sh => {
        const pr = sh.querySelector('.problems'), top = sh.getBoundingClientRect().top;
        const nums = Array.from(sh.querySelectorAll('.problems .p .num')).map(e => parseInt(e.textContent, 10));
        return { nums, bottom: pr.getBoundingClientRect().bottom - top, head: pr.getBoundingClientRect().top - top, texts: !!sh.querySelector('.sheet-title') };
      }));
      const all = r.flatMap(x => x.nums);
      ok(all.length === count && all.every((v, i) => v === i + 1), `${label} / ${size} / ${count}: every problem once, in order, over ${r.length} sheet(s)`);
      ok(r[0].nums[0] === 1 && r.every(x => x.nums.length > 0), `${label} / ${size} / ${count}: problem 1 is on the first sheet and no sheet is empty`);
      ok(r.every(x => x.bottom <= 9.4 * 96), `${label} / ${size} / ${count}: each sheet's problems end inside a page at half-inch margins (${r.map(x => Math.round(x.bottom / 96 * 10) / 10)})`);
    }
  }
  await page.selectOption('#fontSize', 'md');
  await page.fill('#problemCount', '30'); await page.dispatchEvent('#problemCount', 'change'); await settle(page, 200);
}
await setCols(3);

/* a monospace face 5% wider than this machine's: the same fit, with the letters spaced out */
group('Fit with a face 5% wider');
await page.addStyleTag({ content: '#previewArea .problems .p { letter-spacing: .03em; }' });
for (const [k, label, cap] of TYPES) {
  await choose(k);
  for (const size of ['sm', 'md', 'lg']) {
    await page.selectOption('#fontSize', size); await settle(page, 100);
    for (let cols = 1; cols <= cap; cols++) { await setCols(cols); fitOk(await fit('.problems .p'), `${label} / ${size} / ${cols} columns, wider face`); }
  }
  await page.selectOption('#fontSize', 'md');
}
await setCols(3);

/* ── 4. versions and the same-sheet key ───────────────────────────────────── */
group('Versions and same-sheet key');
await choose('ineq');
await page.fill('#versionCount', '2'); await page.dispatchEvent('#versionCount', 'change'); await settle(page, 300);
{
  const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('#versionTabs button')).map(b => b.textContent.trim()));
  ok(tabs.length === 2, 'two versions give two tabs: ' + JSON.stringify(tabs));
  const a = await sheet();
  await page.click('#versionTabs button:nth-child(2)'); await settle(page, 250);
  const b = await sheet();
  ok(b.problems.length === 30 && b.problems.every((p, i) => !checkShown('ineq', p, b.answers[i])), 'version B: 30 problems, every key right');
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
  ok(r.ssk.length > 0 && r.problems.every((p, i) => !checkShown(k, strip(p), strip(r.ssk[i]))), `${label}: and each line is the right answer`);
  fitOk(await fit('.same-sheet-key .ssk-grid > span'), `${label}: same-sheet key`);
}
await page.setChecked('#sameSheetKey', false); await settle(page, 300);

/* ── 5. the three self-check formats ──────────────────────────────────────── */
group('Self-check formats');
for (const [k, label] of TYPES) {
  await choose(k);
  const color = await page.evaluate(() => ({ off: document.querySelector('#selfCheck option[value="colorByAnswer"]').disabled, hint: !document.getElementById('selfCheckHint2').hidden }));
  ok(color.off && color.hint, `${label}: colour-by-answer is not offered, and the page says so`);
  for (const mode of ['riddle', 'maze']) {
    await page.selectOption('#selfCheck', mode); await settle(page, 300);
    const w = await page.evaluate(() => ({
      text: document.getElementById('previewArea').textContent,
      notes: document.querySelectorAll('#previewArea .sheet-note').length,
      mazeProblems: Array.from(document.querySelectorAll('#previewArea .maze-junction-problem')).map(e => e.scrollWidth <= e.clientWidth + 1).every(Boolean),
      choices: Array.from(document.querySelectorAll('#previewArea .maze-choice, #previewArea .riddle-decoder-item')).filter(e => e.scrollWidth > e.clientWidth + 1).length
    }));
    if (['multistep', 'ineq', 'slope2pt'].includes(k)) {
      const gaps = await page.evaluate(() => Array.from(document.querySelectorAll('#previewArea .mdg-b')).map(b => {
        const q = b.previousElementSibling, r = q && q.getClientRects(), a = r && r[r.length - 1], c = b.getClientRects()[0];
        return !a || Math.abs(a.top - c.top) > a.height / 2 ? 99 : (c.left - a.right) / parseFloat(getComputedStyle(b).fontSize);
      }));
      ok(gaps.length > 0 && gaps.every(v => v >= 1), `${label} / ${mode}: a clear gap before the blank's "x" or "m" (${gaps.length} blanks, least ${Math.min(...gaps).toFixed(2)} em)`);
    }
    await page.click('#viewAnswersBtn'); await settle(page, 200);
    const key = await page.evaluate(() => ({
      text: document.getElementById('previewArea').textContent,
      riddle: !!document.querySelector('#previewArea .riddle-solved'),
      cba: document.querySelectorAll('#previewArea .cba-cell-filled').length,
      maze: document.querySelectorAll('#previewArea .maze-choice-correct').length
    }));
    await page.click('#viewWorksheetBtn'); await settle(page, 150);
    ok(!/undefined|NaN/.test(w.text + key.text), `${label} / ${mode}: no undefined or NaN`);
    ok(mode === 'riddle' ? key.riddle : mode === 'colorByAnswer' ? key.cba > 0 : key.maze > 0, `${label} / ${mode}: the key is filled in`);
    if (mode === 'riddle') {
      const fs = await page.evaluate(() => ({ num: parseFloat(getComputedStyle(document.querySelector('.riddle-blank-num')).fontSize), dec: parseFloat(getComputedStyle(document.querySelector('.riddle-decoder-item')).fontSize) }));
      ok(fs.num >= 12 && fs.dec >= 12, `${label} / riddle: the answers under the blanks and in the key read at print size (${fs.num}px, ${fs.dec}px)`);
    }
    ok(w.mazeProblems && w.choices === 0, `${label} / ${mode}: stop problems and choices fit their boxes`);
    eq(w.notes, k === 'fnotation' ? 0 : 1, `${label} / ${mode}: the directions print once`);
    fitOk(await fit(mode === 'maze' ? '.maze-junction' : '.problems .p, .riddle-section'), `${label} / ${mode}: fits the sheet`);
  }
  await page.selectOption('#selfCheck', 'none'); await settle(page, 200);
}

/* ── 6. 360 px: the page does not scroll sideways ─────────────────────────── */
group('360 px');
{
  const small = await prepPage(browser, BASE, { width: 360, height: 740 });
  await small.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(small, 300);
  for (const [k, label] of TYPES) {
    await small.selectOption('#templateKey', k); await settle(small, 250);
    const w = await small.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    ok(w.s <= w.c, `${label} at 360 px: no sideways scroll (${w.s} <= ${w.c})`);
    const inSheet = await small.evaluate(() => { const sh = document.querySelector('#previewArea .sheet'); return { s: sh.scrollWidth, c: sh.clientWidth }; });
    ok(inSheet.s <= inSheet.c, `${label} at 360 px: the preview stays inside its sheet (${inSheet.s} <= ${inSheet.c})`);
  }
  await small.close();
}

/* ── 7. printing carries the sheet ────────────────────────────────────────── */
group('Print');
for (const k of ['exprules', 'slope2pt']) {
  await choose(k);
  const before = (await sheet()).problems;
  await page.evaluate(() => { window.print = function () {}; });
  await page.click('#printBtn'); await settle(page, 300);
  const out = await page.evaluate(() => ({
    problems: Array.from(document.querySelectorAll('#printArea .problems .p')).map(e => e.textContent),
    notes: Array.from(document.querySelectorAll('#printArea .sheet-note')).map(e => e.textContent)
  }));
  eq(out.problems.map(strip).slice(0, 30).join('|'), before.join('|'), `${k}: the printed sheet is the previewed one`);
  eq(out.notes.length, 2, `${k}: print carries the directions on the worksheet and the key`);
}

group('Console');
eq(consoleProblems.length, 0, 'no page or console errors: ' + JSON.stringify(consoleProblems));
eq(page.__blocked.length, 0, 'nothing tried to leave the site');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
