// smoke-snapshot-tools.mjs — Class Roster Hub's Student snapshot card, the fold 'From other tools' (WG01 part c): points (008), hall passes
// (001), reading (033), awards (042) and fitness (060) for one student, printed only when ticked.
//
//   node Tools/class-roster-hub/test/smoke-snapshot-tools.mjs      (npm run test:snapshot-fold)
//   SNAP_SHOTS=<folder> node ...                                   also saves pictures of the card and the sheets
//
//   the closed fold, one tick each, nothing on paper without it; what is ticked, in its short form; ticks off after a print, on the next
//   student, on other dates, when a record changes in another tab, in projector mode; two namesakes; one page with everything ticked and
//   long names; nothing sticks out at 360 to 1920 px; axe in both themes; nothing stored; and copies of the page in which a rule is broken.
// Every name is invented. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { seedWorld } from './_snapshot-seed.mjs';

const PORT = 11730, BASE = `http://127.0.0.1:${PORT}`, PAGE = BASE + '/Tools/006-class-roster-hub.html', SHOTS = process.env.SNAP_SHOTS || '';
let passed = 0, failed = 0, quiet = false;
const ok = (v, label) => { if (v) { passed++; return true; } failed++; if (!quiet) console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch(), errors = [];
console.log('Class Roster Hub: Student snapshot, from other tools');
const LABELS = ['Points', 'Hall passes', 'Reading log', 'Awards', 'Fitness results'], SECRET = /Nurse|PRIVATE|Secret Book|helped/, LONG = 'Wolfeschlegelsteinhausenbergerdorff-Featherstonehaugh the Younger';

/* The five tools' stores for Marco Polo (his alone), Sam Lee (a namesake in the other class) and a long name. */
const fill = (page, longName) => page.evaluate(({ longName }) => {
  const iso = n => { const d = new Date(); d.setDate(d.getDate() - n); return StudentFlags.dayKey(d); }, ms = n => { const d = new Date(); d.setHours(10, 0, 0, 0); d.setDate(d.getDate() - n); return d.getTime(); }, put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const recs = JSON.parse(localStorage.getItem('crh_students_v1')).rosters, P = 'Period 2 Geography', C = 'Period 4 Civics', names = r => recs[r].students.map(s => s.name), ids = r => Object.fromEntries(recs[r].students.map(s => [s.id, s.name])), long = longName ? 'A very long title that somebody typed for this one award, in full ' : '';
  const day = (r, n, p) => ({ date: new Date(ms(n)).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }), iso: iso(n), rows: names(r).map(x => ({ name: x, points: p, pos: p, neg: 0, goal: null, notes: [{ label: 'Kindness', delta: 1, note: 'PRIVATE' }] })) });
  put('behavior-points-tracker-sections', { current: P, sets: { [P]: { name: P, namesText: names(P).join('\n'), rosterName: P, idNames: ids(P), history: Array.from({ length: 17 }, (_, i) => day(P, i + 1, 2)), points: { 'Marco Polo': 3 }, posCount: { 'Marco Polo': 3 }, negCount: {}, log: [] }, [C]: { name: C, namesText: names(C).join('\n'), rosterName: C, idNames: ids(C), history: [day(C, 3, 7)], points: {}, posCount: {}, negCount: {}, log: [] } } });
  const pass = (n, d, m) => ({ date: '', dateMs: ms(d), rows: [{ name: n, destLabel: 'Nurse', outMs: ms(d), durationMin: m, note: 'PRIVATE' }] });
  put('hall-pass-log-sections', { current: P, sets: { [P]: { name: P, namesText: names(P).join('\n'), rosterName: P, idNames: ids(P), outNow: [], log: [], destinations: [], history: [2, 4, 6, 8, 10, 12].map(d => pass('Marco Polo', d, 7)).concat(pass('Sam Lee', 3, 5)) } } });
  put('sslt_sections_v1', { [P]: { roster: names(P), rosterName: P, idNames: ids(P), finished: { 'Marco Polo': ['secret book'] }, logs: { 'Marco Polo': [1, 2, 3].map(d => ({ id: 'r' + d, date: iso(d), book: 'Secret Book', pagesTo: 5, minutes: 20 })) } } });
  put('gvb-certificate-maker:awards', [1, 2, 3, 4, 5].map(d => ({ id: 'a' + d, name: 'Marco Polo', title: long + 'Award ' + d, reason: 'helped', iso: iso(d) })));
  put('fsat_tracker_v1', { v: 2, current: P, classes: { [P]: { roster: names(P), events: [1, 2, 3, 4, 5, 6, 7].map(i => ({ id: 'e' + i, name: long + 'Test ' + i, type: 'count' })), results: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(i => ['Marco Polo|e' + i, String(i)])), post: { 'Marco Polo|e1': '99' } } } });
  if (longName) {      // the same records under a name of 60 letters
    ['np_rosters', 'crh_students_v1', 'behavior-points-tracker-sections', 'hall-pass-log-sections', 'sslt_sections_v1', 'gvb-certificate-maker:awards', 'fsat_tracker_v1', 'alc_v1', 'mwt_v1', 'pcl_entries_v1', 'pcl_idnames_v1', 'pcl_roster_v1'].forEach(k => { const t = localStorage.getItem(k); if (t) localStorage.setItem(k, t.split('Marco Polo').join(longName)); });
  }
}, { longName });
const open = async (o = {}) => {
  const page = await prepPage(browser, BASE, { width: o.width || 1280, height: 900 }); page.setDefaultTimeout(5000); page.on('pageerror', e => errors.push(e.message));
  if (o.break) for (const [file, a, b] of o.break) await page.route('**/' + file, async r => { const t = await (await r.fetch()).text(); if (t.split(a).length !== 2) throw new Error('mutant text: ' + a); await r.fulfill({ body: t.replace(a, () => b), contentType: /html$/.test(file) ? 'text/html' : 'text/javascript' }); });
  await seedWorld(page, PAGE); await fill(page, o.long || ''); await page.reload({ waitUntil: 'domcontentloaded' }); await settle(page, 300);
  await page.selectOption('#rosterSwitch', 'Period 2 Geography').catch(() => {}); await settle(page, 80);
  await page.evaluate(() => { window.__s = []; window.print = () => { window.__s.push([...document.querySelectorAll('#snapPrintArea section')].map(s => ({ h: s.querySelector('h3').textContent, t: [...s.querySelectorAll('h3, p, dt, dd, th, td')].map(e => e.textContent).join(' ') }))); }; });
  return page;
};
const pick = async (page, name) => { await page.selectOption('#snapStudent', { label: name }); await settle(page, 80); }, body = page => page.innerText('#snapBody'), unfold = page => page.evaluate(() => { document.querySelector('.snap-fold').open = true; });
const F = '#snapBody .snap-fold input[data-tick]', on = page => page.$$eval('#snapBody input', i => i.filter(x => x.checked).length), tick = async (page, i) => { await page.locator(F).nth(i).click(); await settle(page, 60); };
const print = async page => { await page.click('#snapPrintBtn'); await settle(page, 80); return page.evaluate(() => window.__s.pop() || null); }, after = async page => { await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 60); };
const heads = s => (s || []).map(x => x.h), FOUR = ['Attendance', 'Missing work', 'Family contacts'];
/* One PDF of a sheet: pdf() fires afterprint, which clears the sheet, so a second one would be blank. -> how many pages; 99 when it carries no font (a blank page) */
const pages = async (page, name) => { const b = await page.pdf({ preferCSSPageSize: true, printBackground: true, ...(SHOTS ? { path: `${SHOTS}/${name}.pdf` } : {}) }), t = b.toString('latin1'); return /\/Font\b/.test(t) ? (t.match(/\/Type\s*\/Page[^s]/g) || []).length : 99; };

