// smoke-home.mjs — the home page's search (AI-92, G02): what the filter box matches and what it says.
//
//   node Tools/board-check/test/smoke-home.mjs   (npm run test:home)
//
// 1. The placeholder reads "Filter by name, tag or description…".
// 2. Typing "jeopardy" (a tag) shows exactly the Review Game Board row.
// 3. A word that appears only in one tool's description (its pitch) shows that row: "spreadsheet"
//    is in Review Game Board's pitch and in no tag, so it finds that row.
// 4. A word that appears only in a joke (the aria-hidden .comment) finds nothing: "Sony" is in
//    Review Game Board's joke, and "wheel" is in Name Picker's joke, so neither finds a row.
// 5. "zzyzx" matches no tool, and the empty-state line shows. (It was "bingo" until tool 109, Bingo,
//    Word Search & Crossword Maker, arrived and rightly matched it; a made-up word cannot be taken.)
// 6. The 087 synonyms are searchable: "spinner" finds Class Screen.
// G01 (AI-106), "Recently used" (gvb-home-recent):
// 7. Opening three tools from the page lists them newest first, and the list survives a reload.
// 8. Opening the first again moves it to the front with no duplicate.
// 9. Seven distinct tools keep the six newest.
// 10. A row in the strip is a working link (the strip's redraw does not detach it mid-click).
// 11. The strip is hidden while a search or a tag filter is on, and back after.
// 12. Clear empties it, hides the strip and removes the key.
// G01 (AI-106), "New" / "Updated" badges (data-added / data-updated, the page clock pinned):
// 13. A row added today shows "New"; one added 60 days ago does not; one added 26 days ago does.
// 14. A row updated 4 days ago shows "Updated"; 20 days ago it does not; a New row never also says Updated.
// 15. The badge's words are not search text, and a pinned row's Unpin label is the name without them.
// Screenshots (AI-106): the home page at 1920 x 1080 with the strip and 091's New badge, light and dark,
// the clock pinned to 2026-12-03 (091's added date, 2026-11-13, keeps it New until 2026-12-12).
// Screenshot: the home page at 1920 x 1080 with "jeopardy" typed in the filter, for the AI-92 record.
import { serve, launch, prepPage, settle, a11yScan } from '../harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 8792;
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.error('FAIL ' + msg); } else console.log('ok   ' + msg); };

