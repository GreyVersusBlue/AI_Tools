// smoke-spanish.mjs - 085's Spanish versions (WG07).
//   node Tools/parent-communication-templates/test/smoke-spanish.mjs [--shots <dir>]
// The language choice, the Spanish preview, Copy with both languages, facing and
// side-by-side print through the print preview's page count, a batch of three, a custom
// template with no Spanish, the choice kept across a reload, and no sideways scroll
// at 360 px. print() is stubbed. Every name is invented. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10550;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/085-parent-communication-templates.html';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;

let passed = 0; const fails = [];
const ok = (c, l) => { if (c) passed++; else { fails.push(l); console.log('  FAIL ' + l); } return c; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Parent Communication Templates - Spanish');

async function fresh(width = 1280, height = 900, seed = true) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript((seedIt) => {
    window.print = () => { window.__printed = (window.__printed || 0) + 1; };
    if (seedIt && !localStorage.getItem('np_rosters')) localStorage.setItem('np_rosters', JSON.stringify({ 'Period 3': ['Ada Okonkwo', 'Ben Marsh', 'Cy Diaz'] }));
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
  }, seed);
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const fill = async (page) => {
  await page.fill('input[data-field="Student"]', 'Ada Okonkwo');
  await page.fill('input[data-field="Class"]', 'Matemáticas');
  await page.fill('input[data-field="Teacher Name"]', 'Sra. Rivera');
};
const pages = async page => {
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 15000 });
  const n = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
  await page.click('.pk-preview-close');
  await settle(page, 150);
  return n;
};
const overflows = page => page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll('#previewBox, #previewBox *, .langrow, .langrow *, #templateList *, .btnrow button, #langHint, details.es *')) {
    if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible' && !['SELECT', 'OPTION'].includes(el.tagName)) bad.push(el.tagName + '#' + el.id + '.' + el.className);
  }
  return bad;
});

const page = await fresh();
eq(await page.inputValue('#langSelect'), 'en', 'English by default');
eq(await page.isHidden('#layoutField'), true, 'layout choice hidden for one language');
eq(await page.isHidden('#editHint'), true, 'the keep-Spanish-current hint is hidden for English');
await fill(page);
const enPreview = await page.textContent('#previewBox');
ok(enPreview.includes('Subject: A quick note about Ada Okonkwo'), 'English preview as before');
ok((await page.inputValue('#esBodyInput')).startsWith('Estimado/a [Parent/Guardian]:'), 'the Spanish text is in the editor');

/* Spanish only */
await page.selectOption('#langSelect', 'es');
let t = await page.textContent('#previewBox');
ok(t.includes('Asunto: Una nota breve sobre Ada Okonkwo'), 'es preview: Spanish subject merged');
ok(t.includes('Hoy, en Matemáticas, Ada Okonkwo [describa lo que hizo bien]'), 'es preview: fields merged, prompt left');
ok(!t.includes('Subject:'), 'es preview: no English');
eq(await page.getAttribute('#previewBox .pcol', 'lang'), 'es', 'the Spanish block is lang="es"');
eq(await page.evaluate(() => document.querySelectorAll('#printArea .letter').length), 0, 'nothing built for print yet');
await page.click('#copyBtn'); await settle(page, 150);
ok((await page.evaluate(() => window.__copied)).startsWith('Asunto: Una nota breve sobre Ada Okonkwo'), 'Copy copies the Spanish');
eq(await pages(page), 1, 'Spanish only: 1 page');

/* both, facing */
await page.selectOption('#langSelect', 'en+es');
eq(await page.isVisible('#layoutField'), true, 'layout choice shows for both languages');
ok((await page.textContent('#editHint')).includes('update the Spanish version too') && await page.isVisible('#editHint'), 'the hint shows once Spanish is chosen');
eq(await page.inputValue('#langLayout'), 'facing', 'facing by default');
t = await page.textContent('#previewBox');
ok(t.includes('Subject:') && t.includes('Asunto:'), 'both languages in the preview');
await page.click('#copyBtn'); await settle(page, 150);
const copied = await page.evaluate(() => window.__copied);
const iEn = copied.indexOf('Subject: '), iDiv = copied.indexOf('--------'), iEs = copied.indexOf('Asunto: ');
ok(iEn === 0 && iDiv > iEn && iEs > iDiv, 'Copy: English, a divider line, then Spanish');
eq(await pages(page), 2, 'both, facing: Preview pages 2 for one letter');
eq(await page.evaluate(() => [...document.querySelectorAll('#printArea .letter')].map(l => l.lang)), ['en', 'es'], 'English letter then Spanish letter');
if (shotDir) { await page.setViewportSize({ width: 1920, height: 1080 }); await page.screenshot({ path: shotDir + '/after-both-1920.png' }); await page.setViewportSize({ width: 1280, height: 900 }); }

