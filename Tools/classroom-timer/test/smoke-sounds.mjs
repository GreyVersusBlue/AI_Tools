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
//     before (the single-timer golden in smoke-board.mjs holds the bytes);
//   - "My own sound file…": a WAV made here is kept in IndexedDB (gvb-media,
//     ct-sounds/alert), only its name and size go in ct_prefs, it survives a
//     reload and plays on Test; a file over 1 MB or 20 s, one that is not
//     audio and one the browser cannot decode are refused with a message; a
//     stored file that has gone bad or missing plays the chime and says so;
//     "Forget this file" deletes it.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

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

// A mono 16-bit PCM WAV of a sine wave, made here so no audio is fetched.
function wav(seconds, rate = 8000, freq = 440) {
  const n = Math.round(seconds * rate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 12000), 44 + i * 2);
  return b;
}
const GOOD = { name: 'Class bell.wav', mimeType: 'audio/wav', buffer: wav(0.6) };
const LONG = { name: 'Long song.wav', mimeType: 'audio/wav', buffer: wav(25, 4000) };            // 200 KB, 25 s
const BIG = { name: 'Huge.wav', mimeType: 'audio/wav', buffer: wav(15, 44100) };                // 1.3 MB, 15 s
const JUNK = { name: 'Broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('this is not audio at all '.repeat(40)) };
const TEXT = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') };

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
let window_dark_rest = null;   // the whole page in dark, printed for the record
const localStorage_ok = (raw) => typeof raw === 'string' && raw.length < 2000 && !/data:|base64|RIFF/.test(raw);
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

/* ── 4. My own sound file ─────────────────────────────────────────────── */
{
  const page = await fresh();
  const msg = () => page.textContent('#soundFileMsg');
  const isErr = () => page.evaluate(() => document.getElementById('soundFileMsg').classList.contains('is-err'));
  const stored = () => page.evaluate(() => window.MediaDB.store({ ns: 'ct-sounds' }).list().then((l) => l.map((r) => [r.id, r.name, r.size])));
  eq(await page.isVisible('#soundFileRow'), false, 'the file row is put away until the option is chosen');
  ok((await page.textContent('#soundChoice option[value="file"]')).includes('My own sound file'), 'the menu offers "My own sound file…"');
  await page.selectOption('#soundChoice', 'file');
  eq(await page.isVisible('#soundFileRow'), true, 'choosing it shows the file row');
  ok(/1 MB and 20 seconds/.test(await msg()) && /Until then the alert stays “Chime”/.test(await msg()), `and says the limits and what plays meanwhile (${await msg()})`);
  eq(await prefs(page), null, 'nothing is saved until a file is kept');

  // a good file, through the real file chooser
  await clear(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#soundFileChoose')]);
  await chooser.setFiles(GOOD);
  await page.waitForFunction(() => /your alert sound/.test(document.getElementById('soundFileMsg').textContent));
  ok(/Class bell\.wav/.test(await msg()) && !(await isErr()), `a WAV is kept and named (${await msg()})`);
  let a = await audio(page);
  eq([a.src.length, a.src[0] && a.src[0].started, a.src[0] && Math.round(a.src[0].duration * 10)], [1, true, 6], 'and plays once, the whole 0.6 s');
  eq(a.osc.length, 0, 'with no tone mixed in');
  const p1 = await prefs(page);
  eq([p1.sound.choice, p1.sound.file], ['file', { name: 'Class bell.wav', size: GOOD.buffer.length }], 'ct_prefs holds the choice and the file\'s name and size only');
  ok(localStorage_ok(await page.evaluate(() => localStorage.getItem('ct_prefs'))), 'with no audio, no data URL, in it');
  eq(await stored(page), [['alert', 'Class bell.wav', GOOD.buffer.length]], 'the audio is in gvb-media under ct-sounds/alert');
  eq(await page.textContent('#soundFileName'), 'Class bell.wav', 'the card names the file');
  eq(await page.isVisible('#soundFileForget'), true, 'and offers to forget it');

  // it survives a reload and plays on Test
  await page.reload({ waitUntil: 'load' });
  eq(await page.inputValue('#soundChoice'), 'file', 'after a reload the file is still the sound');
  eq(await page.textContent('#soundFileName'), 'Class bell.wav', 'and is named');
  await clear(page);
  await page.click('#soundTest');
  await page.waitForFunction(() => window.__audio.src.length > 0);
  a = await audio(page);
  eq([a.src.length, a.osc.length, a.toSpeakers >= 1], [1, 0, true], 'Test reads it back from the browser and plays it');
  await clear(page);
  await page.click('#soundTest');
  await page.waitForFunction(() => window.__audio.src.length > 0);
  eq((await audio(page)).decoded, 1, 'and decodes it once, not on every ring');

  // refusals: each leaves the kept file where it was
  for (const [file, re, what] of [
    [BIG, /1\.3 MB; the limit is 1 MB/, 'a file over 1 MB'],
    [LONG, /25 seconds long; the limit is 20 seconds/, 'a file over 20 seconds'],
    [JUNK, /could not be played in this browser, so it was not kept/, 'a file the browser cannot decode'],
    [TEXT, /is not an audio file/, 'a file that is not audio'],
  ]) {
    await page.selectOption('#soundChoice', 'file');
    await page.setInputFiles('#soundFileInput', file);
    await page.waitForFunction(() => document.getElementById('soundFileMsg').classList.contains('is-err'));
    ok(re.test(await msg()), `${what} is refused with a message (${await msg()})`);
    ok(/The alert stays “Class bell\.wav”/.test(await msg()), `${what}: and the message names the sound that stays`);
    eq(await stored(page), [['alert', 'Class bell.wav', GOOD.buffer.length]], `${what}: the kept file is untouched`);
    eq((await prefs(page)).sound.file.name, 'Class bell.wav', `${what}: and so is ct_prefs`);
    await page.evaluate(() => { document.getElementById('soundFileMsg').classList.remove('is-err'); });
  }

  // a kept file that has gone bad plays the chime and says so
  await page.evaluate(() => window.MediaDB.store({ ns: 'ct-sounds' }).put('alert', new Blob(['garbage'.repeat(50)], { type: 'audio/wav' }), { name: 'Class bell.wav' }));
  await page.reload({ waitUntil: 'load' });
  await clear(page);
  await page.click('#soundTest');
  await page.waitForFunction(() => window.__audio.osc.length > 0);
  a = await audio(page);
  eq([a.osc.length, a.src.length], [3, 0], 'a stored file that cannot be decoded falls back to the chime (three tones)');
  ok(/could not be played, so the chime played instead/.test(await msg()) && await isErr(), `with a message (${await msg()})`);
  // and one that is gone
  await page.evaluate(() => window.MediaDB.store({ ns: 'ct-sounds' }).remove('alert'));
  await page.reload({ waitUntil: 'load' });
  await clear(page);
  await page.click('#soundTest');
  await page.waitForFunction(() => window.__audio.osc.length > 0);
  eq((await audio(page)).osc.length, 3, 'a file that is no longer stored plays the chime');
  ok(/no longer in this browser/.test(await msg()), `and says so (${await msg()})`);

  // keep a file again, then forget it
  await page.setInputFiles('#soundFileInput', GOOD);
  await page.waitForFunction(() => /your alert sound/.test(document.getElementById('soundFileMsg').textContent));
  // the file row and its messages, shown, in light and dark
  await page.setInputFiles('#soundFileInput', TEXT);
  await page.waitForFunction(() => document.getElementById('soundFileMsg').classList.contains('is-err'));
  const card = '#soundChoice';
  let v = await a11yScan(page, { impact: 'serious' });
  eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds nothing serious with the file row and an error showing');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await settle(page, 500);   // the page fades its colours; axe must not sample mid-fade
  v = await a11yScan(page, { impact: 'serious', include: 'section.card:has(#soundChoice)' });
  eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'and the Alert Sound card in dark');
  await settle(page, 2000);
  window_dark_rest = (await a11yScan(page, { impact: 'serious' })).map((x) => x.id + ' ' + x.nodes.join('|'));
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  ok(await page.isVisible(card), 'the card is still there');
  await page.click('#soundFileForget');
  await page.waitForFunction(() => /gone from this browser/.test(document.getElementById('soundFileMsg').textContent));
  eq(await stored(page), [], '"Forget this file" deletes it from the browser');
  const p2 = await prefs(page);
  eq([p2.sound.choice, 'file' in p2.sound], ['chime', false], 'and ct_prefs goes back to the chime with no file');
  eq(await page.isVisible('#soundFileRow'), false, 'and the file row is put away');
  eq(page.__errs, [], 'no console or page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  eq(page.__blocked, [], 'no request left the site: ' + JSON.stringify(page.__blocked.slice(0, 3)));
  await page.close();
}

/* ── 5. the board rings the teacher's file too ────────────────────────── */
{
  const page = await fresh();
  await page.selectOption('#soundChoice', 'file');
  await page.setInputFiles('#soundFileInput', GOOD);
  await page.waitForFunction(() => /your alert sound/.test(document.getElementById('soundFileMsg').textContent));
  await page.click('#boardBtn');
  await page.fill('.bt[data-i="0"] input[aria-label="Timer 1 minutes"]', '0'); await page.dispatchEvent('.bt[data-i="0"] input[aria-label="Timer 1 minutes"]', 'change');
  await page.fill('.bt[data-i="0"] input[aria-label="Timer 1 seconds"]', '1'); await page.dispatchEvent('.bt[data-i="0"] input[aria-label="Timer 1 seconds"]', 'change');
  await clear(page);
  await page.click('.bt[data-i="0"] .bt-go');
  await page.waitForFunction(() => window.__audio.src.length > 0, null, { timeout: 5000 });
  eq((await audio(page)).src.length, 1, 'a board timer reaching zero plays the file');
  await page.close();
}

await browser.close();
server.close();

console.log('  (whole page in dark, informational: ' + JSON.stringify(window_dark_rest) + ')');
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
