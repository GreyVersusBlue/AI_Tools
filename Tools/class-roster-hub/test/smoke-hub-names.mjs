// smoke-hub-names.mjs: 006 Class Roster Hub asks, when a class is saved, whether another name in a row is the same student (AI-508).
//
//   node Tools/class-roster-hub/test/smoke-hub-names.mjs   (npm run test:hub-names; port 11830)      ONLY=<part of a label>  SHOTS=<folder>
//
// Everything through the page's real controls; the stores are only read. Before AI-508 a name typed over a row kept the row's id, and
// with it the other child's preferred name, how it is said and the flags. Invented children only.
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { hands, FILE } from './_hub-hands.mjs';
const PORT = 11830, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0;
const ok = (c, t) => { if (c) passed++; else { failed++; console.log('  FAIL ' + t); } return c; };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
async function block(name, run, size = { width: 1280, height: 900 }) {
  if (ONLY && !name.includes(ONLY)) return;
  const page = await prepPage(browser, BASE, size), errs = [], real = []; page.setDefaultTimeout(5000);
  page.on('pageerror', e => errs.push(String(e.message))); page.on('dialog', d => { real.push(d.message()); d.accept(); });
  try { const H = await hands(page, BASE); await H.go(); await run(H, page); eq(errs, [], name + ': no page error'); eq(real, [], name + ': no confirm() or prompt() of the browser'); }
  catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack || e.message || e).split('\n').slice(0, 3).join(' ')}`); }
  await page.context().close();
}
const shot = (page, n, o) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${n}.png`, ...o }) : null);
const NAMES = ['Tom Ek', 'Ada Ruiz', 'Ben Ott', 'Mia Kim'], THINGS = { 'Tom Ek': ['Tommy', 'TOM', true], 'Ada Ruiz': ['Addie', '', false] };
const thing = (name, pf = '', sy = '', no = false) => ({ name, pf, sy, no }), TOM = thing('Tom Ek', 'Tommy', 'TOM', true), ADA = thing('Ada Ruiz', 'Addie');
const P1 = async H => (await H('world')).P1;

await block('typed over', async (H, page) => {
  await H.make('P1', NAMES, THINGS);
  const id = (await P1(H)).ids['Tom Ek'], before = await H('store');
  await H.over('Tom Ek', 'Nia Cole'); await page.click('#saveBtn');
  let q = await H('asked');
  eq(q && [q.title, q.pairs, q.ticked, q.focus], ['Same student, new name?', ['Tom Ek → Nia Cole (goes by Tommy, how to say the name, no cold call)'], 0, 'keep'], 'another child\'s name typed over a row: the save asks, nothing is ticked, the safe answer has the focus');
  if (!q) return;
  eq(await H('store'), before, '... and nothing is stored while it stands'); eq(await H('said'), '', '... no old "Saved" stands behind it');
  await H('answer', [false]);
  let w = await P1(H);
  eq(w.list['Nia Cole'], thing('Nia Cole'), 'not ticked: Nia has nothing of Tom\'s'); ok(w.ids['Nia Cole'] !== id, '... and a new id');
  eq(w.away, [TOM], '... Tom is in the archived students, with his name, how to say it and his flag'); eq((await H('rows'))[0], { name: 'Nia Cole', pf: '', sy: '', no: false }, '... and the page shows it so');
  ok(/Tom Ek is in the archived students now/.test(await H('said')), 'the page says where he is'); eq(await page.evaluate(() => document.activeElement.id), 'saveBtn', 'the focus is back on Save');
  await H.reload(); eq((await P1(H)).away, [TOM], 'a reload throws nothing of his away');
  eq(await page.textContent('#archivedStudentList li'), 'Tom Ek (goes by Tommy, say: TOM, no cold call)Restore', 'the list of archived students says what is kept');
  await H('restore', 0); w = await P1(H); eq([w.list['Tom Ek'], w.ids['Tom Ek'] === id, w.away], [TOM, true, []], 'Restore gives everything back, and his id');
  await H.over('Tom Ek', 'Tom Eck'); await H('save'); await H('answer', [true]); w = await P1(H);
  eq([w.list['Tom Eck'], w.ids['Tom Eck'] === id, w.away], [{ ...TOM, name: 'Tom Eck' }, true, []], 'ticked: the same student, the id and all of it stay');
});

