// smoke-cards.mjs — Wiki Race (086) printable race cards (H13 part 2, 2026-12-07).
//
//   node Tools/wiki-race/test/smoke-cards.mjs        (port 9300; npm run test:wiki-race-cards)
//
// "Teacher: print race cards" makes a Letter sheet of 12 cut-apart cards from the typed seed, difficulty and
// source. Card n is the race of the seed "<seed> #n", drawn by the page's own computeCorpusMatchup /
// computeMatchup (neither is changed), so a student types what the card says and gets that race.
//   1. no seed: the button says to type one and prints nothing.
//   2. 12 cards print for a seed (window.print called once, body.printing-cards set), each card names its
//      start, target, seed "<seed> #n (Difficulty)", a clicks box and a name line; the cards equal the
//      matchup functions run on "<seed> #n"; the same seed twice gives the same cards, another seed others;
//      the Wikipedia source gives computeMatchup's cards, with no network request.
//   3. every card is winnable through the article links: for 25 seeds x 3 difficulties (900 cards) the
//      target is 2 to 6 clicks from the start by breadth-first search over the page's CORPUS; and one card
//      is played for real by typing its seed and clicking links to the finish, whose code carries that seed.
//   4. print: with the cards up, only #cardsPrint shows, Chromium's PDF of it is exactly one Letter page,
//      every text run sits inside its card's padding box, none overlap, also with the longest titles either
//      source can draw; afterprint takes the class off, and Ctrl+P with no cards prints the page as before.
//   5. the start screen (with the new button) lays out inside its boxes at 1280x720, 1920x1080, 1024x768 and
//      does not scroll sideways at 360 px; no serious axe violation; nothing offsite, nothing stored, no errors.
// Run it with FONTCONFIG_FILE pointing at a DejaVu-only fontconfig too (CI renders with DejaVu Sans).
// This proves the sheet is built and laid out; NOT that it has been printed on paper and cut. Exits 1 on failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9300;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const axeIds = async page => (await a11yScan(page, { impact: 'serious' })).map(v => v.id + ' ' + JSON.stringify(v.nodes));

