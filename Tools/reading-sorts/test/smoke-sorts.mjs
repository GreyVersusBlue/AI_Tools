// smoke-sorts.mjs — the page of 136 Reading Sorts (improvement list E23), driven in Chromium.
//
//   node Tools/reading-sorts/test/smoke-sorts.mjs   (npm run test:reading-sorts)
//
// Pins: a visit stores nothing; each of the three sort tabs shows its own columns (3, 3 and 4) and
// deals 8 cards of that sort, no repeat, a card in every column; a card is a button that is
// Selected in words and by a thick double border; a column button places it (mouse and keyboard),
// "Cards to sort" takes it back, a column with nothing selected says so; Check (and C) marks every
// placed card Right or Wrong in words and by a solid or dashed border, says the count and leaves an
// unplaced card unmarked; a move clears the marks; Reset and Deal; each sort keeps its own round;
// the grade filter and the card count hold and are stored; a hidden card is never dealt or printed;
// a card of the teacher's own is added to the shown sort, dealt, printed and deleted; a ?sorts= link
// adds the sender's cards once (a repeat skipped, a bad card dropped) and touches nothing else.
// Layout: at 1280x720, 1920x1080 and 1024x768, in the page and in fullscreen, every one of the 104
// cards is dealt (deals repeat until each sort's grade pool is covered) and measured in the tray
// with one selected and placed and checked: every text line inside its own card or button and
// inside the stage, no two lines overlapping, no card or button overlapping another, at 1280x720 all
// of it 24px or more, and in fullscreen Check, Reset and Deal on the screen. Printing (print()
// stubbed), for each sort, all grades: the cut-apart cards are every card in use in RsSort.mix()
// order, numbered, eight to a PDF page; the mat is one page with a band per column; the key the same
// numbers and answers; Chromium's PDF page counts; nothing clips; on paper every text line is inside
// its card, band, cell and page and none overlap; Ctrl+P builds the sheet; Preview prints nothing.
// AI-317: the deal adapts to the screen (8 cards where they fit at 24px, else 6, on the projector down to 4; the rest of the
// deal in the next rounds; every card used once; the count says it; no scroll in fullscreen, cards in the tray).
// 360px wide has no sideways scroll; axe finds nothing serious in each tab, light and dark.
// WE07 (AI-389): seven sorts, their tabs built from RsBank.ORDER; the Grade menu is GradeBands' (Grades 6-8 the
// default, then 6, 7, 8, 9-10, 11-12, All grades 6-12), a band deals only its own rows and a sort with no row in
// it says so; the layout pass deals every one of the 218 cards in every grade, the five-column conflict sort
// included, and printing runs for all seven sorts under "All grades 6-12".
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9158. Exits 1 on any failure. Nothing was printed on paper.
/* global RsBank -- the page's bank, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { load } from './_load.mjs';

const PORT = 9158;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/136-reading-sorts.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = load();
const B = ctx.RsBank, S = ctx.RsSort;
const ROWS = B.rows();
const KEYS = k => B.sort(k).columns.map(c => c.key);
const NAMES = k => B.sort(k).columns.map(c => c.name);
const ansOf = id => ROWS.find(r => r.id === id).answer;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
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
const texts = (page, sel) => page.$$eval(sel, ns => ns.map(n => n.textContent));
const dealt = page => page.$$eval('#sortView .rs-card', ns => ns.map(n => n.dataset.id));

/* Every line box of every text node in `root`, as rects (Range rects, never character counts): each
   lies inside `box` and inside the nearest ancestor matching `own` (its card, button, band or cell);
   no two lines overlap; no two elements matching `labels` overlap. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel, labelSel, scrolls, ownSel) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  if (scrolls) {
    if (box.scrollWidth > box.clientWidth + 1) bad.push('the box scrolls sideways: ' + box.scrollWidth + ' > ' + box.clientWidth);
    var top = B.top - box.scrollTop;
    B = { left: B.left, right: B.right, top: top, bottom: top + box.scrollHeight };
  }
  var out = function (q, R) { return q.left < R.left - 1 || q.right > R.right + 1 || q.top < R.top - 1 || q.bottom > R.bottom + 1; };
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var st = getComputedStyle(n.parentElement);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    var own = ownSel ? n.parentElement.closest(ownSel) : null;
    var O = own ? own.getBoundingClientRect() : null;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
      if (out(q, B)) bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
      if (O && out(q, O)) bad.push('outside its ' + own.className + ': "' + n.textContent.trim().slice(0, 40) + '"');
    });
  }
  for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  if (labelSel) {
    var ls = Array.prototype.map.call(root.querySelectorAll(labelSel), function (e) { return { q: e.getBoundingClientRect(), t: e.textContent.slice(0, 30) }; });
    for (var x = 0; x < ls.length; x++) {
      if (out(ls[x].q, B)) bad.push('label outside: ' + ls[x].t);
      for (var y = x + 1; y < ls.length; y++) {
        var p = ls[x].q, s = ls[y].q;
        if (Math.min(p.right, s.right) - Math.max(p.left, s.left) > 1 && Math.min(p.bottom, s.bottom) - Math.max(p.top, s.top) > 1) bad.push('labels overlap: ' + ls[x].t + ' and ' + ls[y].t);
      }
    }
  }
  return bad;
})`;
const layout = (page, root, box, labels, scrolls, own) =>
  page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${JSON.stringify(labels || null)}, ${!!scrolls}, ${JSON.stringify(own || null)})`);
/* Places the tray's cards: an even one in its own column, an odd one in the first other column (so
   both marks show), leaving `leave` in the tray. */
