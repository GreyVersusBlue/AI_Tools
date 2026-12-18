// smoke-equation-balance.mjs — the page of 137 Equation Balance (improvement list M18 part 1), in Chromium.
//
//   node Tools/equation-balance/test/smoke-equation-balance.mjs   (npm run test:equation-balance)
//
// Pins: 2x + 3 = 11 loaded, "Subtract 3" gives the step "Subtract 3 from both sides → 2x = 8" in a real
// <ol>, "Divide by 2" gives "x = 4" and "Check: 2(4) + 3 = 11 ✓", and the beam's rotation is 0 after each
// step (its data-tilt and its computed transform); the polite live region reads each state; Undo restores
// 2x = 8 and hides the check, Start over clears the steps; 3x = 4 ends at x = 4/3, never a decimal;
// −2x + 5 = 11 ends at x = −3; the pans hold two x blocks and three unit weights against eleven, a negative
// is a balloon whose text has the minus sign, past 8 x blocks one block and a "×12" badge, past 12 weights
// one stack; refusals say why (no =, y for x, two = signs, divide by 0, no amount) and change nothing;
// a generated equation's number opens the same equation again; the page stores only eqbal_settings_v1
// (the kind, never an equation or a step) and a reload keeps the kind.
// Layout: for the spec's equations and 24 generated ones (12 one-step, 12 two-step), at every step of
// their solution, at 1280×720, 1920×1080 and 1024×768, every label in the scale sits inside its block,
// weight or balloon, no two items overlap, every item stays between its pan's strings and above its tray,
// and the equation, state line, start line, every step and the check stay inside the stage card with
// nothing scrolling sideways; at 1280×720 the projected text (the equation, the steps, the check and every
// label in the scale) is at least 24 px.
// Very long numbers (AI-231b): wide x blocks, stacks, badges and balloons from 2 to 9 digits stay inside
// their shapes and pans at the same three sizes and at 360 px; each operation button keeps room on both
// sides of its word; and an amount whose exact result is past the limit is refused, never rounded. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only
// fontconfig to hold the layout under CI's font. At 360 px nothing scrolls sideways; axe finds nothing
// serious in light and dark, at the start and solved; no page errors and no offsite requests.
//
// Port 9180. Exits 1 on any failure.
/* global EqBalance -- the page's global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9180;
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
  await page.addInitScript(([dark, settings]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (settings && localStorage.getItem('eqbal_settings_v1') === null) localStorage.setItem('eqbal_settings_v1', settings);
  }, [!!opts.dark, opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const stepsOf = page => page.$$eval('#steps li', l => l.map(x => x.textContent));
const tiltOf = page => page.$eval('#beam', b => {
  const m = getComputedStyle(b).transform;
  let deg = 0;
  if (m && m !== 'none') { const v = m.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number); deg = Math.atan2(v[1], v[0]) * 180 / Math.PI; }
  return { attr: Number(b.getAttribute('data-tilt')), deg: Math.round(deg * 1000) / 1000 };
});
async function loadEq(page, t) { await page.fill('#eqInput', t); await page.click('#loadBtn'); await settle(page, 30); }
async function op(page, name, n) { await page.fill('#amountInput', String(n)); await page.click(`#opsRow [data-op="${name}"]`); await settle(page, 30); }
const pan = (page, side) => page.$$eval(`.pan[data-side="${side}"] .item`, items => items.map(i => i.getAttribute('class').split(' ')[0] + ':' + i.querySelector('text').textContent));

/* Everything the layout rule checks, in one pass. Returns the problems found. */
function measure(minPx) {
  const bad = [];
  const R = e => e.getBoundingClientRect();
  const inside = (a, b, tol = 0.75) => a.left >= b.left - tol && a.right <= b.right + tol && a.top >= b.top - tol && a.bottom <= b.bottom + tol;
  const svg = document.getElementById('scale');
  const svgR = R(svg);
  const scale = svg.getScreenCTM().a;
  const eqText = document.getElementById('eqBig').textContent;
  document.querySelectorAll('.pan').forEach(pan => {
    const side = pan.getAttribute('data-side');
    const strings = [...pan.querySelectorAll('line.string')].filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(R);
    const tray = R(pan.querySelector('.tray'));
    const room = { left: Math.min(...strings.map(s => s.right)), right: Math.max(...strings.map(s => s.left)), top: Math.min(...strings.map(s => s.top)), bottom: tray.top };
    const items = [...pan.querySelectorAll('.item')];
    items.forEach((it, i) => {
      const ir = R(it);
      if (!inside(ir, room)) bad.push(`${eqText}: ${side} item ${i} (${it.textContent}) leaves its pan`);
      if (!inside(ir, svgR)) bad.push(`${eqText}: ${side} item ${i} leaves the picture`);
      const t = it.querySelector('text');
      const shape = it.querySelector('rect:last-of-type, circle, ellipse');
      if (!inside(R(t), R(shape))) bad.push(`${eqText}: ${side} label "${t.textContent}" overflows its ${shape.tagName}`);
      if (minPx) {
        const px = parseFloat(t.getAttribute('font-size')) * scale;
        if (px < minPx) bad.push(`${eqText}: ${side} label "${t.textContent}" is ${px.toFixed(1)} px`);
      }
      for (let j = i + 1; j < items.length; j++) {
        const jr = R(items[j]);
        const ox = Math.min(ir.right, jr.right) - Math.max(ir.left, jr.left), oy = Math.min(ir.bottom, jr.bottom) - Math.max(ir.top, jr.top);
        if (ox > 0.75 && oy > 0.75) bad.push(`${eqText}: ${side} items ${i} and ${j} overlap`);
      }
    });
  });
  const card = R(document.querySelector('.stage-card'));
  const texts = ['#eqBig', '#stateLine', '#startLine', '#checkLine', '#steps li'].flatMap(s => [...document.querySelectorAll(s)]).filter(e => !e.hidden && e.textContent);
  texts.forEach(e => {
    const range = document.createRange(); range.selectNodeContents(e);
    const tr = range.getBoundingClientRect();
    if (!inside(tr, card)) bad.push(`${eqText}: the text "${e.textContent}" leaves the stage card`);
    if (e.scrollWidth > e.clientWidth + 1) bad.push(`${eqText}: "${e.textContent}" scrolls sideways`);
    if (minPx && ['eqBig', 'checkLine'].includes(e.id) || (minPx && e.tagName === 'LI')) {
      const px = parseFloat(getComputedStyle(e).fontSize);
      if (px < minPx) bad.push(`${eqText}: "${e.textContent}" is ${px} px`);
    }
  });
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push(`${eqText}: the page scrolls sideways`);
  return bad;
}

