/* cc-logic.js — the pure helpers of 118 Constitution & Amendments Cards (H19,
   AI-180, 2026-12-05): which amendments and scenarios a scope takes, and the
   seeded deal and shuffle the projector and the printed sheets share, so one
   shuffle number gives one order on both. `window.CcLogic`. Reads CcData
   (cc-data.js, loaded first); touches no storage and no page.

     CcLogic.scope(id)                   the SCOPES record ('all' for anything else)
     CcLogic.amendmentsIn(id)            the scope's amendments, in number order
     CcLogic.scenariosIn(id)             the scenarios whose answer is in the scope, bank order
     CcLogic.order(list, rng)            a shuffled copy (Fisher-Yates from the end)
     CcLogic.chunks(list, max)           balanced groups of at most max (27 by 6: 6,6,5,5,5)
     CcLogic.scenarioRun(s, rngOf)       the scope's scenarios shuffled by rngOf(s.seed)
     CcLogic.matchSets(s, rngOf)         the scope's amendments shuffled by rngOf(s.seed),
                                         dealt into sets of at most 6; each set is
                                         { pairs: [amendment] by number, meanings:
                                         [{ letter, a }] in a shuffled order }
     CcLogic.cardOrder(s)                the printed cards: the scope's amendments, by number
     CcLogic.clean(raw)                  stored settings made safe: { scope, mode, seed, works, cases }
                                         (mode 'works' is How the Constitution works; works is
                                         its part: articles, checks, branch or powers; settings
                                         saved before WH10 have no works and load as 'articles')
     CcLogic.worksRun(s, rngOf)          the items of the part s.works: the seven articles, the
                                         checks in bank order, or the branch / power situations
                                         shuffled by rngOf(s.seed)
     CcLogic.caseRun(s, rngOf)           the 20 landmark cases shuffled by rngOf(s.seed) (Which case?)
     CcLogic.caseSets(s, rngOf)          the cases dealt into five sets of four, same shape as
                                         matchSets: { pairs: [case] in year order, meanings:
                                         [{ letter, c }] shuffled } (WH11, AI-430; mode 'cases',
                                         its part s.cases is 'match' or 'which', default 'match')
     CcLogic.caseByYear()                the cases in year order (the list's own order)
     CcLogic.clauseRefs(text)            the articles and amendments a case's clause names,
                                         { articles: ['III'], amendments: [1, 14] }
     CcLogic.LANES / CcLogic.laneOf(c)   the six arrows of the board, A to F, and the letter of
                                         the arrow a check sits on
     CcLogic.branch(id), powerKind(id)   the BRANCHES / POWER_KINDS record, or null
     CcLogic.byN(n)                      the amendment numbered n, or null
     CcLogic.ordinal(n)                  '1st', '2nd', '3rd', '4th', ... '21st', '22nd'

   The rng comes from the caller (the page passes Grouping.rng), so this file
   holds no generator of its own and the Node suite can pin the order. */
