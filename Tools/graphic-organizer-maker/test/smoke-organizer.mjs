// smoke-organizer.mjs — the page of 120 Graphic Organizer Maker (G31), driven in Chromium.
//
//   node Tools/graphic-organizer-maker/test/smoke-organizer.mjs   (npm run test:organizer)
//
// Pins: a first visit stores nothing; each of the thirteen types (the seven added in WE15 are pinned further in
// smoke-new-organizers.mjs) renders from its example (the Venn diagram's
// two ellipses and three regions, the T-chart's rows, the cause-and-effect pairs and arrows, the sequence's
// steps and arrows wrapping after four, the KWL columns, the main idea and its details), with the form
// walked from GoCore.fieldsOf; typing in a heading or an item updates the preview and the saved record;
// Add and Remove change the organizer; saves round-trip through a reload, and New, switching, Rename and
// Delete keep go_list_v1, go_current_v1 and go_data_v1: in step; "Type in the boxes" makes the items
// editable on the preview and what is typed there reaches the form and the save; printing (print()
// stubbed): a blank Venn diagram has two ellipses and writing lines and no typed text and is one PDF page,
// two to a page gives two half sheets on one page for every type blank and filled, nothing in the sheet
// has overflow hidden, A4 is the paper setPage() writes; Ctrl+P builds the sheet; Preview pages opens the
// kit's dialog; fullscreen at 1280x720 puts every item and heading at 28px or more and F toggles it; and
// axe finds nothing serious in each type, light and dark, with "Type in the boxes" on and in fullscreen.
// Nothing was printed on paper.
//
// Port 8985. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8985;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/120-graphic-organizer-maker.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['Tools/graphic-organizer-maker/go-core.js', 'Tools/graphic-organizer-maker/go-examples.js']) {
  vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
}
const C = ctx.GoCore, EX = ctx.GoExamples;
const fixture = (type, extra = {}) => JSON.parse(JSON.stringify(C.clean(Object.assign({}, EX[type], { type }, extra))));

const server = await serve(PORT);
const browser = await launch();

/* docs: [[name, doc], ...] stored before the page loads (once per page) */
async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, docs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (docs && !sessionStorage.getItem('go-seeded')) {
      localStorage.setItem('go_list_v1', JSON.stringify(docs.map(d => d[0])));
      localStorage.setItem('go_current_v1', docs[0][0]);
      docs.forEach(d => localStorage.setItem('go_data_v1:' + d[0], JSON.stringify(d[1])));
      sessionStorage.setItem('go-seeded', '1');
    }
  }, [!!opts.dark, opts.docs || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); }
  return o;
});
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
const viewTexts = page => page.$$eval('#view .go-text', ns => ns.map(n => n.textContent));

/* AI-189b: every box of text (or writing line) in each Venn region of `scope`, as fractions of its
   diagram's box, with each corner tested against the region with GoCore.vennInside(). A region cut off
   at the smallest size (.go-full) is tested by its own box, which is all that shows. */
async function vennBoxes(page, scope) {
  return page.$$eval(scope + ' .go-venn', vs => vs.flatMap(v => {
    const V = v.getBoundingClientRect();
    return [...v.querySelectorAll('.go-region')].map(reg => {
      const full = reg.classList.contains('go-full');
      const els = full ? [reg] : [...reg.children].flatMap(c => c.classList.contains('go-lines') ? [...c.children] : [c]);
      return {
        part: reg.dataset.part, full, size: parseFloat(getComputedStyle(reg).fontSize),
        boxes: els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((n, i) => i % 2 ? (n - V.top) / V.height : (n - V.left) / V.width); })
      };
    });
  }));
}
function vennInside(regions, label) {
  ok(regions.length > 0 && regions.length % 3 === 0, `${label}: three regions per diagram (${regions.length})`);
  for (const r of regions) {
    const bad = r.boxes.filter(([l, t, rr, b]) => ![[l, t], [rr, t], [l, b], [rr, b]].every(([x, y]) => C.vennInside(r.part, x, y)));
    ok(r.boxes.length > 0 && bad.length === 0, `${label} ${r.part}: every corner of its ${r.boxes.length} box(es) is inside its region${bad.length ? ' (outside: ' + JSON.stringify(bad.map(b => b.map(n => +n.toFixed(3)))) + ')' : ''}`);
  }
}

