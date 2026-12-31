// smoke-remote.mjs — 126's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried. The drop is not a Play: the pad is Drop, Next object, Reset (the page's own buttons).
//   node Tools/density-buoyancy/test/smoke-remote.mjs      (npm run test:density-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11920. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

const state = (host) => host.evaluate(() => JSON.stringify([window.db.sim.phase, window.db.state.mat, window.db.state.liquid]));
await runRemoteSuite({
  tag: '126', file: '126-density-buoyancy.html', port: 11920, title: 'Density and Buoyancy', hasGate: true,
  noRun: true, cmds: ['drop', 'next', 'reset', 'preset', 'ask', 'reveal'], refuseCmds: ['drop', 'next', 'reset'],
  labels: ['Mass', 'Volume', 'Object density = mass ÷ volume', 'Liquid density', 'Result', 'Under the surface'],
  extras: [
    { cmd: 'next', label: 'Next object', before: (h) => h.evaluate(() => window.db.state.mat), check: async (h, b) => (await h.evaluate(() => window.db.state.mat)) !== b },
    { cmd: 'drop', label: 'Drop', check: async (h) => (await h.evaluate(() => window.db.sim.phase)) !== 'ready' },
    { cmd: 'reset', label: 'Reset', check: async (h) => (await h.evaluate(() => window.db.sim.phase)) === 'ready' }
  ],
  drive: () => document.getElementById('next').click(),
  staleAct: () => document.getElementById('next').click(), staleCmd: 'drop', unchanged: state,
  watchKey: 'r2'
});
