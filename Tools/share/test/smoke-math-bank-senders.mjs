// smoke-math-bank-senders.mjs — "Add to question bank" on 026, 061, 066, 081 and 098 (wishlist WM21, AI-474), in a real browser.
//
//   node Tools/share/test/smoke-math-bank-senders.mjs        (port 11120)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (the font GitHub CI renders with)
//
// The pure half (every template's prompt, the link and the file) is Tools/share/test/math-bank-senders.test.mjs. Here:
//   1. EACH PAGE. The button is there, has the page's own look, is not on the printed page; pressing it opens a name box that
//      is prefilled (title and day), focused, with the keyboard working (Enter sends, Escape closes and gives the focus back);
//      nothing is sent before "Open"; what is sent is the sheet ON SCREEN NOW (a new sheet changes it); 360 px does not
//      scroll sideways, with the box open; the box has no serious axe violation.
//   2. 026 END TO END. The real new tab is 030, its arrival card shows the problems and a named set box with the name typed,
//      nothing is stored until "Add", and Add stores the questions and a set holding them in the sheet's order. A 100-problem
//      sheet of the longest template says it is too long for a link, sends nothing and offers the bank file, whose questions
//      are the sheet's. A second version / a level tab is what is sent when it is the one showing.
// Exits 1 on any failure.

import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11120;
const BASE = `http://127.0.0.1:${PORT}`;
const T = f => BASE + '/Tools/' + f;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

/** Stub window.open so a press records its URL instead of opening a tab. */
async function stubOpen(page) {
  await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
}
const payloadOf = (page, url) => page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('questions')), url);
const hasSideways = page => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const box = (page, sel) => page.$eval(sel, n => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, vis: r.width > 0 && getComputedStyle(n).visibility !== 'hidden' }; });

/** The contrast ratio of each text element of `sel` against what is behind it, in the page's light and dark themes. */
async function contrasts(page, sel) {
  const out = {};
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate(t => { document.documentElement.setAttribute('data-theme', t); }, theme);
    await settle(page, 150);
    out[theme] = await page.evaluate(q => {
      const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const bgOf = n => { let c = { r: 255, g: 255, b: 255 }; const chain = []; for (let e = n; e; e = e.parentElement) chain.push(e); for (const e of chain.reverse()) { const b = parse(getComputedStyle(e).backgroundColor); if (b && b.a > 0) c = { r: c.r * (1 - b.a) + b.r * b.a, g: c.g * (1 - b.a) + b.g * b.a, b: c.b * (1 - b.a) + b.b * b.a }; } return c; };
      return Array.from(document.querySelectorAll(q)).filter(n => n.getClientRects().length && n.textContent.trim()).map(n => {
        const fg = parse(getComputedStyle(n).color), bg = bgOf(n), a = lum(fg) + 0.05, b = lum(bg) + 0.05;
        return [n.className || n.tagName, Math.round((Math.max(a, b) / Math.min(a, b)) * 100) / 100];
      });
    }, sel);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
  return out;
}

const PAGES = [
  { id: '026', file: '026-math-drill-generator.html', before: async () => {}, title: /^Addition Facts — \w{3} \d{1,2}$/, unit: 'Addition Facts' },
  { id: '061', file: '061-fraction-decimal-percent-drill-generator.html', before: async () => {}, title: /^Fraction–Decimal–Percent Conversion Drill — \w{3} \d{1,2}$/, unit: 'Fraction, decimal, percent' },
  { id: '066', file: '066-math-find-the-mistake-generator.html', before: async p => { await p.click('.tab-btn[data-stage="sheet"]').catch(() => {}); }, title: /^Find the Mistake — \w{3} \d{1,2}$/ },
  { id: '081', file: '081-word-problem-warmup-generator.html', before: async p => { await p.click('.tab-btn[data-stage="sheet"]'); }, title: /^Word problems, Grades 6–8 — \w{3} \d{1,2}$/ },
  { id: '098', file: '098-pythagorean-explorer.html', before: async p => { await p.click('#tabSheet'); }, title: /^Right triangle problems, sheet \d+ — \w{3} \d{1,2}$/, unit: 'Pythagorean theorem' },
];

