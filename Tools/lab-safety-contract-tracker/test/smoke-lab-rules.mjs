// smoke-lab-rules.mjs — 013's lab rules document and "Spot the hazard" scene
// (improvement list S26), in the browser.
//
//   node Tools/lab-safety-contract-tracker/test/smoke-lab-rules.mjs     (npm run test:lab-rules-smoke)
//
// What it pins down:
//   - a section saved before S26 opens unchanged and saves back byte for byte,
//     and its document (no `rules`) prints exactly the markup it printed before;
//   - "Add the lab rules document" appends Lab Safety Rules with the twelve
//     rules copied in, and the printed blank shows them as a numbered list,
//     with their pictures, between the title and the form text, above the
//     signature lines, on one letter page;
//   - the rules list is edited in place (text, picture, order, delete, add),
//     every edit is stored, and a blank rule does not print;
//   - the scene counts "Found 1 of 12" after one click on a hazard, ignores a
//     second click on it and a click on nothing, gives a hint, "Reveal all"
//     rings all twelve, "Start over" clears them, Enter on a focused spot
//     marks it, and none of it writes to storage;
//   - its print is two pages through the print kit: the preview says 2 and so
//     does Chromium's PDF of the same print;
//   - the Fullscreen button puts the card on stage;
//   - axe finds nothing serious, light or dark, with the rules editor and
//     marks showing.
//
// Port 8958. Exits 1 on any failure. Every name here is invented.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8958;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/013-lab-safety-contract-tracker.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

// A section as 013 stored it before S26, in the key order saveCurrentState() writes.
const OLD_SECTION = {
  roster: [], contracts: {}, dueDate: '2027-01-20',
  documents: [{ id: 'doc1', label: 'Lab Safety Contract', fee: '', body: 'I agree to follow every safety rule.' }],
  rosterName: '', idNames: {}
};
const OLD_STORED = JSON.stringify({ 'Period 2': OLD_SECTION });
// What 013 printed for that document with no roster, before S26 (one blank, no code).
const OLD_FORM = '<div class="form-page"><h2>Lab Safety Contract</h2><p class="form-body">I agree to follow every safety rule.</p>' +
  '<div class="form-sig-block"><p class="sig-line">Student name (print): <span class="fill"></span></p>' +
  '<p class="sig-line">Student signature: <span class="fill"></span> Date: <span class="fill short"></span></p>' +
  '<p class="sig-line">Parent/guardian signature: <span class="fill"></span> Date: <span class="fill short"></span></p></div></div>';

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(theme) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([stored, t]) => {
    window.print = () => { window.__printed = (window.__printed || 0) + 1; };
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('lsct_sections_v1', stored);
      localStorage.setItem('lsct_current_v1', 'Period 2');
      if (t) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false }));
    }
  }, [OLD_STORED, theme]);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(() => localStorage.getItem('lsct_sections_v1'));
const docs = async page => JSON.parse(await stored(page))['Period 2'].documents;

console.log('013 — lab rules document and Spot the hazard');

const page = await open();

// ---- an old section is untouched ----
eq(await stored(page), OLD_STORED, 'opening a pre-S26 section changes nothing stored');
await page.locator('.doc-body').first().dispatchEvent('input');   // saveCurrentState() with nothing changed
eq(await stored(page), OLD_STORED, 'and saving it again writes the same bytes');
eq(await page.locator('.rules-editor').count(), 0, 'a document without rules shows no rules list');
await page.click('#printFormsBtn');
await settle(page, 200);
eq(await page.evaluate(() => document.getElementById('printFormsBody').innerHTML), OLD_FORM, 'a document without rules prints exactly what it printed before');

// ---- add the lab rules document ----
await page.click('#addRulesDocBtn');
await settle(page, 200);
let d = await docs(page);
eq(d.length, 2, 'the rules document is added after the existing one');
eq(d[0].rules, undefined, 'the existing document gains no rules field');
eq(d[1].label, 'Lab Safety Rules', 'it is called Lab Safety Rules');
eq(d[1].body, 'I have read and understand these rules and will follow them.', 'its form text is the read-and-understand sentence');
eq(d[1].rules.length, 12, 'it carries the twelve rules');
eq(d[1].rules[0].symbol, 'eyeprotect', 'rule 1 has the eye protection picture');
eq(await page.locator('.rules-editor .rule-row').count(), 12, 'the editor lists twelve rules');
ok(/chemical hygiene plan/.test(await page.locator('.rules-editor').textContent()), 'the editor says to adapt them to the chemical hygiene plan');

