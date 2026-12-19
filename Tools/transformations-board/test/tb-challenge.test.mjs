// tb-challenge.test.mjs — the "Map A onto B" challenge of 138 Transformations Board (wishlist WM14), the pure side.
//
//   node Tools/transformations-board/test/tb-challenge.test.mjs   (npm run test:transformations-board-challenge)
//
// Over 2,000 seeds, with and without { similar: true }:
//   - every target vertex is a whole number on the −10..10 grid, and so is every stage on the way;
//   - matches(compose(hidden ops, figure), target) holds, and the target is not the figure itself;
//   - the target is re-derived here by TEXTBOOK FORMULAS on plain numbers (no TransBoard call): the sequence really
//     maps A onto B;
//   - a different valid sequence also matches (a reflection written twice, a 180° turn as two reflections, a
//     translation split in two, an extra turn of 360°), and a wrong one does not (letters out of order, one vertex off);
//   - kindOf: no dilation means 'congruent', a dilation with |k| ≠ 1 means 'similar'; relation() agrees with the sides;
//   - the same seed is the same challenge; every figure and every kind of move are reached;
//   - mutants of matches / kindOf / the challenge are each caught.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../tb-core.js');
const K = globalThis.TransBoard;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const num = (r) => r.n / r.d;
const xy = (poly) => poly.map(p => [num(p.x), num(p.y)]);

/* the textbook formulas on [x, y] numbers: no TransBoard in sight (every number here is a dyadic fraction, exact in a double) */
function textbook(op, [x, y]) {
  if (op.kind === 'translate') return [x + num(op.dx), y + num(op.dy)];
  if (op.kind === 'dilate') { const [cx, cy] = [num(op.centre.x), num(op.centre.y)], k = num(op.k); return [cx + k * (x - cx), cy + k * (y - cy)]; }
  if (op.kind === 'reflect') {
    switch (op.axis) {
      case 'x': return [x, -y];
      case 'y': return [-x, y];
      case 'y=x': return [y, x];
      case 'y=-x': return [-y, -x];
      case 'x=a': return [2 * num(op.value) - x, y];
      case 'y=b': return [x, 2 * num(op.value) - y];
    }
  }
  if (op.kind === 'rotate') {
    const cx = num(op.centre.x), cy = num(op.centre.y), u = x - cx, v = y - cy;
    const ccw = op.dir === 'cw' ? (360 - op.deg) % 360 : op.deg;
    if (ccw === 90) return [cx - v, cy + u];
    if (ccw === 180) return [cx - u, cy - v];
    if (ccw === 270) return [cx + v, cy - u];
  }
  throw new Error('unknown op');
}
const sameXY = (a, b) => a.length === b.length && a.every((p, i) => p[0] === b[i][0] && p[1] === b[i][1]);
const onGridXY = (poly) => poly.every(p => p.every(v => Number.isInteger(v) && Math.abs(v) <= 10));

const FIG = (ch) => ch.figure;
const N = 2000;
const bad = { grid: [], hidden: [], notFig: [], book: [], kind: [], rel: [], count: [], dil: [], alt: [], neg: [] };
const seen = { fig: new Set(), kinds: new Set(), n: new Set(), axis: new Set(), deg: new Set(), k: new Set() };

