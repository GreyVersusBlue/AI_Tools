// smoke-plans.mjs — 059's named plans, trials and measure, fair-test checklist and "Plan it together" (S24).
//
//   node Tools/experiment-design-planner/test/smoke-plans.mjs        (npm run test:edp-plans, port 8921)
//
// What this holds down:
//   Migration: a v1 plan (one bare plan at edp_planner_v1) opens as one plan named "My plan" with
//   every field as it was; loading writes nothing; a save stores it in Store's envelope at version 2
//   with no trials, measure or fairOverrides field, and saving again after a reload is the same bytes.
//   Named plans: New, Duplicate, Rename, Delete, switching; deleting the last leaves a blank "My plan".
//   Fields: trials and measure are stored only once typed and taken off when emptied.
//   Checklist: ticks itself from the plan; a teacher's tick that differs is stored in fairOverrides,
//   one that agrees is not; the IV = DV hint catches "temperature of the water" / "water temperature".
//   Plan it together: the button puts #walk on stage; the arrow keys walk the five steps and stop at
//   the ends; each step shows the plan's words and an "Ask the class" prompt; Esc/Exit leaves.
//   Print: the sheet shows the trials, "Measured with" and the checklist box, built on beforeprint too.
//   axe on the page and on the walk; nothing leaves the site; no page errors.
//
// Exits 1 on any failure. Every word here is invented; nothing was printed on paper.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8921;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = BASE + '/Tools/059-experiment-design-planner.html';
const KEY = 'edp_planner_v1';

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OLD = {
  title: 'Does soil type change how fast water drains?',
  question: 'How does the kind of soil change how quickly 200 mL of water drains through it?',
  hypIf: 'the soil is sandy', hypThen: 'water will drain faster', hypBecause: 'sand has bigger gaps between grains',
  varIndependent: 'type of soil', varDependent: 'seconds to drain',
  controlled: [{ id: 'c1', text: 'same amount of water' }],
  materials: [{ id: 'm1', text: '3 paper cups' }, { id: 'm2', text: 'sand' }],
  procedure: [{ id: 's1', text: 'Poke five holes in each cup.' }, { id: 's2', text: 'Fill it with soil.' }, { id: 's3', text: 'Pour 200 mL of water and time it.' }],
};

console.log('Experiment Design Planner: named plans, checklist, Plan it together');

const server = await serve(PORT);
const browser = await launch();

async function open(seed, page) {
  page = page || await prepPage(browser, BASE, { width: 1280, height: 900 });
  if (seed !== undefined) {
    await page.goto(BASE + '/index.html');
    await page.evaluate(([k, v]) => { localStorage.clear(); if (v) localStorage.setItem(k, v); }, [KEY, seed]);
  }
  page.on('dialog', (d) => d.accept(page.__answer == null ? undefined : page.__answer));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await settle(page, 200);
  return page;
}
const raw = (p) => p.evaluate((k) => localStorage.getItem(k), KEY);
const stored = async (p) => { const r = JSON.parse(await raw(p)); return r; };
async function nudge(p) { // type a letter and take it off again: a save with nothing changed
  await p.focus('#expTitle'); await p.keyboard.press('End'); await p.keyboard.type('x'); await p.keyboard.press('Backspace'); await settle(p, 50);
}

// ---- migration
const p = await open(JSON.stringify(OLD));
eq(await raw(p), JSON.stringify(OLD), 'loading writes nothing: the v1 plan is as it was');
eq(await p.$$eval('#planSelect option', (o) => o.map((x) => x.textContent)), ['My plan'], 'one plan, named "My plan"');
eq(await p.inputValue('#expTitle'), OLD.title, 'the title is shown');
eq(await p.inputValue('#varDependent'), OLD.varDependent, 'the dependent variable is shown');
eq(await p.locator('#procedureWrap .list-row').count(), 3, 'the three steps are shown');
await nudge(p);
const s1 = await stored(p);
eq(s1.v, 2, 'a save writes version 2');
eq(s1.data.list.length, 1, 'one plan in the list');
const rec = s1.data.list[0];
eq(rec.name, 'My plan', 'named "My plan"');
eq(s1.data.current, rec.id, 'and current');
const { id: _id, name: _n, ...rest } = rec;
eq(rest, OLD, 'every v1 field is exactly as it was, and no new field');
const bytes1 = await raw(p);
await p.reload({ waitUntil: 'networkidle' }); await settle(p, 150);
await nudge(p);
eq(await raw(p), bytes1, 're-saving after a reload is byte-stable');

