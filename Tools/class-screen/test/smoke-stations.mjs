// smoke-stations.mjs — 087 Class Screen, the Stations widget (WG11).
//
//   node Tools/class-screen/test/smoke-stations.mjs
//
// Station names across the top, the group under each, a big clock. Added from
// the dock; three typed groups; Rotate now moves each group one station and
// four of them go all the way round; with the page clock pinned (Playwright's
// clock) a running rotation ends and the groups move on their own, with the
// chime, and several missed rotations catch up; a reload brings a running
// clock back paused with its time left and never rings on load, an expired
// one with a full rotation; "Use the groups on this screen" copies the labels
// of groups sent from 002 (?groups=) and nothing else; no member name reaches
// the widget or its saved data. Present mode hides the controls and keeps
// station and group text at 24 px or more at 1280x720. Text stays inside its
// box at 1280x720, 1920x1080 and 1024x768; the page does not scroll sideways at
// 360 px. Run under FONTCONFIG_FILE=<dejavu-only conf> too (CI renders with
// DejaVu Sans only).
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10340;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/087-class-screen.html';
const KEY = 'cls-screen:state';
const T0 = new Date(2026, 11, 14, 9, 0, 0);

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 900 });
page.__errs = [];
page.on('pageerror', (e) => page.__errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text()); });
await page.clock.install({ time: T0 });

console.log('Class Screen — stations');

await page.goto(URL_PAGE);
await page.evaluate(() => localStorage.clear());
await page.reload();
await settle(page);

const st = () => page.evaluate(() => __classScreen.state());
const cur = async () => { const s = await st(); return s.screens.find((x) => x.id === s.current); };
const stn = () => page.locator('#board .w[data-type="stations"]');
const dataOf = async () => (await cur()).widgets.find((w) => w.type === 'stations').data;
const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const columns = () => stn().locator('.stn-cell').evaluateAll((cells) => cells.map((c) => ({
  name: c.querySelector('.stn-name').textContent,
  groups: [...c.querySelectorAll('.stn-group')].map((g) => g.textContent),
  none: c.querySelectorAll('.stn-none').length
})));
const clockText = () => stn().locator('.stn-clock').textContent();
const roundText = () => stn().locator('.stn-round').textContent();
const openEdit = async () => { if (!(await stn().locator('.stn-edit').evaluate((d) => d.open))) await stn().locator('.stn-edit summary').click(); };
const chimes = () => page.evaluate(() => window.__oscCount || 0);
await page.evaluate(() => {
  window.__oscCount = 0;
  const proto = (window.AudioContext || window.webkitAudioContext).prototype;
  const orig = proto.createOscillator;
  proto.createOscillator = function () { window.__oscCount++; return orig.apply(this, arguments); };
});

// ── the dock adds one ────────────────────────────────────────────────
const dock = page.locator('#dock button[data-add="stations"]');
eq(await dock.count(), 1, 'the dock offers Stations');
eq(await dock.getAttribute('aria-label'), 'Add stations', 'named "Add stations"');
await dock.click();
await settle(page, 300);
eq(await stn().count(), 1, 'a stations widget is added');
eq(await stn().getAttribute('aria-label'), 'Stations', 'titled Stations');
const d0 = await dataOf();
eq(d0, { stations: ['Station 1', 'Station 2', 'Station 3', 'Station 4'], groups: [], source: 'typed', minutes: 5, seconds: 0, rotation: { count: 0, running: false, paused: false, endAt: null, remainingMs: null } }, 'a new one: four stations, no groups, 5:00');
eq((await columns()).map((c) => c.name), ['Station 1', 'Station 2', 'Station 3', 'Station 4'], 'four station names across the top');
eq(await clockText(), '5:00', 'the clock reads 5:00');
eq(await roundText(), 'Rotation 1', 'rotation 1');
eq(await stn().getByRole('button', { name: 'Start', exact: true }).count(), 1, 'a Start button');

