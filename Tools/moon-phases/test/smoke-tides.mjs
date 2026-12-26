// smoke-tides.mjs — 102 Moon Phases & Eclipses, the Tides view (wishlist WS16, AI-495), in a real browser.
//
//   node Tools/moon-phases/test/smoke-tides.mjs   (npm run test:moon-tides)
//   Run it also under DejaVu (what CI draws with): FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
//
// What it holds. With Phases chosen the page is as it was (the picture's size and box, the tide groups
// hidden, the rows and controls of the Phases view, the three questions in their order, the link with no
// "view" in it). Choosing Tides draws the water bulges, the Moon, the Sun's direction, the label and the
// day's graph from one model: the dots on the graph are the readout's highs and lows, the label is the
// model's; stepping the Moon a full orbit shows spring, neap and in-between, each the model's own. Its text
// is 24 px or more as drawn at 1280x720 and 1024x768 in the page and in fullscreen (before a question,
// with one open, and after its reveal), every text sits inside the picture and clear of every other text,
// the Moon and the Sun, at every fifth degree of the Moon's orbit; the stage is inside the window; at 360 px
// the page does not scroll sideways (Phases and Tides). The label is the answer to the two Tides questions,
// so while one is open it is veiled on the stage and in the readouts, no announcement says it, and the phone's
// Start from is refused; the reveal brings it back. The Tides presets and the way back, the ?sim= link (a Tides link
// carries the view; an old link, and one with a junk view, open Phases), the Tides sheet (the graph, the
// table, the key on a page of its own; two pages in the preview and in Chromium's PDF) and axe in both
// themes. Exits 1 on any failure.

