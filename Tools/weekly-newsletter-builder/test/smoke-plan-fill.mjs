// smoke-plan-fill.mjs — 108 Weekly Newsletter Builder's "Fill from my plans" and its QR code (WG08), driven in Chromium.
//
//   node Tools/weekly-newsletter-builder/test/smoke-plan-fill.mjs   (npm run test:newsletter-plans)
//
// Pins: a seeded 119 week fills This week and Homework (a topic, else the first activity; the class named like
// the issue's); with no 119 week the 107 days of that week do; a seeded 124 section gives a count line in
// Reminders and no student's name is anywhere (page, saved issue, copy); a 043 trip within 21 days gives a
// Reminders line with its slip due date and one outside does not; the four keys it reads are byte for byte as
// they were; a section with words is replaced only after a confirm; the ticks leave their sections alone; the
// class-page link draws a QR code in the pane and on the sheet that jsQR reads back, at least 2.5 cm across,
// captioned "Class page", a bad link draws none and says why, a refusal from QrDraw.plan draws none and shows its
// reason, and a usual issue is the same one page, with the same preview count, with and without the code;
// the new cards and the footer keep every box inside its container at 1280, 1920, 1024 and 360 px (no sideways
// scroll at 360); axe finds nothing serious, light and dark. print() is stubbed.
//
// The one-page and fit checks are layout assertions: run this under DejaVu too (FONTCONFIG_FILE), which is all
// GitHub's runner has. Port 9754. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan, readQr } from '../../board-check/harness.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 9754;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/108-weekly-newsletter.html`;
const KEY = 'wnb:issues';
const JSQR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '_shared', 'vendor', 'jsqr', 'jsqr.js');

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const env = data => JSON.stringify({ v: 1, data });

const SECTIONS = ['week', 'coming', 'reminders', 'homework', 'shoutouts', 'contact'];
const HEADS = ['This week', 'Coming up', 'Reminders', 'Homework', 'Shout-outs', 'Contact'];
const issue = (bodies = [], extra = {}) => ({
  week: '2026-09-14', title: 'Room 12 News', className: '7th Grade Science', teacher: 'Ms. Rivera',
  sections: SECTIONS.map((id, i) => ({ id, heading: HEADS[i], on: true, body: bodies[i] || '' })), ...extra,
});
const docOf = (...issues) => JSON.stringify({ v: 1, current: issues[issues.length - 1].week, issues: Object.fromEntries(issues.map(x => [x.week, x])), template: null });

// 119: two classes; the week of 14 Sep has a topic, a second day with activities only, a homework-only day.
const GRID = env({
  rows: [{ id: 'r1', name: '7th Grade Science', course: '' }, { id: 'r2', name: 'Period 6 Art', course: '' }],
  weeks: { '2026-09-14': { cells: {
    r1: { 1: { topic: 'Cell parts', homework: 'Finish page 4' }, 2: { activities: '- Microscope safety (10 min)\n- Slides' }, 4: { homework: 'Study the vocabulary' } },
    r2: { 1: { topic: 'Perspective drawing', homework: 'Sketch your desk' } },
  } } },
});
// 107: only the week of 14 Sep has days.
const AGENDA = env({ current: '2026-09-14', days: {
  '2026-09-14': { objective: 'Cells are alive', homework: 'Read page 40', agenda: [{ t: 'Warm up' }] },
  '2026-09-17': { homework: 'Lab report' },
  '2026-10-05': { objective: 'Another week', homework: 'Not this one' },
}, defaults: { className: '' } });
// 124: two students are missing the Lab due Thursday, one is missing a quiz due the week after.
const MWT = env({ v: 1, current: '7th Grade Science', sections: {
  '7th Grade Science': { rosterName: '', students: [{ id: 'a', name: 'Zelda Quillfeather' }, { id: 'b', name: 'Orson Valebrook' }],
    assignments: [{ id: 'x', title: 'Cell Lab', due: '2026-09-17' }, { id: 'y', title: 'Unit Quiz', due: '2026-09-24' }],
    cells: { x: { a: 'M', b: 'M' }, y: { a: 'M' } } },
} });
// 043: one trip nine days out, one that is months away.
const TRIP_LIST = JSON.stringify(['Museum trip', 'Spring trip']);
const TRIP_A = JSON.stringify({ destination: 'the science museum', tripStartDate: '2026-09-25', tripEndDate: '2026-09-25', dueDate: '2026-09-18', studentName: 'Zelda Quillfeather', batchNames: 'Zelda Quillfeather\nOrson Valebrook', collected: { 'Zelda Quillfeather': true }, chaperoneName: 'Mr. Hidden' });
const TRIP_B = JSON.stringify({ destination: 'the capital', tripStartDate: '2027-04-02', tripEndDate: '2027-04-02', dueDate: '2027-03-20' });
const SEED_ALL = [['lesson-week-grid', GRID], ['daily-agenda', AGENDA], ['mwt_v1', MWT], ['gvb-field-trip:list', TRIP_LIST],
  ['gvb-field-trip:data:Museum trip', TRIP_A], ['gvb-field-trip:data:Spring trip', TRIP_B], [KEY, docOf(issue())]];
