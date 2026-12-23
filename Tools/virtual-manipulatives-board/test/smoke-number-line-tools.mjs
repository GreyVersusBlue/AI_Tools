// smoke-number-line-tools.mjs — 080's number line tools: jumps, inequality rays, distance (wishlist WM11).
//
//   node Tools/virtual-manipulatives-board/test/smoke-number-line-tools.mjs   (or: npm run test:manipulatives-line; port 10870)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ... (CI renders with DejaVu only; run both)
//
// What this pins:
//   - Markers is the tool until another is chosen; with it on the page, its saved record (no tool, jumps, ray or
//     distance keys), its snapshot's markers and its hint are what they were; the tools' controls are put away
//   - Jumps: start -3, +5 reads "−3 + 5 = 2"; 4, -6 reads "4 − 6 = −2"; several jumps read as ONE sum with its
//     result; skip counting by 3 from 0 four times reads "0 + 3 + 3 + 3 + 3 = 12" and "0, 3, 6, 9, 12";
//     checked against an independent sum over EVERY start on -10..10 with EVERY jump of -20..20 (and every
//     pair of jumps from -6..6): a real minus sign, never "+ −", never an ASCII hyphen
//   - a jump that would leave the line says so and is not drawn (not stored when added; not drawn when a
//     later range change puts it off); a jump of 0 and a fraction are refused; 40 jumps is the most
//   - Repeat last jump is the skip-count button; Undo and Clear; 20 jumps stay readable (labels are thinned,
//     the readout has them all)
//   - the overlay follows min/max, the window and fullscreen: each arc ends on its tick
//   - labels never sit on an arc, the line, a dot, a tick number or each other, at ANY of the settings looped
//     here (every ± step on four ranges, skip counts, back-and-forth runs, seeded random runs), on the page and
//     in fullscreen at 1280x720 and 1024x768; stage labels are >= 24 px in fullscreen
//   - the snapshot of the line now shows the line and ticks (it was blank), the markers, and the arcs
//   - saved work: the tool, start and jumps survive a reload, Save/Load and Export/Import; a board saved before
//     this opens as it did; a damaged record (wrong types, fractions, 100 jumps, an unknown tool) never stops the
//     page, keeps what is readable, and the damaged working record is not written over by opening it
//   - keyboard: every control works with keys and focus stays where it was; the readout is one live region
//   - text stays inside its container at 1280x720, 1920x1080 and 1024x768; no sideways scroll at 360 px
//   - dark theme: arcs and labels measured against what is behind them (graphics 3:1, text 4.5:1); axe clean
//   - no page errors; nothing leaves the site
//
// Every board here is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText, a11yScan } from '../../board-check/harness.mjs';
import { geometry as geometryOf, clashes, randomProblem, seeded, sweep as sweepProblems } from './_line-geometry.mjs';

const PORT = 10870;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/080-virtual-manipulatives-board.html';
const M = '−';
// The default run samples the big sweeps by a fixed seed (about 3 minutes); NL_FULL_SWEEP=1 runs every case (about 20).
const FULLSWEEP = !!process.env.NL_FULL_SWEEP;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.on('dialog', d => d.accept(d.defaultValue()));

const fresh = async (seed) => {
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.evaluate(s => { localStorage.clear(); Object.entries(s || {}).forEach(([k, v]) => localStorage.setItem(k, v)); }, seed || null);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await page.click('.tab-btn[data-pane="numberline"]');
  await settle(page, 200);
};
const working = () => page.evaluate(() => JSON.parse(localStorage.getItem('vmb_working_v1') || 'null'));
const tool = async (name) => { await page.click(`[data-nl-tool="${name}"]`); await settle(page, 60); };
const readout = () => page.evaluate(() => ({ main: document.getElementById('nlReadoutMain').textContent, extra: document.getElementById('nlReadoutExtra').textContent, note: document.getElementById('nlReadoutNote').textContent }));
/** The range boxes are put away on stage: leave, set, and go back in if that is where it was (so a test says what it measured there). */
const setRange = async (min, max) => {
  const was = await page.$eval('#pane-numberline', e => e.classList.contains('is-fullscreen'));
  if (was) { await page.click('#lineFullscreenBtn'); await settle(page, 300); }
  await page.fill('#nlMin', String(min)); await page.fill('#nlMax', String(max)); await page.press('#nlMax', 'Enter'); await page.evaluate(() => document.getElementById('nlMax').dispatchEvent(new Event('change', { bubbles: true }))); await settle(page, 60);
  if (was) { await page.click('#lineFullscreenBtn'); await settle(page, 350); }
};
const setStart = async (n) => { await page.fill('#nlStart', String(n)); await page.press('#nlStart', 'Enter'); await settle(page, 30); };
const addJump = async (n) => { await page.fill('#nlStep', String(n)); await page.click('#nlAddJump'); await settle(page, 30); };
const arcCount = () => page.$$eval('#nlOverlay path', ps => ps.filter(p => / [AC]/.test(p.getAttribute('d'))).length);
/** Fullscreen cannot be resized: leave it, set the size, go in again. */
const fullscreen = async (on) => {
  const is = await page.$eval('#pane-numberline', e => e.classList.contains('is-fullscreen'));
  if (is !== on) { await page.click('#lineFullscreenBtn'); await settle(page, 350); }
};
const fmt = (n) => (n < 0 ? M + (-n) : String(n));

const geometry = () => geometryOf(page);

console.log('Virtual Manipulatives Board — number line tools');

/* ═══ 1. nothing changes until a tool is chosen ═══════════════════════════════════════════════════════════ */
await fresh();
console.log('1. Markers is the tool; the rest is off');
eq(await page.$$eval('[data-nl-tool]', bs => bs.map(b => [b.getAttribute('data-nl-tool'), b.getAttribute('aria-pressed')])), [['markers', 'true'], ['jumps', 'false'], ['inequality', 'false'], ['distance', 'false']], 'Markers is pressed, the three tools are not');
ok(await page.$eval('#nlOptsJumps', e => e.hidden) && await page.$eval('#nlReadout', e => e.hidden), 'the tools\' controls and readout are put away');
eq(await page.$eval('.nl-hint', e => e.textContent), 'Click anywhere on the line to drop a marker, drag a marker to move it, click a marker to remove it.', 'the hint is the old one');
eq(await page.$$eval('#nlOverlay *', e => e.length), 0, 'the overlay is empty');
const box0 = await page.$eval('#nlLine', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width }; });
await page.mouse.click(box0.x + box0.w * 0.7, box0.y); await page.mouse.click(box0.x + box0.w * 0.2, box0.y);
await settle(page, 100);
eq(await page.$$eval('#nlMarkers .nl-marker', e => e.length), 2, 'a click on the line still drops a marker');
eq((await working()).state.line, { min: -10, max: 10, markers: [4, -6] }, 'the saved record has no tool, jumps, ray or distance keys');
ok(await page.$eval('#nlMarkers', e => getComputedStyle(e).visibility === 'visible'), 'and the markers are shown');

/* ═══ 2. jumps: the sentences ═══════════════════════════════════════════════════════════════════════════ */
console.log('2. Jumps: start, jumps, the sentence');
await tool('jumps');
ok(await page.$eval('#nlOptsJumps', e => !e.hidden) && await page.$eval('#nlReadout', e => !e.hidden), 'Jumps shows its controls and the readout');
ok(await page.$eval('#nlMarkers', e => getComputedStyle(e).visibility === 'hidden'), 'the markers are put away while a tool is on');
ok((await readout()).main.startsWith('Click the line'), 'with no start it says how to begin: ' + (await readout()).main);
await setStart(-3); await addJump(5);
eq((await readout()).main, `${M}3 + 5 = 2`, 'start −3, jump +5 reads "−3 + 5 = 2"');
await page.click('#nlClearJumps'); await setStart(4); await addJump(-6);
eq((await readout()).main, `4 ${M} 6 = ${M}2`, 'start 4, jump −6 reads "4 − 6 = −2" (never "4 + −6")');
await addJump(3); await addJump(-1);
eq((await readout()).main, `4 ${M} 6 + 3 ${M} 1 = 0`, 'several jumps read as one sum with its result');
eq(await arcCount(), 3, 'each jump is one arc');
const names3 = await page.$$eval('#nlOverlay text', ts => ts.map(t => t.textContent));
ok(names3.length >= 1 && names3.every(t => [`${M}1`, `${M}6`, '+3'].includes(t)), 'labelled with +3, −1, −6 where they fit, a real minus: ' + names3.join(' '));
await setRange(-10, 15);
await page.click('#nlClearJumps'); await setStart(0); await addJump(3);
for (let i = 0; i < 3; i++) await page.click('#nlRepeatJump');
await settle(page, 60);
eq(await readout(), { main: '0 + 3 + 3 + 3 + 3 = 12', extra: 'Skip counting by 3: 0, 3, 6, 9, 12.', note: '' }, 'skip count by 3 from 0, four times');
await page.click('#nlClearJumps'); await setStart(12); await addJump(-4); await page.click('#nlRepeatJump');
eq((await readout()).extra, 'Counting back by 4: 12, 8, 4.', 'a skip count backwards says "Counting back"');
await page.click('#nlUndoJump');
eq((await readout()).main, `12 ${M} 4 = 8`, 'Undo takes the last jump back');
await page.click('#nlClearJumps');
eq((await readout()).main, 'Start at 12. Add a jump.', 'Clear jumps keeps the start');
await setRange(-10, 10);
ok(/off this line/.test((await readout()).main), 'and 12 is off the line again once it is cut back to 10: ' + (await readout()).main);
await page.click('#nlClearJumps'); await setStart(0);
eq(await arcCount(), 0, 'and the arcs go');

/* every start and every jump, against an independent sum */
const sweep = await page.evaluate(({ M }) => {
  const f = (n) => (n < 0 ? M + (-n) : String(n));
  const sum = (s, steps) => f(s) + steps.map(n => (n < 0 ? ` ${M} ${-n}` : ` + ${n}`)).join('') + ' = ' + f(s + steps.reduce((a, b) => a + b, 0));
  const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const add = (n) => { set('nlStep', n); document.getElementById('nlAddJump').click(); };
  const bad = [], seen = { ok: 0, off: 0 };
  const read = () => ({ main: document.getElementById('nlReadoutMain').textContent, note: document.getElementById('nlReadoutNote').textContent });
  const arcs = () => [...document.querySelectorAll('#nlOverlay path')].filter(p => / [AC]/.test(p.getAttribute('d'))).length;
  for (let s = -10; s <= 10; s++) {
    for (let a = -20; a <= 20; a++) {
      if (!a) continue;
      document.getElementById('nlClearJumps').click(); set('nlStart', s); add(a);
      const lands = s + a >= -10 && s + a <= 10, r = read();
      if (lands) { seen.ok++; if (r.main !== sum(s, [a])) bad.push(`${s},${a}: ${r.main}`); if (arcs() !== 1) bad.push(`${s},${a}: ${arcs()} arcs`); }
      else { seen.off++; if (!/would leave the line/.test(r.note) || arcs() !== 0 || r.main !== `Start at ${f(s)}. Add a jump.`) bad.push(`${s},${a}: off the line, but "${r.note}" / ${arcs()} arcs / ${r.main}`); }
      if (/\+ [−-]|[−-] [−-]|-/.test(r.main)) bad.push(`${s},${a}: bad minus in "${r.main}"`);
    }
  }
  for (let s = -10; s <= 10; s++) for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) {
    if (!a || !b) continue;
    document.getElementById('nlClearJumps').click(); set('nlStart', s); add(a); add(b);
    const ends = [s + a, s + a + b], inside = ends.every(v => v >= -10 && v <= 10), r = read();
    if (inside) { seen.ok++; if (r.main !== sum(s, [a, b])) bad.push(`${s},${a},${b}: ${r.main}`); if (/\+ [−-]|[−-] [−-]|-/.test(r.main)) bad.push(`${s},${a},${b}: bad minus "${r.main}"`); }
  }
  return { bad: bad.slice(0, 8), n: bad.length, seen };
}, { M });
eq(sweep.bad, [], `every start -10..10 with every jump -20..20 and every pair from -6..6 reads as the independent sum (${sweep.seen.ok} read, ${sweep.seen.off} refused)`);

