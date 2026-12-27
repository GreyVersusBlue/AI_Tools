// smoke-leavers.mjs: 123 "Update from roster" and 124 "Use this roster" / "Use these names" never delete a mark
// without asking (AI-499).
//
//   node Tools/missing-work-tracker/test/smoke-leavers.mjs   (npm run test:leavers; port 11651)
//
// A child renamed in 006's text list gets a new id, and both tools used to delete every mark of the old one without
// a word; another child's name typed over a row of 006 keeps the id, and the marks went to the new name. ONLY=<part of a
// label> runs one block. SHOTS=<folder> saves the pictures. Everything here is done with the real buttons of 006, 123 and 124 (_teacher.mjs).
import { serve, launch, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { teacher, byName, day } from './_teacher.mjs';

const PORT = 11651, BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT), browser = await launch();
const SHOTS = process.env.SHOTS || '', ONLY = process.env.ONLY || '';
const P1 = ['Tom Ek', 'Ada Byron', 'Kai Oduya'];
const block = async (label, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const swap = (a, b) => l => l.map(x => (x === a ? b : x));

await block('renamed in the text list', async T => {
  await T.newClass('P1', P1);
  await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1); await T.mark123('P1', 'Ada Byron', 2); await T.mark123('P1', 'Tom Ek', 2);
  await T.add124('Science'); await T.use124('Science', 'P1'); await T.mark124('Science', 'Ada Byron', 'Essay'); await T.mark124('Science', 'Tom Ek', 'Essay');
  await T.textList('P1', swap('Ada Byron', 'Ada King'));
  await T.sync123('P1');
  eq(byName(await T.marks123('P1'))['Ada Byron'], [2], "123: Ada Byron's 2 marks are still there after Update from roster and the default answer");
  await T.use124('Science', 'P1');
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: Ada Byron's mark is still there after Use this roster and the default answer");
  await T.type124('Science', ['Tom Ek', 'Kai Oduya']);
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: ... and after Use these names without her");
});

const asked = p => p.evaluate(() => { const d = document.getElementById('leaveAsk'), see = e => e.offsetParent !== null; return d && d.open ? { title: d.querySelector('h2').textContent, text: [...d.querySelectorAll('p:not(.la-more)')].map(x => x.textContent),
  heads: [...d.querySelectorAll('h3')].map(x => x.textContent), pairs: [...d.querySelectorAll('label')].map(x => x.textContent), ticked: d.querySelectorAll('input:checked').length, lines: [...d.querySelectorAll('li')].map(x => x.textContent),
  more: [...d.querySelectorAll('.la-more')].filter(see).map(x => x.textContent).join(), buttons: [...d.querySelectorAll('button')].filter(see).map(b => b.dataset.answer + ': ' + b.textContent), focus: document.activeElement.dataset.answer || '' } : null; });
const raw = (T, k) => T.page.evaluate(k => localStorage.getItem(k), k);
const put = (T, k, v) => T.page.evaluate(([k, v]) => localStorage.setItem(k, v), [k, v]);
const ans = async (T, a) => { await T.page.click('#leaveAsk [data-answer="' + a + '"]'); await settle(T.page, 60); };
/* the two tools behind one set of hands: the class, one mark, the button that updates, the marks by name, the status line */
const TOOLS = {
  123: { key: 'alc_v1', btn: '#syncBtn', add: T => T.add123('P1'), mark: (T, n, i) => T.mark123('P1', n, i, 2), marks: async T => byName(await T.marks123('P1')), status: T => T.page.innerText('#status'),
    async press(T) { await T.go('123-attendance-lunch-count.html'); await T.page.selectOption('#sectionSelect', 'P1'); await T.page.click('#syncBtn'); await settle(T.page, 50); } },
  124: { key: 'mwt_v1', btn: '#useRosterBtn', add: async T => { await T.add124('P1'); await T.use124('P1', 'P1'); }, mark: (T, n, i) => T.mark124('P1', n, 'Work ' + i), marks: async T => byName(await T.marks124('P1')), status: T => T.page.innerText('#msg'),
    async press(T) { await T.go('124-missing-work-tracker.html'); await T.open124(); await T.page.selectOption('#sectionSelect', 'P1'); await T.page.selectOption('#rosterSelect', 'P1'); await T.page.click('#useRosterBtn'); await settle(T.page, 50); } },
};
const both = (label, f) => (async () => { for (const n of [123, 124]) await block(n + ': ' + label, T => f(T, TOOLS[n], n)); })();
/* a class with n marks for each of the names in `m` */
const start = async (T, t, m, names = P1) => { await T.newClass('P1', names); await t.add(T); for (const [k, n] of Object.entries(m)) for (let i = 1; i <= n; i++) await t.mark(T, k, i); };
const NONE = { heads: [], pairs: [], ticked: 0, lines: [], more: '' };

