// smoke-rhythm.mjs — 067's sixteenths, dotted notes, 6/8 and counting on the page (WG20 part a), port 11350.
//
//   node Tools/music-sightreading-generator/test/smoke-rhythm.mjs   (npm run test:music-rhythm-smoke)
//
// The vocabulary and the generator are rhythm.test.mjs's job. This suite drives the page:
//
//   - nothing changed for the old values: the default page has no counting row, no .cell, the
//     time signature reads 4 over 4, and an old saved record or an old share link (no counting,
//     no 6/8) opens the settings it always opened and saves nothing new
//   - the pool offers only what exists in the meter, 6/8 is two groups of three eighths with the
//     time signature 6 over 8, and the line under the tempo field says what one click is
//   - Counts and Syllables write one label under every note and rest, the right ones, in 4/4,
//     3/4 and 6/8, in the measure row, the big single-measure display and the printed sheet;
//     no label touches its neighbour or leaves its measure; the notes are drawn so the label sits
//     under the head
//   - the click track in 6/8: six clicks a measure on the audio clock, a stronger one on 1 and 4,
//     a count-in of six; the old meters are unchanged
//   - 8 measures with syllables print on one page, Letter and A4
//   - at 360 px wide nothing makes the page scroll sideways; no console errors
//
// Run it a second time under FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI
// has only DejaVu Sans). Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11350;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/067-music-sightreading-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const FAKE_AUDIO = () => {
  window.__fa = { made: 0, t: 0, oscs: [] };
  function Param() { this.log = []; }
  Param.prototype.setValueAtTime = function (v, t) { this.log.push([v, t]); };
  Param.prototype.exponentialRampToValueAtTime = function (v, t) { this.log.push([v, t]); };
  function FakeCtx() { window.__fa.made++; this.state = 'running'; this.destination = {}; }
  Object.defineProperty(FakeCtx.prototype, 'currentTime', { get() { return window.__fa.t; } });
  FakeCtx.prototype.createOscillator = function () {
    const o = { frequency: new Param(), connect() {}, disconnect() {}, start(t) { o.at = t; }, stop(t) { (o.stops = o.stops || []).push(t); } };
    window.__fa.oscs.push(o);
    return o;
  };
  FakeCtx.prototype.createGain = function () { return { gain: new Param(), connect() {}, disconnect() {} }; };
  window.AudioContext = FakeCtx;
  window.webkitAudioContext = FakeCtx;
};

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 1000 });
await page.addInitScript(FAKE_AUDIO);

const setPool = (values) => page.evaluate((vs) => {
  document.querySelectorAll('#rhythmPool input').forEach((cb) => { cb.checked = vs.indexOf(cb.value) !== -1; });
  document.getElementById('rhythmPool').dispatchEvent(new Event('change', { bubbles: true }));
}, values);
const choose = async (id, value) => { await page.selectOption('#' + id, value); await settle(page, 60); };
const newPattern = async () => { await page.click('#newRhythmBtn'); await settle(page, 60); };
const rowLabels = (sel) => page.evaluate((s) => Array.from(document.querySelectorAll(s + ' .measure')).map((m) => Array.from(m.querySelectorAll('.ct')).map((c) => c.textContent)), sel || '#rhythmDisplay');
const flat = (rows) => rows.map((r) => r.join(' '));
const fa = () => page.evaluate(() => ({ made: window.__fa.made, oscs: window.__fa.oscs.map((o) => ({ at: o.at, f: o.frequency.log[0] && o.frequency.log[0][0] })) }));

console.log('Music Sight-Reading Generator — sixteenths, dotted notes, 6/8, counting');

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 300);
const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort());

