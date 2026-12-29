// _hub-hands.mjs: a teacher's hands in 006 Class Roster Hub (AI-508), for smoke-hub-names.mjs and smoke-hub-fuzz.mjs. Every press is a real
// control of the page; the stores are only read, with nothing of the page's own code. Invented children only.
import { settle } from '../../board-check/harness.mjs';

export const FILE = '/Tools/006-class-roster-hub.html';

/* In the page: window.H. */
function inPage() {
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], H = window.H = { say: null, yes: true };
  window.prompt = (q, d) => (H.say === null ? d : H.say); window.confirm = () => H.yes; window.alert = () => {}; window.print = () => {};
  const fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true, cancelable: true }));
  const set = (e, v, ...ev) => { e.value = v; ev.forEach(t => fire(e, t)); };
  H.names = () => all('.stu-row input.nm').map(i => i.value);
  H.rows = () => all('.stu-row').map(r => ({ name: r.querySelector('.nm').value, pf: r.querySelector('.pf').value, sy: r.querySelector('.sy').value, no: r.querySelector('[data-flag="noCall"]').getAttribute('aria-pressed') === 'true' }));
  H.now = () => $('#rosterSwitch').value;
  H.open = n => set($('#rosterSwitch'), n, 'change');
  H.tab = t => $(t === 'text' ? '#tabText' : '#tabList').click();
  H.name = (i, n) => set(all('.stu-row input.nm')[i], n, 'input', 'change');
  H.detail = (i, w, v) => set(all('.stu-row input.' + w)[i], v, 'input', 'change');
  H.flag = (i, k) => all('.stu-row')[i].querySelector('[data-flag="' + (k || 'noCall') + '"]').click();
  H.add = n => { $('#addStudentBtn').click(); H.name(all('.stu-row').length - 1, n); };
  H.del = i => all('.stu-row')[i].querySelector('[data-del]').click();
  H.arch = i => all('.stu-row')[i].querySelector('[data-arch]').click();
  H.up = i => all('.stu-row')[i].querySelector('[data-up]').click();
  H.tick = i => all('.stu-row input.pick')[i].click();
  H.text = l => { H.tab('text'); set($('#namesInput'), l.join('\n'), 'input', 'change'); };
  H.save = () => $('#saveBtn').click();
  H.archived = () => all('#archivedStudentList li').map(li => li.firstChild.firstChild.textContent.trim());
  H.restore = i => all('#archivedStudentList button')[i].click();
  H.move = to => { const o = [...$('#moveTarget').options].map(x => x.value); if (o.includes(to)) $('#moveTarget').value = to; else { $('#moveTarget').value = ''; H.say = to; } $('#moveBtn').click(); H.say = null; };
  H.untick = () => all('.stu-row input.pick:checked').forEach(b => b.click());
  H.merge = from => { $('#mergeSource').value = from; $('#mergeBtn').click(); };
  H.rename = n => { set($('#rosterName'), n, 'input', 'change'); $('#renameBtn').click(); };
  H.newClass = n => { H.say = n; if ($('#newRosterBtn').offsetParent) $('#newRosterBtn').click(); else set($('#rosterName'), n, 'input'); H.say = null; };
  H.duplicate = () => $('#duplicateRosterBtn').click();
  H.archiveClass = () => { $('#archiveRosterBtn').click(); };
  H.ok = () => $('#confirmOkBtn').click();
  H.restoreClass = i => all('[data-restore-roster]')[i].click();
  /* files dropped on the page: [{ name, rows: [[cell]] }] */
  H.drop = files => { const d = new DataTransfer(); files.forEach(f => d.items.add(new File([f.rows.map(r => r.map(c => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\n')], f.name, { type: 'text/csv' }))); document.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); };
  H.importing = () => !$('#importOverlay').hidden;
  H.importGo = o => { if (o && o.split) { $('#importSplit').checked = true; fire($('#importSplit'), 'change'); set($('#splitPrefix'), '{value}', 'input'); } $('#importReplace').checked = !!(o && o.replace); fire($('#importReplace'), 'change'); $('#importConfirmBtn').click(); };
  H.importStop = () => $('#importCancelBtn').click();
  H.asked = () => {
    const d = $('#leaveAsk'); if (!d || !d.open) return null;
    return { title: d.querySelector('h2').textContent, text: [...d.querySelectorAll('p:not(.la-more)')].map(x => x.textContent).join(' '), pairs: [...d.querySelectorAll('label:not(.la-all)')].map(x => x.textContent), lines: [...d.querySelectorAll('li')].map(x => x.textContent),
      ticked: d.querySelectorAll('input:checked').length, buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent), focus: document.activeElement.dataset.answer || '' };
  };
  /* yes = [true | false for each line]; null = Not now */
  H.answer = yes => { if (!yes) { $('#leaveAsk [data-answer="cancel"]').click(); return; } const b = all('#leaveAsk label:not(.la-all) input'); yes.forEach((y, i) => { if (y !== b[i].checked) b[i].click(); }); $('#leaveAsk [data-answer="keep"]').click(); };
  H.said = () => $('#msg').textContent;
  H.sign = () => $('#notSaved').textContent + (($('#discardBtn') || {}).offsetParent ? ' [Discard]' : '');
  H.discard = () => $('#discardBtn').click();
  H.drafts = () => ((JSON.parse(localStorage.getItem('crh_draft_v1') || 'null') || {}).drafts || []).map(d => ({ cls: d.roster, tab: d.tab, names: d.students.map(x => x.name) }));
  H.tabId = () => sessionStorage.getItem('crh-tab');
  H.store = () => ['np_rosters', 'crh_students_v1', 'crh_archived_students', 'crh_flags_v1', 'crh_archive_v1'].map(k => localStorage.getItem(k)).join('\u0001');
  /* what is stored, by name: { P1: { list: { name: thing }, away: [thing], ids: { name: id } } }, thing = { name, pf, sy, no } */
  H.world = () => {
    const J = k => JSON.parse(localStorage.getItem(k) || 'null') || {}, np = J('np_rosters'), cr = J('crh_students_v1').rosters || {}, gone = J('crh_archived_students'), fl = J('crh_flags_v1').flags || {}, out = {};
    const thing = r => ({ name: r.name, pf: r.preferred || '', sy: r.say || '', no: !!(fl[r.id] && fl[r.id].noCall) });
    Object.keys(np).forEach(c => {
      const e = cr[c] || {}, o = out[c] = { list: {}, away: [], ids: {}, order: np[c].slice(), waiting: [] }, recs = e.students || [], used = new Set();
      np[c].forEach(n => { const r = recs.find(x => x.name === n); o.list[n] = r ? thing(r) : { name: n, pf: '', sy: '', no: false }; if (r) { o.ids[n] = r.id; used.add(r); } });
      o.waiting = recs.filter(r => !used.has(r)).map(thing);
      const names = (gone[c] || []).slice();
      (e.archived || []).concat(e.orphans || []).forEach(r => { o.away.push(thing(r)); const i = names.indexOf(r.name); if (i !== -1) names.splice(i, 1); else o.away[o.away.length - 1].unlisted = true; });
      names.forEach(n => o.away.push({ name: n, pf: '', sy: '', no: false }));
    });
    out['#flags'] = Object.keys(fl).filter(i => fl[i].noCall).length;
    return out;
  };
}

export async function hands(page, base) {
  await page.addInitScript('(' + `() => { document.addEventListener('DOMContentLoaded', () => { (${inPage.toString()})(); }); }` + ')()');
  const H = (f, ...a) => page.evaluate(([f, a]) => window.H[f](...a), [f, a]);
  H.page = page;
  H.go = async () => { await page.goto(base + FILE, { waitUntil: 'load' }); await settle(page, 40); };
  H.reload = async () => { await page.reload({ waitUntil: 'load' }); await settle(page, 40); };
  /* a class typed and saved; details = { name: [goes by, say it, no cold call] } */
  H.make = async (cls, names, details = {}) => {
    await H('newClass', cls); await H('text', names); await H('save'); await H('tab', 'list');
    for (const [n, d] of Object.entries(details)) {
      const i = names.indexOf(n);
      if (d[0]) await H('detail', i, 'pf', d[0]);
      if (d[1]) await H('detail', i, 'sy', d[1]);
      if (d[2]) await H('flag', i);
    }
    await H('save');
  };
  H.over = async (from, to) => { await H('name', (await H('names')).indexOf(from), to); };
  H.files = async (files, o) => { await H('drop', files); await page.waitForFunction(() => window.H.importing(), null, { polling: 10 }); await H('importGo', o); };
  return H;
}