await block('no question', async H => {
  await H.make('P1', NAMES); const id = (await P1(H)).ids;
  await H.over('Tom Ek', 'Tom Eck'); await H('save'); eq(await H('asked'), null, 'a typo mended a minute after the class was typed: no question'); ok((await P1(H)).ids['Tom Eck'] !== id['Tom Ek'], '... and a new id'); eq((await P1(H)).away, [], '... nobody is archived');
  await H('detail', 0, 'pf', 'Tommy'); await H('save'); const t = (await P1(H)).ids['Tom Eck'];
  for (const n of ['TOM ECK', 'Tom  Eck', 'Eck, Tom']) { await H('name', 0, n); await H('save'); eq(await H('asked'), null, n + ': the same words, no question'); }
  eq([(await P1(H)).ids['Eck, Tom'], (await P1(H)).list['Eck, Tom'].pf], [t, 'Tommy'], '... and everything stays');
  await H.make('P2', ['Kai Day', 'Eva Lee'], { 'Kai Day': ['K'], 'Eva Lee': ['E'] }); const two = (await H('world')).P2;
  await H('name', 0, 'Eva Lee'); await H('name', 1, 'Kai Day'); await H('save'); eq(await H('asked'), null, 'two names exchanged: no question');
  const now = (await H('world')).P2; eq([now.list['Kai Day'], now.list['Eva Lee'], now.ids['Kai Day']], [two.list['Kai Day'], two.list['Eva Lee'], two.ids['Kai Day']], '... everything stays with its name');
});

await block('text list', async H => {
  await H.make('P1', NAMES, THINGS);
  await H('text', ['Tom Eck', 'Ada Ruiz', 'Ben Ott', 'Mia Kim']); await H('save'); eq((await H('asked') || {}).pairs, ['Tom Ek → Tom Eck (goes by Tommy, how to say the name, no cold call)'], 'a line of the text list changed: asked'); await H('answer', [true]); eq((await P1(H)).list['Tom Eck'], { ...TOM, name: 'Tom Eck' }, '... ticked: it all stays (it was lost without a word)');
  await H('text', ['Ben Ott', 'Mia Kim', 'Ada Ruiz']); await H('save'); eq(await H('asked'), null, 'a line taken out is no question'); eq((await P1(H)).away, [{ ...TOM, name: 'Tom Eck' }], '... he is archived with what is his'); ok(/Tom Eck is in the archived students/.test(await H('said')), '... and the page says so');
  await H.make('P2', ['Tom Ek', 'Ek, Tom'], { 'Tom Ek': ['one'], 'Ek, Tom': ['two'] });
  await H('text', ['Ek Tom', 'Tom Ek', 'Ek, Tom']); await H('save'); const l = (await H('world')).P2.list; eq([l['Tom Ek'].pf, l['Ek, Tom'].pf, l['Ek Tom'].pf], ['one', 'two', ''], "'Tom Ek', 'Ek, Tom' and 'Ek Tom' on one list: each keeps its own");
});

await block('files', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H.make('P2', ['Kai Day', 'Eva Lee'], { 'Kai Day': ['K'] });
  const before = await H('store');
  await H.files([{ name: 'all.csv', rows: [['Name', 'Class'], ['Tom Eck', 'P1'], ['Ada Ruiz', 'P1'], ['Ben Ott', 'P1'], ['Mia Kim', 'P1'], ['Kay Day', 'P2'], ['Eva Lee', 'P2']] }], { split: true });
  const q = await H('asked'); eq(q && q.pairs, ['Tom Ek → Tom Eck, P1 (goes by Tommy, how to say the name, no cold call)', 'Kai Day → Kay Day, P2 (goes by K)'], 'a file for two classes: one question for both, each line with its class');
  await page.keyboard.press('Escape'); await settle(page, 30); eq([await H('store') === before, await H('importing'), await page.textContent('#importSummary')], [true, true, 'Nothing is imported yet.'], 'Escape: nothing is imported, and the file is still open');
  await page.click('#importConfirmBtn'); await H('answer', [true, false]); const w = await H('world');
  eq([w.P1.list['Tom Eck'].pf, w.P2.list['Kay Day'].pf, w.P2.away.map(x => x.pf)], ['Tommy', '', ['K']], 'each line has its own answer');
  await H('open', 'P1'); await H.files([{ name: 'P1.csv', rows: [['Name'], ['Zoe Lee'], ['Leo Cole'], ['Sam Day']] }], { replace: true }); await H('save'); eq(await H('asked'), null, 'another class in place of the list: no guesses'); eq((await P1(H)).away.map(x => x.pf).sort(), ['Addie', 'Tommy'], '... whoever had something is archived');
  await H.files([{ name: 'P1.csv', rows: [['Name'], ['Zoe Lee'], ['Leo Cole']] }, { name: 'P2.csv', rows: [['Name'], ['Kai Day'], ['Eva Lee']] }]); await page.click('#importConfirmBtn');
  eq((await H('asked') || {}).pairs, ['Kai Day, archived and now on the list again (goes by K)'], 'two files, two classes: the name of an archived student is back, and that is asked'); await H('answer', [true]); eq((await H('world')).P2.list['Kai Day'].pf, 'K', '... ticked, it is all back');
});

