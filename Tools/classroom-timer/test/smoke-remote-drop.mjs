// smoke-remote-drop.mjs — 004 Classroom Timer's "Mirror to a device" when the
// link drops (G05 part 2).
//
//   node Tools/classroom-timer/test/smoke-remote-drop.mjs   (npm run test:timer-remote-drop)
//   SHOTS_DIR=<folder> node ...   also saves the dropped-code dialog at 1920x1080 and 1280x720
//
// smoke-remote.mjs pairs the timer with classroom-timer/mirror.html and drives
// the phone's buttons; it is unchanged by the move onto
// Remote.host({ raw: true }) and still passes. This suite covers what that
// move added: the heartbeat, and a new code made by the board itself.
//
//   1. pairing through the real dialog (offer read off #mOfferCanvas with
//      jsQR, the reply pasted into #mAnswerPaste); the phone's snapshot shows.
//   2. a silent phone (its data channel's send() stubbed out, so its pongs
//      stop): the timer notices inside its heartbeat timeout, the Mirroring
//      badge goes off, and the open dialog shows a NEW code by itself with a
//      line saying the link dropped. A fresh phone page pairs with it and its
//      Start button starts the timer.
//   3. the phone page closed while the dialog is shut: the dialog does not open
//      over the projected timer by itself, and opening it shows the new code
//      straight to the new code (shown once made). "New code" swaps it for another, which pairs.
//   4. Stop mirroring ends it; the next open is the intro.
//   5. a phone page from before G05 (no answerPings: the module's export is
//      stubbed to do nothing) is never sent a ping, so its display never
//      flickers to a blank snapshot, and it still drives the timer.
//
// Not shown: a real phone reading these codes (parked device check 4).
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9382;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_BOARD = BASE + '/Tools/004-Classroom%20Timer.html';
const URL_PHONE = BASE + '/Tools/classroom-timer/mirror.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Classroom Timer — mirror pairing when the link drops');

const board = await prepPage(browser, BASE, { width: 1200, height: 900 });
await board.goto(URL_BOARD, { waitUntil: 'networkidle' });
await settle(board, 300);

const offerNow = () => readQr(board, '#mOfferCanvas');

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
  if (process.env.SHOTS_DIR && (w === 1920 || w === 1280)) await page.screenshot({ path: `${process.env.SHOTS_DIR}/004-dropped-new-code-${w}x${h}.png` });
  if (w <= 360) eq(r.sideways, false, `${label} at ${w} px: the page does not scroll sideways`);
}

/** A fresh phone page paired with whatever code the board's dialog shows now.
    `legacy` makes it a pre-G05 phone: answerPings does nothing and every
    message it receives is recorded. */
async function pairPhone(offer, { legacy = false } = {}) {
  const phone = await prepPage(browser, BASE, { width: 390, height: 800 });
  if (legacy) {
    await phone.route('**/classroom-timer/ct-mirror.js', async (route) => {
      const res = await route.fetch();
      const src = (await res.text()).replace(/return window\.Remote\.answerPings\(join\);/, 'return join;');
      await route.fulfill({ response: res, body: src });
    });
    await phone.addInitScript(() => {
      window.__got = [];
      const orig = RTCDataChannel.prototype.addEventListener;
      RTCDataChannel.prototype.addEventListener = function (type, fn, o) {
        if (type !== 'message') return orig.call(this, type, fn, o);
        return orig.call(this, type, (m) => { try { window.__got.push(JSON.parse(m.data)); } catch (err) { /* not JSON */ } fn(m); }, o);
      };
    });
  }
  await phone.goto(URL_PHONE, { waitUntil: 'networkidle' });
  await settle(phone, 200);
  await phone.fill('#pastePayload', offer || '');
  await phone.click('#connectBtn');
  await phone.waitForFunction(() => { const t = document.getElementById('answerText'); return t && t.value; }, null, { timeout: 10000 });
  const answer = await phone.inputValue('#answerText');
  await board.fill('#mAnswerPaste', answer);
  await board.click('#mConnect');
  await board.waitForSelector('#mStop', { timeout: 10000 });
  await phone.waitForSelector('.mirror-stage.show', { timeout: 10000 });
  return phone;
}

async function resetTimer() {
  if (await board.isVisible('#resetBtn')) await board.click('#resetBtn').catch(() => {});
  await settle(board, 200);
}

/* ── 1. pair ──────────────────────────────────────────────────────────── */
await board.click('#mirrorBtn');
await board.click('#mStart');
const offer1 = await offerNow();
ok(typeof offer1 === 'string' && offer1.length > 20, 'the dialog shows a pairing code that decodes');
let phone = await pairPhone(offer1);
ok(await board.isVisible('#mirrorLiveBadge'), 'connected: the Mirroring badge shows');
await phone.waitForFunction(() => /\d/.test(document.getElementById('mirrorTime').textContent), null, { timeout: 5000 }).catch(() => {});
ok(/\d/.test(await phone.textContent('#mirrorTime')), 'the phone shows the timer');

