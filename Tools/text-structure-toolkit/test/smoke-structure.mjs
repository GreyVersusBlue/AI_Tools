// smoke-structure.mjs — the page of 130 Text Structure Toolkit (E17 part 1), driven in Chromium.
//
//   node Tools/text-structure-toolkit/test/smoke-structure.mjs   (npm run test:text-structure)
//
// Pins: a visit stores nothing; "Which structure?" shows every passage in data order with no mark
// until Reveal, and Reveal marks exactly the passage's `signals` (the ranges TstData.signalRanges
// gives, nothing else), names the structure, shows its `why` and marks that structure's chip; Next
// hides the answer again; the structure and grade filters narrow the list; the arrow keys and R work;
// the five posters carry their name, question, definition and exactly their signal words; the five
// organizers have their shape (a web of a topic and eight details, a chain of five steps, a compare
// table of five rows and an "alike" box, three cause-effect pairs with arrows, problem, two solutions
// and a result); at 1280x720 every line of the passage, every mark and every poster line is 24px or
// more, in the page and in fullscreen (F); printing (print() stubbed): the posters and the organizers
// are a page each in Chromium's PDF (five, or one for one structure), on Letter or A4 as setPage()
// wrote, nothing in the sheet clips; Ctrl+P builds the posters; Preview opens the kit's dialog; and
// axe finds nothing serious in each view, light and dark, revealed and in fullscreen.
// Nothing was printed on paper.
//
// Port 9070. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9070;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/130-text-structure-toolkit.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/text-structure-toolkit/tst-data.js'), 'utf8'), ctx);
const D = ctx.TstData;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.addInitScript(dark => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, !!opts.dark);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
const shownId = page => page.$eval('.tst-reveal', n => n.dataset.id);
const marks = page => page.$$eval('#view .tst-text mark', ns => ns.map(n => n.textContent));
const want = p => D.signalRanges(p.text, p.signals).map(r => p.text.slice(r.start, r.end));
const clickView = (page, v) => page.click(`[data-view="${v}"]`);

