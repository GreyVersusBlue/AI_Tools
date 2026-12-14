// smoke-saves.mjs — 070's named saves, templates, "two stars and a wish" and
// the rubric read (improvement list E10, AI-157).
//
//   node Tools/peer-feedback-checklist-generator/test/smoke-saves.mjs
//
// What this pins:
//   - two saves keep separate content across a reload, and the one last shown
//     is the one shown again
//   - Duplicate, then an edit, leaves the original as it was
//   - Rename keeps the content and the place in the list; Delete asks, and
//     deleting the last one leaves a blank "My checklist"
//   - the pre-E10 key pfc_checklist_v1 becomes "My checklist" once: a reload
//     does not make a second, and the old key is byte for byte untouched
//   - a share link is saved beside what is there under a free name, nothing
//     asked, and carries the sheet style
//   - all fourteen templates load and print two to a page, none at the tight size
//   - the stars-and-wish sheet: title, names, "Look for" with the category
//     names, two stars and a wish with lines, for blanks and a roster set
//   - "Start from a saved rubric" adds one category named for the rubric with
//     the criterion names as typed, and 003's keys are byte for byte the same
//     afterwards; with no rubric the control is off and says why
//   - what the teacher typed reaches the page and the sheet as text
//
// print() is stubbed. The PDF page counts are Chromium's; nothing was printed.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 8915;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_ = BASE + '/Tools/070-peer-feedback-checklist-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const checklist = (name, lines) => ({
  assignmentName: name, copyCount: 4, ratingStyle: 'check',
  categories: [{ id: 'k1', name: 'Ideas', items: lines.map((t, i) => ({ id: 'i' + i, text: t })) }],
});

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(pairs = [], { dialogs } = {}) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('dialog', d => { if (dialogs) dialogs.push(d.message()); d.accept(d.type() === 'prompt' ? (page.__answer || '') : undefined); });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  if (pairs.length) {
    await page.addInitScript(p => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      for (const [k, v] of p) localStorage.setItem(k, v);
    }, pairs);
  }
  await page.goto(URL_, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const store = page => page.evaluate(() => {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k); }
  return out;
});
const options = page => page.$$eval('#saveSelect option', o => o.map(x => ({ v: x.value, sel: x.selected })));
const names = async page => (await options(page)).map(o => o.v);
const shown = async page => (await options(page)).find(o => o.sel)?.v;
const firstItem = page => page.inputValue('#categoriesWrap input[data-field="item"]');
async function typeFirstItem(page, text) {
  await page.fill('#categoriesWrap input[data-field="item"]', text);
  await settle(page, 50);
}