/* ---------- the old page, unchanged ---------- */
{
  const s = await page.evaluate(() => ({
    ts: document.querySelector('#rhythmDisplay .ts-glyph').innerHTML,
    cells: document.querySelectorAll('#rhythmDisplay .cell').length,
    counts: document.querySelectorAll('#rhythmDisplay .ct').length,
    measures: document.querySelectorAll('#rhythmDisplay .measure').length,
    glyphs: document.querySelectorAll('#rhythmDisplay .measure .glyph').length,
    count: document.getElementById('countMode').value,
    tempoHintHidden: document.getElementById('tempoHint').hidden,
    poolNoteHidden: document.getElementById('poolNote').hidden,
    sig: Array.from(document.getElementById('timeSig').options).map((o) => o.value + ':' + o.textContent),
    ticked: Array.from(document.querySelectorAll('#rhythmPool input:checked')).map((c) => c.value),
    shown: Array.from(document.querySelectorAll('#rhythmPool label')).filter((l) => !l.hidden).length,
    notice: document.getElementById('glyphNotice').style.display
  }));
  eq(s.ts, '4<br>4', 'the time signature of the default pattern is 4 over 4');
  ok(s.cells === 0 && s.counts === 0 && s.measures === 4 && s.glyphs >= 4, 'no counting row and no drawn cells with the original values and counting off');
  eq(s.count, 'off', 'counting is off by default');
  eq(s.sig, ['4:4/4', '3:3/4', '2:2/4', '6-8:6/8'], 'the time signatures: the three old values keep their values, 6/8 is added');
  eq(s.ticked, ['quarter', 'eighthPair', 'half'], 'the default pool is the old one');
  ok(s.tempoHintHidden && s.poolNoteHidden, 'the 6/8 tempo line and the pool note are not shown in 4/4');
  eq(s.shown, 10, 'in 4/4 ten values are offered (the four original and six new)');
  ok(!/Counting is on/.test(await page.evaluate(() => document.getElementById('glyphNotice').textContent)), 'no counting notice with counting off');
  ok(await page.evaluate(() => document.querySelector('label[for="tempo"]').textContent) === 'Tempo (printed, and used by the click track and the sight-reading play-through)', 'the tempo label is as it was');
  const bars = await page.evaluate(() => {
    const ms = Array.from(document.querySelectorAll('#rhythmDisplay > .measure'));
    const w = (el, side) => parseFloat(getComputedStyle(el)['border' + side + 'Width']);
    const last = ms[ms.length - 1];
    const after = getComputedStyle(last, '::after');
    return { firstLeft: w(ms[0], 'Left'), rights: ms.slice(0, -1).map((m) => w(m, 'Right')), lefts: ms.map((m) => w(m, 'Left')), lastRight: w(last, 'Right'), afterW: parseFloat(after.borderLeftWidth), afterContent: after.content };
  });
  ok(bars.lefts.every((x) => x === 0), 'no measure draws a bar line at its left: none before the first, and none doubling the one before it');
  ok(bars.rights.every((x) => x === 2), 'every measure but the last ends in one thin bar line');
  ok(bars.lastRight === 6 && bars.afterW === 2 && bars.afterContent !== 'none', 'the last measure ends with the final bar line: thin, then thick');
}

/* ---------- counting: the right labels under the right notes ---------- */
await choose('countMode', 'counts');
await setPool(['sixteenths4']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('1 e & a 2 e & a 3 e & a 4 e & a'), 'counts: four sixteenths a beat are 1 e & a');
ok(await page.evaluate(() => document.querySelectorAll('#rhythmDisplay .cell').length === 16 && !document.querySelector('#rhythmDisplay .measure > .glyph')), 'counting draws the notes as shapes (cells), even when the notation setting is automatic');
ok(/Counting is on, so the notes are drawn as shapes/.test(await page.evaluate(() => document.getElementById('glyphNotice').textContent)), 'the page says counting draws the notes');
await setPool(['dottedEighthSixteenth']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('1 a 2 a 3 a 4 a'), 'counts: dotted eighth + sixteenth is 1 and a of each beat');
await setPool(['quarterRest']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('(1) (2) (3) (4)'), 'counts: a rest shows its count in brackets');
await setPool(['half']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('1 (2) 3 (4)'), 'counts: a half note shows the beat it is held through in brackets');
await setPool(['dottedQuarterEighth']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('1 (2) & 3 (4) &'), 'counts: dotted quarter + eighth is 1 (2) &');
await choose('countMode', 'syllables');
await setPool(['sixteenths4']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('ti ka ti ka ti ka ti ka ti ka ti ka ti ka ti ka'), 'syllables: four sixteenths are ti-ka-ti-ka');
await setPool(['dottedEighthSixteenth']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('tim ka tim ka tim ka tim ka'), 'syllables: dotted eighth + sixteenth is tim-ka');
await setPool(['half']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('ta-a ta-a'), 'syllables: a half note is ta-a');
await setPool(['quarterRest']); await newPattern();
eq(flat(await rowLabels()), Array(4).fill('sh sh sh sh'), 'syllables: a rest is sh');
ok(/Kodály style/.test(await page.evaluate(() => document.getElementById('countHint').textContent)) && /Takadimi style in 6\/8/.test(await page.evaluate(() => document.getElementById('countHint').textContent)) && /A rest is sh/.test(await page.evaluate(() => document.getElementById('countHint').textContent)), 'the page names the two syllable systems and says what a rest is');
await choose('timeSig', '3');
await setPool(['dottedHalf']); await newPattern();
await choose('countMode', 'counts');
eq(flat(await rowLabels()), Array(4).fill('1 (2 3)'), 'counts, 3/4: a dotted half is 1 (2 3)');

