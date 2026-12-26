// smoke-leavers.mjs: 123 "Update from roster" and 124 "Use this roster" / "Use these names" never delete a mark
// without asking (AI-499).
//
//   node Tools/missing-work-tracker/test/smoke-leavers.mjs   (npm run test:leavers; port 11651)
//
// A child renamed in 006's text list gets a new id, and both tools used to delete every mark of the old one without
// a word. SHOTS=<folder> saves the pictures. Everything here is done with the real buttons of 006, 123 and 124 (_teacher.mjs).
import { serve, launch, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { teacher, byName, day } from './_teacher.mjs';

const PORT = 11651, BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT), browser = await launch();
const SHOTS = process.env.SHOTS || '', ONLY = process.env.ONLY || '';
const P1 = ['Tom Ek', 'Ada Byron', 'Kai Oduya'];
const block = async (label, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const swap = (a, b) => l => l.map(x => (x === a ? b : x));

await block('renamed in the text list', async T => {
  await T.newClass('P1', P1);
  await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1); await T.mark123('P1', 'Ada Byron', 2); await T.mark123('P1', 'Tom Ek', 2);
  await T.add124('Science'); await T.use124('Science', 'P1'); await T.mark124('Science', 'Ada Byron', 'Essay'); await T.mark124('Science', 'Tom Ek', 'Essay');
  await T.textList('P1', swap('Ada Byron', 'Ada King'));
  await T.sync123('P1');
  eq(byName(await T.marks123('P1'))['Ada Byron'], [2], "123: Ada Byron's 2 marks are still there after Update from roster and the default answer");
  await T.use124('Science', 'P1');
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: Ada Byron's mark is still there after Use this roster and the default answer");
  await T.type124('Science', ['Tom Ek', 'Kai Oduya']);
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: ... and after Use these names without her");
});

const asked = p => p.evaluate(() => { const d = document.getElementById('leaveAsk'); return d && d.open ? { title: d.querySelector('h2').textContent, lines: [...d.querySelectorAll('li')].map(x => x.textContent), text: d.querySelector('p').textContent, buttons: [...d.querySelectorAll('button')].map(b => b.dataset.answer + ': ' + b.textContent), focus: document.activeElement.dataset.answer || '' } : null; });
const press123 = async (T, cls) => { await T.go('123-attendance-lunch-count.html'); await T.page.selectOption('#sectionSelect', cls); await T.page.click('#syncBtn'); await settle(T.page, 40); };
const reset = async (T, key, was) => { await T.page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, was]); };
const raw = (T, k) => T.page.evaluate(k => localStorage.getItem(k), k);

