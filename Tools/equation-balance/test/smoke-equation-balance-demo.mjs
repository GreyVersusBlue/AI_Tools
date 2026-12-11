// smoke-equation-balance-demo.mjs — 137 Equation Balance, M18 part 2 (AI-259), in Chromium.
//
//   node Tools/equation-balance/test/smoke-equation-balance-demo.mjs   (npm run test:equation-balance-demo)
//
// Pins: x on both sides is loaded and solved: 5x − 4 = 3x + 8 with "x terms" on → "Subtract 3x from both
// sides → 2x − 4 = 8" (Multiply and Divide are off while x terms are on), then Add 4 and Divide by 2 → x = 6
// and "Check: 5(6) − 4 = 3(6) + 8: 26 = 26 ✓", level after every step; 24 generated "x on both sides"
// equations open by number and solve to their generator's x. "Do it to one side only": Subtract 3 from the
// left of 2x + 3 = 11 tips the beam (the right pan lower, data-tilt and the computed rotation agree, at
// least 4°), the state reads "Unbalanced: the right is now heavier" and so does the live region, the step is
// marked, the operations wait, and "Do the same to the other side" enters "Subtract 3 from both sides →
// 2x = 8" and levels it; Add 3 to the left tips it the other way; Undo takes a one-sided step back; a
// one-sided change that leaves the beam level (an x term when x = 0, multiplying a side worth 0, adding 0)
// says why and still waits; "x = 8" reached on one side only is not called solved. No solution and every
// number: drawn level, said in words, no one-sided demonstration, "1 = 3 is never true". Print the steps:
// the start, each step and the check in #printArea, never a one-sided step. Snapshot: a PNG of 2200×1320
// whose SVG turns the beam with an SVG transform, with the equation under it.
// Layout (the text-inside-container rule): at 1280×720, 1920×1080 and 1024×768, in the plain, x-terms,
// one-sided-pending and no-solution states and every step of 8 both-sides solutions, every scale label is
// inside its shape, items inside their pan and the picture, every text of the stage card and the panel inside
// its box and its card, no two panel controls overlap, and at 1280×720 the panel, the steps heading, the
// state and the explanation are 24 px or more. The printed sheet's lines stay inside the sheet. At 360 px
// nothing scrolls sideways, pending included. axe finds nothing serious in light and dark (one-sided
// pending, no solution). Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fontconfig.
//
// Port 9306. Exits 1 on any failure.
/* global EqBalance -- the page's global, read inside page.evaluate() */
import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9306;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/137-equation-balance.html`;
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1600, height: opts.height || 1000 });
  if (opts.motion !== true) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([dark]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
  }, [!!opts.dark]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const shown = (page, sel) => page.$eval(sel, e => !e.hidden && e.getClientRects().length > 0);
const stepsOf = page => page.$$eval('#steps li', l => l.map(x => x.textContent));
const tiltOf = page => page.$eval('#beam', b => {
  const m = getComputedStyle(b).transform;
  let deg = 0;
  if (m && m !== 'none') { const v = m.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number); deg = Math.atan2(v[1], v[0]) * 180 / Math.PI; }
  return { attr: Number(b.getAttribute('data-tilt')), deg: Math.round(deg * 100) / 100, heavier: b.getAttribute('data-heavier') };
});
const panY = (page, side) => page.$eval(`.pan[data-side="${side}"]`, p => p.getBoundingClientRect().top);
async function loadEq(page, t) { await page.fill('#eqInput', t); await page.click('#loadBtn'); await settle(page, 30); }
async function op(page, name, n) { await page.fill('#amountInput', String(n)); await page.click(`#opsRow [data-op="${name}"]`); await settle(page, 30); }
async function setBox(page, id, on) { if (on) await page.check('#' + id); else await page.uncheck('#' + id); await settle(page, 20); }
async function pickSide(page, s) { await page.check(`#sideRow input[value="${s}"]`); await settle(page, 20); }
const opsOff = page => page.$$eval('#opsRow button', b => b.map(x => x.disabled));

