// smoke-sim-remote.mjs — SimKit.remote on the pendulum fixture (WS02, AI-491, part (a)): the shared remote suite
// (_sim-remote-suite.mjs, which says what it holds) run on Tools/sim-kit/test/fixture-pendulum.html.
//   node Tools/sim-kit/test/smoke-sim-remote.mjs      (npm run test:sim-remote)
//   SHOTS_DIR=<folder> node ...                       also saves the screenshots
// Port 11470. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from './_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: 'sim-kit fixture', file: 'sim-kit/test/fixture-pendulum.html', port: 11470, title: 'Pendulum', hasGate: true,
  labels: ['Length', 'Start angle', 'Time', 'Period (hidden by the question)']
});
