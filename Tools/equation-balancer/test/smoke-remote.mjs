// smoke-remote.mjs — 106's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/equation-balancer/test/smoke-remote.mjs      (npm run test:balancer-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11934. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '106', file: '106-chemical-equation-balancer.html', port: 11934, title: 'Chemical Equation Balancer', hasGate: true,
  labels: ['Equation', 'Status', 'Total atoms (left, right)', 'Atoms by element'],
  noLoop: true, noRun: true, cmds: ['reset', 'answer', 'select-start', 'ask', 'reveal'], refuseCmds: ['reset', 'answer'],
  extras: [
    { cmd: 'reset', label: 'Reset coefficients', before: (h) => h.evaluate(() => { window.eb.setCoef(0, 3); return JSON.stringify(window.eb.state.coefs); }), check: async (h, b) => (await h.evaluate(() => JSON.stringify(window.eb.state.coefs))) !== b },
    { cmd: 'answer', label: 'Show a balanced answer', check: async (h) => (await h.evaluate(() => window.eb.state.hint)) === true }
  ],
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; window.eb.setCoef(0, 2 + window.__i); },
  staleAct: () => window.eb.setCoef(0, window.eb.state.coefs[0] === 4 ? 5 : 4), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => JSON.stringify(window.eb.state.coefs)),
  list: { cmd: 'select-start', sel: '#preset', label: 'Starter equation', resets: true },
  // the arrow is an arrow, not "->"
  custom: async ({ host, join, states, settle, ok }) => {
    await host.evaluate(() => { const s = document.getElementById('preset'); s.value = s.querySelector('option[value]:not([value=""])').value; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await settle(join, 1400);
    const eqn = (await states(join)).r0;
    ok(/\u2192/.test(eqn) && !/->/.test(eqn), 'the phone\'s equation has the arrow (' + JSON.stringify(eqn) + ')');
  },
  watchKey: 'r2'
});
