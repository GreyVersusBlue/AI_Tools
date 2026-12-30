// smoke-group-fuzz.mjs: the chains of _group-chain.mjs on the real pages of 002, 022 and 027 (AI-507): every step a real control.
//
//   node Tools/grouping/test/smoke-group-fuzz.mjs   (npm run test:group-fuzz; port 11811)      SEEDS=300 FIRST=1 ONLY=002,022 for more
// Two tabs are open (TABS=1: one): every step is made in one of them, and while a question is open in one, groups are made in the other.
import { serve, launch, prepPage } from '../../board-check/harness.mjs';
import { chain } from './_group-chain.mjs';
import { open, hub, TOOLS } from './_group-hands.mjs';
const PORT = 11811, BASE = `http://127.0.0.1:${PORT}`, SEEDS = +(process.env.SEEDS || 10), FIRST = +(process.env.FIRST || 1), TWO = process.env.TABS !== '1', only = (process.env.ONLY || '002,022,027').split(',');
const server = await serve(PORT), browser = await launch();
let failed = 0;
for (const tool of only) {
  const first = await prepPage(browser, BASE, { width: 1280, height: 900 }), errs = [], st = {}, tabs = [first]; let page = first, back = null, turn = 0, answered = null;
  first.on('pageerror', e => errs.push(String(e.message)));
  await page.goto(BASE + '/manifest.json'); await hub(page, { P1: [['a', 'A B']], P2: [['b', 'C D']], P3: [[null, 'E F']] });
  await open(page, BASE, tool);
  if (TWO) { const p = await first.context().newPage(); p.on('pageerror', e => errs.push(String(e.message))); await open(p, BASE, tool); tabs.push(p); }
  /* the next step in the one tab or the other, once it has drawn what was stored */
  const heard = () => (TWO ? tabs[0].waitForTimeout(12) : null), next = async () => { if (!TWO) return; turn = (turn * 5 + 3) % 16; page = tabs[turn % 7 < 4 ? 0 : 1]; await heard(); };
  const D = (f, ...a) => page.evaluate(([f, a]) => window.D[f](...a), [f, a]);
  /* a press on a page that has not heard of the other tab yet does nothing and says so: the teacher presses again */
  const press = async (...a) => { const was = JSON.stringify(await D('section')), r = await D(...a); if (TWO && /changed in another tab/.test(await D('said')) && JSON.stringify(await D('section')) === was) { st.refused = (st.refused || 0) + 1; return D(...a); } return r; };
  /* the question comes after the press, on a timer; after a key it waits 50 ms, for the key to be up */
  const soon = () => page.evaluate(() => new Promise(r => setTimeout(() => setTimeout(r, 0), 0)));
  const hands = {
    hub: w => hub(page, w), section: () => D('section'), asked: async () => { await soon(); return D('asked'); },
    load: async c => { await next(); await press('load', c); }, type: async l => { await next(); await D('type', l); await page.waitForFunction(() => !('settledNames' in window.D.section()), null, { polling: 5 }); },
    group: async t => { if (!back) await next(); await press('group', t); await soon(); const q = await D('asked'); if (q) throw new Error('a question after making groups: ' + q.title); },
    pair: async (a, b, t) => { await next(); await press('pair', a, b, t); }, rate: async (n, v) => { await next(); await D('rate', n, v); await page.waitForFunction(() => !('settledNames' in window.D.section()), null, { polling: 5 }); }, mark: async n => { await next(); await press('mark', n); },
    answer: async (yes, first) => { answered = page; if (!yes) { if (Math.random() < .5) await D('answer', 'cancel'); else { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } return; } for (const [i, y] of yes.entries()) if (y) await D('tick', i); await D('answer', first && yes.every(Boolean) ? 'show' : 'keep'); },
    meanwhile: TWO ? async on => { if (on) { back = page; page = tabs.find(p => p !== page); await heard(); } else { page = back; back = null; await heard(); } } : null,
    held: TWO ? async on => {
      const ask = () => page.evaluate(sel => { window.D.auto = false; document.querySelector(sel).click(); return !!document.querySelector('#leaveAsk[data-ask]'); }, TOOLS[tool].del);
      if (on) { await next(); if (!await ask()) { st.refused = (st.refused || 0) + 1; if (!/changed in another tab/.test(await D('said')) || !await ask()) throw new Error('Delete does not ask'); } back = page; page = tabs.find(p => p !== page); await heard(); return true; }
      page = back; back = null; await page.waitForTimeout(80); const ok = await page.evaluate(() => { window.D.reply(); const w = document.querySelector('#leaveAsk[data-ask] .la-why'); return !!w && /changed in another tab/.test(w.textContent); });
      await page.evaluate(() => { window.D.yes = false; window.D.reply(); window.D.yes = true; window.D.auto = true; }); return ok;
    } : null,
    reopen: async () => { await next(); await D('reopen'); }, undo: async () => { page = answered; if (!await D('undo')) throw new Error('no Undo'); }, same: async (f, t) => { await next(); return press('same', f, t); },
    reload: async () => { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(30); }
  };
  for (let s = FIRST; s < FIRST + SEEDS; s++) {
    page = first; back = null; turn = s; for (const p of tabs) await p.goto('about:blank'); await page.goto(BASE + '/manifest.json'); await page.evaluate(() => localStorage.clear());
    await hub(page, { P1: [['a', 'A B']], P2: [['b', 'C D']], P3: [[null, 'E F']] }); for (const p of tabs) await p.goto(BASE + '/Tools/' + TOOLS[tool].file, { waitUntil: 'load' });
    try { await chain(tool, s, hands, st); } catch (e) { st.said = (st.said || 0) + 1; console.log(`  FAIL ${tool} seed ${s}: ${process.env.TRACE ? e.stack : e.message.split('\n')[0]}`); }
  }
  console.log(`${tool}: ${st.chains} chains, ${st.steps} steps, ${st.groupings} groupings, ${st.pairs || 0} pairs made, ${st.asked || 0} questions, ${st.ticked || 0} ticks, ${st.undone || 0} undone, ${st.meanwhile || 0} with groups made in the other tab meanwhile, ${st.held || 0} while Delete was asked, ${st.refused || 0} presses refused and made again: unasked ${st.unasked || 0}, lost ${st.lost || 0}, misfiled ${st.misfiled || 0}; pairs lost ${st.pairLost || 0}, pairs misfiled ${st.pairMisfiled || 0}`);
  if (errs.length) console.log('  FAIL page errors: ' + errs.slice(0, 3).join(' | '));
  failed += (st.said || 0) + errs.length; await first.context().close();
}
await browser.close(); await server.close();
console.log(failed ? `FAIL ${failed}` : 'PASS'); process.exit(failed ? 1 : 0);
