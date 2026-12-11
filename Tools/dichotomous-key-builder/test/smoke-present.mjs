// smoke-present.mjs — 057's projected "walk the key" (improvement list S21,
// part 3) and the AI-282 verifier's three carry-overs.
//
//   node Tools/dichotomous-key-builder/test/smoke-present.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node Tools/dichotomous-key-builder/test/smoke-present.mjs
//
// What it holds down:
//   "Present the walk" puts couplet 1 on the whole screen; A and B walk the
//   leaves key to Maple by keyboard with the trail 1b 2b 4a 5a; Left / Page Up
//   go back, R starts over; a clicker's Page Down moves the highlight between
//   A and B and "." or Enter chooses it; on a result Page Down starts over;
//   N names another specimen, and the result says whether the chip's specimen
//   is listed there; F does not swap the walk for the tree; Exit and (in the
//   refused-fullscreen fallback) Escape leave; nothing is written to storage.
//   Every path of every starter key, walked on stage by keyboard: each result
//   reached with the right trail, and on every screen all text is at least
//   24 px at 1280x720, the couplet text at least 28 px, nothing overlaps or
//   leaves its box, and the stage fits the screen.
//   A user key 25 couplets deep with long couplets walks to its last result;
//   its text stays at least 28 px and inside its boxes (the stage scrolls).
//   The same boxes at 1920x1080 and 1024x768; at 360 px neither the page nor
//   the stage scrolls sideways. axe finds nothing serious on the stage.
//   Carry-overs: a saved choice with no text does not throw; a refused write
//   does not say "Started"; with three tabs, deleting a key two others show
//   brings it back once and the deleting tab is told.
//   No page or console errors.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9396;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/057-dichotomous-key-builder.html';
const KEY = 'dkb_key_v1';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.__replies = [];
page.on('dialog', d => {
  const r = page.__replies.length ? page.__replies.shift() : false;
  if (r === false) d.dismiss(); else d.accept(typeof r === 'string' ? r : undefined);
});

const active = () => page.evaluate(() => document.getElementById('walkStage').classList.contains('is-fullscreen'));
const couplet = () => page.evaluate(() => { const e = document.querySelector('#walkStage .ws-couplet'); return e ? e.textContent : null; });
const choiceTexts = () => page.evaluate(() => Array.from(document.querySelectorAll('#walkStage .ws-choice .ws-text')).map(e => e.textContent));
const crumbs = () => page.evaluate(() => Array.from(document.querySelectorAll('#walkStage .ws-crumb')).map(e => e.textContent));
const resultName = () => page.evaluate(() => { const e = document.querySelector('#walkStage .ws-result-name'); return e ? e.textContent : null; });
const chipName = () => page.evaluate(() => { const c = document.getElementById('wsChip'); return c.hidden ? null : (c.querySelector('strong') || {}).textContent; });
const focusedLetter = () => page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-walk'));
const loadStarter = async id => { await page.click(`[data-starter="${id}"] button`); await settle(page, 60); };
const present = async () => { await page.click('#presentWalkBtn'); await page.waitForFunction(() => document.getElementById('walkStage').classList.contains('is-fullscreen')); await settle(page, 80); };
const exitWalk = async () => { await page.click('#wsExitBtn'); await page.waitForFunction(() => !document.getElementById('walkStage').classList.contains('is-fullscreen')); await settle(page, 80); };
const press = async k => { await page.keyboard.press(k); await settle(page, 25); };

/* Every text box on the stage: size, inside its parent box and the stage,
   the stage's top-level rows not overlapping, and whether it fits. */
