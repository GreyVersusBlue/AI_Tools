// smoke-remote.mjs — 139's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/states-of-matter/test/smoke-remote.mjs      (npm run test:matter-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11923. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '139', file: '139-states-of-matter.html', port: 11923, title: 'States of Matter', hasGate: true,
  labels: ['Temperature', 'State', 'Energy added', 'Fraction', 'Average particle speed'],
  // the questions leave a setup (cooling steam) whose run ends at once: put the sample back to ice for the checks that run the sim
  runnable: () => { const s = document.getElementById('preset'); s.value = 'ice'; s.dispatchEvent(new Event('change', { bubbles: true })); }
});
