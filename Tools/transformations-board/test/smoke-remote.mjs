// smoke-remote.mjs — 138 Transformations Board's phone remote (WM22, _shared/projector-remote.js with 138's own pad),
// two real Chromium pages paired over WebRTC: 138 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/transformations-board/test/smoke-remote.mjs      (npm run test:transformations-remote)
//   SHOTS_DIR=<folder> node ...                                 also saves the screenshots
//
// Pins: the card is a closed <details> under the board and results, outside the stage; a visit makes no peer
// connection and no pairing code until it is opened; collapsed, every other box on the page is where it is without
// the card (1280x720 and 1024x768) and the card is not printed. The pad is Transform the polygon, Next step, Undo step
// and Reveal the challenge. The chain is prepared at the board (the open panel and its boxes); each command presses
// the page's own button for the open panel ("Reflect", "Reflect the image", Undo last step, Reveal), so the page's own
// refusals come back to the phone in its words and the board does not change: the polygon not closed, no step to add
// to, six steps the most, a number out of range, no step to undo, no challenge, a challenge already revealed. THE ANSWER
// IS ON THE PHONE ONLY: in a challenge the phone has the hidden sequence; the board's steps list is empty and shows it
// only after its own Reveal, and then it is the phone's sequence. A double tap acts once; a press after the board
// moved on is refused as stale; a dialog refuses. The phone still works with the stage fullscreen and the pairing code
// is not on it. After a dropped link and a re-pair the phone's state is the board's. Axe; no sideways scroll at 360 px;
// nothing leaves the site.
//
// Port 11134. Exits 1 on failure. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11134;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/138-transformations-board.html';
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
console.log('138: phone remote paired with the generic phone page');

const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const LABEL = { start: 'Transform the polygon', next: 'Next step (on the image)', undo: 'Undo step', reveal: 'Reveal the challenge' };
const done = (join, cmd) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, LABEL[cmd], { timeout: 8000 });
const press = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await done(join, cmd); await settle(join, 150); };
const pressRefused = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await join.waitForFunction(() => /did not do: /.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 }); };
const stepsOf = (p) => p.$$eval('#stepsList li', e => e.map(x => x.textContent));
const card = (p) => p.evaluate(() => document.getElementById('boardCard').innerHTML + document.getElementById('stepsList').innerHTML);
const panel = async (p, name) => { await p.check('#panel' + name); await settle(p, 60); };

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
eq(await host.evaluate(() => !!document.getElementById('stageArea').querySelector('#phoneRemote, details[data-projector-remote]')), false, 'not inside the stage, so never on the projector');
await shot(host, '138-remote-closed-1920x1080.png');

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

/* ── pair (no polygon yet) ──────────────────────────────────────────── */
const cardBefore = await card(host);
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
eq(await join.textContent('#linkLine'), 'Connected to Transformations Board', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['start', 'next', 'undo', 'reveal'], 'the pad is Transform, Next step, Undo step, Reveal');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), ['Figure', 'Open panel', 'Steps', 'On the board', 'Answer (this phone only)', 'Next will', 'Board says'], 'the phone lists what it shows');
eq(await card(host), cardBefore, 'THE BOARD IS UNCHANGED BY PAIRING');
eq(await stateOf(join, 'figure'), 'No polygon yet', 'the phone says there is no polygon');
eq(await stateOf(join, 'next'), 'Reflect the image', 'Next will press "Reflect the image"');
await pressRefused(join, 'start');
await waitState(join, 'says', t => /Close the polygon first/.test(t));
eq(await stepsOf(host), [], 'with no polygon, Transform is refused and the phone says so');
await pressRefused(join, 'undo');
await waitState(join, 'says', t => /no step to undo/.test(t));
ok(true, 'and so is Undo');

/* ── the chain ──────────────────────────────────────────────────────── */
await host.click('#exampleBtn');
await settle(host, 150);
await waitState(join, 'figure', t => /\(closed\)/.test(t));
await pressRefused(join, 'next');
await waitState(join, 'says', t => /Transform the polygon first/.test(t));
eq(await stepsOf(host), [], 'Next step with no first step is refused with the page\'s words');
await press(join, 'start');
{
  const s = await stepsOf(host);
  eq(s.length, 1, 'Transform from the phone makes the first step (Reflect, the x-axis, as the board has it)');
  ok(/reflect/i.test(s[0]), `it is ${s[0]}`);
  await waitState(join, 'steps', t => /^1 step; last: /.test(t));
  ok(true, 'the phone follows');
}
await panel(host, 'Translate');
await host.fill('#valDx', '3'); await host.fill('#valDy', '-2');
await waitState(join, 'panel', t => t === 'translate');
await waitState(join, 'next', t => t === 'Translate the image');
await press(join, 'next');
eq((await stepsOf(host)).length, 2, 'Next step on the Translate panel adds the translation');
await shot(host, '138-remote-two-steps-1920x1080.png');
{
  await settle(join, 600);
  await join.dblclick('button[data-cmd="next"]');
  await settle(join, 1200);
  eq((await stepsOf(host)).length, 3, 'a double tap on Next step adds one step');
}
await press(join, 'next'); await press(join, 'next'); await press(join, 'next');
eq((await stepsOf(host)).length, 6, 'six steps');
await waitState(join, 'next', t => /Translate the image/.test(t));
{
  const html = await card(host);
  await pressRefused(join, 'next');
  await waitState(join, 'says', t => /Six steps is the most/.test(t));
  eq(await card(host), html, 'a seventh is refused, the board as it was, and the phone says six is the most');
}
await press(join, 'undo');
eq((await stepsOf(host)).length, 5, 'Undo step takes the last one off');
await host.fill('#valDx', '99');
{
  const n = (await stepsOf(host)).length;
  await pressRefused(join, 'next');
  await waitState(join, 'says', t => /Type how far to move/.test(t));
  eq((await stepsOf(host)).length, n, 'a number out of range: refused with the page\'s words, no step added');
}
await host.fill('#valDx', '3');
await panel(host, 'Rotate');
await press(join, 'next');
eq((await stepsOf(host)).length, 6, 'on the Rotate panel the same button adds a rotation');
await shot(host, '138-remote-six-steps-1920x1080.png');

