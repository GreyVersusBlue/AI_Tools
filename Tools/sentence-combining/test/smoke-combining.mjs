// smoke-combining.mjs — the page of 131 Sentence Combining & Types (E18 part 1), driven in Chromium.
//
//   node Tools/sentence-combining/test/smoke-combining.mjs   (npm run test:sentence-combining)
//
// Since E18 part 2 it also pins the marked view: every clause revealed (all 48, and a teacher's own) is a solid
// underline and a solid tag saying "independent" or a dashed underline and a dashed tag saying "dependent", on the stage
// and in the printed key (all 48 there too, black outline, with a legend); the clause tags' border boxes are measured
// inside the stage or page and clear of every other text line and tag; the add form's optional marking is refused with
// ScData.checkMarked()'s reason, stored when good, and rides the share link only when it checks.
//
// Pins: a visit stores nothing; "Combine these" shows every set in data order with no hint and no
// answer until asked; Hint (H) shows the hint only; Reveal (R) shows exactly the set's models, its
// target's punctuation rule and its why; Next hides them again; "Name the type" shows every sentence
// in data order, and Reveal marks the right chip and shows the clauses exactly as ScData.clauses()
// reads `marked`, each labelled independent or dependent in words, with the definition and why;
// the target/type and grade filters narrow the list; the arrow keys, H and R work; Hide in the bank
// takes a built-in row out of the routine and the worksheet and is stored in sc_hidden_v1; a set
// and a sentence of the teacher's own are added, shown, stored in sc_custom_v1 and deleted; a
// ?combining= link adds the sender's rows once (a second open skips them) and touches nothing else;
// the settings come back on reload. Legibility: at 1280x720 every part, model, sentence and clause
// is 24px or more, in the page and in fullscreen. Layout: at 1280x720, 1920x1080 and 1024x768, for
// every row revealed, every line of text in the view lies inside the stage and no two text lines
// overlap (measured from Range rects, never from character counts); on paper every text line lies
// inside its .pk-page. Printing (print() stubbed): the worksheet and its key are .pk-pages whose
// item ids are the same list in the same order, mixed or not; Chromium's PDF page count for the
// default sheets; Ctrl+P builds the sheet; Preview opens the kit's dialog without printing; nothing
// in the sheet clips; and axe finds nothing serious in each tab, light and dark, revealed and in
// fullscreen. Nothing was printed on paper.
//
// WE08 (AI-434): the Grade menu is GradeBands.menu(): it opens on "Grades 6–8", which is every row the page had before the bands
// plus the grade 8 phrase sets, and offers Grades 9–10, Grades 11–12 and All grades 6–12; the Combine tab's Target menu has a
// "Phrases" group (Appositive, Participial / verbal phrase, Parallel structure), the Name the type tab keeps its four; picking
// Appositive shows c40 first with its own task line and rule, the band choices narrow it to 4 and 3, All shows 10; the saved grade
// may be 9, 11 or all; the worksheet says "Write one sentence with an appositive"; every one of the 70 sets, revealed, lies inside the
// stage at the three projector sizes and at 360 px (no sideways scroll), and every set is 24px or more at 1280x720.
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9080. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9080;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/131-sentence-combining.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/sentence-combining/sc-data.js'), 'utf8'), ctx);
const D = ctx.ScData;
const T = k => D.target(k);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.addInitScript(o => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (o.dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (o.store && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of o.store) localStorage.setItem(k, v);
    }
  }, { dark: !!opts.dark, store: opts.store || null });
  await page.goto(URL + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const getLS = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);
const shownId = page => page.$eval('#view [data-id]', n => n.dataset.id);
const texts = (page, sel) => page.$$eval(sel, ns => ns.map(n => n.textContent));

/* Every line box of every text node in `root`, as rects; checks they lie inside `box` and that no two
   rects of different lines overlap. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  var n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var st = getComputedStyle(n.parentElement);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
      if (q.left < B.left - 1 || q.right > B.right + 1 || q.top < B.top - 1 || q.bottom > B.bottom + 1)
        bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
    });
  }
  for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    /* line boxes of one paragraph touch by their half-leading; real overlap is more than a third of a line */
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  return bad;
})`;
const layout = (page, root, box) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)})`);

/* The clause tags (E18 part 2) have a border and padding, so their boxes are measured too: each tag's
   border box lies inside `box`, overlaps no text line outside itself and no other tag. Runs in the page. */
