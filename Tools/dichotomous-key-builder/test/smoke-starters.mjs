// smoke-starters.mjs — 057's "Start from a key" shelf (improvement list S21, part 1).
//
//   node Tools/dichotomous-key-builder/test/smoke-starters.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node Tools/dichotomous-key-builder/test/smoke-starters.mjs
//
// What it holds down:
//   The shelf shows the five keys with their counts, built from dkb-starters.js.
//   Loading one shows it with no authoring warnings, a tree of the right size and
//   a walk that ends where the key says; it writes NOTHING until the teacher
//   edits, and the first edit saves it like any other change.
//   Since S21 part 2 (named keys) the first edit files a starter as a NEW key
//   beside the saved ones, so loading one with a key saved asks nothing, the
//   saved key is untouched, and it comes back from the menu or on reload.
//   Every text the shelf and the loaded keys put on screen (shelf cards, trace
//   choices, tree nodes) stays inside its box with no two boxes overlapping, at
//   1280x720, 1920x1080 and 1024x768; at 360 px wide the page does not scroll
//   sideways with any starter loaded. Run it a second time under DejaVu (CI's font).
//   Axe clean on the shelf; no console errors; nothing offsite.
//
// Exits 1 on any failure.

/* global DkbStarters -- the page's starter shelf, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9243;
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
let dialogs = [];
let answer = true;
page.on('dialog', d => { dialogs.push(d.message()); answer ? d.accept() : d.dismiss(); });

console.log('Dichotomous Key Builder — Start from a key' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

const stored = () => page.evaluate(k => localStorage.getItem(k), KEY);
/* The library inside Store's envelope ({ v: 2, data: { current, list } }), or null. */
const library = async () => { const r = JSON.parse(await stored() || 'null'); return r && r.data ? r.data : null; };
const currentOf = lib => lib && lib.list.find(e => e.id === lib.current);
const starters = await page.evaluate(() => DkbStarters.list.map(k => ({ id: k.id, title: k.title, c: DkbStarters.counts(k) })));

/* ── 1. the shelf ── */
const shelf = await page.evaluate(() => Array.from(document.querySelectorAll('#shelf .shelf-item')).map(i => ({
  id: i.dataset.starter, title: i.querySelector('h3').textContent, count: i.querySelector('.count').textContent,
  button: i.querySelector('button').textContent, label: i.querySelector('button').getAttribute('aria-label')
})));
eq(shelf.map(s => s.id), ['leaves', 'stream', 'rocks', 'minerals', 'glassware'], 'the shelf shows the five starters in order');
starters.forEach((k, i) => {
  eq(shelf[i] && shelf[i].title, k.title, `${k.id}: title on the shelf`);
  eq(shelf[i] && shelf[i].count, `${k.c.couplets} couplets, ${k.c.results} results`, `${k.id}: counts on the shelf`);
  eq(shelf[i] && shelf[i].label, `Load the ${k.title} key`, `${k.id}: the button names its key`);
});
ok(await page.evaluate(() => /local species/.test(document.getElementById('shelfCard').textContent)), 'the shelf says to check against local species');
ok(await page.evaluate(() => document.getElementById('shelfNote').hidden), 'no shelf note before a load');
eq(await stored(), null, 'a fresh page has saved nothing');

/* ── 2. loading each starter: sound, the right size, nothing saved ── */
const load = id => page.click(`#shelf .shelf-item[data-starter="${id}"] button`);
for (const k of starters) {
  dialogs = [];
  await load(k.id);
  await settle(page, 80);
  eq(dialogs.length, 0, `${k.id}: no question when nothing is saved here`);
  eq(await page.inputValue('#keyTitle'), k.title, `${k.id}: the title field shows the starter's title`);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('warningsCard')).display === 'none'), `${k.id}: no authoring warnings`);
  eq(await page.evaluate(() => document.querySelectorAll('#stepsWrap .step-block').length), k.c.couplets, `${k.id}: every couplet is a step`);
  const summary = await page.textContent('#treeSummary');
  // the tree summary counts each choice as a couplet (two per step), as it always has
  ok(summary.startsWith(`${2 * k.c.couplets} couplets in ${k.c.couplets} of ${k.c.couplets} steps reach ${k.c.results} results`), `${k.id}: tree summary "${summary}"`);
  eq(await page.evaluate(() => document.querySelectorAll('#treeWrap .tn.result').length), k.c.results, `${k.id}: one tree leaf per result`);
  eq(await page.evaluate(() => document.querySelectorAll('#treeNotes li').length), 0, `${k.id}: no tree notes (no dead end, loop or orphan)`);
  eq(await stored(), null, `${k.id}: loading wrote nothing`);
  const note = await page.evaluate(() => { const n = document.getElementById('shelfNote'); return n.hidden ? '' : n.textContent; });
  ok(note.includes(k.title) && /Nothing is saved until you change something\.$/.test(note), `${k.id}: the note says nothing is saved ("${note}")`);
}