const READ_KEYS = ['lesson-week-grid', 'daily-agenda', 'mwt_v1', 'gvb-field-trip:list', 'gvb-field-trip:data:Museum trip', 'gvb-field-trip:data:Spring trip'];
const NAMES = ['Zelda', 'Quillfeather', 'Orson', 'Valebrook', 'Mr. Hidden'];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.__dialogs = [];
  page.__answer = true;
  page.on('dialog', d => { page.__dialogs.push(d.message()); (page.__answer ? d.accept() : d.dismiss()); });
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true }); } catch (e) { /* ignore */ }
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}
const body = (page, id) => page.$eval(`.sec[data-id="${id}"] textarea`, t => t.value);
const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);
const snapshot = page => page.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), READ_KEYS);
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const fill = async page => { await page.click('#planFillBtn'); await settle(page, 150); };
const previewPages = async page => {
  await page.click('#previewBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
  const n = await page.$eval('dialog.pk-preview', d => Number(d.getAttribute('data-pk-pages')));
  await page.keyboard.press('Escape'); await settle(page, 100);
  return n;
};
const QR = 'https://class.example.org/room12';

/* Every element in `scope` lies inside `scope` and none of its text runs past its own box. */
const contained = (page, scope) => page.evaluate(sel => {
  const bad = [];
  for (const root of document.querySelectorAll(sel)) {
    const r = root.getBoundingClientRect();
    for (const e of root.querySelectorAll('*')) {
      const b = e.getBoundingClientRect();
      if (!b.width && !b.height) continue;
      if (e.closest('[hidden]')) continue;
      if (b.left < r.left - 1 || b.right > r.right + 1) bad.push((e.id || e.className || e.tagName) + ' outside ' + (root.id || root.className));
      if (e.children.length === 0 && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') bad.push((e.id || e.tagName) + ' text clipped');
    }
  }
  return bad;
}, scope);

try {
  console.log('108 Weekly Newsletter Builder: fill from my plans, the QR code');

  // ---- 119 fills This week and Homework; 124 and 043 fill Reminders; nothing they read changes ----
  {
    const page = await open({ store: SEED_ALL });
    const before = await snapshot(page);
    await fill(page);
    eq(await body(page, 'week'), 'Mon: Cell parts\nTue: Microscope safety (10 min)', 'This week: a topic, else the first activity, for the class named like the issue');
    eq(await body(page, 'homework'), 'Mon: Finish page 4\nThu: Study the vocabulary', 'Homework: a line a day, days with none left out');
    const rem = await body(page, 'reminders');
    ok(rem.startsWith('2 assignments are still missing across the class. Please check in with your student.'), 'Reminders: the count line (' + rem.slice(0, 60) + ')');
    ok(rem.includes('Fri, Sep 25: Field trip to the science museum (permission slip due Sep 18)'), 'Reminders: the trip, with its slip due date');
    ok(!rem.includes('capital'), 'a trip months away is not listed');
    ok(!rem.includes('Unit Quiz') && !rem.includes('Cell Lab'), 'no assignment title is named');
    eq(await snapshot(page), before, '119, 107, 124 and 043 are byte for byte as they were');
    const text = await page.evaluate(() => document.body.innerText + document.getElementById('printArea').textContent);
    const saved = await stored(page);
    ok(!NAMES.some(n => text.includes(n) || saved.includes(n)), 'no student or chaperone name is in the page, the sheet or the saved issue');
    await page.click('#copyBtn'); await settle(page, 100);
    const copied = await page.evaluate(() => window.__copied);
    ok(copied && copied.includes('Mon: Cell parts') && !NAMES.some(n => copied.includes(n)), 'the copied text has the lines and no name');
    ok((await page.textContent('#planMsg')).startsWith('Filled This week, Homework, Reminders'), 'it says what it filled (' + await page.textContent('#planMsg') + ')');
    eq(page.__dialogs, [], 'no confirm was needed for empty sections');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the class that is named picks the row; a second class picks its own ----
  {
    const art = issue([], { className: 'Period 6 Art' });
    const page = await open({ store: [['lesson-week-grid', GRID], [KEY, docOf(art)]] });
    await fill(page);
    eq(await body(page, 'week'), 'Mon: Perspective drawing', 'the class named like the issue’s picks its own row of 119');
    await page.context().close();
  }

  // ---- 107 stands in when 119 has nothing that week ----
  {
    const page = await open({ store: [['daily-agenda', AGENDA], [KEY, docOf(issue())]] });
    await fill(page);
    eq(await body(page, 'week'), 'Mon: Cells are alive', 'with no 119 week, This week comes from 107’s objective');
    eq(await body(page, 'homework'), 'Mon: Read page 40\nThu: Lab report', 'and Homework from 107’s homework, only that week’s days');
    ok((await page.textContent('#planMsg')).includes('Daily Agenda'), 'and the message names the Daily Agenda');
    await page.context().close();
  }

  // ---- nothing to read: says so, changes nothing, stores nothing ----
  {
    const page = await open({ store: [[KEY, docOf(issue(['kept', '', '', '', '', '']))]] });
    const before = await stored(page);
    await fill(page);
    ok((await page.textContent('#planMsg')).startsWith('Nothing was filled'), 'with no plans it says nothing was filled (' + await page.textContent('#planMsg') + ')');
    eq([await stored(page), await body(page, 'week')], [before, 'kept'], 'and changes nothing');
    eq(page.__dialogs, [], 'and asks nothing');
    await page.context().close();
  }

  // ---- a section with words is replaced only after a confirm ----
  {
    const page = await open({ store: [['lesson-week-grid', GRID], [KEY, docOf(issue(['My own words', '', '', '', '', '']))]] });
    page.__answer = false;
    await fill(page);
    eq(await body(page, 'week'), 'My own words', 'a refused confirm keeps This week as it was');
    eq(await body(page, 'homework'), '', 'and fills nothing else');
    ok(page.__dialogs.length === 1 && page.__dialogs[0].includes('This week'), 'the confirm names the section (' + page.__dialogs[0] + ')');
    eq(await page.textContent('#planMsg'), 'Kept the sections as they were.', 'and says it kept them');
    page.__answer = true;
    await fill(page);
    eq(await body(page, 'week'), 'Mon: Cell parts\nTue: Microscope safety (10 min)', 'an accepted confirm replaces it');
    const n = page.__dialogs.length;
    await fill(page);
    eq(page.__dialogs.length, n, 'filling the same lines again asks nothing');
    await page.context().close();
  }

  // ---- the ticks ----
  {
    const page = await open({ store: SEED_ALL });
    await page.uncheck('#tickWeek'); await page.uncheck('#tickHomework'); await page.uncheck('#tickMissing');
    await fill(page);
    eq([await body(page, 'week'), await body(page, 'homework')], ['', ''], 'with This week and Homework unticked those stay empty');
    const rem = await body(page, 'reminders');
    ok(rem.startsWith('Fri, Sep 25: Field trip') && !rem.includes('missing'), 'Field trips alone: only the trip (' + rem + ')');
    await page.context().close();
    const p2 = await open({ store: SEED_ALL });
    await p2.uncheck('#tickTrips'); await p2.uncheck('#tickWeek'); await p2.uncheck('#tickHomework');
    await fill(p2);
    eq((await body(p2, 'reminders')).includes('Field trip'), false, 'Missing work alone: no trip line');
    ok((await body(p2, 'reminders')).startsWith('2 assignments'), 'and the count line');
    await p2.context().close();
  }

  // ---- no missing work marked, no trips: no Reminders text ----
  {
    const page = await open({ store: [['lesson-week-grid', GRID], ['mwt_v1', env({ v: 1, current: '', sections: { '7th Grade Science': { rosterName: '', students: [{ id: 'a', name: 'Zelda Quillfeather' }], assignments: [{ id: 'x', title: 'Lab', due: '2026-09-17' }], cells: {} } } })], [KEY, docOf(issue())]] });
    await fill(page);
    eq(await body(page, 'reminders'), '', 'no Missing marks and no trips: Reminders stays empty');
    ok((await page.textContent('#planMsg')).includes('no missing work marked'), 'and says why');
    await page.context().close();
  }

  // ---- the QR code ----
  {
    const page = await open({ store: [[KEY, docOf(issue(['We started the cell unit.', 'Wed, Sep 16 — Picture Day', '- Bring a signed lab safety contract', 'Read pages 40-44.', 'Thank you, lab groups.', 'teacher@example.org']))]] });
    await page.addScriptTag({ path: JSQR });
    const pagesNo = pdfPages(await pdfOf(page));
    const prevNo = await previewPages(page);
    eq(await page.$$('#paper canvas'), [], 'no link, no code');
    await page.fill('#qrUrlInput', QR); await settle(page, 200);
    eq([await page.$$eval('#paper .nl-foot canvas', c => c.length), await page.$$eval('#printArea .nl-foot canvas', c => c.length)], [1, 1], 'a link draws one code in the pane and one on the sheet');
    eq(await page.$eval('#printArea .nl-foot-cap', c => c.textContent), 'Class page', 'captioned "Class page"');
    eq(await readQr(page, '#printArea .nl-foot canvas'), QR, 'jsQR reads the sheet’s code back as the link');
    eq(await readQr(page, '#paper .nl-foot canvas'), QR, 'and the pane’s');
    const css = await page.$eval('#printArea .nl-foot canvas', c => parseFloat(c.style.width));
    ok(css >= 94.4, `the code is ${css} CSS px across, at least 2.5 cm (94.5 px)`);
    ok((await page.textContent('#qrMsg')).includes('prints in the footer'), 'the page says it prints');
    eq(JSON.parse(await stored(page)).issues['2026-09-14'].qrUrl, QR, 'the link is saved on the issue');
    eq(pdfPages(await pdfOf(page)), pagesNo, `the sheet is the same ${pagesNo} page(s) in Chromium’s PDF with the code`);
    eq(await previewPages(page), prevNo, `and the preview’s page count is unchanged (${prevNo})`);
    eq(pagesNo, 1, 'a usual issue is one page');
    await page.click('#copyBtn'); await settle(page, 100);
    ok((await page.evaluate(() => window.__copied)).endsWith('CLASS PAGE\n' + QR + '\n'), 'the copied text ends with the class page link');
    eq(await contained(page, '#printArea .nl-foot, #paper .nl-foot'), [], 'the footer keeps its text and code inside it');

    // start next week keeps the link
    await page.click('#nextWeekBtn'); await settle(page, 200);
    eq(await page.inputValue('#qrUrlInput'), QR, '"Start next week" keeps the link');

    // a bad link draws nothing and says why
    for (const bad of ['javascript:alert(1)', 'example.org', 'https://a b.org']) {
      await page.fill('#qrUrlInput', bad); await settle(page, 150);
      eq(await page.$$('#printArea canvas, #paper canvas'), [], 'no code for ' + bad);
      ok((await page.textContent('#qrMsg')).includes('not a web address'), 'and a reason for ' + bad);
      eq(JSON.parse(await stored(page)).issues['2026-09-21'].qrUrl, '', 'and nothing saved for ' + bad);
    }
    // a link too long for a code at a readable size: QrDraw.plan's reason is shown
    await page.evaluate(() => { const p = window.QrDraw.plan; window.QrDraw.plan = () => ({ ok: false, reason: 'REASON-FROM-PLAN', total: 0 }); window.__plan = p; });
    await page.fill('#qrUrlInput', QR); await settle(page, 150);
    eq(await page.$$('#printArea canvas, #paper canvas'), [], 'when QrDraw.plan refuses, no code is drawn');
    ok((await page.textContent('#qrMsg')).includes('REASON-FROM-PLAN') && (await page.textContent('#qrMsg')).startsWith('No QR code is printed.'), 'and its reason is on the page (' + await page.textContent('#qrMsg') + ')');
    await page.context().close();
  }

  // ---- the longest link still draws (300 characters) ----
  {
    const long = 'https://class.example.org/' + 'a'.repeat(274);
    const page = await open({ store: [[KEY, docOf(issue(['Hello']))]] });
    await page.addScriptTag({ path: JSQR });
    await page.fill('#qrUrlInput', long); await settle(page, 200);
    eq(long.length, 300, 'fixture is 300 characters');
    eq(await readQr(page, '#printArea .nl-foot canvas'), long, 'a 300-character link draws a code that reads back');
    const w = await page.$eval('#printArea .nl-foot canvas', c => parseFloat(c.style.width));
    ok(w <= 288 && w >= 94.4, `at ${w} px, no larger than 3 in`);
    eq(await contained(page, '.nl-foot'), [], 'and its URL stays inside the footer');
    await page.context().close();
  }

  // ---- layout: every new box inside its container, no sideways scroll at 360 ----
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    const page = await open({ width: w, height: h, store: [...SEED_ALL.slice(0, 6), [KEY, docOf(issue(['We started the cell unit.', '', '', '', '', ''], { qrUrl: 'https://class.example.org/' + 'a'.repeat(120) }))]] });
    await fill(page);
    eq(await contained(page, '.card'), [], `${w}px: every box in the cards is inside its card`);
    eq(await contained(page, '.nl-foot'), [], `${w}px: the footer text and code are inside the footer`);
    const o = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(o[0] <= o[1], `${w}px: no sideways scroll (${o[0]} <= ${o[1]})`);
    eq(page.__errs, [], `${w}px: no page errors`);
    await page.context().close();
  }

  // ---- axe, light and dark ----
  for (const dark of [false, true]) {
    const page = await open({ dark, store: [...SEED_ALL.slice(0, 6), [KEY, docOf(issue(['A line.'], { qrUrl: QR }))]] });
    await fill(page);
    const v = await a11yScan(page, { impact: 'serious' });
    eq(v, [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
