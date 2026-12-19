// smoke-from-021.mjs — 060 Fitness & Skill Assessment Tracker: "Fill from PE Stations".
//
//   node Tools/fitness-skill-assessment-tracker/test/smoke-from-021.mjs       (port 10511)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (the CI font)
//
// A fixture 021 unit (key pe-tournament-stations) and a fixture 060 class.
//
//   Nothing is written until the Write button: choosing a unit, Preview, a class
//   change and a failed confirm leave both saved values byte for byte as they were.
//   The preview names the events to add and match, the scores to write, the ones
//   that replace a different score, the names not on the roster and the values
//   that are not numbers.
//   Overwrites: confirm() runs only when a score would be replaced; Cancel writes
//   nothing; OK writes the plan and no other cell.
//   Result: a time station becomes a time event, a count station a count event, an
//   existing event is matched by name, scores land under the roster's spelling,
//   the saved value is still a v2 document that FsatCore accepts, and 021's saved
//   value is never changed. A post-test fill goes to the post-test only.
//   Layout: nothing spills at four widths, 360 px does not scroll sideways, axe.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10511;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/060-fitness-skill-assessment-tracker.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const UNIT = {
  name: 'Fitness Day',
  stations: [
    { id: 'st1', name: 'Curl-Ups', scored: true, scoreUnit: 'reps' },
    { id: 'st2', name: 'Shuttle Run', scored: true, scoreUnit: 'seconds' },
    { id: 'st3', name: 'Water', scored: false, isRest: true },
  ],
  scores: {
    st1: { 'Ana Lopez': '20', 'ben  cole': '31', 'Zed Nobody': '9', 'Dee Park': 'lots' },
    st2: { 'Ana Lopez': '12.5', 'Ben Cole': '1:05' },
  },
};
const STORE_021 = { current: 'Fitness Day', projects: { 'Fitness Day': UNIT, 'Plain unit': { name: 'Plain unit', stations: [{ id: 'a', name: 'Dribble', scored: false }], scores: {} } } };
const DOC = () => ({ v: 2, current: 'Period 1', classes: {
  'Period 1': { roster: ['Ana Lopez', 'Ben Cole', 'Cy Dunn', 'Dee Park'], events: [{ id: 'e1', name: 'curl-ups', type: 'count' }], results: { 'Ana Lopez|e1': '15', 'Ben Cole|e1': '31' }, post: {} },
  'Period 2': { roster: ['Zed Nobody'], events: [{ id: 'e9', name: 'Push-ups', type: 'count' }], results: {}, post: {} },
  'Empty': { roster: [], events: [{ id: 'e8', name: 'Push-ups', type: 'count' }], results: {}, post: {} },
} });

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
await page.addInitScript(() => { window.__confirms = 0; window.__confirmWith = true; window.confirm = () => { window.__confirms++; return window.__confirmWith; }; });

async function fresh(doc, store021) {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(([d, u]) => {
    localStorage.clear();
    if (d) localStorage.setItem('fsat_tracker_v1', JSON.stringify(d));
    if (u) localStorage.setItem('pe-tournament-stations', JSON.stringify(u));
  }, [doc, store021]);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
}
const fsat = () => page.evaluate(() => localStorage.getItem('fsat_tracker_v1'));
const pe = () => page.evaluate(() => localStorage.getItem('pe-tournament-stations'));
const doc = async () => JSON.parse(await fsat());
const txt = (sel) => page.evaluate((s) => document.querySelector(s).textContent, sel);

// ---- 1. nothing is written without the button ----
console.log('no writes');
await fresh(DOC(), STORE_021);
const fsat0 = await fsat(), pe0 = await pe();
eq(await page.evaluate(() => Array.from(document.querySelectorAll('#fromUnit option')).map((o) => o.value)), ['', 'Fitness Day'], 'only a unit with scored stations is offered');
ok(/2 scored stations, 6 scores/.test(await page.evaluate(() => document.querySelectorAll('#fromUnit option')[1].textContent)), 'the unit shows its scored stations and scores');
eq(await page.isDisabled('#fromPreviewBtn'), true, 'Preview is off until a unit is chosen');
await page.selectOption('#fromUnit', 'Fitness Day');
eq(await page.isDisabled('#fromApplyBtn'), true, 'Write is off until a preview has been shown');
await page.click('#fromPreviewBtn');
await settle(page, 200);
eq(await fsat(), fsat0, 'choosing and previewing writes nothing to 060');
eq(await pe(), pe0, 'nor to 021');
eq(await page.evaluate(() => window.__confirms), 0, 'no confirm for a preview');

