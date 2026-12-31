// smoke-two-windows.mjs: 006, 042 and 060 open in two windows at once, one of them in the middle of something (AI-510, fix pass 1).
//   1. 060: window B stores while A types. The box in A keeps its letters, its cursor and what is selected; what is half typed, or typed and not
//      saved, stays; what B stored is there; a table or a form that A is in is drawn again only when A has left it.
//   2. 060: thirty children, one score after the other over old ones, by Tab, Enter and the arrow key, at a normal and at a fast speed, while B stores
//      every 0.2 to 0.5 s; and the post-test, where a Growth column appears on the way: every score with its child, none of B's lost.
//   3. 006: the open class renamed, split, moved out of, deleted, its name given to another one, in chains: a class is offered only when it is that class.
//   4. 006's own box for Delete and Archive: the second half of a double tap does nothing on the page.
//   5. 042: a preset is not changed by opening it, whatever template it names.
//
//   node Tools/class-roster-hub/test/smoke-two-windows.mjs   (npm run test:two-windows; port 11872)
//   ONLY=<part of a label>  RUNS=10 PAR=3 (part 2; PAR = at the same time)  CHAINS=60 FIRST=1 (part 3)
//
// Real keys and real buttons; B is a page of its own, so another renderer process. Invented children only.
import { serve, launch, settle } from '../../board-check/harness.mjs';
import { hands } from './_hub-hands.mjs';

