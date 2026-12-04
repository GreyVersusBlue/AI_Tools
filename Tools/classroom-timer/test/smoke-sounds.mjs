// smoke-sounds.mjs — the Classroom Timer's Alert Sound card (G14): eight
// synthesized tones and "My own sound file…".
//
//   node Tools/classroom-timer/test/smoke-sounds.mjs
//
// The page runs on Chromium's real AudioContext; the suite only listens in, by
// wrapping the prototype methods that build a sound's node graph, so what it
// records is what the page really asked Web Audio for. It cannot hear anything,
// so "plays" here means "built a graph that reaches the speakers".
//
// What is held here:
//   - every tone in the menu builds oscillators on Test, each one different,
//     each new one over within 1.5 s, and 'none' builds nothing;
//   - a teacher who never touches the new options writes the same ct_prefs as
//     before (the single-timer golden in smoke-board.mjs holds the bytes).
// Exits 1 on any failure.

import { serve, launch, prepPage } from '../../board-check/harness.mjs';

const PORT = 8830;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/004-Classroom%20Timer.html';
const OLD_TONES = ['chime', 'bell', 'buzzer'];
const TONES = ['chime', 'bell', 'buzzer', 'gong', 'marimba', 'ding', 'harp', 'alarm'];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

// Listens in on the real AudioContext: every oscillator and buffer source the
// page starts, with its type, frequency and start/stop times relative to the
// context's clock when it was made, and every connection to the speakers.
const SPY = () => {
  window.__audio = { osc: [], src: [], toSpeakers: 0, decoded: 0, decodeFailed: 0 };
  const A = window.AudioContext;
  const proto = A.prototype;
  const mkOsc = proto.createOscillator;
  proto.createOscillator = function () {
    const o = mkOsc.call(this);
    const rec = { type: '', freq: 0, start: null, stop: null, t0: this.currentTime };
    window.__audio.osc.push(rec);
    const setF = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (v, t) => { rec.freq = v; return setF(v, t); };
    const st = o.start.bind(o), sp = o.stop.bind(o);
    o.start = (t) => { rec.type = o.type; rec.start = t - rec.t0; return st(t); };
    o.stop = (t) => { rec.stop = t - rec.t0; return sp(t); };
    return o;
  };
  const mkSrc = proto.createBufferSource;
  proto.createBufferSource = function () {
    const s = mkSrc.call(this);
    const rec = { duration: 0, started: false };
    window.__audio.src.push(rec);
    const st = s.start.bind(s);
    s.start = (...a) => { rec.started = true; rec.duration = s.buffer ? s.buffer.duration : 0; return st(...a); };
    return s;
  };
  const dec = proto.decodeAudioData;
  proto.decodeAudioData = function (buf) {
    return dec.call(this, buf).then((b) => { window.__audio.decoded++; return b; }, (e) => { window.__audio.decodeFailed++; throw e; });
  };
  const conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode) window.__audio.toSpeakers++;
    return conn.call(this, dest, ...rest);
  };
};

async function fresh() {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(SPY);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await page.waitForSelector('#soundChoice');
  return page;
}
const audio = (page) => page.evaluate(() => window.__audio);
const clear = (page) => page.evaluate(() => { const a = window.__audio; a.osc = []; a.src = []; a.toSpeakers = 0; });
const prefs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ct_prefs') || 'null'));

console.log('Classroom Timer — alert sounds');

/* ── 1. eight tones, each built on Test ───────────────────────────────── */
{
  const page = await fresh();
  const offered = await page.evaluate(() => Array.from(document.querySelectorAll('#soundChoice option')).map((o) => o.value));
  for (const t of TONES) ok(offered.includes(t), `the Sound menu offers ${t}`);
  ok(offered.includes('none'), 'and None');
  const shapes = {};
  for (const t of TONES) {
    await page.selectOption('#soundChoice', t);   // choosing one plays it once
    await clear(page);
    await page.click('#soundTest');
    const a = await audio(page);
    ok(a.osc.length >= 1, `${t}: Test builds oscillators (${a.osc.length})`);
    ok(a.toSpeakers >= 1, `${t}: and connects them to the speakers`);
    ok(a.osc.every((o) => o.start != null && o.stop != null), `${t}: every oscillator is started and stopped`);
    const end = Math.max(...a.osc.map((o) => o.stop));
    // The five G14 tones are held under 1.5 s; the three older ones are as they were (bell rings 1.6 s).
    if (!OLD_TONES.includes(t)) ok(end <= 1.5 + 0.06, `${t}: over within 1.5 s (last stop at ${end.toFixed(2)} s, with the 0.05 s tail and 0.01 s lead)`);
    shapes[t] = JSON.stringify(a.osc.map((o) => [o.type, Math.round(o.freq), Math.round(o.start * 100)]));
    eq((await prefs(page)).sound.choice, t, `${t}: the choice is saved`);
  }
  eq(new Set(Object.values(shapes)).size, TONES.length, 'no two tones are the same sound');
  await page.selectOption('#soundChoice', 'none');
  await clear(page);
  await page.click('#soundTest');
  eq((await audio(page)).osc.length, 0, 'None builds nothing');
  // a choice survives a reload
  await page.selectOption('#soundChoice', 'harp');
  await page.reload({ waitUntil: 'load' });
  eq(await page.inputValue('#soundChoice'), 'harp', 'a new tone is still chosen after a reload');
  // muted: Test still says nothing
  await page.check('#soundMute');
  await clear(page);
  await page.click('#soundTest');
  eq((await audio(page)).osc.length, 0, 'muted, Test builds nothing');
  eq(page.__errs, [], 'no console or page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.close();
}

/* ── 2. a teacher who never opens the new options writes nothing new ──── */
{
  const page = await fresh();
  eq(await prefs(page), null, 'opening the page writes nothing');
  await page.click('#soundTest');
  eq(await prefs(page), null, 'nor does Test with the default sound');
  await page.close();
}

/* ── 3. a saved choice the page does not know falls back to chime ─────── */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(SPY);
  await page.addInitScript(() => { if (!localStorage.getItem('ct_prefs')) localStorage.setItem('ct_prefs', JSON.stringify({ v: 1, sound: { choice: 'kazoo', volume: 0.5 } })); });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  eq(await page.inputValue('#soundChoice'), 'chime', 'an unknown saved sound reads as chime');
  await page.close();
}

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
