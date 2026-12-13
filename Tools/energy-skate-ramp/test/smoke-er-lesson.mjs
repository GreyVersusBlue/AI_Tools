// smoke-er-lesson.mjs — 144 Energy Skate Ramp's part 3 in a real browser (S17 part 3, AI-287): draw your own, the
// energy plot, the presets, the share link and the printed sheet.
//
//   node Tools/energy-skate-ramp/test/smoke-er-lesson.mjs   (npm run test:er-lesson-smoke)
//
// What it holds. Draw your own: choosing it shows six focusable points (two-axis drag handles) and the help line;
// a pointer drag of a point reshapes the track the skater runs on, and the picture does not move under the pointer;
// the arrow keys move a point 0.1 m; a drag into a sharp hump stops where the track still keeps the skater on and the
// page says why; a run on a drawn track keeps its total within 0.5 percent. The plot: off by default; on, a canvas
// of the potential, kinetic and thermal energy fed by one recorder (a sample each 1/30 s of a run, Step included),
// drawn in the three bar colours, its values the model's; under reduced motion it shows the whole run. Presets: the
// six set the track, place, friction and mass and say their sentence; "Flat run with friction" stops 10 m along the
// flat, "Hill: not high enough" turns back before the hilltop; a setting changed by hand clears the sentence. Share:
// the link carries every setting and a drawn track's points, opens paused as sent; a junk link opens clamped; a drawn
// track that would throw the skater off, a link of another schema and a markup-laden one are refused or inert. Print:
// one page in the preview and in Chromium's PDF for every preset and a drawn track, light and dark; five points A to
// E on the picture, the five-row table, the formulas, three blank bar charts, claim, evidence and reasoning. Layout:
// at 1280x720, 1920x1080 and 1024x768 every stage word (marks, points' track, plot) is inside its place and none
// overlap, and at 1280x720 every stage word is 24 px or more as drawn (the part 2 verifier's carry-over: ticks, the
// note and "h = 0" were 17 to 19 px); at 360 px nothing scrolls sideways. Axe clean light and dark with the plot and
// the points showing; nothing stored; nothing offsite. Run it once more with FONTCONFIG_FILE pointing at a
// DejaVu-only fonts.conf (as CI renders). Exits 1 on any failure.
//
// Port 9402.
/* global RampModel -- the page's global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9402;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/144-energy-skate-ramp.html';
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, t) => Math.abs(a - b) <= t;
const PRESETS = ['halfpipe', 'double', 'friction', 'moon', 'flat', 'hill'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 400);
  const choose = (id, v) => page.check(`[data-sim-control="${id}"] input[value="${v}"]`);
  const pt = i => page.evaluate(i => window.er.state.drawn[i].slice(), i);

  /* ── draw your own ── */
  eq(await page.evaluate(() => [document.getElementById('points').style.display, document.getElementById('drawHelp').hidden]), ['none', true], 'the points are hidden on a shipped track');
  await choose('track', 'custom');
  await settle(page, 100);
  eq(await page.evaluate(() => [window.er.trackId, document.querySelectorAll('#points [data-point]').length, document.getElementById('drawHelp').hidden]), ['custom', 6, false], 'Draw your own shows six points and the help line');
  eq(await page.evaluate(() => [...document.querySelectorAll('#points [data-point]')].map(g => [g.getAttribute('tabindex'), g.getAttribute('aria-roledescription')])),
    Array(6).fill(['0', 'draggable']), 'each point is a focusable two-axis handle');
  eq(await page.evaluate(() => window.er.state.drawn), [[0, 4], [3, 0.5], [6, 0], [9, 0.3], [12, 1.5], [14, 4]], 'it starts from the default drawn track');
  ok(/^Draw your own\. Drag the six round points/.test(await page.evaluate(() => window.live.last())), 'and says how to draw');
  const geo0 = await page.evaluate(() => [window.er.geometry.K, window.er.geometry.GY]);
  /* pointer drag point 5 (12, 1.5) down to about (12, 0.8) */
  const scr = await page.evaluate(() => {
    const svg = document.getElementById('svg'), r = svg.getBoundingClientRect(), k = r.width / 900, er = window.er;
    const at = (x, y) => [r.left + er.px(x) * k, r.top + er.py(y) * k];
    return { from: at(12, 1.5), to: at(12, 0.8) };
  });
  await page.mouse.move(...scr.from); await page.mouse.down();
  await page.mouse.move(scr.to[0], scr.to[1], { steps: 8 }); await page.mouse.up();
  await settle(page, 100);
  eq(await pt(4), [12, 0.8], 'a pointer drag moves point 5 to 0.8 m');
  eq(await page.evaluate(() => [window.er.track.y(12), window.er.geometry.K, window.er.geometry.GY]), [0.8, ...geo0], 'the track runs through it, and the picture did not move under the pointer');
  await page.focus('#points [data-point="2"]');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight');
  eq(await pt(2), [6.1, 0.1], 'arrow keys move a point 0.1 m up and 0.1 m along');
  ok(/^Point 3 of 6: 6\.1 m along, 0\.1 m high\./.test(await page.evaluate(() => document.querySelector('#points [data-point="2"]').getAttribute('aria-valuetext') || window.live.last())), 'and it says where the point is');
  /* drag point 4 high into a hump: it stops short and says why */
  await page.evaluate(() => window.er.movePoint(3, 9, 3.5));
  const hump = await page.evaluate(() => [window.er.state.drawn[3][1], RampModel.keepsOn(window.er.track).ok, window.live.last()]);
  ok(hump[0] < 3.5 && hump[1] && /a sharper bend would throw a fast skater off the track/.test(hump[2]), `a point dragged into a sharp hump stops at ${hump[0]} m, the track still keeps the skater on, and the page says why`);
  /* a run on the drawn track */
  await page.evaluate(() => { window.er.setStart(0); window.loop.step(480 * 6); });
  ok(Math.abs(await page.evaluate(() => window.er.now().drift)) < 0.5, 'six seconds on the drawn track: the total moves under 0.5 percent');
  await page.evaluate(() => window.er.setTrack('halfpipe'));
  await choose('track', 'custom');
  eq(await pt(3), [9, hump[0]], 'the drawn track is kept while another track is shown');

  /* ── the plot ── */
  eq(await page.evaluate(() => document.getElementById('plot').hidden), true, 'the plot is off at first');
  await page.click('[data-sim-control="plot"] input');
  await page.evaluate(() => { window.er.setStart(0); window.loop.step(480 * 3); });
  const pl = await page.evaluate(() => {
    const c = document.getElementById('plot'), d = window.rec.data(), last = d[d.length - 1], s = window.er.now();
    const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let ink = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) ink++;
    return { hidden: c.hidden, n: d.length, t0: d[0].t, tl: last.t, keys: Object.keys(last.vals), same: [last.vals.pe, last.vals.ke, last.vals.eth].map((v, i) => Math.abs(v - [s.pe, s.ke, s.eth][i]) < 1e-6), ink, label: c.getAttribute('aria-label') };
  });
  ok(!pl.hidden && pl.n >= 85 && pl.t0 === 0 && near(pl.tl, 3, 1 / 30), `on, it records a sample each 1/30 s of a Step run (${pl.n} to ${pl.tl.toFixed(3)} s)`);
  eq([pl.keys, pl.same], [['pe', 'ke', 'eth'], [true, true, true]], 'of the potential, kinetic and thermal energy, the model\'s values');
  ok(pl.ink > 2000 && /potential, kinetic and thermal energy/.test(pl.label), 'and draws them, with a name that says what it shows');
  eq(await page.evaluate(() => window.graph.range().x0), 0, 'it shows the first 10 s from 0');
  await page.evaluate(() => window.er.setStart(1));
  eq(await page.evaluate(() => window.rec.data().length), 1, 'a new start clears it');

  /* ── presets ── */
  const opts = await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(1).map(o => o.value));
  eq(opts, PRESETS, '"Start from" lists the six presets');
  for (const id of PRESETS) {
    await page.selectOption('#preset', id);
    const st = await page.evaluate(() => [window.er.trackId, window.er.state.place, window.er.run.mu, window.er.run.m, window.panel.values(), document.getElementById('presetSay').textContent, window.loop.running, document.getElementById('preset').value]);
    const p = await page.evaluate(id => RampModel.presetById(id), id);
    eq([st[0], st[1], st[2], st[3]], [p.track, p.place, p.mu, p.m], `${id}: the track, place, friction and mass`);
    eq([st[4].track, st[4].place, st[4].mu, st[4].mass], [p.track, p.place, p.mu, p.m], `${id}: and the controls show them`);
    eq([st[5], st[6], st[7]], [p.say, false, ''], `${id}: its sentence, paused, the list back on "A setup…"`);
  }
  await page.selectOption('#preset', 'flat');
  await page.evaluate(() => window.loop.step(480 * 12));
  const fl = await page.evaluate(() => [window.er.now().x - window.er.track.lowest.xFrom, window.er.run.stuck]);
  ok(near(fl[0], 10, 0.05) && fl[1], `Flat run with friction stops 10 m along the flat (${fl[0].toFixed(3)})`);
  await page.selectOption('#preset', 'hill');
  const far = await page.evaluate(() => { let m = 0; for (let i = 0; i < 120; i++) { window.loop.step(48); m = Math.max(m, window.er.now().x); } return m; });
  ok(far < 5.6, `Hill: not high enough turns back before the hilltop (furthest x ${far.toFixed(2)})`);
  await page.selectOption('#preset', 'moon');
  await page.click('[data-sim-control="show"] input');
  eq(await page.evaluate(() => document.getElementById('presetSay').hidden), true, 'a setting changed by hand clears the sentence');
  await page.click('[data-sim-control="show"] input');

  /* ── share ── */
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  await choose('track', 'custom');
  await page.evaluate(() => { window.er.movePoint(1, 3, 1.1); window.er.setStart(0.2); window.er.setRefBelow(0.5); });
  await page.selectOption('#preset', '').catch(() => {});
  await choose('place', 'mars');
  await page.evaluate(() => { window.panel.set('mu', 0.07); window.panel.set('mass', 65); });
  const payload = await page.evaluate(() => window.simState.payload());
  const drawnText = await page.evaluate(() => RampModel.pointsText(window.er.state.drawn));
  eq(payload.values, { track: 'custom', place: 'mars', mu: 0.07, mass: 65, start: 0.2, ref: 0.5, show: true, plot: true, points: drawnText },
    'the link carries the track and its points, the place, friction, mass, start, h = 0 line and the two Show choices');
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.simState.payload().values), payload.values, 'a shared setup opens as sent');
  eq(await sp.evaluate(() => [window.loop.running, window.loop.time, window.er.now().x, document.getElementById('plot').hidden, document.getElementById('shareNote').textContent]),
    [false, 0, 0.2, false, 'Opened a shared setup.'], 'paused at its start, the plot showing, and it says so');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { track: 'rampflat', place: 'pluto', mu: 4, mass: 7, start: 99, ref: -3, show: 'no', plot: 'yes' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.simState.payload().values), { track: 'rampflat', place: 'earth', mu: 0.3, mass: 20, start: 18, ref: 0, show: true, plot: false },
    'a junk link opens clamped: Earth, friction 0.3, 20 kg, the far end, h = 0 at the bottom');
  const before = await sp.evaluate(() => window.simState.payload().values);
  await sp.goto(BASE + await linkFor({ schema: 1, values: { track: 'custom', points: '0,5 2.5,1 5.5,0 8,0.6 10.5,0 14,4' } }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.er.trackId), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], ['halfpipe', true],
    'a drawn track that would throw the skater off is refused, and the page says so');
  eq(await sp.textContent('#shareNote'), 'That shared setup could not be opened: its drawn track bends too sharply, and a fast skater would fly off it. The page is as it was.',
    'with the real reason, not "it may have been cut short" (ML-85)');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { track: 'custom', points: '0,5 2.5,1' } }));
  await settle(sp, 300);
  ok(/six points of its drawn track could not be read/.test(await sp.textContent('#shareNote')), 'a drawn track whose points cannot be read says that');
  await sp.goto(BASE + await linkFor({ schema: 9, values: before }));
  await settle(sp, 300);
  ok(/cut short/.test(await sp.textContent('#shareNote')), 'and a link refused for another reason still gets share.js\'s own sentence');
  await sp.goto(BASE + await linkFor({ schema: 9, values: before }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.er.trackId), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], ['halfpipe', true], 'a link of another schema is refused');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { track: '<img src=x onerror=window.__pwned=1>', place: '<b>moon</b>', points: '<svg onload=window.__pwned=1>' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.er.trackId, window.er.state.place, !!window.__pwned, document.querySelectorAll('img[src="x"], b, svg[onload]').length]), ['halfpipe', 'earth', false, 0], 'a link with markup in it is inert');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── print: one page for every preset and a drawn track, light and dark ── */
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
      await page.reload(); await settle(page, 300);
    }
    for (const id of [...PRESETS, 'custom']) {
      if (id === 'custom') { await choose('track', 'custom'); await page.evaluate(() => window.er.movePoint(3, 9, 0.8)); }
      else await page.selectOption('#preset', id);
      await page.evaluate(() => window.loop.step(480));
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status')?.textContent || ''), null, { timeout: 8000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `${theme}, ${id}: the print preview is one page`);
      await page.click('.pk-preview-close');
      await page.emulateMedia({ media: 'print' });
      eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, `${theme}, ${id}: Chromium prints one page, as the preview said`);
      const sh = await page.evaluate(() => {
        const a = document.getElementById('printArea'), pic = a.querySelector('.sim-sheet-picture svg');
        const marks = [...pic.querySelectorAll('[data-mark]')];
        const rs = marks.map(m => m.getBoundingClientRect()), box = pic.getBoundingClientRect();
        let clash = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i].left < rs[j].right && rs[i].right > rs[j].left && rs[i].top < rs[j].bottom && rs[i].bottom > rs[j].top) clash++;
        return {
          title: a.querySelector('.sim-sheet-title')?.textContent,
          cols: [...a.querySelectorAll('.sim-sheet-data th')].map(t => t.textContent),
          rows: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(r => r.firstElementChild.textContent),
          prompts: [...a.querySelectorAll('.sim-sheet-prompt h2')].map(h => h.textContent.split(':')[0]),
          formula: a.querySelector('.er-formula')?.textContent,
          charts: [...a.querySelectorAll('.er-blank svg text')].filter(t => /^At /.test(t.textContent)).map(t => t.textContent),
          marks: marks.map(m => m.textContent), clash,
          inside: rs.every(r => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom),
          tag: pic.querySelector('#tag, [id$="tag"]') ? getComputedStyle(pic.querySelector('#tag, [id$="tag"]')).display : 'none',
          liveMarks: document.querySelectorAll('#svg [data-mark]').length
        };
      });
      await page.emulateMedia({ media: 'screen' });
      eq([sh.title, sh.cols, sh.rows], ['Energy skate ramp: observation sheet', ['Point', 'Height h (m)', 'Speed v (m/s)', 'KE (J)', 'PE (J)'], ['A', 'B', 'C', 'D', 'E']], `${theme}, ${id}: the five-point table`);
      eq([sh.marks, sh.clash, sh.inside, sh.liveMarks], [['A', 'B', 'C', 'D', 'E'], 0, true, 0], `${theme}, ${id}: A to E marked on the picture, apart and inside it, and gone from the screen`);
      ok(/PE = m g h; {2}KE = ½ m v²/.test(sh.formula || ''), `${theme}, ${id}: the formulas`);
      eq([sh.charts, sh.prompts], [['At A', 'At C', 'At E'], ['Claim', 'Evidence', 'Reasoning']], `${theme}, ${id}: three blank bar charts and the CER lines`);
    }
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.reload(); await settle(page, 300);

  /* ── layout: every stage word in its place, none overlapping, 24 px or more as drawn at 1280x720 ── */
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const sc of ['custom', ...PRESETS]) {
      if (sc === 'custom') { await choose('track', 'custom'); }
      else await page.selectOption('#preset', sc);
      if (!(await page.evaluate(() => window.er.state.plot))) await page.click('[data-sim-control="plot"] input');
      for (const marks of [false, true]) {
        await page.evaluate(m => { window.loop.step(240); if (m) window.er.drawMarks(); }, marks);
        const m = await page.evaluate(() => {
          const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900, g = window.er.geometry;
          const shown = t => t.textContent.trim() && !t.closest('[style*="display: none"]');
          const texts = [...svg.querySelectorAll('text')].filter(shown).map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, tag: !!t.closest('#tag') }));
          const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
          const out = [];
          texts.forEach(x => { if (x.r.left < sr.left - 0.5 || x.r.right > sr.right + 0.5 || x.r.top < sr.top - 0.5 || x.r.bottom > sr.bottom + 0.5) out.push('outside the picture: ' + x.s); });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (!texts[i].tag && !texts[j].tag && hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
          /* the points stay inside the track area */
          const area = { left: sr.left, right: sr.left + (g.TRACK_R + 30) * k, top: sr.top, bottom: sr.bottom };
          document.querySelectorAll('#points [data-point]').forEach(p => { if (document.getElementById('points').style.display !== 'none') { const r = p.querySelector('.er-dot').getBoundingClientRect(); if (r.left < area.left || r.right > area.right || r.top < area.top || r.bottom > area.bottom) out.push('a point outside the track area'); } });
          const plot = document.getElementById('plot').getBoundingClientRect(), stage = document.getElementById('stage').getBoundingClientRect();
          if (plot.left < stage.left - 0.5 || plot.right > stage.right + 0.5 || plot.bottom > stage.bottom + 0.5) out.push('the plot leaves the stage');
          const plotFont = +window.er.plotFit.split('/')[1] * plot.width / +window.er.plotFit.split('/')[2];
          return { out, small: texts.filter(x => x.px < 24).map(x => `"${x.s}" ${x.px.toFixed(1)} px`), plotFont };
        });
        m.out.forEach(o => bad.push(`${w}x${h} ${sc}${marks ? ' marks' : ''}: ${o}`));
        if (w === 1280) {
          m.small.forEach(o => bad.push(`${w}x${h} ${sc}: ${o} as drawn`));
          if (m.plotFont < 24) bad.push(`${w}x${h}: the plot's words are ${m.plotFont.toFixed(1)} px`);
        }
        /* ML-85: the plot's words are 24 px or more at every size (they were 20.2 px at 1024x768) */
        if (w !== 1280 && m.plotFont < 24) bad.push(`${w}x${h}: the plot's words are ${m.plotFont.toFixed(1)} px`);
        await page.evaluate(() => window.er.drawMarks && document.getElementById('printMarks').replaceChildren());
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every stage word inside the picture, none overlapping, 24 px or more at 1280x720 (${bad.length} problems)`);
  }

  /* ── fullscreen with the plot (ML-85): the picture and the whole plot on screen, every word 24 px or more at 1280x720 ── */
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.selectOption('#preset', 'friction');
    if (!(await page.evaluate(() => window.er.state.plot))) await page.click('[data-sim-control="plot"] input');
    await page.click('#full');
    await settle(page, 250);
    const f = await page.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect(), pl = document.getElementById('plot').getBoundingClientRect();
      const svg = document.getElementById('svg'), k = svg.getBoundingClientRect().width / 900;
      const px = Math.min(...[...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getBoundingClientRect().width > 0).map(t => parseFloat(getComputedStyle(t).fontSize) * k));
      const [lh, font, lw] = window.er.plotFit.split('/').map(Number), sk = pl.width / lw, rows = lw !== 900;
      /* the graph's own height: the plot less the kit's margins for its words (SimKit.plot: top 1.7 font, or 1.25 a
         legend line + 0.45 with legendRows; bottom 2.6 font) */
      const graphH = (lh - font * (rows ? 1.25 * 3 + 0.45 : 1.7) - font * 2.6) * sk;
      const sv = svg.getBoundingClientRect();
      return { full: document.getElementById('simApp').classList.contains('is-fullscreen'), stageBottom: Math.max(st.bottom, sv.bottom), plotTop: pl.top, plotBottom: pl.bottom, plotH: pl.height, vh: innerHeight,
        picPx: px, plotPx: font * sk, fit: window.er.plotFit, graphH, rows, side: pl.left >= sv.right - 0.5 };
    });
    ok(f.full && f.plotBottom <= f.vh + 0.5 && f.stageBottom <= f.vh + 0.5, `${w}x${h} fullscreen: the whole plot is on screen (plot ${f.plotTop.toFixed(0)}-${f.plotBottom.toFixed(0)}, screen ${f.vh})`);
    ok(f.plotH >= 140, `${w}x${h} fullscreen: the plot is ${f.plotH.toFixed(0)} px tall (it showed 94 px)`);
    ok(f.plotPx >= 24, `${w}x${h} fullscreen: the plot's words are ${f.plotPx.toFixed(1)} px (${f.fit})`);
    /* ML-85 (AI-316): the picture's words 24 px at 1024x768 too (20.7), and from 1100 px wide the plot beside the
       picture with 150 px or more of graph (70 px under it at 1280x720) */
    ok(f.picPx >= 24, `${w}x${h} fullscreen with the plot: the picture's words are ${f.picPx.toFixed(1)} px`);
    if (w >= 1100) {
      ok(f.side && f.rows, `${w}x${h} fullscreen: the plot is beside the picture, its legend a line a series (${f.fit})`);
      ok(f.graphH >= 150, `${w}x${h} fullscreen: the plot's graph is ${f.graphH.toFixed(0)} px tall (70 under the picture at 1280x720)`);
    }
    await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
    await settle(page, 200);
    eq(await page.evaluate(() => window.er.plotFit.split('/')[0]), '280', `${w}x${h}: out of fullscreen the plot is 280 logical px tall again`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  /* ── 360 px wide ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const sc of ['custom', 'flat']) {
    if (sc === 'custom') await choose('track', 'custom'); else await page.selectOption('#preset', sc);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${sc} with the plot: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  /* ── axe, light and dark, with the points and the plot showing; nothing stored; nothing offsite ── */
  await choose('track', 'custom');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light) with the points and the plot showing');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await settle(page, 300);
  await choose('track', 'custom');
  await page.click('[data-sim-control="plot"] input');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');

  /* ── reduced motion: the plot shows the whole run; Step records ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.click('[data-sim-control="plot"] input');
  for (let i = 0; i < 3; i++) await rp.click('#step');
  eq(await rp.evaluate(() => [window.loop.running, window.rec.data().length >= 9, window.graph.range().x0, document.getAnimations().length]), [false, true, 0, 0],
    'under reduced motion Step records the run, the plot shows all of it, nothing animates');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-er-lesson: ${passed} passed, ${failed} FAILED` : `smoke-er-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