/* ── 2. a silent phone ────────────────────────────────────────────────── */
await phone.evaluate(() => { RTCDataChannel.prototype.send = function () {}; });
const t0 = Date.now();
const dropped = await board.waitForSelector('#mOfferCanvas', { timeout: 15000 }).then(() => true, () => false);
const took = Date.now() - t0;
ok(dropped, 'the open dialog shows a pairing code again after the phone went silent');
ok(took < 13000, `inside the heartbeat timeout (took ${took} ms)`);
ok(!(await board.isVisible('#mirrorLiveBadge')), 'the badge is off');
const line = (await board.textContent('#mDropNote').catch(() => '')) || '';
ok(/dropped/i.test(line) && /new code/i.test(line), 'a line says the link dropped and this is a new code: ' + JSON.stringify(line));
const offer2 = await offerNow();
ok(offer2 && offer2 !== offer1, 'the code is a new one');
{
  const v = await a11yScan(board, { include: '.mirror-modal' });
  eq(JSON.stringify(v.map((x) => x.id)), '[]', '004: axe finds nothing serious in the dropped-code dialog');
}
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) await layoutAt(board, '.mirror-modal', w, h, '004 dropped-code view');
await board.setViewportSize({ width: 1200, height: 900 });
await settle(board, 250);
await phone.close();
phone = await pairPhone(offer2);
ok(true, 'a phone pairs with the new code');
await board.click('#mirrorCloseBtn');
await settle(phone, 500);
await phone.click('#remoteStart');
await board.waitForFunction(() => document.getElementById('startBtn').hidden, null, { timeout: 5000 }).catch(() => {});
eq(await board.isHidden('#pauseBtn'), false, 'and its Start button starts the timer');
await resetTimer();

/* ── 3. the phone closed while the dialog is shut ─────────────────────── */
await phone.close();
await board.waitForFunction(() => !document.getElementById('mirrorLiveBadge').classList.contains('show'), null, { timeout: 15000 }).catch(() => {});
ok(!(await board.isVisible('#mirrorLiveBadge')), 'the timer notices the phone closed (badge off)');
ok(!(await board.isVisible('#mirrorOverlay')), 'and does not open its dialog over the timer by itself');
await board.click('#mirrorBtn');
ok(!(await board.isVisible('#mStart')), 'opening the dialog does not go back to the intro');
ok(await board.waitForSelector('#mOfferCanvas', { timeout: 10000 }).then(() => true, () => false), 'it shows the new code (once made)');
const offer3 = await offerNow();
ok(offer3 && offer3 !== offer2, 'a code made after the drop');
await board.click('#mNewCode');
await board.waitForFunction((old) => {
  const c = document.getElementById('mOfferCanvas');
  if (!c || !window.jsQR || !c.width) return false;
  const r = window.jsQR(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return r && r.data !== old;
}, offer3, { timeout: 10000 }).catch(() => {});
const offer4 = await offerNow();
ok(offer4 && offer4 !== offer3, 'New code shows another code');
phone = await pairPhone(offer4);
ok(true, 'and that one pairs');

/* ── 4. Stop mirroring ────────────────────────────────────────────────── */
await board.click('#mStop');
await settle(board, 300);
ok(!(await board.isVisible('#mirrorLiveBadge')), 'Stop mirroring turns the badge off');
await board.click('#mirrorBtn');
ok(await board.isVisible('#mStart'), 'after Stop the dialog opens on the intro');
await settle(phone, 500);
ok(!(await phone.isVisible('.mirror-stage.show')), 'and the phone has left its mirror view');
await phone.close();

/* ── 5. an older phone page: never pinged ─────────────────────────────── */
await board.click('#mStart');
const offer5 = await offerNow();
const old = await pairPhone(offer5, { legacy: true });
await board.click('#mirrorCloseBtn');
await settle(old, 7000); // two heartbeat periods and more
const got = await old.evaluate(() => window.__got);
ok(got.length > 5, `the older phone received snapshots (${got.length})`);
eq(got.filter((m) => m && (m.t === 'ping' || m.t === 'pong')).length, 0, 'and not one ping or pong');
eq(got.filter((m) => !m || typeof m.text !== 'string').length, 0, 'every message it got is a snapshot it can draw');
ok(await board.isVisible('#mirrorLiveBadge'), 'and the board still counts it connected (no heartbeat timeout for a phone that never pinged)');
await old.click('#remoteStart');
await board.waitForFunction(() => document.getElementById('startBtn').hidden, null, { timeout: 5000 }).catch(() => {});
eq(await board.isHidden('#pauseBtn'), false, 'and the older phone still drives the timer');
await resetTimer();

/* ── no console noise, nothing left the site ──────────────────────────── */
eq(board.__errs.length, 0, 'no errors on the board: ' + JSON.stringify(board.__errs.slice(0, 3)));
eq(board.__blocked.length, 0, 'nothing left the site from the board: ' + JSON.stringify(board.__blocked.slice(0, 3)));
eq(old.__errs.length, 0, 'no errors on the older phone: ' + JSON.stringify(old.__errs.slice(0, 3)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
