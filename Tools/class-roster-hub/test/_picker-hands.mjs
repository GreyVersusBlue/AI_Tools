// _picker-hands.mjs: a teacher's hands in 007 Name Picker (AI-513), for smoke-hub-tools.mjs and smoke-said-fuzz.mjs: its own buttons. The Name Picker
// writes the list of names of a class (np_rosters) and nothing of who is behind a name. Invented children only.
import { settle } from '../../board-check/harness.mjs';
const FILE = '/Tools/007-Name%20Picker.html';
export function picker(page, base) {
  page.on('dialog', async d => { const f = P.during; P.during = null; if (f) await f(); await d.accept(d.type() === 'prompt' ? P.name : undefined).catch(() => {}); });
  /* old: this page marks nobody, like a page of before AI-513 that the browser still had, or a store that has no room for it. wrote: what it stored in 006's keys */
  const P = { page, old: false, during: null, name: '', wrote: [] };      // during: what another window does while the next prompt() of this page stands
  P.go = async () => { await page.goto(base + FILE, { waitUntil: 'load' }); await settle(page, 40); if (!P.hears) { P.hears = true; await page.exposeFunction('__wroteHub', k => { P.wrote.push(k); }); }
    await page.evaluate(old => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^crh_/.test(k)) window.__wroteHub(k); if (old && k === 'np_ticks_off') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; }, P.old); };
  /* each list is typed, loaded and saved under the name of the class; the page is closed after it */
  P.save = async (cls, ...lists) => {
    await P.go(); P.name = cls;
    for (const l of lists) { await page.evaluate(l => { document.getElementById('namesInput').value = l.join('\n'); document.getElementById('loadNames').click(); document.getElementById('saveRoster').click(); }, l); await settle(page, 80); }
    await page.goto('about:blank');
  };
  P.erase = async cls => { await P.go(); await page.evaluate(c => [...document.querySelectorAll('#rosterList [data-delete]')].find(b => b.dataset.delete === c).click(), cls); await settle(page, 80); await page.goto('about:blank'); };
  return P;
}
