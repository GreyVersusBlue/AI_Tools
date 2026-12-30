// smoke-classes-growth.mjs — 060's classes, pre/post tests, growth, bands and class chart (wishlist WG19).
//
//   node Tools/fitness-skill-assessment-tracker/test/smoke-classes-growth.mjs
//
// What it pins:
//   - an old v1 save opens as the class "My class" with its results as the pre-test, and
//     opening it writes nothing (the first edit saves v2);
//   - two classes are kept apart: their rosters, events and results, and which one was open
//     when the page is reloaded; rename keeps the data; delete asks first and keeps the other;
//   - the Pre/Post toggle enters into two different maps; a Growth column appears for an event
//     once a student has both, "+3" for a count, "0:12 faster" for a time, and it is text;
//   - bands: "Load example bands" fills Mile Run (time) and Push-ups (count), a band is shown as
//     TEXT beside a value, a typed band set works, an event with no example says so, and changing the
//     scoring type clears bands;
//   - print and CSV follow: growth and band in the print, pre/post/growth/band columns in the CSV;
//     report cards gain Post-test and Growth columns only once there are post results;
//   - the class chart is an SVG with the counts and no student name, and downloads a PNG;
//   - the page does not scroll sideways at 360 px, nothing text-wise leaves its box at 1280x720,
//     1920x1080 and 1024x768, and axe finds nothing serious.
//
// Every name is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText, a11yScan } from '../../board-check/harness.mjs';
import { once, asked } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 10360;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/060-fitness-skill-assessment-tracker.html';
const STORE_KEY = 'fsat_tracker_v1';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, label) => eq(JSON.stringify(a), JSON.stringify(b), label);

const R3 = ['Marisol Ruiz', 'Beckett Hale', 'Amaia Etxeberria'];
const R5 = ['Sable Whitfield', 'Devraj Balasubramanian'];

const server = await serve(PORT);
const browser = await launch();

async function open(saved, opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  if (saved) {
    await page.addInitScript(([k, v]) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); }
    }, [STORE_KEY, JSON.stringify(saved)]);
  }
  await page.clock.setFixedTime(new Date('2026-11-05T12:00:00-05:00'));
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORE_KEY);
const rowNames = page => page.$$eval('#resultsTable tbody tr', els => els.map(tr => tr.getAttribute('data-student-row')));
const evIds = page => page.$$eval('#eventsWrap [data-ename]', els => els.map(e => e.getAttribute('data-ename')));
async function type(page, student, eventId, value) {
  await page.fill(`input[data-student="${student}"][data-event="${eventId}"]`, value);
  await page.dispatchEvent(`input[data-student="${student}"][data-event="${eventId}"]`, 'change');
  await settle(page, 120);
}
const cell = (page, student, col) => page.$eval(`tr[data-student-row="${student}"]`, (tr, c) => tr.children[c].textContent, col);
const headers = page => page.$$eval('#resultsTable thead th', th => th.map(t => t.textContent.replace(/[↑↓]/g, '').trim()));

console.log('Fitness Tracker — classes, pre/post, growth, bands, chart');

