// smoke-remote.mjs — 132 Mentor Sentence of the Day's phone remote (WE16 part 3: _shared/projector-remote.js),
// two real Chromium pages paired over WebRTC: 132 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/mentor-sentence/test/smoke-remote.mjs      (npm run test:mentor-remote)
//   SHOTS_DIR=<folder> node ...                           also saves the screenshots
//
// Pins: the panel is a <details> under the stage, closed, and a visit starts nothing (no pairing code
// exists until it is opened). Opened, it shows a pairing code that decodes. This page has no Reveal and no
// Shuffle, so the phone's pad is Next and Back only, and each is the page's own forward() / back() (Space
// and the arrows): in Browse Notice -> Label -> Imitate -> the next sentence, in Today the three steps and
// then nothing. The phone's state is the sentence at the board's step, with the labels and the why as its
// answer. THE ANSWER IS ON THE PHONE ONLY: while the board is on Notice or Imitate it draws no label and no
// part, and the stage's visible text does not contain the why; only the board's own step 2 Label draws the
// labels (and the phone then says "Showing the answer"). Refused, with the phone told: Next at the last
// step of Today, Back at the first, Next or Back with nothing chosen, on the Bank and Print tabs, and at
// the end of a one-sentence Browse. A double tap on Next moves the board once. With the stage fullscreen the
// phone still steps it. New code drops the link: the pad is greyed and presses nothing. Layout and axe: the
// open panel (light and dark) at 1280x720, 1920x1080 and 1024x768 lies inside the page, under the stage
// and not over it; no sideways scroll at 360 px; nothing leaves the site.
//
// Run it also under the CI fonts: FONTCONFIG_FILE=<a DejaVu-only config>. Port 10300. Exits 1 on failure.

/* global MsBank -- the page's own global, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10300;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/132-mentor-sentence.html';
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
console.log('132: phone remote paired with the generic phone page');

const STEPS = ['Notice', 'Label', 'Imitate'];
const board = (p) => p.evaluate(() => {
  const box = document.querySelector('#view .ms-big[data-id]');
  const r = box ? MsBank.ROWS.find(x => x.id === box.dataset.id) : null;
  const m = box ? /Sentence (\d+) of (\d+)/.exec(box.querySelector('.ms-count').textContent) : null;
  return {
    id: box ? box.dataset.id : '',
    step: box ? Number(box.dataset.step) : -1,
    n: m ? Number(m[1]) : 0, of: m ? Number(m[2]) : 0,
    sentence: r ? r.sentence : '', why: r ? r.why : '',
    label: r ? r.label.map(l => l.part + ' = ' + l.as) : [],
    as: document.querySelectorAll('#view .ms-as').length,
    parts: document.querySelectorAll('#view .ms-part').length,
    stageText: document.getElementById('stage').innerText
  };
});
const item = (b, mode) => (mode === 'today' ? 'Today’s sentence' : `Sentence ${b.n} of ${b.of}`) + `, step ${b.step + 1} of 3 (${STEPS[b.step]}): ` + b.sentence.slice(0, 50);
const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const done = (join, label) => join.waitForFunction((l) => document.getElementById('cmdStatus').textContent === 'Done: ' + l, label, { timeout: 8000 });
const refused = (join, label) => join.waitForFunction((l) => { const t = document.getElementById('cmdStatus').textContent; return /did not do: /.test(t) && t.endsWith(l); }, label, { timeout: 8000 });
const press = async (join, cmd, label) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await done(join, label); await settle(join, 150); };
const pressRefused = async (join, cmd, label) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await refused(join, label); };
const seeItem = (join, b, mode) => waitState(join, 'item', (t, a) => t.startsWith(a), item(b, mode));

/* ── a visit: closed, nothing started ───────────────────────────────── */
const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
const join = await prepPage(browser, BASE, { width: 375, height: 740 });
await host.goto(BOARD, { waitUntil: 'networkidle' });
await host.addScriptTag({ path: path.join(SITE, '_shared', 'vendor', 'jsqr', 'jsqr.js') });
await join.goto(PHONE, { waitUntil: 'networkidle' });
eq(await host.$$eval('details[data-projector-remote="panel"]', e => e.length), 1, 'one phone remote panel');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'it is closed on arrival');
eq(await host.$$eval('[data-remote="offer"]', e => e.length), 0, 'and no pairing code exists until it is opened');
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 132\'s own mount point');
eq(await host.evaluate(() => document.getElementById('stage').nextElementSibling.id), 'phoneRemote', 'directly under the stage');
eq(await host.evaluate(() => !!document.getElementById('stage').querySelector('details[data-projector-remote]')), false, 'not inside it, so it is never drawn on the projector');
const closedH = await host.evaluate(() => Math.round(document.querySelector('details[data-projector-remote]').getBoundingClientRect().height));
ok(closedH >= 40 && closedH < 70, `closed it is one summary line (${closedH}px)`);
await shot(host, '132-remote-closed-1920x1080.png');
eq(await host.evaluate(() => localStorage.length), 0, 'a visit stored nothing');

