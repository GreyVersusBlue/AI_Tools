// smoke-ask-tap.mjs: quick hands and the answers of leave-ask.js (AI-510). Real touches and a real mouse.
//   1. A double tap on an ANSWER: its second half fell on what lies under the box and signed out another child in 001. Within 400 ms, at the
//      place of the answer, it does nothing now, whatever lies there: a child, a list, a tick, a text. Anywhere else, and later, a tap counts.
//   2. Two questions in a row whose buttons lie in one place (008: the note, then Apply; 001: over budget, then the note): the second tap
//      counts when the finger was up for more than 250 ms, and is the second half of a double tap when it was not. Where something
//      goes, and where the same question is asked again with why, 400 ms (a mouse: the browser's own double click).
//   3. Twenty children in a row through one and two questions, 0 to 400 ms between the taps: each child once, and no other.
//
//   node Tools/missing-work-tracker/test/smoke-ask-tap.mjs   (npm run test:ask-tap; port 11871)     ONLY=<part of a label>  FULL=1 for every width and pause
import { serve, launch, settle } from '../../board-check/harness.mjs';

const PORT = 11871, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '', FULL = !!process.env.FULL;
const server = await serve(PORT), browser = await launch();
let passed = 0, failed = 0, late = 0, repeats = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const KIDS = Array.from({ length: 20 }, (_, i) => 'Kid ' + String.fromCharCode(65 + i)), now = Date.now();
const FILE = { '001': '001-hall-pass-log', '008': '008-behavior-points-tracker' }, KEY = { '001': 'hall-pass-log-sections', '008': 'behavior-points-tracker-sections' };
const pass = (n, i) => ({ id: 'e' + i, name: n, destId: 'd1', destLabel: 'Restroom', outMs: now - 6e5, outStr: '8:00', outHour: 8, inMs: now - 3e5, inStr: '8:05', durationMin: 5, note: '' });
const cls = (id, o) => ({ [KEY[id]]: { current: 'P', sets: { P: { name: 'P', namesText: KIDS.join('\n'), ...(id === '001' ? { outNow: [], history: [], log: [], armedDestId: 'd2', destinations: [{ id: 'd1', label: 'Restroom', overtimeMin: 8, requiresNote: false }, { id: 'd2', label: 'Nurse', overtimeMin: 10, requiresNote: true }] } : { noteMode: true }), ...o } } } });
const BUDGET = { weeklyBudget: 1, log: KIDS.map(pass) }, APPROVE = { approvalNames: KIDS, armedDestId: 'd1' };

