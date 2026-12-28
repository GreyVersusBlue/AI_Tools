// smoke-name-records.mjs: 001, 008, 013 and 033 never give a record to another child, or drop one, without asking (AI-504).
//
//   node Tools/roster/test/smoke-name-records.mjs   (npm run test:name-records; port 11750)
//   ONLY=<part of a label>  SHOTS=<folder>
//
// Another child's name typed over a row of Class Roster Hub took the records along; a namesake of another class got them; 'New section'
// with a name that was there emptied it; 008 filed an evening under tomorrow. All through the real buttons. Random terms: smoke-name-fuzz.mjs.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { TOOLS, open, hub } from './_names.mjs';

const PORT = 11750, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
/* the order of names and marks says nothing: 001 and 008 put the newest first */
const sorted = v => (Array.isArray(v) ? (v.every(x => /^m\d/.test(x)) ? [...v].sort() : v.map(sorted)) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const eq = (a, b, label) => ok(JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const P1 = [['a1', 'Tom Ek'], ['a2', 'Ada Byron'], ['a3', 'Kai Oduya']], P2 = [['b1', 'Tom Ek'], ['b2', 'Zoe Lind']];
const over = (l, id, name) => l.map(s => (s[0] === id ? [id, name] : s));
const SAY = { points: n => `${n} points entr${n === 1 ? 'y' : 'ies'}`, passes: n => `${n} pass${n === 1 ? '' : 'es'}`, reading: n => `${n} log entr${n === 1 ? 'y' : 'ies'}`, contracts: () => 'a note' };

/* one block for each tool: X = { page, T, D(name, ...args), say(n) } */
async function block(label, f, tools = Object.keys(TOOLS), opts = {}) {
  for (const id of tools) {
    const name = `${id} ${label}`; if (ONLY && !name.includes(ONLY)) continue;
    const page = await prepPage(browser, BASE, { width: 1280, height: 900, ...opts }), errors = [];
    page.setDefaultTimeout(6000); page.on('pageerror', e => errors.push(String(e)));
    try {
      const T = await open(page, BASE, id), D = (g, ...a) => page.evaluate(([g, a]) => window.D[g](...a), [g, a]);
      const X = { page, id, T, D, say: SAY[T.kind], ok: (c, l) => ok(c, `${name}: ${l}`), eq: (a, b, l) => eq(a, b, `${name}: ${l}`),
        raw: () => page.evaluate(k => localStorage.getItem(k), T.key), put: v => page.evaluate(([k, v]) => localStorage.setItem(k, v), [T.key, v]),
        again: async () => { await page.goto(BASE + '/Tools/' + T.file, { waitUntil: 'load' }); await settle(page, 60); },
        /* { name: marks } of the section on screen */
        marks: () => page.evaluate(() => { const o = {}; Object.entries(window.D.marks(window.D.sets()[window.D.now()])).forEach(([m, l]) => { if (!m.endsWith('#')) l.forEach(n => { (o[n] = o[n] || []).push(m); }); }); return o; }),
        /* P1 loaded and n things recorded for each name of `m` */
        start: async (m, c = { P1, P2 }) => { await hub(page, c); await X.again(); await D('load', 'P1'); for (const [n, k] of Object.entries(m)) for (let i = 1; i <= k; i++) await D('record', n, 'm' + i + n[0].toLowerCase()); },
        btn: a => page.click('#leaveAsk [data-answer="' + a + '"]') };
      await f(X, page, D);
    } catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
    eq(errors, [], name + ': no page errors'); await page.context().close();
  }
}

await block('another name typed over the row', async (X, page, D) => {
  await X.start({ 'Tom Ek': 2, 'Kai Oduya': 1 }); await hub(page, { P1: over(P1, 'a1', 'Nia Cole'), P2 });
  const was = await X.raw(); await X.again();
  X.eq(await X.raw(), was, 'opening the page moves nothing and writes nothing'); X.eq(await D('asked'), null, '... and asks nothing');
  await page.selectOption(X.T.pick, { label: await page.$eval(X.T.pick, s => [...s.options].find(o => o.textContent.startsWith('P1')).textContent) }); await page.click(X.T.load);
  X.eq(await D('asked'), { title: 'Same student, new name?', text: 'Tick it only if this is the same student. If not, the records stay with Tom Ek.', pairs: [`Tom Ek → Nia Cole (${X.say(2)})`], ticked: 0, buttons: ['keep: Not the same: keep apart', 'cancel: Cancel'], focus: 'keep' }, 'the question');
  X.eq((await a11yScan(page, { include: '#leaveAsk' })).map(v => v.id), [], 'axe');
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Space'); X.eq((await D('asked')).buttons[0], `keep: Move ${X.say(2)} to Nia Cole`, 'ticked by keyboard: the button says so');
  await page.keyboard.press('Escape'); X.eq([await X.raw(), await D('said'), await page.evaluate(() => '#' + document.activeElement.id)], [was, 'Nothing was changed.', X.T.load], 'Escape changes nothing and gives the focus back');
  await page.click(X.T.load); X.eq((await D('asked')).ticked, 0, 'every tick is off again'); await X.again(); X.eq(await X.raw(), was, 'a page closed on the question changes nothing');
  await D('load', 'P1'); await page.keyboard.press('Enter');
  X.eq(await X.marks(), { 'Tom Ek': ['m1t', 'm2t'], 'Kai Oduya': ['m1k'] }, 'Enter keeps them apart: Nia Cole starts with nothing');
  X.eq([await D('said'), await D('kept')], ['Loaded 3 students from P1. Kept, not on the roster: Tom Ek.', [`Tom Ek (${X.say(2)})`]], '... and it is said');
  await D('load', 'P1'); X.eq(await D('asked'), null, 'asked once');
  await X.put(was); await X.again(); await D('load', 'P1'); await page.check('#leaveAsk label input'); await X.btn('keep');
  X.eq([await X.marks(), await D('said'), await D('kept')], [{ 'Nia Cole': ['m1t', 'm2t'], 'Kai Oduya': ['m1k'] }, `Loaded 3 students from P1. Moved ${X.say(2)} to Nia Cole.`, []], 'ticked: the records follow');
  await D('load', 'P1'); X.eq(await D('asked'), null, 'and it is not asked again');
  // the same words need no question, another order, an accent or a sign does
  await hub(page, { P1: over(over(P1, 'a1', 'Nia Cole'), 'a3', 'Oduya, KAI'), P2 }); await D('load', 'P1');
  X.eq([await D('asked'), (await X.marks())['Oduya, KAI']], [null, ['m1k']], "'Oduya, KAI' for 'Kai Oduya' follows without a question");
  for (const other of ['Oduya Kai', 'Kai Odúya', 'Kai Oduya *', 'Kay Oduya']) {
    await hub(page, { P1: over(over(P1, 'a1', 'Nia Cole'), 'a3', other), P2 }); await D('load', 'P1'); X.ok(await D('asked'), `'${other}' is asked about`); await X.btn('cancel');
  }
});

await block('a namesake of another class', async (X, page, D) => {
  // a list typed for P2, whose Tom is another child than P1's
  await hub(page, { P1, P2 }); await X.again(); await D('type', ['Tom Ek', 'Zoe Lind']); await D('record', 'Tom Ek', 'm1p2');
  await X.again(); await hub(page, { P1: over(P1, 'a1', 'Tom Ekman'), P2 }); await X.again();
  X.eq(await X.marks(), { 'Tom Ek': ['m1p2'] }, "P1's Tom renamed, the page opened: P2's Tom keeps his records");
  await D('load', 'P1'); let q = await D('asked'); if (q) await X.btn('keep');
  X.eq(await X.marks(), { 'Tom Ek': ['m1p2'] }, "... also when P1 is loaded there");
  X.eq(await D('kept'), [`Tom Ek (${X.say(1)})`], '... and he is listed as not on the roster');
  // the same name, two children: P1's Tom has records, P2 is loaded into the section
  await page.evaluate(k => localStorage.removeItem(k), X.T.key); await X.start({ 'Tom Ek': 2 }); await D('load', 'P2');
  q = await D('asked'); X.eq([q && q.title, q && q.pairs, q && q.text], ['Is this the same Tom Ek?', [`Tom Ek, now the one of P2 (${X.say(2)})`], 'Tick it only if this is the same student. If not, the records stay apart, under “Tom Ek (earlier)”.'], 'another roster with a Tom Ek of its own: asked');
  await X.btn('keep'); await D('record', 'Tom Ek', 'm9b');
  X.eq(await X.marks(), { 'Tom Ek': ['m9b'], 'Tom Ek (earlier)': ['m1t', 'm2t'] }, 'not the same: two sets of records');
  // and back: each Tom finds his own
  await D('load', 'P1'); q = await D('asked'); X.eq(q && q.pairs.length, 2, 'P1 again: both are asked about');
  for (const [i, t] of q.pairs.entries()) if (t.startsWith('Tom Ek (earlier) →')) await D('tick', i);
  X.eq((await D('asked')).buttons[0], 'keep: The same for 1, keep the others apart', 'the button counts'); await X.btn('keep');
  X.eq(await X.marks(), { 'Tom Ek (earlier)': ['m9b'], 'Tom Ek': ['m1t', 'm2t'] }, "P1's Tom has his own again, P2's stay apart");
  await D('load', 'P1'); X.eq(await D('asked'), null, 'asked once');
  // a new row for the name, and a name that was away
  await hub(page, { P1: [['n1', 'Tom Ek'], ...P1.slice(1)], P2 }); await D('load', 'P1'); X.eq((await D('asked')).pairs[0].startsWith('Tom Ek, a new entry on the roster ('), true, 'the same name under a new id: asked'); await D('tick', 0);
  X.eq((await D('asked')).buttons[0], 'keep: The same Tom Ek: the records stay', 'ticked'); await X.btn('keep'); X.eq((await X.marks())['Tom Ek'], ['m1t', 'm2t'], '... the same: they stay'); await D('load', 'P1'); X.eq(await D('asked'), null, '... asked once');
  await hub(page, { P1: P1.slice(1), P2 }); await D('load', 'P1'); X.eq(await D('asked'), null, 'a student who left: kept without a question'); X.ok((await D('kept')).includes(`Tom Ek (${X.say(2)})`), '... in the list of names kept');
  await hub(page, { P1, P2 }); await D('load', 'P1'); X.ok((await D('asked')).pairs.some(t => t.startsWith('Tom Ek, on the roster again (')), 'back on the roster: asked'); await X.btn('keep');
  X.eq((await X.marks())['Tom Ek (earlier 2)'], ['m1t', 'm2t'], '... not the same: a name of its own beside the first');
});

await block('two students whose names differ by a capital', async (X, page, D) => {
  const L = [['a1', 'Tom Ek'], ['a9', 'Ek, Tom'], ['a3', 'Kai Oduya']]; await X.start({ 'Tom Ek': 1 }, { P1: L, P2 }); await hub(page, { P1: L.slice(1), P2 }); await D('load', 'P1');
  X.eq([await D('asked'), await X.marks(), await D('kept')], [null, { 'Tom Ek': ['m1t'] }, [`Tom Ek (${X.say(1)})`]], 'the one who stays does not get the records of the one who left');
});

await block('typed', async (X, page, D) => {
  await X.start({ 'Tom Ek': 2, 'Ada Byron': 1 }); await D('type', ['Ada Byron', 'Kai Oduya', 'Tomas Ek']);
  X.eq((await D('asked')).pairs, [`Tom Ek → Tomas Ek (${X.say(2)})`], 'one name written for another: asked'); await X.btn('keep');
  X.eq([await X.marks(), await D('kept')], [{ 'Tom Ek': ['m1t', 'm2t'], 'Ada Byron': ['m1a'] }, [`Tom Ek (${X.say(2)})`]], '... kept apart');
  await D('type', ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Tomas Ek']); X.eq((await D('asked')).pairs, [`Tom Ek, typed again (${X.say(2)})`], 'the old name typed again: asked'); await X.btn('cancel');
  X.eq(await page.evaluate(() => window.D.list(window.D.sets()[window.D.now()])), ['Ada Byron', 'Kai Oduya', 'Tomas Ek'], '... Cancel: the list is as it was');
  await settle(page, 80); await D('type', []); X.eq([await D('asked'), Object.keys(await X.marks()).length, (await D('kept')).length], [null, 2, 2], 'the list emptied: nothing is dropped');
});

await block('typed, then straight to a card', async (X, page) => {
  /* the tap that leaves the box of names is the press that ends the typing: the card under it is not drawn again before it counts */
  await page.focus('#namesInput'); await page.keyboard.type('Tom Ek\nAda Byron'); await page.click('.student-card[data-name="Tom Ek"]');
  const s = await page.evaluate(() => window.D.sets()[window.D.now()]); X.eq(X.id === '008' ? s.points : s.outNow.map(o => o.name), X.id === '008' ? { 'Tom Ek': 1 } : ['Tom Ek'], 'the tap counts');
}, ['008', '001']);

const JOIN = { points: 'Points are added up; where both have a daily target or a team, the one of the new name stays.', passes: 'All passes of both are then under the one name.', reading: 'The logs, finished books and notes of both are then under the one name.', contracts: 'A signature or a payment of either then counts; where both are signed, the date of the new name stays.' };
await block('names that are kept', async (X, page, D) => {
  await X.start({ 'Tom Ek': 2, 'Ada Byron': 1 }); await hub(page, { P1: over(P1, 'a1', 'Tomas Ek'), P2 }); await D('load', 'P1'); await X.btn('keep'); await D('record', 'Tomas Ek', 'm7w');
  if (await page.$('.nr-kept:not([open])')) await page.click('.nr-kept summary');
  X.eq(await page.innerText('.nr-kept summary'), 'Not on the roster (1): Tom Ek', 'the head names them');
  X.eq((await a11yScan(page, { include: '.nr-kept' })).map(v => v.id), [], 'axe');
  if (SHOTS) await page.locator('.card', { has: page.locator('.nr-kept') }).first().screenshot({ path: `${SHOTS}/${X.id}-kept.png` });
  await page.click('.nr-kept li button:first-of-type'); X.eq([await page.$eval('#leaveAskPick', s => [s.value, s.options[1].textContent]), await page.isDisabled('#leaveAsk [data-answer="move"]')], [['', 'Tomas Ek'], true], 'Same student as: nobody chosen, the likely one first');
  await page.selectOption('#leaveAskPick', 'Tomas Ek');
  X.eq(await page.innerText('#leaveAsk [role=status] p'), `Tom Ek’s ${X.say(2)} will be under Tomas Ek. Tomas Ek has ${X.say(1)} already: they are put together, and cannot be told apart afterwards. ${JOIN[X.T.kind]} Tom Ek is then off this list.`, '... it says what it does');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${X.id}-same.png` });
  const was = await X.raw(); await page.click('#leaveAsk [data-answer="cancel"]'); X.eq(await X.raw(), was, '... Cancel changes nothing');
  await D('keptBtn', 'Tom Ek', 0); await D('same', 'Tomas Ek'); X.eq([Object.fromEntries(Object.entries(await X.marks()).map(([n, l]) => [n, l.sort()])), await D('kept')], [{ 'Tomas Ek': ['m1t', 'm2t', 'm7w'], 'Ada Byron': ['m1a'] }, []], '... Move puts them together');
  if (X.id === '008') X.eq(await page.evaluate(() => window.D.totals(window.D.sets()[window.D.now()])), { 'Tomas Ek': 3, 'Ada Byron': 1 }, '... the points added up');
  await D('load', 'P1'); X.eq(await D('asked'), null, '... and nothing is asked again');
  await D('type', ['Tomas Ek', 'Kai Oduya']); await page.evaluate(() => { document.querySelector('.nr-kept').open = true; }); await page.click('.nr-kept li button:last-of-type');
  X.eq(await D('asked'), { title: `Remove Ada Byron and ${X.say(1)}?`, text: 'This cannot be undone.', pairs: [], ticked: 0, buttons: ['cancel: Cancel', `remove: Remove Ada Byron and ${X.say(1)}`], focus: 'cancel' }, 'Remove asks'); await page.keyboard.press('Enter'); X.eq((await D('kept')).length, 1, '... Enter keeps');
  await D('keptBtn', 'Ada Byron', 1); await X.btn('remove'); X.eq([Object.keys(await X.marks()), await D('kept'), await D('said')], [['Tomas Ek'], [], `Removed Ada Byron and ${X.say(1)}.`], '... Remove removes her, nobody else');
});

await block('onto a name with records of its own', async (X, page, D) => {
  await X.start({ 'Tom Ek': 2 }); await D('type', ['Ada Byron', 'Kai Oduya', 'Nia Cole', 'Mia Roth']); await D('record', 'Nia Cole', 'm5w');
  await hub(page, { P1: over(P1, 'a1', 'Nia Cole'), P2 }); await D('load', 'P1'); const q = await D('asked');
  X.eq([q.pairs, q.text.endsWith(JOIN[X.T.kind])], [[`Tom Ek → Nia Cole (${X.say(2)}). Nia Cole has ${X.say(1)} already: ticked, they are put together`], true], 'the question says so'); await X.btn('keep');
  X.eq(await X.marks(), { 'Tom Ek': ['m1t', 'm2t'], 'Nia Cole': ['m5w'] }, 'unticked: apart');
});

await block('storage full, and a second tab while the question stands', async (X, page, D) => {
  await X.start({ 'Tom Ek': 1, 'Ada Byron': 1 }); await hub(page, { P1: over(over(P1, 'a1', 'Nia Cole'), 'a2', 'Bea Li'), P2 }); await D('load', 'P1'); const was = await X.raw();
  X.eq((await D('asked')).pairs.length, 2, 'two names');
  await page.evaluate(k => { const set = Storage.prototype.setItem; window.free = () => { Storage.prototype.setItem = set; }; Storage.prototype.setItem = function (a, b) { if (a === k) throw new DOMException('full', 'QuotaExceededError'); set.call(this, a, b); }; }, X.T.key);
  await D('tick', 0); await X.btn('keep'); X.eq([await X.raw(), await D('said')], [was, 'Nothing was changed: this browser’s storage is full or blocked.'], 'refused: nothing of it, and it says so');
  X.ok(!/Nia Cole/.test(await page.inputValue(X.T.box)), '... the page too'); await page.evaluate(() => window.free());
  await D('load', 'P1'); const other = await page.context().newPage(); await open(other, BASE, X.id); await other.evaluate(() => window.D.record('Kai Oduya', 'm8k')); await settle(page, 80);
  X.ok(await D('asked'), 'the question stands'); await D('tick', 0); await X.btn('keep');
  X.eq([(await D('asked')).text.startsWith('Something was changed in another tab meanwhile'), (await D('asked')).ticked, (await X.marks())['Kai Oduya']], [true, 0, ['m8k']], 'another tab recorded something: asked again, with why, every tick off');
  await other.evaluate(l => { localStorage.setItem('np_rosters', JSON.stringify({ P1: l })); }, ['Ada Byron', 'Kai Oduya']); await X.btn('keep'); X.ok(await D('asked') === null || /meanwhile/.test((await D('asked')).text), 'the roster changed meanwhile: not the old answer');
  if (await D('asked')) await X.btn('keep');
  X.eq(Object.values(await X.marks()).flat().sort(), ['m1a', 'm1t', 'm8k'], 'nothing is lost');
});

await block('sections', async (X, page, D) => {
  await X.start({ 'Tom Ek': 1 }); await D('rename', 'Period 1'); const word = X.T.sw === '#setSwitch' ? 'section' : 'class';
  await D('add', 'Period 2'); X.ok((await D('options')).includes('Period 2'), 'a new section is in the list at once'); X.eq(await page.$eval(X.T.sw, s => s.value), 'Period 2', '... and chosen');
  for (const n of ['Period 1', ' period  1 ']) {
    const was = await page.evaluate(() => JSON.stringify(window.D.sets()['Period 1'])); await D('open', 'Period 2'); await D('add', n);
    X.eq([await D('now'), await page.evaluate(() => JSON.stringify(window.D.sets()['Period 1'])) === was, await D('said')], ['Period 1', true, `There is already a ${word} “Period 1”. It is open now; nothing in it was changed.`], `New "${n}" opens the one there is`);
  }
  await D('open', 'Period 2'); const was = await X.raw(); await D('rename', 'PERIOD 1');
  X.eq([await D('now'), await X.raw()], ['Period 2', was], 'renamed onto another: refused, the old name back');
  X.ok(/There is already a section “Period 1”/.test(await D('said')) || await page.evaluate(() => /A class named "Period 1" already exists/.test(window.D.alerted)), '... with the reason');
  await D('rename', 'period 2'); X.eq([await D('now'), (await D('options')).length], ['period 2', 2], 'its own name in small letters is fine');
  await page.evaluate(() => { window.D.yes = false; }); await D('open', 'Period 1'); await D('del'); X.ok((await D('options')).includes('Period 1'), 'Delete asks, and No keeps');
  if (X.id === '033') {
    await page.evaluate(() => { window.D.yes = true; }); const gone = await page.evaluate(() => window.D.sets()['Period 1']); await D('del'); await D('add', 'Period 1'); await D('type', ['New Kid']); await page.click('#undoBtn');
    X.eq(await page.evaluate(() => [window.D.sets()['Period 1'].roster, window.D.sets()['Period 1 (restored)']]), [['New Kid'], gone], 'Undo of a delete does not write over a class made since, and brings all of it back');
  }
});

await block('what the class sees', async (X, page, D) => {
  await X.start({ 'Tom Ek': 3, 'Ada Byron': 1 }); await D('type', ['Ada Byron', 'Kai Oduya']);
  const s = () => page.evaluate(() => window.D.sets()[window.D.now()]);
  if (X.id === '008') {
    X.eq(await page.$$eval('.student-card', l => l.map(c => c.dataset.name)), ['Ada Byron', 'Kai Oduya'], 'the board');
    await page.selectOption('#displayMode', 'total'); X.ok(/\+1/.test(await page.innerText('#studentGrid')) && /2 students/.test(await page.innerText('#studentGrid')), 'the class total'); await page.selectOption('#displayMode', 'full');
    X.ok(/Tom Ek \(not on the roster\)/.test(await page.innerText('#activityFeed')), 'the activity list says it'); await page.click('#printBtn'); const sheet = await page.$eval('#printArea', e => e.textContent);
    X.ok(!/Tom Ek/.test(sheet) && /Other\+11/.test(sheet), 'the report is about the students on it: ' + sheet.replace(/\s+/g, ' ').slice(-90));
    await D('archive'); const day = (await s()).history[0]; X.eq(day.rows.map(r => [r.name, r.points]), [['Ada Byron', 1], ['Kai Oduya', 0], ['Tom Ek', 3]], 'a day filed after he left keeps his points of today');
    X.ok(/Tom Ek \(not on the roster\)/.test(await page.innerText('#cumulativeWrap')) && /2 students and 1 not on the roster/.test(await page.innerText('#termWrap')), 'the totals and the term view say it'); X.eq(await page.$$eval('#summaryStudent option, #goalStudent option', l => l.filter(o => o.value === 'Tom Ek').length), 0, 'no summary, no target');
    await page.click('#awardAllBtn'); X.eq(Object.keys((await s()).points).sort(), ['Ada Byron', 'Kai Oduya'], 'Award everyone leaves him out');
  }
  if (X.id === '001') {
    X.eq(await page.$$eval('.student-card', l => l.map(c => c.dataset.name)), ['Ada Byron', 'Kai Oduya'], 'the board'); X.ok(/Tom Ek \(not on the roster\)/.test(await page.innerText('#activityFeed')) && /Tom Ek \(not on the roster\)/.test(await page.innerText('#weeklyWrap')), 'the lists say it');
    await page.click('#printBtn'); X.eq(await page.$$eval('#printBody tr', l => l.filter(r => /^Tom Ek \(not on the roster\)/.test(r.textContent)).length), 3, 'the printed log says it'); X.eq(await page.$$eval('.approval-toggle', l => l.map(b => b.dataset.name)), ['Ada Byron', 'Kai Oduya'], 'the approval list');
  }
  if (X.id === '033') {
    X.eq(await page.$$eval('#summaryTableBody tr', l => l.map(r => r.cells[0].textContent)), ['Ada Byron', 'Kai Oduya'], 'the summary'); await page.click('#printReportsBtn'); X.eq(await page.$$eval('#printArea .rep-page', l => l.length), 2, 'two reports'); X.ok(!/Tom Ek/.test(await page.$eval('#printArea', e => e.textContent)), '... none for him');
    await page.click('#dashBtn'); X.ok(!/Tom Ek/.test(await page.innerText('#dashStage')), 'the dashboard');
  }
  if (X.id === '013') {
    await D('record', 'Ada Byron', 'm2s'); X.eq(await page.innerText('#summaryCount'), '1 of 2 signed', 'the count'); await page.click('#printMissingBtn'); X.ok(!/Tom Ek/.test(await page.$eval('#printMissingBody', e => e.textContent)), 'the missing list');
    await page.click('#printFormsBtn'); X.eq(await page.$$eval('.form-page', l => l.length), 2, 'a form for each student on the list'); X.eq(await page.evaluate(() => window.LSCT_TEST.processScannedCode(window.LSCT_TEST.buildStudentCodeText(JSON.parse(localStorage.lsct_sections_v1)[document.getElementById('sectionName').value].documents[0].id, 'Tom Ek')).status), 'unknown-student', 'a scanned code');
  }
});

await block('008 the joined day', async (X, page, D) => {
  // both names filed on one day, with targets, teams, purchases and a note home
  const day = (rows, iso) => ({ date: 'Dec 1, 2026', iso, rows: rows.map(([name, points, goal, note]) => ({ name, points, pos: points, neg: 0, goal, notes: note ? [{ label: 'On Task', delta: 1, note }] : [] })) });
  const sec = { name: 'P1', namesText: 'Tomas Ek\nAda Byron', tags: [], points: { 'Tom Ek': 2, 'Tomas Ek': 1 }, posCount: { 'Tom Ek': 2, 'Tomas Ek': 1 }, negCount: {}, log: [], goals: { 'Tom Ek': 5, 'Tomas Ek': 3 }, teams: [{ id: 'tm1', name: 'A', color: '' }, { id: 'tm2', name: 'B', color: '' }], teamOf: { 'Tom Ek': 'tm1' },
    teamBank: { tm1: 7, tm2: 0 }, teamDay: {}, teamLog: [], rewards: [{ id: 'r', label: 'Pencil', cost: 1 }], spend: [{ id: 's1', name: 'Tom Ek', cost: 1, label: 'Pencil', iso: '2026-12-01' }], noteHome: { 'Tom Ek': '2026-12-01' }, storeCarry: { earned: { 'Tom Ek': 4 }, spent: { 'Tom Ek': 1, 'Tomas Ek': 2 } },
    history: [day([['Tom Ek', 3, 5, 'm1t'], ['Tomas Ek', 2, null, 'm1u'], ['Ada Byron', 1, null, '']], '2026-12-01'), day([['Tom Ek', 1, 5, '']], '2026-11-30')], rosterName: '', idNames: { a1: 'Tom Ek' } };
  await X.put(JSON.stringify({ current: 'P1', sets: { P1: sec } })); await X.again(); X.eq(await D('kept'), ['Tom Ek (6 points entries and 1 purchase)'], 'what he has');
  await D('keptBtn', 'Tom Ek', 0); await D('same', 'Tomas Ek'); const s = await page.evaluate(() => window.D.sets().P1);
  X.eq([s.points, s.posCount, s.goals, s.teamOf, s.spend[0].name, s.noteHome, s.storeCarry, s.idNames, s.teamBank.tm1], [{ 'Tomas Ek': 3 }, { 'Tomas Ek': 3 }, { 'Tomas Ek': 3 }, { 'Tomas Ek': 'tm1' }, 'Tomas Ek', { 'Tomas Ek': '2026-12-01' }, { earned: { 'Tomas Ek': 4 }, spent: { 'Tomas Ek': 3 } }, { a1: 'Tomas Ek', 'same:a1': 'Tomas Ek' }, 7], 'every part, and the answer beside the id (AI-503)');
  X.eq(s.history.map(h => h.rows.map(r => [r.name, r.points, r.pos, r.goal, r.notes.length])), [[['Tomas Ek', 5, 5, 5, 2], ['Ada Byron', 1, 1, null, 0]], [['Tomas Ek', 1, 1, 5, 0]]], 'the days');
}, ['008']);

for (const zone of ['America/New_York', 'Pacific/Auckland']) for (const [time, want] of [['2026-12-10T20:30:00', '2026-12-10'], ['2026-12-11T00:30:00', '2026-12-11']]) {
  const label = `008 the day filed at ${time.slice(11, 16)} in ${zone}`; if (ONLY && !label.includes(ONLY)) continue;
  const ctx = await browser.newContext({ timezoneId: zone, locale: 'en-US' }), page = await ctx.newPage(), off = { 'America/New_York': '-05:00', 'Pacific/Auckland': '+13:00' }[zone];
  await page.clock.setFixedTime(new Date(time + off)); await open(page, BASE, '008'); const D = (g, ...a) => page.evaluate(([g, a]) => window.D[g](...a), [g, a]);
  await D('type', ['Tom Ek']); await D('record', 'Tom Ek', 'm1'); await D('archive');
  eq(await page.evaluate(() => window.D.sets()[window.D.now()].history.map(h => [h.date, h.iso])), [[new Date(want + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }), want]], label);
  await page.click('#termLast30'); eq((await page.innerText('#termWrap')).startsWith('1 archived day'), true, label + ': in the last 30 days');
  /* a day filed by the page before AI-504: the UTC date beside the local one, read by the local one and left as it is */
  const utc = new Date(time + off).toISOString().slice(0, 10); await page.evaluate(iso => { const s = JSON.parse(localStorage.getItem('behavior-points-tracker-sections')); s.sets[s.current].history[0].iso = iso; localStorage.setItem('behavior-points-tracker-sections', JSON.stringify(s)); }, utc);
  const raw = await page.evaluate(() => localStorage.getItem('behavior-points-tracker-sections')); await page.reload(); await page.fill('#termTo', want); await page.fill('#termFrom', want); await settle(page, 40);
  eq([(await page.innerText('#termWrap')).startsWith('1 archived day'), await page.evaluate(() => localStorage.getItem('behavior-points-tracker-sections')) === raw], [true, true], label + ': an older entry is read by its local date and not rewritten'); await ctx.close();
}

/* sizes: a long class, long names, every tick; the page is not wider than the window and the buttons can be reached */
const LONG = Array.from({ length: 30 }, (_, i) => ['z' + i, `Maximiliana-Alexandrina ${String.fromCharCode(65 + i % 26)}${i > 25 ? 'x' : ''}. Featherstonehaugh-Cholmondeley`]);
await block('sizes', async (X, page, D) => {
  await hub(page, { P1: LONG }); await X.again(); await D('load', 'P1'); for (let i = 0; i < 8; i++) await D('record', LONG[i][1], 'm' + i + 'z');
  const next = LONG.map(([id, n], i) => [id, i < 7 ? n.replace('Maximiliana', 'Wilhelmina') : n]).filter((x, i) => i !== 7); await hub(page, { P1: next });
  for (const [w, h] of [[1280, 720], [1024, 768], [360, 640]]) for (const dark of [false, true]) {
    await page.setViewportSize({ width: w, height: h }); await page.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark); await D('load', 'P1'); await settle(page, 60);
    const at = `${w}x${h}${dark ? ' dark' : ''}`, m = await page.evaluate(() => { const d = document.getElementById('leaveAsk').getBoundingClientRect(); return { in: d.left >= 0 && d.right <= innerWidth && d.top >= 0 && d.bottom <= innerHeight, wide: document.documentElement.scrollWidth <= document.documentElement.clientWidth, over: [...document.querySelectorAll('#leaveAsk *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.tagName),
      btns: [...document.querySelectorAll('#leaveAsk button')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }) }; });
    X.eq(m, { in: true, wide: true, over: [], btns: true }, at + ': the question'); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${X.id}-ask-${w}${dark ? '-dark' : ''}.png` }); await page.keyboard.press('Escape');
  }
  await D('load', 'P1'); await page.click('#leaveAsk .la-all'); X.eq((await D('asked')).buttons[0], 'keep: The same for all 7', 'Tick all'); await page.click('#leaveAsk .la-all'); await X.btn('keep'); await page.evaluate(() => { document.querySelector('.nr-kept').open = true; });
  X.eq((await D('kept')).length, 8, 'eight names kept');
  for (const w of [360, 1024, 1280]) { await page.setViewportSize({ width: w, height: 720 }); await settle(page, 60); X.eq(await page.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, [...document.querySelectorAll('.nr-kept *')].filter(e => e.tagName !== 'UL' && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length]), [true, 0], w + ': the names that are kept'); if (SHOTS) await page.locator('.nr-kept').screenshot({ path: `${SHOTS}/${X.id}-kept-${w}.png` }); }
});

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
