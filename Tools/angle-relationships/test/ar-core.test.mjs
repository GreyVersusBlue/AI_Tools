// ar-core.test.mjs — AngleRel (Tools/angle-relationships/ar-core.js), the mathematics of 159 Angle Relationships Explorer
// (wishlist WM02, AI-459).
//
//   node Tools/angle-relationships/test/ar-core.test.mjs   (npm run test:ar-core)
//
// Pins (every expectation is computed HERE from geometry or arithmetic, not read back from the model):
//  - angles(theta) for theta 20 to 160 (every whole degree): eight angles, 1 to 179; the angles of each crossing add to 360 and
//    go round it; corresponding, alternate interior, alternate exterior and vertical pairs are equal; same-side interior and
//    linear pairs add to 180; and the picture's angle is the stated measure: span(i) runs from `from` to `to` and to - from is
//    angles(theta)[i], computed from two ray directions here;
//  - PAIRS: exactly the six kinds, each with exactly its members (4, 2, 2, 2, 4, 8 pairs, spelled out), every pair listed once;
//    pairsOf returns copies; relation(i, j) is symmetric for all 64 ordered pairs, names exactly the listed pairs, and is null
//    for a pair in no kind (1 and 6, and same-side EXTERIOR 1 and 8); no pair belongs to two kinds; at theta 90 everything still reads;
//  - the complementary and supplementary views, and the triangle (angle sum 180, the exterior angle is the sum of the two remote
//    interior angles at each vertex, clamping keeps every angle at least 20);
//  - makeSheet: the same seed gives the same sheet, a different seed a different one; over 2,000 seeds x 12 problems every x is a
//    whole number, every printed angle is 1 to 179, a is 1 to 9 and b is -30 to 40, the two expressions are never the same, every
//    kind appears, the printed equation holds at x and the key's angles are re-derived from the printed expressions (a, b and x) alone;
//    the x is the only solution (the collected coefficient is never 0) and the key's collected line is right.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../../../_shared/rng.js';
import '../ar-core.js';

const A = globalThis.AngleRel;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; if (failed < 40) console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- the eight angles ----
for (let t = 20; t <= 160; t++) {
  const m = A.angles(t);
  eq(Object.keys(m).join(','), '1,2,3,4,5,6,7,8', `eight angles at ${t}`);
  for (let i = 1; i <= 8; i++) ok(Number.isInteger(m[i]) && m[i] >= 1 && m[i] <= 179, `angle ${i} at ${t} is a whole number 1 to 179`);
  ok(m[1] + m[2] + m[3] + m[4] === 360 && m[5] + m[6] + m[7] + m[8] === 360, `each crossing adds to 360 at ${t}`);
  ok(m[2] === t, `angle 2 is theta at ${t}`);
  for (const k of A.PAIRS) {
    for (const [i, j] of k.pairs) {
      if (k.rule === 'equal') ok(m[i] === m[j], `${k.id} ${i},${j} equal at ${t}`);
      else ok(m[i] + m[j] === 180, `${k.id} ${i},${j} add to 180 at ${t}`);
    }
  }
  // the picture: each angle's rays, from the geometry of two directions
  for (let i = 1; i <= 8; i++) {
    const s = A.span(i, t);
    ok(s.to - s.from === m[i], `span ${i} at ${t} measures ${m[i]}`);
    ok(s.mid === (s.from + s.to) / 2, `mid of ${i} at ${t}`);
    ok(s.at === (i <= 4 ? 'top' : 'bottom'), `crossing of ${i}`);
    // the rays: one is a line direction (0 or 180, mod 360), the other the transversal (t or t + 180, mod 360)
    const mod = d => ((d % 360) + 360) % 360;
    const dirs = [mod(s.from), mod(s.to)].sort((a, b) => a - b);
    const lineDir = d => d === 0 || d === 180, transDir = d => d === t || d === t + 180;
    ok((lineDir(dirs[0]) && transDir(dirs[1])) || (lineDir(dirs[1]) && transDir(dirs[0])), `span ${i} at ${t} is bounded by a line and the transversal (${dirs})`);
  }
  // the numbering: 1-4 clockwise from the upper left (mid directions go 1: upper left, 2: upper right, 3: lower right, 4: lower left)
  const quad = i => { const d = ((A.span(i, t).mid % 360) + 360) % 360; return d > 0 && d < 180 ? (d > 90 ? 'UL' : 'UR') : (d > 270 ? 'LR' : 'LL'); };
  void quad;
}
// the numbering at 90: UL 1, UR 2, LR 3, LL 4, then 5 to 8 the same
{
  const where = i => { const d = ((A.span(i, 90).mid % 360) + 360) % 360; return d < 90 ? 'UR' : d < 180 ? 'UL' : d < 270 ? 'LL' : 'LR'; };
  eq([1, 2, 3, 4, 5, 6, 7, 8].map(where), ['UL', 'UR', 'LR', 'LL', 'UL', 'UR', 'LR', 'LL'], 'textbook numbering, clockwise from the upper left, 1-4 top, 5-8 bottom');
  eq(A.angles(90), { 1: 90, 2: 90, 3: 90, 4: 90, 5: 90, 6: 90, 7: 90, 8: 90 }, 'at 90 every angle is 90');
  eq(A.angles(10), A.angles(20), 'theta below 20 is clamped');
  eq(A.angles(500), A.angles(160), 'theta above 160 is clamped');
  eq(A.angles(NaN), A.angles(60), 'junk theta falls back to 60');
  eq(A.normalizeTheta(60.4), 60, 'theta is a whole number');
}

