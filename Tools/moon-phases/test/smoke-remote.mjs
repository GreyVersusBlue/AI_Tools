// smoke-remote.mjs — 102's phone remote (WS02, AI-491): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/moon-phases/test/smoke-remote.mjs      (npm run test:moon-phases-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11474. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '102', file: '102-moon-phases.html', port: 11474, title: 'Moon Phases and Eclipses', hasGate: true, noReset: true,
  labels: ['Phase', 'Lit part we see', 'Orbit angle from the Sun', 'Day of the cycle', 'Rise and set', 'Eclipse']
});
