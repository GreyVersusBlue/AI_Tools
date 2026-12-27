// smoke-same-student.mjs: the way back from "keep apart" in 123 and 124 (AI-501).
//
//   node Tools/missing-work-tracker/test/smoke-same-student.mjs   (npm run test:same-student; port 11690)
//
// Jon is corrected to John in 006, "keep apart" is pressed in a hurry, and John Ek has nothing while Jon Ek, not on the
// roster, has the marks. "Same student as..." on Jon Ek's row moves them: nobody is chosen at first, what goes where both
// have one is said before, Undo puts everything back, and nothing is done when the class is not what the dialog said.
// Everything is done with the real buttons of 006, 123 and 124 (_teacher.mjs). ONLY=<part of a label> runs one block,
// SHOTS=<folder> saves the pictures. Invented children only.
import { serve, launch, settle, a11yScan } from '../../board-check/harness.mjs';
import { teacher, byName, day } from './_teacher.mjs';

const PORT = 11690, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS || '', ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const block = async (label, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const raw = (T, k) => T.page.evaluate(k => localStorage.getItem(k), k);
const put = (T, k, v) => T.page.evaluate(([k, v]) => localStorage.setItem(k, v), [k, v]);
const data = async (T, k) => JSON.parse(await raw(T, k)).data;
const TOOLS = {
  123: { key: 'alc_v1', add: T => T.add123('P1'), mark: (T, n, i, taps = 2) => T.mark123('P1', n, i, taps), marks: async T => byName(await T.marks123('P1')), said: T => T.page.innerText('#status'), row: '.tile', same: '.sameas', off: '.takeoff', update: T => T.sync123('P1'),
    open: async T => { await T.go('123-attendance-lunch-count.html'); await T.page.selectOption('#sectionSelect', 'P1'); }, per: (n, w) => `On ${n} day${n === 1 ? '' : 's'} both have a ${w}` },
  124: { key: 'mwt_v1', add: async T => { await T.add124('P1'); await T.use124('P1', 'P1'); }, mark: async (T, n, i, taps = 2) => { for (let k = 0; k < taps; k++) await T.mark124('P1', n, 'Work ' + i); }, marks: async T => byName(await T.marks124('P1')), said: T => T.page.innerText('#gridSaid'), row: '#gridBody tr', same: 'th button:nth-of-type(2)', off: '.off + button', update: T => T.use124('P1', 'P1'),
    open: async T => { await T.go('124-missing-work-tracker.html'); await T.open124(); await T.page.selectOption('#sectionSelect', 'P1'); }, per: (n, w) => `For ${n} assignment${n === 1 ? '' : 's'} both have a ${w}` },
};
const both = (label, f) => (async () => { for (const n of [123, 124]) await block(n + ': ' + label, T => f(T, TOOLS[n], n)); })();
const P1 = ['Jon Ek', 'Ada Byron', 'Zoe Ek', 'Kai Oduya'];
/* Jon Ek with `jon` marks, corrected to John Ek in his row of 006 and kept apart, then `john` marks for John Ek */
const start = async (T, t, jon, john = [], names = P1) => {
  await T.newClass('P1', names); await t.add(T); for (const [i, k] of jon) await t.mark(T, 'Jon Ek', i, k);
  await T.rowRename('P1', 'Jon Ek', 'John Ek'); T.answer = 'keep'; await t.update(T); for (const [i, k] of john) await t.mark(T, 'John Ek', i, k);
};
/* 'Moved ...' stands only as long as its Undo does */
const undoEnds = async (T, t) => {
  const p = T.page, over = async why => eq([await undoOn(p), /^Moved/.test(await t.said(T))], [false, false], why + ': Undo is gone, and so are the words');
  await start(T, t, [[0, 1], [1, 1]]); const was = await raw(T, t.key); await T.newClass('P2', ['Bea Cole']); await t.open(T);
  if (t === TOOLS[123]) { await p.selectOption('#rosterSelect', 'P2'); await p.click('#addSectionBtn'); } else await T.add124('P2'); const two = await raw(T, t.key); void was;
  const move = async () => { await put(T, t.key, two); await t.open(T); await press(T, t); await pick(T, 'John Ek'); await answer(T, 'move'); eq([await undoOn(p), /^Moved 2 marks/.test(await t.said(T))], [true, true], 'moved'); };
  await move(); await p.selectOption('#sectionSelect', 'P2'); await settle(p, 40); await over('another class chosen');
  await move(); if (t === TOOLS[123]) await p.locator('.tile', { hasText: 'Kai Oduya' }).locator('.lunch button').first().click(); else await p.locator('#gridBody tr', { hasText: 'Kai Oduya' }).locator('.cell').first().click(); await settle(p, 40); await over('the next change here');
  await move(); const B = await T.tab(); await t.open(B); await t.mark(B, 'Kai Oduya', 1, 1); await settle(p, 80); await over('a change in another tab'); await B.close();
};
const press = async (T, t, name = 'Jon Ek') => { await T.page.locator(t.row, { hasText: name }).locator(t.same).first().click(); await settle(T.page, 40); };
const pick = async (T, name) => { await T.page.selectOption('#leaveAskPick', await T.page.evaluate(n => [...document.querySelectorAll('#leaveAskPick option')].find(o => o.textContent === n).value, name)); await settle(T.page, 30); };
const dlg = p => p.evaluate(() => { const d = document.getElementById('leaveAsk'), see = e => e.offsetParent !== null; if (!d || !d.open) return null; const s = d.querySelector('select');
  return { title: d.querySelector('h2').textContent, why: d.querySelector('.la-why')?.textContent || '', hint: d.querySelector('.la-hint')?.textContent || '', chosen: s.selectedOptions[0].textContent, groups: [...s.children].map(g => (g.tagName === 'OPTGROUP' ? [g.label, ...[...g.children].map(o => o.textContent)] : g.textContent)),
    text: [...d.querySelectorAll('[role=status] p')].filter(see).map(x => x.textContent).join(), lines: [...d.querySelectorAll('li')].map(x => x.textContent), tick: [...d.querySelectorAll('label:not(.la-pick)')].filter(see).map(x => x.textContent).join(),
    buttons: [...d.querySelectorAll('button')].filter(see).map(b => b.textContent + (b.disabled ? ' (off)' : '')), focus: document.activeElement.id || document.activeElement.dataset.answer || document.activeElement.tagName }; });
const answer = async (T, a) => { await T.page.click(`#leaveAsk [data-answer="${a}"]`); await settle(T.page, 50); };
const undoOn = p => p.isVisible('#undoBtn');
const focus = p => p.evaluate(() => document.activeElement.id || document.activeElement.dataset.f || document.activeElement.tagName);

await both('when Undo ends', undoEnds);
await both('Jon and John', async (T, t, n) => {
  const p = T.page; await start(T, t, [[1], [2], [3], [4]]); await t.open(T); const was = await raw(T, t.key);
  eq(await t.marks(T), { 'John Ek': [0], 'Ada Byron': [0], 'Zoe Ek': [0], 'Kai Oduya': [0], 'Jon Ek': [4] }, 'kept apart in a hurry');
  if (SHOTS) await p.locator(t.row, { hasText: 'Jon Ek' }).screenshot({ path: `${SHOTS}/${n}-row.png` });
  await press(T, t);
  eq(await dlg(p), { title: 'Which student is Jon Ek?', why: '', hint: '', chosen: 'Choose a student…', groups: ['Choose a student…', ['Likely', 'John Ek', 'Zoe Ek'], ['Everybody else in the class', 'Ada Byron', 'Kai Oduya']], text: '', lines: [], tick: '', buttons: ['Move 4 marks (off)', 'Cancel'], focus: 'leaveAskPick' }, 'the dialog: the id he was kept from first, then the same last name; nobody chosen, nothing to press');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-ask.png` }); eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], 'axe');
  await p.keyboard.press('Enter'); await settle(p, 40); ok(await raw(T, t.key) === was, 'Enter moves nothing'); if (!await dlg(p)) await press(T, t); await p.keyboard.press('Escape'); if (await dlg(p)) await p.keyboard.press('Escape'); await settle(p, 40);
  eq([await dlg(p), await data(T, t.key), (await focus(p)).startsWith('same|')], [null, JSON.parse(was).data, true], 'Escape changes nothing, and the focus is on the button again');
  await press(T, t); await pick(T, 'John Ek'); eq([(d => [d.text, d.lines, d.tick, d.buttons])(await dlg(p))], [['Jon Ek’s 4 marks go to John Ek. Jon Ek is then off this list.', [], '', ['Move 4 marks to John Ek', 'Cancel']]], 'chosen: one sentence with the number, and the button says it');
  await answer(T, 'cancel'); eq(await data(T, t.key), JSON.parse(was).data, 'Cancel with somebody chosen changes nothing');
  const before = await raw(T, t.key); await press(T, t); await pick(T, 'John Ek'); await answer(T, 'move');
  eq([await t.marks(T), await t.said(T), await undoOn(p), await focus(p)], [{ 'John Ek': [4], 'Ada Byron': [0], 'Zoe Ek': [0], 'Kai Oduya': [0] }, 'Moved 4 marks to John Ek.', true, 'undoBtn'], 'moved, said, and Undo stands beside it with the focus');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-moved.png` }); eq((await a11yScan(p)).map(v => v.id), [], 'axe, the page with Undo');
  await p.click('#undoBtn'); await settle(p, 40); eq([await raw(T, t.key), await undoOn(p), /^Undone: Jon Ek/.test(await t.said(T)), (await focus(p)).startsWith('same|')], [before, false, true, true], 'Undo: the store is what it was, to the letter');
  // until the next change: here, or in another tab
  await press(T, t); await pick(T, 'John Ek'); await answer(T, 'move'); await t.mark(T, 'Kai Oduya', 1); eq(await undoOn(p), false, 'a mark here: Undo is gone'); eq((await t.marks(T))['John Ek'], [4], '... and the move stays');
  await put(T, t.key, before); await t.open(T); await press(T, t); await pick(T, 'Kai Oduya'); await answer(T, 'move'); eq((await t.marks(T))['Kai Oduya'], [4], 'to the one who is picked, likely or not');
  const other = await T.tab(); await t.open(other); await t.mark(other, 'Ada Byron', 1); await p.bringToFront(); await settle(p, 80); eq([await undoOn(p), (await t.marks(T))['Ada Byron']], [false, [1]], 'a mark in another tab: gone too');
  // the event has not come yet: Undo looks at what is stored
  await put(T, t.key, before); await T.deaf(true); await t.open(T); await press(T, t); await pick(T, 'John Ek'); await answer(T, 'move');
  await t.open(other); await t.mark(other, 'Ada Byron', 1); const now = await data(T, t.key); await p.bringToFront(); eq(await undoOn(p), true, '(Undo still stands there)'); await p.click('#undoBtn'); await settle(p, 40); ok(/nothing was undone/.test(await t.said(T)), 'Undo after another tab wrote: ' + await t.said(T)); eq(await data(T, t.key), now, '... nothing of the other tab goes'); await other.close(); await T.deaf(false);
  // the next update asks nothing about him any more
  await t.update(T); eq([T.asked.length, await t.marks(T)], [1, { 'John Ek': [4], 'Ada Byron': [1], 'Zoe Ek': [0], 'Kai Oduya': [0] }], 'the next update has nothing to ask');
});