await block('other presses that save', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H.make('P2', ['Kai Day', 'Tom Ek'], { 'Kai Day': ['K'] }); await H('open', 'P1');
  await H.over('Tom Ek', 'Nia Cole'); await H('arch', 2); ok(await H('asked'), 'Arch of another row saves the list, so it asks first'); await H('answer', [false]);
  let w = await P1(H); eq([Object.keys(w.list), w.away], [['Nia Cole', 'Ada Ruiz', 'Mia Kim'], [TOM, thing('Ben Ott')]], '... then Ben is archived, and Tom with his own things');
  await H.over('Ada Ruiz', 'Zoe Day'); await H('tick', 1); await H('move', 'P2'); ok(await H('asked'), 'Move asks first'); await H('answer', [false]); w = await H('world'); eq([w.P2.list['Zoe Day'], w.P1.away.find(x => x.pf === 'Addie')], [thing('Zoe Day'), ADA], '... Zoe is moved with nothing of Ada\'s');
  await H('restore', 0); await H('tick', (await H('names')).indexOf('Tom Ek')); await H('move', 'P2'); ok(/Nothing was moved: "P2" has Tom Ek already/.test(await H('said')), 'nobody is moved onto a student with the same name'); eq((await P1(H)).list['Tom Ek'], TOM, '... he is where he was');
  await H.over('Tom Ek', 'Eva Lee'); await H('duplicate'); ok(await H('asked'), 'Duplicate asks first'); await H('answer', [true]); w = await H('world'); eq([w['P1 (copy)'].list['Eva Lee'].pf, w.P1.list['Eva Lee'].pf], ['Tommy', 'Tommy'], '... and copies what was answered');
  await H('open', 'P1'); await H.over('Eva Lee', 'Leo Cole'); const csv = downloadText(page, '#exportCsvBtn', { what: 'the CSV' }).catch(e => e); await page.waitForSelector('#leaveAsk[open]'); await H('answer', [false]); const text = String(await csv); ok(/Leo Cole/.test(text) && !/Tommy/.test(text), 'Export asks first: no goes-by name of another child in the file');
  await page.fill('#rosterName', 'P2'); await H('save'); ok(/Not saved: there is another roster called "P2"/.test(await H('said')), 'saved under the name of another class: refused, its list is not replaced'); eq((await H('world')).P2.list['Kai Day'].pf, 'K', '... and is still there');
  await page.fill('#rosterName', 'P9'); await H.over('Zoe Day', 'x').catch(() => {}); await H('save'); if (await H('asked')) await H('answer', [false]); ok((await H('world')).P9 && (await H('world')).P1, 'saved under a new name: a class of its own, the old one stays');
});

await block('flags', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H.over('Ada Ruiz', 'Nia Cole'); const s = await H('store'); await H('flag', 1); eq(await H('store'), s, 'a flag pressed on a name that is not saved yet is not set on the child who had the row'); ok(/Save the roster first: Nia Cole is not saved yet/.test(await H('said')), '... and the page says why');
  await H('save'); await H('answer', [false]); await H('flag', 1); await H.reload(); const w = await P1(H); eq([w.list['Nia Cole'].no, w.away[0].no], [true, false], '... saved, it is hers alone');
  await H('add', 'Zoe Day'); await H('flag', 4); ok(/Save the roster first: Zoe Day is not saved yet/.test(await H('said')), 'nor on a new row, whose flag a reload took away'); await H('save'); await H('flag', 4); eq((await P1(H)).list['Zoe Day'].no, true, '... saved, it is');
  await H('arch', 0); await H.reload(); ok(/1 archived student keeps a flag/.test(await page.textContent('#flagSummary')), 'the bar counts an archived student\'s flag apart: ' + await page.textContent('#flagSummary'));
  await H.make('P2', ['Kai Day']); await H('open', 'P1'); await H('archiveClass'); await H('ok'); await H.reload(); await H('restoreClass', 0); eq((await P1(H)).away.find(x => x.name === 'Tom Ek'), TOM, 'a class archived, the page reloaded, the class restored: flags and archived students are back');
});