await both('another name typed over the row', async (T, t, n) => {
  const p = T.page; await start(T, t, { 'Tom Ek': 2, 'Kai Oduya': 1 }); await T.rowRename('P1', 'Tom Ek', 'Nia Cole');
  await t.press(T); const was = await raw(T, t.key), q = await asked(p);
  if (!ok(q, 'the id has another name now: asked')) return;
  eq(q, { title: 'Same student, new name?', text: ['Tick it only if this is the same student. If not, the marks stay with Tom Ek.'], ...NONE, pairs: ['Tom Ek → Nia Cole (2 marks)'], buttons: ['keep: Not the same: keep apart', 'cancel: Cancel'], focus: 'keep' }, 'the question');
  eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], 'axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-pair.png` });
  // keyboard: every tick is reached, the button says what it will do, Escape gives the focus back
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Space'); eq((await asked(p)).buttons[0], 'keep: Move 2 marks to Nia Cole', 'ticked by keyboard: the button says so');
  await p.keyboard.press('Escape'); await settle(p, 40);
  eq([JSON.parse(await raw(T, t.key)).data, await t.status(T), await p.evaluate(() => '#' + document.activeElement.id)], [JSON.parse(was).data, 'Nothing was changed.', t.btn], 'Escape changes nothing, the list too, and gives the focus back');
  await p.click(t.btn); await settle(p, 40); eq((await asked(p)).ticked, 0, 'every tick is off again'); await p.mouse.click(3, 3); await settle(p, 40); eq(JSON.parse(await raw(T, t.key)).data, JSON.parse(was).data, 'a click beside it changes nothing');
  await t.press(T); eq(JSON.parse(await raw(T, t.key)).data, JSON.parse(was).data, 'nor a page closed on the question');
  await p.keyboard.press('Enter'); await settle(p, 60);
  eq(await t.marks(T), { 'Nia Cole': [0], 'Ada Byron': [0], 'Kai Oduya': [1], 'Tom Ek': [2] }, 'Enter keeps them apart: Nia Cole starts with nothing'); ok(/Kept, not on the roster: Tom Ek\./.test(await t.status(T)), '... and it is said: ' + await t.status(T));
  const ids = Object.fromEntries((await T.read('crh_students_v1')).rosters.P1.students.map(s => [s.name, s.id])), list = (await T.read(t.key)).sections.P1.students;
  eq([list[0].id, Object.values(ids).includes(list[3].id), list[3].kept], [ids['Nia Cole'], false, day(0)], '... under an id no roster has');
  await p.click(t.btn); await settle(p, 40); eq(await asked(p), null, 'asked once');
  await put(T, t.key, was); await t.press(T); await p.check('#leaveAsk label input'); await ans(T, 'keep');
  eq([await t.marks(T), await t.status(T)], [{ 'Nia Cole': [2], 'Ada Byron': [0], 'Kai Oduya': [1] }, n === 123 ? 'Moved 2 marks to Nia Cole.' : 'Using 3 students from P1. Moved 2 marks to Nia Cole.'], 'ticked: the marks follow');
  // the same words need no question; nothing recorded needs none
  await T.rowRename('P1', 'Kai Oduya', 'Oduya, KAI'); await T.rowRename('P1', 'Ada Byron', 'Bea Cole'); await t.press(T); eq([await asked(p), await t.marks(T)], [null, { 'Nia Cole': [2], 'Bea Cole': [0], 'Oduya, KAI': [1] }], 'the same words in another order follow, and a name with nothing under it is just replaced');
  for (const other of ['Oduya Kai', 'Kai Odúya', 'Kai Oduya *']) {
    await T.rowRename('P1', 'Oduya, KAI', other); await t.press(T); ok(await asked(p), `'Oduya, KAI' to '${other}' is asked about`);
    await ans(T, 'cancel'); eq((await t.marks(T))['Oduya, KAI'], [1], '... and nothing moved'); await T.rowRename('P1', other, 'Oduya, KAI');
  }
  await T.rowRename('P1', 'Nia Cole', 'Mia Cole'); await t.press(T); ok(await asked(p), 'a near spelling is asked about');
});

