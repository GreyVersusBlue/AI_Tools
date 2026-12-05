// drill-grade68.test.mjs — the seven grades 6-8 templates added on 2026-12-04
// (improvement list M03): two-step equations, distributive property,
// evaluating expressions, integer division, scientific notation, unit rate &
// proportions, square roots.
//
//   node Tools/math-drill-generator/test/drill-grade68.test.mjs
//
// Pure Node, no browser. Every answer is worked out again from the text the
// sheet prints (the problem is parsed; `answer` is never trusted), over 5,000
// seeded 30-problem sheets per type, with the bounds each type promises. The
// older templates' goldens are held by drill-frac-exp-eq.test.mjs and
// smoke-frac-exp-eq.mjs; this suite adds nothing to them.
//
// MDG_DIR=<folder> reads the modules from another folder (a mutant run).
// Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
/* mdg-generate.js and mdg-selfcheck.js read the seeded generator from _shared/rng.js (G04),
   which the page loads first; this sets globalThis.Rng the same way. */
import '../../../_shared/rng.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const MOD = process.env.MDG_DIR || path.join(dir, '..');
const g = {};
for (const f of ['mdg-generate.js', 'mdg-templates.js']) new Function('global', fs.readFileSync(path.join(MOD, f), 'utf8'))(g);
const G = g.MathDrillGenerate, T = g.MathDrillTemplates;