await block('left and come back', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H.over('Tom Ek', 'Nia Cole'); await H('add', 'Zoe Day'); const s = await H('store');
  for (const how of ['Escape', 'cancel']) { await H('save'); if (how === 'Escape') await page.keyboard.press('Escape'); else await H('answer', null); await settle(page, 30); eq([await H('store') === s, await H('said'), await H('names')], [true, 'Nothing is saved yet. What you typed is still here: press Save roster when you know.', ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day']], how + ': nothing is saved, the page says so, the text is there'); eq(await page.textContent('#notSaved'), 'Not saved yet.', '... beside the button too'); }
  await H('save'); await H.reload(); eq([await H('asked'), await H('store') === s, await H('names')], [null, true, ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day']], 'a reload while the question stands: nothing saved, nothing lost'); ok(/are back on the screen, and not saved yet/.test(await H('said')), '... and the page says so');
  await H('save'); eq((await H('asked')).pairs.length, 1, '... and Save asks again'); await H('answer', [false]); await H.reload(); eq([await H('said'), await page.textContent('#notSaved')], ['', ''], 'once saved, nothing comes back');
  await H('text', ['Tom Ek', 'Ada Ruiz', 'Ben Ott']); await H('save'); await H.reload(); eq(await page.inputValue('#namesInput'), 'Tom Ek\nAda Ruiz\nBen Ott', 'the text list too'); await H('open', 'P1'); eq(await H('names'), ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day'], 'the class opened again is what is stored'); await H.reload(); eq(await H('said'), '', '... and the text is given up');
});

await block('storage full', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H.over('Tom Ek', 'Nia Cole'); const s = await H('store');
  for (let k = 1; k <= 3; k++) {      // the first, the second or the third key does not go in
    await page.evaluate(k => { let i = 0; window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { if (this === localStorage && ++i === k) throw new DOMException('full', 'QuotaExceededError'); return window.realSet.call(this, a, b); }; }, k);
    await H('save'); await H('answer', [false]); await page.evaluate(() => { Storage.prototype.setItem = window.realSet; });
    eq([await H('store') === s, /^Not saved: this browser’s storage is full/.test(await H('said')), (await H('names'))[0]], [true, true, 'Nia Cole'], `the ${k}. write fails: nothing is stored, the page says so, the text is there`);
  }
  await H('save'); await H('answer', [false]); eq((await P1(H)).away, [TOM], 'and with room again it is saved');
  await page.evaluate(() => { Storage.prototype.setItem = function (a) { if (this === localStorage && a === 'crh_archive_v1') throw new DOMException('full', 'QuotaExceededError'); return window.realSet.apply(this, arguments); }; }); await H('archiveClass'); await H('ok'); ok((await H('world')).P1, 'a class whose copy does not fit the archive is not taken off');
});

await block('two tabs', async (H, page) => {
  await H.make('P1', NAMES, THINGS); const p2 = await page.context().newPage(), G = await hands(p2, BASE); await G.go();
  await G.over('Tom Ek', 'Nia Cole'); await H('add', 'Zoe Day'); await H('save'); await settle(p2, 90); eq(await G('names'), ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim'], 'what is typed here stays while the other tab saves');
  await G('save'); await G('answer', [false]); await settle(page, 90); eq(Object.keys((await P1(G)).list), ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day'], 'both changes are saved'); eq(await H('names'), ['Nia Cole', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Zoe Day'], 'a tab in which nothing was typed shows it at once');
  await H.over('Ada Ruiz', 'Eva Lee'); await H('save'); await G('detail', 1, 'pf', 'Addy'); await G('save'); const s = await H('store'); await H('answer', [false]);
  const q = await H('asked'); ok(q && /another tab meanwhile/.test(q.text) && /goes by Addy/.test(q.pairs[0]), 'changed in the other tab while the question stood: it is asked again, with what is there now: ' + JSON.stringify(q)); eq(await H('store'), s, '... and nothing was stored'); await H('answer', [false]); eq((await P1(H)).away.map(x => x.pf), ['Tommy', 'Addy'], '... then it is');
  await H('restore', (await H('archived')).indexOf('Tom Ek')); await H.over('Tom Ek', 'Tom Eck'); await H('save'); await settle(p2, 90); await G('arch', (await G('names')).indexOf('Tom Ek')); await H('answer', [true]);
  eq([await H('asked'), (await P1(H)).list['Tom Eck'], (await P1(H)).away.find(x => x.name === 'Tom Ek')], [null, thing('Tom Eck'), TOM], 'archived in the other tab while the question about him stood: he stays there with what is his'); ok(/your answer was not needed any more/.test(await H('said')), '... and the page says that the answer did nothing: ' + await H('said'));
  await settle(p2, 90);
  /* archived over there, and typed over here */
  await H('restore', (await H('archived')).indexOf('Tom Ek')); await settle(p2, 90); await G.over('Tom Ek', 'Leo Cole'); await H('arch', (await H('names')).indexOf('Tom Ek')); await settle(p2, 90); await G('save'); eq(await G('asked'), null, 'archived in the other tab, typed over in this one'); const w = await P1(G); eq([w.list['Leo Cole'], w.away.find(x => x.name === 'Tom Ek')], [thing('Leo Cole'), TOM], '... the new name has nothing of his'); 
});

await block('another tool changed the list', async (H, page) => {
  await H.make('P1', NAMES, THINGS); const cr = () => page.evaluate(() => localStorage.getItem('crh_students_v1') + localStorage.getItem('crh_flags_v1')), s = await cr();
  await page.evaluate(() => localStorage.setItem('np_rosters', JSON.stringify({ P1: ['Tim Ek', 'Ada Ruiz', 'Ben Ott', 'Mia Kim'] }))); await H.reload();
  eq(await cr(), s, 'a name changed in the Name Picker: opening the class decides nothing and throws nothing away'); ok(/changed in another tool: Tom Ek is not on the list any more, and nothing of theirs is lost\. Press Save roster/.test(await H('said')), '... and says so: ' + await H('said'));
  await H('save'); eq((await H('asked') || {}).pairs, ['Tom Ek → Tim Ek (goes by Tommy, how to say the name, no cold call)'], '... Save asks'); await H('answer', [true]); eq((await P1(H)).list['Tim Ek'], { ...TOM, name: 'Tim Ek' }, '... and it stays with him');
});

await block('removed elsewhere', async (H, page) => {
  await H.make('P1', NAMES, THINGS); await H('arch', 1); await page.evaluate(() => localStorage.setItem('np_rosters', '{}')); await H.reload();
  await page.fill('#rosterName', 'P1'); await H('text', ['Zoe Day', 'Eva Lee']); await H('save'); const w = await P1(H); eq([Object.values(w.list), w.away.map(x => x.pf).sort()], [[thing('Zoe Day'), thing('Eva Lee')], ['Addie', 'Tommy']], 'a class removed in another tool and typed again under its name: whoever had something is in the archived students');
});

await block('old stores', async (H, page) => {
  await page.evaluate(() => { localStorage.setItem('np_rosters', JSON.stringify({ P1: ['Tom Ek', 'Ada Ruiz'] })); localStorage.setItem('crh_archived_students', JSON.stringify({ P1: ['Kai Day'] }));
    localStorage.setItem('crh_students_v1', JSON.stringify({ version: 1, rosters: { P1: { meta: { period: '3' }, students: [{ id: 'b', name: 'Tom Ek', preferred: '', say: '' }, { id: 'a', name: 'Ada Ruiz', preferred: '', say: '' }], orphans: [{ id: 'o', name: 'Tom Ek', preferred: 'Tommy', say: '' }] } } })); });
  await H.reload(); eq([(await P1(H)).ids['Tom Ek'], (await H('rows'))[0].pf], ['b', ''], 'a record an older version kept unseen under the same name does not take the row (it did, at the next opening)'); eq(await H('archived'), ['Kai Day', 'Tom Ek'], '... it is in the list of archived students');
  await H('restore', 0); eq(await H('names'), ['Tom Ek', 'Ada Ruiz', 'Kai Day'], 'a name archived by an older version comes back'); await H('restore', 0); ok(/"Tom Ek" is on this roster already/.test(await H('said')), 'not onto a student of the same name'); eq((await P1(H)).away.map(x => x.pf), ['Tommy'], '... who stays archived with what is his');
});

/* The question and the page after it, looked at: sizes, both themes, axe, keyboard; nothing passes an edge. FONTCONFIG_FILE with DejaVu and with CI's hinting too. */
const LONG = 'Maximiliana Featherstonehaugh-Cholmondeley Alexandrina';
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) await block(`drawn ${w}`, async (H, page) => {
  const names = [LONG + ' One', LONG + ' Two', ...Array.from({ length: 9 }, (_, i) => `Student${i} Ek`)];
  await H.make('P1', names, Object.fromEntries(names.map((n, i) => [n, [i < 2 ? 'Maximiliana Alexandrina' : 'Nick' + i, i < 2 ? 'MAX-ih-mil-ee-AH-nah' : '', i < 3]])));
  const fits = async what => {
    const r = await page.evaluate(() => { const d = document.querySelector('#leaveAsk'), out = []; if (d) { const b = d.getBoundingClientRect(); if (b.left < 0 || b.right > innerWidth + .5 || b.top < 0 || b.bottom > innerHeight + .5) out.push('the box'); d.querySelectorAll('h2,h3,p,label span,li,button').forEach(e => { if (!e.offsetParent) return; const g = document.createRange(); g.selectNodeContents(e); for (const c of g.getClientRects()) if (c.left < b.left || c.right > b.right + .5) out.push(e.textContent.slice(0, 30)); }); d.querySelectorAll('button').forEach(e => { if (!e.offsetParent) return; const c = e.getBoundingClientRect(); if (c.bottom > innerHeight || c.bottom > b.bottom || c.top < b.top) out.push('button ' + e.textContent); }); }
      document.querySelectorAll('#archivedStudentList li, #flagBar, #msg').forEach(e => { const b = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); for (const c of g.getClientRects()) if (c.width && (c.right > b.right + .5 || c.left < b.left - .5)) out.push(e.textContent.slice(0, 30)); });
      return { out, side: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    eq(r.out, [], `${w}: ${what}: everything is inside its box and the window`); if (w === 360 || w === 1280) ok(r.side <= 0, `${w}: ${what}: the page does not scroll sideways (${r.side})`);
  };
  for (const theme of ['light', 'dark']) {
    await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme); await H('open', 'P1');
    await H('name', 2, 'Nia Cole'); await H('save'); await fits(theme + ', one name'); await shot(page, `ask-one-${w}-${theme}`); let v = await a11yScan(page, { include: '#leaveAsk' }); eq(v.map(x => x.id), [], `${w} ${theme}: axe, one name`); await H('answer', null);
    for (let i = 0; i < 11; i++) await H('name', i, i < 2 ? LONG + ' Other' + i : 'Another Child' + i); await H('save'); await fits(theme + ', a whole list'); await shot(page, `ask-many-${w}-${theme}`); v = await a11yScan(page, { include: '#leaveAsk' }); eq(v.map(x => x.id), [], `${w} ${theme}: axe, a whole list`);
    if (theme === 'light') { eq(await page.evaluate(() => document.activeElement.dataset.answer), 'keep', `${w}: the focus is on the safe answer`); await page.keyboard.press('Shift+Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('#leaveAsk')), `${w}: Tab stays in the question`); await page.keyboard.press('Escape'); await settle(page, 60); eq(await H('asked'), null, `${w}: Escape closes it`); }
    else { await page.locator('#leaveAsk label input').nth(1).press('Space'); eq((await H('asked')).ticked, 1, `${w}: a tick by the keyboard`); await page.focus('#leaveAsk [data-answer="keep"]'); await page.keyboard.press('Enter'); await settle(page, 60); eq([await H('asked'), (await P1(H)).away.length], [null, 10], `${w}: and the answer: one the same, ten archived`); await fits('after the answer'); v = await a11yScan(page, { include: '.editor' }); eq(v.map(x => x.id), [], `${w}: axe, the page after it`); await page.locator('#archivedStudentList').scrollIntoViewIfNeeded(); await shot(page, `after-${w}-dark`, { fullPage: true }); }
  }
}, { width: w, height: h });

await browser.close(); await server.close();
console.log(`smoke-hub-names: ${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