/* ═══ 3. leaving the line, zero, fractions, the cap ═══════════════════════════════════════════════════════ */
console.log('3. Off the line, refused jumps, the cap');
await page.click('#nlClearJumps'); await setStart(8); await addJump(5);
eq(await readout(), { main: 'Start at 8. Add a jump.', extra: '', note: `A jump of +5 from 8 would leave the line (${M}10 to 10), so it is not drawn.` }, 'start 8, +5: says it would leave the line and draws nothing');
eq(await arcCount(), 0, 'no arc');
eq((await working()).state.line.jumps, { steps: [], start: 8 }, 'and the refused jump is not stored');
await addJump(0);
ok(/goes nowhere/.test((await readout()).note), 'a jump of 0 is refused: ' + (await readout()).note);
await page.fill('#nlStep', '1.5'); await page.click('#nlAddJump');
ok(/whole numbers/.test((await readout()).note), 'a fraction is refused: ' + (await readout()).note);
await page.fill('#nlStep', ''); await page.click('#nlAddJump');
ok(/whole numbers/.test((await readout()).note), 'an empty jump is refused');
await addJump(-3);
eq((await readout()).note, '', 'the next good jump clears the note');
await page.click('#nlClearJumps'); await page.fill('#nlStart', '50'); await page.press('#nlStart', 'Enter');
ok(/off the line/.test((await readout()).note), 'a start off the line is refused: ' + (await readout()).note);
// a later range change puts a stored jump off the line
await setStart(2); await addJump(5); await addJump(3);
eq((await readout()).main, '2 + 5 + 3 = 10', '2, +5, +3 on -10..10 reaches 10');
await setRange(-10, 8);
const shrunk = await readout();
eq(shrunk.main, '2 + 5 = 7', 'with the line cut to 8 the last jump is not drawn: ' + shrunk.main);
ok(/A jump of \+3 from 7 would leave the line \(−10 to 8\), so it is not drawn\./.test(shrunk.extra), 'and the readout says so: ' + shrunk.extra);
eq(await arcCount(), 1, 'one arc is drawn');
await addJump(1);
ok(/Undo jumps back to it first/.test((await readout()).note), 'a jump cannot be added after one that leaves the line: ' + (await readout()).note);
await setRange(-10, 10);
eq((await readout()).main, '2 + 5 + 3 = 10', 'widening the line brings it back');
await setRange(-10, 1);
ok(/off this line/.test((await readout()).main), 'a start off a shortened line says so: ' + (await readout()).main);
await setRange(-10, 10);
// the cap
await page.click('#nlClearJumps'); await setStart(0);
await addJump(1); for (let i = 0; i < 39; i++) await page.click('#nlRepeatJump');   // 40 jumps of 1 would reach 40: widen first
await page.click('#nlClearJumps'); await setRange(-50, 50); await setStart(-20);
await addJump(1); for (let i = 0; i < 39; i++) await page.click('#nlRepeatJump');
eq(await page.evaluate(() => JSON.parse(localStorage.getItem('vmb_working_v1')).state.line.jumps.steps.length), 40, '40 jumps are kept');
await page.click('#nlRepeatJump');
ok(/most one line holds/.test((await readout()).note), 'the 41st is refused: ' + (await readout()).note);
eq(await page.evaluate(() => JSON.parse(localStorage.getItem('vmb_working_v1')).state.line.jumps.steps.length), 40, 'and not stored');
await setRange(-10, 10);

/* ═══ 4. 20 jumps stay readable ═══════════════════════════════════════════════════════════════════════ */
console.log('4. Twenty jumps');
await page.click('#nlClearJumps'); await setStart(-10); await addJump(1);
for (let i = 0; i < 19; i++) await page.click('#nlRepeatJump');
await settle(page, 80);
const twenty = await readout();
eq(twenty.main, `${M}10` + ' + 1'.repeat(20) + ' = 10', '20 jumps of +1 read as one sum');
eq(twenty.extra, 'Skip counting by 1: ' + Array.from({ length: 21 }, (_, i) => fmt(i - 10)).join(', ') + '.', 'with the whole skip count');
eq(await arcCount(), 20, 'twenty arcs');
const g20 = await geometry();
eq(clashes(g20), [], 'no label touches anything at 20 jumps on the page');
ok(g20.labels.length >= 1 && g20.labels.length <= 20, `some labels are left out rather than overlapped (${g20.labels.length} of 20 shown)`);
await fullscreen(true);
const g20f = await geometry();
eq(clashes(g20f), [], 'and none in fullscreen');
ok(g20f.labels.every(l => l.size >= 24), 'fullscreen labels are >= 24 px: ' + g20f.labels.map(l => l.size).join(','));
await fullscreen(false);

/* ═══ 5. the overlay follows min/max, the window, fullscreen ═══════════════════════════════════════════ */
console.log('5. Range, window and fullscreen');
await page.click('#nlClearJumps'); await setStart(-3); await addJump(5); await addJump(-2);
const endsOnTicks = async (label) => {
  const g = await geometry();
  const land = [[-3, 2], [2, 0]];
  const find = (v) => g.ticks.find(t => t.text === fmt(v));
  let good = g.arcs.length === 2;
  g.arcs.forEach((a, i) => { const from = find(land[i][0]), to = find(land[i][1]); if (!from || !to || Math.abs(a.from - from.cx) > 1.5 || Math.abs(a.to - to.cx) > 1.5) good = false; });
  ok(good, `${label}: each arc starts and ends on its tick`);
};
await endsOnTicks('-10..10');
await setRange(-5, 5); await endsOnTicks('after Min/Max became -5..5');
await setRange(-20, 20); await endsOnTicks('after Min/Max became -20..20');
await page.setViewportSize({ width: 1024, height: 768 }); await settle(page, 300); await endsOnTicks('after the window became 1024x768');
await page.setViewportSize({ width: 800, height: 600 }); await settle(page, 300); await endsOnTicks('after the window became 800x600');
await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 300);
await fullscreen(true); await endsOnTicks('in fullscreen');
await fullscreen(false); await page.setViewportSize({ width: 1024, height: 768 }); await settle(page, 200);
await fullscreen(true); await endsOnTicks('in fullscreen at 1024x768');
await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 200);
await setRange(-10, 10);
// on paper the card has a size of its own and the overlay is drawn for it, so the arcs still land on the ticks
await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await settle(page, 100);
eq(await page.$eval('#numberLineWrap', e => Math.round(e.getBoundingClientRect().width)), 634, 'beforeprint: the card takes its print width (6.6 in)');
await endsOnTicks('laid out for print');
await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 100);
eq(await page.$eval('#pane-numberline', e => e.classList.contains('nl-printing')), false, 'afterprint: the screen layout is back');
await endsOnTicks('after printing, on the screen again');
{
  // real paper: Letter and A4, portrait, 0.4 and 0.5 in margins (the first tests printed with none), each tool, one sheet each
  const sheets = async (label) => {
    await page.emulateMedia({ media: 'print' });
    const bad = [];
    for (const format of ['Letter', 'A4']) for (const m of [0.4, 0.5]) {
      const pdf = await page.pdf({ format, printBackground: true, margin: { top: m + 'in', bottom: m + 'in', left: m + 'in', right: m + 'in' } });
      const n = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      if (n !== 1) bad.push(`${format} ${m} in: ${n} pages`);
    }
    await page.emulateMedia({ media: null });
    eq(bad, [], `${label}: the printout is one page on Letter and A4 with 0.4 and 0.5 in margins`);
  };
  await tool('markers'); await sheets('Markers');
  await tool('jumps'); await sheets('Jumps (3 jumps)');
  await tool('inequality'); await page.fill('#nlRayAt', '-2'); await page.press('#nlRayAt', 'Enter'); await sheets('Inequality');
  await tool('distance'); await page.fill('#nlDistA', '-3'); await page.press('#nlDistA', 'Enter'); await page.fill('#nlDistB', '4'); await page.press('#nlDistB', 'Enter'); await sheets('Distance');
  await tool('inequality'); await page.fill('#nlRayAt', ''); await page.press('#nlRayAt', 'Enter'); await tool('distance'); await page.fill('#nlDistA', ''); await page.press('#nlDistA', 'Enter'); await page.fill('#nlDistB', ''); await page.press('#nlDistB', 'Enter');
  await tool('jumps'); await page.click('#nlClearJumps'); await setStart(-8); await addJump(1); for (let i = 0; i < 19; i++) await page.click('#nlRepeatJump'); await settle(page, 60);
  await sheets('Jumps (20 jumps, the sum runs over lines)');
  await page.click('#nlClearJumps'); await setStart(-3); await addJump(5); await addJump(-2);
  await settle(page, 200); await endsOnTicks('after the PDFs');
}

/* ═══ 6. labels never touch anything: every setting ═══════════════════════════════════════════════════════ */
console.log('6. Labels at every setting (page, fullscreen 1280x720, fullscreen 1024x768)');
const cases = [];
for (const [lo, hi] of [[-10, 10], [-5, 5], [0, 12], [-20, 20]]) {
  for (let s = lo; s <= hi; s += Math.max(1, Math.floor((hi - lo) / 5))) for (let a = -(hi - lo); a <= hi - lo; a++) {
    if (!a || s + a < lo || s + a > hi) continue;
    cases.push({ lo, hi, start: s, steps: [a] });
  }
  for (const by of [1, 2, 3, 5, -1, -2, -3, -5]) {
    const steps = []; let cur = by > 0 ? lo : hi;
    while (steps.length < 20 && cur + by >= lo && cur + by <= hi) { steps.push(by); cur += by; }
    cases.push({ lo, hi, start: by > 0 ? lo : hi, steps });
  }
  for (const k of [3, 5, 7]) cases.push({ lo, hi, start: lo, steps: Array.from({ length: 12 }, (_, i) => (i % 2 ? -k : k)).slice(0, 12) });
  let seed = 12345 + lo * 7 + hi;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let c = 0; c < 10; c++) {
    let cur = lo + Math.floor(rnd() * (hi - lo + 1)); const start = cur, steps = [];
    for (let k = 0; k < 2 + Math.floor(rnd() * 14); k++) {
      const a = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * Math.min(8, hi - lo)));
      if (cur + a < lo || cur + a > hi) continue;
      steps.push(a); cur += a;
    }
    if (steps.length) cases.push({ lo, hi, start, steps });
  }
}
const sampled = FULLSWEEP ? cases : cases.filter((c, i) => i % 3 === 0 || c.steps.length >= 12);   // every third case, and every long run
const runCases = async (label) => {
  const rs = await sweepProblems(page, sampled);
  let bad = [], shown = 0, drawn = 0, minLabel = 99;
  rs.forEach(r => {
    drawn += r.arcs; shown += r.labels; minLabel = Math.min(minLabel, r.minSize);
    if (r.arcs !== r.n) bad.push(`${JSON.stringify(r.c)}: ${r.arcs} arcs for ${r.n} jumps`);
    if (r.n <= 6 && !r.labels) bad.push(`${JSON.stringify(r.c)}: not one label for ${r.n} jumps`);
    if (r.bad) bad.push(`${JSON.stringify(r.c)}: ${r.bad}`);
    if (r.lastMissing) bad.push(`${JSON.stringify(r.c)}: the last jump has no label`);
  });
  eq(bad.slice(0, 6), [], `${label}: ${sampled.length} settings, ${drawn} arcs, ${shown} labels shown, none touching an arc, the line, a point, a number or another label`);
  return minLabel;
};
await runCases('page 1280x720');
await fullscreen(true);
const minFull = await runCases('fullscreen 1280x720');
ok(minFull >= 24, `fullscreen 1280x720: the smallest stage label is ${minFull} px (>= 24)`);
await fullscreen(false); await page.setViewportSize({ width: 1024, height: 768 }); await settle(page, 200); await fullscreen(true);
const minFull2 = await runCases('fullscreen 1024x768');
ok(minFull2 >= 24, `fullscreen 1024x768: the smallest stage label is ${minFull2} px (>= 24)`);
await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 200);
await setRange(-10, 10);

