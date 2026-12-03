/* Formula Reference Sheet Builder — template config.
   Each template is a plain data object: a label plus a list of
   {name, expression, note} formula entries. Adding a new topic later is
   just adding an entry to TEMPLATES — the picker and renderer don't change. */
(function (global) {
  'use strict';

  var TEMPLATES = [
    {
      key: 'geometry-area-perimeter',
      label: 'Geometry — Area & Perimeter',
      items: [
        { name: 'Rectangle — Area', expression: 'A = l × w', note: 'length × width' },
        { name: 'Rectangle — Perimeter', expression: 'P = 2l + 2w', note: '' },
        { name: 'Square — Area', expression: 'A = s²', note: 's = side length' },
        { name: 'Square — Perimeter', expression: 'P = 4s', note: '' },
        { name: 'Triangle — Area', expression: 'A = ½ b h', note: 'b = base, h = height' },
        { name: 'Triangle — Perimeter', expression: 'P = a + b + c', note: 'sum of all three sides' },
        { name: 'Parallelogram — Area', expression: 'A = b h', note: '' },
        { name: 'Trapezoid — Area', expression: 'A = ½ (b₁ + b₂) h', note: 'b₁, b₂ = parallel sides' },
        { name: 'Circle — Area', expression: 'A = π r²', note: '' },
        { name: 'Circle — Circumference', expression: 'C = 2π r', note: '' }
      ]
    },
    {
      key: 'geometry-volume-surface-area',
      label: 'Geometry — Volume & Surface Area',
      items: [
        { name: 'Cube — Volume', expression: 'V = s³', note: '' },
        { name: 'Cube — Surface Area', expression: 'SA = 6s²', note: '' },
        { name: 'Rectangular Prism — Volume', expression: 'V = l × w × h', note: '' },
        { name: 'Rectangular Prism — Surface Area', expression: 'SA = 2(lw + lh + wh)', note: '' },
        { name: 'Cylinder — Volume', expression: 'V = π r² h', note: '' },
        { name: 'Cylinder — Surface Area', expression: 'SA = 2π r² + 2π r h', note: '' },
        { name: 'Sphere — Volume', expression: 'V = 4⁄3 π r³', note: '' },
        { name: 'Sphere — Surface Area', expression: 'SA = 4π r²', note: '' },
        { name: 'Cone — Volume', expression: 'V = 1⁄3 π r² h', note: '' }
      ]
    },
    {
      key: 'algebra-linear',
      label: 'Algebra — Linear Equations',
      items: [
        { name: 'Slope', expression: 'm = (y₂ − y₁) / (x₂ − x₁)', note: 'rise over run' },
        { name: 'Slope-Intercept Form', expression: 'y = mx + b', note: 'b = y-intercept' },
        { name: 'Point-Slope Form', expression: 'y − y₁ = m(x − x₁)', note: '' },
        { name: 'Standard Form', expression: 'Ax + By = C', note: '' },
        { name: 'Distance Formula', expression: 'd = √[(x₂−x₁)² + (y₂−y₁)²]', note: '' },
        { name: 'Midpoint Formula', expression: 'M = ((x₁+x₂)/2, (y₁+y₂)/2)', note: '' }
      ]
    },
    {
      key: 'algebra-quadratics',
      label: 'Algebra — Quadratics',
      items: [
        { name: 'Standard Form', expression: 'y = ax² + bx + c', note: '' },
        { name: 'Quadratic Formula', expression: 'x = [−b ± √(b² − 4ac)] / 2a', note: '' },
        { name: 'Discriminant', expression: 'Δ = b² − 4ac', note: '> 0 two roots, = 0 one root, < 0 none real' },
        { name: 'Vertex Form', expression: 'y = a(x − h)² + k', note: '(h, k) = vertex' },
        { name: 'Axis of Symmetry', expression: 'x = −b / 2a', note: '' }
      ]
    },
    {
      key: 'basic-statistics',
      label: 'Basic Statistics',
      items: [
        { name: 'Mean', expression: 'x̄ = (Σx) / n', note: 'sum of values ÷ count' },
        { name: 'Median', expression: 'middle value', note: 'of data sorted least to greatest' },
        { name: 'Mode', expression: 'most frequent value', note: '' },
        { name: 'Range', expression: 'max − min', note: '' },
        { name: 'Mean Absolute Deviation', expression: 'MAD = (Σ|x − x̄|) / n', note: '' }
      ]
    },
    /* Grades 6–8 topics (M01). These use fsb-math.js notation (\frac, \sqrt, ^);
       the five topics above stay plain text, so sheets saved from them print as before. */
    {
      key: 'ratios-percent',
      label: 'Ratios, Rates & Percent',
      items: [
        { name: 'Unit Rate', expression: 'rate = \\frac{a}{b}', note: 'a per b; divide to get the amount for 1' },
        { name: 'Equivalent Ratios', expression: '\\frac{a}{b} = \\frac{a × k}{b × k}', note: 'k ≠ 0' },
        { name: 'Proportion', expression: '\\frac{a}{b} = \\frac{c}{d}  ⇒  ad = bc', note: 'cross products are equal' },
        { name: 'Percent Proportion', expression: '\\frac{part}{whole} = \\frac{percent}{100}', note: '' },
        { name: 'Percent of a Number', expression: 'part = percent × whole', note: 'write the percent as a decimal' },
        { name: 'Percent Change', expression: 'percent change = \\frac{new − old}{old} × 100%', note: 'positive = increase, negative = decrease' },
        { name: 'Sale Price', expression: 'sale price = original × (1 − discount rate)', note: 'discount rate as a decimal' },
        { name: 'Price With Tax', expression: 'total = price × (1 + tax rate)', note: 'tax rate as a decimal' },
        { name: 'Simple Interest', expression: 'I = Prt', note: 'P = principal, r = yearly rate as a decimal, t = years' },
        { name: 'Distance', expression: 'd = rt', note: 'r = rate (speed), t = time' }
      ]
    },
    {
      key: 'pythagorean-angles',
      label: 'Pythagorean Theorem & Angles',
      items: [
        { name: 'Pythagorean Theorem', expression: 'a^2 + b^2 = c^2', note: 'right triangle; c = hypotenuse' },
        { name: 'Finding a Leg', expression: 'a = \\sqrt{c^2 − b^2}', note: '' },
        { name: 'Finding the Hypotenuse', expression: 'c = \\sqrt{a^2 + b^2}', note: '' },
        { name: 'Right-Triangle Test', expression: 'a^2 + b^2 = c^2  ⇒  right triangle', note: 'c is the longest side' },
        { name: 'Triangle Angle Sum', expression: '∠A + ∠B + ∠C = 180°', note: '' },
        { name: 'Complementary Angles', expression: 'x + y = 90°', note: '' },
        { name: 'Supplementary Angles', expression: 'x + y = 180°', note: '' },
        { name: 'Exterior Angle', expression: 'exterior angle = sum of the two remote interior angles', note: 'of a triangle' },
        { name: 'Polygon Angle Sum', expression: 'S = (n − 2) × 180°', note: 'sum of the interior angles; n = number of sides' },
        { name: 'Each Angle, Regular Polygon', expression: 'each angle = \\frac{(n − 2) × 180°}{n}', note: 'n = number of sides' },
        { name: '45°-45°-90° Triangle', expression: 'x, x, x\\sqrt{2}', note: 'leg, leg, hypotenuse' },
        { name: '30°-60°-90° Triangle', expression: 'x, x\\sqrt{3}, 2x', note: 'short leg, long leg, hypotenuse' }
      ]
    },
    {
      key: 'exponents-sci',
      label: 'Exponent Laws & Scientific Notation',
      items: [
        { name: 'Product of Powers', expression: 'a^m × a^n = a^{m+n}', note: '' },
        { name: 'Quotient of Powers', expression: '\\frac{a^m}{a^n} = a^{m−n}', note: 'a ≠ 0' },
        { name: 'Power of a Power', expression: '(a^m)^n = a^{mn}', note: '' },
        { name: 'Power of a Product', expression: '(ab)^n = a^n b^n', note: '' },
        { name: 'Zero Exponent', expression: 'a^0 = 1', note: 'a ≠ 0' },
        { name: 'Negative Exponent', expression: 'a^{−n} = \\frac{1}{a^n}', note: 'a ≠ 0' },
        { name: 'Scientific Notation', expression: 'N = a × 10^n', note: '1 ≤ a < 10, n an integer' },
        { name: 'Multiplying in Scientific Notation', expression: '(a × 10^m)(b × 10^n) = ab × 10^{m+n}', note: 'if ab ≥ 10, divide ab by 10 and add 1 to the exponent' },
        { name: 'Square Root of a Square', expression: '\\sqrt{a^2} = a', note: 'a ≥ 0' },
        { name: 'Cube Root', expression: '\\sqrt[3]{a^3} = a', note: '' }
      ]
    },
    {
      key: 'probability',
      label: 'Probability',
      items: [
        { name: 'Probability of an Event', expression: 'P(event) = \\frac{favorable outcomes}{total outcomes}', note: 'equally likely outcomes; from 0 (impossible) to 1 (certain)' },
        { name: 'Complement', expression: 'P(not A) = 1 − P(A)', note: '' },
        { name: 'Independent Events', expression: 'P(A and B) = P(A) × P(B)', note: 'one does not change the other' },
        { name: 'Dependent Events', expression: 'P(A and B) = P(A) × P(B after A)', note: 'the first changes the second' },
        { name: 'Experimental Probability', expression: 'P = \\frac{times it happened}{number of trials}', note: '' },
        { name: 'Expected Count', expression: 'expected = P(event) × trials', note: '' },
        { name: 'Counting Principle', expression: 'total outcomes = m × n', note: 'm ways for one choice, n ways for the next' },
        { name: 'Fair Coin Flips', expression: 'outcomes = 2^n', note: 'n = number of flips' }
      ]
    }
  ];

  function byKey(key) {
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].key === key) return TEMPLATES[i];
    return null;
  }

  /* Presets (M01): one-click mixed sheets, copied from the topics above at load by
     (topic key, formula name), never by name alone ("Standard Form" is in two topics).
     A formula is written once, in its topic; a preset holds copies, so the picker,
     Load template and the renderer treat it as one more topic. A pick that names
     nothing is left out (templates.test.mjs holds the counts). */
  var PRESETS = [
    {
      key: 'preset-middle',
      label: 'Preset — Middle school (6–8)',
      picks: [
        ['geometry-area-perimeter', ['Triangle — Area', 'Parallelogram — Area', 'Trapezoid — Area', 'Circle — Area', 'Circle — Circumference']],
        ['geometry-volume-surface-area', ['Rectangular Prism — Volume', 'Cylinder — Volume', 'Cone — Volume', 'Sphere — Volume', 'Rectangular Prism — Surface Area']],
        ['ratios-percent', ['Unit Rate', 'Proportion', 'Percent Proportion', 'Percent Change', 'Sale Price']],
        ['pythagorean-angles', ['Pythagorean Theorem', 'Triangle Angle Sum', 'Polygon Angle Sum']],
        ['exponents-sci', ['Product of Powers', 'Quotient of Powers', 'Scientific Notation']],
        ['algebra-linear', ['Slope', 'Slope-Intercept Form']],
        ['basic-statistics', ['Mean', 'Mean Absolute Deviation']],
        ['probability', ['Probability of an Event', 'Counting Principle']]
      ]
    },
    {
      key: 'preset-algebra1',
      label: 'Preset — Algebra 1',
      picks: [
        ['algebra-linear', ['Slope', 'Slope-Intercept Form', 'Point-Slope Form', 'Standard Form', 'Distance Formula', 'Midpoint Formula']],
        ['algebra-quadratics', ['Standard Form', 'Quadratic Formula', 'Discriminant', 'Vertex Form', 'Axis of Symmetry']],
        ['exponents-sci', ['Product of Powers', 'Quotient of Powers', 'Power of a Power', 'Zero Exponent', 'Negative Exponent']],
        ['pythagorean-angles', ['Pythagorean Theorem']],
        ['exponents-sci', ['Scientific Notation']],
        ['basic-statistics', ['Mean', 'Mean Absolute Deviation']]
      ]
    }
  ];

  function pick(key, name) {
    var t = byKey(key);
    if (!t) return null;
    for (var i = 0; i < t.items.length; i++) {
      var it = t.items[i];
      if (it.name === name) return { name: it.name, expression: it.expression, note: it.note };
    }
    return null;
  }

  PRESETS.forEach(function (p) {
    var items = [];
    p.picks.forEach(function (group) {
      group[1].forEach(function (name) {
        var it = pick(group[0], name);
        if (it) items.push(it);
      });
    });
    TEMPLATES.push({ key: p.key, label: p.label, items: items });
  });

  global.FormulaTemplates = { TEMPLATES: TEMPLATES, byKey: byKey };
})(typeof window !== 'undefined' ? window : global);
