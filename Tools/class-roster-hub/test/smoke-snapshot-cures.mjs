// smoke-snapshot-cures.mjs — Class Roster Hub's Student snapshot and the answers a teacher gives in the other tools (AI-503, fix pass 2).
// Real buttons of 006, 001, 008, 033, 042, 060, 068, 123 and 124 throughout (_teacher.mjs, _names.mjs); invented children only.
//
//   node Tools/class-roster-hub/test/smoke-snapshot-cures.mjs      (npm run test:snapshot-cures; port 11731)      ONLY=<part of a label>
//
//   1. an answer in one tool says nothing about the records of another: an earlier Tom Ek with an award and a test result, a new Tom Ek,
//      and every answer, true or hasty, in 008, 001, 033 and 013: nothing of the earlier one is ever counted
//   2. a new name in 006's text list: the award under the old name is mentioned when a list of the class still has it; a new name in the
//      row list: it is held, and the sheet says that some records are not shown
//   3. the sentence that says what clears a warning: it is followed with the buttons it names, and the warning is gone
//   4. marks that wait in 123 or 124 for an answer (AI-506): never counted before it, nobody else is in doubt, and both answers
import { serve, launch, settle } from '../../board-check/harness.mjs';
import { teacher, day } from '../../missing-work-tracker/test/_teacher.mjs';
import { open } from '../../roster/test/_names.mjs';

const PORT = +process.env.PORT || 11731, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch(), C = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Max Li'];
const SRC = { '008': 'points', '001': 'passes', '033': 'reading' }, FIVE = ['points', 'passes', 'reading', 'awards', 'fitness'], GENERAL = 'These may be about another student.', ABOVE = GENERAL + ' What to do is said above.';

