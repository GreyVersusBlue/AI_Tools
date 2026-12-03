// templates.test.mjs — the shipped formula library (fsb-templates.js), pure Node.
//
//   node Tools/formula-sheet-builder/test/templates.test.mjs
//
// Holds the library's shape: keys unique, names unique within a topic, the
// five original topics untouched and first, the grade 6–8 topics' item
// counts, and every expression either plain text or notation fsb-math.js can
// draw (a typo in a \frac would otherwise print as raw backslashes).
// Exits 1 on any failure.

import '../fsb-math.js';
globalThis.window ??= globalThis;
await import('../fsb-templates.js');

const M = globalThis.FsbMath;
const T = globalThis.FormulaTemplates;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Formula Sheet Builder — template library');

const list = T.TEMPLATES;
const keys = list.map(t => t.key);

/* ── shape ─────────────────────────────────────────────────────────────── */
eq(list.length, 9, 'nine topics');
eq(new Set(keys).size, keys.length, 'every key is unique');
eq(keys[0], 'geometry-area-perimeter', 'the first topic is still geometry (smoke-math loads templates[0])');
for (const t of list) {
  ok(typeof t.label === 'string' && t.label.length > 0, `${t.key} has a label`);
  ok(Array.isArray(t.items) && t.items.length > 0, `${t.key} has items`);
  const names = t.items.map(i => i.name);
  eq(new Set(names).size, names.length, `${t.key}: names are unique within the topic`);
  for (const i of t.items) {
    ok(['name', 'expression', 'note'].every(f => typeof i[f] === 'string'), `${t.key} / ${i.name}: name, expression and note are strings`);
    ok(i.name.trim() && i.expression.trim(), `${t.key} / ${i.name}: name and expression are not blank`);
  }
  eq(T.byKey(t.key), t, `byKey finds ${t.key}`);
}
eq(T.byKey('no-such-topic'), null, 'byKey of an unknown key is null');

/* ── the original five are unchanged (saved sheets and smoke-math rely on them) ── */
const ORIGINAL = [
  ['geometry-area-perimeter', 10], ['geometry-volume-surface-area', 9], ['algebra-linear', 6],
  ['algebra-quadratics', 5], ['basic-statistics', 5]
];
ORIGINAL.forEach(([key, n], idx) => {
  eq(keys[idx], key, `topic ${idx} is ${key}`);
  eq(T.byKey(key).items.length, n, `${key} still has ${n} formulas`);
  ok(T.byKey(key).items.every(i => !M.hasMarkup(i.expression)), `${key} is still plain text`);
});

/* ── the grade 6–8 topics ─────────────────────────────────────────────── */
const NEW = [['ratios-percent', 10], ['pythagorean-angles', 12], ['exponents-sci', 10], ['probability', 8]];
NEW.forEach(([key, n], idx) => {
  eq(keys[5 + idx], key, `topic ${5 + idx} is ${key}`);
  eq(T.byKey(key) && T.byKey(key).items.length, n, `${key} has ${n} formulas`);
});

/* ── every expression draws ───────────────────────────────────────────── */
let marked = 0;
for (const t of list) {
  for (const i of t.items) {
    if (M.hasMarkup(i.expression)) {
      marked++;
      ok(M.parse(i.expression) !== null, `${t.key} / ${i.name}: notation parses: ${i.expression}`);
      ok(!M.toText(i.expression).includes('\\'), `${t.key} / ${i.name}: no backslash is left in the drawn text`);
    }
  }
}
ok(marked >= 20, `the new topics use notation (${marked} expressions with marks)`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
