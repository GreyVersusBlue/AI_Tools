// smoke-studio.mjs — 048's studio pack (WG21, 2026-12): roster fill, Medium and Size, the Placard and
// Table tent layouts, and the projected gallery slideshow (apl-studio.js and the page).
//
//   node Tools/art-portfolio-label-maker/test/smoke-studio.mjs
//
// What this holds down:
//
//   Roster fill adds one entry per name that is not already an artist, in roster order, once each, never
//   touches an entry that is there, uses up an untouched starter row, and reads the roster without writing it.
//   A portfolio saved before Medium, Size and layouts existed loads, shows empty fields and prints labels as it
//   did; the two new fields are saved, capped at 60 characters, and travel in a share link (photos still do not).
//   The placard (four to a page) and the table tent (one to a page, the top half upside down) preview the right
//   number of pages for twelve entries, every line of text stays inside its card (a long title, medium, size
//   and a statement past 300 characters included), the statement is cut at 300, and the QR is optional.
//   The slideshow lists only entries that have a photo, steps both ways and wraps, auto-advances, shows the
//   title and medium and never the artist, keeps its text at 24 px or more at 1280x720 and inside the screen,
//   and Esc leaves the fallback. No sideways scroll at 360 px; axe is clean. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import '../apl-studio.js';

const S = globalThis.PortfolioStudio;
const PORT = 10376;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '048-art-portfolio-label-maker.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Art Portfolio Label Maker — studio pack');

/* ── pure ──────────────────────────────────────────────────────────────── */
eq(S.cleanField('  Oil\npastel '), '  Oil pastel ', 'a field is one line');
eq(S.cleanField('x'.repeat(90)).length, 60, 'a field is cut at 60 characters');
eq(S.cleanField(undefined), '', 'no value is empty');
eq(S.cleanField(5), '5', 'a number is read as text');
eq(S.cleanLayout('tent'), 'tent', 'a known layout is kept');
eq(S.cleanLayout('poster'), 'labels', 'an unknown layout is labels');
eq(S.cleanInterval('10'), 10, 'a known interval is kept');
eq(S.cleanInterval('7'), 0, 'any other interval is off');
const mk = n => ({ id: 'n-' + n, title: '', artist: n, description: '', image: '', medium: '', size: '' });
const have = [{ id: 'a', title: 'Vase', artist: 'Ava Rowe', description: '', image: '', medium: '', size: '' }];
eq(S.rosterNames(have, ['Ava Rowe', 'Ben Cho', 'Ben Cho', ' Cy Dunn ', '', 'ava rowe']).join('|'), 'Ben Cho|Cy Dunn|ava rowe', 'roster names: only new, once each, exact match for "already there"');
let r = S.addFromRoster(have, ['Ava Rowe', 'Ben Cho'], mk);
eq(r.entries.length, 2, 'the entry that was there stays and one is added');
eq(r.entries[0], have[0], 'and it is the same entry, untouched');
eq(r.added + '/' + r.skipped, '1/1', 'one added, one skipped');
const starter = [{ id: 's', title: '', artist: '', description: '', image: '', medium: '', size: '' }];
eq(S.addFromRoster(starter, ['A B', 'C D'], mk).entries.map(e => e.artist).join('|'), 'A B|C D', 'an untouched starter row is used up');
eq(S.addFromRoster(starter, [], mk).entries.length, 1, 'an empty roster adds nothing and keeps the starter');
eq(S.addFromRoster([{ ...starter[0], medium: 'Clay' }], ['A B'], mk).entries.length, 2, 'a starter row with a medium is real, so it stays');
eq(S.yearFrom('Rm 214 — Spring 2026 Show'), '2026', 'a year in the portfolio name');
eq(S.yearFrom('Room 12026 Art'), '', 'five digits are not a year');
eq(S.yearFrom('Class of 1899'), '', 'only 1900 to 2099');
eq(S.yearFrom(''), '', 'no title, no year');
eq(S.statement('x'.repeat(250)).length, 250, 'a short statement is whole');
ok(S.statement('word '.repeat(100)).length <= 301 && S.statement('word '.repeat(100)).endsWith('…'), 'a long one is cut at 300 with an ellipsis');
eq(S.statement('a\n\n  b'), 'a b', 'white space is flattened');
const pc = S.placard({ title: '', artist: ' Ava ', medium: 'Clay', size: '4 in', description: 'Words.' }, 'Show 2026');
eq(JSON.stringify([pc.title, pc.artist, pc.medium, pc.size, pc.year, pc.statement]), '["Untitled","Ava","Clay","4 in","2026","Words."]', 'a placard says what it should');
eq(S.tentSheets([{ id: 1 }, { id: 2 }]).map(t => t.entry.id + t.half[0]).join(','), '1t,1b,2t,2b', 'a tent is a top half then a bottom half, per entry');
const slideSet = S.slides([{ id: 'a', title: 'One', artist: 'Zed', image: 'data:x', medium: 'Ink' }, { id: 'b', title: 'Two', artist: 'Zed', image: '' }, { id: 'c', title: '', artist: 'Zed', image: 'data:y' }]);
eq(slideSet.length, 2, 'slides skip an entry with no photo');
ok(!JSON.stringify(slideSet).includes('Zed') && !('artist' in slideSet[0]), 'and carry no artist');
eq(S.caption(slideSet[0]) + ' / ' + S.caption(slideSet[1]), 'One · Ink / Untitled', 'the caption is the title and the medium');
eq([S.step(0, 3, -1), S.step(2, 3, 1), S.step(1, 3, 1), S.step(0, 0, 1)].join(), '2,0,2,0', 'stepping wraps both ways, and is 0 with no slides');

