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
  ok(/A tick counts in the other tools too: they move the records to the new name and do not ask again\./.test(q.text), '006 says before the tick what it does in the other tools: ' + q.text); eq(q.ticked, 0, 'nothing is ticked');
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
try {
  const a = await world('new', 'Nia Cole'), b = await world('same', 'Tom Eck');
  for (const t of ['001', '008', '013', '033', '002', '022', '027', '123', '124', '068']) ok(b[t] === 0, t + ' does not ask again after "the same student" in 006');
  ok(Object.values(b).reduce((x, y) => x + y) === 1, 'one mended name, one question');
  ok(Object.keys(a).length === 13, 'all are counted');
} catch (e) { failed++; console.log('  FAIL threw: ' + String(e.stack || e).split('\n').slice(0, 6).join('\n')); }
await browser.close(); await server.close();
console.log(`smoke-hub-tools: ${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