await both('one leaves', async (T, t, n) => {
  const p = T.page; await start(T, t, { 'Tom Ek': 4, 'Kai Oduya': 1 }); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await t.press(T); const was = await raw(T, t.key);
  eq(await asked(p), { title: 'Tom Ek is not on the roster any more. Keep 4 marks?', text: [], ...NONE, buttons: ['keep: Keep', 'remove: Remove Tom Ek and 4 marks', 'cancel: Cancel'], focus: 'keep' }, 'the question');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-one.png` });
  await ans(T, 'keep'); eq(await t.marks(T), { 'Ada Byron': [0], 'Kai Oduya': [1], 'Tom Ek': [4] }, 'Keep');
  await T.textList('P1', l => l.concat('New Kid')); await t.press(T); eq(await asked(p), null, 'not asked again, nor offered as the old name of a new pupil');
  await p.click(n === 123 ? '.takeoff' : '#gridBody .off + button'); eq(await asked(p), { title: 'Remove Tom Ek and 4 marks?', text: ['This cannot be undone.'], ...NONE, buttons: ['cancel: Cancel', 'remove: Remove Tom Ek and 4 marks'], focus: 'cancel' }, 'the Remove button asks'); await p.keyboard.press('Escape'); await settle(p, 40); eq((await t.marks(T))['Tom Ek'], [4], '... Escape keeps');
  await p.click(n === 123 ? '.takeoff' : '#gridBody .off + button'); await ans(T, 'remove'); eq((await t.marks(T))['Tom Ek'], undefined, '... Remove removes');
  await put(T, t.key, was); await t.press(T); const q = await asked(p); eq([q.title, q.heads, q.pairs, q.buttons], ['Tom Ek is not on the roster any more. Keep 4 marks?', ['Same student, new name?'], ['Tom Ek → New Kid (4 marks)'], ['keep: Keep', 'remove: Remove Tom Ek and 4 marks', 'cancel: Cancel']], 'one leaves and one is new: the same line with the same tick');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-one-new.png` });
  await p.check('#leaveAsk label input'); eq((await asked(p)).buttons, ['keep: Move 4 marks to New Kid', 'cancel: Cancel'], '... ticked, there is nobody to remove'); await p.uncheck('#leaveAsk label input'); await ans(T, 'remove'); eq([await t.marks(T), /Removed with the marks: Tom Ek\./.test(await t.status(T))], [{ 'Ada Byron': [0], 'Kai Oduya': [1], 'New Kid': [0] }, true], 'Remove removes the one it named');
});

