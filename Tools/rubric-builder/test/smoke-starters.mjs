// smoke-starters.mjs — 003's subject starter rubrics and their comment banks (WG14).
//
//   node Tools/rubric-builder/test/smoke-starters.mjs
//
// The template picker is grouped by subject (<optgroup>s, General first so the
// 4-Point Standard is still the default), and loading a subject starter fills
// each criterion's comment bank with its ready comments. Checked here:
//   - the optgroups and their options, in order;
//   - loading `cer` puts its six comments on every criterion as build-mode chips,
//     saves them in the rubric's commentBank, and they survive a reload;
//   - in Score mode the same comments are buttons, and a click inserts the text
//     into that criterion's comment box and the saved score;
//   - the original templates still load with an empty bank;
//   - confirm-on-replace still fires, and dismissing it changes nothing;
//   - every chip and pick button stays inside its block, with no two
//     overlapping, at 1280x720, 1920x1080 and 1024x768, for all four starters;
//   - at 360 px the page does not scroll sideways in Build or Score mode (under
//     DejaVu the 4-Point Standard's criterion header did, before v918).
// Run it under both fonts (FONTCONFIG_FILE=<a DejaVu-only conf> for CI's).
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10064;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/003-rubric-builder.html';
const STARTERS = ['cer', 'lab-report', 'argumentative-essay', 'oral-presentation'];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

/** A fresh page with an empty store; `dialogs` counts confirm() calls and
    answers them with `page.__answer` (true unless a test says otherwise). */
async function freshPage(viewport) {
  const page = await prepPage(browser, BASE, viewport);
  page.__dialogs = [];
  page.__answer = true;
  page.on('dialog', d => { page.__dialogs.push(d.message()); return page.__answer ? d.accept() : d.dismiss(); });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 400);
  return page;
}
async function loadTemplate(page, key) {
  await page.selectOption('#templatePicker', key);
  await page.click('#loadTemplateBtn');
  await settle(page, 300);
}
async function startScoring(page, name) {
  await page.click('#modeScoreBtn');
  await settle(page, 200);
  await page.fill('#studentNameInput', name);
  await page.click('#loadStudentScoreBtn');
  await settle(page, 300);
}
const bankOf = page => page.$$eval('#criteriaList .criterion-block', blocks =>
  blocks.map(b => Array.from(b.querySelectorAll('.comment-chip > span')).map(s => s.textContent)));

/** Every chip/pick inside `blockSel` stays inside its block and its card, and
    no two of them overlap; also no sideways scroll. Returns problem strings. */
function layoutProblems(page, blockSel, itemSel) {
  return page.evaluate(([blockSel, itemSel]) => {
    const out = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth) out.push(`page scrolls sideways: ${de.scrollWidth} > ${de.clientWidth}`);
    document.querySelectorAll(blockSel).forEach((block, bi) => {
      const br = block.getBoundingClientRect();
      const items = Array.from(block.querySelectorAll(itemSel));
      const rects = items.map(el => el.getBoundingClientRect());
      rects.forEach((r, i) => {
        if (r.width === 0 || r.height === 0) out.push(`block ${bi} item ${i} has no size`);
        if (r.left < br.left - 0.5 || r.right > br.right + 0.5) out.push(`block ${bi} item ${i} leaves its block (${r.left.toFixed(1)}-${r.right.toFixed(1)} vs ${br.left.toFixed(1)}-${br.right.toFixed(1)})`);
        // The text itself stays inside its own chip/button.
        const el = items[i];
        if (el.scrollWidth > el.clientWidth + 1) out.push(`block ${bi} item ${i} text overflows its box (${el.scrollWidth} > ${el.clientWidth})`);
        for (let j = i + 1; j < rects.length; j++) {
          const s = rects[j];
          const ix = Math.min(r.right, s.right) - Math.max(r.left, s.left);
          const iy = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
          if (ix > 0.5 && iy > 0.5) out.push(`block ${bi} items ${i} and ${j} overlap`);
        }
      });
    });
    return out;
  }, [blockSel, itemSel]);
}

console.log('Rubric Builder — subject starters and comment banks');

/* ── the grouped picker ──────────────────────────────────────────────────── */
let page = await freshPage({ width: 1280, height: 720 });
const groups = await page.$$eval('#templatePicker > optgroup', gs => gs.map(g => [g.label, Array.from(g.children).map(o => o.value)]));
eq(groups, [
  ['General', ['four-point-standard', 'check-system', 'blank']],
  ['Science', ['cer', 'lab-report']],
  ['ELA', ['argumentative-essay']],
  ['Speaking', ['oral-presentation']],
], 'the picker is grouped by subject, General first');
eq(await page.$$eval('#templatePicker > option', o => o.length), 0, 'every option sits in a group');
eq(await page.inputValue('#templatePicker'), 'four-point-standard', 'the default is still the 4-Point Standard');
eq(await page.$eval('#templatePicker option[value="check-system"]', o => o.textContent),
  'Check System (Check+ / Check / Check−)', 'an old template keeps its label');

/* ── an old template still loads with empty banks ────────────────────────── */
await loadTemplate(page, 'four-point-standard');
eq(page.__dialogs.length, 0, 'loading over an empty rubric asks nothing');
eq(await bankOf(page), [[], [], []], 'the 4-Point Standard loads three criteria with empty comment banks');

