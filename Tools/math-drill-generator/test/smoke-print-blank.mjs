// smoke-print-blank.mjs — 026 Math Drill never prints a blank page (AI-480).
//
//   node Tools/math-drill-generator/test/smoke-print-blank.mjs
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node Tools/math-drill-generator/test/smoke-print-blank.mjs
//
// The page's print block hid everything but the sheets with `visibility: hidden`, which keeps the room: the page
// behind them (the editor and the preview, about 1,700 px) stayed in the document, and a print of exactly two
// full pages came out as three, the third blank. A sheet's own bottom padding did the same for a maze or a long key
// whose last lines end in the last 0.6 in of a page; the paper's margins are now the page's (@page), not the sheet's. Counted on main over 604 states (30 templates, 10, 30 and 100
// problems, none, riddle, colour-by-answer and maze, Letter and A4, margins 0 and 0.4 in, versions, same-sheet keys,
// columns, vertical, large type): 360 ended in a blank page and three had one in the middle.
//
// This prints Chromium's PDF of the page's own print (the Print button, print() stubbed) at each state, reads each
// page's text with poppler's pdftotext, and holds: every page of the print has text, so the last never is blank and
// none is; and, with the fix undone by the test's own style sheet, the same states do print blank pages (the
// check is able to see one). Letter and A4, margins 0 and 0.4 in. Nothing was printed on paper.
//
// Port 11290. Exits 1 on any failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, launch } from '../../board-check/harness.mjs';

const PORT = 11290;
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'gvb-math-drill:settings';
const TMP = fs.mkdtempSync(path.join(process.env.MDG_SCRATCH || os.tmpdir(), 'mdg-blank-'));

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };

const server = await serve(PORT);
const browser = await launch();

const base = { problemCount: 30, columns: 3, format: 'horizontal', fontSize: 'md', perPage: '', selfCheck: 'none', sameSheetKey: false, sameSheetKeyMode: 'both', versions: 1, timedFluency: false };
const label = (s, paper, margin) => `${s.templateKey} x${s.problemCount} ${s.selfCheck}${s.versions > 1 ? ' v' + s.versions : ''}${s.sameSheetKey ? ' key-' + s.sameSheetKeyMode : ''}${s.format === 'vertical' ? ' vertical' : ''}${s.fontSize !== 'md' ? ' ' + s.fontSize : ''}${s.perPage ? ' per' + s.perPage : ''} cols${s.columns}, ${paper} ${margin} in`;

/** The pages of the page's own print, as the text on each. `undo` is a style sheet that puts the old print block back. */
async function pagesOf(s, paper, margin, undo) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(() => { window.print = () => { window.__prints = (window.__prints || 0) + 1; }; });
    await page.goto(`${BASE}/Tools/026-math-drill-generator.html`, { waitUntil: 'load' });
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ ...s, rangesByTemplate: {}, avoidTrivial: false, lockSeed: true, seed: 12345, fluencyTargetSeconds: '', sheetTitle: '', reorderedVersions: false })]);
    await page.reload({ waitUntil: 'load' });
    if (undo) await page.addStyleTag({ content: undo });
    await page.click('#printBtn');
    await page.emulateMedia({ media: 'print' });
    const m = margin + 'in';
    const pdf = await page.pdf({ format: paper, margin: { top: m, bottom: m, left: m, right: m }, preferCSSPageSize: false });
    const f = path.join(TMP, 'p.pdf');
    fs.writeFileSync(f, pdf);
    const txt = execFileSync('pdftotext', ['-layout', f, '-'], { maxBuffer: 1 << 26 }).toString('utf8').split('\f');
    if (txt[txt.length - 1] === '') txt.pop();
    return { texts: txt.map(t => t.replace(/\s+/g, ' ').trim().length), prints: await page.evaluate(() => window.__prints || 0) };
  } finally { await ctx.close(); }
}

console.log('026 math drill: no blank page in a print');
const SC = ['none', 'riddle', 'colorByAnswer', 'maze'];
const states = [];
for (const t of ['addition', 'equations', 'factor', 'distribute', 'binomials', 'liketerms'])
  for (const n of [10, 30, 100]) for (const sc of SC) states.push([{ ...base, templateKey: t, problemCount: n, selfCheck: sc }, 'Letter', 0]);
for (const t of ['addition', 'fracmuldiv', 'ooo'])
  for (const n of [10, 30, 100]) for (const sc of SC)
    for (const [paper, margin] of [['Letter', 0.4], ['A4', 0], ['A4', 0.4]]) states.push([{ ...base, templateKey: t, problemCount: n, selfCheck: sc }, paper, margin]);
