// mftm-generate.test.mjs — Math "Find the Mistake" (066): the generated
// mistakes in mftm-generate.js (M08). Pure Node: the file runs in a vm whose
// Math.random throws, so a kind that reached for it fails here.
//
//   node Tools/math-find-the-mistake-generator/test/mftm-generate.test.mjs
//
// What it holds, over 3,000 seeds per kind:
//   - the numbers are read back from `problem` and are in the spec's ranges;
//   - every '=' step of `fix` is evaluated by this file's own evaluator (exact
//     BigInt rationals over linear forms kx + m, written independently of the
//     module) and equals the problem, so the correct work is right at every
//     step and its last line ends with the right answer;
//   - `work` holds exactly one error: its steps agree with the problem up to
//     one step, differ from it there, and agree with each other after it; its
//     last value differs from the right one;
//   - the wrong value is the one the named error produces, computed here from
//     the numbers in the problem by a rule per kind (so "Negative times
//     negative kept the minus" really is -ab, and so on), and `misconception`
//     is the name this file pins for that kind;
//   - `explain` says the rule the error broke (a phrase per kind) and holds no
//     entity outside the bank's list and no bare &;
//   - the same seed makes the same problems; make() never repeats a stem in a
//     batch; 'mix' takes the types in turn; ids are g<seed>-<n>;
//   - the spec's spot checks: 7 - (-5) wrong 2 right 12, -9 + 4 wrong -13 right
//     -5, 3(2x + 5) wrong 6x + 5 right 6x + 15;
//   - the audit fails on mutants (a correct "mistake", a wrong fix, a swapped
//     name, a second error, a stray entity).
//
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.resolve(HERE, '..', 'mftm-generate.js'), 'utf8');
const SEEDS = 3000;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; if (fails.length < 40) { fails.push(label); console.log('  FAIL ' + label); } return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function load() {
  const ctx = { Math: Object.create(Math) };
  ctx.Math.random = () => { throw new Error('Math.random called'); };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return ctx.MftmGen;
}
const G = load();

/* ---------- exact rationals and linear forms ---------- */
const bgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
function Q(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d === 0n) throw new Error('divide by zero');
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const qadd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qneg = (a) => Q(-a.n, a.d);
const qmul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qdiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qeq = (a, b) => a.n === b.n && a.d === b.d;
const qzero = (a) => a.n === 0n;
const qstr = (a) => (a.d === 1n ? String(a.n) : a.n + '/' + a.d);

// A linear form k*x + m.
const L = (k, m) => ({ k, m });
const lc = (q) => L(Q(0), q);
const ladd = (a, b) => L(qadd(a.k, b.k), qadd(a.m, b.m));
const lneg = (a) => L(qneg(a.k), qneg(a.m));
function lmul(a, b) {
  if (qzero(a.k)) return L(qmul(a.m, b.k), qmul(a.m, b.m));
  if (qzero(b.k)) return L(qmul(b.m, a.k), qmul(b.m, a.m));
  throw new Error('x times x');
}
function ldiv(a, b) {
  if (!qzero(b.k)) throw new Error('divide by x');
  return L(qdiv(a.k, b.m), qdiv(a.m, b.m));
}
const leq = (a, b) => qeq(a.k, b.k) && qeq(a.m, b.m);
const lstr = (a) => `${qstr(a.k)}x + ${qstr(a.m)}`;

// &divide; becomes ':' so that "2/3 ÷ 4/5" is (2/3) ÷ (4/5), and "of" is a times.
const decode = (s) => s.replace(/&minus;/g, '-').replace(/&times;/g, '*').replace(/&divide;/g, ':').replace(/\$/g, '').replace(/ of /g, ' * ');

/** Parse one side (no '='): whole numbers, fraction literals (2/3, no
    spaces), mixed numbers (1 5/12), decimals (0.25), percents (25%), x,
    + - * / : (÷), parentheses, implicit multiplication ("3(2x + 5)",
    "(-6)(-7)", "2x"). A '/' with spaces or brackets round it is division. */
