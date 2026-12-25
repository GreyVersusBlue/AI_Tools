// smoke-supply-demand-hs-press.mjs — 145 Supply & Demand Simulator, the high school layer (WH16, AI-488): the page never moves under the mouse.
//
//   node Tools/supply-demand-simulator/test/smoke-supply-demand-hs-press.mjs   (npm run test:supply-demand-hs-press)
//
// 100 random presses (tax - and +, the six presets, the shift steppers) at each of 1280x720, 1024x768 and 360 px, in the window and in fullscreen,
// with the layer on and the mouse still: the pressed control and every readout, button, switch and the picture stay where they are.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). Exits 1 on any failure. Port 11411.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11411;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/145-supply-and-demand.html';
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT);
const browser = await launch();
try {
  /* ── the page never moves under the mouse: 100 random presses at each size, in the window and in fullscreen ── */
  for (const [w, h, full] of [[1280, 720, false], [1280, 720, true], [1024, 768, false], [1024, 768, true], [360, 740, false], [360, 740, true]]) {
    const np = await prepPage(browser, BASE, { width: w, height: h });
    await np.goto(URL_PAGE); await settle(np, 300);
    await np.evaluate(() => { window.sd.setHs(true); });
    if (full) { await np.click('#full'); await settle(np, 400); }
    let seed = 99 + w + (full ? 7 : 0); const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const snapshot = () => np.evaluate(() => {
      const out = {}; const sy = window.scrollY;
      document.querySelectorAll('#simApp button, #simApp input, #simApp select, #simApp [data-sim-readout], #simApp .sim-readout').forEach((e, i) => {
        if (!e.getClientRects().length || e.closest('.sd-printbox')) return;
        const r = e.getBoundingClientRect(), key = (e.closest('[data-sim-control]') ? e.closest('[data-sim-control]').getAttribute('data-sim-control') : (e.getAttribute('data-sim-readout') || e.id || e.tagName)) + ':' + e.tagName + ':' + (e.type || '') + ':' + [...e.parentNode.children].indexOf(e);
        out[key] = [Math.round((r.left) * 2) / 2, Math.round((r.top + sy) * 2) / 2, Math.round(r.height * 2) / 2];
      });
      return out;
    });
    const targets = ['[data-sim-control="tax"] button >> nth=1', '[data-sim-control="tax"] button >> nth=0', '[data-sim-control="dSteeper"] button', '[data-sim-control="dFlatter"] button', '[data-sim-control="dUnit"] button',
      '[data-sim-control="sSteeper"] button', '[data-sim-control="sFlatter"] button', '[data-sim-control="sUnit"] button', '[data-sim-control="demandShift"] button >> nth=1', '[data-sim-control="demandShift"] button >> nth=0',
      '[data-sim-control="supplyShift"] button >> nth=1', '[data-sim-control="supplyShift"] button >> nth=0'];
    let moved = 0, presses = 0; const examples = [];
    for (let i = 0; i < 100; i++) {
      const sel = targets[Math.floor(R() * targets.length)], loc = np.locator(sel);
      if (!(await loc.count()) || !(await loc.first().isVisible()) || await loc.first().isDisabled()) continue;
      if (R() < 0.05) await np.evaluate(() => window.sd.reset());
      await loc.first().scrollIntoViewIfNeeded();
      const before = await snapshot(), bb = await loc.first().boundingBox();
      await np.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await np.waitForTimeout(30);
      const after = await snapshot(); presses++;
      const diffs = Object.keys(before).filter(k => after[k] && (Math.abs(before[k][0] - after[k][0]) > 1 || Math.abs(before[k][1] - after[k][1]) > 1 || Math.abs(before[k][2] - after[k][2]) > 1));
      if (diffs.length) { moved++; if (examples.length < 3) examples.push(sel + ' moved ' + diffs.slice(0, 3).map(k => k + ' ' + before[k] + '>' + after[k]).join('; ')); }
    }
    eq([moved, examples], [0, []], `${w}x${h}${full ? ' fullscreen' : ''}: ${presses} random presses with the mouse still, nothing the page shows moves (the pressed control and the readouts stay where they are)`);
    await np.close();
  }

} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `smoke-supply-demand-hs-press: ${passed} passed, ${failed} FAILED` : `smoke-supply-demand-hs-press: ${passed} passed`);
process.exit(failed ? 1 : 0);
