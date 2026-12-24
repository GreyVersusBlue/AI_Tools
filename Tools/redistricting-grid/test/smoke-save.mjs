// smoke-save.mjs — saved plans on 163 Redistricting Grid (wishlist WH18, AI-489): the key rdg_plans_v1, in Chromium.
//
//   node Tools/redistricting-grid/test/smoke-save.mjs   (npm run test:rdg-save)
//
// The pattern of AI-470 (HISTORY): nothing claims to be saved that is not, nothing stored is overwritten unread.
//  - a first visit stores nothing; Save stores one clean envelope { v: 1, data: { plans: [...] } } that reads back and loads;
//  - a saved plan is replaced or deleted only after a question, and "no" leaves the stored text byte for byte as it was;
//  - loading a plan over painted cells is one Undo away;
//  - a write that fails (full) says so once in #saveFail, the stored record is unchanged, the plan list does not show it, no message
//    says "Saved"; the line goes when a write works again; blocked storage keeps the plan on the page and says "this page only";
//  - a record that cannot be read (not JSON, a bare object, the wrong shape, a newer version) is never written over: Save is off, the
//    stored text is the same after a Save click, and the page says why; an entry that cannot be read inside a good list is kept
//    exactly as it was when another plan is saved;
//  - two tabs: a save in one is read first by the other, so both are kept, and the other tab's list updates.
//
// Port 11431. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import '../rdg-model.js';

