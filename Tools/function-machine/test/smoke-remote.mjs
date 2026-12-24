// smoke-remote.mjs — 099 Function Machine's phone remote (WM22, _shared/projector-remote.js with 099's own pad),
// two real Chromium pages paired over WebRTC: 099 as the board, Tools/remote/remote.html as the phone.
//
//   node Tools/function-machine/test/smoke-remote.mjs      (npm run test:function-remote)
//   SHOTS_DIR=<folder> node ...                            also saves the screenshots
//
// Pins: the card is a closed <details> under the Print card, OUTSIDE the stage; a visit makes no peer connection
// and no pairing code until it is opened; collapsed, every other box on the page is where it is without the card
// (1280x720 and 1024x768) and the card is not printed. The pad is Feed (a number), Reveal, Graph and New, the same
// four in every mode. Feed types the number in the Input box and presses Feed it (the page's feedTyped), so the
// page's own refusals (a repeat, a third decimal, out of range, a full table) come back to the phone in the
// page's words and the board does not change. Reveal presses the Reveal button: its label before the press is the
// phone's "Reveal will" line, in Guess the rule, Work backwards and all five steps of Two machines. THE ANSWER IS ON
// THE PHONE ONLY: the board's stage is identical before and after pairing, and shows the rule or the input only after
// its own Reveal. A double tap feeds once; a press after the board moved on is refused as stale; a press with a dialog
// open is refused. In fullscreen the phone still feeds and the pairing code is not on the stage. After a dropped link
// and a re-pair the phone's state is the board's. Axe; no sideways scroll at 360 px; nothing leaves the site.
//
// Port 11131. Exits 1 on failure. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf

/* global FuncMachine -- the page's core, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11131;
const BASE = `http://127.0.0.1:${PORT}`;
const BOARD = BASE + '/Tools/099-function-machine.html';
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
console.log('099: phone remote paired with the generic phone page');

const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
  const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
  return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
}, { key, src: pred.toString(), arg }, { timeout: 8000 });
const done = (join, l) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, l, { timeout: 8000 });
const LABEL = { feed: 'Feed the machine', reveal: 'Reveal (the next step)', graph: 'Show or hide the graph', new: 'New (rule, problem or machines)' };
const press = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await done(join, LABEL[cmd]); await settle(join, 150); };
const feed = async (join, n) => { await settle(join, 450); await join.fill('#pad input[type="number"]', String(n)); await join.click('button[data-cmd="feed"]'); };
/* where the teacher is at the board: the focused field, caret and selection */
const place = p => p.evaluate(() => { const e = document.activeElement; let r = [null, null]; try { r = [e.selectionStart, e.selectionEnd]; } catch (x) { /* a number field has none */ } return [e.id || e.tagName, ...r]; });
const putAt = (p, id, a, b) => p.evaluate(([id, a, b]) => { const e = document.getElementById(id); e.focus(); e.setSelectionRange(a, b); }, [id, a, b]);
const feedOk = async (join, n) => { await feed(join, n); await done(join, LABEL.feed); await settle(join, 150); };
const feedRefused = async (join, n) => { await settle(join, 450); await join.fill('#pad input[type="number"]', String(n)); await join.click('button[data-cmd="feed"]'); await join.waitForFunction(() => /did not do: /.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 }); };
const rowsOf = (p) => p.$$eval('#ioBody tr', trs => trs.map(tr => [...tr.cells].map(td => td.textContent)));
const use = async (page, level, mode, n) => {
  await page.selectOption('#levelSelect', String(level)); await settle(page, 30);
  await page.selectOption('#modeSelect', mode); await settle(page, 30);
  await page.fill('#seedInput', String(n)); await page.dispatchEvent('#seedInput', 'change'); await page.evaluate(() => document.getElementById('seedInput').blur()); await settle(page, 60);
};
const stage = (p) => p.evaluate(() => document.getElementById('stageArea').innerHTML);
const ruleText = (p, level, n) => p.evaluate(([l, s]) => FuncMachine.text(FuncMachine.ruleFor(l, s)), [level, n]);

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
await shot(host, '099-remote-closed-1920x1080.png');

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

