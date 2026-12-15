// smoke-clues.mjs — the page of 135 Context Clues & Word Parts Practice (E19), driven in Chromium.
//
//   node Tools/context-clues-practice/test/smoke-clues.mjs   (npm run test:context-clues)
//
// Pins: a visit stores nothing. "Which clue helped?" shows every one of the 40 rows in CcData.mix()
// order with its target word marked (and nothing else marked) and the five clue types, no answer until
// Reveal; Reveal (and R) marks exactly the row's clue words in the sentence, marks its clue type, and
// shows the meaning, the type's "how to spot it", the clue words and the why; Next hides them again;
// the type and grade filters narrow the list; arrows work; settings come back on reload. Bank: Hide
// takes a row out of the stage and the worksheet and is stored in ccp_hidden_v1; Add refuses a row whose
// clue is not copied from the sentence, with the reason, and stores a good one in ccp_custom_v1; Delete.
// Word builder: with no word list the menus are exactly CcData.PARTS (plus "none") and say so; every
// one of the 60 checked words, picked through the three selects, shows "Checked word", the word, each
// part with its meaning, the meaning and the spelling rule; an unchecked pick shows "Not checked
// against a dictionary" and never a word (the parts joined with +); a prefix and suffix with no root
// asks for one; Next checked word walks the list; the picks are stored. The hub: with 040's real
// "Prefixes and suffixes" and "Word roots, grade 7" starter packs in gvb-word-lists (seeded through
// WordList.put from VfgStarters), the menus add exactly the parts those lists hold that PARTS lacks,
// under "From your word lists", and say which lists; a hub part builds an unchecked pick with its
// meaning; with only a list of nouns, no part is added; the page never writes gvb-word-lists.
// Legibility: at 1280x720 every line on the stage is 24px or more, page and fullscreen, both tabs.
// Layout: at 1280x720, 1920x1080 and 1024x768, in the page and in fullscreen, for all 40 rows revealed
// (and, in fullscreen, all 40 before Reveal: 24px or more, inside, fitting, reaching 60% of the screen, AI-315)
// and all 60 checked words (and an unchecked pick, with the hub seeded), every text line in the view
// lies inside the stage, none overlap, no chip or picker overlaps another (Range and element rects,
// never character counts); on paper every text line of the worksheet and the key, for all 40 rows,
// lies inside its .pk-page and none overlap. Printing (print() stubbed): the worksheet lists the five
// types and the items with the target bold, the key the same ids in the same order; Chromium's PDF
// page count; Ctrl+P builds the sheet; Preview prints nothing; nothing clips; 360px has no sideways
// scroll; axe finds nothing serious in each tab, light and dark, revealed and in fullscreen.
//
// Grades (WE09, AI-382): the Grade menu is GradeBands.menu()'s, "Grades 6–8" ('') first and the
// default; '' shows exactly the 40 grade 6–8 rows it showed before the bands (the walk above);
// Grades 9–10 and Grades 11–12 each show their ten in mixed order, counted with the band's name,
// revealed with their clue, meaning and why; the band is stored and comes back on reload; the
// layout passes walk all 60 under "All grades 6–12"; on paper each type's twelve rows fit; at 360 px
// every band row revealed does not scroll sideways; a band row is tagged with its band in the Bank.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9157. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9157;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/135-context-clues-practice.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/context-clues-practice/cc-data.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/vocab-flashcard-generator/vfg-starters.js'), 'utf8'), ctx);
const C = ctx.CcData;
const V = ctx.VfgStarters;
const ROWS = C.rows();
const MID = ROWS.filter(r => r.grade <= 8);   // what '' (Grades 6–8, the default) shows
const MIXED = C.mix(MID);
const ALLMIX = C.mix(ROWS);                     // "All grades 6–12"
const BAND = { 9: 'Grades 9–10', 11: 'Grades 11–12' };
const T = k => C.TYPES.find(t => t.key === k);
const NAMES = C.TYPES.map(t => t.name);
const slice = (r, range) => r.sentence.slice(range[0], range[1]);
const plain = x => JSON.parse(JSON.stringify(x));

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
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const getLS = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);
const shownId = page => page.$eval('#view [data-id]', n => n.dataset.id);
const texts = (page, sel) => page.$$eval(sel, ns => ns.map(n => n.textContent));
/* seeds the hub through the real WordList API (as 040's Add does), then reloads */
async function seedHub(page, lists) {
  await page.evaluate(ls => { ls.forEach(l => WordList.put(l.name, l.words)); }, lists);
  await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
}
async function pick(page, p, r, s) {
  await page.selectOption('#prefixSelect', p); await page.selectOption('#rootSelect', r); await page.selectOption('#suffixSelect', s);
}