/* ═══ 6b. inequality: every point, every circle, both ways ═══════════════════════════════════════════════ */
console.log('6b. Inequality');
await page.click('#nlClearJumps');
await tool('inequality');
ok(await page.$eval('#nlOptsIneq', e => !e.hidden) && await page.$eval('#nlOptsJumps', e => e.hidden), 'Inequality shows its own controls');
ok((await readout()).main.startsWith('Click the line'), 'with no point it says how to begin: ' + (await readout()).main);
const SYM = { 'closed right': ['≥', 'is at least'], 'open right': ['>', 'is greater than'], 'closed left': ['≤', 'is at most'], 'open left': ['<', 'is less than'] };
await setRange(-10, 10);
await page.fill('#nlRayAt', '-2'); await page.press('#nlRayAt', 'Enter');
await page.selectOption('#nlRayDir', 'left');
eq((await readout()).main, `x ≤ ${M}2`, 'closed, left, at −2 reads "x ≤ −2"');
await page.selectOption('#nlRayCircle', 'open');
eq((await readout()).main, `x < ${M}2`, 'open, left reads "x < −2"');
await page.selectOption('#nlRayDir', 'right');
eq((await readout()).main, `x > ${M}2`, 'open, right reads "x > −2"');
await page.selectOption('#nlRayCircle', 'closed');
eq(await readout(), { main: `x ≥ ${M}2`, extra: `x is at least ${M}2: a closed circle at ${M}2 and a ray to the right.`, note: '' }, 'closed, right reads "x ≥ −2" and says it in words');
// every point on three ranges, all four ways: text, circle, ray end, label
const rayProblems = [];
let rayChecked = 0;
for (const [lo, hi] of [[-10, 10], [-5, 5], [0, 12]]) {
  await setRange(lo, hi);
  for (let at = lo; at <= hi; at++) for (const closed of [true, false]) for (const dir of ['right', 'left']) {
    await page.evaluate(({ at, closed, dir }) => {
      const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
      set('nlRayCircle', closed ? 'closed' : 'open'); set('nlRayDir', dir); set('nlRayAt', at);
    }, { at, closed, dir });
    const key = `${closed ? 'closed' : 'open'} ${dir}`, [sym, words] = SYM[key];
    const want = { main: `x ${sym} ${fmt(at)}`, extra: `x ${words} ${fmt(at)}: ${closed ? 'a closed circle' : 'an open circle'} at ${fmt(at)} and a ray to the ${dir}.` };
    const got = await readout();
    if (got.main !== want.main || got.extra !== want.extra) rayProblems.push(`${key} ${at}: "${got.main}" / "${got.extra}"`);
    if (/-/.test(got.main + got.extra) || /\+ [−-]/.test(got.main)) rayProblems.push(`${key} ${at}: ASCII minus in "${got.main}"`);
    const g = await geometry();
    const circle = g.circles[0], tick = g.ticks.find(x => x.text === fmt(at));
    const rayPath = g.shapes.find(sh => /^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/.test(sh.d));
    const endX = rayPath && rayPath.pts[rayPath.pts.length - 1][0];
    if (!circle || !tick || Math.abs(circle.cx - tick.cx) > 1.5) rayProblems.push(`${key} ${at}: the circle is not on the ${fmt(at)} tick`);
    const lineEnd = dir === 'right' ? g.line.r : g.line.l;
    if (!rayPath || Math.abs(endX - lineEnd) > 1.5) rayProblems.push(`${key} ${at}: the ray does not run to the ${dir} end of the line`);
    const filled = circle && circle.fill !== circle.stroke;   // an open circle is filled with the card, a closed one with its own outline colour
    if (!circle || (closed === filled)) rayProblems.push(`${key} ${at}: the circle is ${closed ? 'not filled' : 'filled'}`);
    if (g.labels.length !== 1 || g.labels[0].text !== want.main) rayProblems.push(`${key} ${at}: label ${JSON.stringify(g.labels.map(l => l.text))}`);
    const cl = clashes(g); if (cl.length) rayProblems.push(`${key} ${at}: ${cl[0]}`);
    rayChecked++;
    if (rayProblems.length > 6) break;
  }
}
eq(rayProblems.slice(0, 6), [], `every point on -10..10, -5..5 and 0..12, closed and open, left and right (${rayChecked} settings): the sentence, a filled or hollow circle on its tick, the ray to the right end, one label touching nothing`);
await setRange(-10, 10);
await page.fill('#nlRayAt', '40'); await page.press('#nlRayAt', 'Enter');
ok(/off the line/.test((await readout()).note), 'a point off the line is refused: ' + (await readout()).note);
await page.fill('#nlRayAt', '3'); await page.press('#nlRayAt', 'Enter'); await setRange(-10, 2);
ok(/off this line/.test((await readout()).main) && await page.$$eval('#nlOverlay *', e => e.length) === 0, 'a ray whose point a shorter line leaves says so and draws nothing: ' + (await readout()).main);
await setRange(-10, 10);
await page.fill('#nlRayAt', '3.5'); await page.press('#nlRayAt', 'Enter');
ok(/whole number/.test((await readout()).note), 'a fraction is refused: ' + (await readout()).note);
await page.click('#nlClearRay');
eq(await page.$$eval('#nlOverlay *', e => e.length), 0, 'Clear ray clears it');
// click sets the point
const L = await page.$eval('#nlLine', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + 1, w: r.width }; });
await page.mouse.click(L.x + L.w * 0.25, L.y + 8);
eq(await page.$eval('#nlRayAt', e => e.value), '-5', 'a click on the line sets the point (-5)');

/* ═══ 6c. distance ══════════════════════════════════════════════════════════════════════════════════ */
console.log('6c. Distance');
await tool('distance');
ok(await page.$eval('#nlOptsDist', e => !e.hidden), 'Distance shows its own controls');
const sd = async (a, b) => { await page.evaluate(({ a, b }) => { const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); }; set('nlDistA', a); set('nlDistB', b); }, { a, b }); };
await sd(-3, 4);
eq(await readout(), { main: `|${M}3 ${M} 4| = 7`, extra: `The distance between ${M}3 and 4 is 7 units.`, note: '' }, '−3 and 4 read "|−3 − 4| = 7"');
await sd(4, -3);
eq((await readout()).main, `|4 ${M} (${M}3)| = 7`, 'in the order picked: 4 then −3 reads "|4 − (−3)| = 7"');
await sd(5, 5);
eq(await readout(), { main: '|5 − 5| = 0', extra: 'Both points are at 5, so the distance is 0 units.', note: '' }, 'the same point twice: 0');
await sd(2, 3);
eq((await readout()).extra, 'The distance between 2 and 3 is 1 unit.', 'one unit is "1 unit"');
const distProblems = [];
let distChecked = 0;
for (const [lo, hi] of [[-10, 10], [-4, 4]]) {
  await setRange(lo, hi);
  for (let a = lo; a <= hi; a++) for (let b = lo; b <= hi; b++) {
    await sd(a, b);
    const d = Math.abs(a - b), bTerm = b < 0 ? `(${fmt(b)})` : String(b);
    const want = { main: `|${fmt(a)} ${M} ${bTerm}| = ${d}`, extra: d === 0 ? `Both points are at ${fmt(a)}, so the distance is 0 units.` : `The distance between ${fmt(a)} and ${fmt(b)} is ${d} ${d === 1 ? 'unit' : 'units'}.` };
    const got = await readout();
    if (got.main !== want.main || got.extra !== want.extra) distProblems.push(`${a},${b}: "${got.main}" / "${got.extra}"`);
    if (/-|\+ [−-]|[−-] [−-]/.test(got.main + got.extra)) distProblems.push(`${a},${b}: bad minus "${got.main}"`);
    const g = await geometry();
    const dots = g.circles.map(c => c.cx).sort((x, y) => x - y);
    const ta = g.ticks.find(x => x.text === fmt(Math.min(a, b))), tb = g.ticks.find(x => x.text === fmt(Math.max(a, b)));
    if (dots.length !== 2 || Math.abs(dots[0] - ta.cx) > 1.5 || Math.abs(dots[1] - tb.cx) > 1.5) distProblems.push(`${a},${b}: the points are not on their ticks`);
    const brace = g.shapes.find(sh => / Q/.test(sh.d));
    if (d > 0) {
      const xs = brace && brace.pts.map(p => p[0]);
      if (!brace || Math.abs(Math.min(...xs) - ta.cx) > 1.5 || Math.abs(Math.max(...xs) - tb.cx) > 1.5) distProblems.push(`${a},${b}: the brace does not span the two points`);
    } else if (brace) distProblems.push(`${a},${b}: a brace for no distance`);
    if (g.labels.length !== 1 || g.labels[0].text !== want.main) distProblems.push(`${a},${b}: label ${JSON.stringify(g.labels.map(l => l.text))}`);
    const cl = clashes(g); if (cl.length) distProblems.push(`${a},${b}: ${cl[0]}`);
    distChecked++;
    if (distProblems.length > 6) break;
  }
}
eq(distProblems.slice(0, 6), [], `every ordered pair on -10..10 and -4..4 (${distChecked} pairs): |a − b| in the order picked, "unit"/"units", a brace over exactly the two points, one label touching nothing`);
await setRange(-10, 10);
await page.click('#nlClearDist');
await page.mouse.click(L.x + L.w * 0.25, L.y + 8);
eq((await readout()).main, `First point: ${M}5. Pick the second point.`, 'one click picks the first point');
eq(await page.$$eval('#nlOverlay text', e => e.length), 0, 'and with one point there is a dot and no label (no "undefined" or NaN on the stage)');
await page.mouse.click(L.x + L.w * 0.75, L.y + 8);
eq((await readout()).main, `|${M}5 ${M} 5| = 10`, 'a second click picks the second');
await page.mouse.click(L.x + L.w * 0.5, L.y + 8);
eq((await readout()).main, 'First point: 0. Pick the second point.', 'a third click starts over');
await page.fill('#nlDistB', '3'); await page.press('#nlDistB', 'Enter');
eq(await page.$eval('#nlDistB', e => e.value), '3', 'typing the second point works');
await page.click('#nlClearDist'); await page.fill('#nlDistB', '3'); await page.press('#nlDistB', 'Enter');
ok(/first point first/.test((await readout()).note), 'a second point with no first is refused: ' + (await readout()).note);
await sd(8, -2); await setRange(-10, 5);
ok(/off this line/.test((await readout()).main), 'a point a shorter line leaves says so: ' + (await readout()).main);
await setRange(-10, 10);

