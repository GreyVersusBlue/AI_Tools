// smoke-evidence.mjs: 082 Citation Generator's "Use as evidence in CER Builder" (WE20), in Chromium.
//
//   node Tools/citation-generator/test/smoke-evidence.mjs   (npm run test:citation-evidence)
//
// What it holds: with a saved list in MLA, each entry has a "Use as evidence" box and the bar's
// button is off until one is ticked; a fourth box cannot be ticked once three are (the rest are
// disabled, and unticking one frees them); the button opens 111 in a new tab at ?cer= with
// the ticked citations in order, and 111 shows one evidence row per citation with its in-text
// form (outer parentheses off) in the Source box, the evidence text empty, saved as a NEW
// paragraph that leaves a paragraph already saved alone; the same in APA (year and page); in
// Chicago the boxes and the bar are not offered; an entry with nothing to cite is disabled; the
// reference list and notes do not travel; and at 1920x1080, 1280x720, 1024x768 and 360 px wide
// the page does not scroll sideways and the bar's and every entry's text stays inside its box.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI).
//
// Port 9690. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9690;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/082-citation-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const SOURCES = [
  { id: 'a1', type: 'book', fields: { author: 'Rivera, Maya', title: 'The Long Road', publisher: 'Harbor Press', city: 'Boston', year: '2019', intextPage: '45', annotation: 'A SECRET NOTE that must not travel.' } },
  { id: 'a2', type: 'website', fields: { author: 'Okafor, Chidi', title: 'How Bridges Carry Weight', container: 'Example Engineering Library', pubYear: '2021', url: 'https://example.org/bridges' } },
  { id: 'a3', type: 'journal', fields: { author: 'Chen, Wei', title: 'Tides and Small Harbors', container: 'Example Journal of Oceans', volume: '12', issue: '3', year: '2019', pages: '110-125' } },
  { id: 'a4', type: 'newspaper', fields: { author: 'Lee, Sam', title: 'Rain Returns', container: 'Example Daily', pubMonth: 'June', pubDay: '30', pubYear: '2020' } },
  { id: 'a5', type: 'book', fields: {} },
];
const listOf = style => ({ name: 'Bridges Unit', style, sources: SOURCES });

const server = await serve(PORT);
const browser = await launch();

async function seed(page, doc) {
  await page.goto(PAGE);
  await page.evaluate(d => {
    localStorage.clear();
    localStorage.setItem('citegen:list', JSON.stringify([d.name]));
    localStorage.setItem('citegen:data:' + d.name, JSON.stringify(d));
    localStorage.setItem('citegen:current', d.name);
  }, doc);
  await page.reload();
  await settle(page, 150);
}
const boxes = page => page.$$eval('input[data-pick]', bs => bs.map(b => ({ id: b.dataset.pick, checked: b.checked, disabled: b.disabled })));
const tick = async (page, id) => { await page.click(`#pick-${id}`); await settle(page, 50); };
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/* Every text box of the bar and of every entry's pick row stays inside its container. */
const spill = page => page.evaluate(() => {
  const out = [];
  const check = (root, label) => {
    const box = root.getBoundingClientRect();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5) { out.push(label + ': ' + n.textContent.slice(0, 40)); break; }
      }
    }
  };
  const bar = document.getElementById('evidenceBar');
  if (bar && !bar.hidden) check(bar, 'bar');
  document.querySelectorAll('#listWrap .entry').forEach(e => check(e, 'entry ' + e.dataset.id));
  const btn = document.getElementById('evidenceBtn');
  if (btn && !bar.hidden && btn.scrollWidth > btn.clientWidth + 1) out.push('button text clipped');
  return out;
});

