// sl-core.test.mjs — LineKit, the pure rules of 110 Slope & Line Explorer (M26), in Node.
//
//   node Tools/slope-line-explorer/test/sl-core.test.mjs   (npm run test:slope-line-explorer-core)
//
// Pins the spec's worked lines: (1, 2) and (3, 5) are slope 3/2, intercept 1/2, "y = (3/2)x + 1/2",
// "y − 2 = (3/2)(x − 1)", "3x − 2y = −1", and the table at x = −2..2 is −5/2, −1, 1/2, 2, 7/2, shown
// −2.5, −1, 0.5, 2, 3.5; (0, −1) and (2, 3) are "y = 2x − 1"; (−2, 4) and (2, 4) are "y = 4", slope 0;
// (3, 1) and (3, 7) are "x = 3", slope undefined; (1, 5) and (3, 1) are slope −2, "y = −2x + 7",
// "2x + y = 7"; one point twice is kind point with no equation. Then the formatting edges (a slope of
// 1 or −1, a repeating slope shows no decimal, half units), the rise carries the sign whichever point
// is first, the challenge is seeded and never vertical, settings clamp, and over 3,000 random pairs of
// whole and half points the line passes through both points exactly, checked again in BigInt, and the
// standard form is integers, coprime, A > 0, satisfied by both points.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'sl-core.js'), 'utf8'), ctx);
const L = ctx.LineKit;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const R = (r) => r && [r.n, r.d];
const M = '−';

console.log('110 Slope & Line Explorer: LineKit');

// ---- rationals ----
eq(R(L.rat(6, -4)), [-3, 2], 'rat reduces and puts the sign on top');
eq(R(L.rat(0, -5)), [0, 1], 'zero is 0/1, never −0');
eq(R(L.toRat(2.5)), [5, 2], 'toRat reads 2.5 as 5/2');
eq(R(L.toRat(-0.5)), [-1, 2], 'and −0.5 as −1/2');
eq([L.fmt(L.rat(-5, 2)), L.fmt(L.rat(4)), L.fmt(L.rat(0))], [M + '5/2', '4', '0'], 'fmt uses a real minus sign');
eq([L.dec(L.rat(-5, 2)), L.dec(L.rat(1, 8)), L.dec(L.rat(3, 20)), L.dec(L.rat(1, 3)), L.dec(L.rat(7))], [M + '2.5', '0.125', '0.15', null, '7'], 'dec is exact, and null when it repeats');
eq([L.num(L.rat(1, 3)), L.num(L.rat(-1, 4))], ['1/3', M + '0.25'], 'num: the decimal when it ends, else the fraction');

// ---- the spec's lines ----
{
  const l = L.line([1, 2], [3, 5]);
  eq(l.kind, 'line', '(1, 2), (3, 5) is a line');
  eq([R(l.slope), R(l.intercept), R(l.rise), R(l.run)], [[3, 2], [1, 2], [3, 1], [2, 1]], 'slope 3/2, intercept 1/2, rise 3, run 2');
  eq(L.slopeIntercept(l), 'y = (3/2)x + 1/2', 'slope-intercept');
  eq(L.pointSlope(l, [1, 2]), `y ${M} 2 = (3/2)(x ${M} 1)`, 'point-slope through (1, 2)');
  eq(L.pointSlope(l), `y ${M} 2 = (3/2)(x ${M} 1)`, 'point-slope through the first point by default');
  eq(L.standard(l).text, `3x ${M} 2y = ${M}1`, 'standard');
  eq([L.standard(l).A, L.standard(l).B, L.standard(l).C], [3, -2, -1], 'standard coefficients');
  const t = L.table(l, [-2, -1, 0, 1, 2]);
  eq(t.map((r) => L.fmt(r.y)), [M + '5/2', M + '1', '1/2', '2', '7/2'], 'the table, as fractions');
  eq(t.map((r) => r.text), [M + '2.5', M + '1', '0.5', '2', '3.5'], 'the table, as shown (they all end)');
  eq(L.slopeText(l), '3/2 = 1.5', 'the slope readout');
  eq(L.equation(l, 'standard'), `3x ${M} 2y = ${M}1`, 'equation() by form name');
}
{
  const l = L.line([0, -1], [2, 3]);
  eq(L.slopeIntercept(l), `y = 2x ${M} 1`, '(0, −1), (2, 3) is y = 2x − 1');
  eq(L.pointSlope(l, [0, -1]), 'y + 1 = 2x', 'point-slope through (0, −1)');
}
{
  const l = L.line([-2, 4], [2, 4]);
  eq([L.slopeIntercept(l), R(l.slope), L.slopeText(l)], ['y = 4', [0, 1], '0'], '(−2, 4), (2, 4) is y = 4 with slope 0');
  eq(L.standard(l).text, 'y = 4', 'its standard form');
  eq(L.pointSlope(l, [-2, 4]), `y ${M} 4 = 0(x + 2)`, 'its point-slope form keeps the 0');
  eq(L.table(l, [0, 1]).map((r) => r.text), ['4', '4'], 'its table is all 4');
}
{
  const l = L.line([3, 1], [3, 7]);
  eq([l.kind, l.slope, L.slopeText(l)], ['vertical', null, 'undefined'], '(3, 1), (3, 7) is vertical, slope undefined');
  eq(L.slopeIntercept(l), 'x = 3, slope undefined', 'slope-intercept says x = 3, slope undefined');
  eq(L.standard(l).text, 'x = 3', 'standard is x = 3');
  ok(/^x = 3 /.test(L.pointSlope(l, [3, 1])), 'point-slope says x = 3 and why there is no point-slope form');
  eq(R(L.line([3, 7], [3, 1]).rise), [6, 1], 'a vertical rise is measured upward whichever point is first');
  eq(L.table(l, [0, 1]).map((r) => [r.y, r.text]), [[null, ''], [null, '']], 'a vertical line has no table values');
}
{
  const l = L.line([1, 5], [3, 1]);
  eq(R(l.slope), [-2, 1], '(1, 5), (3, 1) is slope −2');
  eq([R(l.rise), R(l.run)], [[-4, 1], [2, 1]], 'rise −4, run 2: the rise carries the sign');
  eq(L.slopeIntercept(l), `y = ${M}2x + 7`, 'y = −2x + 7');
  eq(L.standard(l).text, '2x + y = 7', 'standard 2x + y = 7');
  eq(L.pointSlope(l, [3, 1]), `y ${M} 1 = ${M}2(x ${M} 3)`, 'point-slope through (3, 1)');
  const back = L.line([3, 1], [1, 5]);
  eq([R(back.rise), R(back.run), L.slopeIntercept(back)], [[-4, 1], [2, 1], `y = ${M}2x + 7`], 'the same line from the other end: still rise −4, run 2');
}
{
  const l = L.line([2, 2], [2, 2]);
  eq(l.kind, 'point', 'the same point twice is kind point');
  eq([L.slopeIntercept(l), L.pointSlope(l), L.standard(l), L.slopeText(l), L.equation(l, 'standard')], [null, null, null, null, null], 'and names no equation');
  eq(L.table(l, [0]).map((r) => r.y), [null], 'and no table value');
}

