// pa-core.test.mjs — AngleKit, the pure side of 125 Projector Protractor & Angle Maker (M23).
//
//   node Tools/protractor-angle-maker/test/pa-core.test.mjs   (npm run test:protractor-angle-maker-core)
//
// Pins the spec's numbers (rays at 0 and 65 measure 65; 20 and 160 measure 140; 350 and 10 measure 20 across
// the wrap; 90 apart is 90; the order of the rays does not matter), the ranges of makeAngle (acute 10-80 and
// obtuse 100-170 in steps of 5, right 90, any 10-170), 5,000 random angles and orientations measured back
// from their own rays (by direction and by point), the protractor readings, the same seed giving the same
// sheet, and the sheet's layout: every item inside the printable area, none overlapping, none split.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../pa-core.js');
const K = globalThis.AngleKit;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; } else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pt = (deg, len = 100) => ({ x: len * Math.cos(deg * Math.PI / 180), y: len * Math.sin(deg * Math.PI / 180) });
const V = { x: 0, y: 0 };

/* measure */
eq(K.measure(V, pt(0), pt(65)), 65, '0 and 65 measure 65');
eq(K.measure(V, pt(20), pt(160)), 140, '20 and 160 measure 140');
eq(K.measure(V, pt(350), pt(10)), 20, '350 and 10 measure 20 across the wrap');
eq(K.measure(V, pt(0), pt(90)), 90, '90 apart is 90');
eq(K.measure(V, pt(65), pt(0)), 65, 'reversed ray order, same value');
eq(K.measure(V, pt(10), pt(350)), 20, 'reversed across the wrap, same value');
eq(K.measure(V, pt(0), pt(180)), 180, 'a straight angle is 180');
eq(K.measure(V, pt(45), pt(45)), 0, 'the same ray is 0');
eq(K.measure({ x: 40, y: -20 }, { x: 140, y: -20 }, { x: 40, y: 80 }), 90, 'a vertex that is not the origin');
eq(K.measure(V, pt(0), pt(65.4)), 65, 'rounds to a whole degree (down)');
eq(K.measure(V, pt(0), pt(65.6)), 66, 'rounds to a whole degree (up)');
eq(K.measure.dirs(350, 10), 20, 'measure.dirs wraps');
eq(K.measure.dirs(-10, 370), 20, 'measure.dirs takes any direction, even past 360 or below 0');
eq(K.measure.dirs(0, 180), 180, 'measure.dirs straight');

/* snap and norm */
eq(K.snap(64, 5), 65, 'snap 64 to 5 is 65');
eq(K.snap(62, 5), 60, 'snap 62 to 5 is 60');
eq(K.snap(64.4, 1), 64, 'snap to 1');
eq(K.snap(37, 0), 37, 'a step of 0 is treated as 1');
eq([K.norm360(-10), K.norm360(370), K.norm360(360), K.norm360(0)], [350, 10, 0, 0], 'norm360');

/* makeAngle ranges */
{
  const rng = K.mulberry32(11);
  const seen = { acute: new Set(), obtuse: new Set(), right: new Set(), any: new Set() };
  for (let i = 0; i < 4000; i++) {
    for (const t of ['acute', 'right', 'obtuse', 'any']) {
      const a = K.makeAngle(t, rng);
      seen[t].add(a.deg);
      ok(Number.isInteger(a.start) && a.start >= 0 && a.start <= 359, `${t}: start 0-359 (${a.start})`);
      if (t === 'acute') ok(a.deg >= 10 && a.deg <= 80 && a.deg % 5 === 0, `acute 10-80 by 5 (${a.deg})`);
      if (t === 'obtuse') ok(a.deg >= 100 && a.deg <= 170 && a.deg % 5 === 0, `obtuse 100-170 by 5 (${a.deg})`);
      if (t === 'right') ok(a.deg === 90, `right is 90 (${a.deg})`);
      if (t === 'any') ok(Number.isInteger(a.deg) && a.deg >= 10 && a.deg <= 170, `any 10-170 (${a.deg})`);
    }
  }
  eq([seen.acute.size, seen.obtuse.size, seen.right.size], [15, 15, 1], 'every acute (15) and obtuse (15) value turns up, and right once');
  ok(seen.any.size > 150, `any covers most whole degrees 10-170 (${seen.any.size} of 161)`);
  eq(K.makeAngle('nonsense', K.mulberry32(3)).deg >= 10, true, 'an unknown type is "any"');
}

