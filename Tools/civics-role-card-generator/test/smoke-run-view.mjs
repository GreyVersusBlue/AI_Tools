// smoke-run-view.mjs — 050's "Run it" projector view (improvement list H09 part 2).
//
//   node Tools/civics-role-card-generator/test/smoke-run-view.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node …   (the only font CI has)
//
// What this suite holds down:
//
//   The view shows the agenda phase the class is on ("Phase 2 of 6"), its
//   name and teacher cue, and a countdown of that phase's minutes, on
//   Playwright's clock so every second is exact: Start, Pause, Next phase and
//   Back, each by button and by key, and "Time is up" when it runs out.
//
//   The tally's buttons are the ballot's own choices (blank ones skipped, at
//   most four, Aye / Nay / Abstain when there are none), with a running total,
//   Undo, and a Clear that Undo can take back.
//
//   Nothing is stored. Every localStorage value is the same after a whole
//   run of votes as before it; closing the view clears the tally, and
//   reopening starts it at zero. The phase survives a close; another template
//   loaded over the simulation starts again at phase 1.
//
//   It fits. For every phase of every built-in template, at 1280x720,
//   1920x1080 and 1024x768, every text line sits inside its own box and on
//   the screen, the blocks do not overlap, nothing scrolls, and at 1280x720
//   every text is 24px or larger. At 360px wide the page does not scroll
//   sideways, with the view shut or open.
//
//   axe finds nothing serious on the open view; no console errors; nothing
//   leaves the site.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9295;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/050-civics-role-card-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const view = page => page.evaluate(() => {
  const t = id => document.getElementById(id).textContent;
  const stage = document.getElementById('runStage');
  return {
    open: !stage.hidden,
    step: t('runStep'), phase: t('runPhase'), cue: t('runCue'),
    clock: t('runClock'), state: t('runState'), total: t('runTotal'),
    timeUp: stage.classList.contains('time-up'),
    clockShown: !document.getElementById('runClockBox').hidden,
    start: t('runStartBtn'),
    back: document.getElementById('runBackBtn').disabled,
    next: document.getElementById('runNextBtn').disabled,
    undo: document.getElementById('runUndoBtn').disabled,
    labels: Array.from(document.querySelectorAll('#runTally .tally-name')).map(n => n.textContent),
    counts: Array.from(document.querySelectorAll('#runTally .tally-count')).map(n => Number(n.textContent)),
    inert: document.getElementById('pageWrap').inert,
  };
});

const storage = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); }
  return JSON.stringify(o, Object.keys(o).sort());
});

async function loadTemplate(page, key) {
  await page.selectOption('#templateSelect', key);
  await page.click('#loadTemplateBtn');
  await settle(page);
}

console.log('Civics Role Card Generator — the Run it view');

/* ── 1. opening: phase 1 of the mock trial, its clock, its ballot's choices ─ */
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.on('dialog', d => d.accept());
await page.clock.install();
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page);
await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);

const before = await storage(page);
await page.click('#runBtn');
await settle(page);
let v = await view(page);
ok(v.open, 'Run it opens the projector view');
ok(v.inert, 'the editor behind it is inert while the view is open');
eq(v.step, 'Phase 1 of 6, 5 min', 'the view says which phase of how many, and its time box');
eq(v.phase, 'Set up the courtroom', 'the phase name');
ok(/Jury along one wall/.test(v.cue), 'and its teacher cue');
eq(v.clock, '5:00', 'the countdown starts at the phase\'s minutes');
eq(v.state, 'Space starts the timer', 'and waits to be started');
ok(v.back && !v.next, 'Back is off on the first phase, Next is on');
eq(v.labels.join(' / '), 'The search was allowed / The search was not allowed', 'the tally buttons are the ballot\'s choices');
eq(v.counts.join(','), '0,0', 'every count starts at zero');
eq(v.total, '0 votes counted', 'the running total');

