// smoke-climograph.mjs - the page of 129 Climograph & Population Pyramid Builder (H18), driven in Chromium.
//
//   node Tools/climograph-pyramid-builder/test/smoke-climograph.mjs   (npm run test:climograph-smoke)
//
// Pins: a first visit stores nothing and shows an empty message; each of the 5 sample climographs and 3 sample
// pyramids loads in one click (12 hatched bars and a 12-point line; 17 age groups), prints its source under the chart,
// has a role=img SVG with a title and desc and a data table beside it, and downloads an SVG that is the one on screen;
// every <text> in the chart is 16 px or more as RENDERED at 1280x720 (viewBox scale times font-size), light and dark,
// and at 1920x1080; eleven months is refused with the missing month named and a bad line by its number; the
// Southern Hemisphere box starts the months in July; Undo brings back what a sample replaced; the dry-month shading
// follows its number; the blank sheets draw no data; a saved dataset saves, loads and deletes; what is on the page
// (and only that) is stored; printing (print() stubbed): each sheet is one PDF page, Preview pages opens the kit's
// dialog and does not print, Ctrl+P builds the sheet; 360 px has no sideways scroll; axe finds nothing serious.
// Nothing was printed on paper.
//
// Port 9040. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';

const PORT = 9040;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/129-climograph-pyramid-builder.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const cut = v => { const t = JSON.stringify(v); return t.length > 240 ? t.slice(0, 240) + '...' : t; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${cut(a)}, want ${cut(b)})`);
/* two long strings: the first place they differ */
const same = (a, b, m) => { if (a === b) return ok(true, m); let i = 0; while (i < a.length && a[i] === b[i]) i++; return ok(false, `${m} (differ at ${i}: ...${a.slice(Math.max(0, i - 40), i + 60)}  vs  ...${b.slice(Math.max(0, i - 40), i + 60)})`); };
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  page.__errs = [];
  page.on('pageerror', e => page.__errs.push(String(e)));
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed && !sessionStorage.getItem('cpb-seeded')) { for (const k in seed) localStorage.setItem(k, seed[k]); sessionStorage.setItem('cpb-seeded', '1'); }
  }, [!!opts.dark, opts.seed || null]);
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
const pdfOf = async page => pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
/* the smallest rendered font in the chart: font-size in the SVG times how much the SVG is scaled on screen */
const minRendered = page => page.evaluate(() => {
  const svg = document.querySelector('#chart svg');
  const vb = svg.viewBox.baseVal.width, shown = svg.getBoundingClientRect().width;
  const sizes = [...svg.querySelectorAll('text')].map(t => parseFloat(t.getAttribute('font-size')) * shown / vb);
  return { min: Math.min(...sizes), n: sizes.length, scale: shown / vb };
});
/* the markup the browser makes of a file's text: both sides through the same serializer */
const asDom = (page, text) => page.evaluate(t => { const d = document.createElement('div'); d.innerHTML = t; return d.innerHTML; }, text);
const loadSample = async (page, kind, id) => {
  await page.check(`input[name="kind"][value="${kind}"]`); await settle(page, 30);
  await page.selectOption('#sampleSelect', id); await page.click('#sampleBtn'); await settle(page, 60);
};

// ---- a first visit --------------------------------------------------------------------
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  ok((await page.textContent('#chart')).includes('Paste data or load a sample'), 'it shows the empty message');
  ok(await page.$eval('#pngBtn', b => b.disabled) && await page.$eval('#printBtn', b => b.disabled), 'download and print wait for a chart');
  eq(await page.$$eval('#sampleSelect option', o => o.map(x => x.value)), ['phoenix', 'seattle', 'miami', 'mumbai', 'sydney', 'hilo', 'sacramento', 'minneapolis', 'utqiagvik'], 'nine sample climographs');
  await page.close();
}

// ---- every sample: one click, the chart, the source, the table, the SVG ---------------
{
  const page = await open();
  const clim = { phoenix: 'Phoenix, Arizona', seattle: 'Seattle, Washington', miami: 'Miami, Florida', mumbai: 'Mumbai, India', sydney: 'Sydney, Australia', hilo: 'Hilo, Hawaii', sacramento: 'Sacramento, California', minneapolis: 'Minneapolis, Minnesota', utqiagvik: 'Utqiaġvik, Alaska' };
  for (const [id, place] of Object.entries(clim)) {
    await loadSample(page, 'climograph', id);
    const svgText = await page.$eval('#chart', n => n.innerHTML);
    ok(svgText.includes(place), `${id}: the title is ${place}`);
    eq(await page.$$eval('#chart rect[fill^="url(#cpbch)"]', n => n.length), 13, `${id}: 12 hatched bars (and the legend swatch)`);
    eq((await page.$eval('#chart polyline', n => n.getAttribute('points'))).split(' ').length, 12, `${id}: a 12-point temperature line`);
    ok(/NOAA NCEI|Bureau of Meteorology|India Meteorological/.test(await page.$eval('#chart', n => n.textContent)), `${id}: the source is printed under the chart`);
    eq(await page.$$eval('#tableWrap tbody tr', n => n.length), 12, `${id}: a 12-row data table`);
    eq(await page.$eval('#chart svg', n => n.getAttribute('role')), 'img', `${id}: role=img`);
    ok((await page.$eval('#chart svg desc', n => n.textContent)).startsWith('Climograph:'), `${id}: a generated desc`);
    const file = await downloadText(page, '#svgBtn');
    same(await asDom(page, file), svgText, `${id}: the downloaded SVG is the one on the page`);
  }
  await loadSample(page, 'climograph', 'sydney');
  eq(await page.inputValue('#cTempUnit'), 'C', 'Sydney sets °C'); eq(await page.inputValue('#cPrecipUnit'), 'mm', 'and mm');
  ok(await page.isChecked('#cSouth'), 'and the Southern Hemisphere box');
  const letters = await page.$$eval('#chart text[font-weight="600"]', n => n.map(t => t.textContent).join(''));
  eq(letters, 'JASONDJFMAMJ', 'the months start in July');
  eq(await page.$$eval('#tableWrap tbody th', n => n.map(x => x.textContent)[0]), 'Jul', 'and so does the table');
  await page.uncheck('#cSouth'); await settle(page, 50);
  eq(await page.$$eval('#chart text[font-weight="600"]', n => n.map(t => t.textContent).join('')), 'JFMAMJJASOND', 'unticking it starts in January');

  const pyr = { usa: 'United States, 2020 Census', japan: 'Japan, 2020 estimate', nigeria: 'Nigeria, 2020 estimate', india: 'India, 2020 estimate', 'model-1': 'Stage 1 model (not a country)' };
  for (const [id, name] of Object.entries(pyr)) {
    await loadSample(page, 'pyramid', id);
    const svgText = await page.$eval('#chart', n => n.innerHTML);
    ok(svgText.includes(name), `${id}: the title`);
    eq(await page.$$eval('#chart text[font-weight="600"]', n => n.map(t => t.textContent).filter(t => /^\d/.test(t)).length), 17, `${id}: 17 age groups`);
    ok(/Census Bureau|United Nations|A model/.test(await page.$eval('#chart', n => n.textContent)), `${id}: the source is printed`);
    eq(await page.$$eval('#tableWrap tbody tr', n => n.length), 17, `${id}: a 17-row table`);
    same(await asDom(page, await downloadText(page, '#svgBtn')), svgText, `${id}: the downloaded SVG is the one on the page`);
    const w = await page.$$eval('#chart rect[fill="#1f4e79"]', n => n.map(r => +r.getAttribute('width')));
    ok(w.length >= 17 && w.every(x => x > 0), `${id}: every left bar has a width`);
  }
  // mirrored and on one scale: Japan's 0-4 male bar against its female one (2,375,245 to 2,254,227)
  await page.selectOption('#sampleSelect', 'japan'); await page.click('#sampleBtn'); await settle(page, 60);
  const bars = await page.evaluate(() => {
    const L = [...document.querySelectorAll('#chart rect[fill="#1f4e79"]')].slice(1).map(r => +r.getAttribute('width'));
    const R = [...document.querySelectorAll('#chart rect[fill^="url(#cpbpr)"]')].slice(1).map(r => +r.getAttribute('width'));
    return { L: L[0], R: R[0] };
  });
  ok(Math.abs(bars.L / bars.R - 2375245 / 2254227) < 0.01, `Japan's 0-4 bars keep the 2,375,245 : 2,254,227 ratio (${(bars.L / bars.R).toFixed(4)})`);
  await page.selectOption('#pType', 'percent'); await settle(page, 30);
  ok(await page.$eval('#pShowBox', n => n.hidden), 'a table of percents hides "draw the bars as"');
  await page.selectOption('#pType', 'counts');
  await page.selectOption('#pShow', 'counts'); await settle(page, 30);
  ok((await page.$eval('#chart', n => n.textContent)).includes('Number of people'), 'counts mode says "Number of people"');
  ok(/\d+M/.test(await page.$eval('#chart', n => n.textContent)), 'with ticks in millions');
  await page.selectOption('#pShape', 'growing quickly'); await settle(page, 30);
  // the caption may now wrap (the stage line comes first, WH20), so read it as the words the chart's texts make together
  ok((await page.$$eval('#chart text', n => n.map(t => t.textContent).join(' '))).includes('Shape of this pyramid: growing quickly'), "the teacher's shape caption is printed");
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- type sizes as rendered ---------------------------------------------------------------
for (const [w, h, dark] of [[1280, 720, false], [1280, 720, true], [1920, 1080, false]]) {
  const page = await open({ width: w, height: h, dark });
  for (const [kind, id] of [['climograph', 'miami'], ['climograph', 'sydney'], ['pyramid', 'nigeria'], ['pyramid', 'usa']]) {
    await loadSample(page, kind, id);
    const r = await minRendered(page);
    ok(r.min >= 16 && r.n > 20, `${w}x${h}${dark ? ' dark' : ''} ${id}: smallest rendered text ${r.min.toFixed(1)} px of ${r.n} texts (chart scale ${r.scale.toFixed(2)})`);
  }
  await page.check('#blankMode'); await settle(page, 60);
  const rb = await minRendered(page);
  ok(rb.min >= 16, `${w}x${h}${dark ? ' dark' : ''} blank pyramid: smallest rendered text ${rb.min.toFixed(1)} px`);
  await page.close();
}

