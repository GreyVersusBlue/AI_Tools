// smoke-remote-pair.mjs — 010 Command Center paired with its phone page for
// real, and what happens when the link drops (G05 part 2).
//
//   node Tools/command-center/test/smoke-remote-pair.mjs   (npm run test:command-center-remote-pair)
//   SHOTS_DIR=<folder> node ...   also saves the dropped-code dialog at 1920x1080 and 1280x720
//
// smoke-remote-commands.mjs drives window.__ccApplyRemoteCommand directly and
// says in its header that the pairing itself is untested. This suite pairs the
// dashboard (HOST) with Tools/command-center/remote.html (JOIN) through both
// pages' own UI: the offer read off #rOfferCanvas with jsQR, the phone's reply
// pasted into #rAnswerPaste. Written against the pre-G05 page first (sections
// 1-2 passed on v823 unchanged), then the drop sections were added for the
// move onto Remote.host({ raw: true }):
//
//   1. pairing through the real dialog; both sides say connected.
//   2. a phone tap reaches the board (the timer starts, as its own button
//      would) and the snapshot comes back to the phone.
//   3. a silent phone (its data channel's send() stubbed out, so its pongs
//      stop): the board's heartbeat notices inside its timeout, the badge goes
//      off and the open dialog shows a NEW code by itself, with a line saying
//      the link dropped. Re-pairing a fresh phone page with that code works.
//   4. the phone page closed while the dialog is shut: the board makes the new
//      code by itself, and opening the dialog goes straight to it (not the
//      "Start pairing" intro). "New code" swaps it for another one.
//   5. Stop ends it: the next open is the intro again.
//
// Not shown: a real phone reading these codes (parked device check 4).
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9381;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_BOARD = BASE + '/Tools/010-command-center-dashboard.html';
const URL_PHONE = BASE + '/Tools/command-center/remote.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Command Center — phone remote paired for real, and a dropped link');

const board = await prepPage(browser, BASE, { width: 1400, height: 1000 });
await board.goto(URL_BOARD, { waitUntil: 'networkidle' });
await settle(board, 300);

const offerNow = () => readQr(board, '#rOfferCanvas');

/** The dialog's code view at a viewport: every text-bearing element inside the
    dialog box (left to right), none clipping its own text, no two controls
    overlapping, and at 360 px no sideways scroll on the page. */
async function layoutAt(page, modalSel, w, h, label) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 250);
  const r = await page.evaluate((sel) => {
    const modal = document.querySelector(sel);
    const box = modal.getBoundingClientRect();
    const els = [...modal.querySelectorAll('h2, p, button, label, textarea, li, b')].filter((e) => e.getClientRects().length);
    const out = [];
    for (const e of els) {
      const b = e.getBoundingClientRect();
      if (b.left < box.left - 0.5 || b.right > box.right + 0.5) out.push('outside: ' + e.tagName + ' ' + (e.id || e.textContent.trim().slice(0, 30)));
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') out.push('clips: ' + (e.id || e.tagName));
    }
    const btns = [...modal.querySelectorAll('button')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]);
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
      const [, a] = btns[i], [, b] = btns[j];
      if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push('overlap: ' + (btns[i][0].id || 'x') + ' / ' + (btns[j][0].id || 'y'));
    }
    if (modal.scrollWidth > modal.clientWidth + 1) out.push('the dialog scrolls sideways');
    const de = document.documentElement;
    return { out, sideways: de.scrollWidth > de.clientWidth };
  }, modalSel);
  eq(JSON.stringify(r.out), '[]', `${label} ${w}x${h}: every element sits inside the dialog, none clipped or overlapping`);
  if (process.env.SHOTS_DIR && (w === 1920 || w === 1280)) await page.screenshot({ path: `${process.env.SHOTS_DIR}/010-dropped-new-code-${w}x${h}.png` });
  if (w <= 360) eq(r.sideways, false, `${label} at ${w} px: the page does not scroll sideways`);
}

/** A fresh phone page paired with whatever code the board's dialog shows now. */
async function pairPhone(offer) {
  const phone = await prepPage(browser, BASE, { width: 390, height: 800 });
  await phone.goto(URL_PHONE, { waitUntil: 'networkidle' });
  await settle(phone, 200);
  await phone.fill('#pastePayload', offer || '');
  await phone.click('#connectBtn');
  await phone.waitForFunction(() => { const t = document.getElementById('answerText'); return t && t.value; }, null, { timeout: 10000 });
  const answer = await phone.inputValue('#answerText');
  await board.fill('#rAnswerPaste', answer);
  await board.click('#rConnect');
  await board.waitForSelector('#rStop', { timeout: 10000 });
  await phone.waitForSelector('#stage.show', { timeout: 10000 });
  return phone;
}