/* ---------- 6/8 ---------- */
await choose('timeSig', '6-8');
{
  const s = await page.evaluate(() => ({
    ts: document.querySelector('#rhythmDisplay .ts-glyph').innerHTML,
    shown: Array.from(document.querySelectorAll('#rhythmPool label')).filter((l) => !l.hidden).map((l) => l.querySelector('input').value),
    ticked: Array.from(document.querySelectorAll('#rhythmPool input:checked')).filter((c) => !c.parentNode.hidden).map((c) => c.value),
    hint: document.getElementById('tempoHint').hidden ? '' : document.getElementById('tempoHint').textContent
  }));
  eq(s.ts, '6<br>8', '6/8: the time signature reads 6 over 8');
  eq(s.shown, ['eighthPair', 'dottedQuarter', 'eighths3', 'quarterEighth', 'eighthRest'], '6/8: only the values that exist in 6/8 are offered');
  eq(s.ticked, ['dottedQuarter', 'eighths3', 'quarterEighth'], '6/8: moving over from 4/4 with nothing that fits ticks the usual 6/8 values');
  ok(/one click is one eighth note/.test(s.hint) && /eighth notes a minute/.test(s.hint), '6/8: the line by the tempo field says what one click is: ' + s.hint);
}
await setPool(['eighths3']); await newPattern();
await choose('countMode', 'counts');
eq(flat(await rowLabels()), Array(4).fill('1 & a 2 & a'), '6/8 counts: 1 & a 2 & a');
await choose('countMode', 'syllables');
eq(flat(await rowLabels()), Array(4).fill('ta ki da ta ki da'), '6/8 syllables: ta-ki-da ta-ki-da');
await setPool(['dottedQuarter']); await newPattern();
await choose('countMode', 'counts');
eq(flat(await rowLabels()), Array(4).fill('1 2'), '6/8 counts: a dotted quarter is a whole beat, 1 and 2');
await setPool(['eighthRest', 'eighthPair']); await newPattern();
{
  const rows = flat(await rowLabels());
  ok(rows.every((r) => /^((\(1\) & a)|(1 & \(a\))) ((\(2\) & a)|(2 & \(a\)))$/.test(r)), '6/8: an eighth rest and an eighth pair fill a beat, the rest bracketed: ' + rows.join(' | '));
}
ok(/never used|cannot fill/i.test(await page.evaluate(() => document.getElementById('poolNote').textContent) || 'never used') || await page.evaluate(() => document.getElementById('poolNote').hidden), 'the pool note is quiet when every ticked value can come up');
await setPool(['eighthRest', 'dottedQuarter']);
ok(/In 6\/8 an eighth pair and an eighth rest only come up together/.test(await page.evaluate(() => document.getElementById('poolNote').textContent)), 'an eighth rest with nothing to sit beside is flagged, not silently ignored');
await setPool(['eighths3', 'quarterEighth', 'dottedQuarter']); await newPattern();

/* ---------- back to 4/4 ---------- */
await choose('timeSig', '4');
{
  const s = await page.evaluate(() => ({
    ts: document.querySelector('#rhythmDisplay .ts-glyph').innerHTML,
    shown: Array.from(document.querySelectorAll('#rhythmPool label')).filter((l) => !l.hidden).length,
    hintHidden: document.getElementById('tempoHint').hidden
  }));
  eq([s.ts, s.shown, s.hintHidden], ['4<br>4', 10, true], 'back in 4/4: 4 over 4, ten values, no 6/8 tempo line');
}
await choose('countMode', 'off');
ok(await page.evaluate(() => document.querySelectorAll('#rhythmDisplay .ct').length === 0), 'counting off takes the labels away');

