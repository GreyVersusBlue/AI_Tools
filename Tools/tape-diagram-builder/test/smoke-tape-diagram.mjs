// smoke-tape-diagram.mjs — the page of 122 Tape Diagram Builder (M20), driven in Chromium.
//
//   node Tools/tape-diagram-builder/test/smoke-tape-diagram.mjs   (npm run test:tape-diagram)
//
// Pins: a first visit stores nothing; the ratio example draws two parts with one divider; dragging the
// divider with the pointer and pressing Left / Right on it re-split 3 : 5 as 4 : 4 and back (whole units
// only, never under one unit); the steps are hidden until asked for, name 15 and 25 after returning to
// 3 : 5, and are hidden again by an edit; the comparison example has two tapes and no divider on a fixed
// amount; a reload keeps the diagram (tapes_working_v1) and Clear empties it and the key; typed text
// reaches the picture as text, never markup; print (print() stubbed) builds one .pk-page with the problem,
// the picture and the steps when shown, a blank sheet has three boxes, Preview pages opens the kit's
// dialog; 360 px has no sideways scroll; axe finds nothing serious in light and dark; no console errors.
// Nothing was printed on paper.
//
// Port 8996. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8996;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/122-tape-diagram-builder.html`;
const KEY = 'tapes_working_v1';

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
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed && !sessionStorage.getItem('td-seeded')) { localStorage.setItem('tapes_working_v1', seed); sessionStorage.setItem('td-seeded', '1'); }
  }, [!!opts.dark, opts.seed || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
const load = async (page, id) => { await page.selectOption('#exampleSelect', id); await page.click('#exampleBtn'); await settle(page, 60); };
const units = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).tapes[0].segments.map(s => s.units), KEY);
const stepsText = page => page.$$eval('#stepsList li', n => n.map(x => x.textContent).join(' | '));