// ---- checklist from the plan
const checked = () => p.$$eval('#fairList input', (b) => Object.fromEntries(b.map((x) => [x.getAttribute('data-rule'), x.checked])));
eq(await checked(), { one: true, held: true, measure: false, repeat: false, materials: true, safety: false }, 'the v1 plan ticks three');
await p.fill('#trials', '3'); await p.fill('#measure', 'a stopwatch, in seconds'); await settle(p, 50);
eq(await checked(), { one: true, held: true, measure: true, repeat: true, materials: true, safety: false }, 'trials 3 and a measure tick two more');
eq([(await stored(p)).data.list[0].trials, (await stored(p)).data.list[0].measure], [3, 'a stopwatch, in seconds'], 'trials and measure are stored');
await p.fill('#trials', '2'); await settle(p, 50);
eq((await checked()).repeat, false, 'trials 2 unticks "repeat"');
await p.fill('#trials', '3'); await settle(p, 50);
ok(!('fairOverrides' in (await stored(p)).data.list[0]), 'no override stored yet');
await p.check('#fair-safety'); await settle(p, 50);
eq((await stored(p)).data.list[0].fairOverrides, { safety: true }, 'the safety tick is stored');
ok(/changed by you/.test(await p.textContent('label[for="fair-safety"]')), 'and marked as the teacher\'s');
await p.uncheck('#fair-safety'); await settle(p, 50);
ok(!('fairOverrides' in (await stored(p)).data.list[0]), 'unticking it again takes the field off');
await p.fill('#varIndependent', 'water temperature'); await p.fill('#varDependent', 'temperature of the water'); await settle(p, 50);
ok(await p.isVisible('#varSanityHint'), 'the IV = DV hint shows for "water temperature" / "temperature of the water"');
eq((await checked()).one, false, 'and "only one thing changes" unticks');
await p.fill('#varIndependent', 'type of soil'); await p.fill('#varDependent', 'seconds to drain'); await settle(p, 50);
ok(!(await p.isVisible('#varSanityHint')), 'different variables: no hint');
await p.fill('#measure', ''); await settle(p, 50);
ok(!('measure' in (await stored(p)).data.list[0]), 'an emptied measure is taken off the plan');
await p.fill('#measure', 'a stopwatch, in seconds');

// ---- print
await p.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
await p.click('#printBtn');
const sheet = await p.textContent('#printArea');
ok(/Trials:\s*3 for each condition/.test(sheet), 'the sheet shows the trials');
ok(/Measured with:\s*a stopwatch, in seconds/.test(sheet), 'the sheet shows how it is measured');
ok(/Fair-test checklist/.test(sheet) && (sheet.match(/☑/g) || []).length === 5 && (sheet.match(/☐/g) || []).length === 1, 'the checklist box: five ticked, safety not');
eq(await p.evaluate(() => window.__printed), 1, 'Print planner prints');
await p.evaluate(() => { document.getElementById('printArea').innerHTML = ''; window.dispatchEvent(new Event('beforeprint')); });
ok(/Fair-test checklist/.test(await p.textContent('#printArea')), 'Ctrl+P builds the sheet too (beforeprint)');
await p.emulateMedia({ media: 'print' });
ok(await p.isVisible('#printArea .print-check'), 'the checklist is on the printed page');
await p.emulateMedia({ media: 'screen' });

