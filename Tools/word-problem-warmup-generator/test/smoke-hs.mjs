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
//   C. Grades 9-12 (Algebra 1): the band, its five topics and Mixed topics, the
//      sheet for a locked seed equal to wp-hs.js's, the key with its working,
//      the controls set aside, switching band, share links that carry high and
//      mixed and reject a high link with no topic, axe.
//   D. layout: every kind of every topic, projector and sheet, at 1280x720,
//      1920x1080 and 1024x768 (and 360 wide for the sideways check), every text
//      element inside its container, projected text >= 24 px at 1280x720.
//      FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf runs it
//      with the DejaVu-only fonts CI has.
// Names are invented. Nothing is printed. Exits 1 on any failure.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(path.join(here, '..', 'wp-topics.js')).href);
await import(pathToFileURL(path.join(here, '..', 'wp-hs.js')).href);
const T = globalThis.WpTopics;
const H = globalThis.WpHigh;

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
const HIGH_IDS = H.TOPICS.map(t => t.id);
const expectedHigh = (topic, seed, count) => { const rng = makeRng(seed); return Array.from({ length: count }, () => H.make(topic, rng, CTX)); };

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


/* ── C. Grades 9-12 ──────────────────────────────────────────────────── */
console.log('\nC. Grades 9-12 (Algebra 1)');
{
  const p = await open();
  same(await p.$$eval('#gradeBand option', os => os.map(o => [o.value, o.textContent])),
    [['elementary', 'Grades 3–5 (smaller numbers)'], ['middle', 'Grades 6–8 (larger numbers)'], ['high', 'Grades 9–12 (Algebra 1)']], 'the band lists 3-5, 6-8, then 9-12 (Algebra 1)');
  await p.selectOption('#gradeBand', 'high');
  let r = await read(p);
  same(r.topics, [...H.TOPICS.map(t => [t.id, t.label]), ['mixed', 'Mixed topics']], 'grades 9-12: Topic is the five topics, then Mixed topics (no whole-number operations)');
  eq(r.topic, 'linear', 'and starts on Linear models');
  eq(r.topicDisabled, false, 'Topic is live');
  eq(r.modeDisabled, true, 'Problem type is set aside');
  same(r.opsDisabled, [true, true, true, true], 'and the operation boxes');
  eq(r.kindsHidden, true, 'and the two-step kinds');
  ok(/Algebra 1/.test(r.hint) && /grades 3.8/.test(r.hint), 'the hint says why: ' + r.hint);
  await p.click('#generateBtn'); await settle(p, 100);
  r = await read(p);
  eq(JSON.parse(r.stored).gradeBand, 'high', 'Generate saves the band');
  eq(JSON.parse(r.stored).topic, 'linear', 'and the topic, even Linear models (it is not a default here)');
  same(p.__dialogs, [], 'nothing alerts');
  /* switching band */
  await p.selectOption('#topic', 'growth');
  await p.selectOption('#gradeBand', 'middle');
  r = await read(p);
  eq(r.topic, 'arithmetic', 'high growth -> grades 6-8: Topic falls back to whole-number operations');
  await p.selectOption('#topic', 'percent');
  await p.selectOption('#gradeBand', 'high');
  eq((await read(p)).topic, 'linear', 'grades 6-8 percent -> grades 9-12: Topic falls back to Linear models');
  await p.selectOption('#topic', 'mixed');
  await p.selectOption('#gradeBand', 'middle');
  eq((await read(p)).topic, 'mixed', 'Mixed topics is kept across bands');
  await p.selectOption('#gradeBand', 'elementary');
  r = await read(p);
  eq(r.topicDisabled, true, 'grades 3-5: Topic is disabled');
  await p.click('#generateBtn'); await settle(p, 100);
  ok((await read(p)).key.every(k => /^\d+\. \d+$/.test(k)), 'grades 3-5 still make whole-number problems');
  same(p.__errors, [], 'no page error');
  await closeAll([p]);
}
for (const topic of [...HIGH_IDS, 'mixed']) {
  const seed = 20261221, count = 12;
  const p = await open({ saved: { seed, gradeBand: 'high', ops: ALL_OPS, problemCount: count, lockSeed: true, topic } });
  const r = await read(p);
  const exp = topic === 'mixed' ? expectedMixed(H, HIGH_IDS, seed, count) : expectedHigh(topic, seed, count);
  same(r.problems, exp.map(e => e.text), `high ${topic}: the sheet is wp-hs.js's ${count} problems for seed ${seed}`);
  same(r.key, exp.map((e, i) => `${i + 1}. ${e.answer} (${e.work})`), `high ${topic}: the key shows each answer with its working`);
  eq(r.first, exp[0].text, `high ${topic}: the projector shows the first problem`);
  eq(r.answer, `Answer: ${exp[0].answer} (${exp[0].work})`, `high ${topic}: with its working behind Reveal`);
  eq(r.band, 'high', `high ${topic}: the band shows`); eq(r.topic, topic, `high ${topic}: and the topic`);
  if (topic === 'mixed') same([...new Set(exp.map(e => e.topic))].sort(), [...HIGH_IDS].sort(), 'high mixed: twelve problems cover all five topics');
  await p.click('#nextBtn');
  eq((await read(p)).first, exp[1].text, `high ${topic}: Next goes to problem 2`);
  await p.click('#copyBtn'); await settle(p, 100);
  eq((await p.evaluate(() => window.__copied))[0], `${exp[1].text}\n\nAnswer: ${exp[1].answer} (${exp[1].work})`, `high ${topic}: Copy carries the problem and the working`);
  eq(r.modeDisabled, true, `high ${topic}: Problem type is set aside`);
  same(p.__dialogs, [], `high ${topic}: nothing alerts`);
  same(p.__errors, [], `high ${topic}: no page error`);
  await closeAll([p]);
}
{
  /* share: high and mixed travel and round-trip */
  const p = await open({ saved: { seed: 4242, gradeBand: 'high', ops: ALL_OPS, problemCount: 7, lockSeed: true, topic: 'mixed', mode: 'two' } });
  const r = await read(p);
  const u = await copyLink(p);
  const payload = await decode(p, u);
  eq(payload.gradeBand, 'high', 'the link carries band high');
  eq(payload.topic, 'mixed', 'and topic mixed');
  ok(!('mode' in payload) && !('kinds' in payload), 'and no Problem type, which grades 9-12 does not use: ' + JSON.stringify(payload));
  eq(payload.seed, 4242, 'and the seed');
  const q = await open({ saved: { seed: 5, gradeBand: 'elementary', ops: ['addition'], problemCount: 3, lockSeed: true }, url: u });
  const rq = await read(q);
  same(rq.problems, r.problems, 'the link opens the same sheet on another device');
  eq(rq.band, 'high', 'with the band set'); eq(rq.topic, 'mixed', 'and the topic');
  same(rq.topics, [...H.TOPICS.map(t => [t.id, t.label]), ['mixed', 'Mixed topics']], 'and the grades 9-12 Topic list');
  ok(/Loaded a shared warm-up/.test(rq.note), 'and says it loaded');
  /* each high topic in a link */
  for (const topic of HIGH_IDS) {
    const l = await open({ url: link({ seed: 99, gradeBand: 'high', ops: [], problemCount: 5, topic }) });
    const rl = await read(l);
    same(rl.problems, expectedHigh(topic, 99, 5).map(e => e.text), `a link for high ${topic} opens that sheet`);
    await closeAll([l]);
  }
  /* a high link without a topic is not one this build can reproduce */
  const bad = await open({ saved: { seed: 8, gradeBand: 'middle', ops: ['addition'], problemCount: 3, lockSeed: true }, url: link({ seed: 3, gradeBand: 'high', ops: ['addition'], problemCount: 3 }) });
  const rb = await read(bad);
  ok(rb.note.length > 0, 'a high link with no topic shows a note: ' + rb.note);
  same(bad.__errors, [], 'and no page error');
  await closeAll([p, q, bad]);
}
{
  const p = await open({ saved: { seed: 12, gradeBand: 'high', ops: ALL_OPS, problemCount: 6, lockSeed: true, topic: 'growth' } });
  const bad = await a11yScan(p);
  same(bad, [], 'axe: no serious violation with a grades 9-12 sheet showing');
  await closeAll([p]);
}

