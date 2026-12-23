// smoke-cer.mjs — the page of 111 CER / Argument Paragraph Builder (E16), driven in Chromium.
//
//   node Tools/cer-paragraph-builder/test/smoke-cer.mjs   (npm run test:cer-paragraph)
//
// Pins: a first visit (one evidence box, the legend, the sample bar, an empty preview); the sample loads and
// clears; the preview keeps the order and the marks with 0, 1, 2 and 3 pieces of evidence, and a stem picked
// from a menu changes it; each family's box has its own left-border style and tint over the card's fill, in
// light and dark; everything survives a reload, in cer: keys only; Copy gives the plain paragraph; Present
// shows the paragraph large and Exit closes it; the blank organizer is ONE portrait Letter page in Chromium's PDF with three
// evidence boxes and its stems on or off; the finished paragraph prints marked and plain, and Ctrl+P with no
// button prints it; on paper the four families keep four border styles; a ?cer= link round-trips as a new
// paragraph, never over one, and its text stays text; a junk link is refused; axe finds nothing serious, light
// and dark, and on Present. print() and the clipboard are stubbed.
//
// Port 8911. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8911;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/111-cer-argument-builder.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* keep the real one */ }
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function press(page, sel) { await page.click(sel.startsWith('#') || sel.startsWith('[') || sel.includes(' ') ? sel : '#' + sel); await settle(page, 100); }
const marks = (page, root = '#preview') => page.$$eval(root + ' .part', ps => ps.map(p => [p.dataset.kind, p.querySelector('.chip').textContent]));
const sheet = page => page.evaluate(() => {
  const s = document.querySelector('#printArea .cer-sheet');
  return s ? { boxes: [...s.querySelectorAll('.sbox .chip')].map(c => c.textContent), stems: s.querySelectorAll('.stems').length, parts: s.querySelectorAll('.para .part').length, plain: (s.querySelector('.plain') || {}).textContent || '', text: s.textContent } : null;
});
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const store = doc => [['cer:list', JSON.stringify([doc.name])], ['cer:current', doc.name], ['cer:data:' + doc.name, JSON.stringify(doc)]];
const borders = (page, sel) => page.$$eval(sel, bs => bs.map(b => { const c = getComputedStyle(b); return [b.id || b.className, c.borderLeftStyle, c.borderLeftWidth, c.borderLeftColor, c.backgroundColor]; }));

