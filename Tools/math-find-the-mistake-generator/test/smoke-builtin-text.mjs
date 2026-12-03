// smoke-builtin-text.mjs — Math "Find the Mistake": the 18 built-in problems read correctly.
//
//   node Tools/math-find-the-mistake-generator/test/smoke-builtin-text.mjs        (port 8798)
//
// What this suite holds down (F2, CACHE_VERSION v626):
//
//   The bank. The Problem bank tab lists exactly 18 built-ins, ids b0-b17 in
//   order (they are stored in mftm_disabled_builtins_v1, so they must not
//   move), with 4 elementary, 11 middle and 3 high-school rows.
//
//   What reaches the projector. Every built-in is walked on the display tab,
//   with both reveals pressed, and its problem, work, fix and explanation are
//   read as rendered text. None may contain "&" followed by a letter or "#":
//   b2's fix used to be "&frac36; + &frac26;", entities HTML does not have, so
//   the teacher saw those characters literally. No glyph fraction (½ ⅓ ⅔ ⅚)
//   remains: fractions are written one way, with a slash.
//
//   The rewritten text. b3's and b11's explanations were garbled; they hold
//   the exact sentences now, b2 shows 3/6 + 2/6 = 5/6, b7 ends in 1 1/2.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 8798;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/066-math-find-the-mistake-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const MINUS = '−';
const EXPECT = {
  b2: { problem: 'Add: 1/2 + 1/3', work: '1/2 + 1/3 = 2/3', fix: '3/6 + 2/6 = 5/6' },
  b3: { explain: 'To undo ' + MINUS + '5, add 5 to both sides: 11 + 5 = 16, so 2x = 16 and x = 8. The work subtracted 5 from 11 instead.' },
  b6: { explain: 'Multiply 25 × 4 = 100, then place the decimal point two places from the right (one place in each factor): 1.00 = 1.' },
  b7: { fix: '3/4 × 2/1 = 6/4 = 1 1/2' },
  b11: { explain: 'Multiply before you subtract: 2(2) = 4, so 5 ' + MINUS + ' 4 = 1. The work subtracted 5 ' + MINUS + ' 2 first, which ignores the order of operations.' },
};

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1300, height: 950 });
try {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page);

  // ---- The bank view ----
  await page.click('.tab-btn[data-stage="bank"]');
  const bank = await page.$$eval('#bankList .bank-row', (rows) => rows.map((r) => {
    const t = r.querySelector('[data-toggle]');
    const pills = [...r.querySelectorAll('.cat-pill')].map((p) => p.textContent.trim());
    return { id: t ? t.getAttribute('data-toggle') : null, problem: r.querySelector('strong').textContent, pills };
  }));
  eq(bank.length, 18, 'the bank lists 18 problems with no custom rows');
  eq(bank.map((r) => r.id).join(','), Array.from({ length: 18 }, (_, i) => 'b' + i).join(','), 'built-in ids are b0-b17 in order');
  const bandOf = (r) => r.pills[1] || '';
  const count = (re) => bank.filter((r) => re.test(bandOf(r))).length;
  eq(count(/elem/i), 4, 'elementary rows');
  eq(count(/middle/i), 11, 'middle-school rows');
  eq(count(/high/i), 3, 'high-school rows');
  eq(await page.textContent('#bankCount'), '18', 'bank count heading');

  // ---- Every built-in on the projector, both reveals pressed ----
  await page.click('.tab-btn[data-stage="display"]');
  const shown = [];
  for (let i = 0; i < 18; i++) {
    await page.click('#revealBtn');
    await page.click('#revealBtn');
    shown.push(await page.evaluate(() => ({
      num: document.getElementById('displayNum').textContent,
      problem: document.getElementById('displayProblem').textContent,
      work: document.getElementById('displayWork').innerText,
      fix: document.getElementById('displayFix').innerText,
      explain: document.getElementById('displayExplain').textContent,
      fixShown: document.getElementById('displayFix').classList.contains('shown'),
      explainShown: document.getElementById('displayExplain').classList.contains('shown'),
    })));
    await page.click('#nextBtn');
  }
  eq(shown[0].num, 'Problem 1 of 18', 'the display walks 18 problems');
  ok(shown.every((s) => s.fixShown && s.explainShown), 'both reveals open on every problem');
  shown.forEach((s, i) => {
    const id = 'b' + i;
    eq(s.problem, bank[i].problem, `${id}: the projector shows the bank's problem`);
    for (const f of ['problem', 'work', 'fix', 'explain']) {
      ok(s[f].trim().length > 0, `${id}.${f} is not empty`);
      ok(!/&[a-z#]/i.test(s[f]), `${id}.${f} shows no raw entity (got ${JSON.stringify(s[f])})`);
      ok(!/[½⅓⅔⅚¼¾⅙⅛]/.test(s[f]), `${id}.${f} has no glyph fraction (got ${JSON.stringify(s[f])})`);
    }
  });
  for (const [id, fields] of Object.entries(EXPECT)) {
    const s = shown[Number(id.slice(1))];
    for (const [f, want] of Object.entries(fields)) eq(s[f].replace(/\s*\n\s*/g, '\n').trim(), want, `${id}.${f}`);
  }
  eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs));
  eq(page.__blocked.length, 0, 'nothing left the site: ' + JSON.stringify(page.__blocked));
} finally {
  await browser.close();
  server.close();
}

console.log(`\nsmoke-builtin-text: ${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
