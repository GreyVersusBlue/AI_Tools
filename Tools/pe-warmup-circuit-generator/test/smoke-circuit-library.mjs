// smoke-circuit-library.mjs — 069 PE Warm-Up Circuit Card Generator: the exercise
// library and Beginner / Standard / Advanced amounts.
//
//   node Tools/pe-warmup-circuit-generator/test/smoke-circuit-library.mjs      (port 10510)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...    (the CI font)
//
//   Library: five categories with the right counts; ticks survive a category
//   change; "Add to circuit" appends ordinary stations (standard amount as the
//   duration, three amounts as tiers); a lone blank row is replaced; nothing is
//   added until the button is pressed.
//   Cards: the preview and the printed page carry "B x / S y / A z" under the
//   duration; the preview note counts the cards; text stays inside every card
//   at three viewport sizes.
//   Amounts: editable on a station; blank all three and the field is dropped;
//   a circuit saved before tiers existed loads and saves back byte for byte.
//   Sharing: a link carries the tiers, capped at three strings of 30; a station
//   with none arrives with none.
//   Markup in a tier is text. 360 px wide does not scroll sideways. axe.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10510;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/069-pe-warmup-circuit-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
await page.addInitScript(() => { window.__pwned = 0; window.__printed = 0; window.print = () => { window.__printed++; }; window.confirm = () => true; });

const NAME = 'Gym Circuit';
async function fresh(data) {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(([n, d]) => {
    localStorage.clear();
    if (d) {
      localStorage.setItem('pe_circuits_v1', JSON.stringify([n]));
      localStorage.setItem('pe_circuit_v1:' + n, typeof d === 'string' ? d : JSON.stringify(d));
      localStorage.setItem('pe_circuit_current_v1', n);
    }
  }, [NAME, data]);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 400);
}
const saved = () => page.evaluate(() => localStorage.getItem('pe_circuit_v1:' + localStorage.getItem('pe_circuit_current_v1')));
const savedState = async () => JSON.parse(await saved());
const tick = async (id) => { await page.check(`#libList input[data-lib="${id}"]`); };
const text = (sel) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).map((e) => e.textContent.trim()), sel);

// ---- 1. the library list ----
console.log('library');
await fresh(null);
const cats = await page.evaluate(() => Array.from(document.querySelectorAll('#libCategory option')).map((o) => [o.value, o.textContent]));
eq(cats.map((c) => c[0]), ['warmup', 'basketball', 'volleyball', 'soccer', 'cooldown'], 'five categories');
eq(cats.map((c) => /\((\d+)\)/.exec(c[1])[1]), ['15', '10', '10', '10', '10'], 'counts in the select');
eq(await page.locator('#libList input').count(), 15, 'warm-up lists 15');
await page.selectOption('#libCategory', 'cooldown');
eq(await page.locator('#libList input').count(), 10, 'cool-down lists 10');
ok((await text('#libList .lib-tiers'))[0] === 'B 20 sec each side / S 25 sec each side / A 30 sec each side', 'a cool-down shows its holds');
eq(await page.isDisabled('#libAddBtn'), true, 'Add is off with nothing ticked');
const before = await saved();

// ---- 2. add three, across two categories ----
console.log('add');
await tick('cd-quad');
await page.selectOption('#libCategory', 'basketball');
await tick('bb-defensive-slide');
await page.selectOption('#libCategory', 'warmup');
await tick('wu-jumping-jacks');
eq(await page.textContent('#libAddBtn'), 'Add 3 to circuit', 'button counts the ticks');
eq(await saved(), before, 'ticking writes nothing');
await page.selectOption('#libCategory', 'cooldown');
eq(await page.isChecked('#libList input[data-lib="cd-quad"]'), true, 'a tick survives a category change');
await page.click('#libAddBtn');
await settle(page, 300);
let st = await savedState();
eq(st.stations.length, 11, '8 default stations + 3');
const added = st.stations.slice(8);
eq(added.map((s) => s.name), ['Standing Quad Stretch', 'Defensive Slide', 'Jumping Jacks'], 'added in the order ticked');
eq(added[2].tiers, ['20 sec', '30 sec', '40 sec'], 'tiers saved');
eq(added[2].duration, '30 sec', 'the standard amount is the duration');
ok(added.every((s) => s.id && s.emoji && s.instructions), 'ordinary stations: id, icon, cue');
eq(await page.isDisabled('#libAddBtn'), true, 'ticks cleared after adding');
ok(/Added 3 exercises/.test(await page.textContent('#libNote')), 'a note says what happened');

// ---- 3. cards: preview and print ----
console.log('cards');
await settle(page, 300);
const previews = await text('.card-preview .cp-tiers');
eq(previews.length, 3, 'three previews carry tiers (the defaults have none)');
eq(previews[2], 'B 20 sec / S 30 sec / A 40 sec', 'tier line on a preview');
ok(/11 station cards ready/.test(await page.textContent('#previewNote')), 'the preview counts the cards');
await page.click('#printBtn');
eq(await page.evaluate(() => window.__printed), 1, 'print was called');
eq(await text('#printCardGrid .p-tiers'), previews, 'the printed cards carry the same tier lines');
eq(await page.locator('#printCardGrid .p-card').count(), 11, 'eleven printed cards');

