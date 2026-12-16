// smoke-equation-balance-wm13.mjs — 137 Equation Balance's inequalities and distributive kind (wishlist WM13,
// AI-393), in Chromium.
//
//   node Tools/equation-balance/test/smoke-equation-balance-wm13.mjs   (npm run test:equation-balance-wm13)
//
// Pins: −2x + 5 > 11 is drawn tipped toward the heavier side (x weighs −4, a number that makes it true), stays
// tipped after "Subtract 5", and "Divide by −2" gives x < −3 with the step marked "(> flips to <)", the rule card
// ("Multiplying or dividing by a negative number flips the inequality." and "(> became <)"), the live region
// saying so, the beam now heavier on the right, a number line with an open circle at −3 and a ray to the left,
// and "Check x = −4: −2(−4) + 5 > 11: 13 > 11 ✓"; Undo hides the card and the line. 3x − 4 ≤ 2x + 1 ends at
// x ≤ 5 with a filled circle and no rule card; 3x ≥ 4 ends at x ≥ 4/3 with "4/3" over the circle and the ray to
// the right. "Do it to one side only" is off for an inequality. 2(x + 3) = 14 shows Distribute; Subtract is
// refused with "Distribute first"; Distribute enters "Distribute: 2(x + 3) becomes 2x + 6 → 2x + 6 = 14" with
// the scale level, and the solution ends at x = 4, "Check: 2(4 + 3) = 14 ✓"; (1/2)(4x − 6) = 5 ends at x = 4;
// a second pair of brackets on one side is refused. Twelve generated inequalities and twelve distributive
// equations open by number and solve with the page's buttons (a flip exactly when the divisor is negative).
// The kind is stored and kept on reload. The printed steps carry the flip note and the solution set.
// Layout (the text-inside-container rule): at 1280×720, 1920×1080 and 1024×768, in every state above, the
// equation, state, lean line, rule card, steps and check stay inside the stage card, the number line's labels
// inside the picture without overlapping, and the panel's controls do not overlap; at 1280×720 all of it,
// the number line's labels and the Distribute button are 24 px or more. At 360 px nothing scrolls sideways.
// axe finds nothing serious in light and dark with the rule card and number line showing, and with Distribute.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fontconfig.
//
// Port 10160. Exits 1 on any failure.
/* global EqBalance -- the page's global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10160;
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([dark]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    window.print = () => {};
  }, [!!opts.dark]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent);
const shown = (page, sel) => page.$eval(sel, e => !e.hidden && !e.closest('[hidden]') && e.getClientRects().length > 0);
const stepsOf = page => page.$$eval('#steps li', l => l.map(x => x.textContent));
const beam = page => page.$eval('#beam', b => ({ tilt: Number(b.getAttribute('data-tilt')), heavier: b.getAttribute('data-heavier') }));
async function loadEq(page, t) { await page.fill('#eqInput', t); await page.click('#loadBtn'); await settle(page, 30); }
async function op(page, name, n) { await page.fill('#amountInput', String(n)); await page.click(`#opsRow [data-op="${name}"]`); await settle(page, 30); }
async function setBox(page, id, on) { if (on) await page.check('#' + id); else await page.uncheck('#' + id); await settle(page, 20); }
async function distribute(page) { await page.click('#distBtn'); await settle(page, 30); }

/* The text-inside-container rule for the states this suite adds. Returns the problems found. */
function measure(minPx) {
  const bad = [];
  const R = e => e.getBoundingClientRect();
  const inside = (a, b, tol = 0.75) => a.left >= b.left - tol && a.right <= b.right + tol && a.top >= b.top - tol && a.bottom <= b.bottom + tol;
  const across = (a, b, tol = 1.5) => a.left >= b.left - tol && a.right <= b.right + tol;
  const textRect = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const where = document.getElementById('eqBig').textContent + ' [' + document.getElementById('stateLine').textContent + ']';
  const card = R(document.querySelector('.stage-card'));
  const stage = ['#eqBig', '#stateLine', '#leanLine', '#ruleCard', '#stepsHead', '#startLine', '#checkLine', '#steps li'].flatMap(s => [...document.querySelectorAll(s)])
    .filter(e => e.getClientRects().length && e.textContent && !e.closest('[hidden]'));
  stage.forEach(e => {
    if (!inside(textRect(e), card)) bad.push(`${where}: "${e.textContent}" leaves the stage card`);
    if (!across(textRect(e), R(e))) bad.push(`${where}: "${e.textContent}" overflows its own box`);
    if (e.scrollWidth > e.clientWidth + 1) bad.push(`${where}: "${e.textContent}" scrolls sideways`);
    if (minPx && parseFloat(getComputedStyle(e).fontSize) < minPx) bad.push(`${where}: "${e.textContent.slice(0, 40)}" is ${getComputedStyle(e).fontSize}`);
  });
  // the rule card's pieces inside the card
  const rc = document.getElementById('ruleCard');
  if (!rc.hidden) {
    [...rc.children].forEach(c => { if (!inside(textRect(c), R(rc))) bad.push(`${where}: rule card piece "${c.textContent}" leaves the card`); });
    if (!inside(R(rc), card)) bad.push(`${where}: the rule card leaves the stage card`);
  }
  // the number line: inside the card, every label inside the picture, no two labels overlapping, 24 px
  const nl = document.getElementById('numLine');
  if (!document.getElementById('numLineBox').hidden) {
    const nr = R(nl), sc = nl.getScreenCTM().a;
    if (!inside(nr, card)) bad.push(`${where}: the number line leaves the stage card`);
    const labels = [...nl.querySelectorAll('text')];
    labels.forEach((t, i) => {
      const tr = R(t);
      if (!inside(tr, nr)) bad.push(`${where}: number line label "${t.textContent}" leaves the picture`);
      if (minPx && parseFloat(t.getAttribute('font-size')) * sc < minPx) bad.push(`${where}: number line label "${t.textContent}" is ${(parseFloat(t.getAttribute('font-size')) * sc).toFixed(1)} px`);
      for (let j = i + 1; j < labels.length; j++) {
        const jr = R(labels[j]);
        if (Math.min(tr.right, jr.right) - Math.max(tr.left, jr.left) > 0.5 && Math.min(tr.bottom, jr.bottom) - Math.max(tr.top, jr.top) > 0.5) bad.push(`${where}: number line labels "${t.textContent}" and "${labels[j].textContent}" overlap`);
      }
    });
    [...nl.querySelectorAll('.dot, .ray, .ray-head')].forEach(s => { if (!inside(R(s), nr, 2)) bad.push(`${where}: number line ${s.getAttribute('class')} leaves the picture`); });
  }
  // the panel: no two controls overlapping, everything inside it, 24 px
  const panel = R(document.querySelector('.panel'));
  const parts = [...document.querySelectorAll('.panel h2, .panel label, .panel .hint, .panel .note, .panel button, .panel input, .panel select')]
    .filter(e => e.getClientRects().length && !e.closest('[hidden]'));
  parts.forEach(e => {
    if (!inside(R(e), panel)) bad.push(`${where}: panel ${e.tagName} "${e.textContent || e.id}" leaves the panel`);
    if (e.textContent.trim() && !/^(INPUT|SELECT)$/.test(e.tagName) && !across(textRect(e), R(e))) bad.push(`${where}: panel text "${e.textContent.trim()}" overflows its ${e.tagName}`);
    if (minPx && e.type !== 'checkbox' && e.type !== 'radio' && parseFloat(getComputedStyle(e).fontSize) < minPx) bad.push(`${where}: panel ${e.tagName} "${(e.textContent || e.id).trim().slice(0, 30)}" is ${getComputedStyle(e).fontSize}`);
  });
  const boxes = parts.filter(e => !e.querySelector('input') && !(e.tagName === 'INPUT' && e.closest('label')));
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

/* The states the layout pass visits: each a function that drives a fresh load. */
const STATES = [
  ['inequality at the start', async p => { await loadEq(p, '-2x + 5 > 11'); }],
  ['flipped and solved', async p => { await loadEq(p, '-2x + 5 > 11'); await op(p, 'sub', 5); await op(p, 'div', -2); }],
  ['x ≥ 4/3', async p => { await loadEq(p, '3x >= 4'); await op(p, 'div', 3); }],
  ['x ≥ −10/3 after a flip', async p => { await loadEq(p, '-3x <= 10'); await op(p, 'div', -3); }],
  ['x ≤ 5 from both sides', async p => { await loadEq(p, '3x - 4 <= 2x + 1'); await setBox(p, 'xToggle', true); await op(p, 'sub', 2); await setBox(p, 'xToggle', false); await op(p, 'add', 4); }],
  ['a group and an inequality', async p => { await loadEq(p, '-2(x - 1) > 8'); }],
  ['distribute at the start', async p => { await loadEq(p, '(1/2)(4x - 6) = 5'); }],
  ['distributed and solved', async p => { await loadEq(p, '(1/2)(4x - 6) = 5'); await distribute(p); await op(p, 'add', 3); await op(p, 'div', 2); }],
  ['brackets on both sides', async p => { await loadEq(p, '2(x + 1) = 3(x - 1)'); await distribute(p); }],
  ['distribute refused', async p => { await loadEq(p, '2(x + 3) = 14'); await op(p, 'sub', 6); }],
];

try {
  console.log('137 Equation Balance, WM13: inequalities, the rule card, the number line, the distributive kind');

  // ---- the spec's inequality: −2x + 5 > 11 ----
  {
    const page = await open();
    await loadEq(page, '-2x + 5 > 11');
    eq(await text(page, '#eqBig'), `${M}2x + 5 > 11`, '−2x + 5 > 11 is loaded');
    eq(await text(page, '#stateLine'), 'Inequality: the scale stays tipped', 'the state says it stays tipped');
    eq(await text(page, '#leanLine'), `With x = ${M}4, a number that makes it true, the left side is heavier.`, 'the lean line names the test value and the heavier side');
    const b0 = await beam(page);
    ok(b0.tilt !== 0 && b0.heavier === 'left', `the beam is tipped toward the left (${JSON.stringify(b0)})`);
    ok(await page.$eval('#oneSide', e => e.disabled), '"Do it to one side only" is off for an inequality');
    ok(!(await shown(page, '#ruleCard')) && !(await shown(page, '#numLineBox')), 'no rule card and no number line yet');
    await op(page, 'sub', 5);
    eq(await stepsOf(page), [`Subtract 5 from both sides → ${M}2x > 6`], '"Subtract 5 from both sides → −2x > 6"');
    eq((await beam(page)).heavier, 'left', 'still tipped to the left');
    ok(!(await shown(page, '#ruleCard')), 'no rule card for a subtraction');
    await op(page, 'div', -2);
    eq(await stepsOf(page), [`Subtract 5 from both sides → ${M}2x > 6`, `Divide both sides by ${M}2 → x < ${M}3 (> flips to <)`], 'divide by −2: x < −3, marked "(> flips to <)"');
    eq(await text(page, '#eqBig'), `x < ${M}3`, 'the big equation reads x < −3');
    ok(await shown(page, '#ruleCard'), 'the rule card appears on the flip');
    eq(await text(page, '#ruleText'), 'Multiplying or dividing by a negative number flips the inequality.', 'with the rule');
    eq(await text(page, '#ruleFlip'), '(> became <)', 'and what it did');
    ok(/sign flips: > becomes </.test(await text(page, '#opNote')), 'the note says the sign flips');
    ok(/flips the inequality: > became </.test(await text(page, '#live')), 'and the live region says so');
    eq(await text(page, '#stateLine'), `Solved: x < ${M}3`, '"Solved: x < −3"');
    eq((await beam(page)).heavier, 'right', 'and the beam now leans to the right: the flip is what the scale does');
    ok(await shown(page, '#numLineBox'), 'the number line is drawn under the scale');
    const nl = await page.$eval('#numLine', n => {
      const dot = n.querySelector('.dot'), ray = n.querySelector('.ray');
      return { rel: n.getAttribute('data-rel'), at: n.getAttribute('data-at'), open: dot.classList.contains('open'), cx: Number(dot.getAttribute('cx')),
        left: Number(ray.getAttribute('x2')) < Number(ray.getAttribute('x1')), label: n.querySelector('title').textContent,
        ticks: [...n.querySelectorAll('.tick-label')].map(t => t.textContent) };
    });
    eq([nl.rel, nl.at, nl.open, nl.left], ['<', `${M}3`, true, true], 'an open circle at −3 and the ray to the left');
    eq(nl.ticks.length, 13, 'thirteen ticks');
    ok(nl.ticks.includes(`${M}3`) && nl.ticks[6] === `${M}3`, 'centred on −3');
    eq(nl.label, `A number line for x < ${M}3: an open circle at ${M}3 and a ray to the left, every number less than ${M}3.`, 'its title says it in words');
    eq(await text(page, '#checkLine'), `Check x = ${M}4: ${M}2(${M}4) + 5 > 11: 13 > 11 ✓`, 'the check tests −4, from the ray');
    // print: the flip note and the solution set
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const sheet = await text(page, '#printArea');
    ok(sheet.includes('Multiplying or dividing by a negative number flips the inequality: > became <.'), 'the printed steps carry the flip note');
    ok(sheet.includes(`Solution: x < ${M}3, every number less than ${M}3.`) && sheet.includes(`Check x = ${M}4:`), 'and the solution set and its check');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.click('#undoBtn'); await settle(page, 30);
    ok(!(await shown(page, '#ruleCard')) && !(await shown(page, '#numLineBox')), 'Undo takes the rule card and the number line away');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- ≤ from x on both sides, ≥ with a fraction ----
  {
    const page = await open();
    await loadEq(page, '3x - 4 <= 2x + 1');
    eq(await text(page, '#eqBig'), `3x ${M} 4 ≤ 2x + 1`, '<= is read as ≤');
    await setBox(page, 'xToggle', true); await op(page, 'sub', 2); await setBox(page, 'xToggle', false); await op(page, 'add', 4);
    eq(await text(page, '#eqBig'), 'x ≤ 5', '3x − 4 ≤ 2x + 1 → x ≤ 5');
    ok(!(await shown(page, '#ruleCard')), 'no flip, no rule card');
    eq(await page.$eval('#numLine .dot', d => d.classList.contains('closed')), true, 'a filled circle for ≤');
    eq(await text(page, '#checkLine'), 'Check x = 4: 3(4) − 4 ≤ 2(4) + 1: 8 ≤ 9 ✓', 'checked at 4');
    await loadEq(page, '3x >= 4'); await op(page, 'div', 3);
    eq(await text(page, '#eqBig'), 'x ≥ 4/3', '3x ≥ 4 → x ≥ 4/3');
    const f = await page.$eval('#numLine', n => ({ at: n.querySelector('.at') && n.querySelector('.at').textContent, right: Number(n.querySelector('.ray').getAttribute('x2')) > Number(n.querySelector('.ray').getAttribute('x1')) }));
    eq(f, { at: '4/3', right: true }, '"4/3" over the circle and the ray to the right');
    eq(await text(page, '#checkLine'), 'Check x = 2: 3(2) ≥ 4: 6 ≥ 4 ✓', 'checked at 2');
    await loadEq(page, '2x + 1 < 2x + 3');
    eq(await text(page, '#stateLine'), 'Drawn level: every number for x makes this true', 'an inequality true for every x is said in words');
    eq((await beam(page)).tilt, 0, 'and drawn level');
    await loadEq(page, '2 < x < 5');
    ok(/compound inequality/.test(await text(page, '#loadNote')), 'a compound inequality is refused');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the distributive kind ----
  {
    const page = await open();
    ok(!(await shown(page, '#distRow')), 'no Distribute button for 2x + 3 = 11');
    await loadEq(page, '2(x + 3) = 14');
    eq(await text(page, '#eqBig'), '2(x + 3) = 14', '2(x + 3) = 14 is loaded');
    ok(await shown(page, '#distRow'), 'the Distribute button shows');
    eq(await text(page, '#leanLine'), 'Press Distribute to multiply out the brackets first.', 'and the lean line says to press it');
    eq((await beam(page)).tilt, 0, 'the scale is level');
    eq(await page.$$eval('.pan[data-side="left"] .item', i => i.map(x => x.textContent).join(' ')), 'x x 1 1 1 1 1 1', 'the left pan holds what the brackets hold: two x and six 1s');
    await op(page, 'sub', 6);
    eq(await text(page, '#opNote'), 'Distribute first: multiply out the brackets, then do this step.', 'Subtract is refused: Distribute first');
    eq(await stepsOf(page), [], 'and nothing is entered');
    await distribute(page);
    eq(await stepsOf(page), ['Distribute: 2(x + 3) becomes 2x + 6 → 2x + 6 = 14'], '"Distribute: 2(x + 3) becomes 2x + 6 → 2x + 6 = 14"');
    ok(!(await shown(page, '#distRow')), 'the button goes');
    eq((await beam(page)).tilt, 0, 'the scale did not move');
    await op(page, 'sub', 6); await op(page, 'div', 2);
    eq(await text(page, '#eqBig'), 'x = 4', '→ 2x = 8 → x = 4');
    eq(await text(page, '#checkLine'), 'Check: 2(4 + 3) = 14 ✓', 'Check: 2(4 + 3) = 14 ✓');
    await page.click('#undoBtn'); await page.click('#undoBtn'); await page.click('#undoBtn'); await settle(page, 30);
    ok(await shown(page, '#distRow'), 'undoing the Distribute step brings the button back');
    await loadEq(page, '(1/2)(4x - 6) = 5');
    eq(await text(page, '#eqBig'), `(1/2)(4x ${M} 6) = 5`, '(1/2)(4x − 6) = 5');
    await distribute(page); await op(page, 'add', 3); await op(page, 'div', 2);
    eq(await stepsOf(page), [`Distribute: (1/2)(4x ${M} 6) becomes 2x ${M} 3 → 2x ${M} 3 = 5`, 'Add 3 to both sides → 2x = 8', 'Divide both sides by 2 → x = 4'], 'distribute → 2x − 3 = 5 → 2x = 8 → x = 4');
    eq(await text(page, '#checkLine'), `Check: (1/2)(4(4) ${M} 6) = 5 ✓`, 'and its check');
    await loadEq(page, '2(x + 3) + 3(x + 1) = 14');
    ok(/One pair of brackets per side/.test(await text(page, '#loadNote')), 'a second pair of brackets on one side is refused');
    await loadEq(page, '-2(x - 1) > 8');
    ok(await shown(page, '#distRow'), 'an inequality with brackets offers Distribute');
    await distribute(page); await op(page, 'sub', 2); await op(page, 'div', -2);
    eq(await text(page, '#eqBig'), `x < ${M}3`, 'and solves to x < −3 with a flip');
    ok(await shown(page, '#ruleCard') && await shown(page, '#numLineBox'), 'with the rule card and the number line');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- generated: twelve of each kind, by number, solved with the buttons ----
  {
    const page = await open();
    await page.selectOption('#kindSel', 'inequality');
    const seeds = Array.from({ length: 12 }, (_, i) => 3 + i * 7919);
    let bad = [], flips = 0;
    for (const s of seeds) {
      const g = await page.evaluate(s => { const g = EqBalance.makeEquation('inequality', EqBalance.makeRng(s)); return { a: g.eq.l.a.n, b: g.eq.l.b.n, x: g.x, rel: g.rel }; }, s);
      await page.fill('#seedInput', String(s)); await page.click('#seedGoBtn'); await settle(page, 30);
      if (g.b > 0) await op(page, 'sub', g.b); else if (g.b < 0) await op(page, 'add', -g.b);
      await op(page, 'div', g.a);
      const want = `x ${g.rel} ${g.x < 0 ? M + -g.x : g.x}`;
      const got = await text(page, '#eqBig'), card = await shown(page, '#ruleCard'), line = await shown(page, '#numLineBox');
      const check = await text(page, '#checkLine');
      if (card) flips++;
      if (got !== want || card !== (g.a < 0) || !line || !/✓$/.test(check)) bad.push(`seed ${s}: ${got} (want ${want}), card ${card}, line ${line}, ${check}`);
    }
    eq(bad, [], 'twelve generated inequalities open by number and end at their answer, the rule card exactly on a negative divisor, the line drawn, the check true');
    ok(flips > 0 && flips < 12, `some flip and some do not (${flips} of 12)`);
    await page.selectOption('#kindSel', 'distribute');
    bad = [];
    for (const s of seeds) {
      const g = await page.evaluate(s => { const g = EqBalance.makeEquation('distribute', EqBalance.makeRng(s)); const f = EqBalance.flat(g.eq.l); return { a: f.a.n, b: f.b.n, x: g.x }; }, s);
      await page.fill('#seedInput', String(s)); await page.click('#seedGoBtn'); await settle(page, 30);
      await distribute(page);
      if (g.b > 0) await op(page, 'sub', g.b); else if (g.b < 0) await op(page, 'add', -g.b);
      if (g.a !== 1) await op(page, 'div', g.a);
      const got = await text(page, '#eqBig'), check = await text(page, '#checkLine');
      const want = `x = ${g.x < 0 ? M + -g.x : g.x}`;
      if (got !== want || !/✓$/.test(check) || (await beam(page)).tilt !== 0) bad.push(`seed ${s}: ${got} (want ${want}), ${check}`);
    }
    eq(bad, [], 'twelve generated distributive equations open by number, distribute and end at their x, level, checked');
    eq(await page.evaluate(() => localStorage.getItem('eqbal_settings_v1')), '{"kind":"distribute"}', 'the kind is stored');
    await page.reload(); await settle(page, 150);
    eq(await page.$eval('#kindSel', s => s.value), 'distribute', 'and kept on reload');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- layout at three screens ----
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    const min = w === 1280 ? 24 : 0;
    let problems = [];
    for (const [, drive] of STATES) { await drive(page); problems = problems.concat(await page.evaluate(measure, min)); }
    eq(problems.slice(0, 8), [], `at ${w}×${h}, ${STATES.length} states: every text inside its box and the card, the number line's labels inside it and apart, no panel overlaps${min ? ', 24 px and up' : ''}`);
    eq(page.__errs, [], `no page errors at ${w}×${h}`);
    await page.context().close();
  }

  // ---- 360 px ----
  {
    const page = await open({ width: 360, height: 740 });
    let worst = 0;
    for (const [name, drive] of STATES) {
      await drive(page);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > worst) { worst = over; console.log(`    360 px: ${name} is ${over} px over`); }
    }
    ok(worst <= 0, `at 360 px nothing scrolls sideways in any of the ${STATES.length} states (${worst} px over)`);
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    for (const [name, drive] of [STATES[1], STATES[6]]) {
      const page = await open({ dark });
      await drive(page);
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${name}, ${dark ? 'dark' : 'light'})`);
      eq(page.__blocked, [], `no offsite requests (${name}, ${dark ? 'dark' : 'light'})`);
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