/* ── 3. a walk through a loaded key ends where the key says ── */
await load('leaves');
await settle(page, 60);
for (const words of ['flat and broad', 'one piece', 'edge has lobes', 'opposite']) {
  await page.click(`#traceWrap .trace-choice:has-text("${words}")`);
}
const outcome = await page.evaluate(() => document.querySelector('#traceWrap .trace-outcome')?.textContent.replace(/\s+/g, ' ').trim());
ok(/^Ends at: Maple \(example specimens: Red maple, Sugar maple\)/.test(outcome || ''), `walk broad / one piece / lobes / opposite ends at Maple ("${outcome}")`);
eq(await page.evaluate(() => Array.from(document.querySelectorAll('#traceWrap .crumb')).map(c => c.textContent).join(' ')), '1b 2b 4a 5a', 'the route is 1b 2b 4a 5a');

/* step ids are fresh: two loads share none, and none is a q-id */
const ids1 = await page.evaluate(() => Array.from(document.querySelectorAll('#stepsWrap .choice-row[data-choice="a"]')).map(r => r.dataset.step));
await load('leaves');
await settle(page, 60);
const ids2 = await page.evaluate(() => Array.from(document.querySelectorAll('#stepsWrap .choice-row[data-choice="a"]')).map(r => r.dataset.step));
ok(ids1.every(id => !/^q\d+$/.test(id)) && ids1.every(id => !ids2.includes(id)), 'a loaded key gets fresh step ids each time');
eq(await page.evaluate(() => document.querySelectorAll('#traceWrap .crumb').length), 0, 'loading a key starts the walk over');

/* ── 4. the first edit saves the starter ── */
await page.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Needle-shaped or scale-like leaves');
await settle(page, 60);
const lib1 = await library();
const saved = currentOf(lib1);
eq(lib1 && lib1.list.length, 1, 'the first edit saves the loaded key as the one saved key');
eq(saved && saved.name, 'Tree leaves (eastern United States)', 'named after the starter');
eq(saved && saved.title, 'Tree leaves (eastern United States)', 'with its title');
eq(saved && saved.steps.length, 7, 'with all its steps');
eq(saved && saved.steps[0].a.text, 'Needle-shaped or scale-like leaves', 'and the edit');
ok(await page.evaluate(() => document.getElementById('shelfNote').hidden), 'the note goes once the key is saved');

/* ── 5. with a saved key: nothing asked; the starter is saved beside, never over ── */
await page.reload({ waitUntil: 'networkidle' });
eq(await page.inputValue('#keyTitle'), 'Tree leaves (eastern United States)', 'reload shows the saved key');
answer = false; dialogs = [];
await load('rocks');
await settle(page, 60);
eq(dialogs.length, 0, 'with a saved key, loading a starter asks nothing: it replaces nothing');
eq(await page.inputValue('#keyTitle'), 'Common rocks', 'the starter is on screen');
ok(/beside yours, which are all still in the Saved keys menu\.$/.test(await page.textContent('#shelfNote')), 'the note says where the saved key is');
eq((await library()).list.map(e => e.title), ['Tree leaves (eastern United States)'], 'the saved key is untouched and nothing was added');
await page.reload({ waitUntil: 'networkidle' });
eq(await page.inputValue('#keyTitle'), 'Tree leaves (eastern United States)', 'reload brings the saved key back');
answer = true;
await load('rocks');
await settle(page, 60);
await page.fill('#stepsWrap .choice-row[data-choice="a"] input[data-field="text"]', 'Glassy, or full of gas holes like a sponge');
await settle(page, 60);
const lib2 = await library();
eq(lib2.list.map(e => e.name), ['Tree leaves (eastern United States)', 'Common rocks'], 'the first edit files the starter as a second key beside the first');
eq(currentOf(lib2).steps[0].a.text, 'Glassy, or full of gas holes like a sponge', 'with the edit');
eq(lib2.list[0].steps[0].a.text, 'Needle-shaped or scale-like leaves', 'and the first key keeps its own edit');
await page.selectOption('#keySelect', lib2.list[0].id);
await settle(page, 60);
eq(await page.inputValue('#keyTitle'), 'Tree leaves (eastern United States)', 'the menu brings the first key back');

