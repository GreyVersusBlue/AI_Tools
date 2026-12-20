// smoke-gender.mjs — 040's "Gender on cards" setting (wishlist WG15 part a, AI-440).
//
//   node Tools/vocab-flashcard-generator/test/smoke-gender.mjs        (port 10590)
//
// Off, Article and Colour on the Spanish classroom-objects deck added from the Starter word lists:
//   - Off is the default: no stripe, no letter, and the preview and the printed sheet are the same
//     HTML as a deck that has never heard of the setting; the stored record has no genderMode key
//   - Article puts el / la in front of each word (el agua and el aula say "(f)"), on the double-sided
//     front and the fold-over card; a word with no gender (in a deck with no Gender column) is left as it is
//   - Colour adds a stripe along the top and the letter m or f under the word (never colour alone); the
//     stripe keeps its colour on paper (print-color-adjust: exact)
//   - the choice is saved with the deck, is read back on reload, and going back to Off gives the first HTML again
//   - measured, not guessed: at 1280x720, 1920x1080 and 1024x768 every text on every card of the first
//     page, in the preview and in print media, is inside its card and overlaps no other text; at 360 px
//     wide the page does not scroll sideways. Run a second time under DejaVu only
//     (FONTCONFIG_FILE=<a fontconfig naming only DejaVu>), as GitHub CI renders.
// Screenshots go to AI_TOOLS_SHOTS (default: not taken). print() is stubbed; nothing was sent to a printer.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10590;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/040-vocab-flashcard-generator.html';
const SHOTS = process.env.AI_TOOLS_SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Vocabulary Flashcards — Gender on cards' + (process.env.FONTCONFIG_FILE ? ' (fonts: ' + process.env.FONTCONFIG_FILE + ')' : ''));
const errors = [];

async function openPage(size) {
  const page = await prepPage(browser, BASE, size);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  page.on('dialog', (d) => d.accept());
  return page;
}
const addPack = async (page, id) => {
  await page.selectOption('#starterPack', id);
  await page.click('#starterPreviewBtn'); await settle(page, 150);
  await page.click('#hubConfirmBtn'); await settle(page, 300);
};
const openList = async (page, name) => {
  await page.evaluate((n) => {
    const b = [...document.querySelectorAll('#hubList li')].find((li) => li.querySelector('.hub-name').textContent.startsWith(n + ' ('));
    b.querySelector('button').click();
  }, name);
  await settle(page, 400);
};
const setGender = async (page, v) => { await page.selectOption('#genderMode', v); await settle(page, 250); };
const terms = (page, sel = '.flash-card:not(.blank) .term') => page.$$eval('#previewArea ' + sel, (e) => e.map((x) => x.textContent));
const previewHtml = (page) => page.$eval('#previewArea', (e) => e.innerHTML);

const shot = async (pg, file) => { await pg.evaluate(() => document.getElementById('previewArea').scrollIntoView({ block: 'start' })); await settle(pg, 150); await pg.screenshot({ path: file }); };

const GEOM = () => {
  window.__geom = {
    box(el) {
      const r = document.createRange(); let b = null;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.nodeValue.trim()) continue;
        r.selectNodeContents(n);
        for (const q of r.getClientRects()) { if (!q.width && !q.height) continue; b = b ? { l: Math.min(b.l, q.left), t: Math.min(b.t, q.top), r: Math.max(b.r, q.right), b: Math.max(b.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; }
      }
      return b;
    },
    /* every card under `root`: its texts are inside its box and no two overlap */
    cards(root, sel) {
      const out = []; let n = 0;
      for (const card of root.querySelectorAll(sel)) {
        if (card.classList.contains('blank')) continue;
        n++;
        const cr = card.getBoundingClientRect();
        const leaves = [...card.querySelectorAll('*')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim()));
        const boxes = [];
        for (const e of leaves) {
          const b = this.box(e); if (!b) continue;
          const nm = e.className + ' "' + e.textContent.trim().slice(0, 20) + '"';
          if (b.l < cr.left - 0.5 || b.t < cr.top - 0.5 || b.r > cr.right + 0.5 || b.b > cr.bottom + 0.5) out.push(nm + ' leaves its card');
          boxes.push([nm, b]);
        }
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i][1], b = boxes[j][1];
          if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) out.push(boxes[i][0] + ' overlaps ' + boxes[j][0]);
        }
      }
      return { n, out };
    }
  };
};

