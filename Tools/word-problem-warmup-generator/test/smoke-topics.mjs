// smoke-topics.mjs — 081's Topic control (improvement list M05) on the page.
//
//   node Tools/word-problem-warmup-generator/test/smoke-topics.mjs
//
// What the problems are, and that they are right over 20,000 draws a topic, is
// smoke-topics-core.mjs's (pure Node). This drives the page: the Topic select
// lists whole-number operations and the module's topics, defaults to whole-number
// operations and saves nothing new until it is changed; a topic sheet for a
// locked seed is the module's sheet for that seed (computed here with a copy of
// the page's rng and lists), with the working in the key and on the projector;
// a topic sets Problem type and the operation boxes aside and says so; grades
// 3-5 make whole-number problems; the topic is saved and shared only when it is
// not whole-number operations; a link with a topic opens that sheet on another
// device, a link without one opens as whole-number operations whatever that
// device saved, and a topic link naming no operation still opens. axe runs with
// a topic sheet showing. Names are invented. Nothing is printed.
//
// Exits 1 on any failure.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(path.join(here, '..', 'wp-topics.js')).href);
const T = globalThis.WpTopics;

const PORT = 8990;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/081-word-problem-warmup-generator.html';
const KEY = 'wpwg_settings_v1';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, l) => eq(JSON.stringify(a), JSON.stringify(b), l);

/* 081's rng and its NAMES and ITEMS, copied on purpose: the expected sheet is
   computed here from the module, not read from the page. */
