// smoke-slices.mjs — time slices for annotations on 046 (Path 20 P4).
//
//   node Tools/blank-map-generator/test/smoke-slices.mjs   (npm run test:blank-map-slices-smoke, port 8591)
//
// A project with no slices is what it was (no `slices` in its saved data, controls hidden). "Start time slices"
// makes the map's labels slice 1; a blank slice shows none; the slider, previous/next and the keyboard move
// between slices and each keeps its own labels; names are unique and years must be whole numbers; copy starts
// from the slice it was made from; sort puts the dated first; delete asks first and the last slice stays; the
// slices survive a reload; a share link's slices are cleaned on arrival; the PDF sheet holds a different map
// in each panel; "Preview the slices" opens the print kit's preview of the sheet (one Letter page, Print and Close, #printArea
// emptied after) and "Print the slices" prints the same #printArea; auto-play (H04) steps on Playwright's clock, stops at the
// end or on a click or key, loops only when asked, and does not run under reduced motion; and the slice send to Timeline Builder (see smoke-slices-handoff.mjs) is separate.
// Nothing is requested off-site by these steps.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8591;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/046-blank-map-generator.html';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(a === b, `${l}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

console.log('Blank Map — time slices');
const server = await serve(PORT);
const browser = await launch();
const errors = [];
const page = await prepPage(browser, BASE, { width: 1300, height: 950 });
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 700);
const offsite0 = page.__blocked.length;

const data = () => page.evaluate(() => { const w = JSON.parse(localStorage.getItem('bmg_workspace_v1')); return w.projects.find(q => q.id === w.activeId).data; });
const editData = fn => page.evaluate(src => { const w = JSON.parse(localStorage.getItem('bmg_workspace_v1')); const p = w.projects.find(q => q.id === w.activeId); (0, eval)('(' + src + ')')(p.data); localStorage.setItem('bmg_workspace_v1', JSON.stringify(w)); }, fn.toString());
const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await settle(page, 900); };
const shown = () => page.evaluate(() => [...document.querySelectorAll('#labelLayer .bmg-label')].map(n => n.querySelector('.lbl-text').textContent.trim()).sort());

// the map
await page.selectOption('#baseMapSelect', 'usa-48');
await page.click('#btnBaseMap');
await page.waitForFunction(() => !document.getElementById('baseCanvas').hidden, null, { timeout: 20000 });
await settle(page, 300);

// no slices yet
let d = await data();
ok(!('slices' in d), 'a project with no slices stores no slices field');
ok(await page.isVisible('#btnSliceStart') && !(await page.isVisible('#sliceControls')), 'only the Start button shows');

// two labels on slice 1
await editData(d => { d.labels = [{ id: 'a1', x: 600, y: 900, text: 'Louisiana Purchase', color: null, bold: false, italic: false, size: 'medium' }, { id: 'a2', x: 1200, y: 800, text: 'Missouri', color: null, bold: false, italic: false, size: 'medium' }]; });
await reload();
eq((await shown()).join('|'), 'Louisiana Purchase|Missouri', 'the seeded labels show');
await page.click('#btnSliceStart');
await settle(page, 200);
d = await data();
ok(d.slices && d.slices.list.length === 1 && d.slices.active === 's1', 'Start makes one slice and it is active');
ok(await page.isVisible('#sliceControls') && !(await page.isVisible('#btnSliceStart')), 'the controls show and Start goes');
eq(await page.textContent('#sliceReadout'), 'Slice 1 of 1: Slice 1', 'the readout names the slice');
eq(await page.inputValue('#sliceName'), 'Slice 1', 'the name field shows it');

