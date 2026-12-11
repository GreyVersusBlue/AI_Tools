// smoke-ns-lesson.mjs — 146 Natural Selection in a real browser, S10 part 3 (AI-290): the presets, the mutation switch,
// the three predict questions, the ?sim= share link and the printed observation sheet.
//
//   node Tools/natural-selection/test/smoke-ns-lesson.mjs   (npm run test:ns-lesson-smoke)
//
// What it holds. PRESETS: "Start from…" lists the model's seven; each sets the example and every control (what it leaves
// out at the default), starts paused at generation 0, shows and announces its sentence; "Clean-up: bark recovers" moves
// the bark slider to clean by itself at generation 15 (and the Bark strip with it), Reset puts it back to sooty, and moving
// the slider by hand ends the schedule. THE SPEC'S SMOKE ITEMS: "Factories arrive" at 4x with chance events off passes
// 50 percent dark within 15 generations, played in real time; a link reproduces a seeded run (the same per-generation
// values, generation by generation, on a second page); Step shows the three phase labels. MUTATION: the switch's young are
// exactly SelectionModel.generation(..., true) on the run's own seeded draws, the Reproduction sentence says how many are
// the other colour, and with the switch off the run is the one it was before part 3; the "every moth is light" line says
// a newborn can still be dark. PREDICT: three questions, each switching to its example, each answer the model's own
// (predictSoot / predictBeak at the state when revealed), the explanation's numbers the model's, the bark or the seeds
// set as the question says on reveal; no sentence says adapt, need, choose, try or grow to. SHARE: the payload carries
// the example, the seed and the settings; junk, markup, out-of-range numbers and another schema are clamped or refused
// and inert; nothing is stored. PRINT: Preview is one page and Chromium prints one page, in both themes, for both
// examples, mid-run and at the start, the clean-up schedule included; the sheet has the statement that variation exists
// before the environment changes, the generation table (0 to 10) filled from the run for the generations reached and
// blank after, the setup, blank axes and the claim, evidence and reasoning frame; every text on it inside it and its box,
// none overlapping; Print prints once. LAYOUT, for every preset at generation 0 and part-way, the clean-up past its
// switch, each predict question asked and revealed, the share note and the mutation sentence: at 1280x720, 1920x1080
// and 1024x768 every picture text inside the picture and none overlapping, the side column's text inside it and not
// overlapping, the toolbar's controls not overlapping, no sideways scroll; at 1280x720 stage text and readouts 24 px or
// more as drawn. At 360 px nothing scrolls sideways. Axe clean in both themes with a question open and a preset sentence
// showing. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 9402.
/* global SelectionModel -- the page's model global, read inside page.evaluate() (Grouping and StateLink are site globals) */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9402;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/146-natural-selection.html';
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const PRESET_IDS = ['clean', 'factories', 'cleanup', 'nodiff', 'small', 'drought', 'wet'];
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const BANNED = /\b(adapt\w*|needs?|needed|chooses?|chose|wants?|tries|trying|grew to|grow to|better|fitter)\b/i;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const last = () => page.evaluate(() => window.live.last());
  const S = () => page.evaluate(() => { const s = window.ns.state; return { example: s.example, s: s.s, p0: s.p0, N: s.N, r: s.randomness, m: s.mutation, H: s.H, Nf: s.Nf, v: s.v, gen: s.gen, phase: s.phase, schedule: s.schedule, running: window.loop.running }; });
  const steps = async n => { for (let i = 0; i < n; i++) await page.evaluate(() => window.ns.step()); };
  /* the per-generation values the chart holds */
  const series = p => p.evaluate(() => window.ns.rec.data().map(d => d.vals.dark !== undefined ? +d.vals.dark.toFixed(6) : +d.vals.mean.toFixed(6)));

  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');

  /* ── the presets ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value)), [''].concat(PRESET_IDS), 'Start from lists the seven presets');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(1).map(o => o.textContent)), await page.evaluate(() => SelectionModel.PRESETS.map(p => p.label)), 'with the model\'s names');
  for (const id of PRESET_IDS) {
    await page.evaluate(() => { window.panel.set('size', 60); window.fpanel.set('vary', 0.6); window.ns.step(); });
    await preset(id);
    const want = await page.evaluate(id => { const p = SelectionModel.presetById(id); return { p, c: SelectionModel.presetSetup(p) }; }, id);
    const got = await S(), c = want.c, sched = c.soot && typeof c.soot === 'object';
    eq([got.example, got.gen, got.phase, got.running], [c.example, 0, null, false], id + ': its example, at generation 0, paused');
    eq([got.s, got.p0, got.N, got.r, got.m, got.H, got.Nf, got.v, got.schedule], [sched ? c.soot.from : c.soot, c.start, c.size, c.randomness, c.mutation, c.hardness, c.fsize, c.vary, sched ? c.soot : null], id + ': every setting, the ones it leaves out at the default');
    eq(await page.evaluate(() => [window.panel.values(), window.fpanel.values(), window.example.get('example')]),
      [{ soot: Math.round((sched ? c.soot.from : c.soot) * 100), start: Math.round(c.start * 100), size: c.size, randomness: c.randomness, mutation: c.mutation }, { hardness: Math.round(c.hardness * 100), fsize: c.fsize, vary: c.vary }, c.example], id + ': and the controls show them');
    eq([await page.textContent('#presetSay'), await page.evaluate(() => document.getElementById('presetSay').hidden)], [want.p.say, false], id + ': its sentence is shown');
    ok((await last()).startsWith(want.p.label + '. ' + want.p.say), id + ': and announced');
    ok(!BANNED.test(want.p.say), id + ': its sentence says nothing about adapting, needing or choosing');
  }
  await page.evaluate(() => window.example.set('example', 'moths'));
  await page.evaluate(() => window.panel.set('size', 210));
  eq(await page.evaluate(() => document.getElementById('presetSay').hidden), true, 'changing a control takes the preset sentence away');

  /* the clean-up: sooty until generation 15, then clean, by itself; Reset puts it back; the slider by hand ends it */
  await preset('cleanup');
  await page.evaluate(() => window.ns.setSeed(77));
  await steps(45);
  eq(await page.evaluate(() => [window.ns.state.gen, window.ns.state.s, window.panel.get('soot')]), [15, 1, 100], 'clean-up: sooty through generation 14');
  await steps(1);
  eq(await page.evaluate(() => [window.ns.state.gen, window.ns.state.phase, window.ns.state.s, window.panel.get('soot'), window.ns.state.sootLog[14], window.ns.state.sootLog[15]]), [15, 'predation', 0, 0, 1, 0], 'at generation 15 the bark is clean, the slider with it');
  ok(/^Generation 15: the air is cleaned up, and the bark is now clean \(0% soot\)\. Predation:/.test(await last()), 'and it is announced: ' + await last());
  await steps(45);
  const after = await page.evaluate(() => window.ns.rec.data().map(d => d.vals.dark));
  ok(after[15] > 90 && after[30] < 50, `the dark moths rise while the bark is sooty and fall once it is clean (gen 15 ${after[15]}, gen 30 ${after[30]})`);
  eq(after.map(x => +x.toFixed(6)), await page.evaluate(() => { const o = [90]; let p = 0.9; for (let g = 0; g < 15 + 15; g++) { p = SelectionModel.generation(p, 200, g < 15 ? 1 : 0, true, Grouping.rng('77:' + g + ':young'), true).p; o.push(+(p * 100).toFixed(6)); } return o; }), 'every point is the model on the run\'s own draws, the bark switching at 15');
  await page.evaluate(() => window.ns.reset());
  eq(await page.evaluate(() => [window.ns.state.gen, window.ns.state.s, window.panel.get('soot'), !!window.ns.state.schedule]), [0, 1, 100, true], 'Reset: generation 0 and sooty bark again, the schedule kept');
  await steps(45 + 3);
  eq(await page.evaluate(() => window.ns.rec.data().map(d => d.vals.dark)).then(a => a.slice(0, 17)), after.slice(0, 17), 'and the same run replays');
  await page.evaluate(() => window.panel.set('soot', 50));
  eq(await page.evaluate(() => window.ns.state.schedule), null, 'moving the bark slider by hand ends the schedule');

  /* ── the spec's smoke: Factories arrive at 4x, chance off, past 50% dark within 15 generations (real time) ── */
  await preset('factories');
  await page.click('[data-sim-control="randomness"] input');
  eq(await page.evaluate(() => window.ns.state.randomness), false, 'chance events off');
  while (await page.textContent('#speed') !== '4x') await page.click('#faster');
  await page.click('#play');
  await page.waitForFunction(() => window.ns.state.gen >= 15 || window.ns.rec.data().some(d => d.vals.dark > 50), null, { timeout: 30000 });
  await page.click('#play');
  const fd = await page.evaluate(() => window.ns.rec.data().map(d => [d.t, d.vals.dark]));
  const cross = fd.find(d => d[1] > 50);
  ok(cross && cross[0] <= 15, `Factories arrive at 4x: past 50% dark at generation ${cross && cross[0]} (${cross && cross[1].toFixed(1)}%)`);
  eq(fd.map(d => +d[1].toFixed(6)), await page.evaluate(n => SelectionModel.run({ p0: 0.1, N: 200, soot: 1, randomness: false, generations: n }).map(p => +(p * 100).toFixed(6)), fd.length - 1), 'and every point is the model\'s exact p\'');
  while (await page.textContent('#speed') !== '1x') await page.click('#slower');

  /* Step shows the three phase labels */
  await page.evaluate(() => window.ns.reset());
  const phases = [];
  for (let i = 0; i < 3; i++) { await page.click('#step'); phases.push(await page.evaluate(() => [...document.querySelectorAll('.ns-phase.is-on')].map(g => g.textContent).join())); }
  eq(phases, ['Predation', 'Survivors', 'Reproduction'], 'Step shows the three phase labels in turn');

  /* ── mutation ── */
  await page.evaluate(() => { window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.1, soot: 0, seed: 4242 })); });
  const plain = await (async () => { await steps(30); return series(page); })();
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.1, soot: 0, seed: 4242 })));
  await page.click('[data-sim-control="mutation"] input');
  eq(await page.evaluate(() => [window.ns.state.mutation, document.getElementById('presetSay').hidden]), [true, true], 'the mutation switch turns on');
  ok(/1 in 100 chance/.test(await last()), 'and says what it does: ' + await last());
  await steps(30);
  const withMut = await series(page);
  const model = await page.evaluate(() => {
    const out = [10]; let p = 0.1;
    for (let g = 0; g < 10; g++) { p = SelectionModel.generation(p, 200, 0, true, Grouping.rng(4242 + ':' + g + ':young'), true).p; out.push(+(p * 100).toFixed(6)); }
    return out;
  });
  eq(withMut, model, 'mutation on: every generation is SelectionModel.generation(..., true) on the run\'s own seeded draws');
  ok(JSON.stringify(withMut) !== JSON.stringify(plain), 'and differs from the same seed with the switch off');
  await page.evaluate(() => window.ns.step()); await page.evaluate(() => window.ns.step()); await page.evaluate(() => window.ns.step());
  ok(/(1 young moth is a different colour from its parent|\d+ young moths are a different colour from their parent) \(\d+ born dark, \d+ born light\)\.$|None of the young are a different colour from their parent this time\.$/.test(await last()), 'the Reproduction sentence says how many young are the other colour: ' + await last());
  await page.click('[data-sim-control="mutation"] input');
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.1, soot: 0, seed: 4242 })));
  await steps(30);
  eq(await series(page), plain, 'switched off again, the same seed gives the run it gave before');
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.1, soot: 0, size: 20, seed: 5 })));
  for (let i = 0; i < 60 && await page.evaluate(() => window.ns.state.p) > 0; i++) await steps(3);
  if (await page.evaluate(() => window.ns.state.p) === 0) {
    ok(/can no longer change/.test(await page.textContent('#fixed')), 'all light, switch off: the mix can no longer change');
    await page.click('[data-sim-control="mutation"] input');
    ok(/can still be dark/.test(await page.textContent('#fixed')), 'switch on: a newborn can still be dark');
    await page.click('[data-sim-control="mutation"] input');
  } else ok(false, 'a 20-moth run on clean bark lost its dark moths within 60 generations');

  /* ── predict ── */
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.3, soot: 0, seed: 9 })));
  await steps(6);
  const explains = [];
  await page.click('#ask');
  eq(await page.evaluate(() => [window.gate.open, window.ns.state.example]), ['soot', 'moths'], '(a) the first question, on the moths');
  eq(await page.textContent('[data-sim-part="question"]'), 'Smoke darkens the tree bark. After 10 generations dark moths will be:', '(a) its words');
  const wantA = await page.evaluate(() => SelectionModel.predictSoot(window.ns.state.p, window.ns.state.mutation));
  await page.click('[data-sim-choice="less"]');
  await page.click('[data-sim-part="reveal"]');
  eq(await page.evaluate(() => [document.querySelector('.sim-predict-right').getAttribute('data-sim-choice'), window.gate.history().slice(-1)[0].correct]), [wantA.answer, false], '(a) the answer is the model\'s: ' + wantA.answer);
  const exA = await page.textContent('[data-sim-part="explain"]'); explains.push(exA);
  ok(exA.includes(`from ${(Math.round(wantA.from * 1000) / 10).toFixed(1)}% dark now to ${(Math.round(wantA.to * 1000) / 10).toFixed(1)}%`), '(a) with the model\'s numbers: ' + exA);
  eq(await page.evaluate(() => [window.ns.state.s, window.panel.get('soot')]), [1, 100], '(a) on reveal the bark is sooty');
  await page.click('#ask');
  eq(await page.evaluate(() => window.gate.open), 'turn', '(b) the second question');
  await page.click('[data-sim-part="reveal"]');
  eq(await page.evaluate(() => document.querySelector('.sim-predict-right').getAttribute('data-sim-choice')), 'no', '(b) the answer is No');
  explains.push(await page.textContent('[data-sim-part="explain"]'));
  await page.click('#ask');
  eq(await page.evaluate(() => [window.gate.open, window.ns.state.example]), ['beak', 'finches'], '(c) the third question switches to the finches');
  const wantC = await page.evaluate(() => SelectionModel.predictBeak(window.ns.state.beaks, 0.8));
  await page.click('[data-sim-choice="deeper"]');
  await page.click('[data-sim-part="reveal"]');
  eq(await page.evaluate(() => [document.querySelector('.sim-predict-right').getAttribute('data-sim-choice'), window.gate.history().slice(-1)[0].correct]), [wantC.answer, wantC.answer === 'deeper'], '(c) the answer is the model\'s: ' + wantC.answer);
  const exC = await page.textContent('[data-sim-part="explain"]'); explains.push(exC);
  ok(exC.includes(`(average ${wantC.from.toFixed(2)} mm)`) && exC.includes(`about ${wantC.to.toFixed(2)} mm`), '(c) with the model\'s numbers: ' + exC);
  eq(await page.evaluate(() => [window.ns.state.H, window.fpanel.get('hardness')]), [0.8, 80], '(c) on reveal the seeds are hard');
  /* the edge answers come from the model too: an all-dark population and soot */
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup({}), { start: 0.9, soot: 1, size: 20, randomness: false, seed: 3 })));
  await page.evaluate(() => { window.ns.state.p = 1; });
  await page.evaluate(() => window.gate.show('soot'));
  await page.click('[data-sim-part="reveal"]');
  eq(await page.evaluate(() => document.querySelector('.sim-predict-right').getAttribute('data-sim-choice')), 'same', '(a) with every moth dark already, the model says the same');
  explains.push(await page.textContent('[data-sim-part="explain"]'));
  await page.evaluate(() => window.gate.close());
  for (const e of explains) ok(!BANNED.test(e), 'no explanation says adapt, need, choose, try or grow to: ' + e.slice(0, 60));

  /* ── share ── */
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup(SelectionModel.presetById('cleanup')), { size: 140, seed: 123456789 })));
  const pay = await page.evaluate(() => window.simState.payload());
  eq(pay, { schema: 1, values: { e: 'm', k: 123456789, s: 100, p: 90, n: 140, r: true, m: true, a: 15, t: 0 } }, 'the moth link carries the example, the seed, the bark (and its schedule), the start, the size, chance and mutation');
  await steps(60);
  const runA = await series(page);
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(pay));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ns.state.seed, window.ns.state.gen, window.loop.running, window.ns.state.s, window.ns.state.N, !!window.ns.state.schedule]), [123456789, 0, false, 1, 140, true], 'a shared run opens at generation 0, paused, as sent');
  eq(await sp.textContent('#shareNote'), 'Opened a shared run: Play replays it from generation 0.', 'and says so');
  for (let i = 0; i < 60; i++) await sp.evaluate(() => window.ns.step());
  eq(await series(sp), runA, 'and replays the seeded run generation by generation (the schedule\'s switch included)');
  await page.evaluate(() => window.ns.applySetup(Object.assign(SelectionModel.presetSetup(SelectionModel.presetById('drought')), { vary: 0.5, fsize: 90, seed: 31 })));
  const fpay = await page.evaluate(() => window.simState.payload());
  eq(fpay.values, { e: 'f', k: 31, h: 80, n: 90, v: 5 }, 'the finch link carries the example, the seed, the hardness, the size and parent to child');
  await steps(30);
  const runF = await series(page);
  await sp.goto(BASE + await linkFor(fpay)); await settle(sp, 300);
  for (let i = 0; i < 30; i++) await sp.evaluate(() => window.ns.step());
  eq(await series(sp), runF, 'a finch link replays the seeded run too');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { e: 'm', k: -4, s: 1e9, p: 3, n: 7777, r: 'yes', m: 1, a: 9999, t: -50 } }));
  await settle(sp, 300);
  const junk = await sp.evaluate(() => { const s = window.ns.state; return [s.example, typeof s.seed === 'number' && s.seed >= 0, s.s, s.p0, s.N, s.randomness, s.mutation, s.schedule]; });
  eq(junk, ['moths', true, 1, 0.1, 500, true, false, null], 'a junk link opens clamped: bark 100%, start 10%, 500 moths, chance on unless false, mutation only if true, no schedule past 200');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { e: '<img src=x onerror="window.__pwned=1">', k: '<b>1</b>', h: 'x', s: '<script>' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ns.state.example, window.ns.state.s, !!window.__pwned, document.querySelectorAll('img[src="x"], b, #panel script').length]), ['moths', 0, false, 0], 'strings and markup in a link are inert: the moths at the defaults');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { e: 'f', h: 33, v: 0.01, n: 5 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ns.state.example, window.ns.state.H, window.ns.state.v, window.ns.state.Nf]), ['finches', 0.35, 0.1, 20], 'finch values snap to the sliders\' steps and ends');
  await sp.goto(BASE + await linkFor({ schema: 9, values: { e: 'f' } }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.ns.state.example), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], ['moths', true], 'a link of another schema is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'opening links stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── print ── */
  const sheetLayout = async () => {
    const vp = page.viewportSize();
    await page.setViewportSize({ width: 720, height: 960 });
    const out = await page.evaluate(() => {
      const out = [], a = document.getElementById('printArea'), ar = a.getBoundingClientRect();
      const inside = (r, b) => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 1.5 && r.bottom <= b.bottom + 0.5;
      const hit = (p, q) => p.left < q.right - 0.5 && p.right > q.left + 0.5 && p.top < q.bottom - 0.5 && p.bottom > q.top + 0.5;
      const rects = [];
      const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode());) {
        if (!n.textContent.trim()) continue;
        const e = n.parentElement, own = e.closest('svg');
        const range = document.createRange(); range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if (!r.width) continue;
          if (!inside(r, ar)) out.push('outside the sheet: ' + n.textContent.trim().slice(0, 30));
          if (own && !inside(r, own.getBoundingClientRect())) out.push('outside its picture: ' + n.textContent.trim());
          const cell = e.closest('td, th');
          if (cell && !inside(r, cell.getBoundingClientRect())) out.push('outside its box: ' + n.textContent.trim().slice(0, 30));
          rects.push([r, n.textContent.trim().slice(0, 24)]);
        }
      }
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (hit(rects[i][0], rects[j][0])) out.push('overlap: ' + rects[i][1] + ' / ' + rects[j][1]);
      return out;
    });
    await page.setViewportSize(vp);
    return out;
  };
  const sheetOf = () => page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      fact: a.querySelector('.ns-sheet-fact').textContent,
      setup: [...a.querySelectorAll('.sim-sheet-setup th')].filter(t => t.textContent).map(t => t.textContent + t.nextElementSibling.textContent),
      cols: [...a.querySelectorAll('.sim-sheet-data th')].map(t => t.textContent),
      rows: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(r => [...r.children].map(c => c.textContent)),
      axes: a.querySelector('.ns-blank svg') ? a.querySelector('.ns-blank svg').getAttribute('aria-label') : null,
      prompts: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(h => h.textContent)
    };
  });
  const STATES = [
    { id: 'moths at the start', run: () => preset('clean') },
    { id: 'moths at generation 6', run: async () => { await preset('factories'); await steps(18); } },
    { id: 'the clean-up at generation 14, mutation on', run: async () => { await preset('cleanup'); await steps(42); } },
    { id: 'finches at the start', run: () => preset('wet') },
    { id: 'finches at generation 12', run: async () => { await preset('drought'); await steps(36); } }
  ];
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
      await page.reload(); await settle(page, 300);
    }
    for (const st of STATES) {
      await st.run();
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status')?.textContent || ''), null, { timeout: 8000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `${theme}, ${st.id}: the print preview is one page`);
      await page.click('.pk-preview-close');
      await page.emulateMedia({ media: 'print' });
      eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, `${theme}, ${st.id}: Chromium prints one page, as the preview said`);
      eq(await sheetLayout(), [], `${theme}, ${st.id}: every text on the sheet inside it and inside its box, none overlapping`);
      await page.emulateMedia({ media: 'screen' });
      const sh = await sheetOf();
      const want = await page.evaluate(() => {
        const s = window.ns.state, f = s.example === 'finches', d = window.ns.rec.data();
        return Array.from({ length: 11 }, (_, g) => { const x = d.find(r => r.t === g); return [String(g), x ? (f ? SelectionModel.mm2(x.vals.mean) : SelectionModel.pct1(x.vals.dark / 100)) : '', s.survLog[g] === undefined ? '' : SelectionModel.pct1(s.survLog[g])]; });
      });
      eq(sh.rows, want, `${theme}, ${st.id}: the generation table is the run's values for the generations reached, blank after`);
      const f = st.id.startsWith('finches');
      eq(sh.cols, ['Generation', f ? 'Mean beak (mm)' : 'Dark moths (%)', 'Survived to breed (%)'], `${theme}, ${st.id}: the table's columns`);
      ok(/^Variation exists before the environment changes: /.test(sh.fact), `${theme}, ${st.id}: the sheet says variation exists before the environment changes`);
      eq(sh.prompts.map(p => p.split(':')[0]), ['Claim', 'Evidence', 'Reasoning'], `${theme}, ${st.id}: the claim, evidence and reasoning frame`);
      ok(sh.axes && sh.axes.startsWith('Blank axes: generation 0 to 10 across'), `${theme}, ${st.id}: blank axes for the class graph`);
      if (st.id.startsWith('the clean-up')) eq(sh.setup[0], 'Tree bark100% soot until generation 15, then 0%', `${theme}: the clean-up's schedule is in the setup`);
      if (st.id === 'finches at the start') eq(sh.setup, ['Seeds10% hard, best beak 7.5 mm', 'Population200 finches', 'Parent to childYoung differ by about 0.3 mm'], `${theme}: the finch setup`);
      ok(!BANNED.test(sh.prompts.join(' ') + sh.fact), `${theme}, ${st.id}: no adapt, need or choose on the sheet`);
    }
  }
  await page.evaluate(() => window.__printCalls = 0);
  await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.click('#print');
  eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.reload(); await settle(page, 300);

  /* ── the layout, at three sizes ── */
  const layout = big => page.evaluate(big => {
    const out = [];
    const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
    const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const texts = [...svg.querySelectorAll('text')].filter(t => t.getClientRects().length && getComputedStyle(t).display !== 'none' && t.closest('g') && [...function* () { for (let e = t; e && e !== svg; e = e.parentElement) yield e; }()].every(e => getComputedStyle(e).display !== 'none'))
      .map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
    texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s); });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
    const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
    if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
    const rects = [];
    const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      const e = n.parentElement;
      if (!n.textContent.trim() || e.closest('[hidden]') || e.closest('.sim-sr')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (!r.width) continue;
        if (!inside(r, pr, 0.5)) out.push('side text outside the column: ' + n.textContent.trim().slice(0, 30));
        rects.push([r, n.textContent.trim().slice(0, 24)]);
      }
    }
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (hit(rects[i][0], rects[j][0])) out.push('side text overlaps: ' + rects[i][1] + ' / ' + rects[j][1]);
    const btns = [...document.querySelectorAll('#bar > *, .ns-actions > *')].map(b => [b.getBoundingClientRect(), b.textContent.trim().slice(0, 16)]);
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i][0], btns[j][0])) out.push('controls overlap: ' + btns[i][1] + ' / ' + btns[j][1]);
    const note = document.getElementById('shareNote');
    if (!note.hidden) { const nr = note.getBoundingClientRect(); if (nr.right > innerWidth + 0.5) out.push('the share note runs off the page'); }
    if (big) {
      texts.filter(t => t.px < 24).forEach(t => out.push(`"${t.s}" is ${t.px.toFixed(1)} px as drawn`));
      [...document.querySelectorAll('#outs:not([hidden]) dt, #outs:not([hidden]) dd, #fouts:not([hidden]) dt, #fouts:not([hidden]) dd')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(px => px < 24).forEach(px => out.push('a readout is ' + px + ' px'));
    }
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth) out.push('the page scrolls sideways');
    return out;
  }, big);
  const LAYOUT_STATES = [];
  for (const id of PRESET_IDS) {
    LAYOUT_STATES.push({ id: id + ' at generation 0', run: () => preset(id) });
    LAYOUT_STATES.push({ id: id + ' part-way (predation)', run: async () => { await preset(id); await steps(id === 'cleanup' ? 46 : 13); } });
  }
  LAYOUT_STATES.push({ id: 'mutation sentence', run: async () => { await preset('cleanup'); await steps(3); } });
  for (const q of ['soot', 'turn', 'beak']) {
    LAYOUT_STATES.push({ id: 'question ' + q + ' asked', run: () => page.evaluate(q => window.gate.show(q), q) });
    LAYOUT_STATES.push({ id: 'question ' + q + ' revealed', run: async () => { await page.evaluate(q => window.gate.show(q), q); await page.click('[data-sim-part="reveal"]'); } });
  }
  LAYOUT_STATES.push({ id: 'share note', run: async () => { await page.evaluate(() => window.gate.close()); await page.evaluate(() => { const n = document.getElementById('shareNote'); n.textContent = 'Opened a shared run: Play replays it from generation 0.'; n.hidden = false; }); } });
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const st of LAYOUT_STATES) { await st.run(); await settle(page, 30); (await layout(w === 1280)).forEach(m => bad.push(st.id + ': ' + m)); }
    eq(bad.slice(0, 10), [], `${w}x${h}: every preset, part-way, the predict questions and the share note: text inside its container, nothing overlapping${w === 1280 ? ', 24 px as drawn' : ''}`);
    await page.evaluate(() => { window.gate.close(); document.getElementById('shareNote').hidden = true; });
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  {
    const bad = [];
    for (const st of LAYOUT_STATES) {
      await st.run(); await settle(page, 30);
      const r = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (r > 0) bad.push(st.id + ': ' + r + ' px sideways');
    }
    eq(bad, [], '360 px: no sideways scroll in any of those states');
    await page.evaluate(() => { window.gate.close(); document.getElementById('shareNote').hidden = true; });
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settle(page, 200);

  /* ── axe, both themes, with a question open and a preset sentence showing ── */
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 300); }
    await preset('cleanup');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with a preset sentence showing (${theme})`);
    await page.click('#ask');
    await page.click('[data-sim-part="reveal"]');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with a question revealed (${theme})`);
    await page.evaluate(() => window.gate.close());
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-ns-lesson: ${passed} passed, ${failed} FAILED` : `smoke-ns-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
