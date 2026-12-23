// drill-algebra.test.mjs — the eight algebra templates added on 2026-12-23 (wishlist WM17):
// Combining Like Terms, Multi-Step Equations, One-Variable Inequalities, Function Notation f(x),
// Multiplying Binomials, Factoring Trinomials, Exponent Rules (simplify), Slope from Two Points.
//
//   node Tools/math-drill-generator/test/drill-algebra.test.mjs
//
// Pure Node, no browser. Every key is worked out again from the text the sheet prints (the line is
// parsed and solved by _algebra-oracle.mjs; `answer` is never trusted) over 5,000 seeded 30-problem
// sheets per type. Also: the form each prompt promises (standard form, x term first, factors in
// order, positive exponents only, simplest fraction), no "1x" / "0x" / "+ -" / ASCII hyphen, no
// repeated problem on a sheet, categories (signs, sizes, inequality direction) even by position, and
// the older templates' draws unchanged (their goldens are held by the other drill suites).
//
// MDG_DIR=<folder> reads the modules from another folder (a mutant run). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../../_shared/rng.js';
import { checkLine, slopeKey, fullFromShort } from './_algebra-oracle.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const MOD = process.env.MDG_DIR || path.join(dir, '..');
const g = {};
for (const f of ['mdg-generate.js', 'mdg-templates.js', 'mdg-selfcheck.js']) new Function('global', fs.readFileSync(path.join(MOD, f), 'utf8'))(g);
const G = g.MathDrillGenerate, T = g.MathDrillTemplates, S = g.MathDrillSelfCheck;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, what) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(what); if (fails.length <= 25) console.log('  FAIL ' + what); return false;
};
const eq = (a, b, what) => ok(a === b, `${what} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const group = name => console.log(`\n${name}`);

const SEEDS = Number(process.env.MDG_SEEDS || 5000);
const KEYS = ['liketerms', 'multistep', 'ineq', 'binomials', 'factor', 'exprules', 'fnotation', 'slope2pt'];
const LABELS = ['Combining Like Terms', 'Multi-Step Equations', 'One-Variable Inequalities',
  'Multiplying Binomials', 'Factoring Trinomials', 'Exponent Rules (simplify)', 'Function Notation f(x)', 'Slope from Two Points'];
const printed = p => p.line;
const keyed = p => p.keyText != null ? p.keyText : String(p.answerText);

/* ── 1. the oracle on examples worked by hand ─────────────────────────────── */
group('Spot checks (the oracle on worked examples)');
const spot = (k, line, key) => eq(checkLine(k, line, key), null, `${k}: ${line} → ${key}`);
const spotBad = (k, line, key) => ok(checkLine(k, line, key) !== null, `${k}: a wrong key is caught: ${line} → ${key}`);
spot('liketerms', 'Simplify (x term first): 4x + 3 − 2x + 7 = _____', '2x + 10');
spotBad('liketerms', 'Simplify (x term first): 4x + 3 − 2x + 7 = _____', '2x + 4');
spot('multistep', 'Solve: 2(x + 3) − 4 = 12   x = _____', 'x = 5');
spot('multistep', 'Solve: 5x + 3 = 2x − 9   x = _____', 'x = −4');
spotBad('multistep', 'Solve: 5x + 3 = 2x − 9   x = _____', 'x = 4');
spot('ineq', 'Solve: −3x + 5 > 14   x _____', 'x < −3');
spotBad('ineq', 'Solve: −3x + 5 > 14   x _____', 'x > −3');
spot('ineq', 'Solve: 2x − 1 ≤ 9   x _____', 'x ≤ 5');
spot('fnotation', 'If f(x) = 2x² − 5, then f(−3) = _____', 'f(−3) = 13');
spot('fnotation', 'For f(x) = 3x − 2, find x when f(x) = 10:  x = _____', 'x = 4');
spot('binomials', 'Multiply (standard form): (2x + 3)(x − 5) = _____', '2x² − 7x − 15');
spot('binomials', 'Multiply (standard form): (x + 3)(x − 3) = _____', 'x² − 9');
spot('factor', 'Factor into two binomials (either order; write a repeated factor twice): x² − 3x − 10 = _____', '(x − 5)(x + 2)');
spotBad('factor', 'Factor into two binomials (either order; write a repeated factor twice): x² − 3x − 10 = _____', '(x + 2)(x − 5)');
spot('factor', 'Factor into two binomials (either order; write a repeated factor twice): x² + 6x + 9 = _____', '(x + 3)(x + 3)');
spot('exprules', 'Simplify (positive exponents only): x⁵ · x³ = _____', 'x⁸');
spot('exprules', 'Simplify (positive exponents only): (x²)⁴ = _____', 'x⁸');
spot('exprules', 'Simplify (positive exponents only): x⁻² = _____', '1/x²');
spot('exprules', 'Simplify (positive exponents only): x³ ÷ x⁷ = _____', '1/x⁴');
spot('exprules', 'Simplify (positive exponents only): x⁶ ÷ x⁶ = _____', '1');
spot('exprules', 'Simplify (positive exponents only): x⁷ ÷ x⁶ = _____', 'x');
spot('slope2pt', 'Slope of the line through (2, 1) and (6, 9), as an integer or a fraction in lowest terms (no mixed numbers): m = _____', 'm = 2');
spot('slope2pt', 'Slope of the line through (−3, 4) and (5, −2), as an integer or a fraction in lowest terms (no mixed numbers): m = _____', 'm = −3/4');
spot('slope2pt', 'Slope of the line through (1, 5) and (4, 5), as an integer or a fraction in lowest terms (no mixed numbers): m = _____', 'm = 0');
spotBad('slope2pt', 'Slope of the line through (1, 5) and (4, 5), as an integer or a fraction in lowest terms (no mixed numbers): m = _____', 'm = undefined');
eq(slopeKey(6, -8), '−3/4', 'slopeKey(6, −8)');
eq(slopeKey(-6, -3), '2', 'slopeKey(−6, −3)');
spotBad('liketerms', 'Simplify (x term first): 4x + -3 = _____', '4x − 3');

/* ── 2. the templates ─────────────────────────────────────────────────────── */
group('Templates');
for (let i = 0; i < KEYS.length; i++) { eq(T.byKey(KEYS[i]).key, KEYS[i], `"${KEYS[i]}" is a template`); eq(T.byKey(KEYS[i]).label, LABELS[i], `"${KEYS[i]}" label`); }
for (const k of KEYS) ok(T.byKey(k).maxColumns >= 2 && T.byKey(k).maxColumns <= 4, `"${k}" caps its columns (${T.byKey(k).maxColumns}) for its long problems`);
eq(T.TEMPLATES.length, new Set(T.TEMPLATES.map(t => t.key)).size, 'template keys stay unique');
{
  const keys = T.TEMPLATES.map(t => t.key), at = keys.indexOf('sqrt');
  eq(keys.slice(at + 1, at + 9).join(','), KEYS.join(','), 'the eight come straight after Square Roots, before the ×/÷ facts');
  eq(keys[at + 9], 'mult2', 'the fact families follow');
}
for (const k of KEYS) ok(!G.isTrivial(G.generateProblems(T.byKey(k), 1, { seed: 1 })[0]), `"${k}" is never filtered as a trivial fact`);

/* ── 3. every answer, worked out again from the printed problem ──────────── */
group(`Every answer re-derived from the printed text (${SEEDS} sheets of 30 per type)`);
const stats = {};
for (const k of KEYS) {
  const t = T.byKey(k), st = stats[k] = { forms: new Set(), distinctAns: 0, sheets: 0, perSlot: [] };
  let bad = 0, n = 0, dupSheets = 0;
  const firstBad = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const probs = G.generateProblems(t, 30, { seed });
    const lines = probs.map(printed);
    if (new Set(lines).size !== lines.length) dupSheets++;
    if (new Set(probs.map(p => p.expr)).size !== probs.length) dupSheets++;
    st.distinctAns += new Set(probs.map(keyed)).size; st.sheets++;
    probs.forEach((p, i) => {
      n++; st.forms.add(p.form);
      const key = keyed(p), self = String(p.answerText);
      let why = checkLine(k, printed(p), key);
      if (!why && !(key === self || key.endsWith(' = ' + self) || (k === 'ineq' && key === self))) why = 'answerText ' + self + ' does not match the key ' + key;
      if (!why && p.vertical !== false) why = 'must not be stacked';
      if (!why && p.parts.map(q => q[1]).join('') !== (p.short || p.line)) why = 'the pieces do not rebuild the prompt';
      if (!why && !p.parts.every(q => 'txb'.includes(q[0]))) why = 'bad piece kind';
      if (!why && k !== 'fnotation' && fullFromShort(k, p.short) !== printed(p)) why = 'short text does not rebuild the prompt: ' + p.short;
      if (!why && k !== 'fnotation' && !p.directions) why = 'no sheet directions';
      if (!why && k === 'exprules' && p.note !== 'Assume x is not 0.') why = 'missing the x is not 0 note';
      if (!why && k !== 'exprules' && p.note) why = 'unexpected note';
      if (why) { bad++; if (firstBad.length < 3) firstBad.push(`seed ${seed}: ${JSON.stringify(printed(p))} → ${JSON.stringify(key)}: ${why}`); }
    });
  }
  ok(bad === 0, `"${k}": all ${n} problems check out` + (firstBad.length ? ' — ' + firstBad.join('; ') : ''));
  eq(dupSheets, 0, `"${k}": no problem repeats on a 30-problem sheet`);
  console.log(`    ${k}: forms ${[...st.forms].sort().join(' ')}; ${(st.distinctAns / st.sheets).toFixed(1)} different answers per 30`);
}

/* ── 4. form, range and balance ───────────────────────────────────────────── */
group('Forms, ranges and balance by position');
const sheets = (k, N = 1000) => Array.from({ length: N }, (_, i) => G.generateProblems(T.byKey(k), 30, { seed: 100000 + i }));
const perSlot = (k, fn, N = 1000) => { // share of problems for which fn is true, at each of the 30 positions
  const sum = new Array(30).fill(0), all = sheets(k, N);
  all.forEach(sh => sh.forEach((p, i) => { if (fn(p)) sum[i]++; }));
  return sum.map(v => v / N);
};
const within = (arr, lo, hi) => arr.every(v => v >= lo && v <= hi);

/* inequality: half with a negative coefficient, even by position; the four signs even; both sides of 0 */
{
  const neg = p => p.form.endsWith('N'); // (the oracle has already proved the flip against the printed text)
  const half = perSlot('ineq', neg);
  ok(within(half, 0.44, 0.56), 'ineq: about half the problems at every position have a negative coefficient (' + half.map(v => v.toFixed(2)).slice(0, 4) + '…)');
  for (const d of ['<', '>', '≤', '≥']) ok(within(perSlot('ineq', p => keyed(p).startsWith('x ' + d)), 0.2, 0.3), `ineq: the answer is "x ${d} …" about a quarter of the time at every position`);
  ok(within(perSlot('ineq', p => keyed(p).includes('−')), 0.42, 0.58), 'ineq: the boundary is negative about half the time at every position');
  // direction flips in no fixed rhythm: no sheet alternates flip/no-flip all the way down
  let alt = 0;
  for (const sh of sheets('ineq', 2000)) {
    const f = sh.map(p => (p.form.endsWith('N') ? 1 : 0));
    if (f.every((v, i) => i === 0 || v !== f[i - 1])) alt++;
  }
  eq(alt, 0, 'ineq: no sheet flips on every second problem');
  const forms = new Set(); sheets('ineq', 200).forEach(sh => sh.forEach(p => forms.add(p.form)));
  eq([...forms].sort().join(','), 'add,mulN,mulP,twoN,twoP', 'ineq: one-step and two-step, positive and negative coefficients');
}
/* like terms */
{
  ok(within(perSlot('liketerms', p => keyed(p).startsWith('−')), 0.4, 0.6), 'liketerms: the x term of the answer is negative about half the time at every position');
  ok(within(perSlot('liketerms', p => /− \d+$/.test(keyed(p))), 0.4, 0.6), 'liketerms: the constant of the answer is negative about half the time at every position');
  ok(within(perSlot('liketerms', p => terms(p.line) === 4), 0.35, 0.65), 'liketerms: three and four terms are mixed along the sheet');
}
function terms(line) { return line.replace(/^Simplify \(x term first\): /, '').replace(/ = _____$/, '').replace(/^−/, '').split(/ [+−] /).length; }
/* multi-step */
{
  const x = p => Number(keyed(p).replace('x = ', '').replace('−', '-'));
  ok(within(perSlot('multistep', p => x(p) < 0), 0.42, 0.58), 'multistep: x is negative about half the time at every position');
  ok(within(perSlot('multistep', p => /^Solve: −?\d+\(/.test(p.line)), 0.42, 0.58), 'multistep: a(x + b) + c = d and ax + b = cx + d alternate evenly');
  const all = sheets('multistep', 300).flat();
  ok(all.every(p => x(p) !== 0 && Math.abs(x(p)) <= 12), 'multistep: x is a whole number in −12..12, never 0');
  ok(all.every(p => /x/.test(p.line.split(' = ')[0])), 'multistep: the x is never lost');
}
/* function notation */
{
  const s = sheets('fnotation', 300).flat();
  eq(new Set(s.map(p => p.form)).size, 3, 'fnotation: f(3) = _, a quadratic f(−2) = _, and f(x) = 11 → x');
  ok(s.filter(p => p.form === 'solve').every(p => !/x²/.test(p.line)), 'fnotation: "f(x) = 11, x = ___" is linear only');
  ok(s.filter(p => p.form === 'solve').length / s.length > 0.12, 'fnotation: the solve-for-x kind turns up regularly');
  ok(s.some(p => p.form === 'quad') && s.every(p => p.form !== 'quad' || /x² [+−] \d+|^.*x² [+−] \d+/.test(p.line.replace('−x²', 'x²'))), 'fnotation: quadratics are ax² + c');
}
/* binomials */
{
  const s = sheets('binomials', 300).flat();
  ok(s.some(p => /x² − \d+$/.test(keyed(p))), 'binomials: a zero x-term turns up and is left out');
  ok(within(perSlot('binomials', p => /^Multiply \(standard form\): \(x [+−] \d+\)\(x [+−] \d+\)/.test(p.line)), 0.2, 0.45), 'binomials: x² alone and 2x or 3x leads are mixed along the sheet');
  ok(within(perSlot('binomials', p => /^Multiply \(standard form\): \([^)]*x \+ \d+\)\([^)]*x \+ \d+\)/.test(p.line)), 0.18, 0.32), 'binomials: both-plus binomials about a quarter at every position');
}
/* factoring */
{
  const s = sheets('factor', 400).flat();
  const forms = k => s.filter(p => p.form === k).length / s.length;
  ok(forms('square') > 0.08 && forms('square') < 0.2, 'factor: perfect squares about one in eight (' + forms('square').toFixed(3) + ')');
  ok(forms('diff') > 0.08 && forms('diff') < 0.2, 'factor: differences of squares about one in eight (' + forms('diff').toFixed(3) + ')');
  ok(s.filter(p => p.form === 'square').every(p => /^\(x [+−] (\d)\)\(x [+−] \1\)$/.test(keyed(p))), 'factor: a perfect square is always printed as two equal factors, never (x + 3)²');
  ok(s.every(p => !/\)²/.test(keyed(p))), 'factor: no squared bracket anywhere');
}
/* exponent rules */
{
  const s = sheets('exprules', 300).flat();
  const third = s.filter(p => /^(0|1\/|x⁻|1$)/.test(keyed(p)) || p.form === 'zero' || p.form === 'negative' || p.form === 'mixedneg').length / s.length;
  ok(third > 0.28 && third < 0.4, 'exprules: zero and negative exponents about a third of problems (' + third.toFixed(3) + ')');
  ok(s.every(p => !/⁻/.test(keyed(p))), 'exprules: every key has positive exponents only');
  ok(s.every(p => p.line.includes('positive exponents only')), 'exprules: every prompt says positive exponents only');
  ok(s.some(p => p.form === 'zero' && keyed(p) === '1'), 'exprules: x⁰ = 1 turns up');
  ok(s.every(p => !/0⁰|^0$/.test(p.line + keyed(p))), 'exprules: no 0⁰, no zero base');
  const sh = G.generateProblems(T.byKey('exprules'), 30, { seed: 5 });
  eq(new Set(sh.map(p => p.note)).size, 1, 'exprules: the one note is the same for every problem, so the page prints it once');
  eq(sh[0].note, 'Assume x is not 0.', 'exprules: the note says x is not 0');
}
/* slope */
{
  const s = sheets('slope2pt', 400).flat();
  const zero = s.filter(p => keyed(p) === 'm = 0').length / s.length;
  ok(zero > 0.05 && zero < 0.16, 'slope: a slope of 0 turns up now and then (' + zero.toFixed(3) + ') and prints as 0');
  ok(s.every(p => !/undefined/.test(p.line + keyed(p))), 'slope: never undefined');
  ok(s.every(p => !/^m = −?\d+ \d+\//.test(keyed(p))), 'slope: never a mixed number');
  ok(within(perSlot('slope2pt', p => keyed(p).includes('−')), 0.3, 0.6), 'slope: negative slopes about 40% at every position');
  ok(within(perSlot('slope2pt', p => keyed(p).includes('/')), 0.3, 0.65), 'slope: fractions and whole numbers are mixed at every position');
}
/* every two-way property, on every sheet: no strict alternation, no property tied to another */
group('Independence of the two-way properties, per sheet (1,000 sheets of 30)');
{
  const props = {
    liketerms: { sa: p => p.feat.sa, sb: p => p.feat.sb, big: p => p.feat.big },
    multistep: { form: p => p.feat.form, xs: p => p.feat.xs, an: p => p.feat.an },
    ineq: { rs: p => p.feat.rs, flip: p => (p.form.endsWith('N') ? 1 : 0), strict: p => (p.feat.dir < 2 ? 1 : 0), gt: p => p.feat.dir % 2 },
    binomials: { b: p => p.feat.sg & 1, d: p => p.feat.sg >> 1 }
  };
  const longest = a => { let best = 1, run = 1; for (let i = 1; i < a.length; i++) { run = a[i] === a[i - 1] ? run + 1 : 1; if (run > best) best = run; } return best; };
  for (const [k, ps] of Object.entries(props)) {
    const all = sheets(k, 1000), names = Object.keys(ps);
    const seq = all.map(sh => names.map(n => sh.map(ps[n])));
    names.forEach((n, ni) => {
      let alt = 0, longSum = 0, longOk = 0, ones = 0;
      for (const q of seq) {
        const a = q[ni];
        if (a.every((v, i) => i === 0 || v !== a[i - 1])) alt++;
        const L = longest(a); longSum += L; if (L <= 6) longOk++;
        ones += a.reduce((x, y) => x + y, 0);
      }
      ok(alt <= 5, `${k}.${n}: no sheet alternates all the way down (${alt} of 1000)`);
      ok(longSum / all.length >= 3 && longSum / all.length <= 6.5 && longOk / all.length >= 0.7, `${k}.${n}: runs of 2 to 5 are normal (mean longest run ${(longSum / all.length).toFixed(2)})`);
      ok(Math.abs(ones / (all.length * 30) - 0.5) < 0.06, `${k}.${n}: about half and half (${(ones / (all.length * 30)).toFixed(3)})`);
    });
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      let agree = 0, lock = 0;
      for (const q of seq) { let a = 0; for (let t = 0; t < 30; t++) if (q[i][t] === q[j][t]) a++; agree += a; if (a === 30 || a === 0) lock++; }
      ok(Math.abs(agree / (all.length * 30) - 0.5) < 0.05, `${k}: ${names[i]} and ${names[j]} agree about half the time (${(agree / (all.length * 30)).toFixed(3)})`);
      ok(lock <= 5, `${k}: ${names[i]} and ${names[j]} are never in lockstep on a sheet (${lock} of 1000)`);
    }
  }
}
/* answers are not all alike on a sheet */
{
  const floor = { liketerms: 26, multistep: 19, ineq: 24, fnotation: 24, binomials: 27, factor: 22, exprules: 15, slope2pt: 22 };
  for (const k of KEYS) { const st = stats[k]; ok(st.distinctAns / st.sheets >= floor[k], `${k}: at least ${floor[k]} different answers per 30 on average (${(st.distinctAns / st.sheets).toFixed(1)})`); }
}

/* ── 5. the self-check formats take the longer texts ─────────────────────── */
group('Self-check formats');
for (const k of KEYS) {
  const probs = G.generateProblems(T.byKey(k), 30, { seed: 77 });
  let err = null, r, m, c;
  try { r = S.buildRiddle(probs); m = S.buildMaze(probs, { seed: 77 }); c = S.buildColorByAnswer(probs); } catch (e) { err = e; }
  ok(!err && r && m && c, `${k}: riddle, maze and colour-by-answer build` + (err ? ' — ' + err.message : ''));
  if (err) continue;
  ok(r.decoder.every(d => !/[-]/.test(String(d.value)) && !/undefined/.test(String(d.value))), `${k}: riddle decoder values are clean text`);
  ok(m.junctions.every(j => j.choices.every(ch => ch.value && !/undefined|NaN|-/.test(String(ch.value)))), `${k}: maze choices are clean text`);
  const small = G.generateProblems(T.byKey(k), 6, { seed: 3 });
  const m2 = S.buildMaze(small, { seed: 3 });
  ok(m2.junctions.every(j => new Set(j.choices.map(ch => ch.value)).size === j.choices.length && j.choices.every(ch => !/ \(2\)$/.test(String(ch.value)))), `${k}: a small maze still has distinct, real-looking choices`);
}

group('Repeats at 100 problems, and maze choices');
for (const k of KEYS) {
  let dup = 0;
  for (let seed = 1; seed <= 300; seed++) { const l = G.generateProblems(T.byKey(k), 100, { seed }).map(printed); if (new Set(l).size !== l.length) dup++; }
  eq(dup, 0, `${k}: no problem repeats on a 100-problem sheet (300 seeds)`);
}
{
  const rootsOf = t => (t.match(/\(x [+−] \d+\)/g) || []).sort().join('');
  let empty = 0, same = 0, n = 0;
  for (const k of KEYS) for (let seed = 1; seed <= 300; seed++) {
    const probs = G.generateProblems(T.byKey(k), 6, { seed });
    const m = S.buildMaze(probs, { seed });
    for (const j of m.junctions) {
      const right = j.choices.find(c => c.correct).value;
      for (const c of j.choices) {
        n++;
        if (!String(c.value).trim()) empty++;
        if (!c.correct && (String(c.value) === String(right) || (k === 'factor' && rootsOf(String(c.value)) === rootsOf(String(right))))) same++;
      }
    }
  }
  eq(empty, 0, `no maze choice is empty (${n} choices)`);
  eq(same, 0, 'no wrong maze choice is the right answer, or the right factors in another order');
}

/* ── 6. seeds ─────────────────────────────────────────────────────────────── */
group('Seeds');
for (const k of KEYS) {
  const a = G.generateProblems(T.byKey(k), 30, { seed: 42 }).map(printed).join('|'), b = G.generateProblems(T.byKey(k), 30, { seed: 42 }).map(printed).join('|');
  const c = G.generateProblems(T.byKey(k), 30, { seed: 43 }).map(printed).join('|');
  ok(a === b && a !== c, `${k}: same seed, same sheet; another seed, another sheet`);
  const big = G.generateProblems(T.byKey(k), 100, { seed: 9 });
  eq(new Set(big.map(printed)).size, 100, `${k}: 100 problems, none repeated`);
  const one = G.generateProblems(T.byKey(k), 1, { seed: 9 });
  eq(one.length, 1, `${k}: a sheet of one`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n' + fails.slice(0, 40).map(f => '  - ' + f).join('\n')); process.exit(1); }
