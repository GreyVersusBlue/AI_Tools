// smoke-example-packets.mjs — 056's example-packet menu and the per-source
// length and difficulty gauge (H07, AI-179).
//
//   node Tools/dbq-source-packet-builder/test/smoke-example-packets.mjs
//
// What's under test:
//
//   1. a brand-new install still opens on Child Labor, and the Child Labor
//      packet prints exactly what it printed before the menu existed, at
//      every level and for "Print all three levels" (hashes of #printArea
//      taken from the page on main before AI-179, in golden-child-labor.json)
//   2. the menu lists every example, in order, and each loads and prints:
//      cover, its sources, the essay prompt, the organizer and the rubric,
//      with every citation on its source page
//   3. under each text source the editor shows CedgReadability's summary
//      line, whose word count matches Node's count of the same text, and a
//      tag Easier / On level / Challenging read off the same grade; typing
//      updates it
//   4. nothing new prints by default; "Show length and difficulty on the key
//      page" adds one teacher page after everything else (once, for all
//      three levels too) with "Source A: 93 words, Challenging" lines (a
//      composite's line ends ", composite (written for this packet)"), leaves
//      every student page byte-identical, is saved, and leaves no field on a
//      packet record while it is off
//
// window.print() and confirm() are stubbed. Exits 1 on any failure.
//
// `--golden <page>` rewrites golden-child-labor.json from another copy of
// the page (a path under Tools/, e.g. a copy of main's 056); only for a
// deliberate change to the Child Labor print, with its HISTORY note.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const require = createRequire(import.meta.url);
require('../../current-events-discussion-guide-generator/cedg-readability.js');
require('../dbq-examples.js');
const R = globalThis.CedgReadability;
const EXAMPLES = globalThis.DbqExamples.packets;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN = path.join(HERE, 'golden-child-labor.json');
const PORT = 8970;
const BASE = `http://127.0.0.1:${PORT}`;
const gi = process.argv.indexOf('--golden');
const PAGE_PATH = gi > 0 ? process.argv[gi + 1] : 'Tools/056-dbq-source-packet-builder.html';
const URL_PAGE = BASE + '/' + PAGE_PATH;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');

const STUBS = () => {
  window.__printed = 0;
  window.print = () => { window.__printed++; };
  window.confirm = () => true;
};

const server = await serve(PORT);
const browser = await launch();
console.log('DBQ / Source Packet Builder — example packets, length and difficulty');

const page = await prepPage(browser, BASE, { width: 1300, height: 1000 });
await page.addInitScript(STUBS);
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 400);

const printArea = () => page.evaluate(() => document.getElementById('printArea').innerHTML);
const printAt = async (level) => {
  await page.selectOption('#levelSelect', level);
  await settle(page, 100);
  await page.click('#printBtn');
  await settle(page, 150);
  return printArea();
};
const childLaborPrints = async () => {
  const out = {};
  for (const l of ['honors', 'academic', 'gt']) out[l] = sha(await printAt(l));
  await page.selectOption('#levelSelect', 'honors');
  await page.click('#printAllLevelsBtn');
  await settle(page, 150);
  out.all = sha(await printArea());
  return out;
};

/* ── 1. first run is Child Labor, printed exactly as before ─────────────── */
eq(await page.inputValue('#packetTitle'), 'Child Labor in the Industrial Revolution', 'a new install opens on Child Labor');
if (gi > 0) {
  fs.writeFileSync(GOLDEN, JSON.stringify(await childLaborPrints(), null, 2) + '\n');
  console.log('wrote ' + GOLDEN + ' from ' + PAGE_PATH);
  await browser.close(); server.close();
  process.exit(0);
}
const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
const now = await childLaborPrints();
for (const k of ['honors', 'academic', 'gt', 'all']) eq(now[k], golden[k], `Child Labor prints as before: ${k}`);

