// smoke-sort.mjs — the page of 094 Primary vs Secondary Source Sort (H20), driven in Chromium.
//
//   node Tools/primary-secondary-sort/test/smoke-sort.mjs   (npm run test:primary-secondary)
//
// Pins: a first visit stores a shuffle number and nothing else, and the projector shows the run
// PssBank.run() gives for it; a full pass on the projector by keys (1, 2, space, arrows), every answer
// and reason revealed, the score counted, the finish line and "Start again"; the depends switch adds the
// third button and the four cards; a topic filter; a typed shuffle number reorders the run and comes back
// after a reload; nothing the class chose is stored; the cards and the sort sheet are built by their
// Print buttons in the run's order with an answer key, and Chromium's PDF of each is 2 to 4 pages
// (pinned per state); the preview dialog opens on each; Ctrl+P with no button pressed prints the cards;
// fullscreen keeps the buttons inside the stage; and axe finds nothing serious, light and dark.
// print() is stubbed; nothing was printed on paper.
//
// Port 8807. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8807;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/094-primary-secondary-sort.html`;
const KEY = 'pss_settings_v1';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, '_shared/grouping.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/primary-secondary-sort/pss-bank.js'), 'utf8'), ctx);
const { PssBank, Grouping } = ctx;
const runOf = s => PssBank.run(s, Grouping.rng);
const A = PssBank.ANSWERS;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([dark, pre]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (pre && !sessionStorage.getItem('pss-seeded')) { localStorage.setItem('pss_settings_v1', pre); sessionStorage.setItem('pss-seeded', '1'); }
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const txt = (page, sel) => page.$eval(sel, e => e.textContent.trim());
const isHidden = (page, sel) => page.$eval(sel, e => e.hidden || getComputedStyle(e).display === 'none');
const stored = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); }
  return o;
});
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
async function key(page, k) { await page.keyboard.press(k); await settle(page, 30); }

