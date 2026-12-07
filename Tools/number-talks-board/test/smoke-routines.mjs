// smoke-routines.mjs — 024's third mode, "Which One? & Estimation" (M10).
//
//   node Tools/number-talks-board/test/smoke-routines.mjs
//
// The tab and its two routines, the reason-by-reason reveal, the dot picture
// and its hidden count, the stage keys, and that none of it is stored beyond
// the two settings. Then every one of the twelve sets with all four reasons up,
// and the largest and smallest pictures, are measured at 1280x720, 1920x1080
// and 1024x768, on the page and on stage: text at least 24px, inside its card,
// no overlaps, no word broken, nothing off the screen. Run it a second time
// with FONTCONFIG_FILE pointing at a DejaVu-only config: CI has no other font.
// SHOTS=<folder> also saves the screenshots.
//
// Exits 1 on any failure.

/* global NtWodb -- the page's set list, read and steered inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9225;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/024-number-talks-board.html';
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

console.log('Number Talks — Which One? & Estimation');

async function open(width, height) {
  const page = await prepPage(browser, BASE, { width, height });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return { page, errors };
}
const shown = (page, id) => page.evaluate(i => document.getElementById(i).offsetParent !== null, id);
const items = page => page.$$eval('#stage .wodb-item', els => els.map(e => e.textContent));
const reasons = page => page.$$eval('#stage .wodb-card', els => els.map(c => c.querySelector('.wodb-reason')?.textContent || ''));
const circles = page => page.$$eval('#stage .est-picture circle', els => els.length);
const stored = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('gvb-number-talks')).map(k => [k, localStorage.getItem(k)])));
const blur = page => page.evaluate(() => document.activeElement.blur());

/* ── 1. the tab, WODB, the reveal cycle, shuffle, next ────────────────── */
{
  const { page, errors } = await open(1280, 900);
  await page.click('#modeRoutinesBtn');
  ok(await page.$eval('#modeRoutinesBtn', b => b.classList.contains('active') && b.textContent === 'Which One? & Estimation'), 'the third tab is selected');
  ok(await shown(page, 'routinesSection') && !(await shown(page, 'dotsSection')) && !(await shown(page, 'nextPromptBtn')) && !(await shown(page, 'customInput')), 'only its own controls show');
  ok(await page.isChecked('#routineWodb'), "Which one doesn't belong is the first routine");
  ok(await shown(page, 'wodbRow') && !(await shown(page, 'estRow')) && !(await shown(page, 'estimateRow')), 'with its own buttons on the stage');
  ok(await page.isDisabled('#wodbRevealBtn') && await page.isDisabled('#wodbShuffleBtn'), 'nothing to reveal before a set is drawn');

  await page.click('#wodbNextBtn');
  const first = await items(page);
  eq(first.length, 4, 'four cards');
  eq((await reasons(page)).filter(Boolean).length, 0, 'no reason showing yet');
  const set = await page.evaluate(f => NtWodb.SETS.find(s => s.items.join('|') === f), first.join('|'));
  for (let n = 1; n <= 4; n++) {
    await page.click('#wodbRevealBtn');
    const r = await reasons(page);
    ok(r.every((text, i) => text === (i < n ? set.reasons[i] : '')), `reveal ${n}: the first ${n} cards carry their own reasons`);
  }
  ok(await page.isDisabled('#wodbRevealBtn'), 'and the button is done after four');
  eq(await page.textContent('#wodbRevealBtn'), 'All four reasons shown', 'saying so');

  await page.click('#wodbShuffleBtn');
  const after = await items(page);
  ok(after.join('|') !== first.join('|') && after.slice().sort().join('|') === first.slice().sort().join('|'), 'Shuffle reorders the same four cards');
  ok((await reasons(page)).every((text, i) => text === set.reasons[set.items.indexOf(after[i])]), 'and each reason travels with its card');

  let previous = after.slice().sort().join('|'), repeated = 0;
  for (let i = 0; i < 40; i++) {
    await page.click('#wodbNextBtn');
    const now = (await items(page)).slice().sort().join('|');
    if (now === previous) repeated++;
    previous = now;
  }
  eq(repeated, 0, 'Next set never draws the set just shown');
  eq((await reasons(page)).filter(Boolean).length, 0, 'a new set starts with no reasons');
  ok(!(await shown(page, 'printRow')) && !(await shown(page, 'revealRow')) && !(await shown(page, 'answerKeyRow')), 'no print, string or answer rows');
  const wodbAxe = await a11yScan(page);
  eq(wodbAxe.length, 0, 'axe: nothing serious on the board ' + JSON.stringify(wodbAxe.map(v => v.id)));

  /* ── 2. estimation ───────────────────────────────────────────────── */
  await page.check('#routineEstimate');
  ok(await shown(page, 'estRow') && !(await shown(page, 'wodbRow')) && await shown(page, 'estSizeRow'), 'Estimation swaps the buttons and shows the size');
  ok(await page.isDisabled('#estRevealBtn') && !(await shown(page, 'estimateRow')), 'nothing to reveal or estimate before a picture');
  for (const [size, lo, hi] of [['small', 20, 50], ['medium', 51, 120], ['large', 121, 250]]) {
    await page.selectOption('#estSizeSelect', size);
    await page.click('#estNextBtn');
    ok(await shown(page, 'estimateRow'), `${size}: the three estimate boxes show`);
    ok(!/\d/.test(await page.textContent('#stage')), `${size}: no number on the stage before the reveal`);
    const label = await page.getAttribute('#stage .est-picture', 'aria-label');
    ok(!/\d/.test(label), `${size}: nor in the picture's label`);
    const n = await circles(page);
    ok(n >= lo && n <= hi, `${size}: ${n} dots is within ${lo}-${hi}`);
    await page.click('#estRevealBtn');
    eq(await page.textContent('#stage .est-answer'), `${n} dots`, `${size}: the revealed number is the number of dots drawn`);
    ok(await page.isDisabled('#estRevealBtn'), `${size}: revealed once`);
  }
  await page.selectOption('#estSizeSelect', 'exact');
  ok(await shown(page, 'estExactRow'), 'a typed count has a box');
  for (const [typed, want] of [['137', 137], ['3', 20], ['9000', 250]]) {
    await page.fill('#estExactInput', typed);
    await page.click('#estNextBtn');
    eq(await circles(page), want, `typed ${typed} draws ${want}`);
    eq(await page.inputValue('#estExactInput'), String(want), 'and the box says what was drawn');
  }
  await page.fill('#estLowInput', '40');
  await page.fill('#estRightInput', '80');
  await page.fill('#estHighInput', '200');
  await page.click('#estRevealBtn');
  eq([await page.inputValue('#estLowInput'), await page.inputValue('#estRightInput'), await page.inputValue('#estHighInput')].join(), '40,80,200', 'the reveal keeps the estimates');
  const estAxe = await a11yScan(page);
  eq(estAxe.length, 0, 'axe: nothing serious on the picture ' + JSON.stringify(estAxe.map(v => v.id)));
  await page.click('#estNextBtn');
  eq([await page.inputValue('#estLowInput'), await page.inputValue('#estRightInput'), await page.inputValue('#estHighInput')].join(), ',,', 'a new picture clears them');

  /* ── 3. only the two settings are stored ─────────────────────────── */
  const s = await stored(page);
  eq(Object.keys(s).join(), 'gvb-number-talks:settings', 'no string history, bank or library written');
  const settings = JSON.parse(s['gvb-number-talks:settings']);
  eq(settings.mode, 'routines', 'the tab is remembered');
  eq(settings.routine, 'estimate', 'and the routine');
  eq(Object.keys(settings).sort().join(), 'category,dotCountMode,dotDuration,dotLayout,mode,recordAnswers,routine', 'nothing else is added to the settings');
  eq(await page.$$eval('#historyList li', l => l.length), 0, 'nothing in the session list');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#printSessionBtn');
  const record = await page.textContent('#printArea');
  ok(!/dots|belong|estimat/i.test(record), 'and nothing of either routine on the session record');

  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  ok(await shown(page, 'routinesSection') && await page.isChecked('#routineEstimate'), 'a reload comes back to Estimation');
  eq(await circles(page), 0, 'with no picture carried over');
  await page.click('#modeDotsBtn');
  ok(!(await shown(page, 'routinesSection')) && !(await shown(page, 'estRow')) && !(await shown(page, 'estimateRow')) && !(await shown(page, 'wodbRow')), 'leaving the tab takes its rows with it');
  ok(!(await page.$eval('#stage', el => el.classList.contains('routine-stage'))), 'and its stage class');
  await page.click('#modeStringsBtn');
  await page.click('#nextPromptBtn');
  ok(await page.$$eval('#stage .expr-line', l => l.length) === 1, 'number strings still draw');
  eq(errors.join(' / '), '', 'no page errors');
  await page.close();
}