/* Everything the teacher does with the fold. Run again on broken copies of the page. */
async function story(o = {}) {
  const page = await open(o), before = await page.evaluate(() => JSON.stringify(localStorage));
  await pick(page, 'Marco Polo');
  ok(await page.evaluate(() => !document.querySelector('.snap-fold').open), 'the fold is closed');
  ok(/From other tools Points: 34 · Hall passes: 6 · Reading log: 3 entries · Awards: 5 · Fitness results: 7 tests/.test((await page.innerText('.snap-fold summary')).replace(/\s+/g, ' ')), 'and names what was found: ' + await page.innerText('.snap-fold summary'));
  ok(await page.evaluate(() => { const l = document.querySelector('#snapBody [data-source="contacts"]'); return !!(l.compareDocumentPosition(document.querySelector('.snap-fold')) & 4); }), 'it stands after the family contacts');
  await unfold(page);
  eq(await page.$$eval(F, i => i.map(x => [x.checked, x.closest('label').textContent.trim()])), Array(5).fill([false, 'Print this too']), 'five sources, one tick each, all off');
  ok(!SECRET.test(await body(page)), 'no destination, note, reason or book title on the screen');
  let s = await print(page); eq(heads(s), FOUR, 'no tick: nothing of the five on paper'); await after(page);
  for (let i = 0; i < 5; i++) {
    await tick(page, i); ok(await page.evaluate(() => document.querySelector('.snap-fold').open), 'a tick leaves the fold open');
    ok((await page.innerText('.snap-fold summary')).includes('Ticked to print: ' + LABELS[i]), 'the fold says what is ticked');
    s = await print(page); eq(heads(s), FOUR.concat(LABELS[i]), 'ticked: ' + LABELS[i] + ' alone'); ok(s && !SECRET.test(JSON.stringify(s)), LABELS[i] + ': nothing private on paper');
    await after(page); eq(await on(page), 0, 'the tick is off after the print'); await unfold(page);
  }
  for (let i = 0; i < 5; i++) await tick(page, i);
  s = await print(page); const t = Object.fromEntries((s || []).map(x => [x.h, x.t.replace(/\s+/g, ' ')]));
  ok(/^Points Points with a date in this range 34 Points that are not filed under a date yet are not in this number\.$/.test(t.Points || ''), 'paper, points: ' + t.Points); ok(/^Hall passes Hall passes 6 Minutes in all 42$/.test(t['Hall passes'] || ''), 'paper, hall passes: ' + t['Hall passes']); ok(/Reading entries 3 Minutes in all 60 Books finished, all dates 1/.test(t['Reading log'] || ''), 'paper, reading: ' + t['Reading log']);
  ok(/Award 1.*Award 2.*Award 3 \+2 more$/.test(t.Awards || '') && !/Award 4/.test(t.Awards), 'paper, awards: ' + t.Awards); ok(/Test 1 99.*Test 5 5 \+2 more Results are kept without dates\.$/.test(t['Fitness results'] || ''), 'paper, fitness: ' + t['Fitness results']);
  if (!o.break) { const n = await pages(page, 'sheet-all-ticked'); ok(n <= 2, 'two pages at most with everything ticked: ' + n); }
  await after(page); eq(await on(page), 0, 'every tick is off after the print'); await unfold(page);
  // what puts the ticks off
  await tick(page, 0); await pick(page, 'Sam Lee'); ok(await page.evaluate(() => !document.querySelector('.snap-fold').open), 'the next student: the fold is closed'); await pick(page, 'Marco Polo'); eq(await on(page), 0, 'the next student: no tick is left');
  await unfold(page); await tick(page, 1); await page.selectOption('#snapRange', 'year'); await settle(page, 80); eq(await on(page), 0, 'other dates: no tick is left'); await page.selectOption('#snapRange', '30d'); await settle(page, 80);
  for (const [i, k, a, b] of [[0, 'behavior-points-tracker-sections', '"points":{"Marco Polo":3}', '"points":{"Marco Polo":4}'], [1, 'hall-pass-log-sections', '"durationMin":7', '"durationMin":8'], [2, 'sslt_sections_v1', '"minutes":20', '"minutes":21'], [3, 'gvb-certificate-maker:awards', 'Award 1', 'Award X'], [4, 'fsat_tracker_v1', '"99"', '"98"']]) {
    const set = (x, y) => page.evaluate(([k, x, y]) => { const v = localStorage.getItem(k).replace(x, y); localStorage.setItem(k, v); window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: v })); }, [k, x, y]);
    await unfold(page); await tick(page, i); await set(a, b); await settle(page, 100); eq([await on(page), /The records changed/.test(await page.innerText('#snapStatus'))], [0, true], k + ' changed in another tab: the ticks are off and the card says why'); await set(b, a); await settle(page, 80);
  }
  const proj = v => page.evaluate(v => { localStorage.setItem('gvb-command-center:settings', JSON.stringify({ projector: v })); window.dispatchEvent(new StorageEvent('storage', { key: 'gvb-command-center:settings' })); if (!v) localStorage.removeItem('gvb-command-center:settings'); }, v);
  await unfold(page); await tick(page, 0); await proj(true); await settle(page, 80); eq([await page.$$eval('.snap-fold', x => x.length), await body(page)], [0, ''], 'projector mode: the fold is gone too'); await proj(false); await settle(page, 80); eq(await on(page), 0, 'and no tick comes back');
  // two children of one name
  await pick(page, 'Sam Lee'); await unfold(page); const b = await body(page);
  ok(/These may be about another student\./.test(b) && /Points on 17 days for Sam Lee under Period 2 Geography/.test(b) && /Points on 1 day for Sam Lee under Period 4 Civics/.test(b) && /These are about Sam Lee\. Print them too\./.test(b), 'a namesake: each list with its own question');
  ok(/Nothing was found under this name for these dates in: Reading log, Awards and Fitness results\./.test(b), 'one line names the tools where nothing was found');
  await tick(page, 0); s = await print(page); ok(/Points 34 Some records are not shown here/.test(((s || []).find(x => x.h === 'Points') || { t: '' }).t.replace(/\s+/g, ' ')), 'one of two ticked: that one, and the sheet says that more is not shown'); await after(page);
  eq(await page.evaluate(() => JSON.stringify(localStorage)), before, 'nothing was stored'); ok(!/Marco|Sam/.test(page.url() + await page.title()), 'no name in the address or the title');
  await page.context().close();
}
try { await story(); } catch (e) { failed++; console.log('  FAIL threw: ' + String(e.message).split('\n')[0]); }

