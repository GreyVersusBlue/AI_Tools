// smoke-natural-selection.mjs — 146 Natural Selection in a real browser (S10 part 1, AI-244: the moths).
//
//   node Tools/natural-selection/test/smoke-natural-selection.mjs   (npm run test:natural-selection-smoke)
//
// What it holds, for part 1 (the moths, the chart and Step through the three phases): the page opens at the
// defaults (generation 0, 10.0% dark, survival 40% and 80% on clean bark, 200 moths drawn, 20 of them dark) with
// nothing stored; STEP SHOWS THE THREE PHASE LABELS in turn (Predation: the birds' moths ringed, 12 dark and 36
// light on clean bark, a bird drawn; Survivors: those moths gone; Reproduction: generation 1, a second point on the
// chart), each announced, and the "." key steps too; a seeded run replays exactly after Reset and New random run
// gives another; with chance events off the run is the model's own numbers exactly and sooty bark takes dark moths
// from 10% past 50% within 15 generations; Play at 4x runs generations and pauses; reduced motion stops the fade
// and the bird's dip; 500 moths says what each drawn moth stands for. THE LAYOUT, FOR EVERY STATE IT DRAWS (bark
// 0, 50 and 100%, 20, 200 and 500 moths, every phase, at generations 0 to 150, so the chart's tick labels run up
// to 150): at 1280x720, 1920x1080 and 1024x768 every SVG text is inside the picture and inside its own part (the
// chart's texts right of the bark, the strip's texts below it, each phase name inside its box), no two texts
// overlap and no phase box overlaps another, every moth is on the bark and no ring touches a text, the side
// column's text is inside the column; at 1280x720 every stage text is 24 px or more as drawn, and the readouts 24 px
// or more. At 360 px wide the page does not scroll sideways. Snapshot, fullscreen, axe clean in both themes,
// nothing stored, nothing offsite. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI).
// Exits 1 on any failure.
//
// Port 9240.
/* global SelectionModel -- the page's model global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9240;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/146-natural-selection.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['gen', 'phase', 'dark', 'survDark', 'survLight', 'bark'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(READ.map(readout));
  const last = () => page.evaluate(() => window.live.last());
  const onPhase = () => page.evaluate(() => [...document.querySelectorAll('.ns-phase.is-on')].map(g => g.getAttribute('data-phase') + ':' + g.textContent));
  const counts = () => page.evaluate(() => ({
    moths: document.querySelectorAll('#moths .ns-moth').length,
    dark: document.querySelectorAll('#moths .ns-moth[data-dark="1"]').length,
    rings: document.querySelectorAll('#moths [data-taken]').length,
    takenDark: document.querySelectorAll('#moths .ns-moth.ns-taken[data-dark="1"]').length,
    bird: document.querySelectorAll('[data-bird]').length,
    points: window.ns.rec.size()
  }));

  /* ── opens at the defaults ── */
  await page.evaluate(() => window.ns.setSeed(2026));
  eq(await readAll(), ['0', 'Ready', '10.0%', '40%', '80%', 'Clean (0% soot)'], 'the readouts at the start: generation 0, 10.0% dark, survival 40% and 80%, clean bark');
  eq(await page.evaluate(() => window.panel.values()), { soot: 0, start: 10, size: 200, randomness: true, mutation: false }, 'the controls at the spec’s defaults (the mutation switch, part 3, off)');
  eq(await counts(), { moths: 200, dark: 20, rings: 0, takenDark: 0, bird: 0, points: 1 }, '200 moths drawn, 20 dark, no rings, no bird, one point on the chart');
  eq(await onPhase(), [], 'no phase filled before the first Step');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ns-phase')].map(g => g.textContent)), ['Predation', 'Survivors', 'Reproduction'], 'the strip names the three phases in order');
  eq(await page.textContent('[data-text="gen"]'), 'Generation 0', 'the strip says Generation 0');
  eq(await page.textContent('#advantage'), 'Light moths are harder for the birds to see on this bark, so they survive more often.', 'the side says which colour survives more often');
  ok(await page.isVisible('#chance'), 'with chance events on, "Same trait, same environment: different runs differ by chance." shows');
  ok(!(await page.isVisible('#each')), 'with 200 moths, no "each stands for" note');
  ok(/^Moths on a tree trunk and a chart of the percent of dark moths\. Generation 0: 10\.0 percent dark\./.test(await page.getAttribute('#svg', 'aria-label')), 'the picture describes itself');

  /* ── Step shows the three phase labels ── */
  await page.click('#step');
  eq(await onPhase(), ['predation:Predation'], 'Step 1: Predation is filled');
  eq(await readout('phase'), 'Predation', 'and the Step readout says Predation');
  eq(await counts(), { moths: 200, dark: 20, rings: 48, takenDark: 12, bird: 1, points: 1 }, 'the birds take 12 of 20 dark and 36 of 180 light: 48 ringed, a bird drawn');
  eq(await last(), 'Predation: birds took 12 of the 20 dark moths and 36 of the 180 light moths shown.', 'and it is announced');
  await page.click('#step');
  eq(await onPhase(), ['survivors:Survivors'], 'Step 2: Survivors is filled');
  eq(await counts(), { moths: 152, dark: 8, rings: 0, takenDark: 0, bird: 0, points: 1 }, 'the taken moths are gone: 8 dark and 144 light are left');
  eq(await last(), 'Survivors: 8 dark and 144 light moths are left to breed.', 'and it is announced');
  await page.click('#step');
  eq(await onPhase(), ['reproduction:Reproduction'], 'Step 3: Reproduction is filled');
  const g1 = await page.evaluate(() => window.ns.state.p);
  eq(await readout('gen'), '1', 'generation 1');
  eq(await page.textContent('[data-text="gen"]'), 'Generation 1', 'the strip says Generation 1');
  eq((await counts()).moths, 200, 'the young refill the trunk to 200');
  eq((await counts()).points, 2, 'a second point on the chart');
  eq(await readout('dark'), (Math.round(g1 * 1000) / 10).toFixed(1) + '%', 'the percent dark to one decimal');
  ok(/^Generation 1: \d+\.\d percent dark\. Reproduction: the survivors’ young are generation 1, \d+\.\d percent dark\.$/.test(await last()), 'and "Generation 1: N percent dark." is announced: ' + await last());
  await page.focus('#svg').catch(() => {});
  await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await page.keyboard.press('.');
  eq(await onPhase(), ['predation:Predation'], 'the "." key steps to the next Predation');

  /* ── a seeded run replays; a new run differs ── */
  const runOf = () => page.evaluate(() => { const out = [window.ns.state.p]; for (let i = 0; i < 30; i++) { window.ns.stepPhase(); if (window.ns.state.phase === 'reproduction') out.push(window.ns.state.p); } window.ns.refresh(); return out; });
  await page.click('#reset');
  eq(await last(), 'Back to generation 0. Generation 0: 10.0 percent dark. Bark: clean (0% soot). 20 dark and 180 light moths shown.', 'Reset goes back to generation 0 and says so');
  await page.evaluate(() => { window.panel.set('soot', 70); });
  const a = await runOf();
  await page.click('#reset');
  const b = await runOf();
  eq(a, b, 'the same seed replays the same run after Reset (10 generations)');
  ok(a.every(p => Number.isInteger(Math.round(p * 200 * 1e6) / 1e6)), 'with chance events on, each generation is a whole number of moths');
  await page.click('#newrun');
  const c = await runOf();
  ok(JSON.stringify(a) !== JSON.stringify(c), 'New random run gives another run');
  ok(/^A new random run\./.test(await last()), 'and says so');

  /* ── chance events off: exactly the model; sooty bark passes 50% within 15 generations ── */
  await page.evaluate(() => { window.panel.set('randomness', false); window.panel.set('soot', 100); window.ns.reset(); });
  ok(!(await page.isVisible('#chance')), 'with chance events off the chance line is hidden');
  const off = await page.evaluate(() => { const out = [window.ns.state.p]; for (let i = 0; i < 45; i++) { window.ns.stepPhase(); if (window.ns.state.phase === 'reproduction') out.push(window.ns.state.p); } window.ns.refresh(); return out; });
  const want = await page.evaluate(() => SelectionModel.run({ p0: 0.1, N: 200, soot: 1, randomness: false, generations: 15 }));
  eq(off, want, 'chance events off: 15 generations are the model’s own numbers exactly');
  const past = off.findIndex(p => p > 0.5);
  ok(past === 4, `sooty bark: dark moths pass 50% at generation 4, within the spec's 15 (generation ${past}; ${off.map(p => (p * 100).toFixed(1)).join(', ')})`);
  eq(await readout('survDark'), '80%', 'survival of dark moths on sooty bark 80%');
  eq(await readout('survLight'), '40%', 'and of light moths 40%');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-text="xtick"]')].map(t => t.textContent)), ['0', '10', '20'], 'past generation 10 the chart runs to 20');
  eq(await page.evaluate(() => document.querySelectorAll('[data-band]').length), 16, 'the Bark strip has a band for each generation shown');
  await page.evaluate(() => { window.panel.set('start', 90); for (let i = 0; i < 600; i++) window.ns.stepPhase(); window.ns.refresh(); });
  eq([await page.evaluate(() => window.ns.state.p), await page.textContent('#fixed')], [1, 'Every moth is now dark. With no light moths left to have light young, the mix can no longer change.'], 'once every moth is dark the side says the mix can no longer change');
  await page.evaluate(() => { window.panel.set('start', 10); });
  ok(!(await page.isVisible('#fixed')), 'and the note goes when the run starts again');

  /* ── Play at 4x ── */
  await page.evaluate(() => { window.panel.set('randomness', true); window.panel.set('soot', 0); window.ns.reset(); window.loop.setSpeed(4); });
  eq(await page.textContent('#speed'), '4x', 'the speed reads 4x');
  await page.click('#play');
  eq(await page.textContent('#play'), 'Pause', 'Play becomes Pause');
  await page.waitForFunction(() => window.ns.state.gen >= 2, null, { timeout: 8000 }).catch(() => {});
  await page.click('#play');
  const genPlayed = await page.evaluate(() => window.ns.state.gen);
  ok(genPlayed >= 2, `playing at 4x ran generations (${genPlayed})`);
  eq(await page.textContent('#play'), 'Play', 'and Pause stops it');
  ok(/^Paused\. Generation \d+: /.test(await last()), 'and the pause is announced');
  await page.evaluate(() => window.loop.setSpeed(1));

  /* ── reduced motion: no fade, no dip ── */
  await page.evaluate(() => window.ns.reset());
  await page.click('#step');
  eq(await page.evaluate(() => [getComputedStyle(document.querySelector('.ns-taken')).animationName, getComputedStyle(document.querySelector('.ns-bird')).animationName]), ['ns-fade', 'ns-dip'], 'with motion, the taken moths fade and the bird dips');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => window.ns.refresh());
  eq(await page.evaluate(() => [getComputedStyle(document.querySelector('.ns-taken')).animationName, getComputedStyle(document.querySelector('.ns-bird')).animationName, getComputedStyle(document.querySelector('.ns-taken')).opacity]), ['none', 'none', '0.3'], 'reduced motion: no fade and no dip; the taken moths are already faded');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  /* ── population size ── */
  await page.evaluate(() => window.panel.set('size', 500));
  eq((await counts()).moths, 200, '500 moths: 200 drawn');
  eq(await page.textContent('#each'), 'Showing 200 of 500 moths: each moth in the picture stands for 2.5 moths.', 'and the note says each stands for 2.5');
  ok(/^Starting again\./.test(await last()), 'changing the size starts again and says so');
  await page.evaluate(() => window.panel.set('size', 20));
  eq(await counts(), { moths: 20, dark: 2, rings: 0, takenDark: 0, bird: 0, points: 1 }, '20 moths: all 20 drawn, 2 dark');
  ok(!(await page.isVisible('#each')), 'and no note');
  await page.evaluate(() => { window.panel.set('size', 200); window.panel.set('start', 50); });
  eq((await counts()).dark, 100, 'starting at 50% dark: 100 of 200 dark');
  await page.evaluate(() => window.panel.set('start', 10));

  /* ── snapshot, fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout holds, for every state it draws ── */
  const STATES = [];
  for (const soot of [0, 50, 100]) for (const N of [20, 200, 500]) for (const gens of [0, 1, 9, 10, 11, 49, 51, 99, 150]) for (const extra of [0, 1, 2]) {
    if (gens === 0 && extra === 2) continue;
    STATES.push({ soot, N, phases: gens * 3 + extra });
  }
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ STATES, w }) => {
      const svg = document.getElementById('svg'), side = document.getElementById('panel'), g = window.ns.geometry;
      const bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      let lastKey = '';
      for (const st of STATES) {
        const key = st.soot + ':' + st.N;
        if (key !== lastKey || window.ns.state.gen * 3 > st.phases) {
          window.panel.set('soot', st.soot, { silent: true }); window.ns.state.s = st.soot / 100;
          window.panel.set('size', st.N, { silent: true }); window.ns.state.N = st.N;
          window.ns.reset(); lastKey = key;
        }
        let done = window.ns.state.gen * 3 + (window.ns.state.phase === 'predation' ? 1 : window.ns.state.phase === 'survivors' ? 2 : 0);
        while (done < st.phases) { window.ns.stepPhase(); done++; }
        window.ns.refresh();
        const tag = `bark ${st.soot}% N ${st.N} gen ${window.ns.state.gen} ${window.ns.state.phase || 'ready'}`;
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const box = (x0, y0, x1, y1) => ({ left: sr.left + x0 * k, top: sr.top + y0 * k, right: sr.left + x1 * k, bottom: sr.top + y1 * k });
        const tile = box(g.TX, g.TY, g.TX + g.TW, g.TY + g.TH);
        const chartPart = box(g.TX + g.TW + 8, 0, 900, g.STRIP_Y - 4);
        const stripPart = box(0, g.STRIP_Y - 4, 900, 600);
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length)
          .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          const part = x.t.closest('#strip') ? stripPart : chartPart;
          if (!inside(x.r, part, 0.5)) bad.push(tag + ': outside its part: ' + x.s);
          if (hit(x.r, tile)) bad.push(tag + ': a text on the bark: ' + x.s);
          if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        /* each phase name inside its box, the boxes apart, all inside the picture */
        const boxes = [...svg.querySelectorAll('.ns-phase')].map(p => ({ s: p.textContent, b: p.querySelector('rect').getBoundingClientRect(), t: p.querySelector('text').getBoundingClientRect() }));
        boxes.forEach(p => { if (!inside(p.t, p.b, 0)) bad.push(tag + ': a phase name outside its box: ' + p.s); if (!inside(p.b, sr, 0.5)) bad.push(tag + ': a phase box outside the picture: ' + p.s); });
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i].b, boxes[j].b)) bad.push(tag + ': phase boxes overlap: ' + boxes[i].s + ' / ' + boxes[j].s);
        const genText = svg.querySelector('[data-text="gen"]').getBoundingClientRect();
        boxes.forEach(p => { if (hit(genText, p.b)) bad.push(tag + ': the generation overlaps a phase box: ' + p.s); });
        /* the moths on the bark; no ring on a text */
        svg.querySelectorAll('#moths .ns-moth').forEach(m => { if (!inside(m.getBoundingClientRect(), tile, 0.5)) bad.push(tag + ': a moth off the bark'); });
        svg.querySelectorAll('#moths .ns-ring-under').forEach(r => { const rr = r.getBoundingClientRect(); if (!inside(rr, sr, 0.5)) bad.push(tag + ': a ring outside the picture'); texts.forEach(x => { if (hit(rr, x.r)) bad.push(tag + ': a ring on a text: ' + x.s); }); });
        /* the chart line and its points inside the chart */
        const plot = box(g.CX0 - 8, g.CY0 - 8, g.CX1 + 8, g.CY1 + 8);
        svg.querySelectorAll('#plot circle, #nsLine').forEach(n => { if (!inside(n.getBoundingClientRect(), plot, 0.5)) bad.push(tag + ': the chart line leaves the chart'); });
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
    eq(res.slice(0, 12), [], `${w}x${h}: every text inside its part, none overlapping, every moth on the bark, for all ${STATES.length} states (${res.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  await page.evaluate(() => { window.panel.set('soot', 0, { silent: true }); window.ns.state.s = 0; window.panel.set('size', 200, { silent: true }); window.ns.state.N = 200; window.ns.reset(); });

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const n of [0, 1, 2, 3, 60]) {
    await page.evaluate(n => { window.ns.reset(); for (let i = 0; i < n; i++) window.ns.stepPhase(); window.ns.refresh(); }, n);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, after ${n} steps: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.ns.reset());

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.click('#step');
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  ok(!/\b(adapts?|adapted|chooses?|chose|needs? to|tries|tried|turns? dark|turns? light|fitter|better species)\b/i.test(await page.evaluate(() => document.body.innerText + ' ' + document.title + ' ' + document.querySelector('meta[name=description]').content)), 'no text on the page says a moth adapts, chooses, needs to, tries or turns a colour, or ranks a fitter species');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.ns.stepPhase(); window.ns.stepPhase(); window.ns.stepPhase(); window.ns.stepPhase(); window.ns.refresh(); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-natural-selection: ${passed} passed, ${failed} FAILED` : `smoke-natural-selection: ${passed} passed`);
process.exit(failed ? 1 : 0);
