// smoke-mentor.mjs — the page of 132 Mentor Sentence of the Day (E22 session 1), driven in Chromium.
//
//   node Tools/mentor-sentence/test/smoke-mentor.mjs   (npm run test:mentor-sentence)
//
// The page's clock is pinned (page.clock.setFixedTime) and every date below is derived from it.
// Pins: a visit stores nothing and Today shows that nothing is chosen; "Use today's sentence"
// stores ms_state_v1 { date, id } and ms_seen_v1 and shows the sentence; a reload the same day
// shows the same one; the next day shows nothing chosen, and its pick is a different, unused id;
// a craft filter that excludes today's id says so and picks from the filter; "Start the cycle
// over" empties the cycle. The three steps for every one of the 80 rows, in Browse: Notice shows
// the sentence and its questions, Label shows each labelled piece as "[part]" with its grammar
// term under it in words (exactly MsBank.pieces), Imitate shows the frame; Space, → and ← move
// step to step and on to the next sentence, 1 2 3 jump, N and P change sentence. Filters narrow
// Browse and come back on reload. The bank: Hide takes a row out of Browse and Today's pool; a
// sentence of the teacher's own is refused with a reason when a label is not in it, then added,
// shown and deleted; a ?mentor= link adds the sender's rows once and touches nothing else.
// Legibility: at 1280x720 every sentence, question, bracketed part, label and frame is 24px or
// more, in the page and in fullscreen. Layout: at 1280x720, 1920x1080 and 1024x768, for every row
// at every step, page and fullscreen, every line of text in the view lies inside the stage and no
// two lines overlap (measured from Range rects, never character counts), and no two label pieces
// overlap. axe finds nothing serious, light and dark, at each step, in fullscreen and on the bank.
// Print (session 2; print() stubbed): the worksheet of every one of the 80 rows carries its sentence,
// its notice questions with two answer lines each, its frame and the lines to write, and the key the
// same sentence with its labels exactly as the bank has them; each is a worksheet page and a key page
// in Chromium's PDF, and on paper every text line lies inside its page and its box (a table cell,
// the sentence box, the frame) with none overlapping. The month calendar plans exactly
// MsPick.upcoming() over the school days from today, today's chosen sentence first, days before
// today marked past, a School Calendar's days off marked and skipped, a new cycle marked where a
// small filter runs out, a later month carrying on from this one; it says the real draw is random,
// stores nothing (ms_seen_v1 and ms_state_v1 are byte-for-byte as before, after Print and Preview),
// is one landscape page for every month offered, and its text stays inside each day's cell. The
// Print tab has no sideways scroll and keeps its text inside its cards at the three sizes.
// Grades (WE09, AI-382): the Grade menu is GradeBands.menu()'s, "Grades 6–8" ('') first and the
// default; '' (no setting, or a saved '') shows exactly the 80 grade 6–8 sentences it showed before
// the bands; Grades 11–12 shows its ten in bank order, each counted "Grades 11–12", and comes back
// on reload; the layout and print passes walk all 100 (under "All grades 6–12"); at 360 px the
// band's rows at every step do not scroll sideways.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9095. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9095;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/132-mentor-sentence.html`;
const NOW = new Date(2026, 11, 7, 9, 30);   // a Monday, local time
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/mentor-sentence/ms-bank.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, '_shared/no-repeat.js'), 'utf8'), ctx);   // MsPick is a wrapper over it (WE12): the only line added here
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/mentor-sentence/ms-pick.js'), 'utf8'), ctx);
const B = ctx.MsBank, MP = ctx.MsPick;
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const ROWS = B.ROWS;
const MID = ROWS.filter(r => r.grade <= 8);   // what '' (Grades 6–8, the default) shows
const B11 = ROWS.filter(r => r.grade === 11);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.clock.setFixedTime(opts.now || NOW);
  page.on('dialog', d => d.accept());
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.addInitScript(o => {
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
const shownId = page => page.$eval('#view [data-id]', n => n.dataset.id).catch(() => null);
const shownStep = page => page.$eval('#view [data-step]', n => n.dataset.step);
const texts = (page, sel) => page.$$eval(sel, ns => ns.map(n => n.textContent));
const reload = async page => { await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); };

/* Every line box of every text node in `root`, as rects: they must lie inside `box`, no two of
   different lines may overlap, and no two label pieces may overlap. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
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
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  var ps = Array.prototype.map.call(root.querySelectorAll('.ms-piece'), function (p) { return p.getBoundingClientRect(); });
  for (var i2 = 0; i2 < ps.length; i2++) for (var j2 = i2 + 1; j2 < ps.length; j2++) {
    var c = ps[i2], d = ps[j2];
    if (Math.min(c.right, d.right) - Math.max(c.left, d.left) > 1 && Math.min(c.bottom, d.bottom) - Math.max(c.top, d.top) > 1) bad.push('label pieces ' + i2 + ' and ' + j2 + ' overlap');
  }
  return bad;
})`;
const layout = (page, root, box) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)})`);

/* On paper: every line box of every text node in each printed page lies inside that page and
   inside its own box (the nearest table cell, list item, sentence box or frame), and no two lines
   overlap. Measured from Range rects in print media. */
const PRINT_LAYOUT = `(function () {
  var bad = [];
  Array.prototype.forEach.call(document.querySelectorAll('#printArea > .pk-page'), function (pg, pi) {
    var P = pg.getBoundingClientRect(), rects = [];
    var w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      var own = n.parentElement.closest('td, th, li, .ms-p-sentence, .ms-p-frame, .ms-p-sub, h2, h3, p') || pg;
      var O = own.getBoundingClientRect();
      var r = document.createRange(); r.selectNodeContents(n);
      Array.prototype.forEach.call(r.getClientRects(), function (q) {
        if (q.width < 1 || q.height < 1) return;
        rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
        if (q.left < P.left - 1 || q.right > P.right + 1 || q.top < P.top - 1 || q.bottom > P.bottom + 1)
          bad.push('page ' + (pi + 1) + ', outside the page: "' + n.textContent.trim().slice(0, 40) + '"');
        if (q.left < O.left - 1 || q.right > O.right + 1 || q.top < O.top - 1 || q.bottom > O.bottom + 1)
          bad.push('page ' + (pi + 1) + ', outside its ' + own.tagName.toLowerCase() + ': "' + n.textContent.trim().slice(0, 40) + '"');
      });
    }
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
      var a = rects[i].q, b = rects[j].q;
      var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('page ' + (pi + 1) + ', overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
    }
  });
  return bad;
})()`;
const printLayout = async page => {
  await page.emulateMedia({ media: 'print' });
  const bad = await page.evaluate(PRINT_LAYOUT);
  await page.emulateMedia({ media: null });
  return bad;
};
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
const craftOf = id => ROWS.find(r => r.id === id).craft;

try {
  // ---- Today's sentence: the day rule ------------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-today', 'aria-pressed'), 'true', 'Today’s sentence is the first tab');
    eq(await shownId(page), null, 'nothing is chosen before the teacher asks');
    ok((await page.textContent('#view')).includes('has not been chosen yet'), 'the stage says so');
    ok(await page.isVisible('#useBtn'), 'and offers Use today’s sentence');
    ok(await page.$eval('#step-label', n => n.disabled), 'the steps wait for a sentence');
    await page.click('#useBtn');
    const id1 = await shownId(page);
    ok(ROWS.some(r => r.id === id1), 'Use shows a bank sentence: ' + id1);
    eq(await getLS(page, 'ms_state_v1'), { date: iso(NOW), id: id1 }, 'ms_state_v1 is { date, id }');
    eq(await getLS(page, 'ms_seen_v1'), { ids: [id1], cycles: 0 }, 'ms_seen_v1 records it');
    ok(!(await page.isVisible('#useBtn')), 'the Use button goes once a sentence is chosen');
    ok((await page.textContent('#view .ms-count')).startsWith('Today, Monday, December 7'), 'the count line names the day');
    ok((await page.textContent('#cycleNote')).startsWith('1 of the 80'), 'the cycle line counts it: ' + await page.textContent('#cycleNote'));
    const why = ROWS.find(r => r.id === id1).why;
    eq(await page.textContent('#whyNote'), 'For you, not on the projector:' + why, 'the why is under the stage');
    ok(!(await page.$eval('#stage', (s, w) => s.textContent.includes(w), why)), 'and not on the stage');
    await reload(page);
    eq(await shownId(page), id1, 'a refresh the same day shows the same sentence');
    // the steps for today's sentence
    await page.keyboard.press(' '); eq(await shownStep(page), '1', 'Space moves to Label');
    await page.keyboard.press('ArrowRight'); eq(await shownStep(page), '2', '→ moves to Imitate');
    await page.keyboard.press('ArrowRight'); eq([await shownStep(page), await shownId(page)], ['2', id1], 'on Today, → at Imitate stays');
    await page.keyboard.press('ArrowLeft'); eq(await shownStep(page), '1', '← goes back a step');
    await page.keyboard.press('1'); eq(await shownStep(page), '0', '1 jumps to Notice');
    await page.close();
    // a second visit the same day, and the next day
    const store = [['ms_state_v1', JSON.stringify({ date: iso(NOW), id: id1 })], ['ms_seen_v1', JSON.stringify({ ids: [id1], cycles: 0 })]];
    const same = await open({ store, now: plusDays(NOW, 0) });
    eq(await shownId(same), id1, 'a second visit the same day shows the same sentence');
    await same.close();
    const next = await open({ store, now: plusDays(NOW, 1) });
    eq(await shownId(next), null, 'the next day nothing is chosen yet');
    await next.click('#useBtn');
    const id2 = await shownId(next);
    ok(id2 && id2 !== id1, 'and its pick is a different sentence: ' + id2);
    eq(await getLS(next, 'ms_seen_v1'), { ids: [id1, id2], cycles: 0 }, 'both are in the cycle');
    // a filter that leaves today's sentence out
    const other = B.CRAFTS.find(c => c.key !== ROWS.find(r => r.id === id2).craft).key;
    await next.selectOption('#craftSelect', other);
    eq(await shownId(next), null, 'a craft that leaves out today’s sentence shows none');
    ok((await next.textContent('#view')).includes('outside these filters'), 'and says the one chosen is outside them');
    ok((await next.textContent('#view')).includes('of the 8 in these filters'), 'naming the 8 in this craft');
    await next.click('#useBtn');
    const id3 = await shownId(next);
    eq(ROWS.find(r => r.id === id3).craft, other, 'Use picks from the filter');
    eq((await getLS(next, 'ms_state_v1')).id, id3, 'and it becomes today’s');
    await next.selectOption('#craftSelect', '');
    eq(await shownId(next), id3, 'with all crafts back, today’s sentence is the new one');
    eq(await getLS(next, 'ms_settings_v1'), { tab: 'today', craft: '', grade: '' }, 'the filters are stored when changed');
    await next.click('#restartBtn');
    eq(await getLS(next, 'ms_seen_v1'), { ids: [], cycles: 1 }, 'Start the cycle over empties it (after a confirm)');
    eq(await shownId(next), id3, 'and today’s sentence stays');
    ok((await next.textContent('#cycleNote')).startsWith('0 of the 80'), 'the cycle line says none used');
    await next.close();
  }

  // ---- Browse: every row's three steps -------------------------------------------------
  {
    const page = await open();
    await page.click('#tab-browse');
    eq(await stored(page), ['ms_settings_v1'], 'opening Browse stores only the settings');
    ok(await page.isVisible('#prevBtn') && !(await page.isVisible('#useBtn')), 'Browse has Previous and Next, not Use');
    const bad = [];
    for (let i = 0; i < MID.length; i++) {
      const r = MID[i];
      if (await shownId(page) !== r.id) { bad.push(`${i}: shows ${await shownId(page)}, want ${r.id}`); break; }
      if (await page.textContent('#view .ms-sentence') !== r.sentence) bad.push(r.id + ': Notice sentence');
      if (JSON.stringify(await texts(page, '#view .ms-notice li')) !== JSON.stringify(r.notice)) bad.push(r.id + ': notice questions');
      if (await page.$('#view .ms-piece, #view .ms-frame')) bad.push(r.id + ': labels or frame before asked');
      await page.keyboard.press('ArrowRight');
      const want = B.pieces(r.sentence, r.label);
      const got = await page.$eval('#view .ms-labelled', p => Array.prototype.map.call(p.childNodes, n => n.nodeType === 3
        ? { text: n.textContent, as: '' } : { text: n.querySelector('.ms-part').textContent, as: n.querySelector('.ms-as').textContent }));
      const wantShown = want.map(x => x.as ? { text: '[' + x.text + ']', as: x.as } : x);
      if (JSON.stringify(got) !== JSON.stringify(wantShown)) bad.push(r.id + ': Label pieces ' + JSON.stringify(got).slice(0, 120));
      if (await page.$('#view .ms-sentence')) bad.push(r.id + ': the plain sentence on the Label step');
      await page.keyboard.press(' ');
      if (await page.textContent('#view .ms-imitate') !== r.imitate) bad.push(r.id + ': Imitate frame');
      if (await page.textContent('#view .ms-sentence') !== r.sentence) bad.push(r.id + ': sentence on Imitate');
      await page.keyboard.press('ArrowRight');   // on to the next sentence
      if (await shownStep(page) !== '0') bad.push(r.id + ': → after Imitate goes to the next sentence’s Notice');
    }
    eq(bad.slice(0, 5), [], 'Browse, Grades 6–8: all 80 rows, in bank order, Notice / Label / Imitate exactly as the bank says');
    eq(await shownId(page), ROWS[0].id, 'and it wraps to the first');
    await page.keyboard.press('ArrowLeft');
    eq([await shownId(page), await shownStep(page)], [ROWS[79].id, '2'], '← at Notice goes back to the last sentence’s Imitate');
    await page.keyboard.press('n'); eq([await shownId(page), await shownStep(page)], [ROWS[0].id, '0'], 'N goes to the next sentence');
    await page.keyboard.press('p'); eq([await shownId(page), await shownStep(page)], [ROWS[79].id, '0'], 'P goes to the previous one, at Notice');
    await page.click('#step-imitate'); eq(await shownStep(page), '2', 'the step buttons jump');
    eq(await page.getAttribute('#step-imitate', 'aria-pressed'), 'true', 'and show which step is on');
    // the Grade menu (GradeBands) and the grades 11–12 band
    eq(await page.$$eval('#gradeSelect option', ns => ns.map(n => [n.value, n.textContent])),
      [['', 'Grades 6–8'], ['6', 'Grade 6'], ['7', 'Grade 7'], ['8', 'Grade 8'], ['9', 'Grades 9–10'], ['11', 'Grades 11–12'], ['all', 'All grades 6–12']],
      'the Grade menu: Grades 6–8 first, each grade, the two bands, all grades');
    eq(await page.inputValue('#gradeSelect'), '', 'Grades 6–8 is the default');
    await page.selectOption('#gradeSelect', '11');
    const b11 = [];
    for (let i = 0; i < B11.length; i++) {
      const r = B11[i];
      if (await shownId(page) !== r.id) { b11.push(`${i}: shows ${await shownId(page)}, want ${r.id}`); break; }
      if (await page.textContent('#view .ms-count') !== `Sentence ${i + 1} of 10 · ${B.craft(r.craft).name} · Grades 11–12`) b11.push(r.id + ': count ' + await page.textContent('#view .ms-count'));
      if (await page.textContent('#view .ms-sentence') !== r.sentence) b11.push(r.id + ': sentence');
      await page.keyboard.press('n');
    }
    eq(b11, [], 'Grades 11–12: its ten sentences in bank order, each counted "Grades 11–12"');
    eq(await getLS(page, 'ms_settings_v1'), { tab: 'browse', craft: '', grade: '11' }, 'the band is stored as 11');
    await reload(page);
    eq([await page.inputValue('#gradeSelect'), await shownId(page)], ['11', B11[0].id], 'and comes back on reload');
    await page.selectOption('#gradeSelect', '9');
    eq(await page.textContent('#view .ms-count'), `Sentence 1 of 10 · ${B.craft(ROWS.find(r => r.grade === 9).craft).name} · Grades 9–10`, 'Grades 9–10: ten sentences');
    await page.selectOption('#gradeSelect', 'all');
    ok((await page.textContent('#view .ms-count')).startsWith('Sentence 1 of 100'), 'All grades 6–12: all 100');
    await page.selectOption('#gradeSelect', '');
    await page.selectOption('#craftSelect', 'dialogue');
    await page.selectOption('#gradeSelect', '8');
    const d8 = ROWS.filter(r => r.craft === 'dialogue' && r.grade === 8);
    eq(await shownId(page), d8[0].id, 'dialogue, grade 8 starts at its first row');
    ok((await page.textContent('#view .ms-count')).startsWith('Sentence 1 of 2'), 'dialogue, grade 8: 2 sentences');
    await reload(page);
    eq([await page.getAttribute('#tab-browse', 'aria-pressed'), await page.inputValue('#craftSelect'), await page.inputValue('#gradeSelect'), await shownId(page)],
      ['true', 'dialogue', '8', d8[0].id], 'the tab and filters come back on reload');
    await page.close();
  }

  // ---- bank: hide, own rows, share -----------------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#bankCount'), '100', '100 sentences in use (the bank lists every grade)');
    const first = ROWS[0].id;
    await page.click(`#bankList [data-id="${first}"] button`);
    eq(await getLS(page, 'ms_hidden_v1'), [first], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '99', 'and the count drops');
    ok(await page.$eval(`#bankList [data-id="${first}"]`, n => n.classList.contains('is-hidden') && /\(hidden\)/.test(n.textContent)), 'the row says hidden');
    await page.click('#tab-browse');
    eq(await shownId(page), ROWS[1].id, 'a hidden sentence is out of Browse');
    await page.click('#tab-today');
    ok((await page.textContent('#view')).includes('of the 79 in these filters'), 'and out of Today’s pool');
    // own rows
    await page.click('#tab-bank');
    await page.selectOption('#newCraft', 'vivid-verbs');
    await page.fill('#newSentence', 'The cat sprang onto the counter and swiped the last pancake.');
    await page.fill('#newNotice', 'Which verbs show how the cat moved?');
    await page.fill('#newLabels', 'sprang = vivid verb\npancakes = noun');
    await page.fill('#newImitate', 'Name an animal, then give two strong verbs joined by and.');
    await page.click('#addBtn');
    ok((await page.textContent('#addMsg')).includes('Label line 2'), 'a label not in the sentence is refused, naming the line: ' + await page.textContent('#addMsg'));
    await page.fill('#newLabels', 'sprang = vivid verb\nswiped = vivid verb');
    await page.click('#addBtn');
    const c = await getLS(page, 'ms_custom_v1');
    eq([c.length, c[0].craft, c[0].label, c[0].notice], [1, 'vivid-verbs', [{ part: 'sprang', as: 'vivid verb' }, { part: 'swiped', as: 'vivid verb' }], ['Which verbs show how the cat moved?']], 'an own sentence is stored');
    eq(await page.textContent('#bankCount'), '100', 'the count includes it');
    eq(await page.$eval(`#bankList [data-id="${B11[0].id}"] .tag`, n => n.textContent), `[${B.craft(B11[0].craft).name}, Grades 11–12]`, 'a band row is tagged with its band');
    await page.click('#tab-browse');
    await page.selectOption('#craftSelect', 'vivid-verbs');
    await page.selectOption('#gradeSelect', '7');
    ok((await page.textContent('#view .ms-count')).startsWith('Sentence 1 of 4'), 'an own sentence is in every grade (3 built-in grade 7 + 1)');
    for (let i = 0; i < 3; i++) await page.keyboard.press('n');
    ok((await page.textContent('#view .ms-count')).endsWith('Your own'), 'the own sentence comes after the built-ins');
    await page.keyboard.press('2');
    eq(await texts(page, '#view .ms-as'), ['vivid verb', 'vivid verb'], 'its labels are drawn');
    // a share link with the same row plus one more, and a broken one
    const payload = { rows: [
      { craft: 'vivid-verbs', sentence: 'The cat sprang onto the counter and swiped the last pancake.', notice: ['x?'], label: [{ part: 'cat', as: 'subject' }], imitate: 'Frame.' },
      { craft: 'appositive', sentence: 'Rex, our dog, snores.', notice: ['Who is Rex?'], label: [{ part: 'our dog', as: 'appositive' }], imitate: 'Name, comma, rename, comma, verb.', why: 'Short.' },
      { craft: 'appositive', sentence: 'Bad row.', notice: ['?'], label: [{ part: 'missing', as: 'x' }], imitate: 'x' }] };
    const link = await page.evaluate(p => StateLink.buildShareUrl('mentor', p), payload);
    await page.goto(link); await page.waitForSelector('body[data-ready="yes"]');
    ok((await page.textContent('#shareNote')).startsWith('Added 1 from a shared bank, skipped 1 already listed'), 'a link adds what is new and skips what is listed: ' + await page.textContent('#shareNote'));
    eq((await getLS(page, 'ms_custom_v1')).map(r => r.sentence), ['The cat sprang onto the counter and swiped the last pancake.', 'Rex, our dog, snores.'], 'a row whose label is not in its sentence is dropped');
    eq(await getLS(page, 'ms_hidden_v1'), [first], 'the hidden list is untouched');
    eq(await getLS(page, 'ms_state_v1'), null, 'today’s choice is untouched');
    ok(!page.url().includes('mentor='), 'the link parameter is cleared');
    await page.click('#tab-bank');
    await page.click('#bankList .bank-row:last-child button');
    eq((await getLS(page, 'ms_custom_v1')).length, 1, 'Delete removes an own sentence');
    await page.close();
  }

  // ---- legibility and layout -----------------------------------------------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    const at = `${w}x${h}`;
    await page.click('#tab-browse');
    await page.selectOption('#gradeSelect', 'all');   // every row, both bands included
    const minFont = sel => page.$$eval(sel, ns => ns.length ? Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))) : Infinity);
    for (const fs_ of [false, true]) {
      const where = `${at}${fs_ ? ' fullscreen' : ''}`;
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where}: F puts the stage on the projector`); }
      const bad = []; let small = Infinity;
      for (let i = 0; i < ROWS.length; i++) {
        for (let s = 0; s < 3; s++) {
          small = Math.min(small, await minFont('#view .ms-sentence, #view .ms-notice li, #view .ms-part, #view .ms-as, #view .ms-imitate, #view .ms-count, #view .ms-step'));
          const b = await layout(page, '#view', '#stage');
          if (b.length) bad.push(`${ROWS[i].id} step ${s + 1}: ${b[0]}`);
          await page.keyboard.press('ArrowRight');
        }
      }
      if (w === 1280) ok(small >= 24, `${where}: every sentence, question, part, label and frame is 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: every text line of all ${ROWS.length} rows at every step lies inside the stage, none overlap, no label pieces overlap`);
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
    }
    await page.close();
  }

  // ---- print: the worksheet and its key, every row ------------------------------------
  {
    const page = await open();
    await page.click('#tab-print');
    eq(await stored(page), ['ms_settings_v1'], 'opening Print stores only the settings');
    eq(await getLS(page, 'ms_settings_v1'), { tab: 'print', craft: '', grade: '' }, 'and the settings keep session 1’s shape');
    eq(await page.inputValue('#sheetSentence'), ROWS[0].id, 'with nothing chosen today, the worksheet starts at the first sentence');
    eq((await page.$$eval('#sheetSentence option', ns => ns.length)), 80, 'and offers all 80 in these filters (Grades 6–8)');
    const bad = [], badPdf = [], badLayout = [];
    for (let i = 0; i < ROWS.length; i++) {
      const r = ROWS[i];
      if (i === MID.length) {   // then both bands, under All grades 6–12
        await page.selectOption('#gradeSelect', 'all');
        eq((await page.$$eval('#sheetSentence option', ns => ns.length)), 100, 'All grades 6–12 offers all 100');
      }
      await page.selectOption('#sheetSentence', r.id);
      await page.click('#printSheetBtn');
      const got = await page.evaluate(() => {
        const a = document.querySelectorAll('#printArea > .pk-page');
        const w = a[0], k = a[1];
        const t = (root, sel) => Array.prototype.map.call(root.querySelectorAll(sel), n => n.textContent);
        return {
          pages: a.length, ids: [w.dataset.id, k.dataset.id],
          sentence: t(w, '.ms-p-sentence'), q: t(w, '.ms-p-q'),
          answerLines: Array.prototype.map.call(w.querySelectorAll('.ms-p-notice > li'), li => li.querySelectorAll('.ms-p-line').length),
          frame: t(w, '.ms-p-frame'), lines: w.querySelectorAll('.ms-p-lines .ms-p-line').length,
          workHasLabel: w.querySelectorAll('.ms-p-labels').length,
          keySentence: t(k, '.ms-p-sentence'),
          labels: Array.prototype.map.call(k.querySelectorAll('.ms-p-labels tbody tr'), tr => [tr.children[0].textContent, tr.children[1].textContent]),
          why: t(k, '.ms-p-why'),
        };
      });
      const want = { pages: 2, ids: [r.id, r.id], sentence: [r.sentence], q: r.notice, answerLines: r.notice.map(() => 2), frame: [r.imitate], lines: 6,
        workHasLabel: 0, keySentence: [r.sentence], labels: r.label.map(l => ['[' + l.part + ']', l.as]), why: [r.why] };
      if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(r.id + ': ' + JSON.stringify(got).slice(0, 160));
      const n = await pdfOf(page);
      if (n !== 2) badPdf.push(`${r.id}: ${n} pages`);
      const lb = await printLayout(page);
      if (lb.length) badLayout.push(`${r.id}: ${lb[0]}`);
    }
    eq(bad.slice(0, 3), [], 'the worksheet of all 100 rows: its sentence, its questions with two lines each, its frame, six lines to write, no label; the key: the sentence, its labels as the bank has them, its why');
    eq(badPdf.slice(0, 3), [], 'every row prints as a worksheet page and a key page (Chromium’s PDF)');
    eq(badLayout.slice(0, 3), [], 'on paper, for every row, every text line lies inside its page and its own box, and none overlap');
    eq(await page.evaluate(() => window.__printCalls), 100, 'each Print printed once');
    const sub11 = await page.evaluate(() => document.querySelector('#printArea .ms-p-sub').textContent);
    ok(sub11.endsWith(' · Grades 11–12'), 'a band row’s worksheet names its band: ' + sub11);
    await page.selectOption('#gradeSelect', '');
    // ten lines, the longest notice set, A4
    await page.fill('#sheetLines', '10');
    const three = MID.find(r => r.notice.length === 3) || MID[0];   // in Grades 6–8, as before the bands
    await page.selectOption('#sheetSentence', three.id);
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printSheetBtn');
    eq(await page.$$eval('#printArea .ms-p-lines .ms-p-line', ns => ns.length), 10, 'ten lines to write');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    eq(await pdfOf(page), 2, `ten lines and ${three.notice.length} questions still fit the worksheet on one A4 page, the key on the next`);
    eq((await printLayout(page)).slice(0, 3), [], 'and stay inside it');
    eq(await getLS(page, 'ms_settings_v1'), { tab: 'print', craft: '', grade: '', lines: 10, paper: 'a4' }, 'lines and paper join the settings once changed');
    await reload(page);
    eq([await page.inputValue('#sheetLines'), await page.inputValue('#paperSelect')], ['10', 'a4'], 'and come back on reload');
    // filters narrow the list; Ctrl+P builds the worksheet; Preview does not print
    await page.selectOption('#craftSelect', 'dialogue');
    await page.selectOption('#gradeSelect', '8');
    eq(await page.$$eval('#sheetSentence option', ns => ns.map(n => n.value)), ROWS.filter(r => r.craft === 'dialogue' && r.grade === 8).map(r => r.id), 'the filters narrow the sentence list');
    await page.evaluate(() => { document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('afterprint')); window.dispatchEvent(new Event('beforeprint')); });
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'Ctrl+P with nothing built prints the worksheet and key');
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewSheetBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview worksheet opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    await page.close();
  }
  {
    // today's chosen sentence is the worksheet's default
    const store = [['ms_state_v1', JSON.stringify({ date: iso(NOW), id: 'm5' })], ['ms_seen_v1', JSON.stringify({ ids: ['m5'], cycles: 0 })], ['ms_settings_v1', JSON.stringify({ tab: 'print', craft: '', grade: '' })]];
    const page = await open({ store });
    eq(await page.inputValue('#sheetSentence'), 'm5', 'with a sentence chosen today, the worksheet starts at it');
    ok((await page.$eval('#sheetSentence option:checked', n => n.textContent)).startsWith('Today’s: '), 'and the list says which one is today’s');
    await page.close();
  }

  // ---- print: the month planning calendar ------------------------------------------------
  {
    const seenIds = ROWS.slice(0, 5).map(r => r.id);
    const seen = JSON.stringify({ ids: seenIds, cycles: 1 });
    const state = JSON.stringify({ date: iso(NOW), id: seenIds[0] });
    const holiday = { __v: 2, meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' },
      dayTypes: [{ id: 'holiday', label: 'Winter break', noSchool: true }],
      days: Object.fromEntries(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'].map(d => [d, { types: ['holiday'] }])) };
    const base = [['ms_seen_v1', seen], ['ms_state_v1', state], ['ms_settings_v1', JSON.stringify({ tab: 'print', craft: '', grade: '' })]];
    const pool = MID.map(r => r.id);   // the Grades 6–8 pool the calendar plans under ''
    const cells = page => page.$$eval('#printArea td[data-date]', ns => ns.filter(n => n.querySelector('.ms-cal-date')).map(n => ({
      date: n.dataset.date, id: n.dataset.id || null, flags: Array.prototype.map.call(n.querySelectorAll('.ms-cal-flag'), f => f.textContent),
      craft: (n.querySelector('.ms-cal-craft') || {}).textContent || null, text: (n.querySelector('.ms-cal-text') || {}).textContent || null })));
    const rawStore = page => page.evaluate(() => [localStorage.getItem('ms_seen_v1'), localStorage.getItem('ms_state_v1')]);
    for (const withCal of [false, true]) {
      const tag = withCal ? 'with a School Calendar' : 'Monday to Friday';
      const page = await open({ store: withCal ? base.concat([['scv_calendar_v1', JSON.stringify(holiday)]]) : base });
      const isSchool = withCal ? (d => !holiday.days[d] && MP.schoolDates(d, d).length === 1) : undefined;
      eq(await page.$$eval('#calMonth option', ns => ns.map(n => n.value)), ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'], `${tag}: this month and the five after it`);
      await page.click('#printCalBtn');
      eq(await page.evaluate(() => window.__printCalls), 1, `${tag}: Print calendar prints once`);
      ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: letter landscape'), `${tag}: the calendar is a landscape page`);
      const dec = await cells(page);
      eq(dec.length, 23, `${tag}: December’s 23 weekdays are on it`);
      const plan = MP.upcoming(pool, JSON.parse(seen), MP.schoolDates(iso(NOW), '2026-12-31', isSchool), JSON.parse(state), craftOf);
      eq(dec.filter(c => c.id).map(c => [c.date, c.id]), plan.map(p => [p.date, p.id]), `${tag}: every planned day is MsPick.upcoming()’s, from today`);
      eq([dec.find(c => c.date === iso(NOW)).id, dec.find(c => c.date === iso(NOW)).flags], [seenIds[0], ['Already chosen today.']], `${tag}: today’s chosen sentence is today’s`);
      ok(dec.filter(c => c.id).every(c => c.craft === B.craft(craftOf(c.id)).name && c.text === ROWS.find(r => r.id === c.id).sentence), `${tag}: each day shows the craft and the whole sentence`);
      ok(dec.filter(c => c.id && c.date !== iso(NOW)).every(c => !seenIds.includes(c.id)), `${tag}: no planned day repeats one this cycle has used`);
      eq(dec.filter(c => c.date < iso(NOW)).map(c => c.flags), [['Past'], ['Past'], ['Past'], ['Past']], `${tag}: December 1 to 4 are past`);
      if (withCal) eq(dec.filter(c => c.flags[0] === 'No school').map(c => c.date), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'], 'the winter break is marked and nothing is planned on it');
      ok((await page.textContent('#printArea .ms-p-note')).includes('draws at random from the sentences not yet used'), `${tag}: the paper says the real draw is random among the unused`);
      ok((await page.textContent('#printArea .ms-p-sub')).startsWith('Printed December 7, 2026 · '), `${tag}: it says the day it was printed`);
      ok((await page.textContent('#printArea .ms-p-sub')).includes(withCal ? 'from your School Calendar' : 'holidays are not marked'), `${tag}: and where its school days came from`);
      eq(await pdfOf(page), 1, `${tag}: December is one PDF page`);
      eq((await printLayout(page)).slice(0, 3), [], `${tag}: December on paper: every line inside its day’s cell and the page, none overlapping`);
      // January carries on from December
      await page.selectOption('#calMonth', '2027-01');
      await page.click('#printCalBtn');
      const plan2 = MP.upcoming(pool, JSON.parse(seen), MP.schoolDates(iso(NOW), '2027-01-31', isSchool), JSON.parse(state), craftOf).filter(p => p.date >= '2027-01-01');
      eq((await cells(page)).filter(c => c.id).map(c => [c.date, c.id]), plan2.map(p => [p.date, p.id]), `${tag}: January carries on where December leaves off`);
      // every month offered, all crafts and one craft (which runs out and starts a new cycle): one page, inside its cells
      const lay = [], pdfs = [];
      for (const [cr, paper] of [['', 'letter'], ['', 'a4'], ['appositive', 'letter']]) {
        await page.selectOption('#craftSelect', cr);
        await page.selectOption('#paperSelect', paper);
        for (const m of ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']) {
          await page.selectOption('#calMonth', m);
          await page.click('#printCalBtn');
          const n = await pdfOf(page); if (n !== 1) pdfs.push(`${cr || 'all'} ${paper} ${m}: ${n}`);
          const b = await printLayout(page); if (b.length) lay.push(`${cr || 'all'} ${paper} ${m}: ${b[0]}`);
        }
      }
      await page.selectOption('#paperSelect', 'letter');
      eq(pdfs, [], `${tag}: every month offered is one page, all crafts on Letter and A4 and one craft`);
      eq(lay.slice(0, 3), [], `${tag}: and on paper every month keeps its text inside its cells, none overlapping`);
      // AI-303: May 2027 starts on a Saturday: no week row holds only blank cells, and the first row holds the 3rd
      await page.selectOption('#calMonth', '2027-05');
      await page.click('#printCalBtn');
      eq(await page.$$eval('#printArea .ms-cal-grid tbody tr', trs => trs.filter(tr => !tr.querySelector('.ms-cal-date')).length), 0, `${tag}: May 2027 (the 1st is a Saturday) has no empty week row`);
      eq(await page.$eval('#printArea .ms-cal-grid tbody tr .ms-cal-date', n => n.textContent), '3', `${tag}: and its first row starts at Monday the 3rd`);
      await page.selectOption('#paperSelect', 'a4');
      // AI-309: the visible effect, not the select's own value: both panel notes name the paper
      eq(await page.evaluate(() => [/^Paper: A4 \(210/.test(document.getElementById('sheetNote').textContent), /^Paper: A4 \(210/.test(document.getElementById('calNote').textContent)]), [true, true], `${tag}: choosing A4 shows A4 in the worksheet and calendar notes`);
      await page.selectOption('#paperSelect', 'letter');
      eq(await page.evaluate(() => [/^Paper: US Letter \(8\.5/.test(document.getElementById('sheetNote').textContent), /^Paper: US Letter \(8\.5/.test(document.getElementById('calNote').textContent)]), [true, true], `${tag}: and choosing Letter shows US Letter`);
      await page.selectOption('#calMonth', '2026-12');
      await page.click('#printCalBtn');
      const app = await cells(page);
      const appPlan = MP.upcoming(MID.filter(r => r.craft === 'appositive').map(r => r.id), JSON.parse(seen), MP.schoolDates(iso(NOW), '2026-12-31', isSchool), JSON.parse(state), craftOf);
      eq(app.filter(c => c.id).map(c => c.id), appPlan.map(p => p.id), `${tag}: the appositive filter plans its eight, then a new cycle`);
      eq(app.filter(c => c.flags.includes('New cycle: every sentence has been used by now.')).map(c => c.date), appPlan.filter(p => p.restarted).map(p => p.date), `${tag}: and marks where each new cycle starts`);
      // it stores nothing
      const before = await rawStore(page);
      await page.click('#previewCalBtn');
      await page.waitForSelector('dialog[open]');
      await page.keyboard.press('Escape');
      eq(await rawStore(page), [seen, state], `${tag}: after Print and Preview, ms_seen_v1 and ms_state_v1 are exactly as they were`);
      eq(before, [seen, state], `${tag}: (and before the preview too)`);
      eq(await stored(page), ['ms_seen_v1', 'ms_settings_v1', 'ms_state_v1'].concat(withCal ? ['scv_calendar_v1'] : []).sort(), `${tag}: no key was added`);
      await page.close();
    }
  }

  // ---- the Print tab at three sizes ------------------------------------------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h, store: [['ms_settings_v1', JSON.stringify({ tab: 'print', craft: '', grade: '' })]] });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${w}x${h}: the Print tab has no sideways scroll`);
    const bad = [];
    for (const c of await page.$$('#panel-print > .card')) {
      const id = await c.evaluate((n, i) => { n.id = n.id || 'pc' + i; return n.id; }, bad.length + Math.random().toString(36).slice(2, 6));
      const b = await layout(page, '#' + id, '#' + id);
      if (b.length) bad.push(b[0]);
    }
    eq(bad, [], `${w}x${h}: every text line of the Print tab lies inside its card, none overlapping`);
    await page.close();
  }

  // ---- AI-309: a phone at 360 px: no tab scrolls sideways (the Bank's two-column grid did) ----
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of ['today', 'browse', 'bank', 'print']) {
      await page.click('#tab-' + t); await settle(page, 150);
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(w[0] <= w[1], `360 px: the ${t} tab has no sideways scroll (scrollWidth ${w[0]}, clientWidth ${w[1]})`);
    }
    await page.click('#tab-browse');
    for (const g of ['9', '11']) {
      await page.selectOption('#gradeSelect', g);
      const wide = [];
      for (let i = 0; i < 10; i++) for (let s = 0; s < 3; s++) {
        const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        if (w[0] > w[1]) wide.push(`${await shownId(page)} step ${s + 1}: ${w[0]} > ${w[1]}`);
        await page.keyboard.press('ArrowRight');
      }
      eq(wide.slice(0, 3), [], `360 px: ${g === '9' ? 'Grades 9–10' : 'Grades 11–12'}, every row at every step, no sideways scroll`);
    }
    await page.close();
  }

  // ---- axe -----------------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    await scan('today, nothing chosen');
    await page.click('#useBtn'); await scan('today, notice');
    await page.click('#step-label'); await scan('label');
    await page.click('#step-imitate'); await scan('imitate');
    await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#tab-browse'); await scan('browse');
    await page.click('#tab-bank'); await scan('bank');
    await page.click('#tab-print'); await scan('print');
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-mentor: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
