// smoke-two-tabs.mjs: two tabs of 123, 124 or 068 never overwrite each other's records (AI-501).
//
//   node Tools/missing-work-tracker/test/smoke-two-tabs.mjs   (npm run test:two-tabs; port 11691)
//
// Tab A marks Ada; tab B, opened before that, marks Kai; Ada's mark was gone, because B wrote the class it had read. Now a
// press starts from what is stored and changes only its own mark, and an open tab shows what the other one wrote, without
// losing the focus, a question that stands or typed text. `deaf` = a tab that gets no storage event at all (the worst case).
// Fix pass 1: what is half written stays with its student while the other tab changes the lists ('half written ...'), and what
// is entered while the browser refuses to write is stored in the end or refused at once ('storage full ...').
// Then random terms with two tabs, "keep apart", "Same student as..." and Undo, against a ledger kept here by hand:
// SEEDS=<n> [FIRST=<n>] for more of them. ONLY=<part of a label> runs one block. Invented children only.
import { serve, launch, settle, a11yScan } from '../../board-check/harness.mjs';
import { teacher, day } from './_teacher.mjs';

const PORT = +process.env.PORT || 11691, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const block = async (label, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 9).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const P1 = ['Ada Byron', 'Kai Oduya', 'Zoe Ek', 'Tom Ek'];
const F = { 123: '123-attendance-lunch-count.html', 124: '124-missing-work-tracker.html', 68: '068-parent-contact-log.html' };
const focus = p => p.evaluate(() => { const a = document.activeElement; return (a.closest('.tile, tr, li')?.textContent || '').slice(0, 9) + '|' + (a.id || a.className || a.tagName); });

