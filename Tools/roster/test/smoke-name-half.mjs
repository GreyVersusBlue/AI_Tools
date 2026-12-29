// smoke-name-half.mjs: what is typed and not finished never gives a record to another child in 001, 008, 013 and 033 (AI-505).
//
//   node Tools/roster/test/smoke-name-half.mjs   (npm run test:name-half; port 11770)
//   ONLY=<part of a label>  SHOTS=<folder>
//
// 1 a typed list is stored only when its question is answered: a reload or a closed tab on the question asks again (001, 008);
// 2 half-written text belongs to the child it was begun for, when another tab gives the name to another child; also a note asked for by
//   a real prompt, a list begun on another class, and Undo;  3 another class typed or pasted over the old one;
// 4 in 008's Initials and Class total views no name before a press, and one live region at a load.
// Everything through the real buttons and the keyboard. Random terms with all of this: smoke-name-fuzz.mjs.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { TOOLS, open, hub } from './_names.mjs';

const PORT = 11770, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
/* the order of names says nothing: 001 and 008 put the newest first */
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const eq = (a, b, label) => ok(JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const P1 = [['a1', 'Tom Ek'], ['a2', 'Ada Byron'], ['a3', 'Kai Oduya'], ['a4', 'Max Li']], P2 = [['b1', 'Tom Ek'], ['b2', 'Mia Roth'], ['b3', 'Zoe Lind'], ['b4', 'Ben Ros']];
const ALL = Object.keys(TOOLS), names = l => l.map(s => s[1]);

async function block(label, f, tools = ALL, opts = {}) {
  for (const id of tools) {
    const name = `${id} ${label}`; if (ONLY && !name.includes(ONLY)) continue;
    const first = await prepPage(browser, BASE, { width: 1280, height: 900, ...opts }), errors = [], T = TOOLS[id];
    const tab = async p => {
      p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(String(e))); await open(p, BASE, id);
      const D = (g, ...a) => p.evaluate(([g, a]) => window.D[g](...a), [g, a]);
      return { p, D, sec: () => p.evaluate(() => window.D.sets()[window.D.now()]), list: () => p.evaluate(() => window.D.list(window.D.sets()[window.D.now()])),
        marks: () => p.evaluate(() => { const o = {}; Object.entries(window.D.marks(window.D.sets()[window.D.now()])).forEach(([m, l]) => { if (!m.endsWith('#')) l.forEach(n => { (o[n] = o[n] || []).push(m); }); }); Object.values(o).forEach(l => l.sort()); return o; }),
        /* typed at the end of the box with the keyboard, and the box left (033 and 013: Save roster) */
        type: async (text, leave = true) => { await p.click(T.box); await p.keyboard.press('Control+End'); await p.keyboard.type(text); if (leave) { if (T.save) await p.click(T.save); else await p.keyboard.press('Tab'); } await settle(p, 100); },
        /* pasted over everything */
        paste: async l => { await p.click(T.box); await p.keyboard.press('Control+A'); await p.keyboard.insertText(l.join('\n')); if (T.save) await p.click(T.save); else await p.keyboard.press('Tab'); await settle(p, 100); } };
    };
    try {
      const A = await tab(first); await hub(first, { P1, P2 }); await first.goto(BASE + '/Tools/' + T.file); await settle(first, 60); await A.D('load', 'P1');
      await f({ id, T, A, tab: () => first.context().newPage().then(tab), tab2: tab, ok: (c, l) => ok(c, `${name}: ${l}`), eq: (a, b, l) => eq(a, b, `${name}: ${l}`), shot: async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${id}-${n}.png` }); } }, A);
    } catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
    eq(errors, [], name + ': no page errors'); await first.context().close();
  }
}
const Q = async t => { const q = await t.D('asked'); return q && [q.title, q.pairs, q.ticked, q.focus]; };
const SAY = { '008': '1 points entry', '001': '1 pass', '033': '1 log entry', '013': 'a note' };

/* ---- 1 ---- */
for (const how of ['reload on the question', 'reload before the box is left', 'closed on the question']) await block('typed list, ' + how, async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1old'); await A.D('type', names(P1).slice(1)); await settle(A.p, 80);
  X.eq(await Q(A), null, 'a child who leaves is no question'); X.eq(await A.D('kept'), ['Tom Ek (' + SAY[X.id] + ')'], 'he is kept');
  await A.type('\nTom Ek', how !== 'reload before the box is left');
  if (how !== 'reload before the box is left') X.eq(await Q(A), ['Is this the same Tom Ek?', ['Tom Ek, typed again (' + SAY[X.id] + ')'], 0, 'keep'], 'asked');
  X.eq(await A.list(), names(P1).slice(1), 'the list is not stored before the answer');
  let B = A;
  if (how === 'closed on the question') { const c = A.p.context(), n = await c.newPage(); await A.p.close(); B = await X.tab2(n); } else { await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); }
  X.eq(await Q(B), ['Is this the same Tom Ek?', ['Tom Ek, typed again (' + SAY[X.id] + ')'], 0, 'keep'], 'asked again at the opening');
  X.eq(await B.p.inputValue(X.T.box), [...names(P1).slice(1), 'Tom Ek'].join('\n'), '... with what was typed'); X.eq(await B.marks(), { 'Tom Ek': ['m1old'] }, '... and nothing moved'); X.eq(await B.list(), names(P1).slice(1), '... or stored');
  await B.p.reload({ waitUntil: 'load' }); await settle(B.p, 100); X.ok(await Q(B), 'and once more after another reload');
  if (how === 'reload on the question') { await B.D('tick', 0); await B.D('answer', 'keep'); await settle(B.p, 60); X.eq([await B.marks(), await B.D('kept')], [{ 'Tom Ek': ['m1old'] }, []], 'ticked: his again'); }
  else if (how === 'closed on the question') { await B.D('answer', 'cancel'); await settle(B.p, 60); X.eq([await B.list(), await B.D('kept'), await B.p.inputValue(X.T.box)], [names(P1).slice(1), ['Tom Ek (' + SAY[X.id] + ')'], names(P1).slice(1).join('\n')], 'Cancel: the list as it was'); }
  else { await B.D('answer', 'keep'); await settle(B.p, 60); X.eq([await B.marks(), await B.list()], [{ 'Tom Ek (earlier)': ['m1old'] }, [...names(P1).slice(1), 'Tom Ek']], 'kept apart'); }
  X.eq((await B.sec()).typing, undefined, 'nothing is kept aside any more');
  await B.p.reload({ waitUntil: 'load' }); await settle(B.p, 100); X.eq(await Q(B), null, 'answered once');
}, ['001', '008']);

await block('typed list, everyday', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.type('\nNew Kid', false); X.ok(/New Kid/.test(await A.p.innerText('#studentGrid')), 'the page shows a name while it is typed'); X.eq(await A.p.innerText('#nameCount'), '5 names', '... and counts it');
  await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); X.eq([await Q(A), await A.list(), (await A.sec()).typing], [null, [...names(P1), 'New Kid'], undefined], 'a reload before the box is left: on the list, no question');
  const raw = await A.p.evaluate(k => localStorage.getItem(k), X.T.key); await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); X.eq(await A.p.evaluate(k => localStorage.getItem(k), X.T.key), raw, 'opening writes nothing');
  await A.p.click(X.T.box); await A.p.keyboard.press('Control+End'); await A.p.keyboard.type('x'); await A.p.keyboard.press('Backspace'); await A.p.keyboard.press('Tab'); await settle(A.p, 80); X.eq([(await A.sec()).typing, await A.list()], [undefined, [...names(P1), 'New Kid']], 'typed and taken back: nothing is left over');
  await A.p.click(X.T.box); await A.p.keyboard.press('Control+A'); await A.p.keyboard.type('Tom Ek'); await A.p.keyboard.press('Tab'); await settle(A.p, 80); X.eq([await Q(A), await A.marks()], [null, { 'Tom Ek': ['m1a'] }], 'the same name typed again within one visit of the box is the same child');
}, ['001', '008']);

/* a page older than the rule stored the list with the kept name on it */
await block('a kept name on the list, nobody asked', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1old'); await A.D('type', names(P1).slice(1)); await settle(A.p, 80);
  await A.p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)), x = s.sets ? s.sets[s.current] : Object.values(s)[0]; if (s.sets) x.namesText += '\nTom Ek'; else x.roster.push('Tom Ek'); localStorage.setItem(k, JSON.stringify(s)); }, X.T.key);
  await A.p.goto('about:blank'); await A.p.goto(BASE + '/Tools/' + X.T.file); await settle(A.p, 100);
  X.eq(await Q(A), ['Is this the same Tom Ek?', ['Tom Ek, typed again (' + SAY[X.id] + ')'], 0, 'keep'], 'asked at the opening');
  await A.D('answer', 'cancel'); await settle(A.p, 60); X.eq((await A.D('kept')).length, 1, 'Cancel: he stays off the list'); X.ok(/Not on the list now: Tom Ek/.test(await A.D('said')), '... and it is said');
  await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); await A.D('answer', 'keep'); await settle(A.p, 60); X.eq(await A.marks(), { 'Tom Ek (earlier)': ['m1old'] }, 'kept apart');
  await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); X.eq(await Q(A), null, 'answered once');
});

/* ---- 2 ---- */
const swap = async (X, A, tick) => { await A.D('load', 'P2'); await settle(A.p, 60); if (await A.D('asked')) { if (tick) await A.D('tick', 0); await A.D('answer', 'keep'); } await settle(A.p, 60); };
for (const old of ['with a record', 'with nothing']) await block('half-written, the class swapped elsewhere, ' + old, async (X, A) => {
  if (old === 'with a record') await A.D('record', 'Tom Ek', 'm1a');
  const B = await X.tab(), had = old === 'with a record' ? { 'Tom Ek (earlier)': ['m1a'] } : {}; await settle(B.p, 80);
  if (X.id === '033') {
    await B.p.click('.student-item >> nth=0'); await B.p.fill('#entryBook', 'm9half'); await B.p.fill('#entryPages', '12'); await B.p.fill('#noteText', 'm8 a long note'); await swap(X, A); await settle(B.p, 200);
    const s = await B.D('park'); X.eq(s.map(x => [x.whose, x.text.replace(/, on .*/, ''), x.to]), [['Not stored: a reading entry for Tom Ek of P1.', '“m9half”, read to page 12', names(P2)], ['Not stored: a conference note for Tom Ek of P1.', 'm8 a long note', names(P2)]], 'both texts stay on the screen, with whose they were');
    X.ok(/Tom Ek is another student now/.test(s[0].why), '... and why'); X.ok(/still on the screen/.test(await B.D('said')), '... and it is announced'); X.eq(await B.marks(), had, 'nothing stored'); await B.p.evaluate(() => scrollTo(0, 500)); await X.shot(B.p, 'park');
    await B.D('parkTo', 0, 'Mia Roth'); await settle(B.p, 60); X.eq([await B.p.innerText('#activeStudentName'), await B.p.inputValue('#entryBook'), await B.p.inputValue('#entryPages'), await B.marks()], ['Mia Roth', 'm9half', '12', had], 'given to a student: in the form, not stored yet');
    await B.D('parkTo', 0, 'Zoe Lind'); X.eq([(await B.D('park')).length, await B.p.innerText('#activeStudentName')], [1, 'Mia Roth'], 'the other one does not write over it'); await B.p.click('#addEntryBtn'); await settle(B.p, 60); X.eq(await B.marks(), { ...had, 'Mia Roth': ['m9half'] }, 'the press stores it');
    await B.D('parkDel', 0); X.eq((await B.D('park')).length, 0, 'the other one deleted'); return;
  }
  if (X.id === '013') {
    const n = B.p.locator('.student-row[data-name="Tom Ek"] .s-note'); await n.click(); await n.press('End'); await B.p.keyboard.type(' m9half'); await swap(X, A); await settle(B.p, 200);
    X.eq(await B.marks(), had, 'nothing stored'); X.eq(await n.inputValue(), '', "the new Tom's note is empty"); X.eq((await B.D('park')).map(x => [x.whose, x.text]), [['Not stored: a note for Tom Ek of P1.', old === 'with a record' ? 'm9half' : ' m9half']], 'what was added stays on the screen, not the old note once more'); await X.shot(B.p, 'park');
    await B.p.keyboard.press('Tab'); await settle(B.p, 60); X.eq(await B.marks(), had, 'leaving the box stores nothing'); await B.D('record', 'Mia Roth', 'm2b'); await B.D('parkTo', 0, 'Mia Roth'); await settle(B.p, 60); X.eq([await B.marks(), await B.D('park')], [{ ...had, 'Mia Roth': ['m2b', 'm9half'] }, []], 'given to a student, beside what there was'); return;
  }
  if (X.id === '008') {
    await A.p.click('#addRewardBtn'); await A.p.fill('.reward-cost', '1'); await A.p.keyboard.press('Tab'); await settle(B.p, 150);
    await B.p.fill('#goalValue', '6'); await B.p.selectOption('#goalStudent', 'Tom Ek'); await B.p.selectOption('#summaryStudent', 'Tom Ek'); await B.p.click('.student-card[data-name="Tom Ek"] .s-name', { modifiers: ['Shift'] }); await B.p.click('[data-spend="Tom Ek"]'); await swap(X, A); await settle(B.p, 200);
    X.eq(await B.p.evaluate(() => [document.querySelector('#spendDialog').open, document.querySelector('#spendTitle').textContent, document.querySelector('#spendBalance').textContent, document.querySelectorAll('#spendChoices button').length]), [true, 'Nothing was spent', 'It was opened for Tom Ek of P1. The class has changed since. Close this and choose the student again.', 0], 'the Spend dialog says for whom it was'); await X.shot(B.p, 'spend');
    await B.p.click('#spendClose'); X.eq(await B.p.evaluate(() => [document.querySelector('#goalStudent').value, document.querySelector('#goalValue').value, document.querySelector('#summaryStudent').value, document.querySelectorAll('.student-card.picked').length]), ['', '6', '', 0], 'the target stays, for nobody; no tick stays');
    X.ok(/The target 6 was for Tom Ek of P1 and is not set/.test(await B.p.innerText('#msg')), '... and it is said'); await B.p.click('#setGoalBtn'); X.eq((await B.sec()).goals, {}, 'and Set gives it to nobody');
  }
});

/* a real prompt: the tab stands still while the other one changes the class */
for (const same of [false, true]) await block('a note asked for while ' + (same ? 'something else is stored elsewhere' : 'the class is swapped elsewhere'), async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); const B = await X.tab(); await settle(B.p, 80);
  if (X.id === '008') await B.p.check('#noteMode'); else await B.p.evaluate(() => [...document.querySelectorAll('.dest-chip')].find(c => c.textContent === 'Nurse').click());
  await settle(A.p, 100); await B.p.evaluate(() => { window.prompt = window.D.real.prompt; });
  let done; const over = new Promise(r => { done = r; });
  B.p.once('dialog', async d => { if (same) await A.D('record', 'Ada Byron', 'm2a'); else await swap(X, A); await settle(A.p, 100); await d.accept('m9note'); done(); });
  await B.p.click('.student-card[data-name="Tom Ek"]'); await over; await settle(B.p, 250);
  if (same) { X.eq([await B.marks(), await B.D('park')], [{ 'Tom Ek': ['m1a', 'm9note'], 'Ada Byron': ['m2a'] }, []], 'both are stored'); return; }
  X.eq([await B.marks(), await B.list()], [{ 'Tom Ek (earlier)': ['m1a'] }, names(P2)], "nothing stored, and the other tab's class stands");
  X.eq((await B.D('park')).map(x => [x.whose, x.text]), [[X.id === '008' ? 'Not stored: +1 for Tom Ek of P1.' : 'Not stored: a pass to Nurse for Tom Ek of P1.', 'm9note']], 'the note stays on the screen'); await X.shot(B.p, 'prompt');
  await B.D('parkTo', 0, 'Zoe Lind'); await settle(B.p, 60); X.eq([await B.marks(), await B.D('park')], [{ 'Tom Ek (earlier)': ['m1a'], 'Zoe Lind': ['m9note'] }, []], 'given to a student');
}, ['001', '008']);

/* a confirm: what the other tab stored meanwhile is not written over */
await block('a confirm while the class is swapped elsewhere', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); const B = await X.tab(); await settle(B.p, 80); await B.p.evaluate(() => { window.confirm = window.D.real.confirm; });
  let done; const over = new Promise(r => { done = r; }); B.p.once('dialog', async d => { await swap(X, A); await settle(A.p, 100); await d.accept(); done(); });
  await B.p.click({ '001': '#archiveBtn', '008': '#archiveBtn', '013': '#markAllSignedBtn', '033': '#deleteSectionBtn' }[X.id]); await over; await settle(B.p, 250);
  X.eq([await B.marks(), await B.list()], [{ 'Tom Ek (earlier)': ['m1a'] }, names(P2)], 'nothing done'); X.ok(/nothing was done just now/.test(await B.D('said')), '... and it is said');
});

/* what waits on the screen offers the students of the section that is open now, and nobody chosen for the one before stays chosen */
await block('not stored yet, and another section is opened', async (X, A) => {
  const first = await A.D('now'), other = ['Kai Oduya', 'Zed Ali'];
  for (const n of ['Second', 'Third']) { await A.D('add', n); await A.D('type', other); await settle(A.p, 60); }
  await A.D('open', first); await settle(A.p, 80); const B = await X.tab(); if (await B.D('now') !== first) { await B.D('open', first); await settle(B.p, 80); }
  if (X.id === '033') { await B.p.click('.student-item >> nth=0'); await B.p.fill('#noteText', 'm9half'); await swap(X, A); }
  else if (X.id === '013') { await B.p.click('.student-row[data-name="Tom Ek"] .s-note'); await B.p.keyboard.type('m9half'); await swap(X, A); }
  else {
    if (X.id === '008') await B.p.check('#noteMode'); else await B.p.evaluate(() => [...document.querySelectorAll('.dest-chip')].find(c => c.textContent === 'Nurse').click());
    await settle(A.p, 100); await B.p.evaluate(() => { window.prompt = window.D.real.prompt; }); let done; const over = new Promise(r => { done = r; });
    B.p.once('dialog', async d => { await swap(X, A); await settle(A.p, 100); await d.accept('m9half'); done(); }); await B.p.click('.student-card[data-name="Tom Ek"]'); await over;
  }
  await settle(B.p, 250); X.eq((await B.D('park')).map(x => x.to), [names(P2)], 'the students of the class that is open');
  await B.D('open', 'Second'); await settle(B.p, 120); const s = await B.D('park');
  X.eq([s.length, s[0].to, /Another class is open now/.test(s[0].why), await B.marks()], [1, other, true, {}], 'another section: its own students, and it says so');
  const pick = B.p.locator('.nr-park select').first(), go = B.p.locator('.nr-park button').first(); await pick.selectOption('Kai Oduya'); X.ok(await go.isEnabled(), 'chosen');
  await B.D('open', 'Third'); await settle(B.p, 120); X.eq([await pick.inputValue(), await go.isEnabled(), await B.marks()], ['', false, {}], 'a section with the same names: nobody is chosen any more');
});

await block('half-written, the child is renamed or leaves elsewhere', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); const B = await X.tab(); await settle(B.p, 80); await B.p.click('.student-item >> nth=0'); await B.p.fill('#entryBook', 'm9half');
  await B.p.click('#bulkDetails summary'); /* the toggle event is its own task and redraws the table: type after it */ await settle(B.p, 120); await B.p.fill('#bulkTableBody tr[data-student="Tom Ek"] [data-f=pages]', '7'); await B.p.fill('#bulkTableBody tr[data-student="Ada Byron"] [data-f=pages]', '8');
  await hub(A.p, { P1: [['a1', 'Tomas Ek'], ...P1.slice(1)], P2 }); await A.D('load', 'P1'); await A.D('tick', 0); await A.D('answer', 'keep'); await settle(B.p, 200);
  X.eq((await B.D('park')).map(x => [x.whose, x.text.replace(/,? on .*/, ''), /not on the list any more/.test(x.why)]), [['Not stored: a reading entry for Tom Ek of P1.', '“m9half”', true], ['Not stored: a reading entry for Tom Ek of P1.', '“m1a”, read to page 7', true]], 'renamed: the entry and the row of the class table stay on the screen');
  X.eq(await B.p.inputValue('#bulkTableBody tr[data-student="Ada Byron"] [data-f=pages]'), '8', "another child's row stays in the table");
  await B.D('parkTo', 0, 'Tomas Ek'); X.eq([await B.p.innerText('#activeStudentName'), await B.p.inputValue('#entryBook')], ['Tomas Ek', 'm9half'], 'given to him under the new name');
  await A.D('type', ['Ada Byron', 'Kai Oduya', 'Max Li']); await settle(B.p, 200); X.eq((await B.D('park')).length, 2, 'he leaves: on the screen again');
}, ['033']);

/* one tab: the card is open and half written while the class is changed in the box above */
await block('half-written, the class swapped in the same tab', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.p.click('.student-item >> nth=0'); await A.p.fill('#entryBook', 'm9half'); await swap(X, A); X.eq([(await A.D('park')).length, await A.marks()], [1, { 'Tom Ek (earlier)': ['m1a'] }], 'kept apart: on the screen, not stored');
  await A.D('parkDel', 0); await A.D('record', 'Mia Roth', 'm2m'); await A.p.click('.student-item >> nth=1'); await A.p.fill('#entryBook', 'm8half'); await hub(A.p, { P1, P2: [P2[0], ['b2', 'Mia Rothe'], P2[2], P2[3]] }); await A.D('load', 'P2'); await A.D('tick', 0); await A.D('answer', 'keep'); await settle(A.p, 60);
  X.eq([await A.p.innerText('#activeStudentName'), await A.p.inputValue('#entryBook'), (await A.D('park')).length], ['Mia Rothe', 'm8half', 0], 'an answer that it is the same student: the text goes along');
}, ['033']);

await block('Undo gives nothing to another child', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.D('record', 'Tom Ek', 'm2a'); const B = await X.tab(); await settle(B.p, 80); await B.p.click('.student-item >> nth=0'); await B.p.click('[data-del] >> nth=0'); X.ok(await B.p.isVisible('#undoBtn'), 'Undo is there'); await settle(A.p, 100);
  await swap(X, A); await settle(B.p, 200); X.ok(!await B.p.isVisible('#undoBtn'), '... and gone when the name is another child'); X.eq(Object.keys(await B.marks()), ['Tom Ek (earlier)'], 'nothing of his under the new one');
  await B.D('record', 'Tom Ek', 'm3b'); await B.p.click('[data-del] >> nth=0'); await B.D('add', 'Other'); await B.D('type', ['Tom Ek']); X.ok(!await B.p.isVisible('#undoBtn'), '... and gone in another class'); X.eq(await B.marks(), {}, 'nothing there');
}, ['033']);

/* a list begun on one class, left on another */
await block('a list half typed, the class swapped elsewhere', async (X, A) => {
  const B = await X.tab(); await settle(B.p, 80); await B.type('\nNew Kid', false); await swap(X, A); await A.D('record', 'Tom Ek', 'm1p2'); await settle(B.p, 200);
  X.ok(/New Kid/.test(await B.p.inputValue(X.T.box)), 'what was typed stays in the box'); if (X.T.save) await B.p.click(X.T.save); else { await B.p.focus(X.T.box); await B.p.keyboard.press('Tab'); } await settle(B.p, 100);
  const q = await B.D('asked'); X.ok(q && q.pairs.some(x => x.startsWith('Tom Ek, also on the new list (')) && /changed in another tab while this list was being typed|Most of this list is new/.test(q.text), "asked: P2's Tom is not taken for P1's"); X.eq(await B.marks(), { 'Tom Ek': ['m1p2'] }, 'nothing moved yet');
  await B.D('answer', 'keep'); await settle(B.p, 60); X.eq(await B.marks(), { 'Tom Ek (earlier)': ['m1p2'] }, 'kept apart');
});

/* ... and nearly the same names: only one of them is another child */
await block('a list half typed, one child is another one elsewhere', async (X, A) => {
  const B = await X.tab(); await settle(B.p, 80); await B.type('\nNew Kid', false); await hub(A.p, { P1, P2: [['z1', 'Tom Ek'], ...P1.slice(1)] }); await A.D('load', 'P2'); await A.D('record', 'Tom Ek', 'm1p4'); await A.D('record', 'Ada Byron', 'm2p4'); await settle(B.p, 200);
  if (X.T.save) await B.p.click(X.T.save); else { await B.p.focus(X.T.box); await B.p.keyboard.press('Tab'); } await settle(B.p, 100);
  const q = await B.D('asked'); X.eq(q && [q.pairs, q.ticked, /^The class was changed in another tab while this list was being typed\./.test(q.text)], [['Tom Ek, also on the new list (' + SAY[X.id] + ')'], 0, true], 'asked about him alone'); if (!q) return;
  await B.D('answer', 'keep'); await settle(B.p, 60); X.eq(await B.marks(), { 'Tom Ek (earlier)': ['m1p4'], 'Ada Byron': ['m2p4'] }, 'kept apart');
});

/* ---- 3 ---- */
await block('another class pasted', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.D('record', 'Ada Byron', 'm2a'); await A.paste(['Mia Roth', 'Tom Ek', 'Zoe Lind', 'Ada Byron', 'Ben Ros', 'Ivy Cole']);
  const q = await A.D('asked'); X.eq(q && [q.title, [...q.pairs].sort(), q.ticked, q.focus], ['Are these the same students?', ['Ada Byron, also on the new list (' + SAY[X.id] + ')', 'Tom Ek, also on the new list (' + SAY[X.id] + ')'], 0, 'keep'], 'one question for all of them, ticks off'); X.ok(q && /^Most of this list is new\./.test(q.text), '... and why'); await X.shot(A.p, 'pasted');
  X.eq(await A.marks(), { 'Tom Ek': ['m1a'], 'Ada Byron': ['m2a'] }, 'nothing moved'); await A.D('tick', q.pairs.findIndex(x => x.startsWith('Ada'))); await A.D('answer', 'keep'); await settle(A.p, 60); X.eq(await A.marks(), { 'Tom Ek (earlier)': ['m1a'], 'Ada Byron': ['m2a'] }, 'only the ticked one stays');
  await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); X.eq(await Q(A), null, 'answered once');
  await A.D('load', 'P1'); X.ok(await A.D('asked'), "the old class again: the pasted class's names are asked about by id"); await A.D('answer', 'cancel');
});
await block('everyday edits', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.D('record', 'Max Li', 'm2a'); let l = names(P1);
  for (const [w, f] of Object.entries({ 'one added': l => [...l, 'New A'], 'one at the top': l => ['New B', ...l], 'four added': l => [...l, 'New C', 'New D', 'New E', 'New F'], 'sorted': l => [...l].sort(), 'one with nothing left': l => l.filter(n => n !== 'New C'), 'two changed': l => l.map(n => (n === 'New A' ? 'New G' : n === 'New B' ? 'New H' : n)), 'twenty added': l => [...l, ...Array.from({ length: 20 }, (_, i) => 'Extra ' + i)] })) {
    l = f(l); await A.paste(l); X.eq([await Q(A), await A.list(), await A.marks()], [null, l, { 'Tom Ek': ['m1a'], 'Max Li': ['m2a'] }], w + ': no question');
  }
});

/* ---- 4 ---- */
for (const view of ['initials', 'total', 'full', 'positive']) await block('the ' + view + ' view', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.p.selectOption('#displayMode', view); await A.D('load', 'P2'); await settle(A.p, 60);
  const text = () => A.p.evaluate(() => (document.querySelector('#leaveAsk') || {}).innerText || ''), hidden = view === 'initials' || view === 'total';
  if (!hidden) { X.ok(/Tom Ek/.test(await text()), 'the question names him'); await A.D('answer', 'cancel'); return; }
  X.ok(!/Tom|Ek|1 points|Mia|Ada/.test(await text()), 'no name and no count'); X.eq((await A.D('asked')).buttons, ['keep: Keep apart', 'show: Show the names', 'cancel: Cancel'], 'the buttons'); X.eq((await A.D('asked')).focus, 'keep', 'keep apart has the focus'); await X.shot(A.p, 'quiet-' + view);
  await A.D('answer', 'cancel'); X.eq(await A.list(), names(P1), 'Cancel changes nothing');
  await A.D('load', 'P2'); await A.D('answer', 'show'); await settle(A.p, 60); X.eq(await Q(A), ['Is this the same Tom Ek?', ['Tom Ek, now the one of P2 (1 points entry)'], 0, 'keep'], 'after the press the names'); await A.D('answer', 'cancel');
  await A.D('load', 'P2'); await A.D('answer', 'keep'); await settle(A.p, 60); X.eq(await A.marks(), { 'Tom Ek (earlier)': ['m1a'] }, 'Keep apart keeps apart');
  await A.D('keptBtn', 'Tom Ek (earlier)', 0); X.ok(!/Tom|Mia/.test(await text()), 'Same student as: no names before the press'); await A.D('answer', 'show'); X.ok(/Which student is Tom Ek \(earlier\)/.test(await text()), '... and after it'); await A.p.keyboard.press('Escape');
  await A.D('keptBtn', 'Tom Ek (earlier)', 1); X.ok(!/Tom/.test(await text()), 'Remove: no names either'); X.eq((await A.D('asked')).focus, 'cancel', '... and Cancel has the focus'); await A.D('answer', 'show'); X.ok(/Remove Tom Ek/.test(await text()), '... after the press'); await A.D('answer', 'cancel');
  /* text whose child is another one now */
  const B = await X.tab(); await settle(B.p, 80); await B.p.evaluate(() => { window.prompt = window.D.real.prompt; }); let done; const over = new Promise(r => { done = r; });
  if (view === 'total') return;
  B.p.once('dialog', async d => { await A.D('load', 'P1'); await A.D('answer', 'keep'); await settle(A.p, 80); await d.accept('m9 secret'); done(); }); await B.p.click('.student-card[data-name="Tom Ek"]'); await over; await settle(B.p, 250);
  const strip = () => B.p.innerText('.nr-park'); X.ok(!/Tom|secret/.test(await strip()) && /not stored yet/.test(await strip()), 'half-written text: neither name nor text before a press'); await X.shot(B.p, 'park-quiet'); await B.p.click('.nr-park button:has-text("Show it")'); X.ok(/Tom Ek/.test(await strip()) && /secret/.test(await strip()), '... and after it');
}, ['008']);
await block('live regions at a load', async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); await A.D('archive'); await A.p.addInitScript(() => { window.spoke = []; document.addEventListener('DOMContentLoaded', () => new MutationObserver(l => l.forEach(m => { const e = (m.target.nodeType === 1 ? m.target : m.target.parentElement).closest('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"]'); if (e && e.textContent.trim()) window.spoke.push(e.id || e.className); })).observe(document.body, { subtree: true, childList: true, characterData: true })); });
  await A.p.reload({ waitUntil: 'load' }); await settle(A.p, 100); X.eq(await A.p.evaluate(() => window.spoke), [], 'opening speaks through none'); await A.D('load', 'P1'); await settle(A.p, 80); X.eq([...new Set(await A.p.evaluate(() => window.spoke))], ['nr-said'], 'a load through one');
  await A.p.evaluate(() => { window.spoke = []; }); await A.p.selectOption('#termBy', 'month'); await settle(A.p, 60); X.eq([...new Set(await A.p.evaluate(() => window.spoke))], ['termWrap'], 'and the term view when its own control is used');
}, ['008']);

/* ---- looks: nothing outside, no sideways scroll, readable by a screen reader ---- */
for (const [w, h, dark] of [[1280, 900, false], [360, 740, true]]) await block(`looks at ${w}`, async (X, A) => {
  await A.D('record', 'Tom Ek', 'm1a'); if (dark) await A.p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const B = await X.tab(), LONG = 'Maximiliana-Josephine Featherstonehaugh-Cholmondeley'; if (dark) await B.p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await B.p.setViewportSize({ width: w, height: h });
  const fits = async (t, sel, l) => X.eq(await t.p.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(), out = [...document.querySelectorAll(sel + ' *')].filter(e => e.offsetParent && !e.closest('.la-scroll') && e.tagName !== 'OPTION').filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < b.left - 1 || r.right > b.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && e.tagName !== 'SPAN'); }); return [out.map(e => e.tagName + ' ' + e.textContent.slice(0, 20)), document.documentElement.scrollWidth <= document.documentElement.clientWidth]; }, sel), [[], true], l + ': inside, and no sideways scroll');
  await A.paste(['Mia Roth', 'Tom Ek', 'Zoe Lind', 'Ben Ros', LONG]); await fits(A, '#leaveAsk', 'the pasted class'); X.eq((await a11yScan(A.p, { include: '#leaveAsk' })).map(v => v.id), [], 'the pasted class: axe'); await X.shot(A.p, `paste-${w}`); await A.D('answer', 'cancel'); if (X.T.save) await A.p.reload({ waitUntil: 'load' });
  if (X.id === '033') { await B.p.click('.student-item >> nth=0'); await B.p.fill('#entryBook', 'The Extraordinarily Long Title of a Book That Nobody Ever Finished Reading in Class'); }
  else if (X.id === '013') { await B.p.locator('.student-row[data-name="Tom Ek"] .s-note').click(); await B.p.keyboard.type(' called home about the goggles, twice; the form is in the blue folder and has no signature yet'); }
  else { await B.p.evaluate(() => { window.prompt = window.D.real.prompt; }); if (X.id === '008') { await B.p.check('#noteMode'); await settle(A.p, 100); } else await B.p.evaluate(() => [...document.querySelectorAll('.dest-chip')].find(c => c.textContent === 'Nurse').click()); await settle(A.p, 100); }
  const go = async () => { await hub(A.p, { P1, P2: [...P2, ['b9', LONG]] }); await swap(X, A); };
  if (X.id === '001' || X.id === '008') { let done; const over = new Promise(r => { done = r; }); B.p.once('dialog', async d => { await go(); await settle(A.p, 100); await d.accept('a long note about what happened in the hallway before the bell, for the office'); done(); }); await B.p.click('.student-card[data-name="Tom Ek"]'); await over; } else await go();
  await settle(B.p, 250); await fits(B, '.nr-park', 'the text that is not stored'); X.eq((await a11yScan(B.p, { include: '.nr-park' })).map(v => v.id), [], 'the text that is not stored: axe'); await B.p.locator('.nr-park').first().scrollIntoViewIfNeeded(); await X.shot(B.p, `park-${w}`);
}, ALL, { width: w, height: h });

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
