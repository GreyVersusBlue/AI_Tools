// smoke-remote.mjs — 024 Number Talks' phone remote (WM22, _shared/projector-remote.js with 024's own pad),
// two real Chromium pages paired over WebRTC: 024 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/number-talks-board/test/smoke-remote.mjs      (npm run test:number-talks-remote)
//   SHOTS_DIR=<folder> node ...                              also saves the screenshots
//
// Pins: the card is a closed <details> above the footer, OUTSIDE the stage; a visit makes no peer connection and
// no pairing code until it is opened; collapsed, every other box above it is where it is without the card
// (1280x720 and 1024x768) and the card is not printed. The pad is Next and Reveal. Each presses the page's own
// button for the open tab (Number Strings: New number talk and Reveal next expression; Which one: Next set and
// Reveal a reason; Estimation: New picture and Reveal the count) and the phone's "Next will" / "Reveal will" lines
// name them. Refused, with the phone told why and the board unchanged: a Reveal before any prompt, on a single
// computation, with every expression, reason or the count already shown; either command in Quick Images; with a dialog
// open. THE ANSWER IS ON THE PHONE ONLY: the board's stage is byte-identical before and after pairing, shows nothing
// of the answer, the unrevealed expressions, the reasons or the count until its own Reveal, and then shows what the
// phone had. A double tap acts once; a press after the board moved on is refused as stale. Fullscreen still works
// from the phone and the pairing code is not on the stage. After a dropped link and a re-pair the phone's state is the
// board's. Axe; no sideways scroll at 360 px; nothing leaves the site.
//
// Port 11132. Exits 1 on failure. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf

import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11132;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/024-number-talks-board.html';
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

/* ── where an answer must not be: the title, the attributes, the page's hidden text (AI-480) ──────────────────────
   A teacher projects the board and may read the page's title, its screen-reader names or its markup, so a hidden
   answer is held back everywhere a page can carry text, not only in what is drawn. `spots` returns where any of
   `needles` is: document.title, any <title> or <desc> text, every aria-*, data-*, title, alt, placeholder, label
   and content attribute, the current value of every field, and (with `hidden`) the whole textContent of the stage,
   which includes what CSS hides. A bare number is matched as a whole number, so 13 is not found in 113 or 13.5;
   anything else as a substring, in any case. `skip` is a list of selectors of places that are meant to hold it
   (the phone's answer line; the teacher's own box of expressions, which is not on the stage). */
const spots = (page, needles, { hidden = false, skip = [] } = {}) => page.evaluate(({ needles, hidden, skip }) => {
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const res = needles.map((n) => new RegExp(/^\d+$/.test(n) ? '(?<![\\w.])' + n + '(?![\\w.])' : esc(n), 'i'));
  const hit = (v) => res.some((r) => r.test(v || ''));
  const out = [];
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
  if (hit(document.title)) out.push('document.title');
  const ATTR = /^(aria-|data-|title$|alt$|placeholder$|label$|content$)/i;
  for (const el of document.querySelectorAll('*')) {
    if (skip.some((s) => el.closest(s))) continue;
    for (const a of el.attributes) if (ATTR.test(a.name) && hit(a.value)) out.push(name(el) + '[' + a.name + ']');
    if (/^(INPUT|TEXTAREA|SELECT|OUTPUT)$/.test(el.tagName) && hit(el.value)) out.push(name(el) + ' value');
    if (/^(title|desc)$/i.test(el.tagName) && hit(el.textContent)) out.push('<' + el.tagName.toLowerCase() + '> text');
  }
  if (hidden) {
    const st = document.getElementById('stage');
    if (st && hit(st.textContent)) out.push('#stage textContent');
  }
  return out;
}, { needles, hidden, skip });