/* ── 1. pair through the real dialog ──────────────────────────────────── */
await board.click('#remoteBtn');
await board.click('#rStart');
const offer1 = await offerNow();
ok(typeof offer1 === 'string' && offer1.length > 20, 'the dialog shows a pairing code that decodes');
let phone = await pairPhone(offer1);
ok(true, 'the board and the phone both say connected');
ok(await board.isVisible('#remoteLiveBadge'), 'the board shows its live badge');

/* ── 2. a phone tap reaches the board, the snapshot comes back ────────── */
await board.click('#remoteCloseBtn');
eq(await board.textContent('#startPauseBtn'), 'Start', 'the board timer starts idle');
await phone.waitForFunction(() => !document.getElementById('timerBtn').disabled, null, { timeout: 5000 });
await phone.click('#timerBtn');
await board.waitForFunction(() => document.getElementById('startPauseBtn').textContent === 'Pause', null, { timeout: 5000 }).catch(() => {});
eq(await board.textContent('#startPauseBtn'), 'Pause', 'the phone\'s Start timer started the board\'s timer');
await phone.waitForFunction(() => document.getElementById('timerBtn').textContent === 'Pause timer', null, { timeout: 5000 }).catch(() => {});
eq(await phone.textContent('#timerBtn'), 'Pause timer', 'and the snapshot came back: the phone now offers Pause');
await phone.click('#timerBtn');
await board.waitForFunction(() => document.getElementById('startPauseBtn').textContent === 'Start', null, { timeout: 5000 }).catch(() => {});
eq(await board.textContent('#startPauseBtn'), 'Start', 'a second tap paused it');

/* ── 2b. the board enforces the step (AI-319, Devon 2026-12-12) ───────── */
/* The board's snapshots are held back so the phone stays behind: its tap for
   the step before the teacher's own change is refused (nothing changes) and
   it shows "Waiting for step N" with its buttons off; the held snapshots then
   arrive newest first and the older one is never drawn; a replayed old command
   and a double tap each change nothing more. */
await board.evaluate(() => {
  const orig = RTCDataChannel.prototype.send;
  window.__held = []; window.__hold = false;
  RTCDataChannel.prototype.send = function (d) {
    if (window.__hold && typeof d === 'string' && d.indexOf('"timer":') >= 0) { window.__held.push([this, d]); return; }
    return orig.call(this, d);
  };
  window.__release = (reverse) => { const h = window.__held.splice(0); if (reverse) h.reverse(); h.forEach(([c, d]) => orig.call(c, d)); return h.length; };
});
await phone.evaluate(() => {
  const orig = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (d) { window.__dc = this; return orig.call(this, d); };
});
await phone.waitForFunction(() => document.getElementById('timerBtn').textContent === 'Start timer', null, { timeout: 5000 }).catch(() => {});
await board.evaluate(() => { window.__hold = true; });
await board.click('#startPauseBtn');                     // the teacher starts it at the board
eq(await board.textContent('#startPauseBtn'), 'Pause', 'step: the teacher started the timer at the board');
await phone.click('#timerBtn');                          // the phone still says "Start timer"
await phone.waitForFunction(() => !document.getElementById('stepLine').hidden, null, { timeout: 5000 }).catch(() => {});
await settle(board, 300);
eq(await board.textContent('#startPauseBtn'), 'Pause', 'step: the phone\'s tap for the step before is refused: the timer is not paused under the teacher');
ok(/^Waiting for step \d+ from the board…$/.test(await phone.textContent('#stepLine')), 'step: the phone shows "Waiting for step N"');
ok(/^Not done\. The board had changed since you looked/.test(await phone.textContent('#timerCmdStatus')), 'step: and says the tap was not done');
ok(await phone.evaluate(() => [...document.querySelectorAll('#stage button')].every(b => b.disabled)), 'step: its buttons are off while it waits');
await board.click('#startPauseBtn');                     // the teacher pauses again
await settle(board, 1300);                               // the board's next push (every second) is held too
const held = await board.evaluate(() => { window.__hold = false; return window.__release(true); });
ok(held >= 2, `step: snapshots were held back (${held}) and are let go newest first`);
await phone.waitForFunction(() => document.getElementById('stepLine').hidden, null, { timeout: 5000 }).catch(() => {});
eq(await phone.isHidden('#stepLine'), true, 'step: the board\'s step arriving ends the wait');
await settle(phone, 200);
eq(await phone.textContent('#timerBtn'), 'Start timer', 'step: the older (running) snapshot arriving late is not drawn');
ok(await phone.evaluate(() => !document.getElementById('timerBtn').disabled), 'step: and the button is live again');
await phone.evaluate(() => window.__dc.send(JSON.stringify({ cmd: 'timer_toggle', step: 0 })));
await settle(board, 400);
eq(await board.textContent('#startPauseBtn'), 'Start', 'step: a replayed command for an old step changes nothing');
await phone.evaluate(() => { const b = document.getElementById('timerBtn'); b.click(); b.click(); });
await settle(board, 600);
eq(await board.textContent('#startPauseBtn'), 'Pause', 'step: a double tap toggles the timer once, not twice');
await phone.waitForFunction(() => document.getElementById('stepLine').hidden && document.getElementById('timerBtn').textContent === 'Pause timer', null, { timeout: 5000 }).catch(() => {});
await phone.click('#timerBtn');
await board.waitForFunction(() => document.getElementById('startPauseBtn').textContent === 'Start', null, { timeout: 5000 }).catch(() => {});
eq(await board.textContent('#startPauseBtn'), 'Start', 'step: the next tap, on the board\'s step, goes through');
if (process.env.SHOTS_DIR) await phone.screenshot({ path: `${process.env.SHOTS_DIR}/010-phone-after-step-390.png` });
await board.evaluate(() => { window.__hold = false; });

