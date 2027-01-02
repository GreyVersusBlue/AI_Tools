// smoke-hub-tools.mjs: what the other tools do after 006's answer (AI-508). One class is used in all of them, one name is changed in 006, and each
// tool is opened and loads the class again, with its own controls.
//
//   node Tools/class-roster-hub/test/smoke-hub-tools.mjs   (npm run test:hub-tools; port 11832)
//
// The rule (AI-503, and since AI-513 with one exception): an answer counts in the tool where it was given. After "a new student" in 006 none may give
// the earlier child's records to the new one. "The same student", ticked in 006, counts in the others too: one question for a mended name, where
// main had eleven (v1125), and everything is under the new name. Nothing moves when a page is opened. Invented children only.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { hands } from './_hub-hands.mjs';
import { picker } from './_picker-hands.mjs';
import { tenTools } from './_ten-tools.mjs';
import { teacher } from '../../missing-work-tracker/test/_teacher.mjs';
import { open as openNames } from '../../roster/test/_names.mjs';
import { open as openGroups } from '../../grouping/test/_group-hands.mjs';
const PORT = 11832, BASE = `http://127.0.0.1:${PORT}`, server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0;
const ok = (c, t) => { if (c) passed++; else { failed++; console.log('  FAIL ' + t); } return c; };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

