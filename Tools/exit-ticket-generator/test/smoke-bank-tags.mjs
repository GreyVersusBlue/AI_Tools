// smoke-bank-tags.mjs — My Prompts purpose tags, stars, paste import, the
// picker filters and yesterday's reteach reminder, on the live page (G19, AI-142).
//
//   node Tools/exit-ticket-generator/test/smoke-bank-tags.mjs
//
// The rules themselves are pinned in bank-logic.test.mjs; this holds the
// wiring: a bank saved before G19 loads and is stored unchanged; a pasted
// block of 12 lines with two repeats adds 10 and says 2 were skipped; a
// star and a tag survive a reload; the Purpose and Favourites filters
// narrow what Shuffle draws from My Prompts and are stored only once set;
// a triage marked "yesterday" puts a count (never a name) on the Prompt &
// Display tab, one marked today does not, and Dismiss holds for the day.
// The page clock is pinned, so the dates do not depend on when it runs.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8845;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/023-exit-ticket-generator.html';
const BANK_KEY = 'gvb-exit-ticket:customPrompts';
const SETTINGS_KEY = 'gvb-exit-ticket:settings';
const TRIAGE_KEY = 'gvb-exit-ticket:triage';
const NOW = new Date(2026, 11, 4, 10, 0, 0); // Friday 4 Dec 2026, 10:00 local
const TODAY = '2026-12-04';
const YESTERDAY = '2026-12-03';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1100 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.clock.setFixedTime(NOW);

const store = key => page.evaluate(k => localStorage.getItem(k), key);
async function seed(values) {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(v => {
    localStorage.clear();
    for (const [k, val] of Object.entries(v)) localStorage.setItem(k, typeof val === 'string' ? val : JSON.stringify(val));
  }, values);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page);
}

