// smoke-paragraph.mjs — 055's "Edit the paragraph" tab (E02 part 2), driven in Chromium.
//
//   node Tools/daily-editing-warmup-generator/test/smoke-paragraph.mjs   (npm run test:editing-paragraph)
//
// Pins: the tab walks all 24 paragraphs and stores nothing (no localStorage key, not even the rotation's);
// each paragraph shows its broken sentences, numbered, and says how many mistakes there are; Reveal shows
// the fixed paragraph and every planted error, numbered, with its sentence, type name and why, and Reveal
// again goes back; Prev wraps; the Grade menu narrows it to eight, the Error type menu to the paragraphs
// that plant that type, a filter with nothing in it says so and turns the buttons off, and a filter change
// starts again from the first paragraph with the fix hidden; on stage Arrow keys step, Space reveals and
// F leaves; Print builds two pages (the broken paragraph with room to mark it, then the key with the
// fixed paragraph and the numbered errors; the key's whys follow the "Show the why in the key" box), shows
// only that set on paper and Chromium prints exactly two pages for each of the 24.
// Layout (measured from Range rects, never from character counts): at 1280x720, 1920x1080 and 1024x768,
// for ALL 24 paragraphs, shown and revealed, in the page and in fullscreen, every line of text and every
// button lies inside the card, in fullscreen inside the VIEWPORT too (the stage is the screen, the
// Prev / Reveal / Next row never leaves it, nothing is cut off), and no two lines overlap; on paper every
// line lies inside its page. Legibility: on stage the paragraph is at least 20px before Reveal. axe finds
// nothing serious on the tab. At 360 px none of the page's four tabs scrolls sideways and no button label
// is squeezed, and all 24 paragraphs stay inside the card (AI-230b). Nothing was printed on paper.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9172. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9172;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/055-daily-editing-warmup-generator.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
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
  }, { dark: !!opts.dark });
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  await page.click('[data-stage="paragraph"]');
  await settle(page, 80);
  return page;
}
const keys = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const num = page => page.textContent('#pgNum');
const textOf = page => page.$eval('#pgText', el => el.textContent);
const next = page => page.click('#pgNextBtn');