await block('123', async T => {
  const p = T.page; await T.newClass('P1', P1); await T.newClass('P2', ['Bea Cole', 'Cy Dunn']); await T.add123('P1'); const B = await T.tab(), q = B.page;
  const tile = (g, n) => g.locator('.tile', { hasText: n }).locator('.who'), marks = async (c, d = 0) => { const s = (await T.read('alc_v1')).sections[c], x = s.days[day(d)] || { a: {}, l: {} }; return Object.fromEntries(s.students.filter(z => x.a[z.id] || x.l[z.id]).map(z => [z.name, (x.a[z.id] || '') + (x.l[z.id] || '')])); };
  for (const deaf of [false, true]) {
    const at = deaf ? 'no event: ' : ''; await p.evaluate(() => { localStorage.removeItem('alc_v1'); localStorage.removeItem('crh_flags_v1'); }); await T.add123('P1'); await B.go(F[123]); await B.deaf(deaf); await B.go(F[123]);
    await tile(q, 'Kai Oduya').focus(); await tile(p, 'Ada Byron').click(); await settle(q, 60);
    if (!deaf) { eq([await q.innerText('.tile:first-child .chip'), await focus(q)], ['P', 'Kai Oduya|who'], "the open tab shows Ada's mark, and the focus is where it was"); ok(/^1 here/.test(await q.innerText('#totals .big')), '... in the count too'); }
    await tile(q, 'Kai Oduya').click(); eq(await marks('P1'), { 'Ada Byron': 'P', 'Kai Oduya': 'P' }, at + "A marks Ada, B marks Kai: both are there");
    await q.locator('.tile', { hasText: 'Zoe Ek' }).locator('.lunch button', { hasText: 'Cold' }).click(); await p.locator('.tile', { hasText: 'Ada Byron' }).locator('.lunch button', { hasText: 'Hot' }).click(); await tile(q, 'Kai Oduya').click(); eq(await marks('P1'), { 'Ada Byron': 'Phot', 'Kai Oduya': 'A', 'Zoe Ek': 'cold' }, at + 'lunches, and a second tap');
    await tile(p, 'Tom Ek').click(); await tile(p, 'Tom Ek').click(); await q.click('#allPresentBtn'); eq(await marks('P1'), { 'Ada Byron': 'Phot', 'Kai Oduya': 'A', 'Zoe Ek': 'Pcold', 'Tom Ek': 'A' }, at + 'All present in B leaves what A marked');
    await p.click('#prevDayBtn'); await tile(p, 'Ada Byron').click(); await tile(q, 'Zoe Ek').click(); eq([await marks('P1', 1), (await marks('P1'))['Zoe Ek']], [{ 'Ada Byron': 'P' }, 'A'], at + 'two days'); await p.click('#todayBtn');
    // cleared in one, marked in the other
    if (!deaf) { for (let i = 0; i < 4; i++) await tile(p, 'Tom Ek').click(); await tile(q, 'Ada Byron').click(); eq((await marks('P1'))['Tom Ek'], 'P', 'round to blank and Present again'); }
    // a class of its own in each
    await p.selectOption('#rosterSelect', 'P2'); await p.click('#addSectionBtn'); await tile(p, 'Bea Cole').click(); await tile(q, 'Zoe Ek').click(); eq([Object.keys((await T.read('alc_v1')).sections), await marks('P2'), (await marks('P1'))['Zoe Ek']], [['P1', 'P2'], { 'Bea Cole': 'P' }, 'T'], at + 'a class added in A is there after a mark in B, and so is its mark');
    await q.selectOption('#rosterSelect', 'P2'); await q.click('#addSectionBtn'); await settle(q, 40); eq([await marks('P2'), /already in your classes/.test(await q.innerText('#status'))], [{ 'Bea Cole': 'P' }, true], at + 'the same class added in B is not begun again');
    // a class removed in one is not brought back by the other, nor its mark put anywhere
    await q.selectOption('#sectionSelect', 'P1'); await p.selectOption('#sectionSelect', 'P1'); await p.click('#removeSectionBtn'); await settle(q, 60); if (deaf) await tile(q, 'Kai Oduya').click(); await settle(q, 40); eq([Object.keys((await T.read('alc_v1')).sections), await marks('P2')], [['P2'], { 'Bea Cole': 'P' }], at + 'removed stays removed'); ok(/another tab/.test(await q.innerText('#status')), '... and it is said: ' + await q.innerText('#status'));
  }
  // another child on the tile by now
  await p.evaluate(() => { localStorage.removeItem('alc_v1'); }); await T.add123('P1'); await B.go(F[123]); await T.rowRename('P1', 'Zoe Ek', 'Nia Cole'); await T.sync123('P1'); await tile(q, 'Zoe Ek').click(); await settle(q, 30);
  eq([await marks('P1'), /nothing was marked/.test(await q.innerText('#status')), await tile(q, 'Nia Cole').count()], [{}, true, 1], "a tap on Zoe's old tile does not mark Nia, who has the row now");
  // a question that stands
  await T.mark123('P1', 'Tom Ek', 0, 1); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await B.deaf(false); await B.go(F[123]); await q.click('#syncBtn'); await settle(q, 40); const asked = await q.innerText('#leaveAsk'); await T.mark123('P1', 'Ada Byron', 0, 1); await settle(q, 60);
  eq([await q.innerText('#leaveAsk'), await q.evaluate(() => document.activeElement.dataset.answer), await q.locator('.tile', { hasText: 'Ada Byron' }).locator('.chip').innerText()], [asked, 'keep', 'P'], 'the question stands with its focus while the class behind it is drawn again'); await q.click('#leaveAsk [data-answer="keep"]'); eq((await marks('P1'))['Ada Byron'], 'P', '... and the answer keeps the mark');
  // the list of the week, a choice not used yet
  await p.evaluate(ds => { const d = JSON.parse(localStorage.getItem('alc_v1')), s = d.data.sections.P1; ds.forEach(x => { s.days[x] = { a: { [s.students[0].id]: 'A' }, l: {} }; }); localStorage.setItem('alc_v1', JSON.stringify(d)); }, [day(3), day(4), day(5)]); await B.go(F[123]); await q.click('#tabWeek'); await q.selectOption('#patternList select', 'Email'); await q.focus('#patternList select'); await T.go(F[123]); await tile(p, 'Kai Oduya').click(); await settle(q, 60);
  eq([await q.inputValue('#patternList select'), await q.evaluate(() => document.activeElement.tagName)], ['Email', 'SELECT'], 'Week: the method picked and the focus stay');
  // storage full: what was marked meanwhile is on top of what the other tab stored, and is stored with the next mark that can be
  await T.go(F[123]); await B.go(F[123]); await q.evaluate(() => { const real = Storage.prototype.setItem; window.__full = true; Storage.prototype.setItem = function (k, v) { if (window.__full && k === 'alc_v1') throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
  await q.click('#prevDayBtn'); await p.click('#prevDayBtn'); await tile(q, 'Ada Byron').click(); eq([await marks('P1', 1), await q.locator('.tile', { hasText: 'Ada Byron' }).locator('.chip').innerText()], [{}, 'P'], 'full: on the screen, not stored'); await tile(p, 'Kai Oduya').click(); await settle(q, 60); eq(await q.locator('.tile', { hasText: 'Ada Byron' }).locator('.chip').innerText(), 'P', '... still on the screen after the other tab wrote'); await q.evaluate(() => { window.__full = false; }); await tile(q, 'Zoe Ek').or(tile(q, 'Nia Cole')).first().click();
  eq(await marks('P1', 1), { 'Ada Byron': 'P', 'Kai Oduya': 'P', 'Nia Cole': 'P' }, '... all three are stored now'); await B.close();
});

await block('124', async T => {
  const p = T.page; await T.newClass('P1', P1); const B = await T.tab(), q = B.page;
  const cells = async () => { const s = (await T.read('mwt_v1')).sections.P1; return s.assignments.map(a => a.title + ': ' + s.students.filter(x => (s.cells[a.id] || {})[x.id]).map(x => x.name.split(' ')[0] + ' ' + s.cells[a.id][x.id]).join(', ')); };
  for (const deaf of [false, true]) {
    const at = deaf ? 'no event: ' : ''; await T.go(F[124]); await p.evaluate(() => localStorage.removeItem('mwt_v1')); await T.go(F[124]); await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Zoe Ek', 'Essay'); await B.go(F[124]); await B.deaf(deaf); await B.go(F[124]); await B.open124();
    // the class list has the focus in B: before, B did not read anything while a box had it
    await q.focus('#sectionSelect'); await T.mark124('P1', 'Ada Byron', 'Essay'); await settle(q, 60); if (!deaf) eq(await q.locator('#gridBody tr', { hasText: 'Ada' }).locator('.cell').innerText(), 'M', "the open tab shows Ada's mark"); await B.mark124('P1', 'Kai Oduya', 'Essay'); eq(await cells(), ['Essay: Ada M, Kai M, Zoe M'], at + 'A marks Ada, B marks Kai: both are there'); eq(await q.locator('#gridBody tr', { hasText: 'Ada' }).locator('.cell').innerText(), 'M', at + '... and B shows both');
    // typed and not entered
    await q.fill('#newTitle', 'Half ty'); await q.locator('#aList input[type=text]').first().focus(); await q.keyboard.press('End'); await q.keyboard.type(' two'); await T.mark124('P1', 'Tom Ek', 'Quiz'); await settle(q, 60);
    if (!deaf) { eq([await q.inputValue('#newTitle'), await q.locator('#aList input[type=text]').first().inputValue(), await q.evaluate(() => [document.activeElement.value, document.activeElement.selectionStart]), await q.locator('#aList input[type=text]').count()], ['Half ty', 'Essay two', ['Essay two', 9], 2], 'typed text, the focus and the caret stay, and the new assignment is there'); eq((await T.read('mwt_v1')).sections.P1.assignments[0].title, 'Essay', '... and it is not entered before the teacher leaves the box'); }
    await q.keyboard.press('Tab'); await settle(q, 60); eq(await cells(), ['Essay two: Ada M, Kai M, Zoe M', 'Quiz: Tom M'], at + 'the new title, and the assignment of the other tab'); eq(await q.evaluate(() => document.activeElement.type), 'date', at + '... and Tab went on to its due date');
    await p.locator('#aList input[type=date]').first().fill('2026-12-01'); await p.locator('#aList input[type=date]').first().press('Tab'); await q.locator('#aList input[type=text]').first().fill('Essay 3'); await q.locator('#aList input[type=text]').first().press('Tab'); await settle(q, 60); const a = (await T.read('mwt_v1')).sections.P1.assignments[0]; if (!deaf) eq([a.title, a.due], ['Essay 3', '2026-12-01'], 'the due date set in A and the title in B'); else eq(a.due, '2026-12-01', at + 'the due date is not overwritten by a title');
    await p.fill('#newTitle', 'From A'); await p.click('#addABtn'); await q.fill('#newTitle', 'From B'); await q.click('#addABtn'); await settle(q, 40); eq((await T.read('mwt_v1')).sections.P1.assignments.map(x => [x.id, x.title]).slice(1), [['a2', 'Quiz'], ['a3', 'From A'], ['a4', 'From B']], at + 'an assignment added in each');
    await p.fill('#newSection', 'P5'); await p.click('#addSectionBtn'); await q.fill('#newSection', 'P6'); await q.click('#addSectionBtn'); await settle(q, 40); eq(Object.keys((await T.read('mwt_v1')).sections), ['P1', 'P5', 'P6'], at + 'a class added in each');
  }
  // a cell of an assignment that is another one by now (its id is used again)
  await p.selectOption('#sectionSelect', 'P1'); await B.go(F[124]); await B.open124(); await q.selectOption('#sectionSelect', 'P1'); await settle(p, 60); await p.click('[aria-label="Remove From B"]'); await p.fill('#newTitle', 'New one'); await p.click('#addABtn'); const was = await cells(); await q.locator('#gridBody tr', { hasText: 'Ada' }).locator('.cell').nth(3).click(); await settle(q, 30);
  eq([await cells(), /nothing was done/.test(await q.innerText('#gridSaid')), await q.locator('th .a-title').nth(3).innerText()], [was, true, 'New one'], 'a tap under a title that is gone marks nothing under the new one');
  await p.click('#listTab'); await p.fill('#teacherName', 'Ms. Vale'); await B.deaf(false); await q.locator('#gridBody tr', { hasText: 'Zoe' }).locator('.cell').nth(1).click(); await settle(p, 60); eq(await p.inputValue('#teacherName'), 'Ms. Vale', 'half a name stays in its box'); await p.press('#teacherName', 'Tab'); await q.locator('#gridBody tr', { hasText: 'Kai' }).locator('.cell').nth(1).click(); eq((await T.read('mwt_v1')).teacher, 'Ms. Vale', "the teacher's name of the other tab stays"); await B.close();
});

await block('068', async T => {
  const p = T.page; await T.newClass('P1', P1); const B = await T.tab(), q = B.page, KEYS = ['pcl_roster_v1', 'pcl_entries_v1', 'pcl_guardians_v1', 'pcl_idnames_v1'];
  const guard = async (g, n, v) => { if (!await g.isVisible(`[data-guardian-for="${n}"] [data-g-name]`)) await g.click(`[data-guardian-for="${n}"] summary`); await g.fill(`[data-guardian-for="${n}"] [data-g-name]`, v); await g.press(`[data-guardian-for="${n}"] [data-g-name]`, 'Tab'); };
  for (const deaf of [false, true]) {
    const at = deaf ? 'no event: ' : ''; await T.go(F[68]); await p.evaluate(k => k.forEach(x => localStorage.removeItem(x)), KEYS); await T.go(F[68]); await T.load068('P1'); await T.log068('Zoe Ek', 'first'); await B.go(F[68]); await B.deaf(deaf); await B.go(F[68]);
    await q.selectOption('#entryStudent', 'Kai Oduya'); await q.selectOption('#entryReason', 'Behavior'); await q.fill('#entryOutcome', 'half typed'); await q.click('[data-guardian-for="Kai Oduya"] summary'); await q.fill('[data-guardian-for="Kai Oduya"] [data-g-name]', 'Mr. Od');
    await T.log068('Ada Byron', 'from A'); await guard(p, 'Ada Byron', 'Mrs. Byron'); await settle(q, 60);
    if (!deaf) eq([await q.locator('#entryRows tr').count(), await q.inputValue('#entryStudent'), await q.inputValue('#entryReason'), await q.inputValue('#entryOutcome'), await q.evaluate(() => document.activeElement.value)], [2, 'Kai Oduya', 'Behavior', 'half typed', 'Mr. Od'], 'the open tab shows it; the form, the reason and the typed name stay'), eq(Object.keys((await T.read('pcl_guardians_v1')).byName), ['Ada Byron'], '... and it is not entered before the teacher leaves the box');
    await q.press('[data-guardian-for="Kai Oduya"] [data-g-name]', 'Tab'); await settle(q, 30); await q.click('#logEntryBtn'); await settle(q, 30); eq([await T.entries(), Object.keys((await T.read('pcl_guardians_v1')).byName).sort(), (await T.read('pcl_entries_v1')).at(-1).reason], [{ first: 'Zoe Ek', 'from A': 'Ada Byron', 'half typed': 'Kai Oduya' }, ['Ada Byron', 'Kai Oduya'], 'Behavior'], at + 'a contact and a guardian from each');
    await q.selectOption('[data-guardian-for="Kai Oduya"] [data-g-prefer]', 'Email'); eq((await T.read('pcl_guardians_v1')).byName['Kai Oduya'], { guardian: 'Mr. Od', prefer: 'Email' }, at + 'both boxes of one note');
    // deleted in one, edited in the other
    const row = (g, x) => g.locator('#entryRows tr', { hasText: x }); await row(q, 'first').locator('[data-edit]').click(); await row(p, 'first').locator('[data-delete]').click(); await settle(q, 40); await q.fill('#entryOutcome', 'first, again'); await q.click('#logEntryBtn'); await settle(q, 40); eq([Object.keys(await T.entries()), /deleted in another tab/.test(await q.innerText('#toast')), await q.inputValue('#entryOutcome')], [['from A', 'half typed'], true, 'first, again'], at + 'an edit of a contact that is gone does not bring it back, says so and keeps the text');
  }
  await B.close();
});

/* ---- AI-501 fix pass 1: a form that is half written, and changes that had to wait for room ---- */
/* the browser refuses every write of these keys in this tab, until it is told otherwise */
const refuse = (g, on) => g.evaluate(on => { if (!window.__real) { window.__real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__full && /^(alc|mwt|pcl)_/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return window.__real.call(this, k, v); }; } window.__full = on; }, on);
const NOBODY = /another tab|elsewhere/;

await block('half written 068', async T => {
  const p = T.page, form = () => p.evaluate(() => { const s = document.getElementById('entryStudent'); return [s.value, s.selectedIndex === -1 ? '' : s.options[s.selectedIndex].textContent, document.getElementById('formSaid')?.textContent || '']; });
  await T.newClass('P1', ['Kai Oduya', 'Zoe Ek']); await T.newClass('P2', ['Ada Byron', 'Cy Dunn']); await T.load068('P1'); await T.log068('Zoe Ek', 'old'); const B = await T.tab(), q = B.page;
  const again = async () => { await B.load068('P1'); await T.go(F[68]); };
  // chosen by hand and typed; only chosen; only typed (the name the list opened on)
  for (const [how, start] of [['chosen and typed', async () => { await p.selectOption('#entryStudent', 'Kai Oduya'); await p.fill('#entryOutcome', 'x'); }], ['chosen', () => p.selectOption('#entryStudent', 'Kai Oduya')], ['typed', () => p.fill('#entryOutcome', 'x')], ['a reason', () => p.selectOption('#entryReason', 'Behavior')], ['a date', () => p.fill('#entryDate', day(3))]]) {
    await again(); await start(); await B.load068('P2'); await settle(p, 60); eq(await form(), ['Kai Oduya', 'Kai Oduya (not on this list)', 'Kai Oduya is not on this list. The contact is stored under this name.'], how + ': another tab loads and saves P2, the name stays');
    await p.fill('#entryOutcome', how); await p.click('#logEntryBtn'); await settle(p, 40); eq((await T.entries())[how], 'Kai Oduya', '... and the contact is stored under it');
    await p.fill('#entryOutcome', how + ' 2'); await p.click('#logEntryBtn'); await settle(p, 40); eq((await T.entries())[how + ' 2'], 'Kai Oduya', '... and so is the next one for the same student');
  }
  // nothing begun, nobody chosen: the first name of the list, as when the page opens
  await again(); await B.load068('P2'); await settle(p, 60); eq((await form())[0], 'Ada Byron', 'nothing begun: the list opens on its first name');
  await again(); await p.focus('#entryOutcome'); await B.load068('P2'); await settle(p, 60); eq((await form())[0], 'Kai Oduya', 'the caret is in the form already: the name stays');
  // the list was empty when the text was typed; a list that is empty now
  await p.evaluate(() => localStorage.removeItem('pcl_roster_v1')); await T.go(F[68]); await p.fill('#entryOutcome', 'no list yet'); await B.load068('P2'); await settle(p, 60); eq((await form())[0], '', 'typed before there was a list: nobody is picked'); const n = Object.keys(await T.entries()).length; await p.click('#logEntryBtn'); await settle(p, 40); eq(Object.keys(await T.entries()).length, n, '... and nothing is logged until somebody is');
  await again(); await p.selectOption('#entryStudent', 'Kai Oduya'); await q.fill('#rosterInput', ''); await q.click('#saveRosterBtn'); await settle(p, 60); eq((await form())[1], 'Kai Oduya (not on this list)', 'an empty list: the name stays');
  // this tab: the button that saves the list, with a contact begun and without one
  await again(); await p.selectOption('#entryStudent', 'Kai Oduya'); await p.fill('#entryOutcome', 'mine'); await T.load068('P2'); eq((await form())[0], 'Kai Oduya', 'the same tab, begun: the name stays'); await p.click('#logEntryBtn'); await settle(p, 40); eq((await T.entries()).mine, 'Kai Oduya', '... and the contact is stored under it'); await T.load068('P1'); await T.load068('P2'); eq((await form())[0], 'Ada Byron', 'the same tab, nothing begun: the first name');

  // moved to a new name in another tab
  await again(); await T.log068('Kai Oduya', 'before'); await T.rowRename('P1', 'Kai Oduya', 'Kai Odu'); await T.go(F[68]); await p.selectOption('#entryStudent', 'Kai Oduya'); await p.fill('#entryOutcome', 'during');
  await B.load068('P1', false); await B.pair068('Kai Oduya', 'same'); await settle(p, 80); eq(await form(), ['Kai Oduya', 'Kai Oduya (not on this list)', 'Kai Oduya’s contacts were moved to Kai Odu in another tab.'], 'moved in another tab: the name stays, and a line says so');
  if (SHOTS) for (const w of [1280, 360]) { await p.setViewportSize({ width: w, height: 900 }); await p.locator('#logForm').scrollIntoViewIfNeeded(); await p.locator('#logForm').screenshot({ path: `${SHOTS}/068-off-list-${w}.png` }); }
  for (const w of [360, 1280]) { await p.setViewportSize({ width: w, height: 900 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), w + ': no sideways scroll'); }
  eq((await a11yScan(p, { include: '#logForm' })).map(v => v.id), [], 'axe'); await p.click('#logEntryBtn'); await settle(p, 40); const e = await T.entries(); eq([e.before, e.during], ['Kai Odu', 'Kai Oduya'], '... and Log stores it under exactly that name');
  await p.selectOption('#entryStudent', 'Kai Odu'); eq(await form(), ['Kai Odu', 'Kai Odu', ''], 'another name chosen: the line goes');
  // ... and undone there
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('pcl_entries_v1')).filter(x => x.outcome !== 'during'); localStorage.setItem('pcl_entries_v1', JSON.stringify(l)); }); await T.rowRename('P1', 'Kai Odu', 'Kay Odu'); await T.go(F[68]); await p.selectOption('#entryStudent', 'Kai Odu'); await B.load068('P1', false); await B.pair068('Kai Odu', 'same'); await settle(p, 60); ok(/moved to Kay Odu in another tab/.test((await form())[2]), 'moved again'); await q.click('#leftUndo'); await settle(p, 80); eq(await form(), ['Kai Odu', 'Kai Odu', ''], 'undone there: the name is on the list and the line is gone');
  // moved, and undone, in this tab: the half-written contact goes along both times
  await T.go(F[68]); await p.selectOption('#entryStudent', 'Kai Odu'); await p.fill('#entryOutcome', 'here'); await T.pair068('Kai Odu', 'same'); eq((await form())[0], 'Kay Odu', 'moved in this tab: the form goes along'); await p.click('#leftUndo'); await settle(p, 40); eq((await form()).slice(0, 2), ['Kai Odu', 'Kai Odu'], '... and back with Undo');
  await p.click('#entryRows [data-delete]'); await settle(p, 40);

  // an edit is about one contact: it stays with its student, or goes where the contact went
  await p.evaluate(k => k.forEach(x => localStorage.removeItem(x)), ['pcl_roster_v1', 'pcl_entries_v1', 'pcl_idnames_v1']); await T.rowRename('P1', 'Kay Odu', 'Kai Oduya'); await T.load068('P1'); await T.log068('Kai Oduya', 'one'); const edit = () => p.locator('#entryRows tr', { hasText: 'one' }).locator('[data-edit]').click();
  await edit(); await B.go(F[68]); await B.load068('P2'); await settle(p, 60); eq((await form())[0], 'Kai Oduya', 'Edit, and another class in the other tab: still this student'); await p.fill('#entryOutcome', 'one b'); await p.click('#logEntryBtn'); await settle(p, 40); eq(await T.entries(), { 'one b': 'Kai Oduya' }, '... and saved so');
  for (const deaf of [false, true]) {
    await T.load068('P1'); await T.rowRename('P1', deaf ? 'Kai Odu' : 'Kai Oduya', deaf ? 'Kay Odu' : 'Kai Odu'); const to = deaf ? 'Kay Odu' : 'Kai Odu'; await T.go(F[68]); await T.deaf(deaf); await T.go(F[68]); await edit(); await B.load068('P1', false); await q.locator('#leftNote [data-pair="same"]').first().click(); await settle(p, 60);
    if (!deaf) eq([(await form())[0], /moved to Kai Odu in another tab/.test((await form())[2])], ['Kai Odu', true], 'Edit, and the contact moved in the other tab: the edit is about its new name, and says so'); await p.fill('#entryOutcome', deaf ? 'one d' : 'one c'); await p.click('#logEntryBtn'); await settle(p, 40); eq(await T.entries(), { [deaf ? 'one d' : 'one c']: to }, (deaf ? 'no event: ' : '') + 'an edit in which no student was chosen does not take the contact back to the old name');
  }
  await T.deaf(false); await T.go(F[68]);

  // everything else that is drawn again: the guardian boxes, the filters, the list of names
  await p.evaluate(k => k.forEach(x => localStorage.removeItem(x)), ['pcl_roster_v1', 'pcl_entries_v1', 'pcl_idnames_v1', 'pcl_guardians_v1']); await T.rowRename('P1', 'Kay Odu', 'Kai Oduya'); await T.load068('P1'); await T.log068('Zoe Ek', 'z'); await T.go(F[68]);
  const G = '[data-guardian-for="Kai Oduya"]'; await p.click(G + ' summary'); await p.focus(G + ' [data-g-name]'); await p.keyboard.type('Mr. Od'); await p.evaluate(() => { document.getElementById('rosterSort').value = 'fewest'; document.getElementById('filterStudent').value = 'zoe'; document.getElementById('filterMethod').value = 'Phone call'; document.getElementById('filterReason').value = 'Attendance'; document.getElementById('filterClass').value = 'P1'; document.getElementById('filterFrom').value = '2026-01-02'; document.getElementById('filterTo').value = '2027-01-02'; document.getElementById('rosterInput').value = 'Half a na'; });
  const others = () => p.evaluate(() => ['rosterSort', 'filterStudent', 'filterMethod', 'filterReason', 'filterClass', 'filterFrom', 'filterTo', 'rosterInput'].map(i => document.getElementById(i).value)), was = await others(); await B.load068('P2'); await settle(p, 80);
  eq([await others(), await p.evaluate(() => document.activeElement.value), await p.innerText(G + ' >> xpath=.. >> css=span >> nth=0').catch(() => '')], [was, 'Mr. Od', 'Kai Oduya (not on this list)'], 'the guardian who is being typed for a student who is off the list now, the filters, the sorting and the names stay'); await p.keyboard.type('uya'); await p.click('#entryOutcome'); await settle(p, 40);
  eq((await T.read('pcl_guardians_v1')).byName, { 'Kai Oduya': { guardian: 'Mr. Oduya', prefer: '' } }, '... and the guardian is stored under that student'); await B.log068('Ada Byron', 'more'); await settle(p, 60); eq(await p.locator(G).count(), 0, '... whose row then goes');
  await B.close();
});

