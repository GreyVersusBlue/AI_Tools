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
// Exits 1 on any failure.
//
// Port 9215.
/* global SupplyDemandModel -- the page's model global, read inside page.evaluate() */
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
      const BIG = ['sd-lab-d', 'sd-lab-s', 'sd-lab-e', 'sd-lab-gap', 'sd-lab-ghost'];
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
          if (w === 1280 && x.px < (x.big ? 24 : 16)) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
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
  await page.evaluate(() => window.sd.reset());

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const st of [null, 'ceiling', 'floor']) {
    await page.evaluate(st => { window.sd.reset(); window.sd.shiftBy('demand', 1); if (st) window.sd.setControl(st, st === 'ceiling' ? 30 : 75); }, st);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${st || 'no control'}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.sd.reset());

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.sd.shiftBy('demand', 1); window.sd.setControl('ceiling', 30); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.sd.shiftBy('supply', -1); window.sd.setControl('floor', 75); });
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
