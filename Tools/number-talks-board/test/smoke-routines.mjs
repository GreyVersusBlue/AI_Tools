// smoke-routines.mjs — 024's third mode, "Which One? & Estimation" (M10).
//
//   node Tools/number-talks-board/test/smoke-routines.mjs
//
// The tab and its two routines, the reason-by-reason reveal, the dot picture
// and its hidden count, the stage keys, and that none of it is stored beyond
// the two settings. The turn-and-talk timer (cut B) on an injected clock, its
// keys, autoTalk, and the stage's inks under a light school accent. Then every set with all four reasons up,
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
const items = page => page.$$eval('#stage .wodb-card', cards => cards.map(c => c.querySelector('.wodb-item')?.textContent ?? c.querySelector('.wodb-pic').getAttribute('aria-label')));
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
  eq(Object.keys(settings).sort().join(), 'category,dotCountMode,dotDuration,dotLayout,mode,recordAnswers,routine', 'nothing else is added to the settings (no level while it is grades 6-8)');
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

/* ── 4b. the turn-and-talk timer, on an injected clock ────────────────── */
const time = page => page.textContent('#timerTime');
const startText = page => page.textContent('#timerStartBtn');
const pressed = page => page.$$eval('.timer-len[aria-pressed="true"]', b => b.map(x => x.textContent).join());
const focusedId = page => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  ok(await shown(page, 'timerRow'), 'the timer is there on Number Strings');
  eq(`${await time(page)} ${await startText(page)} ${await pressed(page)}`, '1:00 Start 1 min', 'one minute, stopped');
  ok(!(await page.isChecked('#autoTalkBox')), 'not automatic by default');

  await page.click('text=30 s');
  eq(`${await time(page)} ${await pressed(page)}`, '0:30 30 s', '30 s chosen');
  await page.click('#timerStartBtn');
  eq(await startText(page), 'Pause', 'running');
  await page.clock.runFor(10000);
  eq(await time(page), '0:20', 'ten seconds later');
  await page.click('#timerStartBtn');
  await page.clock.runFor(60000);
  eq(`${await time(page)} ${await startText(page)}`, '0:20 Start', 'Pause holds it');
  await page.click('#timerStartBtn');
  await page.click('#modeDotsBtn');
  await page.clock.runFor(5000);
  await page.click('#modeRoutinesBtn');
  eq(`${await time(page)} ${await startText(page)}`, '0:15 Pause', 'it runs on through tab changes');
  await page.clock.runFor(14500);
  eq(await time(page), '0:01', 'a running timer never shows 0:00');
  await page.clock.runFor(1000);
  eq(`${await time(page)} ${await startText(page)} ${await page.textContent('#timerLabel')}`, '0:00 Start Time’s up', 'it ends');
  eq(await page.textContent('#timerStatus'), 'Turn and talk time is up.', 'and says so to a screen reader');
  ok(await page.$eval('#timerRow', r => r.classList.contains('done')), 'and shows it');
  const doneAxe = await a11yScan(page, { include: '#stageArea' });
  eq(doneAxe.length, 0, 'axe: nothing serious with the time up ' + JSON.stringify(doneAxe.map(v => v.id)));
  await page.click('#timerStartBtn');
  eq(`${await time(page)} ${await page.textContent('#timerLabel')}`, '0:30 Turn and talk', 'Start goes again from the full length');
  await page.click('text=2 min');
  eq(`${await time(page)} ${await startText(page)}`, '2:00 Start', 'a new length stops it');

  /* a reveal starts nothing until the box is ticked */
  await page.click('#wodbNextBtn');
  await page.click('#wodbRevealBtn');
  eq(await startText(page), 'Start', 'unticked, a reveal leaves the timer alone');
  eq(Object.keys(await stored(page)).join(), 'gvb-number-talks:settings', 'the timer writes no key of its own');
  ok(!('autoTalk' in JSON.parse((await stored(page))['gvb-number-talks:settings'])), 'autoTalk is absent while off');
  await page.check('#autoTalkBox');
  eq(JSON.parse((await stored(page))['gvb-number-talks:settings']).autoTalk, true, 'and saved when on');
  await page.click('#wodbRevealBtn');
  eq(`${await time(page)} ${await startText(page)}`, '2:00 Pause', 'WODB reveal starts it');
  await page.clock.runFor(20000);
  await page.click('#wodbRevealBtn');
  eq(await time(page), '2:00', 'the next reveal starts it over');
  await page.click('text=1 min');

  await page.check('#routineEstimate');
  await page.click('#estNextBtn');
  eq(await startText(page), 'Start', 'a new picture is not a reveal');
  await page.click('#estRevealBtn');
  eq(`${await time(page)} ${await startText(page)}`, '1:00 Pause', 'the count reveal starts it');
  await page.click('text=1 min');

  await page.click('#modeStringsBtn');
  await page.fill('#customInput', '1 + 1\n2 + 2\n3 + 3');
  await page.click('#useCustomBtn');
  eq(await startText(page), 'Start', 'a new string is not a reveal');
  await page.click('#revealBtn');
  eq(await startText(page), 'Pause', 'the next expression starts it');
  await page.click('text=1 min');
  await page.click('#revealAllBtn');
  eq(await startText(page), 'Pause', 'so does Reveal all');
  await page.click('text=1 min');

  await page.click('#modeDotsBtn');
  await page.click('#newDotImageBtn');
  await page.click('#dotFlashBtn');
  eq(await startText(page), 'Start', 'a flash is not a reveal');
  await page.click('#dotRevealKeepBtn');
  eq(await startText(page), 'Pause', 'Reveal & keep visible starts it');

  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  eq(`${await time(page)} ${await startText(page)}`, '1:00 Start', 'a reload does not carry a timer');
  ok(await page.isChecked('#autoTalkBox'), 'but remembers the box');
  await page.uncheck('#autoTalkBox');
  ok(!('autoTalk' in JSON.parse((await stored(page))['gvb-number-talks:settings'])), 'unticked, autoTalk is removed');

  /* keys, on stage */
  await page.click('#modeRoutinesBtn');
  await page.check('#routineWodb');
  await page.click('#wodbNextBtn');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  ok(await shown(page, 'timerRow') && !(await shown(page, 'autoTalkBox')), 'on stage: the timer shows, the setting does not');
  await page.focus('#timerStartBtn');
  await page.keyboard.press('Space');
  eq(await startText(page), 'Pause', 'Space on the focused Start button starts it');
  await page.keyboard.press('Enter');
  eq(await startText(page), 'Start', 'Enter pauses it');
  eq((await reasons(page)).filter(Boolean).length, 0, 'and neither revealed a reason');
  eq(await focusedId(page), 'timerStartBtn', 'a keyboard press keeps the focus');
  await page.focus('.timer-len[data-sec="30"]');
  await page.keyboard.press('Space');
  eq(await pressed(page), '30 s', 'a length is chosen from the keyboard');
  await page.click('#timerStartBtn');
  eq(await focusedId(page), 'BODY', 'a mouse press gives the focus back');
  await page.keyboard.press('Space');
  eq((await reasons(page)).filter(Boolean).length, 1, 'so Space reveals again');
  eq(await startText(page), 'Pause', 'with the timer still running');
  eq(errors.join(' / '), '', 'no page errors');
  await page.close();
}