const measure = () => page.evaluate(() => {
  const st = document.getElementById('walkStage');
  const sr = st.getBoundingClientRect();
  const out = { minPx: 999, minCouplet: 999, outside: [], overlaps: [], fits: st.scrollHeight <= st.clientHeight + 1,
                sideways: st.scrollWidth > st.clientWidth + 1 };
  const walker = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (el.closest('[hidden]') || getComputedStyle(el).display === 'none') continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    out.minPx = Math.min(out.minPx, px);
    if (el.closest('.ws-choice')) out.minCouplet = Math.min(out.minCouplet, px);
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    const box = (el.closest('button, p, h2, span.ws-letter') || el).getBoundingClientRect();
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.outside.push(n.textContent.slice(0, 30) + ' (in its box)');
    if (r.left < sr.left - 1 || r.right > sr.right + 1) out.outside.push(n.textContent.slice(0, 30) + ' (in the stage)');
  }
  const rows = Array.from(st.children).filter(c => !c.hidden && getComputedStyle(c).display !== 'none').map(c => [c.className, c.getBoundingClientRect()]);
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i][1], b = rows[j][1];
    if (a.bottom > b.top + 1 && b.bottom > a.top + 1 && a.right > b.left + 1 && b.right > a.left + 1) out.overlaps.push(rows[i][0] + ' / ' + rows[j][0]);
  }
  const choices = Array.from(st.querySelectorAll('.ws-choice')).map(b => b.getBoundingClientRect());
  if (choices.length === 2 && choices[0].bottom > choices[1].top + 1) out.overlaps.push('A / B');
  return out;
});
const checkScreen = (m, label, { mustFit = true } = {}) => {
  ok(m.minPx >= 24, `${label}: all text at least 24 px (min ${m.minPx})`);
  if (m.minCouplet < 999) ok(m.minCouplet >= 28, `${label}: couplet text at least 28 px (${m.minCouplet})`);
  eq(m.outside, [], `${label}: every text inside its box`);
  eq(m.overlaps, [], `${label}: no rows overlap`);
  ok(!m.sideways, `${label}: no sideways scroll on the stage`);
  if (mustFit) ok(m.fits, `${label}: the stage fits the screen`);
};

console.log('Dichotomous Key Builder — projected walk' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

/* ── 1. off stage ── */
ok(await page.isVisible('#presentWalkBtn'), 'the walk card has a Present the walk button');
eq(await page.evaluate(() => getComputedStyle(document.getElementById('walkStage')).display), 'none', 'the walk stage is not drawn off stage');

/* ── 2. the leaves key, by keyboard ── */
await loadStarter('leaves');
const storedBefore = await page.evaluate(() => JSON.stringify(localStorage));
await present();
ok(await active(), 'Present puts the walk on stage');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('.wrap')).display === 'none'), 'the authoring cards are hidden');
eq(await couplet(), 'Couplet 1', 'it opens on couplet 1');
eq(await choiceTexts(), ['Leaves are needles or tiny scales', 'Leaves are flat and broad'], 'with couplet 1\'s two choices');
eq(await crumbs(), [], 'and no route yet');
checkScreen(await measure(), '1280x720 couplet 1');
for (const k of ['b', 'b', 'a', 'a']) await press(k);
eq(await resultName(), 'Maple', 'B, B, A, A ends at Maple');
eq(await crumbs(), ['1b', '2b', '4a', '5a'], 'with the trail 1b 2b 4a 5a');
checkScreen(await measure(), '1280x720 Maple result');
await press('ArrowLeft');
eq(await couplet(), 'Couplet 5', 'Left arrow goes back to couplet 5');
await press('PageUp');
eq(await couplet(), 'Couplet 4', 'Page Up goes back to couplet 4');
await press('r');
eq([await couplet(), await crumbs()], ['Couplet 1', []], 'R starts over');

/* the clicker */
await press('PageDown');
eq(await focusedLetter(), 'a', 'Page Down highlights A');
await press('PageDown');
eq(await focusedLetter(), 'b', 'Page Down again highlights B');
await press('ArrowUp');
eq(await focusedLetter(), 'a', 'Up arrow moves the highlight back to A');
await press('ArrowDown');
await press('.');
eq(await crumbs(), ['1b'], '"." chooses the highlighted B');
await press('PageDown'); await press('Enter');
eq(await crumbs(), ['1b', '2a'], 'Enter chooses the highlighted A');
await press('PageDown');
eq(await focusedLetter(), 'a', 'the highlight starts at A again on the next couplet');
await press('PageDown'); await press(' ');
eq(await resultName(), 'Buckeye or horse chestnut', 'Space chooses the highlighted B: a result');
await press('PageDown');
eq([await couplet(), await crumbs()], ['Couplet 1', []], 'Page Down on a result starts over');

/* F stays with the walk */
await press('f');
ok(await active(), 'F does not leave the walk');
ok(!(await page.evaluate(() => document.getElementById('treeCard').classList.contains('is-fullscreen'))), 'F does not put the tree on stage');