// Print the blank for document 2: 013 asks which document.
page.once('dialog', dlg => dlg.accept('2'));
await page.click('#printFormsBtn');
await settle(page, 300);
const form = await page.evaluate(() => {
  const fp = document.querySelector('#printFormsBody .form-page');
  const kids = Array.from(fp.children).map(e => e.tagName.toLowerCase() + (e.className ? '.' + e.className : ''));
  const lis = Array.from(fp.querySelectorAll('ol.form-rules > li'));
  return { kids, n: lis.length, icons: lis.filter(li => li.querySelector('.fr-icon svg')).length, first: lis[0] && lis[0].textContent };
});
eq(form.kids.join(' '), 'h2 ol.form-rules p.form-body div.form-sig-block', 'title, then the rules, then the form text, then the signature lines');
eq(form.n, 12, 'the printed list has twelve rules');
eq(form.icons, 5, 'the five rules (goggles, eyewash, heat, glass, electrical) with a picture print it (the rest print a blank of its size)');
eq(form.first, 'Wear safety goggles whenever chemicals, heat or glassware are in use.', 'rule 1 prints its words');
await page.emulateMedia({ media: 'print' });
eq(await page.evaluate(() => getComputedStyle(document.querySelector('#printFormsArea')).display), 'block', 'in print the blank form shows');
eq(await page.evaluate(() => document.querySelector('ol.form-rules').getBoundingClientRect().bottom <= document.querySelector('.form-sig-block').getBoundingClientRect().top), true, 'the rules are above the signature lines on the page');
eq(await page.evaluate(() => getComputedStyle(document.querySelector('.fr-icon svg')).color), 'rgb(0, 0, 0)', 'the pictures print black, for a black-and-white copier');
await page.emulateMedia({ media: null });   // not 'screen': page.pdf() would then print the screen styles
const rulesPdf = await page.pdf({ preferCSSPageSize: true });
if (process.env.LSCT_PDF) (await import('node:fs')).writeFileSync(process.env.LSCT_PDF, rulesPdf);
eq(pdfPages(rulesPdf), 1, 'the rules blank is one letter page');

// ---- edit the list ----
const row = n => page.locator('.rules-editor .rule-row').nth(n);
await row(1).locator('.rule-text').fill('Tie back long hair and wear closed-toe shoes.');
await row(2).locator('.rule-symbol').selectOption('toxic');
d = await docs(page);
eq(d[1].rules[1].text, 'Tie back long hair and wear closed-toe shoes.', 'an edited rule is stored');
eq(d[1].rules[2].symbol, 'toxic', 'a changed picture is stored');
eq(await row(2).locator('.rule-icon svg').count(), 1, 'and shows beside the rule');
await row(0).locator('[data-rule-act="down"]').click();
d = await docs(page);
eq(d[1].rules[0].symbol + ' ' + d[1].rules[1].symbol, 'none eyeprotect', 'moving rule 1 down swaps it with rule 2');
eq(await page.evaluate(() => document.activeElement.dataset.ruleAct + document.activeElement.dataset.idx), 'down1', 'focus follows the moved rule');
await row(1).locator('[data-rule-act="up"]').click();
d = await docs(page);
eq(d[1].rules[0].symbol, 'eyeprotect', 'and up moves it back');
await row(11).locator('[data-rule-act="del"]').click();
eq((await docs(page))[1].rules.length, 11, 'delete removes a rule');
await page.locator('.rules-editor [data-rule-act="add"]').click();
eq((await docs(page))[1].rules.length, 12, 'add appends a rule');
eq(await page.evaluate(() => document.activeElement.classList.contains('rule-text') && document.activeElement.dataset.idx), '11', 'and puts the cursor in it');
page.once('dialog', dlg => dlg.accept('2'));
await page.click('#printFormsBtn');
await settle(page, 200);
eq(await page.locator('#printFormsBody ol.form-rules > li').count(), 11, 'a blank rule does not print');