/* ── confirm-on-replace ──────────────────────────────────────────────────── */
page.__answer = false;
await loadTemplate(page, 'cer');
eq(page.__dialogs.length, 1, 'loading over criteria asks first');
ok(/replace the current levels and criteria/i.test(page.__dialogs[0] || ''), 'with the replace question');
eq((await bankOf(page)).length, 3, 'dismissing it leaves the rubric as it was');
page.__answer = true;
await loadTemplate(page, 'cer');
eq(page.__dialogs.length, 2, 'accepting it asks once more and loads');

/* ── cer: the comment chips ──────────────────────────────────────────────── */
const cerBank = await bankOf(page);
const want = await page.evaluate(() => window.RubricTemplates.byKey('cer').criteria.map(c => c.comments));
eq(cerBank.length, 4, 'cer loads four criteria');
eq(cerBank, want, 'every criterion shows its six starter comments as chips, in order');
eq(await page.$$eval('#criteriaList .criterion-block input[type="text"]', i => i.slice(0, 1).map(x => x.value)), ['Claim'], 'the first criterion is Claim');
const levels = await page.$$eval('#levelsRow .level-chip input[type="text"]', i => i.map(x => x.value));
eq(levels, ['Exceeds', 'Meets', 'Approaching', 'Beginning'], 'cer loads its four levels');
const saved = await page.evaluate(() => {
  const name = localStorage.getItem('gvb-rubric-builder:current');
  return JSON.parse(localStorage.getItem('gvb-rubric-builder:data:' + name)).criteria.map(c => c.commentBank);
});
eq(saved, want, 'the comments are saved in each criterion\'s commentBank');

// A bank edit does not reach the template: remove a chip, then reload the template.
await page.click('#criteriaList .criterion-block .comment-chip button');
await settle(page, 200);
eq((await bankOf(page))[0].length, 5, 'a chip can be removed like a teacher\'s own');
await loadTemplate(page, 'cer');
eq((await bankOf(page))[0].length, 6, 'loading the template again gives all six back (the template was not changed)');

await page.reload({ waitUntil: 'networkidle' });
await settle(page, 400);
eq(await bankOf(page), want, 'the banks survive a reload');

/* ── Score mode: a pick inserts its text ─────────────────────────────────── */
await startScoring(page, 'Test Student');
const picks = await page.$$eval('#scoreCriteriaList .score-crit-block', bs => bs.map(b => b.querySelectorAll('.comment-pick-btn').length));
eq(picks, [6, 6, 6, 6], 'each criterion offers its six comments while scoring');
const firstBlock = page.locator('#scoreCriteriaList .score-crit-block').nth(1);
await firstBlock.locator('.comment-pick-btn').nth(0).click();
await settle(page, 150);
await firstBlock.locator('.comment-pick-btn').nth(2).click();
await settle(page, 150);
const evidenceText = `${want[1][0]} ${want[1][2]}`;
eq(await firstBlock.locator('.crit-comment-wrap textarea').inputValue(), evidenceText, 'two clicks put both comments in the Evidence box, in order');
const scoreSaved = await page.evaluate(() => {
  const name = localStorage.getItem('gvb-rubric-builder:current');
  const map = JSON.parse(localStorage.getItem('gvb-rubric-builder:scores:' + name));
  const rubric = JSON.parse(localStorage.getItem('gvb-rubric-builder:data:' + name));
  return map['Test Student'].selections[rubric.criteria[1].id].comment;
});
eq(scoreSaved, evidenceText, 'and into the saved score');
ok((await page.textContent('#scorePreviewArea')).includes(want[1][0]), 'the scored preview shows the comment');
await page.close();

/* ── layout: every chip and pick inside its block, three projector sizes ─── */
for (const vp of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
  page = await freshPage(vp);
  for (const key of STARTERS) {
    await loadTemplate(page, key);
    const tag = `${key} at ${vp.width}x${vp.height}`;
    const build = await layoutProblems(page, '#criteriaList .criterion-block', '.comment-chip');
    eq(build, [], `${tag}: build-mode chips fit`);
    await startScoring(page, 'Layout Student');
    const score = await layoutProblems(page, '#scoreCriteriaList .score-crit-block', '.comment-pick-btn');
    eq(score, [], `${tag}: score-mode picks fit`);
    await page.click('#modeBuildBtn');
    await settle(page, 200);
  }
  await page.close();
}

/* ── 360 px: no sideways scroll ──────────────────────────────────────────── */
page = await freshPage({ width: 360, height: 740 });
const sideways = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
{
  const [sw, cw] = await sideways();
  ok(sw <= cw, `360 px, fresh page: no sideways scroll (${sw} <= ${cw})`);
}
for (const key of ['four-point-standard', ...STARTERS]) {
  await loadTemplate(page, key);
  const [sw, cw] = await sideways();
  ok(sw <= cw, `360 px, ${key} in Build mode: no sideways scroll (${sw} <= ${cw})`);
  await startScoring(page, 'Narrow Student');
  const [sw2, cw2] = await sideways();
  ok(sw2 <= cw2, `360 px, ${key} in Score mode: no sideways scroll (${sw2} <= ${cw2})`);
  await page.click('#modeBuildBtn');
  await settle(page, 200);
}
await page.close();

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