/* a leak planted on a page, one way at a time, to prove `spots` finds each; `undo` puts the page back */
const PLANTS = {
  'document.title': (p, t) => p.evaluate((t) => { window.__t0 = document.title; document.title = 'Number Talks ' + t; }, t),
  'aria-label': (p, t) => p.evaluate((t) => { const e = document.getElementById('stage').firstElementChild || document.getElementById('stage'); e.setAttribute('aria-label', 'the answer is ' + t); window.__planted = [e, 'aria-label']; }, t),
  'title attribute': (p, t) => p.evaluate((t) => { const e = document.getElementById('stage'); e.setAttribute('title', t); window.__planted = [e, 'title']; }, t),
  'data attribute': (p, t) => p.evaluate((t) => { const e = document.getElementById('stage'); e.setAttribute('data-answer', t); window.__planted = [e, 'data-answer']; }, t),
  'alt': (p, t) => p.evaluate((t) => { const i = document.createElement('img'); i.alt = t; i.id = 'zz-plant'; document.getElementById('stage').appendChild(i); window.__planted = [i, null]; }, t),
  'field value': (p, t) => p.evaluate((t) => { const i = document.createElement('input'); i.type = 'hidden'; i.value = t; i.id = 'zz-plant'; document.getElementById('stage').appendChild(i); window.__planted = [i, null]; }, t),
  'hidden text': (p, t) => p.evaluate((t) => { const s = document.createElement('span'); s.hidden = true; s.id = 'zz-plant'; s.textContent = ' ' + t + ' '; document.getElementById('stage').appendChild(s); window.__planted = [s, null]; }, t),
};
const unplant = (p) => p.evaluate(() => {
  if (window.__t0 !== undefined) { document.title = window.__t0; window.__t0 = undefined; }
  if (window.__planted) { const [e, a] = window.__planted; if (a) e.removeAttribute(a); else e.remove(); window.__planted = null; }
});

const server = await serve(PORT);
const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
console.log('024: phone remote paired with the generic phone page');

const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const done = (join, l) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, l, { timeout: 8000 });
const LABEL = { next: 'Next (new prompt, set or picture)', reveal: 'Reveal (the next step)' };
const press = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await done(join, LABEL[cmd]); await settle(join, 150); };
const pressRefused = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await join.waitForFunction(() => /did not do: /.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 }); };
const stageHtml = (p) => p.evaluate(() => document.getElementById('stage').innerHTML);
const stageText = (p) => p.evaluate(() => document.getElementById('stage').innerText);
const custom = async (p, text) => { await p.fill('#customInput', text); await p.click('#useCustomBtn'); await settle(p, 100); };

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
await shot(host, '024-remote-closed-1920x1080.png');

for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const pg = await prepPage(browser, BASE, { width: w, height: h });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  const snap = () => pg.evaluate(() => {
    const card = document.getElementById('phoneRemote');
    const foot = document.querySelector('footer.note');
    return Array.from(document.querySelectorAll('body *')).filter(e => !(card && card.contains(e)) && !foot.contains(e) && e !== foot && !e.matches('.wrap, .a11y-reserve') && e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE')
      .map(e => { const b = e.getBoundingClientRect(); return [e.tagName, e.id, Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(); });
  });
  const withCard = await snap();
  const footTop = await pg.evaluate(() => Math.round(document.querySelector('footer.note').getBoundingClientRect().top));
  await pg.evaluate(() => document.getElementById('phoneRemote').remove());
  const without = await snap();
  const diff = withCard.map((v, i) => v === without[i] ? null : v + ' vs ' + without[i]).filter(Boolean).slice(0, 4);
  eq([withCard.length === without.length, diff], [true, []], `${w}x${h}: collapsed, every box above the card (the whole page but the footer) is where it is without it`);
  ok(footTop > 0, 'the footer is the only thing under it');
  await pg.close();
}
{
  const pg = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await pg.goto(BOARD, { waitUntil: 'networkidle' });
  await pg.emulateMedia({ media: 'print' });
  eq(await pg.evaluate(() => getComputedStyle(document.getElementById('phoneRemote')).display), 'none', 'the card is not printed');
  await pg.close();
}

/* ── pair ───────────────────────────────────────────────────────────── */
await custom(host, '8 + 5\n18 + 5\n28 + 5');
const stageBefore = await stageHtml(host);
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
eq(await join.textContent('#linkLine'), 'Connected to Number Talks', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'reveal'], 'the pad is Next and Reveal');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), ['Tab', 'On the board', 'Revealed', 'Answer (this phone only)', 'Next will', 'Reveal will', 'Board says'], 'the phone lists what it shows');
eq(await stageHtml(host), stageBefore, 'THE BOARD\'S STAGE IS UNCHANGED BY PAIRING');

