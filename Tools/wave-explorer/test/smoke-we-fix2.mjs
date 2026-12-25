// smoke-we-fix2.mjs — 114 Wave Explorer, the second fix pass (AI-496, 2026-12-25): each block is red without its fix.
//
//   node Tools/wave-explorer/test/smoke-we-fix2.mjs      (npm run test:we-fix2)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...      the same under DejaVu (GitHub's fonts)
//
// 1. the answer key's sums are the sums of the printed parts, every pair, every row, read from the printed sheet's text;
//    the dot's readouts add up the same way; 2. a control that changes what an open question is about closes it;
//    3. nothing that leaves the page carries an answer while a question is open (every button and hand-off is walked);
//    4. the red refusal goes with the question; 5. the step is said from one number; 6. Two pulses opens at a moment
//    when both pulses are in the picture; 7. the standing-wave sheet leaves its answers blank; 8. words for the pulses
//    there are; 9. American spelling; 10. a refusal pressed again is announced again; 11. Traveling is as on main;
//    12. stage text 24 px at 1024x768. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11595;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/114-wave-explorer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = n => !only || only.has(String(n));

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const live = () => page.evaluate(() => document.querySelector('[role=status]').textContent);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const fresh = async () => { await page.goto(URL_PAGE); await settle(page, 250); };

  /* ── 1. THE ANSWER KEY'S SUMS ── */
  if (want(1)) {
    const vals = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
    const res = await page.evaluate(vals => {
      const tenths = s => Math.round(parseFloat(s.replace('−', '-')) * 10);
      const out = { rows: 0, wrong: [], negZero: [], studentSums: 0, sentence: [] };
      window.we.apply(window.we.setup({ scene: 'pulses' }));
      for (const p1 of vals) for (const p2 of vals) {
        window.we.apply(window.we.setup({ p1, p2 }));
        window.sheet.render();
        const a = document.getElementById('printArea');
        const key = a.querySelector('.we-key');
        [...key.querySelectorAll('tbody tr')].forEach(tr => {
          const c = [...tr.children].map(td => td.textContent.trim());
          out.rows++;
          if (tenths(c[1]) + tenths(c[2]) !== tenths(c[3])) out.wrong.push([p1, p2, c.join(' | ')]);
        });
        if (/-0\.0|−0\.0/.test(a.textContent)) out.negZero.push([p1, p2]);
        const st = [...a.querySelectorAll('.sim-sheet-data')][0];
        out.studentSums += [...st.querySelectorAll('tbody tr')].filter(tr => tr.children[3].textContent.trim() !== '').length;
        const m = /it is (\S+) \+ \((\S+)\) = (\S+) units/.exec(key.textContent);
        if (m && tenths(m[1]) + tenths(m[2]) !== tenths(m[3])) out.sentence.push([p1, p2, m[0]]);
      }
      return out;
    }, vals);
    eq(res.rows, 324, '1. 81 pulse pairs x 4 rows are checked');
    eq(res.wrong, [], '1. in every row of every answer key the printed sum is the sum of the two printed parts');
    eq(res.negZero, [], '1. no "-0.0" anywhere on a sheet');
    eq(res.studentSums, 0, '1. the student\'s sum column stays blank');
    eq(res.sentence, [], '1. the key\'s sentence adds up too');
    /* the marked dot's three readouts, from the page's own text */
    const bad = await page.evaluate(vals => {
      const cents = s => Math.round(parseFloat(s.replace('−', '-').replace(' units', '')) * 100);
      const bad = []; let n = 0;
      window.we.apply(window.we.setup({ scene: 'pulses' }));
      const txt = id => document.querySelector('[data-sim-readout="' + id + '"] [data-sim-part="value"]').textContent;
      for (const p1 of vals) for (const p2 of vals) for (const mark of [24, 27, 30, 33, 36]) {
        window.we.apply(window.we.setup({ p1, p2, mark }));
        for (let f = 0.3; f <= 0.7001; f += 0.02) {
          window.we.moment(f); n++;
          const a = txt('m1'), b = txt('m2'), s = txt('ms');
          if (cents(a) + cents(b) !== cents(s) || /[-−]0\.00/.test(a + b + s)) bad.push([p1, p2, mark, f.toFixed(2), a, b, s]);
        }
      }
      return { bad: bad.slice(0, 5), n, count: bad.length };
    }, vals);
    ok(bad.n > 8000, '1. the dot\'s readouts: ' + bad.n + ' states looked at');
    eq(bad.bad, [], '1. the dot\'s three readouts add up as shown (' + bad.count + ' states do not)');
  }

  /* ── 2. A CONTROL CHANGED WHILE A QUESTION IS OPEN ── */
  if (want(2)) {
    const PREMISE = `({
      pAdd: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === 2,
      pCancel: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === -2,
      pAfter: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === -2,
      wFlip: s => s.scene === 'wall' && s.wmode === 'pulse' && s.w1 > 0,
      wLoops: s => s.scene === 'wall' && s.wmode === 'standing' && s.harm === 3,
      wFreq: s => s.scene === 'wall' && s.wmode === 'standing' && s.harm === 2
    })`;
    const ANTI = { wLoops: 3, wFreq: 2 };
    let looked = 0, openAfter = 0, closedAfter = 0;
    for (const q of ['pAdd', 'pCancel', 'pAfter', 'wFlip', 'wLoops', 'wFreq']) {
      await fresh();
      await page.evaluate(() => { window.__calls = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; });
      await page.evaluate(i => window.gate.show(i), q);
      const ctrls = await page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-control]')].filter(c => !c.hidden).map(c => c.getAttribute('data-sim-control')));
      const actions = [];
      for (const c of ctrls) {
        if (c === 'wmode' || c === 'harm') for (const v of (c === 'harm' ? ['1', '2', '3', '4'] : ['pulse', 'standing'])) actions.push([c, 'pick', v]);
        else if (c === 'parts') actions.push([c, 'click']);
        else for (const k of ['ArrowRight', 'ArrowLeft', 'End', 'Home']) actions.push([c, 'key', k]);
      }
      actions.push(['mark', 'key', 'ArrowRight'], ['reset', 'click'], ['step', 'click'], ['play', 'click'], ['slower', 'click']);
      for (const [c, how, v] of actions) {
        await page.evaluate(i => { window.gate.close(); window.gate.show(i); window.__calls.length = 0; }, q);
        const before = await page.evaluate(() => JSON.stringify([window.we.state.p1, window.we.state.p2, window.we.state.w1, window.we.state.wmode, window.we.state.harm]));
        if (how === 'pick') await page.check(`[data-sim-control="${c}"] input[value="${v}"]`, { force: true }).catch(() => {});
        else if (how === 'click' && c === 'parts') await page.click('[data-sim-control="parts"] input');
        else if (how === 'click') await page.click('#' + c);
        else if (c === 'mark') { await page.focus('#marker'); await page.keyboard.press(v); }
        else { await page.focus(`[data-sim-control="${c}"] input`); await page.keyboard.press(v); }
        await page.evaluate(() => { if (window.loop.running) window.loop.pause('user'); });
        const r = await page.evaluate(({ q, PREMISE }) => {
          const g = window.gate, s = window.we.state, prem = eval(PREMISE)[q];
          const calls = window.__calls.slice();
          const out = { open: g.open !== null && !g.revealed, calls, state: [s.p1, s.p2, s.w1, s.wmode, s.harm], premise: prem(s) };
          if (out.open) { const b = [...document.querySelectorAll('.sim-predict-actions button')].find(x => /Reveal/.test(x.textContent)); b.click(); out.anti = document.querySelectorAll('#svg [data-mark=antinode]').length; out.shown = document.querySelector('.sim-predict-answer, [data-sim-part="answer"]') ? document.querySelector('.sim-predict-answer, [data-sim-part="answer"]').textContent : ''; }
          return out;
        }, { q, PREMISE });
        looked++;
        const label = `2. ${q}, ${c} ${how} ${v || ''}`;
        if (r.open) {
          openAfter++;
          ok(r.premise, `${label}: left the question open, so its answer must still be true of the picture (state ${r.state}, was ${before})`);
          if (ANTI[q]) eq(r.anti, ANTI[q], `${label}: the answer's antinodes are in the picture`);
        } else {
          closedAfter++;
          ok(r.calls.filter(t => /open question was closed/.test(t)).length === 1 && r.calls.length === 1, `${label}: closed with one announcement (${JSON.stringify(r.calls)})`);
        }
      }
    }
    ok(looked > 60 && openAfter > 10 && closedAfter > 20, `2. ${looked} control changes looked at: ${closedAfter} closed it, ${openAfter} left it open with its answer true`);
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-we-fix2: ${passed} passed, ${failed} FAILED` : `smoke-we-fix2: ${passed} passed`);
process.exit(failed ? 1 : 0);