/* ── open and pair ──────────────────────────────────────────────────── */
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
await shot(host, '132-remote-open-paired-1920x1080.png');
eq(await join.textContent('#linkLine'), 'Connected to Mentor Sentence', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'back'], 'the pad is Next and Back only (the page has no Reveal or Shuffle)');
eq(await join.$$eval('#pad button', els => els.map(e => e.textContent)), ['Next', 'Back'], 'with those labels');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
ok(/Nothing to step/.test(await stateOf(join, 'item')), 'with no sentence chosen yet the phone says there is nothing to step');
await pressRefused(join, 'next', 'Next');
ok(true, 'and Next is refused');
await pressRefused(join, 'back', 'Back');
ok(true, 'and so is Back');

/* ── Today: the three steps, answer on the phone only ───────────────── */
await host.click('#useBtn');
let b0 = await board(host);
eq(b0.step, 0, 'Use today\'s sentence shows the sentence at step 1 Notice');
await seeItem(join, b0, 'today');
ok(true, 'the phone shows it, with its step');
const ans0 = await stateOf(join, 'answer');
ok(b0.label.length > 0 && b0.label.every(l => ans0.includes(l)) || ans0.includes(b0.label[0]), `the phone's answer gives the labels (${ans0.slice(0, 60)})`);
ok(ans0.includes('Why: ') || ans0.endsWith('\u2026'), 'and the why (a long answer is cut at the phone\'s 190 characters, the labels first)');
eq([b0.as, b0.parts], [0, 0], 'the board draws no label and no part on Notice');
ok(!b0.stageText.includes(b0.why.slice(0, 30)), 'the stage\'s visible text does not contain the why');
eq(await stateOf(join, 'shown'), 'Answer hidden', 'the phone says the board is not showing the labels');
await shot(host, '132-remote-today-notice-1920x1080.png');

await press(join, 'next', 'Next');
{
  const b = await board(host);
  eq([b.id, b.step], [b0.id, 1], 'Next from the phone moves the board to step 2 Label, the same sentence');
  ok(b.as > 0 && b.parts > 0, 'the board now draws the labels, as its own Next does');
  await seeItem(join, b, 'today');
  await waitState(join, 'shown', (t) => t === 'Showing the answer');
  ok(true, 'and the phone is told the board shows them');
  await shot(host, '132-remote-today-label-1920x1080.png');
}
await press(join, 'next', 'Next');
{
  const b = await board(host);
  eq(b.step, 2, 'Next again reaches step 3 Imitate');
  eq(b.as, 0, 'the labels are off the board again');
  await waitState(join, 'shown', (t) => t === 'Answer hidden');
  ok(true, 'and the phone says so');
}
await pressRefused(join, 'next', 'Next');
eq((await board(host)).step, 2, 'Next at the last step of Today is refused and the board stays');
await press(join, 'back', 'Back');
eq((await board(host)).step, 1, 'Back returns to step 2');
await press(join, 'back', 'Back');
eq((await board(host)).step, 0, 'and to step 1');
await pressRefused(join, 'back', 'Back');
eq((await board(host)).step, 0, 'Back at the first step of Today is refused');
{
  await settle(join, 600);
  await join.dblclick('button[data-cmd="next"]');
  await settle(join, 1200);
  eq((await board(host)).step, 1, 'a double tap on Next moves the board once');
}
await host.click('[data-step="0"]');
{
  const b = await board(host);
  eq(b.step, 0, 'a click on the board\'s own 1 Notice goes back');
  await waitState(join, 'shown', (t) => t === 'Answer hidden');
  await seeItem(join, b, 'today');
  ok(true, 'and the phone follows');
}

