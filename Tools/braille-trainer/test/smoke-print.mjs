// smoke-print.mjs — 088 Braille Reading Trainer's four printables in a real
// browser (WG22).
//
//   node Tools/braille-trainer/test/smoke-print.mjs
//
// Opens the All signs view, opens its Print card and builds each sheet:
//   - the alphabet wall chart: one landscape Letter page, 26 letters, the capital
//     and number signs and 1-0, each cell 25 mm tall with its label under it
//   - the contraction chart: a page count that holds for every kind, rows that
//     list every sign once
//   - the flashcards: eight to a page, fronts with the tracing note, backs
//     mirrored row by row, a set from "Signs I have learned" or a unit
//   - the practice sheet: twenty words fit two pages and a key; Uncontracted
//     never contracts "the"; an actual-size strip at 6 mm spacing
// And that nothing is stored, no braille ASCII reaches the paper, every Preview
// button is off exactly when its Print button is, text stays inside its card
// on screen (1024x768, 1280x720, 1920x1080) and on paper, and the page does not
// scroll sideways at 360 px. The preview's own page count is held to Chromium's
// PDF for these sheets by Tools/print-kit/test/smoke-preview-adopters.mjs (088).
// Run it under DejaVu too: FONTCONFIG_FILE=<a conf naming only DejaVu>.
//
// Exits 1 on any failure.