try {
  console.log('082 Use as evidence in CER Builder: ticks, three at most, the link, 111, Chicago, layout');

  // ---- MLA: ticking, the limit of three ----
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await seed(page, listOf('mla'));
    const all = await boxes(page);
    eq(all.length, 5, 'five entries, five boxes');
    eq(all.filter(b => b.disabled).map(b => b.id), ['a5'], 'only the empty source is disabled (nothing to cite)');
    eq(await page.$eval('#evidenceBtn', b => b.disabled), true, 'the button is off with nothing ticked');
    ok(await page.$eval('#evidenceBar', b => !b.hidden), 'the bar is shown with a list in MLA');
    const order = all.filter(b => !b.disabled).map(b => b.id);
    await tick(page, order[0]); await tick(page, order[1]); await tick(page, order[2]);
    const three = await boxes(page);
    eq(three.filter(b => b.checked).length, 3, 'three ticked');
    eq(three.filter(b => !b.checked && !b.disabled).length, 0, 'every other box is now disabled: no fourth');
    eq(await page.$eval('#evidenceBtn', b => b.textContent), 'Use as evidence in CER Builder (3)', 'the button counts them');
    await tick(page, order[1]);
    const two = await boxes(page);
    eq(two.filter(b => b.checked).length, 2, 'unticking one leaves two');
    eq(two.filter(b => !b.checked && b.disabled).map(b => b.id), ['a5'], 'and frees the rest (the empty source stays off)');
    // Delete a ticked source: the pick goes with it.
    page.on('dialog', d => d.accept());
    await page.click(`.entry[data-id="${order[0]}"] [data-act="delete"]`); await settle(page, 80);
    eq(await page.$eval('#evidenceBtn', b => b.textContent), 'Use as evidence in CER Builder (1)', 'a deleted source leaves the count');
    await page.close();
  }

  // ---- the link, 111 ----
  async function sendTwo(style, wantSources, label) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    /* 111 strips ?cer= from the address once it has read it, so the link is read off the request. */
    const navs = [];
    ctx.on('request', r => { if (r.isNavigationRequest() && r.url().includes('/111-')) navs.push(r.url()); });
    await seed(page, listOf(style));
    // Rivera (a1) and Okafor (a2), by id, in the order ticked: a1 then a2.
    await tick(page, 'a1'); await tick(page, 'a2');
    const popup = page.waitForEvent('popup');
    await page.click('#evidenceBtn');
    const tab = await popup;
    await tab.waitForLoadState('load'); await settle(tab, 300);
    const u = new URL(navs[0] || tab.url());
    eq([u.pathname, [...u.searchParams.keys()]], ['/Tools/111-cer-argument-builder.html', ['cer']], `${label}: 111 opens at ?cer=`);
    const rows = await tab.$$eval('#pieces .piece', ps => ps.map(p => [p.querySelector('textarea').value, p.querySelector('input').value]));
    eq(rows, wantSources.map(s => ['', s]), `${label}: one evidence row per citation, the source filled, the text empty`);
    const raw = u.searchParams.get('cer');
    ok(!/SECRET|Harbor|Boston/.test(Buffer.from(raw, 'base64').toString('utf8') + decodeURIComponent(Buffer.from(raw, 'base64').toString('utf8'))), `${label}: no annotation, publisher or reference entry travels`);
    const saved = await tab.evaluate(() => ({ list: JSON.parse(localStorage.getItem('cer:list') || '[]'), keys: Object.keys(localStorage).filter(k => k.startsWith('cer:')).length }));
    eq(saved.list, ['Evidence from citations'], `${label}: saved in 111 as a new, named paragraph`);
    await tab.close();
    // The receiving page's storage is its own origin's: a paragraph already there is untouched.
    await ctx.close();
  }
  await sendTwo('mla', ['Rivera 45', 'Okafor'], 'MLA');
  await sendTwo('apa', ['Rivera, 2019, p. 45', 'Okafor, 2021'], 'APA');

  // ---- an existing paragraph in 111 is left alone ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await seed(page, listOf('mla'));
    await page.evaluate(() => {
      const mine = { name: 'My paragraph', question: '', claim: 'Mine stays.', evidence: [{ text: 'x', source: '' }], reasoning: '', counterclaim: '', rebuttal: '', stems: {} };
      localStorage.setItem('cer:list', JSON.stringify(['My paragraph']));
      localStorage.setItem('cer:data:My paragraph', JSON.stringify(mine));
      localStorage.setItem('cer:current', 'My paragraph');
    });
    await tick(page, 'a1');
    const popup = page.waitForEvent('popup');
    await page.click('#evidenceBtn');
    const tab = await popup;
    await tab.waitForLoadState('load'); await settle(tab, 300);
    const got = await tab.evaluate(() => ({ list: JSON.parse(localStorage.getItem('cer:list')), mine: JSON.parse(localStorage.getItem('cer:data:My paragraph')).claim }));
    eq([got.list.length, got.list.includes('My paragraph'), got.mine], [2, true, 'Mine stays.'], 'a paragraph already saved in 111 is not changed; the arrival is a second one');
    await ctx.close();
  }

  // ---- Chicago: not offered ----
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await seed(page, listOf('chicago'));
    eq((await boxes(page)).length, 0, 'Chicago: no boxes (it has a footnote, not an in-text form)');
    ok(await page.$eval('#evidenceBar', b => b.hidden), 'Chicago: the bar is hidden');
    await page.selectOption('#styleSelect', 'apa'); await settle(page, 80);
    eq((await boxes(page)).length, 5, 'back to APA the boxes return');
    await page.close();
  }

  // ---- layout at four sizes, with a three-ticked bar ----
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 800]]) {
    const page = await prepPage(browser, BASE, { width: w, height: h });
    await seed(page, listOf('apa'));
    await tick(page, 'a1'); await tick(page, 'a2'); await tick(page, 'a3');
    eq(await sideways(page), 0, `${w}x${h}: the page does not scroll sideways`);
    eq(await spill(page), [], `${w}x${h}: the bar and every entry's text stay inside their boxes`);
    await page.close();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
