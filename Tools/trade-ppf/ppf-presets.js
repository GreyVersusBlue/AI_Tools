/* ppf-presets.js — the five ready-made scenarios of 164 Trade & Opportunity Cost (PPF) (wishlist WH19, AI-490).
   `window.PpfPresets`. Every country, good and number is invented: no real country, no real firm, no opinion on
   trade policy. The first is the one 050's trade negotiation uses (TRADE_BASICS in crcg-templates.js: in one month a
   worker in Aurelia can grow 10 tons of grain or build 1 machine, a worker in Brightmoor 4 tons of grain or 2
   machines), so a class that has done one has done the other; the counts of workers are chosen so the numbers can be
   done in the head. The fifth has equal costs: no rate helps either country (the page says so instead of drawing a
   gain). Held by Tools/trade-ppf/test/ppf-model.test.mjs: for the first four, the default rate is strictly between the
   costs and the default amount leaves both countries with more of both goods than with no trade. */
(function (root) {
  'use strict';
  function good(one, many, short, axis) { return { one: one, many: many, short: short, axis: axis }; }
  function country(name, workers, a, b) { return { name: name, workers: workers, perWorker: { a: a, b: b } }; }
  var GRAIN = good('ton of grain', 'tons of grain', 'grain', 'Grain (tons)');
  var MACHINES = good('machine', 'machines', 'machines', 'Machines');
  var FISH = good('crate of fish', 'crates of fish', 'fish', 'Fish (crates)');
  var CLOTH = good('bolt of cloth', 'bolts of cloth', 'cloth', 'Cloth (bolts)');
  var WHEAT = good('sack of wheat', 'sacks of wheat', 'wheat', 'Wheat (sacks)');
  var POTTERY = good('pot', 'pots', 'pottery', 'Pottery (pots)');
  var APPLES = good('basket of apples', 'baskets of apples', 'apples', 'Apples (baskets)');
  var HONEY = good('jar of honey', 'jars of honey', 'honey', 'Honey (jars)');
  var LOAVES = good('loaf of bread', 'loaves of bread', 'bread', 'Bread (loaves)');
  var SCARVES = good('scarf', 'scarves', 'scarves', 'Scarves');

  var PRESETS = [
    { id: 'grain-machines', title: 'Grain and machines', blurb: 'Aurelia and Brightmoor grow grain and build machines, with 10 workers each. What should each country make?', teacher: 'The countries of 050\'s trade negotiation, with its numbers. Each has the lower opportunity cost in its own good: Aurelia makes more grain per worker, Brightmoor more machines per worker.',
      spec: { goods: { a: GRAIN, b: MACHINES }, countries: [country('Aurelia', 10, 10, 1), country('Brightmoor', 10, 4, 2)] } },
    { id: 'better-at-both', title: 'One country better at both', blurb: 'Tessara (10 workers) and Wynmark (20 workers) catch fish and weave cloth. What should each country make?', teacher: 'Tessara makes more of both goods per worker, yet each country still has a comparative advantage in one good.',
      spec: { goods: { a: FISH, b: CLOTH }, countries: [country('Tessara', 10, 3, 3), country('Wynmark', 20, 1, 2)] } },
    { id: 'different-sizes', title: 'A small country and a large one', blurb: 'Lowfen (10 workers) and Highmere (40 workers) grow wheat and make pottery. What should each country make?', teacher: 'Highmere has four times the workers of Lowfen. The countries make the same wheat per worker, so only Lowfen has an absolute advantage (in pottery).',
      spec: { goods: { a: WHEAT, b: POTTERY }, countries: [country('Lowfen', 10, 2, 5), country('Highmere', 40, 2, 1)] } },
    { id: 'mirror', title: 'Each is better at one good', blurb: 'Corvane and Dellmar (8 workers each) pick apples and keep bees. What should each country make?', teacher: 'Two countries of the same size whose strengths are mirror images, with a rate of one for one.',
      spec: { goods: { a: APPLES, b: HONEY }, countries: [country('Corvane', 8, 1, 2), country('Dellmar', 8, 2, 1)] } },
    { id: 'equal-costs', title: 'What if the costs are equal?', blurb: 'Ostrel and Quillon (10 workers each) bake bread and knit scarves. What should each country make?', teacher: 'Ostrel makes more of both goods per worker, but the two countries give up the same amount, so there is no gain from trade.',
      spec: { goods: { a: LOAVES, b: SCARVES }, countries: [country('Ostrel', 10, 6, 3), country('Quillon', 10, 4, 2)] } }
  ];

  /* what the menu and the board's name say: the two countries, nothing of what the scenario is for */
  function label(p) { return p.spec.countries[0].name + ' and ' + p.spec.countries[1].name; }
  function byId(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; }
  function copy(spec) { return JSON.parse(JSON.stringify(spec)); }
  root.PpfPresets = { PRESETS: PRESETS, byId: byId, label: label, copy: copy };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PpfPresets;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