try {
  console.log('094 Primary vs Secondary Source Sort: settings, a full projector pass, depends, topics, seed, print, a11y');

  // ---- first visit ----
  {
    const page = await open();
    const st = await stored(page);
    eq(Object.keys(st), [KEY], 'a first visit stores only pss_settings_v1');
    const s = JSON.parse(st[KEY]);
    eq(Object.keys(s).sort(), ['depends', 'seed', 'topic'], 'the key holds topic, depends and seed only');
    ok(s.seed >= 1000 && s.seed <= 9999 && s.depends === false && s.topic === '', 'a four-digit seed, depends off, every topic');
    eq(await page.$eval('#seedInput', e => e.value), String(s.seed), 'the shuffle number is shown');
    ok((await txt(page, '#summary')).startsWith('30 sources (15 primary, 15 secondary)'), 'the summary counts 30 sources, 15 and 15');
    ok((await txt(page, '#summary')).includes('shuffle ' + s.seed), 'the summary names the shuffle');
    ok(await isHidden(page, '#voteDepends'), 'no "It depends" button with the depends cards off');
    const run = runOf(s);
    eq(await txt(page, '#itemText'), run[0].text, 'the projector shows the run\'s first source');
    eq(await txt(page, '#countLine'), 'Source 1 of 30', 'the count line');
    ok(await isHidden(page, '#revealBox'), 'the answer is hidden until revealed');
    ok(await page.$eval('#backBtn', b => b.disabled), 'Back is off on the first source');
    await page.close();
  }

  // ---- a full pass on the projector, by keys ----
  {
    const settings = { topic: '', depends: false, seed: 4821 };
    const page = await open({ settings });
    const run = runOf(settings);
    let right = 0;
    for (let i = 0; i < run.length; i++) {
      const it = run[i];
      eq(await txt(page, '#itemText'), it.text, `pass: source ${i + 1} is the run's`);
      // the class says Primary on even sources, Secondary on odd ones; the third is skipped (space reveals with no choice)
      if (i === 2) {
        await key(page, ' ');
        eq(await txt(page, '#saidText'), 'The class did not choose before the reveal.', 'space with no choice reveals without a vote');
      } else {
        const said = i % 2 ? 'secondary' : 'primary';
        await key(page, said === 'primary' ? '1' : '2');
        if (said === it.answer) right++;
        eq(await txt(page, '#saidText'), 'The class said ' + A[said] + (said === it.answer ? '. Right.' : '. Not this time.'), `pass ${i + 1}: what the class said`);
      }
      ok(!(await isHidden(page, '#revealBox')), `pass ${i + 1}: the answer is shown`);
      eq(await txt(page, '#answerText'), A[it.answer] + ' source', `pass ${i + 1}: the answer`);
      eq(await txt(page, '#whyText'), it.why, `pass ${i + 1}: the reason`);
      if (i === 5) {
        await key(page, 'ArrowLeft');
        eq(await txt(page, '#itemText'), run[4].text, 'ArrowLeft goes back one');
        ok(!(await isHidden(page, '#revealBox')), 'a revealed source stays revealed going back');
        await key(page, '1');
        ok((await txt(page, '#saidText')).startsWith('The class said ' + A.primary), 'a vote after the reveal does not change what was said');
        await key(page, '2');
        ok((await txt(page, '#saidText')).startsWith('The class said ' + A.primary), 'nor does a different one');
        await key(page, 'ArrowRight');
      }
      await key(page, i % 3 ? ' ' : 'ArrowRight');
    }
    eq(await txt(page, '#countLine'), 'Finished: 30 of 30', 'the pass ends');
    eq(await txt(page, '#doneText'), `That’s all 30 sources. The class sorted ${right} of 29 right. Press Next to start again.`, 'the finish line counts the class\'s right answers');
    eq(await txt(page, '#scoreLine'), `Class right so far: ${right} of 29`, 'the score line');
    eq(Object.keys(await stored(page)), [KEY], 'nothing the class chose is stored');
    eq(JSON.parse((await stored(page))[KEY]), settings, 'the settings are untouched by a pass');
    eq(await txt(page, '#nextBtn'), 'Start again', 'Next becomes Start again');
    await key(page, ' ');
    eq([await txt(page, '#countLine'), await txt(page, '#itemText')], ['Source 1 of 30', run[0].text], 'Start again goes back to the first source, same order');
    ok(await isHidden(page, '#revealBox'), 'and nothing is revealed');
    // clicking works the same as the keys
    await page.click('#voteSecondary');
    ok(!(await isHidden(page, '#revealBox')), 'clicking Secondary reveals');
    eq(await page.$eval('#voteSecondary', b => b.getAttribute('aria-pressed')), 'true', 'the chosen button is pressed');
    await page.close();
  }

  // ---- depends, topics, seed ----
  {
    const page = await open({ settings: { topic: '', depends: false, seed: 1234 } });
    await page.check('#dependsBox');
    await settle(page, 50);
    ok(!(await isHidden(page, '#voteDepends')), 'the depends switch shows the third button');
    ok((await txt(page, '#summary')).startsWith('34 sources (15 primary, 15 secondary, 4 it depends)'), 'and 34 sources');
    const run = runOf({ topic: '', depends: true, seed: 1234 });
    const d = run.findIndex(i => i.answer === 'depends');
    await key(page, 'ArrowRight');
    eq(await txt(page, '#itemText'), run[0].text, 'keys do nothing while focus is in the checkbox (Stage\'s typing guard)');
    await page.evaluate(() => document.activeElement.blur());
    for (let i = 0; i < d; i++) await key(page, 'ArrowRight');
    eq(await txt(page, '#itemText'), run[d].text, 'a depends card comes up in the run');
    await key(page, '3');
    eq(await txt(page, '#answerText'), 'It depends', 'its answer reads It depends');
    eq(await txt(page, '#saidText'), 'The class said It depends. Right.', 'and 3 chose it');
    await page.selectOption('#topicSelect', 'ancient');
    await settle(page, 50);
    const anc = runOf({ topic: 'ancient', depends: true, seed: 1234 });
    eq(await txt(page, '#countLine'), 'Source 1 of ' + anc.length, 'a topic narrows the run and restarts it');
    eq(await txt(page, '#itemText'), anc[0].text, 'to the topic\'s run');
    await page.uncheck('#dependsBox');
    await settle(page, 50);
    await page.evaluate(() => document.activeElement.blur());
    eq(await txt(page, '#countLine'), 'Source 1 of 3', 'Ancient without the depends cards is three sources');
    await key(page, '3');
    ok(await isHidden(page, '#revealBox'), '3 does nothing with the depends cards off');
    await page.fill('#seedInput', '777');
    await page.press('#seedInput', 'Tab');
    await settle(page, 50);
    eq(JSON.parse((await stored(page))[KEY]), { topic: 'ancient', depends: false, seed: 777 }, 'a typed shuffle number is stored with the topic');
    eq(await txt(page, '#itemText'), runOf({ topic: 'ancient', depends: false, seed: 777 })[0].text, 'and reorders the run');
    await page.fill('#seedInput', '0');
    await page.press('#seedInput', 'Tab');
    await settle(page, 50);
    eq(await page.$eval('#seedInput', e => e.value), '777', 'a shuffle number out of range is put back');
    await page.reload({ waitUntil: 'load' });
    await settle(page, 200);
    eq([await page.$eval('#topicSelect', e => e.value), await page.$eval('#dependsBox', e => e.checked), await page.$eval('#seedInput', e => e.value)],
      ['ancient', false, '777'], 'the settings come back after a reload');
    const before = JSON.parse((await stored(page))[KEY]).seed;
    await page.click('#newSeedBtn');
    await settle(page, 50);
    const after = JSON.parse((await stored(page))[KEY]).seed;
    ok(after !== before && after >= 1000 && after <= 9999, 'New shuffle picks a different four-digit number');
    await page.close();
  }

  // ---- print: cards and sort sheet, in the run's order, with a key ----
  const PRINT_STATES = [
    { name: 'every topic, no depends', settings: { topic: '', depends: false, seed: 4821 }, cards: 4, sort: 2 },
    { name: 'every topic with depends', settings: { topic: '', depends: true, seed: 4821 }, cards: 4, sort: 2 },
    { name: 'colonies only', settings: { topic: 'colonial', depends: false, seed: 99 }, cards: 2, sort: 2 },
  ];
  for (const ps of PRINT_STATES) {
    const page = await open({ settings: ps.settings });
    const run = runOf(ps.settings);
    await page.click('#printCardsBtn');
    await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, `${ps.name}: Print cards prints once`);
    eq(await page.$$eval('#printArea .pss-card .txt', n => n.map(x => x.textContent)), run.map(i => i.text), `${ps.name}: the cards are the run, in order`);
    eq(await page.$$eval('#printArea .pss-card .num', n => n.map(x => x.textContent)), run.map((_, i) => String(i + 1)), `${ps.name}: numbered 1 to ${run.length}`);
    eq(await page.$$eval('#printArea .pk-cards', n => n.length), Math.ceil(run.length / 12), `${ps.name}: twelve cards to a page`);
    eq(await page.$$eval('#printArea .pss-sheet tbody tr', rs => rs.map(r => [r.cells[1].textContent, r.cells[2].textContent])),
      run.map(i => [A[i.answer], i.why]), `${ps.name}: the key gives each card's answer and why`);
    ok(!(await page.$eval('#printArea', e => e.textContent)).includes('<'), `${ps.name}: no markup in the sheet`);
    eq(await pdfOf(page), ps.cards, `${ps.name}: Chromium's PDF of the cards is ${ps.cards} pages`);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.click('#printSortBtn');
    await settle(page, 100);
    eq(await page.$$eval('#printArea .pss-sheet:first-child tbody tr', rs => rs.map(r => r.cells[1].textContent)), run.map(i => i.text), `${ps.name}: the sort sheet lists the run in order`);
    eq(await page.$$eval('#printArea .pss-sheet:first-child thead th', t => t.map(x => x.textContent)),
      ['#', 'Source', 'Primary', 'Secondary'].concat(ps.settings.depends ? ['It depends'] : []), `${ps.name}: the sort sheet's columns`);
    eq(await page.$$eval('#printArea .pss-sheet:last-child tbody tr', rs => rs.map(r => r.cells[1].textContent)), run.map(i => A[i.answer]), `${ps.name}: the sort sheet's key`);
    eq(await pdfOf(page), ps.sort, `${ps.name}: Chromium's PDF of the sort sheet is ${ps.sort} pages`);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.close();
  }

  // ---- preview, Ctrl+P, fullscreen ----
  {
    const page = await open({ settings: { topic: '', depends: false, seed: 4821 } });
    await page.click('#previewCardsBtn');
    await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
    ok(true, 'Preview cards opens the preview dialog');
    eq(await page.evaluate(() => window.__printCalls), 0, 'the preview opens no print dialog');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.click('#previewSortBtn');
    await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
    ok(true, 'Preview sort sheet opens the preview dialog');
    await page.keyboard.press('Escape');
    await settle(page, 200);
    await page.close();

    const p2 = await open({ settings: { topic: '', depends: false, seed: 4821 } });
    await p2.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await p2.$$eval('#printArea .pss-card', n => n.length), 30, 'Ctrl+P with no button pressed builds the cards');
    await p2.click('#stageBtn');
    await settle(p2, 200);
    ok(await p2.$eval('#stageArea', e => e.classList.contains('is-fullscreen')), 'Present fullscreen puts the stage on');
    ok(await p2.$eval('#stageArea', e => e.contains(document.getElementById('nextBtn')) && e.contains(document.getElementById('votePrimary'))), 'the buttons are inside the stage');
    await key(p2, '2');
    ok(!(await isHidden(p2, '#revealBox')), 'keys work on stage');
    eq(await p2.$eval('#stageBtn', b => b.textContent), 'Exit fullscreen', 'the button relabels');
    await p2.close();
  }

  // ---- axe, light and dark, a revealed source ----
  for (const dark of [false, true]) {
    const page = await open({ dark, settings: { topic: '', depends: true, seed: 4821 } });
    await key(page, '1');
    const v = await a11yScan(page);
    eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe: nothing serious (${dark ? 'dark' : 'light'})`);
    await page.close();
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