/* 5,000 random angles and orientations: measure() of the generated rays is the angle */
{
  const rng = K.mulberry32(2026);
  let bad = 0, badDir = 0;
  for (let i = 0; i < 5000; i++) {
    const a = K.makeAngle(['acute', 'right', 'obtuse', 'any'][i % 4], rng);
    const r = K.rays(a);
    if (K.measure(V, pt(r.a, 137), pt(r.b, 211)) !== a.deg) bad++;
    if (K.measure.dirs(r.a, r.b) !== a.deg) badDir++;
    ok(r.a >= 0 && r.a < 360 && r.b >= 0 && r.b < 360, 'ray directions are in [0, 360)');
  }
  eq(bad, 0, 'measure() of the rays of 5,000 angles (points) equals the angle');
  eq(badDir, 0, 'measure.dirs() of the rays of 5,000 angles equals the angle');
}

/* the protractor */
eq(K.protractorReading(0, 65), { outer: 65, inner: 115, on: true }, 'baseline east, ray at 65');
eq(K.protractorReading(0, 0), { outer: 0, inner: 180, on: true }, 'ray on the baseline at the 0 end');
eq(K.protractorReading(0, 180), { outer: 180, inner: 0, on: true }, 'ray along the baseline at the 180 end');
eq(K.protractorReading(0, 200), { outer: null, inner: null, on: false }, 'a ray under the baseline is off the scale');
eq(K.protractorReading(30, 95), { outer: 65, inner: 115, on: true }, 'a turned protractor');
eq(K.protractorReading(350, 10), { outer: 20, inner: 160, on: true }, 'a turned protractor across the wrap');
eq(K.protractorReading(90, 90), { outer: 0, inner: 180, on: true }, 'ray on the baseline at the 0 end, turned');
eq(K.protractorReading(0, 90.4).outer, 90, 'rounds to a whole degree');
{
  /* lay the protractor on the first ray (rot = ray a): the outer scale then reads the angle for a ccw angle, the inner for a cw one */
  const rng = K.mulberry32(5);
  let bad = 0;
  for (let i = 0; i < 2000; i++) {
    const a = K.makeAngle('any', rng), r = K.rays(a);
    const rd = K.protractorReading(a.cw ? r.b : r.a, a.cw ? r.a : r.b);
    if (rd.outer !== a.deg || rd.inner !== 180 - a.deg) bad++;
  }
  eq(bad, 0, 'with the baseline on the first ray the scales read the angle and its supplement');
}

/* sheets */
{
  const a = K.makeSheet({ seed: 42, nMeasure: 6, nDraw: 5, kinds: ['acute', 'obtuse'] });
  const b = K.makeSheet({ seed: 42, nMeasure: 6, nDraw: 5, kinds: ['acute', 'obtuse'] });
  eq(a, b, 'the same seed gives the same sheet');
  ok(JSON.stringify(a) !== JSON.stringify(K.makeSheet({ seed: 43, nMeasure: 6, nDraw: 5, kinds: ['acute', 'obtuse'] })), 'another seed gives another sheet');
  eq([a.measure.length, a.draw.length], [6, 5], 'the counts asked for');
  ok(a.measure.every(x => x.deg !== 90) && a.draw.every(d => d !== 90), 'no right angle when only acute and obtuse are asked for');
  eq(K.makeSheet({ seed: 'abc', nMeasure: 2, nDraw: 99 }).measure.length, 4, 'measure count is clamped to 4-8');
  eq(K.makeSheet({ seed: 'abc', nMeasure: 2, nDraw: 99 }).draw.length, 8, 'draw count is clamped to 4-8');
  eq(K.makeSheet({ seed: 'abc', kinds: ['bogus'] }).measure.length, 6, 'bad kinds fall back to all three');
  eq(K.makeSheet({ seed: 'abc' }), K.makeSheet({ seed: 'abc' }), 'a string seed is repeatable');
  for (const s of [1, 2, 3, 4, 5]) {
    const sh = K.makeSheet({ seed: s, nMeasure: 8, nDraw: 8 });
    eq(new Set(sh.measure.map(x => x.deg)).size, 8, `seed ${s}: eight different measures`);
  }
}

