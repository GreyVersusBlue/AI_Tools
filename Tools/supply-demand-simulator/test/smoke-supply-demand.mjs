// smoke-supply-demand.mjs — 145 Supply & Demand Simulator in a real browser (H15 part 1, AI-239).
//
//   node Tools/supply-demand-simulator/test/smoke-supply-demand.mjs   (npm run test:supply-demand-smoke)
//
// What it holds, for part 1 (the model, the chart, dragging, keys and steppers, the price control line): the page
// opens at the defaults, price $50.00 and quantity 40, with nothing stored; the demand and supply handles are named,
// focusable sliders, and Left/Right on them shift the line 5 and announce "Demand shifted right. Price $52.50,
// quantity 42.5." (and the other three directions); a run of presses stops at the wall with "cannot shift further"
// and the equilibrium inside 5..95; DRAGGING A HANDLE WITH page.mouse shifts its line in whole steps (and Escape
// puts it back); the steppers shift too; once a line moves, D1, S1 and E1 show where the market started and the new
// labels are D2, S2, E2; a price ceiling below the price shades the gap and says "Shortage of 40", a floor above it
// "Surplus of 40", one that does not bind says so; the control's handle moves $1 with Up/Down, $5 with Shift, and
// drags; the Advanced slopes; Undo and Reset. THE LAYOUT, FOR EVERY STATE IT DRAWS (a grid of demand and supply
// shifts across every reachable market, with no control, a binding ceiling, a binding floor and one that does not
// bind, the starting lines on and off, and three pairs of slopes): at 1280x720, 1920x1080 and 1024x768 every SVG text
// is inside the picture (labels inside the chart, tick labels and axis titles outside it), no two texts overlap, no
// label was left off for want of room, and the side column's text is inside the column; at 1280x720 the line, point
// and gap labels are 24 px or more as drawn, every other stage text 16 px or more, and the readouts 24 px or more.
// At 360 px wide the page does not scroll sideways. Axe clean in both themes; nothing stored; nothing offsite. Run it
// again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
//
// PART 2 (AI-267): the 20 scenario cards and print. The picker lists the 20 cards; Show card puts the market back at
// the start and shows the card face down (its words and choices, nothing moved); a tapped choice is recorded; Reveal
// moves the market exactly as SupplyDemandModel.applyScenario says for that card (a line 2 steps, both lines for the
// two "both" cards, a ceiling or floor for the controls), draws where it started (D1, S1, E1) and says the answer and
// its reason; Undo puts the start back; Next card walks the list and wraps. EVERY CARD, REVEALED, at 1280x720,
// 1920x1080 and 1024x768: every text inside the picture, none overlapping, no label left off, the side column's text
// (the card, its choices, the answer) inside the column, and at 1280x720 the card's words 24 px or more. The part 1
// verifier's carry-over: the control label ("Ceiling $35.00") and the quantity labels ("Supplied 25") are 24 px or
// more as drawn at 1280x720 (they were 20.8 and 19.1). Print: each choice builds its pages (the graph sheet, the cards
// on two pages of ten, the key), every printed text sits inside its card, cell or graph, and nothing is clipped.
// AI-280 (the AI-267 verifier's fault): the graph sheet is at least 40 px under a Letter page's 960 px at the printed
// width, so it stays one page under DejaVu too; the axis titles and the card's Reveal and Close buttons are 24 px or
// more at 1280x720 (they were 20.8 and 17.6).
// Exits 1 on any failure.
//
// Port 9215.
/* global SupplyDemandModel, StateLink -- the page's model and the share encoder, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9215;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/145-supply-and-demand.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['price', 'qty', 'start', 'control', 'qd', 'qs', 'gap', 'traded'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(READ.map(readout));
  const last = () => page.evaluate(() => window.live.last());
  const market = () => page.evaluate(() => ({ ...window.sd.state.market }));
  const labels = () => page.evaluate(() => [...document.querySelectorAll('#labels text')].map(t => t.getAttribute('data-label') + ':' + t.textContent));
  /* a handle's centre on screen */
  const centre = sel => page.evaluate(sel => { const r = document.querySelector(sel).querySelector('.sd-knob').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const scale = () => page.evaluate(() => document.getElementById('svg').getBoundingClientRect().width / 900);

  /* ── opens at the defaults ── */
  eq(await readAll(), ['$50.00', '40', '$50.00, 40', 'None', '40 at $50.00', '40 at $50.00', 'None', '40'], 'the readouts at the start: price $50.00, quantity 40');
  eq(await market(), { a: 90, b: 1, c: 10, d: 1 }, 'the market is a 90, b 1, c 10, d 1');
  eq(await labels(), ['demand:Demand', 'supply:Supply', 'eq:E'], 'the lines are named Demand and Supply and the point E');
  eq(await page.evaluate(() => [document.getElementById('ghost').childElementCount, !!document.getElementById('ctlLine'), getComputedStyle(document.getElementById('controlHandle')).display]), [0, false, 'none'], 'no starting lines, no control line, no control handle');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-tick]')].length), 22, 'tick labels 0 to 100 on both axes');
  eq(await page.evaluate(() => [document.getElementById('axisP').textContent, document.getElementById('axisQ').textContent]), ['Price ($)', 'Quantity'], 'the axes are "Price ($)" and "Quantity"');
  eq(await page.evaluate(() => { const l = document.getElementById('demandLine'), s = document.getElementById('supplyLine'); return [l.getAttribute('x1'), l.getAttribute('y1'), l.getAttribute('x2'), l.getAttribute('y2'), s.getAttribute('x1'), s.getAttribute('y1'), s.getAttribute('x2'), s.getAttribute('y2')].map(Number); }),
    [100, 72, 802, 504, 100, 456, 802, 24], 'demand runs (0, 90) to (90, 0) and supply (0, 10) to (90, 100) on the chart');
  eq(await page.evaluate(() => { const c = document.getElementById('eqPoint'); return [+c.getAttribute('cx'), +c.getAttribute('cy')]; }), [412, 264], 'the equilibrium point is at Q 40, P 50');
  ok(/^A supply and demand graph\. Equilibrium price \$50\.00, quantity 40\.$/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture describes itself');

  /* ── the handles are named sliders; the keys shift the lines ── */
  for (const id of ['demandHandle', 'supplyHandle']) {
    eq(await page.evaluate(id => { const k = document.getElementById(id); return [k.getAttribute('role'), k.getAttribute('tabindex'), /Left or Right/.test(k.getAttribute('aria-label'))]; }, id), ['slider', '0', true], `${id} is a focusable, named slider`);
  }
  await page.focus('#demandHandle');
  await page.keyboard.press('ArrowRight');
  eq(await last(), 'Demand shifted right. Price $52.50, quantity 42.5.', 'Right on the demand handle: "Demand shifted right. Price $52.50, quantity 42.5."');
  eq([await readout('price'), await readout('qty'), await readout('start')], ['$52.50', '42.5', '$50.00, 40'], 'and the readouts follow, the start kept');
  eq((await market()).a, 95, 'a went up by 5');
  eq(await labels(), ['demand:D₂', 'supply:Supply', 'eq:E₂', 'ghostDemand:D₁', 'ghostEq:E₁'], 'the moved line is D2, where it started D1, the points E2 and E1');
  ok(await page.evaluate(() => !!document.getElementById('ghostDemand') && !document.getElementById('ghostSupply') && !!document.getElementById('eqGhost')), 'the starting demand line and point are drawn; supply has not moved, so no starting supply line');
  ok(/^Demand is shifted 5 right of where it started\. Equilibrium price \$52\.50/.test(await page.evaluate(() => document.getElementById('demandHandle').getAttribute('aria-valuetext'))), 'the slider says where the line is');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  eq(await last(), 'Demand shifted left. Price $47.50, quantity 37.5.', 'Left twice: "Demand shifted left. Price $47.50, quantity 37.5."');
  await page.keyboard.press('ArrowUp');
  eq(await last(), 'Demand shifted right. Price $50.00, quantity 40.', 'Up acts as Right (the slider convention)');
  eq(await labels(), ['demand:Demand', 'supply:Supply', 'eq:E'], 'back where it started: no starting lines');
  await page.focus('#supplyHandle');
  await page.keyboard.press('ArrowRight');
  eq(await last(), 'Supply shifted right. Price $47.50, quantity 42.5.', 'supply right: price down, quantity up');
  eq((await market()).c, 5, 'c went down by 5');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  eq(await last(), 'Supply shifted left. Price $52.50, quantity 37.5.', 'supply left: price up, quantity down');
  await page.click('#reset');
  eq(await last(), 'Back to the start. Equilibrium price $50.00, quantity 40.', 'Reset goes back to the defaults');

  /* ── clamping: a run of presses stops at the wall ── */
  await page.focus('#demandHandle');
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
  {
    const e = await page.evaluate(() => SupplyDemandModel.equilibrium(window.sd.state.market));
    ok(e.q <= 95 && e.p <= 95 && e.q >= 5 && e.p >= 5, `40 presses right leave the equilibrium inside 5..95 (Q ${e.q}, P ${e.p})`);
    eq(await last(), 'Demand cannot shift further right: the equilibrium would leave the chart.', 'and the press that would leave the chart says why');
    eq((await market()).a, 180, 'demand stopped at a 180 (Q 85, P 95)');
  }
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowLeft');
  {
    const e = await page.evaluate(() => SupplyDemandModel.equilibrium(window.sd.state.market));
    ok(e.q >= 5 && e.p >= 5, `60 presses left leave it inside too (Q ${e.q}, P ${e.p})`);
    eq(await last(), 'Demand cannot shift further left: the equilibrium would leave the chart.', 'and says why');
  }
  await page.click('#reset');

  /* ── dragging with the mouse ── */
  {
    const k = await scale(), from = await centre('#demandHandle');
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move(from[0] + 5 * 7.8 * k, from[1], { steps: 4 });
    await page.mouse.move(from[0] + 10 * 7.8 * k, from[1], { steps: 6 });
    eq((await market()).a, 100, 'dragging the demand handle 10 to the right shifts demand 2 steps (a 100) while held');
    eq(await readout('price'), '$55.00', 'and the price follows the drag');
    await page.mouse.up();
    eq(await last(), 'Demand shifted right. Price $55.00, quantity 45.', 'letting go announces the shift');
    await page.click('#undo');
    eq((await market()).a, 90, 'Undo takes the whole drag back');
    eq(await last(), 'Undone. Equilibrium price $50.00, quantity 40.', 'and says so');
    const s0 = await centre('#supplyHandle');
    await page.mouse.move(s0[0], s0[1]);
    await page.mouse.down();
    await page.mouse.move(s0[0] - 15 * 7.8 * k, s0[1], { steps: 8 });
    eq((await market()).c, 25, 'dragging the supply handle 15 to the left shifts supply 3 steps left (c 25)');
    await page.keyboard.press('Escape');
    await page.mouse.up();
    eq((await market()).c, 10, 'Escape during the drag puts it back');
  }

  /* ── the steppers ── */
  await page.click('[data-sim-control="supplyShift"] [data-sim-part="plus"]');
  eq(await last(), 'Supply shifted right. Price $47.50, quantity 42.5.', 'the supply stepper\'s plus shifts supply right');
  eq(await page.textContent('[data-sim-control="supplyShift"] [data-sim-part="output"]'), '5 right', 'and shows 5 right');
  await page.click('[data-sim-control="demandShift"] [data-sim-part="minus"]');
  eq(await last(), 'Demand shifted left. Price $45.00, quantity 40.', 'the demand stepper\'s minus shifts demand left');
  eq(await page.textContent('[data-sim-control="demandShift"] [data-sim-part="output"]'), '5 left', 'and shows 5 left');
  eq(await labels(), ['demand:D₂', 'supply:S₂', 'eq:E₂', 'ghostDemand:D₁', 'ghostSupply:S₁', 'ghostEq:E₁'], 'both moved: D2, S2, E2 and D1, S1, E1');
  await page.click('[data-sim-control="showStart"] input');
  eq(await labels(), ['demand:Demand', 'supply:Supply', 'eq:E'], 'Show where the market started off: no starting lines or labels');
  await page.click('[data-sim-control="showStart"] input');
  await page.click('#reset');

  /* ── the price control ── */
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="ctlPrice"] [data-sim-part="plus"]').disabled), true, 'the control price is greyed while there is no control');
  await page.click('[data-sim-control="ctlKind"] input[value="ceiling"]');
  eq(await last(), 'Price ceiling $30.00. It is below the market price of $50.00, so it binds. Quantity demanded 60, quantity supplied 20: shortage of 40.', 'a ceiling starts $20 below the price, binds, and says so');
  eq([await readout('control'), await readout('qd'), await readout('qs'), await readout('gap')], ['Ceiling $30.00', '60 at $30.00', '20 at $30.00', 'Shortage of 40'], 'the readouts: Qd 60, Qs 20, "Shortage of 40"');
  eq(await page.evaluate(() => { const r = document.getElementById('gapRect'); return [+r.getAttribute('x'), +r.getAttribute('width')]; }), [256, 312], 'the shaded gap runs from Q 20 to Q 60 at the ceiling');
  ok((await labels()).includes('gap:Shortage of 40') && (await labels()).includes('control:Ceiling $30.00') && (await labels()).includes('qs:Supplied 20') && (await labels()).includes('qd:Demanded 60'), 'the picture says "Shortage of 40", the ceiling, Supplied 20 and Demanded 60');
  eq(await readout('traded'), '20', 'only 20 are bought and sold under the ceiling');
  eq(await page.evaluate(() => { const k = document.getElementById('controlHandle'); return [getComputedStyle(k).display, k.getAttribute('role'), /Up or Down/.test(k.getAttribute('aria-label'))]; }), ['inline', 'slider', true], 'the control handle shows, a named slider');
  await page.focus('#controlHandle');
  await page.keyboard.press('ArrowUp');
  eq(await readout('gap'), 'Shortage of 38', 'Up raises the ceiling $1: shortage 38');
  await page.keyboard.press('Shift+ArrowUp');
  eq(await readout('control'), 'Ceiling $36.00', 'Shift with Up raises it $5');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowUp');
  eq([await readout('control'), await readout('gap'), await readout('qd'), await readout('traded')], ['Ceiling $56.00 (does not bind)', 'None', '40 at $50.00', '40'], 'above the market price it does not bind, and the quantities are read at the equilibrium again');
  eq(await last(), 'Price ceiling $56.00. It is at or above the market price of $50.00, so it does not bind.', 'and says so');
  ok(await page.evaluate(() => !document.getElementById('gapRect')) && !(await labels()).some(l => l.startsWith('gap:')), 'no gap is drawn');
  {
    const k = await scale(), from = await centre('#controlHandle');
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move(from[0], from[1] + 16 * 4.8 * k, { steps: 6 });
    await page.mouse.up();
    eq(await readout('control'), 'Ceiling $40.00', 'dragging the control line down 16 puts the ceiling at $40');
    eq(await readout('gap'), 'Shortage of 20', 'and the shortage is 20');
  }
  await page.click('[data-sim-control="ctlKind"] input[value="floor"]');
  eq(await last(), 'Price floor $70.00. It is above the market price of $50.00, so it binds. Quantity demanded 20, quantity supplied 60: surplus of 40.', 'a floor starts $20 above the price, binds: "surplus of 40"');
  eq([await readout('gap'), await page.evaluate(() => { const r = document.getElementById('gapRect'); return [+r.getAttribute('x'), +r.getAttribute('width')]; })], ['Surplus of 40', [256, 312]], 'the readout and the shading: surplus from Q 20 to Q 60');
  ok((await labels()).includes('gap:Surplus of 40'), 'the picture says "Surplus of 40"');
  await page.click('[data-sim-control="ctlPrice"] [data-sim-part="minus"]');
  eq(await readout('gap'), 'Surplus of 38', 'the control price stepper lowers the floor $1');
  await page.focus('#demandHandle');
  await page.keyboard.press('ArrowRight');
  eq(await last(), 'Demand shifted right. Price $52.50, quantity 42.5. Price floor $69.00: surplus of 33.', 'a shift with a binding control says the new surplus too');
  await page.focus('#demandHandle');
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  eq(await last(), 'Demand shifted right. Price $70.00, quantity 60. Price floor $69.00 no longer binds.', 'a shift that ends the surplus says the floor no longer binds');
  await page.click('[data-sim-control="ctlKind"] input[value="none"]');
  eq(await readout('control'), 'None', 'None takes the control off');
  await page.click('#reset');

  /* ── Advanced: the slopes ── */
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="demandSlope"]').hidden), true, 'the slope steppers are hidden until Advanced');
  await page.click('[data-sim-control="advanced"] input');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="demandSlope"]').hidden), false, 'Advanced shows them');
  await page.click('[data-sim-control="demandSlope"] [data-sim-part="plus"]');
  eq(await last(), 'Demand is steeper. Price $45.56, quantity 35.6.', 'a steeper demand line: Q* = 80/2.25, P* = 90 - 1.25 Q*');
  await page.click('[data-sim-control="supplySlope"] [data-sim-part="minus"]');
  eq(await last(), 'Supply is flatter. Price $40.00, quantity 40.', 'a flatter supply line: Q* 40, P* 40');
  await page.click('#undo');
  await page.click('#undo');
  eq(await market(), { a: 90, b: 1, c: 10, d: 1 }, 'Undo twice takes both back');
  eq(await page.evaluate(() => document.getElementById('undo').disabled), true, 'and Undo is greyed with nothing left');
  await page.click('[data-sim-control="advanced"] input');

  /* ── snapshot, fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the scenario cards ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#cardPick option')].map(o => o.textContent)).then(l => [l.length, l[0], l[19]]), [20, 'Card 1: Ice cream', 'Card 20: Milk'], 'the picker lists the 20 cards');
  eq(await page.evaluate(() => window.gate.el.hidden), true, 'no card is on show at first');
  await page.evaluate(() => { window.sd.shiftBy('supply', 1); window.sd.setControl('floor', 70); });
  await page.selectOption('#cardPick', 'frost-oranges');
  await page.click('#showCard');
  eq(await page.textContent('.sim-predict-q'), 'Card 9 of 20, oranges. A frost destroys much of the orange crop.', 'Show card puts card 9 up, face down: its words');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-predict-choice')].map(b => b.textContent)), ['Demand shifts right', 'Demand shifts left', 'Supply shifts right', 'Supply shifts left'], 'and its four choices');
  eq([await market(), await readout('control'), await readout('price')], [{ a: 90, b: 1, c: 10, d: 1 }, 'None', '$50.00'], 'and the market is back at the start, nothing moved, no control');
  eq(await page.evaluate(() => document.querySelector('.sim-predict-answer').hidden), true, 'the answer is hidden');
  await page.click('.sim-predict-choice[data-sim-choice="supply-left"]');
  eq(await page.textContent('[data-sim-part="chosen"]'), 'Class chose: Supply shifts left', 'the tapped choice is recorded');
  await page.click('[data-sim-part="reveal"]');
  eq(await market(), { a: 90, b: 1, c: 20, d: 1 }, 'Reveal shifts supply left 2 steps (c 10 to 20)');
  eq([await readout('price'), await readout('qty'), await readout('start')], ['$55.00', '35', '$50.00, 40'], 'the price rises to $55.00 and the quantity falls to 35, the start kept');
  eq(await labels(), ['demand:Demand', 'supply:S₂', 'eq:E₂', 'ghostSupply:S₁', 'ghostEq:E₁'], 'the old and new supply lines and points are drawn (S1, S2, E1, E2)');
  eq(await page.textContent('.sim-predict-answer'), 'Answer: Supply shifts left', 'the answer');
  eq(await page.textContent('.sim-predict-explain'), 'With fewer oranges to sell, growers offer less at every price, so supply shifts left: the price rises and the quantity falls. In the picture the price rises from $50.00 to $55.00 and the quantity falls from 40 to 35.', 'and its reason, with what the picture shows');
  ok((await last()).startsWith('Answer: Supply shifts left. With fewer oranges'), 'the answer and reason are announced');
  await page.click('#undo');
  eq(await market(), { a: 90, b: 1, c: 10, d: 1 }, 'Undo puts the start back');
  await page.click('#undo');
  eq([await market(), await readout('control')], [{ a: 90, b: 1, c: 5, d: 1 }, 'Floor $70.00'], 'and Undo again brings back what was there before Show card (supply 5 right, the floor)');
  await page.click('#nextCard');
  eq((await page.textContent('.sim-predict-q')).slice(0, 15), 'Card 10 of 20, ', 'Next card shows the card after the last one');
  await page.selectOption('#cardPick', 'milk-floor');
  await page.click('#nextCard');
  eq((await page.textContent('.sim-predict-q')).slice(0, 14), 'Card 1 of 20, ', 'and wraps from card 20 to card 1');
  await page.click('#reset');
  eq(await page.evaluate(() => window.gate.el.hidden), true, 'Reset puts the card away');
  /* every card, revealed: the market is what applyScenario says */
  const ALL = await page.evaluate(() => window.sd.cards.map(c => c.id));
  const wrongCards = [];
  for (const id of ALL) {
    await page.selectOption('#cardPick', id);
    await page.click('#showCard');
    await page.click('[data-sim-part="reveal"]');
    const got = await page.evaluate(id => {
      const c = window.sd.cards.find(x => x.id === id), r = SupplyDemandModel.applyScenario(SupplyDemandModel.market(), c), S = window.sd.state;
      const e0 = SupplyDemandModel.equilibrium(SupplyDemandModel.market());
      const shown = { p: S.ctl.kind !== 'none' && SupplyDemandModel.control(S.market, S.ctl).binds ? S.ctl.price : SupplyDemandModel.equilibrium(S.market).p, q: SupplyDemandModel.control(S.market, S.ctl).traded };
      const tr = (a, b) => b > a + 1e-9 ? 'up' : b < a - 1e-9 ? 'down' : 'same';
      return { same: JSON.stringify(S.market) === JSON.stringify(r.market) && S.ctl.kind === r.ctl.kind && (r.ctl.kind === 'none' || S.ctl.price === r.ctl.price),
        price: tr(e0.p, shown.p), quantity: tr(e0.q, shown.q), card: [c.price, c.quantity], curve: c.curve,
        answer: document.querySelector('.sim-predict-answer').textContent, gap: document.querySelector('[data-label="gap"]') ? document.querySelector('[data-label="gap"]').textContent : null };
    }, id);
    if (!got.same) wrongCards.push(id + ': the market is not applyScenario\'s');
    if (got.curve !== 'both' && (got.price !== got.card[0] || got.quantity !== got.card[1])) wrongCards.push(id + `: the picture went ${got.price}/${got.quantity}, the card says ${got.card}`);
    if (got.curve === 'both' && (got.card[0] !== 'either' && got.price !== got.card[0] || got.card[1] !== 'either' && got.quantity !== got.card[1])) wrongCards.push(id + ': the fixed change is wrong');
    if (got.curve === 'control' && !/^(Shortage|Surplus) of 30$/.test(got.gap || '')) wrongCards.push(id + ': no gap label: ' + got.gap);
    if (!/^Answer: /.test(got.answer)) wrongCards.push(id + ': no answer line');
  }
  eq(wrongCards, [], 'every one of the 20 cards, revealed in the page, moves the market as the model and the card say');
  await page.click('#reset');

  /* ── the layout holds, for every state it draws ── */
  const STATES = await page.evaluate(() => {
    const M = SupplyDemandModel, out = [];
    for (const [b, d] of [[1, 1], [2, 0.5], [0.5, 1.75]]) {
      for (let a = 20; a <= 180; a += b === 1 ? 10 : 20) for (let c = -80; c <= 90; c += d === 1 ? 10 : 20) {
        const m = { a, b, c, d };
        if (!M.inRange(m)) continue;
        const e = M.equilibrium(m);
        const ctls = [{ kind: 'none', price: 30 }, { kind: 'ceiling', price: Math.max(0, Math.round(e.p - 20)) }, { kind: 'floor', price: Math.min(100, Math.round(e.p + 20)) },
          { kind: 'ceiling', price: Math.min(100, Math.round(e.p + 10)) }, { kind: 'ceiling', price: 0 }, { kind: 'floor', price: 100 }];
        ctls.forEach((ctl, i) => out.push({ m, ctl, show: i % 2 === 0 }));
      }
    }
    return out;
  });
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ STATES, w }) => {
      const svg = document.getElementById('svg'), side = document.getElementById('panel'), g = window.sd.geometry;
      const bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const BIG = ['sd-lab-d', 'sd-lab-s', 'sd-lab-e', 'sd-lab-gap', 'sd-lab-ghost', 'sd-lab-ctl', 'sd-lab-q'];
      for (const st of STATES) {
        window.sd.state.market = { ...st.m };
        window.sd.state.start = { a: 90, b: 1, c: 10, d: 1 };
        window.sd.state.ctl = { ...st.ctl };
        window.sd.state.showStart = st.show;
        window.sd.refresh();
        const tag = `a ${st.m.a} b ${st.m.b} c ${st.m.c} d ${st.m.d} ${st.ctl.kind} ${st.ctl.price}${st.show ? '' : ' no start'}`;
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const plot = { left: sr.left + (g.PX0 - 1) * k, right: sr.left + (g.PX1 + 20) * k, top: sr.top + (g.PY0 - 20) * k, bottom: sr.top + (g.PY1 + 1) * k };
        const dropped = window.sd.dropped();
        if (dropped.length) bad.push(tag + ': labels left off: ' + dropped.join(', '));
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length)
          .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: BIG.some(c => t.classList.contains(c)) }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          if (x.t.closest('#labels') && !inside(x.r, plot, 0.5)) bad.push(tag + ': a label outside the chart: ' + x.s);
          if (x.t.closest('#grid') && hit(x.r, { left: plot.left + 2 * k, right: plot.right - 22 * k, top: plot.top + 22 * k, bottom: plot.bottom - 2 * k })) bad.push(tag + ': a tick or axis title inside the chart: ' + x.s);
          if (x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        /* no label sits on a handle */
        const handles = [...svg.querySelectorAll('.sd-handle')].filter(hd => getComputedStyle(hd).display !== 'none').map(hd => hd.querySelector('.sd-knob').getBoundingClientRect());
        texts.filter(x => x.t.closest('#labels')).forEach(x => handles.forEach(hr => { if (hit(x.r, hr)) bad.push(tag + ': a label on a handle: ' + x.s); }));
        /* every line and the gap stay inside the chart */
        svg.querySelectorAll('#lines line, #ghost line, #control line, #gapRect').forEach(n => {
          const r = n.getBoundingClientRect();
          if (!inside(r, { left: sr.left + (g.PX0 - 3) * k, right: sr.left + (g.PX1 + 3) * k, top: sr.top + (g.PY0 - 12) * k, bottom: sr.top + (g.PY1 + 12) * k }, 0.5)) bad.push(tag + ': a line leaves the chart: ' + (n.id || n.getAttribute('class')));
        });
        /* the side column */
        if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
        const pr = side.getBoundingClientRect();
        const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          const pe = nd.parentElement;
          if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
        }
        if (w === 1280) [...document.querySelectorAll('#outs dt, #outs dd')].forEach(e2 => { const px = parseFloat(getComputedStyle(e2).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
        if (bad.length > 40) break;
      }
      return bad;
    }, { STATES, w });
    eq(res.slice(0, 12), [], `${w}x${h}: every text inside its place, none overlapping, no label left off, for all ${STATES.length} states (${res.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  /* every card, revealed, at each size: the picture and the side column (the card, its choices, the answer) */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ w }) => {
      const svg = document.getElementById('svg'), side = document.getElementById('panel'), g = window.sd.geometry, bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const c of window.sd.cards) {
        window.sd.reset();
        window.gate.show(c.id);
        for (const phase of ['shown', 'revealed']) {
          if (phase === 'revealed') { window.gate.choose(window.gate.el.querySelector('.sim-predict-choice').getAttribute('data-sim-choice')); window.gate.reveal(); }
          const tag = c.id + ' ' + phase;
          const sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const plot = { left: sr.left + (g.PX0 - 1) * k, right: sr.left + (g.PX1 + 20) * k, top: sr.top + (g.PY0 - 20) * k, bottom: sr.top + (g.PY1 + 1) * k };
          if (window.sd.dropped().length) bad.push(tag + ': labels left off: ' + window.sd.dropped().join(', '));
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect() }));
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
            if (x.t.closest('#labels') && !inside(x.r, plot, 0.5)) bad.push(tag + ': a label outside the chart: ' + x.s);
            if (w === 1280 && x.t.closest('#labels') && parseFloat(getComputedStyle(x.t).fontSize) * k < 24) bad.push(tag + `: "${x.s}" is under 24 px as drawn`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
          if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
          const pr = side.getBoundingClientRect();
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            const pe = nd.parentElement;
            if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
            /* the card's own words stay inside their box (the gate, a choice button) */
            const box = pe.closest('.sim-predict-choice') || pe.closest('.sim-predict');
            if (box) { const br = box.getBoundingClientRect(); for (const r of range.getClientRects()) if (r.width && !inside(r, br, 0.5)) { bad.push(tag + ': card text outside its box: ' + nd.textContent.trim().slice(0, 30)); break; } }
          }
          /* no two of the gate's parts overlap */
          const parts = [...window.gate.el.querySelectorAll('.sim-predict-q, .sim-predict-choice, .sim-predict-chosen, .sim-predict-actions > button, .sim-predict-answer, .sim-predict-explain')].filter(n => !n.hidden && n.getClientRects().length).map(n => n.getBoundingClientRect());
          for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (hit(parts[i], parts[j])) bad.push(tag + ': two parts of the card overlap');
          if (w === 1280) window.gate.el.querySelectorAll('.sim-predict-q, .sim-predict-choice, .sim-predict-answer, .sim-predict-explain, .sim-predict-chosen, .sim-predict-actions > button').forEach(n => { if (!n.hidden && parseFloat(getComputedStyle(n).fontSize) < 24) bad.push(tag + ': card text or button under 24 px: ' + n.textContent.trim().slice(0, 30)); });
        }
        if (bad.length > 40) break;
      }
      window.sd.reset();
      return bad;
    }, { w });
    eq(res.slice(0, 12), [], `${w}x${h}: every one of the 20 cards, shown and revealed, keeps every text in its place (${res.length} problems)`);
  }
  await page.evaluate(() => window.sd.reset());

  /* ── print: the graph sheet, the cards to cut apart, the key ── */
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [what, pages] of [['all', 4], ['graph', 1], ['cards', 3]]) {
    await page.selectOption('#printWhat', what);
    await page.evaluate(() => window.sd.buildPrint());
    await page.emulateMedia({ media: 'print' });
    await settle(page, 150);
    const pr = await page.evaluate(() => {
      const area = document.getElementById('printArea'), bad = [];
      const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
      const sections = [...area.querySelectorAll('.pk-page')];
      const texts = (root) => { const out = []; const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = wk.nextNode());) if (n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); out.push([n, [...r.getClientRects()]]); } return out; };
      area.querySelectorAll('.sds-pcard').forEach(c => { const cr = c.getBoundingClientRect(); texts(c).forEach(([n, rs]) => rs.forEach(r => { if (!inside(r, cr)) bad.push('card text outside its card: ' + n.textContent.slice(0, 30)); })); });
      area.querySelectorAll('td, th').forEach(c => { const cr = c.getBoundingClientRect(); texts(c).forEach(([n, rs]) => rs.forEach(r => { if (!inside(r, cr)) bad.push('key text outside its cell: ' + n.textContent.slice(0, 30)); })); });
      area.querySelectorAll('.sds-graph svg').forEach(g => { const gr = g.getBoundingClientRect(); g.querySelectorAll('text').forEach(t => { if (!inside(t.getBoundingClientRect(), gr)) bad.push('graph text outside the graph: ' + t.textContent); }); });
      sections.forEach(sct => { if (sct.scrollWidth > sct.clientWidth + 1) bad.push('a page is wider than the paper'); });
      [...area.querySelectorAll('*')].forEach(n => { const cs = getComputedStyle(n); if ((cs.overflow === 'hidden' || cs.overflowY === 'hidden') && n.scrollHeight > n.clientHeight + 1) bad.push('clipped: ' + n.className); });
      return { pages: sections.length, cards: area.querySelectorAll('.sds-pcard').length, rows: area.querySelectorAll('tbody tr').length, graphs: area.querySelectorAll('.sds-graph svg').length,
        first: (area.querySelector('h1, h2') || {}).textContent, bad };
    });
    await page.emulateMedia({ media: 'screen' });
    eq([pr.pages, pr.cards, pr.rows, pr.graphs], what === 'all' ? [4, 20, 20, 2] : what === 'graph' ? [1, 0, 0, 2] : [3, 20, 20, 0], `print "${what}": ${pages} pages, the cards, the key's rows and the graphs`);
    eq(pr.bad.slice(0, 8), [], `print "${what}": every printed text inside its card, cell or graph, nothing clipped`);
  }
  eq(await page.evaluate(() => [...document.querySelectorAll('#printArea tbody tr')].map(tr => tr.children[2].textContent + '/' + tr.children[3].textContent).slice(16)), ['Could rise or fall/Rises', 'Rises/Could rise or fall', 'Falls/Falls', 'Rises/Falls'], 'the key says "Could rise or fall" for the change a "both" card leaves open');
  /* AI-280: the graph sheet is one Letter page with room to spare under either font (CI draws with DejaVu Sans,
     wider and taller than the default; AI-267's 913 px sheet ran to two pages there). Measured at the printed width,
     7.5 in, against the 10 in the 0.5 in margins leave: at least 40 px spare. */
  await page.setViewportSize({ width: 720, height: 960 });
  await page.selectOption('#printWhat', 'graph');
  await page.evaluate(() => window.sd.buildPrint());
  await page.emulateMedia({ media: 'print' });
  await settle(page, 150);
  const sheetH = await page.evaluate(() => Math.ceil(document.querySelector('#printArea .sds-graphs').getBoundingClientRect().height));
  await page.emulateMedia({ media: 'screen' });
  ok(sheetH <= 960 - 40, `print "graph": the sheet is ${sheetH} px tall, at least 40 px under the 960 px a Letter page holds`);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.selectOption('#printWhat', 'all');
  await page.evaluate(() => { document.getElementById('printArea').textContent = ''; });

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const st of [null, 'ceiling', 'floor', 'card']) {
    await page.evaluate(st => {
      window.sd.reset();
      if (st === 'card') { window.gate.show('school-notebooks'); window.gate.reveal(); return; }
      window.sd.shiftBy('demand', 1); if (st) window.sd.setControl(st, st === 'ceiling' ? 30 : 75);
    }, st);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${st || 'no control'}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.sd.reset());

  /* ── share (WS23): the market rides in ?sim=, round-trips (with where it started, not Undo), clamps, refuses junk, stays shut under a card ── */
  const enc = payload => page.evaluate(p => StateLink.encodeState(p), payload);
  const sh = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const shState = () => sh.evaluate(() => { const S = window.sd.state; return { m: S.market, s: S.start, c: S.ctl, ss: S.showStart, adv: S.advanced, undo: S.undo.length, pick: document.getElementById('cardPick').value, shown: window.simState.payload().values.shown }; });
  await page.evaluate(() => { window.sd.reset(); window.sd.shiftBy('demand', 1); window.sd.shiftBy('demand', 1); window.sd.shiftBy('supply', -1); window.sd.setSlope('demand', 1.5); window.sd.setControl('ceiling', 35); });
  await page.evaluate(() => { window.panel.set('showStart', false); window.panel.set('advanced', true); });
  const want = await page.evaluate(() => { const S = window.sd.state; return { m: { ...S.market }, s: { ...S.start }, c: { ...S.ctl }, ss: S.showStart, adv: S.advanced, undo: 0, pick: document.getElementById('cardPick').value, shown: window.simState.payload().values.shown }; });
  const sent = await page.evaluate(() => window.simState.payload());
  eq(Object.keys(sent.values).sort(), ['a', 'a0', 'advanced', 'b', 'b0', 'c', 'c0', 'card', 'ctl', 'd', 'd0', 'price', 'shown', 'showStart'].sort(), 'the link carries the lines, where the market started, the control, the switches and the card, and no undo list');
  await sh.goto(URL_PAGE + '?sim=' + await enc(sent));
  await settle(sh, 300);
  eq(await shState(), want, 'a fresh page opens the same market, its ghosts, control and switches, with an empty Undo (link round trip)');
  eq(await sh.evaluate(() => [document.getElementById('shareNote').hidden, location.search, document.getElementById('undo').disabled]), [true, '', true], 'no complaint, parameter consumed, Undo is off');
  eq(await sh.evaluate(() => [window.panel.get('demandShift'), window.panel.get('demandSlope'), window.panel.get('ctlKind'), window.panel.get('ctlPrice')]), [10, 1.5, 'ceiling', 35], 'and the steppers show it');
  /* a card that has been shown and revealed travels as the picker's card, and the next card follows it */
  await page.evaluate(() => { window.sd.reset(); window.gate.show('school-notebooks'); window.gate.reveal(); });
  const afterCard = await page.evaluate(() => window.simState.payload());
  eq([afterCard.values.card, afterCard.values.shown], ['school-notebooks', true], 'a revealed card is carried as the card in the picker');
  await sh.goto(URL_PAGE + '?sim=' + await enc(afterCard));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [document.getElementById('cardPick').value, window.gate.open]), ['school-notebooks', null], 'the card is in the picker on the new page, and not asked again');
  eq(await sh.evaluate(() => { window.sd.nextCard(); return window.gate.open !== null && window.gate.open !== 'school-notebooks'; }), true, 'and Next card goes on to the one after it');
  /* junk */
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { a: 9999, b: 77, c: -9999, d: 0, ctl: 'tax', price: 500, card: 'nope', advanced: 'yes' } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.sd.state.market, document.getElementById('shareNote').hidden]), [{ a: 90, b: 1, c: 10, d: 1 }, false], 'lines whose crossing is off the chart are refused and the page says so');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { a: 97, b: 77, c: 11, d: 0.1, ctl: 'tax', price: 500, card: 'nope', advanced: 'yes', showStart: 'x' } }));
  await settle(sh, 300);
  eq(await shState(), { m: { a: 95, b: 2, c: 10, d: 0.5 }, s: { a: 95, b: 2, c: 10, d: 0.5 }, c: { kind: 'none', price: 100 }, ss: true, adv: false, undo: 0, pick: await sh.evaluate(() => window.sd.cards[0].id), shown: false },
    'slopes and prices are rounded to their steps and clamped, an unknown control, card or switch falls back');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { b: 1.5 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.sd.state.market.a, document.getElementById('shareNote').hidden]), [90, false], 'a link with no lines is refused');
  await sh.goto(URL_PAGE + '?sim=@@@');
  await settle(sh, 300);
  eq(await sh.evaluate(() => window.sd.state.market.a), 90, 'a junk parameter changes nothing');
  eq(await sh.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sh.__errs, [], 'no page or console errors on the shared pages');
  await sh.close();
  /* a card face down: Share stays shut */
  await page.evaluate(() => { window.sd.reset(); window.gate.show('rent-ceiling'); });
  await page.click('#share');
  eq(await page.evaluate(() => [!!document.querySelector('.share-sheet[role="dialog"]'), document.getElementById('shareNote').hidden]), [false, false],
    'while a card is face down Share opens nothing and the page says why');
  await page.evaluate(() => { window.gate.reveal(); });
  await page.click('#share');
  ok(await page.evaluate(() => !!document.querySelector('.share-sheet[role="dialog"]')), 'after the reveal Share opens the sheet');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.gate.close(); window.sd.reset(); });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.gate.show('rent-ceiling'); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a card on show (light)');
  await page.evaluate(() => { window.gate.reveal(); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a card revealed (light)');
  await page.evaluate(() => { window.sd.reset(); window.sd.shiftBy('demand', 1); window.sd.setControl('ceiling', 30); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.gate.show('school-notebooks'); window.gate.reveal(); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a card revealed (dark)');
  await page.evaluate(() => { window.sd.reset(); window.sd.shiftBy('supply', -1); window.sd.setControl('floor', 75); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-supply-demand: ${passed} passed, ${failed} FAILED` : `smoke-supply-demand: ${passed} passed`);
process.exit(failed ? 1 : 0);