await block('half written 123', async T => {
  const p = T.page; await T.newClass('P1', ['Ada Byron', 'Kai Oduya', 'Zoe Ek']); await T.newClass('P2', ['Bea Cole', 'Cy Dunn']); await T.add123('P1'); await p.selectOption('#rosterSelect', 'P2'); await p.click('#addSectionBtn'); await T.mark123('P1', 'Kai Oduya', 0, 1); const B = await T.tab(), q = B.page; await B.go(F[123]);
  const tile = (g, n) => g.locator('.tile', { hasText: n }).locator('.who');
  // the student of the summary: gone, and another child under the same id
  await p.click('#tabPrint'); await p.check('#modeStudent'); await p.selectOption('#summaryStudent', { label: 'Kai Oduya' }); await tile(q, 'Ada Byron').click(); await settle(p, 60); eq(await p.evaluate(() => document.getElementById('summaryStudent').selectedOptions[0].textContent), 'Kai Oduya', 'a mark in the other tab: the summary is still about Kai');
  await T.tab().then(async H => { await H.rowRename('P1', 'Kai Oduya', 'Nia Cole'); await H.close(); }); await B.sync123('P1'); await settle(p, 80); eq(await p.evaluate(() => [document.getElementById('summaryStudent').value, document.getElementById('summaryStudent').selectedOptions[0].textContent]), ['', 'Choose a student'], "Kai's row is Nia's now: nobody is chosen, not Nia and not the first name"); await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; }); await p.click('#printBtn'); eq([await p.evaluate(() => window.__printed), await p.innerText('#status')], [0, 'Pick a student first.'], '... and nothing is printed');
  // the space bar marks who has the focus
  await T.go(F[123]); await B.go(F[123]); await tile(p, 'Nia Cole').focus(); const was = JSON.stringify((await T.read('alc_v1')).sections.P1.days); await T.tab().then(async H => { await H.rowRename('P1', 'Nia Cole', 'Mia Vale'); await H.close(); }); await tile(q, 'Nia Cole').click(); await B.sync123('P1'); await tile(q, 'Nia Cole').click(); await settle(p, 60); const s0 = JSON.stringify((await T.read('alc_v1')).sections.P1.days); await p.keyboard.press('Space'); await settle(p, 40); eq(JSON.stringify((await T.read('alc_v1')).sections.P1.days), s0, "the focus was on Nia's tile, whose id is Mia's now: the space bar marks nobody"); void was;
  // the class that is open is removed in the other tab
  await T.go(F[123]); await p.selectOption('#sectionSelect', 'P1'); await p.fill('#dateInput', day(2)); await p.dispatchEvent('#dateInput', 'change'); await tile(q, 'Zoe Ek').click(); await settle(p, 60); eq(await p.inputValue('#dateInput'), day(2), 'the day stays'); await B.go(F[123]); await q.selectOption('#sectionSelect', 'P1'); await q.click('#removeSectionBtn'); await settle(p, 60);
  eq([await p.inputValue('#sectionSelect'), await p.locator('.tile').count(), await p.isDisabled('#allPresentBtn'), await p.innerText('#status')], ['', 0, true, 'P1 was removed in another tab. Choose a class.'], 'the open class is removed elsewhere: no other class is opened in its place'); await tile(q, 'Bea Cole').click(); await settle(p, 40); eq([await p.inputValue('#sectionSelect'), await p.locator('.tile').count()], ['', 0], '... nor with the next event'); await p.selectOption('#sectionSelect', 'P2'); eq([await p.locator('.tile').count(), await p.isDisabled('#syncBtn'), await p.isDisabled('#removeSectionBtn'), await p.innerText('#status'), await p.locator('#sectionSelect option').count()], [2, false, false, '', 1], '... until one is chosen, and then everything is as usual');
  await B.close();
});

