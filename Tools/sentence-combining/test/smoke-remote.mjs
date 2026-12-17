// smoke-remote.mjs — 131 Sentence Combining & Types' phone remote (WE16 part 2: _shared/projector-remote.js),
// two real Chromium pages paired over WebRTC: 131 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/sentence-combining/test/smoke-remote.mjs      (npm run test:combining-remote)
//   SHOTS_DIR=<folder> node ...                              also saves the screenshots
//
// Pins: the panel is a <details> under the stage on the two stage tabs, closed, and a visit starts
// nothing (no pairing code exists until it is opened); it is not in the Worksheet or Bank tab. Opened,
// it shows a pairing code that decodes. Paired, the phone's pad is Next / Back / Reveal / Shuffle (Hint
// stays on the board: the adapter has no hint command) and its state is the set (or sentence) and its
// answer. Next and Back from the phone move the stage exactly as its own buttons do; a double tap on Next
// moves it once; Reveal shows the models and the rule (or the type and its clauses) on the board (it is a
// toggle) and the phone is told; Shuffle is acked and the phone follows. THE ANSWER IS ON THE PHONE
// ONLY: before Reveal the stage's visible text does not contain the first model sentence (Combine these)
// or the type and definition (Name the type) while the phone's state does. Both stage tabs are driven. A
// press on the Worksheet tab does nothing and says so; with the stage fullscreen the phone still steps
// it. New code drops the link: the pad is greyed and presses nothing. Layout and axe: the open panel
// (light and dark) at 1280x720, 1920x1080 and 1024x768 lies inside the page, under the stage and not
// over it; no sideways scroll at 360 px; nothing leaves the site.
//
// Run it also under the CI fonts: FONTCONFIG_FILE=<a DejaVu-only config>. Port 10291. Exits 1 on failure.