// ---- reading what is pasted ---------------------------------------------------------------
{
  const page = await open();
  const eleven = ['Month,Temp,Rain', ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].map((m, i) => `${m},${10 + i},${i + 1}`)].join('\n');
  await page.fill('#dataText', eleven); await settle(page, 60);
  const msg = await page.textContent('#problemBox');
  ok(/only 11/.test(msg) && /Dec is missing/.test(msg), 'eleven months: refused, and December is named: ' + msg.trim());
  ok(await page.$eval('#pngBtn', b => b.disabled), 'no chart, so PNG waits');
  await page.fill('#dataText', eleven + '\nDec,x,3'); await settle(page, 60);
  ok(/Line 13: temperature "x" is not a number/.test(await page.textContent('#problemBox')), 'a bad line is named by its number: ' + (await page.textContent('#problemBox')).trim());
  await page.fill('#dataText', eleven + '\n12,-3.5,9'); await settle(page, 60);
  eq(await page.$$eval('#chart polyline', n => n.length), 1, 'a December as 12 with a negative temperature draws');
  ok(await page.$$eval('#chart text', n => n.map(t => t.textContent)).then(a => a.includes('-5') || a.includes('0')), 'and the temperature axis reaches below zero');
  // dry shading
  await page.fill('#cDry', '5'); await settle(page, 60);
  eq(await page.$$eval('#chart rect[fill="#f1e6cc"]', n => n.filter(r => r.getAttribute('height') > 100).length), 4, 'shading under 5: Jan to Apr, four months');
  await page.fill('#cDry', ''); await settle(page, 60);
  eq(await page.$$eval('#chart rect[fill="#f1e6cc"]', n => n.length), 0, 'a blank cut-off shades nothing');
  // an escaped title
  await page.fill('#cTitle', '<img src=x onerror=alert(1)>'); await settle(page, 60);
  eq(await page.$$eval('#chart img', n => n.length), 0, 'a typed tag is text, never markup');
  ok((await page.$eval('#chart svg title', n => n.textContent)).includes('<img'), 'it shows as typed');
  // pyramid parse
  await page.check('input[name="kind"][value="pyramid"]'); await settle(page, 30);
  await page.fill('#dataText', 'Age\tMale\tFemale\n80+\t1,000\t900\n0-4\t5,000\t4,800\nbogus\t1\t2'); await settle(page, 60);
  ok(/Line 4: "bogus" is not an age group/.test(await page.textContent('#problemBox')), 'a pyramid line is named too');
  await page.fill('#dataText', 'Age\tMale\tFemale\n80+\t1,000\t900\n0-4\t5,000\t4,800'); await settle(page, 60);
  ok((await page.textContent('#problemBox')).includes('turned round'), 'oldest first is turned round, and says so');
  eq(await page.$$eval('#tableWrap tbody th', n => n.map(x => x.textContent)), ['80+', '0-4'], 'the table lists oldest first, as the pyramid reads');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- undo, saving, and what is stored -----------------------------------------------------
{
  const page = await open();
  await page.fill('#dataText', 'Jan,1,1\nFeb,2,2'); await settle(page, 30);
  await loadSample(page, 'climograph', 'seattle');
  ok(await page.isVisible('#undoBtn'), 'Undo appears after a sample');
  await page.click('#undoBtn'); await settle(page, 60);
  eq(await page.inputValue('#dataText'), 'Jan,1,1\nFeb,2,2', 'Undo brings back what the sample replaced');
  await loadSample(page, 'climograph', 'miami');
  await page.fill('#setName', ''); await page.click('#saveBtn');
  ok(/name/.test(await page.textContent('#setStatus')), 'saving needs a name');
  await page.fill('#setName', 'Miami set'); await page.click('#saveBtn'); await settle(page, 30);
  eq(await page.$$eval('#setSelect option', o => o.map(x => x.textContent)), ['Miami set (climograph)'], 'a named dataset is saved');
  await loadSample(page, 'climograph', 'phoenix');
  await page.selectOption('#setSelect', '0'); await page.click('#loadBtn'); await settle(page, 60);
  ok((await page.$eval('#chart', n => n.textContent)).includes('Miami'), 'loading it brings Miami back');
  const s = await stored(page);
  eq(Object.keys(s).sort(), ['cpb_current_v1', 'cpb_sets_v1'], 'only the two keys are stored');
  ok(JSON.parse(s.cpb_sets_v1)[0].state.blank === false, 'a saved set never carries the blank-sheet switch');
  await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 80);
  ok((await page.$eval('#chart', n => n.textContent)).includes('Miami'), 'a reload keeps what was on the page');
  await page.click('#delBtn'); await settle(page, 30);
  eq(await page.$$eval('#setSelect option', o => o.length), 1, 'Delete removes it (a "nothing saved" line stays)');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- the blank sheets ------------------------------------------------------------------------
{
  const page = await open();
  await page.check('#blankMode'); await settle(page, 60);
  eq(await page.$$eval('#chart polyline, #chart circle[stroke-width="3"]', n => n.length), 0, 'blank climograph: no line, no dots');
  eq(await page.$$eval('#chart rect[fill^="url(#cpbch)"]', n => n.length), 1, 'no bars (the legend swatch only)');
  ok(await page.isVisible('#blankCOpts') && !(await page.isVisible('#dataCard')), 'the scales appear and the data box goes');
  await page.fill('#bLo', '-10'); await page.fill('#bHi', '40'); await page.fill('#bPrecip', '300'); await settle(page, 60);
  const t = await page.$$eval('#chart text', n => n.map(x => x.textContent));
  ok(t.includes('-10') && t.includes('40') && t.includes('300') && t.includes('60'), 'axes: -10 to 40 on the left, 0 to 300 by 60 on the right');
  ok(t.some(x => /Climograph of _{8}/.test(x)), 'and a title line to fill in');
  eq(await page.$$eval('#tableWrap table', n => n.length), 0, 'no table on a blank sheet');
  await page.check('input[name="kind"][value="pyramid"]'); await settle(page, 60);
  await page.fill('#bAxis', '10'); await settle(page, 60);
  eq(await page.$$eval('#chart text[font-weight="600"]', n => n.map(t => t.textContent).filter(t => /^\d/.test(t)).length), 17, 'blank pyramid: the 17 age groups');
  ok((await page.$$eval('#chart text', n => n.map(x => x.textContent))).includes('10%'), 'on a scale to 10%');
  eq(await page.$$eval('#chart rect[fill="#1f4e79"]', n => n.length), 1, 'no bars');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- printing --------------------------------------------------------------------------------
{
  const page = await open();
  await loadSample(page, 'climograph', 'miami');
  await page.click('#printBtn'); await settle(page, 50);
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints');
  eq(await page.$$eval('#printArea .cpb-sheet.pk-page', n => n.length), 1, 'one sheet');
  const t = await page.textContent('#printArea');
  ok(t.includes('Name:') && t.includes('Date:') && t.includes('Miami'), 'name line, date line and the chart');
  eq(await page.$$eval('#printArea [id]', n => n.map(x => x.id).filter(id => document.querySelectorAll('[id="' + id + '"]').length > 1).length), 0, 'no id used twice between the screen and the sheet');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the climograph sheet is one page');
  eq(await page.$$eval('#printArea *', ns => ns.filter(n => getComputedStyle(n).overflow !== 'visible' && n.tagName !== 'svg' && !n.closest('svg')).map(n => n.tagName + '.' + n.className)), [], 'nothing on it clips');
  await page.emulateMedia({ media: 'screen' });
  eq(page.__errs, [], 'no page errors before the preview (its frame drops its style requests when it closes)');
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[open]', { timeout: 10000 });
  ok(true, 'Preview pages opens the kit\'s preview');
  eq(await page.evaluate(() => window.__printCalls), 1, 'and does not print');
  await page.keyboard.press('Escape'); await settle(page, 100);
  await loadSample(page, 'pyramid', 'usa'); await page.click('#printBtn'); await settle(page, 50);
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the pyramid sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  await page.check('#blankMode'); await settle(page, 60);
  await page.click('#printBtn'); await settle(page, 50);
  ok((await page.textContent('#printArea')).includes('Draw a bar to the left'), 'the blank pyramid sheet says what to do');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the blank pyramid sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  await page.uncheck('input[name="kind"]').catch(() => {});
  await page.check('input[name="kind"][value="climograph"]'); await settle(page, 60);
  await page.click('#printBtn'); await settle(page, 50);
  ok((await page.textContent('#printArea')).includes('Plot each month'), 'the blank climograph sheet says what to do');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the blank climograph sheet is one page');
  await page.emulateMedia({ media: 'screen' });
  // Ctrl+P builds the sheet by itself
  await page.evaluate(() => { document.getElementById('printArea').textContent = ''; });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  eq(await page.$$eval('#printArea .cpb-sheet', n => n.length), 1, 'Ctrl+P (beforeprint) builds the sheet');
  await page.close();
}

// ---- every piece of text lies inside the chart, and no age label touches a bar ---------------------
// Widths used to be guessed (0.5 em a character), which fits Segoe UI and not DejaVu Sans, the font CI renders with: the
// source line ran off the right edge and "75-79" touched its bars. Measured now. Run under both fonts (see the header).
const textProblems = page => page.evaluate(() => {
  const svg = document.querySelector('#chart svg');
  const box = svg.getBoundingClientRect();
  const tol = 0.75;
  const bad = [];
  const texts = [...svg.querySelectorAll('text')];
  texts.forEach(t => {
    const r = t.getBoundingClientRect();
    if (r.left < box.left - tol || r.right > box.right + tol || r.top < box.top - tol || r.bottom > box.bottom + tol)
      bad.push(`outside: "${t.textContent.slice(0, 40)}" ${Math.round(r.left - box.left)}..${Math.round(r.right - box.left)} of ${Math.round(box.width)}, ${Math.round(r.top - box.top)}..${Math.round(r.bottom - box.top)} of ${Math.round(box.height)}`);
  });
  // an age label (bold, digits) against every bar rectangle
  const bars = [...svg.querySelectorAll('rect')].filter(r => /^(#1f4e79|url\(#cpb[ab]?[pc]r\))/.test(r.getAttribute('fill') || ''));
  texts.filter(t => t.getAttribute('font-weight') === '600' && /^\d/.test(t.textContent)).forEach(t => {
    const a = t.getBoundingClientRect();
    bars.forEach(b => {
      const r = b.getBoundingClientRect();
      // a label that merely touches a bar is too tight: it needs 4 px of clear paper either side (the rows' own height is not counted)
      if (r.height > 0 && a.left < r.right + 4 && a.right > r.left - 4 && a.top + a.height * 0.2 < r.bottom && a.bottom - a.height * 0.2 > r.top)
        bad.push(`age label "${t.textContent}" is within 4 px of a bar`);
    });
  });
  // the legend's text against the next swatch or text in its row: no two <text>s may overlap
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
    // a line box is taller than the ink of digits and capitals, so each box is cut by a fifth top and bottom
    const ah = a.height * 0.2, bh = b.height * 0.2;
    if (a.left < b.right - 1 && a.right > b.left + 1 && a.top + ah < b.bottom - bh && a.bottom - ah > b.top + bh)
      bad.push(`text overlaps text: "${texts[i].textContent.slice(0, 20)}" and "${texts[j].textContent.slice(0, 20)}"`);
  }
  return { n: texts.length, bad: bad.slice(0, 6) };
});
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
for (const [w, h] of VIEWS) {
  const page = await open({ width: w, height: h });
  const cases = [
    ...['phoenix', 'seattle', 'miami', 'mumbai', 'sydney', 'hilo', 'sacramento', 'minneapolis', 'utqiagvik'].map(id => ['climograph', id]),
    ...['usa', 'japan', 'nigeria', 'india', 'model-1'].map(id => ['pyramid', id])
  ];
  for (const [kind, id] of cases) {
    await loadSample(page, kind, id);
    if (kind === 'climograph') await page.fill('#cDry', '50');   // the longest legend: three items
    await settle(page, 40);
    let r = await textProblems(page);
    eq(r.bad, [], `${w}x${h} ${id}: every text is inside the chart and nothing overlaps (${r.n} texts)`);
    if (kind === 'pyramid') {
      await page.selectOption('#pShape', 'growing quickly'); await page.selectOption('#pShow', 'counts'); await settle(page, 40);
      r = await textProblems(page);
      eq(r.bad, [], `${w}x${h} ${id}: counts and a shape caption: still inside, nothing overlaps`);
      await page.selectOption('#pShape', ''); await page.selectOption('#pShow', 'percent');
    }
  }
  // a long title, long source and long labels wrap or are cut to fit instead of running off
  await loadSample(page, 'climograph', 'mumbai');
  await page.fill('#cTitle', 'Climate of the city we studied in unit four, with a deliberately long title for the whole room'.slice(0, 80));
  await page.fill('#cSource', 'Source: a deliberately long source line, as a teacher might paste it, naming the agency, the dataset, the station and the years it covers, ' + 'x'.repeat(40) + ' and the URL');
  await settle(page, 40);
  let r = await textProblems(page);
  eq(r.bad, [], `${w}x${h}: a long title and source line wrap inside the chart`);
  await page.fill('#cDry', '0'); await settle(page, 40);
  ok(!(await page.$eval('#chart', n => n.textContent)).includes('Under 0 '), `${w}x${h}: no month is under 0, so the "Under" legend entry is not drawn`);
  await loadSample(page, 'pyramid', 'usa');
  await page.fill('#pLeft', 'Boys and men of every age'); await page.fill('#pRight', 'Girls and women of every age'); await settle(page, 40);
  r = await textProblems(page);
  eq(r.bad, [], `${w}x${h}: long side names are cut to fit, inside the chart`);
  await page.close();
}

// ======================= WH20 (AI-437): Koppen walk, more samples, stages, compare ====================
const PUBLISHED = { phoenix: 'BWh', seattle: 'Csb', miami: 'Am', mumbai: 'Am', sydney: 'Cfa', hilo: 'Af', sacramento: 'Csa', minneapolis: 'Dfa', utqiagvik: 'ET' };
const NAMES = { BWh: 'hot desert', Csb: 'warm-summer Mediterranean', Am: 'tropical monsoon', Cfa: 'humid subtropical', Af: 'tropical rainforest', Csa: 'hot-summer Mediterranean', Dfa: 'hot-summer humid continental', ET: 'tundra' };
/* every text element inside `sel` lies inside its box (no clipping, no sideways overflow) and is at least minPx tall as rendered */
const boxProblems = (page, sel, minPx) => page.evaluate(([sel, minPx]) => {
  const root = document.querySelector(sel); const rb = root.getBoundingClientRect(); const bad = [];
  if (root.scrollWidth > root.clientWidth + 1) bad.push('sideways overflow ' + root.scrollWidth + ' > ' + root.clientWidth);
  const els = [...root.querySelectorAll('li, span, p, h2, button')].filter(e => e.offsetParent && e.textContent.trim());
  els.forEach(e => {
    const r = e.getBoundingClientRect(), fs = parseFloat(getComputedStyle(e).fontSize);
    if (r.left < rb.left - 1 || r.right > rb.right + 1) bad.push(`outside box: "${e.textContent.slice(0, 30)}" ${Math.round(r.left - rb.left)}..${Math.round(r.right - rb.left)} of ${Math.round(rb.width)}`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`clipped: "${e.textContent.slice(0, 30)}" ${e.scrollWidth} > ${e.clientWidth}`);
    if (fs < minPx - 0.01 && e.tagName !== 'LI') bad.push(`small: "${e.textContent.slice(0, 30)}" ${fs}px`);
  });
  // no two sibling blocks overlap
  const kids = [...root.querySelectorAll('.kp-test, .kp-value, .kp-result, .kp-final, .kp-btns, .kp-notes')].filter(e => e.offsetParent);
  for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
    const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
    if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) bad.push('overlap: ' + kids[i].className + ' / ' + kids[j].className);
  }
  return { n: els.length, bad: bad.slice(0, 6) };
}, [sel, minPx]);
const kpStepsOf = page => page.$$eval('#kpList li', n => n.length);

