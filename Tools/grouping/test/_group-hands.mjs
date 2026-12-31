// _group-hands.mjs: a teacher's hands for 002, 022 and 027 (AI-507), for smoke-group-names.mjs and smoke-group-fuzz.mjs. Every press is a
// real control of the page; the stores are only read. Class Roster Hub's part is written in the shape 006 writes. Invented children only.
import { settle } from '../../board-check/harness.mjs';
export { hub } from '../../roster/test/_names.mjs';

export const TOOLS = {
  '002': { file: '002-group-team-generator.html', key: '', sw: '#config-select', add: '#new-config-btn', del: '#delete-config-btn', name: '', pick: '#roster-select', load: '#load-roster-btn', box: '#names-input', a: '#pair-a', b: '#pair-b', pair: '#add-pair-btn', pairs: '#pair-list', size: '#split-value', undo: '#undo-btn', list: 'names' },
  '022': { file: '022-lab-group-role-randomizer.html', key: 'lgrr_rosters', sw: '#rosterSwitch', add: '#newRosterBtn', del: '#deleteRosterBtn', name: '#rosterName', pick: '#rosterHubSelect', load: '#rosterHubLoadBtn', box: '#namesInput', a: '#pairA', b: '#pairB', pair: '#addPairBtn', pairs: '#pairList', size: '#splitValue', undo: '#undoBtn', list: 'students' },
  '027': { file: '027-novel-study-circles-manager.html', key: 'novel-study-circles', sw: '#projectSwitch', add: '#newProjectBtn', del: '#deleteProjectBtn', name: '#projectName', pick: '#rosterHubSelect', load: '#rosterHubLoadBtn', box: '#namesInput', pairs: '#groupEditList', size: '#splitValue', undo: '#undoBtn', list: 'students' }
};

