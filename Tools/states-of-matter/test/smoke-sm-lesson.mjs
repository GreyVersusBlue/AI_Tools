// smoke-sm-lesson.mjs — 139 States of Matter's mystery substance, presets, share link and printed sheet in a real
// browser (S04 part 3, AI-278).
//
//   node Tools/states-of-matter/test/smoke-sm-lesson.mjs   (npm run test:sm-lesson-smoke)
//
// What it holds. THE PRESETS: "Start from" lists the model's seven, and each puts the run where the model says (Q,
// the heater, the substance, the state and the temperature read out), paused, with its sentence; Cooling steam
// cools. THE MYSTERY SUBSTANCE: choosing it shows the two sliders and Hide; its two plateaus read out at exactly the
// melting and boiling points set (60 and 140, 10 and 30, 150 and 300); the boiling point is kept 20 degrees above the
// melting point; Hide takes the sliders, the thermometer's two numbers and its two longer marks off the screen and
// puts Reveal (with focus) in their place, and Reveal brings them back and says them; the mystery preset opens hidden;
// a predict question switches back to water. SHARE: the link carries the setup; it opens as sent (hidden stays
// hidden); a junk link opens clamped; strings and markup in it are inert; another schema is refused and said so.
// PRINT: one page in the preview and in Chromium's PDF for every preset and for the mystery substance, light and dark;
// the sheet's curve is black on white and is the model's; hidden points are not printed; the table, the blank axes,
// the three drawing boxes and the prompts are there (no word box: the sheet stays one page); every text on the sheet is inside the sheet and
// none overlap. LAYOUT, for every preset and the mystery substance (five pairs of points, each at every breakpoint
// and plateau middle, shown and hidden): at 1280x720, 1920x1080 and 1024x768 every picture text inside the picture,
// none overlapping, the handle on none, the side column's text inside it and not overlapping, the toolbar's controls
// not overlapping, the stage whole on screen and every readout on screen without scrolling (1024x768 included now:
// the readouts go to the top of the column there); at 1280x720 the big picture text and the readouts 24 px or more
// as drawn and every other picture text 16 px or more; at 360 px nothing scrolls sideways. Axe clean with the
// mystery card open and hidden, light and dark; reduced motion opens a preset paused; nothing stored; nothing
// offsite. Run it once more with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Exits 1 on
// any failure.
//
// Port 9363.
/* global StatesModel -- the page's model, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9363;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/139-states-of-matter.html';
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const PRESET_IDS = ['ice', 'melting', 'liquid', 'boiling', 'steam', 'mystery', 'cooling'];
/* the mystery substance's points the layout runs through: the default, both ends of each slider, the closest pair */
/* melting point, boiling point and the two margins (AI-297: the curve's start and end are 10 to 30 degrees out) */
const PAIRS = [[60, 140, 20, 20], [10, 30, 30, 10], [150, 300, 30, 20], [150, 170, 10, 30], [10, 300, 10, 20]];
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const S = () => page.evaluate(() => Object.assign({}, window.sm.state, { phase: window.sm.now().phase, T: window.sm.now().T, running: window.loop.running }));
  const shown = id => page.evaluate(id => !window.subPanel.control(id).closest('[hidden]'), id);
  const thermoNums = () => page.evaluate(() => [...document.querySelectorAll('#svg [data-thermo]')].map(t => t.textContent));
  const longMarks = () => page.evaluate(() => [...document.querySelectorAll('#svg .sm-mark')].filter(l => Math.abs(+l.getAttribute('x2') - +l.getAttribute('x1')) > 10).length);

  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');

  /* ── the presets ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value)), [''].concat(PRESET_IDS), 'Start from lists the seven presets');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].slice(1).map(o => o.textContent)),
    await page.evaluate(() => StatesModel.PRESETS.map(p => p.label)), 'with the model\'s names');
  for (const id of PRESET_IDS) {
    await page.evaluate(() => { window.panel.set('heater', 70); window.sm.setQ(900); });
    await preset(id);
    const want = await page.evaluate(id => StatesModel.presetById(id), id);
    const got = await S();
    eq([got.substance, got.Q, got.reached, got.heater, got.phase, got.running, got.dir], [want.substance, want.Q, want.Q, want.heater, want.phase, false, want.heater < 0 ? -1 : 1], id + ': the substance, the energy added, the heater and the state, paused');
    if (want.T !== null) eq(got.T, want.T, id + ': the model\'s temperature');
    eq(await page.evaluate(() => window.panel.get('heater')), want.heater, id + ': the heater slider shows it');
    eq([await page.textContent('#presetSay'), await page.evaluate(() => document.getElementById('presetSay').hidden)], [want.say, false], id + ': its sentence is shown');
    ok((await page.evaluate(() => window.live.last())).startsWith(want.say), id + ': and announced');
    eq(await page.inputValue('#preset'), '', id + ': the menu goes back to "Start from…"');
  }
  await preset('liquid');
  eq(await readout('tempC'), '20.0 °C (293.2 K)', 'Liquid water at 20 °C reads 20.0 °C (Q 459.4, not the spec\'s 460.0)');
  await preset('melting');
  eq([await readout('tempC'), await readout('fraction')], ['0.0 °C (273.2 K)', '50 percent melted'], 'Melting: 0.0 °C, 50 percent melted');
  await preset('boiling');
  eq([await readout('tempC'), await readout('fraction')], ['100.0 °C (373.2 K)', '50 percent boiled'], 'Boiling: 100.0 °C, 50 percent boiled');
  await preset('cooling');
  await page.evaluate(() => { window.loop.step(240); });
  const cool = await S();
  ok(cool.Q < 3094 && cool.Q > 3094 - 50 * 2 - 1 && cool.dir === -1, 'Cooling steam: two seconds of the heater at -50 J/s takes about 100 J out: ' + cool.Q);

  /* ── the mystery substance ── */
  await preset('ice');
  eq([await shown('melt'), await shown('boil'), await shown('hide'), await shown('reveal')], [false, false, false, false], 'water: no points, no Hide, no Reveal');
  await page.click('[data-sim-control="substance"] input[value="mystery"]');
  await settle(page, 60);
  eq([await shown('melt'), await shown('boil'), await shown('hide'), await shown('reveal')], [true, true, true, false], 'the mystery substance: the two points and Hide');
  eq(await thermoNums(), ['60', '140'], 'the thermometer numbers the two points while they are shown');
  eq(await page.evaluate(() => [window.sm.sub().Tm, window.sm.sub().Tb, window.sm.sub().Lf, window.sm.sub().Lv, window.sm.sub().cS]), [60, 140, 200, 1000, 2], 'the mystery substance melts at 60 and boils at 140 by default; 200 and 1000 J per gram; specific heat 2.0');
  ok(/made-up substance, not a real one/.test(await page.textContent('#subNote')), 'the note under it says it is made up');
  for (const [m, b] of [[60, 140], [10, 30], [150, 300]]) {
    await page.evaluate(([m, b]) => { window.subPanel.set('melt', m); window.subPanel.set('boil', b); }, [m, b]);
    eq(await page.evaluate(() => [window.sm.sub().Tm, window.sm.sub().Tb, window.sm.state.Q]), [m, b, 0], `points ${m} and ${b}: set, and the run is back at the start`);
    await page.evaluate(() => window.panel.set('heater', 100));
    const temps = [];
    for (let i = 0; i < 4; i++) {
      await page.click('[data-sim-control="skip"] button');
      await page.evaluate(() => { const q = window.sm.state.Q + 1; window.sm.setRun(q, q, 100, 1); });
      temps.push([await readout('state'), await readout('tempC')]);
    }
    eq(temps.map(t => t[1].split(' ')[0]), [String(m) + '.0', String(m) + '.0', String(b) + '.0', String(b) + '.0'].map((v, i) => i === 1 ? (m + 1 / 2).toFixed(1) : i === 3 ? (b + 1 / 2).toFixed(1) : v),
      `points ${m} and ${b}: the flat parts read out at exactly ${m} and ${b} °C (1 J past each start is still there; 1 J past each end is half a degree warmer)`);
    ok(/^Melting: solid and liquid$/.test(temps[0][0]) && /^Boiling: liquid and gas$/.test(temps[2][0]), `points ${m} and ${b}: the states are named without water's words: ${temps.map(t => t[0])}`);
    await page.evaluate(() => window.panel.set('heater', 0));
  }
  await page.evaluate(() => { window.subPanel.set('boil', 140); window.subPanel.set('melt', 150); });
  eq(await page.evaluate(() => [window.sm.sub().Tm, window.sm.sub().Tb, window.subPanel.get('boil')]), [150, 170, 170], 'a melting point of 150 pushes the boiling point up to 170 (20 above), and its slider follows');
  await page.evaluate(() => { window.subPanel.set('boil', 100); });
  eq(await page.evaluate(() => [window.sm.sub().Tm, window.sm.sub().Tb, window.subPanel.get('melt')]), [80, 100, 80], 'a boiling point of 100 under it pulls the melting point down to 80, and its slider follows');
  await page.evaluate(() => { window.subPanel.set('melt', 60); window.subPanel.set('boil', 140); });
  await page.click('[data-sim-control="hide"] button');
  await settle(page, 60);
  eq([await shown('melt'), await shown('boil'), await shown('hide'), await shown('reveal')], [false, false, false, true], 'Hide: the sliders and Hide go, Reveal comes');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.textContent), 'Reveal the melting and boiling points', 'and focus moves to Reveal');
  eq([await thermoNums(), await longMarks()], [[], 0], 'the thermometer has no numbers and no longer marks while hidden');
  const sideText = await page.evaluate(() => { const c = document.getElementById('ctlSub'); const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let s = ''; for (let n; (n = w.nextNode());) if (!n.parentElement.closest('[hidden]')) s += n.textContent + ' '; return s; });
  ok(!/\b(60|140)\b/.test(sideText), 'nothing in the substance card on screen says 60 or 140: ' + sideText.trim());
  eq(await page.evaluate(() => window.live.last()), 'The melting and boiling points are hidden.', 'Hide is announced');
  await page.click('[data-sim-control="reveal"] button');
  await settle(page, 60);
  eq([await shown('melt'), await shown('boil'), await shown('hide'), await shown('reveal'), await thermoNums()], [true, true, true, false, ['60', '140']], 'Reveal brings the sliders and the thermometer\'s numbers back');
  eq(await page.evaluate(() => window.live.last()), 'Melting point 60 °C, boiling point 140 °C.', 'and says the two points');
  await preset('mystery');
  eq([await S().then(s => [s.substance, s.hidden, s.Q]), await shown('reveal'), await thermoNums()], [['mystery', true, 0], true, []], 'the mystery preset opens the substance with its points hidden');
  await page.click('#ask');
  await settle(page, 60);
  eq(await S().then(s => s.substance), 'water', 'a predict question switches back to water (the questions are about water)');
  eq(await page.evaluate(() => [window.sm.state.Q, window.sm.now().phase]), [41.8, 'solid'], 'and puts the ice at 0 C, as the first question asks');
  await page.evaluate(() => window.gate.close());

  /* the start and the end of the mystery substance's curve are not a fixed 20 degrees from its points (AI-297), so
     neither the start readout nor the top of the axis gives the hidden points away */
  {
    const seen = [];
    for (let i = 0; i < 30; i++) {
      await preset(i % 2 ? 'mystery' : 'ice');
      if (i % 2 === 0) { await page.click('[data-sim-control="substance"] input[value="mystery"]'); await settle(page, 20); }
      seen.push(await page.evaluate(() => { const s = window.sm.sub(), b = StatesModel.breakpoints(s); return [s.Tm - b.T0, b.Tend - s.Tb, window.sm.now().T, s.Tm]; }));
    }
    ok(seen.every(([lo, hi]) => lo >= 10 && lo <= 30 && hi >= 10 && hi <= 30 && lo % 5 === 0 && hi % 5 === 0), 'the mystery curve starts 10 to 30 degrees below the melting point and ends 10 to 30 above the boiling point, in steps of 5: ' + JSON.stringify(seen.map(x => x.slice(0, 2))));
    ok(new Set(seen.map(x => x[0])).size >= 3 && new Set(seen.map(x => x[1])).size >= 3, 'and those margins vary from one choice to the next (30 choices, the preset and the Substance choice)');
    ok(seen.every(([lo, , T, m]) => T === m - lo), 'the start readout is the margin below the melting point, so it does not name the point');
  }

  /* AI-326: the margin above is never capped. At a boiling point of 300 (melting 150) the mystery preset draws all five
     margins above, 25 and 30 included (the old cap allowed 10 to 20), and a curve ending at 330 C fits the screen's axis,
     the thermometer, the printed curve and the printed blank axes (now -80 to 400), with the hidden points nowhere on paper */
  {
    await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 150, Tb: 300, lo: 20, hi: 20, hidden: true, Q: 0, reached: 0, heater: 0, arrows: false }));
    const ups = await page.evaluate(() => { const c = {}; for (let i = 0; i < 400; i++) { window.sm.preset('mystery'); const s = window.sm.sub(); if (s.Tb !== 300 || s.Tm !== 150) return 'moved: ' + s.Tm + '/' + s.Tb; c[s.above] = (c[s.above] || 0) + 1; } return c; });
    eq(Object.keys(ups).map(Number).sort((a, b) => a - b), [10, 15, 20, 25, 30], 'at a boiling point of 300, 400 mystery presets draw every margin above, 25 and 30 too: ' + JSON.stringify(ups));
    ok(typeof ups === 'object' && Object.values(ups).every(n => n >= 50), 'and each about as often as the others: ' + JSON.stringify(ups));
    const top = await page.evaluate(() => {
      window.sm.apply({ substance: 'mystery', Tm: 150, Tb: 300, lo: 30, hi: 30, hidden: true, Q: 0, reached: 1e9, heater: 0, arrows: false });
      const g = window.sm.geometry, b = StatesModel.breakpoints(window.sm.sub());
      const pts = document.getElementById('curve').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
      const sheet = window.sm.buildSheet();
      const blank = sheet.querySelector('.sm-blank svg');
      return { T0: b.T0, Tend: b.Tend, screenMinY: Math.min(...pts.map(p => p[1])), PY0: g.PY0, PY1: g.PY1, maxY: Math.max(...pts.map(p => p[1])), therm: window.sm.thY(b.Tend),
        blankLabel: blank.getAttribute('aria-label'), blankNums: [...blank.querySelectorAll('text')].map(t => t.textContent).filter(t => /^[−\d]/.test(t)), text: sheet.textContent };
    });
    eq([top.T0, top.Tend], [120, 330], 'melting 150 and boiling 300 with margins 30 and 30: the curve runs from 120 to 330 C');
    ok(top.screenMinY >= top.PY0 - 0.5 && top.maxY <= top.PY1 + 0.5, `the screen curve's top, 330 C, is on its axis (y ${top.screenMinY} within ${top.PY0}..${top.PY1})`);
    /* (the printed curve is a picture by then; its axis runs to the next number at or above the end, ceil(Tend / step) * step) */
    ok(/from −80 to 400/.test(top.blankLabel) && top.blankNums.includes('400') && top.blankNums.includes('320'), 'the printed blank axes run from −80 to 400 C, so they hold a curve ending at 330: ' + top.blankNums.join(' '));
    ok(!/\b(150|300|120|330)\b/.test(top.text.replace(/\b(400|320|−80)\b/g, '')), 'and the sheet names neither hidden point nor the start or end temperature');
  }

  /* ── the layout, for every preset and the mystery substance, at three sizes ── */
  const layout = big => page.evaluate(big => {
    const out = [];
    const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
    const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: t.classList.contains('sm-big') || t.classList.contains('sm-kelvin') || t.classList.contains('sm-phase-text') }));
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
    const btns = [...document.querySelectorAll('#bar > *, .sm-actions > *')].map(b => [b.getBoundingClientRect(), b.textContent.trim().slice(0, 16)]);
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i][0], btns[j][0])) out.push('controls overlap: ' + btns[i][1] + ' / ' + btns[j][1]);
    const below = [...document.querySelectorAll('#outs dd')].filter(e => e.getBoundingClientRect().bottom > innerHeight + 0.5).map(e => e.parentElement.dataset.simReadout);
    if (below.length) out.push('readouts below the bottom of the window: ' + below.join(', '));
    if (document.getElementById('stage').getBoundingClientRect().bottom > innerHeight + 1) out.push('the stage is not whole on screen');
    if (big) {
      texts.filter(t => t.px < (t.big ? 24 : 16)).forEach(t => out.push(`"${t.s}" is ${t.px.toFixed(1)} px as drawn`));
      [...document.querySelectorAll('#outs dt, #outs dd')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(px => px < 24).forEach(px => out.push('a readout is ' + px + ' px'));
    }
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth) out.push('the page scrolls sideways');
    return out;
  }, big);
  /* every breakpoint and each plateau's middle of the substance shown, both ways */
  const qsOf = () => page.evaluate(() => { const b = StatesModel.breakpoints(window.sm.sub()); return [b.Q0, b.Q1, (b.Q1 + b.Q2) / 2, b.Q2, b.Q3, (b.Q3 + b.Q4) / 2, b.Q4, b.QMAX]; });
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const id of PRESET_IDS) {
      await preset(id);
      (await layout(w === 1280)).forEach(m => bad.push(id + ': ' + m));
    }
    for (const [m, b, lo, hi] of PAIRS) {
      for (const hid of [false, true]) {
        await page.evaluate(([m, b, lo, hi, hid]) => window.sm.apply({ substance: 'mystery', Tm: m, Tb: b, lo, hi, hidden: hid, Q: 0, reached: 0, heater: 0, arrows: false }), [m, b, lo, hi, hid]);
        for (const dir of [1, -1]) {
          for (const q of await qsOf()) {
            await page.evaluate(([q, dir]) => window.sm.setRun(q, 1e9, dir < 0 ? -50 : 50, dir), [q, dir]);
            (await layout(w === 1280)).forEach(x => bad.push(`mystery ${m}/${b} (${lo}, ${hi})${hid ? ' hidden' : ''} Q ${q} ${dir > 0 ? 'heating' : 'cooling'}: ${x}`));
          }
        }
      }
    }
    eq(bad.slice(0, 10), [], `${w}x${h}: every preset and ${PAIRS.length} mystery substances at every state, shown and hidden: text inside its container, nothing overlapping, the stage and the readouts on screen${w === 1280 ? ', sizes as drawn' : ''}`);
  }
  /* 360 px: nothing scrolls sideways */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  {
    const bad = [];
    for (const id of PRESET_IDS) {
      await preset(id);
      const r = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (r > 0) bad.push(id + ': ' + r + ' px sideways');
    }
    await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 60, Tb: 140, hidden: false, Q: 700, reached: 700, heater: 0, arrows: false }));
    const r = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (r > 0) bad.push('mystery shown: ' + r + ' px sideways');
    eq(bad, [], '360 px: no sideways scroll for any preset or the mystery card');
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settle(page, 200);

  /* ── share ── */
  await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 70, Tb: 190, lo: 15, hi: 25, hidden: true, Q: 812.3, reached: 1000, heater: 30, arrows: true }));
  const payload = await page.evaluate(() => window.simState.payload());
  eq(payload.values, { s: 'mystery', q: 812.3, r: 1000, h: 30, a: true, m: 70, b: 190, l: 15, u: 25, x: true }, 'the link carries the substance, its points, its margins, hidden, the energy, the most reached, the heater and the arrows');
  await preset('boiling');
  eq(await page.evaluate(() => window.simState.payload().values), { s: 'water', q: 1923.8, r: 1923.8, h: 0, a: true }, 'water\'s link carries no points');
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.sub().Tm, window.sm.sub().Tb, window.sm.sub().below, window.sm.sub().above, window.sm.state.hidden, window.sm.state.Q, window.sm.state.reached, window.sm.state.heater, window.sm.state.arrows, window.loop.running]),
    ['mystery', 70, 190, 15, 25, true, 812.3, 1000, 30, true, false], 'a shared setup opens as sent, margins too, paused');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'mystery', m: 70, b: 190, q: 0, r: 0, h: 0, a: false, x: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.sub().below, window.sm.sub().above, window.sm.now().T]), [20, 20, 50], 'a link made before the margins keeps 20 and 20, the curve it was made with');
  await sp.goto(BASE + await linkFor(payload));
  await settle(sp, 300);
  eq([await sp.evaluate(() => [...document.querySelectorAll('#svg [data-thermo]')].length), await sp.evaluate(() => !window.subPanel.control('reveal').closest('[hidden]'))], [0, true], 'hidden points stay hidden: no thermometer numbers, Reveal showing');
  eq(await sp.textContent('#shareNote'), 'Opened a shared setup.', 'and it says so');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: 'mystery', m: 999, b: -40, l: 999, u: -5, q: 1e9, r: -5, h: 73, a: 'yes', x: 'yes' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.sub().Tm, window.sm.sub().Tb, window.sm.sub().below, window.sm.sub().above, window.sm.state.hidden, window.sm.state.Q, window.sm.state.heater, window.sm.state.arrows]),
    ['mystery', 150, 170, 30, 10, false, await sp.evaluate(() => StatesModel.breakpoints(StatesModel.mystery(150, 170, 30, 10)).QMAX), 70, false], 'a junk link opens clamped: points 150 and 170, margins 30 and 10, Q at the end, heater 70, only true is true');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { s: '<img src=x onerror="window.__pwned=1">', q: '<b>9</b>', h: 'x' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.sm.state.substance, window.sm.state.Q, window.sm.state.heater, !!window.__pwned, document.querySelectorAll('img[src="x"], b').length]), ['water', 0, 0, false, 0], 'strings and markup in a link are inert: water at the start');
  await sp.goto(BASE + await linkFor({ schema: 7, values: { s: 'mystery' } }));
  await settle(sp, 300);
  eq([await sp.evaluate(() => window.sm.state.substance), await sp.evaluate(() => document.getElementById('shareNote').classList.contains('error'))], ['water', true], 'a link of another schema is refused, and the page says so');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'opening links stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── print ── */
  const sheetOf = () => page.evaluate(() => {
    const a = document.getElementById('printArea');
    const curve = a.querySelector('.sim-sheet-picture svg'), line = curve && curve.querySelector('polyline');
    const paint = [...curve.querySelectorAll('*')].map(n => [getComputedStyle(n).stroke, n.getAttribute('stroke'), n.getAttribute('fill')]);
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      setup: a.querySelector('.sim-sheet-setup').textContent,
      cols: [...a.querySelectorAll('.sim-sheet-data th')].map(t => t.textContent),
      rows: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(r => r.firstChild.textContent),
      boxes: [...a.querySelectorAll('.sm-draw-box')].map(b => b.textContent),
      blank: !!a.querySelector('.sm-blank svg'),
      points: line ? line.getAttribute('points').split(' ').length : 0,
      inks: [...new Set(paint.map(p => p[1]).filter(Boolean))],
      fills: [...new Set(paint.map(p => p[2]).filter(Boolean))],
      prompts: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(h => h.textContent),
      vocab: [...a.querySelectorAll('.sim-sheet-words li, .sim-sheet-words span')].map(w => w.textContent)
    };
  });
  /* every text on the printed sheet inside the sheet, none overlapping, every SVG text inside its picture; measured with the
     window the printable width of a Letter page (8.5 in less two half-inch margins, 720 CSS px), as the sheet is laid out
     on paper (a glyph box may stand 1.5 px above its line's top: an h1's ascent) */
  const sheetLayout = async () => {
    const vp = page.viewportSize();
    await page.setViewportSize({ width: 720, height: 960 });
    const out = await sheetLayoutAt();
    await page.setViewportSize(vp);
    return out;
  };
  const sheetLayoutAt = () => page.evaluate(() => {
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
        const cell = e.closest('td, th, .sm-draw-box');
        if (cell && !inside(r, cell.getBoundingClientRect())) out.push('outside its box: ' + n.textContent.trim().slice(0, 30));
        rects.push([r, n.textContent.trim().slice(0, 24)]);
      }
    }
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (hit(rects[i][0], rects[j][0])) out.push('overlap: ' + rects[i][1] + ' / ' + rects[j][1]);
    return out;
  });
  const STATES = PRESET_IDS.map(id => ({ id, run: () => preset(id) })).concat([
    { id: 'mystery 60/140 heated to the end, shown', run: () => page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 60, Tb: 140, hidden: false, Q: 1e9, reached: 1e9, heater: 0, arrows: false })) },
    { id: 'mystery 150/300 heated to the end, hidden', run: () => page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 150, Tb: 300, hidden: true, Q: 1e9, reached: 1e9, heater: 0, arrows: false })) },
    { id: 'mystery 10/30 heated to the end, hidden', run: () => page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 10, Tb: 30, hidden: true, Q: 1e9, reached: 1e9, heater: 0, arrows: false })) }
  ]);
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
      const want = await page.evaluate(() => StatesModel.curve(window.sm.sub(), window.sm.state.reached).length);
      eq(sh.points, want > 1 ? want : 0, `${theme}, ${st.id}: the sheet's curve has the model's ${want} corners`);
      eq([sh.inks, sh.fills.filter(f => f !== 'none')], [['#000'], ['#000']], `${theme}, ${st.id}: the sheet's curve is drawn black on white`);
      if (st.id === 'boiling') {
        eq(sh.title, 'States of matter: observation sheet', `${theme}: the title`);
        eq([sh.cols, sh.rows], [['Flat part', 'Temperature (°C)', 'Energy at its start (J/g)', 'Energy at its end (J/g)', 'Energy it took (J/g)'], ['Melting', 'Boiling']], `${theme}: the table for the two flat parts`);
        eq([sh.boxes, sh.blank], [['Particles in a solid', 'Particles in a liquid', 'Particles in a gas'], true], `${theme}: the three drawing boxes and the blank axes`);
        eq(sh.prompts.length, 3, `${theme}: three prompts`);
        ok(/Water, 1 gram/.test(sh.setup) && /1923\.8/.test(sh.setup), `${theme}: the setup names water and the energy added: ${sh.setup}`);
      }
      if (/hidden/.test(st.id)) {
        const [m, b] = st.id.match(/(\d+)\/(\d+)/).slice(1);
        ok(!new RegExp('\\b(' + m + '|' + b + ')\\u00a0°C').test(sh.setup) && /find its melting and boiling points/.test(sh.setup), `${theme}, ${st.id}: the setup does not print the hidden points: ${sh.setup}`);
      }
      if (/shown/.test(st.id)) ok(/melting at 60 °C, boiling at 140 °C/.test(sh.setup), `${theme}, ${st.id}: shown points are printed: ${sh.setup}`);
    }
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.reload(); await settle(page, 300);

  /* ── axe with the mystery card shown and hidden, both themes; nothing stored; nothing offsite ── */
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))); await page.reload(); await settle(page, 300); }
    await page.evaluate(() => window.sm.apply({ substance: 'mystery', Tm: 60, Tb: 140, hidden: false, Q: 300, reached: 300, heater: 0, arrows: false }));
    await preset('melting');
    await page.click('[data-sim-control="substance"] input[value="mystery"]');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with the mystery card and a preset sentence showing (${theme})`);
    await page.click('[data-sim-control="hide"] button');
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean with the points hidden (${theme})`);
  }
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');

  /* ── reduced motion: a preset opens paused, and Cooling steam's Play moves only the cursor ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.selectOption('#preset', 'cooling');
  eq(await rp.evaluate(() => [window.loop.running, window.sm.state.Q, window.sm.state.heater]), [false, 3094, -50], 'under reduced motion Cooling steam opens paused');
  const frame = () => rp.evaluate(() => [...document.querySelectorAll('#particles circle')].map(c => c.getAttribute('cx') + ',' + c.getAttribute('cy')).join(' '));
  const f0 = await frame();
  await rp.click('#play');
  await settle(rp, 500);
  await rp.click('#play');
  const rq = await rp.evaluate(() => [window.sm.state.Q, window.sm.now().phase]);
  ok(rq[0] < 3094 && rq[1] === 'gas' && f0 === await frame(), 'and Play cools it, the particles still: ' + JSON.stringify(rq));
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-sm-lesson: ${passed} passed, ${failed} FAILED` : `smoke-sm-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