/* ── 6. text inside its box, no overlaps, at three sizes; 360 px no sideways scroll ── */
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
const layoutCheck = () => page.evaluate(() => {
  const bad = [];
  const R = e => e.getBoundingClientRect();
  const textRect = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
  const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const name = e => (e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 40) + '"';
  function boxes(sel, parts) {
    const list = Array.from(document.querySelectorAll(sel)).filter(e => e.offsetParent !== null);
    list.forEach(box => {
      const br = R(box);
      if (box.scrollWidth > box.clientWidth + 1) bad.push(name(box) + ' scrolls sideways');
      (parts ? Array.from(box.querySelectorAll(parts)) : [box]).forEach(p => {
        if (!p.textContent.trim()) return;
        const tr = textRect(p);
        if (!inside(tr, br)) bad.push(name(p) + ' text leaves its box');
        if (p !== box && !inside(R(p), br)) bad.push(name(p) + ' leaves its box');
      });
    });
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (overlap(R(list[i]), R(list[j]))) bad.push(name(list[i]) + ' overlaps ' + name(list[j]));
    }
    return list.length;
  }
  const n = {
    shelf: boxes('#shelf .shelf-item', 'h3, .count, .about, button'),
    trace: boxes('#traceWrap .trace-choice'),
    tree: boxes('#treeWrap .tn', '.cn, .rs, .route, .also'),
    note: boxes('#shelfNote')
  };
  return { bad, n };
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const k of starters) {
    await load(k.id);
    await settle(page, 60);
    const r = await layoutCheck();
    ok(r.n.shelf === 5 && r.n.trace === 2 && r.n.tree === 2 * k.c.couplets + 1 && r.n.note === 1, `${w}x${h} ${k.id}: measured every box (${JSON.stringify(r.n)})`);
    ok(r.bad.length === 0, `${w}x${h} ${k.id}: every text inside its box, no overlaps${r.bad.length ? ': ' + r.bad.slice(0, 4).join('; ') : ''}`);
    // walk to the deepest result too, so the outcome line is measured
    const deep = await page.evaluate(() => {
      let best = [];
      (function go(id, route) {
        const s = DkbStarters.list.find(x => x.title === document.getElementById('keyTitle').value).steps.find(x => x.id === id);
        ['a', 'b'].forEach(L => { const r = route.concat(L); if (s[L].leadsTo) go(s[L].leadsTo, r); else if (r.length > best.length) best = r; });
      })('q1', []);
      return best;
    });
    for (const L of deep) await page.click(`#traceWrap .trace-choice[data-pick="${L}"]`);
    const outBox = await page.evaluate(() => {
      const o = document.querySelector('#traceWrap .trace-outcome');
      if (!o) return 'missing';
      const r = document.createRange(); r.selectNodeContents(o);
      const a = r.getBoundingClientRect(), b = o.getBoundingClientRect();
      return a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 ? 'in' : 'out';
    });
    eq(outBox, 'in', `${w}x${h} ${k.id}: the deepest result's line stays inside its box`);
  }
}
await page.setViewportSize({ width: 360, height: 740 });
for (const k of starters) {
  await load(k.id);
  await settle(page, 60);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px wide, ${k.id}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  const r = await layoutCheck();
  const shelfBad = r.bad.filter(b => /shelf|trace-choice|shelf-note/.test(b));
  ok(shelfBad.length === 0, `360 px wide, ${k.id}: shelf, note and walk text inside their boxes${shelfBad.length ? ': ' + shelfBad.slice(0, 3).join('; ') : ''}`);
}

/* ── 7. axe on the shelf, both themes; errors; offsite ── */
await page.setViewportSize({ width: 1280, height: 720 });
for (const theme of ['light', 'dark']) {
  await page.evaluate(t => { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t })); }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  const v = await a11yScan(page, { include: '#shelfCard' });
  ok(v.length === 0, `axe: the shelf is clean in ${theme}${v.length ? ': ' + v.map(x => x.id).join(', ') : ''}`);
}
eq(page.__errs, [], 'no page or console errors');
eq(page.__blocked, [], 'nothing offsite');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