async function world(answer, to) {
  const same = answer === 'same', what = `006 said ${same ? 'the same student' : 'a new student'}`, counts = {}, whose = same ? to : 'Tom Ek', TOLD = `Tom Ek is now ${to}, as you said in Class Roster Hub.`;
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = page.context(), errs = [];
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(p.url().split('/').pop() + ': ' + e.message)); return p; };
  const H = await hands(page, BASE); await H.go();
  await H.make('P1', ['Tom Ek', 'Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Kai Day'], { 'Tom Ek': ['Tommy', '', true] });

  /* the class is used everywhere */
  const N = {}, G = {};
  for (const t of ['001', '008', '013', '033']) {
    const p = await tab(); await openNames(p, BASE, t); const D = N[t] = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]);
    D.page = p; await D('load', 'P1'); await settle(p, 50); await D('record', 'Tom Ek', 'm1');
    D.whose = () => p.evaluate(() => window.D.marks(window.D.sets()[window.D.now()]).m1);
    eq(await D.whose(), ['Tom Ek'], t + ': something is recorded for Tom');
  }
  for (const t of ['002', '022', '027']) {
    const p = await tab(); await openGroups(p, BASE, t); const D = G[t] = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]);
    D.page = p; await D('add', 'S1'); await D('load', 'P1'); await settle(p, 50); await D('group', ['A1', 'A2', 'A3', 'A4', 'A5']); if (t === '027') await D('mark', 'Tom Ek'); else await D('pair', 'Tom Ek', 'Ada Ruiz');
    D.pairs = async () => { const s = await D('section'); return (t === '027' ? s.meetings.flatMap(x => (x.assess || []).map(y => y.name)) : s.keepApart.flat()).join(' / '); };
    ok(/Tom Ek/.test(await D.pairs()), t + ': a pair or a discussion mark is there: ' + await D.pairs());
  }
  const T = await teacher(browser, BASE, { page: await tab() });
  await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 1); await T.add124('S1'); await T.use124('S1', 'P1'); await T.mark124('S1', 'Tom Ek', 'Essay'); await T.load068('P1'); await T.log068('Tom Ek', 'called home');
  const p10 = await tab(); await p10.goto(BASE + '/Tools/010-command-center-dashboard.html'); await p10.evaluate(() => localStorage.setItem('gvb-command-center:settings', JSON.stringify({ rosterName: 'P1' })));
  await p10.reload(); await settle(p10, 300); const called = () => p10.$$eval('#rosterList li', l => l.filter(x => /no cold call/.test(x.textContent)).map(x => x.querySelector('input').dataset.name));
  eq(await called(), ['Tom Ek'], '010: Tom is not to be cold called');

  /* the name is changed in 006 */
  await H.reload(); await H.over('Tom Ek', to); await H('save'); const q = await H('asked');
  ok(q && /goes by Tommy, no cold call, 1 points entry, 1 pass/.test(q.pairs[0]) && /1 attendance mark/.test(q.pairs[0]) && /1 missing-work mark/.test(q.pairs[0]) && /also in/.test(q.pairs[0]), '006 asks, and says what there is: ' + (q && q.pairs[0])); counts['006'] = 1;
  ok(/, reading log: 1 entry, lab safety contract: a note,/.test(q.pairs[0]), 'and it says what the note and the entry are: ' + q.pairs[0]);
  ok(/A tick also answers for the other tools that ask this: they move the records to the new name\./.test(q.text), '006 says before the tick what it does in the other tools: ' + q.text); eq(q.ticked, 0, 'nothing is ticked');
  ok(['Group / Team Generator', 'Lab Group & Role Randomizer', 'Novel Study / Reading Circles Manager', 'Parent/Guardian Contact Log'].every(t => q.pairs[0].includes(t)), 'each tool that will follow is named: ' + q.pairs[0]);
  await H('answer', [same]); const hub = await H('world');
  eq(hub.P1.list[to].pf, same ? 'Tommy' : '', what + ': the preferred name');

  /* each tool, loaded again. Not the same: nothing is under the new name before its own answer, and kept apart nothing is afterwards. The same:
     no question, all of it is under the new name, and the page says so */
  for (const [t, D] of Object.entries(N)) {
    await D.page.reload(); await settle(D.page, 60); eq(await D.whose(), ['Tom Ek'], `${what}, ${t}: opened, nothing has moved`);
    await D('load', 'P1'); await settle(D.page, 50); const a = await D('asked'); counts[t] = a ? 1 : 0;
    if (same) { eq(await D.whose(), [to], `${what}, ${t}: loaded, and it is his`); ok((await D('said')).includes(TOLD), `${t} says so: ` + await D('said')); eq(await D('kept'), [], `${t}: nobody is left behind`); continue; }
    eq(await D.whose(), ['Tom Ek'], `${what}, ${t}: loaded, nothing has moved before its own answer`); if (a) { eq(a.ticked, 0, `${t}: nothing is ticked`); await D('answer', 'keep'); }
    eq(await D.whose(), ['Tom Ek'], `${what}, ${t}: kept apart`);
  }
  for (const [t, D] of Object.entries(G)) {
    await D.page.reload(); await settle(D.page, 80); ok((await D.pairs()).includes('Tom Ek'), `${what}, ${t}: opened, nothing has moved`); await D('load', 'P1'); await settle(D.page, 80); const a = await D('asked'); counts[t] = a ? 1 : 0;
    if (same) { const p = await D.pairs(); ok(p.includes(to) && !p.includes('Tom Ek'), `${what}, ${t}: loaded, and it is his: ${p}`); ok((await D('said')).includes(TOLD), `${t} says so: ` + await D('said')); eq(await D('waits'), '', `${t}: nothing waits`); continue; }
    ok(!(await D.pairs()).includes(to), `${what}, ${t}: it is not ${to}'s before its own answer: ` + await D.pairs()); if (a) await D('answer', 'keep'); ok(!(await D.pairs()).includes(to), `${what}, ${t}: ... nor after "keep apart"`);
  }
  T.asked.length = 0; const said3 = await T.sync123('P1'); counts['123'] = T.asked.length; let m = await T.marks123('P1'); eq(Object.entries(m).filter(x => x[1]).map(x => x[0].split('|')[0]), [whose], `${what}, 123: the mark is ${whose}'s`);
  T.asked.length = 0; const said4 = await T.use124('S1', 'P1'); counts['124'] = T.asked.length; m = await T.marks124('S1'); eq(Object.entries(m).filter(x => x[1]).map(x => x[0].split('|')[0]), [whose], `${what}, 124: the mark is ${whose}'s`);
  if (same) ok(said3.includes(TOLD), '123 says so: ' + said3);
  if (same) ok(said4.includes(TOLD), '124 says so: ' + said4);
  await T.go('068-parent-contact-log.html'); eq(await T.entries(), { 'called home': 'Tom Ek' }, `${what}, 068: opened, nothing has moved`);
  if (same) eq(await T.page.evaluate(() => [document.querySelectorAll('#leftNote li').length, document.querySelector('#leftNote .left-proved').textContent]), [0, `Tom Ek is now ${to}, as you said in Class Roster Hub. Load the roster here, and 1 contact goes to ${to}.`], '068: what the load button will do is said, and nothing is asked');
  await T.load068('P1'); counts['068'] = await T.page.evaluate(() => document.querySelectorAll('#leftNote li').length); eq(await T.entries(), { 'called home': whose }, `${what}, 068: the contact is ${whose}'s`);
  if (same) ok((await T.page.evaluate(() => document.getElementById('leftSaid').textContent)).includes(TOLD), '068 says so');
  await p10.reload(); await settle(p10, 300); eq(await called(), same ? [to] : [], `${what}, 010: the no-call flag`); counts['010'] = 0;

  /* the Student snapshot of the new name: counted for nobody but the one whose id has it */
  await H.reload(); await page.selectOption('#snapStudent', { label: to }); await settle(page, 200);
  const card = await page.innerText('#snapBody'); ok(!same ? !/no cold call|not to be cold called|Do not cold call/i.test(card.split('\n').slice(0, 6).join(' ')) : true, `${what}, snapshot: no flag of Tom's`);
  await page.evaluate(() => { window.print = () => {}; }); await page.click('#snapPrintBtn'); await settle(page, 150); const sheet = await page.evaluate(() => document.getElementById('snapPrintArea').textContent);
  ok(!/called home|Essay|m1/.test(sheet) || same, `${what}, snapshot: nothing of Tom's is on the paper: ` + sheet.slice(0, 400)); counts.snapshot = 0;
  if (process.env.TRACE) console.log(what + '\n' + card + '\n--- paper\n' + sheet);
  eq(errs, [], what + ': no page error');
  console.log(`${what}: questions ${Object.entries(counts).map(x => x.join(': ')).join(', ')}; together ${Object.values(counts).reduce((a, b) => a + b)}`);
  await ctx.close(); return counts;
}
/* what becomes of the line that 006 wrote: a full store, a class archived and restored, a class copied, an older page; and the question on a small screen. 001 is the tool */
async function line() {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 }), p = await page.context().newPage(), H = await hands(page, BASE); await H.go();
  const LONG = 'Bartholomew B. Featherstonehaugh-Worthington Ek', D = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]);
  const lines = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('crh_students_v1')).rosters).flatMap(c => c.students.concat(c.archived || [])).filter(x => x.mended).map(x => [x.name, x.mended]));
  const whose = () => p.evaluate(() => window.D.marks(window.D.sets()[window.D.now()]).m1), reload = async c => { await p.reload(); await settle(p, 60); await D('load', c); await settle(p, 50); return !!(await D('asked')); };
  await H.make('P1', ['Tom Ek', 'Ada Ruiz', 'Ben Ott'], { 'Tom Ek': ['Tommy', '', true] }); await openNames(p, BASE, '001'); await D('load', 'P1'); await settle(p, 50); await D('record', 'Tom Ek', 'm1');
  await H.over('Tom Ek', LONG); await H('save'); eq(await lines(), [], 'nothing is written before the answer'); await H('answer', null); eq(await lines(), [], '... nor after "Not now"');
  /* a store that takes no more: neither the name nor the line */
  const was = await H('store'); await H('save'); await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 60);
  eq(await page.evaluate(() => { const d = document.getElementById('leaveAsk'), b = d.getBoundingClientRect(), e = document.documentElement; return [e.scrollWidth <= e.clientWidth, b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, d.scrollWidth <= d.clientWidth, [...d.querySelectorAll('p, span, button')].filter(x => x.offsetParent && x.getBoundingClientRect().right > b.right).length]; }), [true, true, true, 0], '360 px: the question is inside the window, and its text inside it');
  await page.setViewportSize({ width: 1280, height: 900 }); await page.evaluate(() => { const set = Storage.prototype.setItem; window.__full = true; Storage.prototype.setItem = function (k, v) { if (window.__full && k === 'crh_students_v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  await H('answer', [true]); ok(await H('store') === was, 'a full store: nothing of it is stored, neither the name nor the line'); await page.evaluate(() => { window.__full = false; });
  /* room for the name and not for the line: the name is saved as it was before AI-513, without a word about it, and the tools ask */
  const all = await page.evaluate(() => JSON.stringify(localStorage)); await page.evaluate(n => { const set = Storage.prototype.setItem, max = localStorage.getItem('crh_students_v1').length + n; window.__short = true; Storage.prototype.setItem = function (k, v) { if (window.__short && k === 'crh_students_v1' && v.length > max) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; }, LONG.length - 'Tom Ek'.length + 5);
  await H('save'); await H('answer', [true]); eq([await lines(), await page.evaluate(() => JSON.parse(localStorage.getItem('np_rosters')).P1[0]), /full|Not saved/.test(await page.innerText('#msg')), await page.evaluate(() => localStorage.getItem('np_ticks_off'))], [[], LONG, false, null], 'no room for the line: the name is saved, the tick is not, and nobody is told that something failed');
  ok(await reload('P1'), '... and 001 asks'); eq(await whose(), ['Tom Ek'], '... and nothing has moved'); await D('answer', 'cancel'); await page.evaluate(() => { window.__short = false; }); const at = p.url(); await p.goto('about:blank'); await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); }, all); await H.reload(); await p.goto(at); await settle(p, 60); await H('open', 'P1'); await settle(page, 30); await H.over('Tom Ek', LONG);
  await H('save'); await H('answer', [true]); eq(await lines(), [[LONG, [['Tom Ek', LONG]]]], 'the name and the line, in one save');
  await H('detail', 1, 'pf', 'Addie'); await H('save'); eq((await lines()).length, 1, 'the next save keeps it');
  /* the class goes into the archive and comes back: the same students, by their ids */
  await H('archiveClass'); await settle(page, 30); await H('ok'); await settle(page, 30); await H('restoreClass', 0); await settle(page, 30); eq((await lines()).length, 1, 'a class archived and restored keeps it');
  /* a copy of the class: new ids, nobody is told anything about them, and since they have the same names every name can be meant twice */
  await H('duplicate'); await settle(page, 40); eq((await lines()).map(x => x[1]), [[LONG]], 'copied: the copy has none, and the name two have leads nowhere any more');
  ok(await reload('P1'), 'then 001 asks, as ever'); eq(await whose(), ['Tom Ek'], '... and nothing has moved'); await D('answer', 'cancel');
  /* the copy is deleted: it stays so */
  await H('open', 'P1 (copy)'); await settle(page, 30); await H('deleteClass'); await H('ok'); await settle(page, 30); ok(await reload('P1'), 'the copy is gone: 001 still asks'); await D('tick', 0); await D('answer', 'keep'); eq(await whose(), [LONG], 'its own answer moves the pass');
  /* mended once more: a new line leads on from there, unless a name in it is spent */
  await H('open', 'P1'); await settle(page, 30); await H.over(LONG, 'Tom Eckhart'); await H('save'); await H('answer', [true]); ok(await reload('P1'), 'from a name that two have had 001 asks'); await D('tick', 0); await D('answer', 'keep');
  await H.over('Tom Eckhart', 'Tom J. Eckhart'); await H('save'); await H('answer', [true]); ok(!await reload('P1'), 'from the next one it follows'); eq(await whose(), ['Tom J. Eckhart'], 'and the pass is his');
  /* somebody else gets the old name, and 001 is opened long after: the one who had it is not mixed up with the new one */
  await H.over('Tom J. Eckhart', 'Thomas Eckhart'); await H('save'); await H('answer', [true]); await H('add', 'Tom J. Eckhart'); await H('save'); ok(await reload('P1'), 'the old name is another student\u2019s now: 001 asks'); await D('answer', 'keep');
  const s = await p.evaluate(() => window.D.sets()[window.D.now()].log[0].name); ok(s !== 'Tom J. Eckhart' && s !== 'Thomas Eckhart', 'kept apart, the pass is at neither: ' + s);
  await page.context().close();
}
/* the Name Picker (007) takes the mended student off and another child is typed there under exactly the new name: its id comes from the name alone, so each of
   the ten tools sees the first child's id at the second one. They all ask, as before AI-513. Every chain begins with the same store: Tom used in all ten, mended and ticked in 006 */
async function picked() {
  const NEW = 'Tom B. Ek', REST = ['Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Kai Day'], page = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = page.context(), errs = [];
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(p.url().split('/').pop() + ': ' + e.message)); return p; }, H = await hands(page, BASE), K = picker(await tab(), BASE), all = {};
  await H.go(); await H.make('P1', ['Tom Ek', ...REST], { 'Tom Ek': ['Tommy', '', false] }); await H.make('P2', ['Zoe Li', 'Sam Cole'], {});
  Object.assign(all, await tenTools(browser, BASE, tab, 'P1', 'Tom Ek', 'Ada Ruiz'));
  const mend = async () => { await H('open', 'P1'); await H.over('Tom Ek', NEW); await H('save'); await H('answer', [true]); }, before = await page.evaluate(() => JSON.stringify(localStorage)); await H.reload(); await mend();
  const store = await page.evaluate(() => JSON.stringify(localStorage)), close = async () => { for (const p of ctx.pages()) if (p !== page) await p.goto('about:blank'); }, hubStore = () => page.evaluate(() => ['np_rosters', 'crh_students_v1'].map(k => localStorage.getItem(k)).join('\n'));
  const later = async (c, n) => { await H.go(); await H('open', c); await H('add', n); await H('save'); const q = await H('asked'); if (q) await H('answer', q.pairs.map(() => false)); await settle(page, 30); };
  const chains = {
    'nothing but the same list again': ['follow', () => K.save('P1', [NEW, ...REST])],
    'he is off, saved, and the name typed on the last line': ['ask', () => K.save('P1', REST, [...REST, NEW])],
    'the same in one save': ['ask', () => K.save('P1', [...REST, NEW])],
    'the class is typed anew for another year': ['ask', () => K.save('P1', ['Zed Oak', 'Leo Poe', NEW, 'Nia Fox'])],
    'the class is deleted there and made again': ['ask', async () => { await K.erase('P1'); await K.save('P1', ['Zed Oak', NEW, 'Nia Fox']); }],
    'then 006 saves the class': ['ask', async () => { await K.save('P1', REST, [...REST, NEW]); await later('P1', 'Zed Oak'); }],
    'then 006 saves another class, and then this one': ['ask', async () => { await K.save('P1', [...REST, NEW]); await later('P2', 'Zed Oak'); await later('P1', 'Leo Poe'); }],
    'then 006 archives the class and restores it, and saves it': ['ask', async () => { await K.save('P1', [...REST, NEW]); await H.go(); await H('open', 'P1'); await H('archiveClass'); await settle(page, 30); await H('ok'); await settle(page, 30); await H('restoreClass', 0); await settle(page, 30); await later('P1', 'Zed Oak'); }],
    /* nobody was mended yet: the other child comes first, and is the one that is mended and ticked */
    'another Tom Ek in his place, and that one is mended in 006': ['ask', async () => { await K.save('P1', [...REST, 'Tom Ek']); await H.go(); await mend(); }, before],
    'another Tom Ek in his place, 006 saves, and that one is mended': ['ask', async () => { await K.save('P1', [...REST, 'Tom Ek']); await later('P1', 'Zed Oak'); await mend(); }, before],
    'another Tom Ek on the same line, saved in between, and that one is mended': ['ask', async () => { await K.save('P1', REST, ['Tom Ek', ...REST]); await H.go(); await mend(); }, before],
    'somebody is added there, and Tom is mended in 006': ['follow', async () => { await K.save('P1', ['Tom Ek', ...REST, 'Zed Oak']); await H.go(); await mend(); }, before],
    'he is off, saved, and the name typed on the same line': ['ask', () => K.save('P1', REST, [NEW, ...REST])],
    'the same name on the same line while somebody else is added, and she is off again': ['ask', () => K.save('P1', [NEW, ...REST, 'Zed Oak'], [NEW, ...REST])],
    'off, saved, the same line, and then 006 gives that one the old name back, and a third': ['ask', async () => { await K.save('P1', REST, [NEW, ...REST]); await H.go(); await H('open', 'P1'); for (const [a, b] of [[NEW, 'Tom Ek'], ['Tom Ek', 'Thomas Ek']]) { await H.over(a, b); await H('save'); await H('answer', [true]); } }],
    'the class is deleted there and typed again just as it was': ['ask', async () => { await K.erase('P1'); await K.save('P1', [NEW, ...REST]); }]
  };
  /* and when the Name Picker could not tell 006's records of it: the tools see it by the list alone. (Only what is on the same line again cannot be seen then.) */
  const run = Object.entries(chains).flatMap(([what, c]) => (c[0] === 'ask' && !/same line|just as it was/.test(what) ? [[what, ...c.slice(0, 2), false, c[2]], ['(nothing of it in 006) ' + what, ...c.slice(0, 2), true, c[2]]] : [[what, ...c.slice(0, 2), false, c[2]]]));
  for (const [what, want, act, old, from] of run) {
    if (process.env.CHAIN && !what.includes(process.env.CHAIN)) continue;
    K.old = old;
    await close(); await page.goto(BASE + '/manifest.json'); await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); }, from || store); const was = await hubStore();
    await act(); if (old && !/006/.test(what.slice(23))) ok(/"mended":\[\["Tom Ek",/.test(await hubStore()), `${what}: the tick is still there`); if (/same list again/.test(what)) ok(await hubStore() === was, `Name Picker, ${what}: the store is byte for byte the same, nobody can see it`);
    for (const t of ['001', '008', '013', '033', '002', '022', '027', '123', '124', '068']) {
      const [asks, whose] = await all[t](), names = whose.split(',').filter(Boolean);
      if (want === 'ask') ok(asks && names.length && names.every(n => n === 'Tom Ek'), `Name Picker, ${what}: ${t} asks, and nothing has moved (${asks ? 'asked' : 'did not ask'}, it is ${whose}'s)`);
      else ok(!asks && names.length && names.every(n => n === NEW), `Name Picker, ${what}: ${t} follows (${asks ? 'asked' : 'did not ask'}, it is ${whose}'s)`);
    }
  }
  /* while its prompt stands another window saves in 006: right after it the browser still gives this page the old records, and nothing of the other window is written over */
  await close(); K.old = false; await page.goto(BASE + '/manifest.json'); await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); }, store); await H.go(); await H('open', 'P1');
  K.during = async () => { await H('detail', 1, 'pf', 'Addie'); await H('save'); await settle(page, 100); }; await K.save('P1', [...REST, NEW]);
  const end = await page.evaluate(() => [JSON.parse(localStorage.getItem('np_rosters')).P1.join(), ...JSON.parse(localStorage.getItem('crh_students_v1')).rosters.P1.students.filter(x => /Ada|Tom/.test(x.name)).map(x => [x.name, x.preferred, x.mended || null])]);
  eq(end, [[...REST, NEW].join(), [NEW, 'Tommy', [['Tom Ek', NEW]]], ['Ada Ruiz', 'Addie', null]], 'Name Picker: what 006 stored while the prompt stood is there, and the list is stored');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('crh_students_v1')).rosters.P1.students[0].id in (JSON.parse(localStorage.getItem('np_ticks_off')) || {})), '... and the tick is spent by a mark of its own');
  /* the same on a slow computer (15 times as slow), where the old copy stays longer: the save of 006 was lost in every round while this page took the ticks off 006's records 30 ms after its own save */
  const back = async s => { await close(); await page.goto(BASE + '/manifest.json'); await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); }, s); }, P = K.page;
  const press = (l, to = P) => to.evaluate(l => { document.getElementById('namesInput').value = l.join('\n'); document.getElementById('loadNames').click(); document.getElementById('saveRoster').click(); }, l);
  const cdp = await ctx.newCDPSession(P); let lost = 0;
  for (let i = 0; i < 5; i++) {
    await back(store); await H.go(); await H('open', 'P1'); await K.save('P2', ['Zoe Li', 'Sam Cole']); await K.go(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 15 });
    K.during = async () => { await H('detail', 1, 'sy', 'say' + i); await H('save'); await settle(page, 30); }; await press(['Sam Cole', 'Zoe Li', 'Leo Poe']); await settle(page, 900); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    if (!await page.evaluate(x => localStorage.getItem('crh_students_v1').includes(x), 'say' + i)) lost++;
  }
  eq(lost, 0, 'Name Picker on a slow computer: how many of 5 saves of 006 it wrote over');
  /* a store that is nearly full: the list fits, the marks of 28 names do not */
  const Q = Array.from({ length: 28 }, (_, i) => 'Kid No' + String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0)) + ' Ek'); await back(store); await H.go(); await H.make('P3', Q, {}); await close(); await K.go();
  await page.evaluate(() => { let lo = 0, hi = 6e6; const set = n => { try { localStorage.setItem('FILL', 'x'.repeat(n)); return true; } catch { return false; } }; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (set(m)) lo = m; else hi = m; } localStorage.setItem('FILL', 'x'.repeat(lo - 700)); });
  await P.evaluate(() => {}); K.name = 'P3'; await press(Q.map(n => n.replace('Kid', 'New').replace('Ek', 'Li'))); await settle(P, 100);
  eq([await page.evaluate(() => JSON.parse(localStorage.getItem('np_rosters')).P3[0]), await P.evaluate(() => [...document.querySelectorAll('[role=alert]')].map(e => e.textContent).filter(Boolean)), await page.evaluate(() => localStorage.getItem('np_ticks_off'))], ['New Noaa Li', [], '0'], 'Name Picker in a nearly full store: the list is stored, nothing is said, and no tick counts any more');
  /* two windows of the Name Picker: the old copy of one must not take the marks of the other away */
  await back(store); const P2 = await tab(), K2 = picker(P2, BASE); await K.go(); K.during = async () => { await K2.go(); K2.name = 'P1'; await press(REST, P2); await settle(P2, 30); await press([NEW, ...REST], P2); await settle(P2, 30); }; K.name = 'P2'; await press(['Sam Cole', 'Leo Poe', 'Zoe Li']); await settle(P, 200);
  ok(await page.evaluate(() => { const m = JSON.parse(localStorage.getItem('np_ticks_off')) || {}, s = JSON.parse(localStorage.getItem('crh_students_v1')).rosters; return s.P1.students[0].id in m && s.P2.students[0].id in m; }), 'two windows of the Name Picker: the marks of both are there');
  /* what is spent on the records stays when 006 only opens the class that the Name Picker has changed */
  await back(store); await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('crh_students_v1')); d.rosters.P1.students[1].mended = ['Ada Ruiz']; localStorage.setItem('crh_students_v1', JSON.stringify(d)); }); await K.save('P1', [NEW, ...REST, 'Zed Oak']); await H.go(); await H('open', 'P1'); await settle(page, 40);
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('crh_students_v1')).rosters.P1.students.map(x => [x.name, x.mended || null])), [NEW, ...REST, 'Zed Oak'].map(n => [n, n === 'Ada Ruiz' ? [n] : null]), 'opened in 006: the new one has a record, the tick that is marked is gone, and the spent name stays');
  eq([...K.wrote, ...K2.wrote], [], 'Name Picker: it never wrote into a key of 006');
  eq(errs, [], 'Name Picker: no page error'); await ctx.close();
}
/* a store with n characters left in it, really filled: what a tick or a mark takes is never the reason why the next page says that there are no classes; and what the
   question of 006 and the Name Picker's 'Erase everything' say is true */