await both('back on the roster', async (T, t, n) => {
  const p = T.page; await start(T, t, { 'Tom Ek': 2 }); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await t.press(T); await ans(T, 'keep');
  await T.textList('P1', l => l.concat('Tom Ek')); await t.press(T); const was = await raw(T, t.key);
  let q = await asked(p); eq([q.title, q.pairs, q.buttons], ['Is this the same Tom Ek?', ['Tom Ek, on the roster again (2 marks)'], ['keep: Not the same: keep apart', 'cancel: Cancel']], 'a kept student whose name is on the roster again: asked');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-again.png` });
  await p.check('#leaveAsk label input'); eq((await asked(p)).buttons[0], 'keep: Move 2 marks to this Tom Ek', 'ticked'); await ans(T, 'keep'); eq((await t.marks(T))['Tom Ek'], [2], 'the same: one row, with the marks'); eq((await T.read(t.key)).sections.P1.students.filter(s => s.kept).length, 0, '... not kept any more');
  await put(T, t.key, was); await t.press(T); await ans(T, 'keep'); eq((await t.marks(T))['Tom Ek'], [0, 2], 'not the same: two'); await p.click(t.btn); await settle(p, 40); eq(await asked(p), null, '... and not asked again');
  // the very id comes back (withdrawn and restored in 006)
  const doc = JSON.parse(was), kept = doc.data.sections.P1.students.find(s => s.kept), id = (await T.read('crh_students_v1')).rosters.P1.students.find(s => s.name === 'Tom Ek').id;
  await put(T, t.key, was.replaceAll(kept.id, id)); await t.press(T); q = await asked(p); eq([q && q.title, q && q.ticked], ['Is this the same Tom Ek?', 0], 'the same id and name again: asked too, since a new Tom Ek can be given it');
  await p.keyboard.press('Escape'); await settle(p, 40); ok(/On the roster again/.test(await p.innerText(n === 123 ? '#tiles .off' : '#gridBody .off')), '... and until then the row says so'); await p.click(t.btn); await settle(p, 40);
  await ans(T, 'keep'); eq([(await t.marks(T))['Tom Ek'], new Set((await T.read(t.key)).sections.P1.students.map(s => s.id)).size], [[0, 2], 4], 'not the same: apart, with an id of its own');
});

await both('a second tab acts while the question stands', async (T, t, n) => {
  const p = T.page; await start(T, t, { 'Tom Ek': 1, 'Ada Byron': 1 }, P1.concat('Zoe Lind')); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek' && x !== 'Kai Oduya')); await T.rowRename('P1', 'Ada Byron', 'Nia Cole');
  await t.press(T); const was = await raw(T, t.key), roster = await T.page.evaluate(() => [localStorage.getItem('np_rosters'), localStorage.getItem('crh_students_v1')]);
  const other = await T.tab();
  const reset = async () => { await put(T, t.key, was); await put(T, 'np_rosters', roster[0]); await put(T, 'crh_students_v1', roster[1]); };
  const acts = {
    'a mark for Kai Oduya, who leaves too and had none': () => t.mark(other, 'Kai Oduya', 7),
    'one more mark for Tom Ek': () => t.mark(other, 'Tom Ek', 8),
    'a mark for the one with the new name': () => t.mark(other, 'Ada Byron', 9),
    'the roster': () => other.textList('P1', l => l.concat('Bea Cole')),
  };
  for (const [what, act] of Object.entries(acts)) for (const a of ['keep', 'same', 'remove']) {
    await reset(); await t.press(T); if (a === 'same') await p.check('#leaveAsk label input');
    await other.go(n === 123 ? '123-attendance-lunch-count.html' : '124-missing-work-tracker.html'); await act(); const now = JSON.parse(await raw(T, t.key)).data.sections;
    await p.bringToFront(); await ans(T, a === 'same' ? 'keep' : a);
    eq(JSON.parse(await raw(T, t.key)).data.sections, now, `${what}, then ${a}: nothing is changed, and the other tab's mark is there`);
    const q = await asked(p); ok(q && /^Something changed while this was open/.test(q.text[0]) && q.ticked === 0, `... and it asks again, with why (${JSON.stringify(q)})`);
    if (/Kai/.test(what) && q) { ok(q.lines.some(l => l === 'Kai Oduya: 1 mark'), '... naming Kai Oduya now: ' + q.lines); if (SHOTS && a === 'remove') await p.screenshot({ path: `${SHOTS}/${n}-changed.png` }); }
    if (a === 'remove') { await ans(T, 'remove'); eq((await t.marks(T))['Tom Ek'], undefined, '... and the second answer is carried out'); }
  }
  // a mark for somebody the answer does not touch: both are kept
  await reset(); await t.press(T); await other.go(n === 123 ? '123-attendance-lunch-count.html' : '124-missing-work-tracker.html'); await t.mark(other, 'Zoe Lind', 6); await p.bringToFront(); await ans(T, 'keep');
  eq([await asked(p), (await t.marks(T))['Zoe Lind'], (await t.marks(T))['Tom Ek']], [null, [1], [1]], "a mark the answer does not touch is not overwritten by it");
  // the row's Remove button
  await t.press(T); await p.locator(n === 123 ? '.tile' : '#gridBody tr', { hasText: 'Tom Ek' }).locator(n === 123 ? '.takeoff' : '.off + button').click(); await other.go(n === 123 ? '123-attendance-lunch-count.html' : '124-missing-work-tracker.html'); await t.mark(other, 'Tom Ek', 5); await p.bringToFront(); await ans(T, 'remove');
  eq([(await t.marks(T))['Tom Ek'], (await asked(p)).title], [[2], 'Remove Tom Ek and 2 marks?'], 'the Remove button of a row asks again with the new number');
  await other.close();
});

await both('storage full', async (T, t, n) => {
  const p = T.page; await start(T, t, { 'Tom Ek': 1, 'Ada Byron': 2 }); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await T.rowRename('P1', 'Ada Byron', 'Nia Cole');
  for (const a of ['keep', 'same', 'remove']) {
    await t.press(T); const was = await raw(T, t.key);
    await p.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__open) return real.call(this, k, v); throw new DOMException('full', 'QuotaExceededError'); }; });
    if (a === 'same') await p.check('#leaveAsk label input'); await ans(T, a === 'same' ? 'keep' : a);
    const said = await t.status(T); ok(/could not save/.test(said) && /nothing was changed/.test(said) && !/Kept|Moved|Removed/.test(said), a + ': the status is that of the write: ' + said);
    eq([await raw(T, t.key), await p.evaluate(n => (n === 123 ? [...document.querySelectorAll('.tile .nm')] : [...document.querySelectorAll('#gridBody th')]).map(e => e.firstChild.textContent), n)], [was, P1], '... the old data is whole, in the store and on the page');
  }
});

