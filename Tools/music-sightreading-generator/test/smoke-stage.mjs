// smoke-stage.mjs — 067's Project (fullscreen) view of the rhythm pattern (WG20 part b), port 11351.
//
//   node Tools/music-sightreading-generator/test/smoke-stage.mjs   (npm run test:music-stage)
//
// _shared/stage.js does the fullscreen; this suite holds what the page adds to it. In the window
// at 1280x720 and 1024x768, for the longest choices (8 measures of the busiest pool in 4/4 and
// in 6/8, with and without counts or syllables, and the big single measure) and before and after
// a new pattern: everything the class needs is inside the window with no scrolling (the buttons,
// every measure, every label, the time signature are measured against the window), no two labels
// touch, labels and buttons are 24 px or more, and the notes are as large as the room allows
// (22vh when it fits). Project, Exit projector, F, N, the arrow keys in the big single measure
// and Escape work; the click track can be started and stopped from the window; the page is axe
// clean in the window; leaving puts the page back as it was. It is run twice: with the machine's
// fonts and under FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI has only
// DejaVu). Set SHOTS_DIR to save a window-sized PNG of each state.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11351;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/067-music-sightreading-generator.html';
const SHOTS = process.env.SHOTS_DIR || '';
const FONT = process.env.FONTCONFIG_FILE ? 'dejavu' : 'system';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const FAKE_AUDIO = () => {
  window.__fa = { made: 0, t: 0, oscs: [] };
  function Param() { this.log = []; }
  Param.prototype.setValueAtTime = function (v, t) { this.log.push([v, t]); };
  Param.prototype.exponentialRampToValueAtTime = function (v, t) { this.log.push([v, t]); };
  function FakeCtx() { window.__fa.made++; this.state = 'running'; this.destination = {}; }
  Object.defineProperty(FakeCtx.prototype, 'currentTime', { get() { return window.__fa.t; } });
  FakeCtx.prototype.createOscillator = function () { const o = { frequency: new Param(), connect() {}, disconnect() {}, start(t) { o.at = t; }, stop() {} }; window.__fa.oscs.push(o); return o; };
  FakeCtx.prototype.createGain = function () { return { gain: new Param(), connect() {}, disconnect() {} }; };
  window.AudioContext = FakeCtx; window.webkitAudioContext = FakeCtx;
};

const ALL4 = ['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth', 'half', 'quarter', 'eighthPair', 'quarterRest', 'dottedHalf'];
const DENSE4 = ['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth'];
const DENSE68 = ['eighthPair', 'eighths3', 'quarterEighth', 'dottedQuarter', 'eighthRest'];
const SIMPLE4 = ['quarter', 'eighthPair', 'half'];

async function openPage(size, fallback) {
  const page = await prepPage(browser, BASE, size);
  await page.addInitScript(FAKE_AUDIO);
  if (fallback) await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('refused')); Element.prototype.webkitRequestFullscreen = undefined; });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const setPool = (page, values) => page.evaluate((vs) => {
  document.querySelectorAll('#rhythmPool input').forEach((cb) => { cb.checked = vs.indexOf(cb.value) !== -1; });
  document.getElementById('rhythmPool').dispatchEvent(new Event('change', { bubbles: true }));
}, values);
const choose = async (page, id, value) => { await page.selectOption('#' + id, value); await settle(page, 50); };