async function nearlyFull() {
  const NEW = 'Tom B. Ek', REST = ['Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Kai Day'], FOUR = ['001', '002', '124', '068'], page = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = page.context(), errs = [];
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(p.url().split('/').pop() + ': ' + e.message)); return p; }, H = await hands(page, BASE), K = picker(await tab(), BASE), P = K.page, said = [];
  P.on('dialog', d => said.push(d.message()));
  await H.go(); await H.make('P1', ['Tom Ek', ...REST], { 'Tom Ek': ['Tommy', '', false] }); await H.make('P2', ['Zoe Li', 'Sam Cole', 'Leo Poe'], {}); const four = await tenTools(browser, BASE, tab, 'P1', 'Tom Ek', REST[0], FOUR);
  const keep = () => page.evaluate(() => JSON.stringify(localStorage)), before = await keep(); await H.reload(); await H('open', 'P1'); await H.over('Tom Ek', NEW); await H('save'); await H('answer', [true]); const store = await keep();
  let all = 0;      // how many characters a store takes; asked once
  const back = async (s, free) => { for (const p of ctx.pages()) if (p !== page) await p.goto('about:blank'); await page.goto(BASE + '/manifest.json');
    all = await page.evaluate(([s, free, all]) => { localStorage.clear(); const fits = n => { try { localStorage.setItem('FILL', 'x'.repeat(n)); return true; } catch { return false; } };
      if (free !== undefined && !all) { let hi = 6e6; while (hi - all > 1) { const m = (all + hi) >> 1; if (fits(m)) all = m; else hi = m; } localStorage.clear(); }
      for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); if (free !== undefined) localStorage.setItem('FILL', 'x'.repeat(all - Object.entries(JSON.parse(s)).reduce((a, x) => a + x[0].length + x[1].length, 0) - free)); return all; }, [s, free, all]); };
  const get = k => page.evaluate(k => localStorage.getItem(k), k), classes = async () => { await H.go(); return page.evaluate(() => document.body.innerText.includes('P1')); }, press = l => K.save('P1', l);
  /* the Name Picker: the same save with and without the mark (old = it cannot be stored, as before AI-513) */
  for (const free of [36, 40, 44, 64, 76, 80, 84, 120]) for (const [what, l] of [['somebody is off', [NEW, ...REST.slice(1)]], ['another order', [...REST].reverse().concat(NEW)]]) {
    const r = []; for (const old of [true, false]) { K.old = old; await back(store, free); await press(l); r.push([JSON.parse(await get('np_rosters')).P1.join() === l.join(), await classes()]); }
    ok(r[1][0] === r[0][0] && (r[1][1] || !r[0][1]), `Name Picker, ${free} characters left, ${what}: stored, and the next page has the classes, as without a mark (${JSON.stringify(r)})`);
  }
  await back(store, 64); await press([...REST, NEW]); eq(await get('np_ticks_off'), null, 'no room for 0 and what comes after it: no mark'); await page.evaluate(() => localStorage.removeItem('FILL'));
  for (const t of FOUR) { const [asks, whose] = await four[t](); ok(asks && whose.split(',').every(n => n === 'Tom Ek'), `... and the lists alone make ${t} ask (${whose})`); }
  /* the marks give way to a list that does not fit beside them */
  await back(store); await K.save('P2', ['Leo Poe', 'Sam Cole', 'Zoe Li']); const marked = await keep(); await back(marked, 30); said.length = 0; await K.go(); K.name = 'P2'; await P.evaluate(() => { document.getElementById('namesInput').value = 'Leo Poe\nSam Cole\nZoe Li\nBartholomew Ng'; document.getElementById('loadNames').click(); document.getElementById('saveRoster').click(); }); await settle(P, 100);
  eq([JSON.parse(await get('np_rosters')).P2.length, await P.evaluate(() => [...document.querySelectorAll('[role=alert]')].map(e => e.textContent).filter(Boolean)), /^(0|null)$/.test(String(await get('np_ticks_off')))], [4, [], true], 'the marks give way to a list that fits only without them');
  /* 006: with the tick it would fit to the last characters */
  for (const free of [56, 64, 72, 80, 100]) { await back(before, free); await H.go(); await H('open', 'P1'); await H.over('Tom Ek', NEW); await H('save'); await H('answer', [true]); await settle(page, 30); eq([JSON.parse(await get('np_rosters')).P1[0], await classes()], [NEW, true], `006, ${free} characters left: the mended name is saved, and the next page has the classes`); }

  /* 'A tick also answers for the other tools' stands there only when they will follow: what 006 says, and what they do */
  const SAYS = / tick also answers for the other tools/, zero = s => JSON.stringify({ ...JSON.parse(s), np_ticks_off: '0' });
  for (const [what, want, act] of [['nothing was changed', true, null], ['0 stands', false, () => back(zero(before))], ['Tom was taken off in the Name Picker and put back', false, () => K.save('P1', REST, ['Tom Ek', ...REST])], ['the Name Picker sorted the list', false, () => K.save('P1', ['Tom Ek', ...REST].sort())],
    ['somebody was added there', true, () => K.save('P1', ['Tom Ek', ...REST, 'Zed Oak'])], ['another class has one of the new name', false, async () => { await H.go(); await H.make('P3', [NEW, 'Nia Fox'], {}); }]]) {
    K.old = false; await back(before); if (act) await act(); await H.go(); await H('open', 'P1'); await H.over('Tom Ek', NEW); await H('save'); const q = await H('asked'); eq(SAYS.test(q.text), want, `006, ${what}: does it promise that the tick answers for the other tools`);
    await H('answer', q.pairs.map(x => x.startsWith('Tom Ek'))); await settle(page, 30); for (const t of FOUR) { const [asks] = await four[t](); eq(asks, !want, `... ${t} asks`); }
  }
  await back(before); await H.go(); await H('open', 'P1'); await H('detail', 1, 'pf', 'Addie'); await H('save'); await K.save('P1', REST, ['Tom Ek', ...REST]); await H.go(); await H('open', 'P1'); await H.over('Tom Ek', NEW); await H.over('Ada Ruiz', 'Ada M. Ruiz'); await H('save'); const q = await H('asked');
  ok(q.pairs.length === 2 && / For Ada Ruiz a tick also answers .* For the others they will ask too\.$/.test(q.text), '006, two at once, and one of them is marked: it says of whom it is true: ' + q.text); await H('answer', null);

  /* 'Erase everything' of the Name Picker */
  const erase = async () => { await K.go(); said.length = 0; await P.evaluate(() => document.getElementById('eraseEverything').click()); await settle(P, 60); return [/has stored nothing/.test(said[1]), /One thing stays.*no name/.test(said[1]), (await get('np_ticks_off')) === null]; };
  await back(store); await K.save('P1', REST); eq(await erase(), [false, true, false], 'Erase everything: the marks stay while 006 has those students, and the page says so');
  await K.save('P1', [NEW, ...REST]); for (const t of FOUR) ok((await four[t]())[0], `... and when the class is typed again just as it was, ${t} asks`);
  await back(store); await K.save('P1', REST); await page.evaluate(() => localStorage.removeItem('crh_students_v1')); eq(await erase(), [true, false, true], '... 006 has nobody any more: they go along');
  eq(errs, [], 'nearly full: no page error'); await ctx.close();
}
/* a tool that had somebody else of the new name itself: 006 knows nothing of him any more (or never did), so the tick is good there, and the tool asks all the same
   (byHub in name-records.js). Once he is known by his id alone, and once by what is under his name alone */