/* The teacher's hands for the tools _teacher.mjs does not have. The tools that keep a list stand in a tab of their own. */
async function hands() {
  const T = await teacher(browser, BASE), tabs = {};
  const tab = async t => { const p = tabs[t] || (tabs[t] = await T.page.context().newPage()); p.setDefaultTimeout(6000); await open(p, BASE, t); return p; };
  const D = (p, f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]);
  const section = async (p, sec) => { if (!(await D(p, 'options')).includes(sec)) await D(p, 'add', sec); else await D(p, 'open', sec); await settle(p, 50); };
  /* the question of the page: every tick, or none ('keep' carries out what is ticked) */
  const reply = async (p, yes) => { const q = await D(p, 'asked'); if (!q) return ''; if (yes) for (let i = 0; i < q.pairs.length; i++) await D(p, 'tick', i); await D(p, 'answer', yes && q.buttons.some(b => b.startsWith('move:')) ? 'move' : 'keep'); await settle(p, 50); return q.title; };
  Object.assign(T, {
    async load(t, sec, cls, yes) { const p = await tab(t); await section(p, sec); await D(p, 'load', cls); await settle(p, 60); return reply(p, yes); },
    async type(t, sec, names) { const p = await tab(t); await section(p, sec); await D(p, 'type', names); await settle(p, 60); await reply(p, false); },
    async record(t, sec, name) { const p = await tab(t); await section(p, sec); await D(p, 'record', name, t === '013' ? 'm1s' : 'm1'); await settle(p, 40); },
    async award(name, title) {
      const p = T.page; await T.go('042-certificate-award-maker.html'); await p.evaluate(() => document.querySelector('.mode-tab[data-mode="single"]').click()); await p.fill('#studentName', name);
      await p.selectOption('#awardTitle', await p.evaluate(() => [...document.querySelectorAll('#awardTitle option')].map(o => o.value).find(v => /custom/i.test(v)))); await p.fill('#awardTitleCustom', title); await p.fill('#certDate', day(3)); await p.click('#recordBtn'); await settle(p, 50);
    },
    async fitness(cls, roster, name) {      // cls '' = the class 060 starts with
      const p = T.page; await T.go('060-fitness-skill-assessment-tracker.html'); if (cls) { await p.fill('#className', cls); await p.click('#addClassBtn'); }
      await p.evaluate(c => { const s = document.getElementById('rosterHubSelect'); s.value = [...s.options].find(o => o.value === c || o.textContent.startsWith(c)).value; }, roster);
      await p.click('#rosterHubLoadBtn'); await p.click('#saveRosterBtn'); await settle(p, 50); const i = p.locator(`input[data-student="${name}"]`).first(); await i.fill('55'); await i.blur(); await settle(p, 40);
    },
    async rename060(from, to) { const p = T.page; await T.go('060-fitness-skill-assessment-tracker.html'); await p.selectOption('#classSelect', from); await p.fill('#className', to); await p.click('#renameClassBtn'); await settle(p, 60); },
    async renameClass(from, to) { await T.hub(from); await T.page.fill('#rosterName', to); await T.page.click('#renameBtn'); await settle(T.page, 100); },
    async leaves(name) { await T.textList('P1', l => l.filter(n => n !== name)); }, async comes(name) { await T.textList('P1', l => l.concat(name)); },
    /* the card, and the sheet with every box of `tick` pressed: 'his' = what the rule counts */
    async see(cls, name, tick = '') {
      const p = T.page; await T.hub(cls); await p.selectOption('#snapStudent', ''); await p.selectOption('#snapStudent', { label: name }); await p.selectOption('#snapRange', 'all'); await settle(p, 60);
      const card = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#snapBody section')].map(s => [s.dataset.source, {
        warn: [...s.querySelectorAll('.snap-warn')].map(x => x.textContent), held: [...s.querySelectorAll('.snap-ask label')].some(l => /too\.$/.test(l.textContent)), his: [...s.querySelectorAll('.snap-ask label')].filter(l => /Print this too|Print them\.$/.test(l.textContent)).length || s.querySelectorAll(':scope > dl').length,
        notes: [...s.querySelectorAll('.snap-note')].map(x => x.textContent) }])));
      if (tick) { await p.evaluate(() => { document.querySelector('.snap-fold').open = true; }); const n = await p.locator('#snapBody input').count(); for (let i = 0; i < n; i++) { const b = p.locator('#snapBody input').nth(i); if (await b.evaluate((x, t) => /^(Print this too|These are about .* Print them\.)$/.test(x.closest('label').textContent.trim()) && t === 'his', tick)) await b.click(); } await settle(p, 40); }
      const paper = await p.evaluate(() => { let g = null; const old = window.print; window.print = () => { g = [...document.querySelectorAll('#snapPrintArea section')].map(s => [s.dataset.source, { text: s.textContent, more: !!s.querySelector('[data-snap=not-complete]') }]); }; document.getElementById('snapPrintBtn').click(); window.print = old; window.dispatchEvent(new Event('afterprint')); return Object.fromEntries(g || []); });
      const w = s => [...new Set((card[s] || { warn: [] }).warn)].join(' | ');
      return { card, paper, warn: w, held: s => !!(card[s] && card[s].held), his: s => !!(card[s] && card[s].his), any: Object.keys(card).filter(s => card[s].warn.length) };
    },
    async box068(answer) { const p = T.page; await T.load068('P1', false); const b = await p.$(`[data-pair="${answer}"]`); if (b) await b.click(); await settle(p, 60); if (await p.isVisible('#saveRosterBtn')) await p.click('#saveRosterBtn'); await settle(p, 60); return !!b; }
  });
  return T;
}
const block = async (label, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await hands();
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 5).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
console.log('Class Roster Hub: Student snapshot, answers and what clears a warning');

/* ---- 1. an answer in one tool ---- */
for (const t of ['008', '001', '033', '013']) for (const [how, early, yes] of [['the new Tom\'s own record, answered truly', false, true], ['the earlier Tom\'s record, answered in haste', true, true], ['the earlier Tom\'s record, kept apart', true, false]])
  await block(`1 ${t}, ${how}`, async T => {
    await T.newClass('P1', C); await T.load(t, 'P1', 'P1'); if (early) await T.record(t, 'P1', 'Tom Ek');
    await T.award('Tom Ek', 'EARLIER AWARD'); await T.fitness('P1', 'P1', 'Tom Ek'); await T.leaves('Tom Ek'); await T.comes('Tom Ek');
    if (!early) await T.record(t, 'P1', 'Tom Ek');
    let s = await T.see('P1', 'Tom Ek', 'his'); ok(s.held('awards') && s.held('fitness') && !s.his('awards'), 'before the answer: award and test result are held');
    ok(/Tom Ek/.test(await T.load(t, 'P1', 'P1', yes)), t + ' asks');
    s = await T.see('P1', 'Tom Ek', 'his');
    eq(FIVE.filter(x => s.his(x)), [], 'after the answer: nothing is counted for the new Tom Ek'); ok(s.held('awards') && s.held('fitness') && s.warn('awards') === GENERAL, 'the award and the test result are held, with no word of a way to clear it: ' + s.warn('awards'));
    ok(!Object.keys(s.paper).some(x => FIVE.includes(x)), 'and nothing of them is on the sheet');
  });

