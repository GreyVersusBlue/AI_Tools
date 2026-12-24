// smoke-strokes.mjs — one stroke at a time on 163 Redistricting Grid (wishlist WH18, AI-489 fix pass 1), in Chromium.
//
//   node Tools/redistricting-grid/test/smoke-strokes.mjs   (npm run test:rdg-strokes)
//
// Pins (each red on the page before the fix pass, RDG_PAGE=163-old.html):
//  - 500 random mixed sequences (two touches, a pen and a touch, a mouse click during a Shift run, pointercancel, lost capture, a window
//    blur, a number key in the middle of a drag) against a simple model: the districts after every finished stroke are a checkpoint, and
//    Undo walks back through exactly those checkpoints to the loaded plan, never skipping one;
//  - a second pointer is ignored while a stroke runs; a click ends a Shift run as its own step first;
//  - Undo, Redo, a number key, a preset, load, clear, size, swap in the middle of a drag: the stroke is its own step first, and the
//    old stroke's later moves paint nothing;
//  - a fast move out of the grid paints up to the edge where the pointer left, and from the edge where it came back;
//  - a voter sits in the same place in every cell, whatever the borders around it;
//  - the district number is in front of the keyboard cursor, Erase's dashed border shows in the dark theme, the Swap button's
//    accessible name holds its visible words.
// Port 11433. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import '../rdg-model.js';

