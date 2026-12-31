// smoke-remote.mjs — 103's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/punnett-square-lab/test/smoke-remote.mjs      (npm run test:punnett-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11933. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '103', file: '103-punnett-square-lab.html', port: 11933, title: 'Punnett Square Lab', hasGate: true,
  labels: ['Expected genotypes', 'Expected phenotypes', 'Offspring made', 'Observed phenotypes'],
  noLoop: true, noRun: true, cmds: ['make1', 'make20', 'make100', 'clear', 'grid', 'preset', 'ask', 'reveal'], refuseCmds: ['make1', 'make100', 'clear', 'grid'],
  extras: [
    { cmd: 'make20', label: 'Make 20', before: (h) => h.evaluate(() => window.pn.state.draws.length), check: async (h, b) => (await h.evaluate(() => window.pn.state.draws.length)) === b + 1 },
    { cmd: 'make1', label: 'Make 1', before: (h) => h.evaluate(() => window.pn.state.draws.length), check: async (h, b) => (await h.evaluate(() => window.pn.state.draws.length)) === b + 1 },
    { cmd: 'make100', label: 'Make 100', before: (h) => h.evaluate(() => window.pn.state.draws.length), check: async (h, b) => (await h.evaluate(() => window.pn.state.draws.length)) === b + 1 },
    { cmd: 'clear', label: 'Clear offspring', check: async (h) => (await h.evaluate(() => window.pn.state.draws.length)) === 0 }
  ],
  drive: () => { if (window.pn.make(1) === false) document.getElementById('clear').click(); },
  staleAct: () => { if (window.pn.make(1) === false) document.getElementById('clear').click(); }, staleCmd: 'make20', unchanged: (h) => h.evaluate(() => window.pn.state.draws.length),
  list: { cmd: 'preset', sel: '#preset', label: 'Start from', resets: false },
  watchKey: 'r2'
});