// name and year, then a blank slice
await page.fill('#sliceName', '1803');
await page.fill('#sliceYear', '1803');
await page.dispatchEvent('#sliceYear', 'change');
await page.dispatchEvent('#sliceName', 'change');
d = await data();
ok(d.slices.list[0].name === '1803' && d.slices.list[0].year === 1803, 'name and year are saved');
await page.click('#btnSliceAdd');
await settle(page, 300);
eq((await shown()).length, 0, 'a blank slice shows no labels');
d = await data();
ok(d.slices.active === 's2' && d.labels.length === 0 && d.slices.list.length === 2, 'it is active and the live labels are empty');
ok(await page.evaluate(() => document.activeElement.id) === 'sliceName', 'focus goes to the new slice\'s name');
await page.fill('#sliceName', '1850');
await page.dispatchEvent('#sliceName', 'change');
await page.fill('#sliceYear', 'eighteen fifty');
await page.dispatchEvent('#sliceYear', 'change');
ok(/not a year/.test(await page.textContent('#sliceNote')), 'a year that is not a number is said so: ' + await page.textContent('#sliceNote'));
eq(await page.inputValue('#sliceYear'), '', 'and left blank');
await page.fill('#sliceYear', '1850');
await page.dispatchEvent('#sliceYear', 'change');
await editData(d => { d.labels = [{ id: 'b1', x: 600, y: 900, text: 'Louisiana Purchase', color: null, bold: false, italic: false, size: 'medium' }, { id: 'b2', x: 300, y: 1000, text: 'California', color: null, bold: false, italic: false, size: 'medium' }, { id: 'b3', x: 900, y: 700, text: 'Texas', color: null, bold: false, italic: false, size: 'medium' }]; });
await reload();
eq((await shown()).join('|'), 'California|Louisiana Purchase|Texas', 'after a reload the active slice is the one that was on the map');
eq(await page.textContent('#sliceReadout'), 'Slice 2 of 2: 1850, 1850', 'the readout carries name and year');

// moving between slices
await page.fill('#sliceRange', '0');
await page.dispatchEvent('#sliceRange', 'input');
await settle(page, 300);
eq((await shown()).join('|'), 'Louisiana Purchase|Missouri', 'the slider back to slice 1 brings its labels');
d = await data();
ok(d.slices.active === 's1' && d.slices.list[1].content && d.slices.list[1].content.labels.length === 3, 'and slice 2 is stored with its three');
ok(await page.isDisabled('#btnSlicePrev') && !(await page.isDisabled('#btnSliceNext')), 'previous is off on the first slice');
await page.click('#btnSliceNext');
await settle(page, 300);
eq((await shown()).join('|'), 'California|Louisiana Purchase|Texas', 'Next shows slice 2');
ok(await page.isDisabled('#btnSliceNext'), 'next is off on the last');
await page.click('#btnSlicePrev');
await settle(page, 200);
eq((await shown()).length, 2, 'Previous goes back');
eq(await page.getAttribute('#sliceRange', 'aria-valuetext'), 'Slice 1 of 2: 1803, 1803', 'the slider says where it is in words');

// copy
await page.click('#btnSliceCopy');
await settle(page, 300);
eq((await shown()).join('|'), 'Louisiana Purchase|Missouri', 'a copied slice starts as the one it was made from');
d = await data();
eq(d.slices.list.map(s => s.id).join(), 's1,s3,s2', 'and goes after it');
await page.fill('#sliceName', '1803');
await page.dispatchEvent('#sliceName', 'change');
eq(await page.inputValue('#sliceName'), '1803 (2)', 'a name already in use gets a number');
await page.fill('#sliceYear', '1804');
await page.dispatchEvent('#sliceYear', 'change');
await page.click('#btnSliceSort');
d = await data();
eq(d.slices.list.map(s => s.year).join(), '1803,1804,1850', 'Sort by year orders them');

// delete asks first
let asked = 0;
page.once('dialog', dlg => { asked++; dlg.dismiss(); });
await page.click('#btnSliceDelete');
eq(asked, 1, 'delete asks first');
eq((await data()).slices.list.length, 3, 'and Cancel keeps the slice');

