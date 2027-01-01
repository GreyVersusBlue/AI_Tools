// smoke-two-windows.mjs: 006, 042 and 060 open in two windows at once, one of them in the middle of something (AI-510, fix pass 1).
//   1. 060: window B stores while A types. The box in A keeps its letters, its cursor and what is selected; what is half typed, or typed and not
//      saved, stays; what B stored is there; a table or a form that A is in is drawn again only when A has left it.
//   2. 060: thirty children, one score after the other over old ones, by Tab, Enter and the arrow key, at a normal and at a fast speed, while B stores
//      every 0.2 to 0.5 s; and the post-test, where a Growth column appears on the way: every score with its child, none of B's lost.
//   3. 006: the open class renamed, split, moved out of, deleted, its name given to another one, in chains, also of classes that one import made in the
//      same millisecond: nothing is saved, archived, renamed or deleted in another class than the one on the screen, and an ordinary day has no question.
//   4. 006's own box for Delete and Archive: the second half of a double tap does nothing on the page.
//   5. 042: a preset is not changed by opening it, whatever template it names.
//
//   node Tools/class-roster-hub/test/smoke-two-windows.mjs   (npm run test:two-windows; port 11872)
//   ONLY=<part of a label>  RUNS=10 PAR=3 (part 2; PAR = at the same time)  CHAINS=60 MOVES=40 FIRST=1 (part 3)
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

/* a backup is restored, by a page that is not 060: `c` */
const third = async (a, f) => { const c = await a.context().newPage(); await c.goto(BASE + '/robots.txt'); const x = await f(c); await c.close(); return x; }, KEY = 'fsat_tracker_v1', raw = p => p.evaluate(k => localStorage.getItem(k), KEY), restore = (a, text) => third(a, c => c.evaluate(([k, t]) => localStorage.setItem(k, t), [KEY, text]));
for (const [what, go, has] of [['a score', async a => { await a.fill(ANA, '12'); }, d => d['P 1'].results['Ana Fox|e2']], ['the class deleted', async a => { await remove(a); }, d => Object.keys(d).join()]]) for (const seen of [true, false]) for (const ms of [100, 3000])
  await two(`060 a backup restored ${ms} ms after ${what}${seen ? '' : ', from before the second window'}`, fit(), async (a, b, ok, eq) => {
    if (seen) { await b.fill(BOB, '44'); await settle(b, 100); } const old = await raw(a); eq(!!JSON.parse(old).seen, seen, 'the backup names the windows'); const want = has(JSON.parse(old).classes);
    await go(a); await settle(a, ms); ok(has(await store(a)) !== want, 'it is stored'); await restore(a, old); await settle(a, 400); eq(has(await store(a)), want, 'the backup stands'); await b.selectOption('#classSelect', 'P 2'); await b.fill(cell('Bob Li', 'f3'), '9'); await settle(b, 400);
    const d = await store(a); eq([has(d), d['P 2'].results['Bob Li|f3']], [want, '9'], 'also after the next score');
  });
