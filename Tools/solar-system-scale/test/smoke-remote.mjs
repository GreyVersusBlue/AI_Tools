// smoke-remote.mjs — 128's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/solar-system-scale/test/smoke-remote.mjs      (npm run test:solar-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11922. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '128', file: '128-solar-system-scale.html', port: 11922, title: 'Solar System Scale', hasGate: true,
  labels: ['Highlighted planet', 'Distance from the Sun', 'Mean diameter', 'Orbital period (one year there)', 'Orbital speed (on the circle drawn here)', 'In the model'],
  cmds: ['play', 'step', 'reset', 'select-highlight', 'preset', 'ask', 'reveal'],
  selects: [{ id: 'highlight', label: 'Highlight a planet', sel: '#highlight' }]
});
