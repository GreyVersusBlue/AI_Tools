// eb-model.test.mjs — EquationModel (Tools/equation-balancer/eb-model.js), 106 Chemical Equation
// Balancer (S18, AI-138). The spec's "Done when" for the model: parseFormula of Ca(OH)2, Al2(SO4)3 and
// C6H12O6; an invalid formula ('h2o', 'H2O)') errors with a position; balance() returns exactly the
// bracketed answer for all 16 starters; isBalanced is true for each answer and false for all-ones on
// the 15 that are not already balanced; balance(['H2','O2'],['H2O']) is [2,1,2]; two independent
// reactions in one line give null. Then the equation reader, the counts and the words. Then each rule
// is run against a deliberately broken copy of the file, which must fail it (the spec's two mutants
// first: count only the first element after a parenthesis; ignore the multiplier after ')').
//   node Tools/equation-balancer/test/eb-model.test.mjs   (npm run test:equation-balancer)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/equation-balancer/eb-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.EquationModel;
}
/* vm objects have another realm's prototypes: compare through JSON */
const J = v => JSON.stringify(v);

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(J(a) === J(b), `${m} (got ${J(a)}, want ${J(b)})`);

  // formulas
  eq(M.parseFormula('Ca(OH)2'), { Ca: 1, O: 2, H: 2 }, 'Ca(OH)2');
  eq(M.parseFormula('Al2(SO4)3'), { Al: 2, S: 3, O: 12 }, 'Al2(SO4)3');
  eq(M.parseFormula('C6H12O6'), { C: 6, H: 12, O: 6 }, 'C6H12O6');
  eq(M.parseFormula('NaCl'), { Na: 1, Cl: 1 }, 'NaCl: a two-letter symbol');
  eq(M.parseFormula('Mg(NO3)2'), { Mg: 1, N: 2, O: 6 }, 'Mg(NO3)2');
  eq(M.parseFormula('CH3COOH'), { C: 2, H: 4, O: 2 }, 'a repeated element adds up');
  eq(M.parseFormula('(NH4)2SO4'), { N: 2, H: 8, S: 1, O: 4 }, 'brackets first');
  const h2o = M.parseFormula('h2o');
  ok(M.isError(h2o) && h2o.pos === 0, `'h2o' errors at 0 (got ${J(h2o)})`);
  const close = M.parseFormula('H2O)');
  ok(M.isError(close) && close.pos === 3, `'H2O)' errors at 3 (got ${J(close)})`);
  const open = M.parseFormula('Ca(OH2');
  ok(M.isError(open) && open.pos === 2, `an unclosed '(' errors where it opens (got ${J(open)})`);
  const xx = M.parseFormula('H2Xy');
  ok(M.isError(xx) && xx.pos === 2 && /Xy/.test(xx.error), `an unknown symbol errors with its position (got ${J(xx)})`);
  ok(M.isError(M.parseFormula('H0')) && M.isError(M.parseFormula('2H')) && M.isError(M.parseFormula('')) &&
    M.isError(M.parseFormula('Ca((OH)2)')) && M.isError(M.parseFormula('H 2')), 'H0, a leading digit, empty, two levels and a space all error');
  let threw = false;
  try { [null, undefined, 42, {}, 'Ω'].forEach(v => M.parseFormula(v)); } catch (e) { threw = true; }
  ok(!threw, 'parseFormula never throws');

  // equations
  eq(M.parseEquation('H2 + O2 -> H2O'), { reactants: ['H2', 'O2'], products: ['H2O'], coefs: [1, 1, 1] }, 'the water line');
  eq(M.parseEquation('2H2+O2→2 H2O'), { reactants: ['H2', 'O2'], products: ['H2O'], coefs: [2, 1, 2] }, 'coefficients, the arrow character, no spaces');
  eq(M.parseEquation('CH4 + 2 O2 = CO2 + 2 H2O').coefs, [1, 2, 1, 2], '= as the arrow');
  const noArrow = M.parseEquation('H2 + O2');
  ok(M.isError(noArrow), 'no arrow errors');
  const badF = M.parseEquation('H2 + o2 -> H2O');
  ok(M.isError(badF) && badF.pos === 5, `a bad formula errors at its place in the line (got ${J(badF)})`);
  ok(M.isError(M.parseEquation('H2 + -> H2O')), 'a missing reactant errors');
  ok(M.isError(M.parseEquation('H2 + O2 -> H2O -> H2')), 'two arrows error');
  ok(M.isError(M.parseEquation('H2 + O2 -> NaCl')), 'an element on one side only errors');
  ok(M.isError(M.parseEquation('NaCl -> Na')), 'an element in the reactants only errors');
  ok(M.isError(M.parseEquation('Na -> NaCl')), 'an element in the products only errors');
  ok(M.isError(M.parseEquation('13H2 + O2 -> H2O')), 'a coefficient over 12 errors');
  ok(M.isError(M.parseEquation('A + B + C + D + E -> F')), 'not elements, or too many, error');
  threw = false;
  try { [null, undefined, '', '->', ' + -> + ', '2 -> 3'].forEach(v => M.parseEquation(v)); } catch (e) { threw = true; }
  ok(!threw, 'parseEquation never throws');

  // the starters
  eq(M.STARTERS.length, 16, 'sixteen starters');
  let alreadyBalanced = 0;
  M.STARTERS.forEach(s => {
    const e = M.parseEquation(s.text);
    ok(!M.isError(e), `${s.id} parses`);
    if (M.isError(e)) return;
    eq(M.balance(e), s.answer, `balance(${s.id})`);
    ok(M.isBalanced(e, s.answer), `${s.id}: the answer is balanced`);
    const a = M.atomCounts(e, s.answer);
    ok(Object.keys(a.left).every(el => a.left[el] === a.right[el] && a.left[el] > 0), `${s.id}: atom by atom`);
    const ones = e.coefs.map(() => 1);
    if (M.isBalanced(e, ones)) alreadyBalanced++;
    else ok(M.offElements(e, ones).length > 0, `${s.id}: all-ones names an element that is off`);
  });
  eq(alreadyBalanced, 1, 'exactly one starter is balanced as written');
  ok(M.isBalanced(M.parseEquation(M.starter('neutralize').text), [1, 1, 1, 1]), 'and it is the acid and base');
  ok(!M.isBalanced(M.parseEquation(M.starter('water').text), [1, 1, 1]), 'water at all ones is not balanced');

  // balance
  eq(M.balance(['H2', 'O2'], ['H2O']), [2, 1, 2], "balance(['H2','O2'],['H2O'])");
  eq(M.balance(['Al', 'O2'], ['Al2O3']), [4, 3, 2], 'Al + O2');
  eq(M.balance(['Fe2O3', 'C'], ['Fe', 'CO2']), [2, 3, 4, 3], 'iron ore and carbon');
  eq(M.balance(['H2', 'O2', 'N2'], ['H2O', 'NH3']), null, 'two independent reactions in one line: null');
  eq(M.balanceInfo(['H2', 'O2', 'N2'], ['H2O', 'NH3']).reason, 'many', 'and the reason is more than one way');
  eq(M.balance(['H2O'], ['H2O2']), null, 'no positive balance: null');
  eq(M.balance(['NaCl'], ['Na', 'Cl2', 'H2']), null, 'an element on one side: null');
  eq(M.balance([], ['H2']), null, 'an empty side: null');

  // counts and words
  const w = M.parseEquation('H2 + O2 -> H2O');
  eq(M.atomCounts(w, [2, 1, 2]), { left: { H: 4, O: 2 }, right: { H: 4, O: 2 } }, '2 H2 + O2 -> 2 H2O counts');
  eq(M.atomCounts(w, [1, 1, 1]), { left: { H: 2, O: 2 }, right: { H: 2, O: 1 } }, 'as written');
  eq(M.totals(M.atomCounts(w, [1, 1, 1])), { left: 4, right: 3 }, 'totals');
  eq(M.offElements(w, [1, 1, 1]), [{ el: 'O', left: 2, right: 1, short: 'right', by: 1 }], 'O is short on the right by 1');
  eq(M.elementsOf(M.parseEquation('CaCO3 + HCl -> CaCl2 + H2O + CO2')), ['Ca', 'C', 'O', 'H', 'Cl'], 'elements in first-seen order');
  eq(M.toText(w, [2, 1, 2]), '2 H2 + O2 -> 2 H2O', 'toText leaves out a 1');
  eq(M.toText(w, [2, 1, 2], { ones: true, arrow: '→' }), '2 H2 + 1 O2 → 2 H2O', 'toText with ones');
  eq(M.pieces('C6H12O6'), [{ t: 'C' }, { t: '6', sub: true }, { t: 'H' }, { t: '12', sub: true }, { t: 'O' }, { t: '6', sub: true }], 'pieces');
  eq(M.pieces('Ca(OH)2'), [{ t: 'Ca(OH)' }, { t: '2', sub: true }], 'pieces with a bracket');
  eq(M.SYMBOLS.length, 118, '118 element symbols');
  return bad;
}

