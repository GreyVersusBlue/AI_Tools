// templates.test.mjs — the shipped formula library (fsb-templates.js), pure Node.
//
//   node Tools/formula-sheet-builder/test/templates.test.mjs
//
// Holds the library's shape: keys unique, names unique within a topic, the
// five original topics untouched and first, the grade 6–8 topics' item
// counts, the two presets as exact copies of the formulas they name by
// (topic, name), and every expression either plain text or notation fsb-math.js can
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
eq(list.length, 11, 'eleven entries: nine topics and two presets');
eq(new Set(keys).size, keys.length, 'every key is unique');
eq(keys[0], 'geometry-area-perimeter', 'the first topic is still geometry (smoke-math loads templates[0])');
for (const t of list) {
  ok(typeof t.label === 'string' && t.label.length > 0, `${t.key} has a label`);
  ok(Array.isArray(t.items) && t.items.length > 0, `${t.key} has items`);
  // A preset may hold two formulas of one name from different topics (Algebra 1 has both
  // Standard Forms, line and quadratic); its picks are held unique below instead.
  const names = t.items.map(i => i.name);
  if (!t.key.startsWith('preset-')) eq(new Set(names).size, names.length, `${t.key}: names are unique within the topic`);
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

/* ── presets: copies, by (topic key, formula name) ─────────────────────── */
const PICKS = {
  'preset-middle': [
    ['geometry-area-perimeter', 'Triangle — Area'], ['geometry-area-perimeter', 'Parallelogram — Area'],
    ['geometry-area-perimeter', 'Trapezoid — Area'], ['geometry-area-perimeter', 'Circle — Area'],
    ['geometry-area-perimeter', 'Circle — Circumference'],
    ['geometry-volume-surface-area', 'Rectangular Prism — Volume'], ['geometry-volume-surface-area', 'Cylinder — Volume'],
    ['geometry-volume-surface-area', 'Cone — Volume'], ['geometry-volume-surface-area', 'Sphere — Volume'],
    ['geometry-volume-surface-area', 'Rectangular Prism — Surface Area'],
    ['ratios-percent', 'Unit Rate'], ['ratios-percent', 'Proportion'], ['ratios-percent', 'Percent Proportion'],
    ['ratios-percent', 'Percent Change'], ['ratios-percent', 'Sale Price'],
    ['pythagorean-angles', 'Pythagorean Theorem'], ['pythagorean-angles', 'Triangle Angle Sum'],
    ['pythagorean-angles', 'Polygon Angle Sum'],
    ['exponents-sci', 'Product of Powers'], ['exponents-sci', 'Quotient of Powers'], ['exponents-sci', 'Scientific Notation'],
    ['algebra-linear', 'Slope'], ['algebra-linear', 'Slope-Intercept Form'],
    ['basic-statistics', 'Mean'], ['basic-statistics', 'Mean Absolute Deviation'],
    ['probability', 'Probability of an Event'], ['probability', 'Counting Principle']
  ],
  'preset-algebra1': [
    ...['Slope', 'Slope-Intercept Form', 'Point-Slope Form', 'Standard Form', 'Distance Formula', 'Midpoint Formula'].map(n => ['algebra-linear', n]),
    ...['Standard Form', 'Quadratic Formula', 'Discriminant', 'Vertex Form', 'Axis of Symmetry'].map(n => ['algebra-quadratics', n]),
    ...['Product of Powers', 'Quotient of Powers', 'Power of a Power', 'Zero Exponent', 'Negative Exponent'].map(n => ['exponents-sci', n]),
    ['pythagorean-angles', 'Pythagorean Theorem'], ['exponents-sci', 'Scientific Notation'],
    ['basic-statistics', 'Mean'], ['basic-statistics', 'Mean Absolute Deviation']
  ]
};
eq(keys[9], 'preset-middle', 'the middle-school preset follows the topics');
eq(keys[10], 'preset-algebra1', 'then the Algebra 1 preset');
eq(T.byKey('preset-middle').label, 'Preset — Middle school (6–8)', 'the middle-school preset\'s label');
eq(T.byKey('preset-algebra1').label, 'Preset — Algebra 1', 'the Algebra 1 preset\'s label');
eq(T.byKey('preset-middle').items.length, 27, 'the middle-school preset has 27 formulas');
eq(T.byKey('preset-algebra1').items.length, 20, 'the Algebra 1 preset has 20 formulas');
for (const [pkey, picks] of Object.entries(PICKS)) {
  const items = T.byKey(pkey).items;
  eq(items.length, picks.length, `${pkey}: one formula per pick`);
  const pairs = picks.map(p => p.join(' / '));
  eq(new Set(pairs).size, pairs.length, `${pkey}: no formula is picked twice`);
  picks.forEach(([key, name], idx) => {
    const src = T.byKey(key).items.find(i => i.name === name);
    ok(!!src, `${pkey}: ${key} / ${name} exists`);
    ok(src && JSON.stringify(items[idx]) === JSON.stringify(src), `${pkey} #${idx}: an exact copy of ${key} / ${name}`);
    ok(items[idx] !== src, `${pkey} #${idx}: a copy, not the source object`);
  });
}
// "Standard Form" is in two topics: each preset entry is the one from the topic it names.
const alg = T.byKey('preset-algebra1').items.filter(i => i.name === 'Standard Form').map(i => i.expression);
eq(JSON.stringify(alg), JSON.stringify(['Ax + By = C', 'y = ax² + bx + c']), 'both Standard Forms, each from its own topic');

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
