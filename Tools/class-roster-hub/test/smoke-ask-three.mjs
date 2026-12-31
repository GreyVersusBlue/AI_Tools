// smoke-ask-three.mjs: the questions of 006 Class Roster Hub, 042 Certificate & Award Maker and 060 Fitness & Skill Assessment Tracker that
// were confirm() and prompt() until AI-510. While one stands in window A, window B stores something: B's work is still there, and A's press is
// done, asked again, or said not to be done. Then 006 in two windows (the open class renamed, deleted or archived there; a period typed here and
// saved there; the Name Picker before 006 was opened), a store that is full in the middle of a rename or a delete, and how the boxes look.
//
//   node Tools/class-roster-hub/test/smoke-ask-three.mjs   (npm run test:ask-three; port 11870)
//   ONLY=<part of a label>  SHOTS=<folder>
//
// B is a page of its own, so another renderer process. Real confirm() and prompt() boxes are answered as well, so that the suite can be copied
// into a tree from before AI-510 and show what was lost there. Invented children only.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11870, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0; const lost = [];
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* ---- what is stored at the start ---- */
const rec = (id, name, preferred = '', say = '') => ({ id, name, preferred, say });
const hub = () => ({
  np_rosters: { 'P 1': ['Ana Fox', 'Bob Li', 'Cy Orr'], 'P 2': ['Eva Orr'], 'P 3': ['Fay Ox'] },
  crh_students_v1: { version: 1, rosters: {
    'P 1': { meta: { period: '1', subject: 'Biology', term: '2026-27', created: 1, updated: 1 }, students: [rec('a1', 'Ana Fox', 'Annie'), rec('a2', 'Bob Li'), rec('a3', 'Cy Orr', '', 'sigh')], orphans: [], archived: [rec('a9', 'Old Kid', 'Oldie')] },
    'P 2': { meta: { period: '2', subject: '', term: '' }, students: [rec('b1', 'Eva Orr', 'Evie')], orphans: [] },
    'P 3': { meta: {}, students: [rec('c1', 'Fay Ox', 'Faye')], orphans: [] } } },
  crh_archived_students: { 'P 1': ['Old Kid'] },
  crh_flags_v1: { v: 1, flags: { a2: { noCall: true }, b1: { noCall: true } } },
});
const cert = (name, o = {}) => ({ name, theme: 'elegant', border: 'double-line', logo: '', mode: 'batch', studentName: '', batchNames: 'Zed One\nZed Two', awardTitle: 'Certificate of Achievement', awardTitleCustom: '', reason: 'old reason', certDate: '2026-12-01', signature: '',
  signatureImage: '', qrUrl: '', orientation: 'landscape', perPage: 1, showGuides: false, stockInset: 0, seal: 'none', ribbon: 'none', ...o });
const tpl = (key, label) => ({ key, label, font: 'serif', color: '#112233', bg: '#ffffff', title: { color: '#112233', transform: 'none', style: 'normal', weight: 700, spacing: 'none', size: 'm' }, kicker: { color: '#112233' } });
const K = 'gvb-certificate-maker:';
const certs = o => () => ({ [K + 'list']: ['Mine', 'Other'], [K + 'current']: 'Mine', [K + 'data:Mine']: cert('Mine', o), [K + 'data:Other']: cert('Other'), [K + 'templates']: { v: 1, templates: [tpl('my-red', 'Red'), tpl('my-blue', 'Blue')] },
  'sslt_current_v1': 'P 1', 'sslt_sections_v1': { 'P 1': { roster: ['Ana Fox', 'Bob Li'], logs: { 'Ana Fox': [{ id: 'e1', date: '2026-12-02', book: 'Holes', pagesTo: 9, minutes: 90 }], 'Bob Li': [{ id: 'e2', date: '2026-12-02', book: 'Holes', pagesTo: 9, minutes: 5 }] }, finished: {} } } });
const EV = [{ id: 'e1', name: 'Mile run', type: 'time' }, { id: 'e2', name: 'Push-ups', type: 'count' }], fclass = n => ({ roster: ['Ana Fox', 'Bob Li'], events: EV, results: { 'Ana Fox|e2': n }, post: {} });
const PE = 'pe-tournament-stations', unit = { name: 'Fitness Day', stations: [{ id: 'st1', name: 'Push-ups', scored: true, scoreUnit: 'reps' }], scores: { st1: { 'Ana Fox': '20', 'Bob Li': '31' } } };
const fit = () => ({ [PE]: { current: 'Fitness Day', projects: { 'Fitness Day': unit } }, fsat_tracker_v1: { v: 2, current: 'P 1', classes: { 'P 1': fclass('11'), 'P 2': fclass('22'), 'P 3': fclass('33') } } });

/* ---- what window B does, in its own page ---- */
const J = `const J = k => JSON.parse(localStorage.getItem(k) || 'null') || {}, put = (k, v) => localStorage.setItem(k, JSON.stringify(v));`;
const hubMove = (from, to) => `const n = J('np_rosters'), c = J('crh_students_v1'), a = J('crh_archived_students'); ${to ? `n['${to}'] = n['${from}']; c.rosters['${to}'] = c.rosters['${from}']; if (a['${from}']) a['${to}'] = a['${from}'];` : ''} delete n['${from}']; delete c.rosters['${from}']; delete a['${from}']; put('np_rosters', n); put('crh_students_v1', c); put('crh_archived_students', a);`;
const hubAdd = (cls, id, name) => `const n = J('np_rosters'), c = J('crh_students_v1'); n['${cls}'] = (n['${cls}'] || []).concat('${name}'); (c.rosters['${cls}'] = c.rosters['${cls}'] || { meta: {}, students: [], orphans: [] }).students.push({ id: '${id}', name: '${name}', preferred: 'zzB', say: '' }); put('np_rosters', n); put('crh_students_v1', c);`;
const fitDo = code => `const d = J('fsat_tracker_v1'); ${code} put('fsat_tracker_v1', d);`;
const P = 'gvb-certificate-maker:data:', L = 'gvb-certificate-maker:list', T = 'gvb-certificate-maker:templates';
const zz = d => JSON.stringify(d).includes('zzB');

