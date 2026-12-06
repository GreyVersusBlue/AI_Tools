// smoke-lab.mjs — the page of 133 Figurative Language Lab (E15 part 1), driven in Chromium.
//
//   node Tools/figurative-language-lab/test/smoke-lab.mjs   (npm run test:figurative-lab)
//
// Pins: a visit stores nothing; "Name it" shows every row in bank order with the ten devices and no
// answer until Reveal; Reveal (R) marks exactly the row's device and shows its definition, its
// "how to spot it" and the row's why; Next hides them again; the device and grade filters narrow
// the list; the arrow keys and R work; Hide in the bank takes a row out of Name it and out of the
// worksheet and is stored in fll_hidden_v1; a sentence of the teacher's own is added, shown,
// stored in fll_custom_v1 and deleted; a ?figurative= link adds the sender's rows once (a second
// copy is skipped, a bad row dropped) and touches nothing else; the settings come back on reload.
// Legibility: at 1280x720 the sentence and every line of the reveal are 24px or more, in the page
// and in fullscreen. Layout: at 1280x720, 1920x1080 and 1024x768, in the page and in fullscreen,
// for every row revealed, every line of text in the view lies inside the stage, no two text lines
// overlap and no device chip overlaps another (measured from Range and element rects, never from
// character counts); on paper every text line lies inside its .pk-page and none overlap. Printing
// (print() stubbed): the worksheet lists the ten devices and its items, the key the same ids in
// the same order, mixed or not; Chromium's PDF page count; Ctrl+P builds the sheet; Preview opens
// the kit's dialog without printing; nothing in the sheet clips; 360px wide has no sideways
// scroll; axe finds nothing serious in each tab, light and dark, revealed and in fullscreen.
// Nothing was printed on paper.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9100. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9100;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/133-figurative-language-lab.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/figurative-language-lab/fll-bank.js'), 'utf8'), ctx);
const B = ctx.FllBank;
const ROWS = B.rows();
const D = k => B.DEVICES.find(d => d.key === k);
const NAMES = B.DEVICES.map(d => d.name);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.addInitScript(o => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (o.dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (o.store && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of o.store) localStorage.setItem(k, v);
    }
  }, { dark: !!opts.dark, store: opts.store || null });
  await page.goto(URL + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const getLS = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);
const shownId = page => page.$eval('#view [data-id]', n => n.dataset.id);
const texts = (page, sel) => page.$$eval(sel, ns => ns.map(n => n.textContent));

/* Every line box of every text node in `root`, as rects; checks they lie inside `box` and that no two
   rects of different lines overlap; and that no two elements matching `labels` overlap. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel, labelSel) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  var n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var st = getComputedStyle(n.parentElement);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
      if (q.left < B.left - 1 || q.right > B.right + 1 || q.top < B.top - 1 || q.bottom > B.bottom + 1)
        bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
    });
  }
  for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    /* line boxes of one paragraph touch by their half-leading; real overlap is more than a third of a line */
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  if (labelSel) {
    var ls = Array.prototype.map.call(root.querySelectorAll(labelSel), function (e) { return { q: e.getBoundingClientRect(), t: e.textContent }; });
    for (var x = 0; x < ls.length; x++) {
      var p = ls[x].q;
      if (p.left < B.left - 1 || p.right > B.right + 1 || p.top < B.top - 1 || p.bottom > B.bottom + 1) bad.push('label outside: ' + ls[x].t);
      for (var y = x + 1; y < ls.length; y++) {
        var s = ls[y].q;
        if (Math.min(p.right, s.right) - Math.max(p.left, s.left) > 1 && Math.min(p.bottom, s.bottom) - Math.max(p.top, s.top) > 1) bad.push('labels overlap: ' + ls[x].t + ' and ' + ls[y].t);
      }
    }
  }
  return bad;
})`;
const layout = (page, root, box, labels) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${JSON.stringify(labels || null)})`);