await both('kept is not in class', async (T, t, n) => {
  const p = T.page, sheet = () => p.evaluate(() => document.getElementById('printArea').innerText || document.getElementById('printArea').textContent);
  await start(T, t, { 'Tom Ek': 2, 'Ada Byron': 1 }); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await t.press(T); await ans(T, 'keep');
  await p.evaluate(() => { window.print = () => {}; });
  ok(/P1 \(2\)/.test(await p.innerText('#sectionSelect')), 'the class is 2: ' + await p.innerText('#sectionSelect'));
  if (n === 123) {
    await p.click('#todayBtn'); await p.click('#allPresentBtn'); await settle(p, 40);
    ok(/^2 here, 0 absent; /.test(await p.innerText('#totals .big')) && /^2 marked present\./.test(await t.status(T)), 'All present: 2 here in a class of 2, not 3: ' + await p.innerText('#totals .big'));
    eq((await t.marks(T))['Tom Ek'], [2], '... nothing is marked for the kept one'); await p.fill('#dateInput', day(1)); await p.dispatchEvent('#dateInput', 'change'); ok(/^0 here, 2 absent/.test(await p.innerText('#totals .big')), 'the marks from before are in the count of their day: ' + await p.innerText('#totals .big'));
    await p.click('#todayBtn'); const who = p.locator('.tile', { hasText: 'Tom Ek' }); await who.locator('.who').click(); ok(/2 here.*not counted: 1 not on the roster/.test(await p.innerText('#totals .big')), 'he can still be marked by hand, beside the count: ' + await p.innerText('#totals .big')); await who.locator('.who').click();
    if (SHOTS) await p.screenshot({ path: SHOTS + '/123-kept.png', fullPage: true });
    eq((await a11yScan(p)).map(v => v.id), [], 'axe'); ok(!JSON.stringify(await T.read('crh_flags_v1') || {}).includes(day(0)), 'marked absent by hand, he is not put on the skip list');
    const csv = (await downloadText(p, '#csvBtn')).replace(/^﻿/, '').split(/\r?\n/); ok(/^Student,[-\d]{10}(,[-\d]{10}){4},Absent,Tardy,Excused$/.test(csv[0]) && csv.some(l => /^Tom Ek,/.test(l)), 'the CSV has its columns, and him: ' + csv[0]);
    await p.click('#tabPrint'); await p.click('#printBtn'); ok(/Tom Ek \(not on the roster\)/.test(await sheet()) && !/Ada Byron \(/.test(await sheet()), 'the week sheet tells him apart');
    await p.click('#modeMakeup'); ok(/No slip for Tom Ek: not on the roster\./.test(await p.innerText('#makeupStatus')), await p.innerText('#makeupStatus')); await p.click('#printBtn'); ok(!/Tom Ek/.test(await sheet()), '... and he gets no slip');
    await p.fill('#dateInput', day(1)); await p.dispatchEvent('#dateInput', 'change'); await p.click('#printBtn'); ok(/Ada Byron/.test(await sheet()) && !/Tom Ek/.test(await sheet()), 'on the day both were away: a slip for Ada Byron only');
    await p.click('#todayBtn'); await p.click('#modeLunch'); await p.click('#printBtn'); ok(!/Tom Ek/.test(await sheet()), 'nor is he in the lunch count'); await p.click('#modeStudent'); await p.selectOption('#summaryStudent', { label: 'Tom Ek (not on the roster)' }); await p.click('#printBtn'); ok(/summary: Tom Ek \(not on the roster\)/.test(await sheet()), 'his summary says it too');
  } else {
    eq(await p.inputValue('#namesBox'), 'Ada Byron\nKai Oduya', 'the names box has the class'); eq(await p.$eval('#gridFoot td.tot', x => x.textContent), '3', 'his marks are in the totals as before');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/124-kept.png', fullPage: true }); eq((await a11yScan(p)).map(v => v.id), [], 'axe');
    await p.click('#listTab'); await p.click('#printClassBtn'); ok(/Tom Ek \(not on the roster\)/.test(await sheet()), 'the class list tells him apart'); await p.click('#printSlipsBtn'); ok(/Ada Byron/.test(await sheet()) && !/Tom Ek/.test(await sheet()), 'he gets no slip'); ok(/No slip for Tom Ek/.test(await p.innerText('#noSlips')), '... and it is said');
    const csv = (await downloadText(p, '#csvBtn')).replace(/^﻿/, '').split(/\r?\n/); eq([csv[0], csv.some(l => /^Tom Ek,2,/.test(l))], ['Student,Missing,Late,Excused,Work 1,Work 2', true], 'the CSV has its columns, and him');
    await T.load068('P1'); await p.fill('#rosterInput', 'Tom Ek\nAda Byron'); await p.click('#saveRosterBtn'); await T.open124(); await p.click('#listTab'); ok(/not logged: Tom Ek/.test(await p.innerText('#feedNote')) && /Log 1 student/.test(await p.innerText('#feedBtn')), 'the bulk log leaves him out: ' + await p.innerText('#feedNote'));
    await p.click('#gridTab'); await p.click('#useNamesBtn'); await settle(p, 40); eq([await asked(p), await t.marks(T)], [null, { 'Ada Byron': [1], 'Kai Oduya': [0], 'Tom Ek': [2] }], 'Use these names on the list as it stands changes nobody and asks nothing');
    T.answer = 'cancel'; await T.type124('P1', ['Kai Oduya', 'Zed Ali']); eq([await p.inputValue('#namesBox'), T.asked.at(-1).split('\n')[0]], ['Kai Oduya\nZed Ali', 'Ada Byron is not in the names you typed. Keep 1 mark?'], 'typed names: asked, and Cancel leaves what was typed');
  }
});

await block('123: the roster is gone', async T => {
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1);
  await T.page.evaluate(() => localStorage.setItem('np_rosters', '{}'));      // as the Name Picker's Delete leaves it
  ok(/nothing was changed/.test(await T.sync123('P1')), 'an empty or deleted roster changes nothing');
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada Byron': [1], 'Kai Oduya': [0] }, '... everyone is still there');
  eq(await T.page.$$eval('.off', x => x.length), 0, '... and nobody is called off the roster');
});