// the sheet: a different map in each panel
await page.evaluate(() => {
  window.__sheet = null;
  const orig = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function (...a) { window.__sheet = this; return orig.apply(this, a); };
  // the panels the sheet draws, as a hash of their pixels, in order
  window.__panels = [];
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...r) {
    if (img instanceof HTMLCanvasElement && img.width < 3000 && img.width > 100 && img !== document.getElementById('baseCanvas') && this.canvas.width > 1000 && r.length === 4) {
      const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
      let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0;
      window.__panels.push(h);
    }
    return draw.call(this, img, ...r);
  };
});
await page.click('#sliceRange');
await page.fill('#sliceRange', '0');
await page.dispatchEvent('#sliceRange', 'input');
await settle(page, 300);
const dl = page.waitForEvent('download', { timeout: 40000 }).catch(() => null);
await page.click('#btnSlicePdf');
const file = await dl;
ok(file && file.suggestedFilename() === 'map-slices.pdf', 'Save the slices as PDF downloads map-slices.pdf: ' + (file && file.suggestedFilename()));
const panels = await page.evaluate(() => {
  const c = window.__sheet;
  if (!c) return null;
  const ctx = c.getContext('2d'), W = c.width, H = c.height;
  // three panels: find ink columns outside the white margin and compare thirds of the used area
  const d = ctx.getImageData(0, 0, W, H).data;
  let minX = W, maxX = 0;
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4; if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) { if (x < minX) minX = x; if (x > maxX) maxX = x; } }
  return { W, H, minX, maxX, ink: maxX > minX };
});
ok(panels && panels.ink && panels.W > 1000, 'the sheet is drawn at print size: ' + JSON.stringify(panels));

const hashes = await page.evaluate(() => window.__panels);
ok(hashes.length === 3, 'one panel is drawn for each of the three slices: ' + hashes.length);
ok(hashes.length === 3 && hashes[0] === hashes[1] && hashes[0] !== hashes[2], 'the panels differ by their slice: slice 1 and its copy match, slice 2 (three labels) does not: ' + JSON.stringify(hashes));

// changing nothing on the live map: after the sheet, slice 1 is still on the map with its labels
eq((await shown()).join('|'), 'Louisiana Purchase|Missouri', 'building the sheet leaves the map as it was');
d = await data();
ok(d.labels.length === 2 && d.slices.active === 's1', 'and the saved slice is still slice 1: ' + JSON.stringify([d.labels.map(l => l.text), d.slices.active, d.slices.list.map(s => s.id + ':' + (s.content ? s.content.labels.length : 'live'))]));

