// smoke-fluency.mjs — the page of 092 Fluency Timing Sheet (E25), driven in Chromium.
//
//   node Tools/fluency-timing-sheet/test/smoke-fluency.mjs   (npm run test:fluency-sheet)
//
// Pins: the passage picker and its grade filter; the teacher copy's running counts on screen equal FtCore's;
// the calculator (typed and picked stopping points, the spec's numbers, refusals, the formula in words);
// "Paste your own" lays out a pasted passage and stores nothing of it; the settings key holds only the
// four settings and comes back after a reload; the three sheets (teacher copy, student copy, record sheet)
// are built by their Print buttons, and Chromium's PDF of each is ONE page, for every built-in passage at
// 8, 10 and 12 words a line; Ctrl+P with no button pressed prints the teacher copy; and axe finds nothing
// serious, light and dark. print() is stubbed; nothing was printed on paper.
//
// Port 8802. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8802;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/092-fluency-timing-sheet.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ft-core.js', 'ft-passages.js']) vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/fluency-timing-sheet', f), 'utf8'), ctx);
const { FtCore, FtPassages } = ctx;
const ALL = FtPassages.all();

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([dark, pre]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (pre && localStorage.getItem('ft_settings_v1') === null) localStorage.setItem('ft_settings_v1', pre);
  }, [!!opts.dark, opts.settings || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const screenEnds = page => page.$$eval('#linesBody tr', trs => trs.map(t => Number(t.querySelector('td.n').textContent)));
const val = (page, sel) => page.$eval(sel, e => e.textContent.trim());
async function type(page, sel, v) { await page.fill(sel, String(v)); await settle(page, 30); }
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));

