// smoke-remote.mjs — 148's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/ray-box/test/smoke-remote.mjs      (npm run test:light-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11927. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '148', file: '148-light-and-mirrors.html', port: 11927, title: 'Light and Mirrors', hasGate: true,
  labels: ['Angle of incidence', 'Angle of reflection', 'Angle of refraction', 'n1 (coming from)', 'n2 (going into)', 'Critical angle'],
  noLoop: true, noRun: true, cmds: ['reset', 'preset', 'ask', 'reveal'], refuseCmds: ['reset'],
  extras: [
    { cmd: 'reset', label: 'Reset', before: (h) => h.evaluate(() => { window.rb.setAngle(40); return window.rb.state.angle; }),
      check: async (h, b) => b === undefined || (await h.evaluate(() => window.rb.state.angle)) !== b }
  ],
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; window.rb.setAngle(25 + 15 * window.__i); },
  staleAct: () => window.rb.setAngle(70), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => JSON.stringify(window.rb.state)),
  watchKey: 'r0'
});