/* ── 4. the stage keys ────────────────────────────────────────────────── */
{
  const { page, errors } = await open(1280, 720);
  await page.click('#modeRoutinesBtn');
  await page.click('#wodbNextBtn');
  await blur(page);
  await page.keyboard.press('Space');
  eq((await reasons(page)).filter(Boolean).length, 0, 'off stage, Space reveals nothing');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  await blur(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  eq((await reasons(page)).filter(Boolean).length, 2, 'on stage, Space and Right reveal a reason each');
  await page.click('#exitFullscreenBtn');
  await settle(page, 300);
  await page.check('#routineEstimate');
  await page.click('#estNextBtn');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  await page.focus('#estLowInput');
  await page.keyboard.press('Enter');
  eq(await page.$('#stage .est-answer'), null, 'Enter while typing an estimate does not reveal');
  await blur(page);
  await page.keyboard.press('Enter');
  ok(await page.$('#stage .est-answer'), 'on stage, Enter reveals the count');
  const axe = await a11yScan(page, { include: '#stageArea' });
  eq(axe.length, 0, 'axe: nothing serious on stage ' + JSON.stringify(axe.map(v => v.id)));
  eq(errors.join(' / '), '', 'no page errors');
  await page.close();
}

/* ── 5. every set and the extreme pictures, measured ──────────────────── */

/** Everything wrong with what is on the stage now. Runs in the page. */
function measure(onStage) {
  const bad = [];
  const area = document.getElementById('stageArea');
  const stage = document.getElementById('stage');
  const box = el => el.getBoundingClientRect();
  const visible = el => el.offsetParent !== null || el.getClientRects().length > 0;
  const textRects = el => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()]; };
  const inside = (r, o) => r.left >= o.left - 0.5 && r.right <= o.right + 0.5 && r.top >= o.top - 0.5 && r.bottom <= o.bottom + 0.5;
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

  const texts = [...stage.querySelectorAll('.routine-prompt, .wodb-item, .wodb-reason, .est-answer'), ...area.querySelectorAll('.estimate-row label, .estimate-row input')].filter(visible);
  for (const el of texts) {
    const name = `${el.className || el.id || el.tagName} "${el.textContent.trim().slice(0, 40)}"`;
    if (parseFloat(getComputedStyle(el).fontSize) < 24) bad.push(`${name} is ${getComputedStyle(el).fontSize}`);
    if (el.tagName === 'INPUT') continue;
    const holder = el.closest('.wodb-card') || el.closest('.estimate-row') || stage;
    for (const r of textRects(el)) if (!inside(r, box(holder))) bad.push(`${name} leaves its ${holder.className}`);
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) bad.push(`${name} is wider than its box`);
  }
  for (const el of stage.querySelectorAll('.wodb-item, .wodb-reason')) {
    const node = el.firstChild;
    for (const m of node.data.matchAll(/\S+/g)) {
      /* a break at a hyphen or bracket is a fair break; a break inside a run of letters or digits is not */
      for (const w of m[0].matchAll(/[\p{L}\p{N}]+/gu)) {
        const r = document.createRange();
        r.setStart(node, m.index + w.index); r.setEnd(node, m.index + w.index + w[0].length);
        if (new Set([...r.getClientRects()].map(c => Math.round(c.top))).size > 1) bad.push(`"${w[0]}" is broken across lines`);
      }
    }
  }
  /* a card's item is a single line on a projector */
  if (innerWidth >= 1000) for (const el of stage.querySelectorAll('.wodb-item')) {
    if (new Set(textRects(el).map(r => Math.round(r.top))).size !== 1) bad.push(`item "${el.textContent}" wraps`);
  }
  const blocks = [...stage.children, ...[...area.children].filter(c => c !== stage)].filter(visible);
  const pairs = list => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (overlap(box(list[i]), box(list[j]))) bad.push(`overlap: ${list[i].className || list[i].id} / ${list[j].className || list[j].id}`); };
  pairs(blocks);
  pairs([...stage.querySelectorAll('.wodb-card')]);
  for (const card of stage.querySelectorAll('.wodb-card')) {
    pairs([...card.children]);
    for (const c of card.children) if (!inside(box(c), box(card))) bad.push('a card child leaves its card');
    if (!inside(box(card), box(stage))) bad.push('a card leaves the stage');
  }
  const svg = stage.querySelector('.est-picture');
  if (svg) {
    const s = box(svg);
    if (!inside(s, box(stage))) bad.push('the picture leaves the stage');
    if (Math.min(s.width, s.height) < 190) bad.push(`the picture is only ${Math.round(Math.min(s.width, s.height))}px`);
  }
  if (onStage) {
    if (area.scrollHeight > area.clientHeight + 1) bad.push(`the stage scrolls (${area.scrollHeight} > ${area.clientHeight})`);
    const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    for (const el of [...texts, ...area.querySelectorAll('.routine-row button, .wodb-card')].filter(visible)) {
      if (!inside(box(el), screen)) bad.push(`${el.className || el.id} is off the screen`);
    }
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push('the page scrolls sideways');
  return [...new Set(bad)];
}

