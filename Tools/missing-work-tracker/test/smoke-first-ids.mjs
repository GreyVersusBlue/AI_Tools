// smoke-first-ids.mjs: 123 and 124, a class made in the Name Picker gets its ids from Class Roster Hub, and nobody's marks go to
// a namesake without the teacher's answer (AI-506). Real buttons throughout (_teacher.mjs); invented children only.
//
//   node Tools/missing-work-tracker/test/smoke-first-ids.mjs   (npm run test:first-ids; port 11790)
//
// The ways of the fault: A (006 saves, he leaves, another of the name comes, then the first update), D (all of it before 006 saves).
// B, once updated after the ids came, asked properly before and still does. Then: the page can be marked while the question stands,
// a reload, two tabs, Undo, storage full, keyboard, what is drawn at 1280 and 360 px, light and dark, and 006's printed sheet.
// At the end random years with a ledger kept here by hand: SEEDS=<n> FIRST=<n>, TOOL=123 or 124. ONLY=<part of a label>. SHOTS=<folder>.
import { serve, launch, settle, a11yScan } from '../../board-check/harness.mjs';
import { teacher, byName, day } from './_teacher.mjs';

const PORT = +process.env.PORT || 11790, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const block = async (label, f, size) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await teacher(browser, BASE, size);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 6).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const C = ['Tom Ek', 'Ada Byron', 'Kai Oduya'];
const KEY = { 123: 'alc_v1', 124: 'mwt_v1' }, PAGE = { 123: '123-attendance-lunch-count.html', 124: '124-missing-work-tracker.html' };
/* the two tools behind one face */
const tool = (T, k) => ({
  start: async () => { if (k === 123) await T.add123('P1'); else { await T.add124('P1'); await T.use124('P1', 'P1'); } },
  mark: (n, i) => (k === 123 ? T.mark123('P1', n, i) : T.mark124('P1', n, 'Work ' + i)),
  sync: () => (k === 123 ? T.sync123('P1') : T.use124('P1', 'P1')),
  marks: async () => byName(await (k === 123 ? T.marks123('P1') : T.marks124('P1'))),
  said: () => T.page.innerText(k === 123 ? '#status' : '#gridSaid'),
  sec: async () => (await T.read(KEY[k])).sections.P1,
});
const box = p => p.evaluate(() => { const b = document.getElementById('firstBox'); return b.hidden ? '' : b.querySelector('p').textContent; });
const asked = p => p.evaluate(() => { const d = document.querySelector('#leaveAsk[open]'); return d && { title: d.querySelector('h2').textContent, text: [...d.querySelectorAll(':scope > p:not(.la-more)')].map(x => x.textContent), items: [...d.querySelectorAll('label:not(.la-all), li')].map(x => x.textContent), buttons: [...d.querySelectorAll('button')].filter(b => !b.hidden).map(b => b.textContent), focus: document.activeElement.dataset.answer || '' }; });
const press = async (p, a) => { await p.click(`#leaveAsk [data-answer="${a}"]`); await settle(p, 40); };
const sheet = async (T, name) => {                            // 006's Student snapshot, as it prints
  await T.hub('P1'); await T.page.selectOption('#snapStudent', { label: name }); await T.page.selectOption('#snapRange', 'all'); await settle(T.page, 60);
  return T.page.evaluate(() => { let g = null; const old = window.print; window.print = () => { g = [...document.querySelectorAll('#snapPrintArea section')].map(s => [s.dataset.source, s.querySelectorAll('.snap-table > tbody > tr').length, !!s.querySelector('[data-snap=not-complete]')]); }; document.getElementById('snapPrintBtn').click(); window.print = old; return Object.fromEntries(g.map(x => [x[0], x.slice(1)])); });
};
const again = async T => { await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await T.textList('P1', l => l.concat('Tom Ek')); };
const WHY = 'Until now P1 was only a list of names here. If somebody left and another student with the same name came, this page could not see it. So it asks this once.';

