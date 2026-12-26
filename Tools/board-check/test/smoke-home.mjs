// smoke-home.mjs — the home page's search (AI-92, G02): what the filter box matches and what it says.
//
//   node Tools/board-check/test/smoke-home.mjs   (npm run test:home)
//
// 1. The placeholder reads "What do you need?".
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
// The drawer (2026-12-23) and G03's "I need to…" (gvb-home-view, gvb-home-cats):
// 16. A first visit opens on Start here. Each category has a tab with its count and a colour of its own; a tab
//     opens that shelf alone and is remembered; the old page's record of open sections is read, not lost.
//     A tile's description shows on hover, on focus, in every search, and always with Show descriptions on.
// 17. I need to… shows the eight task cards in place of the shelves, stored as 'tasks', and survives a reload.
// 18. Every task link's href and name are its row's (read from index-rows.json), 4-6 links a card.
// 19. Typing in #filter or picking a tag shows matches from every shelf; clearing brings back what was open.
// 20. The tabs work from the keyboard; axe finds nothing on any shelf in either theme.
// WF01 (2026-12-13): the categories hold the registry's tools.
// 21. The page's category counts are Science 27, English / Language Arts 22, Social Studies 20, Scheduling 10, Assessment 7;
//     139 and 145 are in their registry's blocks, and 090 is under scheduling-subs.
// 22. At 360 px the page does not scroll sideways (scrollWidth <= clientWidth); under DejaVu in CI too.
// Screenshots (AI-186): the task view, light and dark, at 1920 x 1080, 1280 x 720 and 375 x 812.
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
  check(placeholder === 'What do you need?', `placeholder reads What do you need? (got "${placeholder}")`);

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
    const home = async () => {
      await rp.goto(`${base}/index.html`); await settle(rp, 300);
      await rp.click('.tab[data-shelf="start"]'); await settle(rp, 100);
    };
    const recentSlugs = () => rp.evaluate(() => [...document.querySelectorAll('#recentRows .row')].map(r => r.getAttribute('data-tool')));
    const stored = () => rp.evaluate(() => JSON.parse(localStorage.getItem('gvb-home-recent') || 'null'));
    const stripShown = () => rp.evaluate(() => { const c = document.getElementById('recentCat'); return !c.hidden && getComputedStyle(c).display !== 'none'; });
    const open = async (slug) => {
      await home();
      const cat = await rp.evaluate(s => document.querySelector(`#rows .cat:not(.cat-pinned) a.row[data-tool="${s}"]`).closest('.cat').dataset.cat, slug);
      await rp.click(`.tab[data-shelf="${cat}"]`);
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
    await bp.click('.tab[data-shelf="' + await bp.evaluate(() => document.querySelector('#rows .cat:not(.cat-pinned) a.row[data-tool="student-data-anonymizer"]').closest('.cat').dataset.cat) + '"]');
    await bp.hover('#rows .cat:not(.cat-pinned) a.row[data-tool="student-data-anonymizer"]');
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

  // ---------- G03 part 2 (AI-186): By subject / I need to… ----------
  {
    const data = JSON.parse(fs.readFileSync(new URL('../index-rows.json', import.meta.url), 'utf8'));
    const rowsData = data.categories ? data.categories.flatMap(c => c.rows || []) : (data.rows || []);
    const bySlug = new Map();
    (function walk(o) {
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (o && typeof o === 'object') {
        if (typeof o.tool === 'string' && typeof o.href === 'string' && typeof o.name === 'string') bySlug.set(o.tool, o);
        Object.values(o).forEach(walk);
      }
    })(rowsData.length ? rowsData : data);
    const vp = await prepPage(browser, base, { width: 1280, height: 720 });
    const go = async () => { await vp.goto(`${base}/index.html`); await settle(vp, 400); };
    const state = () => vp.evaluate(() => {
      const vis = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
      const on = [...document.querySelectorAll('.tab[aria-pressed="true"]')].map(b => b.dataset.shelf);
      return {
        tasks: vis(document.getElementById('tasks')),
        cards: [...document.querySelectorAll('#tasks article')].filter(vis).length,
        rows: vis(document.getElementById('rows')),
        shelves: [...document.querySelectorAll('#rows .cat[data-cat]:not(.cat-pinned)')].filter(vis).map(c => c.dataset.cat),
        start: vis(document.getElementById('startCat')) && vis(document.getElementById('popularCat')),
        app: document.getElementById('app').dataset.shelf, on: on.join(),
        view: localStorage.getItem('gvb-home-view'), cats: localStorage.getItem('gvb-home-cats'),
      };
    });
    const is = (s, w) => Object.entries(w).every(([k, v]) => JSON.stringify(s[k]) === JSON.stringify(v));
    await go();
    let s = await state();
    // 16
    check(is(s, { tasks: false, rows: true, start: true, shelves: [], app: 'start', on: 'start', view: null, cats: null }), `a first visit opens on Start here, with nothing stored (got ${JSON.stringify(s)})`);
    const tabs = await vp.evaluate(() => [...document.querySelectorAll('#shelves .tab')].map(b => [b.dataset.shelf, b.querySelector('span').textContent, (b.querySelector('small') || {}).textContent || '']));
    const wantTabs = [['start', 'Start here', '']].concat(data.categories.map(c => [c.key, c.title.replace(/&amp;/g, '&'), String(c.rows.length)]));
    check(JSON.stringify(tabs) === JSON.stringify(wantTabs), `a tab for Start here and for each category, with its count (got ${JSON.stringify(tabs)})`);
    const colours = await vp.evaluate(() => [...document.querySelectorAll('.tab')].map(b => [b.dataset.shelf, getComputedStyle(b).getPropertyValue('--s').trim()]));
    check(colours.every(c => /^#[0-9a-f]{6}$/i.test(c[1])) && new Set(colours.map(c => c[1])).size === colours.length, `every shelf has a colour of its own (got ${JSON.stringify(colours)})`);
    for (const c of data.categories) {
      await vp.click(`.tab[data-shelf="${c.key}"]`);
      s = await state();
      check(is(s, { tasks: false, start: false, shelves: [c.key], app: c.key, on: c.key, cats: JSON.stringify({ [c.key]: true }) }), `the ${c.key} tab opens that shelf alone and stores it (got ${JSON.stringify(s)})`);
    }
    await vp.click('.tab[data-shelf="science"]'); await go();
    s = await state();
    check(is(s, { shelves: ['science'], on: 'science' }), `a reload comes back to the open shelf (got ${JSON.stringify(s)})`);
    // an old visit's record of several open sections is not one shelf
    await vp.evaluate(() => localStorage.setItem('gvb-home-cats', JSON.stringify({ 'classroom-mgmt': true, math: true, ela: false, recent: true })));
    await go(); s = await state();
    check(is(s, { start: true, on: 'start' }), `the old page's record with two sections open reads as Start here (got ${JSON.stringify(s)})`);
    await vp.evaluate(() => localStorage.setItem('gvb-home-cats', JSON.stringify({ 'classroom-mgmt': false, math: true, recent: true })));
    await go(); s = await state();
    check(is(s, { shelves: ['math'], on: 'math' }), `and with one open, as that shelf (got ${JSON.stringify(s)})`);
    // descriptions: hover and focus on the tiles, always with the switch on, always in a search
    const desc = () => vp.evaluate(() => { const a = document.querySelector('#rows .cat[data-cat="math"] .row .about'); const cs = getComputedStyle(a); return cs.clipPath === 'none' && cs.opacity === '1'; });
    check(!(await desc()), 'a tile keeps its description to itself');
    await vp.focus('#describe'); await vp.keyboard.press('Tab'); await settle(vp, 100);
    check(await desc(), 'keyboard focus on a tile shows its description');
    await vp.click('#describe'); await vp.evaluate(() => document.activeElement.blur());
    check(await desc() && await vp.textContent('#describe') === 'Hide descriptions', 'Show descriptions shows them all');
    await go(); check(await desc(), 'and survives a reload');
    await vp.click('#describe'); s = await state();
    check(!(await desc()) && s.cats === '{"math":true}', `Hide descriptions puts the tiles back (got ${s.cats})`);
    // 17
    await vp.click('#viewTasks'); await settle(vp, 200);
    s = await state();
    check(is(s, { tasks: true, cards: 8, rows: false, app: 'tasks', on: 'tasks', view: '"tasks"' }), `I need to… shows eight cards in place of the shelves and is stored (got ${JSON.stringify(s)})`);
    await go();
    s = await state();
    check(is(s, { tasks: true, cards: 8, rows: false }), `a reload keeps the task view (got ${JSON.stringify(s)})`);
    // 18
    const links = await vp.evaluate(() => [...document.querySelectorAll('#tasks article')].map(a => ({
      id: a.getAttribute('data-task'),
      h2: a.querySelector('h3').textContent,
      links: [...a.querySelectorAll('li a')].map(l => ({ href: l.getAttribute('href'), name: l.textContent, why: (l.parentNode.querySelector('span') || {}).textContent || '' })),
    })));
    check(links.length === data.tasks.length, `one card per task in the data (got ${links.length} of ${data.tasks.length})`);
    // the rows' names are written HTML-escaped in the data (&amp;, &rarr;); the page decodes them
    const decoded = new Map(Object.entries(await vp.evaluate(o => {
      const out = {}, t = document.createElement('textarea');
      for (const [k, v] of Object.entries(o)) { t.innerHTML = v; out[k] = t.value; }
      return out;
    }, Object.fromEntries([...bySlug].map(([k, r]) => [k, r.name])))));
    let linkFails = 0, total = 0;
    data.tasks.forEach((t, i) => {
      const card = links[i] || { links: [] };
      if (card.id !== t.id || card.h2 !== t.title) { linkFails++; console.error(`     card ${i}: ${card.id}/${card.h2} is not ${t.id}/${t.title}`); }
      if (t.tools.length < 4 || t.tools.length > 6 || card.links.length !== t.tools.length) { linkFails++; console.error(`     ${t.id}: ${card.links.length} links for ${t.tools.length} tools`); }
      t.tools.forEach((tool, j) => {
        total++;
        const row = bySlug.get(tool.tool), l = card.links[j];
        if (!row || !l || l.href !== row.href || l.name !== decoded.get(tool.tool) || l.why !== tool.why) {
          linkFails++; console.error(`     ${t.id} ${tool.tool}: got ${JSON.stringify(l)}, row ${row ? row.href + ' / ' + row.name : 'missing'}`);
        }
      });
    });
    const pageHrefs = await vp.evaluate(() => new Set([...document.querySelectorAll('#rows .cat:not(.cat-pinned) a.row')].map(r => r.getAttribute('href'))).size);
    check(linkFails === 0 && total >= 28, `all ${total} task links carry their row's href, name and why (${linkFails} wrong; ${pageHrefs} row hrefs on the page)`);
    const allOnPage = await vp.evaluate(() => {
      const hrefs = new Set([...document.querySelectorAll('#rows .cat:not(.cat-pinned) a.row')].map(r => r.getAttribute('href')));
      return [...document.querySelectorAll('#tasks a')].filter(a => !hrefs.has(a.getAttribute('href'))).map(a => a.getAttribute('href'));
    });
    check(allOnPage.length === 0, `every task link's href is a row's href on the page (not: ${JSON.stringify(allOnPage)})`);
    // 19
    await vp.fill('#filter', 'jeopardy'); await settle(vp, 250);
    s = await state();
    const hits = await shown(vp);
    check(is(s, { tasks: false, rows: true, app: 'search', on: '', view: '"tasks"' }) && JSON.stringify(hits) === '["review-game-board"]', `typing shows the matches, whatever is open, and stores nothing (got ${JSON.stringify(s)}, ${JSON.stringify(hits)})`);
    check(await vp.evaluate(() => getComputedStyle(document.querySelector('#rows .cat:not(.cat-pinned) .row[data-tool="review-game-board"] .about')).clipPath) === 'none', 'a match shows its description');
    await vp.fill('#filter', ''); await settle(vp, 250);
    s = await state();
    check(is(s, { tasks: true, cards: 8, rows: false }), `clearing the filter brings the cards back (got ${JSON.stringify(s)})`);
    await vp.click('.tab[data-shelf="math"]'); await settle(vp, 200);
    s = await state();
    check(is(s, { tasks: false, shelves: ['math'], view: '"subject"' }), `a subject tab leaves the cards and is stored (got ${JSON.stringify(s)})`);
    await vp.click('#tagbar summary'); await settle(vp, 150);
    await vp.click('#tagChips .tagchip[data-tag="science"]'); await settle(vp, 200);
    const tagged = (await shown(vp)).length;
    s = await state();
    check(tagged > 0 && s.app === 'search', `a tag shows its tools from every shelf (${tagged}; got ${JSON.stringify(s)})`);
    await vp.click('#viewTasks'); await settle(vp, 200);
    s = await state();
    const after = await vp.evaluate(() => [...document.querySelectorAll('#tagChips .tagchip[aria-pressed="true"]')].length);
    check(s.tasks && s.cards === 8 && after === 0, `a tab with a tag picked clears the tag (got ${JSON.stringify(s)}, ${after} chips on)`);
    await vp.fill('#filter', 'curve'); await settle(vp, 100);
    check(await vp.evaluate(() => document.body.classList.contains('curved') && !document.getElementById('gagline').hidden), 'the curve still gets applied');
    await vp.fill('#filter', '');
    // 20
    await vp.focus('.tab[data-shelf="ela"]'); await vp.keyboard.press('Enter'); await settle(vp, 200);
    s = await state();
    check(is(s, { shelves: ['ela'] }), 'Enter on a tab opens its shelf');
    await vp.focus('#viewTasks'); await vp.keyboard.press('Space'); await settle(vp, 200);
    s = await state();
    check(s.tasks, 'Space on I need to… opens the cards');
    await vp.context().close();

    const SHOTS186 = path.join(process.env.HOME || '', 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-186');
    fs.mkdirSync(SHOTS186, { recursive: true });
    for (const theme of ['light', 'dark']) {
      for (const [w, h] of [[1920, 1080], [1280, 720], [375, 812]]) {
        const sp = await prepPage(browser, base, { width: w, height: h });
        await sp.addInitScript(t => {
          try {
            localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false }));
            localStorage.setItem('gvb-home-view', JSON.stringify('tasks'));
          } catch (e) { /* storage off */ }
        }, theme);
        await sp.goto(`${base}/index.html`);
        await settle(sp, 2500);
        if (w === 1280) {
          const v = await a11yScan(sp);
          check(v.length === 0, `${theme}: axe finds no serious or critical violation on the task view (got ${JSON.stringify(v.map(x => x.id))})`);
          const minor = (await a11yScan(sp, { impact: 'minor' })).map(x => x.id).filter(id => ['heading-order', 'link-name', 'button-name', 'page-has-heading-one', 'empty-heading'].includes(id));
          check(minor.length === 0, `${theme}: no heading-order, link-name or button-name finding at any impact (got ${JSON.stringify(minor)})`);
        }
        await settle(sp, 300);
        const file = path.join(SHOTS186, `home-tasks-${theme}-${w}x${h}.png`);
        await sp.screenshot({ path: file });
        console.log('ok   screenshot written to ' + file);
        await sp.context().close();
      }
    }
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
  // ---------- every shelf, in both themes: axe on the whole page (the shelf colours are backgrounds for text) ----------
  for (const theme of ['light', 'dark']) {
    const ap = await prepPage(browser, base, { width: 1280, height: 800 });
    await ap.addInitScript(t => { try { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false })); localStorage.setItem('gvb-home-pins', '["name-picker"]'); } catch (e) { /* storage off */ } }, theme);
    await ap.goto(`${base}/index.html`); await settle(ap, 500);
    const keys = await ap.evaluate(() => [...document.querySelectorAll('.tab')].map(b => b.dataset.shelf));
    const found = [];
    for (const k of keys) {
      await ap.click(`.tab[data-shelf="${k}"]`); await settle(ap, 300);
      for (const v of await a11yScan(ap)) found.push(k + ':' + v.id);
    }
    await ap.click('.tab[data-shelf="science"]'); await ap.click('#describe'); await settle(ap, 300);
    for (const v of await a11yScan(ap)) found.push('descriptions:' + v.id);
    await ap.fill('#filter', 'printable'); await settle(ap, 300);
    for (const v of await a11yScan(ap)) found.push('search:' + v.id);
    check(found.length === 0, `${theme}: axe finds nothing serious on any of ${keys.length} shelves, the descriptions or a search (got ${JSON.stringify(found)})`);
    await ap.context().close();
  }
  // WF01
  {
    const cp = await prepPage(browser, base, { width: 1280, height: 720 });
    await cp.goto(`${base}/index.html`);
    await settle(cp, 300);
    const cc = await cp.evaluate(() => Object.fromEntries([...document.querySelectorAll('#rows .cat[data-cat]:not(.cat-pinned)')].map(d => [d.dataset.cat, [+d.querySelector('.cat-count').textContent.match(/\d+/)[0], [...d.querySelectorAll('a.row')].map(a => a.dataset.tool)]])));
    const n = k => cc[k] && cc[k][0];
    check(n('science') === 27 && n('ela') === 26 && n('social-studies') === 23 && n('scheduling-subs') === 10 && n('assessment-grading') === 7, 'category counts are 27 / 26 / 23 / 10 / 7 (163 and 164 are the 22nd and 23rd social studies rows): ' + ['science', 'ela', 'social-studies', 'scheduling-subs', 'assessment-grading'].map(n).join(' / '));
    check(cc.science[1].includes('states-of-matter') && cc['social-studies'][1].includes('supply-and-demand') && cc['scheduling-subs'][1].includes('packet-builder') && !cc.ela[1].includes('states-of-matter'), '139, 145 and 090 are in their registry blocks');
    await cp.context().close();
    const np = await prepPage(browser, base, { width: 360, height: 800 });
    await np.goto(`${base}/index.html`);
    await settle(np, 300);
    const w = [0, 0];
    for (const k of await np.evaluate(() => [...document.querySelectorAll('.tab')].map(b => b.dataset.shelf))) {
      await np.click(`.tab[data-shelf="${k}"]`); await settle(np, 60);
      const v = await np.evaluate(() => [Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), document.documentElement.clientWidth]);
      if (v[0] - v[1] >= w[0] - w[1]) { w[0] = v[0]; w[1] = v[1]; }
    }
    check(w[0] <= w[1], `360 px: the home page does not scroll sideways (${w[0]} <= ${w[1]})`);
    await np.context().close();
  }
} finally {
  await browser.close();
  srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsmoke-home: all checks passed');
process.exit(fails ? 1 : 0);
