// smoke-group-fuzz.mjs: the chains of _group-chain.mjs on the real pages of 002, 022 and 027 (AI-507): every step a real control.
//
//   node Tools/grouping/test/smoke-group-fuzz.mjs   (npm run test:group-fuzz; port 11811)      SEEDS=300 FIRST=1 ONLY=002,022 for more
import { serve, launch, prepPage } from '../../board-check/harness.mjs';
import { chain } from './_group-chain.mjs';
import { open, hub } from './_group-hands.mjs';
const PORT = 11811, BASE = `http://127.0.0.1:${PORT}`, SEEDS = +(process.env.SEEDS || 10), FIRST = +(process.env.FIRST || 1), only = (process.env.ONLY || '002,022,027').split(',');
const server = await serve(PORT), browser = await launch();
let failed = 0;
for (const tool of only) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 }), errs = [], st = {};
  page.on('pageerror', e => errs.push(String(e.message)));
  await page.goto(BASE + '/manifest.json'); await hub(page, { P1: [['a', 'A B']], P2: [['b', 'C D']], P3: [[null, 'E F']] });
  await open(page, BASE, tool);
  const D = (f, ...a) => page.evaluate(([f, a]) => window.D[f](...a), [f, a]);
  /* the question comes after the press, on a timer; after a key it waits 50 ms, for the key to be up */
  const soon = () => page.evaluate(() => new Promise(r => setTimeout(() => setTimeout(r, 0), 0)));
  const hands = {
    hub: w => hub(page, w), section: () => D('section'), asked: async () => { await soon(); return D('asked'); },
    load: c => D('load', c), type: async l => { await D('type', l); await page.waitForFunction(() => !('settledNames' in window.D.section()), null, { polling: 5 }); },
    group: async t => { await D('group', t); await soon(); const q = await D('asked'); if (q) throw new Error('a question after making groups: ' + q.title); },
    pair: (a, b, t) => D('pair', a, b, t), rate: async (n, v) => { await D('rate', n, v); await page.waitForFunction(() => !('settledNames' in window.D.section()), null, { polling: 5 }); }, mark: n => D('mark', n),
    answer: async (yes, first) => { if (!yes) { if (Math.random() < .5) await D('answer', 'cancel'); else { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } return; } for (const [i, y] of yes.entries()) if (y) await D('tick', i); await D('answer', first && yes.every(Boolean) ? 'show' : 'keep'); },
    reopen: () => D('reopen'), undo: async () => { if (!await D('undo')) throw new Error('no Undo'); }, same: (f, t) => D('same', f, t),
    reload: async () => { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(30); }
  };
  for (let s = FIRST; s < FIRST + SEEDS; s++) {
    await page.evaluate(() => localStorage.clear()); await page.evaluate(() => { window.onbeforeunload = null; });
    await hub(page, { P1: [['a', 'A B']], P2: [['b', 'C D']], P3: [[null, 'E F']] }); await page.goto('about:blank'); await page.goto(BASE + '/Tools/' + (await import('./_group-hands.mjs')).TOOLS[tool].file, { waitUntil: 'load' });
    try { await chain(tool, s, hands, st); } catch (e) { st.said = (st.said || 0) + 1; console.log(`  FAIL ${tool} seed ${s}: ${e.message.split('\n')[0]}`); }
  }
  console.log(`${tool}: ${st.chains} chains, ${st.steps} steps, ${st.groupings} groupings, ${st.pairs || 0} pairs made, ${st.asked || 0} questions, ${st.ticked || 0} ticks, ${st.undone || 0} undone: lost ${st.lost || 0}, misfiled ${st.misfiled || 0}; pairs lost ${st.pairLost || 0}, pairs misfiled ${st.pairMisfiled || 0}`);
  if (errs.length) console.log('  FAIL page errors: ' + errs.slice(0, 3).join(' | '));
  failed += (st.said || 0) + errs.length; await page.close();
}
await browser.close(); await server.close();
console.log(failed ? `FAIL ${failed}` : 'PASS'); process.exit(failed ? 1 : 0);