/* ── Number Strings ─────────────────────────────────────────────────── */
eq(await stateOf(join, 'where'), 'Number Strings', 'the phone names the tab');
eq(await stateOf(join, 'item'), '8 + 5', 'it shows the one expression the board shows');
eq(await stateOf(join, 'shown'), '1 of 3 expressions shown', 'and that one of three is shown');
{
  const ans = await stateOf(join, 'answer');
  ok(/8 \+ 5 = 13/.test(ans) && /18 \+ 5 = 23/.test(ans) && /28 \+ 5 = 33/.test(ans), `the phone has every answer (${ans})`);
  const t = await stageText(host);
  ok(!/18 \+ 5|28 \+ 5|13|23|33/.test(t), 'the board shows no later expression and no answer');
  eq(await stateOf(join, 'next'), 'New number talk', 'Next will press New number talk');
  eq(await stateOf(join, 'reveal'), 'Reveal next expression (2 of 3)', 'Reveal will press Reveal next expression (2 of 3)');
}
/* the answer is not in the title or the attributes either (AI-480): the board, then the phone, before and after a reveal */
const MINE = ['#customInput'];   // the teacher's own box of expressions: on the page, not on the stage
const PHONE_HAS = ['#stateList dd[data-key="answer"]'];   // the one place the phone is meant to hold it
for (const kind of Object.keys(PLANTS)) {
  await PLANTS[kind](host, '23');
  ok((await spots(host, ['23'], { hidden: true, skip: MINE })).length > 0, `the leak check finds an answer planted in the board's ${kind}`);
  await unplant(host);
  eq(await spots(host, ['23'], { hidden: true, skip: MINE }), [], `and finds nothing once it is taken out (${kind})`);
}
if (process.env.NT_PLANT) await PLANTS[process.env.NT_PLANT](host, '23');   // proof the suite goes red: NT_PLANT='aria-label' node ...
{
  const hiddenNow = ['18 + 5', '28 + 5', '13', '23', '33'];
  eq(await spots(host, hiddenNow, { hidden: true, skip: MINE }), [], 'before the reveal the board\'s title, attributes, fields and hidden text hold no later expression and no answer');
  eq(await spots(join, hiddenNow, { skip: PHONE_HAS }), [], 'and the phone\'s title, attributes and fields hold none outside its one answer line');
}
await press(join, 'reveal');
eq(await host.$$eval('#stage .expr-line', e => e.map(x => x.textContent)), ['8 + 5', '18 + 5'], 'Reveal from the phone shows the next expression on the board');
await waitState(join, 'shown', t => t === '2 of 3 expressions shown');
{
  const hiddenNow = ['28 + 5', '13', '23', '33'];   // the third expression, and every answer: the board never shows an answer
  eq(await spots(host, hiddenNow, { hidden: true, skip: MINE }), [], 'after a reveal the board still holds the third expression and every answer nowhere in its title, attributes, fields or hidden text');
  ok(!/13|23|33/.test(await stageText(host)), 'and no answer in what is drawn');
  eq(await spots(join, hiddenNow, { skip: PHONE_HAS }), [], 'nor the phone, outside its answer line');
}
await press(join, 'reveal');
eq(await host.$$eval('#stage .expr-line', e => e.length), 3, 'and the next');
await shot(host, '024-remote-strings-revealed-1920x1080.png');
{
  const html = await stageHtml(host);
  await waitState(join, 'reveal', t => t === 'Not available');
  await pressRefused(join, 'reveal');
  await waitState(join, 'says', t => /everything is already shown/.test(t));
  eq(await stageHtml(host), html, 'with all three shown a Reveal is refused, the board as it was, and the phone says why');
}
await custom(host, '27 x 4');
await waitState(join, 'item', t => t === '27 x 4');
await pressRefused(join, 'reveal');
await waitState(join, 'says', t => /single computation/.test(t));
ok(true, 'a single computation has nothing to reveal: refused, with that reason');
await press(join, 'next');
ok((await host.$$eval('#stage .expr-line', e => e.length)) >= 1, 'Next presses New number talk and draws a prompt from the bank');
await waitState(join, 'says', t => t === '');

