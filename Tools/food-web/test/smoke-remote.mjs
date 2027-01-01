// smoke-remote.mjs — 141's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/food-web/test/smoke-remote.mjs      (npm run test:food-web-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11924. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '141', file: '141-food-web.html', port: 11924, title: 'Food Web', hasGate: true,
  labels: ['Species', 'Selected', 'Taken out', 'Ripple'],
  noAskPlay: true, resetIs: async (h, s) => !s.running && (await h.evaluate(() => window.fw.state.removed.length)) === 0,
  cmds: ['play', 'step', 'reset', 'select-web', 'ask', 'reveal'],
  list: { cmd: 'select-web', sel: '#webSel', label: 'Web', resets: false },
  // the energy pyramid has no Play or Step: the phone says that, not "take a species out"
  reasons: [
    { setup: () => window.fw.setView('pyramid'), cmd: 'play', says: 'Play is off in the energy pyramid', not: 'Take a species out', after: () => window.fw.setView('web'), gone: true },
    { setup: () => window.fw.setView('pyramid'), cmd: 'step', says: 'Step is off in the energy pyramid', after: () => window.fw.setView('web'), gone: true },
    // the reason goes when it is no longer true: a species is out now
    { setup: () => { window.fw.setView('web'); window.fw.setRemoved([]); }, cmd: 'play', says: 'Take a species out', after: () => { window.fw.setWeb('ocean'); window.fw.setRemoved(['phytoplankton']); }, gone: true },
    // Step on the web with nothing out, or with the ripple settled, did nothing and said Done: it says why now
    { setup: () => { window.fw.setView('web'); window.fw.setRemoved([]); }, cmd: 'step', says: 'Take a species out', after: () => { window.fw.setWeb('ocean'); window.fw.setRemoved(['phytoplankton']); }, gone: true },
    { setup: () => { window.loop.pause('user'); window.fw.setWeb('ocean'); window.fw.setRemoved(['phytoplankton']); window.fw.state.shown = window.fw.result().rounds.length; window.fw.refresh(); }, cmd: 'step', says: 'settled', after: () => window.fw.setRemoved([]), gone: true }
  ],
  // Play does nothing until a species is taken out (the board says so): the suite takes out the ocean's phytoplankton, whose ripple is
  // the longest the pages has (4 rounds of 1.2 s), so a press of Pause still finds it running
  prep: () => {
    const f = window.fw;
    if (f.state.view !== 'web') f.setView('web');         // a question may leave the energy pyramid, where the ripple is not
    if (f.state.removed.length && f.result().rounds.length >= 4) return;
    f.setWeb('ocean'); f.setRemoved(['phytoplankton']);
  }
});
