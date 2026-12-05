// smoke-poetry.mjs — the page of 112 Poetry Toolkit (E20), driven in Chromium.
//
//   node Tools/poetry-toolkit/test/smoke-poetry.mjs   (npm run test:poetry-toolkit)
//
// Pins: a first visit (an empty haiku, the sample bar); the sample loads (5-7-5, ✓ on each line, "?" on
// "evening" and "about" on its line) and clears; a typed haiku shows "close" one syllable out and a neutral
// line further out, never colour alone; the limerick shows AABBA and its ranges, the sonnet fourteen targets
// of 10, the acrostic checks letters against the title; a click on a word sets its count, which survives a
// reload (in `overrides`) and can be put back to the counter's guess; TPCASTT answers survive a reload; named
// poems (New, rename by the name box, switch, Delete), in pt: keys only; Present shows the poem large and
// hides the word counts on request; the haiku and sonnet templates and the blank TPCASTT sheet are each ONE
// portrait Letter page in Chromium's PDF, with each line's target; the filled sheet carries the poem and the
// answers; Ctrl+P with no button prints the template; the preview opens; a ?poem= link round-trips the form
// and the lines (nothing else) as a new poem, never over one, and its text stays text; a junk link is
// refused; nothing spills sideways at 360 px; axe finds nothing serious, light and dark, on the page, the
// word dialog and Present. print() is stubbed.
//
// Port 8920. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8920;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/112-poetry-toolkit.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, opts.viewport || { width: 1280, height: 900 });
  page.on('dialog', d => d.type() === 'prompt' ? d.accept(opts.promptAnswer || 'Second poem') : d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function press(page, sel) { await page.click(sel.startsWith('#') || sel.startsWith('[') || sel.includes(' ') ? sel : '#' + sel); await settle(page, 100); }
async function typeLines(page, text) { await page.fill('#linesInput', text); await settle(page, 80); }
const lines = page => page.$$eval('#countedList > li', ls => ls.map(li => ({
  cls: li.className.replace('pt-line ', ''),
  rhyme: li.querySelector('.pt-rhyme').textContent,
  words: [...li.querySelectorAll('.pt-word')].map(b => b.querySelector('sup').textContent),
  total: li.querySelector('.pt-total').textContent,
})));
const sheet = page => page.evaluate(() => {
  const s = document.querySelector('#printArea .pt-sheet');
  return s ? { title: s.querySelector('h3').textContent, rows: [...s.querySelectorAll('tr')].map(tr => [...tr.children].map(td => td.textContent.trim())), text: s.textContent } : null;
});
const pdfOf = async page => { await page.emulateMedia({ media: null }); const b = await page.pdf({ preferCSSPageSize: true, printBackground: false }); await page.emulateMedia({ media: 'screen' }); return b; };
const store = (name, doc) => [['pt:list', JSON.stringify([name])], ['pt:current', name], ['pt:data:' + name, JSON.stringify(doc)]];
const SAMPLE = '[data-sample-bar] button:has-text("Load a sample poem")';

try {
  console.log('112 Poetry Toolkit: first visit, sample, counts, forms, overrides, TPCASTT, named poems, Present, prints, share, 360 px, a11y');

  // ---- a first visit, the sample ----
  {
    const page = await open();
    eq([await page.$eval('#projName', i => i.value), await page.$eval('#formSelect', s => s.value), await page.$$eval('#countedList li', l => l.length)], ['New poem', 'haiku', 0], 'a first visit: an empty haiku called New poem');
    ok(await page.isVisible('#countedEmpty'), 'which says to type a poem');
    ok(await page.isVisible(SAMPLE), 'the sample bar offers the sample');
    await press(page, SAMPLE);
    const L = await lines(page);
    eq(L.map(l => l.cls), ['st-match', 'st-match', 'st-match'], 'the sample is three lines on target');
    eq(L.map(l => l.total), ['✓ about 5 syllables (target 5)', '✓ 7 syllables (target 7)', '✓ 5 syllables (target 5)'], 'each says ✓ in words, and the unsure one says "about"');
    eq(L[0].words, ['1', '2', '2?'], '"evening" shows "?"');
    eq(await page.$eval('#titleInput', i => i.value), 'First Frost', 'with its title');
    ok((await page.$eval('#tp-theme', t => t.value)).length > 20, 'and a model TPCASTT');
    await press(page, '[data-sample-bar] button:has-text("Clear sample")');
    eq([await page.$$eval('#countedList li', l => l.length), await page.$eval('#titleInput', i => i.value), await page.$eval('#tp-theme', t => t.value)], [0, '', ''], 'Clear sample empties it again');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- counts, forms, overrides, TPCASTT, named poems ----
  {
    const page = await open();
    await page.fill('#titleInput', 'Snow');
    await typeLines(page, 'Snow falls on the roof\n\nthe old dog sleeps by the fire again\nsoft quiet hours pass by');
    let L = await lines(page);
    eq(L.length, 3, 'a blank line is a stanza break and is not counted');
    eq(L.map(l => l.cls), ['st-match', 'st-off', 'st-close'], 'on target, more than one out, and one out');
    eq(L.map(l => l.total), ['✓ 5 syllables (target 5)', 'about 9 syllables (target 7)', 'close: about 6 syllables (target 5)'], 'each status is a word, not only a colour');
    ok(await page.$eval('#countedList li.st-close', li => getComputedStyle(li).backgroundColor) !== await page.$eval('#countedList li.st-off', li => getComputedStyle(li).backgroundColor), 'close and off differ in colour too');

    // a word's count, set by a click, kept per poem
    await press(page, '#countedList li:nth-child(2) .pt-word[data-key="fire"]');
    ok(await page.$eval('#countDialog', d => d.open), 'a click on a word opens its count');
    ok(/could be 2/.test(await page.$eval('#countGuess', p => p.textContent)), 'and says what else an unsure word might be');
    await press(page, '#countChoices button:has-text("2")');
    ok(!(await page.$eval('#countDialog', d => d.open)), 'choosing a count closes it');
    L = await lines(page);
    eq([L[1].total, L[1].words[L[1].words.length - 2]], ['10 syllables (target 7)', '2'], 'the line now uses the count set, and "?" is gone from the word');
    ok(await page.$eval('#countedList li:nth-child(2) .pt-word[data-key="fire"]', b => b.classList.contains('set') && document.activeElement === b), 'the word is marked as set and has focus back');

    await page.selectOption('#formSelect', 'limerick'); await settle(page, 80);
    L = await lines(page);
    eq(L.map(l => l.rhyme).join(''), 'AAB', 'the limerick labels the lines AABBA');
    eq(L.map(l => l.total.replace(/.*\(target (.*)\)/, '$1')), ['7 to 10', '7 to 10', '5 to 7'], 'with its ranges');
    eq(await page.$eval('#moreNote', p => p.textContent), '2 more lines to go: 5 to 7, 7 to 10 syllables.', 'and says what is left');
    await page.selectOption('#formSelect', 'sonnet'); await settle(page, 80);
    eq(await page.$eval('#moreNote', p => p.textContent), '11 more lines to go: ' + Array(11).fill('10').join(', ') + ' syllables.', 'the sonnet asks for fourteen lines of 10');
    await page.selectOption('#formSelect', 'acrostic'); await settle(page, 80);
    eq((await lines(page)).map(l => l.total), ['✓ starts with S', 'should start with N', 'should start with O'], 'the acrostic checks each line against the title');
    await page.selectOption('#formSelect', 'haiku'); await settle(page, 80);

    for (const [k, v] of [['title', 'A cold day.'], ['theme', 'Rest is earned.']]) await page.fill('#tp-' + k, v);
    await settle(page, 50);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#titleInput', i => i.value), await page.$eval('#tp-title', t => t.value), await page.$eval('#tp-theme', t => t.value), (await lines(page)).length],
      ['Snow', 'A cold day.', 'Rest is earned.', 3], 'the title, the lines and the TPCASTT answers survive a reload');
    eq((await lines(page))[1].words.slice(-2), ['2', '2'], 'and so does the count set for "fire"');
    await press(page, '#countedList li:nth-child(2) .pt-word[data-key="fire"]');
    await press(page, 'countResetBtn');
    eq((await lines(page))[1].words.slice(-2), ['1?', '2'], 'Use the counter\'s guess puts the "?" back');

    // named poems
    await press(page, 'newBtn');
    eq([await page.$eval('#projName', i => i.value), await page.$$eval('#countedList li', l => l.length), await page.$eval('#tp-title', t => t.value)], ['Second poem', 0, ''], 'New poem starts an empty poem under its name');
    await typeLines(page, 'one two three four five');
    await page.fill('#projName', 'Renamed'); await page.press('#projName', 'Tab'); await settle(page, 80);
    eq(await page.$$eval('#projSwitch option', o => o.map(x => x.value)), ['New poem', 'Renamed'], 'renaming by the name box keeps one entry per poem');
    await page.selectOption('#projSwitch', 'New poem'); await settle(page, 100);
    eq(await page.$eval('#titleInput', i => i.value), 'Snow', 'switching opens the other poem');
    await press(page, 'delBtn');
    eq([await page.$eval('#projName', i => i.value), await page.$$eval('#projSwitch option', o => o.map(x => x.value))], ['Renamed', ['Renamed']], 'Delete removes it and opens the next');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
    eq(keys, ['pt:current', 'pt:data:Renamed', 'pt:list'], 'the page stores only pt: keys');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- Present ----
  {
    const page = await open();
    await press(page, SAMPLE);
    await press(page, 'presentBtn');
    ok(await page.$eval('#presentStage', s => s.classList.contains('active')), 'Present opens');
    eq([await page.$eval('.present-title', h => h.textContent), await page.$$eval('.present-line', l => l.length), await page.$$eval('.present-words sup', s => s.length)], ['First Frost', 3, 15], 'it shows the title, the three lines and a count on every word');
    const fs = await page.$eval('.present-line', l => parseFloat(getComputedStyle(l).fontSize));
    ok(fs >= 24, `the lines are large (${fs}px)`);
    await press(page, 'presentCountsBtn');
    eq([await page.$$eval('.present-words sup', s => s.length), await page.$eval('#presentCountsBtn', b => b.getAttribute('aria-pressed'))], [0, 'false'], 'Hide word counts hides them');
    await press(page, 'presentExitBtn');
    ok(!(await page.$eval('#presentStage', s => s.classList.contains('active'))), 'Exit presentation closes it');
    await page.context().close();
  }

  // ---- prints ----
  {
    const page = await open();
    await press(page, SAMPLE);
    await press(page, 'printTemplateBtn');
    let s = await sheet(page);
    eq([s.title, s.rows.map(r => r.slice(2).join('|'))], ['Haiku: First Frost', ['5 syllables|', '7 syllables|', '5 syllables|']], 'the haiku template: three lines, each with its target');
    ok(s.rows.every(r => r[1] === ''), 'and the lines are blank');
    eq(await page.evaluate(() => window.__printCalls), 1, 'it prints');
    let pdf = await pdfOf(page);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 612 792]']], 'Chromium\'s PDF of the haiku template is one portrait Letter page');
    await page.selectOption('#formSelect', 'sonnet'); await settle(page, 80);
    await press(page, 'printTemplateBtn');
    s = await sheet(page);
    const real = s.rows.filter(r => r.length === 4);
    eq([real.length, real.map(r => r[3]).join(''), real.every(r => r[2] === '10 syllables')], [14, 'ABABCDCDEFEFGG', true], 'the sonnet template: fourteen lines of 10, with the rhyme letters');
    eq(pdfPages(await pdfOf(page)), 1, 'on one page');
    await page.selectOption('#formSelect', 'haiku'); await settle(page, 80);

    await press(page, 'printBlankBtn');
    s = await sheet(page);
    eq([s.title, s.rows.map(r => r[0]).join(''), s.rows.every(r => r[2] === '')], ['TPCASTT', 'TPCASTT', true], 'the blank TPCASTT sheet: seven steps, nothing filled in');
    ok(s.rows.every(r => r[1].length > 30), 'each with its question');
    pdf = await pdfOf(page);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 612 792]']], 'and one portrait Letter page');
    await press(page, 'printFilledBtn');
    s = await sheet(page);
    ok(s.title === 'TPCASTT: First Frost' && s.text.includes('a cat sits still on the gate') && s.rows.every(r => r[2].length > 10), 'the filled sheet carries the poem and every answer');
    eq(pdfPages(await pdfOf(page)), 1, 'and fits one page for the sample');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq((await sheet(page)).title, 'Haiku: First Frost', 'Ctrl+P with no button pressed prints the template');
    await press(page, 'previewTemplateBtn');
    ok(await page.$$eval('dialog.pk-preview', d => d.some(x => x.open)), 'Preview template opens the kit\'s preview');
    await page.keyboard.press('Escape'); await settle(page, 100);
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- share: a ?poem= link carries the form and the lines only ----
  {
    const page = await open();
    await press(page, SAMPLE);
    const link = await page.evaluate(() => {
      document.getElementById('countedList');
      return StateLink.buildShareUrl('poem', { form: 'limerick', lines: ['<img src=x onerror="window.__xss=1">There once was a cat', 'who sat'], title: 'Not sent', analysis: { theme: 'x' } }, { base: location.href.split('?')[0] });
    });
    await page.context().close();
    const p2 = await open({ url: link, store: store('Shared poem', { form: 'haiku', title: 'Mine', lines: ['mine'] }) });
    eq([await p2.$eval('#projName', i => i.value), await p2.$eval('#formSelect', s => s.value), await p2.$eval('#titleInput', i => i.value), await p2.$eval('#tp-theme', t => t.value)],
      ['Shared poem (2)', 'limerick', '', ''], 'an arrival is a new poem under a free name, with the form and the lines and nothing else');
    eq(await p2.$$eval('#countedList li', l => l.length), 2, 'both lines came through');
    await press(p2, 'presentBtn');
    eq([await p2.evaluate(() => window.__xss || 0), await p2.$$eval('#countedList img, #presentContent img', i => i.length)], [0, 0], 'and a line from a link stays text');
    await press(p2, 'presentExitBtn');
    ok(!/[?&]poem=/.test(p2.url()), 'the link parameter is taken off the address');
    await p2.selectOption('#projSwitch', 'Shared poem'); await settle(p2, 100);
    eq(await p2.$eval('#titleInput', i => i.value), 'Mine', 'the poem already here is unchanged');
    await p2.context().close();
    const p3 = await open({ url: URL + '?poem=not-a-real-link' });
    ok((await p3.$eval('#note', n => n.textContent)).length > 0 && await p3.$eval('#note', n => n.classList.contains('error')), 'a junk link is refused with a message');
    eq(await p3.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('pt:data:') && k !== 'pt:data:New poem').length), 0, 'and saves nothing of its own');
    await p3.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ viewport: { width: 360, height: 780 } });
    await press(page, SAMPLE);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(w[0] <= w[1], `nothing spills sideways at 360 px (${w[0]} in ${w[1]})`);
    await page.context().close();
  }

  // ---- axe, light and dark: the page, the word dialog, Present ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await press(page, SAMPLE);
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await press(page, '#countedList .pt-word[data-key="evening"]');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor with the word dialog open (${dark ? 'dark' : 'light'})`);
    await press(page, 'countCloseBtn');
    await press(page, 'presentBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on Present (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
