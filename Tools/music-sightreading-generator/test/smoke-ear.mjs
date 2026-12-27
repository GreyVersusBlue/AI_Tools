// smoke-ear.mjs — "Which did I play?" on the page (WG20 part c), port 11352.
//
//   node Tools/music-sightreading-generator/test/smoke-ear.mjs   (npm run test:music-ear)
//
// ear.test.mjs holds the arithmetic (the round, the sound). This suite drives the page with a fake
// AudioContext whose clock the suite moves by hand:
//
//   - nothing plays, and no AudioContext is made, until Play is pressed; Make, Reveal and Next make no sound
//   - three patterns, A B C, are drawn; their onset lists differ; the three rows are the same markup
//     apart from the notes, so nothing in the page, its attributes, its titles, its announcements, the
//     saved record, the print area or the address says which one is played before Reveal
//   - Play counts in with sine clicks (a measure of the meter), then plays one pattern as wood-block
//     hits at start + tick x tick length on the audio clock, to 5 ms, at 40, 90 and 200 beats a minute
//     and in 6/8; the hits are exactly the onsets of ONE of the three displayed patterns; over 60 rounds
//     A, B and C all come up
//   - Reveal outlines the played one with a thick outline, a tick and an inverted letter, and says the letter
//   - a second Play press restarts cleanly; Project, a time-signature or tempo change, the other tab,
//     a hidden page and Escape out of the window each stop the sound; a browser with no audio, or one
//     that blocks it, says so
//   - in the window (Project) at 1280x720 and 1024x768, both fonts, for the longest choice, before and
//     after Reveal: everything inside, no scrolling, letters and buttons 24 px or more, Space / R / N work,
//     axe clean
//   - no new storage key, no console errors
//
// Run it twice (the second under FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf).
// Set SHOTS_DIR to save window-sized PNGs.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11352;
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

const FAKE_AUDIO = () => {
  window.__fa = { made: 0, t: 0, oscs: [], state: 'running' };
  function Param() { this.log = []; }
  Param.prototype.setValueAtTime = function (v, t) { this.log.push([v, t]); };
  Param.prototype.exponentialRampToValueAtTime = function (v, t) { this.log.push([v, t]); };
  function FakeCtx() { window.__fa.made++; this.destination = {}; }
  Object.defineProperty(FakeCtx.prototype, 'currentTime', { get() { return window.__fa.t; } });
  Object.defineProperty(FakeCtx.prototype, 'state', { get() { return window.__fa.state; } });
  FakeCtx.prototype.resume = function () { return Promise.resolve(); };
  FakeCtx.prototype.createOscillator = function () {
    const o = { type: 'sine', frequency: new Param(), connect() {}, disconnect() {}, start(t) { o.at = t; o.kind = o.type; }, stop(t) { (o.stops = o.stops || []).push(t); } };
    window.__fa.oscs.push(o);
    return o;
  };
  FakeCtx.prototype.createGain = function () { return { gain: new Param(), connect() {}, disconnect() {} }; };
  window.AudioContext = FakeCtx;
  window.webkitAudioContext = FakeCtx;
};

const server = await serve(PORT);
const browser = await launch();
async function openPage(size, opts = {}) {
  const page = await prepPage(browser, BASE, size);
  if (!opts.noAudio) await page.addInitScript(FAKE_AUDIO);
  else await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  if (opts.fallback) await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('refused')); Element.prototype.webkitRequestFullscreen = undefined; });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const setPool = (page, values) => page.evaluate((vs) => {
  document.querySelectorAll('#rhythmPool input').forEach((cb) => { cb.checked = vs.indexOf(cb.value) !== -1; });
  document.getElementById('rhythmPool').dispatchEvent(new Event('change', { bubbles: true }));
}, values);
const choose = async (page, id, value) => { await page.selectOption('#' + id, value); await settle(page, 50); };
const newRound = (page) => page.evaluate(() => { const b = document.getElementById('earBtn'); (b.hidden ? document.getElementById('earNextBtn') : b).click(); });
const clock = async (page, t) => { await page.evaluate((v) => { window.__fa.t = v; }, t); await settle(page, 90); };
const fa = (page) => page.evaluate(() => ({ made: window.__fa.made, oscs: window.__fa.oscs.map((o) => ({ at: o.at, kind: o.kind, stops: o.stops || [] })) }));