/* What is ticked in the fold takes no row from the rest: the attendance rows are the same with nothing ticked and with everything ticked, on two pages at most. */
async function manyMarks(o = {}) {
  const page = await open(o); await pick(page, 'Marco Polo');
  await page.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('alc_v1')), s = Object.values((v.data || v).sections).find(x => x.students.some(y => y.name === 'Marco Polo')), id = s.students.find(y => y.name === 'Marco Polo').id;
    for (let i = 1; i < 28; i++) { const x = new Date(); x.setDate(x.getDate() - i); const k = StudentFlags.dayKey(x); s.days[k] = s.days[k] || { a: {}, l: {} }; s.days[k].a[id] = 'ATE'[i % 3]; }
    localStorage.setItem('alc_v1', JSON.stringify(v)); window.dispatchEvent(new StorageEvent('storage', { key: 'alc_v1' }));
  });
  await settle(page, 80);
  const rows = () => page.$$eval('#snapPrintArea section', x => x.filter(s => ['attendance', 'missing', 'contacts'].includes(s.dataset.source)).map(s => s.querySelectorAll('.snap-table > tbody > tr').length));
  const contacts = async () => { await page.locator('#snapBody input[data-tick="contacts"]').first().click(); await settle(page, 60); };
  await contacts(); await print(page); const base = await rows(); await after(page);
  await contacts(); await unfold(page); for (let i = 0; i < 5; i++) await tick(page, i); await print(page);
  ok(base[0] >= 8, 'a child with many marks: ' + base); eq(await rows(), base, 'everything ticked: no table loses a row it has without the ticks');
  const n = await pages(page, 'sheet-many-marks'); ok(n <= 2, 'and it takes two pages at most: ' + n); await page.context().close();
}
await manyMarks();

