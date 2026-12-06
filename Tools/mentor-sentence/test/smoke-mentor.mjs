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
const B = ctx.MsBank;
const ROWS = B.ROWS;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.clock.setFixedTime(opts.now || NOW);
  page.on('dialog', d => d.accept());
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
    for (let i = 0; i < ROWS.length; i++) {
      const r = ROWS[i];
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
    eq(bad.slice(0, 5), [], 'Browse: all 80 rows, in bank order, Notice / Label / Imitate exactly as the bank says');
    eq(await shownId(page), ROWS[0].id, 'and it wraps to the first');
    await page.keyboard.press('ArrowLeft');
    eq([await shownId(page), await shownStep(page)], [ROWS[79].id, '2'], '← at Notice goes back to the last sentence’s Imitate');
    await page.keyboard.press('n'); eq([await shownId(page), await shownStep(page)], [ROWS[0].id, '0'], 'N goes to the next sentence');
    await page.keyboard.press('p'); eq([await shownId(page), await shownStep(page)], [ROWS[79].id, '0'], 'P goes to the previous one, at Notice');
    await page.click('#step-imitate'); eq(await shownStep(page), '2', 'the step buttons jump');
    eq(await page.getAttribute('#step-imitate', 'aria-pressed'), 'true', 'and show which step is on');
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
    eq(await page.textContent('#bankCount'), '80', '80 sentences in use');
    const first = ROWS[0].id;
    await page.click(`#bankList [data-id="${first}"] button`);
    eq(await getLS(page, 'ms_hidden_v1'), [first], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '79', 'and the count drops');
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
    eq(await page.textContent('#bankCount'), '80', 'the count includes it');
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
      eq(bad.slice(0, 3), [], `${where}: every text line of every row at every step lies inside the stage, none overlap, no label pieces overlap`);
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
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
