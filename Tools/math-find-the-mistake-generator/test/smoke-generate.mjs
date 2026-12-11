// smoke-generate.mjs — Math "Find the Mistake" (066): the "Make new mistakes"
// card (M08, mftm-generate.js) on the real page.
//
//   node Tools/math-find-the-mistake-generator/test/smoke-generate.mjs        (port 9171)
//   FONTCONFIG_FILE=<a DejaVu-only fontconfig> node ...                       (CI's fonts)
//
// What it holds:
//   - making five sign problems adds five to the projector shuffle and shows
//     the first of them; the bank lists them marked "made", with no Disable or
//     Delete; nothing is written to localStorage; the same seed twice adds
//     nothing; Clear takes them all out;
//   - the seed: a typed seed makes the same problems after a Clear, a blank box
//     picks one and names it, and a seed that is not a whole number 1-999999
//     is refused;
//   - "One of each" takes the four kinds in turn;
//   - made problems obey the topic filter, in the shuffle and (since M08) in
//     the bank list, which says how many the filters leave out;
//   - the worksheet and its key take them, with the "Common mistake" line;
//   - a share link made while made problems are in the list carries only the
//     teacher's own problems;
//   - text stays inside its box: for every kind, the made problems with the
//     longest text and longest line over 4,000 seeds, plus two more, are shown
//     with both reveals open at 1280x720, 1920x1080 and 1024x768, and every
//     text line (Range rects, measured, never guessed) is inside its block and
//     the projector card, the blocks and buttons do not overlap, and the page
//     does not scroll sideways; the card's own controls do not overlap or leave
//     it at those sizes either.
//
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9171;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/066-math-find-the-mistake-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// The module in Node, to choose the containment cases and to know what a seed makes.
const G = (() => {
  const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../mftm-generate.js', import.meta.url), 'utf8'), ctx);
  return ctx.MftmGen;
})();

/** For every kind: the seeds (count 1, its type) whose problem has the most
    text, the longest single line, and the first two others. */
function containmentCases() {
  const byKind = {};
  for (const t of G.TYPES) {
    for (let seed = 1; seed <= 4000; seed++) {
      const p = G.make(t.id, 1, seed)[0];
      const k = (byKind[p.kind] ||= { type: t.id, seeds: [], total: [-1, 0], line: [-1, 0] });
      const fields = [p.problem, p.work, p.fix, p.explain + ' Common mistake: ' + p.misconception];
      const total = fields.join('').length;
      const line = Math.max(...fields.join('\n').split('\n').map((s) => s.length));
      if (total > k.total[0]) k.total = [total, seed];
      if (line > k.line[0]) k.line = [line, seed];
      if (k.seeds.length < 2) k.seeds.push(seed);
    }
  }
  const out = [];
  for (const [kind, k] of Object.entries(byKind)) {
    for (const seed of new Set([k.total[1], k.line[1], ...k.seeds])) out.push({ kind, type: k.type, seed });
  }
  return out;
}

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1300, height: 950 });
await page.addInitScript(() => { window.print = () => {}; });

async function fresh() {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page);
}
const total = async () => Number(((await page.textContent('#displayNum')) || '').replace(/^.* of /, '')) || 0;
const status = () => page.textContent('#genStatus');
async function makeSet(type, count, seed) {
  await page.selectOption('#genType', type);
  await page.fill('#genCount', String(count));
  await page.fill('#genSeed', seed == null ? '' : String(seed));
  await page.click('#genBtn');
  await settle(page, 60);
}
/** What a seed makes, as the text the page shows. */
const stemsOf = (type, count, seed) => page.evaluate(([t, c, s]) => window.MftmGen.make(t, c, s).map((p) => {
  const d = document.createElement('div'); d.innerHTML = p.problem; return d.textContent;
}), [type, count, seed]);
const madeRows = () => page.$$eval('#bankList .bank-row.generated', (rows) => rows.map((r) => ({
  text: r.querySelector('strong').textContent, buttons: r.querySelectorAll('button').length, pill: !!r.querySelector('.gen-pill'),
})));

console.log('Find the Mistake — make new mistakes');

