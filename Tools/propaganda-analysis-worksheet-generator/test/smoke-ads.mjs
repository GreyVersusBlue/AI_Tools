// smoke-ads.mjs — 083's built-in content and the three things H12 added
// (AI-170): the example worksheet, the technique reference poster and the
// "Spot the technique" projector view.
//
//   node Tools/propaganda-analysis-worksheet-generator/test/smoke-ads.mjs
//   (npm run test:propaganda)
//
// Pages this suite opens:
//   Tools/083-propaganda-analysis-worksheet-generator.html
//
// What it holds:
//   - pa-ads.js: 18 ads, every technique key exists in TECHNIQUES, exactly two
//     per technique, unique ids, a `why` on each; three Honors GT pairs with
//     two different known techniques; a poster line for each technique
//   - Load example saves "I Want YOU (example)" as a named worksheet with the
//     spec's source fields and level, and opening it twice does not overwrite
//     it; the answer key carries the sample responses (Transfer, the
//     discussion point, no Fear Appeal claim); the student worksheet does not
//   - the poster: nine entries with their definitions and example lines,
//     a one-page preview whose count is Chromium's PDF page count, light and
//     dark; the poster prints through window.print()
//   - Ctrl+P with nothing pressed prints the worksheet (beforeprint)
//   - the stage: one ad at a time, Reveal shows the right technique and its
//     why and marks the right chip, Next and Previous step and hide the
//     answer, the pairs set asks for two, Present puts it on stage and the
//     keys work there
//   - nothing the stage does writes localStorage
//   - axe finds nothing serious, with the answer showing and the preview open
//
// print() is stubbed. Nothing was printed on paper. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8955;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '083-propaganda-analysis-worksheet-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

// ---- the content pack, read in Node --------------------------------------------
const ctx = {}; ctx.window = ctx;
vm.runInNewContext(fs.readFileSync(path.join(SITE, 'Tools/propaganda-analysis-worksheet-generator/pa-ads.js'), 'utf8'), ctx);
const PA = ctx.PropagandaAds;
const KEYS = PA.TECHNIQUES.map(t => t.key);
eq(KEYS, ['bandwagon', 'testimonial', 'nameCalling', 'glittering', 'plainFolks', 'cardStacking', 'transfer', 'fear', 'repetition'], 'the nine techniques, in the page\'s order');
eq(PA.ADS.length, 18, 'eighteen ads');
ok(PA.ADS.every(a => KEYS.includes(a.technique)), 'every ad\'s technique is a key in TECHNIQUES');
eq(KEYS.map(k => PA.ADS.filter(a => a.technique === k).length), KEYS.map(() => 2), 'exactly two ads per technique');
eq(new Set(PA.ADS.concat(PA.PAIRS).map(a => a.id)).size, 21, 'every ad and pair has its own id');
ok(PA.ADS.concat(PA.PAIRS).every(a => a.text && a.why && a.why.length > 20), 'every ad has its words and a why');
eq(PA.PAIRS.length, 3, 'three Honors GT pairs');
ok(PA.PAIRS.every(p => p.techniques.length === 2 && p.techniques[0] !== p.techniques[1] && p.techniques.every(k => KEYS.includes(k))), 'each pair names two different known techniques');
ok(KEYS.every(k => typeof PA.POSTER_LINES[k] === 'string' && PA.POSTER_LINES[k].length > 10), 'a poster line for every technique');
ok(!PA.ADS.some(a => Object.values(PA.POSTER_LINES).some(l => l.includes(a.text))), 'no poster line gives a stage ad away');
eq(PA.EXAMPLE_DOC, { name: 'I Want YOU (example)', level: 'honors', source: { title: 'I Want YOU for U.S. Army', creator: 'James Montgomery Flagg', date: '1917', origin: 'Library of Congress, Prints and Photographs Division (public domain)', imageDataUrl: '' } }, 'the example is the spec\'s');
ok(/Transfer/.test(PA.SAMPLE.techniques) && /discussion point/i.test(PA.SAMPLE.techniques) && !/fear/i.test(PA.SAMPLE.techniques), 'the sample says Transfer and a discussion point, and claims no Fear Appeal');

// ---- the page --------------------------------------------------------------------
const server = await serve(PORT);
const browser = await launch();

