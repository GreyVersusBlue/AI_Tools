// smoke-fluency.mjs — the page of 092 Fluency Timing Sheet (E25), driven in Chromium.
//
//   node Tools/fluency-timing-sheet/test/smoke-fluency.mjs   (npm run test:fluency-sheet)
//
// Pins: the passage picker and its grade filter (GradeBands' menu since WE09: grades 6-8 the default, a stored
// '' or pre-WE09 'all' still lists only grades 6-8, the 9-10 and 11-12 bands, "All grades 6-12" stored as '6-12'); the teacher copy's running counts on screen equal FtCore's;
// the calculator (typed and picked stopping points, the spec's numbers, refusals, the formula in words);
// "Paste your own" lays out a pasted passage and stores nothing of it; the settings key holds only the
// four settings and comes back after a reload; the three sheets (teacher copy, student copy, record sheet)
// are built by their Print buttons, and Chromium's PDF of each is ONE page, for every built-in passage at
// 8, 10 and 12 words a line; Ctrl+P with no button pressed prints the teacher copy; and axe finds nothing
// serious, light and dark; every built-in passage's lines stay inside the card at 1024x768, 1280x720 and 1920x1080,
// and at 360 px the page does not scroll sideways. print() is stubbed; nothing was printed on paper.
//
// Time a reading (WE11 part A): on a pinned clock a reading is timed, three errors are marked (one cleared and re-marked),
// the stop is set at word 120 and WCPM and accuracy fill in; the numbers reach Score a reading; a reload shows no marks;
// an early stop uses the seconds it ran; New reading clears all; the length is the existing seconds setting. The rest of
// the timing view (keys, layout, prosody, the marked copy, privacy) is smoke-timing.mjs.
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
const MID = ALL.filter(p => p.grade <= 8);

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
    eq(await page.$$eval('#gradeSelect option', o => o.map(x => [x.value, x.textContent])),
      [['', 'Grades 6–8'], ['6', 'Grade 6'], ['7', 'Grade 7'], ['8', 'Grade 8'], ['9', 'Grades 9–10'], ['11', 'Grades 11–12'], ['all', 'All grades 6–12']],
      'the Grade menu is GradeBands\' (6-8, each grade, the two bands, all)');
    eq(await page.$eval('#gradeSelect', s => s.value), '', 'grades 6-8 is chosen on a first visit');
    eq(await page.$$eval('#passageSelect option', o => o.map(x => x.value)), MID.map(p => p.id), 'the twelve grade 6-8 passages are listed by default, and only they');
    eq(await page.$eval('#passageSelect option', o => o.textContent), 'Gr 6: ' + ALL[0].title + ' (narrative)', 'a mixed list names each passage\'s grade');
    eq(await page.$eval('#passageSelect', s => s.value), ALL[0].id, 'the first passage is chosen on a first visit');
    eq(await screenEnds(page), FtCore.lines(ALL[0].text, 10).map(l => l.end), 'the on-screen running counts are FtCore\'s, 10 to a line');
    eq(await val(page, '#copyTitle'), ALL[0].title, 'the teacher copy shows the passage title');
    ok((await val(page, '#copyMeta')).includes(FtCore.count(ALL[0].text) + ' words'), 'the meta line gives the word count');
    for (const g of ['6', '7', '8', '9', '11']) {
      await page.selectOption('#gradeSelect', g);
      const ids = await page.$$eval('#passageSelect option', o => o.map(x => x.value));
      eq(ids, ALL.filter(p => String(p.grade) === g).map(p => p.id), `grade ${g} lists its four passages`);
    }
    // band 11: a row shows, its lines are FtCore's and the teacher copy names the band
    const band = ALL.filter(p => p.grade === 11);
    await page.selectOption('#gradeSelect', '11');
    eq(await page.$eval('#passageSelect', s => s.value), band[0].id, 'grades 11-12 picks its first passage');
    eq(await val(page, '#copyTitle'), band[0].title, 'and the teacher copy shows it');
    ok((await val(page, '#copyMeta')).startsWith('Grades 11–12 · '), 'the teacher copy names the band, not a reading level');
    eq(await screenEnds(page), FtCore.lines(band[0].text, 10).map(l => l.end), 'a grades 11-12 passage\'s running counts are FtCore\'s');
    await page.selectOption('#gradeSelect', 'all');
    eq(await page.$$eval('#passageSelect option', o => o.length), ALL.length, '"All grades 6-12" lists all twenty');
    eq(await page.$$eval('#passageSelect option', o => o.map(x => x.textContent.split(':')[0])).then(a => [...new Set(a)]),
      ['Gr 6', 'Gr 7', 'Gr 8', 'Gr 9–10', 'Gr 11–12'], 'each named by grade or band');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.$eval('#gradeSelect', s => s.value), 'all', '"All grades 6-12" comes back after a reload');
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('ft_settings_v1'))).grade, '6-12', 'stored as \'6-12\', never as the old \'all\'');
    await page.selectOption('#gradeSelect', '8');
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

  // ---- a saved setting from before WE09 still shows only grades 6-8 ----
  for (const [pre, why] of [['{"id":"g7-sleep","grade":"all","perLine":10,"seconds":60}', 'the old default \'all\''],
    ['{"id":"g7-sleep","grade":"","perLine":10,"seconds":60}', '\'\''], ['{"id":"g11-sources","grade":"","perLine":10,"seconds":60}', '\'\' with a band passage saved']]) {
    const page = await open({ settings: pre });
    eq(await page.$eval('#gradeSelect', s => s.value), '', `a saved grade of ${why} opens on grades 6-8`);
    eq(await page.$$eval('#passageSelect option', o => o.map(x => x.value)), MID.map(p => p.id), `a saved grade of ${why} lists only the grade 6-8 passages`);
    eq(await page.$eval('#passageSelect', s => s.value), pre.includes('g7-sleep') ? 'g7-sleep' : MID[0].id, `a saved grade of ${why}: the passage is kept when it is listed`);
    await page.context().close();
  }

  // ---- every passage's lines stay inside the card, three screen sizes, two words-per-line extremes ----
  for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
    const page = await open();
    await page.setViewportSize({ width: w, height: h });
    await page.selectOption('#gradeSelect', 'all');
    const bad = [];
    for (const per of ['8', '12']) {
      await page.selectOption('#perLine', per);
      for (const p of ALL) {
        await page.selectOption('#passageSelect', p.id);
        bad.push(...await page.evaluate(id => {
          const out = [];
          const card = document.getElementById('linesTable').closest('.card');
          const c = card.getBoundingClientRect();
          for (const e of [...card.querySelectorAll('td, th, h2, p, select, label'), document.getElementById('passageSelect'), document.getElementById('gradeSelect')]) {
            if (!e.getClientRects().length) continue;
            const r = e.getBoundingClientRect();
            const box = e.closest('.card').getBoundingClientRect();
            if (r.left < box.left - 1 || r.right > box.right + 1) out.push(id + ' ' + e.tagName + '#' + e.id + ' ' + Math.round(r.right) + '>' + Math.round(box.right));
            if (e.scrollWidth > e.clientWidth + 1 && /^(TD|TH|P|H2)$/.test(e.tagName)) out.push(id + ' ' + e.tagName + ' overflows its own box');
          }
          if (c.width <= 0) out.push(id + ' no card');
          if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push(id + ' page scrolls sideways');
          return out;
        }, `${p.id}@${per}`));
      }
    }
    eq(bad, [], `${w}x${h}: every passage, 8 and 12 to a line, stays inside its card`);
    await page.context().close();
  }

  // ---- 360 px: no sideways scroll, under any grade choice ----
  {
    const page = await open();
    await page.setViewportSize({ width: 360, height: 740 });
    for (const g of ['', '9', '11', 'all']) {
      await page.selectOption('#gradeSelect', g);
      await page.selectOption('#passageSelect', { index: 0 });
      eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `360 px, grade '${g}': the page does not scroll sideways`);
    }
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
    eq(await page.$$eval('#printArea .ft-record tbody tr', r => r.length), 28, 'the record sheet has 28 rows');
    eq(await page.$$eval('#printArea .ft-record th.date', r => r.length), 6, 'and six date columns');
    eq(await page.$$eval('#printArea .ft-record th.sub', r => r.map(x => x.textContent)).then(a => a.slice(0, 2)), ['WCPM', 'Errors'], 'each split for WCPM and errors');
    eq(await page.$$eval('#printArea .ft-record tbody td', t => t.filter(x => x.textContent).length), 0, 'the record sheet is blank');
    eq(await pdfOf(page), 1, 'the record sheet is one page');
    eq(await page.evaluate(() => window.__printCalls), ALL.length * 3 + ALL.length + 2, 'every Print button printed once');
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

  // ---- Time a reading, on a pinned clock (WE11 part A) ----
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
    await page.clock.install({ time: new Date('2026-12-16T10:00:00') });
    await page.goto(URL, { waitUntil: 'load' });
    await settle(page, 200);
    const first = ALL[0], total = FtCore.count(first.text);
    const word = i => `.tm-word[data-i="${i}"]`;
    const tiles = async () => [await val(page, '#tmAttempted'), await val(page, '#tmErrors'), await val(page, '#tmWcpm'), await val(page, '#tmAcc')];
    ok(await page.$eval('#viewTime', v => v.hidden), 'the page opens on Set up and print; the timing view is hidden');
    await page.click('#tabTime');
    ok(await page.$eval('#viewSetup', v => v.hidden) && !(await page.$eval('#viewTime', v => v.hidden)), 'the Time a reading tab shows the timing view');
    eq(await page.$$eval('.tm-word', b => b.length), total, 'one button per word of the passage');
    eq(await page.$$eval('.tm-word', b => b.map(x => x.textContent)), FtCore.words(first.text), 'in passage order, punctuation kept');
    eq(await val(page, '#tmClock'), '1:00', 'the clock starts at 60 seconds');
    eq(await tiles(), ['–', '–', '–', '–'], 'no numbers before a stop');
    eq(await page.$eval('#tmSound', c => c.checked), false, 'the bell sound is off by default');
    await page.click('#tmStart');
    await page.clock.runFor(10000);
    eq(await val(page, '#tmClock'), '0:50', '10 seconds in, the clock reads 0:50');
    for (const i of [3, 9, 30, 9, 9]) await page.click(word(i));
    eq(await page.$$eval('.tm-word[aria-pressed="true"]', b => b.map(x => Number(x.dataset.i))), [3, 9, 30], 'three errors marked; a click on a marked word clears it (9 was cleared, then marked again)');
    await page.click(word(40)); await page.click(word(40));
    eq(await page.$$eval('.tm-word[aria-pressed="true"]', b => b.length), 3, 'click, click again: back to three');
    eq(await tiles(), ['–', '–', '–', '–'], 'while the clock runs and no stop is set, no numbers');
    await page.clock.runFor(49000);
    eq(await val(page, '#tmClock'), '0:01', '59 seconds in, 0:01 is still on the clock');
    ok(!(await page.$eval('#tmClock', c => c.classList.contains('bell'))), 'no bell yet');
    await page.clock.runFor(1500);
    eq(await val(page, '#tmClock'), '0:00', 'the clock stops at 0:00');
    ok(/Time is up\. Click the last word/.test(await val(page, '#tmStatus')), 'the bell asks for the last word read');
    ok(await page.$eval('#tmClock', c => c.classList.contains('bell')), 'the clock shows the bell');
    eq(await page.$eval('#tmStart', b => b.disabled), true, 'Start is off until New reading');
    await page.click(word(119));
    eq(await tiles(), ['120', '3', '117', '98%'], 'stop at word 120 with 3 errors in 60 seconds: 117 WCPM, 98%');
    eq(await page.$$eval('.tm-word.is-stop', b => b.map(x => Number(x.dataset.i))), [119], 'the stop word is marked');
    eq([await page.$eval('#attempted', i => i.value), await page.$eval('#errors', i => i.value), await page.$eval('#seconds', i => i.value)], ['120', '3', '60'], 'the numbers fill the Score a reading boxes');
    eq([await val(page, '#wcpmOut'), await val(page, '#accOut')], ['117', '98%'], 'and its result block');
    await page.click(word(130));
    eq(await tiles(), ['120', '3', '117', '98%'], 'an error marked after the stop is not counted');
    ok(/not counted/.test(await val(page, '#tmNote')), 'and the page says so');
    await page.click(word(130));
    await page.click(word(2)); eq((await tiles())[1], '4', 'an error added after the stop is counted at once'); await page.click(word(2));
    // the marks are in memory only
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
    ok(keys.every(k => k === 'ft_settings_v1'), 'no stored key but ft_settings_v1 (got ' + keys + ')');
    const blob = await page.evaluate(() => JSON.stringify([localStorage.getItem('ft_settings_v1'), Object.keys(sessionStorage)]));
    const kept = JSON.parse(blob)[0];
    ok(kept === null || JSON.stringify(Object.keys(JSON.parse(kept)).sort()) === '["grade","id","perLine","seconds"]', 'if the key exists it holds only the four settings');
    eq(JSON.parse(blob)[1], [], 'nothing in sessionStorage');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    await page.click('#tabTime');
    eq(await page.$$eval('.tm-word[aria-pressed="true"], .tm-word.is-stop', b => b.length), 0, 'a reload shows no marks and no stop');
    eq(await tiles(), ['–', '–', '–', '–'], 'and no numbers');
    eq(await page.$eval('#attempted', i => i.value), '', 'nor in Score a reading');
    // a second reading: stop early, 30 seconds
    await page.click('#tmStart');
    await page.clock.runFor(30000);
    await page.click('#tmStop');
    ok(/Stopped at 30 seconds/.test(await val(page, '#tmStatus')), 'Stop early reads the seconds it ran');
    eq(await val(page, '#tmClock'), '0:30', 'and freezes the clock');
    await page.click(word(59));
    eq(await tiles(), ['60', '0', '120', '100%'], 'stopped early at 30 s on word 60, no errors: 120 WCPM');
    eq(await page.$eval('#seconds', i => i.value), '30', 'the seconds are the ones it ran');
    // New reading clears everything and puts the clock back
    await page.click(word(1));
    await page.click('#tmNew');
    eq(await page.$$eval('.tm-word[aria-pressed="true"], .tm-word.is-stop', b => b.length), 0, 'New reading clears the marks');
    eq(await tiles(), ['–', '–', '–', '–'], 'and the numbers');
    eq(await val(page, '#tmClock'), '1:00', 'and the clock');
    eq(await page.$eval('#attempted', i => i.value), '', 'and the score boxes');
    // length choice
    await page.check('input[name="tmLen"][value="90"]');
    eq(await val(page, '#tmClock'), '1:30', 'choosing 90 sets the clock to 1:30');
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('ft_settings_v1'))).seconds, 90, 'the length is the existing seconds setting');
    await page.click('#tmStart'); await page.clock.runFor(91000);
    await page.click(word(89));
    eq(await tiles(), ['90', '0', '60', '100%'], '90 seconds, 90 words, no errors: 60 WCPM');
    eq(await page.$eval('#tmStart', b => b.disabled), true, 'Start is off after a reading');
    eq(page.__errs, [], 'no page errors while timing');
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
