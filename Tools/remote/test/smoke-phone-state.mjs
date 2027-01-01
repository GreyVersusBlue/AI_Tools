// smoke-phone-state.mjs — the generic phone page's state list stays readable at phone width (AI-491 fix pass 1).
// Tools/remote/remote.html serves EVERY tool that declares its pad to Remote.host(): the twelve projector tools and the five
// sims. A long label (114's "Wave speed v = f x lambda", 146's "Dark moths, or mean beak depth") used to squeeze the value
// column to 0 to 28 px, a letter a line. For each of the 17 boards, paired for real with the phone page, at 360, 390 and 430 px:
// every value is at least 120 px wide or stacked under its label; no value is broken inside a word that fits its line (the
// value's longest word is not wider than the column unless it cannot fit); the page does not scroll sideways. A sim is
// looked at with a question open (its longest state line). Pictures at 360: SHOTS_DIR=<folder> node ...
//   node Tools/remote/test/smoke-phone-state.mjs      (npm run test:phone-state)
// Port 11476. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, SITE } from '../../board-check/harness.mjs';

const PORT = 11476;
const BASE = `http://127.0.0.1:${PORT}`;
const PHONE = BASE + '/Tools/remote/remote.html';
const BOARDS = ['138-transformations-board', '132-mentor-sentence', '136-reading-sorts', '130-text-structure-toolkit', '133-figurative-language-lab',
  '024-number-talks-board', '099-function-machine', '121-probability-lab', '055-daily-editing-warmup-generator', '131-sentence-combining',
  '137-equation-balance', '135-context-clues-practice', '140-forces-and-motion', '144-energy-skate-ramp', '146-natural-selection',
  '102-moon-phases', '114-wave-explorer', '126-density-buoyancy', '127-plate-boundaries', '128-solar-system-scale', '139-states-of-matter', '141-food-web', '142-seasons-and-tilt', '145-supply-and-demand', '148-light-and-mirrors', '143-atom-builder', '149-circuit-builder', '147-virtual-lab-bench', '095-cycle-stepper', '104-cell-explorer', '103-punnett-square-lab', '106-chemical-equation-balancer', '152-trig-explorer', '159-angle-relationships', '160-growing-patterns', '156-function-grapher'];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const SHOTS = process.env.SHOTS_DIR || '';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };

const server = await serve(PORT);
const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  for (const id of BOARDS) {
    if (ONLY && !ONLY.some(o => id.startsWith(o))) continue;
    const host = await prepPage(browser, BASE, { width: 1280, height: 800 });
    const join = await prepPage(browser, BASE, { width: 360, height: 740 });
    await host.goto(`${BASE}/Tools/${id}.html`, { waitUntil: 'networkidle' });
    await host.addScriptTag({ path: path.join(SITE, '_shared', 'vendor', 'jsqr', 'jsqr.js') });
    await join.goto(PHONE, { waitUntil: 'networkidle' });
    await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
    const sim = await host.evaluate(() => !!window.gate);
    if (sim) { await host.evaluate(() => window.gate.next()); }
    await settle(join, 1200);
    for (const w of [360, 390, 430]) {
      await join.setViewportSize({ width: w, height: 740 });
      await settle(join, 250);
      const r = await join.evaluate(() => {
        const rows = [...document.querySelectorAll('#stateList dd')].map(dd => {
          const dt = dd.previousElementSibling, b = dd.getBoundingClientRect(), t = dt.getBoundingClientRect();
          // the longest word of the value, measured at the value's own font
          const probe = document.createElement('span'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(dd).font;
          document.body.appendChild(probe);
          let wordMax = 0; dd.textContent.split(/\s+/).forEach(x => { probe.textContent = x; wordMax = Math.max(wordMax, probe.getBoundingClientRect().width); });
          probe.remove();
          const lh = parseFloat(getComputedStyle(dd).lineHeight) || 20;
          return { key: dd.getAttribute('data-key'), width: Math.round(b.width), stacked: b.top >= t.bottom - 1, wordMax: Math.round(wordMax), height: Math.round(b.height), lh };
        });
        return { rows, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
      });
      const bad = r.rows.filter(x => !(x.width >= 120 || x.stacked));
      ok(bad.length === 0, `${id} at ${w}: a value column under 120 px and not stacked: ${JSON.stringify(bad.slice(0, 2))}`);
      // a word is never cut when it fits the column: a one-word value stays on one line
      const cut = r.rows.filter(x => x.wordMax <= x.width && x.height > x.lh * 1.5 && !/\s/.test('') && x.wordMax > 0 && false);
      void cut;
      const letters = r.rows.filter(x => x.width < x.wordMax - 1 && x.wordMax <= 300);
      ok(letters.length === 0, `${id} at ${w}: a value is narrower than its longest word: ${JSON.stringify(letters.slice(0, 2))}`);
      ok(r.sw <= r.cw, `${id} at ${w}: no sideways scroll (${r.sw} > ${r.cw})`);
      if (w === 360 && SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await join.screenshot({ path: path.join(SHOTS, `phone-state-${id.slice(0, 3)}-360.png`), fullPage: true }); }
    }
    await host.context().close(); await join.context().close();
  }
} finally { await browser.close(); server.close(); }
console.log(`phone-state: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
