// smoke-ask-box.mjs: the question in the page that stands where confirm() and prompt() stood (LeaveAsk.sure and askText, AI-509), in the
// ten tools that keep children's records: keyboard, focus, a double press, a second question, a finger, fullscreen, a phone, dark, axe.
// What another window stores meanwhile is smoke-ask-elsewhere.mjs's.
//
//   node Tools/missing-work-tracker/test/smoke-ask-box.mjs   (npm run test:ask-box; port 11851)
//   ONLY=<part of a label>  SHOTS=<folder>
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11851, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', SHOTS = process.env.SHOTS || '';
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NM = ['Ana Fox', 'Bob Li', 'Cy Orr'], text = NM.join('\n'), stu = NM.map((n, i) => ({ id: 's' + i, name: n })), LONG = 'Period 3 Biology with Ms. Featherstonehaugh-Cholmondeley, room 214 (second semester)';
const sets = (key, o) => n => ({ [key]: { current: n, sets: { [n]: { name: n, namesText: text, ...o } } } });
/* file, seed(class name), the button that deletes the class, the words, the button that asks for a name, its box's words and value */
const T = {
  '001': ['001-hall-pass-log', sets('hall-pass-log-sections', { log: [], outNow: [], history: [] }), '#deleteSetBtn', n => `Delete "${n}" completely?`, '#newSetBtn', 'Name for the new section:', 'New Section'],
  '002': ['002-group-team-generator', n => ({ 'gtg:list': [n], 'gtg:current': n, ['gtg:data:' + n]: { name: n, names: text, keepApart: [] } }), '#delete-config-btn', n => `Delete "${n}" completely?`, '#new-config-btn', 'Name for the new class:', 'New Class'],
  '008': ['008-behavior-points-tracker', sets('behavior-points-tracker-sections', {}), '#deleteSetBtn', n => `Delete "${n}" completely?`, '#newSetBtn', 'Name for the new section:', 'New Section'],
  '013': ['013-lab-safety-contract-tracker', n => ({ lsct_current_v1: n, lsct_sections_v1: { [n]: { roster: NM } } }), '#deleteSectionBtn', n => `Delete "${n}" completely, including its roster and all contract records?`, '#newSectionBtn', 'Name for the new class / section:', 'New Class'],
  '022': ['022-lab-group-role-randomizer', n => ({ lgrr_current: n, lgrr_rosters: { [n]: { name: n, students: text } } }), '#deleteRosterBtn', n => `Delete "${n}" completely, including its role history?`, '#newRosterBtn', 'Name for the new roster:', 'New Roster'],
  '027': ['027-novel-study-circles-manager', n => ({ 'novel-study-circles-current': n, 'novel-study-circles': { [n]: { name: n, students: text } } }), '#deleteProjectBtn', n => `Delete "${n}" completely, including its groups, role history, and meeting log?`, '#newProjectBtn', 'Name for the new project:', 'New Project'],
  '033': ['033-ssr-log-tracker', n => ({ sslt_current_v1: n, sslt_sections_v1: { [n]: { roster: NM, logs: {} } } }), '#deleteSectionBtn', n => `Delete "${n}" completely, including its roster and all logs?`, '#newSectionBtn', 'Name for the new class / section:', 'New Class'],
  '068': ['068-parent-contact-log', () => ({ pcl_roster_v1: NM, pcl_entries_v1: [{ id: 'c1', student: 'Ana Fox', date: '2026-12-01', method: 'Phone call', reason: 'Other', outcome: 'one' }], np_rosters: { P1: NM, P2: ['Eva Orr'] } }), '[data-delete="c1"]', () => 'Delete this contact entry?', '#loadNamePickerBtn', 'Which Name Picker roster?', 'P1'],
  '123': ['123-attendance-lunch-count', n => ({ alc_v1: { v: 1, data: { v: 1, current: n, sections: { [n]: { rosterName: 'P1', students: stu, days: {} } } } } }), '#removeSectionBtn', n => `Remove ${n} and all its attendance and lunch marks from this device?`],
  '124': ['124-missing-work-tracker', n => ({ mwt_v1: { v: 1, data: { v: 1, current: n, sections: { [n]: { rosterName: 'P1', students: stu, assignments: [], cells: {} } } } } }), '#removeSectionBtn', n => `Remove "${n}" and every mark in it?`],
};
const open = async (id, o = {}) => {
  const p = await prepPage(browser, BASE, { width: o.w || 1280, height: o.h || 900 }); p.setDefaultTimeout(5000); p.errors = []; p.on('pageerror', e => p.errors.push(String(e))); p.on('dialog', d => { p.errors.push('a real ' + d.type()); d.dismiss(); });
  await p.goto(BASE + '/robots.txt'); await p.evaluate(([s, dark]) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); }, [T[id][1](o.name || 'Period 3'), o.dark]);
  await p.goto(BASE + '/Tools/' + T[id][0] + '.html' + (o.q || ''), { waitUntil: 'load' }); await settle(p, 100); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  return p;
};
const box = p => p.evaluate(() => { const d = document.querySelector('#leaveAsk'); if (!d || !d.open) return null; const a = document.activeElement; return { title: d.querySelector('h2').textContent, focus: a.id || a.dataset.answer || a.tagName, value: (d.querySelector('#leaveAskText') || {}).value, all: a.selectionStart === undefined ? null : [a.selectionStart, a.selectionEnd], buttons: [...d.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.dataset.answer + ': ' + b.textContent) }; });
const store = p => p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const at = p => p.evaluate(() => document.activeElement.id || document.activeElement.getAttribute('data-delete') || document.activeElement.tagName);
const press = async (p, sel) => { await p.focus(sel); await p.keyboard.press('Enter'); await settle(p, 350); };      // past the first moment
/* all of it inside the window and inside itself, and its middle not covered */
const fits = p => p.evaluate(() => {
  const d = document.querySelector('#leaveAsk'), b = d.getBoundingClientRect(), out = [];
  if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push('box ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
  d.querySelectorAll('h2, p, input, select, button').forEach(e => { const r = e.getBoundingClientRect(); if (e.offsetParent && (r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom || (e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1))) out.push(e.tagName + ' ' + e.textContent.slice(0, 20)); });
  const e = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); if (!e || !e.closest('#leaveAsk')) out.push('covered');
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('sideways scroll');
  return out;
});
async function block(label, f, tools = Object.keys(T), o = {}) {
  for (const id of tools) {
    const name = id + ' ' + label; if (ONLY && !name.includes(ONLY)) continue;
    const p = await open(id, o);
    try { await f(p, id, T[id], (c, l) => ok(c, name + ': ' + l), (a, b, l) => eq(a, b, name + ': ' + l)); } catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
    eq(p.errors, [], name + ': no page errors and no real dialog'); await p.context().close();
  }
}