/* ---- the behaviour, at one size ---- */
let page = await openPage({ width: 1280, height: 720 });
await page.evaluate(GEOM);
await addPack(page, 'es-classroom');
await openList(page, 'Spanish: Classroom objects');
eq(await page.evaluate(() => WordList.getLang('Spanish: Classroom objects')), 'es', 'the list made from the pack has lang es');
eq(await page.inputValue('#genderMode'), 'off', 'Gender on cards is Off by default');
eq(await page.$$eval('#genderMode option', (o) => o.map((x) => x.value)), ['off', 'article', 'colour'], 'Off, Article and Colour');
const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem('gvb-vocab-flashcards:data:Spanish: Classroom objects')));
ok(!('genderMode' in await rec()), 'Off: the stored record has no genderMode key');
const offHtml = await previewHtml(page);
ok(!/gstripe|gletter|gcol/.test(offHtml), 'Off: no stripe, letter or colour class on any card');
const first = (await terms(page)).slice(0, 8);
eq(first, ['libro', 'cuaderno', 'lápiz', 'bolígrafo', 'borrador', 'regla', 'mochila', 'escritorio'], 'Off: the bare words');
if (SHOTS) await shot(page, SHOTS + '/gender-off-1280x720.png');

await setGender(page, 'article');
eq((await terms(page)).slice(0, 8), ['el libro', 'el cuaderno', 'el lápiz', 'el bolígrafo', 'el borrador', 'la regla', 'la mochila', 'el escritorio'], 'Article: el and la in front');
ok(!/gstripe|gletter/.test(await previewHtml(page)), 'Article: no stripe');
eq((await rec()).genderMode, 'article', 'Article is saved with the deck');
// the page with the aula card: page 1 holds 8 cards; the aula is word 29 (page 4)
await page.evaluate(() => { [...document.querySelectorAll('#sheetView button')].find((b) => b.textContent === 'Page 4').click(); });
await settle(page, 200);
ok((await terms(page)).includes('el aula (f)'), 'Article: aula is "el aula (f)"');
await page.evaluate(() => { [...document.querySelectorAll('#sheetView button')][0].click(); });
await settle(page, 200);
if (SHOTS) await shot(page, SHOTS + '/gender-article-1280x720.png');

