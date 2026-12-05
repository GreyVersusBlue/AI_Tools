// smoke-s23.mjs — 065's S23 additions: three starters, the CER frame, the
// Safety section, and a data table arriving from 038.
//
//   node Tools/lab-report-template-builder/test/smoke-s23.mjs     (npm run test:lab-report-s23)
//
// What this suite holds down:
//
//   Starters. Earth science, forces and motion and ecology load from the
//   "Start from a template" menu with their materials, steps, typed columns
//   and conclusion questions, preview and print; the four old starters are
//   still the first four options.
//
//   Nothing changes for a template that does not use them. A saved template
//   with no `cerFrame` and no `safety` keeps its saved bytes through ticking
//   and unticking either, and its whole report is the same markup as before.
//
//   CER. The tick writes `cerFrame: true`; the frame prints as three labelled
//   boxes after the conclusion questions, inside the Conclusion section, so it
//   follows that section into whichever packet the split puts it in.
//
//   Safety. Nine hazards (074's ten less the equipment box), drawn by
//   _shared/safety-symbols.js; ticking writes `safety: [{ key, text }]` in the
//   symbols' order; the Safety box prints each hazard's symbol and name and
//   the note, in the pre-lab packet by default, with a packet choice that
//   appears only while there is a Safety section. A link's safety list keeps
//   only known hazards, and a note prints as text.
//
//   038 -> 065. 038's share sheet has "Start a lab report from this table";
//   the link it opens saves a template here with the table's columns as a
//   blank data table and none of its values.
//
//   axe is clean on the page with both features on, light and dark.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { LEGACY, seed } from './_fixture.mjs';

const PORT = 8931;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/065-lab-report-template-builder.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 950 });
await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
page.on('dialog', d => d.accept());
const errors = [];
page.on('pageerror', e => errors.push(String(e)));

const savedRaw = (name = 'Density Lab') => page.evaluate(n => localStorage.getItem('lrt_data_v1:' + n), name);
async function preview(which) {
  await page.click('#previewBtn');
  await page.selectOption('#previewWhich', which);
  const html = await page.innerHTML('#previewBody');
  const text = await page.innerText('#previewBody');
  const heads = await page.$$eval('#previewBody h3', hs => hs.map(h => h.textContent));
  await page.click('#closePreviewBtn');
  return { html, text, heads };
}
async function reopen() { await page.reload({ waitUntil: 'networkidle' }); await settle(page); }

console.log('065 — S23: starters, CER frame, Safety section, 038 hand-off');

/* ── 1. starters ──────────────────────────────────────────────────────── */
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page);
eq(await page.$$eval('#templateSelect option', os => os.map(o => o.value)),
  ['generic', 'chemistry', 'biology', 'physics', 'earth', 'forces', 'ecology'], 'the four old starters, then the three new ones');

const WANT = {
  earth: { cols: [['Sample', 'text'], ['Luster', 'text'], ['Hardness', 'text'], ['Streak', 'text'], ['Identification (name)', 'text']], first: 'Safety goggles' },
  forces: { cols: [['Mass added', 'number', 'g'], ['Trial', 'number'], ['Time', 'number', 's']], first: 'Safety goggles' },
  ecology: { cols: [['Quadrat', 'number'], ['Organism', 'text'], ['Count', 'number'], ['Percent cover', 'number', '%']], first: 'Meter-stick quadrat (a 1 m by 1 m square)' },
};
for (const [key, want] of Object.entries(WANT)) {
  await page.selectOption('#templateSelect', key);
  await page.click('#loadTemplateBtn');
  await settle(page, 150);
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('lrt_data_v1:' + localStorage.getItem('lrt_current_v1'))));
  ok(st.materials.length >= 4 && st.procedure.length >= 5 && st.columns.length >= 3 && st.conclusion.length === 3,
    key + ': 4+ materials, 5+ steps, 3+ columns, 3 conclusion questions (' + [st.materials.length, st.procedure.length, st.columns.length, st.conclusion.length] + ')');
  eq(st.materials[0].text, want.first, key + ': its own materials');
  eq(st.columns.map(c => c.units ? [c.text, c.type, c.units] : [c.text, c.type]), want.cols, key + ': its typed columns');
  ok(st.objective && st.hypothesisPrompt.includes('____') && st.observationsPrompt, key + ': an objective, a fill-in hypothesis and an observations prompt');
  ok(!('cerFrame' in st) && !('safety' in st), key + ': no CER frame and no Safety section until ticked');
  const pv = await preview('all');
  eq(pv.heads, ['Objective', 'Hypothesis', 'Materials', 'Procedure', 'Data', 'Observations', 'Conclusion'], key + ': previews as the seven sections');
  const before = await page.evaluate(() => window.__printed);
  await page.click('#printBtn');
  eq(await page.evaluate(() => window.__printed) - before, 1, key + ': prints');
  ok((await page.innerText('#printArea')).includes(want.cols[0][0]), key + ': the printed table has its columns');
}

