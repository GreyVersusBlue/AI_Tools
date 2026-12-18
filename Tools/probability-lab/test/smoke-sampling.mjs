// smoke-sampling.mjs — 121 Probability Lab, WM08: the "Sampling" tab (hidden bag, samples, dot plot, Reveal), in Chromium.
//
//   node Tools/probability-lab/test/smoke-sampling.mjs   (npm run test:probability-lab-sampling)
//
// Pins: a first visit stores nothing; the Sampling tab opens by click and by arrow keys and the Run trials panel hides;
// the spec's example, 30% of 1,000 taken in 20 samples of 25: 20 dots on the plot, the bag line hides the percent until
// Reveal, and Reveal shows 30% (300 red) and draws the bag's line; the percent is typed into a masked box, is in no storage
// and no link, and plab_sampling_v1 holds only the bag size and the sample size (a reload restores them and fills a new
// bag); a seeded run matches the model (Rng.make + ProbSample: the bag, every sample, the dots' stacks); a new sample size
// clears the dots; the plot stops at 200 samples; Space takes a sample on this tab only; the student recording sheet is a
// table for 10 samples, a blank axis and "my estimate", the teacher copy has the dots and the percent only after Reveal,
// each one page as a PDF (print() stubbed; the preview dialog opens and does not print).
// Layout: every text of the plot sits inside it and each dot inside the picture, nothing leaves the stage, no sideways
// scroll, at 1280x720, 1920x1080, 1024x768 and 360 px (run once under each font set); fullscreen at 1280x720 the type is
// at least 24 px; axe finds nothing serious, light and dark.
//
// Port 10440. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10440;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/121-probability-lab.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/rng.js', 'Tools/probability-lab/pl-sample.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const S = ctx.ProbSample, Rng = ctx.Rng;

const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && !sessionStorage.getItem('sm-seeded')) {
      localStorage.setItem('plab_sampling_v1', JSON.stringify(settings));
      sessionStorage.setItem('sm-seeded', '1');
    }
  }, [!!opts.dark, opts.settings || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  if (opts.tab !== false) await page.click('#tabSample');
  await settle(page, 100);
  return page;
}
const dots = page => page.$$eval('#smPlot circle.sm-dot', n => n.length);
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('plab_sampling_v1') || 'null'));
const take = async (page, id, times = 1) => { for (let i = 0; i < times; i++) await page.click(id); await settle(page, 40); };
const setSeed = async (page, seed) => { await page.check('#smSeeded'); await page.fill('#smSeed', String(seed)); await page.dispatchEvent('#smSeed', 'change'); await settle(page, 40); };
const modelRun = (seed, size, n, count) => {
  const rng = Rng.make(seed), pop = S.pick(size, rng), reds = [];
  for (let i = 0; i < count; i++) reds.push(S.sample(pop, n, rng));
  return { pop, reds, pcts: reds.map(r => S.percent(r, n)) };
};

