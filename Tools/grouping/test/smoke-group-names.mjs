// smoke-group-names.mjs: 002, 022 and 027 never give a child's pairs, ratings, marks or memory to another child without asking (AI-507).
//
//   node Tools/grouping/test/smoke-group-names.mjs   (npm run test:group-names; port 11810)      ONLY=<part of a label>  SHOTS=<folder>
//
// Another child's name typed over a row of Class Roster Hub took over who the earlier one had worked with, the roles, the keep-apart
// pairs, the circle and the discussion marks; so did a namesake; 'New roster' with a name that was there emptied it. All through the real
// controls. The rule case by case: group-names.test.mjs. Random chains: smoke-group-fuzz.mjs.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { TOOLS, open, hub } from './_group-hands.mjs';

const PORT = 11810, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const P1 = [['a1', 'Tom Ek'], ['a2', 'Ana Li'], ['a3', 'Kai Oduya'], ['a4', 'Mia Cole']], P2 = [['b1', 'Tom Ek'], ['b2', 'Zoe Lind'], ['b3', 'Ivy Byron']];
const over = (l, id, name) => l.map(s => (s[0] === id ? [id, name] : s)), NIA = over(P1, 'a1', 'Nia Cole'), ROLES = ['Recorder', 'Reporter', 'Timer', 'Builder'];

async function block(label, f, tools = Object.keys(TOOLS), opts = {}) {
  for (const id of tools) {
    const name = `${id} ${label}`; if (ONLY && !name.includes(ONLY)) continue;
    const page = await prepPage(browser, BASE, { width: 1280, height: 900, ...opts }), errors = [];
    page.setDefaultTimeout(6000); page.on('pageerror', e => errors.push(String(e)));
    try {
      const T = await open(page, BASE, id), D = (g, ...a) => page.evaluate(([g, a]) => window.D[g](...a), [g, a]);
      const X = { page, id, T, D, errors, ok: (c, l) => ok(c, `${name}: ${l}`), eq: (a, b, l) => eq(a, b, `${name}: ${l}`),
        again: async () => { await page.goto(BASE + '/Tools/' + T.file, { waitUntil: 'load' }); await settle(page, 60); },
        /* the question comes after the press */
        q: async () => { await settle(page, 80); return D('asked'); },
        load: async c => { await D('load', c); return X.q(); },
        roles: async n => D('section').then(s => (id === '002' ? Object.values(((s.roleHistory || {})[n] || { counts: {} }).counts).reduce((a, b) => a + b, 0) : ((s.history || {})[n] || []).length)),
        /* the thing that matters, and whose it is: a keep-apart pair with Ana Li, or in 027 a discussion mark */
        judge: () => (id === '027' ? D('mark', 'Tom Ek') : D('pair', 'Tom Ek', 'Ana Li')),
        whose: async () => D('section').then(s => (id === '027' ? s.meetings.flatMap(m => (m.assess || []).map(a => a.name)) : s.keepApart.map(p => p.find(n => n !== 'Ana Li')))),
        start: async (c = { P1, P2 }) => { await hub(page, c); await X.again(); await D('load', 'P1'); await D('group', ROLES); await X.judge(); },
        btn: a => page.click('#leaveAsk [data-answer="' + a + '"]') };
      await f(X, page, D);
    } catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
    eq(errors, [], name + ': no page errors'); await page.context().close();
  }
}
const SAY = { '002': 'kept apart from Ana Li, 3 pairings and 1 turn at the roles', '022': 'kept apart from Ana Li, 1 role and a place in Group 1', '027': 'discussion marks from 1 meeting, a place in Group 1 and 1 role' };