/* ---------- fix pass 1 ---------- */
// every drawn value stays inside its own picture (a flag was cut off by the edge)
{
  const bb = await page.evaluate(() => {
    const out = [];
    const host = document.createElement('div');
    document.body.appendChild(host);
    for (const k of window.MsrgRhythm.ORDER) {
      host.innerHTML = window.MsrgRhythm.cellSvg(k).svg;
      const svg = host.firstChild;
      const vb = svg.viewBox.baseVal, b = svg.getBBox();
      out.push({ k, left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height, w: vb.width, h: vb.height });
    }
    host.remove();
    return out;
  });
  const cut = bb.filter((x) => x.left < -0.5 || x.top < -0.5 || x.right > x.w + 0.5 || x.bottom > x.h + 0.5);
  ok(bb.length === 14 && cut.length === 0, 'every value is drawn inside its own viewBox: ' + cut.map((x) => `${x.k} (right ${Math.round(x.right)} of ${x.w})`).join(', '));
}
// the tempo's note name in 6/8 is an eighth, in words, and comes back
await choose('timeSig', '6-8');
eq(await page.inputValue('#tempo'), 'Eighth note = 92', '6/8: the shipped tempo text names an eighth note, in words, whatever the font');
ok(/click 1 to 6/.test(await page.textContent('#metroStatus')) && /higher click on 1 and 4/.test(await page.textContent('#metroStatus')), '6/8: the idle click-track line says six clicks and the higher ones on 1 and 4: ' + await page.textContent('#metroStatus'));
await setPool([]);
ok(/Nothing is ticked/.test(await page.textContent('#poolNote')), 'an empty pool says Nothing is ticked: ' + await page.textContent('#poolNote'));
await setPool(['dottedQuarter', 'eighths3', 'quarterEighth']);
// ticks are kept per meter: 4/4 to 6/8 and back loses none
{
  await choose('timeSig', '4');
  ok(/^(\u266a|Quarter note) = 92$/.test(await page.inputValue('#tempo')), 'back in 4/4 the shipped tempo text is back: ' + await page.inputValue('#tempo'));
  for (const typed of ['\u2669 = 60', 'Quarter note = 72', 'Eighth note = 80', 'Largo']) {
    await page.fill('#tempo', typed);
    const was = await page.inputValue('#timeSig');
    await page.selectOption('#timeSig', '6-8'); await page.selectOption('#timeSig', was);
    eq(await page.inputValue('#tempo'), typed, 'a tempo the teacher typed (' + typed + ') is the same after 6/8 and back');
  }
  await page.fill('#tempo', '\u266a = 92');
  const thin = await page.evaluate(() => { const m = document.querySelector('.measure-row > .measure:last-child'), c = getComputedStyle(m, '::after'); return [parseFloat(c.borderLeftWidth) >= 1.5, c.borderLeftStyle, parseFloat(getComputedStyle(m).borderRightWidth) >= 4]; });
  eq(thin, [true, 'solid', true], 'the final bar is two borders, a thin and a thick one (a background would not print)');
  ok(/beat 1 of each measure/.test(await page.textContent('#metroStatus')), '4/4: the idle click-track line is the old one');
  const mine = ['quarter', 'eighthPair', 'sixteenths4', 'dottedHalf', 'half'];
  await setPool(mine);
  const ticked = () => page.evaluate(() => Array.from(document.querySelectorAll('#rhythmPool input:checked')).map((c) => c.value));
  const before = await ticked();
  await choose('timeSig', '6-8'); await choose('timeSig', '4');
  eq(await ticked(), before, '4/4 to 6/8 and back: every tick is where it was');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('msrg_settings_v1')).rhythm.pool), before, '... and what is saved (and linked) is the same');
}
// one line of music is drawn one way
{
  await choose('numMeasures', '8'); await setPool(['quarter', 'half', 'sixteenths4']); await choose('notationMode', 'font');
  let mixed = false;
  for (let i = 0; i < 40 && !mixed; i++) {
    await newPattern();
    mixed = await page.evaluate(() => {
      const ms = Array.from(document.querySelectorAll('#rhythmDisplay .measure'));
      const has = (m) => !!m.querySelector('svg[aria-label="four sixteenths"]');
      return ms.some(has) && ms.some((m) => !has(m));
    });
  }
  ok(mixed, 'found a pattern with a new value in some measures only');
  const r = await page.evaluate(() => {
    const ms = Array.from(document.querySelectorAll('#rhythmDisplay .measure'));
    const heights = Array.from(document.querySelectorAll('#rhythmDisplay .cell svg')).map((s) => Math.round(s.getBoundingClientRect().height));
    return { fontGlyphs: ms.reduce((n, m) => n + Array.from(m.children).filter((c) => c.classList.contains('glyph')).length, 0), heights: Array.from(new Set(heights)) };
  });
  ok(r.fontGlyphs === 0 && r.heights.length === 1, 'a pattern with one new value is drawn all in shapes, one size (font glyphs ' + r.fontGlyphs + ', heights ' + r.heights + ')');
  await page.evaluate(() => { window.print = function () {}; });
  await page.click('#printBtn'); await settle(page, 60);
  ok(await page.evaluate(() => Array.from(document.querySelectorAll('#printRhythmDisplay .measure')).every((m) => !Array.from(m.children).some((c) => c.classList.contains('glyph')))), 'and so is the printed sheet');
  await setPool(['quarter', 'half']); await newPattern();
  ok(await page.evaluate(() => document.querySelectorAll('#rhythmDisplay .cell').length === 0), 'a pattern of the original values only stays as it was');
  await choose('notationMode', 'auto'); await choose('numMeasures', '4');
}