// ---- formatting edges ----
eq(L.slopeIntercept(L.line([0, 0], [1, 1])), 'y = x', 'slope 1 through the origin is y = x');
eq(L.slopeIntercept(L.line([0, 3], [1, 2])), `y = ${M}x + 3`, 'slope −1 is −x');
eq(L.slopeIntercept(L.line([0, 0], [3, -2])), `y = ${M}(2/3)x`, 'a negative fraction slope, no intercept');
eq(L.slopeText(L.line([0, 0], [3, 1])), '1/3', 'a repeating slope shows no decimal');
eq(L.slopeText(L.line([0, 0], [1, -4])), M + '4', 'a whole slope shows once');
eq(L.slopeIntercept(L.line([0, -0.5], [4, -0.5])), `y = ${M}1/2`, 'a horizontal line below the axis');
eq(L.pointSlope(L.line([1, 1], [2, 2]), [1, 1]), `y ${M} 1 = x ${M} 1`, 'a slope of 1 drops the 1 in point-slope');
eq(L.pointSlope(L.line([1, 1], [2, 0]), [1, 1]), `y ${M} 1 = ${M}(x ${M} 1)`, 'and −1 keeps the brackets');
eq(L.pointSlope(L.line([0, 0], [2, 3]), [0, 0]), 'y = (3/2)x', 'point-slope through the origin');
eq(L.pointSlope(L.line([0, 4], [3, 4]), [0, 4]), `y ${M} 4 = 0`, 'slope 0 through (0, 4) is y − 4 = 0, never 0x');
eq(L.slopeIntercept(L.line([2.5, 1], [2.5, 3])), 'x = 5/2, slope undefined', 'a vertical line at a half is x = 5/2, as y = 5/2 would be');
{
  const l = L.line([0.5, 1], [2, 4.5]);
  eq([R(l.rise), R(l.run), R(l.slope)], [[7, 2], [3, 2], [7, 3]], 'half units: rise 3.5, run 1.5, slope 7/3');
  eq(L.slopeIntercept(l), `y = (7/3)x ${M} 1/6`, 'y = (7/3)x − 1/6');
  eq(L.pointSlope(l, [0.5, 1]), `y ${M} 1 = (7/3)(x ${M} 1/2)`, 'a half coordinate is a fraction in point-slope, like the slope');
  eq(L.standard(l).text, `14x ${M} 6y = 1`, 'standard clears the denominators: 14x − 6y = 1');
  eq(L.table(l, [0, 1]).map((r) => r.text), [M + '1/6', '13/6'], 'a repeating table value stays a fraction');
}
eq(L.standard(L.line([0, 0], [0, 5])).text, 'x = 0', 'the y-axis is x = 0');
eq(L.standard(L.line([2, -3], [5, -3])).text, `y = ${M}3`, 'a horizontal standard form keeps its sign on C');
eq(L.standard(L.line([0, 2], [4, 0])).text, 'x + 2y = 4', 'x + 2y = 4');