await block('half written 124', async T => {
  const p = T.page, box = k => p.locator(`[data-f="${k}"]`); await T.newClass('P1', ['Ada Byron', 'Kai Oduya', 'Zoe Ek']); await T.newClass('P2', ['Bea Cole']); await T.add124('P2'); await T.use124('P2', 'P2'); await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Ada Byron', 'Essay'); await T.mark124('P1', 'Ada Byron', 'Quiz'); const B = await T.tab(), q = B.page; await B.open124(); await q.selectOption('#sectionSelect', 'P1');
  // what is typed and not entered: the names, a title, the new assignment, the class, the teacher, the feed
  await p.fill('#namesBox', 'Ada Byron\nHalf Ty'); await p.fill('#newSection', 'Per'); await p.fill('#newTitle', 'Map'); await p.fill('#newDue', '2026-12-30'); await p.selectOption('#rosterSelect', 'P2'); await p.evaluate(() => { document.getElementById('teacherName').value = 'Ms. V'; document.getElementById('feedMethod').value = 'Phone call'; document.getElementById('feedInitials').value = 'MV'; document.getElementById('sortSel').value = 'name'; document.getElementById('twoPlus').checked = true; });
  const all = () => p.evaluate(() => ['namesBox', 'newSection', 'newTitle', 'newDue', 'rosterSelect', 'teacherName', 'feedMethod', 'feedInitials', 'sortSel', 'twoPlus'].map(i => { const e = document.getElementById(i); return e.type === 'checkbox' ? e.checked : e.value; })), was = await all(); await B.mark124('P1', 'Kai Oduya', 'Essay'); await settle(p, 60); eq(await all(), was, 'everything typed or chosen stays when the other tab marks');
  // a due date typed by hand, half of it before the other tab writes
  await box('due|a1').focus(); await p.keyboard.type('1231'); await B.mark124('P1', 'Zoe Ek', 'Essay'); await settle(p, 60); await p.keyboard.type('2026'); await p.keyboard.press('Tab'); await settle(p, 60); eq((await T.read('mwt_v1')).sections.P1.assignments[0].due, '2026-12-31', 'a due date typed around a mark of the other tab'); eq(await p.evaluate(() => [...document.querySelectorAll('#gridBody tr')].map(t => t.querySelector('.cell').textContent).join('')), 'MMM', '... whose mark is shown');
  await box('due|a1').focus(); await p.keyboard.press('Backspace'); await p.click('#newTitle'); await settle(p, 40); eq([(await T.read('mwt_v1')).sections.P1.assignments[0].due, await box('due|a1').inputValue()], ['2026-12-31', '2026-12-31'], 'half a date left behind: the one that is stored stays');
  // a title typed for an assignment whose id is another one's by now
  await box('title|a2').focus(); await p.keyboard.press('End'); await p.keyboard.type(' on whales'); await q.click('[aria-label="Remove Quiz"]'); await q.fill('#newTitle', 'Lab'); await q.click('#addABtn'); await settle(p, 80); eq([await box('title|a2').inputValue(), await p.innerText('#msg')], ['Lab', 'Not entered, because the assignment was changed or removed in another tab: Quiz on whales (for Quiz).'], 'the title typed for Quiz does not go into the box of Lab, which has its id now'); await p.click('#newTitle'); await settle(p, 40); eq((await T.read('mwt_v1')).sections.P1.assignments.map(a => a.title), ['Essay', 'Lab'], '... nor into the store');
  // ... nor when the other tab gave the assignment another title
  await box('title|a2').focus(); await p.keyboard.press('End'); await p.keyboard.type(' report'); await q.fill('#at-a2', 'Lab 2'); await q.press('#at-a2', 'Tab'); await settle(p, 80); eq([await box('title|a2').inputValue(), await p.innerText('#msg')], ['Lab 2', 'Not entered, because the assignment was changed or removed in another tab: Lab report (for Lab).'], 'a title typed for one that has another title by now'); await q.fill('#at-a2', 'Lab'); await q.press('#at-a2', 'Tab'); await settle(p, 60);
  // the space bar marks the cell that has the focus
  await p.locator('.cell[data-aid="a2"]').first().focus(); await q.click('[aria-label="Remove Lab"]'); await q.fill('#newTitle', 'Map'); await q.click('#addABtn'); await settle(p, 80); await p.keyboard.press('Space'); await settle(p, 40); eq((await T.read('mwt_v1')).sections.P1.cells.a2, undefined, 'the focus was under Lab, whose id is Map now: the space bar marks nothing');
  // the open class is removed elsewhere
  await p.fill('#namesBox', 'Typed for P1'); await p.fill('#newTitle', 'For P1'); await q.click('#removeSectionBtn'); await settle(p, 80); eq([await p.inputValue('#sectionSelect'), await p.isDisabled('#addABtn'), await p.isDisabled('#useNamesBtn'), await p.inputValue('#namesBox'), await p.inputValue('#newTitle'), await p.innerText('#msg'), await p.innerText('#gridEmpty')], ['', true, true, 'Typed for P1', 'For P1', 'P1 was removed in another tab. Choose a class.', 'Choose a class.'], 'the open class is removed elsewhere: no other class is opened in its place, and the typed text is still there');
  await p.fill('#teacherName', 'Ms. Vale').catch(() => {}); await B.mark124('P2', 'Bea Cole', 'Zoo'); await settle(p, 60); eq(await p.inputValue('#sectionSelect'), '', '... nor with the next event'); await p.selectOption('#sectionSelect', 'P2'); eq([await p.locator('#gridBody tr').count(), await p.innerText('#msg'), await p.isDisabled('#addABtn'), await p.locator('#sectionSelect option').count()], [1, '', false, 1], '... until one is chosen, and then everything is as usual'); await B.close();
});