/* global BrailleCore -- the page's curriculum, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9720;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/088-braille-reading-trainer.html';
const KEY = 'braille-trainer:state';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBox = (buf) => (buf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+(\d+)\s+(\d+)\s*\]/) || []).slice(1, 3).map(Number);

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(view, seed) {
  const page = await prepPage(browser, BASE, view || { width: 1280, height: 900 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  if (seed) await page.addInitScript(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  await page.goto(URL_PAGE);
  await settle(page, 250);
  await page.click('button[data-view="signs"]');
  await page.click('#printCard summary');
  await settle(page, 100);
  return page;
}
const store = (page) => page.evaluate((k) => JSON.stringify(Object.keys(localStorage).sort().map((x) => [x, localStorage.getItem(x)])), KEY);
async function pressPrint(page, id) {
  const before = await page.evaluate(() => window.__printCalls);
  await page.click('#' + id);
  await settle(page, 150);
  return (await page.evaluate(() => window.__printCalls)) - before;
}
async function pdfOf(page) {
  await page.emulateMedia({ media: 'print' });
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
  await page.emulateMedia({ media: null });
  return buf;
}
async function previewPages(page, id) {
  await page.click('#' + id);
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  const n = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  await page.keyboard.press('Escape');
  await settle(page, 120);
  return n;
}

console.log('Braille Reading Trainer: printables');

// ── the card, on a first visit ──
let page = await open();
const shape = await page.evaluate(() => ({
  areaIsBodyChild: document.getElementById('printArea').parentElement === document.body,
  areaClass: document.getElementById('printArea').className,
  areaShown: getComputedStyle(document.getElementById('printArea')).display,
  buttons: ['wall', 'chart', 'card', 'practice'].map((k) => [document.getElementById(k + 'Preview').textContent, document.getElementById(k + 'Print').disabled, document.getElementById(k + 'Preview').disabled]),
  kinds: [...document.querySelectorAll('#chartKind option')].map((o) => o.value),
  levels: [...document.querySelectorAll('#practiceLevel option')].map((o) => o.value),
  sets: document.querySelectorAll('#cardSet option').length,
  setDefault: document.getElementById('cardSet').value,
}));
ok(shape.areaIsBodyChild && /pk-paper/.test(shape.areaClass), '#printArea is a direct child of <body> and white paper');
eq(shape.areaShown, 'none', 'the sheet is hidden on screen');
eq(shape.buttons.map((b) => b[0]), ['Preview pages', 'Preview pages', 'Preview pages', 'Preview pages'], 'each printable has a Preview pages button');
eq(shape.buttons.map((b) => [b[1], b[2]]), [[false, false], [false, false], [false, false], [true, true]], 'Preview is off exactly when Print is (practice has no words yet)');
eq(shape.kinds, ['wordsigns', 'groupsigns', 'initial', 'final', 'shortforms', 'all'], 'the contraction chart offers its six kinds');
eq(shape.levels, ['uncontracted', 'contracted', 'known'], 'the practice sheet offers its three levels');
eq([shape.sets, shape.setDefault], [23, 'u1'], 'a first visit offers "Signs I have learned" and 22 units, on the first unit');
const stored0 = await store(page);

// ── the wall chart ──
eq(await pressPrint(page, 'wallPrint'), 1, 'Print wall chart calls print() once');
const wall = await page.evaluate(() => {
  const a = document.getElementById('printArea');
  const cells = [...a.querySelectorAll('.bt-wall-cell')];
  return {
    n: cells.length, pages: a.querySelectorAll('.pk-page').length,
    labels: cells.map((c) => c.querySelector('.bt-wall-lbl').textContent),
    svgs: cells.map((c) => c.querySelectorAll('svg').length), circles: cells.map((c) => c.querySelectorAll('circle').length),
    svgText: cells.map((c) => c.querySelector('svg').textContent).join(''),
  };
});
eq(wall.n, 38, 'the wall chart has 38 cells: 26 letters, capital, number, 10 digits');
eq(wall.labels.slice(0, 26).join(''), 'abcdefghijklmnopqrstuvwxyz', 'letters a to z in order');
eq(wall.labels.slice(26), ['capital sign', 'number sign', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], 'then the two signs and 1 to 0');
ok(wall.svgs.every((n) => n === 1) && wall.circles.every((n) => n === 6), 'one cell of six positions under each label');
eq(wall.svgText, '', 'a cell carries no text, so no braille code reaches the paper');
await page.emulateMedia({ media: 'print' });
const wallBox = await page.evaluate(() => [...document.querySelectorAll('#printArea .bt-wall-cell svg')].map((s) => Math.round(s.getBoundingClientRect().height * 25.4 / 96 * 10) / 10));
await page.emulateMedia({ media: null });
ok(wallBox.every((h) => Math.abs(h - 25) < 0.3), `every wall cell is 25 mm tall (${[...new Set(wallBox)]})`);
const wallPdf = await pdfOf(page);
eq([pdfPages(wallPdf), mediaBox(wallPdf)], [1, [792, 612]], 'the wall chart is one landscape Letter page');
eq(await previewPages(page, 'wallPreview'), 1, 'and its preview says one page');

// ── the contraction chart: every kind ──
const want = { wordsigns: [3, 41], groupsigns: [1, 19], initial: [2, 33], final: [1, 12], shortforms: [3, 58], all: [11, 212] };
for (const [kind, [pages, signs]] of Object.entries(want)) {
  await page.selectOption('#chartKind', kind);
  eq(await previewPages(page, 'chartPreview'), pages, `the ${kind} chart is ${pages} page${pages === 1 ? '' : 's'}`);
  const rows = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const body = [...a.querySelectorAll('tbody tr:not(.bt-group)')];
    return { n: body.length, head: [...a.querySelectorAll('thead th')].map((t) => t.textContent), labels: body.map((r) => r.children[1].textContent), cells: body.every((r) => r.querySelectorAll('svg').length >= 1), dots: body.every((r) => /^[1-6](-[1-6])*( \/ [1-6](-[1-6])*)*$/.test(r.children[2].textContent)) };
  });
  eq(rows.n, signs, `${kind}: ${signs} signs listed`);
  eq(rows.head, ['Cell', 'Meaning', 'Dots'], `${kind}: cell, meaning, dots`);
  ok(rows.cells && rows.dots, `${kind}: every row has its cell and its dot numbers`);
  ok(new Set(rows.labels).size === rows.labels.length || kind === 'all', `${kind}: no sign twice`);
}
await page.selectOption('#chartKind', 'all');
const allPdf = await pressPrint(page, 'chartPrint');
eq(allPdf, 1, 'Print chart calls print() once');
eq(pdfPages(await pdfOf(page)), 11, 'the "all" chart is eleven pages in Chromium\'s PDF too');

// ── the flashcards, from a unit ──
await page.selectOption('#cardSet', 'u3');
eq(await pressPrint(page, 'cardPrint'), 1, 'Print flashcards calls print() once');
const cards = await page.evaluate(() => {
  const pagesEl = [...document.querySelectorAll('#printArea .pk-cards')];
  const face = (p) => [...p.querySelectorAll('.bt-card')].map((c) => c.classList.contains('bt-blank') ? null : (c.querySelector('.bt-name') ? c.querySelector('.bt-name').textContent : 'front'));
  return { pages: pagesEl.length, per: pagesEl.map((p) => p.children.length), front: face(pagesEl[0]), back: face(pagesEl[1]), foot: pagesEl[0].querySelector('.bt-foot').textContent,
    dots: pagesEl[1].querySelector('.bt-dots').textContent, kind: pagesEl[1].querySelector('.bt-kind').textContent };
});
eq(cards.pages, 2, 'five signs are two pages: fronts, then backs');
eq(cards.per, [8, 8], 'eight places on each page');
eq(cards.back.slice(0, 6), ['l', 'k', 'n', 'm', null, 'o'], 'the back page has each row reversed (k l | m n | o becomes l k | n m | blank o)');
eq(cards.foot, 'To make it raised: trace each dark dot with glue or puffy paint and let it dry.', 'the front footer says how to raise the dots');
ok(/^Dots? [1-6]/.test(cards.dots), 'the back names the dot numbers');
eq(await page.evaluate(() => ({ ok: !!document.querySelector('#printArea .bt-card .bt-name'), t: [...document.querySelectorAll('#printArea .pk-cards')][0].querySelectorAll('svg').length })), { ok: true, t: 5 }, 'five cells on the fronts');
await page.emulateMedia({ media: 'print' });
const cardPdf = await page.pdf({ preferCSSPageSize: true });
await page.emulateMedia({ media: null });
eq([pdfPages(cardPdf), mediaBox(cardPdf)], [2, [612, 792]], 'two portrait Letter pages in the PDF');
await page.selectOption('#cardSet', 'u22');
eq(await previewPages(page, 'cardPreview'), 8, 'thirty-one shortforms are four sheets of fronts and four of backs');
await page.selectOption('#cardSet', 'learned');
eq(await page.evaluate(() => [document.getElementById('cardPreview').disabled, document.getElementById('cardPrint').disabled, document.getElementById('cardNote').textContent]),
  [true, true, 'Finish a lesson first, or pick a unit.'], 'with nothing learned, "Signs I have learned" turns both buttons off and says why');

// ── the practice sheet ──
const words20 = ['cat', 'children', 'Mr.Lee', '42', 'the', 'and', 'dog', 'bird', 'fish', 'books'].concat(Array.from({ length: 10 }, (_, i) => 'word' + i));
await page.fill('#practiceWords', words20.join(' '));
const note20 = await page.textContent('#practiceNote');
eq(note20, '20 words, 3 pages with the key.', 'the note counts the words and the pages');
eq(await previewPages(page, 'practicePreview'), 3, 'twenty words are two pages and an answer key');
await page.selectOption('#practiceLevel', 'uncontracted');
await pressPrint(page, 'practicePrint');
const prac = await page.evaluate(() => {
  const a = document.getElementById('printArea');
  const rows = [...a.querySelectorAll('.bt-prow')];
  const byWord = (w) => { const k = [...a.querySelectorAll('.bt-krow')].find((r) => r.querySelector('.bt-w').textContent === w); return k.querySelectorAll('svg').length; };
  return { pages: [...a.querySelectorAll('.pk-page')].map((p) => p.className.replace('pk-page ', '')), perPage: [...a.querySelectorAll('.bt-practice')].map((p) => p.querySelectorAll('.bt-prow').length),
    nums: rows.slice(0, 3).map((r) => r.querySelector('.bt-n').textContent), lines: rows.every((r) => r.querySelector('.bt-line')), the: byWord('the'), and: byWord('and'), children: byWord('children'),
    keyRows: a.querySelectorAll('.bt-krow').length, actual: !!a.querySelector('.bt-actual') };
});
eq(prac.pages, ['bt-practice', 'bt-practice', 'bt-key'], 'two practice pages, then the key');
eq(prac.perPage, [10, 10], 'ten rows to a page');
eq(prac.nums, ['1.', '2.', '3.'], 'rows are numbered');
ok(prac.lines, 'every row has its writing line');
eq([prac.the, prac.and, prac.children], [3, 3, 8], 'Uncontracted: "the" and "and" are spelled out, "children" has eight cells');
eq(prac.keyRows, 20, 'the key lists all twenty');
eq(prac.actual, false, 'no actual-size strip until asked');
await page.selectOption('#practiceLevel', 'contracted');
await pressPrint(page, 'practicePrint');
eq(await page.evaluate(() => { const k = [...document.querySelectorAll('#printArea .bt-krow')].find((r) => r.querySelector('.bt-w').textContent === 'the'); return k.querySelectorAll('svg').length; }), 1, 'Contracted: "the" is one cell');
await page.selectOption('#practiceLevel', 'known');
await pressPrint(page, 'practicePrint');
eq(await page.evaluate(() => { const k = [...document.querySelectorAll('#printArea .bt-krow')].find((r) => r.querySelector('.bt-w').textContent === 'the'); return k.querySelectorAll('svg').length; }), 3, 'Signs I know, with nothing learned: "the" stays spelled out');
await page.check('#practiceActual');
await pressPrint(page, 'practicePrint');
await page.emulateMedia({ media: 'print' });
const strip = await page.evaluate(() => { const s = document.querySelector('#printArea .bt-actual'); const svg = s.querySelector('svg'); const r = svg.getBoundingClientRect(); const mm = (px) => Math.round(px * 25.4 / 96 * 100) / 100;
  return { cells: s.querySelectorAll('svg').length, w: mm(r.width), h: mm(r.height), pitch: mm(s.querySelectorAll('svg')[1].getBoundingClientRect().left - r.left) }; });
await page.emulateMedia({ media: null });
eq([strip.w, strip.h, strip.pitch], [6, 7.5, 6], 'the actual-size strip is at true spacing: 6 mm cells, 2.5 mm dots');
await page.fill('#practiceWords', Array.from({ length: 75 }, (_, i) => 'w' + i).join(' '));
ok(/60 words/.test(await page.textContent('#practiceNote')) && /15 words past the limit of 60 left out/.test(await page.textContent('#practiceNote')), 'a list past 60 words says how many it left out');
await page.fill('#practiceWords', '');
eq(await page.evaluate(() => [document.getElementById('practicePreview').disabled, document.getElementById('practicePrint').disabled]), [true, true], 'with no words both practice buttons are off');
// teacher text is text: nothing typed becomes markup
await page.fill('#practiceWords', '<img src=x onerror=window.__pwned=1> cat');
await pressPrint(page, 'practicePrint');
eq(await page.evaluate(() => [window.__pwned || 0, document.querySelectorAll('#printArea img').length, [...document.querySelectorAll('#printArea .bt-w')].map((e) => e.textContent)]), [0, 0, ['<img', 'src=x', 'onerror=window.__pwned=1', 'cat']], 'a typed word is shown as text, never parsed as markup (and clipped at 24 characters)');

// ── nothing stored, no braille code on paper ──
eq(await store(page), stored0, 'printing every sheet stored nothing (localStorage as it was on arrival)');
await page.fill('#practiceWords', 'the cat');
await pressPrint(page, 'practicePrint');
const paperText = await page.evaluate(() => document.getElementById('printArea').textContent.replace(/\s+/g, ' '));
ok(!/[⠀-⣿]/.test(paperText), 'no Unicode braille on the paper');
ok(!/!|\*N|,THE/.test(paperText.replace(/Answer key|Braille practice|Read each pattern and write the word on the line under it\.|Each pattern, with the word it spells\.|Name _+ Date _+/g, '')), 'no braille ASCII on the paper');
eq(errors, [], 'no page errors');
await page.context().close();

// ── "Signs I have learned" from a seeded state ──
const seeded = await (async () => {
  const p = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await p.goto(URL_PAGE);
  const s = await p.evaluate(() => { const ls = BrailleCore.LESSONS.filter((l) => l.kind === 'learn').slice(0, 3); const done = {}; ls.forEach((l) => { done[l.id] = true; }); return { done, n: BrailleCore.knownFrom(done).size, ids: [...BrailleCore.knownFrom(done)] }; });
  await p.context().close();
  return s;
})();
page = await open({ width: 1280, height: 900 }, { v: 1, done: seeded.done });
eq(await page.evaluate(() => document.getElementById('cardSet').value), 'learned', 'with lessons done, the card set starts on "Signs I have learned"');
ok(seeded.n > 0 && /\(\d+\)/.test(await page.textContent('#cardSet option')), 'and the option shows how many');
await pressPrint(page, 'cardPrint');
eq(await page.evaluate(() => [...document.querySelectorAll('#printArea .pk-cards')].map((p) => p.querySelectorAll('.bt-card:not(.bt-blank)').length)),
  [Math.min(8, seeded.n), Math.min(8, seeded.n)].concat(seeded.n > 8 ? [seeded.n - 8, seeded.n - 8] : []), 'the cards are exactly the signs learned, fronts and backs');
await page.context().close();

// ── text inside its box: the card on screen, three screens ──
for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080], [360, 740]]) {
  const p = await open({ width: w, height: h });
  await p.fill('#practiceWords', 'The quick brown fox jumps over the lazy dog and many more words to practise at once');
  await settle(p, 100);
  const m = await p.evaluate(() => {
    const out = { over: [], overlaps: [], sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    for (const pc of document.querySelectorAll('#printCard .pc')) {
      const box = pc.getBoundingClientRect();
      for (const e of pc.querySelectorAll('h3, p, label, select, textarea, button, input')) {
        const r = e.getBoundingClientRect();
        if (r.width && (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5)) out.over.push(pc.querySelector('h3').textContent + ': ' + (e.id || e.tagName));
        if (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'SELECT') out.over.push(pc.querySelector('h3').textContent + ' scrolls: ' + (e.id || e.tagName));
      }
      const bs = [...pc.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        if (bs[i].left < bs[j].right && bs[j].left < bs[i].right && bs[i].top < bs[j].bottom && bs[j].top < bs[i].bottom) out.overlaps.push(pc.querySelector('h3').textContent);
      }
    }
    const cardBox = document.getElementById('printCard').getBoundingClientRect();
    out.inCard = [...document.querySelectorAll('#printCard .pc')].every((pc) => pc.getBoundingClientRect().right <= cardBox.right + 0.5);
    return out;
  });
  eq(m.over, [], `${w}x${h}: every control and line of text stays inside its print box`);
  eq(m.overlaps, [], `${w}x${h}: the Preview and Print buttons do not overlap`);
  ok(m.inCard, `${w}x${h}: the boxes stay inside the card`);
  if (w === 360) ok(!m.sideways, '360 px: the page does not scroll sideways with the Print card open');
  await p.context().close();
}

// ── text inside its box: the sheets, on paper ──
async function paper(setup, build, viewport) {
  const p = await open({ width: 1280, height: 900 });
  await setup(p);
  await p.click(build);
  await settle(p, 100);
  await p.setViewportSize(viewport);
  await p.emulateMedia({ media: 'print' });
  await settle(p, 100);
  return p;
}
const inside = (sel, inner) => `(() => { const bad = [];
  for (const box of document.querySelectorAll(${JSON.stringify(sel)})) { const b = box.getBoundingClientRect();
    for (const e of box.querySelectorAll(${JSON.stringify(inner)})) { const r = e.getBoundingClientRect();
      if (r.width && (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5)) bad.push(e.className + ':' + e.textContent.slice(0, 20));
      if (e.scrollWidth > e.clientWidth + 1) bad.push('scrolls ' + e.className); } }
  return bad; })()`;
// wall chart on 10 x 7.5 in of paper
let pp = await paper(async () => {}, '#wallPrint', { width: 960, height: 720 });
eq(await pp.evaluate(inside('.bt-wall-cell', '.bt-wall-lbl, svg')), [], 'paper: each wall label and cell sits inside its cell');
const wallFit = await pp.evaluate(() => { const a = document.querySelector('#printArea .bt-wall').getBoundingClientRect(); return a.height; });
ok(wallFit <= 720, `paper: the wall chart is ${Math.round(wallFit)} px tall in a 720 px page`);
await pp.context().close();
// flashcards: the longest backs, unit 22 and the punctuation unit
for (const set of ['u8', 'u15', 'u22', 'u21']) {
  pp = await paper(async (p) => { await p.selectOption('#cardSet', set); }, '#cardPrint', { width: 720, height: 960 });
  eq(await pp.evaluate(inside('.bt-card', '.bt-name, .bt-dots, .bt-kind, .bt-foot, svg')), [], `paper: ${set} card text stays inside every card`);
  eq(await pp.evaluate(() => { const bad = []; for (const c of document.querySelectorAll('#printArea .bt-card')) { const k = [...c.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) if (k[i].left < k[j].right && k[j].left < k[i].right && k[i].top < k[j].bottom - 0.5 && k[j].top < k[i].bottom - 0.5) bad.push(c.className); } return bad; }), [], `paper: ${set} nothing on a card overlaps`);
  await pp.context().close();
}
// the practice sheet and its key, with long words
pp = await paper(async (p) => { await p.fill('#practiceWords', 'internationalization incomprehensibilities Mississippi 1234567890 antidisestablishment cat the ' + Array.from({ length: 14 }, (_, i) => 'extraordinary' + i).join(' ')); await p.selectOption('#practiceLevel', 'uncontracted'); await p.check('#practiceActual'); }, '#practicePrint', { width: 720, height: 960 });
eq(await pp.evaluate(inside('.bt-prow', '.bt-cells, .bt-line')), [], 'paper: each practice row keeps its cells and line inside');
eq(await pp.evaluate(inside('.bt-krow', '.bt-w, .bt-cells')), [], 'paper: each key row keeps its word and cells inside');
eq(await pp.evaluate(() => [...document.querySelectorAll('#printArea .bt-prow .bt-cells')].map((c) => c.children.length > 0 && c.getBoundingClientRect().right <= document.querySelector('#printArea').getBoundingClientRect().right + 0.5).every(Boolean)), true, 'paper: no word runs off the right of the page');
await pp.context().close();
// the contraction chart, every row inside its table
pp = await paper(async (p) => { await p.selectOption('#chartKind', 'all'); }, '#chartPrint', { width: 720, height: 960 });
eq(await pp.evaluate(inside('table.bt-chart tr', 'td, th')), [], 'paper: every chart cell sits inside its row');
eq(await pp.evaluate(() => { const t = document.querySelector('#printArea table').getBoundingClientRect(); return t.right <= document.querySelector('#printArea').getBoundingClientRect().right + 0.5; }), true, 'paper: the chart is no wider than the page');
await pp.context().close();

// ── axe, with the card open ──
page = await open();
await page.fill('#practiceWords', 'cat dog');
// scoped to the card: the faded "unlearned" signs in the grid below it have a contrast finding of their own, from before this card
const violations = await a11yScan(page, { impact: 'serious', include: '#printCard' });
eq(violations.map((v) => v.id), [], 'axe finds nothing serious in the Print card');
await page.context().close();

await browser.close();
await new Promise((r) => server.close(r));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log(`PASS — ${passed} green`);
