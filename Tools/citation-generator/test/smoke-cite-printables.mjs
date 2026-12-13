// smoke-cite-printables.mjs: 082 Citation Generator's printables in a real browser (Improvement list
// E14, session 3): the "how to cite" chart and the source credibility checklist, and the list's
// print now going through the print kit.
//
//   node Tools/citation-generator/test/smoke-cite-printables.mjs   (npm run test:citation-printables)
//
// What it holds: each Preview button is a real button in front of its Print button; THE CHART, in
// each style, is one row per type whose entry and in-text cells are exactly CgPrintables.chart()
// (format.test.mjs holds that to CgFormat), its heading names the style's list, and it reads
// nothing from the saved list but the style (a list with markup in its fields, arriving by a
// ?citations= link, changes nothing on it and runs nothing); THE CHECKLIST has its five headings,
// fourteen questions with yes / unsure / no each, and a verdict box; each sheet is ONE Letter page
// in Chromium's PDF, and in print media at the printable width (7.5 in) every line of text stays
// inside its cell and the sheet stays shorter than the page; Preview opens the kit's dialog and
// prints nothing; Ctrl+P (beforeprint) prints the list unless a button has just built a sheet;
// printing changes nothing stored; the Printables card keeps its text inside it at 1920x1080,
// 1280x720, 1024x768 and 360 px, and the page never scrolls sideways; axe is clean.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any
// failure. Nothing was printed on paper.
//
// Port 9414.
/* global CgPrintables -- the page's printables global, read inside page.evaluate() (StateLink is a site global already) */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { FIXTURES, NEW_FIXTURES, STYLES } from './_fixtures.mjs';

const PORT = 9414;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/082-citation-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ALL = FIXTURES.concat(NEW_FIXTURES).map((f, i) => ({ id: 'f' + i, type: f.type, fields: f.fields }));
const listOf = (style, sources) => ({ name: 'Fixture List', style, sources });
const pdfPages = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

async function seed(page, doc) {
  await page.goto(URL_PAGE);
  await page.evaluate(d => {
    localStorage.clear();
    if (d) {
      localStorage.setItem('citegen:list', JSON.stringify([d.name]));
      localStorage.setItem('citegen:data:' + d.name, JSON.stringify(d));
      localStorage.setItem('citegen:current', d.name);
    }
  }, doc);
  await page.reload();
  await settle(page, 150);
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
}

/* In print media at the printable width: every text line inside its cell (or the sheet), and the
   sheet's height. Measured with ranges around each text node. */