/* ── 2. the countdown, by button and by key, on Playwright's clock ──────── */
await page.click('#runStartBtn');
await page.clock.runFor(61000);
v = await view(page);
eq(v.clock, '3:59', 'a minute and a second after Start the clock reads 3:59');
eq(v.start, 'Pause timer', 'the button offers Pause while it runs');
await page.click('#runStartBtn');
await page.clock.runFor(30000);
v = await view(page);
eq(v.clock, '3:59', 'paused, it holds');
eq(v.state, 'Paused', 'and says so');
await page.keyboard.press('Space');
await page.clock.runFor(240000);
v = await view(page);
eq(v.clock, '0:00', 'Space resumes it, and it runs out');
ok(v.timeUp, 'the view marks the phase as out of time');
eq(v.state, 'Time is up for this phase.', 'and says so in words');

await page.keyboard.press('ArrowRight');
await settle(page);
v = await view(page);
eq(v.step, 'Phase 2 of 6, 10 min', 'the right arrow moves to phase 2');
eq(v.phase, 'Opening statements', 'phase 2\'s name');
eq(v.clock, '10:00', 'with a fresh clock at its own minutes');
ok(!v.timeUp && v.state === 'Space starts the timer', 'stopped, and no longer out of time');
ok(!v.back, 'Back is on now');
await page.click('#runNextBtn');
await page.click('#runBackBtn');
await settle(page);
eq((await view(page)).step, 'Phase 2 of 6, 10 min', 'Next then Back lands on the same phase');
for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
await settle(page);
v = await view(page);
eq(v.step, 'Phase 6 of 6, 7 min', 'the arrows stop at the last phase');
ok(v.next, 'Next is off on the last phase');
for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
await settle(page);

/* ── 3. the tally: buttons, keys, Undo, Clear ───────────────────────────── */
await page.click('#runTally [data-tally="0"]');
await page.click('#runTally [data-tally="0"]');
await page.click('#runTally [data-tally="1"]');
await page.keyboard.press('2');
await page.keyboard.press('3');   // a third key on a two-choice ballot does nothing
await settle(page);
v = await view(page);
eq(v.counts.join(','), '2,2', 'two buttons and the 2 key counted; the 3 key, with no third choice, did not');
eq(v.total, '4 votes counted', 'the total follows');
await page.click('#runUndoBtn');
await settle(page);
eq((await view(page)).counts.join(','), '2,1', 'Undo takes back the last vote');
await page.keyboard.press('u');
await settle(page);
eq((await view(page)).counts.join(','), '2,0', 'U takes back the one before');
await page.click('#runClearBtn');
await settle(page);
eq((await view(page)).counts.join(','), '0,0', 'Clear tally zeroes it');
await page.click('#runUndoBtn');
await settle(page);
eq((await view(page)).counts.join(','), '2,0', 'and Undo brings the cleared count back');
for (let i = 0; i < 5; i++) await page.evaluate(() => document.getElementById('runUndoBtn').click());   // a disabled button ignores the click
await settle(page);
v = await view(page);
eq(v.counts.join(','), '0,0', 'undoing past the first vote stops at zero');
ok(v.undo, 'and Undo turns itself off');

/* ── 4. nothing is stored; closing clears the tally, keeps the phase ────── */
await page.keyboard.press('1');
await page.keyboard.press('1');
await page.keyboard.press('ArrowRight');   // phase 2, so reopening can show the phase was kept
await settle(page);
eq(await storage(page), before, 'every localStorage value is unchanged by running, timing and voting');
await page.click('#runCloseBtn');
await settle(page);
v = await view(page);
ok(!v.open, 'Close shuts the view');
ok(!v.inert, 'and gives the editor back');
eq(v.labels.length, 0, 'the tally is gone from the page');
eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'runBtn', 'focus returns to Run it');
eq(await storage(page), before, 'and closing writes nothing either');
await page.click('#runBtn');
await settle(page);
v = await view(page);
eq(v.counts.join(','), '0,0', 'reopened, the tally starts again at zero');
eq(v.step, 'Phase 2 of 6, 10 min', 'but the phase the class was on is kept while the page is open');
await page.keyboard.press('Escape');
await settle(page);
ok(!(await view(page)).open, 'Escape closes the view');

