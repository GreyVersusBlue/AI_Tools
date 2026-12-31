// smoke-ask-elsewhere.mjs: a question stands in window A, window B stores something, A's question is answered: B's work is still there and
// A's press is done, or asked again, or said not to be done (AI-509). Every box of 001, 002, 008, 013, 022, 027, 033, 068, 123 and 124
// whose answer stores something. And after every answer a Space and an Enter, which may do nothing: the focus is never left on a button
// that stores, prints or makes. At the end the list of classes: one that was renamed or deleted elsewhere is picked.
//
//   node Tools/missing-work-tracker/test/smoke-ask-elsewhere.mjs   (npm run test:ask-elsewhere; port 11850)
//   ONLY=<part of a label>
//
// B is a page of its own, so another renderer PROCESS, and stores while the question stands: a confirm() that is stubbed, or a store from
// the same process, hides the fault this is about. The suite also answers real confirm() and prompt() boxes, so that it can be copied into
// a tree from before AI-509 and show it: 90 of its cases (187 then) lost B's work there (v1107).
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11850, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '';
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0; const lost = [];
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };

const now = Date.now(), T = new Date(now), iso = T.getFullYear() + '-' + String(T.getMonth() + 1).padStart(2, '0') + '-' + String(T.getDate()).padStart(2, '0');
const NM = ['Ana Fox', 'Bob Li', 'Cy Orr', 'Di Ray'], text = NM.join('\n');
const pass = (id, name) => ({ id, name, destId: 'd1', destLabel: 'Restroom', outMs: now - 6e5, outStr: '8:00', outHour: 8, inMs: now - 3e5, inStr: '8:05', durationMin: 5, note: '' });
const tap = (id, name) => ({ id, name, tagLabel: 'Manual', cat: 'other', delta: 1, ts: '8:00' });
const sets = (key, mk) => ({ [key]: { current: 'Mine', sets: { Mine: mk('Mine'), Other: mk('Other') } } });
const s001 = x => sets('hall-pass-log-sections', n => ({ name: n, namesText: text, log: [pass('e1', 'Ana Fox')], outNow: [], history: [], ...x }));
const teams = { teams: [{ id: 't1', name: 'Reds', color: '' }, { id: 't2', name: 'Blues', color: '' }], teamOf: { 'Ana Fox': 't1', 'Bob Li': 't2' }, teamBank: { t1: 5, t2: 6 }, teamDay: { t1: 1 }, teamLog: [] };
const s008 = x => sets('behavior-points-tracker-sections', n => ({ name: n, namesText: text, points: { 'Ana Fox': 1 }, posCount: { 'Ana Fox': 1 }, negCount: {}, log: [tap('L1', 'Ana Fox')], history: [], ...x }));
const docs = [{ id: 'D1', label: 'Safety Contract', body: 'b', fee: '' }, { id: 'D2', label: 'Goggles', body: '', fee: '' }];
const s013 = (x = {}) => ({ lsct_current_v1: 'Mine', lsct_sections_v1: Object.fromEntries(['Mine', 'Other'].map(n => [n, { roster: NM, documents: x.documents || docs, contracts: { 'Ana Fox': { docs: { D1: { signed: true, date: iso } }, note: '' } }, dueDate: '', rosterName: '', idNames: {} }])) });
const s033 = () => ({ sslt_current_v1: 'Mine', sslt_sections_v1: Object.fromEntries(['Mine', 'Other'].map(n => [n, { roster: NM, logs: { 'Ana Fox': [{ id: 'E1', date: iso, book: 'Holes', pagesTo: 12, minutes: 5 }, { id: 'E2', date: iso, book: 'Hatchet', pagesTo: 3, minutes: 5 }] }, finished: {} }])) });
const cfg = n => ({ name: n, names: text, mode: 'count', splitValue: '2', strategy: 'random', oddMode: 'extra', namingMode: 'number', customNames: '', keepApart: [], keepTogether: [], absentNames: [], pairHistory: { 'Ana Fox␟Bob Li': { gen: 1, count: 1 } }, pairGen: 1, rosterName: '', idNames: {},
  roleHistory: { 'Ana Fox': { counts: { Reader: 2 }, last: {} } }, rolesText: 'Reader\nWriter', projectTeams: { v: 1, since: iso, counted: iso, days: 1, teams: [{ name: 'Team 1', members: ['Ana Fox', 'Bob Li'], tasks: 'old task' }, { name: 'Team 2', members: ['Cy Orr', 'Di Ray'], tasks: '' }] } });