/* ── pair (Guess the rule, level 2, rule number 7) ──────────────────── */
await use(host, 2, 'guess', 7);
const stageBefore = await stage(host);
const RULE = await ruleText(host, 2, 7);
const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
eq(await join.textContent('#linkLine'), 'Connected to Function Machine', 'the phone says it is connected to this tool');
eq(await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd'))), ['feed', 'reveal', 'graph', 'new'], 'the pad is Feed, Reveal, Graph, New');
ok(await join.$$eval('#pad button, #pad input', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), ['Machine', 'Table', 'Answer (this phone only)', 'On the board', 'Reveal will', 'Graph will', 'Board says'], 'the phone lists what it shows');
eq(await stateOf(join, 'mode'), 'Guess the rule, level 2, rule number 7', 'the machine is named');
eq(await stateOf(join, 'answer'), 'The rule is ' + RULE + '.', 'the phone has the rule (this phone only)');
eq(await stateOf(join, 'shown'), 'The rule is hidden', 'and says the board does not show it');
eq(await stateOf(join, 'reveal'), 'Reveal the rule', 'the Reveal press will say "Reveal the rule"');
eq(await stage(host), stageBefore, 'THE BOARD\'S STAGE IS UNCHANGED BY PAIRING: the rule is not on it');
ok(!(await host.evaluate(() => document.getElementById('stageArea').innerText)).includes(RULE), 'the rule text is nowhere in the stage\'s visible text');
await shot(host, '099-remote-open-paired-1920x1080.png');

/* ── Feed: the page's own feedTyped ─────────────────────────────────── */
const Y = (p, x) => p.evaluate(([l, s, v]) => FuncMachine.format(FuncMachine.evaluate(FuncMachine.ruleFor(l, s), v)), [2, 7, x]);
await host.fill('#xInput', '41'); await putAt(host, 'xInput', 1, 1);
await feedOk(join, 3);
eq(await place(host), ['xInput', 1, 1], 'a feed from the phone leaves the caret in the Input box where it was');
eq(await rowsOf(host), [['3', await Y(host, 3)]], 'Feed 3 from the phone puts 3 and its output in the board\'s table');
eq(await host.inputValue('#xInput'), '41', 'what the teacher had typed in the Input box is left as it was');
await waitState(join, 'table', t => /^1 row; last: 3 to /.test(t));
ok(true, 'the phone shows one row');
{
  const t = await rowsOf(host);
  await feedRefused(join, 3);
  eq(await rowsOf(host), t, 'feeding 3 again is refused and the table is as it was');
  await waitState(join, 'says', t => /already in the table/.test(t));
  ok(true, 'the phone is told: already in the table');
  await feedRefused(join, 2.555);
  await waitState(join, 'says', t => /two decimal/.test(t));
  ok(true, 'a third decimal is refused with the page\'s words');
  await feedRefused(join, 500);
  await waitState(join, 'says', t => /99/.test(t));
  eq(await rowsOf(host), t, 'a number out of range is refused, the table as it was');
  eq(await host.inputValue('#xInput'), '41', 'and the Input box is as it was');
  // an empty amount never leaves the phone
  await settle(join, 450);
  await join.fill('#pad input[type="number"]', '');
  await join.click('button[data-cmd="feed"]');
  await settle(join, 400);
  ok(/Enter a number/.test(await join.textContent('#cmdStatus')), 'an empty amount is refused on the phone itself');
  eq(await rowsOf(host), t, 'and nothing reaches the board');
}
await feedOk(join, 2.5);
eq((await rowsOf(host)).length, 2, 'a decimal is fed');
{
  await settle(join, 600);
  await join.fill('#pad input[type="number"]', '-4');
  await join.dblclick('button[data-cmd="feed"]');
  await settle(join, 1200);
  eq((await rowsOf(host)).length, 3, 'a double tap on Feed feeds once');
}

/* ── Reveal, Graph, New ─────────────────────────────────────────────── */
await press(join, 'reveal');
eq(await host.textContent('#revealBtn'), 'Hide the rule', 'Reveal from the phone presses the board\'s Reveal button');
eq(await host.evaluate(() => document.getElementById('machineRule').textContent), RULE, 'the board now shows the rule');
await waitState(join, 'shown', t => t === 'The rule is shown');
await waitState(join, 'reveal', t => t === 'Hide the rule');
ok(true, 'and the phone follows, its Reveal line now says "Hide the rule"');
await press(join, 'reveal');
eq(await host.evaluate(() => document.getElementById('machineRule').textContent), '', 'a second press hides it again');
await press(join, 'graph');
eq(await host.evaluate(() => !document.getElementById('graphWrap').hidden), true, 'Graph shows the graph');
await waitState(join, 'graph', t => t === 'Hide the graph');
await press(join, 'graph');
eq(await host.evaluate(() => document.getElementById('graphWrap').hidden), true, 'and hides it');
{
  const seedBefore = await host.inputValue('#seedInput');
  join.once('dialog', d => d.dismiss());
  await settle(join, 450);
  await join.click('button[data-cmd="new"]');
  await settle(join, 500);
  eq(await host.inputValue('#seedInput'), seedBefore, 'a cancelled New changes nothing');
  join.once('dialog', d => d.accept());
  await join.click('button[data-cmd="new"]');
  await done(join, LABEL.new);
  ok((await host.inputValue('#seedInput')) !== seedBefore, 'New makes a new rule number');
  eq((await rowsOf(host)).length, 0, 'and clears the table');
  await waitState(join, 'table', t => t === 'Empty');
  ok(true, 'the phone shows an empty table');
}

/* ── Work backwards ─────────────────────────────────────────────────── */
await use(host, 2, 'back', 11);
{
  const x = await host.evaluate(() => FuncMachine.backProblem(2, 11).x);
  const xs = await host.evaluate((v) => FuncMachine.format(v), x);
  await waitState(join, 'mode', t => /^Work backwards, level 2, rule number 11$/.test(t));
  eq(await stateOf(join, 'answer'), `The input was ${xs}.`, 'Work backwards: the phone has the input');
  const text = await host.evaluate(() => document.getElementById('stageArea').innerText);
  ok(!new RegExp('IN\\s*' + xs.replace('−', '[-−]') + '(\\D|$)').test(text.replace(/\n/g, ' ')) , 'and the board\'s stage does not show it');
  eq(await stateOf(join, 'reveal'), 'Reveal the input', 'the Reveal press will say "Reveal the input"');
  await press(join, 'reveal');
  ok((await host.textContent('#inTag')).includes(xs), 'Reveal shows the input on the board');
  await waitState(join, 'shown', t => t === 'The input is shown');
  await shot(host, '099-remote-back-revealed-1920x1080.png');
  await feedOk(join, 5);
  eq((await rowsOf(host)).length, 1, 'Feed works in Work backwards');
}

/* ── Two machines: up to five steps on one Reveal ───────────────────── */
await use(host, 1, 'two', 21);
{
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const label = await host.textContent('#revealBtn');
    await waitState(join, 'reveal', (t, a) => t === a, label);
    steps.push(label);
    await press(join, 'reveal');
    eq(await host.evaluate(() => document.getElementById('revealBtn').textContent) !== label, true, `step ${i + 1}: the press moved the board on from "${label}"`);
    if (/^Hide/.test(label)) break;
  }
  ok(steps.length >= 4 && /^Reveal machine 1/.test(steps[0]) && /^Hide the rules/.test(steps[steps.length - 1]), `the phone's Reveal label followed every step: ${steps.join(' / ')}`);
  await use(host, 1, 'two', 21);
  await waitState(join, 'mode', t => /^Two machines/.test(t));
  const ans = await stateOf(join, 'answer');
  ok(/^Machine 1: .* Machine 2: .* Together: /.test(ans), `Two machines: the phone has both rules and the pair (${ans})`);
  const text = await host.evaluate(() => document.getElementById('stageArea').innerText);
  const m1 = ans.replace(/^Machine 1: /, '').split('. Machine 2: ')[0];
  ok(!text.includes(m1), 'and the board shows neither before its own Reveal');
}