const TAGS = `(function (tagSel, boxSel) {
  var box = document.querySelector(boxSel);
  if (!box) return ['missing ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [];
  var tags = Array.prototype.slice.call(document.querySelectorAll(tagSel)).filter(function (t) { return t.getClientRects().length; });
  var texts = [];
  var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) { if (q.width >= 1 && q.height >= 1) texts.push({ q: q, node: n }); });
  }
  var hit = function (a, b) { return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; };
  tags.forEach(function (t, i) {
    var q = t.getBoundingClientRect(), label = t.textContent;
    if (q.left < B.left - 1 || q.right > B.right + 1 || q.top < B.top - 1 || q.bottom > B.bottom + 1)
      bad.push('tag outside: "' + label + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round));
    texts.forEach(function (x) { if (!t.contains(x.node) && hit(q, x.q)) bad.push('tag "' + label + '" overlaps "' + x.node.textContent.trim().slice(0, 30) + '"'); });
    for (var j = i + 1; j < tags.length; j++) if (hit(q, tags[j].getBoundingClientRect())) bad.push('tags overlap: "' + label + '" and "' + tags[j].textContent + '"');
  });
  return bad;
})`;
const tagLayout = (page, tagSel, box) => page.evaluate(`${TAGS}(${JSON.stringify(tagSel)}, ${JSON.stringify(box)})`);
/* each clause's kind as the page draws it: [kind, underline style, tag words, tag border style] */
const clauseLooks = (page, root) => page.$$eval(root + ' .sc-clause', ns => ns.map(n => {
  const t = n.querySelector('.sc-ctext'), l = n.querySelector('.sc-lab');
  return [n.dataset.kind, getComputedStyle(t).textDecorationLine + ' ' + getComputedStyle(t).textDecorationStyle, l.textContent, getComputedStyle(l).borderTopStyle];
}));
const wantLooks = marked => D.clauses(marked).filter(p => p.kind).map(p => p.kind === 'ind'
  ? ['ind', 'underline solid', 'independent', 'solid'] : ['dep', 'underline dashed', 'dependent', 'dashed']);