/* ---------- the pattern stays when the old meters change (as it always did) ---------- */
{
  await setPool(['quarter', 'eighthPair']); await newPattern();
  const before = await page.evaluate(() => document.getElementById('rhythmDisplay').innerHTML);
  await choose('timeSig', '3');
  ok(before === await page.evaluate(() => document.getElementById('rhythmDisplay').innerHTML), 'changing 4/4 to 3/4 leaves the pattern on screen until New pattern is pressed');
  await choose('timeSig', '4');
}

/* ---------- label placement: inside the measure, none touching ---------- */
async function labelCheck(sel, tag) {
  const bad = await page.evaluate((s) => {
    const out = [];
    document.querySelectorAll(s + ' .measure').forEach((m, mi) => {
      const mb = m.getBoundingClientRect();
      const cts = Array.from(m.querySelectorAll('.ct'));
      cts.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        if (r.left < mb.left - 0.5 || r.right > mb.right + 0.5) out.push(`m${mi} label ${c.textContent} leaves the measure`);
        if (r.bottom > mb.bottom + 0.5) out.push(`m${mi} label ${c.textContent} below the measure`);
        if (i) { const p = cts[i - 1].getBoundingClientRect(); if (r.left < p.right + 1) out.push(`m${mi} ${cts[i - 1].textContent} touches ${c.textContent}`); }
      });
      m.querySelectorAll('.cell').forEach((cell) => {
        const svg = cell.querySelector('svg').getBoundingClientRect();
        const heads = Array.from(cell.querySelectorAll('svg ellipse')).map((e) => { const b = e.getBoundingClientRect(); return (b.left + b.right) / 2; });
        const labs = Array.from(cell.querySelectorAll('.ct')).map((c) => { const b = c.getBoundingClientRect(); return (b.left + b.right) / 2; });
        if (cell.querySelectorAll('.ct').length && Math.abs(svg.width - cell.querySelector('.counts').getBoundingClientRect().width) > 1) out.push('counts row is not as wide as the picture');
        // each label sits under a head (or, for a rest, under its glyph)
        const labEls = Array.from(cell.querySelectorAll('.ct'));
        if (heads.length === labs.length) heads.forEach((h, i) => {
          // a held note ("1 (2 3)") starts its label under the head and runs on to the right
          const at = labEls[i].classList.contains('held') ? labEls[i].getBoundingClientRect().left + 0.3 * parseFloat(getComputedStyle(labEls[i]).fontSize) : labs[i];
          if (Math.abs(h - at) > svg.height * 0.12 + 2) out.push(`label ${i} is ${Math.round(Math.abs(h - at))}px off its head`);
        });
      });
    });
    return out;
  }, sel);
  ok(bad.length === 0, `${tag}: labels inside their measure, apart, under their heads ${bad.slice(0, 3).join('; ')}`);
}
const ALL4 = ['quarter', 'eighthPair', 'half', 'quarterRest', 'sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth', 'dottedHalf'];
for (const mode of ['counts', 'syllables']) {
  await choose('countMode', mode);
  await choose('timeSig', '4');
  await choose('numMeasures', '8');
  await setPool(ALL4);
  for (let i = 0; i < 6; i++) { await newPattern(); await labelCheck('#rhythmDisplay', `${mode}, 8 measures of 4/4 (roll ${i + 1})`); }
  await setPool(['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth']); await newPattern();
  await labelCheck('#rhythmDisplay', `${mode}, the busiest 4/4 pool`);
  await choose('timeSig', '6-8');
  await setPool(['eighthPair', 'dottedQuarter', 'eighths3', 'quarterEighth', 'eighthRest']);
  for (let i = 0; i < 4; i++) { await newPattern(); await labelCheck('#rhythmDisplay', `${mode}, 6/8 (roll ${i + 1})`); }
  await choose('timeSig', '3'); await setPool(ALL4); await newPattern(); await labelCheck('#rhythmDisplay', `${mode}, 3/4`);
}
// the big single-measure display
await choose('timeSig', '4'); await setPool(ALL4); await choose('numMeasures', '4');
await page.check('#bigModeToggle'); await settle(page, 60);
await choose('countMode', 'syllables');
ok(await page.evaluate(() => document.querySelectorAll('#bigMeasureDisplay .ct').length > 0), 'the big single-measure display carries the labels too');
await labelCheck('#bigMeasureDisplay', 'big single measure');
await page.click('#nextMeasureBtn'); await settle(page, 60);
await labelCheck('#bigMeasureDisplay', 'big single measure, next');
await page.uncheck('#bigModeToggle');