// ---- Plan it together
await p.click('#presentBtn'); await settle(p, 300);
ok(await p.evaluate(() => document.getElementById('walk').classList.contains('is-fullscreen')), 'the walk is on stage');
const step = async () => [await p.textContent('#walkCount'), await p.textContent('#walkHeading')];
eq(await step(), ['Step 1 of 5', 'Question'], 'it opens on the question');
ok((await p.textContent('#walkBody')).includes(OLD.question), 'showing the plan\'s question');
ok(/^Ask the class: /.test(await p.textContent('#walkAsk')), 'with an "Ask the class" prompt');
const fontPx = await p.$eval('#walk .walk-body', (e) => parseFloat(getComputedStyle(e).fontSize));
eq(fontPx, 48, 'the step text is 3 rem');
await p.keyboard.press('ArrowLeft'); eq((await step())[0], 'Step 1 of 5', 'Left at the first step stays');
const seen = [];
for (let i = 0; i < 5; i++) { seen.push((await step())[1]); await p.keyboard.press('ArrowRight'); await settle(p, 30); }
eq(seen, ['Question', 'Hypothesis', 'Variables', 'Materials', 'Procedure'], 'Right walks the five steps');
eq((await step())[0], 'Step 5 of 5', 'and stops at the last');
ok((await p.textContent('#walkBody')).includes('Pour 200 mL of water and time it.'), 'the procedure is the plan\'s');
await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await settle(p, 30);
eq((await step())[1], 'Variables', 'Left walks back');
ok(/What one thing will we change\? What will we measure, and how\? What must stay the same\?/.test(await p.textContent('#walkAsk')), 'the variables prompt');
ok((await p.textContent('#walkBody')).includes('a stopwatch, in seconds'), 'the variables step shows the measure');
const v2 = await a11yScan(p);
eq(v2.length, 0, 'axe on the walk: ' + JSON.stringify(v2.map((v) => [v.id, v.nodes])));
await p.click('#walkExit'); await settle(p, 300);
ok(!(await p.evaluate(() => document.getElementById('walk').classList.contains('is-fullscreen'))), 'Exit leaves the stage');
ok(!(await p.isVisible('#walk')), 'and the walk is hidden');

// ---- named plans
p.__answer = 'Plant light';
await p.click('#newPlanBtn'); await settle(p, 100);
eq(await p.$$eval('#planSelect option', (o) => o.map((x) => x.textContent)), ['My plan', 'Plant light'], 'New adds a named plan');
eq(await p.inputValue('#expTitle'), '', 'empty');
eq(await p.inputValue('#trials'), '', 'with no trials typed');
await p.fill('#expTitle', 'Light and plants');
p.__answer = 'Plant light copy';
await p.click('#dupPlanBtn'); await settle(p, 100);
eq(await p.inputValue('#expTitle'), 'Light and plants', 'Duplicate carries the plan');
p.__answer = 'Plant light B';
await p.click('#renamePlanBtn'); await settle(p, 100);
eq(await p.$$eval('#planSelect option', (o) => o.map((x) => x.textContent)), ['My plan', 'Plant light', 'Plant light B'], 'Rename renames');
await p.selectOption('#planSelect', { label: 'My plan' }); await settle(p, 100);
eq(await p.inputValue('#expTitle'), OLD.title, 'switching shows that plan');
eq(await p.inputValue('#trials'), '3', 'with its trials');
await p.reload({ waitUntil: 'networkidle' }); await settle(p, 150);
eq(await p.$eval('#planSelect', (s) => s.options[s.selectedIndex].textContent), 'My plan', 'the current plan survives a reload');
p.__answer = null;
for (let i = 0; i < 3; i++) { await p.click('#deletePlanBtn'); await settle(p, 100); }
eq(await p.$$eval('#planSelect option', (o) => o.map((x) => x.textContent)), ['My plan'], 'deleting the last leaves a blank "My plan"');
eq(await p.inputValue('#expTitle'), '', 'which is empty');
eq(await stored(p).then((s) => s.data.list.length), 1, 'and one plan is stored');

const v1 = await a11yScan(p);
eq(v1.length, 0, 'axe on 059: ' + JSON.stringify(v1.map((v) => [v.id, v.nodes])));
eq(p.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(p.__errs.slice(0, 3)));
eq(p.__blocked.length, 0, 'nothing requested off the site: ' + JSON.stringify(p.__blocked.slice(0, 3)));

// ---- a fresh browser: nothing stored until the first edit
const f = await open(null);
eq(await raw(f), null, 'a fresh page writes nothing on load');
await f.fill('#question', 'Why?');
eq((await stored(f)).data.list.map((x) => x.name), ['My plan'], 'the first edit saves "My plan"');
await f.close();

await p.close();
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((x) => console.log('  - ' + x)); process.exit(1); }
