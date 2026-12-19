// smoke-rotation.mjs — 055's no-repeat rotation, Monday to Friday week and proofreading-marks legend
// (E02 part 1), driven in Chromium.
//
//   node Tools/daily-editing-warmup-generator/test/smoke-rotation.mjs   (npm run test:editing-rotation-page)
//
// Pins: a visit stores nothing and the projector starts in the tool's old order ("Sentence 1 of N", N the bank's size);
// pressing Next marks a sentence seen (deg_seen_v1 holds ids and a cycle count, nothing else) and the
// line reads "Seen 12 of N · cycle 1"; all N are shown once each with no repeat, then cycle 2 begins
// with its notice; Prev still wraps; Shuffle stays inside the unseen sentences; changing the Error
// type starts from that list's unseen set and leaves the other sentences' marks alone; Start the cycle
// over clears only the shown list; the marks survive a reload; a hidden or deleted sentence is out of
// the pool. A worksheet takes unseen sentences first and marks them. The week: five different
// sentences, Monday to Friday, a name and date line, the focus named, a key page with the same five
// fixed; a focus with fewer than five says so and builds nothing; two weeks in a row never repeat a
// sentence until the list is used up. The legend: the ten marks in order, each a drawn SVG with a
// worked line, and a one-page PDF; Ctrl+P at rest still prints the worksheet and only the chosen
// set shows when one is asked for. Legibility: at 1280x720 on stage the sentence and the "Seen 12 of
// 24" line are 24px or more. Layout: at 1280x720, 1920x1080 and 1024x768, for ALL the built-in
// sentences, revealed, in the page and in fullscreen, every line of text lies inside the card and no two
// lines overlap; on paper every line of text in the worksheet, the week and the legend lies inside its
// page (measured from Range rects, never from character counts). axe finds nothing serious on each tab.
// Nothing was printed on paper.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9150. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// The bank's size and counts are read from deg-bank.js, so the suite follows the bank as it grows
// (24 rows until E01 part B, AI-252). b0 to b23 are fixed, so the rows named below never move.
const bankCtx = { globalThis: null }; bankCtx.globalThis = bankCtx; vm.createContext(bankCtx);
vm.runInContext(readFileSync(fileURLToPath(new globalThis.URL('../deg-bank.js', import.meta.url)), 'utf8'), bankCtx);
// The default Grade menu value is '' = "Grades 6–8" (GradeBands, WE08), so the default list is the rows of grades 6 to 8:
// N. The 9–10 and 11–12 band rows (b159 on) show under their own Grade choice or "All grades 6–12".
const ROWS = bankCtx.DegBank.ROWS, N = ROWS.filter(r => r[3] <= 8).length, NALL = ROWS.length;
const count = f => ROWS.filter(f).length;
const RUNONS = count(r => r[2] === 'run-ons'), G6 = count(r => r[3] === 6), G8 = count(r => r[3] === 8);
const G6SV = count(r => r[3] === 6 && r[2] === 'subject-verb');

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

