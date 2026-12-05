// smoke-practice.mjs — 078's practice sheet, metric staircase and worked
// example on the page (improvement list M15, 2026-12-04).
//
//   node Tools/unit-conversion-chart-builder/test/smoke-practice.mjs     (port 8897)
//
// Ticking Length (Customary) alone and pressing Print practice sheet fills the
// sheet with 10 problems and a key whose every answer is worked out again here
// from the problem's text and the chart's lines; the same sheet number prints
// the same sheet; a chart of ≈ lines only makes no sheet and says why; the
// staircase draws seven steps on screen and on the sheet; the worked example
// follows the chart and shows 60 mph = 88 ft/s when the mile, hour and minute
// lines are on it; a chart saved before this opens unchanged and the middle
// school preset is the one it was; the page is axe-clean with both drawn sets.
// Exits 1 on failure.
import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8897;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/078-unit-conversion-chart-builder.html';
const KEY = 'ucb_chart_v1';
const SHOTS = process.env.SHOTS_DIR || '';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), label + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

console.log('Unit Conversion Reference Chart Builder — practice sheet, staircase, worked example');
const server = await serve(PORT);
const browser = await launch();

function chart(selected, extra = {}) {
  const id = 'c1';
  return JSON.stringify({ v: 2, data: { list: [Object.assign({ id, name: 'Test chart', selected, custom: {}, hidden: {}, columns: 2 }, extra)], currentId: id } });
}
async function open(seed, viewport = { width: 1200, height: 900 }) {
  const page = await prepPage(browser, BASE, viewport);
  page.__dialogs = [];
  page.on('dialog', async d => { page.__dialogs.push(d.message()); await d.dismiss(); });
  await page.addInitScript(([k, v]) => {
    window.__printed = 0;
    window.print = () => { window.__printed++; };
    if (v !== null && localStorage.getItem(k) === null) localStorage.setItem(k, v);
  }, [KEY, seed === undefined ? null : seed]);
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await settle(page, 250);
  return page;
}
const sheet = page => page.evaluate(() => ({
  problems: Array.from(document.querySelectorAll('#practiceSheet .ps-page:not(.ps-key) .ps-list li')).map(li => li.textContent.trim()),
  key: Array.from(document.querySelectorAll('#practiceSheet .ps-key li')).map(li => li.textContent.trim()),
  foot: (document.querySelector('#practiceSheet .ps-foot') || {}).textContent,
  practiceClass: document.getElementById('printArea').classList.contains('printing-practice'),
  printed: window.__printed,
}));

