// smoke-remote.mjs — 121 Probability Lab's phone remote (WM22, _shared/projector-remote.js with 121's own pad),
// two real Chromium pages paired over WebRTC: 121 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/probability-lab/test/smoke-remote.mjs      (npm run test:probability-remote)
//   SHOTS_DIR=<folder> node ...                           also saves the screenshots
//
// Pins: the card is a closed <details> under both tabs and OUTSIDE the stage, and a visit starts nothing (no
// RTCPeerConnection is made, no pairing code exists) until it is opened. With the card collapsed the page lays out
// exactly as without it (every box above it is where it was) at 1280x720 and 1024x768, and the card is not
// printed. Opened and paired, the pad is Run 1, Run 10, Run 100 and Reset, each the page's own button (the same
// code path: the board's counts, chart and sentence are what its own click gives). A double tap runs once; a press
// made after the teacher ran trials at the board is refused as stale; on the Sampling tab, with a dialog open or
// on a disabled button a press is refused and the phone's "Board says" line says why. The phone shows the device,
// the trials and the last result: nothing hidden. In fullscreen the phone still runs trials and the pairing code
// is not on the projected stage. After New code and a re-pair the phone's state is right. Axe, no sideways scroll
// at 360 px (run it under DejaVu too: FONTCONFIG_FILE=...), nothing leaves the site.
//
// Port 11130. Exits 1 on failure.

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11130;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/121-probability-lab.html';
const PHONE = BASE + '/Tools/remote/remote.html';
const SHOTS = process.env.SHOTS_DIR || '';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name) });
};

const server = await serve(PORT);
const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
console.log('121: phone remote paired with the generic phone page');

const trials = (p) => p.evaluate(() => Number((/Trials so far: ([\d,]+)/.exec(document.getElementById('nLine').textContent) || [0, '0'])[1].replace(/,/g, '')));
const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const done = (join, l) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, l, { timeout: 8000 });
const refused = (join, l) => join.waitForFunction((x) => { const t = document.getElementById('cmdStatus').textContent; return (/did not do: /.test(t) || /Not done: /.test(t)) && t.indexOf(x) >= 0; }, l, { timeout: 8000 });
const press = async (join, cmd, label) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await done(join, label); await settle(join, 150); };
const pressRefused = async (join, cmd, label) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await refused(join, label); };

/* ── a visit: closed, nothing started ───────────────────────────────── */
const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
const join = await prepPage(browser, BASE, { width: 375, height: 740 });
await host.addInitScript(() => {
  window.__pcs = 0;
  const P = window.RTCPeerConnection;
  window.RTCPeerConnection = function (...a) { window.__pcs++; return new P(...a); };
  window.RTCPeerConnection.prototype = P.prototype;
});
await host.goto(BOARD, { waitUntil: 'networkidle' });
await host.addScriptTag({ path: path.join(process.cwd(), '_shared', 'vendor', 'jsqr', 'jsqr.js') });
await join.goto(PHONE, { waitUntil: 'networkidle' });
eq(await host.$$eval('details[data-projector-remote="panel"]', e => e.length), 1, 'one phone remote card');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'it is closed on arrival');
eq(await host.evaluate(() => window.__pcs), 0, 'a visit makes no peer connection');
eq(await host.$$eval('[data-remote="offer"]', e => e.length), 0, 'and no pairing code exists until it is opened');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 121\'s own mount point');
eq(await host.evaluate(() => !!document.getElementById('stageArea').querySelector('#phoneRemote, details[data-projector-remote]')), false, 'not inside the stage, so never on the projector');
eq(await host.evaluate(() => localStorage.length === 0 || Object.keys(localStorage).every(k => k === 'plab_settings_v1')), true, 'a visit stores nothing of the remote');
await shot(host, '121-remote-closed-1920x1080.png');

