// pbg-money.test.mjs — the Money tab's arithmetic in PercentModel (AI-473, WM20), in Node.
//
//   node Tools/percent-bar-grid/test/pbg-money.test.mjs   (npm run test:percent-bar-grid-money)
//
// Pins the spec's values ($1,000 at 5% for 3 years: simple $1,150.00, compound $1,157.63; markup $40 at 25%
// is $50; 6% commission on $2,500 is $150; percent error 9.5 against 9.8 is 3.1%, rounded), the words
// (year 1 is the same for both; "1 year", never "1 years"; "about" only when rounded; an accepted value of 0
// is refused; a negative accepted value divides by its size), and that money is exact: 5,000 seeded random
// cases are checked against a second implementation written in exact fractions (numerator and denominator,
// reduced, rounded half up by comparing with one half), and the highest principal at the highest rate for 30
// years passes 2^53 with the right digits (BigInt). Then mutants: each change to a copy of the source must
// make a check fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pbg-core.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const M = '−';
function load(src) { const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.PercentModel; }
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---- the second implementation: exact fractions, no shared helper with the page ---- */
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
class Frac {
  constructor(n, d = 1n) { const g = gcd(n < 0n ? -n : n, d) || 1n; this.n = n / g; this.d = d / g; }
  times(o) { return new Frac(this.n * o.n, this.d * o.d); }
  plus(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  /* the nearest integer, a half going up: floor(x) + 1 when the fraction part is >= 1/2 */
  roundHalfUp() { const fl = this.n / this.d; const rem = this.n - fl * this.d; return 2n * rem >= this.d ? fl + 1n : fl; }
}
function refInterest(cents, tenths, years) {
  const P = BigInt(cents), r = new Frac(BigInt(tenths), 1000n), out = [{ s: P, c: P }];
  let bal = P;
  for (let y = 1; y <= years; y++) {
    const simple = new Frac(P).plus(new Frac(P).times(r).times(new Frac(BigInt(y)))).roundHalfUp();
    bal = new Frac(bal).times(new Frac(1n).plus(r)).roundHalfUp();
    out.push({ s: simple, c: bal });
  }
  return out;
}

let passed = 0, failed = 0;
function ok(c, m) { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } return !!c; }
function eq(a, b, m) { return ok(JSON.stringify(a, (k, v) => typeof v === 'bigint' ? v + 'n' : v) === JSON.stringify(b, (k, v) => typeof v === 'bigint' ? v + 'n' : v), `${m} (got ${String(a)}, want ${String(b)})`); }