/* text runs (measured with a Range) inside each box of `sel`, and pairwise overlaps between different nodes */
const layoutProblems = (page, sel) => page.evaluate(sel => {
  const out = [], E = 0.5;
  let n = 0;
  const inner = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el), px = k => parseFloat(cs[k]) || 0;
    return { l: r.left + px('borderLeftWidth') + px('paddingLeft'), r: r.right - px('borderRightWidth') - px('paddingRight'), t: r.top + px('borderTopWidth') + px('paddingTop'), b: r.bottom - px('borderBottomWidth') - px('paddingBottom') }; };
  for (const box of document.querySelectorAll(sel)) {
    const bx = inner(box), rs = [], tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let nd, i = 0;
    while ((nd = tw.nextNode())) {
      if (!nd.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(nd);
      for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) rs.push({ i, txt: nd.textContent.slice(0, 24), l: r.left, r: r.right, t: r.top, b: r.bottom });
      i++;
    }
    n += rs.length;
    for (const q of rs) if (q.l < bx.l - E || q.r > bx.r + E || q.t < bx.t - E || q.b > bx.b + E) out.push(`"${q.txt}" outside its box`);
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
      const p = rs[a], q = rs[b]; if (p.i === q.i) continue;
      if (Math.min(p.r, q.r) - Math.max(p.l, q.l) > 1 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 1) out.push(`"${p.txt}" overlaps "${q.txt}"`);
    }
    if (box.scrollWidth > box.clientWidth + 1) out.push(`${box.id || box.className} scrolls sideways`);
  }
  return { out, n };
}, sel);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(`${BASE}/Tools/086-wiki-race.html`);
  await settle(page, 300);
  await page.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  const lsBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  const corpus = await page.evaluate(() => window.__wr.CORPUS);
  const links = {};
  for (const [t, [, text]] of Object.entries(corpus)) links[t] = [...new Set([...text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map(m => m[1]))];
  const bfs = a => { const d = new Map([[a, 0]]), prev = new Map([[a, null]]), q = [a]; for (let i = 0; i < q.length; i++) for (const n of links[q[i]]) if (!d.has(n)) { d.set(n, d.get(q[i]) + 1); prev.set(n, q[i]); q.push(n); } return { d, prev }; };
  const cardText = () => page.$$eval('#cardsPrint .race-card', cs => cs.map(c => [...c.children].map(x => x.textContent)));

  // --- 1. no seed
  ok(await page.locator('#cardsBtn').isVisible(), 'the start screen has the print race cards button');
  eq((await page.locator('#cardsBtn').innerText()).trim(), 'Teacher: print race cards', 'the button says what it does');
  await page.click('#cardsBtn');
  ok(/seed phrase first/.test(await page.locator('#startError').innerText()) && await page.locator('#startError').isVisible(), 'no seed: the page asks for one');
  eq(await page.evaluate(() => [window.__prints, document.querySelectorAll('#cardsPrint .race-card').length]), [0, 0], 'no seed: nothing built, nothing printed');

  // --- 2. twelve cards for a seed
  await page.fill('#seedInput', '  Bulldogs1 ');
  await page.selectOption('#sourceSelect', 'corpus');
  await page.selectOption('#difficultySelect', 'medium');
  await page.click('#cardsBtn');
  eq(await page.evaluate(() => [window.__prints, document.body.classList.contains('printing-cards')]), [1, true], 'print called once with body.printing-cards');
  ok(await page.locator('#startError').isHidden(), 'the error line is gone');
  const first = await cardText();
  eq(first.length, 12, '12 cards print for a seed');
  const want = await page.evaluate(() => Array.from({ length: 12 }, (_, i) => window.__wr.computeCorpusMatchup('bulldogs1 #' + (i + 1), 'medium')));
  eq(first.map(c => [c[1], c[2]]), want.map(m => ['Start:' + m.start, 'Get to:' + m.target]), 'each card is computeCorpusMatchup("bulldogs1 #n", medium)');
  eq(first.map(c => c[3]), Array.from({ length: 12 }, (_, i) => `Seed: bulldogs1 #${i + 1} (Medium)`), 'each card names its own seed and difficulty');
  ok(first.every(c => c[0] === 'Wiki Race · Offline articles' && /^ClicksName$/.test(c[4])), 'each card names the source and has a clicks box and a name line');
  eq(await page.locator('#cardsPrint .race-card .rc-box').count(), 12, 'twelve clicks boxes');
  ok(new Set(first.map(c => c[1] + c[2])).size >= 10, 'the cards are (nearly all) different races');
  await page.click('#cardsBtn');
  eq(await cardText(), first, 'the same seed twice gives the same cards');
  eq(await page.evaluate(() => document.querySelectorAll('#cardsPrint .race-card').length), 12, 'printing again replaces the sheet, still 12');
  await page.fill('#seedInput', 'eagles');
  await page.click('#cardsBtn');
  ok(JSON.stringify(await cardText()) !== JSON.stringify(first), 'another seed gives other cards');
  await page.selectOption('#difficultySelect', 'hard');
  await page.click('#cardsBtn');
  const hard = await cardText();
  const wantHard = await page.evaluate(() => Array.from({ length: 12 }, (_, i) => window.__wr.computeCorpusMatchup('eagles #' + (i + 1), 'hard')));
  eq(hard.map(c => [c[1], c[2], c[3]]), wantHard.map((m, i) => ['Start:' + m.start, 'Get to:' + m.target, `Seed: eagles #${i + 1} (Hard)`]), 'hard cards follow the difficulty');
  await page.selectOption('#sourceSelect', 'wiki');
  await page.selectOption('#difficultySelect', 'easy');
  const reqBefore = requests.length;
  await page.click('#cardsBtn');
  const wiki = await cardText();
  const wantWiki = await page.evaluate(() => Array.from({ length: 12 }, (_, i) => window.__wr.computeMatchup('eagles #' + (i + 1), 'easy')));
  eq(wiki.map(c => [c[0], c[1], c[2], c[3]]), wantWiki.map((m, i) => ['Wiki Race · Wikipedia', 'Start:' + m.start, 'Get to:' + m.target, `Seed: eagles #${i + 1} (Easy)`]), 'the Wikipedia source prints computeMatchup’s cards');
  eq(requests.slice(reqBefore), [], 'and asks Wikipedia for nothing');

  // --- 3. every card winnable through the links
  const SEEDS = ['bulldogs1', 'eagles', 'period 3', 'class53', 'room 12', 'tigers', 'a', 'zzz', 'civics', 'week 7', 'fourth', 'lions!', 'B2', 'Ms. Moore', 'test', 'hawks 4', 'owls', 'quiz', 'monday', 'review', 'x y z', '1776', 'jaguars', 'falcons', 'wolves'];
  const all = await page.evaluate(seeds => seeds.flatMap(s => ['easy', 'medium', 'hard'].flatMap(d => window.__wr.raceCards(s, d, 'corpus').map(c => [s, d, c.start, c.target]))), SEEDS);
  eq(all.length, 900, '900 cards drawn');
  const bad = all.filter(([, , a, b]) => { const n = bfs(a).d.get(b); return !(n >= 2 && n <= 6); });
  eq(bad, [], 'every one of the 900 cards is 2 to 6 clicks through the article links');
  const civ = new Set(Object.keys(corpus).filter(t => corpus[t][0] === 'Civics'));
  ok(all.some(c => civ.has(c[2])) && all.some(c => civ.has(c[3])), 'Civics articles appear on cards as starts and as targets');

  // play card 1 of "bulldogs1" medium for real
  const card = want[0];
  const { prev } = bfs(card.start);
  const way = []; for (let x = card.target; x; x = prev.get(x)) way.unshift(x);
  await page.evaluate(() => document.body.classList.remove('printing-cards'));
  await page.fill('#seedInput', 'bulldogs1 #1');
  await page.selectOption('#sourceSelect', 'corpus');
  await page.selectOption('#difficultySelect', 'medium');
  await page.click('#startBtn');
  await page.waitForSelector('#screenRace:not([hidden])');
  eq([await page.locator('#startLabel').innerText(), await page.locator('#targetLabel').innerText()], [card.start, card.target], 'typing a card’s seed starts exactly that card’s race');
  for (let i = 1; i < way.length; i++) {
    const link = page.locator(`#articleHost a[data-wr="nav"][data-title="${way[i]}"]`).first();
    await link.waitFor();
    await link.click();
    if (i < way.length - 1) await page.waitForFunction(t => document.getElementById('articleTitle').textContent === t, way[i]);
  }
  await page.waitForSelector('#screenResults:not([hidden])');
  await page.waitForFunction(() => /^WR[01]\./.test(document.getElementById('finishCode').value));
  const dec = await page.evaluate(c => window.__wr.decodeFinishCode(c), await page.inputValue('#finishCode'));
  eq([dec.src, dec.s, dec.d, dec.p], ['corpus', 'bulldogs1 #1', 'medium', way], 'the card’s race is won by clicking links, and its finish code carries the card’s seed');
  await page.click('#againBtn');
  await page.waitForSelector('#screenStart:not([hidden])');

  // --- 4. print
  await page.fill('#seedInput', 'bulldogs1');
  await page.click('#cardsBtn');
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 816, height: 1056 });
  eq(await page.evaluate(() => [...document.body.children].filter(e => e.offsetParent !== null || getComputedStyle(e).display !== 'none').map(e => e.id || e.tagName)), ['cardsPrint'], 'in print only the card sheet shows');
  let lay = await layoutProblems(page, '#cardsPrint .race-card');
  ok(lay.n >= 12 * 7, `measured ${lay.n} text runs on the sheet`);
  eq(lay.out, [], 'every card’s text sits inside its card, no overlaps');
  const pdf = await page.pdf({ format: 'Letter', preferCSSPageSize: true });
  eq((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1, 'the 12 cards print on one Letter page');
  // the longest titles either source can draw
  const longest = await page.evaluate(() => { const by = a => a.slice().sort((x, y) => y.length - x.length);
    return { c: by(Object.keys(window.__wr.CORPUS)).slice(0, 2), w: by([].concat(...Object.values(window.__wr.TOPICS))).slice(0, 2) }; });
  await page.evaluate(L => document.querySelectorAll('#cardsPrint .race-card').forEach((c, i) => { const t = c.querySelectorAll('.rc-title'); const set = i % 2 ? L.w : L.c; t[0].textContent = set[0]; t[1].textContent = set[1]; c.querySelector('.rc-seed').textContent = 'Seed: a much longer seed phrase here #12 (Medium)'; }), longest);
  lay = await layoutProblems(page, '#cardsPrint .race-card');
  eq(lay.out, [], `the longest titles (${longest.c.concat(longest.w).join(', ')}) stay inside their cards`);
  const pdf2 = await page.pdf({ format: 'Letter', preferCSSPageSize: true });
  eq((pdf2.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1, 'and still one page');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  eq(await page.evaluate(() => document.body.classList.contains('printing-cards')), false, 'afterprint takes the class off');
  eq(await page.evaluate(() => [getComputedStyle(document.getElementById('cardsPrint')).display, getComputedStyle(document.getElementById('screenStart')).display !== 'none']), ['none', true], 'Ctrl+P with no cards asked for prints the page as before');
  await page.emulateMedia({ media: 'screen' });
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('cardsPrint')).display), 'none', 'the sheet never shows on screen');

  // --- 5. the start screen
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    const r = await layoutProblems(page, '.start-card, .start-links');
    eq(r.out, [], `the start screen lays out inside its boxes at ${w}x${h}`);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `no sideways scroll at ${w}x${h}`);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'start screen does not scroll sideways at 360 px');
  eq((await layoutProblems(page, '.start-links')).out, [], 'the two teacher buttons lay out inside their row at 360 px');
  eq(await axeIds(page), [], 'no serious axe violation on the start screen');
  eq(page.__blocked, [], 'no offsite request attempted');
  eq(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), lsBefore, 'nothing stored');
  eq(page.__errs, [], 'no page errors');
} finally {
  await browser.close(); server.close();
}
console.log(`wiki-race cards: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