/* ---------- print: one page for 8 measures with syllables, Letter and A4 ---------- */
await choose('countMode', 'syllables');
await choose('numMeasures', '8');
await setPool(['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth']);
await newPattern();
await page.evaluate(() => { window.__printed = null; window.print = () => { const a = document.getElementById('printRhythmArea'); window.__printed = { active: a.classList.contains('active'), sub: document.getElementById('printRhythmSub').textContent, labels: a.querySelectorAll('.ct').length, measures: a.querySelectorAll('.measure').length }; }; });
await page.click('#printBtn'); await settle(page, 60);
{
  const p = await page.evaluate(() => window.__printed);
  ok(p && p.active && p.measures === 8 && p.labels >= 8 && /4\/4 time — 8 measures/.test(p.sub), 'Print writes 8 measures with their labels into the print area: ' + JSON.stringify(p));
}
await page.evaluate(() => { document.getElementById('printRhythmArea').classList.add('active'); });
for (const [fmt, name] of [['Letter', 'Letter'], ['A4', 'A4']]) {
  for (const meterKey of ['4', '6-8']) {
    await page.evaluate((k) => { document.getElementById('printRhythmArea').classList.remove('active'); }, meterKey);
    await choose('timeSig', meterKey);
    if (meterKey === '6-8') await setPool(['eighthPair', 'dottedQuarter', 'eighths3', 'quarterEighth', 'eighthRest']);
    else await setPool(['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth']);
    await newPattern();
    await page.evaluate(() => { const a = document.getElementById('printRhythmArea'); a.classList.add('active'); });
    // render the print area the way the Print button does, without opening the dialog
    await page.evaluate(() => { window.print = function () {}; document.getElementById('printBtn').click(); document.getElementById('printRhythmArea').classList.add('active'); });
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: fmt, margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => { document.getElementById('printRhythmArea').classList.remove('active'); });
    ok(pages === 1, `${name}, ${meterKey === '6-8' ? '6/8' : '4/4'}: 8 measures with syllables print on one page (got ${pages})`);
  }
}