const s002 = () => ({ 'gtg:list': ['Mine', 'Other'], 'gtg:current': 'Mine', 'gtg:data:Mine': cfg('Mine'), 'gtg:data:Other': cfg('Other') });
const s022 = () => ({ lgrr_current: 'Mine', lgrr_rosters: Object.fromEntries(['Mine', 'Other'].map(n => [n, { name: n, students: text, roles: [{ name: 'Reader', duty: '' }, { name: 'Writer', duty: '' }], stations: [{ name: 'S1', equipment: 'x' }], mode: 'count', splitValue: 2, equipment: [{ item: 'Scale', count: 3 }], history: { 'Ana Fox': ['Reader'] }, keepApart: [], absent: [] }])) });
const mt = id => ({ id, date: iso, together: true, wholeClassCheckpoint: 'Ch 1', groups: [{ label: 'Group 1', assignment: NM.map(n => ({ name: n, role: 'Reader' })) }], vocab: [] });
const s027 = () => ({ 'novel-study-circles-current': 'Mine', 'novel-study-circles': Object.fromEntries(['Mine', 'Other'].map(n => [n, { name: n, students: text, bookTitle: 'Holes', mode: 'count', splitValue: 2, groups: [{ label: 'Group 1', members: NM, checkpoint: '' }], roles: [{ name: 'Reader' }], together: true, history: { 'Ana Fox': ['Reader'] }, meetings: [mt('M1'), mt('M2')], schedule: null }])),
  'novel-study-units': { Unit: { name: 'Unit', projectNames: ['Mine'] }, Unit2: { name: 'Unit2', projectNames: [] } }, 'novel-study-units-current': 'Unit' });
const contact = (id, o) => ({ id, student: 'Ana Fox', date: iso, method: 'Phone call', reason: 'Other', initials: '', outcome: o });
const s068 = () => ({ pcl_roster_v1: NM, pcl_entries_v1: [contact('c1', 'one'), contact('c2', 'two')], np_rosters: { P1: NM, P2: ['Eva Orr'] } });
const stu = NM.map((n, i) => ({ id: 's' + i, name: n }));
const s123 = () => ({ alc_v1: { v: 1, data: { v: 1, current: 'Mine', sections: Object.fromEntries(['Mine', 'Other'].map(n => [n, { rosterName: 'P1', students: stu, days: { [iso]: { a: { s0: 'P' }, l: {} } } }])) } } });
const s124 = () => ({ mwt_v1: { v: 1, data: { v: 1, current: 'Mine', teacher: '', sections: Object.fromEntries(['Mine', 'Other'].map(n => [n, { rosterName: 'P1', students: stu, assignments: [{ id: 'a1', title: 'Essay', due: iso }, { id: 'a2', title: 'Map', due: '' }], cells: { a1: { s0: 'M' } } }])) } } });

