// smoke-remote.mjs — 159's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/angle-relationships/test/smoke-remote.mjs      (npm run test:angles-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11936. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '159', file: '159-angle-relationships.html', port: 11936, title: 'Angle Relationships',
  labels: ['Mode', 'Reading 1', 'Reading 2', 'Reading 3', 'Reading 4'],
  hasGate: false, noLoop: true, noRun: true, noList: true, cmds: ['mode', 'reset', 'select-kind', 'prev-pair', 'next-pair', 'prev-problem', 'next-problem', 'answer'],
  selects: [{ id: 'kind', label: 'Kind of angle pair', sel: '#kindSel', before: () => window.ar.setTab('lines') }],
  extras: [
    { cmd: 'next-pair', label: 'Next pair', before: (h) => h.evaluate(() => { window.ar.setTab('lines'); window.ar.setLines({ kind: 'corresponding', which: 1 }); return window.ar.state.lines.which; }), check: async (h, b) => (await h.evaluate(() => window.ar.state.lines.which)) !== b },
    { cmd: 'prev-pair', label: 'Previous pair', before: (h) => h.evaluate(() => window.ar.state.lines.which), check: async (h, b) => (await h.evaluate(() => window.ar.state.lines.which)) !== b },
    { cmd: 'mode', label: 'Mode', arg: 'Worksheet', check: async (h) => (await h.evaluate(() => window.ar.state.tab)) === 'worksheet' },
    { cmd: 'next-problem', label: 'Next problem', before: (h) => h.evaluate(() => window.ar.state.ws.index), check: async (h, b) => (await h.evaluate(() => window.ar.state.ws.index)) === b + 1 },
    { cmd: 'prev-problem', label: 'Previous problem', before: (h) => h.evaluate(() => window.ar.state.ws.index), check: async (h, b) => (await h.evaluate(() => window.ar.state.ws.index)) === b - 1 },
    { cmd: 'answer', label: 'Show or hide the answer', check: async (h) => (await h.evaluate(() => window.ar.state.ws.showAnswer)) === true },
    { cmd: 'reset', label: 'Reset', check: async (h) => (await h.evaluate(() => [window.ar.state.ws.index, window.ar.state.ws.showAnswer])).join() === '1,false' }
  ],
  // the worksheet's answer stays "hidden" on the phone until the board shows it (read the key from a second page that shows it)
  custom: async ({ browser, BASE, BOARD, host, join, states, press, settle, ok, prepPage }) => {
    const p2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await p2.goto(BOARD, { waitUntil: 'networkidle' });
    await p2.evaluate(() => { document.getElementById('tab-worksheet').click(); const i = document.querySelector('[data-sim-control="showAnswer"] input'); if (!i.checked) i.click(); });
    const key = await p2.evaluate(() => document.querySelector('#wsOuts [data-sim-readout="answer"] [data-sim-part="value"]').textContent);
    await p2.context().close();
    await host.evaluate(() => { window.ar.reset(); document.getElementById('tab-worksheet').click(); });
    await settle(join, 1400);
    const hid = await states(join);
    ok(key.length > 2 && key !== 'hidden' && !JSON.stringify(hid).includes(key), 'the worksheet answer (' + key + ') is not on the phone while the board hides it');
    ok(Object.values(hid).some(v => /Answer: hidden/.test(v)), 'the phone says "Answer: hidden" as the board does');
    await press(join, 'answer');
    await settle(join, 1400);
    ok(JSON.stringify(await states(join)).includes(key), 'once the board shows the answer the phone has it');
    await press(join, 'answer');
  },
  drive: () => { window.__i = ((window.__i || 0) + 1) % 3; document.getElementById(['tab-lines', 'tab-add', 'tab-triangle'][window.__i]).click(); },
  staleAct: () => document.getElementById(window.ar.state.tab === 'add' ? 'tab-triangle' : 'tab-add').click(), staleCmd: 'reset', unchanged: (h) => h.evaluate(() => window.ar.state.tab),
  // a press for another mode says so (the kind of pair, the pairs, the worksheet); a pair button that is off says its own reason
  reasons: [
    { setup: () => document.getElementById('tab-triangle').click(), cmd: 'select-kind', arg: 'Corresponding', says: 'Parallel lines mode' },
    { setup: () => document.getElementById('tab-triangle').click(), cmd: 'next-pair', says: 'Parallel lines mode' },
    { setup: () => document.getElementById('tab-lines').click(), cmd: 'next-problem', says: 'Worksheet mode' },
    { setup: () => { window.ar.setTab('lines'); window.ar.setLines({ kind: 'none', which: 1 }); }, cmd: 'next-pair', says: 'Pick a kind of pair first' },
    { setup: () => { window.ar.reset(); document.getElementById('tab-worksheet').click(); }, cmd: 'prev-problem', says: 'first problem' },
    // the board's + is not off on the last problem (it does nothing there): the phone says so, not Done
    { setup: () => { window.ar.reset(); document.getElementById('tab-worksheet').click(); const b = document.querySelector('[data-sim-control="index"] [data-sim-part="plus"]'); for (let i = 0; i < 14; i++) b.click(); }, cmd: 'next-problem', says: 'last problem' }
  ],
  watchKey: 'r0'
});
