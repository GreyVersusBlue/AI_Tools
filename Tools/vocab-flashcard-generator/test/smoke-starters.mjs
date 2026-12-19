// smoke-starters.mjs — 040's Starter word lists card (improvement list E03: part 1, AI-204; part 2's
// roots and Tier-2 packs, AI-214; part 3's literary terms and commonly confused words, AI-383;
// part 4's high-school Tier-2 packs and roots, AI-385).
//
//   node Tools/vocab-flashcard-generator/test/smoke-starters.mjs        (port 9111)
//
// The card lists every pack in vfg-starters.js with its count and grade; "Preview this pack" shows
// the Word Lists card's own review with the right count and stores nothing (gvb-word-lists, and
// every other key, unchanged by a preview and by Cancel); Add makes an ordinary list whose words
// carry the pack's tags and fresh ids; a second preview of the same pack says it joins the list
// with 0 new, and a second Add duplicates nothing. The added list's flashcards, Frayer pages and
// Fill in the blank render (the affix pack's cards are listed as left out, as the file says).
//
// Layout, measured, never guessed from character counts: at 1280x720, 1920x1080 and 1024x768,
// every text on the starter card and the review stays inside its card and no two overlap; the
// select's chosen text fits the select (canvas measureText in the select's own font); on the
// projector (Class review on stage) every word of every pack, with its definition showing, has
// its text inside the card, the card inside the screen, and no two texts overlapping; and on the
// printed flashcards (print media) every card's text is inside the card. At 360 px wide the page
// never scrolls sideways, with any pack chosen and its review open. Run it a second time
// under DejaVu only (FONTCONFIG_FILE=<a fontconfig naming only DejaVu>), as GitHub CI renders.
// Nothing here has been printed on paper.
//
// Exits 1 on any failure.

/* global VfgStarters, VocabStore -- 040's own page globals, read inside page.evaluate() */
/* global __geom -- this suite's measuring helpers, put on the page by GEOM() */

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9111;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/040-vocab-flashcard-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Vocabulary Flashcards — Starter word lists' + (process.env.FONTCONFIG_FILE ? ' (fonts: ' + process.env.FONTCONFIG_FILE + ')' : ''));

const errors = [];
async function openPage(size) {
  const page = await prepPage(browser, BASE, size);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  page.on('dialog', (d) => d.accept());
  return page;
}
const storage = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
const wordLists = (page) => page.evaluate(() => localStorage.getItem('gvb-word-lists'));
const reviewLines = (page) => page.$$eval('#hubReviewList li', (l) => l.map((x) => x.textContent));
const mode = async (page, m) => { await page.click(`.mode-tab[data-mode="${m}"]`); await settle(page, 200); };
async function preview(page, id) {
  await page.selectOption('#starterPack', id);
  await page.click('#starterPreviewBtn');
  await settle(page, 150);
}
async function openList(page, name) {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('#hubList li')].find((li) => li.querySelector('.hub-name').textContent.startsWith(n + ' ('));
    b.querySelector('button').click();
  }, name);
  await settle(page, 400);
}

/* Measuring helpers, run in the page. A "leaf" is an element with text and no element children;
   its box is the union of its text's client rects (what is actually drawn, not the element box). */
