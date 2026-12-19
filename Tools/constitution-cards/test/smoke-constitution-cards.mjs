// smoke-constitution-cards.mjs — the page of 118 Constitution & Amendments Cards (H19), driven in Chromium.
//
//   node Tools/constitution-cards/test/smoke-constitution-cards.mjs   (npm run test:constitution-cards)
//
// Pins: a first visit stores a shuffle number and nothing else; Which amendment? runs every scenario
// CcLogic.scenarioRun() deals, by keys (space reveals then moves on, arrows), each reveal naming the
// amendment and the why, to the finish line and "Start again"; a scope narrows the run; Match shows each
// set's numbers and lettered meanings and reveals the pairs, the Second Amendment's meaning in its own
// words; The words steps through the three texts; a typed shuffle number reorders and comes back after a
// reload; nothing the class says is stored; Print cards gives a page of fronts and a page of backs whose
// rows are mirrored (Chromium's PDF: 2 pages for 27, for 16 and for 10); the scenario sheet lists the run
// in order with a bank and a key (2 pages); the words print on one page; each Preview opens the dialog;
// Ctrl+P with no button pressed prints the cards; fullscreen keeps the buttons inside the stage; and axe
// finds nothing serious in each mode, light and dark. print() is stubbed; nothing was printed on paper.
//
// WH10 (AI-429), How the Constitution works: each of its four parts steps and reveals (the seven articles,
// the checks board with one arrow lit per step, Which branch?, Delegated/reserved/concurrent), a key saved
// before WH10 (no works field) still loads, the new key is scope, mode, seed and works, the three new print
// sheets (articles 1 page, branches board 2, sort sheets 4), no text spills out of its box or the board at
// 1280x720, 1920x1080, 1024x768 and 360 wide, stage text is 24px or more at 1280x720, the page never scrolls
// sideways at 360, and axe finds nothing in each part, light and dark. Run it a second time with
// FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf for the CI fonts.
//
// WH11 (AI-430), Landmark cases: both parts step and reveal in the seeded order, a key saved without cases loads as
// match, the case cards (8 to a page, 6 pages with the backs) and the matching sheet and its key print, text fit and 24 px at the
// same sizes, and axe in both parts.
//
// Port 8968. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8968;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/118-constitution-cards.html`;
const KEY = 'cc_settings_v1';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/grouping.js', 'Tools/constitution-cards/cc-data.js', 'Tools/constitution-cards/cc-logic.js']) {
  vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
}
const { CcLogic: L, CcData: D, Grouping } = ctx;
const label = a => L.ordinal(a.n) + ' Amendment';

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([dark, pre]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (pre && !sessionStorage.getItem('cc-seeded')) { localStorage.setItem('cc_settings_v1', pre); sessionStorage.setItem('cc-seeded', '1'); }
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const txt = (page, sel) => page.$eval(sel, e => e.textContent.trim());
const isHidden = (page, sel) => page.$eval(sel, e => e.hidden || getComputedStyle(e).display === 'none' || !!e.closest('[hidden]'));
const stored = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); }
  return o;
});
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
async function key(page, k) { await page.keyboard.press(k); await settle(page, 30); }
async function mode(page, m) {
  await page.check({ which: '#modeWhich', match: '#modeMatch', words: '#modeWords' }[m]);
  await page.evaluate(() => document.activeElement.blur());
  await settle(page, 50);
}