/** The three displayed patterns' onsets, read back from the drawn notes, in letter order. */
const shown = (page) => page.evaluate(() => {
  const meterKey = document.querySelector('#earPattern0 .ts-glyph').innerHTML === '6<br>8' ? '6-8' : document.querySelector('#earPattern0 .ts-glyph').innerHTML.charAt(0);
  const byName = {};
  Object.keys(window.MsrgRhythm.VALUES).forEach((k) => { byName[window.MsrgRhythm.VALUES[k].name] = k; });
  const out = [];
  for (let i = 0; i < 3; i++) {
    const measures = Array.from(document.querySelectorAll('#earPattern' + i + ' .measure')).map((m) => Array.from(m.querySelectorAll('.cell svg')).map((s) => byName[s.getAttribute('aria-label')]));
    out.push(window.MsrgRhythm.onsets(measures, meterKey));
  }
  return { meterKey, onsets: out };
});

/** Which pattern the scheduled wood-block hits are, and whether the timing is right. */
async function played(page, bpm, meterKey, label) {
  const sh = await shown(page);
  const o = await fa(page);
  const m = { '4': [4, 4], '3': [3, 4], '2': [2, 4], '6-8': [6, 2] }[meterKey];
  const [clicks, clickTicks] = m;
  const tickSec = 60 / bpm / clickTicks;
  const cl = o.oscs.filter((x) => x.kind === 'sine');
  const hits = o.oscs.filter((x) => x.kind === 'triangle').map((x) => x.at).sort((a, b) => a - b);
  const t0 = cl.length ? cl[0].at : 0;
  const start = t0 + clicks * clickTicks * tickSec;
  const ticks = hits.map((h) => (h - start) / tickSec);
  const matches = sh.onsets.map((on) => on.length === ticks.length && on.every((tk, i) => Math.abs(ticks[i] - tk) * tickSec < 0.005));
  ok(cl.length === clicks, `${label}: a count-in of ${clicks} clicks (${cl.length})`);
  ok(cl.every((c, i) => Math.abs(c.at - (t0 + i * clickTicks * tickSec)) < 0.005), `${label}: the clicks are ${(clickTicks * tickSec).toFixed(3)} s apart`);
  ok(matches.filter(Boolean).length === 1, `${label}: the hits are the onsets of exactly one displayed pattern, to 5 ms (matches ${JSON.stringify(matches)}; ticks ${ticks.map((t) => t.toFixed(2))})`);
  return matches.indexOf(true);
}

/** The page with every pattern's markup emptied, and the status line: what must not depend on the answer. */
const structure = (page) => page.evaluate(() => {
  const c = document.getElementById('earStage').cloneNode(true);
  c.querySelectorAll('.measure-row').forEach((m) => { m.textContent = ''; });
  c.querySelector('#earStatus').textContent = '';
  c.querySelector('#earBeat').textContent = '';
  c.querySelectorAll('.ear-row').forEach((r) => { r.removeAttribute('id'); r.setAttribute('aria-label', 'x'); r.querySelector('.ear-letter').textContent = 'x'; });
  c.querySelectorAll('.measure-row').forEach((r) => { r.removeAttribute('id'); });
  c.querySelector('#earPlayBtn').textContent = 'p';
  return c.outerHTML;
});

console.log('Music Sight-Reading Generator — Which did I play? [' + FONT + ' fonts]');

