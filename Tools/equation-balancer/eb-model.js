/* eb-model.js — the chemistry bookkeeping for 106 Chemical Equation Balancer
   (improvement list S18, AI-138). `window.EquationModel`. Pure: no DOM, no
   storage, no clock. Held by Tools/equation-balancer/test/eb-model.test.mjs.

   THE GOAL is NGSS MS-PS1-5: atoms are conserved in a reaction, so mass is.
   Only the big numbers in front (coefficients) may change; the small numbers
   (subscripts) are the substance itself, and nothing here ever changes one.

   WHAT IT READS. A formula is typed plain, `C6H12O6` or `Ca(OH)2`: an element
   is a capital letter and at most one lower-case letter, and must be one of
   the 118; a number after it or after a `)` multiplies; one level of
   parentheses. No charges, no hydrates, no states of matter in this version.
   An equation is formulas joined by `+`, with `->` (or `→`, `=>`, `=`)
   between the two sides; a whole number in front of a formula is read as its
   coefficient. Nothing here throws on bad input: a parse answers
   `{ error, pos }`, pos counting from 0 in the text it was given.

   THE BALANCE. `balance()` builds the element-by-substance matrix (reactants
   positive, products negative) and finds its null space by Gaussian
   elimination in exact fractions. One dimension: the smallest positive whole
   numbers along it. None, or a vector with a zero or mixed signs: there is no
   balanced form. More than one dimension: there is more than one way, which
   means the line is not a single reaction; it answers null. */