/* ── 1. five sign problems join the shuffle; Clear takes them out ─────────── */
await fresh();
const before = await total();
ok(before > 60, `the shuffle starts with the built-ins (${before})`);
eq(await page.$$eval('#genType option', (os) => os.map((o) => o.value).join(',')), 'sign,distribute,fractions,percent,mix', 'the kinds on offer');
eq(await page.isDisabled('#genClearBtn'), true, 'Clear starts disabled');
await makeSet('sign', 5, 4821);
eq(await total(), before + 5, 'five sign problems add five to the shuffle');
ok(/^Made 5 sign-error problems from seed 4821\./.test(await status()), 'the status names the count and the seed: ' + await status());
const stems = await stemsOf('sign', 5, 4821);
eq(await page.textContent('#displayProblem'), stems[0], 'the projector shows the first new problem');
let rows = await madeRows();
eq(rows.length, 5, 'the bank lists five made problems');
ok(rows.every((r) => r.buttons === 0 && r.pill), 'each marked "made", with no Disable or Delete button');
eq(JSON.stringify(rows.map((r) => r.text)), JSON.stringify(stems), 'in the order the seed made them');
eq(await page.evaluate(() => localStorage.length), 0, 'nothing is written to localStorage');
await makeSet('sign', 5, 4821);
eq(await total(), before + 5, 'the same seed again adds nothing');
ok(/^Nothing new: seed 4821/.test(await status()), 'and says so');
await page.click('#genClearBtn');
eq(await total(), before, 'Clear takes them all out of the shuffle');
eq((await madeRows()).length, 0, 'and out of the bank');
eq(await page.isDisabled('#genClearBtn'), true, 'and Clear is disabled again');

/* ── 2. seeds ──────────────────────────────────────────────────────────── */
await makeSet('sign', 5, 4821);
eq(JSON.stringify((await madeRows()).map((r) => r.text)), JSON.stringify(stems), 'typing the seed back makes the same five');
await page.click('#genClearBtn');
await makeSet('distribute', 3, null);
const picked = Number(((await status()).match(/from seed (\d+)/) || [])[1]);
ok(picked >= 1 && picked <= 999999, 'a blank seed box picks a seed and names it: ' + await status());
eq(JSON.stringify((await madeRows()).map((r) => r.text)), JSON.stringify(await stemsOf('distribute', 3, picked)), 'and that seed is the one that made them');
eq(await page.inputValue('#genSeed'), '', 'the box stays blank, so the next press is a new set');
for (const bad of ['abc', '0', '1234567', '-5', '4.5']) {
  const n = await total();
  await makeSet('sign', 2, bad);
  eq(await total(), n, `seed "${bad}" adds nothing`);
  ok(/whole number from 1 to 999999/.test(await status()), `and is refused with a reason ("${bad}")`);
}
await page.click('#genClearBtn');

/* ── 3. one of each ────────────────────────────────────────────────────── */
await makeSet('mix', 8, 77);
const cats = await page.$$eval('#bankList .bank-row.generated', (rs) => rs.map((r) => r.querySelectorAll('.cat-pill')[1].textContent));
const isDist = (c) => c === 'Expressions' || c === 'Two-Step Equations';
ok(cats.length === 8 && [0, 4].every((i) => cats[i] === 'Negative Numbers' && isDist(cats[i + 1]) && cats[i + 2] === 'Fractions' && cats[i + 3] === 'Percents'),
  'One of each takes sign, distributive, fraction and percent in turn: ' + cats.join(', '));
ok(/^Made 8 problems from seed 77\./.test(await status()), 'and the status counts them as problems: ' + await status());
await page.click('#genClearBtn');

/* ── 4. the topic filter ───────────────────────────────────────────────── */
await makeSet('sign', 5, 4821);
const withMade = await total();
await page.click('[data-stage="bank"]');
eq(await page.textContent('#bankShown'), '', 'with every filter on, the bank list says nothing about filters');
await page.uncheck('[data-cat="negative-numbers"]');
await settle(page, 60);
const negBuilt = await page.evaluate(() => window.MftmBank.BUILTIN.filter((p) => p.category === 'negative-numbers').length);
eq(await total(), withMade - negBuilt - 5, 'unchecking Negative Numbers takes the made sign problems out of the shuffle too');
eq((await madeRows()).length, 0, 'the bank list follows the filter (it used to list everything)');
ok(/^Showing \d+ of \d+: the topic and grade-band filters/.test(await page.textContent('#bankShown')), 'and says how many it leaves out: ' + await page.textContent('#bankShown'));
eq(await page.textContent('#bankCount'), String(withMade), 'the heading still counts the whole bank');
await page.click('#genClearBtn');
await makeSet('sign', 2, 9);
ok(/They are in a topic or grade band the filters above leave out/.test(await status()), 'making problems in a filtered-out topic says so');
await page.check('[data-cat="negative-numbers"]');
await settle(page, 60);
await page.click('#genClearBtn');

