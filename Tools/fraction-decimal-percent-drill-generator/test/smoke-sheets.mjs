// smoke-sheets.mjs — 061's Sheet and Picture controls on the page (M14, AI-185).
//
//   node Tools/fraction-decimal-percent-drill-generator/test/smoke-sheets.mjs
//
// fdp-sheets.test.mjs holds the arithmetic. This drives the page:
//   - switching the Sheet redraws from the same seed: Compare and order shows its sets of
//     five, a blank line on the worksheet and a marked one on the key; Percent shows its
//     problems with blank answers and a key;
//   - the key's order is the worksheet's numbers, least to greatest (re-read with BigInt);
//   - a Picture beside Convert rows: a bar or a grid in a fifth column on both tables,
//     "n/a" on a negative row, and "about" only under a grid that rounds;
//   - the state is saved and shared only when not the default, a link reopens the same
//     sheet, an old link (no sheet field) and junk open as Convert;
//   - each print button prints the sheet that is showing, with its own title, and a
//     12-row sheet of each kind is one page for the worksheet and one for the key (above 1
//     with pictures, whose rows hold up to five bars, at most two each);
//   - no serious axe violation on each sheet, and no console error.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8972;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/061-fraction-decimal-percent-drill-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function readShown(text) {
  let m = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(text), num, den;
  if (m) { den = BigInt(m[4]); num = BigInt(m[2]) * den + BigInt(m[3]); }
  else if ((m = /^(-?)(\d+)\/(\d+)$/.exec(text))) { num = BigInt(m[2]); den = BigInt(m[3]); }
  else if ((m = /^(-?)(\d+)(?:\.(\d+))?(%?)$/.exec(text))) {
    const f = m[3] || ''; num = BigInt(m[2] + f); den = 10n ** BigInt(f.length) * (m[4] ? 100n : 1n);
  } else return null;
  return { num: m[1] ? -num : num, den };
}

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1100, height: 900 });

const fresh = async (settings) => {
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('fdp_settings_v1', JSON.stringify(s)); }, settings || null);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await settle(page, 150);
};
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('fdp_settings_v1')));
const orderSets = (id) => page.evaluate((id) => [...document.querySelectorAll('#' + id + ' .order-set')].map((s) => ({
  nums: [...s.querySelectorAll('.order-nums span')].map((x) => x.textContent),
  boxes: [...s.querySelectorAll('.order-box')].map((x) => x.textContent.trim()),
  marks: s.querySelectorAll('svg circle').length,
  labels: [...s.querySelectorAll('svg text')].map((x) => x.textContent),
})), id);

const BASE_S = { difficulty: 'medium', givenForm: 'random', rowCount: 12, lockSeed: true, seed: 20261205 };

/* ── 1. Convert is the default and is untouched ─────────────────────────── */
{
  await fresh(BASE_S);
  eq([await page.inputValue('#sheet'), await page.inputValue('#picture')], ['convert', 'none'], 'the page opens on Convert with no picture');
  eq(await page.evaluate(() => document.querySelector('#keyTable tr').children.length), 4, 'the Convert table has its four columns');
  ok(await page.isHidden('#worksheetBody') && await page.isVisible('#worksheetTable'), 'the table shows and the new body does not');
  ok(await page.isHidden('#sheetHint'), 'no hint under the controls on Convert');
  eq(Object.keys(await saved()), ['difficulty', 'givenForm', 'rowCount', 'lockSeed', 'seed'], 'a Convert sheet saves the fields it always did');
}

