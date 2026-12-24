// smoke-long-prompt.mjs — Name Picker: a long word problem is no longer cut at 300 characters (AI-477).
//
//   node Tools/name-picker/test/smoke-long-prompt.mjs      (port 11171)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node Tools/name-picker/test/smoke-long-prompt.mjs   (CI's one font)
//
// Why the cut was there: np-store capped a history `prompt`, and the typed prompt list, at 300 characters so a corrupt blob
// could not fill the page. It never asked what a real problem needs: 081's compound-interest problem is 348 characters and
// lost its question ("Round only the final balance ..."). The cap is 1,000 now (np-question-source.js MAX_PROMPT).
// Held still:
//   1. a 348-character problem from a named set is shown WHOLE on the winner card, logged whole, listed whole in History;
//   2. a question over 1,000 characters is said to be shortened before it is used (a note on the Prompts tab), and when it is
//      shown the last sentence is there and the start is there;
//   3. typed prompts keep 500 characters across a reload (they were cut to 300); one over 1,000 is said at Save, keeps its last
//      sentence; an entry already saved with a 300-character prompt is not changed;
//   4. the winner card sits inside the window at 1280x720, 1024x768 and 1920x1080 for the 348 and the 1,000 character prompt, task
//      text at 24 px for the 348 at 1280x720, never below 16 px; at 360 px the card scrolls inside the window and its buttons
//      can be reached; nothing scrolls sideways; History lists it inside the panel.
// Every name is made up. Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11171;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a).slice(0, 160)}, want ${JSON.stringify(b).slice(0, 160)})`);

const LONG = 'Alexander puts $2,000 into each of two accounts that pay 10% interest a year. Account A pays simple interest, figured on the original amount only. Account B pays compound interest, which is added to the balance each year. After 4 years, how much more is in account B than in account A? Round only the final balance of account B to the nearest cent.';
const LAST = 'What is the made-up final question, in the last sentence?';
const VLONG = (LONG + ' ').repeat(3) + LAST;
const ROSTER = ['Ada Lovelace-Montgomery', 'Bo'];
ok(LONG.length === 348, 'the long problem is the shipped 348 characters');

const server = await serve(PORT);
const browser = await launch();

