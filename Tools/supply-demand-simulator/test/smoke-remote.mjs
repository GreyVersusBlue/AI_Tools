// smoke-remote.mjs — 145's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/supply-demand-simulator/test/smoke-remote.mjs      (npm run test:supply-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11926. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '145', file: '145-supply-and-demand.html', port: 11926, title: 'Supply and Demand', hasGate: true,
  labels: ['Equilibrium price', 'Equilibrium quantity', 'It started at', 'Price control', 'Shortage or surplus', 'Bought and sold'],
  noLoop: true, noVeil: true, askId: 'nextCard', noRun: true, askLabel: 'Next card', cmds: ['show', 'undo', 'reset', 'ask', 'reveal'], noList: true, refuseCmds: ['undo', 'reset'],
  extras: [
    { cmd: 'reset', label: 'Reset', before: (h) => h.evaluate(() => { window.sd.shiftBy('demand', 1); return JSON.stringify(window.sd.state.market); }),
      check: async (h, b) => b === undefined || (await h.evaluate(() => JSON.stringify(window.sd.state.market))) !== b },
    { cmd: 'undo', label: 'Undo', before: (h) => h.evaluate(() => { window.sd.shiftBy('supply', 1); return JSON.stringify(window.sd.state.market); }),
      check: async (h, b) => b === undefined || (await h.evaluate(() => JSON.stringify(window.sd.state.market))) !== b },
    { cmd: 'show', label: 'Show a card', check: async (h) => (await h.evaluate(() => window.gate.open)) !== null }
  ],
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; if (window.__i === 2) { window.sd.shiftBy('supply', -1); window.sd.shiftBy('supply', -1); } else window.sd.shiftBy('supply', 1); },
  staleAct: () => window.sd.shiftBy('demand', 1), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => JSON.stringify(window.sd.state.market)),
  // Undo with nothing to undo does nothing and says why
  reasons: [{ setup: () => document.getElementById('reset').click(), cmd: 'undo', says: 'nothing to undo' }],
  watchKey: 'r0'
});
