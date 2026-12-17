// smoke-remote.mjs — 136 Reading Sorts' phone remote (WE16 part 4: _shared/projector-remote.js),
// two real Chromium pages paired over WebRTC: 136 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/reading-sorts/test/smoke-remote.mjs      (npm run test:sorts-remote)
//   SHOTS_DIR=<folder> node ...                         also saves the screenshots
//
// 136 steps by ROUNDS of cards and has no Back, so the phone's pad is Next (the next round), Reveal (the
// page's own Check) and Shuffle (Deal new cards), each a press of the page's own button. Pins: the panel
// is a <details> under the stage, closed, and a visit starts nothing. Opened, a pairing code that decodes.
// Paired, the pad is Next / Reveal / Shuffle and the phone's state names the sort and the column every
// card of the round belongs in. THE ANSWER IS ON THE PHONE ONLY: before Reveal the board marks no card
// Right or Wrong, while the phone's state has every card's column; Reveal from the phone is Check (marks
// on every card, the phone is told); Next is refused until the round is checked, then starts round 2 when
// the screen needs one; Shuffle deals new cards (a double tap deals once), clears the marks and the
// phone follows. A press on the Print tab is refused and says so; fullscreen still works. New code drops
// the link. Layout and axe: the open panel (light and dark) at 1280x720, 1920x1080 and 1024x768 lies
// inside the page, under the stage; no sideways scroll at 360 px; nothing leaves the site.
//
// Run it also under the CI fonts: FONTCONFIG_FILE=<a DejaVu-only config>. Port 10311. Exits 1 on failure.

/* global RsBank, RsSort -- the page's own global, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10311;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/136-reading-sorts.html';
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
console.log('136: phone remote paired with the generic phone page');

const board = (p) => p.evaluate(() => {
  const cards = Array.from(document.querySelectorAll('#sortView .rs-card')).map(b => b.dataset.id);
  const rows = RsBank.rows();
  const col = (id) => (rows.find(r => r.id === id) || {}).answer;
  const nb = document.getElementById('nextBtn');
  return {
    ids: cards,
    cols: cards.map(col),
    marks: document.querySelectorAll('#sortView .rs-mark').length,
    rightWrong: document.querySelectorAll('#sortView .is-right, #sortView .is-wrong').length,
    count: (document.querySelector('#sortView .rs-count') || {}).textContent || '',
    nextShown: !nb.hidden, nextEnabled: !nb.disabled,
    visible: document.getElementById('sortView').innerText
  };
});
const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const done = (join, label) => join.waitForFunction((l) => document.getElementById('cmdStatus').textContent === 'Done: ' + l, label, { timeout: 8000 });

/* ── a visit: closed, nothing started ───────────────────────────────── */
const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
const join = await prepPage(browser, BASE, { width: 375, height: 740 });
await host.goto(BOARD, { waitUntil: 'networkidle' });
await host.addScriptTag({ path: path.join(SITE, '_shared', 'vendor', 'jsqr', 'jsqr.js') });
await join.goto(PHONE, { waitUntil: 'networkidle' });
eq(await host.$$eval('details[data-projector-remote="panel"]', e => e.length), 1, 'one phone remote panel');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'it is closed on arrival');
eq(await host.$$eval('[data-remote="offer"]', e => e.length), 0, 'and no pairing code exists until it is opened');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 136\'s own mount point');
eq(await host.evaluate(() => document.getElementById('stage').nextElementSibling.id), 'phoneRemote', 'directly under the stage');
eq(await host.evaluate(() => !!document.getElementById('stage').querySelector('details[data-projector-remote]')), false, 'not inside it, so it is never drawn on the projector');
const closedH = await host.evaluate(() => Math.round(document.querySelector('details[data-projector-remote]').getBoundingClientRect().height));
ok(closedH >= 40 && closedH < 70, `closed it is one summary line (${closedH}px)`);
await shot(host, '136-remote-closed-1920x1080.png');
await host.evaluate(() => { window.__deals = 0; const o = RsSort.deal; RsSort.deal = function () { window.__deals++; return o.apply(this, arguments); }; });