/* ── 2. Compare and order ───────────────────────────────────────────────── */
{
  const before = await page.inputValue('#seedDisplay');
  await page.selectOption('#sheet', 'order');
  await settle(page, 150);
  eq(await page.inputValue('#seedDisplay'), before, 'switching the sheet keeps the seed');
  ok(await page.isHidden('#worksheetTable') && await page.isVisible('#worksheetBody'), 'the order sheet replaces the table');
  ok(await page.isHidden('#pictureField'), 'the Picture control is the Convert sheet\'s only');
  ok(await page.isDisabled('#givenForm'), 'Given form does not apply to the order sheet');
  ok(/4 sets of five/.test(await page.textContent('#sheetHint')), 'the hint says how many sets: ' + await page.textContent('#sheetHint'));
  const ws = await orderSets('worksheetBody');
  await page.click('.tab-btn[data-view="key"]');
  const key = await orderSets('keyBody');
  eq(ws.length, 4, '12 rows make 4 sets');
  eq(key.map((s) => s.nums), ws.map((s) => s.nums), 'the key shows the same numbers as the worksheet');
  ok(ws.every((s) => s.nums.length === 5 && s.boxes.length === 5 && s.boxes.every((b) => b === '')), 'each worksheet set has five numbers and five blank boxes');
  ok(ws.every((s) => s.marks === 0) && key.every((s) => s.marks === 5), 'the worksheet line is blank and the key line marks five points');
  let sorted = true;
  key.forEach((s) => {
    const want = s.nums.map(readShown).sort((a, b) => (a.num * b.den < b.num * a.den ? -1 : 1)).map((v) => `${v.num}/${v.den}`);
    const got = s.boxes.map(readShown).map((v) => `${v.num}/${v.den}`);
    if (JSON.stringify(want) !== JSON.stringify(got)) sorted = false;
    if (!s.nums.every((n) => s.labels.includes(n))) sorted = false;
  });
  ok(sorted, 'each key set is its numbers least to greatest, and its line labels each in the form given');
  eq((await saved()).sheet, 'order', 'the sheet is saved');
  // the line spans 0..3 above 1, -1..1 with negatives
  await page.selectOption('#range', 'improper');
  await page.click('#generateBtn');
  ok((await orderSets('keyBody')).every((s) => ['0', '1', '2', '3'].every((l) => s.labels.includes(l))), 'above 1, the line is labelled 0 to 3');
  await page.selectOption('#range', 'proper');
  await page.check('#negatives');
  await page.click('#generateBtn');
  const neg = await orderSets('keyBody');
  ok(neg.every((s) => s.labels.includes('-1') && s.labels.includes('1') && s.nums.some((n) => n.startsWith('-'))), 'with negatives, a -1 to 1 line and a negative in every set');
  await page.uncheck('#negatives');
  const v = await a11yScan(page, { impact: 'serious' });
  eq(v.map((x) => x.id), [], 'no serious axe violation on the order sheet');
}

/* ── 3. Percent of and percent change ───────────────────────────────────── */
{
  await page.selectOption('#sheet', 'percent');
  await settle(page, 150);
  ok(await page.isDisabled('#difficulty') && await page.isDisabled('#range') && await page.isDisabled('#negatives'), 'the controls that do not apply are off');
  const rowsOf = (id) => page.evaluate((id) => [...document.querySelectorAll('#' + id + ' table tr')].slice(1).map((tr) => [...tr.children].map((c) => c.textContent.trim())), id);
  await page.click('.tab-btn[data-view="worksheet"]');
  const ws = await rowsOf('worksheetBody');
  const key = await rowsOf('keyBody');
  eq(ws.length, 12, 'twelve problems');
  ok(ws.every((r) => r[2] === ''), 'the worksheet answers are blank');
  eq(key.map((r) => r[1]), ws.map((r) => r[1]), 'the key has the same problems');
  let right = true;
  for (const [, prob, ans] of key) {
    let m;
    if ((m = /^(\d+)% of (\d+) =$/.exec(prob))) { if (BigInt(ans) * 100n !== BigInt(m[1]) * BigInt(m[2])) right = false; }
    else if ((m = /^(\d+) is (\d+)% of what number\?$/.exec(prob))) { if (BigInt(m[1]) * 100n !== BigInt(m[2]) * BigInt(ans)) right = false; }
    else if ((m = /^From (\d+) to (\d+): percent increase or decrease\?$/.exec(prob))) {
      const a = /^(\d+)% (increase|decrease)$/.exec(ans);
      const from = BigInt(m[1]), to = BigInt(m[2]);
      if (!a || (to > from ? to - from : from - to) * 100n !== BigInt(a[1]) * from || (to > from) !== (a[2] === 'increase')) right = false;
    } else right = false;
  }
  ok(right, 'every key answer is right: ' + JSON.stringify(key.slice(0, 3)));
  eq([key.filter((r) => / of \d+ =$/.test(r[1])).length, key.filter((r) => /what number/.test(r[1])).length, key.filter((r) => /^From/.test(r[1])).length], [4, 4, 4], 'a third of each kind');
  const v = await a11yScan(page, { impact: 'serious' });
  eq(v.map((x) => x.id), [], 'no serious axe violation on the percent sheet');
}