try {
  console.log('092 Fluency Timing Sheet: picker, counts, calculator, paste, settings, three one-page sheets, a11y');

  // ---- first visit ----
  {
    const page = await open();
    eq(await page.$$eval('#passageSelect option', o => o.length), 12, 'all twelve passages are listed under "All grades"');
    eq(await page.$eval('#passageSelect', s => s.value), ALL[0].id, 'the first passage is chosen on a first visit');
    eq(await screenEnds(page), FtCore.lines(ALL[0].text, 10).map(l => l.end), 'the on-screen running counts are FtCore\'s, 10 to a line');
    eq(await val(page, '#copyTitle'), ALL[0].title, 'the teacher copy shows the passage title');
    ok((await val(page, '#copyMeta')).includes(FtCore.count(ALL[0].text) + ' words'), 'the meta line gives the word count');
    for (const g of ['6', '7', '8']) {
      await page.selectOption('#gradeSelect', g);
      const ids = await page.$$eval('#passageSelect option', o => o.map(x => x.value));
      eq(ids, ALL.filter(p => String(p.grade) === g).map(p => p.id), `grade ${g} lists its four passages`);
    }
    await page.selectOption('#passageSelect', 'g8-coral');
    await page.selectOption('#perLine', '12');
    const coral = FtPassages.byId('g8-coral');
    eq(await screenEnds(page), FtCore.lines(coral.text, 12).map(l => l.end), 'a grade 8 passage at 12 to a line');

    // ---- the calculator ----
    eq(await val(page, '#wcpmOut'), '–', 'nothing is scored before a stopping point');
    await type(page, '#attempted', 120); await type(page, '#errors', 4); await type(page, '#seconds', 60);
    eq([await val(page, '#wcpmOut'), await val(page, '#accOut')], ['116', '97%'], '120 attempted, 4 errors, 60 seconds is 116 WCPM and 97%');
    eq(await val(page, '#formula'), FtCore.explain(120, 4, 60), 'the formula is shown in words');
    await type(page, '#attempted', 60); await type(page, '#errors', 3); await type(page, '#seconds', 30);
    eq(await val(page, '#wcpmOut'), '114', '60 attempted, 3 errors, 30 seconds is 114 WCPM');
    await page.selectOption('#lineEnd', '36');
    eq(await page.$eval('#attempted', i => i.value), '36', 'picking a line end fills the stopping point');
    eq(await page.$$eval('#linesBody tr.stop td.n', t => t.map(x => x.textContent)), ['36'], 'the line the reader stopped on is marked');
    await type(page, '#attempted', 37);
    eq(await page.$eval('#lineEnd', s => s.value), '', 'a stopping point mid-line picks no line end');
    await type(page, '#errors', 40);
    ok(/more errors than words/.test(await val(page, '#calcWhy')), 'more errors than words is refused, saying why');
    eq(await val(page, '#wcpmOut'), '–', 'and nothing is shown');
    await type(page, '#errors', 0); await type(page, '#seconds', 301);
    ok(/1 to 300/.test(await val(page, '#calcWhy')), 'seconds over 300 are refused');
    await type(page, '#seconds', 45);
    await type(page, '#attempted', FtCore.count(coral.text) + 1);
    ok(/past the end of the passage/.test(await val(page, '#calcWhy')), 'a stopping point past the end is refused');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');

    // ---- settings come back, and are only settings ----
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#gradeSelect', s => s.value), await page.$eval('#passageSelect', s => s.value), await page.$eval('#perLine', s => s.value), await page.$eval('#seconds', i => i.value)],
      ['8', 'g8-coral', '12', '45'], 'grade, passage, words per line and seconds come back after a reload');
    eq(await page.$eval('#attempted', i => i.value), '', 'a score is not kept: the stopping point is empty after a reload');
    const stored = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
    eq(stored, ['ft_settings_v1'], 'the page stores one key');
    eq(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('ft_settings_v1')))).sort(), ['grade', 'id', 'perLine', 'seconds'], 'the key holds the four settings and nothing else');

    // ---- paste your own ----
    await page.check('#srcPaste');
    ok(await page.$eval('#bankBox', b => b.hidden), 'paste mode hides the passage picker');
    ok(await page.$eval('#printTeacherBtn', b => b.disabled), 'with nothing pasted, the teacher copy cannot be printed');
    ok(!(await page.$eval('#printRecordBtn', b => b.disabled)), 'the blank record sheet always can');
    const PASTE = 'The well-known bridge opened in 1850. It is 1,200 feet long, and about four hundred people walk across it every single morning.';
    await page.fill('#pasteTitle', 'Made-up bridge');
    await page.fill('#pasteText', PASTE);
    await settle(page, 50);
    eq(await screenEnds(page), [12, 22], 'a pasted passage is laid out (12 to a line: 12, 22)');
    eq(await val(page, '#copyTitle'), 'Made-up bridge', 'with its title');
    await type(page, '#attempted', 22); await type(page, '#errors', 2); await type(page, '#seconds', 45);
    eq(await val(page, '#wcpmOut'), String(FtCore.wcpm(22, 2, 45)), 'and is scored');
    const all = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).map(k => localStorage.getItem(k))));
    ok(!all.includes('bridge') && !all.includes('1,200'), 'nothing of the pasted passage is stored');
    await page.context().close();
  }

  // ---- the three sheets, one page each ----
  {
    const page = await open();
    for (const per of ['8', '10', '12']) {
      await page.selectOption('#perLine', per);
      for (const p of ALL) {
        await page.selectOption('#gradeSelect', 'all');
        await page.selectOption('#passageSelect', p.id);
        await page.click('#printTeacherBtn');
        const ends = await page.$$eval('#printArea .ft-teacher td.n', t => t.map(x => Number(x.textContent)));
        eq(ends, FtCore.lines(p.text, Number(per)).map(l => l.end), `${p.id} at ${per}: the printed running counts are FtCore's`);
        eq(await pdfOf(page), 1, `${p.id} at ${per}: the teacher copy is one page`);
        if (per === '10') {
          await page.click('#printStudentBtn');
          eq(await page.$eval('#printArea .ft-student p', e => e.textContent), p.text, `${p.id}: the student copy is the passage alone`);
          eq(await page.$$eval('#printArea .ft-student td.n', t => t.length), 0, `${p.id}: the student copy has no counts`);
          eq(await pdfOf(page), 1, `${p.id}: the student copy is one page`);
        }
      }
    }
    const boxText = await page.evaluate(() => { document.getElementById('printTeacherBtn').click(); return document.querySelector('#printArea .ft-box').textContent; });
    for (const f of ['Student', 'Date', 'Words attempted', 'Errors', 'Seconds', 'WCPM', 'Accuracy']) ok(boxText.includes(f), `the scoring box has ${f}`);
    ok(!/benchmark|norm|at risk|on level/i.test(boxText), 'the scoring box gives no verdict');
    await page.click('#printRecordBtn');
    eq(await page.$$eval('#printArea .ft-record tbody tr', r => r.length), 22, 'the record sheet has 22 rows');
    eq(await page.$$eval('#printArea .ft-record th.date', r => r.length), 6, 'and six date columns');
    eq(await page.$$eval('#printArea .ft-record th.sub', r => r.map(x => x.textContent)).then(a => a.slice(0, 2)), ['WCPM', 'Errors'], 'each split for WCPM and errors');
    eq(await page.$$eval('#printArea .ft-record tbody td', t => t.filter(x => x.textContent).length), 0, 'the record sheet is blank');
    eq(await pdfOf(page), 1, 'the record sheet is one page');
    eq(await page.evaluate(() => window.__printCalls), 12 * 3 + 12 + 2, 'every Print button printed once');
    // (page.pdf() fires beforeprint and afterprint, as a real print does)

    // Ctrl+P presses no button: the teacher copy is built on beforeprint
    await page.evaluate(() => { document.getElementById('printRecordBtn').click(); window.dispatchEvent(new Event('beforeprint')); });
    eq(await page.$$eval('#printArea .ft-record', e => e.length), 1, 'a sheet a button just built is not replaced by beforeprint');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq(await page.$$eval('#printArea .ft-teacher', e => e.length), 1, 'Ctrl+P builds the teacher copy');
    // a Preview button opens the kit preview and does not print
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewRecordBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    eq(await page.$eval('dialog.pk-preview', d => d.getAttribute('data-pk-pages')), '1', 'the record sheet preview shows one page');
    eq(await page.evaluate(() => window.__printCalls), before, 'a preview does not print');
    await page.keyboard.press('Escape'); await settle(page, 100);
    eq(page.__errs, [], 'no page errors while printing');
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await type(page, '#attempted', 50);
    const v = await a11yScan(page);
    eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await page.check('#srcPaste');
    const v2 = await a11yScan(page);
    eq(v2.map(x => x.id + ' ' + x.nodes.join(',')), [], `nor in paste mode (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-fluency: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