/* both, side by side */
await page.selectOption('#langLayout', 'column');
eq(await pages(page), 1, 'both, side by side: 1 page');
eq(await page.evaluate(() => document.querySelectorAll('#printArea .letter.cols .col').length), 2, 'one letter, two columns');
await page.click('#printOneBtn');
eq(await page.evaluate(() => window.__printed), 1, 'Print letter prints once');

/* every template, both languages, side by side or facing: pages stay at 1 or 2 */
const ids = await page.$$eval('.tpl-row', rows => rows.map(r => r.dataset.id));
eq(ids.length, 16, '16 built-ins in the list');
for (const layout of ['column', 'facing']) {
  await page.selectOption('#langLayout', layout);
  for (const id of ids) {
    await page.click(`.tpl-row[data-id="${id}"]`);
    const n = await pages(page);
    eq(n, layout === 'column' ? 1 : 2, `${id} ${layout}: ${layout === 'column' ? 1 : 2} page(s)`);
    ok((await overflows(page)).length === 0, `${id}: nothing spills out of its box (${await overflows(page)})`);
  }
}
await page.selectOption('#langLayout', 'facing');

/* batch of three: 6 pages facing, 3 pages side by side */
await page.click('.tpl-row[data-id="pos_praise"]');
await page.check('#batchToggle');
await page.selectOption('#importSelect', { label: 'Period 3' }).catch(async () => { await page.selectOption('#importSelect', { index: 1 }); });
await settle(page, 200);
eq(await pages(page), 6, 'batch of 3, facing: 6 pages');
const first = await page.evaluate(() => document.querySelector('#printArea .letter').textContent);
ok(first.includes('Subject: A quick note about Ada Okonkwo'), 'the batch starts with Ada, in English');
await page.selectOption('#langLayout', 'column');
eq(await pages(page), 3, 'batch of 3, side by side: 3 pages');
await page.selectOption('#langSelect', 'en');
eq(await pages(page), 3, 'batch of 3, English only: 3 pages');
await page.uncheck('#batchToggle');

/* kept across a reload (no new key) */
await page.selectOption('#langSelect', 'en+es');
await page.selectOption('#langLayout', 'column');
const keys = await page.evaluate(() => Object.keys(localStorage).sort());
ok(keys.includes('pct:lastValues') && !keys.some(k => /pct.*(lang|layout)/i.test(k)), 'saved in pct:lastValues, no new key: ' + keys);
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
eq([await page.inputValue('#langSelect'), await page.inputValue('#langLayout')], ['en+es', 'column'], 'the choice survives a reload');

/* a custom template without Spanish prints English only, with a hint */
page.on('dialog', d => d.accept('Mi nota'));
await page.click('#esDetails summary');
await page.fill('#esBodyInput', ''); await page.fill('#esSubjInput', '');
await page.click('#saveCustomBtn');
await settle(page, 200);
let custom = await page.evaluate(() => JSON.parse(localStorage.getItem('pct:custom'))[0]);
ok(custom && custom.es === undefined, 'a custom template with no Spanish stores no es field');
ok((await page.textContent('#langHint')).includes('no Spanish version'), 'hint says it prints in English only');
ok(!(await page.textContent('#previewBox')).includes('Asunto'), 'preview is English only');
eq(await pages(page), 1, 'custom, no Spanish, both chosen: 1 page');
/* ... and one that has it */
await page.fill('#esSubjInput', 'Asunto de prueba'); await page.fill('#esBodyInput', 'Hola [Student]');
await page.click('#saveCustomBtn'); await settle(page, 200);
custom = await page.evaluate(() => JSON.parse(localStorage.getItem('pct:custom'))[1]);
eq(custom.es, { subject: 'Asunto de prueba', body: 'Hola [Student]' }, 'a custom template can carry its Spanish text');
await page.click('.tpl-row[data-id="pos_praise"]'); await page.click(`.tpl-row[data-id="${custom.id}"]`);
ok((await page.inputValue('#esBodyInput')) === 'Hola [Student]', 'and it comes back when picked');

/* 360 px, DejaVu under CI: no sideways scroll, both languages, both layouts */
for (const [w, h] of [[360, 740], [1024, 768], [1280, 720]]) {
  const p2 = await fresh(w, h);
  await fill(p2);
  for (const [lang, layout] of [['en+es', 'column'], ['en+es', 'facing'], ['es', 'facing']]) {
    await p2.selectOption('#langSelect', lang);
    if (lang === 'en+es') await p2.selectOption('#langLayout', layout);
    for (const id of ['pos_praise', 'log_progress', 'log_welcome']) {
      await p2.click(`.tpl-row[data-id="${id}"]`);
      const sw = await p2.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `${w}px ${lang}/${layout}/${id}: no sideways scroll (${sw})`);
      ok((await overflows(p2)).length === 0, `${w}px ${lang}/${layout}/${id}: text inside its box (${await overflows(p2)})`);
    }
  }
  if (shotDir && w !== 360) { await p2.screenshot({ path: `${shotDir}/after-${w}.png` }); }
  await p2.close();
}

await browser.close(); server.close();
console.log(`smoke-spanish: ${passed} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