await two('060 a score that another window overwrote is stored again, with nobody typing', fit(), async (a, b, ok, eq) => {
  await b.fill(BOB, '44'); await settle(b, 100); const old = JSON.parse(await raw(a)), id = Object.keys(old.seen)[0]; await a.fill(ANA, '12'); await a.fill(cell('Ana Fox', 'e3'), '6'); await settle(a, 80); old.seen[id] = [old.seen[id][0] + 1, Date.now()]; old.classes['P 1'].results['Bob Li|e2'] = '45';
  await restore(a, JSON.stringify(old)); await settle(a, 300); const r = (await store(b))['P 1'].results; eq([r['Ana Fox|e2'], r['Ana Fox|e3'], r['Bob Li|e2']], ['12', '6', '45'], 'all are in the store'); eq(await b.inputValue(ANA), '12', 'and in the other window');
});
const deaf = (p, on) => p.evaluate(on => { if (!window.__deaf) { window.__deaf = { on }; window.addEventListener('storage', e => { if (window.__deaf.on) e.stopImmediatePropagation(); }, true); } window.__deaf.on = on; }, on), early = p => p.addInitScript(() => { window.__deaf = { on: false }; window.addEventListener('storage', e => { if (window.__deaf.on) e.stopImmediatePropagation(); }, true); });
await two('060 a score that another window overwrote, noticed by a press that comes to nothing', fit(), async (a, b, ok, eq, go) => {
  await early(a); await go(a); await go(b); await b.fill(BOB, '44'); await settle(b, 100); const old = JSON.parse(await raw(a)), id = Object.keys(old.seen)[0]; await a.fill(ANA, '12'); await settle(a, 80); await deaf(a, true); await deaf(b, true); old.seen[id] = [old.seen[id][0] + 1, Date.now()]; old.classes['P 1'].events.pop();
  await restore(a, JSON.stringify(old)); await settle(a, 100); await a.fill(cell('Ana Fox', 'e3'), '6'); await settle(a, 100); const c = (await store(a))['P 1']; eq([c.results['Ana Fox|e2'], c.results['Ana Fox|e3'], c.events.length], ['12', undefined, 2], 'the score is stored again, the press is not');
}, { bare: true });
await two('060 a backup restored, and a score typed on top of it before the first window hears of either', fit(), async (a, b, ok, eq, go) => {
  await early(a); await go(a); await go(b); await b.fill(BOB, '44'); await settle(b, 100); const old = await raw(a); await a.fill(ANA, '12'); await a.click('#className'); await settle(a, 100); await deaf(a, true); await restore(a, old); await settle(b, 200); await b.fill(BOB, '45'); await settle(b, 100); await deaf(a, false); await b.fill(BOB, '46'); await settle(a, 300);
  const r = (await store(a))['P 1'].results; eq([r['Ana Fox|e2'], r['Bob Li|e2'], await a.inputValue(ANA)], ['11', '46', '11'], 'the backup stands');
}, { bare: true });
for (const [what, there, want, said] of [['with another score', '44', '44', true], ['as it was', '11', '30', false], ['with the same score', '30', '30', false]]) await two(`060 the class deleted there while a score is typed, then restored ${what}`, fit(), async (a, b, ok, eq) => {
  const old = JSON.parse(await raw(a)); await a.click(ANA); await a.keyboard.press('Control+a'); await remove(b); await settle(a, 200); await a.keyboard.type('30'); await a.keyboard.press('Tab'); await a.keyboard.type('6'); await settle(a, 80); old.classes['P 1'].results['Ana Fox|e2'] = there; await restore(a, JSON.stringify(old)); await settle(a, 400);
  const r = (await store(a))['P 1'].results; eq([r['Ana Fox|e2'], r['Ana Fox|e3'], await a.inputValue(ANA)], [want, '6', want], 'the store and the screen'); eq(/is there again. What is stored there stays: Ana Fox, Push-ups: 44 there, 30 typed here/.test(await note(a)), said, 'said when it was not kept: ' + await note(a)); eq(await a.inputValue('#classSelect'), 'P 1', 'the class is open');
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
const count = { chains: 0, gone: 0, another: 0, crowd: 0, same: 0, imported: 0 }, idsOf = c => (c ? (c.students || []).concat(c.archived || []).map(x => x.id) : []), stripped = (d, ...cs) => { d = JSON.parse(JSON.stringify(d)); cs.forEach(c => { delete d.np_rosters[c]; delete d.crh_students_v1.rosters[c]; }); return rows(d); };
for (let seed = FIRST; seed < FIRST + CHAINS; seed++) await two(`006 chain ${seed}`, seed % 2 ? {} : hub(seed % 3 ? undefined : seed % 4 ? {} : { period: '1' }), async (a, b, ok, eq) => {
  const r = rng(seed * 7919), pick = l => l[Math.floor(r() * l.length)], A = await hands(a, BASE), B = await hands(b, BASE), log = [], wait = () => settle(b, 60), all = async () => Object.keys((await dump(b)).np_rosters); await B.go(); let mine = 'P 1', n = 0;
  if (seed % 2) { await B.files([{ name: 'school.csv', rows: [['Name', 'Period'], ...Array.from({ length: 16 }, (_, i) => ['Kid ' + String.fromCharCode(65 + i) + ' Ash', 'P ' + (1 + i % 4)])] }], { split: true }); await wait(); mine = pick(['P 1', 'P 2', 'P 3']); count.imported++; }      // `created` of all four in one millisecond
  await A.go(); await A('open', mine); const start = (await dump(a)).crh_students_v1.rosters[mine], ids = idsOf(start), born = start.meta.created, beside = Object.entries((await dump(a)).crh_students_v1.rosters).flatMap(([k, x]) => (k === mine ? [] : idsOf(x))); await A('period', 0, '7'); await A('add', 'New Kid');
  const open = async c => { if (await B('now') !== c) { await B('open', c); await wait(); } }, turn = async (c, to) => { await open(c); await B('rename', to); await wait(); log.push(`${c} is called ${to}`); };
  for (let i = 0; i < (seed % 4 === 1 ? 1 : 2 + Math.floor(r() * 4)); i++) {
    const cl = await all(), on = r() < .6 && cl.includes(mine) ? mine : pick(cl), what = seed % 4 === 1 ? 'half' : pick(['rename', 'swap', 'swap', 'half', 'split', 'split', 'move', 'move', 'delete', 'new']); if (!cl.length) break; await open(on); const many = (await B('names')).length;
    if (what === 'rename') await turn(on, !cl.includes(mine) && r() < .6 ? mine : 'R' + ++n);
    else if (what === 'swap') { const other = pick(cl.filter(c => c !== mine)); if (!other) continue; if (cl.includes(mine)) await turn(mine, 'S' + ++n); await turn(other, mine); }
    else if (what === 'half') { const other = pick(cl.filter(c => c !== mine)); if (!other || !cl.includes(mine)) continue; await open(mine); const h = Math.ceil((await B('names')).length / 2); for (let k = 0; k < h; k++) await B('tick', k); await B('move', other); await wait(); if (await B('asked')) { await B('where', 'cancel'); await wait(); } log.push(`half of ${mine} to ${other}`); await turn(mine, 'S' + ++n); await turn(other, mine); }
    else if (what === 'split' || what === 'move') { const to = what === 'split' ? 'Z' + ++n : pick(cl.filter(c => c !== on)), far = pick([.3, .6, .9]); if (!to || !many) continue; for (let k = 0; k < many; k++) if (r() < far) await B('tick', k); await B('move', to); await wait(); if (await B('asked')) { await B('where', 'cancel'); await wait(); } log.push(`some of ${on} to ${to}`); }
    else if (what === 'delete') { await B('deleteClass'); await B('ok'); log.push('delete ' + on); }
    else { const to = cl.includes(mine) ? 'N' + ++n : mine; await B('newClass', to); await wait(); await B('text', ['Other ' + n, 'Else ' + n]); await B('save'); await B('tab', 'list'); log.push('new ' + to); }
    await wait();
  }
  await settle(a, 200); const was = await dump(a), c = was.crh_students_v1.rosters[mine], isThere = !!was.np_rosters[mine], here = ids.filter(i => idsOf(c).includes(i)).length, gone = Object.entries(was.crh_students_v1.rosters).some(([k, x]) => k !== mine && idsOf(x).some(i => ids.includes(i))), cr = c && c.meta && c.meta.created;
  const known = [...ids, ...(start.students || []).map(x => x.name)], onIt = isThere ? was.np_rosters[mine] : [], strange = onIt.filter(n => { const x = (c.students || []).find(y => y.name === n); return !known.includes(n) && !(x && known.includes(x.id)); }).length;      // on the list there, and not on this page
  const want = !isThere ? 'gone' : born && cr && born !== cr || (!idsOf(c).length && !gone ? born && !cr : !gone && born && !idsOf(c).some(i => beside.includes(i)) ? false : here * 2 < ids.length || born && !cr && here < ids.length) ? 'another' : strange * 2 > onIt.length ? 'crowd' : 'same', press = pick(['save', 'save', 'save', 'arch', 'rename', 'deleteClass', 'archiveClass', 'duplicate']);
  const say = `${press} of ${mine} [${log.join('; ')}], ${want}, ${here} of ${ids.length}`; count.chains++; count[want]++;
  await A(press === 'rename' ? 'renamePress' : press, ...(press === 'arch' ? [0] : press === 'rename' ? ['Q'] : [])); await settle(a, 100); const q = await A('asked'), title = (q || {}).title || '', about = /^(Another class is called|Is this still the same) "|" (is not there any more|was archived)$/.test(title);
  ok(!q || !q.buttons.some(x => /^Save in/.test(x)), `no button for another class ${say}`);
  if (want === 'same' || want === 'crowd' && /^(rename|deleteClass|duplicate)$/.test(press)) {
    if (!ok(!about, `no question which class it is ${say}: ${title}`)) return; ok(here * 2 >= ids.length || !gone, `it has its students ${say}`);
    if (press === 'deleteClass') { const t = await a.textContent('#confirmBody'); eq([!!strange, /not on this page|none of them on this page/.test(t), strange && t.includes(` ${onIt.length} students`) || !strange || onIt.length === 1], [!!strange, !!strange, true], `it says who goes ${say}: ${t}`); eq((await A('stands')).title, `Delete "${mine}"?`, `it names what goes ${say}`); await A('ok'); await settle(a, 80); eq([rows(await dump(a)), (await dump(a)).np_rosters[mine]], [stripped(was, mine), undefined], `only that one goes ${say}`); }
    else if (press === 'save' && !q) eq(stripped(await dump(a), mine), stripped(was, mine), `saved in no other class ${say}`);
    return;
  }
  if (want === 'gone' && press === 'duplicate') { ok(!about, `a copy of what is on the screen ${say}`); return; }
  eq(rows(await dump(a)), rows(was), `nothing stored before the answer ${say}`);
  if (want === 'gone' && (press === 'rename' || press === 'deleteClass')) { ok(!q && /was renamed or deleted in another tab, so nothing was done/.test(await A('said')), `it is said ${say}`); return; }
  if (!ok(about && q.focus === 'cancel' && q.buttons[0] === 'Cancel' && q.buttons.length === 2, `asked, Cancel first ${say}: ${JSON.stringify(q)}`)) return;
  if (press === 'rename' || press === 'deleteClass') { eq(q.buttons[1], `Open "${mine}"`, `it is only shown ${say}`); await A('where', 'remove'); await settle(a, 100); eq([rows(await dump(a)), await A('names')], [rows(was), was.np_rosters[mine]], `and nothing is done ${say}`); return; }
  if (r() < .2) { await A('where', 'cancel'); await settle(a, 100); eq(rows(await dump(a)), rows(was), `Cancel stores nothing ${say}`); return; }
  await A('where', 'show'); await settle(a, 150); const now = await dump(a), made = Object.keys(now.np_rosters).filter(x => !was.np_rosters[x]), free = want === 'gone' ? mine : mine + ' (2)';
  ok(made.includes(free) && made.length === (press === 'duplicate' ? 2 : 1), `it has a name of its own ${say}: ${made}`); ok(names(now, free).includes('New Kid'), `with the typing ${say}`); eq(stripped(now, ...made), rows(was), `and no other class is changed ${say}`);
}, { bare: true });
if (count.chains) console.log(`006: ${JSON.stringify(count)}`);
for (const [what, there, says] of [['all of them there', async B => { await B('rename', 'P 1 Bio'); }, /All of its students are in "P 1 Bio" now\./], ['most of them moved out, then renamed', async B => { for (const i of [0, 1, 2, 3, 4]) await B('tick', i); await B('move', 'Z'); await B('rename', 'P 1 Bio'); }, /Most of its students are in "Z" now; 2 are in "P 1 Bio"\./],
  ['one of them moved out, then renamed', async B => { await B('tick', 0); await B('move', 'Z'); await B('rename', 'P 1 Bio'); }, /Most of its students are in "P 1 Bio" now; 1 is in "Z"\./], ['some moved to a class that was there, then deleted', async B => { for (const i of [0, 1, 2]) await B('tick', i); await B('move', 'P 2'); await B('deleteClass'); await B('ok'); }, /Of its 7 students, 3 are in "P 2" now\./]])
  await two(`006 the class is not there: ${what}`, hub(), async (a, b, ok, eq) => {
    const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); await there(B); await settle(a, 200); const was = await dump(a); await A('save'); await settle(a, 80);
    const q = await A('asked'); eq([q.title, q.focus, q.buttons], ['"P 1" is not there any more', 'cancel', ['Cancel', 'Save "P 1" again']], 'no class is offered'); ok(says.test(q.text), 'where they are is said: ' + q.text); eq(rows(await dump(a)), rows(was), 'and nothing is stored');
  }, { bare: true });
const twins = () => { const h = hub(); h.crh_students_v1.rosters['P 2'].meta.created = 5; return h; };      // both made by one import
for (const press of ['save', 'arch', 'rename', 'deleteClass', 'archiveClass', 'duplicate', 'move', 'export']) for (const how of ['the old one renamed', 'the old one deleted', 'made by one import, the names swapped']) await two(`006 another class has the name now, ${how}, ${press}`, how.startsWith('made') ? twins() : hub(), async (a, b, ok, eq) => {
  const swap = how.startsWith('made'), theirs = swap ? 'Leo Li' : 'Zoe Ash,Yan Oak', A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); if (press === 'move') await A('tick', 0); if (how.endsWith('deleted')) { await B('deleteClass'); await B('ok'); } else await B('rename', 'P 1 Bio'); await settle(b, 60);
  if (swap) { await B('open', 'P 2'); await settle(b, 60); await B('rename', 'P 1'); } else { await B('newClass', 'P 1'); await settle(b, 60); await B('text', ['Zoe Ash', 'Yan Oak']); await B('save'); } await settle(a, 200); const was = await dump(a), to = swap ? 'P 1 Bio' : 'P 2';
  if (press === 'rename') await A('renamePress', 'Q'); else if (press === 'arch') await A('arch', 0); else if (press === 'move') await A('movePress', to); else if (press === 'export') await a.evaluate(() => document.querySelector('#exportCsvBtn').click()); else await A(press); await settle(a, 80);
  eq(rows(await dump(a)), rows(was), 'nothing is stored without a word');
  const q = await A('asked'), shows = press === 'rename' || press === 'deleteClass'; if (!ok(q, 'asked')) return; eq([q.title, q.focus, q.buttons], [swap ? 'Is this still the same "P 1"?' : 'Another class is called "P 1" now', 'cancel', ['Cancel', shows ? 'Open "P 1"' : 'Save it as "P 1 (2)"']], 'asked'); ok(q.text.includes(swap ? 'In "P 1" now: Leo Li.' : 'In "P 1" now: Zoe Ash and Yan Oak.'), 'with who is in it: ' + q.text);
  if (shows) {
    ok(/Nothing was done.*typed here and not saved goes/.test(q.text), 'it says what goes'); await A('where', 'cancel'); await settle(a, 80); ok((await A('names')).includes('New Kid') && /^Nothing was done/.test(await A('said')), 'Cancel leaves the screen'); await A(press === 'rename' ? 'renamePress' : press, ...(press === 'rename' ? ['Q'] : [])); await settle(a, 80); await A('where', 'remove'); await settle(a, 80);
    eq([(await A('names')).join(), await a.inputValue('#rosterName'), rows(await dump(a))], [theirs, 'P 1', rows(was)], 'it is on the screen, and nothing is done'); if (press === 'deleteClass') { await A(press); await settle(a, 80); eq((await A('stands')).title, 'Delete "P 1"?', 'now the question is about that one'); await A('ok'); await settle(a, 80); eq((await dump(a)).np_rosters['P 1'], undefined, 'and it goes'); } return;
  }
  await A('where', 'show'); await settle(a, 120); if (press === 'archiveClass') { ok(/Archive "P 1 \(2\)"/.test((await A('stands') || {}).title), 'then the question of the button is about this one'); await A('reply', false); } const d = await dump(a); eq(names(d, 'P 1'), theirs, 'the other class is as it was'); ok(names(d, 'P 1 (2)').includes('New Kid') && names(d, 'P 1 (2)').includes('Tom Ek') === !['arch', 'move'].includes(press), 'and this one has a name of its own');
  if (press !== 'duplicate') eq([await A('now'), await a.inputValue('#rosterName')], ['P 1 (2)', 'P 1 (2)'], 'which is on the screen');
}, { bare: true });
/* an ordinary day: it is the same class, and nobody asks */
const change = (p, f, x) => p.evaluate(([f, x]) => { const n = JSON.parse(localStorage.np_rosters), c = JSON.parse(localStorage.crh_students_v1); new Function('n', 'c', 'x', f)(n, c, x); localStorage.np_rosters = JSON.stringify(n); localStorage.crh_students_v1 = JSON.stringify(c); }, [f, x]);
const file = async (B, b, l) => { await B.files([{ name: 'P 1.csv', rows: [['Name'], ...l.map(x => [x])] }], { replace: true }); await settle(b, 100); await B('save'); await settle(b, 80); if (await B('asked')) await B('where', 'keep'); await settle(b, 100); const is = names(await dump(b), 'P 1'); if (is !== l.join()) throw new Error('not imported: ' + is); };
const ask6 = async (A, a) => { await A('save'); await settle(a, 80); return (await A('asked') || {}).title || ''; }, WHICH = /Another class|still the same|not there any more/;
for (const [what, there, meta, plain] of [['three of seven moved out', async B => { for (const i of [0, 1, 2]) await B('tick', i); await B('move', 'P 2'); }], ['five archived', async (B, b) => { for (let i = 0; i < 5; i++) { await B('arch', 0); await settle(b, 60); } }], ['the Name Picker put in other names', (B, b) => change(b, "n['P 1'] = ['Zoe Kim', 'Max Lind']")],
  ['a new year', (B, b) => change(b, "for (const k in n) { n[k] = []; c.rosters[k].students = []; c.rosters[k].orphans = []; }")], ['a new year, a class without a day', (B, b) => change(b, "for (const k in n) { n[k] = []; c.rosters[k].students = []; c.rosters[k].orphans = []; }"), {}], ['a backup without the details of the class', (B, b) => change(b, "c.rosters['P 1'].meta = {}")], ['no records at all', (B, b) => change(b, 'c.rosters = {}')],
  ['a file in its place, five are the same', (B, b) => file(B, b, [...K6.slice(0, 5), 'Eve Oz'])]])
  await two(`006 an ordinary day: ${what}`, plain ? JSON.parse(JSON.stringify(hub()).replace(/"g\d"/g, '""')) : hub(meta), async (a, b, ok) => { const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); await there(B, b); await settle(a, 200); const t = await ask6(A, a); ok(!WHICH.test(t), 'no question which class it is: ' + t); }, { bare: true });