await setGender(page, 'colour');
const stripes = await page.$$eval('#previewArea .flash-card .gstripe', (e) => e.length);
eq(stripes, 8, 'Colour: a stripe on each of the 8 cards of page 1');
eq(await page.$$eval('#previewArea .flash-card:not(.blank)', (c) => c.map((x) => (x.querySelector('.gletter') || {}).textContent + ':' + x.classList.contains('gcol-' + (x.querySelector('.gletter') || {}).textContent))), ['m:true', 'm:true', 'm:true', 'm:true', 'm:true', 'f:true', 'f:true', 'm:true'], 'Colour: the letter on each card (m, m, m, m, m, f, f, m) and the matching colour class');
eq((await terms(page)).slice(0, 3), ['libro', 'cuaderno', 'lápiz'], 'Colour: the words stay bare');
const colours = await page.$$eval('#previewArea .flash-card .gstripe', (e) => e.map((x) => getComputedStyle(x).backgroundColor));
ok(colours.every((c) => c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent'), 'Colour: every stripe has a colour');
ok(new Set(colours).size === 2, 'Colour: masculine and feminine differ (two colours on page 1)');
eq(await page.$eval('#previewArea .gstripe', (e) => getComputedStyle(e).printColorAdjust || getComputedStyle(e).webkitPrintColorAdjust), 'exact', 'the stripe keeps its colour on paper');
eq((await rec()).genderMode, 'colour', 'Colour is saved with the deck');
if (SHOTS) await shot(page, SHOTS + '/gender-colour-1280x720.png');

/* fold-over */
await page.selectOption('#flashLayout', 'fold'); await settle(page, 250);
eq(await page.$$eval('#previewArea .fold-card .gstripe', (e) => e.length), 8, 'fold-over Colour: a stripe on each card');
eq(await page.$$eval('#previewArea .fold-card .gletter', (e) => e.map((x) => x.textContent).slice(0, 3)), ['m', 'm', 'm'], 'and the letter in the term half');
await setGender(page, 'article');
eq((await terms(page, '.fold-card .term')).slice(0, 2), ['el libro', 'el cuaderno'], 'fold-over Article: el in front');
await page.selectOption('#flashLayout', 'duplex'); await settle(page, 250);

/* reload keeps it */
await setGender(page, 'colour');
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 400);
eq(await page.inputValue('#genderMode'), 'colour', 'a reload brings Colour back');
eq(await page.$$eval('#previewArea .gstripe', (e) => e.length), 8, 'and the stripes');

/* back to Off: the first HTML again, byte for byte */
await setGender(page, 'off');
eq(await previewHtml(page), offHtml, 'Off again: the preview is byte-identical to the first Off preview');
ok(!('genderMode' in await rec()), 'Off again: the genderMode key is gone from the record');

/* the printed sheet, Off */
await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
const printOff = await page.$eval('#printArea', (e) => e.innerHTML);
ok(printOff.length > 1000 && !/gstripe|gletter|gcol/.test(printOff), 'the printed sheet, Off: no marks');
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

/* an old deck that predates the setting reads as Off */
await page.evaluate(() => {
  const k = 'gvb-vocab-flashcards:data:Old deck';
  localStorage.setItem(k, JSON.stringify({ name: 'Old deck', words: 'casa: house\nmesa: table', mode: 'flashcards', flashCols: 2, flashRows: 4, cardSizePreset: 'grid', flashLayout: 'duplex', wallPerPage: 2, wallShowDef: true, sortOrder: 'none', shuffle: false, showGuides: true, bingoCount: 4, bingoField: 'term' }));
  localStorage.setItem('gvb-vocab-flashcards:list', JSON.stringify(JSON.parse(localStorage.getItem('gvb-vocab-flashcards:list')).concat('Old deck')));
  localStorage.setItem('gvb-vocab-flashcards:current', 'Old deck');
});
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 400);
eq(await page.inputValue('#genderMode'), 'off', 'a deck saved before the setting opens on Off');
eq(await terms(page), ['casa', 'mesa'], 'and prints its words as they were');
/* a deck with no Gender column and no lang: Article leaves the words alone */
await setGender(page, 'article');
eq(await terms(page), ['casa', 'mesa'], 'a deck whose words have no gender: Article leaves them as they are');
await setGender(page, 'colour');
eq(await page.$$eval('#previewArea .gstripe, #previewArea .gletter', (e) => e.length), 0, 'and Colour adds nothing');
await setGender(page, 'off');
await page.close();

