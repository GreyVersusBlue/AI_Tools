// smoke-pythagorean.mjs — the page of 098 Pythagorean & Triangle Explorer (M21), driven in Chromium.
//
//   node Tools/pythagorean-explorer/test/smoke-pythagorean.mjs   (npm run test:pythagorean-explorer)
//
// Pins: a first visit draws the 3-4-5 triangle with three true squares (four equal sides and four right
// angles each, of side 3, 4 and 5) and reads "9 + 16 = 25, so c = 5" and "36.9° + 53.1° + 90.0° = 180.0°";
// the 5-12-13 button shows "25 + 144 = 169"; dragging B with the mouse changes the readout and lands on a
// whole unit; the arrow keys move a focused corner one unit, and Shift with an arrow one tenth once
// snapping is off; "Any triangle" hides the squares, frees C, keeps the angle sum at 180.0 while a corner
// is dragged and refuses a flat triangle; Snapshot downloads a PNG; the worksheet: Generate fills the
// sheet and the key, every key answer recomputes from the two numbers drawn on its picture, a kept sheet
// number comes back after a reload with the same sheet, and the page stores only pyth:settings; Print
// worksheet and Print key build the sheets, and Chromium's PDF is one Letter page for 12 problems, two for
// 16 and one for the key; Ctrl+P with no button pressed builds the worksheet; at 360 px wide nothing
// scrolls sideways; axe finds nothing serious, light and dark, on both tabs and in any-triangle mode.
// print() is stubbed.
//
// Port 8812. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8812;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/098-pythagorean-explorer.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1600, height: opts.height || 1000 });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('pyth:settings') === null) localStorage.setItem('pyth:settings', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const readout = page => text(page, '#readout');
const angleSum = page => text(page, '#angleSum');
/* Each square's four side lengths and four corner dot products, from its drawn points. */
const squares = page => page.evaluate(() => [...document.querySelectorAll('#scene polygon.sq')].map(p => {
  const pts = p.getAttribute('points').trim().split(/\s+/).map(s => s.split(',').map(Number));
  const side = (i) => { const a = pts[i], b = pts[(i + 1) % 4]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const dot = (i) => {
    const a = pts[(i + 3) % 4], b = pts[i], c = pts[(i + 1) % 4];
    return (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]);
  };
  return { cls: p.getAttribute('class'), sides: [0, 1, 2, 3].map(side), dots: [0, 1, 2, 3].map(dot) };
}));
function trueSquares(list, want, m) {
  eq(list.map(s => s.cls), ['sq sq-a', 'sq sq-b', 'sq sq-c'], m + ': three squares, on a, b and c');
  list.forEach((s, i) => {
    ok(s.sides.every(x => Math.abs(x - want[i]) < 0.01), `${m}: the square on ${'abc'[i]} has four sides of ${want[i]} (got ${s.sides.map(x => x.toFixed(3))})`);
    ok(s.dots.every(d => Math.abs(d) < 0.01), `${m}: the square on ${'abc'[i]} has four right angles`);
  });
}
const handleCenter = (page, k) => page.$eval(`#handles [data-corner="${k}"] .dot`, c => { const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
const unitPx = page => page.evaluate(() => { const m = document.getElementById('stage').getScreenCTM(); return m.a; });
async function press(page, id) { await page.click('#' + id); await settle(page, 100); }
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const screenSheet = page => page.evaluate(() => [...document.querySelectorAll('#sheetScreen li')].map(li => [...li.querySelectorAll('svg text')].map(t => t.textContent)));
const keyLines = page => page.evaluate(() => [...document.querySelectorAll('#keyScreen li')].map(li => li.querySelector('strong').textContent));

try {
  console.log('098 Pythagorean & Triangle Explorer: squares, readout, drag, keys, any triangle, worksheet, prints, a11y');

  // ---- a first visit: 3-4-5 ----
  {
    const page = await open();
    ok((await readout(page)).includes('9 + 16 = 25, so c = 5'), 'the readout says 9 + 16 = 25, so c = 5');
    eq(await angleSum(page), '36.9° + 53.1° + 90.0° = 180.0°', 'the angle panel adds to 180.0');
    eq(await page.$$eval('#angleList li', l => l.map(x => x.textContent)), ['∠A = 36.9°', '∠B = 53.1°', '∠C = 90.0°'], 'the three angles');
    trueSquares(await squares(page), [3, 4, 5], '3-4-5');
    const areas = await page.$$eval('#scene text.area', t => t.map(x => [...x.querySelectorAll('tspan')].map(s => s.textContent).join(' / ')));
    eq(areas, ['a = 3 / a² = 9', 'b = 4 / b² = 16', 'c = 5 / c² = 25'], 'each square shows its side and its area');
    eq(await page.$eval('#stage', s => s.getAttribute('role')), 'group', 'the stage is a group, not an image, since it holds handles');
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.corner)), ['A', 'B'], 'A and B are sliders; C is fixed');

    // ---- quick buttons ----
    await page.click('#quick button:nth-child(2)'); await settle(page, 100);
    ok((await readout(page)).includes('25 + 144 = 169'), 'the 5-12-13 button shows 25 + 144 = 169');
    trueSquares(await squares(page), [5, 12, 13], '5-12-13');
    ok(/5-12-13|25 \+ 144 = 169/.test(await text(page, '#live')), 'the change is announced');
    await page.click('#quick button:nth-child(4)'); await settle(page, 100);
    ok((await readout(page)).includes('49 + 576 = 625, so c = 25'), 'the 7-24-25 button');
    await page.click('#quick button:nth-child(1)'); await settle(page, 100);

    // ---- drag B with the mouse ----
    const before = await readout(page);
    const [bx, by] = await handleCenter(page, 'B');
    const u = await unitPx(page);
    await page.mouse.move(bx, by);
    await page.mouse.down();
    await page.mouse.move(bx + u * 1.2, by, { steps: 5 });
    await page.mouse.move(bx + u * 2.1, by, { steps: 5 });
    await page.mouse.up();
    await settle(page, 100);
    const after = await readout(page);
    ok(after !== before, `dragging B changes the readout (${after})`);
    ok(after.includes('25 + 16 = 41, so c = √41 ≈ 6.4'), 'B dragged two units right: a = 5, so 25 + 16 = 41, c = √41 ≈ 6.4');
    eq(await page.$eval('#handles [data-corner="B"]', h => h.getAttribute('aria-valuenow')), '5', 'B\'s slider value follows');
    eq((await angleSum(page)).endsWith('= 180.0°'), true, 'the angles still add to 180.0');

    // ---- keys ----
    await page.focus('#handles [data-corner="A"]');
    await page.keyboard.press('ArrowUp'); await settle(page, 50);
    ok((await readout(page)).includes('25 + 25 = 50'), 'ArrowUp on A grows b by one unit');
    await page.keyboard.press('Shift+ArrowUp'); await settle(page, 50);
    ok((await readout(page)).includes('25 + 36 = 61'), 'with snapping on, Shift+ArrowUp still moves a whole unit');
    await page.keyboard.press('ArrowDown'); await settle(page, 50);
    await page.uncheck('#snapBox'); await settle(page, 50);
    await page.focus('#handles [data-corner="B"]');
    await page.keyboard.press('Shift+ArrowRight'); await settle(page, 50);
    eq(await page.$eval('#handles [data-corner="B"]', h => h.getAttribute('aria-valuenow')), '5.1', 'with snapping off, Shift+ArrowRight moves B one tenth');
    ok((await readout(page)).includes('26.01 +'), 'a² of 5.1 is 26.01');
    await page.check('#snapBox'); await settle(page, 50);
    eq(await page.$eval('#handles [data-corner="B"]', h => h.getAttribute('aria-valuenow')), '5', 'turning snapping back on rounds the legs to whole units');

    // ---- any triangle ----
    await page.check('#anyBox'); await settle(page, 100);
    eq((await squares(page)).length, 0, 'any triangle hides the squares');
    eq(await page.$$eval('#handles [role="slider"]', h => h.map(x => x.dataset.corner)), ['A', 'B', 'C'], 'all three corners move');
    const sums = [];
    for (const [k, dx, dy] of [['C', 3, 1], ['A', 4, 2], ['B', -2, 5]]) {
      const [cx, cy] = await handleCenter(page, k);
      const uu = await unitPx(page);
      await page.mouse.move(cx, cy); await page.mouse.down();
      await page.mouse.move(cx + dx * uu, cy - dy * uu, { steps: 6 }); await page.mouse.up(); await settle(page, 60);
      sums.push(await angleSum(page));
    }
    ok(sums.every(s => /= 180\.0°$/.test(s)), `three drags in any-triangle mode: every angle sum is 180.0 (${sums.join(' | ')})`);
    // a flat triangle is refused: put B and C on the bottom edge, then push A down onto it
    const where = k => page.$eval(`#handles [data-corner="${k}"]`, h => h.getAttribute('aria-valuetext'));
    for (const k of ['C', 'B', 'A']) {
      await page.focus(`#handles [data-corner="${k}"]`);
      for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
      await settle(page, 30);
    }
    ok(/, 0\)$/.test(await where('C')) && /, 0\)$/.test(await where('B')), `B and C on the bottom edge (${await where('B')}; ${await where('C')})`);
    ok(/, 1\)$/.test(await where('A')), `A stops one unit above the line through B and C: a flat triangle is refused (${await where('A')})`);
    ok(/= 180\.0°$/.test(await angleSum(page)), 'still a triangle, still 180.0');
    await page.uncheck('#anyBox'); await settle(page, 100);
    eq((await squares(page)).length, 3, 'leaving any triangle brings the squares back');

    // ---- snapshot ----
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
    ok(/^pythagorean-\d+(\.\d)?-\d+(\.\d)?\.png$/.test(dl.suggestedFilename()), `Snapshot downloads a PNG (${dl.suggestedFilename()})`);
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- the worksheet ----
  {
    const page = await open();
    await press(page, 'tabSheet');
    ok(!(await page.$eval('#sheetPanel', p => p.hidden)) && await page.$eval('#explorePanel', p => p.hidden), 'the Worksheet tab shows the worksheet');
    await page.fill('#seedInput', '4242'); await page.press('#seedInput', 'Tab'); await settle(page, 50);
    await page.check('#lockBox');
    await press(page, 'generateBtn');
    const pics = await screenSheet(page);
    const keys = await keyLines(page);
    eq([pics.length, keys.length], [12, 12], 'Generate: 12 problems and 12 key answers');
    let bad = 0;
    pics.forEach((labels, i) => {
      const side = {};
      for (const l of labels) { const m = l.match(/^([abc]) = (?:(\?)|([\d.]+) \w+)$/); if (m) side[m[1]] = m[2] ? null : Number(m[3]); }
      const unknown = Object.keys(side).find(k => side[k] === null);
      const truth = unknown === 'c' ? Math.hypot(side.a, side.b) : Math.sqrt(side.c ** 2 - side[unknown === 'a' ? 'b' : 'a'] ** 2);
      const m = keys[i].match(/^([abc]) ([=≈]) ([\d.]+) (\w+)$/);
      const answer = m && Number(m[3]);
      const wantExact = Math.abs(truth - Math.round(truth)) < 1e-9;
      if (!m || m[1] !== unknown || Math.abs(answer - Math.floor(truth * 10 + 0.5) / 10) > 1e-9 || (m[2] === '=') !== wantExact) {
        bad++; console.log('    problem ' + (i + 1) + ': ' + labels.join(', ') + ' -> ' + keys[i]);
      }
    });
    eq(bad, 0, 'every key answer recomputes from the two numbers drawn on its picture, = when whole and ≈ when rounded');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    await press(page, 'tabSheet');
    eq([await page.$eval('#seedInput', i => i.value), await page.$eval('#lockBox', b => b.checked)], ['4242', true], 'a kept sheet number comes back after a reload');
    eq(await keyLines(page), keys, 'with the same sheet');
    await press(page, 'generateBtn');
    eq(await keyLines(page), keys, 'and Generate with the number kept makes the same sheet again');
    await page.uncheck('#lockBox');
    await press(page, 'generateBtn');
    ok(await page.$eval('#seedInput', i => i.value) !== '4242', 'Generate without keeping the number draws a new sheet');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['pyth:settings'], 'the page stores one key, pyth:settings');
    eq(page.__errs, [], 'no page errors on the worksheet');
    await page.context().close();
  }

  // ---- prints: page counts in Chromium's PDF ----
  for (const [count, want] of [[6, 1], [12, 1], [13, 2], [16, 2]]) {
    const page = await open({ settings: { locked: true, seed: 777, count, kinds: ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth'] } });
    await press(page, 'tabSheet');
    await press(page, 'printSheetBtn');
    const probs = await page.$$eval('#printArea .pt-grid > li', l => l.length);
    eq(probs, count, `${count} problems: all on the printed sheet`);
    eq(await page.evaluate(() => window.__printCalls), 1, `${count} problems: Print worksheet prints`);
    const pdf = await pdfOf(page);
    eq(pdfPages(pdf), want, `${count} problems: Chromium's PDF is ${want} page(s)`);
    eq(mediaBoxes(pdf), ['/MediaBox [0 0 612 792]'], `${count} problems: portrait Letter`);
    await page.emulateMedia({ media: 'screen' });
    await press(page, 'printKeyBtn');
    eq(await page.$$eval('#printArea .pt-key > li', l => l.length), count, `${count} problems: the key has ${count} answers`);
    eq(pdfPages(await pdfOf(page)), 1, `${count} problems: the key is one page`);
    await page.context().close();
  }
  {
    const page = await open();
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea .pt-grid > li', l => l.length), 12, 'Ctrl+P with no button pressed builds the worksheet');
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways on Explore (${over} px over)`);
    await press(page, 'tabSheet');
    const over2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over2 <= 0, `at 360 px nothing scrolls sideways on Worksheet (${over2} px over)`);
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const state of ['explore', 'any', 'sheet']) {
      const page = await open({ dark });
      if (state === 'any') { await page.check('#anyBox'); await settle(page, 50); }
      if (state === 'sheet') { await press(page, 'tabSheet'); await page.click('#keyDetails summary'); await settle(page, 50); }
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${state}, ${dark ? 'dark' : 'light'})`);
      eq(page.__errs, [], `no page errors (${state}, ${dark ? 'dark' : 'light'})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