/* ── stale, a dialog, a full table ──────────────────────────────────── */
await use(host, 5, 'guess', 31);
await waitState(join, 'mode', t => /level 5/.test(t));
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
  await host.evaluate(() => { window.__hold = true; document.getElementById('xInput').value = '1'; document.getElementById('feedBtn').click(); });
  eq((await rowsOf(host)).length, 1, 'the teacher fed one at the board; the phone has not heard');
  await join.fill('#pad input[type="number"]', '2');
  await join.click('button[data-cmd="feed"]');
  await join.waitForFunction(() => /Not done: Feed/.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
  await settle(host, 300);
  eq((await rowsOf(host)).length, 1, 'a press made before the phone heard of that is refused as stale: the table is as it was');
  await host.evaluate(() => window.__release());
  await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
  await waitState(join, 'table', t => /^1 row/.test(t));
  ok(true, 'the board\'s step arriving gives the pad back');
}
await host.evaluate(() => { const d = document.createElement('dialog'); d.id = 'zz'; d.textContent = 'x'; document.body.appendChild(d); d.showModal(); });
{
  const n = (await rowsOf(host)).length;
  await feedRefused(join, 2);
  eq((await rowsOf(host)).length, n, 'with a dialog open a Feed is refused');
  await waitState(join, 'says', t => /dialog/.test(t));
  ok(true, 'and the phone says why');
  await host.evaluate(() => document.getElementById('zz').remove());
}
for (const n of [2, 3, 4, 5, 6, 0]) await feedOk(join, n);
eq((await rowsOf(host)).length, 7, 'level 5 takes seven rows');
eq(await host.evaluate(() => document.getElementById('feedBtn').disabled), true, 'the Feed button is then disabled');
await feedRefused(join, 6);
await waitState(join, 'says', t => /full|seven/.test(t));
eq((await rowsOf(host)).length, 7, 'a press on the disabled button is refused, the table as it was, and the phone says the table is full');

