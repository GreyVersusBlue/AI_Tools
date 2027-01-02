// smoke-remote.mjs — 127's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/plate-boundaries/test/smoke-remote.mjs      (npm run test:plate-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11921. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '127', file: '127-plate-boundaries.html', port: 11921, title: 'Plate Boundaries', hasGate: true,
  labels: ['Boundary', 'Time elapsed', 'Distance the plates have moved', 'Landforms now', 'A real place', 'Volcanic arc from the trench'],
  cmds: ['play', 'step', 'reset', 'select-boundary', 'preset', 'ask', 'reveal'],
  selects: [{ id: 'boundary', label: 'Boundary', sel: '#boundary' }]
});