/* Playwright's paused clock holds every timer on that page, which axe and
   the click waits need, so the rest runs on a page with the real clock. */
const free = await prepPage(browser, BASE, { width: 1280, height: 720 });
free.on('dialog', d => d.accept());
await free.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(free);

/* ── 5. the tally's labels come from each ballot ────────────────────────── */
const LABELS = {
  presidential_election: 'Harbor Party / Prairie Party',
  legislative: 'Yea / Nay / Present (abstain)',
  city_council: 'Yea / Nay / Abstain',
  roman_senate: 'Aye / Nay',
  trade_negotiation: 'Accept / Reject',
};
for (const [key, want] of Object.entries(LABELS)) {
  await loadTemplate(free, key);
  await free.click('#runBtn');
  await settle(free);
  v = await view(free);
  eq(v.labels.join(' / '), want, `${key}: the tally offers the ballot's choices`);
  eq(v.step.slice(0, 12), 'Phase 1 of 6', `${key}: a newly loaded template starts at phase 1`);
  await free.click('#runCloseBtn');
}
// No choices typed: the tally falls back to Aye / Nay / Abstain. Five typed:
// it shows the first four.
await free.evaluate(() => {
  document.querySelectorAll('#kitWrap [data-del-opt]').forEach(() => {
    const b = document.querySelector('#kitWrap [data-del-opt]'); if (b) b.click();
  });
});
await free.click('#runBtn');
await settle(free);
eq((await view(free)).labels.join(' / '), 'Aye / Nay / Abstain', 'a ballot with no choices tallies Aye / Nay / Abstain');
await free.click('#runCloseBtn');
for (let i = 0; i < 5; i++) await free.click('#kitWrap [data-add-opt]');
await free.evaluate(() => {
  document.querySelectorAll('#kitWrap [data-bopt]').forEach((el, i) => {
    const want = ['Plan A', '', 'Plan B', 'Plan C', 'Plan D', 'Plan E']; el.value = i < want.length ? want[i] : '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
});
await free.click('#runBtn');
await settle(free);
eq((await view(free)).labels.join(' / '), 'Plan A / Plan B / Plan C / Plan D', 'blank choices are skipped and at most four are shown');
await free.click('#runCloseBtn');

/* ── 6. a simulation with no agenda ─────────────────────────────────────── */
await free.evaluate(() => {
  for (let b = document.querySelector('#kitWrap [data-del-phase]'); b; b = document.querySelector('#kitWrap [data-del-phase]')) b.click();
});
await free.click('#runBtn');
await settle(free);
v = await view(free);
eq(v.step, 'No agenda yet', 'with no agenda the view says so');
ok(!v.clockShown, 'and shows no clock');
await free.keyboard.press('1');
await settle(free);
eq((await view(free)).counts[0], 1, 'the tally still works');
await free.click('#runCloseBtn');

/* ── 7. it fits: every phase of every template, three projector sizes ───── */
const measure = (pg, minPx) => pg.evaluate(min => {
  const bad = [];
  const TOL = 0.75;
  const stage = document.getElementById('runStage');
  const main = document.getElementById('runMain');
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  const label = el => (el.id || el.className || el.tagName) + ': ' + (el.textContent || '').trim().slice(0, 30);
  if (main.scrollHeight > main.clientHeight + 1 || main.scrollWidth > main.clientWidth + 1) bad.push('the phase does not fit: it scrolls');
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!visible(el)) continue;
    const b = el.getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(n);
    for (const line of r.getClientRects()) {
      if (line.width === 0) continue;
      if (line.left < b.left - TOL || line.right > b.right + TOL || line.top < b.top - TOL || line.bottom > b.bottom + TOL) {
        bad.push('text outside its box ' + label(el)); break;
      }
      if (line.left < -TOL || line.right > vw + TOL || line.top < -TOL || line.bottom > vh + TOL) {
        bad.push('text off the screen ' + label(el)); break;
      }
    }
    if (min && parseFloat(getComputedStyle(el).fontSize) < min - 0.01) bad.push('under ' + min + 'px: ' + label(el) + ' ' + getComputedStyle(el).fontSize);
  }
  const groups = [main, document.querySelector('.run-live'), document.getElementById('runTally'),
    document.querySelector('.run-controls'), stage];
  for (const g of groups) {
    const kids = Array.from(g.children).filter(visible).map(k => [k, k.getBoundingClientRect()]).filter(([, k]) => k.width && k.height);
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const p = kids[i][1], q = kids[j][1];
      if (p.left < q.right - TOL && q.left < p.right - TOL && p.top < q.bottom - TOL && q.top < p.bottom - TOL) {
        bad.push('overlap: ' + label(kids[i][0]) + ' / ' + label(kids[j][0]));
      }
    }
  }
  return bad;
}, minPx);