// ---- the six pair kinds, spelled out ----
const WANT = {
  'corresponding': { rule: 'equal', pairs: [[1, 5], [2, 6], [3, 7], [4, 8]] },
  'alternate-interior': { rule: 'equal', pairs: [[3, 5], [4, 6]] },
  'alternate-exterior': { rule: 'equal', pairs: [[1, 7], [2, 8]] },
  'same-side-interior': { rule: 'supplementary', pairs: [[3, 6], [4, 5]] },
  'vertical': { rule: 'equal', pairs: [[1, 3], [2, 4], [5, 7], [6, 8]] },
  'linear-pair': { rule: 'supplementary', pairs: [[1, 2], [2, 3], [3, 4], [1, 4], [5, 6], [6, 7], [7, 8], [5, 8]] }
};
eq(A.PAIRS.map(p => p.id), Object.keys(WANT), 'six kinds, in order');
eq(A.PAIRS.map(p => p.pairs.length), [4, 2, 2, 2, 4, 8], 'pair counts: corresponding 4, alternate interior 2, alternate exterior 2, same-side interior 2, vertical 4, linear pair 8');
for (const id of Object.keys(WANT)) {
  eq(A.pairsOf(id).map(p => p.slice().sort((a, b) => a - b)), WANT[id].pairs, `${id} members`);
  eq(A.ruleOf(id), WANT[id].rule, `${id} rule`);
}
eq(A.pairsOf('nope'), [], 'unknown kind has no pairs');
{ const c = A.pairsOf('vertical'); c[0][0] = 99; eq(A.pairsOf('vertical')[0], [1, 3], 'pairsOf returns copies'); }
eq([A.ruleWords('vertical'), A.ruleWords('linear-pair')], ['equal', 'add to 180°'], 'rule words');
eq(A.nameOf('same-side-interior'), 'Same-side interior angles', 'names');
{
  const seen = new Map();
  for (const k of A.PAIRS) for (const p of k.pairs) { const key = p.slice().sort((a, b) => a - b).join(','); ok(!seen.has(key), `pair ${key} is in only one kind`); seen.set(key, k.id); }
  eq(seen.size, 22, '22 distinct pairs in all');
  for (let i = 1; i <= 8; i++) for (let j = 1; j <= 8; j++) {
    const r = A.relation(i, j), back = A.relation(j, i);
    eq(r, back, `relation(${i},${j}) is symmetric`);
    const key = [i, j].sort((a, b) => a - b).join(',');
    eq(r, i === j ? null : (seen.get(key) || null), `relation(${i},${j})`);
  }
  eq([A.relation(1, 6), A.relation(1, 8), A.relation(2, 7), A.relation(3, 3)], [null, null, null, null], 'same-side exterior, unrelated and equal indices are null');
  eq([A.relation(3, 5), A.relation(5, 3), A.relation(1, 5), A.relation(2, 1)], ['alternate-interior', 'alternate-interior', 'corresponding', 'linear-pair'], 'sample relations');
}
// at 90 each caption reads
{
  eq(A.pairWords('alternate-interior', [3, 5], 90), '∠3 = ∠5: 90° = 90°', 'equal pair at 90');
  eq(A.pairWords('same-side-interior', [3, 6], 90), '∠3 + ∠6 = 180°: 90° + 90° = 180°', 'supplementary pair at 90');
  eq(A.pairWords('same-side-interior', [4, 5], 135), '∠4 + ∠5 = 180°: 135° + 45° = 180°', 'supplementary pair at 135');
  eq(A.pairWords('corresponding', [1, 5], 35), '∠1 = ∠5: 145° = 145°', 'equal pair at 35');
}