/* ── a challenge: the answer on the phone only ──────────────────────── */
await host.click('#chEnd').catch(() => {});
await pressRefused(join, 'reveal');
await waitState(join, 'says', t => /no challenge/i.test(t));
ok(true, 'with no challenge, Reveal is refused and the phone says so');
await host.fill('#chSeed', '1234');
await host.click('#chStart');
await settle(host, 200);
{
  const ans = await stateOf(join, 'answer');
  ok(/^One sequence that works: /.test(ans) && ans.length > 40, `the phone has the hidden sequence (${ans.slice(0, 80)})`);
  eq(await stepsOf(host), [], 'the board\'s steps list is empty');
  const text = await host.evaluate(() => document.getElementById('boardCard').innerText + document.getElementById('stepsList').innerText);
  const first = ans.replace(/^One sequence that works: /, '').split('; then ')[0].slice(0, 20);
  ok(!text.includes(first), 'and nothing of the sequence is on the board');
  await press(join, 'reveal');
  const steps = await stepsOf(host);
  eq(ans.replace(/^One sequence that works: /, '').split('; then '), steps, 'Reveal shows the phone\'s sequence on the board');
  await pressRefused(join, 'reveal');
  await waitState(join, 'says', t => /already revealed/.test(t));
  eq(await stepsOf(host), steps, 'a second Reveal is refused, the board as it was');
  await shot(host, '138-remote-challenge-revealed-1920x1080.png');
}

/* ── fullscreen, stale, a dialog ────────────────────────────────────── */
await host.click('#stageBtn');
await host.waitForSelector('#stageArea.is-fullscreen');
await settle(host, 400);
{
  const n = (await stepsOf(host)).length;
  await press(join, 'undo');
  eq((await stepsOf(host)).length, n - 1, 'in fullscreen the phone still undoes a step');
  const covered = await host.evaluate(() => {
    const c = document.querySelector('[data-remote="offer"]');
    if (!c) return 'no canvas';
    const r = c.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return 'off';
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e && document.getElementById('stageArea').contains(e) ? 'covered' : 'visible';
  });
  ok(covered === 'covered' || covered === 'off', `the pairing code is not on the projected stage (${covered})`);
  await shot(host, '138-remote-fullscreen-1920x1080.png');
}
await host.keyboard.press('Escape');
await host.evaluate(() => { const b = document.getElementById('stageBtn'); if (document.getElementById('stageArea').classList.contains('is-fullscreen')) b.click(); });
await host.waitForSelector('#stageArea:not(.is-fullscreen)');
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
  const n = (await stepsOf(host)).length;
  await host.evaluate(() => { window.__hold = true; document.getElementById('undoStepBtn').click(); });
  eq((await stepsOf(host)).length, n - 1, 'the teacher undid a step at the board; the phone has not heard');
  await join.click('button[data-cmd="undo"]');
  await join.waitForFunction(() => /Not done: Undo step/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 300);
  eq((await stepsOf(host)).length, n - 1, 'a press made before the phone heard is refused as stale');
  await host.evaluate(() => window.__release());
  await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
  ok(true, 'the board\'s step arriving gives the pad back');
}
await host.evaluate(() => { const d = document.createElement('dialog'); d.id = 'zz'; d.textContent = 'x'; document.body.appendChild(d); d.showModal(); });
{
  const n = (await stepsOf(host)).length;
  await pressRefused(join, 'undo');
  eq((await stepsOf(host)).length, n, 'with a dialog open a press is refused');
  await waitState(join, 'says', t => /dialog/.test(t));
  await host.evaluate(() => document.getElementById('zz').remove());
}

/* ── a dropped link, and a re-pair ──────────────────────────────────── */
{
  await host.click('[data-remote="new-code"]');
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button', els => els.every(e => e.disabled)), 'after New code the phone\'s pad is greyed out');
  await host.click('#undoStepBtn').catch(() => {});
  const n = (await stepsOf(host)).length;
  await pairTwo(browser, { pages: { host, join }, hostOpen: async () => {} });
  await waitState(join, 'steps', (t, a) => t.startsWith(a + ' step'), String(n));
  ok(true, 'after pairing again the phone shows the board\'s steps');
  await press(join, 'start');
  eq((await stepsOf(host)).length, 1, 'and its press works (Transform starts again from the polygon)');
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
      const stage = document.getElementById('boardCard').getBoundingClientRect();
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
    if (!dark) await shot(pg, `138-remote-open-${w}x${h}.png`);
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
console.log(`smoke-remote (138): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
