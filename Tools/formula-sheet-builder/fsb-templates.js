/* Formula Reference Sheet Builder — template config.
   Each template is a plain data object: a label plus a list of
   {name, expression, note, workedExample, variables?} formula entries. Every
   shipped formula carries one worked plug-in example (M02), plain text as the
   editor's example field is; templates.test.mjs recomputes each one. Adding a new topic later is
   just adding an entry to TEMPLATES — the picker and renderer don't change. */
(function (global) {
  'use strict';

  var TEMPLATES = [
    {
      key: 'geometry-area-perimeter',
      label: 'Geometry — Area & Perimeter',
      items: [
        { name: 'Rectangle — Area', expression: 'A = l × w', note: 'length × width',
          workedExample: 'l = 8, w = 5 → A = 8 × 5 = 40' },
        { name: 'Rectangle — Perimeter', expression: 'P = 2l + 2w', note: '',
          workedExample: 'l = 8, w = 5 → P = 2(8) + 2(5) = 26' },
        { name: 'Square — Area', expression: 'A = s²', note: 's = side length',
          workedExample: 's = 7 → A = 7² = 49' },
        { name: 'Square — Perimeter', expression: 'P = 4s', note: '',
          workedExample: 's = 7 → P = 4 × 7 = 28' },
        { name: 'Triangle — Area', expression: 'A = ½ b h', note: 'b = base, h = height',
          workedExample: 'b = 10, h = 6 → A = ½ × 10 × 6 = 30' },
        { name: 'Triangle — Perimeter', expression: 'P = a + b + c', note: 'sum of all three sides',
          workedExample: 'sides 3, 4, 5 → P = 3 + 4 + 5 = 12' },
        { name: 'Parallelogram — Area', expression: 'A = b h', note: '',
          workedExample: 'b = 9, h = 4 → A = 9 × 4 = 36' },
        { name: 'Trapezoid — Area', expression: 'A = ½ (b₁ + b₂) h', note: 'b₁, b₂ = parallel sides',
          workedExample: 'b₁ = 6, b₂ = 10, h = 4 → A = ½(6 + 10)(4) = 32' },
        { name: 'Circle — Area', expression: 'A = π r²', note: '',
          workedExample: 'r = 3 → A = π × 3² = 9π ≈ 28.27' },
        { name: 'Circle — Circumference', expression: 'C = 2π r', note: '',
          workedExample: 'r = 5 → C = 2π(5) = 10π ≈ 31.42' }
      ]
    },
    {
      key: 'geometry-volume-surface-area',
      label: 'Geometry — Volume & Surface Area',
      items: [
        { name: 'Cube — Volume', expression: 'V = s³', note: '',
          workedExample: 's = 4 → V = 4³ = 64' },
        { name: 'Cube — Surface Area', expression: 'SA = 6s²', note: '',
          workedExample: 's = 4 → SA = 6 × 4² = 96' },
        { name: 'Rectangular Prism — Volume', expression: 'V = l × w × h', note: '',
          workedExample: 'l = 5, w = 3, h = 2 → V = 5 × 3 × 2 = 30' },
        { name: 'Rectangular Prism — Surface Area', expression: 'SA = 2(lw + lh + wh)', note: '',
          workedExample: 'l = 5, w = 3, h = 2 → SA = 2(15 + 10 + 6) = 62' },
        { name: 'Cylinder — Volume', expression: 'V = π r² h', note: '',
          workedExample: 'r = 3, h = 5 → V = π × 3² × 5 = 45π ≈ 141.37' },
        { name: 'Cylinder — Surface Area', expression: 'SA = 2π r² + 2π r h', note: '',
          workedExample: 'r = 3, h = 5 → SA = 2π(9) + 2π(15) = 48π ≈ 150.80' },
        { name: 'Sphere — Volume', expression: 'V = 4⁄3 π r³', note: '',
          workedExample: 'r = 3 → V = 4⁄3 π × 27 = 36π ≈ 113.10' },
        { name: 'Sphere — Surface Area', expression: 'SA = 4π r²', note: '',
          workedExample: 'r = 3 → SA = 4π × 9 = 36π ≈ 113.10' },
        { name: 'Cone — Volume', expression: 'V = 1⁄3 π r² h', note: '',
          workedExample: 'r = 3, h = 4 → V = 1⁄3 π × 9 × 4 = 12π ≈ 37.70' }
      ]
    },
    {
      key: 'algebra-linear',
      label: 'Algebra — Linear Equations',
      items: [
        { name: 'Slope', expression: 'm = (y₂ − y₁) / (x₂ − x₁)', note: 'rise over run',
          workedExample: '(1, 2) and (4, 8) → m = (8 − 2) / (4 − 1) = 6 / 3 = 2' },
        { name: 'Slope-Intercept Form', expression: 'y = mx + b', note: 'b = y-intercept',
          workedExample: 'm = 3, b = −2, x = 4 → y = 3(4) − 2 = 10' },
        { name: 'Point-Slope Form', expression: 'y − y₁ = m(x − x₁)', note: '',
          workedExample: 'm = 2 through (1, 5) → y − 5 = 2(x − 1), so y = 2x + 3' },
        { name: 'Standard Form', expression: 'Ax + By = C', note: '',
          workedExample: '2x + 3y = 12 → x-intercept 12 ÷ 2 = 6, y-intercept 12 ÷ 3 = 4' },
        { name: 'Distance Formula', expression: 'd = √[(x₂−x₁)² + (y₂−y₁)²]', note: '',
          workedExample: '(1, 2) and (4, 6) → d = √(3² + 4²) = √25 = 5' },
        { name: 'Midpoint Formula', expression: 'M = ((x₁+x₂)/2, (y₁+y₂)/2)', note: '',
          workedExample: '(2, 4) and (8, 10) → M = ((2 + 8)/2, (4 + 10)/2) = (5, 7)' }
      ]
    },
    {
      key: 'algebra-quadratics',
      label: 'Algebra — Quadratics',
      items: [
        { name: 'Standard Form', expression: 'y = ax² + bx + c', note: '',
          workedExample: 'y = x² − 4x + 3 at x = 2 → y = 4 − 8 + 3 = −1' },
        { name: 'Quadratic Formula', expression: 'x = [−b ± √(b² − 4ac)] / 2a', note: '',
          workedExample: 'x² − 5x + 6 = 0 → x = (5 ± √1) / 2 = 3 or 2' },
        { name: 'Discriminant', expression: 'Δ = b² − 4ac', note: '> 0 two roots, = 0 one root, < 0 none real',
          workedExample: 'x² + 2x + 5 → Δ = 2² − 4(1)(5) = 4 − 20 = −16, no real roots' },
        { name: 'Vertex Form', expression: 'y = a(x − h)² + k', note: '(h, k) = vertex',
          workedExample: 'y = 2(x − 3)² + 1 → vertex (3, 1)' },
        { name: 'Axis of Symmetry', expression: 'x = −b / 2a', note: '',
          workedExample: 'y = x² − 6x + 5 → x = −(−6) / 2(1) = 6 / 2 = 3' }
      ]
    },
    {
      key: 'basic-statistics',
      label: 'Basic Statistics',
      items: [
        { name: 'Mean', expression: 'x̄ = (Σx) / n', note: 'sum of values ÷ count',
          workedExample: '4, 7, 9, 12 → 32 ÷ 4 = 8' },
        { name: 'Median', expression: 'middle value', note: 'of data sorted least to greatest',
          workedExample: '3, 9, 5, 7, 1 → sorted 1, 3, 5, 7, 9 → median 5' },
        { name: 'Mode', expression: 'most frequent value', note: '',
          workedExample: '2, 3, 3, 4, 5, 3 → 3 appears most often → mode 3' },
        { name: 'Range', expression: 'max − min', note: '',
          workedExample: '18, 25, 31 → 31 − 18 = 13' },
        { name: 'Mean Absolute Deviation', expression: 'MAD = (Σ|x − x̄|) / n', note: '',
          workedExample: '2, 4, 6, 8 → mean 5, distances 3, 1, 1, 3 → 8 ÷ 4 = 2' }
      ]
    },
    /* Grades 6–8 topics (M01). These use MathNotation (_shared/math-notation.js) notation (\frac, \sqrt, ^);
       the five topics above stay plain text, so sheets saved from them print as before. */
    {
      key: 'ratios-percent',
      label: 'Ratios, Rates & Percent',
      items: [
        { name: 'Unit Rate', expression: 'rate = \\frac{a}{b}', note: 'a per b; divide to get the amount for 1',
          workedExample: '150 miles in 3 hours → 150 ÷ 3 = 50 miles per hour' },
        { name: 'Equivalent Ratios', expression: '\\frac{a}{b} = \\frac{a × k}{b × k}', note: 'k ≠ 0',
          workedExample: '2/3, k = 4 → (2 × 4)/(3 × 4) = 8/12' },
        { name: 'Proportion', expression: '\\frac{a}{b} = \\frac{c}{d}  ⇒  ad = bc', note: 'cross products are equal',
          workedExample: '3/5 = x/20 → 5x = 60, x = 12' },
        { name: 'Percent Proportion', expression: '\\frac{part}{whole} = \\frac{percent}{100}', note: '',
          workedExample: '18 out of 24 → 18/24 = p/100, p = 75, so 75%' },
        { name: 'Percent of a Number', expression: 'part = percent × whole', note: 'write the percent as a decimal',
          workedExample: '35% of 80 → 0.35 × 80 = 28' },
        { name: 'Percent Change', expression: 'percent change = \\frac{new − old}{old} × 100%', note: 'positive = increase, negative = decrease',
          workedExample: '40 → 50: (50 − 40)/40 × 100 = 25% increase' },
        { name: 'Sale Price', expression: 'sale price = original × (1 − discount rate)', note: 'discount rate as a decimal',
          workedExample: '$80, 25% off → 80 × (1 − 0.25) = 80 × 0.75 = $60' },
        { name: 'Price With Tax', expression: 'total = price × (1 + tax rate)', note: 'tax rate as a decimal',
          workedExample: '$40, 8% tax → 40 × 1.08 = $43.20' },
        { name: 'Simple Interest', expression: 'I = Prt', note: 'P = principal, r = yearly rate as a decimal, t = years',
          workedExample: 'P = $500, r = 0.04, t = 3 → I = 500 × 0.04 × 3 = $60' },
        { name: 'Distance', expression: 'd = rt', note: 'r = rate (speed), t = time',
          workedExample: '55 mph for 2.5 h → d = 55 × 2.5 = 137.5 miles' }
      ]
    },
    {
      key: 'pythagorean-angles',
      label: 'Pythagorean Theorem & Angles',
      items: [
        { name: 'Pythagorean Theorem', expression: 'a^2 + b^2 = c^2', note: 'right triangle; c = hypotenuse',
          workedExample: 'legs 6 and 8 → 36 + 64 = 100 = c², c = 10' },
        { name: 'Finding a Leg', expression: 'a = \\sqrt{c^2 − b^2}', note: '',
          workedExample: 'c = 13, b = 5 → a = √(169 − 25) = √144 = 12' },
        { name: 'Finding the Hypotenuse', expression: 'c = \\sqrt{a^2 + b^2}', note: '',
          workedExample: 'legs 5 and 12 → c = √(25 + 144) = √169 = 13' },
        { name: 'Right-Triangle Test', expression: 'a^2 + b^2 = c^2  ⇒  right triangle', note: 'c is the longest side',
          workedExample: '7, 24, 25 → 49 + 576 = 625 = 25², a right triangle' },
        { name: 'Triangle Angle Sum', expression: '∠A + ∠B + ∠C = 180°', note: '',
          workedExample: '50° and 60° → third angle = 180° − 110° = 70°' },
        { name: 'Complementary Angles', expression: 'x + y = 90°', note: '',
          workedExample: 'x = 35° → y = 90° − 35° = 55°' },
        { name: 'Supplementary Angles', expression: 'x + y = 180°', note: '',
          workedExample: 'x = 112° → y = 180° − 112° = 68°' },
        { name: 'Exterior Angle', expression: 'exterior angle = sum of the two remote interior angles', note: 'of a triangle',
          workedExample: 'remote interior angles 40° and 65° → exterior angle = 105°' },
        { name: 'Polygon Angle Sum', expression: 'S = (n − 2) × 180°', note: 'sum of the interior angles; n = number of sides',
          workedExample: 'hexagon, n = 6 → S = (6 − 2) × 180° = 720°' },
        { name: 'Each Angle, Regular Polygon', expression: 'each angle = \\frac{(n − 2) × 180°}{n}', note: 'n = number of sides',
          workedExample: 'pentagon, n = 5 → (5 − 2) × 180° ÷ 5 = 108°' },
        { name: '45°-45°-90° Triangle', expression: 'x, x, x\\sqrt{2}', note: 'leg, leg, hypotenuse',
          workedExample: 'leg 5 → sides 5, 5, 5√2 ≈ 7.07' },
        { name: '30°-60°-90° Triangle', expression: 'x, x\\sqrt{3}, 2x', note: 'short leg, long leg, hypotenuse',
          workedExample: 'short leg 4 → sides 4, 4√3 ≈ 6.93, 8' }
      ]
    },
    {
      key: 'exponents-sci',
      label: 'Exponent Laws & Scientific Notation',
      items: [
        { name: 'Product of Powers', expression: 'a^m × a^n = a^{m+n}', note: '',
          workedExample: '2³ × 2⁴ = 2⁷ = 128' },
        { name: 'Quotient of Powers', expression: '\\frac{a^m}{a^n} = a^{m−n}', note: 'a ≠ 0',
          workedExample: '5⁶ ÷ 5² = 5⁴ = 625' },
        { name: 'Power of a Power', expression: '(a^m)^n = a^{mn}', note: '',
          workedExample: '(3²)³ = 3⁶ = 729' },
        { name: 'Power of a Product', expression: '(ab)^n = a^n b^n', note: '',
          workedExample: '(2 × 3)² = 2² × 3² = 4 × 9 = 36' },
        { name: 'Zero Exponent', expression: 'a^0 = 1', note: 'a ≠ 0',
          workedExample: '7⁰ = 1' },
        { name: 'Negative Exponent', expression: 'a^{−n} = \\frac{1}{a^n}', note: 'a ≠ 0',
          workedExample: '2⁻³ = 1/2³ = 1/8' },
        { name: 'Scientific Notation', expression: 'N = a × 10^n', note: '1 ≤ a < 10, n an integer',
          workedExample: '45,000 = 4.5 × 10⁴' },
        { name: 'Multiplying in Scientific Notation', expression: '(a × 10^m)(b × 10^n) = ab × 10^{m+n}', note: 'if ab ≥ 10, divide ab by 10 and add 1 to the exponent',
          workedExample: '(4 × 10³)(5 × 10²) = 20 × 10⁵ = 2 × 10⁶' },
        { name: 'Square Root of a Square', expression: '\\sqrt{a^2} = a', note: 'a ≥ 0',
          workedExample: '√(7²) = √49 = 7' },
        { name: 'Cube Root', expression: '\\sqrt[3]{a^3} = a', note: '',
          workedExample: '∛27 = ∛(3³) = 3' }
      ]
    },
    {
      key: 'probability',
      label: 'Probability',
      items: [
        { name: 'Probability of an Event', expression: 'P(event) = \\frac{favorable outcomes}{total outcomes}', note: 'equally likely outcomes; from 0 (impossible) to 1 (certain)',
          workedExample: 'roll a number cube, more than 4 (5 or 6) → P = 2/6 = 1/3' },
        { name: 'Complement', expression: 'P(not A) = 1 − P(A)', note: '',
          workedExample: 'P(rain) = 0.3 → P(no rain) = 1 − 0.3 = 0.7' },
        { name: 'Independent Events', expression: 'P(A and B) = P(A) × P(B)', note: 'one does not change the other',
          workedExample: 'heads (1/2) and then a 6 on a number cube (1/6) → 1/2 × 1/6 = 1/12' },
        { name: 'Dependent Events', expression: 'P(A and B) = P(A) × P(B after A)', note: 'the first changes the second',
          workedExample: '3 red and 2 blue marbles, draw 2 without putting back, P(both red) → 3/5 × 2/4 = 3/10' },
        { name: 'Experimental Probability', expression: 'P = \\frac{times it happened}{number of trials}', note: '',
          workedExample: '18 heads in 30 flips → P = 18/30 = 0.6' },
        { name: 'Expected Count', expression: 'expected = P(event) × trials', note: '',
          workedExample: 'P(6) = 1/6, 60 rolls → 1/6 × 60 = 10' },
        { name: 'Counting Principle', expression: 'total outcomes = m × n', note: 'm ways for one choice, n ways for the next',
          workedExample: '3 shirts and 4 pants → 3 × 4 = 12 outfits' },
        { name: 'Fair Coin Flips', expression: 'outcomes = 2^n', note: 'n = number of flips',
          workedExample: '4 flips → 2⁴ = 16 outcomes' }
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
      // The whole formula, its worked example included (M02); a copy, never the source.
      if (it.name === name) return JSON.parse(JSON.stringify(it));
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

  /* Science packs (S29): appended after the presets, so every math topic and preset keeps
     its place. Each formula carries its variables and one worked example, which Load
     template and the formula picker now copy onto the sheet (they copied only name,
     expression and note before). Grades 6–8; g = 9.8 N/kg, c of water = 4.18 J/g·°C.
     templates.test.mjs recomputes every worked example from the numbers it gives. */
  var SCIENCE = [
    {
      key: 'science-density',
      label: 'Science: Density and Matter',
      items: [
        { name: 'Density', expression: 'D = m / V', note: 'mass divided by volume; g/cm³',
          variables: [{ symbol: 'D', meaning: 'density (g/cm³)' }, { symbol: 'm', meaning: 'mass (g)' }, { symbol: 'V', meaning: 'volume (cm³)' }],
          workedExample: 'A rock has a mass of 54 g and a volume of 20 cm³. D = 54 / 20 = 2.7 g/cm³.' },
        { name: 'Mass from Density', expression: 'm = D × V', note: 'density times volume',
          variables: [{ symbol: 'm', meaning: 'mass (g)' }, { symbol: 'D', meaning: 'density (g/cm³)' }, { symbol: 'V', meaning: 'volume (cm³)' }],
          workedExample: 'An aluminum block has a density of 2.7 g/cm³ and a volume of 10 cm³. m = 2.7 × 10 = 27 g.' },
        { name: 'Volume from Density', expression: 'V = m / D', note: 'mass divided by density',
          variables: [{ symbol: 'V', meaning: 'volume (cm³)' }, { symbol: 'm', meaning: 'mass (g)' }, { symbol: 'D', meaning: 'density (g/cm³)' }],
          workedExample: 'A copper bar has a mass of 89 g and a density of 8.9 g/cm³. V = 89 / 8.9 = 10 cm³.' },
        { name: 'Volume by Displacement', expression: 'V = V_{final} − V_{initial}', note: 'water level after minus before; 1 mL = 1 cm³',
          variables: [{ symbol: 'V', meaning: 'volume of the object (mL)' }, { symbol: 'V_{final}', meaning: 'water level with the object in (mL)' }, { symbol: 'V_{initial}', meaning: 'water level before (mL)' }],
          workedExample: 'Water in a graduated cylinder rises from 50 mL to 62 mL when a marble is dropped in. V = 62 − 50 = 12 mL, which is 12 cm³.' }
      ]
    },
    {
      key: 'science-motion',
      label: 'Science: Speed and Motion',
      items: [
        { name: 'Speed', expression: 'v = d / t', note: 'distance divided by time; m/s',
          variables: [{ symbol: 'v', meaning: 'speed (m/s)' }, { symbol: 'd', meaning: 'distance (m)' }, { symbol: 't', meaning: 'time (s)' }],
          workedExample: 'A runner covers 120 m in 24 s. v = 120 / 24 = 5 m/s.' },
        { name: 'Distance', expression: 'd = v × t', note: 'speed times time',
          variables: [{ symbol: 'd', meaning: 'distance (m)' }, { symbol: 'v', meaning: 'speed (m/s)' }, { symbol: 't', meaning: 'time (s)' }],
          workedExample: 'A cyclist rides at 6 m/s for 50 s. d = 6 × 50 = 300 m.' },
        { name: 'Time', expression: 't = d / v', note: 'distance divided by speed',
          variables: [{ symbol: 't', meaning: 'time (s)' }, { symbol: 'd', meaning: 'distance (m)' }, { symbol: 'v', meaning: 'speed (m/s)' }],
          workedExample: 'A car travels 900 m at 30 m/s. t = 900 / 30 = 30 s.' },
        { name: 'Average Speed', expression: 'v_{avg} = total distance / total time', note: 'for the whole trip, stops included',
          variables: [{ symbol: 'v_{avg}', meaning: 'average speed (m/s)' }],
          workedExample: 'A bus goes 600 m in 40 s, stops for 20 s, then goes 300 m in 30 s. Average speed = (600 + 300) / (40 + 20 + 30) = 900 / 90 = 10 m/s.' },
        { name: 'Acceleration', expression: 'a = (v_f − v_i) / t', note: 'change in speed each second; m/s²',
          variables: [{ symbol: 'a', meaning: 'acceleration (m/s²)' }, { symbol: 'v_f', meaning: 'final speed (m/s)' }, { symbol: 'v_i', meaning: 'starting speed (m/s)' }, { symbol: 't', meaning: 'time (s)' }],
          workedExample: 'A skateboard speeds up from 2 m/s to 8 m/s in 3 s. a = (8 − 2) / 3 = 2 m/s².' }
      ]
    },
    {
      key: 'science-force-energy',
      label: 'Science: Force, Work and Energy',
      items: [
        { name: 'Force', expression: 'F = m × a', note: 'newtons, N = kg·m/s²',
          variables: [{ symbol: 'F', meaning: 'net force (N)' }, { symbol: 'm', meaning: 'mass (kg)' }, { symbol: 'a', meaning: 'acceleration (m/s²)' }],
          workedExample: 'A 5 kg cart speeds up at 2 m/s². F = 5 × 2 = 10 N.' },
        { name: 'Weight', expression: 'W = m × g', note: 'g = 9.8 N/kg on Earth',
          variables: [{ symbol: 'W', meaning: 'weight (N)' }, { symbol: 'm', meaning: 'mass (kg)' }, { symbol: 'g', meaning: 'gravity, 9.8 N/kg on Earth' }],
          workedExample: 'A backpack has a mass of 5 kg. On Earth, W = 5 × 9.8 = 49 N.' },
        { name: 'Work', expression: 'W = F × d', note: 'joules, J = N·m',
          variables: [{ symbol: 'W', meaning: 'work (J)' }, { symbol: 'F', meaning: 'force (N)' }, { symbol: 'd', meaning: 'distance moved in the direction of the force (m)' }],
          workedExample: 'You push a box with a force of 20 N for 3 m. W = 20 × 3 = 60 J.' },
        { name: 'Power', expression: 'P = W / t', note: 'watts (W), 1 W = 1 J/s',
          variables: [{ symbol: 'P', meaning: 'power (W)' }, { symbol: 'W', meaning: 'work (J)' }, { symbol: 't', meaning: 'time (s)' }],
          workedExample: 'A motor does 600 J of work in 4 s. P = 600 / 4 = 150 W.' },
        { name: 'Kinetic Energy', expression: 'KE = ½ m v²', note: 'joules; energy of motion',
          variables: [{ symbol: 'KE', meaning: 'kinetic energy (J)' }, { symbol: 'm', meaning: 'mass (kg)' }, { symbol: 'v', meaning: 'speed (m/s)' }],
          workedExample: 'A 2 kg cart moves at 3 m/s. KE = ½ × 2 × 3² = 9 J.' },
        { name: 'Gravitational Potential Energy', expression: 'PE = m g h', note: 'joules; g = 9.8 N/kg on Earth',
          variables: [{ symbol: 'PE', meaning: 'potential energy (J)' }, { symbol: 'm', meaning: 'mass (kg)' }, { symbol: 'g', meaning: 'gravity, 9.8 N/kg on Earth' }, { symbol: 'h', meaning: 'height (m)' }],
          workedExample: 'A 3 kg book sits on a shelf 2 m high. PE = 3 × 9.8 × 2 = 58.8 J.' },
        { name: 'Pressure', expression: 'P = F / A', note: 'pascals, Pa = N/m²',
          variables: [{ symbol: 'P', meaning: 'pressure (Pa)' }, { symbol: 'F', meaning: 'force (N)' }, { symbol: 'A', meaning: 'area (m²)' }],
          workedExample: 'A crate pushes down with 600 N on an area of 2 m². P = 600 / 2 = 300 Pa.' }
      ]
    },
    {
      key: 'science-electricity',
      label: 'Science: Electricity (Ohm\'s law)',
      items: [
        { name: 'Ohm\'s Law', expression: 'V = I × R', note: 'volts, amps, ohms',
          variables: [{ symbol: 'V', meaning: 'voltage (V)' }, { symbol: 'I', meaning: 'current (A)' }, { symbol: 'R', meaning: 'resistance (Ω)' }],
          workedExample: 'A 10 Ω bulb carries 0.45 A. V = 0.45 × 10 = 4.5 V.' },
        { name: 'Current', expression: 'I = V / R', note: 'amps',
          variables: [{ symbol: 'I', meaning: 'current (A)' }, { symbol: 'V', meaning: 'voltage (V)' }, { symbol: 'R', meaning: 'resistance (Ω)' }],
          workedExample: 'A 9 V battery is connected to a 30 Ω resistor. I = 9 / 30 = 0.3 A.' },
        { name: 'Resistance', expression: 'R = V / I', note: 'ohms',
          variables: [{ symbol: 'R', meaning: 'resistance (Ω)' }, { symbol: 'V', meaning: 'voltage (V)' }, { symbol: 'I', meaning: 'current (A)' }],
          workedExample: 'A 6 V battery pushes 2 A through a heater coil. R = 6 / 2 = 3 Ω.' },
        { name: 'Electric Power', expression: 'P = I × V', note: 'watts',
          variables: [{ symbol: 'P', meaning: 'power (W)' }, { symbol: 'I', meaning: 'current (A)' }, { symbol: 'V', meaning: 'voltage (V)' }],
          workedExample: 'A lamp on 120 V draws 0.5 A. P = 0.5 × 120 = 60 W.' },
        { name: 'Resistors in Series', expression: 'R_{total} = R₁ + R₂ + R₃', note: 'one path: add the resistances',
          variables: [{ symbol: 'R_{total}', meaning: 'total resistance (Ω)' }, { symbol: 'R₁, R₂, R₃', meaning: 'each resistor (Ω)' }],
          workedExample: 'Resistors of 2 Ω, 3 Ω and 5 Ω are connected in series. Total resistance = 2 + 3 + 5 = 10 Ω.' },
        { name: 'Resistors in Parallel', expression: '1/R_{total} = 1/R₁ + 1/R₂ + 1/R₃', note: 'more than one path: the total is less than the smallest resistor',
          variables: [{ symbol: 'R_{total}', meaning: 'total resistance (Ω)' }, { symbol: 'R₁, R₂, R₃', meaning: 'each resistor (Ω)' }],
          workedExample: 'Two 10 Ω resistors are connected in parallel. 1/R total = 1/10 + 1/10 = 2/10, so R total = 10 / 2 = 5 Ω.' }
      ]
    },
    {
      key: 'science-waves-heat',
      label: 'Science: Waves and Heat',
      items: [
        { name: 'Wave Speed', expression: 'v = f × λ', note: 'frequency times wavelength',
          variables: [{ symbol: 'v', meaning: 'wave speed (m/s)' }, { symbol: 'f', meaning: 'frequency (Hz)' }, { symbol: 'λ', meaning: 'wavelength (m)' }],
          workedExample: 'A wave has a frequency of 4 Hz and a wavelength of 2.5 m. v = 4 × 2.5 = 10 m/s.' },
        { name: 'Frequency and Period', expression: 'f = 1 / T', note: 'hertz, Hz = 1/s',
          variables: [{ symbol: 'f', meaning: 'frequency (Hz)' }, { symbol: 'T', meaning: 'period, the time for one wave (s)' }],
          workedExample: 'One wave passes every 0.5 s. f = 1 / 0.5 = 2 Hz.' },
        { name: 'Heat Energy', expression: 'Q = m × c × ΔT', note: 'c of water = 4.18 J/g·°C',
          variables: [{ symbol: 'Q', meaning: 'heat energy (J)' }, { symbol: 'm', meaning: 'mass (g)' }, { symbol: 'c', meaning: 'specific heat (J/g·°C)' }, { symbol: 'ΔT', meaning: 'change in temperature (°C)' }],
          workedExample: 'A beaker holds 100 g of water that warms by 10 °C. Q = 100 × 4.18 × 10 = 4180 J.' },
        { name: 'Celsius to Fahrenheit', expression: '°F = (9/5) × °C + 32', note: 'water freezes at 32 °F and boils at 212 °F',
          variables: [{ symbol: '°F', meaning: 'degrees Fahrenheit' }, { symbol: '°C', meaning: 'degrees Celsius' }],
          workedExample: 'Room temperature is 25 °C. °F = (9/5) × 25 + 32 = 77 °F.' },
        { name: 'Celsius to Kelvin', expression: 'K = °C + 273.15', note: 'kelvins have no degree sign; 0 K is absolute zero',
          variables: [{ symbol: 'K', meaning: 'kelvins' }, { symbol: '°C', meaning: 'degrees Celsius' }],
          workedExample: 'Water boils at 100 °C. K = 100 + 273.15 = 373.15 K.' }
      ]
    }
  ];
  SCIENCE.forEach(function (t) { TEMPLATES.push(t); });

  global.FormulaTemplates = { TEMPLATES: TEMPLATES, byKey: byKey };
})(typeof window !== 'undefined' ? window : global);
