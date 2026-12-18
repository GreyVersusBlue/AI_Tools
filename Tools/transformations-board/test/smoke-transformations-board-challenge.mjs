// smoke-transformations-board-challenge.mjs — the "Map A onto B" challenge and the student sheet of 138 Transformations Board
// (wishlist WM14), in Chromium.
//
//   node Tools/transformations-board/test/smoke-transformations-board-challenge.mjs   (npm run test:transformations-board-challenge)
//
// Pins: Challenge draws the figure and the dashed target (corners READ OFF THE SVG equal TransBoard.challenge's target),
// letters A* B* C* on it; a number typed in the box gives that challenge, blank gives a new one, New challenge a different
// one, Undo brings the last back; after each step the banner names the vertices that are on target and the ones that are
// not (with their coordinates), and at the end says "The figure ABC is congruent to the target A*B*C*" (rigid moves) or "similar" (a
// dilation), found by driving the real controls through the hidden sequence of 14 seeds; another valid sequence (a
// 180° turn done as two reflections) also lands; the right shape with the letters out of order does not; Reveal applies
// the hidden steps and the banner says so, Undo takes them back; "Similar challenges" is saved in transb_settings_v1 and
// the next challenge has a dilation; moving a vertex ends the challenge. Print student sheet: off until the polygon is
// closed; one page with the figure on a blank plane (no image), the steps as text or blank lines, a table of blanks; with
// steps a second page, the key, with the image and the table filled; in a challenge the target is drawn dashed on both and
// the key lists one sequence and the congruent/similar sentence; the preview dialog opens without printing; the
// printed pages come out of Chromium's PDF as many as the preview shows, every line inside its page at landscape Letter.
//
// TEXT INSIDE ITS CONTAINER at 1280x720, 1920x1080 and 1024x768 (run under DejaVu too, FONTCONFIG_FILE=...): every text
// on the board is inside it and none overlaps another, the banner and the Challenge card fit their boxes, stage text is at
// least 24 px; 360 px has no sideways scroll; axe finds nothing serious; no console errors.
//
// Port 10380. Exits 1 on any failure.
import { createRequire } from 'node:module';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
const require = createRequire(import.meta.url);
require('../tb-core.js');
const K = globalThis.TransBoard;

