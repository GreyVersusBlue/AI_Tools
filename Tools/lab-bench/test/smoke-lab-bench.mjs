// smoke-lab-bench.mjs — 147 Virtual Lab Bench in a real browser (S19 part 1, AI-245; part 2, AI-276).
//
//   node Tools/lab-bench/test/smoke-lab-bench.mjs   (npm run test:lab-bench-smoke)
//
// What it holds, for part 1 (the model, the graduated cylinder and the ruler, Reveal):
//   - the page opens at the 100 mL cylinder, Reading #1, with the readouts hidden and the picture named only
//     "Graduated cylinder, 100 millilitre"; nothing is stored;
//   - BEFORE REVEAL THE READING IS NOWHERE IN TEXT: for 12 readings of every cylinder, 12 of the ruler from zero, 12
//     off zero and the six practice readings, the page's text, every SVG text, every aria-label, aria-valuetext,
//     title and alt, and the live region hold neither the true value nor either end of its accepted range; Reveal
//     then shows all three, the smallest division, the tip and the count of reveals, and the picture's name says it;
//   - THE PICTURE IS THE MODEL: for every one of those readings the bottom of the drawn meniscus, read against the
//     drawn scale (two numbered marks), is the true value to 1e-6, and the top of the curve, where it climbs the
//     glass, reads higher; each end of the ruler's object, read against its magnified scale, gives the start and the
//     end, and end minus start is the reading;
//   - the controls, the presets, New reading (N), Reveal (R), guide lines (G), the two cylinder questions (P), the
//     practice run of six, and a snapshot whose file name carries no reading;
//   - THE LAYOUT, for every reading above, at 1280x720, 1920x1080 and 1024x768: every SVG text inside the picture and
//     inside its own box (the magnified window, a ruler inset, the ruler), no two texts overlapping, each 24 px or
//     more as drawn at 1280x720; the side column's text inside the column, revealed and not; the stage whole on
//     screen. At 360 px wide the page does not scroll sideways. Axe clean in both themes; nothing offsite.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
// Part 2 (AI-276) adds the triple-beam balance and the thermometer to all of the above (12 readings each, and the
// practice run now holds both), with the picture read back the same way (the thermometer's column top against its
// numbered marks; each rider against the numbers on its own beam, the front one again magnified, the three ADDED);
// the "Worked out" readout (the riders added; the ruler's end less its start, off zero only); a unit on every scale;
// the balance question; and "Set the riders yourself": the picture becomes a group of three slider handles, a key moves
// a rider exactly one notch (100 g, 10 g, 0.1 g), Shift a bigger step, a pointer drag snaps to a notch, and the reading
// follows. (The worksheet's preview is part 3's.)
// Exits 1 on any failure.
//
// Port 9245.
/* global BenchModel, BenchDraw -- the page's model and drawing globals, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9245;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/147-virtual-lab-bench.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
/* every reading the suite draws: [kind, size, rulerStart, no] or ['practice', index] */
const READINGS = [];
for (const size of ['cyl10', 'cyl25', 'cyl50', 'cyl100']) for (let n = 1; n <= 12; n++) READINGS.push({ kind: 'cylinder', size, rulerStart: 'zero', no: n, practice: null });
for (const rs of ['zero', 'off']) for (let n = 1; n <= 12; n++) READINGS.push({ kind: 'ruler', size: 'cyl100', rulerStart: rs, no: n, practice: null });
for (const kind of ['balance', 'thermo']) for (let n = 1; n <= 12; n++) READINGS.push({ kind, size: 'cyl100', rulerStart: 'zero', no: n, practice: null });
for (let k = 0; k < 6; k++) READINGS.push({ kind: 'cylinder', size: 'cyl100', rulerStart: 'zero', no: 1, practice: k });

