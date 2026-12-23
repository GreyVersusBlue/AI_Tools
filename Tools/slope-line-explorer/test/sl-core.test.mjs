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

// ---- WM12: two lines, proportional, shading ----
{
  const SUB = ['₁', '₂'];
  const lineOf = (a, b, c, d) => L.line([a, b], [c, d]);
  const txt = (r) => (r && r.text) || r;
  // the spec's system: y = 2x + 1 and y = −x + 5 meet at (4/3, 11/3)
  const l1 = lineOf(0, 1, 1, 3), l2 = lineOf(0, 5, 1, 4);
  eq([L.slopeIntercept(l1), L.slopeIntercept(l2)], ['y = 2x + 1', `y = ${M}x + 5`], 'the spec lines read y = 2x + 1 and y = −x + 5');
  const ix = L.intersect(l1, l2);
  eq([ix.kind, R(ix.x), R(ix.y), ix.text], ['point', [4, 3], [11, 3], '(4/3, 11/3)'], 'y = 2x + 1 and y = −x + 5 meet at (4/3, 11/3), exact');
  eq(L.relation(l1, l2), 'none', 'and are neither parallel nor perpendicular');
  eq(L.relationText(l1, l2), 'Neither parallel nor perpendicular', 'which the text says');
  // parallel, same line (from different points), perpendicular
  const par = lineOf(0, 4, 2, 8);
  eq([L.relation(l1, par), L.intersect(l1, par).kind, L.relationText(l1, par)], ['parallel', 'parallel', 'Parallel (both slopes are 2)'], 'y = 2x + 4 is parallel to y = 2x + 1: no intersection');
  const same = lineOf(-1, -1, 3, 7);
  eq([L.relation(l1, same), L.intersect(l1, same).kind, L.relationText(l1, same)], ['same', 'same', 'The same line'], 'the same line from different points: same, infinitely many');
  const perp = lineOf(0, 0, 2, -1);
  eq([L.relation(l1, perp), L.relationText(l1, perp), txt(L.intersect(l1, perp))], ['perpendicular', `Perpendicular (m${SUB[0]} × m${SUB[1]} = ${M}1)`, `(${M}2/5, 1/5)`], 'slope 2 and slope −1/2: perpendicular, meeting at (−2/5, 1/5)');
  // a vertical and a horizontal line
  const vert = lineOf(3, -4, 3, 6), horiz = lineOf(-5, 2, 5, 2), vert2 = lineOf(-1, 0, -1, 3);
  eq([L.relation(vert, horiz), txt(L.intersect(vert, horiz)), L.relation(horiz, vert)], ['perpendicular', '(3, 2)', 'perpendicular'], 'vertical x = 3 and horizontal y = 2: perpendicular, meet at (3, 2), either way round');
  ok(/does not exist/.test(L.relationText(vert, horiz)) && !/= ?−1\)/.test(L.relationText(vert, horiz)), 'and the text says m₁ × m₂ does not exist');
  eq([L.relation(vert, vert2), L.relation(vert, lineOf(3, 0, 3, 1)), L.relation(vert, l1), L.relationText(vert, vert2)], ['parallel', 'same', 'none', 'Parallel (both lines are vertical)'], 'two verticals: parallel or the same; vertical and slanted: neither');
  eq(txt(L.intersect(vert, l1)), '(3, 7)', 'a vertical line meets y = 2x + 1 at (3, 7)');
  eq([L.relation(horiz, lineOf(0, 0, 4, 0)), L.relation(horiz, lineOf(0, 3, 4, 3))], ['parallel', 'parallel'], 'two horizontals are parallel');
  // not a line: no answers
  const pt0 = lineOf(1, 1, 1, 1);
  eq([L.relation(pt0, l1), L.relation(l1, pt0), L.intersect(pt0, l1), L.relationText(pt0, pt0), L.inequalityText(pt0, '≥'), L.testInfo(pt0, '≥'), L.overlap(pt0, '≥', l1, '≥')], [null, null, null, null, null, null, null], 'a point that is not a line has no relation, intersection, inequality or overlap');
  eq(L.halfPlane(pt0, '≥'), [], 'and nothing to shade');
  eq(L.pointText(L.rat(-1, 2), L.rat(3)), `(${M}1/2, 3)`, 'pointText: fractions and a real minus');
  eq(L.offPlane(L.rat(25, 3), L.rat(2)), [], 'an intersection at x = 25/3 is on the plane');
  eq(L.offPlane(L.rat(31, 3), L.rat(-12)), ['x = 31/3 is right of 10', `y = ${M}12 is below ${M}10`], 'off the plane on two sides: both are named');
  eq(L.offPlane(L.rat(10), L.rat(-10)), [], 'the plane\'s edge is on the plane');

  // proportional
  eq([L.proportional([4, 6]).text, L.proportional([4, 6]).k.n + '/' + L.proportional([4, 6]).k.d], ['k = y ÷ x = 6 ÷ 4 = 3/2', '3/2'], 'k for B = (4, 6) is 3/2, in lowest terms');
  eq(L.proportional([-2, 4]).text, `k = y ÷ x = 4 ÷ (${M}2) = ${M}2`, 'k for B = (−2, 4) is −2, with the negative in brackets');
  eq(L.proportional([2.5, 1]).text, 'k = y ÷ x = 1 ÷ 2.5 = 2/5', 'a half unit: k = 1 ÷ 2.5 = 2/5');
  eq([L.proportional([0, 0]).kind, L.proportional([0, 5]).kind, L.proportional([3, 0]).kind, R(L.proportional([3, 0]).k)], ['origin', 'axis', 'k', [0, 1]], 'B at the origin, B on the y-axis, B on the x-axis (k = 0)');

  // inequality text
  eq(L.inequalityText(l1, '≥'), 'y ≥ 2x + 1', 'y ≥ 2x + 1');
  eq(L.inequalityText(l2, '<'), `y < ${M}x + 5`, 'y < −x + 5');
  eq(L.inequalityText(vert, '≥'), 'x ≥ 3', 'a vertical line reads x ≥ 3');
  eq(L.inequalityText(vert2, '<'), `x < ${M}1`, 'x < −1');
  eq(L.inequalityText(horiz, '≤'), 'y ≤ 2', 'y ≤ 2');
  eq(L.inequalityText(lineOf(0, 0, 2, 3), '>'), 'y > (3/2)x', 'y > (3/2)x');
  eq(L.inequalityText(l1, 'junk'), 'y ≥ 2x + 1', 'a damaged relation falls back to ≥');
  eq([L.isStrict('>'), L.isStrict('<'), L.isStrict('≥'), L.isStrict('≤')], [true, true, false, false], 'strict means dashed: > and < only');
  // shade y ≥ 2x + 1: the origin is below, so the test says shade the other side, which is above
  const ti = L.testInfo(l1, '≥');
  eq([ti.p, ti.holds, ti.text], [[0, 0], false, 'Test (0, 0): is 0 ≥ 1? No, so shade the side without (0, 0).'], 'y ≥ 2x + 1: the test point (0, 0) fails, so the shaded side is the one without it (above)');
  eq(L.sideWord(l1, '≥'), 'above', 'and that side is above');
  eq(L.testInfo(lineOf(0, 0, 1, 1), '≥').p, [1, 0], 'a line through the origin is tested at (1, 0)');
  eq(L.testInfo(lineOf(0, 0, 1, 0), '≤').p, [0, 1], 'y = 0 is tested at (0, 1)');
  ok(L.holds(l1, [0, 1], '≥') && !L.holds(l1, [0, 1], '>'), 'a point on the line is in ≥ and not in >');
  ok(L.holds(vert, [5, 0], '≥') && !L.holds(vert, [2, 0], '≥') && L.holds(vert, [2, 0], '<') && L.holds(vert, [3, 9], '≤'), 'vertical: x ≥ 3 is the right side');

  // overlaps
  eq(L.overlap(l1, '≥', l2, '≤').kind, 'region', 'two crossing lines always overlap');
  eq(L.overlap(l1, '≥', par, '≤').kind, 'region', 'y ≥ 2x + 1 and y ≤ 2x + 4: a strip');
  eq(L.overlap(l1, '≤', par, '≥').kind, 'empty', 'y ≤ 2x + 1 and y ≥ 2x + 4: no solution');
  eq(L.overlap(l1, '≥', l1, '≤').kind, 'line', 'y ≥ 2x + 1 and y ≤ 2x + 1: only the line');
  eq(L.overlap(l1, '>', same, '≤').kind, 'empty', 'y > and y ≤ the same line: nothing');
  eq(L.overlap(vert, '≥', vert2, '≤').kind, 'empty', 'x ≥ 3 and x ≤ −1: nothing');
  eq(L.overlap(vert, '≤', vert2, '≥').kind, 'region', 'x ≤ 3 and x ≥ −1: a strip');
  eq(L.overlap(vert, '≥', lineOf(3, 0, 3, 5), '>').kind, 'region', 'the same vertical line, both pointing right: the half plane');

  // the shaded polygon agrees with the exact test, for every line and every relation, over a lattice
  let polyBad = 0, polyN = 0, noFloat = 0, texts = 0;
  const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const pts5 = []; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) pts5.push([x, y]);
  const lines = new Map();
  for (let i = 0; i < pts5.length; i++) for (let j = i + 1; j < pts5.length; j++) {
    const l = L.line(pts5[i], pts5[j]);
    lines.set(L.equation(l, 'slope-intercept'), l);
  }
  const all = [...lines.values()];
  const samples = []; for (let x = -9.5; x <= 9.5; x += 0.75) for (let y = -9.5; y <= 9.5; y += 0.75) samples.push([x, y]);
  const BAD = /\+ −|− −|\b1x|(^|[^\d./])1y|NaN|undefined|\d\.\d{5,}|−0\b|Infinity/;
  for (const l of all) {
    for (const rel of L.RELS) {
      const poly = L.halfPlane(l, rel);
      const t = L.testInfo(l, rel);
      if (t.holds !== L.holds(l, t.p, rel)) polyBad++;
      // the test point is not on the boundary, and the sentence matches what shading does there
      const pin = inPoly(poly, t.p[0] + 1e-7, t.p[1] + 1e-7);
      if (pin !== t.holds) polyBad++;
      for (const sp of samples) {
        const exact = L.holds(l, [Math.round(sp[0] * 4) / 4, Math.round(sp[1] * 4) / 4], rel);
        // compare only points clear of the boundary: the polygon is floats
        const sx = Math.round(sp[0] * 4) / 4, sy = Math.round(sp[1] * 4) / 4;
        const dv = l.kind === 'vertical' ? sx - l.x.n / l.x.d : sy - (l.slope.n / l.slope.d * sx + l.intercept.n / l.intercept.d);
        if (Math.abs(dv) < 1e-6) continue;
        polyN++;
        if (inPoly(poly, sx, sy) !== exact) { polyBad++; if (polyBad < 4) console.log('    poly', L.inequalityText(l, rel), sx, sy); }
      }
      for (const s2 of [L.inequalityText(l, rel), t.text]) { texts++; if (BAD.test(s2)) { noFloat++; if (noFloat < 4) console.log('    text', s2); } }
    }
  }
  ok(all.length > 100, `the lattice gives ${all.length} different lines`);
  eq(polyBad, 0, `${all.length} lines × 4 relations: the shaded polygon, the exact test and the test-point sentence agree at ${polyN} points`);
  eq(noFloat, 0, `${texts} inequality and test sentences: no "+ −", no 1x, no float, no −0`);

  // every pair of lines on the lattice: exact intersection on both lines, relation consistent, overlap honest
  let pairs = 0, badOn = 0, badRel = 0, badTxt = 0, badOv = 0, badCount = { parallel: 0, perpendicular: 0, same: 0, none: 0, point: 0 };
  const onLine = (l, x, y) => l.kind === 'vertical' ? L.eq(x, l.x) : L.eq(y, L.add(L.mul(l.slope, x), l.intercept));
  for (const a of all) for (const b of all) {
    pairs++;
    const r = L.relation(a, b), I = L.intersect(a, b), rt = L.relationText(a, b);
    badCount[r]++;
    if (BAD.test(rt)) badTxt++;
    if (I.kind === 'point') {
      badCount.point++;
      if (!onLine(a, I.x, I.y) || !onLine(b, I.x, I.y) || BAD.test(I.text) || /\./.test(I.text)) { badOn++; if (badOn < 4) console.log('    ix', L.slopeIntercept(a), L.slopeIntercept(b), I.text); }
      if (r === 'parallel' || r === 'same') badRel++;
    } else if (I.kind !== r) badRel++;
    // perpendicular ⇔ m1 × m2 = −1, or one vertical and one horizontal
    const slopes = [a, b].map((l) => l.kind === 'vertical' ? null : l.slope);
    const perp = (slopes[0] && slopes[1]) ? L.eq(L.mul(slopes[0], slopes[1]), L.rat(-1)) : ((slopes[0] || slopes[1]) ? L.isZero(slopes[0] || slopes[1]) : false);
    if (perp !== (r === 'perpendicular')) badRel++;
  }
  eq([badOn, badRel, badTxt], [0, 0, 0], `${pairs} pairs of lines: the intersection is on both lines, parallel/same/perpendicular agree with the slopes, no bad text`);
  ok(badCount.parallel > 500 && badCount.perpendicular > 500 && badCount.same > 100 && badCount.none > 1000, `and the pairs include every kind (${JSON.stringify(badCount)})`);
  // an overlap that says "empty" has no common point on a fine grid; "line" has only points on the boundary
  const some = all.filter((_, i) => i % 3 === 0);
  const fine = []; for (let x = -10; x <= 10; x += 0.5) for (let y = -10; y <= 10; y += 0.5) fine.push([x, y]);
  let ovN = 0;
  for (const a of some) for (const b of some) for (const ra of ['≥', '<']) for (const rb of L.RELS) {
    const ov = L.overlap(a, ra, b, rb);
    if (ov.kind === 'region') continue;
    ovN++;
    const common = fine.filter((p) => L.holds(a, p, ra) && L.holds(b, p, rb));
    if (ov.kind === 'empty' && common.length) { badOv++; if (badOv < 4) console.log('    ov', L.inequalityText(a, ra), L.inequalityText(b, rb)); }
    if (ov.kind === 'line' && common.some((p) => !onLine(a, L.toRat(p[0]), L.toRat(p[1])))) badOv++;
    const area = L.polygonArea(L.overlapPolygon(a, ra, b, rb));
    if (area > 1e-6) badOv++;
  }
  eq(badOv, 0, `${ovN} empty or line-only overlaps: no common point off the boundary, and no area`);
  // and a region has area in the plane whenever it is a strip or a shared half plane
  eq(L.polygonArea(L.overlapPolygon(l1, '≥', l2, '≤')) > 1, true, 'the spec pair\'s overlap has area');
  ok(Math.abs(L.polygonArea(L.halfPlane(vert, '≥')) - 7 * 20) < 1e-9, 'x ≥ 3 shades 7 × 20 square units of the plane');
  ok(Math.abs(L.polygonArea(L.halfPlane(horiz, '≤')) - 240) < 1e-9, 'y ≤ 2 shades 20 × 12');

  // settings: the three switches are kept only when true
  eq(L.normalizeSettings({ two: true, prop: true, shade: true, half: true }), { half: true, form: 'slope-intercept', start: -2, two: true, prop: true, shade: true }, 'the three switches are read when true');
  eq(L.normalizeSettings({ two: 'yes', prop: 1, shade: null }), { half: false, form: 'slope-intercept', start: -2 }, 'a damaged switch is off and absent, so an older save looks the same');
  eq(L.normalizeSettings({ two: false }), { half: false, form: 'slope-intercept', start: -2 }, 'false is not stored');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
