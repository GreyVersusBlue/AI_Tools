// smoke-remote.mjs — 133 Figurative Language Lab's phone remote (WE16 part 3: _shared/projector-remote.js),
// two real Chromium pages paired over WebRTC: 133 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/figurative-language-lab/test/smoke-remote.mjs      (npm run test:figurative-remote)
//   SHOTS_DIR=<folder> node ...                                   also saves the screenshots
//
// Pins: the panel is a <details> under the stage, closed, and a visit starts nothing (no pairing code
// exists until it is opened). Opened, it shows a pairing code that decodes. Paired, the phone's pad is
// Next / Back / Reveal / Shuffle and its state is the sentence and its device with the definition, how to
// spot it and the why. Next and Back from the phone move the stage exactly as its own buttons do; a double
// tap on Next moves it once; Reveal marks the device and shows the definition on the board (it is a toggle)
// and the phone is told; Shuffle is acked and the phone follows. THE ANSWER IS ON THE PHONE ONLY: before
// Reveal the stage's visible text does not contain the device's definition or its "how to spot it" while the
// phone's state does, and no choice is marked. A press while the stage is on Sort does nothing and says so;
// with the stage fullscreen the phone still steps it. New code drops the link: the pad is greyed and
// presses nothing. Layout and axe: the open panel (light and dark) at 1280x720, 1920x1080 and 1024x768
// lies inside the page, under the stage and not over it; no sideways scroll at 360 px; nothing leaves the site.
//
// Run it also under the CI fonts: FONTCONFIG_FILE=<a DejaVu-only config>. Port 10301. Exits 1 on failure.

/* global FllBank -- the page's own global, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10301;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/133-figurative-language-lab.html';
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
console.log('133: phone remote paired with the generic phone page');

const board = (p) => p.evaluate(() => {
  const box = document.querySelector('#view .fll-card');
  const r = box ? FllBank.rows().find(x => x.id === box.dataset.id) : null;
  const m = box ? /Sentence (\d+) of (\d+)/.exec(box.querySelector('.fll-count').textContent) : null;
  const d = r ? FllBank.device(r.device) : null;
  return {
    id: box ? box.dataset.id : '',
    n: m ? Number(m[1]) : 0, of: m ? Number(m[2]) : 0,
    sentence: r ? r.sentence : '', why: r ? (r.why || '') : '',
    device: d ? d.name : '', defn: d ? d.definition : '', spot: d ? d.spot : '',
    revealed: !!document.querySelector('#view .fll-answer'),
    marked: document.querySelectorAll('#view .fll-choices li.is-answer').length,
    btn: document.getElementById('revealBtn').textContent,
    visible: document.getElementById('view').innerText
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
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 133\'s own mount point');
eq(await host.evaluate(() => document.getElementById('stage').nextElementSibling.id), 'phoneRemote', 'directly under the stage');
eq(await host.evaluate(() => !!document.getElementById('stage').querySelector('details[data-projector-remote]')), false, 'not inside it, so it is never drawn on the projector');
const closedH = await host.evaluate(() => Math.round(document.querySelector('details[data-projector-remote]').getBoundingClientRect().height));
ok(closedH >= 40 && closedH < 70, `closed it is one summary line (${closedH}px)`);
await shot(host, '133-remote-closed-1920x1080.png');

/* ── open and pair ──────────────────────────────────────────────────── */
const first = await board(host);
eq(first.revealed, false, 'the answer starts hidden on the board');
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
await shot(host, '133-remote-open-paired-1920x1080.png');
eq(await join.textContent('#linkLine'), 'Connected to Figurative Language', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'back', 'reveal', 'shuffle'], 'the pad is Next, Back, Reveal, Shuffle');
eq(await join.$$eval('#pad button', els => els.map(e => e.textContent)), ['Next', 'Back', 'Reveal', 'Shuffle'], 'with those labels');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');

/* ── the answer is on the phone only ─────────────────────────────────── */
ok((await stateOf(join, 'item')).startsWith(`Sentence ${first.n} of ${first.of}: ${first.sentence.slice(0, 60)}`), 'the phone shows the sentence and its place');
const ans0 = await stateOf(join, 'answer');
ok(ans0.startsWith(first.device + '.'), `the phone's answer names the device (${ans0.slice(0, 40)})`);
ok(ans0.includes(first.defn.slice(0, 40)), 'and gives the definition');
ok(ans0.includes(first.spot.slice(0, 30)), 'and how to spot it');
ok(!first.visible.includes(first.defn.slice(0, 40)) && !first.visible.includes(first.spot.slice(0, 30)), 'the board\'s visible text does not contain either');
eq(first.marked, 0, 'no choice is marked on the board');
eq(await stateOf(join, 'shown'), 'Answer hidden', 'the phone says the board is not showing it');