/* ── 5. the worksheet and key take them ────────────────────────────────── */
await makeSet('sign', 5, 4821);
await page.evaluate(() => document.querySelectorAll('#categoryFilterList input').forEach((i) => { if (i.dataset.cat !== 'negative-numbers' && i.checked) i.click(); }));
await page.uncheck('[data-band="elementary"]');
await page.uncheck('[data-band="high"]');
await page.click('[data-stage="sheet"]');
await page.fill('#sheetCount', '20');
await page.click('#buildSheetBtn');
const sheet = await page.textContent('#sheetProblems');
const key = await page.textContent('#sheetKey');
ok(stems.every((s) => sheet.includes(s)), 'every made problem is on the worksheet when the filters leave room for all');
const names = await page.evaluate(() => window.MftmGen.make('sign', 5, 4821).map((p) => p.misconception));
ok(names.every((n) => key.includes('Common mistake: ' + n)), 'and the key names each one’s mistake');
await fresh();

/* ── 6. a share link carries only the teacher's own problems ───────────── */
await page.click('[data-stage="bank"]');
await page.fill('#newProblem', 'My own problem');
await page.fill('#newWork', 'wrong');
await page.fill('#newFix', 'right');
await page.click('#addProblemBtn');
await makeSet('mix', 5, 31);
await page.click('#shareBtn');
await settle(page, 250);
const link = await page.evaluate(() => {
  let captured = null;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { captured = t; return Promise.resolve(); } } });
  document.querySelector('.share-sheet button[data-share="copy"]').click();
  return new Promise((r) => setTimeout(() => { window.Share.close(); r(captured); }, 60));
});
const payload = await page.evaluate((u) => window.StateLink.decodeState(new URL(u).searchParams.get('mistakes')), link);
ok(payload && Array.isArray(payload.problems), 'the share link decodes');
eq(payload && payload.problems.length, 1, 'it carries one problem');
eq(payload && payload.problems[0].problem, 'My own problem', 'the teacher’s own, not a made one');
const stored = await page.evaluate(() => localStorage.getItem('mftm_custom_v1'));
ok(stored && JSON.parse(stored).length === 1, 'and the saved bank holds only the teacher’s problem');

/* ── 7. text stays inside its box ──────────────────────────────────────── */
const CASES = containmentCases();
ok(CASES.length >= 14 && new Set(CASES.map((c) => c.kind)).size === Object.keys(G.KINDS).length, `containment covers every kind (${CASES.length} problems)`);

const measureDisplay = () => page.evaluate(() => {
  const bad = [];
  const cardEl = document.querySelector('.display-card');
  const card = cardEl.getBoundingClientRect();
  const inside = (r, o, slack = 0.5) => r.left >= o.left - slack && r.right <= o.right + slack && r.top >= o.top - slack && r.bottom <= o.bottom + slack;
  const blocks = ['displayNum', 'displayProblem', 'displayWork', 'displayFix', 'displayExplain'].map((id) => document.getElementById(id))
    .concat([...cardEl.querySelectorAll('.display-nav button')])
    .filter((e) => e.getClientRects().length && e.getBoundingClientRect().height > 0);
  for (const b of blocks) {
    const br = b.getBoundingClientRect();
    if (!inside(br, card)) bad.push(`${b.id || b.textContent} box leaves the card`);
    const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (q.width < 0.5) continue;
        if (!inside(q, br)) bad.push(`text "${n.textContent.slice(0, 30)}" leaves ${b.id || 'its button'}`);
        if (!inside(q, card)) bad.push(`text "${n.textContent.slice(0, 30)}" leaves the card`);
      }
    }
  }
  const shown = blocks.filter((b) => b.tagName !== 'BUTTON');
  const btns = blocks.filter((b) => b.tagName === 'BUTTON');
  const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  for (const list of [shown, btns]) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (overlap(list[i].getBoundingClientRect(), list[j].getBoundingClientRect())) bad.push(`${list[i].id || list[i].textContent} overlaps ${list[j].id || list[j].textContent}`);
  }
  const nav = cardEl.querySelector('.display-nav').getBoundingClientRect();
  for (const s of shown) if (overlap(s.getBoundingClientRect(), nav)) bad.push(`${s.id} overlaps the buttons`);
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) bad.push('the page scrolls sideways');
  const fixShown = document.getElementById('displayFix').classList.contains('shown');
  const explainShown = document.getElementById('displayExplain').classList.contains('shown');
  return { bad, fixShown, explainShown, mistake: (document.querySelector('#displayExplain .mistake-line') || {}).textContent || '' };
});
const measureCard = () => page.evaluate(() => {
  const bad = [];
  const card = document.getElementById('genCard').getBoundingClientRect();
  const els = [...document.querySelectorAll('#genCard h2, #genCard .hint, #genCard label, #genCard select, #genCard input, #genCard button, #genCard .gen-status')]
    .filter((e) => e.getBoundingClientRect().height > 0);
  const inside = (r) => r.left >= card.left - 0.5 && r.right <= card.right + 0.5 && r.top >= card.top - 0.5 && r.bottom <= card.bottom + 0.5;
  for (const e of els) {
    if (!inside(e.getBoundingClientRect())) bad.push(`${e.id || e.tagName} leaves the card`);
    const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects()) if (q.width >= 0.5 && !inside(q)) bad.push(`text "${n.textContent.slice(0, 30)}" leaves the card`);
    }
  }
  const ctl = els.filter((e) => /^(LABEL|SELECT|INPUT|BUTTON)$/.test(e.tagName));
  const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) {
    if (ctl[i].contains(ctl[j]) || ctl[j].contains(ctl[i])) continue;
    if (overlap(ctl[i].getBoundingClientRect(), ctl[j].getBoundingClientRect())) bad.push(`${ctl[i].id || ctl[i].textContent} overlaps ${ctl[j].id || ctl[j].textContent}`);
  }
  return bad;
});