/* ── 2. a template that uses neither keeps its bytes ─────────────────── */
await seed(page);
await reopen();
const bytes0 = await savedRaw();
eq(bytes0, JSON.stringify(LEGACY), 'an old template is not rewritten by being opened');
const whole0 = (await preview('all')).html;
await page.check('#cerFrame'); await page.uncheck('#cerFrame');
await page.check('#safety_hot'); await page.uncheck('#safety_hot');
await settle(page, 100);
eq(await savedRaw(), bytes0, 'ticking and unticking the CER frame and a hazard leaves the saved bytes as they were');
eq((await preview('all')).html, whole0, 'and the whole report the same markup');
ok(await page.isHidden('#splitSafetyRow'), 'with no Safety section there is no Safety packet choice');
eq(await page.innerText('#splitSummary'), 'Pre-lab packet: 4 sections. Post-lab packet: 3 sections.', 'and the summary counts seven sections, as before');

/* ── 3. the CER frame ─────────────────────────────────────────────────── */
await page.check('#cerFrame');
await settle(page, 100);
eq(JSON.parse(await savedRaw()).cerFrame, true, 'the tick writes cerFrame: true');
let pv = await preview('all');
const cer = await page.evaluate(h => {
  const d = document.createElement('div'); d.innerHTML = h;
  const sec = Array.from(d.querySelectorAll('.lab-section')).find(s => s.querySelector('h3').textContent === 'Conclusion');
  return { inConclusion: sec ? Array.from(sec.querySelectorAll('.cer-box p')).map(p => p.textContent) : [],
           all: d.querySelectorAll('.cer-box').length, lastIsCer: sec && sec.lastElementChild.classList.contains('cer-box') };
}, pv.html);
eq(cer.inConclusion, ['Claim:', 'Evidence (use numbers from your table):', 'Reasoning (the science that connects them):'], 'three labelled boxes in the Conclusion section');
ok(cer.all === 3 && cer.lastIsCer, 'after the conclusion questions, and nowhere else');
ok(!(await preview('pre')).html.includes('cer-box') && (await preview('post')).html.includes('cer-box'), 'in the post-lab packet, with the conclusion');
await page.selectOption('#split_conclusion', 'pre');
ok((await preview('pre')).html.includes('cer-box') && !(await preview('post')).html.includes('cer-box'), 'and it follows the conclusion to the pre-lab packet');
await page.selectOption('#split_conclusion', 'post');
await reopen();
ok(await page.isChecked('#cerFrame'), 'the tick survives a reload');

/* ── 4. the Safety section ────────────────────────────────────────────── */
eq(await page.$$eval('#safetyWrap .safety-pick-row', rs => rs.map(r => r.getAttribute('data-key'))),
  ['flammable', 'corrosive', 'toxic', 'biohazard', 'electrical', 'sharp', 'eyeprotect', 'hot', 'fragile'], 'nine hazards to tick, no equipment box');
eq(await page.$$eval('#safetyWrap svg', s => s.length), 9, 'each with its symbol');
await page.check('#safety_eyeprotect');
await page.check('#safety_flammable');
await page.fill('[data-note="eyeprotect"]', 'Goggles on <b>whenever</b> the burner is lit');
await settle(page, 100);
eq(JSON.parse(await savedRaw()).safety, [{ key: 'flammable', text: '' }, { key: 'eyeprotect', text: 'Goggles on <b>whenever</b> the burner is lit' }],
  'saved as [{ key, text }] in the symbols\' order');
ok(await page.isVisible('#splitSafetyRow'), 'the Safety packet choice appears');
eq(await page.inputValue('#split_safety'), 'pre', 'set to the pre-lab packet');
eq(await page.innerText('#splitSummary'), 'Pre-lab packet: 5 sections. Post-lab packet: 3 sections.', 'and the summary counts it');
pv = await preview('all');
eq(pv.heads, ['Objective', 'Hypothesis', 'Materials', 'Safety', 'Procedure', 'Data', 'Observations', 'Conclusion'], 'the whole report has Safety after Materials');
eq(await page.evaluate(h => { const d = document.createElement('div'); d.innerHTML = h;
  return Array.from(d.querySelectorAll('.safety-item')).map(i => [i.querySelectorAll('svg').length, i.textContent]); }, pv.html),
  [[1, 'Flammable'], [1, 'Eye Protection: Goggles on <b>whenever</b> the burner is lit']], 'each hazard prints its symbol, its name and the note as text');
