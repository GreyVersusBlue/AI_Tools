// _ten-tools.mjs: the ten tools that follow 006's answer (AI-513), each used once for one child of a class and then asked what it does when the class is loaded
// again. For smoke-hub-tools.mjs and smoke-said-restore.mjs. Every press is a real control of the page. Invented children only.
import { settle } from '../../board-check/harness.mjs';
import { teacher } from '../../missing-work-tracker/test/_teacher.mjs';
import { open as openNames } from '../../roster/test/_names.mjs';
import { open as openGroups } from '../../grouping/test/_group-hands.mjs';
export const TEN = ['001', '008', '013', '033', '002', '022', '027', '123', '124', '068'];
/* tab() -> a new page. -> { '001': async () => [does it ask?, whose name is it under] }: the page is opened, the class loaded, and a question left as it is */
export async function tenTools(browser, BASE, tab, cls, name, mate, only = TEN) {
  const all = {}, has = t => only.includes(t);
  for (const t of ['001', '008', '013', '033'].filter(has)) {
    const p = await tab(), D = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]); await openNames(p, BASE, t); await D('load', cls); await settle(p, 40); await D('record', name, 'm1');
    const at = p.url(); all[t] = async () => { await p.goto(at); await settle(p, 50); await D('load', cls); await settle(p, 40); const a = await D('asked'), w = await p.evaluate(() => window.D.marks(window.D.sets()[window.D.now()]).m1); return [!!a, w.join()]; };
  }
  for (const t of ['002', '022', '027'].filter(has)) {
    const p = await tab(), D = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]); await openGroups(p, BASE, t); await D('add', 'S1'); await D('load', cls); await settle(p, 40); await D('group', ['A1', 'A2', 'A3', 'A4', 'A5']); if (t === '027') await D('mark', name); else await D('pair', name, mate);
    const at = p.url(); all[t] = async () => { await p.goto(at); await settle(p, 60); await D('load', cls); await settle(p, 60); const a = await D('asked'), s = await D('section'), w = (t === '027' ? s.meetings.flatMap(x => (x.assess || []).map(y => y.name)) : s.keepApart.flat()).filter(n => n !== mate); return [!!a, w.join()]; };
  }
  const T = await teacher(browser, BASE, { page: await tab() }), on = m => Object.entries(m).filter(x => x[1]).map(x => x[0].split('|')[0]).join(); T.answer = 'hold';
  if (has('123')) { await T.add123(cls); await T.mark123(cls, name, 1); }
  if (has('124')) { await T.add124('S1'); await T.use124('S1', cls); await T.mark124('S1', name, 'Essay'); }
  if (has('068')) { await T.load068(cls); await T.log068(name, 'called home'); }
  const open = () => T.page.evaluate(() => !!document.querySelector('#leaveAsk[open]')), put = () => T.page.evaluate(() => { const b = document.querySelector('#leaveAsk[open] [data-answer="cancel"]'); if (b) b.click(); });
  all['123'] = async () => { await T.sync123(cls); const a = await open(); await put(); return [a, on(await T.marks123(cls))]; };
  all['124'] = async () => { await T.use124('S1', cls); const a = await open(); await put(); return [a, on(await T.marks124('S1'))]; };
  all['068'] = async () => { await T.load068(cls); return [await T.page.evaluate(() => document.querySelectorAll('#leftNote li').length > 0), Object.values(await T.entries()).join()]; };
  return Object.fromEntries(Object.entries(all).filter(x => has(x[0])));
}
