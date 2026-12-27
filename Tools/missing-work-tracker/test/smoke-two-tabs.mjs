// smoke-two-tabs.mjs: two tabs of 123, 124 or 068 never overwrite each other's records (AI-501).
//
//   node Tools/missing-work-tracker/test/smoke-two-tabs.mjs   (npm run test:two-tabs; port 11691)
//
// Tab A marks Ada; tab B, opened before that, marks Kai; Ada's mark was gone, because B wrote the class it had read. Now a
// press starts from what is stored and changes only its own mark, and an open tab shows what the other one wrote, without
// losing the focus, a question that stands or typed text. `deaf` = a tab that gets no storage event at all (the worst case).
// Then random terms with two tabs, "keep apart", "Same student as..." and Undo, against a ledger kept here by hand:
// SEEDS=<n> [FIRST=<n>] for more of them. ONLY=<part of a label> runs one block. Invented children only.
import { serve, launch, settle } from '../../board-check/harness.mjs';
import { teacher, day } from './_teacher.mjs';

const PORT = +process.env.PORT || 11691, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '';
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