/* ============ on the page ============ */
{
  const page = await openPage({ width: 1280, height: 900 });
  const keysBefore = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort()));
  const urlBefore = page.url();
  const titleBefore = await page.title();
  eq((await fa(page)).made, 0, 'at load no AudioContext is made');
  ok(await page.evaluate(() => !document.getElementById('earBtn').hidden && document.getElementById('earPatterns').hidden && document.getElementById('earControls').hidden), 'before the first round only Make three patterns is shown: no Play, Reveal or Next that do nothing');
  ok(/Nothing plays until you press Play/.test(await page.textContent('#earStatus')), 'the page says nothing plays until Play');

  await choose(page, 'timeSig', '4');
  await setPool(page, ['quarter', 'eighthPair', 'half', 'quarterRest', 'sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'dottedQuarterEighth']);
  await page.click('#earBtn'); await settle(page, 100);
  eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'earPlayBtn', 'Make three patterns goes away and keyboard focus moves on to Play (it is not lost)');
  eq((await fa(page)).made, 0, 'making the patterns makes no sound and no AudioContext');
  ok(await page.evaluate(() => document.getElementById('earBtn').hidden && !document.getElementById('earPatterns').hidden && !document.getElementById('earControls').hidden), 'after the first round Play, Reveal and Next are shown');
  eq(await page.evaluate(() => [0, 1, 2].map((i) => document.querySelector('#earRow' + i + ' .ear-letter').textContent)), ['A', 'B', 'C'], 'the patterns are labelled A, B and C');
  eq(await page.evaluate(() => [0, 1, 2].map((i) => document.querySelectorAll('#earPattern' + i + ' .measure').length)), [2, 2, 2], 'each pattern is 2 measures by default');
  const sh = await shown(page);
  ok(new Set(sh.onsets.map((o) => o.join())).size === 3, 'the three patterns have three different onset lists: ' + sh.onsets.map((o) => o.join('.')).join(' | '));
  ok(await page.evaluate(() => !document.querySelector('.is-answer') && !Array.from(document.querySelectorAll('*')).some((e) => /answer/i.test(e.className && e.className.baseVal === undefined ? e.className : ''))), 'before Reveal no element carries an answer class');

  // nothing before Reveal depends on the answer: the markup outside the notes is the same in every round
  const struct = new Set();
  const statuses = new Set();
  let leak = '';
  for (let i = 0; i < 12; i++) {
    await newRound(page); await settle(page, 60);
    struct.add(await structure(page));
    statuses.add(await page.textContent('#earStatus'));
    const attrs = await page.evaluate(() => Array.from(document.querySelectorAll('#earStage *')).flatMap((e) => Array.from(e.attributes).map((a) => a.name + '=' + a.value)).filter((x) => /answer|correct|played|chosen|right|target|secret|hidden-answer/i.test(x)));
    if (attrs.length) leak = attrs.join(' ');
  }
  eq(struct.size, 1, 'across 12 rounds the markup outside the notes is identical (nothing on the page tells which one will be played)');
  eq(statuses.size, 1, 'and so is the announcement before Play');
  ok(!leak, 'no attribute mentions an answer ' + leak);
  eq(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort())), keysBefore, 'no storage key was added by playing');
  ok(await page.evaluate(() => !/answer|earRound|patterns/i.test(JSON.stringify(localStorage))), 'nothing about a round is in the saved settings');
  eq([page.url(), await page.title()], [urlBefore, titleBefore], 'the address and title never change');
  ok(await page.evaluate(() => !document.getElementById('printRhythmArea').innerHTML.includes('ear') && document.getElementById('printRhythmDisplay').children.length >= 0), 'the print area does not hold the round');

  // ---- timing: 4/4 at 40, 90, 200
  const letters = { A: 0, B: 0, C: 0 };
  for (const bpm of [40, 90, 200]) {
    await page.fill('#tempo', '♩ = ' + bpm);
    await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await newRound(page); await settle(page, 60);
    await page.click('#earPlayBtn'); await settle(page, 90);
    eq((await fa(page)).made, 1, `at ${bpm}: Play makes the AudioContext (and only Play)`);
    ok(/Counting in with clicks/.test(await page.textContent('#earStatus')), `at ${bpm}: the status says it counts in`);
    ok(/^Count-in/.test(await page.textContent('#earBeat')), `at ${bpm}: the count-in is shown as the count-in`);
    const idx = await played(page, bpm, '4', `4/4 at ${bpm}`);
    letters['ABC'[idx]]++;
    const t0 = (await fa(page)).oscs.find((x) => x.kind === 'sine').at;
    await clock(page, t0 + 4 * (60 / bpm) + 0.05);
    ok(/Listen/.test(await page.textContent('#earBeat')), `at ${bpm}: after the count-in the pattern begins and is shown as Listen`);
    ok(!/[ABC]\b/.test(await page.textContent('#earStatus').then((t) => t.replace(/A, B or C|A, B and C/g, ''))), `at ${bpm}: the announcement while playing names no letter`);
    await clock(page, t0 + 4 * (60 / bpm) + 2 * 4 * (60 / bpm) + 0.5);
    ok(/That was the pattern/.test(await page.textContent('#earStatus')) && (await page.textContent('#earBeat')) === '', `at ${bpm}: it says when it has finished`);
  }
  // ---- 6/8
  await choose(page, 'timeSig', '6-8');
  await setPool(page, ['dottedQuarter', 'eighths3', 'quarterEighth', 'eighthPair', 'eighthRest']);
  await page.fill('#tempo', '♪ = 120');
  await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
  await newRound(page); await settle(page, 60);
  await page.click('#earPlayBtn'); await settle(page, 90);
  letters['ABC'[await played(page, 120, '6-8', '6/8 at 120 (a click is an eighth note)')]]++;

  // ---- a second press restarts cleanly
  {
    const before = await fa(page);
    await clock(page, 0.4);
    await page.click('#earPlayBtn'); await settle(page, 90);
    const after = await fa(page);
    const first = before.oscs;
    ok(first.length > 0 && after.oscs.slice(0, first.length).every((o) => o.stops.indexOf(0) !== -1), 'a second press silences everything the first press had scheduled');
    ok(after.oscs.length === first.length * 2 && after.made === 1, 'and schedules the whole pattern again from the count-in, in the same AudioContext');
    const newClicks = after.oscs.slice(first.length).filter((o) => o.kind === 'sine');
    ok(newClicks.length === 6 && newClicks[0].at > first[0].at, 'the new count-in starts after the old one (6 clicks in 6/8)');
  }

  // ---- Reveal
  {
    await newRound(page); await settle(page, 60);
    await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await page.click('#earPlayBtn'); await settle(page, 90);
    const idx = await played(page, 120, '6-8', '6/8 round for Reveal');
    await page.click('#earRevealBtn'); await settle(page, 80);
    const r = await page.evaluate(() => ({
      answers: [0, 1, 2].filter((i) => document.getElementById('earRow' + i).classList.contains('is-answer')),
      marks: [0, 1, 2].map((i) => document.querySelector('#earRow' + i + ' .ear-mark').textContent),
      outline: [0, 1, 2].map((i) => parseFloat(getComputedStyle(document.getElementById('earRow' + i)).outlineWidth) || 0),
      bg: [0, 1, 2].map((i) => getComputedStyle(document.querySelector('#earRow' + i + ' .ear-letter')).backgroundColor),
      status: document.getElementById('earStatus').textContent
    }));
    eq(r.answers, [idx], 'Reveal marks the pattern that was played');
    ok(r.marks[idx] === '✓' && r.marks.filter(Boolean).length === 1, 'with a tick beside the letter, on that row only');
    ok(r.outline[idx] >= 5 && r.outline.filter((w, i) => i !== idx).every((w) => w === 0), 'and a thick outline (' + r.outline.join(',') + '), so it is not told by colour alone');
    ok(r.bg[idx] !== r.bg[(idx + 1) % 3], 'and an inverted letter');
    ok(new RegExp('It was ' + 'ABC'[idx] + '\\.').test(r.status), 'and the status says the letter: ' + r.status);
    // Next clears it
    await newRound(page); await settle(page, 60);
    ok(await page.evaluate(() => !document.querySelector('.ear-row.is-answer') && ![...document.querySelectorAll('.ear-mark')].some((m) => m.textContent)), 'Next clears the outline and the tick');
  }

  // ---- 60 rounds: all three letters come up, with no fixed order
  {
    await choose(page, 'timeSig', '4');
    await setPool(page, ['quarter', 'eighthPair', 'half', 'quarterRest', 'sixteenths4', 'dottedEighthSixteenth']);
    await page.fill('#tempo', '♩ = 200');
    const seq = [];
    for (let i = 0; i < 60; i++) {
      await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
      await newRound(page);
      await page.click('#earPlayBtn');
      const sh2 = await shown(page);
      const o = await fa(page);
      const t0 = o.oscs.find((x) => x.kind === 'sine').at;
      const start = t0 + 4 * (60 / 200);
      const hits = o.oscs.filter((x) => x.kind === 'triangle').map((x) => Math.round((x.at - start) / (60 / 200 / 4))).sort((a, b) => a - b);
      const idx = sh2.onsets.findIndex((on) => on.join() === hits.join());
      seq.push(idx);
    }
    const counts = [0, 1, 2].map((k) => seq.filter((x) => x === k).length);
    ok(counts.every((c) => c >= 8) && !seq.includes(-1), `60 rounds: A, B and C all come up (${counts.join(' / ')})`);
    let alt = 0; for (let i = 2; i < seq.length; i++) if (seq[i] === seq[i - 2]) alt++;
    ok(alt < 35 && !/^(012)+$|^(01)+$/.test(seq.slice(0, 12).join('')), `and not in a fixed order (${seq.slice(0, 18).map((x) => 'ABC'[x]).join('')}...)`);
    await page.evaluate(() => { window.__fa.oscs.length = 0; });
  }

  // ---- fix pass 1
  {
    await choose(page, 'timeSig', '4');
    await setPool(page, ['quarter', 'eighthPair', 'half', 'quarterRest', 'sixteenths4']);
    await page.fill('#tempo', '♩ = 120');
    await newRound(page); await settle(page, 60);
    // the rows hold their card at every width, in whatever font is in use
    for (const w of [1280, 1024, 360]) {
      await page.setViewportSize({ width: w, height: 900 }); await settle(page, 100);
      const out = await page.evaluate(() => {
        const card = document.getElementById('earCard').getBoundingClientRect();
        return [0, 1, 2].filter((i) => { const r = document.getElementById('earRow' + i).getBoundingClientRect(); return r.right > card.right + 0.5 || r.left < card.left - 0.5; });
      });
      ok(out.length === 0, `${w}px wide: the three rows stay inside their card (outside: ${out.map((i) => 'ABC'[i])})`);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${w}px wide: the page does not scroll sideways`);
    }
    await page.setViewportSize({ width: 1280, height: 900 }); await settle(page, 100);
    // after Reveal, playing again does not ask which it is
    await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await page.click('#earRevealBtn'); await settle(page, 60);
    await page.click('#earPlayBtn'); await settle(page, 90);
    let st = await page.textContent('#earStatus');
    ok(!/which is it|press Reveal|Say A/i.test(st) && /again/.test(st), 'after Reveal, Play does not ask "which is it?": ' + st);
    await clock(page, 9);
    st = await page.textContent('#earStatus');
    ok(!/press Reveal|Say A/i.test(st), 'after Reveal, the end of the sound does not say "press Reveal": ' + st);
    // the click track and this never sound together, whichever starts second
    await newRound(page); await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await page.click('#earPlayBtn'); await settle(page, 80);
    const n = (await fa(page)).oscs.length;
    await page.click('#metroBtn'); await settle(page, 80);
    const o = await fa(page);
    ok(n > 0 && o.oscs.slice(0, n).every((x) => x.stops.indexOf(0) !== -1) && await page.evaluate(() => document.getElementById('metroBtn').getAttribute('aria-pressed') === 'true'), 'starting the click track silences Which did I play?');
    await page.click('#metroBtn'); await settle(page, 60);
    // the time signature changes under a round: the round goes and the page says so
    await choose(page, 'timeSig', '3');
    ok(await page.evaluate(() => document.getElementById('earPatterns').hidden && document.getElementById('earControls').hidden && !document.getElementById('earBtn').hidden), 'a new time signature clears the round');
    ok(/time signature changed, so the three patterns were cleared/.test(await page.textContent('#earStatus')), 'and says so: ' + await page.textContent('#earStatus'));
    await choose(page, 'timeSig', '4');
    await newRound(page); await settle(page, 60);
  }

  // ---- stops
  async function startPlaying() {
    await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await newRound(page); await page.click('#earPlayBtn'); await settle(page, 80);
    return (await fa(page)).oscs.length;
  }
  async function stoppedBy(label, act, textRe) {
    const n = await startPlaying();
    await act(); await settle(page, 100);
    const o = await fa(page);
    ok(n > 0 && o.oscs.every((x) => x.stops.indexOf(0) !== -1), `${label}: everything scheduled is silenced`);
    ok(await page.evaluate(() => document.getElementById('earBeat').textContent === ''), `${label}: the count-in display is cleared`);
    if (textRe) ok(textRe.test(await page.textContent('#earStatus')), `${label}: the status says why (${await page.textContent('#earStatus')})`);
  }
  await stoppedBy('a new tempo', () => page.fill('#tempo', '♩ = 100'), /tempo changed/);
  await stoppedBy('a new time signature', () => choose(page, 'timeSig', '3'), /time signature changed/);
  await choose(page, 'timeSig', '4');
  await stoppedBy('the sight-reading tab', () => page.click('#pitchTabBtn'), /rhythm tab was closed/);
  await page.click('#rhythmTabBtn'); await settle(page, 80);
  await stoppedBy('a hidden page', () => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }), /hidden/);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
  await stoppedBy('Reveal', () => page.click('#earRevealBtn'), /It was/);
  // a click track is stopped by Play, and Play by the click track's own start is not needed
  await page.click('#metroBtn'); await settle(page, 80);
  await newRound(page); await page.click('#earPlayBtn'); await settle(page, 80);
  ok(await page.evaluate(() => document.getElementById('metroBtn').getAttribute('aria-pressed') === 'false'), 'Play stops the click track, so the two are never heard together');

  ok(page.__errs.length === 0, 'no console errors ' + page.__errs.join(' | '));
  await page.close();
}

/* ============ no audio, blocked audio ============ */
{
  const page = await openPage({ width: 1280, height: 900 }, { noAudio: true });
  await page.click('#earBtn'); await settle(page, 80);
  await page.click('#earPlayBtn'); await settle(page, 80);
  ok(/cannot play sound/.test(await page.textContent('#earStatus')), 'a browser with no Web Audio says so: ' + await page.textContent('#earStatus'));
  ok(await page.evaluate(() => document.getElementById('earBeat').textContent === ''), '... and shows no count-in');
  await page.close();
  const p2 = await openPage({ width: 1280, height: 900 });
  await p2.evaluate(() => { window.__fa.state = 'suspended'; });
  await p2.click('#earBtn'); await settle(p2, 60); await p2.click('#earPlayBtn'); await settle(p2, 900);
  ok(/has not started the sound/.test(await p2.textContent('#earStatus')), 'a browser that has not let the sound start says so: ' + await p2.textContent('#earStatus'));
  await p2.fill('#tempo', 'quick');
  await p2.click('#earPlayBtn'); await settle(p2, 80);
  ok(/no number/.test(await p2.textContent('#earStatus')), 'a tempo field with no number plays nothing and says so');
  // a pool that cannot make three
  await setPool(p2, ['quarter']);
  await choose(p2, 'earMeasures', '1');
  await newRound(p2); await settle(p2, 80);
  ok(/cannot make three patterns that sound different/.test(await p2.textContent('#earStatus')) && await p2.evaluate(() => document.getElementById('earPatterns').hidden && document.getElementById('earControls').hidden), 'quarter notes only cannot make three patterns that sound different: it says so and offers no Play');
  await p2.close();
}

/* ============ in the window ============ */
const measureWindow = (page) => page.evaluate(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const stage = document.getElementById('earStage');
  const area = document.getElementById('earPatterns');
  const out = { vw, vh, problems: [], noteH: 999, minText: 999, notePx: parseFloat(stage.style.getPropertyValue('--stage-note')) };
  const sr = stage.getBoundingClientRect();
  if (sr.left > 1 || sr.top > 1 || sr.right < vw - 1 || sr.bottom < vh - 1) out.problems.push('the stage does not fill the window');
  const inside = (el, what) => { const r = el.getBoundingClientRect(); if (r.width === 0 && r.height === 0) return; if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5) out.problems.push(`${what} is outside the window (${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)})`); };
  if (area.scrollHeight > area.clientHeight + 1) out.problems.push(`the patterns scroll: ${area.scrollHeight} of ${area.clientHeight}`);
  if (area.scrollWidth > area.clientWidth + 1) out.problems.push(`the patterns scroll sideways: ${area.scrollWidth} of ${area.clientWidth}`);
  stage.querySelectorAll('button').forEach((b) => { if (getComputedStyle(b).display === 'none' || b.hidden) return; inside(b, 'button ' + b.id); out.minText = Math.min(out.minText, parseFloat(getComputedStyle(b).fontSize)); });
  [0, 1, 2].forEach((i) => {
    const row = document.getElementById('earRow' + i);
    inside(row, 'row ' + 'ABC'[i]);
    const l = row.querySelector('.ear-letter'); inside(l, 'letter ' + 'ABC'[i]); out.minText = Math.min(out.minText, parseFloat(getComputedStyle(l).fontSize));
    row.querySelectorAll('.measure').forEach((m, k) => { inside(m, `measure ${k + 1} of ${'ABC'[i]}`); const s = m.querySelector('svg'); if (s) out.noteH = Math.min(out.noteH, s.getBoundingClientRect().height); });
  });
  ['earStatus'].forEach((id) => { const e = document.getElementById(id); inside(e, id); out.minText = Math.min(out.minText, parseFloat(getComputedStyle(e).fontSize)); });
  inside(document.getElementById('earControls'), 'the buttons');
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = document.getElementById('earRow' + i).getBoundingClientRect(), b = document.getElementById('earRow' + j).getBoundingClientRect(); if (a.bottom > b.top + 1 && a.top < b.bottom - 1) out.problems.push(`rows ${'ABC'[i]} and ${'ABC'[j]} overlap`); }
  return out;
});
const checkWindow = async (page, label, minNote) => {
  const m = await measureWindow(page);
  ok(m.problems.length === 0, `${label}: everything inside the ${m.vw}x${m.vh} window, no scrolling ${m.problems.slice(0, 3).join('; ')}`);
  ok(m.minText >= 24, `${label}: letters, buttons and status are ${m.minText}px (24 or more)`);
  ok(m.noteH >= minNote, `${label}: the smallest note picture is ${Math.round(m.noteH)}px high (at least ${minNote})`);
  return m;
};

for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const tag = `${w}x${h}`;
  const page = await openPage({ width: w, height: h });
  const cases = [
    ['4/4, 2 measures, the busiest pool', '4', ['sixteenths4', 'eighth2sixteenths', 'sixteenths2eighth', 'dottedEighthSixteenth', 'quarter', 'quarterRest', 'eighthPair'], '2', w === 1024 ? 60 : 70],   // the draw is random: 65 to 86 px at 1024x768 (480 rounds, 2026-12-26), 86 and more at 1280x720
    ['4/4, 1 measure, plain values', '4', ['quarter', 'eighthPair', 'half', 'quarterRest'], '1', 110],
    ['6/8, 2 measures, the busiest pool', '6-8', ['dottedQuarter', 'eighths3', 'quarterEighth', 'eighthPair', 'eighthRest'], '2', 70]
  ];
  for (const [what, sig, pool, nm, minNote] of cases) {
    await choose(page, 'timeSig', sig); await choose(page, 'earMeasures', nm); await setPool(page, pool);
    await newRound(page);
    await settle(page, 80);
    await page.click('#projectEarBtn'); await settle(page, 400);
    ok(await page.evaluate(() => document.getElementById('earStage').classList.contains('is-fullscreen')), `${tag} ${what}: Project puts the three patterns on stage`);
    const m1 = await checkWindow(page, `${tag} ${what}, before Reveal`, minNote);
    console.log(`  ${tag} ${what}: note size ${m1.notePx}px`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/c-ear-${tag}-${sig === '6-8' ? '68' : '44'}-${nm}m-${pool.length > 4 ? 'dense' : 'plain'}-before-${FONT}.png` });
    ok((await a11yScan(page)).length === 0, `${tag} ${what}: axe finds nothing serious before Reveal`);
    await page.keyboard.press('r'); await settle(page, 120);
    const m2 = await checkWindow(page, `${tag} ${what}, after Reveal`, minNote);
    ok(m2.notePx >= 24, `${tag} ${what}: after Reveal the note size is ${m2.notePx}px`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/c-ear-${tag}-${sig === '6-8' ? '68' : '44'}-${nm}m-${pool.length > 4 ? 'dense' : 'plain'}-after-${FONT}.png` });
    ok((await a11yScan(page)).length === 0, `${tag} ${what}: axe finds nothing serious after Reveal`);
    {
      const g = await page.evaluate(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const area = document.getElementById('earPatterns').getBoundingClientRect();
        const ans = document.querySelector('.ear-row.is-answer');
        const r = ans.getBoundingClientRect();
        const l = ans.querySelector('.ear-letter'), mk = ans.querySelector('.ear-mark');
        const lr = l.getBoundingClientRect(), mr = mk.getBoundingClientRect();
        const centres = [0, 1, 2].map((i) => { const b = document.getElementById('earRow' + i).getBoundingClientRect(); return (b.left + b.right) / 2 - vw / 2; });
        return { inArea: r.left >= area.left - 0.5 && r.right <= area.right + 0.5 && r.top >= area.top - 0.5 && r.bottom <= area.bottom + 0.5, inWin: r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh, outline: parseFloat(getComputedStyle(ans).outlineWidth), offset: parseFloat(getComputedStyle(ans).outlineOffset), letterFits: l.scrollWidth <= l.clientWidth && l.scrollHeight <= l.clientHeight, tickBeside: mr.left >= lr.right - 0.5 && mk.textContent === '\u2713', centres };
      });
      ok(g.inArea && g.inWin, `${tag} ${what}: the outline round the answer is wholly inside the window`);
      ok(g.outline >= 5 && g.offset < 0, `${tag} ${what}: drawn inward, so no edge can cut it (${g.outline}px, offset ${g.offset})`);
      ok(g.letterFits && g.tickBeside, `${tag} ${what}: the letter fits its circle and the tick stands beside it`);
      ok(g.centres.every((c) => Math.abs(c) < 24), `${tag} ${what}: the three patterns stand in the middle of the window (${g.centres.map(Math.round)})`);
    }
    // keys: N makes new patterns, Space plays, Escape-equivalent leaves
    await page.keyboard.press('n'); await settle(page, 120);
    ok(await page.evaluate(() => !document.querySelector('.ear-row.is-answer')), `${tag}: N in the window makes three new patterns and clears Reveal`);
    await checkWindow(page, `${tag} ${what}, after N`, minNote);
    await page.evaluate(() => { window.__fa.oscs.length = 0; window.__fa.t = 0; });
    await page.keyboard.press('r'); await settle(page, 80);
    await page.focus('#earNextBtn'); await page.keyboard.press(' '); await settle(page, 120);
    ok(await page.evaluate(() => !document.querySelector('.ear-row.is-answer')) && (await fa(page)).oscs.length === 0, `${tag}: Space on a focused Next presses Next (new patterns), it does not play`);
    await page.focus('#earRevealBtn'); await page.keyboard.press(' '); await settle(page, 120);
    ok(await page.evaluate(() => !!document.querySelector('.ear-row.is-answer')) && (await fa(page)).oscs.length === 0, `${tag}: Space on a focused Reveal presses Reveal`);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press(' '); await settle(page, 120);
    ok((await fa(page)).oscs.length > 0 && (await fa(page)).made === 1, `${tag}: Space in the window plays`);
    await page.click('#projectEarBtn'); await settle(page, 400);   // Exit projector
    const o = await fa(page);
    ok(o.oscs.every((x) => x.stops.indexOf(0) !== -1), `${tag}: leaving the window silences the sound`);
    ok(/projector view was closed/.test(await page.textContent('#earStatus')), `${tag}: and says so`);
    ok(await page.evaluate(() => !document.getElementById('earStage').style.getPropertyValue('--stage-note')), `${tag}: the page is back as it was`);
    await page.evaluate(() => { window.__fa.oscs.length = 0; });
  }
  ok(page.__errs.length === 0, `${tag}: no console errors ` + page.__errs.join(' | '));
  await page.close();
}

// Escape out of the fallback overlay stops the sound too
{
  const page = await openPage({ width: 1280, height: 720 }, { fallback: true });
  await page.click('#earBtn'); await page.click('#projectEarBtn'); await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('earStage').classList.contains('stage-fallback')), 'refused fullscreen: the overlay stands in');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press(' '); await settle(page, 100);
  const n = (await fa(page)).oscs.length;
  await page.keyboard.press('Escape'); await settle(page, 200);
  const o = await fa(page);
  ok(n > 0 && o.oscs.every((x) => x.stops.indexOf(0) !== -1), 'Escape leaves the overlay and silences the sound');
  await page.close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
