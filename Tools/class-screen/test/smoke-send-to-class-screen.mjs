// smoke-send-to-class-screen.mjs — 002 Group / Team Generator -> 087 Class
// Screen (G12).
//
//   node Tools/class-screen/test/smoke-send-to-class-screen.mjs
//
// 002 makes groups and its share sheet has a "Send to Class Screen" row; the
// link it opens is 087's page at ?groups=, off the registry. 087 adds one new
// screen, "<title> (groups)", after the teacher's own (left untouched): a group
// display of exactly those groups, with the roster controls replaced by "Make
// groups from a roster instead", and a scoreboard with one team per group. A
// reload keeps it; a second open adds a second screen; a link that cannot be
// read, or holds more groups than a display does, says so and changes nothing;
// "Make groups from a roster instead" drops the sent names from storage. The
// names are invented.
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8840;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/087-class-screen.html';
const KEY = 'cls-screen:state';
const NAMES = ['Ada Quill', 'Bram Sorrel', 'Cleo Varga', 'Dov Ansel', 'Esme Pruitt', 'Fitz Morrow',
  'Gus Halden', 'Hana Obi', 'Ivo Lark', 'Juno Pell', 'Kit Marlow', 'Lena Brook'];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const errors = [];

try {
  /* ── 1. 002's sheet has the row, and it builds 087's link ─────────────── */
  console.log('Send to Class Screen — 002 → 087');
  const gen = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  gen.on('pageerror', e => errors.push('002: ' + e.message));
  await gen.goto(BASE + '/Tools/002-group-team-generator.html', { waitUntil: 'load' });
  await settle(gen, 700);
  await gen.fill('#names-input', NAMES.join('\n'));
  await gen.dispatchEvent('#names-input', 'input');
  await settle(gen, 200);
  await gen.click('#generate-btn');
  await settle(gen, 400);
  await gen.click('#share-btn');
  await settle(gen, 250);
  const rows = await gen.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('send:class-screen'), '002\'s sheet has a Send to Class Screen row: ' + JSON.stringify(rows));
  eq(await gen.textContent('.share-sheet button[data-share="send:class-screen"] span'), 'Send to Class Screen', 'with the entry\'s label');
  const sent = await gen.evaluate(() => {
    const opened = [];
    window.open = (u, target, features) => { opened.push({ u, features }); return {}; };
    document.querySelector('.share-sheet button[data-share="send:class-screen"]').click();
    return { opened, status: document.querySelector('.share-sheet-status').textContent };
  });
  eq(sent.opened.length, 1, 'clicking it opens one tab');
  const link = sent.opened[0] && sent.opened[0].u;
  ok(link && link.indexOf(URL_PAGE + '?groups=') === 0, 'at 087 with ?groups=, off the registry: ' + JSON.stringify(link && link.slice(0, 80)));
  ok(/Class Screen/.test(sent.status), 'and the sheet says where it went: ' + JSON.stringify(sent.status));
  const payload = await gen.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('groups')), link);
  eq(Object.keys(payload).sort(), ['groups', 'name', 'v'], 'the payload is a name, the groups and a version');
  eq(payload.groups.flatMap(g => g.members).sort(), NAMES.slice().sort(), 'every name travels, once');
  ok(payload.groups.every(g => Object.keys(g).sort().join(',') === 'label,members'), 'each group is its label and members only');
  await gen.close();

  /* ── 2. 087 adds a new screen and leaves the teacher's own alone ──────── */
  const page = await prepPage(browser, BASE, { width: 1400, height: 900 });
  page.on('pageerror', e => errors.push('087: ' + e.message));
  const st = () => page.evaluate(() => __classScreen.state());
  const stored = () => page.evaluate(k => localStorage.getItem(k), KEY);
  await page.goto(URL_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await settle(page);
  /* The teacher's own board: one screen with a text box on it. */
  await page.click('#dock button[data-add="text"]');
  await page.fill('#board .w[data-type="text"] textarea', 'Warm-up: page 12');
  await page.locator('#board .w[data-type="text"] textarea').blur();
  await settle(page, 500);
  const before = await st();
  eq(before.screens.length, 1, 'the teacher starts with one screen');

  await page.goto(link);
  await settle(page, 700);
  const after = await st();
  eq(after.screens.length, 2, 'the arrival is one new screen');
  eq(after.screens[0], before.screens[0], 'the teacher\'s screen is untouched');
  const sc = after.screens[1];
  eq(after.current, sc.id, 'and the new screen is the one showing');
  eq(sc.name, payload.name + ' (groups)', 'named "<title> (groups)"');
  eq(sc.widgets.map(w => w.type), ['groups', 'score'], 'a group display and a scoreboard');
  eq(sc.widgets[0].data.fixed, payload.groups, 'the display holds exactly the groups 002 made');
  eq(sc.widgets[1].data.teams.map(t => t.name), payload.groups.slice(0, 8).map((g, i) => g.label || 'Group ' + (i + 1)), 'one team per group, with the same labels');
  ok(sc.widgets[1].data.teams.every(t => t.score === 0), 'every team at 0');
  ok(!/[?&]groups=/.test(await page.evaluate(() => location.search)), 'the link is taken out of the address');
  ok(/Added the “.+\(groups\)” screen/.test(await page.textContent('#toastText')), 'a toast says what was added: ' + JSON.stringify(await page.textContent('#toastText')));
  const raw = JSON.parse(await stored());
  eq(raw.data.screens.length, 2, 'it is saved');

  const g = page.locator('#board .w[data-type="groups"]');
  eq(await g.locator('.groups h3').allTextContents(), payload.groups.map((x, i) => x.label || 'Group ' + (i + 1)), 'the board shows each group by its label');
  eq((await g.locator('.groups li').allTextContents()).sort(), NAMES.slice().sort(), 'and every name in its group');
  ok(await g.locator('select').first().isHidden(), 'the roster controls are hidden');
  ok(await g.getByRole('button', { name: 'Make groups from a roster instead' }).isVisible(), 'and "Make groups from a roster instead" is offered');
  eq(await page.locator('#board .w[data-type="score"] .score-name').evaluateAll(els => els.map(e => e.value)),
    sc.widgets[1].data.teams.map(t => t.name), 'the scoreboard shows the team labels');
  const axe = await a11yScan(page, { impact: 'serious' });
  eq(axe.map(v => v.id), [], 'the new screen has no serious or critical axe violation');

  await page.reload();
  await settle(page, 600);
  eq((await page.locator('#board .w[data-type="groups"] .groups li').allTextContents()).sort(), NAMES.slice().sort(), 'a reload keeps the groups on the board');

  /* ── 3. a second open adds a second screen ────────────────────────────── */
  await page.goto(link);
  await settle(page, 700);
  const twice = await st();
  eq(twice.screens.length, 3, 'opening the link again adds a second screen');
  eq(twice.screens.slice(0, 2), after.screens, 'and changes neither screen already there');
  eq(twice.screens[2].name, payload.name + ' (groups) 2', 'under a name of its own');

  /* ── 4. a bad or too-large link changes nothing ───────────────────────── */
  const keep = await stored();
  await page.goto(URL_PAGE + '?groups=not-a-link');
  await settle(page, 600);
  ok(/could not be read/.test(await page.textContent('#toastText')), 'a link that cannot be read says so: ' + JSON.stringify(await page.textContent('#toastText')));
  eq(await stored(), keep, 'and nothing is saved');
  const enc = await page.evaluate(v => window.StateLink.encodeState(v), { v: 1, name: 'Huge', groups: Array.from({ length: 21 }, (_, i) => ({ label: 'G' + i, members: ['P' + i] })) });
  await page.goto(URL_PAGE + '?groups=' + enc);
  await settle(page, 600);
  ok(/21 groups.*at most 20/.test(await page.textContent('#toastText')), 'a link with too many groups says so: ' + JSON.stringify(await page.textContent('#toastText')));
  eq(await stored(), keep, 'and nothing is saved');
  const enc2 = await page.evaluate(v => window.StateLink.encodeState(v), { v: 1, name: 'Crowd', groups: [{ label: 'All', members: Array.from({ length: 13 }, (_, i) => 'P' + i) }] });
  await page.goto(URL_PAGE + '?groups=' + enc2);
  await settle(page, 600);
  ok(/more than 12/.test(await page.textContent('#toastText')), 'a link with a group of 13 says so');
  eq(await stored(), keep, 'and nothing is saved');

  /* ── 5. Make groups from a roster instead ─────────────────────────────── */
  await page.evaluate(id => { const s = document.getElementById('screenSelect'); s.value = id; s.dispatchEvent(new Event('change')); }, sc.id);
  await settle(page, 400);
  await page.locator('#board .w[data-type="groups"]').getByRole('button', { name: 'Make groups from a roster instead' }).click();
  await settle(page, 500);
  const plain = (await st()).screens.find(s => s.id === sc.id);
  ok(!('fixed' in plain.widgets[0].data), 'it drops the sent groups');
  const left = JSON.parse(await stored()).data.screens.find(s => s.id === sc.id);
  ok(!NAMES.some(n => JSON.stringify(left).includes(n)), 'and the saved screen holds none of the sent names');
  eq(left.widgets[1].data.teams.map(t => t.name), sc.widgets[1].data.teams.map(t => t.name), 'the scoreboard is kept');
  ok(await page.locator('#board .w[data-type="groups"] .w-foot select').first().isVisible() ||
     await page.locator('#board .w[data-type="groups"] .yt-offline').isVisible(), 'the roster controls (or the "no rosters" note) are back');
} finally {
  await browser.close();
  server.close();
}

eq(errors, [], 'no page error');
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