/* Every line box of every text node in `root` lies inside `box`, no two lines overlap, and no two
   elements matching `labels` overlap. Measured from Range and element rects. Runs in the page. */
const LAYOUT = `(function (rootSel, boxSel, labelSel) {
  var root = document.querySelector(rootSel), box = document.querySelector(boxSel);
  if (!root || !box) return ['missing ' + rootSel + ' or ' + boxSel];
  var B = box.getBoundingClientRect(), bad = [], rects = [];
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
  while ((n = w.nextNode())) {
    if (!n.textContent.trim()) continue;
    var pe = n.parentElement;
    if (pe.closest('select')) continue;   /* option text is drawn by the select box, measured as a label */
    var st = getComputedStyle(pe);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    var r = document.createRange(); r.selectNodeContents(n);
    Array.prototype.forEach.call(r.getClientRects(), function (q) {
      if (q.width < 1 || q.height < 1) return;
      rects.push({ q: q, t: n.textContent.trim().slice(0, 30), p: pe });
      if (q.left < B.left - 1 || q.right > B.right + 1 || q.top < B.top - 1 || q.bottom > B.bottom + 1)
        bad.push('outside: "' + n.textContent.trim().slice(0, 40) + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' box ' + [B.left, B.top, B.right, B.bottom].map(Math.round));
    });
  }
  for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  if (labelSel) {
    var ls = Array.prototype.map.call(root.querySelectorAll(labelSel), function (e) { return { q: e.getBoundingClientRect(), t: e.textContent.slice(0, 30) }; });
    for (var x = 0; x < ls.length; x++) {
      var p = ls[x].q;
      if (p.left < B.left - 1 || p.right > B.right + 1 || p.top < B.top - 1 || p.bottom > B.bottom + 1) bad.push('label outside: ' + ls[x].t);
      for (var y = x + 1; y < ls.length; y++) {
        var s = ls[y].q;
        if (Math.min(p.right, s.right) - Math.max(p.left, s.left) > 1 && Math.min(p.bottom, s.bottom) - Math.max(p.top, s.top) > 1) bad.push('labels overlap: ' + ls[x].t + ' and ' + ls[y].t);
      }
    }
  }
  return bad;
})`;
const layout = (page, root, box, labels) => page.evaluate(`${LAYOUT}(${JSON.stringify(root)}, ${JSON.stringify(box)}, ${JSON.stringify(labels || null)})`);

const AFFIXES = plain(V.asList('affixes'));
const ROOTS7 = plain(V.asList('roots-7'));
const ARGUMENT = plain(V.asList('argument'));
const HUB = C.hubParts([AFFIXES, ROOTS7]);
const hubOnly = kind => C.menu(kind, HUB).filter(x => x.hub).map(x => x.part);
const partLabel = (kind, part) => kind === 'prefix' ? part + '-' : kind === 'suffix' ? '-' + part : part;