/* ── 4. pictures beside Convert rows ────────────────────────────────────── */
{
  await fresh({ ...BASE_S, sheet: 'percent' });
  await page.selectOption('#sheet', 'convert');
  await settle(page, 100);
  ok(await page.isVisible('#pictureField'), 'the Picture control is back on Convert');
  const keyBefore = await page.evaluate(() => [...document.querySelectorAll('#keyTable tr')].map((tr) => [...tr.children].slice(0, 4).map((c) => c.textContent)));
  await page.selectOption('#picture', 'bar');
  await settle(page, 100);
  const keyAfter = await page.evaluate(() => [...document.querySelectorAll('#keyTable tr')].map((tr) => [...tr.children].slice(0, 4).map((c) => c.textContent)));
  eq(keyAfter, keyBefore, 'a picture adds a column and changes no row');
  const cols = await page.evaluate(() => [...document.querySelectorAll('#worksheetTable tr, #keyTable tr')].map((tr) => tr.children.length));
  ok(cols.every((n) => n === 5), 'both tables have a fifth, Picture, column');
  ok(await page.evaluate(() => [...document.querySelectorAll('#worksheetTable td.pic')].every((td) => td.querySelector('svg'))), 'every worksheet row has a bar');
  await page.selectOption('#picture', 'grid');
  await settle(page, 100);
  ok(await page.evaluate(() => document.querySelectorAll('#keyTable td.pic svg').length === 12), 'every key row has a grid');
  // 1/3 on a fixed hard sheet: a grid that rounds says "about" in the key only
  await fresh({ ...BASE_S, difficulty: 'medium', givenForm: 'fraction', picture: 'grid' });
  const notes = await page.evaluate(() => [...document.querySelectorAll('#keyTable tr')].slice(1).map((tr) => [tr.children[1].textContent, tr.children[4].textContent]));
  const third = notes.find(([f]) => /^\d+\/(3|6)$/.test(f));
  if (third) ok(/^about /.test(third[1]), `${third[0]}'s grid says "about": ${third[1]}`);
  else ok(notes.every(([, n]) => !/about/.test(n)), 'no rounding row, no "about"');
  ok(await page.evaluate(() => ![...document.querySelectorAll('#worksheetTable td.pic')].some((td) => /about/.test(td.textContent))), 'the worksheet never says "about"');
  eq((await saved()).picture, 'grid', 'the picture is saved');
  await fresh({ ...BASE_S, negatives: true, picture: 'bar' });
  const negRows = await page.evaluate(() => [...document.querySelectorAll('#keyTable tr')].slice(1).filter((tr) => tr.children[1].textContent.startsWith('-')).map((tr) => tr.children[4].textContent));
  ok(negRows.length > 0 && negRows.every((t) => t === 'n/a'), 'a negative row\'s picture is "n/a"');
  const v = await a11yScan(page, { impact: 'serious' });
  eq(v.map((x) => x.id), [], 'no serious axe violation with pictures on');
}

