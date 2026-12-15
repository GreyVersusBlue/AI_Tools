// smoke-find-seat-names.mjs — Find your seat never breaks a name inside a word (AI-368, fix for WG24).
//
//   node Tools/seating-chart/test/smoke-find-seat-names.mjs
//
// A full room of 36 desks with long first names (Christopher, Maximilian, Alexandria, Bartholomew,
// Cameron, Emerson...) at 1280x720, 1024x768 and 1920x1080. The type is never under 24 px, a name may
// wrap between two words ("Sam L.") but never inside one ("Camero / n"), and a single word that still
// cannot fit its desk at 24 px is clipped with an ellipsis on one line, not split. Run it under DejaVu as
// well as the default fonts (FONTCONFIG_FILE=...), which is what CI renders with.
/* global addNames, autoAssign, makeGrid -- 005's inline-script functions, called inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9900;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/005-Seating%20Chart%20Generator.html';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };

const FIRST = ['Christopher', 'Maximilian', 'Alexandria', 'Bartholomew', 'Cameron', 'Emerson', 'Sam', 'Sam', 'Isabella', 'Montgomery', 'Evangeline', 'Theodore'];
const NAMES = Array.from({ length: 36 }, (_, i) => `${FIRST[i % FIRST.length]} ${['Lee', 'Kim', 'Stone', 'Rivers', 'Lund', 'Ortega'][Math.floor(i / FIRST.length) * 2 % 6 + (i % 2)]}${i}`);

const server = await serve(PORT);
const browser = await launch();
console.log('Seating Chart Generator — Find your seat: no name is split inside a word');

async function open(width, height, how) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no fullscreen here')); });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 500);
  await page.fill('#nameInput', NAMES.join('\n'));
  await page.evaluate(() => addNames());
  if (how === 'grid') {
    await page.fill('#gridCols', '6'); await page.fill('#gridRows', '6');
    await page.evaluate(() => makeGrid());
  } else {
    page.on('dialog', d => d.accept());
    await page.selectOption('#presetKind', how);
    await page.fill('#presetCount', '36');
    await page.click('#presetBtn');
  }
  await page.evaluate(() => autoAssign());
  await settle(page, 400);
  return page;
}

/** For each named desk: the lines its text really lays out on (grouped by the top of each character's box). */
const lines = page => page.evaluate(() => [...document.querySelectorAll('#findSeatStage .fs-label')].map(d => {
  const tn = d.firstChild, r = document.createRange(), by = [];
  for (let i = 0; i < tn.length; i++) {
    r.setStart(tn, i); r.setEnd(tn, i + 1);
    const b = r.getBoundingClientRect();
    if (!b.width) continue;
    const row = by.find(l => Math.abs(l.top - b.top) < 4) || (by.push({ top: b.top, s: '' }), by[by.length - 1]);
    row.s += tn.data[i];
  }
  const cs = getComputedStyle(d);
  return { text: d.textContent, lines: by.sort((a, b) => a.top - b.top).map(l => l.s.trim()), clip: d.classList.contains('fs-clip'),
    ellipsis: cs.textOverflow === 'ellipsis', nowrap: cs.whiteSpace === 'nowrap', font: parseFloat(cs.fontSize),
    wrap: cs.overflowWrap, wider: d.scrollWidth > d.clientWidth + 1 };
}));

for (const how of ['grid', 'horseshoe']) {
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const page = await open(w, h, how);
    const nDesks = await page.locator('#deskLayer .desk').count();
    ok(nDesks === 36, `${how} ${w}x${h}: 36 desks (${nDesks})`);
    await page.click('#findSeatBtn');
    await settle(page, 400);
    const ds = await lines(page);
    const tag = `${how} ${w}x${h}`;
    ok(ds.length === 36, `${tag}: all 36 names are on the stage (${ds.length})`);
    const split = ds.filter(d => d.lines.join(' ') !== d.text.replace(/\s+/g, ' ').trim());
    ok(!split.length, `${tag}: no name is split inside a word (${split.map(d => d.text + ' -> ' + d.lines.join(' / ')).join('; ')})`);
    ok(ds.every(d => d.wrap === 'normal'), `${tag}: nothing is allowed to break anywhere (overflow-wrap normal)`);
    ok(ds.every(d => d.font >= 24), `${tag}: names are 24 px or more (smallest ${Math.min(...ds.map(d => d.font))})`);
    ok(ds.filter(d => d.clip).every(d => d.ellipsis && d.nowrap && d.lines.length === 1), `${tag}: a word that cannot fit is clipped with an ellipsis on one line`);
    ok(ds.filter(d => !d.clip).every(d => !d.wider), `${tag}: a name that is not clipped fits its desk`);
    console.log(`  ${tag}: font ${ds[0].font}px, ${ds.filter(d => d.clip).length} clipped`);
    await page.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/${how}-36-${w}x${h}.png` : undefined, type: 'png' }).catch(() => {});
    await page.context().close();
  }
}

await browser.close();
server.close();
console.log(`smoke-find-seat-names.mjs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