// ---- the spec's example: 30% of 1,000, 20 samples of 25 ----------------------------------------------------------------
{
  const page = await open({ tab: false });
  eq(await stored(page), null, 'a first visit stores nothing');
  eq([await page.$eval('#samplePanel', n => n.hidden), await page.$eval('#runPanel', n => n.hidden)], [true, false], 'the page opens on Run trials');
  await page.click('#tabSample'); await settle(page, 60);
  eq([await page.$eval('#samplePanel', n => n.hidden), await page.$eval('#runPanel', n => n.hidden)], [false, true], 'the Sampling tab shows its panel and hides the other');
  eq(await stored(page), null, 'opening the tab stores nothing');
  eq([await page.$eval('#smSize', n => n.value), await page.$eval('#smN', n => n.value)], ['1000', '25'], 'a bag of 1,000 and samples of 25 to start');
  eq(await page.$eval('#smPct', n => n.type), 'password', 'the percent is typed into a masked box');
  await page.check('#smPickSet'); await settle(page, 30);
  await page.fill('#smPct', '30'); await page.click('#smNew'); await settle(page, 40);
  eq(await page.textContent('#smBag'), 'The bag holds 1,000 marbles. Percent red: hidden until Reveal.', 'the bag line hides the percent');
  eq(await dots(page), 0, 'no dots yet');
  await take(page, '#smTake10', 2);
  eq(await dots(page), 20, '20 samples make 20 dots');
  ok(/^Sample 20: \d+ red out of 25 = [\d.]+%$/.test(await page.textContent('#smLast')), 'the last sample is named: ' + await page.textContent('#smLast'));
  const estimate = await page.textContent('#smEstimate');
  ok(/^20 samples of 25 marbles\. Middle of the dots: median [\d.]+%, mean [\d.]+%\. Lowest [\d.]+%, highest [\d.]+%\.$/.test(estimate), 'the estimate line: ' + estimate);
  const pre = await page.evaluate(() => ({ html: document.body.innerHTML, url: location.href, ls: JSON.stringify(localStorage), ss: JSON.stringify(sessionStorage) }));
  ok(!/300 (are )?red|30% red|"pct"|"red"/.test(pre.html + pre.ls + pre.ss), 'before Reveal the percent is nowhere in the page, storage or session');
  eq(pre.url.includes('?'), false, 'no link parameter');
  eq(await page.$$eval('.sm-mark', n => n.length), 0, 'no bag line on the plot');
  eq(await page.$eval('#smReveal', n => n.disabled), false, 'Reveal is ready');
  await page.click('#smReveal'); await settle(page, 60);
  ok(/^Revealed: 30% of the 1,000 marbles are red \(300 red\)\./.test(await page.textContent('#smRevealed')), 'Reveal shows 30%: ' + await page.textContent('#smRevealed'));
  eq(await page.textContent('#smBag'), 'The bag holds 1,000 marbles. 300 are red: 30% red.', 'and the bag line says 300 are red');
  eq(await page.$$eval('.sm-mark', n => n.length), 1, 'the bag\'s line is on the plot');
  eq(await page.$eval('#smReveal', n => n.disabled), true, 'Reveal is spent');
  eq(await dots(page), 20, 'still 20 dots');
  // the plot's dots sit where the model says: the same bins, the same stacks
  const st = await stored(page);
  eq(st, null, 'settings nobody changed are not stored');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- settings restore; a reload fills a new bag; the tab does not store ---------------------------------------------------
{
  const page = await open();
  await page.fill('#smSize', '2500'); await page.dispatchEvent('#smSize', 'change');
  await page.fill('#smN', '40'); await page.dispatchEvent('#smN', 'change'); await settle(page, 40);
  eq(await stored(page), { size: 2500, n: 40 }, 'the sizes are stored');
  await take(page, '#smTake10');
  eq(await dots(page), 10, '10 dots');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await page.click('#tabSample'); await settle(page, 80);
  eq([await page.$eval('#smSize', n => n.value), await page.$eval('#smN', n => n.value)], ['2500', '40'], 'a reload restores the sizes');
  eq(await dots(page), 0, 'and starts a new bag with no dots');
  await page.fill('#smSize', '50'); await page.dispatchEvent('#smSize', 'change'); await settle(page, 30);
  eq(await page.$eval('#smSize', n => n.value), '100', 'a bag under 100 is lifted to 100');
  ok(/100 to 10,000/.test(await page.textContent('#smStatus')), 'and the status says the range');
  await page.fill('#smN', '3'); await page.dispatchEvent('#smN', 'change'); await settle(page, 30);
  eq(await page.$eval('#smN', n => n.value), '5', 'a sample under 5 is lifted to 5');
  await page.close();
  const p2 = await open({ settings: { size: 'x', n: 9999, pct: 40 } });
  eq([await p2.$eval('#smSize', n => n.value), await p2.$eval('#smN', n => n.value)], ['1000', '100'], 'junk stored settings fall back (size) or clamp (n)');
  await p2.close();
}

// ---- seeded: the page equals the model --------------------------------------------------------------------------------------
{
  const page = await open();
  await setSeed(page, 7);
  await take(page, '#smTake10', 2);
  const m = modelRun(7, 1000, 25, 20);
  eq(await dots(page), 20, 'seed 7: 20 dots');
  const want = `Sample 20: ${m.reds[19]} red out of 25 = ${S.fmt(m.pcts[19])}%`;
  eq(await page.textContent('#smLast'), want, 'the last sample equals the model\'s');
  const e = S.estimate(m.pcts);
  ok((await page.textContent('#smEstimate')).includes(`median ${S.fmt(e.median)}%, mean ${S.fmt(e.mean)}%`), 'the median and mean equal the model\'s');
  // stacks: the number of dots at each x equals the model's bin counts
  const b = S.bins(m.pcts);
  const cols = await page.$$eval('#smPlot circle.sm-dot', n => n.map(c => Number(c.getAttribute('cx'))));
  const per = {}; cols.forEach(c => { per[c] = (per[c] || 0) + 1; });
  eq(Object.values(per).sort((x, y) => x - y), b.filter(v => v > 0).sort((x, y) => x - y), 'the stacks on the plot are the model\'s bins');
  await page.click('#smReveal'); await settle(page, 40);
  ok((await page.textContent('#smBag')).includes(`${S.fmt(m.pop.pct)}% red`), `Reveal shows the model's bag, ${S.fmt(m.pop.pct)}%`);
  // a new bag with the same seed repeats the run
  await page.click('#smNew'); await take(page, '#smTake10', 2);
  eq(await page.textContent('#smLast'), want, 'Fill a new bag with the same seed repeats the samples');
  await page.close();
}

// ---- clear, new sample size, the 200 cap, Space, keys -------------------------------------------------------------------------
{
  const page = await open();
  await take(page, '#smTake10');
  await page.fill('#smN', '30'); await page.dispatchEvent('#smN', 'change'); await settle(page, 40);
  eq(await dots(page), 0, 'a new sample size clears the dots');
  ok(/cleared/.test(await page.textContent('#smStatus')), 'and says so');
  await take(page, '#smTake1', 3);
  eq(await dots(page), 3, 'Take a sample adds one dot');
  await page.click('#smClear'); await settle(page, 30);
  eq(await dots(page), 0, 'Clear the dots empties the plot');
  eq(await page.$eval('#smClear', n => n.disabled), true, 'and is then disabled');
  await page.click('#smStage'); await page.keyboard.press(' '); await settle(page, 40);
  eq(await dots(page), 1, 'Space takes a sample');
  await take(page, '#smTake10', 20);
  eq(await dots(page), 200, 'the plot stops at 200 samples');
  await page.click('#smTake10'); await settle(page, 40);
  eq(await dots(page), 200, 'a 201st is refused');
  ok(/200 samples/.test(await page.textContent('#smStatus')), 'with a message');
  // keys on the tabs
  await page.focus('#tabSample'); await page.keyboard.press('ArrowLeft'); await settle(page, 40);
  eq([await page.$eval('#runPanel', n => n.hidden), await page.$eval('#tabRun', n => n.getAttribute('aria-selected'))], [false, 'true'], 'ArrowLeft goes back to Run trials');
  const before = await page.textContent('#nLine');
  await page.click('#stageArea'); await page.keyboard.press(' '); await settle(page, 40);
  ok((await page.textContent('#nLine')) !== before, 'Space runs a trial on Run trials');
  await page.keyboard.press('ArrowRight'); await settle(page, 20);
  await page.focus('#tabRun'); await page.keyboard.press('ArrowRight'); await settle(page, 40);
  eq(await dots(page), 200, 'Space on Run trials took no sample');
  await page.close();
}

// ---- print ---------------------------------------------------------------------------------------------------------------------
{
  const page = await open();
  await page.check('#smPickSet'); await page.fill('#smPct', '30'); await page.click('#smNew');
  await take(page, '#smTake10', 2);
  await page.click('#smPrint'); await settle(page, 60);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print calls print()');
  eq(await page.$$eval('#printArea tbody tr', n => n.length), 10, 'the recording sheet has a table for 10 samples');
  eq(await page.$$eval('#printArea circle', n => n.length), 0, 'and a blank axis (no dots)');
  ok(/My estimate/.test(await page.textContent('#printArea')), 'and "My estimate"');
  ok(!/300|Bag: \d|[Rr]evealed/.test(await page.textContent('#printArea')), 'the students\' sheet does not give the percent away');
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'the recording sheet is one page as a PDF');
  await page.selectOption('#smPrintWhat', 'teacher'); await page.click('#smPrint'); await settle(page, 60);
  eq(await page.$$eval('#printArea circle.sm-dot', n => n.length), 20, 'the teacher copy has this run\'s 20 dots');
  { const bag = await page.textContent('#printArea .pl-meta'); ok(/not revealed yet/.test(bag) && !/\d+ red =|300/.test(bag), 'and holds the percent back before Reveal: ' + bag); }
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'the teacher copy is one page');
  await page.click('#smReveal'); await page.click('#smPrint'); await settle(page, 60);
  ok(/300 red = 30% red/.test(await page.textContent('#printArea')), 'after Reveal the teacher copy gives 30%');
  eq(await page.$$eval('#printArea .sm-mark', n => n.length), 1, 'with the bag\'s line');
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'one page after Reveal');
  await take(page, '#smTake10', 19);
  await page.click('#smPrint'); await settle(page, 60);
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 1, 'one page with 200 samples');
  await page.click('#smPreview'); await settle(page, 200);
  ok(await page.$('dialog[open], .pk-preview, [data-pk-preview]') !== null, 'Preview pages opens the kit\'s dialog');
  const calls = await page.evaluate(() => window.__printCalls);
  eq(calls, 4, 'and does not print (4 Print clicks)');
  eq(page.__errs, [], 'no page errors in print');
  await page.close();
}

