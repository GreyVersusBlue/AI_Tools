// eb-core.test.mjs — EqBalance, the pure rules of 137 Equation Balance (improvement list M18), in Node.
//
//   node Tools/equation-balance/test/eb-core.test.mjs   (npm run test:equation-balance-core)
//
// Pins the spec's worked solutions: 2x + 3 = 11 → subtract 3 → 2x = 8 → divide by 2 → x = 4, check
// "2(4) + 3 = 11 ✓"; 5x − 4 = 3x + 8 → subtract 3x → 2x − 4 = 8 → add 4 → 2x = 12 → divide by 2 → x = 6;
// x ÷ 4 + 1 = 5 → subtract 1 → x ÷ 4 = 4 → multiply by 4 → x = 16; 3x = 4 → divide by 3 → x = 4/3 (a
// fraction, never 1.33); −2x + 5 = 11 → subtract 5 → −2x = 6 → divide by −2 → x = −3; 2x + 1 = 2x + 3
// reduces to 1 = 3, "no solution". Then parse round trips (describe(parse(t)) reads back, and parsing a
// description gives the same equation) and its refusals, the operation wording, every operation on both
// sides keeps the scale level and every one-sided add, subtract, multiply or divide by anything but the
// identity tips it, over 3,000 generated equations with random sequences of operations, the generators
// always give their stated whole-number solution inside the spec's ranges, and settings clamp.
// Exactness past 2^53 (AI-231b): the verifier's repro is refused, and add, sub, mul, div and apply at the
// input limit match a BigInt reference.
// M18 part 2 (AI-259): the both-sides generator never gives x = 0 (it did on 47 of seeds 1-500, where
// adding 3x to one side left the beam level), checked over seeds 1-2,000 of every kind with an exact
// checker of its own (the solution is the stated x, a(x) + b = c(x) + d in BigInt); oneSided() says which
// pan is heavier, matches the sign of the exact imbalance, is level in exactly its three named cases
// (identity, an x term at x = 0, multiplying a side worth 0), and finishing it on the other side gives
// apply()'s both-sides result, over 3,000 equations and random operations.
// WM13 (AI-393): seeds 1-2,000 of the three old kinds hash to what they drew before (no rel, no group on
// any of them); the spec's examples: −2x + 5 > 11 → subtract 5 → divide by −2 flips to x < −3; 3x − 4 ≤ 2x + 1
// → x ≤ 5; 2(x + 3) = 14 → distribute → 2x + 6 = 14 → x = 4; (1/2)(4x − 6) = 5 → x = 4; the refusals
// ("Distribute first", a second group on one side, a compound inequality, brackets in brackets); and over
// generated inequalities and distributive equations: the stated answer, a flip exactly on a negative
// divisor, the set unchanged by random steps on both sides, the beam leaning to the heavier side at the
// test value, and an independent BigInt check of k(ax + b) + d = c.
// Last, the mutants of eb-core.js, each of which must fail at least one check.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(DIR, 'eb-core.js'), 'utf8');
const M = '−';
const OLD_KINDS = ['one-step', 'two-step', 'both-sides'];   // the kinds before AI-393; their draws are pinned below

function load(src) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.EqBalance;
}

