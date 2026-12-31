// _names.mjs: a teacher's hands for 001, 008, 013 and 033 (AI-504), for smoke-name-records.mjs and smoke-name-fuzz.mjs. Every press is
// a real button of the page; the stores are only read. Class Roster Hub's part is done through roster.js and the shape 006 writes.
// Invented children only.
import { settle } from '../../board-check/harness.mjs';

export const TOOLS = {
  '008': { file: '008-behavior-points-tracker.html', key: 'behavior-points-tracker-sections', kind: 'points', sw: '#setSwitch', add: '#newSetBtn', del: '#deleteSetBtn', name: '#setName', pick: '#rosterSelect', load: '#loadRosterBtn', box: '#namesInput', save: '' },
  '001': { file: '001-hall-pass-log.html', key: 'hall-pass-log-sections', kind: 'passes', sw: '#setSwitch', add: '#newSetBtn', del: '#deleteSetBtn', name: '#setName', pick: '#rosterSelect', load: '#loadRosterBtn', box: '#namesInput', save: '' },
  '033': { file: '033-ssr-log-tracker.html', key: 'sslt_sections_v1', kind: 'reading', sw: '#sectionSwitch', add: '#newSectionBtn', del: '#deleteSectionBtn', name: '#sectionName', pick: '#rosterHubSelect', load: '#rosterHubLoadBtn', box: '#rosterInput', save: '#saveRosterBtn' },
  '013': { file: '013-lab-safety-contract-tracker.html', key: 'lsct_sections_v1', kind: 'contracts', sw: '#sectionSwitch', add: '#newSectionBtn', del: '#deleteSectionBtn', name: '#sectionName', pick: '#rosterHubSelect', load: '#rosterHubLoadBtn', box: '#rosterInput', save: '#saveRosterBtn' },
};