// ---- layout ----------------------------------------------------------------------------------------------------------------------
const fits = page => page.evaluate(() => {
  const bad = [], stage = document.getElementById('smStage').getBoundingClientRect();
  const svg = document.querySelector('#smPlot svg'), vb = svg.viewBox.baseVal, sr = svg.getBoundingClientRect(), scale = sr.width / vb.width;
  let minPx = 1e9, minText = '';
  for (const t of svg.querySelectorAll('text')) {
    const b = t.getBBox(), fz = parseFloat(t.getAttribute('font-size')) * scale;
    if (fz < minPx) { minPx = fz; minText = t.textContent; }
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > vb.width + 0.5 || b.y + b.height > vb.height + 0.5) bad.push('text outside the picture: ' + t.textContent);
  }
  let outside = 0;
  for (const c of svg.querySelectorAll('circle')) { const r = Number(c.getAttribute('r')), x = Number(c.getAttribute('cx')), y = Number(c.getAttribute('cy')); if (x - r < -0.5 || x + r > vb.width + 0.5 || y - r < -0.5 || y + r > vb.height + 0.5) outside++; }
  if (outside) bad.push(outside + ' dots outside the picture');
  const labels = [...svg.querySelectorAll('text.sm-txt')].filter(t => !t.classList.contains('sm-marktxt') && t.textContent !== 'Percent red in the sample').map(t => t.getBoundingClientRect());
  labels.sort((a, b) => a.left - b.left);
  for (let i = 1; i < labels.length; i++) if (labels[i].left < labels[i - 1].right - 0.5) bad.push('axis labels overlap');
  for (const n of document.querySelectorAll('#smStage *')) {
    const r = n.getBoundingClientRect();
    if (r.width && (r.right > stage.right + 1 || r.left < stage.left - 1) && !n.closest('svg')) bad.push('leaves the stage: ' + n.tagName + '#' + n.id + '.' + n.className);
    if (n.children.length === 0 && n.textContent.trim() && !n.closest('svg') && n.scrollWidth > n.clientWidth + 1) bad.push('text clipped: ' + n.id + n.className);
  }
  const sw = document.documentElement.scrollWidth, cw = document.documentElement.clientWidth;
  return { bad, minPx, minText, sideways: sw > cw };
});
const STATE = { size: 10000, n: 100 };
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  for (const samples of [0, 3, 60]) {
    const page = await open({ settings: STATE, width: w, height: h });
    await page.check('#smPickSet'); await page.fill('#smPct', '47'); await page.click('#smNew');
    if (samples) { await take(page, '#smTake10', Math.floor(samples / 10)); if (samples % 10) await take(page, '#smTake1', samples % 10); }
    if (samples === 60) await page.click('#smReveal');
    await settle(page, 80);
    const f = await fits(page);
    eq(f.bad, [], `${w}x${h}, ${samples} samples: every text and dot inside its box`);
    eq(f.sideways, false, `${w}x${h}, ${samples} samples: no sideways scroll`);
    await page.close();
  }
}
{
  const page = await open({ settings: { size: 1000, n: 25 }, width: 1280, height: 720 });
  await page.check('#smPickSet'); await page.fill('#smPct', '30'); await page.click('#smNew');
  await take(page, '#smTake10', 2); await page.click('#smReveal'); await settle(page, 40);
  await page.focus('#smTake1'); await page.keyboard.press('f'); await settle(page, 300);
  const f = await fits(page);
  eq(f.bad, [], 'fullscreen 1280x720: every text and dot inside its box');
  ok(f.minPx >= 24, `fullscreen 1280x720: the smallest plot text is ${f.minPx.toFixed(1)} px ("${f.minText}"), wants 24+`);
  const sizes = await page.evaluate(() => ['smBag', 'smLast', 'smEstimate', 'smRevealed', 'smTake1', 'smTake10', 'smClear', 'smReveal'].map(id => [id, parseFloat(getComputedStyle(document.getElementById(id)).fontSize)]));
  ok(sizes.every(([, s]) => s >= 24 - 0.5), 'fullscreen 1280x720: the type is 24+ px: ' + JSON.stringify(sizes));
  await page.keyboard.press('Escape'); await settle(page, 150);
  await page.close();
}

// ---- axe ---------------------------------------------------------------------------------------------------------------------
for (const dark of [false, true]) {
  const page = await open({ dark, width: 1920, height: 1080 });
  await page.check('#smPickSet'); await page.fill('#smPct', '30'); await page.click('#smNew');
  await take(page, '#smTake10', 3); await page.click('#smReveal'); await settle(page, 60);
  eq((await a11yScan(page)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, Sampling tab after Reveal`);
  eq(page.__errs, [], `no page errors, ${dark ? 'dark' : 'light'}`);
  await page.close();
}

await browser.close();
server.close();
console.log(`smoke-sampling: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