/* ---- 2. a new name ---- */
await block('2 the text list, 008 has the old name', async T => {
  await T.newClass('P1', C); await T.load('008', 'P1', 'P1'); await T.award('Tom Ek', 'OLD NAME'); await T.textList('P1', l => l.map(n => (n === 'Tom Ek' ? 'Thomas Ek' : n))); await T.award('Thomas Ek', 'NEW NAME');
  let s = await T.see('P1', 'Thomas Ek', 'his'); ok(s.his('awards') && !s.held('awards'), 'the award under the new name is hers, the other is not offered');
  ok(s.card.awards.notes.includes('There are awards for Tom Ek too, who is not on the roster of P1 but still in the list P1 in the Behavior and Points Tracker.'), 'the card says that there are awards under the old name: ' + s.card.awards.notes);
  ok(/NEW NAME/.test(s.paper.awards.text) && !/OLD NAME|Tom Ek/.test(s.paper.awards.text), 'the sheet has the new one, and not the old name');
  s = await T.see('P1', 'Ada Byron'); eq(s.card.awards, undefined, 'nobody else gets the sentence');
});
await block('2 the text list, nothing has the old name', async T => {
  await T.newClass('P1', C); await T.award('Tom Ek', 'OLD NAME'); await T.textList('P1', l => l.map(n => (n === 'Tom Ek' ? 'Thomas Ek' : n))); await T.award('Thomas Ek', 'NEW NAME');
  const s = await T.see('P1', 'Thomas Ek'); ok(s.his('awards') && !s.held('awards') && !/Tom Ek/.test(JSON.stringify(s.card)), 'nothing stored ties the two: no guess by a likeness of names');
});
for (const [m, f] of [['008', T => T.load('008', 'P1', 'P1')], ['123', T => T.add123('P1')], ['068', T => T.load068('P1')]]) await block(`2 the row list, ${m} has the old name for the id`, async T => {
  await T.newClass('P1', C); await f(T); await T.award('Tom Ek', 'OLD NAME'); await T.rowRename('P1', 'Tom Ek', 'Thomas Ek'); await T.award('Thomas Ek', 'NEW NAME');
  const s = await T.see('P1', 'Thomas Ek', 'his'); ok(s.his('awards') && s.held('awards'), 'the award under the old name is held beside hers'); ok(s.paper.awards.more && !/OLD NAME/.test(s.paper.awards.text), 'and the sheet says that some records are not shown');
});

