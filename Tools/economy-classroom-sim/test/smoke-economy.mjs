// smoke-economy.mjs — the page of 134 Budget / Economy Classroom Simulation (H23), driven in Chromium.
//
//   node Tools/economy-classroom-sim/test/smoke-economy.mjs   (npm run test:economy-sim-smoke)
//
// Pins: a visit stores nothing and throws nothing; the household cards are the engine's households
// for the seed, numbered in order, each with its job, pay, six costs, fixed total, left over, goal
// and event numbers exactly as EcsEngine.amounts() works them out; the event deck is the sixteen
// cards; changing the households, the seed and the events mode redraws and is stored in
// ecs_settings_v1; "deal" mode lists every household's four dealt events in the key and the ledger;
// the ledger helper's balance and savings are EcsEngine.run()'s for what was typed, "short" is said
// in words, the class chart has one bar per household, and Fill in the dealt events fills them; a
// ?economy= link sets the setup and leaves the helper's numbers alone.
//
// CHILDCARE (AI-318): on today's figures every card has a Childcare line, a household with children
// says what it is on its card, and the debrief, the ledger and the key each carry the one-line note;
// a class saved before (a stored setup with no `figures`) loads without an error on the old
// numbers (no Childcare line, the old pay, the helper's balances the engine's on archetype(id, 1)),
// says so with a button, and the button moves it to today's; a link carries the figures, and a link
// with none is today's.
//
// THE CHILD TAX CREDIT (AI-324): pay is the same on both sets of figures; a household with children
// has a Child Tax Credit line ($183 a child) on its card, its record's first column is "Pay + credit",
// its card says what childcare still costs after the credit, the ledger's Pay and the key's Credit
// column are the engine's, the debrief adds the childcare question, the price sheet says what to do
// when savings run out, and the helper says "Savings ran out" in words. An old class has no credit.
//
// LAYOUT, measured from Range rects (never from character counts): at 1280x720, 1920x1080 and
// 1024x768, in every tab, every line of text lies inside its own cell, card or sheet, and no two
// lines in one card or sheet overlap, for ALL 32 households and all 16 events. On paper (print
// media, at the printable width): the same for every household card, every event card and every
// sheet, and no table cell's text runs past the cell.
//
// PRINTING (print() stubbed): Chromium's PDF page count for every piece at 8, 24 and 32 households
// (household cards two to a page, so ceil(n / 2); the deck two pages; the price sheet and the debrief
// one each), printed as a table; Preview opens the kit's dialog without printing; Ctrl+P builds the
// household cards; and axe finds nothing serious in each tab, light and dark. Nothing was printed on paper.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config: GitHub CI has only DejaVu.
// Port 9134. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9134;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/134-economy-classroom-sim.html`;
const TABS = ['households', 'events', 'prices', 'ledger', 'debrief', 'key', 'helper'];

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['ecs-data.js', 'ecs-engine.js']) vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/economy-classroom-sim', f), 'utf8'), ctx);
const D = ctx.EcsData, E = ctx.EcsEngine;
const money = n => (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US');

const server = await serve(PORT);
const browser = await launch();
const errors = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(o => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.confirm = () => true;
    if (o.dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (o.store && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of o.store) localStorage.setItem(k, v);
    }
  }, { dark: !!opts.dark, store: opts.store || null });
  await page.goto(URL + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
const getLS = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);
const seeded = s => [['ecs_settings_v1', JSON.stringify(Object.assign({ n: 24, seed: 1, mode: 'draw', paper: 'letter', tab: 'households', month: 1, ledger: {}, figures: D.FIGURES }, s))]];
/* a class saved before AI-318: the same fields, and no `figures` */
const seededOld = s => [['ecs_settings_v1', JSON.stringify(Object.assign({ n: 24, seed: 1, mode: 'draw', paper: 'letter', tab: 'households', month: 1, ledger: {} }, s))]];
const tab = async (page, t) => { await page.click(`[data-tab="${t}"]`); await settle(page, 60); };

