// smoke-remote.mjs — 142's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/seasons-and-tilt/test/smoke-remote.mjs      (npm run test:seasons-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11925. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '142', file: '142-seasons-and-tilt.html', port: 11925, title: 'Seasons and Tilt', hasGate: true,
  labels: ['Date', 'Season', 'Hours of daylight', 'Noon Sun height', 'Sunlight per square metre', 'Earth to Sun'],
  noList: true, cmds: ['play', 'step', 'reset', 'ask', 'reveal']
});