const PORT = 11872, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', RUNS = +(process.env.RUNS || 1), PAR = +(process.env.PAR || 3), CHAINS = +(process.env.CHAINS || 14), FIRST = +(process.env.FIRST || 1);
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const FILE = { '042': '042-certificate-award-maker', '060': '060-fitness-skill-assessment-tracker' };
const dump = p => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => { const v = localStorage.getItem(k); try { return [k, JSON.parse(v)]; } catch { return [k, v]; } })));
async function two(label, seed, f, o = {}) {
  if (ONLY && !label.includes(ONLY)) return;
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', hasTouch: !!o.touch }), errors = [];
  const page = async () => { const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(String(e))); p.on('dialog', d => { if (d.type() !== 'beforeunload') errors.push('a real ' + d.type()); d.accept().catch(() => {}); }); return p; };
  try {
    const s = await page(); await s.goto(BASE + '/robots.txt'); await s.evaluate(x => { for (const k in x) localStorage.setItem(k, typeof x[k] === 'string' ? x[k] : JSON.stringify(x[k])); }, seed); await s.close();
    const go = async p => { await p.goto(`${BASE}/Tools/${FILE[o.id || '060']}.html`, { waitUntil: 'load' }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await settle(p, 80); return p; };
    const a = await page(), b = await page(); if (!o.bare) { await go(a); await go(b); }
    await f(a, b, (x, l) => ok(x, `${label}: ${l}`), (x, y, l) => eq(x, y, `${label}: ${l}`), go);
  } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 4).join(' ')}`); }
  eq(errors, [], label + ': no page errors'); await c.close();
}

/* ---- 1. 060 ---- */
const EV = t => [{ id: t + '1', name: 'Mile run', type: 'time' }, { id: t + '2', name: 'Push-ups', type: 'count' }, { id: t + '3', name: 'Curl-ups', type: 'count' }], KIDS = ['Ana Fox', 'Bob Li', 'Cy Orr'];
const cls = (t, n, kids = KIDS) => ({ roster: kids, events: EV(t), results: { [kids[0] + '|' + t + '2']: n }, post: {} });
const fit = () => ({ fsat_tracker_v1: { v: 2, current: 'P 1', classes: { 'P 1': cls('e', '11'), 'P 2': cls('f', '22') } } });
const cell = (kid, ev) => `input[data-student="${kid}"][data-event="${ev}"]`, ANA = cell('Ana Fox', 'e2'), BOB = cell('Bob Li', 'e2'), store = async p => (await dump(p)).fsat_tracker_v1.classes, note = p => p.textContent('#classNote');
const focus = p => p.evaluate(() => { const a = document.activeElement; return [a.tagName, ...[...a.attributes].filter(x => /^(id|data-)/.test(x.name)).map(x => x.name + '=' + x.value), a.value === undefined ? '' : a.value, a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' ? a.selectionStart + '-' + a.selectionEnd : ''].join(' '); });
const list = (p, names) => p.fill('#rosterInput', names.join('\n')).then(() => p.click('#saveRosterBtn'));
const remove = async p => { await p.click('#deleteClassBtn'); await p.click('#leaveAsk [data-answer="remove"]'); }, rename = async (p, n) => { await p.fill('#className', n); await p.click('#renameClassBtn'); };
const label = '[data-band-label="e2"] >> nth=0', cut = '[data-band-cut="e2"] >> nth=0';
await two('060 a score is selected and typed over', fit(), async (a, b, ok, eq) => {
  await a.click(ANA); await a.keyboard.press('Control+a'); const was = await focus(a); await b.fill(BOB, '44'); await settle(a, 200); eq(await focus(a), was, 'still selected'); eq(await a.inputValue(BOB), '44', 'theirs is on the screen');
  await a.keyboard.type('30'); await settle(a, 60); const d = (await store(a))['P 1'].results; eq([d['Ana Fox|e2'], d['Bob Li|e2']], ['30', '44'], 'both stored');
});
for (const [what, go] of [['a list', a => a.focus('[data-etype="e2"]')], ['a button', a => a.focus('[data-del-event="e2"]')], ['a heading', a => a.focus('th[data-sort-by="e2"]')], ['the bands', a => a.focus('[data-bands-box="e2"] summary')], ['the middle of a name', async a => { await a.click('[data-ename="e2"]'); await a.keyboard.press('End'); await a.keyboard.press('ArrowLeft'); }]])
  for (const [how, b1] of [['a score', b => b.fill(BOB, '44')], ['a student more', b => list(b, [...KIDS, 'Eve Oz'])], ['an event more', b => b.click('#addEventBtn')]]) await two(`060 the focus on ${what}, there ${how}`, fit(), async (a, b, ok, eq) => { await go(a); const was = await focus(a); await b1(b); await settle(a, 200); eq(await focus(a), was, 'it stays'); });
for (const [what, type, end] of [['a label', async a => { await a.click(label); await a.keyboard.type('Good'); }, async a => { await a.keyboard.press('Tab'); await a.keyboard.type('20'); }], ['a cut-off', async a => { await a.click(cut); await a.keyboard.type('20'); }, async a => { await a.click(label); await a.keyboard.type('Good'); }]])
  for (const [how, b1] of [['a score', b => b.fill(BOB, '44')], ['an event more', b => b.click('#addEventBtn')], ['an event renamed', b => b.fill('[data-ename="e3"]', 'Sit-ups')]]) for (const left of [false, true]) await two(`060 half a band, ${what}${left ? ', and left' : ''}, there ${how}`, fit(), async (a, b, ok, eq) => {
    await type(a); if (left) await a.click('#className'); const was = [await a.inputValue(label), await a.inputValue(cut)]; await b1(b); await settle(a, 250); eq([await a.inputValue(label), await a.inputValue(cut)], was, 'it stays'); if (!left) eq(await a.$$eval('.event-block', l => l.length), 3, 'the form is not drawn again');
    if (left) await a.click(what === 'a label' ? label : cut); await end(a); await settle(a, 80); const c = (await store(a))['P 1']; eq(c.events[1].bands, [{ label: 'Good', min: 20 }], 'and can be ended');
    ok(how === 'a score' ? c.results['Bob Li|e2'] === '44' : how === 'an event more' ? c.events.length === 4 : c.events[2].name === 'Sit-ups', 'theirs is stored'); await a.click('#className'); await settle(a, 250); eq([await a.$$eval('.event-block', l => l.length), await a.inputValue('[data-ename="e3"]')], [c.events.length, c.events[2].name], 'and drawn once the form is left');
  });
await two('060 a student more there, while a score is typed', fit(), async (a, b, ok, eq) => {
  await a.click(ANA); await a.keyboard.press('End'); await list(b, ['Zed Ox', ...KIDS]); await settle(a, 250); eq(await a.$$eval('[data-student-row]', l => l.length), 3, 'the table is not drawn again'); await a.keyboard.type('9'); await a.keyboard.press('Tab'); await a.keyboard.type('5'); await settle(a, 300);
  eq(await a.$$eval('[data-student-row]', l => l.length), 3, 'nor on the way through it'); await a.click('#className'); await settle(a, 250); eq(await a.$$eval('[data-student-row]', l => l.map(x => x.dataset.studentRow)), ['Zed Ox', ...KIDS], 'but when it is left'); const d = (await store(a))['P 1']; eq([d.results['Ana Fox|e2'], d.results['Ana Fox|e3'], d.roster.length], ['119', '5', 4], 'all stored');
});
await two('060 a student more there, while the mouse button is down on a heading', fit(), async (a, b, ok, eq) => {
  await a.hover('th[data-sort-by="e2"]'); await a.mouse.down(); await list(b, ['Zed Ox', ...KIDS]); await settle(a, 250); await a.mouse.up(); await settle(a, 250); eq([await a.$$eval('th.sorted-on', l => l.map(x => x.dataset.sortBy)), await a.$$eval('[data-student-row]', l => l.length)], [['e2'], 4], 'the press counts, and the student is there');
});
await two('060 the same score typed in both', fit(), async (a, b, ok, eq) => {
  await a.click(ANA); await b.fill(ANA, '77'); await settle(a, 200); eq(await a.inputValue(ANA), '11', 'the box with the focus is left alone'); await a.keyboard.press('Tab'); await settle(a, 250); eq(await a.inputValue(ANA), '77', 'and shows theirs when it is left'); eq((await store(a))['P 1'].results['Ana Fox|e2'], '77', 'which is stored');
});
await two('060 names typed and not saved, a student more and one less there', fit(), async (a, b, ok, eq) => {
  await a.click('#rosterInput'); await a.keyboard.press('Control+End'); await a.keyboard.type('\nDee Ash'); await list(b, ['Ana Fox', 'Cy Orr', 'Eve Oz']); await settle(a, 250); eq(await a.inputValue('#rosterInput'), 'Ana Fox\nBob Li\nCy Orr\nDee Ash', 'they stay'); await a.click('#saveRosterBtn'); await settle(a, 80);
  eq((await store(a))['P 1'].roster, ['Ana Fox', 'Cy Orr', 'Dee Ash', 'Eve Oz'], 'both changes are in it'); ok(/kept: Eve Oz/.test(await note(a)) && /Taken off in another tab meanwhile: Bob Li/.test(await note(a)), 'and it is said');
});
for (const [what, type, there] of [['names', async a => { await a.click('#rosterInput'); await a.keyboard.press('Control+End'); await a.keyboard.type('\nDee Ash'); }, a => a.inputValue('#rosterInput')], ['half a band', async a => { await a.click(label); await a.keyboard.type('Good'); }, a => a.inputValue(label)], ['a score', async a => { await a.click(ANA); await a.keyboard.press('End'); await a.keyboard.type('9'); }, a => a.inputValue(ANA)]])
  await two(`060 the class deleted there, ${what} typed here`, fit(), async (a, b, ok, eq) => {
    await type(a); const was = await there(a), on = await focus(a); await remove(b); await settle(a, 250); eq([await there(a), await focus(a)], [was, on], 'it stays, and so does the cursor'); ok(/P 1” was renamed or deleted in another tab, so nothing you type here is saved/.test(await note(a)), 'and it is said'); eq(await a.textContent('#classSelect option:checked'), 'P 1 (not saved any more)', 'in the list of classes too');
    await a.click(ANA); await a.keyboard.press('Control+a'); await a.keyboard.type('55'); await settle(a, 60); eq(Object.keys(await store(a)), ['P 2'], 'nothing is made again by a key'); eq((await store(a))['P 2'].results, { 'Ana Fox|f2': '22' }, 'and nothing goes into another class');
    await a.click('#saveRosterBtn'); eq(await a.textContent('#leaveAsk h2'), 'Save “P 1” again?', 'Save roster asks'); await a.click('#leaveAsk [data-answer="cancel"]'); eq(Object.keys(await store(a)), ['P 2'], 'Cancel makes nothing'); await settle(a, 450); await a.click('#saveRosterBtn'); await a.click('#leaveAsk [data-answer="keep"]'); await settle(a, 80);
    const c = (await store(a))['P 1']; eq([c.roster.includes('Dee Ash'), c.results['Ana Fox|e2']], [what === 'names', '55'], 'saved again with all of it');
  });
await two('060 the class deleted there, nothing typed, Save roster', fit(), async (a, b, ok, eq) => {
  await a.click('#rosterInput'); await remove(b); await settle(a, 250); await a.click('#saveRosterBtn'); await settle(a, 300); eq([await a.textContent('#leaveAsk h2'), await a.textContent('#classSelect option:checked')], ['Save “P 1” again?', 'P 1 (not saved any more)'], 'it is still the class on the screen while the question stands'); await a.click('#leaveAsk [data-answer="keep"]'); await settle(a, 200);
  eq([(await store(a))['P 1'].roster, await a.inputValue('#classSelect')], [KIDS, 'P 1'], 'and it is saved'); await a.click('#rosterInput'); await b.selectOption('#classSelect', 'P 1'); await remove(b); await settle(a, 250); await a.click('#className'); await settle(a, 250); eq(await a.inputValue('#classSelect'), 'P 2', 'left with nothing typed: the other one is open');
});
await two('060 the class deleted there, nobody in a field', fit(), async (a, b, ok, eq) => { await remove(b); await settle(a, 250); eq(await a.inputValue('#classSelect'), 'P 2', 'the other one is open'); ok(/P 1” was renamed or deleted.*This is “P 2”/.test(await note(a)), 'and it is said'); });
await two('060 the class renamed there while a score is typed', fit(), async (a, b, ok, eq) => {
  await a.click(ANA); await a.keyboard.press('End'); await a.keyboard.type('9'); const on = await focus(a); await rename(b, 'P One'); await settle(a, 250); eq(await focus(a), on, 'the cursor stays'); await a.keyboard.type('5'); await settle(a, 60); const d = await store(a); eq([Object.keys(d), d['P One'].results['Ana Fox|e2'], await a.inputValue('#classSelect')], [['P One', 'P 2'], '1195', 'P One'], 'the score goes into the class under its new name'); ok(/is called “P One” now/.test(await note(a)), 'and it is said');
});
for (const [what, go, undo, now, want] of [['a score', async a => { await a.click(BOB); await a.keyboard.type('7'); }, b => b.fill(BOB, ''), d => d['P 1'].results['Bob Li|e2'], ''], ['a class', async a => { await a.fill('#className', 'P 9'); await a.click('#addClassBtn'); }, async b => { await b.selectOption('#classSelect', 'P 9'); await remove(b); }, d => Object.keys(d), ['P 1', 'P 2']]])
  await two(`060 ${what} made here, taken away there within a second`, fit(), async (a, b, ok, eq) => { await go(a); await settle(a, 80); await undo(b); await b.goto(BASE + '/robots.txt'); await settle(a, 300); eq(now(await store(a)), want, 'it stays away'); });
await two('060 alone: the document as it always was', fit(), async (a, b, ok, eq) => { await b.goto(BASE + '/robots.txt'); await a.reload(); await settle(a, 100); await a.fill(ANA, '12'); eq(Object.keys((await dump(a)).fsat_tracker_v1), ['v', 'current', 'classes'], 'nothing beside the classes'); });
await two('060 the last event deleted', fit(), async (a, b, ok, eq) => { for (const i of [1, 2, 3]) await a.click(`[data-del-event="e${i}"]`); eq((await store(a))['P 1'].events, [], 'none is left'); await a.click('#addEventBtn'); eq((await store(a))['P 1'].events.length, 1, 'one more is one'); });
await two('060 the store is full, then not', fit(), async (a, b, ok, eq) => {
  await a.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; }); await a.click(ANA); await a.keyboard.press('Control+a'); await a.keyboard.type('30'); await b.fill(BOB, '44'); await settle(a, 200); eq([await a.inputValue(ANA), await a.inputValue(BOB)], ['30', '44'], 'both are on the screen');
  await a.evaluate(() => { Storage.prototype.setItem = window.__set; }); await a.keyboard.press('Tab'); await a.keyboard.type('6'); await settle(a, 80); const r = (await store(a))['P 1'].results; eq([r['Ana Fox|e2'], r['Bob Li|e2'], r['Ana Fox|e3']], ['30', '44', '6'], 'and stored with the next one');
});

/* ---- 2. thirty children ---- */
const R = Array.from({ length: 30 }, (_, i) => 'Kid ' + String.fromCharCode(65 + i % 26) + ' N' + i), old = () => { const s = fit(), c = cls('e', '', R); R.forEach((n, i) => { ['e1', 'e2', 'e3'].forEach(e => { c.results[n + '|' + e] = e === 'e1' ? '9:' + (10 + i) : '1' + i % 10; }); }); s.fsat_tracker_v1.classes['P 1'] = c; return s; };
let wrong = 0, gone = 0, typedAll = 0, theirsAll = 0; const jobs = [];
for (let run = 0; run < RUNS; run++) for (const [speed, hold, gap] of [['normal', 70, 110], ['fast', 12, 18]]) for (const way of ['Tab', 'Enter', 'ArrowDown']) for (const phase of ['pre', 'post']) for (const other of phase === 'pre' ? [true] : run % 2 ? [false] : [false, true]) {
  if (RUNS === 1 && speed === 'normal' && !(phase === 'pre' && way === 'Tab') && !(phase === 'post' && way === 'Enter' && other)) continue;      // a minute each: the rest with RUNS=2 and more
  jobs.push(() => two(`060 thirty children, ${way}, ${speed}, ${phase}-test${other ? ', the other window stores' : ''}, run ${run + 1}`, old(), async (a, b, ok, eq) => {
    if (phase === 'post') { await a.check('#phasePost'); await b.check('#phasePost'); } await a.click(cell(R[0], 'e1')); await a.keyboard.press('Control+a');
    const want = {}, theirs = {}; let stop = false, n = 0;
    const bg = (async () => { while (other && !stop) { await settle(b, 200 + Math.random() * 300); if (stop) break; const k = R[(n * 7) % 30], v = 'b' + ++n; await b.fill(cell(k, 'e3'), v); theirs[k + '|e3'] = v; } })();
    const press = async k => { await a.keyboard.down(k); await settle(a, hold); await a.keyboard.up(k); await settle(a, gap); }, put = async (k, ev, v) => { want[k + '|' + ev] = v; for (const x of v) await press(x); };
    if (way === 'Tab') for (let i = 0; i < 30; i++) { await put(R[i], 'e1', '7:' + (10 + i)); await press('Tab'); await put(R[i], 'e2', String(20 + i)); await press('Tab'); await press('Tab'); }
    else for (const ev of ['e1', 'e2']) { if (ev === 'e2') { await a.click(cell(R[0], 'e2')); await a.keyboard.press('Control+a'); } for (let i = 0; i < 30; i++) { await put(R[i], ev, ev === 'e1' ? '7:' + (10 + i) : String(20 + i)); if (i < 29) await press(way); } }
    stop = true; await bg; await settle(a, 300); const m = (await store(a))['P 1'][phase === 'post' ? 'post' : 'results'], bad = o => Object.entries(o).filter(([k, v]) => m[k] !== v).map(([k, v]) => [k, v, m[k]]);
    typedAll += Object.keys(want).length; theirsAll += n; wrong += bad(want).length; gone += bad(theirs).length; eq(bad(want).slice(0, 4), [], `each of ${Object.keys(want).length} scores with its child`); eq(bad(theirs).slice(0, 4), [], `none of the ${n} from the other window lost`);
    eq(await a.evaluate(m => [...document.querySelectorAll('#resultsTable input')].filter(i => i !== document.activeElement && i.value !== (m[i.dataset.student + '|' + i.dataset.event] || '')).length, m), 0, 'and the screen shows what is stored');
    await a.click('#className'); await settle(a, 150);
    if (phase === 'post') ok(await a.$$eval('td[data-growth="e2"]', l => l.length === 30 && l.every(t => t.textContent && t.previousElementSibling.querySelector('[data-event="e2"]'))), 'the Growth column is there, beside its event');
  }));
}
await Promise.all(Array.from({ length: PAR }, async () => { while (jobs.length) await jobs.shift()(); }));
if (typedAll) console.log(`060: ${typedAll} scores typed, ${wrong} wrong; ${theirsAll} stored in the other window meanwhile, ${gone} lost`);

/* ---- 3. 006, which class is it now ---- */
const K6 = ['Tom Ek', 'Ada Ruiz', 'Nia Cole', 'Ben Ott', 'Kai Day', 'Lou Fay', 'Mia Gil'];
const rec = (i, n) => ({ id: 's' + i, name: n, preferred: 'g' + i, say: '' }), hub = (meta = { period: '1', subject: 'Art', term: '26', created: 5 }) => ({ np_rosters: { 'P 1': K6, 'P 2': ['Leo Li'] }, crh_students_v1: { version: 1, rosters: { 'P 1': { meta, students: K6.map((n, i) => rec(i + 1, n)), orphans: [] }, 'P 2': { meta: { period: '2' }, students: [rec(80, 'Leo Li')], orphans: [] } } } });
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const names = (d, c) => (d.np_rosters[c] || []).join(), rows = d => JSON.stringify(Object.entries(d.np_rosters).map(([c, l]) => [c, l, ((d.crh_students_v1.rosters[c] || {}).students || []).map(x => x.id + x.preferred), ['period', 'subject', 'term'].map(k => ((d.crh_students_v1.rosters[c] || {}).meta || {})[k] || '')]));
const count = { chains: 0, gone: 0, offered: 0, none: 0, wrong: 0, other: 0 };
for (let seed = FIRST; seed < FIRST + CHAINS; seed++) await two(`006 chain ${seed}`, hub(seed % 3 ? undefined : seed % 2 ? {} : { period: '1' }), async (a, b, ok, eq) => {
  const r = rng(seed * 7919), pick = l => l[Math.floor(r() * l.length)], A = await hands(a, BASE), B = await hands(b, BASE), log = [], wait = () => settle(b, 60); await A.go(); await B.go();
  let real = 'P 1', n = 0;      // the name of the class that is open in A, or '' once it is deleted
  await A('period', 0, '7'); await A('add', 'New Kid');
  const open = async c => { if (await B('now') !== c) { await B('open', c); await wait(); } }, all = async () => Object.keys((await dump(b)).np_rosters);
  for (let i = 0; i < 2 + Math.floor(r() * 4); i++) {
    const cl = await all(), on = r() < .7 && real ? real : pick(cl), what = pick(['rename', 'rename', 'split', 'split', 'move', 'delete', 'new', 'swap']); if (!cl.length) break; await open(on); const many = (await B('names')).length;
    if (what === 'rename') { const to = cl.includes('P 1') || r() < .8 ? 'R' + ++n : 'P 1'; await B('rename', to); if (on === real) real = to; log.push(`${on} is called ${to}`); }
    else if (what === 'split' || what === 'move') { const to = what === 'split' ? 'Z' + ++n : cl.find(c => c !== on); if (!to || !many) continue; for (let k = 0; k < many; k++) if (r() < .6) await B('tick', k); await B('move', to); log.push(`some of ${on} to ${to}`); }
    else if (what === 'delete') { await B('deleteClass'); await B('ok'); if (on === real) real = ''; log.push('delete ' + on); }
    else { const to = !cl.includes('P 1') ? 'P 1' : 'N' + ++n; if (what === 'swap' && real === 'P 1') { await open('P 1'); await B('rename', 'S' + ++n); real = 'S' + n; await wait(); } const t = what === 'swap' ? 'P 1' : to; if ((await all()).includes(t)) continue; await B('newClass', t); await wait(); await B('text', ['Other ' + n, 'Else ' + n]); await B('save'); await B('tab', 'list'); log.push('new ' + t); }
    await wait();
  }
  await settle(a, 200); const was = await dump(a), say = `[${log.join('; ')}], it is ${real || 'deleted'}`; count.chains++;
  await A('save'); await settle(a, 80); const q = await A('asked');
  const bare = seed % 6 === 3;      // nothing that tells the class from another one but its students
  if (real === 'P 1') { if (bare && q && /still the same/.test(q.title)) { ok(!K6.some(k => was.np_rosters['P 1'].includes(k)), `only asked when nobody is left in it ${say}`); return; } ok(!q || !/is not there|is called|Another class/.test(q.title), `it is still P 1 ${say}: ${q && q.title}`); return; }
  if (bare && real && was.np_rosters['P 1'] && K6.some(k => was.np_rosters['P 1'].includes(k))) return;      // its own students in a class of its name, and no day it was made: nobody can tell
  if (!ok(q && /^("P 1" is |Another class is called "P 1"|Is this still the same "P 1")/.test(q.title), `asked ${say}: ${JSON.stringify(q && q.title)}`)) return;
  eq(rows(await dump(a)), rows(was), `nothing stored before the answer ${say}`); count.gone++; if (was.np_rosters['P 1']) count.other++;
  const m = /^"P 1" is called "(.*)" now$/.exec(q.title); if (m) { count.offered++; if (!ok(m[1] === real, `"${m[1]}" is offered ${say}`)) { count.wrong++; return; } } else { count.none++; ok(q.focus === 'cancel' && !q.buttons.some(x => /^Save in/.test(x)), `no class is offered, Cancel has the focus ${say}`); }
  const how = m && r() < .7 ? 'keep' : r() < .8 ? 'show' : 'cancel'; await A('where', how); await settle(a, 120); const now = await dump(a), is = await A('now');
  if (how === 'cancel') { eq(rows(now), rows(was), `Cancel stores nothing ${say}`); return; }
  ok(names(now, is).includes('New Kid') && (how === 'keep' ? is === real : !was.np_rosters[is]), `the typing is in ${is} ${say}`); const strip = d => { delete d.np_rosters[is]; delete d.crh_students_v1.rosters[is]; return rows(d); }; eq(strip(now), strip(was), `and in no other class ${say}`);
}, { bare: true });
if (count.chains) console.log(`006: ${JSON.stringify(count)}`);
for (const [what, there, says] of [['most of them moved out, then renamed', async B => { for (const i of [0, 1, 2, 3, 4]) await B('tick', i); await B('move', 'Z'); await B('rename', 'P 1 Bio'); }, /Of its 7 students, (2 are in "P 1 Bio" and 5 are in "Z"|5 are in "Z" and 2 are in "P 1 Bio") now/],
  ['one of them moved out, then renamed', async B => { await B('tick', 0); await B('move', 'Z'); await B('rename', 'P 1 Bio'); }, /1 is in "Z"/], ['most of them moved out, then deleted', async B => { for (const i of [0, 1, 2, 3, 4]) await B('tick', i); await B('move', 'Z'); await B('deleteClass'); await B('ok'); }, /Of its 7 students, 5 are in "Z" now/]])
  await two(`006 not sure: ${what}`, hub(), async (a, b, ok, eq) => {
    const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); await there(B); await settle(a, 200); const was = await dump(a); await A('save'); await settle(a, 80);
    const q = await A('asked'); eq([q.title, q.focus, q.buttons], ['"P 1" is not there any more', 'cancel', ['Cancel', 'Save "P 1" again']], 'no class is offered'); ok(says.test(q.text), 'what is known is said: ' + q.text); eq(rows(await dump(a)), rows(was), 'and nothing is stored');
  }, { bare: true });
for (const press of ['save', 'arch', 'rename', 'deleteClass', 'archiveClass']) for (const found of [true, false]) await two(`006 another class has the name now, ${found ? 'the old one renamed' : 'the old one deleted'}, ${press}`, hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); if (found) await B('rename', 'P 1 Bio'); else { await B('deleteClass'); await B('ok'); } await settle(b, 60); await B('newClass', 'P 1'); await settle(b, 60); await B('text', ['Zoe Ash', 'Yan Oak']); await B('save'); await settle(a, 200); const was = await dump(a);
  if (press === 'rename') await A('renamePress', 'Q'); else if (press === 'arch') await A('arch', 0); else await A(press); await settle(a, 80);
  eq(rows(await dump(a)), rows(was), 'nothing is stored without a word');
  if (press === 'rename' || press === 'deleteClass') { ok(/"P 1" was renamed or deleted in another tab, so nothing was done/.test(await A('said')) && !await A('stands'), 'it is said, and nothing is done'); return; }
  const q = await A('asked'); eq([q.title, q.focus, q.buttons], found ? ['"P 1" is called "P 1 Bio" now', 'keep', ['Save in "P 1 Bio"', 'Make a second roster "P 1 (2)"', 'Cancel']] : ['Another class is called "P 1" now', 'cancel', ['Cancel', 'Save it as "P 1 (2)"']], 'asked');
  await A('where', 'show'); await settle(a, 120); if (press === 'archiveClass') { ok(/Archive "P 1 \(2\)"/.test((await A('stands') || {}).title), 'then the question of the button is about this one'); await A('reply', false); } const d = await dump(a); eq(names(d, 'P 1'), 'Zoe Ash,Yan Oak', 'the other class is as it was'); ok(names(d, 'P 1 (2)').includes('New Kid') && names(d, 'P 1 (2)').includes('Tom Ek') === (press !== 'arch'), 'and this one has a name of its own'); eq([await A('now'), await a.inputValue('#rosterName')], ['P 1 (2)', 'P 1 (2)'], 'which is on the screen');
}, { bare: true });

/* ---- 4. 006's own box ---- */
for (const touch of [true, false]) for (const btn of ['#confirmOkBtn', '#confirmCancelBtn', '#confirmCloseBtn']) for (const what of ['deleteRosterBtn', 'archiveRosterBtn']) await two(`006 a double tap on ${btn} of ${what}, ${touch ? 'touch' : 'mouse'}`, hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE); await A.go(); await a.evaluate(() => { window.__hits = []; ['pointerdown', 'click'].forEach(t => document.addEventListener(t, e => { if (e.isTrusted && !e.target.closest('#confirmOverlay')) window.__hits.push(t); })); });
  for (const ms of [0, 100, 200, 300]) {
    if (!(await dump(a)).np_rosters[await A('now')]) break; await a.evaluate(s => document.getElementById(s).click(), what); await settle(a, 450); const r = await a.locator(btn).boundingBox(), at = [r.x + r.width / 2, r.y + r.height / 2];
    await a.evaluate(() => { window.__hits = []; }); const t0 = Date.now(); if (touch) await a.touchscreen.tap(...at); else await a.mouse.click(...at); await settle(a, ms); if (touch) await a.touchscreen.tap(...at); else await a.mouse.click(...at, { clickCount: 2 });
    if (Date.now() - t0 < 380) eq(await a.evaluate(() => window.__hits), [], `${ms} ms: the second half does nothing`); await settle(a, 450);
    await a.evaluate(() => { window.__hits = []; }); if (touch) await a.touchscreen.tap(5, 300); else await a.mouse.click(5, 300); eq((await a.evaluate(() => window.__hits)).length, 2, 'a tap after it counts');
  }
}, { bare: true, touch });

/* ---- 5. 042 ---- */
const C = 'gvb-certificate-maker:', preset = (name, theme) => ({ name, theme, border: 'double-line', logo: '', mode: 'single', studentName: 'Ana Fox', batchNames: '', awardTitle: 'Certificate of Achievement', awardTitleCustom: '', reason: 'r', certDate: '2026-12-01', signature: '' });
const certs = { [C + 'list']: ['Mine', 'Other'], [C + 'current']: 'Mine', [C + 'data:Mine']: preset('Mine', 'elegant'), [C + 'data:Other']: preset('Other', 'elegant') };
const drawn = p => p.evaluate(() => { const c = document.querySelector('.cert'); return [c.className.match(/theme-[a-z-]+/)[0], c.style.getPropertyValue('--t-ink')]; });
for (const known of [true, false]) await two(`042 the preset has a template ${known ? 'made in the other window' : 'that is not there'}`, certs, async (a, b, ok, eq) => {
  if (known) { await b.selectOption('#presetSwitch', 'Other'); await b.fill('#tplName', 'Red'); await b.evaluate(() => { document.querySelector('#tplInk').value = '#aa1122'; }); await b.click('#tplSave'); }
  else await b.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [C + 'data:Other', preset('Other', 'my-red')]);
  const was = await a.evaluate(k => localStorage.getItem(k), C + 'data:Other'); ok(/my-red/.test(was), 'it is stored'); await a.selectOption('#presetSwitch', 'Other'); await settle(a, 300);
  eq(await a.evaluate(k => localStorage.getItem(k), C + 'data:Other'), was, 'opening it changes nothing'); eq(await drawn(a), known ? ['theme-my-red', '#aa1122'] : ['theme-elegant', '#8a6d1d'], 'drawn'); eq(/is not here any more/.test(await a.textContent('#tplStatus')) && /is not here any more/.test(await a.evaluate(() => (document.querySelector('#leaveTold') || {}).textContent || '')), !known, 'and said when it is not there');
  await a.fill('#reason', 'better'); await settle(a, 400); const d = (await dump(a))[C + 'data:Other']; eq([d.reason, d.theme], ['better', 'my-red'], 'typing in it keeps the template'); if (!known) { await a.click('#themeSwatches .swatch >> nth=1'); await settle(a, 300); eq((await dump(a))[C + 'data:Other'].theme, 'varsity', 'another one can be picked'); await a.selectOption('#presetSwitch', 'Mine'); await settle(a, 200); eq(await a.textContent('#tplStatus'), '', 'the words go with the preset'); }
}, { id: '042' });

await browser.close(); server.close();
console.log(`two-windows: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
