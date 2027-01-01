// smoke-snapshot-ticks.mjs — Class Roster Hub's Student snapshot card (WG01 part b, fix pass 4): the teacher decides where the
// data cannot. What may be another student's is listed on the screen with a tick under it, family contacts always; only what is
// ticked prints, and no tick outlives one student, one print or the records it was given for.
//
//   node Tools/class-roster-hub/test/smoke-snapshot-ticks.mjs      (npm run test:snapshot-ticks)
//   SNAP_CASE=A1 node ...                                          only the cases whose name starts so
//   SNAP_SHOTS=<folder> node ...                                   also saves a picture of the card and of the sheet in each state
//
//   1. the cases of the last check, through the real buttons of 006, 123, 124 and 068: 068 moves a namesake's contacts to a renamed
//      child (A1), a first name in 068 that is another child's preferred name (A2), advice that deleted another child's marks (A3), a class
//      duplicated and the original deleted: held, ticked, printed (C1);
//   2. every event that puts the ticks off, each its own check, and each again on a copy of the page in which that is broken;
//   3. what is ticked is exactly what prints; the states of the card at 1280, 1024 and 360 px: nothing sticks out, one tick for an
//      ordinary child, no advice, no two sentences that contradict each other.
// Every name is invented. Exits 1 on any failure.
import fs from 'node:fs';
import { once } from '../../missing-work-tracker/test/_asks.mjs';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { seedWorld } from './_snapshot-seed.mjs';
import { hubReply } from '../../missing-work-tracker/test/_teacher.mjs';

const PORT = 11611, BASE = `http://127.0.0.1:${PORT}`, FILE = '/Tools/006-class-roster-hub.html', PAGE = BASE + FILE;
const ONLY = process.env.SNAP_CASE || '', SHOTS = process.env.SNAP_SHOTS || '';
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch(), errors = [];
console.log('Class Roster Hub: Student snapshot, the ticks');