/* ---- layout, measured, at three sizes and in print media; 360 px ---- */
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];
for (const [w, h] of SIZES) {
  for (const gm of ['article', 'colour']) {
    for (const fold of [false, true]) {
      const p = await openPage({ width: w, height: h });
      await p.evaluate(GEOM);
      await addPack(p, 'es-classroom');
      await openList(p, 'Spanish: Classroom objects');
      if (fold) await p.selectOption('#flashLayout', 'fold');
      await setGender(p, gm);
      const sel = fold ? '.fold-card' : '.flash-card';
      const res = await p.evaluate((s) => window.__geom.cards(document.getElementById('previewArea'), s), sel);
      ok(res.n === 8 && res.out.length === 0, `${w}x${h} ${gm}${fold ? ' fold' : ''}: the 8 cards of page 1 keep every text inside, none overlapping ${res.out.slice(0, 3).join('; ')}`);
      // print media, every page of the sheet
      await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      await p.emulateMedia({ media: 'print' }); await settle(p, 200);
      const pr = await p.evaluate((s) => window.__geom.cards(document.getElementById('printArea'), s), sel);
      ok(pr.n >= 30 && pr.out.length === 0, `${w}x${h} ${gm}${fold ? ' fold' : ''}: in print media all ${pr.n} cards keep every text inside ${pr.out.slice(0, 3).join('; ')}`);
      await p.emulateMedia({ media: 'screen' });
      await p.close();
    }
  }
}
/* ---- the French and German decks (WG15 part c): Article and Colour on the page, text inside its card, 360 px ---- */
const WORLD = [
  ['fr-classroom', 'French: Classroom objects', 'fr', ['le livre', 'le cahier', 'le crayon', 'le stylo', 'la gomme', 'la règle', 'le sac à dos', 'le bureau'], 'mmmmffmm'],
  ['de-classroom', 'German: Classroom objects', 'de', ['das Buch', 'das Heft', 'der Bleistift', 'der Kugelschreiber', 'der Radiergummi', 'das Lineal', 'der Rucksack', 'der Schreibtisch'], 'nnmmmnmm'],
  ['fr-food', 'French: Food', 'fr', ["l'eau (f)", 'le lait', 'le jus', 'le pain', 'le fromage', "l'œuf (m)", 'la viande', 'le poulet'], 'fmmmmmfm'],
  ['de-school-subjects', 'German: School subjects', 'de', ['die Mathematik', 'die Physik', 'die Geschichte', 'die Erdkunde', 'das Englisch', 'das Deutsch', 'die Kunst', 'die Musik'], 'ffffnnff']
];
for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
  const wp = await openPage(size);
  await wp.evaluate(GEOM);
  for (const [id, name, lang, art, letters] of WORLD) {
    await addPack(wp, id); await openList(wp, name);
    eq(await wp.evaluate((n) => WordList.getLang(n), name), lang, `${id}: the list has lang ${lang}`);
    await setGender(wp, 'article');
    eq((await terms(wp)).slice(0, 8), art, `${id} at ${size.width}: Article puts the right article in front`);
    let g = await wp.evaluate(() => window.__geom.cards(document.getElementById('previewArea'), '.flash-card'));
    eq(g.out, [], `${id} at ${size.width}, Article: every text is inside its card, none overlaps (${g.n} cards)`);
    await setGender(wp, 'colour');
    eq(await wp.$$eval('#previewArea .flash-card:not(.blank) .gletter', (e) => e.map((x) => x.textContent).join('')), letters, `${id} at ${size.width}: Colour shows the letter of each card`);
    g = await wp.evaluate(() => window.__geom.cards(document.getElementById('previewArea'), '.flash-card'));
    eq(g.out, [], `${id} at ${size.width}, Colour: every text is inside its card, none overlaps`);
    await setGender(wp, 'off');
  }
  await wp.close();
}
page = await openPage({ width: 360, height: 740 });
for (const [id, name] of WORLD) {
  await addPack(page, id); await openList(page, name);
  for (const gm of ['off', 'article', 'colour']) {
    await setGender(page, gm);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${id}, Gender ${gm}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
}
await page.close();
// the longest article form on the grid page: the widest terms of the deck
page = await openPage({ width: 360, height: 740 });
await addPack(page, 'es-school-subjects');
await openList(page, 'Spanish: School subjects');
for (const gm of ['off', 'article', 'colour']) {
  await setGender(page, gm);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px wide, Gender ${gm}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
}
await setGender(page, 'article');
await page.evaluate(GEOM);
await page.close();

if (SHOTS) {
  const sp = await openPage({ width: 1920, height: 1080 });
  await sp.evaluate(GEOM);
  await addPack(sp, 'es-classroom'); await openList(sp, 'Spanish: Classroom objects');
  await shot(sp, SHOTS + '/gender-off-1920x1080.png');
  await setGender(sp, 'article'); await shot(sp, SHOTS + '/gender-article-1920x1080.png');
  await setGender(sp, 'colour'); await shot(sp, SHOTS + '/gender-colour-1920x1080.png');
  await sp.selectOption('#flashLayout', 'fold'); await settle(sp, 250);
  await shot(sp, SHOTS + '/gender-colour-fold-1920x1080.png');
  await sp.close();
  for (const [size, tag] of [[{ width: 1920, height: 1080 }, '1920x1080'], [{ width: 1280, height: 720 }, '1280x720']]) {
    const wp = await openPage(size);
    await addPack(wp, 'fr-food'); await openList(wp, 'French: Food');
    await setGender(wp, 'article'); await shot(wp, SHOTS + '/french-food-article-' + tag + '.png');
    await addPack(wp, 'de-classroom'); await openList(wp, 'German: Classroom objects');
    await setGender(wp, 'colour'); await shot(wp, SHOTS + '/german-classroom-colour-' + tag + '.png');
    await wp.selectOption('#starterPack', 'de-school-subjects'); await settle(wp, 150);
    await wp.evaluate(() => document.getElementById('starterCard').scrollIntoView({ block: 'start' })); await settle(wp, 150);
    await wp.screenshot({ path: SHOTS + '/starter-menu-german-' + tag + '.png' });
    await wp.close();
  }
}

ok(errors.length === 0, 'no page errors ' + errors.slice(0, 2).join('; '));
await browser.close();
server.close();
console.log(`${failed ? failed + ' FAILED, ' : ''}${passed} passed`);
if (failed) { console.log(fails.map((f) => '  - ' + f).join('\n')); process.exit(1); }
