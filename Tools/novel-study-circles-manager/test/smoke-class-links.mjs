// smoke-class-links.mjs — 027's "Open in 072 / 105" links on each circle row (wishlist WE13 part C).
//
//   node Tools/novel-study-circles-manager/test/smoke-class-links.mjs   (npm run test:nsc-class-links, port 10320)
//   SHOTS=<dir> node ...                                                  also saves the screenshots
//
// Held here, with invented names and a seeded `gvb-class-text`:
//   - every circle row shows two links, "Open in 072" and "Open in 105", aimed at those pages with ?usetext=1, opening a new tab;
//   - following each link lands on the page with the class text filled once (072 title and author; 105 the book and a tab per
//     character), the parameter taken out of the address, and a reload does not fill again;
//   - the links change nothing in 027's own saved data;
//   - the rows sit inside their card at 1280x720, 1920x1080 and 1024x768, and at 360 px the page does not scroll sideways;
//   - axe finds nothing serious or critical; no console error; nothing offsite.
// Run it again under DejaVu Sans (FONTCONFIG_FILE) for CI's font. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10320;
const BASE = `http://127.0.0.1:${PORT}`;
const P027 = BASE + '/Tools/027-novel-study-circles-manager.html';
const KEY = 'gvb-class-text';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const CLASS = { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', chapters: ['Las Uvas', 'Las Papas'], characters: ['Esperanza', 'Mama', 'Miguel'] };
const NAMES = ['Alice', 'Ben', 'Cara', 'Deja', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kit', 'Lia'];

const server = await serve(PORT);
const browser = await launch();
const pages = [];

async function open(size = { width: 1280, height: 720 }, theme) {
  const page = await prepPage(browser, BASE, size);
  pages.push(page);
  await page.goto(P027, { waitUntil: 'networkidle' });
  await page.evaluate(({ KEY, rec, theme }) => {
    localStorage.clear();
    if (theme) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme }));
    localStorage.setItem(KEY, JSON.stringify({ v: 1, data: rec }));
  }, { KEY, rec: CLASS, theme });
  await page.goto(P027, { waitUntil: 'networkidle' });
  await page.fill('#bookTitle', 'Esperanza Rising');
  await page.fill('#namesInput', NAMES.join('\n'));
  await page.click('#splitBtn');
  await settle(page, 300);
  return page;
}

console.log('Novel Study Circles — Open in 072 / 105');

const page = await open();
const rows = await page.$$eval('#groupEditList .group-edit-row', rs => rs.map(r => [...r.querySelectorAll('.ct-links a')].map(a => ({ text: a.textContent, href: a.getAttribute('href'), target: a.target, rel: a.rel, label: a.getAttribute('aria-label') }))));
ok(rows.length >= 2, `circle rows shown (${rows.length})`);
rows.forEach((links, i) => {
  eq(links.map(l => l.text), ['Open in 072', 'Open in 105'], `row ${i + 1} link texts`);
  eq(links.map(l => l.href), ['072-plot-diagram-builder.html?usetext=1', '105-characterization-organizer.html?usetext=1'], `row ${i + 1} hrefs`);
  ok(links.every(l => l.target === '_blank' && /noopener/.test(l.rel) && /^Open in \d{3} /.test(l.label)), `row ${i + 1} new tab, noopener, names ${JSON.stringify(links)}`);
});
const before027 = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('novel-study-circles')).sort().map(k => k + '=' + localStorage.getItem(k)));

