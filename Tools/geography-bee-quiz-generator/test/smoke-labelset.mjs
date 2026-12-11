// smoke-labelset.mjs — 062's "Questions from my map sets" card in a browser (H10 step 4).
//
//   node Tools/geography-bee-quiz-generator/test/smoke-labelset.mjs   (port 9393)
//
// The sets are saved by 046's own store. Then: the empty, damaged and listed states of
// the card; every question of a 50-place set and of a set of long names, on the card at
// 1280x720, 1920x1080, 1024x768 and 360px, with the answer shown and checked against the
// saved place; the printed quiz and key; All categories unchanged by it; nothing of
// 046's written; nothing remembered after a reload; the team tournament and axe.
// Run it under FONTCONFIG_FILE as well to measure with DejaVu Sans.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9393;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/062-geography-bee-quiz-generator.html';
const KEY = 'bmg_workspace_v1';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const errs = [];

const LONG = [
  { name: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch', lat: 53.2235, lon: -4.1975 },
  { name: 'The Confederated Tribes of the Colville Reservation headquarters at Nespelem, Washington Territory', lat: 48.1668, lon: -118.9747 },
  { name: 'Taumatawhakatangihangakoauauotamateaturipukakapikimaungahoronukupokaiwhenuakitanatahu', lat: -40.346, lon: 176.5402 },
  { name: '<img src=x onerror="window.__pwned=1">', lat: 10, lon: 10 },
  { name: 'Chargoggagoggmanchauggagoggchaubunagungamaugg', lat: 42.0501, lon: -71.8501 },
];

/** Open 062, with the sets given saved through 046's own store. */
async function open(width, height, sets) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  if (sets) {
    await page.evaluate(async list => {
      const { createStore } = await import('./blank-map-generator/bmg-store.js');
      const { BUILT_IN_LABEL_SETS } = await import('./blank-map-generator/bmg-label-sets.js');
      const store = createStore();
      for (const [name, places] of list) {
        store.saveLabelSet(name, places || BUILT_IN_LABEL_SETS.find(s => s.key === 'us-states').places);
      }
    }, sets);
    await page.reload({ waitUntil: 'networkidle' });
  }
  return page;
}
const done = async page => { errs.push(...page.__errs, ...page.__blocked); await page.context().close(); };
const SETS = [['The 50 states', null], ['Longnames' + 'x'.repeat(50), LONG]];

async function makeQuiz(page, index) {
  await page.click('.tab-btn[data-stage="bank"]');
  await page.selectOption('#mapSetSelect', { index });
  await page.click('#mapSetBtn');
}
const stored = page => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const workspace = page => page.evaluate(k => localStorage.getItem(k), KEY);

