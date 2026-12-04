// smoke-class-jobs.mjs — the page of 097 Class Jobs Chart (G27), driven in Chromium.
//
//   node Tools/class-jobs-chart/test/smoke-class-jobs.mjs   (npm run test:class-jobs)
//
// Pins: a class is made from a saved roster with the usual jobs; a student marked "Absent today" in Class
// Roster Hub (crh_flags_v1) is ticked, left out of the draw and named; with 5 here and 4 jobs one sits out
// in turn, and over six weeks nobody holds a job two weeks running and nobody sits out twice before the other
// four have; Undo takes a draw back; tapping two names swaps them; the History tab lists every student by
// week ("Away" for the absent one); a rename in the roster keeps the student's history; a typed class works
// with no roster; the page writes cjc_v1 and nothing else; the wall chart prints on ONE landscape Letter page
// (Chromium's PDF) with 6 jobs and with 20 jobs for 30 students, and Ctrl+P builds it; the job slips are
// eight to a portrait page; names reach the page as text; axe finds nothing serious, light and dark.
// print() is stubbed.
//
// Port 8810. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8810;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/097-class-jobs-chart.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

const SIX = ['Ava Brook', 'Ben Carter', 'Cruz Diaz', 'Dana Ellis', 'Eli Ford', 'Faye Grant'];
function rosterStore(name, names, ids) {
  return [
    ['np_rosters', JSON.stringify({ [name]: names })],
    ['crh_students_v1', JSON.stringify({ version: 1, rosters: { [name]: { meta: {}, students: names.map((n, i) => ({ id: ids[i], name: n, preferred: '', say: '' })), orphans: [] } } })],
  ];
}
const SIX_IDS = SIX.map((_, i) => 'rid' + (i + 1));

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs, absentId]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
    if (absentId && localStorage.getItem('crh_flags_v1') === null) {
      const d = new Date();
      const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('crh_flags_v1', JSON.stringify({ version: 1, flags: { [absentId]: { absent: day } } }));
    }
  }, [!!opts.dark, opts.store || null, opts.absent || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent.trim());
async function press(page, id) { await page.click('#' + id); await settle(page, 80); }
const stored = page => page.evaluate(() => { const r = JSON.parse(localStorage.getItem('cjc_v1')); return r && r.data ? r.data : r; });
const chart = page => page.evaluate(() => ({
  title: document.getElementById('chartTitle').textContent,
  jobs: [...document.querySelectorAll('#jobGrid .job-card')].map(c => [c.querySelector('h4').textContent, [...c.querySelectorAll('.names button')].map(b => b.textContent)]),
  off: [...document.querySelectorAll('#offNames button')].map(b => b.textContent),
  offShown: !document.getElementById('offRow').hidden,
}));