await both('both have a mark', async (T, t, n) => {
  const p = T.page; await start(T, t, [[1, 2], [2, 1], [3, 3]], [[1, 1], [2, 2], [5, 1]]); await t.open(T); const was = await raw(T, t.key), W = n === 123 ? { 1: 'Present', 2: 'Absent', 3: 'Tardy' } : { 1: 'Missing', 2: 'Late', 3: 'Excused' };
  const L = n === 123 ? i => new Date(day(i) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : i => 'Work ' + i;
  const value = async name => { const s = (await data(T, t.key)).sections.P1, id = s.students.find(x => x.name === name)?.id; return n === 123 ? [1, 2, 3, 5].map(i => s.days[day(i)]?.a[id] || '') : [1, 2, 3, 5].map(i => s.cells[s.assignments.find(a => a.title === 'Work ' + i).id]?.[id] || ''); };
  const V = n === 123 ? ['', 'P', 'A', 'T'] : ['', 'M', 'L', 'E'];
  await press(T, t); await pick(T, 'John Ek'); let d = await dlg(p);
  eq([d.text, d.lines.slice().sort(), d.tick, d.buttons], [`Jon Ek’s other mark goes to John Ek. ${t.per(2, 'mark')}: those of John Ek stay, those of Jon Ek are removed. Jon Ek is then off this list.`, [`${L(1)}: John Ek ${W[1]}, Jon Ek ${W[2]}`, `${L(2)}: John Ek ${W[2]}, Jon Ek ${W[1]}`].sort(), 'Keep those of Jon Ek instead', ['Move 1 mark to John Ek, remove 2 marks', 'Cancel']], 'how many and which, whose stay, and what goes');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-conflict.png` }); eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], 'axe');
  await answer(T, 'move'); eq([await value('John Ek'), await t.said(T)], [[V[1], V[2], V[3], V[1]], 'Moved 1 mark to John Ek. Removed 2 marks.'], "by default John Ek's own stay"); await p.click('#undoBtn'); await settle(p, 40); eq(await raw(T, t.key), was, 'Undo brings the removed ones back too');
  await press(T, t); await pick(T, 'John Ek'); await p.check('#leaveAsk input[type=checkbox]'); await settle(p, 20); d = await dlg(p); eq([d.text, d.buttons[0]], [`Jon Ek’s 3 marks go to John Ek. ${t.per(2, 'mark')}: those of Jon Ek stay, those of John Ek are removed. Jon Ek is then off this list.`, 'Move 3 marks to John Ek, remove 2 marks'], 'ticked: the other way round');
  await pick(T, 'Zoe Ek'); eq([(await dlg(p)).tick, (await dlg(p)).buttons[0]], ['', 'Move 3 marks to Zoe Ek'], 'another student: no conflict there, and the tick is off'); await pick(T, 'John Ek'); eq(await p.isChecked('#leaveAsk input[type=checkbox]'), false, '... still off'); await p.check('#leaveAsk input[type=checkbox]');
  await answer(T, 'move'); eq(await value('John Ek'), [V[2], V[1], V[3], V[1]], "ticked: Jon Ek's stay"); await p.click('#undoBtn'); await settle(p, 40); eq(await raw(T, t.key), was, 'Undo');
  // nothing to move but what the other has
  await put(T, t.key, was); await t.open(T); await t.mark(T, 'Jon Ek', 3, n === 123 ? 2 : 1); await press(T, t); await pick(T, 'John Ek'); d = await dlg(p); eq([d.text.startsWith(t.per(2, 'mark')), d.buttons[0]], [true, 'Remove 2 marks of Jon Ek'], 'nothing left to move: the button does not say Move'); await answer(T, 'cancel');
  await t.mark(T, 'Jon Ek', 1, n === 123 ? 3 : 2); await t.mark(T, 'Jon Ek', 2, n === 123 ? 4 : 3); if (await p.locator(t.row, { hasText: 'Jon Ek' }).count()) { await press(T, t); eq([await dlg(p), await t.said(T)], [null, 'Jon Ek has no marks, so there is nothing to move.'], 'a row with nothing'); }
});

await block('123: lunches and today', async T => {
  const p = T.page, t = TOOLS[123], eat = async (name, i, k) => { await p.fill('#dateInput', day(i)); await p.dispatchEvent('#dateInput', 'change'); await p.locator('.tile', { hasText: name }).locator('.lunch button', { hasText: k }).click(); await settle(p, 20); };
  await start(T, t, [[1, 1], [2, 1], [4, 2]], [[1, 1], [6, 2]]); await t.mark(T, 'Jon Ek', 0, 2); await t.open(T);
  await eat('Jon Ek', 1, 'Hot'); await eat('John Ek', 1, 'Cold'); await eat('Jon Ek', 2, 'Bag'); await eat('John Ek', 4, 'Hot'); await eat('Jon Ek', 6, 'Hot'); const was = await raw(T, t.key);
  const D = i => new Date(day(i) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  await press(T, t); await pick(T, 'John Ek'); const d = await dlg(p);
  eq([d.text, d.lines.slice().sort(), d.buttons[0]], ['Jon Ek’s other 3 marks and 1 lunch choice go to John Ek. On 1 day both have a mark, on 1 day both have a lunch choice: those of John Ek stay, those of Jon Ek are removed. 2 lunch choices are removed too: the student is marked absent on those days. Jon Ek is then off this list.',
    [`${D(1)}: John Ek Present, Jon Ek Present`, `${D(1)}, lunch: John Ek Cold, Jon Ek Hot`, `${D(4)}, lunch: Hot is removed`, `${D(6)}, lunch: Hot is removed`].sort(), 'Move 3 marks and 1 lunch choice to John Ek, remove 1 mark and 3 lunch choices'], 'marks, lunches, and a lunch on a day that is now marked absent');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/123-lunches.png` });
  await answer(T, 'move'); const s = (await data(T, t.key)).sections.P1, id = s.students.find(x => x.name === 'John Ek').id;
  eq([0, 1, 2, 4, 6].map(i => [s.days[day(i)]?.a[id] || '', s.days[day(i)]?.l[id] || '']), [['A', ''], ['P', 'cold'], ['P', 'bag'], ['A', ''], ['A', '']], 'the days of John Ek'); const hub = (await T.read('crh_students_v1')).rosters.P1.students.find(x => x.name === 'John Ek').id;
  eq((await T.read('crh_flags_v1')).flags[hub]?.absent, day(0), 'away today: on the skip list now'); await p.click('#undoBtn'); await settle(p, 40); eq([await raw(T, t.key), (await T.read('crh_flags_v1')).flags[hub]?.absent], [was, undefined], 'Undo: the lunches and the skip list too');
});