// ---- the other two tabs ----
{
  eq(A.addView({ kind: 'complementary', x: 35 }), { kind: 'complementary', x: 35, y: 55, total: 90, words: '35° + 55° = 90°' }, 'complementary 35');
  eq(A.addView({ kind: 'supplementary', x: 120 }).y, 60, 'supplementary 120');
  eq(A.normalizeAdd({ kind: 'complementary', x: 120 }).x, 85, 'complementary x is at most 85');
  eq(A.normalizeAdd({ kind: 'supplementary', x: 0 }).x, 5, 'supplementary x is at least 5');
  eq(A.normalizeAdd({ kind: 'supplementary', x: 999 }).x, 175, 'supplementary x is at most 175');
  eq(A.normalizeAdd({ kind: 'x', x: 'z' }), { kind: 'complementary', x: 35 }, 'junk add');
  for (let x = 5; x <= 85; x++) { const v = A.addView({ kind: 'complementary', x }); ok(v.x === x && v.x + v.y === 90 && v.y >= 5, `complement ${x}`); }
  for (let x = 5; x <= 175; x++) { const v = A.addView({ kind: 'supplementary', x }); ok(v.x === x && v.x + v.y === 180 && v.y >= 5, `supplement ${x}`); }
}
{
  for (let a = 20; a <= 140; a++) for (let b = 20; b <= 140; b++) {
    const t = A.normalizeTriangle({ A: a, B: b, exterior: 'B' }, 'B'), t2 = A.normalizeTriangle({ A: a, B: b, exterior: 'B' }, 'A');
    for (const n of [t, t2]) ok(n.A >= 20 && n.B >= 20 && n.A + n.B <= 160 && n.A <= 140 && n.B <= 140, `triangle ${a},${b} normalized`);
    if (a + b <= 160) { eq(t, { A: a, B: b, exterior: 'B' }, `legal triangle ${a},${b} unchanged`); }
  }
  for (const ex of ['A', 'B', 'C']) for (let a = 20; a <= 140; a += 5) for (let b = 20; b <= 160 - a; b += 5) {
    const v = A.triangleView({ A: a, B: b, exterior: ex });
    ok(v.A + v.B + v.C === 180 && v.C >= 20, `angle sum ${a},${b}`);
    const ang = { A: v.A, B: v.B, C: v.C };
    ok(v.ext === 180 - ang[ex], `exterior at ${ex} is 180 minus the interior angle`);
    ok(v.ext === ang[v.remote[0]] + ang[v.remote[1]], `exterior at ${ex} = the two remote interior angles (${a},${b})`);
    ok(!v.remote.includes(ex) && v.remote.length === 2, 'remote angles are the other two');
  }
  eq(A.triangleView({ A: 50, B: 60, exterior: 'B' }).extWords, '120° = 50° + 70°', 'exterior at B words');
  eq(A.triangleView({ A: 50, B: 60 }).sumWords, '50° + 60° + 70° = 180°', 'sum words');
  eq(A.normalizeTriangle({ A: 140, B: 100 }, 'A'), { A: 60, B: 100, exterior: 'B' }, 'moving A is held to 160 - B');
  eq(A.normalizeTriangle({ A: 100, B: 140 }, 'B'), { A: 100, B: 60, exterior: 'B' }, 'moving B is held to 160 - A');
}