/* Long labels of every kind, 2 to 9 digits. */
const LONG = ['(999999999/999999998)x + 999999999/999999997 = 999999999', '-(999999999/999999998)x - 999999999/999999997 = -999999999',
  'x/999999999 + 100000 = 888888888', '-x/999999999 - 100000 = -888888888'];
for (let k = 2; k <= 9; k++) {
  const n = '8'.repeat(k);
  LONG.push(`${n}x + ${n} = -${n}`, `-${n}x - ${n} = ${n}/7`, `(${n}/7)x - ${n}/7 = ${n}`, `-(${n}/7)x + ${n}/7 = -${n}/7`);
}

/* The operation buttons: the word has at least 8 px on each side and stays on one line. */
function opsRoom() {
  const bad = [];
  const panel = document.querySelector('.panel').getBoundingClientRect();
  document.querySelectorAll('#opsRow button').forEach(b => {
    const r = b.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(b);
    const t = range.getBoundingClientRect(), lines = range.getClientRects().length;
    const gap = Math.min(t.left - r.left, r.right - t.right);
    if (gap < 8 || lines !== 1) bad.push(`${b.textContent}: ${gap.toFixed(1)} px beside the word, ${lines} lines`);
    if (r.left < panel.left || r.right > panel.right) bad.push(`${b.textContent} leaves the panel`);
  });
  return bad;
}

