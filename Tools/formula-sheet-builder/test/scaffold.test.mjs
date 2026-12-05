// scaffold.test.mjs — fsb-scaffold.js, the Part-blank sheet's left-side splitter (M02), pure Node.
//
//   node Tools/formula-sheet-builder/test/scaffold.test.mjs
//
// leftSide() is what a Part-blank sheet prints in front of " = ____". The cases are the
// spec's three, the "=" inside braces that must not split, the formulas with no left side
// (which print the blank alone), and every shipped template formula: a split that cuts a
// \frac or a subscript in half would print raw notation on a student's sheet.
// Exits 1 on any failure.

import '../../../_shared/math-notation.js';
import '../fsb-scaffold.js';
globalThis.window ??= globalThis;
await import('../fsb-templates.js');

const S = globalThis.FsbScaffold;
const M = globalThis.MathNotation;
const T = globalThis.FormulaTemplates;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Formula Sheet Builder — scaffold splitter');

/* ── the spec's cases ─────────────────────────────────────────────────── */
eq(S.leftSide('V = \\frac{4}{3} \\pi r^3'), 'V', 'V = \\frac{4}{3} \\pi r^3 → V');
eq(S.leftSide('\\frac{a}{b} = \\frac{c}{d}'), '\\frac{a}{b}', '\\frac{a}{b} = \\frac{c}{d} → \\frac{a}{b}');
eq(S.leftSide('x = [−b ± √(b² − 4ac)] / 2a'), 'x', 'the quadratic formula → x');

/* ── braces, escapes, nothing to the left ──────────────────────────────── */
eq(S.leftSide('\\frac{a = b}{c} = d'), '\\frac{a = b}{c}', 'an "=" inside braces does not split');
eq(S.leftSide('a^{m=n} = 1'), 'a^{m=n}', 'nor inside a superscript\'s braces');
eq(S.leftSide('a \\= b = c'), 'a \\= b', 'an escaped "\\=" is not a split');
eq(S.leftSide('A = l × w'), 'A', 'Rectangle — Area → A');
eq(S.leftSide('P = 2l + 2w'), 'P', 'Rectangle — Perimeter → P');
eq(S.leftSide('Ax + By = C'), 'Ax + By', 'Standard Form → Ax + By');
eq(S.leftSide('A=lw'), 'A', 'a typed formula with no spaces still splits');
eq(S.leftSide('middle value'), '', '"middle value" has no left side: the blank alone');
eq(S.leftSide('x, x, x\\sqrt{2}'), '', 'a list of sides has no left side');
eq(S.leftSide('= 5'), '', 'nothing in front of the "=" is no left side');
eq(S.leftSide(''), '', 'an empty expression');
eq(S.leftSide(undefined), '', 'a missing expression');
eq(S.leftSide('\\frac{a}{b'), '', 'an unclosed brace never splits');

/* ── styles ───────────────────────────────────────────────────────────── */
eq(JSON.stringify(S.STYLES), JSON.stringify(['full', 'part', 'blank']), 'three styles, Full first');
ok(S.isStyle('part') && S.isStyle('blank') && S.isStyle('full'), 'each is a style');
ok(!S.isStyle('Full') && !S.isStyle('') && !S.isStyle(undefined) && !S.isStyle('__proto__'), 'nothing else is');

/* ── every shipped formula: a left side that draws cleanly, or none ────── */
let split = 0, none = 0;
for (const t of T.TEMPLATES) {
  for (const i of t.items) {
    const left = S.leftSide(i.expression);
    if (!left) { none++; continue; }
    split++;
    ok(i.expression.startsWith(left), `${t.key} / ${i.name}: the left side is the start of the formula`);
    if (M.hasMarkup(left)) ok(M.parse(left) !== null, `${t.key} / ${i.name}: its left side "${left}" still parses`);
    ok(!M.toText(left).includes('\\'), `${t.key} / ${i.name}: no backslash left in "${left}"`);
    let depth = 0;
    for (const c of left.replace(/\\./g, '')) { if (c === '{') depth++; if (c === '}') depth--; }
    eq(depth, 0, `${t.key} / ${i.name}: the left side "${left}" closes every brace it opens`);
  }
}
ok(split > 100, `most shipped formulas have a left side (${split})`);
ok(none > 0 && none < 20, `a few print the blank alone (${none})`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