/* ── Next, Back, double tap ─────────────────────────────────────────── */
await join.click('button[data-cmd="next"]');
await done(join, 'Next');
const second = await board(host);
ok(second.id !== first.id && second.n === first.n + 1, 'Next from the phone moves the stage one sentence');
await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${second.n} of ${second.of}: ${second.sentence.slice(0, 60)}`);
ok(true, 'the phone follows to the new sentence');
await join.click('button[data-cmd="back"]');
await done(join, 'Back');
eq((await board(host)).id, first.id, 'Back from the phone returns to the first');
await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${first.n} of ${first.of}: ${first.sentence.slice(0, 60)}`);
{
  const before = await board(host);
  await join.dblclick('button[data-cmd="next"]');
  await settle(join, 1200);
  const after = await board(host);
  eq(after.n, (before.n % before.of) + 1, 'a double tap on Next moves the stage once (the second press is refused as stale or waits)');
}

/* ── Reveal ─────────────────────────────────────────────────────────── */
const cur = await board(host);
await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${cur.n} of ${cur.of}: ${cur.sentence.slice(0, 60)}`);
await join.click('button[data-cmd="reveal"]');
await done(join, 'Reveal');
{
  const b = await board(host);
  eq(b.revealed, true, 'Reveal from the phone shows the answer on the stage');
  ok(b.visible.includes(b.defn.slice(0, 40)) && b.visible.includes(b.spot.slice(0, 30)), 'the definition and how to spot it are on the board now');
  eq(b.btn, 'Hide', 'the board\'s button now reads Hide');
  eq(b.marked, 1, 'and the right choice is marked');
  await shot(host, '133-remote-revealed-1920x1080.png');
}
await waitState(join, 'shown', (t) => t === 'Showing the answer');
ok(true, 'and the phone is told the board is showing it');
await join.click('button[data-cmd="reveal"]');
await done(join, 'Reveal');
await waitState(join, 'shown', (t) => t === 'Answer hidden');
eq((await board(host)).revealed, false, 'a second Reveal hides it again, as the board\'s own button does');

/* ── Shuffle ────────────────────────────────────────────────────────── */
await join.click('button[data-cmd="shuffle"]');
await done(join, 'Shuffle');
{
  const b = await board(host);
  eq(b.n, 1, 'Shuffle is acked and the stage starts at sentence 1 of the new order');
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence 1 of ${b.of}: ${b.sentence.slice(0, 60)}`);
  ok(true, 'the phone follows the board after it');
}

/* ── the board's own change reaches the phone ───────────────────────── */
await host.click('#nextBtn');
{
  const b = await board(host);
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${b.n} of ${b.of}: ${b.sentence.slice(0, 60)}`);
  ok(true, 'a click at the board moves the phone\'s sentence too');
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, 'and the phone can press from there (the step followed)');
}
{
  // a filter that leaves one sentence: Next and Back have nothing to do, as the board's own buttons are disabled
  const one = await host.evaluate(() => {
    const sel = document.getElementById('deviceSelect');
    for (const g of Array.from(document.getElementById('gradeSelect').options)) {
      for (const o of Array.from(sel.options)) {
        document.getElementById('gradeSelect').value = g.value; document.getElementById('gradeSelect').dispatchEvent(new Event('change'));
        sel.value = o.value; sel.dispatchEvent(new Event('change'));
        if (document.getElementById('nextBtn').disabled && document.querySelector('#view .fll-card')) return { g: g.value, o: o.value };
      }
    }
    return null;
  });
  if (one) {
    const was = await board(host);
    await settle(join, 600);
    await join.click('button[data-cmd="next"]');
    await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
    eq((await board(host)).id, was.id, 'with one sentence left Next does nothing and the phone says so');
  } else ok(true, 'no filter leaves a single sentence in this data (Next is then the page own disabled button)');
  await host.evaluate(() => {
    document.getElementById('gradeSelect').value = ''; document.getElementById('gradeSelect').dispatchEvent(new Event('change'));
    document.getElementById('deviceSelect').value = ''; document.getElementById('deviceSelect').dispatchEvent(new Event('change'));
  });
}

/* ── another tab, and on stage ──────────────────────────────────────── */
await host.click('[data-tab="sort"]');
{
  const was = await host.evaluate(() => document.getElementById('sortView').innerText);
  await settle(join, 400);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  eq(await host.evaluate(() => document.getElementById('sortView').innerText), was, 'with the stage on Sort a phone press does nothing');
  ok(true, 'and the phone says the board did not do it');
  await join.click('button[data-cmd="shuffle"]');
  await join.waitForFunction(() => /did not do: Shuffle/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, 'Shuffle there is refused too');
}
await host.click('[data-tab="name"]');
await host.click('#stageBtn');
await host.waitForSelector('#stage.is-fullscreen');
await settle(host, 300);
{
  const was = await board(host);
  await settle(join, 500);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  eq((await board(host)).n, (was.n % was.of) + 1, 'on stage the phone still steps the sentence');
  await shot(host, '133-remote-on-stage-1920x1080.png');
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
  eq((await board(host)).id, before.id, 'and nothing moved the board');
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
    if (!dark) await shot(pg, `133-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the panel open (${r360.sw} / ${r360.cw})`);
  if (!dark) await shot(pg, '133-remote-open-360x740.png');
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (133): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