for (const similar of [false, true]) {
  for (let seed = 1; seed <= N; seed++) {
    const ch = K.challenge(seed, { similar });
    const fig = FIG(ch), ops = ch.ops;
    seen.fig.add(ch.name + JSON.stringify(xy(fig)));
    seen.n.add(ops.length + (similar ? 's' : ''));
    ops.forEach(op => {
      seen.kinds.add(op.kind);
      if (op.kind === 'reflect') seen.axis.add(op.axis);
      if (op.kind === 'rotate') seen.deg.add(op.deg + op.dir);
      if (op.kind === 'dilate') seen.k.add(K.format(op.k, 'fraction'));
    });
    /* the stages are on the grid, whole numbers */
    const st = K.stages(ops, fig);
    if (!st.every(s => s.every(p => K.isInteger(p.x) && K.isInteger(p.y) && Math.abs(num(p.x)) <= 10 && Math.abs(num(p.y)) <= 10))) bad.grid.push([seed, similar]);
    if (!K.matches(K.compose(ops, fig), ch.target)) bad.hidden.push([seed, similar]);
    if (K.matches(fig, ch.target)) bad.notFig.push([seed, similar]);
    /* textbook re-derivation */
    let cur = xy(fig);
    for (const op of ops) cur = cur.map(p => textbook(op, p));
    if (!sameXY(cur, xy(ch.target)) || !onGridXY(cur)) bad.book.push([seed, similar]);
    /* size of the chain, the number of moves and the dilation */
    if (ops.length < 1 || ops.length > 3) bad.count.push([seed, similar]);
    const dils = ops.filter(o => o.kind === 'dilate').length;
    if (similar ? dils !== 1 : dils !== 0) bad.dil.push([seed, similar]);
    /* kindOf and relation */
    const want = dils ? 'similar' : 'congruent';
    if (K.kindOf(ops) !== want) bad.kind.push([seed, similar, K.kindOf(ops)]);
    const sc = K.chainScale(ops), net = sc.abs.n === sc.abs.d ? 'congruent' : 'similar';
    if (K.relation(fig, ch.target) !== net) bad.rel.push([seed, similar, K.relation(fig, ch.target), net]);
    /* the check() the page uses */
    const c = K.check(ops, ch);
    if (!c.landed || !c.hits.every(Boolean) || c.kind !== want || c.relation !== net) bad.rel.push(['check', seed, similar]);
    /* a different valid sequence matches */
    const alts = [
      ops.concat([{ kind: 'reflect', axis: 'y=x' }, { kind: 'reflect', axis: 'y=x' }]),                           /* a reflection twice */
      ops.concat([{ kind: 'rotate', deg: 180, dir: 'ccw', centre: K.pt(0, 0) }, { kind: 'rotate', deg: 180, dir: 'cw', centre: K.pt(0, 0) }]),
      ops.concat([{ kind: 'translate', dx: K.rat(1), dy: K.rat(0) }, { kind: 'translate', dx: K.rat(-1), dy: K.rat(0) }]),
      [{ kind: 'translate', dx: K.rat(0), dy: K.rat(0) }].concat(ops)
    ];
    /* a 180° turn about (a, b) is a reflection in x = a then one in y = b */
    const i180 = ops.findIndex(o => o.kind === 'rotate' && o.deg === 180);
    if (i180 >= 0) {
      const c0 = ops[i180].centre;
      alts.push(ops.slice(0, i180).concat([{ kind: 'reflect', axis: 'x=a', value: c0.x }, { kind: 'reflect', axis: 'y=b', value: c0.y }], ops.slice(i180 + 1)));
    }
    /* a translation split into its two halves */
    const iT = ops.findIndex(o => o.kind === 'translate');
    if (iT >= 0) {
      const t = ops[iT];
      alts.push(ops.slice(0, iT).concat([{ kind: 'translate', dx: t.dx, dy: K.rat(0) }, { kind: 'translate', dx: K.rat(0), dy: t.dy }], ops.slice(iT + 1)));
    }
    if (!alts.every(a => a.length > 6 || K.matches(K.compose(a, fig), ch.target))) bad.alt.push([seed, similar]);
    /* a wrong one does not match: the letters out of order, one vertex a unit off, one move short of a different target */
    const shifted = ch.target.slice(1).concat(ch.target.slice(0, 1));
    const off = ch.target.map((p, i) => i === 0 ? K.pt(K.add(p.x, K.rat(1)), p.y) : p);
    if (K.matches(shifted, ch.target) || K.matches(off, ch.target) || K.matches(ch.target.slice(0, -1), ch.target) || K.matches(null, ch.target)) bad.neg.push([seed, similar]);
    if (K.check(ops.concat([{ kind: 'translate', dx: K.rat(1), dy: K.rat(0) }]), ch).landed) bad.neg.push(['plus a unit', seed, similar]);
  }
}
for (const [k, v] of Object.entries(bad)) eq(v.slice(0, 5), [], `${k}: no seed fails (of ${N} each way)`);