async function open(id, seed, way, w) {
  const c = await browser.newContext({ viewport: { width: w, height: w === 360 ? 740 : 800 }, hasTouch: way === 'touch', isMobile: way === 'touch', serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(5000); p.errors = []; p.on('pageerror', e => p.errors.push(String(e)));
  /* when each press began and ended, by the page's own clock, before the page can take it away: a test that waits 150 ms may have waited 300 */
  await p.addInitScript(() => { window.__t = []; ['pointerdown', 'pointerup'].forEach(t => window.addEventListener(t, e => window.__t.push([t, e.timeStamp]), true)); });
  await p.goto(BASE + '/robots.txt'); await p.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); }, seed); await p.goto(BASE + '/Tools/' + FILE[id] + '.html', { waitUntil: 'load' }); await settle(p, 80);
  p.hit = xy => (way === 'touch' ? p.touchscreen.tap(...xy) : p.mouse.click(...xy)); p.mid = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  /* two taps with ms between them; the answer to the first is not waited for, only then is the pause what it says */
  p.twice = async (a, b, ms) => { const first = p.hit(a); if (ms) await new Promise(r => setTimeout(r, ms)); else await first; if (way === 'mouse' && ms < 480) { await p.mouse.move(...b); await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 }); } else await p.hit(b); await first; };      // the browser counts it as the second of a double click
  /* ms the finger was up before the last press */
  p.up = () => p.evaluate(() => { const t = window.__t, i = t.map(x => x[0]).lastIndexOf('pointerdown'), j = t.slice(0, i).map(x => x[0]).lastIndexOf('pointerup'); return j === -1 ? Infinity : t[i][1] - t[j][1]; });
  return p;
}
const A = a => `#leaveAsk [data-answer="${a}"]`, box = p => p.evaluate(() => { const d = document.querySelector('#leaveAsk'); return d && d.open ? d.querySelector('h2').textContent : null; });
const out = (p, id) => p.evaluate(([k, id]) => { const s = JSON.parse(localStorage.getItem(k)).sets.P; return (id === '001' ? s.outNow : s.log || []).map(e => e.name); }, [KEY[id], id]);
const run = async (label, id, seed, way, w, f) => {
  if (ONLY && !label.includes(ONLY)) return;
  const p = await open(id, seed, way, w);
  try { await f(p); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(p.errors, [], label + ': no page errors'); await p.context().close();
};
/* something laid under a point of the screen, behind the box */
const under = (p, sel, [x, y]) => p.evaluate(([s, x, y]) => {
  let e = document.querySelector(s); if (!e) return;
  for (let u = e.parentElement; u; u = u.parentElement) { u.style.transform = 'none'; u.style.filter = 'none'; u.style.contain = 'none'; }
  const st = document.createElement('style'); st.textContent = `${s} { position: fixed !important; z-index: 9; left: ${x - 45}px !important; top: ${y - 30}px !important; width: 90px !important; height: 60px !important; margin: 0 !important; }`; document.head.appendChild(st);
}, [sel, x, y]);

/* ---- 1. the second half of a double tap on an answer ---- */
const OTHER = '.student-card[data-name="Kid T"]', FIRST = '.student-card[data-name="Kid A"]';
for (const way of ['touch', 'mouse']) for (const w of way === 'touch' && FULL ? [360, 1280] : way === 'touch' ? [360] : [1280]) for (const [what, seed, a, want] of [
  ['the note, OK', {}, 'keep', 1], ['the note, No note', {}, 'none', 1], ['the note, Cancel', {}, 'cancel', 0], ['approval, Approve', APPROVE, 'keep', 1], ['approval, Cancel', APPROVE, 'cancel', 0], ['over the budget, Cancel', BUDGET, 'cancel', 0]]) {
  const label = `001 a double tap on an answer by ${way}, ${what}, ${w} px`;
  await run(label, '001', cls('001', seed), way, w, async p => {
    await p.click(FIRST); const at = await p.mid(A(a)); await p.keyboard.press('Escape'); await settle(p, 500); await under(p, OTHER, at);
    let n = 0;
    for (const [ms, off] of way === 'touch' ? [[0, 0], [100, 12], [250, -15], [330, 0]] : [[0, 0], [100, 2], [250, 0], [330, 0]]) {
      await p.evaluate(s => document.querySelector(s).click(), `.student-card[data-name="Kid ${'BCDE'[n]}"]`); await settle(p, 550); if (!ok(await box(p), `${label}: it stands`)) return;
      await p.twice(at, [at[0] + off, at[1]], ms); const up = await p.up(); await settle(p, 60); n++;
      if (up >= 390) { late++; if (await box(p)) { await p.keyboard.press('Escape'); await settle(p, 60); } continue; }
      eq([await box(p), (await out(p, '001')).includes('Kid T')], [null, false], `${label}: the second one after ${ms} ms, ${off} px beside: Kid T is not asked about or signed out`); await settle(p, 500);
    }
    if (want) eq((await out(p, '001')).length, n, label + ': the child who was meant is signed out'); else eq(await out(p, '001'), [], label + ': nobody is signed out');
    /* later, and elsewhere, it counts */
    await p.evaluate(s => document.querySelector(s).click(), '.student-card[data-name="Kid F"]'); await settle(p, 550); await p.hit(at); await settle(p, 430); await p.hit(at); await settle(p, 80); ok(await box(p) || (await out(p, '001')).includes('Kid T'), label + ': a tap at the same place after 430 ms counts'); if (await box(p)) await p.keyboard.press('Escape'); await settle(p, 500);
    if (await p.locator(OTHER).count()) { await p.evaluate(s => document.querySelector(s).click(), '.student-card[data-name="Kid G"]'); await settle(p, 550); await under(p, '.student-card[data-name="Kid H"]', [at[0] < 200 ? at[0] + 110 : at[0] - 110, at[1]]); await p.hit(at); await p.hit([at[0] < 200 ? at[0] + 110 : at[0] - 110, at[1]]); await settle(p, 80); ok(await box(p) || (await out(p, '001')).includes('Kid H'), label + ': a tap at another place counts at once'); }
  });
}
for (const way of ['touch', 'mouse']) await run(`001 a double tap on an answer by ${way}, what else can lie there`, '001', cls('001', {}), way, 1280, async p => {
  await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<div id="low" style="position:fixed;inset:0;z-index:9;display:none;background:#fff"><input type="checkbox" id="lowTick" style="position:absolute"><input type="text" id="lowText" style="position:absolute"><select id="lowList" style="position:absolute"><option>a<option>b</select><button id="lowBtn" style="position:absolute">x</button></div>'); window.__low = []; const l = document.querySelector('#low'); ['pointerdown', 'mousedown', 'click', 'dblclick', 'change', 'focusin'].forEach(t => l.addEventListener(t, e => window.__low.push(t + ' ' + e.target.id))); });
  for (const what of ['lowTick', 'lowText', 'lowList', 'lowBtn']) for (const ms of [0, 150]) {
    await p.evaluate(() => window.LeaveAsk.sure({ title: 'Sure?', yes: 'Yes' }, () => {})); await settle(p, 50); const at = await p.mid(A('keep')); await p.evaluate(([w, x, y]) => { document.querySelector('#low').style.display = 'block'; document.querySelectorAll('#low > *').forEach(e => { e.style.display = e.id === w ? 'block' : 'none'; e.style.width = '80px'; e.style.height = '40px'; e.style.left = x - 40 + 'px'; e.style.top = y - 20 + 'px'; }); window.__low = []; }, [what, ...at]);
    await p.twice(at, at, ms); await settle(p, 60); eq([await box(p), await p.evaluate(() => window.__low)], [null, []], `001 a double tap on an answer by ${way}, ${what}, ${ms} ms: nothing hears of it`);
    await settle(p, 420); await p.hit(at); await settle(p, 40); ok(await p.evaluate(() => window.__low.length > 1), `001 by ${way}, ${what}: a tap after that is a tap`); await p.evaluate(() => { document.querySelector('#low').style.display = 'none'; }); await p.keyboard.press('Escape'); await settle(p, 450);
  }
  /* a box answered by a key has no place */
  await p.evaluate(() => window.LeaveAsk.sure({ title: 'Sure?', yes: 'Yes' }, () => {})); const at = await p.mid(A('keep')); await p.evaluate(([x, y]) => { document.querySelector('#low').style.display = 'block'; const b = document.querySelector('#lowBtn'); b.style.left = x - 40 + 'px'; b.style.top = y - 20 + 'px'; window.__low = []; }, at); await p.keyboard.press('Enter'); await p.hit(at); await settle(p, 40); ok((await p.evaluate(() => window.__low)).includes('click lowBtn'), `001 by ${way}: after an answer by key a tap counts at once`);
});

/* ---- 2. two questions in a row, their buttons in one place ---- */
const PAIR = { 'a question': { title: 'Second one?', yes: 'Yes' }, 'a note': { title: 'A note?', none: 'No note', text: '', note: true }, 'something goes': { title: 'Delete it all?', yes: 'Delete', del: true }, 'asked again': { title: 'Sure?', yes: 'Yes', why: 'Something was changed in another tab meanwhile.' } };
for (const way of ['touch', 'mouse']) for (const [what, q] of Object.entries(PAIR)) {
  const label = `two in a row by ${way}, ${what}`, limit = q.del || q.why ? way === 'mouse' ? 490 : 400 : 250;      // for a mouse the browser's own double click, half a second
  await run(label, '001', cls('001', {}), way, 1280, async p => {
    for (const ms of [0, 90, 170, 290, 340, 450, 560].slice(0, way === 'mouse' && limit > 250 ? 7 : 6)) for (const turn of [0, 1]) {
      await p.evaluate(q => { window.__a = []; window.LeaveAsk.sure({ title: 'First one?', yes: 'Yes' }, () => window.LeaveAsk[q.note ? 'askText' : 'sure'](q, a => window.__a.push(a))); }, q); await settle(p, 40);
      const at = await p.mid(A('keep')); await p.evaluate(([x, y, want]) => { new MutationObserver((_, o) => { const d = document.querySelector('#leaveAsk'); if (!d || !/^First/.test(d.textContent)) { const b = d && d.querySelector(want); if (b) { b.style.cssText = `position:fixed;left:${x - 60}px;top:${y - 15}px;width:120px`; o.disconnect(); } } }).observe(document.body, { childList: true, subtree: true }); }, [...at, `[data-answer="${q.del ? 'remove' : 'keep'}"]`]);
      await p.twice(at, [at[0] + (way === 'touch' ? 9 * turn : turn), at[1]], ms); const up = await p.up(); await settle(p, 60);
      if (Math.abs(up - limit) < 12) { late++; } else eq(await p.evaluate(() => window.__a.length), up > limit ? 1 : 0, `${label}: the finger was up for ${Math.round(up)} ms`);
      if (await box(p)) { await settle(p, 450); await p.hit(at); await settle(p, 40); eq([await box(p), await p.evaluate(() => window.__a.length)], [null, 1], `${label}: the box stays, and the next tap answers it`); }
      await settle(p, 450);
    }
  });
}
/* a slow press is judged by when the finger came up and went down, not by when it came up again */
await run('two in a row, a long press', '001', cls('001', {}), 'mouse', 1280, async p => {
  await p.evaluate(() => { window.__a = []; window.LeaveAsk.sure({ title: 'First one?', yes: 'Yes' }, () => window.LeaveAsk.sure({ title: 'Other one?', yes: 'Yes' }, a => window.__a.push(a))); }); const at = await p.mid(A('keep')); await p.hit(at); await p.waitForTimeout(80); await p.mouse.down(); const up = await p.up(); await p.waitForTimeout(260); await p.mouse.up(); await settle(p, 40);
  if (up < 240) eq(await p.evaluate(() => window.__a), [], 'two in a row, a long press: a second half that is held for 260 ms is still a second half');
});

/* ---- 3. twenty children, one after the other ---- */
const TAPS = { '001 the note': ['001', {}, ['none']], '001 over the budget, then the note': ['001', BUDGET, ['keep', 'none']], '001 approval': ['001', APPROVE, ['keep']], '001 over the budget, No': ['001', BUDGET, ['cancel']], '008 the note': ['008', {}, ['keep']] };
for (const [name, [id, seed, answers]] of Object.entries(TAPS)) for (const [way, w] of FULL ? [['touch', 360], ['touch', 1280], ['mouse', 360], ['mouse', 1280]] : [['touch', 360], ['mouse', 1280]]) for (const ms of FULL ? [0, 60, 100, 150, 200, 250, 300, 350, 400] : answers.length > 1 ? [0, 150, 300] : name === '001 the note' ? [0, 400] : [0]) {
  const label = `twenty, ${name}, by ${way}, ${w} px, ${ms} ms`;
  await run(label, id, cls(id, seed), way, w, async p => {
    let again = 0, far = 0, last = null; const reach = way === 'touch' ? 40 : 8, dist = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 999);
    for (const n of KIDS) {
      const s = `.student-card[data-name="${n}"]`; await p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: 'center' }); }, s);
      /* a tap that did nothing is made again, as a teacher does, and may only have been one at the place of the tap before */
      const tap = async (sel, took) => { for (let k = 0; k < 8; k++) { const to = await p.mid(sel); if (!to) return; await p.hit(to); const d = dist(last, to); last = to; if (await took()) return; again++; if (d >= reach) far++; await p.waitForTimeout(Math.max(ms, 60)); } };
      await tap(s, async () => !!await box(p)); if (ms) await p.waitForTimeout(ms);
      for (const a of answers) { const q = await box(p); await tap(A(a), async () => await box(p) !== q); if (ms) await p.waitForTimeout(ms); }
    }
    repeats += again;
    await settle(p, 100); eq([await box(p), (await out(p, id)).sort()], [null, answers.includes('cancel') ? [] : KIDS], label + ': each child once, and no other'); eq(far, 0, label + `: no tap at another place is lost (${again} made again)`);
    if (ms > 250 && answers.length > 1) ok(again <= 3, `${label}: hardly a tap has to be made again: ${again}`);
  });
}