try {
  // ---- Combine these -----------------------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-combine', 'aria-pressed'), 'true', 'Combine these is the first tab');
    // the default Grade is "Grades 6–8" (WE08): the rows of grades 6 to 8, which include grade 8's phrase sets
    const DEF = D.COMBINE.filter(r => r.grade <= 8);
    eq(await page.$$eval('#gradeSelect option', ns => ns.map(n => n.textContent)), ['Grades 6–8', 'Grade 6', 'Grade 7', 'Grade 8', 'Grades 9–10', 'Grades 11–12', 'All grades 6–12'], 'the Grade menu is the GradeBands menu');
    eq(await page.inputValue('#gradeSelect'), '', 'and opens on Grades 6–8');
    eq(await page.$$eval('#typeSelect optgroup', ns => ns.map(n => [n.label, [...n.querySelectorAll('option')].map(o => o.textContent)])),
      [['Sentence types', ['Simple', 'Compound', 'Complex', 'Compound-complex']], ['Phrases', ['Appositive', 'Participial / verbal phrase', 'Parallel structure']]], 'the Target menu has the four types, then the three phrase targets');
    eq(await page.$eval('#typeSelect option', n => n.textContent), 'All targets', 'and its first choice is All targets');
    for (let i = 0; i < DEF.length; i++) {
      const r = DEF[i];
      eq(await shownId(page), r.id, `set ${i + 1} is ${r.id}, in data order`);
      eq(await texts(page, '#view .sc-parts li'), r.parts, `${r.id}: its parts are shown`);
      ok(T(r.target).task ? (await page.textContent('#view .sc-task')) === T(r.target).task : (await page.textContent('#view .sc-task')).includes(T(r.target).name.toLowerCase() + ' sentence'), `${r.id}: the task names the target`);
      ok(!(await page.$('#view .sc-hint')) && !(await page.$('#view .sc-answer')), `${r.id}: no hint and no answer before asked`);
      if (i % 7 === 0) {
        await page.click('#hintBtn');
        eq(await page.textContent('#view .sc-hint'), 'Hint:' + r.hint, `${r.id}: Hint shows the hint`);
        ok(!(await page.$('#view .sc-answer')), `${r.id}: and not the answer`);
      }
      await page.click('#revealBtn');
      eq(await texts(page, '#view .sc-models li'), r.models, `${r.id}: Reveal shows exactly its models`);
      eq(await page.textContent('#view .sc-rule'), 'Rule: ' + T(r.target).rule, `${r.id}: and its target's rule`);
      eq(await page.textContent('#view .sc-why'), r.why, `${r.id}: and its why`);
      await page.click('#nextBtn');
    }
    eq(await shownId(page), 'c0', 'Next wraps to the first set');
    ok(!(await page.$('#view .sc-answer')), 'Next hides the answer');
    // keys
    await page.keyboard.press('ArrowRight'); eq(await shownId(page), 'c1', '→ steps forward');
    await page.keyboard.press('ArrowLeft'); eq(await shownId(page), 'c0', '← steps back');
    await page.keyboard.press('h'); ok(!!(await page.$('#view .sc-hint')), 'H shows the hint');
    await page.keyboard.press('r'); ok(!!(await page.$('#view .sc-answer')), 'R reveals');
    await page.keyboard.press('r'); ok(!(await page.$('#view .sc-answer')), 'R again hides');
    // filters
    await page.selectOption('#typeSelect', 'compound');
    eq(await page.textContent('#view .sc-count'), 'Set 1 of 10 · Grade 6', 'Target compound: 10 sets');
    await page.selectOption('#gradeSelect', '8');
    eq(await shownId(page), 'c16', 'compound, grade 8 starts at c16');
    ok((await page.textContent('#view .sc-count')).startsWith('Set 1 of 4'), 'compound, grade 8: 4 sets');
    eq(await getLS(page, 'sc_settings_v1').then(s => [s.combine, s.grade]), ['compound', '8'], 'the filters are stored when changed');
    await page.close();
  }

  // ---- WE08: the phrase targets and the grade bands ---------------------------------
  {
    const page = await open();
    await page.selectOption('#typeSelect', 'appositive');
    eq(await shownId(page), 'c40', 'Appositive starts at c40');
    eq(await page.textContent('#view .sc-count'), 'Set 1 of 3 · Grade 8', 'under Grades 6–8 Appositive has its 3 grade 8 sets');
    eq(await page.textContent('#view .sc-task'), T('appositive').task, 'its task line says what to build');
    await page.click('#hintBtn');
    eq(await page.textContent('#view .sc-hint'), 'Hint:' + D.COMBINE[0 + 40].hint, 'Hint shows the clue');
    await page.click('#revealBtn');
    eq(await texts(page, '#view .sc-models li'), D.COMBINE[40].models, 'Reveal shows the model');
    eq(await page.textContent('#view .sc-rule'), 'Rule: ' + T('appositive').rule, 'and the appositive rule');
    for (const [g, n, label, first] of [['9', 4, 'Grades 9–10', 'c43'], ['11', 3, 'Grades 11–12', 'c47'], ['all', 10, null, 'c40']]) {
      await page.selectOption('#gradeSelect', g);
      eq(await shownId(page), first, `Appositive, ${g}: starts at ${first}`);
      const c = await page.textContent('#view .sc-count');
      ok(c.startsWith(`Set 1 of ${n}`) && (!label || c.endsWith(label)), `Appositive, ${g}: ${n} sets (${c})`);
    }
    eq(await getLS(page, 'sc_settings_v1').then(s => [s.combine, s.grade]), ['appositive', 'all'], 'the phrase target and "all" are stored');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 100);
    eq([await page.inputValue('#typeSelect'), await page.inputValue('#gradeSelect')], ['appositive', 'all'], 'and come back on reload');
    for (const [key, ids] of [['verbal', 10], ['parallel', 10]]) {
      await page.selectOption('#typeSelect', key);
      ok((await page.textContent('#view .sc-count')).startsWith('Set 1 of ' + ids), `${key} under All grades: ${ids} sets`);
      eq(await page.textContent('#view .sc-task'), T(key).task, `${key}: its task line`);
    }
    await page.selectOption('#typeSelect', '');
    ok((await page.textContent('#view .sc-count')).startsWith('Set 1 of 70'), 'All targets under All grades is all 70 sets');
    // the Name the type tab keeps the four and has no band rows
    await page.click('#tab-types');
    eq(await page.$eval('#typeSelect option', n => n.textContent), 'All four types', 'Name the type still says All four types');
    eq(await page.$$eval('#typeSelect option', ns => ns.map(n => n.value)), ['', 'simple', 'compound', 'complex', 'compound-complex'], 'with the four types and no phrase target');
    eq(await page.$$eval('#typeSelect optgroup', ns => ns.length), 0, 'and no groups');
    await page.selectOption('#gradeSelect', '9');
    ok((await page.textContent('#view .sc-empty')).includes('grades 6–8 only'), 'a band with no sentences to name says so');
    await page.selectOption('#gradeSelect', '');
    // the add form offers the phrase targets for a combining set only
    await page.click('#tab-bank');
    eq(await page.$$eval('#newTarget option', ns => ns.map(n => n.value)), ['simple', 'compound', 'complex', 'compound-complex', 'appositive', 'verbal', 'parallel'], 'Add a combining set offers the phrase targets');
    eq(await page.$$eval('#newType option', ns => ns.map(n => n.value)), ['simple', 'compound', 'complex', 'compound-complex'], 'Add a sentence to name keeps the four');
    // the worksheet
    await page.click('#tab-sheet');
    await page.selectOption('#sheetKind', 'combine');
    await page.selectOption('#typeSelect', 'appositive');
    await page.selectOption('#gradeSelect', '9');
    await page.click('#printBtn');
    eq(await page.$$eval('#printArea .sc-items > li', ns => ns.map(n => n.dataset.id)), ['c43', 'c44', 'c45', 'c46'], 'the worksheet takes the target and the grade: the four grade 9 appositive sets');
    ok((await page.textContent('#printArea .sc-items > li .sc-p-task')).startsWith('Write one sentence with an appositive (try: '), 'its task line says what to write');
    eq(await page.$$eval('#printArea .sc-key > li', ns => ns.map(n => n.textContent)), D.COMBINE.slice(43, 47).map(r => r.models.join('  or  ')), 'and the key is the models');
    await page.close();
  }

  // ---- Name the type ---------------------------------------------------------
  {
    const page = await open();
    await page.click('#tab-types');
    ok(await page.$eval('#hintBtn', n => n.hidden), 'Name the type has no Hint button');
    eq(await page.textContent('#typeLabel'), 'Type', 'the filter is called Type here');
    for (let i = 0; i < D.TYPES.length; i++) {
      const r = D.TYPES[i];
      eq(await shownId(page), r.id, `sentence ${i + 1} is ${r.id}, in data order`);
      eq(await page.textContent('#view .sc-sentence'), r.sentence, `${r.id}: shown as written`);
      ok(!(await page.$('#view .sc-answer')) && !(await page.$('#view .is-answer')), `${r.id}: no answer before Reveal`);
      await page.keyboard.press('r');
      eq(await texts(page, '#view .sc-choices li.is-answer'), [T(r.type).name], `${r.id}: the right chip is marked`);
      eq(await page.textContent('#view .sc-answer > strong'), T(r.type).name, `${r.id}: the answer names the type`);
      const want = D.clauses(r.marked).filter(p => p.kind).map(p => [p.kind, '[' + p.text + '] ' + (p.kind === 'ind' ? 'independent' : 'dependent')]);
      eq(await page.$$eval('#view .sc-clause', ns => ns.map(n => [n.dataset.kind, n.textContent])), want, `${r.id}: the clauses are marked and labelled in words`);
      eq(await clauseLooks(page, '#view'), wantLooks(r.marked), `${r.id}: independent is a solid underline and solid tag, dependent a dashed underline and dashed tag (not colour alone)`);
      eq(await page.textContent('#view .sc-def'), T(r.type).definition, `${r.id}: the definition is shown`);
      eq(await page.textContent('#view .sc-why'), r.why, `${r.id}: the why is shown`);
      await page.keyboard.press('ArrowRight');
    }
    await page.selectOption('#typeSelect', 'complex');
    await page.selectOption('#gradeSelect', '6');
    eq(await shownId(page), 't24', 'complex, grade 6 starts at t24');
    ok((await page.textContent('#view .sc-count')).startsWith('Sentence 1 of 4'), 'complex, grade 6: 4 sentences');
    const s = await getLS(page, 'sc_settings_v1');
    eq([s.tab, s.types, s.combine], ['types', 'complex', ''], 'the types filter is stored apart from the combine filter');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.getAttribute('#tab-types', 'aria-pressed'), await shownId(page)], ['true', 't24'], 'the tab and filters come back on reload');
    await page.close();
  }

  // ---- bank: hide, own rows, share ---------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#combineCount'), '70', '70 sets in use (the bank lists every set, whatever the Grade menu says)');
    eq(await page.textContent('#typeCount'), '48', '48 sentences in use');
    await page.click('#combineBank [data-id="c0"] button');
    eq(await getLS(page, 'sc_hidden_v1'), ['c0'], 'Hide stores the id');
    eq(await page.textContent('#combineCount'), '69', 'and the count drops');
    ok(await page.$eval('#combineBank [data-id="c0"]', n => n.classList.contains('is-hidden') && /\(hidden\)/.test(n.textContent)), 'the row says hidden');
    await page.click('#tab-combine');
    eq(await shownId(page), 'c1', 'a hidden set is out of the routine');
    await page.click('#tab-sheet');
    ok(!(await page.$('#sheetList [data-id="c0"]')), 'and out of the worksheet');
    // own rows
    await page.click('#tab-bank');
    await page.fill('#newParts', 'Only one line.');
    await page.click('#addCombineBtn');
    ok((await page.textContent('#combineMsg')).includes('two or three'), 'one part is refused with the reason');
    await page.selectOption('#newTarget', 'compound');
    await page.fill('#newParts', 'The kettle boiled.\nI made tea.');
    await page.fill('#newModels', 'The kettle boiled, so I made tea.');
    await page.fill('#newCWhy', 'Comma before so.');
    await page.click('#addCombineBtn');
    await page.fill('#newSentence', 'The kettle boiled, and I made tea.');
    await page.selectOption('#newType', 'compound');
    // the optional marking is checked before anything is stored
    for (const [m, why] of [['[The kettle boiled]ind, and [I made tea].', 'square brackets'], ['[The kettle boiled]ind and [I made tea]ind.', 'punctuation and capitals included'],
      ['[The kettle boiled]dep, and [I made tea]ind.', 'does not fit compound']]) {
      await page.fill('#newMarked', m);
      await page.click('#addTypeBtn');
      ok((await page.textContent('#typeMsg')).includes(why), `a bad marking is refused (${why}): ${await page.textContent('#typeMsg')}`);
      ok(!(await getLS(page, 'sc_custom_v1')).types.length, 'and nothing is stored');
    }
    await page.fill('#newMarked', '[The kettle boiled]ind, and [I made tea]ind.');
    await page.click('#addTypeBtn');
    eq(await page.inputValue('#newMarked'), '', 'Add clears the marking field');
    await page.fill('#newSentence', 'We waited.');
    await page.selectOption('#newType', 'simple');
    await page.click('#addTypeBtn');
    eq((await getLS(page, 'sc_custom_v1')).types.map(t => t.marked), ['[The kettle boiled]ind, and [I made tea]ind.', undefined], 'a good marking is stored; a blank one stores none');
    // revealed, the own marking is drawn like a built-in one
    await page.click('#tab-types');
    await page.selectOption('#typeSelect', 'compound');
    await page.selectOption('#gradeSelect', '');
    for (let i = 0; i < 12; i++) await page.click('#nextBtn');
    eq(await page.textContent('#view .sc-count'), 'Sentence 13 of 13 · Your own', 'the own compound sentence follows the twelve built-ins');
    await page.click('#revealBtn');
    eq(await clauseLooks(page, '#view'), wantLooks('[The kettle boiled]ind, and [I made tea]ind.'), 'an own marking is drawn with solid underlines and tags');
    await page.selectOption('#typeSelect', 'simple');
    for (let i = 0; i < 12; i++) await page.click('#nextBtn');
    await page.click('#revealBtn');
    ok((await page.textContent('#view .sc-answer > strong')) === 'Simple' && !(await page.$('#view .sc-marked')), 'an own sentence with no marking reveals the type with no clauses marked');
    await page.selectOption('#typeSelect', '');
    await page.click('#tab-bank');
    await page.click('#typeBank .bank-row:last-child button');
    const c = await getLS(page, 'sc_custom_v1');
    eq([c.combine.length, c.combine[0].parts, c.combine[0].models, c.types.length, c.types[0].type], [1, ['The kettle boiled.', 'I made tea.'], ['The kettle boiled, so I made tea.'], 1, 'compound'], 'own rows are stored');
    eq(await page.textContent('#combineCount'), '70', 'the count includes the own set');
    await page.click('#tab-combine');
    await page.selectOption('#typeSelect', 'compound');
    await page.selectOption('#gradeSelect', '7');
    eq((await page.textContent('#view .sc-count')), 'Set 1 of 4 · Grade 7', 'an own set is in every grade (3 built-in grade 7 + 1)');
    for (let i = 0; i < 3; i++) await page.click('#nextBtn');
    eq(await page.textContent('#view .sc-count'), 'Set 4 of 4 · Your own', 'the own set comes after the built-ins');
    await page.click('#revealBtn');
    eq(await texts(page, '#view .sc-models li'), ['The kettle boiled, so I made tea.'], 'its model is revealed');
    // a share link with the same rows plus one more
    const payload = { combine: [{ target: 'compound', parts: ['The kettle boiled.', 'I made tea.'], models: ['x'], why: '' }],
      types: [{ sentence: 'We ran home.', type: 'simple', why: 'One clause.', marked: '[We ran home]ind.' },
        { sentence: 'We sat down.', type: 'simple', why: '', marked: '[We sat]ind [down]dep.' }, { sentence: 'bad', type: 'nope' }] };
    const link = await page.evaluate(p => StateLink.buildShareUrl('combining', p), payload);
    await page.goto(link); await page.waitForSelector('body[data-ready="yes"]');
    ok((await page.textContent('#shareNote')).startsWith('Added 2 from a shared bank, skipped 1 already listed'), 'a link adds what is new and skips what is listed: ' + await page.textContent('#shareNote'));
    const c2 = await getLS(page, 'sc_custom_v1');
    eq([c2.combine.length, c2.types.map(t => t.sentence)], [1, ['The kettle boiled, and I made tea.', 'We ran home.', 'We sat down.']], 'only the new sentences were stored; a row with an unknown type was dropped');
    eq(c2.types.map(t => t.marked), ['[The kettle boiled]ind, and [I made tea]ind.', '[We ran home]ind.', undefined], 'a marking that checks rides the link; one that does not fit its type is dropped and the sentence kept');
    eq(await getLS(page, 'sc_hidden_v1'), ['c0'], 'the hidden list is untouched');
    ok(!page.url().includes('combining='), 'the link parameter is cleared');
    await page.click('#tab-bank');
    const mine = await page.$$eval('#typeBank .bank-row', ns => ns.filter(n => /yours/.test(n.textContent)).length);
    eq(mine, 3, 'three own sentences are listed');
    await page.click('#typeBank .bank-row:last-child button');
    eq((await getLS(page, 'sc_custom_v1')).types.length, 2, 'Delete removes an own sentence');
    // what the share sheet would send carries the marking
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('sc_custom_v1')).types.filter(t => t.marked).length), 2, 'two own sentences keep their marking');
    // AI-303: markup in a crafted link is text, never elements
    const evil = { combine: [{ target: 'compound', parts: ['<img src=x onerror="window.__pwn=1">One.', '<b id=pwnb>Two</b>.'], models: ['<img src=x onerror="window.__pwn=2">'], why: '<i id=pwni>w</i>' }],
      types: [{ sentence: 'We <img src=x onerror="window.__pwn=3"> ran.', type: 'simple', why: '<b id=pwnb2>y</b>', marked: '[We <img src=x onerror="window.__pwn=4"> ran]ind.' }] };
    const evilLink = await page.evaluate(p => StateLink.buildShareUrl('combining', p), evil);
    await page.goto(evilLink); await page.waitForSelector('body[data-ready="yes"]');
    ok((await page.textContent('#shareNote')).startsWith('Added'), 'the crafted rows were taken in (so the checks below are not vacuous): ' + await page.textContent('#shareNote'));
    await page.click('#tab-bank');
    await page.selectOption('#typeSelect', 'simple').catch(() => {});
    await page.click('#tab-combine');
    await page.selectOption('#typeSelect', 'simple').catch(() => {});
    for (let i = 0; i < 16; i++) { await page.click('#revealBtn').catch(() => {}); await page.click('#nextBtn').catch(() => {}); }
    await page.selectOption('#typeSelect', 'compound').catch(() => {});
    for (let i = 0; i < 10; i++) { await page.click('#revealBtn').catch(() => {}); await page.click('#nextBtn').catch(() => {}); }
    await page.click('#tab-bank');
    eq(await page.evaluate(() => [window.__pwn === undefined, document.querySelectorAll('img, #pwnb, #pwni, #pwnb2').length]), [true, 0], 'markup in a crafted ?combining= link stays inert: no element made, no handler run');
    ok((await page.textContent('body')).includes('<img'), 'the crafted markup is shown as plain text');
    await page.close();
  }

  // ---- legibility and layout ----------------------------------------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await page.selectOption('#gradeSelect', 'all');   // every set, the high-school bands too (WE08)
    const at = `${w}x${h}`;
    const minFont = sel => page.$$eval(sel, ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    for (const fs_ of [false, true]) {
      const where = `${at}${fs_ ? ' fullscreen' : ''}`;
      for (const [tab, list] of [['combine', D.COMBINE], ['types', D.TYPES]]) {
        await page.click('#tab-' + tab);
        if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where}: F puts the stage on the projector`); }
        let bad = [], small = Infinity;
        for (let i = 0; i < list.length; i++) {
          await page.keyboard.press('r');
          const sel = tab === 'combine' ? '#view .sc-parts li, #view .sc-models li' : '#view .sc-sentence, #view .sc-clause, #view .sc-lab';
          small = Math.min(small, await minFont(sel));
          const b = (await layout(page, '#view', '#stage')).concat(tab === 'types' ? await tagLayout(page, '#view .sc-lab', '#stage') : []);
          if (b.length) bad.push(list[i].id + ': ' + b[0]);
          await page.keyboard.press('ArrowRight');
        }
        if (w === 1280) ok(small >= 24, `${where}, ${tab}: every part, model, sentence and clause is 24px or more (${small}px)`);
        eq(bad.slice(0, 3), [], `${where}, ${tab}: every text line${tab === 'types' ? ' and clause tag' : ''} of every revealed row lies inside the stage and none overlap`);
        if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
      }
    }
    await page.close();
  }

  // ---- worksheet and printing ---------------------------------------------------
  {
    const page = await open();
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    const clipped = () => page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length);
    const ids = sel => page.$$eval(sel, ns => ns.map(n => n.dataset.id));
    await page.click('#tab-sheet');
    eq(await ids('#sheetList li'), D.COMBINE.slice(0, 8).map(r => r.id), 'the default worksheet: the first eight sets');
    await page.click('#printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'a worksheet page and a key page');
    eq(await ids('#printArea .sc-items > li'), D.COMBINE.slice(0, 8).map(r => r.id), 'the worksheet carries the eight sets');
    eq(await ids('#printArea .sc-key > li'), D.COMBINE.slice(0, 8).map(r => r.id), 'and the key the same eight, in the same order');
    eq(await texts(page, '#printArea .sc-key > li'), D.COMBINE.slice(0, 8).map(r => r.models.join('  or  ')), 'each key line is the set\'s models');
    const combinePages = await pdf();
    eq(combinePages, 3, 'eight combining sets and their key are three PDF pages');
    await page.emulateMedia({ media: 'print' });
    eq(await clipped(), 0, 'nothing on the sheet clips');
    for (const [i, n] of [[1, 'worksheet'], [2, 'key']]) eq((await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`)).slice(0, 3), [], `on paper every text line of the ${n} lies inside its page and none overlap`);
    await page.emulateMedia({ media: null });
    // name the type, mixed, 12 items
    await page.selectOption('#sheetKind', 'types');
    eq(await page.textContent('#typeLabel'), 'Type', 'the worksheet filter follows the routine');
    await page.fill('#sheetCount', '12');
    await page.click('#printBtn');
    eq(await ids('#printArea .sc-key > li'), D.TYPES.slice(0, 12).map(r => r.id), 'twelve sentences in data order, and the key the same');
    eq(await pdf(), 3, 'twelve sentences and their key are three PDF pages (the sentences run to a second page)');
    await page.check('#sheetMix');
    await page.click('#printBtn');
    const w = await ids('#printArea .sc-items > li');
    eq(w.length, 12, 'twelve sentences');
    eq(await ids('#printArea .sc-key > li'), w, 'the mixed worksheet and its key line up');
    eq(await ids('#sheetList li'), w, 'and the list on screen is the sheet printed');
    const k0 = D.TYPES.find(r => r.id === w[0]);
    ok((await page.textContent('#printArea .sc-key > li')).startsWith(T(k0.type).name + ': ['), 'a key line names the type and marks the clauses');
    eq(await page.$$eval('#printArea .sc-items > li:first-child .sc-circle span', ns => ns.map(n => n.textContent)), D.TARGETS.map(t => t.name), 'each sentence has the four types to circle');
    await page.emulateMedia({ media: 'print' });
    for (const [i, n] of [[1, 'worksheet'], [2, 'key']]) eq((await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`)).slice(0, 3), [], `types on paper: every text line of the ${n} lies inside its page`);
    await page.emulateMedia({ media: null });
    // the printed key marks every built-in sentence's clauses, solid and dashed, inside its page: all 48, a type at a time
    await page.uncheck('#sheetMix');
    for (const k of D.TARGETS.map(t => t.key)) {
      await page.selectOption('#typeSelect', k);
      await page.click('#printBtn');
      const rowsK = D.TYPES.filter(r => r.type === k);
      eq(await ids('#printArea .sc-key > li'), rowsK.map(r => r.id), `key, ${k}: its twelve sentences`);
      ok((await page.textContent('#printArea .sc-legend')).includes('Dashed underline'), `key, ${k}: the legend says which line is which`);
      await page.emulateMedia({ media: 'print' });
      eq(await clauseLooks(page, '#printArea .sc-key'), rowsK.flatMap(r => wantLooks(r.marked)), `key, ${k}: every clause on paper is solid or dashed by its kind, with its tag in words`);
      eq(await page.$$eval('#printArea .sc-key .sc-lab', ns => [...new Set(ns.map(n => getComputedStyle(n).color + '|' + getComputedStyle(n).backgroundColor))]), ['rgb(0, 0, 0)|rgba(0, 0, 0, 0)'], `key, ${k}: the tags are black outline on paper (nothing rests on a background)`);
      const kb = (await layout(page, '#printArea > .pk-page:nth-child(2)', '#printArea > .pk-page:nth-child(2)')).concat(await tagLayout(page, '#printArea .sc-key .sc-lab', '#printArea > .pk-page:nth-child(2)'));
      eq(kb.slice(0, 3), [], `key, ${k}, on paper: every text line and clause tag lies inside the page and none overlap`);
      await page.emulateMedia({ media: null });
    }
    await page.selectOption('#typeSelect', '');
    await page.check('#sheetMix');
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printBtn');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    // Ctrl+P
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'Ctrl+P builds the worksheet and key');
    // preview
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    const s = await getLS(page, 'sc_settings_v1');
    eq([s.sheetKind, s.sheetCount, s.sheetMix, s.paper], ['types', '12', true, 'a4'], 'the sheet settings are stored');
    await page.close();
  }

  // ---- AI-309: a phone at 360 px: no tab scrolls sideways ------------------------
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of ['combine', 'types', 'sheet', 'bank']) {
      await page.click('#tab-' + t); await settle(page, 150);
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(w[0] <= w[1], `360 px: the ${t} tab has no sideways scroll (scrollWidth ${w[0]}, clientWidth ${w[1]})`);
    }
    // WE08: all 70 sets, revealed, at 360 px: the page never scrolls sideways and no text line leaves the stage or overlaps
    await page.click('#tab-combine'); await page.selectOption('#gradeSelect', 'all'); await settle(page, 100);
    const bad360 = [];
    for (let i = 0; i < D.COMBINE.length; i++) {
      await page.keyboard.press('r');
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (w[0] > w[1]) bad360.push(D.COMBINE[i].id + ': scrolls sideways ' + w);
      const b = await layout(page, '#view', '#stage');
      if (b.length) bad360.push(D.COMBINE[i].id + ': ' + b[0]);
      await page.keyboard.press('ArrowRight');
    }
    eq(bad360.slice(0, 3), [], '360 px: all 70 sets, revealed, have no sideways scroll and every text line lies inside the stage');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    await scan('combine');
    await page.click('#hintBtn'); await page.click('#revealBtn'); await scan('combine revealed');
    await page.click('#tab-types'); await page.click('#revealBtn'); await scan('a type revealed');
    await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#tab-sheet'); await scan('worksheet');
    await page.click('#tab-bank'); await scan('bank');
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-combining: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