await block('another name typed over the row', async (X, page, D) => {
  await X.start(); await hub(page, { P1: NIA, P2 }); await X.again(); X.eq([await D('asked'), await X.whose()], [null, ['Tom Ek']], 'opening the page asks and moves nothing');
  const q = await X.load('P1');
  X.eq(q, { title: 'Same student, new name?', text: 'Tick it only if this is the same student. If not, Nia Cole starts empty, and this is kept for Tom Ek.' + (X.id === '027' ? '' : ' A pair counts only while both of its students are on the list.'), pairs: [`Tom Ek → Nia Cole (${SAY[X.id]})`], ticked: 0, buttons: ['keep: Not the same: keep apart', 'cancel: Not now'], focus: 'keep' }, 'one question');
  X.eq([await D('lines'), await X.whose(), await X.roles('Tom Ek'), await X.roles('Nia Cole')], [['Nia Cole', 'Ana Li', 'Kai Oduya', 'Mia Cole'], ['Tom Ek'], 1, 0], 'the list is there at once, and Nia Cole starts empty');
  if (!q) return;
  X.eq((await a11yScan(page, { include: '#leaveAsk' })).map(v => v.id), [], 'axe');
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Space'); X.eq((await D('asked')).buttons[0], 'keep: The same: Nia Cole gets it', 'ticked by keyboard: the button says so');
  await page.keyboard.press('Escape'); X.eq([await X.whose(), await page.evaluate(() => document.activeElement.textContent)], [['Tom Ek'], 'Is this the same student?'], 'Escape moves nothing, and the focus is on the button that asks again');
  X.ok(/^A question about a name waits: Tom Ek → Nia Cole\. Until it is answered, Nia Cole starts empty/.test(await D('waits')), 'the page says that it waits: ' + await D('waits'));
  X.eq((await a11yScan(page, { include: '#names-kept' })).map(v => v.id), [], 'axe on the line');
  await X.again(); X.eq([await X.q(), !!await D('waits')], [null, true], 'loaded again: it waits, and does not open by itself');
  await D('group', ROLES); X.eq([await X.q(), await X.roles('Tom Ek'), await X.roles('Nia Cole')], [null, 1, 1], 'groups are made without a word, and what she does is hers');
  await D('reopen'); X.eq((await D('asked')).ticked, 0, 'asked again, every tick off'); await page.keyboard.press('Enter');
  X.eq([await D('asked'), await D('waits'), await X.whose(), await X.roles('Nia Cole')], [null, '', ['Tom Ek'], 1], 'Enter keeps them apart, and nothing waits');
  X.eq(await D('said'), 'Kept apart: Tom Ek.', 'it is said'); X.eq(await page.evaluate(() => document.activeElement.textContent), 'Undo', 'the focus is on Undo');
  await page.keyboard.press('Enter'); X.ok(!!await D('waits') && !(await D('undo')), 'Undo: it waits again, and there is no second Undo');
  await D('reopen'); await page.check('#leaveAsk label input'); await X.btn('keep'); X.eq([await X.whose(), await X.roles('Tom Ek'), await X.roles('Nia Cole')], [['Nia Cole'], 0, 2], 'ticked: she has it all');
  await D('undo'); X.eq([await X.whose(), await X.roles('Tom Ek'), await X.roles('Nia Cole')], [['Tom Ek'], 1, 1], '... and Undo takes that back too'); await D('reopen'); await D('tick', 0); await D('answer', 'keep');
  X.eq(await X.load('P1'), null, 'asked once');
});

await block('the pairs of somebody who is not on the list', async (X, page, D) => {
  await X.start(); await D('pair', 'Kai Oduya', 'Mia Cole'); await hub(page, { P1: P1.slice(1), P2 }); X.eq(await X.load('P1'), null, 'one leaves: no question');
  const rows = await D('pairRows'); X.ok(/^Tom Ek & Ana Li ?Tom Ek is not on the list now, so this pair rests\./.test(rows[0]) && /^Kai Oduya & Mia Cole.$/.test(rows[1]), 'said where the pairs are: ' + JSON.stringify(rows));
  X.eq((await a11yScan(page, { include: X.T.pairs })).map(v => v.id), [], 'axe on the pairs');
  await D('group', ROLES.slice(0, 3)); if (X.id === '002') X.ok(/1 keep-apart constraint.*1 pair rested, because one of its students was not on the list/s.test(await page.textContent('#explain-area')), 'and in the explanation: ' + await page.textContent('#explain-area'));
  await page.click('[data-gn-same="Tom Ek"]'); X.ok(X.id === '022' || /has been in a group with Tom Ek already/.test(await D('said')), 'who was in one group with him is not offered: ' + await D('said')); if (await D('asked')) { X.eq((await a11yScan(page, { include: '#leaveAsk' })).map(v => v.id), [], 'axe on that question'); await page.keyboard.press('Escape'); }
  await D('type', ['Ana Li', 'Kai Oduya', 'Mia Cole', 'Tomas Ek']); await X.q(); const asked = await D('asked'); if (asked) await D('answer', 'cancel');
  X.ok(await D('same', 'Tom Ek', 'Tomas Ek'), 'Same student as...'); X.eq((await D('section')).keepApart[0], ['Tomas Ek', 'Ana Li'], 'the pair works again'); X.ok(!/rests/.test((await D('pairRows')).join()), '... and nothing is said there any more');
  await D('undo'); X.eq((await D('section')).keepApart[0], ['Tom Ek', 'Ana Li'], 'Undo'); await D('unpair', 0); X.eq((await D('section')).keepApart, [['Kai Oduya', 'Mia Cole']], 'and it can be removed');
}, ['002', '022']);