/* ── collapsed, the page is as without the card ─────────────────────── */
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const pg = await prepPage(browser, BASE, { width: w, height: h });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  const snap = () => pg.evaluate(() => {
    const card = document.getElementById('phoneRemote');
    return Array.from(document.querySelectorAll('body *')).filter(e => !(card && card.contains(e)) && !e.matches('.wrap, .a11y-reserve') && e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE')
      .map(e => { const b = e.getBoundingClientRect(); return [e.tagName, e.id, Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(); });
  });
  const withCard = await snap();
  await pg.evaluate(() => document.getElementById('phoneRemote').remove());
  const without = await snap();
  const diff = withCard.map((v, i) => v === without[i] ? null : v + ' vs ' + without[i]).filter(Boolean).slice(0, 4);
  eq([withCard.length === without.length, diff], [true, []], `${w}x${h}: collapsed, every other box on the page is where it is without the card`);
  await pg.close();
}
{
  const pg = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  await pg.emulateMedia({ media: 'print' });
  eq(await pg.evaluate(() => getComputedStyle(document.getElementById('phoneRemote')).display), 'none', 'the card is not printed');
  await pg.close();
}

/* ── fullscreen with the card collapsed: the stage fits the window (the card is not in it) ── */
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const pg = await prepPage(browser, BASE, { width: w, height: h });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  await pg.click('#stageBtn');
  await pg.waitForSelector('#stageArea.is-fullscreen');
  await settle(pg, 300);
  for (const run of [0, 100]) {
    if (run) { await pg.click(`[data-run="${run}"]`); await settle(pg, 300); }
    const r = await pg.evaluate(() => {
      const st = document.getElementById('stageArea');
      const vis = Array.from(st.querySelectorAll('#pic, #nLine, #sentence, #chart, #tableWrap, .pl-runs, #resetBtn, #lastResult')).filter(e => e.getClientRects().length);
      const out = vis.filter(e => { const b = e.getBoundingClientRect(); return b.bottom > innerHeight + 1 || b.right > innerWidth + 1 || b.left < -1 || b.top < -1; }).map(e => e.id || e.className);
      return { out, fits: st.scrollHeight <= st.clientHeight + 1, card: !!st.querySelector('details') };
    });
    eq(r.card, false, `${w}x${h} fullscreen, ${run ? 'after Run 100' : 'at the start'}: the card is not in the stage`);
    // Measured, not asserted: on main (and so here) the fullscreen stage scrolls its chart and table at these sizes
    // (overflow: auto); WM22 does not touch the stage. Recorded in the report and the BACKLOG row.
    console.log(`  info ${w}x${h} fullscreen ${run ? 'after Run 100' : 'at the start'}: stage fits the window ${r.fits}, outside it ${JSON.stringify(r.out)}`);
  }
  await shot(pg, `121-fullscreen-${w}x${h}.png`);
  await pg.close();
}

/* ── open and pair ──────────────────────────────────────────────────── */
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
eq(await join.textContent('#linkLine'), 'Connected to Probability Lab', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['run1', 'run10', 'run100', 'reset'], 'the pad is Run 1, Run 10, Run 100, Reset');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
eq(await join.$$eval('#pad h3', els => els.map(e => e.textContent)), ['Run trials', 'Experiment'], 'in two groups');
eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), ['Running', 'Trials so far', 'Last result', 'Board says'], 'the phone shows the device, the trials, the last result and the board\'s note');
eq(await stateOf(join, 'trials'), '0', 'no trials yet');
ok((await stateOf(join, 'device')).length > 0, 'the phone names the device being run');
await shot(host, '121-remote-open-paired-1920x1080.png');

