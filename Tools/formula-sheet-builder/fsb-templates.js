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