console.log('"Add to question bank" on the five math generators');
for (const pg of PAGES) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(T(pg.file), { waitUntil: 'networkidle' });
  await settle(page, 400);
  await pg.before(page);
  await settle(page, 200);
  await stubOpen(page);
  const L = pg.id + ': ';
  const btn = page.locator('#bankBtn');
  eq(await btn.count(), 1, L + 'there is one "Add to question bank" button');
  eq(await btn.textContent(), 'Add to question bank', L + 'it says so');
  eq(await page.$eval('#bankBtn', n => n.getAttribute('aria-expanded')), 'false', L + 'closed, it says it is closed');
  const sibling = await page.$eval('#bankBtn', n => { const s = Array.from(n.parentNode.querySelectorAll('button')).filter(b => b !== n && b.id !== 'bankBtn'); return s.length > 0; });
  ok(sibling, L + 'it sits with the page\'s own buttons');
  /* the page's own look: the same font and radius as the button next to it */
  const look = await page.evaluate(() => {
    const b = document.getElementById('bankBtn'), o = Array.from(b.parentNode.querySelectorAll('button')).find(x => x !== b && x.id !== 'bankBtn' && x.getClientRects().length);
    const f = n => { const c = getComputedStyle(n); return [c.fontFamily, c.fontSize, c.borderRadius]; };
    return { mine: f(b), other: o ? f(o) : null };
  });
  eq(look.mine, look.other, L + 'its font, size and corners are the neighbouring button\'s');
  await page.click('#bankBtn');
  await settle(page, 150);
  const panel = page.locator('.bank-send-panel');
  eq(await panel.isVisible(), true, L + 'pressing it opens the name box');
  eq(await page.$eval('#bankBtn', n => n.getAttribute('aria-expanded')), 'true', L + 'and says it is open');
  const name = await page.inputValue('.bank-send-panel input[type="text"]');
  ok(pg.title.test(name), L + 'the name is prefilled with the sheet\'s title and the day: ' + JSON.stringify(name));
  eq(await page.evaluate(() => document.activeElement && document.activeElement.type), 'text', L + 'the focus is in the name box');
  eq(await page.evaluate(() => window.__opened.length), 0, L + 'nothing has been sent before "Open"');
  eq(await page.evaluate(() => document.querySelector('.bank-send-panel input').getAttribute('aria-describedby') && !!document.getElementById(document.querySelector('.bank-send-panel input').getAttribute('aria-describedby'))), true, L + 'the box is described by its hint');
  /* the text is inside its container at this window size */
  const inside = await page.evaluate(() => {
    const p = document.querySelector('.bank-send-panel'), pr = p.getBoundingClientRect(), bad = [];
    p.querySelectorAll('label, input, p, button').forEach(n => { const r = n.getBoundingClientRect(); if (r.right > pr.right + 1 || r.left < pr.left - 1 || n.scrollWidth > n.clientWidth + 1 && n.tagName !== 'INPUT') bad.push(n.tagName + ':' + n.textContent.slice(0, 20)); });
    return bad;
  });
  eq(inside, [], L + 'every line in the box stays inside it at 1280x720');
  const axe = await a11yScan(page, { include: '.bank-send-panel' });
  eq(axe.map(v => v.id), [], L + 'the box has no serious or critical axe violation');
  /* the box in both themes: every text reads at 4.5:1 or more */
  const cr = await contrasts(page, '.bank-send-panel label, .bank-send-panel .bank-send-hint, .bank-send-panel button');
  for (const th of ['light', 'dark']) ok(cr[th].length >= 4 && cr[th].every(c => c[1] >= 4.5), L + th + ' theme: every text in the box is 4.5:1 or more ' + JSON.stringify(cr[th]));
  /* the name follows the sheet until the teacher types his own */
  if (pg.id === '026') {
    await page.selectOption('#templateKey', 'twostep'); await page.click('#generateBtn'); await settle(page, 700);
    eq(await page.inputValue('.bank-send-panel input[type="text"]'), (await page.inputValue('.bank-send-panel input[type="text"]')).replace(/^.*?(?= — )/, 'Two-Step Equations'), L + 'the box open, a new template: the name follows it');
    ok(/^Two-Step Equations — /.test(await page.inputValue('.bank-send-panel input[type="text"]')), L + 'and reads Two-Step Equations: ' + await page.inputValue('.bank-send-panel input[type="text"]'));
    await page.fill('.bank-send-panel input[type="text"]', 'Mine'); await page.keyboard.press('x'); await page.keyboard.press('Backspace');
    await page.selectOption('#templateKey', 'addition'); await page.click('#generateBtn'); await settle(page, 700);
    eq(await page.inputValue('.bank-send-panel input[type="text"]'), 'Mine', L + 'a name the teacher typed is left alone');
    await page.fill('.bank-send-panel input[type="text"]', 'Mine');
  }
  if (pg.id === '098') {
    const before = await page.inputValue('.bank-send-panel input[type="text"]');
    await page.fill('#seedInput', '4242'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 700);
    const after = await page.inputValue('.bank-send-panel input[type="text"]');
    ok(before !== after && /sheet 4242 — /.test(after), L + 'a new sheet number changes the name: ' + before + ' -> ' + after);
  }
  if (pg.id === '061') {
    await page.selectOption('#sheet', 'order'); await settle(page, 700);
    ok(/^Compare and Order: Fractions, Decimals and Percents — /.test(await page.inputValue('.bank-send-panel input[type="text"]')), L + 'another sheet kind changes the name');
  }
  if (pg.id === '081') {
    await page.selectOption('#gradeBand', 'high'); await settle(page, 700);
    ok(/^Word problems, Grades 6–8 — /.test(await page.inputValue('.bank-send-panel input[type="text"]')), L + 'the band box changed with no new Generate: the name still says the grades the problems on the page are for');
    await page.click('#generateBtn'); await settle(page, 700);
    ok(/^Word problems, Grades 9–12 — /.test(await page.inputValue('.bank-send-panel input[type="text"]')), L + 'and after Generate it says Grades 9–12');
    await page.selectOption('#gradeBand', 'middle'); await page.click('#generateBtn'); await settle(page, 400);
  }
  /* Escape closes it and gives the focus back */
  await page.focus('.bank-send-panel input[type="text"]');
  await page.keyboard.press('Escape');
  eq([await panel.isVisible(), await page.evaluate(() => document.activeElement.id)], [false, 'bankBtn'], L + 'Escape closes the box and returns the focus to the button');
  /* it is not on the printed page */
  await page.click('#bankBtn');
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [document.getElementById('bankBtn'), document.querySelector('.bank-send-panel')].map(n => getComputedStyle(n).display)), ['none', 'none'], L + 'the button and the box are not on the printed page');
  await page.emulateMedia({ media: 'screen' });
  /* a typed name is what is sent; Enter sends */
  await page.fill('.bank-send-panel input[type="text"]', 'My set <b>x</b>');
  await page.keyboard.press('Enter');
  await settle(page, 150);
  const opened = await page.evaluate(() => window.__opened);
  eq(opened.length, 1, L + 'Enter sends once');
  const pl = await payloadOf(page, opened[0]);
  ok(/\/Tools\/030-review-game-board\.html\?questions=/.test(opened[0]), L + 'to 030, in the "questions" parameter');
  eq([pl.v, pl.from, pl.name], [1, { '026': 'math-drill-generator', '061': 'fraction-decimal-percent-drill-generator', '066': 'math-find-the-mistake-generator', '081': 'word-problem-warmup-generator', '098': 'pythagorean-explorer' }[pg.id], 'My set <b>x</b>'], L + 'the payload names its sender and carries the typed name as text');
  ok(pl.questions.length >= 1 && pl.questions.every(q => q.prompt && q.answer && q.tags[0] === 'math'), L + 'with ' + pl.questions.length + ' questions, each with a prompt, an answer and the math tag');
  ok(pl.questions.every(q => !/_____/.test(q.prompt) && !/<[a-z]/i.test(q.prompt + q.answer.replace(/<b>x<\/b>/g, ''))), L + 'no blank to fill in and no markup in any prompt or answer');
  eq(await page.evaluate(() => document.querySelector('.bank-send-status').textContent.indexOf('Opened the Quiz / Review Game Board') === 0), true, L + 'the page says it opened the board');
  eq(await page.evaluate(() => document.querySelector('.bank-send-panel').hidden), true, L + 'and the box has closed');
  /* the sheet on screen NOW: a new sheet sends a different one */
  const regen = { '026': '#generateBtn', '061': '#generateBtn', '066': '#buildSheetBtn', '081': '#generateBtn', '098': '#generateBtn' }[pg.id];
  if (pg.id === '066') await page.evaluate(() => { for (let i = 0; i < 1; i++) document.getElementById('buildSheetBtn').click(); });
  else if (pg.id === '026') await page.evaluate(() => { const l = document.getElementById('lockSeed'); if (l.checked) l.click(); });
  await page.click(regen);
  await settle(page, 300);
  await page.click('#bankBtn'); await page.keyboard.press('Enter'); await settle(page, 150);
  const pl2 = await payloadOf(page, (await page.evaluate(() => window.__opened))[1]);
  ok(JSON.stringify(pl2.questions) !== JSON.stringify(pl.questions), L + 'after a new sheet, a different sheet is what is sent');
  /* sideways at 360 px, with the box open */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 300);
  await page.click('#bankBtn');
  await settle(page, 150);
  eq(await hasSideways(page), false, L + 'at 360 px the page does not scroll sideways, the box open');
  const b360 = await box(page, '.bank-send-panel');
  ok(b360.l >= 0 && b360.r <= 361, L + 'and the box is inside the window at 360 px (' + Math.round(b360.l) + '..' + Math.round(b360.r) + ')');
  eq(page.__errs.length, 0, L + 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 2)));
  eq(page.__blocked.length, 0, L + 'nothing left the site');
  await page.context().close();
}