/* ═══ 6d. fullscreen: all three overlays, labels >= 24 px, at both sizes ═════════════════════════════════ */
console.log('6d. Fullscreen: every tool');
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
  await sd(-3, 4);
  await tool('jumps'); await page.click('#nlClearJumps'); await setStart(-3); await addJump(5); await addJump(-2);
  await tool('inequality'); await page.fill('#nlRayAt', '-2'); await page.press('#nlRayAt', 'Enter'); await page.selectOption('#nlRayCircle', 'open'); await page.selectOption('#nlRayDir', 'right');
  await fullscreen(true);
  for (const name of ['jumps', 'inequality', 'distance']) {
    await tool(name);
    const g = await geometry();
    ok(g.full && g.labels.length >= 1 && g.labels.every(l => l.size >= 24 && l.h >= 24), `${w}x${h} fullscreen, ${name}: ${g.labels.length} stage label(s), all >= 24 px (${g.labels.map(l => l.text + ' ' + l.size).join('; ')})`);
    eq(clashes(g), [], `${w}x${h} fullscreen, ${name}: nothing touches a label`);
    ok(await page.evaluate(() => { const r = document.getElementById('nlReadout').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && parseFloat(getComputedStyle(document.getElementById('nlReadoutMain')).fontSize) >= 24; }), `${w}x${h} fullscreen, ${name}: the readout is on screen at >= 24 px`);
  }
  await fullscreen(false);
}
await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 200);

/* ═══ 6e. labels name their own arc: random problems of 2 to 6 jumps ═════════════════════════════════════ */
console.log('6e. Random problems: every label on its own arc');
const RANGES = [[-10, 10], [-5, 5], [0, 12], [-20, 20], [0, 15], [-8, 8], [-15, 5]];
const kept = {};
for (const [w, h, full] of [[1280, 720, false], [1280, 720, true], [1024, 768, false], [1024, 768, true]]) {
  await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
  await tool('jumps'); if (full) await fullscreen(true);
  const rnd = seeded(4242 + w + (full ? 1 : 0));
  const probs = [];
  for (let i = 0; i < (FULLSWEEP ? 1000 : 160); i++) {
    const n = 2 + Math.floor(rnd() * 5), [lo, hi] = RANGES[Math.floor(rnd() * RANGES.length)];
    const c = randomProblem(rnd, n, lo, hi); if (c.steps.length >= 2) probs.push(c);
  }
  // the stacked-narrow-arc problems that used to lose a label, and the three a class meets first
  [...(w === 1024 && full ? [] : [[-20, 20, 0, [1, -1, -7]]]), [-10, 10, 10, [-1, 1, -2]], [-20, 20, 8, [2, -2, 4]], [-20, 20, 15, [2, 1, -9]], [-10, 10, 0, [-2, -4, 4]], [-10, 10, 0, [-3, 5, -9]], [-10, 10, 4, [-6, 3, -1]]].forEach(([lo, hi, start, steps]) => probs.push({ lo, hi, start, steps }));
  const rs = await sweepProblems(page, probs);
  const nBad = rs.filter(r => r.bad).map(r => JSON.stringify(r.c) + ' ' + r.bad);
  const lastMissing = rs.filter(r => r.lastMissing).length, noteWrong = rs.filter(r => r.noteWrong).length;
  const tot = rs.length, all = rs.filter(r => r.labels === r.n).length;
  const short = rs.filter(r => r.n <= 3 && r.labels < r.n).map(r => JSON.stringify(r.c));
  rs.forEach(r => { kept[r.n] = kept[r.n] || [0, 0]; kept[r.n][1]++; if (r.labels === r.n) kept[r.n][0]++; });
  eq(nBad.slice(0, 4), [], `${w}x${h}${full ? ' fullscreen' : ''}: ${tot} random problems: every label touches its own arc, is nearer it than any other, and touches nothing else`);
  eq(lastMissing, 0, `${w}x${h}${full ? ' fullscreen' : ''}: the last jump always has its label`);
  eq(noteWrong, 0, `${w}x${h}${full ? ' fullscreen' : ''}: the pane says labels are left off exactly when some are`);
  eq(rs.filter(r => r.noteMoves).length, 0, `${w}x${h}${full ? ' fullscreen' : ''}: the "left off" line arriving never moves or shrinks the card above it`);
  if (full) {
    const withNote = rs.filter(r => r.labels < r.n);
    ok(withNote.length > 0 || rs.length < 50, `${w}x${h} fullscreen: some problems lose a label, so the note is tried (${withNote.length})`);
    eq(withNote.filter(r => r.noteSize < 24 || !r.noteOnScreen).length, 0, `${w}x${h} fullscreen: the note is seen on stage, 24 px or more, inside the screen (${withNote.length} problems)`);
  }
  eq(short.slice(0, 3), [], `${w}x${h}${full ? ' fullscreen' : ''}: problems of 2 or 3 jumps keep every label (${rs.filter(r => r.n <= 3).length} of them)`);
  ok(all / tot >= 0.85, `${w}x${h}${full ? ' fullscreen' : ''}: ${all} of ${tot} problems keep every label (${Math.round(100 * all / tot)}%; the rest, of 4 to 6 jumps, say so)`);
}
console.log('   kept every label, by number of jumps: ' + Object.entries(kept).map(([n, [a, b]]) => `${n}: ${a}/${b}`).join('  '));
await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 200);
{
  // the last jump stands out, and not by colour alone
  await page.click('#nlClearJumps'); await setStart(0); await addJump(3); await addJump(-2); await addJump(4);
  const g = await geometry();
  eq(g.arcs.map(a => a.w), [3, 3, 5], 'the last jump is drawn heavier (5 against 3), which is not a colour');
  eq(await page.$eval('#nlOffNote', e => e.hidden), true, 'and with every label there is no "left off" line');
}

/* ═══ 6f. one range at a time ═════════════════════════════════════════════════════════════════════════ */
console.log('6f. Ticks, markers, overlay and clicks always use one range');
const SIZES = [[1280, 720], [1024, 768], [1920, 1080]];
const oneRange = async () => {
  const st = await page.evaluate(() => {
    const labs = [...document.querySelectorAll('.nl-tick-label')].map(e => e.textContent.replace('−', '-'));
    const ticks = [...document.querySelectorAll('.nl-tick')].map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; });
    const rec = JSON.parse(localStorage.getItem('vmb_working_v1') || 'null');
    const ov = [...document.querySelectorAll('#nlOverlay circle')].map(c => { const r = c.getBoundingClientRect(); return (r.left + r.right) / 2; });
    const mk = [...document.querySelectorAll('#nlMarkers .nl-marker')].map(e => { const r = e.getBoundingClientRect(); return { i: +e.getAttribute('data-idx'), x: (r.left + r.right) / 2, shown: getComputedStyle(document.getElementById('nlMarkers')).visibility !== 'hidden' }; });
    return { min: +labs[0], n: ticks.length, ticks, line: rec && rec.state.line, ov, mk, boxMin: +document.getElementById('nlMin').value, boxMax: +document.getElementById('nlMax').value };
  });
  const bad = [];
  const min = st.min, max = st.min + st.n - 1, X = (v) => st.ticks[v - min];
  const L = st.line; if (!L) return bad;
  if (L.min !== min || L.max !== max) bad.push(`saved range ${L.min}..${L.max} but the ticks run ${min}..${max}`);
  const inr = (v) => v >= min && v <= max;
  const wantMk = (L.markers || []).map((v, i) => [i, v]).filter(([, v]) => inr(v));
  if (st.mk.length !== wantMk.length) bad.push(`${st.mk.length} markers drawn, ${wantMk.length} on the line`);
  st.mk.forEach(m => { const v = L.markers[m.i]; if (!inr(v) || Math.abs(m.x - X(v)) > 1.5) bad.push(`marker ${m.i} (${v}) is drawn at x ${Math.round(m.x)}, its tick is at ${inr(v) ? Math.round(X(v)) : 'nowhere'}`); });
  let want = [];
  if (L.tool === 'jumps' && L.jumps && typeof L.jumps.start === 'number' && inr(L.jumps.start)) {
    const pts = [L.jumps.start]; let cur = L.jumps.start;
    for (const s of L.jumps.steps) { if (!inr(cur + s)) break; cur += s; pts.push(cur); }
    want = [...pts.slice(1), pts[0]];
  } else if (L.tool === 'inequality' && L.ray && inr(L.ray.at)) want = [L.ray.at];
  else if (L.tool === 'distance' && L.dist) want = (L.dist.every(inr) ? L.dist : L.dist.filter(inr)).slice();
  const gotX = st.ov.slice().sort((a, b) => a - b), wantX = want.map(X).sort((a, b) => a - b);
  if (gotX.length !== wantX.length || gotX.some((x, i) => Math.abs(x - wantX[i]) > 1.5)) bad.push(`${L.tool}: points drawn at ${gotX.map(Math.round)} but their values stand at ${wantX.map(Math.round)}`);
  return bad;
};
await fresh();
{
  const rnd = seeded(99);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const problems = []; let steps = 0;
  for (let seq = 0; seq < (FULLSWEEP ? 14 : 5); seq++) {
    await fresh();
    for (let k = 0; k < 12; k++) {
      const what = pick(['range', 'range', 'tool', 'tool', 'click', 'click', 'jump', 'ray', 'dist', 'size', 'full', 'rebuild', 'reload', 'marker', 'typed']);
      const L = await page.$eval('#nlLine', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + 1, w: r.width }; });
      if (what === 'range') await setRange(pick([-30, -20, -12, -10, -5, -3, 0, 2]), pick([3, 5, 8, 10, 15, 25, 40]));
      else if (what === 'tool') await tool(pick(['markers', 'jumps', 'inequality', 'distance']));
      else if (what === 'click' || what === 'marker') await page.mouse.click(L.x + L.w * rnd(), L.y + 6);
      else if (what === 'jump') { if (await page.$eval('#nlOptsJumps', e => !e.hidden)) { if (rnd() < 0.5) await setStart(Math.floor(rnd() * 10) - 3); await addJump(pick([1, 2, 3, -1, -2, 4, -5])); } }
      else if (what === 'ray') { if (await page.$eval('#nlOptsIneq', e => !e.hidden)) { await page.fill('#nlRayAt', String(Math.floor(rnd() * 12) - 5)); await page.press('#nlRayAt', 'Enter'); } }
      else if (what === 'dist') { if (await page.$eval('#nlOptsDist', e => !e.hidden)) { await page.fill('#nlDistA', String(Math.floor(rnd() * 12) - 5)); await page.press('#nlDistA', 'Enter'); } }
      else if (what === 'typed') { await fullscreen(false); await page.fill('#nlMin', String(pick([-9, -4, 0]))); }   // typed but not committed: nothing may follow it yet
      else if (what === 'size') { await fullscreen(false); const [w, h] = pick(SIZES); await page.setViewportSize({ width: w, height: h }); }
      else if (what === 'full') await fullscreen(!(await page.$eval('#pane-numberline', e => e.classList.contains('is-fullscreen'))));
      else if (what === 'rebuild') { if (await page.$eval('#rebuildLineBtn', e => e.offsetParent !== null)) await page.click('#rebuildLineBtn'); }
      else if (what === 'reload') { await fullscreen(false); await page.reload({ waitUntil: 'networkidle' }); await page.click('.tab-btn[data-pane="numberline"]'); }
      await settle(page, 80);
      const bad = await oneRange(); steps++;
      if (bad.length) problems.push(`seq ${seq} step ${k} after "${what}": ${bad[0]}`);
      if (problems.length > 5) break;
    }
    if (problems.length > 5) break;
  }
  eq(problems.slice(0, 5), [], `${steps} steps of random actions (range, tool, clicks, jumps, rays, points, resize, fullscreen, Rebuild, reload, markers): every tick, marker and point is drawn at the number it stands for`);
  await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 });
}
await fresh();
await page.fill('#nlMin', '-4');   // typed, not committed
eq(await page.$$eval('.nl-tick-label', e => e[0].textContent), `${M}10`, 'a Min that is typed but not committed changes nothing on the line');
await page.press('#nlMin', 'Enter'); await page.evaluate(() => document.getElementById('nlMin').dispatchEvent(new Event('change', { bubbles: true }))); await settle(page, 80);
eq(await page.$$eval('.nl-tick-label', e => e[0].textContent), `${M}4`, 'and when it is committed the ticks follow, with Markers as the tool');
// a click means the number under it
for (const name of ['markers', 'jumps', 'inequality', 'distance']) {
  await setRange(-4, 20); await tool(name);
  const L = await page.$eval('#nlLine', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + 1, w: r.width }; });
  const tx = await page.$$eval('.nl-tick', es => es.map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }));
  if (name === 'jumps') await page.click('#nlClearJumps');   // only that tool shows it: waiting on a hidden button cost 30 s
  await page.mouse.click(tx[14], name === 'markers' ? L.y : L.y + 6); await settle(page, 60);   // the tick for 10
  const rec = (await working()).state.line;
  const got = name === 'markers' ? rec.markers[rec.markers.length - 1] : name === 'jumps' ? rec.jumps.start : name === 'inequality' ? rec.ray.at : rec.dist[0];
  eq(got, 10, `${name}: a click on the tick numbered 10 means 10 after the range changed to ${M}4..20`);
}

