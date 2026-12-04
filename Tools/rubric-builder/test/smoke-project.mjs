// smoke-project.mjs — the rubric builder's projector view (G17).
//
//   node Tools/rubric-builder/test/smoke-project.mjs
//
// Two Stage mounts (_shared/stage.js): "Project rubric" in Build mode puts the
// previewed rubric on the projector in large type, and "Project reteach list"
// in Class scoring does the same for the class average per criterion, lowest
// first. What matters most is a negative: the reteach projection is criteria,
// averages and counts only, so it is checked against a class whose students
// have distinctive names and a comment that must not appear either.
//
// Headless Chromium grants requestFullscreen from a click; a Playwright
// Escape does not leave REAL fullscreen (that key is the browser's), so the
// real exit is the button and Escape is checked on the refused-fullscreen
// fallback, as Tools/stage/test/smoke-stage-rollout.mjs does.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8796;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/003-rubric-builder.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const RUBRIC = 'Projector Essay';
const NAMES = ['Zephyrine Quackenbush', 'Marisol Okonkwo-Lindqvist', 'Tobias Fairweather'];
const SECRET = 'PRIVATE-COMMENT-7731';
const FIXTURE = {
  name: RUBRIC, title: 'Argument Essay',
  levels: [
    { id: 'L1', label: 'Beginning', points: 1 },
    { id: 'L2', label: 'Developing', points: 2 },
    { id: 'L3', label: 'Proficient', points: 3 },
    { id: 'L4', label: 'Exemplary', points: 4 },
  ],
  criteria: [
    { id: 'c1', name: 'Thesis', weight: 1, studentCells: {}, commentBank: [],
      cells: { L1: 'No clear claim.', L2: 'Claim is vague.', L3: 'Clear, arguable claim.', L4: 'Precise, nuanced claim.' } },
    { id: 'c2', name: 'Evidence', weight: 1, studentCells: {}, commentBank: [],
      cells: { L1: 'Evidence is missing or unrelated to the claim.', L2: 'Some evidence, loosely tied.', L3: 'Relevant evidence for each point.', L4: 'Well-chosen evidence, explained.' } },
    { id: 'c3', name: 'Organization', weight: 1, studentCells: {}, commentBank: [],
      cells: { L1: 'Hard to follow.', L2: 'Some order.', L3: 'Logical order.', L4: 'Order builds the argument.' } },
  ],
  showStudentText: false,
};
// Evidence is lowest (avg 1.67 / 4), then Organization (3), then Thesis (3.33).
const SCORES = {
  [NAMES[0]]: { student: NAMES[0], overallComment: SECRET, selections: { c1: { levelId: 'L4', half: false, comment: SECRET }, c2: 'L1', c3: 'L3' } },
  [NAMES[1]]: { student: NAMES[1], overallComment: '', selections: { c1: 'L3', c2: 'L2', c3: 'L3' } },
  [NAMES[2]]: { student: NAMES[2], overallComment: '', selections: { c1: 'L3', c2: 'L2', c3: 'L3' } },
};

const seed = (withScores) => ({ fixture: FIXTURE, scores: withScores ? SCORES : null, name: RUBRIC });
async function openSeeded(page, withScores, { refuse = false } = {}) {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(({ fixture, scores, name }) => {
    localStorage.clear();
    localStorage.setItem('gvb-rubric-builder:list', JSON.stringify([name]));
    localStorage.setItem('gvb-rubric-builder:data:' + name, JSON.stringify(fixture));
    localStorage.setItem('gvb-rubric-builder:current', name);
    if (scores) localStorage.setItem('gvb-rubric-builder:scores:' + name, JSON.stringify(scores));
  }, seed(withScores));
  if (refuse) {
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('Fullscreen request denied')); };
    });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 400);
}

const stageState = (page, sel, btnSel) => page.evaluate(({ sel, btnSel }) => {
  const el = document.querySelector(sel);
  const btn = document.querySelector(btnSel);
  const r = el.getBoundingClientRect();
  return {
    on: el.classList.contains('is-fullscreen'),
    fallback: el.classList.contains('stage-fallback'),
    fs: document.fullscreenElement ? document.fullscreenElement.id : null,
    body: document.body.classList.contains('stage-presenting'),
    btnText: (btn.textContent || '').trim(),
    btnInStage: el.contains(btn),
    w: Math.round(r.width), h: Math.round(r.height),
  };
}, { sel, btnSel });

const server = await serve(PORT);
const browser = await launch();
console.log('Rubric Builder — projector view of the rubric and the reteach list');