/* ── commands: the page's own buttons ───────────────────────────────── */
await press(join, 'run10', 'Run 10');
eq(await trials(host), 10, 'Run 10 from the phone runs ten trials on the board');
await waitState(join, 'trials', t => t === '10');
ok(true, 'and the phone shows 10');
const sentence = await host.textContent('#sentence');
ok(sentence.length > 0, 'the board\'s own sentence is drawn (the page\'s code path ran)');
await press(join, 'run1', 'Run 1');
eq(await trials(host), 11, 'Run 1 adds one');
await press(join, 'run100', 'Run 100');
eq(await trials(host), 111, 'Run 100 adds a hundred');
await waitState(join, 'trials', t => t === '111');
{
  const last = await host.textContent('#lastResult');
  await waitState(join, 'last', (t, a) => t === a, last || 'None yet');
  ok(true, `the phone shows the last result the board shows ("${last}")`);
}
// a double tap runs once
{
  await settle(join, 600);
  await join.dblclick('button[data-cmd="run10"]');
  await settle(join, 1200);
  eq(await trials(host), 121, 'a double tap on Run 10 runs ten, once');
}
// the teacher ran a trial at the board and the phone has not heard yet: its press is stale and refused
{
  await host.evaluate(() => {
    const orig = RTCDataChannel.prototype.send;
    window.__held = []; window.__hold = false;
    RTCDataChannel.prototype.send = function (d) {
      if (window.__hold && typeof d === 'string' && d.indexOf('"t":"state"') >= 0) { window.__held.push([this, d]); return; }
      return orig.call(this, d);
    };
    window.__release = () => { window.__hold = false; const h = window.__held.splice(0); h.forEach(([c, d]) => orig.call(c, d)); return h.length; };
  });
  await settle(join, 600);
  await host.evaluate(() => { window.__hold = true; document.querySelector('[data-run="1"]').click(); });
  const n = await trials(host);
  eq(n, 122, 'the teacher ran one at the board');
  await join.click('button[data-cmd="run10"]');
  await join.waitForFunction(() => /Not done: Run 10/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 300);
  eq(await trials(host), 122, 'a press made before the phone heard of that is refused as stale, and the board did not change');
  ok(await join.$$eval('#pad button', els => els.every(e => e.disabled)), 'the phone\'s pad is greyed while it waits for the board\'s step');
  await host.evaluate(() => window.__release());
  await waitState(join, 'trials', t => t === '122');
  await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
  ok(true, 'the board\'s step arriving gives the pad back, showing 122');
}
// Reset: a confirm; cancelled, nothing happens
{
  await settle(join, 500);
  join.once('dialog', d => d.dismiss());
  await join.click('button[data-cmd="reset"]');
  await settle(join, 500);
  eq(await trials(host), 122, 'a cancelled confirm resets nothing');
  join.once('dialog', d => d.accept());
  await join.click('button[data-cmd="reset"]');
  await done(join, 'Reset');
  eq(await trials(host), 0, 'Reset from the phone clears the board through its own Reset button');
  await waitState(join, 'trials', t => t === '0');
  eq(await stateOf(join, 'last'), 'None yet', 'the phone says no result yet');
}

/* ── refusals: the board does not change and the phone says why ─────── */
await press(join, 'run10', 'Run 10');
await host.click('#tabSample');
await settle(join, 600);
{
  const before = await host.evaluate(() => document.getElementById('nLine').textContent);
  await pressRefused(join, 'run1', 'Run 1');
  await waitState(join, 'says', t => /Sampling tab/.test(t));
  ok(true, 'on the Sampling tab a press is refused and the phone says the Sampling tab is open');
  await host.click('#tabRun');
  eq(await host.evaluate(() => document.getElementById('nLine').textContent), before, 'the board did not change');
  await waitState(join, 'says', t => t === '');
  ok(true, 'back on Run trials the note clears');
}
await host.evaluate(() => { const d = document.createElement('dialog'); d.id = 'zz'; d.textContent = 'x'; document.body.appendChild(d); d.showModal(); });
{
  const before = await trials(host);
  await pressRefused(join, 'run10', 'Run 10');
  eq(await trials(host), before, 'with a dialog open a press is refused and nothing runs');
  await waitState(join, 'says', t => /dialog/.test(t));
  ok(true, 'and the phone says why');
  await host.evaluate(() => document.getElementById('zz').remove());
}
{
  await host.evaluate(() => { document.querySelector('[data-run="100"]').disabled = true; });
  const before = await trials(host);
  await pressRefused(join, 'run100', 'Run 100');
  eq(await trials(host), before, 'a press on a disabled button is refused');
  await host.evaluate(() => { document.querySelector('[data-run="100"]').disabled = false; });
}

