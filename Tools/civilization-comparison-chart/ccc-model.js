/* ccc-model.js — the pure rules of 096 Civilization Comparison Chart (H21, AI-119).
 *
 * The settings the page keeps (which civilizations, which view, which
 * category, which print), how a pick of 3 to 7 civilizations is split into
 * landscape pages, and the word count the content test holds every cell to.
 * No DOM, no storage. Reads window.CccData (ccc-data.js, loaded first).
 *
 * Pack 2 (WH22, AI-392): fifteen civilizations in two eras, but the default
 * pick, and the fallback for a stored pick with fewer than three known keys, is
 * DEFAULT_CIVS, the seven ancient ones, so a first visit and every setting
 * stored before pack 2 look exactly as they did. ALL is every civilization in
 * chart order (ancient first); MAX stays 7, and toggle() refuses an eighth.
 *
 * Pages: at most four civilizations fit across a landscape Letter sheet with
 * the category column, so 3 or 4 print on one page and 5 to 7 on two, split
 * as evenly as they go (5 is 3 + 2, 6 is 3 + 3, 7 is 4 + 3). Each page
 * repeats the category column, so either page can be handed out alone.
 */
(function (root) {
  'use strict';

  var D = root.CccData;
  var MIN = 3, MAX = 7, PER_PAGE = 4;
  var VIEWS = ['filled', 'blank', 'category'];
  var PRINTS = ['blank', 'filled'];
  var ALL = D.CIVILIZATIONS.map(function (c) { return c.key; });
  var DEFAULT_CIVS = D.CIVILIZATIONS.filter(function (c) { return c.era === 'ancient'; }).map(function (c) { return c.key; });
  var CATS = D.CATEGORIES.map(function (c) { return c.key; });

  function defaults() {
    return { civs: DEFAULT_CIVS.slice(), view: 'filled', category: CATS[0], print: 'blank' };
  }

  /* Whatever was stored (or nothing): known keys only, in the chart's own
     order, no repeats; fewer than MIN known civilizations means the default
     seven, and more than MAX keeps the first MAX in chart order. */
  function normalize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
    var want = Array.isArray(raw.civs) ? raw.civs.map(String) : [];
    var civs = ALL.filter(function (k) { return want.indexOf(k) !== -1; });
    return {
      civs: civs.length >= MIN ? civs.slice(0, MAX) : d.civs,
      view: VIEWS.indexOf(raw.view) !== -1 ? raw.view : d.view,
      category: CATS.indexOf(raw.category) !== -1 ? raw.category : d.category,
      print: PRINTS.indexOf(raw.print) !== -1 ? raw.print : d.print
    };
  }

  /* Turning one civilization on or off. Returns the new list in chart order,
     or null when the change would leave fewer than MIN or more than MAX. */
  function toggle(civs, key, on) {
    if (ALL.indexOf(key) === -1) return null;
    var next = ALL.filter(function (k) { return k === key ? on : civs.indexOf(k) !== -1; });
    return next.length >= MIN && next.length <= MAX ? next : null;
  }

  function civ(key) {
    for (var i = 0; i < D.CIVILIZATIONS.length; i++) if (D.CIVILIZATIONS[i].key === key) return D.CIVILIZATIONS[i];
    return null;
  }

  /* The picker's groups: [{ key, label, civs: [records] }] in ERAS order,
     each era's civilizations in chart order. */
  function groups() {
    return D.ERAS.map(function (e) {
      return { key: e.key, label: e.label, civs: D.CIVILIZATIONS.filter(function (c) { return c.era === e.key; }) };
    });
  }

  /* True when every picked civilization is an ancient one: the printed
     heading keeps its old words ("Comparing ancient civilizations") then. */
  function allAncient(civs) {
    return civs.every(function (k) { return DEFAULT_CIVS.indexOf(k) !== -1; });
  }

  /* The pick split into pages of civilization records. */
  function pages(civs) {
    var list = civs.map(civ).filter(Boolean);
    if (list.length <= PER_PAGE) return list.length ? [list] : [];
    var first = Math.ceil(list.length / 2);
    return [list.slice(0, first), list.slice(first)];
  }

  /* Words in a cell: whitespace-separated tokens holding a letter or digit,
     so "365-day" is one word and a lone dash is none. */
  function wordCount(s) {
    return String(s || '').split(/\s+/).filter(function (w) { return /[A-Za-z0-9À-ɏ]/.test(w); }).length;
  }

  root.CccModel = {
    MIN: MIN, MAX: MAX, PER_PAGE: PER_PAGE, VIEWS: VIEWS, PRINTS: PRINTS, ALL: ALL, DEFAULT_CIVS: DEFAULT_CIVS, CATS: CATS,
    WORDS: { min: 14, max: 28 },
    defaults: defaults, normalize: normalize, toggle: toggle, civ: civ, groups: groups, allAncient: allAncient,
    pages: pages, wordCount: wordCount
  };
})(typeof window !== 'undefined' ? window : globalThis);