/* The text-inside-container rule for this page, in one pass. Returns the problems found. */
function measure(minPx) {
  const bad = [];
  const R = e => e.getBoundingClientRect();
  const inside = (a, b, tol = 0.75) => a.left >= b.left - tol && a.right <= b.right + tol && a.top >= b.top - tol && a.bottom <= b.bottom + tol;
  // a line's glyphs may reach past its own line box up and down; across is what overflows
  const across = (a, b, tol = 1.5) => a.left >= b.left - tol && a.right <= b.right + tol;
  const textRect = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const where = document.getElementById('eqBig').textContent + ' [' + document.getElementById('stateLine').textContent + ']';
  const svg = document.getElementById('scale'), svgR = R(svg), scale = svg.getScreenCTM().a;
  document.querySelectorAll('.pan').forEach(pan => {
    const side = pan.getAttribute('data-side');
    const strings = [...pan.querySelectorAll('line.string')].filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(R);
    const tray = R(pan.querySelector('.tray'));
    const room = { left: Math.min(...strings.map(s => s.right)), right: Math.max(...strings.map(s => s.left)), top: Math.min(...strings.map(s => s.top)), bottom: tray.top };
    const items = [...pan.querySelectorAll('.item')];
    items.forEach((it, i) => {
      const ir = R(it);
      if (!inside(ir, room)) bad.push(`${where}: ${side} item ${i} leaves its pan`);
      if (!inside(ir, svgR)) bad.push(`${where}: ${side} item ${i} leaves the picture`);
      const t = it.querySelector('text'), shape = it.querySelector('rect:last-of-type, circle, ellipse');
      if (!inside(R(t), R(shape))) bad.push(`${where}: ${side} label "${t.textContent}" overflows its shape`);
      if (minPx && parseFloat(t.getAttribute('font-size')) * scale < minPx) bad.push(`${where}: ${side} label "${t.textContent}" is ${(parseFloat(t.getAttribute('font-size')) * scale).toFixed(1)} px`);
      for (let j = i + 1; j < items.length; j++) {
        const jr = R(items[j]);
        if (Math.min(ir.right, jr.right) - Math.max(ir.left, jr.left) > 0.75 && Math.min(ir.bottom, jr.bottom) - Math.max(ir.top, jr.top) > 0.75) bad.push(`${where}: ${side} items ${i} and ${j} overlap`);
      }
    });
    if (!inside(tray, svgR, 3)) bad.push(`${where}: the ${side} tray leaves the picture`);
  });
  // the stage card
  const card = R(document.querySelector('.stage-card'));
  const stage = ['#eqBig', '#stateLine', '#leanLine', '#sameBtn', '#stepsHead', '#startLine', '#checkLine', '#steps li'].flatMap(s => [...document.querySelectorAll(s)])
    .filter(e => e.getClientRects().length && e.textContent && !e.closest('[hidden]'));
  stage.forEach(e => {
    if (!inside(textRect(e), card)) bad.push(`${where}: "${e.textContent}" leaves the stage card`);
    if (!across(textRect(e), R(e))) bad.push(`${where}: "${e.textContent}" overflows its own box`);
    if (e.scrollWidth > e.clientWidth + 1) bad.push(`${where}: "${e.textContent}" scrolls sideways`);
    if (minPx && parseFloat(getComputedStyle(e).fontSize) < minPx) bad.push(`${where}: "${e.textContent.slice(0, 40)}" is ${getComputedStyle(e).fontSize}`);
  });
  // the panel: every piece of text inside its box and the card, no two controls overlapping
  const panel = R(document.querySelector('.panel'));
  const parts = [...document.querySelectorAll('.panel h2, .panel label, .panel legend, .panel .hint, .panel .note, .panel button, .panel input, .panel select')]
    .filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  parts.forEach(e => {
    const r = R(e);
    if (!inside(r, panel)) bad.push(`${where}: panel ${e.tagName} "${e.textContent || e.id}" leaves the panel`);
    if (e.textContent.trim() && !/^(INPUT|SELECT)$/.test(e.tagName)) {
      if (!across(textRect(e), r)) bad.push(`${where}: panel text "${e.textContent.trim()}" overflows its ${e.tagName}`);
    }
    if (minPx && e.type !== 'checkbox' && e.type !== 'radio' && parseFloat(getComputedStyle(e).fontSize) < minPx) bad.push(`${where}: panel ${e.tagName} "${(e.textContent || e.id).trim().slice(0, 30)}" is ${getComputedStyle(e).fontSize}`);
  });
  const boxes = parts.filter(e => !e.querySelector('input') && !(e.tagName === 'INPUT' && e.closest('label')) && e.tagName !== 'LEGEND');
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].contains(boxes[j]) || boxes[j].contains(boxes[i])) continue;
      const a = R(boxes[i]), b = R(boxes[j]);
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.75 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.75) {
        bad.push(`${where}: panel ${boxes[i].tagName} "${(boxes[i].textContent || boxes[i].id).trim().slice(0, 20)}" overlaps ${boxes[j].tagName} "${(boxes[j].textContent || boxes[j].id).trim().slice(0, 20)}"`);
      }
    }
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push(`${where}: the page scrolls sideways`);
  return bad;
}