await block('delete, by keyboard', async (p, id, [, , del, words], ok, eq) => {
  const was = await store(p); await press(p, del); let q = await box(p);
  eq(q && [q.title, q.focus, q.buttons.length, q.buttons[0]], [words('Period 3'), 'cancel', 2, 'cancel: Cancel'], 'the question, and Cancel has the focus');
  await p.keyboard.press('Escape'); await settle(p, 60); eq([await box(p), await at(p)], [null, id === '068' ? 'c1' : del.slice(1)], 'Escape: closed, and the focus is back'); ok(await store(p) === was, 'Escape changes nothing');
  await press(p, del); await p.keyboard.press('Enter'); await settle(p, 60); ok(!await box(p) && await store(p) === was, 'Enter is Cancel');
  await press(p, del); await p.keyboard.press('Tab'); q = await box(p); eq(q.focus, 'remove', 'Tab goes to the other button'); await p.keyboard.press('Enter'); await settle(p, 200); ok(!await box(p) && await store(p) !== was, 'and that one does it');
  ok(await at(p) !== 'BODY', 'the focus is somewhere after it: ' + await at(p));
});

await block('a name, by keyboard', async (p, id, [, , , , add, words, value], ok, eq) => {
  const was = await store(p); await press(p, add); let q = await box(p); eq(q && [q.title, q.focus, q.value, q.all], [words, 'leaveAskText', value, id === '068' ? null : [0, value.length]], 'the question; the old value is selected');
  await p.keyboard.press('Escape'); await settle(p, 60); eq([await box(p), await at(p)], [null, add.slice(1)], 'Escape: closed, and the focus is back'); ok(await store(p) === was, '... and nothing is made');
  if (id === '068') { await press(p, add); await p.selectOption('#leaveAskText', 'P2'); await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 60); eq(await p.inputValue('#rosterInput'), 'Eva Orr', 'the one that was picked is loaded'); return; }
  await press(p, add); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter'); await settle(p, 60); ok(!await box(p) && await store(p) === was, 'an empty box makes nothing');
  await press(p, add); await p.keyboard.type('Zebra 9'); await p.keyboard.press('Enter'); await settle(p, 150); ok(/Zebra 9/.test(await store(p)) && !await box(p), 'typed over it, Enter: made');
}, Object.keys(T).filter(id => T[id][4]));

