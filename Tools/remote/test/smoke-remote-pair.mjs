// smoke-remote-pair.mjs — _shared/remote.js and Tools/remote/remote.html paired
// for real in two Chromium contexts (G05 part 1).
//
//   node Tools/remote/test/smoke-remote-pair.mjs        (npm run test:remote-pair)
//   SHOTS_DIR=<folder> node ...                          also saves the screenshots
//
// The board is Tools/remote/test/fixture-host.html, a toy counter declared for
// this suite (not a tool): seven commands in three groups (the last in a group named toString), two state fields, and the
// panel from Remote.mountPairing(). The phone is the generic page. The pairing
// is harness.mjs's pairTwo(): the offer read off the board's QR canvas with
// jsQR, the reply pasted back.
//
// What it shows: the pad appears grouped, with the board's state; a command
// arrives, runs and is acked, and the state comes back; a number outside its
// range and a cancelled confirm send nothing; a refused command says so. Then
// two drops. (1) The phone goes silent (its data channel's send() stubbed out):
// the board's heartbeat notices within its timeout, says the link dropped and
// shows a NEW code by itself; the phone flips to "Reconnecting…", keeps its pad
// greyed out and opens the camera again (a fake camera here). Re-pairing with
// the new code restores the pad. (2) The board's "New code" closes the channel:
// the same on the phone, and a re-pair again restores it.
//
// Also: axe on the phone page in every state and on the board's panel; the
// phone page does not scroll sideways at 360 px (run it under DejaVu too:
// FONTCONFIG_FILE=... as CI renders); nothing leaves the site; no errors.
//
// Not shown: a real phone reading these codes (parked device check 4).
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9260;
const BASE = `http://127.0.0.1:${PORT}`;
const HOST_URL = BASE + '/Tools/remote/test/fixture-host.html?hb=400&to=1600';
const JOIN_URL = BASE + '/Tools/remote/remote.html';
const SHOTS = process.env.SHOTS_DIR || '';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
console.log('Remote: generic phone page paired with a toy board');

const axeClean = async (page, label, include) => {
  const v = await a11yScan(page, include ? { include } : {});
  ok(v.length === 0, `${label}: no serious/critical axe violations ${JSON.stringify(v.map(x => [x.id, x.nodes]))}`);
};
const noSideways = async (page, label) => {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r.sw <= r.cw, `${label}: no sideways scroll at 360 px (scrollWidth ${r.sw}, clientWidth ${r.cw})`);
};
const at360 = async (page, label) => {
  const was = page.viewportSize();
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 150);
  await noSideways(page, label);
  await page.setViewportSize(was);
  await settle(page, 100);
};
const shot = async (page, name, opts = {}) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name), ...opts });
};
const hostStatus = (host) => host.getAttribute('[data-remote="status"]', 'data-status');
const lineStatus = (join) => join.getAttribute('#linkLine', 'data-status');
const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const received = (host) => host.evaluate(() => window.received || []);

/* ── before pairing ─────────────────────────────────────────────────── */
const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
const join = await prepPage(browser, BASE, { width: 375, height: 740 });
await host.goto(HOST_URL, { waitUntil: 'networkidle' });
await join.goto(JOIN_URL, { waitUntil: 'networkidle' });
eq(await lineStatus(join), 'none', 'the phone starts not connected');
eq(await join.isVisible('#padCard'), false, 'with no pad');
await axeClean(join, 'phone, before pairing');
await at360(join, 'phone, before pairing');
eq(await hostStatus(host), 'waiting', 'the board panel starts waiting');
const offer1 = await readQr(host, '[data-remote="offer"]');
ok(offer1 && /^[oO]/.test(offer1), 'the board panel shows an offer code that decodes');
eq(await host.inputValue('[data-remote="offer-text"]'), offer1, 'and the same code as text');
ok(/Tools\/remote\/remote\.html/.test(await host.textContent('[data-remote="panel"] .remote-help')), 'the panel names the phone page');
await axeClean(host, 'board panel, waiting', '[data-remote="panel"]');
await shot(host, 'host-panel-1920x1080.png');