/* How a both-sides equation is solved with this page's buttons: x terms off the right, constants off the left, divide. */
const plan = (E, g) => {
  const e = g.eq, ops = [];
  ops.push(['subx', String(e.r.a.n)]);
  const b = e.l.b.n;
  if (b > 0) ops.push(['sub', String(b)]); else if (b < 0) ops.push(['add', String(-b)]);
  const a = e.l.a.n - e.r.a.n;
  if (a !== 1) ops.push(['div', String(a)]);
  return ops;
};
async function doOp(page, o, n) {
  const xs = o === 'addx' || o === 'subx';
  await setBox(page, 'xToggle', xs);
  await op(page, xs ? (o === 'addx' ? 'add' : 'sub') : o, n);
}

try {
  console.log('137 Equation Balance, part 2: x on both sides, one side only, print, snapshot, layout, a11y');

  // ---- x on both sides ----
  {
    const page = await open();
    await loadEq(page, '5x - 4 = 3x + 8');
    eq(await text(page, '#eqBig'), `5x ${M} 4 = 3x + 8`, 'x on both sides is loaded');
    ok(/^Loaded/.test(await text(page, '#loadNote')), 'with no refusal');
    eq((await page.$$eval('.pan[data-side="right"] .item', i => i.map(x => x.textContent))).filter(t => t === 'x').length, 3, 'the right pan holds three x blocks');
    await setBox(page, 'xToggle', true);
    eq(await opsOff(page), [false, false, true, true], 'with x terms on, Multiply and Divide are off');
    ok(await shown(page, '#xSuffix'), 'and an x shows after the amount');
    await op(page, 'sub', 3);
    eq(await stepsOf(page), [`Subtract 3x from both sides → 2x ${M} 4 = 8`], '"Subtract 3x from both sides → 2x − 4 = 8"');
    eq(await tiltOf(page), { attr: 0, deg: 0, heavier: 'none' }, 'level');
    await setBox(page, 'xToggle', false);
    await op(page, 'add', 4);
    await op(page, 'div', 2);
    eq(await stepsOf(page), [`Subtract 3x from both sides → 2x ${M} 4 = 8`, 'Add 4 to both sides → 2x = 12', 'Divide both sides by 2 → x = 6'], 'then 2x = 12 and x = 6');
    eq(await text(page, '#checkLine'), `Check: 5(6) ${M} 4 = 3(6) + 8: 26 = 26 ✓`, 'checked on both sides: 26 = 26');
    eq(await tiltOf(page), { attr: 0, deg: 0, heavier: 'none' }, 'level at the end');
    await loadEq(page, 'x + 5 = 3x - 1');
    await setBox(page, 'xToggle', true); await op(page, 'add', '-1');
    eq((await stepsOf(page))[0], `Add ${M}x to both sides → 5 = 2x ${M} 1`, 'an amount of −1 with x terms reads "Add −x"');
    await op(page, 'sub', '1/2');
    ok(/^Subtract \(1\/2\)x from both sides/.test((await stepsOf(page))[1]), `a fraction of x: ${(await stepsOf(page))[1]}`);
    await setBox(page, 'xToggle', false);

    // generated ones, opened by number, solved to the generator's x
    await page.selectOption('#kindSel', 'both-sides');
    const gens = await page.evaluate(() => Array.from({ length: 24 }, (_, i) => { const s = 1009 + i * 7919; const g = EqBalance.makeEquation('both-sides', EqBalance.makeRng(s)); return { s, x: g.x, text: EqBalance.describe(g.eq), eq: g.eq }; }));
    let genBad = [];
    for (const g of gens) {
      await page.fill('#seedInput', String(g.s)); await page.click('#seedGoBtn'); await settle(page, 20);
      if (await text(page, '#eqBig') !== g.text) genBad.push(`number ${g.s} opened ${await text(page, '#eqBig')}, not ${g.text}`);
      for (const [o, n] of plan(null, g)) {
        await doOp(page, o, n);
        const t = await tiltOf(page);
        if (t.attr !== 0) genBad.push(`${g.text}: tipped after ${o} ${n}`);
      }
      const fin = await text(page, '#eqBig');
      if (fin !== `x = ${g.x < 0 ? M + (-g.x) : g.x}`) genBad.push(`${g.text} ended at ${fin}, want x = ${g.x}`);
      if (!/✓$/.test(await text(page, '#checkLine'))) genBad.push(`${g.text}: no ✓ check`);
      if (g.x === 0) genBad.push(`${g.text} has x = 0`);
    }
    eq(genBad, [], '24 generated x-on-both-sides equations open by number, stay level and end at their x with a ✓ check');
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('eqbal_settings_v1'))), { kind: 'both-sides' }, 'the kind is stored, and nothing else');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- do it to one side only ----
  {
    const page = await open();
    ok(!(await page.$eval('#oneSide', c => c.checked)), 'one side only is off at the start');
    ok(!(await shown(page, '#sideRow')), 'and the side picker is hidden');
    await loadEq(page, '2x + 3 = 11');
    await setBox(page, 'oneSide', true);
    ok(await shown(page, '#sideRow'), 'turning it on shows Left and Right');
    eq(await text(page, '#opsHead'), 'Do it to the left side only', 'and the heading names the side');
    await op(page, 'sub', 3);
    const t = await tiltOf(page);
    ok(t.attr >= 4 && t.heavier === 'right', `subtract 3 from the left only: the beam tips, the right pan lower (${JSON.stringify(t)})`);
    ok(Math.abs(t.deg - t.attr) < 0.01, `the drawn rotation is the stated one (${t.deg}°)`);
    ok(await panY(page, 'right') > await panY(page, 'left') + 20, 'the right pan hangs lower than the left');
    eq(await text(page, '#stateLine'), 'Unbalanced: the right is now heavier', 'the state says the right is heavier');
    ok(/^2x = 11\. Unbalanced: the right is now heavier\. Only the left side was changed/.test(await text(page, '#live')), `and so does the live region (${await text(page, '#live')})`);
    eq(await stepsOf(page), ['Subtract 3 from the left side only → 2x = 11 (unbalanced)'], 'the step is shown and marked');
    eq(await page.$eval('#steps li', l => l.className), 'pending', 'as pending');
    eq(await opsOff(page), [true, true, true, true], 'the operations wait');
    ok(await shown(page, '#sameBtn'), '"Do the same to the other side" is offered');
    eq(await text(page, '#sameBtn'), 'Do the same to the other side', 'in those words');
    ok(await page.$eval('#checkLine', c => c.hidden), 'no check');
    await page.click('#undoBtn'); await settle(page, 30);
    eq([await text(page, '#eqBig'), (await stepsOf(page)).length, (await tiltOf(page)).attr], ['2x + 3 = 11', 0, 0], 'Undo takes the one-sided step back: level, no steps');
    ok(!(await shown(page, '#sameBtn')), 'and the offer goes');
    await op(page, 'sub', 3);
    await page.click('#sameBtn'); await settle(page, 30);
    eq(await stepsOf(page), ['Subtract 3 from both sides → 2x = 8'], 'Do the same: one step done to both sides');
    eq(await tiltOf(page), { attr: 0, deg: 0, heavier: 'none' }, 'level again');
    eq(await text(page, '#stateLine'), 'Balanced: the scale is level', 'balanced');
    eq(await text(page, '#opNote'), 'Did the same to the right side: Subtract 3 from both sides.', 'the note says what was done');
    eq(await opsOff(page), [false, false, false, false], 'the operations are back');
    await pickSide(page, 'r');
    eq(await text(page, '#opsHead'), 'Do it to the right side only', 'the right side');
    await op(page, 'div', 2);
    ok(await page.$eval('#checkLine', c => c.hidden), 'dividing the right only: no check');
    await page.click('#sameBtn'); await settle(page, 30);
    eq(await text(page, '#checkLine'), 'Check: 2(4) + 3 = 11 ✓', 'finished on the left: x = 4 and its check');
    await page.click('#resetBtn'); await settle(page, 30);
    await pickSide(page, 'l');
    await op(page, 'add', 3);
    const t2 = await tiltOf(page);
    ok(t2.attr <= -4 && t2.heavier === 'left', `add 3 to the left only: the left pan lower (${JSON.stringify(t2)})`);
    ok(await panY(page, 'left') > await panY(page, 'right') + 20, 'the left pan hangs lower');
    eq(await text(page, '#stateLine'), 'Unbalanced: the left is now heavier', '"Unbalanced: the left is now heavier"');
    await page.click('#undoBtn'); await settle(page, 30);
    await op(page, 'add', 500);
    eq((await tiltOf(page)).attr, -12, 'a big difference is held at 12°');
    await page.click('#undoBtn'); await settle(page, 30);
    await op(page, 'add', '1/2');
    eq((await tiltOf(page)).attr, -4, 'a difference of 1/2 is drawn at 4°, so it can be seen');
    await page.click('#undoBtn'); await settle(page, 30);

    // reached x = 8 on one side only: never "solved"
    await loadEq(page, '2x = 8');
    await op(page, 'div', 2);
    // the left is now x, worth 4, against 8
    eq([await text(page, '#eqBig'), await text(page, '#stateLine')], ['x = 8', 'Unbalanced: the right is now heavier'], 'x = 8 on one side only reads unbalanced');
    ok(await page.$eval('#checkLine', c => c.hidden), 'and is not checked as solved');
    ok(!/Solved/.test(await text(page, '#live')), 'nor read out as solved');

    // level, and said why: an x term when x = 0; a side worth 0; adding 0
    await loadEq(page, '3x + 2 = x + 2');
    await setBox(page, 'xToggle', true);
    await op(page, 'add', 2);
    eq((await tiltOf(page)).attr, 0, 'adding 2x to one side when x = 0: level');
    eq(await text(page, '#stateLine'), 'Changed on the left side only', 'the state says one side was changed');
    eq(await page.$eval('#leanLine', e => e.dataset.why), 'x-zero', 'it knows why (an x term when x = 0)');
    ok(/happens to stay level because of the numbers in this equation/.test(await text(page, '#leanLine')), `and says so without giving x away (${await text(page, '#leanLine')})`);
    ok(!/\b0\b|nothing/.test(await text(page, '#leanLine')), 'no 0 and no "weighs nothing" in it');
    eq(await opsOff(page), [true, true, true, true], 'the operations still wait');
    await page.click('#sameBtn'); await settle(page, 30);
    eq(await stepsOf(page), ['Add 2x to both sides → 5x + 2 = 3x + 2'], 'and finishing it is one step');
    await setBox(page, 'xToggle', false);
    await loadEq(page, '2x + 6 = 0');
    await pickSide(page, 'r');
    await op(page, 'mul', 5);
    eq(await page.$eval('#leanLine', e => e.dataset.why), 'side-zero', 'multiplying a side worth 0: level, and it knows why');
    ok(/happens to stay level/.test(await text(page, '#leanLine')), `said without the answer: ${await text(page, '#leanLine')}`);
    await page.click('#undoBtn'); await settle(page, 30);
    await op(page, 'add', 0);
    ok(/adding 0 changes nothing\. Do the same to the other side, or Undo\.$/.test(await text(page, '#leanLine')), `adding 0: ${await text(page, '#leanLine')}`);
    await page.click('#undoBtn'); await settle(page, 30);
    await setBox(page, 'oneSide', false);
    eq(await text(page, '#opsHead'), 'Do it to both sides', 'turning it off: both sides again');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- with motion: the beam turns, and ends where it says ----
  {
    const page = await open({ motion: true });
    eq(await page.$eval('#beam', b => getComputedStyle(b).transitionDuration), '0.45s', 'with motion the beam turns over 0.45 s');
    await setBox(page, 'oneSide', true);
    await op(page, 'sub', 3);
    await settle(page, 700);
    const t = await tiltOf(page);
    ok(t.attr > 0 && Math.abs(t.deg - t.attr) < 0.05, `and comes to rest at its stated angle (${JSON.stringify(t)})`);
    await page.context().close();
    const still = await open();
    eq(await still.$eval('#beam', b => getComputedStyle(b).transitionDuration), '0s', 'under reduced motion it does not turn');
    await still.context().close();
  }

  // ---- no solution, every number ----
  {
    const page = await open();
    await loadEq(page, '2x + 1 = 2x + 3');
    ok(/^Loaded/.test(await text(page, '#loadNote')), '2x + 1 = 2x + 3 loads');
    eq(await text(page, '#stateLine'), 'Drawn level, but no number for x makes the two sides equal', 'and says no number makes the sides equal');
    eq((await tiltOf(page)).attr, 0, 'drawn level');
    ok(/drawn level/.test(await text(page, '#scaleLabel')), 'and described as drawn level, not level');
    ok(await page.$eval('#oneSide', c => c.disabled), 'no one-sided demonstration');
    await setBox(page, 'xToggle', true); await op(page, 'sub', 2);
    eq(await text(page, '#eqBig'), '1 = 3', 'subtract 2x: 1 = 3');
    eq(await text(page, '#checkLine'), 'No solution: 1 = 3 is never true, whatever x is.', '"No solution: 1 = 3 is never true"');
    await loadEq(page, '2x + 3 = 2x + 3');
    await op(page, 'sub', 2);
    eq(await text(page, '#checkLine'), 'Every number is a solution: 3 = 3 is true whatever x is.', 'every number: "3 = 3 is true whatever x is"');
    await loadEq(page, '2x + 3 = 11');
    ok(!(await page.$eval('#oneSide', c => c.disabled)), 'a single answer brings the demonstration back');
    await page.context().close();
  }

  // ---- print the steps ----
  {
    const page = await open();
    ok(!(await page.$eval('#printArea', a => a.getClientRects().length > 0 && a.getBoundingClientRect().height > 0)), '#printArea is hidden on screen');
    eq(await page.$eval('#printArea', a => a.parentElement.tagName + ' ' + a.className), 'BODY pk-paper', 'and is a direct child of <body>, on white paper');
    await page.click('#printBtn'); await settle(page, 50);
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print the steps prints');
    eq(await text(page, '#printArea .eb-open'), 'No steps yet.', 'with no steps it says so');
    await op(page, 'sub', 3);
    await setBox(page, 'oneSide', true);
    await op(page, 'div', 2);
    await page.click('#printBtn'); await settle(page, 50);
    eq(await page.$$eval('#printArea li', l => l.map(x => x.textContent)), ['Subtract 3 from both sides2x = 8'], 'a pending one-sided step is not printed');
    ok(/Not solved yet/.test(await text(page, '#printArea .eb-open')), 'and the sheet says it is not solved yet');
    await page.click('#sameBtn'); await settle(page, 30);
    await page.click('#printBtn'); await settle(page, 50);
    eq(await text(page, '#printArea h3'), 'Solving 2x + 3 = 11', 'the sheet is headed with the equation');
    eq(await text(page, '#printArea .eb-start'), 'Start: 2x + 3 = 11', 'the start');
    eq(await page.$$eval('#printArea li', l => l.map(x => [x.querySelector('.eb-op').textContent, x.querySelector('.eb-res').textContent])),
      [['Subtract 3 from both sides', '2x = 8'], ['Divide both sides by 2', 'x = 4']], 'each step with its operation');
    eq(await text(page, '#printArea .eb-check'), 'Check: 2(4) + 3 = 11 ✓', 'and the check');
    await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
    const out = await page.evaluate(() => {
      const area = document.getElementById('printArea').getBoundingClientRect();
      const bad = [];
      document.querySelectorAll('#printArea h3, #printArea p, #printArea li').forEach(e => {
        const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect();
        if (t.left < area.left - 0.5 || t.right > area.right + 0.5) bad.push(e.textContent);
      });
      return { bad, w: area.width, shown: document.querySelector('.explore').getClientRects().length };
    });
    eq(out.bad, [], `on paper every printed line stays inside the sheet (${Math.round(out.w)} px wide)`);
    eq(out.shown, 0, 'and the controls are not printed');
    await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' });
    await loadEq(page, '2x + 1 = 2x + 3');
    await page.click('#printBtn'); await settle(page, 50);
    eq(await text(page, '#printArea .eb-check'), 'No number for x makes the two sides equal.', 'a no-solution sheet before x cancels says there is no answer');
    await setBox(page, 'xToggle', true); await op(page, 'sub', 2);
    await page.click('#printBtn'); await settle(page, 50);
    eq(await text(page, '#printArea .eb-check'), 'No solution: 1 = 3 is never true, whatever x is.', 'a no-solution sheet ends with its sentence');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- snapshot ----
  {
    const page = await open();
    await page.evaluate(() => {
      const real = window.ChartSvg.toPngBlob;
      window.ChartSvg.toPngBlob = function (svg, w, h, a, b) { window.__snap = { svg, w, h }; return real.apply(this, arguments); };
    });
    await setBox(page, 'oneSide', true);
    await op(page, 'sub', 3);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#snapshotBtn')]);
    eq(dl.suggestedFilename(), 'equation-balance-2x-equals-11.png', 'the picture is named for the equation');
    const file = await dl.path();
    const buf = fs.readFileSync(file);
    eq(buf.subarray(1, 4).toString(), 'PNG', 'it is a PNG');
    eq([buf.readUInt32BE(16), buf.readUInt32BE(20)], [2200, 1320], 'of 2200 × 1320 (the 1100 × 660 picture, twice)');
    const snap = await page.evaluate(() => window.__snap);
    const tilt = (await tiltOf(page)).attr;
    ok(snap.svg.includes(`transform="rotate(${tilt} 550 84)"`), `the picture's beam is turned by an SVG transform (${tilt}°)`);
    ok(!/style="[^"]*transform/.test(snap.svg), 'with no CSS transform left in it');
    ok(snap.svg.includes('>2x = 11</text>') && snap.svg.includes('Unbalanced: the right is now heavier'), 'the equation and the state are under it');
    ok(/Saved equation-balance-2x-equals-11\.png/.test(await text(page, '#snapNote')), 'and the note says it was saved');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- layout: the states this part adds, three screens ----
  {
    const probe = await open();
    const gens = await probe.evaluate(() => Array.from({ length: 8 }, (_, i) => { const g = EqBalance.makeEquation('both-sides', EqBalance.makeRng(31 + i * 104729)); return { eq: g.eq, x: g.x, text: EqBalance.describe(g.eq).replace(/−/g, '-') }; }));
    await probe.context().close();
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const page = await open({ width: w, height: h });
      const min = w === 1280 ? 24 : 0;
      let problems = [], states = 0;
      const m = async () => { problems = problems.concat(await page.evaluate(measure, min)); states++; };
      await loadEq(page, '5x - 4 = 3x + 8'); await m();
      await setBox(page, 'xToggle', true); await m();
      await setBox(page, 'xToggle', false);
      for (const g of gens) {
        await loadEq(page, g.text); await m();
        for (const [o, n] of plan(null, g)) { await doOp(page, o, n); await m(); }
      }
      await setBox(page, 'xToggle', false);
      await setBox(page, 'oneSide', true); await m();
      for (const [t, o, n, side] of [['2x + 3 = 11', 'sub', 3, 'l'], ['2x + 3 = 11', 'add', 500, 'l'], ['2x + 3 = 11', 'add', 500, 'r'], ['12x + 30 = 54', 'add', 12, 'r'], ['2x + 6 = 0', 'mul', 5, 'r'], ['-6x - 12 = 42', 'sub', '999/7', 'l']]) {
        await loadEq(page, t); await pickSide(page, side); await op(page, o, n); await m();
      }
      await loadEq(page, '3x + 2 = x + 2'); await pickSide(page, 'l'); await setBox(page, 'xToggle', true); await op(page, 'add', 2); await m();
      await page.click('#undoBtn'); await setBox(page, 'oneSide', false);
      await loadEq(page, '2x + 1 = 2x + 3'); await m(); await op(page, 'sub', 2); await m();
      await setBox(page, 'xToggle', false);
      eq(problems.slice(0, 8), [], `at ${w}×${h}, ${states} states: labels in their shapes, items in their pans, every text inside its box and card, no panel overlaps${min ? ', 24 px and up' : ''}`);
      eq(page.__errs, [], `no page errors at ${w}×${h}`);
      await page.context().close();
    }
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740 });
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    let worst = await over();
    await loadEq(page, '5x - 4 = 3x + 8'); worst = Math.max(worst, await over());
    await setBox(page, 'xToggle', true); worst = Math.max(worst, await over());
    await setBox(page, 'xToggle', false);
    await setBox(page, 'oneSide', true); await op(page, 'sub', 4); worst = Math.max(worst, await over());
    await loadEq(page, '3x + 2 = x + 2'); await setBox(page, 'xToggle', true); await op(page, 'add', 2); worst = Math.max(worst, await over());
    ok(worst <= 0, `at 360 px nothing scrolls sideways, one-sided pending included (${worst} px over)`);
    const inside = await page.evaluate(() => {
      const card = document.querySelector('.stage-card').getBoundingClientRect(), bad = [];
      ['#stateLine', '#leanLine', '#sameBtn'].forEach(s => { const e = document.querySelector(s); const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); if (t.left < card.left - 1 || t.right > card.right + 1) bad.push(s); });
      return bad;
    });
    eq(inside, [], 'and the state, the explanation and the offer stay inside the card');
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const state of ['pending', 'no solution']) {
      const page = await open({ dark });
      if (state === 'pending') { await setBox(page, 'oneSide', true); await op(page, 'sub', 3); }
      else { await loadEq(page, '2x + 1 = 2x + 3'); }
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${state}, ${dark ? 'dark' : 'light'})`);
      eq(page.__errs, [], `no page errors (${state}, ${dark ? 'dark' : 'light'})`);
      eq(page.__blocked, [], `no offsite requests (${state}, ${dark ? 'dark' : 'light'})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
