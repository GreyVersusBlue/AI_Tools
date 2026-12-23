// smoke-pbg-money.mjs — the Money and error tab of 100 Percent Bar & Grid (AI-473, WM20), driven in Chromium.
//
//   node Tools/percent-bar-grid/test/smoke-pbg-money.mjs   (npm run test:percent-bar-grid-money-page)
//   FONTCONFIG_FILE=<dejavu-only conf> node ...             (what GitHub CI renders with)
//
// Pins: the fifth tab switches and the Show menu picks the panel; interest for $1,000 at 5% for 3 years writes
// "simple $1,150.00, compound $1,157.63" and draws 3 pairs of bars and a table of 3 rows that say the same
// numbers; 1 year says it is equal and has no gap in its legend; 30 years draws 60 bars, labels every fifth year
// and a table of 30 rows; the highest principal at 100% for 30 years prints its 19-digit balance whole; markup
// and commission each have an equation line and a bar; percent error writes "about" only when it rounded, refuses
// an accepted value of 0 with the reason and handles a negative accepted value; a refused number dims the result
// and refuses to print; the screen reader hears one sentence once after typing stops; saved settings keep the other
// tabs' shape until a Money field is used, and a damaged tab or panel falls back; every text in every chart stays inside
// its picture and overlaps no other text; fullscreen text is at least 24 px at 1280x720; at 360 px the page does not
// scroll sideways; the printed sheet is 1 page at 0.5 in and at 0.4 in margins for every panel (a 30-year table
// whole); axe finds nothing serious, light and dark; no console errors. print() is stubbed.
//
// Port 11080. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11080;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/100-percent-bar-grid.html`;
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([dark, settings]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('pbg:settings') === null) localStorage.setItem('pbg:settings', settings);
  }, [!!opts.dark, opts.settings === undefined ? null : typeof opts.settings === 'string' ? opts.settings : JSON.stringify(opts.settings)]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const money = (mon, extra = {}) => ({ tab: 'money', mon, ...extra });
const typeIn = async (page, sel, v) => { await page.fill(sel, String(v)); await settle(page, 30); };
const txt = (page, sel) => page.$eval(sel, n => n.textContent);
const eqLine = page => page.$eval('#monView .eq-line', n => n.textContent).catch(() => null);
const eqLines = page => page.$$eval('#monView .eq-line', ns => ns.map(n => n.textContent));
const bars = page => page.$$eval('#monView .m-bar', rs => rs.map(r => r.dataset.kind));
const tableRows = page => page.$$eval('#monView .mon-table tbody tr', trs => trs.map(tr => [...tr.children].map(c => c.textContent)));
const note = page => page.$eval('#inputNote', n => [n.textContent, n.classList.contains('error')]);

/* every text in every picture is inside it, and no two texts overlap */
async function textFit(page, label) {
  const bad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#monView svg.mon-svg').forEach((svg, si) => {
      const box = svg.getBoundingClientRect();
      const ts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
      ts.forEach(a => {
        if (a.r.left < box.left - 0.5 || a.r.right > box.right + 0.5 || a.r.top < box.top - 0.5 || a.r.bottom > box.bottom + 0.5) out.push(`svg${si} "${a.t}" leaves the picture`);
      });
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
        const a = ts[i].r, b = ts[j].r;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1.5 && h > 1.5) out.push(`svg${si} "${ts[i].t}" overlaps "${ts[j].t}"`);
      }
    });
    return out;
  });
  eq(bad, [], `${label}: every text stays in its picture and overlaps no other`);
}
const hscroll = async (page, label, w) => {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(o.sw <= o.cw, `${label}: the page does not scroll sideways at ${w} px (scrollWidth ${o.sw}, clientWidth ${o.cw})`);
};
const printPages = async (page, margin) => {
  await page.evaluate(m => PrintKit.setPage({ paper: 'letter', orientation: 'portrait', margin: m }), margin);
  await page.click('#printBtn'); await settle(page, 100);
  await page.emulateMedia({ media: null });
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
  return pdfPages(buf);
};