function evaluate(src) {
  const toks = [];
  const re = /\s*(\d+\/\d+|\d+\.\d+|\d+|x|%|[-+*/:()])/y;
  let m, i = 0;
  const s = src.trim();
  while (i < s.length) {
    re.lastIndex = i;
    m = re.exec(s);
    if (!m) throw new Error('cannot read "' + s + '" at ' + i);
    toks.push(m[1]); i = re.lastIndex;
    while (s[i] === ' ') i++;
  }
  let p = 0;
  const peek = () => toks[p];
  function expr() {
    let v = term();
    while (peek() === '+' || peek() === '-') { const op = toks[p++]; const w = term(); v = op === '+' ? ladd(v, w) : ladd(v, lneg(w)); }
    return v;
  }
  function term() {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t === '*') { p++; v = lmul(v, unary()); }
      else if (t === '/' || t === ':') { p++; v = ldiv(v, unary()); }
      else if (t === '(' || t === 'x' || /^\d/.test(t || '')) v = lmul(v, primary());
      else return v;
    }
  }
  function unary() { if (peek() === '-') { p++; return lneg(unary()); } return primary(); }
  function primary() {
    const t = toks[p++];
    if (t === '(') { const v = expr(); if (toks[p++] !== ')') throw new Error('unclosed ( in ' + s); return v; }
    if (t === 'x') return L(Q(1), Q(0));
    let v = null;
    if (/^\d+\/\d+$/.test(t)) { const [n, d] = t.split('/'); v = lc(Q(n, d)); }
    else if (/^\d+\.\d+$/.test(t)) { const [w, f] = t.split('.'); v = lc(Q(w + f, 10n ** BigInt(f.length))); }
    else if (/^\d+$/.test(t)) {
      if (peek() === 'x') { p++; return L(Q(t), Q(0)); }
      if (/^\d+\/\d+$/.test(peek() || '')) { const [n, d] = toks[p++].split('/'); v = lc(qadd(Q(t), Q(n, d))); } // a mixed number
      else v = lc(Q(t));
    }
    if (v) {
      if (peek() === '%') { p++; v = lmul(v, lc(Q(1, 100))); }
      return v;
    }
    throw new Error('unexpected "' + t + '" in ' + s);
  }
  const v = expr();
  if (p !== toks.length) throw new Error('trailing tokens in ' + s);
  return v;
}

/** An equation's solution: L - R = kx + m = 0. */
function solve(eqn) {
  const [l, r] = eqn.split('=');
  const f = ladd(evaluate(l), lneg(evaluate(r)));
  if (qzero(f.k)) throw new Error('no x in ' + eqn);
  return qneg(qdiv(f.m, f.k));
}

/** A chain "A = B\n= C" -> ['A', 'B', 'C'] (a line starting with '=' continues). */
function chainParts(text) {
  return decode(text).replace(/\n\s*=/g, ' =').split('=').map((t) => t.trim()).filter(Boolean);
}
const stemOf = (problem) => decode(problem).replace(/^[A-Za-z]+:\s*/, '');
// the problem's numbers as sizes (the signs are fixed by each kind's shape)
const ints = (problem) => (decode(problem).match(/\d+/g) || []).map(Number);

