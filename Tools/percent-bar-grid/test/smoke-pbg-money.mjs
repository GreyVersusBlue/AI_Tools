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
// Fix pass 1 adds: every bar's height is to scale (its value over the axis, from $0, the table's numbers) and the
// gap's too; a gap that is only rounding is never a negative "more"; in full screen at 1280x720, 1024x768 and 1920x1080
// the headline, the whole chart down to its $0 line and years, and the legend are inside the window for every panel
// at 1, 3, 10 and 30 years and the extremes; a sweep of extremes finds no overlapping or escaping label; a refusal
// survives another tab and back; Ctrl+P after a closed preview and a changed number prints the new numbers; the
// printed interest sheet is one page on Letter and A4 at 0.4 and 0.5 in for the extremes.
//
// Port 11080. Exits 1 on any failure. Run it again under FONTCONFIG_FILE=<dejavu conf>.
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
const printPages = async (page, margin, paper = 'letter') => {
  await page.evaluate(([m, p]) => PrintKit.setPage({ paper: p, orientation: 'portrait', margin: m }), [margin, paper]);
  await page.click('#printBtn'); await settle(page, 100);
  await page.emulateMedia({ media: null });
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
  return pdfPages(buf);
};

/* every bar's height is its value over the axis, from $0, and the table says the same: the gap too */
async function scaleCheck(page, label) {
  const bad = await page.evaluate(() => {
    const out = [], svg = document.querySelector('#monView svg.mon-chart');
    if (!svg) return ['no interest chart'];
    const axisY = Number(svg.querySelector('.m-axis').getAttribute('y1'));
    const rects = [...svg.querySelectorAll('rect[data-cents]')].map(r => ({ r, c: Number(r.dataset.cents), x: Number(r.getAttribute('x')), y: Number(r.getAttribute('y')), h: Number(r.getAttribute('height')), kind: r.dataset.kind, year: Number(r.dataset.year) }));
    const ks = rects.filter(q => q.c > 0).map(q => q.h / q.c);
    if (!ks.length) return ['no bars'];
    const k = ks[0];
    rects.forEach(q => {
      if (Math.abs(q.h - q.c * k) > 0.002 * Math.max(1, q.c * k) + 0.002) out.push(`${q.kind} year ${q.year}: height ${q.h.toFixed(3)} is not ${q.c} x ${k}`);
      if (q.kind !== 'gap' && Math.abs(q.y + q.h - axisY) > 0.01) out.push(`${q.kind} year ${q.year}: bottom ${q.y + q.h} is not on the $0 line ${axisY}`);
      if (q.y + q.h > axisY + 0.01) out.push(`${q.kind} year ${q.year}: drawn below the $0 line`);
      if (q.h < 0) out.push(`${q.kind} year ${q.year}: negative height`);
    });
    const cents = t => Number(t.replace(/[$,]/g, '').replace('.', ''));
    const tbl = {};
    document.querySelectorAll('#monView .mon-table tbody tr').forEach(tr => { const c = [...tr.children].map(x => x.textContent); tbl[Number(c[0])] = { simple: cents(c[1]), compound: cents(c[2]), gap: c[3] }; });
    Object.keys(tbl).forEach(y => {
      const mine = rects.filter(q => q.year === Number(y)), sBar = mine.find(q => q.kind === 'simple'), cBar = mine.find(q => q.kind === 'compound'), gBar = mine.find(q => q.kind === 'gap');
      if (!sBar || sBar.c !== tbl[y].simple) out.push(`year ${y}: the simple bar says ${sBar && sBar.c}, the table ${tbl[y].simple}`);
      const comp = cBar.c + (gBar ? gBar.c : 0);
      if (comp !== tbl[y].compound) out.push(`year ${y}: the compound bar says ${comp}, the table ${tbl[y].compound}`);
      if (gBar) { if (cents(tbl[y].gap) !== gBar.c) out.push(`year ${y}: the gap bar says ${gBar.c}, the table ${tbl[y].gap}`); if (Math.abs(gBar.y + gBar.h - cBar.y) > 0.01) out.push(`year ${y}: the gap does not sit on the compound bar`); }
      else if (tbl[y].gap !== '$0.00' && tbl[y].gap !== 'rounding') out.push(`year ${y}: no gap drawn but the table says ${tbl[y].gap}`);
    });
    return out;
  });
  eq(bad, [], `${label}: every bar's height is to scale and agrees with the table, none below $0`);
}
/* full screen: the headline, the whole picture down to its $0 line or axis, and the legend are in the window */
async function fullFit(page, label) {
  const bad = await page.evaluate(() => {
    const H = window.innerHeight, out = [], root = document.getElementById('monView');
    const stage = document.getElementById('stageArea');
    if (!stage.classList.contains('is-fullscreen')) out.push('not in full screen');
    const inside = (el, what) => { if (!el) { out.push('no ' + what); return; } const r = el.getBoundingClientRect(); if (r.top < -0.5 || r.bottom > H + 0.5) out.push(`${what} is ${r.top.toFixed(0)} to ${r.bottom.toFixed(0)}, window is ${H}`); };
    inside(root.querySelector('.eq-line'), 'the headline');
    root.querySelectorAll('svg.mon-svg').forEach((s, i) => inside(s, 'picture ' + i));
    root.querySelectorAll('.legend').forEach((l, i) => inside(l, 'legend ' + i));
    const g = root.querySelector('.eq-gap'); if (g) inside(g, 'the gap sentence');
    if (stage.scrollTop > 0) out.push('scrolled');
    return out;
  });
  eq(bad, [], `${label}: headline, picture and legend are inside the window`);
}
const goFull = async page => { await page.click('#fullscreenBtn'); await settle(page, 1000); };

