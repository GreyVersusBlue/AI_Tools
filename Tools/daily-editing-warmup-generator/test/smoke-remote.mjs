// smoke-remote.mjs — 055's phone remote (WE16 part 1: _shared/projector-remote.js), two real
// Chromium pages paired over WebRTC: 055 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/daily-editing-warmup-generator/test/smoke-remote.mjs      (npm run test:editing-remote)
//   SHOTS_DIR=<folder> node ...                                           also saves the screenshots
//
// Pins: the panel is a <details> under the card, closed, and a visit starts nothing (no pairing
// code exists until it is opened); it is not on stage. Opened, it shows a pairing code that decodes.
// Paired, the phone's pad is Next / Back / Reveal / Shuffle and its state is the sentence and its fix.
// Next and Back from the phone move the board exactly as its own buttons do (the number line and the
// broken sentence change, "seen" is saved as for a click); a double tap on Next moves the board once;
// Reveal shows the fix on the board (it is a toggle) and the phone is told; Shuffle is acked and the
// phone follows the board. THE ANSWER IS ON THE PHONE ONLY: with the fix hidden the board's visible
// text does not contain it while the phone's state does, and the phone's own text never reaches the
// board. A press from the phone while the board is on another tab does nothing and says so. On stage
// (fullscreen) the panel is not shown and the phone still steps the board. New code at the board
// drops the link: the phone's pad is greyed and presses nothing until it is paired again. Layout and
// axe: the open panel (light and dark) at 1280x720, 1920x1080 and 1024x768 lies inside the page and
// does not overlap the card, the page does not scroll sideways at 360 px; nothing leaves the site.
//
// Run it also under the CI fonts: FONTCONFIG_FILE=<a DejaVu-only config>. Port 10270. Exits 1 on failure.

import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10270;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/055-daily-editing-warmup-generator.html';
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
console.log('055: phone remote paired with the generic phone page');

const board = (p) => p.evaluate(() => ({
  num: document.getElementById('displayNum').textContent,
  broken: document.getElementById('displayBroken').textContent,
  fixed: document.getElementById('displayFixed').textContent,
  shown: document.getElementById('displayFixed').classList.contains('shown'),
  seen: localStorage.getItem('deg_seen_v1')
}));
const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const numOf = (b) => Number((/Sentence (\d+) of/.exec(b.num) || [])[1]);

/* ── a visit: closed, nothing started ───────────────────────────────── */
const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
const join = await prepPage(browser, BASE, { width: 375, height: 740 });
await host.goto(BOARD, { waitUntil: 'networkidle' });
// the board draws the code; reading it back is the phone's camera job, done here with the vendored decoder
await host.addScriptTag({ path: path.join(SITE, '_shared', 'vendor', 'jsqr', 'jsqr.js') });
await join.goto(PHONE, { waitUntil: 'networkidle' });
eq(await host.$$eval('details[data-projector-remote="panel"]', e => e.length), 1, 'one phone remote panel');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'it is closed on arrival');
eq(await host.$$eval('[data-remote="offer"]', e => e.length), 0, 'and no pairing code exists until it is opened');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 055\'s own mount point');
eq(await host.evaluate(() => !!document.getElementById('stage-display').querySelector('#phoneRemote')), true, 'inside the Projector display tab, so no other tab has it');
const closedH = await host.evaluate(() => Math.round(document.querySelector('details[data-projector-remote]').getBoundingClientRect().height));
ok(closedH >= 40 && closedH < 70, `closed it is one summary line (${closedH}px)`);
await shot(host, '055-remote-closed-1920x1080.png');

/* ── open and pair ──────────────────────────────────────────────────── */
const first = await board(host);
eq(first.shown, false, 'the fix starts hidden on the board');
ok(first.fixed.length > 0, 'the page holds the fix in its (hidden) element, as it always did');
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
await shot(host, '055-remote-open-paired-1920x1080.png');
eq(await join.textContent('#linkLine'), 'Connected to Daily Editing', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'back', 'reveal', 'shuffle'], 'the pad is Next, Back, Reveal, Shuffle');
eq(await join.$$eval('#pad button', els => els.map(e => e.textContent)), ['Next', 'Back', 'Reveal', 'Shuffle'], 'with those labels');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');