// ── three typed groups, Rotate now ───────────────────────────────────
await openEdit();
await stn().getByLabel('Group labels, one per line').fill('Red\nBlue\n\nGreen');
eq((await dataOf()).groups, ['Red', 'Blue', 'Green'], 'typing three labels (a blank line dropped) saves three groups');
eq((await dataOf()).source, 'typed', 'from typing');
const at = async () => (await columns()).map((c) => c.groups.join('+') || '-');
eq(await at(), ['Red', 'Blue', 'Green', '-'], 'Red, Blue and Green stand at stations 1 to 3; station 4 is empty');
eq((await columns())[3].none, 1, 'an empty station shows a dash');
const rotate = stn().getByRole('button', { name: 'Rotate now', exact: true });
await rotate.click();
eq(await at(), ['-', 'Red', 'Blue', 'Green'], 'Rotate now moves each group one station on');
eq(await roundText(), 'Rotation 2', 'now rotation 2');
await rotate.click();
eq(await at(), ['Green', '-', 'Red', 'Blue'], 'and again, wrapping round');
await rotate.click(); await rotate.click();
eq(await at(), ['Red', 'Blue', 'Green', '-'], 'four rotations bring every group home');
eq((await dataOf()).rotation.count, 4, 'the count is saved');
await stn().getByRole('button', { name: 'Reset', exact: true }).click();
eq((await dataOf()).rotation.count, 0, 'Reset puts the count back to 0');
eq(await roundText(), 'Rotation 1', 'and the label to rotation 1');

// stations list and group label limits
await stn().getByLabel('Stations, one per line').fill('Reading\nWriting');
eq((await dataOf()).stations, ['Reading', 'Writing'], 'two stations are enough');
eq(await at(), ['Red+Green', 'Blue'], 'three groups on two stations: two share one');
await stn().getByLabel('Stations, one per line').fill('Only one');
eq((await dataOf()).stations, ['Reading', 'Writing'], 'a one-line list is refused and the stations are kept');
ok(/at least 2/.test(await stn().locator('.stn-edit .note').textContent()), 'with a message');
await stn().getByLabel('Stations, one per line').fill('Reading\nWriting\nMath\nArt');
eq((await dataOf()).stations.length, 4, 'back to four');

// ── Use the groups on this screen, with none there ───────────────────
await stn().getByRole('button', { name: 'Use the groups on this screen' }).click();
ok(/No groups on this screen/.test(await stn().locator('.stn-edit .note').textContent()), 'with no group display, it says so');
eq((await dataOf()).groups, ['Red', 'Blue', 'Green'], 'and changes nothing');

// ── timer: pinned clock ──────────────────────────────────────────────
await stn().getByLabel('Minutes per rotation').fill('1');
await stn().getByLabel('Minutes per rotation').dispatchEvent('change');
await stn().getByLabel('Seconds per rotation').fill('0');
await stn().getByLabel('Seconds per rotation').dispatchEvent('change');
eq([(await dataOf()).minutes, (await dataOf()).seconds], [1, 0], 'a one-minute rotation');
eq(await clockText(), '1:00', 'the clock reads 1:00');
const t0 = await chimes();
await stn().getByRole('button', { name: 'Start', exact: true }).click();
eq(await stn().getByRole('button', { name: 'Pause', exact: true }).count(), 1, 'Start becomes Pause');
await page.clock.runFor(30000);
eq((await dataOf()).rotation.count, 0, '30 s in: still rotation 1');
ok(['0:30', '0:31'].includes(await clockText()), 'the clock reads about 0:30: ' + (await clockText()));
await page.clock.runFor(31000);
eq((await dataOf()).rotation.count, 1, 'a minute in: the groups moved on by themselves');
eq(await at(), ['-', 'Red', 'Blue', 'Green'], 'Red is at station 2');
eq((await chimes()) - t0, 3, 'with the three-beep chime');
ok((await dataOf()).rotation.running, 'and the clock runs on');
ok(['1:00', '0:59', '0:58', '0:57'].includes(await clockText()), 'for a full minute again: ' + (await clockText()));
await page.clock.runFor(185000);
eq((await dataOf()).rotation.count, 4, 'three more minutes: three more rotations');
// pause
await stn().getByRole('button', { name: 'Pause', exact: true }).click();
const p1 = await dataOf();
eq([p1.rotation.running, p1.rotation.paused], [false, true], 'Pause: paused, not running');
ok(p1.rotation.remainingMs > 0 && p1.rotation.remainingMs <= 60000, 'with its time left saved: ' + p1.rotation.remainingMs);
ok(/paused/.test(await roundText()), 'the label says paused');
await page.clock.runFor(120000);
eq((await dataOf()).rotation.count, 4, 'a paused clock does not rotate');

