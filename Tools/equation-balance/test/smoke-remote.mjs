// smoke-remote.mjs — 137 Equation Balance's phone remote (WM22, _shared/projector-remote.js with 137's own pad),
// two real Chromium pages paired over WebRTC: 137 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/equation-balance/test/smoke-remote.mjs      (npm run test:equation-remote)
//   SHOTS_DIR=<folder> node ...                            also saves the screenshots
//
// Pins: the card is a closed <details> under the two columns; a visit makes no peer connection and no pairing
// code until it is opened; collapsed, every other box on the page is where it is without the card (1280x720 and
// 1024x768) and the card is not printed. The pad is Add, Subtract, Multiply, Divide, Add / Subtract x terms (each
// with the amount typed on the phone), Distribute, Do the same to the other side, Undo and New equation. Each puts the
// amount in the Amount box and presses the page's own button, then puts the Amount box and the x-terms switch back as the
// teacher had them; so EqBalance.apply's own refusals are the phone's (the page's words, on the phone's "Board says"
// line, the board unchanged): dividing by 0, a button that is hidden or disabled, a step while a one-sided step waits.
// An empty amount never leaves the phone. THE ANSWER IS ON THE PHONE ONLY: the board's column is byte-identical before
// and after pairing and shows x = 4 only as its own steps reach it. A double tap acts once; a press after the board moved
// on is refused as stale. After a dropped link and a re-pair the phone's state is the board's. Axe; no sideways scroll at
// 360 px; nothing leaves the site.
//
// Port 11133. Exits 1 on failure. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11133;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/137-equation-balance.html';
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
console.log('137: phone remote paired with the generic phone page');