const LINE = 'Some records are not shown here. We can go over them together.', OFF = 'Calls and messages home are not listed on this page.', ADVICE = /press |Update from roster|Use this roster|Save roster|Load from/;
const dayN = n => { const t = new Date(), d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const short = x => JSON.stringify(String(x).replace(/\n+/g, ' | ').slice(0, 420));
const TICKS = '#snapBody input[data-tick]';
const tick = async (page, source) => { const q = source ? `#snapBody input[data-tick="${source}"]` : TICKS, n = await page.locator(q).count(); for (let i = 0; i < n; i++) await page.locator(q).nth(i).check(); await settle(page, 60); return n; };
const on = page => page.$$eval('#snapBody input', i => i.filter(x => x.checked).length);
const pick = async (page, name) => { await page.selectOption('#snapStudent', { label: name }); await settle(page, 80); };
const body = page => page.innerText('#snapBody');
/* print() is stubbed: each call keeps what the sheet held at that moment */
const stub = page => page.evaluate(() => { window.__s = []; window.print = () => { window.__s.push([...document.querySelectorAll('#snapPrintArea h2, #snapPrintArea p, #snapPrintArea h3, #snapPrintArea dt, #snapPrintArea dd, #snapPrintArea th, #snapPrintArea td')].map(e => e.textContent).join(' | ')); }; });
const after = async page => { await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 60); };
const print = async page => { await page.click('#snapPrintBtn'); await settle(page, 80); return page.evaluate(() => (window.__s.length ? window.__s.pop() : null)); };
const block = async (label, f) => {
  if (ONLY && !label.startsWith(ONLY)) return;
  try { await f(); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.message).split('\n')[0]}`); }
};

/* ── 1. the last check's cases, through the real buttons ──────────────── */
async function tools() {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 }); page.setDefaultTimeout(5000); page.on('pageerror', e => errors.push(e.message));
  let dialogs = 0;
  page.on('dialog', d => { dialogs++; d.accept(); });
  const go = async f => { await page.goto(BASE + '/Tools/' + f, { waitUntil: 'domcontentloaded' }); await settle(page, 250); };
  const open = () => page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  const w = { page, dialogs: () => dialogs,
    async hub(cls) { if (!/006-/.test(page.url())) { await go('006-class-roster-hub.html'); await stub(page); } if (cls && await page.inputValue('#rosterSwitch').catch(() => '') !== cls) { await page.selectOption('#rosterSwitch', cls); await settle(page, 80); } },
    async newClass(n, names) { await w.hub(); if (await page.isVisible('#newRosterBtn')) { await once(page, { text: n }); await page.click('#newRosterBtn'); } else await page.fill('#rosterName', n); await settle(page, 80); await page.click('#tabText'); await page.fill('#namesInput', names.join('\n')); await page.click('#saveBtn'); await settle(page, 80); await page.click('#tabList'); },
    row: n => page.evaluate(x => [...document.querySelectorAll('.stu-row')].findIndex(r => r.querySelector('input.nm').value === x), n),
    async rename(cls, a, b, told) { await w.hub(cls); await page.locator('.stu-row input.nm').nth(await w.row(a)).fill(b); await page.click('#saveBtn'); await settle(page, 80); await hubReply(page, true, told); },
    async textRename(cls, a, b) { await w.hub(cls); await page.click('#tabText'); await page.fill('#namesInput', (await page.inputValue('#namesInput')).split('\n').map(x => (x === a ? b : x)).join('\n')); await page.click('#saveBtn'); await settle(page, 80); await hubReply(page, false); await page.click('#tabList'); },
    async preferred(cls, n, p) { await w.hub(cls); await page.check('#showDetails'); await settle(page, 60); await page.locator('.stu-row').nth(await w.row(n)).locator('input.pf').fill(p); await page.click('#saveBtn'); await settle(page, 80); },
    async add123(cls) { await go('123-attendance-lunch-count.html'); await open(); await page.selectOption('#rosterSelect', cls); await page.click('#addSectionBtn'); await settle(page, 80); },
    async absent(sec, name, n) { if (!/123-/.test(page.url())) await go('123-attendance-lunch-count.html'); await page.selectOption('#sectionSelect', sec); await page.fill('#dateInput', dayN(n)); await page.dispatchEvent('#dateInput', 'change'); await settle(page, 60); const b = page.locator('button.who', { hasText: name }).first(); await b.click(); await b.click(); await settle(page, 40); },
    async open124() { if (!/124-/.test(page.url())) await go('124-missing-work-tracker.html'); await open(); },
    async add124(sec, roster) { await w.open124(); await page.fill('#newSection', sec); await page.click('#addSectionBtn'); await settle(page, 50); await page.selectOption('#rosterSelect', roster); await page.click('#useRosterBtn'); await settle(page, 60); },
    async missing(sec, name, title, n) { await w.open124(); await page.selectOption('#sectionSelect', sec); await page.fill('#newTitle', title); await page.fill('#newDue', dayN(n)); await page.click('#addABtn'); await settle(page, 60);
      await page.evaluate(([nm, ti]) => { const tr = [...document.querySelectorAll('tr[data-s]')].find(t => t.textContent.includes(nm)), th = [...document.querySelectorAll('th[data-a]')].find(t => t.textContent.includes(ti)); tr.querySelector(`button[data-aid="${th.dataset.a}"]`).click(); }, [name, title]); await settle(page, 40); },
    async open068() { if (!/068-/.test(page.url())) await go('068-parent-contact-log.html'); },
    async load068(cls) { await w.open068(); await once(page, { text: cls }); await page.click('#loadNamePickerBtn'); await settle(page, 60); await page.click('#saveRosterBtn'); await settle(page, 60); },
    async type068(names) { await w.open068(); await page.fill('#rosterInput', names.join('\n')); await page.click('#saveRosterBtn'); await settle(page, 60); },
    async contact(name, n, reason, words) { await w.open068(); await page.selectOption('#entryStudent', name); await page.fill('#entryDate', dayN(n)); await page.selectOption('#entryReason', reason); await page.fill('#entryOutcome', words); await page.click('#logEntryBtn'); await settle(page, 60); },
    async sheet(cls, name, ticks) { await w.hub(cls); await pick(page, name); const screen = await body(page), n = ticks ? await tick(page) : 0, paper = await print(page); await after(page); return { screen, paper: paper || '', n }; },
    end: () => page.context().close() };
  return w;
}

await block('A1', async () => {   // two children named Tom Ek; one is renamed to tell them apart; 068's load moved the OTHER one's contact to the new name until AI-499
  const w = await tools();
  await w.newClass('P1', ['Tom Ek', 'Ada Byron', 'Kai Oduya']); await w.newClass('P2', ['Tom Ek', 'Bea Cole', 'Cy Dunn']);
  await w.load068('P1'); await w.load068('P2'); await w.contact('Tom Ek', 4, 'Behavior', 'about the Tom Ek of P2');
  await w.rename('P1', 'Tom Ek', 'Tom Ekman'); await w.load068('P1');
  const x = await w.sheet('P1', 'Tom Ekman');
  ok(!/Behavior|1 contact|about the Tom/.test(x.paper) && x.paper.includes(OFF), `A1: another child's contact does not print (${short(x.paper)})`);
  /* until AI-499 068's load had put it under Tom Ekman, and it was listed here as "1 entry for Tom Ekman"; now 068 leaves it
     under Tom Ek and says so, and the card shows it under the name it has */
  ok(/1 entry for Tom Ek\b/.test(x.screen) && /about the Tom Ek of P2/.test(x.screen), `A1: the teacher sees it, with what was said, before she decides (${short(x.screen)})`);
  await w.end();
});
await block('A2', async () => {   // 068 kept by first names; 'Tom' is Tom Ek of P2, and the preferred name of Thomas Berg of P1
  const w = await tools();
  await w.newClass('P1', ['Thomas Berg', 'Ada Byron', 'Kai Oduya']); await w.newClass('P2', ['Tom Ek', 'Bea Cole', 'Cy Dunn']); await w.preferred('P1', 'Thomas Berg', 'Tom');
  await w.type068(['Tom', 'Bea', 'Cy']); await w.contact('Tom', 4, 'Behavior', 'about Tom Ek');
  const x = await w.sheet('P1', 'Thomas Berg');
  ok(!/Behavior|1 contact|about Tom Ek/.test(x.paper) && x.paper.includes(OFF), `A2: a contact under a first name does not print unasked (${short(x.paper)})`);
  ok(/1 entry for Tom\b(?! Ek)/.test(x.screen) && /about Tom Ek/.test(x.screen), `A2: the screen lists it under the name it was logged for (${short(x.screen)})`);
  await w.end();
});
await block('A3', async () => {   // following the card for one child deleted the marks of another, who had been renamed in the text list
  const w = await tools();
  await w.newClass('P1', ['Tom Ek', 'Ada Byron', 'Kai Oduya']); await w.add123('P1'); await w.absent('P1', 'Tom Ek', 3); await w.absent('P1', 'Ada Byron', 4);
  await w.add124('P1', 'P1'); await w.missing('P1', 'Tom Ek', 'Tom essay', 3); await w.missing('P1', 'Ada Byron', 'Ada essay', 3); await w.load068('P1'); await w.contact('Tom Ek', 4, 'Behavior', 'a call');
  await w.textRename('P1', 'Ada Byron', 'Ada Byron-King'); await w.rename('P1', 'Tom Ek', 'Thomas Ek', true);
  const kept = () => w.page.evaluate(() => (localStorage.getItem('alc_v1').match(/"A"/g) || []).length + (localStorage.getItem('mwt_v1').match(/"M"/g) || []).length), before = await kept();
  /* since AI-513 the teacher's tick in 006 covers what 123 and 124 have under his id and the old name: it prints, and the contact waits for its tick as every contact does */
  const y = await w.sheet('P1', 'Thomas Ek');
  ok(/1 absence/.test(y.paper) && /Tom essay/.test(y.paper) && !/Ada/.test(y.paper) && (y.paper.match(/Some records are not shown here/g) || []).length === 0 && /Calls and messages home are not listed/.test(y.paper), `A3: said in 006 to be the same student: his marks print (${short(y.paper)})`);
  /* and the same without what 006 wrote down of it: a new name from before v1126 */
  await w.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('crh_students_v1'), (k, v) => (k === 'mended' ? undefined : v)); localStorage.setItem('crh_students_v1', JSON.stringify(d)); });
  const x = await w.sheet('P1', 'Thomas Ek'), a = await w.sheet('P1', 'Ada Byron-King');
  ok(!ADVICE.test(x.screen) && !ADVICE.test(a.screen), `A3: no sentence sends the teacher to a button that deletes another child's marks (${short(x.screen)})`);
  eq((x.paper.match(/Some records are not shown here|Calls and messages home are not listed/g) || []).length, 3, 'A3: a renamed child: each source says that some records are not shown');
  const t = await w.sheet('P1', 'Thomas Ek', true);
  ok(t.n === 3 && /1 absence/.test(t.paper) && /Tom essay/.test(t.paper) && /Behavior/.test(t.paper) && !t.paper.includes(LINE) && !/Ada/.test(t.paper), `A3: the ticks print his, and no other child's (${short(t.paper)})`);
  ok(/The attendance list of P1 still has Ada Byron, who is not on the roster\./.test(a.screen), `A3: the note for the other child, without advice (${short(a.screen)})`);
  eq(await kept(), before, 'A3: no mark was lost on the way');
  await w.end();
});
await block('C1', async () => {   // a new term: the class duplicated and the original deleted. Held for ever before; now a tick
  const w = await tools();
  await w.newClass('P1', ['Tom Ek', 'Ada Byron', 'Kai Oduya']); await w.add123('P1'); await w.absent('P1', 'Tom Ek', 3); await w.absent('P1', 'Ada Byron', 5);
  await w.add124('P1', 'P1'); await w.missing('P1', 'Tom Ek', 'Tom essay', 3); await w.missing('P1', 'Ada Byron', 'Ada essay', 3); await w.load068('P1'); await w.contact('Tom Ek', 4, 'Behavior', 'the first call'); await w.contact('Ada Byron', 5, 'Behavior', 'for Ada');
  await w.hub('P1'); await w.page.click('#duplicateRosterBtn'); await settle(w.page, 150); await w.hub('P1'); await w.page.click('#deleteRosterBtn'); await w.page.click('#confirmOkBtn'); await settle(w.page, 150);
  await w.load068('P1 (copy)'); await w.contact('Tom Ek', 1, 'Positive news', 'the second call');
  const x = await w.sheet('P1 (copy)', 'Tom Ek');
  eq((x.paper.match(/Some records are not shown here|Calls and messages home are not listed/g) || []).length, 3, 'C1: not ticked: all three are held');
  const t = await w.sheet('P1 (copy)', 'Tom Ek', true);
  ok(t.n === 3 && /1 absence/.test(t.paper) && /Tom essay/.test(t.paper) && /2 contacts/.test(t.paper) && !t.paper.includes(LINE), `C1: ticked: the marks, the work and both calls print (${t.n} ticks, ${short(t.paper)})`);
  ok(!/Ada|first call|second call/.test(t.paper), "C1: no other child's, and not what was said");
  await w.end();
});

