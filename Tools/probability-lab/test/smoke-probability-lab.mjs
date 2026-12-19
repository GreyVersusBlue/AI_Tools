// smoke-probability-lab.mjs — the page of 121 Probability Lab (M17), driven in Chromium.
//
//   node Tools/probability-lab/test/smoke-probability-lab.mjs   (npm run test:probability-lab)
//
// Pins: a first visit stores nothing; the coin, Run 100 twice: the counts add to 200, the expected column
// says 50.0, Reset clears everything; two dice show 11 outcomes with expected 2.8 ... 16.7 ... 2.8 and
// chances 1/36 ... 6/36 ... 1/36; card colour 50.0 and 50.0, suit 25.0 x 4, face card 23.1 and 76.9; one die
// (d4, d6, d8, d12) and an 8-section spinner (12.5 each); the sentence for 1,000 trials; Run N takes 1 to
// 1,000 and refuses 0, 1001, 2.5 and nothing (no run, a message); Space runs one trial unless a box is
// being typed in; a seeded run is the model's own run for that seed (ProbLab.run(device, 1000, Rng.make(121)))
// and is the same again after a reload while another seed is not; the settings (and only those) are stored,
// no count, no result; the chart has the observed and the expected series, hatched, with a y axis that does
// not shrink between runs; one trial turns the spinner to the sector it landed on (and not at all under
// reduced motion); printing (print() stubbed): the results sheet and the blank tally sheet are each one PDF
// page, Preview pages opens the kit's dialog and does not print, Ctrl+P builds the sheet; 360 px has no
// sideways scroll; and axe finds nothing serious in light and dark, with 1,000 trials in, in fullscreen,
// and with nothing but the page's own files fetched. Nothing was printed on paper.
//
// Port 8995. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8995;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/121-probability-lab.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/rng.js', 'Tools/probability-lab/pl-core.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const P = ctx.ProbLab, Rng = ctx.Rng;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  page.on('dialog', d => d.accept());
  if (opts.motion) await page.emulateMedia({ reducedMotion: opts.motion });
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && !sessionStorage.getItem('pl-seeded')) {
      localStorage.setItem('plab_settings_v1', JSON.stringify(settings));
      sessionStorage.setItem('pl-seeded', '1');
    }
  }, [!!opts.dark, opts.settings || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); }
  return o;
});
const cells = (page, i) => page.$$eval('#tableWrap tbody tr', (rows, i) => rows.map(r => r.cells[i + 1].textContent), i);
const labels = page => page.$$eval('#tableWrap tbody tr th', n => n.map(x => x.textContent));
const counts = async page => (await cells(page, 2)).map(s => Number(s.replace(/,/g, '')));   // cells: [0]=Chance [1]=Expected % [2]=Count [3]=Observed % [4]=Difference
const sum = a => a.reduce((x, y) => x + y, 0);
const pick = async (page, kind) => { await page.check(`#deviceList input[value="${kind}"]`); await settle(page, 30); };
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));

// ---- a first visit --------------------------------------------------------------------
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'coin', 'the coin is the first device');
  eq(await labels(page), ['Heads', 'Tails'], 'a coin has heads and tails');
  eq(await page.textContent('#sentence'), 'No trials yet. Press a Run button.', 'no trials yet');
  eq(await page.textContent('#nLine'), 'Trials so far: 0', 'n is 0');
  eq(await page.$$eval('#deviceList input[type="radio"]', n => n.length), 8, 'eight devices (WM06 added the custom spinner and the bag after the five, WM07 Two stages) as one radio group');
  eq(await stored(page), {}, 'looking at it still stores nothing');

  // ---- the coin: Run 100 twice, Reset ---------------------------------------------------
  await page.click('[data-run="100"]'); await page.click('[data-run="100"]'); await settle(page, 30);
  const c = await counts(page);
  eq(sum(c), 200, 'the coin, Run 100 twice: the counts add to 200');
  eq(await cells(page, 1), ['50.0', '50.0'], 'expected % is 50.0 and 50.0');
  eq(await page.textContent('#nLine'), 'Trials so far: 200', 'the readout says 200');
  ok((await page.textContent('#sentence')).startsWith('After 200 trials: '), 'the sentence names 200 trials');
  const obs = await cells(page, 3);
  eq(obs.map(Number), c.map(x => Math.round(x / 200 * 1000) / 10), 'observed % is count over 200 to one decimal');
  const diff = await cells(page, 4);
  ok(diff.every(d => /^[+−]?\d+\.\d$/.test(d)), 'the difference column is a signed one-decimal number: ' + diff.join(' '));
  eq(Number(diff[0].replace('−', '-').replace('+', '')), Math.round((Number(obs[0]) - 50) * 10) / 10, 'and is observed minus expected');
  await page.click('#resetBtn'); await settle(page, 30);
  eq(await counts(page), [0, 0], 'Reset clears the counts');
  eq(await page.textContent('#nLine'), 'Trials so far: 0', 'and n');
  eq(await page.textContent('#sentence'), 'No trials yet. Press a Run button.', 'and the sentence');
  eq(await cells(page, 3), ['–', '–'], 'and the observed percents (none before a trial)');

  // 1,000 coin trials: the sentence the spec shows
  await page.click('[data-run="1000"]'); await settle(page, 30);
  const s = await page.textContent('#sentence');
  ok(/^After 1,000 trials: \d+(\.\d)?% heads against 50% expected\.$/.test(s), 'the 1,000-trial sentence: ' + s);
  eq(sum(await counts(page)), 1000, '1,000 trials counted');

  // the chart: two series, observed solid and expected hatched, a legend, an accessible name
  const chart = await page.$eval('#chart', n => ({
    role: n.querySelector('svg').getAttribute('role'),
    title: n.querySelector('title').textContent,
    legend: [...n.querySelectorAll('text')].map(t => t.textContent).filter(t => /%$/.test(t) && /Observed|Expected/.test(t)),
    hatch: n.querySelectorAll('pattern').length,
    bars: n.querySelectorAll('rect[rx="2"]:not([width="9"])').length,
  }));
  eq(chart.role, 'img', 'the chart is role=img');
  ok(/Coin: 1,000 trials/.test(chart.title), 'its title names the device and n: ' + chart.title);
  eq(chart.legend, ['Observed %', 'Expected %'], 'the legend names both series');
  ok(chart.hatch >= 1, 'the expected series is hatched');
  eq(chart.bars, 4, 'two outcomes x two series = four bars');
  const desc = await page.$eval('#chart desc', n => n.textContent);
  ok(/Observed %/.test(desc) && /Expected %/.test(desc), 'and its description carries both series');

  // the axis fits the data on every run: after one trial it is no longer stuck at what 1,000 needed
  const top = () => page.$$eval('#chart svg text', ns => Math.max(...ns.filter(n => n.getAttribute('text-anchor') === 'end' && /^\d+$/.test(n.textContent)).map(n => Number(n.textContent))));
  await page.click('#resetBtn'); await page.click('[data-run="1000"]'); await settle(page, 30);
  const t1000 = await top();
  await page.click('#resetBtn'); await page.click('[data-run="1"]'); await settle(page, 30);
  const t1 = await top();
  await page.click('[data-run="1000"]'); await settle(page, 30);
  const t2 = await top();
  ok(t1 === 100 && t2 <= 75 && t2 >= 50, `the y axis is rescaled to the data (${t1} after one trial, ${t2} after 1,001)`);
  await page.click('#resetBtn'); await page.click('[data-run="1000"]'); await page.click('[data-run="1"]'); await settle(page, 30);
  ok((await top()) <= t1000, 'and does not stay at a larger top than the data needs');

  eq(page.__errs, [], 'no page errors on the coin');
  eq(page.__blocked, [], 'nothing fetched from off the site');
  await page.close();
}