await block('124: another class by mistake', async T => {
  const p = T.page; await T.newClass('P1', P1); await T.newClass('P2', ['Tom Ek', 'Bea Cole']); await T.add124('Science'); await T.use124('Science', 'P1'); await T.mark124('Science', 'Ada Byron', 'Essay'); await T.mark124('Science', 'Tom Ek', 'Essay');
  await T.use124('Science', 'P2'); const q = T.asked[0]; ok(/The roster has changed/.test(q) && /Tom Ek, on the roster again \(1 mark\)/.test(q) && /1 student is not on the roster any more/.test(q) && /Ada Byron: 1 mark/.test(q), "P2's Tom Ek is not taken for P1's: " + JSON.stringify(q));
  eq(byName(await T.marks124('Science')), { 'Tom Ek': [0, 1], 'Bea Cole': [0], 'Ada Byron': [1] }, '... every mark is where it was'); void p;
});

await block('123 to 124: a make-up mark goes to the right name', async T => {   // 124's class still has the old name on the id that 123 knows as Nia Cole
  const p = T.page; await T.newClass('P1', P1); await T.add123('P1'); await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Tom Ek', 'Essay');
  await T.rowRename('P1', 'Tom Ek', 'Nia Cole'); await T.sync123('P1'); await T.mark123('P1', 'Nia Cole', 0, 2); await p.evaluate(() => { window.print = () => {}; }); await p.click('#tabPrint'); await p.click('#modeMakeup'); await p.check('#makeupMwt'); await p.click('#printBtn');
  eq(byName(await T.marks124('P1'))['Tom Ek'], [1], "Nia Cole's make-up work is not put under Tom Ek"); ok(/Not in its class list: Nia Cole/.test(await p.innerText('#makeupStatus')), '... and it is said');
});

await block('123: two of one name', async T => {      // the one on the roster is still put on the skip list
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 1);
  await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await T.textList('P1', l => l.concat('Tom Ek')); await T.sync123('P1');
  eq(byName(await T.marks123('P1'))['Tom Ek'], [0, 1], 'by default the marks stay with the old Tom Ek, and both are in the list');
  await T.mark123('P1', 'Tom Ek', 0, 2);
  const id = (await T.read('crh_students_v1')).rosters.P1.students.find(x => x.name === 'Tom Ek').id;
  ok(JSON.stringify((await T.read('crh_flags_v1')).flags[id] || {}).includes(day(0)), 'the Tom Ek on the roster, marked absent, is on the skip list');
});

await block('a double click', async T => {
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1); await T.textList('P1', l => l.filter(x => x !== 'Ada Byron'));
  await T.go('123-attendance-lunch-count.html');
  const hit = await T.page.evaluate(() => { document.getElementById('syncBtn').click(); const b = document.querySelector('#leaveAsk [data-answer="remove"]'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })); return document.getElementById('leaveAsk').open; });
  ok(hit, 'the second click of a double click answers nothing');
});