// ── reload restores mid-run paused ───────────────────────────────────
await stn().getByRole('button', { name: 'Resume', exact: true }).click();
ok((await dataOf()).rotation.running, 'Resume runs it');
await page.clock.runFor(5000);
const beforeReload = await dataOf();
const c1 = await chimes();
await page.reload();
await settle(page, 400);
const afterReload = await dataOf();
eq([afterReload.rotation.running, afterReload.rotation.paused], [false, true], 'after a reload the running clock is paused');
eq(afterReload.rotation.count, beforeReload.rotation.count, 'with the same count');
ok(afterReload.rotation.remainingMs > 0 && afterReload.rotation.remainingMs <= beforeReload.rotation.endAt - T0.getTime(), 'and time left');
eq(await chimes(), 0, 'nothing rang on load');
ok(/paused/.test(await roundText()), 'the page says paused');
eq(await stn().getByRole('button', { name: 'Resume', exact: true }).count(), 1, 'Resume is offered');
void c1;

// an expired endAt in the saved state: paused with a full rotation, no ring
await stn().getByRole('button', { name: 'Resume', exact: true }).click();
// the running page saves itself as it leaves, so the edit is made by a script that runs before the next load's own
await page.addInitScript((k) => {
  if (localStorage.getItem('__expire') !== '1') return;
  localStorage.removeItem('__expire');
  const s = JSON.parse(localStorage.getItem(k));
  for (const sc of s.data.screens) for (const w of sc.widgets) if (w.type === 'stations') w.data.rotation.endAt = Date.now() - 600000;
  localStorage.setItem(k, JSON.stringify(s));
}, KEY);
await page.evaluate(() => localStorage.setItem('__expire', '1'));
const countWas = (await dataOf()).rotation.count;
await page.reload();
await settle(page, 400);
const exp = await dataOf();
eq([exp.rotation.running, exp.rotation.paused, exp.rotation.count, exp.rotation.remainingMs], [false, true, countWas, 60000], 'an expired clock comes back paused on a full rotation, count unchanged');
eq(await clockText(), '1:00', 'reading 1:00');

// ── a hostile save is normalized ─────────────────────────────────────
await page.evaluate((k) => {
  const s = JSON.parse(localStorage.getItem(k));
  for (const sc of s.data.screens) for (const w of sc.widgets) if (w.type === 'stations') {
    w.data = { stations: ['<img src=x onerror=alert(1)>', 'B'], groups: [{ label: 'x', members: ['Zed'] }, '<b>G</b>'], minutes: 'x', rotation: { count: 'x', running: true } };
  }
  localStorage.setItem(k, JSON.stringify(s));
}, KEY);
await page.reload();
await settle(page, 400);
const hostile = await dataOf();
eq(hostile.groups, ['<b>G</b>'], 'hostile: only string labels survive');
eq(hostile.rotation.running, false, 'hostile: a running clock with no endAt is stopped');
eq(await stn().locator('img, b').count(), 0, 'hostile: labels are text, never markup');
eq(await stn().locator('.stn-name').first().textContent(), '<img src=x onerror=alert(1)>', 'shown as typed');
await openEdit();
await stn().getByLabel('Stations, one per line').fill('Reading\nWriting\nMath\nArt');
await stn().getByLabel('Group labels, one per line').fill('Red\nBlue\nGreen');