// the print preview (AI-41): "Preview the slices" shows the sheet in the print kit's preview, on Letter, one page, and
// prints nothing; closing it empties #printArea; its Print prints that sheet once; "Print the slices" prints the same
// #printArea, and afterprint empties it. Nothing is saved by either beyond what the sheet's own build saves.
await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
// the sheet's build saves once (its existing guard), which moves updatedAt and nothing else
const savedNow = () => page.evaluate(() => localStorage.getItem('bmg_workspace_v1').replace(/"updatedAt":\d+/, ''));
const savedBefore = await savedNow();
const sheetState = () => page.evaluate(() => ({
  imgs: document.querySelectorAll('#printArea img').length,
  cls: document.body.classList.contains('printing-slices'),
  stage: document.getElementById('printExportStage').children.length,
  prints: window.__printCalls,
  dialogs: document.querySelectorAll('dialog.pk-preview').length,
}));
const openSlicePreview = async () => {
  await page.click('#btnSlicePreview');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 40000 });
  await settle(page, 200);
  return page.evaluate(() => {
    const dlg = document.querySelector('dialog.pk-preview');
    const d = dlg.querySelector('iframe').contentDocument;
    const img = d.querySelector('#printArea img');
    const r = img && img.getBoundingClientRect();
    return {
      pages: Number(dlg.getAttribute('data-pk-pages')),
      title: dlg.querySelector('.pk-preview-title').textContent,
      status: dlg.querySelector('.pk-preview-status').textContent,
      paper: [dlg.querySelector('.pk-preview-sheet').style.width, dlg.querySelector('.pk-preview-sheet').style.height],
      img: img ? { w: Math.round(r.width), h: Math.round(r.height), loaded: img.complete && img.naturalWidth > 1000 } : null,
      print: !!dlg.querySelector('.pk-preview-print'),
      focusIn: dlg.contains(document.activeElement),
    };
  });
};
const tag = await page.evaluate(() => { const b = document.getElementById('btnSlicePreview'); return [b.tagName, b.type, b.textContent, b.nextElementSibling && b.nextElementSibling.id]; });
eq(tag.join('|'), 'BUTTON|button|Preview the slices|btnSlicePrint', 'a "Preview the slices" button sits right before "Print the slices"');
let pv = await openSlicePreview();
eq(pv.pages, 1, 'the preview of a Letter sheet is one page');
eq(pv.status, 'Page 1 of 1', 'and says so');
eq(pv.paper.join('x'), '816pxx1056px', 'on Letter, the way round the sheet is');
ok(pv.img && pv.img.loaded && pv.img.w === 816 && pv.img.h === 1056, 'the sheet is the whole page in the preview: ' + JSON.stringify(pv.img));
eq(pv.title, 'Print preview: time slices', 'the title says what it is');
ok(pv.print && pv.focusIn, 'it has its own Print, and the focus is inside it');
let st = await sheetState();
ok(st.imgs === 1 && st.cls && st.prints === 0 && st.stage === 0, 'while it is open the sheet is in #printArea, nothing printed, the map export stage untouched: ' + JSON.stringify(st));
await page.keyboard.press('Escape');
await settle(page, 200);
st = await sheetState();
ok(st.dialogs === 0 && st.imgs === 0 && !st.cls && st.prints === 0, 'Escape closes it and empties #printArea, so Ctrl+P prints the map again: ' + JSON.stringify(st));
eq(await page.evaluate(() => document.activeElement.id), 'btnSlicePreview', 'and the focus is back on the button');
ok(!(await page.evaluate(() => !!document.getElementById('pk-page-style'))), 'the kit leaves no @page rule of its own: the page is 046\'s');
await openSlicePreview();
await page.click('.pk-preview-close');
await settle(page, 200);
st = await sheetState();
ok(st.dialogs === 0 && st.imgs === 0 && !st.cls && st.prints === 0, 'Close does the same: ' + JSON.stringify(st));
await openSlicePreview();
await page.click('.pk-preview-print');
await settle(page, 200);
st = await sheetState();
ok(st.dialogs === 0 && st.prints === 1 && st.imgs === 1 && st.cls, 'its Print closes it and prints the sheet once: ' + JSON.stringify(st));
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'Chromium\'s PDF of that print is one page, the count the preview gave');
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
st = await sheetState();
ok(st.imgs === 0 && !st.cls, 'afterprint empties it: ' + JSON.stringify(st));
await page.click('#btnSlicePrint');
await page.waitForFunction(() => window.__printCalls === 2, null, { timeout: 40000 });
st = await sheetState();
ok(st.imgs === 1 && st.cls && st.stage === 0 && st.dialogs === 0, '"Print the slices" prints the same #printArea, with no preview: ' + JSON.stringify(st));
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
eq((await sheetState()).imgs, 0, 'and afterprint empties it');
eq(await savedNow(), savedBefore, 'previewing and printing change nothing saved but the time');
eq((await shown()).join('|'), 'Louisiana Purchase|Missouri', 'and the map is as it was');
// a widescreen page: the sheet's own page is 11 x 6.19 in, shown fitted to Letter turned, and the title says so
await page.selectOption('#pageFormatSelect', 'widescreen');
await settle(page, 400);
pv = await openSlicePreview();
eq(pv.paper.join('x'), '1056pxx816px', 'a widescreen sheet is shown on Letter turned');
eq(pv.pages, 1, 'still one page');
ok(/shown on Letter \(it prints on its own 11 × 6\.19 in page\)/.test(pv.title), 'and the title says what page it prints on: ' + pv.title);
ok(pv.img && pv.img.w === 1056 && pv.img.h === 816, 'the sheet is fitted into it: ' + JSON.stringify(pv.img));
await page.keyboard.press('Escape');
await settle(page, 200);
await page.selectOption('#pageFormatSelect', 'letter');
await settle(page, 400);
eq((await data()).pageFormat.type, 'letter', 'back on Letter');

