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
} finally {
  await browser.close();
  srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsmoke-home: all checks passed');
process.exit(fails ? 1 : 0);