// ── groups sent from 002 ─────────────────────────────────────────────
const MEMBERS = ['Zinnia Quill', 'Orrin Vale', 'Maribel Stroud', 'Tobias Ember', 'Wren Calloway', 'Ignatius Pell'];
const payload = { v: 1, name: 'Period 3 groups', groups: [
  { label: 'Table A', members: MEMBERS.slice(0, 2) }, { label: '', members: MEMBERS.slice(2, 4) }, { label: 'Table C', members: MEMBERS.slice(4) }] };
const enc = await page.evaluate((v) => window.StateLink.encodeState(v), payload);
await page.goto(URL_PAGE + '?groups=' + enc);
await settle(page, 700);
const sent = await cur();
ok(sent.widgets.some((w) => w.type === 'groups' && w.data.fixed), 'the handoff made a screen with a group display');
await dock.click();
await settle(page, 300);
ok(await stn().count() === 1, 'a stations widget on the new screen');
await openEdit();
await stn().getByRole('button', { name: 'Use the groups on this screen' }).click();
const used = await dataOf();
eq(used.groups, ['Table A', 'Group 2', 'Table C'], 'the labels are copied, a blank one as "Group 2"');
eq(used.source, 'screen', 'source: screen');
ok(/Used 3 groups/.test(await stn().locator('.stn-edit .note').textContent()), 'and it says how many');
eq(await at(), ['Table A', 'Group 2', 'Table C', '-'], 'the grid shows them');
const wholeText = await stn().evaluate((n) => n.textContent + [...n.querySelectorAll('textarea')].map((t) => t.value).join('|'));
ok(!MEMBERS.some((m) => wholeText.includes(m)), 'no member name in the widget, its lists or its grid');
ok(!MEMBERS.some((m) => JSON.stringify(used).includes(m)), 'nor in its data');
ok(!MEMBERS.some((m) => JSON.stringify(sent.widgets.find((w) => w.type === 'stations') || {}).includes(m)), 'nor in the screen copy of it');
eq(await stn().locator('.stn-edit textarea').nth(1).inputValue(), 'Table A\nGroup 2\nTable C', 'the list box shows the copied labels');
const r2 = await page.reload();
void r2;
await settle(page, 400);
eq((await dataOf()).groups, ['Table A', 'Group 2', 'Table C'], 'they survive a reload');

