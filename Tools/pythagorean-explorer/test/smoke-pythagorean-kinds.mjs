// smoke-pythagorean-kinds.mjs — 098 Pythagorean & Triangle Explorer, the worksheet kinds added by WM16 (AI-468):
// "Is it a right triangle?" (converse), "Distance between two points" and "Special right triangles".
//
//   node Tools/pythagorean-explorer/test/smoke-pythagorean-kinds.mjs   (npm run test:pythagorean-explorer-kinds)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ... (what GitHub CI renders with: DejaVu Sans only)
//
// Pins: a checkbox for each kind that exists and no other; ticking a new kind puts it on the sheet and in the key, and
// every key line recomputes from what is printed (the converse's sides and its yes or no; the distance's two points;
// the special triangle's given side, its angle and the exact answers); an old-kinds sheet keeps its title and rule
// line; on every picture each piece of text is measured in the browser (its box inside the picture, on no other
// text, off the lines of the triangle), on screen and as printed; the printed sheet is nine problems to a page split
// evenly (no page with fewer than four), one Letter page of key, and the paper colour does not show on paper;
// at 360 px nothing scrolls sideways; axe finds nothing serious, light and dark. print() is stubbed.
//
// Port 10960. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10960;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/098-pythagorean-explorer.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];
const NEW = ['converse', 'distance', 'context', 'special'];
const OLD = ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth'];
const num = s => Number(String(s).replace('−', '-'));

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
  await page.click('#tabSheet'); await settle(page, 100);
  return page;
}
const withSettings = (kinds, seed = 5, count = 12) => ({ locked: true, seed, count, kinds });
const cards = page => page.evaluate(() => [...document.querySelectorAll('#sheetScreen li')].map(li => li.querySelector('.ask').textContent));
const keyLines = page => page.evaluate(() => [...document.querySelectorAll('#keyScreen li')].map(li => [li.querySelector('strong').textContent, li.querySelector('.work').textContent]));
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

/* Every <text> of every .tri-pic.lay svg (the pictures the new kinds draw; the old triangle pictures are unchanged) under `root`: its box in the picture's own units, against the viewBox, the other
   texts and the triangle's lines. Run with the element visible (screen), or under print media for the printed copy. */
const measure = (page, root) => page.evaluate(root => {
  const problems = [];
  document.querySelectorAll(root + ' svg.tri-pic.lay').forEach((svg, si) => {
    const vb = svg.viewBox.baseVal;
    const boxes = [...svg.querySelectorAll('text')].map(t => { const b = t.getBBox(); return { s: t.textContent, x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }; });
    boxes.forEach((b, i) => {
      if (b.x0 < vb.x - 0.5 || b.y0 < vb.y - 0.5 || b.x1 > vb.x + vb.width + 0.5 || b.y1 > vb.y + vb.height + 0.5) problems.push(`picture ${si}: "${b.s}" runs out of the picture`);
      for (let j = i + 1; j < boxes.length; j++) {
        const c = boxes[j];
        if (b.x0 < c.x1 - 0.5 && c.x0 < b.x1 - 0.5 && b.y0 < c.y1 - 0.5 && c.y0 < b.y1 - 0.5) problems.push(`picture ${si}: "${b.s}" overlaps "${c.s}"`);
      }
    });
    // a triangle's label never sits on one of its sides (the grid pictures have their own check in the core test)
    const poly = svg.querySelector('polygon.side');
    if (poly) {
      const pts = poly.getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
      boxes.forEach(b => {
        for (let k = 0; k < 3; k++) {
          const [p, q] = [pts[k], pts[(k + 1) % 3]];
          for (let t = 0; t <= 1; t += 0.01) {
            const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
            if (x > b.x0 + 0.5 && x < b.x1 - 0.5 && y > b.y0 + 0.5 && y < b.y1 - 0.5) { problems.push(`picture ${si}: a side runs through "${b.s}"`); t = 2; k = 3; }
          }
        }
      });
    }
  });
  return { n: document.querySelectorAll(root + ' svg.tri-pic.lay').length, problems: [...new Set(problems)] };
}, root);

