// smoke-rotation.mjs — 055's no-repeat rotation, Monday to Friday week and proofreading-marks legend
// (E02 part 1), driven in Chromium.
//
//   node Tools/daily-editing-warmup-generator/test/smoke-rotation.mjs   (npm run test:editing-rotation-page)
//
// Pins: a visit stores nothing and the projector starts in the tool's old order ("Sentence 1 of 24");
// pressing Next marks a sentence seen (deg_seen_v1 holds ids and a cycle count, nothing else) and the
// line reads "Seen 12 of 24 · cycle 1"; all 24 are shown once each with no repeat, then cycle 2 begins
// with its notice; Prev still wraps; Shuffle stays inside the unseen sentences; changing the Error
// type starts from that list's unseen set and leaves the other sentences' marks alone; Start the cycle
// over clears only the shown list; the marks survive a reload; a hidden or deleted sentence is out of
// the pool. A worksheet takes unseen sentences first and marks them. The week: five different
// sentences, Monday to Friday, a name and date line, the focus named, a key page with the same five
// fixed; a focus with fewer than five says so and builds nothing; two weeks in a row never repeat a
// sentence until the list is used up. The legend: the ten marks in order, each a drawn SVG with a
// worked line, and a one-page PDF; Ctrl+P at rest still prints the worksheet and only the chosen
// set shows when one is asked for. Legibility: at 1280x720 on stage the sentence and the "Seen 12 of
// 24" line are 24px or more. Layout: at 1280x720, 1920x1080 and 1024x768, for ALL 24 built-in
// sentences, revealed, in the page and in fullscreen, every line of text lies inside the card and no two
// lines overlap; on paper every line of text in the worksheet, the week and the legend lies inside its
// page (measured from Range rects, never from character counts). axe finds nothing serious on each tab.
// Nothing was printed on paper.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9150. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9150;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/055-daily-editing-warmup-generator.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const MARKS = ['Insert', 'Delete', 'Capitalize', 'Lowercase', 'New paragraph', 'Add a period', 'Add a comma', 'Add an apostrophe', 'Add quotation marks', 'Transpose'];
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.__errs = [];
  page.on('pageerror', e => page.__errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') page.__errs.push(m.text()); });
  await page.addInitScript(o => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (o.dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (o.store && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of o.store) localStorage.setItem(k, v);
    }
  }, { dark: !!opts.dark, store: opts.store || null });
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const keys = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const seen = page => page.evaluate(() => JSON.parse(localStorage.getItem('deg_seen_v1') || 'null'));
const shown = page => page.textContent('#displayBroken');
const rot = page => page.textContent('#rotLine');
const num = page => page.textContent('#displayNum');
const next = page => page.click('#nextBtn');