/* ═══ 6g. tick numbers thin only where they would touch ═══════════════════════════════════════════════ */
console.log('6g. Tick numbers');
const tickProblems = async (label, mustKeep) => {
  const g = await geometry();
  const shown = g.ticks.filter(t => t.shown), bad = [];
  const keep = new Set(mustKeep.map(fmt));   // two numbers that must both stay may touch each other (adjacent markers): nothing else may
  for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) if (shown[i].l < shown[j].r && shown[j].l < shown[i].r && !(keep.has(shown[i].text) && keep.has(shown[j].text))) bad.push(`${shown[i].text} touches ${shown[j].text}`);
  const texts = new Set(shown.map(t => t.text));
  mustKeep.forEach(v => { if (!texts.has(fmt(v))) bad.push(`${fmt(v)} is missing`); });
  const nTicks = await page.$$eval('.nl-tick', e => e.length);
  if (nTicks !== g.ticks.length) bad.push('ticks and numbers differ in count');
  eq(bad.slice(0, 3), [], label);
  return shown.length;
};
for (const [w, h, full] of [[1280, 720, false], [1280, 720, true], [1024, 768, true], [1920, 1080, true]]) {
  await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 150); if (full) await fullscreen(true);
  for (const [lo, hi] of [[-20, 20], [0, 60], [-100, 100], [-50, 50]]) {
    await tool('markers'); await page.evaluate(() => document.getElementById('clearMarkersBtn').click());
    await setRange(lo, hi);
    await page.evaluate((v) => { const r = document.getElementById('nlLine').getBoundingClientRect(); [0.31, 0.62, 0.63].forEach(f => document.getElementById('nlLine').dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * f, clientY: r.top, bubbles: true }))); }, 0);
    const mk = (await working()).state.line.markers;
    await tickProblems(`${w}x${h}${full ? ' fullscreen' : ''}, ${lo}..${hi}, Markers: no two numbers touch; both ends, 0 and the markers (${mk}) stay`, [lo, hi, 0, ...mk]);
  }
  await setRange(-10, 10); await tool('markers'); await page.evaluate(() => document.getElementById('clearMarkersBtn').click());
  const shownDefault = await page.$$eval('.nl-tick-label', e => e.filter(x => x.offsetParent !== null).length);
  eq(shownDefault, 21, `${w}x${h}${full ? ' fullscreen' : ''}: ${M}10..10 shows all 21 numbers, as it always did`);
}
/* A line nobody touched shows every number wherever they have room: measured with none thinned, a gap of 4 px or more between
   neighbours means all of them show (what main always showed); under 2 px means some must go. Page and stage, both fonts. */
const naturalGap = () => page.evaluate(() => {
  const ls = [...document.querySelectorAll('.nl-tick-label')], was = ls.map(l => l.classList.contains('nl-thin'));
  ls.forEach(l => l.classList.remove('nl-thin'));
  const rs = ls.map(l => l.getBoundingClientRect()); let min = Infinity;
  for (let i = 1; i < rs.length; i++) min = Math.min(min, rs[i].left - rs[i - 1].right);
  ls.forEach((l, i) => l.classList.toggle('nl-thin', was[i]));
  return { min, n: ls.length, fs: parseFloat(getComputedStyle(ls[0]).fontSize) };
});
const sawRoom = { all: 0, thinned: 0 }, roomFails = [];
for (const [w, h, full] of [[1280, 720, false], [1280, 720, true], [1024, 768, false], [1024, 768, true], [1920, 1080, true]]) {
  await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 150);
  await tool('markers'); await page.evaluate(() => document.getElementById('clearMarkersBtn').click());
  if (full) await fullscreen(true);
  for (const [lo, hi] of [[-10, 10], [-15, 15], [-20, 20], [0, 30], [-30, 30], [0, 60]]) {
    await setRange(lo, hi);
    const inFull = await page.$eval('#pane-numberline', e => e.classList.contains('is-fullscreen'));
    if (inFull !== full) roomFails.push(`${w}x${h} ${lo}..${hi}: wanted fullscreen ${full}`);
    const gp = await naturalGap(), shown = await page.$$eval('.nl-tick-label', e => e.filter(x => x.offsetParent !== null).length);
    const need = 3 - 0.14 * gp.fs;   // 3 px between the digits themselves; the boxes may overlap by the air at a glyph's sides
    if (gp.min >= need + 1) { sawRoom.all++; if (shown !== gp.n) roomFails.push(`${w}x${h}${full ? ' fs' : ''} ${lo}..${hi}: numbers have ${gp.min.toFixed(1)} px between them but ${shown} of ${gp.n} show`); }
    else if (gp.min < need - 1) { sawRoom.thinned++; if (shown === gp.n) roomFails.push(`${w}x${h}${full ? ' fs' : ''} ${lo}..${hi}: numbers touch (${gp.min.toFixed(1)} px) but all ${gp.n} show`); }
  }
}
eq(roomFails.slice(0, 4), [], `Markers, 5 sizes x 6 ranges, stage included: every number shows where its digits have 4 px of room, some go only where they touch (${sawRoom.all} full, ${sawRoom.thinned} thinned)`);
ok(sawRoom.all >= 8 && sawRoom.thinned >= 3, 'the loop met both kinds of line');
{
  // the five lines main numbers in full (checked by eye against main's own page): none loses a number here. DejaVu's minus is 12 px wider than
  // a hyphen at 24 px, so on stage the last two have no room for every real minus there and may thin (they say so in the report); the rest never.
  const dejavu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '400 24px ' + getComputedStyle(document.body).fontFamily; return c.measureText('\u221215').width > 44; });
  const pins = [[1024, 768, -10, 10, true, 21], [1280, 720, -10, 10, true, 21], [1280, 720, -20, 20, false, 41], [1280, 720, -15, 15, true, dejavu ? 0 : 31], [1920, 1080, -20, 20, true, dejavu ? 0 : 41]];
  const got = [];
  for (const [w, h, lo, hi, full, want] of pins) {
    await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 150);
    await setRange(lo, hi); await fullscreen(full);
    const n = await page.$$eval('.nl-tick-label', e => e.filter(x => x.offsetParent !== null).length);
    if (want ? n !== want : n < (hi - lo) / 2) got.push(`${w}x${h}${full ? ' fs' : ''} ${lo}..${hi}: ${n}`);
  }
  eq(got, [], `Markers: the lines main numbers in full keep every number (${dejavu ? 'DejaVu: the two widest may thin' : 'default font: all five'})`);
  await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await setRange(-10, 10);
}
await setRange(-10, 10);
await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 150);
await setRange(0, 60); await tool('jumps'); await page.click('#nlClearJumps'); await setStart(7); await addJump(13); await addJump(-6);
await tickProblems('jumps on 0..60: the start 7, the landings 20 and 14 are numbered', [0, 60, 7, 20, 14]);
await setRange(-10, 10);

/* ═══ 6i. thinned numbers keep the start and the answer; the stage notes; the printed numbers ═══════════════ */
console.log('6i. The answer is numbered; notes on stage; printed numbers');
{
  const probs = [];
  const rnd = seeded(777);
  for (let i = 0; i < 60; i++) probs.push(randomProblem(rnd, 2 + Math.floor(rnd() * 5), -20, 20));
  probs.push({ lo: -20, hi: 20, start: 6, steps: [3, -3, 4, -3, 1, -8] });
  const lost = [];
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
    await tool('jumps'); await fullscreen(true);
    const rs = await page.evaluate((probs) => {
      const set = (id, v) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); };
      const out = [];
      for (const c of probs) {
        set('nlMin', c.lo); set('nlMax', c.hi); document.getElementById('nlClearJumps').click(); set('nlStart', c.start);
        c.steps.forEach(a => { set('nlStep', a); document.getElementById('nlAddJump').click(); });
        const end = c.start + c.steps.reduce((a, b) => a + b, 0), ls = [...document.querySelectorAll('.nl-tick-label')];
        const shown = (v) => ls[v - c.lo].offsetParent !== null;
        out.push({ c, startShown: shown(c.start), endShown: shown(end), thinned: ls.some(l => l.offsetParent === null) });
      }
      return out;
    }, probs);
    rs.forEach(r => { const end = r.c.start + r.c.steps.reduce((a, b) => a + b, 0); if (!r.endShown || (!r.startShown && Math.abs(end - r.c.start) > 2)) lost.push(`${w}: ${JSON.stringify(r.c)} start ${r.startShown} answer ${r.endShown}`); });
    ok(w === 1920 || rs.some(r => r.thinned), `${w}x${h} fullscreen, ${M}20..20: some numbers are thinned here (so the check means something)`);
  }
  eq(lost.slice(0, 3), [], `${M}20..20 on stage, 3 sizes x ${probs.length} problems: the answer always keeps its number, and the start too unless it is within 2 of the answer (${lost.length} lost)`);
}
{
  // the stage shows the notes (they were put away there): left-off labels, a marker off the line
  await fullscreen(false); await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 200);
  await tool('jumps'); await setRange(-10, 10); await page.click('#nlClearJumps'); await setStart(6);
  for (const a of [3, -3, 4, -3, 1, -8]) await addJump(a);
  await fullscreen(true);
  const seen = () => page.$eval('#nlOffNote', e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { text: e.textContent, ok: c.display !== 'none' && c.visibility === 'visible' && r.height > 0 && r.bottom <= innerHeight, size: parseFloat(c.fontSize), live: e.getAttribute('role') }; });
  const n1 = await seen();
  ok(n1.ok && /left off/.test(n1.text) && n1.size >= 24, `on stage the "labels are left off" line is seen at ${n1.size} px: ${n1.text}`);
  const mutations = await page.evaluate(() => new Promise(res => {
    const n = document.getElementById('nlOffNote'); let c = 0; const mo = new MutationObserver(m => { c += m.length; }); mo.observe(n, { childList: true, characterData: true, subtree: true, attributes: true });
    document.getElementById('nlStart').dispatchEvent(new Event('change', { bubbles: true })); window.dispatchEvent(new Event('resize'));
    setTimeout(() => { mo.disconnect(); res(c); }, 300);
  }));
  eq(mutations, 0, 'and a redraw with the same words does not rewrite the note (a reader says it once)');
  await fullscreen(false);
  await tool('markers'); await page.evaluate(() => document.getElementById('clearMarkersBtn').click());
  await setRange(-10, 10);
  await page.evaluate(() => { const r = document.getElementById('nlLine').getBoundingClientRect(); [0.97, 0.03].forEach(f => document.getElementById('nlLine').dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * f, clientY: r.top, bubbles: true }))); });
  await setRange(-3, 3);
  await fullscreen(true);
  const n2 = await seen();
  ok(n2.ok && /markers are off the line/.test(n2.text) && n2.size >= 24, `on stage "2 markers are off the line" is seen at ${n2.size} px: ${n2.text}`);
  await fullscreen(false); await setRange(-10, 10);
  eq(await page.$$eval('#nlMarkers .nl-marker', e => e.length), 2, 'the markers are back with the range');
  await page.evaluate(() => document.getElementById('clearMarkersBtn').click());
}
{
  // on paper -10..10 shows every number where they fit at the print size
  const shownOn = async () => { await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await settle(page, 120); const r = await page.$$eval('.nl-tick-label', e => e.filter(x => x.offsetParent !== null).length); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await settle(page, 120); return r; };
  for (const t of ['markers', 'jumps', 'inequality', 'distance']) { await tool(t); eq(await shownOn(), 21, `printed ${M}10..10 (${t}): all 21 numbers`); }
  await tool('markers');
}