/* ── pair ───────────────────────────────────────────────────────────── */
const { answer: answer1 } = await pairTwo(browser, { pages: { host, join } });
eq(await hostStatus(host), 'connected', 'the board says connected');
eq(await join.textContent('#linkLine'), 'Connected to Counter', 'the phone says connected, with the board tool\'s title');
eq(await join.textContent('#title'), 'Counter', 'the phone page is titled with the board tool');
eq(await join.$$eval('#pad h3', els => els.map(e => e.textContent)), ['Count', 'Room', 'toString'], 'the pad is grouped as declared, a group named toString included');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['plus', 'minus', 'add', 'mode', 'reset', 'refuse', 'tostr'], 'one native button per command');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled)), 'all enabled while connected');
{
  const short = await join.$$eval('#pad button, #pad input, #pad select', els => els
    .map(e => ({ el: e.tagName + (e.type ? ':' + e.type : ''), h: Math.round(e.getBoundingClientRect().height * 10) / 10 }))
    .filter(x => x.h < 44));
  const kinds = await join.$$eval('#pad input, #pad select', els => els.length);
  ok(kinds >= 2, `the pad has a number box and a menu to measure (${kinds})`);
  eq(JSON.stringify(short), '[]', 'every pad control is at least 44 px tall (a tap target)');
}
eq(await stateOf(join, 'count'), '0', 'the state list shows the count');
eq(await stateOf(join, 'mode'), 'quiet', 'and the mode');
const last = await join.evaluate(() => JSON.parse(localStorage.getItem('gvb-remote:last')));
eq(last && last.title, 'Counter', 'gvb-remote:last remembers the board tool\'s title');
ok(last && typeof last.at === 'number' && Object.keys(last).length === 2, 'and the time, and nothing else');
await axeClean(join, 'phone, connected');
await axeClean(host, 'board panel, connected', '[data-remote="panel"]');
await at360(join, 'phone, connected');

/* ── commands ───────────────────────────────────────────────────────── */
await join.click('button[data-cmd="plus"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Add one', null, { timeout: 5000 });
eq(await host.textContent('#count'), '1', 'a command arrives and runs on the board');
await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="count"]').textContent === '1', null, { timeout: 5000 });
ok(true, 'it is acked and the new state comes back to the phone');

await join.fill('#pad input[type="number"]', '5');
await join.click('button[data-cmd="add"]');
await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="count"]').textContent === '6', null, { timeout: 5000 });
eq(await host.textContent('#count'), '6', 'a number argument arrives');

const before = (await received(host)).length;
await join.fill('#pad input[type="number"]', '11');
await join.click('button[data-cmd="add"]');
await settle(join, 400);
eq((await received(host)).length, before, 'a number outside its range is not sent');
ok(/from 1 to 10/.test(await join.textContent('#cmdStatus')), 'and the phone says what range it wants');
await join.fill('#pad input[type="number"]', '2.5');
await join.click('button[data-cmd="add"]');
await settle(join, 400);
eq((await received(host)).length, before, 'a number off its declared step is not sent');
ok(/steps of 1/.test(await join.textContent('#cmdStatus')), 'and the phone says what step it wants');

await join.selectOption('#pad select', 'pairs');
await join.click('button[data-cmd="mode"]');
await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="mode"]').textContent === 'pairs', null, { timeout: 5000 });
eq(await host.textContent('#mode'), 'pairs', 'a choice argument arrives');

join.once('dialog', d => d.dismiss());
await join.click('button[data-cmd="reset"]');
await settle(join, 400);
eq(await host.textContent('#count'), '6', 'a cancelled confirm sends nothing');
join.once('dialog', d => { ok(d.message() === 'Set the count back to 0?', 'the confirm shows the declared text'); d.accept(); });
await join.click('button[data-cmd="reset"]');
await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="count"]').textContent === '0', null, { timeout: 5000 });
eq(await host.textContent('#count'), '0', 'an accepted confirm sends the command');

await join.click('button[data-cmd="refuse"]');
await join.waitForFunction(() => /did not do/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 5000 });
eq(await join.textContent('#cmdStatus'), 'The board did not do: Refused one', 'a command the board refused says so');
await shot(join, 'phone-pad-connected-375.png', { fullPage: true });