/* ── 2. the ticks go off ─────────────────────────────────────────────── */
/* Marco with something held in every source: a list 'Old list' of 'Old class', under an id 006 no longer has, and an entry logged from it */
const HELD = `
  const al = JSON.parse(localStorage.getItem('alc_v1')), mw = JSON.parse(localStorage.getItem('mwt_v1')), es = JSON.parse(localStorage.getItem('pcl_entries_v1'));
  al.data.sections['Old list'] = { rosterName: 'Old class', students: [{ id: 'oldmarco', name: 'Marco Polo' }], days: { [iso(22)]: { a: { oldmarco: 'A' }, l: {} }, [iso(23)]: { a: { oldmarco: 'P' }, l: {} } } };
  mw.data.sections['Old list'] = { rosterName: 'Old class', students: [{ id: 'oldmarco', name: 'Marco Polo' }], assignments: [{ id: 'o1', title: 'Old poster', due: iso(21) }], cells: { o1: { oldmarco: 'M' } } };
  es.push({ id: 'mwt-' + iso(20) + '-Oldclass-oldmarco', student: 'Marco Polo', date: iso(20), method: 'Email', reason: 'Old news', initials: 'TM', outcome: 'the old outcome' });
  localStorage.setItem('alc_v1', JSON.stringify(al)); localStorage.setItem('mwt_v1', JSON.stringify(mw)); localStorage.setItem('pcl_entries_v1', JSON.stringify(es));`;