/** Everything measured against the window. */
const measureStage = (page, big) => page.evaluate((isBig) => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const stage = document.getElementById('rhythmStage');
  const area = document.getElementById(isBig ? 'bigMeasureDisplay' : 'rhythmDisplay');
  const out = { vw, vh, problems: [], note: 0, labels: 0, minLabelPx: 999, minButtonPx: 999, notePx: parseFloat(stage.style.getPropertyValue('--stage-note')) };
  const sr = stage.getBoundingClientRect();
  if (sr.left > 1 || sr.top > 1 || sr.right < vw - 1 || sr.bottom < vh - 1) out.problems.push(`stage box ${Math.round(sr.left)},${Math.round(sr.top)} ${Math.round(sr.width)}x${Math.round(sr.height)} does not fill the ${vw}x${vh} window`);
  const inside = (el, what) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5) out.problems.push(`${what} is outside the window (${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)})`);
  };
  if (area.scrollHeight > area.clientHeight + 1) out.problems.push(`the pattern area scrolls: ${area.scrollHeight} of ${area.clientHeight}`);
  if (area.scrollWidth > area.clientWidth + 1) out.problems.push(`the pattern area scrolls sideways: ${area.scrollWidth} of ${area.clientWidth}`);
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.problems.push('the page scrolls sideways');
  stage.querySelectorAll('.stage-bar button, .big-mode-wrap.active button, .big-mode-counter').forEach((b) => {
    if (getComputedStyle(b).display === 'none') return;
    inside(b, 'button ' + (b.id || b.textContent));
    out.minButtonPx = Math.min(out.minButtonPx, parseFloat(getComputedStyle(b).fontSize));
  });
  const measures = Array.from(area.querySelectorAll('.measure'));
  measures.forEach((m, i) => {
    inside(m, 'measure ' + (i + 1));
    const mb = m.getBoundingClientRect();
    const cts = Array.from(m.querySelectorAll('.ct'));
    cts.forEach((c, j) => {
      out.labels++;
      out.minLabelPx = Math.min(out.minLabelPx, parseFloat(getComputedStyle(c).fontSize));
      const r = c.getBoundingClientRect();
      if (r.left < mb.left - 0.5 || r.right > mb.right + 0.5) out.problems.push(`label ${c.textContent} leaves its measure`);
      if (j) { const p = cts[j - 1].getBoundingClientRect(); if (r.left < p.right + (isBig ? 5 : 1)) out.problems.push(`labels ${cts[j - 1].textContent} and ${c.textContent} touch`); }
    });
    measures.slice(0, i).forEach((o, k) => {
      const ob = o.getBoundingClientRect();
      if (mb.left < ob.right - 1 && mb.right > ob.left + 1 && mb.top < ob.bottom - 1 && mb.bottom > ob.top + 1) out.problems.push(`measures ${k + 1} and ${i + 1} overlap`);
    });
  });
  const ts = area.querySelector('.ts-glyph'); if (ts) inside(ts, 'time signature');
  out.measures = measures.length;
  const m0 = measures[0];
  out.noteH = m0 ? (m0.querySelector('svg') || m0).getBoundingClientRect().height : 0;
  return out;
}, big);

async function checkState(page, label, { big = false, minNote = 0, counting = false } = {}) {
  const m = await measureStage(page, big);
  ok(m.problems.length === 0, `${label}: everything is inside the ${m.vw}x${m.vh} window, no scrolling, nothing touching ${m.problems.slice(0, 4).join('; ')}`);
  if (counting) ok(m.labels > 0 && m.minLabelPx >= 24, `${label}: ${m.labels} labels, the smallest ${m.minLabelPx}px (24 or more)`);
  ok(m.minButtonPx >= 24, `${label}: the buttons and counter are ${m.minButtonPx}px (24 or more)`);
  ok(m.noteH >= minNote, `${label}: the notes are ${Math.round(m.noteH)}px high (at least ${minNote})`);
  return m;
}

console.log('Music Sight-Reading Generator — Project (fullscreen) view [' + FONT + ' fonts]');