// ---- 2. the preview ----
console.log('preview');
const pv = await txt('#fromPreview');
ok(/Into class .Period 1., Pre-test/.test(pv), 'says which class and which test');
ok(/Events: 1 already here, 1 to add/.test(pv), 'one event matched by name, one to add');
ok(/Shuttle Run \(time, new event\)/.test(pv) && /curl-ups \(count, existing event\)/.test(pv), 'types and newness listed');
ok(/Scores to write: 3, of which 1 replaces a different score/.test(pv), 'scores to write and replaced counted');
ok(/Ana Lopez: curl-ups = 20 \(replaces 15\)/.test(pv), 'the replaced score is named with the old value');
ok(/Zed Nobody/.test(pv) && /roster, so skipped/.test(pv), 'an unmatched name is listed');
ok(/Dee Park \(curl-ups: lots\)/.test(pv), 'an unreadable value is listed');
ok(/1 already match/.test(pv), 'a matching score is counted as unchanged');
eq(await page.isDisabled('#fromApplyBtn'), false, 'Write is on');

// ---- 3. Cancel at the confirm ----
console.log('overwrite');
await page.evaluate(() => { window.__confirmWith = false; });
await page.click('#fromApplyBtn');
await settle(page, 200);
eq(await page.evaluate(() => window.__confirms), 1, 'a replaced score asks first');
eq(await fsat(), fsat0, 'Cancel: nothing written');
ok(/Cancelled/.test(await txt('#fromNote')), 'and it says so');

// ---- 4. OK ----
await page.evaluate(() => { window.__confirmWith = true; });
await page.click('#fromApplyBtn');
await settle(page, 300);
const d1 = await doc();
const c1 = d1.classes['Period 1'];
eq(d1.v, 2, 'still a v2 document');
eq(Object.keys(c1).sort(), ['events', 'post', 'results', 'roster'], 'no new field on the class');
eq(c1.events.map((e) => [e.name, e.type]), [['curl-ups', 'count'], ['Shuttle Run', 'time']], 'one event added, a time event');
const shuttle = c1.events[1].id;
eq(c1.results['Ana Lopez|e1'], '20', 'Ana\'s curl-ups replaced');
eq(c1.results['Ben Cole|e1'], '31', 'Ben\'s matching score kept');
eq([c1.results['Ana Lopez|' + shuttle], c1.results['Ben Cole|' + shuttle]], ['12.5', '1:05'], 'shuttle times written as typed');
eq(Object.keys(c1.results).length, 4, 'exactly the planned cells exist');
ok(!JSON.stringify(c1).includes('Zed') && !JSON.stringify(c1).includes('lots'), 'unmatched and unreadable were not written');
eq(c1.post, {}, 'post-test untouched');
eq(d1.classes['Period 2'], DOC().classes['Period 2'], 'another class is untouched');
eq(await pe(), pe0, '021\'s saved value is byte for byte the same');
ok(/Wrote 3 scores to the pre-test and added 1 event/.test(await txt('#fromNote')), 'the note says what was written');
ok((await page.evaluate(() => document.querySelector('#resultsTable').textContent)).includes('Shuttle Run'), 'the grid shows the new event');
eq(await page.isDisabled('#fromApplyBtn'), true, 'Write is off again');
ok(await page.evaluate((v) => window.FsatCore.normalize(JSON.parse(localStorage.getItem('fsat_tracker_v1')), () => 'x').classes['Period 1'].results['Ana Lopez|e1'] === v, '20'), 'FsatCore reads it');