/* variety and determinism */
eq(seen.fig.size >= K.FIGURES.length, true, `every one of the ${K.FIGURES.length} figures is reached (${seen.fig.size} seen)`);
eq([...seen.kinds].sort(), ['dilate', 'reflect', 'rotate', 'translate'], 'every kind of move is used');
eq([...seen.axis].sort(), ['x', 'x=a', 'y', 'y=-x', 'y=b', 'y=x'], 'every mirror line is used');
eq([...seen.deg].sort(), ['180ccw', '270ccw', '270cw', '90ccw', '90cw'], 'every turn is used');
eq([...seen.k].sort(), ['1/2', '2', '3'], 'the dilations are 2, 3 and 1/2');
eq([...seen.n].sort(), ['1', '1s', '2', '2s', '3', '3s'], 'one to three moves (a similar one may be a single dilation)');
{
  const a = K.challenge(777, { similar: true }), b = K.challenge(777, { similar: true });
  eq(JSON.stringify(a), JSON.stringify(b), 'the same seed is the same challenge');
  eq(K.challenge(777, { similar: false }).similar, false, 'similar flag is carried');
  const sigs = new Set(); for (let s = 1; s <= 300; s++) sigs.add(JSON.stringify(K.challenge(s, {}).target));
  eq(sigs.size > 200, true, `300 seeds give more than 200 different targets (${sigs.size})`);
  eq(K.challenge('12', {}).seed, 12, 'a seed typed as text reads as a number');
  eq(K.challenge(NaN, {}).seed, 1, 'a bad seed falls back to 1');
  eq(K.challenge(-5, {}).seed, 4294967291, 'a negative seed wraps');
}
/* every figure itself is on the grid with distinct whole vertices */
K.FIGURES.forEach((f, i) => {
  const p = f.pts.map(q => q.join(','));
  ok(new Set(p).size === p.length && f.pts.every(q => q.every(v => Number.isInteger(v) && Math.abs(v) <= 5)), `figure ${i} (${f.name}) has distinct whole vertices near the middle`);
  ok(f.pts.length >= 3 && f.pts.length <= K.MAX_VERTICES, `figure ${i} has 3 to 10 vertices`);
});

/* the spec's named cases */
{
  const fig = K.FIGURES[0].pts.map(q => K.pt(q[0], q[1]));
  const rot = { kind: 'rotate', deg: 180, dir: 'ccw', centre: K.pt(0, 0) };
  const target = K.compose([rot], fig);
  eq(K.matches(K.compose([{ kind: 'reflect', axis: 'x' }, { kind: 'reflect', axis: 'y' }], fig), target), true, 'two reflections (x-axis, y-axis) do what a 180° turn about the origin does');
  eq(K.matches(K.compose([{ kind: 'reflect', axis: 'y=x' }], fig), K.compose([{ kind: 'reflect', axis: 'y=-x' }], fig)), false, 'a different mirror gives a different image');
  /* a reflection that lands the SHAPE on the target with the letters in the wrong order is not a match */
  const sq = [K.pt(0, 0), K.pt(2, 0), K.pt(2, 2), K.pt(0, 2)];
  const turned = K.compose([{ kind: 'rotate', deg: 90, dir: 'ccw', centre: K.pt(1, 1) }], sq);
  eq(JSON.stringify(xy(turned)) !== JSON.stringify(xy(sq)), true, 'a quarter turn of a square moves the letters though the shape stays');
  eq(K.matches(turned, sq), false, 'same shape in the same place, letters out of order: no match');
  eq(K.kindOf([{ kind: 'dilate', k: K.rat(-1), centre: K.pt(0, 0) }]), 'congruent', 'a dilation by −1 is a half turn: congruent');
  eq(K.kindOf([{ kind: 'dilate', k: K.rat(1), centre: K.pt(0, 0) }]), 'congruent', 'a dilation by 1 is the identity: congruent');
  eq(K.kindOf([{ kind: 'dilate', k: K.rat(-2), centre: K.pt(0, 0) }]), 'similar', 'a dilation by −2 is similar');
  eq(K.kindOf([{ kind: 'dilate', k: K.rat(2), centre: K.pt(0, 0) }, { kind: 'dilate', k: K.rat(1, 2), centre: K.pt(0, 0) }]), 'similar', 'a dilation used (even one that is undone) is "similar" by kindOf');
  eq(K.relation(fig, K.compose([{ kind: 'dilate', k: K.rat(2), centre: K.pt(0, 0) }, { kind: 'dilate', k: K.rat(1, 2), centre: K.pt(0, 0) }], fig)), 'congruent', 'but relation() reads the sides: 2 then 1/2 is congruent');
  eq(K.relation(fig, K.compose([{ kind: 'dilate', k: K.rat(3), centre: K.pt(1, 1) }], fig)), 'similar', 'relation: a dilation by 3 is similar');
  eq(K.relation(fig, [K.pt(0, 0), K.pt(5, 1), K.pt(1, 3)]), null, 'relation: unrelated sides are neither');
}