/* ── fullscreen ─────────────────────────────────────────────────────── */
await use(host, 2, 'guess', 7);
await host.click('#fullscreenBtn');
await host.waitForSelector('#stageArea.is-fullscreen');
await settle(host, 400);
{
  await feedOk(join, 8);
  eq((await rowsOf(host)).length, 1, 'in fullscreen the phone still feeds the machine');
  const covered = await host.evaluate(() => {
    const c = document.querySelector('[data-remote="offer"]');
    if (!c) return 'no canvas';
    const r = c.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return 'off';
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e && document.getElementById('stageArea').contains(e) ? 'covered' : 'visible';
  });
  ok(covered === 'covered' || covered === 'off', `the pairing code is not on the projected stage (${covered})`);
  await shot(host, '099-remote-fullscreen-1920x1080.png');
}
await host.click('#exitFullscreenBtn');
await host.waitForSelector('#stageArea:not(.is-fullscreen)');

/* ── a dropped link, and a re-pair ──────────────────────────────────── */
{
  const rows0 = await rowsOf(host);
  await host.click('[data-remote="new-code"]');
  await host.waitForFunction((o) => { const t = document.querySelector('[data-remote="offer-text"]'); return t && t.value && t.value !== o; }, offer, { timeout: 10000 });
  await join.waitForSelector('#linkLine:not([data-status="connected"])', { timeout: 8000 });
  ok(await join.$$eval('#pad button, #pad input', els => els.every(e => e.disabled)), 'after New code the phone\'s pad is greyed out');
  await settle(join, 1000);
  eq(await rowsOf(host), rows0, 'and nothing reaches the board');
  await host.evaluate(() => { document.getElementById('xInput').value = '9'; document.getElementById('feedBtn').click(); });
  await pairTwo(browser, { pages: { host, join }, hostOpen: async () => {} });
  await waitState(join, 'table', t => /^2 rows; last: 9 to /.test(t));
  ok(true, 'after pairing again the phone shows the board\'s table');
  await feedOk(join, 1);
  eq((await rowsOf(host)).length, 3, 'and its press works');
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
    if (!dark) await shot(pg, `099-remote-open-${w}x${h}.png`);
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
console.log(`smoke-remote (099): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