const HTML = fs.readFileSync(new URL('../../006-class-roster-hub.html', import.meta.url), 'utf8');
async function marco(mutant, extra = HELD, size = { width: 1280, height: 900 }) {
  const page = await prepPage(browser, BASE, size); page.setDefaultTimeout(5000); if (!mutant) page.on('pageerror', e => errors.push(e.message));
  if (mutant) {
    let html = HTML;
    for (const [from, to] of mutant) { if (!html.includes(from)) throw new Error('a mutant\'s text is no longer in the page: ' + from.slice(0, 60)); html = html.replace(from, to); }
    await page.route('**' + FILE, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  }
  await seedWorld(page, PAGE, { extra }); await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 300); await stub(page);
  return page;
}
const allOn = async page => { await pick(page, 'Marco Polo'); await tick(page); await page.check('#snapOutcomes'); await settle(page, 60); return on(page); };
const elsewhere = async (page, f) => { const o = await page.context().newPage(); await o.goto(BASE + '/Tools/board-check/none.html').catch(() => {}); await o.goto(BASE + '/_shared/base.css'); await o.evaluate(f); await settle(page, 250); await o.close(); };
const preview = async page => { await page.click('#snapPreviewBtn'); await page.waitForFunction(() => { const s = document.querySelector('.pk-preview-status'); return s && /^Page \d+ of/.test(s.textContent); }, null, { timeout: 15000 }); };
const SEEN = ["if (snapTicked()) snapTicksOff('The records changed, so the ticks are off. Look again before you print.');", ''];
const KEEP = [["var SNAP = { picked: null, kind: '30d', ticks: {},", "var SNAP = { picked: null, kind: '30d', ticks: JSON.parse(sessionStorage.getItem('t') || '{}'),"], ["    SNAP.picked = null; snapTicksOff('');\n", '    SNAP.picked = null;\n'], ["snapTicksOff('');   // no tick carries over to the next child", ''],
  ["SNAP.seen = '';\n      snapTicksOff('');\n", "SNAP.seen = '';\n"], ['if (t.checked) on[key] = true; else delete on[key];', "if (t.checked) on[key] = true; else delete on[key]; sessionStorage.setItem('t', JSON.stringify(SNAP.ticks));"], SEEN];