/* ---- 3. what clears it ---- */
const clean = async (T, cls, name, label, want = []) => { const s = await T.see(cls, name); eq(s.any, want, label + ': the warning is gone'); return s; };
for (const [t, name] of [['008', 'Mine in the Behavior and Points Tracker'], ['001', 'Mine in the Hall Pass Log'], ['033', 'Mine in the Silent Reading Log']]) await block(`3 a list typed in ${t}`, async T => {
  await T.newClass('P1', C); await T.type(t, 'Mine', C); await T.record(t, 'Mine', 'Tom Ek'); await T.award('Tom Ek', 'Star');
  const s = await T.see('P1', 'Tom Ek'), line = `${GENERAL} ${name[0].toUpperCase() + name.slice(1)} is a list of no class. If it is this class and no student in it was replaced by another with the same name, open it there, choose P1 and press Load.`;
  eq([s.warn(SRC[t]), s.warn('awards')], [line, ABOVE], 'the card says which list and what to press'); await T.load(t, 'Mine', 'P1', true); await clean(T, 'P1', 'Tom Ek', 'loaded');
});
await block('3 a typed list of another kind gets no advice', async T => {
  await T.newClass('P1', C); await T.type('001', 'Club', ['Tom Ek', 'Zoe Lind', 'Ivo Marek', 'Nia Cole']); await T.record('001', 'Club', 'Tom Ek');
  eq((await T.see('P1', 'Tom Ek')).warn('passes'), GENERAL, 'four names, one of them on P1: nothing is said about loading P1');
});
await block('3 060, a class with a name of its own', async T => {
  await T.newClass('P1', C); await T.fitness('', 'P1', 'Tom Ek'); await T.award('Tom Ek', 'Star');
  const line = GENERAL + ' The Fitness and Skill Assessment Tracker calls a class My class, and none here has that name. If it is this class and no student in it was replaced by another with the same name, type P1 as its name there and press Rename this class.', s = await T.see('P1', 'Tom Ek');
  eq([s.warn('awards'), s.warn('fitness')], [line, ABOVE], 'the card says so'); await T.rename060('My class', 'P1'); await clean(T, 'P1', 'Tom Ek', 'renamed there');
});
await block('3 a class renamed in 006', async T => {
  await T.newClass('P1', C); await T.load('008', 'P1', 'P1'); await T.record('008', 'P1', 'Tom Ek'); await T.load('001', 'P1', 'P1'); await T.record('001', 'P1', 'Tom Ek'); await T.fitness('P1', 'P1', 'Tom Ek'); await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 2); await T.renameClass('P1', 'Period 1');
  const s = await T.see('Period 1', 'Tom Ek');
  eq(s.warn('points'), GENERAL + ' P1 in the Behavior and Points Tracker and P1 in the Hall Pass Log are lists of no class. If they are this class and no student in it was replaced by another with the same name, open each there, choose Period 1 and press Load. The Fitness and Skill Assessment Tracker calls a class P1, and none here has that name. If it is this class and no student in it was replaced by another with the same name, type Period 1 as its name there and press Rename this class.', 'everything that has to be done, once');
  ok(s.his('attendance') && !s.held('attendance'), 'attendance by his id is his'); await T.load('008', 'P1', 'Period 1', true); await T.load('001', 'P1', 'Period 1', true); await T.rename060('P1', 'Period 1'); await clean(T, 'Period 1', 'Tom Ek', 'all three followed');
});
await block('3 a class of the Name Picker renamed in 006: 123 still looks for the old name', async T => {
  await T.picker('P3', C); await T.add123('P3'); await T.mark123('P3', 'Tom Ek', 2); await T.giveIds('P3'); await T.award('Tom Ek', 'Star'); await T.renameClass('P3', 'Period 3');
  const line = GENERAL + ' Attendance and Lunch Count still looks for the class P3. If it is this class, rename it back to P3 here, press Update from roster there, then rename it here again.', s = await T.see('Period 3', 'Tom Ek');
  eq([s.warn('attendance'), s.warn('awards')], [line, line], 'the card says the way out'); ok(/There is no saved roster called P3/.test(await T.sync123('P3')), '123 alone cannot');
  await T.renameClass('Period 3', 'P3'); T.answer = 'same'; await T.sync123('P3'); await T.renameClass('P3', 'Period 3'); const e = await clean(T, 'Period 3', 'Tom Ek', 'followed'); ok(e.his('attendance'), 'and the mark is his');
});
await block('3 a list typed in 124', async T => {
  await T.newClass('P1', C); await T.add124('Mine'); await T.type124('Mine', C); await T.mark124('Mine', 'Tom Ek', 'Essay');
  eq((await T.see('P1', 'Tom Ek')).warn('missing'), GENERAL + ' The list Mine in the Missing-Work Tracker is not tied to a class. If it is this class, open it there, choose P1 and press Use this roster.', 'the card says so'); T.answer = 'same'; await T.use124('Mine', 'P1'); const s = await clean(T, 'P1', 'Tom Ek', 'followed'); ok(s.his('missing'), 'and the entry is his');
});
await block('3 a new name, one tool after the other', async T => {
  await T.newClass('P1', C); await T.add123('P1'); await T.add124('P1'); await T.use124('P1', 'P1'); await T.load068('P1'); await T.log068('Tom Ek', 'called'); for (const t of ['008', '013']) await T.load(t, 'P1', 'P1'); await T.record('008', 'P1', 'Tom Ek'); await T.rowRename('P1', 'Tom Ek', 'Thomas Ek'); await T.load('008', 'P1', 'P1', true);
  const still = x => `${GENERAL} ${x} still ha${/ and the | and Ab/.test(x) ? 've' : 's'} Tom Ek. Load the roster there.`; let s = await T.see('P1', 'Thomas Ek');
  eq(s.warn('points'), GENERAL + ' Attendance and Lunch Count, the Missing-Work Tracker, the Contact Log and the Lab Safety Contract Tracker still have Tom Ek. Load the roster there.', 'every tool with the old name'); T.answer = 'same'; await T.sync123('P1'); await T.use124('P1', 'P1'); await T.load('013', 'P1', 'P1', true);
  s = await T.see('P1', 'Thomas Ek'); eq(s.warn('points'), still('The Contact Log'), 'one is left'); ok(await T.box068('move') || await T.box068('same'), '068 asks'); await clean(T, 'P1', 'Thomas Ek', 'the last one answered');
});