/* ── the answer is on the phone only ─────────────────────────────────── */
eq(await stateOf(join, 'item'), `${first.num}: ${first.broken}`, 'the phone shows the sentence and its place');
ok((await stateOf(join, 'answer')).startsWith(first.fixed.slice(0, 20)), 'the phone\'s answer is this sentence\'s fix');
const visible = await host.evaluate(() => document.getElementById('stage-display').innerText);
ok(!visible.includes(first.fixed), 'the board\'s visible text does not contain the fix');
eq(await host.isVisible('#displayFixed'), false, 'the fix element is not shown');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').innerText.includes(document.getElementById('displayFixed').textContent)), false, 'the panel does not print it either');
eq(await stateOf(join, 'shown'), 'Answer hidden', 'the phone says the board is not showing it');

/* ── Next, Back, double tap ─────────────────────────────────────────── */
await join.click('button[data-cmd="next"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Next', null, { timeout: 8000 });
const second = await board(host);
eq(numOf(second), numOf(first) + 1, 'Next from the phone moves the board one sentence');
ok(second.broken !== first.broken, 'to another sentence');
ok(second.seen && second.seen !== first.seen, 'and marks the first as seen, as a click does');
await waitState(join, 'item', (t, a) => t === a, `${second.num}: ${second.broken}`);
ok(true, 'the phone follows to the new sentence');
await join.click('button[data-cmd="back"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Back', null, { timeout: 8000 });
eq((await board(host)).broken, first.broken, 'Back from the phone returns to the first');
await waitState(join, 'item', (t, a) => t === a, `${first.num}: ${first.broken}`);
{
  const before = numOf(await board(host));
  await join.dblclick('button[data-cmd="next"]');
  await settle(join, 1200);
  eq(numOf(await board(host)), before + 1, 'a double tap on Next moves the board once (the second press is refused as stale or waits)');
}

/* ── Reveal ─────────────────────────────────────────────────────────── */
const cur = await board(host);
await waitState(join, 'item', (t, a) => t === a, `${cur.num}: ${cur.broken}`);
await join.click('button[data-cmd="reveal"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Reveal', null, { timeout: 8000 });
eq((await board(host)).shown, true, 'Reveal from the phone shows the fix on the board');
eq(await host.isVisible('#displayFixed'), true, 'where it can be seen');
await waitState(join, 'shown', (t) => t === 'Showing the answer');
ok(true, 'and the phone is told the board is showing it');
await join.click('button[data-cmd="reveal"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Reveal', null, { timeout: 8000 });
await waitState(join, 'shown', (t) => t === 'Answer hidden');
eq((await board(host)).shown, false, 'a second Reveal hides it again, as the board\'s own button does');

/* ── Shuffle ────────────────────────────────────────────────────────── */
await join.click('button[data-cmd="shuffle"]');
await join.waitForFunction(() => document.getElementById('cmdStatus').textContent === 'Done: Shuffle', null, { timeout: 8000 });
{
  const b = await board(host);
  eq(numOf(b) >= 1, true, 'Shuffle is acked and the board shows a sentence');
  await waitState(join, 'item', (t, a) => t === a, `${b.num}: ${b.broken}`);
  ok(true, 'the phone follows the board after it');
}

/* ── the board's own change reaches the phone ───────────────────────── */
await host.click('#nextBtn');
{
  const b = await board(host);
  await waitState(join, 'item', (t, a) => t === a, `${b.num}: ${b.broken}`);
  ok(true, 'a click at the board moves the phone\'s sentence too');
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, 'and the phone can press from there (the step followed)');
}