/* ── the step: the board refuses a command meant for another step ───── */
/* Devon, 2026-12-12: the board enforces the step. The board's state messages
   are held back here (its RTCDataChannel.send filtered) so the phone stays
   behind long enough to be seen waiting; then they are let go newest first,
   so the older one arrives out of order. */
{
  await host.evaluate(() => {
    const orig = RTCDataChannel.prototype.send;
    window.__held = [];
    window.__hold = false;
    RTCDataChannel.prototype.send = function (d) {
      if (window.__hold && typeof d === 'string' && d.indexOf('"t":"state"') >= 0) { window.__held.push([this, d]); return; }
      return orig.call(this, d);
    };
    window.__release = (reverse) => { const h = window.__held.splice(0); if (reverse) h.reverse(); h.forEach(([c, d]) => orig.call(c, d)); return h.length; };
  });
  await join.evaluate(() => {
    const orig = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (d) { window.__dc = this; return orig.call(this, d); };
  });
  const stepBefore = Number(await join.getAttribute('#padCard', 'data-step'));
  ok(stepBefore > 0, `the phone shows the board's step (${stepBefore})`);
  eq(await host.evaluate(() => window.remote.step()), stepBefore, 'the same step the board is on');
  const countBefore = await host.textContent('#count');
  const ranBefore = (await received(host)).length;

  // the teacher changes the mode at the board; the phone has not heard yet
  await host.evaluate(() => { window.__hold = true; window.boardMode('groups', false); });
  await join.click('button[data-cmd="plus"]');
  await join.waitForFunction(() => !document.getElementById('stepLine').hidden, null, { timeout: 5000 }).catch(() => {});
  eq((await received(host)).length, ranBefore, 'a command for the step before the board\'s change is refused: nothing ran');
  eq(await host.textContent('#count'), countBefore, 'and the board did not change');
  eq(await join.textContent('#stepLine'), `Waiting for step ${stepBefore + 1} from the board…`, 'the phone shows "Waiting for step N"');
  ok(/^Not done: Add one\. The board had changed since you looked/.test(await join.textContent('#cmdStatus')), 'and says the press was not done');
  ok(await join.$$eval('#pad button, #pad input, #pad select', els => els.every(e => e.disabled)), 'its pad is greyed out while it waits');
  await axeClean(join, 'phone, waiting for a step');
  await at360(join, 'phone, waiting for a step');
  await shot(join, 'phone-waiting-step-375.png', { fullPage: true });

  // a second change at the board, then both held states arrive newest first
  await host.evaluate(() => window.boardMode('quiet'));
  const held = await host.evaluate(() => { window.__hold = false; return window.__release(true); });
  ok(held >= 2, `two states were held back (${held})`);
  await join.waitForFunction(() => document.getElementById('stepLine').hidden, null, { timeout: 5000 }).catch(() => {});
  eq(await join.isVisible('#stepLine'), false, 'the board\'s step arriving ends the wait');
  ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled)), 'and the pad is live again');
  await settle(join, 300);
  eq(await stateOf(join, 'mode'), 'quiet', 'the older state arriving late is not drawn over the newer one');
  eq(Number(await join.getAttribute('#padCard', 'data-step')), stepBefore + 2, 'the phone is on the board\'s step');

  // an old command replayed on the channel (a stale message) is refused too
  await join.evaluate((s) => window.__dc.send(JSON.stringify({ t: 'cmd', id: 'plus', step: s })), stepBefore);
  await join.evaluate(() => window.__dc.send(JSON.stringify({ t: 'cmd', id: 'plus' })));
  await settle(host, 500);
  eq((await received(host)).length, ranBefore, 'a replayed command for an old step, and one with no step, run nothing');
  eq(await host.evaluate(() => window.remote.stats().stale), 3, 'the board counted three refusals');

  // and a press for the step it is on now runs once; a double tap does not run twice
  await join.evaluate(() => { const b = document.querySelector('button[data-cmd="plus"]'); b.click(); b.click(); });
  await join.waitForFunction(() => /^Done: Add one/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 5000 }).catch(() => {});
  await settle(join, 300);
  eq(await host.textContent('#count'), String(Number(countBefore) + 1), 'a press for the board\'s step runs, and a double tap runs it once');
  await join.waitForFunction((c) => document.querySelector('#stateList dd[data-key="count"]').textContent === c, String(Number(countBefore) + 1), { timeout: 5000 }).catch(() => {});
  eq(await join.isVisible('#stepLine'), false, 'and the phone is not left waiting');
  await join.evaluate((c) => { document.querySelector('button[data-cmd="minus"]').click(); }, countBefore);
  await join.waitForFunction((c) => document.querySelector('#stateList dd[data-key="count"]').textContent === c, countBefore, { timeout: 5000 }).catch(() => {});
  eq(await host.textContent('#count'), countBefore, 'the next press goes through once the state is back');
  await host.evaluate(() => window.boardMode('pairs'));
  await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="mode"]').textContent === 'pairs', null, { timeout: 5000 }).catch(() => {});
}


await join.evaluate(() => {
  window.__send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function () {};
});
await host.waitForSelector('[data-remote="status"][data-status="reconnecting"]', { timeout: 6000 }).catch(() => {});
eq(await hostStatus(host), 'reconnecting', 'with no reply for the timeout, the board says the link dropped');
ok(/new code/i.test(await host.textContent('[data-remote="status"]')) && /no server/.test(await host.textContent('[data-remote="status"]')),
  'and says a new code is shown, and why it cannot reconnect by itself');