/* where each tool keeps its classes: get(store) -> { name: record }; add(record) = one thing more in a class, with zzB in it */
const FILES = { '001': '001-hall-pass-log', '002': '002-group-team-generator', '008': '008-behavior-points-tracker', '013': '013-lab-safety-contract-tracker', '022': '022-lab-group-role-randomizer', '027': '027-novel-study-circles-manager', '033': '033-ssr-log-tracker', '068': '068-parent-contact-log', '123': '123-attendance-lunch-count', '124': '124-missing-work-tracker' };
const KEYS = { '001': 'hall-pass-log-sections', '008': 'behavior-points-tracker-sections', '013': 'lsct_sections_v1', '022': 'lgrr_rosters', '027': 'novel-study-circles', '033': 'sslt_sections_v1', '068': 'pcl_entries_v1', '123': 'alc_v1', '124': 'mwt_v1' };
/* what B does, in B's page */
function work([id, key, what, about, iso]) {
  const J = k => JSON.parse(localStorage.getItem(k)), put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  if (id === '002') {
    if (what === 'made') { const c = J('gtg:data:Other'); c.name = 'zzB'; put('gtg:data:zzB', c); put('gtg:list', [...J('gtg:list'), 'zzB']); return; }
    if (what === 'gone') { localStorage.removeItem('gtg:data:Mine'); put('gtg:list', ['Other']); localStorage.setItem('gtg:current', 'Other'); return; }
    const k = 'gtg:data:' + (what === 'other' ? 'Other' : 'Mine'), c = J(k);
    if (what === 'about') { if (about === 'pairs') c.pairHistory['Ana Fox␟zzB'] = { gen: 1, count: 1 }; else if (about === 'roles') c.roleHistory.zzB = { counts: { Reader: 1 }, last: 'Reader' }; else c.projectTeams.teams[0].tasks = 'zzB'; }
    c.keepApart.push(['Cy Orr', 'zzB']); put(k, c); return;
  }
  if (what === 'unit') { const u = J('novel-study-units'); u.Unit.projectNames.push('zzB'); put('novel-study-units', u); return; }
  if (what === 'unit gone') { const u = J('novel-study-units'); delete u.Unit; put('novel-study-units', u); localStorage.setItem('novel-study-units-current', 'Unit2'); return; }
  if (what === 'unit renamed') { const u = J('novel-study-units'); u.zzB = { ...u.Unit, name: 'zzB' }; delete u.Unit; put('novel-study-units', u); localStorage.setItem('novel-study-units-current', 'zzB'); return; }
  if (what === 'unit made') { const u = J('novel-study-units'); u['New Unit'] = { name: 'New Unit', projectNames: ['zzB'] }; put('novel-study-units', u); return; }
  if (what === 'unit other') { const u = J('novel-study-units'); u.Unit2.projectNames.push('zzB'); put('novel-study-units', u); return; }
  const all = J(key), box = id === '001' || id === '008' ? all.sets : id === '123' || id === '124' ? all.data.sections : all;
  if (id === '068') {
    if (what === 'gone') all.splice(0, 1);
    else if (what === 'about') all.find(x => x.id === 'c1').outcome = 'zzB';
    else all.push({ ...all[0], id: 'c9', outcome: 'zzB' });
    put(key, all); return;
  }
  if (what === 'made') { box.zzB = { ...box.Other, name: 'zzB' }; put(key, all); return; }
  if (what === 'gone' || what === 'renamed') {
    if (what === 'renamed') { box.zzB = box.Mine; if (box.zzB.name) box.zzB.name = 'zzB'; }
    delete box.Mine; const to = what === 'renamed' ? 'zzB' : 'Other';
    if (id === '001' || id === '008') all.current = to; else if (all.data) all.data.current = to;
    const cur = { '013': 'lsct_current_v1', '022': 'lgrr_current', '027': 'novel-study-circles-current', '033': 'sslt_current_v1' }[id]; if (cur) localStorage.setItem(cur, to);
    put(key, all); return;
  }
  const s = box[what === 'other' ? 'Other' : 'Mine'];
  if (id === '001') s.log.unshift({ ...s.log[0], id: 'zz1', note: 'zzB' });
  if (id === '008') {
    if (what === 'about' && about) { if (about === 'team') s.teams[0].name = 'zzB'; else s.teamLog.push({ id: 'z', team: 't1', delta: 1, label: 'zzB', ts: '8:00' }); }
    else { s.log.unshift({ ...(s.log[0] || {}), id: 'zz1', name: 'Bob Li', delta: 1, note: 'zzB' }); s.points['Bob Li'] = 1; s.posCount['Bob Li'] = 1; }
  }
  if (id === '013') { if (what === 'about' && about === 'doc') s.documents[1].body = 'zzB'; else { s.contracts['Bob Li'] = { docs: { D1: { signed: true, date: iso }, D2: { signed: true, date: iso } }, note: 'zzB' }; } }
  if (id === '022') { if (what === 'about' && about === 'roles') s.roles.push({ name: 'zzB', duty: '' }); else if (what === 'about' && about === 'stations') s.stations.push({ name: 'zzB', equipment: '' }); else if (what === 'about' && about === 'history') s.history.zzB = ['Reader']; else s.keepApart.push(['Cy Orr', 'zzB']); }
  if (id === '027') { if (what === 'about' && about === 'history') s.history.zzB = ['Reader']; else if (what === 'about' && about === 'meeting') s.meetings.find(m => m.id === 'M1').wholeClassCheckpoint = 'zzB'; else { const m = JSON.parse(JSON.stringify(s.meetings[0])); m.id = 'M9'; m.wholeClassCheckpoint = 'zzB'; s.meetings.push(m); } }
  if (id === '033') { if (what === 'about' && about === 'entry') s.logs['Ana Fox'].find(e => e.id === 'E1').book = 'zzB'; else s.logs['Cy Orr'] = [{ id: 'z1', date: iso, book: 'zzB', pagesTo: 1, minutes: 1 }]; }
  if (id === '123') s.days['2026-01-05'] = { a: { s1: 'A' }, l: {} };
  if (id === '124') { if (what === 'about' && about === 'essay') s.assignments[0].title = 'zzB'; else s.assignments.push({ id: 'z9', title: 'zzB', due: '' }); }
  put(key, all);
}
const dump = p => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const mine = (d, id) => (id === '002' ? JSON.parse(d['gtg:data:Mine'] || 'null') : (all => (id === '001' || id === '008' ? all.sets : id === '123' || id === '124' ? all.data.sections : all).Mine)(JSON.parse(d[KEYS[id]])));
/* every class but the open one, and the open one, without which is open */
const classes = (d, id) => (id === '002' ? Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith('gtg:data:')).map(([k, v]) => [k, JSON.parse(v)])) : id === '123' || id === '124' ? JSON.parse(d[KEYS[id]]).data.sections : id === '001' || id === '008' ? JSON.parse(d[KEYS[id]]).sets : JSON.parse(d[KEYS[id]]));
const units = d => JSON.parse(d['novel-study-units'] || '{}');
/* 123 keeps no free text: B's mark is an A on a day of its own */
const has = (v, id) => (id === '123' ? JSON.stringify(v || {}).includes('2026-01-05') || JSON.stringify(Object.keys(v || {})).includes('zzB') : JSON.stringify(v || {}).includes('zzB'));