const GEOM = () => {
  window.__geom = {
    textBox(el) {
      const r = document.createRange();
      let box = null;
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.nodeValue.trim()) continue;
        r.selectNodeContents(n);
        for (const q of r.getClientRects()) {
          if (q.width === 0 && q.height === 0) continue;
          box = box ? { l: Math.min(box.l, q.left), t: Math.min(box.t, q.top), r: Math.max(box.r, q.right), b: Math.max(box.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom };
        }
      }
      return box;
    },
    leaves(container) {
      return [...container.querySelectorAll('*')].filter((e) => {
        if (['SCRIPT', 'STYLE', 'OPTION', 'SELECT', 'TEXTAREA'].includes(e.tagName)) return false;
        if (e.closest('[hidden]') || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') return false;
        return [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
      });
    },
    /* problems: texts outside `container`'s padding-free box (border box less borders), and overlaps */
    check(container, label) {
      const out = [];
      const cr = container.getBoundingClientRect(), cs = getComputedStyle(container);
      const inner = { l: cr.left + parseFloat(cs.borderLeftWidth) - 0.5, t: cr.top + parseFloat(cs.borderTopWidth) - 0.5,
        r: cr.right - parseFloat(cs.borderRightWidth) + 0.5, b: cr.bottom - parseFloat(cs.borderBottomWidth) + 0.5 };
      const boxes = [];
      for (const e of this.leaves(container)) {
        const b = this.textBox(e);
        if (!b) continue;
        const name = (e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '"';
        if (b.l < inner.l || b.t < inner.t || b.r > inner.r || b.b > inner.b) out.push(label + ': ' + name + ' leaves its box');
        boxes.push([name, b, e]);
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const [na, a, ea] = boxes[i], [nb, b, eb] = boxes[j];
        if (ea.contains(eb) || eb.contains(ea)) continue;
        const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (w > 1 && h > 1) out.push(label + ': ' + na + ' overlaps ' + nb);
      }
      return out;
    },
    /* the select's chosen text, measured in the select's own font, against its content width less the arrow */
    selectFits(sel) {
      const cs = getComputedStyle(sel);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = cs.font;
      const text = sel.options[sel.selectedIndex].textContent;
      const room = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16;
      return { text, width: Math.ceil(ctx.measureText(text).width), room: Math.floor(room) };
    }
  };
};

/* ── the card, the preview, Add ── */
let page = await openPage({ width: 1360, height: 980 });
const PACKS = await page.evaluate(() => VfgStarters.packs.map((p) => ({ id: p.id, name: p.name, n: p.words.length, grade: p.grade, note: p.note || '' })));
eq(PACKS.map((p) => [p.id, p.n]), [['argument', 30], ['informational', 30], ['affixes', 40],
  ['roots-6', 20], ['roots-7', 20], ['roots-8', 20], ['tier2-6', 40], ['tier2-7', 40], ['tier2-8', 40],
  ['literary-terms', 60], ['confusables', 40], ['tier2-9-10', 40], ['tier2-11-12', 40], ['roots-hs', 25],
  ['es-classroom', 30], ['es-greetings', 20], ['es-numbers', 31], ['es-calendar-weather', 29], ['es-family', 20], ['es-food', 30], ['es-school-subjects', 15],
  ['fr-classroom', 30], ['fr-greetings', 20], ['fr-numbers', 31], ['fr-calendar-weather', 29], ['fr-family', 20], ['fr-food', 30], ['fr-school-subjects', 15],
  ['de-classroom', 30], ['de-greetings', 20], ['de-numbers', 31], ['de-calendar-weather', 29], ['de-family', 20], ['de-food', 30], ['de-school-subjects', 15]],
  'the thirty-five packs (fourteen English: three from part 1, six from part 2, two from part 3, three from part 4; then the seven Spanish, seven French and seven German decks of WG15) and their counts');
ok(await page.isVisible('#starterCard'), 'the Starter word lists card shows');
ok(await page.evaluate(() => document.getElementById('hubCard').compareDocumentPosition(document.getElementById('starterCard')) & Node.DOCUMENT_POSITION_FOLLOWING), 'it sits below the Word Lists card');
eq(await page.$$eval('#starterPack option', (o) => o.map((x) => x.textContent)), PACKS.map((p) => `${p.name} (${p.n} words)`), 'the select names each pack with its count');
ok(/^Grades 6–8\. .{10,}/.test(await page.textContent('#starterDesc')), 'a one-line description shows, with the grade');
await page.selectOption('#starterPack', 'affixes'); await settle(page, 50);
ok(/25 common prefixes/.test(await page.textContent('#starterDesc')), 'the description follows the select');
await page.selectOption('#starterPack', 'roots-7'); await settle(page, 50);
ok(/^Grade 7\. 20 Greek and Latin roots/.test(await page.textContent('#starterDesc')), 'a pack for one grade says "Grade 7."');
await page.selectOption('#starterPack', 'literary-terms'); await settle(page, 50);
ok(/^Grades 6–12\. 60 terms/.test(await page.textContent('#starterDesc')), 'the literary terms say "Grades 6–12."');
await page.selectOption('#starterPack', 'tier2-9-10'); await settle(page, 50);
ok(/^Grades 9–10\. 40 Tier-2 words/.test(await page.textContent('#starterDesc')), 'the grade 9–10 academic words say "Grades 9–10."');
await page.selectOption('#starterPack', 'tier2-11-12'); await settle(page, 50);
ok(/^Grades 11–12\. 40 harder Tier-2 words/.test(await page.textContent('#starterDesc')), 'the grade 11–12 academic words say "Grades 11–12."');
await page.selectOption('#starterPack', 'roots-hs'); await settle(page, 50);
ok(/^Grades 9–12\. 25 Greek and Latin roots/.test(await page.textContent('#starterDesc')), 'the high-school roots say "Grades 9–12."');

const before = await storage(page);
const listsBefore = await wordLists(page);
for (const p of PACKS) {
  await preview(page, p.id);
  ok(await page.isVisible('#hubReview'), `${p.id}: the Word Lists review opens`);
  const lines = await reviewLines(page);
  eq(lines[0], `${p.name}: a new list of ${p.n} words`, `${p.id}: it says what Add would do, with the right count`);
  if (p.note) eq(lines[1], p.note, `${p.id}: the pack's note is in the review`);
  ok(/Nothing is stored until you press Add/.test(await page.textContent('#hubReviewText')), `${p.id}: and that nothing is stored yet`);
  eq(await wordLists(page), listsBefore, `${p.id}: gvb-word-lists is unchanged by a preview`);
  eq(await storage(page), before, `${p.id}: no key at all is changed by a preview`);
}
eq(await page.evaluate(() => document.activeElement.id), 'hubConfirmBtn', 'focus goes to the Add button');
await page.click('#hubCancelBtn'); await settle(page, 100);
eq(await storage(page), before, 'Cancel stores nothing');

// Add each pack
for (const p of PACKS) {
  await preview(page, p.id);
  await page.click('#hubConfirmBtn'); await settle(page, 300);
  const l = await page.evaluate((n) => WordList.get(n), p.name);
  ok(l && l.words.length === p.n, `${p.id}: Add makes the list "${p.name}" with ${p.n} words`);
  if (!l) continue;
  const src = await page.evaluate((id) => VfgStarters.get(id).words, p.id);
  eq(l.words.map((w) => [w.term, w.definition, w.example, w.partOfSpeech, w.tags]), src.map((w) => [w.term, w.definition, w.example, w.partOfSpeech, w.tags]), `${p.id}: every word as the pack has it, tags included`);
  ok(l.words.every((w) => typeof w.id === 'string' && w.id), `${p.id}: every word was given an id on import`);
  if (/^(es|fr|de)-/.test(p.id)) {
    eq(await page.evaluate((n) => WordList.getLang(n), p.name), p.id.slice(0, 2), `${p.id}: the list made by Add has lang ${p.id.slice(0, 2)}`);
    eq(l.words.map((w) => w.gender), src.map((w) => w.gender), `${p.id}: every word kept its gender`);
  } else eq(await page.evaluate((n) => WordList.getLang(n), p.name), '', `${p.id}: an English pack's list has no lang`);
  eq(new Set(l.words.map((w) => w.id)).size, p.n, `${p.id}: the ids are distinct`);
}
eq(await page.$$eval('#hubList .hub-name', (l) => l.map((x) => x.textContent).filter((t) => !/^New List/.test(t))), PACKS.map((p) => `${p.name} (${p.n} words)`), 'the Word Lists card lists the thirty-five new lists');
const litStored = JSON.parse(await wordLists(page)).data.lists.find((l) => l.name === 'Literary terms');
ok(litStored && litStored.words.some((w) => w.term === 'foreshadowing' && w.tags.includes('literary')), 'a literary term reached gvb-word-lists, tagged literary');
const confStored = JSON.parse(await wordLists(page)).data.lists.find((l) => l.name === 'Commonly confused words');
ok(confStored && confStored.words.some((w) => w.term === 'affect / effect' && w.partOfSpeech === ''), 'and a confusable card, with no part of speech');
const hsStored = JSON.parse(await wordLists(page)).data.lists;
ok(hsStored.find((l) => l.name === 'Academic words, 9–10')?.words.some((w) => w.term === 'hypothesis' && w.tags.join() === 'tier2,grade:9-10'), 'a grade 9–10 academic word reached gvb-word-lists, tagged tier2 and grade:9-10');
ok(hsStored.find((l) => l.name === 'Academic words, 11–12')?.words.some((w) => w.term === 'corroborate' && w.tags.join() === 'tier2,grade:11-12'), 'and a grade 11–12 one, tagged grade:11-12');
ok(hsStored.find((l) => l.name === 'Word roots, high school')?.words.some((w) => w.term === 'dox' && w.tags.join() === 'greek,grade:9-12'), 'and a high-school root, tagged greek and grade:9-12');
ok(await page.evaluate((names) => names.every((n) => VocabStore.listSets().includes(n)), PACKS.map((p) => p.name)), "each is a saved list of this page's too");

// a second preview and Add of the same pack
const added = await wordLists(page);
await preview(page, 'argument');
eq((await reviewLines(page))[0], 'Argument vocabulary: joins the list you have; 0 new, 0 filled in, none changed', 'a second preview says 0 new');
await page.click('#hubConfirmBtn'); await settle(page, 300);
eq(await page.evaluate(() => WordList.get('Argument vocabulary').words.length), 30, 'a second Add duplicates nothing');
eq(JSON.parse(await wordLists(page)).data.lists.map((l) => [l.name, l.words.map((w) => w.id)]), JSON.parse(added).data.lists.map((l) => [l.name, l.words.map((w) => w.id)]), 'and keeps every word and id as they were');

/* ── the added list in the other modes ── */
await openList(page, 'Informational text');
eq(await page.inputValue('#listName'), 'Informational text', 'Open puts the list in the editor');
const printCount = (sel) => page.evaluate((s) => { window.print = () => {}; document.getElementById('printBtn').click(); return document.querySelectorAll('#printArea ' + s).length; }, sel);
ok(await printCount('.flash-card .term') >= 30, 'the flashcards render, a front for each word');
ok(/table of contents/.test(await page.textContent('#printArea')), 'with a multi-word term on its card');
await mode(page, 'frayer');
eq(await printCount('.fr-center'), 30, 'the Frayer pages render, one per word');
await mode(page, 'cloze');
const clozeText = await page.evaluate(() => { window.print = () => {}; document.getElementById('printBtn').click(); return document.body.innerText; });
ok(/30 sentence\(s\) and an answer key\./.test(clozeText), 'Fill in the blank renders a sentence for each of the 30 words');
ok(!/Left out:/.test(clozeText), 'the informational list leaves nothing out of Fill in the blank');
await openList(page, 'Prefixes and suffixes');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 40, 'the affix list makes flashcards');
await mode(page, 'cloze');
ok(/Left out: un- \(example does not contain the word\);.*-al \(example does not contain the word\)\./.test(await page.evaluate(() => document.body.innerText)), 'Fill in the blank on the affix list names its cards as left out');
// part 2: a Tier-2 list is whole in every mode; a roots list makes cards and Frayer pages, and Fill in the blank says why it cannot
await openList(page, 'Academic words, grade 7');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 40, 'the grade 7 Tier-2 list makes flashcards');
await mode(page, 'frayer');
eq(await printCount('.fr-center'), 40, 'and a Frayer page per word');
await mode(page, 'cloze');
const clozeT2 = await page.evaluate(() => { window.print = () => {}; document.getElementById('printBtn').click(); return document.body.innerText; });
ok(/40 sentence\(s\) and an answer key\./.test(clozeT2) && !/Left out:/.test(clozeT2), 'and Fill in the blank uses all 40 of its words');
await openList(page, 'Word roots, grade 8');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 20, 'the grade 8 roots list makes flashcards');
ok(/\(from Greek\)/.test(await page.textContent('#printArea')), 'whose definitions name the language');
await mode(page, 'frayer');
eq(await printCount('.fr-center'), 20, 'and a Frayer page per root');
await mode(page, 'cloze');
ok(/Left out: phil \(example does not contain the word\);.*sequ \(example does not contain the word\)\./.test(await page.evaluate(() => document.body.innerText)), 'Fill in the blank on a roots list names its cards as left out');
// part 3: the literary terms are whole in every mode; the confusable cards make flashcards and are left out of Fill in the blank
await openList(page, 'Literary terms');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 60, 'the literary terms make flashcards');
ok(/iambic pentameter/.test(await page.textContent('#printArea')), 'with a multi-word term on its card');
await mode(page, 'frayer');
eq(await printCount('.fr-center'), 60, 'and a Frayer page per term');
await mode(page, 'cloze');
const clozeLit = await page.evaluate(() => { window.print = () => {}; document.getElementById('printBtn').click(); return document.body.innerText; });
ok(/60 sentence\(s\) and an answer key\./.test(clozeLit) && !/Left out:/.test(clozeLit), 'and Fill in the blank uses all 60 of them');
await openList(page, 'Commonly confused words');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 40, 'the confusable words make flashcards');
ok(/their \/ there \/ they're/.test(await page.textContent('#printArea')), 'a trio on one card');
await mode(page, 'cloze');
ok(/Left out: affect \/ effect \(example does not contain the word\);.*every day \(example does not contain the word\)\./.test(await page.evaluate(() => document.body.innerText)), 'Fill in the blank on the confusable list names its cards as left out');
// part 4: the high-school Tier-2 lists are whole in every mode; the high-school roots make cards and are left out of Fill in the blank
for (const [name, first] of [['Academic words, 9–10', 'assert'], ['Academic words, 11–12', 'corroborate']]) {
  await openList(page, name);
  await mode(page, 'flashcards');
  ok(await printCount('.flash-card .term') >= 40, `${name}: flashcards`);
  ok(new RegExp(first).test(await page.textContent('#printArea')), `${name}: with ${first} on a card`);
  await mode(page, 'frayer');
  eq(await printCount('.fr-center'), 40, `${name}: a Frayer page per word`);
  await mode(page, 'cloze');
  const t = await page.evaluate(() => { window.print = () => {}; document.getElementById('printBtn').click(); return document.body.innerText; });
  ok(/40 sentence\(s\) and an answer key\./.test(t) && !/Left out:/.test(t), `${name}: Fill in the blank uses all 40 of its words`);
}
await openList(page, 'Word roots, high school');
await mode(page, 'flashcards');
ok(await printCount('.flash-card .term') >= 25, 'the high-school roots make flashcards');
ok(/\(from Latin\)/.test(await page.textContent('#printArea')), 'whose definitions name the language');
await mode(page, 'frayer');
eq(await printCount('.fr-center'), 25, 'and a Frayer page per root');
await mode(page, 'cloze');
ok(/Left out: arch \(example does not contain the word\);.*viv \(example does not contain the word\)\./.test(await page.evaluate(() => document.body.innerText)), 'Fill in the blank on the high-school roots names all its cards as left out');
ok((await a11yScan(page, { include: '#starterCard' })).length === 0, 'the starter card has no serious axe violation');
const savedState = await page.context().storageState();
await page.close();

/* ── layout, measured, at three projector sizes ── */
const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }];
for (const size of SIZES) {
  const tag = `${size.width}x${size.height}`;
  const ctx = await browser.newContext({ viewport: size, storageState: savedState });
  const pg = await ctx.newPage();
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('dialog', (d) => d.accept());
  await pg.goto(URL_PAGE, { waitUntil: 'networkidle' }); await settle(pg, 300);
  await pg.evaluate(GEOM);

  // the starter card and the review in the Word Lists card, each pack chosen
  for (const p of PACKS) {
    await preview(pg, p.id);
    const probs = await pg.evaluate(() => [...__geom.check(document.getElementById('starterCard'), 'starter card'), ...__geom.check(document.getElementById('hubReview'), 'review')]);
    eq(probs, [], `${tag} ${p.id}: every text on the starter card and the review is inside its box, none overlapping`);
    const fit = await pg.evaluate(() => __geom.selectFits(document.getElementById('starterPack')));
    ok(fit.width <= fit.room, `${tag} ${p.id}: the select's text fits it ("${fit.text}": ${fit.width}px text, ${fit.room}px room)`);
  }
  await pg.click('#hubCancelBtn');

  // the projector: Class review on stage, every word of every pack with its definition showing
  for (const p of PACKS) {
    await openList(pg, p.name);
    await mode(pg, 'review');
    await pg.click('#reviewFsBtn'); await settle(pg, 400);
    ok(await pg.evaluate(() => document.getElementById('reviewStage').classList.contains('is-fullscreen')), `${tag} ${p.id}: the review is on stage`);
    const probs = [];
    for (let i = 0; i < p.n; i++) {
      await pg.click('#reviewShowBtn'); await settle(pg, 30);
      const r = await pg.evaluate(() => {
        const card = document.getElementById('reviewCard');
        const out = __geom.check(card, 'card ' + card.querySelector('.rv-term').textContent);
        const cr = card.getBoundingClientRect();
        if (cr.right > innerWidth + 0.5 || cr.bottom > innerHeight + 0.5 || cr.left < -0.5 || cr.top < -0.5) out.push('card ' + card.querySelector('.rv-term').textContent + ' runs off the screen (' + Math.round(cr.right) + 'x' + Math.round(cr.bottom) + ')');
        return out;
      });
      probs.push(...r);
      await pg.click('#reviewGotBtn'); await settle(pg, 30);
    }
    eq(probs, [], `${tag} ${p.id}: on the projector every card's text is inside the card, the card on the screen, nothing overlapping`);
    await pg.keyboard.press('Escape'); await settle(pg, 300);
    if (await pg.evaluate(() => document.getElementById('reviewStage').classList.contains('is-fullscreen'))) { await pg.click('#reviewFsBtn'); await settle(pg, 300); }
    await mode(pg, 'flashcards');

    // the printed flashcards
    await pg.evaluate(() => { window.print = () => {}; document.getElementById('printBtn').click(); });
    await pg.emulateMedia({ media: 'print' }); await settle(pg, 200);
    const pp = await pg.evaluate(() => [...document.querySelectorAll('#printArea .flash-card')].flatMap((c, i) => __geom.check(c, 'printed card ' + i)));
    const nCards = await pg.evaluate(() => document.querySelectorAll('#printArea .flash-card').length);
    ok(nCards >= p.n, `${tag} ${p.id}: the print sheet has the cards (${nCards})`);
    eq(pp, [], `${tag} ${p.id}: on the printed flashcards every text is inside its card, none overlapping`);
    await pg.emulateMedia({ media: 'screen' }); await settle(pg, 100);
  }
  await ctx.close();
}

/* ── 360 px: no sideways scroll, any pack chosen, its review open ── */
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, storageState: savedState });
  const pg = await ctx.newPage();
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  pg.on('pageerror', (e) => errors.push(e.message));
  await pg.goto(URL_PAGE, { waitUntil: 'networkidle' }); await settle(pg, 300);
  const wide = [];
  for (const p of PACKS) {
    await preview(pg, p.id);
    const m = await pg.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    if (m.s > m.c) wide.push(`${p.id}: ${m.s} > ${m.c}`);
  }
  eq(wide, [], '360 px: the page never scrolls sideways, whichever pack is previewed');
  await ctx.close();
}

eq(errors, [], 'no page errors');

await browser.close();
server.close();
console.log(failed ? `\n${failed} FAILED, ${passed} passed` : `\nAll ${passed} checks passed`);
if (failed) { console.log(fails.map((f) => '  - ' + f).join('\n')); process.exit(1); }
