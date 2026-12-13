// smoke-map-scale.mjs — 117 Map Scale & Distance Generator in a real browser (H17, AI-174).
//
//   node Tools/map-scale-distance/test/smoke-map-scale.mjs   (npm run test:map-scale-smoke)
//
// What it holds: each of the three maps draws its outlines, six lettered cities, a scale bar
// whose drawn length is the bar maths' and a compass; the on-screen questions are the pure
// module's for the stored seed, and the key's numbers match them; the worksheet's print preview
// is one page (map, bar and questions) and the key's one page, for every map and for twelve
// questions; units, count and question kinds change the questions and are saved in one named
// worksheet (msd_docs_v1 and msd_doc:<name>, nothing else); a second worksheet and a rename; the
// projector view reveals and moves by keyboard; Ctrl+P with no button pressed prints the
// worksheet; axe clean in both themes; nothing offsite.
// Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8960;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/117-map-scale-distance.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const seedDoc = (name, d) => [['msd_docs_v1', JSON.stringify({ v: 1, data: { names: [name], current: name } })],
  ['msd_doc:' + name, JSON.stringify({ v: 1, data: Object.assign({ name }, d) })]];

async function open(browser, pairs, dark) {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  const offsite = [];
  page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) offsite.push(r.url()); });
  page.__offsite = offsite;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.__errors = errors;
  await page.addInitScript(([p, dk]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (!sessionStorage.getItem('__seeded')) {
      p.forEach(([k, v]) => localStorage.setItem(k, v));
      if (dk) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
      sessionStorage.setItem('__seeded', '1');
    }
  }, [pairs || [], !!dark]);
  await page.goto(URL_PAGE);
  await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 });
  await settle(page, 150);
  return page;
}
const ready = async page => { await page.waitForFunction(() => document.body.dataset.ready === 'yes'); await settle(page, 250); };
const changed = async (page, fn) => { await page.evaluate(() => { document.body.dataset.ready = 'no'; }); await fn(); await ready(page); };

/** What the page shows, and the pure module's answer for the same stored worksheet. */
async function readBoth(page) {
  return page.evaluate(async () => {
    const L = await import('./map-scale-distance/msd-logic.js');
    const M = await import('./map-scale-distance/msd-map.js');
    const ix = JSON.parse(localStorage.getItem('msd_docs_v1')).data;
    const doc = L.cleanDoc(JSON.parse(localStorage.getItem('msd_doc:' + ix.current)).data, ix.current);
    const bounds = await M.loadBounds(doc.map);
    const r = L.makeQuestions({ map: doc.map, seed: doc.seed, count: doc.count, unit: doc.unit, styles: doc.styles, bounds });
    const svg = document.querySelector('#previewMap svg');
    const bar = [...svg.querySelectorAll('rect.bar-a, rect.bar-b')].filter(x => x.getAttribute('fill-opacity') !== '0');
    const barLen = bar.reduce((s, x) => s + +x.getAttribute('width'), 0);
    return {
      doc,
      want: r.questions.map(q => [q.text, q.answer]),
      short: r.questions.map(q => q.short),
      shown: [...document.querySelectorAll('#qList li')].map(li => [li.children[0].textContent, li.children[1].textContent.replace(/^Answer: /, '')]),
      paths: svg.querySelectorAll('path.land').length,
      dots: svg.querySelectorAll('circle.dot').length,
      letters: [...svg.querySelectorAll('text.lbl')].map(t => t.textContent),
      barLen, wantBar: r.bar.widthUnits, barValue: r.bar.value, barText: [...svg.querySelectorAll('text.bar-t')].map(t => t.textContent),
      rose: svg.querySelectorAll('line.rose').length,
      note: svg.querySelector('text.note-t').textContent,
      legend: [...document.querySelectorAll('#legendList li')].map(li => li.textContent),
      cities: r.cities.map(c => c.letter + ' ' + c.name),
      keys: Object.keys(localStorage).filter(k => k.startsWith('msd')).sort(),
    };
  });
}