/* ---------- what each kind must be, written here, not read from the module ---------- */
// rule(numbers in the problem) -> { right, wrong } as linear forms (expressions)
// or rationals (equations). range(numbers) -> true when the numbers are in the spec's ranges.
const C = (n) => lc(Q(n));
const SPEC = {
  'sub-neg': { type: 'sign', name: 'Subtracted a negative like a positive', phrase: /adding its opposite/,
    read: (n) => ({ a: n[0], b: n[1] }), range: ({ a, b }) => a >= 2 && a <= 20 && b >= 2 && b <= 12,
    wrong: ({ a, b }) => C(a - b) },
  'add-unlike': { type: 'sign', name: 'Added unlike signs as if both were negative', phrase: /subtract the sizes/,
    read: (n) => ({ a: n[0], b: n[1] }), range: ({ a, b }) => a > b && b >= 2 && a <= 15,
    wrong: ({ a, b }) => C(-(a + b)) },
  'neg-times-neg': { type: 'sign', name: 'Negative times negative kept the minus', phrase: /negative times a negative is positive/,
    read: (n) => ({ a: n[0], b: n[1] }), range: ({ a, b }) => a >= 2 && a <= 12 && b >= 2 && b <= 12,
    wrong: ({ a, b }) => C(-a * b) },
  'neg-minus-pos': { type: 'sign', name: 'Turned subtracting a positive into adding', phrase: /further below zero/,
    read: (n) => ({ a: n[0], b: n[1] }), range: ({ a, b }) => a >= 2 && a <= 15 && b >= 2 && b <= 15,
    wrong: ({ a, b }) => C(-a + b) },
  'forgot-second': { type: 'distribute', name: 'Distributed to only the first term', phrase: /multiplies every term/,
    // "a(bx + c)" or "a(x + c)": the problem's integers are a, [b], c
    read: (n, p) => (/\(x/.test(decode(p)) ? { a: n[0], b: 1, c: n[1] } : { a: n[0], b: n[1], c: n[2] }),
    range: ({ a, b, c }) => a >= 2 && a <= 9 && b >= 1 && b <= 5 && c >= 2 && c <= 9,
    wrong: ({ a, b, c }) => L(Q(a * b), Q(c)) },
  'sign-lost': { type: 'distribute', name: 'Lost the sign change on the second term', phrase: /negative times a negative is positive/,
    read: (n) => ({ a: n[0], c: n[1] }), range: ({ a, c }) => a >= 2 && a <= 6 && c >= 2 && c <= 9,
    wrong: ({ a, c }) => L(Q(-a), Q(-a * c)) },
  'solve-forgot': { type: 'distribute', name: 'Distributed to only the first term', phrase: /multiplies both terms/, equation: true,
    read: (n) => ({ a: n[0], c: n[1], d: n[2] }),
    range: ({ a, c, d }) => a >= 2 && a <= 6 && c >= 1 && c <= 9 && d % a === 0 && d / a - c >= 1 && d / a - c <= 9,
    wrong: ({ a, c, d }) => Q(d - c, a) },

  // fractions: the problem is a/b op c/d
  'add-tops-bottoms': { type: 'fractions', name: 'Added the tops and the bottoms', phrase: /common denominator before adding/,
    read: (n) => ({ a: n[0], b: n[1], c: n[2], d: n[3] }), range: properPair(true),
    wrong: ({ a, b, c, d }) => lc(Q(a + c, b + d)) },
  'sub-tops-bottoms': { type: 'fractions', name: 'Subtracted the tops and the bottoms', phrase: /common denominator/,
    read: (n) => ({ a: n[0], b: n[1], c: n[2], d: n[3] }),
    range: (v) => properPair(true)(v) && v.a > v.c && v.b > v.d && v.a * v.d > v.c * v.b,
    wrong: ({ a, b, c, d }) => lc(Q(a - c, b - d)) },
  'div-no-flip': { type: 'fractions', name: 'Multiplied without flipping the second fraction', phrase: /reciprocal/,
    read: (n) => ({ a: n[0], b: n[1], c: n[2], d: n[3] }), range: properPair(false),
    wrong: ({ a, b, c, d }) => lc(Q(a * c, b * d)) },
  'mult-common-denominator': { type: 'fractions', name: 'Kept a common denominator when multiplying', phrase: /needs no common denominator/,
    read: (n) => ({ a: n[0], b: n[1], c: n[2], d: n[3] }), range: properPair(true),
    // over L = lcm(b, d): (aL/b)(cL/d)/L
    wrong: ({ a, b, c, d }) => { const l = Number(lcmN(b, d)); return lc(Q((a * l / b) * (c * l / d), l)); } },

  // percent: line by line, each "Label: ..." line held to the true value of that quantity
  'decimal-slip': { type: 'percent', name: 'Moved the decimal point one place, not two', phrase: /hundredths/, lines: true,
    read: (n) => ({ p: n[0], N: n[1] }), range: ({ p, N }) => [5, 15, 25, 35, 45, 75].includes(p) && N % 20 === 0 && N >= 20 && N <= 200,
    right: ({ p, N }) => Q(p * N, 100), wrong: ({ p, N }) => Q(p * N, 10), labels: () => ({}) },
  'stopped-at-discount': { type: 'percent', name: 'Gave the discount as the sale price', phrase: /what is left/, lines: true,
    read: (n) => ({ price: n[0], pct: n[1] }),
    range: ({ price, pct }) => [10, 15, 20, 25, 30, 40].includes(pct) && price % 20 === 0 && price >= 20 && price <= 200,
    right: ({ price, pct }) => Q(price * (100 - pct), 100), wrong: ({ price, pct }) => Q(price * pct, 100),
    labels: ({ price, pct }) => ({ Discount: Q(price * pct, 100), 'Sale price': Q(price * (100 - pct), 100) }) },
  'added-percent': { type: 'percent', name: 'Added the percent as a plain number', phrase: /only works when the starting amount is 100/, lines: true,
    read: (n) => ({ N: n[0], p: n[1] }), range: ({ N, p }) => [10, 20, 25, 50].includes(p) && N % 20 === 0 && N >= 20 && N <= 200 && N !== 100,
    right: ({ N, p }) => Q(N * (100 + p), 100), wrong: ({ N, p }) => Q(N + p),
    labels: ({ N, p }) => ({ Increase: Q(N * p, 100), 'New amount': Q(N * (100 + p), 100) }) },
  'wrong-base': { type: 'percent', name: 'Divided by the new amount instead of the old', phrase: /measured from the starting amount/, lines: true,
    read: (n) => ({ o: n[0], nw: n[1] }), range: ({ o, nw }) => o % 20 === 0 && o >= 20 && o <= 200 && nw * 4 === o * 5,
    right: ({ o, nw }) => Q(nw - o, o), wrong: ({ o, nw }) => Q(nw - o, nw),
    labels: ({ o, nw }) => ({ Change: Q(nw - o), Percent: Q(nw - o, o) }) }
};

function lcmN(a, b) { const g = Number(bgcd(BigInt(a), BigInt(b))); return a / g * b; }
/** a/b and c/d proper, in lowest terms, denominators 2-9; `diff`: b != d. */
function properPair(diff) {
  const one = (n, d) => d >= 2 && d <= 9 && n >= 1 && n < d && bgcd(BigInt(n), BigInt(d)) === 1n;
  return ({ a, b, c, d }) => one(a, b) && one(c, d) && (!diff || b !== d);
}

/** A percent kind's lines: [{ label, parts }] and the number of errors in
    them: a link in a chain whose two sides differ, or a labelled line whose
    value is not the true value of that quantity. */
function lineErrors(text, truth) {
  let errors = 0;
  const notes = [];
  let last = null;
  for (const raw of decode(text).split('\n')) {
    const m = raw.match(/^([A-Z][a-z]+(?: [a-z]+)?): (.*)$/);
    const label = m ? m[1] : null;
    const parts = (m ? m[2] : raw).split('=').map((t) => t.trim());
    const vals = parts.map((t) => evaluate(t));
    for (let i = 1; i < vals.length; i++) if (!leq(vals[i], vals[i - 1])) { errors++; notes.push(`"${parts[i - 1]} = ${parts[i]}" is false`); }
    last = vals[vals.length - 1];
    if (label) {
      if (!(label in truth)) { errors++; notes.push('unknown label ' + label); }
      else if (!leq(last, lc(truth[label]))) { errors++; notes.push(`${label} is ${lstr(last)}, truly ${qstr(truth[label])}`); }
    }
  }
  return { errors, notes, last };
}

const ENTITIES = new Set(['minus', 'times', 'divide']);

/** Every check on one generated problem; returns a list of what is wrong. */
function audit(p, kind) {
  const out = [];
  const spec = SPEC[kind];
  if (!spec) return ['no spec for ' + kind];
  for (const f of ['problem', 'work', 'fix', 'explain', 'misconception']) {
    if (typeof p[f] !== 'string' || !p[f].trim()) { out.push(f + ' is empty'); continue; }
    for (const m of p[f].matchAll(/&([a-zA-Z0-9#]+);/g)) if (!ENTITIES.has(m[1])) out.push(`${f}: entity &${m[1]};`);
    if (/&(?![a-zA-Z0-9#]+;)/.test(p[f])) out.push(f + ': a bare &');
    if (/[<>]/.test(p[f])) out.push(f + ': markup');
  }
  if (out.length) return out;
  if (p.kind !== kind) out.push('kind ' + p.kind);
  if (p.band !== 'middle') out.push('band ' + p.band);
  if (p.generated !== true) out.push('not marked generated');
  if (p.misconception !== spec.name) out.push('misconception "' + p.misconception + '"');
  if (!spec.phrase.test(p.explain)) out.push('explain does not say ' + spec.phrase);
  const nums = spec.read(ints(p.problem), p.problem);
  if (!spec.range(nums)) out.push('numbers out of range ' + JSON.stringify(nums));
  try {
    if (spec.lines) {
      const truth = spec.labels(nums);
      const right = spec.right(nums), wrong = spec.wrong(nums);
      const f = lineErrors(p.fix, truth), w = lineErrors(p.work, truth);
      if (f.errors) out.push('the fix has errors: ' + f.notes.join('; '));
      if (!leq(f.last, lc(right))) out.push(`the fix ends with ${lstr(f.last)}, not ${qstr(right)}`);
      if (w.errors !== 1) out.push(`the work has ${w.errors} errors, not 1: ${w.notes.join('; ')}`);
      if (!leq(w.last, lc(wrong))) out.push(`the work ends with ${lstr(w.last)}, not the named error's ${qstr(wrong)}`);
      if (qeq(right, wrong)) out.push('the wrong answer equals the right one');
    } else if (spec.equation) {
      const right = solve(stemOf(p.problem));
      if (right.d !== 1n) out.push('the answer is not a whole number');
      const fixLines = decode(p.fix).split('\n');
      fixLines.forEach((ln, i) => { if (!qeq(solve(ln), right)) out.push(`fix line ${i + 1} "${ln}" solves to ${qstr(solve(ln))}, not ${qstr(right)}`); });
      const last = fixLines[fixLines.length - 1];
      if (!/^x = -?\d+$/.test(last) || !qeq(solve(last), right)) out.push('fix does not end with x = ' + qstr(right));
      const workLines = decode(p.work).split('\n');
      const sols = workLines.map(solve);
      const firstBad = sols.findIndex((s) => !qeq(s, right));
      if (firstBad < 0) out.push('the work has no mistake');
      else if (sols.slice(firstBad).some((s) => !qeq(s, sols[firstBad]))) out.push('the work has a second mistake');
      const wrong = sols[sols.length - 1];
      if (qeq(wrong, right)) out.push('the wrong answer equals the right one');
      if (!qeq(wrong, spec.wrong(nums))) out.push(`wrong answer ${qstr(wrong)} is not the named error's ${qstr(spec.wrong(nums))}`);
      if (!/^x = -?\d+(\/\d+)?$/.test(workLines[workLines.length - 1])) out.push('work does not end with x = ...');
    } else {
      const right = evaluate(stemOf(p.problem));
      const fixParts = chainParts(p.fix);
      if (fixParts[0] !== stemOf(p.problem)) out.push('fix does not start from the problem');
      fixParts.forEach((t, i) => { if (!leq(evaluate(t), right)) out.push(`fix step ${i + 1} "${t}" is ${lstr(evaluate(t))}, not ${lstr(right)}`); });
      const workParts = chainParts(p.work);
      if (workParts[0] !== stemOf(p.problem)) out.push('work does not start from the problem');
      const vals = workParts.map(evaluate);
      const firstBad = vals.findIndex((v) => !leq(v, right));
      if (firstBad < 0) out.push('the work has no mistake');
      else if (vals.slice(firstBad).some((v) => !leq(v, vals[firstBad]))) out.push('the work has a second mistake');
      const wrong = vals[vals.length - 1];
      if (leq(wrong, right)) out.push('the wrong answer equals the right one');
      if (!leq(wrong, spec.wrong(nums))) out.push(`wrong answer ${lstr(wrong)} is not the named error's ${lstr(spec.wrong(nums))}`);
      // the last step of each is a simplified answer: a single number, or kx + m
      const simple = /^-?\d+$|^-?\d*x( [-+] \d+)?$|^\d+\/\d+$|^\d+ \d+\/\d+$/;
      const fEnd = fixParts[fixParts.length - 1], wEnd = workParts[workParts.length - 1];
      if (!simple.test(fEnd)) out.push('fix does not end with a simplified answer');
      if (!simple.test(wEnd)) out.push('work does not end with a simplified answer');
      // a fraction answer is in lowest terms, and a mixed number when it is 1 or more
      for (const [what, end] of [['fix', fEnd], ['work', wEnd]]) {
        const fm = end.match(/(\d+)\/(\d+)$/);
        if (fm && (bgcd(BigInt(fm[1]), BigInt(fm[2])) !== 1n || Number(fm[1]) >= Number(fm[2]))) out.push(`${what} ends with ${end}, not in lowest terms as a mixed number`);
      }
    }
  } catch (e) { out.push('could not read: ' + e.message); }
  return out;
}

/* ---------- 1. the kinds and types ---------- */
console.log('kinds and types');
eq(Object.keys(G.KINDS).sort().join(','), Object.keys(SPEC).sort().join(','), 'the module has exactly the kinds this suite checks');
eq(G.TYPES.map((t) => t.id).join(','), 'sign,distribute,fractions,percent', 'the four types, in menu order');
for (const k of Object.keys(SPEC)) eq(G.KINDS[k] && G.KINDS[k].type, SPEC[k].type, `${k} is a ${SPEC[k].type} kind`);
const CATS = { sign: 'negative-numbers', distribute: 'expressions', fractions: 'fractions', percent: 'percents' };

/* ---------- 2. every kind over SEEDS seeds ---------- */
console.log(`every kind over ${SEEDS} seeds`);
for (const kind of Object.keys(SPEC)) {
  let bad = 0;
  const seenStems = new Set();
  for (let seed = 1; seed <= SEEDS; seed++) {
    const p = G.generateKind(kind, G.rng(seed));
    seenStems.add(p.problem);
    const problems = audit(p, kind);
    if (problems.length) { bad++; if (bad <= 3) ok(false, `${kind} seed ${seed}: ${problems.join('; ')} [${p.problem} | ${p.work} | ${p.fix}]`); }
    const wantCat = kind === 'solve-forgot' ? 'two-step-equations' : CATS[SPEC[kind].type];
    if (p.category !== wantCat) { bad++; if (bad <= 3) ok(false, `${kind} seed ${seed}: category ${p.category}`); }
  }
  ok(bad === 0, `${kind}: all ${SEEDS} seeds pass the audit (${bad} failed)`);
  // wrong-base has ten by the spec (old price 20j, j 1-10; the new is always 5/4 of it)
  const least = kind === 'wrong-base' ? 10 : 20;
  ok(seenStems.size >= least, `${kind}: at least ${least} different problems (${seenStems.size})`);
}

/* ---------- 3. same seed, same output; make() ---------- */
console.log('seeds and make()');
const strip = (list) => JSON.stringify(list);
eq(strip(G.make('sign', 5, 4821)), strip(G.make('sign', 5, 4821)), 'the same seed makes the same five');
ok(strip(G.make('sign', 5, 4821)) !== strip(G.make('sign', 5, 4822)), 'a different seed makes a different five');
for (let seed = 1; seed <= 400; seed++) {
  for (const type of ['sign', 'distribute', 'fractions', 'percent', 'mix']) {
    const list = G.make(type, 20, seed);
    if (list.length !== 20) { ok(false, `make(${type}, 20, ${seed}) made ${list.length}`); continue; }
    const stems = new Set(list.map((p) => p.problem));
    if (stems.size !== 20) ok(false, `make(${type}, 20, ${seed}) repeated a stem`);
    list.forEach((p, i) => {
      if (p.id !== `g${seed}-${i + 1}`) ok(false, `id ${p.id}`);
      const want = type === 'mix' ? G.TYPES[i % G.TYPES.length].id : type;
      if (G.KINDS[p.kind].type !== want) ok(false, `make(${type}) item ${i + 1} is ${p.kind}`);
      const a = audit(p, p.kind);
      if (a.length) ok(false, `make item ${p.id}: ${a.join('; ')}`);
    });
  }
}
ok(true, 'make(): 400 seeds x 5 menu choices x 20, ids, types in turn, no repeated stem');
eq(G.make('sign', 0, 1).length, 0, 'a count of 0 makes none');
let threw = false; try { G.generate('decimals', G.rng(1)); } catch (e) { threw = true; }
ok(threw, 'a type the module does not have throws rather than making something else');

/* ---------- 4. the spec's spot checks ---------- */
console.log('spot checks');
// Find a seed that gives exactly the spec's problem, then read its lines.
function find(kind, problem) {
  for (let seed = 1; seed <= 200000; seed++) {
    const p = G.generateKind(kind, G.rng(seed));
    if (p.problem === problem) return p;
  }
  return null;
}
const last = (s) => decode(s).split('\n').pop().replace(/^.*= /, '');
let sp = find('sub-neg', 'Evaluate: 7 &minus; (&minus;5)');
ok(sp && last(sp.work) === '2' && last(sp.fix) === '12', '7 - (-5): wrong 2, right 12');
sp = find('add-unlike', 'Evaluate: &minus;9 + 4');
ok(sp && last(sp.work) === '-13' && last(sp.fix) === '-5', '-9 + 4: wrong -13, right -5');
sp = find('forgot-second', 'Simplify: 3(2x + 5)');
ok(sp && last(sp.work) === '6x + 5' && last(sp.fix) === '6x + 15', '3(2x + 5): wrong 6x + 5, right 6x + 15');
sp = find('solve-forgot', 'Solve: 3(x + 4) = 24');
ok(sp && last(sp.work) === '20/3' && last(sp.fix) === '4', '3(x + 4) = 24: wrong x = 20/3, right x = 4');
sp = find('sub-tops-bottoms', 'Subtract: 3/4 &minus; 1/3');
ok(sp && sp.work.includes('(3 &minus; 1)/(4 &minus; 3)') && last(sp.work) === '2' && last(sp.fix) === '5/12', '3/4 - 1/3 as (3 - 1)/(4 - 3) = 2 against 5/12');
sp = find('div-no-flip', 'Divide: 2/3 &divide; 4/5');
ok(sp && last(sp.fix) === '5/6', '2/3 ÷ 4/5: right 5/6');
sp = find('decimal-slip', 'Find 15% of 80');
ok(sp && sp.work.includes('1.5 &times; 80 = 120') && last(sp.fix) === '12', '15% of 80 via 1.5 × 80 = 120 against 12');
sp = find('wrong-base', 'A price rose from $100 to $125. By what percent did it increase?');
ok(sp && last(sp.work) === '20%' && last(sp.fix) === '25%', '100 to 125: wrong base 20% against 25%');
sp = find('forgot-second', 'Simplify: 4(x + 3)');
ok(sp && sp.work === '4(x + 3) = 4x + 3', 'b = 1 prints x, not 1x');

/* ---------- 4b. AI-302: whole numbers, a/b / a/b, and the try budget ---------- */
console.log('polish (AI-302)');
{
  let slash1 = 0, same = 0, n = 0;
  for (const kind of Object.keys(G.KINDS)) {
    for (let seed = 1; seed <= 3000; seed++) {
      const q = G.generateKind(kind, G.rng(seed)); n++;
      for (const f of [q.problem, q.work, q.fix]) if (/(^|[^\d/])\d+\/1(?![\d/])/.test(f)) slash1++;
      if (kind === 'div-no-flip') {
        const m = /Divide: (\d+)\/(\d+) &divide; (\d+)\/(\d+)$/.exec(q.problem);
        if (m && m[1] === m[3] && m[2] === m[4]) same++;
      }
    }
  }
  eq(slash1, 0, `no step writes a whole number as n/1 (${n} problems over every kind)`);
  eq(same, 0, 'div-no-flip never divides a fraction by itself');
  /* the batch: 20 of every type (and One of each) over 300 seeds share no stem, and repeats says so */
  let dup = 0, lied = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const t of [...G.TYPES.map(x => x.id), 'mix']) {
      const m = G.make(t, 20, seed);
      const stems = new Set(m.map(p => p.problem));
      if (stems.size !== m.length - m.repeats) lied++;
      if (m.repeats) dup++;
    }
  }
  eq(dup, 0, 'no type repeats a stem in a batch of 20');
  eq(lied, 0, 'make().repeats equals the number of repeated stems');
  /* nothing asked for, nothing counted */
  const one = G.make('percent', 0, 1);
  eq(one.repeats, 0, 'an empty batch has no repeats');
}

/* ---------- 5. the audit catches mutants ---------- */
console.log('mutants');
const base = G.generateKind('sub-neg', G.rng(7));
const baseD = G.generateKind('forgot-second', G.rng(7));
const baseS = G.generateKind('solve-forgot', G.rng(7));
ok(audit(base, 'sub-neg').length === 0 && audit(baseD, 'forgot-second').length === 0 && audit(baseS, 'solve-forgot').length === 0, 'the unmutated problems pass');
const MUTANTS = {
  'a "mistake" that is right': () => [{ ...base, work: base.fix }, 'sub-neg'],
  'a wrong fix': () => [{ ...base, fix: base.fix.replace(/= (\d+)$/, (m, n) => '= ' + (Number(n) + 1)) }, 'sub-neg'],
  'a swapped name': () => [{ ...base, misconception: 'Negative times negative kept the minus' }, 'sub-neg'],
  'a second error in the work': () => [{ ...base, work: base.work.replace(/= (-?[\d]+|&minus;\d+)$/, '= 999') }, 'sub-neg'],
  'a stray entity': () => [{ ...base, explain: base.explain + ' &frac12;' }, 'sub-neg'],
  'an explanation that names nothing': () => [{ ...base, explain: 'Look again.' }, 'sub-neg'],
  'distribute: forgot to multiply both (fix)': () => [{ ...baseD, fix: baseD.work }, 'forgot-second'],
  'distribute: a different error than named': () => [{ ...baseD, work: baseD.work.replace(/ \+ (\d+)$/, (m, n) => ' + ' + (Number(n) + 1)) }, 'forgot-second'],
  'solve: wrong final x in the fix': () => [{ ...baseS, fix: baseS.fix.replace(/x = (\d+)$/, (m, n) => 'x = ' + (Number(n) + 1)) }, 'solve-forgot'],
  'solve: a slip after the error': () => [{ ...baseS, work: baseS.work.replace(/x = [\d/]+$/, 'x = 1') }, 'solve-forgot'],
  'fractions: an unreduced answer': () => {
    let f = null;
    for (let seed = 1; !f; seed++) { const q = G.generateKind('div-no-flip', G.rng(seed)); if (/= \d+\/\d+$/.test(q.fix)) f = q; }
    return [{ ...f, fix: f.fix.replace(/(\d+)\/(\d+)$/, (m, n, d) => m + '\n= ' + 2 * n + '/' + 2 * d) }, 'div-no-flip'];
  },
  'percent: a correct "mistake"': () => { const q = G.generateKind('stopped-at-discount', G.rng(5)); return [{ ...q, work: q.fix }, 'stopped-at-discount']; },
  'percent: a false step in the fix': () => { const q = G.generateKind('decimal-slip', G.rng(5)); return [{ ...q, fix: q.fix.replace(/= (\d+)$/, (m, n) => '= ' + (Number(n) + 1)) }, 'decimal-slip']; },
  'percent: two errors in the work': () => { const q = G.generateKind('wrong-base', G.rng(5)); return [{ ...q, work: q.work.replace(/= \$(\d+)\n/, (m, n) => '= $' + (Number(n) + 1) + '\n') }, 'wrong-base']; },
  'out of range': () => [{ ...base, problem: 'Evaluate: 70 &minus; (&minus;5)', work: base.work, fix: base.fix }, 'sub-neg']
};
for (const [name, mk] of Object.entries(MUTANTS)) {
  const [p, kind] = mk();
  ok(audit(p, kind).length > 0, `the audit fails ${name}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