try {
  // ---- Name it -----------------------------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-name', 'aria-pressed'), 'true', 'Name it is the first tab');
    eq(await page.$$eval('#deviceSelect option', ns => ns.map(n => n.textContent)), ['All ten devices', ...NAMES], 'the device filter lists the ten');
    for (let i = 0; i < ROWS.length; i++) {
      const r = ROWS[i];
      eq(await shownId(page), r.id, `sentence ${i + 1} is ${r.id}, in bank order`);
      eq(await page.textContent('#view .fll-sentence'), r.sentence, `${r.id}: shown as written`);
      eq(await page.textContent('#view .fll-count'), `Sentence ${i + 1} of 120 · Grade ${r.grade}`, `${r.id}: the count and grade`);
      eq(await texts(page, '#view .fll-choices li'), NAMES, `${r.id}: the ten devices to choose from`);
      ok(!(await page.$('#view .fll-answer')) && !(await page.$('#view .is-answer')), `${r.id}: no answer before Reveal`);
      if (i % 2) await page.keyboard.press('r'); else await page.click('#revealBtn');
      eq(await texts(page, '#view .fll-choices li.is-answer'), [D(r.device).name], `${r.id}: exactly its device is marked`);
      eq(await page.textContent('#view .fll-answer > strong'), D(r.device).name, `${r.id}: the answer names the device`);
      eq(await page.textContent('#view .fll-def'), D(r.device).definition, `${r.id}: its definition`);
      eq(await page.textContent('#view .fll-clue'), 'How to spot it:' + D(r.device).spot, `${r.id}: how to spot it`);
      eq(await page.textContent('#view .fll-why'), 'Why:' + r.why, `${r.id}: and its why`);
      await page.click('#nextBtn');
    }
    eq(await shownId(page), 'b0', 'Next wraps to the first sentence');
    ok(!(await page.$('#view .fll-answer')), 'Next hides the answer');
    await page.keyboard.press('ArrowRight'); eq(await shownId(page), 'b1', '→ steps forward');
    await page.keyboard.press('ArrowLeft'); eq(await shownId(page), 'b0', '← steps back');
    await page.keyboard.press('r'); ok(!!(await page.$('#view .fll-answer')), 'R reveals');
    await page.keyboard.press('r'); ok(!(await page.$('#view .fll-answer')), 'R again hides');
    await page.click('#prevBtn'); eq(await shownId(page), 'b119', 'Previous wraps to the last');
    // filters
    await page.selectOption('#deviceSelect', 'idiom');
    const idioms = ROWS.filter(r => r.device === 'idiom');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 12 · Grade 6', 'idiom: twelve sentences');
    eq(await shownId(page), idioms[0].id, 'idiom starts at the first idiom row');
    await page.selectOption('#gradeSelect', '8');
    eq(await shownId(page), idioms.find(r => r.grade === 8).id, 'idiom, grade 8 starts at the first grade-8 idiom');
    ok((await page.textContent('#view .fll-count')).startsWith('Sentence 1 of 4'), 'idiom, grade 8: four sentences');
    eq(await getLS(page, 'fll_settings_v1').then(s => [s.device, s.grade]), ['idiom', '8'], 'the filters are stored when changed');
    await page.click('#shuffleBtn');
    ok(idioms.filter(r => r.grade === 8).map(r => r.id).includes(await shownId(page)), 'Shuffle stays inside the filter');
    ok(!(await page.$('#view .fll-answer')), 'Shuffle shows no answer');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.inputValue('#deviceSelect'), await page.inputValue('#gradeSelect')], ['idiom', '8'], 'the filters come back on reload');
    await page.close();
  }

  // ---- bank: hide, own rows, share ---------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#bankCount'), '120', '120 sentences in use');
    eq(await page.$$eval('#bankList .bank-row', ns => ns.length), 120, 'every built-in row is listed');
    await page.click('#bankList [data-id="b0"] button');
    eq(await getLS(page, 'fll_hidden_v1'), ['b0'], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '119', 'and the count drops');
    ok(await page.$eval('#bankList [data-id="b0"]', n => n.classList.contains('is-hidden') && /\(hidden\)/.test(n.textContent)), 'the row says hidden');
    await page.click('#tab-name');
    eq(await shownId(page), 'b1', 'a hidden row is out of Name it');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 119 · Grade 6', 'and out of the count');
    await page.click('#tab-sheet');
    ok(!(await page.$('#sheetList [data-id="b0"]')), 'and out of the worksheet');
    await page.click('#printBtn');
    ok(!(await page.$('#printArea [data-id="b0"]')), 'and out of the printed sheet and key');
    await page.click('#tab-bank');
    await page.click('#bankList [data-id="b0"] button');
    eq(await getLS(page, 'fll_hidden_v1'), [], 'Unhide puts it back');
    await page.click('#bankList [data-id="b0"] button');
    // own rows
    await page.click('#addBtn');
    ok((await page.textContent('#addMsg')).includes('Write the sentence'), 'an empty sentence is refused with the reason');
    await page.fill('#newSentence', 'The printer coughed out one last page before it died.');
    await page.selectOption('#newDevice', 'personification');
    await page.fill('#newWhy', 'The printer coughs and dies like a person.');
    await page.click('#addBtn');
    const c = await getLS(page, 'fll_custom_v1');
    eq([c.length, c[0].sentence, c[0].device, c[0].why], [1, 'The printer coughed out one last page before it died.', 'personification', 'The printer coughs and dies like a person.'], 'an own row is stored');
    eq(await page.textContent('#bankCount'), '120', 'the count includes the own row');
    await page.click('#tab-name');
    await page.selectOption('#deviceSelect', 'personification');
    await page.selectOption('#gradeSelect', '7');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 5 · Grade 7', 'an own row is in every grade (4 built-in grade 7 + 1)');
    for (let i = 0; i < 4; i++) await page.click('#nextBtn');
    eq(await page.textContent('#view .fll-count'), 'Sentence 5 of 5 · Your own', 'the own row comes after the built-ins');
    await page.click('#revealBtn');
    eq(await page.textContent('#view .fll-why'), 'Why:The printer coughs and dies like a person.', 'its why is revealed');
    // a share link with the same row plus one more and a bad one
    const payload = { sentences: [{ sentence: 'The printer coughed out one last page before it died.', device: 'personification', why: '' },
      { sentence: 'Splash! The puddle soaked my socks.', device: 'onomatopoeia', why: 'Splash imitates the sound.' },
      { sentence: 'bad', device: 'nope' }] };
    const link = await page.evaluate(p => StateLink.buildShareUrl('figurative', p), payload);
    await page.goto(link); await page.waitForSelector('body[data-ready="yes"]');
    ok((await page.textContent('#shareNote')).startsWith('Added 1 from a shared bank, skipped 1 already listed'), 'a link adds what is new and skips what is listed: ' + await page.textContent('#shareNote'));
    const c2 = await getLS(page, 'fll_custom_v1');
    eq(c2.map(r => r.sentence), ['The printer coughed out one last page before it died.', 'Splash! The puddle soaked my socks.'], 'only the new sentence was stored; a row with an unknown device was dropped');
    eq(await getLS(page, 'fll_hidden_v1'), ['b0'], 'the hidden list is untouched');
    ok(!page.url().includes('figurative='), 'the link parameter is cleared');
    await page.click('#tab-bank');
    eq(await page.$$eval('#bankList .bank-row', ns => ns.filter(n => /yours/.test(n.textContent)).length), 2, 'two own sentences are listed');
    await page.click('#bankList .bank-row:last-child button');
    eq((await getLS(page, 'fll_custom_v1')).length, 1, 'Delete removes an own sentence');
    // the share sheet carries only own rows
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('fll_custom_v1')));
    ok(state.every(r => Object.keys(r).sort().join() === 'device,id,sentence,why'), 'an own record is { id, sentence, device, why }');
    await page.close();
  }

  // ---- legibility and layout ----------------------------------------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    const at = `${w}x${h}`;
    const minFont = sel => page.$$eval(sel, ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    for (const fs_ of [false, true]) {
      const where = `${at}${fs_ ? ' fullscreen' : ''}`;
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where}: F puts the stage on the projector`); }
      let bad = [], small = Infinity;
      for (let i = 0; i < ROWS.length; i++) {
        await page.keyboard.press('r');
        small = Math.min(small, await minFont('#view .fll-sentence, #view .fll-count, #view .fll-choices li, #view .fll-answer, #view .fll-answer *'));
        const b = await layout(page, '#view', '#stage', '.fll-choices li');
        if (b.length) bad.push(ROWS[i].id + ': ' + b[0]);
        await page.keyboard.press('ArrowRight');
      }
      if (w === 1280) ok(small >= 24, `${where}: the sentence, the chips and every line of the reveal are 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: every text line of every revealed row lies inside the stage, no lines overlap, no chips overlap`);
      if (fs_) {
        const fit = await page.$eval('#stage', n => n.scrollHeight <= n.clientHeight + 1);
        ok(fit, `${where}: the revealed stage fits the screen without scrolling`);
        await page.keyboard.press('f'); await settle(page, 200);
      }
    }
    await page.close();
  }

  // ---- 360px --------------------------------------------------------------------
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of ['name', 'sheet', 'bank']) {
      await page.click('#tab-' + t);
      if (t === 'name') await page.click('#revealBtn');
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `360px, ${t}: no sideways scroll`);
    }
    await page.close();
  }

  // ---- worksheet and printing ---------------------------------------------------
  {
    const page = await open();
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    const clipped = () => page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length);
    const ids = sel => page.$$eval(sel, ns => ns.map(n => n.dataset.id));
    const onPaper = async label => {
      await page.emulateMedia({ media: 'print' });
      eq(await clipped(), 0, `${label}: nothing on the sheet clips`);
      for (const [i, n] of [[1, 'worksheet'], [2, 'key']]) eq((await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`, i === 1 ? '.fll-devlist span' : null)).slice(0, 3), [], `${label}: on paper every text line of the ${n} lies inside its page and none overlap`);
      await page.emulateMedia({ media: null });
    };
    await page.click('#tab-sheet');
    eq(await ids('#sheetList li'), ROWS.slice(0, 8).map(r => r.id), 'the default worksheet: the first eight sentences');
    await page.click('#printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'a worksheet page and a key page');
    eq(await texts(page, '#printArea .fll-devlist span'), NAMES, 'the worksheet lists the ten devices at the top');
    eq(await ids('#printArea .fll-items > li'), ROWS.slice(0, 8).map(r => r.id), 'the worksheet carries the eight sentences');
    eq(await texts(page, '#printArea .fll-p-sentence'), ROWS.slice(0, 8).map(r => r.sentence), 'as written');
    ok(!(await page.$eval('#printArea .fll-items', (n, names) => names.some(x => n.textContent.includes(x + ':')), NAMES)), 'no answer on the worksheet');
    eq(await ids('#printArea .fll-key > li'), ROWS.slice(0, 8).map(r => r.id), 'and the key the same eight, in the same order');
    eq(await texts(page, '#printArea .fll-key > li'), ROWS.slice(0, 8).map(r => D(r.device).name + ': ' + r.why), 'each key line is the device and the why');
    eq(await pdf(), 2, 'eight sentences and their key are two PDF pages');
    await onPaper('eight');
    // twenty, mixed, idioms only
    await page.fill('#sheetCount', '20');
    await page.click('#printBtn');
    eq((await ids('#printArea .fll-items > li')).length, 20, 'twenty sentences');
    const twentyPages = await pdf();
    ok(twentyPages >= 3, `twenty sentences run on, with the key after (${twentyPages} pages)`);
    await onPaper('twenty');
    await page.check('#sheetMix');
    await page.click('#printBtn');
    const w = await ids('#printArea .fll-items > li');
    eq(w.length, 20, 'twenty sentences, mixed');
    eq(await ids('#printArea .fll-key > li'), w, 'the mixed worksheet and its key line up');
    eq(await ids('#sheetList li'), w, 'and the list on screen is the sheet printed');
    await page.selectOption('#deviceSelect', 'idiom');
    await page.click('#printBtn');
    eq((await ids('#printArea .fll-key > li')).sort(), ROWS.filter(r => r.device === 'idiom').map(r => r.id).sort(), 'the device filter narrows the sheet (twelve idioms)');
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printBtn');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'Ctrl+P builds the worksheet and key');
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    const s = await getLS(page, 'fll_settings_v1');
    eq([s.tab, s.sheetCount, s.sheetMix, s.paper, s.device], ['sheet', '20', true, 'a4', 'idiom'], 'the sheet settings are stored');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    await scan('name it');
    await page.click('#revealBtn'); await scan('name it revealed');
    await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#tab-sheet'); await scan('worksheet');
    await page.click('#tab-bank'); await scan('bank');
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-lab: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