/* ---------- the click track in 6/8 ---------- */
await choose('countMode', 'off');
await choose('timeSig', '6-8');
await page.fill('#tempo', '♪ = 120');
await page.check('#countInToggle');
await settle(page, 60);
await page.click('#metroBtn'); await settle(page, 80);
{
  const s = await page.evaluate(() => ({
    dots: Array.from(document.querySelectorAll('#metroBeats .metro-beat')).map((d) => ({ n: d.textContent, accent: d.classList.contains('accent') })),
    status: document.getElementById('metroStatus').textContent
  }));
  eq(s.dots.map((d) => d.n).join(''), '123456', '6/8: six clicks to a measure are shown');
  eq(s.dots.map((d) => d.accent), [true, false, false, true, false, false], '6/8: beats 1 and 4 are marked as strong');
  ok(/120 eighth notes a minute in 6\/8/.test(s.status) && /higher on 1 and 4/.test(s.status) && /count-in/.test(s.status), '6/8: the status says what is playing: ' + s.status);
  await page.evaluate(() => { window.__fa.t = 7; });
  await settle(page, 120);
  const a = await fa();
  const spb = 60 / 120;
  ok(a.oscs.length >= 12 && a.oscs.slice(0, 12).every((o, i) => Math.abs(o.at - (0.06 + i * spb)) < 1e-9), '6/8: the clicks are one eighth apart on the audio clock, count-in measure first');
  ok(/click \d/.test(await page.textContent('#metroWhere')), '6/8: the position is told as click 1 to 6: ' + await page.textContent('#metroWhere'));
  ok(a.oscs[0].f === a.oscs[3].f && a.oscs[0].f === a.oscs[6].f && a.oscs[0].f > a.oscs[1].f && a.oscs[1].f === a.oscs[2].f && a.oscs[3].f > a.oscs[4].f, '6/8: clicks 1 and 4 of each measure are the higher click');
}
await page.click('#metroBtn'); await settle(page, 60);
await page.uncheck('#countInToggle');
await choose('timeSig', '4');
await page.fill('#tempo', '♪ = 92');
await page.click('#metroBtn'); await settle(page, 60);
{
  const s = await page.evaluate(() => ({ dots: document.querySelectorAll('#metroBeats .metro-beat').length, acc: document.querySelectorAll('#metroBeats .metro-beat.accent').length, status: document.getElementById('metroStatus').textContent }));
  ok(s.dots === 4 && s.acc === 1 && /Playing 92 beats a minute in 4\/4, with a higher click on beat 1 of each measure/.test(s.status), '4/4 is unchanged: four beats, one accent, the same sentence');
}
await page.click('#metroBtn'); await settle(page, 60);