/* ---------- 026 end to end: the real tab, 030, nothing stored until Add ---------- */
console.log('\n026 to 030, end to end');
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const ctx = page.context();
  await page.goto(T('026-math-drill-generator.html'), { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.selectOption('#templateKey', 'twostep');
  await page.fill('#problemCount', '12');
  await page.click('#generateBtn');
  await settle(page, 300);
  const shown = await page.$$eval('#previewArea .p', ns => ns.map(n => n.textContent.replace(/^\d+\./, '').trim()));
  eq(shown.length, 12, 'the preview shows 12 problems');
  await page.click('#bankBtn');
  await page.fill('.bank-send-panel input[type="text"]', 'Two-Step Equations — Dec 23');
  const [tab] = await Promise.all([ctx.waitForEvent('page'), page.keyboard.press('Enter')]);
  await tab.waitForLoadState('networkidle');
  await settle(tab, 400);
  ok(/030-review-game-board\.html/.test(tab.url()) || tab.url() === 'about:blank', 'a new tab opened on 030: ' + tab.url().slice(0, 60));
  await tab.waitForSelector('#arrivalCard:not([hidden])', { timeout: 5000 });
  const card = await tab.evaluate(() => ({
    rows: Array.from(document.querySelectorAll('#arrivalList li')).map(li => [li.querySelector('.bank-q').textContent, li.querySelector('.bank-a').textContent]),
    name: document.getElementById('arrivalSetName').value, on: document.getElementById('arrivalSetChk').checked,
    add: document.getElementById('arrivalAddBtn').textContent, bank: localStorage.getItem('gvb-question-bank'), sets: document.getElementById('arrivalSetNote').textContent,
  }));
  eq(card.rows.length, 12, '030 lists the 12 problems that arrived');
  eq(card.rows.map(r => r[0].replace(/^Solve for x: /, '')), shown.map(t => t.replace(/\s+x = _____$/, '')), 'in the order of the sheet, and they are the sheet on screen');
  eq([card.name, card.on, card.add], ['Two-Step Equations — Dec 23', true, 'Add 12 questions to my bank'], 'the set box is ticked, named as typed, and the button says what it adds');
  eq(card.bank, null, 'nothing is stored until Add');
  /* the same problems keyed: each answer is the sheet's key */
  await page.click('#viewAnswersBtn');
  const keys = await page.$$eval('#previewArea .a', ns => ns.map(n => n.textContent.replace(/^\d+\./, '').trim()));
  eq(card.rows.map(r => r[1]), keys.map(k => (/^x = /.test(k) ? k : 'x = ' + k)), 'and each answer is what the answer key prints');
  await tab.click('#arrivalAddBtn');
  await settle(tab, 300);
  const stored = await tab.evaluate(() => ({ q: QuestionBank.list().map(q => [q.prompt, q.answer, q.unit, q.tags]), sets: QuestionBank.namedSets().map(s => [s.name, s.items]) }));
  eq(stored.q.length, 12, 'Add stores the 12 questions');
  eq(stored.q[0][2], 'Two-Step Equations', 'with the template name as the unit');
  eq(stored.q[0][3], ['math', 'twostep'], 'and the tags math and the template key');
  eq(stored.sets.length, 1, 'and one named set');
  eq(stored.sets[0][0], 'Two-Step Equations — Dec 23', 'with the name typed on 026');
  eq(stored.sets[0][1], await tab.evaluate(() => QuestionBank.list().map(q => q.id)), 'holding the 12 questions in the sheet\'s order');
  await tab.close();
  /* versions: the one showing is the one sent */
  await page.click('#viewWorksheetBtn');
  await page.fill('#versionCount', '2');
  await page.click('#generateBtn');
  await settle(page, 300);
  await stubOpen(page);
  const vb = page.locator('#versionTabs button').nth(1);
  await vb.click();
  await page.evaluate(() => document.getElementById('bankBtn').scrollIntoView());
  const bShown = await page.$$eval('#previewArea .p', ns => ns.map(n => n.textContent.replace(/^\d+\./, '').trim()));
  await page.click('#bankBtn');
  const nm = await page.inputValue('.bank-send-panel input[type="text"]');
  ok(/\(Version B\) — \w{3} \d{1,2}$/.test(nm), 'with Version B showing the name says so: ' + nm);
  await page.keyboard.press('Enter');
  const plB = await payloadOf(page, (await page.evaluate(() => window.__opened))[0]);
  eq(plB.questions.map(q => q.prompt.replace(/^Solve for x: /, '')), bShown.map(t => t.replace(/\s+x = _____$/, '')), 'and the problems sent are Version B\'s');
  /* a sheet too long for one link: 100 problems of the longest template */
  await page.selectOption('#templateKey', 'slope2pt');
  await page.fill('#versionCount', '1');
  await page.fill('#problemCount', '100');
  await page.click('#generateBtn');
  await settle(page, 400);
  await page.click('#bankBtn');
  await page.keyboard.press('Enter');
  await settle(page, 200);
  const st = await page.$eval('.bank-send-status', n => [n.textContent, n.className]);
  const crE = await contrasts(page, '.bank-send-status.error');
  for (const th of ['light', 'dark']) ok(crE[th].length === 1 && crE[th][0][1] >= 4.5, 'the error line is 4.5:1 or more in the ' + th + ' theme: ' + JSON.stringify(crE[th]));
  ok(/^These 100 problems make a link of [\d,]+ characters/.test(st[0]) && /Nothing was sent/.test(st[0]) && /bank file/.test(st[0]), 'a 100-problem sheet says it is too long for a link and nothing was sent: ' + st[0].slice(0, 120));
  eq(await page.evaluate(() => window.__opened.length), 1, 'and no tab was opened for it (the one from before is the only one)');
  eq(await page.locator('.bank-send-file').textContent(), 'Save a bank file instead (questions only, no set)', 'a "Save a bank file instead" button is offered, and says it brings the questions only');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.bank-send-file')]);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  eq([file.format, file.version, file.questions.length], ['aplp-question-bank', 1, 100], 'the file is a bank file of the 100 problems');
  ok(file.questions.every(q => q.prompt && q.answer && !q.id && q.sharedFrom === 'math-drill-generator'), 'each with a prompt, an answer, no id and the sender named');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 2)));
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