/* The look: long names, every width, both themes. */
for (const width of [360, 1024, 1280, 1920]) {
  const page = await open({ width, long: LONG }); await pick(page, LONG); await unfold(page); await settle(page, 80);
  const over = await page.evaluate(() => { const card = document.getElementById('snapshotCard').getBoundingClientRect(), bad = [], w = document.createTreeWalker(document.getElementById('snapBody'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) if (q.width && (q.left < card.left - 0.5 || q.right > card.right + 0.5)) { bad.push(n.textContent.slice(0, 40)); break; }
    const cell = n.parentElement.closest('td, th, dd, dt, label'); if (cell) { const c = cell.getBoundingClientRect(); for (const q of r.getClientRects()) if (q.right > c.right + 1 || q.left < c.left - 1) { bad.push('cell: ' + n.textContent.slice(0, 40)); break; } } } return { bad, page: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  eq(over, { bad: [], page: 0 }, `${width} px, a long name: every text inside its box, the page does not scroll sideways`);
  if (SHOTS) await page.locator('#snapshotCard').screenshot({ path: `${SHOTS}/card-long-${width}.png` });
  if (width === 1280) {
    for (const theme of ['light', 'dark']) { await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme); await settle(page, 80); const v = await a11yScan(page); ok(!(v || []).length, `axe, ${theme}: ${JSON.stringify(v).slice(0, 300)}`); }
    for (let i = 0; i < 5; i++) await tick(page, i); await page.locator('#snapBody input[data-tick="contacts"]').first().click(); await settle(page, 60); await page.click('#snapPrintBtn'); await settle(page, 80); ok(await page.evaluate(() => { const l = [...document.querySelectorAll('#snapPrintArea *')].filter(e => !e.childElementCount && e.textContent.trim()); return l.length > 30 && l.every(e => parseFloat(getComputedStyle(e).fontSize) >= 11.9); }), 'nothing on the longest sheet is under 9 pt');
    const n = await pages(page, 'sheet-longest'); ok(n <= 2, 'the longest sheet, everything ticked: at most two pages: ' + n);
  }
  await page.context().close();
}

/* Broken copies: the story has to fail on each. */
const base = [passed, failed];
for (const [name, ...m] of [
  ['a change in 008 is not heard', ['006-class-roster-hub.html', "'behavior-points-tracker-sections', 'hall-pass-log-sections', 'sslt_sections_v1'", "'hall-pass-log-sections', 'sslt_sections_v1'"]],
  ['the fold stays open for the next student', ['006-class-roster-hub.html', "snapEls.snapBody.textContent = '';   // nor an open fold", '']],
  ['a tick closes the fold', ['snapshot-view.js', '.open = !!was && was.open;', ';']],
  ['the rest loses rows to what is ticked', ['006-class-roster-hub.html', 'build(tt, false, more && !all);', 'build(tt);']],
  ['the fold is open at first', ['snapshot-view.js', '.open = !!was && was.open;', '.open = true;']],
  ['prints unasked', ['snapshot-tools.js', 'if (res.asked !== true || !(res.included > 0)) return;', ''], ['student-snapshot.js', "if (sheet ? i < MAX_GROUPS && ticked(ctx, source, g.key) : g.counted)", 'if (g.counted)']]
]) {
  quiet = true; const f0 = failed; try { await (/loses rows/.test(name) ? manyMarks : story)({ break: m }); } catch (e) { failed++; } const died = failed > f0; quiet = false; [passed, failed] = base; if (died) base[0] = ++passed; else { base[1] = ++failed; console.log('  FAIL broken copy survived: ' + name); }
}
eq(errors, [], 'no page error');
await browser.close(); server.close();
console.log(`smoke-snapshot-tools: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