/* ── the card with no sets, a damaged workspace, and one saved elsewhere ─── */
{
  const page = await open(1280, 720);
  await page.click('.tab-btn[data-stage="bank"]');
  eq(await page.evaluate(() => [document.getElementById('mapSetSelect').disabled, document.getElementById('mapSetBtn').disabled]), [true, true], 'with no sets the card is off');
  ok((await page.textContent('#mapSetNote')).startsWith('No saved label sets yet.'), 'and says how to make one');
  eq(await workspace(page), null, 'opening the page does not make 046’s workspace');
  const other = await page.context().newPage();
  await other.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await other.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ __v: 1, labelSets: [{ id: 'a', name: 'From the other tab', places: LONG }] })]);
  await settle(page, 400);
  eq(await page.evaluate(() => [document.getElementById('mapSetBtn').disabled, document.getElementById('mapSetSelect').options[0].textContent]), [false, 'From the other tab (5 places)'], 'a set saved in another tab is listed');
  await other.evaluate(k => localStorage.setItem(k, '{"__v":1,"labelSets":[]}'), KEY);
  await other.close();
  await page.evaluate(k => localStorage.setItem(k, '{not json'), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('.tab-btn[data-stage="bank"]');
  ok((await page.textContent('#mapSetNote')).includes('could not be read'), 'a damaged workspace is said to be unreadable');
  eq(await workspace(page), '{not json', 'and is left as it is');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ __v: 1, labelSets: [
    { id: 'e', name: 'Empty', places: [] },
    { id: 'b', name: 'Bad', places: [{ name: 'A', lat: 1, lon: 1 }, { name: 'B', lat: 1, lon: 1 }, { name: '', lat: 2, lon: 2 }] },
    { id: 'g', name: 'Gone soon', places: LONG },
  ] })]);
  await page.reload({ waitUntil: 'networkidle' });
  await makeQuiz(page, 0);
  eq(await page.textContent('#mapSetNote'), 'No questions could be made from “Empty”.', 'an empty set makes none');
  await makeQuiz(page, 1);
  eq(await page.textContent('#mapSetNote'), 'No questions could be made from “Bad”. Left out: 1 entry with no name or no usable coordinates; 2 places too close to a differently named one to tell apart (A, B).', 'and one that cannot be asked says what was left out');
  eq(await page.evaluate(() => !!document.querySelector('#categoryFilter option[value="labelset"]')), false, 'no category is added for it');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ __v: 1, labelSets: [
    { id: 'o', name: 'One', places: [{ name: 'Alone', lat: 1, lon: 1 }] },
    { id: 'g', name: 'Gone soon', places: LONG },
  ] })]);
  await page.reload({ waitUntil: 'networkidle' });
  await makeQuiz(page, 0);
  const said = '1 question from “One” is ready on Projector display and Printable quiz, under the category My map set.';
  eq(await page.textContent('#mapSetNote'), said, 'one question is ready, not are');
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'bmg_workspace_v1' })));
  eq(await page.textContent('#mapSetNote'), said, 'a save in another tab leaves the note');
  await page.selectOption('#mapSetSelect', 'g');
  await page.evaluate(k => localStorage.setItem(k, '{"__v":1,"labelSets":[{"id":"z","name":"Z","places":[]}]}'), KEY);
  await page.click('#mapSetBtn');
  eq(await page.textContent('#mapSetNote'), 'That set is no longer saved in the Blank Map Generator.', 'a set deleted since the list was drawn is said to be gone');
  await done(page);
}