const EVENTS = [
  ['a print', [['if (SNAP.tickSpent) snapTickSpend();   // only a print of the snapshot', '// only']], async page => { await print(page); await after(page); }],
  ['a print that never reported back, at the next one', [['if (SNAP.tickSpent) snapTickSpend();   // the last print', '// the last print']], async page => { await print(page); const second = await print(page); return /Old news|Old poster/.test(second); }],
  ["Print in the preview", [['onPrint: snapPrintNow,', 'onPrint: function () { if (snapBuildSheet()) window.print(); },']], async page => { await preview(page); await page.click('.pk-preview-print'); await settle(page, 150); await after(page); }],
  ['another student, and back', [["snapTicksOff('');   // no tick carries over to the next child", ''], SEEN], async page => { await pick(page, 'Ada Lovelace'); await pick(page, 'Marco Polo'); }],
  ['another range, and back', [["snapTicksOff(''); SNAP.seen = '';\n    snapClosePreview();", 'snapClosePreview();'], SEEN], async page => { await page.selectOption('#snapRange', 'all'); await settle(page, 80); await page.selectOption('#snapRange', '30d'); await settle(page, 80); }],
  ['a reload', KEEP, async page => { await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 300); await pick(page, 'Marco Polo'); }],
  ['Back', KEEP, async page => { await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' }); await page.goBack({ waitUntil: 'domcontentloaded' }); await settle(page, 600); await pick(page, 'Marco Polo'); }],
  ['another roster, and back', [["    SNAP.picked = null; snapTicksOff('');\n", '    SNAP.picked = null;\n'], ["snapTicksOff('');   // no tick carries over to the next child", ''], ["SNAP.seen = '';\n      snapTicksOff('');\n", "SNAP.seen = '';\n"], SEEN], async page => { await page.selectOption('#rosterSwitch', 'Period 4 Civics'); await settle(page, 200); await page.selectOption('#rosterSwitch', 'Period 2 Geography'); await settle(page, 200); await pick(page, 'Marco Polo'); }],
  ['attendance changed in another tab', [SEEN], page => elsewhere(page, () => localStorage.setItem('alc_v1', localStorage.getItem('alc_v1').replace('"oldmarco":"A"', '"oldmarco":"T"')))],
  ['missing work changed in another tab', [SEEN], page => elsewhere(page, () => localStorage.setItem('mwt_v1', localStorage.getItem('mwt_v1').replace('Old poster', 'New poster')))],
  ['a contact changed in another tab', [SEEN], page => elsewhere(page, () => localStorage.setItem('pcl_entries_v1', localStorage.getItem('pcl_entries_v1').replace('the old outcome', 'another outcome')))],
  ['a mark past the ten on the screen changed', [[", maxRows: { attendance: 200, contacts: 200 } };", ' };']], page => elsewhere(page, () => { const d = JSON.parse(localStorage.getItem('alc_v1')), q = d.data.sections['Period 2 Geography'], id = q.students.find(x => x.name === 'Marco Polo').id, days = Object.keys(q.days).filter(k => q.days[k].a[id]).sort(), n = days.findIndex(k => q.days[k].a[id] === 'A'); q.days[days[n]].a[id] = 'P'; q.days[days[n - 1]].a[id] = 'A'; localStorage.setItem('alc_v1', JSON.stringify(d)); })],
  ['the projector switched on, and Show here', [["SNAP.seen = '';\n      snapTicksOff('');\n", "SNAP.seen = '';\n"], SEEN], async page => { await elsewhere(page, () => localStorage.setItem('gvb-command-center:settings', JSON.stringify({ projector: true }))); await page.click('#snapShowHereBtn'); await settle(page, 80); }],
  ['the records changed and nobody told the page: Print', [SEEN], async page => { await page.evaluate(() => localStorage.setItem('pcl_entries_v1', localStorage.getItem('pcl_entries_v1').replace('Old news', 'Newer news'))); const p = await print(page); return p !== null; }],
];
for (const [name, mutant, run] of EVENTS) {
  await block('off: ' + name, async () => {
    const page = await marco(null);
    ok(await allOn(page) >= 5, `off: ${name}: all ticks are on before (${await on(page)})`);
    const leak = await run(page);
    eq([leak || false, await on(page)], [false, 0], `off: ${name}: every tick is off`);
    await page.context().close();
    const bad = await marco(mutant); await allOn(bad);
    const leaked = await run(bad);
    ok(leaked || await on(bad) > 0, `off: ${name}: this check sees a page in which it is broken`);
    await bad.context().close();
  });
}
await block('off: what the page says', async () => {
  const page = await marco(null);
  await allOn(page); await print(page); await after(page);
  eq(await page.innerText('#snapStatus'), 'Snapshot of Marco Polo, last 30 days. The ticks were switched off after printing.', 'after a print the status line says so');
  await tick(page, 'contacts');
  eq(await page.innerText('#snapStatus'), 'Snapshot of Marco Polo, last 30 days', 'the next tick takes the sentence away');
  await page.evaluate(() => localStorage.setItem('pcl_entries_v1', localStorage.getItem('pcl_entries_v1').replace('Old news', 'Newer news')));
  await page.click('#snapPreviewBtn'); await settle(page, 200);
  eq([await page.$('dialog.pk-preview') === null, await page.innerText('#snapStatus')], [true, 'Snapshot of Marco Polo, last 30 days. The records changed, so the ticks are off. Look again before you print.'], 'changed under the ticks: no preview, and why');
  await tick(page, 'contacts'); await preview(page);
  await elsewhere(page, () => localStorage.setItem('pcl_entries_v1', localStorage.getItem('pcl_entries_v1').replace('Newer news', 'Newest news')));
  eq([await page.$('dialog.pk-preview') === null, await on(page), await page.textContent('#snapPrintArea')], [true, 0, ''], 'changed under an open preview: it closes, the ticks are off, the sheet is empty');
  await tick(page);
  await elsewhere(page, () => { const d = JSON.parse(localStorage.getItem('pcl_entries_v1')); d.push({ id: 'x', student: 'Ada Lovelace', date: d[0].date, method: 'Email', reason: 'For Ada', initials: '', outcome: '' }); localStorage.setItem('pcl_entries_v1', JSON.stringify(d)); });
  ok(await on(page) === 4, `another child's record changed: these ticks stay (${await on(page)})`);
  await preview(page); await page.click('.pk-preview-close'); await settle(page, 150);
  ok(await on(page) === 4, 'a preview closed without a print leaves the ticks as they were');
  eq(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(k => /tick|snap/i.test(k)).length + (/"include"|"ticks"/.test(JSON.stringify({ ...localStorage })) ? 1 : 0)), 0, 'no tick is stored');
  await page.context().close();
});

