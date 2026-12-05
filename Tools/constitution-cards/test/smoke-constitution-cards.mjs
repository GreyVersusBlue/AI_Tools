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
    eq(Object.keys(s).sort(), ['mode', 'scope', 'seed'], 'the key holds scope, mode and seed only');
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
    eq(JSON.parse((await stored(page))[KEY]), { scope: 'all', mode: 'words', seed: 777 }, 'a typed shuffle number is stored');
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
    await page.emulateMedia({ media: 'screen' });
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

  // ---- axe, each mode revealed, light and dark ----
  for (const dark of [false, true]) {
    for (const m of ['which', 'match', 'words']) {
      const page = await open({ dark, settings: { scope: 'all', mode: m, seed: 4821 } });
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
