// smoke-remote.mjs — 103's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/punnett/test/smoke-remote.mjs      (npm run test:punnett-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11933. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '103', file: '103-punnett-square-lab.html', port: 11933, title: 'Punnett Square Lab', hasGate: true,
  labels: ['Expected genotypes', 'Expected in children', 'Offspring made', 'Observed phenotypes'],
  noLoop: true, noRun: true, cmds: ['make1', 'make20', 'make100', 'clear', 'grid', 'preset', 'ask', 'reveal'], refuseCmds: ['make1', 'make100', 'clear', 'grid'],
  extras: [
    // the OFFSPRING are counted, not the presses: Make 20 makes 20 (a copy that made 100 stayed green when only the presses were counted)
    { cmd: 'make20', label: 'Make 20', before: (h) => h.evaluate(() => window.pn.children().length), check: async (h, b) => (await h.evaluate(() => window.pn.children().length)) === b + 20 },
    { cmd: 'make1', label: 'Make 1', before: (h) => h.evaluate(() => window.pn.children().length), check: async (h, b) => (await h.evaluate(() => window.pn.children().length)) === b + 1 },
    { cmd: 'make100', label: 'Make 100', before: (h) => h.evaluate(() => window.pn.children().length), check: async (h, b) => (await h.evaluate(() => window.pn.children().length)) === b + 100 },
    { cmd: 'clear', label: 'Clear offspring', check: async (h) => (await h.evaluate(() => window.pn.state.draws.length)) === 0 }
  ],
  drive: () => { if (window.pn.make(1) === false) document.getElementById('clear').click(); },
  staleAct: () => { if (window.pn.make(1) === false) document.getElementById('clear').click(); }, staleCmd: 'make20', unchanged: (h) => h.evaluate(() => window.pn.state.draws.length),
  list: { cmd: 'preset', sel: '#preset', label: 'Start from', resets: false },
  // Clear with no offspring does nothing and says why
  reasons: [{ setup: () => document.getElementById('clear').click(), cmd: 'clear', says: 'no offspring to clear' }],
  // an x-linked cross with the grid shown: genotypes in words, never run together ("XBXb"); the pedigree view hides the ratios on the board, so the phone shows them neither
  custom: async ({ host, join, states, settle, ok }) => {
    const was = await host.evaluate(() => { const s = window.pn.state; return { set: s.set, p1: s.p1, p2: s.p2 }; });
    await host.evaluate(() => { window.pn.applyPreset('x-carrier', true); });
    await settle(host, 400);
    // showing the grid opens the page's own question; the board's Reveal puts the ratios up (the phone has them only then)
    await host.evaluate(() => { document.getElementById('showGrid').click(); window.gate.reveal(); });
    await settle(join, 1500);
    const sq = await states(join);
    ok(/X with B/.test(sq.r0) && !/X[Bb]X|X[Bb]Y|[Bb]Y/.test(sq.r0), 'x-linked: the phone says the genotypes in words, not run together (' + JSON.stringify(sq.r0) + ')');
    ok(/\d/.test(sq.r1) && sq.r1 !== 'Not shown in the pedigree view', 'and the square view has the ratios');
    await host.evaluate(() => document.querySelector('[data-sim-control="view"] input[value="pedigree"]').click());
    await settle(join, 1500);
    const hid = await host.evaluate(() => getComputedStyle(document.getElementById('outHolder')).display);
    const pd = await states(join);
    ok(hid === 'none', 'the pedigree view hides the ratios on the board');
    ok(['r0', 'r1', 'r2', 'r3'].every(k => pd[k] === 'Not shown in the pedigree view'), 'and the phone shows none of them (' + JSON.stringify([pd.r0, pd.r1]) + ')');
    await host.evaluate((w) => { document.querySelector('[data-sim-control="view"] input[value="square"]').click(); window.pn.setCross({ set: w.set, p1: w.p1, p2: w.p2, filled: false }, ''); }, was);
    await host.evaluate(() => window.gate.close());
    await settle(join, 1200);
  },
  watchKey: 'r2'
});