/* Every line box of every text node under `root` and every visible button, against `box` to the hundredth
   of a pixel; with `viewport`, against the window as well; and, when asked, that no two lines of different
   nodes overlap by more than a third of a line. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel, overlap, viewport) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return { bad: ['missing ' + rootSel + ' or ' + boxSel], count: 0 };
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var V = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  function out(q, b) { return q.left < b.left - 0.01 || q.right > b.right + 0.01 || q.top < b.top - 0.01 || q.bottom > b.bottom + 0.01; }
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var el = n.parentElement, st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || !el.getClientRects().length) continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
      if (out(q, B)) bad.push('outside the box: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round));
      if (viewport && out(q, V)) bad.push('outside the viewport: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' of ' + innerWidth + 'x' + innerHeight);
    });
  }
  Array.prototype.forEach.call(root.querySelectorAll('button'), function (el) {
    var st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || !el.getClientRects().length) return;
    var q = el.getBoundingClientRect();
    if (out(q, B)) bad.push('button outside the box: "' + el.textContent.trim().slice(0, 30) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round));
    if (viewport && out(q, V)) bad.push('button outside the viewport: "' + el.textContent.trim().slice(0, 30) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round));
  });
  if (overlap) for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  return { bad: bad, count: rects.length };
})`;
const layout = (page, root, box, overlap, viewport) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${overlap ? 'true' : 'false'}, ${viewport ? 'true' : 'false'})`);

try {
  const DATA = await (async () => { const p = await open(); const d = await p.evaluate(() => JSON.parse(JSON.stringify(window.DegParagraphs.LIST))); const l = await p.evaluate(() => window.DegBank.LABELS); await p.close(); return { list: d, labels: l }; })();
  const { list: LIST, labels: LABELS } = DATA;
  const joined = a => a.map((s, i) => `${i + 1}${s}${i < a.length - 1 ? ' ' : ''}`).join('');
  const numLine = (i, p, revealed) => `Paragraph ${i + 1} of ${LIST.length} · Grade ${p.grade} · ${p.errors.length} ${p.errors.length === 1 ? 'mistake' : 'mistakes'}${revealed ? ' fixed' : ' to find'}`.toUpperCase();

  // ---- every paragraph, shown and revealed, and nothing stored ------------------------------
  {
    const page = await open();
    eq(await keys(page), [], 'opening the tab stores nothing');
    eq(await page.$eval('#pgKey', el => el.hidden), true, 'the error list is hidden before Reveal');
    const seenText = new Set();
    for (let i = 0; i < LIST.length; i++) {
      const p = LIST[i];
      eq((await num(page)).toUpperCase(), numLine(i, p, false), `p${i}: the count line`);
      eq(await textOf(page), joined(p.broken), `p${i}: the broken paragraph, sentence numbers in front`);
      seenText.add(await textOf(page));
      eq(await page.$$eval('#pgText .pg-n', ns => ns.length), p.broken.length, `p${i}: one number per sentence`);
      await page.click('#pgRevealBtn');
      eq(await textOf(page), joined(p.fixed), `p${i}: Reveal shows the fixed paragraph`);
      eq((await num(page)).toUpperCase(), numLine(i, p, true), `p${i}: and says the mistakes are fixed`);
      const rows = await page.$$eval('#pgErrors li', ns => ns.map(n => [n.querySelector('.pg-eh').textContent, n.querySelector('.pg-ew').textContent]));
      eq(rows, p.errors.map(e => [`Sentence ${e.sentence} · ${LABELS[e.type]}`, e.why]), `p${i}: every planted error, in order, with its sentence, type name and why`);
      ok(await page.$eval('#pgKey', el => !el.hidden && el.getClientRects().length > 0), `p${i}: the error list shows`);
      eq(await page.textContent('#pgRevealBtn'), 'Show the broken paragraph', `p${i}: the button offers the way back`);
      await page.click('#pgRevealBtn');
      eq(await textOf(page), joined(p.broken), `p${i}: Reveal again goes back to the broken paragraph`);
      await next(page);
    }
    eq(seenText.size, 24, 'twenty-four different paragraphs were shown');
    eq((await num(page)).toUpperCase(), numLine(0, LIST[0], false), 'Next from the last wraps to the first');
    await page.click('#pgPrevBtn');
    eq((await num(page)).toUpperCase(), numLine(23, LIST[23], false), 'Prev from the first wraps to the last');
    await next(page); await page.click('#pgRevealBtn'); await next(page);
    eq(await page.$eval('#pgKey', el => el.hidden), true, 'moving on hides the fix again');
    eq(await keys(page), [], 'walking all 24 and revealing each still stores nothing');
    eq(page.__errs, [], 'no page errors');
    await page.close();
  }

  // ---- the menus choose which paragraphs ----------------------------------------------------
  {
    const page = await open();
    await page.selectOption('#gradeFilter', '7');
    eq(await num(page), 'Paragraph 1 of 8 · Grade 7 · 6 mistakes to find', 'Grade 7 narrows the tab to eight, starting with the first of them');
    eq((await textOf(page)), joined(LIST[8].broken), 'and it is the first grade 7 paragraph');
    await page.click('#pgRevealBtn'); await next(page);
    await page.selectOption('#gradeFilter', '8');
    eq(await page.$eval('#pgKey', el => el.hidden), true, 'a filter change hides the fix');
    eq(await textOf(page), joined(LIST[16].broken), 'and starts again from the first paragraph of the new list');
    await page.selectOption('#gradeFilter', '');
    for (const type of Object.keys(LABELS)) {
      await page.selectOption('#categoryFilter', type);
      const want = LIST.filter(p => p.errors.some(e => e.type === type));
      if (!want.length) {
        eq(await textOf(page), 'No paragraph matches this error type and grade.', `${type}: nothing matches and the tab says so`);
        for (const id of ['pgPrevBtn', 'pgRevealBtn', 'pgNextBtn', 'pgPrintBtn']) ok(await page.$eval('#' + id, b => b.disabled), `${type}: ${id} is off`);
        eq(await num(page), '', `${type}: no count line`);
      } else {
        ok((await num(page)).includes(`of ${want.length} ·`), `${type}: ${want.length} paragraphs (${await num(page)})`);
        const shown = new Set();
        for (let i = 0; i < want.length; i++) { shown.add(await textOf(page)); await next(page); }
        eq(shown.size, want.length, `${type}: each of its ${want.length} paragraphs comes up once`);
        ok([...shown].every(t => want.some(p => joined(p.broken) === t)), `${type}: and only paragraphs that plant it`);
      }
    }
    await page.selectOption('#categoryFilter', 'commas'); await page.selectOption('#gradeFilter', '6');
    const both = LIST.filter(p => p.grade === 6 && p.errors.some(e => e.type === 'commas')).length;
    ok((await num(page)).includes(`of ${both} ·`), `Comma Rules and Grade 6 together: ${both}`);
    eq(await keys(page), ['deg_settings_v1'], 'the menus store the page\'s usual settings key and the tab stores nothing of its own');
    await page.close();
  }

  // ---- on stage: keys ------------------------------------------------------------------------
  {
    const page = await open({ width: 1280, height: 720 });
    await page.click('#pgFullscreenBtn'); await settle(page, 250);
    ok(await page.$eval('#stage-paragraph', el => el.classList.contains('is-fullscreen')), 'Fullscreen puts the tab on stage');
    await page.keyboard.press('ArrowRight');
    eq(await textOf(page), joined(LIST[1].broken), 'ArrowRight steps on stage');
    await page.keyboard.press(' ');
    eq(await textOf(page), joined(LIST[1].fixed), 'Space reveals on stage');
    await page.keyboard.press(' ');
    eq(await textOf(page), joined(LIST[1].broken), 'Space again hides');
    await page.keyboard.press('ArrowLeft');
    eq(await textOf(page), joined(LIST[0].broken), 'ArrowLeft steps back on stage');
    const px = await page.$eval('#pgText', el => parseFloat(getComputedStyle(el).fontSize));
    ok(px >= 20, `on stage at 1280x720 the paragraph is ${px.toFixed(1)}px, at least 20px`);
    await page.keyboard.press('f'); await settle(page, 200);
    ok(!(await page.$eval('#stage-paragraph', el => el.classList.contains('is-fullscreen'))), 'F leaves the stage');
    await page.click('[data-stage="display"]');
    await page.keyboard.press('ArrowRight');
    eq(await textOf(page), joined(LIST[0].broken), 'the arrows do nothing to the paragraph while another tab shows');
    await page.close();
  }

  // ---- print ----------------------------------------------------------------------------------
  {
    const page = await open();
    await page.selectOption('#gradeFilter', '8'); await next(page); await next(page);
    const p = LIST[18];
    await page.click('#pgPrintBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print asks for the print dialog once');
    eq(await page.evaluate(() => document.body.getAttribute('data-print')), 'para', 'and names the paragraph set');
    const pages = await page.$$eval('#setPara .sheet-page', ns => ns.length);
    eq(pages, 2, 'two pages');
    const p1 = await page.$eval('#setPara .sheet-page:nth-of-type(1)', n => n.textContent);
    ok(p1.includes('Edit the Paragraph') && p1.includes('Name:') && p1.includes('Date:'), 'page 1 has the title, name and date');
    ok(p1.includes(`Find and mark the ${p.errors.length} mistakes`), `page 1 says how many mistakes there are (${p.errors.length})`);
    ok(p1.includes(joined(p.broken).slice(0, 60)), 'page 1 holds the broken paragraph, numbered');
    ok(!p1.includes(p.fixed[0]) || p.fixed[0] === p.broken[0], 'and not the fixed one');
    const lh = await page.$eval('#setPara .pg-print-text', n => { const s = getComputedStyle(n); return parseFloat(s.lineHeight) / parseFloat(s.fontSize); });
    ok(lh >= 2.5, `page 1's line spacing leaves room to mark (${lh.toFixed(2)} times the type)`);
    const p2 = await page.$eval('#setPara .sheet-page:nth-of-type(2)', n => n.textContent);
    ok(p2.includes('Answer Key') && p2.includes(joined(p.fixed).slice(0, 60)), 'page 2 is the key with the fixed paragraph');
    const keyRows = await page.$$eval('#setPara .key-list li', ns => ns.map(n => n.textContent));
    eq(keyRows, p.errors.map((e, i) => `${i + 1}. Sentence ${e.sentence} · ${LABELS[e.type]}${e.why}`), 'the key numbers every error with sentence, type and why');
    ok(await page.$eval('#printArea', n => getComputedStyle(n).display === 'none'), 'on screen the print area is out of the flow');
    await page.emulateMedia({ media: 'print' });
    ok(await page.$eval('#setPara .key-why', n => getComputedStyle(n).display !== 'none'), 'on paper the key shows the whys by default');
    await page.emulateMedia({ media: 'screen' });
    await page.click('[data-stage="sheet"]'); await page.uncheck('#keyWhy');
    await page.click('[data-stage="paragraph"]');
    await page.emulateMedia({ media: 'print' });
    ok(await page.$eval('#setPara .key-why', n => getComputedStyle(n).display === 'none'), 'with the why box unticked the key leaves the whys out');
    await page.emulateMedia({ media: 'screen' });
    // the other sets stay out of it: only the paragraph set is displayed on paper while it is asked for
    await page.emulateMedia({ media: 'print' });
    const shownSets = await page.$$eval('#printArea > .print-set', ns => ns.filter(n => getComputedStyle(n).display !== 'none').map(n => n.id));
    eq(shownSets, ['setPara'], 'on paper only the paragraph set shows');
    ok(await page.$eval('#stage-paragraph', n => getComputedStyle(n).display === 'none'), 'and the tab itself is out of the flow');
    await page.emulateMedia({ media: 'screen' });
    eq(page.__errs, [], 'no page errors');
    await page.close();
  }

  // ---- Chromium's own PDF: two pages for each of the 24 -----------------------------------------
  {
    const page = await open();
    const bad = [];
    for (let i = 0; i < LIST.length; i++) {
      await page.evaluate(() => { window.print = () => {}; });
      await page.click('#pgPrintBtn');
      const buf = await page.pdf({ format: 'Letter', printBackground: true });
      const n = pdfPages(buf);
      if (n !== 2) bad.push(`p${i}: ${n} pages`);
      await page.evaluate(() => document.body.removeAttribute('data-print'));
      await next(page);
    }
    eq(bad, [], 'Chromium prints exactly two pages (the paragraph, then the key) for every one of the 24');
    await page.close();
  }

  // ---- layout: every paragraph, three sizes, page and fullscreen ---------------------------------
  for (const [w, h] of SIZES) {
    for (const full of [false, true]) {
      const page = await open({ width: w, height: h });
      if (full) { await page.click('#pgFullscreenBtn'); await settle(page, 250); }
      const where = `${w}x${h}${full ? ' fullscreen' : ''}`;
      if (full) {
        const r = await page.$eval('#stage-paragraph', el => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, innerWidth, innerHeight]; });
        eq(r, [0, 0, w, h, w, h], `${where}: the stage is exactly the screen`);
      }
      let bad = [], lines = 0, minPx = 999, minRevealedPx = 999, minErrPx = 999;
      for (let i = 0; i < LIST.length; i++) {
        for (const revealed of [false, true]) {
          if (revealed) await page.click('#pgRevealBtn');
          const r = await layout(page, '#pgCard', '#pgCard', true, full);
          bad = bad.concat(r.bad.map(b => `[p${i}${revealed ? ' revealed' : ''}] ${b}`)); lines += r.count;
          if (full) {
            // the scrollable text part must not be scrolling: the text fits whole
            const sc = await page.$eval('#pgBody', el => el.scrollHeight - el.clientHeight);
            if (sc > 0.5) bad.push(`[p${i}${revealed ? ' revealed' : ''}] the text part scrolls by ${sc}px`);
            const px = await page.$eval('#pgText', el => parseFloat(getComputedStyle(el).fontSize));
            if (revealed) {
              minRevealedPx = Math.min(minRevealedPx, px);
              minErrPx = Math.min(minErrPx, await page.$eval('#pgErrors li', el => parseFloat(getComputedStyle(el).fontSize)));
            } else minPx = Math.min(minPx, px);
          }
          if (revealed) await page.click('#pgRevealBtn');
        }
        await next(page);
      }
      eq(bad.slice(0, 3), [], `${where}: all 24 paragraphs, shown and revealed, lie inside the card${full ? ' and the viewport' : ''} (text and buttons), no overlap`);
      ok(lines > 24 * 12, `${where}: the check saw text lines (${lines})`);
      if (full) {
        ok(minPx >= (h >= 1000 ? 28 : 20), `${where}: the paragraph is never under ${h >= 1000 ? 28 : 20}px before Reveal (smallest ${minPx.toFixed(1)}px)`);
        ok(minErrPx >= 24, `${where}: the error list on stage is never under 24px (smallest ${minErrPx.toFixed(1)}px)`);
        ok(minRevealedPx >= 14, `${where}: the fixed paragraph is never under 14px after Reveal (smallest ${minRevealedPx.toFixed(1)}px)`);
      }
      eq(page.__errs, [], `${where}: no page errors`);
      await page.close();
    }
  }
  for (const [w, h] of SIZES) {
    const page = await open({ width: w, height: h });
    await page.emulateMedia({ media: 'print' });
    const bad = [];
    let seenPages = 0;
    for (let i = 0; i < LIST.length; i++) {
      await page.evaluate(() => document.body.removeAttribute('data-print'));
      await page.emulateMedia({ media: 'screen' });
      await page.click('#pgPrintBtn');
      await page.emulateMedia({ media: 'print' });
      for (const k of [1, 2]) {
        const r = await layout(page, `#setPara .sheet-page:nth-of-type(${k})`, `#setPara .sheet-page:nth-of-type(${k})`, true, false);
        bad.push(...r.bad.map(b => `p${i} page ${k}: ${b}`));
        if (r.count > 3) seenPages++;
      }
      await page.emulateMedia({ media: 'screen' });
      await next(page);
    }
    eq(seenPages, 48, `${w}x${h} on paper: the check saw text on both pages of all 24`);
    eq(bad.slice(0, 3), [], `${w}x${h} on paper: every line of text lies inside its page and no two lines overlap`);
    await page.close();
  }

  // ---- a phone: 360 px, no sideways scroll on any tab (AI-230b) -----------------------------------
  {
    const page = await open({ width: 360, height: 800 });
    // the page's scroll width against the 360 px asked for, and any button whose label is wider than it
    const phone = () => page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      squeezed: [...document.querySelectorAll('.tabs button, .stage.active button')]
        .filter(b => b.getClientRects().length && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim())
    }));
    for (const tab of ['display', 'paragraph', 'sheet', 'bank']) {
      await page.click(`.tab-btn[data-stage="${tab}"]`); await settle(page, 80);
      const r = await phone();
      ok(r.width <= 360, `360 px, ${tab} tab: no sideways scroll (the page is ${r.width}px wide)`);
      eq(r.squeezed, [], `360 px, ${tab} tab: every button label fits its button`);
    }
    await page.click('.tab-btn[data-stage="paragraph"]'); await settle(page, 80);
    const bad = [];
    for (let i = 0; i < LIST.length; i++) {
      for (const revealed of [false, true]) {
        if (revealed) await page.click('#pgRevealBtn');
        const r = await layout(page, '#pgCard', '#pgCard', true, false);
        const f = await phone();
        bad.push(...r.bad.concat(f.width > 360 ? [`the page is ${f.width}px wide`] : [], f.squeezed.map(t => 'squeezed button ' + t))
          .map(b => `[p${i}${revealed ? ' revealed' : ''}] ${b}`));
        if (revealed) await page.click('#pgRevealBtn');
      }
      await next(page);
    }
    eq(bad.slice(0, 3), [], '360 px: all 24 paragraphs, shown and revealed, lie inside the card, no overlap, no sideways scroll');
    eq(page.__errs, [], '360 px: no page errors');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    for (const revealed of [false, true]) {
      if (revealed) await page.click('#pgRevealBtn');
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe: nothing serious on the paragraph tab${revealed ? ' revealed' : ''}${dark ? ' (dark)' : ''}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
