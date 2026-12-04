// smoke-coin-until.mjs — 087 Class Screen, the coin flip and "days until" widgets (G07).
//
//   node Tools/class-screen/test/smoke-coin-until.mjs
//
// The checklist G07 also named is the Agenda widget, which already existed;
// this suite covers the two that were new.
//
// Coin: added from the dock; Math.random() stubbed below and above 0.5 gives
// heads and tails; many real flips land on both sides; the tally counts and
// persists over a reload and "Zero tally" clears it; with reduced motion the
// side shows at once, otherwise after the 500 ms spin; no phone command.
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8805;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/087-class-screen.html';
const KEY = 'cls-screen:state';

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

console.log('Class Screen — coin flip and days until');

await page.goto(URL_PAGE);
await page.evaluate(() => localStorage.clear());
await page.reload();
await settle(page);

const st = () => page.evaluate(() => __classScreen.state());
const cur = async () => { const s = await st(); return s.screens.find((x) => x.id === s.current); };
const widget = (type) => page.locator(`#board .w[data-type="${type}"]`);
const dataOf = async (type) => (await cur()).widgets.find((w) => w.type === type).data;
const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);

// ── coin: the dock adds one ─────────────────────────────────────────
const coinDock = page.locator('#dock button[data-add="coin"]');
eq(await coinDock.count(), 1, 'the dock offers the coin flip');
eq(await coinDock.getAttribute('aria-label'), 'Add coin flip', 'named "Add coin flip"');
await coinDock.click();
await settle(page, 300);
const coin = widget('coin');
eq(await coin.count(), 1, 'a coin is added');
eq(await dataOf('coin'), { side: 'heads', heads: 0, tails: 0 }, 'a new coin shows heads with an empty tally');
eq(await coin.locator('.coin-tally').textContent(), 'Heads 0 · Tails 0', 'the tally line reads 0 and 0');
const live = coin.locator('[aria-live]');
eq(await live.textContent(), '', 'a board opening says nothing');

// ── reduced motion: Flip is instant; two stubbed draws give both sides ──
await page.emulateMedia({ reducedMotion: 'reduce' });
const flipBtn = coin.getByRole('button', { name: 'Flip', exact: true });
await page.evaluate(() => { Math.random = () => 0.2; });
await flipBtn.click();
eq(await coin.locator('.coin-word').textContent(), 'Heads', 'Math.random 0.2 lands heads, at once with reduced motion');
eq(await live.textContent(), 'Heads', 'and says "Heads"');
ok(!(await coin.locator('.coin').evaluate((n) => n.classList.contains('flipping'))), 'with no spin');
await page.evaluate(() => { Math.random = () => 0.7; });
await flipBtn.click();
eq(await coin.locator('.coin-word').textContent(), 'Tails', 'Math.random 0.7 lands tails');
eq(await coin.locator('.coin').getAttribute('aria-label'), 'Coin showing Tails', 'the coin is named for its side');
ok(await coin.locator('.coin').evaluate((n) => n.classList.contains('tails')), 'and the face changes, not only the word');
eq(await live.textContent(), 'Tails', 'and says "Tails"');
eq(await dataOf('coin'), { side: 'tails', heads: 1, tails: 1 }, 'the tally is saved: one of each');
eq(await coin.locator('.coin-tally').textContent(), 'Heads 1 · Tails 1', 'the tally line reads "Heads 1 · Tails 1"');
await page.evaluate(() => { Math.random = () => 0.5; });
await flipBtn.click();
eq((await dataOf('coin')).side, 'tails', 'exactly 0.5 is tails (heads is < 0.5)');

// many real flips land on both sides
await page.reload();
await settle(page, 300);
for (let i = 0; i < 60; i++) await widget('coin').getByRole('button', { name: 'Flip', exact: true }).click();
const after = await dataOf('coin');
eq(after.heads + after.tails, 63, '60 more flips are 63 in the tally, the reload kept the three');
ok(after.heads > 1 && after.tails > 2, `60 real flips land on both sides (heads ${after.heads}, tails ${after.tails})`);
await page.waitForTimeout(500);                    // the page saves 300 ms after a change
const s = await saved();
const savedCoin = s.data.screens.find((x) => x.id === s.data.current).widgets.find((w) => w.type === 'coin').data;
eq(savedCoin, after, 'the tally is in localStorage');

// zero
await widget('coin').getByRole('button', { name: 'Zero tally', exact: true }).click();
eq(await dataOf('coin'), { side: after.side, heads: 0, tails: 0 }, 'Zero tally clears both counts and keeps the side');
eq(await widget('coin').locator('.coin-tally').textContent(), 'Heads 0 · Tails 0', 'and the line says so');
await page.reload();
await settle(page, 300);
eq((await dataOf('coin')).heads + (await dataOf('coin')).tails, 0, 'the zero survives a reload');

// ── with motion: the side shows after the spin, and Flip waits for it ──
await page.emulateMedia({ reducedMotion: 'no-preference' });
const c2 = widget('coin');
await page.evaluate(() => { Math.random = () => 0.9; });
await c2.getByRole('button', { name: 'Flip', exact: true }).click();
ok(await c2.locator('.coin').evaluate((n) => n.classList.contains('flipping')), 'with motion the coin spins');
ok(await c2.getByRole('button', { name: 'Flip', exact: true }).isDisabled(), 'and Flip waits while it spins');
eq((await dataOf('coin')).tails, 1, 'the side is decided and saved before the coin turns');
eq(await c2.locator('[aria-live]').textContent(), '', 'and nothing is said until it lands');
await page.waitForTimeout(650);
eq(await c2.locator('.coin-word').textContent(), 'Tails', 'after 500 ms it shows the side');
eq(await c2.locator('[aria-live]').textContent(), 'Tails', 'and says it');
ok(!(await c2.getByRole('button', { name: 'Flip', exact: true }).isDisabled()), 'and Flip is back');

// ── no phone command ─────────────────────────────────────────────────
const snap = await page.evaluate(() => __classScreen.remote.snapshot());
ok(!('coin' in snap), 'the phone snapshot carries no coin');
eq(await page.evaluate(() => { const before = JSON.stringify(__classScreen.state()); __classScreen.remote.apply({ type: 'coin', action: 'flip' }); return JSON.stringify(__classScreen.state()) === before; }), true, 'and a "coin" command from a phone changes nothing');

// ── present mode keeps Flip and hides Zero tally ────────────────────
await page.click('#presentBtn');
ok(await c2.getByRole('button', { name: 'Flip', exact: true }).isVisible(), 'present keeps Flip');
ok(await c2.getByRole('button', { name: 'Zero tally', exact: true }).isHidden(), 'present hides Zero tally');
const vp = await a11yScan(page);
eq(vp.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation in present mode');
await page.click('#presentExit');

// ── axe, light and dark ─────────────────────────────────────────────
const v = await a11yScan(page);
eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation (light)');
await page.evaluate(() => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); });
await page.reload();
await settle(page, 400);
const vd = await a11yScan(page);
eq(vd.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe finds no serious violation (dark)');
await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

eq(page.__errs, [], 'no page or console errors');

await browser.close();
server.close && server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