const M = globalThis.RdgModel;
const PORT = 11431;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/163-redistricting-grid.html`;
const KEY = 'rdg_plans_v1';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 80) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open(opts = {}) {
  const page = opts.context ? await opts.context.newPage() : await prepPage(browser, BASE, { width: 1280, height: 1300 });
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.init) await page.addInitScript(opts.init);
  if (opts.seed !== undefined) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, opts.seed]);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 80);
  return page;
}
const raw = page => page.evaluate(k => localStorage.getItem(k), KEY);
const note = page => page.evaluate(() => document.getElementById('saveNote').textContent);
const fail = page => page.evaluate(() => { const e = document.getElementById('saveFail'); return e.hidden ? '' : e.textContent; });
const options = page => page.evaluate(() => [...document.querySelectorAll('#savedSel option')].map(o => o.textContent));
const disabled = (page, id) => page.evaluate(id => document.getElementById(id).getAttribute('aria-disabled'), id);
const save = async (page, name) => { await page.fill('#nameIn', name); await page.click('#saveBtn', { force: true }); await settle(page, 60); };
const goodRec = (id, name, plan) => ({ id, name, w: 10, h: 10, k: 5, tol: 0, voters: M.PRESET_VOTERS, plan: plan || M.PRESETS[0].plan });
const envelope = plans => JSON.stringify({ v: 1, data: { plans } });

// ================= first visit, save, reload, load =================
{
  const page = await open();
  eq(await raw(page), null, 'a first visit stores nothing');
  eq(await options(page), ['No saved plans yet'], 'the list says there are none');
  eq([await disabled(page, 'loadBtn'), await disabled(page, 'delBtn'), await disabled(page, 'saveBtn')], ['true', 'true', 'false'], 'Load and Delete are off, Save is on');
  await page.click('#saveBtn');
  ok(/Type a name/.test(await note(page)), 'no name: it says so');
  eq(await raw(page), null, 'and stores nothing');
  await page.click('[data-plan="B"]');
  await save(page, '  Cracking   one ');
  const r = JSON.parse(await raw(page));
  eq([r.v, r.data.plans.length], [1, 1], 'one clean envelope with one plan');
  const rec = r.data.plans[0];
  eq(Object.keys(rec).sort(), ['h', 'id', 'k', 'name', 'plan', 'tol', 'voters', 'w'], 'the record has the fields a plan needs and nothing else');
  ok(M.validateRecord(rec) !== null, 'and the model reads it as valid');
  eq(rec.name, 'Cracking one', 'the name is tidied');
  eq(rec.plan, M.PRESETS[1].plan, 'it is the plan on the grid');
  ok(/Saved .Cracking one./.test(await note(page)), 'the note says saved');
  eq(await fail(page), '', 'no failure line');
  eq(await options(page), ['Cracking one (10 by 10, 5 districts)'], 'the list shows it');
  await page.close();
  // reload: it is there and loads
  const p2 = await open({ seed: r ? JSON.stringify(r) : '' });
  eq(await options(p2), ['Cracking one (10 by 10, 5 districts)'], 'after a reload the list has it');
  await p2.close();
}
{
  const seed = envelope([goodRec('aaaa1111', 'First', M.PRESETS[0].plan), goodRec('bbbb2222', 'Second', M.PRESETS[2].plan)]);
  const page = await open({ seed });
  eq(await options(page), ['First (10 by 10, 5 districts)', 'Second (10 by 10, 5 districts)'], 'two seeded plans are listed');
  // paint, then load over it: one Undo brings the painting back
  await page.click('#tools button[data-d="2"]');
  const c = await page.evaluate(() => { const r = document.getElementById('rc7').getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; });
  await page.mouse.click(c.x, c.y);
  const painted = await page.evaluate(() => window.rdg.S.districts.join(''));
  await page.selectOption('#savedSel', 'bbbb2222');
  await page.click('#loadBtn');
  eq(await page.evaluate(() => window.rdg.S.districts.join('')), M.PRESETS[2].plan, 'Load puts the saved plan on the grid');
  ok(/Undo brings back what was on the grid/.test(await note(page)), 'and says Undo brings back what was there');
  eq(await page.evaluate(() => document.getElementById('nameIn').value), 'Second', 'the name box follows');
  await page.click('#undoBtn', { force: true });
  eq(await page.evaluate(() => window.rdg.S.districts.join('')), painted, 'Undo brings the painting back');
  eq(await raw(page), seed, 'loading and undoing wrote nothing');
  // replacing needs a question, and "no" leaves the stored text exactly as it was
  await page.click('[data-plan="A"]');
  await save(page, 'first');
  ok(await page.evaluate(() => !document.getElementById('ask').hidden), 'a name that exists asks before replacing (any case)');
  ok(/already exists/.test(await page.evaluate(() => document.getElementById('askText').textContent)), 'in words');
  eq(await page.evaluate(() => document.activeElement.id), 'askNo', 'the safe answer has focus');
  await page.click('#askNo');
  eq(await raw(page), seed, 'No: the stored text is byte for byte what it was');
  eq(await page.evaluate(() => document.activeElement.id), 'saveBtn', 'and focus goes back to Save');
  await page.fill('#nameIn', 'First'); await page.click('#saveBtn'); await page.click('#askYes'); await settle(page, 60);
  const after = JSON.parse(await raw(page)).data.plans;
  eq(after.map(p => p.name), ['First', 'Second'], 'Yes: replaced in place, still two plans, the same order');
  eq(after[0].id, 'aaaa1111', 'with the same id');
  eq(after[0].plan, M.PRESETS[0].plan, 'and the new plan');
  // Escape closes the question without a change
  const was = await raw(page);
  await page.fill('#nameIn', 'First'); await page.click('#saveBtn');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => document.getElementById('ask').hidden), 'Escape closes the question');
  eq(await raw(page), was, 'and changes nothing');
  // delete: a question, "no" keeps it
  await page.selectOption('#savedSel', 'bbbb2222');
  await page.click('#delBtn');
  ok(/Delete the saved plan .Second.\? This cannot be undone/.test(await page.evaluate(() => document.getElementById('askText').textContent)), 'Delete asks, and says it cannot be undone');
  await page.click('#askNo');
  eq(await raw(page), was, 'Keep it: nothing changed');
  eq(await page.evaluate(() => document.activeElement.id), 'delBtn', 'focus back on Delete');
  await page.click('#delBtn'); await page.click('#askYes'); await settle(page, 60);
  eq(JSON.parse(await raw(page)).data.plans.map(p => p.name), ['First'], 'Delete it: gone');
  eq(await options(page), ['First (10 by 10, 5 districts)'], 'and gone from the list');
  await page.close();
}

// ================= a write that fails =================
{
  const seed = envelope([goodRec('aaaa1111', 'First')]);
  const page = await open({ seed });
  await page.evaluate(() => {
    window.__failSave = true; window.__failMut = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'rdg_plans_v1' && window.__failSave) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); return orig.call(this, k, v); };
    new MutationObserver(() => { window.__failMut++; }).observe(document.getElementById('saveFail'), { childList: true, characterData: true, subtree: true });
  });
  await page.click('[data-plan="C"]');
  await save(page, 'Packing one');
  const f1 = await fail(page);
  ok(/Could not save/.test(f1) && /full or blocked/.test(f1), 'the first failure says so: ' + f1);
  eq(await page.evaluate(() => document.getElementById('saveFail').getAttribute('role')), 'status', 'in a status line');
  eq(await raw(page), seed, 'the stored record is unchanged');
  ok(!/Saved/.test(await note(page)), 'no message says saved: ' + await note(page));
  ok(/was not saved/.test(await note(page)), 'it says it was not');
  eq(await options(page), ['First (10 by 10, 5 districts)'], 'the list does not show a plan that was not saved');
  await save(page, 'Packing two');
  eq(await page.evaluate(() => window.__failMut), 1, 'the failure line was written once, however many failures follow');
  eq(await raw(page), seed, 'still unchanged after a second failure');
  eq(await page.evaluate(() => window.rdg.S.districts.join('')), M.PRESETS[2].plan, 'the plan is still on the page');
  // delete that fails does not claim it
  await page.click('#delBtn'); await page.click('#askYes'); await settle(page, 60);
  ok(/was not deleted/.test(await note(page)), 'a delete that fails says it was not deleted');
  eq(await options(page), ['First (10 by 10, 5 districts)'], 'and the plan is still listed');
  // it works again: the line goes, the plan is saved
  await page.evaluate(() => { window.__failSave = false; });
  await save(page, 'Packing three');
  eq(await fail(page), '', 'the failure line goes when a write works');
  eq(JSON.parse(await raw(page)).data.plans.map(p => p.name), ['First', 'Packing three'], 'and the plan is stored');
  ok(/Saved/.test(await note(page)), 'now it says saved');
  // and a later failure is said again
  await page.evaluate(() => { window.__failSave = true; });
  await save(page, 'Packing four');
  ok(/Could not save/.test(await fail(page)), 'a later failure is said again');
  await page.close();
}
{
  // storage blocked outright: the plan stays on the page and says "this page only"
  const page = await open({ init: () => { Storage.prototype.setItem = function () { throw new DOMException('blocked', 'SecurityError'); }; } });
  await page.click('[data-plan="A"]');
  await save(page, 'Only here');
  ok(/blocking storage/.test(await fail(page)) && /this page only/.test(await fail(page)), 'blocked: the failure line names it: ' + await fail(page));
  ok(/kept on this page only/.test(await note(page)) && /not saved to this device/.test(await note(page)), 'the note says it was not saved to the device');
  eq(await raw(page), null, 'nothing reached localStorage');
  eq(await options(page), ['Only here (10 by 10, 5 districts)'], 'the plan can still be loaded this visit');
  await page.close();
}

// ================= a record that cannot be read is never written over =================
const BAD = [
  ['not JSON', '{ not json'],
  ['a bare object (no envelope)', JSON.stringify({ plans: [goodRec('aaaa1111', 'X')] })],
  ['an envelope with the wrong data', JSON.stringify({ v: 1, data: 5 })],
  ['an envelope with no plans list', JSON.stringify({ v: 1, data: { plans: 'x' } })],
  ['a newer version', JSON.stringify({ v: 2, data: { plans: [goodRec('aaaa1111', 'X')] } })],
];
for (const [name, text] of BAD) {
  const page = await open({ seed: text });
  eq(await disabled(page, 'saveBtn'), 'true', `${name}: Save is off`);
  ok(/cannot be read|newer version/.test(await note(page)) && /left as it is/.test(await note(page)), `${name}: the page says why and that it was left: ${await note(page)}`);
  await page.click('[data-plan="A"]');
  await save(page, 'New plan');
  eq(await raw(page), text, `${name}: the stored text is the same after a Save click`);
  ok(/Save is off|cannot be read/.test(await note(page)), `${name}: Save says it is off`);
  await page.click('#delBtn', { force: true });
  eq(await raw(page), text, `${name}: and after a Delete click`);
  await page.close();
}
{
  // one entry that cannot be read inside a good list stays exactly as it was
  const junk = { junk: 1, plan: 'x' };
  const stored = envelope([goodRec('aaaa1111', 'Good one'), junk, goodRec('bbbb2222', 'Bad shape', 'zzz')]);
  const page = await open({ seed: stored });
  eq(await options(page), ['Good one (10 by 10, 5 districts)'], 'only the readable plan is listed');
  ok(/2 saved plans cannot be read and are left as they are/.test(await note(page)), 'the page says how many cannot be read: ' + await note(page));
  await page.click('[data-plan="B"]');
  await save(page, 'Added');
  const after = JSON.parse(await raw(page)).data.plans;
  eq(after.length, 4, 'saving adds one and drops none');
  eq(after[1], junk, 'the unreadable entry is exactly as it was');
  eq(after[2].id, 'bbbb2222', 'and the other one too, in its place');
  eq(after[3].name, 'Added', 'the new plan is last');
  await page.click('#delBtn', { force: true }); await page.click('#askYes'); await settle(page, 60);
  const left = JSON.parse(await raw(page)).data.plans;
  eq(left.length, 3, 'deleting a listed plan removes that one only');
  ok(left.some(p => JSON.stringify(p) === JSON.stringify(junk)) && left.some(p => p.id === 'bbbb2222'), 'and both unreadable entries are still there, as they were');
  await page.close();
}

// ================= two tabs =================
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1300 } });
  const a = await open({ context: ctx }), b = await open({ context: ctx });
  await a.click('[data-plan="A"]'); await save(a, 'From tab A');
  // tab B has not been told yet as far as this test is concerned: it saves at once
  await b.click('[data-plan="B"]'); await save(b, 'From tab B');
  const plans = JSON.parse(await raw(b)).data.plans.map(p => p.name);
  eq(plans, ['From tab A', 'From tab B'], 'tab B read tab A\'s save first: both are kept');
  await settle(a, 200);
  eq(await options(a), ['From tab A (10 by 10, 5 districts)', 'From tab B (10 by 10, 5 districts)'], 'tab A\'s list updated by itself');
  ok(/changed in another tab/.test(await note(a)), 'and said so');
  // a delete in A is read by B before B writes
  await a.selectOption('#savedSel', await a.evaluate(() => [...document.querySelectorAll('#savedSel option')][0].value));
  await a.click('#delBtn'); await a.click('#askYes'); await settle(a, 80);
  await b.click('[data-plan="C"]'); await save(b, 'From tab B again');
  eq(JSON.parse(await raw(b)).data.plans.map(p => p.name), ['From tab B', 'From tab B again'], 'a deleted plan is not brought back by the other tab\'s save');
  await ctx.close();
}

eq(problems, [], 'no console error and no page error in the whole run');
server.close(); await browser.close();
console.log(`smoke-save: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