// ---- every device's expected column and outcomes ----------------------------------------
{
  const page = await open();
  await pick(page, 'twodice');
  eq(await labels(page), ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 'two dice: eleven outcomes, the sums 2 to 12');
  eq(await cells(page, 1), ['2.8', '5.6', '8.3', '11.1', '13.9', '16.7', '13.9', '11.1', '8.3', '5.6', '2.8'], 'two dice: expected % to one decimal');
  eq(await cells(page, 0), ['1/36', '2/36', '3/36', '4/36', '5/36', '6/36', '5/36', '4/36', '3/36', '2/36', '1/36'], 'two dice: the chances over 36');
  await page.click('[data-run="1000"]'); await settle(page, 30);
  eq(sum(await counts(page)), 1000, 'two dice: 1,000 trials');
  ok(/of rolls with a sum of 7 against 16\.7% expected\.$/.test(await page.textContent('#sentence')), 'two dice: the sentence is about a sum of 7');
  eq(await page.$$eval('#chart rect[rx="2"]:not([width="9"])', n => n.length), 22, 'two dice: 11 x 2 bars');
  ok(/^\d \+ \d = \d+$/.test(await page.textContent('#lastResult')), 'two dice: the last result is shown as a sum');

  await pick(page, 'cards');
  eq(await labels(page), ['Hearts', 'Diamonds', 'Clubs', 'Spades'], 'cards by suit: four suits');
  eq(await cells(page, 1), ['25.0', '25.0', '25.0', '25.0'], 'cards by suit: 25.0 each');
  eq(await cells(page, 0), ['13/52', '13/52', '13/52', '13/52'], 'cards by suit: 13/52 each');
  await page.selectOption('#bySelect', 'colour'); await settle(page, 30);
  eq(await labels(page), ['Red', 'Black'], 'cards by colour');
  eq(await cells(page, 1), ['50.0', '50.0'], 'cards by colour: 50.0 and 50.0');
  await page.selectOption('#bySelect', 'face'); await settle(page, 30);
  eq(await labels(page), ['Face card', 'Other card'], 'cards by face');
  eq(await cells(page, 1), ['23.1', '76.9'], 'face card 23.1, other 76.9');
  eq(await cells(page, 0), ['12/52', '40/52'], 'face card 12/52, other 40/52');
  await page.click('[data-run="100"]'); await settle(page, 30);
  ok(/^[A-Z0-9]+ of (Hearts|Diamonds|Clubs|Spades)$/.test(await page.textContent('#lastResult')), 'cards: the last card is named');
  eq(sum(await counts(page)), 100, 'cards: 100 trials');
  await page.selectOption('#bySelect', 'colour'); await settle(page, 30);
  eq(await counts(page), [0, 0], 'changing what to look at starts over');

  await pick(page, 'die');
  eq(await cells(page, 1), Array(6).fill('16.7'), 'a d6 is 16.7 each');
  for (const [sides, exp] of [[4, '25.0'], [8, '12.5'], [12, '8.3']]) {
    await page.selectOption('#sidesSelect', String(sides)); await settle(page, 30);
    eq(await cells(page, 1), Array(sides).fill(exp), `a d${sides} is ${exp} each`);
  }
  await page.click('[data-run="100"]'); await settle(page, 30);
  eq(sum(await counts(page)), 100, 'a d12: 100 trials');
  ok(/^Rolled a \d+$/.test(await page.textContent('#lastResult')), 'a die: the last roll is shown');

  await pick(page, 'spinner');
  eq((await labels(page)).length, 4, 'the spinner starts with 4 sections');
  await page.fill('#sectorsInput', '8'); await page.dispatchEvent('#sectorsInput', 'change'); await settle(page, 30);
  eq(await cells(page, 1), Array(8).fill('12.5'), 'an 8-section spinner is 12.5 each');
  await page.fill('#sectorsInput', '40'); await page.dispatchEvent('#sectorsInput', 'change'); await settle(page, 30);
  eq(await page.inputValue('#sectorsInput'), '12', 'sections are capped at 12');
  eq((await labels(page)).length, 12, 'and the table has 12 rows');
  ok((await page.textContent('#deviceStatus')).includes('2 to 12'), 'and says why');
  await page.fill('#sectorsInput', '1'); await page.dispatchEvent('#sectorsInput', 'change'); await settle(page, 30);
  eq(await page.inputValue('#sectorsInput'), '2', 'and floored at 2');
  await page.fill('#sectorsInput', '3'); await page.dispatchEvent('#sectorsInput', 'change'); await settle(page, 30);
  await page.click('[data-run="1000"]'); await settle(page, 30);
  const sp = await page.textContent('#sentence');
  ok(/^After 1,000 trials: \d+(\.\d)?% of spins landing on \d+ against 33\.3% expected \(the furthest from expected, \d+(\.\d)? percentage points? away\)\.$/.test(sp), 'the spinner sentence names the furthest section: ' + sp);

  // arrows move through the device list (a native radio group)
  await page.focus('#deviceList input:checked');
  await page.keyboard.press('ArrowDown'); await settle(page, 30);
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'die', 'ArrowDown moves from the spinner to the die');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await settle(page, 30);
  ok(await page.$eval('#deviceList input:checked', n => n.value) === 'compound', 'and ArrowUp wraps back round to the last device, Two stages (the bag, then the cards, were last before)');

  eq(page.__errs, [], 'no page errors across the devices');
  await page.close();
}