for (const [what, there, plain, text] of [['a file with other children in its place', (B, b) => file(B, b, ['Eve Oz', 'Ian Poe']), false, /and none of its 2 students is on this page\. In "P 1" now: Eve Oz and Ian Poe\./], ['the same, and nobody had any details', (B, b) => file(B, b, ['Eve Oz', 'Ian Poe']), true, /and has none of the 7 students|and none of its 2 students is on this page/],
  ['eight more', (B, b) => file(B, b, [...K6, ...'Abcdefgh'].map((x, i) => i < 7 ? x : 'Eve ' + x.toUpperCase() + 'oz')), false, /and 8 of its 15 students are not on this page\. In "P 1" now/]])
  await two(`006 more than half of the list there is not on this page: ${what}`, plain ? JSON.parse(JSON.stringify(hub()).replace(/"g\d"/g, '""')) : hub(), async (a, b, ok, eq) => {
    const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); await there(B, b); await settle(a, 200); const was = await dump(a); eq(await ask6(A, a), 'Is this still the same "P 1"?', 'asked'); const q = await A('asked'); ok(text.test(q.text), q.text); eq([q.focus, q.buttons, rows(await dump(a))], ['cancel', ['Cancel', 'Save it as "P 1 (2)"'], rows(was)], 'as for another class');
    await A('where', 'cancel'); await settle(a, 80); await a.evaluate(() => document.querySelector('#exportCsvBtn').click()); await settle(a, 80); eq(await A('asked'), null, 'what is only exported is not saved into it'); await A('save'); await settle(a, 80); await A('where', 'show'); await settle(a, 150); const now = await dump(a); eq([names(now, 'P 1'), names(now, 'P 1 (2)')], [names(was, 'P 1'), [...K6, 'New Kid'].join()], 'both as they were');
  }, { bare: true });