function inPage(T) {
  const $ = s => document.querySelector(s), D = window.D = { say: '', yes: true };
  /* the questions that stood in confirm() and prompt(): really opened, and answered with their own buttons before the press returns.
     D.auto = false leaves them open */
  D.auto = true;
  D.reply = () => { const d = $('#leaveAsk[data-ask]'), b = $('#leaveAskText'); if (!d || !d.open) return false; if (!b) D.dialogs.push([...d.querySelectorAll('h2, p:not(.la-more)')].map(x => x.textContent).join(' ')); if (b && D.say !== '') b.value = D.say; (b || D.yes ? d.querySelector('[data-answer="remove"]:not([hidden])') || d.querySelector('[data-answer="keep"]') : d.querySelector('[data-answer="cancel"]')).click(); return true; };
  if (window.LeaveAsk) ['sure', 'askText'].forEach(k => { const open = window.LeaveAsk[k]; window.LeaveAsk[k] = (q, f) => { open(q, f); if (D.auto) D.reply(); }; });
  D.dialogs = []; window.alert = t => { D.dialogs.push(t); }; window.print = () => {};
  const fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true, cancelable: true })), set = (e, v, ...ev) => { e.value = v; ev.forEach(t => fire(e, t)); };
  D.all = () => (T.key ? JSON.parse(localStorage.getItem(T.key) || '{}') : Object.fromEntries(JSON.parse(localStorage.getItem('gtg:list') || '[]').map(n => [n, JSON.parse(localStorage.getItem('gtg:data:' + n))])));
  D.now = () => $(T.sw).value;
  D.section = () => D.all()[D.now()];
  D.add = n => { D.say = n; $(T.add).click(); D.say = ''; };
  D.open = n => set($(T.sw), n, 'change');
  D.rename = n => set($(T.name), n, 'input', 'change');
  D.load = r => { const p = $(T.pick); p.value = r; if (p.value !== r) { const o = [...p.options].find(x => x.textContent.startsWith(r)); if (!o) throw new Error('no roster ' + r); p.value = o.value; } fire(p, 'change'); $(T.load).click(); };
  D.keys = l => { const b = $(T.box); b.focus(); set(b, l.join('\n'), 'input'); };
  D.type = l => { D.keys(l); $(T.box).blur(); };
  D.lines = () => $(T.box).value.split('\n');
  D.pair = (a, b, together) => { const p = together ? ['#together-a', '#together-b', '#add-together-btn'] : [T.a, T.b, T.pair]; set($(p[0]), a, 'change'); set($(p[1]), b, 'change'); $(p[2]).click(); };
  D.pairRows = () => [...$(T.pairs).children].map(r => r.textContent.replace(/\s+/g, ' ').trim());
  D.unpair = i => $(T.pairs).children[i].querySelector('.x').click();
  D.rate = (n, v) => { D.type(D.lines().map(l => { const m = /^(.*?),\s*[1-5]$/.exec(l), x = m ? m[1] : l; return x === n ? n + ', ' + v : l; })); };
  /* one group of all, or groups of `size`; tokens = the roles, one for each student */
  D.group = (tokens, size) => {
    const mode = $(size ? '#mode-size' : '#mode-count'); if (!mode.checked) mode.click();
    set($(T.size), String(size || 1), 'input', 'change');
    if (T.list === 'names') { if (tokens) set($('#roles-input'), tokens.join('\n'), 'input', 'change'); $('#generate-btn').click(); return; }
    const box = $('#roleList'), field = T.key === 'lgrr_rosters' ? 'input[data-role-field="name"]' : 'input[data-role-idx]';
    if (tokens) {
      while (box.querySelectorAll(field).length < tokens.length) $('#addRoleBtn').click();
      while (box.querySelectorAll(field).length > tokens.length) box.querySelector('[data-remove-role]').click();
      tokens.forEach((t, i) => set(box.querySelectorAll(field)[i], t, 'input'));
    }
    if (T.key === 'lgrr_rosters') { $('#shuffleBtn').click(); return; }
    $('#splitBtn').click(); $('#logMeetingBtn').click();
  };
  D.mark = n => { const row = [...$('#meetingHistory').querySelectorAll('.assess-table tbody tr')].find(r => r.firstChild.textContent === n); row.querySelector('.assess-btn').click(); };
  D.asked = () => {
    const d = $('#leaveAsk');
    return d && d.open ? { title: d.querySelector('h2').textContent, text: [...d.querySelectorAll('p:not(.la-more)')].map(x => x.textContent).join(' '), pairs: [...d.querySelectorAll('label:not(.la-all):not(.la-pick)')].map(x => x.textContent), ticked: d.querySelectorAll('input:checked').length,
      buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.dataset.answer + ': ' + b.textContent), focus: document.activeElement.dataset.answer || '' } : null;
  };
  D.tick = i => [...document.querySelectorAll('#leaveAsk label:not(.la-all) input')][i].click();
  D.answer = a => $('#leaveAsk [data-answer="' + a + '"]').click();
  D.waits = () => { const w = $('.gn-wait'); return w && !w.hidden ? w.textContent : ''; };
  D.reopen = () => $('.gn-wait button').click();
  D.said = () => ($('.gn-box > p') || {}).textContent || '';
  D.undo = () => { const b = $('.gn-box > button'); if (!b || b.hidden) return false; b.click(); return true; };
  D.sameBtn = n => [...document.querySelectorAll('[data-gn-same]')].find(b => b.dataset.gnSame === n);
  D.same = (from, to) => {
    let b = D.sameBtn(from), made = null; if (!b) { made = b = document.createElement('button'); b.dataset.gnSame = from; document.body.appendChild(b); }
    b.click(); if (made) made.remove();
    const s = $('#leaveAskPick'); if (!s) return false;
    s.value = to; if (s.value !== to) { $('#leaveAsk [data-answer="cancel"]').click(); return false; }
    fire(s, 'change'); $('#leaveAsk [data-answer="move"]').click(); return true;
  };
}
export async function open(page, base, tool) {
  const T = TOOLS[tool];
  await page.addInitScript(([f, t]) => { document.addEventListener('DOMContentLoaded', () => { new Function('T', 'return (' + f + ')(T)')(t); }); }, [inPage.toString(), T]);
  await page.goto(base + '/Tools/' + T.file, { waitUntil: 'load' });
  await settle(page, 60);
  return T;
}
