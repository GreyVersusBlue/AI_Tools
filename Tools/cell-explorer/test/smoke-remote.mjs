// smoke-remote.mjs — 104's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/cell-explorer/test/smoke-remote.mjs      (npm run test:cell-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11932. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '104', file: '104-cell-explorer.html', port: 11932, title: 'Cell Explorer', hasGate: true,
  labels: ['Showing', 'Selected', 'Found in', 'Parts shown'],
  noLoop: true, noRun: true, cmds: ['quiz-next', 'quiz-name', 'quiz-job', 'quiz-new', 'select-show', 'ask', 'reveal'], refuseCmds: ['quiz-next', 'quiz-name', 'quiz-job', 'quiz-new'],
  list: { cmd: 'select-show', sel: '#preset', label: 'Show', resets: false },
  extras: [
    { cmd: 'quiz-next', label: 'Next organelle', before: (h) => h.evaluate(() => { window.ce.setType('animal', 'quiet'); window.ce.setQuiz(true, 'quiet'); return window.ce.state.qi; }),
      check: async (h, b) => (await h.evaluate(() => window.ce.state.qi)) !== b },
    { cmd: 'quiz-name', label: 'Show name', check: async (h) => (await h.evaluate(() => window.ce.state.shownName)) === true },
    { cmd: 'quiz-job', label: 'Show job', check: async (h) => (await h.evaluate(() => window.ce.state.shownJob)) === true },
    { cmd: 'quiz-new', label: 'New order', before: (h) => h.evaluate(() => window.ce.state.seed), check: async (h, b) => (await h.evaluate(() => window.ce.state.seed)) !== b }
  ],
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; window.ce.setType(['animal', 'plant', 'bacterium'][window.__i], 'quiet'); },
  staleAct: () => window.ce.setType(window.ce.state.type === 'plant' ? 'bacterium' : 'plant', 'quiet'), staleCmd: 'quiz-next', unchanged: (h) => h.evaluate(() => JSON.stringify([window.ce.state.type, window.ce.state.qi, window.ce.state.quiz])),
  // Show name outside a quiz does nothing and says why; the reason of a Reveal refused just before must not stay
  reasons: [{ setup: () => window.ce.setQuiz(false, 'quiet'), before: ['reveal'], cmd: 'quiz-name', says: 'quiz is off', not: 'no question to reveal' }],
  // the quiz names the highlighted part only when the board's Show name does: before it the phone has a question mark, not the name
  custom: async ({ host, join, states, press, settle, ok }) => {
    await host.evaluate(() => { window.ce.setType('animal', 'quiet'); window.ce.setQuiz(true, 'quiet'); });
    await settle(join, 1000);
    await press(join, 'quiz-new'); await press(join, 'quiz-next');
    await settle(join, 1300);
    const before = JSON.stringify(await states(join));
    await press(join, 'quiz-name');
    await settle(join, 1300);
    const name = await host.evaluate(() => document.querySelector('[data-sim-readout="part"] [data-sim-part="value"]').textContent);
    const after = JSON.stringify(await states(join));
    ok(name.length > 2 && name !== '?', 'the board shows the part\'s name after Show name (' + name + ')');
    ok(!before.toLowerCase().includes(name.toLowerCase()), 'the phone does not name the quiz part before Show name');
    ok(after.toLowerCase().includes(name.toLowerCase()), 'and names it after the board\'s Show name');
    await host.evaluate(() => window.ce.setQuiz(false, 'quiet'));
    await settle(join, 900);
  },
  watchKey: 'r0'
});