/* sets the page to a reading, hidden or revealed, inside the page */
const SET = `(function (r, revealed) {
  var S = window.lb.state;
  S.kind = r.kind; S.size = r.size; S.rulerStart = r.rulerStart; S.no = r.no; S.practice = r.practice; S.revealed = !!revealed; S.setRiders = false;
  if (r.practice !== null) { var p = window.lb.practiceRun[r.practice], i = BenchModel.inst(p.instrument);
    S.kind = i.kind === 'ruler' || i.kind === 'cylinder' ? i.kind : p.instrument; if (i.kind === 'cylinder') S.size = p.instrument; else if (i.kind === 'ruler') S.rulerStart = p.rulerStart; }
  window.lb.refresh();
  return window.lb.current();
})`;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const last = () => page.evaluate(() => window.live.last());
  const label = () => page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'));

  /* ── opens at the 100 mL cylinder, Reading #1, hidden ── */
  eq([await readout('reading'), await readout('value'), await readout('range'), await readout('division'), await readout('reveals')],
    ['Reading #1', 'Hidden until Reveal', 'Hidden until Reveal', 'Hidden until Reveal', '0'], 'opens at Reading #1 with the reading hidden');
  eq(await label(), 'Graduated cylinder, 100 millilitre', 'the picture is named by its instrument alone');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('role')), 'img', 'and it is one image (nothing in it takes focus)');
  eq(await page.evaluate(() => [document.querySelector('[data-part="capacity"]').textContent, document.querySelector('[data-part="magnified"]').textContent]), ['100 mL', 'Magnified (mL)'], 'the whole cylinder is captioned 100 mL, the close-up "Magnified (mL)" (its unit)');
  eq(await page.evaluate(() => document.getElementById('tip').hidden), true, 'no tip before Reveal');
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg title, #svg desc')].length), 0, 'the picture has no <title> or <desc>');

  /* ── before Reveal the reading is nowhere in text; after it, it is ── */
  const leaks = await page.evaluate(({ READINGS, SET }) => {
    const set = eval(SET), bad = [], shown = [];
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (hay, s) => new RegExp('(^|[^0-9.])' + esc(s) + '(?![0-9])').test(hay);
    function allText() {
      const parts = [document.body.innerText];
      document.querySelectorAll('svg text').forEach(t => parts.push(t.textContent));
      document.querySelectorAll('*').forEach(n => ['aria-label', 'aria-valuetext', 'title', 'alt', 'aria-description', 'data-value'].forEach(a => { if (n.hasAttribute(a)) parts.push(n.getAttribute(a)); }));
      parts.push(window.live.last() || '');
      return parts.join(' | ');
    }
    for (const r of READINGS) {
      const cur = set(r, false), M = BenchModel, rg = M.accepted(cur.instrument, cur.value);
      const forms = [M.fmt(cur.instrument, cur.value), M.fmt(cur.instrument, rg.lo), M.fmt(cur.instrument, rg.hi)];
      const tag = (r.practice !== null ? 'practice ' + (r.practice + 1) : cur.instrument + ' ' + (r.kind === 'ruler' ? r.rulerStart + ' ' : '') + '#' + r.no) + ' (' + forms[0] + ')';
      const t = allText();
      forms.forEach(f => { if (has(t, f)) bad.push(tag + ': "' + f + '" is in the text before Reveal'); });
      if (cur.instrument === 'ruler' && cur.start > 0 && has(t, M.fmt('ruler', cur.end))) bad.push(tag + ': the end mark is written');
      set(r, true);
      const t2 = allText();
      forms.forEach(f => { if (!has(t2, f)) bad.push(tag + ': "' + f + '" is not shown after Reveal'); });
      shown.push(cur.text);
    }
    set(READINGS[0], false);
    return { bad, n: shown.length };
  }, { READINGS, SET });
  eq(leaks.bad.slice(0, 10), [], `before Reveal neither the value nor its range is in any text, aria-label, title or the live region; after Reveal all three are (${leaks.n} readings, ${leaks.bad.length} problems)`);

  /* ── the picture is the model ── */
  const drawn = await page.evaluate(({ READINGS, SET }) => {
    const set = eval(SET), bad = [];
    let cyl = 0, rul = 0, bal = 0, thm = 0;
    for (const r of READINGS) {
      const cur = set(r, false), M = BenchModel, I = M.inst(cur.instrument);
      const tag = cur.instrument + ' #' + r.no + (r.practice !== null ? ' practice ' + (r.practice + 1) : '') + ' (' + cur.text + ')';
      if (I.kind === 'thermometer') {
        thm++;
        const nums = [...document.querySelectorAll('#svg [data-part="scale"]')].map(t => ({ v: Number(t.textContent), y: Number(t.getAttribute('y')) - 11 }));
        if (nums.length < 2) { bad.push(tag + ': fewer than two numbered marks in view'); continue; }
        const longs = [...document.querySelectorAll('#svg .lb-tick-long')].map(l => Number(l.getAttribute('y1')));
        nums.forEach(n => { if (!longs.some(y => Math.abs(y - n.y) < 0.02)) bad.push(tag + ': the number ' + n.v + ' has no long mark beside it'); });
        const a = nums[0], b = nums[nums.length - 1], perUnit = (a.y - b.y) / (b.v - a.v);
        const top = a.v + (a.y - Number(document.querySelector('#svg [data-part="column"]').getAttribute('y'))) / perUnit;
        if (Math.abs(top - cur.value) > 1e-3) bad.push(tag + ': the top of the column reads ' + top);
        if (document.querySelector('#svg [data-part="capacity"]').textContent !== '°C' || document.querySelector('#svg [data-part="magnified"]').textContent !== 'Magnified (°C)') bad.push(tag + ': the thermometer has no °C on it');
        continue;
      }
      if (I.kind === 'balance') {
        bal++;
        const sum = [];
        for (const key of ['r500', 'r100', 'front']) {
          const beam = document.querySelector('#svg [data-part="beam-' + key + '"]');
          const nums = [...beam.querySelectorAll('[data-part="scale"]')].map(t => ({ v: Number(t.textContent), x: Number(t.getAttribute('x')) }));
          const a = nums[0], b = nums[nums.length - 1];
          sum.push(a.v + (Number(beam.querySelector('[data-part="pointer-' + key + '"]').getAttribute('x1')) - a.x) / ((b.x - a.x) / (b.v - a.v)));
        }
        const mag = document.querySelector('#svg [data-part="front"]');
        const mn = [...mag.querySelectorAll('[data-part="scale"]')].map(t => ({ v: Number(t.textContent), x: Number(t.getAttribute('x')) }));
        if (mn.length < 2) { bad.push(tag + ': fewer than two numbers on the magnified front beam'); continue; }
        const front = mn[0].v + (Number(mag.querySelector('[data-part="pointer-mag"]').getAttribute('x1')) - mn[0].x) / ((mn[mn.length - 1].x - mn[0].x) / (mn[mn.length - 1].v - mn[0].v));
        if (Math.abs(front - sum[2]) > 0.01) bad.push(tag + ': the front rider reads ' + sum[2] + ' on the beam, ' + front + ' magnified');
        const total = Math.round(sum[0]) + Math.round(sum[1]) + front;
        if (Math.abs(sum[0] - Math.round(sum[0])) > 1e-6 || Math.abs(sum[1] - Math.round(sum[1])) > 1e-6) bad.push(tag + ': a notch rider off its notch: ' + sum);
        if (Math.abs(total - cur.value) > 1e-3) bad.push(tag + ': the riders add to ' + total);
        continue;
      }
      if (I.kind === 'cylinder') {
        cyl++;
        /* the numbered marks: each number's long tick is the line whose y is the text's baseline less 11 */
        const nums = [...document.querySelectorAll('#svg [data-part="scale"]')].map(t => ({ v: Number(t.textContent), y: Number(t.getAttribute('y')) - 11 }));
        if (nums.length < 2) { bad.push(tag + ': fewer than two numbered marks in view'); continue; }
        const longs = [...document.querySelectorAll('#svg .lb-tick-long')].map(l => Number(l.getAttribute('y1')));
        nums.forEach(n => { if (!longs.some(y => Math.abs(y - n.y) < 0.02)) bad.push(tag + ': the number ' + n.v + ' has no long mark beside it'); });
        const a = nums[0], b = nums[nums.length - 1], perUnit = (a.y - b.y) / (b.v - a.v);
        if (Math.abs(perUnit - M.PX_PER_DIV / I.division) > 1e-6) bad.push(tag + ': the scale is ' + perUnit + ' px per mL');
        const bb = document.querySelector('#svg [data-part="meniscus"]').getBBox();
        const bottom = a.v + (a.y - (bb.y + bb.height)) / perUnit, top = a.v + (a.y - bb.y) / perUnit;
        if (Math.abs(bottom - cur.value) > 1e-3) bad.push(tag + ': the bottom of the meniscus reads ' + bottom);
        if (!(top > cur.value + 0.5 * I.division)) bad.push(tag + ': the top of the curve reads ' + top + ', not above the value');
        /* every tick in view is on a whole division */
        const ticks = [...document.querySelectorAll('#svg .lb-cylinder .lb-tick')].filter(l => l.closest('[clip-path]')).map(l => a.v + (a.y - Number(l.getAttribute('y1'))) / perUnit);
        ticks.forEach(v => { const k = v / I.division; if (Math.abs(k - Math.round(k)) > 1e-3) bad.push(tag + ': a mark at ' + v); });
        const gaps = ticks.slice(1).map((v, i) => Math.abs(v - ticks[i]));
        if (gaps.some(g => Math.abs(g - I.division) > 1e-3)) bad.push(tag + ': marks not one division apart');
      } else {
        rul++;
        const ends = [];
        for (const side of ['left', 'right']) {
          const box = document.querySelector('#svg [data-part="' + side + '"]');
          const nums = [...box.querySelectorAll('[data-part="scale"]')].map(t => ({ v: Number(t.textContent), x: Number(t.getAttribute('x')) }));
          if (nums.length < 2) { bad.push(tag + ': ' + side + ' end has fewer than two numbered marks'); ends.push(NaN); continue; }
          const a = nums[0], b = nums[nums.length - 1], perCm = (b.x - a.x) / (b.v - a.v);
          const obj = box.querySelector('.lb-object'), x = Number(obj.getAttribute('x')) + (side === 'right' ? Number(obj.getAttribute('width')) : 0);
          ends.push(a.v + (x - a.x) / perCm);
        }
        if (Math.abs(ends[0] - cur.start) > 1e-6) bad.push(tag + ': the left end reads ' + ends[0] + ', want ' + cur.start);
        if (Math.abs(ends[1] - cur.end) > 1e-6) bad.push(tag + ': the right end reads ' + ends[1] + ', want ' + cur.end);
        if (Math.abs(ends[1] - ends[0] - cur.value) > 1e-6) bad.push(tag + ': end minus start is ' + (ends[1] - ends[0]));
        if (r.practice === null && (r.rulerStart === 'zero') !== (cur.start === 0)) bad.push(tag + ': starts at ' + cur.start);
      }
    }
    set(READINGS[0], false);
    return { bad, cyl, rul, bal, thm };
  }, { READINGS, SET });
  eq(drawn.bad.slice(0, 10), [], `the drawing reads back as the model: the meniscus bottom (not its top) at the value on the drawn scale for ${drawn.cyl} cylinder readings, both ends of the object for ${drawn.rul} ruler readings, the column top for ${drawn.thm} thermometer readings, the three riders added for ${drawn.bal} balance readings`);
  ok(drawn.bal >= 12 && drawn.thm >= 12, 'the balance and the thermometer were among them');

  /* ── Reveal, New reading, the controls ── */
  await page.evaluate(() => window.lb.preset('cyl100'));
  await page.click('#reveal');
  const r1 = await page.evaluate(() => window.lb.current());
  eq([await readout('value'), await readout('range'), await readout('division'), await readout('reveals')], [r1.text, r1.rangeText, '1 mL', '1'], 'Reveal shows the value, the range, the smallest division and counts the reveal');
  ok(/^Reading #1 is \d+\.\d mL\. Accepted: \d+\.\d to \d+\.\d mL\. Put your eye level/.test(await last()), 'and says it: "Reading #1 is … mL. Accepted: … Put your eye level…"');
  eq(await page.evaluate(() => [document.getElementById('tip').hidden, document.getElementById('tip').textContent]), [false, BenchModelTip()], 'the cylinder tip shows');
  eq(await label(), `Graduated cylinder, 100 millilitre. Revealed: ${r1.text}, accepted ${r1.rangeText}.`, 'the picture\'s name says it once revealed');
  await page.click('#reveal');
  eq(await readout('reveals'), '1', 'Reveal again counts nothing new');
  await page.click('#next');
  eq([await readout('reading'), await readout('value'), await readout('reveals')], ['Reading #2', 'Hidden until Reveal', '1'], 'New reading: Reading #2, hidden again, the count kept');
  eq(await last(), 'Reading #2: 100 mL graduated cylinder.', 'and it says so without the reading');
  eq(await label(), 'Graduated cylinder, 100 millilitre', 'the picture is nameless again');
  await page.click('[data-sim-control="size"] input[value="cyl10"]');
  eq([await readout('reading'), await label()], ['Reading #2', 'Graduated cylinder, 10 millilitre'], 'Size 10 mL: the same reading number on the 10 mL cylinder');
  eq(await page.evaluate(() => window.lb.current()), await page.evaluate(() => BenchModel.randomReading('cyl10', 2)), 'and it is randomReading(cyl10, 2)');
  await page.click('[data-sim-control="kind"] input[value="ruler"]');
  eq(await page.evaluate(() => [document.querySelector('[data-sim-control="size"]').hidden, document.querySelector('[data-sim-control="rulerStart"]').hidden]), [true, false], 'Ruler: the size choice goes, "Object starts at" comes');
  eq(await label(), 'Ruler, 30 centimetre, the object starting at the zero mark', 'the ruler is named, from the zero mark');
  await page.click('[data-sim-control="rulerStart"] input[value="off"]');
  eq(await label(), 'Ruler, 30 centimetre, the object not starting at the zero mark', 'and not from zero');
  eq(await page.evaluate(() => window.lb.current().start > 0), true, 'and the object starts past 0');
  /* keys */
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('n');
  eq(await readout('reading'), 'Reading #3', 'N is New reading');
  await page.keyboard.press('g');
  eq(await page.evaluate(() => document.querySelectorAll('#svg [data-part="guide"]').length), 2, 'G puts a guide line down from each end of the object');
  await page.keyboard.press('r');
  eq(await readout('value'), await page.evaluate(() => window.lb.current().text), 'R is Reveal');
  ok(/subtract/.test(await page.textContent('#tip')), 'the ruler tip says to subtract');
  await page.keyboard.press('g');
  eq(await page.evaluate(() => document.querySelectorAll('#svg [data-part="guide"]').length), 0, 'G again takes them off');
  /* presets */
  await page.selectOption('#preset', 'cyl10');
  eq([await readout('reading'), await label(), await page.inputValue('#preset')], ['Reading #1', 'Graduated cylinder, 10 millilitre', ''], 'preset "Cylinder 10 mL": Reading #1 on the 10 mL cylinder, the menu back to "Choose…"');
  await page.selectOption('#preset', 'rulerZero');
  eq([await readout('reading'), await page.evaluate(() => window.lb.current().start)], ['Reading #1', 0], 'preset "Ruler from zero"');
  await page.selectOption('#preset', 'rulerOff');
  eq(await page.evaluate(() => window.lb.current().start > 0), true, 'preset "Ruler not from zero"');
  await page.selectOption('#preset', 'practice');
  const seq = [];
  for (let k = 0; k < 7; k++) { seq.push(await readout('reading') + ' ' + (await page.evaluate(() => window.lb.current().instrument))); await page.click('#next'); }
  eq(seq, ['Practice 1 of 6 cyl100', 'Practice 2 of 6 balance', 'Practice 3 of 6 ruler', 'Practice 4 of 6 thermo', 'Practice 5 of 6 ruler', 'Practice 6 of 6 cyl10', 'Practice 1 of 6 cyl100'], 'the practice run: six readings, every instrument, round again');
  eq(await page.evaluate(() => JSON.stringify(window.lb.practiceRun) === JSON.stringify(BenchModel.practice(1))), true, 'and it is BenchModel.practice(1)');
  await page.click('[data-sim-control="kind"] input[value="ruler"]');
  eq(await readout('reading'), 'Reading #1', 'changing the instrument leaves the practice run');
  /* the questions */
  await page.click('#ask');
  ok(/curves up at the edges/.test(await page.textContent('.sim-predict')), 'Predict asks which part of the curve we read');
  ok(/^Graduated cylinder, \d+ millilitre$/.test(await label()), 'and puts a cylinder up for it (it was on the ruler)');
  await page.click('.sim-predict [data-sim-choice="bottom"]');
  const res = await page.evaluate(() => window.gate.reveal());
  eq([res.answer, res.correct], ['bottom', true], 'the answer is the bottom of the curve');
  await page.evaluate(() => { window.gate.close(); window.gate.next(); });
  ok(/Which rider on the triple-beam balance do we set first/.test(await page.textContent('.sim-predict')), 'the second question: which rider first');
  eq(await label(), 'Triple-beam balance', 'and it puts the balance up for it');
  eq(await page.evaluate(() => window.gate.reveal().answer), 'r500', 'the largest first: the 100 g rider');
  ok(/one notch at a time/.test(await page.textContent('.sim-predict')), 'and says how');
  await page.evaluate(() => { window.gate.close(); window.gate.next(); });
  ok(/Where should our eye be/.test(await page.textContent('.sim-predict')), 'the third question: where should our eye be');
  ok(/^Graduated cylinder/.test(await label()), 'with a cylinder up again');
  eq(await page.evaluate(() => window.gate.reveal().answer), 'level', 'level with the liquid surface');
  await page.evaluate(() => window.gate.close());
  /* ── part 2: the instrument choice, the presets, Worked out, units ── */
  await page.click('[data-sim-control="kind"] input[value="balance"]');
  eq([await label(), await page.evaluate(() => [document.querySelector('[data-sim-control="size"]').hidden, document.querySelector('[data-sim-control="rulerStart"]').hidden, document.querySelector('[data-sim-control="setRiders"]').hidden])],
    ['Triple-beam balance', [true, true, false]], 'Instrument: Triple-beam balance; only "Set the riders yourself" shows');
  await page.click('[data-sim-control="kind"] input[value="thermo"]');
  eq([await label(), await page.evaluate(() => document.querySelector('[data-sim-control="setRiders"]').hidden)], ['Thermometer, degrees Celsius', true], 'Instrument: Thermometer');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="kind"] input')].map(i => i.value)), ['cylinder', 'balance', 'thermo', 'ruler', 'spring', 'stopwatch', 'beaker', 'displace', 'ph'], 'the four old instruments in their old order, then the five of WS12 (AI-426: a deliberate edit of this pin)');
  await page.selectOption('#preset', 'balance');
  eq([await readout('reading'), await label(), await page.evaluate(() => window.lb.current().instrument)], ['Reading #1', 'Triple-beam balance', 'balance'], 'preset "Triple-beam balance"');
  eq(await page.evaluate(() => document.querySelector('[data-sim-readout="work"]').hidden), false, 'the balance has a Worked out row');
  eq(await readout('work'), 'Hidden until Reveal', 'hidden until Reveal');
  await page.click('#reveal');
  const rb = await page.evaluate(() => window.lb.current());
  eq(await readout('work'), `${rb.riders.r500} g + ${rb.riders.r100} g + ${rb.riders.front.toFixed(2)} g = ${rb.text}`, 'Reveal: the three riders added');
  eq(await readout('division'), '0.1 g', 'the smallest division 0.1 g');
  ok(/^Reading #1 is [\d.]+ g\. \d+ g \+ \d+ g \+ [\d.]+ g = [\d.]+ g\. Accepted: /.test(await last()), 'and the announcement adds them');
  ok(/Zero the balance first/.test(await page.textContent('#tip')), 'the balance tip');
  eq(await page.evaluate(() => document.querySelector('#svg [data-part="units"]').textContent), 'Beams in grams', 'the beams are in grams');
  await page.selectOption('#preset', 'thermo');
  eq([await label(), await page.evaluate(() => document.querySelector('[data-sim-readout="work"]').hidden)], ['Thermometer, degrees Celsius', true], 'preset "Thermometer": no Worked out row');
  await page.selectOption('#preset', 'rulerOff');
  await page.click('#reveal');
  const ro = await page.evaluate(() => window.lb.current());
  eq(await readout('work'), `${ro.end.toFixed(2)} cm − ${ro.start.toFixed(2)} cm = ${ro.text}`, 'ruler not from zero, revealed: end less start, each to the estimated digit');
  eq(await page.evaluate(() => [document.querySelector('#svg [data-part="unit"]').textContent, ...[...document.querySelectorAll('#svg [data-part="inset-title"]')].map(t => t.textContent)]), ['cm', 'Left end (cm)', 'Right end (cm)'], 'the ruler says cm, and so do its close-ups');
  await page.selectOption('#preset', 'rulerZero');
  await page.click('#reveal');
  eq(await page.evaluate(() => document.querySelector('[data-sim-readout="work"]').hidden), true, 'a ruler from zero has nothing to subtract: no Worked out row');

  /* ── part 2: Set the riders yourself ── */
  await page.selectOption('#preset', 'balance');
  eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('role'), document.querySelectorAll('#svg .lb-handle').length]), ['img', 0], 'a seeded balance is one image, with no handles');
  const before = await page.evaluate(() => window.lb.current().riders);
  await page.click('[data-sim-control="setRiders"] input');
  eq(await page.evaluate(() => [document.getElementById('svg').getAttribute('role'), document.querySelectorAll('#svg .lb-handle[role="slider"]').length]), ['group', 3], 'Set the riders yourself: the picture is a group with three slider handles');
  eq([await readout('reading'), await page.evaluate(() => window.lb.current().riders)], ['Riders set by hand', before], 'the riders start where the reading had them');
  eq(await label(), 'Triple-beam balance, the riders set by hand', 'and the picture says so, without the reading');
  const step = async (key, press) => {
    await page.focus(`#svg .lb-handle[data-rider="${key}"]`);
    const a = await page.evaluate(() => window.lb.current().value);
    await page.keyboard.press(press);
    const b = await page.evaluate(() => window.lb.current());
    return [Math.round((b.value - a) * 100) / 100, b.riders];
  };
  await page.evaluate(() => { window.lb.state.riders = { r500: 200, r100: 40, front: 6.35 }; window.lb.refresh(); });
  eq((await step('front', 'ArrowRight'))[0], 0.1, 'front rider, Right: the reading goes up exactly one mark, 0.1 g');
  eq((await step('front', 'ArrowLeft'))[0], -0.1, 'Left: down 0.1 g');
  eq((await step('r100', 'ArrowRight'))[0], 10, 'middle rider, Right: up exactly one notch, 10 g');
  eq((await step('r500', 'ArrowRight'))[0], 100, 'back rider, Right: up exactly one notch, 100 g');
  eq((await step('r500', 'ArrowLeft'))[0], -100, 'Left: down one notch');
  eq((await step('front', 'Shift+ArrowRight'))[0], 1, 'Shift on the front rider: 1 g');
  eq((await step('r100', 'Shift+ArrowRight'))[0], 50, 'Shift on the middle rider: five notches, 50 g');
  eq(await page.evaluate(() => window.lb.current().riders), { r500: 200, r100: 100, front: 7.35 }, 'the riders are where the keys put them');
  eq((await step('r100', 'ArrowRight'))[0], 0, 'the middle rider stops at its last notch (100 g)');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-rider')), 'r100', 'focus stays on the rider through the redraws');
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .lb-handle')].map(h => h.getAttribute('aria-valuetext'))), ['200 g', '100 g', '7.35 g'], 'each rider says its own grams');
  /* a pointer drag snaps to a notch */
  const hb = await page.locator('#svg .lb-handle[data-rider="r500"]').boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  const per = await page.evaluate(() => { const r = document.getElementById('svg').getBoundingClientRect(); return r.width / 900 * (BenchDraw.BAL.X1 - BenchDraw.BAL.X0) / 5; });
  await page.mouse.move(hb.x + hb.width / 2 + per * 1.3, hb.y + hb.height / 2, { steps: 5 });
  await page.mouse.up();
  eq(await page.evaluate(() => window.lb.current().riders.r500), 300, 'a drag of 1.3 notches lands the back rider in the next notch (300 g)');
  await page.click('#reveal');
  eq(await readout('value'), '407.35 g', 'Reveal reads the riders set by hand: 300 + 100 + 7.35');
  eq(await readout('work'), '300 g + 100 g + 7.35 g = 407.35 g', 'and adds them');
  await page.keyboard.press('Tab');
  await page.focus('#svg .lb-handle[data-rider="front"]');
  await page.keyboard.press('ArrowRight');
  eq(await readout('value'), '407.45 g', 'once revealed, the reading follows the riders');
  await page.click('#next');
  eq([await readout('reading'), await page.evaluate(() => [document.getElementById('svg').getAttribute('role'), document.querySelectorAll('#svg .lb-handle').length])], ['Reading #2', ['img', 0]], 'New reading leaves "by hand": Reading #2, one image again');

  /* snapshot */
  await page.evaluate(() => window.lb.preset('cyl100'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#shot')]);
  eq(dl.suggestedFilename(), 'lab-bench-cyl100-reading-1.png', 'the snapshot\'s file name carries no reading');

  /* ── the layout, every reading, three sizes ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res2 = await page.evaluate(({ READINGS, SET, w }) => {
      const set = eval(SET), svg = document.getElementById('svg'), side = document.getElementById('panel'), bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const r of READINGS) for (const revealed of [false, true]) {
        const cur = set(r, revealed);
        const tag = cur.instrument + ' #' + r.no + (r.practice !== null ? ' p' + (r.practice + 1) : '') + (revealed ? ' revealed' : '');
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          /* a scale number stays inside its own box */
          if (x.t.getAttribute('data-part') === 'scale') {
            const inset = x.t.closest('.lb-inset'), cylF = x.t.closest('.lb-cylinder, .lb-thermo'), beam = x.t.closest('.lb-beam');
            const frame = inset ? inset.querySelector('.lb-frame') : cylF ? cylF.querySelector('.lb-frame') : beam ? beam.querySelector('.lb-beamface') : x.t.closest('.lb-overview').querySelector('.lb-rulerbody');
            if (!inside(x.r, frame.getBoundingClientRect(), 0.5)) bad.push(tag + ': a scale number outside its box: ' + x.s);
          }
          if (['inset-title', 'magnified'].includes(x.t.getAttribute('data-part')) && x.t.closest('.lb-inset') && !inside(x.r, x.t.closest('.lb-inset').querySelector('.lb-frame').getBoundingClientRect(), 0.5)) bad.push(tag + ': an inset title outside its box');
          if (x.t.getAttribute('data-part') === 'unit' && !inside(x.r, x.t.closest('.lb-overview').querySelector('.lb-rulerbody').getBoundingClientRect(), 0.5)) bad.push(tag + ': the ruler\'s cm outside the ruler');
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        /* the side column */
        if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
        const pr = side.getBoundingClientRect();
        const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          const pe = nd.parentElement;
          if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const rr of range.getClientRects()) if (rr.width && !inside(rr, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
        }
        /* readouts: label and value never overlap */
        document.querySelectorAll('#outs [data-sim-readout]').forEach(row => {
          const dt = row.querySelector('dt').getBoundingClientRect(), dd = row.querySelector('dd').getBoundingClientRect();
          if (hit(dt, dd)) bad.push(tag + ': a readout overlaps its label: ' + row.getAttribute('data-sim-readout'));
        });
        if (w === 1280) [...document.querySelectorAll('#outs dt, #outs dd, #tip')].forEach(e2 => { const px = parseFloat(getComputedStyle(e2).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
        if (bad.length > 40) break;
      }
      set(READINGS[0], false);
      return bad;
    }, { READINGS, SET, w });
    eq(res2.slice(0, 12), [], `${w}x${h}: every text inside its box, none overlapping, 24 px or more at 1280x720, for ${READINGS.length} readings hidden and revealed (${res2.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const p of ['cyl100', 'cyl10', 'balance', 'thermo', 'rulerOff']) {
    await page.evaluate(p => { window.lb.preset(p); window.lb.reveal(); }, p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p} revealed: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.lb.preset('rulerOff'); window.lb.setGuides(true); window.lb.reveal(); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  await page.evaluate(() => { window.lb.preset('balance'); window.lb.setByHand(true); window.lb.reveal(); });
  const scanHand = await a11yScan(page);
  eq(scanHand.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the riders set by hand (three slider handles)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.lb.preset('balance'); window.lb.setGuides(true); window.lb.reveal(); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark, the balance)');
  await page.evaluate(() => { window.lb.preset('thermo'); window.lb.reveal(); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark, the thermometer)');
  await page.evaluate(() => { window.lb.preset('cyl10'); window.lb.reveal(); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

function BenchModelTip() {
  return 'Put your eye level with the liquid\'s surface, then read the bottom of the curved surface (the meniscus), not where it climbs the glass.';
}

console.log(failed ? `smoke-lab-bench: ${passed} passed, ${failed} FAILED` : `smoke-lab-bench: ${passed} passed`);
process.exit(failed ? 1 : 0);
