// smoke-ns-finches.mjs — 146 Natural Selection in a real browser, S10 part 2 (AI-275): the finch beaks.
//
//   node Tools/natural-selection/test/smoke-ns-finches.mjs   (npm run test:natural-selection-finches)
//
// What it holds: the Example choice switches to Finch beaks and back (the moths' run comes back as it was seeded);
// the finch readouts and controls at the spec's defaults (seed hardness 40%, best beak 9.0 mm, 200 finches, parent to
// child 0.3 mm); Step shows the three phase labels, Starvation / Survivors / Reproduction, each announced, with the
// died birds the faded tops of the bars and then gone; THE CHART PLOTS EXACTLY THE MODEL'S VALUES (each point is the
// mean of that generation's beaks, which the suite recomputes from the seed with SelectionModel's own functions, and
// each point's y is that mean on the 6-14 mm axis); the histogram counts every bird; a seeded run replays after Reset
// and New random run gives another; hard seeds push the mean beak deeper and soft seeds shallower; a run where no finch
// survives stops and says so; reduced motion stops the fade. The part 1 verifier's two carry-overs: the dark moth's
// outline is a dark shade and the light moth's a light one (camouflage), and with reduced motion the bird is drawn
// still during Predation. THE LAYOUT, for finch states (hardness 0, 40 and 100%, 20, 200 and 500 finches, every phase,
// generations 0 to 150) at 1280x720, 1920x1080 and 1024x768: every SVG text inside the picture, the tile's texts
// inside the tile, the chart's right of it, the strip's below, none overlapping, each phase name inside its box, every
// bar inside the tile; at 1280x720 every stage text and readout 24 px or more as drawn. At 360 px wide the page does
// not scroll sideways. Axe clean in both themes with finches showing, nothing stored, nothing offsite. Run it again
// with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 9354.
/* global SelectionModel -- the page's model global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9354;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/146-natural-selection.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['fgen', 'fphase', 'fmean', 'fbest', 'fsurv', 'fseeds'];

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

  /* ── the carry-overs from part 1, on the moths ── */
  const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  await page.evaluate(() => window.ns.setSeed(2026));
  const mothInk = await page.evaluate(() => ['1', '0'].map(d => { const p = document.querySelector(`#moths .ns-moth[data-dark="${d}"] path`); return [p.getAttribute('fill'), p.getAttribute('stroke')]; }));
  ok(lum(mothInk[0][1]) < 0.08, `a dark moth's outline is a dark shade, so it does not stand out on sooty bark (${mothInk[0][1]})`);
  ok(lum(mothInk[1][1]) > 0.3, `a light moth's outline is a light shade, so it does not stand out on clean bark (${mothInk[1][1]})`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#step');
  eq(await page.evaluate(() => [document.querySelectorAll('[data-bird]').length, getComputedStyle(document.querySelector('.ns-bird')).animationName]), [1, 'none'], 'reduced motion: during Predation the bird is drawn, still (as the page header now says)');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  /* ── switch to the finches ── */
  await page.click('[data-sim-control="example"] input[value="finches"]');
  await settle(page, 100);
  ok(/^Finch beaks\. Generation 0: mean beak depth \d+\.\d\d mm\. Seeds: 40% hard, best beak 9\.0 mm\. 200 finches\.$/.test(await last()), 'switching is announced: ' + await last());
  await page.evaluate(() => window.ns.setSeed(31));
  const m0 = await page.evaluate(() => SelectionModel.mm2(SelectionModel.mean(window.ns.state.beaks)));
  eq(await readAll(), ['0', 'Ready', m0 + ' mm', '9.0 mm', '—', '40% hard'], 'the finch readouts at the start');
  ok(Math.abs(Number(m0) - 9) < 0.25, `generation 0 is drawn from N(9.0, 1.0): mean ${m0} mm`);
  eq(await page.evaluate(() => window.fpanel.values()), { hardness: 40, fsize: 200, vary: 0.3 }, 'the finch controls at the spec’s defaults');
  eq(await page.evaluate(() => [document.getElementById('outs').hidden, document.getElementById('ctl').hidden, document.getElementById('fouts').hidden, document.getElementById('fctl').hidden]), [true, true, false, false], 'the moth readouts and controls are hidden, the finch ones shown');
  ok(await page.isVisible('#chance'), 'the chance line shows (the finches are always chance)');
  eq(await page.textContent('#advantage'), 'On these seeds, finches with beaks near 9.0 mm get the most food, so they survive more often.', 'the side says which beak does best');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ns-phase')].map(g => g.textContent)), ['Starvation', 'Survivors', 'Reproduction'], 'the strip names the finch phases');
  eq(await page.evaluate(() => [document.querySelector('[data-text="title"]').textContent, document.querySelector('[data-text="bark"]').textContent, [...document.querySelectorAll('[data-text="ytick"]')].map(t => t.textContent)]), ['Mean beak (mm)', 'Seeds', ['6', '8', '10', '12', '14']], 'the chart is the mean beak, 6 to 14 mm, with a Seeds strip');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ns-head')].map(h => h.getAttribute('data-beak'))), ['6', '8', '10', '12', '14'], 'a row of five beak silhouettes, 6 to 14 mm');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ns-head path')].map(p => Math.round(p.getBBox().height))), [16, 21, 26, 31, 36], 'each beak is drawn as deep as the depth it stands for (2.6 px a mm)');
  eq(await page.evaluate(() => [document.querySelectorAll('#moths .ns-moth').length, getComputedStyle(document.getElementById('bark')).display, getComputedStyle(document.getElementById('finch')).display]), [0, 'none', 'inline'], 'no moth and no bark drawn; the finch tile shown');
  const barSum = () => page.evaluate(() => [...document.querySelectorAll('#bars .ns-bar:not(.ns-taken)')].reduce((a, r) => a + Math.round(parseFloat(r.getAttribute('height')) / ((window.ns.geometry.AXIS_Y - window.ns.geometry.PLOT_TOP) / Math.max(Math.round(0.2 * window.ns.state.beaks.length), ...SelectionModel.histogram(window.ns.state.beaks), 1))), 0));
  eq(await barSum(), 200, 'the histogram bars count all 200 finches');
  ok(/^A row of finch beaks over a histogram of beak depth, and a chart of the mean beak depth\. Generation 0: mean beak depth/.test(await page.getAttribute('#svg', 'aria-label')), 'the picture describes itself');

  /* ── Step shows the three phase labels ── */
  await page.click('#step');
  eq(await onPhase(), ['predation:Starvation'], 'Step 1: Starvation is filled');
  eq(await readout('fphase'), 'Starvation', 'and the Phase readout says Starvation');
  const st = await page.evaluate(() => window.ns.state.starved);
  eq(await last(), `Starvation: ${st.died} of the 200 finches did not get enough food from these seeds and died.`, 'and it is announced');
  eq(await page.evaluate(() => [...document.querySelectorAll('#bars .ns-taken')].reduce((a, r) => a + Number(r.getAttribute('data-died')), 0)), st.died, 'the faded tops of the bars are the birds that died');
  eq(await readout('fsurv'), (Math.round(st.survivors.length / 200 * 1000) / 10).toFixed(1) + '%', 'the share that survived');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#bars .ns-taken')).animationName), 'ns-fade', 'with motion the dying birds fade');
  await page.click('#step');
  eq(await onPhase(), ['survivors:Survivors'], 'Step 2: Survivors is filled');
  eq(await page.evaluate(() => document.querySelectorAll('#bars .ns-taken').length), 0, 'the dead are gone from the bars');
  ok(/^Survivors: \d+ finches are left to breed\. Their mean beak depth is \d+\.\d\d mm\.$/.test(await last()), 'and it is announced: ' + await last());
  await page.click('#step');
  eq(await onPhase(), ['reproduction:Reproduction'], 'Step 3: Reproduction is filled');
  eq(await readout('fgen'), '1', 'generation 1');
  eq(await barSum(), 200, 'the young refill the population to 200');
  ok(/^Generation 1: mean beak depth \d+\.\d\d mm\. Reproduction: the survivors’ young are generation 1, mean beak depth \d+\.\d\d mm\.$/.test(await last()), '"Generation 1: mean beak depth N mm." is announced: ' + await last());
  await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await page.keyboard.press('.');
  eq(await onPhase(), ['predation:Starvation'], 'the "." key steps too');

  /* ── the chart plots exactly the model's values; a seeded run replays ── */
  const runOf = (gens) => page.evaluate(gens => { while (window.ns.state.gen < gens) window.ns.stepPhase(); window.ns.refresh(); return window.ns.rec.data().map(d => d.vals.mean); }, gens);
  await page.evaluate(() => { window.fpanel.set('hardness', 80); window.ns.setSeed(4242); });
  const a = await runOf(15);
  const model = await page.evaluate(() => {
    const M = SelectionModel, rng = (g, tag) => Grouping.rng('4242:' + g + ':' + tag);
    let b = M.founders(200, rng(0, 'founders')); const out = [M.mean(b)];
    for (let g = 0; g < 15; g++) { const s = M.starve(b, 0.8, rng(g, 'starve')); b = M.breed(s.survivors, 200, 0.3, rng(g, 'young')); out.push(M.mean(b)); }
    return out;
  });
  eq(a, model, 'every chart value is the mean of that generation, as the model computes it from the seed');
  const pts = await page.evaluate(() => document.getElementById('nsLine').getAttribute('points').split(' ').map(p => p.split(',').map(Number)));
  const g = await page.evaluate(() => window.ns.geometry);
  ok(pts.length === 16 && pts.every(([x, y], i) => Math.abs(y - Math.round((g.CY1 - (g.CY1 - g.CY0) * (model[i] - 6) / 8) * 10) / 10) < 0.01 && Math.abs(x - Math.round((g.CX0 + (g.CX1 - g.CX0) * i / 20) * 10) / 10) < 0.01), 'and each point is drawn at that generation and that mean on the 6-14 mm axis');
  eq(await page.evaluate(() => document.querySelectorAll('#nsBest').length), 1, 'the best beak is dashed on the chart');
  ok(a[15] > a[0] + 1, `hard seeds (80%, best 11 mm): the mean beak gets deeper (${a[0].toFixed(2)} to ${a[15].toFixed(2)} mm)`);
  await page.click('#reset');
  eq(await runOf(15), a, 'the same seed replays the same run after Reset');
  await page.click('#newrun');
  ok(JSON.stringify(await runOf(15)) !== JSON.stringify(a), 'New random run gives another run');
  await page.evaluate(() => { window.fpanel.set('hardness', 0); window.ns.reset(); });
  const soft = await runOf(12);
  ok(soft[12] < soft[0] - 1, `soft seeds (best 7 mm): the mean beak gets shallower (${soft[0].toFixed(2)} to ${soft[12].toFixed(2)} mm)`);
  eq(await readout('fbest'), '7.0 mm', 'the best beak on the softest seeds is 7.0 mm');

  /* ── no survivors: the run stops and says so ── */
  await page.evaluate(() => { window.fpanel.set('fsize', 20); window.fpanel.set('hardness', 100); window.ns.reset(); window.ns.state.beaks = window.ns.state.beaks.map(() => 1); window.ns.refresh(); });
  for (let i = 0; i < 3; i++) await page.click('#step');
  eq([await page.isVisible('#fixed'), await page.textContent('#fixed'), await last()], [true, 'No finch survived, so there are no young: this run is over. Press Reset or New random run to start again.', 'No finch survived, so there are no young: this run is over. Press Reset or New random run to start again.'], 'when no finch survives the run stops and says so');
  eq(await readout('fgen'), '0', 'and no generation is added');
  await page.evaluate(() => { window.fpanel.set('fsize', 200); window.fpanel.set('hardness', 40); });
  ok(!(await page.isVisible('#fixed')), 'starting again clears the note');

  /* ── reduced motion ── */
  await page.click('#step');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => window.ns.refresh());
  eq(await page.evaluate(() => [getComputedStyle(document.querySelector('#bars .ns-taken')).animationName, getComputedStyle(document.querySelector('#bars .ns-taken')).opacity]), ['none', '0.3'], 'reduced motion: no fade; the dying birds are already faded');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  /* ── back to the moths ── */
  await page.click('[data-sim-control="example"] input[value="moths"]');
  eq(await page.evaluate(() => [document.querySelectorAll('#moths .ns-moth').length, document.querySelector('[data-text="title"]').textContent, document.querySelector('.ns-phase').textContent, document.getElementById('fouts').hidden]), [200, 'Dark moths (%)', 'Predation', true], 'back to Moths: 200 moths, the dark-moth chart, Predation, the finch readouts hidden');
  await page.click('[data-sim-control="example"] input[value="finches"]');

  /* ── snapshot ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800, 'the snapshot is the whole stage: ' + shot);

  /* ── the layout holds, for every finch state it draws ── */
  const STATES = [];
  for (const hard of [0, 40, 100]) for (const N of [20, 200, 500]) for (const gens of [0, 1, 9, 10, 11, 49, 51, 99, 150]) for (const extra of [0, 1, 2]) {
    if (gens === 0 && extra === 2) continue;
    STATES.push({ hard, N, phases: gens * 3 + extra });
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
        const key = st.hard + ':' + st.N;
        if (key !== lastKey || window.ns.state.gen * 3 > st.phases || window.ns.state.over) {
          window.fpanel.set('hardness', st.hard, { silent: true }); window.ns.state.H = st.hard / 100;
          window.fpanel.set('fsize', st.N, { silent: true }); window.ns.state.Nf = st.N;
          window.ns.reset(); lastKey = key;
        }
        let done = window.ns.state.gen * 3 + (window.ns.state.phase === 'predation' ? 1 : window.ns.state.phase === 'survivors' ? 2 : 0);
        let guard = 0;
        while (done < st.phases && !window.ns.state.over && guard++ < 1000) { window.ns.stepPhase(); done = window.ns.state.gen * 3 + (window.ns.state.phase === 'predation' ? 1 : window.ns.state.phase === 'survivors' ? 2 : 0); }
        window.ns.refresh();
        const tag = `hardness ${st.hard}% N ${st.N} gen ${window.ns.state.gen} ${window.ns.state.phase || 'ready'}`;
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const box = (x0, y0, x1, y1) => ({ left: sr.left + x0 * k, top: sr.top + y0 * k, right: sr.left + x1 * k, bottom: sr.top + y1 * k });
        const tile = box(g.TX, g.TY, g.TX + g.TW, g.TY + g.TH);
        const chartPart = box(g.TX + g.TW + 8, 0, 900, g.STRIP_Y - 4);
        const stripPart = box(0, g.STRIP_Y - 4, 900, 600);
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length)
          .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          const inTile = !!x.t.closest('#finch');
          const part = inTile ? tile : x.t.closest('#strip') ? stripPart : chartPart;
          if (!inside(x.r, part, 0.5)) bad.push(tag + ': outside its part: ' + x.s);
          if (!inTile && hit(x.r, tile)) bad.push(tag + ': a chart or strip text on the tile: ' + x.s);
          if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        const boxes = [...svg.querySelectorAll('.ns-phase')].map(p => ({ s: p.textContent, b: p.querySelector('rect').getBoundingClientRect(), t: p.querySelector('text').getBoundingClientRect() }));
        boxes.forEach(p => { if (!inside(p.t, p.b, 0)) bad.push(tag + ': a phase name outside its box: ' + p.s); if (!inside(p.b, sr, 0.5)) bad.push(tag + ': a phase box outside the picture: ' + p.s); });
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i].b, boxes[j].b)) bad.push(tag + ': phase boxes overlap: ' + boxes[i].s + ' / ' + boxes[j].s);
        const genText = svg.querySelector('[data-text="gen"]').getBoundingClientRect();
        boxes.forEach(p => { if (hit(genText, p.b)) bad.push(tag + ': the generation overlaps a phase box: ' + p.s); });
        /* the bars and the heads in the tile, under the best-beak label and clear of the tile's texts */
        const best = svg.querySelector('[data-text="best"]').getBoundingClientRect();
        svg.querySelectorAll('#bars rect, .ns-head').forEach(n => {
          const r = n.getBoundingClientRect();
          if (!inside(r, tile, 0.5)) bad.push(tag + ': a bar or a head off the tile');
          texts.forEach(x => { if (x.t.closest('#finch') && hit(r, x.r)) bad.push(tag + ': a bar or a head on a text: ' + x.s); });
        });
        if (!inside(best, tile, 0.5)) bad.push(tag + ': the best-beak label off the tile');
        const plot = box(g.CX0 - 8, g.CY0 - 8, g.CX1 + 8, g.CY1 + 8);
        svg.querySelectorAll('#plot circle, #nsLine, #nsBest').forEach(n => { if (!inside(n.getBoundingClientRect(), plot, 0.5)) bad.push(tag + ': the chart line leaves the chart'); });
        if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
        const pr = side.getBoundingClientRect();
        const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          const pe = nd.parentElement;
          if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
        }
        if (w === 1280) [...document.querySelectorAll('#fouts dt, #fouts dd')].forEach(e2 => { const px = parseFloat(getComputedStyle(e2).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
        if (bad.length > 40) break;
      }
      return bad;
    }, { STATES, w });
    eq(res.slice(0, 12), [], `${w}x${h}: every text inside its part, none overlapping, every bar on the tile, for all ${STATES.length} finch states (${res.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  await page.evaluate(() => { window.fpanel.set('hardness', 40, { silent: true }); window.ns.state.H = 0.4; window.fpanel.set('fsize', 200, { silent: true }); window.ns.state.Nf = 200; window.ns.reset(); });

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const n of [0, 1, 2, 3, 60]) {
    await page.evaluate(n => { window.ns.reset(); for (let i = 0; i < n; i++) window.ns.stepPhase(); window.ns.refresh(); }, n);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, finches, after ${n} steps: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.ns.reset());

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.click('#step');
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the finches (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  ok(!/\b(adapts?|adapted|chooses?|chose|needs? to|tries|tried|turns? dark|turns? light|fitter|better species)\b/i.test(await page.evaluate(() => document.body.innerText)), 'no text says a bird adapts, chooses, needs to or tries, or ranks a fitter species');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  await page.click('[data-sim-control="example"] input[value="finches"]');
  await page.evaluate(() => { for (let i = 0; i < 4; i++) window.ns.stepPhase(); window.ns.refresh(); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the finches (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-ns-finches: ${passed} passed, ${failed} FAILED` : `smoke-ns-finches: ${passed} passed`);
process.exit(failed ? 1 : 0);