try {
  // 1. A bank saved before G19 loads, draws, and is not rewritten.
  const OLD_BANK = JSON.stringify([{ id: 'old1', text: 'Old prompt one' }, { id: 'old2', text: 'Old prompt two' }]);
  await seed({ [BANK_KEY]: OLD_BANK });
  eq(await page.locator('#bankList .bank-item-text').allTextContents(), ['Old prompt one', 'Old prompt two'], 'an older bank lists as it was');
  eq(await store(BANK_KEY), OLD_BANK, 'an older bank is stored byte-for-byte unchanged after load');
  eq(await page.locator('#bankList .bank-tag-btn[aria-pressed="true"]').count(), 0, 'an older bank shows no tag on');
  ok(!(await store(SETTINGS_KEY) || '').includes('purpose'), 'no purpose field in settings before one is chosen');
  ok(await page.locator('#reteachReminder').isHidden(), 'no triage: no reminder');

  // 2. Paste 12 lines with two repeats.
  await page.locator('#pasteBox summary').click();
  const PASTE = [
    'old prompt ONE',
    'Name one fact from today. #recall',
    'Predict tomorrow\'s topic. #prediction',
    '',
    'How did you work today? #self-assessment',
    'One word for today.',
    'Name one fact from today.',
    'Draw the main idea.',
    'What would you change?',
    'Ask one question you still have.',
    'Rate today 1-5. #recall',
    'Explain it to a friend.',
    'Tell a partner one thing.'
  ].join('\n');
  await page.fill('#pastePromptsInput', PASTE);
  await page.click('#pasteAddBtn');
  await settle(page);
  eq(await page.locator('#pasteNote').textContent(), 'Added 10 prompts, skipped 2 already listed.', 'the paste reports 10 added and 2 skipped');
  const afterPaste = JSON.parse(await store(BANK_KEY));
  eq(afterPaste.length, 12, 'the bank holds 2 + 10');
  eq(afterPaste.slice(0, 2), JSON.parse(OLD_BANK), 'the older entries are untouched by a paste');
  eq(afterPaste.filter(p => p.tags).map(p => [p.text, p.tags]), [
    ['Name one fact from today.', ['recall']],
    ['Predict tomorrow\'s topic.', ['prediction']],
    ['How did you work today?', ['self-assessment']],
    ['Rate today 1-5.', ['recall']]
  ], 'the #purpose suffixes became tags');
  eq(await page.inputValue('#pastePromptsInput'), '', 'the box empties after an add');

  // 3. A star and a tag survive a reload.
  const row = page.locator('#bankList li', { hasText: 'Draw the main idea.' });
  await row.locator('.bank-star-btn').click();
  await row.locator('.bank-tag-btn[data-tag="reflection"]').click();
  await settle(page);
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-tag'));
  eq(focused, 'reflection', 'focus stays on the tag just pressed');
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page);
  const row2 = page.locator('#bankList li', { hasText: 'Draw the main idea.' });
  eq(await row2.locator('.bank-star-btn').getAttribute('aria-pressed'), 'true', 'the star persists across reload');
  eq(await row2.locator('.bank-tag-btn[data-tag="reflection"]').getAttribute('aria-pressed'), 'true', 'the tag persists across reload');
  const stored = JSON.parse(await store(BANK_KEY)).find(p => p.text === 'Draw the main idea.');
  eq({ fav: stored.fav, tags: stored.tags }, { fav: true, tags: ['reflection'] }, 'stored as fav: true and tags');
  // Star "Name one fact" too, for the filter checks.
  await page.locator('#bankList li', { hasText: 'Name one fact from today.' }).locator('.bank-star-btn').click();

  // 4. The filters narrow My Prompts.
  async function drawn(n) {
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      await page.click('#shuffleBtn');
      seen.add(await page.locator('#promptText').textContent());
    }
    return [...seen].sort();
  }
  await page.selectOption('#categorySelect', 'mine');
  await page.selectOption('#purposeSelect', 'recall');
  eq(await drawn(12), ['Name one fact from today.', 'Rate today 1-5.'], 'Purpose: Recall draws only the recall-tagged prompts');
  ok((await store(SETTINGS_KEY)).includes('"purpose":"recall"'), 'the purpose is stored once chosen');
  await page.check('#favOnlyCheck');
  eq(await drawn(6), ['Name one fact from today.'], 'Recall + Favourites only draws the one starred recall prompt');
  await page.selectOption('#purposeSelect', 'prediction');
  eq(await page.locator('#promptText').textContent(), 'None of My Prompts matches the Purpose and Favourites filters.', 'an empty filter says so');
  await page.selectOption('#purposeSelect', '');
  await page.uncheck('#favOnlyCheck');
  const st = JSON.parse(await store(SETTINGS_KEY));
  ok(!('purpose' in st) && !('favOnly' in st), 'back to the defaults, neither field is stored');
  await page.selectOption('#categorySelect', 'math');
  await page.check('#includeMineCheck');
  await page.selectOption('#purposeSelect', 'reflection');
  const mixed = await drawn(40);
  ok(mixed.includes('Draw the main idea.'), 'with a subject category, the reflection prompt can be drawn');
  ok(!mixed.some(t => ['Name one fact from today.', 'Rate today 1-5.', 'One word for today.'].includes(t)), 'and no other My Prompt is');
  ok(mixed.length > 2, 'the built-in prompts are not narrowed by Purpose');
  await page.selectOption('#purposeSelect', '');

  // 5. The reteach reminder.
  const roster = [
    { id: 's1', name: 'Amira Quill', status: 'reteach' },
    { id: 's2', name: 'Bastian Roe', status: 'got' },
    { id: 's3', name: 'Cleo Fenn', status: 'reteach' },
    { id: 's4', name: 'Dov Hart', status: 'almost' }
  ];
  await seed({ [TRIAGE_KEY]: { groupSize: 4, students: roster, savedOn: YESTERDAY } });
  ok(await page.locator('#reteachReminder').isVisible(), 'a triage saved yesterday shows the reminder');
  eq(await page.locator('#reteachReminderText').textContent(), 'Yesterday’s reteach list: 2 students', 'with the reteach count');
  const bankText = await page.locator('#panel-bank').innerText();
  ok(!roster.some(s => bankText.includes(s.name)), 'the Prompt & Display tab shows no name');
  eq((await a11yScan(page, { include: '#panel-bank' })).length, 0, 'axe: no serious violation on the tab with the reminder and filters');
  await page.click('#reteachOpenBtn');
  ok(await page.locator('#panel-triage').isVisible(), 'Open triage switches to the Paper Triage tab');
  await page.click('.tab-btn[data-tab="bank"]');
  await page.click('#reteachDismissBtn');
  ok(await page.locator('#reteachReminder').isHidden(), 'Dismiss hides it');
  const dismissed = JSON.parse(await store(TRIAGE_KEY));
  eq([dismissed.savedOn, dismissed.dismissedOn], [YESTERDAY, TODAY], 'Dismiss records the day and leaves savedOn alone');
  await page.reload({ waitUntil: 'networkidle' });
  ok(await page.locator('#reteachReminder').isHidden(), 'and it stays dismissed for the day');

  await seed({ [TRIAGE_KEY]: { groupSize: 4, students: roster, savedOn: TODAY } });
  ok(await page.locator('#reteachReminder').isHidden(), 'a triage saved today shows no reminder');
  await seed({ [TRIAGE_KEY]: { groupSize: 4, students: roster } });
  ok(await page.locator('#reteachReminder').isHidden(), 'a triage saved before G19 (no date) shows no reminder');
  await seed({ [TRIAGE_KEY]: { groupSize: 4, students: roster, savedOn: '2026-11-30' } });
  ok(/^Reteach list from Monday, .*: 2 students$/.test(await page.locator('#reteachReminderText').textContent()), 'an older list names its day');

  // Marking a status today dates the triage today, which clears the reminder.
  await page.click('.tab-btn[data-tab="triage"]');
  await page.locator('.triage-row[data-id="s2"] .triage-opt[data-status="reteach"]').click();
  await page.click('.tab-btn[data-tab="bank"]');
  eq(JSON.parse(await store(TRIAGE_KEY)).savedOn, TODAY, 'a tap today dates the triage today');
  ok(await page.locator('#reteachReminder').isHidden(), 'and the reminder goes');

  eq(errors, [], 'no page errors');
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}

console.log(`\nsmoke-bank-tags: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
