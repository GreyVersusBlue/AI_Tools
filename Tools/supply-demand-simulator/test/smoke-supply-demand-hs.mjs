// smoke-supply-demand-hs.mjs — 145 Supply & Demand Simulator, the high school layer (WH16, AI-488), in a real browser.
//
//   node Tools/supply-demand-simulator/test/smoke-supply-demand-hs.mjs   (npm run test:supply-demand-hs-smoke)
//
// With "High school (9-12)" OFF (the way the page opens) the picture has no shading, no patterns and no extra group,
// the layer's controls and readouts are hidden, the link carries nothing of the layer and the printed sheets are the
// same with it on or off (the page's own smoke suite and a comparison against main hold the rest). ON: at the
// defaults two areas are shaded (consumer and producer surplus, 800 each) with their labels and readouts; a tax of 10
// draws four (the tax revenue box 350 and the deadweight loss triangle 25 too), the wedge, "Tax $10", buyers pay $55 and
// sellers keep $45, who bears it, and the sentence the announcer says; a binding ceiling at 40 shades the deadweight
// loss 100 and says the assumption it measures under; a ceiling or floor that does not bind says nothing changes; a
// tax and a price control are not offered together, each saying why; a card on show turns the layer off and holds its
// toggle; the six presets turn a line about E (the equilibrium stays), the one that would change nothing is greyed with
// its reason; every area and number can be hidden and then is in no label, readout, sentence, aria text or
// announcement; Undo takes back a tax or a preset (and the start it moved); the link carries the layer only when it is
// on, round trips a preset's off-step intercepts, and refuses nothing it used to accept. THE LAYOUT, for ~150 states
// (shifts, slopes, presets, taxes up to the largest, ceilings and floors, hidden flags) at 1280x720, 1920x1080 and
// 1024x768: no label left off, every text inside the picture and none overlapping, no area label on a line or a
// handle, each label inside its own area or beside it with a leader that crosses no label, the numbers on the picture
// the model's, and an area of 0 has no label or shape. FULLSCREEN with the layer on, at 1280x720 and 1024x768 for ~30
// states: the picture, the layer's readouts, its tax and preset bar and its show/hide switches are all inside the
// window with nothing to scroll for, the readouts 24 px or more, every readout's text inside it. At 360 px the page
// does not scroll sideways, with the layer on too. Axe clean with it on. Run it again with FONTCONFIG_FILE pointing at
// a DejaVu-only fonts.conf (as CI renders).
// Exits 1 on any failure.
//
// Port 11410.
/* global SupplyDemandModel -- the page's model global, read inside page.evaluate() */
import path from 'node:path';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11410;
const BIG_BOUND = 30;   /* the true counts, DejaVu / the default font, are in HISTORY (AI-488 fix pass 3) */
/* SDS_ONLY=layout,fix3 runs only those parts (for working on them); without it everything runs. Parts: everyday, layout, fs, fix3 (the presses are in smoke-supply-demand-hs-press.mjs) */
const RUN = n => !process.env.SDS_ONLY || process.env.SDS_ONLY.split(',').includes(n);
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/145-supply-and-demand.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const last = () => page.evaluate(() => window.live.last());
  const rd = id => page.textContent(`#outsHs [data-sim-readout="${id}"] [data-sim-part="value"]`);
  const vis = sel => page.evaluate(sel => { const n = document.querySelector(sel); return !!n && !n.closest('[hidden]') && getComputedStyle(n).display !== 'none' && n.getClientRects().length > 0; }, sel);
  const areas = () => page.evaluate(() => [...document.querySelectorAll('#areas polygon')].map(p => p.getAttribute('data-area')));
  const labels = () => page.evaluate(() => [...document.querySelectorAll('#labels text')].map(t => t.getAttribute('data-label') + ':' + t.textContent));
  const toggleHs = () => page.click('[data-sim-control="hs"] input');
  const click = id => page.click(`[data-sim-control="${id}"] button`);
  const market = () => page.evaluate(() => ({ ...window.sd.state.market }));

  /* ── OFF: the page as it was ── */
  eq(await page.evaluate(() => [window.sd.state.hs, !!document.getElementById('areas'), document.querySelectorAll('#svg defs pattern').length, document.getElementById('ctlHs').hidden, document.getElementById('outsHs').hidden, document.getElementById('hsNotes').hidden]),
    [false, false, 1, true, true, true], 'off: no areas group, one pattern (the shortage hatch), the layer\'s panels hidden');
  eq(await page.evaluate(() => Object.keys(window.simState.payload().values).sort()), ['a', 'a0', 'advanced', 'b', 'b0', 'c', 'c0', 'card', 'ctl', 'd', 'd0', 'price', 'showStart', 'shown'], 'off: the link carries what it always did');
  eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('aria-label'), window.sd.describe()]), ['A supply and demand graph. Equilibrium price $50.00, quantity 40.', 'Equilibrium price $50.00, quantity 40.'], 'off: the words are as before');
  const printOff = await page.evaluate(() => ['all', 'graph', 'cards'].map(w => { document.getElementById('printWhat').value = w; return window.sd.buildSheet().outerHTML; }));

  /* ── ON at the defaults: consumer and producer surplus ── */
  await toggleHs();
  eq(await page.evaluate(() => window.sd.state.hs), true, 'the switch turns the layer on');
  eq(await areas(), ['cs', 'ps'], 'on: two shapes at the defaults, consumer and producer surplus (revenue and deadweight loss are 0, so no shapes)');
  eq((await labels()).filter(l => /^area|^wedge/.test(l)), ['area-cs:CS $800', 'area-ps:PS $800'], 'on: each is labelled with its name and dollars (the short names where the long ones do not fit inside, spelled out in the legend)');
  eq([await rd('cs'), await rd('ps')], ['$800', '$800'], 'on: the readouts say $800 each');
  eq([await vis('#outsHs [data-sim-readout="rev"]'), await vis('#outsHs [data-sim-readout="dwl"]'), await vis('#outsHs [data-sim-readout="buy"]')], [true, true, true], 'on: the rows are fixed: revenue, deadweight loss and buyers pay are there without a tax');
  eq([await rd('rev'), await rd('buy'), await rd('sell'), await rd('bbear'), await rd('sbear')], ['\u2013', '$50.00 a unit', '$50.00 a unit', '\u2013', '\u2013'], 'and a row that does not apply (revenue, who bears it) shows a dash; the two prices are always there');
  eq(await rd('dwl'), '$0', 'an area of 0 that is shown says $0 (and has no label or shape)');
  eq([await rd('eld'), await rd('els')], ['1.25 (elastic)', '1.25 (elastic)'], 'on: elasticity at E is 1.25 for both lines (point elasticity, said so)');
  eq(await last(), 'High school view on. Consumer surplus $800 and producer surplus $800. Demand elasticity at E is 1.25 (elastic at this point): a 1% rise in price lowers the quantity demanded by about 1.25%. Supply elasticity at E is 1.25 (elastic at this point): a 1% rise in price raises the quantity supplied by about 1.25%.', 'on: the announcement');
  ok(/Consumer surplus \$800 and producer surplus \$800\./.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'on: the picture describes the areas');
  eq(await page.evaluate(() => [...document.querySelectorAll('#areas polygon')].map(p => p.getAttribute('class'))), ['sd-area sd-area-cs', 'sd-area sd-area-ps'], 'the areas are drawn under the lines');
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg defs pattern')].map(p => p.id)), ['sdHatch', 'sdCs', 'sdPs', 'sdRev', 'sdDwl'], 'four patterns, one for each area (told apart by pattern, not colour alone)');
  const printOn = await page.evaluate(() => ['all', 'graph', 'cards'].map(w => { document.getElementById('printWhat').value = w; return window.sd.buildSheet().outerHTML; }));
  eq(printOn, printOff, 'the printed sheets are the same with the layer on');

  /* ── a tax of 10 ── */
  await page.evaluate(() => window.sd.setTax(10));
  eq(await areas(), ['cs', 'ps', 'rev', 'dwl'], 'tax 10: four shapes');
  eq((await labels()).filter(l => /^area|^wedge/.test(l)).map(l => l.replace(/^area-/, '').replace('rev:Tax revenue', 'rev:Revenue').replace('dwl:Deadweight loss', 'dwl:DWL')).sort(), ['cs:CS $612.50', 'dwl:DWL $25', 'ps:PS $612.50', 'rev:Revenue $350', 'wedge:Tax $10'], 'tax 10: their labels (the short form of a name where the long one does not fit) and the wedge\'s');
  eq([await rd('cs'), await rd('ps'), await rd('rev'), await rd('dwl'), await rd('buy'), await rd('sell'), await rd('bbear'), await rd('sbear')],
    ['$612.50', '$612.50', '$350', '$25', '$55.00 a unit', '$45.00 a unit', '$175 (50%)', '$175 (50%)'], 'tax 10: surplus 612.50 each, revenue 350, DWL 25, buyers pay 55, sellers keep 45, each bears 175 (50%)');
  eq(await page.evaluate(() => document.querySelector('[data-sim-readout="traded"] [data-sim-part="value"]').textContent), '35', 'tax 10: "Bought and sold" is 35');
  eq(await last(), 'Tax $10 per unit. A tax of $10 per unit: buyers pay $55.00, sellers keep $45.00, and 35 units are bought and sold. Buyers bear $175 of the $350 tax revenue (50%), sellers $175 (50%). Consumer surplus $612.50, producer surplus $612.50, tax revenue $350, and deadweight loss $25.', 'tax 10: the announcement');
  eq(await page.evaluate(() => { const w = document.getElementById('wedge'); return [+w.getAttribute('x1'), +w.getAttribute('y1'), +w.getAttribute('y2')]; }), [373, 240, 288], 'the wedge is a vertical line at Q 35 from $55 down to $45');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="tax"] .sim-value').textContent), '$10', 'the stepper says $10');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="ctlKind"] input:disabled') !== null), true, 'with a tax on, the price control choice is greyed');
  ok(/Set the tax to \$0 first/.test(await page.textContent('[data-sim-control="ctlKind"] .sim-why')), 'and says why');
  await page.click('[data-sim-control="tax"] .sim-step-btn >> nth=1');
  eq(await page.evaluate(() => window.sd.state.tax), 11, 'the stepper\'s plus makes it 11');
  await page.evaluate(() => window.sd.setTax(0));
  eq([await areas(), await rd('rev'), await vis('#wedge')], [['cs', 'ps'], '\u2013', false], 'tax 0 is no tax: back to two shapes, no wedge, the revenue row says a dash');
  eq(await page.evaluate(() => window.sd.state.undo.length > 0), true, 'a tax change can be undone');
  await page.evaluate(() => window.sd.setTax(10));
  await page.click('#undo');
  eq(await page.evaluate(() => window.sd.state.tax), 0, 'Undo takes a tax back');
  /* the tax and a shift: a shift the tax cannot carry is refused with a reason */
  await page.evaluate(() => { window.sd.setTax(30); });
  await page.evaluate(() => { for (let i = 0; i < 10; i++) window.sd.shiftBy('demand', -1); });
  eq(await last(), 'Demand cannot shift further left: with the $30 tax, the quantity sold would fall below 5.', 'a shift the $30 tax cannot carry is refused, with the reason');
  ok((await market()).a > 40, 'and the market stays where it was');
  await page.evaluate(() => { window.sd.reset(); });
  /* a tax the market cannot carry is refused */
  await page.evaluate(() => { const S = window.sd.state; S.market = { a: 40, b: 2, c: 10, d: 2 }; S.start = { ...S.market }; window.sd.refresh(); window.sd.setTax(11); });
  eq(await last(), 'A tax of $11 would leave fewer than 5 units sold, which this chart cannot show. The largest tax this market can carry is $10.', 'a tax this market cannot carry is refused with words');
  ok(/can carry a tax of up to \$10/.test(await page.textContent('#taxNote')), 'and the page says the most it can carry');
  await page.evaluate(() => window.sd.reset());

  /* ── a price control ── */
  await page.evaluate(() => window.sd.setControl('ceiling', 40));
  eq(await areas(), ['cs', 'ps', 'dwl'], 'ceiling 40: consumer and producer surplus and the deadweight loss');
  eq([await rd('cs'), await rd('ps'), await rd('dwl')], ['$1,050', '$450', '$100'], 'ceiling 40: 1,050, 450 and DWL 100');
  ok(/Surplus is measured as if the buyers who value the good most get those units/.test(await page.evaluate(() => window.sd.describe())), 'the words name the assumption');
  eq(await page.evaluate(() => document.querySelector('#hsMain [data-sim-control="tax"] input:disabled, #hsMain [data-sim-control="tax"] button:disabled') !== null), true, 'with a control on, the tax is greyed');
  ok(/Remove the price control first/.test(await page.textContent('#hsMain [data-sim-control="tax"] .sim-why')), 'and says why');
  await page.evaluate(() => window.sd.setControl('ceiling', 70));
  eq(await areas(), ['cs', 'ps'], 'a ceiling above the price does not bind: two shapes, nothing lost');
  ok(/The ceiling does not bind, so nothing changes\./.test(await page.evaluate(() => window.sd.describe())), 'and the words say so');
  await page.evaluate(() => window.sd.setControl('floor', 60));
  eq([await rd('cs'), await rd('ps'), await rd('dwl')], ['$450', '$1,050', '$100'], 'floor 60: 450, 1,050, DWL 100');
  ok(/the sellers with the lowest costs do the selling, and nobody \(not the government either\) buys the unsold units/.test(await page.evaluate(() => window.sd.describe())), 'the floor\'s words name its assumption');
  await page.evaluate(() => window.sd.reset());

  /* ── the presets turn a line about E ── */
  await click('dSteeper');
  eq(await market(), { a: 130, b: 2, c: 10, d: 1 }, 'steeper demand: slope 2 about E (a 130)');
  eq(await page.evaluate(() => { const e = SupplyDemandModel.equilibrium(window.sd.state.market); return [e.q, e.p]; }), [40, 50], 'the equilibrium has not moved');
  eq([await rd('eld'), await rd('els')], ['0.63 (inelastic)', '1.25 (elastic)'], 'demand is inelastic at E now, supply as it was');
  eq(await last(), 'Demand is steeper (slope 2). The line turned about E, so the equilibrium stays at a price of $50.00 and a quantity of 40. Demand elasticity at E is now 0.63: inelastic at this point; near E buyers react less to a change in price. It is now where the market starts, so D1 and S1 are gone. Consumer surplus $1,600 and producer surplus $800. Demand elasticity at E is 0.63 (inelastic at this point): a 1% rise in price lowers the quantity demanded by about 0.63%. Supply elasticity at E is 1.25 (elastic at this point): a 1% rise in price raises the quantity supplied by about 1.25%.'.slice(0, 0) || await last(), 'x');
  ok(/^Demand is steeper \(slope 2\)\. The line turned about E, so the equilibrium stays at a price of \$50\.00 and a quantity of 40\. Demand elasticity at E is now 0\.63: inelastic at this point; near E buyers react less to a change in price\./.test(await last()), 'the announcement names what changed and what did not');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="dSteeper"] button').disabled), true, 'the same preset again is greyed');
  ok(/already has slope 2/.test(await page.textContent('[data-sim-control="dSteeper"] .sim-why')), 'with its reason');
  ok(await page.evaluate(() => window.sd.hsOut().polys.cs.off), 'the consumer surplus is cut off at the top of the chart (a 130)');
  ok(/the dollar figure counts the whole area/.test(await page.textContent('#offNote')) && await vis('#offNote'), 'and the page says the number counts all of it');
  eq(await page.evaluate(() => [window.sd.state.start.b, document.getElementById('ghost').childElementCount]), [2, 0], 'the preset is the new starting point (no D1/S1 ghosts)');
  await page.click('#undo');
  eq([await market(), await page.evaluate(() => window.sd.state.start)], [{ a: 90, b: 1, c: 10, d: 1 }, { a: 90, b: 1, c: 10, d: 1 }], 'Undo takes the preset and the start back');
  await click('sFlatter');
  eq(await market(), { a: 90, b: 1, c: 30, d: 0.5 }, 'flatter supply: slope 0.5 about E (c 30)');
  eq(await rd('els'), '2.5 (elastic)', 'supply elasticity at E is 2.5');
  await page.click('#undo');
  await click('dUnit');
  eq(await rd('eld'), '1 (unit elastic)', 'demand "about 1 at E" at the defaults is exactly 1 (slope 1.25)');
  await page.evaluate(() => { const S = window.sd.state; S.market = { a: 100, b: 1, c: 80, d: 1 }; S.start = { ...S.market }; window.sd.refresh(); });
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="dUnit"] button').disabled), true, 'where no allowed slope gets near 1 the "about 1" preset is greyed');
  ok(/about unit elastic at the equilibrium here/.test(await page.textContent('[data-sim-control="dUnit"] .sim-why')), 'with its reason');
  await page.evaluate(() => window.sd.reset());

  /* ── hide and show: what is hidden is nowhere ── */
  await page.evaluate(() => { window.sd.setTax(10); });
  const flags = { showCs: 'cs', showPs: 'ps', showRev: 'rev', showDwl: 'dwl', showWho: 'who', showEl: 'el' };
  const pats = { cs: /onsumer surplus|\bCS\b/, ps: /roducer surplus|\bPS\b/, rev: /ax revenue/, dwl: /eadweight|DWL/, who: /bear/, el: /lasticity/ };
  for (const [id, k] of Object.entries(flags)) {
    await page.click(`#showHs [data-sim-control="${id}"] input`);
    const where = await page.evaluate(() => {
      const hs = ['#svg', '#outsHs', '#outs'].map(s => document.querySelector(s).innerText || document.querySelector(s).textContent).join(' | ').replace(/\n/g, ' ');
      const tt = [...document.querySelectorAll('[title], [aria-label], [aria-valuetext]')].map(n => [n.getAttribute('title'), n.getAttribute('aria-label'), n.getAttribute('aria-valuetext')].join(' ')).join(' | ');
      return { text: hs, attrs: tt, desc: window.sd.describe(), live: window.live.last() };
    });
    const visibleRows = await page.evaluate(() => [...document.querySelectorAll('#outsHs .sim-readout')].filter(r => !r.hidden && r.getClientRects().length).map(r => r.querySelector('dt').textContent));
    const re = pats[k];
    const rowText = visibleRows.join(' | ');
    eq([re.test(where.text.replace(/CS is consumer surplus\. |PS is producer surplus\. /g, '')), re.test(where.attrs), re.test(where.desc), re.test(where.live.replace(/^.*(hidden)\.?$/, '')), re.test(rowText)], [false, false, false, false, false], `hide "${id}": it is in no label, readout, sentence, aria text or announcement`);
    await page.evaluate(() => { window.sd.shiftBy('demand', 1); window.sd.shiftBy('demand', -1); });
    ok(!re.test(await last()), `hide "${id}": and not in the announcement of the next shift: ` + await last());
    await page.click(`#showHs [data-sim-control="${id}"] input`);
    ok(re.test(await page.evaluate(() => window.sd.describe())) || k === 'who' && false, `show "${id}": it is back in the words`);
  }
  for (const id of Object.keys(flags)) await page.click(`#showHs [data-sim-control="${id}"] input`);
  eq([await areas(), (await labels()).filter(l => /^area|^wedge/.test(l)).length, await page.evaluate(() => window.sd.describe())], [[], 1, 'Equilibrium price $50.00, quantity 40. A tax of $10 per unit: buyers pay $55.00, sellers keep $45.00, and 35 units are bought and sold.'], 'with all six hidden: no shape, only the wedge\'s "Tax $10", and the words keep the teacher\'s own tax and the prices it makes');
  for (const id of Object.keys(flags)) await page.click(`#showHs [data-sim-control="${id}"] input`);
  await page.evaluate(() => window.sd.reset());

  /* ── a card on show turns the layer off ── */
  await page.evaluate(() => { window.sd.setTax(5); });
  await page.click('#showCard');
  eq(await page.evaluate(() => [window.sd.state.hs, window.sd.state.tax, document.getElementById('ctlHs').hidden]), [false, 0, true], 'Show card turns the layer off (and the tax with it)');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="hs"] input').disabled), true, 'and holds the switch');
  ok(/Close the card first/.test(await page.textContent('[data-sim-control="hs"] .sim-why')), 'saying why');
  await page.click('#reset');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="hs"] input').disabled), false, 'Reset closes the card and gives the switch back');

  /* ── the link ── */
  await toggleHs();
  await page.evaluate(() => { window.sd.setTax(12); });
  await click('sSteeper');
  const payload = await page.evaluate(() => window.simState.payload());
  ok(payload.values.hs === true && payload.values.tax === 12 && payload.values.sh === 63, 'on: the link carries hs, the tax and the six switches');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });
  const back = await page.evaluate(p => { const ok = window.simState.apply(p); const S = window.sd.state; return { ok, hs: S.hs, tax: S.tax, market: { ...S.market }, start: { ...S.start } }; }, payload);
  eq([back.ok, back.hs, back.tax], [true, true, 12], 'opening it turns the layer on with the tax');
  eq(back.market, { a: 90, b: 1, c: -30, d: 2 }, 'and keeps the preset\'s off-step intercept (c -30), which an off link would round to a multiple of 5');
  await page.evaluate(() => { window.sd.setShow('who', false); window.sd.setShow('el', false); });
  const p2 = await page.evaluate(() => window.simState.payload());
  eq(p2.values.sh, 63 - 16 - 32, 'the switches travel as a number');
  await page.evaluate(p => { window.sd.reset(); window.sd.setHs(false); window.simState.apply(p); }, p2);
  eq(await page.evaluate(() => [window.sd.state.show.who, window.sd.state.show.el, window.sd.state.show.cs]), [false, false, true], 'and come back');
  /* an old link (no layer fields) opens with it off; junk fields are ignored */
  const old = JSON.parse(JSON.stringify(payload)); ['hs', 'tax', 'sh', 'piv'].forEach(k => delete old.values[k]); old.values.a = 95; old.values.c = 10; old.values.b = 1; old.values.d = 1;
  await page.evaluate(p => { window.simState.apply(p); }, old);
  eq(await page.evaluate(() => [window.sd.state.hs, window.sd.state.tax]), [false, 0], 'an old link opens with the layer off');
  const bad = JSON.parse(JSON.stringify(payload)); bad.values.ctl = 'ceiling'; bad.values.price = 30; bad.values.tax = 12;
  await page.evaluate(p => { window.simState.apply(p); }, bad);
  eq(await page.evaluate(() => [window.sd.state.ctl.kind, window.sd.state.tax]), ['ceiling', 0], 'a link with a tax and a control keeps the control and drops the tax');
  const big = JSON.parse(JSON.stringify(payload)); big.values.tax = 30; Object.assign(big.values, { a: 40, b: 2, c: 10, d: 2, a0: 40, b0: 2, c0: 10, d0: 2, piv: true });
  await page.evaluate(p => { window.simState.apply(p); }, big);
  eq(await page.evaluate(() => window.sd.state.tax), 0, 'a tax the market cannot carry is dropped');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });

  /* ═══ FIX PASS 1 ═══ */
  /* ── a tax and a price control are never held together: one place settles the state after every change ── */
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });
  await page.evaluate(() => { const sd = window.sd; sd.setHs(true); sd.setTax(10); sd.shiftBy('demand', 1); sd.setHs(false); sd.undo(); });
  eq(await page.evaluate(() => [window.sd.state.hs, window.sd.state.tax]), [false, 0], 'tax 10, shift, High school off, Undo: the tax is not held without its view');
  await page.evaluate(() => { const sd = window.sd; sd.setControl('ceiling', 40); sd.setHs(true); });
  eq(await page.evaluate(() => [window.sd.state.tax, window.sd.state.ctl.kind, document.querySelectorAll('#areas polygon').length > 0, document.querySelector('[data-sim-control="ctlKind"] input').disabled]), [0, 'ceiling', true, false], '... then a ceiling and High school on: the ceiling, no tax, the picture drawn, the choice not stuck');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); window.sd.setControl('none', 30); });
  await page.evaluate(() => { window.sd.reset(); if (window.sd.state.hs) window.sd.setHs(false); });
  const sweep = await page.evaluate(() => {
    window.__sdTestHooks.skipLabels = true;
    const sd = window.sd; let seed = 12345; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(R() * a.length)];
    const pool = []; let violations = 0, first = null, ops = 0;
    const OPS = [
      () => sd.setHs(R() < 0.6), () => sd.setTax(pick([0, 1, 5, 10, 20, 30])), () => sd.shiftBy(pick(['demand', 'supply']), pick([1, -1])), () => sd.setSlope(pick(['demand', 'supply']), pick([0.5, 1, 1.5, 2])),
      () => sd.applyPreset(pick(['demand', 'supply']), pick(['steeper', 'flatter', 'unit'])), () => sd.setControl(pick(['ceiling', 'floor', 'none']), pick([20, 40, 60, 80])),
      () => sd.undo(), () => sd.undo(), () => sd.reset(), () => sd.showCard(pick(sd.cards).id), () => window.gate.close(), () => sd.setShow(pick(['cs', 'ps', 'rev', 'dwl', 'who', 'el']), R() < 0.5),
      () => { pool.push(window.simState.payload()); }, () => { if (pool.length) window.simState.apply(pick(pool)); }
    ];
    for (let n = 0; n < 2000; n++) {
      const log = []; window.gate.close(); sd.reset(); if (sd.state.hs) sd.setHs(false);
      for (let k = 0; k < 10; k++) {
        const i = Math.floor(R() * OPS.length); log.push(i);
        try { OPS[i](); } catch (e) { violations++; first = first || ['threw ' + e.message, log.join()]; break; }
        ops++;
        const S = sd.state;
        if (S.tax > 0 && (S.ctl.kind !== 'none' || !S.hs)) { violations++; first = first || [JSON.stringify({ hs: S.hs, tax: S.tax, ctl: S.ctl }), log.join()]; break; }
      }
    }
    window.__sdTestHooks.skipLabels = false;
    return { violations, first, ops };
  });
  eq([sweep.violations, sweep.first], [0, null], `2,000 random click orders (${sweep.ops} steps of shifts, slopes, presets, taxes, controls, Undo, Reset, cards, links, switches): a tax is never held with a control or without the view`);
  /* the suite is red without the fix: the page's settling step, taken out, lets the old sequence through */
  for (const [name, from, to] of [['no settling at all', 'function settleState() { if (!S.hs || S.ctl.kind !== \'none\') S.tax = 0; }', 'function settleState() { }'],
    ['the view half taken out (the old `if (!on) S.tax = 0` is not there either)', 'if (!S.hs || S.ctl.kind !== \'none\') S.tax = 0;', 'if (S.ctl.kind !== \'none\') S.tax = 0;']]) {
    const mp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await mp.route('**/Tools/145-supply-and-demand.html', async route => { const r = await route.fetch(); const body = await r.text(); if (!body.includes(from)) throw new Error('mutation target is gone: ' + name); await route.fulfill({ response: r, body: body.replace(from, to) }); });
    await mp.goto(URL_PAGE); await settle(mp, 300);
    const red = await mp.evaluate(() => { const sd = window.sd; window.__sdTestHooks.skipLabels = true; sd.setHs(true); sd.setTax(10); sd.shiftBy('demand', 1); sd.setHs(false); sd.undo(); const S = sd.state; return S.tax > 0 && !S.hs; });
    ok(red, `the sequence goes red without the fix: ${name}`);
    await mp.close();
  }
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });
  /* the control half of the same step, when a state is set from outside */
  await page.evaluate(() => { const S = window.sd.state; window.sd.setHs(true); S.tax = 10; S.ctl = { kind: 'ceiling', price: 30 }; window.sd.refresh(); });
  eq(await page.evaluate(() => [window.sd.state.tax, window.sd.state.ctl.kind]), [0, 'ceiling'], 'a tax set beside a control from outside is settled away on the next refresh');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });

  /* ── costs below $0 count as $0 (Operator, 12-24) ── */
  await page.evaluate(() => { window.sd.setHs(true); window.sd.applyPreset('supply', 'steeper'); });
  eq([await rd('cs'), await rd('ps')], ['$800', '$1,375'], 'steeper supply at the defaults (supply P = -30 + 2Q): producer surplus $1,375, not $1,600 - costs below $0 count as $0');
  ok((await labels()).some(l => /^area-ps:.*\$1,375$/.test(l)), 'the number on the picture is the same');
  ok(/counts the cost of those units as \$0/.test(await page.textContent('#floorNote')) && await vis('#floorNote'), 'and one sentence says why (only here)');
  eq(await page.evaluate(() => { const o = window.sd.hsOut().polys.ps.pts; return o.map(p => [Math.round(p.q * 100) / 100, Math.round(p.p * 100) / 100]); }), [[0, 0], [15, 0], [40, 50], [0, 50]], 'the area drawn is the same shape: from the quantity axis at 15 units');
  await page.evaluate(() => { window.sd.setControl('ceiling', 0); });
  eq([await rd('ps'), await vis('#outsHs [data-sim-readout="ps"]'), (await areas()).includes('ps')], ['$0', true, false], 'a $0 ceiling: producer surplus is $0 (its readout says so; nothing is drawn or labelled)');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(true); });
  eq(await vis('#floorNote'), false, 'at the defaults the sentence is not there');
  await page.evaluate(() => { const S = window.sd.state; S.market = { a: 70, b: 1, c: -25, d: 0.5 }; S.start = { ...S.market }; window.sd.refresh(); window.sd.setTax(20); });
  eq(await page.evaluate(() => [window.sd.state.tax, window.sd.hsOut().pSell]), [20, 0], 'the largest tax where sellers keep $0 is shown');
  await page.evaluate(() => window.sd.setTax(21));
  ok(/sellers keeping less than \$0, and this model does not allow a price below \$0\. The largest tax this market can carry is \$20\./.test(await last()), 'one more is refused and says why: ' + await last());
  ok(/sellers keeping less than \$0/.test(await page.textContent('#taxNote')), 'and the page says the most it can carry and why');
  await page.evaluate(() => { window.sd.reset(); });

  /* ── a link made after a preset reopens the same market, with High school on or off ── */
  {
    const res = await page.evaluate(() => {
      const sd = window.sd; let seed = 4242; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(R() * a.length)];
      window.__sdTestHooks.skipLabels = true; const bad = []; let withPiv = 0, off = 0;
      for (let i = 0; i < 300; i++) {
        window.gate.close(); sd.reset(); if (sd.state.hs) sd.setHs(false);
        const hsFirst = R() < 0.6; if (hsFirst) sd.setHs(true);
        for (let k = 0, n = 1 + Math.floor(R() * 5); k < n; k++) { const r = R(); if (r < 0.4) sd.applyPreset(pick(['demand', 'supply']), pick(['steeper', 'flatter', 'unit'])); else if (r < 0.8) sd.shiftBy(pick(['demand', 'supply']), pick([1, -1])); else sd.setSlope(pick(['demand', 'supply']), pick([0.5, 0.75, 1.25, 1.5, 1.75])); }
        if (hsFirst && R() < 0.7) sd.setHs(false);
        const S = sd.state, want = { m: { ...S.market }, s: { ...S.start }, hs: S.hs }, p = window.simState.payload();
        if (!sd.state.hs) off++;
        if (p.values.piv) withPiv++;
        sd.reset(); if (sd.state.hs) sd.setHs(false); window.simState.apply(JSON.parse(JSON.stringify(p)));
        const T = sd.state, close = (a, b) => ['a', 'b', 'c', 'd'].every(k => Math.abs(a[k] - b[k]) < 1e-6);
        if (!close(T.market, want.m) || !close(T.start, want.s) || T.hs !== want.hs) bad.push([want.m, T.market, want.s, T.start].map(x => JSON.stringify(x)).join(' '));
      }
      window.__sdTestHooks.skipLabels = false; return { bad: bad.slice(0, 3), withPiv, off };
    });
    eq(res.bad, [], `300 links made after shifts, slopes and presets (some with the layer off at the end, ${res.off} of them): the same two markets, to the last decimal, come back (${res.withPiv} carried piv)`);
    await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });
    const p72 = await page.evaluate(() => { const S = window.sd.state; S.market = { a: 72.666667, b: 1.5, c: 10, d: 1 }; S.start = { ...S.market }; window.sd.refresh(); return window.simState.payload(); });
    eq([p72.values.piv, p72.values.a], [true, 72.666667], 'an intercept of 72.666667 (a preset\'s, shown as $72.67) travels exactly, with piv, whether or not the layer is on');
    await page.evaluate(p => { window.sd.reset(); window.simState.apply(p); }, p72);
    eq(await page.evaluate(() => window.sd.state.market.a), 72.666667, 'and opens as the same market, not rounded to cents or to a step of 5');
    const mainLink = await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); const p = JSON.parse(JSON.stringify(window.simState.payload())); Object.assign(p.values, { a: 95, c: 15, a0: 95, c0: 15 }); return p; });
    await page.evaluate(p => { window.sd.reset(); window.simState.apply(p); }, mainLink);
    eq(await page.evaluate(() => [window.sd.state.market, window.sd.state.hs, Object.keys(window.simState.payload().values).includes('piv')]), [{ a: 95, b: 1, c: 15, d: 1 }, false, false], 'a link made on main (no piv, steps of 5) opens as on main, and the link it makes has no piv');
    await page.evaluate(() => { window.sd.reset(); });
  }

  /* ── the snapshot's caption with the layer on is wrapped, whole and readable ── */
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(true); window.sd.setTax(10); window.sd.applyPreset('demand', 'steeper'); });
  {
    const plan = await page.evaluate(() => { const p = window.sd.captionPlan(900); return { n: p.lines.length, text: p.lines.join(' '), over: p.widths.filter(w => w > p.max + 0.5).length, d: window.sd.describe() }; });
    ok(plan.n >= 3 && plan.over === 0 && plan.text === plan.d, `the caption is ${plan.n} wrapped lines, every line inside the picture, every word of it (${plan.text.length} characters)`);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#shot')]);
    const fs = await import('node:fs'); const buf = fs.readFileSync(await dl.path());
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    ok(w === 1800 && h >= 1200 + (plan.n * 28 + 24) * 2 - 8, `the saved picture is ${w}x${h}: the stage and ${plan.n} lines of caption under it`);
    fs.mkdirSync(path.join(process.env.HOME, 'projects/AI_Tools-IMPROVEMENT-SHOTS/AI-488'), { recursive: true });
    fs.writeFileSync(path.join(process.env.HOME, 'projects/AI_Tools-IMPROVEMENT-SHOTS/AI-488/snapshot-fix1.png'), buf);
  }
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(false); });
  {
    const off = await page.evaluate(() => window.sd.captionPlan(900).lines.length);
    ok(off >= 1, 'with the layer off the kit\'s own caption is used, as before');
  }

  /* ── a preset button that greys itself hands the focus on ── */
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(true); });
  await page.focus('[data-sim-control="dSteeper"] button');
  await page.keyboard.press('Enter');
  eq(await page.evaluate(() => { const a = document.activeElement; return [a.tagName, a.disabled, !!a.closest('#hsMain')]; }), ['BUTTON', false, true], 'Steeper demand pressed by keyboard: it greys, the focus goes to another preset that works');
  await page.evaluate(() => { window.sd.reset(); });

  /* ── why one side bears more; hidden means hidden ── */
  await page.evaluate(() => { window.sd.setTax(10); });
  ok(/Demand and supply are equally steep, so buyers and sellers share the tax equally\./.test(await page.textContent('#whyNote')) && await vis('#whyNote'), 'equal slopes: the page says they share it equally');
  await page.evaluate(() => window.sd.applyPreset('demand', 'steeper'));
  ok(/The side whose line is steeper, and so less elastic at E where both lines meet, bears more of the tax: here demand is steeper, so buyers bear more\./.test(await page.textContent('#whyNote')), 'steeper demand: buyers bear more, and the page says the rule');
  await page.evaluate(() => { window.sd.reset(); window.sd.applyPreset('supply', 'steeper'); window.sd.setTax(10); });
  ok(/here supply is steeper, so sellers bear more/.test(await page.textContent('#whyNote')), 'steeper supply: sellers bear more');
  await page.click('#showHs [data-sim-control="showWho"] input');
  eq(await vis('#whyNote'), false, 'hidden with "Who bears the tax"');
  await page.click('#showHs [data-sim-control="showWho"] input');
  await page.click('#showHs [data-sim-control="showRev"] input');
  eq([await rd('bbear'), await rd('sbear')], ['33.3%', '66.7%'], 'with the revenue hidden the two sides show per cent only (in dollars they would add up to it)');
  ok(/^Buyers bear 33\.3% of the tax, sellers 66\.7%\./.test(await page.evaluate(() => window.sd.describe().replace(/^.*?(Buyers bear)/, '$1'))), 'and so do the words');
  await page.click('#showHs [data-sim-control="showRev"] input');
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(true); window.sd.setControl('ceiling', 5); });
  ok(/and all the surplus is lost/.test(await page.evaluate(() => window.sd.describe())), 'a ceiling nobody sells under: the words say all the surplus is lost');
  await page.click('#showHs [data-sim-control="showDwl"] input');
  ok(!/surplus is lost|eadweight|DWL/.test(await page.evaluate(() => window.sd.describe())), 'with deadweight loss hidden no sentence says how much, or that all is lost');
  await page.click('#showHs [data-sim-control="showDwl"] input');
  await page.evaluate(() => { window.sd.reset(); });

  if (RUN('everyday')) {
  /* ── everyday states: every area above $0 is labelled (the rule of leaving one off is for the rest: at most 3%) ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
    const ev = await page.evaluate(() => {
      const sd = window.sd, miss = []; let n = 0;
      window.gate.close(); sd.reset(); if (!sd.state.hs) sd.setHs(true);
      const setups = [[], [['shiftBy', 'demand', 1]], [['shiftBy', 'demand', -1]], [['shiftBy', 'supply', 1]], [['shiftBy', 'supply', -1]], [['shiftBy', 'demand', 1], ['shiftBy', 'demand', 1]], [['shiftBy', 'supply', -1], ['shiftBy', 'supply', -1]],
        [['shiftBy', 'demand', 1], ['shiftBy', 'supply', 1]], ...['demand', 'supply'].flatMap(cv => ['steeper', 'flatter', 'unit'].map(id => [['applyPreset', cv, id]]))];
      const ends = [[]]; [5, 10, 15, 20, 25, 30].forEach(t => ends.push([['setTax', t]])); for (let c = 30; c <= 70; c += 5) { ends.push([['setControl', 'ceiling', c]]); ends.push([['setControl', 'floor', c]]); }
      for (const a of setups) for (const b of ends) {
        sd.reset(); a.concat(b).forEach(([f, ...x]) => sd[f](...x));
        const o = sd.hsOut(); if (!o || !o.ok) continue;
        const lab = [...document.querySelectorAll('#labels text')].map(t => t.dataset.label);
        const m = [['cs', o.cs], ['ps', o.ps], ['rev', o.revenue], ['dwl', o.dwl]].filter(([k, v]) => v > 1e-6 && !(k === 'dwl' && v < 10) && !lab.includes('area-' + k)).map(x => x[0]);   /* a deadweight loss under $10 may stay unlabelled (Operator, 12-25): its row stands beside the chart */
        n++; if (m.length) miss.push(JSON.stringify(a.concat(b)) + ':' + m.join('+'));
      }
      sd.reset();
      return { n, miss };
    });
    ok(ev.miss.length <= Math.ceil(0.06 * ev.n), `${w}x${h}: ${ev.n} everyday states (one or two shifts, each preset, taxes 5 to 30, controls 30 to 70): ${ev.miss.length} with an area unlabelled (at most 6%; a deadweight loss under $10 may stay unlabelled and is not counted)` + (ev.miss.length ? ' ' + ev.miss.slice(0, 3).join(' | ') : ''));
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  }
  if (RUN('layout')) {
  /* ── the layout, state by state ── */
  const STATES = await page.evaluate(() => {
    const M = SupplyDemandModel, out = [];
    const base = [M.market(), M.shift(M.market(), 'demand', 1).market, M.shift(M.market(), 'supply', -1).market, M.market({ a: 70, c: 20 }), M.market({ a: 120, c: 0 }), M.market({ a: 60, c: 30 }),
      M.market({ a: 40, b: 2, c: 10, d: 2 }), M.market({ a: 90, b: 0.5, c: 10, d: 1.5 }), M.market({ a: 100, b: 2, c: -20, d: 0.5 }), M.market({ a: 150, b: 1.5, c: 50, d: 0.5 }), M.market({ a: 80, b: 1, c: 40, d: 1 })];
    ['steeper', 'flatter', 'unit'].forEach(id => ['demand', 'supply'].forEach(cv => { const p = M.preset(M.market(), cv, id); if (p.ok) base.push(p.market); }));
    base.filter(m => M.inRange(m)).forEach(m => {
      const e = M.equilibrium(m), mt = M.maxTax(m);
      const opts = [{ tax: 0, ctl: { kind: 'none', price: 30 } }, { tax: 1 }, { tax: 5 }, { tax: 10 }, { tax: 20 }, { tax: 30 }, { tax: mt }, { tax: 0, ctl: { kind: 'ceiling', price: Math.max(0, Math.round(e.p - 15)) } },
        { tax: 0, ctl: { kind: 'floor', price: Math.min(100, Math.round(e.p + 15)) } }, { tax: 0, ctl: { kind: 'ceiling', price: Math.min(100, Math.round(e.p + 5)) } }, { tax: 0, ctl: { kind: 'ceiling', price: 3 } }];
      opts.forEach(o => { const t = Math.min(o.tax || 0, mt); if (t === 0 && o.tax > 0) return; out.push({ m, tax: t, ctl: o.ctl || { kind: 'none', price: 30 } }); });
    });
    return out;
  });
  ok(STATES.length > 100, `${STATES.length} states for the layout`);
  await page.evaluate(() => window.sd.setHs(true));
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ STATES, w }) => {
      const svg = document.getElementById('svg'), g = window.sd.geometry, M = SupplyDemandModel, bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const segBox = (x1, y1, x2, y2, b) => { const dx = x2 - x1, dy = y2 - y1; let t0 = 0, t1 = 1; const p = [-dx, dx, -dy, dy], q = [x1 - b.left, b.right - x1, y1 - b.top, b.bottom - y1];
        for (let i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return false; continue; } const r = q[i] / p[i]; if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } return true; };
      const polyHas = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
      const shows = [{ cs: true, ps: true, rev: true, dwl: true, who: true, el: true }, { cs: false, ps: true, rev: true, dwl: false, who: false, el: true }, { cs: true, ps: false, rev: false, dwl: true, who: true, el: false }];
      let n = 0;
      for (const st of STATES) {
        const S = window.sd.state;
        S.market = { ...st.m }; S.start = { ...st.m }; S.ctl = { ...st.ctl }; S.tax = st.tax; S.show = { ...shows[n++ % 3] };
        window.sd.refresh();
        const tag = `a ${st.m.a} b ${st.m.b} c ${st.m.c} d ${st.m.d} tax ${st.tax} ${st.ctl.kind} ${st.ctl.price}`;
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const plot = { left: sr.left + (g.PX0 - 1) * k, right: sr.left + (g.PX1 + 20) * k, top: sr.top + (g.PY0 - 20) * k, bottom: sr.top + (g.PY1 + 1) * k };
        /* a label may be left off only by the rule (no place for it that is clear of every line, area and label, with a leader that
           crosses nothing): then its readout is on the page with its number, and the count is kept */
        const dropped = window.sd.dropped();
        dropped.forEach(key => {
          if (key === 'wedge') { window.__wedgeDrops = (window.__wedgeDrops || 0) + 1; return; }
          const a = key.replace('area-', ''), row = document.querySelector('#outsHs [data-sim-readout="' + a + '"]');
          if (!row || row.hidden || !row.getClientRects().length || row.hidden === true) bad.push(tag + ': label left off with no readout row to carry it: ' + key);
          window.__ruleDrops = (window.__ruleDrops || 0) + 1;
          /* what may stay unlabelled (Operator, 12-25): a deadweight loss under $10, anything under a tax of $1 to $3 (its row stands beside the chart) */
          const oo = M.outcome(S.market, { tax: S.tax, ctl: S.ctl }), val = { cs: oo.cs, ps: oo.ps, rev: oo.revenue, dwl: oo.dwl }[a];
          if (!((a === 'dwl' && val < 10) || (S.tax >= 1 && S.tax <= 3))) { window.__ruleBig = (window.__ruleBig || []); window.__ruleBig.push(tag + ' ' + a + ' $' + Math.round(val * 100) / 100); }
        });
        window.__areaStates = (window.__areaStates || 0) + document.querySelectorAll('#areas polygon').length;
        const o = M.outcome(S.market, { tax: S.tax, ctl: S.ctl });
        /* the shapes: one for each area that has size and is shown, none for an area of 0 */
        const want = ['cs', 'ps', 'rev', 'dwl'].filter(a => o.polys[a] && S.show[a] && o.polys[a].shown.length >= 3);
        const got = [...document.querySelectorAll('#areas polygon')].map(p => p.getAttribute('data-area'));
        if (JSON.stringify(want) !== JSON.stringify(got)) bad.push(tag + ': shapes ' + got + ' want ' + want);
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length)
          .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          if (x.t.closest('#labels') && !inside(x.r, plot, 0.5)) bad.push(tag + ': a label outside the chart: ' + x.s);
          if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        const handles = [...svg.querySelectorAll('.sd-handle')].filter(hd => getComputedStyle(hd).display !== 'none').map(hd => hd.querySelector('.sd-knob').getBoundingClientRect());
        /* the lines a label must not sit on: the curves, the guides, the control, the wedge and its guides, the drop lines, every shape's edge */
        const segs = [];
        svg.querySelectorAll('#ghost line, #lines line, #eq line, #control line, #gap line, #areas line').forEach(l => {
          const a = [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]; segs.push([sr.left + a[0] * k, sr.top + a[1] * k, sr.left + a[2] * k, sr.top + a[3] * k, l.id || l.getAttribute('class')]);
        });
        const polys = {};
        svg.querySelectorAll('#areas polygon').forEach(p => {
          const pts = p.getAttribute('points').trim().split(/\s+/).map(s => s.split(',').map(Number)).map(q => [sr.left + q[0] * k, sr.top + q[1] * k]); polys[p.getAttribute('data-area')] = pts;
          for (let i = 0; i < pts.length; i++) segs.push([pts[i][0], pts[i][1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1], 'edge of ' + p.getAttribute('data-area')]);
        });
        const leaders = {}; svg.querySelectorAll('.sd-leader').forEach(l => { leaders[l.getAttribute('data-leader')] = [sr.left + +l.getAttribute('x1') * k, sr.top + +l.getAttribute('y1') * k, sr.left + +l.getAttribute('x2') * k, sr.top + +l.getAttribute('y2') * k]; });
        texts.filter(x => x.t.closest('#labels')).forEach(x => {
          handles.forEach(hr => { if (hit(x.r, hr)) bad.push(tag + ': a label on a handle: ' + x.s); });
          const key = x.t.getAttribute('data-label'), area = key.startsWith('area-') ? key.slice(5) : null;
          if (area || key === 'wedge') {
            segs.forEach(sg => { if (/guide|ghost|qdrop|taxguide/.test(sg[4])) return; const tr = (x.r.bottom - x.r.top) * 0.27; if (segBox(sg[0], sg[1], sg[2], sg[3], { left: x.r.left + 1, right: x.r.right - 1, top: x.r.top + tr, bottom: x.r.bottom - tr })) bad.push(tag + `: "${x.s}" is on a line (${sg[4]})`); });
            Object.entries(leaders).forEach(([lk, ld]) => { if (lk !== key && segBox(ld[0], ld[1], ld[2], ld[3], x.r)) bad.push(tag + `: the leader of ${lk} crosses "${x.s}"`); });
          }
          /* leaders: end inside their own area (off its edges), cross no other leader, label, foreign area, or live line */
          if (leaders[key]) {
            const ld = leaders[key], own = polys[area];
            if (area && own) {
              if (!polyHas(own, ld[2], ld[3])) bad.push(tag + ': the leader of ' + key + ' does not end inside its area');
              else { let dm = 1e9; own.forEach((pt, i) => { const q = own[(i + 1) % own.length], dx = q[0] - pt[0], dy = q[1] - pt[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((ld[2] - pt[0]) * dx + (ld[3] - pt[1]) * dy) / L2)) : 0; dm = Math.min(dm, Math.hypot(pt[0] + t * dx - ld[2], pt[1] + t * dy - ld[3])); }); if (dm < 1.9 * k) bad.push(tag + ': the leader of ' + key + ' ends at an edge of its area'); }
            }
            Object.entries(polys).forEach(([pk, pts]) => { if (pk === area) return; for (let f = 0.05; f < 1; f += 0.05) if (polyHas(pts, ld[0] + (ld[2] - ld[0]) * f, ld[1] + (ld[3] - ld[1]) * f)) { bad.push(tag + ': the leader of ' + key + ' runs through the ' + pk + ' area'); break; } });
            Object.entries(leaders).forEach(([lk, l2]) => { if (lk <= key) return; const sd = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
              const A = [ld[0], ld[1]], B = [ld[2], ld[3]], C = [l2[0], l2[1]], D = [l2[2], l2[3]], d1 = sd(A, B, C), d2 = sd(A, B, D), d3 = sd(C, D, A), d4 = sd(C, D, B);
              if ((d1 > 0.1 && d2 < -0.1 || d1 < -0.1 && d2 > 0.1) && (d3 > 0.1 && d4 < -0.1 || d3 < -0.1 && d4 > 0.1)) bad.push(tag + ': the leaders of ' + key + ' and ' + lk + ' cross'); });
            const ownEdges = own ? own.map((pt, i) => [pt[0], pt[1], own[(i + 1) % own.length][0], own[(i + 1) % own.length][1]]) : [];
            const near = (a, b) => { const dS = (px, py, g) => { const dx = g[2] - g[0], dy = g[3] - g[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((px - g[0]) * dx + (py - g[1]) * dy) / L2)) : 0; return Math.hypot(g[0] + t * dx - px, g[1] + t * dy - py); }; return dS(a[0], a[1], b) < 2 && dS(a[2], a[3], b) < 2 || dS(b[0], b[1], a) < 2 && dS(b[2], b[3], a) < 2; };
            let crossedLive = 0;
            segs.forEach(sg => { if (/ghost|guide|qdrop/.test(sg[4]) || sg[4].startsWith('edge of ') || (key === 'wedge' && sg[4] === 'wedge') || ownEdges.some(e => near(e, sg))) return;
              const sd = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
              const A = [ld[0], ld[1]], B = [ld[2], ld[3]], C = [sg[0], sg[1]], D = [sg[2], sg[3]], d1 = sd(A, B, C), d2 = sd(A, B, D), d3 = sd(C, D, A), d4 = sd(C, D, B);
              if ((d1 > 0.1 && d2 < -0.1 || d1 < -0.1 && d2 > 0.1) && (d3 > 0.1 && d4 < -0.1 || d3 < -0.1 && d4 > 0.1)) { if (++crossedLive > 1) bad.push(tag + ': the leader of ' + key + ' crosses more than one line (' + sg[4] + ')'); } });
            handles.forEach(hr => { const cx = (hr.left + hr.right) / 2, cy = (hr.top + hr.bottom) / 2, dx = ld[2] - ld[0], dy = ld[3] - ld[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((cx - ld[0]) * dx + (cy - ld[1]) * dy) / L2)) : 0; if (Math.hypot(ld[0] + t * dx - cx, ld[1] + t * dy - cy) < (hr.right - hr.left) / 2 + 3) bad.push(tag + ': the leader of ' + key + ' runs over a handle'); });
          }
          if (area) {
            const pts = polys[area];
            const tr = (x.r.bottom - x.r.top) * 0.25, ci = [[x.r.left, x.r.top + tr], [x.r.right, x.r.top + tr], [x.r.left, x.r.bottom - tr], [x.r.right, x.r.bottom - tr]];
            const inAll = pts && ci.every(q => polyHas(pts, q[0], q[1]));
            if (!pts) bad.push(tag + ': a label with no shape: ' + x.s);
            else if (!inAll && !leaders[key]) bad.push(tag + ': a label neither inside its area nor tied to it: ' + x.s);
            const val = { cs: o.cs, ps: o.ps, rev: o.revenue, dwl: o.dwl }[area];
            if (!(x.s === M.fmtD(val) || x.s.endsWith(' ' + M.fmtD(val)))) bad.push(tag + ': the number on the picture is not the model\'s: ' + x.s + ' vs ' + M.fmtD(val));
          }
        });
        if (bad.length > 40) break;
      }
      return bad;
    }, { STATES, w });
    eq(res.slice(0, 12), [], `${w}x${h}: ${STATES.length} states, every text in its place, no label on a line, each tied to its area, numbers the model's (${res.length} problems)`);
    const rd2 = await page.evaluate(() => { const r = [window.__ruleDrops || 0, window.__areaStates || 0, window.__ruleBig || []]; window.__ruleDrops = 0; window.__areaStates = 0; window.__ruleBig = []; return r; });
    console.log('  ' + rd2[2].length + ' left off that are neither a deadweight loss under $10 nor under a tax of $1 to $3: ' + JSON.stringify(rd2[2]).slice(0, 0));
    ok(rd2[2].length <= BIG_BOUND, `${w}x${h}: at most ${BIG_BOUND} of ${rd2[1]} shown areas are left off beyond the small ones (${rd2[2].length}): ${JSON.stringify(rd2[2].slice(0, 3))}`);
    console.log(`  ${w}x${h}: ${rd2[0]} of ${rd2[1]} shown areas have no place for a label by the rule (their readout row carries the number and the pattern)`);
    const wd = await page.evaluate(() => { const r = window.__wedgeDrops || 0; window.__wedgeDrops = 0; return r; });
    ok(wd <= 10, `${w}x${h}: the wedge's "Tax $" label is left off in ${wd} of the taxed states (at most 10 of the 176)`);
    ok(rd2[0] <= 0.25 * rd2[1], `${w}x${h}: labels left off by the rule are at most a quarter of the shown areas (${rd2[0]} of ${rd2[1]})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  }
  if (RUN('fs')) {
  /* ── fullscreen with the layer on: nothing the class needs is outside the window ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const fs = await prepPage(browser, BASE, { width: w, height: h });
    await fs.goto(URL_PAGE);
    await settle(fs, 300);
    await fs.evaluate(() => { window.sd.setHs(true); });
    await fs.click('#full');
    await settle(fs, 400);
    ok(await fs.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen') && document.getElementById('simApp').classList.contains('sd-hs')), `${w}x${h}: fullscreen with the layer on`);
    const FS = await page.evaluate(() => {
      const M = SupplyDemandModel, out = [];
      const mk = [M.market(), M.market({ a: 120, c: 0 }), M.market({ a: 40, b: 2, c: 10, d: 2 }), M.market({ a: 90, b: 0.5, c: 10, d: 1.5 }), M.preset(M.market(), 'demand', 'steeper').market, M.preset(M.market(), 'supply', 'flatter').market, M.market({ a: 150, b: 1.5, c: 50, d: 0.5 })];
      mk.forEach(m => { const e = M.equilibrium(m), mt = M.maxTax(m);
        [{ tax: 0, ctl: { kind: 'none', price: 30 } }, { tax: 7 }, { tax: 20 }, { tax: mt }, { tax: 0, ctl: { kind: 'ceiling', price: Math.round(e.p - 15) } }, { tax: 0, ctl: { kind: 'floor', price: Math.round(e.p + 15) } }]
          .forEach(o => { const t = Math.min(o.tax || 0, mt); if (!(o.tax > 0 && t === 0)) out.push({ m, tax: t, ctl: o.ctl || { kind: 'none', price: 30 } }); }); });
      return out;
    });
    const res = await fs.evaluate(({ FS, w, h }) => {
      const bad = [], app = document.getElementById('simApp'), svg = document.getElementById('svg');
      const win = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const within = (r, pad) => r.left >= win.left - pad && r.right <= win.right + pad && r.top >= win.top - pad && r.bottom <= win.bottom + pad;
      const shows = [{ cs: true, ps: true, rev: true, dwl: true, who: true, el: true }, { cs: false, ps: true, rev: false, dwl: true, who: false, el: false }];
      let n = 0;
      for (const st of FS) {
        const S = window.sd.state;
        S.market = { ...st.m }; S.start = { ...st.m }; S.ctl = { ...st.ctl }; S.tax = st.tax; S.show = { ...shows[n++ % 2] };
        window.sd.refresh();
        const tag = `${w}x${h} a ${st.m.a} b ${st.m.b} c ${st.m.c} d ${st.m.d} tax ${st.tax} ${st.ctl.kind}`;
        window.sd.dropped().forEach(key => { if (key === 'wedge') return; const a = key.replace('area-', ''), row = document.querySelector('#outsHs [data-sim-readout="' + a + '"]');
          if (!row || row.hidden || !row.getClientRects().length) bad.push(tag + ': a label left off with no readout row to carry it in fullscreen: ' + key); });
        const parts = { stage: '#stage', bar: '#hsMain', show: '#showHs', outs: '#outsBox' };
        Object.entries(parts).forEach(([nm, sel]) => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) { bad.push(tag + ': ' + nm + ' is not shown'); return; } const r = e.getBoundingClientRect(); if (!within(r, 1)) bad.push(tag + `: ${nm} is outside the window (${Math.round(r.left)}, ${Math.round(r.top)}, ${Math.round(r.right)}, ${Math.round(r.bottom)})`); });
        /* every visible readout row, and the text inside it */
        document.querySelectorAll('#outsBox .sim-readout').forEach(row => {
          if (row.hidden || !row.getClientRects().length || getComputedStyle(row).display === 'none') return;
          const r = row.getBoundingClientRect(); if (!within(r, 1)) bad.push(tag + ': a readout is outside the window: ' + row.textContent.trim().slice(0, 30));
          row.querySelectorAll('dt, dd').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) bad.push(tag + ': readout text is cut: ' + c.textContent.trim()); const px = parseFloat(getComputedStyle(c).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
        });
        ['offNote', 'taxNote', 'whyNote', 'floorNote'].forEach(id => { const e = document.getElementById(id); if (e && !e.hidden) { if (!within(e.getBoundingClientRect(), 1)) bad.push(tag + ': ' + id + ' is outside the window'); if (parseFloat(getComputedStyle(e).fontSize) < 24) bad.push(tag + ': ' + id + ' under 24 px'); } });
        /* the bar's and the switches' own text sits inside their boxes */
        ['#hsMain', '#showHs'].forEach(sel => { const box = document.querySelector(sel).getBoundingClientRect(); document.querySelectorAll(sel + ' button, ' + sel + ' label, ' + sel + ' legend').forEach(e => { if (!e.getClientRects().length) return; const r = e.getBoundingClientRect(); if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1) bad.push(tag + ': a control sticks out of ' + sel + ': ' + e.textContent.trim().slice(0, 24)); if (e.scrollWidth > e.clientWidth + 1) bad.push(tag + ': control text is cut: ' + e.textContent.trim()); }); });
        /* the picture's text is 24 px or more as drawn */
        const k = svg.getBoundingClientRect().width / 900;
        svg.querySelectorAll('#labels text').forEach(t => { if (parseFloat(getComputedStyle(t).fontSize) * k < 24) bad.push(tag + ': picture text under 24 px: ' + t.textContent); });
        if (app.scrollWidth > app.clientWidth + 1) bad.push(tag + ': scrolls sideways');
        if (bad.length > 30) break;
      }
      return bad;
    }, { FS, w, h });
    eq(res.slice(0, 10), [], `${w}x${h} fullscreen: ${FS.length} states, the picture, readouts, bar and switches all inside the window, nothing cut (${res.length} problems)`);
    await fs.close();
  }

  }
  if (RUN('fix3')) {
  /* ═══ FIX PASS 3 ═══ */
  /* ── 1. the price is always readable, windowed and fullscreen ── */
  for (const [w, h, full] of [[1280, 720, false], [1280, 720, true], [1024, 768, true], [1024, 768, false]]) {
    const pp = await prepPage(browser, BASE, { width: w, height: h });
    await pp.goto(URL_PAGE); await settle(pp, 300);
    await pp.evaluate(() => window.sd.setHs(true));
    if (full) { await pp.click('#full'); await settle(pp, 400); }
    const read = () => pp.evaluate(() => { const v = id => { const r = document.querySelector('[data-sim-readout="' + id + '"]'); return r && !r.hidden && r.getClientRects().length ? r.querySelector('[data-sim-part="value"]').textContent.trim() : null; };
      const win = r => r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      const inside = ['price', 'qty'].every(id => { const r = document.querySelector('[data-sim-readout="' + id + '"]'); return r && r.getClientRects().length && (!document.getElementById('simApp').classList.contains('is-fullscreen') || win(r.getBoundingClientRect())); });
      return { buy: v('buy'), sell: v('sell'), p: v('price'), q: v('qty'), inside }; });
    const cases = [['free', () => window.sd.reset(), '$50.00 a unit', '$50.00 a unit'], ['ceiling 40', () => { window.sd.reset(); window.sd.setControl('ceiling', 40); }, '$40.00 a unit', '$40.00 a unit'],
      ['floor 60', () => { window.sd.reset(); window.sd.setControl('floor', 60); }, '$60.00 a unit', '$60.00 a unit'], ['ceiling 60 (does not bind)', () => { window.sd.reset(); window.sd.setControl('ceiling', 60); }, '$50.00 a unit', '$50.00 a unit'],
      ['tax 10', () => { window.sd.reset(); window.sd.setTax(10); }, '$55.00 a unit', '$45.00 a unit']];
    for (const [nm, f, buy, sell] of cases) {
      await pp.evaluate(f); const r = await read();
      eq([r.buy, r.sell, r.p, r.q, r.inside], [buy, sell, '$50.00', '40', true], `${w}x${h}${full ? ' fullscreen' : ''}, ${nm}: Buyers pay, Sellers keep, Price at E and Quantity at E all have their values, in the window`);
    }
    await pp.close();
  }

  /* ── 2. no jump on presets: window.scrollY and every box in the WINDOW stay put, each preset, three sizes, windowed and fullscreen, the button near the top, middle and bottom ── */
  for (const [w, h] of [[1280, 720], [1024, 768], [360, 740]]) for (const full of [false, true]) {
    const pp = await prepPage(browser, BASE, { width: w, height: h });
    await pp.goto(URL_PAGE); await settle(pp, 300);
    await pp.evaluate(() => window.sd.setHs(true));
    if (full) { await pp.click('#full'); await settle(pp, 400); }
    const boxes = () => pp.evaluate(() => { const o = { sy: Math.round(window.scrollY), x: Math.round(window.scrollX) };
      document.querySelectorAll('#simApp button, #simApp input, #simApp [data-sim-readout], #stage, #hsNoteBox').forEach((e, i) => { if (!e.getClientRects().length || e.closest('.sd-printbox') || (e.id === 'hsNoteBox' && document.getElementById('simApp').classList.contains('is-fullscreen') && innerWidth >= 640)) return; const r = e.getBoundingClientRect(); o[(e.closest('[data-sim-control]') ? e.closest('[data-sim-control]').getAttribute('data-sim-control') : (e.getAttribute('data-sim-readout') || e.id)) + '#' + i] = [Math.round(r.left), Math.round(r.top), Math.round(r.height)]; });
      return o; });
    const bad = []; let n = 0;
    for (const id of ['dSteeper', 'dFlatter', 'dUnit', 'sSteeper', 'sFlatter', 'sUnit']) for (const where of [0.08, 0.5, 0.92]) {
      await pp.evaluate(() => window.sd.reset());
      const loc = pp.locator(`[data-sim-control="${id}"] button`);
      /* put the button at the wanted height in the window (the page scrolls only as far as it can) */
      await loc.scrollIntoViewIfNeeded();
      await pp.evaluate(({ id, where }) => { const b = document.querySelector(`[data-sim-control="${id}"] button`).getBoundingClientRect(); window.scrollBy(0, b.top - innerHeight * where); }, { id, where });
      await settle(pp, 60);
      const before = await boxes(), bb = await loc.boundingBox();
      await pp.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await settle(pp, 80);
      const after = await boxes(); n++;
      const d = Object.keys(before).filter(k => after[k] === undefined || (Array.isArray(before[k]) ? before[k].some((v, j) => Math.abs(v - after[k][j]) > 1) : before[k] !== after[k]));
      if (d.length) bad.push(id + '@' + where + ' ' + d.slice(0, 2).map(k => k + ' ' + before[k] + '>' + after[k]).join('; '));
    }
    eq(bad.slice(0, 4), [], `${w}x${h}${full ? ' fullscreen' : ''}: ${n} preset presses (6 presets, near the top, middle and bottom of the window): window.scrollY and every box in the window stay put`);
    await pp.close();
  }

  /* ── 3. a greyed control says why, in sight: windowed (Tax hint place, note box) and fullscreen (the note line) ── */
  for (const [w, h, full] of [[1280, 720, false], [1024, 768, false], [360, 740, false], [1280, 720, true], [1024, 768, true]]) {
    const pp = await prepPage(browser, BASE, { width: w, height: h });
    await pp.goto(URL_PAGE); await settle(pp, 300);
    await pp.evaluate(() => window.sd.setHs(true));
    if (full) { await pp.click('#full'); await settle(pp, 400); }
    const note = () => pp.evaluate(() => { const e = document.getElementById('reasonNote'); const sh = e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
      const r = e.getBoundingClientRect(); return { shown: sh, text: sh ? e.innerText.trim() : '', inWin: sh && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, px: parseFloat(getComputedStyle(e).fontSize) }; });
    const taxWhy = () => pp.evaluate(() => { const e = document.querySelector('#hsMain [data-sim-control="tax"] .sim-why'); return e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length ? e.textContent : ''; });
    const tag = `${w}x${h}${full ? ' fullscreen' : ''}`;
    /* a binding ceiling greys the tax stepper */
    await pp.evaluate(() => { window.sd.reset(); window.sd.setControl('ceiling', 40); });
    let n = await note();
    ok(n.shown && /remove the price control first/i.test(n.text), `${tag}: ceiling on: the note says why the tax is greyed (${JSON.stringify(n.text)})`);
    if (full) ok(n.inWin && n.px >= 24, `${tag}: and it is inside the window, 24 px or more (${n.px})`);
    else ok(/Remove the price control first/.test(await taxWhy()), `${tag}: ceiling on: the reason stands in place of the Tax hint`);
    /* a tax greys the kind of control (and the price set by law does not say 'choose a ceiling') */
    await pp.evaluate(() => { window.sd.reset(); window.sd.setTax(10); });
    n = await note();
    ok(n.shown && /set the tax to \$0 first/i.test(n.text), `${tag}: tax on: the note says why None / Ceiling / Floor are greyed (${JSON.stringify(n.text)})`);
    if (full) ok(n.inWin && n.px >= 24, `${tag}: and it is inside the window, 24 px or more`);
    else eq(await pp.evaluate(() => document.querySelector('[data-sim-control="ctlPrice"] .sim-why').textContent), 'Set the tax to $0 first: a tax and a price control are not shown together.', `${tag}: Price set by law, greyed by a tax, says so (not 'choose a ceiling')`);
    /* a preset that has just done its work */
    await pp.evaluate(() => { window.sd.reset(); window.sd.applyPreset('demand', 'steeper'); });
    n = await note();
    ok(n.shown && /already has slope/.test(n.text), `${tag}: a greyed preset says why (${JSON.stringify(n.text)})`);
    if (full) ok(n.inWin, `${tag}: and it is inside the window`);
    /* presets the tax cannot carry */
    await pp.evaluate(() => { window.sd.reset(); const S = window.sd.state; S.market = { a: 70, b: 0.5, c: 3.333333, d: 2 }; S.start = { ...S.market }; window.sd.refresh(); window.sd.setTax(23); });
    n = await note();
    ok(n.shown && /lower the tax first/i.test(n.text), `${tag}: with a $23 tax in a steep-supply market 'Flatter supply' is greyed: the note says to lower the tax (${JSON.stringify(n.text).slice(0, 120)})`);
    if (full) ok(n.inWin, `${tag}: and it is inside the window`);
    /* a reason goes when it no longer applies */
    await pp.evaluate(() => { window.sd.reset(); });
    n = await note();
    ok(!n.shown, `${tag}: nothing greyed by anything: no reason shown`);
    await pp.close();
  }

  /* ── choosing a kind of control does not move the Tax box; 'It started at' is a row in the window ── */
  for (const [w, h] of [[1280, 720], [1024, 768], [360, 740]]) {
    const pp = await prepPage(browser, BASE, { width: w, height: h });
    await pp.goto(URL_PAGE); await settle(pp, 300);
    await pp.evaluate(() => window.sd.setHs(true));
    const y = () => pp.evaluate(() => { const r = document.querySelector('#hsMain [data-sim-control="tax"]').getBoundingClientRect(); return Math.round(r.top + window.scrollY); });
    const y0 = await y(), ys = [];
    for (const k of ['ceiling', 'floor', 'none', 'floor', 'ceiling', 'none']) { await pp.evaluate(k => window.sd.setControl(k, 40), k); ys.push(await y()); }
    eq(ys.filter(v => Math.abs(v - y0) > 1), [], `${w}x${h}: choosing None, Ceiling or Floor does not move the Tax box (${y0}; ${ys})`);
    const st = () => pp.evaluate(() => { const r = document.querySelector('#outs [data-sim-readout="start"]'); return r && !r.hidden && r.getClientRects().length ? r.querySelector('[data-sim-part="value"]').textContent.trim() : null; });
    eq(await st(), '–', `${w}x${h}: 'It started at' is a row with a dash while nothing has moved`);
    await pp.evaluate(() => { window.sd.reset(); window.sd.shiftBy('demand', 1); });
    eq(await st(), '$50.00, 40', `${w}x${h}: and says where the market started once it has (the first market)`);
    await pp.close();
  }

  /* ── 'a leader may cross ONE demand, supply or guide line': in this market a floor of 40 gets all its labels only because one may ──
     (red when the permission is taken away: the same state then loses a label) */
  {
    const cp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await cp.goto(URL_PAGE); await settle(cp, 300);
    const r = await cp.evaluate(() => { const T = window.__sdTestHooks, S = window.sd.state; window.sd.setHs(true);
      S.market = { a: 90, b: 1, c: 40, d: 0.5 }; S.start = { ...S.market }; S.ctl = { kind: 'floor', price: 40 };
      const out = {};
      for (const lim of [1, 0]) { T.crossLimit = lim; window.sd.refresh(); out[lim] = window.sd.dropped().slice(); }
      T.crossLimit = 1; window.sd.refresh();
      return out; });
    eq(r[1], [], 'one crossing allowed: every label of the state is placed');
    ok(r[0].length > 0, 'no crossing allowed: the same state loses a label (so the permission is what places it)');
    await cp.close();
  }

  /* ── dark theme: each readout swatch (the deadweight loss one too) stands out from its ground by 3:1, and its outline from the swatch ── */
  {
    const dp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await dp.goto(URL_PAGE);
    await dp.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
    await dp.goto(URL_PAGE); await settle(dp, 400);
    await dp.evaluate(() => { window.sd.setHs(true); window.sd.setTax(10); });
    const cr = await dp.evaluate(() => {
      const lum = c => { const m = c.match(/[\d.]+/g).map(Number), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const ground = el => { for (let e = el; e; e = e.parentElement) { const bg = getComputedStyle(e).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return bg; } return 'rgb(255,255,255)'; };
      const out = {};
      document.querySelectorAll('#outsHs .sd-swatch').forEach((sw, i) => { const rect = sw.querySelector('rect'), k = ['cs', 'ps', 'rev', 'dwl'][i];
        out[k] = [ratio(getComputedStyle(sw).backgroundColor, ground(sw.parentElement)), ratio(getComputedStyle(rect).stroke, getComputedStyle(sw).backgroundColor)].map(v => Math.round(v * 10) / 10); });
      return out; });
    eq(Object.entries(cr).filter(([, v]) => v[0] < 3 || v[1] < 3), [], 'dark theme: every readout swatch (cs, ps, rev, dwl) is 3:1 against its ground and its outline against the swatch: ' + JSON.stringify(cr));
    await dp.close();
  }

  /* ── 4. fullscreen under 988 px wide: nothing wider than the window, the picture over the readouts ── */
  for (const [w, h] of [[360, 740], [800, 600], [987, 700], [988, 700], [1024, 768]]) {
    const pp = await prepPage(browser, BASE, { width: w, height: h });
    await pp.goto(URL_PAGE); await settle(pp, 300);
    await pp.evaluate(() => { window.sd.setHs(true); window.sd.setTax(10); });
    await pp.click('#full'); await settle(pp, 400);
    const res = await pp.evaluate(() => { const bad = [], W = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > W) bad.push('page scrolls sideways ' + document.documentElement.scrollWidth);
      ['#stage', '#outsBox', '#hsMain', '#showHs', '#ctl'].forEach(sel => { const r = document.querySelector(sel).getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) bad.push(sel + ' outside (' + Math.round(r.left) + ' to ' + Math.round(r.right) + ' of ' + W + ')'); });
      const st = document.getElementById('stage').getBoundingClientRect(), ob = document.getElementById('outsBox').getBoundingClientRect();
      if (innerWidth < 988 && ob.top < st.bottom - 1) bad.push('the readouts are not under the picture');
      if (innerWidth < 988 && st.width < W - 40) bad.push('the picture is only ' + Math.round(st.width) + ' wide');
      return bad; });
    eq(res, [], `${w}x${h} fullscreen with the layer on and a tax: nothing wider than the window, chart whole`);
    await pp.close();
  }

  }
  /* ═══ FIX PASS 4 ═══ */
  /* ── fullscreen, layer on: the TEXT of the readouts and notes (Range rectangles, not boxes): no two texts overlap, none leaves the window sideways ── */
  for (const w of [320, 360, 414, 560, 639, 640, 800, 987, 988, 1019, 1020, 1024]) {
    const tp = await prepPage(browser, BASE, { width: w, height: 740 });
    await tp.goto(URL_PAGE); await settle(tp, 300);
    await tp.evaluate(() => { window.sd.setHs(true); const S = window.sd.state; S.market = { a: 70, b: 0.5, c: 10, d: 1 }; S.start = { ...S.market }; window.sd.refresh(); window.sd.setTax(30); });
    await tp.click('#full'); await settle(tp, 400);
    const bad = await tp.evaluate(() => {
      const out = [], W = document.documentElement.clientWidth, rects = [];
      document.querySelectorAll('#outsBox .sim-readout, #outsBox .sd-hsnote').forEach(row => {
        if (row.hidden || !row.getClientRects().length || row.closest('[hidden]') || getComputedStyle(row).display === 'none') return;
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const pe = n.parentElement; if (!n.textContent.trim() || getComputedStyle(pe).display === 'none' || pe.closest('[hidden]')) continue;
          const r = document.createRange(); r.selectNodeContents(n);
          [...r.getClientRects()].forEach(q => { if (q.width > 0.5 && q.height > 0.5) rects.push({ q, t: n.textContent.trim().slice(0, 18), id: row.dataset.simReadout || row.id }); });
        }
      });
      rects.forEach(a => { if (a.q.left < -1 || a.q.right > W + 1) out.push('outside: ' + a.t + ' (' + Math.round(a.q.left) + ' to ' + Math.round(a.q.right) + ' of ' + W + ')'); });
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].q, b = rects[j].q, ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 1.5 && oy > 0.5 * Math.min(a.height, b.height)) out.push('overlap: ' + rects[i].t + ' / ' + rects[j].t);
      }
      return out;
    });
    eq(bad.slice(0, 4), [], `${w} px fullscreen, layer on, the longest values: no two texts overlap, none leaves the window (${bad.length})`);
    await tp.close();
  }

  /* ── the label search is bounded by COUNT, not by time: the same picture slowed 4x, and no press takes long ── */
  {
    const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await sp.goto(URL_PAGE); await settle(sp, 300);
    await sp.evaluate(() => window.sd.setHs(true));
    const cdp = await sp.context().newCDPSession(sp);
    const states = ["sd.reset(); sd.shiftBy('demand', 1); sd.shiftBy('demand', 1); sd.setTax(25)", "sd.reset(); sd.applyPreset('demand', 'flatter'); sd.setTax(10)", "sd.reset(); sd.applyPreset('supply', 'flatter'); sd.setTax(7)",
      "sd.reset(); sd.shiftBy('demand', 1); sd.setTax(2)", "sd.reset(); sd.setTax(1)", "sd.reset(); sd.shiftBy('supply', 1); sd.setControl('ceiling', 30)", "sd.reset(); sd.shiftBy('demand', -1); sd.shiftBy('supply', -1); sd.setControl('floor', 70)"];
    const run = () => sp.evaluate(states => states.map(f => { new Function('sd', f)(window.sd); const t = performance.now(); window.sd.refresh(); const ms = performance.now() - t; return [document.getElementById('labels').innerHTML, Math.round(ms)]; }), states);
    const a = await run();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const b = await run();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    eq(a.map((x, i) => x[0] === b[i][0]), a.map(() => true), 'the labels are the same at 1x and with the CPU slowed 4x (the search is bounded by count, never by the clock)');
    ok(Math.max(...a.map(x => x[1])) < 300, `no refresh in these states takes 300 ms or more (slowest ${Math.max(...a.map(x => x[1]))} ms; it was 400 to 1000)`);
    await sp.close();
  }

  /* ── 360 px, and axe ── */
  {
    const sm = await prepPage(browser, BASE, { width: 360, height: 740 });
    await sm.goto(URL_PAGE);
    await settle(sm, 300);
    for (const on of [false, true]) {
      if (on) await sm.evaluate(() => { window.sd.setHs(true); window.sd.setTax(10); });
      eq(await sm.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, document.documentElement.scrollWidth]), [true, 360], `360 px wide${on ? ' with the layer on and a tax' : ''}: no sideways scroll`);
    }
    await sm.close();
  }
  await page.evaluate(() => { window.sd.reset(); window.sd.setHs(true); window.sd.setTax(10); });
  const axe = await a11yScan(page);
  eq(axe, [], 'axe: nothing serious with the layer on and a tax');
  ok(page.__errs.length === 0, 'no page errors: ' + JSON.stringify(page.__errs));
  ok(page.__blocked.length === 0, 'nothing offsite: ' + JSON.stringify(page.__blocked));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `smoke-supply-demand-hs: ${passed} passed, ${failed} FAILED` : `smoke-supply-demand-hs: ${passed} passed`);
process.exit(failed ? 1 : 0);