/* ── Which one? ─────────────────────────────────────────────────────── */
await host.click('#modeRoutinesBtn');
await settle(host, 200);
await waitState(join, 'where', t => /^Which one/.test(t));
await waitState(join, 'next', t => t === 'Next set');
{
  const html = await stageHtml(host);
  eq(await stateOf(join, 'item'), 'No set yet', 'before a set the phone says so');
  await pressRefused(join, 'reveal');
  eq(await stageHtml(host), html, 'a Reveal with no set is refused and the board did not change');
}
await press(join, 'next');
{
  eq(await host.$$eval('.wodb-card', e => e.length), 4, 'Next draws a set of four cards');
  eq(await host.$$eval('.wodb-reason', e => e.length), 0, 'no reason is on the board');
  const ans = await stateOf(join, 'answer');
  ok(ans.length > 20 && ans.includes(': '), `the phone has the reasons (${ans.slice(0, 70)})`);
  const t = await stageText(host);
  const firstReason = ans.split('   ·   ')[0].split(': ').slice(1).join(': ').slice(0, 25);
  ok(!t.includes(firstReason), 'and none of them is on the board');
  eq(await stateOf(join, 'reveal'), 'Reveal a reason', 'Reveal will press Reveal a reason');
  const reasons = ans.split(/\s+·\s+/).slice(0, -1).map(x => x.split(': ').slice(1).join(': ').slice(0, 25)).filter(x => x.length >= 10);   // the last is cut short by the phone's clip
  ok(reasons.length >= 2, `the reasons to look for (${reasons.length})`);
  eq(await spots(host, reasons, { hidden: true, skip: MINE }), [], 'before the reveal no reason is in the board\'s title, attributes, fields or hidden text');
  eq(await spots(join, reasons, { skip: PHONE_HAS }), [], 'nor in the phone\'s, outside its answer line');
  await press(join, 'reveal');
  eq(await host.$$eval('.wodb-reason', e => e.length), 1, 'Reveal 1: 1 reason on the board');
  const shown = await host.$$eval('.wodb-reason', e => e.map(x => x.textContent));
  const later = reasons.filter(r => !shown.some(t => t.includes(r)));
  ok(later.length >= 1, `reasons still to show (${later.length})`);
  eq(await spots(host, later, { hidden: true, skip: MINE }), [], 'after one reveal the ones not yet shown are still nowhere in the board\'s title, attributes, fields or hidden text');
  eq(await spots(join, later, { skip: PHONE_HAS }), [], 'nor the phone\'s, outside its answer line');
}
for (let i = 2; i <= 4; i++) {
  await press(join, 'reveal');
  eq(await host.$$eval('.wodb-reason', e => e.length), i, `Reveal ${i}: ${i} reason${i > 1 ? 's' : ''} on the board`);
}
await waitState(join, 'shown', t => t === '4 of 4 reasons shown');
await shot(host, '024-remote-wodb-4-1920x1080.png');
await pressRefused(join, 'reveal');
eq(await host.$$eval('.wodb-reason', e => e.length), 4, 'a fifth Reveal is refused: all four stay');
await waitState(join, 'says', t => /already shown/.test(t));
await press(join, 'next');
eq(await host.$$eval('.wodb-reason', e => e.length), 0, 'Next set clears the reasons');

/* ── Estimation ─────────────────────────────────────────────────────── */
await host.check('#routineEstimate');
await settle(host, 200);
await waitState(join, 'next', t => t === 'New picture' || t === 'Not available' || /picture/i.test(t));
await press(join, 'next');
{
  eq(await host.$$eval('.est-answer', e => e.length), 0, 'a picture is up, its count hidden');
  const ans = await stateOf(join, 'answer');
  ok(/^\d+ dots$/.test(ans), `the phone has the count (${ans})`);
  ok(!(await stageText(host)).includes(ans), 'the board does not');
  eq(await stateOf(join, 'shown'), 'The count is hidden', 'and the phone says it is hidden');
  const count = ans.replace(/\D/g, '');
  eq(await spots(host, [count], { hidden: true, skip: MINE }), [], 'before the reveal the count is nowhere in the board\'s title, attributes, fields or hidden text');
  eq(await spots(join, [count], { skip: PHONE_HAS }), [], 'nor in the phone\'s, outside its answer line');
  await press(join, 'reveal');
  eq(await host.textContent('.est-answer'), ans, 'Reveal shows the same count on the board');
  await waitState(join, 'shown', t => t === 'The count is shown');
  const html = await stageHtml(host);
  await pressRefused(join, 'reveal');
  eq(await stageHtml(host), html, 'a second Reveal is refused and the board did not change');
  await shot(host, '024-remote-estimate-revealed-1920x1080.png');
  // the next picture: its count is hidden again, and the revealed one is gone from the board
  await press(join, 'next');
  const next = (await stateOf(join, 'answer')).replace(/\D/g, '');
  await waitState(join, 'shown', t => t === 'The count is hidden');
  eq(await host.$$eval('.est-answer', e => e.length), 0, 'a new picture hides the count again');
  eq(await spots(host, [next], { hidden: true, skip: MINE }), [], 'and the new count is nowhere in the board\'s title, attributes, fields or hidden text');
  eq(await spots(join, [next], { skip: PHONE_HAS }), [], 'nor in the phone\'s, outside its answer line');
}