await block('a circle and marks of somebody who is not on the list', async (X, page, D) => {
  await X.start(); await hub(page, { P1: P1.slice(1).concat([['n1', 'Zoe Lind'], ['n2', 'Ivy Byron']]), P2 }); X.eq(await X.load('P1'), null, 'one leaves, two come: no question');
  const rows = (await D('pairRows')).join(' '); X.ok(/Tom Ek not on the list now/.test(rows) && /In no circle yet: Zoe Lind, Ivy Byron\./.test(rows), 'said at the circles: ' + rows);
  X.ok(/Tom Ek ?not on the list now/.test(await page.textContent('#assessRecord')), 'and in the discussion record');
  await page.click('#logMeetingBtn'); await settle(page, 60); X.eq((await D('section')).meetings[0].groups[0].assignment.map(a => a.name).sort(), ['Ana Li', 'Kai Oduya', 'Mia Cole'], 'a meeting gives roles only to who is on the list');
  X.ok(await D('same', 'Tom Ek', 'Zoe Lind'), 'Same student as...'); X.eq([await X.whose(), (await D('section')).groups[0].members.includes('Zoe Lind')], [['Zoe Lind'], true], 'marks and circle go along');
}, ['027']);

await block('put into a circle, and the cards of the reading log', async (X, page, D) => {
  await X.start(); await hub(page, { P1: over(P1, 'a1', 'Nia Cole').concat([['n1', 'Zoe Lind']]), P2 }); await X.load('P1'); await D('answer', 'keep'); const cards = () => page.$$eval('#printAcctGrid h3', l => l.map(x => x.textContent).sort()), was = (await D('section')).groups[0].members;
  await page.click('#printAcctBtn'); X.eq(await cards(), ['Ana Li', 'Kai Oduya', 'Mia Cole', 'Nia Cole', 'Zoe Lind'], 'a card for everybody on the list, none for who is off it');
  X.eq((await a11yScan(page, { include: '#notPlaced' })).map(v => v.id), [], 'axe'); await page.focus('#placeWho'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await settle(page, 60);
  X.eq([(await D('section')).groups[0].members, await page.evaluate(() => document.activeElement.id), await page.$$eval('#placeWho option', l => l.map(x => x.textContent))], [was.concat('Nia Cole'), 'placeWho', ['Zoe Lind']], 'by keyboard: she is in, and the others stay');
  await page.click('#placeBtn'); X.eq([(await D('section')).groups[0].members.length, await page.$('#notPlaced')], [6, null], 'and the next one'); await page.click('#logMeetingBtn'); X.eq((await D('section')).meetings[0].groups[0].assignment.length, 5, 'both are in the meeting');
}, ['027']);

await block('not now, and other lists in between', async (X, page, D) => {
  const N = over(P1, 'a1', 'Tomas Berg'), Q = P2.slice(1), names = N.map(x => x[1]), waits = async () => (await D('waits')).includes('Tom Ek → Tomas Berg');
  await X.start(); await hub(page, { P1: N, P2: Q }); await X.load('P1'); await D('answer', 'cancel'); await X.load('P2'); X.eq([await D('asked'), await D('waits')], [null, ''], 'another class: nothing to ask'); await X.again(); X.eq([await X.load('P1'), await waits()], [null, true], 'back, also after a reload: it waits again');
  await D('type', names.slice(1)); await X.q(); X.eq(await D('waits'), '', 'typed off'); await D('type', names); X.eq([await X.q(), await waits()], [null, true], '... and on again'); await D('reopen'); await D('tick', 0); await D('answer', 'keep'); X.eq(await X.whose(), ['Tomas Berg'], 'and it can be answered');
});

await block('an answer after another tab has stored something', async (X, page, D) => {
  const two = await page.context().newPage(); await open(two, BASE, X.id); const E = (g, ...a) => two.evaluate(([g, a]) => window.D[g](...a), [g, a]);
  const things = async () => { const s = await D('section'); return [s[X.T.list].split('\n')[0], JSON.stringify(s.keepApart || (s.meetings || []).flatMap(m => (m.assess || []).map(a => a.name)).sort()), await X.roles('Kai Oduya')]; };
  for (const how of ['answer', 'same', 'undo', 'first', 'not now']) for (const what of ['groups', 'judge', 'load']) {
    await page.evaluate(() => localStorage.clear()); await X.start(how === 'first' ? { P1: P1.map(x => [null, x[1]]), P2 } : { P1, P2 }); await hub(page, how === 'first' ? { P1, P2: P2.slice(1) } : { P1: NIA.concat([['n5', 'Uma Vik']]), P2: P2.slice(1) }); await X.load('P1');
    if (how === 'same') { await D('answer', 'keep'); await page.click('[data-gn-same="Tom Ek"]'); await page.selectOption('#leaveAskPick', 'Uma Vik'); }
    if (how === 'undo') { await D('tick', 0); await D('answer', 'keep'); }
    await two.goto(BASE + '/Tools/' + X.T.file, { waitUntil: 'load' }); await settle(two, 40);
    if (what === 'groups') await E('group', ROLES); else if (what === 'load') await E('load', 'P2'); else if (X.id === '027') await E('mark', 'Kai Oduya'); else await E('pair', 'Kai Oduya', 'Mia Cole');
    await settle(page, 120); const [list, judged, roles] = await things();
    if (how === 'undo') await D('undo'); else if (how === 'same') await D('answer', 'move'); else if (how === 'not now') { await D('answer', 'cancel'); await settle(page, 40); await D('type', (await D('lines')).concat('Zed Pike')); } else if (how === 'first') await D('answer', 'show'); else { await D('tick', 0); await D('answer', 'keep'); }
    await settle(page, 120); const [l2, j2, r2] = await things(); X.ok(l2 === list && r2 === roles && (what !== 'judge' || /Kai Oduya/.test(j2)), `${how}, after ${what} there: what the other tab stored is still there (${l2}, ${j2}, ${r2}; was ${list}, ${judged}, ${roles})`);
    if (await D('asked')) await D('answer', 'cancel');
  }
  await two.close();
});

await block('a question that stands while another tab stores', async (X, page, D) => {
  await X.start(); const two = await page.context().newPage(); await two.goto(BASE + '/robots.txt'); const raw = () => page.evaluate(k => localStorage.getItem(k || 'gtg:data:' + localStorage.getItem('gtg:current')), X.T.key);
  await page.evaluate(() => { window.D.auto = false; }); await page.click(X.id === '002' ? '#reset-pair-history-btn' : '#resetHistoryBtn');
  await two.evaluate(k => { const n = k || 'gtg:data:' + localStorage.getItem('gtg:current'); localStorage.setItem(n, localStorage.getItem(n).replaceAll('Mia Cole', 'Mia Coll')); }, X.T.key); await settle(page, 80);
  await page.click('#leaveAsk [data-answer="remove"]'); await settle(page, 80); X.ok(/Mia Coll/.test(await raw()) && await X.roles('Kai Oduya') === 1, 'nothing is written over it'); X.ok(/changed in another tab/.test((await D('asked') || {}).text), '... and it asks again, with why');
  await page.click('#leaveAsk [data-answer="remove"]'); await settle(page, 80); const s = await D('section'); X.eq([!Object.keys(X.id === '002' ? s.pairHistory : s.history).length, /Mia Coll/.test(await raw())], [true, true], 'a second yes does what was asked, and only that');
  await two.close();
});

await block('the focus after an answer', async (X, page, D) => {
  const at = () => page.evaluate(() => { const a = document.activeElement; return a.getClientRects().length && a.closest('.gn-box') ? a.textContent : a.tagName; });
  await X.start(); await hub(page, { P1: NIA, P2 }); await X.load('P1'); await D('answer', 'cancel');
  await page.focus('.gn-wait button'); await page.keyboard.press('Enter'); await settle(page, 100); await page.keyboard.press('Escape'); await settle(page, 80); X.eq(await at(), 'Is this the same student?', 'Not now: on the button that opened it');
  await page.keyboard.press('Enter'); await settle(page, 100); await page.focus('#leaveAsk [data-answer="keep"]'); await page.keyboard.press('Enter'); await settle(page, 100); X.eq([await D('waits'), await at()], ['', 'Undo'], 'answered: the button is gone, and the Undo in its place has it');
  await page.keyboard.press('Enter'); await settle(page, 80); X.eq(await at(), 'Is this the same student?', 'Undo: on the question that is back');
});

await block('typed, and Make Groups pressed at once', async (X, page, D) => {
  await X.start(); await page.focus(X.T.box); await D('keys', ['Nia Cole', 'Ana Li', 'Kai Oduya', 'Mia Cole']);
  await page.click(X.id === '002' ? '#generate-btn' : X.id === '022' ? '#shuffleBtn' : '#splitBtn'); const q = await X.q();
  const s = await D('section'), made = X.id === '002' ? await page.textContent('#results') : X.id === '022' ? JSON.stringify(s.lastGroups) : JSON.stringify(s.groups);
  X.ok(/Nia Cole/.test(made) && !/Tom Ek/.test(made), 'the press counts: the groups are made first'); X.eq([q, !!await D('waits'), await X.whose()], [null, true, ['Tom Ek']], '... and nothing opens over them: only the line');
  await D('reopen'); X.eq((await D('asked')).pairs.length, 1, 'the button opens it'); await page.keyboard.press('Escape'); await settle(page, 60); await D('type', P1.map(x => x[1])); await X.q(); await D('tick', 0); await D('answer', 'keep');
  await page.focus(X.T.box); await D('keys', ['Uma Vik', 'Ana Li', 'Kai Oduya', 'Mia Cole']); await page.click(X.id === '002' ? '#generate-btn' : X.id === '022' ? '#shuffleBtn' : '#splitBtn'); X.eq([await X.q(), !!await D('waits')], [null, true], 'once more: the line'); await hub(page, { P1: over(P1, 'a1', 'Uma Vik'), P2 }); X.ok(!!await X.load('P1'), 'or the next Load does, for nobody has seen it yet');
});

await block('the page is closed while a name is typed', async (X, page, D) => {
  await X.start(); await D('keys', ['Nia C', 'Ana Li', 'Kai Oduya', 'Mia Cole']); await D('keys', ['Nia Cole', 'Ana Li', 'Kai Oduya', 'Mia Cole']); await X.again();
  X.eq([(await D('lines'))[0], await X.whose()], ['Nia Cole', ['Tom Ek']], 'what was typed is there, and moves nothing'); await page.click('h1'); const q = await X.q(); X.eq(q && q.pairs.map(p => p.split(' (')[0]), ['Tom Ek → Nia Cole'], 'the first press asks');
});

await block('another spelling', async (X, page, D) => {
  await X.start(); await hub(page, { P1: over(P1, 'a1', 'Ek, Tom'), P2 }); X.eq(await X.load('P1'), null, 'the same words: no question'); X.eq([await X.whose(), await X.roles('Ek, Tom'), await D('said')], [['Ek, Tom'], 1, 'Loaded 4 students from P1. Tom Ek is written Ek, Tom now; what was remembered came along.'], '... and all of it is there');
});

await block('a namesake', async (X, page, D) => {
  await X.start(); let q = await X.load('P2'); X.eq(q && q.pairs, [`Tom Ek, now the one of P2 (${SAY[X.id]})`], 'the Tom Ek of another class'); X.eq([(await X.whose())[0] === 'Tom Ek', await X.roles('Tom Ek')], [false, 0], 'he starts empty'); if (q) await D('answer', 'keep');
  await page.evaluate(() => localStorage.clear()); await X.start(); await hub(page, { P1: over(P1, 'a1', 'x').map(x => (x[1] === 'x' ? ['n9', 'Tom Ek'] : x)), P2 }); await X.again();
  await D('group', ROLES); q = await X.load('P1'); X.eq(q && q.title, 'Is this the same Tom Ek?', 'a namesake with a new id, also after groups were made without a load'); X.eq(await X.roles('Tom Ek (earlier)'), 2, '... and nothing passed on the way');
});

await block('the first ids of a class of names', async (X, page, D) => {
  await X.start({ P1: P1.map(x => [null, x[1]]), P2 }); await hub(page, { P1, P2 }); const q = await X.load('P1');
  X.eq(q && [q.title, q.pairs.length, q.focus, q.buttons], ['Are these the same students?', 4, 'cancel', ['cancel: Not now: leave it as it is', 'show: All 4 are the same students', 'keep: None of them is the same student: keep apart']], 'one question for the class'); if (!q) return;
  await page.keyboard.press('Escape'); X.ok(/this class stays a list of names/.test(await D('waits')) && (await X.whose())[0] === 'Tom Ek', 'not now: nothing has changed'); X.eq((await D('section')).idNames, {}, '... no id is taken');
  await D('reopen'); await X.btn('show'); X.eq([await X.whose(), (await D('section')).idNames.a1, await D('waits')], [['Tom Ek'], 'Tom Ek', ''], 'the same students: the ids are taken'); X.eq(await X.load('P1'), null, 'never again');
});

await block('a browser that stores nothing more', async (X, page, D) => {
  await X.start(); await hub(page, { P1: NIA, P2 }); await X.again(); const full = on => page.evaluate(on => { const P = Storage.prototype; P.real = P.real || P.setItem; P.setItem = on ? () => { throw new DOMException('full', 'QuotaExceededError'); } : P.real; }, on);
  await full(true); await X.load('P1'); X.eq([(await D('lines'))[0], await D('said')], ['Tom Ek', 'Nothing was changed: this browser’s storage is full or blocked.'], 'a load that cannot be stored changes nothing, and says so'); await full(false);
  await X.load('P1'); await full(true); await D('tick', 0); await D('answer', 'keep'); X.eq([await X.whose(), !!await D('waits'), await D('said')], [['Tom Ek'], true, 'Nothing was changed: this browser’s storage is full or blocked.'], 'nor an answer: it waits'); await full(false);
  await D('reopen'); await D('tick', 0); await D('answer', 'keep'); X.eq(await X.whose(), ['Nia Cole'], 'and later it can be given');
});

await block('two tabs', async (X, page, D) => {
  await X.start(); await hub(page, { P1: NIA, P2 }); const two = await page.context().newPage(); await open(two, BASE, X.id); const E = (g, ...a) => two.evaluate(([g, a]) => window.D[g](...a), [g, a]);
  await D('load', 'P1'); await settle(page, 150); X.eq((await E('lines'))[0], 'Nia Cole', 'the other tab shows the new list'); X.ok(!!await E('waits') && !await E('asked'), '... and the line, without a dialog');
  await E('reopen'); await E('tick', 0); await E('answer', 'keep'); await settle(page, 150); X.eq(await X.whose(), ['Nia Cole'], 'answered there'); await D('tick', 0); await D('answer', 'keep'); await settle(page, 80); X.eq([await X.whose(), await D('waits'), await D('asked')], [['Nia Cole'], '', null], 'the answer here comes too late: nothing is done twice');
  /* a write that this tab has not heard of yet: made here behind the page's back, for a tab is not told of its own */
  const raw = () => page.evaluate(k => localStorage.getItem(k || 'gtg:data:' + localStorage.getItem('gtg:current')), X.T.key), was = await raw(); await D('group', ROLES);
  await page.evaluate(([k, v]) => localStorage.setItem(k || 'gtg:data:' + localStorage.getItem('gtg:current'), v), [X.T.key, was]);
  await page.evaluate(s => document.querySelector(s).click(), { '002': '#generate-btn', '022': '#shuffleBtn', '027': '#logMeetingBtn' }[X.id]); await settle(page, 60);
  X.eq(await raw(), was, 'a press here writes nothing over it'); X.ok(/changed in another tab/.test(await D('said')), '... and says so: ' + await D('said'));
  await two.close();
});

await block('a new class under a name that is there', async (X, page, D) => {
  await X.start(); const cur = await D('now'); await D('add', 'Other'); X.eq([await D('now'), (await D('section'))[X.T.list]], ['Other', ''], 'a new one is empty'); await D('add', cur); X.eq([await D('now'), await X.whose()], [cur, ['Tom Ek']], 'the very same name: opened, not emptied'); await D('open', 'Other'); await D('add', ' ' + cur.toUpperCase());
  X.eq([await D('now'), await X.whose(), Object.keys(await D('all')).length], [cur, ['Tom Ek'], 2], 'the one that is there is opened, with everything in it');
  if (X.T.name) { await D('open', 'Other'); await D('rename', cur); X.eq([await D('now'), Object.keys(await D('all')).sort()], ['Other', [cur, 'Other'].sort()], 'none is renamed onto another'); await D('open', cur); X.eq(await X.whose(), ['Tom Ek'], '... which keeps what it has'); }
});

await block('ratings', async (X, page, D) => {
  await X.start(); await D('rate', 'Tom Ek', 4); await D('rate', 'Ana Li', 2); await X.load('P1'); X.eq((await D('lines')).slice(0, 2), ['Tom Ek, 4', 'Ana Li, 2'], 'a loaded list keeps them'); await hub(page, { P1: NIA, P2 }); const q = await X.load('P1');
  X.eq([(await D('lines')).slice(0, 2), q && /a rating of 4/.test(q.pairs[0])], [['Nia Cole', 'Ana Li, 2'], true], 'and does not give one to another child'); if (q) { await D('tick', 0); await D('answer', 'cancel'); }
  const kept = () => page.$eval('#ratings-kept', e => e.innerText.replace(/\s+/g, ' ').trim()); X.ok(/^1 rating rests: its student is not on the list now Tom Ek: 4 Same student as/.test(await kept()), 'not answered: the rating is in sight: ' + await kept()); X.eq((await a11yScan(page, { include: '#ratings-kept' })).map(v => v.id), [], 'axe');
  await D('reopen'); await D('tick', 0); await D('answer', 'keep'); X.eq([(await D('lines'))[0], await kept()], ['Nia Cole, 4', ''], 'the same student: she has it'); await D('undo'); await D('reopen'); await D('answer', 'keep'); X.ok(/Tom Ek: 4/.test(await kept()), 'another student: in sight still'); await page.click('[data-remove-rating="Tom Ek"]'); X.eq([await kept(), (await D('section')).awayRatings], ['', undefined], 'and it can be removed');
}, ['002']);

await block('groups from a link', async (X, page, D) => {
  await X.start(); await page.click('#share-btn'); const link = await page.evaluate(() => StateLink.buildShareUrl('groups', { v: 1, title: 'Theirs', groups: [{ label: 'A', members: ['Tom Ek', 'Una Vik'] }] }, { base: location.href.split('?')[0] }));
  await page.goto(link, { waitUntil: 'load' }); await settle(page, 80); X.ok(/Una Vik/.test(await page.textContent('#results')), 'shown'); await page.click('#regenerate-btn'); await settle(page, 80);
  const s = await D('section'); X.ok(!JSON.stringify(s.pairHistory).includes('Una Vik') && s.pairHistory['Ana Li␟Tom Ek'].count === 2, 'Reshuffle deals this class, and nobody of theirs is remembered');
}, ['002']);

await block('a multi-day lab', async (X, page, D) => {
  await X.start(); await hub(page, { P1: P1.slice(1), P2 }); await X.load('P1'); await page.click('#rotateDayBtn'); await settle(page, 60); const s = await D('section');
  X.eq([s.lastGroups[0].members.map(m => m.name).sort(), await X.roles('Tom Ek')], [['Ana Li', 'Kai Oduya', 'Mia Cole'], 1], 'who left gets no role the next day'); await page.click('#scheduleBtn'); X.ok(!/Tom Ek/.test(await page.textContent('#resultsArea')), '... and is not in the schedule');
  await D('group', ROLES); X.ok(/1 keep-apart pair rested, because one of its students was not on the list/.test(await page.textContent('#warnArea')) && !/Tom Ek/.test(await page.textContent('#warnArea')), 'a shuffle says that a pair rested, and not whose: ' + await page.textContent('#warnArea'));
}, ['022']);

await block('Undo of a shuffle after the list has changed', async (X, page, D) => {
  await X.start(); await D('group', ROLES); await hub(page, { P1: NIA, P2 }); await X.load('P1'); await D('answer', 'keep'); X.eq(await page.isDisabled(X.T.undo), true, 'no step back to the memory of the child who was there'); await D('group', ROLES); X.eq(await X.roles('Nia Cole'), 1, 'she has only her own');
});

/* sizes: a long class with long names; the page is not wider than the window, the buttons can be reached, and no text leaves its box */
const LONG = Array.from({ length: 28 }, (_, i) => ['z' + i, `Maximiliana-Alexandrina ${String.fromCharCode(65 + i % 26)}${i > 25 ? 'x' : ''}. Featherstonehaugh-Cholmondeley`]);
await block('sizes', async (X, page, D) => {
  await hub(page, { P1: LONG }); await X.again(); await D('load', 'P1'); await D('group', LONG.map((_, i) => 'Role ' + i).slice(0, 12)); const N = LONG.map(x => x[1]);
  for (let i = 0; i < 7; i++) await (X.id === '027' ? D('mark', N[i]) : D('pair', N[i], N[i + 10]));
  await hub(page, { P1: LONG.map(([id, n], i) => [id, i < 7 ? n.replace('Maximiliana', 'Wilhelmina') : n]).filter((x, i) => i !== 12) }); await D('load', 'P1'); await X.q();
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 640]]) for (const dark of [false, true]) {
    await page.setViewportSize({ width: w, height: h }); await page.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark); if (!await D('asked')) await D('reopen'); await settle(page, 60);
    const at = `${w}x${h}${dark ? ' dark' : ''}`, m = await page.evaluate(() => { const d = document.getElementById('leaveAsk').getBoundingClientRect(); return { in: d.left >= 0 && d.right <= innerWidth && d.top >= 0 && d.bottom <= innerHeight, over: [...document.querySelectorAll('#leaveAsk *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length,
      btns: [...document.querySelectorAll('#leaveAsk button')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }) }; });
    X.eq(m, { in: true, over: 0, btns: true }, at + ': the question'); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${X.id}-ask-${w}${dark ? '-dark' : ''}.png` });
    await page.keyboard.press('Escape'); await settle(page, 60);
    const box = await page.evaluate(sel => ({ wide: document.documentElement.scrollWidth <= document.documentElement.clientWidth, over: ['#names-kept', sel].flatMap(s => [...document.querySelectorAll(s + ' *')]).filter(e => { const p = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect(); return r.width && (r.right > p.right + 1 || r.left < p.left - 1); }).length }), X.T.pairs);
    X.eq(box, { wide: true, over: 0 }, at + ': the line and the list of pairs');
    if (SHOTS) { await page.locator('#names-kept').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${X.id}-line-${w}${dark ? '-dark' : ''}.png` }); await page.locator(X.T.pairs).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${X.id}-pairs-${w}${dark ? '-dark' : ''}.png` }); }
  }
  await D('reopen'); await page.click('#leaveAsk .la-all'); X.eq((await D('asked')).buttons[0], 'keep: The same for all 7', 'Tick all'); await X.btn('keep'); X.eq(await D('waits'), '', 'all seven are answered');
});

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