await block('a press that is not an answer', async (p, id, [, , del, , add], ok, eq) => {
  const was = await store(p);
  await p.dblclick(del); await settle(p, 60); ok(!!await box(p) && await store(p) === was, 'a double click only asks');
  await p.evaluate(() => document.querySelector('#leaveAsk [data-answer="remove"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))); ok(!!await box(p) && await store(p) === was, '... also where a button of the box lies under the pointer'); await p.keyboard.press('Escape'); await settle(p, 60);
  if (add) { await p.focus(add); for (let i = 0; i < 4; i++) await p.keyboard.down('Enter'); await settle(p, 400); await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); await settle(p, 60); ok(!!await box(p) && await store(p) === was, 'Enter held down only asks'); await p.evaluate(() => document.querySelector('#leaveAsk [data-answer="keep"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))); ok(!!await box(p) && await store(p) === was, 'nor is the second click an OK'); await p.keyboard.press('Escape'); await settle(p, 60); }
  /* behind the box nothing can be pressed */
  await p.click(del); const b = await p.locator(del).boundingBox(); await p.mouse.click(5, 5); if (b) await p.mouse.click(Math.max(2, b.x + 2), Math.max(2, b.y + 2)); await settle(p, 60); ok(!!await box(p) && await store(p) === was, 'a click behind it does nothing'); await p.keyboard.press('Escape'); await settle(p, 60);
  /* a second question waits for the first */
  await p.evaluate(() => { const { LeaveAsk } = window; window.told = []; LeaveAsk.sure({ title: 'one?', yes: 'Yes' }, a => window.told.push('one ' + a)); LeaveAsk.askText({ title: 'two?', value: 'x' }, a => window.told.push('two ' + a)); LeaveAsk.sure({ title: 'three?', yes: 'Yes', del: true }, a => window.told.push('three ' + a)); });
  const seen = []; for (const a of ['keep', 'keep', 'remove']) { seen.push((await box(p)).title); await settle(p, 20); await p.click(`#leaveAsk [data-answer="${a}"]`); } eq([seen, await p.evaluate(() => window.told), await box(p)], [['one?', 'two?', 'three?'], ['one true', 'two x', 'three true'], null], 'three questions at once: one after the other');
});

await block('while the class is changed elsewhere', async (p, id, [, seed, del], ok, eq) => {
  const two = await p.context().newPage(); await two.goto(BASE + '/robots.txt'); await p.click(del); await p.keyboard.press('Tab');
  await two.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, (typeof v === 'string' ? v : JSON.stringify(v)).replaceAll('Ana Fox', 'Ana Vole')); }, seed('Period 3')); await settle(p, 200);
  const q = await box(p); eq(q && [q.focus, q.buttons.length], ['remove', 2], 'the question stands, and keeps the focus'); ok(await p.evaluate(() => /Ana Vole/.test(document.body.textContent + [...document.querySelectorAll('textarea')].map(t => t.value).join())), 'the page behind it shows the new name already');
});

await block('the keys of the page rest', async (p, id, [, , del], ok, eq) => {
  await p.click(del); await p.keyboard.press('3'); await settle(p, 50); await p.keyboard.press('Escape'); await settle(p, 50); eq(await p.evaluate(() => document.querySelectorAll('.tag-chip.armed').length && document.querySelector('.tag-chip.armed .chip-key').textContent), '1', '3 arms no other button of the board');
}, ['008']);

await block('fullscreen', async (p, id, t, ok, eq) => {
  await p.evaluate(sel => { const e = document.querySelector(sel); e.style.minHeight = '10px'; document.addEventListener('click', () => e.requestFullscreen(), { once: true, capture: true }); }, id === '001' ? '#projectorView' : id === '008' ? '#teamBoard, #studentGrid' : '#resultsWrap'); await p.mouse.click(3, 3); await settle(p, 300);
  ok(await p.evaluate(() => !!document.fullscreenElement), 'the page is on the projector'); await p.evaluate(() => window.LeaveAsk.sure({ title: 'Seen here?', yes: 'Yes' }, a => { window.told = a; })); await settle(p, 60); eq(await fits(p), [], 'the question is in front of it'); await p.click('#leaveAsk [data-answer="keep"]'); ok(await p.evaluate(() => window.told === true && !!document.fullscreenElement), '... can be answered, and it stays fullscreen');
}, ['001', '008', '022', '027'], { w: 1280, h: 720 });

/* a finger: the second tap of a double tap lands on what has just opened */
for (const id of ['008', '068', '124']) {
  const label = id + ' by finger'; if (ONLY && !label.includes(ONLY)) continue;
  const c = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(5000);
  await p.goto(BASE + '/robots.txt'); await p.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, T[id][1]('Period 3')); await p.goto(BASE + '/Tools/' + T[id][0] + '.html', { waitUntil: 'load' }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  const was = await store(p); await p.tap(T[id][2]); const first = await box(p); await p.evaluate(() => { const b = document.querySelector('#leaveAsk [data-answer="remove"]'); b.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType: 'touch', detail: 1 })); });
  ok(!!first && !!await box(p) && await store(p) === was, label + ': a second tap in the first moment answers nothing'); await settle(p, 450); await p.tap('#leaveAsk [data-answer="remove"]'); await settle(p, 200); ok(!await box(p) && await store(p) !== was, label + ': a tap after it does');
  await c.close();
}