const keys = await free.evaluate(() => Array.from(document.querySelectorAll('#templateSelect option')).map(o => o.value));
eq(keys.length, 16, 'fifteen templates and Blank to run');
let checked = 0;
const allBad = [];
for (const key of keys) {
  await loadTemplate(free, key);
  const phases = await free.evaluate(() => JSON.parse(localStorage.getItem('crcg:data:' + localStorage.getItem('crcg:current'))).agenda.length);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await free.setViewportSize({ width: w, height: h });
    await free.click('#runBtn');
    await settle(free, 40);
    for (let i = 0; i < phases; i++) {
      // a vote on every choice, so the counts are drawn at two digits' width too
      await free.evaluate(() => document.querySelectorAll('#runTally [data-tally]').forEach(b => { for (let n = 0; n < 12; n++) b.click(); }));
      const bad = await measure(free, w === 1280 ? 24 : 0);
      checked++;
      if (bad.length) allBad.push(`${key} phase ${i + 1} at ${w}x${h}: ` + bad.slice(0, 3).join('; '));
      await free.keyboard.press('ArrowRight');
      await settle(free, 10);
    }
    await free.click('#runCloseBtn');
  }
}
await free.setViewportSize({ width: 1280, height: 720 });
eq(allBad.length, 0, `every phase of every template fits at 1280x720, 1920x1080 and 1024x768, text inside its box, nothing overlapping, 24px+ at 720p (${checked} views): ` + JSON.stringify(allBad.slice(0, 6)));
ok(checked >= 3 * 6 * 11, `the fit was measured on ${checked} views`);

/* ── 8. axe on the open view ────────────────────────────────────────────── */
await loadTemplate(free, 'city_council');
await free.click('#runBtn');
await settle(free);
const axe = await a11yScan(free);
eq(axe.length, 0, 'axe finds nothing serious on the open Run it view: ' + JSON.stringify(axe.map(x => x.id)));
await free.click('#runCloseBtn');

/* ── 9. 360px: no sideways scroll, shut or open ─────────────────────────── */
const phone = await prepPage(browser, BASE, { width: 360, height: 740 });
await phone.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(phone);
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
eq(await sideways(phone), 0, 'at 360px wide the page does not scroll sideways');
await phone.click('#runBtn');
await settle(phone);
eq(await sideways(phone), 0, 'nor with the Run it view open');
await phone.click('#runCloseBtn');

/* ── 10. no console noise ───────────────────────────────────────────────── */
for (const [label, p] of [['clock', page], ['main', free], ['phone', phone]]) {
  eq(p.__errs.length, 0, `no page/console errors on the ${label} page: ` + JSON.stringify(p.__errs));
  eq(p.__blocked.length, 0, `nothing left the site from the ${label} page: ` + JSON.stringify(p.__blocked));
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