/* ── fullscreen ─────────────────────────────────────────────────────── */
await host.click('#stageBtn');
await host.waitForSelector('#stageArea.is-fullscreen');
await settle(host, 400);
{
  const was = await trials(host);
  await press(join, 'run1', 'Run 1');
  eq(await trials(host), was + 1, 'in fullscreen the phone still runs trials');
  const covered = await host.evaluate(() => {
    const c = document.querySelector('[data-remote="offer"]');
    if (!c) return 'no canvas';
    const r = c.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return 'off';
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e && document.getElementById('stageArea').contains(e) ? 'covered' : 'visible';
  });
  ok(covered === 'covered' || covered === 'off', `the pairing code is not on the projected stage (${covered})`);
  await shot(host, '121-remote-fullscreen-1920x1080.png');
}
await host.click('#stageBtn');
await host.waitForSelector('#stageArea:not(.is-fullscreen)');

/* ── a dropped link, and a re-pair ──────────────────────────────────── */
{
  const n = await trials(host);
  await host.click('[data-remote="new-code"]');
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button', els => els.every(e => e.disabled)), 'after New code the phone\'s pad is greyed out');
  await settle(join, 1200);
  eq(await trials(host), n, 'and nothing runs');
  await host.evaluate(() => document.querySelector('[data-run="1"]').click());
  await pairTwo(browser, { pages: { host, join }, hostOpen: async () => {} });
  await waitState(join, 'trials', (t, a) => t === a, String(n + 1));
  ok(true, 'after pairing again the phone shows the board\'s trials');
  await press(join, 'run1', 'Run 1');
  eq(await trials(host), n + 2, 'and its press works');
}

/* ── axe, layout, 360 px ────────────────────────────────────────────── */
for (const dark of [false, true]) {
  const pg = await prepPage(browser, BASE, { width: 1280, height: 720, dark });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  await pg.click('details[data-projector-remote] > summary');
  await pg.waitForSelector('[data-remote="offer"]', { state: 'visible' });
  await settle(pg, 300);
  const v = await a11yScan(pg, { include: 'details[data-projector-remote]' });
  ok(v.length === 0, `panel open${dark ? ' (dark)' : ''}: axe finds nothing serious ${JSON.stringify(v.map(x => [x.id, x.nodes]))}`);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await pg.setViewportSize({ width: w, height: h });
    await settle(pg, 300);
    const r = await pg.evaluate(() => {
      const d = document.querySelector('details[data-projector-remote]');
      const db = d.getBoundingClientRect();
      const stage = document.getElementById('stageArea').getBoundingClientRect();
      const out = Array.from(d.querySelectorAll('summary, p, label, textarea, canvas, button, a')).filter(k => { const b = k.getBoundingClientRect(); return b.width && (b.left < db.left - 1 || b.right > db.right + 1 || b.bottom > db.bottom + 1); }).map(k => k.tagName);
      const texts = Array.from(d.querySelectorAll('summary, p, label, a, button')).filter(e => e.getClientRects().length);
      let overlap = 0;
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
        if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
      }
      return { out, overlap, belowStage: db.top >= stage.bottom - 1, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    });
    eq(r.out, [], `${w}x${h}${dark ? ' dark' : ''}: everything in the card lies inside it`);
    eq(r.overlap, 0, `${w}x${h}${dark ? ' dark' : ''}: no two lines of text overlap`);
    ok(r.belowStage, `${w}x${h}${dark ? ' dark' : ''}: the card sits under the stage, not over it`);
    ok(r.sw <= r.cw, `${w}x${h}${dark ? ' dark' : ''}: no sideways scroll`);
    if (!dark) await shot(pg, `121-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the card open (${r360.sw} / ${r360.cw})`);
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (121): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