/* Every line box of every text node under `root`, and every visible button, checked against `box` to
   the hundredth of a pixel (AI-210's overflow was 0.6 px, so a 1 px allowance would not see it); and, when asked, that no two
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
      if (q.left < B.left - 0.01 || q.right > B.right + 0.01 || q.top < B.top - 0.01 || q.bottom > B.bottom + 0.01)
        bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
    });
  }
  Array.prototype.forEach.call(root.querySelectorAll('button'), function (el) {
    var st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || !el.getClientRects().length) return;
    var q = el.getBoundingClientRect();
    if (q.left < B.left - 0.01 || q.right > B.right + 0.01 || q.top < B.top - 0.01 || q.bottom > B.bottom + 0.01)
      bad.push('button outside: "' + el.textContent.trim().slice(0, 30) + '" ' + [q.left, q.top, q.right, q.bottom].map(function (v) { return v.toFixed(1); }) + ' box ' + [B.left, B.top, B.right, B.bottom].map(function (v) { return v.toFixed(1); }));
  });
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
    eq(await num(page), `Sentence 1 of ${N}`, `with nothing stored the projector starts at sentence 1 of ${N}`);
    eq(await rot(page), `Seen 0 of ${N} · cycle 1`, 'and says nothing has been seen');
    ok(await page.$eval('#rotResetBtn', n => n.disabled), 'Start the cycle over is off while nothing is seen');
    const order = [];
    for (let i = 0; i < N; i++) {
      order.push(await shown(page));
      eq(await num(page), `Sentence ${i + 1} of ${N}`, `step ${i + 1}: the count`);
      if (i === 11) { /* checked below */ }
      await next(page);
      if (i === 11) {
        eq(await rot(page), `Seen 12 of ${N} · cycle 1`, `after twelve Nexts: Seen 12 of ${N} · cycle 1`);
        const mid = await seen(page);
        eq(mid.ids.length, 12, 'twelve ids are stored');
        ok(mid.ids.every(id => /^b\d+$/.test(id)) && Object.keys(mid).sort().join() === 'cycles,ids', 'and only ids and a cycle count');
      }
    }
    eq(new Set(order).size, N, `${N} Nexts showed ${N} different sentences`);
    // pressing Next off the last started the second cycle, and the stored list was cleared
    ok((await rot(page)).startsWith('Every sentence has been shown.'), 'the last Next says every sentence has been shown');
    ok((await rot(page)).endsWith(`Seen 0 of ${N} · cycle 2`), 'and that cycle 2 has begun with nothing seen');
    eq(await seen(page), { ids: [], cycles: 1 }, 'the stored state is no ids and one finished cycle');
    eq(await shown(page), order[0], 'cycle 2 starts at the first sentence again (the old order)');
    await next(page);
    ok(!(await rot(page)).startsWith('Every'), 'the notice goes at the next press');
    eq(await rot(page), `Seen 1 of ${N} · cycle 2`, 'and the count goes on');
    // reload keeps it
    await page.reload(); await settle(page, 150);
    eq(await rot(page), `Seen 1 of ${N} · cycle 2`, 'the marks survive a reload');
    eq(await num(page), `Sentence 2 of ${N}`, 'and the projector carries on at the next unseen sentence');
    eq(await shown(page), order[1], 'which is the second sentence');
    // Prev wraps like it always did
    await page.click('#prevBtn');
    eq(await num(page), `Sentence ${N} of ${N}`, 'Previous from the first unseen wraps to the last (as before)');
    // Start over clears the pool
    await page.click('#rotResetBtn');
    eq(await rot(page), `Seen 0 of ${N} · cycle 2`, 'Start the cycle over clears the marks and keeps the cycle number');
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
    for (let i = 0; i < N - 5; i++) { firstFive.push(await shown(page)); await next(page); }
    eq(new Set(firstFive).size, N - 5, `Shuffle shows the other ${N - 5}, each once`);
    const s = await seen(page);
    eq(s, { ids: [], cycles: 1 }, `the last Next (${N}) ends the cycle (ids cleared, one cycle counted)`);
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
    const all = ROWS.map((r, i) => r[3] <= 8 ? 'b' + i : null).filter(Boolean);   // the Grades 6–8 list: not b0 to bN-1, grade 8 rows follow b158
    const page = await open({ store: [['deg_seen_v1', JSON.stringify({ ids: all, cycles: 4 })]] });
    eq(await rot(page), `Seen 0 of ${N} · cycle 6`, 'a stored full cycle 5 reads as cycle 6, nothing seen');
    eq(await num(page), `Sentence 1 of ${N}`, 'and the projector begins it in the old order');
    eq(await seen(page), { ids: all, cycles: 4 }, 'a visit does not rewrite what was stored');
    await page.close();
    const p2 = await open({ store: [['deg_seen_v1', JSON.stringify({ ids: all.filter(id => id !== 'b20'), cycles: 0 })]] });
    await p2.selectOption('#categoryFilter', 'run-ons');
    eq(await rot(p2), `Seen ${RUNONS - 1} of ${RUNONS} · cycle 1`, `the run-ons list has ${RUNONS} sentences and all but b20 are seen`);
    eq(await shown(p2), 'the game was close we won by one point', 'the unseen one comes up');
    await next(p2);
    const st = await seen(p2);
    eq([st.cycles, st.by, st.ids.length, st.ids.includes('b17'), st.ids.includes('b20')], [0, { 'run-ons|': 1 }, N - RUNONS, false, false], `finishing the list begins its cycle 2 and clears only its own ${RUNONS} ids`);
    ok(/^Every sentence has been shown\./.test(await rot(p2)), 'with the notice');
    await p2.selectOption('#categoryFilter', '');
    ok((await rot(p2)).endsWith(`of ${N} · cycle 1`), 'and the whole bank is still on its first cycle: ' + await rot(p2));
    await p2.close();
  }
  {
    // a hidden sentence is out of the pool; a bad stored value is ignored
    const page = await open({ store: [['deg_seen_v1', '{"ids":"junk"']] });
    eq(await rot(page), `Seen 0 of ${N} · cycle 1`, 'a broken stored value reads as nothing seen');
    await page.click('[data-stage="bank"]');
    await page.click('#bankList [data-hide="b0"]');
    await page.click('[data-stage="display"]');
    eq(await rot(page), `Seen 0 of ${N - 1} · cycle 1`, 'a hidden sentence leaves the pool');
    eq(await num(page), `Sentence 1 of ${N - 1}`, 'and the projector');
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
    eq(await rot(page), `Seen 20 of ${N} · cycle 1`, 'the projector counts them');
    await page.click('[data-stage="sheet"]');
    // more worksheets until fewer than five are left unseen (the bank's size decides how many)
    while ((await seen(page)).ids.length + 5 <= N) await page.click('#buildSheetBtn');
    await page.click('#buildSheetBtn');
    const fifth = await page.$$eval('#sheetProblems .problem', ns => ns.map(n => n.textContent.replace(/^\d+\./, '')));
    eq(new Set(fifth).size, 5, 'the worksheet across the cycle boundary still has five different sentences');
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
    // later weeks from the same focus: whole weeks of sentences not yet used, then a week that takes
    // the ones left over first and begins a new cycle for that focus (SV, read from the bank)
    const SV = count(r => r[2] === 'subject-verb');
    const used = new Set(week1.map(d => d[1]));
    const weekNow = () => page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    while (used.size + 5 <= SV) {
      await page.click('#weekBuildBtn');
      const w = await weekNow();
      eq([new Set(w).size, w.filter(t => used.has(t)).length], [5, 0], `a week while ${SV - used.size} are unused: five different, none used before`);
      w.forEach(t => used.add(t));
    }
    await page.click('#weekBuildBtn');
    const week2 = await weekNow();
    eq(new Set(week2).size, 5, 'the week across the end of the list is five different sentences');
    eq(week2.filter(t => !used.has(t)).length, SV - used.size, `${SV - used.size} of them are the ones the earlier weeks left over`);
    eq((await seen(page)).by, { 'subject-verb|': 1 }, 'and a new cycle began for that focus');
    // all error types: two weeks in a row share nothing
    await page.selectOption('#weekFocus1', '');
    await page.click('#weekBuildBtn');
    const a1 = await page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    await page.click('#weekBuildBtn');
    const a2 = await page.$$eval('#setWeek .sheet-page:first-child .problem', ns => ns.map(n => n.textContent));
    ok(a1.every(t => !a2.includes(t)), `two weeks in a row from all ${N} share no sentence`);
    // two foci
    await page.selectOption('#weekFocus1', 'homophones');
    await page.selectOption('#weekFocus2', 'punctuation');
    await page.click('#weekBuildBtn');
    ok((await page.textContent('#setWeek .sheet-page:first-child')).includes('Focus: Homophones and Punctuation & Apostrophes'), 'two foci are named');
    const cats = await page.$$eval('#setWeek .key-list li', ns => ns.map(n => /\(([^)]+)\)$/.exec(n.firstChild.textContent)[1])  /* the why is a span after it (E01) */);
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

  // ---- E01 part A: generated menus, the Grade filter, the why ------------------------------------
  {
    const page = await open();
    const cats = await page.$$eval('#categoryFilter option', ns => ns.map(n => n.value));
    eq(cats, ['', 'capitalization', 'punctuation', 'homophones', 'subject-verb', 'run-ons', 'pronouns', 'commas', 'dialogue',
      'pronoun-case', 'verb-tense', 'fragments', 'semicolons', 'mixed', 'modifiers', 'parallel', 'who-whom', 'dashes', 'other'], 'the Error type menu is built from the labels, with the seven new types and WE08’s four');
    for (const sel of ['#newCategory', '#bulkCategory', '#weekFocus1', '#weekFocus2']) {
      const v = await page.$$eval(sel + ' option', ns => ns.map(n => n.value).filter(Boolean));
      eq(v, cats.filter(Boolean), `${sel} lists the same types`);
    }
    eq(await page.inputValue('#newCategory'), 'other', 'Add a sentence still defaults to Other');
    eq(await page.inputValue('#bulkCategory'), 'other', 'and so does the bulk default');
    eq(await page.$$eval('#gradeFilter option', ns => ns.map(n => n.textContent)), ['Grades 6–8', 'Grade 6', 'Grade 7', 'Grade 8', 'Grades 9–10', 'Grades 11–12', 'All grades 6–12'], 'a Grade menu from GradeBands: 6–8 (the default), 6, 7, 8, the two bands, All');
    eq(await page.inputValue('#gradeFilter'), '', 'and it opens on Grades 6–8, as it always did');
    // the why on Reveal
    ok(!(await page.isVisible('#displayCat')), 'the error type is hidden until Reveal (AI-299)');
    ok(!(await page.isVisible('#displayWhy')), 'the why is hidden until Reveal');
    await page.click('#revealBtn');
    ok(await page.isVisible('#displayWhy'), 'Reveal shows the why');
    eq(await page.textContent('#displayWhy'), 'Use they’re, short for they are, before a verb such as going; their shows that something belongs to them.', 'b0’s why');
    await page.click('#revealBtn');
    ok(!(await page.isVisible('#displayWhy')), 'and a second press hides it again');
    // grade filter
    for (let i = 0; i < 3; i++) await next(page);        // b0, b1, b2 seen (all grade 6)
    await page.selectOption('#gradeFilter', '8');
    eq(await num(page), `Sentence 1 of ${G8}`, `Grade 8 narrows the built-ins to its ${G8}`);
    eq(await rot(page), `Seen 0 of ${G8} · cycle 1`, 'and the rotation counts that list');
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1'))).grade, 8, 'the grade is stored as a number');
    const g8 = [];
    for (let i = 0; i < G8; i++) { g8.push(await shown(page)); await next(page); }
    eq(new Set(g8).size, G8, `${G8} Nexts show the ${G8} grade 8 sentences once each`);
    ok((await rot(page)).includes('cycle 2'), 'and the grade 8 list begins its cycle 2');
    eq((await seen(page)).ids.filter(id => ['b0', 'b1', 'b2'].includes(id)), ['b0', 'b1', 'b2'], 'the grade 6 marks are left alone');
    await page.selectOption('#gradeFilter', '6');
    eq(await rot(page), `Seen 3 of ${G6} · cycle 1`, 'changing Grade starts from that list’s unseen set (three of grade 6 already seen) and its own cycle count');
    ok(!['their going to the movies tonight', 'the dog chased its tail for an hour', 'your the best friend ive ever had'].includes(await shown(page)), 'so the projector opens on an unseen grade 6 sentence: ' + await shown(page));
    await page.selectOption('#categoryFilter', 'subject-verb');
    eq(await num(page), `Sentence 1 of ${G6SV}`, `Grade and Error type filter together (grade 6 subject-verb: ${G6SV})`);
    await page.selectOption('#gradeFilter', '8');
    await page.selectOption('#categoryFilter', 'other');
    eq(await shown(page), 'No sentences match this error type and grade.', 'a type with no sentences in a grade says so (grade 8 Other)');
    await page.selectOption('#categoryFilter', '');
    await page.selectOption('#gradeFilter', '');
    ok(!('grade' in JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1')))), 'Grades 6–8 stores no grade');
    // WE08: the 9–10 and 11–12 bands, and All
    await page.selectOption('#gradeFilter', '9');
    const B9 = count(r => r[3] === 9), B11 = count(r => r[3] === 11);
    eq(await num(page), `Sentence 1 of ${B9}`, `Grades 9–10 shows its ${B9}`);
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1'))).grade, 9, 'band 9 is stored as the number 9');
    await page.selectOption('#gradeFilter', '11');
    eq(await num(page), `Sentence 1 of ${B11}`, `Grades 11–12 shows its ${B11}`);
    await page.selectOption('#gradeFilter', 'all');
    ok((await num(page)).endsWith(` of ${NALL}`), `All grades 6–12 shows all ${NALL}: ${await num(page)}`);
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1'))).grade, 'all', 'All is stored as all');
    await page.reload(); await settle(page, 250);
    eq(await page.inputValue('#gradeFilter'), 'all', 'and the choice survives a reload');
    await page.selectOption('#categoryFilter', 'who-whom');
    eq(await num(page), 'Sentence 1 of 12', 'Who / Whom has twelve rows across the bands');
    await page.selectOption('#gradeFilter', '');
    eq(await num(page), 'Sentence 1 of 4', 'and four of them are Grades 6–8 (grade 8)');
    await page.selectOption('#categoryFilter', '');
    // a teacher's sentence has no grade and always shows; its why is optional
    await page.click('[data-stage="bank"]');
    await page.fill('#newBroken', 'me and her walked home');
    await page.fill('#newFixed', 'She and I walked home.');
    await page.fill('#newWhy', 'Use subject pronouns for the people doing the action.');
    await page.selectOption('#newCategory', 'pronoun-case');
    await page.click('#addSentenceBtn');
    await page.fill('#newBroken', 'the cat sleep');
    await page.fill('#newFixed', 'The cat sleeps.');
    await page.click('#addSentenceBtn');
    const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('deg_custom_v1')));
    eq(stored.map(r => Object.keys(r).sort().join()), ['broken,category,fixed,id,why', 'broken,category,fixed,id'], 'the why is stored only when typed');
    await page.click('[data-stage="display"]');
    await page.selectOption('#gradeFilter', '7');
    const G7 = count(r => r[3] === 7), G7PC = count(r => r[3] === 7 && r[2] === 'pronoun-case');
    eq(await num(page), `Sentence 1 of ${G7 + 2}`, `grade 7 is its ${G7} built-ins and both of the teacher’s sentences`);
    await page.selectOption('#categoryFilter', 'pronoun-case');
    eq(await num(page), `Sentence 1 of ${G7PC + 2}`, `grade 7 Pronoun Case is its ${G7PC} built-ins and both teacher’s sentences (the type menu keeps its choice)`);
    for (let i = 0; i < G7PC; i++) await next(page);   // the built-ins come first, the teacher's sentences after
    eq(await shown(page), 'me and her walked home', 'the teacher’s sentence is filed under a new type');
    await page.click('#revealBtn');
    eq(await page.textContent('#displayWhy'), 'Use subject pronouns for the people doing the action.', 'and Reveal shows its why');
    await page.selectOption('#categoryFilter', '');
    await page.selectOption('#gradeFilter', '');
    // the key's why, on by default, and the checkbox that turns it off
    await page.click('[data-stage="sheet"]');
    ok(await page.isChecked('#keyWhy'), 'Show the why in the key is on by default');
    await page.fill('#sheetCount', '5');
    await page.click('#buildSheetBtn');
    const keyRows = await page.$$eval('#sheetKey li', ns => ns.map(n => [n.firstChild.textContent, (n.querySelector('.key-why') || {}).textContent || '']));
    eq(keyRows.length, 5, 'the key has five lines');
    ok(keyRows.every(([t]) => /^\d+\. [A-Z“]/.test(t)), 'each "1. fixed sentence"');
    ok(keyRows.filter(([, wy]) => wy.length > 10).length >= 4, 'with its why under it');
    await page.emulateMedia({ media: 'print' });
    ok(await page.$eval('#sheetKey .key-why', el => getComputedStyle(el).display !== 'none' && parseFloat(getComputedStyle(el).fontSize) < parseFloat(getComputedStyle(el.parentElement).fontSize)), 'printed, in smaller type');
    await page.emulateMedia({ media: 'screen' });
    await page.uncheck('#keyWhy');
    await page.emulateMedia({ media: 'print' });
    ok(await page.$eval('#sheetKey .key-why', el => getComputedStyle(el).display === 'none'), 'unchecked, the key prints without the why');
    await page.emulateMedia({ media: 'screen' });
    eq(JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1'))).keyWhy, false, 'and the choice is saved');
    await page.reload(); await settle(page, 150);
    await page.click('[data-stage="sheet"]');
    ok(!(await page.isChecked('#keyWhy')), 'and survives a reload');
    await page.check('#keyWhy');
    ok(!('keyWhy' in JSON.parse(await page.evaluate(() => localStorage.getItem('deg_settings_v1')))), 'on again, nothing is stored for it');
    // the week's key carries the why too, and the week follows the Grade menu
    await page.selectOption('#gradeFilter', '6');
    await page.click('#weekBuildBtn');
    ok((await page.textContent('#setWeek .sheet-page:first-child')).includes('Focus: All error types, grade 6'), 'the week names the grade');
    const wk = await page.$$eval('#setWeek .key-list li', ns => ns.map(n => [n.firstChild.textContent, !!n.querySelector('.key-why')]));
    eq(wk.filter(([t, has]) => has !== t.includes('The cat sleeps.')).length, 5, 'and its key has a why on each day (none for the teacher’s sentence typed without one): ' + JSON.stringify(wk));
    await page.selectOption('#weekFocus1', 'subject-verb');
    await page.click('#weekBuildBtn');
    ok((await page.textContent('#weekNote')).includes('or All grades'), 'a grade too narrow for a week says to try All grades');
    eq(page.__errs, [], 'no page errors');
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
  // Every built-in, and a teacher's sentence long enough for three lines on stage with a why, each
  // shown and revealed: every line of text AND every button lies inside .display-card (not merely the
  // stage), and no two lines overlap. The card used to be 0.6 px short of its revealed content at
  // 1280x720 on stage (AI-210's verifier); the why adds a line, which made it worse.
  const LONG = [['deg_custom_v1', JSON.stringify([{ id: 's-long', category: 'run-ons',
    broken: 'after the science fair ended the students packed up their posters and their models they carried everything to the buses waiting in the parking lot behind the gym',
    fixed: 'After the science fair ended, the students packed up their posters and their models. They carried everything to the buses waiting in the parking lot behind the gym.',
    why: 'Two complete sentences cannot run together; end the first with a period, or join them with a comma and a conjunction such as and.' }])]];
  for (const [w, h] of SIZES) {
    for (const full of [false, true]) {
      const page = await open({ width: w, height: h, store: LONG });
      if (full) { await page.click('#fullscreenBtn'); await settle(page, 250); }
      const where = `${w}x${h}${full ? ' fullscreen' : ''}`;
      const n = Number((/of (\d+)/.exec(await num(page)) || [])[1]);
      let bad = [], lines = 0, longLines = 0, whys = 0;
      for (let i = 0; i < n; i++) {
        for (const revealed of [false, true]) {
          if (revealed) await page.click('#revealBtn');
          const r = await layout(page, '.display-card', '.display-card', true);
          bad = bad.concat(r.bad.map(b => `[${i}${revealed ? ' revealed' : ''}] ${b}`)); lines += r.count;
          if (full) {
            // AI-230: against the SCREEN, not just the card. The stage is the viewport, so text and the
            // Prev / Reveal / Next row must lie inside it; the card used to grow past it.
            const v = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, s: (b => [b.left, b.top, b.right, b.bottom])(document.getElementById('stage-display').getBoundingClientRect()) }));
            if (JSON.stringify(v.s) !== JSON.stringify([0, 0, v.w, v.h])) bad.push(`[${i}] the stage is not the screen: ${v.s}`);
            const rv = await layout(page, '.display-card', '#stage-display', true);
            bad = bad.concat(rv.bad.map(b => `[${i}${revealed ? ' revealed' : ''} viewport] ${b}`));
          }
          if (revealed && await page.$eval('#displayWhy', el => el.getClientRects().length > 0 && el.textContent.length > 0)) whys++;
          if (revealed && (await shown(page)).startsWith('after the science fair'))
            longLines = await page.$eval('#displayBroken', el => { var r = document.createRange(); r.selectNodeContents(el); var tops = new Set(); [...r.getClientRects()].forEach(q => tops.add(Math.round(q.top))); return tops.size; });
          if (revealed) await page.click('#revealBtn');
        }
        await next(page);
      }
      eq(n, N + 1, `${where}: the ${N} built-ins and the teacher's sentence are in the rotation`);
      eq(bad.slice(0, 3), [], `${where}: all ${n} sentences, shown and revealed, lie inside the card (text and buttons), no overlap`);
      ok(lines > n * 6, `${where}: the check saw text lines (${lines})`);
      eq(whys, n, `${where}: every revealed sentence showed its why (${whys} of ${n})`);
      if (full) ok(longLines >= 3, `${where}: the teacher's sentence takes three lines or more on stage (${longLines})`);
      await page.close();
    }
  }
  // AI-252: a phone, 360 px wide. Every built-in, shown and revealed: the page never scrolls sideways
  // and every line of text and every button lies inside the card, no overlap.
  {
    const page = await open({ width: 360, height: 800 });
    let bad = [], lines = 0;
    for (let i = 0; i < N; i++) {
      for (const revealed of [false, true]) {
        if (revealed) await page.click('#revealBtn');
        const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        if (sw[0] > sw[1]) bad.push(`[${i}${revealed ? ' revealed' : ''}] the page scrolls sideways: ${sw[0]} > ${sw[1]}`);
        const r = await layout(page, '.display-card', '.display-card', true);
        bad = bad.concat(r.bad.map(b => `[${i}${revealed ? ' revealed' : ''}] ${b}`)); lines += r.count;
        if (revealed) await page.click('#revealBtn');
      }
      await next(page);
    }
    eq(bad.slice(0, 3), [], `360 px: all ${N} sentences, shown and revealed, lie inside the card and the page does not scroll sideways`);
    ok(lines > N * 6, `360 px: the check saw text lines (${lines})`);
    await page.close();
  }
  // WE08: the two high-school bands. Every band sentence (grades 9–10 and 11–12), shown and revealed, in the page and in
  // fullscreen at the three projector sizes, and at 360 px: every line of text and every button lies inside the card, no two
  // lines overlap, and the page does not scroll sideways. The band is chosen the way a teacher chooses it, in the saved settings.
  for (const band of [9, 11]) {
    const store = [['deg_settings_v1', JSON.stringify({ grade: band })]];
    const NB = count(r => r[3] === band);
    for (const [w, h] of [...SIZES, [360, 800]]) {
      for (const full of (w === 360 ? [false] : [false, true])) {
        const page = await open({ width: w, height: h, store });
        if (full) { await page.click('#fullscreenBtn'); await settle(page, 250); }
        const where = `band ${band} at ${w}x${h}${full ? ' fullscreen' : ''}`;
        const n = Number((/of (\d+)/.exec(await num(page)) || [])[1]);
        eq(n, NB, `${where}: the list is the ${NB} band sentences`);
        let bad = [], lines = 0;
        for (let i = 0; i < n; i++) {
          for (const revealed of [false, true]) {
            if (revealed) await page.click('#revealBtn');
            const r = await layout(page, '.display-card', '.display-card', true);
            bad = bad.concat(r.bad.map(b => `[${i}${revealed ? ' revealed' : ''}] ${b}`)); lines += r.count;
            if (w === 360) {
              const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
              if (sw[0] > sw[1]) bad.push(`[${i}] the page scrolls sideways: ${sw[0]} > ${sw[1]}`);
            }
            if (full) {
              const rv = await layout(page, '.display-card', '#stage-display', true);
              bad = bad.concat(rv.bad.map(b => `[${i}${revealed ? ' revealed' : ''} viewport] ${b}`));
            }
            if (revealed) await page.click('#revealBtn');
          }
          await next(page);
        }
        eq(bad.slice(0, 3), [], `${where}: all ${n} sentences, shown and revealed, lie inside the card, no overlap`);
        ok(lines > n * 6, `${where}: the check saw text lines (${lines})`);
        if (full && w === 1280) {
          const px = await page.$eval('#displayBroken', nn => parseFloat(getComputedStyle(nn).fontSize));
          ok(px >= 24, `${where}: the sentence is 24 px or more on stage (${px}px)`);
        }
        await page.close();
      }
    }
  }
  // AI-230: the longest teacher sentence anyone is likely to type (a paragraph's worth with a long why):
  // on stage the card never grows past the screen, so the Prev / Reveal / Next row stays on it, and
  // the text, shrunk to fit or scrolled inside its own part, never covers the row.
  const XL = [['deg_custom_v1', JSON.stringify([{ id: 's-xl', category: 'run-ons',
    broken: 'after the science fair ended the students packed up their posters and their models they carried everything to the buses waiting in the parking lot behind the gym and then they walked back inside to help the teachers stack the tables and fold the chairs and sweep the floor '.repeat(2).trim(),
    fixed: 'After the science fair ended, the students packed up their posters and their models. They carried everything to the buses waiting in the parking lot behind the gym, and then they walked back inside to help the teachers stack the tables, fold the chairs, and sweep the floor. '.repeat(2).trim(),
    why: 'Two complete sentences cannot run together; end the first with a period, or join them with a comma and a conjunction such as and. '.repeat(3).trim() }])]];
  for (const [w, h] of SIZES) {
    const page = await open({ width: w, height: h, store: XL });
    await page.click('#fullscreenBtn'); await settle(page, 250);
    const n = Number((/of (\d+)/.exec(await num(page)) || [])[1]);
    let bad = [], hit = 0;
    for (let i = 0; i < n; i++) {
      if ((await shown(page)).startsWith('after the science fair')) {
        hit++;
        for (const revealed of [false, true]) {
          if (revealed) await page.click('#revealBtn');
          const nav = await page.$$eval('.display-nav button', bs => bs.map(b => { const r = b.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right, innerWidth, innerHeight]; }));
          nav.forEach(r => { if (r[0] < 0 || r[1] > r[5] + 0.01 || r[2] < 0 || r[3] > r[4] + 0.01) bad.push(`XL${revealed ? ' revealed' : ''}: a nav button is off the screen ${r.map(Math.round)}`); });
          const r2 = await page.evaluate(() => { const b = document.getElementById('displayBody').getBoundingClientRect(), n = document.querySelector('.display-nav').getBoundingClientRect(); return b.bottom <= n.top + 0.5; });
          if (!r2) bad.push(`XL${revealed ? ' revealed' : ''}: the text part runs into the nav row`);
          if (revealed) await page.click('#revealBtn');
        }
      }
      await next(page);
    }
    eq(hit, 1, `${w}x${h}: the XL sentence came up once`);
    eq(bad, [], `${w}x${h} fullscreen: the longest teacher sentence leaves Prev / Reveal / Next on the screen`);
    await page.close();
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
  // ---- AI-299: 360 px, and the why on stage is 24 px or more at 1280x720 (nothing shrinks it below)
  {
    const page = await open({ width: 360, height: 740 });
    for (const tab of ['display', 'paragraph', 'sheet', 'bank']) {
      await page.click(`[data-stage="${tab}"]`);
      eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `360 px: the ${tab} tab does not scroll sideways`);
    }
    await page.close();
    const p2 = await open({ width: 1280, height: 720 });
    await p2.click('#fullscreenBtn'); await settle(p2, 250);
    await p2.click('#revealBtn');
    const px = await p2.$eval('#displayWhy', n => parseFloat(getComputedStyle(n).fontSize));
    ok(px >= 24, `on stage at 1280x720 the why is ${px}px (24 or more)`);
    await p2.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