await both('the class is not what the dialog said', async (T, t, n) => {
  const p = T.page; await start(T, t, [[1], [2]], [[3, 1]]); await t.open(T); const was = await raw(T, t.key), hub = await p.evaluate(() => [localStorage.getItem('np_rosters'), localStorage.getItem('crh_students_v1')]), other = await T.tab();
  const acts = {
    'a mark for Jon Ek': () => t.mark(other, 'Jon Ek', 7), 'a mark for John Ek': () => t.mark(other, 'John Ek', 8), "John Ek's mark cleared": () => t.mark(other, 'John Ek', 3, n === 123 ? 4 : 3),
    'John Ek is somebody else now': async () => { await other.rowRename('P1', 'John Ek', 'Nia Cole'); other.answer = 'keep'; await t.update(other); },
    'Jon Ek is removed': async () => { await other.page.locator(t.row, { hasText: 'Jon Ek' }).locator(t.off).click(); await other.page.click('#leaveAsk [data-answer="remove"]'); },
  };
  for (const deaf of [false, true]) for (const [what, act] of Object.entries(acts)) {
    await put(T, t.key, was); await put(T, 'np_rosters', hub[0]); await put(T, 'crh_students_v1', hub[1]); await T.deaf(deaf); await t.open(T); await t.open(other);
    await p.bringToFront(); await press(T, t); await pick(T, 'John Ek'); await other.page.bringToFront(); await act(); await settle(p, 60); const now = (await data(T, t.key)).sections; await p.bringToFront();
    eq((await dlg(p))?.buttons[0], `Move 2 marks to John Ek`, `${what}: the question stands as it was`); await answer(T, 'move');
    eq((await data(T, t.key)).sections, now, `${what}, then Move${deaf ? ', no event' : ''}: nothing is changed`); const d = await dlg(p);
    if (/removed/.test(what)) eq([d, /nothing was done/.test(await t.said(T))], [null, true], '... and it is said'); else ok(d && /^Something changed while this was open/.test(d.why) && d.chosen === 'Choose a student…', '... asked again, with why, nobody chosen: ' + JSON.stringify(d)); await p.keyboard.press('Escape');
  }
  await T.deaf(false); await put(T, t.key, was); await put(T, 'np_rosters', hub[0]); await put(T, 'crh_students_v1', hub[1]); await t.open(T); await t.open(other); await press(T, t); await pick(T, 'John Ek'); await t.mark(other, 'Kai Oduya', 9); await p.bringToFront(); await answer(T, 'move');
  eq(await t.marks(T), { 'John Ek': [3], 'Ada Byron': [0], 'Zoe Ek': [0], 'Kai Oduya': [1] }, 'a mark it does not touch: done, and the mark is there'); await other.close();
  // the browser refuses the write
  const full = () => p.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__open) return real.call(this, k, v); throw new DOMException('full', 'QuotaExceededError'); }; });
  await put(T, t.key, was); await t.open(T); await press(T, t); await pick(T, 'John Ek'); const b4 = await raw(T, t.key); await full(); await answer(T, 'move'); eq([await raw(T, t.key), /could not save/.test(await t.said(T)), /Moved/.test(await t.said(T)), await undoOn(p), await p.locator(t.row, { hasText: 'Jon Ek' }).count()], [b4, true, false, false, 1], 'storage full: not Moved, no Undo, the row is there: ' + await t.said(T));
  await t.open(T); await press(T, t); await pick(T, 'John Ek'); await answer(T, 'move'); const moved = await raw(T, t.key); await full(); await p.click('#undoBtn'); await settle(p, 40); eq([await raw(T, t.key), /could not save/.test(await t.said(T))], [moved, true], '... nor Undone');
});