try {
  console.log('118 Constitution & Amendments Cards: settings, Which amendment?, Match, the words, print, a11y');

  // ---- first visit ----
  {
    const page = await open();
    const st = await stored(page);
    eq(Object.keys(st), [KEY], 'a first visit stores only cc_settings_v1');
    const s = JSON.parse(st[KEY]);
    eq(Object.keys(s).sort(), ['cases', 'mode', 'scope', 'seed', 'works'], 'the key holds scope, mode, seed and the works and cases parts only');
    ok(s.seed >= 1000 && s.seed <= 9999 && s.scope === 'all' && s.mode === 'which', 'a four-digit seed, all 27, Which amendment?');
    eq(await page.$eval('#seedInput', e => e.value), String(s.seed), 'the shuffle number is shown');
    ok((await txt(page, '#summary')).startsWith('27 amendments, 24 situations, 5 match sets'), 'the summary counts 27, 24 and 5');
    eq(await txt(page, '#scenarioText'), L.scenarioRun(s, Grouping.rng)[0].text, 'the projector shows the run\'s first situation');
    eq(await txt(page, '#countLine'), 'Situation 1 of 24', 'the count line');
    ok(await isHidden(page, '#whichReveal'), 'the answer is hidden until revealed');
    ok(await isHidden(page, '#matchPane') && await isHidden(page, '#wordsPane'), 'the other modes are hidden');
    await page.close();
  }

  // ---- Which amendment?, a full pass by keys ----
  {
    const settings = { scope: 'all', mode: 'which', seed: 4821 };
    const page = await open({ settings });
    const run = L.scenarioRun(settings, Grouping.rng);
    for (let i = 0; i < run.length; i++) {
      const sc = run[i], a = L.byN(sc.answer);
      eq(await txt(page, '#scenarioText'), sc.text, `which: situation ${i + 1} is the run's`);
      await key(page, ' ');
      ok(!(await isHidden(page, '#whichReveal')), `which ${i + 1}: space reveals`);
      eq(await txt(page, '#whichAnswer'), label(a) + ': ' + a.short, `which ${i + 1}: the amendment`);
      eq(await txt(page, '#whichWhy'), sc.why, `which ${i + 1}: the why`);
      ok((await txt(page, '#whichPlain')).includes('ratified ' + a.year), `which ${i + 1}: the year`);
      if (i === 3) {
        await key(page, 'ArrowLeft');
        eq(await txt(page, '#scenarioText'), run[2].text, 'ArrowLeft goes back one');
        ok(!(await isHidden(page, '#whichReveal')), 'a revealed situation stays revealed going back');
        await key(page, 'ArrowRight');
      }
      await key(page, i % 2 ? ' ' : 'ArrowRight');
    }
    eq(await txt(page, '#countLine'), 'Finished: 24 of 24', 'the pass ends');
    eq(await txt(page, '#nextBtn'), 'Start again', 'Next becomes Start again');
    eq(JSON.parse((await stored(page))[KEY]), settings, 'a pass changes nothing stored');
    await key(page, ' ');
    eq([await txt(page, '#countLine'), await txt(page, '#scenarioText')], ['Situation 1 of 24', run[0].text], 'Start again goes back to the first, same order');
    ok(await isHidden(page, '#whichReveal'), 'and nothing is revealed');
    await page.click('#revealBtn');
    ok(!(await isHidden(page, '#whichReveal')), 'the Reveal button reveals');
    ok(await page.$eval('#revealBtn', b => b.disabled), 'and turns off');

    await page.selectOption('#scopeSelect', 'bor');
    await settle(page, 50);
    const bor = L.scenarioRun({ scope: 'bor', seed: 4821 }, Grouping.rng);
    eq(await txt(page, '#countLine'), 'Situation 1 of 12', 'the Bill of Rights scope is twelve situations');
    eq(await txt(page, '#scenarioText'), bor[0].text, 'in its own order');
    ok(bor.every(s => s.answer <= 10), 'all answered by 1 to 10');
    await page.close();
  }

  // ---- Match ----
  {
    const settings = { scope: 'all', mode: 'match', seed: 77 };
    const page = await open({ settings });
    const sets = L.matchSets(settings, Grouping.rng);
    eq(await txt(page, '#countLine'), 'Set 1 of 5', 'Match deals 27 into five sets');
    for (let i = 0; i < sets.length; i++) {
      const set = sets[i];
      eq(await page.$$eval('#matchNums li span:first-child', n => n.map(x => x.textContent)), set.pairs.map(label), `match ${i + 1}: the numbers, in order`);
      eq(await page.$$eval('#matchMeans li .letter', n => n.map(x => x.textContent)), set.meanings.map(m => m.letter), `match ${i + 1}: letters`);
      eq(await page.$$eval('#matchMeans li .text', n => n.map(x => x.textContent)),
        set.meanings.map(m => m.a.quote ? '“' + m.a.plain + '”' : m.a.plain), `match ${i + 1}: the meanings in the dealt order`);
      eq(await page.$$eval('#matchMeans li .got', n => n.map(x => x.textContent)), set.meanings.map(() => ''), `match ${i + 1}: nothing shown before the reveal`);
      await key(page, ' ');
      eq(await page.$$eval('#matchMeans li .got', n => n.map(x => x.textContent)), set.meanings.map(m => L.ordinal(m.a.n)), `match ${i + 1}: the reveal names each meaning's amendment`);
      const letterOf = Object.fromEntries(set.meanings.map(m => [m.a.n, m.letter]));
      eq(await page.$$eval('#matchNums li .got', n => n.map(x => x.textContent)), set.pairs.map(a => '= ' + letterOf[a.n]), `match ${i + 1}: and each number's letter`);
      await key(page, ' ');
    }
    const second = sets.findIndex(s => s.pairs.some(a => a.n === 2));
    ok(second >= 0, 'the Second Amendment is in a set');
    eq(await txt(page, '#countLine'), 'Finished: 5 of 5', 'Match ends after five sets');
    await page.selectOption('#scopeSelect', 'rights');
    await settle(page, 50);
    eq(await txt(page, '#countLine'), 'Set 1 of 3', 'rights and voting deals 16 into three sets');
    await page.close();
  }

  // ---- The words, seed, reload ----
  {
    const page = await open({ settings: { scope: 'all', mode: 'which', seed: 1234 } });
    await mode(page, 'words');
    eq(await txt(page, '#countLine'), 'Text 1 of 3', 'three texts');
    for (const t of D.TEXTS) {
      eq(await txt(page, '#wordsText'), '“' + t.words + '”', `words: ${t.id} in its own words`);
      await key(page, ' ');
      eq(await txt(page, '#wordsAnswer'), t.title + ' (' + t.year + ')', `words: ${t.id} revealed`);
      eq(await isHidden(page, '#wordsPlain'), !t.plain, `words: ${t.id} ${t.plain ? 'has' : 'has no'} plain line`);
      await key(page, ' ');
    }
    eq(JSON.parse((await stored(page))[KEY]).mode, 'words', 'the mode is stored');
    await page.fill('#seedInput', '777');
    await page.press('#seedInput', 'Tab');
    await settle(page, 50);
    eq(JSON.parse((await stored(page))[KEY]), { scope: 'all', mode: 'words', seed: 777, works: 'articles', cases: 'match' }, 'a typed shuffle number is stored');
    await page.fill('#seedInput', '0');
    await page.press('#seedInput', 'Tab');
    await settle(page, 50);
    eq(await page.$eval('#seedInput', e => e.value), '777', 'a shuffle number out of range is put back');
    await page.reload({ waitUntil: 'load' });
    await settle(page, 200);
    eq([await page.$eval('#scopeSelect', e => e.value), await page.$eval('#modeWords', e => e.checked), await page.$eval('#seedInput', e => e.value)],
      ['all', true, '777'], 'the settings come back after a reload');
    await mode(page, 'which');
    eq(await txt(page, '#scenarioText'), L.scenarioRun({ scope: 'all', seed: 777 }, Grouping.rng)[0].text, 'and the run follows the number');
    const before = JSON.parse((await stored(page))[KEY]).seed;
    await page.click('#newSeedBtn');
    await settle(page, 50);
    const after = JSON.parse((await stored(page))[KEY]).seed;
    ok(after !== before && after >= 1000 && after <= 9999, 'New shuffle picks a different four-digit number');
    await page.close();
  }

  // ---- print ----
  const PRINT_STATES = [
    { scope: 'all', n: 27, cards: 2, sheet: 2 },
    { scope: 'rights', n: 16, cards: 2, sheet: 2 },
    { scope: 'bor', n: 10, cards: 2, sheet: 2 },
  ];
  for (const ps of PRINT_STATES) {
    const settings = { scope: ps.scope, mode: 'which', seed: 4821 };
    const page = await open({ settings });
    await page.click('#printCardsBtn');
    await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, `${ps.scope}: Print cards prints once`);
    eq(await page.$$eval('#printArea .pk-cards', n => n.length), 2, `${ps.scope}: a grid of fronts and a grid of backs`);
    const fronts = await page.$$eval('#printArea .cc-fronts .cc-card', n => n.map(x => x.classList.contains('blank') ? null : x.querySelector('.big').textContent));
    const backs = await page.$$eval('#printArea .cc-backs .cc-card', n => n.map(x => x.classList.contains('blank') ? null : x.querySelector('.short').textContent.split(':')[0]));
    eq(fronts.length, 28, `${ps.scope}: 28 slots of fronts`);
    eq(fronts.filter(Boolean), L.amendmentsIn(ps.scope).map(a => String(a.n)), `${ps.scope}: the fronts are the scope, in number order`);
    let mirrored = backs.length === 28;
    for (let r = 0; r < 7 && mirrored; r++) for (let c = 0; c < 4; c++) {
      const f = fronts[r * 4 + c], b = backs[r * 4 + (3 - c)];
      if ((f === null) !== (b === null) || (f && L.ordinal(+f) !== b)) mirrored = false;
    }
    ok(mirrored, `${ps.scope}: each back sits behind its front, rows mirrored`);
    ok(await page.$eval('#printArea', e => [...e.querySelectorAll('.cc-backs .plain.quoted')].every(q => q.textContent.includes('well regulated Militia'))), `${ps.scope}: the Second Amendment's back is its own words`);
    await page.emulateMedia({ media: 'print' });
    eq(await page.$$eval('#printArea .cc-card:not(.blank)', n => n.filter(c => c.scrollHeight > c.clientHeight + 1).map(c => c.textContent.slice(0, 40))), [],
      `${ps.scope}: no card's text runs past its edge in print`);
    await page.emulateMedia({ media: null });
    eq(await pdfOf(page), ps.cards, `${ps.scope}: Chromium's PDF of the cards is ${ps.cards} pages`);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

    await page.click('#printSheetBtn');
    await settle(page, 100);
    const run = L.scenarioRun(settings, Grouping.rng);
    eq(await page.$$eval('#printArea .cc-sheet:first-child tbody tr', rs => rs.map(r => r.cells[1].textContent)), run.map(s => s.text), `${ps.scope}: the sheet lists the run in order`);
    eq(await page.$$eval('#printArea .cc-sheet:last-child tbody tr', rs => rs.map(r => r.cells[1].textContent)), run.map(s => label(L.byN(s.answer))), `${ps.scope}: the key`);
    eq(await page.$$eval('#printArea .bank div', n => n.length), L.amendmentsIn(ps.scope).filter(a => !a.quote).length, `${ps.scope}: the bank lists the scope less the Second`);
    ok((await txt(page, '#printArea')).includes('shuffle 4821'), `${ps.scope}: the sheet names the shuffle`);
    eq(await pdfOf(page), ps.sheet, `${ps.scope}: Chromium's PDF of the scenario sheet is ${ps.sheet} pages`);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.close();
  }
  {
    const page = await open({ settings: { scope: 'all', mode: 'which', seed: 4821 } });
    await page.click('#printWordsBtn');
    await settle(page, 100);
    eq(await page.$$eval('#printArea .cc-tcard .t', n => n.map(x => x.textContent)), D.TEXTS.map(t => t.title), 'the words print the three texts');
    eq(await pdfOf(page), 1, 'on one page');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    for (const b of ['previewCardsBtn', 'previewSheetBtn', 'previewWordsBtn']) {
      await page.click('#' + b);
      await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
      ok(true, b + ' opens the preview dialog');
      await page.keyboard.press('Escape');
      await settle(page, 200);
    }
    eq(await page.evaluate(() => window.__printCalls), 1, 'the previews open no print dialog');
    await page.close();

    const p2 = await open({ settings: { scope: 'all', mode: 'which', seed: 4821 } });
    await p2.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await p2.$$eval('#printArea .cc-card:not(.blank)', n => n.length), 54, 'Ctrl+P with no button pressed builds the cards');
    await p2.click('#stageBtn');
    await settle(p2, 200);
    ok(await p2.$eval('#stageArea', e => e.classList.contains('is-fullscreen')), 'Present fullscreen puts the stage on');
    ok(await p2.$eval('#stageArea', e => e.contains(document.getElementById('nextBtn')) && e.contains(document.getElementById('revealBtn'))), 'the buttons are inside the stage');
    await key(p2, ' ');
    ok(!(await isHidden(p2, '#whichReveal')), 'keys work on stage');
    eq(await p2.$eval('#stageBtn', b => b.textContent), 'Exit fullscreen', 'the button relabels');
    await p2.close();
  }

  // ---- How the Constitution works (WH10) ----
  {
    // a key saved before WH10 has no works field and still loads
    const old = await open({ settings: { scope: 'bor', mode: 'words', seed: 321 } });
    eq([await old.$eval('#scopeSelect', e => e.value), await old.$eval('#modeWords', e => e.checked), await old.$eval('#seedInput', e => e.value)],
      ['bor', true, '321'], 'WH10: a key saved without works still loads');
    ok(await isHidden(old, '#worksPane') && await isHidden(old, '#checksPane') && await isHidden(old, '#worksPick'), 'WH10: and shows none of the new panes');
    await old.close();

    const settings = { scope: 'all', mode: 'works', seed: 4821, works: 'articles' };
    const page = await open({ settings });
    ok(await page.$eval('#modeWorks', e => e.checked), 'WH10: the mode is chosen from the stored key');
    eq(await page.$eval('#worksSelect', e => e.value), 'articles', 'WH10: the part is chosen from the stored key');
    // articles
    eq(await txt(page, '#countLine'), 'Article 1 of 7', 'WH10: articles count');
    const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    for (let i = 0; i < 7; i++) {
      const a = D.ARTICLES[i];
      eq(await txt(page, '#worksText'), 'Article ' + ROM[i], `WH10: article ${i + 1} card`);
      ok(await isHidden(page, '#worksReveal'), `WH10: article ${i + 1} plain words hidden until reveal`);
      await key(page, ' ');
      eq([await txt(page, '#worksAnswer'), await txt(page, '#worksWhy')], ['Article ' + ROM[i] + ': ' + a.title, a.plain], `WH10: article ${i + 1} revealed`);
      await key(page, ' ');
    }
    eq(await txt(page, '#countLine'), 'Finished: 7 of 7', 'WH10: the articles end');
    await key(page, ' ');
    eq(await txt(page, '#countLine'), 'Article 1 of 7', 'WH10: and start again');

    // checks: one arrow lit per step, earlier ones remembered
    await page.selectOption('#worksSelect', 'checks');
    await settle(page, 50);
    eq(JSON.parse((await stored(page))[KEY]), { scope: 'all', mode: 'works', seed: 4821, works: 'checks', cases: 'match' }, 'WH10: the part is stored');
    ok(await page.$eval('#revealBtn', b => b.disabled), 'WH10: checks need no reveal');
    for (let i = 0; i < D.CHECKS.length; i++) {
      const c = D.CHECKS[i];
      eq(await txt(page, '#checkText'), c.text, `WH10: check ${i + 1} text`);
      eq(await page.$$eval('#boardBox line[data-lit]', n => n.map(x => x.dataset.lane)), [L.laneOf(c)], `WH10: check ${i + 1} lights exactly its arrow`);
      eq(await page.$$eval('#boardBox .bd-box.on', n => n.length), 1, `WH10: check ${i + 1} marks the branch acting`);
      eq(await page.$eval('#boardBox g[data-branch="' + c.from + '"] rect', r => r.classList.contains('on')), true, `WH10: check ${i + 1}: the acting branch is marked`);
      eq(await page.$$eval('#boardBox line.seen', n => n.length) <= 5, true, `WH10: check ${i + 1}: remembered arrows are not lit`);
      await key(page, ' ');
    }
    eq(await txt(page, '#countLine'), 'Finished: 15 of 15', 'WH10: the checks end');
    await key(page, 'ArrowLeft');
    ok((await txt(page, '#countLine')).startsWith('Check 15'), 'WH10: back goes to the last check');

    // the two sorts, a full pass by keys, in the seeded order
    for (const part of ['branch', 'powers']) {
      await page.selectOption('#worksSelect', part);
      await settle(page, 50);
      const run = L.worksRun({ works: part, seed: 4821 }, Grouping.rng);
      eq(await txt(page, '#countLine'), 'Situation 1 of 15', `WH10: ${part} count`);
      for (let i = 0; i < run.length; i++) {
        const sc = run[i];
        eq(await txt(page, '#worksText'), sc.text, `WH10: ${part} ${i + 1} is the run's`);
        ok(await isHidden(page, '#worksReveal'), `WH10: ${part} ${i + 1}: answer hidden`);
        await key(page, ' ');
        const want = part === 'branch' ? L.branch(sc.answer).name + ' (' + L.branch(sc.answer).who + ')' : L.powerKind(sc.answer).name + ' power';
        eq([await txt(page, '#worksAnswer'), await txt(page, '#worksWhy')], [want, sc.why], `WH10: ${part} ${i + 1} reveals`);
        await key(page, ' ');
      }
      eq(await txt(page, '#countLine'), 'Finished: 15 of 15', `WH10: ${part} ends`);
    }
    eq(JSON.parse((await stored(page))[KEY]).works, 'powers', 'WH10: a pass changes only the stored part');
    await mode(page, 'which');
    ok(await isHidden(page, '#worksPane') && await isHidden(page, '#worksPick'), 'WH10: leaving the mode hides it');
    await page.close();
  }

  // ---- WH10 print ----
  {
    const page = await open({ settings: { scope: 'all', mode: 'works', seed: 4821, works: 'articles' } });
    await page.click('#printArticlesBtn');
    await settle(page, 100);
    eq(await page.$$eval('#printArea .cc-tcard .t', n => n.map(x => x.textContent)), D.ARTICLES.map(a => 'Article ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][a.n - 1] + ': ' + a.title), 'WH10 print: seven article cards');
    eq(await pdfOf(page), 1, 'WH10 print: the articles fit one page');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

    await page.click('#printBoardBtn');
    await settle(page, 100);
    const ck = L.order(D.CHECKS, Grouping.rng(4821));
    eq(await page.$$eval('#printArea .bank2 div', n => n.length), 15, 'WH10 print: the bank lists 15 checks');
    eq(await page.$$eval('#printArea .cc-board .bd-letter', n => n.map(x => x.textContent)), ['A', 'B', 'C', 'D', 'E', 'F'], 'WH10 print: six lettered arrows');
    eq(await page.$$eval('#printArea .cc-board line[data-lit]', n => n.length), 0, 'WH10 print: the board is blank');
    eq(await page.$$eval('#printArea .cc-sheet:last-child tbody tr', rs => rs.map(r => r.cells[2].textContent)), ck.map(c => c.text), 'WH10 print: the key lists the checks in the bank\'s order');
    eq(await page.$$eval('#printArea .cc-sheet:last-child tbody tr', rs => rs.map(r => r.cells[1].textContent.split(':')[0])), ck.map(c => L.laneOf(c)), 'WH10 print: and each one\'s arrow letter');
    eq(await pdfOf(page), 2, 'WH10 print: the board sheet and its key are 2 pages');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

    await page.click('#printSortsBtn');
    await settle(page, 100);
    const br = L.worksRun({ works: 'branch', seed: 4821 }, Grouping.rng), pw = L.worksRun({ works: 'powers', seed: 4821 }, Grouping.rng);
    const sheets = await page.$$eval('#printArea .cc-sheet', ns => ns.map(n => [...n.querySelectorAll('tbody tr')].map(r => r.cells[1].textContent + '|' + r.cells[2].textContent)));
    eq(sheets.length, 4, 'WH10 print: four pages, two sheets and two keys');
    eq(sheets[0].map(x => x.split('|')[0]), br.map(x => x.text), 'WH10 print: the branch sheet lists the run in order');
    eq(sheets[2].map(x => x.split('|')[0]), pw.map(x => x.text), 'WH10 print: the powers sheet lists the run in order');
    eq(sheets[1].map(x => x.split('|')[0]), br.map(x => L.branch(x.answer).name.replace(' Branch', '')), 'WH10 print: the branch key');
    eq(sheets[3].map(x => x.split('|')[0]), pw.map(x => L.powerKind(x.answer).name), 'WH10 print: the powers key');
    eq(await pdfOf(page), 4, 'WH10 print: the sort sheets are 4 pages');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    for (const b of ['previewArticlesBtn', 'previewBoardBtn', 'previewSortsBtn']) {
      await page.click('#' + b);
      await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
      ok(true, 'WH10: ' + b + ' opens the preview dialog');
      await page.keyboard.press('Escape');
      await settle(page, 200);
    }
    eq(await page.evaluate(() => window.__printCalls), 3, 'WH10: the previews open no print dialog');
    await page.close();
  }

  // ---- WH10 fit: every item, every part, three sizes (and 360 wide) ----
  const FIT = async (page, tag) => {
    const bad = await page.evaluate(() => {
      const out = [];
      const stage = document.getElementById('stageArea').getBoundingClientRect();
      const inside = (n, box, what) => {
        const r = n.getBoundingClientRect();
        if (!r.width) return;
        if (r.left < box.left - 1 || r.right > box.right + 1) out.push(what + ' sideways ' + n.textContent.slice(0, 30));
      };
      for (const id of ['worksKick', 'worksText', 'worksKey', 'worksAnswer', 'worksWhy', 'checkWho', 'checkText', 'countLine', 'scopeLine']) {
        const n = document.getElementById(id);
        if (!n || n.closest('[hidden]')) continue;
        inside(n, stage, id);
        if (n.scrollWidth > n.clientWidth + 1) out.push(id + ' scrolls');
      }
      const svg = document.querySelector('#boardBox svg');
      if (svg && !svg.closest('[hidden]')) {
        document.querySelectorAll('#boardBox g[data-branch]').forEach(g => {
          const rect = g.querySelector('rect').getBoundingClientRect();
          g.querySelectorAll('text').forEach(t => {
            const r = t.getBoundingClientRect();
            if (r.left < rect.left || r.right > rect.right || r.top < rect.top || r.bottom > rect.bottom) out.push('box text outside its box: ' + t.textContent);
          });
        });
      }
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('page scrolls sideways');
      return out;
    });
    eq(bad, [], 'WH10 fit: ' + tag);
  };
  for (const vp of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    for (const part of ['articles', 'checks', 'branch', 'powers']) {
      const page = await prepPage(browser, BASE, { width: vp[0], height: vp[1] });
      await page.addInitScript(([pre]) => { if (!sessionStorage.getItem('cc-seeded')) { localStorage.setItem('cc_settings_v1', pre); sessionStorage.setItem('cc-seeded', '1'); } },
        [JSON.stringify({ scope: 'all', mode: 'works', seed: 4821, works: part })]);
      await page.goto(URL, { waitUntil: 'load' });
      await settle(page, 200);
      const n = part === 'articles' ? 7 : 15;
      for (let i = 0; i < n; i++) {
        await key(page, ' ');   // reveal (or step, for the checks)
        await FIT(page, `${part} ${i + 1} at ${vp[0]}x${vp[1]}`);
        if (part !== 'checks') await key(page, ' ');
      }
      if (vp[0] === 1280) {
        await page.evaluate(() => { document.getElementById('backBtn').click(); });
        const small = await page.evaluate(() => {
          const out = [];
          for (const id of ['worksKick', 'worksText', 'worksKey', 'worksAnswer', 'worksWhy', 'checkWho', 'checkText', 'countLine', 'scopeLine']) {
            const e = document.getElementById(id);
            if (!e || e.closest('[hidden]') || !e.textContent.trim()) continue;
            const px = parseFloat(getComputedStyle(e).fontSize);
            if (px < 23.99) out.push(id + ' ' + px);
          }
          document.querySelectorAll('#boardBox text').forEach(t => {
            const svg = t.ownerSVGElement, scale = svg.getBoundingClientRect().width / 760;
            const px = parseFloat(getComputedStyle(t).fontSize) * scale;
            if (px < 23.99) out.push('board text ' + t.textContent + ' ' + px.toFixed(1));
          });
          return out;
        });
        eq(small, [], `WH10: stage text is 24px or more at 1280x720 (${part})`);
      }
      await page.close();
    }
  }

  // ---- Landmark cases (WH11, AI-430) ----
  {
    // a key saved before WH11 has no cases field and still loads as match
    const old = await open({ settings: { scope: 'all', mode: 'works', seed: 55, works: 'checks' } });
    eq(await old.$eval('#casesSelect', e => e.value), 'match', 'WH11: a key saved without cases loads as match');
    ok(await isHidden(old, '#casesPick'), 'WH11: the cases menu shows only in the cases mode');
    await old.close();

    const settings = { scope: 'all', mode: 'cases', seed: 4821, cases: 'match' };
    const page = await open({ settings });
    ok(await page.$eval('#modeCases', e => e.checked), 'WH11: the mode comes from the stored key');
    const sets = L.caseSets(settings, Grouping.rng);
    eq(sets.length, 5, 'WH11: five sets of four');
    eq(await txt(page, '#countLine'), 'Set 1 of 5', 'WH11: match count');
    for (let i = 0; i < sets.length; i++) {
      const set = sets[i];
      eq(await page.$$eval('#matchNums .cc-num span:first-child', n => n.map(x => x.textContent)), set.pairs.map(c => c.name), `WH11: set ${i + 1} lists its four cases`);
      eq(await page.$$eval('#matchMeans .cc-mean .text', n => n.map(x => x.textContent)), set.meanings.map(m => m.c.ruling), `WH11: set ${i + 1} lists its lettered rulings`);
      eq(await page.$$eval('#matchNums .got', n => n.length), 0, `WH11: set ${i + 1}: pairs hidden until reveal`);
      await key(page, ' ');
      const letterOf = {}; set.meanings.forEach(m => { letterOf[m.c.id] = m.letter; });
      eq(await page.$$eval('#matchNums .got', n => n.map(x => x.textContent)), set.pairs.map(c => '= ' + letterOf[c.id]), `WH11: set ${i + 1} reveals which ruling goes with each case`);
      eq(await page.$$eval('#matchMeans .got', n => n.map(x => x.textContent)), set.meanings.map(m => String(m.c.year)), `WH11: set ${i + 1} reveals each year`);
      await key(page, ' ');
    }
    eq(await txt(page, '#countLine'), 'Finished: 5 of 5', 'WH11: match ends');
    await key(page, ' ');
    eq(await txt(page, '#countLine'), 'Set 1 of 5', 'WH11: and starts again');

    await page.selectOption('#casesSelect', 'which');
    await settle(page, 50);
    eq(JSON.parse((await stored(page))[KEY]), { scope: 'all', mode: 'cases', seed: 4821, works: 'articles', cases: 'which' }, 'WH11: the part is stored');
    const run = L.caseRun(settings, Grouping.rng);
    eq(run.length, 20, 'WH11: twenty situations');
    eq(await txt(page, '#countLine'), 'Situation 1 of 20', 'WH11: which count');
    for (let i = 0; i < run.length; i++) {
      const c = run[i];
      eq(await txt(page, '#worksText'), c.scenario, `WH11: which ${i + 1} is the run's`);
      ok(await isHidden(page, '#worksReveal'), `WH11: which ${i + 1}: answer hidden`);
      await key(page, ' ');
      eq(await txt(page, '#worksAnswer'), c.name + ' (' + c.year + ') · vote ' + c.vote, `WH11: which ${i + 1} reveals the case`);
      const why = await page.$eval('#worksWhy', e => e.textContent);
      ok(why.includes(c.question) && why.includes(c.ruling) && why.includes(c.clause), `WH11: which ${i + 1} gives the question, the ruling and the clause`);
      await key(page, ' ');
    }
    eq(await txt(page, '#countLine'), 'Finished: 20 of 20', 'WH11: which ends');
    await mode(page, 'which');
    ok(await isHidden(page, '#casesSelect') && await isHidden(page, '#worksPane'), 'WH11: leaving the mode hides it');
    await page.close();
  }

  // ---- WH11 print ----
  {
    const page = await open({ settings: { scope: 'all', mode: 'cases', seed: 4821, cases: 'match' } });
    await page.click('#printCaseCardsBtn');
    await settle(page, 100);
    eq(await page.$$eval('#printArea .cc-card.case.front:not(.blank) .cname', n => n.map(x => x.textContent)), D.CASES.map(c => c.name), 'WH11 print: 20 fronts in year order');
    eq(await page.$$eval('#printArea .cc-card.case.back:not(.blank)', n => n.length), 20, 'WH11 print: 20 backs');
    eq(await pdfOf(page), 6, 'WH11 print: 8 to a page is 3 pages of fronts and 3 of backs');
    // each mirrored back sits behind its front: row-mirrored across 2 columns
    const pairs = await page.evaluate(() => {
      const fr = [...document.querySelectorAll('#printArea .cc-fronts')], bk = [...document.querySelectorAll('#printArea .cc-backs')];
      return fr.map((g, i) => [[...g.children].map(c => (c.querySelector('.cname') || {}).textContent || ''), [...bk[i].children].map(c => c.textContent)]);
    });
    let mirrored = true;
    pairs.forEach(([f, b]) => { for (let r = 0; r < f.length; r += 2) { if (f[r] && b[r + 1] && !b[r + 1].includes(f[r])) mirrored = false; if (f[r + 1] && b[r] && !b[r].includes(f[r + 1])) mirrored = false; } });
    ok(mirrored, 'WH11 print: each back is mirrored behind its front');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

    await page.click('#printCaseSheetBtn');
    await settle(page, 100);
    const sets = L.caseSets({ seed: 4821 }, Grouping.rng);
    eq(await page.$$eval('#printArea .caseset', n => n.length), 5, 'WH11 print: five sets on the sheet');
    eq(await page.$$eval('#printArea .caseset td.cn', n => n.map(x => x.textContent)), sets.flatMap(s => s.pairs.map(c => c.name)), 'WH11 print: the cases in set order');
    eq(await page.$$eval('#printArea .cc-sheet:last-child tbody tr', rs => rs.map(r => r.cells[1].textContent + r.cells[2].textContent)),
      sets.flatMap(s => { const lo = {}; s.meanings.forEach(m => { lo[m.c.id] = m.letter; }); return s.pairs.map(c => c.name + lo[c.id]); }), 'WH11 print: the key gives each case its letter');
    eq(await pdfOf(page), 2, 'WH11 print: the matching sheet and its key are 2 pages');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    for (const b of ['previewCaseCardsBtn', 'previewCaseSheetBtn']) {
      await page.click('#' + b);
      await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
      ok(true, 'WH11: ' + b + ' opens the preview dialog');
      await page.keyboard.press('Escape');
      await settle(page, 200);
    }
    await page.close();
  }

  // ---- WH11 fit: every set and situation, three sizes and 360 wide ----
  for (const vp of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    for (const part of ['match', 'which']) {
      const page = await prepPage(browser, BASE, { width: vp[0], height: vp[1] });
      await page.addInitScript(([pre]) => { if (!sessionStorage.getItem('cc-seeded')) { localStorage.setItem('cc_settings_v1', pre); sessionStorage.setItem('cc-seeded', '1'); } },
        [JSON.stringify({ scope: 'all', mode: 'cases', seed: 4821, cases: part })]);
      await page.goto(URL, { waitUntil: 'load' });
      await settle(page, 200);
      const n = part === 'match' ? 5 : 20;
      for (let i = 0; i < n; i++) {
        await key(page, ' ');
        const bad = await page.evaluate(() => {
          const out = [];
          const stage = document.getElementById('stageArea').getBoundingClientRect();
          const sel = ['#worksKick', '#worksText', '#worksAnswer', '#worksWhy', '#countLine', '#scopeLine', '#matchQ', '#matchNums .cc-num', '#matchNums .cc-num span', '#matchMeans .cc-mean', '#matchMeans .cc-mean span'];
          for (const q of sel) document.querySelectorAll(q).forEach(n => {
            if (n.closest('[hidden]')) return;
            const r = n.getBoundingClientRect();
            if (!r.width) return;
            if (r.left < stage.left - 1 || r.right > stage.right + 1) out.push(q + ' outside the stage ' + n.textContent.slice(0, 30));
            if (n.scrollWidth > n.clientWidth + 1) out.push(q + ' scrolls ' + n.textContent.slice(0, 30));
          });
          document.querySelectorAll('#matchMeans .cc-mean').forEach(li => {
            const lr = li.getBoundingClientRect();
            li.querySelectorAll('span').forEach(sp => { const r = sp.getBoundingClientRect(); if (r.right > lr.right + 1 || r.bottom > lr.bottom + 1) out.push('ruling text spills its box ' + sp.textContent.slice(0, 20)); });
          });
          document.querySelectorAll('#matchNums .cc-num').forEach(li => {
            const lr = li.getBoundingClientRect();
            li.querySelectorAll('span').forEach(sp => { const r = sp.getBoundingClientRect(); if (r.right > lr.right + 1 || r.bottom > lr.bottom + 1) out.push('case text spills its box ' + sp.textContent.slice(0, 20)); });
          });
          if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('page scrolls sideways');
          return out;
        });
        eq(bad, [], `WH11 fit: ${part} ${i + 1} at ${vp[0]}x${vp[1]}`);
        if (vp[0] === 1280) {
          const small = await page.evaluate(() => {
            const out = [];
            for (const q of ['#worksKick', '#worksText', '#worksAnswer', '#worksWhy', '#countLine', '#scopeLine', '#matchQ', '#matchNums .cc-num', '#matchMeans .cc-mean', '#matchMeans .cc-mean .got']) {
              document.querySelectorAll(q).forEach(e => {
                if (e.closest('[hidden]') || !e.textContent.trim()) return;
                const px = parseFloat(getComputedStyle(e).fontSize);
                if (px < 23.99) out.push(q + ' ' + px);
              });
            }
            return out;
          });
          eq(small, [], `WH11: stage text is 24px or more at 1280x720 (${part} ${i + 1})`);
        }
        await key(page, ' ');
      }
      await page.close();
    }
  }

  // ---- axe, each mode revealed, light and dark ----
  for (const dark of [false, true]) {
    for (const m of ['which', 'match', 'words', 'works:articles', 'works:checks', 'works:branch', 'works:powers', 'cases:match', 'cases:which']) {
      const w = m.startsWith('works:') ? m.slice(6) : undefined;
      const cs = m.startsWith('cases:') ? m.slice(6) : undefined;
      const page = await open({ dark, settings: { scope: 'all', mode: w ? 'works' : cs ? 'cases' : m, seed: 4821, works: w, cases: cs } });
      await key(page, ' ');
      const v = await a11yScan(page);
      eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe: nothing serious (${m}, ${dark ? 'dark' : 'light'})`);
      await page.close();
    }
  }
} catch (e) {
  failed++;
  console.log('  FAIL crashed: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