try {
  console.log('137 Equation Balance: steps, check, undo, refusals, pans, generator, storage, layout, a11y');

  {
    const page = await open();
    eq(await page.$eval('#steps', o => o.tagName), 'OL', 'the step list is a real <ol>');
    eq(await page.$eval('#live', e => [e.getAttribute('role'), e.getAttribute('aria-live')]), ['status', 'polite'], 'the scale\'s state is read in a polite live region');
    eq(await page.$eval('#scale', s => s.getAttribute('role')), 'img', 'the scale is an image with a description');
    ok(/left pan holds 2 x blocks and 3 unit weights; the right pan holds 11 unit weights/.test(await text(page, '#scaleLabel')), 'and the description says what each pan holds');
    eq(await page.$$eval('.panel button, .panel input, .panel select', n => n.every(x => x.tabIndex >= 0)), true, 'every control is a button, an input or a select');

    // ---- the spec's walk-through ----
    await loadEq(page, '2x + 3 = 11');
    eq(await text(page, '#eqBig'), '2x + 3 = 11', '2x + 3 = 11 is loaded');
    eq(await pan(page, 'left'), ['xb:x', 'xb:x', 'wt:1', 'wt:1', 'wt:1'], 'the left pan holds two x blocks and three unit weights');
    eq((await pan(page, 'right')).length, 11, 'the right pan holds eleven unit weights');
    eq(await tiltOf(page), { attr: 0, deg: 0 }, 'the beam is level');
    await op(page, 'sub', 3);
    eq(await stepsOf(page), ['Subtract 3 from both sides → 2x = 8'], 'Subtract 3: "Subtract 3 from both sides → 2x = 8"');
    eq(await text(page, '#eqBig'), '2x = 8', 'the equation reads 2x = 8');
    eq(await tiltOf(page), { attr: 0, deg: 0 }, 'the beam is level after the first step');
    eq(await text(page, '#live'), '2x = 8. Balanced.', 'the live region reads "2x = 8. Balanced."');
    ok(await page.$eval('#checkLine', c => c.hidden), 'no check before it is solved');
    await op(page, 'div', 2);
    eq(await stepsOf(page), ['Subtract 3 from both sides → 2x = 8', 'Divide both sides by 2 → x = 4'], 'Divide by 2: "Divide both sides by 2 → x = 4"');
    eq(await text(page, '#eqBig'), 'x = 4', 'the equation reads x = 4');
    eq(await text(page, '#checkLine'), 'Check: 2(4) + 3 = 11 ✓', 'and the check: "Check: 2(4) + 3 = 11 ✓"');
    eq(await tiltOf(page), { attr: 0, deg: 0 }, 'the beam is level after the second step');
    eq(await pan(page, 'left'), ['xb:x'], 'one x block on the left');
    eq((await pan(page, 'right')).length, 4, 'against four unit weights');
    ok(/^x = 4\. Solved\. Check: 2\(4\) \+ 3 = 11/.test(await text(page, '#live')), `the live region says it is solved (${await text(page, '#live')})`);
    ok(/^Solved/.test(await text(page, '#stateLine')), 'and so does the state line');

    // ---- Undo and Start over ----
    await page.click('#undoBtn'); await settle(page, 30);
    eq([await text(page, '#eqBig'), (await stepsOf(page)).length], ['2x = 8', 1], 'Undo restores 2x = 8 and one step');
    ok(await page.$eval('#checkLine', c => c.hidden), 'and takes the check away');
    eq(await tiltOf(page), { attr: 0, deg: 0 }, 'still level');
    await page.click('#resetBtn'); await settle(page, 30);
    eq([await text(page, '#eqBig'), (await stepsOf(page)).length], ['2x + 3 = 11', 0], 'Start over goes back to 2x + 3 = 11 with no steps');
    eq(await page.$eval('#undoBtn', b => b.disabled), true, 'and Undo has nothing to undo');

    // ---- fractions and negatives ----
    await loadEq(page, '3x = 4'); await op(page, 'div', 3);
    eq(await text(page, '#eqBig'), 'x = 4/3', '3x = 4 → divide by 3 → x = 4/3');
    eq(await text(page, '#checkLine'), 'Check: 3(4/3) = 4 ✓', 'checked as 3(4/3) = 4');
    eq(await pan(page, 'right'), ['wt:4/3'], 'a fraction is one stack labelled 4/3');
    await loadEq(page, '-2x + 5 = 11');
    eq(await pan(page, 'left'), ['bal:' + M + 'x', 'bal:' + M + 'x', 'wt:1', 'wt:1', 'wt:1', 'wt:1', 'wt:1'], '−2x is two balloons whose text says −x');
    await op(page, 'sub', 5); await op(page, 'div', '-2');
    eq(await stepsOf(page), [`Subtract 5 from both sides → ${M}2x = 6`, `Divide both sides by ${M}2 → x = ${M}3`], '−2x + 5 = 11 → −2x = 6 → x = −3');
    eq(await text(page, '#checkLine'), `Check: ${M}2(${M}3) + 5 = 11 ✓`, 'checked as −2(−3) + 5 = 11');
    await loadEq(page, 'x/4 + 1 = 5'); await op(page, 'sub', 1); await op(page, 'mul', 4);
    eq(await stepsOf(page), ['Subtract 1 from both sides → x ÷ 4 = 4', 'Multiply both sides by 4 → x = 16'], 'x ÷ 4 + 1 = 5 → x ÷ 4 = 4 → x = 16');
    await loadEq(page, 'x - 7 = -2');
    eq(await pan(page, 'right'), ['bal:' + M + '1', 'bal:' + M + '1'], '−2 is two balloons whose text says −1');
    await loadEq(page, '12x + 30 = 54');
    eq(await pan(page, 'left'), ['xb:x', 'badge:×12', 'wt:30'], 'past 8, one x block and a ×12 badge; past 12, one stack');

    // ---- refusals ----
    await loadEq(page, '2x + 3 = 11');
    // x on both sides is read since M18 part 2 (AI-259): smoke-equation-balance-demo.mjs holds it
    for (const [t, re] of [['2x + 3', /= sign/], ['2y + 3 = 11', /Use x/], ['2x + 3 = = 11', /one = sign/]]) {
      await loadEq(page, t);
      ok(re.test(await text(page, '#loadNote')), `"${t}" is refused: ${await text(page, '#loadNote')}`);
      eq(await text(page, '#eqBig'), '2x + 3 = 11', `and "${t}" changes nothing`);
    }
    await op(page, 'div', 0);
    ok(/divide by 0/.test(await text(page, '#opNote')), 'dividing by 0 is refused with a reason');
    await loadEq(page, 'x + 999999998/999999997 = 1');
    await op(page, 'sub', '999999999/999999998');
    ok(/too large/.test(await text(page, '#opNote')), `an exact result past the limit is refused: ${await text(page, '#opNote')}`);
    eq([(await stepsOf(page)).length, await text(page, '#eqBig')], [0, 'x + 999999998/999999997 = 1'], 'and the constant is not rounded away to 0');
    await loadEq(page, '2x + 3 = 11');
    await page.fill('#amountInput', ''); await page.click('#opsRow [data-op="add"]'); await settle(page, 30);
    ok(/Type an amount/.test(await text(page, '#opNote')), 'an empty amount is refused');
    eq((await stepsOf(page)).length, 0, 'and neither made a step');

    // ---- the generator and its number ----
    await page.selectOption('#kindSel', 'one-step');
    await page.fill('#seedInput', '4242'); await page.click('#seedGoBtn'); await settle(page, 30);
    const first = await text(page, '#eqBig');
    const want = await page.evaluate(() => EqBalance.describe(EqBalance.makeEquation('one-step', EqBalance.makeRng(4242)).eq));
    eq(first, want, `equation number 4242 is the generator's (${first})`);
    await page.click('#newBtn'); await settle(page, 30);
    await page.fill('#seedInput', '4242'); await page.click('#seedGoBtn'); await settle(page, 30);
    eq(await text(page, '#eqBig'), first, 'the same number opens the same equation again');
    eq(await page.$eval('#eqInput', i => i.value), first, 'and puts it in the box');

    // ---- storage ----
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')), ['eqbal_settings_v1'], 'the page stores one key, eqbal_settings_v1');
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('eqbal_settings_v1'))), { kind: 'one-step' }, 'holding the kind, never an equation or a step');
    await page.reload({ waitUntil: 'load' }); await settle(page, 150);
    eq(await page.$eval('#kindSel', s => s.value), 'one-step', 'a reload keeps the kind');
    eq(await page.$$eval('#kindSel option', o => o.map(x => x.value)), ['one-step', 'two-step', 'both-sides', 'inequality', 'distribute'], 'the kinds offered are one-step, two-step, x on both sides (AI-259), then inequality and distributive (AI-393)');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- layout: every equation, every step, three screens ----
  {
    const fixed = [['2x + 3 = 11', [['sub', 3], ['div', 2]]], ['x/4 + 1 = 5', [['sub', 1], ['mul', 4]]], ['3x = 4', [['div', 3]]],
      ['-2x + 5 = 11', [['sub', 5], ['div', -2]]], ['12x + 30 = 54', [['sub', 30], ['div', 12]]], ['3x/4 - 30 = 4/3', [['add', 30], ['mul', 4], ['div', 3]]],
      ['-6x - 12 = 42', [['add', 12], ['div', -6]]], ['8x + 12 = 92', [['sub', 12], ['div', 8]]]];
    const probe = await open();
    const gen = await probe.evaluate(() => {
      const E = EqBalance, out = [];
      for (const kind of ['one-step', 'two-step']) {
        for (let s = 1; s <= 12; s++) {
          const g = E.makeEquation(kind, E.makeRng(s * 7919));
          const l = g.eq.l, ops = [];
          if (!E.isZero(l.b)) ops.push(l.b.n > 0 ? ['sub', E.fmt(l.b)] : ['add', E.fmt(E.neg(l.b)).replace('−', '-')]);
          if (!(l.a.n === 1 && l.a.d === 1)) ops.push(['div', String(l.a.n)]);
          out.push([E.describe(g.eq).replace(/−/g, '-').replace(/÷/g, '/'), ops]);
        }
      }
      return out;
    });
    await probe.context().close();
    const all = fixed.concat(gen);
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const page = await open({ width: w, height: h });
      let problems = [], states = 0;
      for (const [t, ops] of all) {
        await loadEq(page, t);
        problems = problems.concat(await page.evaluate(measure, w === 1280 ? 24 : 0)); states++;
        for (const [o, n] of ops) {
          await op(page, o, n);
          problems = problems.concat(await page.evaluate(measure, w === 1280 ? 24 : 0)); states++;
        }
        const solved = await page.$eval('#checkLine', c => !c.hidden);
        if (!solved) problems.push(`${t} did not end solved at ${w}×${h}`);
      }
      eq(problems.slice(0, 8), [], `at ${w}×${h}, every label inside its item, no overlaps, all text inside the card${w === 1280 ? ', projected text at least 24 px' : ''} (${states} states of ${all.length} equations)`);
      eq(await page.$$eval('.scale text[textLength]', n => n.length), 0, `no ordinary label is squeezed at ${w}×${h}`);
      eq(await page.evaluate(opsRoom), [], `each operation button has room beside its word at ${w}×${h}`);
      let long = [], squeezed = 0;
      for (const t of LONG) {
        await loadEq(page, t);
        const note = await text(page, '#loadNote');
        if (!/^Loaded/.test(note)) long.push(`${t} did not load: ${note}`);
        long = long.concat(await page.evaluate(measure, w === 1280 ? 24 : 0));
        squeezed += await page.$$eval('.scale text[textLength]', n => n.length);
      }
      eq(long.slice(0, 8), [], `at ${w}×${h}, ${LONG.length} long-number equations stay inside their shapes, pans and card`);
      ok(squeezed > 0, `the longest labels were squeezed to fit (${squeezed})`);
      eq(page.__errs, [], `no page errors at ${w}×${h}`);
      await page.context().close();
    }
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740 });
    await op(page, 'sub', 3);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `at 360 px nothing scrolls sideways (${over} px over)`);
    eq(await page.evaluate(opsRoom), [], 'each operation button has room beside its word at 360 px');
    let long = [];
    for (const t of LONG) { await loadEq(page, t); long = long.concat(await page.evaluate(measure, 0)); }
    eq(long.slice(0, 8), [], 'at 360 px the long-number equations stay inside, with no sideways scroll');
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const state of ['start', 'solved']) {
      const page = await open({ dark });
      if (state === 'solved') { await op(page, 'sub', 3); await op(page, 'div', 2); }
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${state}, ${dark ? 'dark' : 'light'})`);
      eq(page.__errs, [], `no page errors (${state}, ${dark ? 'dark' : 'light'})`);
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