function checks(P, quiet) {
  const before = failed;
  const f = P.formatBig;
  // ---- the spec's values
  const d = P.interest(100000, 50, 3);
  eq(f(d.simple, true), '$1,150.00', '$1,000 at 5% for 3 years: simple');
  eq(f(d.compound, true), '$1,157.63', '... compound');
  eq(f(d.gap, true), '$7.63', '... the gap');
  eq(d.rows.map(r => f(r.compound, true)), ['$1,000.00', '$1,050.00', '$1,102.50', '$1,157.63'], 'each compound year');
  eq(d.rows.map(r => f(r.simple, true)), ['$1,000.00', '$1,050.00', '$1,100.00', '$1,150.00'], 'each simple year');
  eq([d.roundedSimple, d.roundedCompound], [false, true], 'compound was rounded (1,157.625), simple was not');
  eq(P.simpleBalances(100000, 50, 3).map(String), ['100000', '105000', '110000', '115000'], 'simpleBalances');
  eq(P.compoundBalances(100000, 50, 3).map(String), ['100000', '105000', '110250', '115763'], 'compoundBalances');
  eq(P.markup(4000, 250), { markup: 1000, price: 5000, exact: true }, 'markup $40 at 25%');
  eq(P.commission(250000, 60), { pay: 15000, exact: true }, 'commission 6% of $2,500');
  const pe = P.percentError(950, 980);
  eq([pe.pct, pe.exact, pe.direction, pe.diff], [31, false, 'low', 30], 'percent error 9.5 vs 9.8 is 3.1%, rounded');
  eq(P.percentError(500, 500), { pct: 0, exact: true, diff: 0, den: 500, direction: 'none' }, 'equal values: 0%, exact');
  eq(P.percentError(5, 0), null, 'an accepted value of 0 has no percent error');
  eq(P.percentError(-500, -400).pct, 250, 'negative accepted: −5 against −4 is 25%');
  eq(P.percentError(-100, 100).pct, 2000, '−1 against 1 is 200%');

  // ---- rounding signs and a gap that is only rounding
  const w1 = P.equation.interest(95600, 16, 30).work;
  ok(/× 30 = \$458\.88 interest, so/.test(w1) && !/458\.88 interest \(rounded/.test(w1), '$956 at 1.6% for 30 years: simple interest is exactly $458.88, "=" and no "rounded"');
  ok(/rounded to the cent each year ≈ \$1,539\.11/.test(w1), '... and compound, which was rounded, says ≈');
  ok(/rounded to the cent each year = \$1\.00$/.test(P.equation.interest(100, 0, 5).work), 'nothing rounded: "=", the method still says rounded each year');
  ok(/≈ \$3,125\.63 interest \(rounded to the cent\)/.test(P.equation.interest(250050, 125, 10).work), 'simple interest that was rounded: ≈ and "rounded to the cent"');
  ok(/rounded to the cent each year ≈ \$1,157\.63/.test(P.equation.interest(100000, 50, 3).work) && /× 3 = \$150\.00 interest/.test(P.equation.interest(100000, 50, 3).work), '$1,157.625 shown as ≈ $1,157.63, simple $150.00 exact');
  const neg = P.equation.interest(1200, 2, 3);
  ok(neg.result.gap < 0n, '$12 at 0.2% for 3 years: compound ends a cent under simple');
  ok(/only by rounding to the cent/.test(neg.gapWords) && !/more than/.test(neg.gapWords) && !/-\$|−\$/.test(neg.gapWords + neg.spoken), '... the sentence never says a negative "more"');
  eq(neg.result.rows.map(r => P.gapCell(r.gap)), ['$0.00', '$0.00', 'rounding', 'rounding'], '... and the table says "rounding", not a negative gap');
  let negCases = 0, negBad = 0;
  for (let c = 100; c <= 5000; c += 37) for (const r of [1, 2, 3, 5, 8, 13]) for (const y of [2, 3, 4, 5, 10]) { const e = P.equation.interest(c, r, y); if (e.result.gap < 0n) { negCases++; if (/more than/.test(e.gapWords) || /-\$|−\$/.test(e.spoken)) negBad++; } }
  ok(negCases > 20 && negBad === 0, `... over ${negCases} rounding-only cases none says "more" or shows a minus`);

  // ---- words
  const e3 = P.equation.interest(100000, 50, 3);
  eq(e3.line, '$1,000.00 at 5% for 3 years: simple $1,150.00, compound $1,157.63', 'the interest line names every value');
  ok(/rounded to the cent each year/.test(e3.work), 'compound says each year is rounded to the cent');
  ok(!/\(rounded/.test(P.equation.interest(100000, 0, 2).work), 'no "(rounded" note on a simple value that was exact');
  ok(/for 1 year:/.test(P.equation.interest(100000, 50, 1).line) && !/1 years/.test(P.equation.interest(100000, 50, 1).spoken), 'one year, never "1 years"');
  ok(/Year 1 is the same for both/.test(P.equation.interest(100000, 50, 1).gapWords), 'year 1 is equal and the page says so');
  ok(/Nothing grows/.test(P.equation.interest(100000, 0, 5).gapWords), '0%: nothing grows');
  ok(/more than simple/.test(e3.gapWords) && /\$7\.63/.test(e3.gapWords), 'the gap in words');
  ok(!/\.\d{1}[^\d]/.test(P.equation.interest(100050, 50, 1).line.replace(/\$[\d,]+\.\d\d/g, '')), 'no $1000.5: every amount has two places and commas');
  eq(P.equation.markup(4000, 250).line, '$40.00 cost plus 25% markup: $10.00 markup, selling price $50.00', 'markup line');
  eq(P.equation.commission(250000, 60).line, '6% commission on $2,500.00 of sales: $150.00', 'commission line');
  eq(P.equation.commission(100, 1).line, '0.1% commission on $1.00 of sales: less than 1 cent', 'a commission under a cent says so, not "about $0.00"');
  const eE = P.equation.error(950, 980);
  eq(eE.line, 'Measured 9.5, accepted 9.8: percent error about 3.1%', 'error line says about when rounded');
  eq(P.equation.error(500, 400).line, 'Measured 5, accepted 4: percent error 25%', '... and not when exact');
  ok(!/about/.test(P.equation.error(500, 400).spoken), '... nor in what is spoken');
  eq(P.equation.error(5, 0), null, 'the equation refuses an accepted value of 0');
  ok(/\(−5\)/.test(P.equation.error(-500, -400).work) && /size of the accepted value/.test(P.equation.error(-500, -400).work), 'a negative accepted value: brackets and its size');
  ok(P.equation.error(-500, -400).line.includes(M + '5'), 'a real minus sign, not a hyphen');
  ok(/less than 0\.1%/.test(P.equation.error(100000001, 100000000).line), 'a tiny error says "less than 0.1%", never 0%');
  eq(P.equation.error(100000, 1).line, 'Measured 1,000, accepted 0.01: percent error 9,999,900%', 'a big percent has separators');
  eq(P.equation.error(99999999999, 1).line.includes(','), true, 'a huge percent error gets thousands separators');

  // ---- readers
  eq(P.parseYears('30'), { years: 30 }, '30 years'); ok(P.parseYears('31').error && P.parseYears('0').error && P.parseYears('2.5').error && P.parseYears('').error, 'years: 0, 31, 2.5 and blank refused');
  eq(P.parseRate('50'), { tenths: 500 }, '50% rate'); ok(!!P.parseRate('50.1').error && !!P.parseRate('-1').error && /0% to 50%/.test(P.parseRate('51').error), 'a rate past 50 or below 0 is refused, with the limit');
  eq(P.parsePrincipal('1'), { cents: 100 }, '$1 principal'); eq(P.parsePrincipal('1,000,000'), { cents: 100000000 }, '$1,000,000 principal');
  ok(/\$1 to \$1,000,000/.test(P.parsePrincipal('0.99').error) && !!P.parsePrincipal('1000000.01').error && !!P.parsePrincipal('0').error, 'a principal under $1 or over $1,000,000 is refused, with the limit');
  ok(!!P.parseCommission('101').error, 'a commission past 100% is refused');
  eq(P.parseValue('-4.5'), { hund: -450 }, '-4.5'); eq(P.parseValue('−4.50'), { hund: -450 }, 'a real minus sign is read'); eq(P.parseValue('1,234.5'), { hund: 123450 }, 'commas');
  eq(P.parseValue('-0').hund === 0 && !Object.is(P.parseValue('-0').hund, -0), true, '-0 is 0'); ok(!!P.parseValue('1.234').error && !!P.parseValue('x').error && !!P.parseValue('').error, 'three decimals, text and blank refused');

  // ---- BigInt: the highest principal at the highest rate for 30 years
  const hi = P.interest(P.MAX_CENTS, 1000, 30);   // the core takes any size; the page limits it to $1,000,000 and 50%
  const want = BigInt(P.MAX_CENTS) * 2n ** 30n;
  eq(hi.compound, want, 'highest principal, 100%, 30 years: exactly principal x 2^30');
  ok(hi.compound > BigInt(Number.MAX_SAFE_INTEGER), '... which is past 2^53, so a Number would have lost digits');
  eq(f(hi.compound, true), '$1,073,741,823,989,262,581.76', '... and prints whole');
  eq(hi.simple, BigInt(P.MAX_CENTS) * 31n, 'simple at 100% for 30 years is principal x 31');
  for (const y of [1, 10, 30]) eq(P.interest(P.MAX_CENTS, 999, y).rows.length, y + 1, `rows for ${y} years`);

  // ---- 5,000 random cases against the fraction implementation
  const rnd = mulberry32(473);
  let bad = 0;
  for (let i = 0; i < 5000; i++) {
    const cents = rnd() < 0.2 ? Math.floor(rnd() * 10000) : Math.floor(rnd() * (rnd() < 0.5 ? 1e8 : P.MAX_CENTS));
    const tenths = Math.floor(rnd() * 1001);
    const years = 1 + Math.floor(rnd() * 30);
    const mine = P.interest(cents, tenths, years), ref = refInterest(cents, tenths, years);
    for (let y = 0; y <= years; y++) {
      if (mine.rows[y].simple !== ref[y].s || mine.rows[y].compound !== ref[y].c || mine.rows[y].gap !== ref[y].c - ref[y].s) { bad++; if (bad < 4) console.log(`    case ${cents} ${tenths} ${years} year ${y}`); break; }
    }
    // percent error against a fraction check: pct = round(1000 |m-a| / |a|) half up
    const m = Math.floor(rnd() * 2e6) - 1e6, a = Math.floor(rnd() * 2e6) - 1e6;
    if (a !== 0) {
      const r = P.percentError(m, a), want2 = new Frac(BigInt(Math.abs(m - a)) * 1000n, BigInt(Math.abs(a))).roundHalfUp();
      if (BigInt(r.pct) !== want2) bad++;
      if (r.exact !== (BigInt(Math.abs(m - a)) * 1000n % BigInt(Math.abs(a)) === 0n)) bad++;
    }
  }
  eq(bad, 0, '5,000 random cases agree with the exact-fraction code (interest and percent error)');
  if (!quiet) console.log(`  ${passed} passed, ${failed} failed so far`);
  return failed - before;
}

console.log('100 Percent Bar & Grid, Money tab: exact interest, markup, commission, percent error');
checks(load(SRC));
const realPassed = passed;

/* ---- mutants: each must make some check fail ---- */
const MUTANTS = [
  ['simple built by adding rounded yearly amounts', 'simple.push(P + roundDivBig(sn, 1000n));', 'simple.push(simple[y - 1] + roundDivBig(P * R, 1000n));'],
  ['compound rounds down', 'compound.push(roundDivBig(cn, 1000n));', 'compound.push(cn / 1000n);'],
  ['compound rounds a half down', 'compound.push(roundDivBig(cn, 1000n));', 'compound.push((cn + 499n) / 1000n);'],
  ['compound worked in Number (loses digits)', 'var cn = compound[y - 1] * (1000n + R);', 'var cn = BigInt(Number(compound[y - 1]) * Number(1000n + R));'],
  ['percent error divides by measured', 'var diff = Math.abs(measured - accepted), den = Math.abs(accepted)', 'var diff = Math.abs(measured - accepted), den = Math.abs(measured || 1)'],
  ['percent error divides by a signed accepted', 'den = Math.abs(accepted), n = diff * 1000;', 'den = accepted, n = diff * 1000;'],
  ['an accepted 0 is allowed', 'if (accepted === 0) return null;', 'if (accepted === -1) return null;'],
  ['simple always says it was rounded', 'roundedSimple = sn % 1000n !== 0n;', 'roundedSimple = true;'],
  ['a negative gap is called "more"', 'if (d.gap < 0n) gapWords =', 'if (d.gap < -9n) gapWords ='],
  ['compound never says it was rounded', "(d.roundedCompound ? ' ≈ ' : ' = ')", "' = '"],
  ['"1 years"', "return n + (n === 1 ? ' year' : ' years');", "return n + ' years';"],
  ['about always shown', "(about ? 'about ' : '') + pcs", "'about ' + pcs"],
  ['markup taken from the price', 'var e = withExtra(cost, pct);', 'var e = withExtra(cost + 1, pct);'],
  ['a hyphen for a minus', "var MINUS = '−';", "var MINUS = '-';"],
  ['no thousands separators', "return s.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');", 'return s;'],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { failed++; console.log('  FAIL mutant text not found: ' + name); continue; }
  const before = failed, bp = passed;
  let threw = false;
  const log = console.log; console.log = () => {};
  try { checks(load(SRC.replace(from, to)), true); } catch { threw = true; }
  console.log = log;
  const hit = threw || failed > before;
  failed = before; passed = bp;               // the mutant's own failures are the point
  if (hit) caught++; else { failed++; console.log('  FAIL mutant not caught: ' + name); }
}
console.log(`${realPassed} checks passed on the real source, ${caught} of ${MUTANTS.length} mutants caught`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