await both('names alike', async (T, t) => {
  const p = T.page; await start(T, t, [[1]]); await t.open(T);
  // two of the name on the roster, and one who left with it
  const id = (await data(T, t.key)).sections.P1.students.find(s => s.kept).id;
  await put(T, t.key, (await raw(T, t.key)).replace('"Zoe Ek"', '"John Ek"').replace('"name":"Jon Ek"', '"name":"John Ek"')); await t.open(T); await p.click(`[data-f="same|${id}"]`); await settle(p, 30);
  const d = await dlg(p); eq(d.groups[1], ['Likely', 'John Ek (number 1 in the class)', 'John Ek (number 3 in the class)'], 'two of one name are told apart, the id he was kept from first'); await p.selectOption('#leaveAskPick', { index: 1 }); eq((await dlg(p)).text, 'The old John Ek’s 1 mark goes to the John Ek in the class. The old John Ek is then off this list.', 'and so are the old and the new');
  await p.keyboard.press('Escape');
  // on the roster, not in this class yet
  await T.textList('P1', l => l.concat('Bea Cole')); await t.open(T); await p.click(`[data-f="same|${id}"]`); await settle(p, 30); ok(/^Somebody missing from this list\? Press Cancel, then /.test((await dlg(p)).hint), 'a new pupil is not in the class yet: it says how');
});