const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const LABELS = { add: 'Add', sub: 'Subtract', mul: 'Multiply', div: 'Divide', addx: 'Add x terms', subx: 'Subtract x terms', distribute: 'Distribute', same: 'Do the same to the other side', undo: 'Undo', new: 'New equation' };
const done = (join, cmd) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, LABELS[cmd], { timeout: 8000 });
const refused = (join) => join.waitForFunction(() => /did not do: /.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
const send = async (join, cmd, n) => {
  await settle(join, 450);
  if (n !== undefined) await join.fill(`.cmd:has(button[data-cmd="${cmd}"]) input`, String(n));
  await join.click(`button[data-cmd="${cmd}"]`);
};
const press = async (join, cmd, n) => { await send(join, cmd, n); await done(join, cmd); await settle(join, 150); };
/* where the teacher is at the board: the focused field, caret and selection */
const place = p => p.evaluate(() => { const e = document.activeElement; let r = [null, null]; try { r = [e.selectionStart, e.selectionEnd]; } catch (x) { /* a number field has none */ } return [e.id || e.tagName, ...r]; });
const putAt = (p, id, a, b) => p.evaluate(([id, a, b]) => { const e = document.getElementById(id); e.focus(); e.setSelectionRange(a, b); }, [id, a, b]);
const pressRefused = async (join, cmd, n) => { await send(join, cmd, n); await refused(join); };
const card = (p) => p.evaluate(() => document.querySelector('.stage-card').innerHTML);
const eqNow = (p) => p.textContent('#eqBig');
const nSteps = (p) => p.$$eval('#steps li', e => e.length);
const load = async (p, text) => { await p.fill('#eqInput', text); await p.click('#loadBtn'); await settle(p, 100); };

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
eq(await host.evaluate(() => !!document.querySelector('.stage-card').querySelector('#phoneRemote, details[data-projector-remote]')), false, 'not inside the board\'s card');
await shot(host, '137-remote-closed-1920x1080.png');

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

/* ── pair (2x + 3 = 11) ─────────────────────────────────────────────── */
const cardBefore = await card(host);
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
eq(await join.textContent('#linkLine'), 'Connected to Equation Balance', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['add', 'sub', 'mul', 'div', 'addx', 'subx', 'distribute', 'same', 'undo', 'new'], 'the pad is the six steps, Distribute, Do the same, Undo and New');
ok(await join.$$eval('#pad button, #pad input', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), ['Equation now', 'Steps', 'The scale', 'Answer (this phone only)', 'Board says'], 'the phone lists what it shows');
eq(await card(host), cardBefore, 'THE BOARD\'S COLUMN IS UNCHANGED BY PAIRING');
eq(await stateOf(join, 'equation'), '2x + 3 = 11', 'the phone shows the equation');
eq(await stateOf(join, 'answer'), 'x = 4.', 'and the answer, which is on the phone only');
ok(!/x = 4/.test(await host.evaluate(() => document.querySelector('.stage-card').innerText)), 'the board does not show it');
await shot(host, '137-remote-open-paired-1920x1080.png');

/* ── steps through the page's own buttons ───────────────────────────── */
await host.fill('#amountInput', '7');
await host.check('#xToggle');
await press(join, 'sub', 3);
eq(await eqNow(host), '2x = 8', 'Subtract 3 from the phone: 2x = 8 on the board');
eq(await nSteps(host), 1, 'one step in the board\'s list');
eq(await host.inputValue('#amountInput'), '7', 'the Amount box is as the teacher left it');
eq(await host.isChecked('#xToggle'), true, 'and so is the x terms switch');
await host.uncheck('#xToggle');
await host.fill('#amountInput', '');
await waitState(join, 'equation', t => t === '2x = 8');
ok(/^1 step; last: /.test(await stateOf(join, 'steps')), 'the phone follows');
await host.fill('#amountInput', '125'); await putAt(host, 'amountInput', 1, 1);
await press(join, 'div', 2);
eq(await place(host), ['amountInput', 1, 1], 'a step from the phone leaves the caret in the Amount box where it was');
await host.fill('#amountInput', '');
eq(await eqNow(host), 'x = 4', 'Divide by 2: x = 4');
ok(/Solved/.test(await host.textContent('#stateLine')), 'the board says Solved');
await waitState(join, 'status', t => /Solved/.test(t));
await shot(host, '137-remote-solved-1920x1080.png');
await press(join, 'undo');
eq(await eqNow(host), '2x = 8', 'Undo takes the last step back');
await press(join, 'undo');
await settle(join, 300);
eq(await nSteps(host), 0, 'and the one before');
{
  const html = await card(host);
  await pressRefused(join, 'undo');
  await waitState(join, 'says', t => /nothing to undo/i.test(t));
  eq(await card(host), html, 'Undo with nothing to undo is refused, the board as it was, and the phone says why');
}

/* ── refusals: the page's own words ─────────────────────────────────── */
{
  const html = await card(host);
  await pressRefused(join, 'div', 0);
  const note = (await host.textContent('#opNote')).trim();
  ok(note.length > 0, `the page says why on the board (${note})`);
  await waitState(join, 'says', (t, a) => t === a, note);
  ok(true, 'and the phone shows the same words');
  eq(await nSteps(host), 0, 'dividing by 0 added no step');
  await settle(host, 100);
  // the opNote text is the page's own; the board's other text is as it was
  eq((await card(host)).replace(/<p class="note bad"[^>]*>.*?<\/p>/, ''), html.replace(/<p class="note bad"[^>]*>.*?<\/p>/, ''), 'and the board is otherwise unchanged');
  await settle(join, 450);
  await join.fill('.cmd:has(button[data-cmd="add"]) input', '');
  await join.click('button[data-cmd="add"]');
  await settle(join, 400);
  ok(/Enter a number/.test(await join.textContent('#cmdStatus')), 'an empty amount is refused on the phone itself');
  eq(await nSteps(host), 0, 'and nothing reaches the board');
}
await press(join, 'add', 0.5);
eq(await eqNow(host), '2x + 7/2 = 23/2', 'a decimal amount is a step (the page keeps exact fractions)');
await press(join, 'undo');
{
  await settle(join, 600);
  await join.fill('.cmd:has(button[data-cmd="sub"]) input', '3');
  await join.dblclick('button[data-cmd="sub"]');
  await settle(join, 1200);
  eq(await nSteps(host), 1, 'a double tap on Subtract is one step');
  await press(join, 'undo');
}

/* ── x terms, one side only, Distribute ─────────────────────────────── */
await load(host, '5x - 4 = 3x + 8');
await waitState(join, 'equation', t => /^5x/.test(t));
await press(join, 'subx', 3);
eq(await eqNow(host), '2x − 4 = 8', 'Subtract x terms: 3x from both sides');
await load(host, '2x + 3 = 11');
await waitState(join, 'equation', t => t === '2x + 3 = 11');
await host.check('#oneSide');
await press(join, 'sub', 3);
eq(await nSteps(host), 1, 'with "one side only" on at the board a phone step waits for the other side (one pending line)');
ok(/one side only|heavier|Unbalanced|Changed/.test(await host.textContent('#stateLine')), 'the board says one side was changed');
await pressRefused(join, 'add', 1);
await waitState(join, 'says', t => /same to the other side/.test(t));
ok(true, 'another step meanwhile is refused with the page\'s rule');
await press(join, 'same');
eq(await eqNow(host), '2x = 8', 'Do the same to the other side finishes it');
await host.uncheck('#oneSide');
await pressRefused(join, 'same');
await waitState(join, 'says', t => /no one-sided step/.test(t));
await load(host, '2(x + 3) = 14');
await waitState(join, 'equation', t => /\(/.test(t));
await putAt(host, 'eqInput', 2, 5);
await press(join, 'distribute');
eq(await place(host), ['eqInput', 2, 5], 'Distribute from the phone leaves the teacher in the Equation box, with the same text selected');
eq(await eqNow(host), '2x + 6 = 14', 'Distribute multiplies the brackets out');
await host.fill('#amountInput', '125'); await putAt(host, 'amountInput', 1, 1);
await pressRefused(join, 'distribute');
eq(await place(host), ['amountInput', 1, 1], 'a refused press leaves the caret in the Amount box where it was');
await waitState(join, 'says', t => /no brackets/.test(t));
ok(true, 'a second Distribute is refused: no brackets left');
await load(host, '-2x + 3 < 11');
await waitState(join, 'answer', t => /x > −4/.test(t) || /x > -4/.test(t));
ok(true, 'an inequality: the phone has the solution set');
await press(join, 'sub', 3);
await press(join, 'div', -2);
ok(/>|<|≥|≤/.test(await eqNow(host)), 'dividing by a negative is a step the page accepts and flips');
await shot(host, '137-remote-inequality-1920x1080.png');

/* ── New equation, stale, a dialog ──────────────────────────────────── */
{
  const seed0 = await host.inputValue('#seedInput');
  join.once('dialog', d => d.dismiss());
  await settle(join, 450);
  await join.click('button[data-cmd="new"]');
  await settle(join, 500);
  eq(await host.inputValue('#seedInput'), seed0, 'a cancelled New equation changes nothing');
  join.once('dialog', d => d.accept());
  await join.click('button[data-cmd="new"]');
  await done(join, 'new');
  ok((await host.inputValue('#seedInput')) !== '' && (await nSteps(host)) === 0, 'New equation opens a new equation with no steps');
}
await load(host, '2x + 3 = 11');
await waitState(join, 'equation', t => t === '2x + 3 = 11');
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
  await host.evaluate(() => { window.__hold = true; document.getElementById('amountInput').value = '3'; document.querySelector('[data-op="sub"]').click(); });
  eq(await nSteps(host), 1, 'the teacher did a step at the board; the phone has not heard');
  await join.fill('.cmd:has(button[data-cmd="div"]) input', '2');
  await join.click('button[data-cmd="div"]');
  await join.waitForFunction(() => /Not done: Divide/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 300);
  eq(await nSteps(host), 1, 'a press made before the phone heard is refused as stale: still one step');
  await host.evaluate(() => window.__release());
  await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
  ok(true, 'the board\'s step arriving gives the pad back');
}
await host.evaluate(() => { const d = document.createElement('dialog'); d.id = 'zz'; d.textContent = 'x'; document.body.appendChild(d); d.showModal(); });
{
  await pressRefused(join, 'div', 2);
  eq(await nSteps(host), 1, 'with a dialog open a press is refused');
  await waitState(join, 'says', t => /dialog/.test(t));
  await host.evaluate(() => document.getElementById('zz').remove());
}

/* ── a dropped link, and a re-pair ──────────────────────────────────── */
{
  await host.click('[data-remote="new-code"]');
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button, #pad input', els => els.every(e => e.disabled)), 'after New code the phone\'s pad is greyed out');
  await host.evaluate(() => { document.getElementById('amountInput').value = '2'; document.querySelector('[data-op="div"]').click(); });
  await pairTwo(browser, { pages: { host, join }, hostOpen: async () => {} });
  await waitState(join, 'equation', t => t === 'x = 4');
  ok(true, 'after pairing again the phone shows the board\'s equation');
  await press(join, 'undo');
  eq(await eqNow(host), '2x = 8', 'and its press works');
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
      const stage = document.querySelector('.stage-card').getBoundingClientRect();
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
    if (!dark) await shot(pg, `137-remote-open-${w}x${h}.png`);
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
console.log(`smoke-remote (137): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