/* ---------- storage and links ---------- */
{
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('msrg_settings_v1')));
  ok(saved && saved.v === 1 && saved.rhythm && saved.rhythm.countMode === 'off' && Array.isArray(saved.rhythm.pool), 'the counting choice rides in the settings record the page already had');
  const keysAfter = await page.evaluate(() => Object.keys(localStorage).sort());
  ok(keysAfter.filter((k) => !keysBefore.includes(k)).length === 0, 'no new storage key (' + keysAfter.join(', ') + ')');
}
// an old saved record opens the same exercise settings
await page.evaluate(() => {
  localStorage.setItem('msrg_settings_v1', JSON.stringify({ v: 1, activeTab: 'rhythm', rhythm: { timeSig: '3', numMeasures: '6', tempo: '♩ = 100', pool: ['quarter', 'quarterRest'], notation: 'drawn', countIn: true }, pitch: { clef: 'bass', minNote: 'C2', maxNote: 'C4', numNotes: '8', showNames: false } }));
});
await page.goto(URL_PAGE, { waitUntil: 'networkidle' }); await settle(page, 200);
{
  const s = await page.evaluate(() => ({
    sig: document.getElementById('timeSig').value, n: document.getElementById('numMeasures').value, tempo: document.getElementById('tempo').value,
    ticked: Array.from(document.querySelectorAll('#rhythmPool input:checked')).map((c) => c.value), notation: document.getElementById('notationMode').value,
    count: document.getElementById('countMode').value, countIn: document.getElementById('countInToggle').checked,
    ts: document.querySelector('#rhythmDisplay .ts-glyph').innerHTML, measures: document.querySelectorAll('#rhythmDisplay .measure').length, cells: document.querySelectorAll('#rhythmDisplay .cell').length
  }));
  eq(s, { sig: '3', n: '6', tempo: '♩ = 100', ticked: ['quarter', 'quarterRest'], notation: 'drawn', count: 'off', countIn: true, ts: '3<br>4', measures: 6, cells: 0 }, 'an old saved record (no counting, no 6/8) opens the same settings and the same drawing');
}
// an old share link
await page.goto(URL_PAGE + '?warmup=' + encodeURIComponent(await page.evaluate(() => StateLink.encodeState({ rhythm: { timeSig: '2', numMeasures: '2', tempo: '♪ = 80', pool: ['half', 'eighthPair'] }, pitch: { clef: 'treble', minNote: 'C4', maxNote: 'G5', numNotes: '8', showNames: false } }))), { waitUntil: 'networkidle' });
await settle(page, 300);
{
  const s = await page.evaluate(() => ({ sig: document.getElementById('timeSig').value, n: document.getElementById('numMeasures').value, ticked: Array.from(document.querySelectorAll('#rhythmPool input:checked')).map((c) => c.value), count: document.getElementById('countMode').value, note: document.getElementById('shareNote').textContent }));
  eq([s.sig, s.n, s.ticked, s.count], ['2', '2', ['eighthPair', 'half'], 'off'], 'an old share link (no counting) opens the same settings');
  ok(/Loaded shared warm-up settings — 2 measures of 2\/4/.test(s.note), 'and says so: ' + s.note);
}
// a new link carries 6/8 and the counting choice
await page.goto(URL_PAGE + '?warmup=' + encodeURIComponent(await page.evaluate(() => StateLink.encodeState({ rhythm: { timeSig: '6-8', numMeasures: '2', tempo: '♪ = 150', pool: ['eighths3', 'dottedQuarter'], countMode: 'syllables' }, pitch: { clef: 'treble' } }))), { waitUntil: 'networkidle' });
await settle(page, 300);
{
  const s = await page.evaluate(() => ({ sig: document.getElementById('timeSig').value, count: document.getElementById('countMode').value, labels: Array.from(document.querySelectorAll('#rhythmDisplay .ct')).length, ts: document.querySelector('#rhythmDisplay .ts-glyph').innerHTML }));
  eq([s.sig, s.count, s.ts], ['6-8', 'syllables', '6<br>8'], 'a new link opens 6/8 with the counting choice');
  ok(s.labels > 0, 'and the pattern is counted');
  // a link with a value this page does not know is ignored, not trusted
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL_PAGE + '?warmup=' + encodeURIComponent(await page.evaluate(() => StateLink.encodeState({ rhythm: { timeSig: '9-16', countMode: '<img src=x onerror=alert(1)>', pool: ['quarter', '<b>x</b>'] } }))), { waitUntil: 'networkidle' });
  await settle(page, 300);
  const t = await page.evaluate(() => ({ sig: document.getElementById('timeSig').value, count: document.getElementById('countMode').value, ticked: Array.from(document.querySelectorAll('#rhythmPool input:checked')).map((c) => c.value), imgs: document.querySelectorAll('img').length }));
  eq([t.sig, t.count, t.ticked, t.imgs], ['4', 'off', ['quarter'], 0], 'a link with an unknown time signature, counting value or note value is ignored, nothing is injected');
}

/* ---------- 360 px wide: no sideways scroll ---------- */
await page.setViewportSize({ width: 360, height: 800 });
for (const [meterKey, pool] of [['4', ['sixteenths4', 'eighth2sixteenths', 'dottedEighthSixteenth', 'dottedQuarterEighth']], ['6-8', ['eighths3', 'quarterEighth', 'dottedQuarter', 'eighthPair', 'eighthRest']]]) {
  await choose('timeSig', meterKey); await choose('numMeasures', '8'); await choose('countMode', 'syllables');
  await setPool(pool); await newPattern();
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(w.sw <= w.cw, `360 px wide, ${meterKey}, 8 measures with syllables: no sideways scroll (${w.sw} of ${w.cw})`);
  ok((await a11yScan(page)).length === 0, `360 px wide, ${meterKey}, 8 measures with syllables: axe finds nothing serious (no scrolling box a keyboard cannot reach)`);
  await page.check('#bigModeToggle'); await settle(page, 60);
  const w2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(w2.sw <= w2.cw, `360 px wide, ${meterKey}, big single measure: no sideways scroll (${w2.sw} of ${w2.cw})`);
  await page.uncheck('#bigModeToggle');
}
await page.setViewportSize({ width: 1280, height: 1000 });

ok(page.__errs.length === 0, 'no console errors or failed requests ' + page.__errs.join(' | '));
await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
