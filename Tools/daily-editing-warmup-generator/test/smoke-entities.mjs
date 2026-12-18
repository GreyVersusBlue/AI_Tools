// smoke-entities.mjs — 055 Daily Editing Warm-Up never shows a literal HTML entity.
//
//   node Tools/daily-editing-warmup-generator/test/smoke-entities.mjs
//
// The bug this pins (found in #208): the built-in sentences were stored with
// `&rsquo;` inside them, and the page's three sinks disagreed. The corrected
// sentence was set with innerHTML (entity decoded), the broken one with
// textContent (entity shown as the six characters "&rsquo;"), so two projector
// rows displayed "they&rsquo;re" on a classroom wall. The fix stores the real
// character and routes both sentences through textContent / escapeHtml.
// `check:entities` could not see it (an array literal, read back through a
// variable) — its data-flow rule now can, and this suite is the other half:
// it looks at what the page actually renders, on every surface a sentence
// reaches, rather than at the source.
//
// Surfaces: the projector (broken + corrected), the worksheet and its key, and
// the sentence bank. Plus a round trip: a sentence a teacher types that
// contains entity-shaped text must come back exactly as typed on all of them.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 8261;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/055-daily-editing-warmup-generator.html';
const ENTITY = /&(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});/;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
page.__errs = [];
page.on('pageerror', e => page.__errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error') page.__errs.push(m.text()); });

console.log('055 Daily Editing Warm-Up — no literal entities on any surface');

await page.goto(PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);

/* ── 1. projector: step through every built-in sentence ──────────────────── */
// The Grade menu opens on Grades 6–8 (WE08); "All grades 6–12" is the whole bank, band rows included.
await page.selectOption('#gradeFilter', 'all');
await settle(page, 150);
const total = await page.evaluate(() => document.getElementById('displayNum').textContent);
const n = Number((/of (\d+)/.exec(total) || [])[1]);
const bankSize = await page.evaluate(() => window.DegBank.ROWS.length);
ok(bankSize >= 231 && n === bankSize, `the projector shows every built-in sentence in deg-bank.js (${total}; the bank has ${bankSize})`);

const shown = [];
for (let i = 0; i < n; i++) {
  shown.push(await page.evaluate(() => ({
    broken: document.getElementById('displayBroken').textContent,
    fixed: document.getElementById('displayFixed').textContent,
    why: document.getElementById('displayWhy').textContent,
  })));
  await page.click('#nextBtn');
}
const leakedProjector = shown.filter(s => ENTITY.test(s.broken) || ENTITY.test(s.fixed) || ENTITY.test(s.why));
ok(shown.every(s => s.why.length > 10), 'every built-in sentence has its why on the projector (E01)');
eq(leakedProjector.length, 0, 'no built-in sentence projects a literal entity: ' + JSON.stringify(leakedProjector.slice(0, 2)));
ok(shown.some(s => s.fixed.includes('’')), 'the curly apostrophe renders as the character itself on the projector');
ok(shown.some(s => s.broken.includes('’')), 'and so does a broken sentence that contains one');

/* ── 2. worksheet and key ────────────────────────────────────────────────── */
await page.click('[data-stage="sheet"]');
await page.fill('#sheetCount', '30');
await page.click('#buildSheetBtn');
const sheet = await page.evaluate(() => ({
  problems: document.getElementById('sheetProblems').textContent,
  key: document.getElementById('sheetKey').textContent,
}));
ok(sheet.problems.length > 200 && sheet.key.length > 200, 'the worksheet and key built');
ok(!ENTITY.test(sheet.problems), 'the worksheet shows no literal entity');
ok(!ENTITY.test(sheet.key), 'the answer key shows no literal entity');

/* ── 2b. the Monday to Friday week and the proofreading-marks legend (E02) ── */
await page.click('#weekBuildBtn');
const extra = await page.evaluate(() => ({
  week: document.getElementById('setWeek').textContent,
  legend: document.getElementById('setLegend').textContent,
  note: document.getElementById('weekNote').textContent,
}));
ok(extra.week.length > 200, 'the week built');
ok(!ENTITY.test(extra.week), 'the week and its key show no literal entity');
ok(extra.legend.includes('Proofreading Marks') && extra.legend.includes('Please don’t run.'), 'the legend is on the page, with its curly apostrophe as the character');
ok(!ENTITY.test(extra.legend), 'the legend shows no literal entity');
ok(!ENTITY.test(extra.note), 'the week note shows no literal entity');

/* ── 3. the bank, then a typed round trip on every surface ───────────────── */
const TYPED_BROKEN = 'tom &amp; jerry cant &rsquo; stop';
const TYPED_FIXED = 'Tom &amp; Jerry can’t stop.';
const TYPED_WHY = 'Names take capitals &mdash; and so does &lt;I&gt;.';
await page.click('[data-stage="bank"]');
await page.fill('#newBroken', TYPED_BROKEN);
await page.fill('#newFixed', TYPED_FIXED);
await page.fill('#newWhy', TYPED_WHY);
await page.click('#addSentenceBtn');
await settle(page, 200);

const bank = await page.evaluate(() => ({
  text: document.getElementById('bankList').textContent,
  editBroken: [...document.querySelectorAll('.edit-broken')].map(t => t.value),
  editFixed: [...document.querySelectorAll('.edit-fixed')].map(t => t.value),
  editWhy: [...document.querySelectorAll('.edit-why')].map(t => t.value),
}));
ok(bank.editWhy.includes(TYPED_WHY), 'a typed why is editable exactly as typed');
ok(!ENTITY.test(bank.text.replace(TYPED_BROKEN, '').replace(TYPED_FIXED, '').replace(TYPED_WHY, '')), 'the built-in bank rows show no literal entity');
ok(bank.editBroken.includes(TYPED_BROKEN), 'a typed broken sentence is editable exactly as typed (no double-escaping)');
ok(bank.editFixed.includes(TYPED_FIXED), 'a typed correction is editable exactly as typed');

// Show only the new sentence on the projector: step until it comes up.
await page.click('[data-stage="display"]');
let seen = null;
for (let i = 0; i < n + 2 && !seen; i++) {
  const s = await page.evaluate(() => ({
    broken: document.getElementById('displayBroken').textContent,
    fixed: document.getElementById('displayFixed').textContent,
    why: document.getElementById('displayWhy').textContent,
  }));
  if (s.broken === TYPED_BROKEN) seen = s;
  else await page.click('#nextBtn');
}
ok(!!seen, 'the typed sentence reaches the projector');
if (seen) eq(seen.fixed, TYPED_FIXED, 'with its correction, character for character');
if (seen) eq(seen.why, TYPED_WHY, 'and its why, character for character');

await page.click('[data-stage="sheet"]');
await page.fill('#sheetCount', '30');
await page.click('#buildSheetBtn');
const sheet2 = await page.evaluate(() => ({
  problems: document.getElementById('sheetProblems').textContent,
  key: document.getElementById('sheetKey').textContent,
}));
ok(sheet2.problems.includes(TYPED_BROKEN), 'the worksheet prints the typed sentence exactly as typed');
ok(sheet2.key.includes(TYPED_FIXED), 'the key prints the typed correction exactly as typed');
ok(sheet2.key.includes(TYPED_WHY), 'and the typed why exactly as typed');


/* ── 2c. Edit the paragraph (E02 part 2): all 24, shown, revealed and as the printed sheet ── */
await page.click('[data-stage="paragraph"]');
const pgSeen = [];
for (let i = 0; i < 24; i++) {
  await page.click('#pgRevealBtn');
  await page.click('#pgPrintBtn');
  pgSeen.push(await page.evaluate(() => ({
    text: document.getElementById('pgText').textContent,
    errors: document.getElementById('pgErrors').textContent,
    sheet: document.getElementById('setPara').textContent,
  })));
  await page.evaluate(() => document.body.removeAttribute('data-print'));
  await page.click('#pgRevealBtn');
  pgSeen.push({ text: await page.evaluate(() => document.getElementById('pgText').textContent), errors: '', sheet: '' });
  await page.click('#pgNextBtn');
}
ok(pgSeen.every(s => s.text.length > 40), 'every paragraph has text');
eq(pgSeen.filter(s => ENTITY.test(s.text) || ENTITY.test(s.errors) || ENTITY.test(s.sheet)).length, 0, 'no paragraph, error list or printed sheet shows a literal entity');
ok(pgSeen.some(s => s.text.includes('’')) && pgSeen.some(s => s.text.includes('“')), 'curly apostrophes and quotes render as the characters themselves');

eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs));
eq(page.__blocked.length, 0, 'nothing went offsite: ' + JSON.stringify(page.__blocked));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