/* 3 and 35 students, long names, many days where both have a mark: inside the window, nothing cut, the tiles whole. */
const LONG = i => 'Alexandria Montgomery-Featherstonehaugh ' + String.fromCharCode(65 + i % 26) + (i > 25 ? 'x' : '');
for (const [label, names, days] of [['3 students', ['Jon Ek', 'Ada Byron', 'Kai Oduya'], 1], ['35 long names', ['Jon Ek'].concat(Array.from({ length: 34 }, (_, i) => LONG(i))), 14]]) await both('sizes, ' + label, async (T, t, n) => {
  const p = T.page, who = days > 1 ? 'Bartholomew Wolfeschlegelsteinhausenbergerdorff-Montgomery' : 'John Ek'; await T.newClass('P1', names); await t.add(T); await t.mark(T, 'Jon Ek', 1); await T.rowRename('P1', 'Jon Ek', who); await t.update(T);
  await p.evaluate(([k, n, dd]) => { const d = JSON.parse(localStorage.getItem(k)), s = d.data.sections.P1, a = s.students[0].id, z = s.students.at(-1).id; if (n === 123) dd.forEach(x => { s.days[x] = { a: { [a]: 'P', [z]: 'A' }, l: {} }; }); else { s.assignments = dd.map((x, i) => ({ id: 'a' + (i + 1), title: 'Unit ' + (i + 1) + ' reading response and vocabulary worksheet', due: '' })); s.cells = {}; s.assignments.forEach(x => { s.cells[x.id] = { [a]: 'M', [z]: 'L' }; }); } localStorage.setItem(k, JSON.stringify(d)); }, [t.key, n, Array.from({ length: days }, (_, i) => day(i + 1))]);
  for (const [w, h, theme] of [[1280, 720, 'light'], [1280, 720, 'dark'], [1024, 768, 'light'], [1920, 1080, 'light'], [360, 640, 'light'], [360, 640, 'dark']]) {
    await p.setViewportSize({ width: w, height: h }); await t.open(T); await p.evaluate(x => document.documentElement.setAttribute('data-theme', x), theme); if (n === 123) { await p.fill('#dateInput', day(1)); await p.dispatchEvent('#dateInput', 'change'); } const at = `${label} ${w}x${h} ${theme}`, was = await raw(T, t.key);
    const row = p.locator(t.row, { hasText: 'Not on the roster' }); await row.scrollIntoViewIfNeeded(); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${names.length}-row-${w}-${theme}.png` });
    eq(await row.evaluate(r => { const out = [], R = r.getBoundingClientRect(), all = [...r.querySelectorAll('button:not(.cell), .off, .nm, .word')]; all.forEach(e => { const b = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || b.left < R.left - 1 || b.right > R.right + 1 || b.bottom > R.bottom + 1) out.push(e.textContent); });
      const bs = [...r.querySelectorAll('button:not(.cell)')].map(e => e.getBoundingClientRect()); bs.forEach((a, i) => bs.slice(i + 1).forEach(b => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('overlap'); })); return out; }), [], at + ': the row, nothing cut or over another');
    await row.locator(t.same).first().click(); await settle(p, 30); await p.selectOption('#leaveAskPick', { index: 1 }); await settle(p, 30);
    const g = await p.evaluate(() => { const d = document.getElementById('leaveAsk'), r = d.getBoundingClientRect(), see = e => e.offsetParent !== null; const over = [...d.querySelectorAll('button, li, h2, p, label, label span, select')].filter(see).filter(e => (e.tagName !== 'SELECT' && e.scrollWidth > e.clientWidth + 1) || e.getBoundingClientRect().right > r.right + 1).map(e => e.textContent.slice(0, 40)), more = [...d.querySelectorAll('.la-more')].filter(see).map(x => x.textContent).join();
      const s = d.querySelector('.la-scroll'), cut = see(s) && s.scrollHeight > s.clientHeight + 1; return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, over, told: !cut || /scroll to see all/.test(more), n: d.querySelectorAll('li').length, reach: d.scrollHeight <= d.clientHeight + 1 || getComputedStyle(d).overflowY === 'auto' }; });
    eq(g, { in: true, over: [], told: true, n: days, reach: true }, at + ': the dialog inside the window, text inside its box, and it says when there is more');
    if (w >= 1024) ok(await p.evaluate(() => { const d = document.getElementById('leaveAsk'), r = d.getBoundingClientRect(); return [...d.querySelectorAll('h2, select, button, [role=status]')].every(e => { const b = e.getBoundingClientRect(); return b.top >= r.top && b.bottom <= r.bottom; }); }), at + ': the choice, the sentence and both buttons in view');
    eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], at + ': axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${names.length}-ask-${w}-${theme}.png` });
    await answer(T, 'move'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${names.length}-undo-${w}-${theme}.png` });
    ok(await p.evaluate(() => { const b = document.getElementById('undoBtn').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), at + ': Undo in view, no sideways scroll'); await p.click('#undoBtn'); await settle(p, 30); eq(await raw(T, t.key), was, at + ': Undo');
  }
});

await block('123: All present names who was left', async T => {
  const p = T.page; await T.newClass('P1', P1); await T.add123('P1'); const ids = Object.fromEntries((await T.read('crh_students_v1')).rosters.P1.students.map(s => [s.name, s.id]));
  const away = names => p.evaluate(([l, d]) => localStorage.setItem('crh_flags_v1', JSON.stringify({ version: 1, flags: Object.fromEntries(l.map(i => [i, { absent: d }])) })), [names.map(n => ids[n]), day(0)]);
  await away(['Zoe Ek']); await p.click('#allPresentBtn'); await settle(p, 30); eq(await p.innerText('#status'), '3 marked present. Zoe Ek was left: absent today in the Class Roster Hub.', 'one');
  await p.click('#allPresentBtn'); eq(await p.innerText('#status'), '0 marked present. Zoe Ek was left: absent today in the Class Roster Hub.', 'pressed again'); await T.mark123('P1', 'Zoe Ek', 0, 2); await p.click('#allPresentBtn'); eq(await p.innerText('#status'), '0 marked present.', 'marked Absent by now: nobody was left unmarked');
  await away(['Zoe Ek', 'Ada Byron']); await p.fill('#dateInput', day(1)); await p.dispatchEvent('#dateInput', 'change'); await p.click('#allPresentBtn'); eq(await p.innerText('#status'), '4 marked present.', 'another day does not look at today');
});

console.log(`\nsmoke-same-student: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
