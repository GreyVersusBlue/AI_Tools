/* pn-model.js — the genetics behind 103 Punnett Square Lab. `window.PunnettModel`.
   Improvement list S03 (AI-126, 2026-12-04). Pure: no DOM, no storage, no Math.random.

   A genotype is a string of allele pairs, one pair per gene, the capital first:
   'Rr', 'RrYy'. A gene is one letter; its dominant allele is the capital.

       gametes(g)            the distinct gametes, in order: 'Rr' -> ['R','r'],
                             'RrYy' -> ['RY','Ry','rY','ry'], 'RR' -> ['R']
       edge(g)               the gametes a Punnett square's edge shows: every
                             allele position, repeats kept ('RR' -> ['R','R']),
                             so a one-gene square is always 2x2 and a two-gene
                             one 4x4
       child(a, b)           the offspring of gamete a and gamete b, each pair's
                             capital first: child('r','R') -> 'Rr'
       cross(g1, g2, set)    { grid: [[child, ...], ...], top, left, genotypes:
                             { genotype: count }, phenotypes: { label: count },
                             total }. Parent 1's gametes run along the top,
                             parent 2's down the left; grid[row][col] is the
                             child of left[row] and top[col]. `set` is a trait
                             set id (below); left out, it is read off the
                             letters ('R' seed shape, 'RY' shape and colour)
       draw(g1, g2, n, rng)  n offspring, each from one gamete of each parent
                             picked uniformly by rng() (0 <= x < 1): a list of
                             genotypes. The page's rng is Grouping.rng(seed).
       tally(children, set)  { genotypes, phenotypes, total } of a list
       phenotype(g, set)     the trait words for one genotype: 'round, yellow'
       ratio(counts, order)  '1 RR : 2 Rr : 1 rr', reduced by the common factor;
                             one kind alone is 'all Rr'
       genotypeOrder(set), phenotypeOrder(set)   the order rows are shown in
       parse(g, set)         the genotype tidied (capital first) if it fits the
                             set's genes, else null; what a share link is
                             checked with

   TRAITS (pea plants and snapdragons, never human traits: the popular
   "simple dominant" human examples are not single-gene traits):
       shape   R/r  round / wrinkled            complete dominance
       colour  Y/y  yellow / green  (the seed)  complete dominance
       flower  P/p  purple / white              complete dominance
       snap    R/r  red / pink / white          incomplete dominance:
                    RR red, Rr pink, rr white (snapdragon flowers)
   SETS: one trait (shape, colour, flower, snap) or two (shape and colour); then
   the three that are not Mendel's plain dominance (AI-492, WS10):
       roan    R/W  red / roan / white    CODOMINANCE (cattle coat): C^R C^R red,
               C^R C^W roan, C^W C^W white. Both alleles show at once (red AND
               white hairs side by side); not a blend (compare snapdragons).
       abo     A/B/i  type A / B / AB / O  MULTIPLE ALLELES: I^A and I^B are
               codominant, both dominant over i; six genotypes, four types.
               Rh is left out. Genotype strings: 'AA','Ai','AB','BB','Bi','ii'.
       xlinked B/b + Y  typical vision / color vision deficiency  X-LINKED:
               mother (parent 1) 'BB','Bb','bb'; father (parent 2) 'BY','bY'.
               Daughters get an X from each parent, sons the father's Y and one
               of the mother's X: a son has ONE allele, so he is affected or
               not and never a carrier; Bb is a carrier with typical vision.
       The extra helpers: kindOf(set), genotypes(set, role), sexOf, carrier,
       describe, parts/spoken (the superscript pieces of a genotype and how it
       is said aloud), possibleChildren, partnerChoices, pedSymbol. cross() of
       an x-linked set adds bySex { daughters, sons }; the older sets' outputs
       are byte-identical to what they were (Tools/punnett/test).

   The suite is Tools/punnett/test/pn-model.test.mjs (npm run test:punnett). */
