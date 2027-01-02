// smoke-remote.mjs — 147's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/lab-bench/test/smoke-remote.mjs      (npm run test:lab-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11930. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '147', file: '147-virtual-lab-bench.html', port: 11930, title: 'Virtual Lab Bench', hasGate: true,
  labels: ['Now showing', 'True value', 'Accepted range', 'Worked out', 'Smallest division', 'Reveals so far'],
  noLoop: true, noVeil: true, noRun: true, cmds: ['next', 'show-value', 'preset', 'ask', 'reveal'], refuseCmds: ['next', 'show-value'],
  extras: [
    { cmd: 'next', label: 'New reading', before: (h) => h.evaluate(() => window.lb.state.no), check: async (h, b) => (await h.evaluate(() => window.lb.state.no)) !== b },
    { cmd: 'show-value', label: 'Reveal the value', check: async (h) => (await h.evaluate(() => window.lb.state.revealed)) === true }
  ],
  drive: () => window.lb.newReading(),
  staleAct: () => window.lb.newReading(), staleCmd: 'show-value', unchanged: (h) => h.evaluate(() => JSON.stringify([window.lb.state.no, window.lb.state.revealed])),
  // the value is not on the phone until the board's own Reveal the value, and Reveal the value twice says so
  reasons: [{ setup: () => window.lb.reveal(), cmd: 'show-value', says: 'already on the board' }],
  custom: async ({ host, join, states, press, settle, ok }) => {
    await press(join, 'next');
    await settle(join, 1300);
    const v = await host.evaluate(() => { const r = window.lb.current(); return { text: r.text, range: r.rangeText, revealed: window.lb.state.revealed }; });
    const hid = JSON.stringify(await states(join));
    ok(v.revealed === false && v.text.length > 1, 'a new reading: the value is hidden on the board (' + v.text + ')');
    ok(!hid.includes(v.text) && !hid.includes(v.range), 'the phone has neither the true value nor the accepted range before the board\'s Reveal the value');
    await press(join, 'show-value');
    await settle(join, 1300);
    ok(JSON.stringify(await states(join)).includes(v.text), 'and has the value after it');
    await press(join, 'next');
    await settle(join, 900);
  },
  watchKey: 'r0'
});