/* ── another tab, and on stage ──────────────────────────────────────── */
await host.click('.tab-btn[data-stage="paragraph"]');
{
  const was = await board(host);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  eq((await board(host)).num, was.num, 'with the board on another tab a phone press does nothing');
  ok(true, 'and the phone says the board did not do it');
}
await host.click('.tab-btn[data-stage="display"]');
await host.click('#fullscreenBtn');
await host.waitForSelector('#stage-display.is-fullscreen');
await settle(host, 300);
eq(await host.isVisible('#phoneRemote'), false, 'on stage the panel is not drawn');
eq(await host.isVisible('details[data-projector-remote]'), false, 'nor its summary');
{
  const was = numOf(await board(host));
  await settle(join, 500);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  eq(numOf(await board(host)), was + 1, 'but the phone still steps the board');
}
await shot(host, '055-remote-on-stage-1920x1080.png');
await host.click('#fullscreenBtn');
await host.waitForSelector('#stage-display:not(.is-fullscreen)');
eq(await host.isVisible('details[data-projector-remote]'), true, 'off stage the panel is back');

/* ── a dropped link is not revived ──────────────────────────────────── */
{
  const before = await board(host);
  await host.click('[data-remote="new-code"]');
  await host.waitForSelector('[data-remote="status"]:not([data-status="connected"])', { timeout: 8000 });
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  const offer2 = await readQr(host, '[data-remote="offer"]');
  ok(offer2 && offer2 !== offer, 'New code shows a different code');
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button', els => els.every(e => e.disabled)), 'the phone\'s pad is greyed out');
  eq(await host.isVisible('[data-remote="answer"]'), true, 'the board waits for a new reply from the phone: nothing came back by itself');
  await settle(join, 1500);
  eq((await board(host)).num, before.num, 'and nothing moved the board');
}

/* ── axe, layout, 360 px ────────────────────────────────────────────── */
const axeAll = async (page, label) => {
  const v = await a11yScan(page, { include: 'details[data-projector-remote]' });
  ok(v.length === 0, `${label}: axe finds nothing serious in the panel ${JSON.stringify(v.map(x => [x.id, x.nodes]))}`);
  const w = await a11yScan(page);
  ok(w.length === 0, `${label}: axe finds nothing serious on the page ${JSON.stringify(w.map(x => [x.id, x.nodes]))}`);
};
for (const dark of [false, true]) {
  const pg = await prepPage(browser, BASE, { width: 1280, height: 720, dark });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  await pg.click('details[data-projector-remote] > summary');
  await pg.waitForSelector('[data-remote="offer"]', { state: 'visible' });
  await settle(pg, 300);
  await axeAll(pg, `panel open${dark ? ' (dark)' : ''}`);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await pg.setViewportSize({ width: w, height: h });
    await settle(pg, 300);
    const r = await pg.evaluate(() => {
      const d = document.querySelector('details[data-projector-remote]');
      const db = d.getBoundingClientRect();
      const card = document.querySelector('#stage-display .display-card').getBoundingClientRect();
      const kids = Array.from(d.querySelectorAll('summary, p, label, textarea, canvas, button, a'));
      const out = kids.filter(k => { const b = k.getBoundingClientRect(); return b.width && (b.left < db.left - 1 || b.right > db.right + 1 || b.bottom > db.bottom + 1); }).map(k => k.tagName);
      const texts = Array.from(d.querySelectorAll('summary, p, label, a, button')).filter(e => e.getClientRects().length);
      let overlap = 0;
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
        if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
      }
      return { out, overlap, belowCard: db.top >= card.bottom - 1, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, right: db.right, vw: window.innerWidth };
    });
    eq(r.out, [], `${w}x${h}${dark ? ' dark' : ''}: everything in the panel lies inside it`);
    eq(r.overlap, 0, `${w}x${h}${dark ? ' dark' : ''}: no two lines of text overlap`);
    ok(r.belowCard, `${w}x${h}${dark ? ' dark' : ''}: the panel sits under the card, not over it`);
    ok(r.sw <= r.cw && r.right <= r.vw, `${w}x${h}${dark ? ' dark' : ''}: no sideways scroll`);
    if (!dark) await shot(pg, `055-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the panel open (${r360.sw} / ${r360.cw})`);
  if (!dark) await shot(pg, '055-remote-open-360x740.png');
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (055): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
