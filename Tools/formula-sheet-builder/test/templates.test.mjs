// templates.test.mjs — the shipped formula library (fsb-templates.js), pure Node.
//
//   node Tools/formula-sheet-builder/test/templates.test.mjs
//
// Holds the library's shape: keys unique, names unique within a topic, the
// five original topics untouched and first, the grade 6–8 topics' item
// counts, the two presets as exact copies of the formulas they name by
// (topic, name), and every expression either plain text or notation MathNotation can
// draw (a typo in a \frac would otherwise print as raw backslashes), and the five science
// packs (S29) after the presets, with every worked example recomputed from its givens,
// and (M02) a worked plug-in example under every math formula, recomputed too.
// Exits 1 on any failure.

import '../../../_shared/math-notation.js';
globalThis.window ??= globalThis;
await import('../fsb-templates.js');

const M = globalThis.MathNotation;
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
eq(list.length, 16, 'sixteen entries: nine math topics, two presets, five science packs (S29)');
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

/* ── science packs (S29): after the presets, each formula with variables and a worked example ── */
const SCIENCE = [
  ['science-density', 'Science: Density and Matter', 4],
  ['science-motion', 'Science: Speed and Motion', 5],
  ['science-force-energy', 'Science: Force, Work and Energy', 7],
  ['science-electricity', 'Science: Electricity (Ohm\'s law)', 6],
  ['science-waves-heat', 'Science: Waves and Heat', 5]
];
SCIENCE.forEach(([key, label, n], idx) => {
  eq(keys[11 + idx], key, `entry ${11 + idx} is ${key}`);
  eq(T.byKey(key) && T.byKey(key).label, label, `${key}'s label`);
  eq(T.byKey(key) && T.byKey(key).items.length, n, `${key} has ${n} formulas`);
});
eq(new Set(SCIENCE.map(s => s[0])).size, 5, 'the five science keys are unique');
// No science formula slipped into a preset. Since M02 a preset copies the whole formula,
// worked example included, so the test is by topic, not by the fields a science formula has.
for (const p of ['preset-middle', 'preset-algebra1']) {
  ok(T.byKey(p).items.every(i => !(i.variables && i.variables.length)), `${p} holds no science formula`);
  ok(T.byKey(p).items.every(i => typeof i.workedExample === 'string' && i.workedExample.length > 0), `${p}: every formula came with its worked example`);
}