// ── present mode ─────────────────────────────────────────────────────
await page.setViewportSize({ width: 1280, height: 720 });
await page.click('#presentBtn');
await settle(page, 300);
ok(await stn().locator('.stn-foot').isHidden(), 'present mode hides the controls');
ok(await stn().locator('.stn-clock').isVisible(), 'and keeps the clock');
const sizes = await stn().evaluate((n) => {
  const px = (sel) => [...n.querySelectorAll(sel)].map((e) => parseFloat(getComputedStyle(e).fontSize));
  return { name: px('.stn-name'), group: px('.stn-group'), none: px('.stn-none'), round: px('.stn-round'), clock: px('.stn-clock') };
});
ok(sizes.name.length === 4 && sizes.name.every((x) => x >= 24), 'present, 1280x720: station names are 24 px or more ' + JSON.stringify(sizes.name));
ok(sizes.group.length === 3 && sizes.group.every((x) => x >= 24), 'group labels are 24 px or more ' + JSON.stringify(sizes.group));
ok(sizes.none.every((x) => x >= 24) && sizes.round.every((x) => x >= 24) && sizes.clock.every((x) => x >= 24), 'so are the empty-station dash, the rotation label and the clock');
const vp = await a11yScan(page);
eq(vp.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in present mode');
await page.click('#presentExit');

// ── text stays inside its box: worst case, three sizes, then present ──
const FULL = (n) => 'N'.repeat(30 - String(n).length) + n;      // 30 characters, no spaces
await page.evaluate(({ k, names, groups }) => {
  const s = JSON.parse(localStorage.getItem(k));
  for (const sc of s.data.screens) for (const w of sc.widgets) if (w.type === 'stations') {
    w.data.stations = names; w.data.groups = groups; w.data.source = 'typed';
  }
  localStorage.setItem(k, JSON.stringify(s));
}, { k: KEY, names: Array.from({ length: 8 }, (_, i) => FULL(i)), groups: Array.from({ length: 8 }, (_, i) => 'Group label with words ' + i + ' ' + 'g'.repeat(5)) });
const inside = () => stn().evaluate((n) => {
  const bad = [];
  const box = n.getBoundingClientRect();
  const grid = n.querySelector('.stn-grid');
  if (grid.scrollWidth > grid.clientWidth + 1) bad.push('grid scrolls sideways');
  const cells = [...n.querySelectorAll('.stn-cell')];
  const cr = cells.map((c) => c.getBoundingClientRect());
  for (let i = 0; i < cr.length; i++) for (let j = i + 1; j < cr.length; j++) {
    const a = cr[i], b = cr[j];
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push('cells ' + i + ' and ' + j + ' overlap');
  }
  for (const e of n.querySelectorAll('.stn-name, .stn-group, .stn-none, .stn-clock, .stn-round, .stn-foot button, .stn-foot label, .stn-foot summary')) {
    const r = e.getBoundingClientRect();
    if (!r.width) continue;
    if (e.scrollWidth > e.clientWidth + 1) bad.push(e.className + ' "' + e.textContent.slice(0, 12) + '" overflows its own box');
    if (r.left < box.left - 1 || r.right > box.right + 1) bad.push(e.className + ' sticks out of the widget sideways');
    const cell = e.closest('.stn-cell');
    if (cell) {
      const c = cell.getBoundingClientRect();
      if (r.left < c.left - 1 || r.right > c.right + 1) bad.push(e.className + ' sticks out of its station sideways');
    }
  }
  return bad;
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await settle(page, 400);
  eq(await inside(), [], `${w}x${h}, 8 stations of 30 characters and 8 groups: text stays inside its box`);
  await page.click('#presentBtn');
  await settle(page, 300);
  eq(await inside(), [], `${w}x${h} present: text stays inside its box`);
  await page.click('#presentExit');
}

// the default four stations and four short groups fit with no scrolling in present mode
await page.setViewportSize({ width: 1280, height: 720 });
await stn().evaluate(() => {});
await page.evaluate(({ k }) => {
  const s = JSON.parse(localStorage.getItem(k));
  for (const sc of s.data.screens) for (const w of sc.widgets) if (w.type === 'stations') {
    w.data.stations = ['Station 1', 'Station 2', 'Station 3', 'Station 4']; w.data.groups = ['Red', 'Blue', 'Green', 'Gold'];
  }
  localStorage.setItem(k, JSON.stringify(s));
}, { k: KEY });
await page.reload();
await settle(page, 400);
await page.click('#presentBtn');
await settle(page, 300);
const noScroll = await stn().locator('.stn-grid').evaluate((g) => g.scrollHeight <= g.clientHeight + 1);
ok(noScroll, 'the default four stations with four groups need no scrolling in present mode, 1280x720');
await page.click('#presentExit');

// ── 360 px ───────────────────────────────────────────────────────────
await page.setViewportSize({ width: 360, height: 640 });
await page.reload();
await settle(page, 400);
const wide = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
ok(wide[0] <= wide[1], 'at 360 px the page does not scroll sideways ' + JSON.stringify(wide));
await page.setViewportSize({ width: 1400, height: 900 });

// ── axe, light and dark ──────────────────────────────────────────────
await page.reload();
await settle(page, 400);
const v = await a11yScan(page);
eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation (light)');
await page.evaluate(() => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); });
await page.reload();
await settle(page, 400);
const vd = await a11yScan(page);
eq(vd.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation (dark)');
await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

// the saved state keeps member names out
const raw = JSON.stringify(await saved());
ok(!/"stations":\[[^\]]*Zinnia/.test(raw), 'no member name inside a stations record');

eq(page.__errs, [], 'no page or console errors');

await browser.close();
server.close && server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