/* ── 3. what is ticked is what prints; the states of the card ─────────── */
await block('exactly', async () => {
  const page = await marco(null); await pick(page, 'Marco Polo');
  const OLD = { attendance: 'Old list', missing: 'Old poster', contacts: 'Old news' }, OWN = { attendance: /Period 2 Geography/, missing: /Worksheet/, contacts: /Check-in/ };
  const part = src => page.evaluate(s => document.querySelector(`#snapPrintArea section[data-source="${s}"]`).textContent, src);
  const sheets = async () => { await page.click('#snapPrintBtn'); const out = {}; for (const k of Object.keys(OLD)) out[k] = await part(k); await after(page); return out; };
  const bare = await sheets();
  const numbers = t => t.slice(0, t.includes('DateM') ? t.indexOf('DateM') : t.includes('AssignmentDue') ? t.indexOf('AssignmentDue') : t.length);     // without the rows: how many fit the page may change
  ok(bare.contacts === 'Family contacts' + OFF, `no tick: contacts print the line only (${short(bare.contacts)})`);
  ok(/8 absences/.test(bare.attendance) && /11 assignments/.test(bare.missing), 'no tick: the proved numbers print');
  ['attendance', 'missing'].forEach(k => ok(!bare[k].includes(OLD[k]) && bare[k].includes(LINE) && bare[k].indexOf(LINE) < bare[k].search(/Date|AssignmentDue/) && bare[k].indexOf(LINE) > bare[k].search(/8 absences|11 assignments/), `no tick: ${k}: nothing of the held list, and the line between the numbers and the rows (${short(bare[k])})`));
  for (const k of ['attendance', 'missing']) {
    await tick(page, k); const x = await sheets();
    ok(x[k].includes(OLD[k]) && /Period 2 Geography/.test(x[k]) && OWN[k].test(x[k]) && !x[k].includes(LINE), `${k} ticked: it prints with the rest and the line goes (${short(x[k])})`);
    ok(Object.keys(OLD).filter(y => y !== k).every(y => numbers(x[y]) === numbers(bare[y]) && !x[y].includes(OLD[y])), `${k} ticked: the other sources are as they were`);
  }
  const boxes = page.locator('#snapBody input[data-tick="contacts"]');
  eq(await boxes.count(), 2, 'contacts: one tick for the ones the rule counts, one for the entry of the other class');
  await boxes.nth(1).check(); let x = await sheets();
  ok(x.contacts.includes('Old news') && !OWN.contacts.test(x.contacts) && x.contacts.includes(LINE) && /1 contact(?!s)/.test(x.contacts), `contacts: the second only: that one, and the line for the rest (${short(x.contacts)})`);
  await boxes.nth(0).check(); await boxes.nth(1).check(); x = await sheets();
  ok(/8 contacts/.test(x.contacts) && (x.contacts.includes('Old news') || /\+\d more$/.test(x.contacts)) && !x.contacts.includes(LINE) && !/old outcome|Reached/.test(x.contacts), `contacts: both: all eight (the oldest may be cut under '+N more'), no line, not what was said (${short(x.contacts)})`);
  // what was said: only for what prints, asked again when other contacts are ticked
  await boxes.nth(1).check(); await page.check('#snapOutcomes'); x = await sheets();
  ok(/the old outcome/.test(x.contacts) && !/Reached|monsoon/.test(x.contacts), 'what was said: of the ticked contact only');
  await boxes.nth(1).check(); await page.check('#snapOutcomes'); await boxes.nth(0).check(); await settle(page, 60);
  eq(await page.isChecked('#snapOutcomes'), false, 'what was said is asked again when other contacts are ticked');
  await boxes.nth(0).uncheck(); await boxes.nth(1).uncheck(); await settle(page, 60);
  eq(await page.$('#snapOutcomes') === null, true, 'no contact ticked: no tick for what was said');
  // the keyboard: the focus stays on the tick
  await boxes.nth(1).focus(); await page.keyboard.press('Space'); await settle(page, 60);
  eq(await page.evaluate(() => [document.activeElement.getAttribute('data-tick'), document.activeElement.checked, [...document.querySelectorAll('#snapBody input[data-tick="contacts"]')].indexOf(document.activeElement)]), ['contacts', true, 1], 'the keyboard: Space ticks it and the focus stays there');
  await page.context().close();
});