try {
  console.log('100 Percent Bar & Grid, Money and error tab');

  // ---- the tab, the menu, the spec's numbers ----
  let page = await open();
  eq(await page.$$eval('[role=tab]', bs => bs.map(b => b.textContent)), ['Percent of', 'Percent change', 'Discount', 'Tax and tip', 'Money and error'], 'five tabs, the new one last');
  await page.click('#tab-money'); await settle(page, 60);
  eq(await page.$eval('#tab-money', b => b.getAttribute('aria-selected')), 'true', 'the Money tab is selected');
  eq(await page.$eval('#monPanel', s => [s.value, [...s.options].map(o => o.value)]), ['interest', ['interest', 'markup', 'commission', 'error']], 'the Show menu has four panels (markup and commission one at a time), interest first');
  eq(await page.$$eval('#panel .field:not(#monControls .field)', fs => fs.filter(f => !f.closest('[hidden]') && f.offsetParent).length), 0, 'the four older tabs\' fields are hidden here');
  eq(await page.$eval('#eqLine', n => n.hidden), true, 'the older equation line and pictures are out of the way');
  eq(await eqLine(page), '$1,000.00 at 5% for 3 years: simple $1,150.00, compound $1,157.63', 'interest: the spec\'s equation line');
  eq(await bars(page), ['simple', 'compound', 'simple', 'compound', 'simple', 'compound'], 'interest: a pair of bars per year (3 years)');
  eq(await tableRows(page), [['1', '$1,050.00', '$1,050.00', '$0.00'], ['2', '$1,100.00', '$1,102.50', '$2.50'], ['3', '$1,150.00', '$1,157.63', '$7.63']], 'the table says the same numbers as the line');
  ok((await txt(page, '#monView .eq-gap')).startsWith('Compound is $7.63 more than simple.'), 'the gap is said in words');
  eq(await page.$$eval('#monView .m-val', ts => ts.map(t => t.textContent)), ['$1,050.00', '$1,050.00', '$1,100.00', '$1,102.50', '$1,150.00', '$1,157.63'], 'at 3 years every bar says its balance, the chart agreeing with the table');
  eq(await page.$$eval('#monView .m-year', ts => ts.map(t => t.textContent)), ['1', '2', '3'], 'year labels 1, 2, 3');
  ok(/bars for each year from \$0/i.test(await page.$eval('#monView svg.mon-svg title', t => t.textContent)), 'the chart has a text alternative');
  eq(await page.$eval('#monView svg.mon-svg', s => s.getAttribute('role')), 'img', '... role img');
  eq(await page.$$eval('#monView .legend li', ls => ls.map(l => l.textContent.split(':')[0])), ['Simple', 'Compound', 'Gap'], 'the legend names what is drawn, gap included');
  await scaleCheck(page, '$1,000 at 5% for 3 years');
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
  await typeIn(page, '#monPrincipal', '1000000'); await typeIn(page, '#monRate', 0.1); await typeIn(page, '#monYears', 10);
  ok(/too thin to see/.test(await txt(page, '#monView .eq-gap')), 'a gap too thin to see to scale is said in words, with the number first');
  await scaleCheck(page, '$1,000,000 at 0.1% for 10 years (thin gaps are not enlarged)');
  await typeIn(page, '#monRate', 5);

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

  // the highest principal at the highest rate (the page's limits: $1,000,000 and 50%)
  await typeIn(page, '#monPrincipal', '1,000,000'); await typeIn(page, '#monRate', 50); await typeIn(page, '#monYears', 30);
  eq(await eqLine(page), '$1,000,000.00 at 50% for 30 years: simple $16,000,000.00, compound $191,751,059,276.91', 'the highest principal, rate and years, said whole');
  ok((await tableRows(page))[29][2] === '$191,751,059,276.91', '... the table agrees');
  await scaleCheck(page, 'highest values'); await textFit(page, 'highest numbers'); await hscroll(page, 'highest numbers', 1280);
  await typeIn(page, '#monPrincipal', '1000000.01'); const n0 = await note(page);
  ok(n0[1] && /\$1 to \$1,000,000/.test(n0[0]), 'a principal over $1,000,000 is refused, saying the limit');
  await typeIn(page, '#monPrincipal', '0.99'); ok((await note(page))[1], '... and under $1');
  await typeIn(page, '#monPrincipal', 100); await typeIn(page, '#monRate', 50.1); ok(/0% to 50%/.test((await note(page))[0]), 'a rate over 50% is refused, saying the limit'); await typeIn(page, '#monRate', 50);

  // $1 principal: the axis has no repeated labels
  for (const [r, y] of [[0, 1], [0, 30], [1, 3], [50, 30], [50, 1], [5, 10]]) {
    await typeIn(page, '#monRate', r); await typeIn(page, '#monYears', y);
    const labs = await page.$$eval('#monView .m-tick:not(.m-year)', ts => ts.map(t => t.textContent).filter(t => t !== 'Year'));
    eq(new Set(labs).size, labs.length, `$1 at ${r}% for ${y} years: no repeated axis label (${labs.join(' ')})`);
    await textFit(page, `$1 at ${r}% for ${y} years`); await scaleCheck(page, `$1 at ${r}% for ${y} years`);
  }
  await typeIn(page, '#monPrincipal', 1000); await typeIn(page, '#monRate', 5); await typeIn(page, '#monYears', 3);

  // a gap that is only rounding is never a negative "more"
  await typeIn(page, '#monPrincipal', 12); await typeIn(page, '#monRate', 0.2);
  ok(/only by rounding to the cent/.test(await txt(page, '#monView .eq-gap')) && !/more than/.test(await txt(page, '#monView .eq-gap')), '$12 at 0.2% for 3 years: the sentence says rounding, not a negative "more"');
  eq((await tableRows(page)).map(r => r[3]), ['$0.00', 'rounding', 'rounding'], '... the table says "rounding"');
  eq(await page.$$eval('#monView .m-gap', r => r.length), 0, '... and no gap is drawn');
  ok(!/[-\u2212]\$/.test(await page.$eval('#monView', v => v.textContent)), '... and no negative dollar amount is written anywhere');
  await scaleCheck(page, '$12 at 0.2%');
  await typeIn(page, '#monPrincipal', 1000); await typeIn(page, '#monRate', 5);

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

  // ---- markup, then commission (one at a time) ----
  await page.selectOption('#monPanel', 'markup'); await settle(page, 60);
  eq(await eqLines(page), ['$40.00 cost plus 25% markup: $10.00 markup, selling price $50.00'], 'markup $40 at 25% is $50');
  eq(await page.$$eval('#monView svg.mon-svg', s => s.length), 1, 'it has its bar');
  ok((await page.$$eval('#monView svg.mon-svg text', ts => ts.map(t => t.textContent))).includes('cost = $40.00'), 'the markup bar names the cost');
  ok((await txt(page, '#monView .mon-note')).includes('percent of the cost'), 'the words: markup is of the cost');
  await textFit(page, 'markup panel');
  await typeIn(page, '#monCost', '33.33'); await typeIn(page, '#monMarkup', 12.5);
  eq((await eqLines(page))[0], '$33.33 cost plus 12.5% markup: about $4.17 markup, selling price $37.50', 'a rounded markup says about, once');
  for (const [c, m] of [['999,999,999.99', 300], ['999,999,999.99', 0], ['0', 0], ['40', 3], ['0.01', 300], ['40', 0.1], ['1', 100]]) {
    await typeIn(page, '#monMarkup', m); await typeIn(page, '#monCost', c); await textFit(page, `markup ${m}% of ${c}`);
  }
  await typeIn(page, '#monMarkup', 25); await typeIn(page, '#monCost', 40);
  await page.selectOption('#monPanel', 'commission'); await settle(page, 60);
  eq(await eqLines(page), ['6% commission on $2,500.00 of sales: $150.00'], 'commission 6% of $2,500 is $150');
  ok((await txt(page, '#monView .mon-note')).includes('percent of the sales'), 'the words: commission is of the sales');
  await textFit(page, 'commission panel');
  for (const [c, sl] of [[0, '2,500'], [0, '0'], [100, '999,999,999.99'], [0.1, '1'], [0.1, '999,999,999.99'], [6, '0.01'], [100, '0'], [50, '1']]) {
    await typeIn(page, '#monComm', c); await typeIn(page, '#monSales', sl); await textFit(page, `commission ${c}% of ${sl}`);
  }
  await typeIn(page, '#monComm', 0); await typeIn(page, '#monSales', 2500);
  eq(await page.$$eval('#monView svg.mon-svg text', ts => ts.map(t => t.textContent).filter(t => t === '0%' || t === '$0.00').sort()), ['$0.00', '0%'], '0% commission: one "0%" and one "$0.00" on the line, not two on top of each other');
  await typeIn(page, '#monComm', 101); ok((await note(page))[1], 'a commission past 100% is refused'); await typeIn(page, '#monComm', 6);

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

  // ---- a refusal survives another tab and back, is announced once, and the field says it is invalid ----
  page = await open({ settings: money({ panel: 'interest' }) });
  await page.evaluate(() => { window.__live = []; new MutationObserver(() => window.__live.push(document.getElementById('live').textContent)).observe(document.getElementById('live'), { childList: true, characterData: true, subtree: true }); });
  await typeIn(page, '#monYears', 31); await settle(page, 1300);
  eq(await page.$eval('#monYears', i => i.getAttribute('aria-invalid')), 'true', 'a refused field has aria-invalid');
  eq((await page.evaluate(() => window.__live)).length, 1, 'a refusal is announced once');
  ok(/1 to 30/.test((await page.evaluate(() => window.__live))[0] || ''), '... with the reason');
  await page.click('#tab-of'); await settle(page, 60);
  eq(await page.$eval('#inputNote', n => n.textContent), '', 'on another tab the Money message is not shown');
  await page.click('#tab-money'); await settle(page, 80);
  n = await note(page);
  ok(n[1] && /1 to 30/.test(n[0]), 'back on Money the refusal message is there again');
  eq([await page.$eval('#monYears', i => i.value), await page.$eval('#monYears', i => i.getAttribute('aria-invalid'))], ['31', 'true'], '... with the bad text still in its field, marked invalid');
  await typeIn(page, '#monYears', 3);
  eq(await page.$eval('#monYears', i => i.getAttribute('aria-invalid')), null, 'a good value takes the mark off');
  await page.context().close();

  // ---- Ctrl+P after a preview was closed and a number changed prints the new numbers ----
  for (const [name, settings, sel, newVal, want] of [
    ['Money', money({ panel: 'interest' }), '#monPrincipal', '2500', '$2,500.00 at 5%'],
    ['Percent of', { tab: 'of', whole: 8000, pct: { of: 350 } }, '#wholeInput', '90', '35% of 90 = 31.5'],
  ]) {
    page = await open({ settings });
    await page.click('#previewBtn'); await settle(page, 400);
    await page.keyboard.press('Escape'); await settle(page, 300);
    await page.evaluate(() => { const d = document.querySelector('dialog[open], .pk-preview'); if (d && d.querySelector) { const b = [...d.querySelectorAll('button')].find(x => /close|done|cancel/i.test(x.textContent)); if (b) b.click(); } });
    await settle(page, 200);
    await typeIn(page, sel, newVal);
    const txt2 = await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); return document.getElementById('printArea').textContent; });
    ok(txt2.includes(want), `${name}: preview, close, change a number, Ctrl+P: the sheet has the new numbers (${want})`);
    await page.context().close();
  }

  // ---- full screen: the whole picture is in the window, every panel, three window sizes ----
  const FULL = [
    ['interest', [[1000, 5, 1], [1000, 5, 3], [1000, 5, 10], [1000, 5, 30], [1000000, 50, 30], [1000000, 50, 3], [1000000, 50, 1], [1, 0, 30], [1, 50, 30], [12, 0.2, 3], [1000000, 0.1, 10]]],
    ['markup', [['40', 25], ['999,999,999.99', 300], ['0', 0]]],
    ['commission', [['2,500', 6], ['999,999,999.99', 100], ['2,500', 0]]],
    ['error', [['9.5', '9.8'], ['0.01', '1,000,000'], ['-5', '-4']]],
  ];
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    page = await open({ width: w, height: h, settings: money({ panel: 'interest' }) });
    await goFull(page);
    for (const [panel, cases] of FULL) {
      await page.selectOption('#monPanel', panel); await settle(page, 700);
      for (const c of cases) {
        if (panel === 'interest') { await typeIn(page, '#monPrincipal', c[0]); await typeIn(page, '#monRate', c[1]); await typeIn(page, '#monYears', c[2]); }
        else if (panel === 'markup') { await typeIn(page, '#monCost', c[0]); await typeIn(page, '#monMarkup', c[1]); }
        else if (panel === 'commission') { await typeIn(page, '#monSales', c[0]); await typeIn(page, '#monComm', c[1]); }
        else { await typeIn(page, '#monMeasured', c[0]); await typeIn(page, '#monAccepted', c[1]); }
        await settle(page, 450);
        const label = `full screen ${w}x${h}, ${panel} ${c.join(' / ')}`;
        await fullFit(page, label); await textFit(page, label);
        if (panel === 'interest') await scaleCheck(page, label);
      }
    }
    if (w === 1280) {   // text at least 24 px at 1280x720
      for (const panel of ['interest', 'markup', 'commission', 'error']) {
        await page.selectOption('#monPanel', panel); await settle(page, 700);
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
      }
    }
    await page.context().close();
  }

  // ---- the page (not full screen) at 1280x900 and 1024x768: extremes, no label collides or escapes ----
  for (const [w, h] of [[1280, 900], [1024, 768]]) {
    page = await open({ width: w, height: h, settings: money({ panel: 'interest' }) });
    for (const [pr, r, y] of [[100, 0, 1], [100, 500, 30], [100000000, 500, 30], [100000000, 500, 1], [100000000, 500, 2], [100000000, 500, 3], [123456789, 500, 3], [100000, 50, 3], [1200, 2, 3], [100000, 0, 30], [99999999, 499, 3], [100, 1, 2]]) {
      await typeIn(page, '#monPrincipal', (pr / 100).toFixed(2)); await typeIn(page, '#monRate', r / 10); await typeIn(page, '#monYears', y);
      if (pr > 100000000) continue;
      await textFit(page, `${w}x${h} interest ${pr / 100} at ${r / 10}% for ${y}`); await scaleCheck(page, `${w}x${h} interest ${pr / 100} at ${r / 10}% for ${y}`);
    }
    for (const panel of ['markup', 'commission', 'error']) {
      await page.selectOption('#monPanel', panel); await settle(page, 80);
      await textFit(page, `${w}x${h} ${panel}`); await hscroll(page, `${w}x${h} ${panel}`, w);
    }
    await page.context().close();
  }

  // ---- percent error is not to scale, and says so ----
  page = await open({ settings: money({ panel: 'error', measured: 1, accepted: 100000000 }) });
  ok((await txt(page, '#monView .mon-scale')).startsWith('Not to scale'), 'percent error: the picture says it is not to scale');
  ok(/not to scale/.test(await page.$eval('#monView svg.mon-svg title', t => t.textContent)), '... and so does its text alternative');
  await page.context().close();

  // ---- 360 px, extremes, the page's own font and DejaVu (run the suite both ways) ----
  for (const [panel, extra] of [['interest', { years: 30 }], ['interest', { years: 30, principal: 100000000, rate: 500 }], ['interest', { years: 1, principal: 100000000, rate: 500 }], ['markup', { cost: 99999999999, markup: 3000 }], ['commission', { sales: 99999999999, comm: 1000 }], ['error', { measured: 99999999999, accepted: 1 }], ['error', { measured: -99999999999, accepted: 99999999999 }]]) {
    page = await open({ width: 360, height: 760, settings: money({ panel, ...extra }) });
    await hscroll(page, `Money, ${panel} ${JSON.stringify(extra)}`, 360);
    const tw = await page.$$eval('.mon-tables', ts => ts.map(t => t.scrollWidth <= t.clientWidth));
    if (!extra.principal) ok(tw.every(Boolean), `360 px ${panel}: the tables fit without their own scroll`);
    await page.context().close();
  }

  // ---- print: one page for every allowed value, Letter and A4, 0.4 and 0.5 in ----
  const PRINTS = [
    ['interest', { years: 30 }], ['interest', { years: 30, principal: 100000000, rate: 500 }], ['interest', { years: 30, principal: 100, rate: 0 }],
    ['interest', { years: 30, principal: 123456789, rate: 333 }], ['interest', { years: 1 }], ['interest', { years: 10 }], ['interest', { years: 13, principal: 99999999, rate: 499 }],
    ['markup', { markup: 3000, cost: 99999999999 }], ['commission', {}], ['error', {}], ['error', { measured: -99999999999, accepted: 1 }],
  ];
  for (const [panel, extra] of PRINTS) {
    page = await open({ settings: money({ panel, ...extra }) });
    await page.click('#printBtn'); await settle(page, 80);
    const sheet = await page.$eval('#printArea', a => ({ eq: [...a.querySelectorAll('.pbg-eq')].map(p => p.textContent), rows: a.querySelectorAll('.mon-table tbody tr').length, h: a.querySelector('h3').textContent, note: a.querySelector('.mon-note') ? getComputedStyle(a.querySelector('.mon-note')).color : 'rgb(0, 0, 0)' }));
    eq(sheet.h, { interest: 'Simple and compound interest', markup: 'Markup', commission: 'Commission', error: 'Percent error' }[panel], `${panel}: the sheet has its title`);
    eq(sheet.eq, [await eqLine(page)], `${panel}: the printed equation line is the screen's`);
    if (panel === 'interest') eq(sheet.rows, extra.years || 3, `${panel} ${JSON.stringify(extra)}: the printed table has every year`);
    eq(sheet.note, 'rgb(0, 0, 0)', `${panel}: the note is black on paper`);
    for (const paper of ['letter', 'a4']) for (const margin of ['0.4in', '0.5in']) {
      eq(await printPages(page, margin, paper), 1, `${panel} ${JSON.stringify(extra)}: 1 page on ${paper} at ${margin} margins`);
    }
    if (panel === 'interest' && extra.years === 30 && !extra.principal) {
      await page.emulateMedia({ media: 'screen' });
      await page.click('#previewBtn'); await settle(page, 400);
      const count = await page.evaluate(() => { const t = document.querySelector('.pk-preview, [class*=preview] [class*=count], dialog'); return t ? t.textContent : ''; });
      ok(/1/.test(count), 'the preview opens for the Money view');
    }
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const panel of ['interest', 'markup', 'commission', 'error']) {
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