try {
  console.log('100 Percent Bar & Grid, Money and error tab');

  // ---- the tab, the menu, the spec's numbers ----
  let page = await open();
  eq(await page.$$eval('[role=tab]', bs => bs.map(b => b.textContent)), ['Percent of', 'Percent change', 'Discount', 'Tax and tip', 'Money and error'], 'five tabs, the new one last');
  await page.click('#tab-money'); await settle(page, 60);
  eq(await page.$eval('#tab-money', b => b.getAttribute('aria-selected')), 'true', 'the Money tab is selected');
  eq(await page.$eval('#monPanel', s => [s.value, [...s.options].map(o => o.value)]), ['interest', ['interest', 'markup', 'error']], 'the Show menu has three panels, interest first');
  eq(await page.$$eval('#panel .field:not(#monControls .field)', fs => fs.filter(f => !f.closest('[hidden]') && f.offsetParent).length), 0, 'the four older tabs\' fields are hidden here');
  eq(await page.$eval('#eqLine', n => n.hidden), true, 'the older equation line and pictures are out of the way');
  eq(await eqLine(page), '$1,000.00 at 5% for 3 years: simple $1,150.00, compound $1,157.63', 'interest: the spec\'s equation line');
  eq(await bars(page), ['simple', 'compound', 'simple', 'compound', 'simple', 'compound'], 'interest: a pair of bars per year (3 years)');
  eq(await tableRows(page), [['1', '$1,050.00', '$1,050.00', '$0.00'], ['2', '$1,100.00', '$1,102.50', '$2.50'], ['3', '$1,150.00', '$1,157.63', '$7.63']], 'the table says the same numbers as the line');
  ok((await txt(page, '#monView .eq-gap')).startsWith('Compound is $7.63 more than simple.'), 'the gap is said in words');
  eq(await page.$$eval('#monView .m-val', ts => ts.map(t => t.textContent)), ['$1,050.00', '$1,050.00', '$1,100.00', '$1,102.50', '$1,150.00', '$1,157.63'], 'at 3 years every bar says its balance, the chart agreeing with the table');
  eq(await page.$$eval('#monView .m-year', ts => ts.map(t => t.textContent)), ['1', '2', '3'], 'year labels 1, 2, 3');
  ok(/bars for each year from 0/i.test(await page.$eval('#monView svg.mon-svg title', t => t.textContent)), 'the chart has a text alternative');
  eq(await page.$eval('#monView svg.mon-svg', s => s.getAttribute('role')), 'img', '... role img');
  eq(await page.$$eval('#monView .legend li', ls => ls.map(l => l.textContent.split(':')[0])), ['Simple interest', 'Compound interest', 'The gap'], 'the legend names what is drawn, gap included');
  ok(await page.$eval('#monView .m-gap', r => Number(r.getAttribute('height')) >= 3), 'the gap is drawn at least 3 units tall');
  await textFit(page, '3 years');
  eq(await page.$eval('#tab-money', b => b.getAttribute('aria-selected')), 'true', 'still on the Money tab');

  // years: 1, singular, equal
  await typeIn(page, '#monYears', 1);
  eq(await eqLine(page), '$1,000.00 at 5% for 1 year: simple $1,050.00, compound $1,050.00', '1 year: singular, and the two are equal');
  ok(/^Year 1 is the same for both/.test(await txt(page, '#monView .eq-gap')), '... and the page says so');
  eq(await page.$$eval('#monView .m-gap', r => r.length), 0, '... no gap is drawn');
  eq(await page.$$eval('#monView .legend li', ls => ls.length), 2, '... and the legend has no gap entry');
  await typeIn(page, '#monRate', 0); await typeIn(page, '#monYears', 5);
  ok(/Nothing grows/.test(await txt(page, '#monView .eq-gap')), '0%: nothing grows, said in words');
  await typeIn(page, '#monRate', 0.1); await typeIn(page, '#monYears', 3);
  eq((await tableRows(page)).map(r => r[3]), ['$0.00', '$0.00', '$0.00'], '$1,000 at 0.1% for 3 years: the gap is under a cent every year');
  await typeIn(page, '#monPrincipal', '1000000'); await typeIn(page, '#monYears', 10);
  ok(/less than 1% of the bar/.test(await txt(page, '#monView .eq-gap')) && await page.$$eval('#monView .m-gap', r => r.length) > 0, 'a gap too small to see to scale is still drawn, and said');

  // 30 years
  await typeIn(page, '#monPrincipal', 1000); await typeIn(page, '#monRate', 5); await typeIn(page, '#monYears', 30);
  eq((await bars(page)).length, 60, '30 years: 60 bars');
  eq(await page.$$eval('#monView .m-year', ts => ts.map(t => t.textContent)), ['5', '10', '15', '20', '25', '30'], '30 years: year labels every 5');
  eq((await tableRows(page)).length, 30, '30 years: a table of 30 rows');
  eq((await tableRows(page))[29], ['30', '$2,500.00', '$4,322.02', '$1,822.02'], 'year 30 in the table');
  eq(await page.$$eval('#monView .m-val', ts => ts.length), 0, 'no bar labels past 3 years: the table has them');
  await textFit(page, '30 years');
  await typeIn(page, '#monYears', 13);
  eq(await page.$$eval('#monView .m-year', ts => ts.map(t => t.textContent)), ['5', '10', '13'], '13 years: 5, 10 and the last year');
  await typeIn(page, '#monYears', 11);
  eq(await page.$$eval('#monView .m-year', ts => ts.map(t => t.textContent)), ['5', '10'], '11 years: 5 and 10 (the last would crowd 10)');
  await typeIn(page, '#monYears', 10);
  eq(await page.$$eval('#monView .m-year', ts => ts.length), 10, '10 years: every year');

  // the highest principal at the highest rate
  await typeIn(page, '#monPrincipal', '999,999,999.99'); await typeIn(page, '#monRate', 100); await typeIn(page, '#monYears', 30);
  eq(await eqLine(page), '$999,999,999.99 at 100% for 30 years: simple $31,000,000,000.00, compound $1,073,741,823,989,262,581.76'.replace('$31,000,000,000.00', '$30,999,999,999.69'), 'the highest principal, rate and years: 19 digits, whole');
  ok((await tableRows(page))[29][2] === '$1,073,741,823,989,262,581.76', '... the table agrees');
  await textFit(page, 'highest numbers');
  await hscroll(page, 'highest numbers', 1280);

  // ---- refused numbers ----
  await typeIn(page, '#monPrincipal', '1000'); await typeIn(page, '#monRate', 5); await typeIn(page, '#monYears', 3);
  await typeIn(page, '#monYears', 31);
  let n = await note(page);
  ok(n[1] && /1 to 30/.test(n[0]), 'years 31: refused with the reason');
  eq(await page.$eval('#monView', v => v.classList.contains('mon-stale')), true, '... the old result is dimmed');
  await page.click('#printBtn'); await settle(page, 50);
  ok((await txt(page, '#printNote')).includes('Fix the number'), '... and printing is refused');
  eq(await page.evaluate(() => window.__printCalls), 0, '... print() was not called');
  await typeIn(page, '#monYears', 3);
  n = await note(page); eq(n, ['', false], 'typing a good value clears the note');
  await typeIn(page, '#monRate', 101); ok((await note(page))[1], 'a rate of 101% is refused'); await typeIn(page, '#monRate', 5);
  await typeIn(page, '#monPrincipal', '12.345'); ok((await note(page))[1], 'a principal with three decimal places is refused'); await typeIn(page, '#monPrincipal', 1000);

  // ---- markup and commission ----
  await page.selectOption('#monPanel', 'markup'); await settle(page, 60);
  eq(await eqLines(page), ['$40.00 cost plus 25% markup: $10.00 markup, selling price $50.00', '6% commission on $2,500.00 of sales: $150.00'], 'markup $40 at 25% is $50; commission 6% of $2,500 is $150');
  eq(await page.$$eval('#monView svg.mon-svg', s => s.length), 2, 'each has its bar');
  ok((await page.$$eval('#monView svg.mon-svg:first-of-type text', ts => ts.map(t => t.textContent))).includes('cost = $40.00'), 'the markup bar names the cost');
  ok((await page.$$eval('#monView .mon-note', ns => ns.map(t => t.textContent))).join(' ').includes('percent of the cost') && (await page.$$eval('#monView .mon-note', ns => ns.map(t => t.textContent))).join(' ').includes('percent of the sales'), 'the words: markup is of the cost, commission is of the sales');
  await textFit(page, 'markup panel');
  await typeIn(page, '#monCost', '33.33'); await typeIn(page, '#monMarkup', 12.5);
  eq((await eqLines(page))[0], '$33.33 cost plus 12.5% markup: about $4.17 markup, selling price $37.50', 'a rounded markup says about, once');
  await typeIn(page, '#monMarkup', 300); await typeIn(page, '#monCost', '999,999,999.99'); await textFit(page, 'markup 300% of the highest cost');
  await typeIn(page, '#monMarkup', 0); await textFit(page, 'markup 0%');
  await typeIn(page, '#monMarkup', 3); await typeIn(page, '#monCost', 40); await textFit(page, 'markup 3%');
  await typeIn(page, '#monComm', 100); await typeIn(page, '#monSales', '999,999,999.99'); await textFit(page, 'commission 100% of the highest sales');
  await typeIn(page, '#monComm', 0.1); await textFit(page, 'commission 0.1%');
  await typeIn(page, '#monComm', 101); ok((await note(page))[1], 'a commission past 100% is refused'); await typeIn(page, '#monComm', 6); await typeIn(page, '#monSales', 2500);

  // ---- percent error ----
  await page.selectOption('#monPanel', 'error'); await settle(page, 60);
  eq(await eqLine(page), 'Measured 9.5, accepted 9.8: percent error about 3.1%', '9.5 against 9.8 is about 3.1%');
  ok((await txt(page, '#monView .eq-gap')).includes('below the accepted value'), 'it says which side the measurement is on');
  await textFit(page, 'percent error');
  await typeIn(page, '#monMeasured', 5); await typeIn(page, '#monAccepted', 4);
  eq(await eqLine(page), 'Measured 5, accepted 4: percent error 25%', 'an exact answer has no "about"');
  await typeIn(page, '#monAccepted', 0);
  n = await note(page);
  ok(n[1] && /cannot be 0/.test(n[0]) && /divide by 0/.test(n[0]), 'an accepted value of 0 is refused, with the reason');
  await typeIn(page, '#monAccepted', '-4'); await typeIn(page, '#monMeasured', '-5');
  eq(await eqLine(page), `Measured ${M}5, accepted ${M}4: percent error 25%`, 'negative values (temperatures): the size of the accepted value is the divisor, and a real minus sign is written');
  ok((await txt(page, '#monView .eq-work')).includes('size of the accepted value'), '... and the work says so');
  await textFit(page, 'percent error, negative values');
  await typeIn(page, '#monMeasured', '-4'); eq((await eqLine(page)).endsWith('percent error 0%'), true, 'equal values: 0%');
  await typeIn(page, '#monMeasured', '1,000'); await typeIn(page, '#monAccepted', '0.01');
  ok((await eqLine(page)).endsWith('9,999,900%'), 'a huge percent gets thousands separators');
  await textFit(page, 'percent error, huge');
  await typeIn(page, '#monMeasured', '999,999,999.99'); await typeIn(page, '#monAccepted', '-999,999,999.99'); await textFit(page, 'percent error, highest and lowest');
  await typeIn(page, '#monMeasured', 'abc'); ok((await note(page))[1], 'text is refused');
  await page.context().close();

  // ---- saved settings: the other tabs' shape until a Money field is used ----
  page = await open();
  await page.click('#tab-money'); await settle(page, 60);
  let saved = JSON.parse(await page.evaluate(() => localStorage.getItem('pbg:settings')));
  eq([saved.tab, 'mon' in saved], ['money', false], 'choosing the Money tab saves the tab and nothing else new');
  await page.selectOption('#monPanel', 'error'); await typeIn(page, '#monAccepted', 12.5); await settle(page, 60);
  saved = JSON.parse(await page.evaluate(() => localStorage.getItem('pbg:settings')));
  eq([saved.tab, saved.mon.panel, saved.mon.accepted, saved.mon.measured], ['money', 'error', 1250, 950], 'a Money field saves under "mon" in the same key');
  await page.reload({ waitUntil: 'load' }); await settle(page, 120);
  eq([await page.$eval('#monPanel', s => s.value), await page.$eval('#monAccepted', i => i.value), await page.$eval('#tab-money', b => b.getAttribute('aria-selected'))], ['error', '12.5', 'true'], 'the panel and the numbers come back after a reload');
  await page.context().close();

  // damaged settings
  for (const [name, settings, want] of [
    ['an unknown tab', { tab: 'moneyx' }, ['of', null]],
    ['an unknown panel', money({ panel: 'loans' }), ['money', 'interest']],
    ['a panel that is a number', money({ panel: 7, principal: 'x', rate: -1, years: 99, accepted: 0 }), ['money', 'interest']],
    ['junk in the key', '{not json', ['of', null]],
    ['mon that is a string', { tab: 'money', mon: 'lots' }, ['money', 'interest']],
  ]) {
    page = await open({ settings });
    const tab = await page.$eval('[role=tab][aria-selected=true]', b => b.dataset.tab);
    const panel = want[1] === null ? null : await page.$eval('#monPanel', s => s.value);
    eq([tab, panel], want, `damaged setting (${name}) opens cleanly`);
    if (want[1]) {
      eq(await eqLine(page), '$1,000.00 at 5% for 3 years: simple $1,150.00, compound $1,157.63', `... with the defaults for what was bad (${name})`);
      eq(await page.$eval('#monAccepted', i => i.value), '9.8', '... accepted value defaults, never 0');
    }
    await page.context().close();
  }

  // ---- one sentence for a screen reader, once ----
  page = await open({ settings: money({ panel: 'interest' }) });
  await page.evaluate(() => { window.__live = []; new MutationObserver(() => window.__live.push(document.getElementById('live').textContent)).observe(document.getElementById('live'), { childList: true, characterData: true, subtree: true }); });
  await page.locator('#monPrincipal').click(); await page.keyboard.press('Control+A');
  for (const ch of '2500') { await page.keyboard.type(ch); await page.waitForTimeout(60); }
  await settle(page, 1400);
  const live = await page.evaluate(() => window.__live);
  eq(live.length, 1, 'typing 2500 gave the screen reader one announcement, not one per key');
  ok(/^\$2,500\.00 at 5% for 3 years: simple interest gives \$2,875\.00 and compound interest gives \$2,894\.06\./.test(live[0] || ''), 'that announcement is the one sentence: ' + live[0]);
  eq(await page.$eval('#live', n => n.getAttribute('aria-live')), 'polite', 'in a polite live region');
  eq(await page.$$eval('#monView table caption', c => c.length), 1, 'the table has a caption');
  eq(await page.$$eval('#monView th[scope]', c => c.length > 0), true, 'and header cells with scope');
  await page.context().close();

  // ---- fullscreen at 1280x720: text at least 24 px ----
  for (const panel of ['interest', 'markup', 'error']) {
    page = await open({ width: 1280, height: 720, settings: money({ panel }) });
    await page.click('#fullscreenBtn'); await settle(page, 300);
    const small = await page.evaluate(() => {
      const out = [], root = document.getElementById('monView');
      const px = el => parseFloat(getComputedStyle(el).fontSize);
      root.querySelectorAll('.eq-line, .eq-work, .eq-gap, .mon-note, .legend li, .mon-table th, .mon-table td, .mon-table caption').forEach(e => { if (e.textContent.trim() && px(e) < 23.99) out.push(`${e.className || e.tagName} ${px(e).toFixed(1)}px: ${e.textContent.slice(0, 30)}`); });
      root.querySelectorAll('svg.mon-svg').forEach(svg => {
        const k = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        svg.querySelectorAll('text').forEach(t => { const f = px(t) * k; if (t.textContent.trim() && f < 23.99) out.push(`svg "${t.textContent}" ${f.toFixed(1)}px`); });
      });
      return out;
    });
    eq(small, [], `fullscreen 1280x720, ${panel}: all text is 24 px or more`);
    await textFit(page, `fullscreen ${panel}`);
    await page.context().close();
  }

  // ---- 1024x768 ----
  for (const panel of ['interest', 'markup', 'error']) {
    page = await open({ width: 1024, height: 768, settings: money({ panel, years: 30 }) });
    await textFit(page, `1024x768 ${panel}`); await hscroll(page, `1024x768 ${panel}`, 1024);
    await page.context().close();
  }

  // ---- 360 px ----
  for (const panel of ['interest', 'markup', 'error']) {
    page = await open({ width: 360, height: 760, settings: money({ panel, years: 30 }) });
    await hscroll(page, `Money, ${panel}`, 360);
    const tw = await page.$$eval('.mon-tables', ts => ts.map(t => t.scrollWidth <= t.clientWidth));
    ok(tw.every(Boolean), `360 px ${panel}: the tables fit without their own scroll`);
    await page.context().close();
  }

  // ---- print ----
  for (const [panel, years] of [['interest', 30], ['interest', 1], ['interest', 10], ['markup', 3], ['error', 3]]) {
    page = await open({ settings: money({ panel, years }) });
    const sheet = await (async () => { await page.click('#printBtn'); await settle(page, 80); return page.$eval('#printArea', a => ({ eq: [...a.querySelectorAll('.pbg-eq')].map(p => p.textContent), rows: a.querySelectorAll('.mon-table tbody tr').length, h: a.querySelector('h3').textContent })); })();
    eq(sheet.h, { interest: 'Simple and compound interest', markup: 'Markup and commission', error: 'Percent error' }[panel], `${panel} ${years}: the sheet has its title`);
    const live = await eqLines(page).then(x => x.length ? x : [null]); const screenEq = live.filter(Boolean).length ? live : [await eqLine(page)];
    eq(sheet.eq, screenEq, `${panel} ${years}: the printed equation line is the screen's`);
    if (panel === 'interest') eq(sheet.rows, years, `${panel} ${years}: the printed table has ${years} rows`);
    eq(await printPages(page, '0.5in'), 1, `${panel} ${years}: 1 page at 0.5 in margins`);
    eq(await printPages(page, '0.4in'), 1, `${panel} ${years}: 1 page at 0.4 in margins`);
    if (panel === 'interest' && years === 30) {
      eq(await page.evaluate(() => PrintKit.preview ? true : false), true, 'the print kit preview exists');
      await page.emulateMedia({ media: 'screen' });
      await page.click('#previewBtn'); await settle(page, 400);
      const count = await page.evaluate(() => { const t = document.querySelector('.pk-preview, [class*=preview] [class*=count], dialog'); return t ? t.textContent : ''; });
      ok(/1/.test(count), 'the preview opens for the Money view');
    }
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const panel of ['interest', 'markup', 'error']) {
      page = await open({ dark, settings: money({ panel }) });
      const v = await a11yScan(page);
      eq(v.map(x => x.id + ' ' + x.nodes.join('|')), [], `axe: nothing serious, Money ${panel}, ${dark ? 'dark' : 'light'}`);
      await page.context().close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
eq(errors, [], 'no console errors');
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