for (const press of ['save', 'arch', 'archiveClass', 'move']) await two(`006 half of the class moved to another one there, which has the name now, ${press}`, { ...twins(), np_rosters: { 'P 1': K6, 'P 2': ['Leo Li', ...'Abcdefgh'].map((x, i) => i ? 'Eve ' + x.toUpperCase() + 'oz' : x), 'P 9': [] } }, async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await B.go(); await B('open', 'P 2'); await settle(b, 60); await B('open', 'P 1'); await settle(b, 60); await A.go(); await A('open', 'P 1'); await A('add', 'New Kid'); await A('tick', 0); for (const i of [0, 1, 2, 3]) await B('tick', i); await B('move', 'P 2'); await settle(b, 60); await B('rename', 'Old'); await B('open', 'P 2'); await settle(b, 60); await B('rename', 'P 1'); await settle(a, 200); const was = await dump(a);
  if (press === 'arch') await A('arch', 0); else if (press === 'move') await A('movePress', 'P 9'); else await A(press); await settle(a, 80); const q = await A('asked') || {}; eq([q.title, rows(await dump(a))], ['Is this still the same "P 1"?', rows(was)], 'asked, and nothing stored'); ok(/and 9 of its 13 students are not on this page\. Of the 7 that were in it here, 3 are in "Old" now\./.test(q.text), q.text);
}, { bare: true });
await two('006 seven more there, eight before: not asked', hub(), async (a, b, ok, eq) => { const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); await file(B, b, [...K6, ...'Abcdefg'].map((x, i) => i < 7 ? x : 'Eve ' + x.toUpperCase() + 'oz')); await settle(a, 200); eq(await ask6(A, a), '', 'half is not more than half'); eq((await dump(a)).np_rosters['P 1'].length, 15, 'and all are there'); }, { bare: true });