/* layout: everything inside the printable area, nothing overlapping, headings never alone at the foot */
for (const paper of ['letter', 'a4']) {
  let worst = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const nM = 4 + (seed % 5), nD = 4 + ((seed >> 1) % 5);
    const sh = K.makeSheet({ seed, nMeasure: nM, nDraw: nD });
    const L = K.layoutSheet(sh, paper);
    const all = L.pages.flatMap(p => p.placed.map(q => q.item));
    eq(all.filter(i => i.kind === 'measure').length, nM, `${paper} seed ${seed}: every measure item is placed once`);
    eq(all.filter(i => i.kind === 'draw').length, nD, `${paper} seed ${seed}: every draw item is placed once`);
    worst = Math.max(worst, L.pages.length);
    L.pages.forEach((p, pi) => {
      p.placed.forEach((q, qi) => {
        const { x, y, item } = q;
        if (!(x >= -1e-9 && y >= -1e-9 && x + item.w <= L.W + 1e-9 && y + item.h <= L.H - L.foot + 1e-9)) ok(false, `${paper} seed ${seed} page ${pi}: ${item.kind} ${item.n || ''} is inside the printable area`);
        for (let k = qi + 1; k < p.placed.length; k++) {
          const o = p.placed[k];
          if (x < o.x + o.item.w - 1e-9 && o.x < x + item.w - 1e-9 && y < o.y + o.item.h - 1e-9 && o.y < y + item.h - 1e-9) ok(false, `${paper} seed ${seed} page ${pi}: two items overlap`);
        }
      });
      const last = p.placed[p.placed.length - 1];
      if (last && last.item.kind === 'head') ok(false, `${paper} seed ${seed} page ${pi}: a heading is the last thing on a page`);
    });
    /* the ray box really holds both ray tips at 2.5 in */
    sh.measure.forEach(a => { const b = K.bbox(a, K.RAY_IN); ok(b.w <= 5.0 + 1e-9 && b.h <= 2.6 + 1e-9, `${paper} seed ${seed}: a measure item's box is within 5.0 x 2.6 in (${b.w.toFixed(2)} x ${b.h.toFixed(2)})`); });
  }
  ok(worst <= 4, `${paper}: eight and eight angles take at most four pages (worst ${worst})`);
}

/* a draw item's rays stay inside its own box, at every whole angle 0-180 (AI-196b). The old layout (vertex 1.0 in
   from the item's left edge, answer ray 2.1 in, items 3.5 in wide) is kept below as a mutant: this check must
   find it wrong, or it is not checking anything. */
const OLD = it => { const r = it.deg * Math.PI / 180; return { vx: 1.0, vy: it.h - 0.4, baseEnd: { x: 1.0 + 2.3, y: it.h - 0.4 }, ansEnd: { x: 1.0 + 2.1 * Math.cos(r), y: it.h - 0.4 - 2.1 * Math.sin(r) }, label: { x: 0.05, base: 0.24, size: 0.18, x1: 0.05 + 0.108 * 13, y0: 0.06, y1: 0.29 } }; };
function drawProblems(geom, mk) {
  const bad = [];
  for (const paper of ['letter', 'a4']) {
    const W = K.PAPERS[paper].w - 2 * K.MARGIN_IN;
    for (let deg = 0; deg <= 180; deg++) {
      const it = mk(paper, deg), g = geom(it), E = 1e-9;
      for (const [name, p] of [['answer ray', g.ansEnd], ['baseline', g.baseEnd]]) {
        if (!(p.x >= -E && p.x <= it.w + E && p.y >= -E && p.y <= it.h + E)) bad.push(`${paper} ${deg}: ${name} ends outside its item (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) in ${it.w.toFixed(2)} x ${it.h}`);
      }
      /* the answer ray, a segment from the vertex, does not cross the label's box */
      const L = g.label;
      for (let t = 0; t <= 1; t += 0.01) {
        const x = g.vx + (g.ansEnd.x - g.vx) * t, y = g.vy + (g.ansEnd.y - g.vy) * t;
        if (x >= L.x && x <= L.x1 && y >= L.y0 && y <= L.y1) { bad.push(`${paper} ${deg}: the answer ray runs through the label`); break; }
      }
      if (2 * (it.w) > 2 * W + 1e-9) bad.push(`${paper}: two items do not fit a row`);
    }
  }
  return bad;
}
const mkNew = (paper, deg) => { const L = K.layoutSheet({ seed: '1', measure: [], draw: [deg] }, paper); return L.pages[0].placed.find(q => q.item.kind === 'draw').item; };
eq(drawProblems(K.drawGeometry, mkNew), [], 'a draw item\'s baseline and answer ray stay in its box, and clear of its label, at every whole angle 0-180, on both papers');
const oldProblems = drawProblems(OLD, (paper, deg) => ({ kind: 'draw', n: 1, deg, w: 3.5, h: 2.6 }));
ok(oldProblems.length > 20 && oldProblems.some(m => /140: answer ray ends outside/.test(m)) && oldProblems.some(m => /\b90: the answer ray runs through the label/.test(m)), `the check finds the old layout wrong (${oldProblems.length} problems, e.g. ${oldProblems[0]})`);
ok(K.DRAW_ANS_IN < K.DRAW_BASE_IN && K.DRAW_BASE_IN <= 1.79, 'the draw rays are shorter than half of the narrowest (A4) item');
console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