/* global ScData -- the page's own global, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, pairTwo, readQr, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10291;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/131-sentence-combining.html';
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
console.log('131: phone remote paired with the generic phone page');

const board = (p) => p.evaluate(() => {
  const box = document.querySelector('#view .sc-big[data-id]');
  if (!box) return { id: '' };
  const m = /(?:Set|Sentence) (\d+) of (\d+)/.exec(box.querySelector('.sc-count').textContent) || [];
  const combine = box.classList.contains('sc-combine');
  const r = (combine ? ScData.COMBINE : ScData.TYPES).find(x => x.id === box.dataset.id);
  const t = ScData.target(combine ? r.target : r.type);
  return {
    id: box.dataset.id, combine, n: Number(m[1]), of: Number(m[2]),
    lead: combine ? r.parts.join(' / ') : r.sentence,
    model: combine ? r.models[0] : '', tname: t.name, def: t.definition, rule: t.rule,
    revealed: !!box.querySelector('.sc-answer'),
    chips: document.querySelectorAll('#view .is-answer').length,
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
eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').parentNode.id), 'phoneRemote', 'it sits in 131\'s own mount point');
eq(await host.evaluate(() => document.getElementById('phoneRemote').parentNode.id), 'panel-stage', 'inside the stage panel, so the Worksheet and Bank tabs do not have it');
eq(await host.evaluate(() => !!document.getElementById('stage').querySelector('details[data-projector-remote]')), false, 'and not inside the stage itself, so it is never drawn on the projector');
const closedH = await host.evaluate(() => Math.round(document.querySelector('details[data-projector-remote]').getBoundingClientRect().height));
ok(closedH >= 40 && closedH < 70, `closed it is one summary line (${closedH}px)`);
await shot(host, '131-remote-closed-1920x1080.png');

/* ── open and pair ──────────────────────────────────────────────────── */
const first = await board(host);
eq(first.combine, true, 'the page opens on Combine these');
eq(first.revealed, false, 'the answer starts hidden on the board');
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
await shot(host, '131-remote-open-paired-1920x1080.png');
eq(await join.textContent('#linkLine'), 'Connected to Sentence Combining', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['next', 'back', 'reveal', 'shuffle'], 'the pad is Next, Back, Reveal, Shuffle (no Hint: the adapter has none)');
eq(await join.$$eval('#pad button', els => els.map(e => e.textContent)), ['Next', 'Back', 'Reveal', 'Shuffle'], 'with those labels');
ok(await join.$$eval('#pad button', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');

/* ── Combine these: the answer is on the phone only ──────────────────── */
ok((await stateOf(join, 'item')).startsWith(`Set ${first.n} of ${first.of}: combine into a ${first.tname.toLowerCase()} sentence: ${first.lead.slice(0, 40)}`), 'the phone shows the set and its place');
const ans0 = await stateOf(join, 'answer');
ok(ans0.startsWith(first.model.slice(0, 40)), `the phone's answer starts with the model sentence (${ans0.slice(0, 40)})`);
ok(first.visible.indexOf(first.model) === -1, 'the board\'s visible text does not contain the model sentence');
ok(first.visible.indexOf('Rule:') === -1, 'nor the rule');
eq(await stateOf(join, 'shown'), 'Answer hidden', 'the phone says the board is not showing it');

/* ── Next, Back, double tap ─────────────────────────────────────────── */
await join.click('button[data-cmd="next"]');
await done(join, 'Next');
const second = await board(host);
ok(second.id !== first.id && second.n === first.n + 1, 'Next from the phone moves the stage one set');
await waitState(join, 'item', (t, a) => t.startsWith(a), `Set ${second.n} of ${second.of}: `);
ok(true, 'the phone follows to the new set');
await join.click('button[data-cmd="back"]');
await done(join, 'Back');
eq((await board(host)).id, first.id, 'Back from the phone returns to the first');
await waitState(join, 'item', (t, a) => t.startsWith(a), `Set ${first.n} of ${first.of}: `);
{
  const before = await board(host);
  await join.dblclick('button[data-cmd="next"]');
  await settle(join, 1200);
  eq((await board(host)).n, (before.n % before.of) + 1, 'a double tap on Next moves the stage once (the second press is refused as stale or waits)');
}

/* ── Reveal ─────────────────────────────────────────────────────────── */
{
  const cur = await board(host);
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Set ${cur.n} of ${cur.of}: `);
  await join.click('button[data-cmd="reveal"]');
  await done(join, 'Reveal');
  const b = await board(host);
  eq(b.revealed, true, 'Reveal from the phone shows the answer on the stage');
  ok(b.visible.includes(b.model) && b.visible.includes(b.rule), 'the model sentence and the rule are on the board now');
  await shot(host, '131-remote-revealed-combine-1920x1080.png');
  await waitState(join, 'shown', (t) => t === 'Showing the answer');
  ok(true, 'and the phone is told the board is showing it');
  await join.click('button[data-cmd="reveal"]');
  await done(join, 'Reveal');
  await waitState(join, 'shown', (t) => t === 'Answer hidden');
  eq((await board(host)).revealed, false, 'a second Reveal hides it again, as the board\'s own button does');
}

/* ── Shuffle ────────────────────────────────────────────────────────── */
await join.click('button[data-cmd="shuffle"]');
await done(join, 'Shuffle');
{
  const b = await board(host);
  eq(b.n, 1, 'Shuffle is acked and the stage starts at set 1 of the new order');
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Set 1 of ${b.of}: `);
  ok(true, 'the phone follows the board after it');
}

/* ── Hint on the board is not an answer, and the board's own change reaches the phone ── */
{
  await host.click('#hintBtn');
  const b = await board(host);
  eq(b.revealed, false, 'the board\'s own Hint does not show the answer');
  ok(!(await stateOf(join, 'item')).includes('Hint'), 'and the phone\'s item carries no hint text');
  await host.click('#nextBtn');
  const c = await board(host);
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Set ${c.n} of ${c.of}: `);
  ok(true, 'a click at the board moves the phone\'s set too');
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, 'and the phone can press from there (the step followed)');
}

/* ── Name the type ──────────────────────────────────────────────────── */
await host.click('#tab-types');
await settle(host, 200);
{
  const t0 = await board(host);
  eq(t0.combine, false, 'the Name the type tab shows a sentence');
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${t0.n} of ${t0.of}: ${t0.lead}`.slice(0, 60));
  ok(true, 'the phone follows the tab');
  const ans = await stateOf(join, 'answer');
  ok(ans.startsWith(t0.tname + '.'), `the phone's answer names the type (${ans.slice(0, 30)})`);
  eq(t0.chips, 0, 'no type is marked on the board');
  ok(!t0.visible.includes(t0.def), 'the definition is not on the board');
  await join.click('button[data-cmd="next"]');
  await done(join, 'Next');
  const t1 = await board(host);
  eq(t1.n, (t0.n % t0.of) + 1, 'Next steps the sentences too');
  await waitState(join, 'item', (t, a) => t.startsWith(a), `Sentence ${t1.n} of ${t1.of}: `);
  await join.click('button[data-cmd="reveal"]');
  await done(join, 'Reveal');
  const t2 = await board(host);
  eq(t2.revealed, true, 'Reveal shows the type on the board');
  eq(t2.chips, 1, 'with the right type marked');
  ok(t2.visible.includes(t2.def), 'and its definition');
  await shot(host, '131-remote-revealed-types-1920x1080.png');
  await join.click('button[data-cmd="back"]');
  await done(join, 'Back');
  eq((await board(host)).id, t0.id, 'Back returns to the first sentence');
}

/* ── another tab, and on stage ──────────────────────────────────────── */
await host.click('#tab-sheet');
{
  await settle(host, 300);
  eq(await host.isVisible('details[data-projector-remote]'), false, 'on the Worksheet tab the panel is not drawn');
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /did not do: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  ok(true, 'and a phone press is refused with the phone told');
}
await host.click('#tab-combine');
await host.click('#stageBtn');
await host.waitForSelector('#stage.is-fullscreen');
await settle(host, 300);
{
  const was = await board(host);
  await settle(join, 500);
  await join.click('button[data-cmd="next"]');
  await join.waitForFunction(() => /Done: Next/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  eq((await board(host)).n, (was.n % was.of) + 1, 'on stage the phone still steps the set');
  await shot(host, '131-remote-on-stage-1920x1080.png');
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
    if (!dark) await shot(pg, `131-remote-open-${w}x${h}.png`);
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  await settle(pg, 300);
  const r360 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(r360.sw <= r360.cw, `360 px${dark ? ' dark' : ''}: no sideways scroll with the panel open (${r360.sw} / ${r360.cw})`);
  if (!dark) await shot(pg, '131-remote-open-360x740.png');
  await pg.close();
}

ok(host.__errs.length === 0, 'no page errors on the board ' + JSON.stringify(host.__errs));
ok(join.__errs.length === 0, 'no page errors on the phone ' + JSON.stringify(join.__errs));
eq(host.__blocked, [], 'nothing on the board left the site');
eq(join.__blocked, [], 'nor on the phone');

await browser.close();
server.close();
console.log(`smoke-remote (131): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
