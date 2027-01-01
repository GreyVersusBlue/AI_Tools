// smoke-remote.mjs — 149's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/circuit-builder/test/smoke-remote.mjs      (npm run test:circuit-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11929. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '149', file: '149-circuit-builder.html', port: 11929, title: 'Circuit Builder', hasGate: true,
  labels: ['Battery current', 'Total power', 'Equivalent resistance', 'Selected part', 'Voltage', 'Current'],
  noStep: true, autoplay: true, minAsking: 10, cmds: ['play', 'reset', 'select-circuit', 'ask', 'reveal'], askId: 'predict',
  list: { cmd: 'select-circuit', sel: '#circuit', label: 'Circuit', resets: false },
  resetIs: (h) => h.evaluate(() => window.cb.state.preset === 'series'),
  // the less-motion reason goes when the device no longer asks for less motion
  // the Circuit menu's "My own circuit" (there once the board was changed, or a question set one up): choosing it again once left no circuit at all and threw "reading 'parts'"
  custom: async ({ host, ok }) => {
    const r = await host.evaluate(async () => {
      const errs = []; const on = (e) => errs.push(String(e.message)); window.addEventListener('error', on);
      window.gate.show('removed'); window.gate.close();        // the board now holds a circuit of its own, "own" is in the menu
      const pick = document.getElementById('circuit');
      const had = !!pick.querySelector('option[value="own"]');
      const before = JSON.stringify(window.cb.state.net);
      pick.value = 'own'; pick.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 100));
      window.removeEventListener('error', on);
      const out = { had, errs, kept: JSON.stringify(window.cb.state.net) === before, net: !!window.cb.state.net };
      document.getElementById('reset').click();
      return out;
    });
    ok(r.had, 'the menu has "My own circuit" once the board is the teacher\'s own');
    ok(r.errs.length === 0 && r.net && r.kept, 'choosing "My own circuit" again changes nothing and throws nothing (' + JSON.stringify(r.errs) + ')');
  },
  reasons: [
    { setup: () => { window.loop.pause('user'); SimKit.motion._force(true); }, cmd: 'play', says: 'less motion', after: () => SimKit.motion._force(false), gone: true }
  ]
});