/* The question with many names, in both tools: the words, inside the window, nothing cut, all reachable by keyboard. */
const LONG = i => 'Alexandria Montgomery-Featherstonehaugh ' + String.fromCharCode(65 + i % 26) + (i > 25 ? 'x' : ''), NAMES = Array.from({ length: 30 }, (_, i) => LONG(i));
const CASES = {
  'mix': { names: ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Bea Cole', 'Cy Dunn', 'Zoe Lind'], roster: l => ['Nia Cole', 'Ada King', 'Kay Oduya', 'Zoe Lind'], over: 3 },
  'many-leave': { names: NAMES.slice(0, 26), roster: l => l.slice(25), over: 0 },
  'many-pairs': { names: NAMES, roster: l => l.map((x, i) => 'Bartholomew Wolfeschlegelsteinhausen ' + x.split(' ')[2]), over: 30 },
};
for (const [label, c] of Object.entries(CASES)) await both('sizes, ' + label, async (T, t, n) => {
  const p = T.page, seed = names => ({ v: 1, data: n === 123 ? { v: 1, current: 'P1', sections: { P1: { rosterName: 'P1', students: names, days: Object.fromEntries([1, 2, 3].map(d => [day(d), { a: Object.fromEntries(names.map(s => [s.id, 'A'])), l: {} }])) } } } : { v: 1, current: 'P1', teacher: '', sections: { P1: { rosterName: 'P1', students: names, assignments: [1, 2, 3].map(i => ({ id: 'a' + i, title: 'W' + i, due: '' })), cells: Object.fromEntries([1, 2, 3].map(i => ['a' + i, Object.fromEntries(names.map(s => [s.id, 'M']))])) } } } });
  await T.newClass('P1', c.names); const ids = (await T.read('crh_students_v1')).rosters.P1.students, next = c.roster(c.names);
  await put(T, t.key, JSON.stringify(seed(ids.map(s => ({ id: s.id, name: s.name })))));
  if (c.over) await p.evaluate(([next, over]) => { const d = JSON.parse(localStorage.getItem('crh_students_v1')), l = d.rosters.P1.students; next.forEach((x, i) => { if (i < over) l[i].name = x; }); d.rosters.P1.students = l.filter(s => next.includes(s.name)); localStorage.setItem('crh_students_v1', JSON.stringify(d)); localStorage.setItem('np_rosters', JSON.stringify({ P1: next })); }, [next, c.over]); else await T.textList('P1', () => next);
  for (const [w, h, theme] of [[360, 640, 'light'], [360, 640, 'dark'], [1280, 720, 'light'], [1024, 768, 'dark']]) {
    await p.setViewportSize({ width: w, height: h }); await t.press(T); await p.keyboard.press('Escape'); await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme); await p.click(t.btn); await settle(p, 60);
    const q = await asked(p), at = `${label} ${w}x${h} ${theme}`;
    if (label === 'mix') eq([q.title, q.heads, q.pairs, q.lines, q.buttons], ['The roster has changed', ['Same student, new name?', '2 students are not on the roster any more.'], ['Tom Ek → Nia Cole (3 marks)', 'Ada Byron → Ada King (3 marks)', 'Kai Oduya → Kay Oduya (3 marks)'], ['Bea Cole: 3 marks', 'Cy Dunn: 3 marks'], ['keep: Keep everybody', 'remove: Remove the 2 not on the roster and 6 marks', 'cancel: Cancel']], at + ': the words');
    if (label === 'many-leave') eq([q.title, q.text, q.lines.length, q.more, q.buttons], ['25 students are not on the roster any more.', ['Together they have 75 marks.'], 25, '25 names, scroll to see all', ['keep: Keep all 25', 'remove: Remove all 25 and 75 marks', 'cancel: Cancel']], at + ': the words');
    if (label === 'many-pairs') eq([q.title, q.pairs[0], q.pairs.length, q.more, q.buttons], ['Same student, new name?', 'Tick all', 31, '30 names, scroll to see all', ['keep: Not the same: keep apart', 'cancel: Cancel']], at + ': the words');
    const g = await p.evaluate(() => { const d = document.getElementById('leaveAsk'), r = d.getBoundingClientRect(), see = e => e.offsetParent !== null; const over = [...d.querySelectorAll('button, li, h2, h3, p, label, label span')].filter(see).filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right + 1).map(e => e.textContent);
      return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, over, out: [...d.querySelectorAll('button, h2, .la-more')].filter(see).filter(e => { const b = e.getBoundingClientRect(); return b.top < r.top || b.bottom > r.bottom; }).length }; });
    eq(g, { in: true, over: [], out: 0 }, at + ': inside the window, the title, the buttons and the count in view, text inside its box');
    eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], at + ': axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${label}-${w}-${theme}.png` });
    if (w === 1280 && c.over) { // Tab goes round through every tick
      const seen = new Set(); for (let i = 0; i < 45; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => { const a = document.activeElement; return a.type === 'checkbox' ? a.parentNode.textContent : ''; })); } seen.delete(''); eq(seen.size, q.pairs.length, at + ': Tab reaches every tick');
      if (label === 'many-pairs') { await p.check('.la-all input'); eq([(await asked(p)).ticked, (await asked(p)).buttons[0]], [31, 'keep: Move the marks of all 30'], 'Tick all'); await p.locator('#leaveAsk label:not(.la-all) input').nth(3).uncheck(); eq([(await asked(p)).ticked, (await asked(p)).buttons[0]], [29, 'keep: Move the marks of 29, keep the others'], '... and one off again');
        await ans(T, 'keep'); const m = await t.marks(T); eq([m[NAMES[3]], Object.values(m).flat().filter(x => x === 3).length], [[3], 30], '29 follow, one is kept apart'); } else await p.keyboard.press('Escape');
    } else await p.keyboard.press('Escape');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), at + ': no sideways scroll'); if (w === 1280 && label === 'many-pairs') return;
  }
});