/** Opens a preview and returns its page count, then closes it. */
async function previewPages(page, btn) {
  await page.click('#' + btn);
  await page.waitForSelector('dialog.pk-preview[open]');
  await settle(page, 400);
  const pages = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  const text = await page.evaluate(() => document.getElementById('printArea').innerText);
  await page.keyboard.press('Escape');
  await settle(page, 100);
  return { pages, text };
}

const server = await serve(PORT);
const browser = await launch();
try {
  /* 1. a first visit: one worksheet stored, the USA map, eight questions */
  {
    const page = await open(browser);
    const s = await readBoth(page);
    eq(s.doc.map, 'usa-48', 'first visit: the USA map');
    eq(s.keys, ['msd_doc:Worksheet 1', 'msd_docs_v1'], 'first visit: one worksheet and the index are stored, nothing else');
    eq(s.shown, s.want, 'first visit: the questions shown are the pure module\'s for the stored seed');
    eq(s.shown.length, 8, 'first visit: eight questions');
    ok(s.paths >= 48, 'first visit: the states are drawn (' + s.paths + ')');
    eq([s.dots, s.letters], [6, ['A', 'B', 'C', 'D', 'E', 'F']], 'first visit: six lettered cities');
    ok(Math.abs(s.barLen - s.wantBar) < 0.05, 'first visit: the drawn bar is as long as the bar maths (' + s.barLen + ' vs ' + s.wantBar + ')');
    ok(s.barText.some(t => t === s.barValue.toLocaleString('en-US') + ' miles'), 'first visit: the bar is labelled with its number and miles');
    eq(s.rose, 8, 'first visit: an eight-point compass');
    eq(s.note, 'Scale accurate along the middle of the map.', 'first visit: the map says where its scale holds');
    eq(s.legend, s.cities, 'first visit: the legend names the six cities');
    ok((await page.textContent('#scaleHint')).includes('accurate along the middle of the map (about 37° N)'), 'first visit: the hint names the middle latitude');

    // Ctrl+P with no button pressed prints the worksheet
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const t = await page.evaluate(() => document.getElementById('printArea').innerText);
    ok(t.includes('Map Scale and Distance') && t.includes('1. ' + s.want[0][0]) && !t.includes('Answer key'), 'Ctrl+P: the worksheet is built');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.emulateMedia({ media: null });

    // the projector view
    await page.click('#stPresentBtn');
    await settle(page, 250);
    ok(await page.evaluate(() => document.getElementById('msdStage').classList.contains('is-fullscreen')), 'projector: Present puts the view on stage');
    eq(await page.textContent('#stQ'), s.want[0][0], 'projector: question 1');
    ok(await page.isHidden('#stA'), 'projector: the answer is hidden');
    await page.keyboard.press('r');
    await settle(page, 100);
    eq([await page.isVisible('#stA'), await page.textContent('#stAns')], [true, s.want[0][1]], 'projector: R reveals the answer');
    await page.keyboard.press('ArrowRight');
    await settle(page, 100);
    eq([await page.textContent('#stCount'), await page.textContent('#stQ'), await page.isHidden('#stA')], ['Question 2 of 8', s.want[1][0], true], 'projector: the arrow moves on and hides the answer');
    await page.click('#stPresentBtn');
    await settle(page, 300);
    ok(!(await page.evaluate(() => document.getElementById('msdStage').classList.contains('is-fullscreen'))), 'projector: Exit presenting leaves');

    // settings change the questions and are saved
    await changed(page, () => page.selectOption('#unitSel', 'km'));
    let s2 = await readBoth(page);
    eq([s2.doc.unit, s2.shown], ['km', s2.want], 'kilometers: saved, and the questions follow');
    ok(s2.shown.some(([, a]) => a.includes('kilometers')) || s2.shown.every(([q]) => !q.startsWith('How far')), 'kilometers: answers in kilometers');
    await changed(page, async () => { await page.fill('#countIn', '12'); await page.press('#countIn', 'Enter'); await page.locator('#countIn').blur(); });
    s2 = await readBoth(page);
    eq([s2.doc.count, s2.shown.length], [12, 12], 'twelve questions');
    await changed(page, () => page.uncheck('#styleChecks input[value="bearing"]'));
    s2 = await readBoth(page);
    ok(!s2.doc.styles.includes('bearing') && s2.shown.every(([q]) => !q.startsWith('In what direction')), 'unticking a kind removes it');
    eq(s2.shown, s2.want, 'and the shown questions are still the module\'s');
    const before = s2.doc.seed;
    await changed(page, () => page.click('#reseedBtn'));
    s2 = await readBoth(page);
    ok(s2.doc.seed !== before, 'New cities and questions: a new seed is saved');
    eq(s2.shown, s2.want, 'New cities and questions: still the module\'s');

    // a reload keeps the worksheet
    const saved = s2.shown;
    await page.reload();
    await ready(page);
    eq((await readBoth(page)).shown, saved, 'a reload shows the same worksheet');

    // a second worksheet and a rename
    await changed(page, () => page.click('#newDocBtn'));
    eq(await page.inputValue('#docName'), 'Worksheet 2', 'New worksheet: Worksheet 2');
    await page.fill('#docName', 'Europe practice');
    await page.press('#docName', 'Enter');
    await page.locator('#docName').blur();
    await settle(page, 100);
    const ks = (await readBoth(page)).keys;
    eq(ks, ['msd_doc:Europe practice', 'msd_doc:Worksheet 1', 'msd_docs_v1'], 'rename: the old name is gone, both worksheets stored');
    eq(await page.$$eval('#docSwitch option', o => o.map(x => x.value)), ['Worksheet 1', 'Europe practice'], 'the switcher lists both');
    await changed(page, () => page.selectOption('#docSwitch', 'Worksheet 1'));
    eq((await readBoth(page)).shown, saved, 'switching back shows Worksheet 1 as it was');
    eq(page.__offsite, [], 'nothing offsite');
    eq(page.__errors, [], 'no page errors');
    await page.context().close();
  }

  /* 2. each map: drawn, and one page for the worksheet and one for the key, at 8 and 12 questions */
  for (const map of ['usa-48', 'europe', 'africa']) {
    for (const [count, unit, names] of [[8, 'mi', true], [12, 'km', true], [12, 'mi', false]]) {
      const page = await open(browser, seedDoc('W', { map, unit, count, seed: 777, styles: ['distance', 'pair', 'closer', 'bearing'], names }));
      const tag = map + ' ' + count + ' ' + unit + (names ? '' : ' no names');
      const s = await readBoth(page);
      eq(s.shown, s.want, tag + ': the questions are the module\'s');
      ok(s.paths > 10 && s.dots === 6, tag + ': outlines and six cities');
      ok(Math.abs(s.barLen - s.wantBar) < 0.05, tag + ': the drawn bar is the bar maths');
      const w = await previewPages(page, 'previewSheetBtn');
      eq(w.pages, 1, tag + ': the worksheet is one page');
      ok(s.want.every(([q], i) => w.text.includes((i + 1) + '. ' + q)), tag + ': with every question, numbered');
      ok(!s.want.some(([, a]) => a.length > 3 && w.text.includes(a)), tag + ': and no answer');
      eq(w.text.includes(s.cities[0]), names, tag + ': the legend ' + (names ? 'is' : 'is not') + ' printed');
      const k = await previewPages(page, 'previewKeyBtn');
      eq(k.pages, 1, tag + ': the key is one page');
      const rows = await page.$$eval('#printArea tbody tr', trs => trs.map(tr => [tr.children[0].textContent, tr.children[1].textContent, tr.children[2].firstChild.textContent]));
      eq(rows, s.want.map(([, a], i) => [String(i + 1), s.short[i], a]), tag + ': the key\'s numbers, questions and answers match the worksheet\'s');
      eq(await page.evaluate(() => window.__printCalls), 0, tag + ': no print() from a preview');
      await page.click('#printKeyBtn');
      eq(await page.evaluate(() => window.__printCalls), 1, tag + ': Print key prints');
      eq(page.__offsite, [], tag + ': nothing offsite');
      eq(page.__errors, [], tag + ': no page errors');
      await page.context().close();
    }
  }

  /* 3. axe, both themes, with the projector answer showing */
  for (const dark of [false, true]) {
    const page = await open(browser, seedDoc('W', { map: 'europe', unit: 'km', count: 8, seed: 5 }), dark);
    await page.click('#stRevealBtn');
    const v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], (dark ? 'dark' : 'light') + ': axe finds nothing serious');
    await page.click('#previewKeyBtn');
    await page.waitForSelector('dialog.pk-preview[open]');
    await settle(page, 300);
    const v2 = await a11yScan(page, { impact: 'serious' });
    eq(v2.map(x => x.id), [], (dark ? 'dark' : 'light') + ': and with the key preview open');
    await page.context().close();
  }

  /* 4. a phone: the controls are reachable and the map fits */
  {
    const page = await prepPage(browser, BASE, { width: 390, height: 844, mobile: true });
    await page.goto(URL_PAGE);
    await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(wide, 'phone: nothing scrolls sideways');
    await page.context().close();
  }

  /* 4b. 360 px: nothing scrolls sideways */
  {
    const page = await prepPage(browser, BASE, { width: 360, height: 740 });
    await page.goto(URL_PAGE);
    await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, 'at 360 px nothing scrolls sideways (' + over + ')');
    await page.context().close();
  }

  /* 5. twelve questions on Africa (the tall map): the words on the printed map stay legible, and the paper under a short sheet is white */
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await page.goto(URL_PAGE);
    await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 });
    await page.selectOption('#mapSel', 'africa');
    await settle(page, 500);
    await page.fill('#countIn', '12');
    await page.dispatchEvent('#countIn', 'change');
    await settle(page, 700);
    await page.evaluate(() => { window.print = () => {}; });
    await page.click('#printSheetBtn');
    await page.emulateMedia({ media: 'print' });
    await settle(page, 300);
    const m = await page.evaluate(() => {
      const svg = document.querySelector('#printArea .msd-map'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const scale = Math.min(r.width / vb.width, r.height / vb.height);   // CSS px per user unit; 0.75 pt per CSS px
      const pt = sel => parseFloat(getComputedStyle(svg.querySelector(sel)).fontSize) * scale * 0.75;
      const fr = svg.querySelector('.frame'), sw = parseFloat(getComputedStyle(fr).strokeWidth), fb = fr.getBBox();
      const stripTop = Number(svg.querySelector('.strip').getAttribute('y'));
      // the frame's whole stroke lies inside the map: half of it outside the SVG vanished on paper (AI-313)
      const frameIn = fb.x - sw / 2 >= 0 && fb.y - sw / 2 >= 0 && fb.x + fb.width + sw / 2 <= vb.width + 1e-6 && fb.y + fb.height + sw / 2 <= stripTop + 1e-6;
      return { frameIn, frame: [fb.x, fb.y, fb.width, fb.height, sw, vb.width, stripTop], bar: pt('.bar-t'), lbl: pt('.lbl'), bodyBg: getComputedStyle(document.body).backgroundColor, htmlBg: getComputedStyle(document.documentElement).backgroundColor, cols: getComputedStyle(document.querySelector('#printArea .pq')).gridTemplateColumns.split(' ').length };
    });
    ok(m.bar >= 9, 'printed, 12 questions on Africa: the scale bar words are at least 9 pt (' + m.bar.toFixed(1) + ')');
    ok(m.lbl >= 9, 'and the city letters are at least 9 pt (' + m.lbl.toFixed(1) + ')');
    eq([m.bodyBg, m.htmlBg], ['rgb(255, 255, 255)', 'rgb(255, 255, 255)'], 'the page behind a short sheet prints white, not the paper tint');
    eq(m.cols, 3, 'twelve questions run in three columns');
    ok(m.frameIn, 'the map frame\'s four edges are drawn whole, inside the map (' + m.frame.join(', ') + ')');
    await page.emulateMedia({ media: null });
    await page.context().close();
  }

  /* 6. the printed frame in a real PDF (AI-322): geometry said the stroke was inside, but on paper
     the right edge of africa-12 and europe-12 was one grey pixel at 300 dpi beside two or three
     black on the others. So the PDF itself is drawn (the vendored pdf.js, 300 dpi) and the ink
     across each edge, at its middle, is compared. */
  for (const [map, count] of [['africa', '12'], ['europe', '12'], ['usa-48', '12'], ['africa', '6'], ['europe', '6']]) {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await page.goto(URL_PAGE);
    await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 });
    await page.selectOption('#mapSel', map);
    await settle(page, 500);
    await page.fill('#countIn', count);
    await page.dispatchEvent('#countIn', 'change');
    await settle(page, 700);
    await page.evaluate(() => { window.print = () => {}; });
    await page.click('#printSheetBtn');
    await settle(page, 300);
    const pdf = await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true });
    await page.goto(BASE + '/no-such-page.html');   // a 404 on the suite's origin: a blank page to draw on
    await page.setContent('<!doctype html><html><body></body></html>');
    await page.addScriptTag({ url: BASE + '/_shared/vendor/pdfjs/pdf.min.js' });
    await page.addScriptTag({ url: BASE + '/_shared/vendor/pdfjs/pdf.worker.min.js' });
    const edges = await page.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const doc = await window.pdfjsLib.getDocument({ data: bytes }).promise;
      const pg = await doc.getPage(1), vp = pg.getViewport({ scale: 300 / 72 });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: cx, viewport: vp }).promise;
      const W = cv.width, H = cv.height, d = cx.getImageData(0, 0, W, H).data;
      const lum = (x, y) => d[(y * W + x) * 4];
      const dark = (x, y) => lum(x, y) < 200;
      const longest = (n, at) => { let b = 0, c = 0; for (let i = 0; i < n; i++) { c = at(i) ? c + 1 : 0; if (c > b) b = c; } return b; };
      // the frame is the outermost long straight lines: columns dark for a fifth of the page, rows for half its width
      const cols = [], rows = [];
      for (let x = 0; x < W; x++) if (longest(H, y => dark(x, y)) > H * 0.2) cols.push(x);
      for (let y = 0; y < H; y++) if (longest(W, x => dark(x, y)) > W * 0.5) rows.push(y);
      if (!cols.length || !rows.length) return null;
      const L = cols[0], R = cols[cols.length - 1], T = rows[0];
      // the map's bottom edge is the first row line below T that is not T's own stroke
      const B = rows.find(y => y > T + 10);
      const ink = (pts) => pts.reduce((a, [x, y]) => a + (255 - lum(x, y)) / 255, 0);
      const my = Math.round((T + B) / 2), mx = Math.round((L + R) / 2), span = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
      return {
        left: ink(span.map(k => [L + k, my])), right: ink(span.map(k => [R + k, my])),
        top: ink(span.map(k => [mx, T + k])), bottom: ink(span.map(k => [mx, B + k])), at: [L, R, T, B, W, H]
      };
    }, pdf.toString('base64'));
    if (!ok(edges && edges.bottom != null, `${map}-${count}: the frame's four edges are found in the PDF`)) { await page.context().close(); continue; }
    const vals = [edges.left, edges.right, edges.top, edges.bottom], lo = Math.min(...vals), hi = Math.max(...vals);
    const txt = vals.map(v => v.toFixed(2)).join(' / ') + ' at ' + edges.at.join(',');
    ok(lo >= 1.5, `${map}-${count}: every frame edge in the PDF is at least 1.5 px of black at 300 dpi (left/right/top/bottom ${txt})`);
    ok(lo / hi >= 0.6, `${map}-${count}: and the four edges carry about the same ink (${txt})`);
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`smoke-map-scale: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