const srv = await serve(PORT);
const browser = await launch();
const base = `http://localhost:${PORT}`;
const SHOTS = path.join(process.env.HOME || '', 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-92');

// the slugs of the rows the filter currently shows
const shown = (page) => page.evaluate(() =>
  [...document.querySelectorAll('#rows .cat:not(.cat-pinned) .row')]
    .filter(r => !r.hidden)
    .map(r => r.getAttribute('data-tool')));
const searchFor = async (page, text) => {
  await page.fill('#filter', text);
  await settle(page, 250);
  return shown(page);
};

try {
  const page = await prepPage(browser, base, { width: 1920, height: 1080 });
  await page.goto(`${base}/index.html`);
  await settle(page, 800);

  // 1
  const placeholder = await page.getAttribute('#filter', 'placeholder');
  check(placeholder === 'Filter by name, tag or description…', `placeholder reads the new wording (got "${placeholder}")`);

  // 2
  const jeo = await searchFor(page, 'jeopardy');
  check(jeo.length === 1 && jeo[0] === 'review-game-board', `"jeopardy" shows exactly Review Game Board (got ${JSON.stringify(jeo)})`);

  // 3
  const sheet = await searchFor(page, 'spreadsheet');
  check(sheet.includes('review-game-board'), `"spreadsheet" (a word only in Review Game Board's description) shows that row (got ${sheet.length} rows)`);

  // 4
  const sony = await searchFor(page, 'sony');
  check(sony.length === 0, `"sony" (only in a joke) shows nothing (got ${JSON.stringify(sony)})`);
  const wheel = await searchFor(page, 'wheel');
  check(!wheel.includes('name-picker'), `"wheel" (only in Name Picker's joke) does not show Name Picker (got ${JSON.stringify(wheel)})`);

  // 5
  const none = await searchFor(page, 'zzyzx');
  check(none.length === 0, `"zzyzx" shows no rows (got ${JSON.stringify(none)})`);
  const bingo = await searchFor(page, 'bingo');
  check(bingo.includes('puzzle-maker'), `"bingo" shows 109 Puzzle Maker (got ${JSON.stringify(bingo)})`);
  await searchFor(page, 'zzyzx');
  const emptyShown = await page.evaluate(() => {
    const e = document.getElementById('empty');
    return !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  });
  check(emptyShown, 'the empty-state line shows for "zzyzx"');

  // 6
  const spin = await searchFor(page, 'spinner');
  check(spin.includes('class-screen'), `"spinner" shows Class Screen (got ${JSON.stringify(spin)})`);

  // screenshot: home page with "jeopardy" in the filter
  await searchFor(page, 'jeopardy');
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, 'home-filter-jeopardy-1920x1080.png') });
  console.log('ok   screenshot written to ' + path.join(SHOTS, 'home-filter-jeopardy-1920x1080.png'));
  await page.context().close();

  // ---------- G01 (AI-106): Recently used ----------
  {
    const rp = await prepPage(browser, base, { width: 1920, height: 1080 });
    // a tool page is not what this suite is about: answer every tool URL with a stub, so a click
    // records, navigates, and is back on the home page in a moment
    await rp.route(/\/Tools\/[^/]+\.html(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub</title><p>stub</p>' }));
    const home = async () => { await rp.goto(`${base}/index.html`); await settle(rp, 400); };
    const recentSlugs = () => rp.evaluate(() => [...document.querySelectorAll('#recentRows .row')].map(r => r.getAttribute('data-tool')));
    const stored = () => rp.evaluate(() => JSON.parse(localStorage.getItem('gvb-home-recent') || 'null'));
    const stripShown = () => rp.evaluate(() => { const c = document.getElementById('recentCat'); return !c.hidden && getComputedStyle(c).display !== 'none'; });
    const open = async (slug) => {
      await home();
      await rp.evaluate(() => document.querySelectorAll('#rows .cat:not(.cat-pinned)').forEach(c => { c.open = true; }));
      await Promise.all([
        rp.waitForURL(/\/Tools\//),
        rp.click(`#rows .cat:not(.cat-pinned) a.row[data-tool="${slug}"] .name`),
      ]);
    };
    await home();
    await rp.evaluate(() => localStorage.removeItem('gvb-home-recent'));
    await home();
    check(!(await stripShown()), 'with nothing opened yet, the Recently used strip is hidden');

    // 7
    for (const s of ['name-picker', 'review-game-board', 'class-screen']) await open(s);
    await home();
    let got = await recentSlugs();
    check(JSON.stringify(got) === JSON.stringify(['class-screen', 'review-game-board', 'name-picker']), `three opened tools list newest first (got ${JSON.stringify(got)})`);
    check(await stripShown(), 'the strip shows once a tool was opened');
    const heading = await rp.textContent('#recentCat h2');
    const countTxt = await rp.textContent('#recentCount');
    check(heading.trim() === 'Recently used' && countTxt.trim() === '3 tools', `the strip is headed "Recently used" with "3 tools" (got "${heading.trim()}", "${countTxt.trim()}")`);
    const afterPinned = await rp.evaluate(() => document.getElementById('pinnedCat').nextElementSibling === document.getElementById('recentCat'));
    check(afterPinned, 'the strip comes right after My Tools');
    await rp.reload(); await settle(rp, 400);
    got = await recentSlugs();
    check(got.length === 3 && got[0] === 'class-screen', `the list survives a reload (got ${JSON.stringify(got)})`);

    // 8
    await open('name-picker');
    await home();
    got = await recentSlugs();
    check(JSON.stringify(got) === JSON.stringify(['name-picker', 'class-screen', 'review-game-board']), `opening the first again moves it to the front, no duplicate (got ${JSON.stringify(got)})`);

    // 9
    const seven = ['name-picker', 'review-game-board', 'class-screen', 'wiki-race', 'packet-builder', 'braille-reading-trainer', 'student-data-anonymizer'];
    for (const s of seven) await open(s);
    await home();
    got = await recentSlugs();
    const want = seven.slice(1).reverse();
    check(JSON.stringify(got) === JSON.stringify(want) && (await stored()).length === 6, `seven distinct tools keep the six newest (got ${JSON.stringify(got)})`);

    // 10
    await Promise.all([rp.waitForURL(/\/Tools\//), rp.click('#recentRows a.row[data-tool="wiki-race"] .name')]);
    check(/\/Tools\/086-/.test(rp.url()), `a row in the strip opens its tool (at ${rp.url()})`);
    await home();
    got = await recentSlugs();
    check(got[0] === 'wiki-race' && got.length === 6, `opening from the strip moves that tool to the front (got ${JSON.stringify(got)})`);

    // 11
    await rp.fill('#filter', 'jeopardy'); await settle(rp, 250);
    check(!(await stripShown()), 'the strip is hidden while a search is on');
    await rp.fill('#filter', ''); await settle(rp, 250);
    check(await stripShown(), 'the strip is back when the search clears');
    await rp.evaluate(() => { document.getElementById('tagbar').open = true; });
    await rp.click('#tagChips .tagchip[data-tag="math"]'); await settle(rp, 250);
    check(!(await stripShown()), 'the strip is hidden while a tag filter is on');
    await rp.click('#tagChips .tagchip[data-tag="math"]'); await settle(rp, 250);
    check(await stripShown(), 'the strip is back when the tag filter clears');

    // 12
    await rp.click('#recentClear'); await settle(rp, 250);
    check((await recentSlugs()).length === 0 && !(await stripShown()) && (await stored()) === null, 'Clear empties the strip, hides it and removes the key');
    await rp.reload(); await settle(rp, 400);
    check(!(await stripShown()), 'after Clear and a reload the strip stays hidden');
    await rp.context().close();
  }
  // ---------- G01 (AI-106): New / Updated badges ----------
  {
    const badgeOf = (p, slug) => p.evaluate(s => {
      const b = document.querySelector(`#rows .cat:not(.cat-pinned) a.row[data-tool="${s}"] .name .badge`);
      return b ? b.textContent.trim() : '';
    }, slug);
    const at = async (iso, patch) => {
      const p = await prepPage(browser, base, { width: 1920, height: 1080 });
      await p.clock.setFixedTime(new Date(iso));
      if (patch) {
        await p.route(/\/index\.html$/, async r => {
          const res = await r.fetch();
          r.fulfill({ response: res, body: patch(await res.text()) });
        });
      }
      await p.goto(`${base}/index.html`);
      await settle(p, 400);
      return p;
    };
    // 13: 091 was added 2026-11-13, 090 on 2026-10-29, 087 on 2026-09-25 (60 days before 2026-11-24)
    let bp = await at('2026-11-13T12:00:00');
    let b = await badgeOf(bp, 'student-data-anonymizer');
    check(b === 'New (new tool)', `a row added today shows New (got "${b}")`);
    const vis = await bp.evaluate(() => document.querySelector('a.row[data-tool="student-data-anonymizer"] .badge [aria-hidden]').textContent);
    check(vis === 'New', `its visible word is "New" (got "${vis}")`);
    await bp.context().close();
    bp = await at('2026-11-24T12:00:00');
    b = await badgeOf(bp, 'class-screen');
    check(b === '', `a row added 60 days ago shows no badge (got "${b}")`);
    b = await badgeOf(bp, 'packet-builder');
    check(b.startsWith('New'), `a row added 26 days ago still shows New (got "${b}")`);
    const plain = await badgeOf(bp, 'name-picker');
    check(plain === '', `a row with no date shows no badge (got "${plain}")`);
    // 15
    await bp.fill('#filter', 'new tool'); await settle(bp, 250);
    const hits = await shown(bp);
    check(!hits.includes('student-data-anonymizer') && !hits.includes('packet-builder'), `"new tool" does not find the rows only their badge says it on (got ${JSON.stringify(hits)})`);
    await bp.fill('#filter', ''); await settle(bp, 250);
    await bp.evaluate(() => document.querySelectorAll('#rows .cat:not(.cat-pinned)').forEach(c => { c.open = true; }));
    await bp.click('#rows .cat:not(.cat-pinned) a.row[data-tool="student-data-anonymizer"] [data-pin]');
    await settle(bp, 250);
    const pinLabel = await bp.getAttribute('#pinnedRows a.row[data-tool="student-data-anonymizer"] [data-pin]', 'aria-label');
    const pinBadge = await bp.$('#pinnedRows a.row[data-tool="student-data-anonymizer"] .badge');
    check(pinLabel === 'Unpin Student Data Anonymizer from My Tools' && !!pinBadge, `the pinned copy keeps the badge and its Unpin label is the bare name (got "${pinLabel}")`);
    await bp.context().close();
    // 14: give Wiki Race an updated date, and 091 one too (it is New, so it must not also say Updated)
    const patch = h => h
      .replace('data-tool="wiki-race"', 'data-tool="wiki-race" data-updated="2026-11-20"')
      .replace('data-tool="student-data-anonymizer"', 'data-tool="student-data-anonymizer" data-updated="2026-11-20"');
    bp = await at('2026-11-24T12:00:00', patch);
    b = await badgeOf(bp, 'wiki-race');
    check(b === 'Updated (recently updated)', `a row updated 4 days ago shows Updated (got "${b}")`);
    b = await badgeOf(bp, 'student-data-anonymizer');
    check(b.startsWith('New') && (await bp.$$('#rows .cat:not(.cat-pinned) a.row[data-tool="student-data-anonymizer"] .badge')).length === 1, `a New row never also says Updated (got "${b}")`);
    await bp.context().close();
    bp = await at('2026-12-10T12:00:00', patch);
    b = await badgeOf(bp, 'wiki-race');
    check(b === '', `20 days after its update the row shows no badge (got "${b}")`);
    await bp.context().close();
  }

  // ---------- screenshots (AI-106): the strip and a New badge, light and dark ----------
  {
    const SHOTS106 = path.join(process.env.HOME || '', 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-106');
    fs.mkdirSync(SHOTS106, { recursive: true });
    for (const theme of ['light', 'dark']) {
      const sp = await prepPage(browser, base, { width: 1920, height: 1080 });
      // pinned to a date inside 091's 30 New days, so the picture is the same whenever the suite runs
      await sp.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
      await sp.addInitScript(t => {
        try {
          localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false }));
          localStorage.setItem('gvb-home-recent', JSON.stringify(['student-data-anonymizer', 'name-picker', 'class-screen', 'review-game-board']));
        } catch (e) { /* storage off */ }
      }, theme);
      await sp.goto(`${base}/index.html`);
      await settle(sp, 2500); // the page's ink entrance animations finish drawing
      const shows = await sp.evaluate(() => !document.getElementById('recentCat').hidden && !!document.querySelector('#recentRows .badge'));
      check(shows, `${theme}: the strip shows, with 091's New badge in it`);
      // the sweep's own pass sees the page with nothing opened, so the strip and the badge are scanned here
      const v = await a11yScan(sp, { include: '#rows' });
      check(v.length === 0, `${theme}: axe finds no serious or critical violation in the rows with the strip and a badge (got ${JSON.stringify(v.map(x => x.id))})`);
      await sp.evaluate(() => { document.getElementById('recentCat').scrollIntoView({ block: 'start' }); window.scrollBy(0, -140); });
      await settle(sp, 300);
      const file = path.join(SHOTS106, `home-recent-new-${theme}-1920x1080.png`);
      await sp.screenshot({ path: file });
      console.log('ok   screenshot written to ' + file);
      await sp.context().close();
    }
  }
} finally {
  await browser.close();
  srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsmoke-home: all checks passed');
process.exit(fails ? 1 : 0);