/* In the page. The questions of LeaveAsk.sure() and askText() are answered from D.say / D.yes; everything else is .click() and the events a person makes. */
function inPage(T) {
  const $ = s => document.querySelector(s), D = window.D = { say: '', yes: true };
  /* the questions that stood in confirm() and prompt(): really opened, and answered with their own buttons before the press returns.
     D.auto = false leaves them open */
  D.auto = true;
  D.reply = () => { const d = $('#leaveAsk[data-ask]'), b = $('#leaveAskText'); if (!d || !d.open) return false; if (b && D.say !== '') b.value = D.say; (b || D.yes ? d.querySelector('[data-answer="remove"]:not([hidden])') || d.querySelector('[data-answer="keep"]') : d.querySelector('[data-answer="cancel"]')).click(); return true; };
  if (window.LeaveAsk) ['sure', 'askText'].forEach(k => { const open = window.LeaveAsk[k]; window.LeaveAsk[k] = (q, f) => { open(q, f); if (D.auto) D.reply(); }; });
  window.alert = t => { D.alerted = t; };
  window.print = () => {};
  const fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true, cancelable: true }));
  const set = (e, v, ...ev) => { e.value = v; ev.forEach(t => fire(e, t)); };
  const by = (sel, f) => [...document.querySelectorAll(sel)].find(f);
  D.sets = () => { const s = JSON.parse(localStorage.getItem(T.key) || '{}'); return T.sw === '#setSwitch' ? s.sets || {} : s; };
  D.now = () => $(T.name).value;
  D.options = () => [...$(T.sw).options].map(o => o.value);
  D.list = s => (T.sw === '#setSwitch' ? (s.namesText || '').split('\n').map(x => x.trim()).filter(Boolean) : s.roster || []);
  D.add = n => { D.say = n; $(T.add).click(); D.say = ''; };
  D.open = n => set($(T.sw), n, 'change');
  D.rename = n => set($(T.name), n, 'input', 'change');
  D.del = () => $(T.del).click();
  D.load = r => { $(T.pick).value = r; if ($(T.pick).value !== r) { const o = by(T.pick + ' option', x => x.textContent.startsWith(r)); if (!o) throw new Error('no roster ' + r); $(T.pick).value = o.value; } fire($(T.pick), 'change'); $(T.load).click(); };
  D.type = l => { set($(T.box), l.join('\n'), 'input', 'change'); if (T.save) $(T.save).click(); };
  /* one thing recorded for the name on the page, with `mark` in it */
  D.record = (n, mark) => {
    if (T.kind === 'points') {
      if (!$('#noteMode').checked) $('#noteMode').click();
      const c = by('.student-card', x => x.dataset.name === n); if (!c) return false;
      D.say = mark; c.click(); D.say = '';
    } else if (T.kind === 'passes') {
      const chip = by('.dest-chip', x => x.textContent === 'Nurse'); chip.click();
      D.say = mark; by('.student-card', x => x.dataset.name === n).click(); D.say = '';
      by('.student-card', x => x.dataset.name === n).click();
    } else if (T.kind === 'reading') {
      by('#studentList button', x => x.firstChild.textContent === n).click();
      if (mark.endsWith('n')) { $('#noteText').value = mark; $('#noteForm').requestSubmit(); return true; }
      $('#entryBook').value = mark; $('#entryPages').value = '5'; $('#entryForm').requestSubmit();
      if (mark.endsWith('f')) by('#bookProgressList input[type=checkbox]', x => x.dataset.bookKey === mark.toLowerCase()).click();
    } else {
      const row = by('.student-row', x => x.dataset.name === n), note = row.querySelector('.s-note');
      note.focus(); set(note, (note.value ? note.value + ' ' : '') + mark, 'input', 'change'); note.blur();
      if (mark.endsWith('s')) by('.student-row', x => x.dataset.name === n).querySelector('.status-toggle').click();
    }
    return true;
  };
  D.archive = () => { const b = $('#archiveBtn'); if (b) b.click(); };
  D.asked = () => {
    const d = $('#leaveAsk');
    return d && d.open ? { title: d.querySelector('h2').textContent, text: [...d.querySelectorAll('p:not(.la-more)')].map(x => x.textContent).join(' '), pairs: [...d.querySelectorAll('label:not(.la-all)')].map(x => x.textContent),
      ticked: d.querySelectorAll('input:checked').length, buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.dataset.answer + ': ' + b.textContent), focus: document.activeElement.dataset.answer || '' } : null;
  };
  D.tick = i => [...document.querySelectorAll('#leaveAsk label:not(.la-all) input')][i].click();
  D.answer = a => $('#leaveAsk [data-answer="' + a + '"]').click();
  D.kept = () => [...document.querySelectorAll('.nr-kept li')].map(li => li.firstChild.textContent);
  D.keptBtn = (n, i) => by('.nr-kept li', li => li.firstChild.textContent.startsWith(n + ' (')).querySelectorAll('button')[i].click();
  D.same = to => { const s = $('#leaveAskPick'); s.value = to; fire(s, 'change'); $('#leaveAsk [data-answer="move"]').click(); };
  D.park = () => [...document.querySelectorAll('.nr-park')].map(b => ({ whose: b.querySelector('b').textContent, why: b.querySelector('p').textContent, text: b.querySelector('.nr-text').textContent, shown: !b.querySelector('.nr-text').hidden, to: [...b.querySelectorAll('option')].slice(1).map(o => o.value) }));
  D.parkTo = (i, n) => { const b = document.querySelectorAll('.nr-park')[i], s = b.querySelector('select'); s.value = n; fire(s, 'change'); b.querySelector('.nr-row button').click(); };
  D.parkDel = i => [...document.querySelectorAll('.nr-park')[i].querySelectorAll('button')].pop().click();
  D.said = () => ($('.nr-said') || {}).textContent || '';
  /* every record of a section: { mark: name it is under }, read from the store with nothing of the tool's own code */
  D.marks = s => {
    const out = {}, put = (m, n, where) => String(m || '').split(/[ /]+/).filter(x => /^m\d/.test(x)).forEach(x => { const k = x + where; (out[k] = out[k] || []).push(n); });
    if (T.kind === 'points') { (s.log || []).forEach(e => put(e.note, e.name, '')); (s.history || []).forEach(h => h.rows.forEach(r => (r.notes || []).forEach(x => put(x.note, r.name, '')))); }
    if (T.kind === 'passes') { (s.outNow || []).concat(s.log || []).forEach(e => put(e.note, e.name, '')); (s.history || []).forEach(h => h.rows.forEach(r => put(r.note, r.name, ''))); }
    if (T.kind === 'reading') { ['logs', 'finished', 'notes'].forEach(b => Object.entries(s[b] || {}).forEach(([n, l]) => l.forEach(e => put(b === 'finished' ? e : e.book || e.text, n, b === 'finished' ? '#' : '')))); }
    if (T.kind === 'contracts') Object.entries(s.contracts || {}).forEach(([n, c]) => put(c.note, n, ''));
    return out;
  };
  /* points as numbers, apart from the notes: name -> points of today and every day filed */
  D.totals = s => { const o = {}; if (T.kind !== 'points') return o; const add = (n, x) => { if (x) o[n] = (o[n] || 0) + x; }; Object.entries(s.points || {}).forEach(([n, x]) => add(n, x)); (s.history || []).forEach(h => h.rows.forEach(r => add(r.name, r.points))); return o; };
}

export async function open(page, base, tool) {
  const T = TOOLS[tool];
  await page.addInitScript(([f, t]) => { document.addEventListener('DOMContentLoaded', () => { new Function('T', 'return (' + f + ')(T)')(t); }); }, [inPage.toString(), T]);
  await page.goto(base + '/Tools/' + T.file, { waitUntil: 'load' });
  await settle(page, 60);
  return T;
}
/* Class Roster Hub's two keys, as it writes them. classes = { P1: [[id, name], ...] } */
export const hub = (page, classes) => page.evaluate(c => {
  const np = {}, r = {};
  Object.entries(c).forEach(([k, l]) => { np[k] = l.map(x => x[1]); if (l.some(x => x[0])) r[k] = { meta: {}, students: l.filter(x => x[0]).map(x => ({ id: x[0], name: x[1], preferred: '', say: '' })), orphans: [] }; });
  localStorage.setItem('np_rosters', JSON.stringify(np)); localStorage.setItem('crh_students_v1', JSON.stringify({ version: 1, rosters: r }));
}, classes);