/* a delete says who goes */
for (const [what, here, there, text] of [['nobody else', async A => { await A('add', 'New Kid'); }, async () => {}, /^This erases/], ['one added there', async A => { await A('add', 'New Kid'); }, async B => { await B('add', 'Eve Oz'); await B('save'); }, /^This deletes 8 students, 1 of them not on this page: added in another window\. This erases/],
  ['two added there, and one taken off here', async A => { await A('del', 0); }, async B => { await B('add', 'Eve Oz'); await B('add', 'Ian Poe'); await B('save'); }, /^This deletes 9 students, 3 of them not on this page: 2 added in another window, 1 taken off here and not saved\. This erases/], ['one taken off here', async A => { await A('del', 0); }, async () => {}, /^This erases/],
  ['eight added there', async A => { await A('text', [...K6, 'New Kid']); }, (B, b) => file(B, b, [...K6, ...'Abcdefgh'].map((x, i) => i < 7 ? x : 'Eve ' + x.toUpperCase() + 'oz')), /^This deletes 15 students, 8 of them not on this page: they were added in another window\. This erases/]])
  await two(`006 Delete says who goes: ${what}`, hub(), async (a, b, ok, eq) => {
    const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await here(A); await there(B, b); await settle(a, 200); const was = await dump(a); await a.focus('#deleteRosterBtn'); await a.keyboard.press('Enter'); await settle(a, 80); const t = await a.textContent('#confirmBody'); ok(text.test(t), t);
    eq(await a.evaluate(() => document.activeElement.id), 'confirmCancelBtn', 'Cancel has the focus'); await a.keyboard.press('Enter'); await settle(a, 80); eq([rows(await dump(a)), await A('stands'), await a.evaluate(() => document.activeElement.id)], [rows(was), null, 'deleteRosterBtn'], 'Enter deletes nothing, and the button has the focus again');
    await a.keyboard.press('Enter'); await settle(a, 80); await B('open', 'P 1'); await settle(b, 60); await B('add', 'Zed Late'); await B('save'); await settle(a, 200); await settle(a, 400); await A('ok'); await settle(a, 80); ok(/Zed Late/.test(names(await dump(a), 'P 1')) && new RegExp('This deletes ' + (was.np_rosters['P 1'].length + 1) + ' students').test(await a.textContent('#confirmBody')) && /another tab/.test((await A('stands')).why), 'changed meanwhile: asked again, with the number now: ' + await a.textContent('#confirmBody')); await settle(a, 400); await A('ok'); await settle(a, 80); eq((await dump(a)).np_rosters['P 1'], undefined, 'then it goes');
  }, { bare: true });