/* Every line box of every text node under each `unitSel` element: inside its own cell or block
   (td, th, li, p, headings, caption, button, label), inside the unit itself, and no two lines of
   one unit overlapping. A cell whose text is wider than the cell (scrollWidth) is reported too.
   Runs in the page; returns the first problems. */
const LAYOUT = `(function (unitSel, limit) {
  var bad = [];
  var units = document.querySelectorAll(unitSel);
  if (!units.length) return ['no ' + unitSel];
  Array.prototype.forEach.call(units, function (unit, ui) {
    var U = unit.getBoundingClientRect(), rects = [];
    var w = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      var pe = n.parentElement, st = getComputedStyle(pe);
      if (st.visibility === 'hidden' || st.display === 'none' || pe.closest('select,svg,option')) continue;
      var own = pe.closest('td,th,li,p,h1,h2,h3,caption,figcaption,button,label,legend') || unit;
      var O = own.getBoundingClientRect();
      var scroller = pe.closest('.ecs-wrapx');
      var r = document.createRange(); r.selectNodeContents(n);
      Array.prototype.forEach.call(r.getClientRects(), function (q) {
        if (q.width < 1 || q.height < 1) return;
        var t = n.textContent.trim().slice(0, 30);
        rects.push({ q: q, t: t, own: own });
        if (q.left < O.left - 1 || q.right > O.right + 1 || q.top < O.top - 1 || q.bottom > O.bottom + 1)
          bad.push(unitSel + '[' + ui + '] outside its ' + own.tagName.toLowerCase() + ': "' + t + '" ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' in ' + [O.left, O.top, O.right, O.bottom].map(Math.round));
        if (!scroller && (q.left < U.left - 1 || q.right > U.right + 1 || q.top < U.top - 1 || q.bottom > U.bottom + 1))
          bad.push(unitSel + '[' + ui + '] outside the unit: "' + t + '"');
      });
    }
    Array.prototype.forEach.call(unit.querySelectorAll('td,th'), function (c) {
      if (c.scrollWidth > c.clientWidth + 1) bad.push(unitSel + '[' + ui + '] cell overflows: "' + c.textContent.trim().slice(0, 30) + '" ' + c.scrollWidth + ' > ' + c.clientWidth);
    });
    for (var i = 0; i < rects.length && bad.length < limit; i++) for (var j = i + 1; j < rects.length; j++) {
      var a = rects[i].q, b = rects[j].q;
      var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push(unitSel + '[' + ui + '] overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
    }
  });
  return bad.slice(0, limit);
})`;
const layout = (page, sel) => page.evaluate(`${LAYOUT}(${JSON.stringify(sel)}, 4)`);
const UNIT = { households: '#view .ecs-hh', events: '#view .ecs-ev', prices: '#view .ecs-sheet', ledger: '#view .ecs-sheet',
  debrief: '#view .ecs-sheet', key: '#view .ecs-sheet', helper: '#view .ecs-help' };