await block('123: each answer', async T => {
  const p = T.page;
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 0); await T.mark123('P1', 'Ada Byron', 1); await T.mark123('P1', 'Kai Oduya', 1, 1);
  await p.locator('.tile', { hasText: 'Kai Oduya' }).locator('.lunch button').first().click();
  await T.textList('P1', swap('Ada Byron', 'Ada King'));
  await press123(T, 'P1'); const was = await raw(T, 'alc_v1');
  eq(await asked(p), { title: 'Ada Byron is not on the P1 roster now', lines: ['Ada Byron: 2 marks'], text: 'Keeping is safe: no mark is lost, and you can remove a name later.',
    buttons: ['keep: Keep Ada Byron in this class, with the marks', 'move: Ada Byron is now Ada King: move the marks', 'remove: Remove Ada Byron and 2 marks', 'cancel: Cancel: change nothing'], focus: 'keep' }, '123: the question');
  const axe = await a11yScan(p, { include: '#leaveAsk' }); eq(axe.map(v => v.id), [], '123: the question is axe clean');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/123-question.png' });
  await p.click('#leaveAsk [data-answer="cancel"]');
  eq([JSON.parse(await raw(T, 'alc_v1')).data, await p.innerText('#status'), await p.evaluate(() => document.activeElement.id)], [JSON.parse(was).data, 'Nothing was changed.', 'syncBtn'], 'Cancel changes nothing and gives the focus back');

  await p.click('#syncBtn'); await p.keyboard.press('Escape'); await settle(p, 40);
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada King': [0], 'Kai Oduya': [1], 'Ada Byron': [2] }, 'Escape keeps her, after the roster');
  eq(await p.innerText('#status'), '1 added, 0 removed. Kept, not on the roster: Ada Byron.', '... and says so');
  eq(await p.$$eval('.tile', t => t.map(x => [x.querySelector('.nm').firstChild.textContent, !!x.querySelector('.off'), !!x.querySelector('.takeoff')])), [['Tom Ek', false, false], ['Ada King', false, false], ['Kai Oduya', false, false], ['Ada Byron', true, true]], 'only she is told apart, with a Remove button');
  ok(/0 here, 1 absent, 3 not marked yet/.test(await p.innerText('#totals')), 'she counts in the totals as before: ' + await p.innerText('#totals'));
  ok(/Ada Byron/.test(await downloadText(p, '#csvBtn')), '... and is in the CSV');
  await p.click('#tabWeek'); eq(await p.$$eval('#weekTable tbody .off', x => x.length), 1, '... and told apart in the week');
  await p.click('#tabToday');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/123-kept.png', fullPage: true });
  eq((await a11yScan(p)).map(v => v.id), [], '123: the page with a kept student is axe clean');
  { // marking her does not touch the skip list, even when another class has an Ada Byron
    await T.newClass('P2', ['Ada Byron', 'Bea Cole']); await T.mark123('P1', 'Ada Byron', 0, 4); await T.mark123('P1', 'Ada Byron', 0, 1); await T.mark123('P1', 'Ada Byron', 0, 1);
    const ids = (await T.read('crh_students_v1')).rosters.P2.students[0].id;
    ok(!JSON.stringify(await T.read('crh_flags_v1')).includes(ids), "a mark for the kept Ada Byron never puts P2's Ada Byron on the skip list"); }
  await p.click('.takeoff'); eq((await asked(p)).buttons, ['cancel: Keep Ada Byron', 'remove: Remove Ada Byron and 2 marks'], 'Remove asks, Keep first');
  eq((await asked(p)).focus, 'cancel', '... with the focus on Keep'); await p.keyboard.press('Escape'); await settle(p, 30);
  eq(byName(await T.marks123('P1'))['Ada Byron'], [2], '... Escape keeps');
  await p.click('.takeoff'); await p.click('#leaveAsk [data-answer="remove"]'); await settle(p, 30);
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada King': [0], 'Kai Oduya': [1] }, '... Remove removes only her');

  await reset(T, 'alc_v1', was); T.answer = 'move'; ok(/Ada Byron is now Ada King, with 2 marks\./.test(await T.sync123('P1')), 'move says so');
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada King': [2], 'Kai Oduya': [1] }, 'move: the marks are under Ada King');
  const king = (await T.read('crh_students_v1')).rosters.P1.students.find(x => x.name === 'Ada King').id;
  ok(JSON.stringify((await T.read('crh_flags_v1')).flags[king] || {}).includes(day(0)), "... and today's Absent puts Ada King on the skip list");
  await reset(T, 'alc_v1', was); T.answer = 'remove'; await T.sync123('P1');
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada King': [0], 'Kai Oduya': [1] }, 'remove: gone, on the answer');
  T.asked = []; T.answer = 'keep'; await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); eq(await T.sync123('P1'), '0 added, 1 removed.', 'a name without marks leaves without a question'); eq(T.asked, [], '... none was asked');
  await T.textList('P1', l => l.filter(x => x !== 'Kai Oduya')); await T.sync123('P1');
  ok(/Kai Oduya: 1 mark and 1 lunch choice/.test(T.asked[0]) && !/is now/.test(T.asked[0]), 'a lunch choice is named too; no new name, so no "is now"');
  // the same name back under a new id: asked, never assumed
  T.asked = []; T.answer = 'same'; await T.textList('P1', l => l.concat('Kai Oduya')); await T.sync123('P1');
  ok(/Is this the same Kai Oduya\?/.test(T.asked[0]) && /It is the same Kai Oduya: move the marks/.test(T.asked[0]), 'the same name as a new entry is asked about (' + JSON.stringify(T.asked[0]) + ')');
  eq(byName(await T.marks123('P1'))['Kai Oduya'], [1], '... "the same" moves the marks and leaves one of them');
});

