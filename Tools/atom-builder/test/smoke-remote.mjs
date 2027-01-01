// smoke-remote.mjs — 143's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/atom-builder/test/smoke-remote.mjs      (npm run test:atom-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11928. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '143', file: '143-atom-builder.html', port: 11928, title: 'Atom Builder', hasGate: true,
  labels: ['Element', 'Atomic number', 'Mass number', 'Charge', 'Electrons per shell', 'Valence electrons'],
  noLoop: true, noRun: true, cmds: ['preset', 'ask', 'reveal'], refuseCmds: [],
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; window.ab.preset(['h1', 'c12', 'na'][window.__i]); },
  staleAct: () => window.ab.preset('fe'), staleCmd: 'ask', unchanged: (h) => h.evaluate(() => String(window.gate.open)),
  watchKey: 'r0'
});