for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await fresh();
  let bad = 0, checked = 0;
  for (const c of CASES) {
    await makeSet(c.type, 1, c.seed);
    const want = (await page.evaluate(([t, s]) => window.MftmGen.make(t, 1, s)[0].kind, [c.type, c.seed]));
    if (want !== c.kind) { ok(false, `seed ${c.seed} is not a ${c.kind} problem in the page`); continue; }
    await page.click('#revealBtn');
    await page.click('#revealBtn');
    const m = await measureDisplay();
    checked++;
    if (!m.fixShown || !m.explainShown) { bad++; ok(false, `${w}x${h} ${c.kind} seed ${c.seed}: the reveals did not open`); continue; }
    if (!m.mistake.startsWith('Common mistake: ')) { bad++; ok(false, `${w}x${h} ${c.kind} seed ${c.seed}: no "Common mistake" line`); }
    if (m.bad.length) { bad++; ok(false, `${w}x${h} ${c.kind} seed ${c.seed}: ${m.bad.slice(0, 4).join('; ')}`); }
  }
  ok(bad === 0 && checked === CASES.length, `${w}x${h}: all ${checked} made problems fit the projector card with both reveals open`);
  const cardBad = await measureCard();
  ok(!cardBad.length, `${w}x${h}: the Make new mistakes card's text and controls stay inside it and apart` + (cardBad.length ? ': ' + cardBad.slice(0, 4).join('; ') : ''));
  const sh = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  ok(sh, `${w}x${h}: the page does not scroll sideways`);
  /* AI-302: Prev, Reveal and Next are never cut off by the window's bottom edge, with both reveals open, once the card is in view
     and also while it is scrolled half out of view (they ride along the card's bottom edge) */
  const navFit = await page.evaluate(() => {
    const card = document.querySelector('.display-card'), out = [];
    const check = (where) => {
      for (const id of ['prevBtn', 'revealBtn', 'nextBtn']) {
        const r = document.getElementById(id).getBoundingClientRect();
        if (r.bottom > innerHeight + 0.5 || r.top < -0.5) out.push(`${where}: ${id} is at ${Math.round(r.top)}-${Math.round(r.bottom)} in a ${innerHeight}px window`);
      }
    };
    card.scrollIntoView({ block: 'start' }); check('card at top');
    window.scrollTo(0, card.getBoundingClientRect().top + scrollY - innerHeight * 0.6); check('card 40% on screen');
    return out;
  });
  ok(!navFit.length, `${w}x${h}: the Prev / Reveal / Next buttons stay in the window` + (navFit.length ? ': ' + navFit.join('; ') : ''));
}

/* AI-302: a made set that runs out of different problems says so, and 360 px does not scroll sideways */
{
  await fresh();
  await page.evaluate(() => {
    const real = window.MftmGen.make;
    window.MftmGen.make = (t, c, s) => { const out = real(t, 1, s).slice(0, 1); for (let i = 1; i < c; i++) out.push(Object.assign({}, out[0], { id: 'dup' + i })); out.repeats = c - 1; return out; };
  });
  await makeSet('percent', 4, 77);
  ok(/only 1 different problem of this kind, so 3 repeats were left out/.test(await status()), 'a pool that ran out says so: ' + (await status()));
  await page.setViewportSize({ width: 360, height: 640 });
  await settle(page, 150);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '360 px: the page does not scroll sideways');
  await page.setViewportSize({ width: 1300, height: 950 });
}

// The measurement itself can fail: an unbreakable line wider than the card is caught.
await page.evaluate(() => { document.getElementById('displayWork').textContent = '7'.repeat(400); });
ok((await measureDisplay()).bad.length > 0, 'control: a line wider than the card is reported');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed${process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE=' + process.env.FONTCONFIG_FILE + ')' : ''}`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