/* ── 1. an old v1 save ─────────────────────────────────────────────────── */
const V1 = {
  roster: R3,
  events: [{ id: 'em', name: 'Mile Run', type: 'time' }, { id: 'ep', name: 'Push-ups', type: 'count' }],
  results: { 'Marisol Ruiz|em': '10:02', 'Beckett Hale|em': '12:40', 'Marisol Ruiz|ep': '12', 'Beckett Hale|ep': '8' }
};
{
  const page = await open(V1);
  eq(await page.inputValue('#classSelect'), 'My class', 'a v1 save opens as the class My class');
  same(await page.$$eval('#classSelect option', o => o.map(x => x.value)), ['My class'], 'with that one class');
  same(await rowNames(page), R3, 'its roster is all there');
  eq(await page.inputValue('input[data-student="Marisol Ruiz"][data-event="em"]'), '10:02', 'and its result shows as the pre-test');
  eq(await page.isChecked('#phasePre'), true, 'the Pre-test toggle is on');
  eq(await page.isDisabled('#deleteClassBtn'), true, 'the only class cannot be deleted');
  eq(await page.evaluate(k => localStorage.getItem(k), STORE_KEY), JSON.stringify(V1), 'opening it writes nothing: the v1 save is still exactly as it was');
  await type(page, 'Amaia Etxeberria', 'ep', '15');
  const s = await stored(page);
  eq(s.v, 2, 'the first edit saves the v2 document');
  eq(s.classes['My class'].results['Amaia Etxeberria|ep'], '15', 'into the pre-test results');
  eq(s.classes['My class'].results['Marisol Ruiz|em'], '10:02', 'with the old results unchanged');
  eq(JSON.stringify(s.classes['My class'].post), '{}', 'and an empty post-test');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

/* ── 2. two classes kept apart ─────────────────────────────────────────── */
{
  const page = await open(V1);
  const p1 = await evIds(page);
  await page.fill('#className', 'Period 5');
  await page.click('#addClassBtn');
  await settle(page, 200);
  eq(await page.inputValue('#classSelect'), 'Period 5', 'adding a class opens it');
  eq(await page.inputValue('#rosterInput'), '', 'the new class has no roster');
  eq((await evIds(page)).length, 3, 'and the three built-in events');
  ok(!(await evIds(page)).includes('em'), 'not the other class’s events');
  await page.fill('#rosterInput', R5.join('\n'));
  await page.click('#saveRosterBtn');
  await settle(page, 200);
  same(await rowNames(page), R5, 'its roster is saved');
  const ids5 = await evIds(page);
  await type(page, 'Sable Whitfield', ids5[1], '31');
  await page.selectOption('#classSelect', 'My class');
  await settle(page, 200);
  same(await rowNames(page), R3, 'switching back shows the first class’s students');
  eq(await page.inputValue('#rosterInput'), R3.join('\n'), 'and its roster box');
  same(await evIds(page), p1, 'and its events');
  eq(await page.inputValue('input[data-student="Marisol Ruiz"][data-event="ep"]'), '12', 'and its own result');
  ok(!(await page.textContent('#resultsTable')).includes('Sable'), 'no student from the other class');
  const s = await stored(page);
  same(Object.keys(s.classes), ['My class', 'Period 5'], 'both classes are saved, in order');
  eq(s.classes['Period 5'].results['Sable Whitfield|' + ids5[1]], '31', 'the second class holds its own result');
  ok(!('Sable Whitfield|' + ids5[1] in s.classes['My class'].results), 'and the first does not');

  /* reload keeps the open class */
  await page.selectOption('#classSelect', 'Period 5');
  await settle(page, 150);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 250);
  eq(await page.inputValue('#classSelect'), 'Period 5', 'a reload opens the class that was open');

  /* guards on the name */
  await page.fill('#className', 'Period 5');
  await page.click('#addClassBtn');
  ok(/already a class/.test(await page.textContent('#classNote')), 'a repeated class name is refused with a line saying so');
  await page.fill('#className', '');
  await page.click('#addClassBtn');
  ok(/Type a name/.test(await page.textContent('#classNote')), 'an empty name is refused');

  /* rename keeps the data and the order */
  await page.fill('#className', 'Period 6');
  await page.click('#renameClassBtn');
  await settle(page, 150);
  same(await page.$$eval('#classSelect option', o => o.map(x => x.value)), ['My class', 'Period 6'], 'rename keeps the class where it was in the list');
  same(await rowNames(page), R5, 'and its students');
  eq(await page.inputValue(`input[data-student="Sable Whitfield"][data-event="${ids5[1]}"]`), '31', 'and its result');

  /* delete asks first */
  await once(page, { yes: false });
  await page.click('#deleteClassBtn');
  await settle(page, 150);
  ok(/Period 6/.test((await asked(page)).join()), 'delete asks, naming the class');
  eq((await stored(page)).classes['Period 6'] !== undefined, true, 'saying no keeps it');
  await once(page);
  await page.click('#deleteClassBtn');
  await settle(page, 200);
  same(Object.keys((await stored(page)).classes), ['My class'], 'saying yes deletes only that class');
  eq(await page.inputValue('#classSelect'), 'My class', 'and opens the one that is left');
  same(await rowNames(page), R3, 'with its students intact');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

/* ── 3. pre / post and growth ──────────────────────────────────────────── */
{
  const page = await open(V1);
  eq(JSON.stringify(await headers(page)), JSON.stringify(['Student', 'Mile Run', 'Push-ups']), 'before any post-test: no Growth column');
  await page.check('#phasePost');
  await settle(page, 150);
  ok(/post-test/i.test(await page.textContent('#phaseNote')), 'the toggle says which test is being entered');
  eq(await page.inputValue('input[data-student="Marisol Ruiz"][data-event="em"]'), '', 'the post-test boxes start empty: they are a different set');
  await type(page, 'Marisol Ruiz', 'ep', '15');
  await type(page, 'Beckett Hale', 'ep', '6');
  await type(page, 'Marisol Ruiz', 'em', '9:50');
  const hs = await headers(page);
  same(hs, ['Student', 'Mile Run', 'Mile Run growth', 'Push-ups', 'Push-ups growth'], 'a Growth column appears for each event with a student who has both');
  eq(await cell(page, 'Marisol Ruiz', 4), '+3', 'push-ups 12 -> 15 is +3');
  eq(await cell(page, 'Beckett Hale', 4), '-2', 'push-ups 8 -> 6 is -2');
  eq(await cell(page, 'Amaia Etxeberria', 4), '', 'no pre and no post is no growth');
  eq(await cell(page, 'Marisol Ruiz', 2), '0:12 faster', 'a mile 10:02 -> 9:50 is 0:12 faster, shown as an improvement in words');
  eq(await cell(page, 'Beckett Hale', 2), '', 'a time with no post is no growth');
  await type(page, 'Beckett Hale', 'em', '13:00');
  eq(await cell(page, 'Beckett Hale', 2), '0:20 slower', 'a slower mile says slower');
  const s = await stored(page);
  eq(s.classes['My class'].post['Marisol Ruiz|ep'], '15', 'post results are saved apart');
  eq(s.classes['My class'].results['Marisol Ruiz|ep'], '12', 'and the pre-test is untouched');
  await page.check('#phasePre');
  await settle(page, 150);
  eq(await page.inputValue('input[data-student="Marisol Ruiz"][data-event="ep"]'), '12', 'switching back shows the pre-test');
  eq(await cell(page, 'Marisol Ruiz', 4), '+3', 'the Growth column stays');
  await type(page, 'Marisol Ruiz', 'ep', '10');
  eq(await cell(page, 'Marisol Ruiz', 4), '+5', 'editing the pre-test updates growth');

  /* print follows the screen */
  await page.click('#printBtn');
  const pt = await page.$eval('#printArea', e => e.textContent);
  ok(/Mile Run growth/.test(pt) && /\+5/.test(pt) && /0:12 faster/.test(pt), 'the print has the Growth columns and their words');
  ok(/Pre-test/.test(pt), 'the print says which test it shows');

  /* CSV carries both tests */
  const csv = await downloadText(page, '#exportCsvBtn');
  const lines = csv.trim().split(/\r?\n/);
  eq(lines[0], 'Student,Mile Run (pre),Mile Run (post),Mile Run (growth),Push-ups (pre),Push-ups (post),Push-ups (growth)', 'CSV header: pre, post and growth per event');
  ok(lines[1].startsWith('Marisol Ruiz,10:02,9:50,0:12 faster,10,15,5'), 'CSV row: values and growth (' + lines[1] + ')');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

/* ── 4. bands ──────────────────────────────────────────────────────────── */
{
  const page = await open(V1);
  await page.click('details[data-bands-box="em"] summary');
  await page.click('[data-band-example="em"]');
  await settle(page, 150);
  ok(/Example/.test(await page.textContent('[data-band-note="em"]')) && /district/.test(await page.textContent('[data-band-note="em"]')), 'the example load says it is an example and to set your district’s');
  const bands = (await stored(page)).classes['My class'].events.find(e => e.id === 'em').bands;
  same(bands.map(b => b.label), ['Developing', 'Meets', 'Exceeds'], 'Mile Run gets three bands, lowest first');
  ok(bands[0].min > bands[1].min && bands[1].min > bands[2].min, 'a time event’s cut-offs get tighter going up');
  eq(await page.$eval('[data-band-tag="Marisol Ruiz|em"]', e => e.textContent), 'Meets', '10:02 is Meets, as text beside the value');
  eq(await page.$eval('[data-band-tag="Beckett Hale|em"]', e => e.textContent), 'Developing', '12:40 is Developing');
  eq(await page.$eval('[data-band-tag="Amaia Etxeberria|em"]', e => e.textContent), '', 'no result, no band');
  ok(/Bands are a classroom guide/.test(await page.textContent('details[data-bands-box="em"]')), 'the box says bands are a classroom guide, not a standard');
  await type(page, 'Amaia Etxeberria', 'em', '9:00');
  eq(await page.$eval('[data-band-tag="Amaia Etxeberria|em"]', e => e.textContent), 'Exceeds', 'typing a result shows its band at once');
  await type(page, 'Amaia Etxeberria', 'em', '35:00');
  ok(/^Below/.test(await page.$eval('[data-band-tag="Amaia Etxeberria|em"]', e => e.textContent)), 'slower than every cut-off says Below, in words');

  /* a typed band set on a count event, edited by hand */
  await page.click('details[data-bands-box="ep"] summary');
  const labels = page.locator('[data-band-label="ep"]'), cuts = page.locator('[data-band-cut="ep"]');
  await labels.nth(0).fill('Starting'); await cuts.nth(0).fill('0');
  await labels.nth(1).fill('Strong'); await cuts.nth(1).fill('10');
  await settle(page, 150);
  eq(await page.$eval('[data-band-tag="Marisol Ruiz|ep"]', e => e.textContent), 'Strong', 'a hand-typed band set labels 12 push-ups Strong');
  eq(await page.$eval('[data-band-tag="Beckett Hale|ep"]', e => e.textContent), 'Starting', 'and 8 Starting');
  eq(await page.$eval('details[data-bands-box="ep"] summary', e => e.textContent), 'Bands (2)', 'the summary counts the bands');
  await labels.nth(2).fill('Extra'); await cuts.nth(2).fill('x');
  await settle(page, 100);
  eq((await stored(page)).classes['My class'].events.find(e => e.id === 'ep').bands.length, 2, 'a band whose cut-off is not a number is not kept');

  /* example for an event that has none; type change clears */
  await page.click('#addEventBtn');
  await settle(page, 150);
  const ids = await evIds(page);
  await page.click(`details[data-bands-box="${ids[2]}"] summary`);
  await page.click(`[data-band-example="${ids[2]}"]`);
  ok(/No example/.test(await page.textContent(`[data-band-note="${ids[2]}"]`)), 'an event with no example says so');
  await page.selectOption('[data-etype="em"]', 'count');
  await settle(page, 150);
  eq((await stored(page)).classes['My class'].events.find(e => e.id === 'em').bands, undefined, 'changing the scoring type clears the bands');
  ok(/cleared/.test(await page.textContent('[data-band-note="em"]')), 'and says so');
  await page.selectOption('[data-etype="em"]', 'time');
  await page.click('[data-band-example="ep"]');
  await settle(page, 100);
  ok(/Push-ups example|push-ups/i.test(await page.textContent('[data-band-note="ep"]')), 'the push-ups example loads on the count event');
  await page.selectOption('[data-etype="ep"]', 'time');
  await page.click('[data-band-example="ep"]');
  ok(/change the scoring type/.test(await page.textContent('[data-band-note="ep"]')), 'an example for the other scoring type asks for a type change first');

  /* print and CSV carry bands; cards carry bands */
  await page.selectOption('[data-etype="ep"]', 'count');
  await page.click('[data-band-example="ep"]');
  await page.selectOption('[data-etype="em"]', 'time');
  await page.click('[data-band-example="em"]');
  await settle(page, 150);
  await page.click('#printBtn');
  const pt = await page.$eval('#printArea', e => e.textContent);
  ok(/10:02 \(Meets\)/.test(pt), 'the print shows the band in words beside the value');
  ok(/classroom guides set by the teacher/.test(pt), 'and says bands are classroom guides');
  const csv = await downloadText(page, '#exportCsvBtn');
  ok(csv.split(/\r?\n/)[0].includes('Mile Run (band)'), 'the CSV has a band column');
  ok(/Marisol Ruiz,10:02,Meets/.test(csv), 'with the band in it (' + csv.split(/\r?\n/)[1] + ')');
  await page.selectOption('#cardStudent', 'Marisol Ruiz');
  await page.click('#printCardBtn');
  ok(/10:02 \(Meets\)/.test(await page.$eval('#printArea', e => e.textContent)), 'the report card shows the band beside the result');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

/* ── 5. report cards gain columns only with post results ───────────────── */
{
  const page = await open(V1);
  await page.selectOption('#cardStudent', 'Marisol Ruiz');
  await page.click('#printCardBtn');
  same(await page.$$eval('#printArea th', t => t.map(x => x.textContent)), ['Event', 'Result', 'Class average'], 'without post results the card is the three columns it always was');
  await page.check('#phasePost');
  await type(page, 'Marisol Ruiz', 'ep', '15');
  await page.selectOption('#cardStudent', 'Marisol Ruiz');
  await page.click('#printCardBtn');
  same(await page.$$eval('#printArea th', t => t.map(x => x.textContent)), ['Event', 'Pre-test', 'Post-test', 'Growth', 'Class average'], 'with a post result: pre, post and growth columns');
  const rows = await page.$$eval('#printArea tbody tr', trs => trs.map(tr => Array.from(tr.children).map(td => td.textContent)));
  eq(rows[1][3], '+3', 'the card shows growth');
  await page.selectOption('#cardStudent', 'Beckett Hale');
  await page.click('#printCardBtn');
  const t2 = await page.$eval('#printArea', e => e.textContent);
  ok(!/Marisol|Amaia/.test(t2), 'a card still names only its own student');
  await page.context().close();
}

/* ── 6. the class chart ────────────────────────────────────────────────── */
{
  const seeded = {
    v: 2, current: 'Period 1',
    classes: {
      'Period 1': {
        roster: ['Ana Reyes', 'Ben Okafor', 'Cai Lindqvist', 'Dee Marsh'],
        events: [{ id: 'ep', name: 'Push-ups', type: 'count', bands: [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 10 }, { label: 'Exceeds', min: 20 }] }],
        results: { 'Ana Reyes|ep': '8', 'Ben Okafor|ep': '12', 'Cai Lindqvist|ep': '19', 'Dee Marsh|ep': '25' },
        post: { 'Ana Reyes|ep': '14', 'Ben Okafor|ep': '12' }
      }
    }
  };
  const page = await open(seeded);
  const svg = await page.$eval('#chartWrap', e => e.innerHTML);
  ok(svg.startsWith('<svg'), 'the chart is an SVG');
  ok(/Developing/.test(svg) && /Meets/.test(svg) && /Exceeds/.test(svg), 'its categories are the bands');
  ok(/Pre-test/.test(svg) && /Post-test/.test(svg), 'the legend names both tests in words');
  ok(!/Ana|Ben|Cai|Dee|Reyes|Okafor|Lindqvist|Marsh/.test(svg), 'the chart carries no student name');
  ok(/role="img"/.test(svg) && /<desc/.test(svg), 'and has a text description for a screen reader');
  eq(await page.isEnabled('#chartDownloadBtn'), true, 'Download PNG is on');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#chartDownloadBtn')]);
  ok(/^fitness-push-ups\.png$/.test(dl.suggestedFilename()), 'the PNG is named for the event (' + dl.suggestedFilename() + ')');
  /* with no results the chart says what to do */
  await page.fill('#className', 'Period 2');
  await page.click('#addClassBtn');
  await settle(page, 200);
  eq(await page.$eval('#chartWrap', e => e.innerHTML), '', 'a class with no results has no chart');
  ok(/Enter some results/.test(await page.textContent('#chartNote')), 'and a line says what to do');
  eq(await page.isDisabled('#chartDownloadBtn'), true, 'and Download PNG is off');
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();

  /* unbanded events chart in five ranges */
  const p2 = await open({ v: 2, current: 'C', classes: { C: { roster: ['a1', 'b2', 'c3'], events: [{ id: 'x', name: 'Laps', type: 'count' }], results: { 'a1|x': '10', 'b2|x': '20', 'c3|x': '30' }, post: {} } } });
  const bars = await p2.$eval('#chartWrap', e => e.querySelectorAll('rect').length);
  ok(bars > 5, 'an event with no bands still charts, in ranges');
  ok(/Pre-test only/.test(await p2.textContent('#chartNote')), 'and says only the pre-test is in');
  await p2.context().close();
}

/* ── 7. layout: 360 px and text inside its box, axe ────────────────────── */
{
  const full = {
    v: 2, current: 'Period 3',
    classes: {
      'Period 3': {
        roster: ['Marisol Ruiz-Hernandez', 'Devraj Balasubramanian', 'Amaia Etxeberria', 'Sable Whitfield', 'Beckett Hale'],
        events: [
          { id: 'em', name: 'Mile Run (fall)', type: 'time', bands: [{ label: 'Developing', min: 900 }, { label: 'Meets', min: 720 }, { label: 'Exceeds', min: 570 }, { label: 'Exceptional', min: 480 }] },
          { id: 'ep', name: 'Push-ups', type: 'count', bands: [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 10 }, { label: 'Exceeds', min: 20 }] },
          { id: 'es', name: 'Sit and reach (cm)', type: 'count' }
        ],
        results: { 'Marisol Ruiz-Hernandez|em': '10:02', 'Devraj Balasubramanian|em': '12:40', 'Amaia Etxeberria|ep': '23', 'Sable Whitfield|ep': '8' },
        post: { 'Marisol Ruiz-Hernandez|em': '9:40', 'Devraj Balasubramanian|em': '12:00', 'Amaia Etxeberria|ep': '25', 'Sable Whitfield|ep': '14' }
      },
      'Period 4 with a long class name here': { roster: ['x'], events: [{ id: 'q', name: 'Q', type: 'count' }], results: {}, post: {} }
    }
  };
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    const page = await open(full, { width: w, height: h });
    for (const id of ['em', 'ep']) await page.evaluate(i => { const d = document.querySelector('[data-bands-box="' + i + '"]'); if (d) d.open = true; }, id);
    await page.check('#phasePost');
    await settle(page, 200);
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      const bad = [];
      document.querySelectorAll('.card button, .card label, .card summary, .card .band-tag, .card h2, .card p.hint, .card select, .card input[type="text"], th, td').forEach(el => {
        if (el.closest('#resultsTable') && el.closest('div[style*="overflow-x"]')) return;
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') bad.push((el.id || el.tagName) + ':' + el.textContent.slice(0, 20));
        const card = el.closest('.card');
        if (card) {
          const c = card.getBoundingClientRect();
          if (!el.closest('div[style*="overflow-x"]') && (r.right > c.right + 1 || r.left < c.left - 1)) bad.push('outside ' + (el.id || el.tagName) + ':' + (el.textContent || '').slice(0, 20));
        }
      });
      return { sw: root.scrollWidth, cw: root.clientWidth, bad: bad.slice(0, 6) };
    });
    ok(overflow.sw <= overflow.cw, `${w}px: the page does not scroll sideways (scrollWidth ${overflow.sw}, clientWidth ${overflow.cw})`);
    same(overflow.bad, [], `${w}px: every text element in a card stays inside it`);
    if (w === 1280) {
      const bad = await a11yScan(page);
      eq(bad.length, 0, 'axe: nothing serious' + (bad.length ? ' ' + JSON.stringify(bad) : ''));
    }
    await page.context().close();
  }
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