(function (global) {
  'use strict';

  var TRAITS = {
    shape:  { id: 'shape',  letter: 'R', name: 'Seed shape',   kind: 'complete',   dom: 'round',  rec: 'wrinkled' },
    colour: { id: 'colour', letter: 'Y', name: 'Seed color',   kind: 'complete',   dom: 'yellow', rec: 'green' },
    flower: { id: 'flower', letter: 'P', name: 'Flower color', kind: 'complete',   dom: 'purple', rec: 'white' },
    snap:   { id: 'snap',   letter: 'R', name: 'Snapdragon flower color', kind: 'incomplete', dom: 'red', mid: 'pink', rec: 'white' },
    /* the three below are read by their own code (kindOf), never by the one-letter rules above */
    roan:   { id: 'roan',   letter: 'R', name: 'Coat color',   kind: 'codominant', alleles: ['R', 'W'], base: 'C' },
    abo:    { id: 'abo',    letter: 'A', name: 'Blood type',   kind: 'multiple',   alleles: ['A', 'B', 'i'], base: 'I' },
    color:  { id: 'color',  letter: 'B', name: 'Color vision', kind: 'xlinked',    alleles: ['B', 'b'], base: 'X' }
  };

  var SETS = [
    { id: 'shape',  label: 'One trait: seed shape',  genes: ['shape'],  plant: 'pea' },
    { id: 'colour', label: 'One trait: seed color',  genes: ['colour'], plant: 'pea' },
    { id: 'flower', label: 'One trait: flower color', genes: ['flower'], plant: 'pea' },
    { id: 'snap',   label: 'One trait: snapdragon (incomplete dominance)', genes: ['snap'], plant: 'snapdragon' },
    { id: 'two',    label: 'Two traits: shape and color', genes: ['shape', 'colour'], plant: 'pea' },
    { id: 'roan',   label: 'Codominance: cattle coat color', genes: ['roan'], plant: 'cattle', kind: 'codominant', pedigree: true },
    { id: 'abo',    label: 'Multiple alleles: ABO blood type', genes: ['abo'], plant: 'person', kind: 'multiple', pedigree: true },
    { id: 'xlinked', label: 'X-linked: color vision', genes: ['color'], plant: 'person', kind: 'xlinked', pedigree: true }
  ];

  function getSet(id) {
    for (var i = 0; i < SETS.length; i++) if (SETS[i].id === id) return SETS[i];
    return null;
  }
  function traitsOf(setId) { return getSet(setId).genes.map(function (t) { return TRAITS[t]; }); }

  /* ── the three sets that are not one-letter Mendel (AI-492, WS10) ── */
  function kindOf(setId) { var set = getSet(setId); return (set && set.kind) || 'mendel'; }
  var ALLELES = { codominant: ['R', 'W'], multiple: ['A', 'B', 'i'], xlinked: ['B', 'b', 'Y'] };
  function rankOf(setId, a) { return ALLELES[kindOf(setId)].indexOf(a); }
  /* two alleles in the order the set writes them: R before W; A, B, i; capital B before b; Y last */
  function tidyFor(a, b, setId) {
    if (kindOf(setId) === 'xlinked') {
      if (b === 'Y') return a + 'Y';
      if (a === 'Y') return b + 'Y';
    }
    return rankOf(setId, a) <= rankOf(setId, b) ? a + b : b + a;
  }
  function childFor(a, b, setId) { return tidyFor(a, b, setId); }
  function sexOf(g, setId) {
    if (kindOf(setId) !== 'xlinked') return null;
    return g.indexOf('Y') >= 0 ? 'male' : 'female';
  }
  function carrier(g, setId) { return kindOf(setId) === 'xlinked' && g === 'Bb'; }
  function phenotypeNew(g, setId) {
    var k = kindOf(setId);
    if (k === 'codominant') return g === 'RR' ? 'red' : g === 'WW' ? 'white' : 'roan';
    if (k === 'multiple') {
      var a = g.indexOf('A') >= 0, b = g.indexOf('B') >= 0;
      return a && b ? 'type AB' : a ? 'type A' : b ? 'type B' : 'type O';
    }
    return g.indexOf('b') >= 0 && (g.indexOf('Y') >= 0 || g === 'bb') ? 'color vision deficiency' : 'typical vision';
  }
  /* the words for one genotype, with a carrier said and, for a parent or child, the sex */
  function describe(g, setId, who) {
    var k = kindOf(setId);
    if (k === 'mendel') return phenotype(g, setId);
    var ph = phenotypeNew(g, setId) + (carrier(g, setId) ? ', carrier' : '');
    if (k !== 'xlinked' || !who) return ph;
    var m = sexOf(g, setId) === 'male';
    return (who === 'parent' ? (m ? 'father' : 'mother') : (m ? 'son' : 'daughter')) + ', ' + ph;
  }
  /* the valid genotypes of a set, the order a picker lists them; xlinked role 1 is the mother, 2 the father */
  function genotypes(setId, role) {
    var k = kindOf(setId);
    if (k === 'codominant') return ['RR', 'RW', 'WW'];
    if (k === 'multiple') return ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'];
    if (k === 'xlinked') return role === 1 ? ['BB', 'Bb', 'bb'] : role === 2 ? ['BY', 'bY'] : ['BB', 'Bb', 'bb', 'BY', 'bY'];
    return null;
  }
  /* the pieces of an allele or a genotype for drawing: base letter and its superscript ('' when none) */
  function alleleParts(a, setId) {
    var k = kindOf(setId);
    if (k === 'codominant') return { base: 'C', sup: a };
    if (k === 'multiple') return a === 'i' ? { base: 'i', sup: '' } : { base: 'I', sup: a };
    if (k === 'xlinked') return a === 'Y' ? { base: 'Y', sup: '' } : { base: 'X', sup: a };
    return { base: a, sup: '' };
  }
  function parts(g, setId) {
    var out = [];
    for (var i = 0; i < g.length; i++) out.push(alleleParts(g[i], setId));
    return out;
  }
  /* how a screen reader should say it: 'C R, C W' (never 'C R C W' run together or a caret) */
  function spokenAllele(a, setId) {
    var p = alleleParts(a, setId);
    if (!p.sup) return p.base;
    return p.base + ' ' + (kindOf(setId) === 'xlinked' ? (p.sup === 'b' ? 'lowercase b' : 'capital B') : p.sup);
  }
  function spoken(g, setId) {
    if (kindOf(setId) === 'mendel') return g;
    var out = [];
    for (var i = 0; i < g.length; i++) out.push(spokenAllele(g[i], setId));
    return out.join(', ');
  }

  /* the pairs of a genotype: 'RrYy' -> ['Rr', 'Yy'] */
  function pairs(g) {
    var out = [];
    for (var i = 0; i + 1 < g.length; i += 2) out.push(g.slice(i, i + 2));
    return out;
  }
  function tidyPair(p) {
    var a = p[0], b = p[1];
    /* the capital first; two of the same letter stay as they are */
    return a !== a.toUpperCase() && b === b.toUpperCase() ? b + a : a + b;
  }

  function guessSet(g) {
    var letters = pairs(g).map(function (p) { return p[0].toUpperCase(); }).join('');
    if (letters === 'RY') return 'two';
    if (letters === 'Y') return 'colour';
    if (letters === 'P') return 'flower';
    return 'shape';
  }

  /* every combination, one allele from each pair, positions kept */
  function edge(g) {
    var out = [''];
    pairs(g).forEach(function (p) {
      var next = [];
      out.forEach(function (prefix) { next.push(prefix + p[0]); next.push(prefix + p[1]); });
      out = next;
    });
    return out;
  }
  function gametes(g) {
    var seen = {}, out = [];
    edge(g).forEach(function (x) { if (!seen[x]) { seen[x] = true; out.push(x); } });
    return out;
  }
  function child(a, b) {
    var s = '';
    for (var i = 0; i < a.length; i++) s += tidyPair(a[i] + b[i]);
    return s;
  }

  function phenotypeParts(g, setId) {
    if (kindOf(setId) !== 'mendel') return [phenotypeNew(g, setId)];
    var ts = traitsOf(setId), ps = pairs(g);
    return ts.map(function (t, i) {
      var p = ps[i], caps = (p[0] === p[0].toUpperCase() ? 1 : 0) + (p[1] === p[1].toUpperCase() ? 1 : 0);
      if (t.kind === 'incomplete') return caps === 2 ? t.dom : caps === 1 ? t.mid : t.rec;
      return caps > 0 ? t.dom : t.rec;
    });
  }
  function phenotype(g, setId) { return phenotypeParts(g, setId || guessSet(g)).join(', '); }

  /* the rows in the order a class reads them: dominant first */
  function genotypeOrder(setId) {
    if (kindOf(setId) !== 'mendel') return genotypes(setId);
    var out = [''];
    traitsOf(setId).forEach(function (t) {
      var L = t.letter, l = L.toLowerCase(), next = [];
      out.forEach(function (pre) { [L + L, L + l, l + l].forEach(function (p) { next.push(pre + p); }); });
      out = next;
    });
    return out;
  }
  function phenotypeOrder(setId) {
    var k = kindOf(setId);
    if (k === 'codominant') return ['red', 'roan', 'white'];
    if (k === 'multiple') return ['type A', 'type B', 'type AB', 'type O'];
    if (k === 'xlinked') return ['typical vision', 'color vision deficiency'];
    var out = [[]];
    traitsOf(setId).forEach(function (t) {
      var words = t.kind === 'incomplete' ? [t.dom, t.mid, t.rec] : [t.dom, t.rec], next = [];
      out.forEach(function (pre) { words.forEach(function (w) { next.push(pre.concat([w])); }); });
      out = next;
    });
    return out.map(function (ws) { return ws.join(', '); });
  }

  function tally(children, setId) {
    var genotypes = {}, phenotypes = {};
    children.forEach(function (c) {
      genotypes[c] = (genotypes[c] || 0) + 1;
      var ph = phenotype(c, setId);
      phenotypes[ph] = (phenotypes[ph] || 0) + 1;
    });
    return { genotypes: genotypes, phenotypes: phenotypes, total: children.length };
  }

  /* the same, counted by the words describe() gives (a carrier is its own class) */
  function classTally(list, setId) {
    var out = {};
    list.forEach(function (c) { var d = describe(c, setId); out[d] = (out[d] || 0) + 1; });
    return out;
  }
  function classOrder(setId, sex) {
    if (kindOf(setId) !== 'xlinked') return phenotypeOrder(setId);
    return sex === 'sons' ? ['typical vision', 'color vision deficiency']
      : ['typical vision', 'typical vision, carrier', 'color vision deficiency'];
  }
  function crossNew(g1, g2, setId) {
    var top = edge(g1), left = edge(g2);
    var grid = left.map(function (l) { return top.map(function (t) { return childFor(t, l, setId); }); });
    var flat = [];
    grid.forEach(function (row) { flat = flat.concat(row); });
    var t = tally(flat, setId);
    var out = { grid: grid, top: top, left: left, genotypes: t.genotypes, phenotypes: t.phenotypes, total: t.total };
    if (kindOf(setId) === 'xlinked') {
      var d = flat.filter(function (c) { return sexOf(c, setId) === 'female'; });
      var s = flat.filter(function (c) { return sexOf(c, setId) === 'male'; });
      var td = tally(d, setId), ts = tally(s, setId);
      td.classes = classTally(d, setId); ts.classes = classTally(s, setId);
      out.bySex = { daughters: td, sons: ts };
    }
    return out;
  }

  function cross(g1, g2, setId) {
    if (kindOf(setId) !== 'mendel') return crossNew(g1, g2, setId);
    var set = setId || guessSet(g1);
    var top = edge(g1), left = edge(g2);
    var grid = left.map(function (l) { return top.map(function (t) { return child(t, l); }); });
    var flat = [];
    grid.forEach(function (row) { flat = flat.concat(row); });
    var t = tally(flat, set);
    return { grid: grid, top: top, left: left, genotypes: t.genotypes, phenotypes: t.phenotypes, total: t.total };
  }

  /* `setId` is only needed for the three newer sets; left out, it is the one-letter rule */
  function draw(g1, g2, n, rng, setId) {
    var a = edge(g1), b = edge(g2), out = [], newer = kindOf(setId) !== 'mendel';
    for (var i = 0; i < n; i++) {
      var x = a[Math.floor(rng() * a.length)], y = b[Math.floor(rng() * b.length)];
      out.push(newer ? childFor(x, y, setId) : child(x, y));
    }
    return out;
  }

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  /* '1 RR : 2 Rr : 1 rr' from { RR: 4, Rr: 8, rr: 4 }, in `order`, zeros left out */
  function ratio(counts, order) {
    var keys = (order || Object.keys(counts)).filter(function (k) { return counts[k] > 0; });
    var g = keys.reduce(function (acc, k) { return gcd(acc, counts[k]); }, 0) || 1;
    /* one kind only reads 'all Rr', never '1 Rr', which looks like one offspring */
    if (keys.length === 1) return 'all ' + keys[0];
    return keys.map(function (k) { return (counts[k] / g) + ' ' + k; }).join(' : ');
  }

  /* 'rR' or 'RRyY' tidied when it fits the set, else null. `role` (1 or 2) matters for x-linked
     only: the mother (1) is two X alleles, the father (2) one X allele and the Y. */
  function parse(g, setId, role) {
    var set = getSet(setId);
    if (kindOf(setId) !== 'mendel') {
      if (typeof g !== 'string' || g.length !== 2) return null;
      for (var q = 0; q < 2; q++) if (rankOf(setId, g[q]) < 0) return null;
      var t = tidyFor(g[0], g[1], setId);
      if (kindOf(setId) === 'xlinked') {
        var male = t.indexOf('Y') >= 0;
        if (t === 'YY' || t.indexOf('Y') !== t.lastIndexOf('Y')) return null;
        if (role === 1 && male) return null;
        if (role === 2 && !male) return null;
      }
      return t;
    }
    if (!set || typeof g !== 'string' || g.length !== set.genes.length * 2) return null;
    var out = '';
    for (var i = 0; i < set.genes.length; i++) {
      var L = TRAITS[set.genes[i]].letter, p = g.slice(i * 2, i * 2 + 2);
      for (var j = 0; j < 2; j++) if (p[j] !== L && p[j] !== L.toLowerCase()) return null;
      out += tidyPair(p);
    }
    return out;
  }

  /* ── the pedigree's rules (WS10 part 3): only what the cross can give ── */
  /* [{ g, k, n }]: each genotype the cross can give, in order, with k boxes of n */
  function possibleChildren(g1, g2, setId) {
    var c = cross(g1, g2, setId);
    return genotypeOrder(setId).filter(function (g) { return c.genotypes[g]; })
      .map(function (g) { return { g: g, k: c.genotypes[g], n: c.total }; });
  }
  /* the partners a child can be given for the next generation (x-linked: the other sex) */
  function partnerChoices(child, setId) {
    if (kindOf(setId) === 'xlinked') return genotypes(setId, sexOf(child, setId) === 'female' ? 2 : 1);
    return genotypes(setId);
  }
  /* [parent 1, parent 2] for a pair, the mother first when x-linked */
  function mate(a, b, setId) {
    if (kindOf(setId) === 'xlinked' && sexOf(a, setId) === 'male') return [b, a];
    return [a, b];
  }
  /* the pedigree symbol's fill and the short word under it. Shaded = the one phenotype the set shades
     (roan; type AB; color vision deficiency), half = a carrier (x-linked only), empty = anything else. */
  function pedSymbol(g, setId) {
    var k = kindOf(setId), ph = phenotypeNew(g, setId);
    if (k === 'xlinked') {
      if (ph === 'color vision deficiency') return { fill: 'full', word: 'affected' };
      return carrier(g, setId) ? { fill: 'half', word: 'carrier' } : { fill: 'none', word: 'typical' };
    }
    return { fill: (k === 'codominant' ? ph === 'roan' : ph === 'type AB') ? 'full' : 'none', word: ph };
  }

  global.PunnettModel = {
    kindOf: kindOf,
    childFor: childFor,
    sexOf: sexOf,
    carrier: carrier,
    describe: describe,
    genotypes: genotypes,
    alleleParts: alleleParts,
    parts: parts,
    spokenAllele: spokenAllele,
    spoken: spoken,
    classOrder: classOrder,
    possibleChildren: possibleChildren,
    partnerChoices: partnerChoices,
    mate: mate,
    pedSymbol: pedSymbol,
    TRAITS: TRAITS,
    SETS: SETS,
    getSet: getSet,
    traitsOf: traitsOf,
    pairs: pairs,
    gametes: gametes,
    edge: edge,
    child: child,
    cross: cross,
    draw: draw,
    tally: tally,
    phenotype: phenotype,
    phenotypeParts: phenotypeParts,
    genotypeOrder: genotypeOrder,
    phenotypeOrder: phenotypeOrder,
    ratio: ratio,
    parse: parse,
    gcd: gcd
  };
})(typeof window !== 'undefined' ? window : globalThis);