try {
  // ---- Which clue helped? ------------------------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('#tab-clue', 'aria-pressed'), 'true', 'Which clue helped? is the first tab');
    eq(await texts(page, '#typeSelect option'), ['All five types', ...NAMES], 'the type filter lists the five');
    eq(MIXED.slice(0, 5).map(r => r.clueType), C.TYPES.map(t => t.key), 'the default order starts with one row of each type');
    for (let i = 0; i < MIXED.length; i++) {
      const r = MIXED[i];
      eq(await shownId(page), r.id, `sentence ${i + 1} is ${r.id}, in mixed order`);
      eq(await page.textContent('#view .cc-sentence'), r.sentence, `${r.id}: shown as written`);
      eq(await texts(page, '#view .cc-sentence mark.cc-target'), [slice(r, C.targetRange(r))], `${r.id}: exactly the target is marked`);
      ok(await page.$eval('#view .cc-target', n => parseInt(getComputedStyle(n).fontWeight, 10) >= 700 && getComputedStyle(n).textDecorationLine.includes('underline')), `${r.id}: the target is bold and underlined, not colour alone`);
      eq(await page.textContent('#view .cc-count'), `Sentence ${i + 1} of 40 · Grade ${r.grade}`, `${r.id}: the count and grade`);
      eq(await page.textContent('#view .cc-ask'), `What does ${slice(r, C.targetRange(r)).toLowerCase()} mean? Which clue helped?`, `${r.id}: the question names the word`);
      eq(await texts(page, '#view .cc-choices li'), NAMES, `${r.id}: the five clue types`);
      ok(!(await page.$('#view .cc-answer')) && !(await page.$('#view .cc-clue')) && !(await page.$('#view .is-answer')), `${r.id}: no answer and no clue marked before Reveal`);
      if (i % 2) await page.keyboard.press('r'); else await page.click('#revealBtn');
      eq(await texts(page, '#view .cc-sentence .cc-clue'), [r.clue], `${r.id}: Reveal marks exactly the clue words`);
      eq(await page.textContent('#view .cc-sentence'), r.sentence, `${r.id}: and the sentence is unchanged`);
      ok(await page.$eval('#view .cc-clue', n => getComputedStyle(n).outlineStyle === 'dashed'), `${r.id}: the clue is boxed by a dashed line, not colour alone`);
      eq(await texts(page, '#view .cc-choices li.is-answer'), [T(r.clueType).name], `${r.id}: exactly its clue type is marked`);
      eq(await page.textContent('#view .cc-meaning'), 'Meaning:' + r.meaning, `${r.id}: the meaning`);
      eq(await page.textContent('#view .cc-type'), 'Clue type:' + T(r.clueType).name + '. ' + T(r.clueType).spot, `${r.id}: the clue type and how to spot it`);
      eq(await page.textContent('#view .cc-cluewords'), 'Clue words:“' + r.clue + '”', `${r.id}: the clue words`);
      eq(await page.textContent('#view .cc-why'), 'Why:' + r.why, `${r.id}: the why`);
      await page.click('#nextBtn');
    }
    eq(await shownId(page), MIXED[0].id, 'Next wraps to the first');
    // the Grade menu (GradeBands) and the two high-school bands
    eq(await page.$$eval('#gradeSelect option', ns => ns.map(n => [n.value, n.textContent])),
      [['', 'Grades 6–8'], ['6', 'Grade 6'], ['7', 'Grade 7'], ['8', 'Grade 8'], ['9', 'Grades 9–10'], ['11', 'Grades 11–12'], ['all', 'All grades 6–12']],
      'the Grade menu: Grades 6–8 first, each grade, the two bands, all grades');
    eq(await page.inputValue('#gradeSelect'), '', 'Grades 6–8 is the default');
    for (const g of [11, 9]) {
      await page.selectOption('#gradeSelect', String(g));
      const band = C.mix(ROWS.filter(r => r.grade === g)), badBand = [];
      for (let i = 0; i < band.length; i++) {
        const r = band[i];
        if (await shownId(page) !== r.id) { badBand.push(`${i}: shows ${await shownId(page)}, want ${r.id}`); break; }
        if (await page.textContent('#view .cc-count') !== `Sentence ${i + 1} of 10 · ${BAND[g]}`) badBand.push(r.id + ': count ' + await page.textContent('#view .cc-count'));
        if (await page.textContent('#view .cc-sentence') !== r.sentence) badBand.push(r.id + ': sentence');
        if (JSON.stringify(await texts(page, '#view .cc-sentence mark.cc-target')) !== JSON.stringify([slice(r, C.targetRange(r))])) badBand.push(r.id + ': target');
        await page.keyboard.press('r');
        if (JSON.stringify(await texts(page, '#view .cc-sentence .cc-clue')) !== JSON.stringify([r.clue])) badBand.push(r.id + ': clue');
        if (await page.textContent('#view .cc-meaning') !== 'Meaning:' + r.meaning) badBand.push(r.id + ': meaning');
        if (JSON.stringify(await texts(page, '#view .cc-choices li.is-answer')) !== JSON.stringify([T(r.clueType).name])) badBand.push(r.id + ': type');
        if (await page.textContent('#view .cc-why') !== 'Why:' + r.why) badBand.push(r.id + ': why');
        await page.click('#nextBtn');
      }
      eq(badBand, [], `${BAND[g]}: its ten rows in mixed order, counted "${BAND[g]}", each revealed with its clue, type, meaning and why`);
    }
    eq(await getLS(page, 'ccp_settings_v1').then(s => s.grade), '9', 'the band is stored as 9');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.inputValue('#gradeSelect'), (await page.textContent('#view .cc-count')).endsWith(' · Grades 9–10')], ['9', true], 'and comes back on reload');
    await page.selectOption('#gradeSelect', 'all');
    ok((await page.textContent('#view .cc-count')).startsWith('Sentence 1 of 60'), 'All grades 6–12: all 60');
    await page.selectOption('#gradeSelect', '');
    eq(await shownId(page), MIXED[0].id, 'and Grades 6–8 is the forty again, from the first');
    ok(!(await page.$('#view .cc-answer')), 'Next hides the answer');
    await page.keyboard.press('ArrowRight'); eq(await shownId(page), MIXED[1].id, '→ steps forward');
    await page.keyboard.press('ArrowLeft'); eq(await shownId(page), MIXED[0].id, '← steps back');
    await page.keyboard.press('r'); ok(!!(await page.$('#view .cc-answer')), 'R reveals');
    await page.keyboard.press('r'); ok(!(await page.$('#view .cc-answer')), 'R again hides');
    await page.selectOption('#typeSelect', 'antonym');
    eq(await page.textContent('#view .cc-count'), 'Sentence 1 of 8 · Grade 8', 'antonym: eight rows, starting at k2');
    await page.selectOption('#gradeSelect', '7');
    const ant7 = ROWS.filter(r => r.clueType === 'antonym' && r.grade === 7);
    eq(await shownId(page), ant7[0].id, 'antonym, grade 7 starts at its first row');
    ok((await page.textContent('#view .cc-count')).startsWith('Sentence 1 of 3'), 'antonym, grade 7: three rows');
    await page.click('#shuffleBtn');
    ok(ant7.map(r => r.id).includes(await shownId(page)), 'Shuffle stays inside the filter');
    eq(await getLS(page, 'ccp_settings_v1').then(s => [s.type, s.grade]), ['antonym', '7'], 'the filters are stored when changed');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq([await page.inputValue('#typeSelect'), await page.inputValue('#gradeSelect')], ['antonym', '7'], 'the filters come back on reload');
    await page.close();
  }

  // ---- bank ---------------------------------------------------------------------
  {
    const page = await open();
    await page.click('#tab-bank');
    eq(await page.textContent('#bankCount'), '60', '60 sentences in use (the bank lists every grade)');
    const b11 = ROWS.find(r => r.grade === 11);
    eq(await page.$eval(`#bankList [data-id="${b11.id}"] .tag`, n => n.textContent), `[${T(b11.clueType).name}, Grades 11–12, ${slice(b11, C.targetRange(b11))}]`, 'a band row is tagged with its band');
    await page.click('#bankList [data-id="k0"] button');
    eq(await getLS(page, 'ccp_hidden_v1'), ['k0'], 'Hide stores the id');
    eq(await page.textContent('#bankCount'), '59', 'and the count drops');
    await page.click('#tab-clue');
    ok((await shownId(page)) !== 'k0' && (await page.textContent('#view .cc-count')).includes('of 39'), 'a hidden row is out of the stage');
    await page.click('#tab-sheet');
    await page.fill('#sheetCount', '20');
    ok(!(await page.$('#sheetList [data-id="k0"]')), 'and out of the worksheet');
    await page.click('#tab-bank');
    await page.click('#bankList [data-id="k0"] button');
    eq(await getLS(page, 'ccp_hidden_v1'), [], 'Unhide puts it back');
    await page.fill('#newSentence', 'The tired puppy slept all afternoon in the sun.');
    await page.fill('#newTarget', 'tired');
    await page.fill('#newMeaning', 'sleepy');
    await page.selectOption('#newType', 'inference');
    await page.fill('#newClue', 'slept all morning');
    await page.click('#addBtn');
    eq(await page.textContent('#addMsg'), 'The clue words must be copied exactly from the sentence.', 'a clue not copied from the sentence is refused with the reason');
    eq(await getLS(page, 'ccp_custom_v1'), null, 'and nothing is stored');
    await page.fill('#newClue', 'slept all afternoon');
    await page.fill('#newWhy', 'A puppy that sleeps all afternoon is sleepy.');
    await page.click('#addBtn');
    const c = await getLS(page, 'ccp_custom_v1');
    eq([c.length, c[0].target, c[0].clue, c[0].clueType], [1, 'tired', 'slept all afternoon', 'inference'], 'a good own row is stored');
    ok(Object.keys(c[0]).sort().join() === 'clue,clueType,id,meaning,sentence,target,why', 'an own record is the clue row shape, with no grade');
    await page.click('#tab-clue');
    await page.selectOption('#typeSelect', 'inference');
    await page.selectOption('#gradeSelect', '8');
    eq(await page.textContent('#view .cc-count'), 'Sentence 1 of 3 · Grade 8', 'an own row is in every grade (2 built-in grade 8 + 1)');
    await page.click('#nextBtn'); await page.click('#nextBtn');
    eq(await page.textContent('#view .cc-count'), 'Sentence 3 of 3 · Your own', 'after the built-ins');
    await page.click('#revealBtn');
    eq(await texts(page, '#view .cc-clue'), ['slept all afternoon'], 'its clue is marked');
    await page.click('#tab-bank');
    await page.click('#bankList .bank-row:last-child button');
    eq(await getLS(page, 'ccp_custom_v1'), [], 'Delete removes it');
    await page.close();
  }

  // ---- word builder, no word list -----------------------------------------------
  {
    const page = await open();
    await page.click('#tab-build');
    ok(await page.isVisible('#buildView') && !(await page.isVisible('#view')) && !(await page.isVisible('#filterBar')), 'the builder is on the stage; the clue filters are away');
    for (const [kind, sel] of [['prefix', '#prefixSelect'], ['root', '#rootSelect'], ['suffix', '#suffixSelect']]) {
      eq(await page.$$eval(sel + ' option', ns => ns.map(n => n.value)), ['', ...C.PARTS.filter(x => x.kind === kind).map(x => x.part)], `${kind}: with no word list the menu is "none" and the built-in parts`);
      eq(await page.$$eval(sel + ' optgroup', ns => ns.length), 0, `${kind}: and has no word-list group`);
    }
    ok((await page.textContent('#hubNote')).startsWith('No word list'), 'the page says the menus are the built-in parts');
    ok((await page.textContent('#builtOut')).startsWith('Choose a prefix'), 'nothing picked: it says what to do');
    for (const x of C.COMBOS) {
      await pick(page, x.prefix, x.root, x.suffix);
      const o = await page.$eval('#builtOut', n => ({ state: n.dataset.state, flag: n.querySelector('.cc-flag').textContent, word: n.querySelector('.cc-word').textContent,
        formula: n.querySelector('.cc-formula').textContent, meaning: (n.querySelector('.cc-wmeaning') || {}).textContent, rule: (n.querySelector('.cc-rule') || {}).textContent }));
      const parts = [['prefix', x.prefix], ['root', x.root], ['suffix', x.suffix]].filter(p => p[1]);
      const formula = 'The parts:' + parts.map(([k, p]) => `${partLabel(k, p)} (${C.PARTS.find(q => q.kind === k && q.part === p).meaning})`).join(' + ');
      eq(o, { state: 'checked', flag: '✓ Checked word', word: x.word, formula, meaning: 'Meaning:' + x.meaning, rule: 'Spelling:' + C.RULES[x.rule] }, `${x.word}: the checked word, its parts, its meaning and its spelling rule`);
    }
    await pick(page, 'un', 'kind', 'able');
    const un = await page.$eval('#builtOut', n => ({ state: n.dataset.state, flag: n.querySelector('.cc-flag').textContent, word: n.querySelector('.cc-word').textContent, cls: n.querySelector('.cc-flag').className }));
    eq(un, { state: 'unchecked', flag: 'Not checked against a dictionary', word: 'un + kind + able', cls: 'cc-flag is-unchecked' }, 'an unchecked pick says so and shows the parts, never a word');
    ok(!(await page.textContent('#builtOut')).includes('unkindable') && !(await page.$('#builtOut .cc-wmeaning')), 'it does not join them into a word or give a meaning');
    ok(await page.$eval('#builtOut .cc-flag', n => getComputedStyle(n).borderTopStyle === 'dashed'), 'the unchecked flag is dashed, the checked solid: not colour alone');
    await pick(page, 're', '', 'ful');
    ok((await page.textContent('#builtOut')).startsWith('Choose a root'), 'a prefix and a suffix with no root ask for one');
    await page.click('#clearBtn');
    await page.click('#checkedBtn');
    eq(await page.textContent('#builtOut .cc-word'), C.COMBOS[0].word, 'Next checked word starts at the first');
    await page.click('#checkedBtn');
    eq(await page.textContent('#builtOut .cc-word'), C.COMBOS[1].word, 'and walks the list');
    eq((await getLS(page, 'ccp_settings_v1')).pick, { prefix: C.COMBOS[1].prefix, root: C.COMBOS[1].root, suffix: C.COMBOS[1].suffix }, 'the picks are stored');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq(await page.textContent('#builtOut .cc-word'), C.COMBOS[1].word, 'and come back on reload, on the builder tab');
    eq(await stored(page), ['ccp_settings_v1'], 'the builder stores only the settings');
    await page.close();
  }

  // ---- word builder, 040's starter packs in the hub -------------------------------
  {
    const page = await open();
    await seedHub(page, [AFFIXES, ROOTS7]);
    const before = await page.evaluate(() => localStorage.getItem('gvb-word-lists'));
    await page.click('#tab-build');
    for (const [kind, sel] of [['prefix', '#prefixSelect'], ['root', '#rootSelect'], ['suffix', '#suffixSelect']]) {
      eq(await page.$$eval(sel + ' > option', ns => ns.map(n => n.value)), ['', ...C.PARTS.filter(x => x.kind === kind).map(x => x.part)], `${kind}: the built-in parts come first`);
      eq(await page.$$eval(sel + ' optgroup', ns => ns.map(g => g.label)), hubOnly(kind).length ? ['From your word lists'] : [], `${kind}: then one group from the word lists`);
      eq(await page.$$eval(sel + ' optgroup option', ns => ns.map(n => n.value)), hubOnly(kind), `${kind}: holding exactly the hub's parts the built-ins lack`);
    }
    ok(hubOnly('prefix').includes('semi') && hubOnly('suffix').includes('ous') && hubOnly('root').includes('duct'), 'which include semi-, -ous and duct from the real packs');
    ok(!hubOnly('prefix').includes('un') && !hubOnly('root').includes('ject'), 'and not un- or ject, which are built in');
    eq(await page.textContent('#hubNote'), `The menus also hold ${hubOnly('prefix').length + hubOnly('root').length + hubOnly('suffix').length} parts from your word lists (Prefixes and suffixes, Word roots, grade 7), after the built-in parts.`, 'the note counts the parts it added and names the lists');
    await pick(page, 'semi', 'duct', '');
    eq(await page.textContent('#builtOut .cc-flag'), 'Not checked against a dictionary', 'a hub part builds an unchecked pick');
    const semi = AFFIXES.words.find(w => w.term === 'semi-'), duct = ROOTS7.words.find(w => w.term === 'duct');
    eq(await page.textContent('#builtOut .cc-formula'), `The parts:semi- (${semi.definition}) + duct (${duct.definition})`, 'with each hub part’s meaning from its word list');
    eq(await page.evaluate(() => localStorage.getItem('gvb-word-lists')), before, 'the page never writes the word lists');
    await page.close();
    const p2 = await open();
    await seedHub(p2, [ARGUMENT]);
    await p2.click('#tab-build');
    eq(await p2.$$eval('optgroup', ns => ns.length), 0, 'a word list of nouns adds no part');
    ok((await p2.textContent('#hubNote')).startsWith('No word list'), 'and the note says the menus are built-in');
    await p2.close();
  }

  // ---- legibility and layout: every row, every checked word, three screens, page and fullscreen ----
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await seedHub(page, [AFFIXES, ROOTS7]);
    await page.selectOption('#gradeSelect', 'all');   // every row, both bands included
    const at = `${w}x${h}`;
    const minFont = sel => page.$$eval(sel, ns => Math.min(...ns.map(n => parseFloat(getComputedStyle(n).fontSize))));
    for (const fs_ of [false, true]) {
      const where = `${at}${fs_ ? ' fullscreen' : ''}`;
      await page.click('#tab-clue');
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); ok(await page.$eval('#stage', n => n.classList.contains('is-fullscreen')), `${where}: F puts the stage on the projector`); }
      let bad = [], small = Infinity, notFit = [], bigMin = Infinity, lowMin = Infinity;
      let preBad = [], preSmall = Infinity, preNotFit = [], preLow = Infinity, preFs = Infinity;
      for (let i = 0; i < ALLMIX.length; i++) {
        /* AI-315: the question before Reveal, too (it used to fill only the top 40% of a 1280x720 screen) */
        if (fs_) {
          const m = await page.evaluate(() => ({ fs: parseFloat(getComputedStyle(document.querySelector('#view .cc-big')).fontSize), bottom: Math.max(...[...document.querySelectorAll('#view *')].map(e => e.getBoundingClientRect().bottom)), answer: !!document.querySelector('#view .cc-answer') }));
          if (m.answer) preBad.push(ALLMIX[i].id + ': the answer shows before Reveal');
          preFs = Math.min(preFs, m.fs); preLow = Math.min(preLow, m.bottom);
          preSmall = Math.min(preSmall, await minFont('#view .cc-big, #view .cc-big *'));
          const b = await layout(page, '#view', '#stage', '.cc-choices li');
          if (b.length) preBad.push(ALLMIX[i].id + ': ' + b[0]);
          if (!(await page.$eval('#stage', n => n.scrollHeight <= n.clientHeight + 1))) preNotFit.push(ALLMIX[i].id);
        }
        await page.keyboard.press('r');
        if (fs_) {
          const m = await page.evaluate(() => ({ fs: parseFloat(getComputedStyle(document.querySelector('#view .cc-big')).fontSize), bottom: Math.max(...[...document.querySelectorAll('#view *')].map(e => e.getBoundingClientRect().bottom)) }));
          bigMin = Math.min(bigMin, m.fs); lowMin = Math.min(lowMin, m.bottom);
        }
        small = Math.min(small, await minFont('#view .cc-big, #view .cc-big *'));
        const b = await layout(page, '#view', '#stage', '.cc-choices li');
        if (b.length) bad.push(ALLMIX[i].id + ': ' + b[0]);
        if (fs_ && !(await page.$eval('#stage', n => n.scrollHeight <= n.clientHeight + 1))) notFit.push(ALLMIX[i].id);
        await page.keyboard.press('ArrowRight');
      }
      if (w === 1280) ok(small >= 24, `${where}: every line of every revealed row is 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: all 60 rows revealed: every text line inside the stage, none overlap, no chips overlap`);
      if (fs_) {
        ok(bigMin >= (h >= 1000 ? 44 : 30), `${where}: the stage text is scaled up to the screen, never under ${h >= 1000 ? 44 : 30}px (smallest ${bigMin.toFixed(1)}px)`);
        ok(lowMin >= h * 0.7, `${where}: every revealed row reaches 70% of the screen height, none leaves its lower half empty (shortest ends at ${Math.round(lowMin)} of ${h})`);
      }
      if (fs_) {
        ok(preSmall >= 24, `${where}: before Reveal every line of every row is 24px or more (${preSmall}px)`);
        eq(preBad.slice(0, 3), [], `${where}: all 60 rows before Reveal: every text line inside the stage, none overlap, no chips overlap`);
        eq(preNotFit, [], `${where}: every row before Reveal fits the screen without scrolling`);
        ok(preLow >= h * 0.6, `${where}: every row before Reveal reaches 60% of the screen height (shortest ends at ${Math.round(preLow)} of ${h})`);
        ok(preFs >= bigMin, `${where}: before Reveal the text is no smaller than after (${preFs.toFixed(1)} vs ${bigMin.toFixed(1)}px)`);
      }
      if (fs_) { eq(notFit, [], `${where}: every revealed row fits the screen without scrolling`); await page.keyboard.press('f'); await settle(page, 200); }

      await page.click('#tab-build');
      if (fs_) { await page.keyboard.press('f'); await settle(page, 200); }
      bad = []; small = Infinity; notFit = [];
      const picks = C.COMBOS.map(x => [x.prefix, x.root, x.suffix, x.word]).concat([['semi', 'duct', 'ology', 'unchecked'], ['inter', 'struct', 'ation', 'unchecked 2']]);
      for (const [p, r, s, label] of picks) {
        await pick(page, p, r, s);
        small = Math.min(small, await minFont('#buildView .cc-built *, #buildView label, #buildView select, #buildView .cc-plus, #buildView .cc-hubnote'));
        const b = await layout(page, '#buildView', '#stage', '.cc-pickers .pick, .cc-flag');
        if (b.length) bad.push(label + ': ' + b[0]);
        if (fs_ && !(await page.$eval('#stage', n => n.scrollHeight <= n.clientHeight + 1))) notFit.push(label);
      }
      if (w === 1280) ok(small >= 24, `${where}: every line of the builder is 24px or more (${small}px)`);
      eq(bad.slice(0, 3), [], `${where}: all 60 checked words and two unchecked picks: every text line inside the stage, none overlap, no picker overlaps another`);
      if (fs_) { eq(notFit, [], `${where}: every built word fits the screen without scrolling`); await page.keyboard.press('f'); await settle(page, 200); }
    }
    await page.close();
  }

  // ---- 360px --------------------------------------------------------------------
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of ['clue', 'build', 'sheet', 'bank']) {
      await page.click('#tab-' + t);
      if (t === 'clue') await page.click('#revealBtn');
      if (t === 'build') await pick(page, 'trans', 'port', 'ation');
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `360px, ${t}: no sideways scroll`);
    }
    await page.close();
  }

  // ---- worksheet and printing ---------------------------------------------------
  {
    const page = await open();
    const pdf = async () => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    const ids = sel => page.$$eval(sel, ns => ns.map(n => n.dataset.id));
    await page.click('#tab-sheet');
    eq(await ids('#sheetList li'), MIXED.slice(0, 6).map(r => r.id), 'the default worksheet: the first six in mixed order');
    await page.click('#printBtn');
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'a worksheet page and a key page');
    eq(await texts(page, '#printArea .cc-typelist span'), NAMES, 'the worksheet lists the five types');
    eq(await ids('#printArea .cc-items > li'), MIXED.slice(0, 6).map(r => r.id), 'the worksheet carries the six');
    eq(await texts(page, '#printArea .cc-p-sentence'), MIXED.slice(0, 6).map(r => r.sentence), 'as written');
    eq(await texts(page, '#printArea .cc-p-sentence b'), MIXED.slice(0, 6).map(r => slice(r, C.targetRange(r))), 'with each target in bold');
    ok(!(await page.$('#printArea .cc-items .cc-clue')) && !(await page.$eval('#printArea .cc-sheet-items', (n, rs) => rs.some(r => n.textContent.includes(r.meaning)), MIXED.slice(0, 6))), 'no clue and no meaning on the worksheet');
    eq(await ids('#printArea .cc-key > li'), MIXED.slice(0, 6).map(r => r.id), 'and the key the same six in the same order');
    eq(await texts(page, '#printArea .cc-key > li'), MIXED.slice(0, 6).map(r => `${slice(r, C.targetRange(r)).toLowerCase()}: ${r.meaning}. ${T(r.clueType).name} clue: “${r.clue}” ${r.why}`), 'each key line is the word, meaning, type, clue words and why');
    eq(await pdf(), 2, 'six rows and their key are two PDF pages');
    await page.fill('#sheetCount', '8'); await page.click('#printBtn');
    eq((await ids('#printArea .cc-items > li')).length, 8, 'eight when asked');
    // all 40 on paper: one sheet per type (eight each)
    const bad = [];
    for (const t of C.TYPES) {
      await page.selectOption('#typeSelect', t.key);
      await page.click('#printBtn');
      eq((await ids('#printArea .cc-key > li')), MID.filter(r => r.clueType === t.key).map(r => r.id), `${t.key}: the sheet and key hold its eight rows`);
      await page.emulateMedia({ media: 'print' });
      eq(await page.$$eval('#printArea *', ns => ns.filter(n => ['hidden', 'clip'].includes(getComputedStyle(n).overflowY)).length), 0, `${t.key}: nothing on the sheet clips`);
      for (const i of [1, 2]) { const b = await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`, i === 1 ? '.cc-typelist span' : null); if (b.length) bad.push(`${t.key} page ${i}: ${b[0]}`); }
      await page.emulateMedia({ media: null });
    }
    // and the bands: under All grades 6–12, each type's twelve rows on one sheet
    await page.selectOption('#gradeSelect', 'all');
    await page.fill('#sheetCount', '12');
    for (const t of C.TYPES) {
      await page.selectOption('#typeSelect', t.key);
      await page.click('#printBtn');
      eq((await ids('#printArea .cc-key > li')), ROWS.filter(r => r.clueType === t.key).map(r => r.id), `${t.key}, all grades: the sheet and key hold its twelve rows`);
      await page.emulateMedia({ media: 'print' });
      for (const i of [1, 2]) { const b = await layout(page, `#printArea > .pk-page:nth-child(${i})`, `#printArea > .pk-page:nth-child(${i})`, i === 1 ? '.cc-typelist span' : null); if (b.length) bad.push(`${t.key} (all grades) page ${i}: ${b[0]}`); }
      await page.emulateMedia({ media: null });
    }
    await page.selectOption('#gradeSelect', '');
    eq(bad.slice(0, 3), [], 'on paper, for all 60 rows, every text line of the worksheet and the key lies inside its page and none overlap');
    await page.selectOption('#typeSelect', '');
    await page.fill('#sheetCount', '20');
    await page.check('#sheetMix');
    await page.click('#printBtn');
    const w20 = await ids('#printArea .cc-items > li');
    eq(w20.length, 20, 'twenty, mixed');
    eq(await ids('#printArea .cc-key > li'), w20, 'the mixed worksheet and its key line up');
    ok((await pdf()) >= 3, 'twenty run on, with the key after');
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#printBtn');
    ok((await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '))).includes('size: A4 portrait'), 'A4 is the page setPage() wrote');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await page.$$eval('#printArea > .pk-page', ns => ns.length), 2, 'Ctrl+P builds the worksheet and key');
    const before = await page.evaluate(() => window.__printCalls);
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), before, 'Preview opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    const s = await getLS(page, 'ccp_settings_v1');
    eq([s.tab, s.sheetCount, s.sheetMix, s.paper], ['sheet', '20', true, 'a4'], 'the sheet settings are stored');
    await page.close();
  }

  // ---- axe ----------------------------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark });
    const tag = dark ? 'dark' : 'light';
    const scan = async label => { const v = await a11yScan(page); eq(v.map(x => x.id), [], `axe, ${tag}, ${label}`); };
    await scan('clue');
    await page.click('#revealBtn'); await scan('clue revealed');
    await page.click('#stageBtn'); await settle(page, 200); await scan('fullscreen'); await page.click('#stageBtn'); await settle(page, 200);
    await page.click('#tab-build'); await scan('builder');
    await pick(page, 'un', 'happy', 'ness'); await scan('builder, a checked word');
    await pick(page, 'un', 'kind', 'able'); await scan('builder, unchecked');
    await page.click('#tab-sheet'); await scan('worksheet');
    await page.click('#tab-bank'); await scan('bank');
    await page.close();
  }
  // ---- AI-299: 360 px (DejaVu in CI): no sideways scroll on any tab
  {
    const page = await open({ width: 360, height: 740 });
    for (const t of ['clue', 'build', 'sheet', 'bank']) {
      await page.click('#tab-' + t);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `360 px: the ${t} tab does not scroll sideways`);
    }
    await page.click('#tab-clue');
    for (const g of ['9', '11']) {
      await page.selectOption('#gradeSelect', g);
      const wide = [];
      for (let i = 0; i < 10; i++) {
        for (const rev of [false, true]) {
          if (rev) await page.keyboard.press('r');
          const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
          if (w[0] > w[1]) wide.push(`${await shownId(page)}${rev ? ' revealed' : ''}: ${w[0]} > ${w[1]}`);
        }
        await page.click('#nextBtn');
      }
      eq(wide.slice(0, 3), [], `360 px: ${BAND[g]}, every row before and after Reveal, no sideways scroll`);
    }
    await page.close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-clues: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