/* ── page ──────────────────────────────────────────────────────────────── */
const LONG = 'Charcoal on newsprint. I kept the left side unfinished on purpose so the eye moves there first, then drifts across the shaded folds of the cloth toward the window. '.repeat(4);
const LONGWORD = 'Supercalifragilistic-' + 'x'.repeat(24);
const LONGMEDIUM = 'Charcoal, pastel and graphite on toned gray newsprint, fixed'.slice(0, 60);
const LONGSIZE = 'About 18 by 24 inches, framed behind glass, two inches deep'.slice(0, 60);
const entries12 = Array.from({ length: 12 }, (_, i) => ({
  id: 'e' + i, title: i === 3 ? LONGWORD : 'Piece ' + (i + 1), artist: 'Zelda Quillfeather ' + (i + 1),
  description: i % 3 === 0 ? LONG : (i % 3 === 1 ? 'A short statement.' : ''),
  image: i % 2 === 0 ? 'IMG' + i : '', medium: i === 3 ? LONGMEDIUM : 'Charcoal', size: i === 3 ? LONGSIZE : '9 x 12 in' }));
const PF = (entries = entries12, extra = {}) => ({ currentId: 'p1', list: [{ id: 'p1', name: 'Spring Show', title: 'Rm 214 — Spring 2026 Show', entries, labelsPerPage: '6', ecLevel: 'Q', layout: 'labels', placardQr: false, ...extra }] });
const OLD = { currentId: 'o1', list: [{ id: 'o1', name: 'Old one', title: 'Old', labelsPerPage: '6', ecLevel: 'Q', entries: [{ id: 'x', title: 'Old Bowl', artist: 'Ava R.', description: 'Glazed.', image: '' }] }] };

const server = await serve(PORT);
const browser = await launch();
async function open({ pf = PF(), rosters = null, url = '', width = 1280, height = 720, refuse = false } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(([data, rost, refuseFs]) => {
    window.print = () => {};
    if (refuseFs) Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('denied'));
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    // real pictures: each IMGn becomes a 640x480 JPEG drawn on a canvas
    function img(i) { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.fillStyle = 'hsl(' + (i * 37 % 360) + ',60%,55%)'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#fff'; g.fillRect(40, 40, 200, 160); return c.toDataURL('image/jpeg', 0.7); }
    if (data) {
      data.list.forEach(p => (p.entries || []).forEach(e => { if (typeof e.image === 'string' && e.image.indexOf('IMG') === 0) e.image = img(parseInt(e.image.slice(3), 10)); }));
      localStorage.setItem('apl_portfolios_v1', JSON.stringify(data));
    }
    if (rost) localStorage.setItem('np_rosters', JSON.stringify(rost));
  }, [pf, rosters, refuse]);
  await page.goto(`${BASE}/Tools/${FILE}${url}`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('apl_portfolios_v1')));
const cur = async page => { const s = await stored(page); return s.list.find(p => p.id === s.currentId); };