/* [tool, box, seed, press, work of B: [what...], about, done(store) -> is A's press done, { type } ] */
/* 124 keeps these in a folded part */
const pressIn = async (p, sel) => { await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await p.click(sel); };
const card = n => p => p.click('.student-card[data-name="' + n + '"]');
const CLASS = ['other', 'about', 'gone', 'renamed'], NEW = ['other', 'mine', 'made'];
/* 008: opened from 002 with teams in the link */
const link = async p => { const l = await p.evaluate(() => '?teams=' + window.StateLink.encodeState({ v: 1, name: 'x', groups: [{ label: 'Falcons', members: ['Ana Fox', 'Cy Orr'] }, { label: 'Owls', members: ['Bob Li'] }] })); await p.goto(p.url() + l, { waitUntil: 'commit' }); await p.waitForTimeout(500); };
const HERE = ['other', 'mine', 'gone', 'renamed'];
const made = id => d => !!classes(d, id)[id === '002' ? 'gtg:data:Fresh' : 'Fresh'];
const gone = id => d => !mine(d, id);
const B = [
  ['001', 'sign out over the budget', s001({ weeklyBudget: 1 }), card('Ana Fox'), HERE, '', d => mine(d, '001').outNow.length === 1],
  ['001', 'sign out with approval', s001({ approvalNames: ['Bob Li'] }), card('Bob Li'), HERE, '', d => mine(d, '001').outNow.length === 1],
  ['001', 'the note of a pass', s001({ armedDestId: 'd2' }), card('Bob Li'), HERE, '', d => mine(d, '001').outNow.length === 1 && mine(d, '001').outNow[0].note === 'Fresh', { text: 1 }],
  ['001', 'archive', s001(), p => p.click('#archiveBtn'), ['other', 'mine', 'gone'], '', d => mine(d, '001').history.length === 1],
  ['001', 'new section', s001(), p => p.click('#newSetBtn'), NEW, '', made('001'), { text: 1 }],
  ['001', 'delete', s001(), p => p.click('#deleteSetBtn'), CLASS, '', gone('001')],
  ['008', 'award all', s008(), p => p.click('#awardAllBtn'), HERE, '', d => mine(d, '008').points['Di Ray'] === 1],
  ['008', 'the note of an award for all', s008({ noteMode: true }), p => p.click('#awardAllBtn'), HERE, '', d => mine(d, '008').log.filter(e => e.note === 'Fresh').length === 4, { text: 1 }],
  ['008', 'the note of a point', s008({ noteMode: true }), card('Di Ray'), HERE, '', d => mine(d, '008').log[0].note === 'Fresh', { text: 1 }],
  ['008', 'archive', s008(), p => p.click('#archiveBtn'), ['other', 'mine', 'gone'], '', d => mine(d, '008').history.length === 1],
  ['008', 'undo the day', s008(), p => p.click('#clearDayBtn'), CLASS, '', d => !mine(d, '008').log.length],
  ['008', 'remove a team', s008(teams), p => p.click('[data-remove-team="t1"]'), ['other', 'mine', 'about', 'gone'], 'team', d => mine(d, '008').teams.length === 1],
  ['008', 'deal again', s008(teams), p => p.click('#dealTeamsBtn'), ['other', 'mine', 'gone'], '', d => Object.keys(mine(d, '008').teamOf).length === 4],
  ['008', 'reset the totals', s008(teams), p => p.click('#resetTeamsBtn'), ['other', 'mine', 'about', 'gone'], 'total', d => !Object.values(mine(d, '008').teamBank || {}).some(Boolean)],
  ['008', 'replace the teams from the link', s008(teams), link, ['other', 'mine', 'about', 'gone', 'renamed'], 'total', d => mine(d, '008').teams.some(t => t.name === 'Falcons')],
  ['008', 'new section', s008(), p => p.click('#newSetBtn'), NEW, '', made('008'), { text: 1 }],
  ['008', 'delete', s008(), p => p.click('#deleteSetBtn'), CLASS, '', gone('008')],
  ['013', 'remove a document', s013(), p => p.click('[data-remove-doc="D2"]'), ['other', 'mine', 'about', 'gone'], 'doc', d => mine(d, '013').documents.length === 1],
  ['013', 'the lab rules again', s013({ documents: [...docs, { id: 'D3', label: 'Rules', body: '', fee: '', rules: [{ symbol: 'none', text: 'r' }] }] }), p => p.click('#addRulesDocBtn'), ['other', 'mine', 'gone'], '', d => mine(d, '013').documents.length === 4],
  ['013', 'mark all as signed', s013(), p => p.click('#markAllSignedBtn'), ['other', 'about', 'gone'], '', d => mine(d, '013').contracts['Di Ray'].docs.D2.signed],
  ['013', 'new class', s013(), p => p.click('#newSectionBtn'), NEW, '', made('013'), { text: 1 }],
  ['013', 'delete', s013(), p => p.click('#deleteSectionBtn'), CLASS, '', gone('013')],
  ['033', 'delete an entry', s033(), async p => { await p.click('.student-item >> nth=0'); await p.click('[data-del="E1"]'); }, ['other', 'mine', 'about', 'gone'], 'entry', d => mine(d, '033').logs['Ana Fox'].length === 1],
  ['033', 'new class', s033(), p => p.click('#newSectionBtn'), NEW, '', made('033'), { text: 1 }],
  ['033', 'delete', s033(), p => p.click('#deleteSectionBtn'), CLASS, '', gone('033')],
  ['002', 'reset the pairings', s002(), p => p.click('#reset-pair-history-btn'), ['other', 'mine', 'about', 'gone'], 'pairs', d => !Object.keys(mine(d, '002').pairHistory).length],
  ['002', 'reset the roles', s002(), p => p.click('#reset-roles-btn'), ['other', 'mine', 'about', 'gone'], 'roles', d => !mine(d, '002').roleHistory],
  ['002', 'replace the project teams', s002(), async p => { await p.click('#generate-btn'); await p.click('#pt-start-btn'); }, ['other', 'mine', 'about', 'gone'], 'teams', d => /started/.test(d.said)],
  ['002', 'dissolve the project teams', s002(), p => p.click('#pt-dissolve-btn'), ['other', 'mine', 'about', 'gone'], 'teams', d => !mine(d, '002').projectTeams],
  ['002', 'new class', s002(), p => p.click('#new-config-btn'), NEW, '', made('002'), { text: 1 }],
  ['002', 'delete', s002(), p => p.click('#delete-config-btn'), ['other', 'about', 'gone'], 'pairs', gone('002')],
  ['022', 'a role preset', s022(), async p => p.selectOption('#rolePresetSelect', await p.evaluate(() => [...document.querySelectorAll('#rolePresetSelect option')].pop().value)), ['other', 'mine', 'about', 'gone'], 'roles', d => mine(d, '022').roles.length === 4],
  ['022', 'stations from the equipment', s022(), async p => { await p.click('label[for="mode-equip"]'); await p.click('#equipToStationsBtn'); }, ['other', 'mine', 'about', 'gone'], 'stations', d => mine(d, '022').stations.length > 1 && /Station 1/.test(mine(d, '022').stations[0].name)],
  ['022', 'reset the roles held', s022(), p => p.click('#resetHistoryBtn'), ['other', 'mine', 'about', 'gone'], 'history', d => !Object.keys(mine(d, '022').history).length],
  ['022', 'new roster', s022(), p => p.click('#newRosterBtn'), NEW, '', made('022'), { text: 1 }],
  ['022', 'delete', s022(), p => p.click('#deleteRosterBtn'), CLASS, '', gone('022')],
  ['027', 'reset the roles held', s027(), p => p.click('#resetHistoryBtn'), ['other', 'mine', 'about', 'gone'], 'history', d => !Object.keys(mine(d, '027').history).length],
  ['027', 'delete a meeting', s027(), async p => { await p.evaluate(() => document.querySelectorAll('#meetingHistory details').forEach(x => { x.open = true; })); await p.click('[data-del-meeting="M1"]'); }, ['other', 'mine', 'about', 'gone'], 'meeting', d => !mine(d, '027').meetings.some(m => m.id === 'M1')],
  ['027', 'new project', s027(), p => p.click('#newProjectBtn'), NEW, '', made('027'), { text: 1 }],
  ['027', 'delete', s027(), p => p.click('#deleteProjectBtn'), CLASS, '', gone('027')],
  ['027', 'new unit', s027(), p => p.click('#newUnitBtn'), ['unit other'], '', d => !!units(d).Fresh, { text: 1 }],
  ['027', 'new unit of the same name', s027(), p => p.click('#newUnitBtn'), ['unit made'], '', d => units(d)['New Unit'].projectNames.length === 1, { text: 1, name: 'New Unit' }],
  ['027', 'delete a unit', s027(), p => p.click('#deleteUnitBtn'), ['unit', 'unit other', 'unit gone', 'unit renamed'], '', d => !units(d).Unit],
  ['068', 'delete a contact', s068(), p => p.click('[data-delete="c1"]'), ['other', 'about', 'gone'], '', d => !JSON.parse(d.pcl_entries_v1).some(x => x.id === 'c1')],
  ['068', 'load a roster', s068(), p => p.click('#loadNamePickerBtn'), ['other'], '', d => d.box === 'Eva Orr', { text: 1, name: 'P2' }],
  ['123', 'remove a class', s123(), p => p.click('#removeSectionBtn'), CLASS, '', gone('123')],
  ['124', 'remove a class', s124(), p => pressIn(p, '#removeSectionBtn'), CLASS, '', gone('124')],
  ['124', 'remove an assignment', s124(), p => pressIn(p, '[data-f="del|a1"]'), ['other', 'mine', 'about', 'gone'], 'essay', d => !mine(d, '124').assignments.some(a => a.id === 'a1')],
];
/* and one box of each tool in a window that was told nothing of the store (a storage event can be late): the look after the answer is enough */
const DEAF = ['001 delete', '002 reset the pairings', '008 undo the day', '013 delete', '022 reset the roles held', '027 delete a meeting', '033 delete an entry', '068 delete a contact', '123 remove a class', '124 remove an assignment'];
const CASES = B.flatMap(b => b[4].map(what => [...b.slice(0, 4), what, b[5], b[6], b[7]])).concat(B.filter(b => DEAF.includes(b[0] + ' ' + b[1])).flatMap(b => ['other', 'about', 'gone'].map(what => [...b.slice(0, 4), what, b[5], b[6], { ...b[7], deaf: true }])));
for (const [id, box, seed, press, what, about, done, o = {}] of CASES) {
  const label = id + ' ' + box + ', B: ' + what + (o.deaf ? ', not heard' : ''); if (ONLY && !label.includes(ONLY)) continue;
  const A = await prepPage(browser, BASE, { width: 1280, height: 900 }), errors = []; A.setDefaultTimeout(5000); A.on('pageerror', e => errors.push(String(e)));
  try {
    await A.goto(BASE + '/robots.txt'); await A.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, seed);
    const b = await A.context().newPage(); await b.goto(BASE + '/robots.txt');
    if (o.deaf) await A.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true));
    await A.goto(BASE + '/Tools/' + FILES[id] + '.html', { waitUntil: 'load' }); await settle(A, 80);
    const elsewhere = async () => { await b.evaluate(work, [id, KEYS[id], what, about, iso]); return dump(b); }, name = o.name || 'Fresh';
    let mid = null, native = false; const over = new Promise(r => { A.once('dialog', async d => { native = true; mid = await elsewhere(); await b.waitForTimeout(150); await d.accept(o.text ? name : undefined); r(); A.on('dialog', x => x.accept(o.text ? name : undefined)); }); });
    const q = () => A.evaluate(() => { const d = document.querySelector('#leaveAsk'); return d && d.open ? { why: (d.querySelector('.la-why') || {}).textContent || '', text: d.innerText, focus: document.activeElement.dataset.answer || document.activeElement.id, yes: d.querySelector('[data-answer="remove"]:not([hidden])') ? 'remove' : 'keep' } : null; });
    const yes = async () => { if ((await q()).why) await settle(A, 450); if (await A.locator('#leaveAskText').count()) { if (await A.evaluate(() => document.querySelector('#leaveAskText').tagName) === 'SELECT') await A.selectOption('#leaveAskText', name); else await A.fill('#leaveAskText', name); await A.click('#leaveAsk [data-answer="keep"]'); } else await A.click('#leaveAsk [data-answer="' + (await q()).yes + '"]'); await settle(A, 200); };
    await press(A); await settle(A, 60);
    if (native) await over;
    else {
      const first = await q(); if (!ok(first, label + ': a question stands')) continue;
      mid = await elsewhere(); await settle(A, 150); await yes();
      /* the note comes first, then the question about all */
      if (o.text && box.includes('for all') && await q()) { await settle(A, 300); await yes(); }      // its button lies where the first one was: at once it would be a double click
    }
    await settle(A, 200);
    const read = async () => Object.assign(await dump(A), { said: await A.evaluate(() => document.body.innerText), box: await A.evaluate(() => (document.querySelector('#rosterInput') || {}).value) });
    const after = await read(), again = await q(), same = (x, y) => JSON.stringify(classes(x, id)) === JSON.stringify(classes(y, id)) && JSON.stringify(units(x)) === JSON.stringify(units(y));
    const all = d => (id === '068' ? JSON.parse(d.pcl_entries_v1) : what.startsWith('unit') ? units(d) : classes(d, id));
    if (what === 'unit gone' || what === 'unit renamed') { ok(!again && same(after, mid) && /renamed or deleted in another tab/.test(after.said), label + ': nothing is done, and it is said'); if (what === 'unit renamed') ok(has(units(after), id) && after['novel-study-units-current'] === 'zzB', label + ': the unit is there under its new name'); }
    else if (what === 'gone') {      // deleted there: it does not come back
      const back = id === '068' ? JSON.parse(after.pcl_entries_v1).length !== 1 : !!mine(after, id);
      if (!ok(!back, label + ': what was deleted there stays deleted')) lost.push(label);
      ok(!again && /another tab|deleted|removed/.test(after.said) || id === '068', label + ': and it is said');
      if (process.env.DIFF && !same(after, mid)) console.log(JSON.stringify(classes(mid, id)) + '\n' + JSON.stringify(classes(after, id)));
      ok(native || same(after, mid), label + ': and nothing is done in the class that is open now');
    } else {
      if (!ok(has(all(after), id), label + ': the other window’s work is there')) lost.push(label);
      if (what === 'renamed') ok(!again, label + ': not asked about whichever class is open now');
      let did = false; try { did = !!done(after); } catch (e) { did = false; }
      if (again) {
        ok(/another tab|while this was open/.test(again.why), label + ': asked again, with why'); ok(same(after, mid), label + ': nothing done yet');
        if (process.env.LIST) console.log('  again  ' + label);
        await yes(); const then = await read(); let d2 = false; try { d2 = !!done(then); } catch (e) { d2 = false; } ok(d2, label + ': and a second yes does it');
      } else if (!did) { ok(/another tab/.test(after.said), label + ': not done, and it is said'); ok(same(after, mid), label + ': nothing else changed'); if (process.env.LIST) console.log('  said   ' + label); }
      else ok(!(what === 'about' && !native) , label + ': not done on an old picture');
      if (what === 'other' || what === 'unit other' || what === 'made') ok(did && !again, label + ': another class changed, so it is done at once');
    }
    ok(!errors.length, label + ': no page errors ' + errors);
  } catch (e) { failed++; console.log('  FAIL ' + label + ' threw: ' + String(e.stack).split('\n').slice(0, 3).join(' ')); }
  finally { await A.context().close(); }
}
/* ---- the next Space or Enter after an answer presses nothing ---- */
/* where the focus is when the button that asked went with what it removed: the same button of the next one, or the heading of the part */
const AFTER = { '008 remove a team': '[data-remove-team="t2"]', '027 delete a meeting': '[data-del-meeting="M2"]', '033 delete an entry': '[data-del="E2"]', '068 delete a contact': '[data-delete="c2"]', '124 remove an assignment': '[data-f="del|a2"]',
  '013 remove a document': '.card-title[data-ask-rest]', '002 dissolve the project teams': '.card-title[data-ask-rest]', '027 delete a unit': '.card-title[data-ask-rest]' };