await block('123: the roster is gone', async T => {
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1);
  await T.page.evaluate(() => localStorage.setItem('np_rosters', '{}'));      // as the Name Picker's Delete leaves it
  ok(/nothing was changed/.test(await T.sync123('P1')), 'an empty or deleted roster changes nothing');
  eq(byName(await T.marks123('P1')), { 'Tom Ek': [0], 'Ada Byron': [1], 'Kai Oduya': [0] }, '... everyone is still there');
  eq(await T.page.$$eval('.off', x => x.length), 0, '... and nobody is called off the roster');
});

await block('124: each answer', async T => {
  const p = T.page;
  await T.newClass('P1', P1); await T.newClass('P2', ['Tom Ek', 'Bea Cole']); await T.add124('Science'); await T.use124('Science', 'P1');
  await T.mark124('Science', 'Ada Byron', 'Essay'); await T.mark124('Science', 'Tom Ek', 'Essay'); await T.mark124('Science', 'Ada Byron', 'Lab');
  const was = await raw(T, 'mwt_v1');
  await T.textList('P1', swap('Ada Byron', 'Ada King'));
  await T.open124(); await p.selectOption('#rosterSelect', 'P1'); await p.click('#useRosterBtn'); await settle(p, 40);
  eq(await asked(p), { title: 'Ada Byron is not on the P1 roster now', lines: ['Ada Byron: 2 marks'], text: 'Keeping is safe: no mark is lost, and you can remove a name later.',
    buttons: ['keep: Keep Ada Byron in this class, with the marks', 'move: Ada Byron is now Ada King: move the marks', 'remove: Remove Ada Byron and 2 marks', 'cancel: Cancel: change nothing'], focus: 'keep' }, '124: the question');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/124-question.png' });
  await p.keyboard.press('Enter'); await settle(p, 40);
  eq(await p.innerText('#msg'), 'Using 3 students from P1. Kept as well: Ada Byron.', 'Enter keeps, and says so');
  eq(await p.$$eval('#gridBody tr', t => t.map(x => [x.querySelector('th').firstChild.textContent, !!x.querySelector('.off')])), [['Tom Ek', false], ['Ada King', false], ['Kai Oduya', false], ['Ada Byron', true]], 'only she is told apart in the grid');
  eq(await p.$eval('#gridFoot td.tot', x => x.textContent), '3', 'she counts as before');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/124-kept.png', fullPage: true });
  eq((await a11yScan(p)).map(v => v.id), [], '124: the page with a kept student is axe clean');
  await p.click('#listTab'); eq(await p.$$eval('#stuList .off', x => x.length), 1, '... and in the Missing list'); await p.click('#gridTab');
  await p.click('#gridBody .off + button'); eq((await asked(p)).focus, 'cancel', 'Remove asks, with the focus on Keep'); await p.click('#leaveAsk [data-answer="remove"]'); await settle(p, 40);
  eq(byName(await T.marks124('Science')), { 'Tom Ek': [1], 'Ada King': [0], 'Kai Oduya': [0] }, '... and removes only her');
  for (const [a, want] of [['move', { 'Tom Ek': [1], 'Ada King': [2], 'Kai Oduya': [0] }], ['remove', { 'Tom Ek': [1], 'Ada King': [0], 'Kai Oduya': [0] }], ['cancel', { 'Tom Ek': [1], 'Ada Byron': [2], 'Kai Oduya': [0] }]]) {
    await reset(T, 'mwt_v1', was); await T.go('124-missing-work-tracker.html'); T.answer = a; await T.use124('Science', 'P1'); eq(byName(await T.marks124('Science')), want, '124: ' + a);
  }
  // another class's roster by mistake: its own Tom Ek is another child
  await reset(T, 'mwt_v1', was); await T.go('124-missing-work-tracker.html'); T.asked = []; T.answer = 'keep'; await T.use124('Science', 'P2');
  ok(/2 names in this class have no match on the P2 roster now/.test(T.asked[0]) && /as a new entry, maybe another student/.test(T.asked[0]), "P2's Tom Ek is not taken for P1's (" + JSON.stringify(T.asked[0]) + ')');
  eq(byName(await T.marks124('Science')), { 'Tom Ek': [0, 1], 'Bea Cole': [0], 'Ada Byron': [2] }, '... every mark is where it was');
  // the names box shows both Tom Eks; pressing the button on it as it stands changes nobody
  const m0 = await T.marks124('Science'); T.asked = []; await T.open124(); await p.click('#useNamesBtn'); await settle(p, 40);
  eq([await T.marks124('Science'), await asked(p)], [m0, null], 'Use these names on the list as it stands keeps both Tom Eks and asks nothing');
  await T.type124('Science', ['Tom Ek', 'Tom Ek', 'Bea Cole', 'Ada King']); ok(/Ada Byron is not among the names you typed now/.test(T.asked[0]) && /Ada Byron is now Ada King/.test(T.asked[0]), 'a name changed in the box is asked about');
  eq(byName(await T.marks124('Science'))['Ada Byron'], [2], '... and kept by default');
});