// the send to Timeline Builder: every slice, each dated by its slice's year; or only the slice on the map
await page.click('#btnLabelSets');
await settle(page, 300);
ok(await page.isVisible('#timelineAllSlicesWrap'), 'the "send every slice" box shows once there are slices');
const sendUrl = () => page.evaluate(() => {
  let captured = null;
  const realOpen = window.open;
  window.open = (u) => { captured = u; return { closed: false }; };
  document.getElementById('btnToTimeline').click();
  window.open = realOpen;
  return captured;
});
const eventsOf = async url => {
  const tl = await browser.newPage();
  await tl.goto(url, { waitUntil: 'networkidle' });
  await new Promise(r => setTimeout(r, 900));
  const ev = await tl.evaluate(() => { const n = localStorage.getItem('gvb-timeline:current'); const doc = n && JSON.parse(localStorage.getItem('gvb-timeline:data:' + n) || 'null'); return doc ? doc.events.map(e => e.title + '@' + e.yearStart) : null; });
  await tl.close();
  return ev;
};
const allUrl = await sendUrl();
ok(/015-timeline-builder\.html\?timeline=/.test(allUrl || ''), 'it opens a Timeline Builder link');
ok(/dated by their slice/.test(await page.textContent('#labelSetStatus')), 'and says the dates came from the slices: ' + await page.textContent('#labelSetStatus'));
const evAll = await eventsOf(allUrl);
ok(evAll && evAll.length === 7, 'every label of every slice becomes an event (7): ' + JSON.stringify(evAll));
ok(evAll && evAll.filter(e => /@1803$/.test(e)).length === 2 && evAll.filter(e => /@1804$/.test(e)).length === 2 && evAll.filter(e => /@1850$/.test(e)).length === 3, 'each dated by its slice: ' + JSON.stringify(evAll));
await page.uncheck('#timelineAllSlices');
const evOne = await eventsOf(await sendUrl());
ok(evOne && evOne.length === 2 && evOne.every(e => /@0$/.test(e)), 'with the box cleared only the slice on the map goes, at year 0: ' + JSON.stringify(evOne));
await page.check('#timelineAllSlices');

// a link's slices are cleaned
const arrived = await browser.newPage();
await arrived.goto(URL_PAGE, { waitUntil: 'networkidle' });
const link = await arrived.evaluate(() => window.StateLink.encodeState({
  name: 'Junk', __v: 1, view: { x: 0, y: 0, scale: 1 }, labels: [], markers: [], mapId: null,
  slices: { list: [{ id: 's1', name: 'Real', year: 1900 }, { id: '<img src=x>', name: 'Bad' }, { id: 's2', name: 'Fine', year: 1.5, content: { labels: 'nope' } }], active: 'zzz' },
}));
await arrived.goto(URL_PAGE + '?map=' + link, { waitUntil: 'networkidle' });
await settle(arrived, 900);
const got = await arrived.evaluate(() => { const w = JSON.parse(localStorage.getItem('bmg_workspace_v1')); return w.projects.find(q => q.id === w.activeId).data.slices; });
ok(got && got.list.length === 2 && got.active === 's1' && got.list[1].year === null && got.list[1].content && got.list[1].content.labels.length === 0, 'a link\'s slices arrive cleaned: ' + JSON.stringify(got));
await arrived.close();