try {
  console.log('111 CER / Argument Paragraph Builder: first visit, sample, evidence 0-3, stems, borders, storage, copy, Present, prints, share, a11y');

  // ---- a first visit, the sample ----
  {
    const page = await open();
    eq(await page.$$eval('#boxes .cer-box', b => b.map(x => x.id)), ['box-question', 'box-claim', 'box-evidence', 'box-reasoning', 'box-counterclaim', 'box-rebuttal'], 'six boxes in order');
    eq(await page.$$eval('#pieces textarea', t => t.length), 1, 'one evidence box to start');
    eq(await page.$$eval('#legend .chip', c => c.map(x => x.textContent)), ['Claim', 'Evidence', 'Reasoning', 'Counterclaim and rebuttal'], 'the legend names the four families');
    ok((await page.$eval('#preview', p => p.textContent)).includes('appears here'), 'the preview says where the paragraph will appear');
    eq(await page.$$eval('#stem-claim option', o => o.length), 6, 'a stem menu: (no stem) and five stems');
    ok(await page.isVisible('[data-sample-bar] button:has-text("Load a sample paragraph")'), 'the sample bar offers the sample');
    await press(page, '[data-sample-bar] button:has-text("Load a sample paragraph")');
    eq(await marks(page), [['claim', 'Claim'], ['evidence', 'Evidence 1'], ['evidence', 'Evidence 2'], ['reasoning', 'Reasoning'], ['counterclaim', 'Counterclaim'], ['rebuttal', 'Rebuttal']], 'the sample: six marked sentences in order');
    ok((await page.$eval('#previewQ', q => q.textContent)).includes('made-up'), 'its question says it is made up');
    eq(await page.$eval('#projName', i => i.value), 'New paragraph', 'the sample does not rename the paragraph');
    await press(page, '[data-sample-bar] button:has-text("Clear sample")');
    eq([await marks(page), await page.$eval('#f-claim', t => t.value), await page.$$eval('#pieces textarea', t => t.length)], [[], '', 1], 'Clear sample empties it again');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- 0, 1, 2, 3 pieces of evidence; stems; storage ----
  {
    const page = await open();
    await page.fill('#f-question', 'Should recess be longer?');
    await page.fill('#f-claim', 'Recess should be longer.');
    await page.fill('#f-reasoning', 'Rested students learn more.');
    await page.fill('#f-counterclaim', 'Class time would be lost.');
    await page.fill('#f-rebuttal', 'Focused time is worth more.');
    await settle(page, 50);
    eq((await marks(page)).map(m => m[0]), ['claim', 'reasoning', 'counterclaim', 'rebuttal'], '0 pieces of evidence (one empty box): the order holds');
    await page.fill('#ev0', 'A made-up study found students focus better after play.');
    await page.fill('#evSrc0', 'a made-up study');
    await settle(page, 50);
    eq(await marks(page), [['claim', 'Claim'], ['evidence', 'Evidence'], ['reasoning', 'Reasoning'], ['counterclaim', 'Counterclaim'], ['rebuttal', 'Rebuttal']], '1 piece: unnumbered, after the claim');
    await press(page, 'addEvidenceBtn');
    eq(await page.evaluate(() => document.activeElement.id), 'ev1', 'Add evidence puts the cursor in the new box');
    await page.keyboard.type('Teachers in the made-up survey agreed.');
    await settle(page, 50);
    eq((await marks(page)).map(m => m[1]), ['Claim', 'Evidence 1', 'Evidence 2', 'Reasoning', 'Counterclaim', 'Rebuttal'], '2 pieces: numbered, in order');
    await press(page, 'addEvidenceBtn');
    await page.fill('#ev2', 'Lunch lines move faster.');
    await settle(page, 50);
    eq((await marks(page)).map(m => m[1]), ['Claim', 'Evidence 1', 'Evidence 2', 'Evidence 3', 'Reasoning', 'Counterclaim', 'Rebuttal'], '3 pieces: numbered, in order');
    ok(await page.$eval('#addEvidenceBtn', b => b.disabled), 'and no fourth');
    const sentences = await page.$$eval('#preview .part', ps => ps.map(p => p.lastChild.textContent));
    eq(sentences.slice(0, 4), ['My claim is that recess should be longer.', 'For example, a made-up study found students focus better after play (a made-up study).', 'Also, teachers in the made-up survey agreed.', 'In addition, lunch lines move faster.'], 'stems, the source and the openers in the sentences');
    await page.selectOption('#stem-claim', 'I believe that ...'); await settle(page, 50);
    eq(await page.$eval('#preview .part', p => p.lastChild.textContent), 'I believe that recess should be longer.', 'a stem picked from the menu changes the preview');
    await page.selectOption('#stem-rebuttal', ''); await settle(page, 50);
    eq(await page.$eval('#preview .part:last-child', p => p.lastChild.textContent), 'Focused time is worth more.', '(no stem) leaves the text alone');
    await press(page, 'evRemove1');
    eq((await marks(page)).map(m => m[1]).slice(1, 3), ['Evidence 1', 'Evidence 2'], 'removing the middle piece renumbers the rest');
    await press(page, 'copyBtn');
    ok(/^I believe that recess should be longer\. For example, .* Focused time is worth more\.$/.test(await page.evaluate(() => window.__copied)), 'Copy gives the plain paragraph');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#f-question', t => t.value), await page.$eval('#stem-claim', s => s.value), await page.$eval('#stem-rebuttal', s => s.value), await page.$$eval('#pieces textarea', t => t.length), await page.$eval('#evSrc0', i => i.value)],
      ['Should recess be longer?', 'I believe that ...', '', 2, 'a made-up study'], 'the question, the stems, the evidence and its source come back after a reload');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
    ok(keys.length && keys.every(k => /^cer:(list|current|data:.+)$/.test(k)), 'the page stores only cer: keys (' + keys.join(', ') + ')');

    // ---- the boxes: a border style and tint of their own, the fill the card's ----
    const light = await borders(page, '#boxes .cer-box');
    eq(light.map(b => [b[0], b[1], b[2]]), [['box-question', 'solid', '6px'], ['box-claim', 'solid', '6px'], ['box-evidence', 'double', '6px'], ['box-reasoning', 'dashed', '6px'], ['box-counterclaim', 'dotted', '6px'], ['box-rebuttal', 'dotted', '6px']], 'a 6 px left border: solid, double, dashed, dotted');
    eq(new Set(light.slice(1, 5).map(b => b[3])).size, 4, 'four tints');
    const card = await page.evaluate(() => getComputedStyle(document.querySelector('.card')).backgroundColor);
    ok(light.every(b => b[4] === card), 'every box keeps the card\'s fill');

    // ---- Present ----
    await press(page, 'presentBtn');
    ok(await page.$eval('#presentStage', s => s.classList.contains('active')), 'Present opens');
    eq([(await marks(page, '#presentContent')).length, await page.$eval('.present-q', h => h.textContent)], [6, 'Should recess be longer?'], 'it shows the question and the six marked sentences');
    const big = await page.$eval('#presentContent .para', p => parseFloat(getComputedStyle(p).fontSize));
    ok(big >= 28, 'large (' + big + 'px)');
    await press(page, 'presentExitBtn');
    ok(!(await page.$eval('#presentStage', s => s.classList.contains('active'))), 'Exit closes it');

    // ---- prints ----
    await press(page, 'printFilledBtn');
    const f = await sheet(page);
    eq([f.parts, await page.evaluate(() => window.__printCalls)], [6, 1], 'the finished paragraph: six marked sentences, and it prints');
    ok(f.plain.startsWith('I believe that recess should be longer.') && f.text.includes('Question: Should recess be longer?'), 'then the paragraph plain, under its question');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq((await sheet(page)).parts, 6, 'Ctrl+P with no button pressed prints the finished paragraph');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- the blank organizer: one page; stems on and off; three evidence boxes; greyscale ----
  {
    const page = await open();
    await page.selectOption('#blankEvidence', '3');
    await press(page, 'printBlankBtn');
    let b = await sheet(page);
    eq(b.boxes, ['Question', 'Claim', 'Evidence 1', 'Evidence 2: Also, ...', 'Evidence 3: In addition, ...', 'Reasoning', 'Counterclaim', 'Rebuttal'], 'the blank organizer: every box, three for evidence, the later two with their openers');
    eq(b.stems, 5, 'with the five stems printed under each part');
    ok(b.text.includes('My claim is that ...') && b.text.includes('In addition, ...'), 'the stems are the list\'s');
    let pdf = await pdfOf(page);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 612 792]']], 'Chromium\'s PDF of it is one portrait Letter page');
    const print = await page.$$eval('#printArea .sbox', bs => bs.map(x => getComputedStyle(x).borderLeftStyle));
    eq(print, ['solid', 'solid', 'double', 'double', 'double', 'dashed', 'dotted', 'dotted'], 'on paper each family keeps its border style, so greyscale still tells them apart');
    await page.emulateMedia({ media: 'screen' });
    await page.uncheck('#printStems');
    await page.selectOption('#blankEvidence', '1');
    await press(page, 'printBlankBtn');
    b = await sheet(page);
    eq([b.stems, b.boxes.filter(x => /Evidence/.test(x))], [0, ['Evidence']], 'stems off, one evidence box');
    pdf = await pdfOf(page);
    eq(pdfPages(pdf), 1, 'and one page');
    await page.context().close();
  }

  // ---- share: a ?cer= link round-trips as a new paragraph ----
  {
    const page = await open();
    await press(page, '[data-sample-bar] button:has-text("Load a sample paragraph")');
    const link = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('cer:data:' + localStorage.getItem('cer:current')));
      d.claim = '<img src=x onerror="window.__xss=1">Our day should start later.';
      return StateLink.buildShareUrl('cer', d, { base: location.href.split('?')[0] });
    });
    await page.context().close();
    const p2 = await open({ url: link, store: store({ name: 'New paragraph', question: 'Mine', claim: 'Mine.', evidence: [] }) });
    eq(await p2.$eval('#projName', i => i.value), 'New paragraph (2)', 'an arrival is saved under a free name, never over a paragraph with its name');
    eq((await marks(p2)).length, 6, 'every part came through');
    ok((await p2.$eval('#preview .part', p => p.textContent)).includes('<img src=x'), 'and a claim from a link is text');
    await press(p2, 'printFilledBtn');
    await press(p2, 'presentBtn');
    eq([await p2.evaluate(() => window.__xss || 0), await p2.$$eval('#printArea img, #presentContent img, #preview img', i => i.length)], [0, 0], 'it stays text on the sheet, on Present and in the preview');
    await press(p2, 'presentExitBtn');
    ok(!/[?&]cer=/.test(p2.url()), 'the link parameter is taken off the address');
    await p2.selectOption('#projSwitch', 'New paragraph'); await settle(p2, 100);
    eq(await p2.$eval('#f-question', t => t.value), 'Mine', 'the paragraph already here is unchanged');
    await p2.context().close();
    const p3 = await open({ url: URL + '?cer=not-a-real-link' });
    ok((await p3.$eval('#note', n => n.textContent)).length > 0 && await p3.$eval('#note', n => n.classList.contains('error')), 'a junk link is refused with a message');
    eq(await p3.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cer:data:')).length), 0, 'and saves nothing');
    await p3.context().close();
  }

  // ---- dark: the tints change, the fills stay the card's; axe, light and dark, and on Present ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await press(page, '[data-sample-bar] button:has-text("Load a sample paragraph")');
    if (dark) {
      const d = await borders(page, '#boxes .cer-box');
      const card = await page.evaluate(() => getComputedStyle(document.querySelector('.card')).backgroundColor);
      ok(d.every(b => b[4] === card) && new Set(d.slice(1, 5).map(b => b[3])).size === 4, 'dark: four tints, every fill the card\'s');
      ok(!d.some(b => b[3] === 'rgb(31, 95, 168)'), 'dark uses its own tint values');
    }
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await press(page, 'presentBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on Present (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
  // ---- AI-458: saved work is never written over (New, a share link, Rename, a damaged save, Delete) and Ctrl+P after a closed preview ----
  {
    const T = { file: '111-cer-argument-builder.html', p: 'cer:', def: 'New paragraph', nu: '#newBtn', del: '#delBtn', share: 'cer', edit: '#f-claim', preview: '#previewBlankBtn',
      rec: n => (({ name: n, question: 'REALMARK', claim: 'c', evidence: [{ text: '', source: '' }] })) };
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
    const T = { note: '#note', file: '111-cer-argument-builder.html', p: 'cer:', edit: '#f-claim', rec: n => (({ name: n, question: 'REALMARK', claim: 'c', evidence: [{ text: '', source: '' }] })) };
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
      const link = await pg.evaluate(([prm, rec]) => { const d = JSON.parse(rec); d.name = 'Fresh arrival'; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, ['cer', raw0('Other')]);
      await pg.context().close();
      const full = "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']], full, link);
      const nt = (await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)).trim();
      ok(/could not save/i.test(nt) && !/^Loaded/.test(nt), `fix pass 2: a share link with storage full is not reported as loaded (note: ${JSON.stringify(nt)})`);
      await pg.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
