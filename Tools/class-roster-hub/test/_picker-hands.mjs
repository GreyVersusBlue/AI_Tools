// _picker-hands.mjs: a teacher's hands in 007 Name Picker (AI-513), for smoke-hub-tools.mjs and smoke-said-fuzz.mjs: its own buttons. The Name Picker
// writes the list of names of a class (np_rosters) and nothing of who is behind a name. Invented children only.
import { settle } from '../../board-check/harness.mjs';
const FILE = '/Tools/007-Name%20Picker.html';
export function picker(page, base) {
  let name = '';
  page.on('dialog', async d => { const f = P.during; P.during = null; if (f) await f(); await d.accept(d.type() === 'prompt' ? name : undefined).catch(() => {}); });
  /* old: nothing of this page reaches the records of 006, like a page of before AI-513 that the browser still had, or a store that refuses it there */
  const P = { page, old: false, during: null };      // during: what another window does while the next prompt() of this page stands
  P.go = async () => { await page.goto(base + FILE, { waitUntil: 'load' }); await settle(page, 40); if (P.old) await page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'crh_students_v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; }); };
  /* each list is typed, loaded and saved under the name of the class; the page is closed after it */
  P.save = async (cls, ...lists) => {
    await P.go(); name = cls;
    for (const l of lists) { await page.evaluate(l => { document.getElementById('namesInput').value = l.join('\n'); document.getElementById('loadNames').click(); document.getElementById('saveRoster').click(); }, l); await settle(page, 80); }
    await page.goto('about:blank');
  };
  P.erase = async cls => { await P.go(); await page.evaluate(c => [...document.querySelectorAll('#rosterList [data-delete]')].find(b => b.dataset.delete === c).click(), cls); await settle(page, 80); await page.goto('about:blank'); };
  return P;
}