(function (root) {
  'use strict';

  var SYMBOLS = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn ' +
    'Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm ' +
    'Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu ' +
    'Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ');
  var KNOWN = {};
  SYMBOLS.forEach(function (s) { KNOWN[s] = true; });

  var MIN_COEF = 1, MAX_COEF = 12;
  var MAX_SPECIES = 6, MAX_SIDE = 4, MAX_ELEMENTS = 6;

  function isUpper(c) { return c >= 'A' && c <= 'Z'; }
  function isLower(c) { return c >= 'a' && c <= 'z'; }
  function isDigit(c) { return c >= '0' && c <= '9'; }
  function fail(msg, pos) { return { error: msg, pos: pos }; }
  function isError(r) { return !!r && typeof r.error === 'string'; }

  /* A whole number at i, or null; { n, end }. "0" and "01" are refused by the callers. */
  function readNumber(s, i) {
    var j = i;
    while (j < s.length && isDigit(s.charAt(j))) j++;
    if (j === i) return null;
    return { n: parseInt(s.slice(i, j), 10), end: j, text: s.slice(i, j) };
  }

  /* 'Ca(OH)2' -> { Ca: 1, O: 2, H: 2 }, the elements in the order they first appear.
     On bad input { error, pos }. */
  function parseFormula(text) {
    var s = String(text === undefined || text === null ? '' : text);
    if (!s.length) return fail('The formula is empty.', 0);
    var counts = {}, group = null, groupStart = -1, i = 0;
    function add(into, el, n) { into[el] = (into[el] || 0) + n; }
    while (i < s.length) {
      var c = s.charAt(i);
      if (isUpper(c)) {
        var sym = c, start = i;
        i++;
        if (i < s.length && isLower(s.charAt(i))) { sym += s.charAt(i); i++; }
        if (!KNOWN[sym]) return fail('“' + sym + '” is not an element symbol.', start);
        var num = readNumber(s, i), n = 1;
        if (num) {
          if (num.n < 1 || num.text.charAt(0) === '0') return fail('A small number must be 1 or more, with no leading 0.', i);
          n = num.n; i = num.end;
        }
        add(group || counts, sym, n);
      } else if (c === '(') {
        if (group) return fail('Only one level of brackets is read.', i);
        group = {}; groupStart = i; i++;
      } else if (c === ')') {
        if (!group) return fail('A “)” with no “(” before it.', i);
        if (!Object.keys(group).length) return fail('Empty brackets.', groupStart);
        i++;
        var mult = readNumber(s, i), m = 1;
        if (mult) {
          if (mult.n < 1 || mult.text.charAt(0) === '0') return fail('A small number must be 1 or more, with no leading 0.', i);
          m = mult.n; i = mult.end;
        }
        Object.keys(group).forEach(function (el) { add(counts, el, group[el] * m); });
        group = null;
      } else if (isLower(c)) {
        return fail('An element symbol starts with a capital letter (“' + c + '”).', i);
      } else if (isDigit(c)) {
        return fail('A number must follow an element or a “)”.', i);
      } else {
        return fail('“' + c + '” cannot be read in a formula.', i);
      }
    }
    if (group) return fail('A “(” that is never closed.', groupStart);
    return counts;
  }

  /* '2H2 + O2 -> 2H2O' -> { reactants: ['H2','O2'], products: ['H2O'], coefs: [2,1,2] }.
     On bad input { error, pos }. Every element must be on both sides. */
  function parseEquation(text) {
    var s = String(text === undefined || text === null ? '' : text);
    var arrows = ['->', '→', '=>', '='], at = -1, len = 0;
    for (var k = 0; k < arrows.length && at < 0; k++) {
      var p = s.indexOf(arrows[k]);
      if (p >= 0) { at = p; len = arrows[k].length; }
    }
    if (at < 0) return fail('Put “->” between the reactants and the products.', s.length);
    var rest = s.slice(at + len);
    for (var a = 0; a < arrows.length; a++) {
      var again = rest.indexOf(arrows[a]);
      if (again >= 0) return fail('Only one arrow.', at + len + again);
    }
    var sides = [{ text: s.slice(0, at), offset: 0 }, { text: rest, offset: at + len }];
    var out = { reactants: [], products: [], coefs: [] };
    for (var si = 0; si < 2; si++) {
      var side = sides[si], list = si === 0 ? out.reactants : out.products;
      var parts = side.text.split('+'), off = side.offset;
      for (var pi = 0; pi < parts.length; pi++) {
        var raw = parts[pi], lead = raw.length - raw.replace(/^\s+/, '').length;
        var term = raw.trim(), tpos = off + lead;
        if (!term) return fail(si === 0 ? 'A reactant is missing.' : 'A product is missing.', Math.min(tpos, s.length));
        var coef = 1, num = readNumber(term, 0), body = term;
        if (num) {
          if (num.n < MIN_COEF || num.text.charAt(0) === '0') return fail('A big number must be 1 or more.', tpos);
          if (num.n > MAX_COEF) return fail('A big number may be at most ' + MAX_COEF + '.', tpos);
          coef = num.n;
          var after = term.slice(num.end), gap = after.length - after.replace(/^\s+/, '').length;
          body = after.trim();
          tpos += num.end + gap;
          if (!body) return fail('A number with no formula after it.', tpos);
        }
        if (/\s/.test(body)) return fail('A formula has no spaces in it; put “+” between substances.', tpos + body.search(/\s/));
        var f = parseFormula(body);
        if (isError(f)) return fail(f.error, tpos + f.pos);
        list.push(body);
        out.coefs.push(coef);
        off += raw.length + 1;
      }
    }
    if (out.reactants.length + out.products.length > MAX_SPECIES) return fail('At most ' + MAX_SPECIES + ' substances in all.', 0);
    if (out.reactants.length > MAX_SIDE || out.products.length > MAX_SIDE) return fail('At most ' + MAX_SIDE + ' substances on a side.', 0);
    var left = sideElements(out.reactants), right = sideElements(out.products);
    var all = elementsOf(out);
    if (all.length > MAX_ELEMENTS) return fail('At most ' + MAX_ELEMENTS + ' different elements.', 0);
    for (var e = 0; e < all.length; e++) {
      var el = all[e];
      if (!left[el]) return fail(el + ' is in the products but not in the reactants, so it can never balance.', at);
      if (!right[el]) return fail(el + ' is in the reactants but not in the products, so it can never balance.', at);
    }
    return out;
  }

  function sideElements(list) {
    var seen = {};
    list.forEach(function (f) { Object.keys(parseFormula(f)).forEach(function (el) { seen[el] = true; }); });
    return seen;
  }
  /* The elements of an equation, in the order they first appear, reactants first. */
  function elementsOf(eq) {
    var order = [], seen = {};
    eq.reactants.concat(eq.products).forEach(function (f) {
      var c = parseFormula(f);
      if (isError(c)) return;
      Object.keys(c).forEach(function (el) { if (!seen[el]) { seen[el] = true; order.push(el); } });
    });
    return order;
  }

  /* { left: { el: n }, right: { el: n } } for the coefficients given (1 where missing). */
  function atomCounts(eq, coefs) {
    var res = { left: {}, right: {} }, c = coefs || [];
    elementsOf(eq).forEach(function (el) { res.left[el] = 0; res.right[el] = 0; });
    var nl = eq.reactants.length;
    eq.reactants.concat(eq.products).forEach(function (f, i) {
      var into = i < nl ? res.left : res.right, k = c[i] === undefined ? 1 : c[i];
      var counts = parseFormula(f);
      Object.keys(counts).forEach(function (el) { into[el] = (into[el] || 0) + counts[el] * k; });
    });
    return res;
  }
  function isBalanced(eq, coefs) {
    var a = atomCounts(eq, coefs);
    return Object.keys(a.left).every(function (el) { return a.left[el] === a.right[el]; });
  }
  function totals(counts) {
    var sum = function (o) { return Object.keys(o).reduce(function (t, k) { return t + o[k]; }, 0); };
    return { left: sum(counts.left), right: sum(counts.right) };
  }

  /* ── exact fractions: [numerator, denominator], denominator > 0, lowest terms ── */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function fr(n, d) {
    if (d === undefined) d = 1;
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return [n / g, d / g];
  }
  function sub(a, b) { return fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]); }
  function mul(a, b) { return fr(a[0] * b[0], a[1] * b[1]); }
  function div(a, b) { return fr(a[0] * b[1], a[1] * b[0]); }

  /* The balancing coefficients, or null. balance(eq) or balance(reactants, products). */
  function balanceInfo(a, b) {
    var eq = Array.isArray(a) ? { reactants: a, products: b || [] } : a;
    if (!eq || !eq.reactants || !eq.products || !eq.reactants.length || !eq.products.length) return { coefs: null, reason: 'none' };
    var species = eq.reactants.concat(eq.products), nl = eq.reactants.length;
    var parsed = species.map(parseFormula);
    if (parsed.some(isError)) return { coefs: null, reason: 'none' };
    var els = elementsOf(eq), cols = species.length;
    var m = els.map(function (el) {
      return species.map(function (f, j) { var n = parsed[j][el] || 0; return fr(j < nl ? n : -n); });
    });
    /* reduced row echelon form */
    var pivots = [], row = 0;
    for (var col = 0; col < cols && row < m.length; col++) {
      var p = -1;
      for (var r = row; r < m.length; r++) if (m[r][col][0] !== 0) { p = r; break; }
      if (p < 0) continue;
      var tmp = m[row]; m[row] = m[p]; m[p] = tmp;
      var lead = m[row][col];
      m[row] = m[row].map(function (x) { return div(x, lead); });
      for (var r2 = 0; r2 < m.length; r2++) {
        if (r2 === row || m[r2][col][0] === 0) continue;
        var factor = m[r2][col];
        m[r2] = m[r2].map(function (x, j) { return sub(x, mul(factor, m[row][j])); });
      }
      pivots.push(col);
      row++;
    }
    var free = [];
    for (var c = 0; c < cols; c++) if (pivots.indexOf(c) < 0) free.push(c);
    if (free.length === 0) return { coefs: null, reason: 'none' };
    if (free.length > 1) return { coefs: null, reason: 'many' };
    /* the free variable is 1; each pivot variable is minus its row's entry in the free column */
    var f = free[0], v = [];
    for (var k = 0; k < cols; k++) v.push(fr(0));
    v[f] = fr(1);
    pivots.forEach(function (pc, i) { v[pc] = fr(-m[i][f][0], m[i][f][1]); });
    var den = v.reduce(function (acc, x) { return lcm(acc, x[1]); }, 1);
    var ints = v.map(function (x) { return x[0] * (den / x[1]); });
    var g = ints.reduce(function (acc, x) { return gcd(acc, x); }, 0) || 1;
    ints = ints.map(function (x) { return x / g; });
    if (ints.every(function (x) { return x < 0; })) ints = ints.map(function (x) { return -x; });
    if (!ints.every(function (x) { return x > 0; })) return { coefs: null, reason: 'none' };
    return { coefs: ints, reason: 'one' };
  }
  function balance(a, b) { return balanceInfo(a, b).coefs; }

  /* 'C6H12O6' -> [{ t: 'C' }, { t: '6', sub: true }, ...]: the pieces to draw with real subscripts. */
  function pieces(formula) {
    var out = [], s = String(formula), i = 0;
    while (i < s.length) {
      var d = isDigit(s.charAt(i)), j = i;
      while (j < s.length && isDigit(s.charAt(j)) === d) j++;
      out.push(d ? { t: s.slice(i, j), sub: true } : { t: s.slice(i, j) });
      i = j;
    }
    return out;
  }
  /* '2 H2 + O2 -> 2 H2O' in plain text; a coefficient of 1 is left out unless ones is true. */
  function toText(eq, coefs, opts) {
    var ones = opts && opts.ones, arrow = (opts && opts.arrow) || '->', nl = eq.reactants.length;
    function term(f, i) { var k = coefs ? coefs[i] : 1; return (k !== 1 || ones ? k + ' ' : '') + f; }
    var all = eq.reactants.concat(eq.products).map(term);
    return all.slice(0, nl).join(' + ') + ' ' + arrow + ' ' + all.slice(nl).join(' + ');
  }

  /* The elements whose counts differ: [{ el, left, right, short: 'left' | 'right', by }]. */
  function offElements(eq, coefs) {
    var a = atomCounts(eq, coefs);
    return Object.keys(a.left).filter(function (el) { return a.left[el] !== a.right[el]; }).map(function (el) {
      var l = a.left[el], r = a.right[el];
      return { el: el, left: l, right: r, short: l < r ? 'left' : 'right', by: Math.abs(l - r) };
    });
  }

  /* ── the starter set: the word equation, the formulas, the answer. Every answer is
     checked atom by atom by the suite, and balance() must find exactly it. ── */
  var STARTERS = [
    { id: 'water', name: 'Making water', words: 'hydrogen + oxygen → water', text: 'H2 + O2 -> H2O', answer: [2, 1, 2] },
    { id: 'ammonia', name: 'Making ammonia', words: 'nitrogen + hydrogen → ammonia', text: 'N2 + H2 -> NH3', answer: [1, 3, 2] },
    { id: 'salt', name: 'Sodium and chlorine', words: 'sodium + chlorine → sodium chloride (table salt)', text: 'Na + Cl2 -> NaCl', answer: [2, 1, 2] },
    { id: 'magnesium', name: 'Magnesium burning', words: 'magnesium + oxygen → magnesium oxide', text: 'Mg + O2 -> MgO', answer: [2, 1, 2] },
    { id: 'rust', name: 'Rusting', words: 'iron + oxygen → iron(III) oxide (the main part of rust; real rusting also needs water)', text: 'Fe + O2 -> Fe2O3', answer: [4, 3, 2] },
    { id: 'aluminum', name: 'Aluminum and oxygen', words: 'aluminum + oxygen → aluminum oxide', text: 'Al + O2 -> Al2O3', answer: [4, 3, 2] },
    { id: 'methane', name: 'Methane burning', words: 'methane + oxygen → carbon dioxide + water', text: 'CH4 + O2 -> CO2 + H2O', answer: [1, 2, 1, 2] },
    { id: 'propane', name: 'Propane burning', words: 'propane + oxygen → carbon dioxide + water', text: 'C3H8 + O2 -> CO2 + H2O', answer: [1, 5, 3, 4] },
    { id: 'respiration', name: 'Cellular respiration', words: 'glucose + oxygen → carbon dioxide + water', text: 'C6H12O6 + O2 -> CO2 + H2O', answer: [1, 6, 6, 6] },
    { id: 'photosynthesis', name: 'Photosynthesis', words: 'carbon dioxide + water → glucose + oxygen (using light energy)', text: 'CO2 + H2O -> C6H12O6 + O2', answer: [6, 6, 1, 6] },
    { id: 'neutralize', name: 'Acid and base', words: 'hydrochloric acid + sodium hydroxide → sodium chloride + water', text: 'HCl + NaOH -> NaCl + H2O', answer: [1, 1, 1, 1] },
    { id: 'zinc', name: 'Zinc and acid', words: 'zinc + hydrochloric acid → zinc chloride + hydrogen', text: 'Zn + HCl -> ZnCl2 + H2', answer: [1, 2, 1, 1] },
    { id: 'limestone', name: 'Limestone and acid', words: 'calcium carbonate (limestone) + hydrochloric acid → calcium chloride + water + carbon dioxide', text: 'CaCO3 + HCl -> CaCl2 + H2O + CO2', answer: [1, 2, 1, 1, 1] },
    { id: 'slakedlime', name: 'Slaked lime and acid', words: 'calcium hydroxide (slaked lime) + hydrochloric acid → calcium chloride + water', text: 'Ca(OH)2 + HCl -> CaCl2 + H2O', answer: [1, 2, 1, 2] },
    { id: 'peroxide', name: 'Hydrogen peroxide breaking down', words: 'hydrogen peroxide → water + oxygen', text: 'H2O2 -> H2O + O2', answer: [2, 2, 1] },
    { id: 'chlorate', name: 'Potassium chlorate breaking down', words: 'potassium chlorate → potassium chloride + oxygen (when heated)', text: 'KClO3 -> KCl + O2', answer: [2, 2, 3] }
  ];
  function starter(id) {
    for (var i = 0; i < STARTERS.length; i++) if (STARTERS[i].id === id) return STARTERS[i];
    return null;
  }

  root.EquationModel = {
    SYMBOLS: SYMBOLS,
    MIN_COEF: MIN_COEF, MAX_COEF: MAX_COEF,
    MAX_SPECIES: MAX_SPECIES, MAX_SIDE: MAX_SIDE, MAX_ELEMENTS: MAX_ELEMENTS,
    STARTERS: STARTERS,
    starter: starter,
    parseFormula: parseFormula,
    parseEquation: parseEquation,
    isError: isError,
    elementsOf: elementsOf,
    atomCounts: atomCounts,
    totals: totals,
    isBalanced: isBalanced,
    offElements: offElements,
    balance: balance,
    balanceInfo: balanceInfo,
    pieces: pieces,
    toText: toText
  };
})(typeof window !== 'undefined' ? window : this);