/* ---- a portfolio saved before the studio pack ---- */
let page = await open({ pf: OLD });
eq(await page.$eval('[data-medium]', i => i.value), '', 'an old entry has an empty Medium');
eq(await page.$eval('[data-size]', i => i.value), '', 'and an empty Size');
eq(await page.$eval('#layoutSelect', s => s.value), 'labels', 'an old portfolio is on Labels');
ok(await page.isHidden('#previewBtn') && await page.isVisible('#lppWrap'), 'Labels shows labels-per-page and no Preview button');
eq((await page.textContent('#printBtn')).trim(), 'Print labels', 'and the button still says Print labels');
eq((await page.$eval('#previewGrid', g => g.querySelectorAll('.label-preview').length)), 1, 'and previews its label');
await page.close();

/* ---- Medium and Size ---- */
page = await open({ pf: PF([{ id: 'a', title: 'Vase', artist: 'Ava', description: '', image: '', medium: '', size: '' }]) });
await page.fill('[data-medium]', 'Glazed stoneware');
await page.fill('[data-size]', '8 in tall');
eq(await page.$eval('[data-medium]', i => i.maxLength), 60, 'the fields are capped at 60 in the page');
await settle(page, 300);
let p = await cur(page);
eq(p.entries[0].medium + ' | ' + p.entries[0].size, 'Glazed stoneware | 8 in tall', 'Medium and Size are saved');
await page.reload({ waitUntil: 'load' });
await settle(page, 300);
eq(await page.$eval('[data-size]', i => i.value), '8 in tall', 'and still there after a reload');
await page.close();

/* ---- roster fill ---- */
const ROSTERS = { 'Period 3': ['Ava Rowe', 'Ben Cho', 'Cy Dunn', 'Dee Evans'], 'Period 5': ['Eli Fox'] };
page = await open({ pf: PF([{ id: 'a', title: 'Vase', artist: 'Ben Cho', description: 'Kept.', image: '', medium: '', size: '' }]), rosters: ROSTERS });
ok(await page.isDisabled('#rosterAddBtn'), 'the roster button waits for a roster');
eq(await page.$$eval('#rosterSelect option', o => o.map(x => x.textContent).join('|')), 'Choose a saved roster…|Period 3 (4)|Period 5 (1)', 'saved rosters are listed');
await page.selectOption('#rosterSelect', 'Period 3');
await page.click('#rosterAddBtn');
await settle(page, 250);
p = await cur(page);
eq(p.entries.map(e => e.artist).join('|'), 'Ben Cho|Ava Rowe|Cy Dunn|Dee Evans', 'only the new names were added, after what was there');
ok(p.entries.slice(1).every(e => e.title === '' && e.description === ''), 'with the title blank');
eq(p.entries[0].description, 'Kept.', 'the existing entry is untouched');
ok((await page.textContent('#rosterDone')).includes('Added 3 students') && (await page.textContent('#rosterDone')).includes('1 already had an entry'), 'it says what it did');
await page.click('#rosterAddBtn');
await settle(page, 250);
eq((await cur(page)).entries.length, 4, 'adding the same roster again adds nobody');
ok((await page.textContent('#rosterDone')).includes('already has an entry'), 'and says so');
eq(await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('np_rosters')))), JSON.stringify(ROSTERS), 'the roster is read, never written');
await page.close();

/* ---- share link: Medium and Size travel, photos do not ---- */
page = await open({ pf: PF([{ id: 'a', title: 'Vase', artist: 'Ava', description: 'D', image: '', medium: 'Clay', size: '4 in' }]) });
const linkOf = await page.evaluate(() => StateLink.encodeState({ name: 'Linked', title: 'T 2025', labelsPerPage: '6', ecLevel: 'Q', layout: 'tent', placardQr: true,
  entries: [{ title: 'L1', artist: 'A', medium: 'M'.repeat(90), size: 'S', description: 'x', image: '' }, { title: 'L2', artist: 'B', description: 'y' }] }));
await page.close();
page = await open({ pf: PF(), url: `?portfolio=${encodeURIComponent(linkOf)}` });
p = await cur(page);
eq(p.name, 'Linked', 'a link files a new portfolio');
eq(p.entries[0].medium.length + ' ' + p.entries[0].size, '60 S', 'Medium (cut at 60) and Size arrive');
eq(p.entries[1].medium + p.entries[1].size, '', 'and a link without them still opens');
eq(p.layout + ' ' + p.placardQr, 'tent true', 'with its layout');
await page.close();

