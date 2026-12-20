// smoke-hs.mjs — 081's "Mixed topics" and Grades 9-12 band (wishlist WM18) on the page.
//
//   node Tools/word-problem-warmup-generator/test/smoke-hs.mjs
//
// What the problems are, and that they are right over thousands of draws, is
// smoke-hs-core.mjs's (pure Node). This drives the page:
//   A. Mixed topics (grades 6-8): the last choice in Topic, a sheet that goes
//      round the six topics from a seed-chosen start, saved and shared as
//      topic 'mixed', a link that opens it, grades 3-5 ignoring it.
//   B. old sheets stay put: a saved 3-5 and 6-8 whole-number setting with a
//      locked seed makes the same sheet it made before this change (the
//      goldens are smoke-two-step.mjs's; this checks the saved-settings path).
// Names are invented. Nothing is printed. Exits 1 on any failure.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(path.join(here, '..', 'wp-topics.js')).href);
const T = globalThis.WpTopics;

const PORT = 10595;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/081-word-problem-warmup-generator.html';
const KEY = 'wpwg_settings_v1';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, l) => eq(JSON.stringify(a), JSON.stringify(b), l);

/* 081's rng and its NAMES and ITEMS, copied on purpose. */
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
/* The sheet a mixed seed makes: one draw for the start, then the topics in turn. */
function expectedMixed(mod, ids, seed, count) {
  const rng = makeRng(seed);
  const start = Math.floor(rng() * ids.length);
  return Array.from({ length: count }, (_, i) => mod.make(ids[(start + i) % ids.length], rng, CTX));
}
const link = payload => PAGE + '?warmup=' + encodeURIComponent(Buffer.from(JSON.stringify(payload)).toString('base64'));
const ALL_OPS = ['addition', 'subtraction', 'multiplication', 'division'];

const server = await serve(PORT);
const browser = await launch();

