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
   SETS: one trait (shape, colour, flower, snap) or two (shape and colour).

   The suite is Tools/punnett/test/pn-model.test.mjs (npm run test:punnett). */
(function (global) {
  'use strict';

  var TRAITS = {
    shape:  { id: 'shape',  letter: 'R', name: 'Seed shape',   kind: 'complete',   dom: 'round',  rec: 'wrinkled' },
    colour: { id: 'colour', letter: 'Y', name: 'Seed color',   kind: 'complete',   dom: 'yellow', rec: 'green' },
    flower: { id: 'flower', letter: 'P', name: 'Flower color', kind: 'complete',   dom: 'purple', rec: 'white' },
    snap:   { id: 'snap',   letter: 'R', name: 'Snapdragon flower color', kind: 'incomplete', dom: 'red', mid: 'pink', rec: 'white' }
  };

  var SETS = [
    { id: 'shape',  label: 'One trait: seed shape',  genes: ['shape'],  plant: 'pea' },
    { id: 'colour', label: 'One trait: seed color',  genes: ['colour'], plant: 'pea' },
    { id: 'flower', label: 'One trait: flower color', genes: ['flower'], plant: 'pea' },
    { id: 'snap',   label: 'One trait: snapdragon (incomplete dominance)', genes: ['snap'], plant: 'snapdragon' },
    { id: 'two',    label: 'Two traits: shape and color', genes: ['shape', 'colour'], plant: 'pea' }
  ];

  function getSet(id) {
    for (var i = 0; i < SETS.length; i++) if (SETS[i].id === id) return SETS[i];
    return null;
  }
  function traitsOf(setId) { return getSet(setId).genes.map(function (t) { return TRAITS[t]; }); }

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
    var out = [''];
    traitsOf(setId).forEach(function (t) {
      var L = t.letter, l = L.toLowerCase(), next = [];
      out.forEach(function (pre) { [L + L, L + l, l + l].forEach(function (p) { next.push(pre + p); }); });
      out = next;
    });
    return out;
  }
  function phenotypeOrder(setId) {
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

  function cross(g1, g2, setId) {
    var set = setId || guessSet(g1);
    var top = edge(g1), left = edge(g2);
    var grid = left.map(function (l) { return top.map(function (t) { return child(t, l); }); });
    var flat = [];
    grid.forEach(function (row) { flat = flat.concat(row); });
    var t = tally(flat, set);
    return { grid: grid, top: top, left: left, genotypes: t.genotypes, phenotypes: t.phenotypes, total: t.total };
  }

  function draw(g1, g2, n, rng) {
    var a = edge(g1), b = edge(g2), out = [];
    for (var i = 0; i < n; i++) {
      var x = a[Math.floor(rng() * a.length)], y = b[Math.floor(rng() * b.length)];
      out.push(child(x, y));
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

  /* 'rR' or 'RRyY' tidied when it fits the set, else null */
  function parse(g, setId) {
    var set = getSet(setId);
    if (!set || typeof g !== 'string' || g.length !== set.genes.length * 2) return null;
    var out = '';
    for (var i = 0; i < set.genes.length; i++) {
      var L = TRAITS[set.genes[i]].letter, p = g.slice(i * 2, i * 2 + 2);
      for (var j = 0; j < 2; j++) if (p[j] !== L && p[j] !== L.toLowerCase()) return null;
      out += tidyPair(p);
    }
    return out;
  }

  global.PunnettModel = {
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