// ---- 5. a second fill with nothing different ----
console.log('repeat');
await page.selectOption('#fromUnit', 'Fitness Day');
await page.click('#fromPreviewBtn');
ok(/Scores to write: 0/.test(await txt('#fromPreview')) && /4 already match/.test(await txt('#fromPreview')), 'a repeat finds nothing to write');
eq(await page.isDisabled('#fromApplyBtn'), true, 'so Write stays off');
eq(await page.evaluate(() => window.__confirms), 2, 'no further confirm');

// ---- 6. no overwrite means no confirm; post-test fill ----
console.log('post-test');
await fresh(DOC(), STORE_021);
await page.check('#phasePost');
await page.selectOption('#fromUnit', 'Fitness Day');
await page.click('#fromPreviewBtn');
ok(/Pre-test|Post-test/.test(await txt('#fromPreview')) && /Post-test/.test(await txt('#fromPreview')), 'the preview says Post-test');
await page.click('#fromApplyBtn');
await settle(page, 300);
eq(await page.evaluate(() => window.__confirms), 0, 'no score to replace in the post-test: no confirm');
const d2 = (await doc()).classes['Period 1'];
eq(d2.results, DOC().classes['Period 1'].results, 'the pre-test is untouched');
eq(d2.post['Ana Lopez|e1'], '20', 'the score lands in the post-test');

// ---- 7. another class, an empty class ----
console.log('classes');
await fresh(DOC(), STORE_021);
await page.selectOption('#classSelect', 'Period 2');
await settle(page, 200);
await page.selectOption('#fromUnit', 'Fitness Day');
await page.click('#fromPreviewBtn');
ok(/Into class .Period 2./.test(await txt('#fromPreview')), 'it fills the class on screen');
await page.selectOption('#classSelect', 'Empty');
await settle(page, 200);
eq(await txt('#fromPreview'), '', 'changing class clears the preview');
await page.selectOption('#fromUnit', 'Fitness Day');
await page.click('#fromPreviewBtn');
ok(/no students yet/.test(await txt('#fromPreview')), 'an empty roster is said');
ok(/Events: 0 already here, 2 to add/.test(await txt('#fromPreview')), 'events would still be added (matches the spec)');

// ---- 8. nothing to read ----
console.log('no 021 data');
await fresh(DOC(), null);
eq(await page.isDisabled('#fromPreviewBtn'), true, 'no PE Stations data: Preview off');
ok(/Save a unit with at least one scored station/.test(await txt('#fromNote')), 'a note says what to do');
await fresh(DOC(), { current: 'x', projects: { x: { stations: [{ id: 'a', name: 'Dribble' }], scores: {} } } });
eq(await page.evaluate(() => document.querySelectorAll('#fromUnit option').length), 1, 'a unit with no scored station is not offered');
await page.evaluate(() => localStorage.setItem('pe-tournament-stations', '{not json'));
await page.reload({ waitUntil: 'networkidle' });
eq(await page.evaluate(() => document.querySelectorAll('#fromUnit option').length), 1, 'junk in 021\'s key: nothing offered, no error');

// ---- 9. layout and axe ----
console.log('layout');
await fresh(DOC(), STORE_021);
await page.selectOption('#fromUnit', 'Fitness Day');
await page.click('#fromPreviewBtn');
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 300);
  const bad = await page.evaluate(() => {
    const card = document.querySelector('#fromCard'); const r = card.getBoundingClientRect(); const out = [];
    card.querySelectorAll('*').forEach((el) => {
      const e = el.getBoundingClientRect();
      if (e.width && (e.right > r.right + 0.5 || e.left < r.left - 0.5)) out.push(el.id || el.tagName);
    });
    return out;
  });
  eq(bad, [], `${w}x${h}: nothing spills out of the card`);
  if (w === 360) ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: the page does not scroll sideways');
}
await page.setViewportSize({ width: 1280, height: 900 });
eq((await a11yScan(page)).map((v) => v.id), [], 'axe: no serious violation');

eq(page.__errs, [], 'no page errors, console errors or failed requests');
eq(page.__blocked, [], 'no offsite request');
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