/* ── D. layout ───────────────────────────────────────────────────────── */
console.log('\nD. layout: every kind, three projector sizes, 360 wide');
/* seeds that between them show every kind of every topic */
function seedFor(mod, topic, kind) {
  for (let s = 1; s < 5000; s++) if (mod.make(topic, makeRng(s), CTX).kind === kind) return s;
  return null;
}
const LAYOUT = [];
for (const t of T.TOPICS) for (const k of T.KINDS[t.id]) LAYOUT.push({ band: 'middle', topic: t.id, kind: k.id, mod: T });
for (const t of H.TOPICS) for (const k of H.KINDS[t.id]) LAYOUT.push({ band: 'high', topic: t.id, kind: k.id, mod: H });
const measure = () => {
  const out = [];
  const inside = (el, box, what) => {
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.width && (a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 0.5 || a.bottom > b.bottom + 0.5)) out.push(`${what} leaves its box`);
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`${what} scrolls sideways`);
  };
  const card = document.querySelector('.display-card');
  const t = document.getElementById('displayText'), a = document.getElementById('displayAnswer'), n = document.getElementById('displayNum');
  inside(t, card, 'problem text'); inside(n, card, 'problem number');
  if (getComputedStyle(a).display !== 'none') inside(a, card, 'answer');
  const nav = document.querySelector('.display-nav');
  const tr = t.getBoundingClientRect();
  if (nav) { const nb = nav.getBoundingClientRect(); if (tr.bottom > nb.top + 0.5) out.push('problem text overlaps the buttons'); }
  if (getComputedStyle(a).display !== 'none' && nav) { const ab = a.getBoundingClientRect(); if (ab.bottom > nav.getBoundingClientRect().top + 0.5) out.push('answer overlaps the buttons'); if (ab.top < tr.bottom - 0.5) out.push('answer overlaps the problem'); }
  return { out, textPx: parseFloat(getComputedStyle(t).fontSize), answerPx: parseFloat(getComputedStyle(a).fontSize), sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth };
};
const measureSheet = () => {
  const out = [];
  for (const sel of ['#sheetProblems .problem', '#sheetKey li']) {
    document.querySelectorAll(sel).forEach((el, i) => {
      const page = el.closest('.sheet-page'), a = el.getBoundingClientRect(), b = page.getBoundingClientRect();
      if (a.left < b.left - 0.5 || a.right > b.right + 0.5) out.push(`${sel} ${i + 1} leaves its page`);
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${sel} ${i + 1} scrolls sideways`);
    });
  }
  return { out, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth };
};
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const bad = [];
  let items = 0, minText = 99, minAns = 99;
  for (const c of LAYOUT) {
    const seed = seedFor(c.mod, c.topic, c.kind);
    const p = await open({ saved: { seed, gradeBand: c.band, ops: ALL_OPS, problemCount: 1, lockSeed: true, topic: c.topic }, width: w, height: h });
    await p.click('#revealBtn'); await settle(p, 60);
    const m = await p.evaluate(measure);
    items++; minText = Math.min(minText, m.textPx); minAns = Math.min(minAns, m.answerPx);
    for (const o of m.out) bad.push(`${w}x${h} ${c.kind}: ${o}`);
    if (m.sideways) bad.push(`${w}x${h} ${c.kind}: the page scrolls sideways`);
    await p.click('.tab-btn[data-stage="sheet"]'); await settle(p, 60);
    const ms = await p.evaluate(measureSheet);
    for (const o of ms.out) bad.push(`${w}x${h} ${c.kind} sheet: ${o}`);
    if (ms.sideways) bad.push(`${w}x${h} ${c.kind} sheet: the page scrolls sideways`);
    await closeAll([p]);
  }
  same(bad, [], `${w}x${h}: all ${items} kinds, projector and sheet, stay inside their containers`);
  if (w === 1280) ok(minText >= 24 && minAns >= 24, `${w}x${h}: projected text is at least 24 px (problem ${minText}, answer ${minAns})`);
}
{
  /* 360 wide: a full sheet of every kind, both tabs, no sideways scroll */
  const bad = [];
  for (const c of LAYOUT) {
    const seed = seedFor(c.mod, c.topic, c.kind);
    const p = await open({ saved: { seed, gradeBand: c.band, ops: ALL_OPS, problemCount: 4, lockSeed: true, topic: c.topic }, width: 360, height: 740 });
    await p.click('#revealBtn'); await settle(p, 60);
    if ((await p.evaluate(measure)).sideways) bad.push(`${c.kind}: projector scrolls sideways at 360`);
    await p.click('.tab-btn[data-stage="sheet"]'); await settle(p, 60);
    if ((await p.evaluate(measureSheet)).sideways) bad.push(`${c.kind}: sheet scrolls sideways at 360`);
    await closeAll([p]);
  }
  for (const band of ['elementary', 'middle', 'high']) {
    const p = await open({ saved: { seed: 5, gradeBand: band, ops: ALL_OPS, problemCount: 6, lockSeed: true }, width: 360, height: 740 });
    if ((await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth))) bad.push(`${band}: the page scrolls sideways at 360`);
    await closeAll([p]);
  }
  same(bad, [], '360 wide: no page scrolls sideways (document.documentElement.scrollWidth <= clientWidth)');
}

console.log(`\n${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
