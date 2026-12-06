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
  eq(await page.$$eval('#deviceList input[type="radio"]', n => n.length), 5, 'five devices as one radio group');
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
  ok(await page.$eval('#deviceList input:checked', n => n.value) === 'cards', 'and ArrowUp wraps back round to the cards');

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
  eq(Object.keys(saved), ['kind', 'sectors', 'sides', 'by', 'seeded', 'seed', 'printWhat'], 'the settings are those fields and no count or result');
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