/* ── 2. the menu ──────────────────────────────────────────────────────── */
const options = await page.$$eval('#exampleSelect option', os => os.map(o => [o.value, o.textContent]));
eq(options.map(o => o[0]).join(','), ['childLabor'].concat(EXAMPLES.map(e => e.key)).join(','), 'the menu lists Child Labor then every example, in order');
eq(options[0][1], 'Child Labor in the Industrial Revolution', 'the first option is Child Labor');
eq(await page.inputValue('#exampleSelect'), 'childLabor', 'Child Labor is selected at rest');
ok(await page.$eval('label[for="exampleSelect"]', l => !!l.textContent.trim()), 'the menu has a label');

const tagFor = grade => grade < 7 ? 'Easier' : (grade < 10 ? 'On level' : 'Challenging');

for (const ex of EXAMPLES) {
  await page.selectOption('#exampleSelect', ex.key);
  await page.click('#loadExampleBtn');
  await settle(page, 250);
  eq(await page.inputValue('#packetTitle'), ex.title, `${ex.key}: loads its title`);
  eq(await page.inputValue('#essayPrompt'), ex.essayPrompt, `${ex.key}: loads its essay prompt`);
  const blocks = await page.$$eval('#sourcesWrap .source-block', bs => bs.map(b => ({
    citation: b.querySelector('input[data-field="citation"]').value,
    text: b.querySelector('textarea[data-field="text"]').value,
    // The line without its tag: the tag is its own element, first.
    gauge: Array.from(b.querySelector('.src-gauge').childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(''),
    tag: (b.querySelector('.src-tag') || {}).textContent || '',
    composite: !!b.querySelector('.src-composite')
  })));
  eq(blocks.length, ex.sources.length, `${ex.key}: ${ex.sources.length} sources`);
  blocks.forEach((b, i) => {
    const s = ex.sources[i], a = R.analyze(s.text), L = `${ex.key} source ${'ABCD'[i]}`;
    eq(b.text, s.text, `${L}: text loaded as written`);
    ok(b.citation.trim().length > 0, `${L}: citation not empty`);
    ok(b.gauge.startsWith(a.words + ' words'), `${L}: the editor shows ${a.words} words, Node's count (got ${JSON.stringify(b.gauge.slice(0, 40))})`);
    const range = { Easier: 'below about grade 7', 'On level': 'around grades 7 to 9', Challenging: 'around grade 10 and up' }[tagFor(a.grade)];
    ok(b.gauge.includes(R.summaryLine(s.text).replace('reads ' + a.band, 'reads ' + range)), `${L}: the editor shows CedgReadability's summary line, its band worded as the tag's range (${range})`);
    eq(b.composite, /written for this packet/i.test(b.citation), `${L}: a composite is marked composite on the page, a verbatim source is not`);
    eq(b.tag, tagFor(a.grade), `${L}: tag read off grade ${a.grade}`);
    ok(/A rough gauge: it cannot judge old-fashioned words, so read the source yourself\./.test(b.gauge), `${L}: the gauge carries its caveat`);
  });

  await page.click('#printBtn');
  await settle(page, 150);
  const pages = await page.$$eval('#printArea .source-page', ps => ps.map(p => p.textContent));
  eq(pages.length, 1 + ex.sources.length + 3, `${ex.key}: prints cover + sources + essay + organizer + rubric`);
  ok(pages[0].includes(ex.title), `${ex.key}: the cover has the title`);
  ex.sources.forEach((s, i) => {
    ok(pages[1 + i].includes(s.citation), `${ex.key}: source ${'ABCD'[i]}'s page has its citation`);
    ok(pages[1 + i].includes(s.question), `${ex.key}: source ${'ABCD'[i]}'s page has its question`);
  });
  ok(!pages.some(p => /Teacher page/.test(p)), `${ex.key}: no teacher page by default`);
  ok(!pages.some(p => / words, (Easier|On level|Challenging)/.test(p)), `${ex.key}: no length or tag on any student page`);
}

/* ── 3. typing updates the gauge ──────────────────────────────────────── */
const first = page.locator('#sourcesWrap textarea[data-field="text"]').first();
await first.fill('Short text.');
await settle(page, 100);
const shortGauge = await page.locator('#sourcesWrap .src-gauge').first().textContent();
ok(/^2 words/.test(shortGauge) && /too short to estimate/.test(shortGauge), `a short text says it is too short to estimate (got ${JSON.stringify(shortGauge)})`);
eq(await page.locator('#sourcesWrap .source-block').first().locator('.src-tag').count(), 0, 'and carries no tag');
await first.fill('');
await settle(page, 100);
ok(/Paste or type/.test(await page.locator('#sourcesWrap .src-gauge').first().textContent()), 'an empty source asks for text');

/* ── 4. the teacher page ──────────────────────────────────────────────── */
const ex = EXAMPLES[EXAMPLES.length - 1];
await page.selectOption('#exampleSelect', ex.key);
await page.click('#loadExampleBtn');
await settle(page, 250);
const stored = () => page.evaluate(() => {
  const name = localStorage.getItem('dbq:current');
  return JSON.parse(localStorage.getItem('dbq:data:' + name));
});
ok(!('showStats' in await stored()), 'a packet record has no showStats field while it is off');
ok(!(await page.isChecked('#statsToggle')), 'the teacher page is off by default');
await page.selectOption('#levelSelect', 'honors');
await page.click('#printBtn'); await settle(page, 150);
const offHtml = await printArea();
await page.check('#statsToggle');
await settle(page, 100);
eq((await stored()).showStats, true, 'turning it on saves it on the packet');
await page.click('#printBtn'); await settle(page, 150);
const onPages = await page.$$eval('#printArea .source-page', ps => ps.map(p => p.outerHTML));
const onText = await page.$$eval('#printArea .source-page', ps => ps.map(p => p.textContent));
eq(onPages.length, 1 + ex.sources.length + 4, 'one more page with it on');
ok(/Teacher page: source length and difficulty/.test(onText[onText.length - 1]), 'the extra page is the teacher page, last');
eq(onPages.slice(0, -1).join(''), offHtml, 'every student page is byte-identical with it on');
ex.sources.forEach((s, i) => {
  const a = R.analyze(s.text);
  const want = `Source ${'ABCD'[i]}: ${a.words} words, ${tagFor(a.grade)}`;
  ok(onText[onText.length - 1].includes(want), `the teacher page says "${want}"`);
});
// A composite is marked so on the teacher page too (AI-182), an excerpt is not.
const statLines = await page.$$eval('#printArea .stats-list li', ls => ls.map(l => l.textContent));
ex.sources.forEach((s, i) => {
  const composite = /Written for this packet/.test(s.citation);
  eq(/, composite \(written for this packet\)$/.test(statLines[i] || ''), composite,
    `teacher page line ${'ABCD'[i]} ${composite ? 'says' : 'does not say'} composite`);
});
// And an excerpt packet's lines carry no such mark.
{
  const rev = EXAMPLES.find(e => e.key === 'revolution');
  await page.selectOption('#exampleSelect', 'revolution');
  await page.click('#loadExampleBtn'); await settle(page, 250);
  await page.check('#statsToggle'); await settle(page, 100);
  await page.click('#printBtn'); await settle(page, 150);
  const revLines = await page.$$eval('#printArea .stats-list li', ls => ls.map(l => l.textContent));
  eq(revLines.map(l => /composite/.test(l) ? 'C' : 'V').join(''),
    rev.sources.map(s => /Written for this packet/.test(s.citation) ? 'C' : 'V').join(''),
    'Revolution: only the loyalist letter is marked composite on the teacher page');
  await page.uncheck('#statsToggle'); await settle(page, 100);
  await page.selectOption('#exampleSelect', ex.key);
  await page.click('#loadExampleBtn'); await settle(page, 250);
  await page.check('#statsToggle'); await settle(page, 100);
}
await page.click('#printAllLevelsBtn'); await settle(page, 150);
const allText = await page.$$eval('#printArea .source-page', ps => ps.map(p => p.textContent));
eq(allText.filter(t => /Teacher page/.test(t)).length, 1, '"Print all three levels" prints the teacher page once');
ok(/Teacher page/.test(allText[allText.length - 1]), 'and last');
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
ok(await page.isChecked('#statsToggle'), 'the setting survives a reload');
await page.uncheck('#statsToggle');
await settle(page, 100);
ok(!('showStats' in await stored()), 'turning it off removes the field again');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