/* ═══ practice sheet from Length (Customary) ═══ */
console.log('\nA. practice sheet');
{
  const page = await open(chart({ length_customary: true }));
  eq(await page.textContent('#practiceMsg'), 'Uses the 5 exact lines on this chart.', 'the card says how many lines it uses');
  await page.fill('#practiceSeed', '1234');
  await page.click('#practiceBtn');
  const s = await sheet(page);
  eq(s.problems.length, 10, 'ten problems by default');
  eq(s.key.length, 10, 'ten answers in the key');
  ok(s.printed === 1 && s.practiceClass, 'it printed, as the practice sheet');
  eq(s.foot, 'Sheet 1234', 'the sheet number is printed');
  const REL = { foot: ['feet', 12, 'inches'], yard3: ['yards', 3, 'feet'], yard36: ['yards', 36, 'inches'], mile5280: ['miles', 5280, 'feet'], mile1760: ['miles', 1760, 'yards'] };
  const rels = Object.values(REL);
  const num = x => Number(x.replace(/,/g, ''));
  s.problems.forEach((p, i) => {
    const m = /^Convert ([\d,]+) (\w+) to (\w+) =$/.exec(p);
    if (!ok(m, 'problem ' + (i + 1) + ' reads: ' + p)) return;
    const k = /^Convert ([\d,]+) (\w+) to (\w+) = ([\d,]+) (\w+)$/.exec(s.key[i]);
    if (!ok(k && s.key[i].startsWith(p.slice(0, -2)), 'key ' + (i + 1) + ' matches its problem: ' + s.key[i])) return;
    const given = num(m[1]);
    const down = rels.filter(r => r[0] === m[2] && r[2] === m[3]).map(r => given * r[1]);
    const up = rels.filter(r => r[2] === m[2] && r[0] === m[3]).map(r => given / r[1]).filter(Number.isInteger);
    const want = down.concat(up);
    ok(want.length === 1 && want[0] === num(k[4]) && k[5] === m[3], 'key ' + (i + 1) + ' is right: ' + s.key[i] + ' (worked out ' + want.join('/') + ')');
  });
  /* Chromium's PDF of the sheet: the problems on page 1, the key on page 2. */
  const pages = n => (n.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  eq(pages(await page.pdf({ format: 'Letter' })), 2, 'the practice sheet prints on two pages, the key on the second');
  /* Same number, same sheet; a count of 20, and a count out of range is held. */
  await page.click('#practiceBtn');
  eq((await sheet(page)).problems, s.problems, 'the same sheet number prints the same sheet');
  await page.fill('#practiceCount', '20');
  await page.click('#practiceBtn');
  eq((await sheet(page)).problems.length, 20, 'twenty problems');
  await page.fill('#practiceCount', '99');
  await page.click('#practiceBtn');
  eq((await sheet(page)).problems.length, 20, 'a count over 20 is held at 20');
  eq(await page.inputValue('#practiceCount'), '20', 'and the field says so');
  await page.click('#practiceNewBtn');
  ok(await page.inputValue('#practiceSeed') !== '1234', 'New sheet changes the number');
  /* After printing, the chart prints again as the chart. */
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  ok(!(await sheet(page)).practiceClass, 'afterprint puts the chart back');
  await page.click('#printBtn');
  ok(!(await sheet(page)).practiceClass, 'Print chart prints the chart');
  await page.close();
}

/* ═══ no exact line, no sheet ═══ */
console.log('\nB. no exact line');
{
  const page = await open(chart({ length_cross: true, temperature: true }));
  await page.click('#practiceBtn');
  const s = await sheet(page);
  eq(s.printed, 0, 'nothing printed');
  ok(page.__dialogs.length === 1 && /No exact conversion lines/.test(page.__dialogs[0]), 'the button says why');
  ok(/No exact conversion lines/.test(await page.textContent('#practiceMsg')), 'and so does the card');
  /* A custom line that parses is enough. */
  await page.fill('#customGroup', 'Track');
  await page.fill('#customLine', '1 lap = 400 meters');
  await page.click('#addCustomBtn');
  await page.click('#practiceBtn');
  const s2 = await sheet(page);
  ok(s2.printed === 1 && s2.problems.length === 10 && s2.problems.every(p => /laps|meters/.test(p)), 'a custom exact line makes a sheet');
  await page.close();
}

/* ═══ the drawn sets ═══ */
console.log('\nC. staircase and worked example');
{
  const page = await open(chart({ length_customary: true, time: true, metric_staircase: true, dim_analysis: true }));
  eq(await page.$$eval('#chartGroups .ucb-stair rect', r => r.length), 7, 'the staircase draws seven steps');
  eq(await page.$$eval('#chartGroups .ucb-stair .st-prefix', t => t.map(x => x.textContent)),
    ['kilo-', 'hecto-', 'deka-', 'base unit', 'deci-', 'centi-', 'milli-'], 'the steps, largest first');
  const tops = await page.$$eval('#chartGroups .ucb-stair rect', r => r.map(x => Number(x.getAttribute('y'))));
  ok(tops.every((y, i) => i === 0 || y > tops[i - 1]), 'each step is lower than the last');
  ok(/3\.5 × 1,000 = 3,500 m/.test(await page.textContent('#chartGroups .ucb-notes')), 'the 3.5 km line');
  const stairGroup = await page.$('#chartGroups .group.has-graphic:has(.ucb-stair)');
  eq(await stairGroup.$$eval('[data-move-line], [data-hide-line], [data-del-custom]', b => b.length), 0, 'no line buttons on a drawn set');
  eq(await stairGroup.$$eval('[data-move-group]', b => b.length), 2, 'its group still moves');
  const exs = await page.$$eval('#chartGroups .ucb-ex', e => e.map(x => [x.querySelector('.ucb-ex-q').textContent, x.querySelector('.ucb-eq').textContent.replace(/\s+/g, ' ')]));
  eq(exs.map(e => e[0]), ['Convert 3 feet to inches', 'Convert 24 inches to feet', 'Convert 60 miles per hour to feet per second'], 'the three examples');
  ok(/= ?36 inches$/.test(exs[0][1]) && /= ?2 feet$/.test(exs[1][1]) && /= ?88 ft\/s$/.test(exs[2][1]), 'their answers: ' + exs.map(e => e[1]).join(' | '));
  ok(await page.$$eval('#chartGroups .ucb-ex .ucb-cancel', c => c.length) >= 6, 'cancelled units are marked');
  /* Hiding the hour line takes the speed example away. */
  await page.click('[data-hide-line="time|1"]');
  eq(await page.$$eval('#chartGroups .ucb-ex', e => e.length), 2, 'no speed example without "1 hour = 60 minutes"');
  /* Printed: the same pictures on the sheet. */
  await page.click('#printBtn');
  eq(await page.$$eval('#printGroups .ucb-stair rect', r => r.length), 7, 'the sheet draws the staircase');
  eq(await page.$$eval('#printGroups .ucb-ex', e => e.length), 2, 'the sheet draws the example');
  const scan = await a11yScan(page, { impact: 'serious' });
  ok(scan.length === 0, 'axe clean with both drawn sets: ' + scan.map(v => v.id + ' ' + v.nodes.join(' ')).join('; '));
  await page.close();
}
{
  const page = await open(chart({ dim_analysis: true, length_cross: true }));
  ok(/Tick a set with exact conversions/.test(await page.textContent('#chartGroups .ucb-graphic')), 'with no exact line the example says so');
  await page.close();
}

/* ═══ old charts, presets ═══ */
console.log('\nD. old charts and presets');
{
  const page = await open(chart({ time: true, length_metric: true }));
  eq(await page.$$eval('#chartGroups .group h3', h => h.map(x => x.textContent)), ['Length (Metric)', 'Time'], 'an old chart opens with its own groups');
  await page.click('#presetMiddleBtn');
  const names = await page.$$eval('#chartGroups .group h3', h => h.map(x => x.textContent));
  eq(names.length, 11, 'the middle school preset ticks the eleven sets with lines');
  ok(!names.some(n => /Staircase|Worked example/.test(n)), 'and not the drawn sets');
  eq(await page.$$eval('#templatePicker input', i => i.length), 13, 'thirteen sets to tick');
  /* A shared chart with the new keys keeps them; the saved schema is unchanged. */
  await page.check('[data-tpl="metric_staircase"]');
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  eq(saved.v, 2, 'Store envelope still version 2');
  ok(saved.data.list[0].selected.metric_staircase === true, 'the new set is saved as a tick');
  eq(Object.keys(saved.data.list[0]).sort(), ['columns', 'custom', 'hidden', 'id', 'name', 'selected'], 'no new field on a chart');
  await page.close();
}

/* ═══ screenshots (SHOTS_DIR set): projector size, after drawing ═══ */
if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const page = await open(chart({ length_customary: true, time: true, metric_staircase: true, dim_analysis: true }), { width: 1920, height: 1080 });
  await page.screenshot({ path: SHOTS + '/078-staircase-example-screen-1920.png' });
  await page.click('#printBtn');
  await page.emulateMedia({ media: 'print' });
  await settle(page, 200);
  await page.screenshot({ path: SHOTS + '/078-chart-print-1920.png', fullPage: true });
  await page.emulateMedia({ media: 'screen' });
  await page.fill('#practiceSeed', '1234');
  await page.click('#practiceBtn');
  await page.emulateMedia({ media: 'print' });
  await settle(page, 200);
  await page.screenshot({ path: SHOTS + '/078-practice-print-1920.png', fullPage: true });
  fs.writeFileSync(SHOTS + '/078-practice-sheet.pdf', await page.pdf({ format: 'Letter' }));
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.click('#printBtn');
  await page.emulateMedia({ media: 'print' });
  fs.writeFileSync(SHOTS + '/078-chart-sheet.pdf', await page.pdf({ format: 'Letter' }));
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