const FILES = { '006': '006-class-roster-hub', '042': '042-certificate-award-maker', '060': '060-fitness-skill-assessment-tracker' };
const dump = p => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => { const v = localStorage.getItem(k); try { return [k, JSON.parse(v)]; } catch { return [k, v]; } })));
/* what counts: not which class or preset is open */
const core = d => { const x = JSON.parse(JSON.stringify(d)); Object.keys(x).forEach(k => { if (!/^(np_|crh_|gvb-certificate-maker|fsat)/.test(k) || k === 'gvb-certificate-maker:current') delete x[k]; }); if (x.fsat_tracker_v1) delete x.fsat_tracker_v1.current; return JSON.stringify(x); };
const box = p => p.evaluate(() => {
  const d = document.querySelector('#leaveAsk'); if (d && d.open) return { title: d.querySelector('h2').textContent, why: (d.querySelector('.la-why') || {}).textContent || '', text: [...d.querySelectorAll('p')].map(x => x.textContent).join(' '), focus: document.activeElement.dataset.answer || document.activeElement.id, name: !!d.querySelector('#leaveAskText'), value: (d.querySelector('#leaveAskText') || {}).value, buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.dataset.answer + ': ' + b.textContent) };
  const o = document.querySelector('#confirmOverlay'); if (o && !o.hidden) return { title: document.querySelector('#confirmTitle').textContent, why: /another tab/.test(document.querySelector('#confirmBody').textContent) ? 'another tab' : '', text: document.querySelector('#confirmBody').textContent, own: true };
  return null;
});
const said = p => p.evaluate(() => document.body.innerText);
async function answer(p, name, say) {
  const q = await box(p); if (!q) return;
  if (q.own) await p.click('#confirmOkBtn');
  else { if (q.name) await p.fill('#leaveAskText', name); await p.click(say ? `#leaveAsk [data-answer="${say}"]` : (await p.locator('#leaveAsk [data-answer="remove"]').isVisible()) ? '#leaveAsk [data-answer="remove"]' : '#leaveAsk [data-answer="keep"]'); }
  await settle(p, 120);
}
async function open(id, seed, o = {}) {
  const p = await prepPage(browser, BASE, { width: o.w || 1280, height: o.h || 900 }); p.setDefaultTimeout(5000); p.errors = []; p.on('pageerror', e => p.errors.push(String(e)));
  await p.goto(BASE + '/robots.txt'); await p.evaluate(([s, dark]) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); }, [seed(), o.dark]);
  p.b = await p.context().newPage(); await p.b.goto(BASE + '/robots.txt'); p.elsewhere = code => p.b.evaluate(`(() => { ${J} ${code} })()`);
  if (o.deaf) await p.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true));
  await p.goto(BASE + '/Tools/' + FILES[id] + '.html', { waitUntil: 'load' }); await settle(p, 150); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  await p.bringToFront(); return p;
}