for (const k of [123, 124]) {
  await block(k + ' ways A and D', async T => {
    for (const way of ['A', 'D']) {
      const t = tool(T, k), p = T.page; await T.go(PAGE[k]); await p.evaluate(() => localStorage.clear()); await T.picker('P1', C); await t.start(); await t.mark('Tom Ek', 2);
      if (way === 'A') { await T.giveIds('P1'); await again(T); } else { await T.picker('P1', C.slice(1)); await T.picker('P1', C); await T.giveIds('P1'); }
      T.answer = 'hold'; T.asked = []; await t.sync();
      eq(await asked(p), { title: 'Is this the same Tom Ek?', text: [WHY], items: ['Tom Ek (1 mark)'], buttons: ['Not now: keep the marks aside', 'Yes, the same student: move 1 mark', 'No, another student: keep the marks apart'], focus: 'cancel' }, `${k} ${way}: the question`);
      eq((await t.marks())['Tom Ek'], [0, 1], `${k} ${way}: while it stands the new Tom has nothing, the earlier one his mark`); await press(p, 'keep');
      eq([(await t.marks())['Tom Ek'], await t.said(), await box(p)], [[0, 1], 'Kept apart, not on the roster: Tom Ek.', ''], `${k} ${way}: another student`);
      T.asked = []; T.answer = 'keep'; await t.sync(); eq([T.asked.length, await box(p), (await t.marks())['Tom Ek']], [0, '', [0, 1]], `${k} ${way}: never asked again`);
      eq((await sheet(T, 'Tom Ek'))[k === 123 ? 'attendance' : 'missing'], [0, true], `${k} ${way}: 006's sheet of the new Tom does not print the mark as his, and says that something is not shown`);
    }
  });
  await block(k + ' way B, asked as before', async T => {
    const t = tool(T, k); await T.picker('P1', C); await t.start(); await t.mark('Tom Ek', 2); await T.giveIds('P1'); T.answer = 'same'; await t.sync(); eq([T.asked.length, (await t.marks())['Tom Ek']], [1, [1]], k + ' B: the same student, his mark');
    await again(T); T.asked = []; T.answer = 'keep'; await t.sync(); eq([T.asked.length, /^Is this the same Tom Ek\?\s+Tick it only if/.test(T.asked[0]), (await t.marks())['Tom Ek']], [1, true, [0, 1]], k + ' B: a later namesake is asked about as before');
  });
  await block(k + ' the question stands', async T => {
    const t = tool(T, k), p = T.page; await T.picker('P1', [...C, 'Bea Cole']); await t.start(); for (const n of C) await t.mark(n, 2); await t.mark('Ada Byron', 1); await T.giveIds('P1');
    T.answer = 'Escape'; const said = await t.sync(); ok(/The list is as on the roster now|Using 4 students/.test(said), k + ': the list is new at once: ' + said);
    const note = await box(p); ok(/^3 students have marks from before the roster told students apart\. They are kept aside until you say if these are the same students\./.test(note), k + ': the box: ' + note);
    eq([await t.marks(), await p.evaluate(() => document.activeElement.dataset.f)], [{ 'Tom Ek': [0, 1], 'Ada Byron': [0, 2], 'Kai Oduya': [0, 1], 'Bea Cole': [0] }, 'first'], k + ': Escape: the marks wait, nothing is lost, the focus is on the box');
    // the class can be marked; the mark is the new one's
    if (k === 123) {
      await p.click('#todayBtn'); eq(await p.$$eval('.tile', x => x.map(e => e.dataset.name)), [...C, 'Bea Cole'], '123: a tile for each on the roster only'); await p.click('#allPresentBtn'); await settle(p, 40);
      eq(await p.innerText('#totals .big'), '4 here, 0 absent; hot 0, cold 0, bag 0', '123: the count is the class'); await T.mark123('P1', 'Ada Byron', 1, 1); await p.click('#todayBtn');
      await p.click('#tabWeek'); eq(await p.$$eval('#weekTable th .off', x => [...new Set(x.map(e => e.textContent))]), ['Marks from before the update'], '123: the week says whose marks they are'); await p.click('#tabPrint');
      const paper = await p.evaluate(() => { document.getElementById('previewBtn').click(); return document.getElementById('printArea').textContent; }); ok(/Tom Ek \(earlier marks\)/.test(paper) && !/not on the roster/.test(paper), '123: and so does the paper'); await p.keyboard.press('Escape');
    } else {
      await T.mark124('P1', 'Ada Byron', 'Work 1'); await T.mark124('P1', 'Ada Byron', 'Work 1'); eq(await p.$$eval('#gridBody .off', x => x.map(e => e.textContent)), Array(3).fill('Marks from before the update'), '124: the rows say whose marks they are');
      await p.click('#listTab'); ok(/^No slip for .* until you say if these are the same students as before the update\.$/.test(await p.innerText('#noSlips')), '124: no slip till then, and it says so'); await p.click('#gridTab');
    }
    // a reload, and an update more: the box is there, the page does not ask by itself
    T.asked = []; await t.sync(); eq([T.asked.length, await box(p)], [0, note], k + ': after a reload and another update the question still stands, once');
    const before = JSON.stringify(await t.sec()); await p.click('#firstBox button'); await settle(p, 40); const q = await asked(p);
    eq([q.title, q.buttons.length, q.focus, q.items.length], ['Are these the same students?', 3, 'cancel', 3], k + ': the box opens it'); ok(/^Ada Byron \(2 marks; for .* the newer mark stays, not .*\)$/.test(q.items[1]), k + ': what goes is named: ' + q.items[1]);
    await p.check('#leaveAsk label:not(.la-all) >> nth=1'); eq((await asked(p)).buttons[2], 'Only the 1 ticked is the same student', k + ': one ticked'); await press(p, 'keep');
    const m = await t.marks(); eq([m['Ada Byron'].length, m['Tom Ek'].at(-1), m['Kai Oduya'].at(-1), m['Tom Ek'].length, await box(p), await t.said()], [1, 1, 1, 2, '', 'Moved 2 marks to Ada Byron. Kept apart, not on the roster: Tom Ek and Kai Oduya.'], k + ': Ada has hers, the others keep theirs apart');
    if (k === 123) { const s = await t.sec(), ada = s.students.find(x => x.name === 'Ada Byron').id; eq([s.days[day(1)].a[ada], s.days[day(2)].a[ada]], ['P', 'A'], '123: the newer mark stays'); }
    // Undo, by the keyboard
    eq(await p.evaluate(() => document.activeElement.id), 'undoBtn', k + ': the focus is on Undo'); await p.keyboard.press('Enter'); await settle(p, 40);
    eq([JSON.stringify(await t.sec()) === before, await box(p), await t.said()], [true, note, 'Undone: the marks wait for an answer again.'], k + ': Undo puts the class back to the letter, and the question');
    // all of them, by the keyboard: the button of the box, Tab, Enter
    eq(await p.evaluate(() => document.activeElement.dataset.f), 'first', k + ': the focus is on the box'); await p.keyboard.press('Enter'); await settle(p, 40); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await settle(p, 40);
    const all = await t.marks(); eq([Object.values(all).every(x => x.length === 1), await t.said(), await box(p)], [true, 'Moved the marks of 3 students.', ''], k + ': all the same');
    T.asked = []; await t.sync(); eq([T.asked.length, await t.marks()], [0, all], k + ': and never again');
  });
  await block(k + ' two tabs and a full store', async T => {
    const t = tool(T, k), p = T.page; await T.picker('P1', C); await t.start(); for (const n of C) await t.mark(n, 2); await T.giveIds('P1');
    const B = await T.tab(), u = tool(B, k), q = B.page; await B.go(PAGE[k]); await B.deaf(true); await B.go(PAGE[k]); if (k === 124) await B.open124();
    T.answer = 'hold'; await t.sync();
    // B heard nothing and still shows the class as it was: a press there marks nobody of before
    const stale = async () => { await (k === 123 ? q.locator('.tile', { hasText: 'Kai Oduya' }).locator('.who') : q.locator('#gridBody tr', { hasText: 'Kai Oduya' }).first().locator('button.cell').first()).click(); await settle(q, 60); };
    await stale(); eq([(await t.marks())['Kai Oduya'], /Something changed in another tab/.test(await u.said())], [[0, 1], true], k + ': a tab that has not heard marks nobody, and says so'); await stale(); eq((await t.marks())['Kai Oduya'], [1, 1], k + ': the next press there marks the one on the list');
    // B answers while A has the question open
    await B.deaf(false); await B.go(PAGE[k]); await q.click('#firstBox button'); await settle(q, 40); await q.check('#leaveAsk label:not(.la-all) >> nth=0'); await press(q, 'keep'); await settle(p, 80);
    const one = await t.marks(); await press(p, 'show'); eq([await t.marks(), await box(p), /another tab|Something changed/.test(await p.innerText(k === 123 ? '#status' : 'body'))], [one, '', true], k + ': answered in the other tab: this answer does nothing, and says why');
    // Undo there: the question is back, here too
    await q.click('#undoBtn'); await settle(p, 120); ok(/^3 students/.test(await box(p)), k + ': Undo there brings the box back here');
    // a mark that changes what the question said
    await p.click('#firstBox button'); await settle(p, 40); const who = (await t.sec()).students.find(x => x.ask && x.name === 'Tom Ek').id;
    await q.evaluate(([key, id, k]) => { const v = JSON.parse(localStorage.getItem(key)), s = (v.data || v).sections.P1; if (k === 123) s.days['2026-12-01'] = { a: { [id]: 'T' }, l: {} }; else { s.assignments.push({ id: 'a9', title: 'Nine', due: '' }); s.cells.a9 = { [id]: 'L' }; } localStorage.setItem(key, JSON.stringify(v)); }, [KEY[k], who, k]); await settle(p, 80);
    await press(p, 'show'); const re = await asked(p); eq([re && re.text[0], re && re.items[0]], ['Something changed while this was open, so nothing was done. Please look again.', 'Tom Ek (2 marks)'], k + ': the marks changed: it asks again, with why');
    // the browser cannot store the answer
    const held = JSON.stringify(await t.sec()); await p.evaluate(() => { const s = Storage.prototype.setItem; window.free = () => { Storage.prototype.setItem = s; }; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; }); await press(p, 'show');
    eq([JSON.stringify(await t.sec()) === held, /its storage is full/.test(await p.evaluate(() => document.body.innerText)), /^3 students/.test(await box(p))], [true, true, true], k + ': storage full: nothing changed, it says so, the question stands');
    await p.evaluate(() => window.free()); await p.click('#firstBox button'); await settle(p, 40); await press(p, 'show'); eq([Object.values(await t.marks()).every(x => x.length === 1), (await t.marks())['Tom Ek']], [true, [2]], k + ': with room again the answer is carried out');
  });
}
/* While marks wait nothing reads clean: Tom, two from before and one since (`both`), or only the two. Every place that counts, lists,
   prints or saves; the way to the question from each. */