/* Every check, against one copy of the module. Returns the failure messages. */
function run(E) {
  const fails = [];
  let passed = 0;
  const ok = (c, m) => { if (c) passed++; else fails.push(m); return !!c; };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const P = (t) => { const r = E.parse(t); if (!r.eq) throw new Error(`could not parse ${t}: ${r.error}`); return r.eq; };
  const step = (e, op, n) => { const r = E.apply(e, op, n); if (!r.eq) throw new Error(`${op} ${n} refused: ${r.error}`); return r.eq; };
  const Rr = (r) => (r && typeof r === 'object' ? [r.n, r.d] : r);

  try {
    // ---- rationals ----
    eq(Rr(E.rat(6, -4)), [-3, 2], 'rat reduces and puts the sign on top');
    eq(Rr(E.rat(0, -5)), [0, 1], 'zero is 0/1, never −0');
    eq([E.fmt(E.rat(-4, 3)), E.fmt(E.rat(8, 2)), E.fmt(E.rat(0))], [M + '4/3', '4', '0'], 'fmt uses a real minus sign and reduces');
    eq([Rr(E.toRat('1.5')), Rr(E.toRat('−3/4')), Rr(E.toRat('-2')), Rr(E.toRat(' 7 '))], [[3, 2], [-3, 4], [-2, 1], [7, 1]], 'toRat reads decimals, fractions and both minus signs exactly');
    eq([E.toRat('abc'), E.toRat(''), E.toRat('3/0'), E.toRat('1.5/2')], [null, null, null, null], 'toRat refuses what is not one number');

    // ---- the spec's worked solutions ----
    {
      let e = P('2x + 3 = 11');
      eq(E.describe(e), '2x + 3 = 11', '2x + 3 = 11 reads back');
      eq(E.opText('sub', 3), 'Subtract 3 from both sides', 'the first step\'s words');
      e = step(e, 'sub', 3); eq(E.describe(e), '2x = 8', 'subtract 3 → 2x = 8');
      ok(!E.solved(e), '2x = 8 is not solved');
      eq(E.opText('div', 2), 'Divide both sides by 2', 'the second step\'s words');
      e = step(e, 'div', 2); eq(E.describe(e), 'x = 4', 'divide by 2 → x = 4');
      ok(E.solved(e), 'x = 4 is solved');
      eq(Rr(E.valueOf(e)), [4, 1], 'and its value is 4');
      eq(E.check(P('2x + 3 = 11'), 4).text, '2(4) + 3 = 11 ✓', 'check: 2(4) + 3 = 11 ✓');
      eq(Rr(E.solution(P('2x + 3 = 11'))), [4, 1], 'solution() agrees');
    }
    {
      let e = P('5x − 4 = 3x + 8');
      eq(E.describe(e), `5x ${M} 4 = 3x + 8`, '5x − 4 = 3x + 8 reads back');
      ok(E.hasXBothSides(e), 'it has x on both sides');
      eq(E.opText('subx', 3), 'Subtract 3x from both sides', '"Subtract 3x from both sides"');
      e = step(e, 'subx', 3); eq(E.describe(e), `2x ${M} 4 = 8`, 'subtract 3x → 2x − 4 = 8');
      e = step(e, 'add', 4); eq(E.describe(e), '2x = 12', 'add 4 → 2x = 12');
      e = step(e, 'div', 2); eq(E.describe(e), 'x = 6', 'divide by 2 → x = 6');
      eq(E.check(P('5x − 4 = 3x + 8'), 6).text, `5(6) ${M} 4 = 3(6) + 8: 26 = 26 ✓`, 'its check substitutes both sides');
    }
    {
      let e = P('x ÷ 4 + 1 = 5');
      eq(E.describe(e), 'x ÷ 4 + 1 = 5', 'x ÷ 4 + 1 = 5 reads back');
      e = step(e, 'sub', 1); eq(E.describe(e), 'x ÷ 4 = 4', 'subtract 1 → x ÷ 4 = 4');
      eq(E.opText('mul', 4), 'Multiply both sides by 4', '"Multiply both sides by 4"');
      e = step(e, 'mul', 4); eq(E.describe(e), 'x = 16', 'multiply by 4 → x = 16');
      eq(E.check(P('x ÷ 4 + 1 = 5'), 16).text, '16 ÷ 4 + 1 = 5 ✓', 'check: 16 ÷ 4 + 1 = 5 ✓');
      eq(E.describe(P('x/4 + 1 = 5')), 'x ÷ 4 + 1 = 5', 'x/4 is read as x ÷ 4');
    }
    {
      let e = P('3x = 4');
      e = step(e, 'div', 3); eq(E.describe(e), 'x = 4/3', '3x = 4 → divide by 3 → x = 4/3');
      ok(!/\./.test(E.describe(e)), 'shown as a fraction, never a decimal');
      eq(Rr(E.valueOf(e)), [4, 3], 'and held as exactly 4/3');
      eq(E.check(P('3x = 4'), E.rat(4, 3)).text, '3(4/3) = 4 ✓', 'check: 3(4/3) = 4 ✓');
    }
    {
      let e = P('−2x + 5 = 11');
      eq(E.describe(e), `${M}2x + 5 = 11`, '−2x + 5 = 11 reads back');
      e = step(e, 'sub', 5); eq(E.describe(e), `${M}2x = 6`, 'subtract 5 → −2x = 6');
      eq(E.opText('div', -2), `Divide both sides by ${M}2`, '"Divide both sides by −2"');
      e = step(e, 'div', '−2'); eq(E.describe(e), `x = ${M}3`, 'divide by −2 → x = −3');
      eq(E.check(P('−2x + 5 = 11'), -3).text, `${M}2(${M}3) + 5 = 11 ✓`, 'check: −2(−3) + 5 = 11 ✓');
    }
    {
      let e = P('2x + 1 = 2x + 3');
      eq(E.solution(e), 'no solution', '2x + 1 = 2x + 3 has no solution');
      e = step(e, 'subx', 2); eq(E.describe(e), '1 = 3', 'subtract 2x → 1 = 3');
      eq(E.solution(e), 'no solution', 'and 1 = 3 says so');
      eq(E.solution(P('x + 2 = x + 2')), 'all numbers', 'x + 2 = x + 2 is true for all numbers');
    }

    // ---- describe's edges ----
    eq(E.describe(P('-x = 5')), `${M}x = 5`, '−x = 5');
    eq(E.describe(P('x - 7 = -2')), `x ${M} 7 = ${M}2`, 'x − 7 = −2');
    eq(E.describe(P('3x/4 = 6')), '3x ÷ 4 = 6', '3x/4 reads as 3x ÷ 4');
    eq(E.describe(P('(1/2)x = 3')), 'x ÷ 2 = 3', '(1/2)x reads as x ÷ 2');
    eq(E.describe(P('1.5x = 6')), '3x ÷ 2 = 6', '1.5x is held exactly as 3/2');
    eq(E.describe(P('2x + x + 1 - 4 = 9')), `3x ${M} 3 = 9`, 'like terms on one side combine');
    eq(E.describe(P('11 = 2x + 3')), '11 = 2x + 3', 'x may be on the right');
    ok(E.solved(P('4 = x')), '4 = x is solved too');
    eq(E.describe(P('2X+3=11')), '2x + 3 = 11', 'a capital X and no spaces');
    eq(E.describe(P('2*x + 3 = 11')), '2x + 3 = 11', '2*x');
    eq(E.describe(P('2 × x − 3 = 11')), `2x ${M} 3 = 11`, '2 × x');

    // ---- parse round trips ----
    for (const t of ['2x + 3 = 11', `5x ${M} 4 = 3x + 8`, 'x ÷ 4 + 1 = 5', `${M}2x + 5 = 11`, 'x = 4/3', `3x ÷ 4 ${M} 2 = ${M}5/2`, `${M}x ÷ 3 = 7`, '0 = x + 4']) {
      eq(E.describe(P(t)), t, `describe(parse("${t}")) reads back`);
    }

    // ---- parse refusals, each with a reason ----
    for (const [t, re] of [['', /Type an equation/], ['2x + 3', /= sign/], ['x = 2 = 3', /one = sign/], ['3 = 3', /no x/],
      ['2y + 3 = 11', /Use x/], ['2x + = 11', /nothing after|sign/], ['2x 3 = 11', /run together/], ['= 4', /left side.*empty/],
      ['x ÷ 0 = 2', /divide by 0/], ['2x + 3 = 11 $', /cannot read/], ['3/4x = 6', /reads only one way/], ['x + -3 = 1', /Two signs/], ['2(x) = 4', /write 2\(x\) as 2x/]]) {
      const r = E.parse(t);
      ok(r.eq === null && re.test(r.error || ''), `parse("${t}") is refused with a reason matching ${re} (got ${JSON.stringify(r)})`);
    }

    // ---- apply's refusals and one side ----
    const base = P('2x + 3 = 11');
    ok(/divide by 0/.test(E.apply(base, 'div', 0).error), 'dividing by 0 is refused');
    ok(/Multiplying by 0/.test(E.apply(base, 'mul', 0).error), 'multiplying by 0 is refused');
    ok(/Type a number/.test(E.apply(base, 'add', 'three').error), 'an amount that is not a number is refused');
    ok(E.apply(base, 'pow', 2).eq === null, 'an unknown operation is refused');
    { const big1 = E.apply(base, 'mul', '999999'); ok(big1.eq && /too large/.test(E.apply(big1.eq, 'mul', '999999').error || ''), 'a number past the limit is refused, never turned into a float'); }
    {
      const r = E.apply(base, 'sub', 3, 'l');
      eq(E.describe(r.eq), '2x = 11', 'subtracting 3 from the left only leaves the right alone');
      eq(E.opText('sub', 3, 'l'), 'Subtract 3 from the left side only', 'and says so');
      ok(E.tilt(r.eq, E.rat(4)) !== 0, 'and the beam tips');
      ok(E.tilt(r.eq, E.rat(4)) < 0, 'toward the right, now heavier');
      eq(E.tilt(base, E.rat(4)), 0, 'a balanced equation has no tilt');
      eq(E.tilt(E.apply(base, 'add', 500, 'l').eq, E.rat(4)), 12, 'tilt is clamped at 12 degrees');
      eq(E.tilt(E.apply(base, 'add', 500, 'r').eq, E.rat(4)), -12, 'and at −12');
      eq(E.opText('addx', 1), 'Add x to both sides', '"Add x to both sides"');
      eq(E.opText('mul', 4, 'r'), 'Multiply only the right side by 4', '"Multiply only the right side by 4"');
      eq(E.opText('sub', -3), `Subtract ${M}3 from both sides`, 'a negative amount is said as typed');
    }

    // ---- check when wrong ----
    {
      const c = E.check(base, 5);
      ok(!c.equal && /13 ≠ 11 ✗$/.test(c.text), `a wrong value is marked ✗ with its sides (${c.text})`);
    }

    // ---- generators: stated solution, ranges, whole numbers ----
    const rng = E.makeRng(20261206);
    const seen = { 'one-step': new Set(), 'two-step': new Set(), 'both-sides': new Set() };
    let genBad = 0;
    for (let i = 0; i < 3000; i++) {
      const kind = E.KINDS[i % 3];
      const g = E.makeEquation(kind, rng);
      const e = g.eq, s = E.solution(e);
      if (!(s && typeof s === 'object' && s.d === 1 && s.n === g.x)) { genBad++; if (genBad < 4) ok(false, `${kind} ${E.describe(e)} has solution ${JSON.stringify(s)}, stated ${g.x}`); }
      seen[kind].add(E.sideText(e.l).replace(/\d+/g, 'n'));
      const ints = [e.l.a, e.l.b, e.r.a, e.r.b].every(r => r.d === 1);
      if (!ints) { genBad++; ok(false, `${E.describe(e)} has a fraction in it`); }
      if (kind === 'one-step') {
        const oneX = e.l.a.n === 1 ? (Math.abs(e.l.b.n) >= 2 && Math.abs(e.l.b.n) <= 9) : (e.l.a.n >= 2 && e.l.a.n <= 9 && e.l.b.n === 0);
        if (!(g.x >= 1 && g.x <= 12 && oneX && e.r.a.n === 0)) { genBad++; ok(false, `one-step out of range: ${E.describe(e)}, x ${g.x}`); }
      } else if (kind === 'two-step') {
        if (!(g.x >= -9 && g.x <= 9 && g.x !== 0 && e.l.a.n >= 2 && e.l.a.n <= 6 && Math.abs(e.l.b.n) >= 1 && Math.abs(e.l.b.n) <= 12 && e.r.a.n === 0)) { genBad++; ok(false, `two-step out of range: ${E.describe(e)}, x ${g.x}`); }
      } else {
        if (!(g.x >= -9 && g.x <= 9 && e.l.a.n > e.r.a.n && e.r.a.n >= 1 && e.l.a.n <= 8 && Math.abs(e.l.b.n) <= 12 && Math.abs(e.r.b.n) <= 12)) { genBad++; ok(false, `both-sides out of range: ${E.describe(e)}, x ${g.x}`); }
      }
    }
    eq(genBad, 0, '3,000 generated equations all have their stated whole-number solution, in range');
    ok(seen['one-step'].size === 3, `one-step makes all three forms (${[...seen['one-step']].join(', ')})`);
    ok(seen['two-step'].has('nx + n') && seen['two-step'].has(`nx ${M} n`), 'two-step makes both + b and − b');
    {
      const a = E.makeEquation('two-step', E.makeRng(77)), b = E.makeEquation('two-step', E.makeRng(77));
      eq(E.describe(a.eq), E.describe(b.eq), 'the same seed makes the same equation');
    }

    // ---- balance under random operations ----
    const r2 = E.makeRng(4242);
    const int = (lo, hi) => lo + Math.floor(r2() * (hi - lo + 1));
    const amount = () => {
      const k = int(0, 3);
      if (k === 0) return E.rat(int(1, 12));
      if (k === 1) return E.rat(-int(1, 12));
      if (k === 2) return E.rat(int(1, 9), int(2, 5));
      return E.rat(-int(1, 9), int(2, 5));
    };
    let unbalanced = 0, oneSidedLevel = 0, steps = 0, refused = 0;
    for (let i = 0; i < 3000; i++) {
      const g = E.makeEquation(E.KINDS[i % 3], r2);
      const x = E.rat(g.x);
      let e = g.eq;
      for (let s = 0; s < 6; s++) {
        const op = E.OPS[int(0, 5)], n = amount();
        const r = E.apply(e, op, n);
        if (!r.eq) { refused++; continue; }
        steps++;
        if (!E.isZero(E.imbalance(r.eq, x)) || E.tilt(r.eq, x) !== 0) unbalanced++;
        // the same operation on one side only must tip the scale (the identities aside)
        const side = r2() < 0.5 ? 'l' : 'r';
        const one = E.apply(e, op, n, side);
        if (one.eq) {
          const before = E.imbalance(e, x);   // 0
          const identity = (op === 'mul' || op === 'div') && E.eq(n, E.rat(1));
          // multiplying or dividing one side whose value at x is 0 leaves it level, so is not an imbalance
          const zeroSide = (op === 'mul' || op === 'div') && E.isZero(E.evalSide(side === 'l' ? e.l : e.r, x));
          const xTermOnZero = (op === 'addx' || op === 'subx') && E.isZero(x);
          if (!identity && !zeroSide && !xTermOnZero && E.isZero(E.imbalance(one.eq, x)) && E.isZero(before)) oneSidedLevel++;
        }
        e = r.eq;
      }
      const s = E.solution(e);
      if (!(s && typeof s === 'object' && E.eq(s, x))) { if (!(typeof s === 'string')) unbalanced++; }
    }
    eq(unbalanced, 0, `every both-sides operation keeps the scale level at the solution (${steps} steps, ${refused} refused)`);
    eq(oneSidedLevel, 0, 'every one-sided operation tips the scale');

    // ---- AI-259: the both-sides generator, checked exactly, seed by seed ----
    {
      // an independent check in BigInt: a x + b = c x + d at the stated x, and (a − c) ≠ 0
      const val = (r) => [BigInt(r.n), BigInt(r.d)];
      const at = (sd, x) => { const [an, ad] = val(sd.a), [bn, bd] = val(sd.b); return [an * x * bd + bn * ad, ad * bd]; };
      const same = ([p, q], [r, s2]) => p * s2 === r * q;
      let bad = 0, zero = 0, flat = 0;
      for (const kind of OLD_KINDS) {
        for (let seed = 1; seed <= 2000; seed++) {
          const g = E.makeEquation(kind, E.makeRng(seed));
          const x = BigInt(g.x);
          const e = g.eq;
          const unique = !(BigInt(e.l.a.n) * BigInt(e.r.a.d) === BigInt(e.r.a.n) * BigInt(e.l.a.d));
          if (!unique || !same(at(e.l, x), at(e.r, x)) || !Number.isInteger(g.x)) { bad++; if (bad < 4) ok(false, `${kind} seed ${seed}: ${E.describe(e)} is not solved by ${g.x}`); }
          if (kind === 'both-sides') {
            if (g.x === 0) zero++;
            // adding the right side's x term to one side only must tip the beam
            const one = E.oneSided(e, 'subx', e.r.a, 'l', E.rat(g.x));
            if (!one.heavier) flat++;
          }
        }
      }
      eq(bad, 0, 'seeds 1-2,000 of every kind: the stated x solves the equation, checked in BigInt');
      eq(zero, 0, 'no both-sides equation has x = 0 (seeds 1-2,000)');
      eq(flat, 0, 'so subtracting its x term from one side always tips the beam');
    }

    // ---- AI-259: oneSided ----
    {
      const base = P('2x + 3 = 11'), four = E.rat(4);
      const a = E.oneSided(base, 'sub', 3, 'l', four);
      eq([E.describe(a.eq), a.heavier, a.why], ['2x = 11', 'right', null], 'subtract 3 from the left only: 2x = 11, the right is heavier');
      const b = E.oneSided(base, 'add', 3, 'l', four);
      eq([E.describe(b.eq), b.heavier], ['2x + 6 = 11', 'left'], 'add 3 to the left only: the left is heavier');
      const c = E.oneSided(P('5x − 4 = 3x + 8'), 'subx', 3, 'r', E.rat(6));
      eq([E.describe(c.eq), c.heavier], [`5x ${M} 4 = 8`, 'left'], 'subtract 3x from the right only: 5x − 4 = 8, the left is heavier');
      eq(E.oneSided(base, 'add', 0, 'l', four).why, 'identity', 'adding 0 to one side is level: identity');
      eq(E.oneSided(base, 'div', 1, 'r', four).why, 'identity', 'dividing one side by 1 is level: identity');
      eq(E.oneSided(base, 'mul', -1, 'r', four).heavier, 'left', 'multiplying the right by −1 makes it −11: the left is heavier');
      const z = P('3x + 2 = x + 2');   // x = 0
      const zx = E.oneSided(z, 'addx', 2, 'l', E.rat(0));
      eq([zx.heavier, zx.why], [null, 'x-zero'], 'an x term on one side when x = 0 is level: x-zero');
      const zs = P('2x + 6 = 0');      // the sides weigh 0 at x = −3
      const zm = E.oneSided(zs, 'mul', 5, 'l', E.rat(-3));
      eq([E.describe(zm.eq), zm.heavier, zm.why], ['10x + 30 = 0', null, 'side-zero'], 'multiplying a side worth 0 is level: side-zero');
      ok(/left or the right/.test(E.oneSided(base, 'add', 3, 'both', four).error || ''), 'oneSided refuses both sides');
      ok(E.oneSided(base, 'div', 0, 'l', four).eq === null, 'and dividing one side by 0');
      // property: heavier follows the exact sign of the imbalance; level only in the three cases; the other side finishes it
      const r3 = E.makeRng(259);
      const pick = (lo, hi) => lo + Math.floor(r3() * (hi - lo + 1));
      let wrong = 0, cases = 0;
      const amt = () => [E.rat(0), E.rat(1), E.rat(-1), E.rat(pick(-12, 12)), E.rat(pick(-9, 9), pick(2, 5))][pick(0, 4)];
      for (let i = 0; i < 3000; i++) {
        // a third of them have a side worth 0 or x = 0, so every case comes up
        const g = E.makeEquation(E.KINDS[i % 3], r3);
        let e = g.eq, x = E.rat(g.x);
        if (i % 7 === 0) { e = E.make(E.rat(pick(1, 6)), E.rat(pick(-9, 9)), E.rat(0), E.rat(0)); x = E.solution(e); }
        if (i % 11 === 0) { const k = pick(2, 6), d = pick(-9, 9); e = E.make(E.rat(k), E.rat(d), E.rat(1), E.rat(d)); x = E.rat(0); }
        for (let s = 0; s < 4; s++) {
          const op = E.OPS[pick(0, 5)], n = amt(), side = r3() < 0.5 ? 'l' : 'r';
          const o = E.oneSided(e, op, n, side, x);
          if (!o.eq) continue;
          cases++;
          const d = E.imbalance(o.eq, x);
          const sign = E.isZero(d) ? null : (Number(d.n) > 0 ? 'left' : 'right');
          if (o.heavier !== sign) wrong++;
          const sd = side === 'l' ? e.l : e.r;
          const identity = (op === 'mul' || op === 'div') ? E.eq(n, E.rat(1)) : E.isZero(n);
          const expectWhy = !E.isZero(d) ? null : identity ? 'identity' : (op === 'addx' || op === 'subx') ? (E.isZero(x) ? 'x-zero' : 'BAD') : (E.isZero(E.evalSide(sd, x)) ? 'side-zero' : 'BAD');
          if (o.why !== expectWhy) wrong++;
          const fin = E.apply(o.eq, op, n, side === 'l' ? 'r' : 'l'), both = E.apply(e, op, n);
          if (both.eq && (!fin.eq || E.describe(fin.eq) !== E.describe(both.eq))) wrong++;
          if (both.eq) e = both.eq;
        }
      }
      eq(wrong, 0, `oneSided over ${cases} cases: heavier is the exact sign, level only in the three cases, the other side finishes it`);
      ok(cases > 8000, `enough one-sided cases (${cases})`);
    }
    ok(steps > 15000, `enough steps were taken (${steps})`);

    // ---- exact past 2^53 (AI-231b) ----
    {
      // the verifier's repro: the exact difference is 1/999999995000000006, which a float cross product rounds to 0
      const start = P('(999999998/999999997)x = 1');
      const amt = E.rat(999999999, 999999998);
      const r = E.apply(start, 'subx', amt);
      ok(r.eq === null && /too large/.test(r.error || ''), `the repro is refused, never 0x (got ${r.eq ? E.describe(r.eq) : r.error})`);
      eq(E.fmt(E.sub(start.l.a, amt)), '1/999999995000000006', 'and the raw difference is exact');
      // a solution past 2^53 stays exact: the scale is level at it, and its check is true
      const wide = P('(999999937/999999929)x + 1/999999893 = 999999883/999999797');
      const s = E.solution(wide);
      ok(typeof s.n === 'bigint' && typeof s.d === 'bigint', 'its solution is past 2^53, held as BigInts');
      ok(E.isZero(E.imbalance(wide, s)) && E.tilt(wide, s) === 0, 'the scale is exactly level at it');
      ok(E.check(wide, s).equal, 'and substituting it checks');
      ok(!E.check(wide, E.add(s, E.rat(1, s.d))).equal, 'a value one part in the denominator away does not');
    }

    // ---- fuzz add/sub/mul/div at the input limit against a BigInt reference ----
    {
      const gB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
      const ref = (n, d) => { if (d < 0n) { n = -n; d = -d; } const g = gB(n, d); return `${n / g}/${d / g}`; };
      const REF = {
        add: (a, b) => ref(a[0] * b[1] + b[0] * a[1], a[1] * b[1]),
        sub: (a, b) => ref(a[0] * b[1] - b[0] * a[1], a[1] * b[1]),
        mul: (a, b) => ref(a[0] * b[0], a[1] * b[1]),
        div: (a, b) => ref(a[0] * b[1], a[1] * b[0]),
      };
      const rf = E.makeRng(231);
      // within 50 of the limit half the time, small the rest, so sums that cancel and ones that do not both come up
      const part = () => (rf() < 0.5 ? 999999999 - Math.floor(rf() * 50) : 1 + Math.floor(rf() * 999999999));
      const one = () => [(rf() < 0.5 ? -1 : 1) * part(), part()];
      const str = (r) => `${r.n}/${r.d}`;
      let mismatch = 0, refusedBig = 0, kept = 0, wrongApply = 0, chained = 0;
      for (let i = 0; i < 5000; i++) {
        const [p, q] = one(), [u, v] = i % 5 === 0 ? [p + 1, q + 1] : one();
        const a = E.rat(p, q), b = E.rat(u, v);
        for (const name of ['add', 'sub', 'mul', 'div']) {
          const A = [BigInt(p), BigInt(q)], B = [BigInt(u), BigInt(v)];
          if (name === 'div' && u === 0) continue;
          const got = E[name](a, b), want = REF[name](A, B);
          if (str(got) !== want) mismatch++;
          // a second operation on the (possibly huge) result
          const again = REF[name](want.split('/').map(BigInt), B);
          if (str(E[name](got, b)) !== again) chained++;
          // and through apply: exactly that value, or refused
          const [wn, wd] = want.split('/').map(BigInt);
          const L = BigInt(1e9), tooBig = wn > L || wn < -L || wd > L;
          const eqn = E.make(a, E.rat(0), E.rat(0), E.rat(1));
          if (name === 'add' || name === 'sub') { eqn.l = { a: E.rat(0), b: a }; eqn.r.b = E.rat(0); }
          const r = E.apply(eqn, name, b);
          if (tooBig) { if (r.eq) wrongApply++; else refusedBig++; }
          else if (name === 'add' || name === 'sub') { if (!r.eq || str(r.eq.l.b) !== want) wrongApply++; else kept++; }
          else if (r.eq) { if (str(r.eq.l.a) !== want) wrongApply++; else kept++; }
        }
      }
      eq([mismatch, chained], [0, 0], 'add, sub, mul and div at the limit match the BigInt reference, once and twice over');
      eq(wrongApply, 0, 'apply gives the exact value or refuses, never a rounded one');
      ok(refusedBig > 1000, `many results at the limit were refused (${refusedBig} refused, ${kept} kept)`);
      let small = 0;
      for (let i = 0; i < 500; i++) {
        const p = part(), q = part();
        const r = E.apply(E.make(E.rat(p, q), E.rat(0), E.rat(0), E.rat(1)), 'mul', E.rat(q, p));
        if (!r.eq || str(r.eq.l.a) !== '1/1') small++;
      }
      eq(small, 0, 'a huge cross product that reduces to something small is kept and exact');
    }

    // ---- WM13 (AI-393): the old kinds draw exactly what they drew before, seed by seed ----
    {
      const PIN = { 'one-step': '960581cdd9d129be', 'two-step': 'd8a9dce30a0717df', 'both-sides': '960cd92e6075aee6' };
      eq(E.KINDS.slice(0, 3), OLD_KINDS, 'the first three kinds keep their order; new kinds are appended');
      eq([E.KINDS[3], E.KINDS[4]], ['inequality', 'distribute'], 'inequality and distribute come after them');
      for (const kind of OLD_KINDS) {
        let s = '', extra = 0;
        for (let seed = 1; seed <= 2000; seed++) {
          const g = E.makeEquation(kind, E.makeRng(seed));
          s += seed + ':' + E.describe(g.eq) + ':' + g.x + '\n';
          if ('rel' in g.eq || 'group' in g.eq.l || 'group' in g.eq.r || 'rel' in g) extra++;
        }
        eq(crypto.createHash('sha256').update(s).digest('hex').slice(0, 16), PIN[kind], `${kind}: seeds 1-2,000 draw the same equations as before AI-393`);
        eq(extra, 0, `${kind}: no equation carries a rel or a group`);
      }
      eq(Object.keys(P('2x + 3 = 11')).sort(), ['l', 'r'], 'a typed equation has no rel field');
      eq(Object.keys(E.apply(P('2x + 3 = 11'), 'div', -2).eq).sort(), ['l', 'r'], 'and dividing it by a negative adds none');
      eq(E.apply(P('2x + 3 = 11'), 'div', -2).flipped, false, 'an equation is never flipped');
    }

    // ---- WM13: inequalities, the spec's examples ----
    {
      let e = P('−2x + 5 > 11');
      eq(E.describe(e), `${M}2x + 5 > 11`, '−2x + 5 > 11 reads back');
      e = step(e, 'sub', 5); eq(E.describe(e), `${M}2x > 6`, 'subtract 5 → −2x > 6');
      const r = E.apply(e, 'div', -2);
      eq([E.describe(r.eq), r.flipped], [`x < ${M}3`, true], 'divide both sides by −2 flips it: x < −3');
      eq(E.solution(r.eq), `x < ${M}3`, 'solution() reads x < −3');
      eq(E.solution(P('−2x + 5 > 11')), `x < ${M}3`, 'and so does the start');
      ok(E.solved(r.eq), 'x < −3 is solved');
      const t = E.testValue(E.solutionSet(r.eq));
      eq(Rr(t), [-4, 1], 'its test value is −4, inside the ray');
      eq(E.check(P('−2x + 5 > 11'), t).text, `${M}2(${M}4) + 5 > 11: 13 > 11 ✓`, 'check: −2(−4) + 5 > 11: 13 > 11 ✓');
      ok(E.check(P('−2x + 5 > 11'), t).holds, 'and it holds');
      const wrong = E.check(P('−2x + 5 > 11'), 0);
      ok(!wrong.holds && / is false ✗$/.test(wrong.text), `a value outside the ray is false (${wrong.text})`);
      ok(!E.check(P('−2x + 5 > 11'), -3).holds, 'and the boundary of a strict inequality is false');
    }
    {
      let e = P('3x − 4 ≤ 2x + 1');
      eq(E.describe(e), `3x ${M} 4 ≤ 2x + 1`, '3x − 4 ≤ 2x + 1 reads back');
      e = step(e, 'subx', 2); eq(E.describe(e), `x ${M} 4 ≤ 1`, 'subtract 2x → x − 4 ≤ 1');
      e = step(e, 'add', 4); eq(E.describe(e), 'x ≤ 5', 'add 4 → x ≤ 5');
      ok(E.check(P('3x − 4 ≤ 2x + 1'), 5).holds, 'the boundary of ≤ holds');
      eq(Rr(E.testValue(E.solutionSet(e))), [4, 1], 'the test value of x ≤ 5 is 4');
    }
    {
      let e = P('2x + 3 < 11');
      e = step(e, 'sub', 3); e = step(e, 'div', 2);
      eq(E.describe(e), 'x < 4', '2x + 3 < 11 → x < 4 (no flip for a positive divisor)');
      eq(E.check(P('2x + 3 < 11'), 3).text, '2(3) + 3 < 11: 9 < 11 ✓', 'check: 2(3) + 3 < 11: 9 < 11 ✓');
      eq(E.apply(P('2x + 3 < 11'), 'mul', -1).eq.rel, '>', 'multiplying by −1 flips < to >');
      eq(E.apply(P('x ≥ 2'), 'mul', E.rat(-1, 2)).eq.rel, '≤', 'multiplying by −1/2 flips ≥ to ≤');
      eq(E.apply(P('x ≤ 2'), 'div', -3).eq.rel, '≥', 'dividing by −3 flips ≤ to ≥');
      eq(E.apply(P('x < 2'), 'sub', 5).flipped, false, 'subtracting never flips');
      eq(E.apply(P('x < 2'), 'add', -5).eq.rel, '<', 'nor adding a negative');
      eq(E.apply(P('x < 2'), 'mul', 3).eq.rel, '<', 'nor multiplying by a positive');
      eq(E.apply(P('x < 2'), 'mul', -3, 'l').eq.rel, '<', 'a one-sided step does not flip it (the demonstration is for equations)');
    }
    // parse
    eq([E.describe(P('x <= 4')), E.describe(P('x>=4')), E.describe(P('x ≤ 4')), E.describe(P('4 > x'))], ['x ≤ 4', 'x ≥ 4', 'x ≤ 4', '4 > x'], 'parse reads <=, >=, ≤, ≥ and x on the right');
    for (const t of ['2x + 3 < 11', `${M}2x + 5 > 11`, `3x ${M} 4 ≤ 2x + 1`, 'x ÷ 4 ≥ 2', `4 > x`]) eq(E.describe(P(t)), t, `describe(parse("${t}")) reads back`);
    for (const [t, re] of [['2 < x < 5', /compound/], ['x = 2 < 3', /compound/], ['x < = 3', /compound/], ['x < ', /right side.*empty/], ['2x + 3', /= sign/]]) {
      const r = E.parse(t);
      ok(r.eq === null && re.test(r.error || ''), `parse("${t}") is refused with a reason matching ${re} (got ${JSON.stringify(r.error)})`);
    }
    // the solution set
    {
      const S = (t) => { const s = E.solutionSet(P(t)); return typeof s === 'string' ? s : s.rel + ' ' + E.fmt(s.at); };
      eq([S('4 > x'), S('−x ≥ 2'), S('3x < 4'), S('2x + 1 < 2x + 3'), S('2x + 3 < 2x + 1'), S('x + 1 ≤ x + 1'), S('x + 1 < x + 1')],
        ['< 4', `≤ ${M}2`, '< 4/3', 'all numbers', 'no solution', 'all numbers', 'no solution'], 'solutionSet: x on the right, a negative x, a fraction, and the two with no boundary');
      const T = (rel, n, d) => E.fmt(E.testValue({ rel, at: E.rat(n, d || 1) }));
      eq([T('<', 4), T('≤', 4), T('>', 4), T('≥', 4), T('≥', 4, 3), T('<', -4, 3), T('>', -4, 3), T('≤', -3)], ['3', '3', '5', '5', '2', `${M}2`, `${M}1`, `${M}4`], 'testValue: the nearest whole number inside the set');
      eq(E.testValue('all numbers'), null, 'no test value without a boundary');
    }
    // property: generated inequalities
    {
      let bad = 0, negs = 0, flips = 0;
      const rels = new Set(), forms = new Set();
      for (let seed = 1; seed <= 2000; seed++) {
        const g = E.makeEquation('inequality', E.makeRng(seed));
        const e = g.eq, set = E.solutionSet(e);
        const fail = (m) => { bad++; if (bad < 4) ok(false, `inequality seed ${seed}: ${E.describe(e)}: ${m}`); };
        rels.add(g.rel);
        forms.add(E.isZero(e.l.b) ? 'ax' : 'ax+b');
        if (!(g.x >= -9 && g.x <= 9 && g.x !== 0)) fail('x out of range');
        if (!(typeof set === 'object' && set.rel === g.rel && E.eq(set.at, E.rat(g.x)))) fail(`its set is ${JSON.stringify(set)}, stated x ${g.rel} ${g.x}`);
        if (JSON.stringify(P(E.describe(e))) !== JSON.stringify(e)) fail('does not read back');
        const a = e.l.a.n;
        if (!(Math.abs(a) >= 2 && Math.abs(a) <= 6 && E.isZero(e.r.a) && Math.abs(e.l.b.n) <= 12)) fail('coefficients out of range');
        if (a < 0) negs++;
        // solve it: subtract b, divide by a; the flip comes exactly when a is negative
        let s = e;
        if (!E.isZero(s.l.b)) s = step(s, 'sub', s.l.b);
        const r = E.apply(s, 'div', s.l.a);
        if (r.flipped) flips++;
        if (r.flipped !== (a < 0)) fail('flipped is wrong');
        if (E.describe(r.eq) !== `x ${g.rel} ${E.fmt(E.rat(g.x))}`) fail(`solves to ${E.describe(r.eq)}`);
        // every whole number from −15 to 15 (every fifth seed): the start is true exactly when the answer is
        if (seed % 5 === 0) for (let v = -15; v <= 15; v++) if (E.check(e, v).holds !== E.holds(E.rat(v), g.rel, E.rat(g.x))) { fail(`x = ${v} disagrees`); break; }
        if (!E.check(e, E.testValue(set)).holds) fail('its test value does not hold');
      }
      eq(bad, 0, 'seeds 1-2,000 of inequality: the stated answer, read back, solved by its two steps, true exactly on the answer');
      ok(negs > 800 && negs < 1200, `about half need a negative divisor (${negs} of 2,000)`);
      eq(flips, negs, 'and exactly those flip');
      eq([...rels].sort(), ['<', '>', '≤', '≥'], 'all four signs come up');
      eq(forms.size, 2, 'one-step (ax < c) and two-step (ax + b < c) both come up');
    }
    // property: random operations on both sides never change an inequality's set, and the beam leans the right way
    {
      const r4 = E.makeRng(393);
      const pick = (lo, hi) => lo + Math.floor(r4() * (hi - lo + 1));
      const amt = () => [E.rat(pick(1, 9)), E.rat(-pick(1, 9)), E.rat(pick(1, 9), pick(2, 5)), E.rat(-pick(1, 9), pick(2, 5))][pick(0, 3)];
      let wrong = 0, n = 0, flipCount = 0;
      for (let i = 0; i < 2000; i++) {
        let e = E.makeEquation('inequality', r4).eq;
        if (i % 3 === 0) e = E.apply(e, 'addx', pick(1, 4), 'r').eq;   // x on both sides too
        if (typeof E.solutionSet(e) !== 'object') continue;   // adding x to one side can leave it with no boundary
        const set0 = JSON.stringify(E.solutionSet(e));
        const tv = E.testValue(E.solutionSet(e));
        for (let s = 0; s < 5; s++) {
          const op = E.OPS[pick(0, 5)];
          const r = E.apply(e, op, amt());
          if (!r.eq) continue;
          n++;
          if (r.flipped) flipCount++;
          if (JSON.stringify(E.solutionSet(r.eq)) !== set0) wrong++;
          // at a value inside the set the inequality holds, so the imbalance has the sign of its relation
          const d = E.imbalance(r.eq, tv), rel = r.eq.rel;
          const lean = (rel === '<' || rel === '≤') ? d.n < 0 : d.n > 0;
          if (!lean || E.tilt(r.eq, tv) === 0) wrong++;
          e = r.eq;
        }
      }
      eq(wrong, 0, `random operations on both sides (${n} steps, ${flipCount} flips): the set never changes and the beam always leans toward the heavier side`);
      ok(n > 8000 && flipCount > 1000, `enough steps and flips (${n}, ${flipCount})`);
    }

    // ---- WM13: the distributive kind, the spec's examples ----
    {
      let e = P('2(x + 3) = 14');
      eq(E.describe(e), '2(x + 3) = 14', '2(x + 3) = 14 reads back');
      eq(Rr(E.solution(e)), [4, 1], 'its solution is 4');
      ok(/^Distribute first/.test(E.apply(e, 'sub', 6).error || ''), 'subtracting before distributing is refused: "Distribute first"');
      ok(/^Distribute first/.test(E.apply(e, 'div', 2).error || ''), 'and so is dividing');
      eq(E.distributeText(e, 'l'), 'Distribute: 2(x + 3) becomes 2x + 6', 'the step\'s words');
      eq(E.opText('distribute', null, 'l'), 'Distribute on the left side', 'opText for distribute');
      const d = E.apply(e, 'distribute', null, 'l');
      eq(E.describe(d.eq), '2x + 6 = 14', 'distribute → 2x + 6 = 14');
      ok(!('group' in d.eq.l), 'and the group is gone');
      eq(E.tilt(d.eq, E.rat(4)), 0, 'the scale does not move');
      let s = step(d.eq, 'sub', 6); eq(E.describe(s), '2x = 8', 'subtract 6 → 2x = 8');
      s = step(s, 'div', 2); eq(E.describe(s), 'x = 4', 'divide by 2 → x = 4');
      eq(E.check(P('2(x + 3) = 14'), 4).text, '2(4 + 3) = 14 ✓', 'check: 2(4 + 3) = 14 ✓');
      ok(/no brackets/.test(E.apply(d.eq, 'distribute', null, 'both').error || ''), 'distributing again is refused: no brackets');
      ok(E.oneSided(e, 'distribute', null, 'l', E.rat(4)).eq === null, 'distribute is not a one-sided demonstration');
    }
    {
      let e = P('(1/2)(4x − 6) = 5');
      eq(E.describe(e), `(1/2)(4x ${M} 6) = 5`, '(1/2)(4x − 6) = 5 reads back');
      eq(E.distributeText(e, 'both'), `Distribute: (1/2)(4x ${M} 6) becomes 2x ${M} 3`, 'its step\'s words');
      e = step(e, 'distribute', null); eq(E.describe(e), `2x ${M} 3 = 5`, 'distribute → 2x − 3 = 5');
      e = step(e, 'add', 3); e = step(e, 'div', 2);
      eq(E.describe(e), 'x = 4', '→ x = 4');
      eq(E.check(P('(1/2)(4x − 6) = 5'), 4).text, `(1/2)(4(4) ${M} 6) = 5 ✓`, 'check: (1/2)(4(4) − 6) = 5 ✓');
    }
    {
      // one group per side, and the side's own terms beside it
      eq(E.describe(P('2(x + 3) + 1 = 15')), '2(x + 3) + 1 = 15', '2(x + 3) + 1 = 15: a group and a number');
      eq(Rr(E.solution(P('2(x + 3) + 1 = 15'))), [4, 1], 'solves to 4');
      eq(E.describe(step(P('2(x + 3) + 1 = 15'), 'distribute', null)), '2x + 7 = 15', 'its distribute step combines the 6 and the 1');
      eq(E.distributeText(P('2(x + 3) + 1 = 15'), 'both'), 'Distribute: 2(x + 3) becomes 2x + 6, and like terms are combined', 'and says so');
      eq(E.describe(P('2(x + 3) + x = 15')), '2(x + 3) + x = 15', 'a group and an x term');
      eq(E.check(P('2(x + 3) + x = 15'), 3).text, '2(3 + 3) + 3 = 15 ✓', 'its check');
      const two = P('2(x + 1) = 3(x − 1)');
      eq(E.describe(two), `2(x + 1) = 3(x ${M} 1)`, 'one group on each side is allowed');
      eq(E.distributeText(two, 'both'), `Distribute: 2(x + 1) becomes 2x + 2 and 3(x ${M} 1) becomes 3x ${M} 3`, 'both at once, in words');
      const left = E.apply(two, 'distribute', null, 'l').eq;
      eq(E.describe(left), `2x + 2 = 3(x ${M} 1)`, 'distributing the left only');
      ok(/^Distribute first/.test(E.apply(left, 'add', 1).error || ''), 'the right still has its group, so Add waits');
      ok(E.apply(left, 'add', 1, 'l').eq !== null, 'but the left alone may be changed');
      eq(Rr(E.solution(two)), [5, 1], '2(x + 1) = 3(x − 1) solves to 5');
      eq(E.describe(P('−(x − 2) = 5')), `${M}(x ${M} 2) = 5`, '−(x − 2) reads back');
      eq(E.describe(step(P('−(x − 2) = 5'), 'distribute', null)), `${M}x + 2 = 5`, 'and distributes to −x + 2 = 5');
      eq(E.describe(P('5 − 2(x + 3) = 1')), `${M}2(x + 3) + 5 = 1`, 'a subtracted group carries its sign');
      eq(E.describe(P('2*(x + 3) = 14')), '2(x + 3) = 14', '2*(x + 3)');
      eq(E.describe(P('2((1/2)x + 3) = 14')), '2(x ÷ 2 + 3) = 14', 'a fraction of x inside the group');
      eq(E.describe(P('−2(x − 1) > 8')), `${M}2(x ${M} 1) > 8`, 'a group in an inequality');
      let g = step(P('−2(x − 1) > 8'), 'distribute', null);
      eq(E.describe(g), `${M}2x + 2 > 8`, 'distributes to −2x + 2 > 8');
      g = step(g, 'sub', 2); const gr = E.apply(g, 'div', -2);
      eq([E.describe(gr.eq), gr.flipped], [`x < ${M}3`, true], 'and solves to x < −3, flipped');
    }
    for (const [t, re] of [
      ['2(x + 3) + 3(x + 1) = 14', /One pair of brackets per side/], ['2(x + 3) = 14 + 3(x − 1) + 2(x + 1)', /One pair of brackets per side/],
      ['2(3) = x', /Inside brackets write an x term and a number/], ['2(x) = 4', /write 2\(x\) as 2x/], ['2(x + (x + 1)) = 4', /inside brackets/],
      ['2(x + 3 = 8', /never closes/], ['3/4(x + 2) = 6', /reads only one way/], ['2(x + 3)/2 = 4', /in front of the brackets/],
      ['2x(x + 1) = 3', /in front of the brackets/], ['0(x + 1) + x = 3', /0 in front/], ['2(x + 3)x = 1', /run together/], ['() = 3', /empty/]]) {
      const r = E.parse(t);
      ok(r.eq === null && re.test(r.error || ''), `parse("${t}") is refused with a reason matching ${re} (got ${JSON.stringify(r.error)})`);
    }
    // property: generated distributive equations
    {
      let bad = 0, negK = 0, withD = 0;
      for (let seed = 1; seed <= 2000; seed++) {
        const gd = E.makeEquation('distribute', E.makeRng(seed));
        const e = gd.eq;
        const fail = (m) => { bad++; if (bad < 4) ok(false, `distribute seed ${seed}: ${E.describe(e)}: ${m}`); };
        const G = e.l.group;
        if (!G) { fail('no group'); continue; }
        if (G.k.n < 0) negK++;
        if (!E.isZero(e.l.b)) withD++;
        if (!(Math.abs(G.k.n) >= 2 && Math.abs(G.k.n) <= 6 && G.a.n >= 1 && G.a.n <= 3 && Math.abs(G.b.n) >= 1 && Math.abs(G.b.n) <= 9 && Math.abs(e.l.b.n) <= 9 && E.isZero(e.l.a) && E.isZero(e.r.a))) fail('out of range');
        if (!(gd.x >= -9 && gd.x <= 9 && gd.x !== 0)) fail('x out of range');
        const sol = E.solution(e);
        if (!(typeof sol === 'object' && E.eq(sol, E.rat(gd.x)))) fail(`solution ${JSON.stringify(sol)}, stated ${gd.x}`);
        if (JSON.stringify(P(E.describe(e))) !== JSON.stringify(e)) fail('does not read back');
        if (!E.check(e, gd.x).equal) fail('its check fails');
        // an independent check in BigInt: k(a x + b) + d = c
        const X = BigInt(gd.x);
        if (BigInt(G.k.n) * (BigInt(G.a.n) * X + BigInt(G.b.n)) + BigInt(e.l.b.n) !== BigInt(e.r.b.n)) fail('k(ax + b) + d is not c');
        const dd = E.apply(e, 'distribute', null);
        if (!dd.eq || !E.eq(E.solution(dd.eq), E.rat(gd.x)) || E.tilt(dd.eq, E.rat(gd.x)) !== 0) fail('distributing changes it');
      }
      eq(bad, 0, 'seeds 1-2,000 of distribute: in range, read back, solved by the stated x (also in BigInt), unchanged by Distribute');
      ok(negK > 300 && negK < 700, `about a quarter have a negative k (${negK})`);
      ok(withD > 500, `some carry a number beside the group (${withD})`);
    }
    eq([E.normalizeSettings({ kind: 'inequality' }).kind, E.normalizeSettings({ kind: 'distribute' }).kind], ['inequality', 'distribute'], 'the new kinds are kept in settings');

    // ---- settings ----
    eq(E.normalizeSettings(null), { kind: 'two-step' }, 'settings default to two-step');
    eq(E.normalizeSettings({ kind: 'one-step', junk: 1 }), { kind: 'one-step' }, 'settings keep the kind and nothing else');
    eq(E.normalizeSettings({ kind: 'cubic' }), { kind: 'two-step' }, 'an unknown kind falls back');
    eq([E.normalizeSeed('0'), E.normalizeSeed('5000000'), E.normalizeSeed('42'), E.normalizeSeed('x')], [1, 999999, 42, 1], 'seeds clamp');
  } catch (err) {
    fails.push('threw: ' + (err && err.stack || err));
  }
  return { fails, passed };
}