// ---- the challenge ----
{
  eq(L.challenge(4242), L.challenge(4242), 'the same challenge number gives the same two points');
  let vertical = 0, outside = 0, same = 0;
  const seen = new Set();
  for (let s = 1; s <= 3000; s++) {
    const c = L.challenge(s);
    seen.add(c.A.join() + '|' + c.B.join());
    if (c.A[0] === c.B[0]) vertical++;
    if ([...c.A, ...c.B].some((v) => !Number.isInteger(v) || v < -8 || v > 8)) outside++;
    if (c.A.join() === c.B.join()) same++;
  }
  eq([vertical, outside, same], [0, 0, 0], '3,000 challenges: never vertical, never one point, every point a lattice point from −8 to 8');
  ok(seen.size > 2900, `and they differ (${seen.size} different of 3,000)`);
  eq([L.normalizeSeed(0), L.normalizeSeed('12.4'), L.normalizeSeed(5e9), L.normalizeSeed('x')], [1, 12, 999999, 1], 'a challenge number is a whole number from 1 to 999,999');
}

// ---- settings and snapping ----
eq(L.normalizeSettings(null), { half: false, form: 'slope-intercept', start: -2 }, 'default settings');
eq(L.normalizeSettings({ half: true, form: 'standard', start: 99 }), { half: true, form: 'standard', start: 6 }, 'a start past 6 is clamped');
eq(L.normalizeSettings({ half: 'yes', form: '<b>', start: '-30' }), { half: false, form: 'slope-intercept', start: -10 }, 'junk is cleaned');
eq([L.snap(2.4, false), L.snap(2.4, true), L.snap(-12, false), L.snap(-0.2, false)], [2, 2.5, -10, 0], 'snap: whole or half units, inside the plane, no −0');

// ---- 3,000 random lines, checked in BigInt ----
{
  let seed = 20261205;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const coord = () => (Math.floor(rnd() * 41) - 20) / 2;          // −10 to 10 in halves
  const big = (r) => [BigInt(r.n), BigInt(r.d)];
  const bgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  const half = (v) => [BigInt(Math.round(v * 2)), 2n];
  let bad = 0, lines = 0, verts = 0, pts = 0, badStd = 0, badReduced = 0;
  for (let i = 0; i < 3000; i++) {
    const p = [coord(), coord()], q = [coord(), coord()];
    const l = L.line(p, q);
    if (l.kind === 'point') { pts++; continue; }
    const st = L.standard(l);
    // standard: integers, coprime, A > 0 (B > 0 if A = 0), both points satisfy it, exactly
    const A = BigInt(st.A), B = BigInt(st.B), C = BigInt(st.C);
    const sat = (pp) => { const [xn, xd] = half(pp[0]), [yn, yd] = half(pp[1]); return A * xn * yd + B * yn * xd === C * xd * yd; };
    if (!Number.isInteger(st.A) || !Number.isInteger(st.B) || !Number.isInteger(st.C) || bgcd(bgcd(A, B), C) !== 1n ||
        !(A > 0n || (A === 0n && B > 0n)) || !sat(p) || !sat(q)) { badStd++; if (badStd < 4) console.log('    standard', p, q, st.text); }
    if (l.kind === 'vertical') { verts++; if (!(l.x.n * 2 === Math.round(p[0] * 2) * l.x.d)) bad++; continue; }
    lines++;
    // y = (sn/sd)x + (bn/bd) through both points: y·sd·bd·xd = (sn·xn·bd + bn·sd·xd)·yd... in BigInt
    const [sn, sd] = big(l.slope), [bn, bd] = big(l.intercept);
    if (sd <= 0n || bd <= 0n || bgcd(sn, sd) !== 1n || bgcd(bn, bd) !== 1n) badReduced++;
    for (const pp of [p, q]) {
      const [xn, xd] = half(pp[0]), [yn, yd] = half(pp[1]);
      if (yn * sd * bd * xd !== (sn * xn * bd + bn * sd * xd) * yd) { bad++; if (bad < 4) console.log('    through', p, q, L.slopeIntercept(l)); }
    }
    // the table agrees with the line at the two points
    const t = L.table(l, [p[0], q[0]]);
    if (!L.eq(t[0].y, L.toRat(p[1])) || !L.eq(t[1].y, L.toRat(q[1]))) bad++;
  }
  eq(bad, 0, `3,000 random pairs (${lines} lines, ${verts} vertical, ${pts} one point): every line passes through both points exactly (BigInt)`);
  eq(badReduced, 0, 'every slope and intercept is reduced with a positive denominator');
  eq(badStd, 0, 'every standard form is integers, coprime, A > 0, and both points satisfy it');
  ok(lines > 2500 && verts > 20, 'the sample holds plenty of both kinds');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