async function open(theme = 'light', view = { width: 1280, height: 900 }) {
  const page = await prepPage(browser, BASE, view);
  await page.addInitScript(dark => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark && !sessionStorage.getItem('seeded')) { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); sessionStorage.setItem('seeded', '1'); }
  }, theme === 'dark');
  await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const text = (page, sel) => page.evaluate(s => document.querySelector(s).textContent.replace(/\s+/g, ' ').trim(), sel);

try {
  // ---- Load example -------------------------------------------------------------
  {
    const page = await open();
    await page.click('#exampleBtn');
    await settle(page, 100);
    const stored = await page.evaluate(() => ({
      list: JSON.parse(localStorage.getItem('propa:list')),
      doc: JSON.parse(localStorage.getItem('propa:data:I Want YOU (example)')),
      current: localStorage.getItem('propa:current'),
      fields: ['projName', 'srcTitle', 'srcCreator', 'srcDate', 'srcOrigin', 'levelSelect'].map(id => document.getElementById(id).value),
      option: document.getElementById('projSwitch').value,
    }));
    ok(stored.list.includes('I Want YOU (example)'), 'Load example: saved as a named worksheet');
    eq(stored.doc, PA.EXAMPLE_DOC, 'Load example: the stored worksheet is the example');
    eq(stored.current, 'I Want YOU (example)', 'Load example: and it is the current one');
    eq(stored.fields, ['I Want YOU (example)', 'I Want YOU for U.S. Army', 'James Montgomery Flagg', '1917', 'Library of Congress, Prints and Photographs Division (public domain)', 'honors'], 'Load example: the form shows it');
    eq(stored.option, 'I Want YOU (example)', 'Load example: the switcher shows it');
    ok(/Library of Congress/.test(await text(page, '#exampleHint')), 'Load example: the hint says where to get the image');
    // a teacher's edit is kept when Load example is pressed again
    await page.fill('#srcDate', '1917 (my note)');
    await page.dispatchEvent('#srcDate', 'change');
    await page.click('#exampleBtn');
    await settle(page, 100);
    eq(await page.inputValue('#srcDate'), '1917 (my note)', 'Load example again opens the saved one, not a fresh copy');
    await page.fill('#srcDate', '1917');
    await page.dispatchEvent('#srcDate', 'change');

    // the key carries the samples; the worksheet does not
    await page.click('#printKeyBtn');
    await settle(page, 100);
    const key = await text(page, '#printArea');
    eq((key.match(/Sample response:/g) || []).length, 6, 'the answer key has a sample response for each step');
    ok(/Transfer: Uncle Sam stands for the nation/.test(key), 'the key\'s sample names Transfer');
    ok(/Good discussion point/.test(key), 'the key calls the direct address a good discussion point');
    ok(!/Fear Appeal:/.test(key.split('Sample response:').slice(1).join(' ')), 'no sample claims Fear Appeal');
    await page.click('#printWorksheetBtn');
    await settle(page, 100);
    ok(!/Sample response/.test(await text(page, '#printArea')), 'the student worksheet has no samples');
    eq(await page.evaluate(() => window.__printCalls), 2, 'Print key and Print worksheet each print once');

    // another worksheet's key has no samples
    await page.evaluate(() => { window.prompt = () => 'Another one'; });
    await page.click('#newListBtn');
    await page.click('#printKeyBtn');
    await settle(page, 100);
    ok(!/Sample response/.test(await text(page, '#printArea')), 'a worksheet that is not the example gets no samples on its key');
    await page.context().close();
  }

  // ---- Ctrl+P with nothing pressed ----------------------------------------------
  {
    const page = await open();
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    ok(/Propaganda & Persuasion Analysis/.test(await text(page, '#printArea')), 'Ctrl+P with no button pressed prints the worksheet');
    await page.context().close();
  }

  // ---- after a poster preview is closed, Ctrl+P prints the worksheet again ----------------
  {
    const page = await open();
    await page.click('#previewPosterBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    ok(/Propaganda Techniques/.test(await text(page, '#printArea')), 'the poster preview shows the poster');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const t = await text(page, '#printArea');
    ok(/Propaganda & Persuasion Analysis/.test(t) && !/Propaganda Techniques/.test(t), 'after closing Preview poster, Ctrl+P prints the worksheet, not the poster');
    await page.context().close();
  }

  // ---- the poster ---------------------------------------------------------------
  for (const theme of ['light', 'dark']) {
    const page = await open(theme);
    await page.click('#previewPosterBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    await settle(page, 100);
    const pages = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
    eq(pages, 1, `poster ${theme}: the preview is one page`);
    const entries = await page.evaluate(() => [...document.querySelectorAll('#printArea .poster-entry')].map(e => [e.querySelector('h2').textContent, e.querySelector('.pdef').textContent, e.querySelector('.pex').textContent]));
    eq(entries.map(e => e[0]), PA.TECHNIQUES.map(t => t.label), `poster ${theme}: nine entries, one per technique`);
    ok(entries.every((e, i) => e[1] === PA.TECHNIQUES[i].def && e[2] === 'Example: ' + PA.POSTER_LINES[PA.TECHNIQUES[i].key]), `poster ${theme}: each with its definition and example line`);
    eq(await page.evaluate(() => window.__printCalls), 0, `poster ${theme}: the preview did not print`);
    if (theme === 'light') {
      const had = [];
      eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id).filter(id => !had.includes(id)), [], 'axe: nothing serious with the poster preview open');
    }
    await page.click('.pk-preview-print');
    await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
    eq(await page.evaluate(() => window.__printCalls), 1, `poster ${theme}: the preview's Print prints once`);
    const pdf = pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    eq(pdf, 1, `poster ${theme}: Chromium's PDF of it is one page`);
    await page.context().close();
  }

  // ---- Spot the technique ---------------------------------------------------------
  {
    const page = await open();
    const before = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
    const state = () => page.evaluate(() => ({
      count: document.getElementById('spotCount').textContent,
      ad: document.getElementById('spotAd').textContent,
      q: document.getElementById('spotQ').textContent,
      shown: !document.getElementById('spotAnswer').hidden,
      label: document.getElementById('spotLabel').textContent,
      why: document.getElementById('spotWhy').textContent,
      right: [...document.querySelectorAll('#spotChips li.right')].map(l => l.textContent),
      chips: document.querySelectorAll('#spotChips li').length,
    }));
    let s = await state();
    eq([s.count, s.ad, s.q, s.shown, s.right, s.chips], ['Ad 1 of 18', PA.ADS[0].text, 'Which technique?', false, [], 9], 'stage: the first ad, the question, nine choices, no answer');
    await page.click('#spotRevealBtn');
    s = await state();
    eq([s.shown, s.label, s.right, s.why], [true, 'Bandwagon', ['Bandwagon'], 'Why: ' + PA.ADS[0].why], 'stage: Reveal shows the technique, marks it and says why');
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('spotAnswer')).display !== 'none'), 'stage: and the answer is visible');
    await page.click('#spotNextBtn');
    s = await state();
    eq([s.count, s.ad, s.shown, s.right], ['Ad 2 of 18', PA.ADS[1].text, false, []], 'stage: Next shows the next ad with the answer hidden');
    // step through all of them, checking each reveal against the data
    let allRight = true;
    for (let i = 1; i < 18; i++) {
      await page.click('#spotRevealBtn');
      const r = await state();
      const want = PA.TECHNIQUES.find(t => t.key === PA.ADS[i].technique).label;
      if (r.ad !== PA.ADS[i].text || r.label !== want || r.right.join() !== want) allRight = false;
      if (i < 17) await page.click('#spotNextBtn');
    }
    ok(allRight, 'stage: every one of the 18 ads reveals its own technique');
    ok(await page.evaluate(() => document.getElementById('spotNextBtn').disabled), 'stage: Next is off on the last ad');
    await page.click('#spotPrevBtn');
    s = await state();
    eq([s.count, s.shown], ['Ad 17 of 18', false], 'stage: Previous steps back and hides the answer');

    await page.selectOption('#spotSet', 'pairs');
    s = await state();
    eq([s.count, s.ad, s.q], ['Ad 1 of 3', PA.PAIRS[0].text, 'Which two techniques?'], 'stage: the Honors GT set asks for two');
    await page.click('#spotRevealBtn');
    s = await state();
    eq([s.label, s.right], ['Bandwagon + Testimonial', ['Bandwagon', 'Testimonial']], 'stage: and reveals both');

    await page.selectOption('#spotSet', 'ads');
    await page.click('#spotShuffleBtn');
    s = await state();
    ok(s.count === 'Ad 1 of 18' && PA.ADS.some(a => a.text === s.ad) && !s.shown, 'stage: Shuffle starts again from the first place');

    // on stage
    await page.click('#spotPresentBtn');
    await settle(page, 200);
    ok(await page.evaluate(() => document.getElementById('spotStage').classList.contains('is-fullscreen')), 'stage: Present puts it on stage');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('r');
    ok((await state()).shown, 'stage: R reveals on stage');
    await page.keyboard.press('ArrowRight');
    s = await state();
    eq([s.count, s.shown], ['Ad 2 of 18', false], 'stage: the right arrow moves on');
    await page.keyboard.press('ArrowLeft');
    eq((await state()).count, 'Ad 1 of 18', 'stage: the left arrow moves back');
    await page.click('#spotRevealBtn');
    eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], 'axe: nothing serious on stage with the answer showing');
    await page.evaluate(() => window.__spotStage.exit());
    await settle(page, 200);
    ok(!await page.evaluate(() => document.getElementById('spotStage').classList.contains('is-fullscreen')), 'stage: and leaves it');
    eq(await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage))), before, 'stage: nothing it did was stored');
    await page.context().close();
  }

  // ---- the whole page, dark, with the answer showing ------------------------------
  {
    const page = await open('dark');
    await page.click('#exampleBtn');
    await page.click('#spotRevealBtn');
    eq((await a11yScan(page, { impact: 'serious' })).map(v => v.id), [], 'axe (dark): nothing serious with the example loaded and an answer showing');
    await page.context().close();
  }
  // ---- AI-458: saved work is never written over (New, a share link, Rename, a damaged save, Delete) and Ctrl+P after a closed preview ----
  {
    const T = { file: '083-propaganda-analysis-worksheet-generator.html', p: 'propa:', def: 'New Worksheet', nu: '#newListBtn', del: '#delListBtn', share: 'analysis', edit: null, preview: '#previewPosterBtn',
      rec: n => (({ name: n, level: 'academic', source: { title: 'REALMARK', creator: '', date: '', origin: '', imageDataUrl: '' } })) };
    const N80 = 'N'.repeat(80), N81 = N80 + 'X';
    const seedOf = (saves, current) => {
      const o = [[T.p + 'list', JSON.stringify(saves.map(s => s.name))]];
      saves.forEach(s => o.push([T.p + 'data:' + s.name, s.raw != null ? s.raw : JSON.stringify(T.rec(s.name))]));
      o.push([T.p + 'current', current || saves[0].name]);
      return o;
    };
    const swOpen = async (pairs, url, answer) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      pg.on('dialog', d => d.accept(answer));
      await pg.addInitScript(ps => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; }, pairs);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const real = (pg, name) => pg.evaluate(k => (localStorage.getItem(k) || '').includes('REALMARK'), T.p + 'data:' + name);
    const stored = (pg, name) => pg.evaluate(k => localStorage.getItem(k), T.p + 'data:' + name);
    const edit = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    let pg = await swOpen(seedOf([{ name: 'Mine' }]), null, 'Mine');
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is saved does not write over it');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), null, N80);
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, N80), 'saved work: New typed with an 80-character saved name does not write over it');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: and it is a second save');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'Other' }]));
    const link = await pg.evaluate(([p, param, n]) => { const d = JSON.parse(localStorage.getItem(p + 'data:Other').replace(/REALMARK/g, 'ARRIVAL')); d.name = n; return StateLink.buildShareUrl(param, d, { base: location.href.split('?')[0] }); }, [T.p, T.share, N80]);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), link);
    ok(await real(pg, N80), 'saved work: a share link named like an 80-character saved name does not write over it');
    ok((await pg.$eval('#projName', i => i.value)) !== N80, 'saved work: the arrival opens under another name');
    await pg.context().close();
    for (const [label, saves, current] of [
      ['a damaged current save', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Bad'],
      ['a damaged first save and no current one', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Gone'] ]) {
      pg = await swOpen(seedOf(saves, current));
      await edit(pg);
      ok(await real(pg, T.def), `saved work: ${label} does not open a blank over the real "${T.def}"`);
      eq(await stored(pg, 'Bad'), '{{{', `saved work: ${label} stays stored as it was`);
      await pg.context().close();
    }
    pg = await swOpen(seedOf([{ name: T.def, raw: '{{{' }], T.def));
    await edit(pg);
    eq(await stored(pg, T.def), '{{{', 'saved work: a damaged save is not written over by the blank that opens');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: the blank has its own name');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: T.def }], 'A'));
    await pg.click(T.del); await settle(pg, 150);
    ok(await real(pg, T.def), `saved work: Delete, with a damaged save first, does not open a blank over the real "${T.def}"`);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }, { name: 'Z' }], 'Z'));
    await pg.fill('#projName', N81); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 150);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 200); await edit(pg);
    ok(await real(pg, N80), 'saved work: Rename to a name whose first 80 characters are a saved name does not write over it');
    await pg.context().close();
    // a save that cannot be read is not opened from the menu, and says so
    const LONG = 'W'.repeat(80);
    pg = await swOpen(seedOf([{ name: 'A' }, { name: LONG, raw: '{{{' }], 'A'));
    await pg.selectOption('#projSwitch', LONG); await settle(pg, 150);
    eq(await stored(pg, LONG), '{{{', 'saved work: choosing a damaged save leaves it stored');
    eq(await pg.$eval('#projName', i => i.value), 'A', 'saved work: and the page stays on the save that was open');
    for (const [vw, vh] of [[360, 740], [1024, 768], [1280, 720], [1920, 1080]]) {
      await pg.setViewportSize({ width: vw, height: vh }); await settle(pg, 150);
      const sw = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `saved work: the note naming an 80-character damaged save stays inside the page at ${vw} wide (scrollWidth ${sw[0]}, clientWidth ${sw[1]})`);
    }
    await pg.context().close();
    // Ctrl+P after a closed preview prints the current sheet, not the one the preview built
    pg = await swOpen(seedOf([{ name: 'Mine' }]));
    await pg.click(T.preview); await settle(pg, 300);
    await pg.keyboard.press('Escape'); await settle(pg, 300);
    await pg.evaluate(() => { document.getElementById('printArea').textContent = 'STALE SHEET'; window.dispatchEvent(new Event('beforeprint')); });
    ok(!(await pg.$eval('#printArea', a => a.textContent)).includes('STALE SHEET'), 'saved work: Ctrl+P after a closed preview builds the current sheet');
    await pg.context().close();
  }
  // ---- AI-458 fix pass: a junk list key never stops the page, the menu is rebuilt from the records, Rename never loses the old record ----
  {
    const T = { note: '#shareNote', file: '083-propaganda-analysis-worksheet-generator.html', p: 'propa:', edit: null, rec: n => (({ name: n, level: 'academic', source: { title: 'REALMARK', creator: '', date: '', origin: '', imageDataUrl: '' } })) };
    const raw0 = n => JSON.stringify(T.rec(n));
    const open2 = async (pairs, init, url) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
      pg.on('dialog', d => d.accept());
      await pg.addInitScript(([ps, init]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; if (init) (0, eval)(init); }, [pairs, init || null]);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const edit2 = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    const listOf = pg => pg.evaluate(p => { try { return JSON.parse(localStorage.getItem(p + 'list')); } catch (e) { return 'unreadable'; } }, T.p);
    const get2 = (pg, k) => pg.evaluate(k => localStorage.getItem(k), k);
    for (const junk of ['{"a":1}', 'null', '"text"', '[1,2', '7', '[null]', '[["A"]]', '[1,null,{},"A"]', '[]', 'MISSING']) {
      const pg = await open2([...(junk === 'MISSING' ? [] : [[T.p + 'list', junk]]), [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      ok(!pg.__errs.length, `fix pass: a list key holding ${junk} does not stop the page (${pg.__errs[0] || ''})`);
      eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass: with ${junk} as the list, the current save still opens`);
      await edit2(pg);
      const l = await listOf(pg);
      ok(Array.isArray(l) && l.indexOf('A') > -1 && l.indexOf('B') > -1, `fix pass: with ${junk} as the list, the next save rebuilds the menu from the records (got ${JSON.stringify(l)})`);
      eq(await get2(pg, T.p + 'data:B'), raw0('B'), `fix pass: with ${junk} as the list, a record that was not open is byte-identical`);
      await pg.context().close();
    }
    {
      const pg = await open2([[T.p + 'list', JSON.stringify(['B', 'A'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      await edit2(pg);
      eq(await listOf(pg), ['B', 'A'], 'fix pass: a readable list keeps its order');
      await pg.context().close();
    }
    {
      // storage that refuses a key it has not stored before (full): the old record survives a Rename byte for byte
      const full = "const _s = Storage.prototype.setItem; window.__full = false; Storage.prototype.setItem = function (k, v) { if (window.__full && this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], full);
      await pg.evaluate(() => { window.__full = true; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq(await get2(pg, T.p + 'data:A'), raw0('A'), 'fix pass: Rename with storage full leaves the old record byte-identical');
      eq(await get2(pg, T.p + 'data:Renamed'), null, 'fix pass: and writes nothing under the new name');
      eq(await pg.$eval('#projName', i => i.value), 'A', 'fix pass: and the name is put back in the box');
      eq(await listOf(pg), ['A', 'Z'], 'fix pass: and the list is as it was');
      ok(/could not rename/i.test(await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)), 'fix pass: and the page says so');
      await pg.evaluate(() => { window.__full = false; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq([await get2(pg, T.p + 'data:A'), (await get2(pg, T.p + 'data:Renamed')) !== null, await listOf(pg)], [null, true, ['Renamed', 'Z']], 'fix pass: with room, Rename moves the record (old gone, new there, the new name takes the old one in the list)');
      await pg.context().close();
    }
    // AI-460: fail each setItem of a Rename in turn; whenever it cannot finish everything is as it was
    for (let k = 1; k <= 5; k++) {
      const stub = "const _s = Storage.prototype.setItem; window.__failN = 0; window.__cnt = 0; Storage.prototype.setItem = function (kk, v) { if (window.__failN && ++window.__cnt === window.__failN) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, kk, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], stub);
      const before = await pg.evaluate(([l, c, d]) => [localStorage.getItem(l), localStorage.getItem(c), localStorage.getItem(d)], [T.p + 'list', T.p + 'current', T.p + 'data:A']);
      await pg.evaluate(n => { window.__cnt = 0; window.__failN = n; }, k);
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 300);
      await pg.evaluate(() => { window.__failN = 0; });
      const nt = await pg.evaluate(sel => document.querySelector(sel).textContent, T.note);
      const keys = await pg.evaluate(d => Object.keys(localStorage).filter(x => x.indexOf(d) === 0).sort(), T.p + 'data:');
      const after = await pg.evaluate(([l, c]) => [localStorage.getItem(l), localStorage.getItem(c)], [T.p + 'list', T.p + 'current']);
      if (/could not rename/i.test(nt)) {
        eq(await get2(pg, T.p + 'data:A'), before[2], `fix pass 2: rename write ${k} refused: the old record is byte-identical`);
        eq(await get2(pg, T.p + 'data:Renamed'), null, `fix pass 2: rename write ${k} refused: no second copy`);
        eq(after, [before[0], before[1]], `fix pass 2: rename write ${k} refused: the list and the pointer are as they were`);
        eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass 2: rename write ${k} refused: the name is back in the box`);
      } else {
        eq(keys, [T.p + 'data:Renamed', T.p + 'data:Z'], `fix pass 2: rename write ${k}: finished with one record under the new name and none under the old`);
        eq(JSON.parse(after[0]), ['Renamed', 'Z'], `fix pass 2: rename write ${k}: the new name takes the old name's place in the list`);
        eq(after[1], 'Renamed', `fix pass 2: rename write ${k}: the pointer follows`);
      }
      await pg.context().close();
    }
    // AI-460: a shared link that cannot be saved is not reported as loaded
    {
      let pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']]);
      const link = await pg.evaluate(([prm, rec]) => { const d = JSON.parse(rec); d.name = 'Fresh arrival'; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, ['analysis', raw0('Other')]);
      await pg.context().close();
      const full = "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']], full, link);
      const nt = (await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)).trim();
      ok(/could not save/i.test(nt) && !/^Loaded/.test(nt), `fix pass 2: a share link with storage full is not reported as loaded (note: ${JSON.stringify(nt)})`);
      await pg.context().close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