/* ── 5. links ───────────────────────────────────────────────────────────── */
{
  const shareLink = async () => {
    await page.click('#shareBtn');
    await settle(page, 250);
    return page.evaluate(() => {
      let captured = null;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { captured = t; return Promise.resolve(); } } });
      document.querySelector('.share-sheet button[data-share="copy"]').click();
      return new Promise((r) => setTimeout(() => { window.Share.close(); r(captured); }, 60));
    });
  };
  const payloadOf = (u) => page.evaluate((x) => window.StateLink.decodeState(new URL(x).searchParams.get('drill')), u);
  await fresh({ ...BASE_S });
  eq(Object.keys(await payloadOf(await shareLink())), ['difficulty', 'givenForm', 'rowCount', 'seed'], 'a Convert link carries the four fields it always did');
  await page.selectOption('#sheet', 'order');
  await settle(page, 100);
  const link = await shareLink();
  eq((await payloadOf(link)).sheet, 'order', 'an order sheet\'s link carries the sheet');
  const sent = await page.textContent('#keyBody');
  const receiver = await prepPage(browser, BASE, { width: 1100, height: 900 });
  await receiver.goto(link, { waitUntil: 'domcontentloaded' });
  await settle(receiver, 300);
  eq(await receiver.inputValue('#sheet'), 'order', 'the other device opens on the order sheet');
  eq(await receiver.textContent('#keyBody'), sent, 'with the same sets and the same key');
  // a link from before the Sheet control opens as Convert
  const old = await page.evaluate(() => window.StateLink.buildShareUrl('drill', { difficulty: 'easy', givenForm: 'random', rowCount: 8, seed: 5 }));
  await receiver.goto(old, { waitUntil: 'domcontentloaded' });
  await settle(receiver, 200);
  eq([await receiver.inputValue('#sheet'), await receiver.inputValue('#picture')], ['convert', 'none'], 'an old link opens as Convert with no picture');
  eq(await receiver.evaluate(() => document.querySelectorAll('#keyTable tr').length), 9, 'with its eight rows');
  const junk = await page.evaluate(() => window.StateLink.buildShareUrl('drill', { difficulty: 'easy', givenForm: 'random', rowCount: 8, seed: 5, sheet: '<img src=x onerror=alert(1)>', picture: 7 }));
  await receiver.goto(junk, { waitUntil: 'domcontentloaded' });
  await settle(receiver, 200);
  eq([await receiver.inputValue('#sheet'), await receiver.inputValue('#picture')], ['convert', 'none'], 'junk in a link opens as Convert');
  eq(receiver.__errs.length, 0, 'and without a console error');
  await receiver.context().close();
}

/* ── 6. paper ────────────────────────────────────────────────────────────── */
{
  const pdfPages = async () => {
    const buf = await page.pdf({ format: 'Letter', printBackground: true });
    return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  };
  await page.evaluate(() => { window.print = () => {}; });
  for (const [sheet, extra, title] of [
    ['order', {}, 'Compare and Order: Fractions, Decimals and Percents'],
    ['order', { range: 'both', negatives: true }, 'Compare and Order: Fractions, Decimals and Percents'],
    ['percent', {}, 'Percent Of and Percent Change'],
    ['convert', { picture: 'bar', range: 'mixed' }, 'Fraction–Decimal–Percent Conversion Drill'],
    ['convert', { picture: 'grid' }, 'Fraction–Decimal–Percent Conversion Drill'],
  ]) {
    await fresh({ ...BASE_S, ...extra, sheet });
    await page.evaluate(() => { window.print = () => {}; });
    await page.click('#printWorksheetBtn');
    eq(await page.textContent('#printWorksheetTitle'), title, `${sheet} prints under its own title`);
    const which = sheet === 'convert' ? '#printKeyTable' : '#printKeyBody';
    ok((await page.textContent(which)).trim().length > 0, `${sheet}: the printed key holds the sheet`);
    const pages = await pdfPages();
    if (extra.picture && extra.range && extra.range !== 'proper') {
      // above 1, a row's picture is up to five bars, so the sheet may run to a second page (measured: 3 in all)
      ok(pages >= 2 && pages <= 4, `${sheet} ${JSON.stringify(extra)}, 12 rows: no more than two pages each for the worksheet and the key (got ${pages})`);
    } else {
      eq(pages, 2, `${sheet} ${JSON.stringify(extra)}, 12 rows: one page for the worksheet and one for the key`);
    }
  }
}

eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs));
eq(page.__blocked.length, 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
