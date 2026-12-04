// pbg-core.test.mjs — PercentModel, the pure core of 100 Percent Bar & Grid (M24), in Node.
//
//   node Tools/percent-bar-grid/test/pbg-core.test.mjs   (npm run test:percent-bar-grid-core)
//
// Pins the spec's values (35% of 80 is 28.00; 15% of $24.00 is $3.60; 12.5% of 80 is 10; 60 → 75 is
// +25%; 80 → 60 is −25%; 30 → 40 is about +33.3%; $40 at 25% off is $10.00 off and $30.00; $20.00
// plus 8% is $1.60 and $21.60; the grid for 35, 12.5 and 120), half-up rounding on integers, the
// readers of typed percents and amounts, the bar's sections, the number formats and the equation
// lines (the word "about" once for a rounded change, never for an exact one); then 3,000 seeded
// random cases: part plus remainder is the whole to the cent, and the reported change applied to
// the old amount gives the new one exactly when exact, otherwise within what a tenth-of-a-percent
// rounding allows. Then mutants: each change below to a copy of the source must make a check fail.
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

function checks(P, report) {
  let passed = 0, failed = 0;
  const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (report) console.log('  FAIL ' + m); return false; };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const pct = s => P.parsePercent(s).tenths;
  const amt = s => P.parseAmount(s).cents;
  try {
    // ---- the spec's values ----
    eq(P.part(amt('80'), pct('35')), { cents: 2800, exact: true }, '35% of 80 is 28.00');
    eq(P.formatAmount(P.part(amt('80'), pct('35')).cents, false), '28', '... written 28');
    eq(P.part(amt('$24.00'), pct('15')), { cents: 360, exact: true }, '15% of $24.00 is $3.60');
    eq(P.formatAmount(360, true), '$3.60', '... written $3.60');
    eq(P.part(amt('80'), pct('12.5')), { cents: 1000, exact: true }, '12.5% of 80 is 10');
    eq(P.change(amt('60'), amt('75')), { pct: 250, exact: true, direction: 'increase', diff: 1500 }, '60 to 75 is +25%');
    eq(P.change(amt('80'), amt('60')), { pct: 250, exact: true, direction: 'decrease', diff: 2000 }, '80 to 60 is -25%');
    eq(P.change(amt('30'), amt('40')), { pct: 333, exact: false, direction: 'increase', diff: 1000 }, '30 to 40 is about +33.3%');
    eq(P.formatPercent(333), '33.3%', '... written 33.3%');
    eq(P.discount(amt('40'), pct('25')), { off: 1000, sale: 3000, exact: true }, '$40 at 25% off: $10.00 off, $30.00');
    eq(P.withExtra(amt('20.00'), pct('8')), { extra: 160, total: 2160, exact: true }, '$20.00 plus 8%: $1.60, $21.60');
    const g35 = P.gridCells(350);
    eq([g35.full, g35.partial, g35.grids.length], [35, 0, 1], 'gridCells(35%): 35 full, no partial, one grid');
    const g125 = P.gridCells(125);
    eq([g125.full, g125.partial], [12, 0.5], 'gridCells(12.5%): 12 full, half of the next');
    const g120 = P.gridCells(1200);
    eq(g120.grids, [{ full: 100, partial: 0 }, { full: 20, partial: 0 }], 'gridCells(120%): 100, then 20 on a second grid');
    eq(P.gridCells(3000).grids.map(g => g.full), [100, 100, 100], '300%: three full grids');
    eq(P.gridCells(2005).grids, [{ full: 100, partial: 0 }, { full: 100, partial: 0 }, { full: 0, partial: 0.5 }], '200.5%: half a cell on the third grid');
    eq(P.gridCells(0).grids, [{ full: 0, partial: 0 }], '0%: one empty grid');
    eq(P.gridCells(1000).grids.length, 1, '100% is one full grid, not two');
    eq([P.gridCells(3001), P.gridCells(-1), P.gridCells(12.5)], [null, null, null], 'out of range or not tenths: no grid');

    // ---- half up on integers ----
    eq(P.part(amt('7'), pct('12.5')), { cents: 88, exact: false }, '12.5% of 7 is 0.875, rounded up to 0.88');
    eq(P.part(amt('1'), pct('0.5')), { cents: 1, exact: false }, '0.5% of 1 is 0.005, half up to 0.01');
    eq(P.part(amt('1'), pct('0.4')), { cents: 0, exact: false }, '0.4% of 1 is 0.004, down to 0');
    eq(P.roundDiv(5, 10), 1, 'a half goes up');
    eq(P.roundDiv(4, 10), 0, 'under a half goes down');
    eq(P.change(amt('3'), amt('1')), { pct: 667, exact: false, direction: 'decrease', diff: 200 }, '3 to 1 is about -66.7%');
    eq(P.change(amt('5'), amt('5')).direction, 'none', 'no change');
    eq(P.change(0, 100), null, 'a change from 0 has no percent');
    eq(P.discount(amt('19.99'), pct('15')), { off: 300, sale: 1699, exact: false }, '$19.99 at 15% off: $2.9985 → $3.00 off, $16.99');
    eq(P.withExtra(amt('47.50'), pct('18')), { extra: 855, total: 5605, exact: true }, '$47.50 plus 18%: $8.55, $56.05');

    // ---- reading typed values ----
    eq(['35', '12.5', '0', '300', '7.', '.5', '12.50', ' 35% '].map(pct), [350, 125, 0, 3000, 70, 5, 125, 350], 'percents typed several ways');
    ok(['', 'abc', '300.1', '-5', '12.25', '1e2', '1000'].every(s => P.parsePercent(s).error), 'bad percents get a reason');
    eq(['80', '$24.00', '1,200.5', '0.07', '$ 3', '24.', '.5'].map(amt), [8000, 2400, 120050, 7, 300, 2400, 50], 'amounts typed several ways');
    ok(['', 'x', '-4', '−4', '1.005', '$', '1.2.3', '9999999999999'].every(s => P.parseAmount(s).error), 'bad amounts get a reason');

    // ---- the bar ----
    const s35 = P.barSegments(350);
    eq(s35.length, 10, 'ten sections up to 100%');
    eq(s35.map(s => s.fill), [1, 1, 1, 0.5, 0, 0, 0, 0, 0, 0], '35%: three and a half sections');
    eq(P.barSegments(1200).length, 12, '120%: the bar runs on to 120%');
    eq(P.barSegments(1080).map(s => s.fill).slice(9), [1, 0.8], '108%: the eleventh section is 0.8 full');
    eq(P.barScale(1000), 1000, '100% needs no extension');
    eq([P.barScale(1001), P.barScale(1080), P.barScale(3000)], [1100, 1100, 3000], 'past 100% the bar extends to the next whole 10%');
    eq(P.barSegments(0).every(s => s.fill === 0), true, '0%: nothing shaded');

    // ---- writing numbers ----
    eq([P.formatAmount(1234567, true), P.formatAmount(1234560, false), P.formatAmount(5, false), P.formatAmount(-250, false), P.formatAmount(0, true)],
      ['$12,345.67', '12,345.6', '0.05', M + '2.5', '$0.00'], 'amounts');
    eq([350, 125, 1200, 5, 0, 3000].map(P.decimalOf), ['0.35', '0.125', '1.2', '0.005', '0', '3'], 'percents as decimals');
    eq([350, 125, 0, 3000].map(P.formatPercent), ['35%', '12.5%', '0%', '300%'], 'percents');

    // ---- the equation lines ----
    const e1 = P.equation.of(8000, 350, false);
    eq([e1.line, e1.work, e1.about], ['35% of 80 = 28', '0.35 × 80 = 28', false], 'percent of: the spec\'s line');
    const e1m = P.equation.of(2400, 150, true);
    eq(e1m.line, '15% of $24.00 = $3.60', 'percent of, in dollars');
    const e1r = P.equation.of(700, 125, false);
    ok(e1r.line === '12.5% of 7 ≈ 0.88' && /rounded to the nearest hundredth/.test(e1r.work) && e1r.about, 'a rounded part says so');
    const e2 = P.equation.change(3000, 4000, false);
    ok(e2.line === 'From 30 to 40: about +33.3% (a 33.3% increase)', 'change 30 to 40 line: ' + e2.line);
    eq((e2.line.match(/about/g) || []).length, 1, '"about" once in the line');
    ok(/10 ÷ 30 ≈ 0.333 = 33.3%/.test(e2.work), 'change work: 10 ÷ 30 ≈ 0.333 = 33.3%');
    const e2d = P.equation.change(8000, 6000, false);
    ok(e2d.line === 'From 80 to 60: ' + M + '25% (a 25% decrease)' && !/about/.test(e2d.line + e2d.work + e2d.spoken), 'an exact decrease says no "about": ' + e2d.line);
    ok(/80 − 60 = 20; {2}20 ÷ 80 = 0.25 = 25%/.test(e2d.work), 'decrease work: 80 − 60 = 20; 20 ÷ 80 = 0.25 = 25%');
    eq(P.equation.change(500, 500, false).line, 'From 5 to 5: no change (0%)', 'no change line');
    const e3 = P.equation.discount(4000, 250);
    eq([e3.line, e3.work], ['25% off $40.00: $10.00 off, sale price $30.00', '0.25 × $40.00 = $10.00;  $40.00 − $10.00 = $30.00'], 'discount line and work');
    const e4 = P.equation.extra(2000, 80);
    eq([e4.line, e4.work], ['$20.00 plus 8%: $1.60 extra, total $21.60', '0.08 × $20.00 = $1.60;  $20.00 + $1.60 = $21.60'], 'tax line and work');
    const e3r = P.equation.discount(1999, 150);
    ok(/rounded to the nearest cent/.test(e3r.work) && e3r.line === '15% off $19.99: about $3.00 off, sale price $16.99', 'a rounded discount says so: ' + e3r.line);
    eq(P.equation.extra(1999, 75).line, '$19.99 plus 7.5%: about $1.50 extra, total $21.49', 'a rounded tax says so');
    const tiny = P.equation.change(10000, 10001, false);
    ok(tiny.line === 'From 100 to 100.01: less than 0.1% (a very small increase)' && !/ 0%/.test(tiny.line + tiny.work), 'a change under 0.05% never says 0%: ' + tiny.line + ' | ' + tiny.work);

    // ---- 3,000 random cases ----
    const rng = mulberry32(20261203);
    let bad = '';
    for (let i = 0; i < 3000 && !bad; i++) {
      const whole = Math.floor(rng() * 10000000);           // up to $99,999.99
      const p = Math.floor(rng() * 3001);
      const pt = P.part(whole, p);
      const exactPart = whole * p / 1000;
      if (Math.abs(pt.cents - exactPart) > 0.5 + 1e-9) bad = `part ${whole} ${p} off by more than half a cent`;
      if (pt.exact !== Number.isInteger(exactPart)) bad = `part ${whole} ${p} exact flag`;
      if (p <= 1000) {
        const d = P.discount(whole, p);
        if (d.off + d.sale !== whole) bad = `discount ${whole} ${p}: off + sale is not the whole`;
        if (d.sale < 0) bad = `discount ${whole} ${p}: negative sale`;
      }
      const x = P.withExtra(whole, p);
      if (x.total - x.extra !== whole) bad = `extra ${whole} ${p}: total − extra is not the whole`;
      const old = 1 + Math.floor(rng() * 1000000), now = Math.floor(rng() * 2000000);
      const c = P.change(old, now);
      const sign = c.direction === 'decrease' ? -1 : 1;
      const back = old + sign * old * c.pct / 1000;   // applying the reported percent to old
      const slack = c.exact ? 1e-9 : old * 0.5 / 1000 + 1e-9;   // half a tenth of a percent of old
      if (Math.abs(back - now) > slack) bad = `change ${old} → ${now}: reported ${c.pct} gives ${back}`;
      if (c.exact && Math.abs(back - now) > 1e-9) bad = `exact change ${old} → ${now} does not invert to the cent`;
    }
    ok(!bad, '3,000 random cases: ' + (bad || 'all hold'));

    ok(!/Math\.random/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'no Math.random in the core');
  } catch (e) {
    failed++; if (report) console.log('  FAIL threw: ' + (e && e.stack || e));
  }
  return { passed, failed };
}