function makeRng(seed) {
  let state = seed >>> 0;
  return function () {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const CTX = {
  names: ['Maya', 'Ethan', 'Priya', 'Jaden', 'Sofia', 'Marcus', 'Aaliyah', 'Owen', 'Lucia', 'Deshawn', 'Ivy', 'Noah', 'Fatima', 'Caleb', 'Zoe', 'Kenji'],
  items: ['stickers', 'trading cards', 'marbles', 'baseball cards', 'pencils', 'stamps', 'bracelets', 'comic books', 'seashells', 'granola bars'],
};
const expected = (topic, seed, count) => { const rng = makeRng(seed); return Array.from({ length: count }, () => T.make(topic, rng, CTX)); };
const link = payload => PAGE + '?warmup=' + encodeURIComponent(Buffer.from(JSON.stringify(payload)).toString('base64'));
const ALL_OPS = ['addition', 'subtraction', 'multiplication', 'division'];

const server = await serve(PORT);
const browser = await launch();

async function open({ saved = null, url = PAGE } = {}) {
  const page = await prepPage(browser, BASE, { width: 1200, height: 1000 });
  page.__dialogs = []; page.__errors = [];
  page.on('dialog', d => { page.__dialogs.push({ type: d.type(), message: d.message() }); d.dismiss(); });
  page.on('pageerror', e => page.__errors.push(e.message));
  await page.addInitScript(([k, v]) => {
    if (v !== null && !sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); }
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied.push(t); return Promise.resolve(); } }, configurable: true });
  }, [KEY, saved ? JSON.stringify(saved) : null]);
  await page.goto(url, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
const read = page => page.evaluate(() => ({
  problems: [...document.querySelectorAll('#sheetProblems .problem')].map(e => e.textContent.replace(/^\d+\./, '').replace(/[\s ]+$/, '')),
  key: [...document.querySelectorAll('#sheetKey li')].map(e => e.textContent),
  first: document.getElementById('displayText').textContent,
  answer: document.getElementById('displayAnswer').textContent,
  answerShown: document.getElementById('displayAnswer').classList.contains('shown'),
  stored: localStorage.getItem('wpwg_settings_v1'),
  topic: document.getElementById('topic').value,
  topicDisabled: document.getElementById('topic').disabled,
  topics: [...document.querySelectorAll('#topic option')].map(o => [o.value, o.textContent]),
  modeDisabled: document.getElementById('stepMode').disabled,
  opsDisabled: [...document.querySelectorAll('[data-op]')].map(c => c.disabled),
  kindsHidden: document.getElementById('kindsBox').hidden,
  hint: document.getElementById('stepHint').textContent,
  hintShown: getComputedStyle(document.getElementById('stepHint')).display !== 'none',
  note: document.getElementById('shareNote').textContent,
}));
const closeAll = async pages => { for (const p of pages) await p.context().close(); };
async function copyLink(page) {
  await page.click('#shareBtn'); await settle(page, 250);
  await page.click('.share-sheet-rows button[data-share="copy"]'); await settle(page, 250);
  const u = await page.evaluate(() => window.__copied[window.__copied.length - 1]);
  await page.keyboard.press('Escape');
  return u;
}
const decode = (page, u) => page.evaluate(x => window.StateLink.decodeState(new URL(x).searchParams.get('warmup')), u);

console.log('081 — Topic');

/* ── A. the control, and the default untouched ──────────────────────────── */
console.log('\nA. the Topic control');
{
  const p = await open();
  const r = await read(p);
  same(r.topics, [['arithmetic', 'Whole-number operations'], ...T.TOPICS.map(t => [t.id, t.label]), ['mixed', 'Mixed topics']], 'Topic lists whole-number operations, the module\'s topics, then Mixed topics (WM18)');
  eq(r.topic, 'arithmetic', 'and starts on whole-number operations');
  eq(r.topicDisabled, false, 'enabled in grades 6-8');
  same(r.opsDisabled, [false, false, false, false], 'the operation boxes are live');
  eq(r.modeDisabled, false, 'and so is Problem type');
  ok(!('topic' in JSON.parse(r.stored)), 'the default saves no topic: ' + r.stored);
  ok(r.key.every(k => /^\d+\. \d+$/.test(k)), 'and makes the bare-number key it always made');
  eq(await p.$eval('#topic', el => el.labels[0].textContent), 'Topic', 'the select is labelled "Topic"');
  same(p.__errors, [], 'no page error');
  await closeAll([p]);
}

/* ── B. a topic sheet is the module's sheet for its seed ────────────────── */
console.log('\nB. topic sheets');
for (const topic of T.TOPICS.map(t => t.id)) {
  const seed = 20261205, count = 8;
  const p = await open({ saved: { seed, gradeBand: 'middle', ops: ALL_OPS, problemCount: count, lockSeed: true, topic } });
  const r = await read(p);
  const exp = expected(topic, seed, count);
  same(r.problems, exp.map(e => e.text), `${topic}: the sheet is the module's ${count} problems for seed ${seed}`);
  same(r.key, exp.map((e, i) => `${i + 1}. ${e.answer} (${e.work})`), `${topic}: the key shows each answer with its working`);
  eq(r.first, exp[0].text, `${topic}: the projector shows the first problem`);
  eq(r.answer, `Answer: ${exp[0].answer} (${exp[0].work})`, `${topic}: with its working behind Reveal`);
  eq(r.answerShown, false, `${topic}: hidden until revealed`);
  await p.click('#revealBtn');
  eq((await read(p)).answerShown, true, `${topic}: Reveal shows it`);
  await p.click('#nextBtn');
  eq((await read(p)).first, exp[1].text, `${topic}: Next goes to problem 2`);
  await p.click('#copyBtn'); await settle(p, 100);
  eq((await p.evaluate(() => window.__copied))[0], `${exp[1].text}\n\nAnswer: ${exp[1].answer} (${exp[1].work})`, `${topic}: Copy carries the problem and the working`);
  eq(r.topic, topic, `${topic}: Topic shows it`);
  eq(r.modeDisabled, true, `${topic}: Problem type is set aside`);
  same(r.opsDisabled, [true, true, true, true], `${topic}: and the operation boxes`);
  eq(r.kindsHidden, true, `${topic}: the two-step kinds box is hidden`);
  ok(r.hintShown && /Topic problems make their own numbers/.test(r.hint), `${topic}: the hint says why: ` + r.hint);
  ok(/Show the equation” apply to whole-number operations/.test(r.hint), `${topic}: and that Show the equation is the whole-number sheets': ` + r.hint);
  eq(JSON.parse(r.stored).topic, topic, `${topic}: and it is saved`);
  same(p.__dialogs, [], `${topic}: nothing alerts`);
  same(p.__errors, [], `${topic}: no page error`);
  await closeAll([p]);
}

/* ── C. choosing on the page, and back ─────────────────────────────────── */
console.log('\nC. choosing a topic on the page');
{
  const p = await open({ saved: { seed: 99, gradeBand: 'middle', ops: ['addition'], problemCount: 5, lockSeed: true } });
  await p.selectOption('#topic', 'percent');
  let r = await read(p);
  eq(r.modeDisabled, true, 'choosing Percent sets Problem type aside at once');
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  same(r.problems, expected('percent', 99, 5).map(e => e.text), 'Generate makes the percent sheet for the locked seed');
  eq(JSON.parse(r.stored).topic, 'percent', 'and saves the topic');
  await p.selectOption('#topic', 'arithmetic');
  r = await read(p);
  same(r.opsDisabled, [false, false, false, false], 'back to whole-number operations, the boxes are live again');
  eq(r.hintShown, false, 'and the hint goes');
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  ok(!('topic' in JSON.parse(r.stored)), 'and the saved settings drop the topic again: ' + r.stored);
  ok(r.key.every(k => /^\d+\. \d+$/.test(k)), 'with the bare-number key');
  /* grades 3-5 */
  await p.selectOption('#topic', 'ratio');
  await p.selectOption('#gradeBand', 'elementary');
  r = await read(p);
  eq(r.topicDisabled, true, 'grades 3-5: Topic is disabled');
  same(r.opsDisabled, [false, false, false, false], 'grades 3-5: the operation boxes stay live');
  ok(/Topics and two-step problems are for grades 6/.test(r.hint), 'and the hint says topics are for grades 6-8: ' + r.hint);
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  ok(r.key.every(k => /^\d+\. \d+$/.test(k)), 'grades 3-5 make whole-number problems even with a topic chosen');
  await closeAll([p]);
}

/* ── C2. part 2's topics on the page ─────────────────────────────────── */
console.log('\nC2. area and volume, mean, fractions and decimals');
{
  const p = await open({ saved: { seed: 31, gradeBand: 'middle', ops: ['addition'], problemCount: 12, lockSeed: true } });
  for (const [topic, re] of [['geometry', /square|cubic|perimeter|circumference/], ['mean', /mean/], ['fractions', /\d\/\d|\$\d+\.\d\d/]]) {
    await p.selectOption('#topic', topic);
    await p.click('#generateBtn'); await settle(p, 100);
    const r = await read(p);
    same(r.problems, expected(topic, 31, 12).map(e => e.text), `${topic}: Generate makes its sheet for the locked seed`);
    ok(r.problems.some(t => re.test(t)), `${topic}: and the sheet is that topic's: ${r.problems[0]}`);
    ok(r.key.every(k => / \(.+ = .+\)$/.test(k)), `${topic}: every key line has its working`);
    eq(JSON.parse(r.stored).topic, topic, `${topic}: saved`);
  }

  ok(!/&lt;|&amp;/.test(await p.$eval('#sheetProblems', e => e.innerHTML)), 'no escaped markup shows in the sheet');
  same(p.__errors, [], 'no page error');
  await closeAll([p]);
}

/* ── D. links ──────────────────────────────────────────────────────────── */
console.log('\nD. share links');
{
  const s = await open({ saved: { seed: 4242, gradeBand: 'middle', ops: ['multiplication'], problemCount: 7, lockSeed: true, topic: 'proportion' } });
  const sr = await read(s);
  const u = await copyLink(s);
  const payload = await decode(s, u);
  eq(payload.topic, 'proportion', 'the link carries the topic');
  same(Object.keys(payload).filter(k => k !== 'topic').sort(), ['gradeBand', 'ops', 'problemCount', 'seed'], 'and the four fields it always had');
  ok(!JSON.stringify(payload).includes(sr.problems[0].slice(0, 20)), 'no problem text is in the link');
  const rcv = await open({ saved: { seed: 1, gradeBand: 'middle', ops: ALL_OPS, problemCount: 6, lockSeed: false, topic: 'ratio' }, url: u });
  const rr = await read(rcv);
  same(rr.problems, sr.problems, 'another device opens the same sheet');
  same(rr.key, sr.key, 'and the same key');
  eq(rr.topic, 'proportion', 'with Topic set to the sender\'s');
  ok(/Loaded a shared warm-up/.test(rr.note), 'and says it loaded');
  await closeAll([s, rcv]);

  /* an arithmetic sheet's link has no topic */
  const a = await open({ saved: { seed: 4242, gradeBand: 'middle', ops: ['multiplication'], problemCount: 7, lockSeed: true } });
  const ap = await decode(a, await copyLink(a));
  ok(!('topic' in ap), 'a whole-number sheet\'s link has no topic: ' + JSON.stringify(ap));
  const ar = await read(a);
  await closeAll([a]);

  /* an old link without a topic opens as whole-number operations on a device that saved one */
  const old = await open({ saved: { seed: 1, gradeBand: 'middle', ops: ALL_OPS, problemCount: 6, lockSeed: false, topic: 'percent' },
    url: link({ seed: 4242, gradeBand: 'middle', ops: ['multiplication'], problemCount: 7 }) });
  const or = await read(old);
  same(or.problems, ar.problems, 'an old link opens its old sheet, whatever topic this device saved');
  eq(or.topic, 'arithmetic', 'with Topic on whole-number operations');
  ok(!('topic' in JSON.parse(or.stored)), 'and the save drops the topic');
  await closeAll([old]);

  /* a topic link naming no operation opens; a grades 3-5 one does not; junk topics are whole-number */
  const none = await open({ url: link({ seed: 77, gradeBand: 'middle', ops: [], problemCount: 5, topic: 'ratio' }) });
  const nr = await read(none);
  same(nr.problems, expected('ratio', 77, 5).map(e => e.text), 'a topic link naming no operation opens the topic sheet');
  same(none.__dialogs, [], 'with no alert');
  const noOps = await open({ url: link({ seed: 77, gradeBand: 'middle', problemCount: 5, topic: 'ratio' }) });
  same((await read(noOps)).problems, expected('ratio', 77, 5).map(e => e.text), 'and one with no ops field at all');
  same(noOps.__errors, [], 'without a page error');
  const elem = await open({ url: link({ seed: 77, gradeBand: 'elementary', ops: [], problemCount: 5, topic: 'ratio' }) });
  ok(!/Loaded a shared warm-up/.test((await read(elem)).note), 'a grades 3-5 topic link naming no operation is refused (it cannot make a sheet)');
  for (const junk of ['algebra', 'Geometry', '__proto__', '<img src=x>', 3, null]) {
    const j = await open({ url: link({ seed: 4242, gradeBand: 'middle', ops: ['multiplication'], problemCount: 7, topic: junk }) });
    const jr = await read(j);
    same(jr.problems, ar.problems, `a link whose topic is ${JSON.stringify(junk)} is the whole-number sheet`);
    ok(!(await j.content()).includes('<img src=x>'), 'and nothing from the link reaches the markup');
    await closeAll([j]);
  }
  await closeAll([none, noOps, elem]);
}

/* ── E. axe with a topic sheet ─────────────────────────────────────────── */
console.log('\nE. axe');
{
  const ax = await open({ saved: { seed: 5, gradeBand: 'middle', ops: ALL_OPS, problemCount: 6, lockSeed: true, topic: 'percent' } });
  await ax.click('#revealBtn');
  const viol = await a11yScan(ax, { impact: 'serious' });
  eq(viol.length, 0, `axe: no serious or critical violation on a topic sheet with the answer showing: ${JSON.stringify(viol.map(v => v.id))}`);
  await ax.click('.tab-btn[data-stage="sheet"]');
  const v2 = await a11yScan(ax, { impact: 'serious' });
  eq(v2.length, 0, `axe: none on the worksheet tab either: ${JSON.stringify(v2.map(v => v.id))}`);
  await closeAll([ax]);
}

console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