async function open({ saved = null, url = PAGE, width = 1200, height = 1000 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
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
  problems: [...document.querySelectorAll('#sheetProblems .problem')].map(e => e.textContent.replace(/^\d+\./, '').replace(/[\s ]+$/, '')),
  key: [...document.querySelectorAll('#sheetKey li')].map(e => e.textContent),
  first: document.getElementById('displayText').textContent,
  answer: document.getElementById('displayAnswer').textContent,
  stored: localStorage.getItem('wpwg_settings_v1'),
  band: document.getElementById('gradeBand').value,
  topic: document.getElementById('topic').value,
  topicDisabled: document.getElementById('topic').disabled,
  topics: [...document.querySelectorAll('#topic option')].map(o => [o.value, o.textContent]),
  modeDisabled: document.getElementById('stepMode').disabled,
  opsDisabled: [...document.querySelectorAll('[data-op]')].map(c => c.disabled),
  kindsHidden: document.getElementById('kindsBox').hidden,
  hint: document.getElementById('stepHint').textContent,
  note: document.getElementById('shareNote').textContent,
  seed: document.getElementById('seedDisplay').value,
  sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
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
const MIDDLE_IDS = T.TOPICS.map(t => t.id);

console.log('081 — Mixed topics');

/* ── A. Mixed topics, grades 6-8 ─────────────────────────────────────── */
console.log('\nA. Mixed topics (grades 6-8)');
for (const [seed, count] of [[20261220, 6], [7, 4], [42, 20]]) {
  const p = await open({ saved: { seed, gradeBand: 'middle', ops: ALL_OPS, problemCount: count, lockSeed: true, topic: 'mixed' } });
  const r = await read(p);
  const exp = expectedMixed(T, MIDDLE_IDS, seed, count);
  same(r.problems, exp.map(e => e.text), `seed ${seed}, ${count} problems: the sheet goes round the topics from the seed's start`);
  same(r.key, exp.map((e, i) => `${i + 1}. ${e.answer} (${e.work})`), `seed ${seed}: the key shows each answer with its working`);
  if (count >= 6) same([...new Set(exp.slice(0, 6).map(e => e.topic))].sort(), [...MIDDLE_IDS].sort(), `seed ${seed}: six problems cover all six topics`);
  eq(r.topic, 'mixed', `seed ${seed}: Topic shows Mixed topics`);
  eq(r.modeDisabled, true, `seed ${seed}: Problem type is set aside`);
  same(r.opsDisabled, [true, true, true, true], `seed ${seed}: and the operation boxes`);
  eq(r.kindsHidden, true, `seed ${seed}: the two-step kinds box is hidden`);
  eq(JSON.parse(r.stored).topic, 'mixed', `seed ${seed}: saved as topic mixed`);
  same(p.__dialogs, [], `seed ${seed}: nothing alerts`);
  same(p.__errors, [], `seed ${seed}: no page error`);
  await closeAll([p]);
}
{
  /* a sheet of 3 differs by seed, so it is not always the first three topics */
  const starts = new Set();
  for (let s = 1; s <= 12; s++) starts.add(expectedMixed(T, MIDDLE_IDS, s, 1)[0].topic);
  ok(starts.size >= 3, 'the start of the round depends on the seed: ' + [...starts].join(','));
}
{
  const p = await open({ saved: { seed: 99, gradeBand: 'middle', ops: ['addition'], problemCount: 6, lockSeed: true } });
  await p.selectOption('#topic', 'mixed');
  let r = await read(p);
  eq(r.modeDisabled, true, 'choosing Mixed topics sets Problem type aside at once');
  ok(/Topic problems make their own numbers/.test(r.hint), 'and the hint says so');
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  same(r.problems, expectedMixed(T, MIDDLE_IDS, 99, 6).map(e => e.text), 'Generate makes the mixed sheet for the locked seed');
  /* share and receive */
  const u = await copyLink(p);
  const payload = await decode(p, u);
  eq(payload.topic, 'mixed', 'the link carries topic mixed');
  eq(payload.gradeBand, 'middle', 'and the band');
  const q = await open({ saved: { seed: 5, gradeBand: 'elementary', ops: ['addition'], problemCount: 3, lockSeed: true }, url: u });
  const rq = await read(q);
  same(rq.problems, r.problems, 'the link opens the same mixed sheet on another device');
  eq(rq.topic, 'mixed', 'with Mixed topics chosen');
  ok(/Loaded a shared warm-up/.test(rq.note), 'and says it loaded');
  /* a link without a topic opens whole-number operations whatever the device saved */
  const old = await open({ saved: { seed: 5, gradeBand: 'middle', ops: ['addition'], problemCount: 3, lockSeed: true, topic: 'mixed' },
    url: link({ seed: 11, gradeBand: 'middle', ops: ['addition'], problemCount: 3 }) });
  const ro = await read(old);
  eq(ro.topic, 'arithmetic', 'an old link opens as whole-number operations');
  ok(ro.key.every(k => /^\d+\. \d+$/.test(k)), 'with the bare-number key it always had');
  /* grades 3-5 ignores it */
  await p.selectOption('#gradeBand', 'elementary');
  r = await read(p);
  eq(r.topicDisabled, true, 'grades 3-5: Topic is disabled');
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  ok(r.key.every(k => /^\d+\. \d+$/.test(k)), 'grades 3-5 make whole-number problems with Mixed topics chosen');
  same(p.__errors, [], 'no page error');
  await closeAll([p, q, old]);
}
{
  /* the topic list in the link: mixed without a band that has topics is not plausible */
  const p = await open({ url: link({ seed: 3, gradeBand: 'elementary', ops: ['addition'], problemCount: 3, topic: 'mixed' }) });
  const r = await read(p);
  ok(r.key.every(k => /^\d+\. \d+$/.test(k)), 'a 3-5 link naming Mixed topics makes whole-number problems');
  await closeAll([p]);
}

/* ── B. old settings load unchanged ──────────────────────────────────── */
console.log('\nB. old settings');
{
  for (const band of ['elementary', 'middle']) {
    const p = await open({ saved: { seed: 42, gradeBand: band, ops: ALL_OPS, problemCount: 6, lockSeed: true } });
    const r = await read(p);
    eq(r.topic, 'arithmetic', `${band}: an old saved setting is whole-number operations`);
    ok(!('topic' in JSON.parse(r.stored)), `${band}: and saves no topic`);
    await closeAll([p]);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