/* the specimen chip */
const c1 = await chipName();
ok(!!c1, `a specimen to try is named (${c1})`);
await press('n');
const c2 = await chipName();
ok(c2 && c2 !== c1, `N names another one (${c2})`);
const route = await page.evaluate(name => {
  const steps = window.DkbStarters.instantiate(window.DkbStarters.byId('leaves'), (() => { let i = 0; return () => 't' + (++i); })()).steps;
  const sp = window.DkbWalk.specimens(steps).find(x => x.name === name);
  const idx = {}; steps.forEach((s, i) => { idx[s.id] = i; });
  const found = [];
  (function go(i, t) { for (const L of ['a', 'b']) { const c = steps[i][L]; const tt = t.concat(L); if (c.leadsTo) go(idx[c.leadsTo], tt); else if (c.result === sp.result) found.push(tt); } })(0, []);
  return found[0];
}, c2);
for (const L of route) await press(L);
ok(await page.evaluate(() => !!document.querySelector('#walkStage .ws-match.yes')), `walking ${c2} to its result says it is listed there`);
await press('r');
const wrong = route[0] === 'a' ? ['b', 'b', 'a', 'a'] : ['a'];
for (const L of wrong) await press(L);
const listedElsewhere = await page.evaluate(() => { const m = document.querySelector('#walkStage .ws-match'); return m ? m.className : ''; });
ok(/\bno\b/.test(listedElsewhere), 'another result says the specimen is not listed there');
await press('r');

/* leave; nothing stored */
await exitWalk();
ok(!(await active()), 'Exit leaves the walk');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('.wrap')).display !== 'none'), 'the authoring cards are back');
eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'presentWalkBtn', 'focus returns to the Present button');
eq(await page.evaluate(() => JSON.stringify(localStorage)), storedBefore, 'presenting wrote nothing to storage');

/* ── 3. every path of every starter ── */
const ids = await page.evaluate(() => window.DkbStarters.list.map(k => k.id));
for (const id of ids) {
  await loadStarter(id);
  const all = await page.evaluate(sid => {
    const W = window.DkbWalk, S = window.DkbStarters;
    const steps = S.byId(sid).steps;
    const out = [];
    (function go(trace) {
      const st = W.state(steps, trace);
      if (st.kind !== 'ask') { out.push({ letters: trace.map(t => t.letter), trail: trace.map(t => W.stepNumber(steps, t.stepId) + t.letter), kind: st.kind, result: st.kind === 'result' ? st.choice.result : null }); return; }
      for (const L of ['a', 'b']) go(trace.concat([{ stepId: st.step.id, letter: L }]));
    })([]);
    return out;
  }, id);
  await present();
  let bad = 0, screens = 0, minPx = 999, minCouplet = 999;
  const probs = new Set();
  for (const p of all) {
    for (let i = 0; i < p.letters.length; i++) {
      const m = await measure(); screens++;
      minPx = Math.min(minPx, m.minPx); minCouplet = Math.min(minCouplet, m.minCouplet);
      m.outside.concat(m.overlaps).forEach(x => probs.add(x));
      if (!m.fits) probs.add('does not fit at ' + p.trail.slice(0, i).join(' '));
      if (m.sideways) probs.add('sideways at ' + p.trail.slice(0, i).join(' '));
      await press(p.letters[i]);
    }
    const m = await measure(); screens++;
    minPx = Math.min(minPx, m.minPx);
    m.outside.concat(m.overlaps).forEach(x => probs.add(x));
    if (!m.fits) probs.add('result does not fit: ' + p.result);
    const got = [await resultName(), await crumbs()];
    if (p.kind !== 'result' || JSON.stringify(got) !== JSON.stringify([p.result, p.trail])) { bad++; console.log('   ', id, JSON.stringify(got), 'want', JSON.stringify([p.result, p.trail])); }
    await press('r');
  }
  eq(bad, 0, `${id}: all ${all.length} paths reach their result with the right trail on stage`);
  ok(minPx >= 24, `${id}: all text at least 24 px on all ${screens} screens (min ${minPx})`);
  ok(minCouplet >= 28, `${id}: couplet text at least 28 px (min ${minCouplet})`);
  eq([...probs], [], `${id}: every screen fits, nothing outside its box or overlapping`);
  await exitWalk();
}