const shots = process.env.SHOTS;
for (const [width, height] of SIZES) {
  for (const onStage of [false, true]) {
    const where = `${width}x${height} ${onStage ? 'on stage' : 'on the page'}`;
    const { page, errors } = await open(width, height);
    await page.click('#modeRoutinesBtn');
    if (onStage) { await page.click('#fullscreenBtn'); await settle(page, 300); }
    const problems = [];
    for (let k = 0; k < 12; k++) {
      await page.evaluate(i => { NtWodb.nextIndex = () => i; }, k);
      await page.click('#wodbNextBtn');
      for (let n = 0; n <= 4; n++) {
        if (n) await page.click('#wodbRevealBtn');
        for (const b of await page.evaluate(measure, onStage)) problems.push(`set ${k + 1}, ${n} reasons: ${b}`);
        if (shots && onStage && k === 2 && n === 2 && width !== 1024) await page.screenshot({ path: `${shots}/wodb-two-reasons-${width}x${height}.png` });
        if (shots && onStage && k === 5 && n === 4 && width === 1280) await page.screenshot({ path: `${shots}/wodb-all-reasons-shapes-${width}x${height}.png` });
      }
    }
    ok(!problems.length, `${where}: all twelve sets fit` + (problems.length ? ' — ' + problems.slice(0, 6).join('; ') : ''));
    if (onStage) { await page.click('#exitFullscreenBtn'); await settle(page, 300); }
    await page.check('#routineEstimate');
    await page.selectOption('#estSizeSelect', 'exact');
    for (const count of [20, 90, 250]) {
      if (await page.evaluate(() => !!document.fullscreenElement)) { await page.click('#exitFullscreenBtn'); await settle(page, 300); }
      await page.fill('#estExactInput', String(count));
      await page.click('#estNextBtn');
      if (onStage) { await page.click('#fullscreenBtn'); await settle(page, 300); }
      await page.fill('#estLowInput', '1000');
      await page.fill('#estRightInput', '1000');
      await page.fill('#estHighInput', '1000');
      await blur(page);
      const hidden = await page.evaluate(measure, onStage);
      if (shots && onStage && count === 90) { await page.fill('#estLowInput', '40'); await page.fill('#estRightInput', '85'); await page.fill('#estHighInput', '200'); await blur(page); }
      if (shots && onStage && count === 90 && width !== 1024) await page.screenshot({ path: `${shots}/estimate-medium-${width}x${height}.png` });
      await page.click('#estRevealBtn');
      const bad = hidden.concat(await page.evaluate(measure, onStage));
      if (shots && onStage && count === 90 && width === 1920) await page.screenshot({ path: `${shots}/estimate-medium-revealed-${width}x${height}.png` });
      ok(!bad.length, `${where}: ${count} dots fit, before and after the reveal` + (bad.length ? ' — ' + bad.slice(0, 6).join('; ') : ''));
    }
    eq(errors.join(' / '), '', `${where}: no page errors`);
    await page.close();
  }
}

/* ── 6. a phone: no sideways scroll ───────────────────────────────────── */
{
  const { page } = await open(360, 740);
  await page.click('#modeRoutinesBtn');
  const wide = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  const problems = [];
  for (let k = 0; k < 12; k++) {
    await page.evaluate(i => { NtWodb.nextIndex = () => i; }, k);
    await page.click('#wodbNextBtn');
    for (let n = 0; n < 4; n++) await page.click('#wodbRevealBtn');
    for (const b of await page.evaluate(measure, false)) problems.push(`set ${k + 1}: ${b}`);
  }
  ok(!problems.length, '360px: all twelve sets fit, nothing scrolls sideways' + (problems.length ? ' — ' + problems.slice(0, 6).join('; ') : ''));
  await page.check('#routineEstimate');
  await page.selectOption('#estSizeSelect', 'large');
  await page.click('#estNextBtn');
  await page.click('#estRevealBtn');
  const [sw, cw] = await wide();
  ok(sw <= cw, `360px: the picture, boxes and buttons do not scroll sideways (${sw} <= ${cw})`);
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