const paper = p => p.evaluate(() => [...document.querySelectorAll('#printArea *')].filter(e => !e.children.length && e.textContent).map(e => e.textContent).join(' | '));
const saveCsv = async p => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#csvBtn')]); return (await import('node:fs')).readFileSync(await d.path(), 'utf8'); };
const panel = async T => { await T.go('010-command-center-dashboard.html'); await settle(T.page, 400); return T.page.evaluate(() => { const a = document.querySelector('.attn-list') || document.getElementById('attnNothing'); return a ? a.innerText.replace(/\s+/g, ' ') : ''; }); };
const way = async (T, sel, label) => { const p = T.page; ok(await p.isVisible(sel + ' button'), label + ': a button to the question'); if (!await p.isVisible(sel + ' button')) return; await p.click(sel + ' button'); await settle(p, 40); ok(!!await asked(p), label + ': it opens'); await p.keyboard.press('Escape'); await settle(p, 40); };
const noPrint = p => p.evaluate(() => { window.print = () => {}; });
for (const both of [true, false]) await block('123 nothing reads clean, ' + (both ? 'two and one' : 'only from before'), async T => {
  const p = T.page, id = async kept => (await T.read('alc_v1')).sections.P1.students.find(x => x.name === 'Tom Ek' && !!x.kept === kept).id, show = async (m, print = true) => { await p.click('#tabPrint'); await p.check('#' + m); await settle(p, 40); if (print) { await p.click('#printBtn'); await settle(p, 40); } };
  await T.picker('P1', C); await T.add123('P1'); for (const n of [1, 2]) { await T.mark123('P1', 'Tom Ek', n); await T.mark123('P1', 'Ada Byron', n, 1); await T.mark123('P1', 'Kai Oduya', n, 1); } await T.giveIds('P1'); T.answer = 'cancel'; await T.sync123('P1'); await noPrint(p);
  if (both) await T.mark123('P1', 'Tom Ek', 0);
  // one student's sheet
  await show('modeStudent', false); await p.selectOption('#summaryStudent', await id(false)); await settle(p, 40);
  const note = await p.innerText('#studentWait').catch(() => ''); ok(/^2 marks of Tom Ek from before the class list was updated are not counted on this page, and it says so: it has not been said yet if this is the same student\./.test(note), '123 sheet: the screen says it before it is printed: ' + note); await way(T, '#studentWait', '123 sheet');
  await p.click('#printBtn'); let t = await paper(p); ok(t.includes('Marks from before the class list was updated are not counted here: it has not been said yet whether they are this student’s. | '), '123 sheet: and so does the paper: ' + t); ok(t.includes(both ? 'Absent (1 counted here)' : 'Absent (0 counted here) | None counted here.') && !/\(0\)|None\./.test(t), '123 sheet: no none and no 0 by itself');
  await p.selectOption('#summaryStudent', await id(true)); await settle(p, 40); await p.click('#printBtn'); t = await paper(p); ok(/Tom Ek \(earlier marks\)/.test(t) && t.includes('Only marks from before the class list was updated are counted here') && t.includes('Absent (2 counted here)'), '123 sheet of the marks from before: ' + t);
  // the week and the patterns
  await p.click('#tabWeek'); await settle(p, 40); const w = await p.innerText('#patternsBox'), li = await p.innerText('#patternList'); ok(li.startsWith('No one has 3 or more absences or tardies in those days, with the marks from before the update counted apart from the newer ones.'), '123 patterns: not a flat no one: ' + li);
  if (both) { ok(w.includes('Tom Ek may have 3 absences: 2 from before the update and 1 newer.'), '123 patterns: Tom, 2 and 1: ' + w); await way(T, '#patternsWait', '123 patterns'); } else ok(!/may have/.test(w), '123 patterns: two are not three');
  const APART = 'Marks from before the class list was updated are in rows of their own at the end of the list: it has not been said yet whose they are.'; eq(await p.innerText('#weekWait').catch(() => ''), APART, '123 week: says it');
  await show('modeWeek'); ok((await paper(p)).includes(APART), '123 week: on paper too');
  const csv = await saveCsv(p), monday = (await T.read('alc_v1')) && csv.split('\r\n')[0]; ok(/\nTom Ek \(from before the update\),/.test(csv) && (csv.match(/^Tom Ek,/gm) || []).length === 1, '123 file: ' + monday + ' ' + csv);
  // a day from before the update
  await p.click('#tabToday'); await p.fill('#dateInput', day(1)); await p.dispatchEvent('#dateInput', 'change'); await settle(p, 40); eq(await p.innerText('#totals .big'), '2 here, 1 absent; hot 0, cold 0, bag 0; counted: 3 from before the update', '123: a past day that was marked'); await show('modeLunch'); ok((await paper(p)).includes('2 here, 1 absent; hot 0, cold 0, bag 0; counted: 3 from before the update'), '123 lunch paper of that day');
  await show('modeMakeup'); ok(/No slip for Tom Ek until you say/.test(await p.innerText('#makeupStatus')) && !/Nobody/.test(await p.innerText('#makeupStatus')), '123 make-up: says it');
  // answered: every sentence is gone
  await p.click('#firstBox button'); await settle(p, 40); await press(p, 'show'); await show('modeStudent', false); await p.selectOption('#summaryStudent', await id(false)); await p.click('#printBtn'); t = await paper(p); ok(!/update|counted here/.test(t) && t.includes('Absent (' + (both ? 3 : 2) + ')'), '123: answered, the sheet is as always: ' + t); ok(!await p.isVisible('#studentWait'), '123: and nothing on the screen'); await p.click('#tabWeek'); ok(!/update/.test(await p.innerText('#viewWeek')), '123: nor in the week');
});
for (const both of [true, false]) await block('124 and 010 nothing reads clean, ' + (both ? 'one and one' : 'only from before'), async T => {
  const p = T.page; await T.picker('P1', C); await T.add124('P1'); await T.use124('P1', 'P1'); for (const x of ['Essay', 'Lab']) await T.mark124('P1', 'Tom Ek', x); await T.mark124('P1', 'Ada Byron', 'Essay'); await T.giveIds('P1');
  if (!both) ok(/1 with 2\+ missing/.test(await panel(T)), '010 before the update: Tom'); T.answer = 'cancel'; await T.use124('P1', 'P1'); await noPrint(p); if (both) await T.mark124('P1', 'Ada Byron', 'Lab');
  await p.click('#listTab'); await p.check('#twoPlus'); await settle(p, 40); const l = await p.innerText('#listView');
  if (both) { ok(l.includes('Ada Byron may have 2 missing: 1 from before the update and 1 newer.'), '124 two or more: Ada: ' + l.slice(0, 500)); await way(T, '#listWait', '124 two or more'); } else ok(!/may have/.test(l), '124 two or more: one is not two');
  await p.click('#printClassBtn'); let t = await paper(p); ok(t.includes('Marks from before the class list was updated are counted apart, as (earlier marks): it has not been said yet whose they are.' + (both ? ' Counted together, 1 more student may have two or more missing.' : '')), '124 paper: ' + t);
  await p.uncheck('#twoPlus'); await p.click('#printClassBtn'); t = await paper(p); ok(t.includes('(earlier marks): it has not been said yet whose they are. | '), '124 whole paper: ' + t);
  const csv = await saveCsv(p); ok(/\nTom Ek \(from before the update\),2,/.test(csv), '124 file: ' + csv); eq(await p.evaluate(x => window.MissingWork.readGrid(x.replace(/^﻿/, '').trim().split(/\r?\n/).map(r => r.split(','))).students, csv), [...C, 'Tom Ek', 'Ada Byron'], '124 file: read back with the names');
  eq(await p.innerText('#noSlips'), 'No slip for Ada Byron, Tom Ek until you say if these are the same students as before the update.', '124: the sentence on slips'); ok(await p.isDisabled('#printSlipsBtn'), '124: and it is true: none is printed');
  // the note home of the one on the list, and of the marks from before
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: x => { window.copied = x; return Promise.resolve(); } }, configurable: true }); });
  for (const [i, c] of (await p.$$eval('.stu-card', x => x.map(e => [e.dataset.name, !!e.querySelector('.off')]))).entries()) { await p.locator('.stu-card button').nth(i).click(); const n = await p.evaluate(() => window.copied || ''); ok(n.includes(c[1] ? 'This list is from before our class list was updated. I still have to check that it is right for ' + c[0] + '.' : 'There may be more: I still have to check some missing work from before our class list was updated.'), '124 note home ' + c + ': ' + n); }
  ok(new RegExp((both ? 2 : 1) + ' with 2\\+ missing').test(await panel(T)), '010: ' + await panel(T));
  await T.go(PAGE[124]); await p.click('#firstBox button'); await settle(p, 40); await press(p, 'show'); await p.click('#listTab'); await noPrint(p); await p.check('#twoPlus'); eq([/update/.test(await p.innerText('#listView')), await p.isDisabled('#printSlipsBtn')], [false, false], '124: answered: nothing more to say, and the slips are there');
});
await block('the one on the list leaves while the marks wait', async T => {
  const p = T.page; await T.picker('P1', C); await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 1); await T.giveIds('P1'); T.answer = 'cancel'; await T.sync123('P1'); await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await T.sync123('P1');
  await T.mark123('P1', 'Tom Ek', 1, 1); eq([/another tab/.test(await p.innerText('#status')), Object.values((await T.read('alc_v1')).sections.P1.days[day(1)].a)], [false, ['T']], '123: his mark can be changed as that of any other who is not on the roster');
});
await block('123 the skip list', async T => {
  const p = T.page; await T.picker('P1', C); await T.add123('P1'); await p.locator('.tile', { hasText: 'Ada Byron' }).locator('.who').click({ clickCount: 1 }); await p.locator('.tile', { hasText: 'Ada Byron' }).locator('.who').click(); const flags = async () => Object.values((await T.read('crh_flags_v1') || { days: {} }).days || {}).flatMap(x => Object.keys(x)).length;
  eq(await flags(), 0, 'no id, no place on the skip list'); await T.giveIds('P1'); T.answer = 'same'; await T.sync123('P1'); const raw = JSON.stringify(await T.read('crh_flags_v1')), id = (await T.read('alc_v1')).sections.P1.students.find(x => x.name === 'Ada Byron').id;
  ok(raw.includes(id), 'absent today, moved: on the skip list under the new id'); await p.click('#undoBtn'); await settle(p, 40); ok(!JSON.stringify(await T.read('crh_flags_v1')).includes(id), 'Undo takes the skip back');
});
await block('068 is clean', async T => {
  await T.picker('P1', C); await T.load068('P1'); await T.log068('Tom Ek', 'OLD'); await T.giveIds('P1'); await again(T); await T.load068('P1'); eq(await T.entries(), { OLD: 'Tom Ek' }, '068 keeps contacts by name');
  eq((await sheet(T, 'Tom Ek')).contacts, [0, true], "006 prints none of them unasked, and says so");
});