// auto-play (H04), on its own page with Playwright's clock so every step is timed exactly: the same three slices,
// copied in from the page above. Play steps at the chosen speed, stops at the last slice (or loops with Loop), and a
// click, a key, the slider, Next or a hidden tab stops it; it never starts by itself and does not run at all under
// prefers-reduced-motion. Each step saves exactly as a press of Next does and leaves no undo.
const workspace = await page.evaluate(() => localStorage.getItem('bmg_workspace_v1'));
const pp = await prepPage(browser, BASE, { width: 1300, height: 950 });
pp.on('pageerror', e => errors.push(e.message));
pp.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await pp.clock.install();
await pp.goto(URL_PAGE, { waitUntil: 'networkidle' });
await pp.evaluate(w => localStorage.setItem('bmg_workspace_v1', w), workspace);
await pp.reload({ waitUntil: 'networkidle' });
await settle(pp, 900);
const readout = () => pp.textContent('#sliceReadout');
const playState = () => pp.evaluate(() => { const b = document.getElementById('btnSlicePlay'); return b.textContent + '|' + b.getAttribute('aria-pressed'); });
const S1 = 'Slice 1 of 3: 1803, 1803', S2 = 'Slice 2 of 3: 1803 (2), 1804', S3 = 'Slice 3 of 3: 1850, 1850';
const toSlice = async i => { await pp.fill('#sliceRange', String(i)); await pp.dispatchEvent('#sliceRange', 'input'); };
eq(await readout(), S1, 'auto-play: the copied project opens on slice 1');
const playRow = await pp.evaluate(() => {
  const b = document.getElementById('btnSlicePlay'), sp = document.getElementById('sliceSpeed');
  return [b.tagName, b.disabled, [...sp.options].map(o => o.value + ':' + o.textContent).join(','), sp.value, document.getElementById('sliceLoop').checked].join('|');
});
eq(playRow, 'BUTTON|false|5000:Slow (5 s),3000:Medium (3 s),1500:Fast (1.5 s)|3000|false', 'a Play button, Slow/Medium/Fast with Medium chosen, and Loop off');
await pp.clock.pauseAt((await pp.evaluate(() => Date.now())) + 1000);
await pp.clock.runFor(10000);
ok(await readout() === S1 && await playState() === 'Play|false', 'it never starts by itself');
// what one press of Next writes, to hold a played step to
await pp.evaluate(() => {
  window.__writes = 0;
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === 'bmg_workspace_v1') window.__writes++; return set.call(this, k, v); };
});
await pp.click('#btnSliceNext');
const perNext = await pp.evaluate(() => window.__writes);
ok(perNext >= 1, 'a press of Next saves: ' + perNext);
await toSlice(0);
// Fast: a step every 1.5 s, then it stops on the last slice
await pp.selectOption('#sliceSpeed', '1500');
await pp.evaluate(() => { window.__writes = 0; });
await pp.click('#btnSlicePlay');
eq(await playState(), 'Pause|true', 'Play turns into Pause, pressed');
await pp.clock.runFor(1499);
eq(await readout(), S1, 'nothing moves before the first 1.5 s are up');
await pp.clock.runFor(1);
eq(await readout(), S2, 'at 1.5 s it shows slice 2');
eq(await pp.evaluate(() => window.__writes), perNext, 'and that step saved exactly what a press of Next saves');
await pp.clock.runFor(1500);
eq(await readout(), S3, 'at 3 s, slice 3');
eq(await playState(), 'Play|false', 'and it stops on the last slice');
eq(await pp.textContent('#sliceNote'), 'Played to the last slice.', 'saying so');
eq(await pp.evaluate(() => window.__writes), perNext * 2, 'two steps, two saves');
ok(await pp.isDisabled('#btnUndo'), 'playing leaves nothing to undo');
await pp.clock.runFor(6000);
eq(await readout(), S3, 'no step after the end');
// from the last slice Play starts again from the first; Slow is 5 s; a click on the map stops it
await pp.selectOption('#sliceSpeed', '5000');
await pp.click('#btnSlicePlay');
eq(await readout(), S1, 'Play on the last slice starts again from the first');
await pp.clock.runFor(4999);
eq(await readout(), S1, 'Slow waits 5 s');
await pp.clock.runFor(1);
eq(await readout(), S2, 'then steps');
await pp.click('#viewport', { position: { x: 40, y: 40 } });
ok(await playState() === 'Play|false' && await pp.textContent('#sliceNote') === 'Stopped.', 'a click on the map stops it: ' + await pp.textContent('#sliceNote'));
await pp.clock.runFor(12000);
eq(await readout(), S2, 'and nothing moves after');
// Loop: from the last slice, Medium, back round to the first; then a key stops it
await pp.check('#sliceLoop');
await pp.selectOption('#sliceSpeed', '3000');
await toSlice(2);
await pp.click('#btnSlicePlay');
await pp.clock.runFor(3000);
eq(await readout(), S1, 'with Loop the last slice goes on to the first, at Medium\'s 3 s');
await pp.clock.runFor(3000);
ok(await readout() === S2 && await playState() === 'Pause|true', 'and it keeps playing');
await pp.keyboard.press('Escape');
eq(await playState(), 'Play|false', 'Escape stops it');
await pp.clock.runFor(9000);
eq(await readout(), S2, 'for good');
await pp.uncheck('#sliceLoop');
// the speed and Loop are this page's: nothing of them is saved
const savedPlay = JSON.parse(await pp.evaluate(() => localStorage.getItem('bmg_workspace_v1')));
ok(!/sliceSpeed|sliceLoop|"loop"|"speed"/.test(JSON.stringify(savedPlay)), 'the speed and Loop are not saved');
// a key anywhere else, Next, the slider and a hidden tab each stop it; Pause pauses
const playThen = async fn => { await toSlice(0); await pp.click('#btnSlicePlay'); await fn(); const st = await playState(); await pp.clock.runFor(4000); return st; };
eq(await playThen(() => pp.click('#btnSliceNext')), 'Play|false', 'Next stops it');
eq(await readout(), S2, 'after moving one slice, by itself, not by the timer');
eq(await playThen(async () => { await pp.focus('#sliceName'); await pp.keyboard.press('a'); }), 'Play|false', 'a key typed elsewhere stops it');
eq(await readout(), S1, 'and it stays put');
await pp.fill('#sliceName', '1803');
await pp.dispatchEvent('#sliceName', 'change');
eq(await playThen(() => pp.dispatchEvent('#sliceRange', 'input')), 'Play|false', 'the slider stops it');
eq(await playThen(() => pp.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; })), 'Play|false', 'a hidden tab stops it');
ok(/Paused while the tab was hidden/.test(await pp.textContent('#sliceNote')), 'saying so: ' + await pp.textContent('#sliceNote'));
eq(await playThen(() => pp.click('#btnSlicePlay')), 'Play|false', 'Pause pauses');
eq(await pp.textContent('#sliceNote'), 'Paused.', 'and says so');
eq(await readout(), S1, 'on the slice it was on');
// the keyboard: Space on the button plays, and the speed can be changed while it plays without stopping it
await toSlice(0);
await pp.focus('#btnSlicePlay');
await pp.keyboard.press('Space');
eq(await playState(), 'Pause|true', 'Space on the button plays');
await pp.selectOption('#sliceSpeed', '1500');
eq(await playState(), 'Pause|true', 'changing the speed does not stop it');
await pp.clock.runFor(3000);
eq(await readout(), S2, 'the step already timed keeps its 3 s');
await pp.clock.runFor(1500);
eq(await readout(), S3, 'the next one takes the new 1.5 s');
// reduced motion: Play does not run, and the note says to press Next
await toSlice(0);
await pp.emulateMedia({ reducedMotion: 'reduce' });
await pp.click('#btnSlicePlay');
eq(await playState(), 'Play|false', 'under reduced motion Play does not start');
ok(/Press Next to step\.$/.test(await pp.textContent('#sliceNote')), 'and the note says to press Next: ' + await pp.textContent('#sliceNote'));
await pp.clock.runFor(12000);
eq(await readout(), S1, 'nothing moves');
await pp.emulateMedia({ reducedMotion: 'no-preference' });
// one slice: nothing to play
await pp.evaluate(() => { window.confirm = () => true; });
await toSlice(1); await pp.click('#btnSliceDelete');
await toSlice(1); await pp.click('#btnSliceDelete');
ok(await pp.isDisabled('#btnSlicePlay'), 'with one slice left Play is off');
await pp.clock.resume();
await pp.context().close();

// keyboard-only: the slider is a native range and the controls are reachable
const a11y = await a11yScan(page, { impact: 'serious' });
ok(!a11y || a11y.length === 0, 'axe: no serious or critical violations with slices on' + (a11y && a11y.length ? ' ' + JSON.stringify(a11y.map(v => v.id)) : ''));

const real = errors.filter(e => !/Failed to load resource|net::ERR/.test(e));
ok(real.length === 0, 'no console errors: ' + JSON.stringify(real));
ok(page.__blocked.length === offsite0, 'nothing requested off-site: ' + JSON.stringify(page.__blocked));
await browser.close();
server.close();
console.log(failed ? `${failed} failed, ${passed} passed` : `smoke-slices: all ${passed} passed`);
process.exit(failed ? 1 : 0);