let passed = 0, failed = 0;
const fails = [];
const FAIL_CAP = 25;
const ok = (cond, what) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(what); if (fails.length <= FAIL_CAP) console.log('  FAIL ' + what); return false;
};
const eq = (a, b, what) => ok(a === b, `${what} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const group = name => console.log(`\n${name}`);

const SEEDS = Number(process.env.MDG_SEEDS || 5000);
const KEYS = ['twostep', 'distribute', 'evaluate', 'intdiv', 'scinot', 'unitrate', 'sqrt'];

/** The line the page prints for a problem (026's problemText, less markup). */
const printed = p => p.line ? p.line
  : p.expr ? p.expr + ' = _____'
  : (p.aText != null ? p.aText : p.a) + ' ' + p.symbol + ' ' + (p.bText != null ? p.bText : p.b) + ' = _____';
/** The line the answer key prints (026's keyLine). */
const keyed = p => p.keyText != null ? p.keyText : String(p.answerText != null ? p.answerText : p.answer);

import { solveTwoStep, expand, evaluate, intdiv, sciToStd, stdToSci, unitrate, sqrtOf, checkLine } from './_grade68-oracle.mjs';

/* ── 1. the spot checks the spec names ────────────────────────────────────── */
group('Spot checks (the oracle on the spec\'s examples)');
eq(solveTwoStep('3x + 5 = 20  x = _____').x, 5, '"3x + 5 = 20" → x = 5');
eq(solveTwoStep('x ÷ 4 − 2 = 6  x = _____').x, 32, '"x ÷ 4 − 2 = 6" → x = 32');
eq(expand('Expand: 4(3x − 5) = _____').text, '12x − 20', '"4(3x − 5)" → "12x − 20"');
eq(evaluate('Evaluate 2x² + 3 for x = 4:  _____').value, 35, '"Evaluate 2x² + 3 for x = 4" → 35');
eq(intdiv('-48 ÷ 6 = _____').q, -8, '"-48 ÷ 6" → -8');
eq(intdiv('56 ÷ (-7) = _____').q, -8, '"56 ÷ (-7)" → -8');
eq(stdToSci('45,000'), '4.5 × 10⁴', '45,000 → 4.5 × 10⁴');
eq(sciToStd('4.5 × 10⁴'), '45,000', '4.5 × 10⁴ → 45,000');
eq(stdToSci('0.0007'), '7 × 10⁻⁴', '0.0007 → 7 × 10⁻⁴');
eq(sciToStd('7 × 10⁻⁴'), '0.0007', '7 × 10⁻⁴ → 0.0007');
eq(sciToStd('3.2 × 10³'), '3,200', '3.2 × 10³ → 3,200');
eq(unitrate('$36 for 4 pounds = $_____ per pound').key, '$9', '"$36 for 4 pounds" → $9');
eq(unitrate('3/5 = x/20  x = _____').key, 'x = 12', '"3/5 = x/20" → x = 12');
eq(sqrtOf('√144 = _____').key, '12', '√144 → 12');
eq(sqrtOf('Between which two whole numbers is √50?  _____ and _____').key, '7 and 8', '√50 → "7 and 8"');

/* ── 2. the templates ─────────────────────────────────────────────────────── */
group('Templates');
for (const k of KEYS) eq(T.byKey(k).key, k, `"${k}" is a template`);
eq(T.TEMPLATES.length, new Set(T.TEMPLATES.map(t => t.key)).size, 'template keys stay unique');
{
  const keys = T.TEMPLATES.map(t => t.key);
  const at = keys.indexOf('equations');
  eq(keys.slice(at + 1, at + 8).join(','), KEYS.join(','), 'the seven come straight after One-Step Equations, in the spec\'s order');
}
for (const k of KEYS) ok(!G.isTrivial(G.generateProblems(T.byKey(k), 1, { seed: 1 })[0]), `"${k}" is never filtered as a trivial fact`);

/* ── 3. every answer, worked out again from the printed problem ──────────── */
group(`Every answer re-derived from the printed text (${SEEDS} sheets of 30 per type)`);
const forms = {};
for (const k of KEYS) {
  const t = T.byKey(k);
  let badCount = 0, dupSheets = 0, n = 0;
  const firstBad = [];
  forms[k] = new Set();
  for (let seed = 1; seed <= SEEDS; seed++) {
    const probs = G.generateProblems(t, 30, { seed });
    const lines = probs.map(printed);
    if (new Set(lines).size !== lines.length) dupSheets++;
    probs.forEach((p, i) => {
      n++;
      const line = lines[i], key = keyed(p);
      forms[k].add(p.form || 'one');
      const self = String(p.answerText != null ? p.answerText : p.answer);
      let why = null;
      why = checkLine(k, line, key);
      if (!why && /undefined|NaN/.test(line + key)) why = 'undefined or NaN';
      // the self-check formats read answerText: it must be the key's value
      if (!why && key !== self && key !== 'x = ' + self && key !== '$' + self) why = 'answerText ' + self + ' does not match the key ' + key;
      if (why) { badCount++; if (firstBad.length < 3) firstBad.push(`seed ${seed}: ${JSON.stringify(line)} → ${JSON.stringify(key)}: ${why}`); }
    });
  }
  ok(badCount === 0, `"${k}": all ${n} problems check out` + (firstBad.length ? ' — ' + firstBad.join('; ') : ''));
  eq(dupSheets, 0, `"${k}": no problem repeats on a 30-problem sheet`);
}
eq([...forms.twostep].sort().join(','), 'div+,div-,mul+,mul-', 'two-step: all four forms appear');
eq([...forms.evaluate].sort().join(','), 'minus,plus,square,twovar', 'evaluate: all four forms appear');
eq([...forms.scinot].sort().join(','), 'toSci,toStd', 'scientific notation: both directions appear');
eq([...forms.unitrate].sort().join(','), 'bottom,rate,top', 'unit rate: rates and both proportion unknowns appear');
eq([...forms.sqrt].sort().join(','), 'between,exact', 'square roots: exact and between appear');

/* ── 4. the shares the spec asks for ──────────────────────────────────────── */
group('Shares');
{
  // per draw (makeProblem), before a sheet's no-repeat rule reshapes the mix
  const count = (k, f) => {
    const t = T.byKey(k), rng = G.makeRng(4242);
    let hit = 0;
    for (let i = 0; i < 30000; i++) if (f(G.makeProblem(t.operation, t.operand1, t.operand2, rng))) hit++;
    return hit / 30000;
  };
  const near = (v, want, tol, what) => ok(Math.abs(v - want) < tol, `${what}: ${v.toFixed(3)} near ${want.toFixed(3)}`);
  near(count('scinot', p => p.b < 0), 1 / 3, 0.03, 'scientific notation: one in three small');
  near(count('scinot', p => p.form === 'toSci'), 1 / 2, 0.03, 'scientific notation: half each way');
  near(count('unitrate', p => p.form === 'rate'), 1 / 2, 0.03, 'unit rate: half rates');
  near(count('twostep', p => p.form === 'div-'), 1 / 4, 0.03, 'two-step: each form a quarter');
  near(count('sqrt', p => p.form === 'exact'), 2 / 3, 0.03, 'square roots: two in three exact');
}

/* ── 5. ranges a teacher sets are read ────────────────────────────────────── */
group('Custom ranges');
{
  const with_ = (k, o1, o2) => Object.assign({}, T.byKey(k), { operand1: o1, operand2: o2 });
  const all = (k, o1, o2, f) => G.generateProblems(with_(k, o1, o2), 30, { seed: 99 }).every(f);
  ok(all('twostep', { min: 5, max: 5 }, { min: 3, max: 3 }, p => p.form.startsWith('mul') ? p.answer === 5 && p.a === 3 : p.answer === 15 && p.a === 3), 'two-step: x (or x ÷ a) and a follow the ranges');
  ok(all('twostep', { min: 1, max: 1 }, { min: 0, max: 1 }, p => p.a === 2 && (p.form.startsWith('mul') ? p.answer === 1 : p.answer === 4)), 'two-step: a never under 2, x ÷ a never under 2');
  ok(all('distribute', { min: 7, max: 7 }, { min: 11, max: 11 }, p => p.a === 7 && p.b === 11), 'distributive: outer factor and constant follow the ranges');
  ok(all('distribute', { min: 0, max: 1 }, { min: 0, max: 0 }, p => p.a === 2 && p.b === 1), 'distributive: outer factor never under 2, constant never 0');
  ok(all('evaluate', { min: 9, max: 9 }, { min: 4, max: 4 }, p => p.a === 4 && (p.form === 'square' ? /x = 6/.test(p.line) : /x = 9/.test(p.line))), 'evaluate: x and a follow the ranges, x² stays at 6 or under');
  ok(all('intdiv', { min: 3, max: 3 }, { min: 5, max: 5 }, p => Math.abs(p.answer) === 3 && Math.abs(p.b) === 5), 'integer division: quotient and divisor follow the ranges');
  ok(all('intdiv', { min: 0, max: 1 }, { min: 1, max: 1 }, p => Math.abs(p.answer) === 2 && Math.abs(p.b) === 2), 'integer division: both at least 2');
  ok(all('unitrate', { min: 4, max: 4 }, { min: 6, max: 6 }, p => p.form !== 'rate' || (p.answer === 4 && p.b === 6)), 'unit rate: rate and quantity follow the ranges');
  ok(all('sqrt', { min: 20, max: 20 }, { min: 1, max: 1 }, p => p.form === 'exact' ? p.answer === 20 : p.answer === '20 and 21'), 'square roots: the root follows the range');
}

/* ── 6. a fixed seed prints the same sheet and key every time ─────────────── */
group('Fixed seed');
{
  const PINNED = {
    twostep: '3db1e66121c20fec',
    distribute: 'd5bda768b55e2097',
    evaluate: '922ebef19b5d927f',
    intdiv: 'e77df252ccfbd876',
    scinot: '242257c5aa00f608',
    unitrate: 'e16521f24fd74a5f',
    sqrt: '21a3349538f254dd'
  };
  const got = {};
  for (const k of KEYS) {
    const probs = G.generateProblems(T.byKey(k), 30, { seed: 20261204 });
    got[k] = crypto.createHash('sha256').update(JSON.stringify(probs.map(p => [printed(p), keyed(p)]))).digest('hex').slice(0, 16);
    eq(got[k], PINNED[k], `"${k}": seed 20261204 prints the pinned sheet and key`);
  }
  if (process.env.MDG_PRINT_PINS) console.log(JSON.stringify(got));
  // and the same twice in one run
  for (const k of KEYS) {
    const a = JSON.stringify(G.generateProblems(T.byKey(k), 30, { seed: 7 }));
    eq(JSON.stringify(G.generateProblems(T.byKey(k), 30, { seed: 7 })), a, `"${k}": the same seed gives the same sheet`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.slice(0, FAIL_CAP).join('\n  ')); process.exit(1); }