/* ---- placard and table tent: pages, fit, QR ---- */
async function previewPages(pg, layout, opts = {}) {
  await pg.selectOption('#layoutSelect', layout);
  if (opts.qr !== undefined) { if (opts.qr) await pg.check('#placardQr'); else await pg.uncheck('#placardQr'); }
  await pg.click('#previewBtn');
  await pg.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 8000 });
  await settle(pg, 250);
  return +(await pg.getAttribute('dialog.pk-preview', 'data-pk-pages'));
}
async function frameFit(pg, sel) {
  return pg.evaluate(cardSel => {
    const d = document.querySelector('dialog.pk-preview iframe').contentDocument;
    const bad = [];
    let n = 0;
    d.querySelectorAll(cardSel).forEach(card => {
      n++;
      const cr = card.getBoundingClientRect();
      card.querySelectorAll('*').forEach(ch => {
        if (!ch.childNodes.length) return;
        const r = ch.getBoundingClientRect();
        if (!r.width) return;
        // a rotated card is measured in its own box; the children must be inside it
        if (r.left < cr.left - 1.5 || r.right > cr.right + 1.5 || r.top < cr.top - 1.5 || r.bottom > cr.bottom + 1.5) bad.push(ch.className + ' ' + Math.round(r.left - cr.left) + ',' + Math.round(r.right - cr.right) + ',' + Math.round(r.top - cr.top) + ',' + Math.round(r.bottom - cr.bottom));
      });
    });
    return { n, bad };
  }, sel);
}
page = await open();
eq(await previewPages(page, 'placard'), 3, 'placards: twelve entries are three pages of four');
let fit = await frameFit(page, '.apl-placard');
eq(fit.n, 12, 'a placard for every entry');
eq(fit.bad.length, 0, 'every line of every placard stays inside its card ' + JSON.stringify(fit.bad.slice(0, 3)));
let txt = await page.evaluate(() => document.querySelector('dialog.pk-preview iframe').contentDocument.body.innerText);
ok(txt.includes('Zelda Quillfeather 1') && txt.includes('Charcoal · 9 x 12 in · 2026'), 'a placard has the artist, and medium, size and the year from the portfolio name');
ok(!(txt.match(/…/g) || []).length === false && !txt.includes(LONG), 'a statement past 300 characters is cut with an ellipsis');
eq(await page.evaluate(() => document.querySelector('dialog.pk-preview iframe').contentDocument.querySelectorAll('.pl-qr').length), 0, 'no QR code unless asked');
await page.keyboard.press('Escape');
await settle(page, 200);
ok(!(await page.$('dialog.pk-preview')), 'Esc closes the preview');
eq(await page.$eval('#printArea', a => a.className), 'print-only', 'and the print area is put back');
eq(await previewPages(page, 'placard', { qr: true }), 3, 'placards with QR codes: still three pages');
eq(await page.evaluate(() => document.querySelector('dialog.pk-preview iframe').contentDocument.querySelectorAll('.pl-qr').length), 8, 'a QR code on each placard that has a statement (8 of 12)');
fit = await frameFit(page, '.apl-placard');
eq(fit.bad.length, 0, 'QR placards still fit ' + JSON.stringify(fit.bad.slice(0, 3)));
await page.click('.pk-preview-close');
await settle(page, 200);
eq(await previewPages(page, 'tent'), 12, 'table tents: one page each for twelve entries');
fit = await frameFit(page, '.apl-tent');
eq(fit.n, 24, 'two halves per entry');
eq(fit.bad.length, 0, 'every line of every tent stays inside its card ' + JSON.stringify(fit.bad.slice(0, 3)));
eq(await page.evaluate(() => document.querySelector('dialog.pk-preview iframe').contentDocument.querySelectorAll('.apl-tent.tent-top').length), 12, 'the top half is the upside-down one');
await page.click('.pk-preview-close');
ok(await page.isVisible('#placardQrWrap') === false, 'the QR box is only offered on Placard');
const axe = await a11yScan(page);
eq(axe.length, 0, 'axe: nothing serious on the page ' + JSON.stringify(axe.slice(0, 2)));
let printedAs = null;
await page.evaluate(() => { window.print = function () { window.__mode = document.getElementById('printArea').className; }; });
await page.click('#printBtn');
printedAs = await page.evaluate(() => window.__mode);
eq(printedAs, 'print-only mode-kit active', 'printing a tent puts the area in kit mode while the browser prints');
eq(await page.$eval('#printArea', a => a.className), 'print-only mode-kit active', 'and leaves it showing until the print dialog is done');
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
eq(await page.$eval('#printArea', a => a.className) + '|' + await page.$eval('#kitArea', a => a.children.length), 'print-only|0', 'then puts it back and clears the cards');
await page.close();