/* ── open and pair ──────────────────────────────────────────────────── */
const first = await board(host);
eq(first.marks, 0, 'no card is marked on the board to start with');
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
await shot(host, '136-remote-open-paired-1920x1080.png');
eq(await join.textContent('#linkLine'), 'Connected to Reading Sorts', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'reveal', 'shuffle'], 'the pad is Next, Reveal, Shuffle (the page has no Back)');
eq(await join.$$eval('#pad button', els => els.map(e => e.textContent)), ['Next', 'Reveal', 'Shuffle'], 'with those labels');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');

/* ── the answer is on the phone only ─────────────────────────────────── */
const checkAnswer = async (b, label) => {
  const ans = await stateOf(join, 'answer');
  const segs = ans.split(' | ');
  const cols = await host.evaluate(() => RsBank.sort(document.querySelector('#sortView').dataset.sort).columns.map(c => [c.key, c.name]));
  eq(segs.map(x => x.split(': ')[0]), cols.map(c => c[1]), label + ': the phone\'s answer has one segment per column');
  const texts = await host.evaluate((ids) => ids.map(id => RsBank.rows().find(r => r.id === id).text), b.ids);
  let right = 0;
  b.ids.forEach((id, i) => {
    const w = texts[i].split(/\s+/)[0];
    const seg = segs.find(x => x.startsWith(cols.find(c => c[0] === b.cols[i])[1] + ': '));
    if (seg && seg.includes(w)) right++;
  });
  eq(right, b.ids.length, label + ': every card of the round is listed under its own column');
  return ans;
};
ok((await stateOf(join, 'item')).startsWith('Topic, plot or theme'), 'the phone names the sort');
await checkAnswer(first, 'round 1');
eq(first.rightWrong, 0, 'the board marks no card Right or Wrong');
eq(await stateOf(join, 'shown'), 'Answer hidden', 'the phone says the board is not showing it');
ok(!/Right|Wrong/.test(first.visible), 'and the board\'s visible text says neither Right nor Wrong');

/* ── Reveal is the page's Check ─────────────────────────────────────── */
await join.click('button[data-cmd="next"]');
await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
ok(true, 'Next before the round is checked is refused, and the phone says so');
await host.click('#sortView .rs-card');
await host.click('#sortView .rs-colbtn');
await join.click('button[data-cmd="reveal"]');
await done(join, 'Reveal');
{
  const b = await board(host);
  eq(b.marks, 1, 'Reveal from the phone is Check: the one card placed is marked Right or Wrong (unplaced cards carry no mark)');
  ok(/\d+ of \d+ right/.test(b.count), 'the count line reports it: ' + b.count);
  await shot(host, '136-remote-checked-1920x1080.png');
}
await waitState(join, 'shown', (t) => t === 'Showing the answer');
ok(true, 'and the phone is told the board is showing the marks');

/* ── Shuffle, a double tap deals once ───────────────────────────────── */
await join.dblclick('button[data-cmd="shuffle"]');
await settle(join, 1200);
eq(await host.evaluate(() => window.__deals), 1, 'a double tap on Shuffle deals once (the second press is refused as stale)');
{
  const b = await board(host);
  eq(b.marks, 0, 'Shuffle cleared the marks');
  await waitState(join, 'shown', (t) => t === 'Answer hidden');
  ok(true, 'the phone is told the answer is hidden again');
  await checkAnswer(b, 'after Shuffle');
}

/* ── a round of 6 on a 1280x720 screen, then Next ───────────────────── */
await host.setViewportSize({ width: 1280, height: 720 });
await settle(host, 400);
await join.click('button[data-cmd="shuffle"]');
await done(join, 'Shuffle');
{
  const b = await board(host);
  await checkAnswer(b, '1280x720 deal');
  if (b.nextShown) {
    ok(/round 1 of 2/.test(await stateOf(join, 'item')), 'the phone says which round it is: ' + (await stateOf(join, 'item')).slice(0, 60));
    await join.click('button[data-cmd="reveal"]');
    await done(join, 'Reveal');
    await waitState(join, 'shown', (t) => t === 'Showing the answer');
    const c = await board(host);
    eq(c.nextEnabled, true, 'checked, the board\'s Next round is on');
    await settle(join, 400);
    await join.click('button[data-cmd="next"]');
    await done(join, 'Next');
    const d = await board(host);
    ok(d.ids.join() !== c.ids.join() && /Round 2 of 2/.test(d.count), 'Next from the phone starts round 2: ' + d.count);
    eq(d.marks, 0, 'with no marks on the new cards');
    await waitState(join, 'item', (t) => /round 2 of 2/.test(t));
    ok(true, 'the phone follows to round 2');
    await checkAnswer(d, 'round 2');
    await shot(host, '136-remote-round2-1280x720.png');
  } else {
    ok(true, 'this screen shows the whole deal at once, so there is no second round to step');
  }
}
await host.setViewportSize({ width: 1920, height: 1080 });
await settle(host, 400);