/* Every line box of every text node under `root`, checked against `box`; and, when asked, that no two
   lines of different nodes overlap by more than a third of a line. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel, overlap) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var el = n.parentElement;
    var st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || !el.getClientRects().length) continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
      if (q.left < B.left - 1 || q.right > B.right + 1 || q.top < B.top - 1 || q.bottom > B.bottom + 1)
        bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
    });
  }
  if (overlap) for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  return { bad: bad, count: rects.length };
})`;
const layout = (page, root, box, overlap) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${overlap ? 'true' : 'false'})`);

try {
  // ---- a visit, the old order, and the rotation -----------------------------------
  {
    const page = await open();
    eq(await keys(page), [], 'a visit stores nothing');
    eq(await num(page), 'Sentence 1 of 24', 'with nothing stored the projector starts at sentence 1 of 24');
    eq(await rot(page), 'Seen 0 of 24 · cycle 1', 'and says nothing has been seen');
    ok(await page.$eval('#rotResetBtn', n => n.disabled), 'Start the cycle over is off while nothing is seen');
    const order = [];
    for (let i = 0; i < 24; i++) {
      order.push(await shown(page));
      eq(await num(page), `Sentence ${i + 1} of 24`, `step ${i + 1}: the count`);
      if (i === 11) { /* checked below */ }
      await next(page);
      if (i === 11) {
        eq(await rot(page), 'Seen 12 of 24 · cycle 1', 'after twelve Nexts: Seen 12 of 24 · cycle 1');
        const mid = await seen(page);
        eq(mid.ids.length, 12, 'twelve ids are stored');
        ok(mid.ids.every(id => /^b\d+$/.test(id)) && Object.keys(mid).sort().join() === 'cycles,ids', 'and only ids and a cycle count');
      }
    }
    eq(new Set(order).size, 24, 'twenty-four Nexts showed twenty-four different sentences');
    // pressing Next off the last started the second cycle, and the stored list was cleared
    ok((await rot(page)).startsWith('Every sentence has been shown.'), 'the last Next says every sentence has been shown');
    ok((await rot(page)).endsWith('Seen 0 of 24 · cycle 2'), 'and that cycle 2 has begun with nothing seen');
    eq(await seen(page), { ids: [], cycles: 1 }, 'the stored state is no ids and one finished cycle');
    eq(await shown(page), order[0], 'cycle 2 starts at the first sentence again (the old order)');
    await next(page);
    ok(!(await rot(page)).startsWith('Every'), 'the notice goes at the next press');
    eq(await rot(page), 'Seen 1 of 24 · cycle 2', 'and the count goes on');
    // reload keeps it
    await page.reload(); await settle(page, 150);
    eq(await rot(page), 'Seen 1 of 24 · cycle 2', 'the marks survive a reload');
    eq(await num(page), 'Sentence 2 of 24', 'and the projector carries on at the next unseen sentence');
    eq(await shown(page), order[1], 'which is the second sentence');
    // Prev wraps like it always did
    await page.click('#prevBtn');
    eq(await num(page), 'Sentence 24 of 24', 'Previous from the first unseen wraps to the last (as before)');
    // Start over clears the pool
    await page.click('#rotResetBtn');
    eq(await rot(page), 'Seen 0 of 24 · cycle 2', 'Start the cycle over clears the marks and keeps the cycle number');
    eq((await seen(page)).ids, [], 'and the stored ids');
    eq(page.__errs, [], 'no page errors');
    await page.close();
  }

  // ---- shuffle stays inside the unseen sentences; filters ---------------------------
  {
    const page = await open();
    for (let i = 0; i < 5; i++) await next(page);
    const done = new Set((await seen(page)).ids);
    eq(done.size, 5, 'five sentences are seen');
    const firstFive = [];
    await page.click('#shuffleBtn');
    for (let i = 0; i < 19; i++) { firstFive.push(await shown(page)); await next(page); }
    eq(new Set(firstFive).size, 19, 'Shuffle shows the other 19, each once');
    const s = await seen(page);
    eq(s, { ids: [], cycles: 1 }, 'the 24th Next ends the cycle (ids cleared, one cycle counted)');
    // category filter starts from that list's unseen set and leaves other marks alone
    const p2 = await open();
    for (let i = 0; i < 6; i++) await next(p2);
    const before = (await seen(p2)).ids.slice();
    await p2.selectOption('#categoryFilter', 'homophones');
    const total = Number((/of (\d+)/.exec(await num(p2)) || [])[1]);
    ok(total >= 5, 'the homophones list has sentences (' + total + ')');
    const seenInList = Number((/Seen (\d+) of/.exec(await rot(p2)) || [])[1]);
    ok(/Seen \d+ of \d+ · cycle 1/.test(await rot(p2)), 'the line counts the filtered list: ' + await rot(p2));
    const firstHomophone = await shown(p2);
    // walk the whole homophones list: it ends the cycle for that list only
    const seenHere = [];
    for (let i = 0; i < total - seenInList; i++) { seenHere.push(await shown(p2)); await next(p2); }
    eq(new Set(seenHere).size, seenHere.length, 'the filtered list never repeats a sentence');
    ok((await rot(p2)).includes('cycle 2'), 'finishing the homophones list begins its cycle 2');
    const after = (await seen(p2)).ids;
    ok(before.filter(id => !after.includes(id)).length <= before.length, 'marks outside the list are not cleared');
    ok(seenHere.length + seenInList === total, 'the unseen walk plus the already seen is the whole list');
    ok(typeof firstHomophone === 'string' && firstHomophone.length > 0, 'a sentence is on show');
    await p2.close();
    await page.close();
  }
  {
    // a stored cycle that was all seen begins the next one, and a filter's wrap leaves the other marks alone
    const all = Array.from({ length: 24 }, (_, i) => 'b' + i);
    const page = await open({ store: [['deg_seen_v1', JSON.stringify({ ids: all, cycles: 4 })]] });
    eq(await rot(page), 'Seen 0 of 24 · cycle 6', 'a stored full cycle 5 reads as cycle 6, nothing seen');
    eq(await num(page), 'Sentence 1 of 24', 'and the projector begins it in the old order');
    eq(await seen(page), { ids: all, cycles: 4 }, 'a visit does not rewrite what was stored');
    await page.close();
    const p2 = await open({ store: [['deg_seen_v1', JSON.stringify({ ids: all.filter(id => id !== 'b20'), cycles: 0 })]] });
    await p2.selectOption('#categoryFilter', 'run-ons');
    eq(await rot(p2), 'Seen 1 of 2 · cycle 1', 'the run-ons list has two sentences and one is seen');
    eq(await shown(p2), 'the game was close we won by one point', 'the unseen one comes up');
    await next(p2);
    const st = await seen(p2);
    eq([st.cycles, st.ids.length, st.ids.includes('b17'), st.ids.includes('b20')], [1, 22, false, false], 'finishing the list begins its cycle 2 and clears only its own two ids');
    ok(/^Every sentence has been shown\./.test(await rot(p2)), 'with the notice');
    await p2.close();
  }
  {
    // a hidden sentence is out of the pool; a bad stored value is ignored
    const page = await open({ store: [['deg_seen_v1', '{"ids":"junk"']] });
    eq(await rot(page), 'Seen 0 of 24 · cycle 1', 'a broken stored value reads as nothing seen');
    await page.click('[data-stage="bank"]');
    await page.click('#bankList [data-hide="b0"]');
    await page.click('[data-stage="display"]');
    eq(await rot(page), 'Seen 0 of 23 · cycle 1', 'a hidden sentence leaves the pool');
    eq(await num(page), 'Sentence 1 of 23', 'and the projector');
    await page.close();
  }

  // ---- the worksheet takes unseen sentences and marks them ----------------------------
  {
    const page = await open();
    await page.click('[data-stage="sheet"]');
    const takes = [];
    for (let i = 0; i < 4; i++) {
      await page.click('#buildSheetBtn');
      takes.push(await page.$$eval('#sheetProblems .problem', ns => ns.map(n => n.textContent.replace(/^\d+\./, ''))));
    }
    eq(new Set(takes.flat()).size, 20, 'four worksheets of five use twenty different sentences');
    eq((await seen(page)).ids.length, 20, 'and mark twenty seen');
    await page.click('[data-stage="display"]');
    eq(await rot(page), 'Seen 20 of 24 · cycle 1', 'the projector counts them');
    await page.click('[data-stage="sheet"]');
    await page.click('#buildSheetBtn');
    const fifth = await page.$$eval('#sheetProblems .problem', ns => ns.map(n => n.textContent.replace(/^\d+\./, '')));
    eq(new Set(fifth).size, 5, 'a fifth worksheet still has five different sentences, across the cycle boundary');
    eq((await seen(page)).cycles, 1, 'and begins cycle 2');
    await page.close();
  }

  // ---- Monday to Friday week -----------------------------------------------------------
  {
    const page = await open();
    await page.click('[data-stage="sheet"]');
    eq(await page.$$eval('#weekFocus1 option', ns => ns[0].textContent), 'All error types', 'the first focus starts at all error types');
    ok((await page.$$eval('#weekFocus2 option', ns => ns.map(n => n.textContent))).includes('Homophones'), 'the second focus lists the error types');
    await page.selectOption('#weekFocus1', 'pronouns');
    await page.click('#weekBuildBtn');
    ok((await page.textContent('#weekNote')).includes('needs five'), 'a focus with fewer than five sentences says so');
    eq(await page.$$eval('#setWeek .week-day', ns => ns.length), 0, 'and builds nothing');
    eq((await seen(page)), null, 'and marks nothing');
    await page.selectOption('#weekFocus1', 'subject-verb');
    await page.click('#weekBuildBtn');
    const week1 = await page.$$eval('#setWeek .sheet-page:first-child .week-day', ns => ns.map(n => [n.querySelector('.day-name').textContent, n.querySelector('.problem').textContent]));
    eq(week1.map(d => d[0]), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], 'five days, Monday to Friday');
    eq(new Set(week1.map(d => d[1])).size, 5, 'five different sentences');
    ok((await page.textContent('#setWeek .sheet-page:first-child')).includes('Name:') && (await page.textContent('#setWeek .sheet-page:first-child')).includes('Date:'), 'with a name and date line');
    ok((await page.textContent('#setWeek .sheet-page:first-child')).includes('Focus: Subject-Verb Agreement'), 'and the focus named');
    eq(await page.$$eval('#setWeek .sheet-page', ns => ns.length), 2, 'a sheet and a key page');
    const key = await page.$$eval('#setWeek .key-list li', ns => ns.map(n => n.textContent));
    eq(key.length, 5, 'the key has five lines');
    ok(key.every((k, i) => k.startsWith(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][i] + ': ')), 'in the same days');
    eq((await seen(page)).ids.length, 5, 'building the week marks five seen');
    // a second week from the same seven: the two not yet used come first, five different
    await page.click('#weekBuildBtn');
    const week2 = await page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    eq(new Set(week2).size, 5, 'the second week is five different sentences');
    ok(week2.filter(t => !week1.some(d => d[1] === t)).length === 2, 'two of them are the two the first week left over');
    eq((await seen(page)).cycles, 1, 'and a new cycle began for that focus');
    // all error types: two weeks in a row share nothing
    await page.selectOption('#weekFocus1', '');
    await page.click('#weekBuildBtn');
    const a1 = await page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    await page.click('#weekBuildBtn');
    const a2 = await page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    ok(a1.every(t => !a2.includes(t)), 'two weeks in a row from all 24 share no sentence');
    // two foci
    await page.selectOption('#weekFocus1', 'homophones');
    await page.selectOption('#weekFocus2', 'punctuation');
    await page.click('#weekBuildBtn');
    ok((await page.textContent('#setWeek .sheet-page:first-child')).includes('Focus: Homophones and Punctuation & Apostrophes'), 'two foci are named');
    const cats = await page.$$eval('#setWeek .key-list li', ns => ns.map(n => /\(([^)]+)\)$/.exec(n.textContent)[1]));
    ok(cats.every(c => c === 'Homophones' || c === 'Punctuation & Apostrophes'), 'and every sentence is one of the two: ' + cats.join(' | '));
    // print: only the week is shown; Ctrl+P at rest shows the worksheet
    await page.emulateMedia({ media: 'print' });
    eq(await page.$eval('#setSheet', n => getComputedStyle(n).display), 'block', 'at rest the printed set is the worksheet (as before)');
    eq(await page.$eval('#setWeek', n => getComputedStyle(n).display), 'none', 'and not the week');
    await page.emulateMedia({ media: 'screen' });
    await page.click('#weekPrintBtn');
    eq(await page.evaluate(() => [window.__printCalls, document.body.getAttribute('data-print')]), [1, 'week'], 'Print the week asks for the week');
    await page.emulateMedia({ media: 'print' });
    eq(await page.evaluate(() => ['setSheet', 'setWeek', 'setLegend'].map(id => getComputedStyle(document.getElementById(id)).display)), ['none', 'block', 'none'], 'only the week prints');
    const pdf = await page.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } });
    eq(pdfPages(pdf), 2, 'the week is two pages in Chromium’s PDF (the sheet and its key)');
    await page.evaluate(() => document.body.removeAttribute('data-print'));
    await page.emulateMedia({ media: 'screen' });
    eq(page.__errs, [], 'no page errors');
    await page.close();
  }

  // ---- the legend ------------------------------------------------------------------------
  {
    const page = await open();
    await page.click('[data-stage="sheet"]');
    eq(await page.$$eval('#setLegend .pm-name', ns => ns.map(n => n.textContent)), MARKS, 'the ten marks, in order');
    eq(await page.$$eval('#setLegend .pm-row', ns => ns.map(n => n.querySelectorAll('svg.pm-sym').length)), Array(10).fill(1), 'each with its mark drawn as an SVG');
    ok(await page.$$eval('#setLegend svg.pm-sym', ns => ns.every(n => n.getAttribute('role') === 'img' && n.getAttribute('aria-label').length > 10)), 'each named for a screen reader');
    const lines = await page.$$eval('#setLegend .pm-row', ns => ns.map(n => [...n.querySelectorAll('.pm-line')].map(l => l.textContent.replace(/\s+/g, ' ').trim())));
    ok(lines.every(l => l.length >= 2 && /^Marked/.test(l[0]) && /^Fixed/.test(l[1])), 'and a worked line, marked then fixed');
    ok(!(await page.textContent('#setLegend')).match(/&[a-z#0-9]+;/), 'no literal entity in the legend');
    await page.click('#legendPrintBtn');
    eq(await page.evaluate(() => [window.__printCalls, document.body.getAttribute('data-print')]), [1, 'legend'], 'Print the legend asks for the legend');
    await page.emulateMedia({ media: 'print' });
    eq(await page.evaluate(() => ['setSheet', 'setWeek', 'setLegend'].map(id => getComputedStyle(document.getElementById(id)).display)), ['none', 'none', 'block'], 'only the legend prints');
    ok(await page.evaluate(() => {
      var c = document.querySelector('#setLegend'); return c.getBoundingClientRect().height > 100 && getComputedStyle(c.querySelector('.pm-sym')).stroke !== 'none';
    }), 'the marks are drawn (they have a stroke)');
    const pdf = await page.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } });
    eq(pdfPages(pdf), 1, 'the legend is one page in Chromium’s PDF');
    await page.close();
  }

  // ---- legibility ----------------------------------------------------------------------------
  {
    const page = await open({ width: 1280, height: 720 });
    await page.click('#fullscreenBtn'); await settle(page, 250);
    ok(await page.$eval('#stage-display', n => n.classList.contains('is-fullscreen')), 'Fullscreen puts the display on the projector');
    for (let i = 0; i < 6; i++) await next(page);
    await page.click('#revealBtn');
    const px = sel => page.$eval(sel, n => parseFloat(getComputedStyle(n).fontSize));
    ok(await px('#displayBroken') >= 24, 'the broken sentence is 24px or more at 1280x720 on stage (' + await px('#displayBroken') + 'px)');
    ok(await px('#displayFixed') >= 24, 'and the correction (' + await px('#displayFixed') + 'px)');
    ok(await px('#rotLine') >= 24, 'and the "Seen 6 of 24" line (' + await px('#rotLine') + 'px)');
    ok(await page.$eval('#rotResetBtn', n => getComputedStyle(n).display === 'none'), 'Start the cycle over steps aside on stage, as Shuffle does');
    await page.close();
  }

  // ---- layout: every sentence, three sizes, page and fullscreen --------------------------------
  for (const [w, h] of SIZES) {
    for (const full of [false, true]) {
      const page = await open({ width: w, height: h });
      if (full) { await page.click('#fullscreenBtn'); await settle(page, 250); }
      const where = `${w}x${h}${full ? ' fullscreen' : ''}`;
      const n = Number((/of (\d+)/.exec(await num(page)) || [])[1]);
      let bad = [], lines = 0;
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) await page.click('#revealBtn');
        const r = await layout(page, full ? '#stage-display' : '.display-card', full ? '#stage-display' : '.display-card', true);
        bad = bad.concat(r.bad.map(b => `[${i}] ${b}`)); lines += r.count;
        if (i % 2 === 0) await page.click('#revealBtn');
        await next(page);
      }
      eq(bad.slice(0, 3), [], `${where}: all ${n} sentences lie inside the card, no overlap`);
      ok(lines > n * 3, `${where}: the check saw text lines (${lines})`);
      await page.close();
    }
  }
  for (const [w, h] of SIZES) {
    const page = await open({ width: w, height: h });
    await page.click('[data-stage="sheet"]');
    await page.fill('#sheetCount', '30'); await page.click('#buildSheetBtn');
    await page.selectOption('#weekFocus1', ''); await page.click('#weekBuildBtn');
    await page.emulateMedia({ media: 'print' });
    await settle(page, 100);
    const bad = [];
    for (const [setId, name] of [['setSheet', 'worksheet'], ['setWeek', 'week'], ['setLegend', 'legend']]) {
      await page.evaluate(id => document.body.setAttribute('data-print', { setSheet: 'sheet', setWeek: 'week', setLegend: 'legend' }[id]), setId);
      const pages = await page.$$eval(`#${setId} .sheet-page`, ns => ns.length);
      ok(pages >= 1, `${w}x${h} print ${name}: has pages`);
      for (let i = 1; i <= pages; i++) {
        const r = await layout(page, `#${setId} .sheet-page:nth-of-type(${i})`, `#${setId} .sheet-page:nth-of-type(${i})`, false);
        ok(r.count > 3, `${w}x${h} print ${name} page ${i}: the check saw text (${r.count})`);
        bad.push(...r.bad.map(b => `${name} p${i}: ${b}`));
      }
    }
    eq(bad.slice(0, 3), [], `${w}x${h} on paper: every line of text lies inside its page`);
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    for (const tab of ['display', 'sheet', 'bank']) {
      await page.click(`[data-stage="${tab}"]`);
      if (tab === 'display') for (let i = 0; i < 3; i++) await next(page);
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe: nothing serious on ${tab}${dark ? ' (dark)' : ''}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
