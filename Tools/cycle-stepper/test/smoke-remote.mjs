// smoke-remote.mjs — 095's phone remote (WS02 part (c), AI-512): SimKit.remote, the card under the sim, run through the shared suite
// Tools/sim-kit/test/_sim-remote-suite.mjs, which says what it holds (a closed card that starts nothing, the pad, stale presses
// refused, no answer or hidden readout on the phone before the board's own Reveal, pushes at most twice a second, fullscreen, Escape,
// the open card at 1024x768 and 360 px, axe). Two real Chromium pages paired over WebRTC: the page as the board, Tools/remote/remote.html
// as the phone. A real phone has not been tried.
//   node Tools/cycle-stepper/test/smoke-remote.mjs      (npm run test:cycle-remote)
//   SHOTS_DIR=<folder> node ...               also saves the screenshots
// Port 11931. Run it also under DejaVu: FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf
import { runRemoteSuite } from '../../sim-kit/test/_sim-remote-suite.mjs';

await runRemoteSuite({
  tag: '095', file: '095-cycle-stepper.html', port: 11931, title: 'Cycle Stepper', hasGate: true,
  labels: ['Step', 'Process', 'From and to', 'Driven by'],
  noReset: true, holdPlay: true,
  // the board's own Next (button, '.', Right arrow) would draw the answer's arrow just as Play did: it waits too, and so does whatever else would land on
  // that step (Previous all the way round, Reset's key, choosing the cycle again); the steps that show nothing the veil hides still move
  // a question of the teacher's own (no arrow answers it): opening it and revealing it threw "reading 'step'" (PROMPTS.custom is not there)
  custom: async ({ host, ok, eq }) => {
    const r = await host.evaluate(() => {
      const out = { errs: [] };
      try { window.gate.close(); window.gate.addCustom({ question: 'Which arrow would you draw first?', choices: ['This one', 'That one'], answer: 0, explain: 'Because.' }); } catch (e) { out.errs.push('add ' + e.message); }
      const i0 = window.cy.state.index;
      try { window.gate.show('custom'); } catch (e) { out.errs.push('show ' + e.message); }
      out.open = window.gate.open; out.stayed = window.cy.state.index === i0;
      try { window.gate.reveal(); } catch (e) { out.errs.push('reveal ' + e.message); }
      out.revealed = window.gate.revealed;
      try { window.gate.close(); window.gate.removeCustom(); } catch (e) { out.errs.push('close ' + e.message); }
      return out;
    });
    eq(r.errs, [], 'the teacher\'s own question opens and reveals without an error');
    ok(r.open === 'custom' && r.revealed === true, 'and it is the question that is open, then revealed (' + r.open + ')');
    ok(r.stayed, 'the picture stays where it was for a question no arrow answers');
  },
  holdNext: async ({ host, pic, settle, ok, eq, i }) => {
    const at = () => host.evaluate(() => { const P = window.CycleData.PROMPTS[window.gate.open]; return P ? window.cy.cycle().order.indexOf(P.step) : -1; });
    const a = await at();
    const idx = () => host.evaluate(() => window.cy.state.index);
    ok(a >= 0, `question ${i + 1}: the question is about a step (${a})`);
    const n = await host.evaluate(() => window.CycleData.steps(window.cy.cycle()).length);
    const p0 = await pic(), i0 = await idx();
    const blur = () => host.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await host.evaluate(() => document.getElementById('next').click());
    await blur(); await host.keyboard.press('.');
    await blur(); await host.keyboard.press('ArrowRight');
    await settle(host, 250);
    eq([await idx(), (await pic()) === p0], [i0, true], `question ${i + 1}: Next (button, '.', Right arrow) waits: the step and the picture are as they were`);
    eq(await host.evaluate(() => document.getElementById('next').getAttribute('aria-disabled')), (i0 + 1) % n === a ? 'true' : null, `question ${i + 1}: the Next button says it is held when it would land on the answer`);
    // Previous all the way round, by the button, ',' and Left arrow: never on the answer
    let hit = 0;
    for (let k = 0; k < n + 1; k++) {
      if (k % 3 === 0) await host.evaluate(() => document.getElementById('prev').click()); else { await blur(); await host.keyboard.press(k % 3 === 1 ? ',' : 'ArrowLeft'); }
      if ((await idx()) === a) hit++;
    }
    eq(hit, 0, `question ${i + 1}: Previous, ',' and Left arrow never land on the answer's step`);
    await host.evaluate((a) => { window.cy.go(a - 1, 'quiet'); }, a);
    // the r key and choosing the same cycle again start at step 1: held only when step 1 is the answer
    await blur(); await host.keyboard.press('r');
    eq((await idx()) === a, false, `question ${i + 1}: Reset's key does not land on the answer`);
    await host.evaluate(() => { const c = window.cy.state.cycle, el = document.getElementById('preset'); el.value = c; el.dispatchEvent(new Event('change', { bubbles: true })); });
    eq((await idx()) === a, false, `question ${i + 1}: choosing the same cycle again does not land on the answer`);
    await host.evaluate((a) => { window.cy.go(a - 1, 'quiet'); }, a);
  }, cmds: ['play', 'step', 'previous', 'show-all', 'select-show', 'ask', 'reveal'],
  list: { cmd: 'select-show', sel: '#preset', label: 'Show', resets: false }
});