/* ── 3. a silent phone: the heartbeat notices, a new code by itself ───── */
await board.click('#remoteBtn');
ok(await board.isVisible('#rStop'), 'reopening the dialog while connected shows the connected view');
await phone.evaluate(() => { RTCDataChannel.prototype.send = function () {}; });
const t0 = Date.now();
const dropped = await board.waitForSelector('#rOfferCanvas', { timeout: 15000 }).then(() => true, () => false);
const took = Date.now() - t0;
ok(dropped, 'the open dialog shows a pairing code again after the phone went silent');
ok(took < 13000, `and it noticed inside the heartbeat timeout (took ${took} ms)`);
ok(!(await board.isVisible('#remoteLiveBadge')), 'the live badge is off');
const dropLine = (await board.textContent('#rDropNote').catch(() => '')) || '';
ok(/dropped/i.test(dropLine) && /new code/i.test(dropLine), 'a line says the link dropped and this is a new code: ' + JSON.stringify(dropLine));
const offer2 = await offerNow();
ok(offer2 && offer2 !== offer1, 'the code is a new one');
{
  const v = await a11yScan(board, { include: '.remote-modal' });
  eq(JSON.stringify(v.map((x) => x.id)), '[]', '010: axe finds nothing serious in the dropped-code dialog');
}
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) await layoutAt(board, '.remote-modal', w, h, '010 dropped-code view');
await board.setViewportSize({ width: 1400, height: 1000 });
await settle(board, 250);
await phone.close();
phone = await pairPhone(offer2);
ok(true, 're-pairing a phone with the new code connects again');
await board.click('#remoteCloseBtn');
await phone.click('#timerBtn');
await board.waitForFunction(() => document.getElementById('startPauseBtn').textContent === 'Pause', null, { timeout: 5000 }).catch(() => {});
eq(await board.textContent('#startPauseBtn'), 'Pause', 'and the phone drives the board again');
await phone.click('#timerBtn');
await settle(board, 300);

/* ── 4. the phone page closed while the dialog is shut ────────────────── */
await phone.close();
await board.waitForFunction(() => !document.getElementById('remoteLiveBadge').classList.contains('show'), null, { timeout: 15000 }).catch(() => {});
ok(!(await board.isVisible('#remoteLiveBadge')), 'the board notices the phone closed (badge off)');
ok(!(await board.isVisible('#remoteOverlay')), 'and does not open its dialog over the board by itself');
await board.click('#remoteBtn');
ok(!(await board.isVisible('#rStart')), 'opening the dialog does not go back to the intro');
ok(await board.waitForSelector('#rOfferCanvas', { timeout: 10000 }).then(() => true, () => false), 'it shows the new code (once made)');
const offer3 = await offerNow();
ok(offer3 && offer3 !== offer2, 'a code made after the drop');
await board.click('#rNewCode');
await board.waitForFunction((old) => {
  const c = document.getElementById('rOfferCanvas');
  if (!c || !window.jsQR || !c.width) return false;
  const r = window.jsQR(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return r && r.data !== old;
}, offer3, { timeout: 10000 }).catch(() => {});
const offer4 = await offerNow();
ok(offer4 && offer4 !== offer3, 'New code shows another code');
phone = await pairPhone(offer4);
ok(true, 'and that one pairs');

/* ── 5. Stop ends it ──────────────────────────────────────────────────── */
await board.click('#rStop');
await settle(board, 300);
ok(!(await board.isVisible('#remoteLiveBadge')), 'Stop turns the badge off');
await board.click('#remoteBtn');
ok((await board.textContent('#remoteBody')).includes('Start pairing'), 'after Stop the dialog opens on the intro again');
await settle(phone, 500);
ok(!(await phone.isVisible('#stage')), 'and the phone is no longer showing its pad');

/* ── no console noise, nothing left the site ──────────────────────────── */
eq(board.__errs.length, 0, 'no errors on the board: ' + JSON.stringify(board.__errs.slice(0, 3)));
eq(board.__blocked.length, 0, 'nothing left the site from the board: ' + JSON.stringify(board.__blocked.slice(0, 3)));
eq(phone.__errs.length, 0, 'no errors on the phone: ' + JSON.stringify(phone.__errs.slice(0, 3)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