try {
  console.log('098 Pythagorean & Triangle Explorer: the converse, distance and special-triangle kinds');

  // ---- the kind boxes ----
  {
    const page = await open();
    const have = await page.$$eval('#kindBoxes input', l => l.map(i => i.value));
    const kinds = await page.evaluate(() => window.PythTri.KINDS);
    eq(have, kinds, 'one checkbox for each kind that exists');
    eq(have.slice(0, 4), OLD, 'the four old kinds come first');
    ok(NEW.every(k => have.includes(k)), 'converse, distance, word problems and special each have a checkbox');
    eq(await page.$$eval('#kindBoxes input:checked', l => l.map(i => i.value)), OLD, 'a first visit ticks the four old kinds only');
    eq(await page.$eval('#sheetTitle', e => e.textContent), 'Worksheet: sheet ' + await page.$eval('#seedInput', i => i.value) + ', 12 problems', 'the sheet title as before');
    for (const k of NEW) { await page.check('#kind-' + k); await settle(page, 50); }
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pyth:settings')));
    eq(saved.kinds, [...OLD, ...NEW], 'ticking the new kinds saves them after the old ones');
    for (const k of OLD) await page.uncheck('#kind-' + k);
    await page.uncheck('#kind-converse'); await page.uncheck('#kind-distance'); await page.uncheck('#kind-context');
    eq(await page.$$eval('#kindBoxes input:checked', l => l.map(i => i.value)), ['special'], 'down to one kind');
    await page.click('#kind-special'); await settle(page, 50);
    ok((await page.$eval('#sheetNote', e => e.textContent)).includes('at least one'), 'the last kind cannot be unticked');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['pyth:settings'], 'the page stores one key, pyth:settings');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- old settings (four kinds) look as they did ----
  {
    const page = await open({ settings: withSettings(OLD, 77, 12) });
    eq(await page.evaluate(() => { document.getElementById('printSheetBtn').click(); return document.querySelector('#printArea h3').textContent; }), 'Find the missing side', 'an old-kinds sheet keeps its title');
    eq(await page.$eval('#printArea .pt-rule', e => e.textContent), 'Use a² + b² = c². The legs are a and b; c is the hypotenuse, across from the right angle. The pictures are drawn to scale.', 'and its rule line');
    ok(!(await page.$eval('#printArea .pt-sheet', e => e.classList.contains('tall'))), 'and its twelve-to-a-page cards');
    await page.context().close();
  }

  // ---- every key line recomputes from what is printed ----
  const SEEDS = [3, 41, 586, 9021, 70707];
  for (const kinds of [['converse'], ['distance'], ['context'], ['special'], [...OLD, ...NEW]]) {
    for (const seed of SEEDS) {
      const count = kinds.length === 1 ? 16 : 14;
      const page = await open({ settings: withSettings(kinds, seed, count) });
      const asks = await cards(page), keys = await keyLines(page);
      eq([asks.length, keys.length], [count, count], `${kinds.join('+').slice(0, 30)} seed ${seed}: ${count} problems and ${count} key lines`);
      let bad = 0;
      asks.forEach((ask, i) => {
        const [ans, work] = keys[i];
        let m;
        if ((m = /^A triangle has sides (\d+) (\w+), (\d+) \w+, (\d+) \w+\. Is it a right triangle\?/.exec(ask))) {
          const s = [m[1], m[3], m[4]].map(Number).sort((a, b) => a - b);
          const yes = s[0] * s[0] + s[1] * s[1] === s[2] * s[2];
          if (ans !== (yes ? 'Yes' : 'No') || !work.includes(`${s[2]}² = ${s[2] * s[2]}`) || !work.startsWith(`${s[0]}² + ${s[1]}² = `)) { bad++; console.log('    converse', ask, ans, work); }
        } else if ((m = /^Find the distance between P \((−?\d+), (−?\d+)\) and Q \((−?\d+), (−?\d+)\)\./.exec(ask))) {
          const [x1, y1, x2, y2] = m.slice(1).map(num);
          const d2 = (x2 - x1) ** 2 + (y2 - y1) ** 2, d = Math.sqrt(d2);
          const km = /^PQ = (.+?)(?: ≈ (\d+\.\d))? units$/.exec(ans);
          const tenth = (Math.floor(d * 10 + 0.5 + 1e-9) / 10);
          if (!km || (km[2] ? Number(km[2]) !== tenth : Number(km[1]) !== d) || !work.includes(`${d2}`) ) { bad++; console.log('    distance', ask, ans, work); }
        } else if (/Draw and label a right triangle\./.test(ask)) {
          // a word problem: the work line's numbers are in the question, and the key's answer is the root it works out
          const wm = /(\d+)² ([+−]) (\d+)² = (\d+)/.exec(work), am = /(?:=|≈) (\d+(?:\.\d)?) (\w+)$/.exec(ans);
          const eqm = /a² \+ a² = (\d+)²/.exec(work);
          if (eqm) {
            if (!ask.includes(`${eqm[1]} ${am && am[2]}`) || Math.abs(Number(am[1]) - Number(eqm[1]) / Math.SQRT2) > 0.051) { bad++; console.log('    context equal', ask, ans, work); }
          } else {
            if (!wm || !am) { bad++; console.log('    context', ask, ans, work); return; }
            const x = +wm[1], y = +wm[3], N = +wm[4], plus = wm[2] === '+', root = Math.sqrt(plus ? x * x + y * y : x * x - y * y);
            if ((plus ? x * x + y * y : x * x - y * y) !== N || Math.abs(root - Number(am[1])) > 0.051 || !ask.includes(`${x} ${am[2]}`) || !ask.includes(`${y} ${am[2]}`)) { bad++; console.log('    context', ask, ans, work); }
          }
        } else if ((m = /^In this (45°-45°-90°|30°-60°-90°) triangle, (.+?) is (.+?) (\w+)\. Find x and y exactly/.exec(ask))) {
          const answers = ans.split('; ').map(a => /^([xy]) = (.+?) (?:≈ (\d+\.\d) )?\w+$/.exec(a));
          const given = m[3], g = /^(\d+)?(?:√(\d+))?$/.exec(given);
          const gv = (g[1] ? +g[1] : 1) * (g[2] ? Math.sqrt(+g[2]) : 1);
          const val = t => { const q = /^(\d+)?(?:√(\d+))?(?:\/(\d+))?$/.exec(t); return (q[1] ? +q[1] : 1) * (q[2] ? Math.sqrt(+q[2]) : 1) / (q[3] ? +q[3] : 1); };
          if (answers.length !== 2 || answers.some(a => !a)) { bad++; console.log('    special', ask, ans); return; }
          const [vx, vy] = answers.map(a => val(a[2]));
          // the three sides in the ratios of the family, the given one among them
          const sides = [gv, vx, vy].sort((p, q) => p - q);
          const want = m[1].startsWith('45') ? [1, 1, Math.SQRT2] : [1, Math.sqrt(3), 2];
          const r = sides.map(x => x / sides[0]);
          if (!r.every((x, j) => Math.abs(x - want[j]) < 1e-9)) { bad++; console.log('    special ratio', ask, ans); }
          answers.forEach(a => { if (a[3] !== undefined && Math.abs(Number(a[3]) - Math.floor(val(a[2]) * 10 + 0.5 + 1e-9) / 10) > 1e-9) { bad++; console.log('    special tenth', ask, ans); } });
        }
      });
      eq(bad, 0, `${kinds.join('+').slice(0, 30)} seed ${seed}: every key line recomputes from what is printed`);
      // the pictures on screen
      const scr = await measure(page, '#sheetScreen');
      eq(scr.problems, [], `${kinds.join('+').slice(0, 30)} seed ${seed}: ${scr.n} pictures on screen, every label inside its picture, on no other label and off the sides`);
      await page.context().close();
    }
  }

  // ---- the printed pictures (measured under print media) and the page counts ----
  for (const [count, want] of [[6, 1], [9, 1], [10, 2], [12, 2], [13, 2], [16, 2]]) {
    const page = await open({ settings: withSettings([...OLD, ...NEW], 2026 + count, count) });
    await page.click('#printSheetBtn'); await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, `${count} problems: Print worksheet prints`);
    eq(await page.$$eval('#printArea .pt-grid > li', l => l.length), count, `${count} problems: all on the printed sheet`);
    const per = await page.$$eval('#printArea .pt-sheet', l => l.map(s => s.querySelectorAll('.pt-grid > li').length));
    eq(per.length, want, `${count} problems: ${want} printed page(s) (${per.join('+')})`);
    ok(per.every(n => n >= 4 && n <= 9), `${count} problems: no page near empty and none over nine (${per.join('+')})`);
    await page.emulateMedia({ media: 'print' });
    const printed = await measure(page, '#printArea');
    eq(printed.problems, [], `${count} problems: ${printed.n} printed pictures, every label inside, on no other label and off the sides`);
    const bg = await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor]);
    eq(bg, ['rgb(255, 255, 255)', 'rgb(255, 255, 255)'], `${count} problems: on paper the paper colour does not show under the last answer`);
    // no card crosses the bottom of its page
    const cross = await page.$$eval('#printArea .pt-sheet', l => l.filter(s => { const b = s.getBoundingClientRect(); return [...s.querySelectorAll('.pt-grid > li')].some(li => li.getBoundingClientRect().bottom > b.bottom + 0.5); }).length);
    eq(cross, 0, `${count} problems: no problem runs past the end of its page`);
    const pdf = await pdfOf(page);
    eq(pdfPages(pdf), want, `${count} problems: Chromium's PDF is ${want} page(s)`);
    eq(mediaBoxes(pdf), ['/MediaBox [0 0 612 792]'], `${count} problems: portrait Letter`);
    await page.emulateMedia({ media: 'screen' });
    await page.click('#printKeyBtn'); await settle(page, 100);
    eq(await page.$$eval('#printArea .pt-key > li', l => l.length), count, `${count} problems: the key has ${count} answers, by number`);
    eq(pdfPages(await pdfOf(page)), 1, `${count} problems: the key is one page`);
    await page.context().close();
  }

  // ---- AI-468 fix pass: the cards of a new-kind sheet fill their page, the blank stays on its line, the key's note is true ----
  for (const [kinds, count, seed] of [[NEW, 6, 21], [NEW, 9, 22], [NEW, 12, 23], [['converse'], 16, 24], [['distance', 'special'], 10, 25], [['context'], 12, 26], [[...OLD, ...NEW], 16, 27]]) {
    const page = await open({ settings: withSettings(kinds, seed, count) });
    await page.click('#printSheetBtn'); await settle(page, 100);
    await page.emulateMedia({ media: 'print' });
    const m = await page.evaluate(() => [...document.querySelectorAll('#printArea .pt-sheet')].map(sh => {
      const sb = sh.getBoundingClientRect(), ol = sh.querySelector('.pt-grid').getBoundingClientRect(), lis = [...sh.querySelectorAll('.pt-grid > li')];
      const lastRow = Math.max(...lis.map(li => li.getBoundingClientRect().bottom));
      return {
        n: lis.length, sheetH: sb.height / 96, foot: (sb.bottom - lastRow) / 96, olFill: (ol.bottom - lastRow) / 96,
        room: Math.min(...lis.map(li => { const ask = li.querySelector('.ask').getBoundingClientRect(), l0 = li.querySelector('.line').getBoundingClientRect(); return (l0.top - ask.bottom) / 96; })),
        lines: lis.flatMap(li => [...li.querySelectorAll('.line')].map(l => l.getBoundingClientRect().height)),
        over: lis.some(li => li.scrollWidth > li.clientWidth + 1 || li.scrollHeight > li.clientHeight + 1),
        checks: lis.map(li => li.querySelector('.line')).filter(l => /^Check/.test(l.textContent)).map(l => { const r = [...l.children].map(c => c.getBoundingClientRect()); return Math.max(...r.map(x => x.bottom)) - Math.min(...r.map(x => x.bottom)); })
      };
    }));
    const tag = `${kinds.join('+').slice(0, 22)} x ${count}`;
    ok(m.every(p => p.foot < 0.3 && p.olFill < 0.05), `${tag}: the rows of cards fill their page (${m.map(p => p.foot.toFixed(2) + 'in left under the last row').join(', ')})`);
    ok(m.every(p => p.room >= (p.n > 6 ? 0.5 : 1.5)), `${tag}: every card has room to work between the question and the answer line (least ${Math.min(...m.map(p => p.room)).toFixed(2)} in)`);
    ok(m.every(p => p.lines.every(h => h < 24) && !p.over), `${tag}: every answer line is one line, nothing overflows its card`);
    ok(m.every(p => p.checks.every(d => d < 4)), `${tag}: "Check:" and its blank are on one line`);
    eq((await page.evaluate(() => document.querySelectorAll('#printArea .pt-sheet .line .fill').length > 0)), true, `${tag}: blanks are drawn as rules`);
    eq(pdfPages(await pdfOf(page)), Math.ceil(count / 9) === 1 ? 1 : 2, `${tag}: no more pages than before`);
    await page.emulateMedia({ media: 'screen' });
    await page.click('#printKeyBtn'); await settle(page, 100);
    const note = await page.$eval('#printArea .pt-meta', e => e.textContent);
    const bits = { tenth: /rounded to the nearest tenth/.test(note), exact: /exactly/.test(note), yn: /Yes or No/.test(note) };
    const want = { tenth: kinds.some(k => ['hyp-tenth', 'leg-tenth', 'context'].includes(k)), exact: kinds.some(k => ['distance', 'special'].includes(k)), yn: kinds.includes('converse') };
    eq(bits, want, `${tag}: the key's note says what is true for these kinds (${note.slice(note.indexOf('problems.') + 10)})`);
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740, settings: withSettings([...OLD, ...NEW], 8, 16) });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways on the Worksheet with every kind (${over} px over)`);
    await page.click('#tabExplore'); await settle(page, 50);
    const over2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over2 <= 0, `at 360 px nothing scrolls sideways on Explore (${over2} px over)`);
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    const page = await open({ dark, settings: withSettings([...OLD, ...NEW], 19, 16) });
    await page.click('#keyDetails summary'); await settle(page, 50);
    eq((await a11yScan(page, { impact: 'serious' })).map(x => x.id), [], `axe finds nothing serious with every kind on the sheet (${dark ? 'dark' : 'light'})`);
    eq(page.__errs, [], `no page errors (${dark ? 'dark' : 'light'})`);
    eq(page.__blocked, [], `no offsite requests (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
