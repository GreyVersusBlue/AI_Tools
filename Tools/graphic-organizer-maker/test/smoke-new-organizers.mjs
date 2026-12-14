// smoke-new-organizers.mjs — the seven organizers added to 120 Graphic Organizer Maker in WE15 (AI-352), in Chromium.
//
//   node Tools/graphic-organizer-maker/test/smoke-new-organizers.mjs   (npm run test:organizer-new)
//
// Pins, for Somebody-Wanted-But-So-Then, fishbone, four-square writing, concept web, problem and solution,
// compare matrix and flow chart: each is made from the type menu, typed into, saved and brought back by a
// reload with every item in reading order; Add / Remove (and the matrix's Add a column) change the drawing
// inside their bounds and the save; at every count from the smallest to the largest, with long text in every
// item, at 1280x720, 1920x1080 and 1024x768 on the projector and in the preview, every line of text is inside
// the box, cell or pill that owns it and no two boxes overlap; the projector's text is 28px or more; at 360px
// wide the page does not scroll sideways; printed (print() stubbed), blank and filled, one and two to a page,
// at the smallest and largest counts, each is one page with nothing clipped and nothing outside its sheet.
// Nothing was printed on paper. Run it under both fonts (FONTCONFIG_FILE=.../dejavu-fonts.conf is CI's).
//
// Port 9730. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9730;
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
const NEW = C.TYPES.slice(6);
const SENTENCE = 'Plants make their own food using sunlight and then store the extra energy for later.';
/* a doc of `type` at the given counts with a sentence-or-two in every item */
function full(type, count, cols, extra = {}) {
  const base = C.clean({ type, count, cols });
  const items = {};
  Object.keys(base.items).forEach((k, i) => { items[k] = (i % 3 === 0 ? SENTENCE + ' ' + SENTENCE : SENTENCE); });
  return JSON.parse(JSON.stringify(C.clean(Object.assign({ type, count: base.count, cols: base.cols, title: C.NAMES[type], items }, extra))));
}
const fixture = (type, extra = {}) => JSON.parse(JSON.stringify(C.clean(Object.assign({}, EX[type], { type }, extra))));
/* the counts a type is checked at: its smallest, its start and its largest (a matrix: rows x columns) */
function variants(type) {
  const c = C.COUNTS[type], c2 = C.COUNTS2[type];
  if (!c) return [[0, 0]];
  const rs = [...new Set([c.min, c.start, c.max])];
  if (!c2) return rs.map(r => [r, 0]);
  return [[c.min, c2.min], [c.start, c2.start], [c.max, c2.max], [c.min, c2.max], [c.max, c2.min]];
}

const server = await serve(PORT);
const browser = await launch();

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
const pick = (page, name) => page.evaluate(n => { const s = document.getElementById('savedSelect'); s.value = n; s.dispatchEvent(new Event('change')); }, name);
const viewTexts = page => page.$$eval('#view .go-text', ns => ns.map(n => n.textContent));
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));

/* Every line of text inside the box that owns it, and no two boxes overlapping, in `scope`. Returns a list of problems. */
function layoutProblems(page, scope) {
  return page.evaluate(sel => {
    const root = document.querySelector(sel);
    const OWN = '.go-box, .go-pill, th, td';
    const probs = [];
    const R = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
    const textRects = el => { const g = document.createRange(); g.selectNodeContents(el); return [...g.getClientRects()].filter(r => r.width > 0 && r.height > 0); };
    const label = el => (el.className && String(el.className).split(' ')[0]) + ':' + (el.textContent || '').trim().slice(0, 24);
    const texts = [...root.querySelectorAll('.go-text, .go-head, th')];
    const boxes = [...root.querySelectorAll(OWN)].filter(b => b.getBoundingClientRect().width > 0);
    for (const t of texts) {
      const own = t.closest(OWN) || t.closest('.go-sw-row, .go-bone, .go-effect');
      if (!own) continue;
      const c = own.getBoundingClientRect();
      for (const r of textRects(t)) {
        if (r.left < c.left - 1.5 || r.right > c.right + 1.5 || r.top < c.top - 1.5 || r.bottom > c.bottom + 1.5) {
          probs.push('text outside its box: ' + label(t) + ' (' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom) + ' vs ' + Math.round(c.left) + ',' + Math.round(c.top) + ',' + Math.round(c.right) + ',' + Math.round(c.bottom) + ')');
          break;
        }
      }
      if (t.scrollWidth > t.clientWidth + 1 && t.tagName !== 'TH') probs.push('text wider than its element: ' + label(t));
    }
    // heads that sit outside any box are rectangles of their own for the overlap test
    const free = [...root.querySelectorAll('.go-head')].filter(h => !h.closest(OWN)).map(h => ({ el: h, r: R(textRects(h)[0] || h.getBoundingClientRect()) }));
    const rects = boxes.map(b => ({ el: b, r: R(b.getBoundingClientRect()) })).concat(free);
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r, b = rects[j].r;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 1.5 && h > 1.5) probs.push('overlap: ' + label(rects[i].el) + ' and ' + label(rects[j].el));
    }
    return probs.slice(0, 6);
  }, scope);
}