// ---- spot the hazard ----
const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
eq((await page.textContent('#sceneCount')).trim(), 'Found 0 of 12', 'the hunt starts at 0 of 12');
async function clickScene(x, y) {
  await page.locator('#sceneSvg').scrollIntoViewIfNeeded();
  const box = await page.locator('#sceneSvg').boundingBox();
  await page.mouse.click(box.x + x * box.width / 900, box.y + y * box.height / 600);
  await settle(page, 80);
}
await clickScene(180, 268);   // the student pouring without goggles
eq((await page.textContent('#sceneCount')).trim(), 'Found 1 of 12', 'one click on a hazard: Found 1 of 12');
eq(await page.locator('#sceneSvg .hz-mark').count(), 1, 'it gets a ring');
ok(/rule 1/.test(await page.textContent('#sceneMsg')), 'the message names the rule it breaks');
eq(await page.locator('#sceneSvg .hz-mark .hz-badge-num').textContent(), '1', 'the ring carries its number, not colour alone');
ok(/No goggles/.test(await page.textContent('#sceneFound')), 'the list says what was found');
await clickScene(180, 268);
eq((await page.textContent('#sceneCount')).trim(), 'Found 1 of 12', 'a second click on it does not count twice');
await clickScene(12, 12);
eq((await page.textContent('#sceneCount')).trim(), 'Found 1 of 12', 'a click on nothing counts nothing');
ok(/Nothing planted/.test(await page.textContent('#sceneMsg')), 'and says so');
await page.click('#sceneHintBtn');
ok(/^Hint: .*hair/.test(await page.textContent('#sceneMsg')), 'Hint points at the next one not found (the hair)');
await page.locator('.hz-spot[data-hazard="food"]').focus();
await page.keyboard.press('Enter');
eq((await page.textContent('#sceneCount')).trim(), 'Found 2 of 12', 'Enter on a focused spot marks it');
await page.click('#sceneRevealBtn');
eq(await page.locator('#sceneSvg .hz-mark').count(), 12, 'Reveal all rings all twelve');
eq((await page.textContent('#sceneCount')).trim(), 'Found 2 of 12 (10 more revealed)', 'and the count keeps found apart from revealed');
eq(await page.locator('#sceneFound li').count(), 12, 'the list has all twelve');
eq(await page.isDisabled('#sceneHintBtn'), true, 'Hint is off once all are shown');
const after = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
eq(after, before, 'the hunt writes nothing to storage');
let scan = await a11yScan(page);
eq(scan.map(v => v.id).join(','), '', 'axe finds nothing serious with the rules editor and twelve rings (light)');

// ---- its print: two pages, preview and PDF agree ----
const printedBefore = await page.evaluate(() => window.__printed || 0);
await page.click('#scenePreviewBtn');
await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
const pvPages = await page.getAttribute('dialog.pk-preview', 'data-pk-pages');
eq(pvPages, '2', 'the preview shows two pages: the scene and the key');
eq(await page.evaluate(() => window.__printed || 0), printedBefore, 'the preview prints nothing');
scan = await a11yScan(page);
eq(scan.map(v => v.id).join(','), '', 'axe finds nothing serious with the preview open');
await page.click('dialog.pk-preview .pk-preview-close');
eq(await page.locator('#printSceneBody .scene-page').count(), 2, 'the sheet is two pages');
eq(await page.locator('#printSceneBody .scene-page').nth(0).locator('.hz-mark').count(), 0, 'the first page has no rings');
eq(await page.locator('#printSceneBody .scene-page').nth(1).locator('.hz-mark').count(), 12, 'the key rings all twelve');
eq(await page.locator('#printSceneBody .sp-lines li').count(), 12, 'the first page has twelve answer lines');
eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), Number(pvPages), 'Chromium\'s PDF of that print has the preview\'s page count');
await page.click('#scenePrintBtn');
eq(await page.evaluate(() => window.__printed || 0), printedBefore + 1, 'Print prints once');

await page.click('#sceneResetBtn');
eq(await page.locator('#sceneSvg .hz-mark').count(), 0, 'Start over clears every ring');
eq((await page.textContent('#sceneCount')).trim(), 'Found 0 of 12', 'and the count');

// ---- fullscreen ----
await page.click('#sceneFsBtn');
await settle(page, 300);
ok(await page.evaluate(() => document.getElementById('sceneCard').classList.contains('is-fullscreen')), 'Fullscreen puts the card on stage');
await page.click('#sceneFsBtn');
await settle(page, 300);
ok(await page.evaluate(() => !document.getElementById('sceneCard').classList.contains('is-fullscreen')), 'and the same button takes it off');
await page.close();

// ---- dark ----
const dark = await open('dark');
eq(await dark.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the dark page is dark');
await dark.click('#addRulesDocBtn');
await dark.click('#sceneRevealBtn');
await settle(dark, 200);
scan = await a11yScan(dark);
eq(scan.map(v => v.id).join(','), '', 'axe finds nothing serious, dark');
await dark.close();

eq(errors.join(' | '), '', 'no page errors');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