let failed = 0;
const fails = check(load());
fails.forEach(m => console.log('  FAIL ' + m));
failed += fails.length;

/* each mutant must break at least one rule */
const MUTANTS = [
  ['count only the first element after a parenthesis',
    s => s.replace("add(group || counts, sym, n);", "if (!group || !Object.keys(group).length) add(group || counts, sym, n);")],
  ['ignore the multiplier after )',
    s => s.replace("add(counts, el, group[el] * m);", "add(counts, el, group[el]);")],
  ['ignore the number after an element', s => s.replace('n = num.n; i = num.end;', 'i = num.end;')],
  ['accept a lower-case start', s => s.replace("return fail('An element symbol starts with a capital letter", "i++; continue; return fail('")],
  ['no position on a stray )', s => s.replace("return fail('A “)” with no “(” before it.', i);", "return fail('A “)” with no “(” before it.');")],
  ['products counted as positive', s => s.replace('fr(j < nl ? n : -n)', 'fr(n)')],
  ['more than one way is balanced', s => s.replace("if (free.length > 1) return { coefs: null, reason: 'many' };", '')],
  ['a zero coefficient allowed', s => s.replace('return x > 0; })) return', 'return x >= 0; })) return')],
  ['isBalanced checks one element', s => s.replace('Object.keys(a.left).every(function (el) { return a.left[el] === a.right[el]; })', 'Object.keys(a.left).slice(0, 1).every(function (el) { return a.left[el] === a.right[el]; })')],
  ['the coefficient is ignored in counts', s => s.replace('counts[el] * k;', 'counts[el];')],
  ['an element on one side is allowed', s => s.replace("if (!right[el]) return fail(", "if (false) return fail(")],
  ['a wrong starter answer', s => s.replace("answer: [4, 3, 2] },\n    { id: 'aluminum'", "answer: [2, 3, 2] },\n    { id: 'aluminum'")]
];
MUTANTS.forEach(([name, fn]) => {
  let M;
  try { M = load(fn); } catch (e) { if (/changed nothing/.test(e.message)) { console.log('  FAIL mutant "' + name + '" changed nothing'); failed++; return; } return; }
  let res;
  try { res = check(M); } catch (e) { res = ['threw']; }
  if (!res.length) { console.log('  FAIL mutant "' + name + '" survived'); failed++; }
});

console.log(failed ? `eb-model.test: ${failed} FAILED` : `eb-model.test: all rules pass, ${MUTANTS.length} mutants killed`);
process.exit(failed ? 1 : 0);