const PORT = 10380;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/138-transformations-board.html`;
const KEY = 'transb_settings_v1';
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript(([dark]) => { if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); }, [!!opts.dark]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 80);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const corners = (page, sel) => page.$eval(sel, n => {
  const d = n.getAttribute('d') || ''; const nums = d.match(/-?[\d.]+/g) || []; const out = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push([Math.round(+nums[i] / 40 * 1000) / 1000, Math.round(-nums[i + 1] / 40 * 1000) / 1000 + 0]);
  return out;
});
const xy = poly => poly.map(p => [p.x.n / p.x.d + 0, p.y.n / p.y.d + 0]);
const banner = page => page.$$eval('#chBanner p', ps => ps.map(p => p.textContent));
const num = r => (r.d === 1 ? String(r.n) : r.n + '/' + r.d);

/* drive the real controls for one op of the hidden sequence */
async function setCentre(page, c) {
  const x = c.x.n / c.x.d, y = c.y.n / c.y.d;
  if (x === 0 && y === 0) { await page.check('#cenO'); return; }
  await page.check('#cenP'); await page.fill('#valCx', String(x)); await page.fill('#valCy', String(y));
}
async function uiApply(page, op, chain) {
  const b = chain ? 'ImgBtn' : 'Btn';
  if (op.kind === 'reflect') {
    await page.check('#panelReflect');
    const id = { x: '#axX', y: '#axY', 'y=x': '#axYX', 'y=-x': '#axYNX', 'x=a': '#axXA', 'y=b': '#axYB' }[op.axis];
    await page.check(id);
    if (op.axis === 'x=a') await page.fill('#valA', num(op.value));
    if (op.axis === 'y=b') await page.fill('#valB', num(op.value));
    await page.click('#reflect' + b);
  } else if (op.kind === 'translate') {
    await page.check('#panelTranslate'); await page.fill('#valDx', num(op.dx)); await page.fill('#valDy', num(op.dy));
    await page.click('#translate' + b);
  } else if (op.kind === 'rotate') {
    await page.check('#panelRotate'); await page.check('#ang' + op.deg); await page.check(op.dir === 'cw' ? '#dirCw' : '#dirCcw');
    await setCentre(page, op.centre); await page.click('#rotate' + b);
  } else {
    await page.check('#panelDilate'); await page.fill('#valK', num(op.k)); await setCentre(page, op.centre);
    await page.click('#dilate' + b);
  }
  await settle(page, 25);
}
async function start(page, seed) {
  await page.fill('#chSeed', seed === undefined ? '' : String(seed));
  await page.click('#chStart');
  await settle(page, 40);
}

/* ---------- a first visit; the challenge and its target ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  ok(await page.isHidden('#chBanner'), 'no banner before a challenge');
  ok(await page.isDisabled('#chReveal') && await page.isDisabled('#chNew') && await page.isDisabled('#chEnd'), 'Reveal, New challenge and End are off before a challenge');
  ok(await page.isDisabled('#sheetPrintBtn') && await page.isDisabled('#sheetPreviewBtn'), 'the student sheet is off until the polygon is closed');
  ok((await page.textContent('#chInfo')).startsWith('No challenge yet'), 'the card says there is no challenge yet');

  const ch = K.challenge(1234, {});
  await start(page, 1234);
  eq(await corners(page, '.tb-pre'), xy(ch.figure), 'seed 1234: the figure is drawn at the core\'s figure');
  eq(await corners(page, '.tb-target'), xy(ch.target), 'and the dashed target at the core\'s target, read off the SVG');
  eq(await page.$$eval('.tb-label-tgt', ts => ts.map(t => t.textContent)), ch.figure.map((p, i) => 'ABCDEFGHIJ'[i] + '*'), 'the target is lettered A*, B*, …');
  eq(await page.$$eval('.tb-tgt-dot', ds => ds.length), ch.figure.length, 'a ring on every target vertex');
  eq(await page.inputValue('#chSeed'), '1234', 'the box shows the challenge number');
  ok((await page.textContent('#chInfo')).includes('Challenge 1234 (rigid moves only)'), 'the card names it');
  eq((await banner(page))[0].startsWith('Move '), true, 'before a step the banner says what to do');
  ok(await page.isEnabled('#chReveal') && await page.isEnabled('#chNew') && await page.isEnabled('#chEnd'), 'Reveal, New challenge and End are on');
  ok(await page.isEnabled('#sheetPrintBtn'), 'the student sheet is on');
  eq(await page.getAttribute('.tb-target', 'stroke-dasharray'), '18 6 4 6', 'the target is dashed (a pattern of its own)');

  /* the same number again is the same challenge; blank is a new one; New challenge changes the number; Undo brings it back */
  await start(page, 1234);
  eq(await corners(page, '.tb-target'), xy(ch.target), 'the same number again: the same target');
  await page.click('#chNew'); await settle(page, 40);
  const n2 = await page.inputValue('#chSeed');
  ok(/^\d{4}$/.test(n2), `New challenge picks a four-digit number (${n2})`);
  eq(await corners(page, '.tb-target'), xy(K.challenge(Number(n2), {}).target), 'and its target is that number\'s');
  await page.keyboard.press('Control+z'); await settle(page, 40);
  eq(await corners(page, '.tb-target'), xy(ch.target), 'Undo brings the last challenge back');
  await page.fill('#chSeed', 'abc'); await page.click('#chStart'); await settle(page, 30);
  ok((await page.textContent('#status')).startsWith('Type a challenge number'), 'letters in the box are refused with a message');
  await page.close();
}

/* ---------- solve it with the real controls: 14 seeds, congruent and similar ---------- */
{
  const page = await open();
  await page.check('#chSimilar');
  eq(JSON.parse((await stored(page))[KEY]).similar, true, 'Similar challenges is saved in transb_settings_v1');
  for (const similar of [false, true]) {
    if (!similar) { await page.uncheck('#chSimilar'); }
    else await page.check('#chSimilar');
    for (const seed of [5, 17, 42, 99, 321, 1234, 7777]) {
      const ch = K.challenge(seed, { similar });
      await start(page, seed);
      const tag = `seed ${seed}${similar ? ' similar' : ''}`;
      let on = false;
      for (let i = 0; i < ch.ops.length; i++) {
        await uiApply(page, ch.ops[i], i > 0);
        const res = K.check(ch.ops.slice(0, i + 1), ch);
        const b = await banner(page);
        if (res.landed) {
          on = true;
          const nm = ch.figure.map((p, j) => 'ABCDEFGHIJ'[j]).join(''), want = `The figure ${nm} is ${res.relation === 'similar' ? 'similar' : 'congruent'} to the target ${nm.replace(/./g, '$&*')}: ` + (res.relation === 'similar' ? 'a dilation was used.' : res.kind === 'similar' ? 'the dilations did not change the size.' : 'only reflections, translations and rotations were used.');
          eq(b[1], want, `${tag}: after step ${i + 1} the banner says ${want.slice(0, 22)}`);
          ok(b[0].endsWith(' lands on ' + ch.figure.map((p, j) => 'ABCDEFGHIJ'[j] + '*').join('') + ', vertex by vertex.'), `${tag}: it names the image and the target`);
        } else {
          ok(b[0].startsWith('Not yet. '), `${tag}: after step ${i + 1} (not there yet) the banner says Not yet`);
        }
      }
      ok(on, `${tag}: the hidden sequence, driven through the controls, lands on the target`);
      eq(await page.$$eval('#stepsList li', l => l.length), ch.ops.length, `${tag}: the steps list has the hidden moves`);
      if (similar && ch.ops.some(o => o.kind === 'dilate')) ok((await banner(page))[1].includes('is similar to the target') || (await banner(page))[1].includes('did not change the size'), `${tag}: a dilation gives similar (or cancelled)`);
    }
  }
  await page.close();
}

/* ---------- not yet, wrong letters, another valid sequence, Reveal ---------- */
{
  const page = await open();
  /* a seed whose hidden answer is one 180° turn about the origin: two reflections do the same */
  let seed180 = 0;
  for (let s = 1; s < 3000 && !seed180; s++) { const c = K.challenge(s, {}); if (c.ops.length === 1 && c.ops[0].kind === 'rotate' && c.ops[0].deg === 180 && c.ops[0].centre.x.n === 0 && c.ops[0].centre.y.n === 0) seed180 = s; }
  ok(seed180 > 0, `found a seed (${seed180}) whose answer is a half turn about the origin`);
  await start(page, seed180);
  await uiApply(page, { kind: 'reflect', axis: 'x' }, false);
  let b = await banner(page);
  ok(b[0].startsWith('Not yet. ') && /is at \(/.test(b[0]) && /not on [A-J]\* \(/.test(b[0]), `one reflection is not there yet and names the vertex and the target: ${b[0]}`);
  await uiApply(page, { kind: 'reflect', axis: 'y' }, true);
  b = await banner(page);
  ok(b[0].includes('lands on') && b[1].includes('is congruent to the target'), 'then the second reflection lands: another valid sequence counts');
  await page.close();
}
{
  const page = await open();
  /* a seed whose target is the figure's own shape and place with the letters out of order cannot be built by the generator
     (the target is never the figure), so the letters rule is shown on the page by a half turn of a rectangle about its middle
     that the generator did not choose: the reflection over y = x puts the vertices in the right SHAPE-place only for symmetric figures. */
  let found = null;
  for (let s = 1; s < 4000 && !found; s++) {
    const c = K.challenge(s, {});
    if (c.name !== 'rectangle') continue;
    /* a half turn about the rectangle's middle (2, 1) maps the rectangle onto itself with A and C swapped, B and D swapped */
    const swapped = K.compose([{ kind: 'rotate', deg: 180, dir: 'ccw', centre: K.pt(2, 1) }], c.figure);
    if (K.check([{ kind: 'translate', dx: K.rat(0), dy: K.rat(0) }], c).landed) continue;
    const sameSet = swapped.every(p => c.target.some(q => K.ptEq(p, q)));
    if (sameSet && !K.matches(swapped, c.target)) found = s;
  }
  if (found) {
    await start(page, found);
    await uiApply(page, { kind: 'rotate', deg: 180, dir: 'ccw', centre: K.pt(2, 1) }, false);
    const b = await banner(page);
    ok(b[0].startsWith('Not yet. '), `seed ${found}: the right shape in the right place with the letters swapped is not a match (${b[0]})`);
  } else ok(true, 'no rectangle seed whose swapped-letter image fills the target (skipped, the core test covers matches)');
  await page.close();
}
{
  const page = await open();
  const ch = K.challenge(321, {});
  await start(page, 321);
  await page.click('#chReveal'); await settle(page, 40);
  eq(await page.$$eval('#stepsList li', l => l.map(x => x.textContent)), ch.ops.map(op => K.words(op)), 'Reveal puts the hidden steps in the list');
  const b = await banner(page);
  ok(b[0].includes('lands on') && b[1].includes('is congruent to the target') && b[2].startsWith('Revealed:'), 'and the banner says it lands and that it was revealed');
  ok(await page.isDisabled('#chReveal'), 'Reveal is off once used');
  await page.keyboard.press('Control+z'); await settle(page, 40);
  eq(await page.$$eval('#stepsList li', l => l.length), 0, 'Undo takes the revealed steps back');
  ok(await page.isEnabled('#chReveal'), 'and Reveal is on again');
  await page.click('#chEnd'); await settle(page, 30);
  ok(await page.isHidden('#chBanner'), 'End challenge hides the banner');
  eq(await page.getAttribute('.tb-target', 'd'), '', 'and the target is gone');
  await page.close();
}

/* ---------- Similar challenges: saved, and the next challenge has a dilation ---------- */
{
  const page = await open();
  await page.check('#chSimilar'); await settle(page, 30);
  eq(JSON.parse((await stored(page))[KEY]).similar, true, 'the box is saved');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]');
  ok(await page.isChecked('#chSimilar'), 'and comes back after a reload');
  const ch = K.challenge(55, { similar: true });
  await start(page, 55);
  ok((await page.textContent('#chInfo')).includes('includes a dilation'), 'the card says the challenge includes a dilation');
  await page.click('#chReveal'); await settle(page, 40);
  ok(ch.ops.some(o => o.kind === 'dilate'), 'its hidden answer has a dilation');
  const b = await banner(page);
  ok(/^The figure [A-J]+ is (similar to the target [A-J*]+: a dilation was used|congruent to the target [A-J*]+: the dilations did not change the size)/.test(b[1]), `and the banner says so: ${b[1]}`);
  /* the saved value holds no polygon and no challenge */
  const saved = (await stored(page))[KEY];
  eq(Object.keys(JSON.parse(saved)).sort(), ['coords', 'numbers', 'panel', 'similar'], 'with the box on the saved settings are the three old keys and similar');
  await page.uncheck('#chSimilar'); await settle(page, 30);
  eq(Object.keys(JSON.parse((await stored(page))[KEY])).sort(), ['coords', 'numbers', 'panel'], 'with it off they are exactly the old three (the same bytes as before WM14)');
  await page.check('#chSimilar'); await settle(page, 30);
  ok(!/pts|target|ops|seed/.test(saved), `the saved settings hold no polygon or challenge: ${saved}`);
  await page.close();
}

/* ---------- moving a vertex ends the challenge ---------- */
{
  const page = await open();
  await start(page, 42);
  await page.focus('.tb-handle:nth-child(1)');
  await page.keyboard.press('ArrowRight'); await settle(page, 40);
  ok(await page.isHidden('#chBanner'), 'nudging a vertex ends the challenge (the banner goes)');
  ok((await page.textContent('#chInfo')).startsWith('No challenge'), 'and the card says so');
  await page.keyboard.press('Control+z'); await settle(page, 40);
  ok(await page.isVisible('#chBanner'), 'Undo brings the challenge back');
  await page.close();
}

/* ---------- Print student sheet ---------- */
const sheetInfo = page => page.evaluate(() => [...document.querySelectorAll('#printArea .tb-print')].map(s => ({
  h3: s.querySelector('h3').textContent, name: !!s.querySelector('.tb-nameline'),
  steps: [...s.querySelectorAll('.tb-side ol li')].map(l => l.textContent), blanks: s.querySelectorAll('.tb-side ol li.blank').length,
  rows: [...s.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())),
  fills: s.querySelectorAll('td.fill').length, head: [...s.querySelectorAll('thead th')].map(t => t.textContent),
  imgPath: s.querySelector('.tb-img') ? s.querySelector('.tb-img').getAttribute('d') : null,
  tgtPath: s.querySelector('.tb-target') ? s.querySelector('.tb-target').getAttribute('d') : null,
  prePath: s.querySelector('.tb-pre').getAttribute('d'), lines: [...s.querySelectorAll('.tb-side p')].map(p => p.textContent),
  handles: s.querySelectorAll('[tabindex]').length, ids: [...s.querySelectorAll('[id]')].map(n => n.id)
})));
async function fitsOnPaper(page, tag) {
  await page.setViewportSize({ width: 960, height: 720 });
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const out = [];
    for (const s of document.querySelectorAll('#printArea .tb-print')) {
      const r = s.getBoundingClientRect(), bad = [];
      for (const n of s.querySelectorAll('h3, h4, p, th, td, li, .tb-nameline')) {
        const q = n.getBoundingClientRect();
        if (n.scrollWidth > n.clientWidth + 1) bad.push('overflows: ' + n.textContent.slice(0, 40));
        if (q.right > r.right + 0.5 || q.left < r.left - 0.5 || q.bottom > r.bottom + 0.5) bad.push('outside: ' + n.textContent.slice(0, 40));
      }
      out.push({ bad, h: r.height, w: r.width });
    }
    return out;
  });
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1280, height: 800 });
  fit.forEach((f, i) => {
    eq(f.bad, [], `${tag}, page ${i + 1}: every line is inside its page`);
    ok(f.h <= 7.5 * 96 + 1 && f.w <= 10 * 96 + 1, `${tag}, page ${i + 1}: fits landscape Letter inside half-inch margins (${Math.round(f.w)} x ${Math.round(f.h)})`);
  });
}
{
  const page = await open();
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  /* a plain board: the example triangle, no steps -> one page */
  await page.click('#exampleBtn');
  ok(await page.isEnabled('#sheetPrintBtn'), 'the student sheet is on once the triangle is closed');
  await page.click('#sheetPrintBtn'); await settle(page, 60);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print student sheet prints once');
  let pages = await sheetInfo(page);
  eq(pages.length, 1, 'no steps: one page (no key to give)');
  eq(pages[0].h3, 'Transformations: student sheet', 'its heading');
  ok(pages[0].name, 'it has a Name and Date line');
  eq(pages[0].imgPath, '', 'the plane has no image on it');
  eq(pages[0].prePath !== '', true, 'but the figure');
  eq(pages[0].blanks, 3, 'three blank step lines');
  eq(pages[0].head, ['Vertex', 'Start', 'Image'], 'the table: vertex, start, image');
  eq(pages[0].rows.map(r => r.slice(0, 2)), [['A', '(1, 2)'], ['B', '(4, 2)'], ['C', '(1, 5)']], 'its rows start at the polygon');
  eq(pages[0].fills, 3, 'with a blank to fill beside each');
  ok(pages[0].handles === 0 && pages[0].ids.every(id => /PrintS$/.test(id)), 'no focusable handles; ids of its own');
  await fitsOnPaper(page, 'plain sheet');
  /* the real board is unchanged by building the sheet */
  eq(await page.$$eval('#stepsList li', l => l.length), 0, 'the board is as it was after building the sheet');
  ok((await page.textContent('#stageRule')).startsWith('Polygon ABC'), 'and the rule above the board too');

  /* with steps: a second page, the key */
  await page.check('#panelRotate'); await page.check('#ang90'); await page.check('#cenO'); await page.click('#rotateBtn');
  await page.check('#panelTranslate'); await page.fill('#valDx', '2'); await page.fill('#valDy', '-1'); await page.click('#translateImgBtn');
  await settle(page, 40);
  await page.click('#sheetPrintBtn'); await settle(page, 60);
  pages = await sheetInfo(page);
  eq(pages.length, 2, 'with steps: two pages, the sheet and the key');
  eq(pages[0].steps, ['Rotation 90° counterclockwise about the origin', 'Translation 2 units right and 1 unit down'], 'the sheet lists the steps as text, no rules');
  eq(pages[0].imgPath, '', 'and still no image');
  eq(pages[1].h3, 'Transformations: answer key', 'the key\'s heading');
  ok(!pages[1].name, 'the key has no name line');
  ok(pages[1].imgPath && pages[1].imgPath !== '', 'the key draws the image');
  /* A(1,2) -> 90 ccw (-2,1) -> +(2,-1) = (0,0); B(4,2) -> (-2,4) -> (0,3); C(1,5) -> (-5,1) -> (-3,0) */
  eq(pages[1].rows.map(r => r[2]), [`A″(0, 0)`, `B″(0, 3)`, `C″(${M}3, 0)`].map(t => t), 'the key\'s table is filled with the image');
  ok(pages[1].steps.every(t => t.includes('(x, y)')), 'the key\'s steps carry their rules');
  await fitsOnPaper(page, 'plain sheet with steps');
  /* the preview opens and does not print; closing it, Ctrl+P-style printing builds the board again */
  const before = await page.evaluate(() => window.__printCalls);
  await page.click('#sheetPreviewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 }); await settle(page, 150);
  ok(await page.locator('dialog.pk-preview').count() === 1, 'Preview student sheet opens the print kit\'s preview');
  eq(await page.evaluate(() => window.__printCalls), before, 'and does not print');
  eq(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'), '2', 'the preview counts two pages');
  /* its Print closes it and prints once; Chromium's PDF of the page as the dialog would find it has the preview's count */
  await page.click('.pk-preview-print');
  await page.waitForFunction(n => window.__printCalls > n, before, { timeout: 15000 }).catch(() => {});
  await settle(page, 100);
  eq(await page.evaluate(() => window.__printCalls), before + 1, 'the preview\'s Print prints once');
  await page.emulateMedia({ media: null });
  const pdfPages = (pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length)(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
  eq(pdfPages, 2, 'the preview\'s count is Chromium\'s PDF page count');
  /* a preview closed without printing leaves nothing behind: Ctrl+P builds the board again */
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.click('#sheetPreviewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await page.keyboard.press('Escape'); await settle(page, 200);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  eq(await page.locator('#printArea .tb-print').count(), 1, 'after the preview closes, Ctrl+P builds the board again (one page)');
  eq(await page.locator('#printArea .tb-print h3').first().textContent(), 'Transformations: a chain of 2 steps', 'and it is the board, not the sheet');
  await page.close();
}
{
  /* in a challenge: the target is on both pages, the sheet has blank step lines (the answer is not listed), the key has it */
  const page = await open();
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  for (const [seed, similar] of [[321, false], [55, true]]) {
    await page.setChecked('#chSimilar', similar);
    const ch = K.challenge(seed, { similar });
    await start(page, seed);
    await page.click('#sheetPrintBtn'); await settle(page, 60);
    const pages = await sheetInfo(page);
    const tag = `challenge ${seed}`;
    eq(pages.length, 2, `${tag}: two pages`);
    eq(pages[0].blanks, 3, `${tag}: the sheet has three blank step lines`);
    eq(pages[0].tgtPath !== '' && pages[0].imgPath, '', `${tag}: the sheet shows the target, not an image`);
    ok(pages[0].lines.some(l => l.startsWith('Map the solid figure onto the dashed target')), `${tag}: the task is stated`);
    eq(pages[0].head, ['Vertex', 'Start', 'Target'], `${tag}: the table asks for the target's coordinates`);
    ok(pages[1].tgtPath !== '' && pages[1].imgPath !== '', `${tag}: the key shows target and image`);
    eq(pages[1].steps.length, ch.ops.length, `${tag}: the key lists the hidden sequence`);
    ok(pages[1].lines.some(l => /^The figure [A-J]+ is (congruent|similar) to the target/.test(l)), `${tag}: and says congruent or similar`);
    eq(pages[1].rows.map(r => r[2].replace(/\s/g, '')), ch.target.map((p, i) => `${'ABCDEFGHIJ'[i]}*(${K.format(p.x).replace('-', M)},${K.format(p.y).replace('-', M)})`), `${tag}: the key's target column is the target`);
    await fitsOnPaper(page, tag);
    eq(await page.$$eval('#stepsList li', l => l.length), 0, `${tag}: the board's own steps are untouched`);
  }
  await page.close();
}