/* ── 4c. the stage inks under a light school accent ───────────────────── */
for (const theme of ['light', 'dark']) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.addInitScript(t => {
    localStorage.setItem('gvb-brand:settings.v1', JSON.stringify({ v: 1, accent: '#ffcc00' }));
    localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t }));
  }, theme);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.fill('#customInput', '1 + 1\n2 + 2');
  await page.click('#useCustomBtn');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  const dim = () => page.evaluate(() => {
    const lum = css => {
      const c = document.createElement('canvas').getContext('2d');
      c.fillStyle = css; c.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const back = lum('#0c0f16');
    return [...document.querySelectorAll('#stage .expr-line, #stage .stage-caption, #stage .routine-prompt, #stage .wodb-item, #stage .wodb-reason, #timerLabel, #timerTime')]
      .filter(el => (lum(getComputedStyle(el).color) + 0.05) / (back + 0.05) < 4.5)
      .map(el => `${el.className || el.id} ${getComputedStyle(el).color}`);
  });
  eq((await dim()).join(), '', `${theme}, gold accent: number string and timer readable on stage`);
  await page.click('#exitFullscreenBtn');
  await settle(page, 300);
  await page.click('#modeRoutinesBtn');
  await page.click('#wodbNextBtn');
  await page.click('#wodbRevealBtn');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  eq((await dim()).join(), '', `${theme}, gold accent: the four cards readable on stage`);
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

  const texts = [...stage.querySelectorAll('.expr-line, .routine-prompt, .wodb-item, .wodb-reason, .est-answer, .dot-hidden-msg'), ...area.querySelectorAll('.estimate-row label, .estimate-row input, .timer-label, .timer-time, .timer-row button, .timer-auto')].filter(visible);
  for (const el of texts) {
    const name = `${el.className || el.id || el.tagName} "${el.textContent.trim().slice(0, 40)}"`;
    if (parseFloat(getComputedStyle(el).fontSize) < 24) bad.push(`${name} is ${getComputedStyle(el).fontSize}`);
    if (el.tagName === 'INPUT') continue;
    const holder = el.closest('.wodb-card') || el.closest('.estimate-row') || el.closest('.timer-row') || stage;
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
  pairs([...area.querySelector('.timer-row').children].filter(c => !c.classList.contains('timer-status') && visible(c)));
  pairs([...area.querySelector('.stage-toolbar').children].filter(visible));
  for (const card of stage.querySelectorAll('.wodb-card')) {
    pairs([...card.children]);
    for (const c of card.children) if (!inside(box(c), box(card))) bad.push('a card child leaves its card');
    if (!inside(box(card), box(stage))) bad.push('a card leaves the stage');
  }
  /* picture cards: drawing text is 24px or more as projected, every drawing stays in its card and is big enough to read */
  for (const pic of stage.querySelectorAll('.wodb-pic')) {
    const pb = box(pic), k = pic.getScreenCTM().a;
    if (pb.height < (innerWidth >= 1000 ? 80 : 40)) bad.push(`a drawing is only ${Math.round(pb.width)}x${Math.round(pb.height)}px`);
    for (const t of pic.querySelectorAll('text')) {
      if (innerWidth >= 1000 && parseFloat(t.getAttribute('font-size')) * k < 24) bad.push(`drawing text "${t.textContent}" is ${(parseFloat(t.getAttribute('font-size')) * k).toFixed(1)}px`);
      if (!inside(box(t), pb)) bad.push(`drawing text "${t.textContent}" leaves its drawing`);
    }
  }
  const svg = stage.querySelector('.est-picture');
  if (svg) {
    const s = box(svg);
    if (!inside(s, box(stage))) bad.push('the picture leaves the stage');
    /* projected, the dots get most of the screen's height (a 250-dot picture was 338px at 720p) */
    const least = onStage ? innerHeight * 0.65 : 190;
    if (Math.min(s.width, s.height) < least) bad.push(`the picture is only ${Math.round(Math.min(s.width, s.height))}px`);
  }
  if (onStage) {
    if (area.scrollHeight > area.clientHeight + 1) bad.push(`the stage scrolls (${area.scrollHeight} > ${area.clientHeight})`);
    const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    for (const el of [...texts, ...area.querySelectorAll('.routine-row button, .wodb-card, .timer-row button, .reveal-row button, .dot-reveal-row button, #exitFullscreenBtn')].filter(visible)) {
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
    const total = await page.evaluate(() => NtWodb.SETS.length);
    for (let k = 0; k < total; k++) {
      await page.evaluate(i => { NtWodb.nextIndex = () => i; }, k);
      await page.click('#wodbNextBtn');
      for (let n = 0; n <= 4; n++) {
        if (n) await page.click('#wodbRevealBtn');
        for (const b of await page.evaluate(measure, onStage)) problems.push(`set ${k + 1}, ${n} reasons: ${b}`);
        if (shots && onStage && k === 2 && n === 2 && width !== 1024) await page.screenshot({ path: `${shots}/wodb-two-reasons-${width}x${height}.png` });
        if (shots && onStage && k === 5 && n === 4 && width === 1280) await page.screenshot({ path: `${shots}/wodb-all-reasons-shapes-${width}x${height}.png` });
      }
    }
    ok(!problems.length, `${where}: all ${total} sets fit` + (problems.length ? ' — ' + problems.slice(0, 6).join('; ') : ''));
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

/* the timer beside number strings and quick images, finished (its widest state) */
for (const [width, height] of SIZES) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.click('text=2 min');
  await page.click('#timerStartBtn');
  await page.clock.runFor(121000);
  await page.fill('#customInput', '1000 - 998\n1000 - 888\n1000 - 777\n1000 - 666');
  await page.click('#useCustomBtn');
  await page.click('#revealAllBtn');
  eq((await page.evaluate(measure, false)).join('; '), '', `${width}x${height} on the page: timer and a four-line string fit`);
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  eq((await page.evaluate(measure, true)).join('; '), '', `${width}x${height} on stage: timer and a four-line string fit`);
  if (shots && width !== 1024) await page.screenshot({ path: `${shots}/timer-up-strings-${width}x${height}.png` });
  await page.click('#exitFullscreenBtn');
  await settle(page, 300);
  await page.click('#modeDotsBtn');
  await page.click('#newDotImageBtn');
  await page.click('#dotRevealKeepBtn');
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  eq((await page.evaluate(measure, true)).join('; '), '', `${width}x${height} on stage: timer and a quick image fit`);
  await page.click('#exitFullscreenBtn');
  await settle(page, 300);
  await page.click('#modeRoutinesBtn');
  await page.click('#wodbNextBtn');
  await page.click('#timerStartBtn');
  await page.clock.runFor(13000);
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  if (shots) {
    await page.click('#wodbRevealBtn');
    await page.click('#wodbRevealBtn');
    await page.screenshot({ path: `${shots}/timer-running-wodb-${width}x${height}.png` });
  }
  await page.close();
}

/* ── 5b. the Level choice: Grades 6-8, Algebra 1, Geometry ─────────── */
{
  const { page, errors } = await open(1280, 900);
  await page.click('#modeRoutinesBtn');
  eq(await page.$$eval('#wodbBandSelect option', o => o.map(x => x.value + ':' + x.textContent).join('|')), '68:Grades 6–8|alg1:Algebra 1|geo:Geometry', 'the Level choice lists three levels');
  eq(await page.inputValue('#wodbBandSelect'), '68', 'Grades 6-8 is the default');
  const bandOf = f => page.evaluate(f => { const s = NtWodb.SETS.find(x => x.items.join('|') === f); return NtWodb.bandOf(s); }, f);
  const drawn = async (n) => { const seen = new Set(); for (let i = 0; i < n; i++) { await page.click('#wodbNextBtn'); seen.add((await items(page)).slice().sort().join('|')); } return [...seen]; };
  for (const band of ['68', 'alg1', 'geo']) {
    if (band !== '68') await page.selectOption('#wodbBandSelect', band);
    const sets = await drawn(60);
    const bands = new Set();
    for (const f of sets) bands.add(await page.evaluate(f => NtWodb.bandOf(NtWodb.SETS.find(x => x.items.slice().sort().join('|') === f)), f));
    eq([...bands].join(), band, `${band}: Next set draws only from that level`);
    ok(sets.length >= 6, `${band}: and reaches ${sets.length} different sets`);
  }
  /* changing the level puts the set away */
  await page.selectOption('#wodbBandSelect', 'alg1');
  eq(await page.$$eval('#stage .wodb-card', c => c.length), 0, 'a new level clears the board until Next set');
  ok(await page.isDisabled('#wodbRevealBtn'), 'and there is nothing to reveal');
  await page.click('#wodbNextBtn');
  eq(await bandOf((await items(page)).join('|')), 'alg1', 'Next set then draws an Algebra 1 set');
  /* saved, and absent again at grades 6-8 */
  let saved = JSON.parse((await stored(page))['gvb-number-talks:settings']);
  eq(saved.wodbBand, 'alg1', 'the level is saved in the settings');
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.click('#modeRoutinesBtn');
  eq(await page.inputValue('#wodbBandSelect'), 'alg1', 'and kept after a reload');
  await page.click('#wodbNextBtn');
  eq(await bandOf((await items(page)).join('|')), 'alg1', 'still drawing Algebra 1');
  await page.check('#routineEstimate');
  ok(!(await shown(page, 'wodbBandRow')), 'Estimation does not show the level');
  await page.check('#routineWodb');
  await page.selectOption('#wodbBandSelect', '68');
  saved = JSON.parse((await stored(page))['gvb-number-talks:settings']);
  ok(!('wodbBand' in saved), 'back at Grades 6-8 the field is gone, so the saved settings are as before');
  /* an old or odd saved level reads as grades 6-8 */
  for (const junk of [undefined, 'calc', 7]) {
    const fresh = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await fresh.addInitScript(j => localStorage.setItem('gvb-number-talks:settings', JSON.stringify(j === undefined ? { mode: 'routines' } : { mode: 'routines', wodbBand: j })), junk);
    await fresh.goto(URL_PAGE, { waitUntil: 'networkidle' });
    await settle(fresh, 300);
    eq(await fresh.inputValue('#wodbBandSelect'), '68', `a saved level of ${JSON.stringify(junk)} reads as Grades 6-8`);
    await fresh.close();
  }
  const axe = await a11yScan(page);
  eq(axe.length, 0, 'axe: nothing serious with the Level choice ' + JSON.stringify(axe.map(v => v.id)));
  eq(errors.join(' / '), '', 'no page errors');
  await page.close();
}

/* ── 6. a phone: no sideways scroll ───────────────────────────────────── */
{
  const { page } = await open(360, 740);
  await page.click('#modeRoutinesBtn');
  const wide = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  const problems = [];
  const total = await page.evaluate(() => NtWodb.SETS.length);
  for (let k = 0; k < total; k++) {
    await page.evaluate(i => { NtWodb.nextIndex = () => i; }, k);
    await page.click('#wodbNextBtn');
    for (let n = 0; n < 4; n++) await page.click('#wodbRevealBtn');
    for (const b of await page.evaluate(measure, false)) problems.push(`set ${k + 1}: ${b}`);
  }
  ok(!problems.length, `360px: all ${total} sets and the timer fit, nothing scrolls sideways` + (problems.length ? ' — ' + problems.slice(0, 6).join('; ') : ''));
  for (const mode of ['#modeStringsBtn', '#modeDotsBtn', '#modeRoutinesBtn']) {
    await page.click(mode);
    const [w, c] = await wide();
    ok(w <= c, `360px: ${mode} does not scroll sideways with the timer (${w} <= ${c})`);
  }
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