try {
  // ---- a first visit ------------------------------------------------------------
  {
    const page = await open();
    eq(Object.keys(await stored(page)), [], 'a first visit stores nothing');
    eq(await page.$eval('#typeSelect', s => s.value), 'venn', 'it opens on a Venn diagram');
    eq(await page.$$eval('#view .go-venn ellipse', n => n.length), 2, 'two ellipses');
    eq(await page.$$eval('#fields input, #fields textarea', n => n.length), C.fieldsOf('venn').length, 'the form has every field of a Venn diagram');
    ok(await page.$eval('#countRow', e => e.hidden), 'a Venn diagram has no Add button');
    ok((await page.textContent('#savedSelect')).includes('not saved yet'), 'the unsaved organizer says so');
    ok(await page.$eval('#deleteBtn', b => b.disabled), 'nothing to delete yet');

    // typing updates the preview and saves
    await page.fill('#fields textarea[data-key="both"]', 'Alive\nGrow');
    await settle(page, 50);
    eq((await viewTexts(page))[1], 'Alive\nGrow', 'an item typed in the form shows in the middle region');
    await page.fill('#fields input[data-key="a"]', 'Cats');
    eq(await page.$eval('#view .go-venn-heads .go-head', e => e.textContent), 'Cats', 'a heading typed in the form shows over its circle');
    await page.fill('#titleInput', 'Pets');
    eq(await page.textContent('#view .go-title'), 'Pets', 'the title shows');
    const s = await stored(page);
    eq(JSON.parse(s.go_list_v1), ['Organizer 1'], 'the first edit saves it under its name');
    eq(s.go_current_v1, 'Organizer 1', 'and makes it current');
    const d = JSON.parse(s['go_data_v1:Organizer 1']);
    eq([d.title, d.headings.a, d.items.both], ['Pets', 'Cats', 'Alive\nGrow'], 'the record holds what was typed');
    eq(Object.keys(s).sort(), ['go_current_v1', 'go_data_v1:Organizer 1', 'go_list_v1'], 'only the three keys');

    // the round trip
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.inputValue('#titleInput'), await page.inputValue('#fields textarea[data-key="both"]'), await page.inputValue('#nameInput')],
      ['Pets', 'Alive\nGrow', 'Organizer 1'], 'a reload brings it back');

    // New, switch, rename, delete
    await page.click('#newBtn'); await settle(page, 50);
    eq(JSON.parse((await stored(page)).go_list_v1), ['Organizer 1', 'Organizer 2'], 'New adds a second organizer');
    eq(await page.inputValue('#titleInput'), '', 'the new one is blank');
    await page.selectOption('#typeSelect', 'kwl'); await settle(page, 50);
    await page.fill('#nameInput', 'Egypt KWL'); await page.press('#nameInput', 'Enter'); await page.click('#titleInput');
    await settle(page, 50);
    let st = await stored(page);
    eq(JSON.parse(st.go_list_v1), ['Organizer 1', 'Egypt KWL'], 'Rename renames it in the list, in place');
    ok(!('go_data_v1:Organizer 2' in st) && 'go_data_v1:Egypt KWL' in st, 'and moves its record');
    eq(JSON.parse(st['go_data_v1:Egypt KWL']).type, 'kwl', 'its type was saved');
    await page.fill('#nameInput', 'Organizer 1'); await page.press('#nameInput', 'Enter');
    ok((await page.textContent('#status')).includes('already one called'), 'a name in use is refused');
    eq(await page.inputValue('#nameInput'), 'Egypt KWL', 'and the name put back');
    await page.selectOption('#savedSelect', 'Organizer 1'); await settle(page, 50);
    eq([await page.inputValue('#titleInput'), await page.$eval('#typeSelect', e => e.value)], ['Pets', 'venn'], 'switching opens the other');
    eq((await stored(page)).go_current_v1, 'Organizer 1', 'and makes it current');
    await page.click('#deleteBtn'); await settle(page, 50);
    st = await stored(page);
    eq(JSON.parse(st.go_list_v1), ['Egypt KWL'], 'Delete takes it out of the list');
    ok(!('go_data_v1:Organizer 1' in st), 'and removes its record');
    eq(await page.$eval('#typeSelect', e => e.value), 'kwl', 'and opens the one left');
    await page.click('#deleteBtn'); await settle(page, 50);
    eq(Object.keys(await stored(page)), [], 'deleting the last leaves nothing stored');
    await page.close();
  }

  // ---- each type from its example --------------------------------------------------
  {
    const docs = C.TYPES.map(t => [C.NAMES[t], fixture(t)]);
    const page = await open({ docs });
    for (const t of C.TYPES) {
      const d = fixture(t);
      await page.selectOption('#savedSelect', C.NAMES[t]); await settle(page, 50);
      const T = `${t}:`;
      eq(await page.$eval('#view .go-org', e => e.dataset.type), t, `${T} the preview is a ${t}`);
      eq(await page.textContent('#view .go-title'), d.title, `${T} its title`);
      const items = C.itemsOf(t, d.count, d.cols);
      eq(await viewTexts(page), items.map(f => d.items[f.key]), `${T} every item in reading order`);
      eq(await page.$$eval('#fields [data-key]', ns => ns.map(n => n.dataset.kind + ':' + n.dataset.key)),
        C.fieldsOf(t, d.count, d.cols).filter(f => f.kind === 'heading' && !f.group).concat(C.fieldsOf(t, d.count, d.cols).filter(f => !(f.kind === 'heading' && !f.group))).map(f => f.kind + ':' + f.key),
        `${T} the form walks fieldsOf`);
      const heads = await page.$$eval('#view .go-head, #view th', ns => ns.map(n => n.textContent));
      C.headingsOf(t, d.count, d.cols).forEach(f => ok(heads.some(h => h.includes(d.headings[f.key])), `${T} heading ${f.key} shows`));
      if (t === 'venn') {
        eq(await page.$$eval('#view .go-venn ellipse', n => n.length), 2, `${T} two ellipses`);
        eq(await page.$$eval('#view .go-region', n => n.map(e => e.className.replace('go-region ', ''))), ['left', 'both', 'right'], `${T} three regions`);
        const [l, b, r] = await page.$$eval('#view .go-region', ns => ns.map(n => n.getBoundingClientRect().x));
        ok(l < b && b < r, `${T} left, middle, right`);
      }
      if (t === 'tchart') eq(await page.$$eval('#view tbody tr', n => n.length), d.count, `${T} one row each`);
      if (t === 'cause-effect') eq(await page.$$eval('#view .go-arrow', n => n.length), d.count, `${T} an arrow per pair`);
      if (t === 'sequence') eq(await page.$$eval('#view .go-arrow', n => n.length), d.count - 1, `${T} an arrow between steps`);
      if (t === 'kwl') eq(await page.$$eval('#view .go-kwl .go-box', n => n.length), 3, `${T} three columns`);
      if (t === 'main-idea') eq(await page.$$eval('#view .go-details .go-box', n => n.length), d.count, `${T} a box per detail`);
      for (const theme of ['light']) {
        const v = await a11yScan(page);
        eq(v.map(x => x.id), [], `${T} axe finds nothing serious (${theme})`);
      }
    }

    // sequence: Add to 6 wraps after four; Remove goes back
    await page.selectOption('#savedSelect', C.NAMES.sequence); await settle(page, 50);
    await page.click('#addBtn'); await page.click('#addBtn'); await settle(page, 50);
    eq(await page.$$eval('#view .go-step', n => n.length), 6, 'sequence: Add twice gives six steps');
    const tops = await page.$$eval('#view .go-step', ns => ns.map(n => Math.round(n.getBoundingClientRect().top)));
    ok(tops[0] === tops[3] && tops[4] > tops[3], 'and the fifth wraps to a second row');
    eq(await page.$$eval('#view .go-arrow.down', n => n.length), 1, 'with a down arrow at the turn');
    eq(JSON.parse((await stored(page))['go_data_v1:' + C.NAMES.sequence]).count, 6, 'the count is saved');
    for (let i = 0; i < 6; i++) await page.click('#addBtn').catch(() => {});
    ok(await page.$eval('#addBtn', b => b.disabled), 'Add stops at eight steps');
    for (let i = 0; i < 8; i++) if (!(await page.$eval('#removeBtn', b => b.disabled))) await page.click('#removeBtn');
    eq(await page.$$eval('#view .go-step', n => n.length), 3, 'Remove stops at three');

    // Type in the boxes
    await page.selectOption('#savedSelect', C.NAMES.kwl); await settle(page, 50);
    await page.check('#typeOnBoard'); await settle(page, 50);
    eq(await page.$$eval('#view .go-text[contenteditable]', n => n.length), 3, 'Type in the boxes makes each item editable');
    await page.click('#view .go-text[data-key="l"]');
    await page.keyboard.type('Mummies');
    await settle(page, 50);
    eq(await page.inputValue('#fields textarea[data-key="l"]'), 'Mummies', 'typing on the preview reaches the form');
    eq(JSON.parse((await stored(page))['go_data_v1:' + C.NAMES.kwl]).items.l, 'Mummies', 'and the save');
    eq((await a11yScan(page)).map(x => x.id), [], 'axe: nothing serious with the boxes editable');
    await page.uncheck('#typeOnBoard'); await settle(page, 50);
    eq(await page.$$eval('#view [contenteditable]', n => n.length), 0, 'and off again');
    await page.close();
  }

  // ---- printing ---------------------------------------------------------------------
  {
    const blankVenn = fixture('venn', { mode: 'blank' });
    const page = await open({ docs: [['V', blankVenn]] });
    await page.click('#printBtn'); await settle(page, 50);
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    eq(await page.$$eval('#printArea .go-sheet.pk-page', n => n.length), 1, 'one sheet');
    eq(await page.$$eval('#printArea ellipse', n => n.length), 2, 'a blank Venn diagram has its two ellipses');
    eq(await page.$$eval('#printArea .go-line', n => n.length), 3 * C.linesFor('venn', 'left', 1, 0), 'and writing lines in each region');
    eq(await page.$$eval('#printArea .go-text', n => n.length), 0, 'and none of the typed text');
    ok((await page.textContent('#printArea')).includes('Frogs'), 'the headings stay');
    eq(await page.$$eval('#printArea .go-namedate span', n => n.length), 2, 'name and date lines');
    await page.emulateMedia({ media: 'print' });
    vennInside(await vennBoxes(page, '#printArea'), 'a blank Venn diagram on paper');
    eq(await pdfOf(page), 1, 'a blank Venn diagram is one page');
    await page.emulateMedia({ media: 'screen' });
    await page.click('#previewBtn');
    await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
    ok(true, 'Preview pages opens the preview');
    eq(await page.evaluate(() => window.__printCalls), 1, 'and does not print');
    await page.keyboard.press('Escape'); await settle(page, 100);
    await page.close();
  }
  for (const t of C.TYPES) for (const mode of ['blank', 'filled']) {
    const d = fixture(t, { mode, perPage: 2 });
    if (C.COUNTS[t]) d.count = C.COUNTS[t].max;
    if (C.COUNTS2[t]) d.cols = C.COUNTS2[t].max;
    const page = await open({ docs: [['X', C.clean(d)]] });
    await page.click('#printBtn'); await settle(page, 50);
    const W = `${t} ${mode}, two to a page at the most ${C.COUNTS[t] ? C.COUNTS[t].noun + 's' : ''}:`;
    eq(await page.$$eval('#printArea .go-sheet.pk-half', n => n.length), 2, `${W} two half sheets`);
    await page.emulateMedia({ media: 'print' });
    ok(await page.$$eval('#printArea *', ns => ns.every(n => getComputedStyle(n).overflow === 'visible' || n.tagName === 'svg')), `${W} nothing clips`);
    eq(await pdfOf(page), 1, `${W} one page`);
    await page.close();
  }
  {
    const page = await open({ docs: [['A', fixture('kwl', { paper: 'a4' })]] });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .go-sheet', n => n.length), 1, 'Ctrl+P builds the sheet with no button pressed');
    ok(/size:\s*A4/i.test(await page.$eval('#pk-page-style, style', () => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))), 'A4 is the paper setPage() wrote');
    await page.emulateMedia({ media: 'print' });
    eq(await pdfOf(page), 1, 'a filled KWL chart on A4 is one page');
    await page.close();
  }

  // ---- the Venn diagram's text stays in its circles (AI-189b) ------------------------
  {
    const long = 'Lives in ponds, marshes and slow streams for most of the year '.repeat(6).trim();
    const docs = [['F', fixture('venn')], ['L', fixture('venn', { items: { left: long, both: long, right: long } })]];
    const page = await open({ docs, width: 1920, height: 1080 });
    await page.click('#titleInput'); await page.click('body', { position: { x: 5, y: 5 } });
    await page.keyboard.press('f'); await settle(page, 300);
    let regs = await vennBoxes(page, '#stageArea');
    vennInside(regs, '1920x1080: the example');
    ok(regs.every(r => !r.full && r.size >= 28), '1920x1080: the example fits, nothing cut off');
    await page.evaluate(() => { const s = document.getElementById('savedSelect'); s.value = 'L'; s.dispatchEvent(new Event('change')); });
    await settle(page, 150);
    regs = await vennBoxes(page, '#stageArea');
    vennInside(regs, '1920x1080: 400 characters in each region');
    ok(regs.every(r => r.size >= 28), `1920x1080: long text never goes under 28px (smallest ${Math.min(...regs.map(r => r.size))})`);
    ok(regs.some(r => r.full), 'long text that cannot fit is cut off at its region');
    ok(!(await page.$eval('#fitNote', e => e.hidden)), 'and the page says so');
    await page.keyboard.press('f'); await settle(page, 300);
    regs = await vennBoxes(page, '#view');
    vennInside(regs, 'the preview with long text');
    // typing on the board refits as it goes
    await page.evaluate(() => { const s = document.getElementById('savedSelect'); s.value = 'F'; s.dispatchEvent(new Event('change')); });
    await page.check('#typeOnBoard'); await settle(page, 100);
    await page.keyboard.press('f'); await settle(page, 300);
    await page.click('#stageArea .go-region.right .go-text');
    await page.keyboard.press('End'); await page.keyboard.press('Control+End');
    await page.keyboard.type('\nCan live for ten years or more in a garden', { delay: 0 });
    await settle(page, 150);
    regs = await vennBoxes(page, '#stageArea');
    vennInside(regs, 'after typing a fourth line on the board');
    ok((await page.$eval('#stageArea .go-region.right .go-text', e => e.textContent)).includes('ten years'), 'the typed line is there');
    await page.close();
  }
  for (const [label, extra] of [['filled, one to a page', {}], ['filled, two to a page', { perPage: 2 }], ['blank, two to a page', { mode: 'blank', perPage: 2 }], ['filled on A4', { paper: 'a4' }]]) {
    const page = await open({ docs: [['V', fixture('venn', extra)]] });
    await page.click('#printBtn'); await settle(page, 50);
    await page.emulateMedia({ media: 'print' });
    vennInside(await vennBoxes(page, '#printArea'), `paper, ${label}`);
    eq(await pdfOf(page), 1, `paper, ${label}: one page`);
    await page.close();
  }

  // ---- the projector at 1280x720 ------------------------------------------------------
  for (const theme of ['light', 'dark']) {
    const docs = C.TYPES.map(t => [C.NAMES[t], fixture(t)]);
    const page = await open({ docs, width: 1280, height: 720, dark: theme === 'dark' });
    await page.click('#titleInput'); await page.click('body', { position: { x: 5, y: 5 } });
    await page.keyboard.press('f'); await settle(page, 200);
    ok(await page.$eval('#stageArea', e => e.classList.contains('is-fullscreen')), `${theme}: F puts the organizer on the projector`);
    for (const t of C.TYPES) {
      await page.evaluate(name => { const s = document.getElementById('savedSelect'); s.value = name; s.dispatchEvent(new Event('change')); }, C.NAMES[t]);
      await settle(page, 80);
      const sizes = await page.$$eval('#stageArea .go-text, #stageArea .go-head, #stageArea th', ns => ns.map(n => parseFloat(getComputedStyle(n).fontSize)));
      ok(sizes.length > 0 && Math.min(...sizes) >= 28, `${theme} ${t}: every item and heading at 28px or more at 1280x720 (smallest ${Math.min(...sizes)})`);
      if (t === 'venn') {
        const box = await page.$eval('#stageArea .go-venn', e => e.getBoundingClientRect());
        ok(box.bottom <= 720, `${theme}: the Venn diagram fits the 720px screen (bottom ${Math.round(box.bottom)})`);
        const regs = await vennBoxes(page, '#stageArea');
        vennInside(regs, `${theme} 1280x720: the example`);
        ok(regs.every(r => !r.full && r.size >= 28), `${theme} 1280x720: the example fits at 28px or more, nothing cut off`);
        ok(await page.$eval('#fitNote', e => e.hidden), `${theme}: no note that text is cut off`);
      }
      eq((await a11yScan(page)).map(x => x.id), [], `${theme} ${t}: axe finds nothing serious on the projector`);
    }
    await page.keyboard.press('f'); await settle(page, 200);
    ok(!(await page.$eval('#stageArea', e => e.classList.contains('is-fullscreen'))), `${theme}: F again leaves it`);
    eq((await a11yScan(page)).map(x => x.id), [], `${theme}: axe finds nothing serious on the page`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-organizer: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