/* ═══ 6h. the chrome around the tools ═════════════════════════════════════════════════════════════════ */
console.log('6h. Clear markers, Rebuild, notes, wide ranges');
await fresh();
await page.mouse.click(box0.x + box0.w * 0.7, box0.y); await settle(page, 80);
ok(await page.$eval('#clearMarkersBtn', e => !e.hidden), 'with Markers on, Clear markers is there');
await tool('jumps');
ok(await page.$eval('#clearMarkersBtn', e => e.hidden), 'with a tool on it is put away (it would delete markers that are hidden)');
await fullscreen(true); ok(await page.$eval('#clearMarkersBtn', e => e.offsetParent === null), 'also in fullscreen'); await fullscreen(false);
await setStart(3); await addJump(2);
await page.fill('#nlMin', '-6'); await page.evaluate(() => document.getElementById('nlMin').dispatchEvent(new Event('change', { bubbles: true })));
await page.click('#rebuildLineBtn'); await settle(page, 80);
const afterRebuild = (await working()).state.line;
eq([afterRebuild.markers.length, afterRebuild.jumps && afterRebuild.jumps.steps], [1, [2]], 'Rebuild line with a tool on keeps the markers and the jumps');
await tool('markers');
await page.click('#rebuildLineBtn'); await settle(page, 80);
eq((await working()).state.line.markers.length, 1, 'Markers on, but a tool\'s work kept: Rebuild keeps the markers too');
await page.click('#nlLine', { position: { x: 50, y: 1 } }).catch(() => {});
await fresh();
await page.mouse.click(box0.x + box0.w * 0.7, box0.y); await page.click('#rebuildLineBtn'); await settle(page, 80);
eq((await working()).state.line.markers, [], 'Markers on and no tool work: Rebuild clears the markers, exactly as before');
// a wide range is turned down
await page.fill('#nlMax', '100000'); await page.evaluate(() => document.getElementById('nlMax').dispatchEvent(new Event('change', { bubbles: true }))); await settle(page, 200);
eq([await page.$eval('#nlMax', e => e.value), await page.$$eval('.nl-tick', e => e.length)], ['10', 21], 'a range of 100000 steps is turned down, the boxes go back and the line is as it was');
ok(/too long to draw/.test(await page.$eval('#saveStatus', e => e.textContent)), 'with the reason: ' + await page.$eval('#saveStatus', e => e.textContent));
await page.fill('#nlMax', '20'); await page.evaluate(() => document.getElementById('nlMax').dispatchEvent(new Event('change', { bubbles: true }))); await settle(page, 100);
eq(await page.$eval('#saveStatus', e => e.textContent), '', 'and a good range entered after it takes the message away');
await page.fill('#nlMax', '10'); await page.evaluate(() => document.getElementById('nlMax').dispatchEvent(new Event('change', { bubbles: true }))); await settle(page, 100);
// markers off the line
await fresh();
await page.mouse.click(box0.x + box0.w * 0.9, box0.y); await page.mouse.click(box0.x + box0.w * 0.1, box0.y);
await setRange(-3, 3); await settle(page, 60);
eq(await page.$$eval('#nlMarkers .nl-marker', e => e.length), 0, 'markers that a shorter line leaves are not drawn');
ok(/markers are off the line \(−3 to 3\)/.test(await page.$eval('#nlOffNote', e => e.textContent)) && await page.$eval('#nlOffNote', e => !e.hidden), 'and the page says so: ' + await page.$eval('#nlOffNote', e => e.textContent));
await setRange(-10, 10);
eq(await page.$$eval('#nlMarkers .nl-marker', e => e.length), 2, 'widening the line brings them back');
// a refusal does not outlive the range that made it
await tool('jumps'); await setStart(8); await addJump(5);
ok(/would leave the line/.test((await readout()).note), 'a refusal is made');
await setRange(-10, 20);
eq((await readout()).note, '', 'and widening the line clears it');
// the same refusal twice is announced twice
await setRange(-10, 10); await addJump(5); const n1 = (await readout()).note; await addJump(5); const n2 = (await readout()).note;
ok(n1 !== n2 && n1.replace(/​/g, '') === n2.replace(/​/g, ''), 'the same refusal twice changes the live region each time, so it is spoken twice');
// the first distance point emptied keeps the second
await tool('distance'); await sd(2, 5); await page.fill('#nlDistA', ''); await page.press('#nlDistA', 'Enter');
eq((await working()).state.line.dist, [5], 'emptying the first point keeps the second (as the first)');
// a ray at the very end of the line still has its arrow
await tool('inequality'); await page.fill('#nlRayAt', '10'); await page.press('#nlRayAt', 'Enter'); await page.selectOption('#nlRayDir', 'right');
{
  const g = await geometry();
  const head = g.shapes.find(s => / Z$/.test(s.d)), c = g.circles[0];
  ok(head && Math.min(...head.pts.map(p => p[0])) >= c.r - 1 && Math.max(...head.pts.map(p => p[0])) > g.line.r + 10, 'a ray at the end of the line: its arrowhead starts clear of the circle and points on beyond the line');
}
// arrowheads grow with the stage and shrink for tiny jumps
await tool('jumps'); await page.click('#nlClearJumps'); await setRange(-100, 100); await setStart(0); await addJump(1); await addJump(60);
{
  const heads = async () => (await geometry()).shapes.filter(s => / Z$/.test(s.d)).map(s => Math.max(...s.pts.map(p => p[0])) - Math.min(...s.pts.map(p => p[0])));
  const small = await heads(); ok(small[0] < small[1] * 0.8, `a one-step jump on a long line has a smaller arrowhead (${small[0].toFixed(1)} px) than a long one (${small[1].toFixed(1)} px)`);
  await fullscreen(true); const big = await heads(); await fullscreen(false);
  ok(big[1] > small[1], `and arrowheads grow on the stage (${big[1].toFixed(1)} px against ${small[1].toFixed(1)} px)`);
}
await setRange(-10, 10);
// 40 jumps in fullscreen: the readout stays on the screen
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 150);
  await setRange(-50, 50); await page.click('#nlClearJumps'); await setStart(-20); await addJump(1); for (let i = 0; i < 39; i++) await page.click('#nlRepeatJump');
  await fullscreen(true);
  ok(await page.evaluate(() => { const r = document.getElementById('nlReadout').getBoundingClientRect(), c = document.getElementById('numberLineWrap').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && c.height >= 150; }), `${w}x${h} fullscreen: 40 jumps, a long sum and a skip count: the readout is on the screen and the line keeps room`);
  await fullscreen(false);
}
await page.setViewportSize({ width: 1280, height: 720 }); await setRange(-10, 10);


/* ═══ 7. the snapshot ═════════════════════════════════════════════════════════════════════════════════ */
console.log('7. Snapshot');
const inkAbove = () => page.evaluate(() => {
  const c = document.querySelector('#snapshotPreview canvas'); if (!c) return null;
  const ctx = c.getContext('2d'), w = c.width, h = c.height;
  const d = ctx.getImageData(0, 0, w, h).data;
  const lineY = Math.round((document.getElementById('nlLine').getBoundingClientRect().top - document.getElementById('numberLineWrap').getBoundingClientRect().top) * (c.width / parseFloat(c.style.width)));
  let above = 0, onLine = 0, total = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i] < 120 && d[i + 1] < 140 && d[i + 2] < 160 && d[i + 3] > 200) { total++; if (y < lineY - 14) above++; if (Math.abs(y - lineY) <= 2) onLine++; }
  }
  return { above, onLine, total, w, h };
});
await tool('jumps'); await page.click('#nlClearJumps'); await setStart(-3); await addJump(5); await addJump(-6);
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapJ = await inkAbove();
ok(snapJ && snapJ.above > 400, `the snapshot contains the arcs and their labels (${snapJ && snapJ.above} dark pixels above the line)`);
ok(snapJ && snapJ.onLine > snapJ.w * 0.8, 'and the line itself (it used to be blank)');
await tool('markers');
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapM = await inkAbove();
ok(snapM && snapM.above < snapJ.above * 0.6 && snapM.above < 1500 && snapM.onLine > snapM.w * 0.8, `with Markers on, the snapshot is the line, ticks and the two markers, no arcs (${snapM && snapM.above} dark pixels above the line, against ${snapJ && snapJ.above} with the arcs)`);
await tool('inequality'); await page.fill('#nlRayAt', '-2'); await page.press('#nlRayAt', 'Enter'); await page.selectOption('#nlRayDir', 'right');
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapR = await page.evaluate(() => {
  const c = document.querySelector('#snapshotPreview canvas'), ctx = c.getContext('2d'), k = c.width / parseFloat(c.style.width);
  const wrap = document.getElementById('numberLineWrap').getBoundingClientRect(), line = document.getElementById('nlLine').getBoundingClientRect();
  const y = Math.round((line.top + 1 - wrap.top) * k);
  const dark = (x, yy) => { const d = ctx.getImageData(Math.round(x), yy, 1, 1).data; return d[0] < 120 && d[3] > 200; };
  const xs = (f) => Math.round((line.left - wrap.left + line.width * f) * k);
  return { thickRight: dark(xs(0.875), y - 3) && dark(xs(0.875), y + 3), thickLeft: dark(xs(0.125), y - 3) || dark(xs(0.125), y + 3) };
});
ok(snapR.thickRight && !snapR.thickLeft, 'the snapshot has the thick ray on its side of the point only: ' + JSON.stringify(snapR));
await tool('distance'); await sd(-3, 4);
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapD = await inkAbove();
ok(snapD && snapD.above > 300, `and the brace and its label under Distance (${snapD && snapD.above} dark pixels above the line)`);
await tool('jumps'); await page.click('#nlClearJumps'); await setRange(-50, 50); await setStart(-20); await addJump(1); for (let i = 0; i < 39; i++) await page.click('#nlRepeatJump');
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapLong = await page.evaluate(() => { const c = document.querySelector('#snapshotPreview canvas'), k = c.width / parseFloat(c.style.width); return { h: c.height / k, card: document.getElementById('numberLineWrap').getBoundingClientRect().height, w: c.width / k }; });
ok(snapLong.h - snapLong.card >= 70, `a long sum is wrapped under the picture, which grows to hold it (${Math.round(snapLong.h - snapLong.card)} px below the card)`);
await page.click('#nlClearJumps'); await page.fill('#nlStart', ''); await page.press('#nlStart', 'Enter');
await page.click('#snapshotLineBtn'); await settle(page, 200);
const snapNone = await page.evaluate(() => { const c = document.querySelector('#snapshotPreview canvas'), k = c.width / parseFloat(c.style.width); return { h: c.height / k, card: document.getElementById('numberLineWrap').getBoundingClientRect().height }; });
ok(Math.abs(snapNone.h - snapNone.card) <= 1, `with nothing drawn the picture is the card alone: no "Click the line" prompt in it (${Math.round(snapNone.h)} against ${Math.round(snapNone.card)})`);
await setRange(-10, 10); await tool('jumps');