await block('123: two of one name', async T => {      // the one on the roster is still put on the skip list
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Tom Ek', 1);
  await T.textList('P1', l => l.filter(x => x !== 'Tom Ek')); await T.textList('P1', l => l.concat('Tom Ek')); await T.sync123('P1');
  eq(byName(await T.marks123('P1'))['Tom Ek'], [0, 1], 'by default the marks stay with the old Tom Ek, and both are in the class');
  await T.mark123('P1', 'Tom Ek', 0, 2);
  const id = (await T.read('crh_students_v1')).rosters.P1.students.find(x => x.name === 'Tom Ek').id;
  ok(JSON.stringify((await T.read('crh_flags_v1')).flags[id] || {}).includes(day(0)), 'the Tom Ek on the roster, marked absent, is on the skip list');
});

await block('a double click', async T => {
  await T.newClass('P1', P1); await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1); await T.textList('P1', l => l.filter(x => x !== 'Ada Byron'));
  await T.go('123-attendance-lunch-count.html');
  const hit = await T.page.evaluate(() => { document.getElementById('syncBtn').click(); const b = document.querySelector('#leaveAsk [data-answer="remove"]'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })); return document.getElementById('leaveAsk').open; });
  ok(hit, 'the second click of a double click answers nothing');
});

await block('sizes', async T => {
  const p = T.page, many = Array.from({ length: 30 }, (_, i) => 'Alexandria Montgomery-Featherstonehaugh ' + String.fromCharCode(65 + i % 26) + (i > 25 ? 'x' : ''));
  await T.newClass('Period 7 Advanced Placement Environmental Science', many); await T.add123('Period 7 Advanced Placement Environmental Science');
  await p.click('#allPresentBtn');
  await T.add124('Science'); await T.use124('Science', 'Period 7 Advanced Placement Environmental Science'); await T.mark124('Science', many[0], 'Essay'); await T.mark124('Science', many[1], 'Essay');
  await T.textList('Period 7 Advanced Placement Environmental Science', l => ['Zed Ali'].concat(l.slice(25)));
  for (const [w, h, theme] of [[360, 640, 'light'], [360, 640, 'dark'], [1280, 720, 'light'], [1024, 768, 'dark'], [1920, 1080, 'light']]) {
    await p.setViewportSize({ width: w, height: h });
    for (const f of ['123', '124']) {
      await T.go(f === '123' ? '123-attendance-lunch-count.html' : '124-missing-work-tracker.html');
      await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      const open = async () => { if (f === '123') await p.click('#syncBtn'); else { await T.open124(); await p.selectOption('#rosterSelect', { index: 1 }); await p.click('#useRosterBtn'); } await settle(p, 60); };
      await open();
      const g = await p.evaluate(() => { const d = document.getElementById('leaveAsk'), r = d.getBoundingClientRect(); const over = [...d.querySelectorAll('button, li, h2, p')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right + 1).length;
        const keep = d.querySelector('[data-answer=keep]').getBoundingClientRect(), last = d.querySelector('[data-answer=cancel]').getBoundingClientRect(); return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, over, keep: keep.top >= 0 && keep.bottom <= innerHeight, last: last.bottom <= innerHeight, side: document.documentElement.scrollWidth <= document.documentElement.clientWidth }; });
      eq(g, { in: true, over: 0, keep: true, last: w > 400 || g.last, side: g.side }, `${f} ${w}x${h} ${theme}: the question is inside the window, text inside its box`);
      eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], `${f} ${w}x${h} ${theme}: axe`);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${f}-many-${w}-${theme}.png` });
      await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 60);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${f} ${w}: no sideways scroll with kept students`);
      if (SHOTS && w === 360) await p.screenshot({ path: `${SHOTS}/${f}-many-kept-${w}-${theme}.png`, fullPage: false });
    }
  }
});