try {
  console.log('097 Class Jobs Chart: roster class, absent, idle turns, six weeks, undo, swap, history, rename, prints, a11y');

  let keysBefore;
  // ---- a class from a roster, with Ben absent today ----
  const page = await open({ store: rosterStore('Period 3', SIX, SIX_IDS), absent: 'rid2' });
  keysBefore = await page.evaluate(() => Object.keys(localStorage).sort());
  ok(await page.$eval('#main', m => m.hidden), 'a first visit shows no tabs until a class is picked');
  await page.selectOption('#rosterPick', 'Period 3'); await settle(page, 120);
  eq(await page.$eval('#classPick', s => s.value), 'Period 3', 'picking a roster makes the class');
  ok(!(await page.$eval('#main', m => m.hidden)), 'and shows the tabs');
  await press(page, 'tab-jobs');
  eq(await page.$$eval('#jobList .job-row input[id^="job-t-"]', i => i.map(x => x.value)),
    ['Line leader', 'Door holder', 'Paper passer', 'Board eraser', 'Supply manager', 'Tech helper'], 'a new class starts with the usual six jobs');
  await page.click('#jobList .job-row:nth-child(6) button.danger'); await settle(page, 60);
  await page.click('#jobList .job-row:nth-child(5) button.danger'); await settle(page, 60);
  ok(/4 jobs, 4 slots for 6 students\. 2 students sit out each week/.test(await text(page, '#slotHint')), 'the slot line counts jobs, slots and students: ' + await text(page, '#slotHint'));
  await press(page, 'tab-chart');
  eq(await page.$$eval('#absentBox input:checked', c => c.map(x => x.parentNode.textContent)), ['Ben Carter (absent today in Class Roster Hub)'], 'Ben, absent today in 006, is ticked');
  eq((await chart(page)).title, 'No week drawn yet', 'no week before New week');

  await press(page, 'newWeekBtn');
  let c = await chart(page);
  ok(/^Class Jobs, week of /.test(c.title), 'New week draws the chart: ' + c.title);
  eq(c.jobs.map(j => j[0]), ['Line leader', 'Door holder', 'Paper passer', 'Board eraser'], 'one card per job');
  ok(c.jobs.every(j => j[1].length === 1), 'every job has one student');
  eq(c.off.length, 1, 'five here, four jobs: one sits out');
  ok(![...c.jobs.flatMap(j => j[1]), ...c.off].includes('Ben Carter'), 'the absent student is on no job and not in the week off');
  const rep = await text(page, '#report');
  ok(/Absent, left out: Ben Carter\./.test(rep) && /Week off in turn: /.test(rep), 'the report names the absent student and who is off: ' + rep);
  eq(await page.evaluate(() => Object.keys(localStorage).sort()), [...keysBefore, 'cjc_v1'].sort(), 'the page writes cjc_v1 and nothing else');

  // ---- Undo ----
  await press(page, 'undoBtn');
  eq((await chart(page)).title, 'No week drawn yet', 'Undo takes the draw back');
  eq((await stored(page)).classes['Period 3'].weeks.length, 0, 'and the stored weeks with it');

  // ---- six weeks ----
  for (let i = 0; i < 6; i++) await press(page, 'newWeekBtn');
  const cls6 = (await stored(page)).classes['Period 3'];
  eq(cls6.weeks.length, 6, 'six weeks drawn, each the Monday after the last');
  const mondays = cls6.weeks.map(w => w.monday).reverse();
  ok(mondays.every((m, i) => !i || (Date.parse(m) - Date.parse(mondays[i - 1])) === 7 * 864e5), 'one week apart: ' + mondays.join(' '));
  const wk = cls6.weeks.slice().reverse();
  let repeats = 0;
  for (let i = 1; i < wk.length; i++) for (const j of Object.keys(wk[i].assign)) if (wk[i].assign[j].some(id => wk[i - 1].assign[j].includes(id))) repeats++;
  eq(repeats, 0, 'over six weeks nobody holds the same job two weeks running');
  const offFirst5 = wk.slice(0, 5).flatMap(w => w.idle);
  eq(new Set(offFirst5).size, 5, 'each of the five here sits out once in the first five weeks');
  const ben = cls6.students.find(s => s.rid === 'rid2').id;
  ok(wk.every(w => w.absent.includes(ben)), 'Ben is away every week (the flag holds today)');

  // ---- swap ----
  c = await chart(page);
  const a = c.jobs[0][1][0], b = c.off[0];
  await page.click('#jobGrid .job-card:first-child .names button'); await settle(page, 50);
  eq(await page.$eval('#jobGrid .job-card:first-child .names button', x => x.getAttribute('aria-pressed')), 'true', 'a tapped name is pressed');
  await page.click('#offNames button'); await settle(page, 60);
  c = await chart(page);
  eq([c.jobs[0][1][0], c.off[0]], [b, a], 'tapping two names swaps them');
  ok((await text(page, '#report')).startsWith('Swapped '), 'and says so');
  const after = (await stored(page)).classes['Period 3'].weeks[0];
  ok(after.idle.length === 1 && after.assign[Object.keys(after.assign)[0]].length === 1, 'the swap is stored');

  // ---- history ----
  await press(page, 'tab-history');
  const hist = await page.evaluate(() => [...document.querySelectorAll('#histWrap tbody tr')].map(tr => [...tr.children].map(x => x.textContent)));
  eq(hist.length, 6, 'History lists every student');
  eq(await page.$$eval('#histWrap thead th', t => t.length), 7, 'with one column per stored week');
  eq(hist.find(r => r[0] === 'Ben Carter').slice(1), ['Away', 'Away', 'Away', 'Away', 'Away', 'Away'], 'Ben is Away each week');
  const cruzBefore = hist.find(r => r[0] === 'Cruz Diaz').slice(1);
  ok(cruzBefore.every(x => x), 'Cruz has a job or a week off each week');
  await page.context().close();

  // ---- a rename in the roster keeps the history: the stored class, opened beside a renamed roster ----
  {
    const renamed = SIX.map(n => n === 'Cruz Diaz' ? 'Cruz Alvarez' : n);
    const p = await open({ store: [...rosterStore('Period 3', renamed, SIX_IDS), ['cjc_v1', JSON.stringify({ v: 1, data: { v: 1, current: 'Period 3', classes: { 'Period 3': cls6 } } })]] });
    await press(p, 'tab-history');
    const h = await p.evaluate(() => [...document.querySelectorAll('#histWrap tbody tr')].map(tr => [...tr.children].map(x => x.textContent)));
    const row = h.find(r => r[0] === 'Cruz Alvarez');
    ok(!!row && !h.some(r => r[0] === 'Cruz Diaz'), 'a rename in the roster shows the new name');
    const cruzOld = cls6.students.find(s => s.rid === 'rid3').id;
    const s2 = await stored(p);
    eq(s2.classes['Period 3'].students.find(s => s.rid === 'rid3').id, cruzOld, 'and keeps the student id');
    ok(row && row.slice(1).join('|') === cls6.weeks.map(w => {
      const js = Object.keys(w.assign).filter(j => w.assign[j].includes(cruzOld)).map(j => cls6.jobs.find(x => x.id === j).title);
      return js.length ? js.join(' + ') : w.idle.includes(cruzOld) ? 'Off' : 'Away';
    }).join('|'), 'and the history');
    await p.context().close();
  }

  // ---- a typed class, no roster ----
  {
    const p = await open();
    await p.selectOption('#rosterPick', { label: 'Type names manually' }); await settle(p, 60);
    ok(!(await p.$eval('#manualBox', m => m.hidden)), 'Type names manually shows the box');
    await p.fill('#manualName', 'Club');
    await p.fill('#manualNames', 'Gus Hale\nIvy Jones\n<img src=x onerror="window.__xss=1">');
    await press(p, 'manualUseBtn');
    eq(await p.$eval('#classPick', s => s.value), 'Club', 'a typed class is made');
    await press(p, 'newWeekBtn');
    const cc = await chart(p);
    const all = cc.jobs.flatMap(j => j[1]);
    ok(cc.jobs.every(j => j[1].length === 1), 'three students, six jobs: every job is filled');
    ok(['Gus Hale', 'Ivy Jones', '<img src=x onerror="window.__xss=1">'].every(n => all.includes(n)), 'and every student has one');
    ok(/More than one job this week/.test(await text(p, '#report')), 'the report says who has two');
    eq([await p.evaluate(() => window.__xss || 0), await p.$$eval('img', i => i.length)], [0, 0], 'a name is text, never markup');
    await p.context().close();
  }

  // ---- prints ----
  {
    const p = await open({ store: rosterStore('Period 3', SIX, SIX_IDS) });
    await p.selectOption('#rosterPick', 'Period 3'); await settle(p, 100);
    await p.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await settle(p, 50);
    eq(await p.$$eval('#printArea .cjc-job', j => j.length), 6, 'Ctrl+P with no week builds the wall chart of six jobs');
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await press(p, 'newWeekBtn');
    await press(p, 'printChartBtn');
    eq(await p.evaluate(() => window.__printCalls), 1, 'Print wall chart prints');
    const names = await p.$$eval('#printArea .cjc-job .n', n => n.map(x => x.textContent));
    ok(names.every(n => n.trim()), 'every job on the chart has its student');
    ok(/^Week of /.test(await p.$eval('#printArea .cjc-sub', s => s.textContent)), 'the chart names its week');
    let pdf = await pdfOf(p);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 792 612]']], 'six jobs: one landscape Letter page');
    await press(p, 'printSlipsBtn');
    eq(await p.$$eval('#printArea .cjc-slip', s => s.length), 6, 'job slips: one per student with a job');
    pdf = await pdfOf(p);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 612 792]']], 'six slips: one portrait page');
    await p.context().close();
  }
  {
    // 30 students, 20 jobs (five of two slots), long notes
    const names = Array.from({ length: 30 }, (_, i) => `Invented Student Number ${i + 1} Longname`);
    const jobs = Array.from({ length: 20 }, (_, i) => ({ id: 'j' + i, title: `Made-up job ${i + 1} with a longer title`, slots: i < 5 ? 2 : 1, note: i % 3 ? '' : 'A made-up note that runs on for a while to wrap.' }));
    const doc = { v: 1, data: { v: 1, current: 'Big', classes: { Big: { rosterName: 'Big', students: [], jobs, weeks: [] } } } };
    const p = await open({ store: [...rosterStore('Big', names, names.map((_, i) => 'b' + i)), ['cjc_v1', JSON.stringify(doc)]] });
    await press(p, 'newWeekBtn');
    const cc = await chart(p);
    eq([cc.jobs.flatMap(j => j[1]).length, cc.off.length], [25, 5], '30 students, 25 slots: 25 jobs and 5 off');
    await press(p, 'printChartBtn');
    const pdf = await pdfOf(p);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 792 612]']], '20 jobs for 30 students: still one landscape Letter page');
    const clipped = await p.evaluate(() => [...document.querySelectorAll('#printArea .cjc-job')].filter(e => e.scrollHeight > e.clientHeight + 1).length);
    eq(clipped, 0, 'and no card is clipped');
    await press(p, 'printSlipsBtn');
    eq(pdfPages(await pdfOf(p)), 4, '25 slips: four portrait pages of eight');
    await p.context().close();
  }

  // ---- axe, light and dark, with a week drawn ----
  for (const dark of [false, true]) {
    const p = await open({ dark, store: rosterStore('Period 3', SIX, SIX_IDS), absent: 'rid2' });
    await p.selectOption('#rosterPick', 'Period 3'); await settle(p, 100);
    await press(p, 'newWeekBtn');
    let v = await a11yScan(p, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious on the chart (${dark ? 'dark' : 'light'})`);
    await press(p, 'tab-jobs');
    v = await a11yScan(p, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on the jobs tab (${dark ? 'dark' : 'light'})`);
    await press(p, 'tab-history');
    v = await a11yScan(p, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on the history tab (${dark ? 'dark' : 'light'})`);
    await p.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
