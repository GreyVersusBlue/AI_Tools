// smoke-frameworks.mjs — the Document Analysis and Historical Thinking frameworks.
//
//   node Tools/primary-source-analysis-generator/test/smoke-frameworks.mjs
//
// Holds down: both new frameworks appear in the picker and print their steps on
// the blank sheet; a worksheet saved with an older framework still prints
// exactly the steps it always did; and a sheet saved with a framework id this
// page does not know loads, prints as OPTIC, and is saved back with its id and
// notes untouched. Source text is written for this test.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 8680;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/028-primary-source-analysis-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Primary Source Analysis — frameworks');

const page = await prepPage(browser, BASE, { width: 1360, height: 1100 });
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);
await page.evaluate(() => { window.print = function () {}; });

const picker = await page.$$eval('input[name="framework"]', els => els.map(e => e.value));
eq(picker, ['optic', 'soapstone', 'apparts', 'fivew', 'hipp', 'stw', 'nara', 'histthink'], 'picker lists the six old frameworks in order, then the two new ones');

async function pick(key) {
  await page.click(`input[name="framework"][value="${key}"]`);
  await settle(page, 100);
  return page.$$eval('#notesEditor [data-step-key]', els => els.map(e => e.dataset.stepKey));
}

eq(await pick('nara'), ['nara-type', 'nara-date-author', 'nara-audience', 'nara-information', 'nara-life', 'nara-question'], 'Document Analysis has its six parts in the editor');
const naraHtml = await page.evaluate(() => { document.getElementById('printBlankBtn').click(); return document.getElementById('printArea').textContent; });
ok(/Document Analysis/.test(naraHtml) && /three things/.test(naraHtml) && /unanswered/.test(naraHtml), 'Document Analysis prints its name and questions');
eq(await pick('histthink'), ['ht-sourcing', 'ht-context', 'ht-corroboration', 'ht-close'], 'Historical Thinking has its four parts in the editor');
const htHtml = await page.evaluate(() => { document.getElementById('printBlankBtn').click(); return document.getElementById('printArea').textContent; });
ok(/Historical Thinking/.test(htHtml) && /Sourcing/.test(htHtml) && /Corroboration/.test(htHtml), 'Historical Thinking prints its name and parts');

// Saved sheets: an old framework, and an unknown one.
await page.evaluate(() => {
  const mk = (name, framework, notes) => ({ v: 1, name, sourceTitle: 'T', sourceType: 'text', sourceDescription: '', sourceText: 'Test text.', imageUrl: '', imageDataUrl: '', framework, notes, customQuestions: {} });
  localStorage.setItem('gvb-primary-source:list', JSON.stringify(['Old', 'Future']));
  localStorage.setItem('gvb-primary-source:data:Old', JSON.stringify(mk('Old', 'soapstone', { speaker: 'kept speaker note' })));
  localStorage.setItem('gvb-primary-source:data:Future', JSON.stringify(mk('Future', 'tomorrow', { 'x-step': 'kept future note' })));
  localStorage.setItem('gvb-primary-source:current', 'Old');
  return true;
});
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
await page.evaluate(() => { window.print = function () {}; });
eq(await page.$$eval('#notesEditor [data-step-key]', els => els.map(e => e.dataset.stepKey)), ['speaker', 'occasion', 'audience', 'purpose', 'subject', 'tone'], 'a SOAPSTone sheet still shows its six steps');
eq(await page.$eval('input[name="framework"]:checked', e => e.value), 'soapstone', 'and SOAPSTone stays selected');

const sel = await page.$('#sheetSwitch');
if (sel) await page.selectOption('#sheetSwitch', 'Future');
await settle(page, 300);
const future = await page.evaluate(() => {
  document.getElementById('printBlankBtn').click();
  return { steps: [...document.querySelectorAll('#notesEditor [data-step-key]')].map(e => e.dataset.stepKey), print: document.getElementById('printArea').textContent };
});
eq(future.steps, ['overview', 'parts', 'title', 'interpretation', 'conclusion'], 'an unknown framework id reads as OPTIC and does not crash');
ok(/OPTIC/.test(future.print), 'and prints as OPTIC');
await page.evaluate(() => { const t = document.querySelector('#sheetName, #sourceTitle'); if (t) { t.value = t.value + ''; t.dispatchEvent(new Event('input', { bubbles: true })); } });
await settle(page, 700);
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-primary-source:data:Future')));
eq(stored.framework, 'tomorrow', 'the unknown id is kept when the sheet is saved again');
eq(stored.notes['x-step'], 'kept future note', 'and so are its notes');

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