/* Move to a class that has the student already: P 1 was renamed there and saved again here, so both have the same ones */
const two6 = (d1, d2, n2) => { const h = hub(), c = h.crh_students_v1.rosters; h.np_rosters['P 1 Bio'] = K6.map((n, i) => i || !n2 ? n : n2); c['P 1'].students.forEach((x, i) => { [x.preferred, x.say] = i ? ['', ''] : d1; }); c['P 1 Bio'] = { meta: { created: 5 }, students: K6.map((n, i) => ({ id: 's' + (i + 1), name: i || !n2 ? n : n2, preferred: i ? '' : d2[0], say: i ? '' : d2[1] })), orphans: [] }; h.crh_flags_v1 = { version: 1, flags: { s1: { noCall: true } } }; return h; };
const one = (d, c) => { const x = d.crh_students_v1.rosters[c].students.find(y => y.id === 's1'); return x ? [x.name, x.preferred, x.say] : null; };
for (const [how, again] of [['at once', false], ['after "Save again"', true]]) await two(`006 typed here, renamed there, moved there ${how}`, hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('detail', 0, 'pf', 'TYPED'); await A('detail', 1, 'sy', 'AY-da'); await B('rename', 'P 1 Bio'); await settle(a, 200); if (again) { await A('save'); await settle(a, 80); await A('where', 'show'); await settle(a, 100); }
  await A('tick', 0); await A('tick', 1); await A('movePress', 'P 1 Bio'); await settle(a, 80); if (!again) { await A('where', 'show'); await settle(a, 80); } const q = await A('asked'); eq([q && q.title, q && q.pairs, q && q.focus], ['On “P 1 Bio” already, with something else', ['Tom Ek: goes by “g1” there, goes by “TYPED” here'], 'keep'], 'asked where the two are not the same, and nowhere else');
  const was = await dump(a); await A('where', 'cancel'); await settle(a, 80); eq([rows(await dump(a)), await A('said')], [rows(was), 'Nothing was moved.'], 'Not now moves nothing'); await A('movePress', 'P 1 Bio'); await settle(a, 80); await A('answer', [true]); await settle(a, 80); const d = await dump(a), l = d.crh_students_v1.rosters['P 1 Bio'].students;
  eq([one(d, 'P 1 Bio'), l[1].say, l[1].preferred, one(d, 'P 1'), names(d, 'P 1 Bio'), names(d, 'P 1')], [['Tom Ek', 'TYPED', ''], 'AY-da', 'g2', null, K6.join(), K6.slice(2).join()], 'nothing is lost, and each is on one list'); ok(/^Moved 2 students to "P 1 Bio"\. All of them were on it already/.test(await A('said')), await A('said'));
}, { bare: true });
for (const [what, h, pairs, yes, want] of [['only here', two6(['Tommy', 'TOM'], ['', '']), null, null, ['Tom Ek', 'Tommy', 'TOM']], ['only there', two6(['', ''], ['Tommy', 'TOM']), null, null, ['Tom Ek', 'Tommy', 'TOM']], ['one here and one there', two6(['Tommy', ''], ['', 'TOM']), null, null, ['Tom Ek', 'Tommy', 'TOM']], ['the same on both', two6(['Tommy', 'TOM'], ['Tommy', 'TOM']), null, null, ['Tom Ek', 'Tommy', 'TOM']],
  ['not the same, nothing ticked', two6(['H', 'hh'], ['T', 'tt']), 2, [false, false], ['Tom Ek', 'T', 'tt']], ['not the same, one ticked', two6(['H', 'hh'], ['T', 'tt']), 2, [false, true], ['Tom Ek', 'T', 'hh']], ['another name there', two6(['H', ''], ['', ''], 'Tomas Ek'), 1, [false], ['Tomas Ek', 'H', '']], ['another name there, ticked', two6(['H', ''], ['', ''], 'Tomas Ek'), 1, [true], ['Tom Ek', 'H', '']]])
  await two(`006 moved to a class that has the student, details ${what}`, h, async (a, b, ok, eq) => {
    const A = await hands(a, BASE); await A.go(); await A('open', 'P 1'); await A('tick', 0); await A('movePress', 'P 1 Bio'); await settle(a, 80); const q = await A('asked'); eq(q && q.pairs.length, pairs, 'asked where it has to be: ' + JSON.stringify(q)); if (q) { await A('answer', yes); await settle(a, 80); }
    const d = await dump(a); eq([one(d, 'P 1 Bio'), one(d, 'P 1'), d.np_rosters['P 1 Bio'].length, d.crh_flags_v1.flags.s1 && d.crh_flags_v1.flags.s1.noCall], [want, null, 7, true], 'one student, on one list'); ok(d.np_rosters['P 1 Bio'].includes(want[0]), 'the name is on the list');
  }, { bare: true });