/* ═══ 8. saved work ═══════════════════════════════════════════════════════════════════════════════════ */
console.log('8. Saved work');
await page.click('#nlClearJumps'); await setStart(-3); await addJump(5); await addJump(-6);
const rec = (await working()).state.line;
eq([rec.tool, rec.jumps], ['jumps', { steps: [5, -6], start: -3 }], 'the working record has the tool and the jumps');
eq([rec.ray && rec.ray.at, rec.dist], [-2, [-3, 4]], 'and the ray and the points from before, each kept until cleared');
await page.reload({ waitUntil: 'networkidle' }); await settle(page, 250);
await page.click('.tab-btn[data-pane="numberline"]'); await settle(page, 100);
eq(await page.$eval('[data-nl-tool="jumps"]', e => e.getAttribute('aria-pressed')), 'true', 'a reload keeps the tool');
eq((await readout()).main, `${M}3 + 5 ${M} 6 = ${M}4`, 'and the jumps');
eq(await arcCount(), 2, 'and draws them');
eq(await page.$eval('#nlStart', e => e.value), '-3', 'and the Start box');
// Save, change, Load
await page.click('#saveAsBoardBtn'); await settle(page, 100);
await page.click('#nlClearJumps'); await tool('markers');
await page.selectOption('#boardSelect', { index: 1 }); await settle(page, 150);
eq(await page.$eval('[data-nl-tool="jumps"]', e => e.getAttribute('aria-pressed')), 'true', 'loading a saved board brings the tool back');
eq((await readout()).main, `${M}3 + 5 ${M} 6 = ${M}4`, 'and its jumps');
// Export, Import
const exported = await downloadText(page, '#exportBoardBtn', { what: 'the board file' });
const expState = JSON.parse(exported).state.line;
eq(expState.jumps, { steps: [5, -6], start: -3 }, 'Export writes the jumps');
await page.evaluate(() => localStorage.removeItem('vmb_boards_v1'));
await page.setInputFiles('#importBoardFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
await settle(page, 200);
eq((await readout()).main, `${M}3 + 5 ${M} 6 = ${M}4`, 'Import brings them back');
// the ray and the points come back, too
await fresh({ vmb_working_v1: JSON.stringify({ v: 1, name: '', state: { pieces: [], line: { min: -10, max: 10, markers: [], tool: 'inequality', ray: { at: -2, closed: false, dir: 'left' }, dist: [1, -4] } } }) });
eq(await page.$eval('[data-nl-tool="inequality"]', e => e.getAttribute('aria-pressed')), 'true', 'a saved ray opens on Inequality');
eq((await readout()).main, `x < ${M}2`, 'with its circle and direction');
eq([await page.$eval('#nlRayCircle', e => e.value), await page.$eval('#nlRayDir', e => e.value), await page.$eval('#nlRayAt', e => e.value)], ['open', 'left', '-2'], 'and its three boxes');
await tool('distance');
eq((await readout()).main, `|1 ${M} (${M}4)| = 5`, 'and the saved points are under Distance');
eq([await page.$eval('#nlDistA', e => e.value), await page.$eval('#nlDistB', e => e.value)], ['1', '-4'], 'in their boxes');
await page.click('#saveAsBoardBtn'); await settle(page, 100);
await page.click('#nlClearDist'); await tool('markers');
await page.selectOption('#boardSelect', { index: 1 }); await settle(page, 150);
eq(await page.$eval('[data-nl-tool="distance"]', e => e.getAttribute('aria-pressed')), 'true', 'Save then Load brings back the tool (Distance)');
eq((await readout()).main, `|1 ${M} (${M}4)| = 5`, 'and its points');
const exp2 = JSON.parse(await downloadText(page, '#exportBoardBtn', { what: 'the board file' })).state.line;
eq([exp2.ray, exp2.dist], [{ at: -2, closed: false, dir: 'left' }, [1, -4]], 'Export writes the ray and the points');
await page.evaluate(() => localStorage.removeItem('vmb_boards_v1'));
await page.setInputFiles('#importBoardFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ v: 1, kind: 'vmb-board', name: 'R', state: { pieces: [], line: exp2 } })) });
await settle(page, 200);
eq((await working()).state.line.ray, { at: -2, closed: false, dir: 'left' }, 'and Import reads them back');
// a board from before this
await fresh({ vmb_working_v1: JSON.stringify({ v: 1, name: '', state: { pieces: [], line: { min: -4, max: 4, markers: [1, -2] } } }) });
eq(await page.$$eval('#nlMarkers .nl-marker', e => e.length), 2, 'a board saved before opens with its markers');
ok(await page.$eval('#nlOptsJumps', e => e.hidden), 'and Markers as the tool');
await page.click('#clearMarkersBtn'); await settle(page, 100);
eq((await working()).state.line, { min: -4, max: 4, markers: [] }, 'its record still has only min, max and markers');
// damaged
const junk = (line) => ({ vmb_working_v1: JSON.stringify({ v: 1, name: '', state: { pieces: [], line } }) });
const cases2 = [
  ['an unknown tool', { min: -10, max: 10, markers: [], tool: 'evil' }],
  ['jumps that is a number', { min: -10, max: 10, markers: [], tool: 'jumps', jumps: 5 }],
  ['steps that is a string', { min: -10, max: 10, markers: [], tool: 'jumps', jumps: { start: 1, steps: 'x' } }],
  ['fractions, zeros and strings among steps', { min: -10, max: 10, markers: [], tool: 'jumps', jumps: { start: 1, steps: [2, 1.5, 0, '3', null, -2, { a: 1 }, 1e9] } }],
  ['100 steps', { min: -10, max: 10, markers: [], tool: 'jumps', jumps: { start: 0, steps: Array(100).fill(1) } }],
  ['a start of NaN-ish text', { min: -10, max: 10, markers: [], tool: 'jumps', jumps: { start: 'x', steps: [1] } }],
  ['a ray whose point is text', { min: -10, max: 10, markers: [], tool: 'inequality', ray: { at: 'x', closed: true, dir: 'left' } }],
  ['a ray whose point is a fraction', { min: -10, max: 10, markers: [], tool: 'inequality', ray: { at: 2.5, closed: true, dir: 'left' } }],
  ['a ray that is a number', { min: -10, max: 10, markers: [], tool: 'inequality', ray: 7 }],
  ['a ray with a bad circle and direction', { min: -10, max: 10, markers: [], tool: 'inequality', ray: { at: 3, closed: 'yes', dir: 'up' } }, 'x ≥ 3'],
  ['a ray with a good point, hollow, left', { min: -10, max: 10, markers: [], tool: 'inequality', ray: { at: -4, closed: false, dir: 'left' } }, `x < ${M}4`],
  ['points that are text', { min: -10, max: 10, markers: [], tool: 'distance', dist: 'x' }],
  ['four points', { min: -10, max: 10, markers: [], tool: 'distance', dist: [1, 2, 3, 4] }, '|1 − 2| = 1'],
  ['points with a fraction and text', { min: -10, max: 10, markers: [], tool: 'distance', dist: [1.5, 'a', 2] }, 'First point: 2. Pick the second point.'],
  ['points with 1e9', { min: -10, max: 10, markers: [], tool: 'distance', dist: [1e9, 1] }, 'First point: 1. Pick the second point.'],
  ['a tool of the wrong type', { min: -10, max: 10, markers: [], tool: 5, ray: null, dist: null, jumps: null }],
];
for (const [name, line, wantMain] of cases2) {
  const seedRec = junk(line);
  await fresh(seedRec);
  const errs = page.__errs.length;
  ok(await page.$eval('#pane-numberline', e => !!e) && (await page.$$('.tab-btn')).length === 2, `${name}: the page opens`);
  const stored = await page.evaluate(() => localStorage.getItem('vmb_working_v1'));
  eq(stored, seedRec.vmb_working_v1, `${name}: the damaged record is not written over by opening it`);
  const r = await readout();
  ok(typeof r.main === 'string', `${name}: it reads: "${r.main}"`);
  if (wantMain) eq(r.main, wantMain, `${name}: it reads what is readable`);
  if (name === 'fractions, zeros and strings among steps') eq(r.main, `1 + 2 ${M} 2 = 1`, `${name}: what is readable is kept (2 and −2)`);
  if (name === '100 steps') eq(await page.evaluate(() => JSON.parse(localStorage.getItem('vmb_working_v1')).state.line.jumps.steps.length), 100, `${name}: (stored as it was)`);
  await page.evaluate(() => document.getElementById('clearMarkersBtn').click()); await settle(page, 60);   // the first change saves
  const after = (await working()).state.line;
  ok(!after.ray || (Number.isInteger(after.ray.at) && typeof after.ray.closed === 'boolean' && ['left', 'right'].includes(after.ray.dir)), `${name}: a saved ray is whole: ${JSON.stringify(after.ray)}`);
  ok(!after.dist || (Array.isArray(after.dist) && after.dist.length <= 2 && after.dist.every(Number.isInteger)), `${name}: saved points are whole: ${JSON.stringify(after.dist)}`);
  ok(!after.jumps || (Array.isArray(after.jumps.steps) && after.jumps.steps.length <= 40 && after.jumps.steps.every(n => Number.isInteger(n) && n !== 0 && Math.abs(n) <= 1000)), `${name}: the first change after it saves a clean record: ${JSON.stringify(after.jumps)}`);
  eq(page.__errs.length, errs, `${name}: no page errors`);
}
// a hostile import file
const hostile = { v: 1, kind: 'vmb-board', name: 'Bad', state: { pieces: [], line: { min: -10, max: 10, markers: [], tool: 'jumps', jumps: { start: 1.5, steps: [3, 'a', 0, 2.5, ...Array(60).fill(1)] } } } };
await fresh();
await page.setInputFiles('#importBoardFile', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile)) });
await settle(page, 250);
const imp = (await working()).state.line;
eq(imp.jumps, { steps: Array.from({ length: 40 }, (_, i) => (i === 0 ? 3 : 1)) }, 'a hostile import keeps 40 whole non-zero steps (3, then 1s), drops the rest, and the fractional start');
ok(/could not be read/.test(await page.$eval('#saveStatus', e => e.textContent)), 'and says some of it could not be read: ' + await page.$eval('#saveStatus', e => e.textContent));

