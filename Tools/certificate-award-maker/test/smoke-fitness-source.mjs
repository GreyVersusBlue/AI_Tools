// smoke-fitness-source.mjs — 042's "Fill from a threshold" reads 060's Fitness Tracker (wishlist WG19).
//
//   node Tools/certificate-award-maker/test/smoke-fitness-source.mjs
//
// What it pins:
//   - the two new sources, "Fitness Tracker: improved by at least" and "Fitness Tracker: reached a band":
//     the class list is 060's classes, a Test event list appears, a Band list appears for the band source,
//     the date range goes away (it means nothing for a pre/post test);
//   - growth fills the batch box with exactly the students who improved by the number, a count (+3) and a
//     time (seconds faster), best first; a student with no post-test is never listed; a tie at the limit counts;
//   - a band fills with everyone at that band OR BETTER on their newest result (the post-test if there is
//     one); an event with no bands is not offered for the band source;
//   - the default reason follows the event, the number and the band ("for improving 3 in Push-ups", "for
//     reaching Meets in Push-ups"), and a typed reason is kept;
//   - a v1 sheet (no classes) reads as the class "My class", and nothing is written to 060's key, ever;
//   - no 060 data: a line says so and Fill is off; the old sources still work;
//   - axe finds nothing serious, and the page does not scroll sideways at 360 px.
//
// Every name is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10361;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_ = `${BASE}/Tools/042-certificate-award-maker.html`;
const FSAT = 'fsat_tracker_v1';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const preset = {
  name: 'Honor Roll', theme: 'elegant', border: 'double-line', logo: '', mode: 'single', studentName: '',
  batchNames: '', awardTitle: 'Most Improved', awardTitleCustom: '', reason: 'For steady work',
  certDate: '2026-12-01', signature: 'Ms. Invented', signatureImage: '', qrUrl: '', orientation: 'landscape', perPage: 1,
  showGuides: false, stockInset: 0,
};
const BANDS = [{ label: 'Developing', min: 0 }, { label: 'Meets', min: 10 }, { label: 'Exceeds', min: 20 }];
const MILE_BANDS = [{ label: 'Developing', min: 900 }, { label: 'Meets', min: 720 }, { label: 'Exceeds', min: 570 }];
const FIT = {
  v: 2, current: 'Period 3',
  classes: {
    'Period 3': {
      roster: ['Ana Reyes', 'Ben Okafor', 'Cai Lindqvist', 'Dee Marsh', 'Eli Park'],
      events: [
        { id: 'ep', name: 'Push-ups', type: 'count', bands: BANDS },
        { id: 'em', name: 'Mile Run', type: 'time', bands: MILE_BANDS },
        { id: 'es', name: 'Sit-ups', type: 'count' }
      ],
      results: {
        'Ana Reyes|ep': '8', 'Ben Okafor|ep': '12', 'Cai Lindqvist|ep': '19', 'Dee Marsh|ep': '5', 'Eli Park|ep': '25',
        'Ana Reyes|em': '13:10', 'Ben Okafor|em': '11:00', 'Cai Lindqvist|em': '9:40'
      },
      post: {
        'Ana Reyes|ep': '14', 'Ben Okafor|ep': '12', 'Cai Lindqvist|ep': '22', 'Dee Marsh|ep': '8',
        'Ana Reyes|em': '12:05', 'Ben Okafor|em': '11:30', 'Cai Lindqvist|em': '9:20'
      }
    },
    'Period 5': { roster: ['Fay Nolan'], events: [{ id: 'q', name: 'Laps', type: 'count' }], results: { 'Fay Nolan|q': '3' }, post: { 'Fay Nolan|q': '9' } }
  }
};
const V1 = {
  roster: ['Gus Tran', 'Hana Bell'],
  events: [{ id: 'e1', name: 'Push-ups', type: 'count' }],
  results: { 'Gus Tran|e1': '5', 'Hana Bell|e1': '9' }
};