// ---- the worksheet ----
const PARSE_X = /^(\d?)x(?: ([+−]) (\d+))?$/;
function parse(text) {
  // the printed expression "3x + 10", "x − 5", "7x" back to { a, b }
  const m = PARSE_X.exec(text);
  if (!m) return null;
  return { a: m[1] === '' ? 1 : Number(m[1]), b: m[2] ? (m[2] === '−' ? -1 : 1) * Number(m[3]) : 0 };
}
{
  const a = A.makeSheet({ seed: 7, count: 8 }), b = A.makeSheet({ seed: 7, count: 8 }), c = A.makeSheet({ seed: 8, count: 8 });
  eq(a, b, 'the same seed gives the same sheet');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'a different seed gives a different sheet');
  eq(a.problems.length, 8, 'eight problems');
  eq(A.makeSheet({ seed: 1, count: 99 }).problems.length, 12, 'count capped at 12');
  eq(A.makeSheet({ seed: 1, count: 0 }).problems.length, 1, 'count at least 1');
  eq(A.makeSheet({ seed: 1, count: 12, kinds: 'pairs' }).problems.map(p => p.kind).filter(k => !A.KIND_IDS.includes(k)), [], 'kinds: pairs only');
  eq(A.makeSheet({ seed: 1, count: 12, kinds: 'other' }).problems.map(p => p.kind).filter(k => A.KIND_IDS.includes(k)), [], 'kinds: other only');
  let n = 0, hadKinds = new Set();
  const DEGREE = '°';
  for (let seed = 1; seed <= 2000; seed++) {
    const sh = A.makeSheet({ seed, count: 12 });
    sh.problems.forEach(p => {
      n++; hadKinds.add(p.kind);
      const x = p.x;
      ok(Number.isInteger(x) && x >= 2 && x <= 30, `x whole (${seed}/${p.n})`);
      // read the expressions back out of the printed sentence, not out of p.exprs
      let printed = [...p.sentence.matchAll(/\(([^()]*x[^()]*)\)\u2060?°/g)].map(m => parse(m[1].replace(/\u00a0/g, ' ')));
      if (p.kind === 'exterior' && printed.length === 3) printed = [printed[1], printed[2], printed[0]];   // the sentence names the exterior angle first
      ok(printed.length === p.exprs.length && printed.every(Boolean), `sentence prints ${p.exprs.length} expressions (${seed}/${p.n}): ${p.sentence}`);
      if (printed.length !== p.exprs.length || !printed.every(Boolean)) return;
      eq(printed, p.exprs.map(e => ({ a: e.a, b: e.b })), `sentence matches the expressions (${seed}/${p.n})`);
      const vals = printed.map(e => e.a * x + e.b);
      printed.forEach((e, i) => {
        ok(e.a >= 1 && e.a <= 9 && e.b >= -30 && e.b <= 40, `a, b in range (${seed}/${p.n})`);
        ok(vals[i] >= 1 && vals[i] <= 179, `angle ${vals[i]} in 1-179 (${seed}/${p.n})`);
      });
      eq(p.values, vals, `key angles re-derived (${seed}/${p.n})`);
      {
        const d = vals.map(v => v + DEGREE);
        const want = p.kind === 'exterior' ? `x = ${x}; remote interior angles ${d[0]} and ${d[1]}; exterior angle ${d[2]}` : p.kind === 'triangle' ? `x = ${x}; angles ${d[0]}, ${d[1]} and ${d[2]}` : `x = ${x}; angles ${d.join(' and ')}`;
        ok(p.answerText === want, `answer text (${seed}/${p.n}): ${p.answerText}`);
      }
      ok(!/\)°/.test(p.sentence) && !/\([^()]* [^()]*\)/.test(p.sentence) && /\)\u2060°/.test(p.sentence), `no line break between an expression and its degree sign (${seed}/${p.n})`);
      // never both expressions the same
      for (let i = 0; i < printed.length; i++) for (let j = i + 1; j < printed.length; j++) ok(!(printed[i].a === printed[j].a && printed[i].b === printed[j].b), `expressions ${i},${j} differ (${seed}/${p.n})`);
      // the relation holds at x, from the printed expressions
      if (A.KIND_IDS.includes(p.kind)) {
        if (A.ruleOf(p.kind) === 'equal') ok(vals[0] === vals[1], `equal kind (${seed}/${p.n})`); else ok(vals[0] + vals[1] === 180, `supplementary kind (${seed}/${p.n})`);
        ok(vals[0] !== 90 && vals[1] !== 90, `no 90 (${seed}/${p.n})`);
        ok(p.pair && A.relation(p.pair[0], p.pair[1]) === p.kind, `the figure's pair is of the kind (${seed}/${p.n})`);
        ok(!A.DRAW_THETAS.includes(90) && A.DRAW_THETAS.includes(p.drawTheta), `figure angle is a stock one (${seed}/${p.n})`);
      } else if (p.kind === 'complementary') ok(vals[0] + vals[1] === 90, `complementary (${seed}/${p.n})`);
      else if (p.kind === 'supplementary') ok(vals[0] + vals[1] === 180, `supplementary (${seed}/${p.n})`);
      else if (p.kind === 'triangle') ok(vals[0] + vals[1] + vals[2] === 180, `triangle sum (${seed}/${p.n})`);
      else ok(vals[2] === vals[0] + vals[1], `exterior = the two remote (${seed}/${p.n})`);
      // the one-line collected form is right and x is its only solution
      const col = A.collect({ ...p, exprs: printed });
      ok(col.k !== 0 && col.k * x === col.c, `collected ${col.k}x = ${col.c} at x = ${x} (${seed}/${p.n})`);
      ok(p.working.length === 3 && p.working[1] === (col.k === 1 ? 'x = ' + A.num(col.c) : (col.k === -1 ? '−x' : A.num(col.k) + 'x') + ' = ' + A.num(col.c) + ', so x = ' + x), `working line (${seed}/${p.n}): ${p.working[1]}`);
      ok(p.working[2].split('; ').every((s, i) => s.endsWith('= ' + vals[i] + DEGREE)), `working angles (${seed}/${p.n})`);
      ok(/[a-z]/i.test(p.sentence) && !/undefined|NaN/.test(p.sentence + p.working.join('')), `no junk (${seed}/${p.n})`);
    });
  }
  eq([...hadKinds].sort(), [...A.KINDS].sort(), 'every kind appears across the seeds');
  console.log(`  (${n} problems checked)`);
}
eq([A.parallelWords('corresponding'), A.parallelWords('same-side-interior'), A.parallelWords('vertical'), A.parallelWords('linear-pair'), A.needsParallel('alternate-exterior'), A.needsParallel('vertical')], ['Parallel lines: corresponding angles are equal', 'Parallel lines: same-side interior angles add to 180°', 'Parallel or not: vertical angles are equal', 'Parallel or not: a linear pair adds to 180°', true, false], 'which facts need parallel lines');
eq([A.exprText({ a: 3, b: 10 }), A.exprText({ a: 1, b: -5 }), A.exprText({ a: 7, b: 0 }), A.degText({ a: 5, b: -20 })], ['3x + 10', 'x − 5', '7x', '(5x − 20)°'], 'expression text');

console.log(`ar-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