/* Every change that is held while the browser refuses to write: entered with writes refused, two more presses, writes allowed,
   one press: all of it is stored, or it was refused at once. Nobody else is there, so no message may blame another tab. */
await block('storage full 124', async T => {
  const p = T.page, said = []; await T.newClass('P1', ['Ada Byron', 'Kai Oduya', 'Zoe Ek']); const S = async () => (await T.read('mwt_v1')).sections.P1, hear = async () => { said.push(await p.innerText('#msg'), await p.innerText('#gridSaid')); }, cell = (n, k = 0) => p.locator('#gridBody tr', { hasText: n }).locator('.cell').nth(k), title = (i, v) => p.locator('#aList input[type=text]').nth(i).fill(v).then(() => p.locator('#aList input[type=text]').nth(i).press('Tab')), due = (i, v) => p.locator('#aList input[type=date]').nth(i).fill(v).then(() => p.locator('#aList input[type=date]').nth(i).press('Tab'));
  const run = async (label, steps, want) => {
    await T.go(F[124]); await p.evaluate(() => localStorage.removeItem('mwt_v1')); await T.go(F[124]); await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Ada Byron', 'Essay'); await T.mark124('P1', 'Ada Byron', 'Quiz'); await refuse(p, true); const n = said.length;
    for (const f of steps) { await f(); await settle(p, 40); await hear(); } await refuse(p, false); await cell('Zoe Ek', 1).click(); await settle(p, 40); await hear(); const s = await S(), id = Object.fromEntries(s.students.map(x => [x.id, x.name.split(' ')[0]]));
    eq(s.assignments.map(a => `${a.title}${a.due ? '@' + a.due : ''}: ${Object.entries(s.cells[a.id] || {}).map(([k, v]) => id[k] + v).sort().join(' ')}`), want, 'full, then ' + label); eq(said.slice(n).filter(t => NOBODY.test(t)), [], '... and nobody else is blamed'); };
  const kai = () => cell('Kai Oduya').click();
  await run('a title and two marks', [() => title(0, 'Essay two'), kai, () => cell('Kai Oduya', 1).click()], ['Essay two: AdaM KaiM', 'Quiz: AdaM KaiM ZoeM']);
  await run('a mark, a title, a mark', [kai, () => title(0, 'Essay two'), () => cell('Zoe Ek').click()], ['Essay two: AdaM KaiM ZoeM', 'Quiz: AdaM ZoeM']);
  await run('two titles and a due date of one assignment', [() => title(0, 'Essay two'), () => title(0, 'Essay three'), () => due(0, '2026-12-30')], ['Essay three@2026-12-30: AdaM', 'Quiz: AdaM ZoeM']);
  await run('a due date, a title, a mark, another due date', [() => due(0, '2026-12-30'), () => title(0, 'E'), kai, () => due(0, '2026-12-29'), () => title(1, 'Q')], ['E@2026-12-29: AdaM KaiM', 'Q: AdaM ZoeM']);
  await run('a title with double spaces', [() => title(0, '  Essay   two '), kai, kai], ['Essay two: AdaM KaiL', 'Quiz: AdaM ZoeM']);
  let words = '';
  await run('an assignment added: refused at once', [async () => { await p.fill('#newTitle', 'Map'); await p.click('#addABtn'); words = await p.innerText('#msg') + '|' + await p.inputValue('#newTitle'); }, kai, () => title(0, 'E')], ['E: AdaM KaiM', 'Quiz: AdaM ZoeM']); eq(words, 'The browser could not save this (its storage is full), so nothing was changed.|Map', '... with what was typed still there');
  await run('one removed: refused at once', [async () => { await kai(); await p.click('[aria-label="Remove Quiz"]'); words = await p.innerText('#msg'); }, () => title(0, 'E'), () => title(1, 'Q')], ['E: AdaM KaiM', 'Q: AdaM ZoeM']); ok(/could not save/.test(words), words);
  await run('the class removed: refused at once', [async () => { await title(0, 'E'); await p.click('#removeSectionBtn'); words = await p.innerText('#msg'); }, kai, kai], ['E: AdaM KaiL', 'Quiz: AdaM ZoeM']); ok(/could not save/.test(words), words);
  // a class, and the teacher's name
  await refuse(p, true); await p.fill('#newSection', 'P7'); await p.click('#addSectionBtn'); await p.click('#listTab'); await p.fill('#teacherName', 'Ms. Vale'); await p.press('#teacherName', 'Tab'); await p.click('#gridTab'); await p.selectOption('#sectionSelect', 'P1'); await refuse(p, false); await kai(); const d = await T.read('mwt_v1'); eq([Object.keys(d.sections), d.teacher], [['P1', 'P7'], 'Ms. Vale'], "a class and the teacher's name");
  // another tab really did change the same thing meanwhile: said, with what it was
  const B = await T.tab(); await B.open124(); await B.page.selectOption('#sectionSelect', 'P1'); await refuse(p, true); await title(0, 'Mine'); await B.page.locator('#aList input[type=text]').first().fill('Theirs'); await B.page.locator('#aList input[type=text]').first().press('Tab'); await settle(p, 80); ok(/^Not kept, because somebody changed the same thing in another tab before it could be saved: the title Mine \(for E\)/.test(await p.innerText('#msg')), 'a title that lost to another tab: ' + await p.innerText('#msg')); await refuse(p, false); await kai(); eq((await S()).assignments[0].title, 'Theirs', '... which stays');
  // the document was read again and the grid was not drawn: a tap is about the title that is on the screen
  await B.deaf(true); await B.go(F[124]); await B.open124(); await B.page.selectOption('#sectionSelect', 'P1'); await refuse(B.page, true); await B.page.locator('#gridBody tr', { hasText: 'Zoe Ek' }).locator('.cell').nth(1).click(); await title(0, 'Another one'); await B.page.selectOption('#rosterSelect', 'P1'); await B.page.click('#useRosterBtn'); await settle(B.page, 40); eq(await B.page.innerText('th[data-a] .a-title >> nth=0'), 'Theirs', '(the old title is still on the screen)'); await refuse(B.page, false); const before = JSON.stringify((await S()).cells.a1); await B.page.locator('#gridBody tr', { hasText: 'Zoe Ek' }).locator('.cell').first().click(); await settle(B.page, 40); eq([JSON.stringify((await S()).cells.a1), await B.page.innerText('#gridSaid')], [before, 'Something changed in another tab, so nothing was done here. Please look again.'], 'a tap under a title that has changed marks nothing'); await B.close();
});