async function open(seed, { width = 1400, height = 1000 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(([s]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
    window.__confirms = 0;
    window.confirm = () => { window.__confirms++; return true; };
  }, [seed]);
  await page.goto(URL_, { waitUntil: 'load' });
  await settle(page);
  return page;
}
const opts = (page, sel) => page.$$eval(sel + ' option', o => o.map(x => x.value));
const box = page => page.inputValue('#batchNames');
const base = extra => ({
  'gvb-certificate-maker:list': ['Honor Roll'], 'gvb-certificate-maker:current': 'Honor Roll',
  'gvb-certificate-maker:data:Honor Roll': preset, ...extra
});

const server = await serve(PORT);
const browser = await launch();
try {
  console.log('042 — Fill from a threshold reads the Fitness Tracker');
  let page = await open(base({ [FSAT]: FIT }));
  const before = await page.evaluate(k => localStorage.getItem(k), FSAT);

  /* the sources and what shows for each */
  const sources = await opts(page, '#thSource');
  ok(sources.includes('fitness-growth') && sources.includes('fitness-band'), 'the Source list offers both fitness sources');
  eq(await page.$eval('#thFitness', e => e.hidden), true, 'points is the default and shows no fitness fields');
  await page.selectOption('#thSource', 'fitness-growth');
  await settle(page, 80);
  eq((await opts(page, '#thSection')).join('|'), 'Period 3|Period 5', 'growth: the classes are 060’s');
  eq(await page.$eval('#thFitness', e => e.hidden), false, 'growth: the Test event list shows');
  eq(await page.$eval('#thBandWrap', e => e.hidden), true, 'growth: no band list');
  eq(await page.$eval('#thDates', e => e.hidden), true, 'growth: the date range is gone');
  eq(await page.$eval('#thMinWrap', e => e.hidden), false, 'growth: the number box shows');
  eq(await page.textContent('label[for="thMin"]'), 'Improved by at least', 'growth: the number box says what it means');
  eq((await opts(page, '#thEvent')).join('|'), 'ep|em|es', 'growth: every event of the class is offered');

  /* growth on a count event */
  await page.selectOption('#thSection', 'Period 3');
  await page.selectOption('#thEvent', 'ep');
  await page.fill('#thMin', '3');
  await page.dispatchEvent('#thMin', 'input');
  eq(await page.inputValue('#thReason'), 'for improving 3 in Push-ups', 'growth: the reason follows the number and the event');
  await page.click('#thFill');
  eq(await box(page), 'Ana Reyes, for improving 3 in Push-ups\nCai Lindqvist, for improving 3 in Push-ups\nDee Marsh, for improving 3 in Push-ups', 'growth: +6, then +3 twice (a tie at the limit counts), best first then by name; Ben (0) and Eli (no post-test) are not listed');
  ok(/3 students/.test(await page.textContent('#thMsg')), 'growth: the count is shown');

  /* growth on a time event: seconds */
  await page.selectOption('#thEvent', 'em');
  await settle(page, 60);
  ok(/seconds/.test(await page.textContent('#thMinHint')) && !(await page.$eval('#thMinHint', e => e.hidden)), 'growth: a time event says the number is seconds');
  await page.fill('#thMin', '60');
  await page.dispatchEvent('#thMin', 'input');
  eq(await page.inputValue('#thReason'), 'for improving 60 seconds in Mile Run', 'growth: a time event’s reason says seconds');
  await page.click('#thFill');
  eq(await box(page), 'Ana Reyes, for improving 60 seconds in Mile Run', 'growth: 65 s faster clears 60; Cai (20 s) does not; Ben got slower');
  eq(await page.evaluate(() => window.__confirms), 1, 'growth: a full box asks before it is replaced');

  /* nobody */
  await page.fill('#thMin', '500');
  await page.dispatchEvent('#thMin', 'input');
  await page.click('#thFill');
  ok(/No student/.test(await page.textContent('#thMsg')), 'growth: nobody over says so');
  eq(await box(page), 'Ana Reyes, for improving 60 seconds in Mile Run', 'growth: and leaves the box alone');

  /* a class with a single result and no pre/post pair */
  await page.selectOption('#thSection', 'Period 5');
  await settle(page, 60);
  eq((await opts(page, '#thEvent')).join('|'), 'q', 'growth: the other class offers its own events');
  await page.fill('#thMin', '5');
  await page.dispatchEvent('#thMin', 'input');
  await page.click('#thFill');
  eq(await box(page), 'Fay Nolan, for improving 5 in Laps', 'growth: Period 5 is read apart from Period 3 (+6)');
  await page.selectOption('#thSection', 'Period 3');

  /* typed reason survives */
  await page.fill('#thReason', 'for working hard');
  await page.selectOption('#thEvent', 'ep');
  await page.fill('#thMin', '3');
  await page.dispatchEvent('#thMin', 'input');
  eq(await page.inputValue('#thReason'), 'for working hard', 'a typed reason is kept when the event or number changes');

  /* bands */
  await page.fill('#thReason', '');
  await page.dispatchEvent('#thReason', 'input');
  await page.selectOption('#thSource', 'fitness-band');
  await settle(page, 80);
  eq(await page.$eval('#thBandWrap', e => e.hidden), false, 'band: the Band list shows');
  eq(await page.$eval('#thMinWrap', e => e.hidden), true, 'band: no number box');
  eq((await opts(page, '#thEvent')).join('|'), 'ep|em', 'band: only events that have bands are offered (not Sit-ups)');
  eq((await opts(page, '#thBand')).join('|'), 'Developing|Meets|Exceeds', 'band: the event’s bands, lowest first');
  await page.selectOption('#thEvent', 'ep');
  await page.selectOption('#thBand', 'Meets');
  await page.dispatchEvent('#thBand', 'change');
  eq(await page.inputValue('#thReason'), 'for reaching Meets in Push-ups', 'band: the reason names the band and the event');
  await page.click('#thFill');
  eq(await box(page).then(t => t.split('\n').map(l => l.split(',')[0]).join('|')), 'Ana Reyes|Ben Okafor|Cai Lindqvist|Eli Park', 'band: Meets or better on the newest result: Ana 14, Ben 12, Cai 22, Eli 25 (pre only); Dee 8 is Developing');
  await page.selectOption('#thBand', 'Exceeds');
  await page.dispatchEvent('#thBand', 'change');
  await page.click('#thFill');
  eq(await box(page).then(t => t.split('\n').map(l => l.split(',')[0]).join('|')), 'Cai Lindqvist|Eli Park', 'band: Exceeds is Cai 22 and Eli 25 only');
  await page.selectOption('#thEvent', 'em');
  await page.dispatchEvent('#thEvent', 'change');
  await settle(page, 60);
  eq((await opts(page, '#thBand')).join('|'), 'Developing|Meets|Exceeds', 'band: changing the event reloads its bands');
  await page.selectOption('#thBand', 'Exceeds');
  await page.dispatchEvent('#thBand', 'change');
  await page.click('#thFill');
  eq(await box(page).then(t => t.split('\n').map(l => l.split(',')[0]).join('|')), 'Cai Lindqvist', 'band, time: only the 9:20 mile is at or under 9:30');
  await page.selectOption('#thSection', 'Period 5');
  await settle(page, 60);
  ok(/no event with bands/.test(await page.textContent('#thMsg')) && await page.isDisabled('#thFill'), 'band: a class with no bands says so and Fill is off');
  eq(await page.evaluate(k => localStorage.getItem(k), FSAT), before, 'read-only: 060’s key is untouched');

  /* the old sources still work next to the new ones */
  await page.selectOption('#thSource', 'points');
  await settle(page, 60);
  eq(await page.$eval('#thFitness', e => e.hidden), true, 'back to points: the fitness fields go');
  eq(await page.$eval('#thDates', e => e.hidden), false, 'back to points: the date range returns');
  eq(await page.textContent('label[for="thMin"]'), 'At least', 'back to points: the number box is "At least" again');
  ok(/No Behavior/.test(await page.textContent('#thMsg')), 'back to points: with no 008 data it says so');

  const ax = await a11yScan(page);
  eq(ax.length, 0, `a11y: no serious or critical finding (${ax.map(v => v.id).join(', ')})`);
  eq(page.__errs.length, 0, 'no page errors: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();

  /* a v1 sheet reads as My class, and is never written */
  page = await open(base({ [FSAT]: V1 }));
  const v1Before = await page.evaluate(k => localStorage.getItem(k), FSAT);
  await page.selectOption('#thSource', 'fitness-growth');
  await settle(page, 60);
  eq((await opts(page, '#thSection')).join('|'), 'My class', 'v1: the sheet is the class My class');
  eq((await opts(page, '#thEvent')).join('|'), 'e1', 'v1: its event is offered');
  await page.click('#thFill');
  ok(/no student has both/.test(await page.textContent('#thMsg')), 'v1: no post-tests yet says so');
  eq(await page.evaluate(k => localStorage.getItem(k), FSAT), v1Before, 'v1: nothing is written back (still v1)');
  await page.context().close();

  /* no 060 data at all */
  page = await open(base({}));
  await page.selectOption('#thSource', 'fitness-growth');
  await settle(page, 60);
  ok(/No Fitness/.test(await page.textContent('#thMsg')), 'no data: a line says so');
  ok(await page.isDisabled('#thFill') && await page.isDisabled('#thSection'), 'no data: Fill and the class list are off');
  await page.selectOption('#thSource', 'fitness-band');
  await settle(page, 60);
  ok(/No Fitness/.test(await page.textContent('#thMsg')), 'no data, band source: the same line');
  await page.context().close();

  /* 360 px: no sideways scroll with a fitness source open */
  page = await open(base({ [FSAT]: FIT }), { width: 360, height: 740 });
  await page.selectOption('#thSource', 'fitness-band');
  await settle(page, 80);
  const sw = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(sw.sw <= sw.cw, `360px: the page does not scroll sideways (scrollWidth ${sw.sw}, clientWidth ${sw.cw})`);
  const inside = await page.evaluate(() => {
    const card = document.getElementById('thresholdCard').getBoundingClientRect();
    return Array.from(document.querySelectorAll('#thresholdCard select, #thresholdCard input, #thresholdCard button, #thresholdCard label'))
      .filter(e => e.getBoundingClientRect().width && (e.getBoundingClientRect().right > card.right + 1 || e.getBoundingClientRect().left < card.left - 1))
      .map(e => e.id || e.tagName);
  });
  eq(inside.join(','), '', '360px: every control in the card stays inside it');
  await page.context().close();
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