const base = `const J = k => JSON.parse(localStorage.getItem(k)), W = (k, v) => localStorage.setItem(k, JSON.stringify(v)); const al = J('alc_v1'), mw = J('mwt_v1'), es = J('pcl_entries_v1');
  const list = (n, cls, id, d) => { al.data.sections[n] = { rosterName: cls, students: [{ id, name: 'Marco Polo' }], days: { [iso(d)]: { a: { [id]: 'A' }, l: {} }, [iso(d + 1)]: { a: { [id]: 'T' }, l: {} } } }; };`;
const save = " W('alc_v1', al); W('mwt_v1', mw); W('pcl_entries_v1', es);";
await block('two boxes', async () => {   // proved + two held lists: none, one, both ticked
  const two = base + `const miss = (n, cls, id, t) => { mw.data.sections[n] = { rosterName: cls, students: [{ id, name: 'Marco Polo' }], assignments: [{ id: 'q', title: t, due: iso(26) }], cells: { q: { [id]: 'M' } } }; };
    list('Copy', 'Copy', 'cp', 25); list('Homeroom', 'Period 4 Civics', 'hr', 27); miss('Copy', 'Copy', 'cp', 'Copy poster'); miss('Homeroom', 'Period 4 Civics', 'hr', 'Homeroom poster');` + save;
  const page = await marco(null, two); await pick(page, 'Marco Polo');
  const get = async src => { await page.click('#snapPrintBtn'); const t = await page.evaluate(s => document.querySelector(`#snapPrintArea section[data-source="${s}"]`).textContent, src); await after(page); return t; };
  const WANT = { attendance: [/8 absences/, /Copy1 absence, 1 tardy/, /Homeroom1 absence, 1 tardy/], missing: [/11 assignments/, /Copy1 assignment missing/, /Homeroom1 assignment missing/] };
  for (const k of Object.keys(WANT)) for (const [n, boxes] of [[0, []], [1, [0]], [1, [1]], [2, [0, 1]]]) {
    for (const i of boxes) await page.locator(`#snapBody input[data-tick="${k}"]`).nth(i).check();
    const t = await get(k);
    eq([WANT[k][0].test(t), WANT[k][1].test(t), WANT[k][2].test(t), t.includes(LINE)], [true, boxes.includes(0), boxes.includes(1), n < 2], `two boxes: ${k}, ticked ${JSON.stringify(boxes)}: the proved, what is ticked, and the line while something is left out (${short(t)})`);
  }
  await page.context().close();
});
const STATES = [
  ['contacts-only', 'Marco Polo', '', 1],
  ['one-held', 'Marco Polo', base + "list('Period 2 Geography (copy)', 'Period 2 Geography (copy)', 'cp', 3);" + save, 2],
  ['all-held', 'Marco Polo', HELD, 4],
  ['two-groups', 'Marco Polo', base + "list('Period 2 Geography (copy)', 'Period 2 Geography (copy)', 'cp', 3); list('Homeroom', 'Period 4 Civics', 'hr', 6);" + save, 3],
  ['six-groups', 'Marco Polo', base + "for (let n = 1; n < 7; n++) list('Old list ' + n, 'Class of ' + (2019 + n), 'z' + n, n * 2);" + save, 5],
  ['no-day-marked', 'Ida B Wells', base + "al.data.sections['Old list'] = { rosterName: 'Old class', students: [{ id: 'oi', name: 'Ida B Wells' }], days: { [iso(4)]: { a: { oi: 'A' }, l: {} } } };" + save, 1],
  ['shared-name', 'Sam Lee', '', 1],
  ['nothing', 'Mansa Musa', '', 0],
];
for (const [name, who, extra, ticks] of STATES) {
  await block('state: ' + name, async () => {
    for (const [w, h] of ONLY || SHOTS || name === 'all-held' || name === 'six-groups' ? [[1280, 900], [1024, 768], [360, 800]] : [[360, 800]]) {
      const page = await marco(null, extra || null, { width: w, height: h }); await pick(page, who);
      const t = await body(page);
      eq(await page.locator(TICKS).count(), ticks, `${name}, ${w} px: the number of ticks`);
      ok(!ADVICE.test(t), `${name}: no advice`);
      ok(!/not counted here/.test(t) && !(await page.evaluate(() => [...document.querySelectorAll('#snapBody section')].some(s => s.querySelector('.snap-ask') && /were found under this name|was found under this name/.test(s.textContent)))), `${name}: "nothing was found" never stands over a list`);
      if (name === 'six-groups') ok(/2 more lists are in Attendance\. Open it to see them\./.test(t), 'six groups: four are asked about, two are said');
      await tick(page); if (await page.$('#snapOutcomes')) await page.check('#snapOutcomes'); await settle(page, 60);
      const r = await page.evaluate(() => {
        const de = document.documentElement, card = document.getElementById('snapshotCard'), c = card.getBoundingClientRect(), bad = [];
        card.querySelectorAll('*').forEach(e => { if (!e.offsetParent) return; const b = e.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect(); if (b.width > 0 && (b.right > c.right + 1 || b.left < c.left - 1 || b.right > p.right + 2)) bad.push(e.tagName + '.' + e.className + ' ' + Math.round(b.right) + '>' + Math.round(p.right)); });
        return [de.scrollWidth - de.clientWidth <= 0, bad.slice(0, 4)];
      });
      eq(r, [true, []], `${name}, ${w} px: no sideways scroll, nothing sticks out`);
      if (SHOTS) {
        const f = `${SHOTS}/${name}-${w}`;
        await page.locator('#snapshotCard').screenshot({ path: f + '-ticked.png' });
        await pick(page, 'Zheng He'); await pick(page, who); await page.locator('#snapshotCard').screenshot({ path: f + '.png' });
        if (w === 1280) for (const t2 of [false, true]) { await pick(page, who); if (t2) await tick(page); await page.click('#snapPrintBtn'); await settle(page, 80); fs.writeFileSync(`${f}-sheet${t2 ? '-ticked' : ''}.pdf`, await page.pdf({ preferCSSPageSize: true })); await after(page); }
      }
      await page.context().close();
    }
  });
}

eq(errors, [], 'no page error');
console.log(`${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