for (const [what, there, after] of [['has something else now', async B => { await B('open', 'P 1 Bio'); await B('detail', 0, 'pf', 'LATE'); await B('save'); }, 'again'], ['is gone', async B => { await B('open', 'P 1 Bio'); await B('deleteClass'); await B('ok'); }, 'said'], ['is the same, and the student was taken off here', async B => { await B('open', 'P 1'); await B('del', 0); await B('save'); }, 'said']]) await two(`006 while Move asks, the class ${what}`, two6(['H', ''], ['T', '']), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await A('open', 'P 1'); await B.go(); await A('tick', 0); await A('movePress', 'P 1 Bio'); await settle(a, 80); ok(await A('asked'), 'asked'); await there(B); await settle(a, 200); const was = await dump(a); await A('answer', [true]); await settle(a, 80); eq(rows(await dump(a)), rows(was), 'nothing is moved yet');
  if (after === 'said') { ok(!await A('asked') && /^Nothing was moved/.test(await A('said')), 'and it is said: ' + await A('said')); return; }
  const q = await A('asked'); ok(/goes by “LATE” there, goes by “H” here/.test(q.pairs[0]) && /meanwhile/.test(q.text) && !q.ticked, 'asked again, with why'); await A('answer', [true]); await settle(a, 80); eq(one(await dump(a), 'P 1 Bio'), ['Tom Ek', 'H', ''], 'then it is done');
}, { bare: true });
/* chains: the same students in several classes, their details changed in both windows, moved to and fro, also while the box stands */
const MOVES = +(process.env.MOVES || 10), tally = { chains: 0, moves: 0, onBoth: 0, asked: 0, again: 0, notNow: 0, lost: 0 };
for (let seed = FIRST; seed < FIRST + MOVES; seed++) await two(`006 moves ${seed}`, hub(), async (a, b, ok, eq) => {
  const r = rng(seed * 104729), pick = l => l[Math.floor(r() * l.length)], A = await hands(a, BASE), B = await hands(b, BASE), log = []; let n = 0; await A.go(); await B.go(); tally.chains++;
  const recs = (d, c) => (d.crh_students_v1.rosters[c] || {}).students || [], detail = async (H, p, c) => { if (await H('now') !== c) { await H('open', c); await settle(p, 60); } const l = await H('names'); if (!l.length) return; const i = Math.floor(r() * l.length), w = pick(['pf', 'sy']), v = 'v' + ++n; await H('detail', i, w, v); log.push(`${H === A ? 'A' : 'B'} ${c} ${l[i]} ${w} ${v}`); };
  const saved = async (H, p) => { await H('save'); await settle(p, 80); for (let k = 0; k < 4 && await H('asked'); k++) { const q = await H('asked'); await H(q.buttons.length === 2 && q.focus === 'cancel' ? 'where' : 'answer', q.focus === 'cancel' ? 'show' : q.pairs.map(() => true)); await settle(p, 80); } };
  for (let i = 0; i < 1 + Math.floor(r() * 2); i++) { await detail(A, a, 'P 1'); await B('open', 'P 1'); await settle(b, 60); await B('rename', 'Copy ' + i); await settle(a, 200); await saved(A, a); await settle(b, 80); }      // two or three classes with the same students
  for (let i = 0; i < 5; i++) {
    await saved(A, a); await settle(b, 80); const cl = Object.keys((await dump(a)).np_rosters), from = pick(cl), to = pick(cl.filter(c => c !== from));
    await detail(B, b, pick(cl)); await saved(B, b); await settle(a, 100); if (await A('now') !== from) { await A('open', from); await settle(a, 60); } if (r() < .5) { await detail(A, a, from); if (r() < .5) await saved(A, a); } const many = (await A('names')).length; if (!many) continue;
    await A('untick'); for (let k = 0; k < many; k++) if (r() < .4) await A('tick', k); const typed = await A('rows'), ticked = await a.evaluate(() => [...document.querySelectorAll('.stu-row')].filter(x => x.querySelector('input.pick').checked).map(x => x.querySelector('.nm').value)); if (!ticked.length) continue; log.push(`move ${ticked} of ${from} to ${to}`); tally.moves++;
    let was = await dump(a), done = true; await A('movePress', to); await settle(a, 80); let q = await A('asked'), ticks = {};
    if (q && r() < .3) { await B('open', to); await settle(b, 60); await detail(B, b, to); await saved(B, b); await settle(a, 150); log.push('meanwhile'); }
    if (q) was = await dump(a);
    for (let k = 0; q && k < 4; k++) { if (!/^On “/.test(q.title)) { ok(false, `another question ${log.join('; ')}: ${q.title}`); return; } tally.asked++; if (k) tally.again++; const yes = q.pairs.map(() => r() < .5); ticks = Object.fromEntries(q.pairs.map((x, j) => [x, yes[j]])); if (r() < .15) { await A('where', 'cancel'); tally.notNow++; done = false; await settle(a, 80); break; } await A('answer', yes); await settle(a, 80); q = await A('asked'); }
    const now = await dump(a), say = log.join('; ');
    /* what must be there: every student of `was`, once per class; who was ticked is only in `to`, with each thing of both lists that was not asked away */
    const src = Object.fromEntries(recs(was, from).map(x => { const t = typed.find(y => y.name === x.name); return [x.id, t ? { ...x, preferred: t.pf, say: t.sy } : x]; })), want = {}; for (const c of cl) want[c] = Object.fromEntries(recs(was, c).map(x => [x.id, [x.name, x.preferred, x.say]]));
    for (const x of Object.values(src)) want[from][x.id] = [x.name, x.preferred, x.say];      // what was typed is saved before anything is moved
    if (done) for (const x of Object.values(src)) if (ticked.includes(x.name)) {
      const t = want[to][x.id]; delete want[from][x.id]; if (!t) { want[to][x.id] = [x.name, x.preferred, x.say]; continue; } tally.onBoth++;
      ['preferred', 'say'].forEach((f, j) => { const h = x[f], th = t[j + 1], w = f === 'say' ? 'said' : 'goes by', line = `${x.name}: ${w} “${th}” there, ${w} “${h}” here`; if (h && th && h !== th && !(line in ticks)) { tally.lost++; ok(false, `not asked: ${line} ${say}`); } t[j + 1] = h && (!th || ticks[line]) ? h : th; });
    }
    const got = Object.fromEntries(cl.map(c => [c, Object.fromEntries(recs(now, c).map(x => [x.id, [x.name, x.preferred, x.say]]))])), sort = o => JSON.stringify(cl.map(c => Object.entries(o[c]).sort())); if (!eq(sort(got), sort(want), `everything is there ${say}`)) { tally.lost++; return; }
    for (const c of cl) eq([...now.np_rosters[c]].sort().join(), recs(now, c).map(x => x.name).sort().join(), `the names beside the records ${say}`);
  }
}, { bare: true });
if (tally.chains) console.log(`006 moves: ${JSON.stringify(tally)}`);
await two('006 most moved out there: asked, also after a reload with the typing', hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('add', 'New Kid'); for (const i of [0, 1, 2, 3]) await B('tick', i); await B('move', 'Z'); await settle(a, 200); eq(await ask6(A, a), 'Is this still the same "P 1"?', 'asked'); ok(/has only 3 of the 7 students that were in it here\. Most of them are in "Z" now\./.test((await A('asked')).text), (await A('asked')).text);
  await A('where', 'cancel'); await settle(a, 80); await A.reload(); await settle(a, 80); ok((await A('names')).includes('New Kid'), 'the typing is back'); eq(await ask6(A, a), 'Is this still the same "P 1"?', 'and it is asked again'); ok(/Most of them are in "Z" now\./.test((await A('asked')).text), 'with where they are');
}, { bare: true });
await two('006 the Name Picker put in other names before 006 was opened, and after a reload with typing once more', hub({}), async (a, b, ok) => {
  const A = await hands(a, BASE), other = l => third(a, c => change(c, `n['P 1'] = ${JSON.stringify(l)}`)); await other(K6.map(x => x.replace(' ', ' B. '))); await A.go(); await A('add', 'New Kid'); ok(await ask6(A, a), 'the Save asks who is who'); await A('where', 'cancel'); await settle(a, 80); await A.reload(); await settle(a, 80); ok((await A('names')).includes('New Kid'), 'the typing is back'); await other(['Una Voss', 'Ian Poe']); await settle(a, 200); const t = await ask6(A, a); ok(!WHICH.test(t), 'no question which class it is: ' + t);
}, { bare: true });
await two('006 the students to be moved go with others to another class there while the box stands', hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await B.go(); await A('tick', 0); await A('tick', 1); await A('movePress', 'Fresh'); await settle(a, 80); for (const i of [0, 1, 2, 3, 4]) await B('tick', i); await B('move', 'Z'); await settle(a, 200); const was = await dump(a); await A('reply', 'Fresh'); await settle(a, 100);
  eq([rows(await dump(a)), await A('asked')], [rows(was), null], 'nothing is moved'); ok(/they were taken off this roster in another tab/.test(await A('said')), 'and it is said');
}, { bare: true });
await two('006 a new roster without anybody, deleted there, and an older class given its name', twins(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await A('newClass', 'Lab'); await settle(a, 80); await B.go(); await A('add', 'New Kid'); await B('open', 'Lab'); await settle(b, 60); await B('deleteClass'); await B('ok'); await settle(b, 60); await B('open', 'P 2'); await settle(b, 60); await B('rename', 'Lab'); await settle(a, 200); const was = await dump(a);
  eq(await ask6(A, a), 'Another class is called "Lab" now', 'asked'); eq(rows(await dump(a)), rows(was), 'and nothing is stored');
}, { bare: true });
await two('006 a new roster without anybody, filled there', hub(), async (a, b, ok, eq) => { const A = await hands(a, BASE), B = await hands(b, BASE); await A.go(); await A('newClass', 'Lab'); await settle(a, 80); await B.go(); await A('add', 'New Kid'); await B('open', 'Lab'); await settle(b, 60); await B('add', 'Eve Oz'); await B('save'); await settle(a, 200); eq(await ask6(A, a), '', 'it is the same one'); eq(names(await dump(a), 'Lab'), 'Eve Oz,New Kid', 'and has both'); }, { bare: true });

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