// ---- Run N ------------------------------------------------------------------------------
{
  const page = await open();
  await page.fill('#runN', '37'); await page.click('#runNBtn'); await settle(page, 30);
  eq(sum(await counts(page)), 37, 'Run N: 37 trials');
  await page.fill('#runN', '5'); await page.press('#runN', 'Enter'); await settle(page, 30);
  eq(sum(await counts(page)), 42, 'Enter in the box runs it too, and trials add up');
  for (const bad of ['0', '1001', '2.5', '-3', '']) {
    await page.fill('#runN', bad); await page.click('#runNBtn'); await settle(page, 30);
    eq(sum(await counts(page)), 42, `Run N "${bad}" runs nothing`);
    ok((await page.textContent('#runStatus')).includes('1 to 1,000'), `and says what is allowed for "${bad}"`);
  }
  await page.fill('#runN', '1000'); await page.click('#runNBtn'); await settle(page, 30);
  eq(sum(await counts(page)), 1042, '1,000 is allowed');
  eq(await page.textContent('#runStatus'), '', 'and clears the message');

  // Space runs one; not while typing in a box, not on a button
  await page.click('#resetBtn');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Space'); await settle(page, 30);
  eq(sum(await counts(page)), 1, 'Space runs 1');
  await page.focus('#runN'); await page.keyboard.press('Space'); await settle(page, 30);
  eq(sum(await counts(page)), 1, 'Space in the Run N box types a space and runs nothing');
  await page.focus('#seedInput'); await page.keyboard.press('Space'); await settle(page, 30);
  eq(sum(await counts(page)), 1, 'nor in the seed box');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- the settings are stored, and nothing else ---------------------------------------------
{
  const page = await open();
  await pick(page, 'die'); await page.selectOption('#sidesSelect', '8');
  await page.click('[data-run="100"]'); await settle(page, 30);
  const st = await stored(page);
  eq(Object.keys(st), ['plab_settings_v1'], 'only plab_settings_v1 is stored');
  const saved = JSON.parse(st.plab_settings_v1);
  eq([saved.kind, saved.sides], ['die', 8], 'the device and its option');
  eq(Object.keys(saved), ['kind', 'sectors', 'sides', 'by', 'seeded', 'seed', 'printWhat', 'sections', 'colours', 'bagBack', 'cardsBack', 'cFirst', 'cSecond', 'cWithout', 'cEvent'], 'the settings are those fields (WM06\'s four, then WM07\'s four) and no count or result');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'die', 'the device comes back');
  eq(await page.inputValue('#sidesSelect'), '8', 'and its sides');
  eq((await labels(page)).length, 8, 'with 8 outcomes');
  eq(await page.textContent('#nLine'), 'Trials so far: 0', 'and the results do not');
  await page.close();
}
for (const bad of ['{"kind":"dragon","sectors":99,"sides":10,"seed":-4,"seeded":"yes","printWhat":"x"}', 'not json', '[]']) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  await page.addInitScript(b => { if (!sessionStorage.getItem('b')) { localStorage.setItem('plab_settings_v1', b); sessionStorage.setItem('b', '1'); } }, bad);
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'coin', `a damaged save (${bad.slice(0, 12)}…) opens on the coin`);
  eq(await page.$eval('#seeded', n => n.checked), false, 'with the seed off');
  eq(page.__errs, [], 'and no page error');
  await page.close();
}