try {
  /* ── a first visit ──────────────────────────────────────────────────── */
  {
    const page = await open();
    eq(await names(page), ['My checklist'], 'a first visit has one save, "My checklist"');
    const s = await store(page);
    eq(JSON.parse(s.pfc_list), ['My checklist'], 'and it is in the list key');
    eq(s.pfc_current, 'My checklist', 'and is the current one');
    ok(!('pfc_checklist_v1' in s), 'the old key is not created');
    eq(await page.$$eval('#templateSelect option', o => o.length), 14, 'the template menu offers fourteen');
    await page.close();
  }

  /* ── migration from the one pre-E10 checklist ───────────────────────── */
  {
    const legacy = JSON.stringify(checklist('Narrative Draft 1', ['Old line one', 'Old line two']));
    const page = await open([['pfc_checklist_v1', legacy]]);
    eq(await names(page), ['My checklist'], 'the old checklist arrives as "My checklist"');
    eq(await firstItem(page), 'Old line one', 'with its content');
    eq(await page.inputValue('#assignmentName'), 'Narrative Draft 1', 'and its title');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq(await names(page), ['My checklist'], 'a reload does not move it in a second time');
    const s = await store(page);
    eq(s.pfc_checklist_v1, legacy, 'the old key is byte for byte untouched');
    await page.close();
  }

  /* ── two saves, Duplicate, Rename, Delete ───────────────────────────── */
  {
    const dialogs = [];
    const page = await open([], { dialogs });
    await typeFirstItem(page, 'Line for the first');
    page.__answer = 'Persuasive';
    await page.click('#newSaveBtn'); await settle(page, 100);
    eq(await names(page), ['My checklist', 'Persuasive'], 'New adds a named save');
    eq(await shown(page), 'Persuasive', 'and shows it');
    await typeFirstItem(page, 'Line for the second');
    await page.fill('#assignmentName', 'Persuasive Letter');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq(await shown(page), 'Persuasive', 'after a reload the last one shown is shown');
    eq(await firstItem(page), 'Line for the second', 'with its own content');
    await page.selectOption('#saveSelect', 'My checklist'); await settle(page, 100);
    eq(await firstItem(page), 'Line for the first', 'the other save kept its own');
    eq(await page.inputValue('#assignmentName'), '', 'and its own title');

    await page.click('#duplicateSaveBtn'); await settle(page, 100);
    eq(await shown(page), 'My checklist copy', 'Duplicate adds "… copy" and shows it');
    await typeFirstItem(page, 'Changed in the copy');
    await page.selectOption('#saveSelect', 'My checklist'); await settle(page, 100);
    eq(await firstItem(page), 'Line for the first', 'editing the copy leaves the original');

    page.__answer = 'Persuasive';
    await page.selectOption('#saveSelect', 'My checklist copy'); await settle(page, 100);
    await page.click('#renameSaveBtn'); await settle(page, 100);
    eq(await names(page), ['My checklist', 'Persuasive', 'Persuasive (2)'], 'Rename to a taken name takes a free one, in place');
    eq(await firstItem(page), 'Changed in the copy', 'and keeps the content');
    const s = await store(page);
    ok(!('pfc_data:My checklist copy' in s), 'the old name\'s record is gone');
    eq(s.pfc_current, 'Persuasive (2)', 'and the current pointer follows');

    const before = dialogs.length;
    await page.click('#deleteSaveBtn'); await settle(page, 100);
    ok(dialogs.length === before + 1 && /Delete/.test(dialogs[before]), 'Delete asks first');
    eq(await names(page), ['My checklist', 'Persuasive'], 'and removes the save');
    await page.click('#deleteSaveBtn'); await settle(page, 100);
    await page.click('#deleteSaveBtn'); await settle(page, 100);
    eq(await names(page), ['My checklist'], 'deleting the last leaves a blank "My checklist"');
    ok((await page.$$('#categoriesWrap .category')).length > 0, 'with categories to start from');

    // typed text stays text
    page.__answer = '<img src=x onerror="window.__xss=1">';
    await page.click('#newSaveBtn'); await settle(page, 100);
    eq(await shown(page), '<img src=x onerror="window.__xss=1">', 'a typed name is shown as text');
    eq(await page.evaluate(() => window.__xss || 0), 0, 'and never runs');
    await page.close();
  }

  /* ── a share link is saved beside ───────────────────────────────────── */
  {
    const page = await open();
    await page.fill('#assignmentName', 'Shared Essay');
    await page.selectOption('#sheetStyle', 'stars-wish');
    const link = await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('pfc_data:' + localStorage.getItem('pfc_current')));
      return location.pathname + '?checklist=' + window.StateLink.encodeState(st);
    });
    const dialogs = [];
    const other = await open([['pfc_list', JSON.stringify(['Shared Essay'])],
      ['pfc_data:Shared Essay', JSON.stringify(checklist('Mine', ['Kept line']))], ['pfc_current', 'Shared Essay']], { dialogs });
    await other.goto(BASE + link, { waitUntil: 'load' }); await settle(other, 400);
    eq(dialogs.length, 0, 'an arriving link asks nothing');
    eq(await names(other), ['Shared Essay', 'Shared Essay (2)'], 'and is saved beside under a free name');
    eq(await shown(other), 'Shared Essay (2)', 'and shown');
    eq(await other.inputValue('#sheetStyle'), 'stars-wish', 'the sheet style travelled');
    ok(/Loaded a shared checklist/.test(await other.textContent('#shareNote')), 'the note says so');
    const kept = JSON.parse((await store(other))['pfc_data:Shared Essay']);
    eq(kept.categories[0].items[0].text, 'Kept line', 'the save already there is untouched');
    await page.close(); await other.close();
  }

  /* ── all fourteen templates print on half sheets, none tight ─────────────── */
  {
    const page = await open([], { dialogs: [] });
    const keys = await page.$$eval('#templateSelect option', o => o.map(x => x.value));
    for (const k of keys) {
      await page.selectOption('#templateSelect', k);
      await page.click('#loadTemplateBtn'); await settle(page, 80);
      await page.fill('#copyCount', '4');
      await page.click('#printBtn'); await settle(page, 80);
      const got = await page.evaluate(() => [...document.querySelectorAll('#printArea .half-sheet')].map(s => s.className));
      eq(got.length, 4, `${k}: four sheets`);
      ok(got.every(c => !/tight/.test(c)), `${k}: not at the tight size: ${got[0]}`);
      await page.emulateMedia({ media: 'print' });
      const pdf = await page.pdf({ preferCSSPageSize: true });
      await page.emulateMedia({ media: 'screen' });
      eq(pdfPageCount(pdf), 2, `${k}: two to a page in Chromium's PDF`);
    }
    await page.close();
  }

  /* ── two stars and a wish ───────────────────────────────────────────── */
  {
    const page = await open([['np_rosters', JSON.stringify({ 'Period 2': ['Ada Sample', 'Ben Sample', 'Cy Sample'] })]], { dialogs: [] });
    await page.selectOption('#templateSelect', 'cops');
    await page.click('#loadTemplateBtn'); await settle(page, 80);
    await page.fill('#assignmentName', 'Essay <b>Two</b>');
    await page.selectOption('#sheetStyle', 'stars-wish');
    await page.fill('#copyCount', '1');
    await page.click('#printBtn'); await settle(page, 80);
    const one = await page.evaluate(() => {
      const s = document.querySelector('#printArea .half-sheet');
      return { n: document.querySelectorAll('#printArea .half-sheet').length, cls: s.className, h3: s.querySelector('h3').textContent,
        bold: !!s.querySelector('h3 b'), look: s.querySelector('.sw-look')?.textContent, boxes: [...s.querySelectorAll('.sw-box h4')].map(h => h.textContent),
        lines: [...s.querySelectorAll('.sw-box')].map(b => b.querySelectorAll('.comments-line').length), items: s.querySelectorAll('.pf-item').length,
        names: s.querySelector('.names').textContent };
    });
    eq(one.n, 1, 'stars-and-wish: one copy prints one sheet');
    ok(/stars-wish/.test(one.cls), 'and it is the stars-and-wish sheet');
    eq(one.h3, 'Essay <b>Two</b>', 'the title is text');
    eq(one.bold, false, 'and never markup');
    eq(one.look, 'Look for: Capitalization, Organization, Punctuation and Spelling.', 'Look for lists the category names');
    eq(one.boxes.length, 3, 'three boxes');
    ok(/^★ Star/.test(one.boxes[0]) && /^★ Star/.test(one.boxes[1]) && /Wish/.test(one.boxes[2]), 'two stars, then a wish');
    eq(one.lines, [3, 3, 3], 'each with three writing lines');
    eq(one.items, 0, 'and no checklist lines');
    ok(/Author: _+/.test(one.names) && /Reviewer: _+/.test(one.names), 'a blank has write-in name lines');

    await page.selectOption('#rosterSelect', 'Period 2');
    await page.check('#withReviewer');
    await page.click('#printClassBtn'); await settle(page, 80);
    const set = await page.$$eval('#printArea .half-sheet', s => s.map(x => x.querySelector('.names').textContent));
    eq(set.length, 3, 'a class set prints one per student');
    ok(set.some(t => /Author: Ada Sample/.test(t) && /Reviewer: Ben Sample/.test(t)), 'with the author and reviewer named');
    const s = await store(page);
    const saved = JSON.parse(s['pfc_data:' + s.pfc_current]);
    eq(saved.sheetStyle, 'stars-wish', 'the style is saved on the checklist');
    ok(!/Ada Sample/.test(JSON.stringify(Object.entries(s).filter(([k]) => k.startsWith('pfc_')))), 'and no student name is stored in a save');
    await page.close();
  }

  /* ── start from a saved rubric ──────────────────────────────────────── */
  {
    const empty = await open();
    eq(await empty.isDisabled('#rubricBtn'), true, 'with no rubric saved the button is off');
    ok(/Rubric Builder/.test(await empty.textContent('#rubricNote')), 'and the note says where rubrics come from');
    await empty.close();

    const rubric = { title: 'Argument Writing', levels: [{ label: '4' }, { label: '3' }], criteria: [
      { name: 'Claim  is clear' }, { name: 'Uses <i>evidence</i>' }, { name: '' }, { name: 'Counterclaim addressed' }] };
    const seed = [['gvb-rubric-builder:list', JSON.stringify(['Unit 3 Argument', 'Other'])],
      ['gvb-rubric-builder:data:Unit 3 Argument', JSON.stringify(rubric)],
      ['gvb-rubric-builder:data:Other', JSON.stringify({ levels: [], criteria: [] })],
      ['gvb-rubric-builder:current', 'Other']];
    const page = await open(seed);
    const before = Object.fromEntries(Object.entries(await store(page)).filter(([k]) => k.startsWith('gvb-rubric-builder:')));
    eq(await page.$$eval('#rubricSelect option', o => o.map(x => x.value)), ['Unit 3 Argument', 'Other'], 'the rubric names are offered');
    const nCats = (await page.$$('#categoriesWrap .category')).length;
    await page.selectOption('#rubricSelect', 'Unit 3 Argument');
    await page.click('#rubricBtn'); await settle(page, 100);
    const cats = await page.$$eval('#categoriesWrap .category', c => c.map(x => ({
      name: x.querySelector('input[data-field="catname"]').value,
      items: [...x.querySelectorAll('input[data-field="item"]')].map(i => i.value) })));
    eq(cats.length, nCats + 1, 'one category is added');
    eq(cats[cats.length - 1], { name: 'Unit 3 Argument', items: ['Claim  is clear', 'Uses <i>evidence</i>', 'Counterclaim addressed'] },
      'named for the rubric, a line per named criterion, exactly as typed');
    await page.selectOption('#rubricSelect', 'Other');
    await page.click('#rubricBtn'); await settle(page, 100);
    ok(/no named criteria/.test(await page.textContent('#rubricNote')), 'a rubric with no criteria says so');
    eq((await page.$$('#categoriesWrap .category')).length, nCats + 1, 'and adds nothing');
    const after = Object.fromEntries(Object.entries(await store(page)).filter(([k]) => k.startsWith('gvb-rubric-builder:')));
    eq(after, before, '003\'s keys are byte for byte the same afterwards');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

eq(errors, [], 'no page errors');
console.log('\n070 — saved checklists, templates, stars and a wish, rubric read (E10)\n');
console.log(`${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:'); fails.forEach(f => console.log('  - ' + f)); }
process.exit(failed ? 1 : 0);