console.log('100 PercentModel: the spec\'s values, rounding, typed values, bar, formats, equations, 3,000 random cases');
const real = checks(load(SRC), true);

// ---- mutants: each must be caught ----
const MUTANTS = [
  ['round down', 'return Math.floor((2 * n + d) / (2 * d));', 'return Math.floor(n / d);'],
  ['round half down', 'return Math.floor((2 * n + d) / (2 * d));', 'return Math.ceil((2 * n - d) / (2 * d));'],
  ['percent over 1000', 'return { cents: roundDiv(n, 1000), exact: n % 1000 === 0 };', 'return { cents: roundDiv(n, 100), exact: n % 100 === 0 };'],
  ['change over new', 'pct: roundDiv(n, old),', 'pct: roundDiv(n, Math.max(1, now)),'],
  ['change never inexact', 'exact: n % old === 0,', 'exact: true,'],
  ['sale adds', 'return { off: p.cents, sale: price - p.cents, exact: p.exact };', 'return { off: p.cents, sale: price + p.cents, exact: p.exact };'],
  ['partial dropped', "grids.push({ full: Math.floor(here / 10), partial: (here % 10) / 10 });", "grids.push({ full: Math.floor(here / 10), partial: 0 });"],
  ['grid holds 120', 'var here = Math.min(left, 1000);', 'var here = Math.min(left, 1200);'],
  ['two decimals of percent', "if (frac.length > 1 && /[1-9]/.test(frac.slice(1)))", "if (frac.length > 2 && /[1-9]/.test(frac.slice(2)))"],
  ['300 cap gone', 'if (tenths > MAX_TENTHS)', 'if (tenths > 99999)'],
  ['cents third digit', "if (frac.length > 2 && /[1-9]/.test(frac.slice(2))) return { error: 'An amount", "if (frac.length > 3 && /[1-9]/.test(frac.slice(3))) return { error: 'An amount"],
  ['no about', "(c.exact ? '' : 'about ')", "''"],
  ['bar to the next 100%', 'return Math.max(1000, Math.ceil(pct / 100) * 100);', 'return Math.max(1000, Math.ceil(pct / 1000) * 1000);'],
  ['bar sections of 20', 'for (var from = 0; from < scale; from += 100)', 'for (var from = 0; from < scale; from += 200)'],
  ['hyphen minus', "var MINUS = '\u2212';", "var MINUS = '-';"],
  ['decimal loses a place', "while (r.length < 3) r = '0' + r;", "while (r.length < 2) r = '0' + r;"],
  ['money drops cents', "if (money) s = '$' + whole + '.' + frac;", "if (money) s = '$' + whole;"],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { real.failed++; console.log(`  FAIL mutant "${name}": its text is not in the source`); continue; }
  let r;
  try { r = checks(load(SRC.replace(from, to)), false); } catch (e) { r = { failed: 1 }; }
  if (r.failed) caught++; else { real.failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`  ${caught} of ${MUTANTS.length} mutants caught`);
console.log(`${real.passed} passed, ${real.failed} failed`);
process.exit(real.failed ? 1 : 0);