// ---- 4. editing the amounts ----
console.log('amounts');
await fresh({ name: NAME, title: '', stations: [{ id: 'a', emoji: '🏃', name: 'Run', duration: '1 min', instructions: 'Easy.' }], cardsPerPage: '4' });
const old = await saved();
await page.click('#addStationBtn'); await page.click('.station-row:nth-child(2) [data-remove]');
await settle(page, 300);
eq(await saved(), old, 'a circuit saved before tiers loads and saves back byte for byte');
await page.fill('input[data-tier-i="0"]', '1 min');
await page.fill('input[data-tier-i="1"]', '2 min');
await page.fill('input[data-tier-i="2"]', '3 min');
await settle(page, 300);
eq((await savedState()).stations[0].tiers, ['1 min', '2 min', '3 min'], 'typed amounts are saved');
eq(await text('.card-preview .cp-tiers'), ['B 1 min / S 2 min / A 3 min'], 'and shown');
await page.click('[data-duplicate]');
eq((await savedState()).stations[1].tiers, ['1 min', '2 min', '3 min'], 'Duplicate copies them');
await page.fill('.station-row:nth-child(2) input[data-tier-i="2"]', '');
await settle(page, 200);
eq(await text('.card-preview .cp-tiers'), ['B 1 min / S 2 min / A 3 min'], 'a card with a missing amount prints no tier line');
for (const i of [0, 1]) await page.fill(`.station-row:nth-child(2) input[data-tier-i="${i}"]`, '');
await settle(page, 200);
ok(!('tiers' in (await savedState()).stations[1]), 'all three blank: the field is dropped');
await page.fill('input[data-tier-i="0"]', 'x'.repeat(60));
eq((await page.inputValue('input[data-tier-i="0"]')).length, 30, 'the box stops at 30 characters');

// ---- 5. a blank row is replaced ----
console.log('blank row');
await fresh({ name: NAME, title: '', stations: [{ id: 'b', emoji: '', name: '', duration: '', instructions: '' }], cardsPerPage: '4' });
await tick('wu-easy-jog'); await page.click('#libAddBtn'); await settle(page, 300);
eq((await savedState()).stations.map((s) => s.name), ['Easy Jog'], 'the lone blank row gives way');

// ---- 6. sharing ----
console.log('share');
const link = await page.evaluate(() => StateLink.encodeState({
  name: 'Shared', title: 'T', cardsPerPage: '4',
  stations: [
    { name: 'A', duration: '1', instructions: 'i', emoji: '🏃', tiers: ['a'.repeat(50), 'b', 'c', 'dropped'] },
    { name: 'B', duration: '2', instructions: 'j', emoji: '🏃' },
    { name: 'C', duration: '3', instructions: 'k', emoji: '🏃', tiers: '<script>' },
    { name: 'D', duration: '4', instructions: 'l', emoji: '🏃', tiers: ['<img src=x onerror=window.__pwned=1>', 'b', 'c'] },
  ],
}));
await page.goto(URL_PAGE + '?circuit=' + encodeURIComponent(link), { waitUntil: 'networkidle' });
await settle(page, 500);
const arrived = JSON.parse(await saved());
eq(arrived.stations[0].tiers, ['a'.repeat(30), 'b', 'c'], 'a link keeps three tiers, each clipped to 30');
ok(!('tiers' in arrived.stations[1]) && !('tiers' in arrived.stations[2]), 'no tiers, or tiers that are not a list: none arrive');
eq(await page.evaluate(() => [window.__pwned, document.querySelectorAll('.card-preview img, .card-preview script').length]), [0, 0], 'markup in a tier is text');
ok((await text('.card-preview .cp-tiers')).some((t) => t.includes('<img src=x')), 'and shown as characters');

// ---- 7. text stays inside its card, three sizes; 360 px does not scroll sideways ----
console.log('layout');
await fresh(null);
await page.selectOption('#libCategory', 'cooldown');
for (const c of ['cd-quad', 'cd-calf', 'cd-butterfly']) await tick(c);
await page.click('#libAddBtn');
await page.selectOption('#libCategory', 'basketball');
for (const c of ['bb-chest-pass', 'bb-stationary-dribble']) await tick(c);
await page.click('#libAddBtn');
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 300);
  const bad = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.card-preview').forEach((card, k) => {
      const r = card.getBoundingClientRect();
      card.querySelectorAll('*').forEach((el) => {
        const e = el.getBoundingClientRect();
        if (e.right > r.right + 0.5 || e.left < r.left - 0.5 || e.bottom > r.bottom + 0.5 || el.scrollWidth > el.clientWidth + 1) out.push(k + ':' + el.className);
      });
    });
    document.querySelectorAll('.lib-item, .station-row').forEach((row, k) => {
      const r = row.getBoundingClientRect();
      row.querySelectorAll('span,input').forEach((el) => {
        const e = el.getBoundingClientRect();
        if (e.right > r.right + 0.5) out.push('row' + k + ':' + (el.className || el.tagName));
      });
    });
    return out;
  });
  eq(bad, [], `${w}x${h}: nothing spills out of its card or row`);
  if (w === 360) ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: the page does not scroll sideways');
}
await page.setViewportSize({ width: 1280, height: 900 });

// ---- 8. axe ----
console.log('axe');
await settle(page, 200);
eq((await a11yScan(page)).map((v) => v.id), [], 'axe: no serious violation');

eq(page.__errs, [], 'no page errors, console errors or failed requests');
eq(page.__blocked, [], 'no offsite request');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