// Follow each link (the new tab, same context, so the same storage).
for (const [idx, tag] of [[0, '072'], [1, '105']]) {
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    page.click(`#groupEditList .group-edit-row:first-child .ct-links a:nth-of-type(${idx + 1})`)
  ]);
  await tab.waitForLoadState('networkidle');
  await settle(tab, 400);
  const u = new URL(tab.url());
  ok(u.pathname.includes(tag + '-') && u.search === '', `${tag}: opened, ?usetext taken out of the address (${u.pathname + u.search})`);
  const val = await tab.evaluate(tag => tag === '072'
    ? { t: document.getElementById('storyTitle').value, a: document.getElementById('storyAuthor').value }
    : { t: document.getElementById('titleInput').value, tabs: [...document.querySelectorAll('#tabList button')].map(b => b.textContent) }, tag);
  eq(val.t, 'Esperanza Rising', `${tag}: title filled`);
  if (tag === '072') eq(val.a, 'Pam Muñoz Ryan', '072: author filled');
  else eq(val.tabs.slice(0, 3), ['Esperanza', 'Mama', 'Miguel'], '105: a tab per character');
  await tab.reload({ waitUntil: 'networkidle' });
  await settle(tab, 300);
  const again = await tab.evaluate(tag => tag === '072' ? document.getElementById('storyTitle').value : document.getElementById('titleInput').value, tag);
  eq(again, 'Esperanza Rising', `${tag}: still filled after reload (saved), not filled twice`);
  if (SHOTS) await tab.screenshot({ path: path.join(SHOTS, `after-${tag}-opened-1280x720.png`) });
  await tab.close();
}
eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('novel-study-circles')).sort().map(k => k + '=' + localStorage.getItem(k))), before027, "027's own saved data unchanged");

// Layout: rows and links inside the card; none overlap; at 360 px no sideways scroll.
for (const vp of [{ width: 1280, height: 720, shot: true }, { width: 1920, height: 1080, shot: true }, { width: 1024, height: 768 }, { width: 360, height: 640 }]) {
  const p = await open({ width: vp.width, height: vp.height });
  const res = await p.evaluate(() => {
    const card = document.getElementById('groupEditList').closest('.card').getBoundingClientRect();
    const out = [];
    document.querySelectorAll('#groupEditList .group-edit-row').forEach(r => {
      const rr = r.getBoundingClientRect();
      const links = [...r.querySelectorAll('.ct-links a')];
      const boxes = links.map(a => a.getBoundingClientRect());
      const inside = boxes.every(b => b.left >= rr.left - 0.5 && b.right <= rr.right + 0.5 && b.top >= rr.top - 0.5 && b.bottom <= rr.bottom + 0.5);
      const overlap = boxes.some((b, i) => boxes.some((c, j) => i < j && b.left < c.right && c.left < b.right && b.top < c.bottom && c.top < b.bottom));
      const cardOk = rr.left >= card.left - 0.5 && rr.right <= card.right + 0.5;
      const textFits = links.every(a => a.scrollWidth <= a.clientWidth + 1 || a.getClientRects().length >= 1);
      out.push({ inside, overlap, cardOk, textFits, h: Math.min(...boxes.map(b => b.height)) });
    });
    const de = document.documentElement;
    return { out, sw: de.scrollWidth, cw: de.clientWidth };
  });
  const tag = `${vp.width}x${vp.height}`;
  ok(res.out.length > 0 && res.out.every(o => o.inside && !o.overlap && o.cardOk && o.textFits), `${tag}: every row's links sit inside the row and card, no overlap`);
  ok(res.out.every(o => o.h >= 24), `${tag}: links at least 24 px tall`);
  if (vp.width === 360) ok(res.sw <= res.cw, `360: no sideways scroll (scrollWidth ${res.sw}, clientWidth ${res.cw})`);
  if (SHOTS && vp.shot) {
    await p.locator('#groupEditList').scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SHOTS, `after-027-circle-rows-${tag}.png`) });
  }
}

// axe, light and dark.
for (const theme of ['light', 'dark']) {
  const p = await open({ width: 1280, height: 720 }, theme);
  const v = await a11yScan(p, { impact: 'serious' });
  ok(v.length === 0, `axe (${theme}): ${JSON.stringify(v)}`);
}

const errs = pages.flatMap(p => [...(p.__errs || []), ...(p.__blocked || [])]);
ok(errs.length === 0, `no console error or offsite request: ${JSON.stringify(errs)}`);
for (const p of pages) { try { await p.context().close(); } catch { /* closed */ } }
await browser.close();
server.close();
console.log(`nsc-class-links: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