/* A random term through the real buttons of all four tools. Children are objects here; the answers are the ones that
   lose nothing (keep, Escape, cancel), so at the end every record must be there and be its own child's.
   records-fuzz.test.mjs does the same with the cores, thousands of steps and every answer. SEEDS=<n> for more. */
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (let seed = 1; seed <= (+process.env.SEEDS || 4); seed++) await block('random term ' + seed, async T => {
  const r = rng(seed * 7919), pick = a => a[Math.floor(r() * a.length)], POOL = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Tom Ekman', 'Ada King', 'Bea Cole'];
  const cls = {}, owner = {}, rec = [], did = []; let n = 0;
  const kid = name => ({ was: [name], name });
  const learn = async c => { (await T.read('crh_students_v1')).rosters[c].students.forEach(s => { const k = cls[c].find(x => x.name === s.name); if (k) owner[s.id] = k; }); };
  for (const c of ['P1', 'P2']) { cls[c] = POOL.filter(() => r() < 0.6).slice(0, 4).map(kid); if (cls[c].length < 2) cls[c] = [kid('Tom Ek'), kid('Ada Byron')]; await T.newClass(c, cls[c].map(x => x.name)); await learn(c); await T.add123(c); }
  await T.add124('Science');
  const free = c => pick(POOL.filter(x => !cls[c].some(k => k.name === x)));
  const act = {
    async row(c) { const k = pick(cls[c]), to = free(c); if (!to) return; await T.rowRename(c, k.name, to); k.name = to; k.was.push(to); },
    async over(c) { const k = pick(cls[c]), to = free(c); if (!to || k.was.includes(to) || k.not) return; await T.rowRename(c, k.name, to); cls[c][cls[c].indexOf(k)] = Object.assign(kid(to), { not: 1 }); },   // another child's name typed over the row
    async text(c) { const k = pick(cls[c]), to = free(c); if (!to) return; const from = k.name; k.name = to; k.was.push(to); await T.textList(c, swap(from, to)); },
    async another(c) { const k = pick(cls[c]), m = k.name; await T.textList(c, l => l.filter(x => x !== m)); await T.textList(c, l => l.concat(m)); cls[c] = cls[c].filter(x => x !== k).concat(kid(m)); },
    async att(c) { const q0 = T.asked.length; await T.sync123(c); if (/cancel|Esc/.test(T.answer) && T.asked.length > q0) return; const k = pick(cls[c]), d = ++n; await T.mark123(c, k.name, d, 3); rec.push(['123', c, day(d), k]); },
    async miss(c) { const q0 = T.asked.length; await T.use124('Science', c); if (/cancel|Esc/.test(T.answer) && T.asked.length > q0) return; const k = pick(cls[c]), t = 'Work ' + (++n); await T.mark124('Science', k.name, t); rec.push(['124', 'Science', t, k]); },
    async call(c) { await T.load068(c); const k = pick(cls[c]), t = 'call ' + (++n); await T.log068(k.name, t); rec.push(['068', '', t, k]); },
  };
  for (let i = 0; i < 16; i++) {
    const a = pick(['row', 'over', 'text', 'another', 'att', 'att', 'miss', 'miss', 'call', 'call']), c = pick(['P1', 'P2']);
    T.answer = pick(['keep', 'keep', 'keep', 'Escape', 'cancel']); did.push(a + ' ' + c + ' ' + T.answer); await act[a](c); if (a !== 'att' && a !== 'miss' && a !== 'call') await learn(c);
  }
  const alc = await T.read('alc_v1'), mw = (await T.read('mwt_v1')).sections.Science, calls = await T.entries(), bad = [];
  rec.forEach(([tool, c, key, k]) => {
    if (tool === '068') { if (!k.was.includes(calls[key])) bad.push(`${key} of ${k.was} is under ${calls[key]}`); return; }
    const cells = tool === '123' ? (alc.sections[c].days[key] || { a: {} }).a : mw.cells[(mw.assignments.find(x => x.title === key) || {}).id] || {};
    const ids = Object.keys(cells), st = (tool === '123' ? alc.sections[c] : mw).students.find(x => x.id === ids[0]) || {}, o = owner[ids[0]];
    /* one cell, shown under a name this child had; and when that is the name the roster has for the id, the id is this child's */
    if (ids.length !== 1 || !k.was.includes(st.name) || (o && o !== k && o.name === st.name)) bad.push(`${tool} ${key} of ${k.was}: ${ids.map(x => owner[x] && owner[x].was)}`);
  });
  eq(bad, [], `random term ${seed}: ${rec.length} records, each still its child's (${did.join(', ')})`);
});

console.log(`\nsmoke-leavers: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
