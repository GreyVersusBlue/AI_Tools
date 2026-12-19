// smoke-lab-bench-sheet.mjs — 147 Virtual Lab Bench part 3 in a real browser (S19, AI-293): the worksheet generator,
// its key and the "How to read" card, the ?sim= share link, the eye-level demo, and part 2's verifier carry-overs.
//
//   node Tools/lab-bench/test/smoke-lab-bench-sheet.mjs   (npm run test:lab-bench-sheet)
//
// What it holds:
//   - THE WORKSHEET IS THE MODEL: for several settings (the default three instruments, every instrument, 6 and 20
//     items) each printed item is drawn exactly as BenchDraw.drawInstrument draws its key's value (the same SVG, so
//     test:lab-bench-draw's read-back covers it), the key's rows are BenchModel.sheet()'s readings (randomReading's)
//     with their accepted ranges and, for the balance and a ruler off zero, the working; the sheet number is printed
//     on the sheet and the key; the same number makes the same sheet, another number another; the form's values are
//     put back inside their limits (6 to 20 items, sheet 1 to 999999, at least one instrument);
//   - THE KEY IS ON A PAGE OF ITS OWN: in the print preview every key row is on a page after the last item; six items
//     are one page and the key is page two; 10 items 3 pages, 20 items 5; the key alone is one page and the card one
//     page; each count is Chromium's PDF page count;
//   - every printed text inside its item, card or table cell, nothing overlapping, at Letter size (print media);
//   - SHARE: the link carries the instrument, the reading's number and the worksheet's settings and never the reading
//     or its range; it opens the same hidden reading and builds the same worksheet; a junk link opens clamped, markup in
//     it is inert, a link of another schema is refused; nothing is stored;
//   - THE EYE-LEVEL DEMO: cylinders only (the toggle is hidden for the others, and changing instrument turns it off),
//     E toggles it; it has no number on it and its name says nothing of the reading, before Reveal or after it changes
//     nothing in the readouts; the drawn eye above sees the surface against a higher mark, level its own, below a lower;
//     its text inside the picture, none overlapping, 24 px and up at 1280x720, at 1280x720, 1920x1080 and 1024x768;
//   - part 2's verifier: the stage's text is 24 px and up at 1024x768 too (the side column goes under the stage below
//     1100 px); the 10 g beam's numbers do not touch (a gap of 6 px or more as drawn, at 1024x768 and 1280x720); the
//     thermometer's tip says eye level with the top of the column;
//   - 360 px wide: no sideways scroll with the worksheet card and the eye demo; axe clean with the card, in both themes.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
// Exits 1 on any failure.
//
// Port 9408.
/* global BenchModel, BenchDraw -- the page's model and drawing globals, read inside page.evaluate() (StateLink is a site global) */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9408;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/147-virtual-lab-bench.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const SETTINGS = [
  { name: 'the defaults', count: 10, seed: 1, instruments: ['cyl10', 'cyl100', 'ruler'], pages: 3 },
  { name: 'six items', count: 6, seed: 4242, instruments: ['cyl25', 'balance', 'thermo'], pages: 2 },
  { name: 'twenty items, every instrument', count: 20, seed: 777, instruments: ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler'], pages: 5 },
];

/* the page of each element in the open preview (the kit lays pages side by side in its iframe) */
const PREVIEW_PAGES = `(function (sel) {
  var dialog = document.querySelector('dialog.pk-preview'), d = dialog.querySelector('iframe').contentDocument, body = d.body;
  var keep = body.style.transform; body.style.transform = 'none';
  var pitch = body.getBoundingClientRect().width + 400;
  var pageOf = function (el) { var rs = el.getClientRects(); return rs.length ? Math.floor((rs[0].left + 0.5) / pitch) : -1; };
  var out = { pages: Number(dialog.getAttribute('data-pk-pages')) };
  Object.keys(sel).forEach(function (k) { out[k] = [].slice.call(d.querySelectorAll(sel[k])).map(pageOf); });
  body.style.transform = keep;
  return out;
})`;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  /* ── the form ── */
  eq(await page.evaluate(() => window.lb.readSheetForm()), { count: 10, instruments: ['cyl10', 'cyl100', 'ruler'], seed: 1 }, 'the worksheet form opens at 10 items of the 10 mL and 100 mL cylinders and the ruler, sheet 1');
  await page.fill('#wsCount', '30'); await page.dispatchEvent('#wsCount', 'change');
  await page.fill('#wsSeed', '0'); await page.dispatchEvent('#wsSeed', 'change');
  eq([await page.inputValue('#wsCount'), await page.inputValue('#wsSeed')], ['20', '1'], 'a count over 20 is put back to 20, sheet 0 to sheet 1');
  await page.fill('#wsCount', '2'); await page.dispatchEvent('#wsCount', 'change');
  eq(await page.inputValue('#wsCount'), '6', 'a count under 6 is put back to 6');
  for (const v of ['cyl10', 'cyl100', 'ruler']) await page.uncheck(`#wsKinds input[value="${v}"]`);
  eq(await page.evaluate(() => [...document.querySelectorAll('#wsKinds input:checked')].map(b => b.value)), ['cyl100'], 'with nothing ticked the 100 mL cylinder is ticked again');
  await page.click('#wsNew');
  const newSeed = Number(await page.inputValue('#wsSeed'));
  ok(Number.isInteger(newSeed) && newSeed >= 1 && newSeed <= 999999, 'New sheet number gives a whole number 1 to 999999: ' + newSeed);

  /* ── the worksheet is the model, the key is randomReading's ── */
  for (const st of SETTINGS) {
    const res = await page.evaluate(st => {
      window.lb.writeSheetForm(st);
      window.lb.build('sheet');
      const M = BenchModel, area = document.getElementById('printArea'), bad = [];
      const sh = M.sheet(st.seed, st);
      const items = [...area.querySelectorAll('.lb-ws-item')];
      if (items.length !== st.count) bad.push('items ' + items.length);
      items.forEach((it, k) => {
        const r = sh.items[k], svg = it.querySelector('svg.lb-sheet-svg');
        const fresh = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        BenchDraw.drawInstrument(fresh, r.instrument, r.value, { start: r.start, prefix: 'ws' + (k + 1) });
        if (svg.innerHTML !== fresh.innerHTML) bad.push('item ' + (k + 1) + ' is not the drawing of its key\'s value');
        if (it.querySelector('.lb-ws-q').textContent !== (k + 1) + '. ' + window.lb.itemName(r)) bad.push('item ' + (k + 1) + ' title ' + it.querySelector('.lb-ws-q').textContent);
        if (it.querySelector('.lb-ws-ans').textContent !== 'Reading: ____________ ' + M.inst(r.instrument).unit) bad.push('item ' + (k + 1) + ' answer line');
        if (svg.getAttribute('aria-label') !== 'Item ' + (k + 1) + ': ' + window.lb.itemName(r)) bad.push('item ' + (k + 1) + ' is named ' + svg.getAttribute('aria-label'));
      });
      const rows = [...area.querySelectorAll('.lb-key-table tbody tr')].map(tr => [...tr.cells].map(c => c.textContent));
      const want = sh.items.map((r, k) => [String(k + 1), window.lb.keyName(r), r.text, r.rangeText, window.lb.workText(r)]);
      if (JSON.stringify(rows) !== JSON.stringify(want)) bad.push('the key is not the sheet\'s readings: ' + JSON.stringify(rows.slice(0, 2)));
      sh.items.forEach((r, k) => {
        const again = M.randomReading(r.instrument, 'sheet:' + st.seed + ':' + (k + 1), { rulerStart: r.rulerStart });
        if (again.text !== r.text || again.rangeText !== r.rangeText) bad.push('item ' + (k + 1) + ' is not randomReading\'s');
        if (r.instrument === 'balance' && !/^\d+ g \+ \d+ g \+ [\d.]+ g = /.test(want[k][4])) bad.push('balance working ' + want[k][4]);
        if (r.instrument === 'ruler' && r.start > 0 && !/ cm − /.test(want[k][4])) bad.push('ruler working ' + want[k][4]);
      });
      const kinds = new Set(sh.items.map(r => r.instrument));
      if (new Set(sh.items.map(r => window.lb.keyName(r) + '|' + window.lb.itemName(r))).size !== new Set(sh.items.map(r => window.lb.keyName(r))).size) bad.push('two instruments share a key name');
      if (st.instruments.some(id => !kinds.has(id)) || [...kinds].some(id => !st.instruments.includes(id))) bad.push('instruments ' + [...kinds]);
      const head = area.querySelector('.lb-ws-head').textContent, keyHead = area.querySelector('.lb-key h1').textContent;
      if (!head.includes('Sheet ' + st.seed + ' · ' + st.count + ' items') || keyHead !== 'Answer key: sheet ' + st.seed) bad.push('the sheet number is not shown: ' + head + ' / ' + keyHead);
      if (!area.querySelector('.lb-key').classList.contains('lb-key-after')) bad.push('the key does not start a page');
      const html = area.innerHTML;
      window.lb.build('sheet');
      if (area.innerHTML !== html) bad.push('the same settings made a different sheet');
      window.lb.writeSheetForm(Object.assign({}, st, { seed: st.seed + 1 }));
      window.lb.build('sheet');
      if (area.innerHTML === html) bad.push('another sheet number made the same sheet');
      window.lb.writeSheetForm(st);
      return bad;
    }, st);
    eq(res, [], `${st.name}: every item is the stage's drawing of its key's value, the key is randomReading's with ranges and working, the sheet number is on both, and the same number repeats the sheet exactly`);
  }

  /* ── the preview: the key on its own page; counts are the PDF's ── */
  for (const st of SETTINGS) {
    await page.evaluate(st => window.lb.writeSheetForm(st), st);
    await page.click('#previewSheet');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    await settle(page, 100);
    const p = await page.evaluate(`${PREVIEW_PAGES}({ items: '.lb-ws-item', key: '.lb-key-table tbody tr, .lb-key h1' })`);
    eq(p.pages, st.pages, `${st.name}: the worksheet and its key are ${st.pages} pages`);
    ok(p.items.length === st.count && p.items.every(n => n >= 0 && n < p.pages - 1), `${st.name}: every item is on a page before the last (${JSON.stringify(p.items)})`);
    ok(p.key.length === st.count + 1 && p.key.every(n => n === p.pages - 1), `${st.name}: the key is all on the last page, a page of its own (${JSON.stringify(p.key)})`);
    if (st.count === 6) eq(p.key[0], 1, 'six items: the key is page two');
    await page.click('.pk-preview-print');
    await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 });
    const pdf = pdfPageCount(await page.pdf({ preferCSSPageSize: true }));
    eq(pdf, p.pages, `${st.name}: Chromium's PDF has the preview's count`);
    await page.evaluate(() => { window.__printCalls = 0; });
  }
  for (const [btn, sel, want, what] of [['#previewKey', '.lb-key-table tbody tr', 1, 'the key alone'], ['#previewCard', '.lb-card-item', 1, 'the "How to read" card']]) {
    await page.evaluate(st => window.lb.writeSheetForm(st), SETTINGS[2]);
    await page.click(btn);
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    await settle(page, 100);
    const p = await page.evaluate(`${PREVIEW_PAGES}({ x: '${sel}' })`);
    eq([p.pages, p.x.every(n => n === 0)], [want, true], `${what} is one page, everything on it`);
    await page.click('.pk-preview-print');
    await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), want, `${what}: and one page in Chromium's PDF`);
    await page.evaluate(() => { window.__printCalls = 0; });
  }
  /* the card: four worked examples, each the stage's drawing with guide lines */
  eq(await page.evaluate(() => {
    window.lb.build('card');
    const bad = [];
    [...document.querySelectorAll('#printArea .lb-card-item')].forEach((it, k) => {
      const x = BenchModel.HOW_TO[k], fresh = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      BenchDraw.drawInstrument(fresh, x.instrument, x.value, { start: x.start, guides: true, prefix: 'card' + (k + 1) });
      if (it.querySelector('svg').innerHTML !== fresh.innerHTML) bad.push(x.title + ' picture');
      if (it.querySelector('h2').textContent !== x.title || [...it.querySelectorAll('li')].map(l => l.textContent).join('|') !== x.steps.join('|')) bad.push(x.title + ' text');
    });
    return [document.querySelectorAll('#printArea .lb-card-item').length, bad];
  }), [4, []], 'the card has the four worked examples, each drawn by the stage\'s function with guide lines, and their steps');

  /* ── every printed text inside its box, at Letter size ── */
  await page.setViewportSize({ width: 816, height: 1056 });
  await page.emulateMedia({ media: 'print' });
  for (const which of ['sheet', 'key', 'card']) {
    const res = await page.evaluate(([which, st]) => {
      window.lb.writeSheetForm(st);
      window.lb.build(which);
      const area = document.getElementById('printArea'), ar = area.getBoundingClientRect(), bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const boxes = [...area.querySelectorAll('.lb-ws-item, .lb-card-item')];
      boxes.forEach(b => {
        const br = b.getBoundingClientRect();
        if (!inside(br, ar, 0.5)) bad.push('a box outside the sheet');
        const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          if (!nd.textContent.trim() || nd.parentElement.closest('svg')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const rr of range.getClientRects()) if (rr.width && !inside(rr, br, 0.5)) { bad.push('text outside its box: ' + nd.textContent.slice(0, 30)); break; }
        }
        const sv = b.querySelector('svg');
        if (sv && !inside(sv.getBoundingClientRect(), br, 0.5)) bad.push('a picture outside its box');
        if (sv) [...sv.querySelectorAll('text')].forEach(t => { if (!inside(t.getBoundingClientRect(), sv.getBoundingClientRect(), 0.5)) bad.push('picture text outside its picture: ' + t.textContent); });
      });
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i].getBoundingClientRect(), boxes[j].getBoundingClientRect())) bad.push('two boxes overlap');
      area.querySelectorAll('td, th, h1, h2, p, li').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) bad.push('text overflows: ' + c.textContent.slice(0, 30)); });
      area.querySelectorAll('.lb-ws-head > p').forEach(c => { if (!inside(c.getBoundingClientRect(), ar, 0.5)) bad.push('the heading runs off the sheet'); });
      /* a key row is one line, so twenty fit the key's page under any font */
      const hs = [...area.querySelectorAll('.lb-key-table tbody tr')].map(tr => Math.round(tr.getBoundingClientRect().height));
      if (hs.length && Math.max(...hs) > Math.min(...hs) + 1) bad.push('a key row wraps: ' + hs.join(','));
      return bad;
    }, [which, SETTINGS[2]]);
    eq(res.slice(0, 8), [], `printed ${which} (20 items of every instrument): every text inside its item, card, cell or picture, nothing overlapping (${res.length} problems)`);
  }
  await page.emulateMedia({ media: null });
  await page.setViewportSize({ width: 1280, height: 720 });

  /* ── share ── */
  await page.evaluate(() => { window.lb.preset('balance'); window.lb.newReading(); window.lb.newReading(); });
  await page.evaluate(st => window.lb.writeSheetForm(st), SETTINGS[1]);
  const pay = await page.evaluate(() => window.simState.payload());
  eq(pay, { schema: 1, values: { i: 'balance', z: 'cyl100', o: 'zero', n: 3, p: -1, g: false, e: false, c: 6, k: 4242, w: 'cyl25,balance,thermo' } }, 'the link carries the instrument, the reading\'s number and the worksheet\'s settings');
  const cur = await page.evaluate(() => { const r = window.lb.current(), M = BenchModel, g = M.accepted(r.instrument, r.value); return [M.fmt(r.instrument, r.value), M.fmt(r.instrument, g.lo), M.fmt(r.instrument, g.hi)]; });
  ok(cur.every(f => !JSON.stringify(pay).includes(f)), 'and neither the reading nor its range: ' + cur.join(', '));
  const sheetA = await page.evaluate(() => { window.lb.build('sheet'); return document.getElementById('printArea').innerHTML; });
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(pay));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const S = window.lb.state; return [S.kind, S.no, S.revealed, window.lb.current().text === undefined]; }), ['balance', 3, false, false], 'a shared link opens the same reading, hidden');
  eq(await sp.evaluate(() => window.lb.current().value), await page.evaluate(() => window.lb.current().value), 'the very same reading');
  eq(await sp.textContent('[data-sim-readout="value"] [data-sim-part="value"]'), 'Hidden until Reveal', 'and the readouts still say Hidden until Reveal');
  ok(/^Opened a shared setup: Reading #3, and worksheet sheet 4242 \(6 items\)\./.test(await sp.textContent('#shareNote')), 'it says so: ' + await sp.textContent('#shareNote'));
  eq(await sp.evaluate(() => { window.lb.build('sheet'); return document.getElementById('printArea').innerHTML; }), sheetA, 'and builds the same worksheet');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { i: 'sundial', z: 'cyl7', o: 'sideways', n: -5, p: 99, g: 'yes', e: 1, c: 900, k: -1, w: 'cyl10,nope' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const S = window.lb.state; return [S.kind, S.size, S.rulerStart, S.no, S.practice, S.guides, S.eye, window.lb.readSheetForm()]; }),
    ['cylinder', 'cyl100', 'zero', 1, null, false, false, { count: 20, instruments: ['cyl10'], seed: 1 }], 'a junk link opens clamped: the 100 mL cylinder, Reading #1, 20 items, sheet 1, only the known instrument');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { i: 'cylinder', e: true, p: 2, w: '<img src=x onerror="window.__pwned=1">' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.lb.state.practice, !!window.__pwned, document.querySelectorAll('img[src="x"]').length, window.lb.readSheetForm().instruments]), [2, false, 0, ['cyl100']], 'markup in a link is inert; a practice reading opens as practice 3');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { i: 'cylinder', e: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.lb.state.eye, !!document.querySelector('#svg .lb-eyedemo')]), [true, true], 'a link can open the eye level demo');
  await sp.goto(BASE + await linkFor({ schema: 7, values: { i: 'balance' } }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.lb.state.kind), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], ['cylinder', true], 'a link of another schema is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'opening links stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── the eye-level demo ── */
  await page.evaluate(() => window.lb.preset('cyl100'));
  const eyeCtl = () => page.evaluate(() => window.panel.control('eye').hidden);
  eq(await eyeCtl(), false, 'the Eye level demo switch is shown for a cylinder');
  for (const p of ['balance', 'thermo', 'rulerZero']) { await page.evaluate(p => window.lb.preset(p), p); eq(await eyeCtl(), true, `and hidden for the ${p}`); }
  await page.evaluate(() => window.lb.preset('cyl10'));
  await page.keyboard.press('e');
  await settle(page, 100);
  eq(await page.evaluate(() => [window.lb.state.eye, !!document.querySelector('#svg .lb-eyedemo'), !!document.querySelector('#svg .lb-cylinder')]), [true, true, false], 'E turns the demo on: the side view takes the stage');
  const eyeName = await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'));
  ok(/^Eye level demo: a side view of a graduated cylinder/.test(eyeName) && !/\d/.test(eyeName), 'the picture is named for the demo, with no number in it: ' + eyeName.slice(0, 60));
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg text')].filter(t => /\d/.test(t.textContent)).length), 0, 'no number is drawn on the demo');
  eq(await page.evaluate(() => {
    const y = p => Number(document.querySelector(`#svg [data-part="${p}"]`).getAttribute('cy'));
    const s = y('meniscus-bottom');
    return [y('cross-above') < s - 10, Math.abs(y('cross-level') - s) < 0.01, y('cross-below') > s + 10];
  }), [true, true, true], 'drawn: the eye above sees the surface against a higher mark, level its own, below a lower one');
  /* no leak with the demo on, for 12 readings of each cylinder; Reveal still shows the reading */
  const leaks = await page.evaluate(() => {
    const S = window.lb.state, M = BenchModel, bad = [];
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (hay, s) => new RegExp('(^|[^0-9.])' + esc(s) + '(?![0-9])').test(hay);
    const allText = () => [document.body.innerText, ...[...document.querySelectorAll('#svg text')].map(t => t.textContent),
      ...[...document.querySelectorAll('[aria-label], [aria-valuetext], [title], [alt]')].map(n => ['aria-label', 'aria-valuetext', 'title', 'alt'].map(a => n.getAttribute(a) || '').join(' ')), window.live.last() || ''].join(' | ');
    for (const size of M.CYLINDERS) for (let n = 1; n <= 12; n++) {
      S.kind = 'cylinder'; S.size = size; S.no = n; S.practice = null; S.revealed = false; S.eye = true; window.lb.refresh();
      const r = window.lb.current(), g = M.accepted(r.instrument, r.value), forms = [M.fmt(r.instrument, r.value), M.fmt(r.instrument, g.lo), M.fmt(r.instrument, g.hi)];
      const t = allText();
      forms.forEach(f => { if (has(t, f)) bad.push(size + ' #' + n + ': ' + f + ' before Reveal'); });
      S.revealed = true; window.lb.refresh();
      const t2 = allText();
      forms.forEach(f => { if (!has(t2, f)) bad.push(size + ' #' + n + ': ' + f + ' not shown after Reveal'); });
    }
    S.revealed = false; window.lb.refresh();
    return bad;
  });
  eq(leaks.slice(0, 6), [], `with the demo on, no reading or range is in any text before Reveal, and Reveal shows them (48 readings, ${leaks.length} problems)`);
  await page.evaluate(() => window.lb.preset('thermo'));
  eq(await page.evaluate(() => [window.lb.state.eye, !!document.querySelector('#svg .lb-eyedemo')]), [false, false], 'changing to another instrument turns the demo off');

  /* ── layout: the demo, and every instrument's stage text at 1024x768 (part 2's verifier) ── */
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = await page.evaluate(w => {
      const svg = document.getElementById('svg'), out = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const views = [['eye demo', () => { window.lb.preset('cyl100'); window.lb.setEye(true); }]];
      ['cyl10', 'cyl100', 'balance', 'thermo', 'rulerOff'].forEach(p => views.push([p, () => { window.lb.preset(p); }]));
      for (const [name, go] of views) {
        go();
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) out.push(name + ': outside the picture: ' + x.s);
          if ((w === 1280 || w === 1024) && x.px < 24) out.push(name + `: "${x.s}" is ${x.px.toFixed(1)} px at ${w}`);
        });
        if (name === 'eye demo') for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push(name + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        if (name === 'balance' && w !== 1920) {
          const nums = [...svg.querySelectorAll('[data-part="beam-r100"] [data-part="scale"]')].map(t => t.getBoundingClientRect()).sort((a, b) => a.left - b.left);
          let gap = Infinity;
          for (let i = 1; i < nums.length; i++) gap = Math.min(gap, nums[i].left - nums[i - 1].right);
          if (gap < 6) out.push(`the 10 g beam's numbers are ${gap.toFixed(1)} px apart at ${w}`);
        }
      }
      window.lb.setEye(false);
      return out;
    }, w);
    eq(bad.slice(0, 8), [], `${w}x${h}: the demo's text inside the picture and not overlapping; every stage text 24 px and up at 1280x720 and 1024x768; the 10 g beam's numbers 6 px apart or more (${bad.length} problems)`);
    const side = await page.evaluate(() => { const p = document.getElementById('panel'); return p.scrollWidth <= p.clientWidth + 1; });
    ok(side, `${w}x${h}: the side column, worksheet card and all, does not scroll sideways`);
  }

  /* the thermometer's tip (part 2's verifier) */
  await page.evaluate(() => { window.lb.preset('thermo'); window.lb.reveal(); });
  ok(/eye level with the top of the column/.test(await page.textContent('#tip')), 'the thermometer tip says to read with the eye level with the top of the column');

  /* ── 360 px ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const go of ['cyl100-eye', 'balance']) {
    await page.evaluate(go => { if (go === 'balance') window.lb.preset('balance'); else { window.lb.preset('cyl100'); window.lb.setEye(true); } window.lb.reveal(); }, go);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${go}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  /* ── axe, both themes ── */
  await page.evaluate(() => { window.lb.preset('cyl100'); window.lb.setEye(true); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the eye demo and the worksheet card (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  await page.evaluate(() => { window.lb.preset('cyl100'); window.lb.setEye(true); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the eye demo and the worksheet card (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-lab-bench-sheet: ${passed} passed, ${failed} FAILED` : `smoke-lab-bench-sheet: ${passed} passed`);
process.exit(failed ? 1 : 0);
