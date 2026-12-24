// smoke-sim-summary-key.mjs — Space on a <summary> belongs to the summary on every sim page (AI-491 fix pass 1).
// SimKit.mountStage hears Space for Play on the document; a focused button, slider or link answers Space itself and the
// stage leaves it alone (KEY_GUARD). A <summary> was missing: Space on "Phone remote" opened the card AND played the sim.
// For each of the sim pages (every page that loads _shared/sim-kit.js), every <summary> on it (shown, if the page hides it
// until it has something to say) is focused and sent Space and Enter: the sim must not start, and the details toggles.
//   node Tools/sim-kit/test/smoke-sim-summary-key.mjs      (npm run test:sim-summary-key)
// Port 11477.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, SITE } from '../../board-check/harness.mjs';

const PORT = 11477, BASE = `http://127.0.0.1:${PORT}`;
const pages = fs.readdirSync(path.join(SITE, 'Tools')).filter(f => /^\d{3}-.*\.html$/.test(f))
  .filter(f => fs.readFileSync(path.join(SITE, 'Tools', f), 'utf8').includes('sim-kit.js'));
let passed = 0, failed = 0, summaries = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };

const server = await serve(PORT);
const browser = await launch();
try {
  for (const f of pages) {
    const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await page.goto(`${BASE}/Tools/${f}`, { waitUntil: 'networkidle' });
    await settle(page, 300);
    const n = await page.evaluate(() => document.querySelectorAll('summary').length);
    for (let i = 0; i < n; i++) {
      summaries++;
      await page.evaluate((i) => {
        const s = document.querySelectorAll('summary')[i];
        for (let e = s.parentElement; e; e = e.parentElement) { if (e.hidden) e.hidden = false; }
        s.focus();
      }, i);
      for (const key of ['Space', 'Enter']) {
        const before = await page.evaluate((i) => ({ open: document.querySelectorAll('summary')[i].parentElement.open, run: !!(window.loop && window.loop.running) }), i);
        await page.keyboard.press(key);
        await settle(page, 120);
        const after = await page.evaluate((i) => ({ open: document.querySelectorAll('summary')[i].parentElement.open, run: !!(window.loop && window.loop.running), tag: document.activeElement && document.activeElement.tagName }), i);
        ok(after.run === before.run, `${f}: ${key} on summary ${i + 1} left the sim running state alone (${before.run} -> ${after.run})`);
        ok(after.open !== before.open, `${f}: ${key} on summary ${i + 1} toggled its details`);
        if (window_run(after)) await page.evaluate(() => window.loop.pause('user'));
      }
    }
    await page.context().close();
  }
} finally { await browser.close(); server.close(); }
function window_run(a) { return a.run; }
console.log(`sim-summary-key: ${pages.length} sim pages, ${summaries} summaries, ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
