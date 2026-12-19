// smoke-lab.mjs — the page of 133 Figurative Language Lab (E15 parts 1 and 2), driven in Chromium.
//
//   node Tools/figurative-language-lab/test/smoke-lab.mjs   (npm run test:figurative-lab)
//
// Pins: a visit stores nothing; "Name it" shows every row, in FllSort.mix() order when no device is
// chosen (one of each device in turn, so the first eight are eight devices), with the ten devices and no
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
// Part 2 (AI-216). Sort: the four default columns and eight cards, all of those devices, no repeat,
// a card in every column; a card is a button that is Selected in words, a column button places it
// (mouse and keyboard), "Cards to sort" takes it back, a column with nothing selected says so;
// Check (and C) marks every placed card Right or Wrong in words and by a solid or dashed border,
// says the count, and leaves an unplaced card unmarked; a move clears the marks; Reset and Deal;
// the device boxes (3 or 4, a fifth disabled, two leave the board empty) and the card count are
// stored and come back; a hidden row is never dealt and the grade filter holds. Layout: at
// 1280x720, 1920x1080 and 1024x768, in the page and in fullscreen, every one of the 340 sentences
// is dealt (deals repeat until each pool is covered) and measured in the tray, selected, and placed
// and checked: every text line inside the stage, none overlapping, no card or column button
// overlapping another, and at 1280x720 all of it 24px or more. Posters: ten pages in teaching
// order, each the name, definition, how to spot it and the first two grade-6 rows of the device
// (a hidden one skipped), ten PDF pages, nothing clipping, every line inside its page and none
// overlapping; their Preview prints nothing. Nothing was printed on paper.
// WE06 (AI-435): 25 devices, 340 rows. The page opens on the Figurative set and Grades 6-8 (164 rows,
// 21 devices); the Device set menu (Figurative, Rhetorical, All) limits the Device menu, the choices, the
// Sort columns, the worksheet list and the posters; the Grade menu is GradeBands (6-8, one grade, 9-10,
// 11-12, all); every row is measured on the Name it stage and the Sort board at three screens, in four
// views (Figurative at 6-8, 9-10 and 11-12, Rhetorical at all grades); the rhetoric Sort board has its
// four columns and fits 1280x720 and 1024x768; posters: 21 by default, 4 for Rhetorical and 25 for All, each
// two lowest-grade rows, 25 PDF pages with nothing clipping; at 360px no tab scrolls sideways under DejaVu.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9100. Exits 1 on any failure.
/* global FllBank -- the page's bank, read inside page.evaluate() */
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
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/figurative-language-lab/fll-sort.js'), 'utf8'), ctx);
const B = ctx.FllBank;
const ALL = B.rows();
const KEYS = B.devices('figurative').map(d => d.key);          // the default Device set, in teaching order
const RHET = B.devices('rhetoric').map(d => d.key);
const inView = (r, set, grade) => (set === 'all' || B.device(r.device).set === set) && (grade === 'all' || (grade === '' ? r.grade <= 8 : String(r.grade) === grade));
const viewRows = (set, grade) => ALL.filter(r => inView(r, set, grade));
const ROWS = viewRows('figurative', '');                         // what the page shows on a first visit
const mixedOf = (set, grade) => ctx.FllSort.mix(viewRows(set, grade), set === 'rhetoric' ? RHET : set === 'all' ? B.DEVICES.map(d => d.key) : KEYS);
const MIXED = mixedOf('figurative', '');
// AI-303: the default worksheet starts round the ten devices from a place that changes each day
// AI-309: the page's clock is pinned, so the rotation (a day count mod 10) never changes between the page and this suite across UTC midnight
const FIXED = new Date('2026-12-07T12:00:00Z');
const ROT = Math.floor(FIXED.getTime() / 864e5) % Math.min(KEYS.length, MIXED.length);
const ROTATED = MIXED.slice(ROT).concat(MIXED.slice(0, ROT));
const D = k => B.DEVICES.find(d => d.key === k);
const NAMES = B.devices('figurative').map(d => d.name);
const GRADE_LABELS = ['Grades 6–8', 'Grade 6', 'Grade 7', 'Grade 8', 'Grades 9–10', 'Grades 11–12', 'All grades 6–12'];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.clock.setFixedTime(FIXED);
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
const LAYOUT = `(function (rootSel, boxSel, labelSel, scrolls) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  /* a box that scrolls up and down (Sort in fullscreen): its height is its scroll height, its width is not */
  if (scrolls) {
    if (box.scrollWidth > box.clientWidth + 1) bad.push('the box scrolls sideways: ' + box.scrollWidth + ' > ' + box.clientWidth);
    var top = B.top - box.scrollTop;
    B = { left: B.left, right: B.right, top: top, bottom: top + box.scrollHeight };
  }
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
/* Places every card in the tray, in the page: an even card in its own column, an odd one in the first
   other column (so both marks show), leaving `leave` cards in the tray. */
const PLACE_ALL = `(function (leave) {
  leave = leave || 0;
  var ids = Array.prototype.map.call(document.querySelectorAll('#sortView .fll-tray .fll-sortcard'), function (n) { return n.dataset.id; });
  var cols = Array.prototype.map.call(document.querySelectorAll('#sortView .fll-colbtn'), function (n) { return n.dataset.device; });
  var rows = FllBank.rows().concat(JSON.parse(localStorage.getItem('fll_custom_v1') || '[]'));
  ids.slice(0, ids.length - leave).forEach(function (id, i) {
    var dev = rows.filter(function (r) { return r.id === id; })[0].device;
    var to = i % 2 === 0 ? dev : cols.filter(function (k) { return k !== dev; })[0];
    document.querySelector('#sortView .fll-sortcard[data-id="' + id + '"]').click();
    document.querySelector('#sortView .fll-colbtn[data-device="' + to + '"]').click();
  });
})`;
/* choose a Device set and a grade, then leave the select so the page's hotkeys (R, arrows, F, C) work again */
const pick = (page, sel, v) => page.evaluate(([s, v]) => { const n = document.querySelector(s); n.value = v; n.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, v]);   // the filter bar is behind the stage in fullscreen
const choose = async (page, set, gr) => { await pick(page, '#setSelect', set); await pick(page, '#gradeSelect', gr); await page.evaluate(() => document.activeElement && document.activeElement.blur()); };
const layout = (page, root, box, labels, scrolls) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${JSON.stringify(labels || null)}, ${!!scrolls})`);