/* ── the board's own change reaches the phone ───────────────────────── */
await join.click('button[data-cmd="shuffle"]');
await done(join, 'Shuffle');
{
  const before = await stateOf(join, 'item');
  await host.click('#sortView .rs-card');
  await host.click('#sortView .rs-colbtn');
  await waitState(join, 'item', (t, a) => t !== a, before);
  ok(/1 placed/.test(await stateOf(join, 'item')), 'placing a card at the board changes the phone\'s line: ' + (await stateOf(join, 'item')).slice(0, 80));
  await join.click('button[data-cmd="reveal"]');
  await done(join, 'Reveal');
  ok(true, 'and the phone can press from there (the step followed)');
}

/* ── another sort, a tab without cards to step, on stage ────────────── */
await host.click('[data-tab="pov"]');
await waitState(join, 'item', (t) => t.startsWith('Point of view'));
ok(true, 'another sort tab: the phone follows to it');
await checkAnswer(await board(host), 'Point of view');
await host.click('[data-tab="print"]');
{
  await settle(join, 400);
  const was = await host.evaluate(() => window.__deals);
  for (const c of ['reveal', 'shuffle', 'next']) {
    await join.click(`button[data-cmd="${c}"]`);
    await join.waitForFunction((l) => new RegExp('did not do: ' + l).test(document.getElementById('cmdStatus').textContent), c[0].toUpperCase() + c.slice(1), { timeout: 8000 });
  }
  eq(await host.evaluate(() => window.__deals), was, 'on the Print tab a phone press does nothing');
  ok(true, 'and the phone says the board did not do it, three times');
}
await host.click('[data-tab="theme"]');
await host.click('#stageBtn');
await host.waitForSelector('#stage.is-fullscreen');
await settle(host, 300);
{
  await settle(join, 500);
  await join.click('button[data-cmd="reveal"]');
  await done(join, 'Reveal');
  const b = await board(host);
  ok(/ right /.test(b.count), 'on stage the phone still checks the round: ' + b.count);
  await shot(host, '136-remote-on-stage-1920x1080.png');
}
await host.click('#stageBtn');
await host.waitForSelector('#stage:not(.is-fullscreen)');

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
  eq((await board(host)).ids, before.ids, 'and nothing moved the board');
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
      const stage = document.getElementById('stage').getBoundingClientRect();
      const kids = Array.from(d.querySelectorAll('summary, p, label, textarea, canvas, button, a'));
      const out = kids.filter(k => { const b = k.getBoundingClientRect(); return b.width && (b.left < db.left - 1 || b.right > db.right + 1 || b.bottom > db.bottom + 1); }).map(k => k.tagName);
      const texts = Array.from(d.querySelectorAll('summary, p, label, a, button')).filter(e => e.getClientRects().length);
      let overlap = 0;
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
        if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
      }
      return { out, overlap, belowStage: db.top >= stage.bottom - 1, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, right: db.right, vw: window.innerWidth };
    });
    eq(r.out, [], `${w}x${h}${dark ? ' dark' : ''}: everything in the panel lies inside it`);
    eq(r.overlap, 0, `${w}x${h}${dark ? ' dark' : ''}: no two lines of text overlap`);
    ok(r.belowStage, `${w}x${h}${dark ? ' dark' : ''}: the panel sits under the stage, not over it`);
    ok(r.sw <= r.cw && r.right <= r.vw, `${w}x${h}${dark ? ' dark' : ''}: no sideways scroll`);
    if (!dark) await shot(pg, `136-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the panel open (${r360.sw} / ${r360.cw})`);
  if (!dark) await shot(pg, '136-remote-open-360x740.png');
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (136): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