// Every worked example, recomputed. calc() takes the numbers of the example's first
// sentence (the givens) and returns the answer from the formula; the answer is the number
// after the example's last "= ". The arithmetic written between the last two "=" signs is
// evaluated too, so a typo in either the givens, the working or the answer fails.
const G = 9.8, C_WATER = 4.18;
const CALC = {
  'science-density': {
    'Density': ([m, V]) => m / V,
    'Mass from Density': ([D, V]) => D * V,
    'Volume from Density': ([m, D]) => m / D,
    'Volume by Displacement': ([before, after]) => after - before
  },
  'science-motion': {
    'Speed': ([d, t]) => d / t,
    'Distance': ([v, t]) => v * t,
    'Time': ([d, v]) => d / v,
    'Average Speed': ([d1, t1, stop, d2, t2]) => (d1 + d2) / (t1 + stop + t2),
    'Acceleration': ([vi, vf, t]) => (vf - vi) / t
  },
  'science-force-energy': {
    'Force': ([m, a]) => m * a,
    'Weight': ([m]) => m * G,
    'Work': ([F, d]) => F * d,
    'Power': ([W, t]) => W / t,
    'Kinetic Energy': ([m, v]) => 0.5 * m * v * v,
    'Gravitational Potential Energy': ([m, h]) => m * G * h,
    'Pressure': ([F, A]) => F / A
  },
  'science-electricity': {
    'Ohm\'s Law': ([R, I]) => I * R,
    'Current': ([V, R]) => V / R,
    'Resistance': ([V, I]) => V / I,
    'Electric Power': ([V, I]) => I * V,
    'Resistors in Series': ([a, b, c]) => a + b + c,
    'Resistors in Parallel': ([r]) => 1 / (1 / r + 1 / r) // "Two 10 Ω resistors"
  },
  'science-waves-heat': {
    'Wave Speed': ([f, lambda]) => f * lambda,
    'Frequency and Period': ([T]) => 1 / T,
    'Heat Energy': ([m, dT]) => m * C_WATER * dT,
    'Celsius to Fahrenheit': ([c]) => (9 / 5) * c + 32,
    'Celsius to Kelvin': ([c]) => c + 273.15
  }
};
// What the sheet shows: toHtml's text with the tags and the spoken aria-label taken off
// (the label spells a subscript as "v_(f)", which is right for a screen reader).
const shown = s => M.toHtml(s).replace(/aria-label="[^"]*"/g, '').replace(/<[^>]*>/g, '');
const nums = s => (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
const close = (a, b) => Math.abs(a - b) < 1e-9;
const evalWorking = s => {
  const js = s.replace(/×/g, '*').replace(/−/g, '-').replace(/½/g, '0.5').replace(/(\d)²/g, '$1**2');
  if (!/^[\d\s.+\-*/()]+$/.test(js)) return NaN;
  return Function('"use strict"; return (' + js + ');')();
};
let examples = 0;
for (const [key] of SCIENCE) {
  const t = T.byKey(key);
  for (const i of t.items) {
    const where = `${key} / ${i.name}`;
    ok(Array.isArray(i.variables) && i.variables.length > 0, `${where}: has variables`);
    ok((i.variables || []).every(v => typeof v.symbol === 'string' && v.symbol.trim() && typeof v.meaning === 'string' && v.meaning.trim()),
      `${where}: every variable has a symbol and a meaning`);
    for (const v of i.variables || []) {
      const drawn = shown(v.symbol);
      ok(!drawn.includes('\\') && !drawn.includes('_'), `${where}: symbol ${v.symbol} draws with no backslash or underscore left`);
    }
    ok(typeof i.workedExample === 'string' && i.workedExample.trim().length > 0, `${where}: has a worked example`);
    const calc = CALC[key] && CALC[key][i.name];
    if (!ok(typeof calc === 'function', `${where}: the suite knows how to recompute it`)) continue;
    const ex = i.workedExample;
    const first = ex.slice(0, ex.indexOf('. ') + 1);
    const parts = ex.split('= ');
    const answer = nums(parts[parts.length - 1])[0];
    const want = calc(nums(first));
    ok(close(answer, want), `${where}: the answer ${answer} is what the formula gives from the givens (${want})`);
    const working = parts[parts.length - 2].replace(/,\s*so\b.*$/, '').trim();
    ok(close(evalWorking(working), answer), `${where}: the working "${working}" comes to ${answer}`);
    examples++;
  }
}
eq(examples, 27, 'all 27 science formulas have a worked example that checks out');
// The spec's named answers, spelled out once more.
const answerOf = (key, name) => { const p = T.byKey(key).items.find(i => i.name === name).workedExample.split('= '); return nums(p[p.length - 1])[0]; };
eq(answerOf('science-density', 'Density'), 2.7, 'density 54 g / 20 cm³ = 2.7');
eq(answerOf('science-electricity', 'Ohm\'s Law'), 4.5, 'Ohm\'s law 0.45 A × 10 Ω = 4.5 V');
eq(answerOf('science-force-energy', 'Kinetic Energy'), 9, 'KE ½ × 2 kg × (3 m/s)² = 9 J');
eq(answerOf('science-force-energy', 'Weight'), 49, 'weight 5 kg × 9.8 = 49 N');
eq(answerOf('science-motion', 'Speed'), 5, 'speed 120 m / 24 s = 5 m/s (the spec had 8 s and 15 m/s, faster than any runner; changed after the Opus read)');
eq(answerOf('science-waves-heat', 'Heat Energy'), 4180, 'Q = 100 g × 4.18 × 10 °C = 4180 J');
eq(answerOf('science-electricity', 'Resistors in Parallel'), 5, 'two 10 Ω in parallel = 5 Ω');
eq(answerOf('science-waves-heat', 'Celsius to Fahrenheit'), 77, '25 °C = 77 °F');
// The constants, written where a teacher reads them.
ok(T.byKey('science-force-energy').items.find(i => i.name === 'Weight').note.includes('9.8 N/kg'), 'g = 9.8 N/kg is on the sheet');
ok(T.byKey('science-waves-heat').items.find(i => i.name === 'Heat Energy').note.includes('4.18 J/g·°C'), 'c of water = 4.18 J/g·°C is on the sheet');
ok(T.byKey('science-waves-heat').items.find(i => i.name === 'Celsius to Kelvin').expression.includes('273.15'), 'K = °C + 273.15');

/* ── M02: a worked plug-in example under every math formula, recomputed ── */
// Each entry recomputes the answer from the givens written here, independently of the
// example's text, and names the text the example must end with: so a slip in the answer,
// or an example that stops before its answer, fails. Results that are π multiples are
// held to two decimals as printed.
const r2 = x => x.toFixed(2);
const PI = Math.PI;
const MATH_EX = {
  'geometry-area-perimeter': {
    'Rectangle — Area': `= ${8 * 5}`,
    'Rectangle — Perimeter': `= ${2 * 8 + 2 * 5}`,
    'Square — Area': `= ${7 ** 2}`,
    'Square — Perimeter': `= ${4 * 7}`,
    'Triangle — Area': `= ${0.5 * 10 * 6}`,
    'Triangle — Perimeter': `= ${3 + 4 + 5}`,
    'Parallelogram — Area': `= ${9 * 4}`,
    'Trapezoid — Area': `= ${0.5 * (6 + 10) * 4}`,
    'Circle — Area': `= ${3 ** 2}π ≈ ${r2(PI * 9)}`,
    'Circle — Circumference': `= ${2 * 5}π ≈ ${r2(2 * PI * 5)}`
  },
  'geometry-volume-surface-area': {
    'Cube — Volume': `= ${4 ** 3}`,
    'Cube — Surface Area': `= ${6 * 4 ** 2}`,
    'Rectangular Prism — Volume': `= ${5 * 3 * 2}`,
    'Rectangular Prism — Surface Area': `= ${2 * (5 * 3 + 5 * 2 + 3 * 2)}`,
    'Cylinder — Volume': `= ${9 * 5}π ≈ ${r2(PI * 9 * 5)}`,
    'Cylinder — Surface Area': `= ${2 * 9 + 2 * 3 * 5}π ≈ ${r2(2 * PI * 9 + 2 * PI * 3 * 5)}`,
    'Sphere — Volume': `= ${4 / 3 * 27}π ≈ ${r2(4 / 3 * PI * 27)}`,
    'Sphere — Surface Area': `= ${4 * 9}π ≈ ${r2(4 * PI * 9)}`,
    'Cone — Volume': `= ${9 * 4 / 3}π ≈ ${r2(PI * 9 * 4 / 3)}`
  },
  'algebra-linear': {
    'Slope': `= ${(8 - 2) / (4 - 1)}`,
    'Slope-Intercept Form': `= ${3 * 4 - 2}`,
    'Point-Slope Form': `y = 2x + ${5 - 2 * 1}`,
    'Standard Form': `y-intercept 12 ÷ 3 = ${12 / 3}`,
    'Distance Formula': `= ${Math.hypot(4 - 1, 6 - 2)}`,
    'Midpoint Formula': `= (${(2 + 8) / 2}, ${(4 + 10) / 2})`
  },
  'algebra-quadratics': {
    'Standard Form': `= ${2 ** 2 - 4 * 2 + 3}`.replace('-', '−'),
    'Quadratic Formula': `= ${(5 + Math.sqrt(25 - 24)) / 2} or ${(5 - Math.sqrt(25 - 24)) / 2}`,
    'Discriminant': `= ${2 ** 2 - 4 * 1 * 5}, no real roots`.replace('-', '−'),
    'Vertex Form': 'vertex (3, 1)',
    'Axis of Symmetry': `= ${6 / (2 * 1)}`
  },
  'basic-statistics': {
    'Mean': `= ${(4 + 7 + 9 + 12) / 4}`,
    'Median': `median ${[3, 9, 5, 7, 1].sort((a, b) => a - b)[2]}`,
    'Mode': 'mode 3',
    'Range': `= ${31 - 18}`,
    'Mean Absolute Deviation': `= ${[2, 4, 6, 8].reduce((s, x) => s + Math.abs(x - 5), 0) / 4}`
  },
  'ratios-percent': {
    'Unit Rate': `= ${150 / 3} miles per hour`,
    'Equivalent Ratios': `= ${2 * 4}/${3 * 4}`,
    'Proportion': `x = ${3 * 20 / 5}`,
    'Percent Proportion': `p = ${18 / 24 * 100}, so ${18 / 24 * 100}%`,
    'Percent of a Number': `= ${Math.round(0.35 * 80 * 100) / 100}`,
    'Percent Change': `= ${(50 - 40) / 40 * 100}% increase`,
    'Sale Price': `= $${80 * 0.75}`,
    'Price With Tax': `= $${(40 * 1.08).toFixed(2)}`,
    'Simple Interest': `= $${Math.round(500 * 0.04 * 3)}`,
    'Distance': `= ${55 * 2.5} miles`
  },
  'pythagorean-angles': {
    'Pythagorean Theorem': `c = ${Math.sqrt(36 + 64)}`,
    'Finding a Leg': `= ${Math.sqrt(169 - 25)}`,
    'Finding the Hypotenuse': `= ${Math.sqrt(25 + 144)}`,
    'Right-Triangle Test': `= ${Math.sqrt(49 + 576)}², a right triangle`,
    'Triangle Angle Sum': `= ${180 - 50 - 60}°`,
    'Complementary Angles': `= ${90 - 35}°`,
    'Supplementary Angles': `= ${180 - 112}°`,
    'Exterior Angle': `= ${40 + 65}°`,
    'Polygon Angle Sum': `= ${(6 - 2) * 180}°`,
    'Each Angle, Regular Polygon': `= ${(5 - 2) * 180 / 5}°`,
    '45°-45°-90° Triangle': `5√2 ≈ ${r2(5 * Math.SQRT2)}`,
    '30°-60°-90° Triangle': `4√3 ≈ ${r2(4 * Math.sqrt(3))}, ${2 * 4}`
  },
  'exponents-sci': {
    'Product of Powers': `= ${2 ** 7}`,
    'Quotient of Powers': `= ${5 ** 4}`,
    'Power of a Power': `= ${3 ** 6}`,
    'Power of a Product': `= ${(2 * 3) ** 2}`,
    'Zero Exponent': `= ${7 ** 0}`,
    'Negative Exponent': `= 1/${2 ** 3}`,
    'Scientific Notation': `= ${45000 / 10 ** 4} × 10⁴`,
    'Multiplying in Scientific Notation': `= ${4 * 5 / 10} × 10⁶`,
    'Square Root of a Square': `= ${Math.sqrt(49)}`,
    'Cube Root': `= ${Math.round(Math.cbrt(27))}`
  },
  'probability': {
    'Probability of an Event': '= 2/6 = 1/3',
    'Complement': `= ${Math.round((1 - 0.3) * 10) / 10}`,
    'Independent Events': `= 1/${2 * 6}`,
    'Dependent Events': `= ${3 * 2 / 2}/${5 * 4 / 2}`,
    'Experimental Probability': `= ${18 / 30}`,
    'Expected Count': `= ${60 / 6}`,
    'Counting Principle': `= ${3 * 4} outfits`,
    'Fair Coin Flips': `= ${2 ** 4} outcomes`
  }
};
// Exponent results above are written with superscripts in the examples; their checks name them.
let mathExamples = 0;
for (const [key, byName] of Object.entries(MATH_EX)) {
  const t = T.byKey(key);
  eq(Object.keys(byName).length, t.items.length, `${key}: the suite recomputes every formula`);
  for (const i of t.items) {
    const where = `${key} / ${i.name}`;
    const want = byName[i.name];
    if (!ok(typeof want === 'string', `${where}: the suite knows its answer`)) continue;
    const ex = i.workedExample || '';
    ok(ex.endsWith(want), `${where}: the example ends with "${want}" (got "${ex}")`);
    ok(ex.includes(' → ') || /^[^→]*=/.test(ex), `${where}: the example shows its givens or its working`);
    ok(!/[\\{}^_]/.test(ex), `${where}: plain text, no notation (the example field is not typeset)`);
    mathExamples++;
  }
}
eq(mathExamples, 75, 'all 75 math formulas carry a worked example that recomputes (M02)');

/* ── every expression draws ───────────────────────────────────────────── */
let marked = 0;
for (const t of list) {
  for (const i of t.items) {
    if (M.hasMarkup(i.expression)) {
      marked++;
      ok(M.parse(i.expression) !== null, `${t.key} / ${i.name}: notation parses: ${i.expression}`);
      ok(!M.toText(i.expression).includes('\\'), `${t.key} / ${i.name}: no backslash is left in the drawn text`);
      ok(!shown(i.expression).includes('_'), `${t.key} / ${i.name}: no raw underscore is left on the sheet`);
    }
  }
}
ok(marked >= 20, `the new topics use notation (${marked} expressions with marks)`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