console.log('137 Equation Balance: EqBalance');
const real = run(load(SRC));
real.fails.forEach(m => console.log('  FAIL ' + m));
let failed = real.fails.length;

const MUTANTS = [
  ['sub forgets the sign', 'BigInt(a.n) * BigInt(b.d) - BigInt(b.n) * BigInt(a.d)', 'BigInt(a.n) * BigInt(b.d) + BigInt(b.n) * BigInt(a.d)'],
  ['div multiplies', 'return reduced(BigInt(a.n) * BigInt(b.d), BigInt(a.d) * BigInt(b.n));', 'return reduced(BigInt(a.n) * BigInt(b.n), BigInt(a.d) * BigInt(b.d));'],
  ['float cross products', 'function sub(a, b) { return reduced(BigInt(a.n) * BigInt(b.d) - BigInt(b.n) * BigInt(a.d), BigInt(a.d) * BigInt(b.d)); }', 'function sub(a, b) { return rat(a.n * b.d - b.n * a.d, a.d * b.d); }'],
  ['rounded past 2^53', 'return v <= SAFE && v >= -SAFE ? Number(v) : v;', 'return Number(v);'],
  ['mul skips the constant', "case 'mul': return side(mul(sd.a, n), mul(sd.b, n));", "case 'mul': return side(mul(sd.a, n), sd.b);"],
  ['one side always', "if (where !== 'l') out.r = sideApply(e.r, op, v);", ''],
  ['a decimal answer', "var s = abs(r.n) + (r.d === 1 ? '' : '/' + r.d);", "var s = r.d === 1 ? String(abs(r.n)) : String(Math.round(Number(abs(r.n)) / Number(r.d) * 100) / 100);"],
  ['divide by zero allowed', "if (op === 'div' && isZero(v)) return fail('You cannot divide by 0.');", ''],
  ['two-step off by one', 'e = make(R(a), R(b), ZERO, R(a * x + b));', 'e = make(R(a), R(b), ZERO, R(a * x + b + 1));'],
  ['no tilt clamp', 'return Math.max(-MAX_TILT, Math.min(MAX_TILT, deg));', 'return deg;'],
  ['no solution reads all numbers', "return isZero(c) ? 'all numbers' : 'no solution';", "return 'all numbers';"],
  ['both-sides may give x = 0', 'do { x = int(rng, -9, 9); } while (x === 0);\n        b = int(rng, -12, 12);', 'x = int(rng, -9, 9);\n        b = int(rng, -12, 12);'],
  ['oneSided heavier backwards', "var heavier = isZero(d) ? null : (d.n > 0 ? 'left' : 'right');", "var heavier = isZero(d) ? null : (d.n > 0 ? 'right' : 'left');"],
  ['oneSided calls every level case x-zero', "why = identity ? 'identity' : xTerm ? 'x-zero' : 'side-zero';", "why = identity ? 'identity' : 'x-zero';"],
  ['inequality never flips (AI-393)', 'if (flipped) out.rel = FLIP[e.rel];', ''],
  ['flips on a positive too', "(op === 'mul' || op === 'div') && v.n < 0;", "(op === 'mul' || op === 'div');"],
  ['solutionSet forgets the negative x', 'return { rel: A.n < 0 ? FLIP[rel] : rel, at: div(C, A) };', 'return { rel: rel, at: div(C, A) };'],
  ['test value on the boundary', "if (set.rel === '<' || set.rel === '≤') return whole ? sub(fl, ONE) : fl;", "if (set.rel === '<' || set.rel === '≤') return fl;"],
  ['an inequality check is always true', 'var good = holds(L, rel, R);', 'var good = true;'],
  ['no negative divisors generated', 'if (rng() < 0.5) a = -a;                                      // a negative divisor', '// a negative divisor'],
  ['a group weighs nothing', 'if (sd.group) s = add(s, mul(sd.group.k, add(mul(sd.group.a, v), sd.group.b)));', ''],
  ['distribute drops k on x', 'return side(add(sd.a, mul(g.k, g.a)), add(sd.b, mul(g.k, g.b)));', 'return side(add(sd.a, g.a), add(sd.b, mul(g.k, g.b)));'],
  ['no "Distribute first"', "if ((where !== 'r' && e.l.group) || (where !== 'l' && e.r.group)) return fail('Distribute first: multiply out the brackets, then do this step.');", ''],
  ['a second group allowed', "if (group) return { error: 'One pair of brackets per side: write the rest of the ' + label + ' side without them.' };", ''],
  ['oneSided does both sides', 'var r = apply(e, op, n, where);\n    if (!r.eq) return { eq: null', 'var r = apply(e, op, n);\n    if (!r.eq) return { eq: null'],
];
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { console.log(`  FAIL mutant "${name}": its target text is gone from eb-core.js`); failed++; continue; }
  let r;
  try { r = run(load(SRC.replace(from, to))); } catch (e) { r = { fails: ['load threw'] }; }
  if (r.fails.length) console.log(`  mutant caught: ${name} (${r.fails.length} checks)`);
  else { console.log(`  FAIL mutant "${name}" passed every check`); failed++; }
}

console.log(`${real.passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
