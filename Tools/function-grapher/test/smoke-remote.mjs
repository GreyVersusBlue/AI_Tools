// smoke-remote.mjs — 156's phone remote (WS02 part (c), AI-512 fix pass 1): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, pushes at most twice a second, fullscreen, Escape, the open card at 1024x768 and 360 px, axe). Two real Chromium pages
// paired over WebRTC: the page as the board, Tools/remote/remote.html as the phone. A real phone has not been tried.
// 156 has no question gate: "Match my graph" is the game, and its hidden target is what must not reach the phone before the board shows it
// (its equation, family and numbers). The suite reads the target from the board and looks for it in everything the phone is sent.
//   node Tools/function-grapher/test/smoke-remote.mjs      (npm run test:grapher-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11938. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '156', file: '156-function-grapher.html', port: 11938, title: 'Function Families Grapher',
  labels: ['Match my graph', 'Function family', 'Your equation', 'a, h and k'],
  hasGate: false, noLoop: true, noRun: true, noList: true, cmds: ['new-target', 'reveal-target', 'end', 'reset', 'select-family'],
  selects: [{ id: 'family', label: 'Function family', sel: '#family' }],
  extras: [
    { cmd: 'new-target', label: 'New target', before: (h) => h.evaluate(() => (window.fg.state.ch ? window.fg.state.ch.seed : 0)), check: async (h, b) => (await h.evaluate(() => window.fg.state.ch && window.fg.state.ch.state === 'run' && window.fg.state.ch.seed)) !== b },
    { cmd: 'reveal-target', label: 'Reveal the target', check: async (h) => (await h.evaluate(() => window.fg.state.ch && window.fg.state.ch.state)) === 'revealed' },
    { cmd: 'end', label: 'End the challenge', check: async (h) => (await h.evaluate(() => window.fg.state.ch)) === null },
    { cmd: 'reset', label: 'Reset', before: (h) => h.evaluate(() => { window.fg.set({ family: 'cubic', a: 2, h: 3, k: 1 }); return 1; }), check: async (h) => (await h.evaluate(() => [window.fg.state.p.family, window.fg.state.p.a, window.fg.state.p.h, window.fg.state.p.k].join())) === 'quadratic,1,1,-4' }
  ],
  // a press with nothing behind it says so: no target to reveal or end, a target already shown
  reasons: [
    { setup: () => document.getElementById('reset').click(), cmd: 'reveal-target', says: 'no target to reveal' },
    { setup: () => document.getElementById('reset').click(), cmd: 'end', says: 'no target to end' },
    { setup: () => { document.getElementById('chNew').click(); document.getElementById('chReveal').click(); }, cmd: 'reveal-target', says: 'already shown', after: () => document.getElementById('reset').click() }
  ],
  // the hidden target: its equation is not on the phone until the board shows it (a New target from the phone, then the board's own Reveal)
  custom: async ({ host, join, states, press, settle, ok }) => {
    await host.evaluate(() => document.getElementById('reset').click());
    await settle(join, 1100);
    await press(join, 'new-target');
    await settle(join, 1400);
    const t = await host.evaluate(() => { const F = window.FuncGrapher, c = window.fg.state.ch; return { eq: F.equationText(c.target), own: F.equationText(window.fg.state.p) }; });
    const hid = await states(join);
    const all = JSON.stringify(hid);
    ok(t.eq.length > 4 && t.eq !== t.own, 'the target is drawn and is not the class\'s own graph (' + t.eq + ')');
    ok(!all.includes(t.eq), 'while the target is hidden its equation is not on the phone');
    ok(hid.r0 === 'A target is drawn and its equation is hidden' && /Hidden on the board/.test(hid.r2), 'the phone says a target is drawn and hides the class\'s own equation, as the board does');
    await host.evaluate(() => document.getElementById('chReveal').click());
    await settle(join, 1400);
    ok(JSON.stringify(await states(join)).includes(t.eq), 'once the board reveals it the phone has the target\'s equation');
    await press(join, 'end');
    await settle(join, 900);
  },
  drive: () => { window.__i = ((window.__i || 0) + 1) % 5; window.fg.set({ family: 'quadratic', a: 1, h: window.__i, k: 0 }); },
  staleAct: () => window.fg.set({ family: 'cubic', a: 2, h: 0, k: 0 }), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => JSON.stringify(window.fg.state.p)),
  watchKey: 'r3'
});