/* ---- 4. marks that wait (AI-506) ---- */
for (const k of [123, 124]) await block(`4 marks that wait in ${k}`, async T => {
  const src = k === 123 ? 'attendance' : 'missing', tool = k === 123 ? 'Attendance and Lunch Count' : 'The Missing-Work Tracker', sync = () => (k === 123 ? T.sync123('P1') : T.use124('P1', 'P1'));
  const start = async () => { if (k === 123) { await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 2); await T.mark123('P1', 'Ada Byron', 3); } else { await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Tom Ek', 'OLD WORK'); await T.mark124('P1', 'Ada Byron', 'ADA WORK'); } };
  await T.picker('P1', C); await start(); await T.award('Tom Ek', 'Star'); await T.award('Kai Oduya', 'Star'); await T.giveIds('P1');
  T.answer = 'cancel'; await sync(); let s = await T.see('P1', 'Tom Ek');
  const line = `${GENERAL} ${tool} has not been told yet whether earlier marks are this student’s. Answer there.`;
  ok(s.held(src) && s.warn(src) === line, 'not answered: held, and the card says where to answer: ' + s.warn(src)); ok(s.paper[src].more && !/OLD WORK|1 absence/.test(s.paper[src].text), 'the sheet has no such mark and says that something is not shown'); eq(s.warn('awards'), line, 'his award waits with it');
  s = await T.see('P1', 'Kai Oduya'); eq([s.any, s.his('awards')], [[], true], 'nobody else is in doubt');
  // 'the same': the marks are his
  T.answer = 'same'; await T.page.goto(BASE + '/Tools/' + (k === 123 ? '123-attendance-lunch-count.html' : '124-missing-work-tracker.html')); await settle(T.page, 120); await T.page.click('#firstBox button'); await settle(T.page, 40); await T.reply();
  s = await clean(T, 'P1', 'Tom Ek', 'the same student'); ok(s.his(src) && /OLD WORK|1 absence/.test(s.paper[src].text), 'the marks are his now');
});
for (const k of [123, 124]) await block(`4 another student, ${k}`, async T => {
  const src = k === 123 ? 'attendance' : 'missing', sync = () => (k === 123 ? T.sync123('P1') : T.use124('P1', 'P1'));
  await T.picker('P1', C); if (k === 123) { await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 2); } else { await T.add124('P1'); await T.use124('P1', 'P1'); await T.mark124('P1', 'Tom Ek', 'OLD WORK'); }
  await T.award('Tom Ek', 'Star'); await T.giveIds('P1'); await T.leaves('Tom Ek'); await T.comes('Tom Ek'); T.answer = 'keep'; await sync(); const s = await T.see('P1', 'Tom Ek');
  eq([s.held(src), s.warn(src), s.warn('awards'), s.his('awards')], [true, GENERAL, GENERAL, false], 'kept apart: a namesake, held, and nothing is left to answer'); ok(!/OLD WORK|1 absence/.test(s.paper[src].text), 'nothing of it on the sheet');
});

await browser.close(); server.close();
console.log(`smoke-snapshot-cures: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
