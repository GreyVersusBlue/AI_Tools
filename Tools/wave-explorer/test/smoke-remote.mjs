// smoke-remote.mjs — 114's phone remote (WS02, AI-491): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/wave-explorer/test/smoke-remote.mjs      (npm run test:wave-explorer-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11475. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '114', file: '114-wave-explorer.html', port: 11475, title: 'Wave Explorer', hasGate: true,
  labels: ['Wavelength', 'Frequency', 'Period (time for one cycle)', 'Wave speed v = f \u00d7 \u03bb', 'Amplitude', 'Relative energy (at the same frequency)']
});