/* MUTANTS: the claims above, with one rule broken each, must be caught */
{
  const real = { matches: K.matches, kindOf: K.kindOf };
  const muts = {
    'matches as a set (letters ignored)': (poly, target) => poly.length === target.length && poly.every(p => target.some(q => K.ptEq(p, q))),
    'matches on the first vertex only': (poly, target) => K.ptEq(poly[0], target[0]),
    'matches within one unit': (poly, target) => poly.every((p, i) => Math.abs(num(p.x) - num(target[i].x)) <= 1 && Math.abs(num(p.y) - num(target[i].y)) <= 1)
  };
  for (const [name, fn] of Object.entries(muts)) {
    let caught = false;
    for (let seed = 1; seed <= 200 && !caught; seed++) {
      const ch = K.challenge(seed, {});
      const shifted = ch.target.slice(1).concat(ch.target.slice(0, 1));
      const off = ch.target.map((p, i) => i === 1 ? K.pt(K.add(p.x, K.rat(1)), p.y) : p);
      if (fn(shifted, ch.target) || fn(off, ch.target)) caught = true;
    }
    ok(caught, `mutant caught: ${name}`);
  }
  /* kindOf mutants */
  const kinds = {
    'any dilation is similar (k = 1 too)': (ops) => ops.some(o => o.kind === 'dilate') ? 'similar' : 'congruent',
    'only the first move counts': (ops) => ops[0] && ops[0].kind === 'dilate' ? 'similar' : 'congruent',
    'rotations are similar': (ops) => ops.some(o => o.kind === 'rotate' || (o.kind === 'dilate' && Math.abs(o.k.n) !== o.k.d)) ? 'similar' : 'congruent'
  };
  for (const [name, fn] of Object.entries(kinds)) {
    let caught = false;
    for (let seed = 1; seed <= 300 && !caught; seed++) for (const similar of [false, true]) { const ch = K.challenge(seed, { similar }); if (fn(ch.ops) !== real.kindOf(ch.ops)) caught = true; }
    caught = caught || fn([{ kind: 'dilate', k: K.rat(-1), centre: K.pt(0, 0) }]) !== real.kindOf([{ kind: 'dilate', k: K.rat(-1), centre: K.pt(0, 0) }]);
    ok(caught, `mutant caught: kindOf ${name}`);
  }
  /* a generator that lets the target off the board or equal the figure would fail the properties above; show the checks bite */
  const offBoard = { kind: 'translate', dx: K.rat(9), dy: K.rat(9) };
  const fig = K.FIGURES[0].pts.map(q => K.pt(q[0], q[1]));
  ok(!K.stages([offBoard], fig).every(s => s.every(p => Math.abs(num(p.x)) <= 10 && Math.abs(num(p.y)) <= 10)), 'the on-grid check rejects a translation off the board');
  ok(K.matches(fig, fig), 'matches(figure, figure) is true, so the "target is not the figure" check is what rejects an identity chain');
}

console.log(failed ? `FAIL: ${passed} passed, ${failed} failed` : `OK: ${passed} checks passed`);
process.exit(failed ? 1 : 0);