for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const page = await openPage({ width: w, height: h }, false);
  const tag = `${w}x${h}`;
  // ---- the button, in and out
  eq(await page.textContent('#projectRhythmBtn'), 'Project', `${tag}: the button reads Project`);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('stageNewBtn')).display === 'none' && getComputedStyle(document.getElementById('stageMetroBtn')).display === 'none'), `${tag}: the window-only buttons are not on the ordinary page`);
  await choose(page, 'numMeasures', '4');
  await setPool(page, SIMPLE4);
  await choose(page, 'notationMode', 'font');
  await page.click('#newRhythmBtn'); await settle(page, 60);
  // the big measure's labels follow the notes: about a third of the note height
  {
    await choose(page, 'countMode', 'counts'); await page.check('#bigModeToggle'); await settle(page, 80);
    const r = await page.evaluate(() => { const m = document.querySelector('#bigMeasureDisplay .measure'); const f = parseFloat(getComputedStyle(m.querySelector('.ct')).fontSize); return { f, h: m.querySelector('svg').getBoundingClientRect().height }; });
    ok(r.f / r.h > 0.2 && r.f / r.h < 0.36, `${tag}: the labels under the big measure are ${(r.f / r.h).toFixed(2)} of the note height (about a third)`);
    await page.uncheck('#bigModeToggle'); await choose(page, 'countMode', 'off');
  }
  await page.click('#projectRhythmBtn'); await settle(page, 400);
  ok(await page.evaluate(() => document.getElementById('rhythmStage').classList.contains('is-fullscreen')), `${tag}: Project puts the pattern on stage`);
  eq(await page.textContent('#projectRhythmBtn'), 'Exit projector', `${tag}: the button now reads Exit projector`);
  const inRealFs = await page.evaluate(() => document.fullscreenElement === document.getElementById('rhythmStage'));
  console.log(`  (${tag}: ${inRealFs ? 'real fullscreen' : 'fallback overlay'})`);
  {
    const d = await page.evaluate(() => ({
      glyphs: document.querySelectorAll('#rhythmDisplay .measure > .glyph').length,
      cells: document.querySelectorAll('#rhythmDisplay .cell').length,
      lefts: Array.from(document.querySelectorAll('#rhythmDisplay .measure')).map((m) => parseFloat(getComputedStyle(m).borderLeftWidth)),
      heights: Array.from(new Set(Array.from(document.querySelectorAll('#rhythmDisplay .cell svg')).map((s) => Math.round(s.getBoundingClientRect().height))))
    }));
    ok(d.glyphs === 0 && d.cells > 0 && d.heights.length === 1, `${tag}: the window draws the original values as shapes whatever the notation setting says: one size of note (font glyphs ${d.glyphs}, sizes ${d.heights})`);
    ok(d.lefts.every((x) => x === 0), `${tag}: no bar line is drawn at the left of a measure in the window`);
  }
  let m = await checkState(page, `${tag} 4 measures of quarters, eighths, halves`, { minNote: Math.min(260, Math.round(h * 0.22)) - 30 });
  ok(m.notePx >= Math.min(260, Math.round(h * 0.22)) - 1 || m.notePx >= 100, `${tag}: simple content gets the projector size (${m.notePx}px)`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/b-stage-${tag}-simple-${FONT}.png` });
  ok((await a11yScan(page)).length === 0, `${tag}: axe finds nothing serious in the window`);

  // ---- the longest choices
  const cases = [
    ['8 measures of sixteenths and dotted notes, no counting', '4', DENSE4, 'off'],
    ['8 measures of sixteenths and dotted notes with counts', '4', DENSE4, 'counts'],
    ['8 measures of sixteenths and dotted notes with syllables', '4', DENSE4, 'syllables'],
    ['8 measures of everything in 4/4 with syllables', '4', ALL4, 'syllables'],
    ['8 measures of 6/8 with syllables', '6-8', DENSE68, 'syllables'],
    ['8 measures of 6/8 with counts', '6-8', DENSE68, 'counts']
  ];
  for (const [what, sig, pool, count] of cases) {
    await page.keyboard.press('Escape'); await settle(page, 200);
    if (await page.evaluate(() => document.getElementById('rhythmStage').classList.contains('is-fullscreen'))) await page.click('#projectRhythmBtn');
    await settle(page, 200);
    await choose(page, 'timeSig', sig); await choose(page, 'numMeasures', '8'); await choose(page, 'countMode', count);
    await setPool(page, pool);
    for (let roll = 0; roll < 3; roll++) {
      await page.click('#newRhythmBtn'); await settle(page, 60);
      await page.click('#projectRhythmBtn'); await settle(page, 350);
      m = await checkState(page, `${tag} ${what} (roll ${roll + 1})`, { counting: count !== 'off', minNote: 24 });
      if (roll === 0) console.log(`  ${tag} ${what}: note size ${m.notePx}px, ${m.measures} measures, ${m.labels} labels (smallest ${m.minLabelPx}px)`);
      if (roll === 0 && SHOTS) await page.screenshot({ path: `${SHOTS}/b-stage-${tag}-${sig === '6-8' ? '68' : '44'}-8m-${count}-${what.includes('everything') ? 'all' : 'dense'}-${FONT}.png` });
      // a new pattern from inside the window
      if (roll === 1) {
        await page.keyboard.press('n'); await settle(page, 120);
        await checkState(page, `${tag} ${what} after N (a new pattern)`, { counting: count !== 'off', minNote: 24 });
      }
      await page.click('#projectRhythmBtn'); await settle(page, 250);
    }
    await page.click('#projectRhythmBtn'); await settle(page, 350);
  }

  // ---- the big single measure, with the densest counting
  await page.keyboard.press('Escape'); await settle(page, 200);
  if (await page.evaluate(() => document.getElementById('rhythmStage').classList.contains('is-fullscreen'))) await page.click('#projectRhythmBtn');
  await choose(page, 'timeSig', '4'); await choose(page, 'numMeasures', '4'); await choose(page, 'countMode', 'syllables');
  await setPool(page, DENSE4);
  await page.click('#newRhythmBtn'); await page.check('#bigModeToggle'); await settle(page, 60);
  await page.click('#projectRhythmBtn'); await settle(page, 350);
  m = await checkState(page, `${tag} the big single measure of sixteenths with syllables`, { big: true, counting: true, minNote: 60 });
  ok(m.noteH > 80, `${tag}: the big measure is large (${Math.round(m.noteH)}px)`);
  const c1 = await page.textContent('#bigModeCounter');
  await page.keyboard.press('ArrowRight'); await settle(page, 120);
  const c2 = await page.textContent('#bigModeCounter');
  ok(/Measure 1 of 4/.test(c1) && /Measure 2 of 4/.test(c2), `${tag}: the right arrow steps to the next measure (${c1} -> ${c2})`);
  await checkState(page, `${tag} the big single measure, next measure`, { big: true, counting: true, minNote: 60 });
  await page.keyboard.press('ArrowLeft'); await settle(page, 120);
  ok(/Measure 1 of 4/.test(await page.textContent('#bigModeCounter')), `${tag}: the left arrow goes back`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/b-stage-${tag}-big-syllables-${FONT}.png` });
  ok((await a11yScan(page)).length === 0, `${tag}: axe finds nothing serious in the big single measure view`);
  await page.click('#projectRhythmBtn'); await settle(page, 350);
  await page.uncheck('#bigModeToggle');

  // ---- keys: F, Escape (the fallback), N, and the click track from the window
  await choose(page, 'countMode', 'off'); await setPool(page, SIMPLE4); await page.click('#newRhythmBtn');
  await page.keyboard.press('f'); await settle(page, 350);
  ok(await page.evaluate(() => document.getElementById('rhythmStage').classList.contains('is-fullscreen')), `${tag}: F puts the pattern on stage`);
  let changed = false;
  for (let i = 0; i < 4 && !changed; i++) {
    const was = await page.evaluate(() => document.getElementById('rhythmDisplay').innerHTML);
    await page.keyboard.press('n'); await settle(page, 100);
    changed = await page.evaluate((b) => document.getElementById('rhythmDisplay').innerHTML !== b, was);
  }
  ok(changed, `${tag}: N makes a new pattern from the window`);
  await page.click('#stageNewBtn'); await settle(page, 100);
  await page.click('#stageMetroBtn'); await settle(page, 100);
  let st = await page.evaluate(() => ({ made: window.__fa.made, label: document.getElementById('stageMetroBtn').textContent, pressed: document.getElementById('stageMetroBtn').getAttribute('aria-pressed'), outlined: document.querySelectorAll('#rhythmDisplay .measure.now-playing').length }));
  ok(st.made === 1 && /Stop click track/.test(st.label) && st.pressed === 'true', `${tag}: the click track starts from the window (${st.label})`);
  await page.evaluate(() => { window.__fa.t = 0.3; }); await settle(page, 120);
  ok(await page.evaluate(() => document.querySelectorAll('#rhythmDisplay .measure.now-playing').length === 1), `${tag}: the measure being played is outlined in the window`);
  await checkState(page, `${tag} while the click track plays`, { minNote: 24 });
  await page.click('#stageMetroBtn'); await settle(page, 100);
  ok(await page.evaluate(() => /Play click track/.test(document.getElementById('stageMetroBtn').textContent)), `${tag}: and stops from the window`);
  await page.keyboard.press('f'); await settle(page, 350);
  ok(await page.evaluate(() => !document.getElementById('rhythmStage').classList.contains('is-fullscreen') && !document.getElementById('rhythmStage').style.getPropertyValue('--stage-note')), `${tag}: F leaves the stage and the note size goes with it`);
  // typing in the tempo field is not a hotkey
  await page.focus('#tempo'); await page.keyboard.type('f'); await settle(page, 100);
  ok(await page.evaluate(() => !document.getElementById('rhythmStage').classList.contains('is-fullscreen')), `${tag}: typing an f in the tempo field does not open the stage`);
  await page.fill('#tempo', '♪ = 92');
  await page.close();
}

// ---- the fallback (a browser that refuses fullscreen): Escape leaves it
{
  const page = await openPage({ width: 1280, height: 720 }, true);
  await choose(page, 'numMeasures', '8'); await choose(page, 'countMode', 'counts'); await setPool(page, DENSE4); await page.click('#newRhythmBtn');
  await page.click('#projectRhythmBtn'); await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('rhythmStage').classList.contains('stage-fallback') && !document.fullscreenElement), 'refused fullscreen: the overlay stands in');
  await checkState(page, 'refused fullscreen, 8 measures with counts', { counting: true, minNote: 24 });
  await page.keyboard.press('Escape'); await settle(page, 200);
  ok(await page.evaluate(() => !document.getElementById('rhythmStage').classList.contains('is-fullscreen')), 'Escape leaves the overlay');
  // the pitch tab has no stage; keys do nothing there
  await page.click('#pitchTabBtn'); await page.keyboard.press('f'); await settle(page, 200);
  ok(await page.evaluate(() => !document.getElementById('rhythmStage').classList.contains('is-fullscreen')), 'F does nothing on the sight-reading tab');
  ok(page.__errs.length === 0, 'no console errors ' + page.__errs.join(' | '));
  await page.close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