// ---- the Koppen walk: one step per click ------------------------------------------------------
{
  const page = await open();
  ok(await page.$eval('#kpBtn', b => b.hidden), 'no Classify button before there is a chart');
  await loadSample(page, 'climograph', 'miami');
  ok(await page.isVisible('#kpBtn'), 'a loaded climograph offers "Classify this climate"');
  ok(await page.$eval('#kpBox', n => n.hidden), 'and the walk is not open until it is asked for');
  await page.click('#kpBtn'); await settle(page, 30);
  eq(await kpStepsOf(page), 1, 'the first click shows one step');
  ok(/dry/i.test(await page.textContent('#kpList')), 'the first step is the dry-climate test');
  ok(await page.$eval('#kpFinal', n => n.hidden), 'no answer yet');
  await page.click('#kpNext'); await settle(page, 20);
  eq(await kpStepsOf(page), 2, 'Next step adds one more');
  ok(/Coldest month: Feb 20\.4 \u00B0C/.test(await page.textContent('#kpList')) || /Coldest month: Jan 20\.3/.test(await page.textContent('#kpList')), 'the second step names the coldest month in degrees C (converted from the F numbers): ' + (await page.textContent('#kpList')).slice(-160));
  await page.click('#kpNext'); await settle(page, 20);
  eq(await kpStepsOf(page), 3, 'three steps for Miami');
  ok(!(await page.$eval('#kpFinal', n => n.hidden)) && /Köppen code: Am, tropical monsoon/.test(await page.textContent('#kpFinal')), 'the last step gives the code: ' + await page.textContent('#kpFinal'));
  ok(await page.$eval('#kpNext', b => b.disabled), 'Next step is done');
  ok(/46 mm/.test(await page.textContent('#kpList')), 'Miami\u2019s driest month is 46 mm (the spec\u2019s own example)');
  ok(/converted/.test(await page.textContent('#kpNotes')) && /0 \u00B0C/.test(await page.textContent('#kpNotes')) && /April to September/.test(await page.textContent('#kpNotes')), 'the notes say the units were converted, the 0 \u00B0C line and the summer months: ' + await page.textContent('#kpNotes'));
  await page.click('#kpReset'); await settle(page, 20);
  eq(await kpStepsOf(page), 1, 'Start over goes back to the first step');
  await page.click('#kpAll'); await settle(page, 20);
  eq(await kpStepsOf(page), 3, 'Show all steps shows them all');
  // the walk follows the data: a change closes it
  await page.fill('#cDry', '40'); await settle(page, 40);
  ok(!(await page.$eval('#kpBox', n => n.hidden)), 'changing the shading does not close it (same climate)');
  await page.fill('#dataText', (await page.inputValue('#dataText')).replace('Jan\t68.6', 'Jan\t30')); await settle(page, 60);
  ok(await page.$eval('#kpBox', n => n.hidden), 'changing the data closes it');
  await page.click('#kpBtn'); await settle(page, 20);
  ok(!/Köppen code: Am/.test(await page.textContent('#kpFinal')) || (await kpStepsOf(page)) === 1, 'and a new walk starts from step one');
  await page.click('#kpClose'); await settle(page, 20);
  ok(await page.$eval('#kpBox', n => n.hidden), 'Close closes it');
  await page.check('#blankMode'); await settle(page, 40);
  ok(await page.$eval('#kpBtn', b => b.hidden), 'a blank sheet has nothing to classify');
  await page.check('input[name="kind"][value="pyramid"]'); await settle(page, 40);
  ok(await page.$eval('#kpBtn', b => b.hidden), 'neither has a pyramid');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}