/* ── Quick Images, a dialog, stale, a double tap ────────────────────── */
await host.click('#modeDotsBtn');
await settle(host, 200);
await waitState(join, 'where', t => /^Quick Images/.test(t));
{
  const html = await stageHtml(host);
  await pressRefused(join, 'next');
  await waitState(join, 'says', t => /Quick Images has its own controls/.test(t));
  await pressRefused(join, 'reveal');
  eq(await stageHtml(host), html, 'in Quick Images both commands are refused, with the reason, and the board did not change');
}
await host.click('#modeStringsBtn');
await custom(host, '8 + 5\n18 + 5\n28 + 5\n38 + 5');
await waitState(join, 'item', t => t === '8 + 5');
{
  await settle(join, 600);
  await join.dblclick('button[data-cmd="reveal"]');
  await settle(join, 1200);
  eq(await host.$$eval('#stage .expr-line', e => e.length), 2, 'a double tap on Reveal shows one more expression, once');
}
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
  await host.evaluate(() => { window.__hold = true; document.getElementById('revealBtn').click(); });
  eq(await host.$$eval('#stage .expr-line', e => e.length), 3, 'the teacher revealed one at the board; the phone has not heard');
  await join.click('button[data-cmd="reveal"]');
  await join.waitForFunction(() => /Not done: Reveal/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 300);
  eq(await host.$$eval('#stage .expr-line', e => e.length), 3, 'a press made before the phone heard is refused as stale: still three');
  await host.evaluate(() => window.__release());
  await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
  ok(true, 'the board\'s step arriving gives the pad back');
}
await host.evaluate(() => { const d = document.createElement('dialog'); d.id = 'zz'; d.textContent = 'x'; document.body.appendChild(d); d.showModal(); });
{
  await pressRefused(join, 'reveal');
  eq(await host.$$eval('#stage .expr-line', e => e.length), 3, 'with a dialog open a press is refused');
  await waitState(join, 'says', t => /dialog/.test(t));
  await host.evaluate(() => document.getElementById('zz').remove());
}

/* ── fullscreen ─────────────────────────────────────────────────────── */
await host.click('#fullscreenBtn');
await host.waitForSelector('#stageArea.is-fullscreen');
await settle(host, 400);
{
  await press(join, 'reveal');
  eq(await host.$$eval('#stage .expr-line', e => e.length), 4, 'in fullscreen the phone still reveals');
  const covered = await host.evaluate(() => {
    const c = document.querySelector('[data-remote="offer"]');
    if (!c) return 'no canvas';
    const r = c.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return 'off';
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e && document.getElementById('stageArea').contains(e) ? 'covered' : 'visible';
  });
  ok(covered === 'covered' || covered === 'off', `the pairing code is not on the projected stage (${covered})`);
  await shot(host, '024-remote-fullscreen-1920x1080.png');
}
await host.click('#exitFullscreenBtn');
await host.waitForSelector('#stageArea:not(.is-fullscreen)');

/* ── a dropped link, and a re-pair ──────────────────────────────────── */
{
  await host.click('[data-remote="new-code"]');
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button', els => els.every(e => e.disabled)), 'after New code the phone\'s pad is greyed out');
  await custom(host, '1 + 1\n2 + 2');
  await pairTwo(browser, { pages: { host, join }, hostOpen: async () => {} });
  await waitState(join, 'shown', t => t === '1 of 2 expressions shown');
  eq(await stateOf(join, 'item'), '1 + 1', 'after pairing again the phone shows the board\'s prompt');
  await press(join, 'reveal');
  eq(await host.$$eval('#stage .expr-line', e => e.length), 2, 'and its press works');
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
    if (!dark) await shot(pg, `024-remote-open-${w}x${h}.png`);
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
console.log(`smoke-remote (024): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