/* A random term through the real buttons of all four tools. Children are objects here; the answers are the ones that
   lose nothing (keep, Escape, cancel), so at the end every record must be there and be its own child's.
   records-fuzz.test.mjs does the same with the cores, thousands of steps and every answer. SEEDS=<n> for more. */
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (let seed = 1; seed <= (+process.env.SEEDS || 4); seed++) await block('random term ' + seed, async T => {
  const r = rng(seed * 7919), pick = a => a[Math.floor(r() * a.length)], POOL = ['Tom Ek', 'Ada Byron', 'Kai Oduya', 'Tom Ekman', 'Ada King', 'Bea Cole'];
  const cls = {}, owner = {}, rec = [], did = []; let n = 0;
  const kid = name => ({ was: [name], name });
  const learn = async c => { (await T.read('crh_students_v1')).rosters[c].students.forEach(s => { const k = cls[c].find(x => x.name === s.name); if (k && !owner[s.id]) owner[s.id] = k; }); };
  for (const c of ['P1', 'P2']) { cls[c] = POOL.filter(() => r() < 0.6).slice(0, 4).map(kid); if (cls[c].length < 2) cls[c] = [kid('Tom Ek'), kid('Ada Byron')]; await T.newClass(c, cls[c].map(x => x.name)); await learn(c); await T.add123(c); }
  await T.add124('Science');
  const free = c => pick(POOL.filter(x => !cls[c].some(k => k.name === x)));
  const act = {
    async row(c) { const k = pick(cls[c]), to = free(c); if (!to) return; await T.rowRename(c, k.name, to); k.name = to; k.was.push(to); },
    async text(c) { const k = pick(cls[c]), to = free(c); if (!to) return; const from = k.name; k.name = to; k.was.push(to); await T.textList(c, swap(from, to)); },
    async another(c) { const k = pick(cls[c]), m = k.name; await T.textList(c, l => l.filter(x => x !== m)); await T.textList(c, l => l.concat(m)); cls[c] = cls[c].filter(x => x !== k).concat(kid(m)); },
    async att(c) { await T.sync123(c); if (T.answer === 'cancel') return; const k = pick(cls[c]), d = ++n; await T.mark123(c, k.name, d, 3); rec.push(['123', c, day(d), k]); },
    async miss(c) { await T.use124('Science', c); if (T.answer === 'cancel') return; const k = pick(cls[c]), t = 'Work ' + (++n); await T.mark124('Science', k.name, t); rec.push(['124', 'Science', t, k]); },
    async call(c) { await T.load068(c); const k = pick(cls[c]), t = 'call ' + (++n); await T.log068(k.name, t); rec.push(['068', '', t, k]); },
  };
  for (let i = 0; i < 16; i++) {
    const a = pick(['row', 'row', 'text', 'another', 'att', 'att', 'miss', 'miss', 'call', 'call']), c = pick(['P1', 'P2']);
    T.answer = pick(['keep', 'keep', 'Escape', 'cancel']); did.push(a + ' ' + c + ' ' + T.answer); await act[a](c); if (a !== 'att' && a !== 'miss' && a !== 'call') await learn(c);
  }
  const alc = await T.read('alc_v1'), mw = (await T.read('mwt_v1')).sections.Science, calls = await T.entries(), bad = [];
  rec.forEach(([tool, c, key, k]) => {
    if (tool === '068') { if (!k.was.includes(calls[key])) bad.push(`${key} of ${k.was} is under ${calls[key]}`); return; }
    const cells = tool === '123' ? (alc.sections[c].days[key] || { a: {} }).a : mw.cells[(mw.assignments.find(x => x.title === key) || {}).id] || {};
    const ids = Object.keys(cells);
    if (ids.length !== 1 || owner[ids[0]] !== k) bad.push(`${tool} ${key} of ${k.was}: ${ids.map(x => owner[x] && owner[x].was)}`);
  });
  eq(bad, [], `random term ${seed}: ${rec.length} records, each still its child's (${did.join(', ')})`);
});

console.log(`\nsmoke-leavers: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