try {
  // ---- Name it -----------------------------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-name', 'aria-pressed'), 'true', 'Name it is the first tab');
    eq(await page.$$eval('#setSelect option', ns => ns.map(n => n.textContent)), ['Figurative language', 'Rhetorical devices', 'All devices'], 'the Device set menu');
    eq(await page.inputValue('#setSelect'), 'figurative', 'the Figurative set is the default');
    eq(await page.$$eval('#gradeSelect option', ns => ns.map(n => n.textContent)), GRADE_LABELS, 'the Grade menu is GradeBands: 6-8 first, one grade, 9-10, 11-12, all');
    eq(await page.inputValue('#gradeSelect'), '', 'Grades 6-8 is the default');
    eq(await page.$$eval('#deviceSelect option', ns => ns.map(n => n.textContent)), ['All 21 devices', ...NAMES], 'the device filter lists the 21 of the set');
    eq(MIXED.length, 164, 'the default view is 164 sentences (120 + 11 new devices of four grade-8 rows)');
    eq(MIXED.slice(0, 21).map(r => r.device), KEYS, 'the default order starts with one sentence of each device');
    for (let i = 0; i < MIXED.length; i++) {
      const r = MIXED[i];
      eq(await shownId(page), r.id, `sentence ${i + 1} is ${r.id}, in mixed order`);
      eq(await page.textContent('#view .fll-sentence'), r.sentence, `${r.id}: shown as written`);
      eq(await page.textContent('#view .fll-count'), `Sentence ${i + 1} of ${MIXED.length} · Grade ${r.grade}`, `${r.id}: the count and grade`);
      eq(await texts(page, '#view .fll-choices li'), NAMES, `${r.id}: the 21 devices of the set to choose from`);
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
    await page.keyboard.press('ArrowRight'); eq(await shownId(page), MIXED[1].id, '→ steps forward');
    await page.keyboard.press('ArrowLeft'); eq(await shownId(page), 'b0', '← steps back');
    await page.keyboard.press('r'); ok(!!(await page.$('#view .fll-answer')), 'R reveals');
    await page.keyboard.press('r'); ok(!(await page.$('#view .fll-answer')), 'R again hides');
    await page.click('#prevBtn'); eq(await shownId(page), MIXED[MIXED.length - 1].id, 'Previous wraps to the last');
    // filters
    await page.selectOption('#deviceSelect', 'idiom');
    const idioms = ROWS.filter(r => r.device === 'idiom');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 12 · Grade 6', 'idiom: twelve sentences at grades 6-8');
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

  // ---- the Device set and the high-school grades (WE06) --------------------------
  {
    const page = await open();
    await page.selectOption('#setSelect', 'rhetoric');
    eq(await page.$$eval('#deviceSelect option', ns => ns.map(n => n.textContent)), ['All 4 devices', ...B.devices('rhetoric').map(d => d.name)], 'Rhetorical: the Device menu lists the four');
    const r8 = viewRows('rhetoric', '');
    eq(await page.textContent('#view .fll-count'), `Sentence 1 of ${r8.length} · Grade 8`, 'Rhetorical at grades 6-8: the sixteen grade-8 rows');
    eq(await texts(page, '#view .fll-choices li'), B.devices('rhetoric').map(d => d.name), 'and the four devices to choose from');
    eq(await shownId(page), ctx.FllSort.mix(r8, RHET)[0].id, 'starting with anaphora');
    await page.selectOption('#gradeSelect', '11');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 16 · Grades 11–12', 'Rhetorical at 11-12: sixteen rows, the band named');
    await page.click('#revealBtn');
    const r = ctx.FllSort.mix(viewRows('rhetoric', '11'), RHET)[0];
    eq([await page.textContent('#view .fll-answer > strong'), await page.textContent('#view .fll-why')], [D(r.device).name, 'Why:' + r.why], 'Reveal names the rhetorical device and the why');
    await page.selectOption('#gradeSelect', 'all');
    eq((await page.textContent('#view .fll-count')).split(' · ')[0], 'Sentence 1 of 48', 'All grades 6-12: forty-eight rhetorical rows');
    eq(await getLS(page, 'fll_settings_v1').then(x => [x.set, x.grade]), ['rhetoric', 'all'], 'the set and the grade are stored');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.inputValue('#setSelect'), await page.inputValue('#gradeSelect'), await page.inputValue('#deviceSelect')], ['rhetoric', 'all', ''], 'and come back on reload');
    await page.selectOption('#setSelect', 'all');
    eq(await page.$$eval('#deviceSelect option', ns => ns.length), 26, 'All devices: the Device menu lists 25 and the all entry');
    eq((await page.textContent('#view .fll-count')).split(' · ')[0], 'Sentence 1 of 340', 'All devices, all grades: 340 sentences');
    eq((await texts(page, '#view .fll-choices li')).length, 25, 'and 25 devices to choose from');
    await page.selectOption('#deviceSelect', 'euphemism');
    await page.selectOption('#setSelect', 'rhetoric');
    eq(await page.inputValue('#deviceSelect'), '', 'a device outside the new set is dropped from the filter');
    await page.selectOption('#setSelect', 'figurative');
    await page.selectOption('#deviceSelect', 'symbolism');
    await page.selectOption('#gradeSelect', '9');
    eq(await page.textContent('#view .fll-count'), 'Sentence 1 of 4 · Grades 9–10', 'a new device at grades 9-10: four sentences');
    await page.close();
    // a teacher's settings from before WE06: no set, grade '' (which meant every grade of a 6-8 bank)
    const old = await open({ store: [['fll_settings_v1', JSON.stringify({ tab: 'name', device: 'idiom', grade: '', sheetCount: '8', sheetMix: false, paper: 'letter', sortDevices: ['simile', 'metaphor', 'idiom'], sortCount: '8' })]] });
    eq([await old.inputValue('#setSelect'), await old.inputValue('#gradeSelect'), await old.inputValue('#deviceSelect')], ['figurative', '', 'idiom'], 'old settings open on the Figurative set and Grades 6-8, with their device');
    eq(await old.textContent('#view .fll-count'), 'Sentence 1 of 12 · Grade 6', 'and show the same twelve idioms');
    await old.close();
    // a saved set that the page does not know, and a saved device outside the saved set
    const junk = await open({ store: [['fll_settings_v1', JSON.stringify({ set: 'nope', device: 'anaphora', grade: '12' })]] });
    eq([await junk.inputValue('#setSelect'), await junk.inputValue('#gradeSelect'), await junk.inputValue('#deviceSelect')], ['figurative', '', ''], 'an unknown set, grade or out-of-set device falls back');
    await junk.close();
  }

  // ---- bank: hide, own rows, share ---------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#bankCount'), '340', '340 sentences in use');
    eq(await page.$$eval('#bankList .bank-row', ns => ns.length), 340, 'every built-in row is listed');
    eq(await page.$eval('#bankList [data-id="b120"] .tag', n => n.textContent), '[Simile, grades 9–10]', 'a band row names its band in the bank');
    await page.click('#bankList [data-id="b0"] button');
    eq(await getLS(page, 'fll_hidden_v1'), ['b0'], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '339', 'and the count drops');
    ok(await page.$eval('#bankList [data-id="b0"]', n => n.classList.contains('is-hidden') && /\(hidden\)/.test(n.textContent)), 'the row says hidden');
    await page.click('#tab-name');
    eq(await shownId(page), 'b1', 'a hidden row is out of Name it');
    eq(await page.textContent('#view .fll-count'), `Sentence 1 of ${MIXED.length - 1} · Grade 6`, 'and out of the count');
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
    eq(await page.textContent('#bankCount'), '340', 'the count includes the own row (339 in use + 1)');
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
      let bad = [], small = Infinity, measured = new Set();
      // every row of the bank, in four views: Figurative at 6-8, 9-10 and 11-12, then Rhetorical at every grade
      for (const [set, gr] of [['figurative', ''], ['figurative', '9'], ['figurative', '11'], ['rhetoric', 'all']]) {
        await choose(page, set, gr);
        const list = mixedOf(set, gr);
        for (let i = 0; i < list.length; i++) {
          await page.keyboard.press('r');
          small = Math.min(small, await minFont('#view .fll-sentence, #view .fll-count, #view .fll-choices li, #view .fll-answer, #view .fll-answer *'));
          const b = await layout(page, '#view', '#stage', '.fll-choices li');
          if (b.length) bad.push(list[i].id + ': ' + b[0]);
          if (await shownId(page) === list[i].id) measured.add(list[i].id); else bad.push(list[i].id + ': not the sentence on the stage');
          await page.keyboard.press('ArrowRight');
        }
      }
      eq(measured.size, 340, `${where}: every one of the 340 sentences was measured on the stage`);
      if (w === 1280) ok(small >= 24, `${where}: the sentence, the chips and every line of the reveal are 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: every text line of every revealed row lies inside the stage, no lines overlap, no chips overlap`);
      if (fs_) {
        const fit = await page.$eval('#stage', n => n.scrollHeight <= n.clientHeight + 1);
        ok(fit, `${where}: the revealed stage fits the screen without scrolling`);
        await page.keyboard.press('f'); await settle(page, 200);
      }
      await choose(page, 'figurative', '');
    }
    await page.close();
  }

  // ---- 360px --------------------------------------------------------------------
  {
    const page = await open({ width: 360, height: 740 });
    for (const [set, grade] of [['figurative', ''], ['all', 'all']]) {
      await page.click('#tab-name'); await page.selectOption('#setSelect', set); await page.selectOption('#gradeSelect', grade);
      for (const t of ['name', 'sort', 'sheet', 'bank']) {
        await page.click('#tab-' + t);
        if (t === 'name') await page.click('#revealBtn');
        if (t === 'sort') { await page.evaluate(PLACE_ALL); await page.click('#checkBtn'); }
        const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        ok(w[0] <= w[1], `360px, ${set}/${grade}, ${t}: the page does not scroll sideways (${w[0]} <= ${w[1]})`);
      }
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
    eq(await ids('#sheetList li'), ROTATED.slice(0, 8).map(r => r.id), 'the default worksheet: the first eight in mixed order');
    eq(new Set(ROTATED.slice(0, 8).map(r => r.device)).size, 8, 'which are eight different devices, not eight similes');
    {
      // AI-303: Next devices walks the start round the ten, so every device reaches a default worksheet
      const dev = id => ALL[Number(id.slice(1))].device;
      const seen = new Set((await ids('#sheetList li')).map(dev));
      for (let i = 0; i < 4; i++) {
        await page.click('#sheetNextBtn');
        for (const id of await ids('#sheetList li')) seen.add(dev(id));
      }
      eq([...seen].sort(), KEYS.slice().sort(), 'every one of the 21 devices reaches the default worksheet within a few Next devices');
      for (let i = 0; i < 17; i++) await page.click('#sheetNextBtn');   // eight at a time, 21 clicks round the 21 devices: back where it began
      eq(await ids('#sheetList li'), ROTATED.slice(0, 8).map(r => r.id), 'and 21 clicks of eight come back to the start');
    }
    await page.click('#printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'a worksheet page and a key page');
    eq(await texts(page, '#printArea .fll-devlist span'), NAMES, 'the worksheet lists the 21 devices of the set at the top');
    eq(await ids('#printArea .fll-items > li'), ROTATED.slice(0, 8).map(r => r.id), 'the worksheet carries the eight sentences');
    eq(await texts(page, '#printArea .fll-p-sentence'), ROTATED.slice(0, 8).map(r => r.sentence), 'as written');
    ok(!(await page.$eval('#printArea .fll-items', (n, names) => names.some(x => n.textContent.includes(x + ':')), NAMES)), 'no answer on the worksheet');
    eq(await ids('#printArea .fll-key > li'), ROTATED.slice(0, 8).map(r => r.id), 'and the key the same eight, in the same order');
    eq(await texts(page, '#printArea .fll-key > li'), ROTATED.slice(0, 8).map(r => D(r.device).name + ': ' + r.why), 'each key line is the device and the why');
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
    eq((await ids('#printArea .fll-key > li')).sort(), ROWS.filter(r => r.device === 'idiom').map(r => r.id).sort(), 'the device filter narrows the sheet (twelve idioms at grades 6-8)');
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


  // ---- Sort ---------------------------------------------------------------------
  {
    const page = await open();
    const dealt = () => page.$$eval('#sortView .fll-sortcard', ns => ns.map(n => n.dataset.id));
    const devOf = id => ALL.find(r => r.id === id).device;
    const colOf = (id) => page.$eval(`#sortView .fll-sortcard[data-id="${id}"]`, n => { const c = n.closest('.fll-col'); return c ? c.dataset.device : 'tray'; });
    const countText = () => page.textContent('#sortView .fll-sortcount');
    await page.click('#tab-sort');
    ok(await page.isVisible('#sortSetup') && !(await page.isVisible('#deviceField')) && await page.isVisible('#gradeSelect'), 'Sort shows its setup and the grade filter, not the device filter');
    ok(await page.isVisible('#sortView') && !(await page.isVisible('#view')) && !(await page.isVisible('#revealBtn')), 'Sort is on the stage in place of Name it');
    eq(await page.$$eval('#sortDevices input:checked', ns => ns.map(n => n.value)), KEYS.slice(0, 4), 'the default columns: the first four devices');
    eq(await page.$$eval('#sortView .fll-colbtn', ns => ns.map(n => n.textContent)), NAMES.slice(0, 4), 'one column button for each');
    ok(await page.$$eval('#sortDevices input', ns => ns.filter(n => n.disabled).length === 17), 'with four ticked, the other 17 boxes are off');
    let ids = await dealt();
    eq(ids.length, 8, 'eight cards');
    eq(new Set(ids).size, 8, 'no card twice');
    ok(ids.every(id => KEYS.slice(0, 4).includes(devOf(id))), 'every card is one of the four devices');
    ok(KEYS.slice(0, 4).every(k => ids.some(id => devOf(id) === k)), 'every column has a card to find');
    ok(await page.$$eval('#sortView .fll-sortcard', ns => ns.every(n => n.tagName === 'BUTTON' && n.getAttribute('aria-pressed') === 'false')), 'every card is a button, none selected');
    eq(await countText(), '8 cards · 0 placed', 'the count');
    ok(!(await page.$('#sortView .fll-mark')), 'no marks before Check');
    // a column with nothing selected
    await page.click(`#sortView .fll-colbtn[data-device="simile"]`);
    ok((await page.textContent('#sortView .fll-sortmsg')).startsWith('Press a card first'), 'a column with no card selected says what to do');
    eq(await dealt().then(x => x.length), 8, 'and nothing moved');
    // mouse
    const a = ids[0];
    await page.click(`#sortView .fll-sortcard[data-id="${a}"]`);
    ok(await page.$eval(`#sortView .fll-sortcard[data-id="${a}"]`, n => n.getAttribute('aria-pressed') === 'true' && n.textContent.startsWith('Selected')), 'a pressed card is Selected, in words');
    ok(await page.$eval(`#sortView .fll-sortcard[data-id="${a}"]`, n => getComputedStyle(n).borderTopStyle === 'dashed' && parseFloat(getComputedStyle(n).borderTopWidth) >= 4), 'and by a thick dashed border, not colour alone');
    eq(await page.evaluate(() => document.activeElement.dataset.id), a, 'the focus stays on it');
    await page.click(`#sortView .fll-colbtn[data-device="${devOf(a)}"]`);
    eq(await colOf(a), devOf(a), 'a column button places the selected card there');
    eq(await countText(), '8 cards · 1 placed', 'the count says one placed');
    eq(await page.evaluate(() => document.activeElement.dataset.device), devOf(a), 'the focus is on that column button');
    // keyboard only
    const b = ids[1];
    await page.focus(`#sortView .fll-sortcard[data-id="${b}"]`);
    await page.keyboard.press('Enter');
    const other = KEYS.slice(0, 4).find(k => k !== devOf(b));
    await page.focus(`#sortView .fll-colbtn[data-device="${other}"]`);
    await page.keyboard.press('Space');
    eq(await colOf(b), other, 'the keyboard places a card too (Enter on the card, Space on the column)');
    // back to the tray
    await page.click(`#sortView .fll-sortcard[data-id="${b}"]`);
    await page.click('#sortView .fll-traybtn');
    eq(await colOf(b), 'tray', '"Cards to sort" takes a placed card back');
    // place the rest: even right, odd wrong, leave one
    await page.evaluate(`${PLACE_ALL}(1)`);
    const where = {};
    for (const id of ids) where[id] = await colOf(id);
    const unplaced = ids.filter(id => where[id] === 'tray');
    eq(unplaced.length, 1, 'one card left in the tray');
    await page.click('#checkBtn');
    const right = ids.filter(id => where[id] === devOf(id)), wrong = ids.filter(id => where[id] !== 'tray' && where[id] !== devOf(id));
    eq(await countText(), `${right.length} of 8 right · ${wrong.length} wrong · 1 not placed`, 'Check says the count');
    for (const id of ids) {
      const m = await page.$eval(`#sortView .fll-sortcard[data-id="${id}"]`, n => ({ mark: (n.querySelector('.fll-mark') || {}).textContent || '', style: getComputedStyle(n).borderTopStyle, cls: n.className }));
      const want = where[id] === 'tray' ? '' : (where[id] === devOf(id) ? '✓ Right' : '✗ Wrong');
      eq(m.mark, want, `${id}: marked ${want || 'nothing (not placed)'}`);
      if (want) eq(m.style, want === '✓ Right' ? 'solid' : 'dashed', `${id}: and by its border style, not colour alone`);
    }
    ok(right.length > 0 && wrong.length > 0, 'both marks were seen');
    // a move clears the marks; C checks again
    await page.click(`#sortView .fll-sortcard[data-id="${unplaced[0]}"]`);
    await page.click(`#sortView .fll-colbtn[data-device="${devOf(unplaced[0])}"]`);
    ok(!(await page.$('#sortView .fll-mark')), 'moving a card clears the marks');
    eq(await countText(), '8 cards · 8 placed', 'all eight placed');
    await page.keyboard.press('c');
    eq(await countText(), `${right.length + 1} of 8 right · ${wrong.length} wrong · 0 not placed`, 'C checks');
    // reset, deal
    await page.click('#resetBtn');
    eq(await page.$$eval('#sortView .fll-tray .fll-sortcard', ns => ns.map(n => n.dataset.id).sort()), ids.slice().sort(), 'Reset puts the same cards back in the tray');
    ok(!(await page.$('#sortView .fll-mark')) && (await countText()) === '8 cards · 0 placed', 'with no marks and nothing placed');
    let changed = false;
    for (let i = 0; i < 5 && !changed; i++) { await page.click('#dealBtn'); changed = JSON.stringify((await dealt()).sort()) !== JSON.stringify(ids.slice().sort()); }
    ok(changed, 'Deal new cards draws a different set');
    // the setup
    await page.uncheck('#sortDev-hyperbole');
    eq(await page.$$eval('#sortView .fll-colbtn', ns => ns.map(n => n.dataset.device)), KEYS.slice(0, 3), 'unticking a device leaves three columns');
    ok((await dealt()).every(id => KEYS.slice(0, 3).includes(devOf(id))), 'and the cards are dealt again from those three');
    await page.uncheck('#sortDev-metaphor');
    ok(!(await page.$('#sortView .fll-sortcard')) && (await page.textContent('#sortView .fll-empty')).includes('Choose 3 or 4'), 'two devices: no board, and it says choose 3 or 4');
    ok(await page.isDisabled('#checkBtn') && await page.isDisabled('#resetBtn'), 'Check and Reset are off');
    await page.check('#sortDev-idiom');
    await page.check('#sortDev-oxymoron');
    eq(await page.$$eval('#sortView .fll-colbtn', ns => ns.map(n => n.dataset.device)), ['simile', 'personification', 'idiom', 'oxymoron'], 'columns follow the boxes, in teaching order');
    await page.selectOption('#sortCount', '6');
    eq((await dealt()).length, 6, 'six cards');
    eq(await getLS(page, 'fll_settings_v1').then(x => [x.sortDevices, x.sortCount]), [['simile', 'personification', 'idiom', 'oxymoron'], '6'], 'the columns and the card count are stored');
    await page.selectOption('#gradeSelect', '7');
    ok((await dealt()).every(id => ALL.find(r => r.id === id).grade === 7), 'the grade filter holds');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.$$eval('#sortDevices input:checked', ns => ns.map(n => n.value)), await page.inputValue('#sortCount'), (await dealt()).length], [['simile', 'personification', 'idiom', 'oxymoron'], '6', 6], 'they come back on reload, on the Sort tab');
    // hidden rows are never dealt
    await page.evaluate(() => { localStorage.setItem('fll_hidden_v1', JSON.stringify(FllBank.rows().filter(r => r.device === 'simile' && r.grade === 7).map(r => r.id))); });
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    for (let i = 0; i < 6; i++) { ok((await dealt()).every(id => devOf(id) !== 'simile'), 'with every grade-7 simile hidden, no simile is dealt (deal ' + (i + 1) + ')'); await page.click('#dealBtn'); }
    await page.click('#tab-bank');
    await page.click('#bankList [data-id="b20"] button');
    await page.click('#tab-sort');
    ok(!(await dealt()).includes('b20'), 'a row hidden in the bank is out of the cards on the board');
    await page.close();
  }

  // ---- Sort layout: every sentence, three screens, in the page and in fullscreen ----
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await page.click('#tab-sort');
    const minFont = () => page.$$eval('#sortView .fll-sortcard, #sortView .fll-sortcard *, #sortView .fll-colbtn, #sortView .fll-traybtn, #sortView .fll-count, #sortView .fll-sortmsg', ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    for (const fs_ of [false, true]) {
      const where = `Sort ${w}x${h}${fs_ ? ' fullscreen' : ''}`;
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where}: F puts the board on the projector`); }
      const seen = new Set(), bad = [];
      let small = Infinity;
      // every device in a board of four columns (the 21 figurative devices in six boards, the four rhetorical in one), at every grade it has rows in
      const boards = [['figurative', KEYS.slice(0, 4)], ['figurative', KEYS.slice(4, 8)], ['figurative', KEYS.slice(8, 12)], ['figurative', KEYS.slice(12, 16)], ['figurative', KEYS.slice(16, 20)],
        ['figurative', [KEYS[20], KEYS[0], KEYS[1], KEYS[2]]], ['rhetoric', RHET]];
      for (const [dset, set] of boards) {
        await pick(page, '#setSelect', dset);
        await page.evaluate(set => {
          const boxes = [...document.querySelectorAll('#sortDevices input')];
          boxes.filter(b => b.checked && !set.includes(b.value)).forEach(b => b.click());
          boxes.filter(b => !b.checked && set.includes(b.value)).forEach(b => b.click());
        }, set);
        for (const g of ['6', '7', '8', '9', '11']) {
          await pick(page, '#gradeSelect', g);
          const pool = ALL.filter(r => set.includes(r.device) && String(r.grade) === g).map(r => r.id);
          for (let d = 0; d < 40 && pool.some(id => !seen.has(id)); d++) {
            if (d) await page.click('#dealBtn');
            (await page.$$eval('#sortView .fll-sortcard', ns => ns.map(n => n.dataset.id))).forEach(id => seen.add(id));
            await page.click('#sortView .fll-tray .fll-sortcard');
            for (const [state, act] of [['tray, one selected', null], ['placed and checked', `${PLACE_ALL}(0)`]]) {
              if (act) { await page.evaluate(act); await page.click('#checkBtn'); }
              if (w === 1280) small = Math.min(small, await minFont());
              const b = await layout(page, '#sortView', '#stage', '.fll-sortcard, .fll-colbtn, .fll-traybtn', fs_);
              if (b.length) bad.push(`${set[0]} g${g} ${state}: ${b[0]}`);
            }
          }
        }
      }
      eq(ALL.filter(r => !seen.has(r.id)).map(r => r.id), [], `${where}: every one of the 340 sentences was dealt and measured`);
      if (w === 1280) ok(small >= 24, `${where}: every card, mark, button and count is 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: every text line lies inside the stage${fs_ ? ' (which may scroll up and down, never sideways)' : ''}, none overlap, no card or button overlaps another`);
      if (fs_) ok(await page.evaluate(() => { const b = document.querySelector('#sortBar').getBoundingClientRect(); return b.bottom <= innerHeight + 1 && b.top >= 0; }), `${where}: Check, Reset and Deal stay on the screen while the board scrolls`);
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
    }
    await page.close();
  }

  // ---- the posters: one page per device in the Device set ------------------------
  {
    const page = await open({ store: [['fll_hidden_v1', JSON.stringify(['b0'])]] });
    await page.click('#tab-sheet');
    const lowest = (key, hidden) => { const rs = ALL.filter(r => r.device === key && !hidden.includes(r.id)); const g = Math.min(...rs.map(r => r.grade)); return rs.filter(r => r.grade === g).slice(0, 2); };
    eq(await page.textContent('#posterNote'), '', 'with the two lowest-grade examples in place (b0 hidden, b1 and b2 stand in) the poster note is empty');
    eq(await page.textContent('#posterPrintBtn'), 'Print the 21 posters', 'the button counts the set');
    await page.evaluate(() => { localStorage.setItem('fll_hidden_v1', JSON.stringify(FllBank.rows().filter(r => r.device === 'simile' && r.grade === 6).map(r => r.id))); });
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await page.click('#tab-sheet');
    ok(/examples are hidden or too few for Simile/.test(await page.textContent('#posterNote')), 'hiding the grade 6 similes puts a note on the Worksheet tab: ' + await page.textContent('#posterNote'));
    await page.evaluate(() => { localStorage.setItem('fll_hidden_v1', JSON.stringify(['b0'])); });
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await page.click('#tab-sheet');
    // the three sets: 21, 4 and 25 pages, each device's two lowest-grade rows
    for (const [set, devs] of [['figurative', KEYS], ['rhetoric', RHET], ['all', B.DEVICES.map(d => d.key)]]) {
      await page.selectOption('#setSelect', set);
      eq(await page.textContent('#posterPrintBtn'), `Print the ${devs.length} posters`, `${set}: the button counts the set`);
      await page.evaluate(() => { window.__printCalls = 0; });
      await page.click('#posterPrintBtn');
      eq(await page.evaluate(() => window.__printCalls), 1, `${set}: Print the posters prints once`);
      eq(await page.$$eval('#printArea > .pk-page.fll-poster', ns => ns.map(n => n.dataset.device)), devs, `${set}: ${devs.length} poster pages, in teaching order`);
      for (const key of devs) {
        const d = B.device(key);
        const p = await page.$eval(`#printArea .fll-poster[data-device="${key}"]`, n => ({
          name: n.querySelector('.fll-poster-name').textContent, def: n.querySelector('.fll-poster-def').textContent,
          heads: [...n.querySelectorAll('h3')].map(x => x.textContent), spot: n.querySelector('.fll-poster-spot').textContent,
          ex: [...n.querySelectorAll('.fll-poster-ex li')].map(x => [x.dataset.id, x.textContent]) }));
        const low = lowest(key, ['b0']);
        eq([p.name, p.def, p.spot, p.heads], [d.name, d.definition, d.spot, ['How to spot it', 'Examples']], `${key} poster: the name, the definition and how to spot it`);
        eq(p.ex, low.map(r => [r.id, r.sentence]), `${key} poster: its two lowest-grade examples (grade ${low[0].grade})${key === 'simile' ? ', the hidden b0 skipped' : ''}`);
      }
      eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), devs.length, `${set}: ${devs.length} PDF pages, one poster each`);
      await page.emulateMedia({ media: 'print' });
      eq(await page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length), 0, `${set}: nothing on a poster clips`);
      const bad = [];
      for (let i = 1; i <= devs.length; i++) { const b = await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`); if (b.length) bad.push(devs[i - 1] + ': ' + b[0]); }
      eq(bad.slice(0, 3), [], `${set}: on paper every text line of every poster lies inside its page and none overlap`);
      await page.emulateMedia({ media: null });
    }
    await page.selectOption('#setSelect', 'all');
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#posterPrintBtn');
    eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), 25, 'on A4 too, 25 pages');
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#posterPreviewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview posters opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    // the worksheet's device list and the key follow the set too
    await page.selectOption('#setSelect', 'rhetoric'); await page.selectOption('#gradeSelect', 'all');
    await page.click('#printBtn');
    eq(await texts(page, '#printArea .fll-devlist span'), B.devices('rhetoric').map(d => d.name), 'a Rhetorical worksheet lists its four devices');
    eq((await page.$$eval('#printArea .fll-items > li', ns => ns.map(n => n.dataset.id))).every(id => RHET.includes(ALL[Number(id.slice(1))].device)), true, 'and carries only rhetorical sentences');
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
    await page.click('#tab-sort'); await scan('sort');
    await page.click('#sortView .fll-tray .fll-sortcard'); await scan('sort, a card selected');
    await page.evaluate(PLACE_ALL); await page.click('#checkBtn'); await scan('sort, checked');
    await page.click('#stageBtn'); await settle(page, 200); await scan('sort fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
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