// ---- the repeatable run ----------------------------------------------------------------------
{
  const page = await open();
  await page.check('#seeded'); await page.fill('#seedInput', '121'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
  await pick(page, 'twodice');
  await page.click('[data-run="1000"]'); await settle(page, 30);
  const a = await counts(page);
  const want = P.run({ kind: 'twodice' }, 1000, Rng.make(121));
  eq(a, want, 'a seeded run is the model\'s run for that seed');
  const st = JSON.parse((await stored(page)).plab_settings_v1);
  eq([st.seeded, st.seed, st.kind], [true, 121, 'twodice'], 'the seed and its switch are stored');
  await page.click('#resetBtn'); await page.click('[data-run="1000"]'); await settle(page, 30);
  eq(await counts(page), a, 'Reset and run again: the same counts');
  // pieces equal the whole
  await page.click('#resetBtn'); await page.click('[data-run="1"]'); await page.click('[data-run="100"]'); await page.fill('#runN', '899'); await page.click('#runNBtn'); await settle(page, 30);
  eq(await counts(page), a, '1 + 100 + 899 from one seed is the same 1,000');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#seeded', n => n.checked), true, 'after a reload the seed is still on');
  eq(await page.inputValue('#seedInput'), '121', 'with its number');
  await page.click('[data-run="1000"]'); await settle(page, 30);
  eq(await counts(page), a, 'a seeded run reproduces after a reload');
  await page.fill('#seedInput', '122'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
  eq(await counts(page), P.run({ kind: 'twodice' }, 0, Rng.make(1)), 'changing the seed starts over');
  await page.click('[data-run="1000"]'); await settle(page, 30);
  const b = await counts(page);
  eq(b, P.run({ kind: 'twodice' }, 1000, Rng.make(122)), 'seed 122 is the model\'s run for 122');
  ok(JSON.stringify(a) !== JSON.stringify(b), 'and is not seed 121\'s run');
  await page.fill('#seedInput', '-5'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
  eq(await page.inputValue('#seedInput'), '122', 'a bad seed is put back');
  ok((await page.textContent('#deviceStatus')).includes('whole number'), 'with a message');
  await page.uncheck('#seeded'); await settle(page, 30);
  await page.click('[data-run="1000"]'); await settle(page, 30);
  await page.click('#resetBtn'); await page.click('[data-run="1000"]'); await settle(page, 30);
  ok(JSON.stringify(await counts(page)) !== JSON.stringify(b), 'with the seed off two 1,000-trial runs are not the same run');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- the one-trial animation -----------------------------------------------------------------
for (const motion of ['no-preference', 'reduce']) {
  const page = await open({ motion, settings: { kind: 'spinner', sectors: 6 } });
  const angleOf = () => page.$eval('#wheel', w => { const m = /rotate\(([-\d.]+)deg\)/.exec(w.style.transform); return m ? Number(m[1]) : 0; });
  eq(await page.$eval('#wheel', w => getComputedStyle(w).transitionDuration), motion === 'reduce' ? '0s' : '0.8s', `${motion}: the spinner's transition`);
  let allLanded = true;
  for (let i = 0; i < 8; i++) {
    await page.click('[data-run="1"]'); await settle(page, 20);
    const sector = Number((await page.textContent('#lastResult')).replace('Landed on ', ''));
    const a = await angleOf();
    const at = (((((sector - 0.5) * 60 + a) % 360) + 360) % 360);
    if (!(at < 0.01 || at > 359.99)) { allLanded = false; console.log(`  sector ${sector}, angle ${a}, lands at ${at}`); }
  }
  ok(allLanded, `${motion}: the sector it landed on is under the pointer after every spin`);
  await page.click('[data-run="100"]'); await settle(page, 20);
  {
    const sector = Number((await page.textContent('#lastResult')).replace('Landed on ', ''));
    const a = await angleOf();
    const at = (((((sector - 0.5) * 60 + a) % 360) + 360) % 360);
    ok(at < 0.01 || at > 359.99, `${motion}: after 100 trials the wheel shows the last one`);
  }
  await pick(page, 'die'); await page.click('[data-run="1"]'); await settle(page, 20);
  eq(await page.$eval('#pic g', g => getComputedStyle(g).animationName), motion === 'reduce' ? 'none' : 'pl-pop', `${motion}: the die pops in or sits still`);
  await page.close();
}

// ---- printing ---------------------------------------------------------------------------------
{
  const page = await open({ settings: { kind: 'twodice', printWhat: 'results' } });
  await page.click('[data-run="1000"]'); await settle(page, 30);
  await page.click('#printBtn'); await settle(page, 50);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
  eq(await page.$$eval('#printArea .pl-sheet.pk-page', n => n.length), 1, 'one sheet');
  const t = await page.textContent('#printArea');
  ok(t.includes('results') && t.includes('Two dice, added together') && t.includes('Trials: 1,000'), 'the results sheet names the device and the trials');
  eq(await page.$$eval('#printArea table.pl-table tbody tr', n => n.length), 11, 'with an 11-row table');
  eq(await page.$$eval('#printArea .pl-chart svg', n => n.length), 1, 'and the chart');
  eq(await page.$$eval('#printArea [id]', n => n.map(x => x.id).filter(id => document.querySelectorAll('[id="' + id + '"]').length > 1).length), 0, 'no id is used twice between the screen and the sheet');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the results sheet is one page');
  eq(await page.$$eval('#printArea *', ns => ns.filter(n => getComputedStyle(n).overflow !== 'visible' && n.tagName !== 'svg' && !n.closest('svg')).map(n => n.tagName + '.' + n.className)), [], 'nothing on it clips');
  await page.emulateMedia({ media: 'screen' });
  eq(page.__errs, [], 'no page errors before the preview (its frame drops its style requests when it closes)');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
  ok(true, 'Preview pages opens the kit\'s preview');
  eq(await page.evaluate(() => window.__printCalls), 1, 'and does not print');
  await page.keyboard.press('Escape'); await settle(page, 100);

  await page.selectOption('#printWhat', 'tally'); await settle(page, 30);
  await page.click('#printBtn'); await settle(page, 50);
  eq(await page.$$eval('#printArea table.pl-tally tbody tr', n => n.length), 12, 'the tally sheet: eleven sums and a total row');
  const tt = await page.textContent('#printArea');
  ok(tt.includes('tally sheet') && tt.includes('Name:') && tt.includes('6/36 ≈ 16.7%') && tt.includes('1/2 = 50%') === false, 'it has the name line and each chance as a fraction and a percent');
  eq(await page.$$eval('#printArea .pl-chart', n => n.length), 0, 'no chart on a blank tally sheet');
  ok(!/\d{3,}/.test(await page.$$eval('#printArea .tallybox, #printArea .countbox', n => n.map(x => x.textContent).join(''))), 'and the tally and count boxes are empty');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the tally sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  eq(JSON.parse((await stored(page)).plab_settings_v1).printWhat, 'tally', 'what to print is a stored setting');

  // Ctrl+P presses no button
  const p2 = await open({ settings: { kind: 'coin' } });
  await p2.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  eq(await p2.$$eval('#printArea .pl-sheet', n => n.length), 1, 'Ctrl+P builds the sheet with no button pressed');
  await p2.close();
  await page.close();
}

// ---- WM06: the custom spinner, the bag of marbles, and draws without putting back ---------------------------------
const rowsOf = (page, box) => page.$$eval(`#${box} .editrow`, rs => rs.map(r => { const i = r.querySelectorAll('input'); return [i[0].value, Number(i[1].value)]; }));
const setRow = async (page, box, i, label, n) => {
  const r = (await page.$$(`#${box} .editrow`))[i];
  const ins = await r.$$('input');
  if (label !== null) { await ins[0].fill(label); await ins[0].dispatchEvent('change'); }
  if (n !== null) { await ins[1].fill(String(n)); await ins[1].dispatchEvent('change'); }
  await settle(page, 30);
};
// each wheel sector's angle in degrees, from its path "M cx cy L x0 y0 A R R 0 f 1 x1 y1 Z"
const sectorAngles = page => page.$$eval('#wheel path', ps => ps.map(p => {
  const m = p.getAttribute('d').match(/M([\d.-]+) ([\d.-]+) L([\d.-]+) ([\d.-]+) A[\d.-]+ [\d.-]+ 0 [01] 1 ([\d.-]+) ([\d.-]+) Z/).slice(1).map(Number);
  const a0 = Math.atan2(m[3] - m[1], m[2] - m[0]), a1 = Math.atan2(m[5] - m[1], m[4] - m[0]);
  return (((a1 - a0) * 180 / Math.PI) % 360 + 360) % 360;
}));
const SPIN3 = { kind: 'wspinner', sections: [{ label: 'Red', parts: 3 }, { label: 'Blue', parts: 1 }, { label: 'Green', parts: 4 }] };
{
  const page = await open();
  await pick(page, 'wspinner');
  eq(await labels(page), ['Red', 'Blue'], 'custom spinner: it opens as Red 3, Blue 1');
  eq(await cells(page, 0), ['3/4', '1/4'], 'custom spinner: the chances 3/4 and 1/4');
  eq(await cells(page, 1), ['75.0', '25.0'], 'custom spinner: expected 75.0 and 25.0');
  eq(await rowsOf(page, 'wsRows'), [['Red', 3], ['Blue', 1]], 'the editor shows the two sections');
  ok(await page.$eval('#optWS', n => !n.hidden) && await page.$eval('#optBag', n => n.hidden), 'only the spinner editor is open');
  eq(await page.$eval('#wsRows .editrow button', b => b.disabled), true, 'a spinner cannot go below two sections');
  await page.click('#wsAdd'); await settle(page, 30);
  eq(await rowsOf(page, 'wsRows'), [['Red', 3], ['Blue', 1], ['Section 3', 1]], 'Add a section: a third, named for its place');
  eq(await page.evaluate(() => document.activeElement.value), 'Section 3', 'and its name box has the focus');
  await setRow(page, 'wsRows', 2, 'Green', 4);
  eq(await labels(page), ['Red', 'Blue', 'Green'], 'the table follows the editor');
  eq(await cells(page, 0), ['3/8', '1/8', '4/8'], '3, 1 and 4 parts: 3/8, 1/8, 4/8');
  eq(await cells(page, 1), ['37.5', '12.5', '50.0'], 'expected 37.5, 12.5, 50.0');
  const ang = await sectorAngles(page);
  ok(ang.every((a, i) => Math.abs(a - [135, 45, 180][i]) < 0.3), `the wheel is drawn to size: ${ang.map(a => a.toFixed(1)).join(', ')} degrees for 3:1:4`);
  eq(await page.$$eval('#wheel text', t => t.map(x => x.textContent)), ['Red', 'Blue', 'Green'], 'each section carries its name');
  eq(await page.$$eval('#legend li', l => l.map(x => x.textContent)), ['Red: 3 parts of 8', 'Blue: 1 part of 8', 'Green: 4 parts of 8'], 'and the legend names the parts');
  // a clamp is put back in the box and said
  await setRow(page, 'wsRows', 1, null, 99);
  eq((await rowsOf(page, 'wsRows'))[1], ['Blue', 12], 'parts above 12 are put back to 12');
  ok((await page.textContent('#deviceStatus')).includes('1 to 12'), 'and the page says why');
  await setRow(page, 'wsRows', 1, 'red', 1);
  eq((await rowsOf(page, 'wsRows'))[1], ['red 2', 1], 'a repeated name (any case) is made different');
  await setRow(page, 'wsRows', 1, 'Blue', 1);
  // a name is text, never markup
  await setRow(page, 'wsRows', 0, '<b>x</b><img src=x onerror=alert(1)>', null);
  eq(await page.$eval('#wsRows .editrow input', i => i.value), '<b>x</b><img src=x o', 'a name is cut at 20 characters and stays text');
  eq(await page.$$eval('#stageArea b, #stageArea img, #optWS b, #optWS img, #legend b, #legend img', n => n.length), 0, 'no tag from a name reaches the page');
  await setRow(page, 'wsRows', 0, 'Red', null);
  // Add up to 8, then no more
  for (let i = 0; i < 6; i++) { if (!(await page.$eval('#wsAdd', b => b.disabled))) await page.click('#wsAdd'); }
  await settle(page, 30);
  eq((await rowsOf(page, 'wsRows')).length, 8, 'at most 8 sections');
  eq(await page.$eval('#wsAdd', b => b.disabled), true, 'and Add is then off');
  // remove back to three
  for (let i = 0; i < 5; i++) { await page.click('#wsRows .editrow:last-child button'); await settle(page, 20); }
  eq((await rowsOf(page, 'wsRows')).length, 3, 'Remove takes a section out');

  // runs: 100 trials add up; seeded = the model's run
  await page.click('[data-run="100"]'); await settle(page, 30);
  eq(sum(await counts(page)), 100, 'custom spinner: 100 trials');
  ok(/^Landed on (Red|Blue|Green)$/.test(await page.textContent('#lastResult')), 'the last result names the section');
  ok(/^After 100 trials: \d+(\.\d)?% of spins landing on (Red|Blue|Green) against (37\.5|12\.5|50)% expected \(the furthest/.test(await page.textContent('#sentence')), 'the sentence: ' + await page.textContent('#sentence'));
  const dev = P.normalize({ kind: 'wspinner', sections: await page.evaluate(() => JSON.parse(localStorage.plab_settings_v1).sections) });
  await page.check('#seeded'); await page.fill('#seedInput', '77'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
  await page.click('[data-run="1000"]'); await settle(page, 30);
  eq(await counts(page), P.run(dev, 1000, Rng.make(77)), 'a seeded custom-spinner run is the model\'s run');
  await page.uncheck('#seeded');
  // every spin ends with the section under the pointer
  await page.click('#resetBtn');
  let landed = true;
  for (let i = 0; i < 12; i++) {
    await page.click('[data-run="1"]'); await settle(page, 20);
    const name = (await page.textContent('#lastResult')).replace('Landed on ', '');
    const a = await page.$eval('#wheel', w => Number(/rotate\(([-\d.]+)deg\)/.exec(w.style.transform)[1]));
    const k = dev.sections.findIndex(x => x.label === name);
    const before = dev.sections.slice(0, k).reduce((q, x) => q + x.parts, 0), total = dev.sections.reduce((q, x) => q + x.parts, 0);
    const at = ((((before + dev.sections[k].parts / 2) / total * 360 + a) % 360) + 360) % 360;
    if (!(at < 0.01 || at > 359.99)) { landed = false; console.log(`  ${name}: angle ${a}, lands at ${at}`); }
  }
  ok(landed, 'the section it landed on is under the pointer after every spin');
  // stored, and back after a reload
  const saved = JSON.parse((await stored(page)).plab_settings_v1);
  eq(saved.sections, dev.sections, 'the sections are stored in plab_settings_v1 (labels and parts)');
  eq(saved.kind, 'wspinner', 'with the device');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'wspinner', 'a reloaded page restores the device');
  eq(await labels(page), ['Red', 'Blue', 'Green'], 'and its section names');
  eq(await cells(page, 0), ['3/8', '1/8', '4/8'], 'and its sizes');
  eq(await rowsOf(page, 'wsRows'), [['Red', 3], ['Blue', 1], ['Green', 4]], 'and the editor rows');
  eq(page.__errs, [], 'no page errors on the custom spinner');
  eq(page.__blocked, [], 'nothing fetched from off the site');
  await page.close();
}
// a damaged save of the new fields falls back to the defaults, not an error
{
  const page = await open({ settings: { kind: 'bag', colours: 'nope', sections: [1], bagBack: 'x', cardsBack: 0 } });
  eq(await labels(page), ['Red', 'Blue'], 'a damaged bag save opens as Red 6, Blue 4');
  eq(await cells(page, 0), ['6/10', '4/10'], 'with its chances');
  eq(await page.$eval('#bagBack', n => n.checked), true, 'and Put it back on');
  eq(page.__errs, [], 'no page error');
  await page.close();
}
{
  const page = await open();
  await pick(page, 'bag');
  eq(await labels(page), ['Red', 'Blue'], 'bag: it opens as Red 6, Blue 4');
  eq(await cells(page, 1), ['60.0', '40.0'], 'bag: expected 60.0 and 40.0');
  eq(await page.$eval('#bagBack', n => n.checked), true, 'Put it back is on by default');
  eq(await page.$eval('#deckLine', n => n.hidden), true, 'and with it on there is no bag count line');
  // make Red 4, Green 3, Gold 2, Blue 1
  await setRow(page, 'bagRows', 0, null, 4); await setRow(page, 'bagRows', 1, 'Blue', 1);
  await page.click('#bagAdd'); await page.click('#bagAdd'); await settle(page, 30);
  await setRow(page, 'bagRows', 2, 'Green', 3); await setRow(page, 'bagRows', 3, 'Gold', 2);
  eq(await rowsOf(page, 'bagRows'), [['Red', 4], ['Blue', 1], ['Green', 3], ['Gold', 2]], 'the bag editor holds four colours');
  eq(await labels(page), ['Red', 'Blue', 'Green', 'Gold'], 'the table has them');
  eq(await cells(page, 0), ['4/10', '1/10', '3/10', '2/10'], 'chances over 10');
  eq(await cells(page, 1), ['40.0', '10.0', '30.0', '20.0'], 'expected 40, 10, 30, 20');
  eq(await page.$$eval('#faceB circle', c => c.length), 10, 'the bag is drawn as 10 marbles');
  eq(await page.$$eval('#faceB circle[stroke-dasharray]', c => c.length), 0, 'none of them drawn out');
  eq(await page.textContent('#bagTotal'), 'Marbles in the bag: 10 (at most 100).', 'the total is shown');
  // clamps
  await setRow(page, 'bagRows', 0, null, 400);
  eq((await rowsOf(page, 'bagRows'))[0][1], 94, 'a count over 100 is capped, and the bag holds 100 at most (94 + 1 + 3 + 2 = 100)');
  await setRow(page, 'bagRows', 0, null, 4);
  await setRow(page, 'bagRows', 1, null, 0); await setRow(page, 'bagRows', 2, null, 0); await setRow(page, 'bagRows', 3, null, 0);
  ok((await rowsOf(page, 'bagRows')).filter(r => r[1] > 0).length >= 2, 'a bag keeps at least two colours with marbles');
  await setRow(page, 'bagRows', 0, null, 4); await setRow(page, 'bagRows', 1, null, 1); await setRow(page, 'bagRows', 2, null, 3); await setRow(page, 'bagRows', 3, null, 2);
  eq(await cells(page, 0), ['4/10', '1/10', '3/10', '2/10'], 'rebuilt: Red 4, Blue 1, Green 3, Gold 2');
  // put back (default): 100 draws can repeat and the counts add to 100
  await page.click('[data-run="100"]'); await settle(page, 30);
  eq(sum(await counts(page)), 100, 'put back: 100 draws');
  ok(/^Drew (Red|Blue|Green|Gold)$/.test(await page.textContent('#lastResult')), 'the last draw names the colour');
  // not put back
  await page.uncheck('#bagBack'); await settle(page, 30);
  eq(await counts(page), [0, 0, 0, 0], 'turning Put it back off starts over');
  eq(await page.textContent('#deckLine'), 'Left in the bag: 10 of 10', 'the bag count line: 10 of 10');
  eq(await page.textContent('#bagHint'), 'A marble drawn stays out. When the bag is empty it is refilled before the next draw.', 'and the hint says what happens');
  await page.fill('#runN', '10'); await page.click('#runNBtn'); await settle(page, 30);
  eq(await counts(page), [4, 1, 3, 2], 'ten draws without putting back take every marble exactly once: 4, 1, 3, 2');
  eq(await page.textContent('#deckLine'), 'Left in the bag: 0 of 10 (it refills on the next draw)', 'the bag is then empty');
  eq(await page.textContent('#refillNote'), '', 'and no refill is reported yet');
  eq(await page.$$eval('#faceB circle[stroke-dasharray]', c => c.length), 10, 'all ten marbles are shown as drawn out');
  eq(await page.$$eval('#legend li', l => l.map(x => x.textContent)), ['Red: 4 marbles (0 left)', 'Blue: 1 marble (0 left)', 'Green: 3 marbles (0 left)', 'Gold: 2 marbles (0 left)'], 'the legend counts what is left');
  await page.click('[data-run="1"]'); await settle(page, 30);
  eq(await page.textContent('#refillNote'), 'Bag refilled: all 10 marbles back in.', 'the next draw refills it and says so');
  eq(await page.textContent('#deckLine'), 'Left in the bag: 9 of 10', 'and 9 are left');
  await page.click('[data-run="100"]'); await settle(page, 30);
  eq(sum(await counts(page)), 111, '111 draws counted');
  eq(await page.textContent('#refillNote'), 'Bag refilled 10 times in this run.', '100 more draws from 9 left refill it 10 times');
  const c111 = await counts(page);
  eq(c111.map((x, i) => x - [4, 1, 3, 2][i] * 11).map(x => x >= -2 && x <= 2), [true, true, true, true], 'and after 111 draws every colour is within 2 of 11 bags\' worth (the last bag is part used)');
  // a seeded run is the model's run, deck and all
  await page.click('#resetBtn');
  await page.check('#seeded'); await page.fill('#seedInput', '5'); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
  await page.click('[data-run="100"]'); await page.click('[data-run="10"]'); await settle(page, 30);
  const bagDev = P.normalize({ kind: 'bag', replace: false, colours: await page.evaluate(() => JSON.parse(localStorage.plab_settings_v1).colours) });
  eq(await counts(page), P.run(bagDev, 110, Rng.make(5)), 'a seeded bag run without put-back is the model\'s run');
  await page.uncheck('#seeded');
  // the stored settings and a reload
  const saved = JSON.parse((await stored(page)).plab_settings_v1);
  eq([saved.kind, saved.bagBack, saved.colours], ['bag', false, [{ label: 'Red', count: 4 }, { label: 'Blue', count: 1 }, { label: 'Green', count: 3 }, { label: 'Gold', count: 2 }]], 'the bag (labels and counts) and the switch are stored');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  eq(await page.$eval('#deviceList input:checked', n => n.value), 'bag', 'a reloaded page restores the bag');
  eq(await cells(page, 0), ['4/10', '1/10', '3/10', '2/10'], 'its chances');
  eq(await page.$eval('#bagBack', n => n.checked), false, 'and Put it back off');
  eq(await page.textContent('#deckLine'), 'Left in the bag: 10 of 10', 'with a full bag (the draws are not stored)');
  eq(page.__errs, [], 'no page errors on the bag');
  await page.close();
}
{
  // cards: with put-back the old path is byte-identical; without it 52 draws are the whole deck
  const page = await open({ settings: { kind: 'cards', by: 'suit', seeded: true, seed: 121 } });
  await page.click('[data-run="1000"]'); await settle(page, 30);
  eq(await counts(page), [251, 238, 259, 252], 'cards put back: the seeded run is the one from before WM06');
  eq(await page.$eval('#deckLine', n => n.hidden), true, 'with no deck line');
  await page.uncheck('#cardsBack'); await settle(page, 30);
  eq(await page.textContent('#deckLine'), 'Left in the deck: 52 of 52', 'not put back: a full deck');
  eq(await page.textContent('#cardsHint'), 'A full 52-card deck. A card drawn stays out. When all 52 are gone the deck is shuffled back together before the next draw.', 'the hint says so');
  await page.fill('#runN', '52'); await page.click('#runNBtn'); await settle(page, 30);
  eq(await counts(page), [13, 13, 13, 13], '52 draws without putting back: 13 of each suit exactly');
  eq(await page.textContent('#deckLine'), 'Left in the deck: 0 of 52 (it refills on the next draw)', 'the deck is empty');
  await page.click('[data-run="1"]'); await settle(page, 30);
  eq(await page.textContent('#refillNote'), 'Deck refilled: all 52 cards back in.', 'then it is refilled, with a note');
  const st = JSON.parse((await stored(page)).plab_settings_v1);
  eq(st.cardsBack, false, 'the switch is stored');
  eq(page.__errs, [], 'no page errors on the cards');
  await page.close();
}
{
  // the sheets carry the device and its fractions
  const page = await open({ settings: { kind: 'bag', bagBack: false, colours: [{ label: 'Red', count: 4 }, { label: 'Blue', count: 1 }, { label: 'Green', count: 3 }, { label: 'Gold', count: 2 }], printWhat: 'results' } });
  await page.fill('#runN', '10'); await page.click('#runNBtn'); await settle(page, 30);
  await page.click('#printBtn'); await settle(page, 50);
  const t = await page.textContent('#printArea');
  ok(t.includes('Bag of 10 marbles (Red 4, Blue 1, Green 3, Gold 2), not put back'), 'the results sheet names the bag and its counts');
  ok(t.includes('4/10') && t.includes('3/10') && t.includes('Drawn without putting back'), 'with the fractions and the note that they are for a full bag');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the bag results sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  await page.selectOption('#printWhat', 'tally'); await settle(page, 30);
  await page.click('#printBtn'); await settle(page, 50);
  const tt = await page.textContent('#printArea');
  ok(tt.includes('4/10 ≈ 40%') === false && tt.includes('4/10 = 40%') && tt.includes('Gold'), 'the tally sheet lists each colour with its fraction');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the bag tally sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  await page.close();
  const p2 = await open({ settings: { kind: 'wspinner', sections: SPIN3.sections, printWhat: 'tally' } });
  await p2.click('#printBtn'); await settle(p2, 50);
  const t2 = await p2.textContent('#printArea');
  ok(t2.includes('Custom spinner with 3 sections (Red 3, Blue 1, Green 4)') && t2.includes('3/8 = 37.5%') && t2.includes('1/8 = 12.5%'), 'the custom spinner tally sheet: the device, the sizes and the fractions');
  await p2.emulateMedia({ media: 'print' });
  eq(await pdfOf(p2), 1, 'one page');
  await p2.close();
}
// text inside its container, at the sizes of the room, with the longest names the editors allow
const LONG = ['Strawberry Shortcake', 'Blueberry Cheesecake', 'Chocolate Fudge Sundae', 'Vanilla Bean Ice Cream', 'Peppermint Candy Cane', 'Lemon Meringue Pie', 'Pumpkin Spice Latte', 'Caramel Apple Crumble']
  .map((l, i) => ({ label: l.slice(0, 20), parts: [12, 1, 7, 3, 12, 5, 1, 12][i], count: [30, 5, 10, 15, 20, 10, 5, 5][i] }));
const CASES = [
  { name: 'custom spinner, 8 long names', settings: { kind: 'wspinner', sections: LONG.map(x => ({ label: x.label, parts: x.parts })) } },
  { name: 'bag, 6 long names, not put back', settings: { kind: 'bag', bagBack: false, colours: LONG.slice(0, 6).map(x => ({ label: x.label, count: x.count })) } },
  { name: 'bag of 100', settings: { kind: 'bag', colours: [{ label: 'Red', count: 50 }, { label: 'Blue', count: 50 }] } },
];
for (const [w, h] of [[360, 740], [1024, 768], [1280, 720], [1920, 1080]]) {
  for (const c of CASES) {
    const page = await open({ width: w, height: h, settings: c.settings });
    await page.click('[data-run="10"]'); await page.click('[data-run="1"]'); await settle(page, 60);
    const tag = `${w}x${h} ${c.name}`;
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(o.sw <= o.cw, `${tag}: no sideways scroll (${o.sw} in ${o.cw})`);
    // every editor row's controls sit inside the row and the card
    const rowBad = await page.$$eval('.editrow:not([hidden])', rs => rs.filter(r => r.offsetParent).flatMap(r => {
      const rr = r.getBoundingClientRect(), card = r.closest('.card').getBoundingClientRect();
      return [...r.children].filter(n => { const b = n.getBoundingClientRect(); return b.left < rr.left - 0.5 || b.right > rr.right + 0.5 || b.right > card.right + 0.5; }).map(n => n.tagName);
    }));
    eq(rowBad, [], `${tag}: every editor control is inside its row and card`);
    // the legend and the picture are inside the stage, off the controls
    const lay = await page.evaluate(() => {
      const box = n => n.getBoundingClientRect(), st = box(document.getElementById('stageArea'));
      const items = [...document.querySelectorAll('#legend li, #legend li span, #deckLine:not([hidden]), #refillNote, #lastResult, #pic svg')].filter(n => n.offsetParent || n.tagName === 'svg');
      const out = items.filter(n => { const b = box(n); return b.width && (b.left < st.left - 0.5 || b.right > st.right + 0.5); }).map(n => n.id || n.textContent.slice(0, 20));
      const legend = document.getElementById('legend'), ctrl = document.querySelector('.pl-controls');
      const l = box(legend), k = box(ctrl);
      const overlap = !legend.hidden && l.width && l.left < k.right - 0.5 && l.right > k.left + 0.5 && l.top < k.bottom - 0.5 && l.bottom > k.top + 0.5;
      const clipped = [...document.querySelectorAll('#legend li, #deckLine, #refillNote, .pl-sentence, .pl-n')].filter(n => n.offsetParent && n.scrollWidth > n.clientWidth + 1).map(n => n.id || n.className);
      return { out, overlap, clipped };
    });
    eq(lay.out, [], `${tag}: legend, counts and picture stay inside the stage`);
    eq(lay.overlap, false, `${tag}: the legend does not overlap the run controls`);
    eq(lay.clipped, [], `${tag}: no line of text is wider than its box`);
    // every name drawn on the wheel is inside the picture
    if (c.settings.kind === 'wspinner') {
      const bad = await page.$eval('#pic svg', svg => { const r = svg.getBoundingClientRect(); return [...svg.querySelectorAll('#wheel text')].filter(t => { const b = t.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1; }).map(t => t.textContent); });
      eq(bad, [], `${tag}: each name on the wheel is inside the picture`);
    }
    // the results table and chart still fit
    const tb = await page.$eval('#tableWrap', n => n.scrollWidth <= n.clientWidth + 1);
    if (w >= 1024) ok(tb, `${tag}: the results table fits its box`);
    if (w === 1280 || w === 1920) {
      await page.keyboard.press('f'); await settle(page, 200);
      const f = await page.evaluate(() => {
        const px = n => parseFloat(getComputedStyle(n).fontSize);
        const sel = ['#legend li:not([hidden])', '#nLine', '#deckLine:not([hidden])', '#sentence', '#refillNote'];
        return sel.map(s => { const n = document.querySelector(s); return n && n.offsetParent ? [s, px(n)] : null; }).filter(Boolean);
      });
      if (w === 1280) ok(f.every(([, p]) => p >= 24), `${tag} fullscreen: stage text is 24+ px (${f.map(([s, p]) => s.split(':')[0] + ' ' + p.toFixed(1)).join(', ')})`);
      const lay2 = await page.evaluate(() => {
        const st = document.getElementById('stageArea').getBoundingClientRect();
        return [...document.querySelectorAll('#legend li, #deckLine:not([hidden]), #refillNote, #sentence, #nLine')].filter(n => n.offsetParent && n.getBoundingClientRect().right > st.right + 0.5).map(n => n.id || n.textContent.slice(0, 20));
      });
      eq(lay2, [], `${tag} fullscreen: nothing runs out of the stage`);
      const ov = await page.evaluate(() => { const l = document.getElementById('legend').getBoundingClientRect(), k = document.querySelector('.pl-controls').getBoundingClientRect(); return l.width > 0 && l.left < k.right - 0.5 && l.right > k.left + 0.5 && l.top < k.bottom - 0.5 && l.bottom > k.top + 0.5; });
      eq(ov, false, `${tag} fullscreen: the legend does not overlap the run controls`);
      await page.keyboard.press('f'); await settle(page, 150);
    }
    eq(page.__errs, [], `${tag}: no page errors`);
    await page.close();
  }
}
{
  for (const dark of [false, true]) {
    for (const settings of [{ kind: 'wspinner', sections: SPIN3.sections }, { kind: 'bag', bagBack: false }]) {
      const page = await open({ dark, settings });
      await page.click('[data-run="10"]'); await settle(page, 50);
      eq((await a11yScan(page)).map(x => x.id), [], `axe: nothing serious on ${settings.kind} (${dark ? 'dark' : 'light'})`);
      await page.close();
    }
  }
}


// ---- layout: a phone, the projector sizes ---------------------------------------------------------
{
  const page = await open({ width: 360, height: 740, settings: { kind: 'twodice' } });
  await page.click('[data-run="1000"]'); await settle(page, 50);
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(o.sw <= o.cw, `360 px: no sideways scroll (${o.sw} wide in ${o.cw})`);
  await page.close();
}
{
  const page = await open({ width: 1280, height: 720, settings: { kind: 'twodice' } });
  await page.click('[data-run="1000"]'); await settle(page, 50);
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(o.sw <= o.cw, `1280 x 720: no sideways scroll (${o.sw} wide in ${o.cw})`);
  await page.keyboard.press('f'); await settle(page, 150);
  ok(await page.$eval('#stageArea', n => n.classList.contains('is-fullscreen')), 'F goes fullscreen');
  eq((await a11yScan(page)).map(x => x.id), [], 'axe: nothing serious in fullscreen');
  await page.keyboard.press('f'); await settle(page, 150);
  ok(!(await page.$eval('#stageArea', n => n.classList.contains('is-fullscreen'))), 'and F comes back');
  await page.close();
}

// ---- the chart's text is readable from the back of the room (the projector defect) --------------------------------------
// every <text> in the chart: its size in px as drawn (font-size x the svg's scale), and the box it occupies
const textSizes = (page, sel) => page.$eval(sel, svg => {
  const vb = svg.viewBox.baseVal, k = svg.getBoundingClientRect().width / vb.width;
  return { k, rotated: [...svg.querySelectorAll('text[transform]')].filter(t => /rotate\(-40/.test(t.getAttribute('transform'))).length,
    texts: [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, px: parseFloat(t.getAttribute('font-size')) * k, h: t.getBoundingClientRect().height, rot: /rotate/.test(t.getAttribute('transform') || '') })) };
});
for (const [w, h, min] of [[1280, 720, 16], [1920, 1080, 16]]) {
  for (const kind of ['twodice', 'coin']) {
    const page = await open({ width: w, height: h, settings: { kind } });
    await page.click('[data-run="1000"]'); await settle(page, 60);
    const m = await textSizes(page, '#chart svg');
    const smallest = Math.min(...m.texts.map(t => t.px));
    ok(smallest >= min, `${w}x${h} ${kind}: the smallest chart text is ${smallest.toFixed(1)} px, wants ${min}+`);
    ok(m.texts.filter(t => !t.rot).every(t => t.h >= min), `${w}x${h} ${kind}: every horizontal label is ${min}+ px tall (smallest ${Math.min(...m.texts.filter(t => !t.rot).map(t => t.h)).toFixed(1)})`);
    eq(m.rotated, 0, `${w}x${h} ${kind}: no tilted category labels`);
    // nothing in the chart runs off the picture
    const off = await page.$eval('#chart svg', svg => { const r = svg.getBoundingClientRect(); return [...svg.querySelectorAll('text')].filter(t => { const b = t.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1; }).map(t => t.textContent); });
    eq(off, [], `${w}x${h} ${kind}: no chart text outside the picture`);
    if (w === 1280) {
      const sw = await page.$eval('#tableWrap', n => ({ sw: n.scrollWidth, cw: n.clientWidth }));
      ok(sw.sw <= sw.cw, `1280x720 ${kind}: the results table fits its box with no sideways scroll (${sw.sw} in ${sw.cw})`);
      ok(await page.$eval('#tableWrap thead th:last-child', th => { const r = th.getBoundingClientRect(); return r.right <= innerWidth; }), `1280x720 ${kind}: the Difference column is on screen`);
    }
    if (kind === 'twodice') {
      await page.keyboard.press('f'); await settle(page, 200);
      const f = await textSizes(page, '#chart svg');
      ok(Math.min(...f.texts.map(t => t.px)) >= min, `${w}x${h} fullscreen: smallest chart text ${Math.min(...f.texts.map(t => t.px)).toFixed(1)} px`);
      ok(Math.min(...f.texts.map(t => t.px)) >= m.k * 0 + smallest - 0.5, `${w}x${h} fullscreen: the type is no smaller than outside it`);
      const sw2 = await page.$eval('#tableWrap', n => n.scrollWidth <= n.clientWidth);
      ok(sw2, `${w}x${h} fullscreen: the table fits`);
      await page.keyboard.press('f'); await settle(page, 150);
    }
    await page.close();
  }
}
{
  // paper: at least 8 pt (10.67 px at 96 dpi) once the sheet is 6.2 in wide
  const page = await open({ width: 1280, height: 720, settings: { kind: 'twodice' } });
  await page.click('[data-run="1000"]'); await settle(page, 40);
  await page.click('#printBtn'); await settle(page, 60);
  await page.emulateMedia({ media: 'print' }); await settle(page, 60);
  const m = await textSizes(page, '#printArea .pl-chart svg');
  const smallestPt = Math.min(...m.texts.map(t => t.px)) * 0.75;
  ok(smallestPt >= 8, `print: the smallest chart text is ${smallestPt.toFixed(1)} pt, wants 8+`);
  eq(m.rotated, 0, 'print: no tilted labels');
  await page.close();
}

// ---- axe: each device, light and dark, with 1,000 trials in ----------------------------------------------------
for (const dark of [false, true]) {
  for (const s of [{ kind: 'spinner', sectors: 12 }, { kind: 'die', sides: 12 }, { kind: 'coin' }, { kind: 'twodice' }, { kind: 'cards', by: 'suit' }]) {
    const page = await open({ dark, settings: s, width: 1920, height: 1080 });
    await page.click('[data-run="1000"]'); await settle(page, 60);
    eq((await a11yScan(page)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, ${s.kind} after 1,000 trials`);
    eq(page.__errs, [], `no page errors, ${dark ? 'dark' : 'light'}, ${s.kind}`);
    await page.close();
  }
}

await browser.close();
server.close();
console.log(`smoke-probability-lab: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