const offer2 = await host.waitForFunction((old) => {
  const t = document.querySelector('[data-remote="offer-text"]').value;
  return t && t !== old ? t : null;
}, offer1, { timeout: 8000 }).then(h => h.jsonValue()).catch(() => null);
ok(offer2 && offer2 !== offer1, 'the board drew a new code by itself');
eq(await readQr(host, '[data-remote="offer"]'), offer2, 'and its QR carries the new code');
await join.evaluate(() => { RTCDataChannel.prototype.send = window.__send; });
await join.waitForSelector('#linkLine[data-status="reconnecting"]', { timeout: 8000 }).catch(() => {});
eq(await lineStatus(join), 'reconnecting', 'the phone flips to reconnecting');
ok(/^Reconnecting…/.test(await join.textContent('#linkLine')), 'and says "Reconnecting…"');
eq(await join.isVisible('#padCard'), true, 'the pad stays on screen');
ok(await join.$$eval('#pad button', els => els.length === 7 && els.every(e => e.disabled)), 'every pad button is disabled');
eq(await join.isVisible('#scanBox'), true, 'and the camera is open again for the new code');
await axeClean(join, 'phone, reconnecting');
await at360(join, 'phone, reconnecting');
await shot(join, 'phone-reconnecting-375.png', { fullPage: true });

/* rescan */
/* The phone empties its reply box on Connect, so the reply read here is the
   new one. Before AI-253 the first reply stayed in the box until the new one
   was made, pairTwo() read it at once, and the board was handed a reply to an
   old code: it connected on Huginn by luck and never on CI. */
const { answer: answer2 } = await pairTwo(browser, { pages: { host, join }, readOffer: () => offer2 });
ok(answer2 !== answer1, 'the phone made a new reply for the new code, not the old one left on screen');
eq(await lineStatus(join), 'connected', 'pairing with the new code restores the phone');
eq(await join.isVisible('#scanBox'), false, 'the camera is closed again');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled)), 'the pad is enabled again');
await join.click('button[data-cmd="plus"]');
await join.waitForFunction(() => document.querySelector('#stateList dd[data-key="count"]').textContent === '1', null, { timeout: 5000 });
eq(await host.textContent('#count'), '1', 'and commands arrive again');

/* ── drop 2: the board's New code closes the channel ─────────────────── */
const offer3old = await host.inputValue('[data-remote="offer-text"]');
await host.click('[data-remote="new-code"]');
await join.waitForSelector('#linkLine[data-status="reconnecting"]', { timeout: 6000 }).catch(() => {});
eq(await lineStatus(join), 'reconnecting', 'New code on the board drops the phone to reconnecting');
const offer3 = await host.waitForFunction((old) => {
  const t = document.querySelector('[data-remote="offer-text"]').value;
  return t && t !== old ? t : null;
}, offer3old, { timeout: 8000 }).then(h => h.jsonValue()).catch(() => null);
ok(offer3 && offer3 !== offer2, 'and the board shows another new code');
const { answer: answer3 } = await pairTwo(browser, { pages: { host, join }, readOffer: () => offer3 });
ok(answer3 !== answer2 && answer3 !== answer1, 'and a new reply again');
eq(await lineStatus(join), 'connected', 'which pairs again');
await shot(host, 'host-panel-connected-1920x1080.png');

/* a bad reply on the board is reported, not thrown */
await host.click('[data-remote="new-code"]');
await host.waitForFunction((old) => { const t = document.querySelector('[data-remote="offer-text"]').value; return t && t !== old; }, offer3, { timeout: 8000 });
await host.fill('[data-remote="answer"]', 'not a reply');
await host.click('[data-remote="connect"]');
await host.waitForFunction(() => document.querySelector('[data-remote="error"]').textContent.length > 0, null, { timeout: 5000 }).catch(() => {});
ok(/did not work/.test(await host.textContent('[data-remote="error"]')), 'a reply that is not one is reported on the panel');

/* ── housekeeping ───────────────────────────────────────────────────── */
// The bad reply above is the one error the board is expected to log, if any.
const hostErrs = host.__errs.filter(e => !/not a reply|Failed to parse|SessionDescription|setRemoteDescription/i.test(e));
eq(hostErrs, [], 'no errors on the board page');
eq(join.__errs, [], 'no errors on the phone page');
eq(host.__blocked.concat(join.__blocked), [], 'nothing left the site');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