const PLACE_ALL = `(function (leave) {
  leave = leave || 0;
  var ids = Array.prototype.map.call(document.querySelectorAll('#sortView .rs-tray .rs-card'), function (n) { return n.dataset.id; });
  var cols = Array.prototype.map.call(document.querySelectorAll('#sortView .rs-colbtn'), function (n) { return n.dataset.col; });
  var rows = RsBank.rows().concat(JSON.parse(localStorage.getItem('rs_custom_v1') || '[]'));
  ids.slice(0, ids.length - leave).forEach(function (id, i) {
    var ans = rows.filter(function (r) { return r.id === id; })[0].answer;
    var to = i % 2 === 0 ? ans : cols.filter(function (k) { return k !== ans; })[0];
    document.querySelector('#sortView .rs-card[data-id="' + id + '"]').click();
    document.querySelector('#sortView .rs-colbtn[data-col="' + to + '"]').click();
  });
})`;

try {
  // ---- the three sorts -----------------------------------------------------------
  {
    // A tall window, so the whole deal of 8 always fits whatever cards are dealt and whatever fonts the runner has
    // (AI-317's adaptive deal drops to 6 on a 1400x1000 page when a long deal runs past the window; that is tested on its own below).
    const page = await open({ height: 1600 });
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-theme', 'aria-pressed'), 'true', 'the first sort is the first tab');
    eq(await page.$$eval('.tabs [data-tab]', ns => ns.map(n => n.dataset.tab + ':' + n.textContent)),
      B.ORDER.map(k => k + ':' + B.sort(k).name).concat(['print:Print', 'bank:Bank']), 'one tab per sort in ORDER, then Print and Bank');
    eq(await page.$$eval('#gradeSelect option', ns => ns.map(n => n.value + ':' + n.textContent)),
      [':Grades 6–8', '6:Grade 6', '7:Grade 7', '8:Grade 8', '9:Grades 9–10', '11:Grades 11–12', 'all:All grades 6–12'], 'the Grade menu is GradeBands\' list');
    eq(await page.inputValue('#gradeSelect'), '', 'Grades 6–8 is the default');
    for (const k of B.ORDER) {
      await page.click('#tab-' + k);
      ok(ROWS.filter(r => r.sort === k).length > 0, `${k}: has cards`);
      eq(await page.textContent('#sortView .rs-title'), B.sort(k).title, `${k}: its title`);
      eq(await page.textContent('#sortView .rs-ask'), B.sort(k).ask, `${k}: its question`);
      eq(await texts(page, '#sortView .rs-colbtn'), NAMES(k), `${k}: one column button per column`);
      const ids = await dealt(page);
      eq(ids.length, 8, `${k}: eight cards`);
      eq(new Set(ids).size, 8, `${k}: no card twice`);
      ok(ids.every(id => ROWS.find(r => r.id === id).sort === k), `${k}: every card is of this sort`);
      ok(ids.every(id => ROWS.find(r => r.id === id).grade <= 8), `${k}: the default deals grades 6–8 only`);
      ok(KEYS(k).every(c => ids.some(id => ansOf(id) === c)), `${k}: every column has a card to find`);
      eq(await page.textContent('#sortView .rs-count'), '8 cards · 0 placed', `${k}: the count`);
      ok(await page.isVisible('#gradeSelect') && await page.isVisible('#countSelect') && !(await page.isVisible('#sortSelect')), `${k}: grade and cards shown, the sort select not`);
    }
    eq(await stored(page), ['rs_settings_v1'], 'changing tab stores the settings only');
    await page.click('#tab-pov');
    const ids = await dealt(page);
    const colOf = id => page.$eval(`#sortView .rs-card[data-id="${id}"]`, n => { const c = n.closest('.rs-col'); return c ? c.dataset.col : 'tray'; });
    const countText = () => page.textContent('#sortView .rs-count');
    await page.click('#sortView .rs-colbtn[data-col="first"]');
    ok((await page.textContent('#sortView .rs-msg')).startsWith('Press a card first'), 'a column with no card selected says what to do');
    const a = ids[0];
    await page.click(`#sortView .rs-card[data-id="${a}"]`);
    ok(await page.$eval(`#sortView .rs-card[data-id="${a}"]`, n => n.getAttribute('aria-pressed') === 'true' && n.textContent.startsWith('Selected')), 'a pressed card is Selected, in words');
    ok(await page.$eval(`#sortView .rs-card[data-id="${a}"]`, n => getComputedStyle(n).borderTopStyle === 'double' && parseFloat(getComputedStyle(n).borderTopWidth) >= 4), 'and by a thick double border (a wrong card is dashed, a right one solid), not colour alone');
    await page.click(`#sortView .rs-colbtn[data-col="${ansOf(a)}"]`);
    eq(await colOf(a), ansOf(a), 'a column button places the selected card there');
    eq(await countText(), '8 cards · 1 placed', 'the count says one placed');
    eq(await page.evaluate(() => document.activeElement.dataset.col), ansOf(a), 'the focus is on that column button');
    const b = ids[1];
    await page.focus(`#sortView .rs-card[data-id="${b}"]`);
    await page.keyboard.press('Enter');
    const other = KEYS('pov').find(k => k !== ansOf(b));
    await page.focus(`#sortView .rs-colbtn[data-col="${other}"]`);
    await page.keyboard.press('Space');
    eq(await colOf(b), other, 'the keyboard places a card too');
    await page.click(`#sortView .rs-card[data-id="${b}"]`);
    await page.click('#sortView .rs-traybtn');
    eq(await colOf(b), 'tray', '"Cards to sort" takes a placed card back');
    await page.evaluate(`${PLACE_ALL}(1)`);
    const where = {};
    for (const id of ids) where[id] = await colOf(id);
    const unplaced = ids.filter(id => where[id] === 'tray');
    eq(unplaced.length, 1, 'one card left in the tray');
    await page.click('#checkBtn');
    const right = ids.filter(id => where[id] === ansOf(id)), wrong = ids.filter(id => where[id] !== 'tray' && where[id] !== ansOf(id));
    eq(await countText(), `${right.length} of 8 right · ${wrong.length} wrong · 1 not placed`, 'Check says the count');
    for (const id of ids) {
      const m = await page.$eval(`#sortView .rs-card[data-id="${id}"]`, n => ({ mark: (n.querySelector('.rs-mark') || {}).textContent || '', style: getComputedStyle(n).borderTopStyle }));
      const want = where[id] === 'tray' ? '' : (where[id] === ansOf(id) ? '✓ Right' : '✗ Wrong');
      eq(m.mark, want, `${id}: marked ${want || 'nothing (not placed)'}`);
      if (want) eq(m.style, want === '✓ Right' ? 'solid' : 'dashed', `${id}: and by its border style, not colour alone`);
    }
    ok(right.length > 0 && wrong.length > 0, 'both marks were seen');
    await page.click(`#sortView .rs-card[data-id="${unplaced[0]}"]`);
    await page.click(`#sortView .rs-colbtn[data-col="${ansOf(unplaced[0])}"]`);
    ok(!(await page.$('#sortView .rs-mark')), 'moving a card clears the marks');
    await page.keyboard.press('c');
    eq(await countText(), `${right.length + 1} of 8 right · ${wrong.length} wrong · 0 not placed`, 'C checks');
    // each sort keeps its own round
    await page.click('#tab-theme');
    await page.click('#tab-pov');
    eq(await dealt(page).then(x => x.slice().sort()), ids.slice().sort(), 'going to another sort and back keeps the round');
    ok(!!(await page.$('#sortView .rs-mark')), 'with its marks');
    await page.click('#resetBtn');
    eq(await page.$$eval('#sortView .rs-tray .rs-card', ns => ns.map(n => n.dataset.id).sort()), ids.slice().sort(), 'Reset puts the same cards back in the tray');
    ok(!(await page.$('#sortView .rs-mark')) && (await countText()) === '8 cards · 0 placed', 'with no marks and nothing placed');
    let changed = false;
    for (let i = 0; i < 5 && !changed; i++) { await page.click('#dealBtn'); changed = JSON.stringify((await dealt(page)).sort()) !== JSON.stringify(ids.slice().sort()); }
    ok(changed, 'Deal new cards draws a different set');
    await page.selectOption('#countSelect', '6');
    eq((await dealt(page)).length, 6, 'six cards');
    await page.selectOption('#gradeSelect', '8');
    ok((await dealt(page)).every(id => ROWS.find(r => r.id === id).grade === 8), 'the grade filter holds');
    eq(await getLS(page, 'rs_settings_v1').then(s => [s.tab, s.sort, s.grade, s.count]), ['pov', 'pov', '8', '6'], 'the tab, grade and count are stored');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.getAttribute('#tab-pov', 'aria-pressed'), await page.inputValue('#gradeSelect'), (await dealt(page)).length], ['true', '8', 6], 'they come back on reload');
    // the high-school bands: a band deals only its rows; a sort with none says so
    for (const [g, want] of [['9', 9], ['11', 11]]) {
      await page.selectOption('#gradeSelect', g);
      await page.click('#tab-appeal');
      const d = await dealt(page);
      ok(d.length === 6 && d.every(id => ROWS.find(r => r.id === id).grade === want), `grade ${g}: an appeal deal is ${want === 9 ? '9–10' : '11–12'} cards only (${d.length})`);
      await page.click('#tab-theme');
      ok((await page.textContent('#sortView .rs-empty')).startsWith('No card of this sort matches the grade'), `grade ${g}: the theme sort, which has no high-school card, says so`);
    }
    await page.selectOption('#gradeSelect', 'all');
    await page.click('#tab-claim-type');
    ok((await dealt(page)).length === 6, 'All grades 6–12 deals from the whole sort');
    await page.selectOption('#gradeSelect', '8');
    await page.click('#tab-pov');
    // hidden cards never come
    await page.evaluate(() => localStorage.setItem('rs_hidden_v1', JSON.stringify(RsBank.rows('pov').filter(r => r.answer === 'second' && r.grade === 8).map(r => r.id))));
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    for (let i = 0; i < 6; i++) {
      ok((await dealt(page)).every(id => ansOf(id) !== 'second'), `with every grade-8 second person card hidden, none is dealt (deal ${i + 1})`);
      await page.click('#dealBtn');
    }
    await page.close();
  }

  // ---- bank: hide, own cards, share ---------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#bankCount'), '30', 'the first sort: 30 cards in use');
    await page.selectOption('#sortSelect', 'purpose');
    eq(await page.$$eval('#bankList .bank-row', ns => ns.length), 42, 'author\'s purpose lists 42');
    eq(await texts(page, '#newAnswer option'), NAMES('purpose'), 'the add form offers that sort\'s columns');
    await page.click('#bankList [data-id="r62"] button');
    eq(await getLS(page, 'rs_hidden_v1'), ['r62'], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '41', 'and the count drops');
    await page.click('#addBtn');
    ok((await page.textContent('#addMsg')).includes('Write the card'), 'an empty card is refused with the reason');
    await page.fill('#newText', 'Bring a canned good on Friday. The shelves at the pantry are empty, so every can counts.');
    await page.selectOption('#newAnswer', 'persuade');
    await page.click('#addBtn');
    const c = await getLS(page, 'rs_custom_v1');
    eq([c.length, Object.keys(c[0]).sort(), c[0].sort, c[0].answer], [1, ['answer', 'id', 'sort', 'text'], 'purpose', 'persuade'], 'an own card is stored as { id, sort, text, answer }');
    eq(await page.textContent('#bankCount'), '42', 'the count includes it');
    // print: the own card is in, the hidden one is not
    await page.click('#tab-print');
    eq(await page.inputValue('#sortSelect'), 'purpose', 'Print opens on the same sort');
    await page.click('#printBtn');
    const printed = await page.$$eval('#printArea .rs-pcard', ns => ns.map(n => n.dataset.id));
    ok(!printed.includes('r62') && printed.includes(c[0].id), 'the hidden card is not printed and the own card is');
    eq(await page.$eval(`#printArea .rs-key tr[data-id="${c[0].id}"] td:nth-child(3)`, n => n.textContent), 'Your own card.', 'the key says it is yours');
    await page.selectOption('#gradeSelect', '6');
    await page.click('#printBtn');
    ok((await page.$$eval('#printArea .rs-pcard', ns => ns.map(n => n.dataset.id))).includes(c[0].id), 'an own card is in every grade');
    // dealt: in a grade-6 author's purpose round it comes up
    await page.click('#tab-purpose');
    let seen = false;
    for (let i = 0; i < 40 && !seen; i++) { seen = (await dealt(page)).includes(c[0].id); if (!seen) await page.click('#dealBtn'); }
    ok(seen, 'the own card is dealt in a round');
    // share
    const payload = { cards: [{ sort: 'purpose', answer: 'persuade', text: 'Bring a canned good on Friday. The shelves at the pantry are empty, so every can counts.' },
      { sort: 'theme', answer: 'topic', text: 'Kindness', id: 'evil' }, { sort: 'pov', answer: 'topic', text: 'bad' }, 'junk'] };
    const link = await page.evaluate(p => StateLink.buildShareUrl('sorts', p), payload);
    await page.goto(link); await page.waitForSelector('body[data-ready="yes"]');
    ok((await page.textContent('#shareNote')).startsWith('Added 1 from a shared bank, skipped 1 already listed'), 'a link adds what is new and skips what is listed: ' + await page.textContent('#shareNote'));
    const c2 = await getLS(page, 'rs_custom_v1');
    eq(c2.map(r => r.text), [c[0].text, 'Kindness'], 'only the new card was stored; a card with a column of another sort was dropped');
    ok(c2[1].id !== 'evil', 'and no id came from the link');
    eq(await getLS(page, 'rs_hidden_v1'), ['r62'], 'the hidden list is untouched');
    ok(!page.url().includes('sorts='), 'the link parameter is cleared');
    await page.click('#tab-bank');
    await page.selectOption('#sortSelect', 'theme');
    await page.click('#bankList .bank-row:last-child button');
    eq((await getLS(page, 'rs_custom_v1')).map(r => r.text), [c[0].text], 'Delete removes an own card');
    await page.close();
  }

  // ---- layout: every card, three screens, page and fullscreen ---------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    const minFont = () => page.$$eval('#sortView .rs-card, #sortView .rs-card *, #sortView .rs-colbtn, #sortView .rs-traybtn, #sortView .rs-count, #sortView .rs-title, #sortView .rs-ask, #sortView .rs-msg', ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    for (const fs_ of [false, true]) {
      const where = `${w}x${h}${fs_ ? ' fullscreen' : ''}`;
      const seen = new Set(), bad = [];
      let small = Infinity;
      for (const k of B.ORDER) {
        await page.click('#tab-' + k);
        if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where} ${k}: F puts the board on the projector`); }
        for (const g of ['6', '7', '8', '9', '11']) {
          await page.selectOption('#gradeSelect', g).catch(() => page.evaluate(v => { const s = document.getElementById('gradeSelect'); s.value = v; s.dispatchEvent(new Event('change')); }, g));
          const pool = ROWS.filter(r => r.sort === k && String(r.grade) === g).map(r => r.id);
          for (let d = 0; d < 40 && pool.some(id => !seen.has(id)); d++) {
            if (d) await page.click('#dealBtn');
            (await dealt(page)).forEach(id => seen.add(id));
            await page.click('#sortView .rs-tray .rs-card');
            for (const [state, act] of [['tray, one selected', null], ['placed and checked', `${PLACE_ALL}(0)`]]) {
              if (act) { await page.evaluate(act); await page.click('#checkBtn'); }
              if (w === 1280) small = Math.min(small, await minFont());
              const b2 = await layout(page, '#sortView', '#stage', '.rs-card, .rs-colbtn, .rs-traybtn', fs_, '.rs-card, .rs-colbtn, .rs-traybtn');
              if (b2.length) bad.push(`${k} g${g} ${state}: ${b2[0]}`);
            }
          }
        }
        if (fs_) {
          ok(await page.evaluate(() => { const b = document.querySelector('.stage-bar').getBoundingClientRect(); return b.bottom <= innerHeight + 1 && b.top >= 0; }), `${where} ${k}: Check, Reset and Deal stay on the screen while the board scrolls`);
          await page.keyboard.press('f'); await settle(page, 200);
        }
      }
      eq(ROWS.filter(r => !seen.has(r.id)).map(r => r.id), [], `${where}: every one of the ${ROWS.length} cards was dealt and measured`);
      if (w === 1280) ok(small >= 24, `${where}: every card, mark, button, title and count is 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: every text line lies inside its card or button and inside the stage${fs_ ? ' (which may scroll up and down, never sideways)' : ''}, none overlap, no card or button overlaps another`);
    }
    await page.close();
  }

  // ---- AI-317: the deal adapts to the screen ---------------------------------------
  // A deal is up to 8 cards; the board shows what fits the screen at 24px (8, else 6, on the projector
  // down to 4), and the rest of the deal comes in the next rounds, so every card is used and counted.
  {
    const PLACE_RIGHT = `(function () {
      var ids = Array.prototype.map.call(document.querySelectorAll('#sortView .rs-tray .rs-card'), function (n) { return n.dataset.id; });
      var rows = RsBank.rows();
      ids.forEach(function (id) {
        var ans = rows.filter(function (r) { return r.id === id; })[0].answer;
        document.querySelector('#sortView .rs-card[data-id="' + id + '"]').click();
        document.querySelector('#sortView .rs-colbtn[data-col="' + ans + '"]').click();
      });
    })()`;
    const minFont = page => page.$$eval('#sortView .rs-card, #sortView .rs-card *, #sortView .rs-colbtn, #sortView .rs-traybtn, #sortView .rs-count, #sortView .rs-title, #sortView .rs-ask, #sortView .rs-msg', ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    const scrolls = page => page.evaluate(() => { const s = document.getElementById('stage'); return s.scrollHeight - s.clientHeight; });
    /* plays a whole deal round by round, every card placed in its own column; returns the rounds */
    async function playDeal(page) {
      const rounds = [];
      for (let i = 0; i < 6; i++) {
        const before = await page.textContent('#sortView .rs-count');
        const ids = await dealt(page);
        const nextShown = await page.isVisible('#nextBtn');
        const nextOffBeforeCheck = nextShown ? await page.$eval('#nextBtn', n => n.disabled) : null;
        await page.evaluate(PLACE_RIGHT);
        await page.click('#checkBtn');
        const after = await page.textContent('#sortView .rs-count');
        rounds.push({ ids, before, after, nextShown, nextOffBeforeCheck, nextLabel: nextShown ? await page.textContent('#nextBtn') : '' });
        if (!nextShown) break;
        ok(!(await page.$eval('#nextBtn', n => n.disabled)), 'Next round is on once the round is checked');
        await page.click('#nextBtn');
      }
      return rounds;
    }
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const page = await open({ width: w, height: h });
      for (const fs_ of [false, true]) {
        const where = `${w}x${h}${fs_ ? ' fullscreen' : ''}`;
        const sizes = new Set(), over = [], small = [], cut = [], notes = [], lost = [];
        for (const k of B.ORDER) {
          await page.click('#tab-' + k);
          if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
          for (let d = 0; d < 10; d++) {
            await page.click('#dealBtn');
            const n = (await dealt(page)).length;
            sizes.add(n);
            const count = await page.textContent('#sortView .rs-count');
            if (n < 8 && !/fit this screen/.test(count)) notes.push(`${k}: ${n} cards and no note (${count})`);
            if (n === 8 && !/^8 cards · 0 placed$/.test(count)) notes.push(`${k}: 8 cards, count ${count}`);
            if (fs_) { const o = await scrolls(page); if (o > 1) over.push(`${k} deal ${d}: ${n} cards, ${o}px over`); }
            if (w === 1280) { const f = await minFont(page); if (f < 24) small.push(`${k}: ${f}px`); }
            const bad = await layout(page, '#sortView', '#stage', '.rs-card, .rs-colbtn, .rs-traybtn', fs_, '.rs-card, .rs-colbtn, .rs-traybtn');
            if (bad.length) cut.push(`${k}: ${bad[0]}`);
            const rounds = await playDeal(page);
            const all = rounds.flatMap(r => r.ids);
            if (new Set(all).size !== all.length || all.length !== 8) lost.push(`${k}: rounds used ${all.length} cards (${new Set(all).size} different)`);
            if (rounds.length > 1) {
              const last = rounds[rounds.length - 1];
              if (!new RegExp(`all ${all.length} cards: ${all.length} right$`).test(last.after)) lost.push(`${k}: the last round's count is not the whole deal (${last.after})`);
              if (rounds.slice(0, -1).some(r => !r.nextShown || r.nextOffBeforeCheck !== true)) lost.push(`${k}: Next round was not off before Check`);
              if (last.nextShown) lost.push(`${k}: Next round after the last round`);
              if (!rounds.every((r, i) => r.before.startsWith(`Round ${i + 1} of ${rounds.length} · `))) lost.push(`${k}: round numbers ${rounds.map(r => r.before.slice(0, 14)).join(' | ')}`);
            }
          }
          if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
        }
        ok([...sizes].every(n => (fs_ ? n >= 4 : n >= 6) && n <= 8), `${where}: every round has 8, 6${fs_ ? ', 5 or 4' : ''} cards (saw ${[...sizes].sort().join(', ')})`);
        if (w === 1920 && fs_) ok(sizes.size === 1 && sizes.has(8), `${where}: all eight cards fit a 1920x1080 projector (saw ${[...sizes].join(', ')})`);
        eq(notes.slice(0, 3), [], `${where}: a short round says "fit this screen", a whole deal keeps "8 cards · 0 placed"`);
        eq(over.slice(0, 3), [], `${where}: a round fits the projector with no scroll, the cards in the tray`);
        eq(small.slice(0, 3), [], `${where}: every line of every round is 24px or more`);
        eq(cut.slice(0, 3), [], `${where}: no text is cut or overlapped in a round`);
        eq(lost.slice(0, 3), [], `${where}: every card of the deal is used once across the rounds and the last count is the whole deal`);
      }
      await page.close();
    }
    // the projector at 1280x720 and 1024x768 cannot hold eight point-of-view cards at 24px; 1920x1080 can
    {
      const page = await open({ width: 1280, height: 720 });
      await page.click('#tab-pov'); await page.keyboard.press('f'); await settle(page, 200);
      let short = 0;
      for (let d = 0; d < 6; d++) { await page.click('#dealBtn'); if ((await dealt(page)).length < 8) short++; }
      ok(short === 6, `1280x720 fullscreen, point of view: all 6 deals come in rounds of fewer than 8 (${short})`);
      // Reset goes back to the first round, Deal new draws a new deal, both keep Next round honest
      await page.evaluate(PLACE_RIGHT); await page.click('#checkBtn');
      ok(await page.isVisible('#nextBtn'), 'a deal in rounds shows Next round');
      await page.click('#nextBtn');
      ok((await page.textContent('#sortView .rs-count')).startsWith('Round 2 of '), 'Next round opens round 2');
      await page.click('#resetBtn');
      ok((await page.textContent('#sortView .rs-count')).startsWith('Round 1 of '), 'Reset goes back to round 1');
      await page.close();
    }
  }

  // ---- 360px ----------------------------------------------------------------------
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of B.ORDER.concat(['print', 'bank'])) {
      await page.click('#tab-' + t);
      if (B.sort(t)) { await page.evaluate(PLACE_ALL); await page.click('#checkBtn'); }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `360px, ${t}: no sideways scroll`);
    }
    await page.close();
  }

  // ---- printing ---------------------------------------------------------------------
  {
    const page = await open();
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    const set = async (cards, mat, key) => { await page.setChecked('#pCards', cards); await page.setChecked('#pMat', mat); await page.setChecked('#pKey', key); };
    await page.click('#tab-print');
    await page.selectOption('#gradeSelect', 'all');
    for (const k of B.ORDER) {
      await page.selectOption('#sortSelect', k);
      const list = S.mix(B.rows(k), KEYS(k));
      await set(true, true, true);
      ok((await page.textContent('#printNote')).includes(list.length + ' cards'), `${k}: the note says ${list.length} cards`);
      await page.click('#printBtn');
      eq(await page.$$eval('#printArea .rs-pcard', ns => ns.map(n => n.dataset.id)), list.map(r => r.id), `${k}: the cards are every card, in mixed order`);
      eq(await texts(page, '#printArea .rs-pcard-n'), list.map((_, i) => String(i + 1)), `${k}: numbered 1 to ${list.length}`);
      eq(await texts(page, '#printArea .rs-pcard-t'), list.map(r => r.text), `${k}: as written`);
      eq(await page.$$eval('#printArea .pk-cards.pk-page', ns => ns.map(n => n.children.length)), Array.from({ length: Math.ceil(list.length / 8) }, (_, i) => Math.min(8, list.length - 8 * i)), `${k}: eight to a sheet`);
      eq(await texts(page, '#printArea .rs-band-name'), NAMES(k), `${k}: the mat has a band per column`);
      eq(await texts(page, '#printArea .rs-band-hint'), B.sort(k).columns.map(c => c.hint), `${k}: each with its hint`);
      eq(await page.$$eval('#printArea .rs-key tbody tr', ns => ns.map(n => [n.dataset.id, n.children[0].textContent, n.children[1].textContent])),
        list.map((r, i) => [r.id, String(i + 1), B.column(k, r.answer).name]), `${k}: the key has the same numbers and the answers`);
      const all = await pdf();
      await set(true, false, false); await page.click('#printBtn');
      eq(await pdf(), Math.ceil(list.length / 8), `${k}: the cards alone are ${Math.ceil(list.length / 8)} PDF pages`);
      await set(false, true, false); await page.click('#printBtn');
      eq(await pdf(), 1, `${k}: the mat alone is one PDF page`);
      await set(false, false, true); await page.click('#printBtn');
      const keyPages = await pdf();
      ok(keyPages >= 1 && keyPages <= 4, `${k}: the key is ${keyPages} page(s)`);
      eq(all, Math.ceil(list.length / 8) + 1 + keyPages, `${k}: all three are ${all} pages, the sum`);
      await set(true, true, true); await page.click('#printBtn');
      /* the printable width of Letter at 0.5in margins, so lines wrap as they do on paper */
      await page.setViewportSize({ width: 720, height: 1000 });
      await page.emulateMedia({ media: 'print' });
      eq(await page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length), 0, `${k}: nothing on paper clips`);
      const n = await page.$$eval('#printArea > .pk-page', ns => ns.length);
      const bad = [];
      for (let i = 1; i <= n; i++) {
        const b2 = await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`, '.rs-pcard, .rs-band', false, '.rs-pcard, .rs-band, td, th');
        if (b2.length) bad.push(`page ${i}: ${b2[0]}`);
      }
      eq(bad.slice(0, 3), [], `${k}: on paper every text line lies inside its card, band or cell and its page, none overlap, no card overlaps another`);
      await page.emulateMedia({ media: null });
      await page.setViewportSize({ width: 1400, height: 1000 });
    }
    eq(await page.evaluate(() => window.__printCalls), 5 * B.ORDER.length, 'each Print press printed once');
    const LAST = B.ORDER[B.ORDER.length - 1], lastPages = Math.ceil(B.rows(LAST).length / 8);
    await set(false, false, false);
    ok(await page.isDisabled('#printBtn') && await page.isDisabled('#previewBtn') && (await page.textContent('#printNote')).startsWith('Tick'), 'nothing ticked: Print and Preview are off, and it says why');
    await set(true, true, true);
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printBtn');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    eq(await pdf(), lastPages + 1 + await (async () => { await set(false, false, true); await page.click('#printBtn'); const p = await pdf(); await set(true, true, true); await page.click('#printBtn'); return p; })(), 'A4: the cards, the mat and the key');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    ok(await page.$$eval('#printArea > .pk-page', ns => ns.length) >= lastPages + 2, 'Ctrl+P builds the cards, the mat and the key');
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    const s = await getLS(page, 'rs_settings_v1');
    eq([s.tab, s.sort, s.paper, s.cards, s.mat, s.key], ['print', LAST, 'a4', true, true, true], 'the print settings are stored');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    for (const k of B.ORDER) {
      await page.click('#tab-' + k); await scan(k);
      await page.click('#sortView .rs-tray .rs-card'); await scan(k + ', a card selected');
      await page.evaluate(PLACE_ALL); await page.click('#checkBtn'); await scan(k + ', checked');
    }
    await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#tab-print'); await scan('print');
    await page.click('#tab-bank'); await scan('bank');
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-sorts: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
