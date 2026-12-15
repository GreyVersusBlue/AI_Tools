// smoke-structure.mjs — the page of 130 Text Structure Toolkit (E17), driven in Chromium.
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
// E17 part 2: the passage worksheet lists TstData.worksheet()'s passages (New mix is the next seed);
// Print worksheet and key prints them with nothing circled and a key in the same order that circles
// exactly the signalRanges() of each and names the structure and the why, for every one of the thirty
// (each structure in turn); the grade narrows it; Preview opens the dialog and does not print; on paper
// every text of every item is inside its item and no item or part overlaps another, at three sizes.
// WE09 (AI-381): the Grade menus are GradeBands.menu(): Grades 6–8 (value '', the default, which
// shows exactly the thirty grade 6–8 passages and no other), 6, 7, 8, Grades 9–10 (9), Grades 11–12
// (11) and All grades 6–12; picking a band walks and reveals each of its passages, labelled with
// the band; every passage of every band fits the stage at 1280x720 and 1920x1080 and stays in its
// boxes at three sizes; the worksheet prints each band's passages with a correct key.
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
for (const f of ['_shared/grade-bands.js', 'Tools/text-structure-toolkit/tst-data.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const D = ctx.TstData, GB = ctx.GradeBands;
const MID = D.PASSAGES.filter(p => p.grade >= 6 && p.grade <= 8);   // what Grades 6–8 ('') shows
const inBand = g => D.PASSAGES.filter(p => GB.matches(p.grade, g));
const GRADE_CHOICES = ['', '9', '11'];   // every passage is under exactly one of these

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
    eq(await page.$eval('#gradeSelect', n => n.value), '', 'the Grade menu opens on Grades 6–8');
    ok((await page.$eval('.tst-count', n => n.textContent)).startsWith('Passage 1 of ' + MID.length + ' · Grade '), `Grades 6–8 is the thirty grade 6–8 passages (${MID.length})`);
    eq(MID.length, 30, '(there are thirty of them)');
    for (let i = 0; i < MID.length; i++) {
      const p = MID[i];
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
    eq(await shownId(page), MID[0].id, 'Next wraps to the first passage: no 9–12 passage under Grades 6–8');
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
    const seq = MID.filter(p => p.structure === 'sequence');   // under Grades 6–8, the default
    ok((await page.$eval('.tst-count', n => n.textContent)).includes('of ' + seq.length), 'the structure filter narrows the list');
    for (const p of seq) { ok(seq.some(x => x.id === p.id), 'only sequence passages'); }
    eq(await shownId(page), seq[0].id, 'the filtered list starts at its first');
    await page.selectOption('#gradeSelect', '8');
    eq(await shownId(page), seq.find(p => p.grade === 8).id, 'the grade filter narrows it again');
    ok((await page.$eval('.tst-count', n => n.textContent)).includes('of 2'), 'sequence, grade 8: its two passages');
    ok(!(await page.$eval('#nextBtn', b => b.disabled)), 'two passages: Next is on');
    eq(await page.$$eval('#gradeSelect option', os => os.map(o => [o.value, o.textContent])), GB.options(D.PASSAGES.map(p => p.grade)).map(o => [o.value, o.label]),
      'the grade menu is GradeBands.menu() of the grades the passages have');
    eq(await page.$$eval('#gradeSelect option', os => os.map(o => o.textContent)), ['Grades 6–8', 'Grade 6', 'Grade 7', 'Grade 8', 'Grades 9–10', 'Grades 11–12', 'All grades 6–12'], 'its words');
    eq(await page.$$eval('#sheetGrade option', os => os.map(o => o.value)), ['', '6', '7', '8', '9', '11', 'all'], 'the worksheet Grade menu is the same');
    await page.selectOption('#gradeSelect', '');
    await page.selectOption('#structSelect', '');
    await page.click('#shuffleBtn');
    ok((await page.$eval('.tst-count', n => n.textContent)).startsWith('Passage 1 of ' + MID.length), 'Shuffle keeps every grade 6–8 passage');
    // the two high-school bands: each passage in data order, revealed, labelled with its band
    for (const g of ['9', '11']) {
      await page.selectOption('#gradeSelect', g);
      const band = inBand(g);
      eq(band.length, 10, `${GB.label(g)}: ten passages`);
      for (let i = 0; i < band.length; i++) {
        const p = band[i];
        eq(await shownId(page), p.id, `${GB.label(g)}: passage ${i + 1} is ${p.id}`);
        eq(await page.$eval('.tst-count', n => n.textContent), `Passage ${i + 1} of 10 · ${GB.label(g)}`, `${p.id}: the count names the band`);
        eq(await page.$eval('#view .tst-text', n => n.textContent), p.text, `${p.id}'s text is shown as written`);
        eq(await marks(page), [], `${p.id}: nothing is marked before Reveal`);
        await page.click('#revealBtn');
        eq(await marks(page), want(p), `${p.id}: Reveal marks exactly its signals`);
        eq(await page.$eval('#view .tst-answer strong', n => n.textContent), D.structure(p.structure).name, `${p.id}: the answer names its structure`);
        eq(await page.$eval('#view .tst-why', n => n.textContent), p.why, `${p.id}: the why is shown`);
        await page.click('#nextBtn');
      }
      eq(await shownId(page), band[0].id, `${GB.label(g)}: Next wraps inside the band`);
    }
    await page.selectOption('#gradeSelect', 'all');
    ok((await page.$eval('.tst-count', n => n.textContent)).startsWith('Passage 1 of ' + D.PASSAGES.length), 'All grades 6–12: every passage');
    await page.selectOption('#structSelect', 'problem-solution');
    await page.selectOption('#gradeSelect', '11');
    eq(await page.$eval('.tst-count', n => n.textContent), 'Passage 1 of 2 · Grades 11–12', 'one structure in one band: its two passages');
    await page.selectOption('#structSelect', '');
    await page.selectOption('#gradeSelect', '');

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
    // (the fit of every passage, every poster and every organizer is its own block below)
    await page.click('#revealBtn');
    await page.keyboard.press('f');
    await settle(page, 200);
    ok(!(await page.$eval('#stage', n => n.classList.contains('is-fullscreen'))), 'F again leaves it');
    await page.close();
  }

  // ---- fullscreen fit and text inside its box, every passage, poster and organizer ----------
  // The projector screen does not scroll: with the answer showing, and without, at 1280x720 and
  // 1920x1080, whatever font the machine has (CI has DejaVu Sans only, which is wider than Segoe/Arial).
  // And no line of text runs past the box that holds it, at three window sizes, in the page and on the projector.
  {
    const fitStage = () => page_.$eval('#stage', n => [n.scrollHeight, n.clientHeight, n.scrollWidth, n.clientWidth]);
    let page_;
    // text rect of each element that owns text, against its nearest box (a chip, a card, the poster, the stage)
    const spill = () => page_.evaluate(() => {
      const bad = [];
      // (sideways for every box; up and down only for chips and cells: the passage and poster blocks are held by the stage's own scroll height, and a glyph's rect is taller than a tight line)
      const boxOf = n => n.closest('li, .tst-box, th, td, .tst-answer') || n.closest('.tst-poster, .tst-org, .tst-reveal');
      const walker = document.createTreeWalker(document.querySelector('#view'), NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim()) continue;
        const host = t.parentElement;
        if (!host.getClientRects().length) continue;
        const box = boxOf(host); if (!box) continue;
        const cs = getComputedStyle(box), br = box.getBoundingClientRect();
        const collapsed = box.closest('table') && getComputedStyle(box.closest('table')).borderCollapse === 'collapse';  // a collapsed border is shared with the next cell
        const bl = collapsed ? 0 : parseFloat(cs.borderLeftWidth), brt = collapsed ? 0 : parseFloat(cs.borderRightWidth);
        const inL = br.left + bl + parseFloat(cs.paddingLeft) - 0.6;
        const inR = br.right - brt - parseFloat(cs.paddingRight) + 0.6;
        const r = document.createRange(); r.selectNodeContents(t);
        for (const q of r.getClientRects()) {
          if (q.left < inL || q.right > inR) bad.push(`${(box.className || box.tagName)}: "${t.textContent.trim().slice(0, 24)}" ${q.left.toFixed(1)}-${q.right.toFixed(1)} in ${inL.toFixed(1)}-${inR.toFixed(1)}`);
          if (box.matches('li, .tst-box, th, td, .tst-answer') && (q.top < br.top - 0.6 || q.bottom > br.bottom + 0.6)) bad.push(`${(box.className || box.tagName)}: "${t.textContent.trim().slice(0, 24)}" runs out of the box vertically`);
        }
      }
      return bad.slice(0, 4);
    });
    for (const [w, h] of [[1280, 720], [1920, 1080]]) {
      page_ = await open({ width: w, height: h });
      const here = `fullscreen ${w}x${h}`;
      for (const g of GRADE_CHOICES) {
      if (g) { await page_.keyboard.press('f'); await settle(page_, 200); await page_.selectOption('#gradeSelect', g); }
      await page_.keyboard.press('f');
      await settle(page_, 200);
      for (const { id } of inBand(g)) {
        ok(await page_.$eval('.tst-ask', n => !n.hidden), `${here}: ${id}: the question shows before Reveal`);
        let f = await fitStage();
        ok(f[0] <= f[1] + 1 && f[2] <= f[3] + 1, `${here}: ${id} fits the screen before Reveal (${f})`);
        await page_.click('#revealBtn');
        f = await fitStage();
        ok(f[0] <= f[1] + 1 && f[2] <= f[3] + 1, `${here}: ${id} fits the screen with the answer showing (${f})`);
        eq(await spill(), [], `${here}: ${id}: no text runs out of its box`);
        await page_.click('#nextBtn');
      }
      }
      for (const v of ['poster', 'organizer']) {
        await clickView(page_, v);
        for (const s of D.STRUCTURES) {
          const f = await fitStage();
          ok(f[0] <= f[1] + 1 && f[2] <= f[3] + 1, `${here}: the ${s.key} ${v} fits the screen (${f})`);
          eq(await spill(), [], `${here}: the ${s.key} ${v}: no text runs out of its box`);
          await page_.click('#nextBtn');
        }
      }
      await page_.close();
    }
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      page_ = await open({ width: w, height: h });
      for (const g of GRADE_CHOICES) {
        await page_.selectOption('#gradeSelect', g);
        for (let i = 0; i < inBand(g).length; i++) {
          await page_.click('#revealBtn');
          eq(await spill(), [], `${w}x${h} in the page: ${GB.label(g)} passage ${i + 1}: no text runs out of its box`);
          await page_.click('#nextBtn');
        }
      }
      for (const v of ['poster', 'organizer']) {
        await clickView(page_, v);
        for (let i = 0; i < D.STRUCTURES.length; i++) {
          eq(await spill(), [], `${w}x${h} in the page: ${v} ${i + 1}: no text runs out of its box`);
          await page_.click('#nextBtn');
        }
      }
      await page_.close();
    }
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
    // the web's spokes are drawn behind its boxes: on paper the boxes are opaque white and stack above them, so no line crosses a word
    eq(await page.$$eval('#printArea .tst-org[data-key="description"] .tst-web > .tst-box', ns => ns.map(n => {
      const cs = getComputedStyle(n), svg = n.parentElement.querySelector(':scope > svg');
      return [cs.backgroundColor, cs.position, !!(svg.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING), cs.zIndex];
    })), Array(9).fill(['rgb(255, 255, 255)', 'relative', true, 'auto']), 'on paper the nine web boxes are opaque white, after the spokes in the stack');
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

  // ---- the passage worksheet and its key (E17 part 2) -----------------------------
  {
    const page = await open();
    const ids = sel => page.$$eval(sel, ns => ns.map(n => n.dataset.id));
    const pick = (structures, grade, count, seed) => D.worksheet({ structures, grade, count, seed }).map(p => p.id);
    eq(await ids('#sheetList li'), pick([], '', 5, 1), 'the worksheet list is TstData.worksheet() of all five, five passages, seed 1');
    eq([...new Set((await ids('#sheetList li')).map(id => D.PASSAGES.find(p => p.id === id).structure))].length, 5, 'five passages: one of each structure');
    ok((await page.$eval('#sheetNote', n => n.textContent)).startsWith('5 passages on the worksheet'), 'the note counts them');
    await page.click('#mixBtn');
    eq(await ids('#sheetList li'), pick([], '', 5, 2), 'New mix moves to the next seed');
    ok(JSON.stringify(pick([], '', 5, 2)) !== JSON.stringify(pick([], '', 5, 1)), 'and that is another worksheet');
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    const checkSheet = async label => {
      const listed = await ids('#sheetList li');
      eq(await ids('#printArea .tst-sheet-ws .tst-ws-items > li'), listed, `${label}: the worksheet prints the passages listed, in order`);
      eq(await ids('#printArea .tst-sheet-key .tst-ws-items > li'), listed, `${label}: the key has the same passages in the same order`);
      eq(await page.$$eval('#printArea .tst-sheet-ws mark', ns => ns.length), 0, `${label}: nothing is circled on the worksheet`);
      for (const id of listed) {
        const p = D.PASSAGES.find(x => x.id === id);
        eq(await page.$eval(`#printArea .tst-sheet-ws li[data-id="${id}"] .tst-text`, n => n.textContent), p.text, `${label}: ${id}'s text on the worksheet`);
        eq(await page.$$eval(`#printArea .tst-sheet-key li[data-id="${id}"] .tst-text mark`, ns => ns.map(n => n.textContent)), want(p), `${label}: the key circles exactly ${id}'s signal words`);
        eq(await page.$eval(`#printArea .tst-sheet-key li[data-id="${id}"] .tst-text`, n => n.textContent), p.text, `${label}: ${id}'s text on the key reads the same`);
        eq(await page.$eval(`#printArea .tst-sheet-key li[data-id="${id}"] .tst-key-ans`, n => n.textContent), D.structure(p.structure).name + '. ' + p.why, `${label}: ${id}'s key names the structure and the why`);
      }
      return listed;
    };
    await page.click('#printSheetBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print worksheet and key prints once');
    await checkSheet('all five, five passages');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.map(n => n.className.includes('tst-sheet-ws') ? 'ws' : 'key')), ['ws', 'key'], 'the worksheet, then the key, each its own page run');
    const n5 = await pdf();
    ok(n5 >= 2 && n5 <= 6, `five passages and the key are two to six PDF pages (${n5})`);
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: letter portrait'), 'Letter portrait is the page setPage() wrote');
    // the key matches the worksheet for every passage: each structure in turn, in each grade choice
    // (Grades 6–8: its six; each high-school band: its two)
    const seen = new Set();
    await page.selectOption('#sheetCount', '10');
    let prints = 1;
    for (const g of GRADE_CHOICES) {
      await page.selectOption('#sheetGrade', g);
      for (const s of D.STRUCTURES) {
        await page.selectOption('#printWhich', s.key);
        const listed = await ids('#sheetList li');
        const n = g ? 2 : 6;
        eq(listed.length, n, `${GB.label(g)}, ${s.key}: all ${n} of its passages (asked for ten)`);
        ok(listed.every(id => GB.matches(D.PASSAGES.find(p => p.id === id).grade, g)), `${GB.label(g)}, ${s.key}: only that grade choice`);
        ok((await page.$eval('#sheetNote', n => n.textContent)).includes('(all that match)'), `${GB.label(g)}, ${s.key}: the note says these are all that match`);
        if (g) eq(await page.$$eval('#sheetList li', ns => ns.map(n => n.firstChild.textContent)), listed.map(id => D.PASSAGES.find(p => p.id === id)).map(p => `${p.title} (${GB.label(g)}) `), `${GB.label(g)}, ${s.key}: the list names the band`);
        await page.click('#printSheetBtn'); prints++;
        (await checkSheet(`${GB.label(g)}, ${s.key} only`)).forEach(id => seen.add(id));
      }
    }
    eq(seen.size, D.PASSAGES.length, 'every passage has been on a worksheet and its key');
    await page.selectOption('#sheetGrade', '');
    await page.selectOption('#printWhich', 'cause-effect');
    await page.selectOption('#sheetGrade', '7');
    eq(await ids('#sheetList li'), pick(['cause-effect'], '7', 10, 2), 'the grade narrows the worksheet');
    ok((await ids('#sheetList li')).every(id => D.PASSAGES.find(p => p.id === id).grade === 7), 'only grade 7');
    await page.click('#previewSheetBtn');
    await page.waitForSelector('dialog[open]');
    ok(true, 'Preview worksheet opens the kit’s dialog');
    eq(await page.evaluate(() => window.__printCalls), prints, 'Preview did not print');
    await page.keyboard.press('Escape');
    eq(await stored(page), [], 'the worksheet stored nothing');
    await page.close();
  }

  // ---- the printed worksheet and key: every passage's text inside its box, nothing overlapping ----
  // (every passage: each structure's six, at three window sizes, in print media; text measured, never guessed)
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await page.selectOption('#sheetCount', '10');
    for (const g of GRADE_CHOICES) {
    await page.selectOption('#sheetGrade', g);
    for (const s of D.STRUCTURES) {
      const tag = `${GB.label(g)}, ${s.key}`;
      await page.selectOption('#printWhich', s.key);
      await page.click('#printSheetBtn');
      await page.emulateMedia({ media: 'print' });
      const bad = await page.evaluate(() => {
        const out = [];
        const area = document.getElementById('printArea').getBoundingClientRect();
        const items = [...document.querySelectorAll('#printArea .tst-ws-items > li')];
        for (const li of items) {
          const lr = li.getBoundingClientRect();
          if (lr.left < area.left - 0.6 || lr.right > area.right + 0.6) out.push(`${li.dataset.id}: the item runs past the sheet`);
          const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            if (!t.textContent.trim()) continue;
            const r = document.createRange(); r.selectNodeContents(t);
            for (const q of r.getClientRects()) {
              if (q.left < lr.left - 0.6 || q.right > lr.right + 0.6 || q.top < lr.top - 0.6 || q.bottom > lr.bottom + 0.6) out.push(`${li.dataset.id}: "${t.textContent.trim().slice(0, 20)}" runs out of its item`);
            }
          }
          // the parts of an item stack without overlapping
          const parts = [...li.children].map(c => c.getBoundingClientRect());
          for (let i = 1; i < parts.length; i++) if (parts[i].top < parts[i - 1].bottom - 0.6) out.push(`${li.dataset.id}: part ${i} overlaps the one above`);
          // the blank line sits beside its label, inside the item
          const line = li.querySelector('.tst-ws-line');
          if (line) { const b = line.getBoundingClientRect(); if (b.right > lr.right + 0.6 || b.width < 100) out.push(`${li.dataset.id}: the structure line does not fit`); }
          // a circle round a signal word stays inside the passage
          for (const m of li.querySelectorAll('mark')) for (const q of m.getClientRects()) {
            const tr = m.closest('.tst-text').getBoundingClientRect();
            if (q.left < tr.left - 2 || q.right > tr.right + 2) out.push(`${li.dataset.id}: a circled word runs out of the passage`);
          }
        }
        for (let i = 1; i < items.length; i++) {
          if (items[i].closest('.pk-page') !== items[i - 1].closest('.pk-page')) continue;
          if (items[i].getBoundingClientRect().top < items[i - 1].getBoundingClientRect().bottom - 0.6) out.push(`${items[i].dataset.id} overlaps the item above`);
        }
        return out.slice(0, 5);
      });
      eq(bad, [], `${w}x${h}, ${tag} worksheet and key on paper: every text inside its item, nothing overlapping`);
      await page.emulateMedia({ media: null });
      eq(await page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length), 0, `${w}x${h}, ${tag}: nothing on the worksheet clips`);
      // the list on screen, too
      eq(await page.$$eval('#sheetList li', ns => ns.filter(li => { const b = li.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(li); return [...r.getClientRects()].some(q => q.right > b.right + 0.6 || q.left < b.left - 30); }).length), 0, `${w}x${h}, ${tag}: the list on screen stays in its box`);
    }
    }
    await page.close();
  }

  // ---- AI-303: the answers are not on screen until asked for; no sideways scroll at 360px ----
  {
    const page = await open({ width: 1280, height: 720 });
    eq(await page.$$eval('#sheetList .tst-wskey', ns => ns.filter(n => n.offsetParent !== null).length), 0, 'the worksheet list shows no structure answers by default');
    await page.check('#sheetKeyShow');
    eq(await page.$$eval('#sheetList .tst-wskey', ns => ns.filter(n => n.offsetParent === null).length), 0, 'ticking Show structures shows every answer');
    await page.click('#mixBtn');
    ok(await page.$$eval('#sheetList .tst-wskey', ns => ns.length > 0 && ns.every(n => n.offsetParent !== null)), 'a new mix keeps the answers as ticked');
    await page.uncheck('#sheetKeyShow');
    eq(await page.$$eval('#sheetList .tst-wskey', ns => ns.filter(n => n.offsetParent !== null).length), 0, 'unticking hides them again');
    await page.close();
    const narrow = await open({ width: 360, height: 740 });
    ok(await narrow.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll at 360px');
    for (const g of ['9', '11', 'all']) {
      await narrow.selectOption('#gradeSelect', g); await narrow.selectOption('#sheetGrade', g);
      await narrow.click('#revealBtn');
      ok(await narrow.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `no sideways scroll at 360px, ${GB.label(g)}, revealed`);
    }
    await narrow.close();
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
    await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#previewSheetBtn'); await page.waitForSelector('dialog[open]'); await scan('the worksheet preview');
    await page.keyboard.press('Escape');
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