/* global MoonModel -- 102's model (Tools/moon-phases/mp-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11570;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/102-moon-phases.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const LABEL_WORDS = /spring tides|neap tides|in between|range is (big|small|changing)/i;

/* Run in the page: every text of the Tides picture, as drawn (px), and every text clear of the others, of the Moon and of the Sun. */
const MEASURE = () => {
  const svg = document.getElementById('svg'), ctm = svg.getScreenCTM(), vb = svg.viewBox.baseVal;
  const texts = [...document.querySelectorAll('#tides text')];
  const problems = [];
  /* a text's ink: its width from getBBox, its height from the font's own metrics for that string (canvas measureText),
     measured from the baseline (or the middle, for the Moon's name, which is centred) */
  const cv = document.createElement('canvas').getContext('2d');
  const boxes = texts.map(t => {
    const cs = getComputedStyle(t), b = t.getBBox();
    cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const m = cv.measureText(t.textContent), asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    let y0, y1;
    if (t.getAttribute('dominant-baseline') === 'central') { const cy = b.y + b.height / 2, h = asc + desc; y0 = cy - h / 2; y1 = cy + h / 2; }
    else { const y = parseFloat(t.getAttribute('y')); y0 = y - asc; y1 = y + desc; }
    return { t: t.textContent, x0: b.x, y0, x1: b.x + b.width, y1 };
  });
  let minPx = Infinity;
  texts.forEach((t, i) => {
    minPx = Math.min(minPx, parseFloat(getComputedStyle(t).fontSize) * ctm.a);
    const b = boxes[i];
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > vb.width || b.y1 > vb.height) problems.push('outside the picture: ' + b.t);
  });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1) problems.push('overlap: ' + a.t + ' / ' + b.t);
  }
  const hit = (b, cx, cy, r) => {   // a circle and a box
    const nx = Math.max(b.x0, Math.min(cx, b.x1)), ny = Math.max(b.y0, Math.min(cy, b.y1));
    return Math.hypot(nx - cx, ny - cy) < r;
  };
  const tr = document.getElementById('moon').getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/);
  const mx = parseFloat(tr[1]), my = parseFloat(tr[2]);
  boxes.forEach(b => {
    if (hit(b, mx, my, 24)) problems.push('over the Moon: ' + b.t);   // the Moon's own name too: its body is 20 and its ring a little more
    if (hit(b, -30, 200, 64)) problems.push('over the Sun: ' + b.t);
  });
  /* the graph's numbers are inside the graph's frame: the x numbers under it, the y numbers left of it */
  const gx = [...document.querySelectorAll('#tides .tt-xnum')].map(t => t.getBBox()), gy = [...document.querySelectorAll('#tides .tt-ynum')].map(t => t.getBBox());
  gx.forEach(b => { if (b.y + b.height / 2 < 300 || b.x + b.width > 900) problems.push('an x number is off its axis'); });
  gy.forEach(b => { if (b.x + b.width > 516 || b.x < 430) problems.push('a y number is off its axis'); });
  return { minPx, problems, n: texts.length };
};
/* Run in the page: the stage is inside the window, and (when asked) the question's answer and explanation. */
const FITS = (withQuestion) => {
  const r = document.getElementById('stage').getBoundingClientRect();
  const out = { stage: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], win: [innerWidth, innerHeight] };
  out.stageIn = r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
  out.q = true;
  if (withQuestion) {
    const need = ['question', 'answer', 'explain'].map(p => document.querySelector('.sim-predict [data-sim-part="' + p + '"]')).filter(n => n && !n.hidden);
    out.q = need.length > 0 && need.every(n => { const b = n.getBoundingClientRect(); return b.bottom <= innerHeight + 0.5 && b.top >= -0.5; });
    out.qBoxes = need.map(n => { const b = n.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; });
  }
  return out;
};

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const st = () => page.evaluate(() => ({ e: Math.round(window.mp.state.e * 1000) / 1000, view: window.mp.state.view }));
  const goTides = (e) => page.evaluate(e => window.mp.apply(Object.assign({}, window.mp.state, { e, view: 'tides' })), e);

  /* ── Phases is as it was ── */
  eq(await page.evaluate(() => [window.mp.state.view, document.getElementById('view').value, document.getElementById('svg').getAttribute('viewBox'), document.getElementById('tides').style.display]), ['phases', 'phases', '0 0 900 600', 'none'], 'opens in Phases: the old picture box, the tide groups hidden');
  eq(await page.evaluate(() => ['tide', 'range', 'highs', 'lows', 'tidewords'].map(id => document.querySelector('[data-sim-readout="' + id + '"]').hidden)), [true, true, true, true, true], 'no Tides row in the Phases column');
  eq(await page.evaluate(() => ['phase', 'lit', 'deg', 'day', 'up', 'height', 'eclipse'].map(id => document.querySelector('[data-sim-readout="' + id + '"]').hidden)), [false, false, false, false, false, false, false], 'all seven Phases rows show');
  eq(await page.evaluate(() => document.getElementById('tideNote').hidden), true, 'the Tides note is hidden');
  eq(await page.evaluate(() => JSON.stringify(window.simState.payload())), JSON.stringify({ schema: 1, values: { e: 90, nu: 90, tilted: true, south: false } }), 'a Phases link carries no view (an old link and a new one are the same)');
  const order = [];
  for (let i = 0; i < 4; i++) { await page.click('#ask'); order.push(await page.evaluate(() => window.gate.open)); await page.evaluate(() => window.gate.close()); }
  eq(order, ['side', 'rise', 'eclipse', 'side'], 'with Phases chosen Predict asks the three Phases questions in their order and goes round');

  /* ── choosing Tides ── */
  await page.selectOption('#view', 'tides');
  await settle(page, 100);
  eq(await st(), { e: 90, view: 'tides' }, 'the View choice opens Tides, the Moon where it was');
  eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('viewBox'), document.getElementById('tides').style.display, document.getElementById('space').style.display, document.getElementById('sky').style.display, document.getElementById('side').style.display]),
    ['0 0 900 520', '', 'none', 'none', 'none'], 'the tide picture shows, the three Phases panels are away');
  eq(await page.evaluate(() => ['tide', 'range', 'highs', 'lows', 'tidewords'].map(id => document.querySelector('[data-sim-readout="' + id + '"]').hidden).concat(['phase', 'lit', 'up', 'eclipse'].map(id => document.querySelector('[data-sim-readout="' + id + '"]').hidden))),
    [false, false, false, false, false, true, true, true, true], 'the Tides rows show and the Phases rows are away');
  eq(await page.evaluate(() => ['tilt', 'nu', 'obs', 'goEclipse'].map(id => document.querySelector('[data-sim-control="' + id + '"]').hidden)), [true, true, true, true], 'the tilt, node, observer and eclipse controls are away');
  eq(await page.evaluate(() => document.getElementById('tideNote').hidden), false, 'the note about the invented harbor shows');
  const note = await page.textContent('#tideNote');
  ok(/invented/.test(note) && /real tides depend on the coast/.test(note) && /on average high tide comes about 50 minutes later each day/.test(note) && /where it is at noon/.test(note), 'the note: invented, the coast, 50 minutes, the Moon at noon: ' + note);
  ok(/both sides of Earth/.test(note) && /stronger on the near side and weaker on the far side/.test(note), 'the note says both sides bulge, and why, in the honest words');
  ok(!/centrifugal|pulls the Earth away|pulls Earth away/i.test(await page.content()), 'the page never says centrifugal force or that the Moon pulls the Earth away');
  ok(!/metre/i.test(await page.content()), 'American spelling: the page says meters, never metres');
  ok(/Earth turns once a day through both bulges, so the harbor passes a high, a low, a high and a low/.test(note), 'the note says why there are two high tides a day');
  eq(await page.evaluate(() => ['tideWater', 'tideBulgeMoon', 'tideBulgeSun'].map(id => document.getElementById(id).getAttribute('class'))), ['mp-water', 'mp-tide-moon', 'mp-tide-sun'], 'the water is the solid total, the Moon\'s bulge has the graph\'s dashed class and the Sun\'s its dotted one');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label').slice(0, 20)), 'Earth and the Moon s', 'the picture has its own name in Tides');

  /* one model: the label, the words and the dots are the model's, at every 45 degrees */
  for (const e of [0, 45, 90, 135, 180, 225, 270, 315, 200]) {
    await goTides(e);
    const got = await page.evaluate(() => ({
      label: document.getElementById('tideLabelText').textContent, range: document.getElementById('tideRangeText').textContent,
      row: [...document.querySelectorAll('[data-sim-readout="tide"] dd, [data-sim-readout="highs"] dd, [data-sim-readout="lows"] dd, [data-sim-readout="range"] dd')].map(d => d.textContent),
      dots: [...document.querySelectorAll('#tideLive circle[data-min]')].map(c => [c.getAttribute('class'), +c.getAttribute('data-min')]),
      curve: document.getElementById('tideCurve').getAttribute('d')
    }));
    const want = await page.evaluate(e => { const d = MoonModel.tideDay(e); return { label: d.label, highs: MoonModel.tideTimesWords(d, 'high'), lows: MoonModel.tideTimesWords(d, 'low'), hi: d.highs.map(p => p.min), lo: d.lows.map(p => p.min), range: MoonModel.meters(d.range) }; }, e);
    eq(got.label, want.label, `e ${e}: the stage's label is the model's`);
    eq([got.row[0], got.row[2], got.row[3]], [want.label, want.highs, want.lows], `e ${e}: the readout's label, highs and lows are the model's words`);
    ok(got.row[1].startsWith(want.range), `e ${e}: the readout's range is the model's (${got.row[1]})`);
    eq(got.dots.filter(d => /high/.test(d[0])).map(d => d[1]), want.hi, `e ${e}: the graph's filled dots are the highs`);
    eq(got.dots.filter(d => /low/.test(d[0])).map(d => d[1]), want.lo, `e ${e}: and its open dots the lows`);
    /* the dots sit on the drawn curve's own tops and bottoms (a quarter-hour apart in the path) */
    const pts = got.curve.slice(1).split(' L').map(p => p.split(' ').map(Number));
    const tops = [], bottoms = [];
    for (let i = 1; i < pts.length - 1; i++) {
      if (pts[i][1] < pts[i - 1][1] && pts[i][1] <= pts[i + 1][1]) tops.push(3 + (pts[i][0] - 516) / 330 * 24);
      if (pts[i][1] > pts[i - 1][1] && pts[i][1] >= pts[i + 1][1]) bottoms.push(3 + (pts[i][0] - 516) / 330 * 24);
    }
    const near = (list, mins) => mins.every(m => list.some(t => Math.abs(t * 60 - m) <= 16));
    ok(near(tops, want.hi) && near(bottoms, want.lo), `e ${e}: every dot is on a top or bottom of the drawn curve`);
    eq(await page.evaluate(() => document.querySelectorAll('#tideLive circle[data-min]').length), want.hi.length + want.lo.length, `e ${e}: and no other dot`);
  }
  const eOne = await page.evaluate(() => { const o = {}; for (let e = 0; e < 360; e++) { const d = MoonModel.tideDay(e); if (d.highs.length === 1 && o.high === undefined) o.high = e; if (d.lows.length === 1 && o.low === undefined) o.low = e; } return o; });
  await goTides(eOne.high);
  ok(/Only one high tide falls in these 24 hours/.test(await readout('highs')), 'a day with one high says so: ' + await readout('highs'));
  await goTides(eOne.low);
  ok(/Only one low tide falls in these 24 hours/.test(await readout('lows')), 'a day with one low says so: ' + await readout('lows'));
  await goTides(0);
  ok(/after midnight/.test(await readout('highs')) && !/Only one/.test(await readout('highs') + await readout('lows')), 'new moon: two highs and two lows in the 3 a.m. day, one of them after midnight');
  await goTides(45);
  ok(!/Only one/.test(await readout('highs') + await readout('lows')), 'and a day of four says nothing of the sort');
  ok(/nothing to do with the season/.test((await goTides(0), await readout('tidewords'))), 'spring tides: the words say it is not the season');
  ok(/work against each other/.test((await goTides(270), await readout('tidewords'))) && /small/.test(await readout('tidewords')), 'neap tides: the pulls work against each other, the range is small');
  ok(/shrinking toward neap/.test((await goTides(45), await readout('tidewords'))) && /growing toward spring/.test((await goTides(135), await readout('tidewords'))), 'in between has its own words, true both ways');

  /* ── a full orbit, a day at a time: both labels (and in between), each the model's ── */
  await goTides(0);
  const seen = new Set(); let allOwn = true, moved = 0;
  for (let i = 0; i < 30; i++) {
    await page.click('#step');
    const r = await page.evaluate(() => ({ e: window.mp.state.e, label: document.getElementById('tideLabelText').textContent, want: MoonModel.tideLabel(window.mp.state.e) }));
    seen.add(r.label); if (r.label !== r.want) allOwn = false; moved++;
  }
  eq([...seen].sort(), ['In between', 'Neap tides', 'Spring tides'], 'stepping the Moon a full orbit shows Spring tides, Neap tides and In between');
  ok(allOwn && moved === 30, 'and each label is the model\'s for the angle');
  ok(Math.abs((await st()).e - (360 / 29.530589 * 30) % 360) < 0.5, 'thirty days is one orbit and a half-day: the Moon is where thirty steps put it');

  /* ── the sizes, in the page and in fullscreen, in both views of the picture ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE); await settle(pg, 300);
    await pg.selectOption('#view', 'tides'); await settle(pg, 100);
    /* every fifth degree: text 24 px or more, every text inside and clear */
    let worstPx = Infinity; const probs = [];
    for (let e = 0; e < 360; e += 5) {
      await pg.evaluate(e => window.mp.apply(Object.assign({}, window.mp.state, { e, view: 'tides' })), e);
      const m = await pg.evaluate(MEASURE);
      worstPx = Math.min(worstPx, m.minPx);
      m.problems.slice(0, 3).forEach(p => probs.push('e ' + e + ': ' + p));
    }
    eq(probs.slice(0, 6), [], `${w}x${h} page: every text inside the picture and clear of the others, the Moon and the Sun, every 5 degrees`);
    ok(worstPx >= 24, `${w}x${h} page: the smallest text is ${worstPx.toFixed(2)} px as drawn (24 or more)`);
    await goTidesOn(pg, 180);
    const f1 = await pg.evaluate(FITS, false);
    ok(f1.stageIn, `${w}x${h} page: the whole stage is inside the window ${JSON.stringify(f1)}`);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${w}x${h}: no sideways scroll`);
    /* fullscreen: before, with a question open, after its reveal; each of the two questions */
    await pg.click('#full'); await settle(pg, 600);
    ok(await pg.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), `${w}x${h}: fullscreen`);
    for (const step of ['before', 'tspring', 'tneap']) {
      if (step !== 'before') {
        await pg.evaluate(id => { window.gate.close(); window.gate.show(id); }, step); await settle(pg, 250);
        ok(await pg.evaluate(() => document.getElementById('tideLabel').classList.contains('sim-veiled')), `${w}x${h} fullscreen ${step}: the label is veiled`);
      }
      const m = await pg.evaluate(MEASURE), f = await pg.evaluate(FITS, step !== 'before');
      ok(f.stageIn, `${w}x${h} fullscreen ${step}: the whole stage, graph and numbers are inside the window ${JSON.stringify(f.stage)}`);
      ok(m.minPx >= 24, `${w}x${h} fullscreen ${step}: text is ${m.minPx.toFixed(2)} px (24 or more)`);
      eq(m.problems.slice(0, 3), [], `${w}x${h} fullscreen ${step}: texts inside and clear`);
      if (step !== 'before') {
        await pg.evaluate(() => { window.gate.choose('spring'); window.gate.reveal(); }); await settle(pg, 250);
        const m2 = await pg.evaluate(MEASURE), f2 = await pg.evaluate(FITS, true);
        ok(f2.stageIn && f2.q, `${w}x${h} fullscreen after the ${step} reveal: stage inside, the question, the answer and the why inside ${JSON.stringify(f2.qBoxes)}`);
        ok(m2.minPx >= 24 && m2.problems.length === 0, `${w}x${h} fullscreen after the ${step} reveal: text ${m2.minPx.toFixed(2)} px, clear`);
        ok(!(await pg.evaluate(() => document.getElementById('tideLabel').classList.contains('sim-veiled'))), `${w}x${h}: the reveal brings the label back`);
      }
    }
    await pg.evaluate(() => { window.gate.close(); window.mounted.stage.exit(); }); await settle(pg, 300);
    eq(pg.__errs, [], `${w}x${h}: no page errors`);
    await pg.close();
  }
  async function goTidesOn(pg, e) { await pg.evaluate(e => window.mp.apply(Object.assign({}, window.mp.state, { e, view: 'tides' })), e); await settle(pg, 100); }

  /* ── 360 px: no sideways scroll, in either view ── */
  {
    const pg = await prepPage(browser, BASE, { width: 360, height: 740 });
    await pg.goto(URL_PAGE); await settle(pg, 300);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: Phases does not scroll sideways');
    await pg.selectOption('#view', 'tides'); await settle(pg, 200);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: Tides does not scroll sideways');
    await pg.evaluate(() => { window.mp.ask(); }); await settle(pg, 200);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: Tides with a question open does not scroll sideways');
    await pg.close();
  }

  /* the T key flips the view (fullscreen shows no toolbar) */
  await page.evaluate(() => { window.mp.apply(Object.assign({}, window.mp.state, { view: 'tides' })); document.activeElement && document.activeElement.blur(); });
  await page.keyboard.press('t'); await settle(page, 100);
  eq((await st()).view, 'phases', 'T flips Tides to Phases');
  await page.keyboard.press('t'); await settle(page, 100);
  eq((await st()).view, 'tides', 'and back');

  /* ── the label is the answer: veiled with the question, never said ── */
  await page.evaluate(() => window.gate.close());
  await goTides(30);
  await page.click('#ask');
  eq(await page.evaluate(() => window.gate.open), 'tspring', 'with Tides chosen Predict asks the full-moon question first');
  eq(await st(), { e: 180, view: 'tides' }, 'and puts the Moon at full, in Tides');
  eq(await page.evaluate(() => ['tideLabel', 'outs'].map(id => (id === 'outs' ? window.outs.el : document.getElementById(id)).classList.contains('sim-veiled'))), [true, true], 'the label on the stage and the readouts are veiled');
  eq(await page.evaluate(() => document.getElementById('tideLabel').getAttribute('aria-hidden')), 'true', 'and hidden from a screen reader');
  eq(await page.evaluate(() => document.getElementById('tideLive').classList.contains('sim-veiled')), false, 'the picture and the graph are not');
  await page.evaluate(() => { window.__said = []; const a = window.live.announce; window.live.announce = function (t) { window.__said.push(String(t)); return a.apply(this, arguments); }; });
  await page.click('#step'); await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 200 }))); await page.selectOption('#preset', 'neap');
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 180 })));
  await page.evaluate(() => { const live = document.querySelector('[aria-live]'); window.__live = live ? live.textContent : ''; });
  const said = await page.evaluate(() => window.__said.join(' | '));
  ok(said.length > 0 && !LABEL_WORDS.test(said.replace(/Prediction: [^|]*/g, '')), 'no announcement says the label while the question is open: ' + said.slice(0, 200));
  ok(!LABEL_WORDS.test(await page.evaluate(() => window.__live)), 'nor the live region');
  eq(await page.evaluate(() => window.phone.spec.onCommand('preset', 'Back to Phases')), false, 'the phone\'s Start from is refused while the question is open');
  eq(await st(), { e: 180, view: 'tides' }, 'and nothing moved');
  await page.evaluate(() => window.mp.apply(Object.assign({}, window.mp.state, { e: 200 })));
  await page.click('.sim-predict-choice >> text=Spring tides');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq((await st()).e, 180, 'the reveal puts the Moon back where the question had it');
  eq(await page.evaluate(() => document.getElementById('tideLabel').classList.contains('sim-veiled')), false, 'the reveal unveils the label');
  eq(await page.textContent('#tideLabelText'), 'Spring tides', 'it reads Spring tides at full moon');
  ok(/Answer: Spring tides/.test(await page.textContent('.sim-predict')) && /nothing to do with the season/.test(await page.textContent('.sim-predict')), 'the answer and the not-the-season line');
  await page.click('#ask');
  eq([await page.evaluate(() => window.gate.open), (await st()).e], ['tneap', 90], 'the second Tides question is first quarter');
  await page.click('.sim-predict-actions button >> text=Reveal');
  eq(await page.textContent('#tideLabelText'), 'Neap tides', 'and its answer is Neap tides');
  await page.click('#ask');
  eq(await page.evaluate(() => window.gate.open), 'tspring', 'the Tides questions go round');
  await page.evaluate(() => window.gate.close());
  eq(await page.evaluate(() => document.getElementById('tideLabel').classList.contains('sim-veiled')), false, 'closing a question leaves nothing veiled');

  /* ── presets and the phone's View ── */
  await page.selectOption('#preset', 'spring');
  eq(await st(), { e: 180, view: 'tides' }, 'the Spring tides preset: full moon, Tides');
  await page.selectOption('#preset', 'neap');
  eq(await st(), { e: 90, view: 'tides' }, 'the Neap tides preset: first quarter, Tides');
  eq(await page.textContent('#tideLabelText'), 'Neap tides', 'and it says so');
  await page.selectOption('#preset', 'solar');
  eq((await st()).view, 'phases', 'an eclipse preset goes back to Phases');
  await page.selectOption('#view', 'tides'); await page.selectOption('#preset', 'full');
  eq(await st(), { e: 180, view: 'tides' }, 'a phase preset keeps the view chosen');
  await page.selectOption('#preset', 'phasesview');
  eq(await st(), { e: 90, view: 'phases' }, 'Back to Phases (first quarter) closes Tides');
  eq(await page.evaluate(() => window.phone.spec.commands.map(c => c.id)), ['play', 'step', 'preset', 'ask', 'reveal'], 'the phone\'s pad is the five commands every sim has: it reaches the view through Start from');
  eq(await page.evaluate(() => window.phone.spec.groups[0].items.map(i => i.label).slice(-3)), ['Tides at full moon', 'Tides at first quarter', 'Back to Phases'], 'and Start from offers the two Tides presets and the way back');

  /* ── a link ── */
  await page.selectOption('#view', 'tides');
  const pl = await page.evaluate(() => JSON.stringify(window.simState.payload()));
  eq(JSON.parse(pl).values.view, 'tides', 'a Tides link carries the view');
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { e: 135, nu: 30, tilted: true, south: false, view: 'tides' } })); await settle(sp, 300);
  eq(await sp.evaluate(() => [window.mp.state.e, window.mp.state.view, document.getElementById('view').value, document.getElementById('tides').style.display, window.loop.running]), [135, 'tides', 'tides', '', false], 'a Tides link opens Tides, paused');
  await sp.goto(await link({ schema: 1, values: { e: 200, nu: 30, tilted: false, south: true } })); await settle(sp, 300);
  eq(await sp.evaluate(() => [window.mp.state.e, window.mp.state.view, window.mp.state.tilted]), [200, 'phases', false], 'an old link (no view) opens Phases');
  await sp.goto(await link({ schema: 1, values: { e: 200, view: 'sideways' } })); await settle(sp, 300);
  eq(await sp.evaluate(() => window.mp.state.view), 'phases', 'a junk view opens Phases');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page errors on the shared pages');
  await sp.close();

  /* ── what is DRAWN is the model's, at eight angles: the stage's curves and water, and the sheet's graphs (a wrong picture fails here) ── */
  for (const e of [0, 45, 90, 135, 180, 225, 270, 315]) {
    await goTides(e);
    await page.evaluate(() => window.sheet.render());
    const r = await page.evaluate(e => {
      const pts = id => document.getElementById(id).getAttribute('d').replace(/^M/, '').replace(/Z$/, '').split(' L').map(p => p.split(' ').map(Number));
      const worst = (list, fn) => Math.max.apply(null, list.map(p => fn(p)));
      const M = MoonModel, out = {};
      const stageT = p => 3 + (p[0] - 516) / 330 * 24, stageY = h => 172 - 80 * h;
      out.total = worst(pts('tideCurve'), p => Math.abs(p[1] - stageY(M.tideHeight(stageT(p), e))));
      out.moon = worst(pts('tideMoonCurve'), p => Math.abs(p[1] - stageY(M.tideMoon(stageT(p), e))));
      out.sun = worst(pts('tideSunCurve'), p => Math.abs(p[1] - stageY(M.tideSun(stageT(p)))));
      out.span = [pts('tideCurve')[0][0], pts('tideCurve').slice(-1)[0][0]];
      const rad = (id, fn) => worst(pts(id), p => { const a = Math.atan2(p[1] - 200, -(p[0] - 248)) * 180 / Math.PI, r = Math.hypot(p[0] - 248, p[1] - 200); return Math.abs(r - 60 * fn(a)); });
      out.water = rad('tideWater', a => M.bulgeFactor(a, e));
      out.moonB = rad('tideBulgeMoon', a => M.bulgeMoonOnly(a, e));
      out.sunB = rad('tideBulgeSun', a => M.bulgeSunOnly(a));
      const mt = document.getElementById('moon').getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/);
      out.moonAt = [Math.abs(+mt[1] - (248 - 100 * Math.cos(e * Math.PI / 180))), Math.abs(+mt[2] - (200 + 100 * Math.sin(e * Math.PI / 180)))];
      out.words = [document.getElementById('tideLabelText').textContent, document.getElementById('tideRangeText').textContent, M.tideKind(e)];
      const sg = svg => [...svg.querySelectorAll('path')].filter(p => p.getAttribute('stroke-width') === '3.2')[0];
      const sheetPts = svg => sg(svg).getAttribute('d').replace(/^M/, '').split(' L').map(p => p.split(' ').map(Number));
      out.sheet = [...document.querySelectorAll('#printArea .mp-sheetgraph svg')].map(svg => worst(sheetPts(svg), p => Math.abs(p[1] - (141 - 69.4 * M.tideHeight(3 + (p[0] - 58) / 564 * 24, e)))));
      out.sheetSpan = [...document.querySelectorAll('#printArea .mp-sheetgraph svg')].map(svg => { const q = sheetPts(svg); return [q[0][0], q.slice(-1)[0][0]]; });
      out.sheetSetup = document.querySelector('#printArea .sim-sheet-setup').textContent;
      return out;
    }, e);
    ok(r.total < 0.5 && r.moon < 0.5 && r.sun < 0.5, `e ${e}: the drawn total, Moon's and Sun's curves are the model's (worst ${r.total}, ${r.moon}, ${r.sun} units off)`);
    ok((await readout('range')).includes({ spring: 'big', neap: 'small', between: 'changing' }[r.words[2]]), `e ${e}: the side column's Range row has the same word: ` + await readout('range'));
    eq(r.span, [516, 846], `e ${e}: the curve spans the graph, 3 a.m. to 3 a.m.`);
    ok(r.water < 0.3 && r.moonB < 0.3 && r.sunB < 0.3, `e ${e}: the drawn water and the two bulges are the model's, not mirrored, not another size (${r.water}, ${r.moonB}, ${r.sunB})`);
    ok(r.moonAt[0] < 0.2 && r.moonAt[1] < 0.2, `e ${e}: the Moon is drawn where the angle says`);
    eq(r.words, [{ spring: 'Spring tides', neap: 'Neap tides', between: 'In between' }[r.words[2]], { spring: 'The range is big', neap: 'The range is small', between: 'The range is changing' }[r.words[2]], r.words[2]], `e ${e}: the stage's label and its range words are the model's kind, big for spring and small for neap`);
    ok(r.sheet.length === 2 && r.sheet.every(x => x < 0.2), `e ${e}: both graphs on the sheet are this day's curve (worst ${r.sheet})`);
    eq(r.sheetSpan, [[58, 622], [58, 622]], `e ${e}: and span 3 a.m. to 3 a.m.`);
    ok(r.sheetSetup.includes(e + '°') && r.sheetSetup.includes(await page.evaluate(e => MoonModel.phaseName(e), e)), `e ${e}: the sheet's setup names this Moon position`);
  }

  /* choosing a view announces the NEW view, and the T key too */
  await goTides(180);
  await page.selectOption('#view', 'phases');
  await page.evaluate(() => { window.__said = []; const a = window.live.announce; window.live.announce = function (t) { window.__said.push(String(t)); return a.apply(this, arguments); }; });
  await page.selectOption('#view', 'tides');
  let said2 = await page.evaluate(() => window.__said.join(' | '));
  ok(/^Tides view\. Full moon: Spring tides/.test(said2), 'choosing Tides says the Tides words, not the Phases ones: ' + said2);
  await page.evaluate(() => { window.__said = []; });
  await page.selectOption('#view', 'phases');
  said2 = await page.evaluate(() => window.__said.join(' | '));
  ok(/^Phases view\. Full moon, 100 percent lit/.test(said2), 'choosing Phases says the Phases words: ' + said2);
  await page.evaluate(() => { window.__said = []; document.activeElement && document.activeElement.blur(); });
  await page.keyboard.press('t'); await settle(page, 100);
  ok(/^Tides view\. Full moon: Spring tides/.test(await page.evaluate(() => window.__said.join(' | '))), 'the T key says the new view too');
  await page.keyboard.press('t'); await settle(page, 100);

  /* ── the Tides sheet: the graph, the table, the key on a page of its own ── */
  await goTides(135);
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea'), key = a.querySelector('.mp-key');
    return {
      title: a.querySelector('.sim-sheet-title').textContent, graphs: a.querySelectorAll('.mp-sheetgraph').length,
      circles: a.querySelectorAll('.mp-circle').length, rows: a.querySelectorAll('.sim-sheet-data tbody tr').length,
      keyTitle: key && key.querySelector('.sim-sheet-title').textContent, keyBreak: key && getComputedStyle(key).breakBefore,
      keyDots: key && key.querySelectorAll('svg circle').length, studentDots: [...a.querySelectorAll('.mp-tidegraph svg circle')].length,
      invented: /Gull Harbor is invented/.test(a.textContent) && /real tides depend on the coast/i.test(a.textContent),
      keyText: key && key.textContent,
      all: a.textContent
    };
  });
  eq([sheet.title, sheet.graphs, sheet.circles], ['Tides observation sheet', 2, 0], 'the Tides sheet: its own title, the graph twice (sheet and key), no phase circles');
  eq(sheet.keyTitle, 'Tides observation sheet: answer key', 'the key is headed as the key');
  eq(sheet.keyBreak, 'page', 'and starts a new page');
  eq(sheet.studentDots, 0, 'the student\'s graph has no dots marking the answers');
  eq(sheet.keyDots, await page.evaluate(() => { const d = MoonModel.tideDay(135); return d.highs.length + d.lows.length; }), 'the key\'s graph marks the day\'s tides');
  ok(!/metre/i.test(sheet.all) && /Why two high tides\? Earth turns once a day through both bulges/.test(sheet.keyText) && /Why is the range big or small\?/.test(sheet.keyText), 'the sheet says meters, and its key says why two high tides and why the range is what it is');
  ok(/a curve cut off by the edge of the graph is not a tide/.test(sheet.all), 'the sheet says that a curve cut by the edge is not a tide');
  ok(sheet.invented, 'the sheet says once that Gull Harbor is invented and real tides depend on the coast');
  ok(/In between: the range between high and low is growing toward spring tides/.test(sheet.keyText) && /stronger on the near side and weaker on the far side/.test(sheet.keyText) && !/centrifugal/i.test(sheet.all), 'the key has the day\'s words and the honest line about the near and far side, no centrifugal force');
  /* recheck of 2026-12-25: the key's times say which are highs and which are lows (60: one high, 135: two and two), the 50 minutes are an average,
     and no words of either graph leave its picture (they were cut under DejaVu) */
  for (const e of [0, 60, 90, 135, 200, 318]) {
    await goTides(e);
    await page.evaluate(() => window.sheet.render());
    await page.emulateMedia({ media: 'print' });
    const k = await page.evaluate(e => {
      const M = MoonModel, d = M.tideDay(e), line = [...document.querySelectorAll('#printArea .mp-key p')].filter(p => /^Highs and lows:/.test(p.textContent))[0].textContent;
      const [, hi, lo] = line.match(/^Highs and lows: High: (.*) Low: (.*)$/) || [null, '', ''];
      const cut = [];
      document.querySelectorAll('#printArea .mp-sheetgraph svg').forEach(svg => svg.querySelectorAll('text').forEach(t => { const b = t.getBBox(); if (!b.width || b.x < 0 || b.x + b.width > 640 || b.y < -4 || b.y + b.height > 304) cut.push(t.textContent + ' ' + [b.x, b.x + b.width].map(Math.round)); }));
      return { line, cut, hi: d.highs.every(p => hi.includes(M.clockOf(p.t))) && !d.lows.some(p => hi.includes(M.clockOf(p.t) + ' (')), lo: d.lows.every(p => lo.includes(M.clockOf(p.t))) && !d.highs.some(p => lo.includes(M.clockOf(p.t) + ' (')),
        avg: /On average high tide comes about 50 minutes later/.test(document.querySelector('#printArea .mp-key').textContent) };
    }, e);
    ok(k.hi && k.lo, `e ${e}: the key's line names its highs and its lows: ${k.line}`);
    ok(k.avg, `e ${e}: the key says 50 minutes on average`);
    eq(k.cut, [], `e ${e}: every word of both graphs on the sheet is inside its picture`);
    eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, `e ${e}: the sheet and its key are two pages`);
    await page.emulateMedia({ media: 'screen' });
  }
  await goTides(135);
  await page.evaluate(() => window.sheet.render());
  await page.click('#preview');
  await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 2', 'the preview is two pages: the sheet and its key');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, 'Chromium prints two pages, as the preview said');
  await page.emulateMedia({ media: 'screen' });
  await page.selectOption('#view', 'phases');
  await page.evaluate(() => window.sheet.render());
  eq(await page.evaluate(() => [document.querySelectorAll('#printArea .mp-circle').length, document.querySelectorAll('#printArea .mp-key').length]), [8, 0], 'with Phases chosen the sheet is the eight-circle sheet, no key');

  /* ── axe in both themes, in Tides, with a question up; nothing stored ── */
  await goTides(180);
  const scan1 = await a11yScan(page);
  eq(scan1.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (Tides, light)');
  await page.evaluate(() => window.mp.ask());
  const scan2 = await a11yScan(page);
  eq(scan2.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a Tides question up');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await settle(page, 300);
  await goTides(0);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (Tides, dark)');
  eq(page.__errs, [], 'no page errors in the dark theme');

  /* ── reduced motion: a Tides link opens paused and Play still works at 1x ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(await link({ schema: 1, values: { e: 0, view: 'tides' } }) + '&autoplay=1'); await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running, window.mp.state.view]), [true, false, 'tides'], 'under reduced motion a Tides link opens paused');
  await rp.click('#play'); await settle(rp, 400);
  ok(await rp.evaluate(() => window.mp.state.e) > 0, 'Play is allowed, and the water follows the Moon');
  await rp.click('#play');
  eq(rp.__errs, [], 'no page errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-tides: ${passed} passed, ${failed} FAILED` : `smoke-tides: ${passed} passed`);
process.exit(failed ? 1 : 0);