async function namesakes() {
  const NEW = 'Tom B. Ek', page = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = page.context(), H = await hands(page, BASE), lines = a => (a ? a.pairs.map(x => x.replace(/ \((?!earlier).*$/, '')) : []);
  for (const t of ['001', '008', '013', '033']) for (const how of ['id', 'records']) {
    for (const p of ctx.pages()) if (p !== page) await p.close();
    await H.go(); await page.evaluate(() => localStorage.clear()); await H.reload(); await H.make('P1', how === 'id' ? ['Tom Ek', 'Ada Ruiz', 'Ben Ott', NEW] : ['Tom Ek', 'Ada Ruiz', 'Ben Ott'], {});
    const p = await ctx.newPage(), D = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]), load = async () => { await D('load', 'P1'); await settle(p, 50); return D('asked'); }; await openNames(p, BASE, t);
    if (how === 'records') { await D('type', [NEW, 'Zed Oak']); await settle(p, 40); await D('record', NEW, 'm2'); }
    eq(await load(), null, `${t}, a namesake by his ${how}: the class is loaded`); await D('record', 'Tom Ek', 'm1');
    if (how === 'id') { await H('del', 3); await H('save'); await settle(page, 30); eq(await H('asked'), null, '006: he had nothing, and is gone'); eq(await load(), null, `${t}: he is off the list, and nothing was under his name`); }
    await H.over('Tom Ek', NEW); await H('save'); await H('answer', [true]); ok(await page.evaluate(() => /"mended":\[\["Tom Ek","Tom B. Ek"\]\]/.test(localStorage.getItem('crh_students_v1'))), '006 wrote the tick down, for it knows of no namesake');
    const a = await load(), m = await p.evaluate(() => window.D.marks(window.D.sets()[window.D.now()]));
    ok(lines(a).includes('Tom Ek \u2192 ' + NEW) && a.ticked === 0, `${t} had another ${NEW}, by his ${how}: it asks about Tom Ek (${JSON.stringify(lines(a))})`); eq([m.m1, m.m2], [['Tom Ek'], how === 'id' ? undefined : [NEW]], `${t}: and nothing has moved`);
    if (a) { await D('answer', 'keep'); eq(await p.evaluate(() => window.D.marks(window.D.sets()[window.D.now()]).m1), ['Tom Ek'], `${t}: kept apart`); }
  }
  await ctx.close();
}
try {
  if (process.env.ONLY === 'namesakes') await namesakes(); else if (process.env.ONLY === 'full') await nearlyFull();
  else {
  if (process.env.ONLY !== 'picker') {
  await line();
  const a = await world('new', 'Nia Cole'), b = await world('same', 'Tom Eck');
  for (const t of ['001', '008', '013', '033', '002', '022', '027', '123', '124', '068']) ok(b[t] === 0, t + ' does not ask again after "the same student" in 006');
  ok(Object.values(b).reduce((x, y) => x + y) === 1, 'one mended name, one question');
  ok(Object.keys(a).length === 13, 'all are counted');
  }
  if (process.env.ONLY !== 'picker') await namesakes();
  await picked();
  if (process.env.ONLY !== 'picker') await nearlyFull();
  }
} catch (e) { failed++; console.log('  FAIL threw: ' + String(e.stack || e).split('\n').slice(0, 6).join('\n')); }
await browser.close(); await server.close();
console.log(`smoke-hub-tools: ${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
