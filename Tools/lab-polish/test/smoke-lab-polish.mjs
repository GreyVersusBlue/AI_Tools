// smoke-lab-polish.mjs — the ML-85 polish batch on the science lab tools (AI-301).
//
//   node Tools/lab-polish/test/smoke-lab-polish.mjs        (port 9432)
//
// One small thing per page, each measured on the running page:
//   065  the column-name boxes in the editor are wide enough to type in
//   059  the sample measure names its unit in parentheses, so the 059 -> 065 hand-off gets units
//   038  a "Send to a lab report" button of its own
//   013  Reveal all lists the hazards by their numbers; rule 5 carries the eyewash picture
//   074  a disabled Show-what-it-means button looks and feels disabled
//   073  a disabled .ics button looks disabled; a long rubric descriptor is not scrolled in its box
//   022  a schedule started on a later day is numbered 1 to N, whatever the day count, and heading and columns agree; no sideways scroll shuffled or with the schedule at 360 and 1024; the button says Undo; the note is off the paper
// and, for all seven pages, no sideways scroll at 360 px. Run it with and without
// FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf. Every word here is invented.

/* global LabRules -- 013 page global, read inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9432;
const BASE = `http://127.0.0.1:${PORT}`;
const T = f => BASE + '/Tools/' + f;
const PAGES = ['065-lab-report-template-builder.html', '059-experiment-design-planner.html', '038-data-chart-builder.html',
  '013-lab-safety-contract-tracker.html', '074-science-safety-label-maker.html', '073-science-fair-project-tracker.html',
  '022-lab-group-role-randomizer.html'];

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Lab polish batch (AI-301)');
const server = await serve(PORT);
const browser = await launch();
const errors = [];
const open = async (file, w = 1280, h = 800, init) => {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  page.on('pageerror', e => errors.push(file + ': ' + e));
  if (init) await page.addInitScript(init);
  await page.goto(T(file), { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
};

// ---- 360 px: no sideways scroll
for (const f of PAGES) {
  const page = await open(f, 360, 740);
  const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(m[0] <= m[1], `${f.slice(0, 3)}: no sideways scroll at 360 px (scrollWidth ${m[0]}, clientWidth ${m[1]})`);
  await page.close();
}

// ---- 065
for (const w of [1280, 1024, 360]) {
  const page = await open(PAGES[0], w, 800);
  const widths = await page.evaluate(() => [...document.querySelectorAll('#columnsWrap .col-row input[data-field="text"]')].map(i => Math.round(i.getBoundingClientRect().width)));
  ok(widths.length >= 2 && widths.every(x => x >= (w === 360 ? 150 : 120)), `065 at ${w}: column-name boxes are wide enough: ${widths.join(',')}`);
  await page.close();
}

// ---- 059
{
  const page = await open(PAGES[1]);
  ok(/\(seconds\)/.test(await page.getAttribute('#measure', 'placeholder')), '059: the placeholder example carries its unit in parentheses');
  const cols = await page.evaluate(() => Handoffs.from('scientific-method-planner')[0].transform({ title: 't', question: 'q', trials: 3, measure: 'a stopwatch (seconds)' }).columns);
  eq(cols && cols[1] && cols[1].units, 'seconds', '059: the sample measure gives the Measurement column units');
  const src = await page.evaluate(() => fetch(location.href).then(r => r.text()));
  ok(/measure: 'a stopwatch \(seconds\)'/.test(src), '059: the sample plan uses it');
  await page.close();
}

// ---- 038
{
  const page = await open(PAGES[2], 1280, 900, () => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }; });
  ok(await page.$('#labReportBtn') !== null, '038: Send to a lab report is a button');
  eq((await page.textContent('#labReportBtn')).trim(), 'Send to a lab report', '038: its words');
  await page.click('#labReportBtn');
  ok(/Paste a table first/.test(await page.textContent('#shareNote')) && (await page.evaluate(() => window.__opened.length)) === 0, '038: with nothing pasted it says so and opens nothing');
  await page.fill('#data-input', 'Trial\tTemp (C)\n1\t20\n2\t30');
  await page.dispatchEvent('#data-input', 'input');
  await settle(page, 300);
  await page.click('#labReportBtn');
  const urls = await page.evaluate(() => window.__opened);
  ok(urls.length === 1 && /065-lab-report-template-builder/.test(urls[0] || ''), '038: with a table it opens the lab report builder: ' + urls[0]);
  await page.close();
}

// ---- 013
{
  const page = await open(PAGES[3], 1280, 900);
  await page.evaluate(() => document.getElementById('sceneCard').scrollIntoView());
  const spots = await page.$$('#sceneSvg .hz-spot');
  await spots[spots.length - 1].click({ force: true });
  await page.click('#sceneRevealBtn');
  const nums = await page.$$eval('#sceneFound li', ls => ls.map(l => l.value));
  ok(nums.length === 12 && nums.every((n, i) => n === i + 1), '013: the list after Reveal all reads 1 to 12: ' + nums.join(','));
  const sym = await page.evaluate(() => LabRules.RULES[4].symbol);
  eq(sym, 'eyewash', '013: rule 5 carries the eyewash picture');
  await page.close();
}

// ---- 074
{
  const page = await open(PAGES[4], 1280, 900);
  await page.click('#cardsBtn'); await settle(page, 300);
  const st = await page.evaluate(() => { const b = document.getElementById('showMeaningBtn'); const c = getComputedStyle(b); return { dis: b.disabled, cur: c.cursor, op: c.opacity }; });
  ok(st.dis && st.cur === 'not-allowed' && Number(st.op) < 1, '074: a disabled Show-what-it-means looks disabled: ' + JSON.stringify(st));
  await page.close();
}

// ---- 073
{
  const page = await open(PAGES[5], 1280, 900);
  const st = await page.evaluate(() => { const b = document.getElementById('icsBtn'); const c = getComputedStyle(b); return { dis: b.disabled, cur: c.cursor, op: c.opacity }; });
  ok(st.dis && st.cur === 'not-allowed' && Number(st.op) < 1, '073: the disabled .ics button looks disabled: ' + JSON.stringify(st));
  await page.click('#judgeStartBtn'); await settle(page, 400);
  await page.evaluate(() => { const d = document.querySelector('details.jd-rubric'); if (d) d.open = true; });
  const long = 'The student states a testable question, names one thing changed and one thing measured, explains why the plan is a fair test, and connects the result back to the question in two or more full sentences of their own. '.repeat(2);
  const t = page.locator('.jd-levels textarea').first();
  await t.fill(long); await t.dispatchEvent('input'); await settle(page, 200);
  const sc = await page.evaluate(() => [...document.querySelectorAll('.jd-levels textarea')].map(x => x.scrollHeight - x.clientHeight));
  ok(sc.length >= 4 && sc.every(d => d <= 2), '073: no rubric box scrolls (overflow px: ' + sc.join(',') + ')');
  await page.close();
}

// ---- 022
{
  const page = await open(PAGES[6], 1400, 1000);
  await page.fill('#namesInput', ['Jo Kerr', 'Kai Lam', 'Lu Mena', 'Mo Ness', 'Nia Odom', 'Oz Park'].join('\n'));
  await page.dispatchEvent('#namesInput', 'input');
  await page.fill('#splitValue', '2'); await page.dispatchEvent('#splitValue', 'input');
  await page.click('#shuffleBtn'); await settle(page, 250);
  eq((await page.textContent('#undoBtn')).trim(), 'Undo', '022: the button says Undo');
  await page.click('#rotateDayBtn'); await settle(page, 250);
  await page.click('#rotateDayBtn'); await settle(page, 250);   // Day 3
  await page.fill('#schedDays', '6');
  await page.click('#scheduleBtn'); await settle(page, 250);
  const head = await page.evaluate(() => [...document.querySelector('#resultsArea .sched-group').querySelectorAll('th')].map(x => x.textContent));
  ok(head.length === 7 && head.slice(1).every(h => { const n = Number(h.replace('Day ', '')); return n >= 1 && n <= 6; }) && new Set(head).size === 7,
    `022: a six-day schedule from a later day is numbered 1 to 6: ${head.join(', ')}`);
  await page.emulateMedia({ media: 'print' });
  ok(await page.$eval('.sched-note', n => getComputedStyle(n).display === 'none'), '022: the on-screen note is off the printed schedule');
  await page.close();
}

// ---- 022 (AI-311): the heading and the columns agree after any number of rotations, for every length
{
  const page = await open(PAGES[6], 1400, 1000);
  await page.fill('#namesInput', ['Jo Kerr', 'Kai Lam', 'Lu Mena', 'Mo Ness', 'Nia Odom', 'Oz Park'].join('\n'));
  await page.dispatchEvent('#namesInput', 'input');
  await page.fill('#splitValue', '2'); await page.dispatchEvent('#splitValue', 'input');
  await page.click('#shuffleBtn'); await settle(page, 250);
  const bad = [];
  let checked = 0;
  for (let rot = 0; rot <= 9; rot++) {
    if (rot) { await page.click('#rotateDayBtn'); await settle(page, 120); }
    for (let n = 2; n <= 6; n++) {
      await page.fill('#schedDays', String(n));
      await page.click('#scheduleBtn'); await settle(page, 80);
      const r = await page.evaluate(() => ({
        h: document.querySelector('#resultsArea .sched-head h2').textContent,
        cols: [...document.querySelector('#resultsArea .sched-group').querySelectorAll('th')].slice(1).map(x => Number(x.textContent.replace('Day ', ''))),
        today: document.querySelector('#resultsArea') && document.body.textContent.includes('Day')
      }));
      const first = r.cols[0];
      const want = Array.from({ length: n }, (_, i) => ((first - 1 + i) % n) + 1);
      const headOk = first === 1 ? r.h === 'Rotation schedule, days 1 to ' + n : r.h === 'Rotation schedule, ' + n + ' days, starting on Day ' + first;
      checked++;
      if (!(r.cols.length === n && JSON.stringify(r.cols) === JSON.stringify(want) && first >= 1 && first <= n && headOk)) bad.push(`rot ${rot} n ${n}: "${r.h}" | ${r.cols.join(',')}`);
      await page.click('#schedCloseBtn'); await settle(page, 60);
    }
  }
  ok(bad.length === 0 && checked === 50, `022: heading and columns agree for 10 rotations x 5 lengths (${checked} checked): ${bad.slice(0, 3).join(' ; ')}`);
  // the last state: day 10 of a 4-day schedule reads "starting on Day 2", not Day 10
  await page.fill('#schedDays', '4'); await page.click('#scheduleBtn'); await settle(page, 120);
  const h = await page.textContent('#resultsArea .sched-head h2');
  ok(/starting on Day 2$/.test(h) && !/Day (7|8|9|10)\b/.test(h), '022: day 10 of a 4-day schedule starts on Day 2: ' + h);
  await page.close();
}

// ---- 022 (AI-311): no sideways scroll with groups shuffled, and with the schedule shown, at 360 and 1024
for (const w of [360, 1024]) {
  for (const sched of [false, true]) {
    const page = await open(PAGES[6], w, 800);
    await page.fill('#namesInput', ['Jo Kerr', 'Kai Lam', 'Lu Mena', 'Mo Ness', 'Nia Odom', 'Oz Park', 'Pat Quinn', 'Rae Soto'].join('\n'));
    await page.dispatchEvent('#namesInput', 'input');
    await page.fill('#splitValue', '2'); await page.dispatchEvent('#splitValue', 'input');
    await page.click('#shuffleBtn'); await settle(page, 250);
    if (sched) { await page.fill('#schedDays', '6'); await page.click('#scheduleBtn'); await settle(page, 250); }
    const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(m[0] <= m[1], `022 at ${w}: no sideways scroll with ${sched ? 'the six-day schedule shown' : 'groups shuffled'} (scrollWidth ${m[0]}, clientWidth ${m[1]})`);
    if (sched && w === 360) {
      const lab = await page.evaluate(() => [...document.querySelector('#resultsArea .sched-group tbody tr').querySelectorAll('td[data-day]')].map(x => x.getAttribute('data-day')));
      ok(lab.length === 6, '022 at 360: each schedule cell carries its day label when the columns stack: ' + lab.join(','));
    }
    await page.close();
  }
}

ok(errors.length === 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