/* ---------- a first visit, the ratio example, dividers ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$$eval('.td-divider', n => n.length), 1, 'the blank tape has one divider');
  await load(page, 'ratio');
  eq(await units(page), [3, 5], 'the ratio example is 3 : 5');
  eq(await page.$$eval('.td-divider', n => n.length), 1, 'one divider on the ratio tape');
  ok(await page.isHidden('#stepsBox'), 'the steps are hidden at first');
  eq(await page.$eval('#stepsBtn', b => b.getAttribute('aria-expanded')), 'false', 'the steps button says collapsed');

  // keyboard: Right moves it one unit, Left moves it back
  await page.focus('.td-divider');
  await page.keyboard.press('ArrowRight');
  eq(await units(page), [4, 4], 'Right arrow on the divider re-splits 4 : 4');
  ok(await page.evaluate(() => document.activeElement.classList.contains('td-divider')), 'the divider keeps focus after a move');
  eq(await page.$eval('.td-divider', d => d.getAttribute('aria-valuenow')), '4', 'aria-valuenow follows');
  await page.keyboard.press('ArrowLeft');
  eq(await units(page), [3, 5], 'Left arrow returns it to 3 : 5');
  await page.keyboard.press('Home');
  eq(await units(page), [1, 7], 'Home stops at one unit');
  await page.keyboard.press('ArrowLeft');
  eq(await units(page), [1, 7], 'and cannot go under one unit');
  await page.keyboard.press('End');
  eq(await units(page), [7, 1], 'End stops at one unit on the right');

  // pointer: drag the grip to the middle of the tape
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  eq(await units(page), [3, 5], 'back to 3 : 5 by keys');
  const box = await page.evaluate(() => {
    const g = document.querySelector('.td-divider .grip').getBoundingClientRect();
    const rects = [...document.querySelectorAll('#svg rect')].filter(r => r.getAttribute('stroke') === '#16202e' && r.getAttribute('fill') === 'none');
    const a = rects[0].getBoundingClientRect(), b = rects[1].getBoundingClientRect();
    return { gx: g.left + g.width / 2, gy: g.top + g.height / 2, left: a.left, right: b.right };
  });
  const mid = box.left + (box.right - box.left) / 2;
  await page.mouse.move(box.gx, box.gy);
  await page.mouse.down();
  await page.mouse.move(mid - 3, box.gy, { steps: 6 });
  await page.mouse.up();
  eq(await units(page), [4, 4], 'dragging the divider to the middle re-splits 4 : 4');
  await page.mouse.move(await page.evaluate(() => document.querySelector('.td-divider .grip').getBoundingClientRect().left + 14), box.gy);
  await page.mouse.down();
  await page.mouse.move(box.left - 200, box.gy, { steps: 6 });
  await page.mouse.up();
  eq(await units(page), [1, 7], 'dragging past the left end stops at one unit');
  await page.focus('.td-divider');
  await page.keyboard.press('End'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  eq(await units(page), [3, 5], 'back to 3 : 5');

  // steps
  await page.click('#stepsBtn');
  ok(await page.isVisible('#stepsBox'), 'Show solution steps shows the list');
  const st = await stepsText(page);
  ok(/Red: 3 × 5 = 15/.test(st) && /Blue: 5 × 5 = 25/.test(st), 'the steps name 15 and 25: ' + st);
  eq(await page.$eval('#stepsBtn', b => b.getAttribute('aria-expanded')), 'true', 'the steps button says expanded');
  const under = await page.$$eval('#svg text', n => n.map(t => t.textContent));
  ok(under.includes('15') && under.includes('25'), 'the values 15 and 25 are drawn under the parts');
  await page.focus('.td-divider'); await page.keyboard.press('ArrowRight');
  ok(await page.isHidden('#stepsBox'), 'an edit hides the steps again');
  await page.keyboard.press('ArrowLeft');

  // reload keeps the diagram
  const sv = await stored(page);
  eq(Object.keys(sv), [KEY], 'only tapes_working_v1 is stored');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  eq(await page.inputValue('#problemInput'), 'The ratio of red to blue marbles is 3 : 5. There are 40 marbles. How many of each?', 'a reload keeps the problem');
  eq(await units(page), [3, 5], 'a reload keeps the split');
  ok(await page.isHidden('#stepsBox'), 'a reload keeps the steps hidden');

  // Clear
  await page.click('#clearBtn');
  eq(await stored(page), {}, 'Clear removes the key');
  eq(await page.inputValue('#problemInput'), '', 'Clear empties the problem');
  eq(await page.$$eval('#tapes .tape-card', n => n.length), 1, 'Clear leaves one tape');
  eq(await page.$$eval('#svg text', n => n.map(t => t.textContent)), ['?'], 'Clear leaves only the bracket\u2019s question mark on the picture');
  await page.close();
}

/* ---------- the other examples, typed text, a fixed amount ---------- */
{
  const page = await open();
  await load(page, 'comparison');
  eq(await page.$$eval('#tapes .tape-card', n => n.length), 2, 'the comparison has two tapes');
  eq(await page.$$eval('.td-divider', n => n.length), 0, 'no divider on one-unit parts or a fixed amount');
  await page.click('#stepsBtn');
  const st = await stepsText(page);
  ok(/Ana: 20 \+ 12 = 32/.test(st) && /Total: 20 \+ 32 = 52/.test(st), 'comparison steps: ' + st);
  await load(page, 'whole');
  await page.click('#stepsBtn');
  ok(/Class: 12 \+ 18 = 30/.test(await stepsText(page)), 'find the whole: 30');
  await load(page, 'discount');
  await page.click('#stepsBtn');
  ok(/\$45/.test(await stepsText(page)), 'discount: $45');
  await load(page, 'percent');
  eq(await units(page), [7, 13], 'percent: 7 and 13 units');
  // under-determined
  await page.fill('#knownValue', '');
  await page.click('#stepsBtn');
  ok(/Cannot solve/.test(await stepsText(page)), 'no known amount says cannot solve');
  // typed text is text, not markup
  await page.fill('#problemInput', '<img src=x onerror="window.__x=1"> & <b>bold</b>');
  await settle(page, 50);
  eq(await page.$eval('#problemShow', n => n.textContent), '<img src=x onerror="window.__x=1"> & <b>bold</b>', 'the problem is shown as typed');
  eq(await page.$$eval('#problemShow *', n => n.length), 0, 'no markup from the problem text');
  await page.fill('#totalLabel', '<b>?</b>');
  eq(await page.$$eval('#svg b', n => n.length), 0, 'no markup from a bracket label');
  eq(await page.evaluate(() => window.__x), undefined, 'nothing ran');
  // add and remove
  await page.click('#addTapeBtn');
  eq(await page.$$eval('#tapes .tape-card', n => n.length), 2, 'Add tape');
  await page.click('#tapes .tape-card:nth-of-type(2) button[aria-label^="Add a part"]');
  eq(await page.$$eval('#tapes .tape-card:nth-of-type(2) .part', n => n.length), 2, 'Add a part');
  await page.close();
}