(function (global) {
  'use strict';
  var D = global.CcData;
  var MODES = ['which', 'match', 'words', 'works', 'cases'];
  var CASE_PARTS = ['match', 'which'];
  var CASE_SET_MAX = 4;
  var WORKS = ['articles', 'checks', 'branch', 'powers'];
  /* the six arrows of the three-branches board, in a fixed order the printed key uses */
  var LANES = [
    { id: 'A', from: 'legislative', to: 'executive' },
    { id: 'B', from: 'executive', to: 'legislative' },
    { id: 'C', from: 'legislative', to: 'judicial' },
    { id: 'D', from: 'judicial', to: 'legislative' },
    { id: 'E', from: 'executive', to: 'judicial' },
    { id: 'F', from: 'judicial', to: 'executive' }
  ];
  var LETTERS = 'ABCDEF';
  var SET_MAX = 6;

  function scope(id) {
    for (var i = 0; i < D.SCOPES.length; i++) if (D.SCOPES[i].id === id) return D.SCOPES[i];
    return D.SCOPES[D.SCOPES.length - 1];
  }
  function byN(n) {
    for (var i = 0; i < D.AMENDMENTS.length; i++) if (D.AMENDMENTS[i].n === n) return D.AMENDMENTS[i];
    return null;
  }
  function amendmentsIn(id) {
    var ns = scope(id).ns;
    return D.AMENDMENTS.filter(function (a) { return ns.indexOf(a.n) >= 0; });
  }
  function scenariosIn(id) {
    var ns = scope(id).ns;
    return D.SCENARIOS.filter(function (s) { return ns.indexOf(s.answer) >= 0; });
  }
  function order(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function chunks(list, max) {
    max = Math.max(1, Math.floor(max) || 1);
    var count = Math.ceil(list.length / max);
    var out = [], at = 0;
    for (var g = 0; g < count; g++) {
      var size = Math.floor(list.length / count) + (g < list.length % count ? 1 : 0);
      out.push(list.slice(at, at + size));
      at += size;
    }
    return out;
  }
  function scenarioRun(s, rngOf) {
    s = s || {};
    return order(scenariosIn(s.scope), rngOf(s.seed));
  }
  function matchSets(s, rngOf) {
    s = s || {};
    var rng = rngOf(s.seed);
    return chunks(order(amendmentsIn(s.scope), rng), SET_MAX).map(function (group) {
      var pairs = group.slice().sort(function (x, y) { return x.n - y.n; });
      var meanings = order(pairs, rng).map(function (a, i) { return { letter: LETTERS.charAt(i), a: a }; });
      return { pairs: pairs, meanings: meanings };
    });
  }
  function cardOrder(s) { return amendmentsIn((s || {}).scope); }
  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function branch(id) { return find(D.BRANCHES, id); }
  function powerKind(id) { return find(D.POWER_KINDS, id); }
  function laneOf(c) {
    for (var i = 0; i < LANES.length; i++) if (LANES[i].from === c.from && LANES[i].to === c.to) return LANES[i].id;
    return '';
  }
  function worksRun(s, rngOf) {
    s = s || {};
    var part = WORKS.indexOf(s.works) >= 0 ? s.works : 'articles';
    if (part === 'articles') return D.ARTICLES.slice();
    if (part === 'checks') return D.CHECKS.slice();
    return order(part === 'branch' ? D.BRANCH_SCENARIOS : D.POWER_SCENARIOS, rngOf(s.seed));
  }
  function caseRun(s, rngOf) {
    s = s || {};
    return order(D.CASES, rngOf(s.seed));
  }
  function caseSets(s, rngOf) {
    s = s || {};
    var rng = rngOf(s.seed);
    return chunks(order(D.CASES, rng), CASE_SET_MAX).map(function (group) {
      var pairs = group.slice().sort(function (x, y) { return x.year - y.year; });
      var meanings = order(pairs, rng).map(function (c, i) { return { letter: LETTERS.charAt(i), c: c }; });
      return { pairs: pairs, meanings: meanings };
    });
  }
  function caseByYear() { return D.CASES.slice(); }
  var ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var ORD_WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth'];
  function clauseRefs(text) {
    var out = { articles: [], amendments: [] }, m, re = /Article ([IVX]+)/g;
    while ((m = re.exec(String(text))) !== null) if (ROMANS.indexOf(m[1]) >= 0) out.articles.push(m[1]);
    var re2 = /([A-Z][a-z]+) Amendment/g;
    while ((m = re2.exec(String(text))) !== null) {
      var n = ORD_WORDS.indexOf(m[1]) + 1;
      if (n) out.amendments.push(n);
    }
    return out;
  }
  function cleanSeed(n) { n = Math.floor(Number(n)); return isFinite(n) && n >= 1 && n <= 9999 ? n : 0; }
  function clean(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    return {
      scope: D.SCOPES.some(function (x) { return x.id === r.scope; }) ? r.scope : 'all',
      mode: MODES.indexOf(r.mode) >= 0 ? r.mode : 'which',
      seed: cleanSeed(r.seed),
      works: WORKS.indexOf(r.works) >= 0 ? r.works : 'articles',
      cases: CASE_PARTS.indexOf(r.cases) >= 0 ? r.cases : 'match'
    };
  }
  function ordinal(n) {
    var t = n % 100, u = n % 10;
    var suf = (t >= 11 && t <= 13) ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th';
    return n + suf;
  }

  global.CcLogic = {
    MODES: MODES, WORKS: WORKS, CASE_PARTS: CASE_PARTS, CASE_SET_MAX: CASE_SET_MAX, LANES: LANES, LETTERS: LETTERS, SET_MAX: SET_MAX,
    scope: scope, byN: byN, amendmentsIn: amendmentsIn, scenariosIn: scenariosIn,
    order: order, chunks: chunks, scenarioRun: scenarioRun, matchSets: matchSets,
    cardOrder: cardOrder, clean: clean, worksRun: worksRun, laneOf: laneOf, branch: branch, powerKind: powerKind, cleanSeed: cleanSeed, ordinal: ordinal,
    caseRun: caseRun, caseSets: caseSets, caseByYear: caseByYear, clauseRefs: clauseRefs
  };
})(typeof window !== 'undefined' ? window : globalThis);