// every sample walked to its end: the published class and name
{
  const page = await open();
  for (const [id, code] of Object.entries(PUBLISHED)) {
    await loadSample(page, 'climograph', id);
    await page.click('#kpBtn'); await page.click('#kpAll'); await settle(page, 20);
    const fin = await page.textContent('#kpFinal');
    ok(fin.includes('Köppen code: ' + code + ',') && fin.includes(NAMES[code]), `${id}: the walk ends at ${code}, ${NAMES[code]} (${fin})`);
  }
  // the south: Sydney's summer is October to March, and the note says so
  await loadSample(page, 'climograph', 'sydney');
  await page.click('#kpBtn'); await page.click('#kpAll'); await settle(page, 20);
  ok(/October to March/.test(await page.textContent('#kpNotes')), 'Sydney: the note says summer is October to March');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}
// type size and containment: the walk is projected text
for (const [w, h] of VIEWS) {
  const page = await open({ width: w, height: h });
  for (const id of ['miami', 'sydney', 'utqiagvik', 'sacramento']) {
    await loadSample(page, 'climograph', id);
    await page.click('#kpBtn'); await page.click('#kpAll'); await settle(page, 30);
    const r = await boxProblems(page, '#kpBox', 24);
    eq(r.bad, [], `${w}x${h} ${id}: the walk's ${r.n} text elements are 24 px or more, inside the box, none overlapping`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${w}x${h} ${id}: no sideways scroll with the walk open`);
  }
  await page.close();
}
// fullscreen (the projector): the walk is inside the stage and readable
{
  const page = await open({ width: 1280, height: 720 });
  await loadSample(page, 'climograph', 'hilo');
  await page.click('#stageBtn'); await settle(page, 200);
  await page.click('#kpBtn'); await page.click('#kpNext'); await settle(page, 30);
  ok(await page.$eval('#stageArea', n => n.classList.contains('is-fullscreen')), 'on stage');
  ok(await page.isVisible('#kpNext'), 'the Next step button is on the stage');
  const r = await boxProblems(page, '#kpBox', 24);
  eq(r.bad, [], 'fullscreen 1280x720: the walk fits its box at 24 px or more');
  await page.close();
}

// ---- stages and the note -------------------------------------------------------------------
{
  const page = await open();
  await loadSample(page, 'pyramid', 'nigeria');
  eq(await page.inputValue('#pStage'), '2', 'Nigeria loads with stage 2');
  ok(await page.isVisible('#stageNote') && /about/.test(await page.textContent('#stageNote')) && /move between stages/.test(await page.textContent('#stageNote')), 'the note says "about" and that countries move between stages');
  ok((await page.$$eval('#chart text', n => n.map(t => t.textContent).join(' '))).includes('About stage 2: death rate falling, birth rate still high'), 'the chart says About stage 2');
  await loadSample(page, 'pyramid', 'model-1');
  eq(await page.inputValue('#pStage'), '1', 'the model loads with stage 1');
  ok((await page.$$eval('#chart text', n => n.map(t => t.textContent).join(' '))).includes('About stage 1: high birth rate, high death rate') && /Stage 1 model \(not a country\)/.test(await page.$eval('#chart', n => n.textContent)) && /A model, not a country/.test(await page.$eval('#chart', n => n.textContent)), 'and is called a model, not a country, in the title and the source line');
  const stages = {};
  for (const id of ['model-1', 'nigeria', 'india', 'usa', 'japan']) { await loadSample(page, 'pyramid', id); stages[id] = await page.inputValue('#pStage'); }
  eq(stages, { 'model-1': '1', nigeria: '2', india: '3', usa: '4', japan: '5' }, 'stages 1 to 5: model, Nigeria, India, United States, Japan');
  await page.fill('#dataText', 'Age\tMale\tFemale\n0-4\t5\t5\n5-9\t4\t4\n10-14\t3\t3'); await settle(page, 60);
  eq(await page.inputValue('#pStage'), '0', 'typing your own numbers clears the sample\u2019s stage');
  ok(await page.$eval('#stageNote', n => n.hidden), 'and the note goes');
  await page.selectOption('#pStage', '3'); await settle(page, 40);
  ok(!(await page.$eval('#stageNote', n => n.hidden)), 'choosing a stage by hand shows it');
  ok((await stored(page)).cpb_current_v1.includes('"stage":3'), 'and stores it in cpb_current_v1');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- compare: two pyramids on one scale ------------------------------------------------------------
{
  const page = await open({ width: 1920, height: 1080 });
  await page.check('input[name="kind"][value="pyramid"]'); await settle(page, 40);
  ok(await page.isVisible('#cmpOn') && !(await page.isVisible('#cmpA')), 'the Compare box is there and its choices are not until it is ticked');
  await page.check('#cmpOn'); await settle(page, 80);
  eq(await page.$$eval('#cmpA option', o => o.map(x => x.value)), ['box', 'usa', 'japan', 'nigeria', 'india', 'model-1'], 'each side can be the pasted table or any sample');
  eq([await page.inputValue('#cmpA'), await page.inputValue('#cmpB')], ['nigeria', 'japan'], 'it starts with Nigeria and Japan');
  const info = await page.evaluate(() => { const svg = document.querySelector('#chart svg'); return { n: document.querySelectorAll('#chart svg').length, w: svg.viewBox.baseVal.width, title: svg.querySelector('title').textContent, role: document.querySelectorAll('#chart [role="img"]').length }; });
  eq(info.n, 3, 'one SVG with two nested ones'); eq(info.role, 1, 'one role=img'); ok(/one scale/.test(info.title), 'its title says one scale: ' + info.title);
  const xs = await page.$$eval('#chart svg svg', n => n.map(s => +s.getAttribute('x')));
  ok(xs[0] === 0 && xs[1] > 400, 'at 1920 wide they sit side by side: x = ' + xs.join(', '));
  const ticks = await page.$$eval('#chart text', n => n.map(t => t.textContent).filter(t => /^\d+(\.\d+)?%$/.test(t)));
  eq(ticks.slice(0, ticks.length / 2), ticks.slice(ticks.length / 2), 'the same axis labels under both pyramids: ' + ticks.join(' '));
  eq(await page.$$eval('#chart svg svg text[font-weight="600"]', n => n.map(t => t.textContent).filter(t => /^\d/.test(t)).length), 34, 'two sets of 17 age groups');
  const tp = await textProblems(page);
  eq(tp.bad, [], `1920x1080 compare: every text inside, nothing overlaps (${tp.n} texts)`);
  const rr = await minRendered(page);
  ok(rr.min >= 16, 'smallest rendered text ' + rr.min.toFixed(1) + ' px');
  ok(await page.isVisible('#stageNote'), 'the stage note is shown (both have stages)');
  eq(await page.$$eval('#tableWrap table', n => n.length), 0, 'no single table for a compare');
  // the bars are percents of each pyramid's own total: Nigeria's 0-4 male bar vs Japan's, both against one axis
  const share = await page.evaluate(() => { const t = id => { const p = window.CpbSamples.pyramid(id); return p.male[0] / (p.male.concat(p.female).reduce((a, b) => a + b, 0)); }; return t('nigeria') / t('japan'); });
  const w2 = await page.evaluate(() => { const g = [...document.querySelectorAll('#chart svg svg')].map(s => [...s.querySelectorAll('rect[fill="#1f4e79"]')].slice(1).map(r => +r.getAttribute('width'))); return g.map(a => a[0]); });
  ok(Math.abs(w2[0] / w2[1] - share) < 0.02 * share, `Nigeria's 0-4 male bar is ${(w2[0] / w2[1]).toFixed(2)} x Japan's; their shares of their own totals give ${share.toFixed(2)}: one scale`);
  // download = what is on the page
  same(await asDom(page, await downloadText(page, '#svgBtn')), await page.$eval('#chart', n => n.innerHTML), 'the downloaded SVG is the compare chart');
  // stored and restored
  const sv = JSON.parse((await stored(page)).cpb_current_v1);
  eq(sv.compare, { on: true, a: 'nigeria', b: 'japan' }, 'cpb_current_v1 holds the compare choice');
  await page.selectOption('#cmpB', 'india'); await settle(page, 60);
  await page.reload(); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 100);
  ok(await page.isChecked('#cmpOn') && (await page.inputValue('#cmpB')) === 'india', 'a reload keeps the compare choice');
  // the pasted table as one side
  await page.selectOption('#cmpA', 'box'); await settle(page, 60);
  ok(/not readable yet/.test(await page.textContent('#problemBox')), 'Box with nothing pasted says so: ' + (await page.textContent('#problemBox')).trim().slice(0, 100));
  await page.fill('#dataText', 'Age\tMale\tFemale\n0-4\t5\t5\n5-9\t4\t4\n10-14\t3\t3'); await settle(page, 80);
  eq(await page.$$eval('#chart svg svg', n => n.length), 2, 'a pasted table can be one side');
  await page.uncheck('#cmpOn'); await settle(page, 60);
  eq(await page.$$eval('#chart svg svg', n => n.length), 0, 'unticking returns to the single pyramid');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}
// the three screens, both layouts, in whichever font this run has
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  const page = await open({ width: w, height: h });
  await page.check('input[name="kind"][value="pyramid"]'); await page.check('#cmpOn'); await settle(page, 80);
  for (const [a, b] of [['nigeria', 'japan'], ['model-1', 'usa'], ['india', 'japan']]) {
    await page.selectOption('#cmpA', a); await page.selectOption('#cmpB', b); await settle(page, 60);
    const tp = await textProblems(page);
    eq(tp.bad, [], `${w}x${h} compare ${a} / ${b}: every text inside, nothing overlaps (${tp.n} texts)`);
    const rr = await minRendered(page);
    ok(rr.min >= 16, `${w}x${h} compare ${a} / ${b}: smallest rendered text ${rr.min.toFixed(1)} px`);
    const nb = await boxProblems(page, '#stageArea', 16);
    ok(!nb.bad.some(x => /stage|Stages/.test(x)), `${w}x${h}: the stage note fits`);
    const sz = await page.$eval('#stageNote', n => parseFloat(getComputedStyle(n).fontSize));
    ok(sz >= 24, `${w}x${h}: the stage note is ${sz}px`);
  }
  // on stage the two sit side by side even at 1280
  await page.click('#stageBtn'); await settle(page, 250);
  const xs = await page.$$eval('#chart svg svg', n => n.map(s => +s.getAttribute('x')));
  if (w >= 1024) ok(xs.length === 2 && xs[1] > 400, `${w}x${h} on stage: side by side (x = ${xs.join(', ')})`);
  const tp = await textProblems(page);
  eq(tp.bad, [], `${w}x${h} compare on stage: every text inside, nothing overlaps`);
  await page.close();
}
// printing a compare, and 360 px
{
  const page = await open();
  await page.check('input[name="kind"][value="pyramid"]'); await page.check('#cmpOn'); await settle(page, 80);
  await page.click('#printBtn'); await settle(page, 60);
  ok((await page.textContent('#printArea')).includes('Two population pyramids, one scale') && /move between stages/.test(await page.textContent('#printArea')), 'the compare sheet is titled and carries the stage note');
  await page.emulateMedia({ media: 'print' });
  eq(await pdfOf(page), 1, 'the compare sheet is one landscape page');
  await page.emulateMedia({ media: 'screen' });
  await page.close();
  const ph = await open({ width: 360, height: 740 });
  await ph.check('input[name="kind"][value="pyramid"]'); await ph.check('#cmpOn'); await settle(ph, 100);
  ok(await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '360 px: compare has no sideways scroll');
  eq(await ph.$$eval('#chart svg svg', n => n.map(s => +s.getAttribute('x'))), [0, 0], '360 px: they stack, one above the other');
  const tp = await textProblems(ph); eq(tp.bad, [], '360 px compare: every text inside the chart');
  await loadSample(ph, 'climograph', 'miami'); await ph.click('#kpBtn'); await ph.click('#kpAll'); await settle(ph, 60);
  ok(await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '360 px: the Koppen walk has no sideways scroll');
  const nb = await boxProblems(ph, '#kpBox', 24);
  eq(nb.bad, [], '360 px: the walk stays inside its box');
  eq(ph.__errs, [], 'no page errors');
  await ph.close();
}
// a saved state from before WH20 (no stage, no compare) still loads
{
  const old = { kind: 'pyramid', blank: false, texts: { climograph: '', pyramid: 'Age\tMale\tFemale\n0-4\t5\t5\n5-9\t4\t4' }, clim: {}, pyr: { title: 'Old', left: 'Male', right: 'Female', type: 'counts', show: 'percent', shape: 'steady', source: '' } };
  const page = await open({ seed: { cpb_current_v1: JSON.stringify(old) } });
  ok(!(await page.isChecked('#cmpOn')) && (await page.inputValue('#pStage')) === '0', 'an old saved page loads with compare off and no stage');
  eq(await page.$$eval('#chart svg svg', n => n.length), 0, 'and draws its pyramid');
  eq(page.__errs, [], 'no page errors');
  await page.close();
}

// ---- a phone, and axe --------------------------------------------------------------------------
{
  const page = await open({ width: 360, height: 740 });
  await loadSample(page, 'pyramid', 'japan');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '360 px has no sideways scroll');
  await page.close();
  for (const dark of [false, true]) {
    const p2 = await open({ dark });
    await loadSample(p2, 'climograph', 'mumbai');
    eq((await a11yScan(p2)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, climograph`);
    await loadSample(p2, 'pyramid', 'nigeria');
    eq((await a11yScan(p2)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, pyramid`);
    await p2.check('#blankMode'); await settle(p2, 60);
    eq((await a11yScan(p2)).map(x => x.id), [], `axe: nothing serious, ${dark ? 'dark' : 'light'}, blank`);
    eq(p2.__errs, [], 'no page errors');
    await p2.close();
  }
}

await browser.close();
server.close();
console.log(`smoke-climograph: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
