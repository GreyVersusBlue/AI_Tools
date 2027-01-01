// smoke-remote.mjs — 095's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/cycle-stepper/test/smoke-remote.mjs      (npm run test:cycle-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11931. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '095', file: '095-cycle-stepper.html', port: 11931, title: 'Cycle Stepper', hasGate: true,
  labels: ['Step', 'Process', 'From and to', 'Driven by'],
  noReset: true, holdPlay: true, cmds: ['play', 'step', 'previous', 'show-all', 'select-show', 'ask', 'reveal'],
  list: { cmd: 'select-show', sel: '#preset', label: 'Show', resets: false }
});
