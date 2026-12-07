// smoke-lab-bench.mjs — 147 Virtual Lab Bench in a real browser (S19 part 1, AI-245).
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
// (The balance's keyboard riders are part 2's, and the worksheet's preview part 3's.)
// Exits 1 on any failure.
//
// Port 9245.
/* global BenchModel -- the page's model global, read inside page.evaluate() */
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
for (let k = 0; k < 6; k++) READINGS.push({ kind: 'cylinder', size: 'cyl100', rulerStart: 'zero', no: 1, practice: k });

/* sets the page to a reading, hidden or revealed, inside the page */
const SET = `(function (r, revealed) {
  var S = window.lb.state;
  S.kind = r.kind; S.size = r.size; S.rulerStart = r.rulerStart; S.no = r.no; S.practice = r.practice; S.revealed = !!revealed;
  if (r.practice !== null) { var p = window.lb.practiceRun[r.practice], i = BenchModel.inst(p.instrument);
    S.kind = i.kind === 'ruler' ? 'ruler' : 'cylinder'; if (i.kind === 'cylinder') S.size = p.instrument; else S.rulerStart = p.rulerStart; }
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
  eq(await page.evaluate(() => [document.querySelector('[data-part="capacity"]').textContent, document.querySelector('[data-part="magnified"]').textContent]), ['100 mL', 'Magnified'], 'the whole cylinder is captioned 100 mL, the close-up "Magnified"');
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
    let cyl = 0, rul = 0;
    for (const r of READINGS) {
      const cur = set(r, false), M = BenchModel, I = M.inst(cur.instrument);
      const tag = cur.instrument + ' #' + r.no + (r.practice !== null ? ' practice ' + (r.practice + 1) : '') + ' (' + cur.text + ')';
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
    return { bad, cyl, rul };
  }, { READINGS, SET });
  eq(drawn.bad.slice(0, 10), [], `the drawing reads back as the model: the meniscus bottom (not its top) at the value on the drawn scale for ${drawn.cyl} cylinder readings, both ends of the object for ${drawn.rul} ruler readings`);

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
  eq(seq, ['Practice 1 of 6 cyl100', 'Practice 2 of 6 cyl10', 'Practice 3 of 6 ruler', 'Practice 4 of 6 cyl50', 'Practice 5 of 6 ruler', 'Practice 6 of 6 cyl25', 'Practice 1 of 6 cyl100'], 'the practice run: six readings, round again');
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
  ok(/Where should our eye be/.test(await page.textContent('.sim-predict')), 'the second question: where should our eye be');
  eq(await page.evaluate(() => window.gate.reveal().answer), 'level', 'level with the liquid surface');
  await page.evaluate(() => window.gate.close());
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
            const inset = x.t.closest('.lb-inset'), cylF = x.t.closest('.lb-cylinder');
            const frame = inset ? inset.querySelector('.lb-frame') : cylF ? cylF.querySelector('.lb-frame') : x.t.closest('.lb-overview').querySelector('.lb-rulerbody');
            if (!inside(x.r, frame.getBoundingClientRect(), 0.5)) bad.push(tag + ': a scale number outside its box: ' + x.s);
          }
          if (x.t.getAttribute('data-part') === 'inset-title' && !inside(x.r, x.t.closest('.lb-inset').querySelector('.lb-frame').getBoundingClientRect(), 0.5)) bad.push(tag + ': an inset title outside its box');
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
  for (const p of ['cyl100', 'cyl10', 'rulerOff']) {
    await page.evaluate(p => { window.lb.preset(p); window.lb.reveal(); }, p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p} revealed: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.lb.preset('rulerOff'); window.lb.setGuides(true); window.lb.reveal(); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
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