async function open(w, h, { typed = ['X'], history = null } = {}) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.addInitScript(({ roster, typed, history }) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('np_rosters', JSON.stringify({ 'Period 1': roster }));
    localStorage.setItem('np_current', JSON.stringify(roster));
    localStorage.setItem('np_prompts', JSON.stringify(typed));
    if (history) localStorage.setItem('np_history', JSON.stringify(history));
  }, { roster: ROSTER, typed, history });
  await page.goto(BASE + '/Tools/007-Name Picker.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const tab = (page, t) => page.evaluate(x => document.querySelector(`button[data-tab="${x}"]`).click(), t);
const enablePrompts = (page) => page.evaluate(() => { const c = document.getElementById('promptsEnabled'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
async function makeSets(page) {
  return page.evaluate(([long, vlong]) => {
    QuestionBank.importQuestions([
      { prompt: long, answer: 'ANSWER-SECRET-1', unit: 'u' },
      { prompt: vlong, answer: 'ANSWER-SECRET-2', unit: 'u' },
      { prompt: 'A short made-up question?', answer: 'ANSWER-SECRET-3', unit: 'u' }
    ]);
    const ids = QuestionBank.list().map(q => q.id);
    const mk = (name, i) => QuestionBank.saveSet({ name, items: [ids[i]] }).set.id;
    return { long: mk('Long one', 0), vlong: mk('Very long', 1), short: mk('Short', 2) };
  }, [LONG, VLONG]);
}
async function chooseSet(page, id) {
  await tab(page, 'prompts'); await settle(page, 150);
  await page.evaluate(i => { const s = document.getElementById('promptSource'); s.value = 'src:named:' + i; s.dispatchEvent(new Event('change', { bubbles: true })); }, id);
  await settle(page, 150);
}
async function pickAndMeasure(page) {
  await page.evaluate(() => document.getElementById('pickBtn').click());
  await page.waitForSelector('.modal-overlay #modalDone', { timeout: 20000 });
  await settle(page, 1000);   // the pop-in animation is 0.4 s
  return page.evaluate(() => {
    const modal = document.querySelector('.modal-overlay .modal'), m = modal.getBoundingClientRect();
    const task = document.querySelector('.modal-overlay .prompt-task');
    const clone = task.cloneNode(true); clone.querySelector('.prompt-task-label').remove();
    const labelH = task.querySelector('.prompt-task-label').getBoundingClientRect().height;
    const t = task.getBoundingClientRect();
    const buttons = Array.from(document.querySelectorAll('.modal-overlay .modal-buttons button')).map(b => { const r = b.getBoundingClientRect(); return [r.left, r.right]; });
    return {
      text: clone.textContent.trim(), fs: parseFloat(getComputedStyle(task).fontSize), innerW: innerWidth, innerH: innerHeight,
      modal: { top: m.top, bottom: m.bottom, left: m.left, right: m.right, scrollH: modal.scrollHeight, clientH: modal.clientHeight, scrollW: modal.scrollWidth, clientW: modal.clientWidth },
      taskClipped: task.scrollHeight > task.clientHeight + 1 || task.scrollWidth > task.clientWidth + 1,
      taskInsideModal: t.left >= m.left - 1 && t.right <= m.right + 1,
      buttonsInside: buttons.every(([l, r]) => l >= m.left - 1 && r <= m.right + 1),
      docScroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth], labelH
    };
  });
}
const close = async (page) => { await page.evaluate(() => document.getElementById('modalDone').click()); await settle(page, 300); };

/* ---- 1, 2 and 4: three windows ---- */
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080], [360, 740]]) {
  const L = `${w}x${h}: `;
  const page = await open(w, h);
  const ids = await makeSets(page);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  await enablePrompts(page);

  // the 348-character problem, whole
  await chooseSet(page, ids.long);
  ok(await page.$eval('#promptCutNote', n => n.hidden), L + 'no cut note for a 348-character problem');
  let r = await pickAndMeasure(page);
  eq(r.text, LONG, L + 'the winner card shows the whole 348 characters, question included');
  ok(r.text.endsWith('to the nearest cent.'), L + 'its last sentence is on the card');
  ok(!/ANSWER-SECRET/.test(r.text), L + 'never the answer');
  ok(r.docScroll[0] <= r.docScroll[1], L + 'the page does not scroll sideways');
  ok(!r.taskClipped && r.taskInsideModal && r.buttonsInside, L + 'the task and the buttons sit inside the card');
  if (w >= 1024) {
    ok(r.modal.top >= 0 && r.modal.bottom <= r.innerH && r.modal.left >= 0 && r.modal.right <= r.innerW, L + `the card is inside the window (${Math.round(r.modal.top)}..${Math.round(r.modal.bottom)} of ${r.innerH})`);
    ok(r.modal.scrollH <= r.modal.clientH + 1, L + 'and needs no scrolling');
    ok(r.fs >= 24, L + `task text is ${r.fs}px (at least 24)`);
    if (w === 1280) await page.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/after-348-${w}x${h}.png` : '/dev/null' }).catch(() => {});
  } else {
    ok(r.modal.left >= 0 && r.modal.right <= r.innerW && r.modal.top >= -0.5 && r.modal.bottom <= r.innerH + 0.5, L + `the card is inside the window (${Math.round(r.modal.top)}..${Math.round(r.modal.bottom)} of ${r.innerH})`);
    ok(r.fs >= 16, L + `task text is ${r.fs}px`);
  }
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('np_history') || '[]'));
  eq(log[log.length - 1].prompt, LONG, L + 'the log holds all 348 characters');
  await close(page);

  // History lists it inside the panel
  await page.evaluate(() => document.querySelector('.panel').classList.add('open'));
  await tab(page, 'history'); await settle(page, 400);
  const hist = await page.evaluate(() => { const p = document.querySelector('.panel'); const it = document.querySelector('#historyList .history-item'); const r = it.getBoundingClientRect(), pr = p.getBoundingClientRect(); return { text: it.textContent.includes('Round only the final balance'), inside: r.left >= pr.left - 1 && r.right <= pr.right + 1, sideways: p.scrollWidth > p.clientWidth + 1 }; });
  ok(hist.text && hist.inside && !hist.sideways, L + `History shows the whole problem inside the panel (${JSON.stringify(hist)})`);
  await page.evaluate(() => document.querySelector('.panel').classList.remove('open'));

  // the 1,000-character-plus question: said first, shown with its start and last sentence
  await chooseSet(page, ids.vlong);
  ok(!(await page.$eval('#promptCutNote', n => n.hidden)) && /1 of the questions in this set is longer than 1,000 characters and will be shortened/.test(await page.$eval('#promptCutNote', n => n.textContent)), L + 'the Prompts tab says, before it is used, that a question is too long');
  await tab(page, 'names'); await settle(page, 100);
  r = await pickAndMeasure(page);
  ok(r.text.length <= 1000 && r.text.startsWith('Alexander puts $2,000') && r.text.endsWith(LAST), L + `the long one is shortened, with its start and its last sentence (${r.text.length} characters)`);
  ok(!r.taskClipped && r.taskInsideModal && r.buttonsInside, L + 'the shortened task and the buttons sit inside the card');
  if (w >= 1024) {
    ok(r.modal.top >= 0 && r.modal.bottom <= r.innerH && r.modal.scrollH <= r.modal.clientH + 1, L + `the card with 1,000 characters is inside the window with no scrolling (${Math.round(r.modal.top)}..${Math.round(r.modal.bottom)} of ${r.innerH}, text ${r.fs}px)`);
    ok(r.fs >= 16, L + 'and the text is at least 16 px');
  } else {
    // a phone: the card scrolls inside the window and its Done button can be reached
    const reach = await page.evaluate(() => { const m = document.querySelector('.modal-overlay .modal'); m.scrollTop = m.scrollHeight; const b = document.getElementById('modalDone').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
    ok(r.modal.top >= -0.5 && r.modal.bottom <= r.innerH + 0.5 && reach, L + 'at 360 px the card scrolls inside the window and Done can be reached');
  }
  if (w === 1280 && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/after-1000-${w}x${h}.png` });
  await close(page);
  ok(page.__errs.length === 0, L + 'no console errors (' + page.__errs.join(' | ') + ')');
  await page.close();
}

