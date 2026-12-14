// smoke-cards.mjs — WG23 on 097 Class Jobs Chart: job packs, job cards, daily rotation, driven in Chromium.
//
//   node Tools/class-jobs-chart/test/smoke-cards.mjs   (npm run test:class-jobs-cards)
//
// Pins: "Add pack" adds a pack's jobs (a second pack skips the title already listed, and a repeat adds nothing);
// a job's "what to do" text is kept after a reload; "Print job cards" is four to a portrait Letter page (nine
// jobs = three pages, in the preview dialog and in Chromium's PDF) with the title, the steps, the number of
// students and "This week: <names>" (and the names go when the box is unticked); a Daily class says "Day" and
// "New day", draws two days running with the second a later school day (a weekend and a calendar holiday are
// skipped), and a weekly class from an older document is still weekly; the page does not scroll sideways at 360 px
// (run it again under DejaVu with FONTCONFIG_FILE for the CI font); axe finds nothing serious. print() is stubbed.
//
// Port 9610. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9610;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/097-class-jobs-chart.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

const NAMES = ['Ava Brook', 'Ben Carter', 'Cruz Diaz', 'Dana Ellis', 'Eli Ford', 'Faye Grant'];
const IDS = NAMES.map((_, i) => 'rid' + (i + 1));
function rosterStore(name = 'Period 3') {
  return [
    ['np_rosters', JSON.stringify({ [name]: NAMES })],
    ['crh_students_v1', JSON.stringify({ version: 1, rosters: { [name]: { meta: {}, students: NAMES.map((n, i) => ({ id: IDS[i], name: n, preferred: '', say: '' })), orphans: [] } } })],
  ];
}
// a 2026-27 calendar with Friday 2026-12-11 marked "No school"
const CALENDAR = JSON.stringify({
  meta: { start: '2026-08-10', end: '2027-06-10' },
  dayTypes: [{ id: 'off', label: 'No school', noSchool: true }],
  days: { '2026-12-11': { types: ['off'] } },
});

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.on('dialog', d => d.accept());
  if (opts.clock) await page.clock.setFixedTime(new Date(opts.clock));
  await page.addInitScript(([pairs]) => {
    window.print = () => {};
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [opts.store || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function press(page, id) { await page.click('#' + id); await settle(page, 80); }
const stored = page => page.evaluate(() => { const r = JSON.parse(localStorage.getItem('cjc_v1')); return r && r.data ? r.data : r; });
const titles = page => page.$$eval('#jobList input[id^="job-t-"]', i => i.map(x => x.value));
async function makeClass(page) {
  await page.selectOption('#rosterPick', 'Period 3'); await settle(page, 120);
  await press(page, 'tab-jobs');
}
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

try {
  console.log('097 Class Jobs Chart: job packs, job cards, daily rotation');

  // ---- packs ----
  {
    const page = await open({ store: rosterStore() });
    await makeClass(page);
    eq((await titles(page)).length, 6, 'a new class starts with the six usual jobs');
    eq(await page.$$eval('#packSelect option', o => o.map(x => x.value)), ['general', 'music', 'pe', 'lab', 'art'], 'five packs to pick from');
    ok(await page.$('#defaultsBtn') === null, '"Add the usual jobs" has become the pack picker');
    await page.selectOption('#packSelect', 'general');
    await press(page, 'addPackBtn');
    const afterGeneral = await titles(page);
    eq(afterGeneral.length, 10, 'General adds its four jobs the class did not have (10 in all)');
    ok(/Added 4 jobs from the General pack\. Already on the list: /.test(await page.$eval('#note', n => n.textContent)), 'the note says what was added and what was already there: ' + await page.$eval('#note', n => n.textContent));
    await press(page, 'addPackBtn');
    eq((await titles(page)).length, 10, 'adding the same pack again adds nothing');
    ok(/already on the list/.test(await page.$eval('#note', n => n.textContent)), 'and says so');
    await page.selectOption('#packSelect', 'music');
    await press(page, 'addPackBtn');
    const afterMusic = await titles(page);
    eq(afterMusic.filter(t => t === 'Librarian').length, 1, 'a second pack skips Librarian, already listed');
    eq(afterMusic.length, 10 + 7, 'Music adds the seven others');
    // a desc arrives with the pack, can be edited, and survives a reload
    const row = afterMusic.indexOf('Stand setter');
    ok((await page.$eval('#job-d-' + row, t => t.value)).length > 20, 'a pack job arrives with its steps in the description box');
    await page.fill('#job-d-0', 'Walk at the front.\nStop at every door.');
    await page.dispatchEvent('#job-d-0', 'change'); await settle(page, 80);
    eq((await stored(page)).classes['Period 3'].jobs[0].desc, 'Walk at the front. Stop at every door.', 'an edited description is stored, on one line');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    await press(page, 'tab-jobs');
    eq(await page.$eval('#job-d-0', t => t.value), 'Walk at the front. Stop at every door.', 'and is still there after a reload');
    ok(await noSideways(page), 'the jobs tab does not scroll sideways');
    await page.context().close();
  }

  // ---- job cards: nine jobs = three pages ----
  {
    const page = await open({ store: rosterStore() });
    await makeClass(page);
    // six usual jobs + seven from Art (Paper passer is already there) = 13; take four off the end
    await page.selectOption('#packSelect', 'art'); await press(page, 'addPackBtn');
    await page.click('#jobList .job-row:last-child button.danger'); await settle(page, 60);
    await page.click('#jobList .job-row:last-child button.danger'); await settle(page, 60);
    await page.click('#jobList .job-row:last-child button.danger'); await settle(page, 60);
    await page.click('#jobList .job-row:last-child button.danger'); await settle(page, 60);
    eq((await titles(page)).length, 9, 'six usual jobs and three Art jobs: nine jobs');
    await press(page, 'tab-chart');
    await press(page, 'newWeekBtn');
    await press(page, 'previewCardsBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 15000 });
    eq(Number(await page.$eval('dialog.pk-preview', d => d.getAttribute('data-pk-pages'))), 3, 'the preview of nine job cards is three pages');
    await page.keyboard.press('Escape'); await settle(page, 150);
    await press(page, 'printCardsBtn');
    eq(pdfPages(await pdfOf(page)), 3, 'Chromium prints the nine cards on three portrait pages');
    const cards = await page.$$eval('#printArea .cjc-card', cs => cs.map(c => ({
      t: c.querySelector('.ct').textContent, s: c.querySelector('.cs').textContent, d: c.querySelector('.cd').textContent,
      w: c.querySelector('.cw') ? c.querySelector('.cw').textContent : null,
      fits: c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1,
    })));
    eq(cards.length, 9, 'one card per job');
    eq(cards[0].t, 'Line leader', 'the first card is the first job');
    ok(cards.every(c => c.fits), 'no card is clipped');
    ok(cards[0].d.length > 20, 'the card carries the steps: ' + cards[0].d);
    eq(cards[0].s, '1 student', 'and the number of students');
    ok(/^This week: \S/.test(cards[0].w || ''), 'and this week’s name: ' + cards[0].w);
    const drawn = (await stored(page)).classes['Period 3'].weeks[0];
    const jobs = (await stored(page)).classes['Period 3'].jobs;
    const students = (await stored(page)).classes['Period 3'].students;
    const nameOf = id => students.find(s => s.id === id).name;
    const first = (drawn.assign[jobs[0].id] || []).map(nameOf).join(', ');
    eq(cards[0].w, 'This week: ' + first, 'the names on the card are the names on the chart');
    await page.uncheck('#cardNames'); await press(page, 'printCardsBtn');
    eq(await page.$$eval('#printArea .cjc-card .cw', x => x.length), 0, 'unticking the box takes the names off the cards');
    await press(page, 'previewCardsBtn');
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 15000 });
    eq(Number(await page.$eval('dialog.pk-preview', d => d.getAttribute('data-pk-pages'))), 3, 'still three pages without the names');
    await page.keyboard.press('Escape');
    await page.context().close();
  }

  // ---- a class with no draw: cards still print ----
  {
    const page = await open({ store: rosterStore() });
    await makeClass(page); await press(page, 'tab-chart');
    await press(page, 'printCardsBtn');
    eq(await page.$$eval('#printArea .cjc-card', x => x.length), 6, 'six usual jobs, six cards, before any draw');
    eq(await page.$$eval('#printArea .cjc-card .cw', x => x.length), 0, 'and no names line when nothing is drawn');
    await page.context().close();
  }

  // ---- daily rotation: two days running, the weekend and a calendar holiday skipped ----
  {
    const page = await open({ store: [...rosterStore(), ['scv_calendar_v1', CALENDAR]], clock: '2026-12-10T12:00:00' });
    await makeClass(page); await press(page, 'tab-chart');
    eq(await page.$eval('#newWeekBtn', b => b.textContent), 'New week', 'a class starts weekly');
    eq(await page.$eval('#weekDateLabel', b => b.textContent), 'Week of', 'with "Week of"');
    await page.selectOption('#cadenceSelect', 'day'); await settle(page, 80);
    eq(await page.$eval('#newWeekBtn', b => b.textContent), 'New day', 'Daily: the button reads "New day"');
    eq(await page.$eval('#weekDateLabel', b => b.textContent), 'Day', 'and the date reads "Day"');
    eq(await page.$eval('#weekDate', i => i.value), '2026-12-10', 'the day is today, a school day');
    await press(page, 'newWeekBtn');
    ok(/^Class Jobs, Thursday, December 10, 2026$/.test(await page.$eval('#chartTitle', h => h.textContent)), 'the first day is drawn: ' + await page.$eval('#chartTitle', h => h.textContent));
    eq(await page.$eval('#weekDate', i => i.value), '2026-12-14', 'next: Friday is a calendar holiday and the weekend is skipped, so Monday');
    await press(page, 'newWeekBtn');
    const c = (await stored(page)).classes['Period 3'];
    eq(c.cadence, 'day', 'the class stores cadence "day"');
    eq(c.weeks.map(w => w.monday), ['2026-12-14', '2026-12-10'], 'two days drawn, newest first, each its own record');
    ok(/Monday, December 14, 2026/.test(await page.$eval('#chartTitle', h => h.textContent)), 'the chart shows the new day');
    await press(page, 'undoBtn');
    eq((await stored(page)).classes['Period 3'].weeks.length, 1, 'Undo takes the last day back');
    await press(page, 'tab-history');
    ok((await page.$$eval('#histWrap th[scope="col"]', t => t.map(x => x.textContent))).includes('12/10'), 'History shows the day');
    await press(page, 'tab-chart');
    await page.selectOption('#cadenceSelect', 'week'); await settle(page, 80);
    eq(await page.$eval('#newWeekBtn', b => b.textContent), 'New week', 'switching back to Weekly says "New week" again');
    eq(await page.$eval('#weekDate', i => i.value), '2026-12-14', 'and the next week is the Monday after the newest');
    ok(!('cadence' in (await stored(page)).classes['Period 3']), 'a weekly class stores no cadence field');
    await page.context().close();
  }

  // ---- no calendar: the next weekday ----
  {
    const page = await open({ store: rosterStore(), clock: '2026-12-11T12:00:00' });
    await makeClass(page); await press(page, 'tab-chart');
    await page.selectOption('#cadenceSelect', 'day'); await settle(page, 80);
    await press(page, 'newWeekBtn');
    eq(await page.$eval('#weekDate', i => i.value), '2026-12-14', 'with no calendar a Friday draw is followed by Monday');
    await page.context().close();
  }

  // ---- an older document (no cadence, no desc) is weekly and loads clean ----
  {
    const old = { v: 1, data: { v: 1, current: 'Old', classes: { Old: { rosterName: '', students: [{ id: 's1', name: 'Ava', rid: null }, { id: 's2', name: 'Ben', rid: null }],
      jobs: [{ id: 'j1', title: 'Line leader', slots: 1, note: '' }], weeks: [{ monday: '2026-11-30', assign: { j1: ['s1'] }, idle: ['s2'], absent: [] }], memory: null } } } };
    const page = await open({ store: [['cjc_v1', JSON.stringify(old)]], clock: '2026-12-03T12:00:00' });
    await press(page, 'tab-chart');
    eq(await page.$eval('#cadenceSelect', s => s.value), 'week', 'an older document is Weekly');
    eq(await page.$eval('#newWeekBtn', b => b.textContent), 'New week', 'with "New week"');
    eq(await page.$eval('#weekDate', i => i.value), '2026-12-07', 'and the Monday after the drawn week');
    await page.context().close();
  }

  // ---- 360 px: nothing scrolls sideways, on the three tabs and with a daily class ----
  {
    const page = await open({ store: rosterStore(), width: 360, height: 740 });
    await makeClass(page);
    await page.selectOption('#packSelect', 'lab'); await press(page, 'addPackBtn');
    ok(await noSideways(page), 'at 360 px the jobs tab does not scroll sideways');
    await press(page, 'tab-chart'); await page.selectOption('#cadenceSelect', 'day'); await press(page, 'newWeekBtn');
    ok(await noSideways(page), 'at 360 px the daily chart does not scroll sideways');
    await press(page, 'tab-history');
    ok(await noSideways(page), 'at 360 px the history tab does not scroll sideways');
    await page.context().close();
  }

  // ---- axe ----
  {
    const page = await open({ store: rosterStore() });
    await makeClass(page);
    await page.selectOption('#packSelect', 'pe'); await press(page, 'addPackBtn');
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe finds nothing serious on the jobs tab with a pack added');
    await press(page, 'tab-chart'); await press(page, 'newWeekBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'nor on the chart with the cards buttons');
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