try {
  /* ── Build mode: Project rubric ───────────────────────────────────────── */
  {
    const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    await openSeeded(page, true);

    eq((await page.textContent('#projectRubricBtn')).trim(), 'Project rubric', 'the Build-mode button is labelled');
    ok(await page.evaluate(() => !!window.Stage), '_shared/stage.js is loaded');
    const before = await page.innerHTML('#previewArea');
    ok(before.includes('Precise, nuanced claim.'), 'the preview shows the fixture rubric');

    await page.click('#projectRubricBtn');
    await settle(page, 400);
    let s = await stageState(page, '#rubricStage', '#projectRubricBtn');
    ok(s.on, 'Project rubric puts .is-fullscreen on #rubricStage');
    eq(s.fs, 'rubricStage', 'the browser granted real fullscreen to #rubricStage');
    ok(s.body, '<body> carries stage-presenting');
    eq(s.btnText, 'Exit projector', 'the button reads Exit projector while projecting');
    ok(s.btnInStage, 'the exit button is inside the projected stage');
    ok(s.w >= 1900 && s.h >= 1060, `the stage fills the screen (${s.w}x${s.h})`);

    const look = await page.evaluate(() => {
      const td = document.querySelector('#rubricStage .rubric-table td');
      const sheet = document.querySelector('#rubricStage .rubric-sheet');
      return {
        font: parseFloat(getComputedStyle(td).fontSize),
        off: sheet.classList.contains('paper-sheet-off'),
        shadow: getComputedStyle(sheet).boxShadow,
      };
    });
    ok(look.font >= 30, `rubric cells are projector size at 1920 wide (${look.font}px)`);
    ok(look.off, 'the projected sheet follows the theme (.paper-sheet-off)');
    eq(look.shadow, 'none', 'no paper shadow on the projector');

    const v = await a11yScan(page);
    ok(v.length === 0, 'axe: no serious violation while the rubric is projected' + (v.length ? ' — ' + v.map(x => x.id).join(', ') : ''));

    // Dark theme while projected: the table takes the dark card, not white paper.
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
    await settle(page, 200);
    const dark = await page.evaluate(() => {
      const td = document.querySelector('#rubricStage .rubric-table td');
      return { bg: getComputedStyle(td).backgroundColor, card: getComputedStyle(document.documentElement).getPropertyValue('--card').trim() };
    });
    ok(dark.bg !== 'rgb(255, 255, 255)', `in dark theme the projected cells are not white (${dark.bg})`);
    const vd = await a11yScan(page);
    ok(vd.length === 0, 'axe: no serious violation in dark theme while projected' + (vd.length ? ' — ' + vd.map(x => x.id).join(', ') : ''));
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });

    await page.click('#projectRubricBtn');
    await settle(page, 400);
    s = await stageState(page, '#rubricStage', '#projectRubricBtn');
    ok(!s.on && s.fs === null && !s.body, 'Exit projector leaves fullscreen');
    eq(s.btnText, 'Project rubric', 'the button reads Project rubric again');
    ok(!s.btnInStage, 'the button went back to the Print card');
    const after = await page.innerHTML('#previewArea');
    eq(after, before, 'the print preview #previewArea is unchanged after projecting');

    // F toggles the Build stage; the Class stage does not answer it here.
    await page.click('#printFormat'); await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('f');
    await settle(page, 400);
    s = await stageState(page, '#rubricStage', '#projectRubricBtn');
    ok(s.on, 'F projects the rubric in Build mode');
    ok(!(await stageState(page, '#reteachStage', '#projectReteachBtn')).on, 'F does not project the reteach list in Build mode');
    await page.keyboard.press('f');
    await settle(page, 400);
    ok(!(await stageState(page, '#rubricStage', '#projectRubricBtn')).on, 'F again leaves');

    const v2 = await a11yScan(page);
    ok(v2.length === 0, 'axe: no serious violation after leaving' + (v2.length ? ' — ' + v2.map(x => x.id).join(', ') : ''));
    await page.close();
  }

  /* ── Build mode, fullscreen refused: the overlay, and Escape ─────────── */
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await openSeeded(page, true, { refuse: true });
    await page.click('#projectRubricBtn');
    await settle(page, 400);
    let s = await stageState(page, '#rubricStage', '#projectRubricBtn');
    ok(s.on && s.fallback, 'refused fullscreen falls back to the overlay with .is-fullscreen');
    ok(s.w >= 1270 && s.h >= 710, `the overlay fills the viewport (${s.w}x${s.h})`);
    await page.keyboard.press('Escape');
    await settle(page, 300);
    s = await stageState(page, '#rubricStage', '#projectRubricBtn');
    ok(!s.on && !s.body, 'Escape leaves the rubric overlay');
    await page.close();
  }

  /* ── Class mode: Project reteach list, no student names ──────────────── */
  {
    const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    await openSeeded(page, false);
    await page.click('#modeClassBtn');
    await settle(page, 300);
    ok(await page.isDisabled('#projectReteachBtn'), 'Project reteach list is disabled with nobody scored');
    ok(/score at least one student/i.test(await page.getAttribute('#projectReteachBtn', 'title') || ''), 'the disabled button says why in its title');
    await page.close();
  }
  {
    const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    await openSeeded(page, true);
    await page.click('#modeClassBtn');
    await settle(page, 300);
    ok(!(await page.isDisabled('#projectReteachBtn')), 'Project reteach list is enabled once students are scored');
    // The control for the negatives below: the names ARE on the page, in the grid.
    ok((await page.textContent('#classGridTable')).includes(NAMES[0]), 'the class grid shows the fixture names (so their absence below means something)');
    const screenRows = await page.$$eval('#analyticsList li', lis => lis.map(li => li.textContent));
    ok(/^Evidence/.test(screenRows[0] || ''), 'the on-screen list is lowest first (Evidence)');
    ok(screenRows[0].includes('1.67 / 4 (41.67%, n=3)') || /\(\d[\d.]*%, n=3\)/.test(screenRows[0]), `the on-screen numbers read as before (${screenRows[0]})`);

    await page.click('#projectReteachBtn');
    await settle(page, 400);
    let s = await stageState(page, '#reteachStage', '#projectReteachBtn');
    ok(s.on, 'Project reteach list puts .is-fullscreen on #reteachStage');
    eq(s.fs, 'reteachStage', 'the browser granted real fullscreen to #reteachStage');
    eq(s.btnText, 'Exit projector', 'the reteach button reads Exit projector');

    const projected = await page.evaluate(() => {
      const el = document.getElementById('reteachStage');
      // innerText: only what is rendered on the projector.
      return { text: el.innerText, html: el.innerHTML };
    });
    for (const n of NAMES) {
      ok(!projected.text.includes(n) && !projected.html.includes(n), `the projected reteach list does not contain "${n}"`);
      for (const part of n.split(/[\s-]+/)) ok(!projected.html.includes(part), `…nor the name part "${part}"`);
    }
    ok(!projected.html.includes(SECRET), 'the projected reteach list carries no student comment');
    ok(projected.text.includes('Where to reteach: Argument Essay'), 'the projection is titled with the rubric');
    ok(/3 students scored/.test(projected.text), 'the projection says 3 students scored');
    ok(projected.text.includes('Lowest average: Evidence. Beginning means: Evidence is missing or unrelated to the claim.'),
      'the projection quotes the lowest level of the reteach criterion');
    const order = await page.$$eval('#reteachStage .analytics-list li', lis => lis.map(li => li.textContent.split(/[—(]/)[0].trim()));
    ok(order[0].startsWith('Evidence') && order[1].startsWith('Organization') && order[2].startsWith('Thesis'),
      `projected criteria lowest first (${order.join(' | ')})`);
    const big = await page.evaluate(() => ({
      li: parseFloat(getComputedStyle(document.querySelector('#reteachStage .analytics-list li')).fontSize),
      pct: parseFloat(getComputedStyle(document.querySelector('#reteachStage .analytics-pct')).fontSize),
    }));
    const bar = await page.evaluate(() => {
      const b = document.querySelector('#reteachStage .analytics-bar');
      return { w: b.getBoundingClientRect().width, wrap: b.parentElement.getBoundingClientRect().width };
    });
    ok(bar.w > 0.3 * bar.wrap && bar.w < 0.55 * bar.wrap, `the lowest row's bar is drawn at its percent (${Math.round(bar.w)} of ${Math.round(bar.wrap)}px, 41.67%)`);
    ok(big.li >= 30, `reteach rows are projector size (${big.li}px)`);
    ok(big.pct > big.li, `the percent is shown bigger than the row (${big.pct}px)`);

    const v = await a11yScan(page);
    ok(v.length === 0, 'axe: no serious violation while the reteach list is projected' + (v.length ? ' — ' + v.map(x => x.id).join(', ') : ''));

    await page.click('#projectReteachBtn');
    await settle(page, 400);
    s = await stageState(page, '#reteachStage', '#projectReteachBtn');
    ok(!s.on && s.fs === null, 'Exit projector leaves the reteach projection');
    ok(!(await page.isVisible('#reteachDetail')), 'the projector-only lines are hidden on screen');
    const v2 = await a11yScan(page);
    ok(v2.length === 0, 'axe: no serious violation in Class mode after leaving' + (v2.length ? ' — ' + v2.map(x => x.id).join(', ') : ''));
    await page.close();
  }
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await openSeeded(page, true, { refuse: true });
    await page.click('#modeClassBtn');
    await settle(page, 300);
    await page.click('#projectReteachBtn');
    await settle(page, 400);
    let s = await stageState(page, '#reteachStage', '#projectReteachBtn');
    ok(s.on && s.fallback, 'reteach: refused fullscreen falls back to the overlay');
    await page.keyboard.press('Escape');
    await settle(page, 300);
    s = await stageState(page, '#reteachStage', '#projectReteachBtn');
    ok(!s.on, 'Escape leaves the reteach overlay');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