await block('storage full 123', async T => {
  const p = T.page, who = n => p.locator('.tile', { hasText: n }).locator('.who'), eat = (n, k) => p.locator('.tile', { hasText: n }).locator('.lunch button', { hasText: k }).click(); await T.newClass('P1', P1); await T.newClass('P2', ['Bea Cole', 'Cy Dunn']); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1, 2); const said = [], hear = async () => { said.push(await p.innerText('#status')); };
  await p.click('#todayBtn'); await refuse(p, true); const steps = [() => who('Ada Byron').click(), () => who('Ada Byron').click(), () => eat('Kai Oduya', 'Hot'), () => p.click('#allPresentBtn'), () => who('Zoe Ek').click(), () => p.click('#prevDayBtn'), () => who('Tom Ek').click()]; for (const f of steps) { await f(); await settle(p, 25); await hear(); }
  await p.selectOption('#rosterSelect', 'P2'); await p.click('#addSectionBtn'); await hear(); ok(/storage is full/.test(said.at(-1)), 'a class added: refused at once: ' + said.at(-1)); eq(await p.inputValue('#sectionSelect'), 'P1', '... and the class that was open still is'); await p.click('#removeSectionBtn'); await hear(); ok(/could not save/.test(said.at(-1)), 'the class removed: refused at once: ' + said.at(-1)); eq([await p.inputValue('#sectionSelect'), await p.locator('.tile').count()], ['P1', 4], '... and it is still there'); await p.click('#syncBtn'); await hear(); ok(/storage is full/.test(said.at(-1)), 'update from roster: ' + said.at(-1));
  await refuse(p, false); await who('Kai Oduya').click(); const s = (await T.read('alc_v1')).sections.P1, of = d => Object.fromEntries(s.students.map(x => [x.name.split(' ')[0], (s.days[d]?.a[x.id] || '') + (s.days[d]?.l[x.id] || '')])); eq([of(day(0)), of(day(1))], [{ Ada: 'A', Kai: 'Phot', Zoe: 'A', Tom: 'P' }, { Ada: 'A', Kai: 'P', Zoe: '', Tom: 'P' }], 'full, then marks, a lunch, All present and another day: all of it is stored with the next mark'); eq(said.filter(t => NOBODY.test(t)), [], '... and nobody else is blamed');
});