/* ---- 3: typed prompts, and what was saved before ---- */
{
  const old300 = 'o'.repeat(300);
  const page = await open(1280, 900, { typed: ['T'], history: [{ name: 'Old Entry', time: '09:00 AM', prompt: old300, date: '2026-12-01' }] });
  await tab(page, 'prompts'); await settle(page, 150);
  const five = 'Five hundred. '.repeat(35).trim();            // 489 characters, a typed prompt over the old cap
  const huge = ('A made-up story sentence. '.repeat(60)) + 'The made-up question at the end?';
  await page.evaluate(() => document.querySelector('.panel').classList.add('open'));
  await page.fill('#promptsInput', five + '\n' + huge + '\nShort one');
  await page.click('#savePrompts'); await settle(page, 200);
  ok(!(await page.$eval('#promptCutNote', n => n.hidden)) && /1 of your prompts is longer than 1,000 characters/.test(await page.$eval('#promptCutNote', n => n.textContent)), 'Save says that one typed prompt is too long');
  await page.reload({ waitUntil: 'networkidle' }); await settle(page, 300);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('np_prompts')));
  eq(kept[0], five, 'a typed 489-character prompt survives a reload whole (it was cut to 300)');
  ok(kept[1].length <= 1000 && kept[1].endsWith('The made-up question at the end?') && kept[1].startsWith('A made-up story sentence.'), 'a typed prompt over 1,000 keeps its start and its last sentence');
  eq(kept[2], 'Short one', 'a short one is as typed');
  await enablePrompts(page);
  await page.evaluate(() => document.getElementById('pickBtn').click());
  await page.waitForSelector('.modal-overlay #modalDone', { timeout: 20000 });
  await settle(page, 300);
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('np_history')));
  eq(hist[0].prompt, old300, 'an entry saved before with a 300-character prompt is exactly as it was after a pick wrote the history again');
  ok(hist.length === 2, 'and the pick is added after it');
  await page.close();
}

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