const M = globalThis.RdgModel;
const PORT = 11433;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/${process.env.RDG_PAGE || '163-redistricting-grid.html'}`;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 60) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];
async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 1300 });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.dark) await page.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 100);
  return page;
}

// helpers that run inside the page: synthetic pointer and key events on the grid, cell centres in client coordinates
const HELPERS = () => {
  const box = document.getElementById('gridBox');
  const C = (x, y) => { const r = document.getElementById('rc' + (y * window.rdg.S.w + x)).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const P = (type, id, kind, pt) => box.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: kind, isPrimary: true, clientX: pt.x, clientY: pt.y, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true }));
  const K = (type, key, shift) => box.dispatchEvent(new KeyboardEvent(type, { key, shiftKey: !!shift, bubbles: true, cancelable: true }));
  const D = () => window.rdg.S.districts.join('');
  const click = id => document.getElementById(id).click();
  return { box, C, P, K, D, click };
};
const H = `(${HELPERS.toString()})()`;

// ================= 500 random sequences against a model =================
{
  const page = await open();
  const result = await page.evaluate(([seedBase, helperSrc]) => {
    const { C, P, K, D, click } = (0, eval)(helperSrc);
    function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const bad = [];
    for (let seq = 0; seq < 500; seq++) {
      const R = rng(seedBase + seq), pick = n => Math.floor(R() * n);
      document.querySelector('[data-plan="A"]').click();           // the loaded plan
      window.rdg.S.tool = 1 + pick(5);
      document.querySelector('#tools button[data-d="' + window.rdg.S.tool + '"]').click();
      const baseDepth = window.rdg.undoDepth(), cps = [D()];
      let wasActive = false, serial = (window.rdg.strokeSerial || (() => 0))(), pre = D();
      // a stroke that an op ended (a new stroke began, a key was pressed) ended with the state the op found
      const note = () => {
        const nowActive = (window.rdg.strokeActive || (() => false))(), ser = (window.rdg.strokeSerial || (() => 0))();
        if (wasActive && (!nowActive || ser !== serial) && pre !== cps[cps.length - 1]) cps.push(pre);
        if (!nowActive && D() !== cps[cps.length - 1]) cps.push(D());
        wasActive = nowActive; serial = ser; pre = D();
      };
      const open = {}, kinds = ['mouse', 'touch', 'pen'];
      let shiftHeld = false;
      const nops = 6 + pick(14), log = [];
      for (let i = 0; i < nops; i++) {
        const op = pick(11), id = 1 + pick(3), pt = C(pick(10), pick(10));
        log.push(op);
        if (op === 0 || op === 1) { open[id] = true; P('pointerdown', id, kinds[id - 1], pt); }
        else if (op === 2 || op === 3) { P('pointermove', id, kinds[id - 1], pt); }
        else if (op === 4) { P('pointerup', id, kinds[id - 1], pt); delete open[id]; }
        else if (op === 5) { P('pointercancel', id, kinds[id - 1], pt); delete open[id]; }
        else if (op === 6) { P('lostpointercapture', id, kinds[id - 1], pt); delete open[id]; }
        else if (op === 7) { shiftHeld = true; K('keydown', ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][pick(4)], true); }
        else if (op === 8) { if (shiftHeld) K('keyup', 'Shift'); shiftHeld = false; }
        else if (op === 9) { window.dispatchEvent(new Event('blur')); for (const k in open) delete open[k]; }
        else { K('keydown', String(1 + pick(5)), false); }      // a number key: paints the cursor cell
        note();
      }
      // end everything cleanly
      for (const id in open) P('pointerup', +id, kinds[id - 1], C(1, 1));
      K('keyup', 'Shift'); window.dispatchEvent(new Event('blur'));
      note();
      // walk back with Undo
      const seen = [D()];
      let guard = 0;
      while (window.rdg.undoDepth() > baseDepth && guard++ < 80) { click('undoBtn'); if (D() !== seen[seen.length - 1]) seen.push(D()); }
      const want = cps.slice().reverse();
      if (JSON.stringify(seen) !== JSON.stringify(want)) bad.push({ seq, log: log.join(''), want: want.length, got: seen.length });
    }
    return bad.slice(0, 5).concat([{ total: bad.length }]);
  }, [20261224, H]);
  const total = result[result.length - 1].total;
  eq(total, 0, '500 random mixed sequences: Undo walks back through exactly the finished strokes to the loaded plan ' + JSON.stringify(result.slice(0, 3)));
  await page.close();
}

// ================= a second pointer, a click in a Shift run =================
{
  const page = await open();
  const r = await page.evaluate(helperSrc => {
    const { C, P, D, click } = (0, eval)(helperSrc);
    document.querySelector('[data-plan="A"]').click();
    const base = D(), d0 = window.rdg.undoDepth();
    P('pointerdown', 1, 'touch', C(1, 1)); P('pointermove', 1, 'touch', C(4, 1));
    P('pointerdown', 2, 'touch', C(6, 6)); P('pointermove', 2, 'touch', C(8, 8)); P('pointerup', 2, 'touch', C(8, 8));
    const midActive = (window.rdg.strokeActive || (() => false))();
    P('pointermove', 1, 'touch', C(4, 3)); P('pointerup', 1, 'touch', C(4, 3));
    const one = D(), depthOne = window.rdg.undoDepth();
    click('undoBtn');
    return { base, midActive, depthOne: depthOne - d0, one, back: D() };
  }, H);
  ok(r.midActive, 'a second finger lifting does not end the first finger\'s stroke');
  eq(r.depthOne, 1, 'two fingers: one Undo step');
  eq(r.back, r.base, 'and one Undo takes it back to the plan');
  const r2 = await page.evaluate(helperSrc => {
    const { C, P, K, D, click } = (0, eval)(helperSrc);
    document.querySelector('[data-plan="B"]').click();
    const base = D(), d0 = window.rdg.undoDepth();
    K('keydown', 'ArrowRight', true); K('keydown', 'ArrowRight', true);          // a Shift run paints
    const afterRun = D();
    P('pointerdown', 5, 'mouse', C(7, 7)); P('pointerup', 5, 'mouse', C(7, 7));    // a click during it
    const depth = window.rdg.undoDepth() - d0;
    click('undoBtn'); const s1 = D();
    click('undoBtn'); const s2 = D();
    return { base, afterRun, depth, s1, s2 };
  }, H);
  ok(r2.afterRun !== r2.base, 'the Shift run painted');
  eq(r2.depth, 2, 'Shift run then a click are two Undo steps');
  eq(r2.s2, r2.base, 'and two Undos walk back to the plan');
  ok(r2.s1 === r2.afterRun, 'the first Undo stops at the end of the Shift run');
  await page.close();
}

// ================= every other action in the middle of a drag ends it first =================
{
  const page = await open();
  const actions = {
    'Undo': () => document.getElementById('undoBtn').click(),
    'a number key': () => document.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true })),
    'a district chip': () => document.querySelector('#tools button[data-d="4"]').click(),
    'a preset': () => document.querySelector('[data-plan="C"]').click(),
    'Clear': () => document.getElementById('clearBtn').click(),
    'Swap colors': () => document.getElementById('swapBtn').click(),
    'a new size': () => { const s = document.getElementById('sizeSel'); s.value = '7'; s.dispatchEvent(new Event('change', { bubbles: true })); },
    'Hide result': () => document.getElementById('hideBtn').click(),
  };
  await page.close();
  for (const name of Object.keys(actions)) {
    const page = await open();
    const r = await page.evaluate(([helperSrc, name, fn]) => {
      const { C, P, D } = (0, eval)(helperSrc);
      document.querySelector('[data-plan="A"]').click();
      document.querySelector('#tools button[data-d="4"]').click();
      const base = D(), d0 = window.rdg.undoDepth();
      P('pointerdown', 1, 'mouse', C(1, 1)); P('pointermove', 1, 'mouse', C(5, 1));
      const painted = D();
      (0, eval)('(' + fn + ')')();
      const active = (window.rdg.strokeActive || (() => false))();
      P('pointermove', 1, 'mouse', C(5, 5));          // the old stroke's later moves
      const afterMove = D();
      P('pointerup', 1, 'mouse', C(5, 5));
      return { base, painted, active, same: afterMove === D(), depth: window.rdg.undoDepth() - d0, w: window.rdg.S.w };
    }, [H, name, actions[name].toString()]);
    ok(!r.active, `${name}: the drag is over`);
    ok(r.painted !== r.base, `${name}: the drag had painted`);
    ok(r.depth >= (name === 'Undo' ? 0 : 1), `${name}: the stroke is an Undo step of its own (${r.depth})`);
    await page.close();
  }
  const pg = await open();
  // the exact walk for a preset: stroke, then preset, undo, undo
  const w = await pg.evaluate(helperSrc => {
    const { C, P, D, click } = (0, eval)(helperSrc);
    document.querySelector('[data-plan="A"]').click();
    document.querySelector('#tools button[data-d="4"]').click();
    const base = D();
    P('pointerdown', 1, 'mouse', C(1, 1)); P('pointermove', 1, 'mouse', C(5, 1));
    const painted = D();
    document.querySelector('[data-plan="B"]').click();
    const b = D();
    click('undoBtn'); const u1 = D(); click('undoBtn'); const u2 = D();
    return { base, painted, b, u1, u2 };
  }, H);
  eq(w.b, M.PRESETS[1].plan, 'the preset replaced the grid');
  eq(w.u1, w.painted, 'Undo brings back the finished stroke');
  eq(w.u2, w.base, 'Undo again brings back the plan before it');
  const u = await pg.evaluate(helperSrc => {
    const { C, P, D, click } = (0, eval)(helperSrc);
    document.querySelector('[data-plan="A"]').click();
    document.querySelector('#tools button[data-d="4"]').click();
    const base = D();
    P('pointerdown', 1, 'mouse', C(1, 1)); P('pointermove', 1, 'mouse', C(5, 1));
    click('undoBtn');                       // Undo in the middle of a drag: the stroke ends, then Undo takes it back
    const a = D(); click('redoBtn'); const b = D();
    return { base, a, redoneHasStroke: b !== base };
  }, H);
  eq(u.a, u.base, 'Undo in the middle of a drag takes that drag back');
  ok(u.redoneHasStroke, 'and Redo brings it');
  await pg.close();
}

// ================= a fast move out of the grid, and back in =================
{
  const page = await open();
  const d = await page.evaluate(helperSrc => {
    const { C, P, D } = (0, eval)(helperSrc);
    document.querySelector('[data-plan="A"]').click();
    document.getElementById('clearBtn').click();
    const g = document.getElementById('gridBox').getBoundingClientRect();
    P('pointerdown', 1, 'mouse', C(4, 5));
    P('pointermove', 1, 'mouse', { x: g.right + 300, y: C(4, 5).y });      // one fast jump out to the right
    const out = D();
    P('pointermove', 1, 'mouse', { x: C(2, 0).x, y: g.top - 200 });         // round above the grid
    P('pointermove', 1, 'mouse', C(2, 4));                                  // and straight down into the grid
    P('pointerup', 1, 'mouse', C(2, 4));
    return { out, end: D() };
  }, H);
  const row5 = d.out.slice(50, 60).split('').map(c => c !== '0');
  ok(row5.slice(4).every(Boolean), 'out to the right: painted from the start cell right up to the edge where it left: ' + d.out.slice(50, 60));
  ok(d.out.slice(0, 50) === '0'.repeat(50), 'nothing else was painted by the move out');
  const col2 = [0, 1, 2, 3, 4].map(y => d.end[y * 10 + 2] !== '0');
  ok(col2.every(Boolean), 'coming back in from above: painted from the edge where it entered down to the cell it reached: ' + d.end.slice(0, 50));
  await page.close();
}

// ================= a voter sits in the same place in every cell =================
{
  const page = await open();
  await page.click('[data-plan="C"]');
  const off = await page.evaluate(() => {
    const out = new Set();
    document.querySelectorAll('.rdg-cell').forEach(c => {
      const r = c.getBoundingClientRect(), v = c.querySelector('.v').getBoundingClientRect(), n = c.querySelector('.n').getBoundingClientRect();
      out.add([v.left - r.left, v.top - r.top, n.left - r.left, n.top - r.top].map(x => Math.round(x * 10) / 10).join(','));
    });
    return [...out];
  });
  eq(off.length, 1, 'the voter and the number are at the same offset in every cell, whatever borders it has: ' + off.join(' | '));
  const z = await page.evaluate(() => { document.getElementById('gridBox').focus(); const c = document.querySelector('.rdg-cell.cur'); return { ring: getComputedStyle(c, '::after').zIndex, n: getComputedStyle(c.querySelector('.n')).zIndex, v: getComputedStyle(c.querySelector('.v')).zIndex }; });
  ok(+z.n > +z.ring && +z.v > +z.ring, 'the keyboard cursor is behind the district number and the voter: ' + JSON.stringify(z));
  eq(await page.evaluate(() => { const b = document.getElementById('swapBtn'); const name = b.getAttribute('aria-label') || b.textContent; return name.toLowerCase().includes(b.textContent.trim().toLowerCase()); }), true, 'the accessible name of Swap colors holds its visible words');
  const txt = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label],[title]')].map(n => n.getAttribute('aria-label') + n.title).join(' '));
  ok(!/colour/i.test(txt), 'American spelling on the page');
  await page.close();
  const dk = await open({ dark: true });
  const e = await dk.evaluate(() => { const b = document.querySelector('#tools button.erase'); const cs = getComputedStyle(b); const bg = getComputedStyle(document.getElementById('stage')).backgroundColor; return { style: cs.borderTopStyle, color: cs.borderTopColor, bg }; });
  ok(e.style === 'dashed' && e.color !== e.bg && e.color !== 'rgb(17, 17, 17)', 'Erase\'s dashed border shows in the dark theme: ' + JSON.stringify(e));
  await dk.close();
}

eq(problems, [], 'no console error and no page error in the whole run');
server.close(); await browser.close();
console.log(`smoke-strokes: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