/* ---------- printing ---------- */
{
  const page = await open();
  await load(page, 'ratio');
  await page.click('#printBtn');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print()');
  eq(await page.$$eval('#printArea .pk-page', n => n.length), 1, 'one .pk-page');
  eq(await page.$$eval('#printArea svg', n => n.length), 1, 'the picture is on it');
  ok((await page.$eval('#printArea', n => n.textContent)).includes('The ratio of red to blue'), 'the problem text is on it');
  eq(await page.$$eval('#printArea .td-page li', n => n.length), 0, 'no steps while they are hidden');
  eq(await page.$$eval('#printArea svg [class="td-divider"]', n => n.length), 0, 'no dividers on paper');
  await page.click('#stepsBtn');
  await page.click('#printBtn');
  ok(/15/.test(await page.$eval('#printArea .td-page ol', n => n.textContent)), 'the steps print when shown');
  await page.check('#modeBlank');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .td-box', n => n.length), 3, 'a blank sheet has three boxes');
  eq(await page.$$eval('#printArea svg', n => n.length), 0, 'and no picture');
  const pdf = await page.pdf({ preferCSSPageSize: true });
  eq((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1, 'one PDF page');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[open]');
  ok(true, 'Preview pages opens the kit’s dialog');
  await page.keyboard.press('Escape');
  // the saved picture is a PNG download
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#snapBtn')]);
  eq(dl.suggestedFilename(), 'tape-diagram.png', 'Save picture downloads tape-diagram.png');
  await page.close();
}

/* ---------- phone width, projector, axe ---------- */
{
  const page = await open({ width: 360, height: 740 });
  await load(page, 'comparison');
  await page.click('#stepsBtn');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '360 px: no sideways scroll');
  await page.close();
}
for (const dark of [false, true]) {
  const page = await open({ dark });
  for (const id of ['ratio', 'comparison']) {
    await load(page, id);
    await page.click('#stepsBtn');
    eq((await a11yScan(page)).map(x => x.id), [], `${dark ? 'dark' : 'light'} ${id}: axe finds nothing serious`);
    await page.click('#stepsBtn');
  }
  await page.close();
}
{
  const page = await open({ width: 1280, height: 720 });
  await load(page, 'ratio');
  await page.click('#stageBtn');
  await settle(page, 200);
  ok(await page.$eval('#stageArea', n => n.classList.contains('is-fullscreen')), 'fullscreen');
  ok(await page.$eval('#problemShow', n => parseFloat(getComputedStyle(n).fontSize) >= 28), 'the problem is 28px or more on the projector');
  await page.keyboard.press('s');
  ok(await page.isVisible('#stepsBox'), 'S shows the steps on the projector');
  await page.keyboard.press('f');
  await page.close();
}

eq(problems, [], 'no console errors');
console.log(`smoke-tape-diagram: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
