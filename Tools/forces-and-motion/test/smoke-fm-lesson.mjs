// smoke-fm-lesson.mjs — 140 Forces & Motion's presets, predict questions, share link and printed sheet in a real
// browser (S06 part 3, AI-269).
//
//   node Tools/forces-and-motion/test/smoke-fm-lesson.mjs   (npm run test:fm-lesson-smoke)
//
// What it holds: the "Start from" list is the model's six presets, and each sets the sliders, the timed release and
// the sentence the model checker holds (fm-lesson.test.mjs); "Push too small" leaves the cart at 0 m after a real run;
// "Ice" lets the push go at 3 s and "No friction: push, then coast" at 2 s, after which the speed stays 2.00 m/s; Reset
// puts the push back on and the release happens again; a setting changed by hand drops it. Predict: the three questions,
// the picture, graphs and readouts veiled until the reveal, each answer the model's, and the reveal shows it (4 kg:
// 1.00 m/s²; coasting: 2.00 m/s; 2 N: still at 0 m). Share: a link opens the setup paused, a junk one opens clamped,
// another schema is refused and said so. Print: one page in the preview and in Chromium's PDF for every preset, the
// trials table, the 6 ÷ t² formula, the blank velocity-time grid, claim, evidence and reasoning a line each, and the
// class's graphs drawn black on white even from the dark theme. Layout: at 1280x720, 1920x1080 and 1024x768, with every
// preset's sentence and every question open, the side column's text is inside the column, no two of its lines overlap,
// the toolbar's buttons do not overlap and at 1280x720 the stage is whole on screen; at 360 px nothing scrolls
// sideways. Axe clean with a question open and revealed, light and dark; nothing stored; nothing offsite. Run it once
// more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Exits 1 on any failure.
//
// Port 9350.
/* global ForcesModel -- the page's globals, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9350;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/140-forces-and-motion.html';
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const PRESET_IDS = ['smooth', 'heavier', 'small', 'ice', 'coast', 'carpet'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const fm = () => page.evaluate(() => ({ p: window.fm.params(), x: window.fm.state.x, v: window.fm.state.v, t: window.loop.time, rel: window.fm.releaseAt(), running: window.loop.running }));
  const steps = n => page.evaluate(n => { window.loop.step(n); window.fm.refresh(); }, n);

  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');

  /* ── the presets ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value)), [''].concat(PRESET_IDS), 'Start from lists the six presets');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(1).map(o => o.textContent)),
    await page.evaluate(() => ForcesModel.PRESETS.map(p => p.label)), 'with the model\'s names');
  for (const id of PRESET_IDS) {
    await steps(100);
    await preset(id);
    const want = await page.evaluate(id => ForcesModel.presetById(id), id);
    const got = await fm();
    eq([got.p.m, got.p.F, got.p.mu, got.p.pushing, got.rel, got.x, got.v, got.t, got.running], [want.m, want.F, want.mu, true, want.release, 0, 0, 0, false], id + ': the sliders, the release, the cart back at 0 m, paused');
    eq(await page.evaluate(() => window.panel.values()), { mass: want.m, push: want.F, pushing: true, surface: await page.evaluate(mu => ForcesModel.surfaceFor(mu), want.mu), mu: want.mu }, id + ': the controls show it');
    eq(await page.textContent('#presetSay'), want.say, id + ': the side column says the model\'s sentence');
    ok((await page.evaluate(() => window.live.last())).startsWith(want.say), id + ': and announces it');
    eq(await page.evaluate(() => document.getElementById('preset').value), '', id + ': the list goes back to "A setup…"');
  }

  /* "Push too small": a real run leaves the cart at 0 m */
  await preset('small');
  await page.click('#play');
  await page.waitForFunction(() => window.loop.time > 1.5, null, { timeout: 20000 });
  await page.click('#play');
  const small = await fm();
  eq([small.x, small.v], [0, 0], 'Push too small: after ' + small.t.toFixed(2) + ' s of play the cart is still at 0 m');
  eq(await page.textContent('#status'), 'Not moving: push is below the friction limit', 'and the status says why');

  /* Ice: the push is let go at 3 s */
  await preset('ice');
  await steps(720);
  eq((await fm()).p.pushing, true, 'Ice: still pushing at 3.00 s (the release is the next step)');
  await steps(1);
  const ice = await fm();
  eq([ice.p.pushing, await page.evaluate(() => window.panel.get('pushing'))], [false, false], 'Ice: let go on the step after 3 s, and the Pushing toggle says so');
  eq(await page.evaluate(() => window.live.last()), 'The push is released at 3.0 s.', 'the release is announced once');
  eq(await readout('vel'), '5.12 m/s right', 'at the release the cart is at 5.12 m/s, as the sentence says');
  await page.evaluate(() => { window.loop.step(240 * 5); window.fm.refresh(); });
  eq([(await fm()).x, await page.textContent('#status')], [12, 'Not moving: at the end of the track, no push'], 'and it reaches the end of the track, with no push on it');
  await page.click('#reset');
  eq([(await fm()).p.pushing, (await fm()).rel], [true, 3], 'Reset puts the push back on, the release still set');
  await steps(721);
  eq((await fm()).p.pushing, false, 'and the release happens again');

  /* No friction: push, then coast */
  await preset('coast');
  await steps(480 + 12);
  eq([(await fm()).p.pushing, await readout('vel')], [false, '2.00 m/s right'], 'Coast: let go at 2 s at 2.00 m/s');
  await steps(240 * 3);
  eq([await readout('vel'), await page.textContent('#status')], ['2.00 m/s right', 'Constant speed'], 'three seconds later: still 2.00 m/s, constant speed');
  /* a setting changed by hand drops the release */
  await page.click('#reset');
  await page.evaluate(() => window.panel.set('mass', 3));
  eq([(await fm()).rel, await page.evaluate(() => document.getElementById('presetSay').hidden)], [null, true], 'moving a slider drops the timed release and its sentence');
  await steps(480 + 12);
  eq((await fm()).p.pushing, true, 'so the push stays on past 2 s');

  /* ── predict ── */
  const gateState = () => page.evaluate(() => ({ q: document.querySelector('[data-sim-part="question"]').textContent, veiled: ['#svg', '#graphs', '#outs > .sim-readouts', '#status'].map(q => document.querySelector(q).classList.contains('sim-veiled')), running: window.loop.running }));
  await page.click('#ask');
  let g = await gateState();
  eq(g.q, await page.evaluate(() => ForcesModel.PREDICT[0].question), 'Predict asks the first question');
  eq(g.veiled, [true, true, true, true], 'the picture, the graphs, the readouts and the status are veiled');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-part="choice"]')].map(b => b.textContent)), ['Double', 'Half', 'The same'], 'the three choices');
  eq([(await fm()).p.m, (await fm()).p.mu, (await fm()).p.F], [2, 0, 4], 'the setup is 2 kg, 4 N, no friction');
  await page.click('[data-sim-choice="half"]');
  let res = await page.evaluate(() => window.gate.reveal());
  eq([res.answer, res.correct], ['half', true], 'the answer is half, worked out by the model');
  eq([(await fm()).p.m, await readout('accel')], [4, '1.00 m/s² right'], 'the reveal sets 4 kg: 1.00 m/s²');
  ok((await gateState()).veiled.every(v => !v), 'and unveils everything');
  eq(await page.textContent('[data-sim-part="explain"]'), await page.evaluate(() => ForcesModel.PREDICT[0].explain), 'the explanation is the model\'s');
  await page.evaluate(() => window.gate.next());
  g = await gateState();
  eq([g.q.startsWith('The cart rolls at 2.00 m/s'), (await fm()).x, (await fm()).v, (await fm()).p.pushing], [true, 2, 2, true], 'question 2: the cart rolling at 2 m/s, the push still on');
  res = await page.evaluate(() => window.gate.reveal());
  eq([res.answer, res.correct], ['same', null], 'keeps its speed; no choice recorded');
  ok(await page.evaluate(() => window.loop.running), 'the reveal lets the cart roll');
  await settle(page, 400);
  await page.click('#play');
  eq([(await fm()).p.pushing, await readout('vel')], [false, '2.00 m/s right'], 'with the push released it keeps 2.00 m/s');
  await page.evaluate(() => window.gate.next());
  eq([(await gateState()).q.startsWith('A 2 N push'), (await fm()).p.F, (await fm()).p.mu], [true, 2, 0.1], 'question 3: 2 N on a smooth floor');
  res = await page.evaluate(() => window.gate.reveal());
  eq(res.answer, 'no', 'the answer is no');
  eq([(await fm()).x, (await fm()).t], [0, 1], 'the reveal runs a second: still at 0 m');
  await page.evaluate(() => window.gate.close());

  /* ── the layout with every preset's sentence and every question, at three sizes ── */
  const layout = () => page.evaluate(() => {
    const out = [];
    const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
    if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
    const rects = [];
    const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
    for (let t; (t = walker.nextNode());) {
      const e = t.parentElement;
      if (!t.textContent.trim() || e.closest('[hidden]') || e.closest('.sim-sr') || e.closest('option') || e.closest('select')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      for (const r of range.getClientRects()) {
        if (!r.width) continue;
        if (!inside(r, pr)) out.push('side text outside the column: ' + t.textContent.trim().slice(0, 30));
        rects.push([r, t.textContent.trim().slice(0, 20)]);
      }
    }
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (hit(rects[i][0], rects[j][0])) out.push('side text overlaps: ' + rects[i][1] + ' / ' + rects[j][1]);
    const btns = [...document.querySelectorAll('#bar > *, .fm-actions > *')].map(b => [b.getBoundingClientRect(), b.textContent]);
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i][0], btns[j][0])) out.push('controls overlap: ' + btns[i][1] + ' / ' + btns[j][1]);
    return { out, bottom: document.getElementById('stage').getBoundingClientRect().bottom, sw: [document.documentElement.scrollWidth, document.documentElement.clientWidth] };
  });
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const id of PRESET_IDS) {
      await preset(id);
      const r = await layout();
      r.out.forEach(m => bad.push(id + ': ' + m));
      if (r.sw[0] > r.sw[1]) bad.push(id + ': sideways scroll ' + r.sw);
      if (w === 1280 && r.bottom > h + 1) bad.push(id + ': the stage is not whole on screen (bottom ' + Math.round(r.bottom) + ')');
    }
    for (let q = 0; q < 3; q++) {
      await page.evaluate(q => window.gate.show(ForcesModel.PREDICT[q].id), q);
      let r = await layout();
      r.out.forEach(m => bad.push('question ' + (q + 1) + ': ' + m));
      if (r.sw[0] > r.sw[1]) bad.push('question ' + (q + 1) + ': sideways scroll ' + r.sw);
      await page.evaluate(() => window.gate.reveal());
      await page.evaluate(() => window.loop.pause('user'));
      r = await layout();
      r.out.forEach(m => bad.push('answer ' + (q + 1) + ': ' + m));
      if (r.sw[0] > r.sw[1]) bad.push('answer ' + (q + 1) + ': sideways scroll ' + r.sw);
      await page.evaluate(() => window.gate.close());
    }
    eq(bad.slice(0, 8), [], `${w}x${h}: every preset sentence and question inside the column, nothing overlapping${w === 360 ? ', no sideways scroll' : ''}${w === 1280 ? ', the stage whole on screen' : ''}`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settle(page, 200);

  /* ── share ── */
  await preset('coast');
  await page.evaluate(() => window.graphPanel.set('accel', true));
  const payload = await page.evaluate(() => window.simState.payload());
  eq(payload.values, { m: 2, F: 2, mu: 0, pushing: true, accel: true, release: 2 }, 'the link carries the mass, push, friction, pushing, the acceleration graph and the release');
  await steps(492);
  eq(await page.evaluate(() => [window.fm.params().pushing, window.simState.payload().values.pushing]), [false, true], 'after the release has happened the link still carries the setup before it: pushing, released at 2 s');
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.fm.params(), window.fm.releaseAt(), window.loop.running, window.fm.state.x, !document.getElementById('graphAcc').hidden]),
    [{ m: 2, F: 2, mu: 0, pushing: true }, 2, false, 0, true], 'a shared setup opens as sent, paused at 0 m, the acceleration graph on');
  eq([await sp.textContent('#shareNote'), await sp.textContent('#presetSay')], ['Opened a shared setup.', 'The push is released at 2 s.'], 'and says so, and when the push will be released');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { m: 99, F: -40, mu: 5, pushing: 'no', release: 400, accel: 'yes' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.fm.params(), window.fm.releaseAt(), !document.getElementById('graphAcc').hidden]),
    [{ m: 5, F: -10, mu: 0.8, pushing: true }, 10, false], 'a junk link opens clamped: 5 kg, -10 N, mu 0.8, a release at most 10 s');
  /* a hand-made link with the push off and a release: there is no push to let go, so it opens as the push off with no
     release, and shares again as that (AI-297: it used to share again as the push on) */
  const offRel = { schema: 1, values: { m: 3, F: 4, mu: 0.1, pushing: false, accel: false, release: 2 } };
  await sp.goto(BASE + await linkFor(offRel));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.fm.params().pushing, window.fm.releaseAt(), window.simState.payload().values]),
    [false, null, { m: 3, F: 4, mu: 0.1, pushing: false, accel: false }], 'a link with the push off and a release opens with the push off and no release, and its link says the same');
  await sp.goto(BASE + await linkFor({ schema: 1, values: (await sp.evaluate(() => window.simState.payload().values)) }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.simState.payload().values), { m: 3, F: 4, mu: 0.1, pushing: false, accel: false }, 'and that link, opened again, is unchanged (the round trip holds)');
  await sp.goto(BASE + await linkFor({ schema: 7, values: { m: 1 } }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.fm.params().m), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], [2, true], 'a link of another schema is refused, and the page says so');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── WS18: the teacher's own question: add it, share it, open it in a fresh page, see it asked and printed ── */
  {
    const AT = { q: 'The cart is pushed with twice the force. What happens to its acceleration?', a: 'It doubles', b: 'It halves', c: 'It stays the same', why: 'a = F / m, so twice the force gives twice the acceleration.' };
    const part = n => `.sim-predict [data-sim-part="${n}"]`;
    await page.evaluate(() => { window.gate.close(); });
    await preset('smooth');
    await page.click('#ask');
    await page.click(part('custom-add'));
    await page.fill(part('custom-question'), AT.q);
    const cs = page.locator(part('custom-choice'));
    await cs.nth(0).fill(AT.a); await cs.nth(1).fill(AT.b); await cs.nth(2).fill(AT.c);
    await page.locator(part('custom-right')).nth(0).check();
    await page.fill(part('custom-why'), AT.why);
    const inside = () => page.evaluate(() => {
      const root = document.querySelector('.sim-predict').getBoundingClientRect();
      const bad = [];
      [...document.querySelectorAll('.sim-predict *')].filter(n => n.offsetParent !== null).forEach(n => {
        const r = n.getBoundingClientRect();
        if (r.width && (r.left < root.left - 0.5 || r.right > root.right + 0.5)) bad.push('outside:' + n.tagName + '.' + n.className);
        if (n.matches('p, label, legend, button') && n.scrollWidth > n.clientWidth + 1) bad.push('wide:' + n.textContent.slice(0, 24));
      });
      const form = [...document.querySelector('.sim-predict-form').children].filter(n => !n.hidden);
      for (let i = 1; i < form.length; i++) if (form[i - 1].getBoundingClientRect().bottom > form[i].getBoundingClientRect().top + 1) bad.push('overlap:' + i);
      return { bad, side: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
    });
    for (const [vw, vh] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
      await page.setViewportSize({ width: vw, height: vh });
      await settle(page, 150);
      const r = await inside();
      eq(r.bad, [], `the question form's text is inside the panel at ${vw} by ${vh}`);
      ok(r.side, `the page does not scroll sideways with the form open at ${vw} px`);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
    await settle(page, 150);
    await page.click(part('custom-save'));
    eq(await page.textContent(part('question')), AT.q, 'Save question asks it at once');
    await page.locator(part('choice')).nth(0).click();
    await page.click(part('reveal'));
    eq([await page.textContent(part('answer')), await page.textContent(part('explain'))], ['Answer: ' + AT.a, AT.why], 'its Reveal shows the ticked answer and the why');
    await page.evaluate(() => window.loop.pause('user'));
    const link = await page.evaluate(() => location.pathname + '?sim=' + StateLink.encodeState(window.simState.payload()));
    const wire = await page.evaluate(() => window.simState.payload().values);
    eq([wire._q, wire._q1, wire._q2, wire._q3, wire._qa, wire._qe], [AT.q, AT.a, AT.b, AT.c, 1, AT.why], 'the link carries the question next to the cart\'s own setup');
    eq(['m', 'F', 'mu', 'pushing', 'accel'].every(k => k in wire), true, 'and the cart\'s own keys are still there');
    const fp = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    await fp.goto(BASE + link);
    await settle(fp, 300);
    eq(await fp.evaluate(() => window.gate.custom()), { question: AT.q, choices: [AT.a, AT.b, AT.c], answer: 0, explain: AT.why }, 'a fresh page opens the link with the same question');
    eq(await fp.evaluate(() => window.fm.params()), await page.evaluate(() => window.fm.params()), 'and the same cart');
    for (let i = 0; i < 5; i++) {
      if (await fp.evaluate(() => window.gate.open === 'custom')) break;
      if (await fp.evaluate(() => window.gate.open !== null && !window.gate.revealed)) await fp.click(part('reveal'));
      await fp.click('#ask');
    }
    eq(await fp.textContent(part('question')), AT.q, 'Ask a question reaches it after the three built-in ones, and it is on screen');
    ok(await fp.evaluate(() => document.querySelector('.sim-veiled') !== null), 'the picture, graphs and readouts are veiled for it');
    await fp.click(part('reveal'));
    ok(/Answer: It doubles/.test(await fp.textContent(part('answer'))), 'and Reveal answers it');
    await fp.click('#preview');
    await fp.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status')?.textContent || ''), null, { timeout: 8000 });
    const pages = await fp.textContent('.pk-preview-status');
    eq(pages, 'Page 1 of 1', 'the print preview with the question is still one page');
    const onSheet = await fp.evaluate(() => {
      const b = document.querySelector('#printArea .sim-sheet-custom');
      return b && { q: b.querySelector('.sim-sheet-q').textContent, c: [...b.querySelectorAll('.sim-sheet-choices li')].map(l => l.textContent), lines: b.querySelectorAll('.sim-sheet-line').length, all: document.getElementById('printArea').textContent };
    });
    eq(onSheet && [onSheet.q, onSheet.c, onSheet.lines], ['Teacher\'s question: ' + AT.q, ['A' + AT.a, 'B' + AT.b, 'C' + AT.c, '(circle one)'], 2], 'the sheet prints it as a circled-choice item with two ruled lines');
    ok(onSheet && !onSheet.all.includes('twice the acceleration'), 'the why is not on the sheet');
    await fp.click('.pk-preview-close');
    await fp.emulateMedia({ media: 'print' });
    const withQ = pdfPageCount(await fp.pdf({ format: 'Letter' }));
    eq(withQ, 1, 'Chromium prints the sheet with the question on one page');
    await fp.emulateMedia({ media: 'screen' });
    eq(await fp.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage))), [], 'the page that opened the link stored nothing');
    eq(fp.__errs, [], 'no page or console errors on the page that opened it');
    await fp.close();
    await page.click(part('custom-remove'));
    eq(await page.evaluate(() => [window.gate.custom(), '_q' in window.simState.payload().values]), [null, false], 'Remove my question puts the link back to the cart alone');
    await page.evaluate(() => window.gate.close());
  }

  /* ── print: one page for every preset, light and dark ── */
  const sheetOf = () => page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      title: a.querySelector('.sim-sheet-title')?.textContent,
      cols: [...a.querySelectorAll('.sim-sheet-data th')].map(t => t.textContent),
      rows: a.querySelectorAll('.sim-sheet-data tbody tr').length,
      prompts: [...a.querySelectorAll('.sim-sheet-prompt')].map(p => [p.querySelector('h2').textContent.split(':')[0], p.querySelectorAll('.sim-sheet-line, .sim-sheet-rule, hr, [class*="line"]').length]),
      formula: a.querySelector('.fm-formula')?.textContent,
      grid: !!a.querySelector('.fm-blank svg'),
      img: !!a.querySelector('img.fm-sheet-graphs'),
      vocab: [...a.querySelectorAll('.sim-sheet-words li')].map(l => l.textContent)
    };
  });
  /* the picture's corner and its darkest pixel: white paper, black ink */
  const inkOf = () => page.evaluate(async () => {
    const img = document.querySelector('#printArea img.fm-sheet-graphs');
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let darkest = 765;
    for (let i = 0; i < d.length; i += 4) darkest = Math.min(darkest, d[i] + d[i + 1] + d[i + 2]);
    return [d[0] + d[1] + d[2], darkest, c.width, c.height];
  });
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
      await page.reload(); await settle(page, 300);
    }
    for (const id of PRESET_IDS) {
      await preset(id);
      await steps(240 * 3);
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status')?.textContent || ''), null, { timeout: 8000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `${theme}, ${id}: the print preview is one page`);
      await page.click('.pk-preview-close');
      await page.emulateMedia({ media: 'print' });
      eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, `${theme}, ${id}: Chromium prints one page, as the preview said`);
      await page.emulateMedia({ media: 'screen' });
      if (id === 'coast') {
        const sh = await sheetOf();
        eq([sh.title, sh.cols, sh.rows], ['Forces and motion: observation sheet', ['Trial', 'Mass (kg)', 'Push (N)', 'Surface', 'Time for 3 m (s)', 'a = 6 ÷ t² (m/s²)'], 3], `${theme}: three trials: mass, push, surface, time for 3 m, a`);
        eq(sh.prompts.map(p => p[0]), ['Claim', 'Evidence', 'Reasoning'], `${theme}: claim, evidence and reasoning`);
        ok(/a = 2 × 3 ÷ t² = 6 ÷ t²/.test(sh.formula || ''), `${theme}: the formula for a over 3 m from rest`);
        eq([sh.grid, sh.img], [true, true], `${theme}: the blank velocity-time grid and the class's graphs`);
        eq(sh.vocab, ['force', 'net force', 'friction', 'mass', 'acceleration', 'velocity'], `${theme}: the word box`);
        const ink = await inkOf();
        ok(ink[0] === 765 && ink[1] < 150 && ink[2] === 1800, `${theme}: the class's graphs are black on white, 1800 px wide (${ink})`);
        ok((await page.evaluate(() => document.querySelector('#printArea .sim-sheet-setup').textContent)).includes('released at 2 s'), `${theme}: the setup says when the push was released`);
      }
    }
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.reload(); await settle(page, 300);

  /* ── axe with a question open and answered, both themes; nothing stored; nothing offsite ── */
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 300); }
    await preset('ice');
    await page.click('#ask');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with a question open (${theme})`);
    await page.click('[data-sim-part="reveal"]');
    await page.evaluate(() => window.loop.pause('user'));
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean after the reveal (${theme})`);
    await page.evaluate(() => window.gate.close());
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');

  /* ── reduced motion: the coasting reveal does not set the cart running ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.evaluate(() => { window.gate.show('coast'); window.gate.reveal(); });
  eq(await rp.evaluate(() => [window.loop.running, window.fm.params().pushing]), [false, false], 'under reduced motion the reveal releases the push but does not play');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-fm-lesson: ${passed} passed, ${failed} FAILED` : `smoke-fm-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
