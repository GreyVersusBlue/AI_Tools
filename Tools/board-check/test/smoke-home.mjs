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
// 5. "bingo" matches no tool, and the empty-state line shows.
// 6. The 087 synonyms are searchable: "spinner" finds Class Screen.
// G01 (AI-106), "Recently used" (gvb-home-recent):
// 7. Opening three tools from the page lists them newest first, and the list survives a reload.
// 8. Opening the first again moves it to the front with no duplicate.
// 9. Seven distinct tools keep the six newest.
// 10. A row in the strip is a working link (the strip's redraw does not detach it mid-click).
// 11. The strip is hidden while a search or a tag filter is on, and back after.
// 12. Clear empties it, hides the strip and removes the key.
// Screenshot: the home page at 1920 x 1080 with "jeopardy" typed in the filter, for the AI-92 record.
import { serve, launch, prepPage, settle } from '../harness.mjs';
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
  const bingo = await searchFor(page, 'bingo');
  check(bingo.length === 0, `"bingo" shows no rows (got ${JSON.stringify(bingo)})`);
  const emptyShown = await page.evaluate(() => {
    const e = document.getElementById('empty');
    return !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  });
  check(emptyShown, 'the empty-state line shows for "bingo"');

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
} finally {
  await browser.close();
  srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsmoke-home: all checks passed');
process.exit(fails ? 1 : 0);