/* ── every question on the card, four sizes ──────────────────────────────── */
function measureCard() {
  const card = document.querySelector('.display-card');
  const c = card.getBoundingClientRect();
  const bad = [];
  const els = [...card.querySelectorAll('#displayNum, #displayCat, #displayQ, .mc-opt, #displayA, .display-nav button')].filter(e => e.offsetParent);
  const boxes = els.map(e => e.getBoundingClientRect());
  els.forEach((e, i) => {
    const r = boxes[i], name = e.id || e.className;
    if (r.left < c.left - 1 || r.right > c.right + 1 || r.top < c.top - 1 || r.bottom > c.bottom + 1) bad.push(name + ' leaves the card');
    for (const t of [e, ...e.querySelectorAll('*')]) {
      if (getComputedStyle(t).display !== 'inline' && t.scrollWidth > t.clientWidth + 1) bad.push(name + ' text overflows it');
    }
    // The words themselves, not just the box.
    const range = document.createRange();
    range.selectNodeContents(e);
    for (const w of range.getClientRects()) if (w.width && (w.left < r.left - 1 || w.right > r.right + 1)) bad.push(name + ' ink leaves its box');
    boxes.forEach((o, j) => { if (j > i && Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 1) bad.push(name + ' is over another'); });
    if (e.tagName !== 'BUTTON' && innerWidth >= 1024) for (const t of [e, ...e.querySelectorAll('span')]) if (parseFloat(getComputedStyle(t).fontSize) < 23.9) bad.push(name + ' is under 24px');
  });
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push('the page scrolls sideways');
  return {
    bad, height: Math.round(c.height),
    cat: document.getElementById('displayCat').textContent,
    q: document.getElementById('displayQ').textContent,
    a: document.getElementById('displayA').textContent,
    options: [...document.querySelectorAll('#displayOptions .mc-opt span:last-child')].map(s => s.textContent),
  };
}
const US = await (async () => (await import('../../blank-map-generator/bmg-label-sets.js')).BUILT_IN_LABEL_SETS.find(s => s.key === 'us-states').places)();

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  const page = await open(width, height, SETS);
  const before = await workspace(page);
  for (const [index, places] of [[0, US], [1, LONG]]) {
    await makeQuiz(page, index);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${width}px: the bank tab does not scroll sideways`);
    await page.click('.tab-btn[data-stage="display"]');
    eq(await page.textContent('#displayNum'), `Question 1 of ${places.length}`, `${width}px set ${index}: one question a place`);
    for (const format of ['mc', 'short']) {
      await page.selectOption('#formatSelect', format);
      const bad = [], answers = new Set();
      let tallest = 0;
      for (let i = 0; i < places.length; i++) {
        await page.click('#revealBtn');
        const m = await page.evaluate(measureCard);
        tallest = Math.max(tallest, m.height);
        bad.push(...m.bad);
        const answer = format === 'mc' ? m.a.replace(/^Correct answer: [A-D]\) /, '') : m.a;
        answers.add(answer);
        const place = places.find(p => p.name === answer);
        const coord = place && `${Math.abs(place.lat).toFixed(1)}° ${place.lat < 0 ? 'S' : 'N'}, ${Math.abs(place.lon).toFixed(1)}° ${place.lon < 0 ? 'W' : 'E'}`;
        const want = format === 'mc' ? `Which of these is the label at (${coord})?` : `Which place is at about ${coord}?`;
        if (m.q !== want) bad.push(`"${m.q}" with the answer ${answer}, want "${want}"`);
        if (format === 'mc') {
          const letter = 'ABCD'.indexOf(m.a.charAt(16));
          if (m.options.length !== 4 || new Set(m.options).size !== 4 || m.options[letter] !== answer || !m.options.every(o => places.some(p => p.name === o))) bad.push('choices ' + m.options.join(' / '));
        } else if (m.options.length) bad.push('choices under a short-answer question');
        if (!m.cat.startsWith('My map set: ')) bad.push('the card says ' + m.cat);
        await page.click('#nextBtn');
      }
      eq([bad.length, bad.slice(0, 6)], [0, []], `${width}x${height} ${format} set ${index}: every card holds`);
      eq(answers.size, places.length, `${width}x${height} ${format} set ${index}: every place is asked`);
      if (width >= 1024) ok(tallest <= height, `${width}x${height} ${format} set ${index}: the tallest card (${tallest}px) fits the screen`);
    }
  }
  eq(await workspace(page), before, `${width}px: 046’s workspace is byte for byte as it was`);
  eq(await page.evaluate(() => window.__pwned || 0), 0, `${width}px: a name that looks like markup stays text`);
  await done(page);
}

/* ── paper, other categories, reload, tournament ─────────────────────────── */
{
  const page = await open(1280, 720, SETS);
  const before = await workspace(page);
  const sheet = () => page.evaluate(async () => {
    await window.__gbqTestHooks.buildSheet();
    return document.getElementById('sheetProblems').textContent + '|' + document.getElementById('sheetKey').textContent;
  });
  await page.selectOption('#categoryFilter', 'capitals');
  await page.selectOption('#regionFilter', 'africa');
  await page.click('#applyFilterBtn');
  await page.selectOption('#categoryFilter', '');
  await page.selectOption('#regionFilter', '');
  await page.evaluate(() => { document.getElementById('sheetCount').value = '30'; });
  const all = await sheet();
  await page.selectOption('#categoryFilter', 'capitals');
  await page.selectOption('#regionFilter', 'africa');
  await page.click('#applyFilterBtn');
  const bank = await page.textContent('#bankCount');
  await makeQuiz(page, 0);
  eq(await page.textContent('#bankCount'), bank, 'the set’s questions are not added to the bank');
  await page.click('.tab-btn[data-stage="display"]');
  eq(await page.textContent('#displayNum'), 'Question 1 of 50', 'a region filter does not empty the set quiz');

  for (const format of ['mc', 'short']) {
    for (const index of [1, 0]) {
      await makeQuiz(page, index);
      await page.selectOption('#formatSelect', format);
      await page.click('.tab-btn[data-stage="sheet"]');
      await page.fill('#sheetCount', '30');
      const one = await sheet();
      eq(await sheet(), one, `${format} set ${index}: the same version builds the same paper`);
      await page.emulateMedia({ media: 'print' });
      await page.setViewportSize({ width: 720, height: 960 });
      const printed = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('#sheetProblems .problem, #sheetProblems .mc-print-opt, #sheetKey li')) {
          const r = el.getBoundingClientRect(), s = el.closest('.sheet-page').getBoundingClientRect();
          if (r.left < s.left - 1 || r.right > s.right + 1) bad.push('leaves the sheet: ' + el.textContent.slice(0, 40));
          if (el.scrollWidth > el.clientWidth + 1) bad.push('overflows: ' + el.textContent.slice(0, 40));
        }
        return { bad, problems: document.querySelectorAll('#sheetProblems .problem').length, first: document.querySelector('#sheetProblems .problem').textContent };
      });
      eq([printed.problems, printed.bad.slice(0, 4)], [index ? 5 : 30, []], `${format} set ${index}: the printed quiz and key hold`);
      ok(printed.first.includes(format === 'mc' ? 'Which of these is the label at (' : 'Which place is at about '), `${format} set ${index}: printed in this format’s wording`);
      await page.emulateMedia({ media: 'screen' });
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  }

  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gbq_settings_v1')).category), 'capitals', 'building a set sheet remembers the category from before');
  await page.selectOption('#formatSelect', 'short');
  await page.selectOption('#categoryFilter', '');
  await page.selectOption('#regionFilter', '');
  eq(await sheet(), all, 'All categories prints the same paper with a set loaded');
  await page.selectOption('#categoryFilter', 'labelset');
  await page.click('#applyFilterBtn');
  await page.click('.tab-btn[data-stage="display"]');
  eq(await page.textContent('#displayNum'), 'Question 1 of 50', 'the set can be picked again from the category list');
  eq(await a11yScan(page).then(v => v.map(x => x.id)), [], 'axe is clean with a set question on the card');
  await page.click('.tab-btn[data-stage="bank"]');
  eq(await a11yScan(page).then(v => v.map(x => x.id)), [], 'axe is clean on the card');
  await page.click('.tab-btn[data-stage="display"]');
  await page.click('#tourToggleBtn');
  await page.click('#tourStartBtn');
  await page.click('#revealBtn');
  await page.click('#tourRightBtn');
  eq(await page.evaluate(() => [window.__gbqTestHooks.tournament().teams[0].score, document.getElementById('displayNum').textContent]), [1, 'Question 2 of 50'], 'the tournament plays a set quiz');
  await page.click('#tourStandingsBtn');
  await page.click('#tourNewBtn');

  // The menu changed without Apply, past the end of the shorter list.
  await makeQuiz(page, 1);
  await makeQuiz(page, 0);
  await page.click('.tab-btn[data-stage="display"]');
  await page.click('#prevBtn');
  await page.selectOption('#categoryFilter', 'skills');
  await page.click('#nextBtn');
  await page.click('#prevBtn');
  ok((await page.textContent('#displayNum')).endsWith('of 28'), 'a menu changed without Apply shows that list, not an error');

  eq(await workspace(page), before, '046’s workspace is byte for byte as it was');
  const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('gvb-')).sort());
  eq(keys, [KEY, 'gbq_settings_v1'], 'no question was stored anywhere');
  await page.reload({ waitUntil: 'networkidle' });
  eq(await page.evaluate(() => [document.getElementById('categoryFilter').value, !!document.querySelector('#categoryFilter option[value="labelset"]'), document.getElementById('displayNum').textContent !== '']), ['', false, true], 'after a reload the set quiz is gone and the page shows questions');
  ok((await stored(page)).includes('gbq_settings_v1'), 'settings are still there');
  await done(page);
}

eq(errs, [], 'no page errors and nothing asked of the network');
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