try {
  // ---- first visit: the household cards -----------------------------------------
  {
    const page = await open();
    eq(await stored(page), [], 'a visit stores nothing');
    eq(await page.getAttribute('[data-tab="households"]', 'aria-pressed'), 'true', 'Household cards is the first tab');
    const hh = E.makeHouseholds(24, 1);
    const cards = await page.$$eval('#view .ecs-hh', ns => ns.map(n => ({
      num: n.dataset.household, head: n.querySelector('.ecs-hh-head').textContent,
      costs: Array.from(n.querySelectorAll('.ecs-costs tr')).map(r => r.textContent),
      side: n.querySelector('.ecs-side').textContent
    })));
    eq(cards.length, 24, '24 household cards by default');
    hh.forEach((h, i) => {
      const a = D.archetype(h.archetype), m = E.amounts(a), c = cards[i];
      if (!c) return;
      eq(c.num, String(i + 1), `card ${i + 1} is household ${i + 1}`);
      ok(c.head === `Household ${i + 1}${a.job}${a.household}`, `household ${i + 1}: ${a.job}, ${a.household}`);
      eq(c.costs, [
        'Take-home pay' + money(a.net),
        ...(a.credit ? ['Child Tax Credit' + money(a.credit)] : []),
        ...D.COST_KEYS.map(k => D.COST_LABELS[k] + money(a.costs[k])),
        `Fixed costs (${Math.round(m.share * 100)}% of ${a.credit ? 'pay + credit' : 'pay'})` + money(m.fixed),
        'Left over' + money(m.left)
      ], `household ${i + 1}: pay, any credit, the costs, fixed and left over`);
      ok(c.side.includes(`end month 4 with ${money(m.goalTotal)} or more`) && c.side.includes(`Rent goes up: ${money(m.rent)} a month`) &&
        c.side.includes(`Food prices rise: ${money(m.food)}`) && c.side.includes(`A week without pay: ${money(m.week)}`) &&
        c.side.includes(`Repair bill: ${money(m.repair)}`), `household ${i + 1}: goal and event numbers`);
    });
    await tab(page, 'events');
    eq(await page.$$eval('#view .ecs-ev h3', ns => ns.map(n => n.textContent)), D.EVENTS.map(e => e.title), 'the event deck is the sixteen cards in order');
    eq(await page.$$eval('#view .ecs-ev .ecs-ev-rule', ns => ns.map(n => n.textContent)), D.EVENTS.map(e => e.rule), 'each card shows its rule');
    await tab(page, 'prices');
    eq(await page.$$eval('#view .ecs-prices tbody tr', ns => ns.map(n => n.textContent)), D.WANTS.map(w => w.name + money(w.price) + money(w.price * 0.8)), 'the price sheet lists the wants with their sale prices');
    await tab(page, 'debrief');
    eq(await page.$$eval('#view .ecs-q > p', ns => ns.map(n => n.textContent)), D.DEBRIEF.concat([D.CARE_DEBRIEF]).map((q, i) => `${i + 1}. ${q}`), 'the debrief has the six questions and, on today\'s figures, the childcare one');
    await tab(page, 'ledger');
    eq(await page.$$eval('#view .ecs-ledger tbody tr', ns => ns.length), 24, 'the ledger has a row per household');
    eq(await page.$$eval('#view .ecs-ledger td.dealt', ns => ns.filter(n => n.textContent).length), 0, 'in draw mode the event boxes are blank');
    ok((await stored(page)).includes('ecs_settings_v1') && (await getLS(page, 'ecs_settings_v1')).tab === 'ledger', 'the tab is stored once one is picked');
    await page.close();
  }

  // ---- setup changes, deal mode, the key ------------------------------------------
  {
    const page = await open();
    await page.fill('#nInput', '8'); await page.dispatchEvent('#nInput', 'change');
    await page.fill('#seedInput', '42'); await page.dispatchEvent('#seedInput', 'change');
    eq(await page.$$eval('#view .ecs-hh .ecs-hh-job', ns => ns.map(n => n.textContent)), E.makeHouseholds(8, 42).map(h => D.archetype(h.archetype).job), 'eight households for seed 42');
    await page.check('#modeDeal'); await settle(page, 50);
    const s = await getLS(page, 'ecs_settings_v1');
    eq([s.n, s.seed, s.mode], [8, 42, 'deal'], 'the setup is stored');
    await tab(page, 'key');
    const deal = E.dealEvents(8, 42, 4);
    const rows = await page.$$eval('#view .ecs-dealtable tbody tr', ns => ns.map(r => Array.from(r.querySelectorAll('td')).map(td => td.textContent)));
    eq(rows.length, 8, 'the key lists the dealt events for 8 households');
    ok(rows.every((r, i) => r.every((t, m) => t.startsWith(D.event(deal[i][m]).title))), 'each household\'s four dealt events, in order');
    eq(await page.$$eval('#view .ecs-keytable tbody tr', ns => ns.length), 8, 'the key has a row per household');
    eq(await page.$$eval('#view .ecs-eventkey tbody tr', ns => ns.map(n => n.dataset.event)), D.EVENTS.map(e => e.id), 'every event is a line in the key');
    await tab(page, 'ledger');
    eq(await page.$$eval('#view .ecs-ledger tbody tr:first-child td.dealt', ns => ns.map(n => n.textContent)), deal[0].map(id => D.event(id).short), 'the ledger prints household 1\'s dealt events, by their short names');
    // the helper
    await tab(page, 'helper');
    await page.click('#fillDealtBtn'); await settle(page, 50);
    eq(await page.$eval('#view tr[data-household="1"] select', n => n.value.split(':')[0]), deal[0][0], 'Fill in the dealt events fills month 1');
    const arch1 = D.archetype(E.makeHouseholds(8, 42)[0].archetype);
    await page.selectOption('#view tr[data-household="1"] select', 'bonus'); await settle(page, 30);
    await page.fill('#view tr[data-household="1"] input[data-field="w"]', '25'); await page.dispatchEvent('#view tr[data-household="1"] input[data-field="w"]', 'change');
    await page.fill('#view tr[data-household="1"] input[data-field="s"]', '200'); await page.dispatchEvent('#view tr[data-household="1"] input[data-field="s"]', 'change');
    await settle(page, 30);
    const want1 = E.run(arch1, [{ event: 'bonus', wants: 25, save: 200 }])[0];
    eq(await page.$eval('#view tr[data-household="1"] .ecs-bal', n => n.textContent), money(want1.balance), 'the balance is the engine\'s');
    eq(await page.$eval('#view tr[data-household="1"] .ecs-sav', n => n.textContent), money(want1.savings), 'and the savings after interest');
    eq(await page.$eval('#view tr[data-household="1"] .ecs-check', n => n.textContent), 'OK', 'and it is not short');
    await page.fill('#view tr[data-household="2"] input[data-field="s"]', '5000'); await page.dispatchEvent('#view tr[data-household="2"] input[data-field="s"]', 'change');
    await settle(page, 30);
    ok((await page.$eval('#view tr[data-household="2"] .ecs-check', n => n.textContent)).startsWith('Short by '), 'saving more than it has is "Short by", in words');
    eq(await page.$$eval('#view .ecs-chart svg rect[rx="2"]', ns => ns.length), 8, 'the class chart has a bar per household');
    ok((await page.textContent('#view .ecs-chart figcaption')).includes('not a ranking'), 'and says it is not a ranking');
    await page.click('#view [data-month="2"]'); await settle(page, 50);
    const want2 = E.run(arch1, [{ event: 'bonus', wants: 25, save: 200 }, { event: deal[0][1] }])[1];
    eq(await page.$eval('#view tr[data-household="1"] .ecs-bal', n => n.textContent), money(want2.balance), 'month 2 starts from month 1\'s balance');
    const st = await getLS(page, 'ecs_settings_v1');
    eq([st.month, st.ledger[1][0].e, st.ledger[1][0].w, st.ledger[1][0].s], [2, 'bonus', 25, 200], 'the helper keeps the numbers by household number');
    ok(!JSON.stringify(st).match(/[A-Z][a-z]+ [A-Z][a-z]+/), 'nothing stored looks like a name');
    await page.reload(); await page.waitForSelector('body[data-ready="yes"]');
    eq(await page.$eval('#view tr[data-household="1"] .ecs-bal', n => n.textContent), money(want2.balance), 'the helper comes back on reload');
    // a share link: the setup changes, the helper's numbers stay
    const link = await page.evaluate(() => StateLink.buildShareUrl('economy', { n: 12, seed: 7, mode: 'draw' }, { base: location.origin + location.pathname }));
    await page.goto(link); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 50);
    const sh = await getLS(page, 'ecs_settings_v1');
    eq([sh.n, sh.seed, sh.mode, sh.ledger[1][0].s], [12, 7, 'draw', 200], 'a ?economy= link sets the setup and keeps the helper');
    ok(!(await page.$('#shareNote[hidden]')), 'and says what it did');
    await page.close();
  }

  // ---- layout on screen, every tab, three sizes, all 32 households -------------------
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    for (const mode of ['draw', 'deal']) {
      const page = await open({ width: w, height: h, store: seeded({ n: 32, seed: 3, mode, ledger: { 1: [{ e: 'jobloss', w: 25, s: -400 }] } }) });
      /* AI-324: no amount on a card splits across two lines (the credit's longer Fixed label once pushed "$3,900" onto two) */
      const split = await page.$$eval('#view .ecs-costs td', ns => ns.filter(td => { const r = document.createRange(); r.selectNodeContents(td);
        return new Set(Array.from(r.getClientRects()).filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1; }).map(td => td.textContent));
      eq(split, [], `${w}x${h} ${mode}: every amount on the cards is on one line`);
      for (const t of TABS) {
        await tab(page, t);
        eq(await layout(page, UNIT[t]), [], `${w}x${h} ${mode}, ${t}: every text line inside its cell and unit, none overlapping`);
      }
      await page.close();
    }
  }

  // ---- paper: page counts, layout, preview, Ctrl+P --------------------------------
  const counts = {};
  for (const n of [8, 24, 32]) {
    const page = await open({ width: 720, height: 1000, store: seeded({ n, seed: 5, mode: 'deal' }) });
    counts[n] = {};
    for (const t of TABS.slice(0, 6)) {
      await tab(page, t);
      await page.click('#printBtn'); await settle(page, 60);
      eq(await page.getAttribute('#printArea', 'data-piece'), t, `${n} households: Print builds the ${t}`);
      counts[n][t] = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
      if (n === 32) {
        await page.setViewportSize({ width: t === 'ledger' ? 979 : 720, height: 1000 });
        await page.emulateMedia({ media: 'print' });
        const unit = t === 'households' ? '#printArea .ecs-hh' : t === 'events' ? '#printArea .ecs-ev' : '#printArea .pk-page';
        eq(await layout(page, unit), [], `on paper, ${t}: every text line inside its cell and card or page, none overlapping`);
        await page.emulateMedia({ media: null });
        await page.setViewportSize({ width: 720, height: 1000 });
      }
    }
    eq(counts[n].households, Math.ceil(n / 2), `${n} households: the cards are two to a page (${Math.ceil(n / 2)} pages)`);
    eq([counts[n].events, counts[n].prices, counts[n].debrief], [2, 1, 1], `${n} households: deck 2 pages, price sheet 1, debrief 1`);
    ok(counts[n].ledger >= 1 && counts[n].ledger <= Math.ceil(n / 12), `${n} households: the ledger is ${counts[n].ledger} landscape page(s)`);
    ok(counts[n].key >= 1 && counts[n].key <= 4, `${n} households: the key is ${counts[n].key} page(s)`);
    eq(await page.evaluate(() => window.__printCalls), 6, 'each Print button printed once');
    await page.close();
  }
  console.log('  PDF pages (deal mode):');
  for (const n of [8, 24, 32]) {
    const c = counts[n], total = Object.values(c).reduce((s, x) => s + x, 0);
    console.log(`    ${String(n).padStart(2)} households: cards ${c.households}, events ${c.events}, prices ${c.prices}, ledger ${c.ledger}, debrief ${c.debrief}, key ${c.key}; ${total} in all`);
  }
  {
    const page = await open({ store: seeded({ tab: 'events' }) });
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), 0, 'Preview opens the kit’s dialog and does not print');
    eq(await page.$$eval('#printArea .ecs-ev', ns => ns.length), 16, 'and the deck is built');
    await page.keyboard.press('Escape');
    await page.close();
    const p2 = await open();
    await p2.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    eq(await p2.$$eval('#printArea .ecs-hh', ns => ns.length), 24, 'Ctrl+P (beforeprint) builds the household cards');
    await p2.close();
  }

  // ---- axe: every tab, light and dark ------------------------------------------------
  for (const dark of [false, true]) {
    const page = await open({ dark, store: seeded({ n: 12, mode: 'deal' }) });
    for (const t of TABS) {
      await tab(page, t);
      const v = await a11yScan(page);
      eq(v.map(x => x.id), [], `axe, ${dark ? 'dark' : 'light'}, ${t}: nothing serious`);
    }
    await page.close();
  }
  /* AI-305: the ledger fits the page at 1920, the dark chart is on the theme's card, 360 px does not scroll sideways, and the debrief puts the coverage plan's cost beside what it saves */
  {
    const page = await open({ width: 1920, height: 1080 });
    await tab(page, 'ledger');
    const fit = await page.evaluate(() => { const x = document.querySelector('.ecs-wrapx'); return [x.scrollWidth, x.clientWidth]; });
    ok(fit[0] <= fit[1], 'the teacher ledger fits at 1920 with no sideways scroll (' + fit.join(' / ') + ')');
    await page.close();
  }
  for (const dark of [false, true]) {
    const page = await open({ dark, store: seeded({ n: 12, mode: 'deal' }) });
    await tab(page, 'helper');
    const c = await page.evaluate(() => {
      const svg = document.querySelector('.ecs-chart svg'), bg = svg.querySelector(':scope > rect'), card = getComputedStyle(document.querySelector('.ecs-chart')).backgroundColor;
      const bar = [...svg.querySelectorAll('rect')].find(r => r !== bg && r.getAttribute('fill'));
      return { bg: getComputedStyle(bg).fill, ink: getComputedStyle(svg.querySelector('text')).fill, barFill: bar && bar.getAttribute('fill'), page: getComputedStyle(document.body).backgroundColor, card };
    });
    ok(dark ? c.bg !== 'rgb(255, 255, 255)' : true, (dark ? 'dark' : 'light') + ': the chart card is the theme\'s, not a white panel (' + c.bg + ')');
    ok(/^#[0-9a-f]{6}$/i.test(c.barFill || ''), (dark ? 'dark' : 'light') + ': the bar colour is a hex taken from the theme\'s accent (' + c.barFill + ')');
    if (dark) ok(c.barFill.toLowerCase() !== '#3b6fb6', 'dark: the bar is not the old fixed blue');
    await page.close();
  }
  {
    const page = await open({ width: 360, height: 740, store: seeded({ n: 12, mode: 'deal' }) });
    for (const t of ['households', 'events', 'prices', 'debrief', 'key', 'helper']) {
      await tab(page, t);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(over <= 0, 'at 360 px the ' + t + ' tab does not scroll the page sideways (' + over + ')');
    }
    await page.close();
  }
  /* AI-318: childcare on today's figures; a class saved before keeps the old ones */
  {
    const page = await open({ width: 1280, height: 720 });
    ok(await page.$('#figuresBox[hidden]'), 'a fresh page is on today\'s figures: no old-figures note');
    const hh = E.makeHouseholds(24, 1);
    const cares = await page.$$eval('#view .ecs-hh', ns => ns.map(n => { const c = n.querySelector('.ecs-care'); return c ? c.textContent : ''; }));
    hh.forEach((h, i) => {
      const a = D.archetype(h.archetype);
      if (a.children) ok(cares[i] === 'Childcare: before- and after-school care for ' + (a.children === 1 ? 'your school-age child' : 'your ' + a.children + ' school-age children') + ', about $350 a month for each child.', `household ${i + 1} (${a.id}): the card says what its childcare is (${cares[i]})`);
      else eq(cares[i], '', `household ${i + 1} (${a.id}): no children, no childcare note (its line reads $0)`);
    });
    ok(hh.some(h => D.archetype(h.archetype).children === 2), 'the default deal has a household with two children');
    // AI-324: the Child Tax Credit, on the card, in its record, and nowhere as pay
    const credits = await page.$$eval('#view .ecs-hh', ns => ns.map(n => { const c = n.querySelector('.ecs-credit'); return c ? c.textContent : ''; }));
    const recPay = await page.$$eval('#view .ecs-hh', ns => ns.map(n => [n.querySelector('.ecs-record thead th:nth-child(3)').textContent, n.querySelector('.ecs-record tbody td:nth-child(3)').textContent]));
    hh.forEach((h, i) => {
      const a = D.archetype(h.archetype), m = E.amounts(a);
      if (a.children) {
        eq(credits[i], `Child Tax Credit: $183 a month for each child, paid at tax time (shown monthly here). Childcare still costs you ${money(a.children * 167)} a month.`, `household ${i + 1} (${a.id}): the card explains the credit and what childcare still costs`);
        eq(recPay[i], ['Pay + credit', money(a.net + a.credit)], `household ${i + 1}: its record's first money column is pay plus the credit`);
      } else {
        eq(credits[i], '', `household ${i + 1} (${a.id}): no children, no credit`);
        eq(recPay[i], ['Pay', money(a.net)], `household ${i + 1}: its record's first money column is pay`);
      }
      eq(a.net, D.archetype(h.archetype, 1).net, `household ${i + 1}: take-home pay is the same as before childcare`);
      ok(m.left < E.amounts(D.archetype(h.archetype, 1)).left || !a.children, `household ${i + 1}: children leave less each month, never more`);
    });
    await tab(page, 'debrief');
    eq(await page.$$eval('#view .ecs-care-note', ns => ns.length), 0, 'the debrief has no separate note on today\'s figures (it would not fit one page)');
    eq(await page.$eval('#view .ecs-q:last-child > p', n => n.textContent), '7. ' + D.CARE_DEBRIEF, 'its last question names childcare and the credit, with both figures');
    await tab(page, 'prices');
    ok((await page.textContent('#view .ecs-prices')).includes('Savings run out too? Then you are short: write the minus anyway and keep playing.'), 'the price sheet says what to do when savings run out');
    await tab(page, 'ledger');
    ok((await page.textContent('#view .ecs-ledger-sheet > .ecs-note')).includes(D.CHILDCARE.note + ' Childcare is in Fixed. ' + D.CHILD_CREDIT.note + ' The Pay column is take-home pay plus the credit.'), 'the ledger note explains childcare and the credit');
    eq(await page.$$eval('#view .ecs-ledger tbody tr', ns => ns.map(r => r.querySelectorAll('td')[1].textContent)), hh.map(h => money(E.income(D.archetype(h.archetype)))), 'the ledger\'s Pay is pay plus any credit');
    await tab(page, 'key');
    ok((await page.textContent('#view .ecs-key')).includes('Fixed includes childcare. ' + D.CHILDCARE.note + ' Left over includes the credit. ' + D.CHILD_CREDIT.note), 'the key explains childcare and the credit');
    eq(await page.$$eval('#view .ecs-keytable thead th', ns => ns.slice(3, 6).map(n => n.textContent)), ['Pay', 'Credit', 'Fixed'], 'the key has a Credit column');
    eq(await page.$$eval('#view .ecs-keytable tbody tr', ns => ns.map(r => [r.querySelectorAll('td')[2].textContent, r.querySelectorAll('td')[3].textContent])),
      hh.map(h => { const a = D.archetype(h.archetype); return [money(a.net), money(a.credit)]; }), 'its Pay and Credit are each household\'s');
    await tab(page, 'helper');
    await page.fill('#view tr[data-household="1"] input[data-field="s"]', '-5000'); await page.dispatchEvent('#view tr[data-household="1"] input[data-field="s"]', 'change');
    await settle(page, 30);
    const r1 = E.run(D.archetype(hh[0].archetype), [{ save: -5000 }])[0];
    eq(await page.$eval('#view tr[data-household="1"] .ecs-check', n => n.textContent), 'Savings ran out: short by ' + money(-(r1.savingsStart + r1.save)), 'taking out more than is saved says the savings ran out, in words');
    eq(await getLS(page, 'ecs_settings_v1').then(v => v.figures), D.FIGURES, 'a new class stores today\'s figures');
    await page.close();
  }
  {
    const old = seededOld({ n: 12, seed: 1, mode: 'deal', tab: 'households', ledger: { 1: [{ e: 'jobloss', w: 25, s: -400 }] } });
    const page = await open({ width: 1280, height: 720, store: old });
    const hh = E.makeHouseholds(12, 1);
    ok(!(await page.$('#figuresBox[hidden]')), 'an old saved class says it is on the old figures');
    eq(await page.$$eval('#view .ecs-costs th', ns => ns.filter(n => n.textContent === 'Childcare').length), 0, 'its cards have no Childcare line');
    eq(await page.$$eval('#view .ecs-care, #view .ecs-credit', ns => ns.length), 0, 'and no childcare or credit note');
    eq(await page.$$eval('#view .ecs-costs th', ns => ns.filter(n => n.textContent === 'Child Tax Credit').length), 0, 'and no Child Tax Credit line');
    const pays = await page.$$eval('#view .ecs-costs tr.pay:first-child td', ns => ns.map(n => n.textContent));
    eq(pays, hh.map(h => money(D.archetype(h.archetype, 1).net)), 'its cards show the take-home pay, the same as today\'s');
    ok(hh.some(h => E.amounts(D.archetype(h.archetype, 1)).left !== E.amounts(D.archetype(h.archetype)).left), 'and some households are left with more than on today\'s figures');
    await tab(page, 'helper');
    const want = E.run(D.archetype(hh[0].archetype, 1), [{ event: 'jobloss', wants: 25, save: -400 }])[0];
    eq(await page.$eval('#view tr[data-household="1"] .ecs-bal', n => n.textContent), money(want.balance), 'its helper works out household 1 on the old figures');
    await tab(page, 'debrief');
    eq(await page.$$eval('#view .ecs-care-note', ns => ns.length), 0, 'its debrief has no childcare note');
    eq(await page.$$eval('#view .ecs-q', ns => ns.length), 6, 'and the six questions only');
    await tab(page, 'key');
    ok((await page.textContent('#view .ecs-key')).includes('before childcare was added'), 'its key says these are the old figures');
    eq(await page.$$eval('#view .ecs-keytable thead th', ns => ns.filter(n => n.textContent === 'Credit').length), 0, 'and has no Credit column');
    ok(!('figures' in (await getLS(page, 'ecs_settings_v1'))) || (await getLS(page, 'ecs_settings_v1')).figures === 1, 'it is stored as the old figures');
    const fit = await page.evaluate(() => { const b = document.getElementById('figuresBox').getBoundingClientRect(), p = document.getElementById('figuresBtn').getBoundingClientRect(); return b.width > 0 && p.right <= b.right + 1 && p.bottom <= b.bottom + 1; });
    ok(fit, 'the note and its button sit inside their box');
    await page.click('#figuresBtn'); await settle(page, 60);
    ok(await page.$('#figuresBox[hidden]'), 'Use today\'s figures hides the note');
    eq((await getLS(page, 'ecs_settings_v1')).figures, D.FIGURES, 'and stores today\'s figures');
    await tab(page, 'households');
    eq(await page.$$eval('#view .ecs-costs th', ns => ns.filter(n => n.textContent === 'Childcare').length), 12, 'and every card now has its Childcare line');
    eq(await page.$$eval('#view .ecs-costs th', ns => ns.filter(n => n.textContent === 'Child Tax Credit').length), hh.filter(h => D.archetype(h.archetype).children).length, 'and each household with children its credit');
    eq((await getLS(page, 'ecs_settings_v1')).ledger[1][0].s, -400, 'the helper\'s numbers are kept');
    // links: one from an old class keeps the old figures; one with no figures is today's
    const base = await page.evaluate(() => location.origin + location.pathname);
    const l1 = await page.evaluate(b => StateLink.buildShareUrl('economy', { n: 6, seed: 2, mode: 'draw', figures: 1 }, { base: b }), base);
    await page.goto(l1); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 50);
    eq((await getLS(page, 'ecs_settings_v1')).figures, 1, 'a link from a class on the old figures keeps them');
    const l2 = await page.evaluate(b => StateLink.buildShareUrl('economy', { n: 6, seed: 2, mode: 'draw' }, { base: b }), base);
    await page.goto(l2); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 50);
    eq((await getLS(page, 'ecs_settings_v1')).figures, D.FIGURES, 'a link with no figures is today\'s');
    await page.close();
  }
  {
    const page = await open({ width: 360, height: 740, store: seededOld({ n: 12 }) });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, 'at 360 px an old class with its note does not scroll the page sideways (' + over + ')');
    await page.close();
  }
  ok(D.DEBRIEF.some(q => /\$160/.test(q) && /\$170/.test(q) && /pay for itself/.test(q)), 'the debrief asks whether the plan paid for itself, with its $160 cost and $170 saving');
  eq(errors, [], 'no page errors');
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-economy: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