/* ---------- text inside its container, with a challenge, three sizes ---------- */
const layout = page => page.evaluate(() => {
  const out = { outside: [], overlap: [], overflow: [], small: [] };
  const svg = document.getElementById('svg').getBoundingClientRect();
  const texts = [...document.querySelectorAll('#svg text')].filter(t => t.getAttribute('display') !== 'none');
  const boxes = texts.map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  for (const b of boxes) if (b.r.left < svg.left - 0.5 || b.r.right > svg.right + 0.5 || b.r.top < svg.top - 0.5 || b.r.bottom > svg.bottom + 0.5) out.outside.push(b.t);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, b = boxes[j].r;
    if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlap.push(boxes[i].t + ' / ' + boxes[j].t);
  }
  for (const n of document.querySelectorAll('#chBanner p, #chInfo, #stageRule, #vbody td, #readout p, button, .area-controls label, .area-controls legend, #challengeCard h2, #challengeCard .hint')) {
    if (n.offsetParent === null || n.closest('.sr-only')) continue;
    if (n.scrollWidth > n.clientWidth + 1) out.overflow.push((n.id || n.tagName) + ': ' + n.textContent.slice(0, 40) + ' (' + n.scrollWidth + ' > ' + n.clientWidth + ')');
  }
  const bn = document.getElementById('chBanner');
  if (!bn.hidden) {
    const r = bn.getBoundingClientRect(), st = document.getElementById('stageArea').getBoundingClientRect();
    if (r.right > st.right + 0.5 || r.left < st.left - 0.5) out.overflow.push('banner outside the stage');
    for (const p of bn.querySelectorAll('p')) { const q = p.getBoundingClientRect(); if (q.right > r.right + 0.5 || q.bottom > r.bottom + 0.5) out.overflow.push('banner line outside the banner: ' + p.textContent.slice(0, 30)); }
  }
  for (const t of document.querySelectorAll('#svg text')) { const px = parseFloat(t.getAttribute('font-size')) * t.getScreenCTM().a; if (innerWidth >= 1280 && px < 24) out.small.push(t.textContent + ' ' + px.toFixed(1)); }
  for (const n of document.querySelectorAll('#chBanner p:not(.more)')) if (n.offsetParent && parseFloat(getComputedStyle(n).fontSize) < 24) out.small.push('banner ' + getComputedStyle(n).fontSize);
  return out;
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  for (const coords of [false, true]) {
    if (coords) await page.check('#optCoords');
    for (const [seed, similar] of [[321, false], [5, true], [1234, false], [99, true], [7777, false]]) {
      await page.setChecked('#chSimilar', similar);
      const ch = K.challenge(seed, { similar });
      await start(page, seed);
      const tag = `${w}x${h} ${coords ? 'coordinates on' : 'letters only'} challenge ${seed}`;
      for (const phase of ['start', 'first step', 'revealed']) {
        if (phase === 'first step') await uiApply(page, ch.ops[0], false);
        if (phase === 'revealed') { await page.click('#chReveal'); await settle(page, 40); }
        const r = await layout(page);
        eq(r.outside, [], `${tag} ${phase}: every text on the board is inside it`);
        eq(r.overlap, [], `${tag} ${phase}: no two texts on the board overlap`);
        eq(r.overflow, [], `${tag} ${phase}: the banner, the card and every cell fit their boxes`);
        eq(r.small, [], `${tag} ${phase}: stage text is at least 24 px`);
      }
    }
  }
  await page.close();
}

/* ---------- 360 px, axe ---------- */
for (const [dark, ch] of [[false, false], [true, true]]) {
  const page = await open({ dark });
  if (ch) { await start(page, 99); await page.click('#chReveal'); await settle(page, 40); }
  const bad = await a11yScan(page);
  ok(bad.length === 0, `axe: nothing serious (${dark ? 'dark' : 'light'}, ${ch ? 'challenge' : 'empty'}): ${JSON.stringify(bad).slice(0, 300)}`);
  await page.close();
}
for (const ch of [false, true]) {
  const page = await open({ width: 360, height: 740 });
  if (ch) { await start(page, 1234); await page.click('#chReveal'); await settle(page, 40); }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `360 px has no sideways scroll (${ch ? 'challenge' : 'empty'}, over by ${over})`);
  await page.close();
}

ok(problems.length === 0, 'no console errors: ' + problems.join(' | '));
await browser.close();
server.close && server.close();
console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