for (const [w, h, dark] of [[1280, 720, false], [1024, 768, true], [360, 740, false], [360, 740, true], [360, 380, false]]) await block(`looks at ${w} x ${h}${dark ? ', dark' : ''}`, async (p, id, [, , del, , add], ok, eq) => {
  await p.evaluate(s => document.querySelector(s).click(), del); await settle(p, 60); eq(await fits(p), [], 'the question: inside, nothing cut, no sideways scroll'); eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], 'the question: axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${id}-del-${w}x${h}${dark ? '-dark' : ''}.png` }); await p.keyboard.press('Escape'); await settle(p, 60);
  if (!add) return;
  await p.evaluate(s => document.querySelector(s).click(), add); await settle(p, 60); eq(await fits(p), [], 'the box for a name: inside, nothing cut'); eq((await a11yScan(p, { include: '#leaveAsk' })).map(v => v.id), [], 'the box for a name: axe'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${id}-name-${w}x${h}${dark ? '-dark' : ''}.png` });
  if (w === 360) ok(await p.evaluate(() => document.querySelector('#leaveAsk').getBoundingClientRect().bottom < 330), 'the box for a name ends above the keyboard of a phone');
}, Object.keys(T), { w, h, dark, name: LONG });

await browser.close(); server.close();
console.log(`ask-box: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