/* ═══ 9. keyboard ═════════════════════════════════════════════════════════════════════════════════════ */
console.log('9. Keyboard');
await fresh();
await page.focus('[data-nl-tool="jumps"]'); await page.keyboard.press('Space'); await settle(page, 50);
eq(await page.$eval('[data-nl-tool="jumps"]', e => e.getAttribute('aria-pressed')), 'true', 'Space on Jumps turns it on');
eq(await page.evaluate(() => document.activeElement.getAttribute('data-nl-tool')), 'jumps', 'and focus stays on the button');
await page.focus('#nlStart'); await page.keyboard.type('-2'); await page.keyboard.press('Enter'); await settle(page, 40);
eq(await page.evaluate(() => document.activeElement.id), 'nlStart', 'Enter in Start sets it and keeps focus there');
await page.keyboard.press('Tab');
eq(await page.evaluate(() => document.activeElement.id), 'nlStep', 'Tab goes on to the jump box');
await page.keyboard.press('Control+A'); await page.keyboard.type('4'); await page.keyboard.press('Enter'); await settle(page, 40);
eq((await readout()).main, `${M}2 + 4 = 2`, 'Enter in the jump box adds the jump');
eq(await page.evaluate(() => document.activeElement.id), 'nlStep', 'focus stays in the jump box');
for (const id of ['nlRepeatJump', 'nlUndoJump', 'nlClearJumps', 'nlAddJump']) {
  await page.focus('#' + id); await page.keyboard.press('Enter'); await settle(page, 40);
  eq(await page.evaluate(() => document.activeElement.id), id, `${id}: works from the keyboard and keeps focus`);
}
eq(await page.$eval('#nlReadout', e => [e.getAttribute('aria-live'), document.querySelectorAll('#pane-numberline [aria-live]').length]), ['polite', 1], 'one polite live region says the result');
ok(await page.$$eval('#nlTools button, #nlTools input', els => els.every(e => e.offsetParent === null || e.tabIndex >= 0)), 'nothing is taken out of the tab order');
// the ray's and the points' controls
await page.focus('[data-nl-tool="inequality"]'); await page.keyboard.press('Enter'); await settle(page, 50);
eq(await page.evaluate(() => document.activeElement.getAttribute('data-nl-tool')), 'inequality', 'Enter on Inequality turns it on and focus stays');
await page.focus('#nlRayAt'); await page.keyboard.type('-2'); await page.keyboard.press('Enter'); await settle(page, 40);
eq([(await readout()).main, await page.evaluate(() => document.activeElement.id)], [`x ≥ ${M}2`, 'nlRayAt'], 'Enter in Point places the circle and keeps focus');
await page.keyboard.press('Tab'); await page.keyboard.press('ArrowDown'); await settle(page, 50);
eq([(await readout()).main, await page.evaluate(() => document.activeElement.id)], [`x > ${M}2`, 'nlRayCircle'], 'the arrow keys change Circle (open: >) and focus stays on it');
await page.keyboard.press('Tab'); await page.keyboard.press('ArrowDown'); await settle(page, 50);
eq([(await readout()).main, await page.evaluate(() => document.activeElement.id)], [`x < ${M}2`, 'nlRayDir'], 'and Ray goes (left: <)');
await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await settle(page, 50);
eq([await page.$eval('#nlRayAt', e => e.value), await page.evaluate(() => document.activeElement.id)], ['', 'nlClearRay'], 'Clear ray works from the keyboard and keeps focus');
await page.focus('[data-nl-tool="distance"]'); await page.keyboard.press('Space'); await settle(page, 50);
await page.focus('#nlDistA'); await page.keyboard.type('3'); await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); await page.keyboard.type('-1'); await page.keyboard.press('Enter'); await settle(page, 40);
eq([(await readout()).main, await page.evaluate(() => document.activeElement.id)], [`|3 ${M} (${M}1)| = 4`, 'nlDistB'], 'two points typed with the keyboard: |3 − (−1)| = 4, focus stays');
await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await settle(page, 50);
eq(await page.evaluate(() => document.activeElement.id), 'nlClearDist', 'Clear points works from the keyboard and keeps focus');
ok(await page.$$eval('#nlTools button, #nlTools input, #nlTools select', els => els.every(e => e.offsetParent === null || e.tabIndex >= 0)), 'nothing in any tool is out of the tab order');
// a click on the line near it sets the start
await tool('jumps'); await page.click('#nlClearJumps');
const lb = await page.$eval('#nlLine', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + 1, w: r.width }; });
await page.mouse.click(lb.x + lb.w * 0.75, lb.y + 12);
eq(await page.$eval('#nlStart', e => e.value), '5', 'a click beside the line (not only on its 2 px) sets the start: 5');
await page.mouse.click(lb.x + lb.w * 0.75, lb.y - 200);
eq(await page.$eval('#nlStart', e => e.value), '5', 'a click far from the line does nothing');

/* ═══ 10. text inside containers; 360 px ═════════════════════════════════════════════════════════════════ */
console.log('10. Text stays inside; 360 px');
await fresh();
const setup = {
  jumps: async () => { await tool('jumps'); await page.click('#nlClearJumps'); await setStart(-10); await addJump(1); for (let i = 0; i < 19; i++) await page.click('#nlRepeatJump'); await addJump(-3); },   // a refused jump too: the note shows
  inequality: async () => { await tool('inequality'); await page.fill('#nlRayAt', '-2'); await page.press('#nlRayAt', 'Enter'); await page.selectOption('#nlRayCircle', 'open'); await page.selectOption('#nlRayDir', 'left'); await page.fill('#nlRayAt', '40'); await page.press('#nlRayAt', 'Enter'); },
  distance: async () => { await tool('distance'); await sd(4, -3); await page.fill('#nlDistB', '70'); await page.press('#nlDistB', 'Enter'); },
};
const inside = () => page.evaluate(() => {
  const bad = [];
  document.querySelectorAll('#nlTools button, #nlTools label, #nlTools input, #nlTools select, #nlReadout span:not(.nl-sr), .nl-controls button').forEach(el => {
    if (el.offsetParent === null) return;
    if (el.scrollWidth > el.clientWidth + 1 && !/INPUT|SELECT/.test(el.tagName)) bad.push((el.id || el.textContent.slice(0, 20)) + ' text wider than its box');
    const pr = (el.closest('#nlReadout') || el.closest('#nlTools') || el.closest('.nl-controls')).getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.right > pr.right + 1 || r.left < pr.left - 1) bad.push((el.id || el.textContent.slice(0, 20)) + ' outside its row');
  });
  return bad;
});
for (const name of ['jumps', 'inequality', 'distance']) {
  await setup[name]();
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await fullscreen(false); await page.setViewportSize({ width: w, height: h }); await settle(page, 250);
    eq(await inside(), [], `${name} ${w}x${h}: every control and readout line sits inside its row`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${name} ${w}x${h}: no sideways scroll`);
    await fullscreen(true);
    eq(await inside(), [], `${name} ${w}x${h} fullscreen: every control and readout line sits inside its row`);
    const sizes = await page.evaluate(() => ({ readout: parseFloat(getComputedStyle(document.getElementById('nlReadoutMain')).fontSize), tick: parseFloat(getComputedStyle(document.querySelector('.nl-tick-label')).fontSize) }));
    ok(sizes.readout >= 24 && sizes.tick >= 24, `${name} ${w}x${h} fullscreen: readout ${sizes.readout} px and numbers ${sizes.tick} px are >= 24`);
    ok(await page.evaluate(() => document.getElementById('nlReadout').getBoundingClientRect().bottom <= window.innerHeight + 1), `${name} ${w}x${h} fullscreen: the readout is on the screen`);
    await fullscreen(false);
  }
  await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 250);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px with ${name} on: the page does not scroll sideways (${sw[0]} of ${sw[1]})`);
  eq(await inside(), [], `${name} 360 px: controls and readout inside their rows`);
  await page.setViewportSize({ width: 1280, height: 720 }); await settle(page, 150);
}
await tool('markers');
{
  await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 250);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px with Markers on (the page as it was): no sideways scroll (${sw[0]} of ${sw[1]})`);
  await page.setViewportSize({ width: 1280, height: 720 });
}

/* ═══ 11. dark theme and axe ═══════════════════════════════════════════════════════════════════════════ */
console.log('11. Dark theme');
const lum = (rgb) => { const c = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
for (const theme of ['light', 'dark']) {
  await page.addInitScript(t => { try { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false })); } catch (e) {} }, theme);
  await fresh();
  await tool('jumps'); await setStart(-3); await addJump(5); await addJump(-6); await addJump(2);
  await tool('inequality'); await page.fill('#nlRayAt', '1'); await page.press('#nlRayAt', 'Enter'); await page.selectOption('#nlRayCircle', 'open');
  await tool('distance'); await sd(-4, 3);
  for (const name of ['jumps', 'inequality', 'distance']) for (const full of [false, true]) {
    await tool(name);
    if (full) await fullscreen(true);
    const c = await page.evaluate(() => {
      const wrap = document.getElementById('numberLineWrap'), bg = getComputedStyle(wrap).backgroundColor;
      const shapes = [...document.querySelectorAll('#nlOverlay path, #nlOverlay circle')].map(e => ({ stroke: getComputedStyle(e).stroke, fill: getComputedStyle(e).fill, tag: e.tagName }));
      const txt = document.querySelector('#nlOverlay text');
      return { bg, shapes, text: getComputedStyle(txt).fill, readout: getComputedStyle(document.getElementById('nlReadoutMain')).color, pageBg: getComputedStyle(document.body).backgroundColor };
    });
    const where = `${theme} ${name}${full ? ' fullscreen' : ''}`;
    const strokes = c.shapes.filter(s => s.stroke !== 'none').map(s => s.stroke);
    ok(strokes.length > 0 && strokes.every(s => ratio(s, c.bg) >= 3), `${where}: every stroke (${[...new Set(strokes)].join(', ')}) on ${c.bg} is >= 3:1 (lowest ${Math.min(...strokes.map(s => ratio(s, c.bg))).toFixed(1)})`);
    const fills = c.shapes.filter(s => s.fill !== 'none' && s.tag === 'circle').map(s => s.fill);
    ok(fills.every(f => f === c.bg || ratio(f, c.bg) >= 3), `${where}: filled points (${[...new Set(fills)].join(', ')}) are >= 3:1 against the card, or are the card itself (an open circle, outlined)`);
    ok(ratio(c.text, c.bg) >= 4.5, `${where}: labels ${c.text} on ${c.bg} = ${ratio(c.text, c.bg).toFixed(1)}:1 (>= 4.5)`);
    ok(ratio(c.readout, c.pageBg) >= 4.5, `${where}: the readout ${c.readout} on ${c.pageBg} = ${ratio(c.readout, c.pageBg).toFixed(1)}:1 (>= 4.5)`);
    if (full) await fullscreen(false);
  }
  for (const name of ['jumps', 'inequality', 'distance']) {
    await tool(name);
    const v = await a11yScan(page);
    eq(v.map(x => x.id + ' ' + x.nodes.join(',')), [], `axe: no serious or critical violations in the ${theme} theme with ${name} on`);
  }
}

ok(page.__errs.length === 0, 'no page/console errors: ' + JSON.stringify(page.__errs.slice(0, 4)));
ok(page.__blocked.length === 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked.slice(0, 4)));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