for (const [id, box, seed, press, , , , o = {}] of B) for (const way of ['yes, then Space', 'yes with Enter held, then Enter', 'no and Escape']) {
  const label = id + ' ' + box + ', ' + way; if (ONLY && !label.includes(ONLY)) continue;
  const A = await prepPage(browser, BASE, { width: 1280, height: 900 }), errors = []; A.setDefaultTimeout(5000); A.on('pageerror', e => errors.push(String(e)));
  try {
    await A.addInitScript(() => { window.print = () => { window.__printed = true; }; });
    await A.goto(BASE + '/robots.txt'); await A.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, seed);
    await A.goto(BASE + '/Tools/' + FILES[id] + '.html', { waitUntil: 'load' }); await settle(A, 80);
    const stands = () => A.evaluate(() => !!document.querySelector('#leaveAsk[open]')), Q = '#leaveAsk ', shut = async () => { if (await stands()) { await A.keyboard.press('Escape'); await settle(A, 200); } };
    const still = async what => { const was = await dump(A); await A.keyboard.press(what); await settle(A, 200); const now = await dump(A), odd = Object.keys({ ...was, ...now }).filter(k => was[k] !== now[k]); ok(!odd.length && !await A.evaluate(() => window.__printed || !!document.fullscreenElement), label + ': ' + what + ' after it does nothing ' + odd); };
    /* a button that asked: the focus is on it, or on something that can be seen, not lost (013 shows the new copy of the rules, above its button) */
    const seen = async asker => { if (!asker) return; const f = await A.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return { tag: a.tagName, in: a === window.__asker || r.width > 0 && r.bottom > 0 && r.top < innerHeight, ring: a.matches(':focus-visible') ? getComputedStyle(a).outlineStyle : 'none' }; }); ok(f.tag !== 'BODY' && f.in, label + ': the focus is somewhere on the screen ' + JSON.stringify(f)); if (way.includes('held')) ok(f.ring !== 'none', label + ': ... with a ring for who uses the keyboard ' + JSON.stringify(f)); if (process.env.LIST) console.log('  focus  ' + label + ': ' + await A.evaluate(() => { const a = document.activeElement; return a.outerHTML.slice(0, 90).replace(/\s+/g, ' '); })); };
    await A.evaluate(() => document.addEventListener('click', e => { if (e.isTrusted && !e.target.closest('#leaveAsk')) window.__asker = e.target.closest('button'); }, true));
    await press(A); await settle(A, 100); if (!ok(await stands(), label + ': a question stands')) continue;
    const asker = await A.evaluate(() => !!window.__asker);
    if (way.startsWith('yes')) {
      for (let n = 0; n < 3 && await stands(); n++) {
        if (n) await settle(A, 450);      // the next question lies where the last one was: as a person would
        if (await A.locator('#leaveAskText').count()) { if (await A.evaluate(() => document.querySelector('#leaveAskText').tagName) === 'SELECT') await A.selectOption('#leaveAskText', o.name); else await A.fill('#leaveAskText', o.name || 'Fresh'); }
        const y = Q + '[data-answer="' + (await A.locator(Q + '[data-answer="remove"]:not([hidden])').count() ? 'remove' : 'keep') + '"]';
        if (way.includes('held')) { await A.focus(y); await A.keyboard.down('Enter'); await settle(A, 200); const was = JSON.stringify(await dump(A)), up = await stands(); for (let i = 0; i < 6; i++) { await A.keyboard.down('Enter'); await A.waitForTimeout(30); } await A.keyboard.up('Enter'); await settle(A, 60); ok(up === await stands() && was === JSON.stringify(await dump(A)), label + ': the key that is still down presses nothing'); }
        else { await A.click(y); await settle(A, 200); }
      }
      const to = AFTER[id + ' ' + box]; if (to) ok(await A.evaluate(s => document.activeElement.matches(s), to), label + ': the focus is on ' + to);
      await seen(asker); await still(way.endsWith('Space') ? 'Space' : 'Enter');
    } else {
      let was = JSON.stringify(await dump(A)); const no = Q + '[data-answer="cancel"]:not([hidden])';
      if (await A.locator(no).count()) { await A.click(no); await settle(A, 200); ok(was === JSON.stringify(await dump(A)), label + ': No changes nothing'); await seen(asker); await still('Space'); await shut(); await press(A); await settle(A, 100); was = JSON.stringify(await dump(A)); }
      await A.keyboard.press('Escape'); await settle(A, 200); ok(!await stands() && was === JSON.stringify(await dump(A)), label + ': Escape changes nothing'); await seen(asker); await still('Enter');
    }
    ok(!errors.length, label + ': no page errors ' + errors);
  } catch (e) { failed++; console.log('  FAIL ' + label + ' threw: ' + String(e.stack).split('\n').slice(0, 3).join(' ')); }
  finally { await A.context().close(); }
}
if (lost.length) console.log('LOST in ' + lost.length + ' cases:\n  ' + lost.join('\n  '));
/* ---- the list of classes: a class that is gone or has another name elsewhere is not opened, and never another one without a word ---- */
const PICK = { '001': ['#setSwitch', s001()], '002': ['#config-select', s002()], '008': ['#setSwitch', s008()], '013': ['#sectionSwitch', s013()], '022': ['#rosterSwitch', s022()], '027': ['#projectSwitch', s027()], '033': ['#sectionSwitch', s033()], '123': ['#sectionSelect', s123()], '124': ['#sectionSelect', s124()] };
const NAME = { '001': '#setName', '008': '#setName', '013': '#sectionName', '022': '#rosterName', '027': '#projectName', '033': '#sectionName' };      // 002, 123 and 124 have no box for it
/* B's part: each class of `list` gets another name, or goes */
function away([id, key, list, rename]) {
  const J = k => JSON.parse(localStorage.getItem(k)), put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  for (const n of list) {
    if (id === '002') { const c = J('gtg:data:' + n); localStorage.removeItem('gtg:data:' + n); if (rename) put('gtg:data:zz' + n, { ...c, name: 'zz' + n }); put('gtg:list', J('gtg:list').flatMap(x => (x !== n ? [x] : rename ? ['zz' + n] : []))); continue; }
    const all = J(key), box = id === '001' || id === '008' ? all.sets : id === '123' || id === '124' ? all.data.sections : all;
    if (rename) { box['zz' + n] = box[n]; if (box[n].name) box['zz' + n].name = 'zz' + n; } delete box[n]; put(key, all);
  }
}
for (const id of Object.keys(PICK)) for (const [what, list, rename, pick] of [['deleted', ['Other'], false, 'Other'], ['renamed', ['Other'], true, 'Other'], ['both renamed', ['Other', 'Mine'], true, 'Other'], ['the open one renamed, another picked', ['Mine'], true, 'Other']]) for (const deaf of [false, true]) {
  const label = `${id} the list of classes, ${what}${deaf ? ', not heard' : ''}`; if (ONLY && !label.includes(ONLY)) continue;
  const A = await prepPage(browser, BASE, { width: 1280, height: 900 }), errors = [], [sel, seed] = PICK[id]; A.setDefaultTimeout(5000); A.on('pageerror', e => errors.push(String(e)));
  try {
    await A.goto(BASE + '/robots.txt'); await A.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, seed); const b = await A.context().newPage(); await b.goto(BASE + '/robots.txt');
    if (deaf) await A.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true));
    await A.goto(BASE + '/Tools/' + FILES[id] + '.html', { waitUntil: 'load' }); await settle(A, 80); await A.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await A.focus(sel);
    await b.evaluate(away, [id, KEYS[id], list, rename]); await settle(A, 150); const mid = classes(await dump(A), id);
    const has1 = await A.evaluate(([s, n]) => [...document.querySelector(s).options].some(o => o.value === n), [sel, pick]); if (has1) await A.selectOption(sel, pick); await settle(A, 200);
    const now = await A.evaluate(([s, n]) => ({ list: document.querySelector(s).value, options: [...document.querySelector(s).options].map(o => o.value).filter(Boolean), name: n ? document.querySelector(n).value : null, said: document.body.innerText, bar: (document.querySelector('#leaveTold') || {}).textContent || '' }), [sel, NAME[id]]);
    const left = Object.keys(mid).map(k => k.replace('gtg:data:', '')).sort(), want = what.startsWith('the open') ? ['Other'] : what === 'both renamed' ? (id === '123' || id === '124' ? [''] : ['zzMine', 'zzOther']) : ['Mine'];
    ok(want.includes(now.list) && (now.name === null || now.name === now.list), `${label}: the list shows the class that is open (${now.list}, ${now.name})`);
    if (has1) ok(JSON.stringify(now.options.slice().sort()) === JSON.stringify(left), `${label}: and only the ones there are (${now.options})`);
    if (has1 && pick === 'Other' && list.includes('Other')) ok(/(was renamed or deleted|was removed) in another tab/.test(now.said) && now.said.includes('Other'), `${label}: it is said`);
    if (now.bar) ok(now.bar.includes('“Other” was') && now.bar.includes('“' + now.list + '”.'), `${label}: with the name of the open one: ${now.bar}`);
    ok(JSON.stringify(classes(await dump(A), id)) === JSON.stringify(mid), `${label}: picking stores nothing in any class`); ok(!errors.length, `${label}: no page errors ${errors}`);
  } catch (e) { failed++; console.log('  FAIL ' + label + ' threw: ' + String(e.stack).split('\n').slice(0, 3).join(' ')); }
  finally { await A.context().close(); }
}
for (const what of ['unit gone', 'unit renamed']) {
  const label = '027 the list of units, ' + what; if (ONLY && !label.includes(ONLY)) continue;
  const A = await prepPage(browser, BASE, { width: 1280, height: 900 }), seed = s027(); seed['novel-study-units-current'] = 'Unit2'; await A.goto(BASE + '/robots.txt'); await A.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, seed);
  const b = await A.context().newPage(); await b.goto(BASE + '/robots.txt'); await A.goto(BASE + '/Tools/' + FILES['027'] + '.html', { waitUntil: 'load' }); await settle(A, 80); await b.evaluate(work, ['027', KEYS['027'], what, '', iso]); await settle(A, 100);
  await A.selectOption('#unitSwitch', 'Unit'); await settle(A, 200); ok(await A.evaluate(() => document.querySelector('#unitSwitch').value === 'Unit2' && document.querySelector('#unitName').value === 'Unit2' && /“Unit” was renamed or deleted/.test(document.body.innerText)), label + ': it is said, and the list shows the open one'); await A.context().close();
}

await browser.close(); server.close();
console.log(`ask-elsewhere: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