try {
  // ---- made from the menu, typed into, saved, reloaded ---------------------------------------
  for (const t of NEW) {
    const page = await open();
    await page.selectOption('#typeSelect', t); await settle(page, 80);
    eq(await page.$eval('#view .go-org', e => e.dataset.type), t, `${t}: the menu makes one`);
    eq(await page.$eval('#typeSelect', e => e.options.length), 13, `${t}: the menu has thirteen kinds`);
    const b = C.blank(t);
    eq(await page.$$eval('#fields [data-key]', n => n.length), C.fieldsOf(t, b.count, b.cols).length, `${t}: the form has every field`);
    const firstItem = C.itemsOf(t, b.count, b.cols)[0].key;
    await page.fill(`#fields textarea[data-key="${firstItem}"]`, 'Typed on the form\nsecond line');
    await page.fill('#titleInput', 'My ' + t);
    const firstHead = C.headingsOf(t, b.count, b.cols)[0].key;
    await page.fill(`#fields input[data-key="${firstHead}"]`, 'Renamed');
    await settle(page, 80);
    const texts = await viewTexts(page);
    eq(texts[0], 'Typed on the form\nsecond line', `${t}: the first item shows in the first box`);
    ok((await page.textContent('#view')).includes('Renamed'), `${t}: the renamed heading shows`);
    const st = await stored(page);
    const rec = JSON.parse(st['go_data_v1:Organizer 1']);
    eq([rec.type, rec.title, rec.items[firstItem], rec.headings[firstHead]], [t, 'My ' + t, 'Typed on the form\nsecond line', 'Renamed'], `${t}: the record holds what was typed`);
    eq('cols' in rec, t === 'matrix', `${t}: only a matrix record has cols`);
    eq(Object.keys(st).sort(), ['go_current_v1', 'go_data_v1:Organizer 1', 'go_list_v1'], `${t}: only the three keys`);
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 100);
    eq(await page.$eval('#typeSelect', e => e.value), t, `${t}: a reload brings the type back`);
    eq((await viewTexts(page))[0], 'Typed on the form\nsecond line', `${t}: and its text`);
    await page.close();
  }

  // ---- the examples: in reading order, with the counts they have -----------------------------
  {
    const docs = NEW.map(t => [C.NAMES[t], fixture(t)]);
    const page = await open({ docs });
    for (const t of NEW) {
      const d = fixture(t);
      await pick(page, C.NAMES[t]); await settle(page, 80);
      eq(await viewTexts(page), C.itemsOf(t, d.count, d.cols).map(f => d.items[f.key]), `${t}: every item of the example in reading order`);
      const heads = await page.$$eval('#view .go-head, #view th', ns => ns.map(n => n.textContent));
      C.headingsOf(t, d.count, d.cols).forEach(f => ok(heads.some(h => h.includes(d.headings[f.key])), `${t}: heading ${f.key} shows`));
      eq(await page.$$eval('#view [role="group"], #view td, #view th', n => n.length) > 0, true, `${t}: boxes are labelled or cells`);
      if (t === 'fishbone') {
        eq(await page.$$eval('#view .go-bone', n => n.length), d.count, `${t}: a bone each`);
        eq(await page.$$eval('#view .go-conn line', n => n.length), d.count, `${t}: a line each`);
        eq(await page.$$eval('#view .go-bone.up', n => n.length), Math.ceil(d.count / 2), `${t}: odd bones above the spine`);
      }
      if (t === 'web') {
        eq(await page.$$eval('#view .go-web line', n => n.length), d.count, `${t}: a line to each spoke`);
        eq(await page.$$eval('#view .go-web .go-box', n => n.length), d.count + 1, `${t}: the middle and the spokes`);
      }
      if (t === 'flow') {
        eq(await page.$$eval('#view .go-step', n => n.length), d.count, `${t}: a box each`);
        eq(await page.$$eval('#view .go-pill', n => n.map(x => x.textContent)), ['Start', 'End'], `${t}: Start and End`);
        eq(await page.$$eval('#view .go-step > .go-arrow', n => n.length), d.count - 1 - (Math.ceil(d.count / C.flowCols(d.count)) - 1), `${t}: an arrow between neighbours, none at a turn`);
        eq(await page.$$eval('#view .go-v', n => n.length), Math.ceil(d.count / C.flowCols(d.count)) + 1, `${t}: down arrows after Start, at each turn and before End`);
      }
      if (t === 'matrix') {
        eq(await page.$$eval('#view thead th', n => n.length), d.cols + 1, `${t}: a heading per column and the corner`);
        eq(await page.$$eval('#view tbody tr', n => n.length), d.count, `${t}: a row each`);
        eq(await page.$$eval('#view tbody th[scope="row"]', n => n.length), d.count, `${t}: row headings are row headers`);
      }
      if (t === 'problem-solution') eq(await page.$$eval('#view .go-ps-col', n => n.length), d.count, `${t}: a column per solution`);
      if (t === 'four-square') eq(await page.$$eval('#view .go-four .go-box', n => n.length), 5, `${t}: the middle and four squares`);
      if (t === 'swbst') eq(await page.$$eval('#view .go-sw-row', n => n.length), 5, `${t}: five rows`);
      eq(await layoutProblems(page, '#view'), [], `${t}: the example's text is inside its boxes, nothing overlaps`);
    }
    // Load an example from the menu
    await page.selectOption('#typeSelect', 'matrix'); await settle(page, 50);
    await page.click('#exampleBtn'); await settle(page, 80);
    eq(await page.$$eval('#view thead th', n => n.length), 4, 'Load an example fills the matrix with its three columns');
    await page.close();
  }

  // ---- Add / Remove ----------------------------------------------------------------------------
  {
    const page = await open();
    const COUNT_SEL = { fishbone: '#view .go-bone', web: '#view .go-web .go-box:not(.go-mid)', flow: '#view .go-step', 'problem-solution': '#view .go-ps-col', matrix: '#view tbody tr' };
    for (const t of Object.keys(COUNT_SEL)) {
      await page.selectOption('#typeSelect', t); await settle(page, 60);
      const c = C.COUNTS[t];
      ok(!(await page.$eval('#countRow', e => e.hidden)), `${t}: the Add button shows`);
      eq(await page.$eval('#addBtn', b => b.textContent), 'Add a ' + c.noun, `${t}: it names the part`);
      eq(await page.$$eval(COUNT_SEL[t], n => n.length), c.start, `${t}: starts at ${c.start}`);
      for (let i = 0; i < 12; i++) if (!(await page.$eval('#addBtn', b => b.disabled))) await page.click('#addBtn');
      eq(await page.$$eval(COUNT_SEL[t], n => n.length), c.max, `${t}: Add stops at ${c.max}`);
      eq(await page.$$eval('#fields [data-kind="item"]', n => n.length), C.itemsOf(t, c.max, C.COUNTS2[t] ? C.COUNTS2[t].start : 0).length, `${t}: the form grew with it`);
      eq(JSON.parse(Object.entries(await stored(page)).find(([k]) => k.startsWith('go_data_v1:'))[1]).count, c.max, `${t}: the count is saved`);
      for (let i = 0; i < 12; i++) if (!(await page.$eval('#removeBtn', b => b.disabled))) await page.click('#removeBtn');
      eq(await page.$$eval(COUNT_SEL[t], n => n.length), c.min, `${t}: Remove stops at ${c.min}`);
      ok(await page.$eval('#removeBtn', b => b.disabled), `${t}: Remove is off at the minimum`);
      eq(await page.$eval('#addColBtn', b => b.hidden), t !== 'matrix', `${t}: the column buttons show only for a matrix`);
    }
    for (const t of ['swbst', 'four-square']) {
      await page.selectOption('#typeSelect', t); await settle(page, 60);
      ok(await page.$eval('#countRow', e => e.hidden), `${t}: no Add button`);
    }
    await page.selectOption('#typeSelect', 'matrix'); await settle(page, 60);
    eq(await page.$$eval('#view thead th', n => n.length), 4, 'matrix: starts with three columns');
    await page.click('#addColBtn'); await page.click('#addColBtn'); await settle(page, 60);
    eq(await page.$$eval('#view thead th', n => n.length), 6, 'matrix: Add a column twice gives five');
    ok(await page.$eval('#addColBtn', b => b.disabled), 'matrix: Add a column stops at five');
    eq(JSON.parse(Object.entries(await stored(page)).find(([k]) => k.startsWith('go_data_v1:'))[1]).cols, 5, 'matrix: the columns are saved');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
    eq(await page.$$eval('#view thead th', n => n.length), 6, 'matrix: a reload brings the five columns back');
    for (let i = 0; i < 5; i++) if (!(await page.$eval('#removeColBtn', b => b.disabled))) await page.click('#removeColBtn');
    eq(await page.$$eval('#view thead th', n => n.length), 3, 'matrix: Remove the last column stops at two');
    ok(await page.$eval('#removeColBtn', b => b.disabled), 'matrix: and is off there');
    await page.close();
  }

  // ---- text stays inside its boxes, on the projector and in the preview -----------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const docs = []; const names = [];
    for (const t of NEW) for (const [n, m] of variants(t)) { const name = `${t} ${n}x${m}`; names.push([t, name, n, m]); docs.push([name, full(t, n, m)]); }
    const page = await open({ docs, width: w, height: h });
    for (const stage of [false, true]) {
      if (stage) { await page.click('#titleInput'); await page.click('body', { position: { x: 5, y: 5 } }); await page.keyboard.press('f'); await settle(page, 200); }
      let bad = 0;
      for (const [, name] of names) {
        await pick(page, name); await settle(page, 60);
        const probs = await layoutProblems(page, '#view');
        if (probs.length) { bad++; ok(false, `${w}x${h} ${stage ? 'projector' : 'preview'} ${name}: ${probs.join('; ')}`); }
        if (stage) {
          const sizes = await page.$$eval('#stageArea .go-text, #stageArea .go-head, #stageArea th', ns => ns.map(n => parseFloat(getComputedStyle(n).fontSize)));
          ok(sizes.length > 0 && Math.min(...sizes) >= 28, `${w}x${h} projector ${name}: text at 28px or more (smallest ${Math.min(...sizes)})`);
        }
      }
      ok(bad === 0, `${w}x${h} ${stage ? 'projector' : 'preview'}: all ${names.length} sizes keep their text inside their boxes`);
    }
    await page.close();
  }

  // ---- every type's worked example fits the projector without scrolling (AI-360) -----------------
  // The six first organizers and the seven new ones, "Load an example" as the teacher sees it, plus the
  // largest blank matrix (8 x 5), on the projector at 1280x720, 1024x768 and 1920x1080: the stage's content
  // is no taller than the stage, and its headings are 24px or more.
  {
    const docs = C.TYPES.map(t => [t, fixture(t)]);
    const mx = C.COUNTS.matrix, mc = C.COUNTS2.matrix;
    docs.push(['matrix 8x5 blank', JSON.parse(JSON.stringify(C.clean({ type: 'matrix', count: mx.max, cols: mc.max, title: 'Blank' })))]);
    for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
      const page = await open({ docs, width: w, height: h });
      await page.click('#titleInput'); await page.click('body', { position: { x: 5, y: 5 } }); await page.keyboard.press('f'); await settle(page, 200);
      const tall = [];
      for (const [name] of docs) {
        await pick(page, name); await settle(page, 60);
        const m = await page.evaluate(() => {
          const s = document.getElementById('stageArea');
          const heads = [...s.querySelectorAll('.go-head')].map(n => parseFloat(getComputedStyle(n).fontSize));
          return { sh: s.scrollHeight, ch: s.clientHeight, dh: document.documentElement.scrollHeight, vh: window.innerHeight, head: heads.length ? Math.min(...heads) : 99 };
        });
        if (m.sh > m.ch + 1) tall.push(`${name} ${m.sh}/${m.ch}`);
        ok(m.head >= 24, `${w}x${h} projector ${name}: headings 24px or more (smallest ${m.head})`);
      }
      ok(tall.length === 0, `${w}x${h} projector: every worked example fits without vertical scroll (taller: ${tall.join('; ')})`);
      await page.close();
    }
  }

  // ---- 360px wide: no sideways scroll ----------------------------------------------------------
  {
    const docs = []; const names = [];
    for (const t of NEW) for (const [n, m] of variants(t)) { const name = `${t} ${n}x${m}`; names.push(name); docs.push([name, full(t, n, m)]); }
    for (const t of NEW) { docs.push([`${t} example`, fixture(t)]); names.push(`${t} example`); }
    const page = await open({ docs, width: 360, height: 800 });
    for (const name of names) {
      await pick(page, name); await settle(page, 60);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw <= cw, `360px ${name}: the page does not scroll sideways (${sw} > ${cw})`);
      const probs = await layoutProblems(page, '#view');
      ok(probs.length === 0, `360px ${name}: text inside its boxes${probs.length ? ' (' + probs.join('; ') + ')' : ''}`);
    }
    await page.close();
  }

  // ---- paper: one page, nothing clipped ---------------------------------------------------------
  for (const t of NEW) for (const mode of ['blank', 'filled']) for (const perPage of [1, 2]) {
    for (const [n, m] of [variants(t)[0], variants(t)[2], variants(t)[1]].filter(Boolean)) {
      const d = mode === 'filled' ? fixture(t, { mode, perPage, count: n || undefined, cols: m || undefined }) : C.clean({ type: t, count: n, cols: m, title: 'Title', mode, perPage });
      const page = await open({ docs: [['X', d]] });
      await page.click('#printBtn'); await settle(page, 60);
      const W = `${t} ${mode} ${perPage}/page ${n}x${m}:`;
      eq(await page.$$eval('#printArea .go-sheet', s => s.length), perPage, `${W} ${perPage} sheet(s)`);
      await page.emulateMedia({ media: 'print' });
      ok(await page.$$eval('#printArea *', ns => ns.every(x => getComputedStyle(x).overflow === 'visible' || x.tagName === 'svg')), `${W} nothing clips`);
      eq(await pdfOf(page), 1, `${W} one page`);
      if (mode === 'blank') ok((await page.$$eval('#printArea .go-line', n => n.length)) > 0, `${W} writing lines`);
      if (mode === 'filled' || perPage === 1) { const probs = await layoutProblems(page, '#printArea'); ok(probs.length === 0, `${W} text inside its boxes on paper${probs.length ? ' (' + probs.join('; ') + ')' : ''}`); }
      await page.close();
    }
  }
  {
    // a full sheet of text still fits one page for the types whose example is shortest (their text is the example's)
    for (const t of NEW) {
      const page = await open({ docs: [['A', fixture(t, { paper: 'a4' })]] });
      await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      await page.emulateMedia({ media: 'print' });
      eq(await pdfOf(page), 1, `${t}: the example on A4 is one page`);
      await page.close();
    }
  }
  // ---- dark ------------------------------------------------------------------------------------
  {
    const page = await open({ docs: NEW.map(t => [C.NAMES[t], fixture(t)]), dark: true, width: 1280, height: 720 });
    for (const t of NEW) {
      await pick(page, C.NAMES[t]); await settle(page, 60);
      const colours = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector('#view .go-box, #view td'));
        const t = getComputedStyle(document.querySelector('#view .go-text'));
        return [s.backgroundColor, t.color];
      });
      ok(colours[0] !== colours[1], `${t} dark: text and box are different colours (${colours.join(' on ')})`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-new-organizers: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
