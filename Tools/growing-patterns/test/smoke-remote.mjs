// smoke-remote.mjs — 160's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/growing-patterns/test/smoke-remote.mjs      (npm run test:patterns-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11937. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '160', file: '160-growing-patterns.html', port: 11937, title: 'Growing Patterns',
  labels: ['Mode', 'Reading 1', 'Reading 2', 'Reading 3', 'Reading 4', 'Reading 5'],
  hasGate: false, noLoop: true, noRun: true, noList: true,
  cmds: ['mode', 'reset', 'select-pattern', 'reveal-next', 'hide-last', 'table', 'rule', 'graph', 'prev-problem', 'next-problem', 'answer'],
  selects: [{ id: 'pattern', label: 'Pattern', sel: '#patSel', before: () => window.gp.setTab('explore') }],
  extras: [
    { cmd: 'reveal-next', label: 'Reveal next figure', before: (h) => h.evaluate(() => { window.gp.setTab('explore'); return window.gp.state.ex.shown; }), check: async (h, b) => (await h.evaluate(() => window.gp.state.ex.shown)) === b + 1 },
    { cmd: 'hide-last', label: 'Hide the last figure', before: (h) => h.evaluate(() => window.gp.state.ex.shown), check: async (h, b) => (await h.evaluate(() => window.gp.state.ex.shown)) === b - 1 },
    { cmd: 'table', label: 'Show or hide the table', check: async (h) => (await h.evaluate(() => window.gp.state.ex.table)) === true },
    { cmd: 'rule', label: 'Show or hide the rule', check: async (h) => (await h.evaluate(() => window.gp.state.ex.rule)) === true },
    { cmd: 'graph', label: 'Show or hide the graph', check: async (h) => (await h.evaluate(() => window.gp.state.ex.graph)) === true },
    { cmd: 'mode', label: 'Mode', arg: 'Worksheet', check: async (h) => (await h.evaluate(() => window.gp.state.tab)) === 'worksheet' },
    { cmd: 'next-problem', label: 'Next problem', before: (h) => h.evaluate(() => window.gp.state.ws.index), check: async (h, b) => (await h.evaluate(() => window.gp.state.ws.index)) === b + 1 },
    { cmd: 'prev-problem', label: 'Previous problem', before: (h) => h.evaluate(() => window.gp.state.ws.index), check: async (h, b) => (await h.evaluate(() => window.gp.state.ws.index)) === b - 1 },
    { cmd: 'answer', label: 'Show or hide the answer', check: async (h) => (await h.evaluate(() => window.gp.state.ws.showAnswer)) === true },
    { cmd: 'reset', label: 'Reset', check: async (h) => (await h.evaluate(() => [window.gp.state.ws.index, window.gp.state.ws.showAnswer, window.gp.state.ex.shown])).join() === '1,false,3' }
  ],
  // the worksheet's answer stays "hidden" on the phone until the board shows it (read the key from a second page that shows it)
  custom: async ({ browser, BASE, BOARD, host, join, states, press, settle, ok, prepPage }) => {
    const p2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await p2.goto(BOARD, { waitUntil: 'networkidle' });
    await p2.evaluate(() => { document.getElementById('tab-worksheet').click(); const i = document.querySelector('[data-sim-control="showAnswer"] input'); if (!i.checked) i.click(); });
    const key = await p2.evaluate(() => document.querySelector('#wsOuts [data-sim-readout="answer"] [data-sim-part="value"]').textContent);
    await p2.context().close();
    await host.evaluate(() => { window.gp.setTab('explore'); document.getElementById('reset').click(); document.getElementById('tab-worksheet').click(); });
    await settle(join, 1400);
    const hid = await states(join);
    ok(key.length > 2 && key !== 'hidden' && !JSON.stringify(hid).includes(key), 'the worksheet answer (' + key + ') is not on the phone while the board hides it');
    ok(Object.values(hid).some(v => /Answer: hidden/.test(v)), 'the phone says "Answer: hidden" as the board does');
    // explore: the phone knows how many figures are shown and whether the table, the rule and the graph are, never what they say
    await host.evaluate(() => { document.getElementById('tab-explore').click(); });
    await settle(join, 1400);
    const ex = await states(join);
    ok(/Figures shown: 3 of 6/.test(JSON.stringify(ex)) && /Rule: hidden/.test(JSON.stringify(ex)), 'in the explorer the phone says three figures are shown and the rule is hidden');
    await host.evaluate(() => { document.getElementById('tab-worksheet').click(); });
    await settle(join, 1000);
    await press(join, 'answer');
    await settle(join, 1400);
    ok(JSON.stringify(await states(join)).includes(key), 'once the board shows the answer the phone has it');
    await press(join, 'answer');
  },
  drive: () => { document.getElementById('tab-explore').click(); const s = document.getElementById('patSel'); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); },
  staleAct: () => document.getElementById(window.gp.state.tab === 'worksheet' ? 'tab-explore' : 'tab-worksheet').click(), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => window.gp.state.tab),
  // a press for another mode says so; All six figures are shown is said when they are
  reasons: [
    { setup: () => document.getElementById('tab-worksheet').click(), cmd: 'select-pattern', arg: 'Tall columns', says: 'Explorer mode' },
    { setup: () => document.getElementById('tab-worksheet').click(), cmd: 'reveal-next', says: 'Explorer mode' },
    { setup: () => document.getElementById('tab-explore').click(), cmd: 'next-problem', says: 'Worksheet mode' },
    { setup: () => { document.getElementById('tab-explore').click(); while (window.gp.state.ex.shown < 6) window.gp.change('revealNext'); }, cmd: 'reveal-next', says: 'All six figures are shown' },
    { setup: () => { window.gp.setTab('explore'); document.getElementById('reset').click(); document.getElementById('tab-worksheet').click(); }, cmd: 'prev-problem', says: 'first problem' },
    // the board's + is not off on the last problem (it does nothing there): the phone says so, not Done
    { setup: () => { window.gp.setTab('explore'); document.getElementById('reset').click(); document.getElementById('tab-worksheet').click(); const b = document.querySelector('[data-sim-control="index"] [data-sim-part="plus"]'); for (let i = 0; i < 14; i++) b.click(); }, cmd: 'next-problem', says: 'last problem' }
  ],
  watchKey: 'r1'
});