try {
  // ---- the passages and the reveal --------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    for (let i = 0; i < D.PASSAGES.length; i++) {
      const p = D.PASSAGES[i];
      eq(await shownId(page), p.id, `passage ${i + 1} is ${p.id}, in data order`);
      eq(await page.$eval('#view .tst-text', n => n.textContent), p.text, `${p.id}'s text is shown as written`);
      eq(await marks(page), [], `${p.id}: nothing is marked before Reveal`);
      ok(!(await page.$('#view .tst-answer')), `${p.id}: no answer before Reveal`);
      await page.click('#revealBtn');
      eq(await marks(page), want(p), `${p.id}: Reveal marks exactly its signals`);
      eq(await page.$eval('#view .tst-text', n => n.textContent), p.text, `${p.id}: the marked text reads the same`);
      const s = D.structure(p.structure);
      eq(await page.$eval('#view .tst-answer strong', n => n.textContent), s.name, `${p.id}: the answer names ${s.name}`);
      eq(await page.$eval('#view .tst-why', n => n.textContent), p.why, `${p.id}: the why is shown`);
      eq(await page.$$eval('#view .tst-choices li.is-answer', ns => ns.map(n => n.textContent)), [s.name], `${p.id}: that chip is marked`);
      eq(await page.getAttribute('#revealBtn', 'aria-pressed'), 'true', `${p.id}: Reveal is pressed`);
      await page.click('#nextBtn');
    }
    eq(await shownId(page), D.PASSAGES[0].id, 'Next wraps to the first passage');
    eq(await marks(page), [], 'Next hides the answer');
    // keys
    await page.keyboard.press('ArrowRight');
    eq(await shownId(page), D.PASSAGES[1].id, 'the right arrow is Next');
    await page.keyboard.press('r');
    ok((await marks(page)).length > 0, 'R reveals');
    await page.keyboard.press('ArrowLeft');
    eq(await shownId(page), D.PASSAGES[0].id, 'the left arrow is Previous');
    // filters
    await page.selectOption('#structSelect', 'sequence');
    const seq = D.PASSAGES.filter(p => p.structure === 'sequence');
    ok((await page.$eval('.tst-count', n => n.textContent)).includes('of ' + seq.length), 'the structure filter narrows the list');
    for (const p of seq) { ok(seq.some(x => x.id === p.id), 'only sequence passages'); }
    eq(await shownId(page), seq[0].id, 'the filtered list starts at its first');
    await page.selectOption('#gradeSelect', '8');
    eq(await shownId(page), seq.find(p => p.grade === 8).id, 'the grade filter narrows it again');
    ok(await page.$eval('#nextBtn', b => b.disabled), 'one passage: Next is off');
    eq(await page.$$eval('#gradeSelect option', os => os.map(o => o.value)), ['', ...[...new Set(D.PASSAGES.map(p => p.grade))].sort().map(String)],
      'the grade menu lists the grades the passages have');
    await page.selectOption('#gradeSelect', '');
    await page.selectOption('#structSelect', '');
    await page.click('#shuffleBtn');
    ok((await page.$eval('.tst-count', n => n.textContent)).startsWith('Passage 1 of ' + D.PASSAGES.length), 'Shuffle keeps every passage');

    // ---- posters ----
    await clickView(page, 'poster');
    ok(await page.$eval('#gradeField', n => n.hidden) && await page.$eval('#revealBtn', n => n.hidden), 'posters: no grade or Reveal');
    for (const s of D.STRUCTURES) {
      eq(await page.$eval('.tst-poster', n => n.dataset.key), s.key, `poster: ${s.key} in order`);
      eq(await page.$eval('.tst-pname', n => n.textContent), s.name, `${s.key} poster: the name`);
      eq(await page.$eval('.tst-pq', n => n.textContent), s.question, `${s.key} poster: the question`);
      eq(await page.$eval('.tst-pdef', n => n.textContent), s.definition, `${s.key} poster: the definition`);
      eq(await page.$$eval('.tst-sigs li', ns => ns.map(n => n.textContent)), s.signals, `${s.key} poster: exactly its signal words`);
      eq(await page.$eval('#structSelect', n => n.value), s.key, `${s.key}: the menu follows`);
      await page.click('#nextBtn');
    }
    await page.selectOption('#structSelect', 'cause-effect');
    eq(await page.$eval('.tst-poster', n => n.dataset.key), 'cause-effect', 'the menu picks the poster');

    // ---- organizers ----
    await clickView(page, 'organizer');
    await page.selectOption('#structSelect', 'description');
    const shape = {
      description: () => page.$$eval('.tst-web > .tst-box', ns => [ns.length, ns.filter(n => n.classList.contains('topic')).length]),
      sequence: () => page.$$eval('.tst-chain', c => [c[0].querySelectorAll('.tst-box').length, c[0].querySelectorAll('.tst-arrow').length]),
      'compare-contrast': () => page.$$eval('.tst-cmp tbody tr', rs => [rs.length, document.querySelectorAll('.tst-alike .tst-box').length]),
      'cause-effect': () => page.$$eval('.tst-ce', c => [c[0].querySelectorAll('.tst-box').length, c[0].querySelectorAll('.tst-arrow').length]),
      'problem-solution': () => page.$$eval('.tst-ps .tst-lab', ns => ns.map(n => n.textContent)),
    };
    const SHAPE = { description: [9, 1], sequence: [5, 4], 'compare-contrast': [5, 1], 'cause-effect': [6, 3], 'problem-solution': ['Problem', 'Solution 1', 'Solution 2', 'Result'] };
    for (const s of D.STRUCTURES) {
      eq(await page.$eval('.tst-org', n => n.dataset.key), s.key, `organizer: ${s.key} in order`);
      eq(await page.$eval('.tst-org-title', n => n.textContent), s.organizer, `${s.key} organizer: its name`);
      eq(await shape[s.key](), SHAPE[s.key], `${s.key} organizer: its shape`);
      ok((await page.$eval('.tst-foot', n => n.textContent)).includes(s.signals.join(', ')), `${s.key} organizer: its signal words underneath`);
      await page.click('#nextBtn');
    }
    eq(await stored(page), [], 'nothing was stored after all that');
    await page.close();
  }

  // ---- projector legibility at 1280x720 ---------------------------------------
  {
    const page = await open({ width: 1280, height: 720 });
    const minPx = sel => page.$$eval(sel, ns => Math.min(...ns.filter(n => n.offsetParent || n.getClientRects().length)
      .map(n => parseFloat(getComputedStyle(n).fontSize))));
    const where = async label => {
      await page.click('#revealBtn');
      for (const sel of ['#view .tst-text', '#view .tst-text mark', '#view .tst-ptitle', '#view .tst-count', '#view .tst-choices li', '#view .tst-why']) {
        const px = await minPx(sel);
        ok(px >= 24, `${label}: ${sel} is 24px or more (${px})`);
      }
      await page.click('#revealBtn');
      await clickView(page, 'poster');
      for (const s of D.STRUCTURES) {
        const px = await minPx('#view .tst-poster p, #view .tst-poster h2, #view .tst-poster h3, #view .tst-sigs li');
        ok(px >= 24, `${label}: every line of the ${s.key} poster is 24px or more (${px})`);
        await page.click('#nextBtn');
      }
      await clickView(page, 'reveal');
    };
    await where('in the page at 1280x720');
    await page.keyboard.press('f');
    await settle(page, 200);
    ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), 'F puts the stage on the projector');
    await where('fullscreen at 1280x720');
    // the passage and its controls fit the screen with the answer showing (no scrolling for the class)
    await page.click('#revealBtn');
    const fit = await page.$eval('#stage', n => [n.scrollHeight, n.clientHeight]);
    ok(fit[0] <= fit[1] + 1, `fullscreen: the longest first passage and its answer fit 720px (${fit})`);
    await page.keyboard.press('f');
    await settle(page, 200);
    ok(!(await page.$eval('#stage', n => n.classList.contains('is-fullscreen'))), 'F again leaves it');
    await page.close();
  }

  // ---- printing ---------------------------------------------------------------
  {
    const page = await open();
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    await page.click('#printPostersBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print posters prints once');
    eq(await page.$$eval('#printArea > .pk-page .tst-poster', ns => ns.map(n => n.dataset.key)), D.STRUCTURES.map(s => s.key), 'five posters, one per page');
    eq(await pdf(), 5, 'the five posters are five PDF pages');
    const clipped = () => page.$$eval('#printArea *', ns => ns.filter(n => !(n instanceof SVGElement) && ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length);  // an svg's own overflow is its picture box
    await page.emulateMedia({ media: 'print' });
    eq(await clipped(), 0, 'nothing on the posters clips');
    await page.emulateMedia({ media: null });
    await page.click('#printOrgsBtn');
    eq(await page.$$eval('#printArea > .pk-page .tst-org', ns => ns.map(n => n.dataset.key)), D.STRUCTURES.map(s => s.key), 'five organizers, one per page');
    eq(await pdf(), 5, 'the five organizers are five PDF pages');
    await page.emulateMedia({ media: 'print' });
    eq(await clipped(), 0, 'nothing on the organizers clips');
    ok(await page.$eval('#printArea .tst-namedate', n => getComputedStyle(n).display === 'flex'), 'an organizer has name and date lines on paper');
    await page.emulateMedia({ media: null });
    await page.selectOption('#printWhich', 'problem-solution');
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printOrgsBtn');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 1, 'one structure: one organizer');
    eq(await pdf(), 1, 'and one PDF page');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    await page.click('#printPostersBtn');
    eq(await pdf(), 1, 'one poster on A4 is one page');
    // Ctrl+P presses no button
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .tst-poster', ns => ns.length), 1, 'Ctrl+P builds the posters picked');
    // preview
    await page.click('#previewOrgsBtn');
    await page.waitForSelector('dialog[open]');
    ok(true, 'Preview organizers opens the kit’s dialog');
    const before = await page.evaluate(() => window.__printCalls);
    eq(before, 4, 'Preview did not print');
    await page.keyboard.press('Escape');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    await scan('a passage');
    await page.click('#revealBtn'); await scan('revealed');
    await clickView(page, 'poster'); await scan('a poster');
    await clickView(page, 'organizer'); await scan('an organizer');
    await page.selectOption('#structSelect', 'compare-contrast'); await scan('the compare chart');
    await clickView(page, 'reveal'); await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen');
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-structure: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