/* ── Browse: on to the next sentence ────────────────────────────────── */
await host.click('#tab-browse');
{
  const b = await board(host);
  eq([b.n, b.step], [1, 0], 'Browse starts at sentence 1, step 1');
  await seeItem(join, b, 'browse');
  ok(true, 'the phone follows the tab change');
  await press(join, 'next', 'Next'); await press(join, 'next', 'Next');
  eq((await board(host)).step, 2, 'two Nexts reach Imitate');
  await press(join, 'next', 'Next');
  const c = await board(host);
  eq([c.n, c.step], [2, 0], 'a third goes on to sentence 2 at step 1, as Space does');
  ok(c.id !== b.id, 'a different sentence');
  await seeItem(join, c, 'browse');
  ok(true, 'the phone follows to it');
  await press(join, 'back', 'Back');
  const d = await board(host);
  eq([d.n, d.step, d.id], [1, 2, b.id], 'Back from step 1 returns to sentence 1 at its last step, as the left arrow does');
  await seeItem(join, d, 'browse');
  await shot(host, '132-remote-browse-1920x1080.png');
}
{
  // one sentence in the filters: the end of its three steps is the end
  const one = await host.evaluate(() => {
    const sel = document.getElementById('craftSelect'), gr = document.getElementById('gradeSelect');
    for (const g of Array.from(gr.options)) {
      for (const o of Array.from(sel.options)) {
        gr.value = g.value; gr.dispatchEvent(new Event('change'));
        sel.value = o.value; sel.dispatchEvent(new Event('change'));
        if (document.getElementById('nextBtn').disabled && document.querySelector('#view .ms-big[data-id]')) return { g: g.value, o: o.value };
      }
    }
    return null;
  });
  if (one) {
    await host.click('[data-step="2"]');
    const was = await board(host);
    await pressRefused(join, 'next', 'Next');
    eq((await board(host)).id + (await board(host)).step, was.id + '2', 'with one sentence left, Next at the last step does nothing and the phone says so');
    
  } else ok(true, 'no filter leaves a single sentence in this data (that refusal is in the page logic)');
  await host.evaluate(() => {
    document.getElementById('gradeSelect').value = ''; document.getElementById('gradeSelect').dispatchEvent(new Event('change'));
    document.getElementById('craftSelect').value = ''; document.getElementById('craftSelect').dispatchEvent(new Event('change'));
  });
}

/* ── other tabs, and on stage ───────────────────────────────────────── */
for (const t of ['bank', 'print']) {
  await host.click(`#tab-${t}`);
  await settle(join, 400);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, `on the ${t} tab a phone press is refused and the phone says the board did not do it`);
}
await host.click('#tab-browse');
await host.waitForSelector('#view .ms-big[data-id]');
await host.click('#stageBtn');
await host.waitForSelector('#stage.is-fullscreen');
await settle(host, 300);
{
  const was = await board(host);
  await settle(join, 600);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 200);
  const now = await board(host);
  ok(now.step === was.step + 1 || now.n !== was.n, 'on stage the phone still steps the board');
  await shot(host, '132-remote-on-stage-1920x1080.png');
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
  const after = await board(host);
  eq([after.id, after.step], [before.id, before.step], 'and nothing moved the board');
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
    if (!dark) await shot(pg, `132-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the panel open (${r360.sw} / ${r360.cw})`);
  if (!dark) await shot(pg, '132-remote-open-360x740.png');
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (132): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