await block('storage full 068', async T => {
  const p = T.page, said = [], hear = async () => { said.push(await p.innerText('#toast'), await p.innerText('#leftSaid'), await p.innerText('#formSaid').catch(() => '')); }; await T.newClass('P1', ['Kai Oduya', 'Zoe Ek']); await T.load068('P1'); for (const x of ['a', 'b', 'c']) await T.log068('Zoe Ek', x); const row = x => p.locator('#entryRows tr', { has: p.locator('td:nth-child(5)', { hasText: x }) });
  await refuse(p, true); await T.log068('Kai Oduya', 'new'); await hear(); ok(/^Not saved/.test(await p.innerText('#toast')), 'a contact: said at once'); await row('a').locator('[data-edit]').click(); await p.fill('#entryOutcome', 'a two'); await p.click('#logEntryBtn'); await hear(); await row('b').locator('[data-delete]').click(); await hear(); await row('new').locator('[data-edit]').click(); await p.fill('#entryOutcome', 'new two'); await p.click('#logEntryBtn'); await hear();
  await p.click('[data-guardian-for="Kai Oduya"] summary'); await p.fill('[data-guardian-for="Kai Oduya"] [data-g-name]', 'Mr. Oduya'); await p.press('[data-guardian-for="Kai Oduya"] [data-g-name]', 'Tab'); await p.selectOption('[data-guardian-for="Kai Oduya"] [data-g-prefer]', 'Email'); await hear(); await p.fill('#rosterInput', 'Kai Oduya\nZoe Ek\nTom Ro'); await p.click('#saveRosterBtn'); await hear(); ok(/^Not saved/.test(await p.innerText('#leftSaid')), 'the list of names: said at once');
  await refuse(p, false); await T.log068('Zoe Ek', 'after'); eq([await T.entries(), (await T.read('pcl_guardians_v1'))?.byName, await T.read('pcl_roster_v1')], [{ 'a two': 'Zoe Ek', c: 'Zoe Ek', 'new two': 'Kai Oduya', after: 'Zoe Ek' }, { 'Kai Oduya': { guardian: 'Mr. Oduya', prefer: 'Email' } }, ['Kai Oduya', 'Zoe Ek', 'Tom Ro']], 'full, then a contact, two edits, a delete, a guardian and the list: all of it is stored with the next contact'); eq(said.filter(t => NOBODY.test(t)), [], '... and nobody else is blamed');
});

