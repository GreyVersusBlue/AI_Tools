// smoke-local-date.mjs — 044 opens on the teacher's local date, not the UTC date (WF03).
//
//   node Tools/sub-plan-builder/test/smoke-local-date.mjs   (or: npm run test:sub-plan-local-date; port 9550)
//
// What this pins: with the browser in America/New_York and the clock at 20:30 on 2026-12-09
// (01:30 on the 10th UTC), a fresh page's first day out is 2026-12-09. At 360 px wide the page does not scroll sideways.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9550;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '044-Sub%20Plan%20Builder.html';
const NOW = '2026-12-10T01:30:00Z';

let failed = 0;
const eq = (a, b, label) => { if (a !== b) { failed++; console.log(`  FAIL ${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); } };

async function open(browser, width) {
  const page = await prepPage(browser, BASE, { width, height: 900 });
  await page.clock.setFixedTime(new Date(NOW));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 400);
  return page;
}

console.log('044 — opens on the local date');
const server = await serve(PORT);
const browser = await launch();
try {
  const page = await open(browser, 1100);
  eq(await page.evaluate(() => new Date().toISOString().slice(0, 10)), '2026-12-10', 'precondition: UTC date is already tomorrow');
  eq(await page.inputValue('#planDate'), '2026-12-09', 'planDate is the local date');
  await page.close();

  const narrow = await open(browser, 360);
  eq(await narrow.inputValue('#planDate'), '2026-12-09', 'planDate at 360 px');
  const w = await narrow.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  eq(w[0] <= w[1], true, `no sideways scroll at 360 px (${w.join(' > ')})`);
  await narrow.close();
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(failed ? `FAILED: ${failed}` : 'OK');
process.exit(failed ? 1 : 0);