/* ── 4. the other screen sizes, the longest couplets ── */
await loadStarter('stream');
for (const [w, h] of [[1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await present();
  checkScreen(await measure(), `${w}x${h} couplet 1`);
  const longest = await page.evaluate(() => {
    const W = window.DkbWalk, steps = window.DkbStarters.byId('stream').steps;
    let best = null;
    (function go(trace) {
      const st = W.state(steps, trace);
      if (st.kind !== 'ask') return;
      const len = W.text(st.step.a, 'text').length + W.text(st.step.b, 'text').length;
      if (!best || len > best.len) best = { len, letters: trace.map(t => t.letter) };
      for (const L of ['a', 'b']) go(trace.concat([{ stepId: st.step.id, letter: L }]));
    })([]);
    return best.letters;
  });
  for (const L of longest) await press(L);
  checkScreen(await measure(), `${w}x${h} the stream key's longest couplet`);
  await exitWalk();
}
await page.setViewportSize({ width: 360, height: 740 });
await settle(page, 60);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: the page does not scroll sideways');
await present();
ok(await page.evaluate(() => { const s = document.getElementById('walkStage'); return s.scrollWidth <= s.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }),
  '360 px: the stage does not scroll sideways');
await exitWalk();
await page.setViewportSize({ width: 1280, height: 720 });

/* ── 5. axe on the stage ── */
await present();
const axe = await a11yScan(page, { include: '#walkStage' });
eq(axe.map(v => v.id), [], 'axe: nothing serious or critical on the stage (couplet screen)');
await press('a');
const axe2 = await a11yScan(page, { include: '#walkStage' });
eq(axe2.map(v => v.id), [], 'axe: nothing serious or critical on the stage (result screen)');
await exitWalk();

/* ── 6. a deep user key with long couplets ── */
const deepDoc = (() => {
  const steps = [];
  const long = 'with a long description of what to look for, written out in full the way some teachers write a couplet';
  for (let i = 0; i < 25; i++) {
    steps.push({ id: 'd' + i,
      a: i < 24 ? { text: 'Feature ' + (i + 1) + ' is present, ' + long, leadsTo: 'd' + (i + 1), result: '', examples: '' }
                : { text: 'The last feature is present', leadsTo: '', result: 'The deepest result in the key', examples: 'Specimen Z' },
      b: { text: 'Feature ' + (i + 1) + ' is absent, ' + long, leadsTo: '', result: 'Stopped at ' + (i + 1), examples: 'Specimen ' + (i + 1) } });
  }
  return { v: 2, data: { current: 'kdeep', list: [{ id: 'kdeep', name: 'Deep key', title: 'A key twenty-five couplets deep', steps }] } };
})();
await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, JSON.stringify(deepDoc)]);
await page.reload({ waitUntil: 'networkidle' });
await present();
let deepMin = 999, deepProbs = new Set();
for (let i = 0; i < 25; i++) {
  const m = await measure();
  deepMin = Math.min(deepMin, m.minCouplet < 999 ? m.minCouplet : m.minPx);
  m.outside.concat(m.overlaps).forEach(x => deepProbs.add(x));
  if (m.sideways) deepProbs.add('sideways at ' + (i + 1));
  await press('a');
}
eq(await resultName(), 'The deepest result in the key', 'deep key: 25 A presses reach the last result');
eq((await crumbs()).length, 25, 'deep key: the trail has 25 couplets');
eq((await crumbs())[24], '25a', 'deep key: ending at 25a');
const dm = await measure();
dm.outside.concat(dm.overlaps).forEach(x => deepProbs.add(x));
ok(deepMin >= 28, `deep key: couplet text never under 28 px (${deepMin})`);
ok(dm.minPx >= 24, `deep key: result screen text at least 24 px (${dm.minPx})`);
eq([...deepProbs], [], 'deep key: nothing outside its box, overlapping or sideways');
await exitWalk();
eq(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).data.list[0].steps.length, KEY), 25, 'deep key: still saved whole');