/* ---- the slideshow ---- */
page = await open();
eq(await page.$$eval('#slView img', i => i.length), 1, 'one picture at a time');
eq(await page.textContent('#slCount'), '1 of 6', 'six of the twelve entries have a photo');
let capt = () => page.textContent('#slView .sl-caption');
eq(await capt(), 'Piece 1 · Charcoal', 'the caption is the title and the medium');
await page.click('#slNext');
eq(await capt(), 'Piece 3 · Charcoal', 'next skips the entry with no photo');
await page.click('#slPrev'); await page.click('#slPrev');
eq(await page.textContent('#slCount'), '6 of 6', 'back from the first wraps to the last');
ok(!(await page.$eval('#slideStage', e => e.innerText + e.innerHTML)).includes('Zelda'), 'the artist is nowhere on the slideshow');
await page.selectOption('#slAuto', '5');
const before = await capt();
await page.waitForTimeout(5600);
ok((await capt()) !== before, 'auto-advance moves on after 5 seconds');
await page.selectOption('#slAuto', '0');
// fullscreen, at 1280x720
await page.click('#slFullBtn');
await settle(page, 450);
ok(await page.$eval('#slideStage', e => e.classList.contains('is-fullscreen')), 'the button puts the slideshow on screen');
const m = await page.evaluate(() => {
  const st = document.getElementById('slideStage');
  const small = [];
  st.querySelectorAll('button, select, label, .sl-caption, .sl-count').forEach(n => { const f = parseFloat(getComputedStyle(n).fontSize); if (f < 23.99) small.push(n.id + n.className + ':' + f); });
  const img = st.querySelector('.sl-img').getBoundingClientRect();
  return { small, imgH: Math.round(img.height), vh: innerHeight, scroll: [st.scrollHeight, st.clientHeight], overflowX: st.scrollWidth > st.clientWidth,
    cap: st.querySelector('.sl-caption').getBoundingClientRect().bottom, bar: st.querySelector('.sl-bar').getBoundingClientRect().bottom, imgTop: img.top };
});
eq(m.small.length, 0, 'slideshow text is 24 px or more at 1280x720: ' + JSON.stringify(m.small));
ok(m.imgH <= m.vh * 0.8 + 1, `the photo is at most 80% of the screen height (${m.imgH} of ${m.vh})`);
ok(m.scroll[0] <= m.scroll[1] + 1 && !m.overflowX && m.cap <= m.vh && m.imgTop >= m.bar - 1, 'bar, photo and caption fit the screen without overlapping ' + JSON.stringify(m));
await page.keyboard.press('ArrowRight');
eq(await page.textContent('#slCount'), '2 of 6', 'the right arrow goes on');
await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
eq(await page.textContent('#slCount'), '6 of 6', 'the left arrow goes back');
const axe2 = await a11yScan(page, { include: '#slideStage' });
eq(axe2.length, 0, 'axe: nothing serious on the slideshow ' + JSON.stringify(axe2.slice(0, 2)));
await page.keyboard.press('f');
await settle(page, 400);
ok(!(await page.$eval('#slideStage', e => e.classList.contains('is-fullscreen'))), 'F leaves it');
await page.close();

page = await open({ refuse: true });
await page.click('#slFullBtn');
await settle(page, 300);
ok(await page.$eval('#slideStage', e => e.classList.contains('stage-fallback')), 'refused fullscreen: the fallback');
await page.keyboard.press('Escape');
await settle(page, 300);
ok(!(await page.$eval('#slideStage', e => e.classList.contains('is-fullscreen'))), 'Esc leaves it');
await page.close();

page = await open({ pf: PF([{ id: 'a', title: 'Bare', artist: 'Zed', description: '', image: '', medium: '', size: '' }]) });
ok((await page.textContent('#slView')).includes('No entry has a photo yet'), 'with no photos the slideshow says so');
ok(await page.isDisabled('#slNext'), 'and has nowhere to go');
await page.close();

/* ---- 360 px ---- */
page = await open({ width: 360, height: 800 });
await page.selectOption('#layoutSelect', 'placard');
const wide = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(wide[0] <= wide[1], `360 px: no sideways scroll (${wide.join(' > ')})`);
eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
await page.close();

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