/* what it looks like: a class of 24, long names, the question and what stands after it */
const F24 = ['Ada', 'Ben', 'Cleo', 'Dov', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kai', 'Lea', 'Mia', 'Noa', 'Otis', 'Pia', 'Quin', 'Rosa', 'Sam', 'Tom', 'Uma', 'Vic', 'Wren', 'Xena'].map((f, i) => f + ' ' + ['Byron', 'Okafor', 'Castellanos-Whitmore of Upper Marlborough', 'Ek'][i % 4]);
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) await block(`look ${w}`, async T => {
  const p = T.page; await T.picker('P1', F24); await T.add123('P1'); await p.click('#allPresentBtn'); await T.add124('P1'); await T.use124('P1', 'P1'); await p.evaluate(() => { document.getElementById('newTitle').value = 'Essay'; document.getElementById('addABtn').click(); document.querySelectorAll('#gridBody button.cell').forEach((b, i) => { if (i < 24) document.querySelectorAll('#gridBody button.cell')[i].click(); }); }); await T.giveIds('P1');
  for (const k of [123, 124]) {
    const t = tool(T, k); T.answer = 'hold'; await t.sync();
    for (const theme of ['light', 'dark']) {
      await p.evaluate(x => document.documentElement.setAttribute('data-theme', x), theme); await settle(p, 60); const at = `${k} ${w} ${theme}`;
      const g = await p.evaluate(() => { const d = document.getElementById('leaveAsk'), r = d.getBoundingClientRect(), see = e => e.offsetParent !== null; return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, over: [...d.querySelectorAll('button, li, h2, h3, p, label, label span')].filter(see).filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent), out: [...d.querySelectorAll('button, h2, .la-more')].filter(see).filter(e => { const b = e.getBoundingClientRect(); return b.top < r.top || b.bottom > r.bottom; }).length, n: d.querySelectorAll('label:not(.la-all)').length }; });
      eq(g, { in: true, over: [], out: 0, n: 24 }, at + ': the question is inside the window, title and buttons in view'); if (w === 1280 || w === 360) eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], at + ': axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/question-${k}-${w}-${theme}.png` });
    }
    await p.keyboard.press('Escape'); await settle(p, 60); await p.click('#firstBox summary');
    for (const theme of ['light', 'dark']) {
      await p.evaluate(x => document.documentElement.setAttribute('data-theme', x), theme); await settle(p, 60); const at = `${k} ${w} ${theme}`;
      const b = await p.evaluate(() => { const d = document.getElementById('firstBox'), r = d.getBoundingClientRect(); return { side: document.documentElement.scrollWidth <= document.documentElement.clientWidth, over: [...d.querySelectorAll('p, button, summary, li')].filter(e => { const x = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || x.right > r.right + 1 || x.bottom > r.bottom + 1; }).map(e => e.textContent), n: d.querySelectorAll('li').length, near: document.querySelector('#firstBox button').getBoundingClientRect().bottom <= innerHeight }; });
      eq(b, { side: true, over: [], n: 24, near: true }, at + ': the box: nothing sticks out, the page does not scroll sideways, its button is in view'); if (w === 1280 || w === 360) eq((await a11yScan(p, { include: '#firstBox' })).map(v => v.id), [], at + ': axe on the box'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/box-${k}-${w}-${theme}.png` });
    }
  }
}, { width: w, height: h });

/* random years by the real buttons. The ledger knows the child: record -> child, and who is on the list */
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SEEDS = process.env.SEEDS === undefined ? 3 : +process.env.SEEDS, FIRST = +process.env.FIRST || 1, st = { chains: 0, records: 0, asked: 0, same: 0, apart: 0, notNow: 0, undone: 0, reloads: 0, later: 0, lost: 0, wrong: 0 };
for (const k of [123, 124]) for (let seed = FIRST; seed < FIRST + SEEDS && !(process.env.TOOL && +process.env.TOOL !== k); seed++) await block(`fuzz ${k} ${seed}`, async T => {
  const r = rng(seed * 7 + k), pick = a => a[Math.floor(r() * a.length)], t = tool(T, k), p = T.page, POOL = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Bea Cole', 'Cy Dunn', 'Ana King']; let nKid = 0, nRec = 0, ids = false; const steps = [];
  const kid = name => ({ n: ++nKid, name }), led = [], roster = POOL.slice(0, 3 + Math.floor(r() * 3)).map(kid);
  const save = async () => { const l = roster.map(x => x.name); if (!ids) await T.picker('P1', l); else await T.textList('P1', () => l); };
  /* another child of the name: he leaves, the list is saved, the other one is typed in */
  const replace = async () => { const i = Math.floor(r() * roster.length), old = roster[i]; steps.push('another ' + old.name); const at = r() < 0.5 ? i : roster.length - 1; roster.splice(i, 1); await save(); roster.splice(at, 0, kid(old.name)); await save(); };
  /* where each record is: { slot: student id }; the id of a record is its slot */
  const where = async () => { const s = await t.sec(), o = {}; if (k === 123) Object.entries(s.days).forEach(([d, x]) => Object.keys(x.a).forEach(id => { (o[d] = o[d] || []).push(id); })); else s.assignments.forEach(a => Object.keys(s.cells[a.id] || {}).forEach(id => { (o[a.title] = o[a.title] || []).push(id); })); return { o, s }; };
  const slot = i => (k === 123 ? day(i) : 'Work ' + i);
  let on = {};                                               // id of the class -> child, as last updated
  const audit = async label => {
    const { o, s } = await where(); const holder = {};
    led.forEach(x => { const h = (o[x.slot] || []); if (h.length !== 1) { st.lost++; ok(false, `${label}: ${x.slot} of child ${x.kid.n} ${x.kid.name} is gone\n      ${steps.join(' | ')}`); return; } const c = s.students.find(y => y.id === h[0]), who = c.kept ? null : on[c.id]; if (c.name !== x.kid.name || (who && who !== x.kid) || (holder[c.id] && holder[c.id] !== x.kid)) { st.wrong++; ok(false, `${label}: ${x.slot} of child ${x.kid.n} is with another child ${c.name}\n      ${steps.join(' | ')}`); } holder[c.id] = x.kid; x.at = c.id; });
    passed++;
  };
  const mark = async () => {
    const x = pick(roster); if (!Object.values(on).includes(x)) return; const i = ++nRec; steps.push('mark ' + x.name); if (k === 123) await T.mark123('P1', x.name, i); else await T.mark124('P1', x.name, 'Work ' + i); led.push({ slot: slot(i), kid: x }); st.records++; await audit('mark');
  };
  const update = async () => {
    steps.push('update'); T.answer = 'hold'; await t.sync(); const { s } = await where(); let q = await asked(p);
    const first = q && q.buttons[0].startsWith('Not now');
    if (q && !first) {                                       // the question as before: a tick where it is the same child
      st.later++; const boxes = await p.$$('#leaveAsk label:not(.la-all)'); for (const b of boxes) { const n = (await b.innerText()).split(/, on the| → | \(/)[0], old = s.students.filter(y => y.name === n), mine = led.filter(x => old.some(y => y.id === x.at)).map(x => x.kid); if (mine.length && mine.every(x => roster.includes(x)) && new Set(mine).size === 1) await b.click(); }
      await press(p, 'keep'); q = await asked(p);
    }
    const now = await t.sec(); on = {}; now.students.filter(y => !y.kept).forEach(y => { on[y.id] = roster.find(x => x.name === y.name); }); steps.push(q ? 'asked' : 'quiet');
    await audit('update'); if (q) await answer(q);
  };
  const answer = async q => {
    st.asked++; const s = await t.sec(), mine = id => led.filter(x => x.at === id).map(x => x.kid), wait = s.students.filter(y => y.ask);
    const names = q.items.map(x => x.split(' (')[0]), truth = names.map(n => { const w = wait.find(y => y.name === n), a = mine(w.id); return a.length > 0 && a.every(x => roster.includes(x) && Object.values(on).includes(x)); });
    if (r() < 0.3) { st.notNow++; steps.push('not now'); if (r() < 0.5) await p.keyboard.press('Escape'); else await press(p, 'cancel'); await settle(p, 40); return audit('not now'); }
    const doubt = q.items.some(x => /off the list/.test(x)); steps.push('answer ' + truth); st.same += truth.filter(Boolean).length; st.apart += truth.filter(x => !x).length;
    if (truth.every(Boolean) && !(doubt && names.length > 1)) await press(p, 'show'); else { if (names.length > 1) for (let i = 0; i < names.length; i++) if (truth[i]) await p.locator('#leaveAsk label:not(.la-all)').nth(i).click(); await press(p, truth.length > 1 && truth.every(Boolean) ? 'show' : 'keep'); }
    await audit('answer');
    if (r() < 0.3 && await p.isVisible('#undoBtn')) { st.undone++; steps.push('undo'); await p.click('#undoBtn'); await settle(p, 40); await audit('undo'); ok(!!await box(p), 'after Undo the question stands'); }
  };
  await save(); await t.start(); const s0 = await t.sec(); s0.students.forEach(y => { on[y.id] = roster.find(x => x.name === y.name); });
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) await mark();
  if (r() < 0.6) await replace(); steps.push('ids'); await T.giveIds('P1'); ids = true; if (r() < 0.4) await replace();
  await update(); st.chains++;
  for (let i = 0; i < 6; i++) {
    const a = r();
    if (a < 0.35) await mark(); else if (a < 0.5) await replace(); else if (a < 0.7) await update();
    else if (a < 0.85) { await T.go(PAGE[k]); st.reloads++; steps.push('reload'); await audit('reload'); }
    else if (p.url().includes(PAGE[k]) && await box(p)) { await p.click('#firstBox button'); await settle(p, 40); await answer(await asked(p)); }
  }
});
if (st.chains) console.log(`  fuzz: ${JSON.stringify(st)}`);
await browser.close(); server.close();
console.log(`\nsmoke-first-ids: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