ok((await preview('pre')).heads.includes('Safety') && !(await preview('post')).heads.includes('Safety'), 'in the pre-lab packet by default');
await page.selectOption('#split_safety', 'post');
ok((await preview('post')).heads.includes('Safety'), 'and can be moved to the post-lab one');
await reopen();
eq(await page.inputValue('#split_safety'), 'post', 'the choice survives a reload');
eq(await page.inputValue('[data-note="eyeprotect"]'), 'Goggles on <b>whenever</b> the burner is lit', 'so does the note');

/* axe, light and dark, with both on */
const light = await a11yScan(page, { impact: 'serious' });
eq(light.map(v => v.id), [], 'axe: no serious/critical violations with Safety and CER on (light)');
await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark', textScale: 100, dyslexic: false })));
await reopen();
eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'dark theme on');
const dark = await a11yScan(page, { impact: 'serious' });
eq(dark.map(v => v.id), [], 'axe: no serious/critical violations with Safety and CER on (dark)');
await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

/* A link's safety list: unknown keys and the equipment box dropped, repeats once. */
const link = await page.evaluate(() => StateLink.buildShareUrl('template', {
  name: 'Linked', materials: [{ text: 'Beaker' }], cerFrame: true,
  safety: [{ key: 'none' }, { key: 'evil', text: 'x' }, { key: 'hot', text: '<img src=x onerror=alert(1)>' }, { key: 'hot', text: 'again' }, null],
}, { base: location.href }));
await page.goto(link, { waitUntil: 'networkidle' });
await settle(page);
const got = await page.evaluate(() => JSON.parse(localStorage.getItem('lrt_data_v1:Linked')));
eq(got.safety, [{ key: 'hot', text: '<img src=x onerror=alert(1)>' }], 'a link keeps only known hazards, once each');
eq(got.cerFrame, true, 'and its CER frame');
pv = await preview('all');
ok(!/<img/.test(pv.html) && pv.text.includes('Hot Surface: <img src=x onerror=alert(1)>'), 'a note from a link prints as text');

/* ── 5. 038's table becomes a template here ──────────────────────────── */
const sender = await prepPage(browser, BASE, { width: 1400, height: 1000 });
await sender.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }; });
await sender.goto(BASE + '/Tools/038-data-chart-builder.html', { waitUntil: 'networkidle' });
await settle(sender);
await sender.fill('#data-input', 'Month\tRainfall (cm)\tTemperature (C)\nJan\t8.1\t2\nFeb\t7.4\t3.5\nMar\t9\t7\nApr\t6.2\t12\nMay\t5.5\t17\nJun\t4\t21');
await sender.fill('#chart-title', 'Rainfall by month');
await settle(sender, 900);
await sender.click('#shareBtn');
await settle(sender, 300);
const rows = await sender.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
ok(rows.includes('send:lab-report-template-builder'), '038\'s sheet has a Start a lab report row: ' + JSON.stringify(rows));
await sender.click('.share-sheet button[data-share="send:lab-report-template-builder"]');
await settle(sender, 200);
const sent = await sender.evaluate(() => ({ opened: window.__opened.slice(), status: document.querySelector('.share-sheet-status').textContent }));
eq(sent.opened.length, 1, 'it opens one tab');
ok(/none of the values went with it/.test(sent.status), 'and says the values stayed: ' + JSON.stringify(sent.status));
await page.goto(sent.opened[0], { waitUntil: 'networkidle' });
await settle(page);
const arrived = await page.evaluate(() => JSON.parse(localStorage.getItem('lrt_data_v1:Rainfall by month')));
ok(!!arrived, 'it saved a template named for the chart');
eq(arrived && arrived.columns.map(c => [c.text, c.type, c.units]), [['Month', 'text', ''], ['Rainfall', 'number', 'cm'], ['Temperature', 'number', 'C']], 'with the table\'s columns');
eq(arrived && arrived.dataRows, 6, 'and a blank row per row of the table');
ok(arrived && arrived.materials.length > 0 && arrived.procedure.length > 0, 'the rest from the generic lab');
ok(!/8\.1|Jan|Jun/.test(JSON.stringify(arrived)), 'no value from the table is on this device');
pv = await preview('all');
ok(pv.html.includes('Rainfall<span class="ch-meta">number · cm</span>'), 'the printed table heads Rainfall as a number in cm');

eq(errors, [], 'no page errors');

await sender.context().close();
await page.context().close();
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
