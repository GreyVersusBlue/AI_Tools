// smoke-sm-substances.mjs — 139 States of Matter's substance pack and two-curve compare in a real browser
// (wishlist WS14, AI-372).
//
//   node Tools/states-of-matter/test/smoke-sm-substances.mjs   (npm run test:sm-substances-smoke)
//
// What it holds. THE PACK: "Another real substance" shows a choice of ethanol, nitrogen, mercury, lead and iron; each
// one, selected, runs on its own axes (the temperature axis from its start to its end, the energy axis to the model's
// QMAX), its flat parts sit on the thermometer and the curve at exactly its melting and boiling points, the thermometer
// names both (mercury's -38.8 and lead's 327.5 included, each with a long mark of its own), the state names are its own
// ("solid ethanol"), and the note and the sources say what the numbers are. COMPARE: "Compare with..." draws the other
// substance's whole curve dashed (the model's six corners) on axes shared by both, the key names the solid and the dashed
// line, the pair nitrogen with lead or iron is refused with "Pick a substance closer in temperature." and nothing
// changes, the substance being heated is not offered to itself, changing the substance drops a comparison that no
// longer holds and says so, and a predict question clears and reuses it. SHARE: ?sim= carries the substance and the
// comparison, a junk or refused pair opens as plain water, markup in it is inert. PRINT: one page in the preview and
// in Chromium's PDF for a pack substance and for a comparison; the sheet's curves are black on white, the dashed one
// is the model's. LAYOUT: for every pack substance (and four comparisons) at its corners, heating and cooling, at
// 1280x720, 1920x1080 and 1024x768, every picture text inside the picture and no two overlapping, the handle on none,
// the side column's text inside it, the stage whole on screen; at 1280x720 the big picture text and the readouts 24 px or
// more as drawn and every other picture text 16 px or more; at 360 px nothing scrolls sideways. Axe clean with a
// comparison open, both themes; nothing stored; nothing offsite. Run it once more with FONTCONFIG_FILE pointing at a
// DejaVu-only fonts.conf (as CI renders). Exits 1 on any failure.
//
// Port 9940.
/* global StatesModel -- the page's model, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9940;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/139-states-of-matter.html';
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const PACK = ['ethanol', 'nitrogen', 'mercury', 'lead', 'iron'];
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
/* the comparisons the layout and the print run through: water with each, and two pairs of the pack */
const PAIRS = [['water', 'ethanol'], ['water', 'lead'], ['water', 'iron'], ['ethanol', 'water'], ['mercury', 'ethanol'], ['nitrogen', 'water']];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const pick = async id => { // choose a substance the way a teacher does
    if (id === 'water') await page.click('[data-sim-control="substance"] input[value="water"]');
    else { await page.click('[data-sim-control="substance"] input[value="other"]'); await page.selectOption('#otherSub', id); }
    await settle(page, 40);
  };
  const compare = async id => { await page.selectOption('#cmpSub', id); await settle(page, 40); };
  const st = () => page.evaluate(() => ({ substance: window.sm.state.substance, cmp: window.sm.state.cmp, Q: window.sm.state.Q }));
  const yOf = t => page.evaluate(t => window.sm.ty(t), t);

  /* ── the choice ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="substance"] input')].map(i => i.value)), ['water', 'other', 'mystery'], 'the substance choice: water, another real substance, mystery');
  ok(await page.evaluate(() => document.getElementById('otherField').hidden), 'the real-substance list is hidden while water is chosen');
  await page.click('[data-sim-control="substance"] input[value="other"]');
  await settle(page, 40);
  eq(await page.evaluate(() => [...document.getElementById('otherSub').options].map(o => o.value)), PACK, 'it offers ethanol, nitrogen, mercury, lead and iron');
  eq(await page.evaluate(() => [...document.getElementById('cmpSub').options].map(o => o.value)), ['', 'water', ...PACK], 'compare offers nothing, water and the five');
  await pick('water');

  /* ── each substance on its own axes ── */
  for (const id of PACK) {
    await pick(id);
    const m = await page.evaluate(id => { const s = StatesModel.substance(id), b = StatesModel.breakpoints(s); return { s, b }; }, id);
    const { s, b } = m;
    eq(await page.evaluate(() => [window.sm.state.substance, document.getElementById('svg').dataset.substance, window.sm.sub().id]), [id, id, id], `${id}: chosen`);
    eq(await readout('tempC'), await page.evaluate(T0 => StatesModel.fmt1(T0) + '\u00a0°C (' + StatesModel.fmt1(StatesModel.kelvin(T0)) + '\u00a0K)', b.T0), `${id}: starts at ${b.T0} °C`);
    eq(await readout('state'), 'Solid', `${id}: its state is named plainly`);
    /* the flat parts sit on its own melting and boiling points on the axes */
    for (const [lab, Q, T] of [['melting', (b.Q1 + b.Q2) / 2, s.Tm], ['boiling', (b.Q3 + b.Q4) / 2, s.Tb]]) {
      await page.evaluate(q => window.sm.setRun(q, q, 0, 1), Q);
      const now = await page.evaluate(() => window.sm.now());
      eq([now.T, now.phase], [T, lab], `${id}: flat at ${T} while ${lab}`);
      const hy = +await page.evaluate(() => document.getElementById('handle').getAttribute('cy'));
      ok(near(hy, await yOf(T), 0.06), `${id}: the cursor sits at ${T} on the curve's axis`);
      eq(await readout('state'), lab === 'melting' ? `Melting: ${s.solid} and ${s.liquid}` : `Boiling: ${s.liquid} and ${s.gas}`, `${id}: ${lab} names its own states`);
    }
    /* the axes follow the substance */
    const ticks = await page.evaluate(() => [...document.querySelectorAll('[data-tick="y"]')].map(t => +t.textContent.replace('−', '-')));
    ok(ticks.length >= 3 && ticks.length <= 10 && Math.min(...ticks) >= b.T0 - 1e-6 && Math.max(...ticks) <= b.Tend + 1e-6 && Math.max(...ticks) > b.Tend - (b.Tend - b.T0) / 4, `${id}: the temperature axis ticks ${JSON.stringify(ticks)} lie in ${b.T0} to ${b.Tend}`);
    const xt = await page.evaluate(() => [...document.querySelectorAll('[data-tick="x"]')].map(t => +t.textContent));
    ok(xt.length >= 2 && Math.max(...xt) <= b.QMAX && Math.max(...xt) > b.QMAX * 0.4, `${id}: the energy axis ticks ${JSON.stringify(xt)} lie in 0 to ${b.QMAX}`);
    /* the thermometer names both points and marks them */
    eq(await page.evaluate(() => [...document.querySelectorAll('[data-thermo]')].map(t => t.textContent)), [s.Tm, s.Tb].map(t => StatesModel_fmt(t).replace(/\.0$/, '')), `${id}: the thermometer names its melting and boiling points`);
    const keyMarks = await page.evaluate(() => [...document.querySelectorAll('#svg .sm-mark')].filter(l => Math.abs(+l.getAttribute('x2') - +l.getAttribute('x1')) > 10).length);
    ok(keyMarks >= 2, `${id}: the two points have long marks on the thermometer (${keyMarks})`);
    /* the notes */
    const note = await page.textContent('#subNote');
    ok(note.includes(`melts at ${StatesModel_fmt(s.Tm).replace(/\.0$/, '')}`) && note.includes(`boils at ${StatesModel_fmt(s.Tb).replace(/\.0$/, '')}`) && note.includes(`${s.Lf} J`) && note.includes(`${s.Lv} J`), `${id}: the note gives its points and latent heats: ${note.slice(0, 90)}`);
    ok(await page.evaluate(() => !document.getElementById('srcBox').hidden) && (await page.textContent('#srcText')) === s.source, `${id}: "Where the numbers come from" shows its source`);
    // the run reaches the end of its model
    await page.evaluate(() => { window.sm.setRun(0, 0, 100, 1); window.loop.step(1); });
    ok(await page.evaluate(() => window.sm.state.Q > 0), `${id}: heating adds energy`);
  }
  await pick('water');
  ok(await page.evaluate(() => document.getElementById('srcBox').hidden), 'water has no sources box (its numbers are unchanged)');
  eq(await readout('tempC'), '−20.0 °C (253.2 K)', 'back at water: ice at -20 C');

  /* ── compare ── */
  await compare('ethanol');
  eq(await st(), { substance: 'water', cmp: 'ethanol', Q: 0 }, 'water compared with ethanol');
  const cmpPts = await page.evaluate(() => document.getElementById('curveCmp').getAttribute('points'));
  const want = await page.evaluate(() => { const o = StatesModel.substance('ethanol'); return StatesModel.curve(o).map(p => (Math.round(window.sm.qx(p.Q) * 10) / 10) + ',' + (Math.round(window.sm.ty(p.T) * 10) / 10)).join(' '); });
  eq(cmpPts.split(' ').length, 6, 'the dashed curve has the whole curve\'s six corners');
  eq(cmpPts, want, 'and they are the model\'s, on the shared axes');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('curveCmp')).strokeDasharray.replace(/px/g, '')), '16, 10', 'the compared curve is dashed');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('curve')).strokeDasharray), 'none', 'the heated one is solid');
  eq(await page.evaluate(() => window.sm.ax()), { T0: -134, Tend: 120, QMAX: 3094 }, 'the shared axis: -134 to 120 degrees and 3094 J/g');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-tick="y"]')].map(t => t.textContent)), ['−100', '−50', '0', '50', '100'], 'the temperature ticks cover both curves');
  eq(await page.textContent('#cmpKey'), 'Solid: WaterDashed: Ethanol', 'the key names the solid and the dashed line');
  ok(await page.evaluate(() => !document.getElementById('cmpKey').hidden && document.querySelectorAll('#cmpKey svg line').length === 2), 'and draws a sample of each');
  ok(/The dashed line is the whole curve of 1 gram of ethanol/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture describes the dashed line');
  // the plateaus: ethanol's boiling plateau is shorter than water's on the shared axes
  const lens = await page.evaluate(() => { const w = StatesModel.breakpoints(StatesModel.water()), e = StatesModel.breakpoints(StatesModel.substance('ethanol')); return [w.Q4 - w.Q3, e.Q4 - e.Q3]; });
  ok(lens[0] > lens[1] * 2.6, `water's boiling plateau (${lens[0]} J) is 2.7 times ethanol's (${lens[1]})`);
  // the cursor is dragged on the shared axis: its x is the model's
  await page.evaluate(() => window.sm.setRun(1000, 1000, 0, 1));
  ok(near(+await page.evaluate(() => document.getElementById('handle').getAttribute('cx')), await page.evaluate(() => window.sm.qx(1000)), 0.06), 'the cursor sits at its energy on the shared axis');
  // the substance in the compare box is not offered to itself
  eq(await page.evaluate(() => [...document.getElementById('cmpSub').options].filter(o => o.disabled).map(o => o.value)), ['water'], 'water is not offered to water');
  // refusals: nitrogen with lead or iron change nothing and say why
  await compare('');
  await pick('nitrogen');
  for (const id of ['lead', 'iron']) {
    await compare(id);
    eq(await st(), { substance: 'nitrogen', cmp: '', Q: 0 }, `nitrogen with ${id}: refused, nothing changes`);
    eq([await page.textContent('#cmpSay'), await page.evaluate(() => document.getElementById('cmpSay').hidden), await page.evaluate(() => document.getElementById('cmpSub').value), await page.evaluate(() => !document.getElementById('curveCmp'))], ['Pick a substance closer in temperature.', false, '', true], `nitrogen with ${id}: the sentence shows, the choice goes back to nothing and no dashed curve is drawn`);
  }
  await compare('water');
  eq(await st(), { substance: 'nitrogen', cmp: 'water', Q: 0 }, 'nitrogen with water is allowed');
  ok(await page.evaluate(() => document.getElementById('cmpSay').hidden), 'and the sentence goes away');
  eq(await page.evaluate(() => window.sm.ax()), { T0: -230, Tend: 120, QMAX: 3094 }, 'on one axis: -230 to 120 degrees');
  // changing the substance: a comparison that still holds is kept, one that does not is dropped with its sentence
  await pick('lead');
  eq(await st(), { substance: 'lead', cmp: 'water', Q: 0 }, 'lead with water is kept (the run starts again)');
  await compare('nitrogen');
  eq((await st()).cmp, 'water', 'lead with nitrogen is refused');
  await pick('nitrogen');
  eq((await st()).cmp, 'water', 'water stays when nitrogen is chosen');
  await compare('');
  await compare('ethanol');
  await pick('ethanol');
  eq([(await st()).cmp, await page.textContent('#cmpSay')], ['', 'Pick a different substance to compare with.'], 'choosing the substance being compared drops the comparison and says so');
  await compare('iron');
  await pick('nitrogen');
  eq([(await st()).cmp, await page.textContent('#cmpSay')], ['', 'Pick a substance closer in temperature.'], 'choosing nitrogen under an iron comparison drops it and says why');
  await pick('water');
  await page.click('[data-sim-control="substance"] input[value="mystery"]');
  await settle(page, 40);
  ok(await page.evaluate(() => document.getElementById('cmpField').hidden), 'no comparison is offered for the mystery substance');
  await pick('water');

  // ── the predict questions: the fourth and fifth are the comparisons ──
  await compare('mercury');
  await page.evaluate(() => window.loop.reset());
  for (let i = 0; i < 3; i++) { await page.click('#ask'); await page.evaluate(() => window.gate.reveal()); }
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled')), 'question 4 veils the picture');
  ok(/longer boiling plateau, ethanol or water|Which has the longer boiling plateau/.test(await page.evaluate(() => window.gate.el.textContent)), 'question 4 asks which has the longer boiling plateau');
  eq([await page.evaluate(() => [window.sm.state.substance, window.sm.state.Q, window.sm.state.heater]), (await st()).cmp], [['water', 0, 100], ''], 'it starts from water at the start with no comparison');
  await page.evaluate(() => { window.gate.choose('water'); window.gate.reveal(); });
  eq([(await st()).cmp, await page.evaluate(() => document.getElementById('curveCmp') !== null)], ['ethanol', true], 'its reveal dashes ethanol on the same axes');
  const tx4 = await page.evaluate(() => window.gate.el.textContent);
  ok(/841 J/.test(tx4) && /2260 J/.test(tx4) && /2\.7 times/.test(tx4), 'and says 841 J, 2260 J and 2.7 times');
  await page.click('#ask');
  eq((await st()).cmp, '', 'question 5 starts with no comparison');
  ok(/Lead melts at 327\.5/.test(await page.evaluate(() => window.gate.el.textContent)), 'question 5 is the lead one');
  await page.evaluate(() => { window.gate.choose('less'); window.gate.reveal(); });
  eq((await st()).cmp, 'lead', 'its reveal dashes lead');
  ok(/23 J/.test(await page.evaluate(() => window.gate.el.textContent)) && /334 J/.test(await page.evaluate(() => window.gate.el.textContent)), 'and says 23 J against 334 J');
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => window.sm.setCompare('', true));

  // ── share ──
  await page.evaluate(() => window.sm.apply({ substance: 'mercury', cmp: 'ethanol', Q: 200, reached: 300, heater: 20, arrows: false }));
  const payload = await page.evaluate(() => window.simState.payload());
  eq(Object.entries(payload.values).sort(), Object.entries({ s: 'mercury', c: 'ethanol', q: 200, r: 300, h: 20, a: false }).sort(), 'the link carries the substance and the comparison');
  await page.evaluate(() => window.sm.apply({ substance: 'water', Q: 0, reached: 0, heater: 0 }));
  eq(await page.evaluate(() => window.simState.payload().values), { s: 'water', q: 0, r: 0, h: 0, a: false }, 'a link with no comparison has no c');
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.cmp, window.sm.sub().id, window.sm.cmpSub() && window.sm.cmpSub().id, window.sm.state.Q, window.sm.state.reached, window.sm.state.heater, window.loop.running, !!document.getElementById('curveCmp')]),
    ['mercury', 'ethanol', 'mercury', 'ethanol', 200, 300, 20, false, true], 'a shared pack setup and its comparison open as sent, paused');
  eq(await sp.evaluate(() => [document.getElementById('otherSub').value, document.querySelector('[data-sim-control="substance"] input:checked').value, document.getElementById('cmpSub').value]), ['mercury', 'other', 'ethanol'], 'the controls show them');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'nitrogen', c: 'iron', q: 0, r: 0, h: 0, a: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.cmp]), ['nitrogen', ''], 'a link whose pair is refused opens without the comparison');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'unobtainium', c: 'ethanol', q: 1e9, r: -1, h: 55, a: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.cmp, window.sm.state.heater]), ['water', 'ethanol', 60], 'an unknown substance is water; a clamped heater');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'water', c: 'water', q: 0, r: 0, h: 0, a: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.sm.state.cmp), '', 'a link comparing water with water opens plain');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'mystery', c: 'ethanol', m: 60, b: 140, q: 0, r: 0, h: 0, a: false, x: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.cmp]), ['mystery', ''], 'a mystery substance takes no comparison');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: '<img src=x onerror="window.__pwned=1">', c: '<b>x</b>', q: 0, h: 0 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.cmp, !!window.__pwned, document.querySelectorAll('img[src="x"], b').length]), ['water', '', false, 0], 'markup in a link is inert');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'opening links stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  // ── print ──
  const states = [['ethanol', ''], ['iron', ''], ['water', 'lead'], ['mercury', 'ethanol'], ['nitrogen', 'water']];
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 300); }
    for (const [sb, cp] of states) {
      await page.evaluate(([sb, cp]) => window.sm.apply({ substance: sb, cmp: cp, Q: 1e9, reached: 1e9, heater: 0, arrows: false }), [sb, cp]);
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status')?.textContent || ''), null, { timeout: 8000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `${theme}, ${sb}${cp ? ' with ' + cp : ''}: the print preview is one page`);
      await page.click('.pk-preview-close');
      await page.emulateMedia({ media: 'print' });
      eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, `${theme}, ${sb}${cp ? ' with ' + cp : ''}: Chromium prints one page`);
      const sh = await page.evaluate(() => {
        const a = document.getElementById('printArea'), g = a.querySelector('.sim-sheet-picture svg');
        const lines = [...g.querySelectorAll('polyline')];
        return { setup: a.querySelector('.sim-sheet-setup, .sim-sheet-meta') ? a.querySelector('.sim-sheet-setup, .sim-sheet-meta').textContent : a.textContent.slice(0, 400), polys: lines.map(l => ({ pts: l.getAttribute('points').split(' ').length, dash: l.getAttribute('stroke-dasharray'), stroke: l.getAttribute('stroke') })), label: g.getAttribute('aria-label'),
          blank: a.querySelector('.sm-blank svg').getAttribute('aria-label'), whole: a.textContent };
      });
      eq(sh.polys.length, cp ? 2 : 1, `${theme}, ${sb}${cp ? ' with ' + cp : ''}: the sheet draws ${cp ? 'two curves' : 'its curve'}`);
      ok(sh.polys.every(p => p.stroke === '#000' && p.pts === 6), `${theme}, ${sb}: black, with the model's six corners`);
      if (cp) ok(sh.polys[0].dash && !sh.polys[1].dash, `${theme}, ${sb} with ${cp}: the first is dashed and the second solid`);
      ok(sh.whole.includes(sb === 'water' ? 'Water, 1 gram' : sb[0].toUpperCase() + sb.slice(1) + ', 1 gram') && (!cp || sh.whole.includes('compared with ' + cp)), `${theme}, ${sb}: the sheet names the substance${cp ? ' and the comparison' : ''}`);
      await page.emulateMedia({ media: 'screen' });
    }
  }
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await settle(page, 300);

  // ── layout: every text inside its container, at three sizes ──
  const layout = () => page.evaluate(() => {
    const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
    const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: t.classList.contains('sm-big') || t.classList.contains('sm-kelvin') || t.classList.contains('sm-phase-text') }));
    const out = [];
    const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s); });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
    const hr = document.getElementById('handle').getBoundingClientRect();
    texts.forEach(t => { if (hit(hr, t.r)) out.push('the handle is on: ' + t.s); });
    document.querySelectorAll('#svg .sm-phase').forEach(g => {
      const b = g.querySelector('rect').getBoundingClientRect(), t = g.querySelector('text').getBoundingClientRect();
      if (!inside(t, b, -2)) out.push('state name outside its box: ' + g.textContent);
    });
    const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
    if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
    const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
    const rects = [];
    for (let n; (n = walker.nextNode());) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest('[hidden]') || el.closest('.sim-sr') || el.closest('details:not([open]) > :not(summary)')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width) { if (!inside(r, pr, 0.5)) { out.push('side text outside the column: ' + n.textContent.trim().slice(0, 30)); break; } }
    }
    /* the select boxes' own text, and the key, stay inside their boxes */
    document.querySelectorAll('#ctlPack select, #ctlPack .sm-key span').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && e.tagName === 'SELECT') out.push('a select\'s text is cut: ' + e.id); });
    const below = [...document.querySelectorAll('#outs dd')].filter(e => e.getBoundingClientRect().bottom > innerHeight + 0.5).map(e => e.parentElement.dataset.simReadout);
    return { out, sizes: texts.map(t => ({ s: t.s, px: t.px, big: t.big })), outsPx: [...document.querySelectorAll('#outs dt, #outs dd')].map(e => parseFloat(getComputedStyle(e).fontSize)), k, below, stageBottom: document.getElementById('stage').getBoundingClientRect().bottom, rects: rects.length };
  });
  const combos = PACK.map(id => [id, '']).concat(PAIRS);
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const [sb, cp] of combos) {
      const b = await page.evaluate(([sb, cp]) => { window.sm.apply({ substance: sb, cmp: cp, Q: 0, reached: 0, heater: 0, arrows: false }); const x = StatesModel.breakpoints(window.sm.sub()); return x; }, [sb, cp]);
      for (const dir of [1, -1]) {
        for (const q of [0, (b.Q1 + b.Q2) / 2, b.Q2, (b.Q3 + b.Q4) / 2, b.Q4, b.QMAX]) {
          await page.evaluate(([q, dir, qm]) => window.sm.setRun(q, qm, dir < 0 ? -50 : 50, dir), [q, dir, b.QMAX]);
          const m = await layout();
          const tag = `${w}x${h} ${sb}${cp ? '+' + cp : ''} Q ${q} ${dir > 0 ? 'heating' : 'cooling'}`;
          m.out.forEach(o => bad.push(`${tag}: ${o}`));
          if (w >= 1280) m.below.forEach(id => bad.push(`${tag}: the ${id} readout is below the window`));
          if (m.stageBottom > h + 1) bad.push(`${tag}: the stage runs off the bottom (${Math.round(m.stageBottom)})`);
          if (w === 1280) {
            m.sizes.filter(s => s.px < (s.big ? 24 : 16)).forEach(s => bad.push(`${tag}: "${s.s}" is ${s.px.toFixed(1)} px as drawn`));
            m.outsPx.filter(px => px < 24).forEach(px => bad.push(`${tag}: a side readout is ${px} px`));
          }
        }
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: ${combos.length} setups at six corners, both ways: every text inside its container, none overlapping, sizes as drawn where asked`);
  }
  // the side column's own new text at 1280x720: the labels and the key are 16 px or more as drawn
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.sm.apply({ substance: 'water', cmp: 'ethanol', Q: 0, reached: 0, heater: 0, arrows: false }));
  const small = await page.evaluate(() => [...document.querySelectorAll('#ctlPack label, #ctlPack select, #cmpKey, #cmpSay, #subNote, #srcBox summary')].filter(e => !e.closest('[hidden]')).map(e => [e.id || e.tagName, parseFloat(getComputedStyle(e).fontSize)]).filter(a => a[1] < 16));
  eq(small, [], '1280x720: the new labels, selects and key are 16 px or more');

  // ── 360 px: nothing scrolls sideways ──
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  {
    const bad = [];
    for (const [sb, cp] of combos) {
      await page.evaluate(([sb, cp]) => window.sm.apply({ substance: sb, cmp: cp, Q: 0, reached: 0, heater: 0, arrows: false }), [sb, cp]);
      const r = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (r > 0) bad.push(`${sb}${cp ? '+' + cp : ''}: ${r} px sideways`);
    }
    eq(bad, [], '360 px: no sideways scroll for any pack substance or comparison');
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settle(page, 200);

  // ── axe, both themes; nothing stored; nothing offsite ──
  await page.evaluate(() => window.sm.apply({ substance: 'ethanol', cmp: 'water', Q: 700, reached: 700, heater: 0, arrows: false }));
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a pack substance and a comparison (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await settle(page, 300);
  await page.evaluate(() => window.sm.apply({ substance: 'iron', cmp: 'water', Q: 3000, reached: 3000, heater: 0, arrows: false }));
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a pack substance and a comparison (dark)');
  await page.evaluate(() => localStorage.clear());
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\nstates-of-matter substances: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
function StatesModel_fmt(v) { const r = Math.round(v * 10) / 10; const t = (r === 0 ? 0 : r).toFixed(1); return t[0] === '-' ? '−' + t.slice(1) : t; }