/* ---- random terms ---- */
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const st = { chains: 0, steps: 0, records: 0, moves: 0, conflicts: 0, undone: 0, late: 0, again: 0, kept: 0, refused: 0 };
const NAMES = ['Jon Ek', 'John Ek', 'Ada Byron', 'Ada King', 'Kai Oduya', 'Kay Oduya', 'Zoe Lind', 'Bea Cole', 'Cy Dunn', 'Nia Cole', 'Mia Cole', 'Tú Le'];
/* The ledger: the class as rows { name, kept, a: { slot: mark }, l: { slot: lunch } }, changed here by what the teacher pressed and answered, never read from the tool. */
async function chain(seed, n) {
  const r = rng(seed * 7919 + n), pick = a => a[Math.floor(r() * a.length)], T = await teacher(browser, BASE), log = [], V = n === 123 ? ['', 'P', 'A', 'T', 'E'] : ['', 'M', 'L', 'E'];
  const key = n === 123 ? 'alc_v1' : 'mwt_v1', deaf = r() < 0.35, away = m => n === 123 && (m === 'A' || m === 'E'); let rows, undo = null, stop = false;
  const bad = m => { if (!stop) ok(false, `seed ${seed}, ${n}${deaf ? ', deaf' : ''}: ${m} | ${log.slice(-12).join('; ')}`); stop = true; };
  const clone = x => JSON.parse(JSON.stringify(x)), hub = [];
  const stored = async () => { const s = (await T.read(key)).sections.P1; return s.students.map(x => { const o = { name: x.name, kept: !!x.kept, a: {}, l: {} }; if (n === 123) Object.keys(s.days).sort().forEach(d => { if (s.days[d].a[x.id]) o.a[d] = s.days[d].a[x.id]; if (s.days[d].l[x.id]) o.l[d] = s.days[d].l[x.id]; }); else s.assignments.forEach(a => { const m = (s.cells[a.id] || {})[x.id]; if (m) o.a[a.title] = m; }); return o; }); };
  const norm = l => JSON.stringify(l.map(x => [x.name, x.kept, Object.entries(x.a).sort(), Object.entries(x.l).sort()]).sort());
  const check = async why => { const s = await stored(); st.steps++; if (norm(s) !== norm(rows)) bad(`${why}: stored ${norm(s)} ledger ${norm(rows)}`); };
  const face = async g => { const l = await g.page.evaluate(n => (n === 123 ? [...document.querySelectorAll('.tile')].map(t => [t.querySelector('.nm').firstChild.textContent, t.querySelector('.chip').textContent.replace('·', ''), t.querySelector('.lunch [aria-pressed="true"]')?.textContent || '']) : [...document.querySelectorAll('#gridBody tr')].map(t => [t.querySelector('th').firstChild.textContent, [...t.querySelectorAll('.cell')].map(c => c.textContent)])), n); return JSON.stringify(l.sort()); };
  try {
    const names = []; while (names.length < 4) { const x = pick(NAMES); if (!names.includes(x)) names.push(x); } hub.push(...names); rows = names.map(name => ({ name, kept: false, a: {}, l: {} })); await T.newClass('P1', names);
    const SLOTS = n === 123 ? [0, 1, 2, 3].map(day) : ['Essay', 'Quiz', 'Lab', 'Map'];
    if (n === 123) await T.add123('P1'); else { await T.add124('P1'); await T.use124('P1', 'P1'); for (const s of SLOTS) { await T.page.fill('#newTitle', s); await T.page.click('#addABtn'); await settle(T.page, 20); } }
    const H = await T.tab(), tabs = [T, await T.tab()], ready = async g => { await g.go(n === 123 ? F[123] : F[124]); }; for (const g of tabs) { await ready(g); if (deaf) { await g.deaf(true); await ready(g); } } await H.go('006-class-roster-hub.html');
    const at = async (g, slot) => { if (n === 123 && await g.page.inputValue('#dateInput') !== slot) { await g.page.fill('#dateInput', slot); await g.page.dispatchEvent('#dateInput', 'change'); await settle(g.page, 15); } };
    const row = (g, name) => g.page.locator(n === 123 ? `.tile:has([aria-label^="Lunch for ${name}"])` : `#gridBody tr:has(.cell[aria-label^="${name},"])`).first();
    /* a tab that hears nothing can show somebody who has moved or gone: then the press does nothing, and says so */
    const refused = async g => { const no = /nothing was (marked|done)/.test(await g.page.innerText(n === 123 ? '#status' : '#gridSaid')); if (no) { st.refused++; log.push('refused'); if (!deaf) bad('refused'); } return no; };
    const mark = async (g, name, slot) => {
      const x = rows.find(y => y.name === name); await at(g, slot); const w = row(g, name); if (!await w.count()) { if (!deaf) bad('no row for ' + name); return; }
      const cell = n === 123 ? w.locator('.who') : w.locator('.cell').nth(SLOTS.indexOf(slot)), was = (await (n === 123 ? w.locator('.chip') : cell).innerText()).replace('·', ''), next = V[(V.indexOf(was) + 1) % V.length];
      log.push(`${g === T ? 'A' : 'B'} ${name} ${slot} ${was}>${next}`); if (!deaf && was !== (x.a[slot] || '')) bad(`the tab shows ${was} for ${name}, the ledger has ${x.a[slot] || 'nothing'}`);
      await cell.click(); if (await refused(g)) return; const b4 = norm(rows); if (next) { x.a[slot] = next; st.records++; } else delete x.a[slot]; if (away(next)) delete x.l[slot];
      if (norm(rows) !== b4) undo = null;      // a deaf tab can mark what is marked so already: nothing is written then, and Undo still stands
    };
    const eat = async (g, name, slot) => { const x = rows.find(y => y.name === name); await at(g, slot); const k = pick(['Hot', 'Cold', 'Bag']), b = row(g, name).locator('.lunch button', { hasText: k }); if (!await b.count() || await b.isDisabled()) return; const on = await b.getAttribute('aria-pressed') === 'true'; log.push(`${g === T ? 'A' : 'B'} ${name} ${slot} ${k}`); await b.click(); if (await refused(g)) return; if (away(x.a[slot])) bad('a lunch on a day marked absent'); const b4 = norm(rows); if (on) delete x.l[slot]; else x.l[slot] = k.toLowerCase(); if (norm(rows) !== b4) undo = null; };
    const update = async g => {                       // the teacher keeps everybody apart, in a hurry
      await g.page.bringToFront(); if (n === 123) await g.page.click('#syncBtn'); else { await g.open124(); await g.page.selectOption('#rosterSelect', 'P1'); await g.page.click('#useRosterBtn'); } await settle(g.page, 30);
      if (await g.page.$('#leaveAsk[open]')) await g.page.click('#leaveAsk [data-answer="keep"]'); await settle(g.page, 30); undo = null;
      const old = rows.filter(x => !x.kept), now = hub.map((name, i) => { const x = old[i]; return x && x.name === name ? x : { name, kept: false, a: {}, l: {} }; }); const left = old.filter(x => !now.includes(x) && (Object.keys(x.a).length || Object.keys(x.l).length)); left.forEach(x => { x.kept = true; st.kept++; }); rows = now.concat(rows.filter(x => x.kept && !left.includes(x)), left);
    };
    const rename = async () => { const i = Math.floor(r() * hub.length), free = NAMES.filter(x => !hub.includes(x) && !rows.some(y => y.name === x)); if (!free.length) return; const to = pick(free); log.push(`006 ${hub[i]}>${to}`); await H.page.bringToFront(); await H.rowRename('P1', hub[i], to); hub[i] = to; const g = pick(tabs); log.push('update, keep apart'); await update(g); };
    const join = async g => {
      const from = pick(rows.filter(x => x.kept).concat(rows.some(x => x.kept) ? [] : [null])); if (!from) return; await g.page.bringToFront(); const w = row(g, from.name); if (!await w.count()) return; const b = w.locator(n === 123 ? '.sameas' : 'th button:nth-of-type(2)'); if (!await b.count()) return;
      await b.click(); await settle(g.page, 25);
      for (let round = 0; round < 3; round++) {
        if (!await g.page.$('#leaveAsk[open]')) { if (Object.keys(from.a).length + Object.keys(from.l).length) bad('no dialog for ' + from.name); return; }
        const opts = await g.page.$$eval('#leaveAskPick option', x => x.map(o => o.textContent).slice(1)), here = rows.filter(x => !x.kept).map(x => x.name); if (JSON.stringify(opts.slice().sort()) !== JSON.stringify(here.slice().sort())) bad(`the list has ${opts}, the class ${here}`);
        const to = (name => rows.find(x => !x.kept && x.name === name))(pick(opts)); await g.page.selectOption('#leaveAskPick', { label: to.name }); let other = false; const tick = g.page.locator('#leaveAsk input[type=checkbox]'); if (await tick.isVisible() && r() < 0.4) { await tick.check(); other = true; }
        /* what must happen, worked out here */
        const res = { a: { ...to.a }, l: { ...to.l } }; let moved = 0, gone = 0; for (const k of ['a', 'l']) for (const s in from[k]) { if (s in to[k]) { gone++; if (!other) continue; } res[k][s] = from[k][s]; moved++; } for (const s in res.l) if (away(res.a[s])) { if (s in from.l && (other || !(s in to.l))) moved--; delete res.l[s]; gone++; }
        const txt = await g.page.innerText('#leaveAsk [data-answer="move"]'), num = t => (t.match(/\d+/g) || []).reduce((x, y) => x + +y, 0), [m, x] = /^Remove/.test(txt) ? ['', txt] : txt.split(', remove'), said = [num((m || '').split(' to ')[0]), num((x || '').split(' of ')[0])]; if (said[0] !== moved || said[1] !== gone) bad(`"${txt}" but the ledger says ${moved} moved, ${gone} removed`);
        if (gone) st.conflicts++; let late = '';
        if (r() < 0.3) { const o = tabs.find(y => y !== g), z = pick(rows); await o.page.bringToFront(); const b4 = norm([from, to]); await mark(o, z.name, pick(SLOTS)); await settle(g.page, 40); await g.page.bringToFront(); if (norm([from, to]) !== b4) late = 'touched'; st.late++; }
        const a = pick(['move', 'move', 'move', 'cancel', 'Escape']); log.push(`${g === T ? 'A' : 'B'} ${from.name} same as ${to.name}${other ? ', his stay' : ''} ${late}=>${a}`); if (a === 'Escape') await g.page.keyboard.press('Escape'); else await g.page.click(`#leaveAsk [data-answer="${a}"]`); await settle(g.page, 30); if (a !== 'move') return;
        if (late) { st.again++; if (!await g.page.$('#leaveAsk[open]')) { bad('not asked again'); return; } await check('asked again'); if (stop) return; if (!Object.keys(from.a).length && !Object.keys(from.l).length) return; continue; }
        const before = clone(rows); to.a = res.a; to.l = res.l; rows = rows.filter(y => y !== from); undo = { g, before }; st.moves++; return;
      }
      if (await g.page.$('#leaveAsk[open]')) await g.page.keyboard.press('Escape');
    };
    for (let i = 0; i < 22 && !stop; i++) {
      const g = pick(tabs), what = pick(['mark', 'mark', 'mark', 'mark', 'eat', 'rename', 'rename', 'join', 'join', 'join', 'join', 'undo', 'undo', 'undo', 'all', 'reload']); await g.page.bringToFront();
      if (what === 'mark') await mark(g, pick(rows).name, pick(SLOTS));
      if (what === 'eat' && n === 123) await eat(g, pick(rows).name, pick(SLOTS));
      if (what === 'rename') await rename();
      if (what === 'join') { await join(g); if (await g.page.$('#leaveAsk[open]')) await g.page.keyboard.press('Escape'); }
      if (what === 'undo') { const on = []; for (const y of tabs) if (await y.page.isVisible('#undoBtn')) on.push(y); if (!deaf && JSON.stringify(on.map(y => tabs.indexOf(y))) !== JSON.stringify(undo ? [tabs.indexOf(undo.g)] : [])) bad(`Undo stands in ${on.length} tabs, the ledger ${undo ? 'has' : 'has no'} move to undo`); if (on.length) { await on[0].page.bringToFront(); await on[0].page.click('#undoBtn'); await settle(on[0].page, 30); log.push('undo'); if (undo && undo.g === on[0]) { rows = undo.before; st.undone++; } undo = null; } }
      if (what === 'all' && n === 123) { const s = pick(SLOTS); await at(g, s); log.push(`all present ${s}`); const b4 = norm(rows), flags = (await T.read('crh_flags_v1'))?.flags || {}, ids = Object.fromEntries((await T.read('crh_students_v1')).rosters.P1.students.map(x => [x.name, x.id])); await g.page.click('#allPresentBtn'); rows.forEach(x => { if (!x.kept && !x.a[s] && !(s === day(0) && flags[ids[x.name]]?.absent === day(0))) { x.a[s] = 'P'; st.records++; } }); undo = null; void b4; }
      if (what === 'reload') { await ready(g); if (undo && undo.g === g) undo = null; }
      await settle(g.page, 25); await check(what);
      if (!deaf && !stop) { if (n === 123) for (const y of tabs) await at(y, SLOTS[0]); await settle(tabs[1].page, 30); const [a, b] = [await face(tabs[0]), await face(tabs[1])]; if (a !== b) bad(`${what}: the tabs show different things: ${a} / ${b}`); }
    }
    for (const g of [H, ...tabs]) if (g.errors.length) bad('page error ' + g.errors[0]);
    st.chains++;
  } catch (e) { bad('threw ' + String(e.stack).split('\n').slice(0, 4).join(' ').slice(0, 500)); }
  if (!stop) passed++;
  await T.end();
}
if (!ONLY || 'random terms'.includes(ONLY)) {
  const N = +process.env.SEEDS || 4, first = +process.env.FIRST || 1, jobs = []; for (let s = first; s < first + N; s++) jobs.push([s, s % 2 ? 123 : 124]);
  await Promise.all(Array.from({ length: Math.min(+process.env.PAR || 2, N) }, async () => { while (jobs.length && failed < 12) await chain(...jobs.shift()); }));
  console.log('  random terms: ' + JSON.stringify(st));
}

console.log(`\nsmoke-two-tabs: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