/* ── 7. refused fullscreen: the fallback, and Escape ── */
await page.evaluate(() => {
  Element.prototype.requestFullscreen = function () { return Promise.reject(new Error('refused for the test')); };
  if (Element.prototype.webkitRequestFullscreen) Element.prototype.webkitRequestFullscreen = Element.prototype.requestFullscreen;
});
await present();
ok(await page.evaluate(() => document.getElementById('walkStage').classList.contains('stage-fallback')), 'refused fullscreen: the walk falls back to an overlay');
const fb = await page.evaluate(() => { const r = document.getElementById('walkStage').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
eq(fb, [1280, 720], 'the overlay fills the viewport');
await press('Escape');
ok(!(await active()), 'Escape leaves the fallback');

/* ── 8. carry-overs from the AI-282 verifier ── */
// a saved choice with no text (a key saved in the old shape by an older page)
await page.evaluate(k => {
  localStorage.clear();
  localStorage.setItem(k, JSON.stringify({ title: 'Old and bare', steps: [
    { id: 'o1', a: { leadsTo: 'o2' }, b: { result: 'Bare result' } },
    { id: 'o2', a: { text: 'Has text', leadsTo: '', result: 'R2', examples: 'E2' }, b: {} }
  ] }));
}, KEY);
const errsBefore = page.__errs.length;
await page.reload({ waitUntil: 'networkidle' });
eq(page.__errs.slice(errsBefore), [], 'a saved choice with no text loads without an error');
ok((await page.textContent('#treeWrap')).includes('Bare result'), 'and the tree draws it');
await present();
await press('a'); await press('a');
eq(await resultName(), 'R2', 'and the walk reaches its result');
await exitWalk();
await page.fill('#keyTitle', 'Old and bare, edited');
await settle(page, 80);
eq(page.__errs.slice(errsBefore), [], 'and editing it throws nothing');

// a refused write does not say "Started"
await page.evaluate(() => {
  const real = Storage.prototype.setItem;
  window.__realSetItem = real;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'dkb_key_v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
    return real.call(this, k, v);
  };
});
page.__replies = ['Will not fit'];
await page.click('#newKeyBtn');
await settle(page, 100);
const failMsg = await page.textContent('#keyMsg');
ok(!/^Started/.test(failMsg) && /^Not saved on this device/.test(failMsg), `a refused New says it was not saved (${failMsg})`);
await page.evaluate(() => { Storage.prototype.setItem = window.__realSetItem; });

// three tabs: delete a key two others show
const ctx = page.context();
const T = [page, await ctx.newPage(), await ctx.newPage()];
for (const p of T.slice(1)) {
  p.__errs = [];
  p.on('pageerror', e => p.__errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) p.__errs.push(m.text()); });
  p.__replies = [];
  p.on('dialog', d => { const r = p.__replies.length ? p.__replies.shift() : false; if (r === false) d.dismiss(); else d.accept(typeof r === 'string' ? r : undefined); });
}
await T[1].goto('about:blank'); await T[2].goto('about:blank');
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.fill('#keyTitle', 'Shared key');
await settle(page, 80);
page.__replies = ['Second key'];
await page.click('#newKeyBtn'); await settle(page, 80);
const v = await page.evaluate(() => Array.from(document.querySelectorAll('#keySelect option')).find(o => o.textContent === 'Shared key').value);
await page.selectOption('#keySelect', v); await settle(page, 80);
for (const p of T.slice(1)) await p.goto(URL_PAGE, { waitUntil: 'networkidle' });
const shownName = p => p.evaluate(() => { const s = document.getElementById('keySelect'); return s.options[s.selectedIndex].textContent; });
eq([await shownName(T[1]), await shownName(T[2])], ['Shared key', 'Shared key'], 'setup: two other tabs show "Shared key"');
page.__replies = [true];
await page.click('#deleteKeyBtn');
await settle(page, 300);
const names = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).data.list.map(e => e.name), KEY);
eq(names.filter(n => /^Shared key/.test(n)).length, 1, `three tabs: the deleted key comes back once, not twice (${names.join(', ')})`);
eq(names.length, 2, 'three tabs: two keys saved in all');
ok(/another tab, so that tab kept a copy/.test(await page.textContent('#keyMsg')), 'three tabs: the deleting tab is told a copy was kept');
const t1 = await shownName(T[1]), t2 = await shownName(T[2]);
eq(t1, t2, 'three tabs: both other tabs show the same kept copy');
ok(/^Shared key/.test(t1), `three tabs: under its name (${t1})`);
for (const p of T.slice(1)) ok(/deleted “Shared key”/.test(await p.textContent('#keyMsg')), 'three tabs: each other tab says what happened');

eq(T.flatMap(p => p.__errs), [], 'no page or console errors');
eq(page.__blocked, [], 'nothing offsite');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