for (const touch of [true, false]) for (const what of ['deleteRosterBtn', 'archiveRosterBtn']) await two(`006 a double tap on ${what}, whose box has its answer at that place, ${touch ? 'touch' : 'mouse'}`, hub(), async (a, b, ok, eq) => {
  const A = await hands(a, BASE); await A.go(); await a.evaluate(s => document.getElementById(s).click(), what); await settle(a, 100); const r = await a.locator('#confirmOkBtn').boundingBox(), at = [r.x + r.width / 2, r.y + r.height / 2]; await a.click('#confirmCancelBtn'); await settle(a, 500);
  await a.evaluate(([s, r]) => { const e = document.getElementById(s); Object.assign(e.style, { position: 'fixed', left: r.x + 'px', top: r.y + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 5, margin: 0 }); document.body.append(e); }, [what, r]); const tap = n => (touch ? a.touchscreen.tap(...at) : a.mouse.click(...at, { clickCount: n || 1 })), there = async () => !!(await dump(a)).np_rosters['P 1'];
  await tap(); await settle(a, 120); await tap(2); await settle(a, 100); ok(await there() && await A('stands'), 'the second half answers nothing, and the question stands'); await settle(a, 600); await tap(); await settle(a, 100); eq(await there(), false, 'a tap after it does');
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