for (const t of ['addition', 'equations', 'binomials']) for (const o of [
  { versions: 2 }, { sameSheetKey: true }, { sameSheetKey: true, sameSheetKeyMode: 'replace' }, { perPage: 12, problemCount: 40 },
  { format: 'vertical' }, { fontSize: 'lg', problemCount: 60 }, { timedFluency: true }, { columns: 1, problemCount: 20 },
  { columns: 6, problemCount: 60 }, { problemCount: 5 }, { sameSheetKey: true, sameSheetKeyMode: 'replace', selfCheck: 'riddle' },
]) for (const [paper, margin] of [['Letter', 0], ['A4', 0.4]]) states.push([{ ...base, templateKey: t, ...o }, paper, margin]);

let worst = 0;
for (const [s, paper, margin] of states) {
  const r = await pagesOf(s, paper, margin);
  const blank = r.texts.map((t, i) => t === 0 ? i + 1 : 0).filter(Boolean);
  ok(r.texts.length > 0 && blank.length === 0, `${label(s, paper, margin)}: every page has text (pages ${r.texts.length}, blank ${JSON.stringify(blank)})`);
  ok(r.prints === 1, `${label(s, paper, margin)}: the Print button prints once`);
  worst = Math.max(worst, r.texts.length);
}
ok(worst >= 4, `the states reach longer prints (${worst} pages)`);

// the check can see a blank page: with the page behind the sheets kept, a print of two full pages is three
{
  const r = await pagesOf({ ...base, templateKey: 'addition', problemCount: 30 }, 'Letter', 0, '@media print { body > .wrap { display: block !important; } }');
  ok(r.texts.length === 3 && r.texts[2] === 0, `the old print block (the page behind kept) ends in a blank page: ${JSON.stringify(r.texts)}`);
}
// every page keeps the paper's margins (AI-480): the sheet's own padding stood only at its start and end, so at a break
// inside a sheet the text ran to the very edge of the paper, where a printer cuts it off (0.01 in to 10.98 in on main)
async function inkOf(s, undo) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(() => { window.print = () => {}; });
    await page.goto(`${BASE}/Tools/026-math-drill-generator.html`, { waitUntil: 'load' });
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ ...s, rangesByTemplate: {}, avoidTrivial: false, lockSeed: true, seed: 12345, fluencyTargetSeconds: '', sheetTitle: '' })]);
    await page.reload({ waitUntil: 'load' });
    if (undo) await page.addStyleTag({ content: undo });
    await page.click('#printBtn');
    await page.emulateMedia({ media: 'print' });
    const f = path.join(TMP, 'ink.pdf');
    fs.writeFileSync(f, await page.pdf({ preferCSSPageSize: true }));
    return execFileSync('pdftotext', ['-bbox', f, '-'], { maxBuffer: 1 << 27 }).toString('utf8').split('<page ').slice(1).map(p => {
      const y = [...p.matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"/g)].map(m => m.slice(1).map(n => Number(n) / 72));
      return y.length ? [Math.min(...y.map(m => m[1])), Math.max(...y.map(m => m[3])), Math.min(...y.map(m => m[0])), Math.max(...y.map(m => m[2]))] : null;
    });
  } finally { await ctx.close(); }
}
const inside = b => b && b[0] >= 0.5 && b[1] <= 10.5 && b[2] >= 0.5 && b[3] <= 8.0;
for (const [t, n, sc] of [['addition', 30, 'none'], ['addition', 100, 'colorByAnswer'], ['equations', 100, 'maze'], ['distribute', 30, 'maze'], ['binomials', 30, 'riddle'], ['functionnotation', 100, 'none']]) {
  const ink = await inkOf({ ...base, templateKey: t, problemCount: n, selfCheck: sc });
  ok(ink.length > 0 && ink.every(inside), `${t} x${n} ${sc}: the text of every page is half an inch or more inside the paper (${JSON.stringify(ink)})`);
}
{
  const ink = await inkOf({ ...base, templateKey: 'distribute', problemCount: 30, selfCheck: 'maze' }, '@media print { @page { margin: 0; } #printArea .sheet { padding: 0.6in 0.55in !important; } }');
  ok(!ink.every(inside), 'the old margins put text at the edge of the paper, and the check sees it');
}

await browser.close();
server.close();
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nsmoke-print-blank (026): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