async function sheetFit(page) {
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 720, height: 960 });
  const r = await page.evaluate(() => {
    const sheet = document.querySelector('#printArea').firstElementChild;
    const sb = sheet.getBoundingClientRect(), bad = [];
    const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const box = (n.parentElement.closest('td, th') || sheet).getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) {
        if (q.left < box.left - 0.5 || q.right > box.right + 0.5 || q.top < box.top - 0.5 || q.bottom > box.bottom + 0.5) { bad.push(n.textContent.slice(0, 40)); break; }
      }
    }
    // no two cells' text overlapping: cells of one row sit side by side
    return { bad, height: sb.height, width: sb.width, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  await page.emulateMedia({ media: null });
  await page.setViewportSize({ width: 1280, height: 800 });
  return r;
}

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 800 });

  /* ── the buttons ── */
  await seed(page, listOf('mla', ALL.slice(0, 6)));
  const order = await page.evaluate(() => [['previewListBtn', 'printBtn'], ['previewChartBtn', 'printChartBtn'], ['previewCheckBtn', 'printCheckBtn']].map(([a, b]) => {
    const pa = document.getElementById(a), pb = document.getElementById(b);
    return pa && pb && pa.tagName === 'BUTTON' && pa.type === 'button' && !!(pa.compareDocumentPosition(pb) & Node.DOCUMENT_POSITION_FOLLOWING);
  }));
  eq(order, [true, true, true], 'each Preview button is a button in front of its Print button');
  eq(await page.evaluate(() => document.getElementById('printArea').className), 'pk-paper', '#printArea is paper (pk-paper)');

  /* ── the chart, in each style ── */
  const stored0 = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
  for (const style of STYLES) {
    await page.selectOption('#styleSelect', style);
    const storedStyle = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
    await page.evaluate(() => { window.__printed = 0; });
    await page.click('#printChartBtn');
    const res = await page.evaluate(st => {
      const norm = html => { const d = document.createElement('div'); d.innerHTML = html; return d.innerHTML; };
      const ch = CgPrintables.chart(st);
      const rows = [...document.querySelectorAll('#printArea table.cg-chart tbody tr')];
      return {
        n: rows.length, want: ch.rows.length, printed: window.__printed,
        title: document.querySelector('#printArea h1').textContent === ch.title,
        head: [...document.querySelectorAll('#printArea thead th')].map(t => t.textContent),
        cells: rows.map((tr, i) => {
          const r = ch.rows[i], it = tr.querySelector('.cg-intext');
          const narr = it.querySelector('.cg-narr');
          const main = narr ? (() => { const c = it.cloneNode(true); c.querySelector('.cg-narr').remove(); return c.innerHTML; })() : it.innerHTML;
          return tr.querySelector('th').textContent === r.label &&
            tr.querySelector('.cg-entry').innerHTML === norm(r.entry) &&
            main === norm(r.intext) &&
            (r.narrative ? !!narr && narr.innerHTML === norm('Or: ' + r.narrative) : !narr);
        })
      };
    }, style);
    eq(res.n, res.want, `${style} chart: one row per type`);
    ok(res.cells.every(Boolean), `${style} chart: every cell is CgPrintables.chart() (${res.cells.map((c, i) => c ? '' : i).filter(String).join(',')})`);
    ok(res.title, `${style} chart: the title`);
    eq(res.head[1], { mla: 'Works Cited entry', apa: 'References entry', chicago: 'Bibliography entry' }[style], `${style} chart: the entry column names the list`);
    eq(res.printed, 1, `${style} chart: Print printed once`);
    eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, `${style} chart: one page in Chromium's PDF`);
    const fit = await sheetFit(page);
    ok(!fit.bad.length && fit.wide <= 0, `${style} chart: every line stays inside its cell ${fit.bad.slice(0, 3).join(' | ')}`);
    ok(fit.height < 960, `${style} chart: shorter than the printable page (${Math.round(fit.height)} of 960 px)`);
    eq(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))), storedStyle, `${style} chart: printing it stores nothing`);
  }
  ok(stored0.length > 0, 'storage read');

  /* ── the checklist ── */
  await page.click('#printCheckBtn');
  const ck = await page.evaluate(() => ({
    h1: document.querySelector('#printArea h1').textContent,
    h2: [...document.querySelectorAll('#printArea .cg-check > h2')].map(h => h.textContent),
    qs: document.querySelectorAll('#printArea tr.cg-q').length,
    ans: [...document.querySelectorAll('#printArea tr.cg-q')].every(tr => [...tr.querySelectorAll('.cg-ans')].map(t => t.textContent).join() === 'Yes,Unsure,No'),
    lines: [...document.querySelectorAll('#printArea .cg-line b')].map(b => b.textContent),
    verdict: [...document.querySelectorAll('#printArea .cg-verdict .cg-choice')].length,
    printed: window.__printed
  }));
  eq(ck.h1, 'Can I trust this source?', 'checklist: the title');
  eq(ck.h2, ['1. Who made it?', '2. When was it made?', '3. Why was it made?', '4. How do they know?', '5. Who is it for?'], 'checklist: the five headings');
  eq([ck.qs, ck.ans, ck.verdict], [14, true, 3], 'checklist: fourteen questions, yes / unsure / no each, three verdicts');
  eq(ck.lines, ['Name:', 'Date:', 'Source (title or web address):'], 'checklist: the write-in lines');
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'checklist: one page in Chromium\'s PDF');
  const cfit = await sheetFit(page);
  ok(!cfit.bad.length && cfit.wide <= 0, `checklist: every line stays inside its cell ${cfit.bad.slice(0, 3).join(' | ')}`);
  ok(cfit.height < 960, `checklist: shorter than the printable page (${Math.round(cfit.height)} of 960 px)`);

  /* ── the list prints through the kit, with its hanging indent and 1-inch margins ── */
  await page.click('#printBtn');
  eq(await page.evaluate(() => [document.querySelector('#printArea h1').textContent, document.querySelectorAll('#printArea .wc-entry').length]), ['Bibliography', 6], 'Print list builds the list (Chicago, the style left chosen)');
  eq(await page.evaluate(() => document.getElementById('pk-page-style').textContent.trim()), '@page { size: letter portrait; margin: 1in; }', 'the list prints on 1-inch margins');

  /* ── Ctrl+P: beforeprint ── */
  await page.click('#printChartBtn');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  ok(await page.evaluate(() => !!document.querySelector('#printArea table.cg-chart')), 'beforeprint right after a button keeps that sheet');
  await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.dispatchEvent(new Event('beforeprint')); });
  eq(await page.evaluate(() => document.querySelector('#printArea h1').textContent), 'Bibliography', 'Ctrl+P with no button pressed prints the list');

  /* ── preview ── */
  await page.evaluate(() => { window.__printed = 0; });
  await page.click('#previewChartBtn');
  await settle(page, 300);
  ok(await page.evaluate(() => !!document.querySelector('dialog[open]')), 'Preview chart opens the dialog');
  const v = await a11yScan(page);
  ok(!v.length, `axe clean with the preview open ${v.map(x => x.id).join(', ')}`);
  await page.keyboard.press('Escape');
  await settle(page, 200);
  eq(await page.evaluate(() => [!!document.querySelector('dialog[open]'), window.__printed]), [false, 0], 'Escape closes it and nothing printed');
  await page.click('#previewCheckBtn');
  await settle(page, 300);
  ok(await page.evaluate(() => !!document.querySelector('dialog[open]')), 'Preview checklist opens the dialog');
  await page.keyboard.press('Escape');
  await settle(page, 200);

  /* ── an empty list: the chart and the checklist still print; the list says what to do ── */
  await seed(page, null);
  await page.click('#printChartBtn');
  eq(await page.evaluate(() => [document.querySelectorAll('#printArea tbody tr').length, window.__printed]), [15, 1], 'the chart prints with no sources');
  await page.click('#printBtn');
  eq(await page.evaluate(() => [window.__printed, document.getElementById('shareNote').textContent]), [1, 'Add at least one source first.'], 'Print list with no sources says so and prints nothing');

  /* ── a crafted ?citations= link changes nothing on the chart and runs nothing ── */
  await seed(page, null);
  await page.click('#printChartBtn');
  const clean = await page.evaluate(() => document.querySelector('#printArea').innerHTML);
  const BAD = '<img src=x onerror="window.__ran=1">';
  const shared = { name: BAD, style: 'mla', sources: [{ id: 'z', type: 'book', fields: { author: BAD + ', ' + BAD, title: BAD, publisher: BAD, year: BAD } }] };
  await page.goto(await page.evaluate(d => StateLink.buildShareUrl('citations', d, { base: location.href.split('?')[0] }), shared));
  await settle(page, 200);
  ok(await page.evaluate(() => document.getElementById('shareNote').textContent.startsWith('Loaded a shared citation list as')), 'the crafted ?citations= list really loaded (the page says so), so the checks below are not run against an ignored link');
  eq(await page.evaluate(() => document.querySelectorAll('#printArea img').length), 0, 'and nothing it carried became an image');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#printChartBtn');
  eq(await page.evaluate(() => document.querySelector('#printArea').innerHTML), clean, 'the chart after a link arrives is the chart with no list');
  await page.click('#printCheckBtn');
  await page.click('#printBtn');
  eq(await page.evaluate(() => [document.querySelectorAll('img').length, window.__ran || 0]), [0, 0], 'a link with markup runs nothing in any sheet');

  /* ── the Printables card on screen ── */
  for (const fonts of [[1920, 1080], [1280, 720], [1024, 768], [360, 800]]) {
    const [w, h] = fonts;
    await page.setViewportSize({ width: w, height: h });
    await seed(page, listOf('apa', ALL.slice(0, 3)));
    const L = await page.evaluate(() => {
      const card = document.querySelector('.card.printables'), cb = card.getBoundingClientRect(), bad = [];
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (!n.textContent.trim()) continue;
        const box = (n.parentElement.closest('button') || card).getBoundingClientRect();
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) if (q.left < box.left - 0.5 || q.right > box.right + 0.5 || q.top < box.top - 0.5 || q.bottom > box.bottom + 0.5) { bad.push(n.textContent.slice(0, 30)); break; }
      }
      const btns = [...card.querySelectorAll('button')].map(b => b.getBoundingClientRect());
      for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
        const a = btns[i], b = btns[j];
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) bad.push('buttons ' + i + ' and ' + j + ' overlap');
      }
      return { bad, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, inside: cb.right <= document.documentElement.clientWidth + 0.5 };
    });
    ok(!L.bad.length && L.inside, `${w}x${h}: the Printables card's text stays inside it ${L.bad.slice(0, 3).join(' | ')}`);
    ok(L.sideways <= 0, `${w}x${h}: the page does not scroll sideways (${L.sideways}px)`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  const v2 = await a11yScan(page);
  ok(!v2.length, `axe clean ${v2.map(x => x.id).join(', ')}`);
  ok(!page.__errs.length, 'no page errors: ' + page.__errs.join(' | '));
  ok(!page.__blocked.length, 'nothing offsite: ' + page.__blocked.join(' | '));
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${failed ? 'FAIL' : 'PASS'} citation-printables: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