/* 008: the note for all, then 'Apply?', the finger where it is */
for (const [way, w] of [['touch', 360], ['mouse', 1280]]) await run(`008 the note, then Apply, by ${way}`, '008', cls('008', {}), way, w, async p => {
  await p.click('#awardAllBtn'); await settle(p, 550); const at = await p.mid(A('keep')); await p.twice(at, await p.mid(A('keep')), 100); await settle(p, 60); ok(/Apply/.test(await box(p)) && !(await out(p, '008')).length, `008 the note, then Apply, by ${way}: a double tap on the note gives nobody anything`);
  await settle(p, 550); const to = await p.mid(A('keep')); await p.hit(to); await settle(p, 80); eq([await box(p), (await out(p, '008')).length], [null, 20], `008 the note, then Apply, by ${way}: the next tap gives it to all`);
  await p.click('#awardAllBtn'); await settle(p, 550); await p.hit(await p.mid(A('keep'))); await p.waitForTimeout(290); await p.hit(await p.mid(A('keep'))); await settle(p, 80); eq([await box(p), (await out(p, '008')).length], [null, 40], `008 the note, then Apply, by ${way}: two quick taps are two answers`);
});

await browser.close(); server.close();
console.log(`${repeats} taps of the twenties lay under the last one within 400 ms and were made again`);
if (late) console.log(`${late} presses came at the limit itself and were not judged`);
console.log(`ask-tap: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