/* ---- the boxes: [tool, box, seed, press, name to type, done(store), { what B does: [code, what has to happen: done | again | said] }] ---- */
const tick = (...i) => async p => { for (const n of i) await p.click(`.stu-row >> nth=${n} >> input.pick`); await p.selectOption('#moveTarget', ''); await p.click('#moveBtn'); };
const rename = to => async p => { await p.fill('#rosterName', to); await p.click('#renameBtn'); };
const list = (d, c) => (d.np_rosters[c] || []).join();
const read = async p => { await p.selectOption('#thSource', 'reading'); await p.selectOption('#thSection', 'P 1'); await p.fill('#thMin', '60'); await p.click('#thFill'); };
const fill = async p => { await p.selectOption('#fromUnit', 'Fitness Day'); await p.click('#fromPreviewBtn'); await p.click('#fromApplyBtn'); }, score = (d, c = 'P 1') => ((d.fsat_tracker_v1.classes[c] || {}).results || {})['Ana Fox|e2'];
const B = [
  ['006', 'new roster', hub, p => p.click('#newRosterBtn'), 'Fresh', d => list(d, 'Fresh') === '' && !!d.np_rosters.Fresh, {
    'another class changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'this class changed': [hubAdd('P 1', 'zz', 'New There'), 'done'], 'the same name made': [hubAdd('Fresh', 'zz', 'New There'), 'second'] }],
  ['006', 'new roster, open the one that is there', hub, async p => { await p.click('#newRosterBtn'); if (await box(p)) await answer(p, 'P 2'); }, 'P 2', (d, p) => p === 'P 2', {
    'it is changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'it is deleted': [hubMove('P 2'), 'said'] }, { twice: true }],
  ['006', 'rename onto another', hub, rename('P 2'), '', d => !d.np_rosters['P 1'] && list(d, 'P 2') === 'Ana Fox,Bob Li,Cy Orr', {
    'a third class changed': [hubAdd('P 3', 'zz', 'New There'), 'done'], 'this class changed': [hubAdd('P 1', 'zz', 'New There'), 'anyway'], 'that class changed': [hubAdd('P 2', 'zz', 'New There'), 'again'],
    'that class renamed': [hubMove('P 2', 'zzB'), 'done'], 'this class deleted': [hubMove('P 1'), 'said'], 'this class renamed': [hubMove('P 1', 'zzB'), 'said'] }],
  ['006', 'move to a new roster', hub, tick(0, 1), 'Fresh', d => list(d, 'Fresh') === 'Ana Fox,Bob Li', {
    'another class changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'this class changed': [hubAdd('P 1', 'zz', 'New There'), 'done'], 'one of them taken off': [`const n = J('np_rosters'), c = J('crh_students_v1'); n['P 1'] = ['Bob Li', 'Cy Orr']; c.rosters['P 1'].students.shift(); c.rosters['P 1'].students[0].preferred = 'zzB'; put('np_rosters', n); put('crh_students_v1', c);`, 'again', d => list(d, 'Fresh') === 'Bob Li' && list(d, 'P 1') === 'Cy Orr'],
    'both taken off': [`const n = J('np_rosters'), c = J('crh_students_v1'); n['P 1'] = ['Cy Orr']; c.rosters['P 1'].students = [c.rosters['P 1'].students[2]]; c.rosters['P 1'].students[0].preferred = 'zzB'; put('np_rosters', n); put('crh_students_v1', c);`, 'said'],
    'the new class made there': [hubAdd('Fresh', 'zz', 'New There'), 'second', d => list(d, 'Fresh') === 'New There,Ana Fox,Bob Li'] }],
  ['006', 'clear the flags', hub, p => p.click('#clearFlagsBtn'), '', d => !Object.keys(d.crh_flags_v1.flags).length, {
    'a class changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'a flag set': [`const f = J('crh_flags_v1'); f.flags.c1 = { noCall: true }; f.zz = 1; put('crh_flags_v1', f); ${hubAdd('P 2', 'zz', 'New There')}`, 'again'], 'the flags cleared': [`put('crh_flags_v1', { v: 1, flags: {} }); ${hubAdd('P 2', 'zz', 'New There')}`, 'said'] }],
  ['006', 'delete', hub, p => p.click('#deleteRosterBtn'), '', d => !d.np_rosters['P 1'] && !d.crh_students_v1.rosters['P 1'] && !d.crh_archived_students['P 1'], {
    'another class changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'this class changed': [hubAdd('P 1', 'zz', 'New There'), 'again'], 'renamed': [hubMove('P 1', 'zzB'), 'said'], 'deleted': [hubMove('P 1'), 'said'] }],
  ['006', 'archive', hub, p => p.click('#archiveRosterBtn'), '', d => !d.np_rosters['P 1'] && d.crh_archive_v1.rosters[0].names.length > 2, {
    'another class changed': [hubAdd('P 2', 'zz', 'New There'), 'done'], 'this class changed': [hubAdd('P 1', 'zz', 'New There'), 'again'], 'renamed': [hubMove('P 1', 'zzB'), 'said'] }],
  ['006', 'delete an archived class', () => ({ ...hub(), crh_archive_v1: { version: 1, rosters: [{ name: 'Old 1', names: ['X Y'], archivedAt: 5 }], years: [{ label: '2025', rosters: [] }] } }), p => p.click('[data-drop-roster="0"]'), '', d => !d.crh_archive_v1.rosters.some(x => x.name === 'Old 1'), {
    'another one archived': [`const a = J('crh_archive_v1'); a.rosters.unshift({ name: 'zzB', names: ['Q R'], archivedAt: 6 }); put('crh_archive_v1', a);`, 'done'], 'it is restored': [`const a = J('crh_archive_v1'); a.rosters = [{ name: 'zzB', names: ['Q R'], archivedAt: 6 }]; put('crh_archive_v1', a);`, 'said'] }],
  ['042', 'new preset', certs(), p => p.click('#newPresetBtn'), 'Fresh', d => d[P + 'Fresh'] && d[P + 'Fresh'].batchNames === '' && d[L].includes('Fresh'), {
    'another one changed': [`const c = J('${P}Other'); c.reason = 'zzB'; put('${P}Other', c);`, 'done'], 'this one changed': [`const c = J('${P}Mine'); c.reason = 'zzB'; put('${P}Mine', c);`, 'done'],
    'the same name made': [`const c = J('${P}Other'); c.name = 'Fresh'; c.reason = 'zzB'; put('${P}Fresh', c); put('${L}', ['Mine', 'Other', 'Fresh']);`, 'second', d => d[P + 'Fresh'].reason === 'zzB'] }],
  ['042', 'delete a preset', certs(), p => p.click('#deletePresetBtn'), '', d => !d[P + 'Mine'] && !d[L].includes('Mine'), {
    'another one changed': [`const c = J('${P}Other'); c.reason = 'zzB'; put('${P}Other', c);`, 'done'], 'this one changed': [`const c = J('${P}Mine'); c.reason = 'zzB'; put('${P}Mine', c);`, 'again'],
    'renamed': [`const c = J('${P}Mine'); c.name = 'zzB'; put('${P}zzB', c); localStorage.removeItem('${P}Mine'); put('${L}', ['Other', 'zzB']);`, 'said'], 'deleted': [`localStorage.removeItem('${P}Mine'); put('${L}', ['Other']);`, 'said'] }],
  ['042', 'delete a template', certs({ theme: 'my-red' }), p => p.click('#tplRemove'), '', d => !JSON.stringify(d[T]).includes('my-red') && d[P + 'Mine'].theme === 'elegant', {
    'another one made': [`const t = J('${T}'); t.templates.push({ ...t.templates[0], key: 'my-zzb', label: 'zzB' }); put('${T}', t);`, 'done'], 'the preset changed': [`const c = J('${P}Mine'); c.reason = 'zzB'; put('${P}Mine', c);`, 'done'],
    'it is changed': [`const t = J('${T}'); t.templates[0].label = 'zzB'; put('${T}', t);`, 'again'], 'the preset deleted': [`localStorage.removeItem('${P}Mine'); put('${L}', ['Other']);`, 'said'] }],
  ['042', 'replace the names', certs(), read, '', d => /^Ana Fox/.test(d[P + 'Mine'].batchNames) && !/Zed/.test(d[P + 'Mine'].batchNames), {
    'another preset changed': [`const c = J('${P}Other'); c.reason = 'zzB'; put('${P}Other', c);`, 'done'], 'something else in this one': [`const c = J('${P}Mine'); c.signature = 'zzB'; put('${P}Mine', c);`, 'done'],
    'the names changed': [`const c = J('${P}Mine'); c.batchNames = 'Zed Three'; c.signature = 'zzB'; put('${P}Mine', c);`, 'again'], 'the readers changed': [`const s = J('sslt_sections_v1'); s['P 1'].logs['Bob Li'][0].minutes = 99; put('sslt_sections_v1', s);`, 'again', d => /Bob Li/.test(d[P + 'Mine'].batchNames)],
    'the class of the readers gone': [`put('sslt_sections_v1', { 'P 9': J('sslt_sections_v1')['P 1'] });`, 'said'], 'the preset deleted': [`localStorage.removeItem('${P}Mine'); put('${L}', ['Other']);`, 'said'] }],
  ['060', 'delete the class', fit, p => p.click('#deleteClassBtn'), '', d => !d.fsat_tracker_v1.classes['P 1'], {
    'another class changed': [fitDo(`d.classes['P 2'].results['Bob Li|e2'] = 'zzB';`), 'done'], 'this class changed': [fitDo(`d.classes['P 1'].results['Bob Li|e2'] = 'zzB';`), 'again'], 'a class made': [fitDo(`d.classes.zzB = d.classes['P 2']; d.current = 'zzB';`), 'done'],
    'renamed': [fitDo(`d.classes.zzB = d.classes['P 1']; delete d.classes['P 1']; d.current = 'zzB';`), 'said'], 'deleted': [fitDo(`delete d.classes['P 1']; d.current = 'P 2';`), 'said'], 'all the others deleted': [fitDo(`delete d.classes['P 2']; delete d.classes['P 3'];`), 'said'] }],
  ['060', 'scores that replace others', fit, fill, '', d => score(d) === '20' && d.fsat_tracker_v1.classes['P 1'].results['Bob Li|e2'] === '31', {
    'another class changed': [fitDo(`d.classes['P 2'].results['Bob Li|e2'] = 'zzB';`), 'done'], 'something else in this class': [fitDo(`d.classes['P 1'].results['Bob Li|e1'] = 'zzB';`), 'done'], 'one more score there': [fitDo(`d.classes['P 1'].results['Bob Li|e2'] = '5'; d.classes['P 2'].roster.push('zzB');`), 'again'],
    'the scores of the unit changed': [`const u = J('${PE}'); u.projects['Fitness Day'].scores.st1['Ana Fox'] = '25'; put('${PE}', u); ${fitDo(`d.classes['P 2'].roster.push('zzB');`)}`, 'again', d => score(d) === '25'],
    'nothing to replace any more': [fitDo(`delete d.classes['P 1'].results['Ana Fox|e2']; d.classes['P 2'].roster.push('zzB');`), 'done'], 'the unit gone': [`put('${PE}', { current: '', projects: {} }); ${fitDo(`d.classes['P 2'].roster.push('zzB');`)}`, 'said'],
    'renamed': [fitDo(`d.classes.zzB = d.classes['P 1']; delete d.classes['P 1']; d.current = 'zzB';`), 'said'], 'deleted': [fitDo(`delete d.classes['P 1']; d.current = 'P 2';`), 'said'] }],
];
const DEAF = ['006 rename onto another', '006 clear the flags', '006 delete', '042 delete a preset', '042 replace the names', '060 delete the class', '060 scores that replace others'];
for (const [id, name, seed, press, typed, done, whats, o = {}] of B) for (const [what, [code, want, then]] of Object.entries(whats)) for (const deaf of DEAF.includes(id + ' ' + name) ? [false, true] : [false]) {
  const label = `${id} ${name}, B: ${what}${deaf ? ', not heard' : ''}`; if (ONLY && !label.includes(ONLY)) continue;
  const p = await open(id, seed, { deaf });
  try {
    let mid = null, native = 0; const last = o.twice ? 2 : 1;
    const real = async d => { native++; if (native === last) { await p.elsewhere(code); mid = await dump(p.b); await p.b.waitForTimeout(150); } await d.accept(d.type() === 'prompt' ? typed : undefined); }; p.on('dialog', real);
    await press(p); await settle(p, native ? 400 : 80);
    const own = await box(p);
    if (!native || (own && !mid)) { if (!ok(own, label + ': a question stands')) continue; if (!own.name && !own.own) eq(own.focus, /new roster, open/.test(name) ? 'keep' : 'cancel', label + ': Cancel has the focus where something goes'); await p.elsewhere(code); mid = await dump(p.b); await settle(p, 150); await answer(p, typed); }
    const now = async () => done(await dump(p), await p.evaluate(() => (document.querySelector('#rosterSwitch') || {}).value)), after = await dump(p), again = await box(p), made = then || done;
    if (zz(mid)) { if (!ok(zz(after) || want === 'again' && again, label + ': the other window’s work is there')) lost.push(label); } else if (want === 'said' && !again) { if (!ok(core(after) === core(mid), label + ': what is gone there stays gone')) lost.push(label); }
    if (native) ok(false, label + ': a real box');
    else if (want === 'done' || want === 'anyway') { ok(!again, label + ': not asked again'); if (want === 'done') ok(await now(), label + ': it is done'); }
    else if (want === 'said') { ok(!again && core(after) === core(mid), label + ': nothing is done'); ok(/another tab|only class now|no longer saved/.test(await said(p)), label + ': and it is said'); }
    else {
      ok(!!again && core(after) === core(mid), label + ': asked ' + (want === 'second' ? 'about the one that is there' : 'again') + ', and nothing is done yet');
      if (want === 'again') ok(/another tab/.test((again || {}).why), label + ': with why');
      if (want === 'second') ok(/already/.test((again || {}).title), label + ': it is there already');
      await answer(p, typed); const d = await dump(p); ok(!await box(p) && (want === 'second' && !then ? zz(d) : made(d)), label + ': the second answer does it');
    }
    eq(p.errors, [], label + ': no page errors');
  } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  finally { await p.context().close(); }
}

/* ---- 006 in two windows ---- */
async function two(label, seed, f, o = {}) {
  label = '006 two windows, ' + label; if (ONLY && !label.includes(ONLY)) return;
  const p = await open('006', seed, o); p.on('dialog', d => { p.errors.push('a real ' + d.type()); d.dismiss().catch(() => {}); });
  try { await f(p, (c, l) => ok(c, label + ': ' + l), (a, b, l) => eq(a, b, label + ': ' + l)); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(p.errors, [], label + ': no page errors'); await p.context().close();
}
const three = m => m && [m.period, m.subject, m.term], cls = (d, c) => d.crh_students_v1.rosters[c], msg = p => p.evaluate(() => document.querySelector('#msg').textContent), boxesOf = p => p.evaluate(() => ['metaPeriod', 'metaSubject', 'metaTerm'].map(i => document.querySelector('#' + i).value));
const gone = { deleted: hubMove('P 1'), archived: `const x = J('crh_students_v1').rosters['P 1'], s = { version: 1, rosters: [{ name: 'P 1', names: J('np_rosters')['P 1'], meta: x.meta, students: x.students, archivedStudents: ['Old Kid'], archivedRecords: x.archived, archivedAt: Date.now() }], years: [] }; put('crh_archive_v1', s); ${hubMove('P 1')}` };
for (const [how, code] of Object.entries(gone)) for (const typed of ['nothing', 'a name', 'the period']) for (const deaf of [false, true]) await two(`the class ${how} there, typed: ${typed}${deaf ? ', not heard' : ''}`, hub, async (p, ok, eq) => {
  if (typed === 'a name') { await p.click('#addStudentBtn'); await p.keyboard.type('New Kid'); }
  if (typed === 'the period') await p.fill('#metaPeriod', '7');
  await p.elsewhere(code); await settle(p, 200); const mid = await dump(p.b), what = typed === 'the period' ? '7' : '1';
  await p.click('#saveBtn'); await settle(p, 100); let q = await box(p);
  ok(q && q.title === (how === 'archived' ? '"P 1" was archived' : '"P 1" is not there any more') && q.focus === 'cancel' && q.buttons.length === 2, 'asked: ' + JSON.stringify(q)); eq(core(await dump(p)), core(mid), 'and nothing is stored');
  await p.click('#leaveAsk [data-answer="cancel"]'); await settle(p, 200); eq(core(await dump(p)), core(mid), 'Cancel stores nothing'); ok(/Nothing is saved yet/.test(await msg(p)), 'and says so');
  if (typed === 'a name') ok((await p.evaluate(() => [...document.querySelectorAll('.stu-row .nm')].map(i => i.value))).includes('New Kid'), 'what was typed is there');
  await p.click('#saveBtn'); await settle(p, 100); await p.click('#leaveAsk [data-answer="show"]'); await settle(p, 150); const d = await dump(p);
  eq([list(d, 'P 1'), three((cls(d, 'P 1') || {}).meta)], ['Ana Fox,Bob Li,Cy Orr' + (typed === 'a name' ? ',New Kid' : ''), [what, 'Biology', '2026-27']], 'saved again, with its period, course and year'); eq(cls(d, 'P 1').students.map(x => x.preferred + x.say).slice(0, 3), ['Annie', '', 'sigh'], 'and the details'); eq(await boxesOf(p), [what, 'Biology', '2026-27'], 'and in the boxes');
}, { deaf });
await two('the class renamed there', hub, async (p, ok, eq) => {
  await p.click('#addStudentBtn'); await p.keyboard.type('New Kid'); await p.elsewhere(hubMove('P 1', 'P 1 Bio')); await settle(p, 200); await p.click('#saveBtn'); await settle(p, 100);
  const q = await box(p); eq(q && [q.title, q.focus, q.buttons], ['"P 1" is called "P 1 Bio" now', 'keep', ['keep: Save in "P 1 Bio"', 'show: Make a second roster "P 1"', 'cancel: Cancel']], 'asked where it goes');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/006-renamed-there.png` });
  await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 150); const d = await dump(p); eq([d.np_rosters['P 1'], list(d, 'P 1 Bio'), three(cls(d, 'P 1 Bio').meta), await p.inputValue('#rosterName'), await p.inputValue('#rosterSwitch')], [undefined, 'Ana Fox,Bob Li,Cy Orr,New Kid', ['1', 'Biology', '2026-27'], 'P 1 Bio', 'P 1 Bio'], 'saved in the class under its new name'); ok(/Saved "P 1 Bio"/.test(await msg(p)), 'and it says where');
});
await two('the class renamed there, Archive a student here, a second roster', hub, async (p, ok, eq) => {
  await p.elsewhere(hubMove('P 1', 'P 1 Bio')); await settle(p, 200); await p.click('[data-arch="1"]'); await settle(p, 100); ok(await box(p), 'asked'); await p.click('#leaveAsk [data-answer="show"]'); await settle(p, 150); const d = await dump(p);
  eq([list(d, 'P 1'), list(d, 'P 1 Bio'), three(cls(d, 'P 1').meta), d.crh_archived_students['P 1']], ['Ana Fox,Cy Orr', 'Ana Fox,Bob Li,Cy Orr', ['1', 'Biology', '2026-27'], ['Bob Li']], 'both there, and the student archived in the second');
});
await two('the class deleted there, and a copy of it with the same students was there before', () => { const h = hub(); h.np_rosters['P 1 copy'] = h.np_rosters['P 1']; h.crh_students_v1.rosters['P 1 copy'] = h.crh_students_v1.rosters['P 1']; return h; }, async (p, ok, eq) => {
  await p.elsewhere(hubMove('P 1')); await settle(p, 200); await p.click('#saveBtn'); await settle(p, 100); eq((await box(p) || {}).title, '"P 1" is not there any more', 'the copy is not taken for its new name');
});
await two('the class deleted there, and an older one of that name is in the archive', () => ({ ...hub(), crh_archive_v1: { version: 1, rosters: [{ name: 'P 1', names: ['X Y'], archivedAt: 5 }], years: [] } }), async (p, ok, eq) => {
  await p.elsewhere(hubMove('P 1')); await settle(p, 200); await p.click('#saveBtn'); await settle(p, 100); eq((await box(p) || {}).title, '"P 1" is not there any more', 'not said to be archived');
});
await two('the class renamed there, a student moved into itself', hub, async (p, ok, eq) => {
  await p.elsewhere(hubMove('P 1', 'P 1 Bio')); await settle(p, 200); await p.click('.stu-row >> nth=0 >> input.pick'); await p.selectOption('#moveTarget', 'P 1 Bio'); await p.click('#moveBtn'); await settle(p, 100); await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 150);
  const d = await dump(p); eq([list(d, 'P 1 Bio'), d.np_rosters['P 1']], ['Ana Fox,Bob Li,Cy Orr', undefined], 'nobody goes'); ok(/on this roster already/.test(await msg(p)), 'and it is said');
});
await two('the class renamed there, and again while the question stands', hub, async (p, ok, eq) => {
  await p.click('#addStudentBtn'); await p.keyboard.type('New Kid'); await p.elsewhere(hubMove('P 1', 'P 1 Bio')); await settle(p, 200); await p.click('#saveBtn'); await settle(p, 100); await p.elsewhere(hubMove('P 1 Bio', 'zzB')); await settle(p, 200); const mid = await dump(p.b); await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 100);
  const q = await box(p); ok(q && /called "zzB"/.test(q.title) && /another tab/.test(q.why), 'asked again, with why'); eq(core(await dump(p)), core(mid), 'nothing stored'); await settle(p, 400); await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 150); eq(list(await dump(p), 'zzB'), 'Ana Fox,Bob Li,Cy Orr,New Kid', 'saved there');
});
await two('the open class gone: the list of classes and Discard', hub, async (p, ok, eq) => {
  await p.elsewhere(hubMove('P 1')); await settle(p, 200); eq(await p.evaluate(() => [...document.querySelectorAll('#rosterSwitch option')].map(o => o.textContent)), ['P 1 (not saved any more)', 'P 2', 'P 3'], 'its name stays in sight'); await p.selectOption('#rosterSwitch', 'P 2'); await settle(p, 100); eq(await p.inputValue('#rosterName'), 'P 2', 'another one can be opened');
  await p.fill('.stu-row .nm', 'Eva Oak'); await p.click('#saveBtn'); await settle(p, 100); await p.click('#leaveAsk [data-answer="cancel"]'); await p.elsewhere(hubMove('P 2')); await settle(p, 200); await p.click('#discardBtn'); await settle(p, 100); ok(/P 2" was renamed or deleted in another tab. This is "P 3"/.test(await msg(p)), 'Discard says that it is gone: ' + await msg(p)); eq(await p.inputValue('#rosterName'), 'P 3', 'and opens another');
});
for (const [press, f] of [['Arch', p => p.click('[data-arch="1"]')], ['Export', async p => { await p.fill('.stu-row >> nth=1 >> .nm', 'Bob Q. Li'); await p.click('#exportCsvBtn'); await settle(p, 100); if (await box(p)) await answer(p); }], ['Move', async p => { await p.click('.stu-row >> nth=1 >> input.pick'); await p.selectOption('#moveTarget', 'P 2'); await p.click('#moveBtn'); }]])
  for (const heard of [true, false]) await two(`the period typed here, another saved there, ${press} here, then Save${heard ? '' : ', not heard'}`, hub, async (p, ok, eq) => {
    await p.fill('#metaPeriod', '7'); await p.elsewhere(`const c = J('crh_students_v1'); c.rosters['P 1'].meta.period = '4'; c.rosters['P 1'].meta.subject = 'Chemistry'; put('crh_students_v1', c);`); await settle(p, 200);
    await f(p); await settle(p, 200); eq(await boxesOf(p), ['7', 'Chemistry', '2026-27'], 'what was typed is still in its box, the other one is the new one'); eq(three(cls(await dump(p), 'P 1').meta), ['4', 'Chemistry', '2026-27'], 'and not stored yet');
    await p.click('#saveBtn'); await settle(p, 100); const q = await box(p); ok(q && q.title === 'Changed in another window too', 'the Save asks: ' + JSON.stringify(q && q.title)); await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 150); eq(three(cls(await dump(p), 'P 1').meta), ['4', 'Chemistry', '2026-27'], 'not ticked: theirs stays');
  }, { deaf: !heard });
for (const [what, names] of [['one name', ['Ana Fox', 'Bob Li', 'Cyrus Orr']], ['every name', ['Ana B. Fox', 'Bob C. Li', 'Cy D. Orr']]]) await two(`the Name Picker changed ${what} before 006 was opened`, () => { const h = hub(); h.np_rosters['P 1'] = names; return h; }, async (p, ok, eq) => {
  await p.click('#addStudentBtn'); await p.keyboard.type('New Kid'); await p.click('#saveBtn'); await settle(p, 100); ok(await box(p), 'the Save asks'); await p.click('#leaveAsk [data-answer="cancel"]'); await settle(p, 100);
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept()); await p.reload({ waitUntil: 'load' }); await settle(p, 200);
  eq(await p.evaluate(() => [...document.querySelectorAll('.stu-row .nm')].map(i => i.value)), [...names, 'New Kid'], 'after a reload the typing is back'); ok(/are back on the screen/.test(await msg(p)) && !/another window/.test(await msg(p)), 'and nobody else is blamed: ' + await msg(p));
});
await two('really changed there since: it is still said', hub, async (p, ok) => {
  await p.fill('.stu-row .nm', 'Ada Vole'); await p.click('#saveBtn'); await settle(p, 100); await p.click('#leaveAsk [data-answer="cancel"]'); await settle(p, 100); await p.elsewhere(hubAdd('P 1', 'zz', 'New There')); p.removeAllListeners('dialog'); p.on('dialog', d => d.accept()); await p.reload({ waitUntil: 'load' }); await settle(p, 200); ok(/changed in another window/.test(await msg(p)), await msg(p));
});

/* ---- all or nothing: the store refuses the n-th write ---- */
for (const [what, f] of [['Rename', rename('Biology of the first period')], ['Rename onto another', async p => { await rename('P 2')(p); await settle(p, 60); await answer(p); }], ['Delete', async p => { await p.click('#deleteRosterBtn'); await answer(p); }], ['Archive', async p => { await p.click('#archiveRosterBtn'); await settle(p, 60); await answer(p); }], ['New roster', async p => { await p.click('#newRosterBtn'); await answer(p, 'Fresh'); }]])
  for (const n of what === 'New roster' ? [1] : [1, 2, 3, 4]) await two(`${what}, the store refuses write ${n}`, hub, async (p, ok, eq) => {
    const was = await dump(p); await p.evaluate(([n, arch]) => { const set = Storage.prototype.setItem; let i = 0; window.__hit = 0; Storage.prototype.setItem = function (k, v) { if (/^(np_|crh_)/.test(k) && !(arch && k !== 'crh_archive_v1' && !window.__arch) && !window.__hit && ++i === n) { window.__hit = 1; throw new DOMException('full', 'QuotaExceededError'); } if (k === 'crh_archive_v1') window.__arch = 1; return set.call(this, k, v); }; }, [n, what === 'Archive']);
    await f(p); await settle(p, 150); const now = await dump(p), hit = await p.evaluate(() => window.__hit);
    if (!hit) { ok(core(now) !== core(was), 'fewer writes than that: it is done'); return; }
    const strip = d => { const x = JSON.parse(core(d)); Object.values(x.crh_students_v1.rosters).forEach(c => { if (c.meta) delete c.meta.updated; }); return JSON.stringify(x); };
    eq(strip(now), strip(was), 'nothing is changed'); ok(/storage is full/.test(await said(p)), 'and it is said'); eq(await p.evaluate(() => document.querySelector('#rosterSwitch').value), 'P 1', 'the class is still open');
  });

/* ---- 060: two windows that both stand open ---- */
if (!ONLY || '060 two windows'.includes(ONLY)) {
  const p = await open('060', fit), l = '060 two windows: '; const cell = 'input[data-student="Ana Fox"][data-event="e2"]'; await p.click(cell); await p.keyboard.press('End');
  await p.elsewhere(fitDo(`d.classes['P 1'].results['Bob Li|e2'] = '44'; d.classes['P 2'].results['Bob Li|e2'] = '45'; d.current = 'P 2';`)); await settle(p, 200);
  eq(await p.evaluate(() => [document.activeElement.dataset.student, document.activeElement.selectionStart, document.querySelector('#classSelect').value]), ['Ana Fox', 2, 'P 1'], l + 'the box that is typed in keeps its cursor, and the class stays'); await p.keyboard.type('9'); await settle(p, 100);
  const d = (await dump(p)).fsat_tracker_v1.classes; eq([d['P 1'].results['Ana Fox|e2'], d['P 1'].results['Bob Li|e2'], d['P 2'].results['Bob Li|e2']], ['119', '44', '45'], l + 'both scores are there after a key here'); eq(p.errors, [], l + 'no page errors'); await p.context().close();
}

if (!ONLY || '042 two windows'.includes(ONLY)) {
  const p = await open('042', certs({ batchNames: 'Zed One\nZed Two\nZed Three' })), l = '042 two windows: '; await p.elsewhere(`const c = J('${P}Mine'); c.reason = 'zzB'; put('${P}Mine', c);`); await p.click('.view-tab[data-view="grid"]'); await settle(p, 200);
  eq((await dump(p))[P + 'Mine'].reason, 'zzB', l + 'looking at the grid stores nothing'); eq(p.errors, [], l + 'no page errors'); await p.context().close();
}

/* ---- how the boxes look, and the keyboard ---- */
const LONG = 'Biology of period 3 with Ms. Featherstonehaugh-Cholmondeley, room 214 (2nd h.)';
const longHub = () => JSON.parse(JSON.stringify(hub()).replaceAll('"P 1"', JSON.stringify(LONG))), longCert = () => { const s = certs({ theme: 'my-red' })(); s[K + 'list'] = [LONG, 'Other']; s[K + 'current'] = LONG; s[K + 'data:' + LONG] = cert(LONG, { theme: 'my-red' }); delete s[K + 'data:Mine']; s[K + 'templates'].templates[0].label = 'Red for the winners of the winter spelling bee'; return s; };
const longFit = () => JSON.parse(JSON.stringify(fit()).replaceAll('"P 1"', JSON.stringify(LONG)));
const fits = p => p.evaluate(() => {
  const d = document.querySelector('#leaveAsk'), b = d.getBoundingClientRect(), out = [];
  if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push('box ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
  d.querySelectorAll('h2, p, input, button').forEach(e => { const r = e.getBoundingClientRect(); if (e.offsetParent && (r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom || (e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1))) out.push(e.tagName + ' ' + e.textContent.slice(0, 20)); });
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('sideways scroll ' + document.documentElement.scrollWidth);
  return out;
});
const click = s => p => p.evaluate(s => document.querySelector(s).click(), s);
const LOOKS = [
  ['006', longHub, 'new', click('#newRosterBtn'), '#newRosterBtn'], ['006', longHub, 'exists', async p => { await click('#newRosterBtn')(p); await answer(p, 'P 2'); }, '#newRosterBtn'], ['006', longHub, 'overwrite', async p => { await p.fill('#rosterName', 'P 2'); await click('#renameBtn')(p); }, '#renameBtn'],
  ['006', longHub, 'move', async p => { await p.evaluate(() => { document.querySelectorAll('.stu-row input.pick').forEach(b => b.click()); document.querySelector('#moveTarget').value = ''; document.querySelector('#moveBtn').click(); }); }, '#moveBtn'], ['006', longHub, 'flags', click('#clearFlagsBtn'), '#clearFlagsBtn'],
  ['006', longHub, 'gone', async p => { await p.elsewhere(hubMove(LONG, LONG.replace('3', '4'))); await settle(p, 200); await click('#saveBtn')(p); }, '#saveBtn'],
  ['006', longHub, 'another', async p => { await p.fill('#metaPeriod', '7'); await p.elsewhere(hubMove(LONG, LONG.replace('3', '4')) + `n['P 2 of the other building'] = ['Ana Fox', 'Bob Li']; c.rosters['P 2 of the other building'] = { meta: {}, students: [{ id: 'a1', name: 'Ana Fox' }, { id: 'a2', name: 'Bob Li' }] }; n[${JSON.stringify(LONG)}] = ['New There']; c.rosters[${JSON.stringify(LONG)}] = { meta: { created: 9 }, students: [{ id: 'zz', name: 'New There' }] }; put('np_rosters', n); put('crh_students_v1', c);`); await settle(p, 200); await click('#saveBtn')(p); }, '#saveBtn'],
  ['042', longCert, 'new', click('#newPresetBtn'), '#newPresetBtn'], ['042', longCert, 'exists', async p => { await click('#newPresetBtn')(p); await answer(p, 'Other'); }, '#newPresetBtn'], ['042', longCert, 'delete', click('#deletePresetBtn'), '#deletePresetBtn'], ['042', longCert, 'template', click('#tplRemove'), '#tplRemove'], ['042', longCert, 'names', read, '#thFill'],
  ['060', longFit, 'delete', click('#deleteClassBtn'), '#deleteClassBtn'], ['060', longFit, 'replace', fill, '#fromApplyBtn'],
  ['060', longFit, 'again', async p => { await p.focus('#rosterInput'); await p.elsewhere(fitDo(`delete d.classes[${JSON.stringify(LONG)}]; d.current = 'P 2';`)); await settle(p, 200); await click('#saveRosterBtn')(p); }, '#saveRosterBtn'],
];
for (const [w, h, dark] of [[1280, 720], [1280, 720, true], [1920, 1080], [1024, 768], [360, 740], [360, 740, true]]) for (const [id, seed, name, press, sel] of LOOKS) {
  const label = `${id} looks, ${name}, ${w}${dark ? ' dark' : ''}`; if (ONLY && !label.includes(ONLY)) continue;
  const p = await open(id, seed, { w, h, dark });
  try {
    await press(p); await settle(p, 100); const q = await box(p); if (!ok(q, label + ': it stands')) continue;
    eq(await fits(p), [], label + ': inside, nothing cut, no sideways scroll'); eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], label + ': axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${id}-${name}-${w}${dark ? '-dark' : ''}.png` });
    await p.keyboard.press('Escape'); await settle(p, 200); eq(await box(p), null, label + ': Escape closes it');
    if (w !== 1280 || dark || ['exists', 'gone', 'another', 'again'].includes(name)) continue;
    /* by keyboard: a held Enter opens it and answers nothing; the focus comes back; a second yes by Tab and Enter does it */
    const was = core(await dump(p)); if (name === 'overwrite') await p.fill('#rosterName', 'P 2'); if (name === 'replace') await p.click('#fromPreviewBtn'); await p.focus(sel); for (let i = 0; i < 4; i++) await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); await settle(p, 80); ok(await box(p) && core(await dump(p)) === was, label + ': Enter held down only asks');
    await p.keyboard.press('Escape'); await settle(p, 200); eq(await p.evaluate(() => '#' + document.activeElement.id), sel, label + ': the focus is back on the button'); await p.keyboard.press('Enter'); await settle(p, 80);
    if (q.name) { eq(await p.evaluate(() => { const a = document.activeElement; return [a.id, a.selectionStart, a.selectionEnd === a.value.length]; }), ['leaveAskText', 0, true], label + ': the old value is selected'); await p.keyboard.type('Zebra 9'); await p.keyboard.press('Enter'); } else { await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); }
    await settle(p, 250); ok(!await box(p) && core(await dump(p)) !== was, label + ': by keyboard, done'); ok(await p.evaluate(() => document.activeElement !== document.body), label + ': the focus is somewhere after it');
  } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  finally { eq(p.errors, [], label + ': no page errors'); await p.context().close(); }
}

await browser.close(); server.close();
if (lost.length) console.log('lost:\n  ' + lost.join('\n  '));
console.log(`ask-three: ${passed} passed, ${failed} failed, ${lost.length} lost`);
process.exit(failed ? 1 : 0);
